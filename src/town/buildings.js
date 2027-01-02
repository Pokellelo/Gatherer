// The pieces of the village. Every builder works in its own frame: +z is the front, y = 0 the ground.
import { V, K } from './kit.js';
import { clamp01, lerp } from '../core/math.js';

const { WOOD, TILE, PLASTER, THATCH, CLOTH, GOLD, LAMP, STONE } = K;
const TEAK = 0x7a4a28, DARK = 0x4a2d1a, PALE = 0xa47a4b, BAMBOO = 0xb59a5c, LEAF = 0xd9a032, WHITE = 0xe6dfd0, RED = 0x8e2418;
const S = (v) => Math.sin(v), C = (v) => Math.cos(v), PI = Math.PI;

/** Height of a sweeping gable above its eaves; v: 0 ridge .. 1 eave. */
const sweep = (H, v) => H * (0.42 * (1 - v) + 0.58 * (1 - v) ** 2);
export const curve = (pts, n = 9) => { const out = []; for (let i = 0; i <= n; i++) { const t = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)], q = V(); for (const a of ['x', 'y', 'z']) q[a] = 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f * f + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * f ** 3); out.push(q); } return out; };
const taper = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, (i / n) ** 1.3));

/** Curved gable roof. W, L: half width and half length with overhang, y: eave height, H: rise. */
export function gable(k, o) { if (o.turn) k.at(0, 0, 0, PI / 2, () => ridge(k, o)); else ridge(k, o); } // turn: ridge runs across instead
function ridge(k, { W, L, y, H, z = 0, lift = 0.25, hex, kind = TILE, band = null, trim = DARK, trimKind = WOOD, finial = null, wall = null, inset = 0.7 }) {
  for (const s of [1, -1]) {
    const P = (o) => (u, v) => V(s * W * v, y + o + sweep(H, v) + lift * Math.abs(2 * u - 1) ** 3 * (1 - v * 0.6), z + (u * 2 - 1) * L), len = Math.hypot(W, H);
    k.sheet(P(0), 10, 9, band ? (u, v) => (Math.abs(u * 2 - 1) > 0.9 || v > 0.86 || v < 0.1 ? band : hex) : hex, kind, { uv: (u, v) => [u * 2 * L, v * len] });
    k.sheet(P(-0.09), 6, 6, DARK, WOOD, { uv: (u, v) => [u * 2 * L, v * len] });
    k.beam(P(-0.04)(0.02, 1), P(-0.04)(0.98, 1), 0.07, 0.13, trim, trimKind);
    for (const e of [0, 1]) { // barge boards
      for (let i = 0; i < 6; i++) k.beam(P(0.03)(e, i / 6), P(0.03)(e, (i + 1) / 6 + 0.01), 0.09, 0.26, trim, trimKind);
      if (finial === 'chofa') { const q = P(0)(e, 1), d = e ? 1 : -1; k.tube(curve([q, q.clone().add(V(s * 0.28, 0.05, 0)), q.clone().add(V(s * 0.46, 0.34, d * 0.04)), q.clone().add(V(s * 0.36, 0.62, d * 0.05))], 7), taper(7, 0.085, 0.012), trim, trimKind, 6); }
    }
  }
  k.beam(V(0, y + H + 0.05 + lift, z - L), V(0, y + H + 0.05, z - L * 0.5), 0.2, 0.18, trim, trimKind); k.beam(V(0, y + H + 0.05, z - L * 0.5), V(0, y + H + 0.05, z + L * 0.5), 0.2, 0.18, trim, trimKind); k.beam(V(0, y + H + 0.05, z + L * 0.5), V(0, y + H + 0.05 + lift, z + L), 0.2, 0.18, trim, trimKind);
  for (const d of [1, -1]) {
    const t = V(0, y + H + lift, z + d * L);
    if (finial === 'chofa') k.tube(curve([t.clone().add(V(0, -0.1, 0)), t.clone().add(V(0, 0.35, d * 0.28)), t.clone().add(V(0, 0.85, d * 0.16)), t.clone().add(V(0, 1.5, d * 0.5))], 9), taper(9, 0.11, 0.012), trim, trimKind, 6);
    if (finial === 'kalae') for (const s of [1, -1]) k.tube(curve([t.clone().add(V(-s * 0.25, -0.28, 0.03 * s)), t.clone().add(V(s * 0.22, 0.34, 0.03 * s)), t.clone().add(V(s * 0.3, 0.72, 0.03 * s)), t.clone().add(V(s * 0.56, 1.02, 0.03 * s))], 7), taper(7, 0.075, 0.03), trim, trimKind, 5);
    if (wall) { const zz = z + d * (L - inset), w = 1 - 0.3 / W; k.sheet((u, v) => { const x = (u * 2 - 1) * W * w; return V(x, lerp(y - 0.25, y - 0.05 + sweep(H, Math.abs(x) / W), v), zz); }, 10, 3, wall[0], wall[1], { uv: (u, v, p) => [p.x, p.y] }); if (wall[2]) gableGold(k, W * w, y, H, zz + d * 0.04); }
  }
}
/** Gilded scrollwork on a temple gable. */
function gableGold(k, W, y, H, z) {
  for (let i = 0; i < 9; i++) for (const s of i ? [1, -1] : [1]) { const x = s * i * W * 0.095, top = sweep(H, Math.abs(x) / W) - 0.3; for (let h = 0.12; h < top; h += 0.42) k.ball(x, y + h, z, 0.15, LEAF, GOLD, 6, 1.1); }
  k.lathe(0, y + 0.55, z, [[0.42, 0], [0.5, 0.25], [0.3, 0.65], [0.08, 1.1], [0, 1.5]], 0xf0c050, GOLD, 8);
}
export function window(k, x, y, z, rot, { w = 0.8, h = 1, hex = DARK, shut = PALE, kind = WOOD, open = true } = {}) {
  k.at(x, y, z, rot, () => {
    k.box(0, 0, 0, w, h, 0.03, 0x120c08, K.PANE); for (const s of [1, -1]) { k.box(s * (w / 2 + 0.04), -0.06, 0.02, 0.09, h + 0.14, 0.09, hex, kind); if (open) k.box(s * (w * 0.72), 0, 0.12, w * 0.5, h, 0.035, shut, WOOD, s * 0.5); else k.box(s * w * 0.25, 0.01, 0.03, w * 0.48, h - 0.02, 0.03, shut, kind === GOLD ? PLASTER : WOOD); }
    k.box(0, h, 0.02, w + 0.24, 0.1, 0.11, hex, kind); k.box(0, -0.1, 0.04, w + 0.24, 0.1, 0.15, hex, kind);
  });
}
function stairs(k, x, z, top, w, n, hex = TEAK) { const run = 0.27; for (let i = 0; i < n; i++) k.box(x, (top * (i + 1)) / (n + 1) - 0.06, z + (n - i) * run, w, 0.06, 0.3, hex); for (const s of [1, -1]) { k.beam(V(x + s * w / 2, 0, z + (n + 0.7) * run), V(x + s * w / 2, top, z), 0.07, 0.2, DARK); k.beam(V(x + s * w / 2, 0.85, z + (n + 0.4) * run), V(x + s * w / 2, top + 0.85, z), 0.06, 0.07, DARK); k.pole(V(x + s * w / 2, -0.2, z + (n + 0.4) * run), V(x + s * w / 2, 0.95, z + (n + 0.4) * run), 0.05, 0.05, DARK); } }
export function rail(k, a, b, y, hex = TEAK) { const n = Math.max(1, Math.round(a.distanceTo(b) / 0.3)); k.beam(a.clone().setY(y + 0.85), b.clone().setY(y + 0.85), 0.09, 0.07, hex); k.beam(a.clone().setY(y + 0.15), b.clone().setY(y + 0.15), 0.06, 0.06, hex); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); k.box(p.x, y, p.z, i % n ? 0.045 : 0.1, 0.87, i % n ? 0.045 : 0.1, hex); } }
export const jar = (k, x, y, z, r, hex = 0x6a3f2a) => k.lathe(x, y, z, [[r * 0.55, 0], [r * 0.95, r * 0.55], [r, r * 0.95], [r * 0.7, r * 1.45], [r * 0.55, r * 1.55], [r * 0.68, r * 1.68], [r * 0.5, r * 1.66], [0, r * 1.45]], hex, STONE, 11);
export function basketOf(k, x, y, z, r, fill, n = 9) { k.lathe(x, y, z, [[r * 0.7, 0], [r * 0.95, r * 0.5], [r, r * 0.85], [r * 0.9, r * 0.85], [0, r * 0.66]], 0xa9824c, THATCH, 10); if (fill) for (let i = 0; i < n; i++) { const a = i * 2.4, d = r * 0.66 * Math.sqrt(i / n), s = r * 0.3 * k.shade(0.3); k.ball(x + S(a) * d, y + r * 0.8 + (1 - d / r) * r * 0.16, z + C(a) * d, s, Array.isArray(fill) ? fill[i % fill.length] : fill, PLASTER, 6); } }
export function lantern(k, x, y, z, hex, s = 1) { k.lamps.push({ p: k.world(x, y + 0.2 * s, z), hex, s }); k.lathe(x, y, z, [[0.05 * s, 0], [0.17 * s, 0.1 * s], [0.2 * s, 0.22 * s], [0.15 * s, 0.36 * s], [0.06 * s, 0.42 * s]], hex, LAMP, 10); k.lathe(x, y + 0.42 * s, z, [[0.075 * s, 0], [0.05 * s, 0.05 * s], [0, 0.05 * s]], LEAF, GOLD, 8); k.box(x, y - 0.2 * s, z, 0.07 * s, 0.2 * s, 0.012, hex, CLOTH); }
/** Rope with lanterns between two points. */
export const LAMPS = [0xff8a2a, 0xf2482c, 0xffc24a, 0xfff0c8, 0xe9557e, 0x6fc0a4];
export function garland(k, a, b, n, sag = 0.6, o = 0) { const P = (t) => a.clone().lerp(b, t).add(V(0, -4 * sag * t * (1 - t), 0)), m = 8; k.tube(Array.from({ length: m + 1 }, (_, i) => P(i / m)), 0.012, 0x3a2b1c, WOOD, 3, false); for (let i = 1; i <= n; i++) { const p = P(i / (n + 1)); lantern(k, p.x, p.y - 0.47, p.z, LAMPS[(i * 2 + o) % LAMPS.length]); } }
export function pot(k, x, y, z, hex) { k.lathe(x, y, z, [[0.1, 0], [0.16, 0.2], [0.17, 0.24], [0, 0.22]], 0x9a4b2a, PLASTER, 9); for (let i = 0; i < 7; i++) { const a = i * 2.4, h = 0.2 + 0.18 * k.r(); k.sheet((u, v) => V(x + S(a) * v * 0.22 + C(a) * (u - 0.5) * 0.1 * S(v * PI), y + 0.22 + h * S(v * 2), z + C(a) * v * 0.22 - S(a) * (u - 0.5) * 0.1 * S(v * PI)), 1, 3, 0x4f7a2c, CLOTH); } for (let i = 0; i < 4; i++) { const a = i * 1.9 + x; k.ball(x + S(a) * 0.1, y + 0.45 + 0.05 * i, z + C(a) * 0.1, 0.05, hex, CLOTH, 5); } }

