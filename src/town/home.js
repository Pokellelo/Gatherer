// The hunter's own plot: an open-fronted house to sleep and dress in, the warehouse, a shelter for the pets and the garden beds.
import { HOME } from '../world/layout.js';
import { Kit, K, V } from './kit.js';
import { Place } from './place.js';
import { build, gable, window as pane, pot, curve, rail, jar, basketOf, lantern, garland } from './buildings.js';
import { clamp01, lerp } from '../core/math.js';

const { WOOD, TILE, PLASTER, CLOTH, GOLD, STONE, THATCH } = K, DARK = 0x4a2d1a, TEAK = 0x8a5630, PALE = 0xb98a58, BAMBOO = 0xb59a5c, LEAF = 0xd9a032, TEAL = 0x2f6f6a, S = Math.sin, C = Math.cos, PI = Math.PI;

/** What hangs in the house to change into: a turned wooden bust on a stand, dressed in two colours. */
function stand(k, x, y, z, rot, coat, trim, hat) {
  k.at(x, y, z, rot, () => {
    k.lathe(0, 0, 0, [[0.26, 0], [0.26, 0.05], [0.05, 0.1], [0.04, 0.9]], DARK, WOOD, 12); k.lathe(0, 0.72, 0, [[0.3, 0], [0.25, 0.1], [0.19, 0.3], [0.235, 0.52], [0.2, 0.66], [0.08, 0.74], [0.07, 0.84], [0, 0.86]], coat, CLOTH, 14); k.lathe(0, 0.98, 0, [[0.215, 0], [0.225, 0.05], [0.215, 0.11]], trim, CLOTH, 14); k.lathe(0, 1.4, 0, [[0.13, 0], [0.15, 0.07], [0.11, 0.1]], trim, CLOTH, 12);
    for (const s of [1, -1]) k.tube([V(s * 0.17, 1.36, 0), V(s * 0.31, 1.24, 0.02), V(s * 0.36, 0.98, 0.07)], [0.075, 0.08, 0.07], coat, CLOTH, 8); k.sheet((u, v) => V((u - 0.5) * 0.17 + 0.05, 1.0 - v * 0.46, 0.235 + 0.05 * v), 2, 5, trim, CLOTH, { sway: (p) => 0.02 * clamp01(1 - p.y) });
    if (hat === 'cone') k.lathe(0, 1.58, 0, [[0.34, 0], [0.16, 0.13], [0, 0.24]], 0xc9a85c, THATCH, 14); else if (hat === 'hood') k.lathe(0, 1.5, 0, [[0.17, 0], [0.19, 0.12], [0.13, 0.27], [0, 0.34]], coat, CLOTH, 12); else k.lathe(0, 1.52, 0, [[0.1, 0], [0.12, 0.1], [0.08, 0.22], [0, 0.25]], PALE, WOOD, 12);
  });
}

