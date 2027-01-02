// The pit trap kit: a net of vine with leaves woven in, rolled up and tied, with a small spade pushed under the ties. About 24 cm long.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heart, mix, tint, vine } from '../world/gatherables.js';
import { ITEM } from '../world/items.js';
import { digger } from '../player/blades.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), STRAW = ['#c9a64e', '#f0d98c'];
/** Leaf colours for a herb: its own colour shows through the green. */
export const greens = (herb) => { const c = ITEM[herb]?.color || '#6f9f3c'; return [mix('#2f5f22', c, 0.16), mix('#8fbf4c', c, 0.3)]; };
const plain = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }, cache = {};
/** of: the herb that was woven in. */
export function kitGeometry(of) {
  if (cache[of]) return cache[of]; const P = [], L = 0.115, R = 0.05, [dark, light] = greens(of);
  P.push(tint(new THREE.CylinderGeometry(R * 0.94, R * 0.94, L * 2, 28, 6).rotateZ(Math.PI / 2), (x, y, z) => { const q = Math.hypot(y, z), e = Math.abs(x) > L - 0.001; return e ? mix('#3a3a18', '#9aa04c', 0.5 + 0.5 * Math.sin(q * 420 + Math.atan2(z, y))) : mix('#3d4a1c', '#6f7c34', 0.5 + 0.5 * Math.sin(Math.atan2(z, y) * 9 + x * 60)); }));
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) P.push(vine(Array.from({ length: 15 }, (_, k) => { const t = k / 14, a = (i / 7) * 6.283 + s * t * 4.4, r = R + 0.0015 + 0.0018 * Math.cos(k * 3.14 + (s > 0 ? 0 : 1.57)); return V((t * 2 - 1) * L, Math.cos(a) * r, Math.sin(a) * r); }), 0.0036, '#6f8a34', '#c2cf6a', 30, 5));
  for (let i = 0; i < 16; i++) { const end = i < 10, s = i % 2 ? 1 : -1, a = i * 2.4; if (end) P.push(heart(V(s * (L - 0.012), Math.cos(a) * 0.026, Math.sin(a) * 0.026), (s * Math.PI) / 2 + Math.sin(i * 5) * 0.5, 0.06 + 0.012 * (i % 3), 1.1 - 0.5 * Math.cos(a), dark, light)); else P.push(heart(V(s * 0.03 * (i - 10), Math.cos(a) * R, Math.sin(a) * R), 1.57 - a, 0.045, 0.35, dark, light)); }
  for (const x of [-0.058, 0.058]) P.push(tint(new THREE.TorusGeometry(R + 0.006, 0.006, 8, 30).rotateY(Math.PI / 2).translate(x, 0, 0), (X, y, z) => mix(...STRAW, 0.5 + 0.5 * Math.sin(Math.atan2(z, y) * 22))), tint(new THREE.SphereGeometry(0.0115, 10, 8).translate(x, R * 0.62, R * 0.86), () => STRAW[1]), vine([V(x, R * 0.62, R * 0.9), V(x + 0.018, R * 0.4, R * 1.2), V(x + 0.026, -0.004, R * 1.22)], 0.0042, ...STRAW, 14, 5), vine([V(x, R * 0.62, R * 0.9), V(x - 0.016, R * 0.3, R * 1.22), V(x - 0.02, -0.014, R * 1.2)], 0.0042, ...STRAW, 14, 5));
  P.push(digger().clone().scale(0.235, 0.235, 0.235).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0, Math.PI / 2 - 0.13, 'XYZ')).setPosition(-0.15, 0.027, R + 0.012)));
  return (cache[of] = mergeGeometries(P.map(plain)));
}
