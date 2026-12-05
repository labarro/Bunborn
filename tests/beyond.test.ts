// "A World Beyond" (01/12). Deterministic rules, and the engine on DISPOSABLE in-memory databases.
// External sources are FIXTURES here; real calls are in scripts/knowledge-smoke.ts and homologation.
import { afterEach, describe, expect, it } from 'vitest';
import { born, type Decision, type State } from '../shared/domain';
import { regions, route, explore, available, initialWorld, holds, edges, regionIds } from '../shared/regions';
import { simulate, type InventionSpec } from '../shared/inventions';
import { cook } from '../shared/cooking';
import { sense } from '../shared/senses';
import { stateSchema } from '../shared/validation';
import { routeQuery, splitSections, docFromUrl, docIdPattern, textOf } from '../worker/knowledge';
import { Store, entry } from '../worker/store';
import { buildContext, tick } from '../worker/engine';
import type { Env } from '../worker/provider';
import { database } from './database';

describe('regions (deterministic world)', () => {
  it('paths, walking time and what she knows from the start', () => {
    expect(route('casa', 'museu')).toEqual({ minutes: 88, via: ['casa', 'campos', 'biblioteca', 'museu'] });
    expect(route('floresta', 'campos')!.minutes).toBe(55);
    const w = initialWorld();
    expect(w.known.sort()).toEqual(['campos', 'casa', 'floresta', 'oficina']);
    for (const e of edges) expect(regionIds).toContain(e.a);
  });
  it('resources grow back with time and follow seasons; nothing is found that does not exist', () => {
    const w = initialWorld();
    const galhos = regions.floresta.resources.find((r) => r.id === 'galhos')!;
    expect(available('floresta', galhos, w, 1000)).toBe(6);
    w.taken['floresta:galhos'] = [1000, 1000, 1000, 1000, 1000, 1000];
    expect(available('floresta', galhos, w, 1000 + 60)).toBe(0);
    expect(available('floresta', galhos, w, 1000 + 18 * 60)).toBe(6);
    const flores = regions.campos.resources.find((r) => r.id === 'flores_amarelas')!;
    // Day 30 is in autumn (14-day seasons: spring 0-13, summer 14-27, autumn 28-41).
    expect(available('campos', flores, w, 30 * 1440 + 600)).toBe(0);
    // Exploring the forest stream reveals the lake path (it exists), and only once.
    const r = explore('floresta', w, 20 * 1440 + 700, 'riacho');
    const all = [r.found, r.repeat].filter(Boolean).map((d) => d!.id);
    expect(all.every((id) => regions.floresta.discoverables.some((d) => d.id === id))).toBe(true);
    const lake = regions.floresta.discoverables.find((d) => d.id === 'caminho_lago')!;
    expect(holds(lake, 'floresta', 12345)).toBe(true);
    // Same moment, same world: deterministic.
    expect(explore('floresta', w, 20 * 1440 + 700, 'riacho')).toEqual(r);
  });
});

