// Gathering nodes: placement by habitat, instanced models, glints, depletion and regrowth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS } from './items.js';
import { Builder } from './flora.js';
import { T } from './atlas.js';
import { foliageMaterial, foliageDepth, V as VU } from './vegetation.js';
import { HALF, CAMP, TOWN, HOME, PLAY, LAKES } from './layout.js';
import { regionAt } from './worldgen.js';
import { sized } from '../town/garden.js';
import { treeFind, onTrees } from './hanging.js';
import { skein, scale, shard } from './spoils.js';
import { isPlate, plate } from '../craft/plate.js';
import { patch, U } from '../render/shared.js';
import { hash2, rng, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const REGROW = 240, RANGE = 120, MAX = 160;

export function tint(g, fn) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv');
  const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); q.set(k); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const at = (g, x, y, z, s = 1, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V(s, s, s)));
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + 0.6, d = i ? r * (0.55 + 0.45 * ((i * 0.37) % 1)) : 0; return f(Math.cos(a) * d, Math.sin(a) * d, i); }).flat();

/** Stem and cap of one mushroom. cap(d, y, x, z) colours the top, prof is the cap outline in radii. */
export const shroom = (h, R, cap, prof, stem = '#e8dcc2', gill = '#d8c6a0') => [
  tint(lathe([[R * 0.2, 0], [R * 0.16, h * 0.5], [R * 0.15, h * 0.92]], 10), (x, y) => mix('#9c8a68', stem, y / h + 0.3)),
  tint(lathe([[R * 0.14, h * 0.86], [R * 0.96, h * 0.9], ...prof.map(([x, y]) => [x * R, h + y * R])], 20), (x, y, z) => (y < h * 0.93 && Math.hypot(x, z) < R * 0.97 ? mix(gill, '#8d7650', 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 26)) : cap(Math.hypot(x, z) / R, y, x, z)))];
export const CAPS = { round: [[1, 0.06], [0.93, 0.27], [0.72, 0.46], [0.4, 0.58], [0, 0.62]], cone: [[1, 0.0], [0.8, 0.24], [0.5, 0.42], [0.2, 0.6], [0, 0.72]] };
/** A length of vine through the given points, darker at the joints. */
export const vine = (pts, r, c0 = '#6f8a34', c1 = '#b9c965', seg = 28, sides = 6) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, sides), (x, y, z) => mix(c0, c1, 0.5 + 0.5 * Math.sin(x * 61 + y * 47 + z * 53)));
/** Heart-shaped vine leaf hanging from p, pointing along yaw a. */
export function heart(p, a, L, tilt = 0.9, c0 = '#3f7428', c1 = '#8fbf4c') {
  const g = new THREE.PlaneGeometry(1, 1, 4, 6), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i), x = q.getX(i) * 2, w = Math.sin(Math.PI * Math.min(1, t * 0.78 + 0.2)) ** 0.9 * (t > 0.99 ? 0 : 1); q.setXYZ(i, x * w * 0.48, -t + (Math.abs(x) > 0.4 && t < 0.2 ? 0.12 : 0), 0.1 * Math.abs(x) * w - t * t * 0.18); }
  g.computeVertexNormals(); return tint(g, (x, y) => mix(c0, c1, 0.25 - y * 0.5 + (Math.abs(x) < 0.03 ? 0.5 : 0))).applyMatrix4(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-tilt)).scale(V(L, L, L)).setPosition(p));
}
/** World-lit vertex colour material for picked things; glowing ones pulse. */
export const itemMaterial = (glow) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { diffuse: 'diffuseColor.rgb *= 0.86 + 0.28 * texture2D(uNoiseTex, vWPos.xz * 3.0 + vWPos.y * 2.0).r;', final: glow ? `outgoingLight += diffuseColor.rgb * ${(+glow).toFixed(2)} * (1.5 + 0.5 * sin(uTime * 1.6 + vWPos.x * 2.0));` : 'outgoingLight += diffuseColor.rgb * 0.05;' });

/** Fireflies over a tuft: every point on its own little round, blinking in turn. */
const swarmMaterial = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { vertexPars: 'attribute float aPh; varying float vPh;', vertex: 'vPh = aPh; transformed += 0.11 * sin(uTime * vec3(1.3, 1.7, 1.1) + aPh * vec3(41.0, 73.0, 97.0));', fragPars: 'varying float vPh;', final: 'outgoingLight = diffuseColor.rgb * (0.5 + 5.0 * pow(max(0.0, sin(uTime * 2.7 + vPh * 2.0)), 4.0));' });
/** How brightly some finds shine by themselves. */
export const GLOW = { dao: 1, hinghoi: 0.9, ratri: 0.16 };

