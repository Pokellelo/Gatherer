// A pony-sized cross of armadillo and leaf-sheep sea slug, in riding tack. Faces +z, +x is its left, metres at full growth.
import * as THREE from 'three';
import { Skin, M as HM, creatureMaterial } from '../player/skin.js';
import { C as HC } from '../player/hunter.js';
import { weave } from '../player/gear.js';
import { BIG, eggAt, scaleAt } from '../world/nests.js';
import { clamp01, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const both = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, [p, x, y, z]]) => [[k + 'L', [p.endsWith('*') ? p.slice(0, -1) + 'L' : p, x, y, z]], [k + 'R', [p.endsWith('*') ? p.slice(0, -1) + 'R' : p, -x, y, z]]]));
const BONES = {
  body: [null, 0, 0.85, -0.05], rump: ['body', 0, 0.85, -0.42], chest: ['body', 0, 0.85, 0.3], neck: ['chest', 0, 0.83, 0.66], head: ['neck', 0, 0.85, 0.86],
  tail1: ['rump', 0, 0.66, -0.95], tail2: ['tail1', 0, 0.55, -1.17], tail3: ['tail2', 0, 0.42, -1.4], tail4: ['tail3', 0, 0.31, -1.65], tailE: ['tail4', 0, 0.25, -1.92],
  ...both({ ear: ['head', 0.1, 1.045, 1.0], arm: ['chest', 0.3, 0.64, 0.42], fore: ['arm*', 0.335, 0.36, 0.33], paw: ['fore*', 0.34, 0.09, 0.42], thigh: ['rump', 0.27, 0.66, -0.5], shin: ['thigh*', 0.33, 0.36, -0.36], foot: ['shin*', 0.34, 0.09, -0.5] }),
};
const NAMES = Object.keys(BONES), M = { ...HM, leaf: (edge) => [0.4, edge, 11], slug: [0.34, 0, 12], eye: [0.06, 0, 0] };
const C = { skin: '#dfb4ac', skinD: '#bd807c', bed: '#3d6f18' };

/** Smooth curve through [z, ...values] rows. */
export const curve = (rows) => { const n = rows[0].length - 1, f = new THREE.CubicInterpolant(new Float32Array(rows.map((r) => r[0])), new Float32Array(rows.flatMap((r) => r.slice(1))), n); return (z) => [...f.evaluate(Math.min(rows.at(-1)[0], Math.max(rows[0][0], z)))]; };
const torso = curve([[-1.0, 0.66, 0.1, 0.12], [-0.95, 0.69, 0.22, 0.24], [-0.82, 0.74, 0.335, 0.36], [-0.6, 0.775, 0.405, 0.445], [-0.3, 0.79, 0.435, 0.485], [0, 0.79, 0.43, 0.475], [0.3, 0.775, 0.405, 0.435], [0.52, 0.765, 0.365, 0.385], [0.68, 0.77, 0.3, 0.315], [0.78, 0.78, 0.245, 0.25]]);
const skull = curve([[0.7, 0.8, 0.2, 0.21], [0.82, 0.85, 0.2, 0.21], [0.94, 0.872, 0.208, 0.208], [1.06, 0.862, 0.212, 0.2], [1.17, 0.835, 0.202, 0.182], [1.27, 0.808, 0.19, 0.16], [1.34, 0.79, 0.174, 0.143], [1.385, 0.78, 0.148, 0.118], [1.412, 0.777, 0.092, 0.07], [1.42, 0.776, 0.002, 0.002]]);
export const surfaceOf = (prof) => (z, a, o = 0) => { const [y, w, h] = prof(z); return V(Math.sin(a) * (w + o), y + Math.cos(a) * (h + o), z); };
const S = surfaceOf(torso), H0 = surfaceOf(skull);
/** The head: its muzzle widens towards the mouth and is flat below. */
const H = (z, a, o = 0) => { const p = H0(z, a, o), y = skull(z)[0], k = smooth(1.08, 1.33, z), lo = smooth(0.35, -0.75, Math.cos(a)); p.x *= 1 + 0.2 * k * lo; if (p.y < y) p.y = y + (p.y - y) * (1 - 0.16 * k); return p; };
/** Spine weights by z. */
const zb = (z) => (z < -0.05 ? [['body', smooth(-0.5, -0.08, z) + 0.001], ['rump', 1 - smooth(-0.5, -0.08, z)]] : [['body', 1 - smooth(-0.02, 0.38, z) + 0.001], ['chest', smooth(-0.02, 0.38, z)]]);
const hb = (z) => (z < 0.9 ? [['chest', 1 - smooth(0.66, 0.78, z)], ['neck', smooth(0.66, 0.78, z) * (1 - smooth(0.76, 0.9, z)) + 0.001], ['head', smooth(0.76, 0.9, z)]] : [['head', 1]]);