/** The hatchery beside the shelter. nests: x, height of the bowl, z of each, in its own frame. */
export const HATCHERY = { x: 3.7, z: 11.6, rot: PI, w: 5.4, d: 2.7, nests: [-1.8, -0.6, 0.6, 1.8].map((x) => [x, 0.74, -0.45]) };
function hatchery(k, b) {
  const w = b.w / 2, d = b.d / 2, H = 2.35, CLAY = 0xa8643c, zb = -0.45;
  for (const x of [-w + 0.15, w - 0.15]) for (const z of [-d + 0.15, d - 0.15]) k.pole(V(x, -0.5, z), V(x, H, z), 0.11, 0.095, DARK, WOOD, 8); for (const z of [-d + 0.15, d - 0.15]) k.beam(V(-w, H, z), V(w, H, z), 0.13, 0.15, DARK);
  for (let i = 0; i < 9; i++) k.box(0, 0.1 + i * 0.21, -d + 0.15, b.w - 0.3, 0.19, 0.05, i % 2 ? TEAK : PALE); for (const s of [1, -1]) for (let i = 0; i < 5; i++) k.box(s * (w - 0.15), 0.1 + i * 0.21, -0.35, 0.05, 0.19, 1.65, i % 2 ? PALE : TEAK);
  gable(k, { W: d + 0.75, L: w + 0.55, y: H, H: 1.45, hex: 0x8f7a48, kind: THATCH, finial: 'kalae', inset: 0.5, turn: true });
  // the bench, with embers glowing in an oven mouth below every nest
  k.box(0, 0, zb, b.w - 0.75, 0.62, 1.05, CLAY, PLASTER); k.box(0, 0.6, zb, b.w - 0.65, 0.07, 1.15, 0xbd7a4c, PLASTER);
  for (const [x, y] of b.nests) {
    k.sheet((u, v) => { const a = (u - 0.5) * PI, r = 0.25 * v; return V(x + S(a) * r, 0.09 + C(a) * r * 1.35, zb + 0.535); }, 12, 3, 0x1d1410, PLASTER); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * PI; k.ball(x + S(a) * 0.29, 0.1 + C(a) * 0.38, zb + 0.53, 0.06, i % 2 ? 0x8b857a : 0x77736a, STONE, 6); } for (let i = 0; i < 5; i++) k.ball(x - 0.14 + i * 0.07, 0.11 + 0.015 * S(i * 4), zb + 0.55, 0.045, 0xff5a14, K.LAMP, 6, 0.7);
    k.lathe(x, y - 0.08, zb, [[0.3, 0], [0.42, 0.07], [0.45, 0.17], [0.4, 0.2], [0.33, 0.13], [0.2, 0.06], [0, 0.04]], 0xc9a850, THATCH, 18); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.4 + 0.04 * S(i * 7), e = a + 0.9; k.tube([V(x + S(a) * r, y + 0.07 + 0.04 * C(i * 3), zb + C(a) * r), V(x + S((a + e) / 2) * (r + 0.05), y + 0.12 + 0.03 * S(i * 5), zb + C((a + e) / 2) * (r + 0.05)), V(x + S(e) * (r + 0.02), y + 0.05, zb + C(e) * (r + 0.02))], 0.011, i % 3 ? 0xd8b65c : 0xa9853a, THATCH, 4, false); }
  }
  k.lamps.push({ p: k.world(0, 0.5, 0.5), hex: 0xff7a22, s: 0.9 }); lantern(k, 0, H - 0.5, d - 0.2, 0xffc24a, 1);
  basketOf(k, w - 0.45, 0, d - 0.45, 0.28, [0xe2c894, 0xc9a850], 9); k.sheet((u, v) => { const a = u * 2 * PI, r = Math.max(v, 0.02) * 1.0 * (1 + 0.12 * S(a * 5)); return V(S(a) * r * 1.9, 0.07 * (1 - v ** 2) + 0.015, 0.75 + C(a) * r * 0.6); }, 18, 4, 0xc9a850, THATCH, { uv: (u, v, p) => [p.x + p.z, p.z * 2] });
}