// --- houses ------------------------------------------------------------------------------------------
const LOOK = [{ wall: 0x8a5530, roof: 0x8f4426, kind: TILE, shut: 0x4f6f6a, fl: 0xe0486a }, { wall: 0x9c6b3c, roof: 0x8a7446, kind: THATCH, shut: 0x7a3c22, fl: 0xf0b030 }, { wall: 0x6f4327, roof: 0x5d5148, kind: TILE, shut: 0xa8823f, fl: 0xf2e6e0 }];
/** Teak house on stilts with a front veranda. */
function house(k, b) {
  const { wall, roof, kind, shut, fl } = LOOK[b.style], w = b.w / 2, d = b.d / 2, F = 1.45, H = 2.3, zf = d - 1.7, hw = w - 0.3;
  for (const x of [-hw, 0, hw]) for (const z of [-d + 0.3, -0.6, zf - 0.1, d - 0.15]) { k.pole(V(x, -0.5, z), V(x, F, z), 0.13, 0.12, DARK); k.lathe(x, -0.1, z, [[0.24, 0], [0.22, 0.22], [0, 0.22]], 0x8b857a, STONE, 8); }
  k.box(0, F - 0.16, 0, b.w - 0.3, 0.16, b.d - 0.1, TEAK); k.box(0, 0.05, -0.55, b.w - 0.9, 1.2, b.d - 2.6, 0x1b120b, PLASTER);
  for (let i = 0; i < 4; i++) { const y = 0.25 + i * 0.28; for (const s of [1, -1]) k.beam(V(s * hw, y, -d + 0.3), V(s * hw, y, zf), 0.05, 0.07, BAMBOO); k.beam(V(-hw, y, -d + 0.3), V(hw, y, -d + 0.3), 0.05, 0.07, BAMBOO); k.beam(V(-hw, y, zf), V(hw, y, zf), 0.05, 0.07, BAMBOO); }
  // walls lean out a little, northern style
  const o = 0.16, z0 = -d + 0.35, W = (a, c, e, f) => k.quad(a, c, e, f, wall, WOOD, null, 0.2);
  W(V(-hw, F, zf), V(hw, F, zf), V(hw + o, F + H, zf), V(-hw - o, F + H, zf)); W(V(hw, F, z0), V(-hw, F, z0), V(-hw - o, F + H, z0), V(hw + o, F + H, z0));
  for (const s of [1, -1]) { W(V(s * hw, F, zf), V(s * hw, F, z0), V(s * (hw + o), F + H, z0), V(s * (hw + o), F + H, zf)); for (const z of [z0, (z0 + zf) / 2, zf]) k.beam(V(s * hw, F, z), V(s * (hw + o), F + H, z), 0.14, 0.14, DARK); window(k, s * (hw + 0.1), F + 0.75, (z0 + zf) / 2 - 0.9, s * PI / 2, { shut }); window(k, s * (hw + 0.1), F + 0.75, (z0 + zf) / 2 + 0.9, s * PI / 2, { shut }); }
  window(k, -hw * 0.5, F + 0.75, zf + 0.04, 0, { shut }); window(k, 0, F + 0.75, z0 - 0.04, PI, { shut });
  k.box(hw * 0.45, F, zf + 0.03, 1, 1.95, 0.04, 0x140d08, PLASTER); for (const s of [1, -1]) k.box(hw * 0.45 + s * 0.55, F, zf + 0.05, 0.12, 2.05, 0.1, DARK); k.box(hw * 0.45, F + 2, zf + 0.05, 1.35, 0.14, 0.14, DARK); k.box(hw * 0.45 - 0.28, F, zf + 0.06, 0.48, 1.95, 0.04, shut);
  const fz = d - 0.15, sx = hw * 0.45;
  rail(k, V(-hw, 0, fz), V(sx - 0.55, 0, fz), F); if (hw - sx > 0.8) rail(k, V(sx + 0.55, 0, fz), V(hw, 0, fz), F); for (const s of [1, -1]) rail(k, V(s * hw, 0, zf), V(s * hw, 0, fz), F); stairs(k, sx, fz, F, 1, 5);
  for (const x of [-hw, hw]) k.pole(V(x, F, fz), V(x * 1.03, F + H, fz), 0.08, 0.07, DARK);
  gable(k, { W: w + 0.75, L: d + 0.55, y: F + H - 0.2, H: w * 1.15, hex: roof, kind, finial: 'kalae', wall: [wall, WOOD], inset: 1.1 });
  pot(k, -hw + 0.3, F, fz - 0.35, fl); pot(k, -hw + 0.75, F, fz - 0.3, fl); lantern(k, -hw * 0.3, F + H - 0.55, fz, LAMPS[b.style * 2]); jar(k, hw + 0.45, 0, zf - 0.3, 0.34); jar(k, hw + 0.5, 0, zf - 1.1, 0.27, 0x4f4a42); basketOf(k, -hw + 0.2, 0, fz + 0.45, 0.28, [0xd98f2c, 0xc2531f]);
}

