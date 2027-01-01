// Everything people of the trail wear, as separate pieces. A piece takes the mesh being built, a palette C and a few
// measurements; outfits.js decides who wears what. sd is the side of the body: 1 left, -1 right.
import * as THREE from 'three';
import { BONES, M } from './skin.js';
import { clamp01, lerp, rng, smooth, spline } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, HIP = [['hips', 1]], CHEST = [['chest', 1]];
export const mix = (a, b, t) => [[a, 1 - t], [b, t]], bell = (d, s) => Math.exp(-(d * d) / (s * s)), at3 = (n) => V(...BONES[n].slice(1));
export const paint = (c) => new THREE.Color(c);
/** n + 1 even steps from a to b. */
export const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
/** Cloth folds: a gentle ripple that differs from ring to ring. */
export const folds = (k, n, ph) => (a) => 1 + k * (0.6 * Math.sin(a * n + ph) + 0.4 * Math.sin(a * (n + 2) - ph * 1.7));
/** Finger or strap end: full width, rounded off over the last stretch. */
const tipped = (t, from = 0.84) => Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (t - from) / (1 - from)) ** 2));

// --- trunk -------------------------------------------------------------------------------------
const RX = spline([[0.7, 0.15], [0.78, 0.164], [0.84, 0.169], [0.9, 0.17], [0.95, 0.163], [1.0, 0.147], [1.045, 0.136], [1.1, 0.13], [1.155, 0.133], [1.21, 0.147], [1.27, 0.159], [1.33, 0.164], [1.385, 0.157], [1.42, 0.129], [1.45, 0.086]]);
const RZ = spline([[0.7, 0.112], [0.78, 0.121], [0.84, 0.125], [0.9, 0.125], [0.95, 0.119], [1.0, 0.108], [1.045, 0.101], [1.1, 0.097], [1.155, 0.099], [1.21, 0.108], [1.27, 0.114], [1.33, 0.114], [1.385, 0.103], [1.42, 0.085], [1.45, 0.068]]);
/** Which bones carry the trunk at height y. */
export const spineAt = (y) => (y < 1.09 ? mix('hips', 'spine', smooth(1.0, 1.09, y)) : y < 1.24 ? mix('spine', 'chest', smooth(1.1, 1.24, y)) : CHEST);
/** Point o metres off the trunk at angle a (0 = forwards, + = left) and height y. */
export function trunk(a, y, o = 0) {
  const sn = Math.sin(a), cs = Math.cos(a), k = 1 + 0.15 * smooth(1.14, 1.27, y) * smooth(1.42, 1.31, y) * Math.max(0, cs) * (0.35 + 0.65 * Math.exp(-(((Math.abs(sn) - 0.5) / 0.3) ** 2)));
  return V(sn * (RX(y) * k + o), y, cs * (RZ(y) * k + o) - 0.005 * smooth(1.25, 1.4, y));
}
/** Cloth or leather lying on the trunk. rows: [height, distance off the body, colour?]. fold(a, y): extra distance. */
export function wrap(s, rows, { col, mat = M.cloth, nu = 48, fold = null, from = 0, to = TAU, tilt = 0, b = null }) {
  const full = to - from > 6.28;
  s.sheet(rows.map(([y, o, c]) => Array.from({ length: nu + 1 }, (_, i) => { const a = lerp(from, to, full ? (i % nu) / nu : i / nu), h = y + tilt * Math.sin(a); return s.v(trunk(a, h, o + (fold ? fold(a, h) : 0)), c || col, mat, b || spineAt(h)); })));
}
/** Cord or seam along the trunk through [angle, height] points. */
export const seam = (s, pts, o, w, h, col, mat = M.cloth, n = 16) => s.lock(pts.map(([a, y]) => trunk(a, y, o)), () => [w, h], { col, mat, n, seg: 5, up: V(0, 0.2, 1), b: (t) => { const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))); return spineAt(lerp(pts[i][1], pts[i + 1][1], t * (pts.length - 1) - i)); } });
/** Thin strap round the trunk. */
const band = (s, y, o, w, col, mat, o2 = {}) => wrap(s, [[y - w, o - 0.003], [y - w * 0.9, o], [y + w * 0.9, o], [y + w, o - 0.003]], { col, mat, ...o2 });

