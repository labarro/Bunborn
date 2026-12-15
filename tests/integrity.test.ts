import { afterEach, describe, expect, it } from 'vitest';
import { born, freezeOutage, reconcile, type Decision } from '../shared/domain';
import { stateSchema } from '../shared/validation';
import { classify, involuntaryScript } from '../shared/outcomes';
import { Store, entry } from '../worker/store';
import { buildContext, holdCognition, learnedFromRefusals, tick, unexplained } from '../worker/engine';
import { categorize, CREATIVE_STREAK_MAX } from '../worker/ai/router';
import { CognitiveError, type CognitionProvider, type Env } from '../worker/provider';
import { database } from './database';

// Cognitive Integrity (audit 01/12, work 04/12). Disposable databases and fixture decisions only:
// nothing here is a real model or the permanent existence. Each block is a regression test for a
// problem proven with production data (AUDIT_2026_12_01.md).
const opened: ReturnType<typeof database>[] = [];
afterEach(() => opened.splice(0).forEach((d) => d.sqlite.close()));
function setup() {
  const d = database();
  opened.push(d);
  const env = { DB: d.db, ENVIRONMENT_ID: 'tool-tests', MIN_DECISION_MINUTES: '0' } as unknown as Env;
  return { env, store: new Store(d.db) };
}
async function seed(store: Store, mutate: (s: ReturnType<typeof born>) => void = () => {}, now = Date.now()) {
  const s = born(now);
  s.activity.until = 0;
  mutate(s);
  const token = await store.acquire(now);
  await store.commit(token!, s, [entry(s, 'nascimento', 'Nascimento DESCARTÁVEL de teste.', { fixture: true }, { importance: 1 })], [], true);
  await store.release(token!);
  return s;
}
type Paint = (brief: unknown) => Promise<{ artifact: unknown; attempt: unknown }>;
const fixture = (actions: Decision['actions'], paint?: Paint, intention = 'Fixture'): CognitionProvider =>
  ({
    async decide() {
      return { decision: { intention, summary: 'Decisão de teste; não é IA.', nextMinutes: 30, complexNext: false, actions }, model: 'gemini-3.1-flash-lite' };
    },
    ...(paint ? { paint: (brief: unknown) => paint(brief) } : {}),
  }) as CognitionProvider;
const painting = { format: 'pintura', width: 64, height: 64, background: '#223344', strokes: [{ tool: 'elipse', color: '#eeddcc', fill: true, cx: 32, cy: 32, rx: 12, ry: 9 }] };
const paintAction = (id = 'roldana') => ({ type: 'criar' as const, id, title: 'Roldana do Intervalo', motivation: 'refinar a roldana', projectId: null, artifact: { format: 'pintura' as const, width: 64, height: 64, background: '#ffffff', strokes: [] } });
const outcomes = async (store: Store) => (await store.records('intencao')).at(-1)!.data.outcomes as { action: string; result: string; code?: string; category?: string; system?: boolean }[];

describe('failure taxonomy (refusals are not one generic bucket)', () => {
  it('separates decision, location, argument, conflict, availability and infrastructure', () => {
    expect(classify('atividade_em_andamento')).toMatchObject({ category: 'conflito', system: false });
    expect(classify('lugar_inadequado')).toMatchObject({ category: 'localizacao', permanence: 'propriedade', system: false });
    expect(classify('acao_malformada')).toMatchObject({ category: 'argumentos' });
    expect(classify('sem_fome')).toMatchObject({ category: 'decisao', permanence: 'estado' });
    expect(classify('pintura_indisponivel')).toMatchObject({ category: 'disponibilidade', permanence: 'temporaria', system: true });
    expect(classify('gemini_http_503')).toMatchObject({ category: 'infraestrutura', system: true });
    expect(classify('codigo_que_ninguem_conhece')).toMatchObject({ category: 'interna', system: true });
  });
});