const irrigation: InventionSpec = {
  nome: 'Regador de juncos', finalidade: 'levar água ao canteiro',
  componentes: [
    { id: 'base', tipo: 'base', material: 'madeira', tamanho: 2 },
    { id: 'pote', tipo: 'reservatorio', material: 'argila', tamanho: 1 },
    { id: 'cano', tipo: 'tubo', material: 'junco', tamanho: 2 },
    { id: 'bico', tipo: 'saida', material: 'junco', tamanho: 1, alvo: 'canteiro_1' },
  ],
  conexoes: [{ de: 'base', para: 'pote', tipo: 'fixa' }, { de: 'pote', para: 'cano', tipo: 'tubo' }, { de: 'cano', para: 'bico', tipo: 'tubo' }],
};
describe('inventions (declarative, simulated, never code)', () => {
  it('a reservoir with watertight hollow tubes waters its target; a leaking one stays a concept', () => {
    const ok = simulate(irrigation);
    expect(ok.valid).toBe(true);
    expect(ok.works).toEqual(expect.arrayContaining(['estrutura', 'agua']));
    expect(ok.measures.alcance_agua).toBe(3);
    const leaky = simulate({ ...irrigation, componentes: irrigation.componentes.map((c) => (c.id === 'cano' ? { ...c, material: 'cipo' } : c)) });
    expect(leaky.works).not.toContain('agua');
    expect(leaky.concept.join(' ')).toMatch(/vaza|não é oco/);
  });
  it('a lamp lights only with a glowing material; a string instrument needs tension and a resonance box', () => {
    const lamp = simulate({ nome: 'Luminária', finalidade: 'iluminar', componentes: [{ id: 'base', tipo: 'base', material: 'pedra', tamanho: 2 }, { id: 'chama', tipo: 'luz', material: 'lamparina', tamanho: 1 }, { id: 'cupula', tipo: 'lente', material: 'vidro', tamanho: 1 }], conexoes: [{ de: 'base', para: 'chama', tipo: 'fixa' }, { de: 'chama', para: 'cupula', tipo: 'fixa' }] });
    expect(lamp.works).toContain('luz');
    expect(Number(lamp.measures.raio_luz)).toBeGreaterThan(1);
    const dark = simulate({ nome: 'Luminária apagada', finalidade: 'iluminar', componentes: [{ id: 'base', tipo: 'base', material: 'pedra', tamanho: 1 }, { id: 'chama', tipo: 'luz', material: 'vidro', tamanho: 1 }], conexoes: [{ de: 'base', para: 'chama', tipo: 'fixa' }] });
    expect(dark.works).not.toContain('luz');
    const lyre = simulate({ nome: 'Lira', finalidade: 'tocar', componentes: [{ id: 'base', tipo: 'base', material: 'madeira', tamanho: 2 }, { id: 'caixa', tipo: 'caixa_ressonancia', material: 'madeira', tamanho: 2 }, { id: 'c1', tipo: 'corda', material: 'arame', tamanho: 1 }, { id: 'c2', tipo: 'corda', material: 'arame', tamanho: 3 }], conexoes: [{ de: 'base', para: 'caixa', tipo: 'fixa' }, { de: 'caixa', para: 'c1', tipo: 'tensionada' }, { de: 'caixa', para: 'c2', tipo: 'tensionada' }] });
    expect(lyre.works).toContain('som');
    expect((lyre.measures.notas as string[]).length).toBe(2);
  });
  it('without a base, too heavy, or with soft structure it does not stand', () => {
    expect(simulate({ ...irrigation, componentes: irrigation.componentes.filter((c) => c.id !== 'base'), conexoes: irrigation.conexoes.filter((e) => e.de !== 'base') }).problems.join(' ')).toMatch(/sem base/);
    const heavy = simulate({ nome: 'Torre', finalidade: 'x', componentes: [{ id: 'base', tipo: 'base', material: 'galho', tamanho: 1 }, { id: 'p1', tipo: 'decoracao', material: 'pedra', tamanho: 4 }], conexoes: [{ de: 'base', para: 'p1', tipo: 'fixa' }] });
    expect(heavy.problems.join(' ')).toMatch(/pesado demais/);
    expect(simulate({ nome: 'X', finalidade: 'x', componentes: [{ id: 'base', tipo: 'base', material: 'plutonio', tamanho: 1 }], conexoes: [] }).valid).toBe(false);
  });
  it('a lever multiplies force on a pivot; meshed gears change speed by their teeth', () => {
    const lever = simulate({ nome: 'Alavanca', finalidade: 'erguer pedras', componentes: [{ id: 'base', tipo: 'base', material: 'pedra', tamanho: 1 }, { id: 'apoio', tipo: 'apoio', material: 'pedra', tamanho: 1 }, { id: 'barra', tipo: 'alavanca', material: 'madeira', tamanho: 3 }], conexoes: [{ de: 'base', para: 'apoio', tipo: 'fixa' }, { de: 'apoio', para: 'barra', tipo: 'apoio' }] });
    expect(lever.measures.vantagem_alavanca).toBe(4);
    const gears = simulate({ nome: 'Caixa de engrenagens', finalidade: 'girar rápido', componentes: [{ id: 'base', tipo: 'base', material: 'madeira', tamanho: 2 }, { id: 'g1', tipo: 'engrenagem', material: 'madeira', tamanho: 1, dentes: 24 }, { id: 'g2', tipo: 'engrenagem', material: 'madeira', tamanho: 1, dentes: 8 }], conexoes: [{ de: 'base', para: 'g1', tipo: 'fixa' }, { de: 'g1', para: 'g2', tipo: 'eixo' }] });
    expect(gears.measures.multiplica_velocidade).toBe(3);
  });
});

