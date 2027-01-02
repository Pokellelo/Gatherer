// What the hunter and the pets carry: every item in an inventory becomes one model in the basket, bottom to top.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, ITEM } from '../world/items.js';
import { tint, mix, at, shroom, vine, heart, CAPS, GLOW, itemMaterial } from '../world/gatherables.js';
import { skein, scale, shard } from '../world/spoils.js';
import { isPlate, plate } from '../craft/plate.js';
import { BASKET } from './gear.js';
import { BONES } from './skin.js';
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
  if (isPlate(id)) return plate(id); switch (id) {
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
    case 'maphrao': { const g = new THREE.SphereGeometry(0.062, 18, 14), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const Y = p.getY(j) / 0.062, k = 1 + 0.05 * Math.cos(Math.atan2(p.getZ(j), p.getX(j)) * 3) * (1 - Y * Y) - 0.12 * Math.max(0, Y); p.setXYZ(j, p.getX(j) * k, p.getY(j) * 1.16, p.getZ(j) * k); } g.computeVertexNormals(); return [tint(g, (x, y, z) => mix('#5f9a34', '#a9d160', 0.45 + y * 6 + 0.12 * Math.sin(Math.atan2(z, x) * 9))), ...[0, 1, 2, 3].map((i) => at(tint(new THREE.SphereGeometry(0.026, 8, 5, 0, 6.3, 0, 1.3), () => mix('#8a9a4a', '#c9c07a', i / 3)), Math.cos(i * 1.57) * 0.017, 0.056, Math.sin(i * 1.57) * 0.017, 1, Math.sin(i * 1.57) * 0.4, -Math.cos(i * 1.57) * 0.4)), stem(0.007, 0.035, 0.085, '#7a6a3a')]; }
    case 'mamuang': return [...[0, 1].map((i) => { const g = new THREE.SphereGeometry(0.041, 16, 12), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const Y = p.getY(j) / 0.041; p.setXYZ(j, p.getX(j) * 0.86 + 0.012 * Y * Y, p.getY(j) * 1.35, p.getZ(j) * 0.78); } g.computeVertexNormals(); return at(tint(g, (x, y, z) => mix(mix('#ffc02e', '#8fb23c', y * 7), '#f0672a', 0.55 * Math.max(0, Math.sin(x * 40 + z * 20 + i)))), i ? 0.036 : -0.034, i ? -0.012 : 0.004, i ? 0.014 : -0.01, 1, i * 0.4, i ? -0.5 : 0.35); }), leaf(0.1, 0.017, 1.2, 1.0, 0.035, '#2f6a2c', '#7fae45'), leaf(0.085, 0.015, 3.9, 1.1, 0.035, '#2f6a2c', '#7fae45')];
    case 'ueang': return [vine([V(-0.05, -0.05, 0), V(-0.02, 0.0, 0.01), V(0.02, 0.035, 0), V(0.06, 0.04, -0.01)], 0.0038, '#5c7a34', '#9ab85a', 16, 5), ...[[-0.032, -0.012, 0.014, 0.4], [-0.008, 0.022, 0.016, 1.7], [0.016, 0.018, 0.02, 2.9], [0.038, 0.044, 0.012, 4.1], [0.06, 0.03, 0.006, 5.2]].flatMap(([x, y, z, a], i) => { const m = new THREE.Matrix4().makeRotationY(a * 0.5 - 0.6).multiply(new THREE.Matrix4().makeRotationX(0.55)).setPosition(x, y, z), s = 1 - i * 0.07; return [...petals(5, 0, 0.0165 * s, 0.5, 1.15, 0, '#f6e2ff', '#a855c9'), ...petals(1, 0, 0.0125 * s, 0.8, 0.7, 0.003, '#ffd24a', '#8c2a86'), ball(0.0045, () => '#ffe48a', 0, 0.006, 0, 6, 5)].map((g) => place(g, m)); })];
    case 'nampueng': { const out = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * 0.0215, y = j * 0.0187, d = Math.hypot(x, y); if (d > 0.048) continue; const t = 0.5 + 0.5 * Math.sin(i * 5.1 + j * 3.3); out.push(at(tint(new THREE.CylinderGeometry(0.0122, 0.0122, 0.034 - d * 0.25, 6).rotateX(Math.PI / 2), (X, Y, Z) => (Math.abs(Z) > 0.0105 - d * 0.1 ? mix('#ffb52e', '#ffdb7a', t) : '#a8651c')), x, y, 0), ...[1, -1].map((s) => at(tint(new THREE.SphereGeometry(0.0078, 7, 5), () => mix('#f08a10', '#ffc83e', t)), x, y, s * (0.0155 - d * 0.12)))); } out.push(ball(0.011, () => '#ffae2a', 0.012, -0.052, 0.008), ball(0.007, () => '#ffae2a', -0.014, -0.056, 0)); return out; }
    case 'sarai': return [0, 1, 2, 3].flatMap((k) => { const a = k * 1.7, pts = Array.from({ length: 5 }, (_, i) => V(Math.cos(a) * (0.008 + i * 0.011), -0.05 + i * 0.026 - i * i * 0.0012, Math.sin(a) * (0.008 + i * 0.011))); return [vine(pts, 0.0028, '#4f8a34', '#8fc45a', 10, 4), ...many(20, (b, i) => { const t = (i / 20) * 4, q = Math.floor(t), p = pts[q].clone().lerp(pts[Math.min(4, q + 1)], t - q); return ball(0.0082, () => mix('#6fbf3a', '#d2f59a', r()), p.x + Math.cos(b) * 0.0105, p.y, p.z + Math.sin(b) * 0.0105, 7, 5); })]; });
    case 'hoi': case 'muk': { const pearl = id === 'muk', half = (s, open) => { const g = new THREE.SphereGeometry(0.056, 20, 10, 0, 6.2832, 0, 1.5708), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), k = z < 0 ? 0.62 : 1.18; p.setXYZ(j, x * (1 - 0.25 * Math.max(0, -z / 0.056)), s * p.getY(j) * 0.42, z * k); } g.computeVertexNormals(); return tint(g, (x, y, z) => { const d = Math.hypot(x, (z + 0.03) * 0.8) / 0.075; return mix(pearl ? '#8d84b8' : '#2f4f7a', pearl ? '#e9e0ff' : '#a8cbe6', 0.5 + 0.5 * Math.sin(d * 34)); }).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.034)).applyMatrix4(new THREE.Matrix4().makeRotationX(-open)).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -0.034)); }; const lip = at(tint(new THREE.CircleGeometry(0.05, 20).rotateX(-Math.PI / 2), () => (pearl ? '#fbeeff' : '#dfe9f2')), 0, 0.001, 0.004); return [half(-1, 0), half(1, pearl ? 0.95 : 0.3), lip, pearl ? ball(0.0225, (x, y) => mix('#d9c6f2', '#ffffff', y * 24 + 0.5), 0, 0.021, 0.012, 14, 10) : at(tint(new THREE.SphereGeometry(0.03, 10, 6), () => '#f0b98a'), 0, 0.002, 0.008, 1, 0, 0)]; }
    case 'yai': return skein();
    case 'klet': return scale();
    case 'kradong': return shard();
    case 'hinghoi': return [...many(9, (a, i) => at(tint(new THREE.CylinderGeometry(0.0028, 0.0028, 0.104, 5), () => '#8a6a34'), Math.cos((i / 9) * 6.283) * 0.043, 0, Math.sin((i / 9) * 6.283) * 0.043)), ...[-0.052, 0, 0.052].map((y) => at(tint(new THREE.TorusGeometry(0.044, 0.004, 5, 18).rotateX(Math.PI / 2), () => '#6e5226'), 0, y, 0)), at(tint(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 14), () => '#7d5f2c'), 0, -0.053, 0), at(tint(new THREE.ConeGeometry(0.05, 0.03, 14), () => '#7d5f2c'), 0, 0.068, 0), ...many(6, (a, i) => ball(0.0095, () => '#d2ff5e', Math.cos(a) * 0.022, (i - 2.5) * 0.0135, Math.sin(a) * 0.022, 7, 6))]; // a little cage of split bamboo
    case 'ratri': return [stem(0.0045, 0.1, -0.05, '#8fae55'), leaf(0.07, 0.022, 0.8, 1.25, -0.02, '#3d6426', '#6d9438'), leaf(0.06, 0.02, 3.6, 1.2, -0.03, '#3d6426', '#6d9438'), ball(0.011, () => '#ffe27a', 0, 0.012, 0), ...petals(6, 0, 0.034, 0.46, 1.25, 0, '#dfe8ff', '#ffffff'), ...petals(6, 1.3, 0.028, 0.46, 0.8, 0.002, '#fff8dc', '#ffffff')];
    default: return [leaf(0.08, 0.026, 2, 1.1, 0.01, '#56803a', '#8fae55'), ...many(3, (a) => { const g = new THREE.SphereGeometry(0.036, 12, 10), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const Y = p.getY(j) / 0.036, k = 1 + 0.12 * Math.cos(Math.atan2(p.getZ(j), p.getX(j)) * 5) - (Y < -0.3 ? 0.55 * (-Y - 0.3) : 0); p.setXYZ(j, p.getX(j) * k, p.getY(j) * (Y < 0 ? 1.5 : 1), p.getZ(j) * k); } g.computeVertexNormals(); return at(tint(g, (x, y) => mix('#ff8a12', '#ffd778', y * 18 + 0.5)), Math.cos(a) * 0.034, 0.005, Math.sin(a) * 0.034); })];
  }
}