/** The body under the clothes, in one colour. */
export function base(s, col, mat = M.cloth) {
  s.loft([[0.83, 0.084, 0.075], [0.87, 0.142, 0.104], [0.925, 0.163, 0.117]].map(([y, a, b]) => ({ c: [0, y, -0.006], rx: a, rz: b, b: HIP })), { seg: 30, col, mat, capA: true });
  wrap(s, steps(0.92, 1.44, 14).map((y) => [y, -0.004]), { col, mat, nu: 30 });
}
/** Close-fitting upper garment with seams, from the waist to the neck. */
export function bodice(s, C, { o = 0.011, low = 0.985, top = 1.453, col = C.main, line = C.mainD, mat = M.cloth, seams = [0.46, 1.2, Math.PI - 0.55] } = {}) {
  wrap(s, steps(low, top, 24).map((y) => [y, o - 0.007 * smooth(1.43, 1.453, y)]), { col, mat, nu: 56, fold: (a, y) => 0.0026 * smooth(1.2, 1.06, y) * Math.sin(a * 8 + Math.sin(y * 40)) + 0.0012 * Math.sin(a * 5 + y * 55) });
  for (const a of seams) for (const sd of [1, -1]) seam(s, steps(low + 0.05, Math.min(1.4, top - 0.03), 6).map((y) => [sd * a * lerp(0.9, 1.06, smooth(1.1, 1.35, y)), y]), o + 0.0016, 0.0015, 0.001, line, mat);
}
/** Trimmed strip down the front with toggles. */
export function placket(s, C, { o = 0.0135, low = 1.09, top = 1.425, w = 0.017, col = C.mainD } = {}) {
  s.sheet(steps(low, top, 12).map((y) => [-1, -0.4, 0.4, 1].map((u) => s.v(trunk((u * w) / 0.11, y, o + 0.0012 * (1 - u * u)), col, M.cloth, spineAt(y)))));
  for (const u of [-1, 1]) seam(s, steps(low, top, 6).map((y) => [(u * w) / 0.11, y]), o + 0.0012, 0.0017, 0.0014, C.gold, M.braid);
  for (const y of [1.36, 1.29, 1.22, 1.15]) { const p = trunk(0, y, o + 0.004); s.lock([p.clone().add(V(-0.012, 0, 0)), p, p.clone().add(V(0.012, 0, 0))], (t) => [0.0032 * Math.sin(Math.PI * (0.12 + 0.76 * t)), 0.0032 * Math.sin(Math.PI * (0.12 + 0.76 * t))], { col: C.gold, mat: M.brass, b: spineAt(y), n: 6, seg: 6, up: V(0, 0, 1) }); }
}
/** Soft standing collar with a notch in front. */
export function collar(s, C, { col = C.linen, high = 1.492, r = 0.062, open = 0.22, mat = M.cloth, trim = null, spread = 0.022 } = {}) {
  const rows = [[1.425, r + spread], [1.445, r + 0.008], [1.468, r + 0.001], [1, 0], [1, -0.0045], [1.46, -0.009]], nu = 40;
  const P = ([y, k], i) => { const q = i / nu, a = lerp(open * 0.5, TAU - open * 0.5, q), lip = high - 0.012 * Math.max(0, Math.cos(a)) + 0.012 * Math.max(0, -Math.cos(a)), R = k > 0.02 ? k : r + k; return V(Math.sin(a) * R, y === 1 ? lip : y, Math.cos(a) * R * 0.97 - 0.01 - (y === 1 ? 0 : 0.004)); }, W = (p) => mix('chest', 'neck', smooth(1.43, 1.485, p.y) * 0.85);
  s.sheet(rows.map((row) => Array.from({ length: nu + 1 }, (_, i) => { const p = P(row, i); return s.v(p, col, mat, W(p)); })));
  if (trim) s.lock(steps(0, nu, 24).map((i) => P([1, 0.0005], i)), () => [0.0018, 0.0022], { col: trim, mat: M.brass, n: 40, seg: 5, b: (t) => W(P([1, 0], t * nu)) });
}
/** A loose neck cloth in soft rolls. */
export function neckcloth(s, C, { col = C.scarf, low = 1.405, fat = 1 } = {}) {
  const rows = [[0, 0.083, 0.082, 1], [0.006, 0.1, 0.098, 1], [0.022, 0.106, 0.102, 1], [0.04, 0.1, 0.094, 0.9], [0.056, 0.088, 0.083, 0.8], [0.064, 0.074, 0.071, 0.7], [0.058, 0.062, 0.06, 0.7]], fine = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 3; j++) fine.push(rows[i].map((v, k) => lerp(v, rows[i + 1][k], j / 3)));
  s.loft(fine.map(([y, a, b, w]) => ({ c: [0, low + y, 0.002], rx: a * fat, rz: b * fat, ty: -0.2, b: [['chest', w], ['neck', 1.001 - w]], f: (q) => 1 + 0.05 * Math.sin(2 * q + y * 150) + 0.02 * Math.sin(5 * q - y * 95) + 0.05 * Math.max(0, Math.cos(q)) ** 3 })), { seg: 48, col, mat: M.cloth });
}
/** Overlapping tufts round an opening. at(q) -> [root, outward direction], q 0..1. */
export function fur(s, at, n, len, b, dark, light, { fat = 0.0135, lift = 0.014, up = 0 } = {}) {
  const r = s.r, c1 = paint(dark), c2 = paint(light);
  for (let i = 0; i < n; i++) {
    const [p, o] = at((i + r() * 0.7) / n), L = len * (0.7 + r() * 0.6), side = V(o.z, 0, -o.x).multiplyScalar((r() - 0.5) * 0.026), q = lift + r() * 0.01;
    s.lock([p, p.clone().addScaledVector(o, q).add(V(0, up * L - L * 0.25, 0)), p.clone().addScaledVector(o, q * 1.25 + up * 0.02).add(side).add(V(0, up * L * 0.6 - L, 0))], (t) => [fat * (1 - t * 0.9), fat * 0.5 * (1 - t * 0.85)], { col: c1.clone().multiplyScalar(0.8 + r() * 0.35), col2: c2.clone().multiplyScalar(0.88 + r() * 0.2), mat: M.fur, b, n: 4, seg: 5, up: o });
  }
}
/** Thick fur laid round the neck and over the shoulders, open in front: a soft roll covered in tufts. */
export function furCollar(s, C, { gap = 0.5, fat = 0.026 } = {}) {
  const mid = (a) => V(Math.sin(a) * 0.101, 1.438 + 0.014 * Math.max(0, -Math.cos(a)) - 0.022 * Math.max(0, Math.cos(a)), Math.cos(a) * 0.09 - 0.012), N = (a, q) => V(Math.sin(a) * Math.cos(q), Math.sin(q), Math.cos(a) * Math.cos(q)), r = s.r, dark = paint(C.fur), light = paint(C.furL), thick = (u) => fat * Math.sqrt(Math.max(0.02, 1 - Math.abs(u * 2 - 1) ** 5));
  s.sheet(steps(0, 1, 44).map((u) => Array.from({ length: 11 }, (_, j) => { const a = lerp(gap, TAU - gap, u), q = (j / 10) * TAU; return s.v(mid(a).addScaledVector(N(a, q), thick(u) * 0.9), dark, M.fur, CHEST); })));
  for (const [q, n, L] of [[-1.0, 46, 0.034], [-0.45, 50, 0.036], [0.1, 50, 0.034], [0.65, 48, 0.031], [1.2, 44, 0.028], [1.8, 40, 0.024]]) for (let i = 0; i < n; i++) {
    const u = (i + r() * 0.8) / n, a = lerp(gap, TAU - gap, u), k = q + (r() - 0.5) * 0.35, o = N(a, k), dn = N(a, k - 1.25), p = mid(a).addScaledVector(o, thick(u) * 0.72), l = L * (0.75 + r() * 0.5), sw = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar((r() - 0.5) * 0.02);
    s.lock([p, p.clone().addScaledVector(o, l * 0.42).addScaledVector(dn, l * 0.3), p.clone().addScaledVector(o, l * 0.5).addScaledVector(dn, l).add(sw)], (t) => [0.0125 * (1 - t ** 1.6 * 0.96), 0.0055 * (1 - t * 0.9)], { col: dark.clone().lerp(light, 0.35 + r() * 0.3), col2: light.clone().multiplyScalar(0.92 + r() * 0.14), mat: M.fur, b: CHEST, n: 4, seg: 6, up: o });
  }
}
/** Goggles. place: [middle, direction they look in, strap points, bone weights]. */
export function goggles(s, C, { mid, look, strap, b, r = 0.0245, gap = 0.031 }) {
  const X = V(0, 1, 0).cross(look).normalize(), side = (sd) => look.clone().addScaledVector(X, sd * 0.3).normalize();
  for (const sd of [1, -1]) { const d = side(sd), p = mid.clone().addScaledVector(X, sd * gap); s.disc(p, d, r, 0.0105, C.steel, M.steel, b, 20); s.disc(p.clone().addScaledVector(d, 0.004), d, r * 0.96, 0.0075, C.gold, M.brass, b, 20); s.disc(p.clone().addScaledVector(d, 0.006), d, r * 0.8, 0.0075, C.lens || '#f08a1e', M.glass, b, 20, 0.005); }
  const u = V().crossVectors(look, X); s.lock([mid.clone().addScaledVector(X, -0.013).addScaledVector(look, 0.007), mid.clone().addScaledVector(u, 0.003).addScaledVector(look, 0.011), mid.clone().addScaledVector(X, 0.013).addScaledVector(look, 0.007)], () => [0.0048, 0.0048], { col: C.steel, mat: M.steel, b, n: 3, seg: 6 });
  s.lock(strap, () => [0.0095, 0.0032], { col: C.strap, mat: M.leather, b, n: 40, seg: 6 });
}
export const neckGoggles = (s, C) => { const R = (a) => V(Math.sin(a) * 0.104, 1.437 + 0.028 * -Math.cos(a), Math.cos(a) * 0.104 - 0.002); goggles(s, C, { mid: V(0, 1.418, 0.113), look: V(0, 0.42, 1).normalize(), strap: steps(0.5, TAU - 0.5, 22).map(R), b: CHEST }); };

