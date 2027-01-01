// Foliage atlas painted on a canvas: every tree, bush and plant shares this one texture.
import * as THREE from 'three';
import { rng, lerp } from '../core/math.js';

export const TILE = 512, COLS = 4;
export const T = { BARK: 0, LEAF_A: 1, LEAF_B: 2, PALM: 3, BAMBOO: 4, FERN: 5, TARO: 6, MOSS: 7, GRASS: 8, FLOWER: 9, BANANA: 10, SHRUB: 11, CULM: 12, PALE: 13, REED: 14, LEAF_C: 15 };
/** uv inside a tile (v up). */
export const tileUv = (tile, u, v) => {
  const m = 4 / TILE, c = tile % COLS, r = (tile / COLS) | 0;
  return [(c + lerp(m, 1 - m, u)) / COLS, 1 - (r + lerp(m, 1 - m, 1 - v)) / COLS];
};

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function leaf(g, x, y, ang, len, wid, h, s, l, vein = true) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const gr = g.createLinearGradient(0, -wid / 2, 0, wid / 2);
  gr.addColorStop(0, hsl(h, s, l + 7)); gr.addColorStop(0.5, hsl(h, s, l)); gr.addColorStop(0.52, hsl(h, s, l - 6)); gr.addColorStop(1, hsl(h, s, l - 2));
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.2, -wid * 0.62, len * 0.65, -wid * 0.55, len, 0);
  g.bezierCurveTo(len * 0.65, wid * 0.55, len * 0.2, wid * 0.62, 0, 0);
  g.fill();
  if (vein) { g.strokeStyle = hsl(h, s - 8, l + 14, 0.6); g.lineWidth = Math.max(1, wid * 0.05); g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.95, 0); g.stroke(); }
  g.restore();
}

function cluster(g, r, { n, len, wid, h, s, l, spread = 205, droop = 0 }) {
  // twigs, then leaves from the dark inside to the bright outside
  g.strokeStyle = hsl(28, 25, 16); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, q = spread * (0.5 + r() * 0.4);
    g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(256, 256);
    g.quadraticCurveTo(256 + Math.cos(a + 0.4) * q * 0.5, 256 + Math.sin(a + 0.4) * q * 0.5, 256 + Math.cos(a) * q, 256 + Math.sin(a) * q); g.stroke();
  }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = r() * 6.28, d = spread * Math.sqrt(r()) * (0.86 + 0.2 * Math.sin(a * 5 + 1));
    const x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d;
    const dir = a + (r() - 0.5) * 1.9 + droop;
    const L = len * (0.7 + r() * 0.6) * (1 - 0.25 * (d / spread));
    leaf(g, x - Math.cos(dir) * L * 0.5, y - Math.sin(dir) * L * 0.5, dir, L, wid * (0.75 + r() * 0.5), h + (r() - 0.5) * 20, s + (r() - 0.5) * 14, l * (0.5 + 0.62 * t) + r() * 6);
  }
}

