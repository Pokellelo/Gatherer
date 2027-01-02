// A great hornbill with a casque that glows after dark. Faces +z, +x is its left, metres at full growth, standing on the ground.
// It has two pairs of wings: one laid against the body, one spread out. The rig shows whichever is needed.
import * as THREE from 'three';
import { Skin, M as HM, creatureMaterial } from '../player/skin.js';
import { C as HC } from '../player/hunter.js';
import { weave } from '../player/gear.js';
import { both, curve, horn, surfaceOf, zloft } from './armadillo.js';
import { lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, K = (c) => new THREE.Color(c), mixc = (a, b, t) => K(a).lerp(K(b), Math.max(0, Math.min(1, t)));
const BONES = {
  body: [null, 0, 0.6, 0], chest: ['body', 0, 0.68, 0.16], neck: ['chest', 0, 0.8, 0.3], neck2: ['neck', 0, 0.97, 0.4], head: ['neck2', 0, 1.12, 0.46], jaw: ['head', 0, 1.115, 0.58], tail: ['body', 0, 0.56, -0.36], tail2: ['tail', 0, 0.52, -0.7],
  ...both({ tuck: ['chest', 0.16, 0.74, 0.16], arm: ['chest', 0.13, 0.755, 0.14], fore: ['arm*', 0.43, 0.775, 0.06], hand: ['fore*', 0.83, 0.785, 0.15], tip: ['hand*', 1.14, 0.785, 0.1], thigh: ['body', 0.1, 0.47, 0.02], shin: ['thigh*', 0.125, 0.245, -0.075], foot: ['shin*', 0.13, 0.045, 0.03] }),
};
const NAMES = Object.keys(BONES), M = { ...HM, sleek: [0.46, 0.05, 6], down: [0.95, 0, 5], horn: [0.34, 0, 12], lamp: [0.3, 0, 21], eye: [0.06, 0, 0] };
const C = { black: '#171b20', sheen: '#27323a', cream: '#f4e6bf', white: '#f3efe4', gold: '#e9b04a', bill: '#f4b433', tip: '#dd5a26', lamp: '#ffb62e', leg: '#5a5f66' };

// z, height of the middle, half width, half height
const torso = curve([[-0.47, 0.56, 0.015, 0.015], [-0.43, 0.562, 0.062, 0.055], [-0.33, 0.572, 0.118, 0.108], [-0.18, 0.59, 0.168, 0.158], [0, 0.617, 0.2, 0.194], [0.14, 0.652, 0.2, 0.198], [0.25, 0.7, 0.172, 0.176], [0.34, 0.752, 0.122, 0.13], [0.39, 0.785, 0.06, 0.07], [0.405, 0.795, 0.004, 0.004]]), S = surfaceOf(torso);
const skull = curve([[0.325, 1.135, 0.004, 0.004], [0.335, 1.136, 0.046, 0.05], [0.37, 1.143, 0.088, 0.093], [0.43, 1.152, 0.114, 0.12], [0.5, 1.154, 0.117, 0.121], [0.56, 1.146, 0.101, 0.105], [0.61, 1.135, 0.074, 0.08], [0.645, 1.128, 0.042, 0.05], [0.655, 1.126, 0.004, 0.004]]), H = surfaceOf(skull);
const bb = (z) => [['body', 1 - smooth(-0.02, 0.24, z) + 0.001], ['chest', smooth(-0.02, 0.24, z)]], hd = [['head', 1]];

/** One feather lying in the plane of d and the side, hollow towards n. col(v, u): v along it, u across from -1 to 1. */
function feather(s, p, d, n, L, W, b, col, { bow = 0.06, cup = 0.16, nu = 4, nv = 7, tip = 0.84, mat = M.sleek, side = null } = {}) {
  const x = side || V().crossVectors(d, n).normalize(), g = []; for (let j = 0; j <= nv; j++) { const v = j / nv, w = W * Math.sqrt(Math.max(0.0005, smooth(-0.05, 0.3, v))) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - tip) / (1 - tip)) ** 2)) + 0.0004, row = [], B = typeof b === 'function' ? b(v) : b; for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1; row.push(s.v(p.clone().addScaledVector(d, L * v).addScaledVector(x, w * u).addScaledVector(n, cup * W * (1 - u * u) - bow * L * v * v), col(v, u), mat, B)); } g.push(row); } s.sheet(g);
}
const dark = (v) => mixc(C.black, C.sheen, 0.5 * v + 0.2), vane = (c, v, u) => c.multiplyScalar(Math.abs(u) < 0.1 ? 0.8 : 1);

