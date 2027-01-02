// Gatherer's kit: rattan pack basket, vial panel on the right thigh, webbing pouch on the left ankle.
import * as THREE from 'three';
import { lerp, clamp01, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

/** Basket shape in bind space. t runs from base (0) to rim (1), a = 0 faces the hunter's back, o pushes outwards. */
export const BASKET = {
  y0: 1.0, h: 0.52,
  axis: (t) => V(0, 1.0 + t * 0.52, lerp(-0.25, -0.342, t)),
  radius: (t) => { const k = Math.pow(clamp01(t), 0.85); return [lerp(0.128, 0.236, k), lerp(0.104, 0.186, k)]; },
  at(t, a, o = 0) { const [x, z] = this.radius(t); return this.axis(t).add(V(Math.sin(a) * (x + o), 0, Math.cos(a) * (z + o))); },
};

/** Weave a rattan basket over any shape with axis(t), radius(t) and height h. tight = close rows under the rim. */
export function weave(s, { C, M }, shape, b, { N = 20, tight = 7, stakes = 8, turn = 1.25 } = {}) {
  const P = (t, a, o = 0) => { const [x, z] = shape.radius(t); return shape.axis(t).add(V(Math.sin(a) * (x + o), 0, Math.cos(a) * (z + o))); }, r = s.r, row = 0.0117 / shape.h, top = 1 - row * (tight + 0.35), tone = () => new THREE.Color('#8a5526').lerp(new THREE.Color('#c08a4c'), r());
  const round = (t, w, h, { o = 0, waves = 0, amp = 0, ph = 0, col = tone(), n = 72 } = {}) => s.lock(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return P(t, a, o + amp * Math.sin(a * waves + ph)); }), () => [w, h], { col, mat: M.wicker, b, n, seg: 5 });
  // base
  s.plate((u, v) => { const a = u * TAU, [x, z] = shape.radius(0); return shape.axis(0.012).add(V(Math.sin(a) * x * v, 0, Math.cos(a) * z * v)); }, { nu: 28, nv: 3, th: 0.008, col: '#7a4b22', mat: M.wicker, b, ax: shape.axis(1) });
  // tight weave at the foot and below the rim, open lattice between so the haul shows through
  for (let i = 0; i < 4; i++) round(0.012 + i * row, 0.0035, 0.0062, { waves: 18, amp: 0.0032, ph: (i % 2) * Math.PI });
  for (let i = 0; i < tight; i++) round(top + i * row, 0.0035, 0.0062, { waves: 18, amp: 0.0034, ph: (i % 2) * Math.PI });
  for (const t of [0.19, 0.34, 0.5, 0.66]) round(t, 0.0026, 0.0052, { o: 0.001 });
  for (let i = 0; i < N; i++) for (const d of [1, -1]) {
    const a0 = (i / N) * TAU; s.lock(Array.from({ length: 13 }, (_, j) => { const t = lerp(0.05, top + 0.02, j / 12); return P(t, a0 + d * (j / 12) * turn, 0.0022 * d * (j % 2 ? 1 : -1)); }), () => [0.0024, 0.0054], { col: tone(), mat: M.wicker, b, n: 18, seg: 5 });
  }
  // stakes in pairs, then the bound rim
  for (let i = 0; i < stakes; i++) for (const d of [-0.045, 0.045]) { const a = (i / stakes) * TAU + 0.39 + d; s.lock([0, 0.25, 0.5, 0.75, 1].map((t) => P(t, a, 0.0062)), () => [0.0042, 0.0046], { col: '#70431f', mat: M.wicker, b, n: 10, seg: 6 }); }
  round(1.0, 0.0095, 0.0088, { col: '#8a5526' }); round(0.972, 0.0055, 0.0055, { o: 0.007, col: '#70431f' });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; s.lock([P(0.968, a, 0.0125), P(1.01, a + 0.035, 0.0125), P(1.022, a + 0.05, 0), P(1.01, a + 0.06, -0.011)], () => [0.0035, 0.0022], { col: '#b5803f', mat: M.wicker, b, n: 5, seg: 5 }); }
}

