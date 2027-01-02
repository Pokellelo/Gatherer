// The second piece of work at the bench: vines laid crosswise, pulled tight, herbs woven in, and the net rolled up into a trap kit.
import * as THREE from 'three';
import { heart, mix, tint } from '../world/gatherables.js';
import { greens, kitGeometry } from './trap.js';
import { digger } from '../player/blades.js';
import { lerp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 6, GAP = 0.46, W = (GAP * (N - 1)) / 2, out = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
/** One vine, loose as it is thrown down; its morph target is the same vine pulled tight, over one and under the next. */
function strand(i) {
  const along = i < N, c = (i % N) * GAP - W, S = 72, R = 7, r = 0.036, at = (u, tight) => {
    const q = tight ? c : c + 0.11 * Math.sin(u * 2.9 + i * 1.7) + 0.045 * Math.sin(u * 8 + i * 3), y = tight ? 0.075 + (Math.abs(u) < W + 0.1 ? 0.03 * Math.cos((Math.PI * (u + W)) / GAP + ((i % N) + (along ? 0 : 1)) * Math.PI) : -0.01) : 0.07 + 0.05 * Math.abs(Math.sin(u * 3.3 + i)) + (along ? 0 : 0.045); return along ? V(u, y, q) : V(q, y, u);
  };
  const tube = (tight) => {
    const P = [], n = [], ring = (k) => { const u = lerp(W + 0.2, -W - 0.2, k / S), p = at(u, tight), t = at(u - 0.01, tight).sub(at(u + 0.01, tight)).normalize(), side = V(0, 1, 0).cross(t).normalize(), up = t.clone().cross(side), thin = r * (k < 1 || k > S - 1 ? 0.5 : 1) * (1 + 0.1 * Math.sin(k * 1.3 + i)); return Array.from({ length: R }, (_, j) => { const a = (j / R) * 6.283, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return [p.clone().addScaledVector(d, thin), d]; }); };
    let a = ring(0); for (let k = 1; k <= S; k++) { const b = ring(k); for (let j = 0; j < R; j++) { const e = (j + 1) % R; for (const [p, d] of [a[j], a[e], b[j], b[j], a[e], b[e]]) { P.push(p.x, p.y, p.z); n.push(d.x, d.y, d.z); } } a = b; } return [new THREE.Float32BufferAttribute(P, 3), new THREE.Float32BufferAttribute(n, 3)];
  };
  const [p, n] = tube(false), [p1, n1] = tube(true), C = new Float32Array(p.count * 3), col = new THREE.Color(); for (let j = 0; j < p.count; j++) { col.set(mix('#6f8a34', '#c8d472', 0.5 + 0.5 * Math.sin(Math.atan2(n.getY(j), along ? n.getZ(j) : n.getX(j)) + (along ? p.getX(j) : p.getZ(j)) * 30))).toArray(C, j * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', n); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.morphAttributes.position = [p1]; g.morphAttributes.normal = [n1]; return g;
}
export class Net {
  constructor(bench) {
    this.b = bench; const g = (this.group = new THREE.Group()), add = (geo, parent = g) => bench.add(geo, bench.mat, parent); bench.scene.add(g); g.position.set(-0.1, 0, 0.15);
    this.strands = Array.from({ length: N * 2 }, (_, i) => { const o = add(strand(i)); o.userData.n = o.geometry.attributes.position.count; o.frustumCulled = false; return o; });
    const kg = tint(new THREE.TorusKnotGeometry(0.036, 0.019, 30, 6, 2, 3).rotateX(Math.PI / 2), (x, y) => mix('#8a9c3c', '#dbe08a', 0.5 + y * 12)); this.knots = new THREE.InstancedMesh(kg, bench.mat, N * N); this.knots.castShadow = true; this.knots.frustumCulled = false; g.add(this.knots);
    this.leaves = Array.from({ length: 18 }, () => add(heart(V(), 0, 1, 1.25))); this.kits = [0, 1].map(() => bench.add(kitGeometry('kaphrao'), bench.mat)); [this.kit] = this.kits;
    this.spade = bench.add(digger().clone().rotateZ(Math.PI / 2).translate(-0.65, 0, 0).scale(1.55, 1.55, 1.55), bench.mat); this.reset();
  }
  /** ids: the three herbs about to be used. */
  reset(ids = ['kaphrao', 'kaphrao', 'kaphrao']) {
    this.loose = 0; this.tied = this.up = 0; this.group.scale.setScalar(1); this.group.visible = true; this.group.position.y = 0; this.strands.forEach((o) => { o.visible = false; o.morphTargetInfluences[0] = 0; }); this.pop = new Float32Array(N * N); this.knit();
    this.leaves.forEach((o, i) => { const q = i * 2.4 + 0.4, r = W * 1.12 * Math.sqrt((i + 0.5) / 18), c = greens(ids[i % 3]); o.visible = false; if (o.userData.id !== ids[i % 3]) { o.geometry.dispose(); o.geometry = heart(V(0, 0, 0.5), 0, 1, 1.42, ...c); o.userData.id = ids[i % 3]; } o.userData.to = [Math.cos(q) * r, 0.14 + 0.012 * (i % 5), Math.sin(q) * r, q * 2.1]; });
    for (const k of this.kits) { k.visible = false; k.geometry = kitGeometry(ids[0]); k.position.set(0, 0, 0); } this.ids = ids; this.spade.visible = true; this.spade.position.set(0.55, 0.09, -1.5); this.spade.rotation.set(0.12, 0.1, 0); this.group.position.x = -0.1;
  }
  slip() { this.b.tween('slip', 0.28, (k) => (this.group.position.x = -0.1 + 0.07 * Math.sin(k * 19) * (1 - k))); }
  knit() { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(); for (let i = 0; i < N * N; i++) this.knots.setMatrixAt(i, M.compose(V((i % N) * GAP - W, 0.095, Math.floor(i / N) * GAP - W), Q.setFromAxisAngle(V(0, 1, 0), i * 1.9), S.setScalar(Math.max(0.0001, this.pop[i])))); this.knots.instanceMatrix.needsUpdate = true; }

  // --- one call per key, see recipes.js. i: how many times this step has been done so far
  lay(i) {
    const b = this.b; b.view = 'lay'; [0, 2, 4].forEach((k, j) => { const o = this.strands[(i >> 1) * N + k + (i % 2)], n = o.userData.n; o.visible = true; o.geometry.setDrawRange(0, 0); b.tween('strand' + (i * 3 + j), 0.2, (q) => { o.geometry.setDrawRange(0, Math.floor((n * out(q)) / 3) * 3); o.position.y = 0.35 * (1 - q) ** 2; }, () => { b.shake = Math.max(b.shake, 0.18); const a = i < 2 ? V(-W, 0.1, o.userData.c || 0) : V(0, 0.1, -W); b.spray(a, 3, ['#c2cf6a', '#8fa548'], { up: 1.2, out: 1, size: 0.026 }); }, j * 0.05); });
    const c = b.coils[1 - (i >> 1)], s0 = c.scale.x, s1 = i % 2 ? 0.01 : 5.5; b.tween('coil' + (i >> 1), 0.2, (k) => c.scale.setScalar(lerp(s0, s1, k)), () => (c.visible = s1 > 1));
  }
  pull(i) {
    const b = this.b, a = this.loose, z = i ? 1 : 0.55; this.loose = z; b.view = 'net'; this.strands.forEach((o) => { o.visible = true; o.geometry.setDrawRange(0, Infinity); o.position.y = 0; }); b.freeze = 0.03; b.shake = 0.4 + 0.25 * i;
    b.tween('tight', 0.24, (k) => { const e = lerp(a, z, back(k)); this.strands.forEach((o) => (o.morphTargetInfluences[0] = e)); this.group.position.y = 0.16 * Math.sin(Math.PI * k); }); b.tween('knots' + i, 0.3, (k) => { for (let j = i; j < N * N; j += 2) this.pop[j] = back(k); this.knit(); }, null, 0.04); b.spray(V(0, 0.15, 0.2), 14 + 8 * i, ['#c2cf6a', '#8fa548', '#e8d48a'], { up: 2.2, out: 2.4, size: 0.032 });
  }
  leaf(i) {
    const b = this.b, dir = [V(3, 0.9, 0.5), V(0, 1.1, 3), V(-3, 0.9, 0.3)][i]; b.view = i > 1 ? 'roll' : 'net';
    for (let j = 0; j < 6; j++) { const o = this.leaves[i * 6 + j], [x, y, z, a] = o.userData.to, s = 0.52 + 0.1 * (j % 3); o.visible = false; b.tween('leaf' + (i * 6 + j), 0.24, (k) => { o.visible = true; const e = out(k); o.position.set(lerp(dir.x, x, e), lerp(dir.y, y, e) + Math.sin(Math.PI * k) * 0.6, lerp(dir.z, z, e)); o.rotation.set((1 - k) * 2, a + (1 - k) * 3, 0); o.scale.setScalar(s * (0.4 + 0.6 * k)); }, () => { if (!j) { b.onLeaf?.(); b.shake = Math.max(b.shake, 0.16); } }, j * 0.028); }
    const h = b.herbs[i]; h && b.tween('herb' + i, 0.16, (k) => h.scale.setScalar(h.userData.s * (1 - k) + 0.001), () => (h.visible = false));
  }
  /** Rolled up and tied. q: 0 loose, 1 snug, 2 tight */
  tie(q) {
    const b = this.b; b.view = 'rolled'; this.strands.forEach((o) => { o.morphTargetInfluences[0] = 1; o.geometry.setDrawRange(0, Infinity); o.visible = true; }); b.freeze = q > 1 ? 0.06 : 0; b.shake = 0.3 + q * 0.25; const sp = this.spade.position.clone(); b.tween('spade', 0.2, (k) => { this.spade.position.set(lerp(sp.x, 0, k), lerp(sp.y, 0.9, k), lerp(sp.z, 0.3, k)); }, () => (this.spade.visible = false));
    b.tween('roll', 0.2, (k) => { this.group.scale.set(1 - 0.25 * k, 1 + 0.7 * Math.sin(Math.PI * k), Math.max(0.05, 1 - k)); this.group.position.y = 0.42 * k; }, () => { this.group.visible = false; this.kit.visible = true; b.spray(V(0, 0.6, 0.2), 10 + q * 22, q ? ['#ffd873', '#fff1c0', '#f0a53c'] : ['#8fa548'], { up: 2.4 + q, out: 1.5 + q * 0.7, size: 0.036 + q * 0.006, life: 1.1 }); b.tween('kit', 0.3, (e) => { this.kit.scale.setScalar(9 * Math.max(0.05, back(e))); this.kit.position.set(0, 0.56 + 0.3 * Math.sin(Math.PI * e), 0.1); this.kit.rotation.set(0.25, (1 - e) * -2.5, 0.05); }); });
  }
  finish(n) {
    const b = this.b, two = n > 1; b.view = 'rolls'; this.kits.slice(0, n).forEach((o, i) => { const p = o.position.clone(), s = o.scale.x, x = two ? (i ? 1.25 : -1.25) : 0; if (i) { o.visible = true; p.set(0, 0.56, 0.1); o.rotation.set(0.25, 0, 0.05); } b.tween('kit' + (i || ''), 0.42, (k) => { o.position.set(lerp(p.x, x, out(k)), 0.56 + Math.sin(Math.PI * k) * (0.7 + 0.12 * i), lerp(p.z, 0.1, k)); o.scale.setScalar(lerp(i ? 0.5 : s, two ? 7.6 : 9, back(k))); o.rotation.y = lerp(0, two ? 0.25 : 0, k); }, () => { b.onLand?.(i); b.spray(V(x, 0.1, 0.3), 7, ['#e8c46a', '#fff1c0'], { up: 1.5, out: 1.5, size: 0.028 }); }, i * 0.13); });
  }
  hide() { this.group.visible = this.spade.visible = false; for (const k of this.kits) k.visible = false; }
  /** Everything in sight once, see Bench.warm. */
  warm() { this.group.visible = this.spade.visible = true; for (const o of [...this.strands, ...this.leaves, ...this.kits]) { o.visible = true; if (o.morphTargetInfluences) { o.geometry.setDrawRange(0, Infinity); o.morphTargetInfluences[0] = 0.5; } } this.pop.fill(1); this.knit(); }
}
