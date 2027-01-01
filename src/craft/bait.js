// The berry bait: a leaf pouch stained by its filling, four turns of vine and a bow. Real size, about 13 cm tall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tint, mix, vine } from '../world/gatherables.js';
import { ITEM } from '../world/items.js';
import { smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), STRAW = ['#c9a64e', '#f0d98c'];
const PROF = [[0, -0.055], [0.034, -0.053], [0.053, -0.034], [0.06, -0.006], [0.055, 0.02], [0.037, 0.042], [0.015, 0.055], [0.014, 0.061], [0.027, 0.073], [0.045, 0.09]];

export function pouch(berry) {
  const g = new THREE.LatheGeometry(PROF.map(([x, y]) => new THREE.Vector2(x, y)), 50), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), top = smooth(0.0, 0.05, y), frill = smooth(0.062, 0.09, y), c = Math.abs(Math.cos(a * 2.5));
    const k = 1 + 0.16 * top * (1 - frill) * Math.cos(a * 10) + frill * (c * 0.55 - 0.3); p.setXYZ(i, x * k, y + frill * (c * 0.026 - 0.012), z * k);
  }
  g.computeVertexNormals(); const stain = ITEM[berry]?.color || '#7c1f3d';
  return tint(g, (x, y, z) => { const a = Math.atan2(z, x), v = Math.abs(Math.sin(a * 15 + y * 40)); return mix(mix('#3c7a2c', '#86b648', 0.3 + 0.45 * v + y * 4), stain, smooth(0.018, 0.05, y + 0.012 * Math.sin(a * 6)) * (1 - smooth(0.064, 0.08, y)) * 0.85); });
}
/** One of four turns of vine round the pouch; its triangles run along the strand so it can be drawn growing. */
export function band(i) {
  const pts = [], turn = [0.5, 2.07, 0.3, 1.9][i], lean = [1.35, 1.35, 0.34, -0.3][i], m = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeRotationZ(lean));
  for (let k = 0; k <= 30; k++) { const a = (k / 30) * 6.35 - 1.57, d = V(Math.cos(a), 0, Math.sin(a)).applyMatrix4(m), r = 0.0625 - 0.009 * Math.max(0, d.y); pts.push(d.multiplyScalar(r).add(V(0, -0.002, 0))); }
  return vine(pts, 0.0044, ...STRAW, 64, 6);
}
export function bow() {
  const out = [];
  for (const s of [1, -1]) {
    out.push(vine([V(0, 0.058, 0.014), V(s * 0.026, 0.076, 0.024), V(s * 0.052, 0.068, 0.03), V(s * 0.04, 0.05, 0.03), V(0, 0.057, 0.018)], 0.0044, ...STRAW, 26, 6));
    out.push(vine([V(0, 0.057, 0.016), V(s * 0.018, 0.045, 0.034), V(s * 0.03, 0.022, 0.05), V(s * 0.044, 0.008, 0.056)], 0.0038, ...STRAW, 16, 6));
  }
  out.push(tint(new THREE.TorusGeometry(0.0145, 0.005, 6, 16).rotateX(Math.PI / 2).translate(0, 0.058, 0), () => '#dcc06c'), tint(new THREE.SphereGeometry(0.0085, 10, 8).translate(0, 0.058, 0.017), () => '#f0d98c'));
  return mergeGeometries(out);
}
const cache = {};
export const baitGeometry = (berry) => (cache[berry] ||= mergeGeometries([pouch(berry), ...[0, 1, 2, 3].map(band), bow()]));
