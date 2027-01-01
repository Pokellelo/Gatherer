// Pieces that belong to one outfit each: hood and leaf cape, the runner's coat, the diver's gear.
import * as THREE from 'three';
import { M } from './skin.js';
import { HC } from './head.js';
import { armOf, buckle, goggles, legOf, paint, seam, spineAt, steps, trunk } from './clothes.js';
import { lerp, rng, smooth, spline } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, CHEST = [['chest', 1]], HEAD = [['head', 1]], bell = (d, s) => Math.exp(-(d * d) / (s * s));
/** Round cord through points, all of it on the same bones or b(t). */
const cord = (s, pts, r, col, mat, b, o = {}) => s.lock(pts, () => [r, r], { col, mat, b, n: pts.length * 2, seg: 6, up: V(0, 0.3, 1), ...o });
/** Ring in any plane. n: direction it faces. */
const hoop = (s, c, n, rx, ry, r, col, mat, b, seg = 28) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize()); cord(s, Array.from({ length: seg + 1 }, (_, i) => V(Math.cos((i / seg) * TAU) * rx, Math.sin((i / seg) * TAU) * ry, 0).applyQuaternion(q).add(c)), r, col, mat, b, { n: seg + 6 }); };

// --- forest ------------------------------------------------------------------------------------
// The hood as level rings, by height over the middle of the head: half width, reach forwards and back, half the opening.
const HW = spline([[-0.225, 0.142], [-0.19, 0.114], [-0.155, 0.1], [-0.11, 0.101], [-0.05, 0.111], [0.01, 0.1165], [0.06, 0.1155], [0.105, 0.101], [0.138, 0.074], [0.16, 0.038], [0.167, 0.001]]), HF = spline([[-0.225, 0.116], [-0.19, 0.109], [-0.155, 0.1], [-0.11, 0.1], [-0.05, 0.109], [0.01, 0.12], [0.06, 0.129], [0.098, 0.131], [0.125, 0.112], [0.15, 0.07], [0.167, 0.001]]), HB = spline([[-0.225, 0.126], [-0.19, 0.109], [-0.155, 0.1], [-0.11, 0.11], [-0.05, 0.127], [0.01, 0.138], [0.06, 0.141], [0.105, 0.129], [0.138, 0.1], [0.16, 0.055], [0.167, 0.001]]), OPEN = spline([[-0.225, 0.04], [-0.19, 0.14], [-0.155, 0.4], [-0.11, 0.76], [-0.05, 0.97], [0.01, 1.0], [0.05, 0.9]]), ARCH = 0.1;
/** Hood drawn up over the head. The face looks out between its edges, the lower rim lies on the shoulders. */
export function hood(s, C, { col = C.main, dark = C.mainD, trim = C.trim } = {}) {
  const rows = [...steps(-0.225, 0.05, 20), ...[0.85, 0.68, 0.52, 0.37, 0.23, 0.11, 0].map((t) => ARCH - 0.05 * t * t), 0.112, 0.125, 0.138, 0.149, 0.158, 0.164, 0.167], nu = 52, open = (y) => (y >= ARCH ? 0 : y > 0.05 ? 0.9 * Math.sqrt((ARCH - y) / 0.05) : OPEN(y));
  const bones = (y) => { const h = smooth(-0.185, -0.1, y), c = smooth(-0.14, -0.2, y); return [['head', h], ['neck', Math.max(0, 1 - h - c)], ['chest', c]].filter((b) => b[1] > 0.001); };
  const P = (a, y, o = 0) => {
    const sn = Math.sin(a), cs = Math.cos(a), low = smooth(-0.075, -0.16, y), fold = 1 + low * 0.035 * Math.sin(a * 5 + y * 40) + 0.006 * Math.sin(a * 9 + y * 60), roll = 0.007 * low * Math.sin(y * 105 + Math.sin(a * 2) * 1.4), back = Math.abs(a - Math.PI), tip = 0.036 * bell(back, 0.42) * bell(y - 0.1, 0.042);
    return V(HC.x + sn * (HW(y) * fold + roll + o), HC.y + y - 0.022 * bell(back, 0.5) * bell(y - 0.11, 0.05), HC.z - 0.014 * smooth(-0.12, -0.2, y) + cs * ((cs > 0 ? HF(y) : HB(y) + tip) * fold + roll + o));
  };
  const c1 = paint(col), c2 = paint(dark), sheet = (o, tone) => s.sheet(rows.map((y) => { const a0 = open(y), b = bones(y); return Array.from({ length: nu + 1 }, (_, i) => { const a = lerp(a0, TAU - a0, i / nu); return s.v(P(a, y, o), tone(a, y), M.cloth, b); }); }));
  sheet(0, (a, y) => c1.clone().lerp(c2, 0.55 * smooth(-0.07, -0.19, y) * (0.5 + 0.5 * Math.sin(y * 105 + Math.sin(a * 2) * 1.4 + 2)) + 0.25 * bell(Math.abs(a - Math.PI), 0.06))); sheet(-0.006, () => c2.clone().multiplyScalar(0.62));
  // a broad hem along the opening
  const edge = rows.filter((y) => y > -0.176 && y <= ARCH), pts = [...edge.map((y) => [open(y), y]), ...edge.slice(0, -1).reverse().map((y) => [TAU - open(y), y])].map(([a, y]) => [P(a, y, -0.001), y]);
  s.lock(pts.map((p) => p[0]), () => [0.0052, 0.0092], { col: trim, mat: M.cloth, n: pts.length * 2, seg: 8, up: V(0, 0, 1), b: (t) => bones(pts[Math.round(t * (pts.length - 1))][1]) });
  for (const [a, y, t] of [[2.35, 0.075, 0.2], [2.12, 0.07, -0.35], [1.9, 0.055, -0.9]]) leaf(s, (u, v, o) => P(a + u / 0.12 + Math.sin(t) * v / 0.12, y + 0.055 * v / 0.06 * Math.cos(t), 0.004 + o), HEAD, 0.06, 0.016, C.leaves[Math.floor(s.r() * C.leaves.length)], s.r);
  return P;
}

