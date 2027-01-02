// Procedural animation for four-legged pets: gait blending (walk, trot, bounding gallop), foot IK on terrain, tail, ears.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, E = new THREE.Euler(), Q = () => new THREE.Quaternion();
const DOWN = V(0, -1, 0);
const BEAT = [[0, 0, 0], [0.5, 0.5, 0.1], [0.25, 0.5, 0.5], [0.75, 1, 0.6]]; // when each leg steps, walking, trotting and galloping

export class QuadRig {
  constructor(model) {
    Object.assign(this, model); this.t = Math.random() * 9; this.phase = 0; this.sv = 0; this.w = { air: 0, swim: 0, lie: 0, sniff: 0 };
    this.pitch = this.roll = this.lift = this.bend = this.lookY = this.lean = this.dip = this.dipV = 0;
    const B = (n) => V(...this.rest[n].slice(1)), loc = (n) => B(n).sub(this.rest[n][0] ? B(this.rest[n][0]) : V());
    this.L = this.legs.flatMap(([a, b, c, pole, front]) => ['L', 'R'].map((s) => { const [A, K, F] = [a, b, c].map((n) => B(n + s)); return { a: a + s, b: b + s, c: c + s, pole, front, side: s === 'L' ? 1 : -1, home: F, l1: A.distanceTo(K), l2: K.distanceTo(F), fa: Q().setFromUnitVectors(loc(b + s).normalize(), DOWN), fb: Q().setFromUnitVectors(loc(c + s).normalize(), DOWN), hip: loc(a + s), y: null }; }));
    this.base = B('body'); this.loc = { rump: loc('rump'), chest: loc('chest') };
  }