/** Loft along z. rows: [z, offset, mat, colour(a)]. */
export function zloft(s, P, rows, bones, { from = 0, to = TAU, n = 40 } = {}) {
  s.sheet(rows.map(([z, o, mat, col]) => { const row = [], b = bones(z); for (let i = 0; i <= n; i++) { const a = lerp(from, to, i / n); row.push(s.v(P(z, a, o), col(a), mat, b)); } return row; }));
}
/** Smooth tube with a colour along its length; the end is rounded off. */
export function horn(s, pts, r, col, mat, b, n = 18, seg = 12) {
  const cur = new THREE.CatmullRomCurve3(pts), g = []; let side = null;
  for (let i = 0; i <= n + 4; i++) {
    const t = Math.min(1, i / n), q = Math.max(0, i - n) / 4, T = cur.getTangent(t), p = cur.getPoint(t).addScaledVector(T, Math.sin(q * 1.571) * r(1)), R = r(t) * Math.max(0.001, Math.cos(q * 1.571)), c = col(t), row = [];
    side = side || V().crossVectors(T, V(0, 1, 0)); side.addScaledVector(T, -side.dot(T)).normalize(); const nn = V().crossVectors(side, T);
    for (let k = 0; k <= seg; k++) { const a = ((k % seg) / seg) * TAU; row.push(s.v(p.clone().addScaledVector(side, Math.cos(a) * R).addScaledVector(nn, Math.sin(a) * R), c, mat, typeof b === 'function' ? b(t) : b)); } g.push(row);
  }
  s.sheet(g);
}
const LEAF = ['#3f7a12', '#78b428', '#8a48bd'].map((c) => new THREE.Color(c)), PALE = new THREE.Color('#dfe89a');
/** One plump leaf growing from p along d, bulging towards n. L, W, H: length, half width, thickness. both: also give it a back. */
function leaf(s, p, d, n, L, W, H, b, { both = false, nu = 4, nv = 7, curl = 0.12, pale = 0 } = {}) {
  const x = V().crossVectors(d, n).normalize(), base = LEAF[0].clone().lerp(LEAF[1], s.r()).lerp(PALE, pale), purple = 0.55 + 0.45 * s.r();
  for (const f of both ? [1, -0.55] : [1]) {
    const g = []; for (let j = 0; j <= nv; j++) {
      const v = j / nv, w = j === nv ? 0 : W * Math.sin(Math.PI * (0.13 + 0.8 * v)) ** 0.72 * (1 - 0.3 * smooth(0.72, 1, v)), row = [], c = base.clone().multiplyScalar(lerp(0.55, 1.05, smooth(0, 0.5, v))).lerp(LEAF[2], smooth(0.8, 0.97, v) * purple);
      for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, e = Math.max(Math.abs(u), smooth(0.76, 1, v)); row.push(s.v(p.clone().addScaledVector(d, L * v).addScaledVector(x, w * u).addScaledVector(n, f * H * Math.sqrt(1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08)) ** 0.6 + curl * L * v * v), c, M.leaf(e), b)); } g.push(row);
    } s.sheet(g);
  }
}