// --- waist -------------------------------------------------------------------------------------
/** Wrapped sash with soft creases and bright edges. */
export function sash(s, C, { low = 0.992, top = 1.09, col = C.sash, edge = C.gold } = {}) {
  const n = 9; wrap(s, [[low, 0.004], ...steps(low, top, n).map((y, i) => [y, 0.0185 + 0.0035 * Math.sin((i / n) * Math.PI)]), [top, 0.004]], { col, nu: 60, fold: (a, y) => 0.0022 * Math.sin(y * 250 + Math.sin(a) * 2.6 + Math.cos(a * 2)) });
  if (edge) for (const y of [low + 0.005, top - 0.005]) wrap(s, [[y - 0.0032, 0.018], [y - 0.0022, 0.0222], [y + 0.0022, 0.0222], [y + 0.0032, 0.018]], { col: edge, mat: M.braid, nu: 48 });
}
export const belt = (s, C, { y = 1.04, w = 0.02, o = 0.0255, col = C.leather, tilt = 0 } = {}) => { wrap(s, [[y - w, o - 0.006], [y - w, o], [y + w, o], [y + w, o - 0.006]], { col, mat: M.leather, tilt, nu: 48 }); for (const d of [-1, 1]) wrap(s, [[y + d * (w - 0.0045) - 0.001, o + 0.0002], [y + d * (w - 0.0045), o + 0.0012], [y + d * (w - 0.0045) + 0.001, o + 0.0002]], { col: C.leatherD, mat: M.leather, tilt, nu: 48 }); };
/** Square frame buckle with a tongue, for straps. n: outward direction. */
export function buckle(s, p, n, w, h, col, mat, b) {
  const X = V(0, 1, 0).cross(n).normalize(), Y = V().crossVectors(n, X), c = (x, y) => p.clone().addScaledVector(X, x * w).addScaledVector(Y, y * h).addScaledVector(n, 0.002), q = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
  q.forEach((a, i) => s.lock([a, a.clone().lerp(q[(i + 1) % 4], 0.5), q[(i + 1) % 4]], () => [0.0022, 0.0022], { col, mat, b, n: 2, seg: 5, up: n })); s.lock([c(-1, 0), c(0, 0).addScaledVector(n, 0.0025), c(1, 0)], () => [0.0015, 0.0015], { col, mat, b, n: 3, seg: 4, up: n });
}
/** The ranger's crest: two curled horns over a seed. */
export function crest(s, C, { y = 1.041, o = 0.03 } = {}) {
  const p = trunk(0, y, o), g = { col: C.gold, mat: M.brass, b: spineAt(y) }, A = (x, h, z = 0) => p.clone().add(V(x, h, z));
  s.lock([A(0, 0.024, 0.002), A(0, 0.008, 0.007), A(0, -0.012, 0.007), A(0, -0.041, 0.001)], (t) => [0.0155 * Math.sin(Math.PI * Math.min(1, 0.24 + t * 0.78)) + 0.0004, 0.006 * (1 - t * 0.7)], { ...g, n: 12, seg: 10, up: V(0, 0, -1) });
  for (const sd of [1, -1]) { s.lock([A(sd * 0.007, 0.0, 0.004), A(sd * 0.028, 0.004, 0.005), A(sd * 0.046, 0.018, 0), A(sd * 0.051, 0.037, -0.007), A(sd * 0.04, 0.046, -0.006)], (t) => [0.0072 * (1 - t * 0.86), 0.0052 * (1 - t * 0.8)], { ...g, n: 18, seg: 7, up: V(0, 0, -1) }); s.lock([A(sd * 0.01, -0.004, 0.003), A(sd * 0.027, -0.014, 0.003), A(sd * 0.037, -0.027, -0.002)], (t) => [0.0045 * (1 - t * 0.85), 0.0036 * (1 - t * 0.8)], { ...g, n: 9, seg: 6, up: V(0, 0, -1) }); }
  s.disc(A(0, 0.002, 0.0115), V(0, 0, 1), 0.0075, 0.003, C.sash, M.glass, g.b, 12, 0.003);
}

// How the lower edge of a garment follows the legs: in front it is pushed up by a raised thigh, behind by a trailing one.
const SX = spline([[0.6, 0.234], [0.71, 0.213], [0.78, 0.203], [0.85, 0.194], [0.92, 0.184], [0.96, 0.174], [0.995, 0.165]]), SZ = spline([[0.6, 0.192], [0.71, 0.171], [0.78, 0.161], [0.85, 0.151], [0.92, 0.14], [0.96, 0.131], [0.995, 0.121]]);
function skirtAt(a, y) {
  const hi = smooth(0.85, 0.955, y), f = smooth(-0.35, 0.35, Math.cos(a)), l = smooth(-0.5, 0.5, Math.sin(a)), k = 1 - hi + 1e-3;
  return [['hips', hi], ['skirtFL', f * l * k], ['skirtFR', f * (1 - l) * k], ['skirtBL', (1 - f) * l * k], ['skirtBR', (1 - f) * (1 - l) * k]].sort((p, q) => q[1] - p[1]).slice(0, 4);
}
/** Part of a skirt between two angles. cut(u): how much shorter it is there (u 0..1 across). */
export function skirt(s, C, { from, to, top = 0.997, low = 0.71, pleats = 9, depth = 0.006, col = C.main, dark = C.mainD, hem = C.hem, trim = C.gold, wide = 1, cut = null, mat = M.cloth, o = 0 }) {
  const cols = []; for (let i = 0; i < pleats; i++) for (const [f, h] of [[0, 0], [0.42, 0.6], [0.84, 1]]) cols.push([(i + f) / pleats, h]); cols.push([1, 0]);
  const c = paint(col), d = paint(dark), e = paint(hem || col), g = paint(trim || col), rows = [[0], [0.06], [0.14], [0.24], [0.36], [0.5], [0.66], [0.82, 0], [0.82, 1], [0.85, 1], [0.85, 2], [0.985, 2], [1, 2], [1, 3]];
  s.sheet(rows.map(([t, k = 0]) => cols.map(([u, h]) => {
    const a = lerp(from, to, u), y = lerp(top, low + (cut ? cut(u) : 0), t) + 0.006 * Math.sin(a * 3) * t, q = o + depth * (h - 0.5) * smooth(0, 0.3, t) - (k === 3 ? 0.006 : 0) + (k === 1 && trim ? 0.0012 : 0), v = k === 1 ? g : k > 1 ? e : c;
    return s.v(V(Math.sin(a) * (lerp(SX(0.96), SX(y), wide) + q), y, Math.cos(a) * (lerp(SZ(0.96), SZ(y), wide) + q) - 0.004), k === 1 && trim ? v : v.clone().lerp(k > 1 ? v.clone().multiplyScalar(0.55) : d, 0.75 * (1 - h) * smooth(0, 0.25, t)), k === 1 && trim ? M.braid : mat, skirtAt(a, y));
  })));
}
/** Two sash ends with tassels that swing from a knot on the left hip. */
export function sashTails(s, C, { col = C.sash } = {}) {
  const a0 = 2.02, n = V(Math.sin(a0), 0, Math.cos(a0)), K = trunk(a0, 1.04, 0.034);
  s.ball(K, { x: 0.021, y: 0.019, z: 0.021 }, col, M.cloth, HIP, 8); for (const [d, l] of [[0.5, 0.05], [-0.55, 0.045]]) { const X = V(Math.cos(a0), 0, -Math.sin(a0)).multiplyScalar(Math.sign(d)); s.lock([K.clone(), K.clone().addScaledVector(X, l * 0.6).add(V(0, 0.022, 0)).addScaledVector(n, 0.006), K.clone().addScaledVector(X, l).add(V(0, 0, 0)).addScaledVector(n, 0.005), K.clone().addScaledVector(X, l * 0.5).add(V(0, -0.016, 0)), K.clone()], (t) => [0.0135 * (0.45 + 0.55 * Math.sin(t * Math.PI)), 0.0045], { col, mat: M.cloth, b: HIP, n: 14, seg: 8, up: n.clone().negate() }); }
  for (const [k, w, bias] of [['F', 0.03, 0], ['B', 0.025, 0.35]]) {
    const p = [K.clone().addScaledVector(n, -0.004), at3(`flap${k}1`).lerp(at3(`flap${k}2`), 0.45).addScaledVector(n, 0.012), at3(`flap${k}2`).addScaledVector(n, 0.004), at3(`flap${k}2`).lerp(at3(`flap${k}E`), 0.55), at3(`flap${k}E`)], b = (t) => (t < 0.46 ? [['hips', Math.max(0, 1 - t * 9)], [`flap${k}1`, 1]] : [[`flap${k}1`, Math.max(0, 1 - (t - 0.46) * 6)], [`flap${k}2`, Math.min(1, (t - 0.42) * 6)]]), up = n.clone().negate(), c = paint(col), dk = paint(C.sashD);
    s.lock(p, (t) => [w * lerp(0.45, 1.12, smooth(0, 0.5, t)) * (1 + 0.05 * Math.sin(t * 19 + bias * 9)), 0.0042 + 0.0025 * Math.sin(t * 8 + bias * 6) ** 2], { col: c.clone().lerp(dk, bias * 0.6), col2: c.clone().lerp(dk, bias), mat: M.cloth, n: 22, seg: 10, up, b });
    const cur = new THREE.CatmullRomCurve3(p), X = V(Math.cos(a0), 0, -Math.sin(a0)), E = [[`flap${k}2`, 1]];
    for (const [q, h] of [[0.9, 0.006], [0.955, 0.0035]]) { const m = cur.getPoint(q); s.lock([-1, -0.5, 0, 0.5, 1].map((u) => m.clone().addScaledVector(X, u * w * 1.16)), () => [h, 0.0062], { col: C.gold, mat: M.braid, b: E, n: 6, seg: 6, up: n }); }
    const e = cur.getPoint(1), r = rng(k.charCodeAt(0)); for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, q = e.clone().addScaledVector(X, u * w * 1.06); s.lock([q.clone().add(V(0, 0.008, 0)), q.clone().add(V(0, -0.022, 0)).addScaledVector(n, 0.003), q.clone().add(V((r() - 0.5) * 0.012, -0.05 - r() * 0.012, 0))], (t) => [0.0046 * (1 - t * 0.35), 0.0036 * (1 - t * 0.3)], { col: C.goldD, col2: C.gold, mat: M.cloth, b: E, n: 4, seg: 5, up: n }); }
  }
}