  /** st: { speed, turn, grounded, vy, swimming, lie, sniff, lookYaw, limp, leg, held } in world units; held: stuck in a hole, { rim: its edge above the feet, tilt, roll, heave, claw: cycles of the forelegs, strain: 0..1 } at model size. ground(x, z) -> height. limp: 0..1, how badly leg (0, 1 hind left, right, 2, 3 fore) hurts. */
  update(dt, st, ground) {
    this.t += dt; const t = this.t, root = this.root, sc = root.scale.x, w = this.w, b = this.bones, v = st.speed / sc;
    const to = (k, x, r) => (w[k] += (x - w[k]) * damp(r, dt)); to('air', !st.grounded && !st.swimming ? 1 : 0, 10); to('swim', st.swimming ? 1 : 0, 6); to('lie', st.lie ? 1 : 0, 2.6); to('sniff', st.sniff ? 1 : 0, 3);
    this.sv += (v - this.sv) * damp(10, dt); const s = this.sv, go = smooth(0.08, 0.7, s), trot = smooth(1.9, 3.4, s), gal = smooth(6.6, 8.6, s);
    const T = lerp(lerp(lerp(1.15, 0.8, smooth(0.3, 2, s)), 0.5, trot), 0.4, gal), stance = lerp(lerp(0.66, 0.5, trot), 0.34, gal), S = Math.min(0.56, s * T * stance) * go, lift = lerp(lerp(0.09, 0.15, trot), 0.24, gal);
    const before = this.phase; if (s > 0.08) this.phase += dt / T;
    this.footfall = st.grounded && s > 0.4 && Math.floor(before * 2) !== Math.floor(this.phase * 2);
    const ph = this.phase, sw = Math.sin(ph * TAU), cw = Math.cos(ph * TAU);

    // terrain under each foot, body attitude
    const yaw = root.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw), gy = (x, z) => clamp((ground(root.position.x + (x * cy + z * sy) * sc, root.position.z + (-x * sy + z * cy) * sc) - root.position.y) / sc, -0.6, 0.6);
    const hd = st.held; if (hd) this.hd = hd; w.held = (w.held || 0) + ((hd ? 1 : 0) - (w.held || 0)) * damp(hd ? 14 : 9, dt); const wh = w.held > 0.005 && this.hd ? w.held : 0, H = this.hd;
    const on = st.grounded ? 1 - wh : 0, h = this.L.map((l) => gy(l.home.x, l.home.z) * on), hind = (h[0] + h[1]) / 2, fore = (h[2] + h[3]) / 2, len = this.L[2].home.z - this.L[0].home.z;
    this.pitch += (-Math.atan2(fore - hind, len) * 0.9 - this.pitch) * damp(9, dt); this.roll += (Math.atan2((h[0] + h[2] - h[1] - h[3]) / 2, 0.68) * 0.7 - this.roll) * damp(8, dt); this.lift += ((Math.min(hind, fore) * 0.4 + (hind + fore) * 0.3) - this.lift) * damp(12, dt);
    this.bend += (clamp(st.turn, -2.6, 2.6) - this.bend) * damp(6, dt); this.lean += (clamp(st.turn * st.speed * 0.012, -0.2, 0.2) - this.lean) * damp(6, dt);
    this.dipV += (-this.dip * 170 - this.dipV * 15) * dt; this.dip += this.dipV * dt;
    const breath = Math.sin(t * 1.5) * (1 - go), air = w.air, up = clamp(st.vy * 0.05, -0.45, 0.45), swim = w.swim, lie = w.lie * (1 - go) * (1 - swim);
    const y = this.base.y - 0.045 + this.lift + breath * 0.006 + go * ((1 - gal) * 0.02 * Math.cos(ph * TAU * 2) + gal * 0.06 * Math.sin(ph * TAU + 0.6)) - lie * 0.4 + clamp(this.dip, -0.3, 0.05) + swim * 0.02 * Math.sin(t * 2.2);
    const limp = (this.limp = (this.limp || 0) + ((st.limp || 0) - (this.limp || 0)) * damp(3, dt)) * (1 - w.lie) * (1 - swim) * (1 - air), lame = st.leg || 0, foreLeg = lame > 1, sore = limp * go * Math.cos((ph + lerp(lerp(BEAT[lame][0], BEAT[lame][1], trot), BEAT[lame][2], gal) - stance / 2) * TAU), slack = limp * (1 - go), ls = lame % 2 ? -1 : 1; // the body rises off the sore leg and drops on the sound one
    const flex = gal * go * 0.15 * cw;
    const hq = Q().setFromEuler(E.set(this.pitch + (wh && H.tilt * wh) + gal * go * 0.1 * sw - up * air * 0.6 - swim * 0.1 + sore * (foreLeg ? -0.045 : 0.045), 0, this.roll - this.lean * (1 - lie) + go * (1 - gal) * 0.03 * cw + ls * (sore * 0.05 + slack * 0.03) + (wh && H.roll * wh), 'YXZ')), hp = V(0, y + (wh && H.heave * wh) + sore * 0.028 - limp * 0.012, this.base.z);
    b.body.position.copy(hp); b.body.quaternion.copy(hq);
    b.rump.quaternion.setFromEuler(E.set(-flex + lie * 0.03, -this.bend * 0.05 + go * (1 - gal) * 0.05 * sw, 0, 'YXZ')); b.chest.quaternion.setFromEuler(E.set(flex + lie * 0.02, this.bend * 0.06 - go * (1 - gal) * 0.05 * sw, 0, 'YXZ'));
    // head and ears
    this.lookY += (clamp(st.lookYaw || 0, -0.9, 0.9) * (1 - gal) + this.bend * 0.16 - this.lookY) * damp(4, dt);
    const sn = w.sniff * (1 - go), ss = Math.sin(t * 9) * 0.05 * sn;
    b.neck.quaternion.setFromEuler(E.set(0.42 * sn - (this.pitch + (wh && H.tilt * wh)) * 0.45 - flex * 0.7 - lie * 0.02 + breath * 0.012 + swim * -0.3 - sore * (foreLeg ? 0.17 : 0.07) + limp * 0.1, this.lookY * 0.45, 0, 'YXZ')); b.head.quaternion.setFromEuler(E.set(0.2 * sn + ss - (this.pitch + (wh && H.tilt * wh)) * 0.3 - gal * 0.12 + go * 0.04 * Math.sin(ph * TAU * 2) - swim * 0.2, this.lookY * 0.55 + Math.sin(t * 2.1) * 0.12 * sn, Math.sin(t * 0.6) * 0.05 * (1 - go), 'YXZ'));
    for (const [n, sd, o] of [['earL', 1, 0], ['earR', -1, 2.3]]) { const tw = Math.pow(Math.max(0, Math.sin(t * 0.9 + o)), 40) * Math.sin(t * 40) * 0.3; b[n].quaternion.setFromEuler(E.set(-0.55 * gal * go - 0.12 * go * Math.cos(ph * TAU * 2 + o), sd * tw, sd * -(0.1 * gal + tw * 0.5), 'YXZ')); }
    this.tail.forEach((n, i) => b[n].quaternion.setFromEuler(E.set((gal * go * 0.14 + swim * 0.12 + lie * (i ? 0.06 : -0.1)) + go * 0.05 * Math.sin(ph * TAU * 2 - i), -this.bend * 0.1 + Math.sin(t * (1.1 + go * 2) - i * 0.7) * (0.06 + 0.05 * go + lie * 0.1), 0, 'YXZ')));