/** Returns { solid, leaf } geometries for an item. shut: a flower at the hour when it is closed. */
function model(id, shut = false) {
  const r = rng(id.length * 31 + id.charCodeAt(0)), b = new Builder(); let solid = [], leaf = false;
  const { round, cone } = CAPS;
  if (id === 'khon') solid = ring(5, 0.17, (x, z, i) => { const s = 0.75 + r() * 0.6; return shroom(0.17, 0.075, (d) => mix('#7d5f3c', '#d8c49c', d * 1.1), cone).map((g) => at(g, x, -0.01, z, s, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4)); });
  if (id === 'rangok') solid = ring(5, 0.17, (x, z, i) => { const s = 0.75 + r() * 0.6; return [...shroom(0.15, 0.078, (d) => mix('#e8760e', '#ffc940', d ** 2), round, '#f6dc8a', '#ffe08a'), tint(new THREE.SphereGeometry(0.03, 10, 8), () => '#f4efe2')].map((g) => at(g, x, 0, z, s, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3)); });
  if (id === 'dao') solid = ring(6, 0.16, (x, z, i) => { const s = 0.6 + r() * 0.7; return shroom(0.19, 0.06, (d) => mix('#e6ffff', '#2aa6d8', d), cone, '#bfefff', '#7fe6ff').map((g) => at(g, x, 0, z, s, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5)); });
  if (id === 'lin') {
    solid = [at(tint(new THREE.CylinderGeometry(0.13, 0.15, 0.95, 10, 4), (x, y, z) => mix('#3a2a1c', '#5d6b2c', (z + 0.1) * 4)), 0, 0.09, 0, 1, 0, Math.PI / 2 - 0.08)];
    for (let i = 0; i < 6; i++) { const g = new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI, 0, Math.PI / 2); g.scale(1, 0.34, 1); solid.push(at(tint(g, (x, y, z) => { const d = Math.hypot(x, z) / 0.1; return d > 0.86 ? '#f2dfb4' : d > 0.68 ? '#e58a2a' : mix('#5f120b', '#c23a1a', d + 0.3 * Math.sin(d * 24)); }), lerp(-0.34, 0.34, i / 5), 0.14 + 0.05 * (i % 2), 0.08, 0.85 + r() * 0.6, -0.1)); }
  }
  if (id === 'kaphrao') { leaf = true; for (let i = 0; i < 7; i++) { const a = i * 2.4, o = 0.05 + 0.02 * i, top = V(Math.cos(a) * o * 2, 0.38 + r() * 0.14, Math.sin(a) * o * 2); b.tube([V(Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02), top], [0.008, 0.005], { seg: 4, tile: T.PALE, tint: [0.55, 0.2, 0.4], wind: [0, 0.4] }); for (let k = 0; k < 4; k++) { const p = top.clone().multiplyScalar(0.45 + k * 0.18), q = a + k * 1.7; b.strip(p, V(Math.cos(q), 0.35, Math.sin(q)), 0.13, 0.085, T.TARO, { segs: 2, droop: 0.8, base: 0.8, tint: [0.85, 1.1, 0.7], wind: 0.5 }); } solid.push(...[0, 1, 2].map((k) => at(tint(new THREE.SphereGeometry(0.012 - k * 0.002, 6, 5), () => '#a06bb0'), top.x, top.y + 0.02 + k * 0.022, top.z))); } }
  if (id === 'takhrai') { leaf = true; for (let i = 0; i < 26; i++) { const a = i * 2.4, e = 1.9 - (i / 26) * 1.0; b.strip(V(Math.cos(a) * 0.05, 0.02, Math.sin(a) * 0.05), V(Math.cos(a) * 0.55, e, Math.sin(a) * 0.55), 0.85 + r() * 0.35, 0.03, T.BANANA, { segs: 4, droop: 1.35, base: 0.75, tint: [1.15, 1.2, 0.75], wind: 0.9 }); } solid = ring(9, 0.08, (x, z) => at(tint(new THREE.CylinderGeometry(0.009, 0.019, 0.2, 7), (X, y) => mix('#e9dcc0', '#a9bb58', y * 5 + 0.5)), x, 0.09, z, 1, z * 2, -x * 2)); }
  if (id === 'dala') {
    leaf = true; for (let i = 0; i < 6; i++) { const a = i * 2.4; b.strip(V(Math.cos(a) * 0.1, 0.0, Math.sin(a) * 0.1), V(Math.cos(a) * 0.5, 1.6, Math.sin(a) * 0.5), 1.15 + r() * 0.35, 0.24, T.BANANA, { segs: 5, droop: 1.2, base: 0.6, tint: [0.8, 1, 0.7], wind: 0.8 }); }
    solid = ring(3, 0.24, (x, z, i) => { const H = 0.55 + i * 0.1, out = [at(tint(new THREE.CylinderGeometry(0.012, 0.016, H, 7), () => '#7f9a48'), x, H / 2, z)]; for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) { let g = new THREE.SphereGeometry(0.05, 7, 6); g.scale(0.52, 1.25 - k * 0.2, 0.2); g = tint(g, (X, y) => mix('#9c1030', k === 0 ? '#ff5a72' : '#ff93a0', y * 9 + 0.5)); const a = j * 0.898 + k * 0.45; g.applyMatrix4(new THREE.Matrix4().makeRotationX(0.45 + k * 0.5).setPosition(0, 0.045, 0.02 + k * 0.016)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(a).setPosition(x, H + 0.05 - k * 0.03, z)); out.push(g); } return out; });
  }
  if (id === 'bua') { // origin sits at the water surface
    solid = ring(4, 0.5, (x, z, i) => { const g = new THREE.CircleGeometry(0.2 + r() * 0.07, 20, 0.15, 5.98); g.rotateX(-Math.PI / 2); return at(tint(g, (X, y, Z) => mix('#3f7a35', '#7ba04a', Math.hypot(X, Z) * 4)), x * 1.15, 0.012 + i * 0.004, z * 1.15); });
    for (const [x, z, H] of [[0, 0, 0.26], [0.27, -0.2, 0.18]]) { solid.push(at(tint(new THREE.CylinderGeometry(0.009, 0.009, H + 0.6, 6), () => '#7a8a4a'), x, H / 2 - 0.3, z), at(tint(new THREE.SphereGeometry(0.028, 10, 8), () => '#ffd34a'), x, H + 0.03, z)); for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) { let g = new THREE.SphereGeometry(0.062, 7, 6); g.scale(0.34, 1.15, 0.13); g = tint(g, (X, y) => mix('#e9ebff', '#5f72dd', y * 8 + 0.5)); g.translate(0, 0.055, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationX(shut ? 0.13 + k * 0.07 : 0.25 + k * 0.42)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(j * 0.785 + k * 0.39).setPosition(x, H, z)); solid.push(g); } }
  }
  const bush = (tile, tn, R = 0.55, H = 0.75) => { leaf = true; for (let i = 0; i < 30; i++) { const a = i * 2.4, y = lerp(0.25, H + 0.35, (i * 0.618) % 1), k = R * Math.sqrt(1 - ((y - 0.6) / 0.85) ** 2) * (0.5 + 0.5 * r()), s = 0.24 + r() * 0.1, q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 2, r() * 6, (r() - 0.5) * 1.5)), v = lerp(0.6, 1.1, y); b.card(V(Math.cos(a) * k, y, Math.sin(a) * k), V(s, 0, 0).applyQuaternion(q), V(0, s, 0).applyQuaternion(q), tile, { center: V(0, 0.25, 0), tint: tn.map((c) => c * v), wind: 0.6, puff: 0.85 }); } for (let i = 0; i < 5; i++) { const a = i * 1.3; b.tube([V(0, -0.1, 0), V(Math.cos(a) * 0.18, 0.67 * H, Math.sin(a) * 0.18), V(Math.cos(a) * 0.4, 1.27 * H, Math.sin(a) * 0.4)], [0.022, 0.014, 0.006], { seg: 4, wind: [0, 0.6] }); } };
  const sphere = (n, fn) => { for (let i = 0; i < n; i++) { const a = i * 2.4, y = lerp(0.42, 1.08, (i * 0.618) % 1), k = 0.66 * Math.sqrt(1 - ((y - 0.6) / 0.9) ** 2); fn(Math.cos(a) * k, y, Math.sin(a) * k, i); } };
  if (id === 'hinghoi') {
    leaf = true; for (let i = 0; i < 15; i++) { const a = i * 2.4, e = 2.4 - (i / 15) * 1.1; b.strip(V(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06), V(Math.cos(a) * 0.5, e, Math.sin(a) * 0.5), 0.6 + r() * 0.5, 0.036, T.BANANA, { segs: 4, droop: 1.1, base: 0.7, tint: [0.7, 0.95, 0.6], wind: 0.9 }); }
    solid = Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, d = 0.1 + r() * 0.42, g = at(tint(new THREE.IcosahedronGeometry(0.0125, 1), () => '#d2ff5e'), Math.cos(a) * d, 0.55 + r() * 0.75, Math.sin(a) * d); g.setAttribute('aPh', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill((i * 0.618) % 1), 1)); return g; });
  }
  if (id === 'ratri') { // closed buds by day, wide white stars by night
    bush(T.LEAF_A, [0.6, 0.82, 0.62], 0.4, 0.36); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, y = 0.5 + 0.34 * ((i * 0.618) % 1), q = 0.34 - 0.16 * ((i * 0.618) % 1), m = new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).multiply(new THREE.Matrix4().makeRotationX(0.75)).setPosition(Math.cos(a) * q, y, Math.sin(a) * q), P = [];
      P.push(tint(new THREE.CylinderGeometry(0.015, 0.006, 0.1, 7).translate(0, 0.05, 0), (X, Y) => mix('#8fae55', '#dfe8d8', Y * 10))); for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) { let g = new THREE.SphereGeometry(0.07 - k * 0.012, 8, 6); g.scale(0.44, 1.1, 0.13); g = tint(g, (X, Y) => mix(k ? '#fffbe8' : '#dfe8ff', '#ffffff', Y * 8 + 0.4)); g.translate(0, 0.066, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationX(shut ? 0.07 + k * 0.03 : 1.2 - k * 0.42)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(j * 1.047 + k * 0.52).setPosition(0, 0.1, 0)); P.push(g); }
      if (!shut) for (let j = 0; j < 7; j++) P.push(at(tint(new THREE.SphereGeometry(0.0075, 6, 5), () => '#ffe27a'), Math.cos(j * 0.9) * 0.016, 0.145 + 0.01 * (j % 2), Math.sin(j * 0.9) * 0.016)); solid.push(...P.map((g) => g.applyMatrix4(m))); }
  }
  if (id === 'mao') { bush(T.LEAF_A, [0.7, 0.9, 0.62]); sphere(13, (x, y, z) => { for (let j = 0; j < 9; j++) solid.push(at(tint(new THREE.SphereGeometry(0.0155, 7, 6), () => mix(['#3a0c22', '#a01f3c', '#5c1030', '#c8503c'][j % 4], '#000', 0)), x + (r() - 0.5) * 0.035, y - j * 0.017, z + (r() - 0.5) * 0.035)); }); }
  if (id === 'raspberry') { bush(T.LEAF_B, [0.85, 1, 0.75]); sphere(20, (x, y, z) => { for (let j = 0; j < 8; j++) { const a = j * 2.4, h = (j / 8 - 0.5) * 0.045; solid.push(at(tint(new THREE.IcosahedronGeometry(0.0145, 1), () => mix('#b3122a', '#f0445a', r())), x + Math.cos(a) * 0.018 * Math.cos(h * 24), y + h, z + Math.sin(a) * 0.018 * Math.cos(h * 24))); } }); }
  if (id === 'pom') { bush(T.LEAF_C, [0.85, 1, 0.7]); sphere(24, (x, y, z) => { const g = new THREE.SphereGeometry(0.03, 14, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - 0.1 * Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.8, p.getZ(i) * k); } g.computeVertexNormals(); solid.push(at(tint(g, (X, Y) => mix('#9dbb3c', '#e8eb92', Y * 20 + 0.5)), x, y, z)); }); }
  if (id === 'thong') { bush(T.SHRUB, [0.9, 1, 0.66], 0.48, 0.62); sphere(13, (x, y, z) => { const g = new THREE.SphereGeometry(0.046, 12, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i) / 0.046, k = 1 + 0.12 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 5) - (Y < -0.3 ? 0.55 * (-Y - 0.3) : 0); p.setXYZ(i, p.getX(i) * k, p.getY(i) * (Y < 0 ? 1.5 : 1), p.getZ(i) * k); } g.computeVertexNormals(); solid.push(at(tint(g, (X, Y) => mix('#ff8a12', '#ffd778', Y * 14 + 0.5)), x * 1.05, y * 0.9, z * 1.05)); }); }
  if (id === 'thao') { // the dead stump stays when the vine has been pulled off
    leaf = true; const ax = (y) => [0.05 * y + 0.03 * Math.sin(y * 4), 0.03 * Math.sin(y * 5 + 1)], R = (y) => 0.115 - 0.04 * y;
    b.tube([-0.12, 0.25, 0.6, 1.02].map((y) => V(ax(y)[0], y, ax(y)[1])), [0.13, 0.1, 0.085, 0.06], { seg: 8, tile: T.BARK, tint: [1.9, 1.6, 1.3], flare: 0.35 });
    b.tube([V(0.05, 0.62, 0), V(0.16, 0.78, 0.08), V(0.24, 0.98, 0.1)], [0.04, 0.03, 0.016], { seg: 5, tile: T.BARK, tint: [1.9, 1.6, 1.3] });
    for (let i = 0; i < 7; i++) { const a = i * 2.4; b.strip(V(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1), V(Math.cos(a), 0.9, Math.sin(a)), 0.3 + r() * 0.15, 0.09, T.TARO, { segs: 3, droop: 1, base: 0.6, tint: [0.75, 1, 0.6], wind: 0.4 }); }
    for (const [off, turns, top] of [[0, 2.6, 1.0], [2.3, 2.1, 0.86], [4.2, 1.6, 0.6]]) {
      const P = Array.from({ length: 26 }, (_, i) => { const k = i / 25, y = 0.02 + k * top, a = off + k * turns * 6.283, q = R(y) + 0.014 + 0.014 * Math.sin(k * 19 + off); return V(ax(y)[0] + Math.cos(a) * q, y, ax(y)[1] + Math.sin(a) * q); });
      solid.push(vine(P, 0.0165 - off * 0.0012, '#6f8a34', '#c2cf6a', 90, 6)); for (let i = 3; i < 25; i += 3) { const p = P[i], a = off + (i / 25) * turns * 6.283; solid.push(heart(p, Math.PI / 2 - a, 0.13 + r() * 0.06, 0.7 + r() * 0.5)); }
    }
    for (const [a, y, w] of [[0.5, 0.9, 0.3], [2.4, 0.8, 0.26], [4.4, 0.66, 0.24], [5.5, 0.96, 0.2]]) { // loose loops, easy to grab
      const d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), at0 = (o, h, k) => V(ax(y)[0], h, ax(y)[1]).addScaledVector(d, o).addScaledVector(s, k);
      const P = [at0(0.07, y, 0.04), at0(0.07 + w * 0.5, y - 0.03, 0.05), at0(0.07 + w * 0.8, y - 0.24, 0.02), at0(0.07 + w * 0.45, y - 0.42, -0.03), at0(0.07, y - 0.3, -0.05)]; solid.push(vine(P, 0.012, '#7c9638', '#c8d472', 26, 5)); for (const i of [1, 2, 3]) solid.push(heart(P[i], Math.PI / 2 - a + i, 0.14, 0.5));
    }
  }
  if (id === 'yai') solid = skein(); if (id === 'klet') solid = scale(); if (id === 'kradong') solid = shard();
  if (id === 'khao') { // wild rice in the shallows, origin at the surface
    leaf = true; for (let i = 0; i < 26; i++) { const a = i * 2.4, e = 2.6 - (i / 26) * 1.3, q = 0.05 + 0.15 * Math.sqrt(i / 26); b.strip(V(Math.cos(a) * q, -0.55, Math.sin(a) * q), V(Math.cos(a) * 0.3, e, Math.sin(a) * 0.3), 1.2 + r() * 0.35, 0.05, T.BANANA, { segs: 5, droop: 0.95, base: 0.8, tint: [1.25, 1.3, 0.5], wind: 0.8 }); }
    for (let i = 0; i < 11; i++) { const a = i * 2.4 + 0.5, q = 0.17 * Math.sqrt(i / 11), d = V(Math.cos(a), 0, Math.sin(a)), H = 0.66 + 0.2 * r(), c = new THREE.QuadraticBezierCurve3(V(d.x * q, H - 0.14, d.z * q), V(d.x * (q + 0.07), H + 0.12, d.z * (q + 0.07)), V(d.x * (q + 0.25), H - 0.1 - 0.08 * r(), d.z * (q + 0.25))); solid.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(d.x * q * 0.7, -0.5, d.z * q * 0.7), c.getPoint(0), c.getPoint(0.5), c.getPoint(1)]), 9, 0.0045, 4), (x, y) => mix('#8fa548', '#dcc06a', y * 1.4)));
      for (let j = 0; j < 12; j++) { const t = 0.3 + (j / 11) * 0.7, p = c.getPoint(t), s = j % 2 ? 1 : -1; solid.push(tint(new THREE.SphereGeometry(0.0165, 5, 4).scale(0.75, 1.6, 0.75).translate(p.x - s * d.z * 0.013, p.y - 0.006, p.z + s * d.x * 0.013), () => mix('#d09a30', '#f2d684', r()))); } }
  }
  if (isPlate(id) && !solid.length) solid = plate(id);
  if (!solid.length) { const t = treeFind(id); return { solid: mergeGeometries(t.solid), leaf: t.leaf ? t.leaf.build() : null }; }
  return { solid: mergeGeometries(solid), leaf: leaf ? b.build() : null };
}