/** One leaf lying on a surface: at(u across, v along, lift) -> point. L long, w half as wide. */
function leaf(s, at, b, L, w, col, r) {
  const c = paint(col).multiplyScalar(0.82 + r() * 0.36), rib = c.clone().lerp(paint('#dfe6a0'), 0.32), curl = 0.004 + r() * 0.011, lean = (r() - 0.5) * 0.35, g = [];
  for (let j = 0; j <= 6; j++) { const t = j / 6, k = w * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.75; g.push([-1, -0.5, 0, 0.5, 1].map((u) => { const p = at(u * k + lean * t * L, t * L, 0.002 + curl * t * t + (u ? 0.0035 * Math.abs(u) : 0) * (1 - t)); return s.v(p, u ? c.clone().multiplyScalar(1 - 0.18 * t) : rib, M.cloth, typeof b === 'function' ? b(p) : b); })); }
  s.sheet(g);
}

const MX = spline([[0, 0.096], [0.2, 0.15], [0.4, 0.203], [0.6, 0.24], [0.8, 0.257], [1, 0.264], [1.3, 0.27]]), MS = spline([[0, 1.45], [0.2, 1.458], [0.4, 1.44], [0.6, 1.395], [0.8, 1.325], [1, 1.25], [1.3, 1.135]]), MF = spline([[0, 0.09], [0.2, 0.116], [0.4, 0.133], [0.6, 0.143], [0.8, 0.149], [1, 0.153], [1.3, 0.157]]), MFY = spline([[0, 1.425], [0.2, 1.395], [0.4, 1.355], [0.6, 1.31], [0.8, 1.262], [1, 1.215], [1.3, 1.145]]), MB = spline([[0, 0.094], [0.2, 0.112], [0.4, 0.122], [0.6, 0.127], [0.8, 0.13], [1, 0.132], [1.3, 0.134]]);
/** Short cape over both shoulders, thatched with leaves. It lies under the straps of the basket and moves with the arms. */
export function leafCape(s, C, { col = C.mainD, rows = [[0.98, 1], [0.8, 1], [0.62, 0.95], [0.45, 0.85], [0.29, 0.7]] } = {}) {
  const r = rng(5), P = (a, t, o = 0) => { const sn = Math.sin(a), cs = Math.cos(a), e = 0.77, side = smooth(0.25, 0.95, Math.abs(sn)); return V(Math.sign(sn) * Math.abs(sn) ** e * (MX(t) + o), lerp(MFY(t) + (cs < 0 ? 0.022 : 0), MS(t), side) + o * 0.5, Math.sign(cs) * Math.abs(cs) ** e * ((cs > 0 ? MF(t) : MB(t)) + o) - 0.006); };
  const b = (p) => { const k = 0.9 * smooth(0.1, 0.205, Math.abs(p.x)), n = p.x > 0 ? 'L' : 'R'; return k > 0.001 ? [['chest', 1 - k], [`arm${n}`, k]] : CHEST; }, c = paint(col);
  for (const o of [0, -0.004]) s.sheet(steps(0, 1, 12).map((t) => Array.from({ length: 61 }, (_, i) => { const p = P(((i % 60) / 60) * TAU, t, o); return s.v(p, c.clone().multiplyScalar(o ? 0.6 : 1), M.cloth, b(p)); })));
  rows.forEach(([t, wide], j) => { const n = Math.round(44 * wide); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + (r() - 0.5) * 0.35) / n) * TAU, q = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(q) > 2.3) continue; const strap = bell(Math.abs(P(a, t).x) - 0.093, 0.022), L = 0.062 + r() * 0.022; leaf(s, (u, v, o) => P(a + u / 0.17, t - 0.17 + v * 3.1, 0.001 + o * (1 - 0.7 * strap)), b, L, 0.0165 + r() * 0.005, C.leaves[Math.floor(r() * C.leaves.length)], r); } });
  const p = P(0, 0.33, 0.006); s.disc(p, V(0, 0.35, 1), 0.017, 0.005, C.wood, M.leather, CHEST, 16, 0.003); for (const d of [-1, 1]) cord(s, [p.clone().add(V(d * 0.004, 0, 0.005)), p.clone().add(V(d * 0.026, 0.004, 0.004)), p.clone().add(V(d * 0.044, 0.012, -0.004))], 0.0032, C.strap, M.leather, CHEST);
}
/** Cloth strips wound round the shin, each lying over the one below. */
export function wraps(s, C, sd, { y0 = 0.13, y1 = 0.44, n = 9, col = C.wrap, dark = C.wrapD } = {}) {
  const { k, f, ring } = legOf(sd), R = spline([[0.1, 0.0445], [0.15, 0.0445], [0.2, 0.0505], [0.26, 0.0585], [0.33, 0.0625], [0.42, 0.062], [0.47, 0.06]]), c1 = paint(col), c2 = paint(dark), rows = [];
  for (let i = 0; i < n; i++) { const h = (y1 - y0) / n, y = y1 - i * h, t = ((i * 7) % 5) / 5 - 0.4, c = c1.clone().lerp(c2, ((i * 3) % 4) * 0.12), b = (q) => { const g = smooth(0.17, 0.1, q); return g > 0.001 ? [[k, 1 - g], [f, g]] : [[k, 1]]; }; for (const [d, o, m] of [[0, 0.0005, 0.6], [0.1, 0.0018, 0.9], [0.55, 0.0035, 1], [0.97, 0.0062, 1], [1.06, 0.0052, 0.75]]) { const q = y - d * h; rows.push(ring(0.1, q, R(q) + o, b(q), 1.09, -0.012, { tx: t * 0.16, ty: -t * 0.1, col: c.clone().multiplyScalar(m) })); } }
  s.loft(rows, { seg: 24, col, mat: M.cloth });
}