/** Resting places from the base up to a heap above the rim, relative to origin. each: exact number wanted. */
export function slotsFor(shape, origin, { inset = 0.062, layers = 0.112, gap = 0.088, each = 0 } = {}) {
  const r = rng(91), out = [];
  const layer = (t, k, y) => {
    const [rx, rz] = shape.radius(t), c = shape.axis(t).sub(origin), l = []; c.y += y;
    for (const [f, off] of [[1, 0], [0.42, 0.7]]) { const X = (rx - inset) * k * f, Z = (rz - inset) * k * f, n = Math.max(1, Math.round((Math.PI * (X + Z)) / gap)); if (X < 0.03 && f < 1) continue;
      for (let i = 0; i < n; i++) { const a = ((i + off + r() * 0.35) / n) * 6.283 + t * 9, d = V(Math.sin(a), 0, Math.cos(a)); l.push({ p: V(c.x + d.x * X, c.y + (r() - 0.5) * 0.02 + (1 - f) * 0.012, c.z + d.z * Z), d: d.multiplyScalar(f), s: 0.9 + r() * 0.18, w: r() * 6.283, j: r() - 0.5 }); } }
    l.sort((a, b) => a.j - b.j); out.push(...l);
  };
  for (let t = 0.15; t < 0.99; t += layers) layer(t, 1, 0);
  layer(1, 0.84, 0.035); layer(1, 0.5, 0.08); return each ? out.slice(0, each) : out;
}
const GEO = {}, MOST = 150;
/** Places in the hunter's own basket when it holds n, and how large it is woven for that. */
function woven(n) { const k = Math.cbrt(n / 100), o = V(...BONES.back.slice(1)); for (let gap = 0.088 / k; ; gap *= 0.97) { const l = slotsFor(BASKET, o, { inset: 0.062 / k, layers: 0.112 / k, gap }); if (l.length >= n) return [l.slice(0, n), k]; } }