export class Gatherables {
  constructor(world) {
    this.world = world; this.group = new THREE.Group(); this.nodes = []; this.cells = new Map(); this.last = V(1e9); this.dirty = true; this.growing = [];
    const solidM = itemMaterial(false), leafM = foliageMaterial(world.veg.atlas, [0, 0, RANGE - 22, RANGE - 4]), leafD = foliageDepth(world.veg.atlas);
    this.kinds = ITEMS.map((it) => {
      const g = model(it.id), m = new THREE.InstancedMesh(g.solid, it.id === 'hinghoi' ? swarmMaterial() : GLOW[it.id] ? itemMaterial(GLOW[it.id]) : solidM, MAX); m.castShadow = m.receiveShadow = it.id !== 'hinghoi'; if (it.when && it.id !== 'hinghoi') g.shut = model(it.id, true).solid; m.frustumCulled = false; m.count = 0; this.group.add(m);
      let l = null; if (g.leaf) { l = new THREE.InstancedMesh(g.leaf, leafM, MAX); l.customDepthMaterial = leafD; l.castShadow = l.receiveShadow = true; l.frustumCulled = false; l.count = 0; this.group.add(l); }
      return { it, geo: g, solid: m, leaf: l };
    });
    this.silk = ITEMS.findIndex((i) => i.id === 'yai'); this.stamp = 0; this.night = false; this.place(); this.glints(); // silk: kind drawn by world/webs.js, which looks at stamp to see whether anything has changed
  }
  /** Can it be picked at this hour? Flowers of the other half of the day are shut. */
  open(n) { const w = ITEMS[n.k].when; return !w || (w === 'night') === this.night; }
  /** Fireflies are simply gone by day. */
  there(n) { return n.left > 0 && (this.night || ITEMS[n.k].id !== 'hinghoi'); }
  setNight(on) { if (on === this.night) return; this.night = on; this.dirty = true; for (const k of this.kinds) if (k.geo.shut) k.solid.geometry = (k.it.when === 'night') === on ? k.geo.solid : k.geo.shut; }
  /** Time that went by unseen. */
  lapse(s) { for (const n of this.growing) n.t -= s; this.dirty = true; }