function buildBird(s) {
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
  // body: dark above, creamy white under the tail
  zloft(s, S, range(-0.47, 0.405, 34).map((z) => [z, 0, z < -0.2 ? M.down : M.sleek, (a) => mixc(C.black, C.white, smooth(-0.24, -0.34, z + 0.06 * Math.cos(a)) * smooth(0.5, -0.1, Math.cos(a)))]), bb, { n: 36 });
  // neck and head in one tone of cream, warmer towards the throat
  const N = [[0.72, 0.235, 0.15], [0.8, 0.29, 0.137], [0.88, 0.345, 0.118], [0.96, 0.39, 0.106], [1.04, 0.43, 0.104], [1.1, 0.455, 0.108], [1.15, 0.47, 0.1]], cur = new THREE.CatmullRomCurve3(N.map(([y, z]) => V(0, y, z))), g = [];
  for (let j = 0; j <= 20; j++) { const t = j / 20, p = cur.getPointAt(t), T = cur.getTangentAt(t), n = V(0, T.z, -T.y), q = t * (N.length - 1), i = Math.min(N.length - 2, Math.floor(q)), r = lerp(N[i][2], N[i + 1][2], q - i), b = t < 0.3 ? [['chest', 1 - t / 0.3 + 0.001], ['neck', t / 0.3]] : t < 0.62 ? [['neck', 1 - (t - 0.3) / 0.32 + 0.001], ['neck2', (t - 0.3) / 0.32]] : [['neck2', 1 - smooth(0.62, 0.95, t) + 0.001], ['head', smooth(0.62, 0.95, t)]], row = []; for (let k = 0; k <= 26; k++) { const a = ((k % 26) / 26) * TAU; row.push(s.v(p.clone().add(V(Math.sin(a) * r, 0, 0)).addScaledVector(n, Math.cos(a) * r), mixc(C.cream, C.gold, 0.55 * smooth(-0.2, -1, Math.cos(a)) * (1 - t * 0.6) + 0.12 * s.r()), M.down, b)); } g.push(row); } s.sheet(g);
  zloft(s, H, range(0.325, 0.655, 18).map((z) => [z, 0, M.down, (a) => mixc(C.cream, '#1d1a1c', smooth(0.5, 0.57, z + 0.018 * Math.cos(a * 2)))]), () => hd, { n: 28 }); // a dark mask in front of the eyes
  // ruff where neck and body meet: three rows of soft plumes
  for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) { const a = ((i + (r % 2) * 0.5) / 17) * TAU, t = [0.3, 0.2, 0.11, 0.03][r], p = cur.getPointAt(t), T = cur.getTangentAt(t), up = V(0, T.z, -T.y), out = V(Math.sin(a), 0, 0).addScaledVector(up, Math.cos(a)).normalize(), rr = [0.12, 0.133, 0.143, 0.15][r] + 0.004, d = T.clone().negate().addScaledVector(out, 0.3).normalize(), c0 = r > 2 ? C.black : mixc(C.cream, C.gold, 0.35 + 0.3 * s.r()); feather(s, p.clone().addScaledVector(out, rr), d, out, 0.125 + 0.03 * s.r(), 0.038, t > 0.25 ? [['neck', 1]] : [['chest', 0.75], ['neck', 0.25]], (v) => (r > 2 ? dark(v) : K(c0).lerp(K(C.white), 0.35 * v)), { mat: r > 2 ? M.sleek : M.down, bow: 0.18, nv: 5 }); }
  // breast and flanks: shingled dark plumes that break the smooth egg
  for (let r = 0; r < 7; r++) for (let i = 0; i < 13; i++) { const z = 0.3 - r * 0.085, a = Math.PI + (((i + (r % 2) * 0.5) / 12) * 2 - 1) * 1.55, p = S(z, a, 0.002), n = S(z, a, 0.1).sub(p).normalize(); feather(s, p, V(0, -0.14, -1).addScaledVector(n, 0.13).normalize(), n, 0.13, 0.042, bb(z), (v, u) => vane(r > 5 ? mixc(C.black, C.white, 0.75 * v + 0.2) : dark(v), v, u), { bow: 0.12, nv: 5, nu: 3 }); }
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { const z = 0.2 - r * 0.12, a = ((i + (r % 2) * 0.5) / 5.5) * 1.7 - 0.85, p = S(z, a, 0.003), n = S(z, a, 0.1).sub(p).normalize(); feather(s, p, V(0, 0.03, -1).addScaledVector(n, 0.08).normalize(), n, 0.17, 0.052, bb(z), (v, u) => vane(dark(v), v, u), { bow: 0.1, nv: 5, nu: 3 }); }
  // crest: swept back from the crown, tipped with gold
  for (let i = 0; i < 13; i++) { const row = i < 7 ? 0 : 1, u = row ? (i - 7) / 5 - 0.5 : i / 6 - 0.5, p = H(row ? 0.4 : 0.455, u * 1.5, -0.006), d = V(u * 0.75, row ? 0.34 : 0.62, -1).normalize(); feather(s, p, d, V(u * 0.5, 1, 0.55).normalize(), (row ? 0.17 : 0.2) * (1 - 0.5 * u * u) + 0.02 * s.r(), 0.026, hd, (v, w) => vane(mixc(C.cream, C.gold, smooth(0.45, 1, v)), v, w), { mat: M.down, bow: -0.12 + 0.34 * (1 - Math.abs(u)), nv: 6, nu: 3 }); }
  for (const sd of [1, -1]) { // cheeks fluff over the corner of the bill, then the eye with its long lashes
    for (let i = 0; i < 7; i++) { const a = sd * (1.05 + i * 0.22), p = H(0.545 - 0.012 * Math.abs(i - 2), a, -0.002), n = H(0.545, a, 0.1).sub(p).normalize(); feather(s, p, V(0, -0.1, -1).addScaledVector(n, 0.2).normalize(), n, 0.085, 0.026, hd, (v) => mixc('#3a2f2a', C.cream, smooth(0.1, 0.5, v)), { mat: M.down, nv: 4, nu: 2, bow: 0.1 }); }
    const e = H(0.535, sd * 1.24, -0.012), o = V(sd, 0.16, 0.5).normalize(); s.ball(e.clone().addScaledVector(o, -0.004), 0.041, '#6d4a44', M.horn, hd, 12); s.ball(e.clone().addScaledVector(o, 0.006), 0.036, '#c9531c', M.eye, hd, 14); s.ball(e.clone().addScaledVector(o, 0.0158), 0.0268, '#070405', M.eye, hd, 12); s.ball(e.clone().addScaledVector(o, 0.0395).add(V(sd * -0.006, 0.0125, 0.002)), 0.0074, '#ffffff', M.eye, hd, 6); s.ball(e.clone().addScaledVector(o, 0.041).add(V(sd * 0.007, -0.01, 0)), 0.0037, '#ffffff', M.eye, hd, 5);
    for (let i = 0; i < 5; i++) { const t = (i - 2) / 2, f = V(0, 0, 1).addScaledVector(o, -o.z).normalize(), p = e.clone().addScaledVector(o, 0.021).addScaledVector(f, t * 0.029).add(V(0, 0.032 - 0.011 * t * t, 0)); s.lock([p, p.clone().addScaledVector(o, 0.018).add(V(0, 0.01, t * 0.006)), p.clone().addScaledVector(o, 0.031).add(V(0, 0.027, t * 0.016))], (q) => [0.0042 * (1 - q * 0.85), 0.0026], { col: '#0d0a0b', mat: M.horn, b: hd, n: 5, seg: 5 }); }
  }
  // bill: a long downward curve, the lower half on its own hinge
  const edge = (t) => mixc(mixc('#2a1e18', C.bill, smooth(0.02, 0.13, t)), C.tip, smooth(0.5, 0.98, t) * 0.9);
  bill(s, [[0.58, 1.135], [0.7, 1.137], [0.82, 1.112], [0.93, 1.056], [1.0, 0.985]].map(([z, y]) => V(0, y, z)), (t) => 0.052 * (1 - t) ** 0.62 + 0.0035, (t) => 0.06 * (1 - t) ** 0.7 + 0.004, edge, hd, 0.35);
  bill(s, [[0.57, 1.085], [0.69, 1.068], [0.8, 1.038], [0.9, 0.99], [0.955, 0.945]].map(([z, y]) => V(0, y, z)), (t) => 0.042 * (1 - t) ** 0.62 + 0.003, (t) => 0.029 * (1 - t) ** 0.75 + 0.003, edge, [['jaw', 1]], -0.3);
  // casque: a broad lantern on top, two rounded horns in front
  const cas = curve([[0.4, 1.24, 0.02, 0.01], [0.43, 1.25, 0.05, 0.034], [0.5, 1.258, 0.066, 0.05], [0.6, 1.252, 0.07, 0.06], [0.7, 1.236, 0.068, 0.062], [0.77, 1.222, 0.06, 0.054], [0.81, 1.212, 0.042, 0.036], [0.825, 1.208, 0.004, 0.004]]);
  zloft(s, (z, a) => { const [y, w, h] = cas(z), sn = Math.sin(a), cs = Math.cos(a), e = (q) => Math.sign(q) * Math.abs(q) ** 0.72; return V(e(sn) * w, y + e(cs) * h * (cs > 0 ? 1 - 0.34 * Math.exp(-((sn / 0.34) ** 2)) * smooth(0.5, 0.74, z) : 1.2), z); }, range(0.4, 0.825, 26).map((z) => [z, 0, M.lamp, (a) => mixc(mixc(C.lamp, '#fff0b8', 0.55 * smooth(0.3, 1, Math.cos(a))), C.tip, 0.75 * smooth(0.68, 0.82, z) + 0.25 * smooth(-0.1, -0.9, Math.cos(a)))]), () => hd, { n: 30 });
  for (const sd of [1, -1]) s.lock([0.47, 0.56, 0.66, 0.75].map((z) => { const [y, w] = cas(z); return V(sd * (w * 0.995 + 0.001), y - 0.012, z); }), (t) => [0.0045 * Math.sin(Math.PI * (0.1 + 0.8 * t)), 0.0035], { col: '#7a3410', mat: M.horn, b: hd, n: 12, seg: 5, up: V(0, 1, 0) });
  // legs: white feathered thighs, grey scaled shanks, three toes and a spur
  for (const sd of [1, -1]) {
    const n = sd > 0 ? 'L' : 'R', T = [['thigh' + n, 1]], F = [['foot' + n, 1]], A = V(sd * 0.1, 0.5, 0.02), B = V(sd * 0.125, 0.245, -0.075), D = V(sd * 0.13, 0.045, 0.03);
    horn(s, [A, A.clone().lerp(B, 0.4).add(V(sd * 0.01, 0, 0.012)), B.clone().add(V(0, 0.015, 0.004))], (t) => lerp(0.088, 0.026, t ** 0.8), (t) => mixc(C.black, C.white, smooth(0.1, 0.5, t)), M.down, T, 10, 12);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, o = V(Math.sin(a), 0, Math.cos(a)), p = A.clone().lerp(B, 0.42 + 0.14 * (i % 2)).addScaledVector(o, 0.045); feather(s, p, B.clone().sub(A).normalize().addScaledVector(o, 0.1).normalize(), o, 0.12, 0.024, T, () => K(C.white).multiplyScalar(0.92 + 0.08 * s.r()), { mat: M.down, nv: 4, nu: 2 }); }
    horn(s, [B, B.clone().lerp(D, 0.5), D.clone().add(V(0, 0.01, 0))], (t) => lerp(0.0195, 0.0165, t), () => K(C.leg), M.scale, (t) => [['shin' + n, 1 - smooth(0.8, 1, t) + 0.001], ['foot' + n, smooth(0.8, 1, t)]], 8, 10); s.ball(B, 0.023, C.leg, M.scale, [['thigh' + n, 0.5], ['shin' + n, 0.5]], 8);
    for (const [a, l] of [[-0.42, 0.105], [0.02, 0.125], [0.46, 0.1], [Math.PI, 0.07]]) { const d = V(Math.sin(a), 0, Math.cos(a)), e = D.clone().addScaledVector(d, l); e.y = 0.012; horn(s, [D.clone().add(V(0, -0.012, 0)), D.clone().addScaledVector(d, l * 0.55).setY(0.03), e], (t) => lerp(0.0165, 0.0115, t), () => K(C.leg), M.scale, F, 7, 8); horn(s, [e, e.clone().addScaledVector(d, 0.016).add(V(0, 0.004, 0)), e.clone().addScaledVector(d, 0.03).setY(0.001)], (t) => lerp(0.0085, 0.002, t), () => K('#1b1a1c'), M.horn, F, 4, 7); }
  }
  // tail: long, white, with the black band of its kind
  for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, k = Math.abs(u), d = V(u * 0.3, -0.13 - 0.02 * k, -1).normalize(), n = V(u * 0.25, 1, -0.1).normalize(); feather(s, V(u * 0.045, 0.578 - 0.012 * k - 0.004 * (i % 2), -0.36), d, n, 0.68 - 0.1 * k * k, 0.052, (v) => [['tail', 1 - smooth(0.3, 0.75, v) + 0.001], ['tail2', smooth(0.3, 0.75, v)]], (v, w) => vane(mixc(C.white, C.black, smooth(0.6, 0.64, v) * (1 - smooth(0.83, 0.87, v))), v, w), { bow: 0.05, nv: 14, tip: 0.9 }); }
}
/** Half a bill: w, h: half width and height along it; sharp: how much it is pinched above (positive) or below. */
function bill(s, pts, w, h, col, b, sharp) {
  const cur = new THREE.CatmullRomCurve3(pts), g = []; for (let j = 0; j <= 20; j++) { const t = j / 20, p = cur.getPoint(t), T = cur.getTangent(t), n = V(0, T.z, -T.y), row = []; for (let k = 0; k <= 18; k++) { const a = ((k % 18) / 18) * TAU, cs = Math.cos(a), pin = 1 - Math.abs(sharp) * Math.max(0, Math.sign(sharp) * cs); row.push(s.v(p.clone().add(V(Math.sin(a) * w(t) * pin, 0, 0)).addScaledVector(n, cs * h(t)), col(t), M.horn, b)); } g.push(row); } s.sheet(g);
}