// --- open country ------------------------------------------------------------------------------
const TAIL = (y) => { const t = (0.995 - y) / 0.56; return [lerp(0.17, 0.255, t), lerp(0.126, 0.232, t ** 1.1)]; };
/** The long skirts of a coat or cloak, split behind, on bones of their own. rag: uneven lower edge. */
export function tails(s, C, sd, { col = C.main, dark = C.mainD, trim = C.hem, low = 0.43, front = 1.02, rag = 0 } = {}) {
  const n = sd > 0 ? 'L' : 'R', c1 = paint(col), c2 = paint(dark), nu = 18, nv = 18, gap = 0.035, cut = (u) => rag * (0.5 + 0.5 * Math.sin(u * 23 + 1)) * (0.6 + 0.4 * Math.sin(u * 61));
  const B = (y) => { const h = smooth(0.85, 0.95, y), e = smooth(0.77, 0.67, y) * (1 - h); return [['hips', h], [`coat${n}1`, 1 - h - e], [`coat${n}2`, e]].filter((b) => b[1] > 0.001); };
  const P = (u, v, o = 0) => { const y = lerp(0.995, low + cut(u), v), a = lerp(front + 0.16 * v, Math.PI - gap * (1 - v * 0.6) - 0.02, u), [X, Z] = TAIL(y), f = o + 0.0095 * v * Math.sin(u * 19 + 0.6) + 0.004 * Math.sin(u * 11 + v * 5); return V(sd * Math.sin(a) * (X + f), y, Math.cos(a) * (Z + f) - 0.004); };
  for (const o of [0, -0.005]) s.sheet(steps(0, 1, nv).map((v) => steps(0, 1, nu).map((u) => { const p = P(u, v, o); return s.v(p, c1.clone().lerp(c2, o ? 0.9 : 0.5 * v * (0.5 - 0.5 * Math.sin(u * 19 + 0.6)) + 0.12 * v), M.cloth, B(p.y)); })));
  if (!trim) return P; const edge = [...steps(0.02, 1, 14).map((v) => [0, v]), ...steps(0.04, 1, 20).map((u) => [u, 1]), ...steps(0.97, 0.04, 14).map((v) => [1, v])], pts = edge.map(([u, v]) => P(u, v, -0.0015));
  s.lock(pts, () => [0.0058, 0.0058], { col: trim, mat: M.cloth, n: 110, seg: 6, up: V(sd, 0, 0), b: (t) => B(pts[Math.round(t * (pts.length - 1))].y) }); return P;
}
/** Body of an open coat with broad bright edges. */
export function coat(s, C, { col = C.main, trim = C.hem, o = 0.0175, open = 0.5 } = {}) {
  const A = (y) => open * lerp(0.86, 1.22, smooth(1.08, 1.4, y)), rows = steps(0.985, 1.447, 22), c = paint(col), d = paint(C.mainD);
  s.sheet(rows.map((y) => Array.from({ length: 57 }, (_, i) => { const a = lerp(A(y), TAU - A(y), i / 56), w = 0.0022 * Math.sin(a * 7 + y * 30); return s.v(trunk(a, y, o + w - 0.006 * smooth(1.43, 1.447, y)), c.clone().lerp(d, 0.3 * smooth(1.12, 1.03, y) * (0.5 + 0.5 * Math.sin(a * 11))), M.cloth, spineAt(y)); })));
  for (const sd of [1, -1]) { s.sheet(steps(0.985, 1.43, 20).map((y) => [-1, -0.7, 0.7, 1].map((u) => s.v(trunk(sd * (A(y) + 0.045 + u * 0.075), y, o + 0.0032 - 0.003 * Math.abs(u) ** 6), trim, M.cloth, spineAt(y))))); seam(s, steps(0.99, 1.425, 6).map((y) => [sd * (A(y) + 0.045), y]), o + 0.0044, 0.0012, 0.001, C.mainD, M.cloth); seam(s, [[sd * 1.5, 0.99], [sd * 1.5, 1.15], [sd * 1.42, 1.3]], o + 0.0012, 0.0014, 0.001, C.mainD); }
}
/** Buttoned waistcoat front, worn under an open coat. */
export function buttons(s, C, { ys = [1.34, 1.27, 1.2, 1.13], o = 0.0125, x = 0.16 } = {}) { for (const y of ys) for (const d of [-1, 1]) s.disc(trunk(d * x, y, o), trunk(d * x, y, 1).sub(trunk(d * x, y, 0)), 0.0068, 0.0026, C.gold, M.brass, spineAt(y), 12, 0.002); }
/** Loose rings round the wrist. */
export function bangles(s, C, sd, list) { const { f, X } = armOf(sd); list.forEach(([y, r, th, col, mat = M.ink], i) => hoop(s, V(X(0.2055), y, 0.001), V(0.1 * (i % 2 ? 1 : -1), 1, 0.07), r, r * 1.08, th, col, mat, [[f, 1]])); }