  place() {
    const { data, landmarks } = this.world, idx = Object.fromEntries(ITEMS.map((t, i) => [t.id, i]));
    const add = (this.add = (k, x, z, y, more) => { const it = ITEMS[k], r = hash2(x * 10, z * 10, 77), n = { id: this.nodes.length, k, x, z, y, yaw: r * 6.28, s: 0.9 + hash2(x * 10, z * 10, 78) * 0.3, left: 0, max: it.n[0] + Math.floor(hash2(x * 10, z * 10, 79) * (it.n[1] - it.n[0] + 1)), t: 0, ...more }; n.left = n.max; this.nodes.push(n); const c = Math.floor(x / 32) + Math.floor(z / 32) * 1000; if (!this.cells.has(c)) this.cells.set(c, []); this.cells.get(c).push(n); return n; });
    const pick = (r, table) => { let t = 0; for (const [, w] of table) t += w; r *= t; for (const [id, w] of table) { if ((r -= w) <= 0) return idx[id]; } return idx[table[0][0]]; };
    const TBL = {
      town: [['kaphrao', 4], ['takhrai', 3], ['mao', 4], ['thao', 5]], camp: [['kaphrao', 5], ['khon', 3], ['raspberry', 4], ['thao', 4]], doi: [['raspberry', 5], ['thao', 1.5], ['rangok', 3], ['kaphrao', 2], ['khon', 1], ['thong', 0.45]], cloud: [['dao', 2.2], ['thao', 2], ['rangok', 4], ['raspberry', 2], ['lin', 2]], tarn: [['raspberry', 3], ['thao', 1.5], ['rangok', 2], ['dao', 0.7], ['kaphrao', 2]],
      valley: [['khon', 4], ['thao', 4], ['takhrai', 5], ['mao', 4], ['kaphrao', 3], ['thong', 0.5]], lake: [['mao', 4], ['thao', 4], ['takhrai', 3], ['kaphrao', 2], ['khon', 2]], jungle: [['lin', 4], ['thao', 5], ['dala', 5], ['pom', 3], ['rangok', 1.5], ['dao', 0.4], ['thong', 0.4]], darklake: [['lin', 3], ['thao', 3.5], ['dala', 5], ['pom', 2]],
      ravine: [['dao', 6], ['thao', 2.5], ['lin', 3], ['dala', 2]], bay: [['pom', 5], ['thao', 3.5], ['rangok', 2], ['takhrai', 2], ['thong', 0.8], ['mao', 1]], west: [['raspberry', 4], ['thao', 2.5], ['rangok', 3], ['mao', 2], ['thong', 0.6]],
    };
    const S = 27, N = Math.floor(PLAY / S);
    const free = (x, z) => { const p = { x, y: data.height(x, z) + 0.2, z }; this.world.veg.collide(p, 0.75); landmarks.collide(p, 0.9); return Math.hypot(p.x - x, p.z - z) < 0.01; };
    for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) {
      for (let a = 0; a < 2; a++) {
        const x = (i + 0.1 + 0.8 * hash2(i, j, 50 + a * 9)) * S, z = (j + 0.1 + 0.8 * hash2(i, j, 51 + a * 9)) * S, h = data.height(x, z), up = h - data.waterLevel(x, z);
        if (up < 0.7 || data.slope(x, z) > 0.62 || landmarks.walkHeight(x, z) !== null || data.bio(x, z, 3) > 0.45) continue;
        const near = data.bio(x, z, 3) > 0.02; if (hash2(i, j, 52 + a * 9) > (near ? 0.72 : a ? 0.08 : 0.34)) continue;
        if (data.bio(x, z, 2) > 0.5 && up < 2) continue;
        if (Math.hypot(x - CAMP.x, z - CAMP.z) < 13 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r || Math.hypot(x - HOME.x, z - HOME.z) < HOME.r || !free(x, z)) continue;
        add(pick(hash2(i, j, 53 + a * 9), TBL[regionAt(x, z)] || TBL.town), x, z, h); break;
      }
    }
    onTrees(this.world, (id, x, z, y, more) => add(idx[id], x, z, y, { hang: true, ...more }));
    this.world.depths?.finds((id, x, z, y) => add(idx[id], x, z, y, { deep: true }));
    // Something for whoever makes it to the top of a tower.
    data.gen.karsts.forEach((t, i) => { const c = t.climb; if (!c?.top) return; for (let j = 0; j < (t.nest ? 1 : 3); j++) { const a = hash2(i, j, 91) * 6.283, d = (t.nest ? 5.5 : 2.6) + hash2(i, j, 92) * 2, x = c.top[0] + Math.sin(a) * d, z = c.top[2] + Math.cos(a) * d; if (data.slope(x, z) < 0.5 && free(x, z)) add(idx[j ? ['rangok', 'raspberry', 'dao', 'thong'][Math.floor(hash2(i, j, 93) * 4)] : hash2(i, j, 94) < 0.5 ? 'thong' : 'dao'], x, z, data.height(x, z)); } });
    // A few guaranteed finds right by the camp so the first minutes teach the loop.
    for (const [id, x, z] of [['khon', 5.5, 10.5], ['kaphrao', -5, 9.5], ['raspberry', 11, 11], ['rangok', -13, 6.5], ['khon', 1, 15.5], ['thao', 12.5, 6.5], ['thao', -8, 13]]) { const X = CAMP.x + x, Z = CAMP.z + z; if (free(X, Z)) add(idx[id], X, Z, data.height(X, Z)); }
    // Bait makings within sight of the village gate.
    for (let i = 0, n = 0; i < 60 && n < 8; i++) { const a = hash2(i, 3, 71) * 6.283, d = TOWN.r + 5 + hash2(i, 4, 72) * 14, X = TOWN.x + Math.cos(a) * d, Z = TOWN.z + Math.sin(a) * d, h = data.height(X, Z); if (h - data.waterLevel(X, Z) < 0.7 || data.slope(X, Z) > 0.5 || data.bio(X, Z, 3) > 0.1 || !free(X, Z) || this.nodes.some((q) => Math.hypot(q.x - X, q.z - Z) < 5)) continue; add(idx[['thao', 'mao'][n++ % 2]], X, Z, h); }
    // Lotus in the shallows of the still lakes.
    for (const L of LAKES) for (let i = 0; i < (L.id === 'crystal' ? 90 : 34); i++) {
      const a = hash2(i, L.x, 61) * 6.283; let d = 1.5;
      for (; d > 0.3; d -= 0.006) { const x = L.x + Math.cos(a) * L.rx * d, z = L.z + Math.sin(a) * L.rz * d, q = L.level - data.height(x, z); if (q > 0.34) { if (q < 0.85 && data.bio(x, z, 3) < 0.05) add(idx.bua, x, z, L.level); break; } }
    }
    // Wild rice stands in a belt round the same lakes, nearer to the bank, and in any shallow water near home and the village.
    const paddy = (x, z, top) => { const q = top - data.height(x, z); if (q < 0.1 || q > 0.36 || data.slope(x, z) > 0.3 || data.bio(x, z, 3) > 0.05 || landmarks.walkHeight(x, z) !== null || !free(x, z)) return false; let full = false; this.near(x, z, 2.4, () => { full = true; }); if (!full) add(idx.khao, x, z, top); return !full; };
    for (const L of LAKES) for (let i = 0; i < (L.id === 'crystal' ? 30 : 12); i++) { const a0 = hash2(i, L.z, 111) * 6.283; for (let j = 0; j < 3; j++) { const a = a0 + (j - 1) * (4.5 / L.rx); for (let d = 1.5; d > 0.3; d -= 0.004) { const x = L.x + Math.cos(a) * L.rx * d, z = L.z + Math.sin(a) * L.rz * d, q = L.level - data.height(x, z); if (q > 0.14 + 0.12 * hash2(i, j, 112)) { if (q < 0.36) paddy(x, z, L.level); break; } } } }
    for (const o of [HOME, TOWN]) for (let i = 0, n = 0; i < 900 && n < 9; i++) { const a = hash2(i, o.x, 113) * 6.283, d = o.r + 3 + hash2(i, o.z, 114) * 75, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (paddy(x, z, data.waterLevel(x, z))) n++; }
    // What only shows itself after dark: fireflies over damp ground and by the water, moonflowers in clearings.
    const after = (id, x, z, lo, hi) => { const h = data.height(x, z), up = h - data.waterLevel(x, z); if (up < lo || up > hi || data.slope(x, z) > 0.5 || data.bio(x, z, 3) > 0.3 || landmarks.walkHeight(x, z) !== null || Math.hypot(x - CAMP.x, z - CAMP.z) < 13 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r || Math.hypot(x - HOME.x, z - HOME.z) < HOME.r || !free(x, z)) return false; add(idx[id], x, z, h); return true; };
    for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) { const x = (i + 0.1 + 0.8 * hash2(i, j, 81)) * S, z = (j + 0.1 + 0.8 * hash2(i, j, 82)) * S, q = hash2(i, j, 83); if (q < 0.34 && data.height(x, z) - data.waterLevel(x, z) < 4) after('hinghoi', x, z, 0.3, 4); else if (q < 0.016 && data.bio(x, z, 0) > 0.45) after('hinghoi', x, z, 1, 1e3); else if (q > 0.968 && data.bio(x, z, 0) < 0.8 && data.height(x, z) < 190) after('ratri', x, z, 1, 1e3); }
    // Webs of the golden orb spider, in the woods and a few at their edge near the village.
    const web = (x, z, wood) => { const h = data.height(x, z); if (h - data.waterLevel(x, z) < 0.7 || data.slope(x, z) > 0.42 || data.bio(x, z, 0) < wood || data.bio(x, z, 3) > 0.1 || landmarks.walkHeight(x, z) !== null || Math.hypot(x - CAMP.x, z - CAMP.z) < 13 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 2 || Math.hypot(x - HOME.x, z - HOME.z) < HOME.r + 2 || data.nearNest(x, z, 7)) return false; for (const s of [0, 0.7, -0.7]) { const a = hash2(x * 10, z * 10, 77) * 6.28; if (!free(x + Math.cos(a) * s, z - Math.sin(a) * s)) return false; } let close = false; this.near(x, z, 3, () => (close = true)); if (close) return false; add(idx.yai, x, z, h); return true; };
    for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) if (hash2(i, j, 101) < 0.13) web((i + 0.1 + 0.8 * hash2(i, j, 102)) * S, (j + 0.1 + 0.8 * hash2(i, j, 103)) * S, 0.35);
    for (let i = 0, n = 0; i < 300 && n < 4; i++) { const a = hash2(i, 7, 104) * 6.283, d = 42 + hash2(i, 8, 105) * 60; if (web(HOME.x + Math.cos(a) * d, HOME.z + Math.sin(a) * d, i < 120 ? 0.15 : -1)) n++; }
    for (const [o, n0] of [[HOME, 5], [TOWN, 4]]) for (let i = 0, n = 0; i < 160 && n < n0; i++) { const a = hash2(i, o.x, 84) * 6.283, d = o.r + 4 + hash2(i, o.z, 85) * 34; if (after(n === 1 ? 'ratri' : 'hinghoi', o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, 0.3, n === 1 ? 60 : 3.2)) n++; }
  }

  glints() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.gA = new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4); this.gC = new THREE.InstancedBufferAttribute(new Float32Array(64 * 3), 3); g.setAttribute('aP', this.gA); g.setAttribute('aC', this.gC); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aP; attribute vec3 aC; uniform float uTime; varying vec2 q; varying vec3 c; varying float a; void main(){ q = position.xy; float ph = fract(uTime * 0.42 + aP.w); a = pow(max(0.0, sin(ph * 3.14159)), 6.0); c = aC; vec4 v = viewMatrix * vec4(aP.xyz, 1.0); a *= smoothstep(34.0, 14.0, -v.z); float an = ph * 1.5; mat2 R = mat2(cos(an), sin(an), -sin(an), cos(an)); v.xy += R * position.xy * (0.16 + 0.006 * -v.z) * (0.6 + 0.5 * a); v.z += 0.25; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 q; varying vec3 c; varying float a; void main(){ vec2 p = abs(q); float s = max(0.0, 1.0 - p.x * 9.0 * (0.25 + p.y * 2.0)) * (1.0 - p.y) + max(0.0, 1.0 - p.y * 9.0 * (0.25 + p.x * 2.0)) * (1.0 - p.x) + 0.5 * exp(-dot(q, q) * 22.0); gl_FragColor = vec4((c * 1.1 + 0.9) * s * a * 2.0, 1.0); }' });
    this.glint = new THREE.Mesh(g, m); this.glint.frustumCulled = false; this.glint.renderOrder = 72; this.group.add(this.glint);
  }

  remove(n) { const c = this.cells.get(Math.floor(n.x / 32) + Math.floor(n.z / 32) * 1000); c.splice(c.indexOf(n), 1); this.nodes.splice(this.nodes.indexOf(n), 1); this.dirty = true; }
  near(x, z, R, fn) {
    for (let j = Math.floor((z - R) / 32); j <= Math.floor((z + R) / 32); j++) for (let i = Math.floor((x - R) / 32); i <= Math.floor((x + R) / 32); i++) for (const n of this.cells.get(i + j * 1000) || []) { const d = Math.hypot(n.x - x, n.z - z); if (d < R) fn(n, d); }
  }

  /** Best node to interact with from a position and facing. */
  target(p, yaw) {
    let best = null, bs = 1e9;
    this.near(p.x, p.z, 2.1, (n, d) => { if (!this.there(n) || n.hang || n.deep || Math.abs(n.y - p.y) > 1.5) return; const a = Math.cos(Math.atan2(n.x - p.x, n.z - p.z) - yaw), s = d - a * 0.5; if ((a > -0.25 || d < 1) && s < bs) { bs = s; best = n; } });
    return best;
  }
  /** Nearest find on the bed below a swimmer whose middle is at s. */
  below(s, yaw) { let best = null, bs = 1e9; this.near(s.x, s.z, 2.9, (n, d) => { if (!n.left || !n.deep) return; const dy = n.y + 0.15 - s.y, a = Math.cos(Math.atan2(n.x - s.x, n.z - s.z) - yaw), ok = Math.hypot(d, dy) < 1.65; if (dy > 1.4 || dy < -14) return; const q = (ok ? 0 : 20) + Math.abs(dy) + d - a * 0.3; if (q < bs) { bs = q; best = { n, ok }; } }); return best; }
  /** Nearest find on a tree. s: shoulder position, span: how far the hand gets from it. Returns { n, ok } with ok false when it hangs out of reach. */
  above(s, span, yaw) {
    let best = null, bs = 1e9; this.near(s.x, s.z, 2.6, (n, d) => { if (!n.left || !n.hang) return; const dy = n.y - s.y, a = Math.cos(Math.atan2(n.x - s.x, n.z - s.z) - yaw); if (dy < -1.3 || dy > 16) return; const ok = span.flat ? dy < span.up && d < span.flat : Math.hypot(d, dy) < span.all; const q = (ok ? 0 : 20) + Math.max(0, dy) + d - a * 0.3; if (q < bs) { bs = q; best = { n, ok }; } }); return best;
  }
  take(n) { n.left--; this.stamp++; if (!n.left && n.plot) this.garden.picked(n); else if (!n.left) { n.t = REGROW; this.dirty = true; this.growing.push(n); } }

  update(dt, focus) {
    if (this.growing.length) this.growing = this.growing.filter((n) => { n.t -= dt; if (n.t > 0 || Math.hypot(n.x - focus.x, n.z - focus.z) < 25) return true; n.left = n.max; n.t = 0; this.dirty = true; return false; });
    if (!this.dirty && this.last.distanceToSquared(focus) < 25) return;
    this.dirty = false; this.stamp++; this.last.copy(focus);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(), Y = V(0, 1, 0), c = this.kinds.map(() => [0, 0]), gl = [];
    this.near(focus.x, focus.z, RANGE, (n, d) => {
      const k = this.kinds[n.k]; if (!this.night && k.it.id === 'hinghoi') return; if (n.k === this.silk) { if (n.left && d < 40) gl.push([d, n.x, n.y + 1.3, n.z, n.id, k.it.color]); return; } const t = n.tree; if (t) M.compose(P.set(t[0], t[1], t[2]), Q.setFromAxisAngle(Y, t[4]), S.setScalar(t[3])); else M.compose(P.set(n.x, n.y, n.z), Q.setFromAxisAngle(Y, n.yaw), S.setScalar(n.plot ? n.s * sized(n.grow) : n.s));
      if ((n.left || (n.plot && k.it.kind !== 'Berry')) && c[n.k][0] < MAX) k.solid.setMatrixAt(c[n.k][0]++, M);
      if (k.leaf && c[n.k][1] < MAX) k.leaf.setMatrixAt(c[n.k][1]++, M);
      if (n.left && d < 40 && this.open(n)) gl.push([d, n.x, n.y + ITEMS[n.k].h + 0.22, n.z, n.id, ITEMS[n.k].color]);
    });
    for (const o of this.big || []) { const d = Math.hypot(o.pos.x - focus.x, o.pos.z - focus.z); if (!o.held && d < 40) gl.push([d, o.pos.x, o.pos.y + 0.72, o.pos.z, o.n, o.def.color]); }
    this.kinds.forEach((k, i) => { k.solid.count = c[i][0]; k.solid.visible = c[i][0] > 0; k.solid.instanceMatrix.needsUpdate = true; if (k.leaf) { k.leaf.count = c[i][1]; k.leaf.visible = c[i][1] > 0; k.leaf.instanceMatrix.needsUpdate = true; } });
    gl.sort((a, b) => a[0] - b[0]); const col = new THREE.Color(); gl.length = Math.min(64, gl.length);
    gl.forEach(([, x, y, z, id, c], i) => { this.gA.setXYZW(i, x, y, z, (id * 0.37) % 1); col.set(c); this.gC.setXYZ(i, col.r, col.g, col.b); });
    this.gA.needsUpdate = this.gC.needsUpdate = true; this.glint.geometry.instanceCount = gl.length;
  }

  /** Renders every item once into small canvases for the UI. alt: { id: geometry } to show instead of the whole plant. */
  icons(renderer, alt = {}) {
    const S = 160, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.05, 20), out = {}, px = new Uint8Array(S * S * 4);
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.4); sun.position.set(1.5, 3, 2.5); scene.add(sun, new THREE.HemisphereLight(0xcfe4ff, 0x6b6a4a, 2.2));
    const sm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), lm = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.world.veg.atlas, alphaTest: 0.45, side: THREE.DoubleSide });
    for (const k of this.kinds) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(alt[k.it.id] || k.geo.solid, sm)); if (k.geo.leaf && !alt[k.it.id] && k.it.id !== 'nampueng') g.add(new THREE.Mesh(k.geo.leaf, lm)); scene.add(g);
      const box = new THREE.Box3().setFromObject(['Fruit', 'Flower', 'Honey', 'Shell', 'Insect'].includes(k.it.kind) ? g.children[0] : g); if (k.it.id === 'bua') box.min.y = -0.05; const c = box.getCenter(V()), R = box.getSize(V()).length() * 0.5 * (k.it.kind === 'Berry' ? 0.42 : k.it.id === 'lin' ? 0.62 : k.it.kind === 'Vine' ? 0.74 : k.it.kind === 'Herb' ? 0.66 : k.it.kind === 'Dish' ? (k.it.id === 'satay' ? 0.92 : 0.76) : 0.86);
      const d = R / Math.sin(THREE.MathUtils.degToRad(13)); cam.position.set(c.x + d * 0.25, c.y + d * (k.it.kind === 'Dish' ? (['satay', 'onigiri'].includes(k.it.id) ? 0.18 : 0.62) : k.it.kind === 'Mushroom' ? 0.42 : k.it.kind === 'Vine' && alt[k.it.id] ? 0.95 : 0.3), c.z + d * 0.9); cam.lookAt(c);
      const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); renderer.setRenderTarget(null); renderer.setClearColor(old, oa); scene.remove(g);
      const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), im = x.createImageData(S, S); for (let y = 0; y < S; y++) for (let i = 0; i < S * 4; i++) im.data[y * S * 4 + i] = px[(S - 1 - y) * S * 4 + i]; x.putImageData(im, 0, 0); out[k.it.id] = cv.toDataURL();
    }
    rt.dispose(); void VU; void HALF; void smooth; return out;
  }
}
