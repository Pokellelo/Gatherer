// Procedural animation: pose layers blended by weight, springs that let the upper body follow through, feet that stay
// where they were put down, two-bone IK for feet and hands, spring bones for hair, cloth and the basket.
import * as THREE from 'three';
import { BONES } from './skin.js';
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
// Ankle relative to the contact point for a foot pitched by p: it rolls over the ball (p > 0) or the heel (p < 0).
const rollZ = (p) => (p > 0 ? 0.125 - 0.125 * Math.cos(p) + 0.065 * Math.sin(p) : 0), rollY = (p) => (p > 0 ? 0.03 + 0.065 * Math.cos(p) + 0.125 * Math.sin(p) : 0.095 * Math.cos(p) - 0.06 * Math.sin(p));
const pose = (o = {}) => { const a = new Float32Array(CH.length); set(a, BASE); set(a, o); return a; };
const set = (a, o) => { for (const k in o) a[I[k]] = o[k]; return a; };
// Relaxed hunter stance: weight low, feet apart, arms a little away from the armour.
const BASE = { hy: -0.022, aLz: 0.17, aRz: 0.17, aLx: 0.06, aRx: 0.04, eL: 0.32, eR: 0.35, fL: 0.42, fR: 0.42, Lx: 0.115, Ly: ANKLE, Lz: 0.055, Lw: 0.2, Rx: -0.115, Ry: ANKLE, Rz: -0.045, Rw: -0.28, kL: 0.1, kR: 0.1 };
// Strokes of work on a pit, see labour()
const DIG = [[0, 0.1, 0.14, -0.1, 0.1, 0.06, -0.05, 0.1, 0.12, 1.12, 0.2, 0.0, 0.7, 0.42], [0.17, 0.06, 0.06, -0.06, 0.04, 0.02, -0.05, 0.16, 0.12, 1.26, 0.24, 0.0, 0.82, 0.44], [0.36, 0.26, 0.34, -0.12, 0.26, 0.14, -0.06, 0.0, 0.1, 0.84, 0.34, 0.0, 0.44, 0.52], [0.55, 0.28, 0.26, -0.2, 0.22, 0.14, -0.12, 0.04, 0.17, 0.62, 0.14, -0.02, 0.44, 0.54], [0.74, 0.07, 0.04, 0.16, 0.02, -0.04, 0.3, 0.02, 0.17, 0.84, 0.16, -0.03, 1.02, 0.54], [0.84, 0.06, 0.03, 0.2, 0.0, -0.06, 0.36, 0.02, 0.15, 0.92, 0.2, -0.04, 1.14, 0.54], [1, 0.1, 0.14, -0.1, 0.1, 0.06, -0.05, 0.1, 0.12, 1.12, 0.2, 0.0, 0.7, 0.42]];
const LAY = [[0, 0.16, 0.16, 0.2, 0.12, 0.08, 0.3, 0.02, 0.24, 0.7, -0.02, 0.08, 0.68, 0.46], [0.22, 0.05, 0.04, 0.1, 0.02, 0.0, 0.2, 0.06, 0.2, 0.98, 0.0, 0.06, 0.96, 0.5], [0.58, 0.26, 0.36, -0.06, 0.3, 0.16, -0.05, -0.06, 0.13, 0.52, 0.34, 0.02, 0.36, 0.78], [0.72, 0.3, 0.38, -0.06, 0.32, 0.18, -0.05, -0.08, 0.2, 0.34, 0.5, -0.1, 0.28, 0.66], [1, 0.16, 0.16, 0.2, 0.12, 0.08, 0.3, 0.02, 0.24, 0.7, -0.02, 0.08, 0.68, 0.46]];
const STREW = [[0, 0.09, 0.12, 0.1, 0.1, 0.06, 0.16, 0.16, 0.2, 0.98, 0.27, 0.05, 1.0, 0.32], [0.24, 0.1, 0.14, 0.14, 0.12, 0.08, 0.22, 0.14, 0.2, 0.98, 0.27, 0.07, 0.99, 0.31], [0.5, 0.16, 0.24, -0.1, 0.18, 0.1, -0.22, 0.02, 0.2, 0.93, 0.28, -0.32, 0.9, 0.62], [0.66, 0.15, 0.2, -0.16, 0.15, 0.08, -0.3, 0.04, 0.2, 0.94, 0.28, -0.52, 0.98, 0.42], [1, 0.09, 0.12, 0.1, 0.1, 0.06, 0.16, 0.16, 0.2, 0.98, 0.27, 0.05, 1.0, 0.32]];
const SPIN = [[0, 0.04, -0.02, -0.16, -0.04, -0.06, -0.2, -0.24, 0.2, 1.72, 0.36, -0.14, 1.16, 0.4], [0.25, 0.06, 0.04, 0, 0.02, 0, 0, -0.1, 0.3, 1.42, 0.3, -0.3, 1.42, 0.3], [0.5, 0.04, -0.02, 0.16, -0.04, -0.06, 0.2, -0.24, 0.14, 1.16, 0.4, -0.2, 1.72, 0.36], [0.75, 0.06, 0.04, 0, 0.02, 0, 0, -0.1, 0.12, 1.42, 0.46, -0.12, 1.42, 0.46], [1, 0.04, -0.02, -0.16, -0.04, -0.06, -0.2, -0.24, 0.2, 1.72, 0.36, -0.14, 1.16, 0.4]];
const PRISE = [[0, 0.08, 0.1, -0.12, 0.12, 0.05, -0.1, 0.06, 0.14, 1.2, 0.46, -0.03, 1.14, 0.5], [0.22, 0.05, 0.04, 0.1, 0.05, 0, 0.16, 0.06, 0.13, 1.26, 0.42, -0.08, 1.26, 0.38], [0.36, 0.12, 0.2, -0.16, 0.18, 0.1, -0.16, 0.0, 0.13, 1.16, 0.5, 0.0, 1.12, 0.6], [0.62, 0.22, 0.06, -0.22, 0.16, 0.06, -0.26, 0.02, 0.12, 1.1, 0.5, -0.06, 0.94, 0.5], [0.8, 0.2, 0.02, -0.2, 0.14, 0.04, -0.24, 0.03, 0.12, 1.12, 0.48, -0.07, 0.96, 0.46], [1, 0.08, 0.1, -0.12, 0.12, 0.05, -0.1, 0.06, 0.14, 1.2, 0.46, -0.03, 1.14, 0.5]];
const HEAVE = [[0, 0.12, 0.2, 0.05, 0.16, 0.08, 0.05, -0.04, 0.21, 1.08, 0.6, -0.21, 1.08, 0.6], [0.2, 0.2, 0.16, 0.08, 0.12, 0.06, 0.06, -0.04, 0.21, 1.06, 0.6, -0.21, 1.06, 0.6], [0.46, 0.34, -0.2, -0.05, -0.04, -0.08, -0.08, 0.14, 0.2, 1.12, 0.5, -0.2, 1.14, 0.5], [0.58, 0.36, -0.26, 0.07, -0.06, -0.1, 0.1, 0.18, 0.2, 1.15, 0.47, -0.2, 1.12, 0.47], [0.72, 0.35, -0.25, -0.07, -0.06, -0.1, -0.1, 0.18, 0.2, 1.13, 0.47, -0.2, 1.16, 0.47], [1, 0.12, 0.2, 0.05, 0.16, 0.08, 0.05, -0.04, 0.21, 1.08, 0.6, -0.21, 1.08, 0.6]];
const STRIKE = [[0, 0.42, 0.36, -0.08, 0.3, 0.2, -0.1, -0.1, 0.07, 0.34, 0.52, -0.13, 0.5, 0.36], [0.24, 0.4, 0.3, 0.02, 0.28, 0.16, 0.08, -0.08, 0.07, 0.35, 0.52, -0.15, 0.6, 0.3], [0.4, 0.44, 0.4, -0.14, 0.32, 0.22, -0.18, -0.12, 0.07, 0.32, 0.54, 0.0, 0.3, 0.56], [0.58, 0.44, 0.4, -0.14, 0.32, 0.22, -0.18, -0.14, 0.07, 0.32, 0.54, 0.03, 0.25, 0.58], [1, 0.42, 0.36, -0.08, 0.3, 0.2, -0.1, -0.1, 0.07, 0.34, 0.52, -0.13, 0.5, 0.36]];
const FOCUS = [[0, 0.42, 0.34, -0.05, 0.28, 0.2, -0.06, -0.06, 0.2, 0.5, 0.26, -0.04, 0.5, 0.5], [0.5, 0.43, 0.35, -0.05, 0.29, 0.2, -0.06, -0.08, 0.2, 0.49, 0.26, -0.035, 0.485, 0.51], [1, 0.42, 0.34, -0.05, 0.28, 0.2, -0.06, -0.06, 0.2, 0.5, 0.26, -0.04, 0.5, 0.5]];
// Channels that trail behind the legs and hips: [stiffness in rad/s, damping ratio]. The further from the hips, the looser.
const FOLLOW = [[['sx', 'sy', 'sz'], 30, 0.8], [['cx', 'cy', 'cz'], 24, 0.72], [['nx', 'ny', 'nz'], 17, 0.8], [['aLx', 'aRx', 'aLy', 'aRy', 'aLz', 'aRz'], 24, 0.66], [['eL', 'eR'], 19, 0.62], [['wL', 'wR'], 15, 0.5], [['fL', 'fR'], 16, 0.8], [['hy', 'hx', 'hz'], 34, 0.85], [['Gx', 'Gy', 'Gz', 'Hx', 'Hy', 'Hz'], 34, 0.85]].flatMap(([c, w, z]) => c.map((k) => [I[k], w * w, 2 * z * w]));