/** lift: how much the straps clear, for clothes that are thick on the shoulders. */
export function buildBasket(s, { C, M, lift = 0 }, skin, torsoBones) {
  const surf = (a, y, o) => skin(a, y, o + lift), b = [['back', 1]], P = (t, a, o) => BASKET.at(t, a, o);
  weave(s, { C, M }, BASKET, b);
  // cord lashed round the belly with a loose knot
  s.lock(Array.from({ length: 41 }, (_, i) => P(0.44 + 0.012 * Math.sin(i * 0.9), (i / 40) * TAU, 0.0125)), () => [0.0042, 0.0042], { col: '#4a4638', mat: M.cloth, b, n: 64, seg: 6 });
  for (const d of [-1, 1]) s.lock([P(0.44, Math.PI, 0.014), P(0.4, Math.PI + d * 0.14, 0.026), P(0.31, Math.PI + d * 0.1, 0.02)], () => [0.004, 0.004], { col: '#4a4638', mat: M.cloth, b, n: 8, seg: 6 });
  s.ball(P(0.44, Math.PI, 0.016), 0.0105, '#4a4638', M.cloth, b, 6);

  // shoulder straps: over each shoulder, down the chest and back under the arm
  for (const d of [1, -1]) {
    const pts = [P(0.84, d * 0.42, 0.004), V(d * 0.088, 1.445 + lift, -0.108 - lift), V(d * 0.094, 1.47 + lift, -0.045), V(d * 0.093, 1.452 + lift, 0.045 + lift * 0.5), surf(d * 0.62, 1.385, 0.022), surf(d * 0.68, 1.31, 0.024), surf(d * 0.86, 1.22, 0.022), surf(d * 1.25, 1.14, 0.022), surf(d * 1.9, 1.09, 0.02), P(0.14, d * 0.5, 0.004)];
    s.lock(pts, () => [0.0165, 0.0046], { col: C.strap, mat: M.leather, n: 40, seg: 6, up: V(0, 0.25, 1), b: (t) => (t < 0.07 || t > 0.95 ? [['back', 1]] : t < 0.5 ? [['chest', 1]] : torsoBones(lerp(1.33, 1.07, smooth(0.5, 0.9, t)))) });
    s.disc(surf(d * 0.68, 1.31, 0.03), V(d * 0.55, 0, 1), 0.014, 0.004, C.brass, M.brass, [['chest', 1]], 12, 0.002);
  }
  s.lock(Array.from({ length: 13 }, (_, i) => { const a = lerp(-0.62, 0.62, i / 12); return surf(a, 1.345 - 0.012 * Math.cos(a * 2.4), 0.021); }), () => [0.0042, 0.0085], { col: C.strap, mat: M.leather, b: [['chest', 1]], n: 30, seg: 6 });
  s.disc(surf(0, 1.333, 0.026), V(0, 0, 1), 0.0125, 0.004, C.brass, M.brass, [['chest', 1]], 12, 0.003);
}

