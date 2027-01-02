// The dishes, life-size and centred on the origin. Each can also be drawn after the first, second ... mouthful, so that it shrinks while it is eaten.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, shroom, tint, CAPS } from '../world/gatherables.js';
import { bowl } from '../player/eating.js';
import { lerp, rng, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), S = Math.sin, C = Math.cos, TAU = 6.2832;
const join = (l) => mergeGeometries(l.map((g) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
const ball = (r, c, x, y, z, w = 8, h = 6, s = [1, 1, 1]) => tint(new THREE.SphereGeometry(r, w, h).scale(...s).translate(x, y, z), typeof c === 'function' ? c : () => c);
const noise = (x, y, z) => S(x * 911 + y * 377) * S(y * 823 + z * 541) * S(z * 967 + x * 613);

// --- rice ball: a rounded triangle held in a strip of leaf, with something green inside
const NORM = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6], BITES = [[0.03, 0.062, 0.034], [-0.03, 0.05, 0.036], [0.036, 0.008, 0.034]];
/** bites: how many pieces are missing. rough: still a lump, not pressed yet. */
export function riceBall(bites = 0, rough = 0) {
  const g = new THREE.SphereGeometry(1, 44, 30).rotateX(Math.PI / 2), p = g.attributes.position, cut = new Uint8Array(p.count), gone = BITES.slice(0, bites);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = Math.hypot(x, y), a = Math.atan2(y, x), q = m < 1e-5 ? 0 : 1 / NORM.reduce((s, n) => s + Math.max(0, C(a - n)) ** 5, 0) ** 0.2, R = lerp(0.036 * q, 0.047, rough), Z = lerp(0.0215, 0.04, rough), k = (m ** 3.4 + Math.abs(z) ** 3.4) ** (-1 / lerp(3.4, 2.1, rough)); let r = m * k * R; const X = C(a), Y = S(a);
    for (const [bx, by, br] of gone) { const d = bx * X + by * Y, h = d * d - (bx * bx + by * by - br * br); if (d > 0 && h > 0) { const e = d - Math.sqrt(h) + 0.0016 * S(z * 900 + a * 9); if (r > e) { r = e; cut[i] = 1; } } }
    const n = 1 + 0.028 * noise(X * r * 1.2, Y * r * 1.2, z * k * Z) + 0.03 * rough * S(a * 3 + 1); p.setXYZ(i, X * r * n, Y * r * n, z * k * Z * (1 + 0.03 * noise(z, x, y)));
  }
  g.computeVertexNormals(); const body = tint(g, (x, y, z) => { const t = noise(x * 1.7, y * 1.7, z * 1.7); return t > 0.62 && Math.abs(z) < 0.016 ? '#8fae45' : mix('#dccfae', '#fffdf4', 0.72 + 0.5 * t); });
  const c = body.attributes.color, idx = g.index.array, green = new THREE.Color('#5f8f34'), red = new THREE.Color('#b8502c'), q = body.attributes.position; for (let i = 0; i < idx.length; i++) if (cut[idx[i]] && Math.abs(q.getZ(i)) < 0.0085) { const k = noise(q.getX(i) * 3, q.getY(i) * 3, 1) > 0 ? green : red; c.setXYZ(i, k.r, k.g, k.b); }
  const out = [body]; if (!rough) { const w = 0.0155, band = new THREE.BoxGeometry(w * 2, 0.04, 0.0455, 6, 8, 6), b = band.attributes.position; for (let i = 0; i < b.count; i++) { const Y = b.getY(i); b.setXYZ(i, b.getX(i) * (1 - 0.1 * (Y / 0.02)), Y - 0.0185, b.getZ(i) * (Y > 0 ? 1 : 0.94)); } band.computeVertexNormals(); out.push(tint(band, (x, y) => (Math.abs(x) < 0.0016 ? '#9dbd5c' : mix('#234c22', '#4c8434', 0.5 + 0.5 * S(y * 900 + Math.abs(x) * 420))))); } return join(out);
}

// --- mushrooms on a stick
/** One bite of the skewer, its stick along y. k: which, raw: 1 before the fire. */
export const chunk = (k, raw = 0) => { const m = k % 2 === 0, g = m ? shroom(0.026, 0.0235, (d, y, x, z) => mix(mix('#c9742a', '#5e2f12', smooth(0.2, 1, d) * 0.7 + 0.3 * S(x * 400) * S(z * 300)), d < 0.75 ? '#d9c7a4' : '#a8875a', raw), CAPS.round, mix('#b5803e', '#efe4cc', raw), mix('#8d5a2a', '#d8c6a0', raw)).map((q) => q.translate(0, -0.021, 0).rotateZ(Math.PI / 2 + 0.25).rotateY(k * 1.3)) : [0, 1].map((j) => ball(0.019, (x, y, z) => mix('#4c7a2c', '#9dbd5c', 0.4 + 0.5 * S(x * 200 + z * 260) + 0.2 * raw), 0.004 * (j ? 1 : -1), j * 0.007 - 0.003, 0, 10, 6, [1.1, 0.2, 0.9])); return join(g).translate(0, 0.018 + k * 0.0265, 0); };
export const stick = () => join([tint(new THREE.CylinderGeometry(0.0021, 0.0028, 0.235, 6).translate(0, 0.022, 0), () => '#e0c184'), tint(new THREE.ConeGeometry(0.0021, 0.014, 6).translate(0, 0.146, 0), () => '#c9a25c')]);
/** left: how many bites are still on it, five at first. */
export const skewer = (left = 5) => join([stick(), ...Array.from({ length: left }, (_, k) => chunk(k))]);

