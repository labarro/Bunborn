// Inventions (01/12, "A World Beyond"): a small declarative construction language. An invention is
// data — components, materials, sizes and connections — never code. The engine validates it and
// SIMULATES what it does with simplified, verifiable rules: whether it stands, holds water, carries
// water to a bed, lights, sounds, stores or multiplies force. A function that the simulation cannot
// verify stays a concept, and is shown as one.
import { z } from 'zod';
import { materials } from './materials.ts';

export const componentTypes = ['base', 'estrutura', 'prateleira', 'recipiente', 'reservatorio', 'tubo', 'saida', 'eixo', 'roda', 'engrenagem', 'alavanca', 'apoio', 'corda', 'caixa_ressonancia', 'sino', 'luz', 'lente', 'interruptor', 'decoracao'] as const;
export type ComponentType = (typeof componentTypes)[number];
export const connectionTypes = ['fixa', 'eixo', 'tubo', 'apoio', 'tensionada'] as const;
const id = z.string().regex(/^[a-z0-9_]{1,24}$/);
export const inventionSpecSchema = z.object({
  nome: z.string().min(1).max(80),
  finalidade: z.string().min(1).max(240),
  componentes: z.array(z.object({
    id,
    tipo: z.enum(componentTypes),
    material: z.string().max(40),
    tamanho: z.number().int().min(1).max(4),
    // Optional parameters: teeth of a gear, target bed of an outlet, cover of a light.
    dentes: z.number().int().min(4).max(64).nullable().optional(),
    alvo: z.string().max(60).nullable().optional(),
    cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  }).strict()).min(1).max(16),
  conexoes: z.array(z.object({ de: id, para: id, tipo: z.enum(connectionTypes) }).strict()).max(32),
}).strict();
export type InventionSpec = z.infer<typeof inventionSpecSchema>;
type Comp = InventionSpec['componentes'][number];

