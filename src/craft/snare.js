// The web trap kit: golden silk wound round two crossed sticks, ready to be paid out between trees. About 25 cm across.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint, vine } from '../world/gatherables.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), plain = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }, cache = {};
export const RINGS = 24;
/** Two bamboo sticks crossed in the xz plane, arms of length 1. which: 0 or 1. */
export const stick = (which) => plain(tint(new THREE.CylinderGeometry(0.052, 0.058, 2.16, 10, 40).rotateZ(Math.PI / 2).rotateY(which ? Math.PI / 2 : 0), (x, y, z) => { const s = which ? z : x, n = Math.abs(((s * 2.6 + 9) % 1) - 0.5) * 2; return Math.abs(s) > 1.07 ? '#e9dcae' : mix('#b9ad62', '#67622c', n > 0.9 ? 1 : 0.3 * n + 0.16 * Math.sin(s * 30 + y * 40)); }));
/** The silk, in the order in which it is wound: a quarter round with every four threads of a ring. */
export function winding(rings = RINGS, r = 0.021) {
  const P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), at = (i, k) => { const a = (k * Math.PI) / 2, d = 0.1 + (i + k / 4) * (0.83 / rings), y = 0.062 + 0.01 * Math.cos(i * 3.14); return V(Math.sin(a) * d, y, -Math.cos(a) * d); };
  for (let i = 0; i < rings; i++) for (let k = 0; k < 4; k++) {
    const a = at(i, k), b = at(i, k + 1), d = b.clone().sub(a), l = d.length(), band = Math.floor(i / 3) % 4, c = [['#d9a936', '#ffdf86'], ['#fff1c4', '#fffdf0'], ['#b9791c', '#e9b144'], ['#ffe6a0', '#fff8dc']][band], s = (i + k) % 2 ? 1 : 0.55;
    P.push(plain(tint(new THREE.CylinderGeometry(r, r, l + r, 6, 1, true), (x, y) => mix(c[0], c[1], (0.5 + 0.5 * Math.sin(y * 46 + x * 60)) * s + 0.2))).applyMatrix4(M.compose(a.clone().addScaledVector(d, 0.5), Q.setFromUnitVectors(UP, d.divideScalar(l)), V(1, 1, 1))));
    const e = a.clone().normalize(), t = plain(tint(new THREE.TorusGeometry(0.068, r * 0.95, 5, 10, 3.6).rotateZ(-0.23).rotateY(Math.atan2(e.x, e.z)), () => c[1])); P.push(t.translate(a.x, 0, a.z));
  } return mergeGeometries(P);
}
export function snareGeometry() {
  if (cache.g) return cache.g; const P = [stick(0), stick(1), winding(RINGS, 0.022)]; for (const s of [1, -1]) P.push(plain(vine([V(s * 0.06, 0.09, 0.05), V(s * 0.1, 0.1, 0.02 * s), V(-s * 0.02, 0.11, -0.08), V(-s * 0.1, 0.09, 0.03)], 0.03, '#8f9c44', '#dbe08a', 20, 6)));
  // what is left over hangs down in two loops
  P.push(plain(vine([V(0.95, 0.06, 0.02), V(1.12, -0.02, 0.3), V(0.86, 0.04, 0.62), V(0.5, 0.1, 0.52)], 0.02, '#c9982c', '#fff1c4', 24, 5)), plain(vine([V(0.02, 0.06, 0.95), V(-0.24, 0.0, 1.14), V(-0.56, 0.04, 0.9), V(-0.5, 0.1, 0.5)], 0.02, '#c9982c', '#fff1c4', 24, 5)));
  const g = mergeGeometries(P.map(plain)); g.rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(0.118, 0.118, 0.118); return (cache.g = g);
}
