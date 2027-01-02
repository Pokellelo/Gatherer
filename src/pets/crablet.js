// A boulder crab raised from an Ember Egg: the wild giant's shell and legs at a size one can live with, a basket tied on top.
import * as THREE from 'three';
import { Skin, M } from '../player/skin.js';
import { C } from '../player/hunter.js';
import { weave } from '../player/gear.js';
import { buildCrab, CrabRig, hipOf, LEGS, RIM, SIZE, top } from '../creatures/crab.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, F = 1 / SIZE, B = [['body', 1]];
const on = (a, q, o = 0) => top(a, q, o).multiplyScalar(F);
const BACK = { h: 0.32, axis: (t) => V(0, 1.06 + t * 0.32, -0.12), radius: (t) => [lerp(0.24, 0.31, t), lerp(0.2, 0.26, t)] };
/** A ribbon round its larger claw arm. */
function ribbon(s) {
  const b = [['armL', 1]], c = V(1.72, 1.24, 1.92).multiplyScalar(F), n = V(1.05, -0.02, 1.2).normalize(), x = V(0, 1, 0).cross(n).normalize(), y = V().crossVectors(n, x), R = 0.45 * F;
  for (const o of [-0.025, 0.025]) s.lock(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return c.clone().addScaledVector(n, o).addScaledVector(x, Math.sin(a) * R).addScaledVector(y, Math.cos(a) * R); }), () => [0.022, 0.012], { col: o < 0 ? '#a82318' : '#c93a2a', mat: M.cloth, b, n: 36, seg: 7, up: n });
  const k = c.clone().addScaledVector(y, R + 0.02); s.ball(k, 0.035, '#c93a2a', M.cloth, b, 8); for (const d of [1, -1]) s.lock([k, k.clone().add(V(d * 0.06, 0.03, 0.02)), k.clone().add(V(d * 0.13, -0.03, 0.03))], (t) => [lerp(0.012, 0.032, t), 0.005], { col: '#b3261e', col2: '#e8b23c', mat: M.cloth, b, n: 8, seg: 6, up: V(0, 0, 1) });
}
function buildTack(s) {
  weave(s, { C, M }, BACK, B, { N: 15, tight: 4, stakes: 7, turn: 0.9 });
  for (const a of [0.7, -0.7]) s.lock(Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * 2 - 1, q = Math.abs(t); return on(t < 0 ? a : a + Math.PI, q, 0.03); }), () => [0.006, 0.02], { col: C.leatherD, mat: M.leather, b: B, n: 56, seg: 6, up: V(Math.cos(a), 0, -Math.sin(a)) });
  ribbon(s);
}
/** Bandages on four of the legs, and one across the shell. */
function buildWrap(s, i) {
  if (i === 4) { for (const o of [0, 0.03, 0.06]) s.lock(Array.from({ length: 21 }, (_, j) => { const t = (j / 20) * 2 - 1; return on(t < 0 ? 1.57 : -1.57, Math.abs(t), 0.035).add(V(0, 0, o + 0.3)); }), () => [0.005, 0.018], { col: o === 0.03 ? '#b3261e' : '#efe6d2', mat: M.cloth, b: B, n: 40, seg: 5, up: V(0, 0, 1) }); return; }
  const k = [4, 5, 0, 1][i], l = LEGS[k], d = V(Math.sin(l.a), 0, Math.cos(l.a)), x = V(0, 1, 0).cross(d).normalize(), h = hipOf(l.a);
  for (let j = 0; j < 4; j++) s.lock(Array.from({ length: 21 }, (_, n) => { const a = (n / 20) * TAU; return h.clone().addScaledVector(d, 3.0 + j * 0.13).addScaledVector(x, Math.sin(a) * 0.26).add(V(0, Math.cos(a) * 0.26, 0)).multiplyScalar(F); }), () => [0.006, 0.028], { col: j % 2 ? '#b3261e' : '#efe6d2', mat: M.cloth, b: [['lo' + k, 1]], n: 30, seg: 5, up: d });
}

export function buildCrablet(env) {
  const m = buildCrab(env), { root, bones, skeleton } = m;
  const mesh = (fn) => { const s = new Skin(m.index); fn(s); const o = new THREE.SkinnedMesh(s.geometry(), m.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(skeleton, new THREE.Matrix4()); return o; };
  const seat = new THREE.Object3D(); seat.position.set(0, 0.58, 0); bones.body.add(seat); bones.head = new THREE.Object3D(); // it has none to speak of
  return { root, bones, seat, damage: m.damage, temper: m.temper, glow: m.glow, lash: null, tack: mesh(buildTack), bare: mesh(ribbon), wraps: [0, 1, 2, 3, 4].map((i) => { const o = mesh((s) => buildWrap(s, i)); o.visible = false; return o; }), packs: { bone: bones.body, origin: V(0, RIM * F, 0), shapes: [BACK], each: 30 } };
}

/** Drives the giant's legs for a small body: everything is worked out at the giant's size, and quicker. */
export class CrabletRig {
  constructor(model) { Object.assign(this, model); this.inner = new CrabRig(model); this.w = this.inner.w; this.w.lie = 0; this.sv = 0; this.dip = this.dipV = 0; this.footfall = false; }
  update(dt, st, ground) {
    const r = this.root, k = r.scale.x / SIZE, p = r.position, yaw = r.rotation.y; this.sv += (st.speed - this.sv) * damp(12, dt); const q = lerp(Math.min(1.5, k ** -0.5), k ** -0.8, smooth(0.2, 1.5, this.sv)), v = this.sv / (k * q); // q: how much faster a small one moves its legs
    this.dipV += (-this.dip * 170 - this.dipV * 15) * dt; this.dip += this.dipV * dt; this.glow.value = k; this.temper.set(0, this.dark ?? 0);
    this.inner.update(Math.min(dt * q, 0.12), { x: p.x / k, y: p.y / k, z: p.z / k, yaw, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, lie: st.lie, sunk: clamp(-this.dip, 0, 0.5) + (st.limp || 0) * 0.15, sniff: st.sniff, tap: st.sniff ? 1 : 0, raise: !st.grounded && !st.swimming ? 0.6 : 0, strain: st.swimming ? 0.35 : 0 }, (x, z) => clamp(ground(x * k, z * k), p.y - 1.5 * k, p.y + 1.5 * k) / k);
    this.beat = (this.beat || 0) - dt; this.footfall = st.grounded && this.sv > 0.4 && this.inner.footfall > 0 && this.beat <= 0; if (this.footfall) this.beat = 0.2; // six legs, but not six times the noise
     r.updateMatrixWorld(true);
  }
  land(v) { this.dipV -= clamp(v * 0.5, 0, 6); }
}