function buildBeast(s) {
  const skin = new THREE.Color(C.skin), skinD = new THREE.Color(C.skinD), range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), slug = M.slug;
  const belly = (a) => skin.clone().lerp(skinD, 0.55 * smooth(0.55, 1, Math.abs(Math.sin(a * 0.5)) ** 6));
  zloft(s, S, [...range(-1, 0.78, 28).map((z) => [z, -0.008]), [0.79, -0.05], [0.795, -0.12]].map(([z, o]) => [z, o, slug, belly]), zb, { n: 40 });
  // dark green bed the leaves grow from, and the soft rippling hem of the mantle
  const A = 1.86, bed = new THREE.Color(C.bed); zloft(s, S, [[-1.0, 0], ...range(-0.99, 0.765, 30).map((z) => [z, 0.006]), [0.782, -0.002]].map(([z, o]) => [z, o, M.skin, () => bed]), zb, { from: -A, to: A, n: 48 });
  for (const sd of [1, -1]) { const g = range(0, 4, 4).map(() => []); for (let i = 0; i <= 90; i++) { const z = lerp(-0.99, 0.77, i / 90), k = Math.sin(Math.PI * clamp01(i / 90)) ** 0.5, wv = Math.sin(i * 0.62) * 0.5 + Math.sin(i * 0.27 + 1) * 0.5; [[1.78, 0.004], [1.84, 0.032], [1.94, 0.052 + 0.02 * wv], [2.03, 0.046 + 0.026 * wv], [2.1, 0.0]].forEach(([a, o], j) => g[j].push(s.v(S(z, sd * a, o * k), j === 3 ? '#ebc9c1' : skin, slug, zb(z)))); } s.sheet(g); }

  // leaves: an upright mane round the face that lies down into overlapping scales towards the tail
  const mane = (z) => smooth(0.3, 0.78, z);
  for (let row = 0, z = 0.79; z > -0.985; row++) {
    const m = mane(z), [, w, h] = torso(z), R = (w + h) / 2, W0 = lerp(0.055, 0.068, m) * lerp(0.7, 1, smooth(0.1, 0.34, R)), span = lerp(1.8, 2.15, smooth(0.6, 0.78, z)), n = Math.max(5, Math.round((span * 2 * R) / (W0 * lerp(1.45, 1.3, m))));
    for (let i = 0; i <= n; i++) {
      const j = row % 2 ? 0.5 : 0; if (i + j > n) continue; const a = lerp(-span, span, (i + j) / n) + (s.r() - 0.5) * 0.05, zz = z + (s.r() - 0.5) * 0.014, q = Math.abs(a), under = zz < 0.24 && zz > -0.33 && q < 1.26; if (under) continue; // nothing grows under the saddle blanket
      const p = S(zz, a, -0.004), N = S(zz, a, 0.1).sub(S(zz, a, 0)).normalize(), slope = S(zz - 0.02, a).sub(S(zz + 0.02, a)).normalize(), T = slope.addScaledVector(N, -slope.dot(N)).normalize(), rear = smooth(-0.35, -0.75, zz), up = lerp(lerp(0.2, 0.14, rear), 1.5, m ** 0.85) * lerp(1, 0.72, smooth(0.9, 2, q)) + (s.r() - 0.5) * 0.14 * m;
      let L = lerp(lerp(0.17, 0.2, rear), 0.33, m) * lerp(1, 0.68, smooth(1.0, 2.1, q)) * (0.9 + 0.2 * s.r()) * lerp(0.75, 1, smooth(0.1, 0.34, R)); if (zz > 0.24 && q < 1.35) L = Math.min(L, Math.max(0.1, (zz - 0.235) / Math.max(0.15, Math.cos(up)))); // stop short of the blanket
      const d = T.clone().multiplyScalar(Math.cos(up)).addScaledVector(N, Math.sin(up)), nn = N.clone().multiplyScalar(Math.cos(up)).addScaledVector(T, -Math.sin(up));
      leaf(s, p, d, nn, L, W0 * (0.92 + 0.16 * s.r()), lerp(0.012, 0.031, m), zb(zz), { both: m > 0.3, curl: lerp(lerp(-0.06, -0.16, rear), 0.14, m), nu: m > 0.3 ? 5 : 4, nv: m > 0.3 ? 8 : 5 });
    }
    z -= lerp(0.066, 0.072, m);
  }

  // a skirt of longer leaves hangs over the tops of the legs
  for (const sd of [1, -1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 25; i++) {
    const z = lerp(0.7, -0.93, (i + row * 0.5) / 24.5), a = sd * (row ? 1.58 : 1.72), N = S(z, a, 0.1).sub(S(z, a, 0)).normalize(), D = S(z, a + sd * 0.08).sub(S(z, a - sd * 0.08)).normalize().multiplyScalar(0.8).add(V(0, 0, -0.55)).normalize(); D.addScaledVector(N, -N.dot(D)).normalize(); const up = 0.3 + 0.16 * s.r(), fit = lerp(0.6, 1, smooth(-0.95, -0.65, z));
    leaf(s, S(z, a, 0), D.clone().multiplyScalar(Math.cos(up)).addScaledVector(N, Math.sin(up)), N.clone().multiplyScalar(Math.cos(up)).addScaledVector(D, -Math.sin(up)), (0.19 + 0.04 * s.r()) * fit, 0.054 * fit, 0.018, zb(z), { nu: 4, nv: 6, curl: -0.12 });
  }

  // head: blunt, smooth and white, with a blush and a green tinge where the leaves begin
  const g2 = (z, a, z0, a0, sz, sa) => Math.exp(-(((z - z0) / sz) ** 2) - ((a - a0) / sa) ** 2), white = new THREE.Color('#ddd3c9'), lime = new THREE.Color('#bccb5c'), blush = new THREE.Color('#ee6f9f'), snout = new THREE.Color('#e9bcb4');
  const face = (z) => (a0) => { const a = Math.abs(a0 > Math.PI ? a0 - TAU : a0); return white.clone().lerp(lime, smooth(1.16, 0.9, z) * smooth(2.0, 0.5, a) * 0.85).lerp(snout, 0.5 * smooth(1.33, 1.4, z)).lerp(blush, 0.95 * Math.min(1, 1.5 * g2(z, a, 1.342, 1.6, 0.03, 0.21))); };
  zloft(s, H, [...range(0.7, 1.36, 44), 1.375, 1.39, 1.4, 1.41, 1.417, 1.42].map((z) => [z, 0, slug, face(z)]), hb, { n: 72 });
  for (const sd of [1, -1]) {
    const hd = [['head', 1]], n = sd > 0 ? 'L' : 'R', e = H(1.308, sd * 1.06, -0.014), out = H(1.308, sd * 1.06, 0.1).sub(e).normalize().add(V(0, 0, 0.75)).normalize();
    s.ball(e, 0.044, '#2b120a', M.eye, hd, 14); s.ball(e.clone().addScaledVector(out, 0.0125), 0.034, '#060303', M.eye, hd, 12); s.ball(e.clone().addScaledVector(out, 0.0395).add(V(sd * -0.006, 0.0155, 0)), 0.0092, '#ffffff', M.eye, hd, 6); s.ball(e.clone().addScaledVector(out, 0.041).add(V(sd * 0.011, -0.012, 0)), 0.0044, '#ffffff', M.eye, hd, 5);
    // lilac horns: the slug's feelers, on the ear bones so they twitch
    const B = V(sd * BONES.earL[1], BONES.earL[2], BONES.earL[3]), c0 = new THREE.Color('#f1ecf2'), c1 = new THREE.Color('#a9aee0'), c2 = new THREE.Color('#5b33a6');
    horn(s, [B.clone().add(V(0, -0.05, -0.02)), B.clone().add(V(sd * 0.05, 0.05, 0.02)), B.clone().add(V(sd * 0.15, 0.115, 0.045)), B.clone().add(V(sd * 0.28, 0.15, 0.03)), B.clone().add(V(sd * 0.395, 0.205, -0.01))], (t) => lerp(0.047, 0.021, t ** 0.8), (t) => c0.clone().lerp(c1, smooth(0.12, 0.55, t)).lerp(c2, smooth(0.5, 0.9, t)), slug, [['ear' + n, 1]], 22, 14);
    // mouth feelers
    const f = H(1.33, sd * 2.05, -0.02); horn(s, [f, f.clone().add(V(sd * 0.03, -0.012, 0.045)), f.clone().add(V(sd * 0.052, -0.03, 0.085))], (t) => lerp(0.03, 0.0185, t), (t) => white.clone().lerp(snout, t * 0.6), slug, hd, 8, 10);
  }
  s.lock([-0.5, -0.25, 0, 0.25, 0.5].map((k) => H(1.386 - Math.abs(k) * 0.02, Math.PI + k * 1.5, 0.0015).add(V(0, 0, 0.004))), (t) => [0.0032, 0.0055 * Math.sin(Math.PI * (0.1 + 0.8 * t))], { col: '#c98a86', mat: M.skin, b: [['head', 1]], n: 18, seg: 6, up: V(0, 0, 1) });

  // soft legs with stubby toes
  for (const sd of [1, -1]) {
    const n = sd > 0 ? 'L' : 'R', ring = (x, y, z, r, k, b) => ({ c: [sd * x, y, z], rx: r, rz: r * k, b }), one = (b) => [[b + n, 1]], mix = (a, b, t) => [[a + n, 1 - t], [b + n, t]], toe = '#e6c3bb';
    s.loft([ring(0.24, 0.8, 0.4, 0.12, 1.1, [['chest', 1]]), ring(0.28, 0.68, 0.41, 0.135, 1.15, [['chest', 0.5], ['arm' + n, 0.5]]), ring(0.305, 0.56, 0.395, 0.126, 1.1, one('arm')), ring(0.325, 0.44, 0.355, 0.112, 1.1, mix('arm', 'fore', 0.2)), ring(0.335, 0.36, 0.335, 0.105, 1.1, mix('arm', 'fore', 0.5)), ring(0.337, 0.27, 0.36, 0.098, 1.05, mix('arm', 'fore', 0.85)), ring(0.34, 0.17, 0.395, 0.091, 1, one('fore')), ring(0.34, 0.09, 0.42, 0.09, 1.05, mix('fore', 'paw', 0.6)), ring(0.34, 0.04, 0.43, 0.087, 1.1, one('paw'))], { seg: 22, col: skin, mat: slug });
    s.ball(V(sd * 0.34, 0.052, 0.465), { x: 0.096, y: 0.053, z: 0.12 }, skin, slug, one('paw'), 12);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.05, L = [0.07, 0.095, 0.095, 0.065][i]; horn(s, [V(sd * (0.34 + x * 0.8), 0.05, 0.52), V(sd * (0.34 + x), 0.045, 0.545 + L * 0.5), V(sd * (0.34 + x * 1.15), 0.026, 0.545 + L)], (t) => lerp(0.0255, 0.0215, t), () => toe, slug, one('paw'), 5, 9); }
    s.loft([ring(0.2, 0.84, -0.55, 0.13, 1.2, [['rump', 1]]), ring(0.245, 0.72, -0.53, 0.168, 1.2, [['rump', 0.5], ['thigh' + n, 0.5]]), ring(0.28, 0.6, -0.475, 0.16, 1.15, one('thigh')), ring(0.31, 0.47, -0.405, 0.134, 1.1, mix('thigh', 'shin', 0.15)), ring(0.33, 0.36, -0.365, 0.11, 1.1, mix('thigh', 'shin', 0.5)), ring(0.335, 0.25, -0.42, 0.095, 1.05, mix('thigh', 'shin', 0.9)), ring(0.34, 0.15, -0.475, 0.087, 1, one('shin')), ring(0.34, 0.085, -0.49, 0.087, 1.1, mix('shin', 'foot', 0.6)), ring(0.34, 0.035, -0.48, 0.084, 1.2, one('foot'))], { seg: 22, col: skin, mat: slug });
    s.ball(V(sd * 0.34, 0.05, -0.42), { x: 0.096, y: 0.051, z: 0.14 }, skin, slug, one('foot'), 12);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.05, L = [0.055, 0.075, 0.075, 0.05][i]; horn(s, [V(sd * (0.34 + x * 0.8), 0.048, -0.34), V(sd * (0.34 + x), 0.043, -0.315 + L * 0.5), V(sd * (0.34 + x * 1.15), 0.026, -0.315 + L)], (t) => lerp(0.0255, 0.0215, t), () => toe, slug, one('foot'), 5, 9); }
  }

  // tail: pale underneath, leaves all the way to the tip
  const T = ['tail1', 'tail2', 'tail3', 'tail4'], tp = ['tail1', 'tail2', 'tail3', 'tail4', 'tailE'].map((k) => V(...BONES[k].slice(1))), line = [V(0, 0.74, -0.84), ...tp], cur = new THREE.CatmullRomCurve3(line), rad = (t) => lerp(0.15, 0.016, Math.pow(t, 0.85));
  const tb = (t) => { const q = clamp01((t - 0.1) / 0.9) * 4, i = Math.min(3, Math.floor(q)); return t < 0.1 ? [['rump', 1 - t * 6], ['tail1', t * 6 + 0.01]] : [[T[i], 1], ...(i && q - i < 0.35 ? [[T[i - 1], 0.35 - (q - i)]] : [])]; };
  s.lock(line, (t) => [rad(t), rad(t)], { col: C.skin, col2: C.skin, mat: slug, n: 60, seg: 18, b: tb });
  for (let row = 0, t = 0.02; t < 0.985; row++, t += lerp(0.05, 0.03, t)) {
    const p = cur.getPoint(t), d = cur.getTangent(t), R = rad(t), up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), x = V().crossVectors(up, d).normalize(), W = lerp(0.042, 0.017, t), n = Math.max(3, Math.round((3.9 * R) / (W * 1.5)));
    for (let i = 0; i <= n; i++) { const o = i + (row % 2 ? 0.5 : 0); if (o > n) continue; const a = lerp(-1.95, 1.95, o / n), N = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(x, Math.sin(a)), lift = 0.2; leaf(s, p.clone().addScaledVector(N, R - 0.004), d.clone().multiplyScalar(Math.cos(lift)).addScaledVector(N, Math.sin(lift)), N.clone().multiplyScalar(Math.cos(lift)).addScaledVector(d, -Math.sin(lift)), lerp(0.135, 0.07, t), W, 0.009, tb(t), { curl: -0.1, nv: 6 }); }
  }
  for (const a of [-0.9, 0, 0.9]) leaf(s, tp[4].clone().add(V(0, 0.006, 0.02)), V(Math.sin(a) * 0.45, 0.3, -1).normalize(), V(0, 1, 0.3).normalize(), 0.13, 0.022, 0.008, [['tail4', 1]], { both: true });
}

