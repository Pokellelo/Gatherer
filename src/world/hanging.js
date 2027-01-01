// Finds that grow on trees and under water: their models, and which trees bear them.
import * as THREE from 'three';
import { Builder } from './flora.js';
import { T } from './atlas.js';
import { tint, mix, at } from './gatherables.js';
import { Trunk, climbable } from './trunks.js';
import { hash2, rng, lerp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), put = (g, m) => g.applyMatrix4(m);
const rod = (a, b, r0, r1, c, seg = 6) => { const d = V().subVectors(b, a), L = d.length(); return put(tint(new THREE.CylinderGeometry(r1, r0, L, seg, 1), () => c), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); };
/** Young coconut, three-sided, hanging stalk up. */
export const coconut = (R, x, y, z, turn = 0) => { const g = new THREE.SphereGeometry(R, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i) / R, a = Math.atan2(p.getZ(i), p.getX(i)) + turn, k = 1 + 0.07 * Math.cos(a * 3) * (1 - Y * Y); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.22, p.getZ(i) * k); } g.computeVertexNormals(); return at(tint(g, (X, Y, Z) => (Y > R * 1.08 ? mix('#8a6a3a', '#5a4326', 0.5 + X * 9) : mix('#4f7f26', '#a3c650', 0.55 - Y * 3 + 0.25 * Math.sin(Z * 40 + turn)))), x, y, z); };
/** Mango with its curved beak. */
export const mango = (R, x, y, z, turn = 0) => { const g = new THREE.SphereGeometry(R, 14, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i) / R; p.setXYZ(i, p.getX(i) * 0.86 + 0.22 * R * (Y < 0 ? Y * Y : -0.2 * Y), p.getY(i) * 1.5, p.getZ(i) * 0.74); } g.rotateY(turn); g.computeVertexNormals(); return at(tint(g, (X, Y) => mix(mix('#f6b021', '#ffe07a', 0.5 - Y * 6), '#d8492a', Math.max(0, Y * 9 + X * 6) * 0.6)), x, y, z); };
/** An orchid flower of five petals and a lip, facing +z. */
export const orchid = (s, c0 = '#8f3fc4', c1 = '#f3d9ff') => { const out = []; for (let j = 0; j < 5; j++) { let g = new THREE.SphereGeometry(0.5, 6, 5); g.scale(j % 5 === 0 || j === 2 || j === 3 ? 0.42 : 0.62, 1, 0.14); g = tint(g, (x, y) => mix(c0, c1, 0.35 - y * 0.9)); g.translate(0, 0.46, 0); out.push(put(g, new THREE.Matrix4().makeRotationZ(j * 1.2566).multiply(new THREE.Matrix4().makeRotationX(0.25)).scale(V(s, s, s)))); } let l = new THREE.SphereGeometry(0.28, 6, 5); l.scale(0.9, 0.8, 1.1); l = tint(l, () => '#ffcf3a'); out.push(put(l, new THREE.Matrix4().makeTranslation(0, -0.06 * s, 0.14 * s).scale(V(s, s, s)))); return out; };
/** Slab of wild honeycomb hanging from y = 0, W wide and H deep. */
export const comb = (W, H, D) => { const g = new THREE.SphereGeometry(1, 30, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * W * 0.5, y * H * (1 + 0.08 * Math.sin(x * 7)), Math.sign(z) * Math.min(1, Math.abs(z) * 1.6) * D * 0.5); } g.computeVertexNormals(); return tint(g, (x, y) => { const q = Math.sin(x * 170 + (Math.round(y * 110) % 2) * 1.57) * Math.sin(y * 200), t = -y / H; return mix(mix('#5a2f0c', '#ffbe3a', 0.55 + 0.4 * q), '#7a4312', t > 0.72 ? 0.55 : Math.max(0, 0.3 - t) * 1.6); }); };
const COMB = [0.62, 14.75, 0.95]; // where the comb hangs on a yang tree, in tree units