/** Helpers for things mounted on a limb. surf(a, y, o) -> point, a = 0 is forwards, +90 degrees is the character's left. */
function kit(s, { C, M }, surf, b) {
  const N = (a) => V(Math.sin(a), 0, Math.cos(a));
  /** Rounded box standing on the surface; rows are [y, half width, half depth, centre offset]. */
  const box = (a, rows, col, mat = M.leather, e = 4) => {
    const n = N(a), X = V(Math.cos(a), 0, -Math.sin(a)), g = [], k = 2 / e, all = [[rows[0][0], 1e-4, 1e-4, rows[0][3]], ...rows, [rows.at(-1)[0], 1e-4, 1e-4, rows.at(-1)[3]]];
    for (const [y, w, d, o] of all) { const row = [], c = surf(a, y, o); for (let i = 0; i <= 20; i++) { const q = ((i % 20) / 20) * TAU, sn = Math.sin(q), cs = Math.cos(q); row.push(s.v(c.clone().addScaledVector(X, Math.sign(sn) * Math.abs(sn) ** k * w).addScaledVector(n, Math.sign(cs) * Math.abs(cs) ** k * d), col, mat, b)); } g.push(row); }
    s.sheet(g);
  };
  const stud = (a, y, o, r = 0.005, col = C.brass) => s.disc(surf(a, y, o), N(a), r, 0.0022, col, M.brass, b, 8, 0.002);
  /** Corked glass tube, almost full. */
  const vial = (a, y, o, r, h, fill) => {
    const c = surf(a, y, o), R = (t, k) => ({ c: [c.x, y + t * h, c.z], rx: r * k, rz: r * k, b });
    s.loft([R(0, 0.45), R(0.06, 0.85), R(0.14, 1), R(0.84, 1)], { seg: 10, col: fill, mat: M.glass, capA: true });
    s.loft([R(0.84, 1), R(0.88, 1), R(0.93, 0.72), R(0.99, 0.78)], { seg: 10, col: '#b9cdc9', mat: M.glass });
    s.loft([R(0.95, 0.66), R(1.13, 0.76), R(1.15, 0.66)], { seg: 10, col: '#b98a58', mat: M.leather, capB: true });
  };
  const loop = (a, y, o, w, h, col) => s.plate((u, v) => { const q = (u - 0.5) * Math.PI, X = V(Math.cos(a), 0, -Math.sin(a)); return surf(a, y + (v - 0.5) * h, 0.001 + Math.cos(q) * o).addScaledVector(X, Math.sin(q) * w); }, { nu: 8, nv: 2, th: 0.0025, col, mat: M.leather, rim: C.leatherD, b, ax: surf(a, y, -0.02) });
  return { N, box, stud, vial, loop };
}