function bark(g, r, base, dark, light, mossy) {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, h = 20 + r() * 110;
    g.strokeStyle = r() < 0.55 ? dark : light; g.globalAlpha = 0.1 + r() * 0.3; g.lineWidth = 1 + r() * 4;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 12, y + h * 0.3, x + (r() - 0.5) * 16, y + h * 0.6, x + (r() - 0.5) * 12, y + h); g.stroke();
  }
  if (mossy) for (let i = 0; i < 240; i++) {
    const x = r() * 512, y = r() * 512, q = 5 + r() * 22;
    g.globalAlpha = 0.1 + r() * 0.24; g.fillStyle = hsl(72 + r() * 26, 48, 22 + r() * 16);
    g.beginPath(); g.ellipse(x, y, q, q * (0.8 + r()), r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

/** Pinnate frond along the v axis, tip at the top. */
function frond(g, r, { pairs, len, wid, h, s, l, angle = 0.95, curve = 0 }) {
  g.strokeStyle = hsl(h - 14, s, l + 8); g.lineWidth = 7; g.beginPath(); g.moveTo(256, 508); g.quadraticCurveTo(256 + curve, 260, 256, 12); g.stroke();
  for (let i = 0; i < pairs; i++) {
    const t = i / pairs, y = 500 - t * 486;
    const env = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.7;
    for (const sd of [-1, 1]) {
      const a = -Math.PI / 2 + sd * (angle - t * 0.5 + (r() - 0.5) * 0.12);
      leaf(g, 256 + curve * 2 * t * (1 - t), y, a, len * env * (0.9 + r() * 0.15), wid, h + (r() - 0.5) * 12, s, l + (r() - 0.5) * 9 + t * 5, wid > 16);
    }
  }
}

function bigLeaf(g, r, heart) {
  const H = heart ? 90 : 76;
  const gr = g.createLinearGradient(40, 0, 470, 0);
  gr.addColorStop(0, hsl(H, 50, 27)); gr.addColorStop(0.49, hsl(H, 52, 36)); gr.addColorStop(0.51, hsl(H, 55, 25)); gr.addColorStop(1, hsl(H, 50, 33));
  g.fillStyle = gr; g.beginPath();
  if (heart) { g.moveTo(256, 400); g.bezierCurveTo(200, 500, 30, 470, 34, 320); g.bezierCurveTo(40, 190, 190, 100, 256, 12); g.bezierCurveTo(322, 100, 472, 190, 478, 320); g.bezierCurveTo(482, 470, 312, 500, 256, 400); }
  else { g.moveTo(256, 500); g.bezierCurveTo(110, 420, 100, 120, 256, 10); g.bezierCurveTo(412, 120, 402, 420, 256, 500); }
  g.fill();
  g.save(); g.clip();
  g.strokeStyle = hsl(H - 8, 46, 48, 0.55);
  for (let i = 0; i < 13; i++) {
    const y = 470 - i * 38; g.lineWidth = heart ? 4 : 2.5;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + sd * 120, y - 26, 256 + sd * 240, y - (heart ? 90 : 60)); g.stroke(); }
  }
  g.lineWidth = 9; g.strokeStyle = hsl(H - 12, 45, 52); g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 16); g.stroke();
  g.restore();
  if (!heart) { // wind-torn edges
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5;
    for (let i = 0; i < 11; i++) { const sd = r() < 0.5 ? -1 : 1, y = 90 + r() * 360; g.beginPath(); g.moveTo(256 + sd * (30 + r() * 50), y); g.lineTo(256 + sd * 190, y - 45); g.lineTo(256 + sd * 190, y - 26); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  g.strokeStyle = hsl(H - 6, 42, 38); g.lineWidth = 12; g.beginPath(); g.moveTo(256, heart ? 390 : 480); g.lineTo(256, 512); g.stroke();
}

function blades(g, r, n, h, s, l, wid, lean = 150) {
  for (let i = 0; i < n; i++) {
    const t = i / n, x = 256 + (r() - 0.5) * 130, k = (r() - 0.5) * 2, top = 20 + r() * 220 + Math.abs(k) * 90;
    const w = wid * (0.6 + r() * 0.7), ex = x + k * lean;
    const gr = g.createLinearGradient(0, 512, 0, top);
    gr.addColorStop(0, hsl(h, s, l * 0.45)); gr.addColorStop(1, hsl(h - 14 * r(), s, l * (0.85 + t * 0.4)));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 512); g.quadraticCurveTo(x - w * 0.8 + k * 20, (512 + top) / 2, ex, top); g.quadraticCurveTo(x + w * 1.2 + k * 20, (512 + top) / 2, x + w, 512); g.fill();
  }
}

