// Procedural animation: pose layers blended by weight, two-bone IK for feet and hands, spring bones for hair and cloth.
import * as THREE from 'three';
import { BONES } from './hunter.js';
import { clamp, clamp01, lerp, smooth, damp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI, TAU = PI * 2;

// Pose = flat array. Feet are ankle positions in character space (ground = 0).
const CH = ['hx', 'hy', 'hz', 'hrx', 'hry', 'hrz', 'sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'nx', 'ny', 'nz',
  'aLx', 'aLy', 'aLz', 'eL', 'wL', 'fL', 'aRx', 'aRy', 'aRz', 'eR', 'wR', 'fR',
  'Lx', 'Ly', 'Lz', 'Lp', 'Lw', 'Lt', 'Rx', 'Ry', 'Rz', 'Rp', 'Rw', 'Rt', 'kL', 'kR',
  'body', // 1 = legs follow the hips instead of the ground
  'ikR', 'Hx', 'Hy', 'Hz', 'ikL', 'Gx', 'Gy', 'Gz'];
const I = Object.fromEntries(CH.map((c, i) => [c, i]));
const ANKLE = 0.095, HIP = 0.95;
const pose = (o = {}) => { const a = new Float32Array(CH.length); set(a, BASE); set(a, o); return a; };
const set = (a, o) => { for (const k in o) a[I[k]] = o[k]; return a; };
// Relaxed hunter stance: weight low, feet apart, arms a little away from the armour.
const BASE = { hy: -0.035, aLz: 0.2, aRz: 0.2, aLx: 0.06, aRx: 0.04, eL: 0.35, eR: 0.38, fL: 0.5, fR: 0.5, Lx: 0.13, Ly: ANKLE, Lz: 0.05, Lw: 0.22, Rx: -0.13, Ry: ANKLE, Rz: -0.06, Rw: -0.3, kL: 0.12, kR: 0.12 };

export class Animator {
  constructor(hunter) {
    Object.assign(this, hunter);
    this.phase = 0; this.t = 0; this.cur = pose(); this.tmp = pose(); this.w = { move: 0, air: 0, swim: 0, gather: 0, roll: 0, tired: 0, water: 0 };
    this.lean = V(); this.dip = 0; this.dipV = 0; this.footY = [0, 0]; this.pelvis = 0; this.step = 0; this.look = { yaw: 0, pitch: 0 };
    this.q = { hips: new THREE.Quaternion() };
    this.rest = {}; for (const n in BONES) this.rest[n] = this.bones[n].position.clone();
    this.len = { th: V(...BONES.thighL.slice(1)).distanceTo(V(...BONES.shinL.slice(1))), sh: V(...BONES.shinL.slice(1)).distanceTo(V(...BONES.footL.slice(1))) };
    this.springs = [['pony1', 'pony2', 0.5, 0.20], ['pony2', 'pony3', 0.62, 0.11], ['pony3', 'ponyE', 0.7, 0.075], ['scarf1', 'scarf2', 0.6, 0.2], ['scarf2', 'scarfE', 0.7, 0.1], ['flapF1', 'flapF2', 0.55, 0.16], ['flapF2', 'flapFE', 0.6, 0.10], ['flapB1', 'flapB2', 0.55, 0.14], ['flapB2', 'flapBE', 0.6, 0.085], ['tass', null, 0.5, 0.3]]
      .map(([a, b, drag, stiff]) => { const r = b ? this.rest[b].clone() : V(0.05, -0.2, 0); return { a, drag, stiff, dir: r.clone().normalize(), L: r.length(), tip: null, prev: V() }; });
  }

  // --- pose layers ---------------------------------------------------------------------------
  idle(p, t) {
    const b = Math.sin(t * 1.7), s = Math.sin(t * 0.55), lk = Math.sin(t * 0.31) * smooth(0.2, 0.7, Math.sin(t * 0.17));
    p.fill(0); set(p, BASE);
    return set(p, { hx: 0.014 * s, hy: -0.04 + 0.004 * b, hry: 0.1, hrz: 0.02 * s, sx: 0.045 + 0.012 * b, sz: -0.02 * s, cx: 0.02 + 0.02 * b, cy: -0.06, cz: -0.01 * s, nx: -0.05 - 0.02 * b, ny: 0.35 * lk - 0.03,
      aLz: 0.21 + 0.012 * b, aRz: 0.22 + 0.012 * b, aLx: 0.04 + 0.02 * s, aRx: 0.1, eL: 0.34, eR: 0.5 });
  }

  /** speed in m/s drives stride, posture and foot paths; ph in cycles. */
  move(p, ph, v) {
    const run = smooth(1.9, 4.3, v), spr = smooth(5.4, 7.2, v);
    const st = lerp(lerp(0.62, 0.38, run), 0.28, spr), T = this.period(v), S = Math.min(1.12, v * T * st) * (1 - 0.06 * run), lift = lerp(lerp(0.09, 0.27, run), 0.40, spr);
    const foot = (f) => {
      f -= Math.floor(f);
      if (f < st) { const k = f / st; return [lerp(S * 0.5, -S * 0.5, k) + 0.02, ANKLE + 0.06 * smooth(0.72, 1, k) * (0.6 + run * 0.6), lerp(-0.28, 0, smooth(0, 0.18, k)) * (1 - 0.6 * spr) + lerp(0, 0.75, smooth(0.66, 1, k)), 0.45 * smooth(0.68, 1, k)]; }
      const k = (f - st) / (1 - st), e = k * k * (3 - 2 * k), back = Math.sin(k * PI);
      return [lerp(-S * 0.5, S * 0.5, e) - 0.10 * run * Math.sin(k * TAU) * (k < 0.5 ? 1 : 0.35), ANKLE + lift * Math.pow(back, 1.15) * lerp(1, 1.12 - k * 0.3, run) + 0.06 * (1 - k) * (1 - smooth(0, 0.3, k)), lerp(0.75, -0.28, smooth(0.05, 0.85, k)) + 0.35 * run * Math.sin(k * PI) * (1 - k), 0.45 * (1 - smooth(0, 0.3, k))];
    };
    const L = foot(ph), R = foot(ph + 0.5), c = Math.cos(ph * TAU - 0.35), s2 = Math.cos((ph - st * 0.5) * TAU * 2), sd = Math.cos((ph - st * 0.5) * TAU);
    const wide = lerp(0.1, 0.062, run), sw = lerp(0.42, 0.72, run) + 0.28 * spr;
    p.fill(0); set(p, BASE);
    return set(p, {
      hx: 0.018 * sd * (1 - run * 0.4), hy: lerp(-0.035, -0.085, run) - 0.02 * spr - lerp(0.016, 0.036, run) * s2, hz: -0.02 * run, hrx: lerp(0.03, 0.17, run) + 0.15 * spr, hry: -0.11 * c * (1 + run * 0.5), hrz: -0.045 * sd,
      sx: lerp(0.03, 0.10, run) + 0.05 * spr, sy: 0.08 * c * (1 + run), sz: 0.04 * sd, cx: lerp(0.0, 0.05, run) + 0.03 * s2 * run, cy: 0.1 * c * (1 + run * 0.9), cz: 0.02 * sd,
      nx: lerp(-0.04, -0.24, run) - 0.13 * spr, ny: -0.07 * c * (1 + run),
      aLx: lerp(0.02, 0.16, run) + sw * c * 0.72, aRx: lerp(0.02, 0.16, run) - sw * c * 0.72, aLz: lerp(0.17, 0.25, run), aRz: lerp(0.17, 0.25, run), aLy: 0.16 * run, aRy: 0.16 * run,
      eL: lerp(0.32, 1.25, run) - 0.28 * c * (0.5 + run), eR: lerp(0.32, 1.25, run) + 0.28 * c * (0.5 + run), fL: lerp(0.5, 1.05, run), fR: lerp(0.5, 1.05, run),
      Lx: wide, Lz: L[0], Ly: L[1], Lp: L[2], Lt: L[3], Lw: 0.1, Rx: -wide, Rz: R[0], Ry: R[1], Rp: R[2], Rt: R[3], Rw: -0.1, kL: 0.04, kR: 0.04,
    });
  }
  period(v) { return v < 1.9 ? lerp(1.35, 1.0, clamp01(v / 1.9)) : v < 4.8 ? lerp(1.0, 0.68, (v - 1.9) / 2.9) : lerp(0.68, 0.55, clamp01((v - 4.8) / 2.6)); }

  /** k: 0..1 through the dodge roll. */
  roll(p, k) {
    const tuck = smooth(0.0, 0.2, k) * smooth(0.98, 0.68, k), a = TAU * smooth(0.03, 0.80, k);
    p.fill(0); set(p, BASE);
    return set(p, { hrx: a, hy: lerp(-0.05, -0.34, tuck) + 0.14 * Math.sin(k * PI) * (1 - tuck), sx: 0.75 * tuck, cx: 0.55 * tuck, nx: 0.6 * tuck, aLx: 1.1 * tuck + 0.5 * (1 - tuck), aRx: 1.1 * tuck + 0.3 * (1 - tuck), aLz: 0.35, aRz: 0.35, eL: 1.6 * tuck + 0.3, eR: 1.6 * tuck + 0.3, fL: 0.9, fR: 0.9,
      body: smooth(0.04, 0.16, k) * smooth(0.96, 0.78, k), Lx: 0.1, Ly: lerp(ANKLE, 0.47, tuck), Lz: lerp(0.22, 0.3, tuck), Rx: -0.1, Ry: lerp(ANKLE, 0.42, tuck), Rz: lerp(-0.25, 0.26, tuck), Lp: 0.5 * tuck, Rp: 0.5 * tuck });
  }

  /** Kneeling (low items) or standing (bushes) picking. k: seconds into the current pick, h: item height, reach: metres ahead. */
  gather(p, k, h, reach) {
    const cyc = (k % 1.0), grab = smooth(0.0, 0.32, cyc) * smooth(0.92, 0.56, cyc), tug = Math.sin(clamp01((cyc - 0.32) / 0.2) * PI) * 0.05;
    const low = 1 - smooth(0.45, 0.85, h), low2 = Math.max(low, 0);
    p.fill(0); set(p, BASE);
    const hy = lerp(-0.06, -0.475, low2);
    return set(p, { hx: 0, hy, hz: lerp(0.03, -0.02, low2), hrx: lerp(0.06, 0.16, low2) + 0.1 * grab, hry: lerp(0.1, 0.22, low2), sx: lerp(0.08, 0.26, low2) + 0.14 * grab, sy: 0.1 * grab, cx: lerp(0.05, 0.2, low2) + 0.06 * grab, cy: 0.16 * grab, nx: lerp(0.05, 0.02, low2), ny: -0.1,
      Lx: lerp(0.12, 0.155, low2), Lz: lerp(0.12, 0.27, low2), Ly: ANKLE, Lw: 0.18, kL: lerp(0.1, 0.25, low2), Rx: -0.115, Rz: lerp(-0.1, -0.40, low2), Ry: lerp(ANKLE, 0.145, low2), Rp: lerp(0, 1.05, low2), Rt: lerp(0, 0.85, low2), Rw: -0.15, kR: 0.05,
      aLx: lerp(0.35, 0.55, low2), aLz: 0.18, eL: 0.9, ikL: lerp(0.0, 1, low2), Gx: 0.15, Gy: 0.53, Gz: 0.235, fL: 0.5, wL: 0.2,
      ikR: 1, Hx: lerp(-0.19, -0.02, grab), Hy: lerp(lerp(0.96, 0.62, low2), Math.max(0.1, h) + tug, grab), Hz: lerp(0.12, reach, grab), fR: lerp(0.35, 1.25, smooth(0.26, 0.4, cyc) * smooth(1, 0.85, cyc)), eR: 0.9 });
  }

  air(p, t, vy) {
    const s = Math.sin(t * 7) * 0.12, up = clamp(vy * 0.05, -0.4, 0.4);
    p.fill(0); set(p, BASE);
    return set(p, { hrx: 0.12 - up * 0.2, sx: 0.08, nx: 0.08, aLx: -0.15 + s, aRx: -0.15 - s, aLz: 1.0 + s * 0.4, aRz: 1.0 - s * 0.4, eL: 0.7, eR: 0.7, body: 1, Lx: 0.12, Ly: 0.2, Lz: 0.16 + s, Rx: -0.12, Ry: 0.14, Rz: -0.2 - s, Lp: 0.4, Rp: 0.55, kL: 0.1, kR: 0.1 });
  }

  /** Breaststroke that relaxes into treading water when still. f: 0 still .. 1 moving. */
  swim(p, t, f) {
    const c = (t * lerp(0.55, 0.85, f)) % 1, pull = smooth(0.0, 0.42, c) * smooth(1, 0.6, c), ext = 1 - pull, kick = smooth(0.38, 0.62, c) * smooth(1.0, 0.86, c), s = Math.sin(t * 3.4);
    p.fill(0); set(p, BASE);
    const still = set(pose(), { hy: 0, hrx: 0.1, sx: 0.06, nx: -0.05, aLx: 0.55, aRx: 0.55, aLz: 0.75 + 0.22 * s, aRz: 0.75 - 0.22 * s, eL: 0.75, eR: 0.75, fL: 0.1, fR: 0.1, body: 1, Lx: 0.13, Ly: 0.19 + 0.05 * s, Lz: 0.14 * s, Rx: -0.13, Ry: 0.19 - 0.05 * s, Rz: -0.14 * s, Lp: 0.6, Rp: 0.6 });
    const go = set(pose(), { hy: 0.16 + 0.03 * pull, hrx: 1.2 - 0.16 * pull, sx: -0.1 - 0.12 * pull, cx: -0.14 - 0.1 * pull, nx: -0.75, aLx: lerp(2.75, 1.15, pull), aRx: lerp(2.75, 1.15, pull), aLz: lerp(0.16, 0.95, pull * (1 - kick * 0.5)), aRz: lerp(0.16, 0.95, pull * (1 - kick * 0.5)), eL: lerp(0.15, 1.35, pull), eR: lerp(0.15, 1.35, pull), fL: 0.05, fR: 0.05,
      body: 1, Lx: lerp(0.09, 0.24, pull * (1 - kick)), Ly: lerp(0.11, 0.42, pull * (1 - kick)), Lz: lerp(-0.03, -0.06, pull), Rx: lerp(-0.09, -0.24, pull * (1 - kick)), Ry: lerp(0.11, 0.42, pull * (1 - kick)), Rz: lerp(-0.03, -0.06, pull), Lp: 1.1 - 0.5 * pull, Rp: 1.1 - 0.5 * pull, kL: 0.5 * ext * 0 + 0.3 * pull, kR: 0.3 * pull });
    for (let i = 0; i < p.length; i++) p[i] = lerp(still[i], go[i], f);
    return p;
  }

  blend(w, fn) {
    if (w <= 0.001) return;
    fn(this.tmp); const a = this.cur, b = this.tmp;
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * Math.min(1, w);
  }

  // --- update --------------------------------------------------------------------------------
  /**
   * st: { speed, accelF, turn, grounded, vy, rollK (-1 none), gather: {t,h,reach}|null, swimming, tired, lookYaw, lookPitch }
   * ground(x, z): world ground height
   */
  update(dt, st, ground) {
    this.t += dt;
    const w = this.w, to = (k, v, r) => (w[k] += (v - w[k]) * damp(r, dt));
    to('move', st.grounded && st.speed > 0.15 ? 1 : 0, 10); to('air', !st.grounded && !st.swimming ? 1 : 0, 9); to('swim', st.swimming ? 1 : 0, 6); to('gather', st.gather ? 1 : 0, 9); to('tired', st.tired ? 1 : 0, 4);
    const rolling = st.rollK >= 0; w.roll = rolling ? Math.min(1, w.roll + dt * 14) : Math.max(0, w.roll - dt * 9);
    if (rolling) this.rk = st.rollK;
    this.sv = (this.sv ?? 0) + (Math.max(st.speed, 0.4) - (this.sv ?? 0)) * damp(12, dt);
    const before = this.phase;
    if (st.speed > 0.15) this.phase += dt / this.period(this.sv);
    this.footfall = st.grounded && !rolling && st.speed > 0.3 && Math.floor(before * 2) !== Math.floor(this.phase * 2);
    if (st.gather) { this.gt = st.gather.t; this.gh = st.gather.h; this.gr = st.gather.reach; }

    this.idle(this.cur, this.t);
    this.blend(w.move * smooth(0.1, 0.9, st.speed), (p) => this.move(p, this.phase, this.sv));
    this.blend(w.gather, (p) => this.gather(p, this.gt, this.gh, this.gr));
    this.blend(w.air, (p) => this.air(p, this.t, st.vy));
    this.blend(w.swim, (p) => this.swim(p, this.t, smooth(0.2, 1.6, st.speed)));
    this.blend(w.roll, (p) => this.roll(p, this.rk ?? 1));
    const P = this.cur, g = (k) => P[I[k]];

    // tired: heavy breathing bent over
    if (w.tired > 0.01) { const b = Math.sin(this.t * 6.5), q = w.tired * (1 - w.swim); P[I.sx] += (0.2 + 0.05 * b) * q; P[I.cx] += (0.1 + 0.06 * b) * q; P[I.nx] -= 0.12 * q; P[I.hy] -= 0.02 * q; }
    // inertia: lean into acceleration and turns
    const active = (1 - w.roll) * (1 - w.swim) * (1 - w.gather);
    this.lean.x += (clamp(st.accelF * 0.018, -0.2, 0.17) - this.lean.x) * damp(7, dt);
    this.lean.z += (clamp(st.turn * st.speed * 0.011, -0.24, 0.24) - this.lean.z) * damp(7, dt);
    P[I.hrx] += this.lean.x * active; P[I.hrz] -= this.lean.z * active; P[I.sz] -= this.lean.z * 0.4 * active; P[I.nz] += this.lean.z * 0.7 * active;
    this.look.yaw += (clamp(st.lookYaw, -1.0, 1.0) - this.look.yaw) * damp(5, dt); this.look.pitch += (clamp(st.lookPitch, -0.4, 0.5) - this.look.pitch) * damp(5, dt);
    const lk = (1 - w.roll) * (1 - w.swim * 0.6);
    P[I.ny] += this.look.yaw * 0.72 * lk; P[I.cy] += this.look.yaw * 0.2 * lk; P[I.nx] += this.look.pitch * 0.7 * lk;
    // landing spring
    this.dipV += (-this.dip * 190 - this.dipV * 17) * dt; this.dip += this.dipV * dt;
    P[I.hy] += clamp(this.dip, -0.42, 0.05);

    // feet follow the terrain
    const root = this.root, yaw = root.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw), legs = st.grounded ? (1 - g('body')) : 0;
    const gy = (x, z) => clamp(ground(root.position.x + x * cy + z * sy, root.position.z - x * sy + z * cy) - root.position.y, -0.5, 0.5);
    const oL = gy(g('Lx'), g('Lz')) * legs, oR = gy(g('Rx'), g('Rz')) * legs;
    this.footY[0] += (oL - this.footY[0]) * damp(20, dt); this.footY[1] += (oR - this.footY[1]) * damp(20, dt);
    this.pelvis += (Math.min(this.footY[0], this.footY[1], 0.0) * 0.9 - this.pelvis) * damp(12, dt);
    const slopeF = legs * clamp((gy(0, 0.3) - gy(0, -0.3)) / 0.6, -0.9, 0.9);
    this.slope = (this.slope ?? 0) + (slopeF - (this.slope ?? 0)) * damp(10, dt);
    P[I.hrx] += clamp(this.slope, -0.3, 0.6) * 0.26 * active;
    P[I.Ly] += this.footY[0]; P[I.Ry] += this.footY[1];
    this.apply(P);
    this.secondary(dt);
  }

  apply(P) {
    const b = this.bones, g = (k) => P[I[k]], E = Animator.E, r = this.rest;
    b.hips.position.set(g('hx'), HIP + g('hy') + this.pelvis, g('hz'));
    b.hips.quaternion.setFromEuler(E.set(g('hrx'), g('hry'), g('hrz'), 'YXZ'));
    b.spine.quaternion.setFromEuler(E.set(g('sx'), g('sy'), g('sz'), 'YXZ'));
    b.chest.quaternion.setFromEuler(E.set(g('cx'), g('cy'), g('cz'), 'YXZ'));
    b.neck.quaternion.setFromEuler(E.set(g('nx') * 0.4, g('ny') * 0.35, g('nz') * 0.4, 'YXZ'));
    b.head.quaternion.setFromEuler(E.set(g('nx') * 0.6, g('ny') * 0.65, g('nz') * 0.6, 'YXZ'));
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const ax = g(`a${n}x`), az = g(`a${n}z`), ay = g(`a${n}y`);
      b[`clav${n}`].quaternion.setFromEuler(E.set(0, -s * clamp(ax, -1, 1.4) * 0.14, s * (Math.max(0, az - 0.5) * 0.3 + Math.max(0, ax - 1.2) * 0.25), 'YXZ'));
      b[`arm${n}`].quaternion.setFromEuler(E.set(-ax, -s * ay, s * az, 'XZY'));
      b[`fore${n}`].quaternion.setFromEuler(E.set(-g(`e${n}`), 0, 0));
      b[`hand${n}`].quaternion.setFromEuler(E.set(-g(`w${n}`), 0, -s * 0.06));
      b[`fing${n}`].quaternion.setFromEuler(E.set(0, 0, -s * g(`f${n}`)));
    }
    // --- legs
    const hq = b.hips.quaternion, hp = b.hips.position, body = g('body'), T = V(), hip = V(), A = V(), f = V(), inv = new THREE.Quaternion();
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      T.set(g(`${n}x`), g(`${n}y`), g(`${n}z`));
      // body space target: same numbers, but carried by the hips
      if (body > 0.001) { A.set(T.x, T.y - HIP, T.z).applyQuaternion(hq).add(hp); T.lerp(A, body); }
      hip.copy(r[`thigh${n}`]).applyQuaternion(hq).add(hp);
      const yaw = g(`${n}w`), k = g(`k${n}`);
      f.set(Math.sin(yaw * 0.5) + s * k, 0, 1).normalize();
      if (body > 0.001) { A.copy(f).applyQuaternion(hq); f.lerp(A, body).normalize(); }
      const q = this.ik(hip, T, f, this.len.th, this.len.sh);
      // small bind-pose offset between joints is ignored by aligning each segment to its bone axis
      b[`thigh${n}`].quaternion.copy(inv.copy(hq).invert()).multiply(q[0]).multiply(this.fix(`thigh${n}`, `shin${n}`));
      const tw = hq.clone().multiply(b[`thigh${n}`].quaternion);
      b[`shin${n}`].quaternion.copy(inv.copy(tw).invert()).multiply(q[1]).multiply(this.fix(`shin${n}`, `foot${n}`));
      const sw = tw.multiply(b[`shin${n}`].quaternion);
      const fq = new THREE.Quaternion().setFromEuler(E.set(g(`${n}p`) - (this.slope || 0) * 0.7 * (1 - body), yaw, 0, 'YXZ'));
      if (body > 0.001) fq.slerp(hq.clone().multiply(new THREE.Quaternion().setFromEuler(E.set(g(`${n}p`), yaw, 0, 'YXZ'))), body);
      b[`foot${n}`].quaternion.copy(inv.copy(sw).invert()).multiply(fq);
      b[`toe${n}`].quaternion.setFromEuler(E.set(-g(`${n}t`), 0, 0));
    }
    // --- hands
    for (const [s, n, wk, x, y, z] of [[-1, 'R', 'ikR', 'Hx', 'Hy', 'Hz'], [1, 'L', 'ikL', 'Gx', 'Gy', 'Gz']]) {
      const w = clamp01(g(wk)); if (w < 0.01) continue;
      const cq = hq.clone().multiply(b.spine.quaternion).multiply(b.chest.quaternion);
      const base = r.spine.clone().applyQuaternion(hq).add(hp); base.add(r.chest.clone().applyQuaternion(hq.clone().multiply(b.spine.quaternion))); base.add(r[`clav${n}`].clone().applyQuaternion(cq));
      cq.multiply(b[`clav${n}`].quaternion); base.add(r[`arm${n}`].clone().applyQuaternion(cq));
      T.set(g(x), g(y) + 0.04 + this.pelvis, g(z) - 0.04);
      f.set(s * 0.75, -0.55, -0.55).normalize();
      const q = this.ik(base, T, f, 0.275, 0.335);
      const up = inv.copy(cq).invert().multiply(q[0]).clone();
      b[`arm${n}`].quaternion.slerp(up, w);
      const aw = cq.multiply(b[`arm${n}`].quaternion);
      b[`fore${n}`].quaternion.slerp(aw.clone().invert().multiply(q[1]), w);
    }
  }
  static E = new THREE.Euler();

  /** Rotation that maps the bind direction of a bone segment onto -y. */
  fix(a, b) {
    this._fix ||= {};
    return (this._fix[a] ||= new THREE.Quaternion().setFromUnitVectors(this.rest[b].clone().normalize(), V(0, -1, 0)));
  }

  /** Two-bone IK. Returns character-space rotations whose -y axis runs along each segment. */
  ik(a, t, pole, l1, l2) {
    const d = V().subVectors(t, a); let L = d.length(); const max = (l1 + l2) * 0.9985;
    if (L > max) { d.multiplyScalar(max / L); L = max; } if (L < 0.12) { d.multiplyScalar(0.12 / Math.max(L, 1e-4)); L = 0.12; }
    const dir = d.clone().divideScalar(L), pn = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (pn.lengthSq() < 1e-5) pn.set(0, 0, 1).addScaledVector(dir, -dir.z); pn.normalize();
    const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
    const knee = a.clone().addScaledVector(dir, ca * l1).addScaledVector(pn, sa * l1), end = a.clone().add(d);
    const mk = (p, q) => { const y = V().subVectors(p, q).normalize(), x = V().crossVectors(y, pn).normalize(), z = V().crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
    return [mk(a, knee), mk(knee, end)];
  }

  /** Verlet springs for hair, scarf and cloth panels. */
  secondary(dt) {
    this.root.updateMatrixWorld(true);
    const h = Math.min(dt, 1 / 30), pq = new THREE.Quaternion(), wp = V(), tgt = V(), vel = V(), back = V(0, 0, -1), hp = V();
    this.bones.hips.getWorldPosition(hp);
    for (const s of this.springs) {
      const b = this.bones[s.a]; b.quaternion.identity(); b.updateMatrixWorld(true);
      b.parent.getWorldQuaternion(pq); wp.setFromMatrixPosition(b.matrixWorld);
      tgt.copy(s.dir).applyQuaternion(pq).multiplyScalar(s.L).add(wp);
      if (!s.tip || s.tip.distanceTo(tgt) > 2) { s.tip = tgt.clone(); s.prev.copy(tgt); }
      vel.subVectors(s.tip, s.prev).multiplyScalar(1 - s.drag * 0.28); s.prev.copy(s.tip);
      const wind = Math.sin(this.t * 2.1 + wp.x + s.L * 9) * 0.0011 + Math.sin(this.t * 5.3) * 0.0004;
      s.tip.add(vel); s.tip.y -= 5.5 * h * h; s.tip.x += wind * 1.4; s.tip.z += wind;
      s.tip.lerp(tgt, 1 - Math.pow(1 - s.stiff, h * 60));
      if (s.a[0] === 'f' && s.a[1] === 'l') { // panels must not sink into the thighs
        const inv = pq.clone().invert(), l = s.tip.clone().sub(wp).applyQuaternion(inv), fwd = s.a[4] === 'F' ? 1 : -1;
        let push = 0; for (const n of ['L', 'R']) { const k = V(); this.bones[`shin${n}`].getWorldPosition(k); k.sub(wp).applyQuaternion(inv); push = Math.max(push, k.z * fwd * 0.4); }
        const m = s.a[5] === '1' ? push * 0.62 : push * 0.35; if (l.z * fwd < m) { l.z = m * fwd; s.tip.copy(l.applyQuaternion(pq).add(wp)); }
      }
      const kind = s.a[0] === 'p' ? 1 : s.a[0] === 's' ? 2 : 0;
      if (kind) for (let i = 0; i < 2; i++) { // hair rests on the basket's load, the scarf on the chest
        const ch = this.bones.chest, l = ch.worldToLocal(s.tip.clone());
        if (kind === 1 && l.z < -0.08) { const f = Math.max(0.19, (this.basket?.level ?? 0) + 0.03) + 0.005; if (l.y < f) l.y = f; }
        if (kind === 2) l.z = Math.max(l.z, 0.165);
        s.tip.copy(ch.localToWorld(l)).sub(wp).setLength(s.L).add(wp);
      }
      s.tip.sub(wp).setLength(s.L).add(wp);
      const loc = s.tip.clone().sub(wp).applyQuaternion(pq.invert()).normalize();
      b.quaternion.setFromUnitVectors(s.dir, loc); b.updateMatrixWorld(true);
    }
    void back;
  }
  land(v) { this.dipV -= clamp(v * 0.34, 0, 4.4); }
}
