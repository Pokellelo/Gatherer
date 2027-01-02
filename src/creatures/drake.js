// The hill drake: a nest-keeping giant, broad as a cart, tiger-striped, with great horn scales and a garden on its back.
// Modelled at about the size of a pony, faces +z, +x is its left; the world shows it SIZE times larger.
import * as THREE from 'three';
import { Skin, M as HM, creatureMaterial } from '../player/skin.js';
import { both, curve, horn, surfaceOf, zloft } from '../pets/armadillo.js';
import { PLANTS } from '../world/flora.js';
import { foliageMaterial } from '../world/vegetation.js';
import { Plates } from './plates.js';
import { clamp01, lerp, rng, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const SIZE = 2.9;
const BONES = {
  body: [null, 0, 0.86, -0.05], rump: ['body', 0, 0.86, -0.45], chest: ['body', 0, 0.86, 0.32], neck: ['chest', 0, 0.9, 0.74], head: ['neck', 0, 0.93, 1.12], jaw: ['head', 0, 0.84, 1.16],
  tail1: ['rump', 0, 0.76, -1.0], tail2: ['tail1', 0, 0.63, -1.4], tail3: ['tail2', 0, 0.48, -1.82], tail4: ['tail3', 0, 0.35, -2.24], tailE: ['tail4', 0, 0.27, -2.66],
  ...both({ lid: ['head', 0.215, 0.998, 1.335], ear: ['head', 0.19, 1.08, 1.12], arm: ['chest', 0.4, 0.68, 0.46], fore: ['arm*', 0.46, 0.38, 0.36], paw: ['fore*', 0.46, 0.1, 0.48], thigh: ['rump', 0.38, 0.72, -0.54], shin: ['thigh*', 0.46, 0.4, -0.38], foot: ['shin*', 0.47, 0.1, -0.56] }),
};
const NAMES = Object.keys(BONES), M = { ...HM, hide: (side) => [0.6, side, 15], horny: (edge) => [0.4, edge, 16], eye: [0.08, 0, 0], wet: [0.3, 0, 12] };
const C = { hide: '#a0682a', belly: '#c2a676', jade: ['#1d7a5d', '#2c9a72', '#136049'], horn: '#6b5840', hornT: '#d9c9a0', mouth: '#8e3038', claw: '#2b241d' };

// z, height of the middle, half width, half height
const torso = curve([[-1.12, 0.78, 0.16, 0.17], [-1.0, 0.8, 0.27, 0.27], [-0.8, 0.84, 0.4, 0.37], [-0.55, 0.86, 0.48, 0.42], [-0.2, 0.86, 0.52, 0.45], [0.15, 0.86, 0.52, 0.45], [0.42, 0.87, 0.48, 0.42], [0.62, 0.89, 0.4, 0.36], [0.8, 0.91, 0.3, 0.285], [0.98, 0.93, 0.235, 0.225], [1.14, 0.94, 0.215, 0.2]]);
const skull = curve([[1.02, 0.95, 0.19, 0.18], [1.14, 0.965, 0.25, 0.19], [1.26, 0.965, 0.262, 0.178], [1.38, 0.945, 0.225, 0.15], [1.5, 0.92, 0.178, 0.122], [1.62, 0.9, 0.155, 0.108], [1.72, 0.89, 0.14, 0.094], [1.78, 0.882, 0.1, 0.066], [1.8, 0.878, 0.002, 0.002]]);
const chin = curve([[1.06, 0.875, 0.16, 0.1], [1.18, 0.855, 0.215, 0.085], [1.34, 0.85, 0.2, 0.066], [1.52, 0.838, 0.15, 0.054], [1.64, 0.835, 0.125, 0.046], [1.735, 0.835, 0.085, 0.034], [1.76, 0.836, 0.002, 0.002]]);
const S0 = surfaceOf(torso), K0 = surfaceOf(skull), J0 = surfaceOf(chin);
/** The back is broad and nearly flat, so that one could stand on it. */
export const back = (z, a, o = 0) => { const p = S0(z, a, o), y = torso(z)[0]; if (p.y > y) p.y = y + (p.y - y) * (0.86 + 0.14 * Math.abs(Math.sin(a))); return p; };
const H = (z, a, o = 0) => { const p = K0(z, a, o), y = skull(z)[0]; if (p.y < y - 0.03) p.y = y - 0.03 + (p.y - y + 0.03) * 0.35; return p; }; // flat palate: the jaw closes against it
export const zb = (z) => (z < -0.05 ? [['body', smooth(-0.55, -0.08, z) + 0.001], ['rump', 1 - smooth(-0.55, -0.08, z)]] : z < 0.6 ? [['body', 1 - smooth(-0.02, 0.42, z) + 0.001], ['chest', smooth(-0.02, 0.42, z)]] : [['chest', 1 - smooth(0.62, 0.9, z) + 0.001], ['neck', smooth(0.62, 0.9, z) * (1 - smooth(1.0, 1.2, z))], ['head', smooth(1.0, 1.2, z)]]);
const HD = [['head', 1]], JW = [['jaw', 1]], range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

const S = back;
/** One great scale growing from p along d, domed towards n. L, W, H: length, half width, height. */
function scute(s, p, d, n, L, W, H, b, { nu = 6, nv = 7, tip = 0.25, loose = false } = {}) {
  const from = s.p.length / 3;
  const x = V().crossVectors(d, n).normalize(), c0 = new THREE.Color(C.jade[Math.floor(s.r() * 3)]).lerp(new THREE.Color('#5a6a3a'), s.r() * 0.35);
  for (const f of [1, -0.25]) s.sheet(Array.from({ length: nv + 1 }, (_, j) => { const v = j / nv, w = W * Math.min(1, 0.55 + 1.1 * v) * Math.sqrt(Math.max(0.0001, 1 - Math.max(0, (v - 0.5) / 0.505) ** 2.4)); return Array.from({ length: nu + 1 }, (_, i) => { const u = (i / nu) * 2 - 1, e = Math.max(Math.abs(u) ** 2, smooth(0.5, 1, v)); return s.v(p.clone().addScaledVector(d, L * v).addScaledVector(x, w * u).addScaledVector(n, f * H * (1 - u * u * 0.8) * Math.sin(Math.PI * (0.12 + 0.8 * v)) + tip * L * v * v * 0.3), c0.clone().multiplyScalar(lerp(0.55, 1.1, smooth(0, 0.5, v))), M.horny(e), b); }); }));
  if (loose) s.plates.push({ bone: b.reduce((a, c) => (c[1] > a[1] ? c : a))[0], p: p.clone().addScaledVector(d, L * 0.5), from, to: s.p.length / 3 });
}

function buildBody(s) {
  const hide = new THREE.Color(C.hide), belly = new THREE.Color(C.belly), side = (a) => smooth(-0.85, -0.1, Math.cos(a)), skin = (a) => belly.clone().lerp(hide, side(a));
  const sheet = (P, zs, bones, n, lo = 0) => s.sheet(zs.map(([z, o]) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return s.v(P(z, a, o), skin(a), M.hide(Math.max(lo, side(a))), bones(z)); })));
  sheet(S, range(-1.12, 1.14, 46).map((z) => [z, 0]), zb, 44);
  // great scales: five rows along the back, overlapping towards the tail, leaving a mossy hollow in the middle
  for (let row = 0, z = 0.86; z > -1.05; row++, z -= 0.155) {
    const [, w] = torso(z), big = smooth(0.15, 0.45, w), n = 5;
    for (let i = 0; i < n; i++) { const k = i - 2 + (row % 2 ? 0.5 : 0); if (row % 2 && i === n - 1) continue; const a = k * 0.5, q = Math.abs(a), p = S(z, a, -0.006), N = S(z, a, 0.1).sub(S(z, a, 0)).normalize(), D = S(z - 0.05, a).sub(S(z + 0.05, a)).normalize(), up = lerp(0.06, 0.24, smooth(0.3, 0.95, q)); scute(s, p, D.clone().multiplyScalar(Math.cos(up)).addScaledVector(N, Math.sin(up)), N.clone().multiplyScalar(Math.cos(up)).addScaledVector(D, -Math.sin(up)), lerp(0.18, 0.3, big), lerp(0.07, 0.145, big), lerp(0.018, 0.03, big), zb(z), { loose: true }); }
  }
  // a fringe of pointed plates down each flank
  for (const sd of [1, -1]) for (let i = 0; i < 15; i++) { const z = lerp(0.72, -1.0, i / 14), a = sd * 1.36, N = S(z, a, 0.1).sub(S(z, a, 0)).normalize(), D = V(0, -0.25, -1).addScaledVector(N, 0.5).normalize(); scute(s, S(z, a, -0.01), D, N.clone().add(V(0, 0.8, 0)).normalize(), 0.2, 0.06, 0.02, zb(z), { nu: 4, nv: 6, loose: true }); }

  // skull, lips, brow
  const top = (a) => skin(a).lerp(new THREE.Color('#8a5a22'), 0.35 * Math.max(0, Math.cos(a)));
  s.sheet([...range(1.02, 1.74, 30), 1.76, 1.775, 1.79, 1.8].map((z) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU, under = Math.cos(a) < -0.35; return s.v(H(z, a), under ? C.mouth : top(a), under ? M.wet : M.hide(0.55 * Math.max(0, Math.cos(a) + 0.4)), HD); })));
  s.sheet([...range(1.06, 1.72, 22), 1.735, 1.75, 1.76].map((z) => Array.from({ length: 37 }, (_, i) => { const a = (i / 36) * TAU, up = Math.cos(a) > 0.3, p = J0(z, a); if (up) p.y -= 0.45 * (p.y - chin(z)[0]); return s.v(p, up ? C.mouth : belly, up ? M.wet : M.hide(0), z < 1.16 ? [['jaw', smooth(1.02, 1.16, z)], ['head', 1 - smooth(1.02, 1.16, z)]] : JW); })));
  s.ball(V(0, 0.84, 1.42), { x: 0.09, y: 0.022, z: 0.24 }, '#c25563', M.wet, JW, 10);
  for (const sd of [1, -1]) {
    const n = sd > 0 ? 'L' : 'R', L = (o) => [[o + n, 1]];
    for (let i = 0; i < 9; i++) { const z = lerp(1.3, 1.73, i / 8), w = skull(z)[1] * 0.9, l = [0.04, 0.045, 0.05, 0.06, 0.05, 0.05, 0.09, 0.06, 0.05][i], x = sd * w * (i === 8 ? 0.55 : 1), y = skull(z)[0] - 0.045; horn(s, [V(x, y, z), V(x * 1.02, y - l * 0.5, z + 0.004), V(x * 0.98, y - l, z - 0.006)], (t) => lerp(0.014, 0.002, t), () => '#efe6cc', M.bone, HD, 4, 6); }
    for (let i = 0; i < 7; i++) { const z = lerp(1.34, 1.69, i / 6), w = chin(z)[1] * 0.86, l = [0.035, 0.04, 0.045, 0.04, 0.04, 0.07, 0.05][i]; horn(s, [V(sd * w, 0.85, z), V(sd * w * 1.02, 0.85 + l * 0.5, z), V(sd * w, 0.85 + l, z - 0.005)], (t) => lerp(0.012, 0.002, t), () => '#efe6cc', M.bone, JW, 4, 6); }
    // amber eye under a heavy brow
    const e = H(1.335, sd * 1.08, -0.02), o = H(1.335, sd * 1.08, 0.1).sub(e).add(V(0, 0, 0.05)).normalize(), lid = V(sd * BONES.lidL[1], BONES.lidL[2], BONES.lidL[3]); s.ball(e, 0.034, '#d98a10', M.eye, HD, 14); s.ball(e.clone().addScaledVector(o, 0.0265), { x: 0.0085, y: 0.021, z: 0.0105 }, '#080503', M.eye, HD, 10); s.ball(e.clone().addScaledVector(o, 0.033).add(V(0, 0.011, 0.004)), 0.005, '#ffffff', M.eye, HD, 6); s.ball(lid.copy(e), 0.039, '#7d4f20', M.hide(0.6), [['lid' + n, 1]], 12); scute(s, H(1.42, sd * 0.86, -0.004), V(sd * 0.1, 0.03, -1).normalize(), V(sd * 0.55, 0.83, 0).normalize(), 0.19, 0.052, 0.03, HD, { nu: 5, nv: 7, tip: 0 });
    for (let i = 0; i < 4; i++) { const z = 1.44 - i * 0.075, p = H(z, sd * (0.62 + i * 0.04), -0.004), N = H(z, sd * 0.66, 0.1).sub(H(z, sd * 0.66)).normalize(); scute(s, p, V(sd * 0.35, 0.18, -1).normalize(), N, 0.12 + i * 0.02, 0.045 + i * 0.006, 0.02, HD, { nu: 4, nv: 6 }); }
    s.ball(H(1.755, sd * 0.62, -0.006), { x: 0.016, y: 0.012, z: 0.016 }, '#140b08', M.eye, HD, 8);
    // swept horns, and a frill that lifts with the ear bones
    const b = H(1.16, sd * 0.62, -0.03), c0 = new THREE.Color(C.horn), c1 = new THREE.Color(C.hornT); horn(s, [b, b.clone().add(V(sd * 0.08, 0.1, -0.07)), b.clone().add(V(sd * 0.17, 0.17, -0.22)), b.clone().add(V(sd * 0.2, 0.2, -0.4)), b.clone().add(V(sd * 0.15, 0.28, -0.56))], (t) => lerp(0.066, 0.008, t ** 0.9) * (1 + 0.06 * Math.sin(t * 60)), (t) => c0.clone().lerp(c1, smooth(0.35, 1, t)), M.bone, HD, 30, 12);
    for (let i = 0; i < 5; i++) { const q = lerp(-0.1, 1.25, i / 4), p = V(sd * 0.2, 1.06 - i * 0.055, 1.12), d = V(sd * Math.cos(q - 0.35), -Math.sin(q - 0.35) * 0.7 + 0.25, -0.75).normalize(); scute(s, p, d, V(sd * 0.3, 0.5, 0.9).addScaledVector(d, -V(sd * 0.3, 0.5, 0.9).dot(d)).normalize(), 0.3 - Math.abs(i - 1.5) * 0.03, 0.062, 0.016, L('ear'), { nu: 4, nv: 7 }); }

    // pillar legs with broad clawed feet
    const ring = (x, y, z, r, k, b2) => ({ c: [sd * x, y, z], rx: r, rz: r * k, b: b2 }), mix = (a, b2, t) => [[a + n, 1 - t], [b2 + n, t]], leg = { seg: 22, col: hide, mat: M.hide(0.75) };
    s.loft([ring(0.3, 0.95, 0.44, 0.16, 1.2, [['chest', 1]]), ring(0.365, 0.8, 0.46, 0.2, 1.15, [['chest', 0.5], ['arm' + n, 0.5]]), ring(0.415, 0.65, 0.44, 0.19, 1.1, L('arm')), ring(0.445, 0.5, 0.395, 0.162, 1.1, mix('arm', 'fore', 0.2)), ring(0.46, 0.38, 0.365, 0.148, 1.12, mix('arm', 'fore', 0.5)), ring(0.46, 0.27, 0.4, 0.138, 1.08, mix('arm', 'fore', 0.9)), ring(0.46, 0.17, 0.45, 0.128, 1.05, L('fore')), ring(0.46, 0.1, 0.48, 0.13, 1.1, mix('fore', 'paw', 0.6)), ring(0.46, 0.04, 0.5, 0.135, 1.15, L('paw'))], leg);
    s.loft([ring(0.27, 0.95, -0.58, 0.18, 1.3, [['rump', 1]]), ring(0.33, 0.8, -0.57, 0.235, 1.25, [['rump', 0.5], ['thigh' + n, 0.5]]), ring(0.39, 0.66, -0.52, 0.23, 1.2, L('thigh')), ring(0.43, 0.52, -0.44, 0.19, 1.12, mix('thigh', 'shin', 0.15)), ring(0.46, 0.4, -0.385, 0.155, 1.12, mix('thigh', 'shin', 0.5)), ring(0.465, 0.28, -0.46, 0.135, 1.06, mix('thigh', 'shin', 0.9)), ring(0.47, 0.17, -0.53, 0.125, 1.02, L('shin')), ring(0.47, 0.1, -0.55, 0.13, 1.1, mix('shin', 'foot', 0.6)), ring(0.47, 0.04, -0.53, 0.135, 1.2, L('foot'))], leg);
    for (const [x, z, f] of [[0.46, 0.58, 'paw'], [0.47, -0.45, 'foot']]) { s.ball(V(sd * x, 0.055, z - 0.02), { x: 0.135, y: 0.062, z: 0.16 }, '#a87434', M.hide(0.4), L(f), 12); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.075, l = [0.07, 0.09, 0.09, 0.07][i]; s.ball(V(sd * (x + u), 0.045, z + 0.1 + l * 0.4), { x: 0.036, y: 0.04, z: 0.07 }, '#a87434', M.hide(0.3), L(f), 8); horn(s, [V(sd * (x + u), 0.05, z + 0.13 + l * 0.5), V(sd * (x + u), 0.05, z + 0.18 + l * 0.6), V(sd * (x + u), 0.012, z + 0.225 + l * 0.7)], (t) => lerp(0.024, 0.003, t), () => C.claw, M.bone, L(f), 5, 7); } }
  }

  // tail: hide below, a double row of plates above, ending in a spread of long ones
  const T = ['tail1', 'tail2', 'tail3', 'tail4'], tp = [...T, 'tailE'].map((k) => V(...BONES[k].slice(1))), line = [V(0, 0.81, -0.86), ...tp], cur = new THREE.CatmullRomCurve3(line), rad = (t) => lerp(0.27, 0.05, Math.pow(t, 0.8));
  const tb = (t) => { const q = clamp01((t - 0.08) / 0.92) * 4, i = Math.min(3, Math.floor(q)); return t < 0.08 ? [['rump', 1 - t * 8], ['tail1', t * 8 + 0.01]] : [[T[i], 1], ...(i && q - i < 0.4 ? [[T[i - 1], 0.4 - (q - i)]] : [])]; };
  s.sheet(range(0, 1, 60).map((t) => { const p = cur.getPoint(t), d = cur.getTangent(t), up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), x = V().crossVectors(up, d).normalize(), R = rad(t); return Array.from({ length: 23 }, (_, i) => { const a = (i / 22) * TAU; return s.v(p.clone().addScaledVector(up, Math.cos(a) * R * 0.92).addScaledVector(x, Math.sin(a) * R), skin(a), M.hide(side(a)), tb(t)); }); }));
  for (let i = 0; i < 15; i++) { const t = lerp(0.04, 0.94, i / 14), p = cur.getPoint(t), d = cur.getTangent(t), up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), x = V().crossVectors(up, d).normalize(), R = rad(t); for (const sd of [1, -1]) { const N = up.clone().multiplyScalar(0.86).addScaledVector(x, sd * 0.5).normalize(), k = 0.55; scute(s, p.clone().addScaledVector(N, R * 0.88), d.clone().multiplyScalar(Math.cos(k)).addScaledVector(N, Math.sin(k)).normalize(), N.clone().multiplyScalar(Math.cos(k)).addScaledVector(d, -Math.sin(k)), lerp(0.24, 0.13, t), lerp(0.1, 0.045, t), 0.02, tb(t), { nu: 4, nv: 6, loose: true }); } }
  for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) scute(s, tp[4].clone().add(V(0, 0.01, 0.06)), V(Math.sin(a), 0.22, -Math.cos(a) * 1.1).normalize(), V(0, 1, 0.2).normalize(), 0.34, 0.07, 0.022, [['tail4', 1]], { nu: 4, nv: 7 });
}

