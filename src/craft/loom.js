// The third piece of work at the bench: two sticks are crossed and golden silk is wound round them, a quarter turn with every key.
import * as THREE from 'three';
import { tint } from '../world/gatherables.js';
import { piece } from '../player/basket.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snareGeometry, stick, winding } from './snare.js';
import { damp, lerp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), out = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const TURNS = 8, S = 1.34, GOLD = ['#ffe9a0', '#ffd45e', '#fff6d8'];
export class Loom {
  constructor(bench) {
    this.b = bench; const g = (this.group = new THREE.Group()), add = (geo, parent = g) => bench.add(geo, bench.mat, parent); bench.scene.add(g); this.sticks = [add(stick(0)), add(stick(1))]; this.silk = add(winding()); this.silk.frustumCulled = false; this.n = this.silk.geometry.attributes.position.count;
    const hank = mergeGeometries(piece('yai')); this.hanks = [0, 1, 2].map(() => bench.add(hank, bench.mat)); this.bob = add(tint(new THREE.CapsuleGeometry(0.06, 0.14, 6, 12), (x, y) => (Math.abs(y) < 0.07 ? '#ffdf86' : '#8a5a2c'))); this.line = add(tint(new THREE.CylinderGeometry(0.012, 0.012, 1, 5), () => '#ffe9a0')); this.kits = [0, 1].map(() => bench.add(snareGeometry(), bench.mat)); [this.kit] = this.kits; this.reset();
  }
  reset() {
    this.turn = this.turnT = 0; this.wound = 0; this.up = 0; this.group.visible = true; this.group.scale.setScalar(S); this.group.position.set(0, 0.12, 0.1); this.group.rotation.set(0, 0, 0); this.sticks.forEach((o, i) => { o.visible = true; o.position.set(i ? 0.3 : -0.2, -0.02, i ? -1.15 : -1.35); o.rotation.set(0, i ? 1.35 : 0.1, 0); }); this.silk.visible = this.bob.visible = this.line.visible = false;
    this.hanks.forEach((o, i) => { o.visible = true; o.scale.setScalar(7.6); o.position.set(-2.5 + i * 0.5, 0.18, 0.6 - i * 0.16); o.rotation.set(-1.25, 0.3 + i * 0.5, 0.2 * (i - 1)); }); for (const k of this.kits) { k.visible = false; k.position.set(0, 0, 0); }
  }
  slip() { this.b.tween('slip', 0.28, (k) => (this.group.position.x = 0.07 * Math.sin(k * 19) * (1 - k))); }
  /** The sticks fly in and are bound in the middle. */
  cross(i) {
    const b = this.b, o = this.sticks[i], p = o.position.clone(), r = o.rotation.y, to = V(0, i * 0.07, 0); b.view = 'cross'; b.tween('stick' + i, 0.2, (k) => { const e = out(k); o.position.lerpVectors(p, to, e); o.position.y += Math.sin(Math.PI * k) * 0.9; o.rotation.y = lerp(r, 0, e); o.rotation.z = (1 - k) * (i ? -0.8 : 0.8); }, () => { b.shake = Math.max(b.shake, 0.3 + 0.2 * i); b.onStick?.(i); b.spray(V(0, 0.25, 0.1), 8 + 6 * i, ['#c2cf6a', '#b9ad62', '#e8d48a'], { up: 1.7, out: 1.6, size: 0.03 }); });
    const c = b.coils[1 - i], s0 = c.scale.x, s1 = i ? 5.5 : 0.01; b.tween('coil' + i, 0.2, (k) => c.scale.setScalar(lerp(s0, s1, k)), () => (c.visible = s1 > 1));
  }
  spin(i) {
    const b = this.b; b.view = i > 4 ? 'weft' : 'spin'; this.sticks.forEach((o, k) => { o.position.set(0, k * 0.07, 0); o.rotation.set(0, 0, 0); }); this.silk.visible = this.bob.visible = this.line.visible = true; const from = this.wound, to = (i + 1) / TURNS; this.turnT += Math.PI / 2; this.up = 1;
    b.tween('wind', 0.24, (k) => { this.wound = lerp(from, to, out(k)); this.silk.geometry.setDrawRange(0, Math.floor((this.n * this.wound) / 3) * 3); }, () => { b.shake = Math.max(b.shake, 0.14); b.spray(V(0, 0.3, 0.1), 4 + i, GOLD, { up: 1.3, out: 1.3 + i * 0.12, size: 0.022 }); });
    if (i % 3 === 0) { const h = this.hanks[i / 3], s = h.scale.x; b.tween('hank' + i, 0.5, (k) => h.scale.set(s * (1 - 0.7 * k), s * (1 - 0.35 * k), s * (1 - k)), () => (h.visible = false)); }
  }
  tie(q) {
    const b = this.b; b.view = 'rolled'; this.wound = 1; this.silk.visible = true; this.silk.geometry.setDrawRange(0, Infinity); this.bob.visible = this.line.visible = false; this.hanks.forEach((h) => (h.visible = false)); b.freeze = q > 1 ? 0.06 : 0; b.shake = 0.3 + q * 0.25; const r = this.group.rotation.y; this.turnT = this.turn;
    b.tween('lift', 0.26, (k) => { this.group.rotation.set(1.25 * k, r, 0); this.group.position.set(0, lerp(0.12, 1.0, k), 0.1); this.group.scale.setScalar(S * (1 - 0.14 * k)); }, () => { this.group.visible = false; this.kit.visible = true; b.spray(V(0, 1.0, 0.2), 10 + q * 24, q ? ['#ffd873', '#fff1c0', '#f0a53c'] : ['#8fa548'], { up: 2.4 + q, out: 1.5 + q * 0.7, size: 0.036 + q * 0.006, life: 1.1 }); b.tween('snare', 0.32, (e) => { this.kit.scale.setScalar(9.2 * Math.max(0.4, back(e))); this.kit.position.set(0, 1.0 + 0.16 * Math.sin(Math.PI * e), 0.1); this.kit.rotation.set(-0.32, (1 - e) * -3, 0); }); });
  }
  finish(n) {
    const b = this.b, two = n > 1; b.view = 'rolls'; this.kits.slice(0, n).forEach((o, i) => { const p = o.position.clone(), s = o.scale.x, x = two ? (i ? 1.2 : -1.2) : 0; if (i) { o.visible = true; p.set(0, 1, 0.1); } b.tween('snare' + (i || ''), 0.42, (k) => { o.position.set(lerp(p.x, x, out(k)), lerp(p.y, 0.98, k) + Math.sin(Math.PI * k) * (0.5 + 0.12 * i), lerp(p.z, 0.1, k)); o.scale.setScalar(lerp(i ? 0.5 : s, two ? 7.4 : 9.2, back(k))); o.rotation.set(-0.32, lerp(0, two ? (i ? -0.25 : 0.25) : 0, k), 0); }, () => { b.onLand?.(i); b.spray(V(x, 0.2, 0.3), 7, GOLD, { up: 1.5, out: 1.5, size: 0.028 }); }, i * 0.13); });
  }
  /** The frame goes round under the bobbin, which stays where it is. */
  update(dt) {
    if (!this.group.visible) return; this.turn += (this.turnT - this.turn) * damp(15, dt); if (this.b.view !== 'rolled') { this.group.rotation.y = this.turn; this.group.position.y += (0.12 + 0.1 * this.up * Math.min(1, this.turnT - this.turn) - this.group.position.y) * damp(14, dt); } if (!this.bob.visible) return;
    const r = 0.14 + 0.83 * this.wound, a = -this.turn - 0.6, e = V(Math.sin(a) * 1.5, 0.5 + 0.06 * Math.sin(this.b.time * 9), Math.cos(a) * 1.5), q = V(Math.sin(a + 0.5) * r * 0.8, 0.07, Math.cos(a + 0.5) * r * 0.8), d = e.clone().sub(q), l = d.length(); this.bob.position.copy(e); this.bob.rotation.set(0.6, a, 1.2); this.line.position.copy(q).addScaledVector(d, 0.5); this.line.scale.set(1, l, 1); this.line.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
  }
  hide() { this.group.visible = false; for (const o of [...this.hanks, ...this.kits]) o.visible = false; }
  warm() { this.group.visible = true; for (const o of [...this.sticks, this.silk, this.bob, this.line, ...this.hanks, ...this.kits]) o.visible = true; this.silk.geometry.setDrawRange(0, Infinity); }
}