/** { solid: [geometry], leaf: Builder|null } */
export function treeFind(id) {
  const r = rng(id.length * 13 + id.charCodeAt(1)), solid = []; let b = null;
  if (id === 'maphrao') { for (const [x, y, z, R, t] of [[0, -0.16, 0.1, 0.13, 0], [0.2, -0.08, 0.03, 0.118, 1], [-0.19, -0.11, 0.02, 0.122, 2], [0.07, 0.08, 0.06, 0.1, 3]]) solid.push(coconut(R, x, y, z, t), rod(V(x, y + R * 1.1, z), V(x * 0.4, 0.34, -0.06), 0.014, 0.018, '#7d8a3c')); }
  if (id === 'mamuang') { b = new Builder(); for (const [i, [x, y, z, R]] of [[0, 0, 0.1, 0.062], [0.13, 0.09, -0.04, 0.056], [-0.12, 0.05, -0.05, 0.059], [0.02, 0.17, -0.12, 0.05]].entries()) { solid.push(mango(R, x, y, z, i * 2.1)); solid.push(rod(V(x, y + R * 1.45, z), V(x * 0.35, 0.58, z * 0.35), 0.004, 0.006, '#6a7a34', 5)); } for (let i = 0; i < 14; i++) { const a = i * 2.4; b.strip(V(0, 0.5 + 0.02 * i, 0), V(Math.cos(a), 0.25 - 0.08 * (i % 4), Math.sin(a)), 0.3 + r() * 0.12, 0.085, T.BANANA, { segs: 3, droop: 1.3, base: 0.7, tint: [0.72, 0.95, 0.55], wind: 0.35 }); } b.tube([V(0, 0.42, 0), V(0.03, 0.75, 0), V(-0.02, 1.05, 0.04)], [0.012, 0.018, 0.024], { seg: 5, tile: T.BARK }); }
  if (id === 'ueang') { // roots on the bark, strap leaves, two arching sprays. +z points away from the trunk
    b = new Builder(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, L = 0.16 + r() * 0.2; b.tube([V(0, 0, 0.03), V(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.6, 0.02), V(Math.cos(a + 0.3) * L, Math.sin(a + 0.3) * L * 1.3, -0.02)], [0.014, 0.011, 0.005], { seg: 5, tile: T.PALE, tint: [1.05, 1.1, 0.95] }); }
    for (let i = 0; i < 8; i++) { const a = -1.3 + (i / 7) * 2.6; b.strip(V(0, 0.02, 0.05), V(Math.sin(a) * 1.1, 0.75 - 0.25 * Math.abs(a), 0.55), 0.42 + r() * 0.12, 0.062, T.BANANA, { segs: 4, droop: 1.5, base: 0.65, tint: [0.75, 1, 0.6], wind: 0.25 }); }
    for (const [sd, L] of [[1, 0.62], [-1, 0.5]]) { const cur = new THREE.CatmullRomCurve3([V(0, 0.05, 0.06), V(sd * 0.12, 0.3, 0.24), V(sd * 0.26, 0.28, 0.24 + L * 0.5), V(sd * 0.36, 0.02, 0.24 + L * 0.72)]); solid.push(tint(new THREE.TubeGeometry(cur, 16, 0.0055, 5), () => '#7d8f3e')); for (let i = 0; i < 9; i++) { const q = cur.getPoint(0.36 + i * 0.078), a = sd * (0.3 + 0.9 * (i % 2)) + r() * 0.4, s = 0.062 - i * 0.0028; for (const g of orchid(s)) solid.push(put(g, new THREE.Matrix4().makeRotationY(a).setPosition(q.x + Math.sin(a) * 0.02, q.y - 0.012, q.z + Math.cos(a) * 0.02))); } }
  }
  if (id === 'nampueng') { // drawn in the tree's own space: a snapped bough with the comb below, and the honey hunters' bamboo pegs up the trunk
    b = new Builder(); const [cx, cy, cz] = COMB, t = { x: 0, y: 0, z: 0, sp: 0, sc: 1, rnd: 0 }, T0 = new Trunk(t.x, t.y, t.z, t.sp, t.sc, t.rnd), [ax, az] = T0.at(cy), d = V(cx - ax, 0, cz - az).normalize(), q = new THREE.Matrix4().makeRotationY(Math.atan2(d.x, d.z) - Math.PI / 2).setPosition(ax + d.x * 0.98, cy + 0.2, az + d.z * 0.98);
    b.tube([V(ax, cy + 0.05, az), V(ax + d.x * 0.7, cy + 0.22, az + d.z * 0.7), V(ax + d.x * 1.45, cy + 0.36, az + d.z * 1.45)], [0.15, 0.11, 0.07], { seg: 7, tile: T.PALE, tint: [0.72, 0.66, 0.56] });
    solid.push(put(comb(0.72, 0.56, 0.13), q)); for (let i = 0; i < 26; i++) { const g = new THREE.SphereGeometry(0.014, 5, 4); g.scale(1.7, 1, 1); solid.push(put(tint(g, () => (i % 3 ? '#2b1a0a' : '#c98a1c')), q.clone().multiply(new THREE.Matrix4().makeRotationZ(r() * 3).setPosition((r() - 0.5) * 0.5, -r() * 0.4, (i % 2 ? 1 : -1) * 0.074)))); }
    for (let i = 0; i < 34; i++) { const h = 0.9 + i * 0.4, [x, z, R] = T0.at(h), a = Math.atan2(d.x, d.z) + 1.35 + (i % 2 ? 0.5 : -0.5), e = V(Math.sin(a), 0.12, Math.cos(a)); b.tube([V(x, h, z).addScaledVector(e, R * 0.7), V(x, h, z).addScaledVector(e, R + 0.2)], [0.024, 0.019], { seg: 5, tile: T.CULM, tint: [1.25, 1.1, 0.7], ao0: 1 }); }
  }
  if (id === 'sarai') for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.025 * i * 0.6, L = 0.16 + r() * 0.16, e = V(Math.cos(a) * (d + 0.07), L, Math.sin(a) * (d + 0.07)), o = V(Math.cos(a) * d, 0, Math.sin(a) * d); solid.push(rod(o, e, 0.005, 0.004, '#5f9a38', 5)); for (let k = 0; k < 16; k++) { const t = 0.16 + k * 0.055, q = o.clone().lerp(e, t), f = k * 2.4; solid.push(at(tint(new THREE.SphereGeometry(0.0155 - t * 0.004, 6, 5), (x, y) => mix('#5fae34', '#d4ff8c', y * 30 + 0.5)), q.x + Math.cos(f) * 0.016, q.y, q.z + Math.sin(f) * 0.016)); } }
  const shell = (R, open, c0, c1) => { const half = (up) => { const g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.05 * Math.sin(Math.atan2(x, z + 1.15) * 26); p.setXYZ(i, x * R * 1.25 * k, p.getY(i) * R * 0.42, (z * 0.92 + 0.92) * R * k); } g.computeVertexNormals(); return put(tint(g, (x, y, z) => mix(c0, c1, 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 95 / (R * 11)))), new THREE.Matrix4().makeRotationX(up ? -open : 0).multiply(new THREE.Matrix4().makeScale(1, up ? 1 : -1, 1))); }; const inn = (up) => put(tint(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(R * 1.15, 1, R * 0.86).translate(0, 0, R * 0.9), (x, y, z) => mix('#f7eef8', '#b9a7d8', Math.hypot(x, z - R) / R * 0.8)), new THREE.Matrix4().makeRotationX(up ? -open : 0).setPosition(0, up ? 0.004 : -0.004, 0)); return [half(true), half(false), inn(true), inn(false)]; };
  if (id === 'hoi') for (const [x, z, R, a, l] of [[0, 0, 0.12, 0.3, 0.9], [0.24, 0.1, 0.095, 2.2, 1.1], [-0.2, 0.15, 0.1, -1.4, 0.8]]) for (const g of shell(R, 0.22, '#26323f', '#7f9fb8')) solid.push(put(g, new THREE.Matrix4().makeTranslation(x, 0.05, z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationX(-l))));
  if (id === 'muk') { b = new Builder(); for (const g of shell(0.2, 1.0, '#4d4258', '#a48fb8')) solid.push(put(g, new THREE.Matrix4().makeTranslation(0, 0.1, -0.16))); solid.push(tint(new THREE.SphereGeometry(0.062, 16, 12).translate(0, 0.155, 0.04), (x, y) => mix('#e3d4f2', '#ffffff', y * 9 - 0.9))); b = null; }
  return { solid, leaf: b };
}