/** Granary on tall legs: the storehouse. */
function store(k, b) {
  const w = b.w / 2 - 0.9, d = b.d / 2 - 1, F = 1.3, H = 2.5, o = 0.34;
  for (const x of [-w, 0, w]) for (const z of [-d, 0, d]) { k.pole(V(x * 1.12, -0.5, z * 1.1), V(x, F, z), 0.19, 0.16, DARK, WOOD, 8); k.lathe(x * 1.1, -0.1, z * 1.1, [[0.34, 0], [0.3, 0.28], [0, 0.28]], 0x8b857a, STONE, 8); }
  k.box(0, F - 0.2, 0, w * 2 + 0.7, 0.2, d * 2 + 1.5, TEAK); const q = (a, c, e, f) => k.quad(a, c, e, f, 0x8f5c33, WOOD);
  for (const s of [1, -1]) { q(V(-w, F, s * d), V(w, F, s * d), V(w + o, F + H, s * d), V(-w - o, F + H, s * d)); q(V(s * w, F, d), V(s * w, F, -d), V(s * (w + o), F + H, -d), V(s * (w + o), F + H, d)); for (const z of [-d, -d / 3, d / 3, d]) k.beam(V(s * (w + 0.04), F, z), V(s * (w + o + 0.04), F + H, z), 0.15, 0.15, DARK); for (const y of [0.1, 1.2, 2.3]) k.beam(V(s * (w + 0.04 + o * y / H), F + y, -d), V(s * (w + 0.04 + o * y / H), F + y, d), 0.1, 0.12, DARK); }
  for (const s of [-0.5, 0.5]) k.box(s * 1.02, F, d + 0.05, 1, 2, 0.06, 0xb2632a); for (const x of [-1.1, 1.1]) k.box(x, F, d + 0.07, 0.16, 2.15, 0.14, DARK); k.box(0, F + 2.05, d + 0.07, 2.5, 0.2, 0.16, DARK); for (const s of [-1, 1]) k.lathe(s * 0.16, F + 1, d + 0.1, [[0.07, -0.07], [0.09, 0], [0.07, 0.07]], LEAF, GOLD, 8);
  gable(k, { W: w + 1.35, L: d + 1.35, y: F + H - 0.25, H: 3.1, hex: 0x9a4a24, band: 0x6c3320, finial: 'kalae', wall: [0x8f5c33, WOOD], inset: 1.3 });
  stairs(k, 0, d + 0.7, F, 1.9, 4);
  // signboard: a golden mushroom
  k.box(0, F + H - 0.02, d + 0.1, 1.5, 1, 0.1, 0x3c2416, WOOD); k.box(0, F + H - 0.06, d + 0.12, 1.62, 0.08, 0.14, PALE); k.box(0, F + H + 0.96, d + 0.12, 1.62, 0.08, 0.14, PALE);
  k.tube([V(0, F + H + 0.1, d + 0.22), V(0, F + H + 0.5, d + 0.22)], [0.1, 0.08], 0xf0e2bd, PLASTER, 8); k.lathe(0, F + H + 0.45, d + 0.22, [[0, 0], [0.4, 0], [0.37, 0.14], [0.22, 0.3], [0, 0.36]], LEAF, GOLD, 14);
  // the day's stock out front
  const cr = (x, z, r, s, fill) => { k.box(x, 0, z, s, s * 0.7, s * 0.8, PALE, WOOD, r); for (const y of [0.05, 0.5]) k.box(x, s * y, z, s + 0.05, 0.07, s * 0.8 + 0.05, DARK, WOOD, r); if (fill) for (let i = 0; i < 9; i++) k.ball(x + ((i % 3) - 1) * s * 0.26, s * 0.74, z + (Math.floor(i / 3) - 1) * s * 0.2, s * 0.14, fill[i % fill.length], PLASTER, 6); };
  cr(-2.3, d + 1, 0.3, 0.85, [0xd9c7a4, 0xe7d9ba]); cr(-2.5, d + 0.1, 0, 0.8); k.at(-2.5, 0.56, d + 0.1, 0, () => cr(0, 0, 0.35, 0.65, [0xa8321c, 0xc2452a])); basketOf(k, 2.2, 0, d + 1.2, 0.42, [0x7c1f3d, 0x9a2c4e], 12); basketOf(k, 2.75, 0, d + 0.4, 0.38, [0xf0a024, 0xe08a20], 11); jar(k, 2.5, 0, -0.4, 0.45); for (let i = 0; i < 3; i++) k.tube(curve([V(-1.75 + i * 0.25, 0.28, 1.4), V(-1.75 + i * 0.25, 0.3, 0.2), V(-1.75 + i * 0.25, 0.28, -1)], 3), [0.2, 0.24, 0.24, 0.18], 0xc4ab7c, CLOTH, 8);
}

