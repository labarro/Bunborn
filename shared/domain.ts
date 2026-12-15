import { z } from 'zod';
import { GRID, approach as houseApproach, defaultPosition, houseObjects, pathfind as housePathfind, rooms, validLayout as houseValidLayout, type HouseObject, type RoomId } from './house.ts';
import { species, type Plot } from './world.ts';
import { regionIds, type WorldState } from './regions.ts';
import { inventionSpecSchema } from './inventions.ts';
import { materialIds } from './materials.ts';
import { structureTypes } from './structures.ts';
export const categories = [
  'episodica',
  'semantica',
  'procedimental',
  'afetiva',
  'autobiografica',
  'identidade',
  'prospectiva',
  'trabalho',
] as const;
export const categoryLabels: Record<string, string> = {
  episodica: 'Episódica',
  semantica: 'Semântica',
  procedimental: 'Procedimental',
  afetiva: 'Afetiva',
  autobiografica: 'Autobiográfica',
  identidade: 'Identidade',
  prospectiva: 'Prospectiva',
  trabalho: 'De trabalho',
};
const text = z.string().min(1).max(2000);
const short = z.string().min(1).max(160);
const evidence = z.array(z.string().max(100)).min(1).max(8);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const coord = z.number().min(0).max(512);
const point = z.object({ x: coord, y: coord }).strict();
export const strokeSchema = z.discriminatedUnion('tool', [
  z.object({ tool: z.literal('pincel'), color: hex, size: z.number().min(1).max(64), points: z.array(point).min(1).max(64) }).strict(),
  z.object({ tool: z.literal('retangulo'), color: hex, fill: z.boolean(), x: coord, y: coord, w: coord, h: coord }).strict(),
  z.object({ tool: z.literal('elipse'), color: hex, fill: z.boolean(), cx: coord, cy: coord, rx: coord, ry: coord }).strict(),
  z.object({ tool: z.literal('poligono'), color: hex, fill: z.boolean(), points: z.array(point).min(3).max(64) }).strict(),
  z.object({ tool: z.literal('texto'), color: hex, x: coord, y: coord, size: z.number().min(4).max(96), text: z.string().min(1).max(80) }).strict(),
]);
export type Stroke = z.infer<typeof strokeSchema>;
/** What she can create now. */
export const creatableArtifactSchema = z.discriminatedUnion('format', [
  z.object({ format: z.literal('texto'), content: z.string().min(1).max(12000) }).strict(),
  // Painting (25/11): a canvas with brush, shapes and text. A 32x32 index grid came out as a
  // single colour twice in production; models handle coordinates and shapes far better.
  z
    .object({
      format: z.literal('pintura'),
      width: z.number().int().min(16).max(512),
      height: z.number().int().min(16).max(512),
      background: hex,
      strokes: z.array(strokeSchema).min(1).max(160),
    })
    .strict(),
  z
    .object({
      format: z.literal('musica'),
      tempo: z.number().int().min(40).max(200),
      notes: z
        .array(
          z
            .object({
              pitch: z.number().int().min(36).max(96),
              beats: z.number().min(0.125).max(8),
            })
            .strict(),
        )
        .min(1)
        .max(128),
    })
    .strict(),
  z
    .object({
      format: z.literal('objeto'),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      shape: z.enum(['vaso', 'escultura', 'quadro']),
    })
    .strict(),
]);
/**
 * Every stored work, including the retired pixel grid: models wrote it row by row, background
 * first, and either ran out of output room or filled the whole grid with one colour (production
 * 25/11, Nemotron trace). Old pixel works stay valid and visible; new ones use the canvas.
 */
const pixelsSchema = z
  .object({
    format: z.literal('pixels'),
    palette: z.array(hex).min(1).max(16),
    pixels: z.array(z.array(z.number().int().min(0).max(15)).min(1).max(32)).min(1).max(32),
  })
  .strict();
