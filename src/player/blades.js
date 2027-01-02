// The tools of the ankle pouch as the hand holds them, see ankle.js for what they do.
// Knives, drawn from the hand: the grip is at the origin and the blade points down along -y, its edge towards +z. About 27 cm long.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint } from '../world/gatherables.js';

const plain = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
/** Every kind of knife: colours of the grip, its bands, the flat and the edge, and the outline of the blade. */
export const KNIFE = {
  iron: { grip: ['#4a2d18', '#8a5a32'], band: '#b9a06a', flat: ['#6d747a', '#9aa3a9'], edge: '#e6ecef', long: 0.15, wide: 0.0165, belly: 0.25, curve: 0.01 },
  shell: { grip: ['#6b2f3a', '#a4525c'], band: '#e8c9a0', flat: ['#d9c6c9', '#f2e2d8'], edge: '#ffffff', long: 0.14, wide: 0.02, belly: 0.5, curve: 0.016 },
  scale: { grip: ['#3a2412', '#7a4a22'], band: '#e0a63c', flat: ['#166b4a', '#3fc48d'], edge: '#d8ffe6', long: 0.185, wide: 0.0185, belly: 0.3, curve: 0.034 },
};
const cache = {};
export function knife(kind = 'iron') {
  if (cache[kind]) return cache[kind]; const k = KNIFE[kind] || KNIFE.iron, P = [], N = 20, g = new THREE.BoxGeometry(0.0052, k.long, 1, 1, N, 8), q = g.attributes.position;
  P.push(tint(new THREE.CapsuleGeometry(0.0135, 0.086, 6, 14).scale(0.82, 1, 1.12).translate(0, -0.004, 0), (x, y, z) => mix(...k.grip, 0.5 + 0.3 * Math.sin(y * 210 + z * 160) + 0.2 * Math.sin(y * 90 + x * 300)))); for (const y of [-0.05, 0.03]) P.push(tint(new THREE.TorusGeometry(0.0138, 0.0028, 6, 18).rotateX(Math.PI / 2).translate(0, y, 0), () => k.band)); P.push(tint(new THREE.BoxGeometry(0.012, 0.007, 0.044).translate(0, -0.06, 0.003), () => k.band));
  for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i) / k.long, u = q.getZ(i) + 0.5, tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.62) / 0.38) ** 2)), back = -k.wide * (1 - 0.55 * Math.max(0, (t - 0.55) / 0.45) ** 1.6), edge = k.wide * (1 + k.belly * Math.sin(Math.PI * t)) * tip, thin = 1 - 0.92 * Math.max(0, (u - 0.45) / 0.55); q.setXYZ(i, q.getX(i) * thin * (1 - 0.6 * t), -0.062 - t * k.long, back + (edge - back) * u + k.curve * t * t * -1.2); } g.computeVertexNormals();
  const at = (z, y) => { const t = (-0.062 - y) / k.long; return (z + k.curve * t * t * 1.2 + k.wide) / (2 * k.wide); }; P.push(tint(g, (x, y, z) => { const u = at(z, y); return u > 0.72 ? mix(k.flat[1], k.edge, (u - 0.72) * 5) : mix(...k.flat, 0.5 + 0.5 * Math.sin(y * 260 + z * 420)); })); return (cache[kind] = mergeGeometries(P.map(plain)));
}