// --- sticky rice with berries in a folded leaf
const boat = () => { const g = new THREE.PlaneGeometry(1, 1, 22, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) * 2, w = 0.038 * (1 - Math.abs(u) ** 2.6) + 0.006; p.setXYZ(i, u * 0.074, 0.032 * v * v + 0.026 * u ** 4 - 0.026, v * w); } g.computeVertexNormals(); return tint(g, (x, y, z) => (Math.abs(z) < 0.0022 ? '#b9cf74' : mix('#2f6a2c', '#6fa63e', 0.5 + 0.5 * S(x * 560 + Math.abs(z) * 240)))); };
/** tops: how many berries lie on it. */
export function sticky(eaten = 0, berry = '#a01f3c', tops = 7) {
  const k = [1, 0.84, 0.62, 0][eaten], out = [boat()], r = rng(5); if (k) { const g = new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.07 * noise(x * 0.04, y * 0.05, z * 0.04); p.setXYZ(i, (x * 0.052 * n - 0.052) * k + 0.048, y * 0.031 * n * (0.55 + 0.45 * k) - 0.017, z * 0.0295 * n * (0.7 + 0.3 * k)); } g.computeVertexNormals(); out.push(tint(g, (x, y, z) => mix(mix('#efe6d6', '#ffffff', 0.5 + noise(x, y, z)), berry, 0.16 + 0.5 * smooth(0.3, 0.9, noise(x * 0.6, y, z * 0.7) + 0.4)))); }
  const n = Math.min(tops, [7, 5, 2, 0][eaten]); for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i / 7); out.push(ball(0.0088, (x, y) => mix(berry, '#ffb0b8', smooth(0.012, 0.03, y) * 0.35), (0.036 * q * C(a) - 0.052) * k + 0.05 + (r() - 0.5) * 0.004, 0.0315 * (0.5 + 0.45 * k) * Math.sqrt(1 - q * q * 0.6) - 0.013, 0.02 * q * S(a) * k, 9, 7)); }
  if (eaten < 3) out.push(tint(new THREE.SphereGeometry(0.014, 8, 5).scale(1, 0.14, 0.5).rotateZ(0.5).translate(0.02, 0.019 * k + 0.002, 0.012), () => '#8fc45a')); return join(out);
}

/** As much of it as three fingers pick up. */
export const morsel = () => join([ball(0.0125, (x, y, z) => mix('#f4e6e0', '#c9607c', 0.4 + noise(x, y, z)), 0, 0, 0, 10, 7, [1.2, 0.8, 1]), ball(0.0075, '#a01f3c', 0.006, 0.008, 0.003)]);

// --- grilled mussels
const halfShell = (s, open) => { const g = new THREE.SphereGeometry(0.034, 18, 8, 0, TAU, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * (1 - 0.25 * Math.max(0, -z / 0.034)) * 0.8, s * p.getY(i) * 0.42, z * (z < 0 ? 0.62 : 1.2)); } g.computeVertexNormals(); const q = tint(g, (x, y, z) => mix('#1d2c46', '#86a8c8', 0.5 + 0.5 * S(Math.hypot(x, (z + 0.02) * 0.8) * 760))), inner = q.clone(); inner.scale(0.94, 0.82, 0.96).translate(0, -s * 0.0004, 0); const c = inner.attributes.color, a = new THREE.Color('#f2ecff'), b = new THREE.Color('#a9b8dc'); for (let i = 0; i < c.count; i++) { const t = new THREE.Color().copy(a).lerp(b, 0.5 + 0.5 * S(i * 0.7)); c.setXYZ(i, t.r, t.g, t.b); } return join([q, inner]).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.021)).applyMatrix4(new THREE.Matrix4().makeRotationX(-open)).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -0.021)); };
/** One shell. open: how far, in radians. meat: is there still something in it? */
export const mussel = (open = 1.0, meat = true) => join([halfShell(-1, 0), halfShell(1, open), ...(meat && open > 0.2 ? [ball(0.0175, (x, y, z) => mix('#d8641c', '#ffc46a', 0.5 + 0.5 * S(x * 260 + z * 190)), 0, -0.0015, 0.006, 14, 9, [0.86, 0.48, 1.22]), ...[0, 1, 2].map((i) => ball(0.0026, '#8fc45a', 0.007 * C(i * 2.2), 0.0072, 0.006 + 0.01 * S(i * 2.2), 5, 4, [1.6, 0.5, 1]))] : [])]);
export function mussels(eaten = 0) {
  const g = new THREE.CircleGeometry(0.068, 30).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z) / 0.068; p.setXYZ(i, x * (1 + 0.05 * S(Math.atan2(z, x) * 5)), -0.022 + 0.014 * d * d, z); } g.computeVertexNormals();
  return join([tint(g, (x, y, z) => (Math.abs(z) < 0.003 ? '#b9cf74' : mix('#2f6a2c', '#6fa63e', 0.5 + 0.5 * S(x * 420 + Math.abs(z) * 200)))), ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.5; return mussel(1.15 - i * 0.1, i >= eaten).rotateY(a + 1.57).translate(C(a) * 0.03, -0.004, -S(a) * 0.03); })]);
}