/** Guest house: open-fronted, with mats, cushions and tea. */
function inn(k, b) {
  const w = b.w / 2, d = b.d / 2, F = 0.42, H = 2.75, zb = 0.1;
  k.box(0, -0.4, 0, b.w, 0.4 + F - 0.12, b.d, 0x8b857a, STONE); k.box(0, F - 0.12, 0, b.w + 0.12, 0.12, b.d + 0.12, TEAK); k.box(0, 0, d + 0.3, 2.4, 0.22, 0.55, 0x9a948a, STONE);
  for (const x of [-w + 0.15, -w / 3, w / 3, w - 0.15]) { k.pole(V(x, F, d - 0.15), V(x, F + H, d - 0.15), 0.12, 0.11, DARK, WOOD, 9); k.beam(V(x, F + H - 0.55, d - 0.15), V(x + (x > 0 ? -0.5 : 0.5), F + H, d - 0.15), 0.08, 0.1, DARK); }
  k.beam(V(-w, F + H, d - 0.15), V(w, F + H, d - 0.15), 0.16, 0.2, DARK);
  const q = (a, c, e, f) => k.quad(a, c, e, f, 0x9a6336, WOOD); q(V(-w + 0.1, F, zb), V(w - 0.1, F, zb), V(w - 0.1, F + H, zb), V(-w + 0.1, F + H, zb)); q(V(w - 0.1, F, -d + 0.1), V(-w + 0.1, F, -d + 0.1), V(-w + 0.1, F + H, -d + 0.1), V(w - 0.1, F + H, -d + 0.1)); for (const s of [1, -1]) { q(V(s * (w - 0.1), F, zb), V(s * (w - 0.1), F, -d + 0.1), V(s * (w - 0.1), F + H, -d + 0.1), V(s * (w - 0.1), F + H, zb)); window(k, s * (w - 0.06), F + 0.9, -d / 2, s * PI / 2, { w: 1, h: 1.1, shut: 0x2f6a66 }); }
  k.box(0, F, zb + 0.03, 1.5, 2.15, 0.04, 0x1d120a, PLASTER); for (const s of [1, -1]) { k.sheet((u, v) => V(s * (0.03 + u * 0.72), F + 2.1 - v * 1.95, zb + 0.09 + 0.05 * S(u * 16) * (0.3 + v)), 12, 4, (u, v) => (v > 0.75 ? LEAF : 0x1f5a63), CLOTH, { sway: (p) => 0.03 * clamp01(F + 2 - p.y) }); window(k, s * 2.9, F + 0.9, zb + 0.04, 0, { w: 1, h: 1.1, shut: 0x2f6a66 }); }
  gable(k, { W: d + 1.15, L: w + 0.8, y: F + H - 0.1, H: 3.5, hex: 0x3f5f5a, band: 0xa85526, finial: 'kalae', wall: [0x9a6336, WOOD], inset: 0.9, turn: true });
  // mats, triangle cushions, low table
  for (const s of [-1, 1]) { k.box(s * 2.5, F, 2, 2.3, 0.05, 1.5, 0xc9b27a, THATCH); for (const e of [-0.6, 0.55]) k.at(s * 2.5 + e, F + 0.05, 1.5, e, () => { const c = e < 0 ? 0xa8322a : 0x2f4f86; for (const z of [-0.22, 0.22]) k.quad(V(-0.24, 0, z), V(0.24, 0, z), V(0, 0.42, z), V(0, 0.42, z), LEAF, CLOTH); k.quad(V(-0.24, 0, -0.22), V(-0.24, 0, 0.22), V(0, 0.42, 0.22), V(0, 0.42, -0.22), c, CLOTH); k.quad(V(0.24, 0, 0.22), V(0.24, 0, -0.22), V(0, 0.42, -0.22), V(0, 0.42, 0.22), c, CLOTH); }); k.lathe(s * 2.5, F + 0.05, 2.3, [[0.3, 0], [0.34, 0.24], [0.5, 0.26], [0.5, 0.32], [0, 0.32]], TEAK, WOOD, 14); k.lathe(s * 2.5, F + 0.37, 2.3, [[0.08, 0], [0.13, 0.08], [0.08, 0.17], [0, 0.2]], 0x3f7a86, PLASTER, 9); for (const e of [0.25, -0.22]) k.lathe(s * 2.5 + e, F + 0.37, 2.4, [[0.03, 0], [0.05, 0.07], [0, 0.03]], WHITE, PLASTER, 7); }
  for (const x of [-w / 3 * 2, 0, w / 3 * 2]) lantern(k, x, F + H - 0.75, d - 0.15, x ? 0xffb23e : 0xff6a30, 1.25); pot(k, -1.5, F, d - 0.4, 0xe0486a); pot(k, 1.5, F, d - 0.4, 0xf0b030); jar(k, w + 0.5, 0, 1.5, 0.42);
}

