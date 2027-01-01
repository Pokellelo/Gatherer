// What the hunter and the pets carry: every item in an inventory becomes one model in the basket, bottom to top.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, ITEM } from '../world/items.js';
import { tint, mix, at, shroom, vine, heart, CAPS, itemMaterial } from '../world/gatherables.js';
import { BASKET } from './gear.js';
import { BONES } from './hunter.js';
import { lerp, rng } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DROP = 0.38;

const ball = (r, c, x, y, z, w = 9, h = 7) => at(tint(new THREE.SphereGeometry(r, w, h), c), x, y, z);
const place = (g, m) => g.applyMatrix4(m);
/** Pointed, slightly folded leaf growing from the origin along +y. */
function leaf(L, W, a, tilt, y, c0, c1) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, x = p.getX(i) * 2; p.setXYZ(i, x * W * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.8, t * L, Math.abs(x) * W * 0.35 - t * t * L * 0.3); }
  g.computeVertexNormals(); return place(tint(g, (x, yy) => mix(c0, c1, yy / L)), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(tilt)).setPosition(0, y, 0));
}
const petals = (n, k, L, w, open, y, c0, c1) => Array.from({ length: n }, (_, j) => { let g = new THREE.SphereGeometry(L, 7, 6); g.scale(w, 1.1, 0.16); g = tint(g, (x, yy) => mix(c0, c1, yy / L * 0.5 + 0.5)); g.translate(0, L * 0.95, 0); return place(g, new THREE.Matrix4().makeRotationY((j / n) * 6.283 + k * 0.4).multiply(new THREE.Matrix4().makeRotationX(open)).setPosition(0, y, 0)); });
const stem = (r, L, y, c) => at(tint(new THREE.CylinderGeometry(r, r, L, 6), () => c), 0, y, 0);