// --- arms --------------------------------------------------------------------------------------
export const armOf = (sd) => { const n = sd > 0 ? 'L' : 'R'; return { a: `arm${n}`, f: `fore${n}`, h: `hand${n}`, g: `fing${n}`, e: `tip${n}`, c: `clav${n}`, X: (x) => x * sd, ring: (x, y, r, b, k = 1, z = -0.004, extra = {}) => ({ c: [x * sd, y, z], rx: r, rz: r * k, b, ...extra }) }; };
/** The arm itself, as far up as top: shoulder cap, biceps in front, triceps behind, a full forearm that flattens into the wrist. */
export function arm(s, sd, col, mat, top = 2) {
  const { a, f, h, c, ring } = armOf(sd), A = [[a, 1]], F = [[f, 1]];
  s.loft([ring(0.114, 1.42, 0.03, CHEST), ring(0.138, 1.414, 0.05, [[c, 0.6], [a, 0.4]]), ring(0.163, 1.392, 0.057, [[a, 0.85], [c, 0.15]], 1.04), ring(0.175, 1.345, 0.0515, A, 1.06), ring(0.183, 1.275, 0.0455, A, 1.12, 0.001), ring(0.189, 1.21, 0.0415, A, 1.1), ring(0.194, 1.158, 0.0375, [[a, 0.85], [f, 0.15]], 1.03), ring(0.196, 1.125, 0.0372, [[a, 0.5], [f, 0.5]], 1.04, -0.006), ring(0.199, 1.088, 0.0405, [[a, 0.15], [f, 0.85]], 1.08, -0.002), ring(0.201, 1.04, 0.0415, F, 1.08, 0), ring(0.203, 0.98, 0.0355, F, 1.06), ring(0.205, 0.92, 0.0275, F, 1.18), ring(0.206, 0.88, 0.0235, [[f, 0.5], [h, 0.5]], 1.3)].filter((r) => r.c[1] < top), { seg: 20, col, mat });
}
/** Hand with a tapered palm and fingers in three segments. glove: null, 'half' (bare fingertips) or 'full'. */
export function hand(s, C, sd, glove) {
  const { f, h, g, e, X, ring } = armOf(sd), bare = glove !== 'full', skin = bare ? C.skin : C.glove, sk = bare ? M.skin : M.leather;
  const palm = (o, col, mat, to = 0.787) => s.loft([ring(0.206, 0.905, 0.0265 + o, [[f, 0.7], [h, 0.3]], 1.2, 0), ring(0.207, 0.878, 0.0235 + o, [[h, 1]], 1.32, 0.001), { c: [X(0.209), 0.85, 0.004], rx: 0.0185 + o, rz: 0.0375 + o, e: 2.6, b: [[h, 1]] }, { c: [X(0.21), 0.82, 0.006], rx: 0.0165 + o, rz: 0.0425 + o, e: 2.8, b: [[h, 1]] }, { c: [X(0.21), to, 0.005], rx: 0.0135 + o, rz: 0.0395 + o, e: 3, b: [[h, 0.6], [g, 0.4]] }], { seg: 18, col, mat, capB: true });
  palm(0, skin, sk, 0.802); if (glove) palm(0.0024, C.glove, M.leather, 0.792);
  for (let i = 0; i < 4; i++) {
    const z = 0.0335 - i * 0.0192, len = [0.071, 0.079, 0.074, 0.058][i], curl = 0.006 + i * 0.0028, sp = (1.5 - i) * 0.0022, w = [0.0088, 0.0092, 0.0088, 0.0078][i];
    const pts = [V(X(0.21), 0.8, z), V(X(0.2095 - curl * 0.25), 0.797 - len * 0.34, z + sp * 0.5), V(X(0.2075 - curl), 0.797 - len * 0.68, z + sp), V(X(0.203 - curl * 2.1), 0.797 - len, z + sp)];
    const fb = (t) => (t < 0.36 ? [[g, 1]] : t < 0.52 ? [[g, 1 - (t - 0.36) / 0.16], [e, (t - 0.36) / 0.16 + 1e-3]] : [[e, 1]]), fat = (t) => 1 - t * 0.22 + 0.07 * Math.exp(-(((t - 0.45) / 0.09) ** 2));
    s.lock(pts, (t) => [w * fat(t) * tipped(t), w * 1.02 * fat(t) * tipped(t)], { col: skin, mat: sk, b: fb, n: 12, seg: 8, up: V(1, 0, 0) });
    if (glove) s.lock([pts[0], pts[1], pts[1].clone().lerp(pts[2], bare ? 0.35 : 0.9)], (t) => [(w + 0.0017) * (t > 0.93 ? 0.93 : 1), (w + 0.0017) * (t > 0.93 ? 0.93 : 1)], { col: C.glove, mat: M.leather, b: (t) => fb(t * (bare ? 0.42 : 0.6)), n: 7, seg: 8, up: V(1, 0, 0) });
  }
  const th = [V(X(0.205), 0.862, 0.026), V(X(0.2), 0.84, 0.047), V(X(0.193), 0.815, 0.059), V(X(0.186), 0.787, 0.061)];
  s.lock(th, (t) => [0.0135 * (1 - t * 0.38) * tipped(t), 0.0122 * (1 - t * 0.36) * tipped(t)], { col: skin, mat: sk, b: [[h, 1]], n: 11, seg: 9 });
  if (glove) s.lock([th[0], th[1], th[1].clone().lerp(th[2], 0.55)], (t) => [0.0152 * (1 - t * 0.2), 0.0138 * (1 - t * 0.2)], { col: C.glove, mat: M.leather, b: [[h, 1]], n: 6, seg: 9 });
}
const star = (s, p, n, r, col, b, spin = 0) => { const X = V(0, 1, 0).cross(n).normalize(), Y = V().crossVectors(n, X), c = p.clone().addScaledVector(n, 0.0026); s.sheet([Array.from({ length: 9 }, () => s.v(c, col, M.braid, b)), Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * TAU + spin, q = i % 2 ? r * 0.36 : r; return s.v(p.clone().addScaledVector(X, Math.cos(a) * q).addScaledVector(Y, Math.sin(a) * q).addScaledVector(n, 0.0006), col, M.braid, b); })]); };
/** Full quilted sleeve that balloons above the elbow, sewn with gold stars. */
export function puff(s, C, sd, { col = C.main, line = C.mainD, stars = C.gold, size = 1 } = {}) {
  const { a, c, X } = armOf(sd), R = spline([[1.196, 0.043], [1.206, 0.052], [1.225, 0.066], [1.255, 0.079], [1.295, 0.0865], [1.335, 0.0865], [1.37, 0.08], [1.4, 0.068], [1.422, 0.05], [1.434, 0.03]]), cx = spline([[1.196, 0.189], [1.255, 0.1845], [1.335, 0.172], [1.4, 0.15], [1.434, 0.126]]), B = (y) => (y > 1.38 ? [[a, 0.5], [c, 0.5]] : y > 1.34 ? [[a, 0.75], [c, 0.25]] : [[a, 1]]);
  const P = (q, y, o = 0) => { const r = R(y) * size + o, soft = 1 + 0.03 * Math.cos(q * 6 + y * 88) * Math.cos(q * 6 - y * 88) + 0.045 * smooth(1.25, 1.2, y) * Math.sin(q * 15); return V(X(cx(y)) + Math.sin(q) * r * soft, y, Math.cos(q) * r * soft * 1.04 - 0.004); }, c1 = paint(col), c2 = paint(line);
  s.sheet([...steps(1.196, 1.434, 24)].map((y) => Array.from({ length: 49 }, (_, i) => { const q = ((i % 48) / 48) * TAU, k = Math.cos(q * 6 + y * 88) * Math.cos(q * 6 - y * 88); return s.v(P(q, y), c1.clone().lerp(c2, 0.5 * (1 - smooth(-0.9, 0.1, k)) + 0.5 * smooth(1.232, 1.2, y)), M.cloth, B(y)); })));
  if (stars) for (const [j, y] of [1.392, 1.3563, 1.3206, 1.2849, 1.2492].entries()) for (let i = 0; i < 12; i++) { const q = ((i + (j % 2) * 0.5) / 12) * TAU; if (Math.sin(q) * sd < -0.45) continue; const p = P(q, y, 0.0006), n = P(q + 0.02, y).sub(P(q - 0.02, y)).cross(P(q, y + 0.004).sub(P(q, y - 0.004))).normalize(); if (n.x * Math.sin(q) + n.z * Math.cos(q) < 0) n.negate(); star(s, p, n, 0.0098, stars, B(y)); }
}
/** Sleeve down to the wrist with folds gathered at the elbow. cuff: colour of a turned end. */
export function sleeve(s, C, sd, { col = C.under, fat = 1, from = 1.24, cuff = null, end = 0.95 } = {}) {
  const { a, f, c, ring } = armOf(sd), A = [[a, 1]], F = [[f, 1]], K = (x) => x * fat, all0 = end;
  const all = [[1.426, ring(0.108, 1.436, 0.034, CHEST)], [1.42, ring(0.136, 1.428, 0.055, [[c, 0.7], [a, 0.3]], 1.02)], [1.402, ring(0.153, 1.405, 0.0625, [[c, 0.5], [a, 0.5]], 1.03)], [1.37, ring(0.168, 1.372, 0.0635, A, 1.05)], [1.3, ring(0.179, 1.3, K(0.0555), A, 1.05, -0.004, { f: folds(0.025, 3, 1) })], [1.23, ring(0.186, 1.23, K(0.0505), A, 1.06, -0.005, { f: folds(0.045, 3, 2.1) })], [1.185, ring(0.191, 1.185, K(0.0495), A, 1.06, -0.007, { f: folds(0.045, 4, 3) })], [1.155, ring(0.195, 1.155, K(0.0485), [[a, 0.8], [f, 0.2]], 1.08, -0.006, { f: folds(0.05, 4, 4.4) })], [1.128, ring(0.197, 1.128, K(0.0505), [[a, 0.5], [f, 0.5]], 1.1, -0.008, { f: folds(0.05, 4, 0.3) })], [1.1, ring(0.199, 1.1, K(0.0485), [[a, 0.2], [f, 0.8]], 1.08, -0.004, { f: folds(0.045, 4, 1.8) })], [1.065, ring(0.2, 1.065, K(0.0485), F, 1.05, -0.002, { f: folds(0.03, 3, 2.6) })], [1.02, ring(0.202, 1.02, K(0.045), F, 1.03, 0, { f: folds(0.02, 3, 0.6) })], [end, ring(lerp(0.198, 0.204, smooth(1.1, 0.95, end)), end, K(lerp(0.0455, 0.042, smooth(1.08, 0.95, end))), end > 1.1 ? [[a, 0.3], [f, 0.7]] : F, 1.03, 0)]].filter(([y]) => y <= from + 0.03 && (y >= end + 0.015 || y === all0)).map(([, r]) => r);
  s.loft(all, { seg: 24, col, mat: M.cloth, capA: from > 1.4 }); if (cuff) s.loft([[end + 0.03, 0.0445], [end + 0.028, 0.049], [end, 0.051], [end - 0.004, 0.049], [end - 0.002, 0.03]].map(([y, r]) => ring(lerp(0.198, 0.204, smooth(1.1, 0.95, end)), y, K(r * lerp(1.1, 1, smooth(1.08, 0.95, end))), F, 1.03, 0)), { seg: 24, col: cuff, mat: M.cloth });
}
/** Short sleeve that ends in a rolled cuff. */
export function shortSleeve(s, C, sd, { col = C.main, cuff = C.mainD } = {}) {
  const { a, c, ring } = armOf(sd), A = [[a, 1]];
  s.loft([ring(0.108, 1.436, 0.034, CHEST), ring(0.136, 1.428, 0.055, [[c, 0.7], [a, 0.3]], 1.02), ring(0.153, 1.405, 0.0635, [[c, 0.5], [a, 0.5]], 1.03), ring(0.168, 1.372, 0.0655, A, 1.04), ring(0.178, 1.33, 0.0625, A, 1.05, -0.004, { f: folds(0.025, 3, 1) }), ring(0.184, 1.285, 0.0605, A, 1.07, -0.003, { f: folds(0.03, 4, 2.4) })], { seg: 24, col, mat: M.cloth, capA: true });
  s.loft([[1.292, 0.0595], [1.288, 0.0645], [1.27, 0.0665], [1.252, 0.0645], [1.248, 0.0585], [1.256, 0.05]].map(([y, r], i) => ring(0.1845, y, r, A, 1.08, -0.002, { f: folds(0.02, 3, 2.4 + i * 0.2) })), { seg: 24, col: cuff, mat: M.cloth });
}
/** Strap with a buckle round the arm at height y. */
export function armStrap(s, C, sd, y, r, { w = 0.0095, col = C.leather, turn = 0.9 } = {}) {
  const { a, f, X, ring } = armOf(sd), x = lerp(0.206, 0.183, smooth(0.89, 1.28, y)), t = smooth(1.16, 1.09, y), b = [[a, 1 - t], [f, t]], q = turn; s.loft([[w, -0.003], [w * 0.9, 0], [-w * 0.9, 0], [-w, -0.003]].map(([d, o]) => ring(x, y + d, r + o, b, 1.06)), { seg: 24, col, mat: M.leather });
  const n = V(Math.sin(q) * sd, 0, Math.cos(q)); buckle(s, V(X(x), y, -0.004).add(V(n.x * (r + 0.0005), 0, n.z * r * 1.06)), n, 0.0085, w * 1.15, C.steel, M.steel, b);
}
/** Stiff leather guard from wrist to elbow, flared at the top, with rivets and a ridge along the outside. */
export function bracer(s, C, sd, { col = C.bracer, edge = C.gold, mat = M.leather } = {}) {
  const { f, X } = armOf(sd), F = [[f, 1]], R = spline([[0.886, 0.0365], [0.9, 0.0375], [0.935, 0.0415], [0.98, 0.0468], [1.03, 0.0515], [1.075, 0.0555], [1.105, 0.0605]]), cx = (y) => lerp(0.2065, 0.199, smooth(0.89, 1.1, y)), out = sd > 0 ? 0.95 : -0.95, hump = (q) => bell(Math.atan2(Math.sin(q - out), Math.cos(q - out)), 0.5);
  const P = (q, y, o = 0) => { const r = R(y) + o + 0.0035 * hump(q), back = y > 1.07 ? 0.022 * smooth(1.07, 1.105, y) * Math.max(0, -Math.cos(q)) : 0; return V(X(cx(y)) + Math.sin(q) * r, y + back, Math.cos(q) * r * 1.07 - 0.002); }, ring = (y, o, c = col) => Array.from({ length: 33 }, (_, i) => s.v(P(((i % 32) / 32) * TAU, y, o), c, mat, F));
  s.sheet([ring(0.886, -0.007), ring(0.886, 0), ...steps(0.9, 1.105, 9).map((y) => ring(y, 0)), ring(1.105, -0.008), ring(1.07, -0.008)]);
  for (const y of [0.892, 1.098]) s.sheet([[-0.005, 0.0004], [-0.004, 0.0024], [0.004, 0.0024], [0.005, 0.0004]].map(([d, o]) => Array.from({ length: 33 }, (_, i) => s.v(P(((i % 32) / 32) * TAU, y + d, o), edge || col, edge ? M.brass : mat, F))));
  const dot = (q, y, r = 0.0052) => { const p = P(q, y, 0.001); s.disc(p, V(Math.sin(q), 0, Math.cos(q)), r, 0.0025, C.steel, M.steel, F, 8, 0.0028); }; for (const [dq, y] of [[0.62, 1.07], [-0.62, 1.07], [0.62, 0.99], [-0.62, 0.99], [0.55, 0.92], [-0.55, 0.92]]) dot(out + dq, y);
  for (const d of [-0.34, 0.34]) s.lock(steps(0.905, 1.09, 6).map((y) => P(out + d * lerp(0.75, 1.15, (y - 0.9) / 0.2), y, 0.0012)), () => [0.0013, 0.0011], { col: C.leatherD, mat: M.leather, b: F, n: 12, seg: 4, up: V(sd, 0, 1) });
  for (const y of [0.945, 1.035]) { s.sheet([[-0.008, 0.0005], [-0.007, 0.0036], [0.007, 0.0036], [0.008, 0.0005]].map(([d, o]) => Array.from({ length: 25 }, (_, i) => s.v(P(out + 0.75 + (i / 24) * (TAU - 1.5), y + d, o), C.leatherD, M.leather, F)))); const q = out + 1.15, n = V(Math.sin(q), 0, Math.cos(q)); buckle(s, P(q, y, 0.004), n, 0.008, 0.0088, C.steel, M.steel, F); }
}
/** Overlapping plates that wrap the shoulder. rows: [from, to, size, flare, width] as angles from the top. */
export function pauldron(s, C, sd, { rows = [[1.66, 2.02, 0.104, 0.014, 1.5], [1.14, 1.74, 0.1, 0.009, 1.62], [0.1, 1.24, 0.0965, 0.007, 1.78]], col = C.steel, mat = M.steel, rim = C.gold, pad = C.leather, mark = true } = {}) {
  const { a, c, X, ring } = armOf(sd), A = [[a, 1]], up = [[c, 0.6], [a, 0.4]], lo = [[a, 0.85], [c, 0.15]], W = [A, lo, up];
  s.loft([ring(0.132, 1.44, 0.05, [[c, 0.8], [a, 0.2]]), ring(0.15, 1.425, 0.07, up), ring(0.163, 1.385, 0.08, [[a, 0.7], [c, 0.3]]), ring(0.172, 1.335, 0.077, A), ring(0.174, 1.322, 0.064, A)], { seg: 20, col: pad, mat: M.leather });
  const on = (t, ph, r) => { const q = Math.sin(ph) * r; return V(X(0.146 + Math.cos(t) * q * 1.02), 1.378 + Math.cos(ph) * r * 1.02, -0.005 + Math.sin(t) * q * 1.12); };
  rows.forEach(([p0, p1, R, flare, wide], i) => { s.plate((u, v) => { const t = (u - 0.5) * 2 * wide; return on(t, lerp(p0, p1, v), R + flare * v * v + 0.004 * bell(t, 0.2)); }, { nu: 22, nv: 6, th: 0.006, col, mat, rim, ax: V(X(0.146), 1.37, 0), b: W[i] }); for (const t of [-wide * 0.8, wide * 0.8]) { const p = on(t, lerp(p0, p1, 0.55), R + flare * 0.3 + 0.002); s.disc(p, p.clone().sub(V(X(0.146), 1.378, -0.005)), 0.0058, 0.003, rim, M.brass, W[i], 8, 0.003); } });
  if (mark) { // a sprout of three leaves
    const top = rows.length - 1, [p0, p1, R, fl] = rows[top], put = (x, y, o) => { const v = clamp01((y - p0) / (p1 - p0)); return on(x, y, R + fl * v * v + 0.004 * bell(x, 0.2) + o); };
    for (const [x0, y0, dir, L, w] of [[0, 0.98, 0, 0.46, 0.12], [0.03, 1.0, 1, 0.4, 0.105], [-0.03, 1.0, -1, 0.4, 0.105]]) s.sheet(steps(0, 1, 8).map((t) => [-1, 0, 1].map((k) => { const ang = dir * lerp(0.75, 1.35, t), cx = x0 + Math.sin(ang) * L * t * 1.1, cy = y0 - Math.cos(ang) * L * t, wd = w * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.8; return s.v(put(cx + Math.cos(ang) * wd * k, cy + Math.sin(ang) * wd * k, k ? 0.0012 : 0.0042), C.gold, M.brass, W[top]); })));
    s.lock([[0, 1.0], [0.01, 1.1], [0.0, 1.19]].map(([x, y]) => put(x, y, 0.0025)), () => [0.0028, 0.0018], { col: C.gold, mat: M.brass, b: W[top], n: 6, seg: 5, up: V(X(1), 0, 0) });
  }
}