describe('decision plan (27 % refusals; ir→beber→ir and criar→diario refused as "busy")', () => {
  it('a later body action waits for the earlier one and runs when the body is free', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.needs.sede = 70; }, t0);
    await tick(env, t0, fixture([{ type: 'ir', destino: 'cozinha' }, { type: 'atividade', activity: 'beber', minutes: 15, objectId: null }, { type: 'ir', destino: 'sala' }]));
    const o = await outcomes(store);
    expect(o.map((x) => x.result)).toEqual(['feita', 'feita', 'adiada']);
    expect((await store.state())!.plan?.map((p) => p.label)).toEqual(['ir']);
    // Drinking ends within a few real minutes; the plan step then runs and its result is linked.
    await tick(env, t0 + 6 * 60000, fixture([]));
    const done = (await store.records('resultado_acao')).at(-1)!;
    expect(done.data).toMatchObject({ action: 'ir', status: 'feita', decisionId: (await store.records('intencao'))[0].id });
    expect((await store.records('erro_ferramenta')).filter((r) => r.data.code === 'atividade_em_andamento')).toHaveLength(0);
  });
  it('a diary after creating waits; the next decision sees the result of the step', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, () => {}, t0);
    await tick(env, t0, fixture([{ type: 'criar', id: 'poema', title: 'Poema', motivation: 'x', projectId: null, artifact: { format: 'texto', content: 'Um verso.' } }, { type: 'diario', content: 'Escrevi um poema curto sobre a manhã e gostei do ritmo.' }]));
    expect((await outcomes(store)).map((x) => x.result)).toEqual(['feita', 'adiada']);
    await tick(env, t0 + 8 * 60000, fixture([]));
    expect(await store.records('diario')).toHaveLength(1);
  });
  it('a new decision with body actions replaces the rest of the plan, and says so', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, () => {}, t0);
    await tick(env, t0, fixture([{ type: 'criar', id: 'p', title: 'P', motivation: 'x', projectId: null, artifact: { format: 'texto', content: 'a' } }, { type: 'diario', content: 'Uma entrada que talvez nunca seja escrita, por escolha.' }]));
    // Next decision changes her mind while creating (a passive rest would also take its place).
    await tick(env, t0 + 31 * 60000, fixture([{ type: 'interromper', reason: 'mudei de ideia' }]));
    const cancelled = (await store.records('resultado_acao')).find((r) => r.data.status === 'cancelada');
    expect(cancelled?.data).toMatchObject({ action: 'diario', code: 'substituido_por_nova_decisao' });
    expect((await store.state())!.plan ?? []).toHaveLength(0);
  });
  it('a plan step that waited more than six real hours is let go, not run late', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.activity = { kind: 'dormir', until: 1e6, target: 'cama', intention: 'x' }; s.plan = [{ id: 'x', decisionId: 'd', index: 1, label: 'diario', action: { type: 'diario', content: 'tarde demais' }, requestedAt: t0 - 7 * 3600000, after: 'dormir' }]; }, t0);
    await tick(env, t0 + 60000, fixture([]));
    expect((await store.records('resultado_acao')).at(-1)!.data).toMatchObject({ status: 'cancelada', code: 'plano_expirou' });
  });
});

describe('capabilities before choosing, and learning from refusals', () => {
  it('objects in the room say what they offer; resting at a window is refused once and then known', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.position = { x: 9, y: 3 }; }, t0);
    let seen: Record<string, unknown> = {};
    const capture: CognitionProvider = { async decide(ctx) { seen = ctx as Record<string, unknown>; return { decision: { intention: 'x', summary: 'x', nextMinutes: 5, complexNext: false, actions: [{ type: 'atividade', activity: 'descansar', minutes: 20, objectId: 'janela_estudio' }] }, model: 'gemini-3.1-flash-lite' }; } };
    await tick(env, t0, capture);
    const objects = (seen.situation as { objects: { id: string; oferece?: string[] }[] }).objects;
    expect(objects.find((o) => o.id === 'janela_estudio')?.oferece).toEqual(['observar']);
    expect(objects.find((o) => o.id === 'atelie')?.oferece).toContain('criar');
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'lugar_inadequado', category: 'localizacao' });
    await tick(env, t0 + 6 * 60000, capture);
    expect((seen.aprendido as string[])[0]).toMatch(/Janela do estúdio não oferece descansar/);
  });
  it('a property of the world is learned; a 503 is only "unavailable now" and never a property', () => {
    const s = born(0);
    const at = 1_000_000;
    const rows = [
      entry(s, 'erro_ferramenta', 'x', { tool: 'atividade', code: 'lugar_inadequado', detail: { objectId: 'janela_estudio', note: 'Janela do estúdio não oferece descansar; no mesmo cômodo: nada' } }, { realAt: at }),
      entry(s, 'erro_ferramenta', 'x', { tool: 'atividade', code: 'lugar_inadequado', detail: { objectId: 'janela_estudio', note: 'Janela do estúdio não oferece descansar; no mesmo cômodo: nada' } }, { realAt: at + 1 }),
      entry(s, 'erro_ferramenta', 'x', { tool: 'criar', code: 'pintura_indisponivel', detail: { note: 'Service temporarily overloaded (503)' } }, { realAt: at + 2 }),
    ];
    const l = learnedFromRefusals(rows, s, at + 60000);
    expect(l.aprendido).toEqual(['Janela do estúdio não oferece descansar (encontrado 2 vezes)']);
    expect(l.indisponivelAgora).toHaveLength(1);
    expect(l.indisponivelAgora[0]).toMatchObject({ oque: 'criar (pintura)' });
    expect(JSON.stringify(l.aprendido)).not.toMatch(/503|pintura/);
    // Three hours later the outage is no longer "now".
    expect(learnedFromRefusals(rows, s, at + 4 * 3600000).indisponivelAgora).toHaveLength(0);
  });
  it('observing from another place after walking there is new (15 refusals after ir in 72 h)', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.position = { x: 3, y: 8 }; }, t0);
    await tick(env, t0, fixture([{ type: 'atividade', activity: 'observar', minutes: 15, objectId: 'janela_sala' }]));
    await tick(env, t0 + 4 * 60000, fixture([{ type: 'ir', destino: 'estudio' }, { type: 'atividade', activity: 'observar', minutes: 15, objectId: 'janela_estudio' }]));
    expect((await store.records('erro_ferramenta')).map((r) => r.data.code)).not.toContain('nada_novo_para_observar');
  });
});

