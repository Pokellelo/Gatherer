// The smoke ball: mushroom dust packed tight in dry leaves, two straps of vine crossed over it and a bow. Real size, about 12 cm across.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint, vine } from '../world/gatherables.js';
import { bow } from './bait.js';
import { ITEM } from '../world/items.js';
import { smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = 0.058;
/** What the dust of a mushroom looks like in the air. */
export const dust = (of) => mix(ITEM[of]?.color || '#d9c7a4', '#efe9dc', 0.62);
/** The ball itself: eight leaves folded over from below, dust showing in the seams. */
export function shell(of) {
  const g = new THREE.SphereGeometry(R, 72, 40), p = g.attributes.position, lobe = (a, y) => Math.abs(Math.sin(a * 4 + y * 9));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), l = lobe(a, y), top = smooth(0.8 * R, R, y), k = 1 + 0.06 * l ** 0.6 - 0.05 * (1 - l) ** 5; p.setXYZ(i, x * k * (1 - 0.25 * top), y * (1 + 0.1 * top), z * k * (1 - 0.25 * top)); }
  g.computeVertexNormals(); const c = dust(of);
  return tint(g, (x, y, z) => { const a = Math.atan2(z, x), l = lobe(a, y), v = 0.5 + 0.5 * Math.sin(a * 52 + y * 260); return mix(mix(mix('#5b4620', '#a98f4c', 0.25 + 0.5 * l + 0.18 * v), '#6f7a34', 0.35 * smooth(0, -R, y)), c, smooth(0.3, 0.06, l) * 0.95); });
}
/** One of two straps, drawn from the knot all the way round and back to it. */
export const strap = (i) => vine(Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * 6.283, q = R * 1.075, h = Math.sin(a) * q; return i ? V(0.004, Math.cos(a) * q, h) : V(h, Math.cos(a) * q, 0.004); }), 0.0046, '#c9a64e', '#f0d98c', 72, 6);
const cache = {};
export const smokeGeometry = (of) => (cache[of] ||= mergeGeometries([shell(of), strap(0), strap(1), bow()]));
