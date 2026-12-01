// Isometric pixel-art scenes for the regions outside the house (01/12). Everything is drawn from code
// with the same painter as the house (hard edges, flat tones, 1px outlines): terrain per region, its
// real features, deterministic scenery and furniture, light of the hour and rain. Same world, same picture.
import { Px, Iso, hex, shade, mix, type RGBA } from '../habitat/pixel';
import { drawRabbit, FRAME, FEET_X, FEET_Y } from '../habitat/rabbit';
import { regions, type RegionId, type Feature } from '../../shared/regions';
import { daylightLevel, isRaining, seasonOf, weatherAt } from '../../shared/world';

const T = 16;
const WALL = 72;
const h2 = (x: number, y: number, s = 0) => { let t = (x * 73856093) ^ (y * 19349663) ^ (s * 83492791); t = Math.imul(t ^ (t >>> 13), 0x5bd1e995); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
type Tile = 'grass' | 'dark' | 'path' | 'water' | 'sand' | 'clay' | 'wood' | 'stone' | 'field' | 'hill' | 'rug';
const indoor = (id: RegionId) => regions[id].kind === 'construcao';
const wallKinds = new Set(['estante_alta', 'parede_quadros', 'mapas', 'ferramentas', 'janela', 'estoque']);

function terrain(id: RegionId, x: number, y: number): Tile {
  if (id === 'floresta') {
    if (Math.abs(y - (11 + Math.sin(x / 3) * 1.2)) < 0.9) return 'water';
    if ((y === 7 && x <= 10) || (x === 10 && y <= 7 && y >= 4) || (x >= 10 && x <= 13 && y === 4)) return 'path';
    if (Math.hypot(x - 9, y - 6) < 2.2) return 'grass';
    return 'dark';
  }
  if (id === 'lago') {
    const d = Math.hypot((x - 9) / 5.5, (y - 4.2) / 3.6);
    if (x === 11 && y >= 4 && y <= 7) return 'wood';
    if (d < 1) return 'water';
    if (d < 1.25) return x < 7 && y > 5 ? 'clay' : 'sand';
    return 'grass';
  }
  if (id === 'campos') {
    if (Math.abs(x - y * 1.3 - 2) < 0.8) return 'path';
    if (Math.hypot(x - 14, y - 4) < 3.2) return 'hill';
    if (Math.hypot(x - 5, y - 8) < 4) return 'field';
    return 'grass';
  }
  if (id === 'museu') return x >= 3 && x <= 8 && y >= 3 && y <= 6 ? 'rug' : 'stone';
  if (id === 'observatorio') return 'stone';
  if (id === 'biblioteca') return x >= 4 && x <= 8 && y >= 4 && y <= 7 ? 'rug' : 'wood';
  return 'wood';
}
const palettes: Record<Tile, (season: string, id: RegionId) => string> = {
  grass: (s) => (s === 'outono' ? '#a9b46a' : s === 'inverno' ? '#b9c4b0' : s === 'verao' ? '#8fbf5f' : '#94c46e'),
  dark: (s) => (s === 'outono' ? '#7f8a4a' : s === 'inverno' ? '#8f9c8c' : '#5f8f4e'),
  path: () => '#c2a27a', water: () => '#5a9fc4', sand: () => '#e2cf9c', clay: () => '#b8775a',
  wood: (_, id) => (id === 'oficina' ? '#a58a6a' : '#b88a5e'), stone: (_, id) => (id === 'observatorio' ? '#8f93a8' : '#d6cfc2'),
  field: (s) => (s === 'outono' ? '#c9b36a' : '#a8c46a'), hill: (s) => (s === 'inverno' ? '#cfd6c6' : '#a7c46f'), rug: (_, id) => (id === 'museu' ? '#8a4a4a' : '#6d5a8a'),
};

export type RegionScene = { canvas: HTMLCanvasElement; hotspots: Record<string, { x: number; y: number; label: string }>; rabbit?: { x: number; y: number } };
export type BuiltStructure = { id: string; tipo: string; nome: string; stage: number; status: string; total: number };
export function drawRegion(id: RegionId, opts: { vm: number; rabbitAt?: string | null; fur?: string; sleeping?: boolean; structures?: BuiltStructure[] }): RegionScene {
  const reg = regions[id];
  const { w, h } = reg.size;
  const inside = indoor(id);
  const margin = 40, top = inside ? WALL + 30 : 76;
  const W = (w + h) * T + margin * 2, H = (w + h) * 8 + top + margin;
  const OX = margin + h * T, OY = top;
  const px = new Px(W, H);
  const I = new Iso(px, OX, OY);
  currentI = I;
  const season = seasonOf(opts.vm);
  const light = daylightLevel(opts.vm);
  const wx = weatherAt(opts.vm);
  // Background: the sky of the hour outside, a warm dusk inside.
  const sky = inside ? hex('#3a2f3e') : mix(mix(hex('#1f2346'), hex('#cfe6f2'), light), hex('#9aa6b2'), isRaining(wx.condition) || wx.condition === 'nublado' ? 0.35 : 0);
  for (let y = 0; y < H; y++) { const c = inside ? sky : mix(sky, shade(sky, 0.18), y / H); for (let x = 0; x < W; x++) px.set(x, y, c); }
  if (!inside && light < 0.3) for (let i = 0; i < 60; i++) px.set(Math.floor(h2(i, 1) * W), Math.floor(h2(i, 2) * H * 0.4), hex('#fff6c8', 200));
  // Ground, back to front.
  for (let s = 0; s < w + h; s++) for (let x = 0; x < w; x++) {
    const y = s - x;
    if (y < 0 || y >= h) continue;
    const t = terrain(id, x, y);
    const base = hex(palettes[t](season, id));
    const n = h2(x, y, 3);
    const c = n < 0.33 ? shade(base, -0.05) : n > 0.8 ? shade(base, 0.06) : base;
    I.top(x, y, x + 1, y + 1, t === 'water' ? -1 : 0, t === 'water' ? (a: number, b: number) => (((a + b * 2 + Math.floor(opts.vm / 20)) % 23) === 0 ? hex('#bfe3f2') : c) : c);
    if (t === 'grass' || t === 'dark' || t === 'field' || t === 'hill') for (let k = 0; k < 3; k++) { const [gx, gy] = I.at(x + h2(x, y, k) * 0.9, y + h2(y, x, k + 9) * 0.9); px.line(gx, gy, gx, gy - 2, shade(base, -0.22)); }
    if (t === 'wood') { const [a, b] = I.at(x, y + 0.5), [c2, d] = I.at(x + 1, y + 0.5); px.line(a, b, c2, d, shade(base, -0.16)); }
    if (t === 'stone') { const [a, b] = I.at(x, y), [c2, d] = I.at(x + 1, y); px.line(a, b, c2, d, shade(base, -0.1)); }
  }
  // Ground edge (the slab's front faces), so the scene sits like a diorama.
  I.left(0, w, h, -8, 0, shade(hex(palettes[terrain(id, 0, h - 1)](season, id)), -0.35));
  I.right(w, 0, h, -8, 0, shade(hex(palettes[terrain(id, w - 1, 0)](season, id)), -0.22));
  // Walls of buildings: wainscot, plaster, a window of the hour on the left wall.
  if (inside) {
    const plaster = hex(id === 'oficina' ? '#9a7b5a' : id === 'observatorio' ? '#4a5078' : id === 'biblioteca' ? '#d2bf98' : '#ece4d6');
    const panel = shade(plaster, -0.22);
    for (let x = 0; x < w; x++) { I.left(x, x + 1, 0, 0, WALL, shade(plaster, -0.02)); I.left(x, x + 1, 0, 0, 14, panel); I.px.line(...I.at(x, 0, 14), ...I.at(x + 1, 0, 14), shade(panel, -0.25)); }
    for (let y = 0; y < h; y++) { I.right(0, y, y + 1, 0, WALL, shade(plaster, -0.12)); I.right(0, y, y + 1, 0, 14, shade(panel, -0.1)); I.px.line(...I.at(0, y, 14), ...I.at(0, y + 1, 14), shade(panel, -0.3)); }
    if (id === 'observatorio') { for (let i = 0; i < 50; i++) { const [sx, sy] = I.at(h2(i, 1) * w, 0, 22 + h2(i, 2) * 46); px.set(sx, sy, hex('#fff6c8')); } const [a0, b0] = I.at(w * 0.45, 0, WALL), [a1, b1] = I.at(w * 0.55, 0, WALL); px.poly([[a0, b0], [a1, b1], [a1, b1 + 40], [a0, b0 + 40]], hex('#141833')); }
    // A window of the hour on the left wall (not where a feature hangs).
    if (id !== 'museu' && id !== 'observatorio' && !reg.features.some((f) => f.x === 0 && f.kind === 'janela')) { const y0 = Math.floor(h / 2) - 1; window_(I, 'L', y0 + 0.2, y0 + 1.6, light, wx.condition); }
  }
  // Scenery, furniture and features, back to front.
  const items: { d: number; draw: () => void }[] = [];
  const hotspotsExtra: RegionScene['hotspots'] = {};
  const occupied = (x: number, y: number) => reg.features.some((f) => Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1);
  if (!inside)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = terrain(id, x, y);
      const r = h2(x, y, 11);
      if (occupied(x, y) || t === 'path' || t === 'wood' || t === 'clay') continue;
      if (t === 'water') { if (id === 'lago' && r < 0.08) items.push({ d: x + y, draw: () => lily(I, x + 0.5, y + 0.5) }); continue; }
      if (t === 'sand') { if (r < 0.2) items.push({ d: x + y, draw: () => reed(I, x + 0.5, y + 0.4, r) }); continue; }
      if (id === 'floresta' && t === 'dark' && r < 0.42) items.push({ d: x + y, draw: () => tree(I, x + 0.5, y + 0.5, season, r) });
      else if (id === 'floresta' && r < 0.5) items.push({ d: x + y, draw: () => bush(I, x + 0.5, y + 0.5, season, r) });
      else if (id === 'lago' && r < 0.07) items.push({ d: x + y, draw: () => tree(I, x + 0.5, y + 0.5, season, r) });
      else if (id === 'lago' && r < 0.14) items.push({ d: x + y, draw: () => rock(I, x + 0.5, y + 0.5, r) });
      else if (id === 'campos' && t === 'field' && r < 0.55) items.push({ d: x + y, draw: () => flower(I, x + 0.5, y + 0.5, r, season) });
      else if (id === 'campos' && t === 'grass' && r < 0.045) items.push({ d: x + y, draw: () => tree(I, x + 0.5, y + 0.5, season, r) });
      else if (r < 0.14) items.push({ d: x + y, draw: () => flower(I, x + 0.5, y + 0.5, r, season) });
    }
  if (id === 'campos') items.push({ d: 14 + 4 - 2, draw: () => mound(I, 14, 4, season) });
  if (inside) furnish(id, w, h, items, light);
  // Structures she built here: on free ground, at a spot fixed by their id (same place every time).
  for (const st of opts.structures ?? []) {
    let sx = 2 + (st.id.length * 7) % Math.max(1, w - 4), sy = 2 + (st.id.charCodeAt(0) * 3) % Math.max(1, h - 4);
    for (let k = 0; k < 40 && (occupied(sx, sy) || ['water', 'path'].includes(terrain(id, sx, sy))); k++) { sx = 1 + ((sx + 3) % (w - 2)); sy = 1 + ((sy + (k % 3 === 0 ? 1 : 0)) % (h - 2)); }
    const fx = sx, fy = sy;
    items.push({ d: fx + fy + 0.7, draw: () => structure(I, fx, fy, st, season) });
    const [hx, hy] = I.at(fx + 0.5, fy + 0.5, 6);
    (hotspotsExtra[st.id] = { x: hx, y: hy, label: st.nome + (st.status === 'pronta' ? '' : st.status === 'aguardando_aprovacao' ? ' (aguardando aprovação)' : ' (em construção, ' + st.stage + '/' + st.total + ')') });
  }
  const hotspots: RegionScene['hotspots'] = { ...hotspotsExtra };
  for (const f of reg.features) {
    const onWall = wallKinds.has(f.kind) && (f.x === 0 || f.y === 0);
    items.push({ d: onWall ? -1 + (f.x + f.y) * 0.01 : f.x + f.y + 0.6, draw: () => feature(I, f, opts.vm, season, light, wx.condition) });
    const [sx, sy] = onWall ? (f.x === 0 ? I.at(0, f.y + 0.5, 40) : I.at(f.x + 0.5, 0, 40)) : I.at(f.x + 0.5, f.y + 0.5, 6);
    hotspots[f.id] = { x: sx, y: sy, label: f.label };
  }
  items.sort((a, b) => a.d - b.d).forEach((i) => i.draw());
  // Her, where she is (in front of a wall piece, on top of a floor feature).
  let rabbit: RegionScene['rabbit'];
  const spot = opts.rabbitAt ? reg.features.find((f) => f.id === opts.rabbitAt) ?? reg.features[0] : null;
  if (spot) {
    const onWall = wallKinds.has(spot.kind) && (spot.x === 0 || spot.y === 0);
    const [rx, ry] = onWall ? I.at(spot.x === 0 ? 1.2 : spot.x + 0.6, spot.y === 0 ? 1.4 : spot.y + 0.6) : I.at(spot.x + 0.6, spot.y + 1.4);
    const bunny = drawRabbit({ pose: opts.sleeping ? 'lie' : 'sit', facing: onWall ? 'back' : 'front', eyes: opts.sleeping ? 'closed' : 'open' }, opts.fur ?? '#ece4f1');
    px.ellipse(rx, ry, 8, 3, [35, 22, 40, 60]);
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) { const c = bunny.get(x, y); if (c[3]) px.set(rx - FEET_X + x, ry - FEET_Y + y, c); }
    rabbit = { x: rx, y: ry - 14 };
  }
  // Light of the hour and weather; rain outside.
  const lit = inside ? Math.max(0.6, light) : light;
  const k = Math.min(0.6, (1 - lit) * 0.6 + (!inside && (wx.condition === 'nublado' || isRaining(wx.condition)) ? 0.1 : 0));
  if (k > 0.02) for (let i = 0; i < px.data.length; i += 4) { const c = mix([px.data[i], px.data[i + 1], px.data[i + 2], 255], [40, 44, 92, 255], k); px.data[i] = c[0]; px.data[i + 1] = c[1]; px.data[i + 2] = c[2]; }
  if (!inside && isRaining(wx.condition)) for (let i = 0; i < (wx.condition === 'chuva_leve' ? 140 : 320); i++) { const x = Math.floor(h2(i, 7, Math.floor(opts.vm)) * W), y = Math.floor(h2(i, 9, Math.floor(opts.vm)) * H); px.line(x, y, x - 2, y + 6, [200, 220, 240, 150]); }
  return { canvas: px.canvas(), hotspots, rabbit };
}

