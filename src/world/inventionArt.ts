// Pixel-art rendering of an invention from its declarative spec (01/12): each component becomes a
// small isometric piece in its material's colour, stacked in connection order from the base up.
// Same spec, same picture. No image APIs, no external assets.
import { Px, Iso, hex, shade, type RGBA } from '../habitat/pixel';
import { materials } from '../../shared/materials';
import type { InventionSpec } from '../../shared/inventions';

const outline = hex('#3b2c3f');
export function drawInvention(spec: InventionSpec, works: string[] = []): HTMLCanvasElement {
  const W = 76, H = 84;
  const px = new Px(W, H);
  const I = new Iso(px, W / 2, 46);
  const byId = new Map(spec.componentes.map((c) => [c.id, c]));
  // Order: BFS from bases through connections, so supports are drawn before what they hold.
  const order: string[] = [];
  const queue = spec.componentes.filter((c) => c.tipo === 'base').map((c) => c.id);
  while (queue.length) { const id = queue.shift()!; if (order.includes(id)) continue; order.push(id); for (const e of spec.conexoes) { if (e.de === id && !order.includes(e.para)) queue.push(e.para); if (e.para === id && !order.includes(e.de)) queue.push(e.de); } }
  for (const c of spec.componentes) if (!order.includes(c.id)) order.push(c.id);
  I.shadow(0.2, 0.2, 1.8, 1.8, 0.05, 40);
  let z = 0;
  let slot = 0;
  const col = (id: string): RGBA => { const c = byId.get(id)!; return hex(c.cor ?? materials[c.material]?.color ?? '#999999'); };
  for (const id of order) {
    const c = byId.get(id)!;
    const k = c.tamanho;
    const color = col(id);
    const m = materials[c.material];
    const off = (slot++ % 3) * 0.35 - 0.35;
    switch (c.tipo) {
      case 'base': I.box(0.15, 0.15, 1.85, 1.85, z, z + 3 + k * 2, color, { grain: 4 }); z += 3 + k * 2; break;
      case 'estrutura': case 'apoio': I.box(0.85 + off, 0.85, 1.15 + off, 1.15, z, z + 6 + k * 6, color); if (c.tipo === 'estrutura') z += 4 + k * 4; break;
      case 'prateleira': I.box(0.3, 0.3, 1.7, 1.7, z + 4, z + 6, color); z += 8; break;
      case 'recipiente': case 'reservatorio': case 'caixa_ressonancia': {
        const [x, y] = I.at(1 + off, 1, z + 5 + k * 2);
        if (c.tipo === 'caixa_ressonancia') { I.box(0.5, 0.6, 1.5, 1.4, z, z + 6 + k * 2, color); const [hx, hy] = I.at(1, 1.4, z + 4 + k); px.ellipse(hx, hy, 2.5, 2, shade(color, -0.55)); }
        else { px.ellipse(x, y, 7 + k * 2, 8 + k * 2, color, 0.35); px.ellipse(x, y - 7 - k * 2, 6 + k * 1.5, 2, shade(color, -0.35)); if (c.tipo === 'reservatorio') px.ellipse(x, y - 7 - k * 2, 5 + k, 1.4, hex('#7fb7d8')); }
        z += 4 + k * 2; break;
      }
      case 'tubo': case 'saida': {
        const [x0, y0] = I.at(1.2 + off, 1.2, z + 2), [x1, y1] = I.at(1.9, 1.6 + k * 0.2, Math.max(2, z - 4));
        px.line(x0, y0, x1, y1, color); px.line(x0, y0 + 1, x1, y1 + 1, color); px.line(x0, y0 + 2, x1, y1 + 2, shade(color, -0.3));
        if (c.tipo === 'saida') { px.ellipse(x1 + 1, y1 + 2, 2, 1.5, shade(color, -0.2)); px.set(x1 + 2, y1 + 5, hex('#7fb7d8')); px.set(x1 + 1, y1 + 7, hex('#7fb7d8')); }
        break;
      }
      case 'eixo': { const [x0, y0] = I.at(0.4, 1, z + 6), [x1, y1] = I.at(1.6, 1, z + 6); px.line(x0, y0, x1, y1, color); break; }
      case 'roda': case 'engrenagem': {
        const [x, y] = I.at(1.5 + off, 1.6, z + 6 + k * 2);
        const r = 4 + k * 2;
        px.ellipse(x, y, r * 0.7, r, color, 0.3);
        if (c.tipo === 'engrenagem') for (let i = 0; i < (c.dentes ?? 12); i++) { const a = (i / (c.dentes ?? 12)) * Math.PI * 2; px.set(x + Math.cos(a) * (r * 0.7 + 1), y + Math.sin(a) * (r + 1), shade(color, -0.4)); }
        px.ellipse(x, y, 1.5, 1.5, shade(color, -0.5));
        break;
      }
      case 'alavanca': { const [x0, y0] = I.at(0.3, 1.4, z + 8), [x1, y1] = I.at(1.7 + k * 0.1, 0.6, z + 12 + k * 2); px.line(x0, y0, x1, y1, color); px.line(x0, y0 + 1, x1, y1 + 1, shade(color, -0.3)); break; }
      case 'corda': { const [x0, y0] = I.at(0.7 + off * 0.5, 1, z + 4), [x1, y1] = I.at(0.7 + off * 0.5, 1, z + 10 + k * 5); px.line(x0, y0, x1, y1, shade(color, 0.3)); break; }
      case 'sino': { const [x, y] = I.at(1 + off, 1, z + 8); px.poly([[x - 3 - k, y + 4], [x + 3 + k, y + 4], [x + 2, y - 3], [x - 2, y - 3]], color); px.set(x, y + 6, shade(color, -0.5)); break; }
      case 'luz': {
        const [x, y] = I.at(1 + off, 1, z + 6 + k * 2);
        const glows = (m?.glows ?? 0) > 0 && works.includes('luz');
        if (glows) px.ellipse(x, y, 10 + k * 3, 10 + k * 3, [255, 228, 150, 60]);
        px.ellipse(x, y, 3 + k, 3 + k, glows ? hex('#ffe9a8') : color, 0.4);
        z += 3 + k * 2; break;
      }
      case 'lente': { const [x, y] = I.at(1 + off, 1, z + 4); px.ellipse(x, y, 5 + k, 4 + k, [207, 232, 239, 150]); break; }
      case 'interruptor': { const [x, y] = I.at(1.7, 1.2, z + 3); px.rect(x - 1, y - 2, 3, 4, color); px.set(x, y - 3, shade(color, 0.4)); break; }
      default: { const [x, y] = I.at(1 + off, 1.2, z + 4); px.ellipse(x, y, 3 + k, 3 + k, color, 0.35); }
    }
  }
  px.outline(outline);
  return px.canvas();
}