export class Animator {
  constructor(hunter) {
    Object.assign(this, hunter);
    this.phase = 0; this.cph = 0; this.t = 0; this.cur = pose(); this.tmp = pose(); this.w = { move: 0, air: 0, swim: 0, gather: 0, prone: 0, sneak: 0, haul: 0, climb: 0, tired: 0, water: 0, ride: 0, faint: 0, hurt: 0, flinch: 0, wai: 0, aim: 0, pluck: 0, dive: 0, spade: 0, sit: 0, eat: 0 }; this.throwK = -1;
    this.lean = V(); this.dip = 0; this.dipV = 0; this.footY = [0, 0]; this.pelvis = 0; this.step = 0; this.look = { yaw: 0, pitch: 0 };
    this.fol = { x: null, v: new Float32Array(CH.length) }; this.feet = [0, 1].map(() => ({ ox: 0, oz: 0, ow: 0, x: 0, z: 0, w: 0, on: false, step: -1, fx: 0, fz: 0, fw: 0, fy: 0 })); this.rest0 = 0; this.still = 0; this.sway = { x: 0, v: 0, z: 0, u: 0 }; this.face = { next: 2, k: 1, gx: 0, gy: 0, tx: 0, ty: 0, look: 1 };
    this.rest = {}; for (const n in BONES) this.rest[n] = this.bones[n].position.clone();
    this.len = { th: V(...BONES.thighL.slice(1)).distanceTo(V(...BONES.shinL.slice(1))), sh: V(...BONES.shinL.slice(1)).distanceTo(V(...BONES.footL.slice(1))) };
    this.springs = [['pony1', 'pony2', 0.5, 0.20], ['pony2', 'pony3', 0.62, 0.11], ['pony3', 'ponyE', 0.7, 0.075], ['scarf1', 'scarf2', 0.6, 0.2], ['scarf2', 'scarfE', 0.7, 0.1], ['flapF1', 'flapF2', 0.55, 0.16], ['flapF2', 'flapFE', 0.6, 0.10], ['flapB1', 'flapB2', 0.55, 0.14], ['flapB2', 'flapBE', 0.6, 0.085], ['tass', null, 0.5, 0.3], ['coatL1', 'coatL2', 0.5, 0.15], ['coatL2', 'coatLE', 0.58, 0.085], ['coatR1', 'coatR2', 0.5, 0.15], ['coatR2', 'coatRE', 0.58, 0.085]]
      .map(([a, b, drag, stiff]) => { const r = b ? this.rest[b].clone() : V(0.05, -0.2, 0); return { a, drag, stiff, dir: r.clone().normalize(), L: r.length(), tip: null, prev: V() }; });
    this.hem = ['skirtFL', 'skirtFR', 'skirtBL', 'skirtBR'].map((n, i) => ({ b: this.bones[n], leg: i % 2 ? 'R' : 'L', s: i % 2 ? -1 : 1, front: i < 2, a: 0, v: 0, o: 0, w: 0 }));
  }

  // --- pose layers ---------------------------------------------------------------------------
  idle(p, t) {
    const b = Math.sin(t * 1.55), s = Math.sin(t * 0.55), lk = Math.sin(t * 0.31) * smooth(0.2, 0.7, Math.sin(t * 0.17));
    const m = Math.tanh(3.2 * Math.sin(t * 0.43)), am = Math.abs(m); // weight rests on one leg, then the other
    p.fill(0); set(p, BASE);
    return set(p, { hx: -0.034 * m, hy: -0.011 - 0.006 * am + 0.003 * b, hz: 0.008 * s, hry: 0.1 + 0.05 * m, hrz: -0.05 * m, sx: 0.035 + 0.012 * b, sy: -0.03 * m, sz: 0.045 * m, cx: 0.01 + 0.022 * b, cy: -0.06 - 0.05 * m, cz: 0.025 * m, nx: -0.03 - 0.022 * b, ny: 0.35 * lk - 0.03 + 0.03 * m, nz: -0.03 * m,
      aLz: 0.165 + 0.014 * b + 0.03 * m, aRz: 0.175 + 0.014 * b - 0.03 * m, aLx: 0.03 + 0.03 * s, aRx: 0.07 - 0.02 * s, aLy: 0.12, aRy: 0.12, eL: 0.3 + 0.03 * s, eR: 0.42 - 0.03 * s, kL: 0.1 + 0.05 * m, kR: 0.1 - 0.05 * m });
  }

  /** Small habits after standing still for a while. k: 0..1. */
  fidget(p, kind, k) {
    const a = smooth(0, 0.22, k) * smooth(1, 0.78, k), q = Math.sin(clamp01((k - 0.34) / 0.3) * PI);
    if (kind === 0) return set(p, { ikR: a, Hx: -0.1, Hy: 1.3 + 0.025 * q, Hz: 0.2, ikL: a, Gx: 0.1, Gy: 1.3 + 0.025 * q, Gz: 0.2, fL: 1.2, fR: 1.2, hy: -0.03 - 0.045 * q, sx: 0.05 + 0.08 * q, cx: 0.02 - 0.1 * q, nx: 0.05 }); // hitch up the basket by its straps
    if (kind === 1) { this.elbow = a; return set(p, { ikR: a, Hx: lerp(-0.07, 0.12, smooth(0.32, 0.66, k)), Hy: 1.6, Hz: 0.19, fR: 0.6, wR: 0.5, nx: 0.14 * a, ny: 0.18 * smooth(0.32, 0.66, k) * a, cz: -0.04 * a }); } // wipe the brow
    return set(p, { sy: 0.34 * Math.sin(k * TAU) * a, cy: 0.3 * Math.sin(k * TAU) * a, cx: -0.1 * a, ny: 0.3 * Math.sin(k * TAU) * a, nz: 0.14 * Math.sin(k * TAU) * a, aLz: 0.17 + 0.25 * a, aRz: 0.17 + 0.25 * a, eL: 0.3 + 0.9 * a, eR: 0.42 + 0.9 * a }); // loosen the shoulders
  }

  /** speed in m/s drives stride, posture and foot paths; ph in cycles. */
  move(p, ph, v, dir = 0) {
    const run = smooth(1.9, 4.3, v), spr = smooth(5.4, 7.2, v), T = this.period(v), st = this.stance(v);
    const S = Math.min(1.0, v * T * st), lift = lerp(lerp(0.07, 0.2, run), 0.34, spr), front = lerp(0.42, 0.40, run); // stride under the hips, then the heel peels off and the ankle rolls over the ball
    const strike = lerp(-0.34, -0.12, run) * smooth(0.3, 1.5, v) * (1 - spr), off = lerp(0.72, 0.95, run) * smooth(0.2, 1.2, v), tilt = (k) => lerp(strike, 0, smooth(0, 0.2, k)) + off * smooth(0.55, 1, k), Z = (k) => lerp(S * front, -S * (1 - front), k) + rollZ(tilt(k)), Y = (k) => rollY(tilt(k));
    const foot = (f) => {
      f -= Math.floor(f);
      if (f < st) { const k = f / st, h = smooth(0.55, 1, k); return [Z(k), Y(k), tilt(k), 0.62 * h]; }
      const k = (f - st) / (1 - st), e = k * k * (3 - 2 * k), kick = Math.sin(PI * Math.pow(k, lerp(0.85, 0.72, run)));
      return [lerp(Z(1), Z(0), e) - lerp(0.02, 0.1, run) * Math.sin(k * TAU) * (k < 0.5 ? 1 : 0.5), lerp(Y(1), Y(0), smooth(0, 0.9, k)) + lift * Math.pow(Math.max(0, kick), 1.2), lerp(off, strike, smooth(0.1, 0.9, k)) + 0.4 * run * Math.sin(k * PI) * (1 - k), 0.62 * (1 - smooth(0, 0.35, k))];
    };
    const L = foot(ph), R = foot(ph + 0.5), c = Math.cos(ph * TAU - 0.05 + 0.35 * run), ca = Math.cos(ph * TAU + lerp(0.2, 0.8, run)), mid = Math.cos((ph - st * 0.5) * TAU * 2), sd = Math.cos((ph - st * 0.5) * TAU), pace = smooth(0.2, 1.4, v);
    const wide = lerp(0.085, 0.055, run), sw = lerp(0.34, 0.6, run) + 0.22 * spr, sn = Math.sin(dir), cs = Math.cos(dir), P = (q) => [q[0] * sn * 0.8, q[0] * cs];
    const [lx, lz] = P(L), [rx, rz] = P(R), arm = ca * sw * pace; // each arm swings against its own leg
    p.fill(0); set(p, BASE);
    return set(p, {
      hx: 0.022 * sd * (1 - run * 0.4), hy: lerp(-0.022, -0.072, run) * lerp(0.7, 1, pace) - 0.015 * spr + lerp(0.02, -0.034, run) * mid * pace, hz: -0.02 * run, hrx: lerp(0.03, 0.15, run) + 0.14 * spr, hry: -0.12 * c * (1 + run * 0.5) * cs, hrz: -0.05 * sd * (1 - 0.3 * run),
      sx: lerp(0.03, 0.09, run) + 0.05 * spr, sy: 0.1 * c * (1 + run) * cs, sz: 0.045 * sd, cx: lerp(0.0, 0.05, run) + 0.035 * mid * run, cy: 0.12 * c * (1 + run * 0.9) * cs, cz: 0.02 * sd,
      nx: lerp(-0.04, -0.22, run) - 0.13 * spr - 0.03 * mid * run, ny: -0.09 * c * (1 + run) * cs, nz: -0.02 * sd,
      aLx: lerp(0.0, 0.05, run) - arm, aRx: lerp(0.0, 0.05, run) + arm, aLz: lerp(0.14, 0.2, run), aRz: lerp(0.14, 0.2, run), aLy: 0.1 + 0.2 * run + 0.25 * Math.max(0, -arm), aRy: 0.1 + 0.2 * run + 0.25 * Math.max(0, arm),
      eL: lerp(0.28, 1.3, run) - 0.3 * ca * (0.5 + run) * pace, eR: lerp(0.28, 1.3, run) + 0.3 * ca * (0.5 + run) * pace, fL: lerp(0.42, 1.0, run), fR: lerp(0.42, 1.0, run),
      Lx: wide + lx, Lz: lz, Ly: L[1], Lp: L[2] * cs, Lt: L[3], Lw: 0.1, Rx: -wide + rx, Rz: rz, Ry: R[1], Rp: R[2] * cs, Rt: R[3], Rw: -0.1, kL: 0.05, kR: 0.05,
    });
  }
  /** Seconds per two steps, and the share of it each foot spends on the ground. */
  period(v) { return v < 1.9 ? lerp(1.25, 0.9, clamp01(v / 1.9)) : v < 4.8 ? lerp(0.9, 0.63, (v - 1.9) / 2.9) : lerp(0.63, 0.5, clamp01((v - 4.8) / 2.6)); }
  stance(v) { return lerp(lerp(0.6, 0.33, smooth(1.9, 4.3, v)), 0.25, smooth(5.4, 7.2, v)); }