/** Flat scales where the saddle will go, worn until the pet is big enough for tack. */
function buildBare(s) {
  for (let row = 0, z = 0.27; z > -0.37; row++, z -= 0.066) for (let i = 0; i <= 17; i++) {
    const o = i + (row % 2 ? 0.5 : 0); if (o > 17) continue; const a = lerp(-1.34, 1.34, o / 17), p = S(z, a, -0.002), N = S(z, a, 0.1).sub(S(z, a, 0)).normalize(), up = 0.2, D = V(0, 0, -1).addScaledVector(N, N.z).normalize();
    leaf(s, p, D.clone().multiplyScalar(Math.cos(up)).addScaledVector(N, Math.sin(up)), N.clone().multiplyScalar(Math.cos(up)).addScaledVector(D, -Math.sin(up)), 0.16 + 0.02 * s.r(), 0.055, 0.012, zb(z), { nv: 5, curl: -0.06 });
  }
}

/** A checkered loincloth torn into strips, over crushed herbs. i: 0, 1 hind leg left, right; 2, 3 foreleg; 4 round the brow. */
function buildWrap(s, i) {
  const n = i % 2 ? 'R' : 'L', sd = i % 2 ? -1 : 1, red = new THREE.Color('#b3261e'), white = new THREE.Color('#efe6d2'), leafy = new THREE.Color('#6f9a2c'), mix = (a, b, t) => [[a + n, 1 - t], [b + n, t]];
  const weave2 = (u, v) => { const p = Math.abs(u % 2) < 1, q = Math.abs(v % 2) < 1; return p && q ? red : p || q ? red.clone().lerp(white, 0.55) : white; }; // the check is painted into the corners of the mesh
  const tails = (p, out, b) => { for (const [dx, l] of [[-0.5, 0.11], [0.45, 0.085]]) s.lock([p, p.clone().addScaledVector(out, 0.022).add(V(0, -0.02, dx * 0.05)), p.clone().addScaledVector(out, 0.03).add(V(0, -l, dx * 0.1))], (t) => [0.0035, lerp(0.011, 0.017, t)], { col: red, col2: white, mat: M.cloth, b, n: 8, seg: 6, up: V(0, 0, 1) }); s.ball(p.clone().addScaledVector(out, 0.008), 0.017, red, M.cloth, b, 6); };
  /** Rows of flat-coloured squares. P(u, v) -> point; cells across and along. */
  const cloth = (P, nu, nv, b) => { for (let j = 0; j < nv; j++) for (let i2 = 0; i2 < nu; i2++) { const c = weave2(i2, j), g = [0, 1].map((dj) => [0, 0.5, 1].map((di) => { const u = (i2 + di) / nu, v = (j + dj) / nv; return s.v(P(u, v), c, M.cloth, b(v)); })); s.sheet(g); } };
  if (i === 4) { const b = [['head', 1]]; cloth((u, v) => H(lerp(1.105, 1.19, v) + 0.03 * Math.cos(u * TAU), u * TAU, 0.006 + 0.009 * Math.sin(Math.PI * (0.1 + 0.8 * v)) ** 0.5), 40, 3, () => b); tails(H(1.15, 1.25, 0.014), V(1, 0.1, -0.1), b); return; }
  const leg = i > 1 ? curve([[0.13, 0.34, 0.405, 0.09, 1], [0.17, 0.34, 0.395, 0.091, 1], [0.27, 0.337, 0.36, 0.098, 1.05], [0.36, 0.335, 0.335, 0.105, 1.1], [0.44, 0.325, 0.355, 0.112, 1.1], [0.5, 0.315, 0.375, 0.119, 1.1]]) : curve([[0.13, 0.34, -0.48, 0.087, 1], [0.15, 0.34, -0.475, 0.087, 1], [0.25, 0.335, -0.42, 0.095, 1.05], [0.36, 0.33, -0.365, 0.11, 1.1], [0.47, 0.31, -0.405, 0.134, 1.1], [0.53, 0.3, -0.43, 0.145, 1.1]]);
  const bones = (y) => (i > 1 ? mix('arm', 'fore', smooth(0.48, 0.2, y)) : mix('thigh', 'shin', smooth(0.5, 0.22, y))), top = i > 1 ? 0.42 : 0.44, N = 4, h = 0.24 / N, on = (a, y, o) => { const [x, z, r, k] = leg(y); return V(sd * x + Math.sin(a) * (r + o), y, z + Math.cos(a) * (r * k + o)); };
  for (let j = 0; j < N; j++) cloth((u, v) => on(u * TAU, top - (j + v * 1.12) * h + 0.014 * Math.sin(u * TAU + j), lerp(0.007, 0.018, v)), 22, 2, (v) => bones(top - (j + v) * h)); // each turn lies over the next
  for (let q = 0; q < 6; q++) { const a = q * 1.05 + 0.3, p = on(a, top - 0.02, 0.004), out = V(Math.sin(a), 0, Math.cos(a)), d = V(out.x * 0.45, 1, out.z * 0.45).normalize(), nn = out.clone().addScaledVector(d, -out.dot(d)).normalize(), x = V().crossVectors(d, nn), L = 0.07 + 0.02 * (q % 2); s.sheet([0, 0.4, 0.75, 1].map((v) => [-1, 0, 1].map((u) => s.v(p.clone().addScaledVector(d, L * v).addScaledVector(x, u * 0.02 * Math.sin(Math.PI * (0.25 + 0.72 * v))).addScaledVector(nn, 0.006 * (1 - u * u)), leafy, M.cloth, bones(top))))); } // herbs peeping out
  const [x, z, r] = leg(top - 0.05); tails(V(sd * (x + r + 0.016), top - 0.05, z), V(sd, 0, 0), bones(top - 0.05));
}