export const artifactSchema = z.discriminatedUnion('format', [...creatableArtifactSchema.options, pixelsSchema]);
export const researchSources = ['wikipedia', 'wikipedia_en', 'wikidata', 'wikcionario', 'wikisource', 'openlibrary', 'gutenberg', 'arxiv', 'crossref', 'europepmc', 'doaj', 'arte_aic', 'arte_met', 'commons', 'nasa_imagens'] as const;
export const newsFeeds = ['nasa_noticias', 'eso', 'agencia_brasil', 'sciencedaily', 'phys'] as const;
const doc = z.string().min(3).max(300);
export const actionSchema = z.discriminatedUnion('type', [
  z.object({type:z.literal('interromper'),reason:short}).strict(),
  z.object({ type: z.literal('ler_obra'), id: short }).strict(),
  z.object({ type: z.literal('recordar'), query: short }).strict(),
  z
    .object({
      type: z.literal('atividade'),
      activity: z.enum([
        'comer',
        'beber',
        'dormir',
        'higiene',
        'descansar',
        'observar',
        'organizar',
      ]),
      minutes: z.number().int().min(5).max(480),
      // Where (optional): descansar/observar can use any object that offers it; null = the usual spot.
      objectId: z.string().max(160).nullable().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('pesquisar'),
      // Optional (01/12): without a source the engine picks one or two from the words of the question.
      source: z.enum([...researchSources, 'auto']).nullable().optional(),
      query: short,
    })
    .strict(),
  z
    .object({
      type: z.literal('relacionar'),
      from: short,
      to: short,
      relation: short,
      status: z.enum(['hipotese', 'opiniao', 'fonte_consultada']),
      evidence,
    })
    .strict(),
  z.object({ type: z.literal('diario'), content: text }).strict(),
  z.object({ type: z.literal('mensagem'), content: text }).strict(),
  z
    .object({
      type: z.literal('memoria'),
      category: z.enum(categories),
      content: text,
      confidence: z.number().min(0).max(1),
      status: z.enum(['hipotese', 'opiniao', 'ficcao', 'incerto', 'fonte_consultada','observacao','fato_do_ambiente']),
      evidence,
    })
    .strict(),
  z
    .object({
      type: z.literal('identidade'),
      field: z.enum([
        'nome',
        'autodescricao',
        'preferencia',
        'valor',
        'crenca',
        'estilo',
        'aparencia',
      ]),
      value: short,
      evidence,
    })
    .strict(),
  z
    .object({
      type: z.literal('interesse'),
      id: short,
      topic: short,
      change: z.number().min(-0.1).max(0.1),
      status: z.enum(['ativo', 'adormecido', 'abandonado']),
      evidence,
    })
    .strict(),
  z
    .object({
      type: z.literal('projeto'),
      id: short,
      title: short,
      steps: z.array(short).min(1).max(12),
      completed: z.array(z.number().int().min(0).max(11)).max(12),
      status: z.enum(['ativo', 'suspenso', 'abandonado', 'concluido']),
      horizon: z.enum(['curto', 'medio', 'longo']),
      evidence,
    })
    .strict(),
  z
    .object({
      type: z.literal('criar'),
      id: short,
      title: short,
      motivation: short,
      projectId: z.string().max(160).nullable(),
      artifact: creatableArtifactSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal('mover'),
      objectId: short,
      x: z.number().int().min(0).max(GRID.w - 1),
      y: z.number().int().min(0).max(GRID.h - 1),
    })
    .strict(),
  z.object({ type: z.literal('expor'), artifactId: short, objectId: short }).strict(),
  z.object({ type: z.literal('recurso'), id: short, title: short, reason: text, catalogId: z.string().max(60).nullable().optional() }).strict(),
  // House v2 (26/11): personal touches, garden, catalogue on demand, playing her own music.
  z.object({ type: z.literal('decorar'), objectId: z.string().max(160).nullable(), room: z.enum(['quarto', 'estudio', 'banheiro', 'sala', 'cozinha']).nullable(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict(),
  z.object({ type: z.literal('guardar'), objectId: short }).strict(),
  // Learning (27/11): skills she recognises in herself, procedures she worked out, experiments
  // whose measurements come from the engine, and sections of long text works.
  z.object({ type: z.literal('habilidade'), id: short, nome: short, descricao: short, tecnicas: z.array(short).max(6), limitacoes: z.string().max(160).nullable(), evidence }).strict(),
  z.object({ type: z.literal('procedimento'), id: short, titulo: short, contexto: z.enum(['pintura', 'escrita', 'musica', 'jardim', 'pesquisa', 'experimento', 'organizacao', 'outro']), passos: z.array(short).min(1).max(8), evidence }).strict(),
  z.object({ type: z.literal('experimento'), acao: z.enum(['iniciar', 'medir', 'concluir', 'abandonar']), id: short, pergunta: z.string().max(160).nullable(), hipotese: z.string().max(160).nullable(), variavel: z.string().max(160).nullable(), grupos: z.array(z.object({ canteiro: short, condicao: short }).strict()).max(4).nullable(), conclusao: z.string().max(2000).nullable() }).strict(),
  z.object({ type: z.literal('obra_secao'), id: short, secao: short, conteudo: z.string().min(1).max(4000), modo: z.enum(['adicionar', 'substituir']) }).strict(),
  // A concept she understood (an idea, phenomenon, theory), grounded in evidence; a search query is not one.
  z.object({ type: z.literal('conceito'), id: short, nome: short, descricao: z.string().min(1).max(600), aliases: z.array(z.string().max(80)).max(6), evidence }).strict(),
  // Walk to a room (quarto, estudio, banheiro, sala, cozinha, jardim) or to an object.
  z.object({ type: z.literal('ir'), destino: short }).strict(),
  z.object({ type: z.literal('jardim'), acao: z.enum(['plantar', 'regar', 'colher']), canteiro: short, especie: z.enum(Object.keys(species) as [string, ...string[]]).nullable() }).strict(),
  z.object({ type: z.literal('catalogo'), categoria: z.string().max(40).nullable() }).strict(),
  z.object({ type: z.literal('tocar'), artifactId: short, objectId: short }).strict(),
  // ── A World Beyond (01/12) ──
  // Reading real documents in sections (a document id from a result, or its link), notes, open questions, her library.
  z.object({ type: z.literal('ler'), documento: doc, secao: z.number().int().min(0).max(999).nullable() }).strict(),
  z.object({ type: z.literal('anotar'), documento: doc, secao: z.number().int().min(0).max(999).nullable(), tipo: z.enum(['trecho', 'resumo', 'interpretacao', 'pergunta', 'ideia', 'contradicao', 'referencia', 'discordancia']), texto: z.string().min(1).max(1200) }).strict(),
  z.object({ type: z.literal('pergunta'), acao: z.enum(['abrir', 'responder', 'abandonar']), id: short, texto: z.string().max(300).nullable(), resposta: z.string().max(1200).nullable() }).strict(),
  z.object({ type: z.literal('biblioteca'), acao: z.enum(['guardar', 'colecao', 'concluir', 'abandonar', 'retomar', 'recomendar']), documento: doc, colecao: z.string().max(60).nullable(), nota: z.string().max(400).nullable() }).strict(),
  z.object({ type: z.literal('atualidades'), fonte: z.enum(newsFeeds).nullable(), tema: z.string().max(120).nullable() }).strict(),
  // What exists, on demand (the catalogue is not sent every cycle).
  z.object({ type: z.literal('consultar'), topico: z.enum(['fontes', 'lugares', 'materiais', 'componentes', 'inventario', 'receitas', 'biblioteca', 'ferramentas']) }).strict(),
  // The world outside: walking to another region, exploring a spot, collecting what is there.
  z.object({ type: z.literal('viajar'), destino: z.enum(regionIds as [string, ...string[]]) }).strict(),
  z.object({ type: z.literal('explorar'), local: z.string().max(60).nullable() }).strict(),
  z.object({ type: z.literal('coletar'), recurso: z.string().max(60), quantidade: z.number().int().min(1).max(6) }).strict(),
  // Workshop: turn materials into others; design, build, test, use, take apart an invention.
  z.object({ type: z.literal('preparar'), receita: z.string().max(40), vezes: z.number().int().min(1).max(4) }).strict(),
  z.object({ type: z.literal('inventar'), acao: z.enum(['projetar', 'construir', 'testar', 'usar', 'desmontar', 'abandonar']), id: z.string().regex(/^[a-z0-9_]{1,40}$/), projeto: inventionSpecSchema.nullable(), alvo: z.string().max(60).nullable() }).strict(),
  z.object({ type: z.literal('cozinhar'), nome: z.string().min(1).max(80), ingredientes: z.array(z.object({ item: z.enum(materialIds as [string, ...string[]]), quantidade: z.number().int().min(1).max(4) }).strict()).min(1).max(6) }).strict(),
  // Personal direction and meaning, only when she wants: aspirations, what an object means to her, what she shows visitors.
  z.object({ type: z.literal('aspiracao'), acao: z.enum(['declarar', 'revisar', 'abandonar']), id: short, texto: z.string().max(400).nullable(), evidence: z.array(z.string().max(100)).max(8) }).strict(),
  z.object({ type: z.literal('significado'), alvo: short, texto: z.string().min(1).max(400), evidence }).strict(),
  z.object({ type: z.literal('compartilhar'), alvo: short, nota: z.string().max(400).nullable() }).strict(),
  // Building outside (world building): plan, advance stage by stage with real materials, abandon or resume.
  z.object({ type: z.literal('construcao'), acao: z.enum(['projetar', 'avancar', 'abandonar', 'retomar']), id: z.string().regex(/^[a-z0-9_]{1,40}$/), tipo: z.enum(Object.keys(structureTypes) as [string, ...string[]]).nullable(), nome: z.string().max(80).nullable() }).strict(),
]);
export const decisionSchema = z
  .object({
    intention: short,
    summary: text,
    nextMinutes: z.number().int().min(3).max(60),
    complexNext: z.boolean(),
    actions: z.array(actionSchema).max(3),
  })
  .strict();
export type Decision = z.infer<typeof decisionSchema>;
export type InvalidAction = { type: string; issues: { path: string; message: string }[] };
// One malformed action must not discard the whole decision: valid actions run, malformed
// ones become explained rejections the creature sees in its next cycle.
const activityKinds = ['comer', 'beber', 'dormir', 'higiene', 'descansar', 'observar', 'organizar'];
// Purely formal tolerance: an over-long text is trimmed to the documented limit and an activity
// written as its own type ({type:'observar'}) is read as {type:'atividade'}. Content is never
// invented; anything else that is malformed is still rejected and explained.
function trimTooBig(value: unknown, issues: z.ZodIssue[]): unknown {
  const copy = structuredClone(value) as Record<string, unknown>;
  for (const issue of issues) {
    const max = (issue as { maximum?: unknown }).maximum;
    if (issue.code !== 'too_big' || typeof max !== 'number' || !issue.path.length) return null;
    let parent: Record<string, unknown> | undefined = copy;
    for (const key of issue.path.slice(0, -1)) parent = parent?.[key as string] as Record<string, unknown> | undefined;
    const last = issue.path[issue.path.length - 1] as string;
    if (!parent || typeof parent[last] !== 'string') return null;
    parent[last] = (parent[last] as string).slice(0, max);
  }
  return copy;
}
function normalizeAction(action: unknown): unknown {
  const a = action as Record<string, unknown> | null;
  // A painting with one malformed stroke keeps its valid strokes (the painter repaints it anyway;
  // 26/11 a single bad stroke discarded a whole creation). Nothing is invented.
  const art = a?.type === 'criar' ? (a.artifact as { format?: unknown; strokes?: unknown } | undefined) : undefined;
  if (art && art.format === 'pintura' && Array.isArray(art.strokes)) {
    const strokes = art.strokes.filter((x) => strokeSchema.safeParse(x).success);
    if (strokes.length && strokes.length < art.strokes.length) return { ...a, artifact: { ...art, strokes } };
  }
  // Experiment groups written as a map {canteiro: condição} are the same information as the list.
  if (a?.type === 'experimento' && a.grupos && typeof a.grupos === 'object' && !Array.isArray(a.grupos))
    a.grupos = Object.entries(a.grupos as Record<string, unknown>).map(([canteiro, v]) => ({ canteiro, condicao: typeof v === 'string' ? v : String((v as { condicao?: unknown } | null)?.condicao ?? JSON.stringify(v)).slice(0, 160) }));
  // An absent field that accepts null is read as null (Gemini's flattened schema may omit it);
  // nothing is invented: only "absent" becomes "none".
  if (a && typeof a === 'object' && typeof a.type === 'string') {
    const shape = (actionSchema.options as unknown as { shape: Record<string, z.ZodTypeAny> }[]).find((o) => (o.shape.type as unknown as { value: string }).value === a.type)?.shape;
    if (shape) for (const [k, v] of Object.entries(shape)) if (!(k in a) && v.safeParse(null).success && !v.safeParse(undefined).success) (a as Record<string, unknown>)[k] = null;
  }
  if (a && typeof a === 'object' && typeof a.type === 'string' && activityKinds.includes(a.type)) {
    const minutes = Number(a.minutes ?? a.duration ?? 30);
    return { type: 'atividade', activity: a.type, minutes: Math.max(5, Math.min(480, Math.round(Number.isFinite(minutes) ? minutes : 30))) };
  }
  return action;
}
export function parseDecision(raw: unknown): { decision: Decision; invalidActions: InvalidAction[] } {
  const loose = decisionSchema.extend({ actions: z.array(z.unknown()) });
  let candidate = raw;
  const first = loose.safeParse(candidate);
  if (!first.success) {
    const trimmed = trimTooBig(candidate, first.error.issues);
    if (trimmed) candidate = trimmed;
  }
  const envelope = loose.parse(candidate);
  const valid: z.infer<typeof actionSchema>[] = [];
  const invalidActions: InvalidAction[] = [];
  for (const extra of envelope.actions.slice(3))
    invalidActions.push({ type: String((extra as { type?: unknown } | null)?.type ?? 'desconhecida').slice(0, 40), issues: [{ path: 'actions', message: 'no máximo 3 ações por decisão; esta não foi executada' }] });
  for (const original of envelope.actions.slice(0, 3)) {
    const action = normalizeAction(original);
    let result = actionSchema.safeParse(action);
    if (!result.success) {
      const trimmed = trimTooBig(action, result.error.issues);
      if (trimmed) result = actionSchema.safeParse(trimmed);
    }
    if (result.success) valid.push(result.data);
    else
      invalidActions.push({
        type: String((action as { type?: unknown } | null)?.type ?? 'desconhecida').slice(0, 40),
        issues: result.error.issues.slice(0, 4).map((i) => ({ path: i.path.join('.'), message: i.message.slice(0, 160) })),
      });
  }
  return { decision: decisionSchema.parse({ ...envelope, actions: valid }), invalidActions };
}
export type Action = z.infer<typeof actionSchema>;
export type Artifact = z.infer<typeof artifactSchema>;
export type Point = { x: number; y: number };
export type HabitatObject = HouseObject;
/** House v2 state: wall colours she chose, objects she put away, garden beds. */
export type HouseState = { version: 2; walls?: Partial<Record<RoomId, string>>; inventory?: HabitatObject[]; garden?: Record<string, Plot> };
export type State = {
  schema: 1;
  id: 'principal';
  bornAt: number;
  updatedAt: number;
  virtualMinutes: number;
  multiplier: number;
  paused: boolean;
  revision: number;
  nextDecisionAt: number;
  decisions: number;
  failures: number;
  identity: {
    name: string | null;
    description: string;
    traits: Record<string, { value: string; evidence: string[]; version: number }>;
    version: number;
  };
  needs: Record<string, number>;
  motives: Record<string, number>;
  activity: { kind: string; until: number; target: string; intention: string; involuntary?: boolean; startNeeds?: Record<string, number> };
  queue?:State['activity'][];
  lastCompleted?:State['activity'];
  position: Point;
  objects: HabitatObject[];
  house?: HouseState;
  world?: WorldState;
  complexNext: boolean;
  lastConsolidation: number;
  working: string[];
  lastModel: string | null;
  lastDecisionAt?: number;
  /**
   * Cognitive Integrity (04/12): the rest of a decision whose actions wait for the body. Each item is
   * an action she chose, in her order; it runs when the activity before it ends, or is cancelled
   * (new decision with body actions, interromper, expiry), and its result is recorded either way.
   */
  plan?: PlanItem[];
  /** Paintings she decided to make while the painter could not answer; retried by the engine. */
  pendingPaintings?: PendingPainting[];
  /** Set while cognition is unavailable and she is idle: her time waits (recorded when it ends). */
  cognitiveHold?: { since: number; code: string; frozenMinutes: number };
  /** Kinds of the last activities she finished (monotony, 15/12). */
  recentKinds?: string[];
};
export type PlanItem = { id: string; decisionId: string; index: number; label: string; action: Action; requestedAt: number; after: string };
export type PendingPainting = { id: string; decisionId: string; action: Action; title: string; requestedAt: number; attempts: number; nextAttemptAt: number; lastError: string };
export type RecordEntry = {
  seq?: number;
  id: string;
  entityId: string;
  kind: string;
  category: string;
  content: string;
  data: Record<string, unknown>;
  realAt: number;
  virtualAt: number;
  importance: number;
  confidence: number;
  associations: string[];
  origin: string;
};
export const initialObjects: HabitatObject[] = houseObjects;
export function born(now: number): State {
  return {
    schema: 1,
    id: 'principal',
    bornAt: now,
    updatedAt: now,
    virtualMinutes: 0,
    multiplier: 6,
    paused: false,
    revision: 0,
    nextDecisionAt: now,
    decisions: 0,
    failures: 0,
    identity: { name: null, description: 'Identidade ainda em formação.', traits: {}, version: 0 },
    needs: { fome: 15, sede: 15, sono: 10, energia: 85, higiene: 90, conforto: 85, saude: 100 },
    motives: {
      curiosidade: 50,
      tedio: 10,
      satisfacao: 50,
      criatividade: 50,
      frustracao: 0,
      interacao: 20,
      motivacao: 50,
    },
    activity: {
      kind: 'observar',
      until: 0,
      target: 'descanso',
      intention: 'Conhecer o ambiente disponível.',
    },
    position: { ...defaultPosition },
    queue:[],
    objects: structuredClone(initialObjects),
    house: { version: 2 },
    complexNext: false,
    lastConsolidation: 0,
    working: [],
    lastModel: null,
  };
}
export const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
// Physiology, per virtual hour. Needs are body rules (not choices): they rise while awake,
// activities restore them, and neglect has consequences (energy drain, health loss and,
// at exhaustion, involuntary sleep). Rates are sized so the 6x clock and ~15 min decision
// cadence make needs matter: hungry every ~12-16 virtual hours, sleepy after ~24.
export const physiology = {
  awake: { fome: 5, sede: 6, sono: 3.5, energia: -3, higiene: -1.5 },
  asleep: { fome: 2.5, sede: 3 },
  restore: { comer: { fome: -300 }, beber: { sede: -400 }, higiene: { higiene: 300 }, dormir: { sono: -15, energia: 12 }, descansar: { energia: 15, sono: -3 } },
  hungryDrain: 3,
  exhaustion: { sono: 100, energia: 5, sleepMinutes: 240 },
  wake: { rested: 3, hungerBelowSono: 40 },
  sated: { fome: 1, sede: 1, higiene: 99 },
  needToStart: { comer: 15, beber: 15, higiene: 90 },
  healthRecovery: 3,
  minSonoToSleep: 25,
} as const;
// What the body felt at the start of an activity, compared at its end (perception, not a rule told to the creature).
// Body plus the motives the creature can feel change (boredom, creativity, curiosity), so perceptions show both.
export const bodySnapshot = (n: Record<string, number>, m?: Record<string, number>) => ({ ...Object.fromEntries(['fome', 'sede', 'sono', 'energia', 'higiene', 'saude'].map((k) => [k, Math.round(n[k] ?? 0)])), ...(m ? Object.fromEntries(['tedio', 'criatividade', 'curiosidade'].map((k) => [k, Math.round(m[k] ?? 0)])) : {}) });
export const energyCap = (sono: number) => clamp(100 - Math.max(0, sono - 60) * 2);
/**
 * 01/12 (user decision): when the SYSTEM is down, her time stands still. In normal operation the
 * cron saves her state every minute and the longest cycle holds the lease for ≤5 min, so a gap of
 * more than 10 real minutes means nothing ran (D1 limit, platform failure). Only one normal minute
 * of that gap is lived; the rest is frozen and reported. Pauses are handled by reconcile itself.
 */
export const OUTAGE_MS = 10 * 60000;
export function freezeOutage(input: State, now: number, threshold = OUTAGE_MS): { state: State; frozenMinutes: number } {
  const gap = now - input.updatedAt;
  if (input.paused || gap <= threshold) return { state: input, frozenMinutes: 0 };
  return { state: { ...input, updatedAt: now - 60000 }, frozenMinutes: (gap - 60000) / 60000 };
}
export function reconcile(input: State, now: number): { state: State; gap: boolean;completed:State['activity'][];events:string[] } {
  const s = structuredClone(input);
  const elapsed = Math.max(0, (now - s.updatedAt) / 60000);
  s.updatedAt = Math.max(now, s.updatedAt);
  if (s.paused) return { state: s, gap: false,completed:[],events:[] };
  const vm = elapsed * s.multiplier;
  s.virtualMinutes += vm;
  // Cap offline degradation; activity overlaps are scaled by the same factor.
  const hours = Math.min(vm / 60, 12);
  const scale = vm > 0 ? hours / (vm / 60) : 0;
  const over: Record<string, number> = {};
  const completed:State['activity'][]=[];let start=input.virtualMinutes;
  for(const activity of [input.activity,...(input.queue??[])]){
    if (activity.until > input.virtualMinutes) {
      const overlap = Math.max(0, Math.min(s.virtualMinutes, activity.until) - Math.max(start,input.virtualMinutes)) / 60;
      over[activity.kind] = (over[activity.kind] ?? 0) + overlap * scale;
    }
    if(activity.until>input.virtualMinutes&&activity.until<=s.virtualMinutes){completed.push(activity);s.lastCompleted=activity;}
    start=Math.max(start,activity.until);
  }
  const n = s.needs;
  const sleepH = Math.min(hours, over.dormir ?? 0);
  const awakeH = hours - sleepH;
  const p = physiology;
  const deprived = (n.fome ?? 0) >= 80 || (n.sede ?? 0) >= 80;
  n.fome = clamp(n.fome + awakeH * p.awake.fome + sleepH * p.asleep.fome + (over.comer ?? 0) * p.restore.comer.fome);
  n.sede = clamp(n.sede + awakeH * p.awake.sede + sleepH * p.asleep.sede + (over.beber ?? 0) * p.restore.beber.sede);
  n.sono = clamp(n.sono + awakeH * p.awake.sono + sleepH * p.restore.dormir.sono + (over.descansar ?? 0) * p.restore.descansar.sono);
  n.energia = clamp(
    n.energia + awakeH * p.awake.energia - (deprived ? awakeH * p.hungryDrain : 0) - ((n.saude ?? 100) < 50 ? awakeH * 2 : 0) +
      sleepH * p.restore.dormir.energia + (over.descansar ?? 0) * p.restore.descansar.energia,
  );
  // Sleep pressure caps usable energy: very sleepy means little energy (sono 80 → 60, 95 → 30, 100 → 20).
  n.energia = Math.min(n.energia, energyCap(n.sono));
  n.higiene = clamp(n.higiene + hours * p.awake.higiene + (over.higiene ?? 0) * p.restore.higiene.higiene);
  n.conforto = clamp(100 - (n.fome + n.sede + n.sono) / 3 - (100 - n.higiene) / 6 + (over.descansar ?? 0) * 20);
  const deficit = (n.fome >= 90 ? 4 : 0) + (n.sede >= 90 ? 4 : 0) + (n.sono >= 95 ? 2 : 0) + (n.higiene <= 15 ? 1 : 0);
  n.saude = clamp(deficit ? n.saude - hours * deficit : n.fome < 70 && n.sede < 70 && n.sono < 80 ? n.saude + hours * p.healthRecovery : n.saude, 10);
  // Motives drift by rules too: boredom grows when idle and falls with engaging work,
  // frustration fades with time, satisfaction returns to a baseline and drops while needs are
  // critical, motivation follows energy, health and satisfaction. Choices stay with the creature.
  const m = s.motives;
  const engaged = (over.pesquisar ?? 0) + (over.criar ?? 0) + (over.diario ?? 0) + (over.ler ?? 0) + (over.explorar ?? 0) + (over.construir ?? 0) + (over.oficina ?? 0) + (over.cozinhar ?? 0);
  const passiveH = (over.observar ?? 0) + (over.descansar ?? 0) + (over.organizar ?? 0);
  const careH = (over.comer ?? 0) + (over.beber ?? 0) + (over.higiene ?? 0);
  const idleH = Math.max(0, awakeH - engaged - passiveH - careH);
  // Boredom only falls with engaging work: researching, creating (drawings, poems, texts) and the diary.
  // Care and passive activities do not relieve it.
  // 15/12: repeating the same activity again and again tires (monotony): it adds boredom, and the
  // repeated activity relieves less. Before, writing the same calm diary for the tenth time kept
  // boredom near zero (the diary counted as engaging work), so a loop was never felt.
  const recentKinds = [...(s.recentKinds ?? [])];
  let monotony = 0;
  for (const a of completed) {
    const repeats = recentKinds.slice(-6).filter((k) => k === a.kind).length;
    if (repeats >= 3 && !['comer', 'beber', 'dormir', 'higiene', 'caminhar', 'viajar'].includes(a.kind)) monotony += repeats - 2;
    recentKinds.push(a.kind);
  }
  s.recentKinds = recentKinds.slice(-10);
  m.tedio = clamp(m.tedio + idleH * 4 + (passiveH + careH) * 1.5 - engaged * 12 * (monotony ? 0.4 : 1) + monotony * 5);
  m.frustracao = clamp(m.frustracao - hours * 3);
  // Discovering feeds curiosity and creating feeds creativity; without them both settle back slowly.
  const researchH = (over.pesquisar ?? 0) + (over.ler ?? 0) + (over.explorar ?? 0);
  const creativeH = (over.criar ?? 0) + (over.diario ?? 0) + (over.construir ?? 0) + (over.cozinhar ?? 0);
  // 04/12: researching keeps curiosity alive without inflating it (it was +8/h); novelty (discoveries,
  // events) raises it in the engine. Creating spends the urge to create (it was +10/h, a loop that
  // held it at ~99); research and exploration inspire it; without either it returns towards 50.
  m.curiosidade = clamp(m.curiosidade + researchH * 3 + (55 - m.curiosidade) * Math.min(1, Math.max(0, awakeH - researchH) * 0.02));
  m.criatividade = clamp(m.criatividade - creativeH * 6 + researchH * 5 + (50 - m.criatividade) * Math.min(1, Math.max(0, awakeH - creativeH - researchH) * 0.12));
  const critical = (n.fome >= 90 ? 1 : 0) + (n.sede >= 90 ? 1 : 0) + (n.sono >= 95 ? 1 : 0);
  m.satisfacao = clamp(m.satisfacao + (50 - m.satisfacao) * Math.min(1, hours * 0.05) - critical * hours * 2 + completed.filter((a) => ['comer', 'beber', 'dormir', 'higiene'].includes(a.kind)).length * 3);
  const target = (n.energia + n.saude + m.satisfacao) / 3 - m.frustracao / 3;
  m.motivacao = clamp(m.motivacao + (target - m.motivacao) * Math.min(1, hours * 0.2));
  m.interacao = clamp(m.interacao + hours * 0.3);
  // The body wakes by itself when rested, or earlier when hunger/thirst are critical and sleep
  // pressure is no longer high. Before this, a chosen 6 h sleep went on with sono already 0.
  const events: string[] = [];
  // Need-restoring activities end when the need is met (sated, quenched, clean, rested); the
  // queue is pulled forward so the next activity does not wait for the old schedule.
  const endNow = () => {
    const shift = s.activity.until - s.virtualMinutes;
    const done = { ...s.activity, until: s.virtualMinutes };
    completed.push(done);
    s.lastCompleted = done;
    s.activity = done;
    for (const queued of s.queue ?? []) queued.until -= shift;
  };
  if (s.activity.until > s.virtualMinutes) {
    const k = s.activity.kind;
    if (k === 'dormir' && (n.sono <= p.wake.rested || (n.sono < p.wake.hungerBelowSono && (n.fome >= 95 || n.sede >= 95)))) {
      events.push(n.sono <= p.wake.rested ? 'acordou_descansada' : 'acordou_com_fome_ou_sede');
      endNow();
    } else if ((k === 'comer' && n.fome <= p.sated.fome) || (k === 'beber' && n.sede <= p.sated.sede) || (k === 'higiene' && n.higiene >= p.sated.higiene)) endNow();
  }
  while(s.activity.until<=s.virtualMinutes&&s.queue?.length){s.activity={...s.queue.shift()!,startNeeds:bodySnapshot(n,s.motives)};const object=s.objects.find(o=>o.id===s.activity.target);if(object){const path=approach(s.position,object,s.objects);if(path.length)s.position=path[path.length-1];}}
  const sleeping = s.activity.kind === 'dormir' && s.activity.until > s.virtualMinutes;
  if (!sleeping && (n.sono >= p.exhaustion.sono || n.energia <= p.exhaustion.energia)) {
    // The body gives out: recorded as physiology, never as a decision.
    s.queue = [];
    s.activity = { kind: 'dormir', until: s.virtualMinutes + p.exhaustion.sleepMinutes, target: 'cama', intention: s.activity.intention, involuntary: true, startNeeds: bodySnapshot(n, s.motives) };
    const bed = s.objects.find((o) => o.id === 'cama');
    if (bed) { const path = approach(s.position, bed, s.objects); if (path.length) s.position = path[path.length - 1]; }
    events.push('adormeceu_exausta');
  }
  return { state: s, gap: elapsed > 15,completed,events };
}
export const pathfind = housePathfind;
export const approach = houseApproach;
export const validLayout = houseValidLayout;
export { rooms };
export function quotaDay(now: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function memoryScore(r: RecordEntry, query: string, now: number): number {
  const words =
    query
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const hay = (r.content + ' ' + r.associations.join(' '))
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
  const relevant = words.filter((w) => hay.includes(w)).length / Math.max(1, words.length);
  return (
    relevant * 0.5 +
    r.importance * 0.3 +
    Math.exp(-Math.max(0, now - r.realAt) / 86400000 / 14) * 0.2
  );
}
// ── Felt state (cognitive audit 25/11) ────────────────────────────────────────────────────
// The creature perceives its body and mood as sensations, not as numbers: levels follow the real
// simulation (the same thresholds the body uses), but formulas, rates and limits stay hidden.
// The observer still sees the raw percentages in the interface.
type Level = [max: number, text: string];
const scale = (v: number, levels: Level[]) => (levels.find(([max]) => v < max) ?? levels[levels.length - 1])[1];
export const feelingScales: Record<string, Level[]> = {
  // Low bands are worded as absence of need: "leve fome" for fome 20 made models eat at once in the
  // architecture benchmark (25/11), while the number 20 had read as low. Eating stays possible from 15.
  fome: [[40, 'sem fome'], [70, 'começando a sentir fome'], [90, 'com fome'], [101, 'fome intensa']],
  sede: [[40, 'sem sede'], [70, 'começando a sentir sede'], [90, 'com sede'], [101, 'sede intensa']],
  sono: [[25, 'descansada'], [50, 'desperta'], [75, 'com um pouco de sono'], [95, 'com sono'], [101, 'exausta de sono']],
  energia: [[6, 'sem energia'], [25, 'cansada'], [45, 'um pouco cansada'], [80, 'disposta'], [101, 'cheia de energia']],
  higiene: [[26, 'suja e desconfortável'], [50, 'um pouco suja'], [91, 'limpa o suficiente'], [101, 'limpa']],
  saude: [[25, 'muito fraca'], [50, 'fraca'], [75, 'um pouco abatida'], [101, 'bem']],
  tedio: [[30, 'entretida'], [60, 'um pouco entediada'], [80, 'entediada'], [101, 'muito entediada']],
  curiosidade: [[40, 'pouco curiosa'], [70, 'curiosa'], [101, 'muito curiosa']],
  criatividade: [[40, 'pouca vontade de criar'], [70, 'alguma vontade de criar'], [101, 'muita vontade de criar']],
  frustracao: [[30, 'tranquila'], [60, 'um pouco frustrada'], [101, 'frustrada']],
  interacao: [[50, 'sem falta de companhia'], [75, 'alguma vontade de conversar'], [101, 'com vontade de conversar']],
  satisfacao: [[30, 'insatisfeita'], [70, 'neutra'], [101, 'satisfeita']],
  motivacao: [[30, 'desanimada'], [70, 'com ânimo moderado'], [101, 'animada']],
};
export const feel = (key: string, v: number) => (feelingScales[key] ? scale(v, feelingScales[key]) : null);
export function feelings(s: Pick<State, 'needs' | 'motives'>) {
  const body = Object.fromEntries(['fome', 'sede', 'sono', 'energia', 'higiene', 'saude'].map((k) => [k, feel(k, s.needs[k] ?? 0)]));
  const mood = Object.fromEntries(Object.keys(feelingScales).filter((k) => k in s.motives).map((k) => [k, feel(k, s.motives[k as keyof typeof s.motives] ?? 0)]));
  return { body, mood };
}
/** A perception rendered as felt change ("fome forte → saciada"); unchanged levels are omitted. */
export function feltChange(activity: string, before: Record<string, number>, after: Record<string, number>) {
  const changes = Object.keys(after)
    .filter((k) => feelingScales[k] && before[k] !== undefined && feel(k, before[k]) !== feel(k, after[k]))
    .map((k) => `${k === 'saude' ? 'saúde' : k === 'tedio' ? 'tédio' : k}: ${feel(k, before[k])} → ${feel(k, after[k])}`);
  return `Depois de ${activity}: ${changes.length ? changes.join('; ') : 'nada mudou de forma perceptível'}.`;
}