describe('painting (pintura_indisponivel: 503, open breaker and 75 s timeout)', () => {
  it('a painting the painter cannot make now stays pending and is painted later, linked to her decision', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.position = { x: 9, y: 3 }; }, t0);
    let calls = 0;
    const flaky: Paint = async () => { calls++; if (calls === 1) throw new Error('sem resposta em 75000 ms'); return { artifact: painting, attempt: { model: 'pintor' } }; };
    await tick(env, t0, fixture([paintAction(), { type: 'diario', content: 'Hoje refinei a roldana e as cordas ficaram mais nítidas no quadro.' }], flaky));
    const o = await outcomes(store);
    expect(o[0]).toMatchObject({ result: 'pendente', code: 'pintura_indisponivel', category: 'disponibilidade', system: true });
    expect(await store.records('artefato')).toHaveLength(0);
    // The diary was written with the decision, before any result: kept as written, with the real results beside it.
    const diary = (await store.records('diario'))[0];
    expect(diary.content).toMatch(/refinei a roldana/);
    expect(diary.data.integridade).toMatchObject({ escritoAntesDoResultado: true, resultados: [{ action: 'criar', status: 'pendente' }] });
    // The episodic memory keeps intention, attempt and what happened apart.
    expect((await store.records('memoria')).at(-1)!.content).toMatch(/Tentou: criar: pendente \(pintura_indisponivel\)/);
    // Ten real minutes later, in a tick without a decision, the painter answers.
    const s = (await store.state())!;
    expect(s.pendingPaintings).toHaveLength(1);
    await tick(env, t0 + 11 * 60000, fixture([], flaky));
    expect(await store.records('artefato')).toHaveLength(1);
    expect((await store.records('resultado_acao')).at(-1)!.data).toMatchObject({ action: 'criar', status: 'feita', retomada: true });
    expect((await store.state())!.pendingPaintings ?? []).toHaveLength(0);
  });
  it('a revision brief carries the version being revised, not the whole decision context', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.position = { x: 9, y: 3 }; }, t0);
    const briefs: Record<string, unknown>[] = [];
    const ok: Paint = async (b) => { briefs.push(b as Record<string, unknown>); return { artifact: painting, attempt: {} }; };
    await tick(env, t0, fixture([paintAction()], ok));
    await tick(env, t0 + 31 * 60000, fixture([paintAction()], ok));
    expect(briefs[0].revisao).toBeUndefined();
    expect(briefs[1].revisao).toMatchObject({ titulo: 'Roldana do Intervalo', versao: 1, pintura: { background: '#223344' } });
    expect(JSON.stringify(briefs[1]).length).toBeLessThan(6000);
  });
  it('after four failed tries over the day it is let go, and she is told', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.position = { x: 9, y: 3 }; }, t0);
    const down: Paint = async () => { throw new Error('Service temporarily overloaded'); };
    await tick(env, t0, fixture([paintAction()], down));
    for (const minutes of [11, 45, 170, 540]) await tick(env, t0 + minutes * 60000, fixture([], down));
    expect((await store.records('resultado_acao')).at(-1)!.data).toMatchObject({ status: 'cancelada', code: 'pintura_indisponivel' });
    expect(await store.records('artefato')).toHaveLength(0);
  });
});