describe('cooking and senses', () => {
  it('a dish is computed from ingredients; inedible things are refused', () => {
    const d = cook('Salada', { alface: 2, tomate: 1, hortela: 1 });
    expect('error' in d).toBe(false);
    if (!('error' in d)) { expect(d.fome).toBe(23); expect(d.harmonia).toBeGreaterThan(0.5); }
    expect(cook('Sopa de pedra', { pedra: 1 })).toEqual({ error: 'pedra não é comestível' });
    expect(cook('Igual', { alface: 1 })).toEqual(cook('Igual', { alface: 1 }));
  });
  it('senses are short, deterministic and depend on the place', () => {
    const a = sense({ vm: 5000, region: 'lago', outdoor: true, activity: 'observar', near: ['píer', 'juncos'], needs: { energia: 80 } });
    expect(a).toEqual(sense({ vm: 5000, region: 'lago', outdoor: true, activity: 'observar', near: ['píer', 'juncos'], needs: { energia: 80 } }));
    for (const v of Object.values(a)) expect((v as string[]).length).toBeLessThanOrEqual(3);
    expect(sense({ vm: 5000, region: 'biblioteca', outdoor: false, activity: 'ler', near: [], needs: {} }).cheirar).toContain('papel antigo');
  });
});

describe('knowledge (routing and safety, no network)', () => {
  it('the question chooses sources; ids and links are validated against known shapes only', () => {
    expect(routeQuery('Como surgiram os movimentos modernistas?')).toEqual(['wikipedia', 'arte_aic']);
    expect(routeQuery('o que significa saudade')[0]).toBe('wikcionario');
    expect(docFromUrl('https://pt.wikipedia.org/?curid=29001')).toBe('wikipedia:29001');
    expect(docFromUrl('https://pt.wikisource.org/wiki/O_Alienista')).toBe('wikisource:O Alienista');
    expect(docFromUrl('http://169.254.169.254/latest/meta-data')).toBeNull();
    expect(docFromUrl('https://evil.example/?curid=1')).toBeNull();
    expect(docIdPattern.test('wikisource:../../etc')).toBe(true); // a title, sent as a query parameter, never a path
    expect(docIdPattern.test('arte_aic:12;DROP')).toBe(false);
    expect(textOf('<p>a&#160;b</p><script>alert(1)</script><p>c &amp; d</p>')).toBe('a b\n\nc & d');
    const parts = splitSections([{ title: 'Cap. 1', text: Array.from({ length: 30 }, (_, i) => 'Parágrafo ' + i + ' ' + 'x'.repeat(300)).join('\n\n') }]);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) expect(p.text.length).toBeLessThanOrEqual(2600);
  });
});

