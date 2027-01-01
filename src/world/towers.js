// Climbable limestone towers are marked the way pilgrims do it: a cloth-hung pole at the foot of the route and one on top.
import * as THREE from 'three';
import { paint, pole } from './landmarks.js';
import { hash2 } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CLOTHS = ['#c8401f', '#e2a42c', '#e9dfc4', '#3f8f86', '#c8401f'];

/** A hanging strip of cloth from p, blowing towards yaw a. */
function strip(p, a, L, W, hex) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 9), q = g.attributes.position, d = V(Math.sin(a), 0, Math.cos(a));
  for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i), x = q.getX(i), o = 0.10 * Math.sin(t * 7 + a * 3) * t, w = W * (1 - 0.25 * t); q.setXYZ(i, p.x + d.x * (L * t * 0.8) + d.z * o, p.y + x * w - L * t * t * 0.55, p.z + d.z * (L * t * 0.8) - d.x * o); }
  g.computeVertexNormals(); return paint(g, hex);
}
function mast(x, y, z, h, n, seed, wood, cloth, r) {
  const top = V(x + (hash2(seed, 1, 5) - 0.5) * 0.3, y + h, z + (hash2(seed, 2, 5) - 0.5) * 0.3); wood.push(pole(V(x, y - 0.6, z), top, 0.055, 0.03, 0x8a7442, r)); for (let i = 0; i < 3; i++) { const t = 0.25 + i * 0.27, p = V(x, y, z).lerp(top, t); wood.push(pole(p.clone().add(V(0, -0.03, 0)), p.clone().add(V(0, 0.03, 0)), 0.062, 0.062, 0x5f4d2a, r)); }
  for (let i = 0; i < n; i++) cloth.push(strip(V(x, y, z).lerp(top, 0.97 - i * 0.14), 0.9 + (hash2(seed, i, 6) - 0.5) * 0.9, 1.0 + hash2(seed, i, 7) * 0.5, 0.2, CLOTHS[(i + seed) % CLOTHS.length]));
}

export function markTowers(lm, data) {
  const wood = [], cloth = []; data.gen.karsts.forEach((k, i) => {
    const c = k.climb; if (!c) return; const a = hash2(i, 3, 8) * 6.283, d = k.nest ? 4.6 : 2.2, x = k.x + Math.sin(a) * d, z = k.z + Math.cos(a) * d; mast(x, data.height(x, z), z, 5.2, 5, i, wood, cloth, lm.r);
    const [fx, fz] = c.foot, X = fx - k.s * 5, Z = fz + k.c * 5, y = data.height(X, Z); if (y > data.waterLevel(X, Z) + 0.3) mast(X, y, Z, 2.7, 3, i + 2, wood, cloth, lm.r); // dry feet only
    c.top = [k.x, data.height(k.x, k.z), k.z];
  });
  lm.add(wood, lm.wood); const m = lm.add(cloth, lm.cloth); m.castShadow = true;
}
