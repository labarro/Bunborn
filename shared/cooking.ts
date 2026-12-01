// Cooking (01/12): ingredients have flavours and nutrition (shared/materials.ts); a dish is computed by
// rules — nothing about the result is decided by a model. Basic food at home stays free and renewable:
// cooking is never needed to live.
import { materials, type Flavor } from './materials';

export type Dish = { nome: string; ingredientes: Record<string, number>; flavors: Partial<Record<Flavor, number>>; fome: number; sede: number; harmonia: number; textura: string; nota: string };
/**
 * Harmony: a few balanced flavours score high; one flavour drowning the rest, or clashing pairs
 * (very bitter with very sweet, very salty with very acid) score low. Aromatic herbs lift a dish a
 * little; too many ingredients muddle it.
 */
export function cook(nome: string, ingredientes: Record<string, number>): Dish | { error: string } {
  const items = Object.entries(ingredientes).filter(([, n]) => n > 0);
  if (!items.length) return { error: 'sem ingredientes' };
  if (items.length > 6) return { error: 'ingredientes demais para um prato' };
  for (const [id] of items) if (!materials[id]?.edible) return { error: `${materials[id]?.label ?? id} não é comestível` };
  const total = items.reduce((t, [, n]) => t + n, 0);
  const flavors: Partial<Record<Flavor, number>> = {};
  let fome = 0, sede = 0;
  const textures = new Map<string, number>();
  for (const [id, n] of items) {
    const e = materials[id].edible!;
    for (const [f, v] of Object.entries(e.flavors) as [Flavor, number][]) flavors[f] = (flavors[f] ?? 0) + (v * n) / total;
    fome += e.fome * n;
    sede += (e.sede ?? 0) * n;
    textures.set(e.texture, (textures.get(e.texture) ?? 0) + n);
  }
  const values = Object.values(flavors).map((v) => v ?? 0);
  const strongest = Math.max(...values);
  const present = values.filter((v) => v >= 0.15).length;
  let harmonia = 0.5 + Math.min(3, present) * 0.12 - Math.max(0, strongest - 0.7) * 0.8;
  if ((flavors.amargo ?? 0) > 0.4 && (flavors.doce ?? 0) > 0.4) harmonia -= 0.25;
  if ((flavors.salgado ?? 0) > 0.5 && (flavors.acido ?? 0) > 0.5) harmonia -= 0.2;
  if ((flavors.aromatico ?? 0) >= 0.15 && (flavors.aromatico ?? 0) <= 0.5) harmonia += 0.08;
  if (items.length > 4) harmonia -= 0.1;
  harmonia = Math.max(0, Math.min(1, Math.round(harmonia * 100) / 100));
  const textura = [...textures].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 2).join(' e ');
  const nota = harmonia >= 0.8 ? 'equilibrado' : harmonia >= 0.6 ? 'agradável' : harmonia >= 0.4 ? 'estranho, mas comível' : 'desequilibrado';
  return { nome, ingredientes, flavors: Object.fromEntries(Object.entries(flavors).map(([k, v]) => [k, Math.round((v ?? 0) * 100) / 100])), fome: Math.round(fome), sede: Math.round(sede), harmonia, textura, nota };
}
