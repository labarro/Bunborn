import type { Env } from './provider';
import { classify, failureLabel, type FailureCategory } from '../shared/outcomes';
import { closest, normalize } from '../shared/similarity';
import { Store, decode, type Row } from './store';
import type { RecordEntry, State } from '../shared/domain';
/**
 * Cognitive Integrity (04/12): observation of how her decisions turn into what happens, built ONLY
 * from stored records, deterministic and without any model call. Nothing here is sent to her: these
 * numbers are for diagnosis, never goals. Cached per window in the Durable Object memory (D1 reads
 * stay bounded: one indexed scan of the window every few minutes, whoever is watching).
 */
const memo = new WeakMap<object, Map<string, { expires: number; value: unknown }>>();
async function cached<T>(env: Env, key: string, ttl: number, compute: () => Promise<T>): Promise<T> {
  let m = memo.get(env.DB);
  if (!m) memo.set(env.DB, (m = new Map()));
  const hit = m.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await compute();
  m.set(key, { expires: Date.now() + ttl, value });
  return value;
}
type Outcome = { index?: number; action: string; result: string; code?: string };
/** Pure summary of a window of records (also used by scripts over backups). */
export function summarize(rows: RecordEntry[]) {
  const intents = rows.filter((r) => r.kind === 'intencao');
  const later = new Map<string, RecordEntry>();
  for (const r of rows.filter((x) => x.kind === 'resultado_acao')) later.set(`${r.data.decisionId}#${r.data.index ?? 'p'}`, r);
  const status: Record<string, number> = {};
  const categories: Record<string, number> = {};
  const codes: Record<string, number> = {};
  const byTool: Record<string, { feitas: number; recusadas: number }> = {};
  const byModel: Record<string, { decisoes: number; acoes: number; recusadas: number }> = {};
  let system = 0, own = 0;
  for (const i of intents) {
    const model = String(i.data.model ?? '?');
    byModel[model] ??= { decisoes: 0, acoes: 0, recusadas: 0 };
    byModel[model].decisoes++;
    for (const o of (i.data.outcomes ?? []) as Outcome[]) {
      // A step that waited (plan) or a pending painting counts by its final result when known.
      const fin = later.get(`${i.id}#${o.index ?? 'x'}`) ?? (o.result === 'pendente' ? later.get(`${i.id}#p`) : undefined);
      const result = fin ? String(fin.data.status) : o.result;
      const code = fin ? (fin.data.code as string | undefined) : o.code;
      status[result] = (status[result] ?? 0) + 1;
      const tool = o.action.split(':')[0];
      byTool[tool] ??= { feitas: 0, recusadas: 0 };
      byModel[model].acoes++;
      if (result === 'feita') byTool[tool].feitas++;
      if (result === 'recusada' || result === 'cancelada') {
        const f = classify(code);
        if (result === 'recusada') { byTool[tool].recusadas++; byModel[model].recusadas++; }
        categories[f.category] = (categories[f.category] ?? 0) + 1;
        codes[code ?? '?'] = (codes[code ?? '?'] ?? 0) + 1;
        if (f.system) system++; else own++;
      }
    }
  }
  const actions = Object.values(status).reduce((a, b) => a + b, 0);
  const pct = (n: number) => (actions ? Math.round((n / actions) * 1000) / 10 : 0);
  // Novelty of experience (diagnosis only): what happened that is new, beyond words that differ.
  const kinds = (k: string) => rows.filter((r) => r.kind === k).length;
  const diaries = rows.filter((r) => r.kind === 'diario').sort((a, b) => a.realAt - b.realAt);
  let similar = 0, echoes = 0;
  diaries.forEach((d, i) => {
    if (!i) return;
    const c = closest(d.content, diaries.slice(Math.max(0, i - 6), i).map((x) => ({ id: x.id, content: x.content, realAt: x.realAt })));
    similar += c.words;
    if (c.words >= 0.3 || c.sameOpening) echoes++;
  });
  // Themes: the most frequent content words of her diary in the window (lexical, no embeddings).
  const stop = new Set(['sobre', 'quando', 'ainda', 'depois', 'agora', 'minha', 'minhas', 'mesmo', 'mesma', 'entre', 'antes', 'apenas', 'algo', 'cada', 'essa', 'esse', 'isso', 'esta', 'este', 'como', 'mais', 'pela', 'pelo', 'para', 'onde', 'tudo', 'outra', 'outro', 'sinto', 'senti', 'estou', 'tenho', 'havia', 'muito', 'pouco']);
  const freq = new Map<string, number>();
  for (const d of diaries) for (const w of new Set(normalize(d.content).split(' ').filter((x) => x.length >= 5 && !stop.has(x)))) freq.set(w, (freq.get(w) ?? 0) + 1);
  const themes = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, n]) => ({ tema: w, entradas: n, fracao: diaries.length ? Math.round((n / diaries.length) * 100) / 100 : 0 }));
  const novelty = {
    descobertas: rows.filter((r) => r.kind === 'descoberta' && r.data.primeira).length,
    perguntasAbertas: rows.filter((r) => r.kind === 'pergunta').length,
    pesquisas: kinds('pesquisa'),
    leituras: rows.filter((r) => r.kind === 'livro' || (r.kind === 'leitura' && r.data.documento)).length,
    conceitosDeclarados: rows.filter((r) => r.kind === 'conceito' && !r.data.researchId).length,
    hipotesesOuExperimentos: kinds('experimento'),
    invencoes: kinds('invencao'),
    obrasNovas: new Set(rows.filter((r) => r.kind === 'artefato' && Number(r.data.version) === 1).map((r) => r.entityId)).size,
    revisoes: rows.filter((r) => r.kind === 'artefato' && Number(r.data.version) > 1).length,
    projetosAvancados: new Set(rows.filter((r) => r.kind === 'projeto').map((r) => r.entityId)).size,
    viagens: rows.filter((r) => r.kind === 'viagem' && r.data.arrived).length,
    diarios: diaries.length,
    diariosParecidos: echoes,
    similaridadeMediaDiario: diaries.length > 1 ? Math.round((similar / (diaries.length - 1)) * 100) / 100 : null,
    temasDoDiario: themes,
  };
  return {
    decisoes: intents.length,
    acoes: actions,
    status,
    taxa: { feitas: pct(status.feita ?? 0), recusadas: pct(status.recusada ?? 0), adiadas: pct(status.adiada ?? 0), pendentes: pct(status.pendente ?? 0), canceladas: pct(status.cancelada ?? 0) },
    recusasPorCategoria: Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, { n: v, label: failureLabel[k as FailureCategory] }])),
    recusasDoSistema: system,
    recusasPorEscolha: own,
    codigos: Object.fromEntries(Object.entries(codes).sort((a, b) => b[1] - a[1]).slice(0, 15)),
    porFerramenta: byTool,
    porModelo: byModel,
    interrupcoes: rows.filter((r) => r.kind === 'interrupcao').map((r) => ({ at: r.realAt, causa: r.data.cause ?? (r.data.frozen ? 'sistema_fora_do_ar' : 'intervalo'), minutosReais: Math.round(Number(r.data.realMinutes ?? 0)) })),
    novidade: novelty,
  };
}
/** What is happening now, for the observer: activity, plan, last result, impediment (facts only). */
export function now(state: State, lastIntent: RecordEntry | null, lastError: RecordEntry | null, at: number) {
  const ongoing = state.activity.until > state.virtualMinutes;
  const minutesLeft = ongoing ? Math.round((state.activity.until - state.virtualMinutes) / state.multiplier) : 0;
  // 15/12: a stopped engine looked like sleep for ten days. A state not saved for 15 min while not
  // paused means the engine is not running (the clock is frozen, nothing she lives).
  const situacao = !state.paused && at - state.updatedAt > 15 * 60000
    ? 'motor_parado'
    : state.paused
    ? 'pausada'
    : state.cognitiveHold
      ? 'cognicao_indisponivel'
      : state.failures > 0
        ? 'aguardando_recuperacao'
        : state.activity.involuntary && ongoing
          ? 'dormindo_por_exaustao'
          : state.world?.travel && ongoing
            ? 'viajando'
            : ongoing
              ? state.activity.kind === 'dormir'
                ? 'dormindo'
                : ['descansar', 'observar'].includes(state.activity.kind)
                  ? state.activity.kind === 'descansar' ? 'descansando' : 'contemplando'
                  : 'em_atividade'
              : state.plan?.length
                ? 'aguardando_plano'
                : state.nextDecisionAt > at
                  ? 'sem_atividade'
                  : 'aguardando_decisao';
  const outcomes = (lastIntent?.data.outcomes ?? []) as Outcome[];
  return {
    situacao,
    atividade: { kind: state.activity.kind, alvo: state.activity.target, emAndamento: ongoing, minutosReaisRestantes: minutesLeft, involuntaria: !!state.activity.involuntary },
    intencaoDeclarada: lastIntent?.content ?? null,
    ultimaDecisaoHaMinutos: state.lastDecisionAt ? Math.round((at - state.lastDecisionAt) / 60000) : null,
    proximaDecisaoEmMinutos: state.nextDecisionAt > at ? Math.round((state.nextDecisionAt - at) / 60000) : 0,
    plano: (state.plan ?? []).map((p) => ({ etapa: p.label, esperando: p.after })),
    pinturasPendentes: (state.pendingPaintings ?? []).map((p) => ({ titulo: p.title, tentativas: p.attempts, proxima: p.nextAttemptAt })),
    ultimoResultado: outcomes.map((o) => ({ acao: o.action, resultado: o.result, ...(o.code ? { codigo: o.code } : {}) })),
    impedimento: state.cognitiveHold
      ? { tipo: 'cognicao', desde: state.cognitiveHold.since, codigo: state.cognitiveHold.code }
      : state.failures > 0 && lastError
        ? { tipo: 'cognicao', desde: lastError.realAt, codigo: String(lastError.data.code ?? '') }
        : null,
  };
}
export async function integrity(env: Env, hours = 24) {
  const h = [24, 72, 168].includes(hours) ? hours : 24;
  return cached(env, 'integrity:' + h, h === 24 ? 180000 : 900000, async () => {
    const store = new Store(env.DB);
    const state = await store.state();
    if (!state) return { born: false };
    const at = Date.now();
    const since = at - h * 3600000;
    const kinds = ['intencao', 'resultado_acao', 'diario', 'pesquisa', 'leitura', 'livro', 'pergunta', 'conceito', 'experimento', 'invencao', 'artefato', 'projeto', 'descoberta', 'viagem', 'interrupcao'];
    const [rows, lastError] = await Promise.all([
      env.DB.prepare(`SELECT * FROM records WHERE real_at>=? AND kind IN (${kinds.map(() => '?').join(',')}) ORDER BY seq`).bind(since, ...kinds).all<Row>(),
      env.DB.prepare("SELECT * FROM records WHERE kind='erro' ORDER BY seq DESC LIMIT 1").first<Row>(),
    ]);
    const records = rows.results.map(decode);
    const lastIntent = [...records].reverse().find((r) => r.kind === 'intencao') ?? (await store.latest('intencao', 1))[0] ?? null;
    return { born: true, janelaHoras: h, desde: since, agora: now(state, lastIntent, lastError ? decode(lastError) : null, at), ...summarize(records), nota: 'Indicadores de observação, calculados só a partir dos registros; nada disso é enviado a ela nem é meta.' };
  });
}