/** Panniers hang on the flanks behind the rider; shape matches the hunter's basket interface. */
export const PANNIER = (sd) => ({ h: 0.36, axis: (t) => V(sd * 0.605, 0.62 + t * 0.36, -0.6), radius: (t) => [lerp(0.1, 0.15, t), lerp(0.14, 0.195, t)] });

function buildTack(s) {
  const C2 = HC, L = M.leather, mid = (z) => zb(z);
  // blanket, seat, flaps
  s.plate((u, v) => S(lerp(-0.36, 0.25, v), (u - 0.5) * 2.7, 0.034), { nu: 34, nv: 10, th: 0.006, col: C2.red, mat: M.cloth, rim: C2.brass, b: (u, v) => mid(lerp(-0.36, 0.25, v)), ax: V(0, 0.8, -0.05) });
  for (const k of [0.42, 0.46]) s.lock(Array.from({ length: 25 }, (_, i) => S(-0.33, (i / 24 - 0.5) * 2.6, k === 0.42 ? 0.04 : 0.04).add(V(0, 0, (k - 0.42) * 0.9))), () => [0.003, 0.006], { col: C2.scaleL, mat: M.cloth, b: mid(-0.33), n: 40, seg: 5, up: V(0, 0, 1) });
  const seat = (u, v) => { const q = Math.abs(u - 0.5) * 2, z = lerp(-0.31, 0.21, v) * (1 - 0.18 * q * q); return S(z, (u - 0.5) * 1.5, 0.05 + 0.1 * smooth(0.3, 0.0, v) * (1 - q * 0.75) + 0.075 * smooth(0.8, 1, v) * (1 - q * 0.9) + 0.012 * (1 - q)); };
  s.plate(seat, { nu: 18, nv: 16, th: 0.022, col: C2.leather, mat: L, rim: C2.leatherD, b: (u, v) => mid(lerp(-0.31, 0.21, v)), ax: V(0, 0.8, -0.05) });
  for (const sd of [1, -1]) {
    s.plate((u, v) => S(lerp(-0.14, 0.14, u) * (1 - 0.25 * v), sd * lerp(0.55, 1.34, v), 0.046 + 0.004 * Math.sin(v * 3)), { nu: 8, nv: 10, th: 0.008, col: C2.strap, mat: L, rim: C2.leatherD, b: (u) => mid(lerp(-0.14, 0.14, u)), ax: V(0, 0.8, 0) });
    // stirrup
    const bb = [['body', 1]]; s.lock([S(0.05, sd * 0.75, 0.056), S(0.055, sd * 1.1, 0.066), V(sd * 0.55, 0.92, 0.06), V(sd * 0.575, 0.885, 0.06)], () => [0.005, 0.016], { col: C2.leatherD, mat: L, b: bb, n: 12, seg: 6, up: V(0, 0, 1) });
    s.lock([[0, 0.89], [0.045, 0.868], [0.062, 0.82], [0.055, 0.8], [0, 0.798], [-0.055, 0.8], [-0.062, 0.82], [-0.045, 0.868], [0, 0.89]].map(([x, y]) => V(sd * 0.575 + x, y, 0.06)), () => [0.008, 0.013], { col: C2.brass, mat: M.brass, b: bb, n: 36, seg: 6, up: V(0, 0, 1) });
    // reins, tied to the feelers
    s.lock([H(1.345, sd * 2.0, 0.012), H(1.18, sd * 1.8, 0.05), V(sd * 0.44, 0.96, 0.88), S(0.58, sd * 1.05, 0.21), S(0.36, sd * 0.62, 0.17), S(0.19, sd * 0.1, 0.14)], () => [0.0075, 0.0045], { col: C2.leatherD, mat: L, n: 34, seg: 6, b: (t) => (t < 0.25 ? [['head', 1]] : t < 0.5 ? [['head', 1 - (t - 0.25) * 4], ['chest', (t - 0.25) * 4]] : [['chest', 1 - smooth(0.6, 1, t)], ['body', smooth(0.6, 1, t) + 0.001]]) });
  }
  const ring = (P, z, o, w, col, b) => s.lock(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return P(z, a, lerp(0.002, o, smooth(-0.55, 0.0, Math.cos(a)))); }), () => [0.005, w], { col, mat: L, b, n: 64, seg: 6, up: V(0, 0, 1) });
  ring(S, -0.1, 0.046, 0.024, C2.leatherD, zb(-0.1)); ring(S, 0.09, 0.046, 0.02, C2.leatherD, zb(0.09));
  s.ball(S(0.215, 0, 0.15), { x: 0.03, y: 0.026, z: 0.03 }, C2.brass, M.brass, zb(0.2), 8);
  // panniers on straps, bedroll on top
  const rb = [['rump', 1]];
  for (const sd of [1, -1]) weave(s, { C: HC, M: HM }, PANNIER(sd), rb, { N: 13, tight: 4, stakes: 6, turn: 0.9 });
  for (const z of [-0.5, -0.7]) s.lock([-1.45, -1.2, -0.9, -0.5, 0, 0.5, 0.9, 1.2, 1.45].map((a) => S(z, a, 0.052 + 0.014 * smooth(1.2, 1.45, Math.abs(a)))), () => [0.005, 0.017], { col: C2.strap, mat: L, b: rb, n: 40, seg: 6, up: V(0, 0, 1) });
  const y = S(-0.6, 0, 0.1).y, roll = (x, r) => Array.from({ length: 1 }, () => [x, r])[0], g = [];
  for (const [x, r] of [roll(-0.27, 0.001), roll(-0.27, 0.05), roll(-0.262, 0.07), roll(-0.1, 0.075), roll(0.1, 0.075), roll(0.262, 0.07), roll(0.27, 0.05), roll(0.27, 0.001)]) { const row = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; row.push(s.v(V(x, y + Math.cos(a) * r, -0.6 + Math.sin(a) * r), '#566b4c', M.cloth, rb)); } g.push(row); }
  s.sheet(g); for (const x of [-0.15, 0.15]) s.lock(Array.from({ length: 21 }, (_, i) => V(x, y + Math.cos((i / 20) * TAU) * 0.079, -0.6 + Math.sin((i / 20) * TAU) * 0.079)), () => [0.004, 0.012], { col: C2.leatherD, mat: L, b: rb, n: 30, seg: 6, up: V(1, 0, 0) });
}

