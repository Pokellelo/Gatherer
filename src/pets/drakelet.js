// A hill drake raised from a Tiger-stripe Egg: the body of the wild giant at the size of a pony, with its own saddle, panniers and bandages.
import * as THREE from 'three';
import { Skin, M } from '../player/skin.js';
import { C } from '../player/hunter.js';
import { weave } from '../player/gear.js';
import { back, buildDrake, zb } from '../creatures/drake.js';
import { buildLash } from './armadillo.js';
import { QuadRig } from './rig.js';
import { lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, L = M.leather, LIFT = 0.045; // LIFT: how far its scales stand off the hide
const S = (z, a, o = 0) => back(z, a, o + LIFT);
const PANNIER = (sd) => ({ h: 0.34, axis: (t) => V(sd * 0.73, 0.78 + t * 0.34, -0.42), radius: (t) => [lerp(0.1, 0.145, t), lerp(0.14, 0.19, t)] });
const hoop = (s, z, o, w, col) => s.lock(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return S(z, a, lerp(-LIFT + 0.006, o, smooth(-0.6, 0, Math.cos(a)))); }), () => [0.006, w], { col, mat: L, b: zb(z), n: 64, seg: 6, up: V(0, 0, 1) });

/** Saddle cloth, seat, stirrups, and a basket on either side. */
function buildTack(s) {
  const mid = V(0, 0.86, -0.05);
  s.plate((u, v) => S(lerp(-0.4, 0.26, v), (u - 0.5) * 2.5, 0.022), { nu: 34, nv: 10, th: 0.006, col: '#2f5f6a', mat: M.cloth, rim: C.brass, b: (u, v) => zb(lerp(-0.4, 0.26, v)), ax: mid });
  s.plate((u, v) => { const q = Math.abs(u - 0.5) * 2, z = lerp(-0.31, 0.21, v) * (1 - 0.18 * q * q); return S(z, (u - 0.5) * 1.3, 0.04 + 0.1 * smooth(0.3, 0, v) * (1 - q * 0.75) + 0.075 * smooth(0.8, 1, v) * (1 - q * 0.9)); }, { nu: 18, nv: 16, th: 0.022, col: C.leather, mat: L, rim: C.leatherD, b: (u, v) => zb(lerp(-0.31, 0.21, v)), ax: mid });
  for (const sd of [1, -1]) {
    const b = [['body', 1]], x = sd * 0.655; s.lock([S(0.05, sd * 0.7, 0.045), S(0.055, sd * 1.1, 0.055), V(x - sd * 0.02, 0.94, 0.06), V(x, 0.9, 0.06)], () => [0.005, 0.016], { col: C.leatherD, mat: L, b, n: 12, seg: 6, up: V(0, 0, 1) });
    s.lock([[0, 0.905], [0.045, 0.883], [0.062, 0.835], [0.055, 0.815], [0, 0.813], [-0.055, 0.815], [-0.062, 0.835], [-0.045, 0.883], [0, 0.905]].map(([o, y]) => V(x + o, y, 0.06)), () => [0.008, 0.013], { col: C.brass, mat: M.brass, b, n: 36, seg: 6, up: V(0, 0, 1) });
    weave(s, { C, M }, PANNIER(sd), [['rump', 1]], { N: 13, tight: 4, stakes: 6, turn: 0.9 });
  }
  hoop(s, -0.12, 0.034, 0.024, C.leatherD); hoop(s, 0.12, 0.034, 0.02, C.leatherD);
  for (const z of [-0.33, -0.51]) s.lock([-1.3, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.3].map((a) => S(z, a, 0.03 + 0.05 * smooth(1, 1.3, Math.abs(a)))), () => [0.005, 0.017], { col: C.strap, mat: L, b: [['rump', 1]], n: 40, seg: 6, up: V(0, 0, 1) });
  scarf(s);
}
/** A red neckerchief: this one belongs to somebody. */
function scarf(s) {
  const b = zb(0.9), z = 0.9; for (const [o, r] of [[0, 0.018], [0.03, 0.012]]) s.lock(Array.from({ length: 33 }, (_, i) => back(z + o, (i / 32) * TAU, r + 0.012)), () => [0.022, 0.014], { col: o ? '#c93a2a' : '#a82318', mat: M.cloth, b, n: 48, seg: 8, up: V(0, 0, 1) });
  const k = back(z + 0.02, Math.PI, 0.04); s.ball(k, 0.035, '#c93a2a', M.cloth, b, 8); for (const d of [1, -1]) s.lock([k, k.clone().add(V(d * 0.05, -0.06, 0.03)), k.clone().add(V(d * 0.08, -0.17, 0.02))], (t) => [lerp(0.014, 0.038, t), 0.005], { col: '#b3261e', col2: '#e8b23c', mat: M.cloth, b, n: 8, seg: 6, up: V(0, 0, 1) });
}
/** Bandages: 0 to 3 on the legs (hind left, hind right, fore left, fore right), 4 round the body. */
function buildWrap(s, i) {
  const band = (f, n, b, w) => { for (let k = 0; k < n; k++) s.lock(Array.from({ length: 25 }, (_, j) => f((j / 24) * TAU, k)), () => [0.005, w], { col: k % 2 ? '#b3261e' : '#efe6d2', mat: M.cloth, b, n: 36, seg: 5, up: V(0, 1, 0.01) }); };
  if (i === 4) { band((a, k) => S(0.34 + k * 0.035, a, lerp(0.006 - LIFT, 0.01, smooth(-0.6, 0, Math.cos(a)))), 4, zb(0.38), 0.02); return; }
  const sd = i % 2 ? -1 : 1, n = i % 2 ? 'R' : 'L', fore = i > 1; band((a, k) => V(sd * 0.465 + Math.sin(a) * 0.15, 0.19 + k * 0.032, (fore ? 0.435 - k * 0.014 : -0.515 + k * 0.016) + Math.cos(a) * 0.155), 4, [[(fore ? 'fore' : 'shin') + n, 1]], 0.019);
}

