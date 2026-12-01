// "A World Beyond" cognitive homologation (01/12): REAL model calls and REAL external sources through the
// REAL engine, on a DISPOSABLE in-memory copy of the production backup (never the permanent creature).
// Phase 1 (spontaneous): a few decisions with no induction, to see what she does with the new world.
// Phase 2 (induced, identified as such in the prompt and in the report): a full sequence — trip,
// exploration, question, research, reading, note, materials, invention design, build, test, revision.
// Run: node scripts/beyond-homologation.mjs
import { it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { Store } from '../worker/store';
import { tick } from '../worker/engine';
import { RoutedProvider } from '../worker/ai/cognition';
import type { Env } from '../worker/provider';
import { loadBackup } from './backup-fixture';

const live = process.env.BENCH === '1' && !!process.env.BEYOND_BACKUP;
it.skipIf(!live)('a world beyond: spontaneous decisions, then an induced sequence (real calls, disposable copy)', async () => {
  const d = loadBackup(process.env.BEYOND_BACKUP!);
  const env = { DB: d.db, ENVIRONMENT_ID: 'tool-tests', ENVIRONMENT: 'benchmark', MIN_DECISION_MINUTES: '0', OUTAGE_MINUTES: '100000', FREE_TIER_CONFIRMED: 'true', GEMINI_API_KEY: process.env.BENCH_GEMINI, GROQ_API_KEY: process.env.BENCH_GROQ, NVIDIA_API_KEY: process.env.BENCH_NVIDIA, AI_PROVIDERS: 'gemini,groq,nvidia', MODEL_LITE: 'gemini-3.1-flash-lite', MODEL_FLASH: 'gemini-3-flash-preview', LITE_DAILY_LIMIT: '440', FLASH_DAILY_LIMIT: '16' } as unknown as Env;
  const store = new Store(d.db);
  // The copy's body as it is in the backup; she wakes rested for the test (disposable copy only).
  const st = (await store.state())!;
  st.needs = { ...st.needs, fome: 20, sede: 20, sono: 25, energia: 80, saude: 80 };
  st.activity = { kind: 'observar', until: 0, target: 'descanso', intention: st.activity.intention };
  st.queue = [];
  st.nextDecisionAt = 0;
  d.sqlite.prepare("UPDATE world SET state=? WHERE id='principal'").run(JSON.stringify(st));
  let now = Date.now();
  const rows: Record<string, unknown>[] = [];
  const run = async (phase: string, step: string, addon = '') => {
    const before = (await store.latest('intencao', 1))[0]?.id;
    const provider = new RoutedProvider(env, store, fetch, addon ? `TESTE INDUZIDO DE HOMOLOGAÇÃO (cópia descartável; não é a criatura permanente): ${addon}` : '');
    let result: unknown;
    try { result = await tick(env, now, provider); } catch (e) { result = { erro: e instanceof Error ? e.message : String(e) }; }
    const newest = (await store.latest('intencao', 1))[0];
    const last = newest && newest.id !== before ? newest : null;
    const s = (await store.state())!;
    const row = { phase, step, at: new Date(now).toISOString(), result, model: last?.data.model, intention: last?.content, actions: last?.data.outcomes, region: s.world?.region, activity: s.activity.kind, materials: s.world?.materials };
    rows.push(row);
    console.log(JSON.stringify({ phase, step, model: row.model, intention: row.intention, region: row.region, actions: (row.actions as { action: string; result: string; code?: string }[] | undefined)?.map((a) => `${a.action}:${a.result}${a.code ? '(' + a.code + ')' : ''}`) }));
    now += 6 * 60000; // one real decision interval; the engine reconciles the activity in between
    return last;
  };
  // Phase 1: spontaneous.
  for (let i = 0; i < 6; i++) await run('espontanea', 'decisao ' + (i + 1));
  // Phase 2: induced sequence.
  const steps: [string, string][] = [
    ['viajar', 'Para este teste, vá até a floresta com a ação viajar (destino floresta).'],
    ['esperar', 'Se ainda estiver a caminho, espere (não proponha ações, ou proponha só memória/pergunta). Se já chegou, explore o riacho com explorar (local riacho).'],
    ['explorar', 'Explore um local da floresta com explorar e observe o que existe lá. Registre uma pergunta em aberto (ação pergunta, acao abrir) sobre algo que percebeu, se quiser.'],
    ['coletar', 'Colete alguns galhos e juncos ou cipós disponíveis aqui com coletar (veja place.recursos). Depois volte para casa ou vá à oficina com viajar.'],
    ['viajar-oficina', 'Vá até a oficina com viajar (destino oficina) se ainda não estiver lá.'],
    ['oficina', 'Na oficina, colete do estoque o que precisar (coletar tabuas, arame, lamparinas, vidro) para um objeto que você queira inventar. Use consultar componentes se quiser ver as regras.'],
    ['projetar', 'Projete uma invenção sua com inventar (acao projetar), com componentes, materiais que você tem e conexões. Pode ser qualquer coisa útil ou bonita para você.'],
    ['construir', 'Construa a invenção que projetou com inventar (acao construir). Se faltar material, colete do estoque antes.'],
    ['construir2', 'Continue construindo (inventar construir) se ainda não terminou; senão teste (inventar testar).'],
    ['testar', 'Teste a invenção com inventar (acao testar) e, se algo não funcionou, revise o projeto (inventar projetar com o mesmo id).'],
    ['pesquisar', 'Pesquise uma pergunta real relacionada ao que você inventou ou percebeu, com pesquisar (source opcional). Você está fora de casa: se for preciso, viaje para casa ou para a biblioteca antes.'],
    ['casa', 'Volte para casa com viajar (destino casa) se ainda não estiver lá.'],
    ['pesquisar2', 'Em casa, pesquise uma pergunta real com pesquisar (sem source, deixe o motor escolher).'],
    ['ler', 'Leia um dos resultados que tenha doc com ler (documento = o doc do resultado, secao null).'],
    ['anotar', 'Faça uma anotação sobre o que leu (anotar) e, se fizer sentido, registre uma habilidade ou procedimento com evidências reais do que construiu e testou.'],
  ];
  for (const [step, addon] of steps) await run('induzida', step, addon);
  const kinds = ['viagem', 'descoberta', 'exploracao', 'coleta', 'pergunta', 'pesquisa', 'leitura', 'livro', 'anotacao', 'invencao', 'teste_invencao', 'habilidade', 'procedimento', 'sonho'];
  const counts = Object.fromEntries(await Promise.all(kinds.map(async (k) => [k, (await store.records(k)).length] as const)));
  const sample = Object.fromEntries(await Promise.all(['descoberta', 'pesquisa', 'leitura', 'invencao', 'teste_invencao', 'anotacao'].map(async (k) => [k, (await store.records(k)).slice(-3).map((r) => ({ content: r.content, data: k === 'leitura' ? { ...r.data, texto: String(r.data.texto ?? '').slice(0, 200) } : r.data }))] as const)));
  mkdirSync('artifacts/beyond', { recursive: true });
  writeFileSync(process.env.BEYOND_OUT ?? 'artifacts/beyond/homologation.json', JSON.stringify({ note: 'Cópia DESCARTÁVEL do backup de produção; fase 1 espontânea, fase 2 INDUZIDA (prompt identificado). Chamadas reais a modelos e fontes.', backup: process.env.BEYOND_BACKUP!.split(/[\\/]/).pop(), rows, counts, sample }, null, 1));
  console.log('counts', counts);
}, 3600000);