/** The house: x is its width, +z the open front with a porch. */
function cabin(k, b) {
  const w = b.w / 2, d = b.d / 2, F = 0.44, H = 2.7, zf = 1.1, WALL = 0xb07a48;
  k.box(0, -0.5, 0, b.w, 0.5 + F - 0.1, b.d, 0x8b857a, STONE); for (let x = -w; x < w - 0.01; x += 0.4) k.box(x + 0.2, F - 0.1, 0, 0.385, 0.1, b.d + 0.14, PALE); k.box(-0.6, 0, d + 0.34, 2.2, 0.22, 0.6, 0x9a948a, STONE);
  const q = (a, c, e, f) => k.quad(a, c, e, f, WALL, WOOD, null, 0.12), H1 = F + H; // back and sides
  q(V(w - 0.1, F, -d + 0.1), V(-w + 0.1, F, -d + 0.1), V(-w + 0.1, H1, -d + 0.1), V(w - 0.1, H1, -d + 0.1)); for (const s of [1, -1]) { q(V(s * (w - 0.1), F, zf), V(s * (w - 0.1), F, -d + 0.1), V(s * (w - 0.1), H1, -d + 0.1), V(s * (w - 0.1), H1, zf)); for (const z of [-d + 0.1, -1.4, zf]) k.beam(V(s * (w - 0.1), F, z), V(s * (w - 0.1), H1, z), 0.16, 0.16, DARK); pane(k, s * (w - 0.04), F + 0.85, -2.6, s * PI / 2, { w: 0.9, h: 1, shut: TEAL }); pane(k, s * (w - 0.04), F + 0.85, -0.3, s * PI / 2, { w: 0.9, h: 1, shut: TEAL }); }
  for (const [x, y, z, g] of [[0, F + 0.95, -d + 0.2, 1.3]]) { k.box(x, y, z, g, 1, 0.05, 0xcfe4dc, PLASTER); for (const o of [-g / 2, 0, g / 2]) k.box(x + o, y, z + 0.03, 0.06, 1, 0.06, DARK); for (const o of [0, 0.5, 1]) k.box(x, y + o - 0.03, z + 0.03, g + 0.08, 0.06, 0.06, DARK); }
  // folding shutters pushed aside, so that the room stands open to the porch
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) k.box(s * (w - 0.45 - i * 0.3), F, zf + (i % 2 ? 0.08 : -0.08), 0.31, 2.25, 0.05, i % 2 ? 0x8f5a30 : TEAL, WOOD, s * (i % 2 ? 0.5 : -0.5)); k.beam(V(-w, H1 - 0.3, zf), V(w, H1 - 0.3, zf), 0.16, 0.2, DARK);
  for (const x of [-w + 0.15, -1.9, 1.1, w - 0.15]) { k.pole(V(x, F, d - 0.15), V(x, H1, d - 0.15), 0.115, 0.1, DARK, WOOD, 9); k.beam(V(x, H1 - 0.5, d - 0.15), V(x + (x > 0 ? -0.45 : 0.45), H1, d - 0.15), 0.08, 0.1, DARK); } k.beam(V(-w, H1, d - 0.15), V(w, H1, d - 0.15), 0.15, 0.2, DARK); rail(k, V(1.1, 0, d - 0.15), V(w - 0.15, 0, d - 0.15), F, TEAK); rail(k, V(w - 0.15, 0, zf), V(w - 0.15, 0, d - 0.15), F, TEAK); rail(k, V(-w + 0.15, 0, zf), V(-w + 0.15, 0, d - 0.15), F, TEAK);
  gable(k, { W: d + 1.0, L: w + 0.8, y: H1 - 0.1, H: 3.3, hex: 0xa8522c, band: 0x2f5f5c, finial: 'kalae', wall: [WALL, WOOD], inset: 0.9, turn: true });
  // bed with a turned-back blanket and the net tied up at its corners
  k.at(-3.15, F, -2.55, 0, () => {
    k.box(0, 0.12, 0, 1.75, 0.14, 2.35, TEAK); for (const x of [-0.82, 0.82]) for (const z of [-1.12, 1.12]) { k.pole(V(x, 0, z), V(x, 2.05, z), 0.045, 0.035, DARK, WOOD, 7); k.tube([V(x, 2, z), V(x * 0.96, 1.5, z * 0.96), V(x * 0.99, 1.0, z * 0.99), V(x, 0.5, z)], [0.1, 0.12, 0.045, 0.1], 0xf2ead6, CLOTH, 7); } for (const [a, c] of [[[-0.82, -1.12], [0.82, -1.12]], [[0.82, -1.12], [0.82, 1.12]], [[0.82, 1.12], [-0.82, 1.12]], [[-0.82, 1.12], [-0.82, -1.12]]]) { k.beam(V(a[0], 2.03, a[1]), V(c[0], 2.03, c[1]), 0.045, 0.045, DARK); const A = V(a[0], 2.02, a[1]), B = V(c[0], 2.02, c[1]); k.sheet((u, v) => A.clone().lerp(B, u).add(V(0, -v * (0.16 + 0.3 * Math.abs(2 * u - 1) ** 2), 0)), 10, 2, 0xf2ead6, CLOTH); }
    k.sheet((u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return V(x * 0.8, 0.27 + 0.2 * (1 - Math.abs(x) ** 7) * (1 - Math.abs(z) ** 9), z * 1.1); }, 12, 12, 0xefe4cf, CLOTH); k.sheet((u, v) => { const x = u * 2 - 1; return V(x * 0.84, 0.29 + 0.22 * (1 - Math.abs(x) ** 7) + 0.012 * S(v * 23 + x * 4), lerp(-0.2, 1.14, v)); }, 12, 12, (u, v) => (v < 0.13 ? 0xf0e6d0 : Math.abs(v - 0.3) < 0.05 || v > 0.9 ? LEAF : 0x2c5f74), CLOTH); k.sheet((u, v) => { const a = v * 2 * PI; return V((u - 0.5) * 1.05, 0.56 + 0.1 * S(a) * (1 - Math.abs(2 * u - 1) ** 6), -0.78 + 0.22 * C(a) * (1 - 0.4 * Math.abs(2 * u - 1) ** 6)); }, 8, 12, 0xfbf3e0, CLOTH);
  });
  // what to wear: two dressed stands, a mirror and the clothes chest
  stand(k, 2.35, F, -3.1, 0.12, 0x2f6f6a, 0xb8322a, 'wood'); stand(k, 3.2, F, -3.2, -0.1, 0x4f6b2c, 0x9fb04a, 'hood'); stand(k, 4.05, F, -3.05, -0.3, 0x3a5f86, 0x7fd0c8, 'cone');
  k.box(3.2, F, -2.35, 1.35, 0.46, 0.6, 0x7a3f22); k.box(3.2, F + 0.46, -2.35, 1.42, 0.1, 0.66, DARK); for (const x of [2.7, 3.7]) k.box(x, F, -2.35, 0.09, 0.5, 0.64, LEAF, GOLD); k.lathe(3.2, F + 0.3, -2.02, [[0.07, 0], [0.09, 0.05], [0, 0.11]], LEAF, GOLD, 8); k.box(w - 0.28, F + 0.25, -1.5, 0.06, 1.55, 0.62, DARK); k.box(w - 0.32, F + 0.31, -1.5, 0.03, 1.43, 0.5, 0xbfe0e6, PLASTER); k.beam(V(1.75, F + 1.95, -d + 0.24), V(4.5, F + 1.95, -d + 0.24), 0.05, 0.05, DARK);
  // shelf of finds under the window, a rug, and a low table on the porch
  k.box(0, F, -3.55, 2.2, 0.72, 0.5, TEAK); k.box(0, F + 0.72, -3.55, 2.32, 0.06, 0.58, DARK); for (const x of [-0.72, 0, 0.72]) k.box(x, F + 0.1, -3.29, 0.64, 0.5, 0.03, 0x9a6336); jar(k, -0.8, F + 0.78, -3.5, 0.15, 0x3f6f78); jar(k, -0.45, F + 0.78, -3.58, 0.12); k.lathe(0.35, F + 0.78, -3.5, [[0.06, 0], [0.13, 0.04], [0.15, 0.12], [0.13, 0.12], [0, 0.06]], LEAF, GOLD, 12); for (let i = 0; i < 4; i++) k.box(0.78 + i * 0.075, F + 0.78, -3.55, 0.06, 0.24 - (i % 2) * 0.04, 0.2, [0x8e2f24, 0x2f5f6a, 0xa87a2c, 0x4f6b3c][i], CLOTH);
  k.sheet((u, v) => V(S(u * 2 * PI) * v * 1.35, F + 0.02, -0.9 + C(u * 2 * PI) * v * 0.95), 28, 7, (u, v) => (v > 0.86 ? 0xf0e0b8 : v > 0.66 ? 0xa8322a : v > 0.5 ? LEAF : v > 0.22 ? 0x2c5f74 : 0xa8322a), CLOTH, { uv: (u, v, p) => [p.x, p.z] });
  k.box(2.9, F + 0.26, 2.5, 1.3, 0.06, 0.8, TEAK); for (const x of [2.35, 3.45]) for (const z of [2.2, 2.8]) k.box(x, F, z, 0.07, 0.28, 0.07, DARK); k.lathe(2.75, F + 0.32, 2.45, [[0.07, 0], [0.11, 0.06], [0.1, 0.13], [0.03, 0.17], [0, 0.17]], 0x3f6f78, STONE, 10); for (const x of [3.1, 3.25]) k.lathe(x, F + 0.32, 2.6, [[0.025, 0], [0.045, 0.06], [0.035, 0.06], [0, 0.02]], 0xe6dfd0, PLASTER, 8); for (const [x, z, c] of [[2.1, 2.5, 0xa8322a], [3.75, 2.5, 0x2f4f86]]) k.sheet((u, v) => { const a = u * 2 * PI; return V(x + S(a) * 0.27 * Math.min(1, v * 2.4) * (v > 0.8 ? 1 - (v - 0.8) * 1.5 : 1), F + [0, 0.01, 0.1, 0.17][Math.min(3, Math.floor(v * 3.99))], z + C(a) * 0.27 * (v < 0.45 ? 1 : 1 - (v - 0.45) * 1.6)); }, 14, 4, c, CLOTH);
  for (const [x, c] of [[-3.3, 0xffc24a], [-0.4, 0xff7a34], [2.9, 0xffc24a]]) lantern(k, x, H1 - 0.78, d - 0.2, c, 1.15); lantern(k, 0.2, H1 - 0.75, -1.2, 0xffe0a0, 1.5); pot(k, -w + 0.55, F, d - 0.55, 0xe0486a); pot(k, -w + 1.05, F, d - 0.5, 0xf0b030); pot(k, 0.55, F, d - 0.5, 0xf2e6e0); jar(k, w + 0.5, 0, 2.4, 0.46); jar(k, w + 0.55, 0, 1.35, 0.34, 0x4f4a42); for (let i = 0; i < 6; i++) k.tube([V(w + 0.3, 0.14 + Math.floor(i / 3) * 0.24, -0.6 - (i % 3) * 0.27 - (i > 2 ? 0.1 : 0)), V(w + 1.05, 0.14 + Math.floor(i / 3) * 0.24, -0.6 - (i % 3) * 0.27 - (i > 2 ? 0.1 : 0))], 0.125, 0x7a5232, WOOD, 7);
  // a hammock across the left of the porch
  k.sheet((u, v) => { const t = u * 2 - 1, r = 0.42 * (1 - Math.abs(t) ** 5) + 0.03, a = (v - 0.5) * 2.5; return V(-3.25 + t * 1.25, F + 0.62 + 0.72 * t * t + 0.34 * (1 - C(a)) * (1 - t ** 4), 2.55 + S(a) * r); }, 18, 8, (u, v) => (Math.floor(v * 8) % 3 === 1 ? 0xd9a032 : Math.floor(v * 8) % 3 === 2 ? 0xf0e6d0 : 0xb8452f), CLOTH, { sway: (p) => 0.02 * clamp01(1.6 - p.y) });
}

