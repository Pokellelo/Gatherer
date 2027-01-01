// The third kind of work at the bench: a coconut is split, scraped out, strung on a vine and wound up into a clapper.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint, vine } from '../world/gatherables.js';
import { piece } from '../player/basket.js';
import { half, spring, OPEN } from './clapper.js';
import { lerp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = 9.6, UP = 0.14, out = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
/** Half of the fresh nut: green husk, a thin brown shell, white flesh. Opens upwards. */
function fresh() {
  const R = 0.62, ring = (r0, r1, y) => [[r0, y], [r1, y]], g = new THREE.LatheGeometry([...Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * (Math.PI / 2); return [Math.sin(a) * R, -Math.cos(a) * R * 1.1]; }), ...ring(R, 0.5, 0), ...ring(0.5, 0.46, 0.002), ...ring(0.46, 0.36, 0.004), ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 - (i / 10) * (Math.PI / 2); return [Math.sin(a) * 0.36, -Math.cos(a) * 0.36]; })].map(([x, y]) => new THREE.Vector2(x, y)), 44);
  return tint(g, (x, y, z) => { const r = Math.hypot(x, z), d = Math.hypot(r, y), a = Math.atan2(z, x); if (y > -0.012) return r > 0.53 ? mix('#d8dca0', '#b9c878', 0.5 + 0.5 * Math.sin(a * 60)) : r > 0.475 ? '#5a3a1e' : '#fffaf0'; return d < 0.42 ? mix('#fffdf6', '#e6eede', -y * 2) : mix('#a9d160', '#5f9a34', 0.3 - y * 0.7 + 0.12 * Math.sin(a * 9)); });
}
const blade = () => mergeGeometries([
  tint(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.5, -0.03], [1.72, 0.1], [1.66, 0.3], [0, 0.24]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.035, bevelEnabled: false }).translate(0, 0, -0.0175), (x, y) => (y < 0.055 ? '#eef2f2' : mix('#7d878c', '#b6bec2', 0.5 + 0.5 * Math.sin(x * 31 + y * 12)))),
  tint(new THREE.CylinderGeometry(0.062, 0.075, 0.66, 14).rotateZ(Math.PI / 2).translate(-0.3, 0.12, 0), (x, y, z) => mix('#4a2c16', '#8d5f34', 0.5 + 0.4 * Math.sin(x * 44 + Math.atan2(y - 0.12, z) * 3))), ...[-0.5, -0.1].map((x) => tint(new THREE.TorusGeometry(0.075, 0.016, 6, 16).rotateY(Math.PI / 2).translate(x, 0.12, 0), () => '#d8c07a')),
].map((g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }));
const spoon = () => mergeGeometries([tint(new THREE.SphereGeometry(0.2, 18, 9, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 0.8), (x, y) => mix('#6b4424', '#b07c48', 0.6 + y * 3)), tint(new THREE.CylinderGeometry(0.035, 0.05, 1.1, 10).rotateZ(Math.PI / 2 - 0.5).translate(0.62, 0.3, 0), (x) => mix('#7d5230', '#a87646', 0.5 + 0.5 * Math.sin(x * 40)))]);