const THIGH = [['thighR', 1]], A = -Math.PI / 2, thigh = (a, y, o) => { const q = clamp01((0.86 - y) / 0.32), r = lerp(0.1, 0.08, q) + o; return V(-lerp(0.087, 0.097, q) + Math.sin(a) * r, y, Math.cos(a) * r * 1.05); };
/** Where the small bottles hang: angle round the thigh, height. */
const LOOP = [0, 0.004, 0.004, 0].map((dy, i) => [A + 0.93 - i * 0.3, 0.636 + dy]);
export function buildLegPouch(s, k) {
  const { C, M } = k, b = THIGH, tan = '#8a4a28', tanD = '#6b3519', surf = thigh, { box, stud, loop } = kit(s, k, surf, b), W = 1.12;
  // panel with clipped lower corners, hung from the belt
  s.plate((u, v) => { const c = Math.abs(u - 0.5) * 2, top = 0.848 + 0.012 * Math.cos(c * 1.5), bot = 0.545 + 0.055 * smooth(0.62, 1, c); return surf(A + (u - 0.5) * 2 * W, lerp(top, bot, v), 0.004 + 0.004 * v); }, { nu: 22, nv: 12, th: 0.005, col: tan, mat: M.leather, rim: tanD, b, ax: [-0.09, 0] });
  for (const d of [-0.78, 0.78]) {
    const a = A + d, top = V(Math.sin(a) * 0.186, 0.985, Math.cos(a) * 0.14 - 0.004);
    s.lock([top, top.clone().lerp(surf(a, 0.86, 0.03), 0.5).add(V(Math.sin(a) * 0.016, 0, Math.cos(a) * 0.016)), surf(a, 0.868, 0.022), surf(a, 0.825, 0.011)], () => [0.0115, 0.003], { col: tan, mat: M.leather, n: 12, seg: 6, up: V(Math.cos(a), 0, -Math.sin(a)).cross(V(0, 1, 0)).negate(), b: (t) => [['hips', 1 - smooth(0.25, 0.85, t)], ['thighR', smooth(0.25, 0.85, t) + 0.001]] });
    s.disc(surf(a, 0.872, 0.027), V(Math.sin(a), 0, Math.cos(a)), 0.0125, 0.0025, '#c9c9c4', M.steel, [['hips', 0.3], ['thighR', 0.7]], 12); stud(a, 0.828, 0.016);
  }
  // four loops across the top
  LOOP.forEach(([a, y]) => { loop(a, y + 0.019, 0.031, 0.0168, 0.024, tanD); stud(a, y - 0.005, 0.01, 0.004); });
  // two bands hold the long ones on the trailing edge, where the camera sees them
  for (const y of [0.634, 0.682]) s.plate((u, v) => surf(A - 0.2 - u * 0.86, y + (v - 0.5) * 0.017, 0.0285 - 0.02 * Math.abs(u - 0.5) ** 3 * 8), { nu: 14, nv: 2, th: 0.003, col: tanD, mat: M.leather, rim: C.leatherD, b, ax: [-0.09, 0] });
  // flap pouch below the small bottles, which stand clear of the hem of a tunic
  const p = A + 0.46, Y = (y) => 0.552 + (y - 0.588) * 0.58, low = (l) => l.map(([y, ...q]) => [Y(y), ...q]); box(p, low([[0.588, 0.036, 0.013, 0.021], [0.598, 0.0415, 0.0175, 0.0245], [0.65, 0.0425, 0.019, 0.026], [0.69, 0.04, 0.017, 0.024], [0.7, 0.037, 0.014, 0.021]]), tan);
  box(p, low([[0.652, 0.0425, 0.0195, 0.0285], [0.66, 0.045, 0.021, 0.0285], [0.697, 0.0445, 0.021, 0.0265], [0.708, 0.039, 0.016, 0.022]]), tanD);
  s.lock([surf(p, Y(0.712), 0.014), surf(p, Y(0.712), 0.04), surf(p, Y(0.68), 0.0525), surf(p, Y(0.645), 0.0515), surf(p, Y(0.612), 0.049)], () => [0.0095, 0.0026], { col: tan, mat: M.leather, b, n: 12, seg: 6, up: V(Math.sin(p), 0, Math.cos(p)) }); stud(p, Y(0.646), 0.0555, 0.0068);
  // eyelets down the front corner
  for (let i = 0; i < 4; i++) { const a = A + 0.58 + i * 0.13; stud(a, 0.5655 + i * 0.009, 0.0085, 0.0062, '#cfcfc8'); }
}

/** What is in the leg pouch. small and long: the colour of each bottle, or null for an empty place. */
export function buildVials(s, k, small, long) {
  const { vial } = kit(s, k, thigh, THIGH); small.forEach((c, i) => c && vial(LOOP[i][0], LOOP[i][1], 0.0168, 0.0126, 0.058, c)); long.forEach((c, i) => c && vial(A - 0.36 - i * 0.27, 0.598 + i * 0.006, 0.0178, 0.0108, 0.12, c));
}