  /** Flat on the ground, one arm reaching while the opposite knee draws up. ph in cycles, go: 0 lying still .. 1 crawling. */
  crawl(p, ph, go) {
    const c = Math.cos(ph * TAU) * go, s = Math.sin(ph * TAU) * go, b = Math.sin(this.t * 1.5) * (1 - go), uL = Math.max(0, -c), uR = Math.max(0, c);
    p.fill(0); set(p, BASE);
    return set(p, { hy: -0.755 + 0.015 * Math.abs(s), hz: -0.3, hx: 0.02 * s, hrx: 1.42, hry: 0.06 * c, hrz: 0.1 * c, sx: -0.14 + 0.01 * b, sz: -0.16 * c, cx: -0.24 + 0.015 * b, cz: -0.1 * c, nx: -0.72, nz: 0.1 * c,
      body: 1, Lx: 0.14 + 0.15 * uL, Ly: 0.13 + 0.3 * uL, Lz: 0.075, Lp: 1.25 - 0.5 * uL, kL: 3 * smooth(0, 0.3, uL) + 0.5, Rx: -0.14 - 0.15 * uR, Ry: 0.13 + 0.3 * uR, Rz: 0.075, Rp: 1.25 - 0.5 * uR, kR: 3 * smooth(0, 0.3, uR) + 0.5,
      aLx: 2, aRx: 2, aLz: 0.5, aRz: 0.5, eL: 1, eR: 1, fL: 0.12, fR: 0.12, wL: -0.35, wR: -0.35, ikL: 1, ikR: 1, Gx: 0.24, Gy: 0.03 + 0.07 * Math.max(0, -s), Gz: 0.36 + 0.24 * c, Hx: -0.24, Hy: 0.03 + 0.07 * Math.max(0, s), Hz: 0.36 - 0.24 * c });
  }

  /** Against a wall: the body hangs between the holds. Where hands and feet go is worked out in grip(). */
  climbing(p, s) {
    const c = Math.cos(this.cph * TAU), m = smooth(0.1, 0.9, Math.hypot(s.up, s.side)), q = s.strain * Math.sin(this.t * 43) * 0.006, b = Math.sin(this.t * 2.4);
    p.fill(0); set(p, BASE);
    return set(p, { hx: 0.035 * c * m + q, hy: -0.05 + 0.02 * Math.cos(this.cph * TAU * 2) * m, hz: 0.01, hrx: 0.1, hry: 0.1 * c * m, hrz: 0.07 * c * m, sx: -0.02 + 0.015 * b, sz: -0.07 * c * m, cx: -0.06 + 0.02 * b * (1 + s.strain), cz: -0.05 * c * m, cy: -0.1 * c * m, nx: -0.28 - 0.25 * clamp01(s.up) + 0.35 * clamp01(-s.up), ny: clamp(s.side, -1, 1) * 0.55,
      body: 1, Lx: 0.2, Rx: -0.2, Ly: 0.3, Ry: 0.3, Lz: 0.15, Rz: 0.15, Lp: 0.1, Rp: 0.1, Lw: 0.5, Rw: -0.5, kL: 1.4, kR: 1.4, aLx: 2.6, aRx: 2.6, aLz: 0.25, aRz: 0.25, eL: 0.8, eR: 0.8, fL: 0.75, fR: 0.75, wL: 0.25, wR: 0.25 });
  }
  /** Holds on the rock: a hand and the opposite foot move while the other pair stays exactly where it gripped. */
  grip(dt, st, ground) {
    const s = st.climb, r = this.root; if (!s) { if (this.w.climb < 0.02) this.holds = null; return; } r.updateMatrixWorld(true);
    const W = s.wide ?? 1, free = s.solid ? (q) => !s.solid(q.x, q.y, q.z) : (q) => q.y > ground(q.x, q.z), surf = (x, y, back) => { const q = V(); x *= W; let a = -0.5, b = 1; for (let i = 0; i < 9; i++) { const z = (a + b) / 2; r.localToWorld(q.set(x, y, z)); if (free(q)) a = z; else b = z; } return r.localToWorld(q.set(x, y, clamp(a, st.off - 0.3, st.off + 0.22) - back)); };
    const v = Math.hypot(s.up, s.side), SPAN = 0.8, mx = v > 0.08 ? s.side / v : 0, my = v > 0.08 ? s.up / v : 0, H = (this.holds ||= [[0.25, 1.6, 0.05, 0], [-0.25, 1.52, 0.05, 1], [0.19, 0.22, 0.17, 1], [-0.19, 0.34, 0.17, 0]].map(([x, y, back, set]) => ({ x, y, back, set, at: surf(x, y, back), from: V(), l: V() })));
    const before = this.cph; let go = v > 0.08 ? Math.max(0.5, v) / SPAN : 0;
    if (!go) { const k = this.cph * 2, far = H.some((h) => r.worldToLocal(h.l.copy(h.at)).distanceTo(V(h.x * W, h.y, h.l.z)) > 0.24); if (far || k - Math.floor(k) > 0.02) go = 1.1; } // finish the reach, then settle
    this.cph += go * dt; if (!v && Math.floor(before * 2) !== Math.floor(this.cph * 2)) this.cph = Math.floor(this.cph * 2) / 2 + 0.001; this.footfall = v > 0.08 && Math.floor(before * 2) !== Math.floor(this.cph * 2);
    const half = Math.floor(this.cph * 2) % 2, k = (this.cph * 2) % 1, e = smooth(0, 0.8, k);
    for (const h of H) {
      if (h.set === half && go) { if (!h.sw) { h.sw = true; h.from.copy(h.at); } const q = surf(h.x + mx * SPAN * 0.27, h.y + my * SPAN * 0.27, h.back + 0.11 * Math.sin(PI * clamp01(k / 0.8))); h.at.lerpVectors(h.from, q, e); } else h.sw = false;
      r.worldToLocal(h.l.copy(h.at)); if (Math.hypot(h.l.x - h.x * W, h.l.y - h.y) > 0.62) { h.at.copy(surf(h.x, h.y, h.back)); r.worldToLocal(h.l.copy(h.at)); }
    }
  }

  /** Low and quiet: knees bent, chest over the thighs, hands ready. Adds to whatever the legs are doing. */
  sneak(P, k) {
    const add = (o) => { for (const c in o) P[I[c]] += o[c] * k; };
    add({ hy: -0.235, hz: -0.07, hrx: 0.3, sx: 0.26, cx: 0.12, nx: -0.52, aLx: 0.32, aRx: 0.38, aLz: 0.1, aRz: 0.1, eL: 0.8, eR: 0.9, fL: 0.25, fR: 0.25, Lx: 0.035, Rx: -0.035, kL: 0.16, kR: 0.16, Lz: 0.07 * (1 - this.w.move), Rz: -0.1 * (1 - this.w.move) });
  }

  /** Both arms round something big; h: { squat, lift }. */
  haul(p, h) {
    const q = h.squat, u = h.push || 0, g = (k) => p[I[k]]; return set(p, { hrx: g('hrx') * 0.4 - 0.03 + 0.42 * q + 0.14 * u, hry: g('hry') * 0.6, hy: g('hy') - 0.012 - 0.43 * q + 0.022 * u, hz: -0.03 - 0.16 * q + 0.05 * u, sx: g('sx') * 0.4 - 0.07 + 0.44 * q + 0.16 * u, sy: g('sy') * 0.3, cx: g('cx') * 0.5 - 0.06 + 0.26 * q, cy: g('cy') * 0.25, nx: g('nx') * 0.5 + 0.02 - 0.3 * q, ny: g('ny') * 0.6,
      Lx: g('Lx') + 0.02 + 0.1 * q, Rx: g('Rx') - 0.02 - 0.1 * q, Lz: lerp(g('Lz'), 0.09, q), Rz: lerp(g('Rz'), -0.12, q), kL: 0.12 + 0.5 * q, kR: 0.12 + 0.5 * q, aLx: 0.7, aRx: 0.7, aLz: 0.35, aRz: 0.35, aLy: 0, aRy: 0, eL: 1.2, eR: 1.2, fL: 0.35, fR: 0.35, wL: 0, wR: 0 });
  }

  /** Kneeling (low items) or standing (bushes) picking. k: seconds into the current pick, h: item height, reach: metres ahead. */
  gather(p, k, h, reach, both) {
    if (both) { const q = k + 0.5, o = smooth(0.0, 0.32, q % 1) * smooth(0.92, 0.56, q % 1); this.gather(p, k, h, reach); return set(p, { ikL: 1, Gx: lerp(0.17, 0.05, o), Gy: lerp(h - 0.06, h + 0.07, o), Gz: lerp(reach - 0.05, reach, o), fL: lerp(0.5, 1.25, smooth(0.26, 0.4, q % 1) * smooth(1, 0.85, q % 1)), Hx: lerp(-0.15, -0.03, 1 - o), Hy: lerp(h + 0.07, h - 0.06, o), Hz: lerp(reach, reach - 0.05, o), sy: 0.07 * (o - 0.5), cy: 0.1 * (o - 0.5), sx: 0.14, cx: 0.1, nx: 0.12 }); }
    const cyc = (k % 1.0), grab = smooth(0.0, 0.32, cyc) * smooth(0.92, 0.56, cyc), tug = Math.sin(clamp01((cyc - 0.32) / 0.2) * PI) * 0.05;
    const low = 1 - smooth(0.45, 0.85, h), low2 = Math.max(low, 0);
    p.fill(0); set(p, BASE);
    const hy = lerp(-0.06, -0.475, low2);
    return set(p, { hx: 0, hy, hz: lerp(0.03, -0.02, low2), hrx: lerp(0.06, 0.16, low2) + 0.1 * grab, hry: lerp(0.1, 0.22, low2), sx: lerp(0.08, 0.26, low2) + 0.14 * grab, sy: 0.1 * grab, cx: lerp(0.05, 0.2, low2) + 0.06 * grab, cy: 0.16 * grab, nx: lerp(0.05, 0.02, low2) - 0.5 * smooth(1.2, 1.9, h), ny: -0.1,
      Lx: lerp(0.12, 0.155, low2), Lz: lerp(0.12, 0.27, low2), Ly: ANKLE, Lw: 0.18, kL: lerp(0.1, 0.25, low2), Rx: -0.115, Rz: lerp(-0.1, -0.40, low2), Ry: lerp(ANKLE, 0.145, low2), Rp: lerp(0, 1.05, low2), Rt: lerp(0, 0.85, low2), Rw: -0.15, kR: 0.05,
      aLx: lerp(0.35, 0.55, low2), aLz: 0.18, eL: 0.9, ikL: lerp(0.0, 1, low2), Gx: 0.15, Gy: 0.53, Gz: 0.235, fL: 0.5, wL: 0.2,
      ikR: 1, Hx: lerp(-0.19, -0.02, grab), Hy: lerp(lerp(0.96, 0.62, low2), Math.max(0.1, h) + tug, grab), Hz: lerp(0.12, reach, grab), fR: lerp(0.35, 1.25, smooth(0.26, 0.4, cyc) * smooth(1, 0.85, cyc)), eR: 0.9 });
  }