describe('time when she cannot act (01/12 collapse: health 100 → 10)', () => {
  const states = {
    dormindo: (s: ReturnType<typeof born>) => { s.activity = { kind: 'dormir', until: s.virtualMinutes + 300, target: 'cama', intention: 'x' }; s.needs.sono = 80; },
    comendo: (s: ReturnType<typeof born>) => { s.activity = { kind: 'comer', until: s.virtualMinutes + 30, target: 'comida', intention: 'x' }; s.needs.fome = 60; },
    pintando: (s: ReturnType<typeof born>) => { s.activity = { kind: 'criar', until: s.virtualMinutes + 40, target: 'atelie', intention: 'x' }; },
    descansando: (s: ReturnType<typeof born>) => { s.activity = { kind: 'descansar', until: s.virtualMinutes + 60, target: 'sofa', intention: 'x' }; },
    necessidadesAltas: (s: ReturnType<typeof born>) => { s.needs.fome = 85; s.needs.sede = 88; s.activity.until = 0; },
  };
  for (const [label, mutate] of Object.entries(states))
    for (const hours of [0.1, 1, 6, 12, 24, 72])
      it(`system outage of ${hours} h while ${label}: one normal minute is lived, nothing else`, () => {
        const s = born(0);
        mutate(s);
        s.updatedAt = 0;
        const now = hours * 3600000;
        const frozen = freezeOutage(s, now, 10 * 60000);
        const r = reconcile(frozen.state, now).state;
        // Up to 10 minutes is a normal gap and is lived; beyond that only one minute is.
        const lived = hours * 60 <= 10 ? hours * 60 : 1;
        expect(r.virtualMinutes - s.virtualMinutes).toBeCloseTo(lived * s.multiplier, 3);
        if (lived === 1) {
          expect(r.needs.saude).toBeGreaterThanOrEqual(s.needs.saude - 1);
          expect(r.needs.fome).toBeLessThan(s.needs.fome + 2);
        }
      });
  it('cognition down and idle: held; an activity already in progress still runs to its end', () => {
    const s = born(0);
    s.failures = 2;
    s.activity.until = 0;
    s.updatedAt = 0;
    const held = holdCognition(s, 6 * 3600000);
    expect(held.updatedAt).toBe(6 * 3600000);
    expect(held.cognitiveHold?.frozenMinutes).toBeCloseTo(360, 5);
    expect(reconcile(held, 6 * 3600000).state.virtualMinutes).toBe(s.virtualMinutes);
    const busy = { ...s, activity: { kind: 'dormir', until: 600, target: 'cama', intention: 'x' } };
    expect(holdCognition(busy, 60000)).toBe(busy);
  });
  it('a failed decision while idle holds her body until cognition returns, and the wait is recorded once', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.needs.fome = 60; }, t0);
    const down: CognitionProvider = { async decide() { throw new CognitiveError('cognicao_indisponivel', 120000); } };
    await tick(env, t0, down);
    const before = (await store.state())!;
    for (let m = 1; m <= 9; m++) await tick(env, t0 + m * 60000, down);
    const after = (await store.state())!;
    expect(after.needs.fome).toBeCloseTo(before.needs.fome, 5);
    expect(after.virtualMinutes).toBeCloseTo(before.virtualMinutes, 5);
    await tick(env, t0 + 10 * 60000, fixture([]));
    const note = (await store.records('interrupcao')).at(-1)!;
    expect(note.data).toMatchObject({ cause: 'cognicao_indisponivel', frozen: true });
    expect(Number(note.data.realMinutes)).toBeGreaterThan(8);
    expect(await store.records('intencao')).toHaveLength(1);
  });
});