const SHIN = [['shinL', 1]], shin = (a, y, o) => { const r = lerp(0.0565, 0.067, clamp01((y - 0.13) / 0.16)) + o, f = 1 + 0.16 * Math.max(0, Math.cos(a)) ** 6; return V(0.1 + Math.sin(a) * r, y, -0.011 + Math.cos(a) * r * 1.1 * f); }, AT = { knife: 1.3, digger: 2.12, fire: 2.96 }; // where the three pockets sit, from the outer side round to the calf
export function buildAnklePouch(s, k) {
  const { C, M } = k, b = SHIN, web = '#24262a', webL = '#3a3d40', surf = shin, { box } = kit(s, k, surf, b);
  // elastic cuff with bound edges
  const band = (ys, o, col) => s.loft(ys.map((y, i) => ({ c: [0.1, y, -0.011], rx: surf(Math.PI / 2, y, o[i]).x - 0.1, rz: -(surf(Math.PI, y, o[i]).z + 0.011), b, f: (a, sn, cs) => 1 + 0.16 * Math.max(0, cs) ** 6 })), { seg: 30, col, mat: M.cloth });
  band([0.142, 0.144, 0.285, 0.287], [-0.006, 0, 0, -0.006], web); band([0.14, 0.142, 0.152, 0.154], [0, 0.003, 0.003, 0], C.leather); band([0.276, 0.278, 0.288, 0.29], [0, 0.003, 0.003, 0], C.leather);
  const pocket = (a, w, y1) => { box(a, [[0.157, w * 0.92, 0.009, 0.006], [0.163, w, 0.0115, 0.008], [y1 - 0.006, w, 0.0125, 0.009], [y1, w * 0.96, 0.011, 0.008]], webL, M.cloth); }; pocket(AT.knife, 0.019, 0.226); pocket(AT.digger, 0.027, 0.212); pocket(AT.fire, 0.021, 0.226);
}
/** What sticks out of its pockets; every make looks different, see ankle.js. */
export function buildAnkleTools(s, k, { knife, digger, fire }) {
  const { C, M } = k, b = SHIN, surf = shin, { box, stud, N, vial } = kit(s, k, surf, b), a = AT.knife, d = AT.digger, f = AT.fire, strap = (q, y, w = 0.0098) => { s.lock([surf(q, y + 0.036, 0.0), surf(q, y + 0.05, 0.006), surf(q, y + 0.046, 0.021), surf(q, y + 0.012, 0.0265), surf(q, y - 0.03, 0.0255)], () => [w, 0.0022], { col: '#24262a', mat: M.cloth, b, n: 14, seg: 6, up: N(q) }); stud(q, y - 0.02, 0.0285, 0.0042); };
  const up = (q, [x, y], o = 0.012) => surf(q, y, o).add(V(Math.cos(q), 0, -Math.sin(q)).multiplyScalar(x)), flat = (q, pts, o, col, mat, th = 0.006) => s.plate((u, v) => { const n = pts.length - 1, t = v * n, i = Math.min(n - 1, Math.floor(t)), w = t - i, y = lerp(pts[i][0], pts[i + 1][0], w), l = lerp(pts[i][1], pts[i + 1][1], w), r = lerp(pts[i][2], pts[i + 1][2], w); return up(q, [lerp(l, r, u), y], o); }, { nu: 10, nv: 18, th, col, mat, rim: col, b, ax: surf(q, 0.24, -0.03) });
  // the grip of the knife
  const grip = { iron: ['#4a2d18', '#b9a06a', M.leather, 0], shell: ['#8a3a46', '#f4e2d4', M.bone, 0.004], scale: ['#2f9a70', '#e0a63c', M.scale, 0.011] }[knife]; box(a, [[0.2, 0.0095, 0.0055, 0.01], [0.222, 0.0155, 0.007, 0.011], [0.232, 0.0155, 0.007, 0.011], [0.236, 0.01, 0.0065, 0.011]], grip[1], M.brass, 3); box(a, [[0.236, 0.0098, 0.0068, 0.011], [0.262, 0.0122, 0.0078, 0.012], [0.3, 0.0105, 0.0072, 0.013], [0.318, 0.0125, 0.0078, 0.014]], grip[0], grip[2], 2.6); box(a, [[0.318, 0.0118, 0.0074, 0.014], [0.33 + grip[3], 0.0125, 0.0078, 0.0155], [0.336 + grip[3] * 1.6, 0.006, 0.0045, 0.017]], grip[1], M.brass, 2.4); strap(a, 0.208, 0.0066);
  // the folded digging tool
  if (digger === 'axe') { flat(d, [[0.214, -0.007, 0.007], [0.25, -0.0085, 0.0085]], 0.013, '#8a5c33', M.leather, 0.012); box(d, [[0.246, 0.014, 0.0085, 0.013], [0.276, 0.014, 0.0085, 0.013]], '#6a7178', M.steel, 4); flat(d, [[0.232, 0.03, 0.04], [0.243, 0.013, 0.0415], [0.261, 0.0125, 0.043], [0.279, 0.013, 0.0415], [0.29, 0.03, 0.04]], 0.013, '#c3cacd', M.steel, 0.006); flat(d, [[0.252, -0.036, -0.012], [0.27, -0.037, -0.012]], 0.013, '#8c949a', M.steel, 0.005); }
  else { const shell = digger === 'shell', P = shell ? [[0.2, -0.019, 0.019], [0.232, -0.0235, 0.0235], [0.258, -0.0245, 0.0245], [0.276, -0.02, 0.02], [0.289, -0.0125, 0.0125], [0.296, -0.004, 0.004]] : [[0.2, -0.0205, 0.0205], [0.262, -0.0205, 0.0205], [0.28, -0.0165, 0.0165], [0.293, -0.008, 0.008], [0.297, -0.002, 0.002]]; flat(d, P, 0.014, shell ? '#ecd6bf' : '#8f979d', shell ? M.bone : M.steel, 0.006); if (shell) for (let i = -2; i <= 2; i++) s.lock([up(d, [i * 0.004, 0.212], 0.0185), up(d, [i * 0.0078, 0.25], 0.0195), up(d, [i * 0.0062, 0.28], 0.0185)], () => [0.0015, 0.0012], { col: i % 2 ? '#d79a8c' : '#b9855e', mat: M.bone, b, n: 8, seg: 5, up: N(d) }); else s.lock([up(d, [0, 0.212], 0.0185), up(d, [0, 0.27], 0.0185)], () => [0.003, 0.002], { col: '#5d646a', mat: M.steel, b, n: 6, seg: 6, up: N(d) }); }
  strap(d, 0.197, 0.0085);
  // the fire starter
  if (fire === 'glass') { const c = up(f, [0, 0.262], 0.014), n = N(f); s.disc(c, n, 0.0175, 0.003, '#c8f2f4', M.glass, b, 20, 0.006); s.lock(Array.from({ length: 21 }, (_, i) => { const q = (i / 20) * TAU; return up(f, [Math.cos(q) * 0.0185, 0.262 + Math.sin(q) * 0.0185], 0.0155); }), () => [0.0032, 0.0032], { col: '#d2a04a', mat: M.brass, b, n: 32, seg: 6 }); box(f, [[0.212, 0.0035, 0.0035, 0.013], [0.243, 0.0035, 0.0035, 0.013]], '#6b3f20'); }
  else if (fire === 'drake') { box(f, [[0.214, 0.0085, 0.0065, 0.013], [0.24, 0.0125, 0.0095, 0.014], [0.262, 0.0105, 0.008, 0.014], [0.279, 0.004, 0.0035, 0.014]], '#3fc48d', M.scale, 2); for (const y of [0.229, 0.235]) box(f, [[y, 0.0125, 0.0098, 0.014], [y + 0.0035, 0.0125, 0.0098, 0.014]], '#e0a63c', M.brass, 2); }
  else { box(f, [[0.2, 0.0065, 0.0055, 0.011], [0.262, 0.0068, 0.0055, 0.011], [0.268, 0.0055, 0.0045, 0.011]], '#4a4f54', M.steel, 3); box(f, [[0.262, 0.0078, 0.0066, 0.011], [0.284, 0.0078, 0.0066, 0.011], [0.29, 0.005, 0.004, 0.011]], '#a5502a', M.leather, 3); }
  strap(f, 0.196, 0.0082); void vial; void C;
}