// ── Engine integration (disposable) ──────────────────────────────────────────────────────────────
const opened: ReturnType<typeof database>[] = [];
afterEach(() => opened.splice(0).forEach((d) => d.sqlite.close()));
async function setup(f: (s: State) => void = () => {}) {
  const d = database();
  opened.push(d);
  const env = { DB: d.db, ENVIRONMENT_ID: 'tool-tests', MIN_DECISION_MINUTES: '0', FREE_TIER_CONFIRMED: 'true', AI_PROVIDERS: 'gemini', ENVIRONMENT: 'test', OUTAGE_MINUTES: '100000' /* ticks stand for a continuous cron */ } as unknown as Env;
  const store = new Store(d.db);
  const now = Date.now();
  const s = born(now);
  s.decisions = 30; s.activity.until = 0;
  s.needs = { ...s.needs, sono: 30, energia: 80, fome: 50, sede: 60 };
  f(s);
  const token = await store.acquire(now);
  await store.commit(token!, s, [entry(s, 'nascimento', 'Nascimento DESCARTÁVEL de teste.', {}, { importance: 1 })], [], true);
  await store.release(token!);
  return { d, env, store, t0: now };
}
const fx = (actions: Decision['actions']) => ({ async decide() { return { decision: { intention: 'Fixture', summary: 's', nextMinutes: 5, complexNext: false, actions }, model: 'fixture' }; } });
const outcomes = async (store: Store) => (await store.records('intencao')).at(-1)!.data.outcomes as { action: string; result: string; code?: string; detail?: { note?: string } }[];
const tickAt = (env: Env, at: number, actions: Decision['actions'], fetcher?: typeof fetch) => tick(env, at, fx(actions), fetcher);