describe('language and novelty', () => {
  it('involuntary script mixing is detected; quotes and texts in another language are left alone', () => {
    expect(involuntaryScript('Depois de期待ar o ateliê, dormir e atravessar o intervalo')).toBe('期待');
    expect(involuntaryScript('Sair da chuva e comer algo,照顾这只在夜里微微发饿的兔子。')).toBeTruthy();
    expect(involuntaryScript('Li o haicai “古池や蛙飛び込む水の音” e pensei na água.')).toBeNull();
    expect(involuntaryScript('古池や蛙飛び込む水の音')).toBeNull();
    expect(involuntaryScript('Um texto em português, sem nada estranho.')).toBeNull();
  });
  it('a diary with an involuntary fragment is not saved and is never counted against her', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, () => {}, t0);
    await tick(env, t0, fixture([{ type: 'diario', content: 'A manhã limpa voltou, as poças也不再 são apenas resíduo.' }]));
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'idioma_involuntario', category: 'infraestrutura', system: true });
    expect(await store.records('diario')).toHaveLength(0);
  });
  it('a discovery she has not looked into is listed as such until a search touches it', () => {
    const s = born(0);
    const found = [entry(s, 'descoberta', 'Encontrou uma roldana de madeira presa numa viga.', { primeira: true, regiao: 'oficina', detalhe: 'gira com um rangido' }, { realAt: 1000 })];
    expect(unexplained(found, [], 2000)).toHaveLength(1);
    const asked = [entry(s, 'pesquisa', 'Consulta externa: roldana', { query: 'como funciona uma roldana' })];
    expect(unexplained(found, asked, 2000)).toHaveLength(0);
  });
  it('creating spends the urge to create instead of pinning it at the top', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    await seed(store, (s) => { s.motives.criatividade = 95; }, t0);
    await tick(env, t0, fixture([{ type: 'criar', id: 'o', title: 'O', motivation: 'x', projectId: null, artifact: { format: 'texto', content: 'abc' } }]));
    expect((await store.state())!.motives.criatividade).toBeLessThan(85);
  });
});

describe('D1 parameter limit (05/12 production stop)', () => {
  // From 05/12 02:24 every tick failed with "D1_ERROR: too many SQL variables": buildContext asked
  // for the latest 150 refusals and Store.latest bound one parameter per row (D1 allows 100). The
  // test adapter now refuses >100 parameters like D1; this reproduces her real table size.
  it('reads the latest 150 refusals and builds her context with hundreds of records of a kind', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    const s = await seed(store, () => {}, t0);
    const many = Array.from({ length: 320 }, (_, i) => entry(s, 'erro_ferramenta', 'Ação rejeitada ou indisponível.', { tool: 'atividade', code: i % 2 ? 'lugar_inadequado' : 'atividade_em_andamento' }));
    const token = await store.acquire(t0 + 1);
    await store.commit(token!, s, many);
    await store.release(token!);
    expect((await store.latest('erro_ferramenta', 150)).length).toBe(150);
    expect((await store.retrievalStats(many.slice(0, 250).map((r) => r.id))).size).toBe(0);
    await tick(env, t0 + 60000, fixture([{ type: 'atividade', activity: 'observar', minutes: 10 }]));
    expect((await store.state())!.decisions).toBe(1);
  });
});

describe('variety of minds and continuity (15/12)', () => {
  const base = { inbox: 0, complexNext: false, decisionNumber: 5, consolidationDue: false, recentResearch: false, creativity: 95, boredom: 10, activeCreativeProject: true };
  it('after six creative decisions in a row the next one is thought by another category of model', () => {
    expect(categorize({ ...base, creativeStreak: CREATIVE_STREAK_MAX - 1 }).category).toBe('criatividade');
    expect(categorize({ ...base, creativeStreak: CREATIVE_STREAK_MAX })).toMatchObject({ category: 'cotidiana' });
    // Messages and memory consolidation keep their priority.
    expect(categorize({ ...base, inbox: 1, creativeStreak: 20 }).category).toBe('comunicacao');
  });
  it('an old active project no longer pins every decision to the creative category; streak counted from her decisions', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    const s = await seed(store, (x) => { x.motives.criatividade = 40; x.motives.tedio = 10; }, t0);
    const old = t0 - 5 * 86400000;
    const project = entry(s, 'projeto', 'Projeto antigo', { status: 'ativo', steps: ['a'], completed: [] }, { entityId: 'projeto:antigo' });
    const work = { ...entry(s, 'artefato', 'Obra antiga', { projectId: 'projeto:antigo', artifact: { format: 'texto', content: 'x' }, version: 1 }, { entityId: 'artefato:antiga' }), realAt: old };
    const token = await store.acquire(t0 + 1);
    await store.commit(token!, s, [project, work]);
    await store.release(token!);
    let hint: { category?: string } = {};
    const spy = { async decide(_c: unknown, _x: boolean, _n: number, h: { category: string }) { hint = h; return { decision: { intention: 'x', summary: 'x', nextMinutes: 30, complexNext: false, actions: [] }, model: 'gemini-3.1-flash-lite' }; } } as unknown as CognitionProvider;
    await tick(env, t0 + 60000, spy);
    expect(hint.category).toBe('cotidiana');
  });
  it('old readings leave the working results; older research stays as her past questions', async () => {
    const { env, store } = setup();
    const t0 = Date.now();
    const s = await seed(store, () => {}, t0);
    const reading = { ...entry(s, 'leitura', 'Leitura da própria obra: Velha.', { seen: 'x'.repeat(3000) }), realAt: t0 - 10 * 86400000 };
    const research = { ...entry(s, 'pesquisa', 'Pesquisa: o que é a luz?', { query: 'o que é a luz', source: 'wikipedia', results: [] }), realAt: t0 - 9 * 86400000 };
    const token = await store.acquire(t0 + 1);
    await store.commit(token!, s, [reading, research]);
    await store.release(token!);
    const { context } = await buildContext(env, store, (await store.state())!, t0 + 60000);
    const c = context as { workingResults: unknown[]; knowledge: { research: unknown[]; pesquisasAnteriores?: { pergunta: string; haDias: number }[] } };
    expect(c.workingResults).toEqual([]);
    expect(c.knowledge.research).toEqual([]);
    expect(c.knowledge.pesquisasAnteriores).toEqual([expect.objectContaining({ pergunta: 'o que é a luz', haDias: 9 })]);
  });
});