/** A wing laid against the body: rows of plumes like tiles, long ones crossing over the root of the tail. */
function buildFolded(s, sd) {
  const b = [['tuck' + (sd > 0 ? 'L' : 'R'), 1]], on = (z, a, o) => S(Math.max(-0.42, z), sd * a, o).setZ(z), W = (z, a, L, w, o, col, more) => { const p = on(z, a, o), n = S(Math.max(-0.4, z), sd * a, 0.2).sub(S(Math.max(-0.4, z), sd * a, 0)).normalize(), back = on(z - 0.1, a, o).sub(p).normalize(); feather(s, p, back.addScaledVector(n, 0.03).normalize(), n, L, w, b, col, { bow: 0.02, ...more }); };
  const white = (from, to) => (v, u) => vane(mixc(C.black, C.white, smooth(from, from + 0.05, v) * (1 - smooth(to, to + 0.05, v))).lerp(K(C.sheen), 0.12), v, u);
  s.plate((u, v) => on(lerp(0.24, -0.36, v), lerp(0.5, 1.72 - 0.35 * v, u), 0.012 + 0.016 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v + 0.15))), { nu: 12, nv: 14, th: 0.006, col: C.black, mat: M.sleek, rim: C.black, b, ax: V(0, 0.62, 0) });
  for (let i = 0; i < 5; i++) W(-0.26 - i * 0.012, 0.62 + i * 0.07, 0.5 - i * 0.045, 0.036, 0.018 + i * 0.003, white(0.84, 1.1), { nv: 10 }); // tips of the primaries
  for (let i = 0; i < 9; i++) W(-0.02 - i * 0.012, 0.56 + i * 0.125, 0.4 - i * 0.022, 0.046, 0.034 + 0.002 * (i % 2), white(0.84, 1.1), { nv: 10 }); // secondaries with white ends
  for (let i = 0; i < 9; i++) W(0.085 - Math.abs(i - 4) * 0.006, 0.52 + i * 0.137, 0.25, 0.046, 0.04 + 0.002 * (i % 2), (v, u) => vane(mixc(C.black, mixc(C.gold, C.white, 0.35), smooth(0.52, 0.6, v)), v, u), { nv: 8 }); // the golden bar
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) W(0.235 - r * 0.062 - Math.abs(i - 3.5) * 0.009, 0.5 + (i + (r % 2) * 0.5) * 0.15, 0.13 + r * 0.018, 0.04, 0.046 - r * 0.002, (v, u) => vane(dark(v), v, u), { nv: 5, nu: 3, bow: 0.06 });
}