/** What holds a big find on its back: cloth to lie in, a checkered sash or two over it, and crossed ropes down to the saddle. k: one metre of the world in the pet's own measure. */
export function buildLash(s, kind, k, body = S) {
  const S = body;
  const b = [['body', 1]], red = new THREE.Color('#b3261e'), white = new THREE.Color('#efe6d2'), pink = red.clone().lerp(white, 0.55), pad = '#cbb78c', egg = kind === 'egg', def = egg ? BIG.tiger : BIG.scale, up = S(-0.06, 0, 0.145).y + def.back[0] * k, zc = -0.06 - def.back[1] * k;
  // a point on the find, o above its surface. Egg: a round it from the top, t along it from the blunt end in front. Scale: a 0..1 across, t from tip to root
  const on = (a, t, o) => { let p; if (egg) { const [h, c] = eggAt(t); p = V(Math.sin(a) * (c + o), h + o * Math.sin(t), Math.cos(a) * (c + o)); } else { p = scaleAt(1 - a, t, 1).clone(); p.z += o; } return p.applyQuaternion(def.back[2]).multiplyScalar(k).add(V(0, up, zc)); };
  /** Checkered cloth from flank to flank. row(v): the points its thread v (0..1 across the width) runs through. */
  const sash = (row, nu, nv) => {
    const g = Array.from({ length: nv + 1 }, (_, j) => new THREE.CatmullRomCurve3(row(j / nv)).getSpacedPoints(nu * 2));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = i % 2, q = j % 2, c = p && q ? red : p || q ? pink : white; s.sheet([0, 1].map((dj) => [0, 1, 2].map((di) => s.v(g[j + dj][i * 2 + di], c, M.cloth, b)))); }
  };
  const cord = (pts, r = 0.0115, n = 46) => s.lock(pts, () => [r * k, r * k], { col: '#c9a768', col2: '#b8935a', mat: M.wicker, b, n, seg: 6, up: V(0.3, 0, 1) });
  const knot = (p, out, col, c2, mat, r) => { s.ball(p.clone().addScaledVector(out, 0.012 * k), r * k, col, mat, b, 7); for (const [dx, l] of [[-0.6, 0.16], [0.5, 0.125]]) s.lock([p, p.clone().addScaledVector(out, 0.035 * k).add(V(0, -0.02 * k, dx * 0.07 * k)), p.clone().addScaledVector(out, 0.045 * k).add(V(0, -l * k, dx * 0.15 * k))], (t) => (mat === M.cloth ? [0.004 * k, lerp(0.013, 0.024, t) * k] : [r * 0.45 * k, r * 0.45 * k]), { col, col2: c2, mat, b, n: 8, seg: 6, up: V(0, 0, 1) }); };
  const mirror = (pts) => pts.map((p) => V(-p.x, p.y, p.z)), cuts = []; // cuts: how much of the mesh there is after the cloth to lie in, after the sash, and with the ropes
  if (egg) {
    s.lock(Array.from({ length: 33 }, (_, i) => { const q = (i / 32) * TAU; return V(Math.sin(q) * 0.19 * k, up - 0.27 * k + 0.012 * Math.sin(q * 5), zc + Math.cos(q) * 0.275 * k); }), (t) => [(0.052 + 0.004 * Math.sin(t * 90)) * k, (0.05 + 0.004 * Math.sin(t * 90)) * k], { col: pad, mat: M.cloth, b, n: 64, seg: 10, up: V(0, 1, 0) }); cuts.push(s.idx.length);
    sash((v) => { const t = lerp(-0.56, 0.2, v), o = 0.013 + 0.005 * Math.cos(v * TAU * 2), z = lerp(on(0, t, 0).z, -0.05, 0.5); return [S(z, -1.2, 0.05), S(z, -0.86, 0.075), ...Array.from({ length: 13 }, (_, i) => on(lerp(-1.95, 1.95, i / 12), t, o)), S(z, 0.86, 0.075), S(z, 1.2, 0.05)]; }, 43, 7); cuts.push(s.idx.length);
    const x = [S(0.19, 1.08, 0.06), S(0.2, 0.74, 0.115), ...[1.8, 1.3, 0.85, 0.42, 0, -0.42, -0.85, -1.3, -1.8].map((a) => on(a, -a * 0.38 + 0.02, 0.034)), S(-0.27, -0.74, 0.115), S(-0.26, -1.08, 0.06)]; cord(x); cord(mirror(x));
    cord([S(0.232, 0, 0.13), ...[-1.32, -1.05, -0.75, -0.45, 0, 0.4, 0.8, 1.1, 1.33].map((t) => on(0, t, t > -0.7 && t < 0.35 ? 0.038 : 0.014)), S(-0.345, 0, 0.11)], 0.0105, 54);
    knot(on(1.25, -0.2, 0.014), V(0.95, 0.3, 0), red, white, M.cloth, 0.027); knot(on(0, 0.0, 0.04), V(0.1, 1, 0), '#c9a768', '#a8834a', M.wicker, 0.024);
  } else {
    for (const sd of [1, -1]) s.lock([-0.3, -0.24, 0, 0.24, 0.3].map((z) => V(sd * 0.25 * k, up - 0.085 * k, zc + z * k)), (t) => { const r = 0.082 * k * Math.sqrt(Math.max(0.02, 1 - Math.max(0, Math.abs(t - 0.5) * 2 - 0.82) ** 2 * 30)); return [r, r]; }, { col: pad, mat: M.cloth, b, n: 30, seg: 12, up: V(0, 1, 0) }); cuts.push(s.idx.length);
    for (const t0 of [0.76, 0.36]) sash((v) => { const t = t0 + (v - 0.5) * 0.14, o = 0.012 + 0.004 * Math.cos(v * TAU), z = lerp(on(0.5, t, 0).z, -0.05, 0.25); return [S(z, -1.22, 0.05), S(z, -1.0, 0.07), ...Array.from({ length: 13 }, (_, i) => on(lerp(0.985, 0.015, i / 12), t, o)), S(z, 1.0, 0.07), S(z, 1.22, 0.05)]; }, 41, 3); cuts.push(s.idx.length);
    const x = [S(0.27, 1.12, 0.05), S(0.3, 0.98, 0.1), ...Array.from({ length: 11 }, (_, i) => on(lerp(0.02, 0.98, i / 10), lerp(0.86, 0.24, i / 10), 0.03)), S(-0.3, -0.98, 0.1), S(-0.29, -1.12, 0.05)]; cord(x); cord(mirror(x));
    knot(on(0.5, 0.555, 0.034), V(0.1, 1, 0), '#c9a768', '#a8834a', M.wicker, 0.026); knot(on(0.06, 0.76, 0.012), V(0.9, 0.4, 0), red, white, M.cloth, 0.026);
  }
  return [...cuts, Infinity];
}