export type Capability = 'estrutura' | 'agua' | 'luz' | 'som' | 'armazenamento' | 'mecanica' | 'decoracao';
export type Simulation = {
  valid: boolean;
  problems: string[];
  /** what it was verified to do */ works: Capability[];
  /** functions it seems meant for but that failed or are not simulated */ concept: string[];
  measures: Record<string, number | string | string[]>;
  footprint: { w: number; h: number };
  needs: Record<string, number>;
};
const units = (c: Comp) => c.tamanho;
const mat = (c: Comp) => materials[c.material];
/** Materials needed to build it: one unit of material per size unit of each component. */
export function bill(spec: InventionSpec) {
  const needs: Record<string, number> = {};
  for (const c of spec.componentes) needs[c.material] = (needs[c.material] ?? 0) + units(c);
  return needs;
}
/** Validates and simulates. Pure and deterministic: the same spec always gives the same result. */
export function simulate(spec: InventionSpec): Simulation {
  const problems: string[] = [];
  const works: Capability[] = [];
  const concept: string[] = [];
  const measures: Simulation['measures'] = {};
  const byId = new Map(spec.componentes.map((c) => [c.id, c]));
  if (byId.size !== spec.componentes.length) problems.push('dois componentes com o mesmo id');
  for (const c of spec.componentes) if (!mat(c)) problems.push(`${c.id}: material "${c.material}" não existe neste mundo`);
  for (const e of spec.conexoes) if (!byId.has(e.de) || !byId.has(e.para)) problems.push(`conexão ${e.de}→${e.para} com componente inexistente`);
  if (problems.length) return { valid: false, problems, works, concept, measures, footprint: { w: 1, h: 1 }, needs: bill(spec) };
  const neighbours = (cid: string, kinds?: string[]) => spec.conexoes.filter((e) => (e.de === cid || e.para === cid) && (!kinds || kinds.includes(e.tipo))).map((e) => (e.de === cid ? e.para : e.de));
  const of = (t: ComponentType) => spec.componentes.filter((c) => c.tipo === t);

  // Structure: a base on the ground, everything connected to it, and the base strong enough.
  const bases = of('base');
  if (!bases.length) problems.push('sem base: nada fica de pé sem uma base apoiada no chão');
  const reached = new Set<string>();
  const stack = bases.map((b) => b.id);
  while (stack.length) { const x = stack.pop()!; if (reached.has(x)) continue; reached.add(x); stack.push(...neighbours(x)); }
  const loose = spec.componentes.filter((c) => !reached.has(c.id)).map((c) => c.id);
  if (bases.length && loose.length) problems.push('soltos, sem ligação com a base: ' + loose.join(', '));
  const totalWeight = spec.componentes.reduce((t, c) => t + mat(c).weight * units(c), 0);
  const support = [...bases, ...of('estrutura')].reduce((t, c) => t + mat(c).rigidity * units(c) * 6, 0);
  measures.peso = Math.round(totalWeight * 10) / 10;
  measures.suporte = Math.round(support * 10) / 10;
  for (const c of [...bases, ...of('estrutura'), ...of('prateleira')]) if (mat(c).rigidity < 0.4) problems.push(`${c.id}: ${mat(c).label} é mole demais para sustentar (rigidez ${mat(c).rigidity})`);
  if (bases.length && totalWeight > support) problems.push(`pesado demais para a estrutura (peso ${measures.peso} > suporte ${measures.suporte})`);
  const stands = bases.length > 0 && !loose.length && totalWeight <= support && ![...bases, ...of('estrutura'), ...of('prateleira')].some((c) => mat(c).rigidity < 0.4);
  if (stands) works.push('estrutura');

  // Storage: shelves and containers hold units of things.
  const shelves = of('prateleira').filter((c) => mat(c).rigidity >= 0.4);
  const containers = [...of('recipiente'), ...of('reservatorio')];
  const shelfCap = shelves.reduce((t, c) => t + Math.floor(units(c) * 2 * mat(c).rigidity + 0.5), 0);
  const boxCap = containers.reduce((t, c) => t + units(c) * (c.tipo === 'reservatorio' ? 4 : 2), 0);
  if (shelfCap + boxCap > 0 && stands) { works.push('armazenamento'); measures.capacidade = shelfCap + boxCap; }

  // Water: a watertight reservoir, watertight hollow tubes connected by "tubo", and an outlet.
  const reservoirs = of('reservatorio');
  const outlets = of('saida');
  if (reservoirs.length || outlets.length || of('tubo').length) {
    const leaks = [...reservoirs, ...of('tubo'), ...outlets].filter((c) => !mat(c).watertight).map((c) => `${c.id} (${mat(c).label} vaza)`);
    const blocked = of('tubo').filter((c) => !mat(c).hollow && !['metal', 'vidro'].includes(c.material)).map((c) => `${c.id} (${mat(c).label} não é oco)`);
    const reach = new Set<string>();
    const s2 = reservoirs.map((r) => r.id);
    while (s2.length) { const x = s2.pop()!; if (reach.has(x)) continue; reach.add(x); s2.push(...neighbours(x, ['tubo'])); }
    const fed = outlets.filter((o) => reach.has(o.id));
    const length = of('tubo').filter((t) => reach.has(t.id)).reduce((t, c) => t + units(c), 0);
    measures.alcance_agua = length + 1;
    if (!reservoirs.length) concept.push('levar água: falta um reservatório');
    else if (!outlets.length) concept.push('levar água: falta uma saída');
    else if (leaks.length || blocked.length) concept.push('levar água: ' + [...leaks, ...blocked].join(', '));
    else if (!fed.length) concept.push('levar água: a saída não está ligada ao reservatório por tubos');
    else { works.push('agua'); measures.saidas = fed.map((o) => o.alvo ?? 'livre'); measures.volume = reservoirs.reduce((t, c) => t + units(c) * 4, 0); }
  }

  // Light: something that glows; lenses (transparent) spread it, opaque covers block it.
  const lights = of('luz');
  if (lights.length) {
    const glow = lights.reduce((t, c) => t + (mat(c).glows ?? 0) * units(c), 0);
    const lens = of('lente').filter((c) => mat(c).transparent).reduce((t, c) => t + 0.5 * units(c), 0);
    if (glow <= 0) concept.push('iluminar: nenhum material que emita luz (lamparina, musgo luminoso)');
    else { works.push('luz'); measures.raio_luz = Math.min(4, Math.round((glow * 2 + lens) * 10) / 10); measures.intensidade = Math.min(1, Math.round(glow * 100) / 100); }
  }

  // Sound: tensioned strings over a resonance box give pitches; bells ring by material.
  const strings = of('corda');
  const box = of('caixa_ressonancia').find((c) => mat(c).resonance >= 0.4);
  const notes: string[] = [];
  const names = ['dó', 'ré', 'mi', 'fá', 'sol', 'lá', 'si'];
  for (const c of strings) {
    const tense = neighbours(c.id, ['tensionada']).length >= 1;
    if (!tense) { concept.push(`${c.id}: corda sem estar tensionada não soa`); continue; }
    if (mat(c).resonance < 0.4) { concept.push(`${c.id}: ${mat(c).label} quase não vibra`); continue; }
    if (!box) { concept.push(`${c.id}: sem caixa de ressonância o som é fraco demais`); continue; }
    notes.push(`${names[(8 - c.tamanho * 2 + names.length) % names.length]}${c.tamanho > 2 ? ' grave' : ' agudo'}`);
  }
  for (const c of of('sino')) {
    if (mat(c).resonance >= 0.6) notes.push(`${names[(c.tamanho * 3) % names.length]} (sino de ${mat(c).label})`);
    else concept.push(`${c.id}: ${mat(c).label} não ressoa como sino`);
  }
  if (notes.length) { works.push('som'); measures.notas = notes; }

  // Mechanics: a lever on a pivot multiplies force; meshed gears change speed by teeth ratio.
  const levers = of('alavanca');
  for (const l of levers) {
    const pivot = neighbours(l.id, ['apoio']).map((x) => byId.get(x)!).find((x) => x.tipo === 'apoio');
    if (!pivot) concept.push(`${l.id}: alavanca sem ponto de apoio`);
    else if (mat(l).rigidity < 0.5) concept.push(`${l.id}: ${mat(l).label} dobra em vez de alavancar`);
    else { measures.vantagem_alavanca = l.tamanho + 1; if (!works.includes('mecanica')) works.push('mecanica'); }
  }
  const gears = of('engrenagem');
  if (gears.length >= 2) {
    const meshed = spec.conexoes.filter((e) => e.tipo === 'eixo' && byId.get(e.de)?.tipo === 'engrenagem' && byId.get(e.para)?.tipo === 'engrenagem');
    if (!meshed.length) concept.push('engrenagens: nenhum par encaixado (conexão eixo entre duas engrenagens)');
    else if (gears.some((g) => !g.dentes)) concept.push('engrenagens: diga quantos dentes cada uma tem');
    else { const e = meshed[0]; const a = byId.get(e.de)!, b = byId.get(e.para)!; measures.relacao_engrenagens = `${a.dentes}:${b.dentes}`; measures.multiplica_velocidade = Math.round((a.dentes! / b.dentes!) * 100) / 100; if (!works.includes('mecanica')) works.push('mecanica'); }
  }
  const wheels = of('roda');
  if (wheels.length && !of('eixo').length) concept.push('rodas sem eixo não giram');
  else if (wheels.length && stands && !works.includes('mecanica')) { works.push('mecanica'); measures.rola = 'sim'; }

  if (of('decoracao').length) works.push('decoracao');
  // Footprint in house cells: from the summed size, at most 3×3 (the house limit).
  const area = spec.componentes.reduce((t, c) => t + units(c), 0);
  const w = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(area / 3))));
  const h = Math.min(3, Math.max(1, Math.ceil(area / 3 / w)));
  return { valid: problems.length === 0, problems, works: problems.length ? works.filter((x) => x === 'decoracao') : works, concept, measures, footprint: { w, h }, needs: bill(spec) };
}
/** Cells of the house within reach of an object's light or water (Chebyshev distance). */
export const within = (a: { x: number; y: number }, b: { x: number; y: number }, r: number) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= r;