    // legs
    const off = BEAT, parent = { 0: 'rump', 1: 'chest' };
    this.L.forEach((l, i) => {
      const o = lerp(lerp(off[i][0], off[i][1], trot), off[i][2], gal); let f = ph + o; f -= Math.floor(f);
      let z, up2, tilt; if (f < stance) { const k = f / stance; z = lerp(0.5, -0.5, k) * S; up2 = 0; tilt = 0.5 * smooth(0.75, 1, k); } else { const k = (f - stance) / (1 - stance), e = k * k * (3 - 2 * k); z = lerp(-0.5, 0.5, e) * S; up2 = Math.sin(Math.PI * k) * lift * go; tilt = lerp(0.7, -0.25, smooth(0, 0.8, k)); }
      if (limp > 0.01 && i === lame) { z *= 1 - 0.45 * limp; up2 += limp * (0.035 * go + 0.055 * (1 - go)); tilt = lerp(tilt, 0.55, 0.5 * limp); } // barely touches the ground
      const hx = l.home.x, want = gy(hx, l.home.z + z) * on; l.y = l.y === null ? want : l.y + (want - l.y) * damp(22, dt);
      const target = V(hx * (1 + lie * 0.12), l.home.y + l.y + up2, l.home.z + z); tilt *= Math.max(go, i === lame ? limp : 0);
      const pq = hq.clone().multiply(b[parent[l.front]].quaternion), hip = l.hip.clone().applyQuaternion(pq).add(this.loc[parent[l.front]].clone().applyQuaternion(hq)).add(hp);
      // off the ground the feet are carried by the body: tucked in a leap, paddling in water
      if (air > 0.01 || swim > 0.01) { const pad = Math.sin(t * (5 + s) + i * 1.57), c = V(hx, lerp(l.home.y + 0.16, l.home.y + 0.14 + 0.07 * pad, swim), l.home.z + lerp(l.front ? 0.12 + up * 0.3 : -0.1 - up * 0.2, 0.16 * Math.cos(t * (5 + s) + i * 1.57), swim)).sub(this.base).applyQuaternion(hq).add(hp); target.lerp(c, Math.max(air, swim)); tilt = lerp(tilt, 0.5, Math.max(air, swim)); }
      // in a hole: the forelegs rake at its edge in turn, the hind legs kick below
      if (wh) { const q = H.claw + (l.side > 0 ? 0 : 0.5), f = q - Math.floor(q), go = H.strain, back = smooth(0, 0.55, f), out = smooth(0.55, 1, f), c = l.front ? V(hx * 1.12, H.rim + 0.07 + go * 0.2 * Math.sin(Math.PI * clamp((f - 0.5) / 0.5, 0, 1)), l.home.z + 0.42 + go * (f < 0.55 ? lerp(0.1, -0.16, back) : lerp(-0.16, 0.1, out))) : V(hx * 0.9, l.home.y + 0.2 + go * 0.12 * Math.sin(f * TAU), l.home.z + 0.14 + go * 0.16 * Math.cos(f * TAU)).sub(this.base).applyQuaternion(hq).add(hp); target.lerp(c, wh); tilt = lerp(tilt, l.front ? -0.25 + go * 0.5 * Math.sin(f * TAU) : 0.5, wh); }
      const pole = V(l.side * 0.18, 0, l.pole).applyQuaternion(pq), [qa, qb] = ik(hip, target, pole, l.l1, l.l2, l.pole);
      const A = qa.multiply(l.fa), K = qb.multiply(l.fb), FQ = Q().setFromEuler(E.set(tilt + this.pitch * (1 - Math.max(air, swim)), 0, 0));
      b[l.a].quaternion.copy(pq).invert().multiply(A); b[l.b].quaternion.copy(A).invert().multiply(K); b[l.c].quaternion.copy(K).invert().multiply(FQ);
    });
    root.updateMatrixWorld(true);
  }
  land(v) { this.dipV -= clamp(v * 0.22, 0, 2.6); }
}

/** Two-bone IK. face = +1 if the joint points forwards, -1 if backwards, so the mesh never twists round. */
export function ik(a, t, pole, l1, l2, face) {
  const d = V().subVectors(t, a); let L = clamp(d.length(), 0.14, (l1 + l2) * 0.998); d.setLength(L); const dir = d.clone().divideScalar(L), pn = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), knee = a.clone().addScaledVector(dir, ca * l1).addScaledVector(pn, Math.sqrt(1 - ca * ca) * l1), end = a.clone().add(d), f = pn.clone().multiplyScalar(face);
  const mk = (p, q) => { const y = V().subVectors(p, q).normalize(), x = V().crossVectors(y, f).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); };
  return [mk(a, knee), mk(knee, end)];
}