export function buildArmadillo(env) {
  const index = Object.fromEntries(NAMES.map((n, i) => [n, i])), bones = {}, list = [];
  for (const n of NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const root = new THREE.Group(), mat = creatureMaterial(env), skeleton = new THREE.Skeleton(list); root.add(bones.body);
  const mesh = (fn) => { const s = new Skin(index); fn(s); const m = new THREE.SkinnedMesh(s.geometry(), mat.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };
  const beast = mesh(buildBeast), tack = mesh(buildTack), bare = mesh(buildBare); root.updateMatrixWorld(true); skeleton.calculateInverses(); const wraps = [0, 1, 2, 3, 4].map((i) => { const m = mesh((s) => buildWrap(s, i)); m.visible = false; return m; }); for (const m of [beast, tack, bare, ...wraps]) m.bind(skeleton, new THREE.Matrix4());
  const seat = new THREE.Object3D(); seat.position.set(0, S(-0.06, 0, 0.145).y - BONES.body[2], -0.06 - BONES.body[3]); bones.body.add(seat);
  /** Cloth and ropes for a find of this kind; the caller takes the mesh away again. */
  const lash = (kind, k) => { let cuts; const m = mesh((s) => { cuts = buildLash(s, kind, k); }); m.cuts = cuts; m.bind(skeleton, new THREE.Matrix4()); return m; };
  return { root, bones, rest: BONES, tack, bare, wraps, lash, seat, damage: mat.damage, packs: { bone: bones.rump, origin: V(...BONES.rump.slice(1)), shapes: [PANNIER(1), PANNIER(-1)], each: 30 }, legs: [['thigh', 'shin', 'foot', 1, 0], ['arm', 'fore', 'paw', -1, 1]], tail: ['tail1', 'tail2', 'tail3', 'tail4'] };
}