/** One picked item, roughly 10 cm across and centred on the origin. */
export function piece(id) {
  const r = rng(id.length * 17 + id.charCodeAt(1)), many = (n, f) => Array.from({ length: n }, (_, i) => f(i * 2.4, i)).flat();
  const cap = (...a) => shroom(...a).map((g) => at(g, 0, -0.055, 0));
  switch (id) {
    case 'khon': return cap(0.088, 0.056, (d) => mix('#7d5f3c', '#d8c49c', d * 1.1), CAPS.cone);
    case 'rangok': return cap(0.078, 0.056, (d) => mix('#e8760e', '#ffc940', d ** 2), CAPS.round, '#f6dc8a', '#ffe08a');
    case 'dao': return cap(0.09, 0.05, (d) => mix('#e6ffff', '#2aa6d8', d), CAPS.cone, '#bfefff', '#7fe6ff');
    case 'lin': { const g = new THREE.SphereGeometry(0.082, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.4, 0.78); return [tint(g, (x, y, z) => { const d = Math.hypot(x, z / 0.78) / 0.082; return d > 0.87 ? '#f2dfb4' : d > 0.7 ? '#e58a2a' : mix('#5f120b', '#c23a1a', d + 0.3 * Math.sin(d * 24)); }), at(tint(new THREE.CylinderGeometry(0.079, 0.06, 0.008, 18), () => '#d9c08c'), 0, -0.004, 0)]; }
    case 'kaphrao': return [stem(0.004, 0.13, 0.0, '#6d3f5e'), ...many(11, (a, i) => leaf(0.062 + r() * 0.02, 0.019, a, 0.75 - i * 0.04, -0.04 + i * 0.0095, '#3f6a22', '#7fae45')), ...[0, 1, 2].map((k) => ball(0.009 - k * 0.0015, () => '#a06bb0', 0, 0.07 + k * 0.012, 0, 6, 5))];
    case 'takhrai': return [...many(6, (a, i) => { const x = Math.cos(a) * 0.012 * Math.sqrt(i), z = Math.sin(a) * 0.012 * Math.sqrt(i); return [at(tint(new THREE.CylinderGeometry(0.0065, 0.01, 0.2, 7), (X, y) => mix('#eee3c6', '#a9bb58', y * 5 + 0.45)), x, 0.02, z, 1, z * 3, -x * 3), at(leaf(0.16, 0.007, a, 0.22, 0.1, '#a9bb58', '#87a03c'), x, 0, z)]; }), at(tint(new THREE.TorusGeometry(0.03, 0.004, 5, 14).rotateX(Math.PI / 2), () => '#8a6a3c'), 0, 0.0, 0)];
    case 'dala': return [stem(0.006, 0.09, -0.045, '#7f9a48'), ...[0, 1, 2].flatMap((k) => petals(7, k, 0.036 - k * 0.006, 0.52, 0.95 - k * 0.36, 0, '#9c1030', k ? '#ff93a0' : '#ff5a72'))];
    case 'bua': return [stem(0.0045, 0.1, -0.05, '#7a8a4a'), ball(0.014, () => '#ffd34a', 0, 0.012, 0), ...[0, 1, 2].flatMap((k) => petals(8, k, 0.036, 0.32, 1.0 - k * 0.33, 0, '#e9ebff', '#5f72dd'))];
    case 'mao': return [...many(3, (a) => leaf(0.07, 0.02, a, 1.2, 0.03, '#3d6426', '#6d9438')), ...many(34, (a, i) => ball(0.0125, () => ['#3a0c22', '#a01f3c', '#5c1030', '#c8503c'][i % 4], Math.cos(a) * 0.036 * Math.sqrt(r()), 0.035 - (i / 34) * 0.085, Math.sin(a) * 0.036 * Math.sqrt(r()), 7, 5))];
    case 'raspberry': return [leaf(0.07, 0.024, 0.4, 1.1, 0.01, '#47702c', '#7ba04a'), ...many(5, (a, i) => { const X = i ? Math.cos(a) * 0.036 : 0, Z = i ? Math.sin(a) * 0.036 : 0, Y = i ? (r() - 0.5) * 0.03 : 0.022; return many(12, (b, j) => { const h = j / 11 - 0.5; return ball(0.0085, () => mix('#b3122a', '#f0445a', r()), X + Math.cos(b) * 0.017 * Math.sqrt(1 - h * h * 3.2), Y + h * 0.036, Z + Math.sin(b) * 0.017 * Math.sqrt(1 - h * h * 3.2), 6, 5); }); })];
    case 'pom': return many(7, (a, i) => { const g = new THREE.SphereGeometry(0.026, 14, 8), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 - 0.1 * Math.abs(Math.sin(Math.atan2(p.getZ(j), p.getX(j)) * 3)); p.setXYZ(j, p.getX(j) * k, p.getY(j) * 0.8, p.getZ(j) * k); } g.computeVertexNormals(); return at(tint(g, (x, y) => mix('#9dbb3c', '#e8eb92', y * 20 + 0.5)), i ? Math.cos(a) * 0.042 : 0, i ? (r() - 0.5) * 0.045 : 0.03, i ? Math.sin(a) * 0.042 : 0); });
    case 'thao': return [...[0, 1, 2, 3].map((k) => vine(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * 6.4 + k, q = 0.05 + 0.006 * Math.sin(a * 2 + k * 2); return V(Math.cos(a) * q, (k - 1.5) * 0.0105 + 0.004 * Math.sin(a * 3 + k), Math.sin(a) * q); }), 0.0068, '#6f8a34', '#c2cf6a', 30, 5)), at(tint(new THREE.TorusGeometry(0.021, 0.0055, 5, 12), () => '#8fa548'), 0.05, 0, 0), heart(V(0.055, 0.015, 0.01), 1.2, 0.06, 1.2), heart(V(-0.045, 0.02, 0.02), -0.6, 0.055, 1.3)];
    default: return [leaf(0.08, 0.026, 2, 1.1, 0.01, '#56803a', '#8fae55'), ...many(3, (a) => { const g = new THREE.SphereGeometry(0.036, 12, 10), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const Y = p.getY(j) / 0.036, k = 1 + 0.12 * Math.cos(Math.atan2(p.getZ(j), p.getX(j)) * 5) - (Y < -0.3 ? 0.55 * (-Y - 0.3) : 0); p.setXYZ(j, p.getX(j) * k, p.getY(j) * (Y < 0 ? 1.5 : 1), p.getZ(j) * k); } g.computeVertexNormals(); return at(tint(g, (x, y) => mix('#ff8a12', '#ffd778', y * 18 + 0.5)), Math.cos(a) * 0.034, 0.005, Math.sin(a) * 0.034); })];
  }
}

