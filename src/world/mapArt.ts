// The world map (01/12): a top-down pixel map of the regions, the paths and their walking times,
// fog over what she does not know, and where she is (also mid-walk). Drawn from code.
import { Px, hex, shade, mix, type RGBA } from '../habitat/pixel';
import { edges, regions, regionIds, type RegionId, type WorldState } from '../../shared/regions';
import { daylightLevel, seasonOf } from '../../shared/world';

export const MAP_W = 360, MAP_H = 240;
export const mapPos: Record<RegionId, { x: number; y: number }> = {
  casa: { x: 118, y: 150 }, oficina: { x: 74, y: 178 }, floresta: { x: 70, y: 92 }, lago: { x: 140, y: 52 },
  campos: { x: 205, y: 130 }, observatorio: { x: 262, y: 54 }, biblioteca: { x: 292, y: 176 }, museu: { x: 324, y: 158 },
};
const h2 = (x: number, y: number, s = 0) => { let t = (x * 73856093) ^ (y * 19349663) ^ (s * 83492791); t = Math.imul(t ^ (t >>> 13), 0x5bd1e995); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const dist = (x: number, y: number, r: RegionId) => Math.hypot(x - mapPos[r].x, y - mapPos[r].y);

export function drawMap(w: WorldState | undefined, vm: number, travelProgress: number | null): HTMLCanvasElement {
  const px = new Px(MAP_W, MAP_H);
  const season = seasonOf(vm);
  const grass = hex(season === 'outono' ? '#b5b56e' : season === 'inverno' ? '#c7cfbf' : '#9cc47a');
  const known = new Set(w?.known ?? ['casa', 'floresta', 'campos', 'oficina']);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let c: RGBA = h2(x >> 2, y >> 2) < 0.5 ? grass : shade(grass, -0.04);
    // Lake and the stream down to the forest.
    if (Math.hypot((x - 140) / 34, (y - 50) / 20) < 1) c = Math.hypot((x - 140) / 34, (y - 50) / 20) > 0.86 ? hex('#e2cf9c') : (x + y * 3) % 17 === 0 ? hex('#bfe3f2') : hex('#5a9fc4');
    // Hills by the observatory, fields by the campos, the village square.
    else if (Math.hypot(x - 262, y - 60) < 30) c = shade(grass, 0.08 + Math.max(0, (30 - Math.hypot(x - 262, y - 60)) / 30) * 0.12);
    else if (Math.hypot((x - 205) / 46, (y - 130) / 26) < 1) c = (x >> 1) % 2 === (y >> 1) % 3 % 2 ? hex('#d8c06a') : hex('#b9cc6e');
    else if (x > 268 && y > 140 && x < 352 && y < 200) c = hex('#cbbfa8');
    px.set(x, y, c);
  }
  // The stream from the forest down to the lake.
  for (let k = 0; k <= 60; k++) { const t2 = k / 60; const x = 86 + t2 * 30 + Math.sin(t2 * 9) * 3, y = 100 - t2 * 38; px.ellipse(x, y, 1.8, 1.4, hex('#5a9fc4')); }
  // Forest: many small trees around the forest region.
  for (let i = 0; i < 260; i++) {
    const x = 20 + h2(i, 1) * 110, y = 40 + h2(i, 2) * 110;
    if (dist(x, y, 'floresta') > 46 || dist(x, y, 'casa') < 22 || dist(x, y, 'oficina') < 16) continue;
    const leaf = hex(season === 'outono' ? (i % 3 ? '#c9a23f' : '#d98a3a') : season === 'inverno' ? '#9bb0a0' : i % 3 ? '#4f8a45' : '#5f9a52');
    px.ellipse(x, y, 3.2, 3, leaf, 0.35); px.set(x, y + 3, hex('#6e4b34'));
  }
  // Village houses.
  for (let i = 0; i < 9; i++) { const x = 276 + (i % 5) * 15, y = 146 + Math.floor(i / 5) * 32 + (i % 2) * 4; if (Math.hypot(x - 292, y - 176) < 10 || Math.hypot(x - 324, y - 158) < 10) continue; px.rect(x, y, 9, 6, hex('#e6d1b6')); px.poly([[x - 1, y], [x + 10, y], [x + 4.5, y - 5]], hex('#b8573a')); }
  // Paths with their walking time.
  for (const e of edges) {
    if (!known.has(e.a) && !known.has(e.b)) continue;
    const a = mapPos[e.a], b = mapPos[e.b];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
    for (let k = 0; k <= steps; k++) if (k % 3 !== 2) { const t = k / steps; px.rect(Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t), 2, 2, known.has(e.a) && known.has(e.b) ? hex('#a9805a') : [169, 128, 90, 90]); }
  }
  // Fog over unknown places.
  for (const r of regionIds) if (!known.has(r)) for (let i = 0; i < 90; i++) { const a = h2(i, 3, r.length) * Math.PI * 2, d = h2(i, 4, r.length) * 26; px.ellipse(mapPos[r].x + Math.cos(a) * d, mapPos[r].y + Math.sin(a) * d * 0.7, 6, 4, [238, 236, 244, 210]); }
  // Markers.
  for (const r of regionIds) {
    if (!known.has(r)) continue;
    const { x, y } = mapPos[r];
    const visited = r === 'casa' || (!!w && r in w.visited);
    drawIcon(px, r, x, y, visited);
  }
  // Night tint.
  const light = daylightLevel(vm);
  if (light < 0.95) for (let i = 0; i < px.data.length; i += 4) { const c = mix([px.data[i], px.data[i + 1], px.data[i + 2], 255], [40, 44, 92, 255], (1 - light) * 0.5); px.data[i] = c[0]; px.data[i + 1] = c[1]; px.data[i + 2] = c[2]; }
  // Where she is: at a place, or on the path in between.
  const here = herPosition(w, travelProgress);
  if (here) { px.ellipse(here.x, here.y + 6, 5, 2, [35, 22, 40, 90]); px.ellipse(here.x, here.y, 4, 4.5, hex('#f4eef8')); px.ellipse(here.x - 2, here.y - 6, 1.2, 3, hex('#f4eef8')); px.ellipse(here.x + 1.5, here.y - 6, 1.2, 3, hex('#f4eef8')); px.set(here.x - 1, here.y - 1, hex('#3b2c3f')); px.set(here.x + 1, here.y - 1, hex('#3b2c3f')); px.outline(hex('#3b2c3f')); }
  return px.canvas();
}
export function herPosition(w: WorldState | undefined, progress: number | null) {
  if (!w) return mapPos.casa;
  if (w.travel && progress !== null) {
    const via = w.travel.via as RegionId[];
    const legs = via.slice(1).map((r, i) => ({ a: mapPos[via[i]], b: mapPos[r], len: Math.hypot(mapPos[r].x - mapPos[via[i]].x, mapPos[r].y - mapPos[via[i]].y) }));
    const total = legs.reduce((t, l) => t + l.len, 0);
    let d = Math.max(0, Math.min(1, progress)) * total;
    for (const l of legs) { if (d <= l.len) return { x: l.a.x + ((l.b.x - l.a.x) * d) / l.len, y: l.a.y + ((l.b.y - l.a.y) * d) / l.len }; d -= l.len; }
  }
  return mapPos[(w.region as RegionId) ?? 'casa'];
}
function drawIcon(px: Px, r: RegionId, x: number, y: number, visited: boolean) {
  const a = visited ? 255 : 150;
  const wall = hex('#efe3cf', a), roof = hex('#b8573a', a), dark = hex('#6e4b34', a);
  if (r === 'casa') { px.rect(x - 7, y - 4, 14, 9, wall); px.poly([[x - 9, y - 4], [x + 9, y - 4], [x, y - 12]], roof); px.rect(x - 1, y + 1, 3, 4, dark); }
  else if (r === 'oficina') { px.rect(x - 7, y - 3, 14, 8, hex('#c8a27c', a)); px.poly([[x - 8, y - 3], [x + 8, y - 3], [x + 8, y - 8], [x - 8, y - 6]], hex('#7a5a3c', a)); }
  else if (r === 'observatorio') { px.rect(x - 6, y - 2, 12, 7, wall); px.ellipse(x, y - 3, 7, 6, hex('#f4f4f4', a), 0.3); px.line(x, y - 8, x + 5, y - 12, dark); }
  else if (r === 'biblioteca') { px.rect(x - 9, y - 4, 18, 9, hex('#e6d1b6', a)); px.poly([[x - 10, y - 4], [x + 10, y - 4], [x, y - 10]], hex('#8a4a3a', a)); for (let i = -6; i <= 6; i += 4) px.rect(x + i, y - 3, 1, 7, hex('#bfae8e', a)); }
  else if (r === 'museu') { px.rect(x - 8, y - 4, 16, 9, hex('#f2ece0', a)); px.poly([[x - 9, y - 4], [x + 9, y - 4], [x, y - 9]], hex('#8a7a6a', a)); px.rect(x - 2, y + 1, 4, 4, dark); }
  else if (r === 'lago') { px.ellipse(x, y, 3, 2, hex('#bfe3f2', a)); }
  else if (r === 'floresta') { px.ellipse(x, y - 4, 6, 6, hex('#3f6b3a', a), 0.3); px.rect(x - 1, y + 1, 2, 4, dark); }
  else if (r === 'campos') { px.rect(x, y - 10, 1, 10, dark); px.poly([[x + 1, y - 10], [x + 7, y - 8], [x + 1, y - 6]], hex('#f2c94c', a)); }
}
export const regionAt = (x: number, y: number, w?: WorldState): RegionId | null => {
  const known = new Set(w?.known ?? []);
  let best: RegionId | null = null, bd = 16;
  for (const r of regionIds) { const d = dist(x, y, r); if (d < bd && (known.has(r) || !w)) { bd = d; best = r; } }
  return best;
};
void regions;