describe('engine: the world outside', () => {
  it('travel takes walking time; away, house tools are refused with the way home; arrival is recorded once', async () => {
    const { env, store, t0 } = await setup((s) => { s.needs.energia = 20; }); // tired: 30 min of path take 45
    await tickAt(env, t0 + 1000, [{ type: 'viajar', destino: 'floresta' }]);
    let s = (await store.state())!;
    expect(s.activity.kind).toBe('viajar');
    expect(s.world!.travel!.to).toBe('floresta');
    await tickAt(env, t0 + 1000 + 5.2 * 60000, [{ type: 'criar', id: 'x', title: 'X', artifact: { format: 'texto', content: 'y' }, exposeOn: null } as never]);
    // 04/12: what she decides on the way waits for the arrival (plan), instead of a refusal.
    expect((await outcomes(store))[0]).toMatchObject({ result: 'adiada' });
    expect((await store.state())!.plan?.[0].action.type).toBe('criar');
    // 30 virtual minutes at 6× = 5 real minutes (plus weather/tiredness factors); tick well after.
    await tickAt(env, t0 + 1000 + 16 * 60000, [{ type: 'criar', id: 'x', title: 'X', artifact: { format: 'texto', content: 'y' }, exposeOn: null } as never]);
    s = (await store.state())!;
    expect(s.world!.region).toBe('floresta');
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'fora_de_casa' });
    expect((await outcomes(store))[0].detail?.note).toMatch(/viajar casa/);
    expect((await store.records('viagem')).filter((r) => r.data.arrived)).toHaveLength(1);
    const { context } = await buildContext(env, store, s, t0 + 1000 + 16 * 60000);
    const place = context.place as { region: string; features: { id: string }[]; outrosLugares: { id: string }[] };
    expect(place.region).toBe('floresta');
    expect(place.features.map((f) => f.id)).toContain('riacho');
    expect(context.situation).toMatchObject({ room: null });
    expect((context.senses as { ouvir: string[] }).ouvir.length).toBeGreaterThan(0);
  });
  it('exploring finds only what exists (and may reveal a path); collecting adds materials that regrow', async () => {
    const { env, store, t0 } = await setup((s) => { s.world = { ...initialWorldFor(), region: 'floresta', visited: { casa: 0, floresta: 0 } }; });
    await tickAt(env, t0 + 1000, [{ type: 'explorar', local: 'riacho' }]);
    const found = (await store.records('descoberta')).concat(await store.records('exploracao'));
    expect(found.length).toBe(1);
    const s1 = (await store.state())!;
    if (found[0].kind === 'descoberta') expect(regions.floresta.discoverables.map((d) => d.id)).toContain(found[0].data.id);
    await tickAt(env, t0 + 400000, [{ type: 'coletar', recurso: 'galhos', quantidade: 4 }]);
    const s2 = (await store.state())!;
    expect(s2.world!.materials.galho).toBe(4);
    expect(s1.world!.region).toBe('floresta');
    await tickAt(env, t0 + 800000, [{ type: 'coletar', recurso: 'plutonio', quantidade: 1 }]);
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'recurso_inexistente' });
  });
  it('an invention is designed, built in stages from real materials, placed, tested and used: it waters the bed', async () => {
    const { env, store, t0 } = await setup((s) => {
      s.world = { ...initialWorldFor(), region: 'oficina', visited: { casa: 0, oficina: 0 }, materials: { madeira: 2, argila: 1, junco: 3 } };
      s.house = { ...(s.house ?? { version: 2 }), version: 2, garden: { canteiro_1: { species: 'alface', plantedAt: s.virtualMinutes, waterings: [] } } };
    });
    await tickAt(env, t0 + 1000, [{ type: 'inventar', acao: 'projetar', id: 'regador', projeto: irrigation, alvo: null }]);
    await tickAt(env, t0 + 400000, [{ type: 'inventar', acao: 'construir', id: 'regador', projeto: null, alvo: null }]);
    let s = (await store.state())!;
    expect(s.world!.materials).toMatchObject({ madeira: 0, argila: 0, junco: 0 });
    const obj = s.house!.inventory!.find((o) => o.inventionId === 'invencao:regador')!;
    expect(obj).toMatchObject({ kind: 'invencao', reach: 3 });
    // Back home, place it in the garden next to the bed, then use it.
    await tickAt(env, t0 + 800000, [{ type: 'viajar', destino: 'casa' }]);
    await tickAt(env, t0 + 800000 + 8 * 60000, [{ type: 'mover', objectId: obj.id, x: 3, y: 12 }]);
    s = (await store.state())!;
    expect(s.world!.region).toBe('casa');
    expect(s.objects.some((o) => o.id === obj.id)).toBe(true);
    await tickAt(env, t0 + 800000 + 16 * 60000, [{ type: 'inventar', acao: 'usar', id: 'regador', projeto: null, alvo: null }]);
    s = (await store.state())!;
    expect(s.house!.garden!.canteiro_1.waterings.length).toBe(1);
    expect((await store.records('uso_invencao')).at(-1)!.content).toMatch(/regou Canteiro 1/);
    expect(stateSchema.safeParse(s).success).toBe(true);
  });
  it('reading a real document goes section by section and keeps progress (fixture source); notes and questions persist', async () => {
    const { env, store, t0 } = await setup();
    const article = { query: { pages: [{ title: 'Óptica', extract: 'A óptica estuda a luz.\n\n== História ==\nGregos estudaram espelhos.\n\n== Refração ==\nA luz muda de direção.\n\n== Referências ==\nx' }] } };
    const fetcher = (async (u: URL) => { expect(String(u)).toMatch(/^https:\/\/pt\.wikipedia\.org\/w\/api\.php\?/); return Response.json(article); }) as unknown as typeof fetch;
    await tickAt(env, t0 + 1000, [{ type: 'ler', documento: 'https://pt.wikipedia.org/?curid=29001', secao: null }], fetcher);
    await tickAt(env, t0 + 400000, [{ type: 'ler', documento: 'wikipedia:29001', secao: null }], fetcher);
    const reads = await store.records('leitura');
    expect(reads.map((r) => r.data.tituloSecao)).toEqual(['Introdução', 'História']);
    expect(reads[0].data).toMatchObject({ licenca: 'CC BY-SA 4.0', url: 'https://pt.wikipedia.org/?curid=29001' });
    await tickAt(env, t0 + 800000, [{ type: 'anotar', documento: 'wikipedia:29001', secao: 1, tipo: 'pergunta', texto: 'Por que a luz muda de direção na água?' }]);
    const s = (await store.state())!;
    const { context } = await buildContext(env, store, s, t0 + 900000);
    const k = context.knowledge as { reading: { titulo: string; secao: number }[]; openQuestions: { pergunta: string }[] };
    expect(k.reading[0]).toMatchObject({ titulo: 'Óptica', secao: 2 });
    expect(k.openQuestions[0].pergunta).toMatch(/luz muda de direção/);
    // Unknown shapes are refused (no arbitrary URL is ever fetched).
    await tickAt(env, t0 + 1200000, [{ type: 'ler', documento: 'http://localhost/admin', secao: null }], fetcher);
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'documento_invalido' });
  });
  it('news are optional and keep the real publication date apart from the consultation (fixture feed)', async () => {
    const { env, store, t0 } = await setup();
    const rss = '<rss><channel><item><title>Nova nebulosa fotografada</title><link>https://www.eso.org/public/news/eso1/</link><pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description>Uma nebulosa.</description></item></channel></rss>';
    const fetcher = (async (u: URL) => { expect(String(u)).toBe('https://www.eso.org/public/news/feed/'); return new Response(rss, { headers: { 'content-type': 'application/rss+xml' } }); }) as unknown as typeof fetch;
    await tickAt(env, t0 + 1000, [{ type: 'atualidades', fonte: null, tema: 'astronomia' }], fetcher);
    const r = (await store.records('pesquisa')).at(-1)!;
    expect(r.data).toMatchObject({ source: 'eso', feed: true });
    expect((r.data.results as { published: string }[])[0].published).toBe('2026-11-30T10:00:00.000Z');
  });
  it('cooking uses what she harvested and gives a dish she can eat away from home', async () => {
    const { env, store, t0 } = await setup((s) => { s.world = { ...initialWorldFor(), materials: { alface: 2, tomate: 1 } }; s.needs.fome = 70; });
    await tickAt(env, t0 + 1000, [{ type: 'cozinhar', nome: 'Salada do jardim', ingredientes: [{ item: 'alface', quantidade: 2 }, { item: 'tomate', quantidade: 1 }] }]);
    let s = (await store.state())!;
    expect(s.world!.pratos![0].nome).toBe('Salada do jardim');
    await tickAt(env, t0 + 400000, [{ type: 'viajar', destino: 'oficina' }]);
    await tickAt(env, t0 + 400000 + 5 * 60000, [{ type: 'atividade', activity: 'comer', minutes: 10, objectId: s.world!.pratos![0].id }]);
    s = (await store.state())!;
    expect(s.world!.region).toBe('oficina');
    expect(s.world!.pratos ?? []).toHaveLength(0);
    expect((await store.records('percepcao')).some((r) => /Salada do jardim/.test(r.content))).toBe(true);
  });
});
function initialWorldFor() { return initialWorld(); }