// --- legs --------------------------------------------------------------------------------------
export const legOf = (sd) => { const n = sd > 0 ? 'L' : 'R'; return { t: `thigh${n}`, k: `shin${n}`, f: `foot${n}`, o: `toe${n}`, X: (x) => x * sd, ring: (x, y, r, b, kz = 1, z = 0, extra = {}) => ({ c: [x * sd, y, z], rx: r, rz: r * kz, b, ...extra }) }; };
/** Trousers down to the boot. loose: 0 close to the leg .. 1 baggy. low: where they end. */
export function trousers(s, C, sd, { col = C.legs, loose = 0.5, low = 0.372, mat = M.cloth } = {}) {
  const { t, k, ring } = legOf(sd), T = [[t, 1]], K = [[k, 1]], fo = (q, m, p) => ({ f: folds(q * (0.4 + loose), m, p + (sd > 0 ? 0 : 1.3)) }), w = (r, tight) => lerp(tight, r, loose);
  const rows = [ring(0.078, 0.935, 0.074, [['hips', 0.8], [t, 0.2]], 1.28, -0.004), ring(0.084, 0.88, 0.0905, [['hips', 0.35], [t, 0.65]], 1.14, -0.004), ring(0.088, 0.82, w(0.0935, 0.091), T, 1.07, 0, fo(0.012, 3, 0)), ring(0.091, 0.755, w(0.0905, 0.0845), T, 1.05, 0, fo(0.02, 3, 1)), ring(0.094, 0.69, w(0.0865, 0.077), T, 1.05, 0.001, fo(0.026, 3, 2)), ring(0.096, 0.63, w(0.083, 0.0695), T, 1.04, 0.002, fo(0.035, 4, 3)), ring(0.097, 0.585, w(0.077, 0.0635), [[t, 0.9], [k, 0.1]], 1.05, 0.002, fo(0.045, 4, 4.2)), ring(0.098, 0.545, w(0.078, 0.0605), [[t, 0.72], [k, 0.28]], 1.05, 0.001, fo(0.05, 4, 5)), ring(0.098, 0.505, w(0.074, 0.059), [[t, 0.5], [k, 0.5]], 1.08, 0.002, fo(0.05, 4, 0.4)), ring(0.099, 0.468, w(0.079, 0.0575), [[t, 0.25], [k, 0.75]], 1.05, -0.004, fo(0.05, 4, 1.5)), ring(0.1, 0.43, w(0.084, 0.0585), K, 1.05, -0.008, fo(0.05, 5, 2.4)), ring(0.1, 0.398, w(0.082, 0.0585), K, 1.05, -0.009, fo(0.045, 5, 3)), ...[[0.345, 0.074, 0.0575], [0.29, 0.0675, 0.0525], [0.235, 0.06, 0.046], [0.19, 0.0535, 0.0415], [0.155, 0.05, 0.039]].map(([y, r, q], i) => ring(0.1, y, w(r, q), K, 1.08, -0.011, fo(0.03, 5, 3.4 + i)))].filter((r) => r.c[1] > low), last = rows.at(-1);
  rows.push({ ...last, c: [last.c[0], low + 0.006, last.c[2]], rx: last.rx * 0.9, rz: last.rz * 0.9 }, { ...last, c: [last.c[0], low, last.c[2]], rx: last.rx * 0.7, rz: last.rz * 0.7 }); s.loft(rows, { seg: 30, col, mat });
}
/** Leg without cloth, from under the trousers to the ankle. */
export function bareLeg(s, C, sd, top = 0.53) { const { t, k, f, ring } = legOf(sd), K = [[k, 1]]; s.loft([ring(0.093, 0.72, 0.078, [[t, 1]], 1.05, 0.001), ring(0.095, 0.65, 0.0705, [[t, 1]], 1.05, 0.002), ring(0.097, 0.585, 0.061, [[t, 0.9], [k, 0.1]], 1.06, 0.003), ring(0.098, 0.52, 0.0565, [[t, 0.6], [k, 0.4]], 1.1, 0.005), ring(0.099, 0.47, 0.0535, [[t, 0.2], [k, 0.8]], 1.06, 0), ring(0.1, 0.4, 0.0555, K, 1.08, -0.01), ring(0.1, 0.32, 0.0525, K, 1.1, -0.014), ring(0.1, 0.24, 0.0435, K, 1.1, -0.012), ring(0.1, 0.17, 0.0365, K, 1.12, -0.011), ring(0.1, 0.11, 0.0345, [[k, 0.5], [f, 0.5]], 1.25, -0.008), ring(0.101, 0.08, 0.036, [[f, 1]], 1.4, -0.004)].filter((r) => r.c[1] < top), { seg: 20, col: C.skin, mat: M.skin }); }
export function thighStrap(s, C, sd, y = 0.655, { col = C.leather, r = 0.0865 } = {}) {
  const { t, X, ring } = legOf(sd), T = [[t, 1]]; s.loft([[0.0125, 0], [0.011, 0.0045], [-0.011, 0.0042], [-0.0125, 0]].map(([d, o]) => ring(0.095, y + d, r + o, T, 1.05)), { seg: 26, col, mat: M.leather });
  const q = 0.35 * sd, n = V(Math.sin(q), 0, Math.cos(q)); buckle(s, V(X(0.095) + n.x * (r + 0.005), y, n.z * (r + 0.005) * 1.05), n, 0.011, 0.0135, C.steel, M.steel, T);
}
/** Big knee guard: a domed cap between two flared, gold-edged collars, with leather flaps below. */
export function knee(s, C, sd, { col = C.steel, mat = M.steel, trim = C.gold, flaps = C.flap || C.leather } = {}) {
  const { t, k, X } = legOf(sd), R = spline([[0.412, 0.0915], [0.432, 0.0865], [0.452, 0.0845], [0.505, 0.0955], [0.555, 0.0865], [0.575, 0.0875], [0.604, 0.0965]]), b = (y) => [[t, lerp(0.34, 0.66, smooth(0.44, 0.57, y))], [k, lerp(0.66, 0.34, smooth(0.44, 0.57, y))]];
  const P = (q, y, o = 0) => { const e = Math.cos(q), r = R(y) + o + 0.0085 * bell(q, 0.16) * smooth(0.6, 0.5, Math.abs(y - 0.505) * 12); return V(X(0.098) + Math.sin(q) * r, y + 0.02 * (1 - e) * (y > 0.505 ? -1 : 1) * 0.6, 0.004 + Math.cos(q) * r * 1.06); };
  const part = (y0, y1, w, o, c, m, rim, nv = 5) => s.plate((u, v) => P((u - 0.5) * 2 * w, lerp(y0, y1, v), o), { nu: 20, nv, th: 0.006, col: c, mat: m, rim, ax: V(X(0.098), 0.505, 0), b: (u, v) => b(lerp(y0, y1, v)) });
  part(0.448, 0.562, 1.36, 0, col, mat, C.steelD, 8); part(0.556, 0.604, 1.42, 0.004, col, mat, trim, 4); part(0.412, 0.454, 1.42, 0.004, col, mat, trim, 4);
  for (const y of [0.566, 0.446]) s.sheet([[-0.0075, 0.0055], [-0.006, 0.0085], [0.006, 0.0085], [0.0075, 0.0055]].map(([d, o]) => Array.from({ length: 29 }, (_, i) => { const q = lerp(-1.36, 1.36, i / 28), z = 0.004 * Math.abs(((i / 28) * 9) % 1 - 0.5) * 2; return s.v(P(q, y + d + (y > 0.5 ? -1 : 1) * z * (Math.sign(d) === (y > 0.5 ? -1 : 1) ? 1.3 : 0), o), trim, M.brass, b(y)); })));
  s.lock(steps(-0.95, 0.95, 8).map((q) => P(q, 0.505, 0.002)), (u) => [0.0022, 0.0016 * Math.sin(Math.PI * clamp01(0.05 + u * 0.9))], { col: C.steelD, mat, b: b(0.505), n: 18, seg: 4, up: V(0, 1, 0) });
  for (const y of [0.585, 0.43]) s.loft([[0.009, 0], [0.008, 0.003], [-0.008, 0.003], [-0.009, 0]].map(([d, o]) => ({ c: [X(0.098), y + d, 0], rx: 0.079 + o, rz: 0.083 + o, b: b(y) })), { seg: 22, col: C.leatherD, mat: M.leather });
  if (flaps) for (const [q0, w, L] of [[-0.85, 0.46, 0.115], [0.85, 0.46, 0.115], [0, 0.36, 0.09]]) s.plate((u, v) => { const q = q0 + (u - 0.5) * 2 * w * lerp(1, 1.12, v), r = lerp(0.084, 0.0925, v); return V(X(0.1) + Math.sin(q) * r, 0.432 - v * L * (1 - 0.14 * Math.abs(u - 0.5)), -0.002 + Math.cos(q) * r * 1.04); }, { nu: 5, nv: 4, th: 0.0045, col: q0 ? flaps : C.leather, mat: M.leather, rim: C.leatherD, ax: [X(0.1), 0], b: [[k, 1]] });
}
/** Tall boot, creased at the ankle. high: height of the cuff; cap: colour of a metal toe or null. */
export function boot(s, C, sd, { col = C.boot, sole = '#1b1411', high = 0.4, cap = C.steel, plate = C.plate, strap = C.leather, cuff = true } = {}) {
  const { k, f, o, X, ring } = legOf(sd), K = [[k, 1]], fo = (q, m, p) => ({ f: folds(q, m, p + (sd > 0 ? 0 : 1.3)) });
  const shaft = [ring(0.1, 0.31, 0.0605, K, 1.08, -0.012), ring(0.1, 0.25, 0.0545, K, 1.1, -0.013), ring(0.1, 0.19, 0.0468, K, 1.1, -0.012, fo(0.012, 3, 1)), ring(0.1, 0.155, 0.0442, [[k, 0.9], [f, 0.1]], 1.14, -0.012, fo(0.03, 3, 2.6)), ring(0.1, 0.132, 0.0462, [[k, 0.65], [f, 0.35]], 1.2, -0.01, fo(0.035, 3, 4)), ring(0.101, 0.11, 0.0435, [[k, 0.35], [f, 0.65]], 1.3, -0.006, fo(0.03, 3, 5.2)), ring(0.101, 0.085, 0.044, [[f, 1]], 1.4, -0.004)].filter((r) => r.c[1] < high - 0.03);
  const R = lerp(0.045, 0.0655, smooth(0.15, 0.4, high)); s.loft([ring(0.1, high, R * 0.86, K, 1.05, -0.008), ring(0.1, high + 0.005, R + 0.0035, K, 1.06, -0.009), ...(cuff ? [ring(0.1, high - 0.005, R + 0.0085, K, 1.06, -0.009), ring(0.1, high - 0.036, R + 0.005, K, 1.07, -0.01), ring(0.1, high - 0.04, R, K, 1.07, -0.01)] : [ring(0.1, high - 0.02, R, K, 1.07, -0.01)]), ...shaft], { seg: 26, col, mat: M.leather });
  const secs = [[-0.084, 0.02, 0.05], [-0.077, 0.033, 0.085], [-0.05, 0.0405, 0.118], [-0.01, 0.0425, 0.122], [0.03, 0.0435, 0.105], [0.07, 0.047, 0.083], [0.105, 0.0485, 0.069], [0.14, 0.0455, 0.06], [0.168, 0.038, 0.052], [0.186, 0.026, 0.042], [0.194, 0.012, 0.032], [0.1955, 0.001, 0.02]].map(([z, w, hg]) => ({ z, w, hg, b: z < 0.06 ? [[f, 1]] : z < 0.1 ? [[f, 0.65], [o, 0.35]] : z < 0.12 ? [[f, 0.3], [o, 0.7]] : [[o, 1]] }));
  const shoe = (list, out, y0, y1, c, mat) => s.sheet(list.map((q) => Array.from({ length: 19 }, (_, i) => { const a = ((i % 18) / 18) * TAU, sn = Math.sin(a), cs = Math.cos(a), up = y1 ?? q.hg + out, mid = y0 + 0.014, x = Math.sign(sn) * Math.abs(sn) ** (cs > 0 && y1 == null ? 0.8 : 0.35); return s.v(V(X(0.102) + x * (q.w + out) - sd * 0.004 * smooth(0.06, 0.19, q.z), cs > 0 ? mid + Math.abs(cs) ** 0.85 * (up - mid) : mid - Math.abs(cs) ** 0.5 * (mid - y0), q.z * (1 + out * 2.5)), c, mat, q.b); })));
  shoe(secs, 0, 0.008, null, col, M.leather); shoe(secs, 0.0055, 0.002, 0.02, sole, M.leather); shoe(secs.slice(0, 4).map((q) => ({ ...q, w: q.w - 0.003 })), 0.004, -0.008, 0.012, sole, M.leather);
  const over = (z0, z1, w, off, c, mat, rim, b, nv = 6) => s.plate((u, v) => { const z = lerp(z0, z1, v); let j = 0; while (j < secs.length - 2 && z > secs[j + 1].z) j++; const A = secs[j], B = secs[j + 1], q = clamp01((z - A.z) / (B.z - A.z)), ww = lerp(A.w, B.w, q) + off, hg = lerp(A.hg, B.hg, q) + off, a = (u - 0.5) * 2 * w, sn = Math.sin(a); return V(X(0.102) + Math.sign(sn) * Math.abs(sn) ** 0.8 * ww - sd * 0.004 * smooth(0.06, 0.19, z), 0.022 + Math.max(0, Math.cos(a)) ** 0.85 * (hg - 0.022), z + off * 0.6); }, { nu: 16, nv, th: 0.004, col: c, mat, rim, ax: V(X(0.102), -0.1, (z0 + z1) / 2), b });
  if (cap) { over(0.118, 0.194, 1.52, 0.0042, cap, M.steel, C.gold, [[o, 1]], 8); over(0.072, 0.124, 1.3, 0.0058, cap, M.steel, C.steelD, (u, v) => [[f, 0.45 - v * 0.4], [o, 0.55 + v * 0.4]]); over(-0.083, -0.045, 1.5, 0.004, cap, M.steel, C.gold, [[f, 1]], 4); } else over(0.126, 0.1935, 1.5, 0.0035, paint(col).multiplyScalar(0.72), M.leather, null, [[o, 1]]);
  if (strap) { s.lock([V(X(0.054), 0.03, -0.012), V(X(0.0595), 0.088, 0.012), V(X(0.1), 0.127, 0.028), V(X(0.1425), 0.088, 0.012), V(X(0.149), 0.03, -0.012)], () => [0.0095, 0.0034], { col: strap, mat: M.leather, b: [[f, 1]], n: 16, seg: 5, up: V(0, 0, 1) }); s.disc(V(X(0.1485), 0.07, 0.004), V(sd, 0.3, 0), 0.0115, 0.003, C.steel, M.steel, [[f, 1]], 12, 0.002); }
  if (plate) { // pointed guard on the shin with rivets
    s.plate((u, v) => { const q = (u - 0.5) * 2, y = lerp(0.372, 0.185, v), w = lerp(0.92, 0.12, v ** 1.5) * (1 + 0.2 * Math.sin(v * 9)), a = q * w, r = lerp(0.068, 0.0495, smooth(0.38, 0.18, y)) + 0.003 + 0.004 * bell(q, 0.3); return V(X(0.1) + Math.sin(a) * r, y, -0.011 + Math.cos(a) * r * 1.09); }, { nu: 10, nv: 10, th: 0.004, col: plate, mat: M.dark, rim: C.steelD, ax: [X(0.1), -0.01], b: K }); for (const y of [0.345, 0.3, 0.255]) s.disc(V(X(0.1), y, -0.011 + (lerp(0.068, 0.0495, smooth(0.38, 0.18, y)) + 0.008) * 1.09), V(0, 0, 1), 0.0058, 0.003, C.steel, M.steel, K, 8, 0.003);
  }
}