/** A wing spread out flat to the side. */
function buildOpen(s, sd) {
  const n = sd > 0 ? 'L' : 'R', P = (k) => { const q = BONES[k + 'L']; return V(q[1], q[2], q[3]); }, A = P('arm'), E = P('fore'), H2 = P('hand'), T = P('tip'), X = (v) => V(v.x * sd, v.y, v.z), line = new THREE.CatmullRomCurve3([A.clone().add(V(-0.05, -0.01, -0.01)), A, E, H2, T, T.clone().add(V(0.1, 0, -0.06))]), up = V(0, 1, 0);
  const wb = (x) => { const J = [[0.1, 'arm'], [E.x, 'fore'], [H2.x, 'hand'], [T.x, 'tip']]; let k = 0; while (k < 3 && x > J[k + 1][0]) k++; const own = J[k][1] + n; if (k < 3) { const q = smooth(-0.09, 0.09, x - J[k + 1][0]); if (q > 0) return [[own, 1 - q], [J[k + 1][1] + n, q]]; } if (k > 0) { const q = smooth(-0.09, 0.09, x - J[k][0]); if (q < 1) return [[J[k - 1][1] + n, 1 - q], [own, q]]; } return [[own, 1]]; };
  const put = (x, ang, L, w, o, col, more = {}) => { let t = 0.5, lo = 0, hi = 1; for (let i = 0; i < 18; i++) { t = (lo + hi) / 2; if (line.getPoint(t).x < x) lo = t; else hi = t; } const p = line.getPoint(t).add(V(0, o, 0)), d = V(Math.cos(ang), 0, -Math.sin(ang)); feather(s, X(p), X(d), up, L, w, wb(x), col, { nv: 9, bow: 0.05, side: X(V(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(sd)), ...more }); };
  const ends = (from, base = 2) => (v, u) => vane(mixc(C.black, C.white, smooth(from, from + 0.04, v) + (base < 1 ? (1 - smooth(base, base + 0.05, v)) * 0.95 : 0)), v, u);
  for (let i = 0; i < 10; i++) { const k = i / 9; put(lerp(1.22, 0.86, k), lerp(0.16, 1.32, k ** 0.85), lerp(0.6, 0.52, Math.abs(k - 0.35)) + 0.03, lerp(0.036, 0.05, k), -0.004 - 0.002 * i, ends(0.88, 0.3), { nv: 11, bow: 0.02 }); } // primaries: fingers at the tip
  for (let i = 0; i < 11; i++) { const k = i / 10; put(lerp(0.83, 0.4, k), lerp(1.36, 1.6, k), lerp(0.5, 0.44, k), 0.052, -0.012 + 0.002 * (i % 2), ends(0.86)); }
  for (let i = 0; i < 7; i++) { const k = i / 6; put(lerp(0.38, 0.1, k), lerp(1.6, 1.68, k), lerp(0.44, 0.36, k), 0.052, -0.01 + 0.002 * (i % 2), (v, u) => vane(dark(v), v, u)); }
  for (let i = 0; i < 20; i++) { const k = i / 19; put(lerp(1.12, 0.12, k), lerp(0.75, 1.64, smooth(0, 0.4, k)), 0.245, 0.046, 0.012 + 0.002 * (i % 2), (v, u) => vane(mixc(C.black, mixc(C.gold, C.white, 0.35), smooth(0.55, 0.62, v)), v, u), { nv: 7 }); } // the golden bar
  for (let r = 0; r < 2; r++) for (let i = 0; i < 20; i++) { const k = (i + r * 0.5) / 20; put(lerp(1.16, 0.1, k), lerp(0.7, 1.62, smooth(0, 0.4, k)), 0.15 - r * 0.045, 0.042, 0.021 + r * 0.008, (v, u) => vane(dark(v), v, u), { nv: 5, nu: 3 }); }
  // arm and leading edge, thick at the shoulder; and the pale lining below
  const g = []; for (let j = 0; j <= 30; j++) { const t = j / 30, p = line.getPoint(t), a = lerp(0.062, 0.008, t ** 0.7), c = lerp(0.046, 0.007, t ** 0.7), row = []; for (let k = 0; k <= 12; k++) { const q = ((k % 12) / 12) * TAU; row.push(s.v(X(p.clone().add(V(0, Math.cos(q) * c, Math.sin(q) * a - 0.014))), mixc(C.black, C.sheen, 0.3 + 0.3 * Math.cos(q)), M.sleek, wb(p.x))); } g.push(row); } s.sheet(g);
  for (let i = 0; i < 16; i++) { const k = i / 15; put(lerp(1.05, 0.12, k), lerp(0.85, 1.64, smooth(0, 0.4, k)), 0.2, 0.05, -0.028, () => mixc(C.black, C.sheen, 0.4), { nv: 4, nu: 2 }); }
}

const BACK = { h: 0.19, axis: (t) => V(0, 0.795 + t * 0.19, -0.095), radius: (t) => [lerp(0.082, 0.118, t), lerp(0.092, 0.13, t)] };
/** Once it is strong enough: a small basket on its back, held by two straps, and a red scarf. */
function buildTack(s) {
  const L = M.leather, b = [['body', 1]]; weave(s, { C: HC, M: HM }, BACK, b, { N: 10, tight: 3, stakes: 5, turn: 0.9 });
  for (const z of [-0.18, 0.015]) s.lock(Array.from({ length: 33 }, (_, i) => S(z, (i / 32) * TAU, lerp(0.022, 0.058, smooth(0.9, 0.1, Math.abs(Math.sin((i / 32) * Math.PI)))))), () => [0.005, 0.013], { col: HC.strap, mat: L, b: bb(z), n: 56, seg: 6, up: V(0, 0, 1) });
  scarf(s);
}
function scarf(s) { const b = [['neck', 1]], c = V(0, 0.865, 0.335), N = V(0, 0.86, 0.52).normalize(), X = V(1, 0, 0), Y = V().crossVectors(N, X); for (const [o, r] of [[0, 0.136], [0.022, 0.131]]) s.lock(Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * TAU; return c.clone().addScaledVector(N, o).addScaledVector(X, Math.sin(a) * r).addScaledVector(Y, -Math.cos(a) * r); }), () => [0.019, 0.011], { col: o ? '#c93a2a' : '#a82318', mat: M.cloth, b, n: 44, seg: 8, up: N }); const k = c.clone().addScaledVector(Y, 0.147); if (k.z < c.z) k.copy(c).addScaledVector(Y, -0.147); s.ball(k, 0.024, '#c93a2a', M.cloth, b, 8); for (const d of [1, -1]) s.lock([k, k.clone().add(V(d * 0.03, -0.045, 0.022)), k.clone().add(V(d * 0.05, -0.12, 0.012))], (t) => [lerp(0.01, 0.026, t), 0.004], { col: '#b3261e', col2: '#e8b23c', mat: M.cloth, b, n: 8, seg: 6, up: V(0, 0, 1) }); }
/** Bandages: 0, 1 on the legs, 2, 3 round the breast under a wing, 4 on the head. */
function buildWrap(s, i) {
  const red = '#b3261e', white = '#efe6d2', band = (f, n, b, w = 0.012) => { for (let k = 0; k < n; k++) s.lock(Array.from({ length: 21 }, (_, j) => f((j / 20) * TAU, k)), () => [0.003, w], { col: k % 2 ? red : white, mat: M.cloth, b, n: 30, seg: 5, up: V(0, 1, 0.01) }); };
  if (i < 2) { const n = i ? 'R' : 'L', sd = i ? -1 : 1; band((a, k) => V(sd * 0.1275 + Math.sin(a) * 0.024, 0.105 + k * 0.022, -0.016 - k * 0.012 + Math.cos(a) * 0.024), 4, [['shin' + n, 1]]); }
  else if (i < 4) { const sd = i === 2 ? 1 : -1; band((a, k) => S(0.1 + k * 0.022 + 0.05 * sd * Math.sin(a), a, 0.045), 4, [['chest', 1]]); }
  else band((a, k) => H(0.415 + k * 0.02, a, 0.008), 3, hd);
}