export function makeAtlas(maxAniso = 8) {
  const S = TILE * COLS, data = new Uint8Array(S * S * 4), r = rng(77);
  const cv = document.createElement('canvas'); cv.width = cv.height = TILE;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const paint = {
    [T.BARK]: () => bark(g, r, hsl(30, 20, 26), hsl(25, 25, 11), hsl(36, 18, 44), true),
    [T.PALE]: () => bark(g, r, hsl(38, 14, 50), hsl(30, 16, 28), hsl(44, 14, 68), false),
    [T.LEAF_A]: () => cluster(g, r, { n: 250, len: 74, wid: 26, h: 82, s: 42, l: 34 }),
    [T.LEAF_B]: () => cluster(g, r, { n: 420, len: 48, wid: 20, h: 75, s: 43, l: 37 }),
    [T.LEAF_C]: () => cluster(g, r, { n: 160, len: 104, wid: 31, h: 88, s: 40, l: 31 }),
    [T.PALM]: () => frond(g, r, { pairs: 52, len: 250, wid: 12, h: 74, s: 42, l: 35, angle: 1.05 }),
    [T.BAMBOO]: () => { for (let k = 0; k < 5; k++) { const a = -1.57 + (k - 2) * 0.55; g.strokeStyle = hsl(68, 35, 34); g.lineWidth = 4; g.beginPath(); g.moveTo(256, 506); g.lineTo(256 + Math.cos(a) * 330, 506 + Math.sin(a) * 400); g.stroke(); for (let i = 0; i < 34; i++) { const t = 0.2 + 0.8 * (i / 34); leaf(g, 256 + Math.cos(a) * 330 * t, 506 + Math.sin(a) * 400 * t, a + (r() - 0.5) * 2.3, 84 + r() * 44, 13, 76 + r() * 18, 50, 28 + r() * 16, false); } } },
    [T.FERN]: () => frond(g, r, { pairs: 30, len: 190, wid: 25, h: 84, s: 44, l: 32, angle: 1.25 }),
    [T.TARO]: () => bigLeaf(g, r, true),
    [T.BANANA]: () => bigLeaf(g, r, false),
    [T.MOSS]: () => { for (let i = 0; i < 90; i++) { const x = 40 + r() * 432, L = 120 + r() * 380 * Math.sin((x / 512) * 3.14); g.strokeStyle = hsl(70 + r() * 26, 38, 20 + r() * 22); g.lineWidth = 3 + r() * 7; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 30, L * 0.4, x + (r() - 0.5) * 50, L * 0.7, x + (r() - 0.5) * 30, L); g.stroke(); } g.fillStyle = hsl(80, 40, 24); g.fillRect(20, 0, 472, 26); },
    [T.GRASS]: () => blades(g, r, 70, 78, 50, 36, 8),
    [T.REED]: () => { blades(g, r, 40, 72, 42, 38, 8, 90); for (let i = 0; i < 7; i++) { const x = 190 + r() * 132, y = 20 + r() * 90; g.strokeStyle = hsl(50, 35, 38); g.lineWidth = 4; g.beginPath(); g.moveTo(256, 512); g.lineTo(x, y + 60); g.stroke(); g.fillStyle = hsl(34, 42, 62); g.beginPath(); g.ellipse(x, y + 30, 9, 44, (r() - 0.5) * 0.5, 0, 7); g.fill(); } },
    [T.FLOWER]: () => { blades(g, r, 26, 84, 46, 32, 6, 110); for (let i = 0; i < 17; i++) { const x = 90 + r() * 332, y = 30 + r() * 210; g.strokeStyle = hsl(84, 40, 28); g.lineWidth = 3; g.beginPath(); g.moveTo(256, 512); g.quadraticCurveTo(256 + (x - 256) * 0.4, 300, x, y); g.stroke(); for (let p = 0; p < 6; p++) leaf(g, x, y, p * 1.047 + r() * 0.2, 27, 17, 48, 30, 90, false); g.fillStyle = hsl(46, 90, 55); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } },
    [T.SHRUB]: () => cluster(g, r, { n: 105, len: 118, wid: 46, h: 88, s: 40, l: 30, spread: 185 }),
    [T.CULM]: () => { const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, hsl(70, 42, 24)); gr.addColorStop(0.45, hsl(66, 46, 46)); gr.addColorStop(1, hsl(74, 42, 26)); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) { const y = 64 + i * 128; g.fillStyle = hsl(54, 32, 64, 0.8); g.fillRect(0, y - 6, 512, 6); g.fillStyle = hsl(50, 30, 16, 0.8); g.fillRect(0, y, 512, 7); } },
  };
  for (let t = 0; t < COLS * COLS; t++) {
    g.clearRect(0, 0, TILE, TILE); g.save(); paint[t]?.(); g.restore();
    const px = g.getImageData(0, 0, TILE, TILE).data;
    // Flood transparent texels with the tile's mean colour so mipmaps do not darken the edges.
    let R = 0, G = 0, B = 0, n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { R += px[i]; G += px[i + 1]; B += px[i + 2]; n++; }
    R /= n || 1; G /= n || 1; B /= n || 1;
    const ox = (t % COLS) * TILE, oy = ((t / COLS) | 0) * TILE;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const i = (y * TILE + x) * 4, o = ((S - 1 - oy - y) * S + ox + x) * 4, a = px[i + 3] / 255;
      data[o] = lerp(R, px[i], a); data[o + 1] = lerp(G, px[i + 1], a); data[o + 2] = lerp(B, px[i + 2], a); data[o + 3] = px[i + 3];
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = maxAniso; tex.needsUpdate = true;
  return tex;
}