// ── Scenery ──────────────────────────────────────────────────────────────────────────────────────
/** The scene being drawn (furniture callbacks draw into it). */
let currentI: Iso | null = null;
const dark = hex('#6e4b34'), wood = hex('#a7754c'), metal = hex('#9aa3ab'), stoneC = hex('#9a958c');
function tree(I: Iso, u: number, v: number, season: string, r: number) {
  const [x, y] = I.at(u, v);
  I.px.ellipse(x, y, 7, 3, [35, 22, 40, 50]);
  I.px.rect(x - 1, y - 14, 3, 14, dark);
  const leaf = hex(season === 'outono' ? (r < 0.2 ? '#d98a3a' : '#c9a23f') : season === 'inverno' ? '#9bb0a0' : r < 0.2 ? '#4f8a45' : '#5f9a52');
  const tall = 10 + (Math.floor(r * 30) % 8);
  I.px.ellipse(x, y - 18 - tall * 0.4, 9, 8 + tall * 0.3, leaf, 0.35);
  I.px.ellipse(x - 4, y - 14 - tall * 0.3, 6, 5, shade(leaf, -0.08), 0.3);
  I.px.ellipse(x + 4, y - 22 - tall * 0.5, 6, 5, shade(leaf, 0.1), 0.3);
}
function bush(I: Iso, u: number, v: number, season: string, r: number) { const [x, y] = I.at(u, v); const c = hex(season === 'outono' ? '#a98a3a' : season === 'inverno' ? '#8fa090' : '#4f8040'); I.px.ellipse(x, y - 3, 5 + r * 3, 3.5, c, 0.3); if (r < 0.46 && season !== 'inverno') I.px.set(x + 1, y - 5, hex('#c43a4a')); }
function rock(I: Iso, u: number, v: number, r: number) { const [x, y] = I.at(u, v); I.px.ellipse(x, y - 2, 3 + r * 10, 2.5, stoneC, 0.35); }
function reed(I: Iso, u: number, v: number, r: number) { const [x, y] = I.at(u, v); for (let i = 0; i < 3; i++) { I.px.line(x + i * 2 - 2, y, x + i * 2 - 2 + (i - 1), y - 7 - (i % 2) * 2, hex('#7e8c4a')); } if (r < 0.1) I.px.rect(x, y - 9, 1, 2, dark); }
function lily(I: Iso, u: number, v: number) { const [x, y] = I.at(u, v, -1); I.px.ellipse(x, y, 3, 1.5, hex('#5f9a52')); I.px.set(x + 1, y - 1, hex('#f4c6d8')); }
function flower(I: Iso, u: number, v: number, r: number, season: string) {
  const [x, y] = I.at(u, v);
  if (season === 'inverno') { I.px.set(x, y - 1, hex('#e9eef0')); return; }
  const cols = ['#f2c94c', '#d6455b', '#5b7fd6', '#f4f4f4', '#c49bd8'];
  I.px.line(x, y, x, y - 3, hex('#5f9a52'));
  I.px.ellipse(x, y - 4, 1.6, 1.3, hex(cols[Math.floor(r * 50) % cols.length]));
}
function mound(I: Iso, cx: number, cy: number, season: string) {
  const g = hex(season === 'inverno' ? '#d5dccd' : season === 'outono' ? '#b9b46a' : '#a3c26a');
  const [x, y] = I.at(cx + 0.5, cy + 0.5);
  for (let k = 0; k < 6; k++) I.px.ellipse(x, y - k * 3, 46 - k * 7, 20 - k * 3, shade(g, k * 0.03 - 0.08), 0.15);
}
function window_(I: Iso, side: 'L' | 'R', a: number, b: number, light: number, cond: string) {
  const glass = mix(hex('#27305a'), hex(isRaining(cond as never) ? '#a9b6c4' : '#bfe3f2'), light);
  const frame = hex('#6b4d3c');
  if (side === 'L') { I.right(0.02, a, b, 26, 56, frame); I.right(0.03, a + 0.08, b - 0.08, 29, 53, glass); I.px.line(...I.at(0.03, (a + b) / 2, 53), ...I.at(0.03, (a + b) / 2, 29), frame); I.px.line(...I.at(0.03, a + 0.08, 41), ...I.at(0.03, b - 0.08, 41), frame); }
  else { I.left(a, b, 0.02, 26, 56, frame); I.left(a + 0.08, b - 0.08, 0.03, 29, 53, glass); I.px.line(...I.at((a + b) / 2, 0.03, 53), ...I.at((a + b) / 2, 0.03, 29), frame); I.px.line(...I.at(a + 0.08, 0.03, 41), ...I.at(b - 0.08, 0.03, 41), frame); }
}
/** Deterministic furniture so rooms are lived-in places, not empty sets. */
function furnish(id: RegionId, w: number, h: number, items: { d: number; draw: () => void }[], light: number) {
  const reg = regions[id];
  const used = (x: number, y: number) => reg.features.some((f) => Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1);
  const add = (x: number, y: number, draw: (I: Iso) => void, wall = false) => items.push({ d: wall ? -2 + (x + y) * 0.01 : x + y + 0.3, draw: () => draw(currentI!) });
  void light;
  if (id === 'biblioteca') {
    for (let x = 0; x < w; x++) if (!used(x, 0)) add(x, 0, (I) => shelfOnWall(I, 'R', x, x + 1));
    for (let y = 1; y < h - 1; y++) if (!used(0, y) && y !== Math.floor(h / 2) - 1 && y !== Math.floor(h / 2)) add(0, y, (I) => shelfOnWall(I, 'L', y, y + 1));
    for (const [x, y] of [[5, 6], [8, 6]]) add(x, y, (I) => chair(I, x, y));
    add(w - 1, h - 1, (I) => plant(I, w - 0.5, h - 0.5));
    add(1, h - 1, (I) => plant(I, 1.5, h - 0.5));
  } else if (id === 'museu') {
    for (let x = 1; x < w; x += 2) if (!used(x, 0)) add(x, 0, (I) => frameOnWall(I, 'R', x + 0.1, x + 0.9, x), true);
    for (let y = 1; y < h; y += 2) if (!used(0, y)) add(0, y, (I) => frameOnWall(I, 'L', y + 0.1, y + 0.9, y + 7), true);
    for (const [x, y] of [[3, 7], [9, 3]]) add(x, y, (I) => pedestal(I, x, y));
    for (let x = 3; x <= 8; x += 5) add(x, 2, (I) => stanchion(I, x, 2));
    add(w - 1, h - 1, (I) => plant(I, w - 0.5, h - 0.5));
  } else if (id === 'oficina') {
    add(1, 2, (I) => crate(I, 1, 2)); add(1, 3, (I) => crate(I, 1, 3));
    add(8, 7, (I) => barrel(I, 8, 7)); add(4, 6, (I) => planks(I, 4, 6));
    add(w - 1, 3, (I) => sawhorse(I, w - 1, 3));
  } else if (id === 'observatorio') {
    add(2, 6, (I) => desk(I, 2, 6)); add(8, 2, (I) => globe(I, 8, 2)); add(3, 7, (I) => chair(I, 3, 7));
  }
}
function shelfOnWall(I: Iso, side: 'L' | 'R', a: number, b: number) {
  const books = ['#8a3a3a', '#3a5a8a', '#4a7a4a', '#c9a23f', '#6a4a7a', '#a86a3a', '#2f6a6a'];
  if (side === 'R') { I.box(a + 0.05, 0.02, b - 0.05, 0.42, 0, 58, hex('#6b4a3a'), { grain: 14 }); for (const z of [8, 22, 36, 50]) for (let i = 0; i < 6; i++) { const [x, y] = I.at(a + 0.12 + i * 0.13, 0.42, z + 9); I.px.rect(x, y - 9 + ((i + z) % 3), 2, 9 - ((i + z) % 3), hex(books[(i + z + Math.floor(a)) % books.length])); } }
  else { I.box(0.02, a + 0.05, 0.42, b - 0.05, 0, 58, shade(hex('#6b4a3a'), -0.06), { grain: 14 }); for (const z of [8, 22, 36, 50]) for (let i = 0; i < 6; i++) { const [x, y] = I.at(0.42, a + 0.12 + i * 0.13, z + 9); I.px.rect(x, y - 9 + ((i + z) % 3), 2, 9 - ((i + z) % 3), shade(hex(books[(i + z + Math.floor(a)) % books.length]), -0.1)); } }
}
function frameOnWall(I: Iso, side: 'L' | 'R', a: number, b: number, seed: number) {
  const cols = ['#4a7fb3', '#d9a441', '#5f9a52', '#b8577a', '#e7d3a1', '#7a5a9a'];
  const c1 = hex(cols[seed % cols.length]), c2 = hex(cols[(seed + 2) % cols.length]);
  const gold = hex('#c9a23f');
  if (side === 'R') { I.left(a, b, 0.02, 28, 56, gold); I.left(a + 0.06, b - 0.06, 0.03, 31, 53, c1); I.left(a + 0.06, b - 0.06, 0.03, 31, 40, c2); I.left(a + 0.3, a + 0.45, 0.04, 40, 47, shade(c2, 0.3)); }
  else { I.right(0.02, a, b, 28, 56, shade(gold, -0.08)); I.right(0.03, a + 0.06, b - 0.06, 31, 53, shade(c1, -0.08)); I.right(0.03, a + 0.06, b - 0.06, 31, 40, shade(c2, -0.08)); I.right(0.04, a + 0.3, a + 0.45, 40, 47, shade(c2, 0.2)); }
}
function chair(I: Iso, x: number, y: number) { I.box(x + 0.3, y + 0.3, x + 0.7, y + 0.7, 7, 9, wood); I.box(x + 0.3, y + 0.3, x + 0.36, y + 0.7, 9, 20, wood); for (const [u, v] of [[0.32, 0.32], [0.62, 0.32], [0.32, 0.62], [0.62, 0.62]]) I.box(x + u, y + v, x + u + 0.06, y + v + 0.06, 0, 7, dark); }
function plant(I: Iso, u: number, v: number) { const [x, y] = I.at(u, v); I.px.rect(x - 4, y - 7, 9, 7, hex('#b8775a')); I.px.ellipse(x, y - 13, 7, 7, hex('#5f9a52'), 0.3); I.px.ellipse(x - 4, y - 16, 4, 4, hex('#4f8a45'), 0.3); }
function pedestal(I: Iso, x: number, y: number) { I.box(x + 0.3, y + 0.3, x + 0.7, y + 0.7, 0, 18, hex('#f2ece0')); const [sx, sy] = I.at(x + 0.5, y + 0.5, 18); I.px.ellipse(sx, sy - 5, 3.5, 5, hex('#b9a27a'), 0.4); }
function stanchion(I: Iso, x: number, y: number) { I.box(x + 0.45, y + 0.45, x + 0.55, y + 0.55, 0, 14, hex('#c9a23f')); const [a, b] = I.at(x + 0.5, y + 0.5, 12), [c, d] = I.at(x + 2.5, y + 0.5, 12); I.px.line(a, b, c, d, hex('#8a3a3a')); I.px.line(a, b + 1, (a + c) / 2, (b + d) / 2 + 3, hex('#8a3a3a')); }
function crate(I: Iso, x: number, y: number) { I.box(x + 0.15, y + 0.15, x + 0.85, y + 0.85, 0, 16, hex('#a58050'), { grain: 5 }); }
function barrel(I: Iso, x: number, y: number) { const [cx, cy] = I.at(x + 0.5, y + 0.5); I.px.rect(cx - 6, cy - 16, 13, 16, hex('#7a5a3c')); I.px.ellipse(cx, cy - 16, 6.5, 3, hex('#9a7a5a')); I.px.line(cx - 6, cy - 5, cx + 6, cy - 5, metal); I.px.line(cx - 6, cy - 12, cx + 6, cy - 12, metal); }
function planks(I: Iso, x: number, y: number) { for (let k = 0; k < 3; k++) I.box(x + 0.05, y + 0.3 + k * 0.05, x + 0.95, y + 0.55 + k * 0.05, k * 2, k * 2 + 2, hex('#b07a4a')); }
function sawhorse(I: Iso, x: number, y: number) { I.box(x + 0.1, y + 0.4, x + 0.9, y + 0.55, 12, 14, wood); for (const u of [0.15, 0.8]) { const [a, b] = I.at(x + u, y + 0.47, 12), [c, d] = I.at(x + u, y + 0.47, 0); I.px.line(a, b, c - 3, d, dark); I.px.line(a, b, c + 3, d, dark); } }
function desk(I: Iso, x: number, y: number) { I.box(x + 0.05, y + 0.15, x + 0.95, y + 0.85, 0, 13, wood); I.box(x + 0.2, y + 0.3, x + 0.5, y + 0.5, 13, 16, hex('#3a5a8a')); I.box(x + 0.55, y + 0.35, x + 0.85, y + 0.6, 13, 14, hex('#f3ead7')); }
function globe(I: Iso, x: number, y: number) { const [cx, cy] = I.at(x + 0.5, y + 0.5); I.px.rect(cx - 1, cy - 12, 3, 12, dark); I.px.ellipse(cx, cy - 18, 6, 6, hex('#4a7fb3'), 0.35); I.px.ellipse(cx - 2, cy - 19, 2.5, 2, hex('#7fae5a')); }

