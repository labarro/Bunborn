import type { Env } from './provider';
import { Store, decode, type Row } from './store';
import { periodLabel, periodOf } from '../shared/world';
import type { RecordEntry } from '../shared/domain';
/**
 * Personality for the observer, from evidence (04/12). It separates:
 *  - what she declared about herself (identity, interests: her words, with their evidence);
 *  - body care (eating, drinking, sleeping, hygiene): physiology, never a trait or a preference;
 *  - free choices: what she chose to do when the body asked for nothing urgent (hunger, thirst and
 *    sleep below their "felt" levels, some energy left), the only comparable situations where a
 *    choice says something about her; with the hour of the day and concrete examples.
 * No psychological diagnosis and no label is inferred; small samples are said to be small.
 */
const care = new Set(['comer', 'beber', 'dormir', 'higiene', 'caminhar', 'viajar']);
export function choices(done: RecordEntry[]) {
  const free: Record<string, number> = {};
  const byPeriod: Record<string, Record<string, number>> = {};
  const bodyCare: Record<string, { n: number; startMean: number }> = {};
  const examples: Record<string, { at: number; intention: string }[]> = {};
  let sample = 0;
  for (const r of done) {
    const a = r.data.activity as { kind?: string; startNeeds?: Record<string, number>; involuntary?: boolean; intention?: string; until?: number } | undefined;
    if (!a?.kind || a.involuntary) continue;
    const n = a.startNeeds;
    if (care.has(a.kind)) {
      const need = { comer: 'fome', beber: 'sede', dormir: 'sono', higiene: 'higiene' }[a.kind as 'comer'];
      if (need && n) {
        const c = (bodyCare[a.kind] ??= { n: 0, startMean: 0 });
        c.startMean = (c.startMean * c.n + Number(n[need] ?? 0)) / (c.n + 1);
        c.n++;
      }
      continue;
    }
    // Comparable situation: nothing urgent in the body, so other options were open.
    if (!n || n.fome >= 70 || n.sede >= 70 || n.sono >= 75 || (n.energia ?? 100) <= 25) continue;
    sample++;
    free[a.kind] = (free[a.kind] ?? 0) + 1;
    const period = periodLabel[periodOf(Number(a.until ?? r.virtualAt))];
    (byPeriod[period] ??= {})[a.kind] = (byPeriod[period][a.kind] ?? 0) + 1;
    const ex = (examples[a.kind] ??= []);
    if (ex.length < 3 && a.intention && !ex.some((e) => e.intention === a.intention)) ex.push({ at: r.realAt, intention: a.intention.slice(0, 200) });
  }
  const share = (m: Record<string, number>) => {
    const total = Object.values(m).reduce((x, y) => x + y, 0);
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([kind, count]) => ({ kind, count, fraction: total ? Math.round((count / total) * 100) / 100 : 0 }));
  };
  return {
    amostra: sample,
    escolhasLivres: share(free),
    porPeriodo: Object.fromEntries(Object.entries(byPeriod).map(([p, m]) => [p, share(m).slice(0, 3)])),
    exemplos: examples,
    cuidadosDoCorpo: Object.fromEntries(Object.entries(bodyCare).map(([k, v]) => [k, { vezes: v.n, nivelMedioAoComecar: Math.round(v.startMean) }])),
  };
}
const memo = new WeakMap<object, { expires: number; value: unknown }>();
export async function personality(env: Env) {
  const hit = memo.get(env.DB);
  if (hit && hit.expires > Date.now()) return hit.value;
  const store = new Store(env.DB);
  const state = await store.state();
  if (!state) return { born: false };
  const [done, identity, interests, observed] = await Promise.all([
    env.DB.prepare("SELECT * FROM records WHERE kind='atividade_concluida' ORDER BY seq DESC LIMIT 800").all<Row>(),
    store.latest('identidade', 30),
    store.latest('interesse', 30),
    env.DB.prepare("SELECT COUNT(*) AS n, MIN(real_at) AS first, MAX(real_at) AS last FROM records WHERE kind='comportamento'").first<{ n: number; first: number; last: number }>(),
  ]);
  const rows = done.results.map(decode);
  const value = {
    born: true,
    declarado: {
      nome: state.identity.name,
      descricao: state.identity.description,
      tracos: Object.entries(state.identity.traits).map(([campo, t]) => ({ campo, valor: t.value, versao: t.version, evidencias: t.evidence.length })),
      mudancas: identity.map((r) => ({ at: r.realAt, campo: r.data.field, valor: r.content, anterior: (r.data.previous as { value?: string } | null)?.value ?? null })),
    },
    interesses: [...new Map(interests.map((r) => [r.entityId, r])).values()].map((r) => ({ tema: r.content, status: r.data.status, declaradoEm: r.realAt, evidencias: ((r.data.evidence ?? []) as unknown[]).length })),
    observado: { periodo: rows.length ? { de: rows[rows.length - 1].realAt, ate: rows[0].realAt, atividades: rows.length } : null, ...choices(rows) },
    registrosDeTendencia: observed,
    nota: 'Escolhas livres = atividades começadas quando fome, sede e sono estavam abaixo do nível sentido e havia energia (outras opções estavam abertas). Cuidar do corpo é fisiologia, não traço. Nada aqui é diagnóstico.',
  };
  memo.set(env.DB, { expires: Date.now() + 600000, value });
  return value;
}