export class Home extends Place {
  constructor(data, mat) {
    super(data, HOME, 62); const k = new Kit(77); k.m.setPosition(HOME.x, HOME.y, HOME.z);
    for (const b of HOME.buildings) { k.at(b.x, 0, b.z, b.rot, () => (b.k === 'cabin' ? cabin(k, b) : build(k, b))); this.shape(b); }
    k.at(HATCHERY.x, 0, HATCHERY.z, HATCHERY.rot, () => hatchery(k, HATCHERY)); this.warm(HATCHERY); this.yard(k); this.group.add(k.mesh(mat)); this.lamps = k.lamps;
  }
  warm(b) {
    const w = b.w / 2, d = b.d / 2, wall = (...a) => this.boxes.push(this.rect(b, ...a)); for (const x of [-w + 0.15, w - 0.15]) for (const z of [-d + 0.15, d - 0.15]) this.post(b, x, z, 0.13, 2.4);
    wall(0, -0.45, w - 0.35, 0.55, -1, 1.3); wall(0, -d + 0.15, w - 0.15, 0.06, -1, 2); for (const s of [1, -1]) wall(s * (w - 0.15), -0.35, 0.06, 0.82, -1, 1.2); this.post(b, w - 0.45, d - 0.45, 0.28, 0.4); this.roofs.push(this.rect(b, 0, 0, w + 0.4, d + 0.6, 2.45, 3.5));
  }
  shape(b) {
    if (b.k !== 'cabin') { super.shape(b); if (b.k === 'stable') this.spots.pens = this.rect(b, 0, b.d / 2 + 1.1, 0, 0, 0, 1.9); return; }
    const w = b.w / 2, d = b.d / 2, wall = (...a) => this.boxes.push(this.rect(b, ...a)), F = 0.44, zf = 1.1;
    this.floors.push(this.rect(b, 0, 0, w, d, 0, F, { edge: 0.25 }), this.rect(b, -0.6, d + 0.34, 1.1, 0.32, 0, 0.22, { edge: 0.15 }));
    wall(0, -d + 0.05, w, 0.12, -1, 3.2); for (const s of [1, -1]) { wall(s * (w - 0.08), (zf - d) / 2, 0.1, (zf + d) / 2, -1, 3.2); wall(s * (w - 0.85), zf, 0.72, 0.16, -1, 3); wall(s * (w - 0.15), (zf + d) / 2, 0.06, (d - zf) / 2, -1, 1.35); } for (const x of [-w + 0.15, -1.9, 1.1, w - 0.15]) this.post(b, x, d - 0.15, 0.13, 3); wall((w + 0.95) / 2, d - 0.15, (w - 1.25) / 2, 0.06, -1, 1.35);
    wall(-3.15, -2.55, 0.9, 1.2, -1, 1); wall(3.2, -2.75, 1.45, 0.75, -1, 1.9); wall(0, -3.55, 1.15, 0.3, -1, 1.25); wall(2.9, 2.5, 0.65, 0.4, -1, 0.75); this.post(b, w + 0.5, 2.4, 0.46, 0.9); this.post(b, w + 0.55, 1.35, 0.34, 0.7); wall(w + 0.7, -0.9, 0.45, 0.5, -1, 0.6);
    this.roofs.push(this.rect(b, 0, 0, w + 0.6, d + 0.9, 3.05, 4.9)); this.spots.rest = this.rect(b, -1.75, -2.2, 0, 0, F, F + 1.5); this.spots.gear = this.rect(b, 3.1, -1.35, 0, 0, F, F + 1.5);
  }
  yard(k) {
    const { w, d, gate: [gx, gw] } = HOME, pole = (x, z, h = 3.4) => { k.pole(V(x, -0.3, z), V(x, h, z), 0.08, 0.055, DARK, WOOD, 7); this.solid(x, z, 0.1, 3); return V(x, h - 0.08, z); };
    this.fence(k, [[gx + gw, -d], [w, -d], [w, d], [-w, d], [-w, -d], [gx - gw, -d]]);
    // gate with a small roof and a board
    for (const s of [1, -1]) { k.pole(V(gx + s * gw, -0.4, -d), V(gx + s * gw, 2.75, -d), 0.14, 0.12, DARK, WOOD, 9); this.solid(gx + s * gw, -d, 0.16, 3); lantern(k, gx + s * (gw - 0.3), 1.95, -d, s > 0 ? 0xffb23e : 0xff7a34, 1); } k.beam(V(gx - gw - 0.5, 2.62, -d), V(gx + gw + 0.5, 2.62, -d), 0.16, 0.2, DARK); k.beam(V(gx - gw - 0.3, 2.28, -d), V(gx + gw + 0.3, 2.28, -d), 0.1, 0.12, TEAK);
    for (const s of [1, -1]) k.sheet((u, v) => V(gx + (u * 2 - 1) * (gw + 0.7), 2.72 + 0.62 * (1 - v) ** 1.5, -d + s * v * 0.72), 4, 6, 0x9a4a24, TILE, { uv: (u, v) => [u * 4, v] }); k.box(gx, 1.72, -d, 1.3, 0.46, 0.07, 0x3c2416); k.ball(gx - 0.35, 1.95, -d - 0.05, 0.1, 0x7fae3c, CLOTH, 8); for (const x of [-0.05, 0.15, 0.35]) k.box(gx + x, 1.85, -d - 0.04, 0.12, 0.2, 0.02, LEAF, GOLD); for (const s of [-0.55, 0.55]) k.pole(V(gx + s, 2.2, -d), V(gx + s, 2.3, -d), 0.02, 0.02, LEAF, GOLD, 5);
    // garden: three raised beds, a water jar with its ladle, and somebody to mind the birds
    for (const z of [...new Set(HOME.beds.map((q) => q[1]))]) { const x = 10.6, W = 4.6, D = 0.62; for (const s of [1, -1]) { k.beam(V(x - W, 0.14, z + s * D), V(x + W, 0.14, z + s * D), 0.1, 0.32, TEAK); k.beam(V(x + s * W, 0.14, z - D), V(x + s * W, 0.14, z + D), 0.1, 0.32, TEAK); } k.sheet((u, v) => V(x + (u * 2 - 1) * (W - 0.03), 0.22 + 0.035 * S(u * 50) * S(v * PI), z + (1 - v * 2) * (D - 0.03)), 40, 5, 0x4a2f1b, PLASTER); this.boxes.push(this.rect({ x, z, rot: 0 }, 0, 0, W + 0.05, D + 0.05, -1, 0.3)); }
    jar(k, 4.9, 0, -8.4, 0.5); k.lathe(4.9, 0.72, -8.4, [[0.3, 0], [0, 0.001]], 0x2f5f6a, PLASTER, 12); k.pole(V(4.7, 0.72, -8.3), V(5.3, 1.05, -8.1), 0.018, 0.015, PALE, WOOD, 5); this.solid(4.9, -8.4, 0.5, 0.9); this.spots.water = { x: HOME.x + 4.9, z: HOME.z - 8.4, y0: HOME.y, y1: HOME.y + 1.4 }; basketOf(k, 4.7, 0, -6.9, 0.34, [0x7fa84a, 0xe0a030]); this.solid(4.7, -6.9, 0.34, 0.5);
    k.at(16.6, 0, -6, -1.2, () => { k.pole(V(0, -0.2, 0), V(0, 1.75, 0), 0.05, 0.045, BAMBOO); k.pole(V(-0.75, 1.3, 0), V(0.75, 1.3, 0), 0.035, 0.03, BAMBOO); k.lathe(0, 0.75, 0, [[0.28, 0], [0.2, 0.3], [0.22, 0.58], [0.06, 0.66]], 0x9a3a2a, CLOTH, 10); for (const s of [1, -1]) k.sheet((u, v) => V(s * lerp(0.15, 0.72, v), 1.36 - u * (0.24 + v * 0.12), 0.03 * S(v * 9)), 3, 5, 0x9a3a2a, CLOTH, { sway: (p) => 0.05 * clamp01(Math.abs(p.x)) }); k.ball(0, 1.68, 0, 0.16, 0xd9c08a, CLOTH, 9); k.lathe(0, 1.76, 0, [[0.4, 0], [0.18, 0.13], [0, 0.27]], 0xb8944c, THATCH, 14); k.box(0, 1.66, 0.155, 0.2, 0.02, 0.01, 0x3a2414); }); this.solid(16.6, -6, 0.2, 1.8);
    // lights over the path, washing in the wind, a bench under the tree
    for (const [x, z, s, c] of [[16.1, -11.2, -1, 0xffb23e], [5.9, -0.7, 1, 0xff8a2a]]) { k.pole(V(x, -0.3, z), V(x, 2.25, z), 0.06, 0.05, DARK, WOOD, 7); k.beam(V(x, 2.15, z), V(x + s * 0.5, 2.15, z), 0.05, 0.06, DARK); lantern(k, x + s * 0.45, 1.66, z, c, 1); this.solid(x, z, 0.09, 2.2); } // by the beds
    const L = [pole(-1.3, -10.5), pole(4.4, -4.6), pole(-2, 1.2), pole(5.2, 4.8)]; garland(k, V(gx - gw, 2.6, -d), L[0], 3, 0.25, 1); garland(k, L[0], L[1], 5, 0.5, 2); garland(k, L[1], L[2], 5, 0.5, 4); garland(k, L[2], L[3], 5, 0.5, 0);
    const A = V(-15.4, 1.9, 10.6), B = V(-8.2, 1.9, 13); for (const p of [A, B]) { k.pole(V(p.x, -0.3, p.z), V(p.x, 2, p.z), 0.05, 0.045, BAMBOO); this.solid(p.x, p.z, 0.07, 2); } k.tube(curve([A, A.clone().lerp(B, 0.5).add(V(0, -0.14, 0)), B], 8), 0.012, 0xe6dfd0, CLOTH, 4, false); [[0.2, 0.55, 0.9, 0x2f6f6a], [0.42, 0.7, 0.75, 0xf0e6d0], [0.64, 0.5, 1, 0xb8322a], [0.82, 0.4, 0.6, 0xe0b04a]].forEach(([t, W, h, c]) => { const o = A.clone().lerp(B, t), dir = B.clone().sub(A).normalize(); k.sheet((u, v) => o.clone().addScaledVector(dir, (u - 0.5) * W).add(V(0, -0.1 - v * h, 0.03 * S(u * 9))), 6, 6, c, CLOTH, { sway: (p) => 0.14 * clamp01(1.8 - p.y) }); });
    // the hearth: a ring of stones, a pot on a tripod, a log to sit on, a block to cut on and firewood
    const hx = -1.6, hz = 6.1, IRON = 0x3b3f44; for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; k.ball(hx + S(a) * 0.56, 0.07, hz + C(a) * 0.56, 0.15 + 0.03 * S(i * 5), [0x77736a, 0x8b857a, 0x6a665e][i % 3], STONE, 7, 0.75); } k.lathe(hx, 0, hz, [[0.46, 0.03], [0.3, 0.05], [0, 0.06]], 0x2a211b, PLASTER, 14); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2; k.pole(V(hx + S(a) * 0.44, 0.06, hz + C(a) * 0.44), V(hx - S(a) * 0.04, 0.2, hz - C(a) * 0.04), 0.05, 0.04, 0x3a2618, WOOD, 6); } k.ball(hx, 0.1, hz, 0.19, 0xff5a14, K.LAMP, 8, 0.5);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; k.pole(V(hx + S(a) * 0.74, -0.1, hz + C(a) * 0.74), V(hx - S(a) * 0.05, 1.5, hz - C(a) * 0.05), 0.035, 0.028, 0x5d4126, WOOD, 6); } k.ball(hx, 1.42, hz, 0.07, 0xcbb88a, CLOTH, 6); k.pole(V(hx, 0.9, hz), V(hx, 1.42, hz), 0.009, 0.009, IRON, STONE, 4); k.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return V(hx + 0.21 * C(a), 0.72 + 0.19 * S(a), hz); }), 0.01, IRON, STONE, 5, false);
    k.lathe(hx, 0.46, hz, [[0, 0], [0.14, 0.01], [0.22, 0.09], [0.225, 0.2], [0.2, 0.26], [0.23, 0.29], [0.19, 0.28], [0.18, 0.22], [0, 0.21]], IRON, STONE, 16, { hexes: [0x24272a, 0x24272a, IRON, IRON, 0x5a6066, IRON, IRON, 0xd9b468] });
    k.pole(V(hx - 1.5, 0.2, hz - 0.75), V(hx - 1.5, 0.2, hz + 0.75), 0.21, 0.2, 0x6b4a2c, WOOD, 9); k.lathe(hx + 1.25, 0, hz + 0.75, [[0.27, 0], [0.25, 0.1], [0.25, 0.42], [0, 0.42]], 0xa8784a, WOOD, 12); k.at(hx + 1.25, 0.425, hz + 0.75, 0.7, () => { k.box(0.02, 0, 0, 0.2, 0.012, 0.075, 0xb9c0c4, STONE); k.pole(V(0.11, 0.012, 0.01), V(0.24, 0.014, 0.01), 0.014, 0.013, DARK, WOOD, 5); }); for (let i = 0; i < 9; i++) k.pole(V(hx + 0.55 + 0.02 * (i % 2), 0.07 + 0.13 * Math.floor(i / 3), hz + 1.45 + (i % 3) * 0.15), V(hx + 1.35, 0.07 + 0.13 * Math.floor(i / 3), hz + 1.48 + (i % 3) * 0.15), 0.065, 0.06, 0x6b4a2c, WOOD, 6);
    jar(k, hx - 0.15, 0, hz + 1.55, 0.2, 0x3f6f78); basketOf(k, hx - 0.72, 0, hz + 1.4, 0.24, [0xe8c469, 0xd9c7a4, 0xf0a024]);
    this.solid(hx, hz, 0.62, 1.2); this.solid(hx + 1.25, hz + 0.75, 0.27, 0.45); this.solid(hx - 0.72, hz + 1.4, 0.25, 0.4); this.solid(hx - 0.15, hz + 1.55, 0.2, 0.4); for (const z of [-0.55, 0, 0.55]) this.solid(hx - 1.5, hz + z, 0.22, 0.42); this.boxes.push(this.rect({ x: hx + 0.95, z: hz + 1.63, rot: 0 }, 0, 0, 0.45, 0.24, -1, 0.46));
    k.lamps.push({ p: k.world(hx, 0.6, hz), hex: 0xff7a22, s: 1.1 }); this.hearth = { x: HOME.x + hx, y: HOME.y + 0.1, z: HOME.z + hz }; this.spots.cook = { x: HOME.x + hx, z: HOME.z + hz, y0: HOME.y, y1: HOME.y + 1.75 };
    k.at(-4.6, 0, 9.4, 2.7, () => { k.box(0, 0.4, 0, 1.9, 0.07, 0.42, TEAK); for (const s of [1, -1]) k.box(s * 0.75, 0, 0, 0.1, 0.4, 0.36, DARK); }); this.boxes.push(this.rect({ x: -4.6, z: 9.4, rot: 2.7 }, 0, 0, 0.95, 0.21, -1, 0.45));
  }
}