describe('stopped engine is visible (15/12)', () => {
  it('a state not saved for more than 15 minutes, not paused, shows motor_parado instead of sleep', async () => {
    const { now: nowPanel } = await import('../worker/integrity');
    const s = born(Date.now() - 3600000);
    s.activity = { ...s.activity, kind: 'dormir', until: s.virtualMinutes + 10 };
    expect(nowPanel(s, null, null, s.updatedAt + 20 * 60000).situacao).toBe('motor_parado');
    expect(nowPanel(s, null, null, s.updatedAt + 60000).situacao).toBe('dormindo');
    expect(nowPanel({ ...s, paused: true }, null, null, s.updatedAt + 20 * 60000).situacao).toBe('pausada');
  });
});

describe('monotony and the return of the urge to create (15/12)', () => {
  const finish = (s: ReturnType<typeof born>, kind: string) => {
    s.activity = { ...s.activity, kind: kind as never, until: s.virtualMinutes + 20, target: null } as never;
    s.queue = [];
    return reconcile(s, s.updatedAt + (30 / s.multiplier) * 60000).state;
  };
  it('the same activity again and again adds boredom; varied activities do not', () => {
    let same = born(Date.now() - 86400000);
    same.motives.tedio = 10;
    for (let i = 0; i < 6; i++) same = finish(same, 'diario');
    let varied = born(Date.now() - 86400000);
    varied.motives.tedio = 10;
    for (const k of ['diario', 'observar', 'criar', 'explorar', 'descansar', 'pesquisar']) varied = finish(varied, k);
    expect(same.recentKinds?.slice(-3)).toEqual(['diario', 'diario', 'diario']);
    expect(same.motives.tedio).toBeGreaterThan(varied.motives.tedio + 5);
  });
  it('after a creative burst, the urge to create comes back within hours awake', () => {
    const s = born(Date.now() - 86400000);
    s.motives.criatividade = 1;
    s.activity = { ...s.activity, kind: 'descansar' as never, until: 0 } as never;
    const later = reconcile(s, s.updatedAt + 6 * 3600000).state;
    expect(later.motives.criatividade).toBeGreaterThan(20);
  });
});

describe('backup schema knows every state field (15/12)', () => {
  it('a state with a plan, a pending painting, a cognitive hold and recent kinds passes the strict backup schema', () => {
    const s = born(Date.now());
    s.plan = [{ id: 'p1', decisionId: 'd1', index: 1, label: 'beber', action: { type: 'atividade', activity: 'beber', minutes: 5 } as never, requestedAt: 1, after: 'ir' }];
    s.pendingPaintings = [{ id: 'q1', decisionId: 'd2', action: { type: 'criar', id: 'x' } as never, title: 'Primavera', requestedAt: 1, attempts: 4, nextAttemptAt: 2, lastError: 'sem resposta em 75000 ms' }];
    s.cognitiveHold = { since: 1, code: 'cognicao_indisponivel', frozenMinutes: 12 };
    s.recentKinds = ['diario', 'observar'];
    const r = stateSchema.safeParse(s);
    expect(r.success ? 'ok' : JSON.stringify(r.error.issues)).toBe('ok');
  });
});