/** A structure she built (or is building): scaffolding while unfinished, by type when ready. */
function structure(I: Iso, x: number, y: number, st: BuiltStructure, season: string) {
  const done = st.status === 'pronta';
  const frac = st.total ? st.stage / st.total : 0;
  const box = (u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, c: RGBA) => I.box(x + u0, y + v0, x + u1, y + v1, z0, z1, c);
  if (st.status === 'aguardando_aprovacao') { for (const [u, v] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) box(u - 0.03, v - 0.03, u + 0.03, v + 0.03, 0, 10, hex('#c9a27e')); const [a, b] = I.at(x + 0.1, y + 0.1, 8), [c, d] = I.at(x + 0.9, y + 0.1, 8); I.px.line(a, b, c, d, hex('#d6455b')); return; }
  if (!done) { box(0.1, 0.1, 0.9, 0.9, 0, 3, hex('#9a958c')); const hgt = 6 + frac * 26; for (const [u, v] of [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) box(u - 0.04, v - 0.04, u + 0.04, v + 0.04, 3, 3 + hgt, wood); const [a, b] = I.at(x + 0.15, y + 0.85, 3 + hgt), [c, d] = I.at(x + 0.85, y + 0.85, 3 + hgt); I.px.line(a, b, c, d, wood); return; }
  switch (st.tipo) {
    case 'banco_externo': box(0.15, 0.35, 0.85, 0.65, 6, 8, wood); box(0.2, 0.4, 0.28, 0.6, 0, 6, dark); box(0.72, 0.4, 0.8, 0.6, 0, 6, dark); break;
    case 'mirante': for (const [u, v] of [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) box(u - 0.04, v - 0.04, u + 0.04, v + 0.04, 0, 30, dark); box(0.05, 0.05, 0.95, 0.95, 30, 33, wood); box(0.05, 0.9, 0.95, 0.95, 33, 40, wood); break;
    case 'ponte': box(0, 0.3, 1, 0.7, 4, 6, wood); box(0, 0.3, 1, 0.34, 6, 12, dark); box(0, 0.66, 1, 0.7, 6, 12, dark); break;
    case 'caminho': for (let i = 0; i < 6; i++) { const [a, b] = I.at(x + 0.15 + (i % 3) * 0.3, y + 0.2 + Math.floor(i / 3) * 0.5); I.px.ellipse(a, b, 4, 2, hex('#b9b4aa'), 0.3); } break;
    case 'canteiro_externo': box(0.1, 0.1, 0.9, 0.9, 0, 4, hex('#7a5a43')); { const [a, b] = I.at(x + 0.5, y + 0.5, 4); I.px.ellipse(a, b - 3, 6, 3, hex(season === 'inverno' ? '#9bb0a0' : '#6faa55'), 0.3); } break;
    case 'estufa': box(0.05, 0.05, 0.95, 0.95, 0, 4, hex('#9a958c')); I.top(x + 0.05, y + 0.05, x + 0.95, y + 0.95, 26, [207, 232, 239, 170]); I.left(x + 0.05, x + 0.95, y + 0.95, 4, 26, [207, 232, 239, 150]); I.right(x + 0.95, y + 0.05, y + 0.95, 4, 26, [190, 220, 230, 150]); { const [a, b] = I.at(x + 0.5, y + 0.6, 6); I.px.ellipse(a, b - 4, 7, 4, hex('#5f9a52'), 0.3); } break;
    case 'abrigo': box(0.1, 0.1, 0.9, 0.9, 0, 18, hex('#a7754c')); { const [a, b] = I.at(x + 0.1, y + 0.9, 18), [c, d] = I.at(x + 0.9, y + 0.9, 18), [e, g] = I.at(x + 0.5, y + 0.5, 32); I.px.poly([[a, b], [c, d], [e, g]], hex('#9fae62')); } break;
    default: box(0.2, 0.2, 0.8, 0.3, 0, 26, wood); box(0.2, 0.2, 0.8, 0.26, 10, 24, hex('#f2ece0'));
  }
}
function feature(I: Iso, f: Feature, vm: number, season: string, light: number, cond: string) {
  currentI = I;
  const { x: fx, y: fy } = f;
  const at = (u: number, v: number, zz = 0) => I.at(fx + u, fy + v, zz);
  const px = I.px;
  const box = (u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, c: RGBA, o: { grain?: number } = {}) => I.box(fx + u0, fy + v0, fx + u1, fy + v1, z0, z1, c, o);
  const side: 'L' | 'R' | null = wallKinds.has(f.kind) ? (fx === 0 ? 'L' : fy === 0 ? 'R' : null) : null;
  switch (f.kind) {
    case 'arvore_grande': {
      const [x, y] = at(0.5, 0.5);
      px.ellipse(x, y, 14, 5, [35, 22, 40, 60]);
      px.rect(x - 3, y - 26, 7, 26, dark); px.rect(x - 1, y - 26, 2, 26, shade(dark, 0.15));
      const leaf = hex(season === 'outono' ? '#c98a3a' : season === 'inverno' ? '#a3b4a6' : '#4a7f40');
      px.ellipse(x, y - 40, 18, 15, leaf, 0.35); px.ellipse(x - 9, y - 32, 10, 8, shade(leaf, -0.1), 0.3); px.ellipse(x + 10, y - 46, 10, 8, shade(leaf, 0.1), 0.3);
      px.line(x - 6, y - 2, x - 11, y + 2, dark); px.line(x + 5, y - 1, x + 10, y + 3, dark);
      break;
    }
    case 'clareira': { const [x, y] = at(0.5, 0.5); px.ellipse(x, y, 12, 6, hex('#b7d98a')); box(0.35, 0.35, 0.65, 0.65, 0, 5, hex('#8a6a4a')); break; }
    case 'riacho': { for (let i = 0; i < 4; i++) { const [x, y] = at(0.2 + i * 0.25, 0.5 + (i % 2) * 0.2); px.ellipse(x, y, 2.5, 1.5, stoneC, 0.3); } break; }
    case 'tronco': { const [x0, y0] = at(0.1, 0.5, 4), [x1, y1] = at(0.95, 0.4, 4); for (let k = -3; k <= 3; k++) px.line(x0, y0 + k, x1, y1 + k, k < -1 ? shade(dark, 0.2) : dark); px.ellipse(x1, y1, 3, 4, hex('#c9a27e')); break; }
    case 'trilha': { box(0.45, 0.45, 0.55, 0.55, 0, 16, wood); const [x, y] = at(0.5, 0.5, 16); px.rect(x - 7, y - 4, 12, 5, hex('#c9a27e')); px.line(x + 5, y - 2, x + 7, y - 2, hex('#c9a27e')); break; }
    case 'margem': { const [x, y] = at(0.5, 0.5); px.ellipse(x, y, 10, 4, hex('#a8684e')); break; }
    case 'juncos': { for (let i = 0; i < 9; i++) { const [x, y] = at(0.2 + (i % 3) * 0.3, 0.2 + Math.floor(i / 3) * 0.3); px.line(x, y, x + (i % 2 ? 1 : -1), y - 9 - (i % 4), hex('#7e8c4a')); px.set(x + (i % 2 ? 1 : -1), y - 10 - (i % 4), dark); } break; }
    case 'pier': { for (let k = 0; k < 4; k++) box(0.15, -k + 0.05, 0.85, -k + 0.95, 2, 4, wood, { grain: 2 }); box(0.15, 0.6, 0.25, 0.7, -4, 8, dark); box(0.75, 0.6, 0.85, 0.7, -4, 8, dark); break; }
    case 'pedras': { for (let i = 0; i < 3; i++) { const [x, y] = at(0.3 + i * 0.22, 0.4 + (i % 2) * 0.25); px.ellipse(x, y - 2, 5 - i, 3.5 - i * 0.5, i % 2 ? hex('#a7a39a') : stoneC, 0.35); } break; }
    case 'agua': break;
    case 'campo': { for (let i = 0; i < 10; i++) { const [x, y] = at(h2(i, 4), h2(i, 5)); px.ellipse(x, y - 3, 1.6, 1.3, hex(i % 2 ? '#f2c94c' : '#ffffff')); } break; }
    case 'colina': { const [x, y] = at(0.5, 0.5, 14); px.rect(x, y - 12, 1, 12, dark); px.poly([[x + 1, y - 12], [x + 9, y - 10], [x + 1, y - 8]], hex('#d6455b')); break; }
    case 'moinho': {
      box(0.15, 0.15, 0.85, 0.85, 0, 30, hex('#d8c8a8'), { grain: 6 });
      { const [x, y] = at(0.5, 0.5, 30); px.poly([[x - 13, y + 4], [x + 13, y + 4], [x, y - 10]], hex('#8a4a3a')); }
      const [cx, cy] = at(0.5, 0.85, 22); const a0 = (vm / 15) % (Math.PI * 2);
      for (let k = 0; k < 4; k++) { const a = a0 + (k * Math.PI) / 2; px.line(cx, cy, cx + Math.cos(a) * 16, cy + Math.sin(a) * 16, hex('#efe3cf')); px.line(cx + 1, cy, cx + 1 + Math.cos(a) * 16, cy + Math.sin(a) * 16, shade(hex('#efe3cf'), -0.2)); }
      px.ellipse(cx, cy, 2, 2, dark);
      break;
    }
    case 'colmeia': { box(0.3, 0.3, 0.7, 0.7, 0, 10, hex('#e8c36a'), { grain: 3 }); box(0.25, 0.25, 0.75, 0.75, 10, 12, hex('#c9a23f')); for (let i = 0; i < 4; i++) { const [x, y] = at(0.2 + h2(i, 8) * 0.6, 0.2, 14 + i * 2); px.set(x, y, hex('#3b2c3f')); px.set(x + 1, y, hex('#f2c94c')); } break; }
    case 'bancada': { box(0.05, 0.2, 0.95, 0.8, 0, 14, wood, { grain: 4 }); box(0.1, 0.25, 0.3, 0.45, 14, 17, metal); const [x, y] = at(0.6, 0.5, 15); px.line(x - 4, y, x + 4, y - 3, hex('#5b4a3a')); px.rect(x + 3, y - 5, 3, 2, metal); break; }
    case 'ferramentas': {
      if (side === 'R') { I.left(fx + 0.05, fx + 1.95, 0.02, 24, 54, hex('#8a6a4a')); for (let i = 0; i < 6; i++) { const [x, y] = I.at(fx + 0.2 + i * 0.3, 0.03, 50); px.line(x, y, x, y + 14, metal); px.rect(x - 1, y - 2, 3, 4, i % 2 ? hex('#c9503a') : dark); } }
      else { box(0.05, 0.05, 0.95, 0.15, 10, 40, hex('#8a6a4a')); }
      break;
    }
    case 'estoque': {
      if (side === 'R') { I.box(fx + 0.05, 0.02, fx + 1.95, 0.5, 0, 52, hex('#7a5a3c'), { grain: 13 }); for (const z of [10, 24, 38]) { const [x, y] = I.at(fx + 0.3, 0.5, z + 8); px.rect(x - 2, y - 6, 7, 5, hex('#b07a4a')); px.rect(x + 7, y - 3, 6, 4, metal); px.rect(x + 15, y, 4, 4, hex('#cfe8ef')); px.rect(x + 21, y + 3, 4, 3, hex('#e8c36a')); } }
      break;
    }
    case 'testes': { const [x, y] = at(0.5, 0.5); px.ellipse(x, y, 14, 7, [242, 207, 122, 120]); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; px.set(x + Math.cos(a) * 14, y + Math.sin(a) * 7, hex('#c9a23f')); } box(0.42, 0.42, 0.58, 0.58, 0, 8, metal); break; }
    case 'banco': { box(0.1, 0.35, 0.9, 0.65, 6, 8, wood); box(0.15, 0.4, 0.25, 0.6, 0, 6, dark); box(0.75, 0.4, 0.85, 0.6, 0, 6, dark); break; }
    case 'estante_alta': { if (side) shelfOnWall(I, side, side === 'R' ? fx : fy, (side === 'R' ? fx : fy) + 1); break; }
    case 'mesa_estudo': { box(0.05, 0.15, 0.95, 0.85, 0, 13, wood); box(0.2, 0.3, 0.45, 0.6, 13, 15, hex('#f3ead7')); const [x, y] = at(0.75, 0.4, 13); px.rect(x, y - 9, 1, 9, dark); px.ellipse(x, y - 11, 4, 2, hex('#7fae7a')); px.ellipse(x, y - 9, 6, 6, [255, 228, 150, 40]); break; }
    case 'janela': { window_(I, side ?? 'L', (side === 'R' ? fx : fy) + 0.1, (side === 'R' ? fx : fy) + 1.5, light, cond); break; }
    case 'bebedouro': { box(0.3, 0.3, 0.7, 0.7, 0, 14, stoneC); const [x, y] = at(0.5, 0.5, 14); px.ellipse(x, y, 4, 2, hex('#7fb7d8')); break; }
    case 'telescopio': {
      box(0.3, 0.3, 0.7, 0.7, 0, 6, hex('#5a5a6a'));
      const [x0, y0] = at(0.5, 0.5, 8), [x1, y1] = at(0.1, -0.4, 40);
      for (let k = -2; k <= 2; k++) px.line(x0 + k, y0, x1 + k, y1, k < 0 ? hex('#c9cdd6') : hex('#8a90a6'));
      px.ellipse(x1, y1, 4, 3, hex('#3d4466'));
      px.line(x0 - 6, y0 + 6, x0, y0, dark); px.line(x0 + 6, y0 + 6, x0, y0, dark);
      break;
    }
    case 'mapas': {
      if (side === 'L') { I.right(0.02, fy + 0.05, fy + 1.6, 22, 56, hex('#1e2448')); for (let i = 0; i < 18; i++) { const [x, y] = I.at(0.03, fy + 0.1 + h2(i, 3) * 1.4, 25 + h2(i, 6) * 28); px.set(x, y, hex('#fff6c8')); } const [a, b] = I.at(0.03, fy + 0.4, 40), [c, d] = I.at(0.03, fy + 0.8, 48), [e, g] = I.at(0.03, fy + 1.2, 36); px.line(a, b, c, d, hex('#8a90c6')); px.line(c, d, e, g, hex('#8a90c6')); }
      break;
    }
    case 'terraco': { for (let i = 0; i < 5; i++) box(i * 0.2, 0.9, i * 0.2 + 0.06, 0.96, 0, 12, metal); box(0, 0.9, 1, 0.96, 11, 13, metal); break; }
    case 'parede_quadros': { if (side) for (let i = 0; i < 2; i++) frameOnWall(I, side, (side === 'R' ? fx : fy) + i * 1.05 + 0.08, (side === 'R' ? fx : fy) + i * 1.05 + 0.95, fx * 3 + fy + i); break; }
    case 'galeria': { for (let i = 0; i < 2; i++) box(0.15 + i * 0.45, 0.35, 0.4 + i * 0.45, 0.6, 0, 16, hex('#f2ece0')); break; }
    default: { const [x, y] = at(0.5, 0.5); px.ellipse(x, y - 3, 4, 4, hex('#c9a27e'), 0.3); }
  }
}