// --- water -------------------------------------------------------------------------------------
/** Bright binding where an arm comes out of a sleeveless suit. */
export function armhole(s, C, sd, col = C.hem) { const { a, c, X } = armOf(sd); hoop(s, V(X(0.1335), 1.3985, -0.004), V(sd, 0.34, 0.02), 0.0605, 0.0605, 0.0046, col, M.cloth, [[c, 0.65], [a, 0.35]]); }
/** Broad coloured lines drawn on a close-fitting suit. */
export function stripes(s, C, { col = C.hem, o = 0.0118 } = {}) {
  for (const sd of [1, -1]) { seam(s, [[sd * 1.5, 1.0], [sd * 1.46, 1.1], [sd * 1.36, 1.22], [sd * 1.25, 1.31]], o, 0.0075, 0.0011, col, M.cloth, 24); seam(s, [[sd * 0.02, 1.235], [sd * 0.36, 1.3], [sd * 0.78, 1.372], [sd * 1.2, 1.405]], o + 0.0004, 0.0068, 0.0011, col, M.cloth, 24); seam(s, [[sd * 0.02, 1.207], [sd * 0.38, 1.272], [sd * 0.8, 1.343], [sd * 1.16, 1.375]], o + 0.0004, 0.0026, 0.0011, C.linen, M.cloth, 24); }
}
/** Wooden goggles pushed up on the brow. They slide over the eyes on a bone of their own. */
export function mask(s, C) {
  const mid = V(0, 1.702, 0.133), k = [['mask', 1]], strap = steps(0.62, TAU - 0.62, 26).map((a) => { const cs = Math.cos(a), back = smooth(0.5, -0.5, cs); return V(Math.sin(a) * lerp(0.1, 0.094, back), lerp(1.704, 1.676, back), HC.z - 0.004 + cs * (cs > 0 ? 0.118 : 0.117)); });
  goggles(s, { ...C, steel: C.wood, gold: C.woodL }, { mid, look: V(0, 0.34, 1).normalize(), strap, b: k, r: 0.0305, gap: 0.0355 });
}
/** Shells and beads on a string round the neck, a pearl in the middle. */
export function necklace(s, C) {
  const n = 30, at = (i) => { const a = (i / n) * TAU, f = Math.max(0, Math.cos(a)); return trunk(a, 1.447 - 0.066 * f ** 2, 0.014 + 0.003 * f); }; cord(s, Array.from({ length: n + 1 }, (_, i) => at(i % n)), 0.0018, C.strap, M.leather, CHEST);
  for (let i = 0; i < n; i++) if (i) s.ball(at(i), { x: 0.0056, y: i % 3 ? 0.005 : 0.0068, z: 0.0056 }, [C.hem, C.linen, '#8fd0cc'][i % 3], M.ink, CHEST, 5); s.ball(at(0).add(V(0, -0.008, 0.004)), 0.0115, '#f7efff', M.glass, CHEST, 8);
}
/** A bottle gourd to rest on, tied to the belt. */
export function gourd(s, C) {
  const b = [['tass', 1]], c = V(0.205, 0.87, 0.045), w = C.gourd, R = [[-0.05, 0.006], [-0.045, 0.024], [-0.025, 0.041], [0, 0.045], [0.022, 0.038], [0.038, 0.024], [0.046, 0.0205], [0.056, 0.025], [0.07, 0.0285], [0.084, 0.025], [0.094, 0.014], [0.1, 0.0085], [0.112, 0.0078]];
  s.loft(R.map(([y, r]) => ({ c: [c.x, c.y + y, c.z], rx: r, rz: r, b })), { seg: 18, col: w, mat: M.leather, capA: true }); s.loft([[0.11, 0.0098], [0.124, 0.0108], [0.128, 0.008]].map(([y, r]) => ({ c: [c.x, c.y + y, c.z], rx: r, rz: r, b })), { seg: 10, col: C.hem, mat: M.cloth, capB: true });
  for (const y of [0.041, 0.048]) hoop(s, c.clone().add(V(0, y, 0)), V(0, 1, 0), 0.0225, 0.0225, 0.0034, C.hem, M.cloth, b, 18); cord(s, [c.clone().add(V(-0.02, 0.046, 0.004)), V(0.186, 0.955, 0.035), V(0.17, 0.985, 0.02), trunk(1.35, 1.0, 0.02)], 0.0034, C.strap, M.cloth, (t) => (t > 0.6 ? [['hips', 1]] : b));
}
/** Short knife in a sheath on the shin. */
export function shinKnife(s, C, sd) {
  const { k, X } = legOf(sd), b = [[k, 1]], a = sd * 1.25, n = V(Math.sin(a), 0, Math.cos(a)), at = (y, o) => V(X(0.1) + n.x * (lerp(0.056, 0.064, smooth(0.2, 0.33, y)) + o), y, -0.012 + n.z * (lerp(0.06, 0.07, smooth(0.2, 0.33, y)) + o));
  s.lock([at(0.2, 0.006), at(0.25, 0.007), at(0.32, 0.007), at(0.335, 0.007)], (t) => [0.0145 * Math.min(1, 0.35 + t * 2), 0.0055], { col: C.leather, mat: M.leather, b, n: 12, seg: 8, up: n }); s.lock([at(0.334, 0.007), at(0.37, 0.007), at(0.405, 0.008)], (t) => [0.0085 + 0.002 * Math.sin(t * 9), 0.0062], { col: C.woodL, mat: M.leather, b, n: 10, seg: 8, up: n }); s.ball(at(0.409, 0.008), 0.0085, C.gold, M.brass, b, 6);
  for (const y of [0.235, 0.31]) { s.loft([[0.009, 0], [0.008, 0.003], [-0.008, 0.003], [-0.009, 0]].map(([d, o]) => ({ c: [X(0.1), y + d, -0.012], rx: lerp(0.057, 0.066, smooth(0.22, 0.32, y)) + o, rz: lerp(0.062, 0.072, smooth(0.22, 0.32, y)) + o, b })), { seg: 22, col: C.strap, mat: M.leather }); buckle(s, V(X(0.1), y, -0.012 + lerp(0.066, 0.076, smooth(0.22, 0.32, y))), V(0, 0, 1), 0.008, 0.009, C.steel, M.steel, b); }
}