export function buildHornbill(env) {
  const index = Object.fromEntries(NAMES.map((n, i) => [n, i])), bones = {}, list = [];
  for (const n of NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const root = new THREE.Group(), mat = creatureMaterial(env), skeleton = new THREE.Skeleton(list); root.add(bones.body);
  const mesh = (fn) => { const s = new Skin(index); fn(s); const m = new THREE.SkinnedMesh(s.geometry(), mat.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };
  const bird = mesh(buildBird), folded = mesh((s) => { buildFolded(s, 1); buildFolded(s, -1); }), open = mesh((s) => { buildOpen(s, 1); buildOpen(s, -1); }), tack = mesh(buildTack), bare = mesh(scarf), wraps = [0, 1, 2, 3, 4].map((i) => { const m = mesh((s) => buildWrap(s, i)); m.visible = false; return m; });
  root.updateMatrixWorld(true); skeleton.calculateInverses(); for (const m of [bird, folded, open, tack, bare, ...wraps]) m.bind(skeleton, new THREE.Matrix4());
  const seat = new THREE.Object3D(); seat.position.set(0, 0.25, 0); bones.body.add(seat);
  return { root, bones, rest: BONES, tack, bare, wraps, folded, open, seat, lash: null, damage: mat.damage, packs: { bone: bones.body, origin: V(...BONES.body.slice(1)), shapes: [BACK], each: 16 }, legs: [['thigh', 'shin', 'foot', -1, 0]] };
}