export function buildDrakelet(env) {
  const m = buildDrake(env), { root, bones, rest, skeleton } = m;
  const mesh = (fn) => { const s = new Skin(m.index); fn(s); const o = new THREE.SkinnedMesh(s.geometry(), m.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(skeleton, new THREE.Matrix4()); return o; };
  const seat = new THREE.Object3D(); seat.position.set(0, S(-0.06, 0, 0.105).y - rest.body[2], -0.06 - rest.body[3]); bones.body.add(seat);
  return { root, bones, rest, seat, damage: m.damage, legs: m.legs, tail: m.tail, tack: mesh(buildTack), bare: mesh(scarf), wraps: [0, 1, 2, 3, 4].map((i) => { const o = mesh((s) => buildWrap(s, i)); o.visible = false; return o; }),
    lash: (kind, k) => { let cuts; const o = mesh((s) => { cuts = buildLash(s, kind, k, (z, a, q) => S(z, a, q - 0.04)); }); o.cuts = cuts; return o; }, packs: { bone: bones.rump, origin: V(...rest.rump.slice(1)), shapes: [PANNIER(1), PANNIER(-1)], each: 30 } };
}

/** Four legs like the others, and eyelids. */
export class DrakeRig extends QuadRig {
  update(dt, st, ground) {
    super.update(dt, st, ground); const shut = Math.max(this.w.lie * 0.9, 1 - Math.abs(((this.t * 0.16) % 1) - 0.5) * 50); for (const n of ['lidL', 'lidR']) this.bones[n].scale.setScalar(Math.max(0.02, Math.min(1, shut)));
    this.bones.jaw.rotation.x = 0.05 + 0.03 * Math.sin(this.t * 1.5) + 0.22 * smooth(6, 10, this.sv);
  }
}