/** Ferns, grass and flowers that have taken root between the scales. */
function garden(bones, atlas) {
  const r = rng(77), m = foliageMaterial(atlas, [0, 0, 1e6, 2e6]), E = new THREE.Euler(), Q = new THREE.Quaternion();
  for (const [k, n, size] of [['tuft', 16, 0.3], ['fern', 9, 0.26], ['flower', 6, 0.3]]) for (const bone of ['body', 'rump', 'chest']) {
    const g = new THREE.InstancedMesh(PLANTS[k](), m, n); g.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.frustumCulled = false; g.receiveShadow = true; const o = V(...BONES[bone].slice(1)), z0 = { body: -0.05, rump: -0.62, chest: 0.42 }[bone];
    for (let i = 0; i < n; i++) { const z = z0 + (r() - 0.5) * 0.5, sd = r() < 0.5 ? 1 : -1, a = sd * (k === 'tuft' ? 0.15 + r() * 0.75 : 0.5 + r() * 0.5), sc = size * (0.55 + 0.7 * r()); g.setMatrixAt(i, new THREE.Matrix4().compose(S(z, a, -0.015).sub(o), Q.setFromEuler(E.set(0, r() * 6.3, -a * 0.6)), V(sc, sc, sc))); }
    bones[bone].add(g);
  }
}

export function buildDrake(env, atlas) {
  const index = Object.fromEntries(NAMES.map((n, i) => [n, i])), bones = {}, list = [];
  for (const n of NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const root = new THREE.Group(), mat = creatureMaterial(env), skeleton = new THREE.Skeleton(list), s = new Skin(index); s.plates = []; root.add(bones.body); buildBody(s);
  const mesh = new THREE.SkinnedMesh(s.geometry(), mat.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true); skeleton.calculateInverses(); mesh.bind(skeleton, new THREE.Matrix4()); if (atlas) garden(bones, atlas); root.scale.setScalar(SIZE);
  return { root, bones, rest: BONES, skeleton, index, material: mat.material, damage: mat.damage, legs: [['thigh', 'shin', 'foot', 1, 0], ['arm', 'fore', 'paw', -1, 1]], tail: T4, plates: new Plates(mesh, s.plates, bones, (n) => V(...BONES[n].slice(1))) };
}
const T4 = ['tail1', 'tail2', 'tail3', 'tail4'];