export class Basket {
  /** slots: fixed places, as in the panniers. Without them it is the hunter's basket, which comes in several sizes. */
  constructor(bone, slots = null) {
    this.bone = bone; [this.slots, this.k] = slots ? [slots, 1] : woven(100); this.items = []; this.falling = new Map(); this.turn = 0; this.group = new THREE.Group(); bone.add(this.group);
    const solid = itemMaterial(false), n = slots ? slots.length : MOST;
    this.mesh = Object.fromEntries(ITEMS.map(({ id }) => { const m = new THREE.InstancedMesh((GEO[id] ||= mergeGeometries(piece(id))), GLOW[id] ? itemMaterial(GLOW[id]) : solid, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return [id, m]; }));
    this.level = 0;
  }
  get size() { return this.slots.length; }
  /** Another basket for n finds; the finds themselves stay as large as they are. */
  resize(n, inv) { [this.slots, this.k] = woven(n); this.bone.scale.setScalar(this.k); this.fill(inv); }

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
      n[id] = (n[id] || 0) + 1; m.setMatrixAt(n[id] - 1, M.compose(P, Q, S.setScalar((s.s * lerp(0.5, 1, Math.min(1, k * 2))) / this.k))); top = Math.max(top, s.p.y);
    });
    for (const id in this.mesh) { const m = this.mesh[id]; m.count = n[id] || 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
    this.level = this.items.length ? top * this.k : -0.2;
  }
  update(dt) {
    if (!this.falling.size) return;
    for (const [i, k] of this.falling) { const q = k + dt / DROP; if (q >= 1) this.falling.delete(i); else this.falling.set(i, q); }
    this.layout();
  }
}