  /** Work on a pit. Both hands hold the tool, two strokes to a round. k: 0..1 of the round */
  dig(p, k) { return this.labour(p, DIG, (k * 2) % 1); }
  lay(p, k) { return this.labour(p, LAY, (k * 2) % 1); }
  unlay(p, k) { return this.labour(p, LAY, 1 - ((k * 2) % 1)); }
  strew(p, k) { return this.labour(p, STREW, (k * 2) % 1, 0.45, 0.4 + 0.9 * (1 - smooth(0.2, 0.42, (k * 2) % 1))); }
  /** Paying out silk, hand over hand. */
  spin(p, k) { return this.labour(p, SPIN, (k * 2) % 1, 0.9, 0.9); }
  /** Stirring a pot on a stove, one hand on its handle, now and then a look and a shake of the pan. */
  stir(p, k) {
    const a = k * TAU * 1.6, s = smooth(0.7, 0.95, Math.sin(k * 1.3)), q = Math.sin(this.t * 9) * s; p.fill(0); set(p, BASE);
    return set(p, { hx: 0.02 * Math.sin(k * 2), hrx: 0.05, sx: 0.1, cx: 0.1, cy: 0.06 * Math.sin(a), nx: 0.26 - 0.12 * s, ny: 0.1, Lx: 0.14, Lz: 0.05, Rx: -0.14, Rz: -0.03, aLx: 0.6, aRx: 0.7, aLz: 0.25, aRz: 0.3, eL: 1, eR: 1, fL: 1.2, fR: 1.2, ikL: 1, ikR: 1, Gx: 0.2, Gy: 1.0 + 0.03 * q, Gz: 0.42 + 0.04 * q, Hx: -0.06 + 0.07 * Math.cos(a), Hy: 1.1 + 0.01 * Math.sin(a * 2), Hz: 0.46 + 0.06 * Math.sin(a) });
  }
  /** Down at the tinder: a stroke on the steel, or a steady hand with the burning glass. */
  strike(p, k) { return this.labour(p, STRIKE, k % 1, 1.1, 1.2); }
  focus(p, k) { return this.labour(p, FOCUS, (k * 1.5) % 1, 0.4, 1.2); }
  /** Levering something off with a knife. */
  prise(p, k) { return this.labour(p, PRISE, (k * 3) % 1, 0.5, 1.4); }
  /** Both hands under the edge of something huge, feet braced, and all one's weight into it. */
  heave(p, k) { const y = clamp(this.gy || 0, -0.5, 0.3); this.labour(p, HEAVE, (k * 2) % 1, 1, 1); p[I.Gy] += y; p[I.Hy] += y; p[I.hy] += Math.min(0, y) * 0.35; p[I.hrx] -= Math.min(0, y) * 0.3; return p; }
  /** c: 0..1 of a stroke through the key poses K: [moment, pelvis down, lean, twist, spine, chest, chest twist, head, left hand xyz, right hand xyz]. fL, fR: how far the fingers close. */
  labour(p, K, c, fL = 1.3, fR = 1.3) {
    let i = 0; while (i < K.length - 2 && c > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = smooth(a[0], b[0], c), v = (n) => lerp(a[n], b[n], t); p.fill(0); set(p, BASE);
    return set(p, { hy: -v(1), hz: -0.25 * v(1), hrx: v(2), hry: v(3), sx: v(4), cx: v(5), cy: v(6), sy: v(6) * 0.5, nx: v(7), ny: -0.4 * v(6), Lx: 0.17, Lz: 0.2, Lw: 0.25, Rx: -0.17, Rz: -0.17, Rw: -0.35, kL: 0.22, kR: 0.18, aLx: 0.6, aRx: 0.7, aLz: 0.25, aRz: 0.25, eL: 1, eR: 1, fL, fR, ikL: 1, ikR: 1, Gx: v(8), Gy: v(9), Gz: v(10), Hx: v(11), Hy: v(12), Hz: v(13) });
  }

  /** Jumping and falling: a knee drives up, then both legs reach for the ground. v: forward speed. */
  air(p, t, vy, v) {
    const up = smooth(-2.5, 4, vy), run = smooth(1, 5, v), flail = 0.12 * Math.sin(t * 9) * smooth(-7, -12, vy), A = this.lead > 0 ? 'L' : 'R', B = A === 'L' ? 'R' : 'L', s = A === 'L' ? 1 : -1;
    p.fill(0); set(p, BASE);
    return set(p, { hy: 0.02 * up, hrx: 0.06 + 0.13 * run + 0.06 * (1 - up), hry: -0.24 * s * up * run, sx: 0.06 + 0.1 * (1 - up), cx: -0.05 + 0.1 * (1 - up), cy: 0.2 * s * up * run, nx: -0.14 + 0.22 * (1 - up), body: 1,
      [`${A}x`]: 0.11 * s, [`${A}y`]: lerp(0.13 + 0.05 * run, 0.42 + 0.12 * run, up), [`${A}z`]: lerp(0.15 + 0.17 * run, 0.24 + 0.2 * run, up) + flail, [`${A}p`]: lerp(0.15, 0.35, up), [`${B}x`]: -0.11 * s, [`${B}y`]: lerp(0.15 + 0.1 * run, 0.14 + 0.2 * run, up), [`${B}z`]: lerp(-0.04 - 0.16 * run, -0.1 - 0.46 * run, up) - flail, [`${B}p`]: lerp(0.25, 0.85, up), [`${B}t`]: 0.4 * up, kL: 0.14, kR: 0.14,
      [`a${A}x`]: lerp(0.25, -0.85 * run + 0.2, up) + flail, [`a${B}x`]: lerp(0.25 + 0.3 * run, 0.75 + 0.75 * run, up) - flail, aLz: lerp(0.95, 0.45, up) + flail, aRz: lerp(0.95, 0.45, up) - flail, eL: lerp(0.6, 1.1, up), eR: lerp(0.6, 1.1, up), fL: lerp(0.15, 0.8, up), fR: lerp(0.15, 0.8, up) });
  }

  /** Breaststroke that relaxes into treading water when still. f: 0 still .. 1 moving. */
  swim(p, t, f) {
    const c = (t * lerp(0.55, 0.85, f)) % 1, pull = smooth(0.0, 0.42, c) * smooth(1, 0.6, c), ext = 1 - pull, kick = smooth(0.38, 0.62, c) * smooth(1.0, 0.86, c), s = Math.sin(t * 3.4);
    p.fill(0); set(p, BASE);
    const still = set(pose(), { hy: 0, hrx: 0.1, sx: 0.06, nx: -0.05, aLx: 0.55, aRx: 0.55, aLz: 0.75 + 0.22 * s, aRz: 0.75 - 0.22 * s, eL: 0.75, eR: 0.75, fL: 0.1, fR: 0.1, body: 1, Lx: 0.13, Ly: 0.19 + 0.05 * s, Lz: 0.14 * s, Rx: -0.13, Ry: 0.19 - 0.05 * s, Rz: -0.14 * s, Lp: 0.6, Rp: 0.6 });
    const go = set(pose(), { hy: 0.16 + 0.03 * pull, hrx: 1.2 - 0.16 * pull, sx: -0.1 - 0.12 * pull, cx: -0.14 - 0.1 * pull, nx: -0.75, aLx: lerp(2.75, 1.15, pull), aRx: lerp(2.75, 1.15, pull), aLz: lerp(0.16, 0.95, pull * (1 - kick * 0.5)), aRz: lerp(0.16, 0.95, pull * (1 - kick * 0.5)), eL: lerp(0.15, 1.35, pull), eR: lerp(0.15, 1.35, pull), fL: 0.05, fR: 0.05,
      body: 1, Lx: lerp(0.09, 0.24, pull * (1 - kick)), Ly: lerp(0.11, 0.42, pull * (1 - kick)), Lz: lerp(-0.03, -0.06, pull), Rx: lerp(-0.09, -0.24, pull * (1 - kick)), Ry: lerp(0.11, 0.42, pull * (1 - kick)), Rz: lerp(-0.03, -0.06, pull), Lp: 1.1 - 0.5 * pull, Rp: 1.1 - 0.5 * pull, kL: 0.5 * ext * 0 + 0.3 * pull, kR: 0.3 * pull });
    const dk = this.w.dive; if (dk > 0.01) { // below the surface the body lies along its path; standing still it hangs in the water, legs trailing
      const a = this.dpitch || 0, b = Math.sin(t * 1.3); for (const k of ['hrx', 'nx', 'sx', 'cx']) { const i = I[k]; go[i] = lerp(go[i], { hrx: 1.5 + a - 0.12 * pull, nx: -0.55 - 0.1 * pull, sx: -0.05 - 0.06 * pull, cx: -0.06 - 0.06 * pull }[k], dk); still[i] = lerp(still[i], { hrx: 0.62 + 0.05 * b + a * 0.3, nx: -0.42, sx: -0.04, cx: -0.08 }[k], dk); }
      still[I.hy] = lerp(still[I.hy], 0.1, dk); for (const [k, v] of [['aLx', 0.75], ['aRx', 0.75], ['aLz', 0.7 + 0.16 * s], ['aRz', 0.7 - 0.16 * s], ['Lz', -0.22 + 0.1 * s], ['Rz', -0.22 - 0.1 * s]]) still[I[k]] = lerp(still[I[k]], v, dk); }
    for (let i = 0; i < p.length; i++) p[i] = lerp(still[i], go[i], f);
    return p;
  }

  /** Astride a pet: hips follow the saddle, hands on the reins. r: { rx, rz, turn, fast, phase, go, air } */
  ride(p, t, r) {
    const b = Math.sin(r.phase * TAU * 2) * r.go, lean = 0.08 + 0.34 * r.fast;
    p.fill(0); set(p, BASE);
    return set(p, { hy: 0.012 * b + 0.05 * r.air, hrx: r.rx + 0.06 + 0.16 * r.fast, hrz: r.rz, sx: lean * 0.5 - r.rx * 0.45 - 0.02 * b, sz: -r.rz * 0.6, cx: lean * 0.5 - r.rx * 0.35 + 0.03 * b, cz: -r.rz * 0.3, cy: clamp(r.turn * 0.08, -0.2, 0.2), nx: -lean * 0.75 - 0.05,
      aLx: 0.5, aRx: 0.5, aLz: 0.2, aRz: 0.2, eL: 1.1, eR: 1.1, fL: 1.2, fR: 1.2, ikL: 1, ikR: 1, Gx: 0.1, Gy: 1.1 + 0.02 * b, Gz: 0.33 + 0.1 * r.fast + clamp(r.turn * -0.05, -0.08, 0.08), Hx: -0.1, Hy: 1.1 + 0.02 * b, Hz: 0.33 + 0.1 * r.fast + clamp(r.turn * 0.05, -0.08, 0.08),
      body: 1, Lx: 0.565, Ly: 0.45, Lz: 0.1 - 0.05 * r.fast, Lw: 0.22, Lp: -0.05, Rx: -0.565, Ry: 0.45, Rz: 0.1 - 0.05 * r.fast, Rw: -0.22, Rp: -0.05, kL: 0.75, kR: 0.75 });
  }

  /** Knees give way, then face down. t: seconds since collapsing. */
  faint(p, t) {
    const a = smooth(0, 0.55, t), c = smooth(0.45, 1.15, t);
    p.fill(0); set(p, BASE);
    return set(p, { hy: lerp(-0.42 * a, -0.77, c), hz: 0.1 * c, hrx: lerp(0.15 * a, 1.5, c), sx: lerp(0.35 * a, 0, c), cx: lerp(0.3 * a, -0.02, c), nx: lerp(0.5 * a, -0.1, c), ny: 0.7 * c, body: smooth(0.3, 0.7, t), Lx: 0.13, Ly: lerp(0.4, 0.12, c), Lz: lerp(-0.3, -0.02, c), Lp: 1.2, Rx: -0.15, Ry: lerp(0.4, 0.16, c), Rz: lerp(-0.34, 0, c), Rp: 1.2,
      aLx: lerp(0.2, 2.2, c), aRx: lerp(0.2, 0.5, c), aLz: lerp(0.2, 0.6, c), aRz: lerp(0.2, 0.5, c), eL: 0.9, eR: 0.5 });
  }

  /** The greeting of the country: palms together before the chest, a small bow. */
  wai(p) {
    const b = smooth(0.3, 1, this.w.wai); return set(p, { sx: 0.1 + 0.1 * b, cx: 0.06 + 0.08 * b, nx: 0.16 + 0.26 * b, ny: 0, hry: 0, cy: 0, aLx: 0.7, aRx: 0.7, aLz: 0.35, aRz: 0.35, eL: 1.9, eR: 1.9, fL: -0.05, fR: -0.05, wL: 0.55, wR: 0.55, ikL: 1, ikR: 1, Gx: -0.055, Gy: 1.14, Gz: 0.39, Hx: 0.055, Hy: 1.14, Hz: 0.39 });
  }

  /** Arm drawn back with something to throw, free hand pointing the way; k: -1 holding, 0..1 through the throw. */
  aim(p, k, e) {
    const a = smooth(0, 0.3, k), f = smooth(0.3, 1, k), hold = k < 0; // whip over the shoulder, then follow through
    return set(p, { hry: lerp(-0.3, 0.3, a), sy: lerp(-0.34, 0.34, a), cy: lerp(-0.34, 0.3, a), sx: lerp(-0.1 - e * 0.12, 0.22, a), cx: lerp(-0.06, 0.14, a), ny: lerp(0.78, -0.5, a), nx: -0.04 - e * 0.15, aRx: 1, aRz: 0.5, eR: 1.6, fR: hold ? 1.15 : lerp(1.15, 0.2, a), wR: lerp(-0.5, 0.5, a), ikR: 1, Hx: lerp(-0.44, lerp(-0.2, 0.16, f), a), Hy: lerp(1.56, lerp(1.78, 1.02, f), a) + 0.006 * Math.sin(this.t * 2), Hz: lerp(-0.2, lerp(0.42, 0.46, f), a), aLx: lerp(1.3 + e * 0.5, 0.1, a), aLz: lerp(0.15, 0.45, a), eL: lerp(0.25, 0.9, a), fL: 0.2 });
  }

  /** Hips and legs of somebody on a stool, or squatting low over the ground. s: { h: height of the seat, low } */
  sit(p, s) {
    const b = Math.sin(this.t * 1.5), l = s.low; return set(p, { hx: 0, hy: s.h + 0.1 - HIP, hz: l ? -0.06 : -0.02, hrx: l ? 0.3 : 0.02, hry: 0, hrz: 0, sx: (l ? 0.16 : 0.07) + 0.01 * b, sy: 0, sz: 0, cx: (l ? 0.04 : 0.05) + 0.012 * b, cy: 0, cz: 0, nx: l ? -0.18 : 0.02, ny: 0, nz: 0, aLx: 0.5, aRx: 0.5, aLz: 0.22, aRz: 0.22, eL: 1.1, eR: 1.1, fL: 0.5, fR: 0.5, body: 0, Lx: l ? 0.15 : 0.13, Ly: ANKLE, Lz: l ? 0.13 : 0.35, Lp: 0, Lt: 0, Lw: l ? 0.5 : 0.18, Rx: l ? -0.15 : -0.12, Ry: l ? 0.15 : ANKLE, Rz: l ? -0.02 : 0.27, Rp: l ? 0.55 : 0, Rt: l ? 0.5 : 0, Rw: l ? -0.5 : -0.22, kL: l ? 0.7 : 0.2, kR: l ? 0.7 : 0.2,
      ikL: l ? 0 : 1, ikR: l ? 0 : 1, Gx: 0.14, Gy: s.h + 0.16, Gz: 0.24, Hx: -0.14, Hy: s.h + 0.16, Hz: 0.22 });
  }
  /** Bringing something to the mouth. e: { act, c: 0..1 of one mouthful, last }; the mouth is where the head had it a moment ago. */
  eat(p, e) {
    const c = e.c, up = smooth(0.06, 0.38, c) * smooth(0.78, 0.54, c), y0 = p[I.hy], M = this.mouth || V(0, 1.565 + y0, 0.12), dy = -0.04 - this.pelvis, chew = smooth(0.5, 0.62, c) * smooth(1, 0.9, c) * 0.028 * Math.sin(this.t * 15), to = (k, a, b) => lerp(a, b, k), rest = (x, y, z) => [x, y + y0, z];
    const R = (v, x, y, z) => set(p, { ikR: 1, Hx: v[0] + (x ?? 0), Hy: v[1] + dy + (y ?? 0), Hz: v[2] + 0.04 + (z ?? 0) }), L = (v) => set(p, { ikL: 1, Gx: v[0], Gy: v[1] + dy, Gz: v[2] + 0.04 }), between = (a, b, k) => [to(k, a[0], b[0]), to(k, a[1], b[1]), to(k, a[2], b[2])], nod = (k) => { p[I.nx] += k + chew; };
    set(p, { aRx: 0.6, aRz: 0.3, aRy: 0, eR: 1.4, wR: 0.25, fR: 0.85 }); this.tipUp = 0; this.biteUp = up; p[I.ny] *= 0.4;
    if (e.act === 'bowl') { // the left hand holds the bowl, the right one works the spoon; the last mouthful is drunk from the rim
      const tip = e.last ? smooth(0.1, 0.42, c) * smooth(0.92, 0.66, c) : 0, B = this.bowlAt || V(0.02, 1.22 + y0, 0.3), hb = [0.105, M.y - 0.33, Math.max(0.3, M.z + 0.05)]; this.tipUp = tip; L(between(hb, [M.x + 0.075, M.y - 0.105, M.z + 0.07], tip)); set(p, { aLx: 0.6, aLz: 0.3, eL: 1.5, fL: 0.55, wL: 0.1 });
      const sp = (this.spoonAt ||= V()), q = e.last ? 0 : up; sp.set(to(q, B.x - 0.01, M.x), to(q, B.y + 0.062 - 0.012 * Math.sin(Math.min(1, c * 6) * PI), M.y - 0.004), to(q, B.z, M.z + 0.012)); const w = between([sp.x - 0.115, sp.y + 0.03, sp.z + 0.085], [M.x - 0.085, M.y - 0.1, M.z + 0.08], tip); R(w); p[I.fR] = 1.25; nod(0.1 + 0.16 * (1 - q) * (1 - tip) - 0.34 * tip); return p;
    }
    if (e.act === 'drink') { const d = smooth(0.04, 0.24, c) * smooth(0.98, 0.84, c); this.tipUp = this.biteUp = d; R(between(rest(-0.15, 1.14, 0.3), [M.x - 0.02, M.y - 0.045 + 0.02 * d, M.z + 0.125], d)); set(p, { aRz: 0.3 + 0.35 * d, wR: 0.2, fR: 0.95 }); p[I.nx] += -0.34 * d + 0.012 * Math.sin(this.t * 11) * d; p[I.cx] -= 0.05 * d; return p; }
    if (e.act === 'flask') { const d = smooth(0.04, 0.26, c) * smooth(0.98, 0.82, c), T = e.tall * 0.55; this.tipUp = this.biteUp = d; R(between(rest(-0.15, 1.16, 0.28), [M.x - 0.062, M.y - 0.088 + 0.03 * d, M.z + 0.03 + T], d)); set(p, { aRz: 0.3 + 0.12 * d, wR: 0.2, fR: 1.2 }); p[I.nx] += -0.4 * d + 0.012 * Math.sin(this.t * 11) * d; p[I.cx] -= 0.06 * d; return p; }
    if (e.act === 'straw') { const d = smooth(0.02, 0.2, c) * smooth(1, 0.86, c); this.biteUp = d; R(between(rest(-0.1, 1.12, 0.3), [M.x - 0.105, M.y - 0.19, M.z + 0.045], d)); L(between(rest(0.1, 1.12, 0.3), [M.x + 0.105, M.y - 0.19, M.z + 0.045], d)); set(p, { aLx: 0.6, aLz: 0.3, eL: 1.5, fL: 0.5, fR: 0.5 }); p[I.nx] += 0.26 * d + 0.01 * Math.sin(this.t * 9) * d; return p; }
    if (e.act === 'skewer') { const pull = smooth(0.42, 0.56, c) * smooth(0.95, 0.7, c); R(between(rest(-0.17, 1.14, 0.3), [M.x - 0.245 + 0.035 * e.i - 0.1 * pull, M.y - 0.055 - 0.01 * pull, M.z + 0.045 + 0.04 * pull], Math.max(up, pull * 0.9))); this.biteUp = Math.max(up, pull * 0.9); set(p, { wR: 0.1, aRz: 0.55 }); p[I.ny] += 0.18 * pull - 0.06 * up; p[I.nz] += 0.08 * pull; nod(0.08 * up); return p; }
    if (e.act === 'scoop' || e.act === 'shell') { // something in the left hand, the right one takes from it
      const sip = e.act === 'shell' ? smooth(0.34, 0.5, c) * smooth(0.74, 0.62, c) : 0, l = rest(0.11, 1.15, 0.27), B = this.bowlAt || V(0.04, 1.18 + y0, 0.3); L(l); set(p, { aLx: 0.6, aLz: 0.3, eL: 1.5, fL: 0.45, wL: 0.1, fR: lerp(0.5, 1.15, smooth(0.02, 0.1, c)) }); R(between([B.x - 0.06, B.y + 0.1, B.z + 0.02], [M.x - 0.045, M.y - 0.09 + 0.02 * sip, M.z + 0.07], up)); nod(0.14 * (1 - up) + 0.08 * up - 0.36 * sip); return p;
    }
    // held in one hand and bitten into
    R(between(rest(-0.16, 1.15, 0.28), [M.x - 0.045, M.y - 0.108, M.z + 0.062], up)); nod(0.13 * up); return p;
  }

  blend(w, fn) {
    if (w <= 0.001) return;
    fn(this.tmp); const a = this.cur, b = this.tmp;
    for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * Math.min(1, w);
  }

  // --- update --------------------------------------------------------------------------------
  /**
   * st: { speed, accelF, turn, grounded, vy, stance (0 up, 1 sneaking, 2 prone), carry: {squat, lift, ground, def, free}|null, gather: {t,h,reach,act}|null, spade (carried in both hands), climb: {up, side, strain}|null, off (gap to the wall), swimming, tired, lookYaw, lookPitch }
   * ground(x, z): world ground height
   */
  update(dt, st, ground) {
    this.t += dt;
    const w = this.w, to = (k, v, r) => (w[k] += (v - w[k]) * damp(r, dt));
    to('move', st.grounded && st.speed > 0.15 ? 1 : 0, 10); { const fly = !st.grounded && !st.swimming; if (fly && !this.flew) this.lead = this.phase % 1 < 0.5 ? -1 : 1; this.flew = fly; to('air', fly ? 1 : 0, fly ? 15 : 12); } to('sneak', st.stance === 1 ? 1 : 0, 9); to('prone', st.stance === 2 && !st.gather ? 1 : 0, 7); to('haul', st.carry && !st.carry.free ? 1 : 0, 13); if (st.carry) this.hc = st.carry; to('climb', st.climb ? 1 : 0, st.climb ? 13 : 10); if (st.climb) this.cs = st.climb; else this.cph = this.cph || 0; to('swim', st.swimming ? 1 : 0, 6); to('gather', st.gather ? 1 : 0, 9); to('tired', st.tired ? 1 : 0, 4); to('ride', st.ride ? 1 : 0, 8); to('faint', st.faint ? 1 : 0, 12); to('wai', st.wai ? 1 : 0, 6); to('hurt', smooth(0.4, 0.8, st.wounds || 0), 3); w.flinch = Math.max(0, w.flinch - dt * 2.8);
    if (st.ride) this.rd = st.ride; if (st.faint) this.ft = st.faint;
    this.sv = (this.sv ?? 0) + (Math.max(st.speed, 0.4) - (this.sv ?? 0)) * damp(12, dt);
    const before = this.phase;
    if (st.speed > 0.15) this.phase += dt / lerp(this.period(this.sv), 1.45, w.prone);
    this.footfall = st.grounded && st.speed > 0.3 && Math.floor(before * 2) !== Math.floor(this.phase * 2);
    if (st.gather) { this.gt = st.gather.t; this.gh = st.gather.h; this.gr = st.gather.reach; this.gb = st.gather.both; this.ga = st.gather.act; this.gy = st.gather.dy; }

    this.idle(this.cur, this.t);
    // habits: only when nothing else is going on
    const quiet = this.basket && st.grounded && st.speed < 0.15 && !st.gather && !st.ride && !st.aim && !st.faint && !st.swimming && !st.stance && !st.carry && !st.climb && !st.eat && !st.sit && w.hurt < 0.3 && w.tired < 0.1; this.still = quiet ? this.still + dt : 0;
    if (this.still > 7 && !this.fid) this.fid = { kind: (this.fidN = ((this.fidN ?? -1) + 1) % 3), k: 0 };
    if (this.fid) { const f = this.fid; f.k += dt / (quiet ? 2.1 : 0.5); if (f.k >= 1) { this.fid = null; this.still = 0; } else { f.w = (f.w ?? 0) + ((quiet ? 1 : 0) - (f.w ?? 0)) * damp(9, dt); this.blend(f.w * smooth(0, 0.15, f.k) * smooth(1, 0.85, f.k), (p) => { p.set(this.cur); this.fidget(p, f.kind, f.k); }); } }
    this.blend(w.move * smooth(0.1, 0.9, st.speed), (p) => this.move(p, this.phase, this.sv, st.dir || 0));
    if (w.wai > 0.01) this.blend(w.wai, (p) => { p.set(this.cur); this.wai(p); });
    to('aim', st.aim || this.throwK >= 0 ? 1 : 0, st.aim ? 11 : 9); if (w.aim > 0.01) { if (st.aim) this.ae = st.aimUp || 0; this.blend(w.aim, (p) => { p.set(this.cur); this.aim(p, this.throwK >= 0 ? this.throwK : st.aim ? -1 : this.lastK ?? -1, this.ae || 0); }); } if (st.aim) this.lastK = -1; if (this.throwK >= 0) { this.throwK += dt / 0.42; this.lastK = Math.min(1, this.throwK); if (this.throwK >= 1) this.throwK = -1; }
    to('spade', st.spade ? 1 : 0, 11); if (w.spade > 0.01) this.blend(w.spade, (p) => { p.set(this.cur); const [, , , , , , , , Gx, Gy, Gz, Hx, Hy, Hz] = DIG[0], y = p[I.hy]; set(p, { ikL: 1, ikR: 1, Gx, Gy: Gy + y - 0.06, Gz, Hx, Hy: Hy + y + 0.06, Hz, fL: 1.3, fR: 1.3, aLz: 0.25, aRz: 0.25, sy: p[I.sy] * 0.4, cy: p[I.cy] * 0.4 }); });
    this.blend(w.gather, (p) => (this.ga ? this[this.ga](p, this.gt) : this.gather(p, this.gt, this.gh, this.gr, this.gb)));
    this.blend(w.air, (p) => this.air(p, this.t, st.vy, st.speed));
    if (st.dive) this.dv = st.dive; to('dive', st.dive ? st.dive.k : 0, 8); this.blend(w.swim, (p) => this.swim(p, this.t, smooth(0.2, 1.6, st.dive ? st.dive.v : st.speed))); if (w.dive > 0.01 && this.dv) this.dpitch = (this.dpitch || 0) + (this.dv.pitch * smooth(0.2, 1, this.dv.v) - (this.dpitch || 0)) * damp(5, dt);
    this.blend(w.prone, (p) => this.crawl(p, this.phase, smooth(0.05, 0.4, st.speed)));
    if (w.climb > 0.001 && this.cs) this.blend(w.climb, (p) => this.climbing(p, this.cs));
    this.blend(w.ride, (p) => this.ride(p, this.t, this.rd));
    to('sit', st.sit ? 1 : 0, st.sit ? 6 : 7); if (st.sit) this.seatAt = st.sit; if (w.sit > 0.01) this.blend(w.sit, (p) => { p.set(this.cur); this.sit(p, this.seatAt); });
    { const e = st.eat; to('eat', e?.on ? 1 : 0, 10); if (e) this.ev = e; if (w.eat > 0.01) this.blend(w.eat * (1 - w.faint) * (1 - w.swim) * (1 - w.climb), (p) => { p.set(this.cur); this.eat(p, this.ev); }); else this.tipUp = 0; }
    this.blend(w.faint, (p) => this.faint(p, this.ft));
    const P = this.cur, g = (k) => P[I[k]];
    { const k = w.sneak * (1 - w.gather) * (1 - w.swim) * (1 - w.air * 0.7) * (1 - w.ride) * (1 - w.faint); if (k > 0.01) this.sneak(P, k); }
    if (w.haul > 0.01 && this.hc) this.blend(w.haul * (1 - w.faint) * (1 - w.swim), (p) => { p.set(this.cur); this.haul(p, this.hc); });

    // wounded: hunched, an arm pressed to the ribs, favouring the right leg; flinch: a sharp jolt
    const free = (1 - w.prone) * (1 - w.swim) * (1 - w.faint) * (1 - w.climb), hu = w.hurt * free, fl = w.flinch * w.flinch * free;
    if (hu > 0.01) {
      const b = Math.sin(this.t * 4.2), lp = Math.max(0, Math.sin((this.phase + 0.12) * TAU)) * w.move, hold = hu * (1 - w.gather) * (1 - w.ride) * (1 - w.haul) * (1 - w.eat) * (1 - w.sit);
      P[I.sx] += (0.15 + 0.025 * b) * hu; P[I.cx] += (0.12 + 0.035 * b) * hu; P[I.sz] += 0.1 * hu; P[I.nx] += 0.1 * hu; P[I.hy] -= (0.035 + 0.055 * lp) * hu * (1 - w.ride); P[I.hrz] += 0.09 * lp * hu; P[I.aLz] += 0.06 * hu;
      if (hold > 0.01) { P[I.ikL] = Math.max(P[I.ikL], hold); P[I.Gx] = lerp(P[I.Gx], -0.02, hold); P[I.Gy] = lerp(P[I.Gy], 1.07 + P[I.hy], hold); P[I.Gz] = lerp(P[I.Gz], 0.2 + 0.16 * (g('sx') + g('hrx')), hold); P[I.fL] = lerp(P[I.fL], 0.35, hold); }
    }
    if (fl > 0.01) { P[I.sx] += 0.35 * fl; P[I.cx] += 0.25 * fl; P[I.nx] += 0.3 * fl; P[I.hy] -= 0.09 * fl * (1 - w.ride); P[I.aLz] += 0.5 * fl; P[I.aRz] += 0.5 * fl; }

    // tired: heavy breathing bent over
    if (w.tired > 0.01) { const b = Math.sin(this.t * 6.5), q = w.tired * (1 - w.swim) * (1 - w.prone); P[I.sx] += (0.2 + 0.05 * b) * q; P[I.cx] += (0.1 + 0.06 * b) * q; P[I.nx] -= 0.12 * q; P[I.hy] -= 0.02 * q; }
    // inertia: lean into acceleration and turns
    const active = (1 - w.climb) * (1 - w.prone) * (1 - w.swim) * (1 - w.gather) * (1 - w.ride) * (1 - w.faint);
    { const L = (this.leanV ||= V()), h = Math.min(dt, 1 / 30), k = (a, goal) => { L[a] += ((goal - this.lean[a]) * 170 - L[a] * 14.5) * h; this.lean[a] += L[a] * h; }; k('x', clamp(st.accelF * 0.017, -0.19, 0.17)); k('z', clamp(st.turn * st.speed * 0.012, -0.26, 0.26)); }
    P[I.hrx] += this.lean.x * active; P[I.hrz] -= this.lean.z * active; P[I.sz] -= this.lean.z * 0.4 * active; P[I.nz] += this.lean.z * 0.7 * active;
    this.look.yaw += (clamp(st.lookYaw, -1.0, 1.0) - this.look.yaw) * damp(5, dt); this.look.pitch += (clamp(st.lookPitch, -0.4, 0.5) - this.look.pitch) * damp(5, dt);
    const lk = (1 - w.prone * 0.5) * (1 - w.swim * 0.6) * (1 - w.faint);
    const lka = lk * (1 - w.aim); P[I.ny] += this.look.yaw * 0.72 * lka; P[I.cy] += this.look.yaw * 0.2 * lka; P[I.nx] += this.look.pitch * 0.7 * lk;
    // one hand leaves the holds or the reins for something in reach
    { const q = st.pluck; to('pluck', q ? 1 : 0, 10); if (q) { const c = q.t % 1, l = this.root.worldToLocal((this.pl ||= V()).set(q.at.x, q.at.y, q.at.z)); this.pg = smooth(0, 0.3, c) * smooth(0.94, 0.6, c); this.ps = this.pg < 0.05 || !this.ps ? (l.x > 0 ? 1 : -1) : this.ps; l.y += Math.sin(clamp01((c - 0.34) / 0.2) * PI) * -0.05; } const k = w.pluck * (this.pg || 0); if (k > 0.01) { const s = this.ps; P[I.cy] += 0.3 * s * k; P[I.sz] -= 0.12 * s * k; P[I.ny] += 0.4 * s * k; P[I.nx] -= 0.2 * k * smooth(1.2, 1.8, this.pl.y); P[I[s > 0 ? 'fL' : 'fR']] = lerp(0.3, 1.2, smooth(0.28, 0.42, q ? q.t % 1 : 1)); } }
    // landing spring
    this.dipV += (-this.dip * 190 - this.dipV * 17) * dt; this.dip += this.dipV * dt;
    P[I.hy] += clamp(this.dip, -0.42, 0.05);

    this.follow(P, dt); this.plant(P, dt, st); if (this.damage) this.expression(dt, st);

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
    this.grip(dt, st, ground); this.apply(P); this.skirts(dt, st); if (this.basket) this.load(dt); if (!this.used || this.used.has('mask')) this.goggles(dt, st);
    this.secondary(dt);
  }

  /** Upper body channels chase the pose on springs: no pops between actions, and arms and head arrive a beat late. Throws are crisper. */
  follow(P, dt) {
    const F = this.fol, q = this.throwK >= 0 ? 3 : 1, n = Math.max(1, Math.ceil(dt * 90 * q)), h = Math.min(dt, 0.1) / n; if (!F.x) { F.x = P.slice(); return; }
    for (const [i, k, d] of FOLLOW) { let x = F.x[i], v = F.v[i]; for (let s = 0; s < n; s++) { v += ((P[i] - x) * k * q * q - v * d * q) * h; x += v * h; } F.x[i] = x; F.v[i] = v; P[i] = x; }
    for (const [a, w] of [['aLx', 'wL'], ['aRx', 'wR']]) P[I[w]] -= clamp(F.v[I[a]] * 0.05, -0.35, 0.35); // loose wrists
  }

  /** A foot on the ground stays where it was put down; once standing still, feet are brought home one small step at a time. */
  plant(P, dt, st) {
    const w = this.w, free = st.grounded ? (1 - P[I.body]) * (1 - w.prone) * (1 - w.swim) * (1 - w.air) * (1 - w.faint) * (st.ride ? 0 : 1) : 0, r = this.root, yaw = r.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw), moving = st.speed > (st.accelF < -4 ? 1.5 : 0.15), duty = this.stance(this.sv) * 0.92;
    const busy = w.gather > 0.2 || (st.carry && st.carry.squat > 0.05); this.rest0 -= dt;
    this.feet.forEach((f, j) => {
      const n = j ? 'R' : 'L', X = I[`${n}x`], Zz = I[`${n}z`], W = I[`${n}w`], Yy = I[`${n}y`], roll = rollZ(P[I[`${n}p`]]), lx = P[X], lz = P[Zz] - roll, dx = r.position.x + lx * cy + lz * sy, dz = r.position.z - lx * sy + lz * cy, dw = yaw + P[W];
      if (free < 0.6 || Math.hypot(f.x - dx, f.z - dz) > 1.2) { f.on = false; f.step = -1; f.ox = f.oz = f.ow = 0; f.x = dx; f.z = dz; f.w = dw; return; }
      let up = 0; const ph = this.phase + j * 0.5, down = ph - Math.floor(ph) < duty, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      if (moving) {
        f.step = -1;
        if (down) { if (!f.on) { f.on = true; f.x = dx + f.ox; f.z = dz + f.oz; f.w = dw + f.ow; } f.ox = f.x - dx; f.oz = f.z - dz; f.ow = wrap(f.w - dw); const d = Math.hypot(f.ox, f.oz), m = 0.2; if (d > m) { f.ox *= m / d; f.oz *= m / d; f.x = dx + f.ox; f.z = dz + f.oz; } f.ow = clamp(f.ow, -0.6, 0.6); }
        else { f.on = false; const k = 1 - damp(13, dt); f.ox *= k; f.oz *= k; f.ow *= k; f.x = dx + f.ox; f.z = dz + f.oz; f.w = dw + f.ow; }
        f.fy = P[Yy] - ANKLE;
      } else {
        const other = this.feet[1 - j], lifted = f.fy > 0.03; // caught in mid-stride: carry that foot on to the ground
        if (f.step < 0 && (lifted || ((Math.hypot(f.x - dx, f.z - dz) > 0.085 || Math.abs(wrap(f.w - dw)) > 0.5) && (busy || (other.step < 0 && this.rest0 < 0))))) { f.step = 0; f.fx = f.x; f.fz = f.z; f.fw = f.w; f.h0 = lifted ? f.fy : 0; f.fy = 0; }
        if (f.step >= 0) {
          f.step = Math.min(1, f.step + dt / (busy ? 0.2 : 0.27)); const e = f.step * f.step * (3 - 2 * f.step), far = Math.hypot(f.fx - dx, f.fz - dz);
          f.x = lerp(f.fx, dx, e); f.z = lerp(f.fz, dz, e); f.w = f.fw + wrap(dw - f.fw) * e; up = f.h0 * (1 - e) + Math.sin(f.step * PI) * Math.min(0.075, 0.02 + far * 0.18); if (f.step >= 1) { f.step = -1; this.rest0 = 0.06; }
        } else up = 0;
        f.on = true; f.ox = f.x - dx; f.oz = f.z - dz; f.ow = wrap(f.w - dw);
        if (!busy) P[Yy] = Math.min(P[Yy], ANKLE) + up; else P[Yy] += up;
      }
      P[X] += (f.ox * cy - f.oz * sy) * free; P[Zz] += (f.ox * sy + f.oz * cy) * free; P[W] += f.ow * free;
    });
    if (!moving && !busy) P[I.hx] += (P[I.Lx] + P[I.Rx]) * 0.3 * free; // stay over the feet while they catch up
    if (!moving && !busy) P[I.hz] += (P[I.Lz] + P[I.Rz]) * 0.3 * free;
  }

