import { z } from 'zod';
// House v2 grid is 20×16 (version-1 rooms used 0..11 and still validate).
const point = { x: z.number().int().min(0).max(19), y: z.number().int().min(0).max(15) };
const meter = z.number().min(0).max(100),
  time = z.number().finite().min(0),
  short = z.string().max(200);
export const stateSchema = z
  .object({
    schema: z.literal(1),
    id: z.literal('principal'),
    bornAt: time,
    updatedAt: time,
    virtualMinutes: time,
    multiplier: z.number().int().min(1).max(12),
    paused: z.boolean(),
    revision: z.number().int().min(0),
    nextDecisionAt: time,
    decisions: z.number().int().min(0),
    failures: z.number().int().min(0),
    identity: z
      .object({
        name: z.string().min(1).max(160).nullable(),
        description: z.string().max(2000),
        version: z.number().int().min(0),
        traits: z.partialRecord(
          z.enum([
            'nome',
            'autodescricao',
            'preferencia',
            'valor',
            'crenca',
            'estilo',
            'aparencia',
          ]),
          z
            .object({
              value: short,
              evidence: z.array(short).max(8),
              version: z.number().int().min(0),
            })
            .strict(),
        ),
      })
      .strict(),
    needs: z
      .object({
        fome: meter,
        sede: meter,
        sono: meter,
        energia: meter,
        higiene: meter,
        conforto: meter,
        saude: meter,
      })
      .strict(),
    motives: z
      .object({
        curiosidade: meter,
        tedio: meter,
        satisfacao: meter,
        criatividade: meter,
        frustracao: meter,
        interacao: meter,
        motivacao: meter,
      })
      .strict(),
    activity: z.object({kind:short,until:time,target:short,intention:short,involuntary:z.boolean().optional(),startNeeds:z.record(z.string(),z.number().min(0).max(100)).optional()}).strict(),
    queue:z.array(z.object({kind:short,until:time,target:short,intention:short,involuntary:z.boolean().optional(),startNeeds:z.record(z.string(),z.number().min(0).max(100)).optional()}).strict()).max(4).optional(),
    lastCompleted:z.object({kind:short,until:time,target:short,intention:short,involuntary:z.boolean().optional(),startNeeds:z.record(z.string(),z.number().min(0).max(100)).optional()}).strict().optional(),
    position: z.object(point).strict(),
    objects: z
      .array(
        z
          .object({
            id: short,
            label: short,
            kind: short,
            color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            ...point,
            artifactId: short.optional(),
            w: z.number().int().min(1).max(3).optional(),
            h: z.number().int().min(1).max(3).optional(),
            inventionId: short.optional(),
            offers: z.array(z.string().max(20)).max(6).optional(),
            glow: z.number().min(0).max(4).optional(),
            reach: z.number().min(0).max(20).optional(),
          })
          .strict(),
      )
      .min(11)
      .max(120),
    house: z
      .object({
        version: z.literal(2),
        walls: z.record(z.string().max(20), z.string().regex(/^#[0-9a-fA-F]{6}$/)).optional(),
        inventory: z.array(z.object({ id: short, label: short, kind: short, color: z.string().regex(/^#[0-9a-fA-F]{6}$/), ...point, artifactId: short.optional(), w: z.number().int().min(1).max(3).optional(), h: z.number().int().min(1).max(3).optional(), inventionId: short.optional(), offers: z.array(z.string().max(20)).max(6).optional(), glow: z.number().min(0).max(4).optional(), reach: z.number().min(0).max(20).optional() }).strict()).max(40).optional(),
        garden: z.record(z.string().max(160), z.object({ species: short, plantedAt: time, waterings: z.array(time).max(12), rule: z.literal(2).optional() }).strict()).optional(),
      })
      .strict()
      .optional(),
    // The world outside (01/12): where she is, what she knows, found, took and carries.
    world: z.object({
      region: z.string().max(20),
      visited: z.record(z.string().max(20), time),
      known: z.array(z.string().max(20)).max(20),
      found: z.record(z.string().max(60), time),
      taken: z.record(z.string().max(60), z.array(time).max(16)),
      materials: z.record(z.string().max(40), z.number().int().min(0).max(999)),
      travel: z.object({ from: z.string().max(20), to: z.string().max(20), departed: time, arrives: time, via: z.array(z.string().max(20)).max(10) }).strict().optional(),
      at: z.string().max(60).optional(),
      structures: z.array(z.object({ id: z.string().max(40), tipo: z.string().max(30), nome: z.string().max(80), regiao: z.string().max(20), stage: z.number().int().min(0).max(10), status: z.enum(['aguardando_aprovacao', 'em_construcao', 'pronta', 'abandonada']), startedAt: time }).strict()).max(24).optional(),
      pratos: z.array(z.object({ id: z.string().max(60), nome: z.string().max(80), fome: z.number(), sede: z.number(), harmonia: z.number(), textura: z.string().max(80), sabor: z.string().max(200) }).strict()).max(8).optional(),
    }).strict().optional(),
    complexNext: z.boolean(),
    lastConsolidation: time,
    working: z.array(z.string().max(2000)).max(8),
    lastModel: short.nullable(),
    lastDecisionAt: time.optional(),
    // 04/12 and 15/12 fields (were missing here: a backup with a pending painting would not validate).
    // Backups are signed, and plan actions are applied by the same tools that validate every action.
    plan: z.array(z.object({ id: short, decisionId: short, index: z.number().int().min(0).max(20), label: z.string().max(200), action: z.record(z.string(), z.unknown()), requestedAt: time, after: z.string().max(200) }).strict()).max(12).optional(),
    pendingPaintings: z.array(z.object({ id: short, decisionId: short, action: z.record(z.string(), z.unknown()), title: z.string().max(200), requestedAt: time, attempts: z.number().int().min(0).max(20), nextAttemptAt: time, lastError: z.string().max(400) }).strict()).max(3).optional(),
    cognitiveHold: z.object({ since: time, code: z.string().max(80), frozenMinutes: z.number().min(0) }).strict().optional(),
    recentKinds: z.array(z.string().max(40)).max(10).optional(),
  })
  .strict();