function stable(k, b) {
  const w = b.w / 2, d = b.d / 2, H = 2.9; for (const x of [-w + 0.2, 0, w - 0.2]) for (const z of [-d + 0.2, d - 0.2]) k.pole(V(x, -0.5, z), V(x, H, z), 0.15, 0.13, DARK, WOOD, 8);
  for (const z of [-d + 0.2, d - 0.2]) k.beam(V(-w, H, z), V(w, H, z), 0.15, 0.18, DARK);
  for (const y of [0.45, 0.95]) { k.beam(V(-w + 0.2, y, -d + 0.2), V(w - 0.2, y, -d + 0.2), 0.09, 0.15, TEAK); for (const s of [1, -1]) k.beam(V(s * (w - 0.2), y, -d + 0.2), V(s * (w - 0.2), y, d - 0.2), 0.09, 0.15, TEAK); } k.beam(V(0, 0.95, -d + 0.2), V(0, 0.95, d - 1), 0.09, 0.15, TEAK); k.beam(V(0, 0.45, -d + 0.2), V(0, 0.45, d - 1), 0.09, 0.15, TEAK);
  gable(k, { W: d + 0.9, L: w + 0.7, y: H, H: 1.9, hex: 0x8f7a48, kind: THATCH, finial: null, inset: 0.6, turn: true });
  for (const [x, z, r] of [[-2, -0.6, 1.25], [2, -0.5, 1.35]]) k.sheet((u, v) => { const a = u * 2 * PI, q = Math.max(v, 0.02) * r * (1 + 0.14 * S(a * 5 + x)); return V(x + S(a) * q, 0.34 * (1 - v ** 2) + 0.02 * S(a * 9) * v, z + C(a) * q * 0.85); }, 16, 5, 0xc9a850, THATCH, { uv: (u, v, p) => [p.x + p.z, p.z * 2] });
  k.box(w - 1.2, 0, d + 0.5, 1.5, 0.42, 0.55, TEAK); k.box(w - 1.2, 0.36, d + 0.5, 1.3, 0.03, 0.38, 0x33565c, PLASTER); basketOf(k, -w + 0.8, 0, d + 0.4, 0.38, [0xd9c7a4, 0xe2c894, 0xb58a5a], 12); basketOf(k, -w + 1.7, 0, d + 0.5, 0.32, [0x7ea03c, 0x5f8a30], 9);
  for (let i = 0; i < 3; i++) k.tube([V(-w - 0.5, 0.25 + (i === 2 ? 0.42 : 0), -0.9 + (i % 2) * 0.55 + (i === 2 ? 0.28 : 0)), V(-w - 1.2, 0.25 + (i === 2 ? 0.42 : 0), -0.9 + (i % 2) * 0.55 + (i === 2 ? 0.28 : 0))], 0.27, 0xc9a850, THATCH, 10);
  lantern(k, 0, H - 0.6, d - 0.2, 0xffb23e, 1.1);
}

function sala(k, b) {
  const w = b.w / 2, F = 0.45; for (let i = 0; i < 2; i++) k.box(0, -0.5, 0, b.w - i * 0.7, 0.5 + F * (i + 1) / 2, b.d - i * 0.7, i ? 0x9a948a : 0x85806f, STONE);
  for (const x of [-w + 0.6, w - 0.6]) for (const z of [-w + 0.6, w - 0.6]) { k.pole(V(x, F, z), V(x, 3.1, z), 0.14, 0.13, RED, PLASTER, 10); k.lathe(x, F, z, [[0.2, 0], [0.2, 0.25], [0.15, 0.3]], LEAF, GOLD, 10); }
  for (const s of [1, -1]) { k.beam(V(-w + 0.4, 3.1, s * (w - 0.6)), V(w - 0.4, 3.1, s * (w - 0.6)), 0.16, 0.2, DARK); k.beam(V(s * (w - 0.6), 3.1, -w + 0.4), V(s * (w - 0.6), 3.1, w - 0.4), 0.16, 0.2, DARK); k.box(0, F + 0.38, s * (w - 0.65), b.w - 1.5, 0.07, 0.4, TEAK); for (const x of [-1.5, 0, 1.5]) k.box(x, F, s * (w - 0.65), 0.1, 0.4, 0.34, DARK); }
  for (let t = 0; t < 2; t++) { const R = (w + 0.75) * (t ? 0.58 : 1), y = t ? 4.1 : 3.05, H = t ? 1.7 : 1.15, R1 = t ? 0.05 : 1.45; for (let e = 0; e < 4; e++) { const a = e * PI / 2, P = (o) => (u, v) => { const r = lerp(R1, R, v), x = (u * 2 - 1) * r, h = y + o + sweep(H, v) + 0.3 * Math.abs(u * 2 - 1) ** 4 * v; return V(x * C(a) + r * S(a), h, -x * S(a) + r * C(a)); }; k.sheet(P(0), 10, 6, (u, v) => (v > 0.84 ? 0x356045 : 0xb8541f), TILE, { uv: (u, v) => [(u * 2 - 1) * lerp(R1, R, v), v * R] }); k.sheet(P(-0.08), 6, 3, DARK, WOOD, { uv: (u, v) => [u * 4, v * 2] }); const q = P(0.04); k.tube([q(1, 0), q(1, 0.33), q(1, 0.66), q(1, 1), q(1, 1).add(V(S(a + PI / 4) * 0.25, 0.3, C(a + PI / 4) * 0.25))], [0.07, 0.07, 0.07, 0.07, 0.015], LEAF, GOLD, 6); } }
  k.lathe(0, 5.7, 0, [[0.2, 0], [0.24, 0.15], [0.1, 0.35], [0.13, 0.5], [0.04, 0.8], [0, 1.5]], LEAF, GOLD, 10); lantern(k, 0, 2.5, 0, 0xffc24a, 1.3);
}