  /** Blinks and glances. Eyes lead, the head follows. */
  expression(dt, st) {
    const f = this.face, u = this.damage, shut = this.w.faint > 0.5 ? 1 : 0; f.next -= dt; if (f.next < 0) { f.next = 1.6 + Math.random() * 3.6 - (Math.random() < 0.18 ? 1.4 : 0); f.k = 0; } f.k = Math.min(1, f.k + dt / 0.17);
    f.look -= dt; if (f.look < 0) { f.look = 0.7 + Math.random() * 2.2; f.tx = (Math.random() - 0.5) * 0.9; f.ty = (Math.random() - 0.5) * 0.5; if (Math.random() < 0.35) f.tx = f.ty = 0; }
    const lead = clamp((clamp(st.lookYaw, -1, 1) - this.look.yaw) * 1.6 + this.look.yaw * 0.3, -1, 1), k = damp(22, dt); f.gx += (clamp(f.tx + lead, -1, 1) - f.gx) * k; f.gy += (clamp(f.ty - st.lookPitch * 0.8, -1, 1) - f.gy) * k;
    u.uGaze.value.set(f.gx, f.gy); u.uLid.value = Math.max(shut, Math.sin(f.k * PI), 0.3 * this.w.tired, 0.35 * this.w.flinch);
  }