const BEAR = { palm: ['maphrao', 0.42], copse: ['mamuang', 0.1], rain: ['ueang', 0.075], yang: ['nampueng', 0.07] };
/** Calls add(id, x, z, y, more) for every find on a tree. */
export function onTrees(world, add) {
  const v = world.veg, t = v.trees, keys = ['yang', 'rain', 'moss', 'palm', 'bamboo', 'copse', 'bush']; v.pegs = new Set();
  for (let k = 0; k < t.length; k += 6) {
    const x = t[k], y = t[k + 1], z = t[k + 2], sp = t[k + 3], sc = t[k + 4]; if (!climbable(sp)) continue; const [id, odds] = BEAR[keys[sp]], h = (s) => hash2(x * 7, z * 7, s);
    if (h(81) > odds || (id === 'nampueng' && sc < 0.85) || y < world.data.waterLevel(x, z) + 0.2 || world.landmarks.blocks(x, y + 2, z)) continue; const T0 = new Trunk(x, y, z, sp, sc, t[k + 5]), a = h(82) * 6.283, s = Math.sin(a), c = Math.cos(a);
    if (id === 'maphrao') { const q = T0.at(9.45 * sc); add(id, q[0] + s * (q[2] + 0.06), q[1] + c * (q[2] + 0.06), y + 9.45 * sc, { yaw: a, s: 1 }); }
    else if (id === 'mamuang') { const q = T0.at(2.6 * sc), R = lerp(0.78, 1.0, h(83)); add(id, q[0] + s * R, q[1] + c * R, y + lerp(2.3, 2.95, h(84)) * sc, { yaw: a, s: 1 + 0.2 * h(85) }); }
    else if (id === 'ueang') { const u = lerp(3.2, 6.2, h(83)) * sc, q = T0.at(u); add(id, q[0] + s * q[2], q[1] + c * q[2], y + u, { yaw: a, s: 1 + 0.3 * h(85) }); }
    else { const q = T0.point(...COMB), e = T0.at(COMB[1] * sc), d = Math.hypot(q.x - e[0], q.z - e[1]), f = (0.98 * sc) / d; v.pegs.add(`${Math.round(x)},${Math.round(z)}`); add(id, e[0] + (q.x - e[0]) * f, e[1] + (q.z - e[1]) * f, q.y, { tree: [x, y, z, sc, t[k + 5] * 6.283] }); }
  }
}
