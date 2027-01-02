// Where something grows, as areas on the field map: every plant spreads a soft spot, and where the spots add up to enough is an area.
import { ITEMS } from '../world/items.js';
import { PLAY } from '../world/layout.js';

/** Everything that can be found growing, in the order of the pouch. */
export const GROWS = ITEMS.filter((i) => !i.off);
const CELL = 10, HALF = PLAY + 30, N = Math.ceil((HALF * 2) / CELL) + 1, SOFT = 42; // metres

/** { d: how densely it grows at every grid point, low: where an area ends, top: the densest spot }, or null if there is none. */
function field(nodes, id) {
  const list = nodes.filter((n) => ITEMS[n.k].id === id && !n.plot && Math.abs(n.x) < HALF && Math.abs(n.z) < HALF); if (!list.length) return null; // what you sowed yourself does not count, nor do trees beyond the edge
  const d = new Float32Array(N * N), R = Math.ceil((SOFT * 3) / CELL), g = (v) => (v + HALF) / CELL;
  for (const n of list) { const a = g(n.x), b = g(n.z), i0 = Math.round(a), j0 = Math.round(b); for (let j = Math.max(0, j0 - R); j <= Math.min(N - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(N - 1, i0 + R); i++) d[j * N + i] += Math.exp((-((i - a) ** 2 + (j - b) ** 2) * CELL * CELL) / (2 * SOFT * SOFT)); }
  // strays of common things are left out, of rare things every single one counts
  const at = list.map((n) => d[Math.round(g(n.z)) * N + Math.round(g(n.x))]).sort((a, b) => a - b), cut = list.length > 60 ? 0.2 : 0;
  return { d, low: Math.max(0.5, at[Math.floor(at.length * cut)] * 0.62), top: at[at.length - 1] };
}

/** Paints the areas over a map W pixels wide: the land around them goes dark, the denser it grows the stronger the colour. */
export function paintGrowth(x, W, nodes, id) {
  const f = field(nodes, id); if (!f) return;
  const c = document.createElement('canvas'); c.width = c.height = W; const q = c.getContext('2d'), im = q.createImageData(W, W), px = im.data, { d, low, top } = f, s = (HALF * 2) / CELL / W;
  const h = ITEMS.find((i) => i.id === id).color, col = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lift = Math.max(1, 215 / Math.max(...col)), C = col.map((v) => Math.min(255, v * lift));
  for (let j = 0, o = 0; j < W; j++) {
    const b = j * s, J = b | 0, v = b - J;
    for (let i = 0; i < W; i++, o += 4) {
      const a = i * s, I = a | 0, u = a - I, k = J * N + I, A = d[k], B = d[k + 1], D = d[k + N], E = d[k + N + 1];
      const e = (A + (B - A) * u) * (1 - v) + (D + (E - D) * u) * v, gx = (B - A) * (1 - v) + (E - D) * v, gy = (D - A) * (1 - u) + (E - B) * u, far = (e - low) / (Math.hypot(gx, gy) * s + 1e-6); // pixels inside the edge
      if (far < -2.5) { px[o] = 16; px[o + 1] = 11; px[o + 2] = 6; px[o + 3] = 128; }
      else if (far < 0) { px[o] = 24; px[o + 1] = 12; px[o + 2] = 5; px[o + 3] = 225; }
      else { px[o] = C[0]; px[o + 1] = C[1]; px[o + 2] = C[2]; px[o + 3] = far < 4 ? 255 : 105 + 75 * Math.min(1, (e - low) / (top - low + 1e-6)); }
    }
  }
  q.putImageData(im, 0, 0); x.drawImage(c, 0, 0);
}
