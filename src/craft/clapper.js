// The coconut clapper: two halves of a shell hinged on a twisted vine. Left alone it untwists and claps. Real size, about 14 cm across.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint, vine } from '../world/gatherables.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = 0.066, WALL = 0.009, STRAW = ['#c9a64e', '#f0d98c'];
export const OPEN = 0.46; // how far each half leans out while it waits
const curve = (r, n, s) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (Math.PI / 2); return [Math.sin(s > 0 ? a : Math.PI / 2 - a) * r, -Math.cos(s > 0 ? a : Math.PI / 2 - a) * r]; });
/** One clean half, its hollow side facing the middle. s: -1 left, 1 right. The hinge is at the origin. */
export function half(s) {
  const g = new THREE.LatheGeometry([...curve(R, 14, 1), ...curve(R - WALL, 12, -1)].map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), 40).rotateZ((s * Math.PI) / 2);
  const body = tint(g, (x, y, z) => { const r = Math.hypot(x, y, z), rim = Math.abs(x) < 0.0035, a = Math.atan2(z, y); return rim ? '#e6cf9c' : r < R - WALL * 0.5 ? mix('#8a5b30', '#c99a62', 0.5 + 0.35 * Math.sin(a * 14 + x * 300)) : mix('#3f2714', '#8d6334', 0.35 + 0.3 * Math.sin(a * 37 + x * 90) + 0.25 * Math.sin(a * 91)); });
  const eye = tint(new THREE.SphereGeometry(0.0085, 10, 8).translate(s * (R + 0.002), 0.016, 0), () => STRAW[1]), cord = vine([V(s * (R + 0.003), 0.016, 0), V(s * (R + 0.006), -0.02, 0.004), V(s * (R * 0.72), -R * 0.74, 0.003), V(s * 0.016, -R - 0.004, 0)], 0.0042, ...STRAW, 22, 6);
  return mergeGeometries([body, eye, cord]).translate(s * 0.002, R, 0);
}
/** The vine at the hinge, wound into a spring. */
export const spring = () => mergeGeometries([vine(Array.from({ length: 81 }, (_, i) => { const t = i / 80, a = t * 6.283 * 7; return V(Math.cos(a) * 0.0135, Math.sin(a) * 0.0135, (t - 0.5) * 0.088); }), 0.0046, ...STRAW, 150, 6), ...[1, -1].map((s) => vine([V(0.0135, 0, s * 0.044), V(0.012, 0.012, s * 0.06), V(-0.006, 0.006, s * 0.074), V(-0.016, -0.01, s * 0.082)], 0.0042, ...STRAW, 14, 6))]);
const lean = (g, a) => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(a));
let whole = null;
/** All of it at rest, middle at the origin. */
export const clapGeometry = () => (whole ||= mergeGeometries([lean(half(-1), OPEN), lean(half(1), -OPEN), spring()]).translate(0, -R, 0));
let parts = null;
/** One that can move: set its `open` to spread the halves. */
export function clapper(mat) {
  parts ||= [half(-1), half(1), spring()]; const g = new THREE.Group(), [a, b, c] = parts.map((q) => { const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; m.position.y = -R; g.add(m); return m; });
  g.swing = (o) => { a.rotation.z = o; b.rotation.z = -o; c.scale.set(1 + o * 0.25, 1 + o * 0.25, 1); }; g.swing(OPEN); return g;
}