/** Resting places from the base up to a heap above the rim, relative to origin. each: exact number wanted. */
export function slotsFor(shape, origin, { inset = 0.062, layers = 0.112, each = 0 } = {}) {
  const r = rng(91), out = [];
  const layer = (t, k, y) => {
    const [rx, rz] = shape.radius(t), c = shape.axis(t).sub(origin), l = []; c.y += y;
    for (const [f, off] of [[1, 0], [0.42, 0.7]]) { const X = (rx - inset) * k * f, Z = (rz - inset) * k * f, n = Math.max(1, Math.round((Math.PI * (X + Z)) / 0.088)); if (X < 0.03 && f < 1) continue;
      for (let i = 0; i < n; i++) { const a = ((i + off + r() * 0.35) / n) * 6.283 + t * 9, d = V(Math.sin(a), 0, Math.cos(a)); l.push({ p: V(c.x + d.x * X, c.y + (r() - 0.5) * 0.02 + (1 - f) * 0.012, c.z + d.z * Z), d: d.multiplyScalar(f), s: 0.9 + r() * 0.18, w: r() * 6.283, j: r() - 0.5 }); } }
    l.sort((a, b) => a.j - b.j); out.push(...l);
  };
  for (let t = 0.15; t < 0.99; t += layers) layer(t, 1, 0);
  layer(1, 0.84, 0.035); layer(1, 0.5, 0.08); return each ? out.slice(0, each) : out;
}
const GEO = {};

export class Basket {
  constructor(bone, slots = slotsFor(BASKET, V(...BONES.back.slice(1)), { each: 100 })) {
    this.slots = slots; this.items = []; this.falling = new Map(); this.turn = 0; this.group = new THREE.Group(); bone.add(this.group);
    const solid = itemMaterial(false), glow = itemMaterial(true), n = this.slots.length;
    this.mesh = Object.fromEntries(ITEMS.map(({ id }) => { const m = new THREE.InstancedMesh((GEO[id] ||= mergeGeometries(piece(id))), id === 'dao' ? glow : solid, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return [id, m]; }));
    this.level = 0;
  }
  get size() { return this.slots.length; }

  /** Rebuild from saved counts, shuffled together; an overfull inventory keeps its proportions. */
  fill(inv) {
    const have = Object.entries(inv).filter(([id, n]) => ITEM[id] && n > 0), total = have.reduce((a, [, n]) => a + n, 0), k = Math.min(1, this.size / Math.max(1, total)), all = [];
    for (const [id, n] of have) { const m = Math.max(1, Math.round(n * k)); for (let i = 0; i < m; i++) all.push([(i + 0.5) / m, id]); }
    this.items = all.sort((a, b) => a[0] - b[0]).slice(0, this.size).map(([, id]) => id); this.falling.clear(); this.layout();
  }
  add(id) {
    let i = this.items.length; if (i >= this.size) i = this.size - 1 - (this.turn++ % 24); // full: fresh finds replace what lies on top
    this.items[i] = id; this.falling.set(i, 0); this.layout();
  }
  /** Take out whatever exceeds the inventory after something was eaten. */
  remove(id, left) {
    if (this.items.filter((k) => k === id).length <= left) return;
    this.items.splice(this.items.lastIndexOf(id), 1); this.falling.clear(); this.layout();
  }
  layout() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), S = V(), P = V(), D = V(), n = {}; let top = 0;
    this.items.forEach((id, i) => {
      const s = this.slots[i], m = this.mesh[id], k = this.falling.get(i) ?? 1, tall = id === 'takhrai';
      D.copy(s.d).multiplyScalar(tall ? 0.22 : 1.0); D.y = tall ? 1 : 0.75; D.x += s.j * 0.5; D.normalize();
      Q.setFromUnitVectors(UP, D).multiply(T.setFromAxisAngle(UP, s.w)); P.copy(s.p); if (tall) P.y += 0.05; P.y += 0.3 * (1 - k * k);
      n[id] = (n[id] || 0) + 1; m.setMatrixAt(n[id] - 1, M.compose(P, Q, S.setScalar(s.s * lerp(0.5, 1, Math.min(1, k * 2))))); top = Math.max(top, s.p.y);
    });
    for (const id in this.mesh) { const m = this.mesh[id]; m.count = n[id] || 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
    this.level = this.items.length ? top : -0.2;
  }
  update(dt) {
    if (!this.falling.size) return;
    for (const [i, k] of this.falling) { const q = k + dt / DROP; if (q >= 1) this.falling.delete(i); else this.falling.set(i, q); }
    this.layout();
  }
}