import { buildAtlas } from '../shared/atlas';
describe('Neural Atlas with the world beyond', () => {
  it('a concept citing a reading links to the document; a discovery links to the book it led to; nothing without a record', () => {
    const s = born(0);
    let seq = 0;
    const r = (kind: string, content: string, data: Record<string, unknown>, opts: Record<string, unknown> = {}) => ({ ...entry(s, kind, content, data, { realAt: 1000 + seq * 1000, ...opts }), seq: ++seq });
    const disc = r('descoberta', 'Encontrou O Alienista, de Machado de Assis (1882).', { id: 'livro_alienista', primeira: true, doc: 'wikisource:O Alienista', detalhe: 'Um volume fino.' });
    const book = r('livro', 'O Alienista', { documento: 'wikisource:O Alienista', titulo: 'O Alienista', fonte: 'wikisource', licenca: 'domínio público', url: 'https://pt.wikisource.org/wiki/O_Alienista', status: 'lendo', position: 0, total: 13 }, { entityId: 'livro:wikisource:O Alienista' });
    const reading = r('leitura', 'Leu I.', { documento: 'wikisource:O Alienista', titulo: 'O Alienista', secao: 0 });
    const concept = r('conceito', 'Loucura', { nome: 'Loucura', descricao: 'fronteira social', evidence: [reading.id] }, { entityId: 'conceito:loucura' });
    const lonely = r('invencao', 'Lira', { spec: { finalidade: 'tocar' }, sim: { works: ['som'], concept: [] }, status: 'projeto' }, { entityId: 'invencao:lira' });
    const a = buildAtlas([disc, book, reading, concept, lonely], new Map(), 1e7);
    const label = (from: string, to: string) => a.edges.find((e) => e.source === from && e.target === to)?.label;
    expect(label('c:conceito:loucura', 'l:livro:wikisource:O Alienista')).toBe('aprendido através de');
    expect(label('d:livro_alienista', 'l:livro:wikisource:O Alienista')).toBe('levou à leitura de');
    expect(a.edges.some((e) => e.source === 'n:invencao:lira' || e.target === 'n:invencao:lira')).toBe(false);
    expect(a.nodes.find((n) => n.id === 'n:invencao:lira')!.description).toMatch(/Funciona \(simulado\): som/);
  });
});