// --- temple ------------------------------------------------------------------------------------------
/** A wihan: white walls, tiered roofs and gilded gables. */
function temple(k, b) {
  const F = 0.66, w = 3.9, zf = 4.4, zb = -7.9, H = 4.1, G = 0x2f6b4a, O = 0xb9521c;
  for (let i = 0; i < 3; i++) k.box(0, -0.5, 0, b.w - i * 0.7, 0.5 + 0.22 * (i + 1), b.d - i * 0.7, i === 2 ? 0xb8b0a0 : 0x9a9385, STONE); k.box(0, F - 0.02, 0, b.w - 1.5, 0.04, b.d - 1.5, 0xa9583a, TILE);
  const q = (a, c, e, f) => k.quad(a, c, e, f, WHITE, PLASTER, null, 0.02); q(V(-w, F, zf), V(w, F, zf), V(w, F + H, zf), V(-w, F + H, zf)); q(V(w, F, zb), V(-w, F, zb), V(-w, F + H, zb), V(w, F + H, zb)); for (const s of [1, -1]) q(V(s * w, F, zf), V(s * w, F, zb), V(s * w, F + H, zb), V(s * w, F + H, zf));
  k.box(0, F, (zf + zb) / 2, w * 2 + 0.24, 0.5, zf - zb + 0.24, RED, PLASTER); k.box(0, F + 0.5, (zf + zb) / 2, w * 2 + 0.3, 0.08, zf - zb + 0.3, LEAF, GOLD);
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = lerp(zb + 0.1, zf - 0.1, i / 4); k.box(s * (w + 0.05), F + 0.5, z, 0.3, H - 0.5, 0.42, WHITE, PLASTER); k.box(s * (w + 0.06), F + H - 0.5, z, 0.34, 0.24, 0.46, LEAF, GOLD); if (i < 4) { const c = z + (zf - zb) / 8; window(k, s * (w + 0.05), F + 1.25, c, s * PI / 2, { w: 0.95, h: 1.7, hex: LEAF, shut: RED, kind: GOLD, open: false }); k.lathe(s * (w + 0.1), F + 3.05, c, [[0.4, 0], [0.3, 0.35], [0.1, 0.6], [0, 0.95]], LEAF, GOLD, 8); } }
  // doors
  for (const x of [0, -2.4, 2.4]) { const big = !x, dw = big ? 1.9 : 1.1, dh = big ? 2.9 : 2.2; k.box(x, F, zf + 0.04, dw + 0.5, dh + 0.2, 0.12, LEAF, GOLD); for (const s of [1, -1]) { k.box(x + s * dw * 0.25, F, zf + 0.1, dw * 0.49, dh, 0.08, RED, PLASTER); for (let i = 0; i < (big ? 4 : 3); i++) k.lathe(x + s * dw * 0.25, F + 0.35 + i * 0.68, zf + 0.15, [[0, 0], [0.16, 0.16], [0, 0.34]], LEAF, GOLD, 4); } k.lathe(x, F + dh + 0.15, zf + 0.08, [[dw * 0.5, 0], [dw * 0.42, 0.25], [0.16, 0.55], [0.1, 0.8], [0, 1.3]], LEAF, GOLD, 8); }
  // porch columns
  for (const x of [-3.5, -1.55, 1.55, 3.5]) { const z = zf + 2.9, h = Math.abs(x) < 2 ? H + 0.45 : H - 0.25; k.pole(V(x, F, z), V(x, F + h, z), 0.25, 0.22, RED, PLASTER, 12); k.lathe(x, F, z, [[0.36, 0], [0.36, 0.14], [0.28, 0.3], [0.3, 0.42], [0.25, 0.5]], LEAF, GOLD, 12); k.lathe(x, F + h - 0.5, z, [[0.23, 0], [0.28, 0.14], [0.26, 0.24], [0.38, 0.5]], LEAF, GOLD, 12); }
  k.beam(V(-3.7, F + H - 0.2, zf + 2.9), V(3.7, F + H - 0.2, zf + 2.9), 0.22, 0.3, RED, PLASTER);
  // three steps of roof along the length, each in two layers
  const mid = (zf + zb) / 2; [[0, 4.3, 0], [1, 6.4, -0.62], [2, 8.35, -1.24]].forEach(([i, L, dy]) => {
    const W = 3.15 - i * 0.05, y = F + H + 1.35 + dy, zc = mid + (i === 2 ? 0.55 : 0);
    gable(k, { W, L: L + (i === 2 ? 0.55 : 0), y, H: 3.7, z: zc, lift: 0.32, hex: O, band: G, trim: LEAF, trimKind: GOLD, finial: 'chofa', wall: [RED, PLASTER, true], inset: 0.42 });
    for (const s of [1, -1]) { const LL = L + (i === 2 ? 0.55 : 0), P = (o) => (u, v) => V(s * lerp(W - 0.45, 5.15, v), y - 0.42 + o + sweep(1.05, v) - 1.15, zc + (u * 2 - 1) * LL); k.sheet(P(0), 8, 5, (u, v) => (v > 0.8 || Math.abs(u * 2 - 1) > 0.92 ? G : O), TILE, { uv: (u, v) => [u * 2 * LL, v * 2.5] }); k.sheet(P(-0.08), 5, 3, DARK, WOOD, { uv: (u, v) => [u * 9, v * 2] }); for (const e of [0, 1]) { for (let j = 0; j < 3; j++) k.beam(P(0.03)(e, j / 3), P(0.03)(e, (j + 1) / 3 + 0.01), 0.09, 0.24, LEAF, GOLD); const t = P(0)(e, 1); k.tube(curve([t, t.clone().add(V(s * 0.3, 0.06, 0)), t.clone().add(V(s * 0.46, 0.36, 0)), t.clone().add(V(s * 0.36, 0.64, 0))], 6), taper(6, 0.08, 0.012), LEAF, GOLD, 6); } }
  });
  k.quad(V(-w, F + H, zf), V(w, F + H, zf), V(w - 1, F + H + 1, zf), V(-w + 1, F + H + 1, zf), WHITE, PLASTER, null, 0.02);
  // naga balustrades on either side of the steps
  for (const s of [1, -1]) { const x = s * 1.75, z1 = b.d / 2 + 0.55, body = curve([V(x, F + 0.35, 6.6), V(x, F + 0.42, 7.8), V(x, 0.72, 9), V(x, 0.42, 9.9), V(x, 0.62, z1), V(x, 1.35, z1 + 0.12), V(x, 1.72, z1 + 0.42)], 22); k.tube(body, body.map((_, i) => lerp(0.14, 0.2, i / 22)), 0x2c7a56, TILE, 9); k.tube(body.map((p) => p.clone().add(V(0, 0.16, 0))), 0.06, LEAF, GOLD, 5); for (let i = -2; i <= 2; i++) { const a = i * 0.34, p = body[22], h = 1.05 - Math.abs(i) * 0.16; k.tube(curve([p.clone().add(V(0, -0.15, -0.1)), p.clone().add(V(S(a) * 0.3, 0.3, 0.02)), p.clone().add(V(S(a) * h * 0.6, h * 0.75, 0.16)), p.clone().add(V(S(a) * h * 0.65, h, 0))], 7), taper(7, 0.13, 0.015), i % 2 ? 0x2c7a56 : LEAF, i % 2 ? TILE : GOLD, 6); } k.box(x, -0.3, z1, 0.6, 0.55, 0.9, WHITE, PLASTER); }
  // long prayer flags
  for (const [x, z, h1, h2] of [[-5.3, 11.2, 0xe8b23a, 0xb8321f], [5.3, 11.2, 0xe8b23a, 0xb8321f], [-6.7, 5, 0xf0e6d0, 0x3f7a86], [6.7, 5, 0xf0e6d0, 0x3f7a86]]) { k.pole(V(x, -0.4, z), V(x, 6.6, z), 0.07, 0.045, DARK, WOOD, 7); k.beam(V(x, 6.3, z), V(x + 0.75, 6.3, z), 0.04, 0.05, DARK); k.sheet((u, v) => V(x + 0.14 + u * 0.55 * (v > 0.92 ? 1 - (v - 0.92) * 6 : 1), 6.25 - v * 4.5, z + 0.1 * S(v * 9) * v), 3, 18, (u, v) => (Math.floor(v * 9) % 2 ? h1 : h2), CLOTH, { sway: (p) => 0.2 * clamp01((6.2 - p.y) / 4.5) ** 1.5 }); k.lathe(x, 6.6, z, [[0.09, 0], [0.1, 0.12], [0, 0.4]], LEAF, GOLD, 8); }
}
/** Northern bell-shaped chedi, all gold above a white base. */
function chedi(k) {
  let y = -0.4; for (const [r, h, c] of [[6.9, 0.85, 0xbfb7a6], [5.9, 0.55, WHITE], [5.1, 0.6, WHITE], [4.5, 0.85, WHITE]]) { k.lathe(0, y, 0, [[r, 0], [r, h - 0.12], [r + 0.1, h - 0.1], [r + 0.1, h], [0, h]].map(([a, e]) => [a * 0.7071, e]), c, PLASTER, 4, { flat: true, turn: PI / 4 }); y += h; }
  for (const [r, h] of [[2.9, 0.5], [2.65, 0.45], [2.45, 0.4]]) { k.lathe(0, y, 0, [[r, 0], [r, h * 0.7], [r + 0.1, h * 0.75], [r + 0.1, h], [0, h]], LEAF, GOLD, 8, { flat: true, turn: PI / 8 }); y += h; }
  k.lathe(0, y, 0, [[2.35, 0], [2.3, 0.25], [2.05, 0.4], [1.9, 0.9], [1.78, 1.6], [1.5, 2.2], [1.05, 2.6], [0.78, 2.7]], LEAF, GOLD, 24); y += 2.7; k.lathe(0, y, 0, [[0.75, 0], [0.75, 0.5], [0.85, 0.55], [0.85, 0.7], [0.6, 0.72]], LEAF, GOLD, 4, { flat: true, turn: PI / 4 }); y += 0.7;
  const pr = []; for (let i = 0; i <= 11; i++) { const r = lerp(0.58, 0.14, i / 11); pr.push([r, i * 0.24], [r * 1.14, i * 0.24 + 0.09], [r * 0.9, i * 0.24 + 0.18]); } k.lathe(0, y, 0, pr, LEAF, GOLD, 14); y += 2.9; k.lathe(0, y, 0, [[0.12, 0], [0.2, 0.3], [0.08, 0.7], [0, 2]], 0xf0c050, GOLD, 10); for (let i = 0; i < 3; i++) k.lathe(0, y + 0.55 + i * 0.35, 0, [[0.42 - i * 0.12, 0], [0.06, 0.16]], LEAF, GOLD, 12);
  for (const x of [1, -1]) for (const z of [1, -1]) { k.lathe(x * 3.05, 0.95, z * 3.05, [[0.32, 0], [0.34, 0.3], [0.24, 0.75], [0.1, 1], [0.12, 1.1], [0, 2.1]], LEAF, GOLD, 10); k.pole(V(x * 4.3, -0.4, z * 4.3), V(x * 4.3, 1.5, z * 4.3), 0.05, 0.04, DARK); lantern(k, x * 4.3, 1.45, z * 4.3, 0xffc24a); }
}