// --- a young coconut to drink from
/** stage: 0 just opened, 1 with berries, 2 with a flower and a straw. */
export function cooler(berry = '#d8283a', flower = '#c77be0', stage = 2) {
  const g = lathe([[0, -0.056], [0.03, -0.054], [0.05, -0.036], [0.058, -0.008], [0.055, 0.02], [0.045, 0.038], [0.036, 0.041], [0.033, 0.034], [0.031, 0.026]], 30), P = [tint(g, (x, y, z) => { const r = Math.hypot(x, z); return y > 0.0365 ? '#e9ecc4' : r < 0.0355 && y > 0.02 ? '#fffdf4' : mix('#5f9a34', '#a9d160', 0.45 + y * 6 + 0.14 * S(Math.atan2(z, x) * 9)); }), tint(new THREE.CircleGeometry(0.0315, 20).rotateX(-Math.PI / 2).translate(0, 0.029, 0), (x, y, z) => mix('#e6f0e4', '#ffffff', 0.5 + 0.5 * S(x * 300 + z * 200)))];
  if (stage > 1) P.push(tint(new THREE.CylinderGeometry(0.0034, 0.0034, 0.1, 8).rotateX(-0.2).translate(-0.006, 0.075, -0.006), (x, y) => (Math.floor(y * 130) % 2 ? '#e0c184' : '#c9a25c'))); if (stage) for (let i = 0; i < 4; i++) P.push(ball(0.0085, (x, y) => mix(berry, '#ffc0c8', smooth(0.03, 0.042, y) * 0.4), 0.014 * C(i * 1.5 + 0.4), 0.033, 0.014 * S(i * 1.5 + 0.4), 8, 6));
  if (stage > 1) for (let j = 0; j < 5; j++) P.push(tint(new THREE.SphereGeometry(0.012, 7, 5).scale(0.55, 0.16, 1).translate(0, 0, 0.011).rotateX(-0.35).rotateY(j * 1.2566), (x, y, z) => mix(flower, '#ffffff', 0.55 - Math.hypot(x, z) * 16)).translate(0.03, 0.046, 0.012)); if (stage > 1) P.push(ball(0.0045, '#ffd34a', 0.03, 0.049, 0.012, 6, 5)); return join(P);
}

export const soup = () => bowl('#cf5f2a', ['#ead8b4', '#8fb04a', '#d8432c', '#ead8b4'], { r: 0.072, out: '#8a4a2a', rim: '#d9a65e' }).translate(0, -0.03, 0);

// --- rice as it is found: a bound sheaf of ears
export function sheaf() {
  const P = [tint(new THREE.TorusGeometry(0.014, 0.0045, 6, 14).rotateX(Math.PI / 2).translate(0, -0.012, 0), () => '#8a6a3c')], r = rng(9);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, o = 0.011 * Math.sqrt(i / 9), b = 0.02 + 0.03 * r(), top = V(C(a) * (o + b * 0.6), 0.062, S(a) * (o + b * 0.6)), tip = V(C(a) * (o + b * 1.5), 0.045 - 0.02 * r(), S(a) * (o + b * 1.5)), c = new THREE.QuadraticBezierCurve3(V(C(a) * o, -0.01, S(a) * o), top, tip); P.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-C(a) * o * 2, -0.085, -S(a) * o * 2), V(C(a) * o, -0.01, S(a) * o), c.getPoint(0.5), tip]), 10, 0.0021, 4), (x, y) => mix('#d9c06a', '#a9b858', y * 9)));
    for (let j = 0; j < 11; j++) { const t = 0.42 + (j / 10) * 0.6, q = c.getPoint(Math.min(1, t)), s = j % 2 ? 1 : -1; P.push(ball(0.0048, mix('#d99f34', '#f4d987', r()), q.x + s * 0.005 * S(a), q.y - 0.001, q.z - s * 0.005 * C(a), 5, 4, [0.8, 1.5, 0.8])); } }
  return join(P);
}

const PLATE = { onigiri: () => riceBall(), satay: () => skewer().translate(0, -0.03, 0).rotateZ(-0.6), niao: () => sticky(), tomyam: soup, yang: () => mussels(), cooler: () => cooler(), khao: sheaf };
/** As it lies in the pouch and in the basket. */
export const plate = (id) => [PLATE[id]()];
export const isPlate = (id) => id in PLATE;