  /** Goggles wait on the brow and come down over the eyes for a dive. */
  goggles(dt, st) {
    const down = st.dive?.k > 0.3 ? 1 : st.swimming ? null : 0; if (down !== null) this.eyes = down; const k = (this.shade = (this.shade || 0) + ((this.eyes || 0) - (this.shade || 0)) * damp(9, dt)), b = this.bones.mask, r = this.rest.mask, e = smooth(0, 1, k);
    b.position.set(r.x, r.y - 0.0855 * e, r.z - 0.011 * e + 0.018 * Math.sin(e * PI)); b.rotation.set(0.33 * e, 0, 0);
  }
  /** The basket has weight: it dips and swings a moment after the shoulders. */
  load(dt) {
    const b = this.bones.back, s = this.sway, h = Math.min(dt, 1 / 30); b.position.copy(this.rest.back); b.rotation.set(0, 0, 0); this.root.updateMatrixWorld(true); const p = b.getWorldPosition(this.bp ||= V());
    if (!s.p || s.p.distanceTo(p) > 1) { s.p = p.clone(); s.q = p.clone(); s.v = V(); return; }
    const inv = 1 / Math.max(dt, 1e-3), n = 2; for (let i = 0; i < n; i++) for (const a of ['x', 'y', 'z']) { const q = lerp(s.q[a], p[a], (i + 1) / n), vel = (p[a] - s.q[a]) * inv; s.v[a] += ((q - s.p[a]) * 620 + (vel - s.v[a]) * 22) * h / n; s.p[a] += s.v[a] * h / n; }
    s.q.copy(p); const d = V().subVectors(s.p, p), yaw = this.root.rotation.y, fwd = d.x * Math.sin(yaw) + d.z * Math.cos(yaw), side = d.x * Math.cos(yaw) - d.z * Math.sin(yaw); if (d.length() > 0.25) { s.p.copy(p); s.v.set(0, 0, 0); return; }
    b.position.y += clamp(d.y, -0.022, 0.022); b.rotation.x = clamp(fwd * -1.1, -0.07, 0.07); b.rotation.z = clamp(side * 1.3, -0.09, 0.09);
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
      b[`fing${n}`].quaternion.setFromEuler(E.set(0, 0, -s * g(`f${n}`) * 0.85)); b[`tip${n}`].quaternion.setFromEuler(E.set(0, 0, -s * (0.08 + g(`f${n}`) * 1.05)));
    }
    // --- legs
    const cl = this.holds ? this.w.climb * (1 - this.w.faint) : 0, plk = this.w.pluck * (this.pg || 0), hq = b.hips.quaternion, hp = b.hips.position, body = g('body'), T = V(), hip = V(), A = V(), f = V(), inv = new THREE.Quaternion();
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      T.set(g(`${n}x`), g(`${n}y`), g(`${n}z`));
      // body space target: same numbers, but carried by the hips
      if (body > 0.001) { A.set(T.x, T.y - HIP, T.z).applyQuaternion(hq).add(hp); T.lerp(A, body); }
      if (cl) T.lerp(this.holds[s > 0 ? 2 : 3].l, cl);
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
    const pv = V(), T2 = V(), load = this.loadAt ||= V(); if (this.w.haul > 0.01 && this.hc) { const h = this.hc, d = h.def, q = h.ground; load.set(g('hx'), d.at[0] + g('hy') + 0.03 + this.pelvis, d.at[1] + g('hz')); if (q) load.lerp(A.set(q[0], q[1] + d.mid, q[2]), 1 - h.lift); if (h.aloft) load.y += 0.13 * Math.sin(Math.PI * h.lift); }
    for (const [s, n, wk, x, y, z] of [[-1, 'R', 'ikR', 'Hx', 'Hy', 'Hz'], [1, 'L', 'ikL', 'Gx', 'Gy', 'Gz']]) {
      const hl = this.w.haul * (1 - this.w.faint), pr = this.w.prone, pk = s === this.ps ? plk : 0, w = Math.max(clamp01(g(wk)), hl, cl, pk); if (w < 0.01) continue;
      const cq = hq.clone().multiply(b.spine.quaternion).multiply(b.chest.quaternion);
      const base = r.spine.clone().applyQuaternion(hq).add(hp); base.add(r.chest.clone().applyQuaternion(hq.clone().multiply(b.spine.quaternion))); base.add(r[`clav${n}`].clone().applyQuaternion(cq));
      cq.multiply(b[`clav${n}`].quaternion); base.add(r[`arm${n}`].clone().applyQuaternion(cq));
      T.set(g(x), g(y) + 0.04 + this.pelvis, g(z) - 0.04);
      const wai = this.w.wai, el = s < 0 && this.fid?.kind === 1 ? this.elbow : 0; f.set(s * lerp(0.75, 0.55, wai), lerp(lerp(-0.55, -0.9, wai), 0.5, el), lerp(lerp(-0.55, -0.25, wai), 0.1, el)).normalize(); if (pr > 0.01) f.lerp(pv.set(s, 0.1, -0.4), pr).normalize();
      if (hl > 0.01) { const d = this.hc.def; pv.copy(load).add(A.set(s * d.hand[0], d.hand[1], d.hand[2]).lerp(T2.set(s * 0.27, -0.15, -0.2), this.hc.aloft || 0)); T.lerp(pv, hl); f.lerp(pv.set(s * 0.8, -0.5, -0.45), hl).normalize(); }
      if (cl) { T.lerp(this.holds[s > 0 ? 0 : 1].l, cl); f.lerp(pv.set(s * 0.85, -0.65, -0.3), cl).normalize(); }
      if (pk > 0.01) { T.lerp(this.pl, pk); f.lerp(pv.set(s * 0.8, -0.7, -0.2), pk).normalize(); }
      const q = this.ik(base, T, f, 0.275, 0.335);
      const up = inv.copy(cq).invert().multiply(q[0]).clone();
      b[`arm${n}`].quaternion.slerp(up, w);
      const aw = cq.multiply(b[`arm${n}`].quaternion);
      b[`fore${n}`].quaternion.slerp(aw.clone().invert().multiply(q[1]), w);
      if (wai > 0.01) b[`hand${n}`].quaternion.slerp(aw.clone().multiply(b[`fore${n}`].quaternion).invert().multiply(new THREE.Quaternion().setFromEuler(E.set(Math.PI - 0.45 + g('hrx') + g('sx') + g('cx'), 0, s * 0.05, 'XYZ'))), wai); // palms together, fingers up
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

  /** The lower edge of a tunic: in front a raised thigh pushes it up, behind a trailing one does, otherwise it hangs, swings and fills with air in a fall. */
  skirts(dt, st) {
    const w = this.w, n = Math.max(1, Math.ceil(dt * 90)), h = Math.min(dt, 0.1) / n, d = V(), flat = (1 - w.prone) * (1 - w.swim) * (1 - w.faint), g = V(0, -1, 0).applyQuaternion(this.bones.hips.quaternion.clone().invert()), down = Math.atan2(g.z, Math.max(0.05, -g.y)) * flat, air = w.air * clamp(-(st.vy || 0) * 0.075, -0.25, 0.85), E = Animator.E;
    for (const q of this.hem) {
      d.copy(this.rest[`shin${q.leg}`]).normalize().applyQuaternion(this.bones[`thigh${q.leg}`].quaternion); const fwd = Math.atan2(d.z, -d.y), out = Math.max(0, Math.atan2(d.x * q.s, Math.hypot(d.y, d.z))), k = q.front ? 1 : -1, lim = k * fwd + 0.02, goal = Math.max(lim, k * down * 0.85 + Math.max(0, air) * 0.8 + (q.front ? 0 : smooth(2, 7, st.speed) * 0.16 * flat));
      for (let i = 0; i < n; i++) { q.v += ((goal - q.a) * 190 - q.v * 13) * h; q.a += q.v * h; q.w += ((Math.max(out, air * 0.35) - q.o) * 190 - q.w * 14) * h; q.o += q.w * h; }
      if (q.a < lim) { q.a = lim; q.v = Math.max(0, q.v); } if (q.o < out * 0.92) { q.o = out * 0.92; q.w = Math.max(0, q.w); }
      q.b.quaternion.setFromEuler(E.set(-k * q.a, 0, q.s * q.o, 'XYZ'));
    }
  }

  /** Keep hanging cloth outside the tunic and the legs. p: a point in the space of the hips, counted from their joint. */
  outside(p, gap) {
    const y = p.y + this.rest.hips.y;
    for (const n of ['L', 'R']) { const b = this.bones[p.z > 0 ? `skirtF${n}` : `skirtB${n}`]; if ((n === 'L') !== (p.x > 0) || y > 1 || y < 0.6) continue; const t = (this.q1 ||= new THREE.Quaternion()).copy(b.quaternion), c = this.rest[`skirtB${n}`], l = p.clone().sub(c).applyQuaternion(t.clone().invert()).add(c), yy = clamp(l.y + this.rest.hips.y, 0.68, 0.995), a = lerp(0.215, 0.165, smooth(0.7, 0.99, yy)) + gap, e = lerp(0.173, 0.121, smooth(0.7, 0.99, yy)) + gap, r = Math.hypot(l.x / a, l.z / e); if (r < 1 && r > 1e-3) { l.x /= r; l.z /= r; p.copy(l.sub(c).applyQuaternion(t).add(c)); } }
    for (const n of ['L', 'R']) { const A = this.rest[`thigh${n}`], B = this.rest[`shin${n}`].clone().applyQuaternion(this.bones[`thigh${n}`].quaternion), t = clamp01(p.clone().sub(A).dot(B) / B.lengthSq()), c = A.clone().addScaledVector(B, t), o = p.clone().sub(c), L = o.length(), m = 0.098 + gap; if (L < m && L > 1e-4) p.copy(c).addScaledVector(o, m / L); }
    return p;
  }

  /** Verlet springs for hair, scarf and cloth panels. */
  secondary(dt) {
    this.root.updateMatrixWorld(true);
    const h = Math.min(dt, 1 / 30), pq = new THREE.Quaternion(), wp = V(), tgt = V(), vel = V(), back = V(0, 0, -1), hp = V();
    this.bones.hips.getWorldPosition(hp);
    for (const s of this.springs) {
      if (this.used && !this.used.has(s.a)) continue;
      const b = this.bones[s.a]; b.quaternion.identity(); b.updateMatrixWorld(true);
      b.parent.getWorldQuaternion(pq); wp.setFromMatrixPosition(b.matrixWorld);
      tgt.copy(s.dir).applyQuaternion(pq).multiplyScalar(s.L).add(wp);
      if (!s.tip || s.tip.distanceTo(tgt) > 2) { s.tip = tgt.clone(); s.prev.copy(tgt); }
      vel.subVectors(s.tip, s.prev).multiplyScalar(1 - s.drag * 0.28); s.prev.copy(s.tip);
      const wind = Math.sin(this.t * 2.1 + wp.x + s.L * 9) * 0.0011 + Math.sin(this.t * 5.3) * 0.0004;
      s.tip.add(vel); s.tip.y -= 5.5 * h * h; s.tip.x += wind * 1.4; s.tip.z += wind;
      s.tip.lerp(tgt, 1 - Math.pow(1 - s.stiff, h * 60));
      if (s.a[0] === 'f' || s.a[0] === 'c') { const hips = this.bones.hips, l = hips.worldToLocal(s.tip.clone()); s.tip.copy(hips.localToWorld(this.outside(l, s.a[0] === 'f' ? 0.02 : 0.012))); } // sash ends and coat tails lie on top of everything else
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