// --- street ------------------------------------------------------------------------------------------
const CANOPY = [[0xc23a26, 0xf0e2c4], [0x2d6f7a, 0xf2d9a0], [0xe0952a, 0xf6ead0], [0x7a3468, 0xf0d6c0], [0x4f7f3a, 0xf0e6c8]];
function stall(k, b) {
  const w = b.w / 2, d = b.d / 2, [c1, c2] = CANOPY[b.goods]; for (const x of [-w, w]) { k.pole(V(x, -0.3, d), V(x, 2.25, d), 0.055, 0.045, BAMBOO); k.pole(V(x, -0.3, -d), V(x, 2.85, -d), 0.055, 0.045, BAMBOO); }
  k.sheet((u, v) => V((u * 2 - 1) * (w + 0.22), lerp(2.9, 2.15, v) - 0.14 * S(v * PI) * (0.6 + 0.4 * C(u * 12)), lerp(-d - 0.1, d + 0.65, v)), 14, 7, (u) => (Math.floor(u * 7) % 2 ? c1 : c2), CLOTH, { sway: (p) => 0.018 * clamp01(p.z + 0.5) }); k.sheet((u, v) => V((u * 2 - 1) * (w + 0.22), 2.15 - v * (0.2 + 0.1 * Math.abs(S(u * PI * 7))), d + 0.65 + 0.02 * S(u * 30)), 28, 1, (u) => (Math.floor(u * 7) % 2 ? c1 : c2), CLOTH, { sway: () => 0.02 });
  k.box(0, 0, d - 0.35, b.w - 0.15, 0.62, 0.95, TEAK); k.sheet((u, v) => V((u * 2 - 1) * (w - 0.05), 0.66 - 0.3 * v, d + 0.15 + 0.005 * S(u * 40)), 20, 1, c1, CLOTH);
  for (const [i, x] of [-1.02, 0, 1.02].entries()) k.at(x, 0.64, d - 0.34, 0, () => {
    for (const s of [1, -1]) k.beam(V(s * 0.47, 0.22, -0.42), V(s * 0.47, 0.06, 0.45), 0.04, 0.14, PALE); k.beam(V(-0.47, 0.06, 0.45), V(0.47, 0.06, 0.45), 0.04, 0.14, PALE); k.beam(V(-0.47, 0.22, -0.42), V(0.47, 0.22, -0.42), 0.04, 0.14, PALE); k.quad(V(-0.45, 0.02, 0.43), V(0.45, 0.02, 0.43), V(0.45, 0.17, -0.4), V(-0.45, 0.17, -0.4), DARK, WOOD); goods(k, b.goods, i);
  });
  const hang = [[0xd8283a, 0xf0a024], [0xd9c7a4, 0xe0405a], [0x6b9a3c, 0xb6c65c], [0xe9557e, 0x3f7a86], [0xffb52e, 0xc9dc5a]][b.goods]; for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.62; k.pole(V(x, 2.2, d + 0.3), V(x, 1.9, d + 0.3), 0.006, 0.006, 0xcbb88a, CLOTH, 3); for (let j = 0; j < 3; j++) k.ball(x + 0.05 * S(j * 2.1), 1.88 - j * 0.07, d + 0.3 + 0.05 * C(j * 2.1), 0.06, hang[(i + j) % 2], PLASTER, 5); }
  basketOf(k, w + 0.35, 0, d - 0.1, 0.3, hang, 9); k.box(-w - 0.35, 0, 0.1, 0.55, 0.45, 0.5, PALE, WOOD, 0.3);
}
/** What lies on a tray: mushrooms, pottery, herbs, cloth or fruit. */
function goods(k, type, i) {
  const on = (z) => 0.1 - z * 0.18;
  if (type === 1) { for (let j = 0; j < 6; j++) { const x = -0.3 + (j % 3) * 0.3, z = -0.2 + Math.floor(j / 3) * 0.4; if (i === 1) { k.lathe(x, on(z), z, [[0.05, 0], [0.13, 0.06], [0.14, 0.09], [0.12, 0.08], [0, 0.03]], j % 2 ? 0x3f7a86 : WHITE, PLASTER, 9); } else jar(k, x, on(z) - 0.02, z, 0.105, [0x9a4b2a, 0x4f6f6a, 0xb98a4a][j % 3]); } return; }
  if (type === 3) { const cs = [[0x8e2448, 0x1f5a63, 0xd9a032], [0x3a3f86, 0xb8502a, 0xe6dfd0], [0x4f7f3a, 0xc23a5a, 0x2b2b3a]][i]; for (let j = 0; j < 3; j++) for (let h = 0; h < 3; h++) k.box(-0.29 + j * 0.29, on(0) + h * 0.07, 0, 0.25, 0.065, 0.6, cs[(j + h) % 3], CLOTH); return; }
  const kinds = { 0: [[0xd9c7a4, 0.07], [0xf0a024, 0.065], [0xa8321c, 0.08]], 2: [[0x6b9a3c, 0.08], [0xb6c65c, 0.07], [0xe0405a, 0.065]], 4: [[0xd8283a, 0.05], [0xffb52e, 0.085], [0x9fc04a, 0.075]] }[type][i];
  for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) { const x = -0.34 + a * 0.17 + (c % 2) * 0.04, z = -0.3 + c * 0.16, y = on(z), s = kinds[1] * k.shade(0.3); if (type === 2) { k.pole(V(x, y, z - 0.1), V(x, y + 0.03, z + 0.08), 0.012, 0.03, kinds[0], CLOTH, 4); k.ball(x, y + 0.04, z + 0.08, s * 0.8, kinds[0], CLOTH, 5, 0.6); } else if (type === 0) { k.pole(V(x, y - 0.02, z), V(x, y + 0.07, z), 0.022, 0.018, 0xf0e6cf, PLASTER, 5); k.lathe(x, y + 0.055, z, [[s, 0], [s * 0.85, s * 0.5], [0, s * 0.85]], kinds[0], PLASTER, 7); } else k.ball(x, y + s * 0.6, z, s, kinds[0], PLASTER, 6); }
}
function gate(k, b) {
  const w = b.w / 2 - 0.9; for (const s of [1, -1]) { k.box(s * w, -0.4, 0, 1.15, 1.1, 1.15, 0x9a948a, STONE); for (const z of [-0.33, 0.33]) k.pole(V(s * w, 0.6, z), V(s * w, 4.7, z), 0.17, 0.15, TEAK, WOOD, 9); k.lathe(s * w, 0.7, 0, [[0.62, 0], [0.62, 0.1], [0, 0.1]], LEAF, GOLD, 4, { flat: true, turn: PI / 4 }); k.beam(V(s * w, 3.5, 0), V(s * (w - 1.1), 4.5, 0), 0.12, 0.16, DARK); for (const e of [1, -1]) lantern(k, s * (w - 0.5), 3.2, e * 0.33, e > 0 ? 0xff7a2a : 0xffc24a, 1.2); }
  for (const [y, l] of [[3.9, w + 0.6], [4.6, w + 1]]) k.beam(V(-l, y, 0), V(l, y, 0), 0.3, 0.26, DARK); k.box(0, 4.05, 0, 3, 0.5, 0.2, RED, PLASTER); for (const e of [1, -1]) for (let i = -3; i <= 3; i++) k.ball(i * 0.38, 4.3, e * 0.11, i ? 0.1 : 0.2, LEAF, GOLD, 8);
  for (let i = -4; i <= 4; i++) k.box(i * 0.75, 4.16, 0, 0.08, 0.45, 0.08, DARK);
  gable(k, { W: 1.5, L: w + 1.5, y: 4.95, H: 1.5, hex: 0xb04e22, band: 0x356045, finial: 'kalae', wall: [TEAK, WOOD], inset: 0.5, turn: true }); k.at(0, 0, 0, 0, () => gable(k, { W: 1.05, L: 1.7, y: 6.0, H: 1.5, hex: 0xb04e22, band: 0x356045, finial: 'kalae', wall: [TEAK, WOOD], inset: 0.4, turn: true }));
}

const make = { house, store, inn, stable, sala, temple, chedi, stall, gate };
export const build = (k, b) => make[b.k](k, b);