export class Nut {
  constructor(bench) {
    this.b = bench; const g = (this.group = new THREE.Group()), add = (geo, parent = g) => bench.add(geo, bench.mat, parent); bench.scene.add(g);
    this.whole = add(mergeGeometries(piece('maphrao'))); this.cut = [0, 1].map(() => add(fresh())); this.knife = add(blade()); this.spoon = add(spoon());
    this.claps = [0, 1].map(() => { const c = new THREE.Group(); g.add(c); c.a = add(half(-1), c); c.b = add(half(1), c); c.c = add(spring(), c); c.swing = (o) => { c.a.rotation.z = o; c.b.rotation.z = -o; c.a.position.x = -c.gap; c.b.position.x = c.gap; }; c.gap = 0; return c; }); [this.clap] = this.claps;
    this.cord = add(vine(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return V(lerp(2.1, -1.35, t), 0.3 + 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8 - 0.1 * t, 0.5 * (1 - t) ** 2); }), 0.042, '#c9a64e', '#f0d98c', 90, 7)); this.cord.userData.n = this.cord.geometry.attributes.position.count; this.reset();
  }
  reset() {
    this.group.visible = true; this.whole.visible = this.knife.visible = true; this.whole.scale.setScalar(S); this.whole.position.set(0, 0.66, 0); this.whole.rotation.set(0, 0.4, 0.12); this.knife.position.set(-2.5, 0.06, 0.95); this.knife.rotation.set(-Math.PI / 2, 0, 0.28); this.turn = this.turnT = 0; this.cord.visible = false; this.step = 0;
    this.spoon.visible = false; this.cut.forEach((c) => (c.visible = false)); for (const c of this.claps) { c.visible = false; c.gap = 0; c.scale.setScalar(S); c.position.set(0, UP, 0); c.rotation.set(0, 0, 0); c.swing(OPEN); c.a.visible = c.b.visible = c.c.visible = true; c.c.scale.setScalar(1); }
  }
  slip() { this.b.tween('slip', 0.28, (k) => (this.group.position.x = 0.07 * Math.sin(k * 19) * (1 - k))); }

  // --- one call per key, see recipes.js. i: how many times this step has been done so far
  split(i) {
    const b = this.b, n = this.knife, p = n.position.clone(), q = n.quaternion.clone(); b.view = 'split'; const up = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.0, 0.75)), down = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.0));
    if (!i) { b.tween('knife', 0.2, (k) => { const e = out(k); n.position.set(lerp(p.x, -1.15, e), lerp(p.y, 1.95, e) + Math.sin(Math.PI * k) * 0.35, lerp(p.z, 0, e)); n.quaternion.slerpQuaternions(q, up, e); }); return; }
    b.tween('knife', 0.075, (k) => { n.position.set(lerp(p.x, -0.75, k), lerp(p.y, 0.5, k * k), lerp(p.z, 0, k)); n.quaternion.slerpQuaternions(q, down, k); }, () => {
      b.freeze = 0.06; b.shake = 0.75; b.onChop?.(); if (this.step) return; this.whole.visible = false; b.spray(V(0, 0.9, 0), 40, ['#f4fbf2', '#dfeee6', '#ffffff', '#b9d873'], { up: 3.4, out: 2.6, size: 0.045 });
      this.cut.forEach((c, j) => { const s = j ? 1 : -1, move = (k) => { const e = out(k); c.position.set(s * lerp(0.1, 0.86, e), 0.7 + Math.sin(Math.PI * k) * 0.32, 0.1 * e); c.rotation.set(0.34 * e, s * 0.2, s * (-1.45 + 1.3 * e)); }; c.visible = true; c.scale.setScalar(1); move(0); b.tween('cut' + j, 0.34, move); });
      const a = n.position.clone(), r = n.quaternion.clone(), flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.28)); b.tween('knife', 0.34, (k) => { const e = out(k); n.position.set(lerp(a.x, -2.3, e), lerp(a.y, 0.06, e) + Math.sin(Math.PI * k) * 0.8, lerp(a.z, -1.15, e)); n.quaternion.slerpQuaternions(r, flat, e); }, null, 0.1);
    });
  }
  /** The left half first, then the right one. What is left of each is a clean brown shell. */
  scoop(i) {
    const b = this.b, c = this.cut[i], s = i ? 1 : -1, o = this.spoon, K = this.clap; this.step = 1; this.whole.visible = false; if (!i) this.cut[1].visible || this.rest(1); b.view = 'scoop'; b.tw = b.tw.filter((t) => t.key !== 'cut' + i); this.rest(i); o.visible = true; o.rotation.set(0, i ? 0.5 : Math.PI - 0.5, 0); b.onScoop?.(i);
    b.tween('spoon', 0.3, (k) => { const a = k * 9 + i; o.position.set(c.position.x + Math.cos(a) * 0.17, 0.72 + 0.1 * Math.sin(k * 12), 0.14 + Math.sin(a) * 0.14); if (Math.random() < 0.55) b.spray(V(c.position.x, 0.85, 0.15), 3, ['#ffffff', '#f4f1e2', '#e9efe0'], { up: 2.7, out: 1.9, size: 0.05 }); }, () => {
      o.visible = false; c.visible = false; K.visible = true; K.c.visible = false; K.gap = 0; (i ? K.b : K.a).visible = true; if (!i) K.b.visible = false; b.spray(V(c.position.x, 0.6, 0.1), 14, ['#7ba63e', '#a9d160', '#5f9a34'], { up: 2, out: 2.3, size: 0.05 }); b.shake = Math.max(b.shake, 0.3); b.onLeaf?.(); this.lay(i, s);
    });
  }
  /** A fresh half where it ends up after the cut. */
  rest(i) { const c = this.cut[i], s = i ? 1 : -1; c.visible = true; c.scale.setScalar(1); c.position.set(s * 0.86, 0.7, 0.1); c.rotation.set(0.34, s * 0.2, s * -0.15); }
  /** A cleaned half on the mat, hollow side up. */
  lay(i, s) { const m = i ? this.clap.b : this.clap.a, a = -s * 1.3, R = 0.066; m.position.set((s * 0.9) / S + Math.sin(a) * R, 0.056 - Math.cos(a) * R, 0.01); m.rotation.set(0, 0, a); m.rotation.order = 'XYZ'; this.b.tween('pop' + i, 0.24, (k) => m.scale.setScalar(Math.max(0.05, back(k)))); }
  string(i) {
    const b = this.b, K = this.clap; b.view = 'string'; this.step = 2; b.tw = b.tw.filter((t) => !/^(pop|cut|spoon)/.test(t.key)); this.cut.forEach((c) => (c.visible = false)); this.whole.visible = this.spoon.visible = false; K.visible = true; const m = [K.a, K.b]; m.forEach((o) => { o.visible = true; o.scale.setScalar(1); }); const p = m.map((o) => o.position.clone()), r = m.map((o) => o.quaternion.clone()), gap = i ? 0 : 0.034, to = m.map((_, j) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, j ? -OPEN : OPEN)));
    b.tween('join', 0.26, (k) => { const e = back(k); m.forEach((o, j) => { o.position.set(lerp(p[j].x, j ? gap : -gap, e), lerp(p[j].y, 0, k) + Math.sin(Math.PI * k) * 0.025, lerp(p[j].z, 0, k)); o.quaternion.slerpQuaternions(r[j], to[j], Math.min(1, k)); }); }, () => { K.gap = gap; K.swing(OPEN); if (i) { K.c.visible = true; b.shake = 0.35; b.spray(V(0, 0.35, 0.3), 9, ['#f0d98c', '#c9a64e'], { up: 1.5, out: 1.4, size: 0.03 }); b.tween('spring', 0.22, (e) => K.c.scale.setScalar(Math.max(0.05, back(e)))); } });
    const c = this.cord, n = c.userData.n; if (!i) { c.visible = true; b.tween('cord', 0.3, (k) => { c.geometry.setDrawRange(0, Math.floor((n * out(k)) / 3) * 3); }); } else b.tween('cord', 0.24, (k) => { c.geometry.setDrawRange(Math.floor((n * out(k)) / 3) * 3, Infinity); }, () => (c.visible = false));
    const q = b.coils[1 - i], s0 = q.scale.x, s1 = i ? 5.5 : 0.01; b.tween('coil' + i, 0.2, (k) => q.scale.setScalar(lerp(s0, s1, k)), () => (q.visible = s1 > 1));
  }
  /** Every turn winds the vine tighter and spreads the halves a little further. */
  wind(i) {
    const b = this.b, K = this.clap; b.view = 'wind'; this.cord.visible = false; K.c.visible = true; b.tw = b.tw.filter((t) => t.key !== 'join' && t.key !== 'cord'); K.gap = 0; const a = this.turn, to = ((i + 1) * 6.283) / 3, s = 1 + 0.16 * (i + 1); b.tween('wind', 0.24, (k) => { const e = back(k); this.turn = lerp(a, to, e); K.rotation.y = this.turn; K.swing(lerp(OPEN + i * 0.07, OPEN + (i + 1) * 0.07, e)); K.c.scale.set(lerp(s - 0.16, s, e), lerp(s - 0.16, s, e), 1); K.position.y = UP + 0.1 * Math.sin(Math.PI * k); });
    b.shake = Math.max(b.shake, 0.2 + i * 0.08); b.spray(V(0, 0.2, 0.2), 5 + i * 3, ['#f0d98c', '#c9a64e'], { up: 1.3, out: 1.7, size: 0.026 });
  }
  /** It snaps shut once to show that it works. q: 0 loose, 1 snug, 2 tight */
  tie(q) {
    const b = this.b, K = this.clap; b.tw = b.tw.filter((t) => t.key !== 'wind'); K.rotation.y = 0; b.freeze = q > 1 ? 0.06 : 0; b.tween('snap', 0.07, (k) => K.swing(lerp(OPEN + 0.21, 0, k * k)), () => { b.onClack?.(); b.shake = 0.35 + q * 0.25; b.spray(V(0, 0.95, 0.25), 10 + q * 22, q ? ['#ffd873', '#fff1c0', '#f0a53c'] : ['#8d6334'], { up: 2.4 + q, out: 1.6 + q * 0.7, size: 0.036 + q * 0.006, life: 1.1 }); b.tween('snap', 0.34, (k) => { K.swing(OPEN * back(k)); K.position.y = UP + 0.3 * Math.sin(Math.PI * k); }); });
  }
  finish(n) {
    const b = this.b, two = n > 1; b.view = 'done'; this.claps.slice(0, n).forEach((o, i) => { const x = two ? (i ? 0.95 : -0.95) : 0; o.visible = true; o.gap = 0; o.swing(OPEN); o.c.visible = true; o.c.scale.setScalar(1); b.tween('clap' + i, 0.42, (k) => { o.position.set(lerp(0, x, out(k)), UP + Math.sin(Math.PI * k) * (0.7 + 0.12 * i), 0.1 * k); o.scale.setScalar((two ? 8.2 : S) * (i ? Math.max(0.05, back(k)) : 1)); o.rotation.y = (two ? 0.3 : 0) * k * (i ? -1 : 1); }, () => { b.onClack?.(); b.spray(V(x, 0.1, 0.3), 7, ['#e8c46a', '#fff1c0'], { up: 1.5, out: 1.5, size: 0.028 }); b.tween('fin' + i, 0.3, (k) => o.swing(OPEN * Math.abs(Math.cos(k * Math.PI)))); }, i * 0.16); });
  }
  hide() { this.group.visible = false; }
  /** Everything in sight once, see Bench.warm. */
  warm() { this.group.visible = true; for (const o of [this.whole, ...this.cut, this.knife, this.spoon, this.cord, ...this.claps]) o.visible = true; for (const c of this.claps) c.a.visible = c.b.visible = c.c.visible = true; this.cord.geometry.setDrawRange(0, Infinity); }
}
