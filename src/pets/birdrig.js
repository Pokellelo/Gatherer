// Procedural animation for a pet with two legs and wings: steps, hops, sitting, take-off, flapping, gliding, landing.
import * as THREE from 'three';
import { ik } from './rig.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, E = new THREE.Euler(), Q = () => new THREE.Quaternion(), DOWN = V(0, -1, 0);

export class BirdRig {
  constructor(model) {
    Object.assign(this, model); this.t = Math.random() * 9; this.phase = 0; this.sv = 0; this.w = { swim: 0, lie: 0, sniff: 0, fly: 0 }; this.pitch = this.roll = this.lift = this.bend = this.lookY = this.dip = this.dipV = this.beat = this.bank = this.nose = this.call = 0; this.amp = 0.2; this.footfall = this.flap = false;
    this.air = null; // while it flies: { bank, climb: metres per second up, effort: 0 gliding .. 1 flapping hard, brake: 0..1 just before it lands }
    const B = (n) => V(...this.rest[n].slice(1)), loc = (n) => B(n).sub(this.rest[n][0] ? B(this.rest[n][0]) : V());
    this.L = ['L', 'R'].map((s) => { const [A, K, F] = ['thigh', 'shin', 'foot'].map((n) => B(n + s)); return { s, side: s === 'L' ? 1 : -1, home: F, l1: A.distanceTo(K), l2: K.distanceTo(F), fa: Q().setFromUnitVectors(loc('shin' + s).normalize(), DOWN), fb: Q().setFromUnitVectors(loc('foot' + s).normalize(), DOWN), hip: loc('thigh' + s), y: null }; }); this.base = B('body');
  }
  /** st: as for QuadRig. ground(x, z) -> height. */
  update(dt, st, ground) {
    this.t += dt; const t = this.t, root = this.root, sc = root.scale.x, w = this.w, b = this.bones, v = st.speed / sc, A = this.air, to = (k, x, r) => (w[k] += (x - w[k]) * damp(r, dt)), set = (n, x, y = 0, z = 0) => b[n].quaternion.setFromEuler(E.set(x, y, z, 'YXZ')); to('fly', A || (!st.grounded && !st.swimming) ? 1 : 0, A ? 9 : 7); to('swim', st.swimming ? 1 : 0, 6); to('lie', st.lie && !A ? 1 : 0, 2.6); to('sniff', st.sniff && !A ? 1 : 0, 3.4);
    const f = w.fly, on = 1 - f; this.sv += (v - this.sv) * damp(10, dt); const s = this.sv, go = smooth(0.1, 0.5, s) * on, hop = smooth(1.5, 2.3, s), T = lerp(0.62, 0.42, hop), stance = lerp(0.62, 0.44, hop), S = Math.min(0.4, s * T * stance) * go, up = lerp(0.07, 0.13, hop);
    const before = this.phase; if (s > 0.1 && !A) this.phase += dt / T; this.footfall = st.grounded && !A && s > 0.4 && Math.floor(before * lerp(2, 1, Math.round(hop))) !== Math.floor(this.phase * lerp(2, 1, Math.round(hop)));
    const ph = this.phase, yaw = root.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw), gy = (x, z) => clamp((ground(root.position.x + (x * cy + z * sy) * sc, root.position.z + (-x * sy + z * cy) * sc) - root.position.y) / sc, -0.4, 0.4), g = this.L.map((l) => gy(l.home.x, l.home.z) * on), fr = (gy(0, 0.25) - gy(0, -0.25)) * on;
    const ease = (k, x, r) => (this[k] += (x - this[k]) * damp(r, dt)); ease('pitch', -Math.atan2(fr, 0.5) * 0.45, 8); ease('roll', Math.atan2(g[0] - g[1], 0.3) * 0.25, 8); ease('lift', Math.min(...g) * 0.7 + (g[0] + g[1]) * 0.15, 12); ease('bend', clamp(st.turn, -2.6, 2.6), 6); this.dipV += (-this.dip * 190 - this.dipV * 15) * dt; this.dip += this.dipV * dt;
    // wings: a beat, held in between while it glides
    const eff = A ? A.effort : f > 0.3 ? 1 : 0; ease('amp', lerp(0.07, 0.86, eff), 5); const was = this.beat; this.beat += dt * lerp(0.55, lerp(3.1, 2.3, sc), smooth(0.05, 0.4, eff)); this.flap = !!A && eff > 0.25 && Math.floor(was + 0.25) !== Math.floor(this.beat + 0.25);
    ease('bank', A ? A.bank : 0, 4); ease('nose', A ? clamp(-A.climb * 0.07, -0.35, 0.3) - 0.75 * A.brake : 0, 4); const bt = this.beat * TAU, bv = Math.cos(bt), limp = (st.limp || 0) * on * (1 - w.lie), ll = (st.leg || 0) % 2, sore = limp * go, ls = ll ? -1 : 1;
    const hopY = hop * go * up * 1.1 * Math.max(0, Math.sin((ph - stance) / (1 - stance) * Math.PI * ((ph % 1 + 1) % 1 > stance ? 1 : 0) + 0)), fq = (ph % 1 + 1) % 1, jump = fq > stance ? Math.sin(((fq - stance) / (1 - stance)) * Math.PI) : 0, breath = Math.sin(t * 1.7) * (1 - go); void hopY;
    const lie = w.lie * (1 - go) * on * (1 - w.swim), y = this.base.y + (this.lift + breath * 0.004 + go * (hop * 0.13 * jump + (1 - hop) * 0.012 * Math.cos(ph * TAU * 2)) - lie * 0.33 - sore * 0.01 - 0.05 * w.sniff * (1 - go) + clamp(this.dip, -0.2, 0.05)) + f * (-0.07 * bv * this.amp) + w.swim * 0.1;
    const hq = Q().setFromEuler(E.set(this.pitch + go * hop * (0.1 - 0.16 * jump) + 0.34 * w.sniff * (1 - go) - lie * 0.06 + f * (0.1 + this.nose) + f * 0.05 * bv * this.amp, 0, this.roll + ls * sore * 0.1 + go * (1 - hop) * 0.07 * Math.sin(ph * TAU) + f * this.bank, 'YXZ')), hp = V(go * (1 - hop) * 0.014 * Math.sin(ph * TAU), y, this.base.z);
    b.body.position.copy(hp); b.body.quaternion.copy(hq); set('chest', 0.04 * f, this.bend * 0.05, 0);
    // neck and head: the head stays level and still while the body moves, pecks at the ground, stretches out in flight
    ease('lookY', clamp(st.lookYaw || 0, -1, 1) + this.bend * 0.14, 5); const sn = w.sniff * (1 - go), peck = sn * Math.max(0, Math.sin(t * 5.2)) ** 6, level = this.pitch + go * hop * (0.1 - 0.16 * jump), idle = (1 - go) * on, cock = idle * (smooth(0.55, 0.75, Math.sin(t * 0.43)) - smooth(0.55, 0.75, Math.sin(t * 0.37 + 2))) * 0.3, bob = go * (1 - hop) * 0.12 * Math.sin(ph * TAU * 2); this.call = Math.max(0, this.call - dt); const cry = smooth(0, 0.12, this.call) * (0.6 + 0.4 * Math.sin(t * 24));
    set('neck', lie * -0.1 + sn * 0.42 + peck * 0.3 + bob + f * (0.62 - this.nose * 0.4) - level * 0.4 - cry * 0.15, this.lookY * 0.3, 0); set('neck2', sn * 0.5 + peck * 0.2 - bob * 1.2 + f * 0.3 + lie * 0.12 - cry * 0.1, this.lookY * 0.3, cock * 0.4); set('head', sn * 0.1 - level * 0.5 - f * (0.92 + this.nose * 0.5) - lie * 0.02 + breath * 0.01 - cry * 0.22, this.lookY * 0.5 + idle * 0.16 * Math.sin(t * 0.6), cock); set('jaw', -0.1 + 0.34 * cry + peck * 0.16, 0, 0);
    // tail: balances on the ground, fans out to brake and steer
    const fan = f * (0.35 + 0.9 * (A ? A.brake : 0)), flick = idle * Math.max(0, Math.sin(t * 0.8)) ** 30 * 0.3; b.tail.scale.set(1 + fan, 1, 1); set('tail', 0.06 - go * hop * 0.16 * jump + flick + lie * 0.2 + f * (-0.12 + 0.7 * (A ? A.brake : 0)) + f * 0.06 * Math.sin(bt - 1), -this.bend * 0.12 * on, f * this.bank * -0.5); set('tail2', 0.04 * Math.sin(t * 1.3) * idle - f * 0.06 * bv, -this.bend * 0.08, 0);
    // the folded wings shrink away while the spread ones come out of the shoulder
    const out = smooth(0.12, 0.55, f), inn = 1 - smooth(0.05, 0.3, f); this.open.visible = f > 0.1; this.folded.visible = f < 0.32;
    for (const [n, sd] of [['L', 1], ['R', -1]]) {
      const shrug = (1 - go) * on * Math.max(0, Math.sin(t * 0.31 + sd)) ** 24 * 0.12 + go * hop * 0.1 * jump, k = Math.max(0.02, inn); b['tuck' + n].scale.set(k, k, k); set('tuck' + n, 0, sd * shrug * 0.6, sd * shrug); const q = Math.max(0.02, out), br = A ? A.brake : 0, a = this.amp, el = Math.cos(bt - 0.55), wr = Math.cos(bt - 1.05), ti = Math.cos(bt - 1.5), sweep = (1 - out) * 1.25; b['arm' + n].scale.set(q, q, q);
      const rz = (x) => sd * x; b['arm' + n].quaternion.setFromEuler(E.set(-0.5 * br - 0.12 * a * Math.sin(bt), rz(sweep - 0.12 * br), rz(0.1 + a * 0.95 * bv + 0.05 * (1 - eff)), 'YXZ')); set('fore' + n, -0.16 * a * Math.sin(bt), rz(-0.5 * (1 - out) + 0.1 * a * (1 - el) * 0.5), rz(0.02 + a * 0.45 * el - 0.06)); set('hand' + n, 0, rz(0.16 * a * (1 - wr)), rz(-0.04 + a * 0.4 * wr)); set('tip' + n, 0, 0, rz(0.05 + a * 0.36 * ti + 0.06 * (1 - eff)));
    }
    // legs
    this.L.forEach((l, i) => {
      let q = ph + (i ? lerp(0.5, 0.04, hop) : 0); q -= Math.floor(q); let z, h, tilt; if (q < stance) { z = lerp(0.5, -0.5, q / stance) * S; h = 0; tilt = 0.5 * smooth(0.7, 1, q / stance); } else { const k = (q - stance) / (1 - stance), e = k * k * (3 - 2 * k); z = lerp(-0.5, 0.5, e) * S; h = Math.sin(Math.PI * k) * up * go; tilt = lerp(0.8, -0.2, smooth(0, 0.8, k)); } if (limp > 0.01 && i === ll) { z *= 1 - 0.5 * limp; h += limp * 0.03; }
      const want = gy(l.home.x, l.home.z + z) * on; l.y = l.y === null ? want : l.y + (want - l.y) * damp(22, dt); const hip = l.hip.clone().applyQuaternion(hq).add(hp), target = V(l.home.x * (1 + lie * 0.2), l.home.y + l.y + h, l.home.z + z + lie * 0.03);
      // in the air they are drawn up below the tail, and reach forwards to land
      if (f > 0.01) { const br = A ? A.brake : 0, c = V(l.home.x * 0.8, lerp(-0.2, -0.42, br), lerp(-0.3, 0.16, br)).applyQuaternion(hq).add(hp); target.lerp(c, f); tilt = lerp(tilt, lerp(1.35, -0.1, br), f); } else tilt *= go; if (w.swim > 0.01) { target.lerp(V(l.home.x, l.home.y + 0.18, l.home.z + 0.12 * Math.sin(t * 7 + i * 3)), w.swim); }
      const [qa, qb] = ik(hip, target, V(l.side * 0.15, 0, -1).applyQuaternion(hq), l.l1, l.l2, -1), K1 = qa.multiply(l.fa), K2 = qb.multiply(l.fb), FQ = Q().setFromEuler(E.set(tilt + this.pitch * on, 0, 0)); b['thigh' + l.s].quaternion.copy(hq).invert().multiply(K1); b['shin' + l.s].quaternion.copy(K1).invert().multiply(K2); b['foot' + l.s].quaternion.copy(K2).invert().multiply(FQ);
    }); root.updateMatrixWorld(true);
  }
  land(v) { this.dipV -= clamp(v * 0.16, 0, 1.6); }
}
