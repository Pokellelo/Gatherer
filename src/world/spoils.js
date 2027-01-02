// Finds that do not grow: a hank of spider silk, and what can be prised off a giant that cannot move for a while. About 11 cm across, centred on the origin.
import * as THREE from 'three';
import { mix, tint, vine } from './gatherables.js';
import { hash2, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
/** Golden silk wound into a hank and tied round the middle. */
export function skein() {
  const P = []; for (let k = 0; k < 9; k++) { const o = k * 0.7, w = 0.019 + 0.011 * Math.sin(k * 2.4), h = 0.05 + 0.006 * Math.cos(k * 1.7); P.push(vine(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * 6.283, waist = 1 - 0.62 * Math.exp(-((Math.sin(a) * 2.1) ** 2)); return V(Math.cos(a) * (w + 0.016) * waist + 0.004 * Math.sin(o), Math.sin(a) * h, 0.015 * Math.cos(o) * waist + 0.004 * Math.sin(a * 3 + o)); }), 0.0052, k % 3 ? '#c9982c' : '#a87a1c', k % 2 ? '#ffe9a0' : '#fff6cf', 40, 5)); }
  for (let i = 0; i < 4; i++) P.push(tint(new THREE.TorusGeometry(0.0195, 0.0036, 6, 20).rotateX(Math.PI / 2 + 0.16 * (i - 1.5)).translate(0, (i - 1.5) * 0.0052, 0), () => (i % 2 ? '#f7e8b4' : '#d8b04a')));
  P.push(vine([V(0.016, 0, 0.012), V(0.034, -0.01, 0.022), V(0.04, -0.034, 0.016)], 0.0028, '#d8b04a', '#fff3c4', 12, 4), vine([V(0.012, 0.002, 0.016), V(0.02, 0.014, 0.032), V(0.032, 0.008, 0.036)], 0.0028, '#d8b04a', '#fff3c4', 12, 4)); return P.map(flat);
}
/** A great horn scale of the hill drake: a ridged green shield with a pale, worn edge. */
export function scale() {
  const N = 22, K = 26, build = (s) => { const g = new THREE.PlaneGeometry(1, 1, N, K), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) * 2, v = q.getY(i) + 0.5, w = 0.056 * Math.min(1, 0.5 + 1.3 * v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.45) / 0.555) ** 2.2)), dome = 0.024 * (1 - u * u * 0.9) * Math.sin(Math.PI * (0.1 + 0.85 * v)) + 0.0015 * Math.sin(v * 46 + u * u * 5) * (1 - v) + 0.004 * Math.exp(-u * u * 40); q.setXYZ(i, u * w, v * 0.145 - 0.072, s > 0 ? dome : dome * 0.55 - 0.0075 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)) * (1 - smooth(0.85, 1, v))); } g.computeVertexNormals(); return tint(g, (x, y) => { const v = (y + 0.072) / 0.145, e = Math.max(smooth(0.66, 1, v), smooth(0.03, 0.056, Math.abs(x))); return s > 0 ? mix(mix('#0f4a38', '#35b384', 0.25 + 0.5 * v + 0.22 * Math.sin(v * 46 + x * x * 1600)), '#e9dca8', e * 0.8) : mix('#7c5a3a', '#d8b98a', 0.4 + 0.4 * Math.sin(y * 210) + v * 0.3); }); };
  return [build(1), build(-1)].map(flat);
}
/** A plate broken from the boulder crab's shell: stone outside, layered and shining like a mussel inside, with one of its caps still growing on it. */
export function shard() {
  const N = 9, R = (i) => 0.05 + 0.02 * hash2(i, 3, 5), P = [], rim = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283; return [Math.cos(a) * R(i) * 1.15, Math.sin(a) * R(i)]; });
  for (const [z, s, c0, c1, k0] of [[0.016, 1, '#4f4b42', '#9a9384', 1], [0.008, 0.99, '#c98a52', '#e7b981', 0], [0.001, 1.0, '#8a4a2a', '#b56d3c', 0], [-0.007, 0.97, '#bfe3df', '#f4d9ec', -1]]) { const g = new THREE.BufferGeometry(), p = [], h = s * (k0 ? 1 : 1.01); for (let i = 0; i < N; i++) { const a = rim[i], b = rim[(i + 1) % N], m = [0, 0, z + (k0 > 0 ? 0.017 : k0 < 0 ? 0.006 : 0.004)], A = [a[0] * h, a[1] * h, z], B = [b[0] * h, b[1] * h, z]; for (let j = 0; j < 3; j++) { const t0 = j / 3, t1 = (j + 1) / 3, at = (q, t) => q.map((v, n) => lerp(m[n], v, t) + (k0 > 0 && n === 2 ? 0.005 * (hash2(Math.round(q[0] * 999), j, 7) - 0.5) : 0)), T = [at(A, t0), at(B, t0), at(A, t1), at(B, t1)]; p.push(...T[0], ...T[2], ...T[1], ...T[1], ...T[2], ...T[3]); } p.push(...A, ...[A[0], A[1], z - 0.008], ...B, ...B, ...[A[0], A[1], z - 0.008], ...[B[0], B[1], z - 0.008]); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); P.push(tint(g, (x, y, Z) => mix(c0, c1, 0.5 + 0.5 * Math.sin(x * 160 + y * 90) * Math.sin(y * 130 - x * 40 + Z * 300)))); }
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.012 + 0.005 * i; P.push(flat(tint(new THREE.SphereGeometry(0.009 + 0.004 * hash2(i, 1, 2), 7, 5).scale(1, 1, 0.5).translate(Math.cos(a) * r - 0.012, Math.sin(a) * r + 0.008, 0.031 - r * 0.1), (x, y) => mix('#4c6a28', '#93a544', 0.5 + 0.5 * Math.sin(x * 400 + y * 300))))); }
  P.push(flat(tint(new THREE.CylinderGeometry(0.0035, 0.0045, 0.022, 7).rotateX(Math.PI / 2).translate(0.022, -0.012, 0.038), () => '#d9fff6')), flat(tint(new THREE.SphereGeometry(0.0125, 14, 8, 0, 6.283, 0, 1.6).rotateX(Math.PI / 2).translate(0.022, -0.012, 0.046), (x, y, z) => mix('#2fb7c9', '#d6fff8', (z - 0.046) * 80)))); return P.map(flat);
}