describe('world building (structures outside, in stages)', () => {
  it('a small structure goes stage by stage with real materials; a large one waits for the observer; a ready shelter allows sleep away', async () => {
    const { env, store, t0 } = await setup((s) => { s.world = { ...initialWorldFor(), region: 'campos', visited: { casa: 0, campos: 0 }, materials: { madeira: 2, resina: 1, pedra: 4 } }; });
    await tickAt(env, t0 + 1000, [{ type: 'construcao', acao: 'projetar', id: 'banco_colina', tipo: 'banco_externo', nome: 'Banco da colina' }, { type: 'construcao', acao: 'avancar', id: 'banco_colina', tipo: null, nome: null }]);
    let s = (await store.state())!;
    expect(s.world!.structures![0]).toMatchObject({ stage: 1, status: 'em_construcao' });
    expect(s.world!.materials.madeira).toBe(0);
    await tickAt(env, t0 + 400000, [{ type: 'construcao', acao: 'avancar', id: 'banco_colina', tipo: null, nome: null }]);
    s = (await store.state())!;
    expect(s.world!.structures![0].status).toBe('pronta');
    await tickAt(env, t0 + 800000, [{ type: 'construcao', acao: 'projetar', id: 'abrigo1', tipo: 'abrigo', nome: 'Abrigo do campo' }, { type: 'construcao', acao: 'avancar', id: 'abrigo1', tipo: null, nome: null }]);
    const o = await outcomes(store);
    expect(o[1]).toMatchObject({ result: 'recusada', code: 'aguardando_aprovacao' });
    // Lake does not take a bridge: the place decides what can be built.
    await tickAt(env, t0 + 1200000, [{ type: 'construcao', acao: 'projetar', id: 'ponte1', tipo: 'ponte', nome: null }]);
    expect((await outcomes(store))[0]).toMatchObject({ result: 'recusada', code: 'lugar_inadequado' });
  });
});

describe('homologation fixes (01/12, real models)', () => {
  it('observing away uses a spot that offers it; exploring accepts the spot name', async () => {
    const { env, store, t0 } = await setup((s) => { s.world = { ...initialWorldFor(), region: 'floresta', visited: { casa: 0, floresta: 0 } }; });
    await tickAt(env, t0 + 1000, [{ type: 'atividade', activity: 'observar', minutes: 20, objectId: 'riacho' }]);
    expect((await outcomes(store))[0]).toMatchObject({ result: 'feita' });
    expect((await store.state())!.activity.target).toBe('floresta:riacho');
    await tickAt(env, t0 + 400000, [{ type: 'explorar', local: 'Carvalho antigo' }]);
    expect((await outcomes(store))[0]).toMatchObject({ result: 'feita' });
  });
});

describe('reading is reachable from research (01/12, real-model homologation)', () => {
  it('research results in the context carry the document id she can read', async () => {
    const { env, store, t0 } = await setup();
    const fetcher = (async () => Response.json({ query: { pages: { '29001': { title: 'Óptica', extract: 'A óptica estuda a luz.', pageid: 29001, index: 1 } } } })) as unknown as typeof fetch;
    await tickAt(env, t0 + 1000, [{ type: 'pesquisar', source: 'wikipedia', query: 'óptica' }], fetcher);
    const { context } = await buildContext(env, store, (await store.state())!, t0 + 2000);
    const r = (context.knowledge as { research: { results: { doc?: string }[] }[] }).research[0];
    expect(r.results[0].doc).toBe('wikipedia:29001');
  });
});
