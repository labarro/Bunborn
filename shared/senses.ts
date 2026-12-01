// Simulated senses (01/12): computational representations, not proven subjective experience. A few
// short, deterministic stimuli from where she is, the weather, the time, what is around and what she
// is doing. Unknown things are described by what they look/sound/smell like, not explained.
import { conditionLabel, feltTemperature, isRaining, periodOf, seasonOf, weatherAt, daylightLevel } from './world';
import { regions, type RegionId } from './regions';
import { materials, flavorLabel, type Flavor } from './materials';

export type Senses = { ver: string[]; ouvir: string[]; cheirar: string[]; tocar: string[]; corpo: string[]; paladar?: string[] };
const pick = <T,>(list: T[], seed: number, n: number) => { const out: T[] = []; for (let i = 0; i < list.length && out.length < n; i++) out.push(list[(seed + i) % list.length]); return out; };

/** Senses for the place and moment. `near` are labels of things close by (house objects or region features). */
export function sense(input: { vm: number; region: RegionId; room?: string; outdoor: boolean; activity: string; near: string[]; blooming?: string[]; needs: Record<string, number> }): Senses {
  const { vm, region, outdoor, activity, near, needs } = input;
  const w = weatherAt(vm);
  const p = periodOf(vm);
  const light = daylightLevel(vm);
  const season = seasonOf(vm);
  const seed = Math.floor(vm / 30);
  const s: Senses = { ver: [], ouvir: [], cheirar: [], tocar: [], corpo: [] };
  // Sight: light first, then what is near.
  if (outdoor) s.ver.push(light < 0.15 ? 'quase escuro, formas sem cor' : light < 0.6 ? 'luz baixa e dourada' : w.condition === 'nublado' ? 'luz difusa, sem sombras' : 'luz clara e sombras nítidas');
  else s.ver.push(light < 0.15 ? 'o cômodo escuro, só contornos' : 'a luz que entra pelas janelas');
  s.ver.push(...pick(near, seed, 2));
  // Hearing.
  if (isRaining(w.condition)) s.ouvir.push(outdoor ? 'a chuva batendo em tudo à volta' : 'a chuva no telhado');
  else if (w.wind > 0.5) s.ouvir.push('o vento empurrando as coisas');
  const regionSounds: Record<RegionId, string[]> = {
    casa: ['o silêncio da casa', 'a madeira estalando de leve'],
    floresta: ['folhas se mexendo no alto', 'um pio curto e distante', 'água correndo no riacho'],
    lago: ['água batendo de leve nas pedras', 'um mergulho pequeno', 'o rangido do píer'],
    campos: ['o capim chiando no vento', 'um zumbido de abelhas', 'o moinho rangendo devagar'],
    oficina: ['o eco do galpão', 'metal tilintando na prateleira'],
    biblioteca: ['páginas virando em algum lugar', 'passos abafados no assoalho'],
    observatorio: ['o zumbido do motor da cúpula', 'o vento lá fora, na colina'],
    museu: ['passos que ecoam no piso', 'um silêncio largo'],
  };
  if (s.ouvir.length < 2) s.ouvir.push(...pick(regionSounds[region], seed, 1));
  if (p === 'noite' && outdoor && (season === 'verao' || season === 'primavera')) s.ouvir.push('um coro de insetos');
  // Smell.
  if (rainSmell(vm, w.condition)) s.cheirar.push('cheiro de terra molhada');
  const regionSmells: Partial<Record<RegionId, string[]>> = { floresta: ['folhas úmidas e musgo', 'resina'], lago: ['água parada e juncos'], campos: ['capim e flores'], oficina: ['serragem e óleo'], biblioteca: ['papel antigo'], museu: ['verniz e pó'] };
  if (regionSmells[region]) s.cheirar.push(...pick(regionSmells[region]!, seed, 1));
  if (input.blooming?.length) s.cheirar.push('perfume de ' + input.blooming.slice(0, 2).join(' e '));
  if (activity === 'comer' || input.room === 'cozinha') s.cheirar.push('cheiro de comida');
  // Touch: temperature and surfaces.
  s.tocar.push(`o ar ${feltTemperature(w.temp)}${outdoor && isRaining(w.condition) ? ', e gotas no pelo' : ''}`);
  // Proprioception.
  if (activity === 'viajar') s.corpo.push('as patas no ritmo da caminhada');
  else if ((needs.energia ?? 100) < 30) s.corpo.push('o corpo pesado');
  else if (activity === 'dormir' || activity === 'descansar') s.corpo.push('o corpo encolhido e quieto');
  for (const k of Object.keys(s) as (keyof Senses)[]) s[k] = [...new Set(s[k] ?? [])].slice(0, 3);
  return s;
}
function rainSmell(vm: number, c: string) { return isRaining(c as never) || isRaining(weatherAt(vm - 120).condition); }
/** Taste of a dish or ingredient, by its flavours (deterministic). */
export function taste(flavors: Partial<Record<Flavor, number>>, texture?: string) {
  const top = Object.entries(flavors).filter(([, v]) => (v ?? 0) >= 0.25).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).slice(0, 3).map(([k, v]) => `${(v ?? 0) >= 0.7 ? 'muito ' : ''}${flavorLabel[k as Flavor]}`);
  return [top.length ? top.join(', ') : 'sabor suave', texture ? `textura ${texture}` : ''].filter(Boolean).join('; ');
}
export const weatherWord = (vm: number) => conditionLabel[weatherAt(vm).condition];
export const regionNear = (region: RegionId) => regions[region].features.map((f) => f.label.toLocaleLowerCase('pt-BR'));
export const materialWord = (id: string) => materials[id]?.label ?? id;
