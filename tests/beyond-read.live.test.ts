// Reading with REAL models and a REAL source, on a DISPOSABLE copy of the production backup (01/12).
// Induced (identified in the prompt): search at home, read a result section by section, note it.
// Run: node scripts/beyond-homologation.mjs --read
import { it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { Store } from '../worker/store';
import { tick } from '../worker/engine';
import { RoutedProvider } from '../worker/ai/cognition';
import type { Env } from '../worker/provider';
import { loadBackup } from './backup-fixture';

const live = process.env.BENCH === '1' && !!process.env.BEYOND_BACKUP && process.env.BEYOND_READ === '1';
it.skipIf(!live)('reading a real document with real models (disposable copy)', async () => {
  const d = loadBackup(process.env.BEYOND_BACKUP!);
  const env = { DB: d.db, ENVIRONMENT_ID: 'tool-tests', ENVIRONMENT: 'benchmark', MIN_DECISION_MINUTES: '0', OUTAGE_MINUTES: '100000', FREE_TIER_CONFIRMED: 'true', GEMINI_API_KEY: process.env.BENCH_GEMINI, GROQ_API_KEY: process.env.BENCH_GROQ, NVIDIA_API_KEY: process.env.BENCH_NVIDIA, AI_PROVIDERS: 'gemini,groq,nvidia', MODEL_LITE: 'gemini-3.1-flash-lite', MODEL_FLASH: 'gemini-3-flash-preview', LITE_DAILY_LIMIT: '440', FLASH_DAILY_LIMIT: '16' } as unknown as Env;
  const store = new Store(d.db);
  const st = (await store.state())!;
  st.needs = { ...st.needs, fome: 15, sede: 15, sono: 20, energia: 85, saude: 80 };
  st.activity = { kind: 'observar', until: 0, target: 'descanso', intention: st.activity.intention };
  st.queue = []; st.nextDecisionAt = 0;
  d.sqlite.prepare("UPDATE world SET state=? WHERE id='principal'").run(JSON.stringify(st));
  let now = Date.now();
  const rows: Record<string, unknown>[] = [];
  const steps = [
    'Pesquise com pesquisar (sem source) como a luz se decompõe num prisma.',
    'Leia com ler um resultado de pesquisa que tenha doc (documento = o doc, secao null).',
    'Continue a leitura do mesmo documento com ler (secao null).',
    'Faça uma anotação (anotar) sobre o que leu, no tipo que preferir.',
  ];
  for (const addon of steps) {
    const before = (await store.latest('intencao', 1))[0]?.id;
    try { await tick(env, now, new RoutedProvider(env, store, fetch, 'TESTE INDUZIDO DE HOMOLOGAÇÃO (cópia descartável): ' + addon)); } catch (e) { rows.push({ addon, erro: String(e) }); }
    const last = (await store.latest('intencao', 1))[0];
    const r = last && last.id !== before ? { addon, model: last.data.model, intention: last.content, actions: last.data.outcomes } : { addon, semDecisao: true };
    rows.push(r);
    console.log(JSON.stringify(r).slice(0, 500));
    now += 7 * 60000;
  }
  const reads = (await store.latest('leitura', 6)).filter((x) => x.data.documento).map((x) => ({ content: x.content, fonte: x.data.fonte, licenca: x.data.licenca, trecho: String(x.data.texto ?? '').slice(0, 160) }));
  const books = (await store.latest('livro', 4)).map((x) => ({ titulo: x.content, status: x.data.status, position: x.data.position, total: x.data.total }));
  const notes = (await store.latest('anotacao', 4)).map((x) => ({ tipo: x.data.tipo, texto: x.content.slice(0, 300) }));
  mkdirSync('artifacts/beyond', { recursive: true });
  writeFileSync('artifacts/beyond/reading-homologation.json', JSON.stringify({ note: 'Cópia DESCARTÁVEL; passos INDUZIDOS; modelos e fonte reais.', rows, reads, books, notes }, null, 1));
  console.log(JSON.stringify({ reads, books, notes }).slice(0, 1500));
}, 1800000);