const wood = (x, y, z) => mix('#6b4526', '#a77748', 0.4 + 0.3 * Math.sin(y * 31 + x * 90) + 0.3 * Math.sin(z * 120)), iron = (x, y) => mix('#8f969c', '#4b4f54', 0.35 + 0.35 * Math.sin(x * 40 + y * 23) + (y > -1.0 ? 0.3 : 0)), tools = {};
/** Spade or axe: the end of the handle at the origin, the blade down along -y, its flat side towards +z. About 1.25 m long. */
export function digger(kind = 'spade') {
  if (tools[kind]) return tools[kind]; const P = [tint(new THREE.CylinderGeometry(0.0165, 0.0185, 0.94, 10, 6).translate(0, -0.47, 0), wood), tint(new THREE.CapsuleGeometry(0.0175, 0.1, 4, 10).rotateZ(Math.PI / 2), wood)];
  if (kind === 'axe') {
    P[1] = tint(new THREE.CapsuleGeometry(0.022, 0.03, 4, 10).translate(0, 0.005, 0), wood); P.push(tint(new THREE.CylinderGeometry(0.019, 0.019, 0.2, 10).translate(0, -1.02, 0), wood), tint(new THREE.BoxGeometry(0.052, 0.085, 0.06).translate(0, -1.06, 0), iron));
    const b = new THREE.BoxGeometry(0.02, 0.1, 0.17, 1, 10, 8), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const t = q.getZ(i) / 0.17 + 0.5, y = q.getY(i); q.setXYZ(i, q.getX(i) * (1 - 0.94 * t) + 0.0, y * (0.72 + 0.95 * t * t) - 1.06, 0.02 + t * 0.15 + 0.022 * t * (1 - (y / 0.05) ** 2)); } b.computeVertexNormals(); P.push(tint(b, (x, y, z) => (z > 0.158 - 9 * (y + 1.06) ** 2 * 0.5 ? '#eef3f5' : mix('#4b4f54', '#8f969c', 0.4 + 0.4 * Math.sin(y * 60 + z * 40)))));
    const h = new THREE.BoxGeometry(0.1, 0.016, 0.15, 6, 1, 8), r = h.attributes.position; for (let i = 0; i < r.count; i++) { const t = 0.5 - r.getZ(i) / 0.15; r.setXYZ(i, r.getX(i) * (0.45 + 0.6 * t), r.getY(i) * (1 - 0.7 * t) - 1.06 - 0.05 * t * t, -0.02 - t * 0.14); } h.computeVertexNormals(); P.push(tint(h, (x, y, z) => (z < -0.145 ? '#e2e8ea' : mix('#4b4f54', '#82898f', 0.5 + 0.4 * Math.sin(x * 70 + z * 30)))));
  } else {
    const shell = kind === 'shell', W = shell ? 0.25 : 0.2, L = shell ? 0.27 : 0.3, g = new THREE.BoxGeometry(W, L, 0.008, shell ? 30 : 8, shell ? 12 : 8, 1), q = g.attributes.position; P.push(tint(new THREE.CylinderGeometry(0.024, 0.02, 0.16, 10).translate(0, -0.93, 0), shell ? () => '#c9a04a' : iron));
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), t = 0.5 - y / L, u = (x / W) * 2, w = shell ? Math.sqrt(Math.max(0.03, 1 - (1 - Math.min(1, t * 1.25)) ** 2)) * (0.55 + 0.45 * Math.min(1, t * 1.5)) : 1 - 0.55 * Math.max(0, (t - 0.62) / 0.38) ** 2; q.setXYZ(i, x * w, y - 1.14 + (shell ? 0.07 * u * u * t * t : 0) - 0.02 * (1 - Math.abs(x) * 10) * t * (shell ? 0 : 1), q.getZ(i) + 1.6 * x * x + 0.05 * t * t + (shell ? 0.0065 * Math.cos(u * 16) * t : 0)); } g.computeVertexNormals();
    P.push(tint(g, shell ? (x, y) => mix(mix('#b9855e', '#f4e3cf', 0.5 + 0.5 * Math.cos((x / W) * 32)), '#e7a9a0', Math.max(0, 0.55 - Math.abs(y + 1.2) * 6)) : iron));
  }
  return (tools[kind] = mergeGeometries(P.map(plain)));
}
/** What makes the fire. Two pieces: what the left hand holds over the tinder, and what the right one strikes it with. A burning glass is held by the right hand alone. */
export function igniter(kind = 'steel') {
  const key = 'fire' + kind; if (tools[key]) return tools[key]; const rod = (a, b, r, h) => tint(new THREE.CylinderGeometry(r, r, h, 10).translate(0, 0, 0), (x, y) => (y > h * 0.28 ? b : a)), striker = (c, e) => { const g = new THREE.TorusGeometry(0.034, 0.0075, 7, 22, 4.4).rotateZ(0.95).scale(1, 1.25, 1); return tint(g, (x, y) => (x < -0.02 ? e : c)); }; let L = null, R;
  if (kind === 'glass') R = mergeGeometries([tint(new THREE.TorusGeometry(0.05, 0.0065, 8, 30), () => '#d2a04a'), tint(new THREE.SphereGeometry(0.048, 24, 12).scale(1, 1, 0.22), (x, y) => mix('#bfeef2', '#ffffff', Math.max(0, Math.sin(x * 60 + y * 50)) ** 4)), tint(new THREE.CylinderGeometry(0.008, 0.0105, 0.095, 9).translate(0, -0.1, 0), () => '#6b3f20')].map(plain));
  else if (kind === 'drake') { const f = new THREE.IcosahedronGeometry(0.034, 1), q = f.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + 0.16 * Math.sin(x * 190 + z * 130) * Math.sin(y * 170); q.setXYZ(i, x * k * 0.8, y * k * 1.5, z * k * 0.62); } f.computeVertexNormals(); L = plain(tint(f, (x, y, z) => mix('#0f4f3a', '#56e0a2', 0.35 + 0.5 * Math.sin(y * 120 + x * 90) + 0.2 * Math.sin(z * 200)))); R = plain(striker('#c98a2c', '#ffe3a0')); }
  else { L = mergeGeometries([rod('#3b3f44', '#7a4a22', 0.0072, 0.105)].map(plain)); R = plain(striker('#767d83', '#dfe6e9')); }
  return (tools[key] = [L, R]);
}
