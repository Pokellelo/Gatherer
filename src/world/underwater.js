// Life below the surface: water plants and corals, schools of small fish-like creatures, hollow rock mounds with
// glowing chambers, springs of bubbles that give a diver air, and the drifting specks that make water look like water.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tint, mix } from './gatherables.js';
import { LAKES, PLAY } from './layout.js';
import { patch, U, GLSL_COMMON } from '../render/shared.js';
import { clamp, clamp01, damp, hash2, lerp, rng, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** Which water this is: 0 lake, 1 sea, 2 dark jungle lake, 3 mountain tarn. */
export const waterKind = (x, z) => (Math.hypot(x + 640, z + 1060) < 220 ? 3 : x > 960 && z < 640 && z > 300 ? 2 : z > 1010 ? 1 : 0);
// colour seen in the distance, loss of sight per metre
const LOOK = [[[0.055, 0.42, 0.38], 0.041], [[0.030, 0.41, 0.55], 0.034], [[0.075, 0.115, 0.05], 0.105], [[0.040, 0.29, 0.45], 0.036]];

// --- hollow mounds -----------------------------------------------------------------------------------------------------
// A mound is a distance field: lumps of rock melted together, minus a chamber, two or three ways in and a skylight.
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ellip = (x, y, z, e) => { const X = (x - e[0]) / e[3], Y = (y - e[1]) / e[4], Z = (z - e[2]) / e[5], k = Math.hypot(X, Y, Z); return (k - 1) * Math.min(e[3], e[4], e[5]) * (k > 1 ? 1 : 1); };
const tube = (x, y, z, a, b, r0, r1) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], k = clamp01(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)); return Math.hypot(x - a[0] - ux * k, y - a[1] - uy * k, z - a[2] - uz * k) - lerp(r0, r1, k); };
const rough = (x, y, z) => 0.34 * Math.sin(x * 0.95 + 1.4 * Math.sin(y * 0.8 + z * 0.3)) * Math.sin(z * 1.05 + 1.2 * Math.sin(x * 0.55)) + 0.17 * Math.sin(x * 2.3 + y * 1.7) * Math.sin(z * 2.5 - y * 1.9) + 0.07 * Math.sin(x * 5.1 + z * 2.2) * Math.sin(y * 4.7 - z * 3.9);

class Mound {
  /** R: radius, H: height of the dome. */
  constructor(seed, R, H) {
    const r = rng(seed); this.R = R; this.H = H; this.reach = R * 1.55 + 1;
    this.lumps = [[0, -0.5, 0, R, H + 0.5, R * 0.92]]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.6, d = R * (0.62 + r() * 0.3), s = R * (0.34 + r() * 0.2); this.lumps.push([Math.cos(a) * d, -0.3, Math.sin(a) * d, s, H * (0.45 + r() * 0.42), s * (0.8 + r() * 0.4)]); }
    const cr = R * 0.56, ch = Math.min(3.1, H * 0.52); this.room = [0, ch * 0.42, 0, cr, ch, cr * 0.92]; this.ways = []; const a0 = r() * TAU, n = R > 8 ? 3 : 2;
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (r() - 0.5) * 0.7, b = a + (r() - 0.5) * 0.9, m = [Math.cos(a) * R * 0.66, 1.15 + r() * 0.5, Math.sin(a) * R * 0.66]; this.ways.push([[0, 1.3, 0], m, 1.5, 1.35], [m, [Math.cos(b) * R * 1.5, 1.5, Math.sin(b) * R * 1.5], 1.35, 1.75]); }
    const s = r() * TAU; this.ways.push([[Math.cos(s) * cr * 0.45, ch, Math.sin(s) * cr * 0.45], [Math.cos(s) * cr * 0.7, H + 2, Math.sin(s) * cr * 0.7], 0.95, 1.25]); this.vent = [Math.cos(s + 2.4) * cr * 0.5, 0, Math.sin(s + 2.4) * cr * 0.5]; this.finds = [0, 1, 2].map((i) => { const a = s + 3.6 + i * 1.25; return [Math.cos(a) * cr * 0.72, Math.sin(a) * cr * 0.66]; });
    this.mesh(r);
  }
  rock(x, y, z) { let d = 1e9; for (const l of this.lumps) d = smin(d, ellip(x, y, z, l), 1.6); return d + rough(x, y, z); }
  hole(x, y, z) { let d = ellip(x, y, z, this.room); for (const w of this.ways) d = smin(d, tube(x, y, z, ...w), 1.0); return d + 0.55 * rough(x * 1.3 + 4, y * 1.3, z * 1.3); }
  /** Distance to the nearest rock, negative inside it. */
  at(x, y, z) { const a = this.rock(x, y, z); if (a > 3) return a; const b = -this.hole(x, y, z), k = 0.5, h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }

  /** Surface nets: one vertex per cell that the surface passes through. */
  mesh(r) {
    const s = 0.52, E = this.R * 1.45, nx = Math.ceil((E * 2) / s), ny = Math.ceil((this.H + 3.4) / s), y0 = -2, N = nx + 1, f = new Float32Array(N * N * (ny + 1)), id = (i, j, k) => i + k * N + j * N * N, pos = [], map = new Int32Array(N * N * (ny + 1)).fill(-1), idx = [];
    for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) for (let i = 0; i <= nx; i++) f[id(i, j, k)] = this.at(i * s - E, j * s + y0, k * s - E);
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) ED.push([a, a | b]);
    for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) for (let i = 0; i < nx; i++) {
      let m = 0; const v = C.map(([a, b, c], q) => { const d = f[id(i + a, j + b, k + c)]; if (d < 0) m |= 1 << q; return d; }); if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of ED) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); n++; } map[id(i, j, k)] = pos.length / 3; pos.push((i + x / n) * s - E, (j + y / n) * s + y0, (k + z / n) * s - E);
    }
    const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let j = 1; j < ny; j++) for (let k = 1; k < nx; k++) for (let i = 1; i < nx; i++) { const o = f[id(i, j, k)] < 0;
      if (o !== f[id(i + 1, j, k)] < 0) quad(map[id(i, j - 1, k - 1)], map[id(i, j, k - 1)], map[id(i, j, k)], map[id(i, j - 1, k)], !o);
      if (o !== f[id(i, j + 1, k)] < 0) quad(map[id(i - 1, j, k - 1)], map[id(i - 1, j, k)], map[id(i, j, k)], map[id(i, j, k - 1)], !o);
      if (o !== f[id(i, j, k + 1)] < 0) quad(map[id(i - 1, j - 1, k)], map[id(i, j - 1, k)], map[id(i, j, k)], map[id(i - 1, j, k)], !o); }
    const n = pos.length / 3, nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glow = new Float32Array(n), inner = [], q = new THREE.Color(), e = 0.12, deep = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], g = V(this.at(x + e, y, z) - this.at(x - e, y, z), this.at(x, y + e, z) - this.at(x, y - e, z), this.at(x, y, z + e) - this.at(x, y, z - e)).normalize(); nor.set([g.x, g.y, g.z], i * 3); deep[i] = smooth(0.3, 2.6, -this.rock(x, y, z)); if (deep[i] > 0.75 && y > 0.3) inner.push(i); }
    // glowing colonies: where they sit, the rock around them is lit
    const spots = []; for (let t = 0; t < 400 && spots.length < 15; t++) { const i = inner[Math.floor(r() * inner.length)]; if (i === undefined) break; const p = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (spots.every((o) => o.p.distanceTo(p) > 1.9)) spots.push({ p, n: V(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) }); } this.spots = spots;
    for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], up = nor[i * 3 + 1], w = 0.5 + 0.5 * Math.sin(y * 3.1 + rough(x, y, z) * 6); for (const o of spots) glow[i] += Math.exp(-((x - o.p.x) ** 2 + (y - o.p.y) ** 2 + (z - o.p.z) ** 2) / 1.1); glow[i] = Math.min(1, glow[i]);
      q.set('#6f6a58').lerp(new THREE.Color('#9a9078'), w * 0.6).lerp(new THREE.Color('#3f5f2c'), smooth(0.35, 0.85, up) * (1 - deep[i]) * 0.85).multiplyScalar(lerp(1, 0.3, deep[i])); col.set([q.r, q.g, q.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1)); g.setIndex(idx);
    const bud = []; for (const o of spots) { const t = new THREE.Matrix4().compose(o.p, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), o.n), V(1, 1, 1)); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.05 + 0.022 * i : 0, h = 0.16 + r() * 0.2, x = Math.cos(a) * d, z = Math.sin(a) * d; bud.push(tint(new THREE.CylinderGeometry(0.008, 0.013, h, 5).translate(x, h / 2, z), () => '#2a5f5c').applyMatrix4(t), tint(new THREE.SphereGeometry(0.028 + r() * 0.016, 7, 6).translate(x, h, z), () => (r() < 0.25 ? '#ffd98a' : '#5cf5df')).applyMatrix4(t)); } }
    const B = mergeGeometries(bud); B.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(B.attributes.position.count).fill(1), 1)); this.geo = mergeGeometries([g.toNonIndexed(), B]);
  }
}

// --- plants: one metre tall, scaled by instance --------------------------------------------------------------------------
const strip = (P, w, c0, c1, twist = 0) => { const n = P.length, p = [], c = [], ix = [], q = new THREE.Color(); P.forEach((o, i) => { const t = i / (n - 1), a = twist * t + (P.a || 0), W = w(t); for (const s of [-1, 1]) { p.push(o.x + Math.cos(a) * W * s, o.y, o.z + Math.sin(a) * W * s); q.set(c0).lerp(new THREE.Color(c1), t); c.push(q.r, q.g, q.b); } if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed(); };
const line = (a, b, n, k = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(b, t); p.x += Math.sin(t * 5 + k) * 0.03 * t; return p; });
const PLANTS = {
  ribbon: () => { const r = rng(3); return Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = 0.03 + 0.016 * i, h = 0.55 + r() * 0.45, P = line(V(Math.cos(a) * d, -0.03, Math.sin(a) * d), V(Math.cos(a) * d * 2.4, h, Math.sin(a) * d * 2.4), 9, i); P.a = a + 1.5; return strip(P, (t) => 0.021 * (1 - t ** 4) + 0.002, '#27501c', '#86ad3a', r() * 2); }); },
  kelp: () => { const r = rng(5), out = []; for (let s = 0; s < 3; s++) { const a = s * 2.1, x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06, h = 0.78 + r() * 0.22, P = line(V(x, -0.03, z), V(x * 1.7, h, z * 1.7), 8, s); P.a = a; out.push(strip(P, () => 0.005, '#3b3a16', '#6e6a24')); for (let i = 1; i < 11; i++) { const t = i / 11, b = P[Math.round(t * 8)].clone(), e = i * 2.4 + s, L = 0.13 + r() * 0.05, Q = line(b, b.clone().add(V(Math.cos(e) * L, 0.06, Math.sin(e) * L)), 4, i); Q.a = e + 1.57; out.push(strip(Q, (k) => 0.019 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.15)), '#5a5a1c', '#a8963a')); } } return out; },
  feather: () => { const r = rng(7), out = []; for (let s = 0; s < 6; s++) { const a = s * 2.4, d = 0.07 * Math.sqrt(s), h = 0.55 + r() * 0.45; for (let i = 0; i < 15; i++) { const t = (i + 1) / 15; for (let k = 0; k < 4; k++) { const e = k * 1.57 + i * 0.7, L = 0.085 * (1 - t * 0.55), b = V(Math.cos(a) * d * (1 + t), h * t, Math.sin(a) * d * (1 + t)), Q = line(b, b.clone().add(V(Math.cos(e) * L, 0.05, Math.sin(e) * L)), 1); Q.a = e + 1.57; out.push(strip(Q, (q) => 0.007 * (1 - q) + 0.001, '#2c6a34', '#9bd05c')); } } } return out; },
  crocus: () => { const out = []; for (let i = 0; i < 9; i++) { const e = i * 2.4, L = 0.42, Q = line(V(0, 0, 0), V(Math.cos(e) * L, 0.28 + 0.04 * (i % 3), Math.sin(e) * L), 5); Q.a = e + 1.57; out.push(strip(Q, (k) => 0.055 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)), '#2f5d2a', '#8fb758')); } for (const [x, z, h] of [[0, 0, 0.9], [0.13, 0.08, 0.7], [-0.1, 0.12, 0.62]]) { const P = line(V(x * 0.4, 0, z * 0.4), V(x, h, z), 4); out.push(strip(P, () => 0.008, '#4d6a2e', '#9fb56a')); for (let j = 0; j < 7; j++) { const e = j * 0.898, Q = line(V(x, h, z), V(x + Math.cos(e) * 0.12, h + 0.08, z + Math.sin(e) * 0.12), 3); Q.a = e + 1.57; out.push(strip(Q, (k) => 0.036 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.2)), '#ffe9a0', '#f4a6d8')); } } return out; },
  fan: () => { const r = rng(11), out = [], grow = (p, a, L, w, n) => { const e = p.clone().add(V(Math.sin(a) * L, Math.cos(a) * L, (r() - 0.5) * 0.03)), P = line(p, e, 2); const g = new THREE.CylinderGeometry(w * 0.75, w, L, 5); g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(e).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), e.clone().sub(p).normalize()), V(1, 1, 0.6))); void P; out.push(tint(g, (x, y) => mix('#c9c0c0', '#ffffff', y))); if (n) for (const s of n > 3 ? [-0.62, -0.05, 0.6] : [-0.42, 0.4]) grow(e, a + s * (0.8 + r() * 0.5), L * (0.72 + r() * 0.16), w * 0.72, n - 1); }; grow(V(0, -0.02, 0), 0, 0.2, 0.026, 5); return out; },
  brain: () => { const g = new THREE.SphereGeometry(0.62, 30, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.045 * Math.sin(x * 17 + 3 * Math.sin(z * 9)) * Math.sin(z * 15 + 2 * Math.sin(y * 11)); p.setXYZ(i, x * k, Math.max(-0.12, y * 0.95 * k), z * k); } g.computeVertexNormals(); return [tint(g, (x, y, z) => mix('#8c8c8c', '#ffffff', 0.5 + 0.5 * Math.sin(x * 17 + 3 * Math.sin(z * 9)) * Math.sin(z * 15 + 2 * Math.sin(y * 11))))]; },
  pipes: () => { const r = rng(17), out = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.1 + 0.02 * i : 0, h = 0.45 + r() * 0.55, R = 0.055 + r() * 0.03, g = new THREE.LatheGeometry([[R * 0.7, 0], [R * 0.95, h * 0.5], [R * 1.1, h * 0.95], [R * 1.05, h], [R * 0.75, h * 0.97], [R * 0.6, h * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 12); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-Math.cos(a) * 0.25).multiply(new THREE.Matrix4().makeRotationX(Math.sin(a) * 0.25)).setPosition(Math.cos(a) * d, -0.02, Math.sin(a) * d)); out.push(tint(g, (x, y) => mix('#9a9a9a', '#ffffff', y))); } return out; },
  stone: () => { const g = new THREE.IcosahedronGeometry(0.7, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.42 * rough(x * 2.4 + 5, y * 2.4, z * 2.4); p.setXYZ(i, x * k * 1.15, y * k * 0.75 + 0.12, z * k); } g.computeVertexNormals(); const n = g.attributes.normal; let i = 0; return [tint(g, (x, y, z) => mix(mix('#6b665a', '#948b78', 0.5 + 1.4 * rough(x * 5, y * 5, z * 5)), '#4d6b30', smooth(0.45, 0.9, n.getY(i++)) * 0.9))]; },
  lamp: () => { const r = rng(23), out = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, d = 0.05 * Math.sqrt(i), h = 0.5 + r() * 0.5, P = line(V(Math.cos(a) * d, -0.02, Math.sin(a) * d), V(Math.cos(a) * d * 3, h, Math.sin(a) * d * 3), 6, i), e = P[6]; P.a = a; out.push(strip(P, () => 0.006, '#20301a', '#49683a'), tint(new THREE.SphereGeometry(0.03, 8, 7).scale(1, 1.7, 1).translate(e.x, e.y + 0.02, e.z), () => '#b4ffd8')); } return out; },
};
const KEYS = Object.keys(PLANTS), STIFF = new Set(['brain', 'stone', 'pipes']), TONES = { fan: ['#d2334a', '#e8743a', '#8b3fb0', '#e2a33c'], brain: ['#a8a04a', '#c98a5a', '#7fa36a'], pipes: ['#d8b53c', '#a06ad0', '#d8684c'] };
// [plant, weight, lowest and tallest in metres]
const GROWS = [
  [['ribbon', 6, 0.9, 3.4], ['feather', 4, 0.5, 1.3], ['crocus', 2.2, 0.35, 0.7], ['stone', 1.5, 0.5, 1.7]],
  [['fan', 3.2, 0.7, 1.7], ['kelp', 2.4, 2, 7], ['brain', 2, 0.4, 1.5], ['pipes', 2.2, 0.5, 1.3], ['ribbon', 2, 0.5, 1.5], ['stone', 1, 0.5, 2.2]],
  [['lamp', 3.2, 0.7, 1.9], ['ribbon', 2.4, 0.9, 3], ['feather', 2, 0.5, 1.1], ['stone', 1.6, 0.5, 1.6]],
  [['kelp', 2.6, 2, 7.5], ['crocus', 2.6, 0.4, 0.8], ['feather', 3, 0.5, 1.4], ['stone', 2, 0.6, 2.2]],
];

// --- small swimmers, one unit long, nose at +z ----------------------------------------------------------------------------
const body = (W, H, L, f, seg = 12) => { const g = new THREE.SphereGeometry(0.5, seg, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), t = 0.5 - z, k = f(t); p.setXYZ(i, p.getX(i) * W * k, p.getY(i) * H * k, z * L); } g.computeVertexNormals(); return g; };
const fin = (pts, c) => { const g = new THREE.BufferGeometry(), v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return tint(g, c); };
const eyes = (x, y, z, r, c = '#0c0c10') => [-1, 1].flatMap((s) => [tint(new THREE.SphereGeometry(r, 7, 6).translate(x * s, y, z), () => '#e8e6d0'), tint(new THREE.SphereGeometry(r * 0.72, 7, 6).translate(x * s * 1.06 + s * r * 0.4, y, z + r * 0.1), () => c)]);
const FISH = {
  leaf: { n: 16, len: [0.17, 0.27], v: 1.1, build: () => [tint(body(0.34, 0.62, 0.66, (t) => 1 - 0.35 * t), (x, y, z) => mix(mix('#dfe9c4', '#4f8a2c', y * 4 + 0.45), '#2c5a1c', Math.abs(Math.sin(z * 21)) > 0.9 ? 0.6 : 0)), ...eyes(0.11, 0.05, 0.22, 0.032), fin([[0, 0.02, -0.28], [0, 0.26, -0.5], [0, 0.1, -0.44], [0, 0, -0.52], [0, -0.1, -0.44], [0, -0.24, -0.5]], (x, y) => mix('#4f8a2c', '#c9e06a', Math.abs(y) * 4)), fin([[0, 0.14, 0.14], [0, 0.44, -0.02], [0, 0.4, -0.16], [0, 0.12, -0.22]], (x, y) => mix('#4f8a2c', '#d6ec7c', y * 2.4)), fin([[0, -0.14, 0.06], [0, -0.32, -0.1], [0, -0.1, -0.14]], () => '#9cc24a')] },
  ribbon: { n: 7, len: [0.36, 0.6], v: 0.8, build: () => [tint(body(0.2, 0.34, 0.56, (t) => 1 - 0.5 * t), (x, y, z) => (Math.sin(z * 24 + 1) > 0.15 ? '#ff7a22' : '#fff3dc')), ...eyes(0.06, 0.035, 0.2, 0.022), fin([[0, 0.02, -0.2], [0, 0.16, -0.42], [0, 0.08, -0.72], [0, 0.13, -1.05], [0, 0, -0.5], [0, -0.12, -0.98], [0, -0.08, -0.66], [0, -0.14, -0.4]], (x, y, z) => mix('#ff7a22', '#ffe2b8', -z)), fin([[0, 0.08, 0.16], [0, 0.3, 0.02], [0, 0.22, -0.2], [0, 0.05, -0.2]], () => '#ffb15c'), ...[-1, 1].map((s) => fin([[0.05 * s, -0.02, 0.1], [0.24 * s, -0.1, -0.02], [0.2 * s, -0.08, -0.14]], () => '#ffd9a0'))] },
  lantern: { n: 12, len: [0.13, 0.22], v: 0.6, glow: true, build: () => [tint(body(0.62, 0.56, 0.5, (t) => 1 - 0.55 * t * t).translate(0, 0, 0.2), (x, y) => mix('#0f2a33', '#2b5f63', y * 3 + 0.4)), ...eyes(0.13, 0.07, 0.36, 0.035, '#9ffff0'), fin([[0, 0.05, 0.0], [0, 0.13, -0.25], [0, 0.03, -0.55], [0, -0.03, -0.55], [0, -0.13, -0.25], [0, -0.05, 0.0]], () => '#1d5a5c'), tint(new THREE.SphereGeometry(0.085, 9, 8).translate(0, 0, -0.56), () => '#c4fff2')] },
  carp: { n: 3, len: [0.75, 1.1], v: 0.55, build: () => [tint(body(0.36, 0.42, 0.72, (t) => 1 - 0.42 * t, 16), (x, y, z) => mix(mix('#b99a5c', '#5a5228', y * 5 + 0.3), '#8fa24a', Math.max(0, Math.sin(z * 40) * Math.sin(y * 46 + x * 30)) * 0.5)), ...eyes(0.12, 0.05, 0.25, 0.021), fin([[0, 0.02, -0.28], [0, 0.17, -0.5], [0, 0.03, -0.43], [0, -0.16, -0.5]], () => '#8a6a34'), ...Array.from({ length: 9 }, (_, i) => fin([[0, 0.15, 0.16 - i * 0.045], [0.02 * (i % 2 ? 1 : -1), 0.27 + 0.03 * Math.sin(i * 2), 0.1 - i * 0.045], [0, 0.14, 0.11 - i * 0.045]], () => (i % 2 ? '#6f9a34' : '#4d7a28'))), ...[-1, 1].map((s) => fin([[0.12 * s, -0.06, 0.14], [0.3 * s, -0.14, 0.0], [0.14 * s, -0.08, -0.02]], () => '#a07a3c'))] },
};
const LIVES = [['leaf', 'leaf', 'carp', 'leaf'], ['ribbon', 'leaf', 'ribbon', 'ribbon'], ['lantern', 'lantern', 'carp', 'lantern'], ['lantern', 'carp', 'leaf', 'lantern']];

const CELL = 8, SEE = 46, MAXP = 700, BUB = 200;
export class Depths {
  constructor(world) {
    this.world = world; this.group = new THREE.Group(); this.cells = new Map(); this.last = V(1e9); this.t = 0; this.breath = 0; this.near = false; world.depths = this;
    const sway = /* glsl */ `#ifdef USE_INSTANCING
      { vec3 o = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float t = max(0.0, position.y), sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
        vec2 w = vec2(sin(uTime * 0.8 + o.x * 0.35 + t * 2.6), cos(uTime * 0.63 + o.z * 0.4 + t * 2.1)) * 0.16 + vec2(0.10, 0.05) * sin(uTime * 0.21 + o.x * 0.05); vec2 away = o.xz - uPlayer.xz; float al = length(away), py = o.y + t * sy - uPlayer.y - 1.0;
        w += away / max(al, 0.05) * 0.55 * smoothstep(1.3, 0.2, al) * smoothstep(1.3, 0.4, abs(py)); w *= t * t * sy / sx; float c = instanceMatrix[0].x / sx, s = -instanceMatrix[0].z / sx; transformed.xz += vec2(w.x * c - w.y * s, w.x * s + w.y * c); }
      #endif`;
    const grain = 'diffuseColor.rgb *= 0.72 + 0.56 * texture2D(uNoiseTex, vWPos.xz * 0.9 + vWPos.y * 0.7).r;', lit = 'outgoingLight += diffuseColor.rgb * 0.06;', mk = (o) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), o);
    const soft = mk({ vertex: sway, diffuse: grain, final: lit }), hard = mk({ diffuse: grain, final: lit }), lamp = mk({ vertex: sway, final: 'outgoingLight += diffuseColor.rgb * (0.05 + 2.2 * smoothstep(0.55, 0.9, diffuseColor.g) * (0.75 + 0.25 * sin(uTime * 1.3 + vWPos.x)));' });
    this.plants = KEYS.map((k) => { const m = new THREE.InstancedMesh(mergeGeometries(PLANTS[k]().map((g) => { g.computeVertexNormals?.(); return g; })), k === 'lamp' ? lamp : STIFF.has(k) ? hard : soft, MAXP); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3).fill(1), 3); m.receiveShadow = true; m.castShadow = STIFF.has(k); m.frustumCulled = false; m.count = 0; this.group.add(m); return m; });
    this.caves(); this.fishes(); this.bubbles(); this.specks(); world.noReflect?.push?.(this.group);
  }

  // --- caves ---
  caves() {
    const d = this.world.data, shapes = [new Mound(5, 9.5, 7.2), new Mound(19, 8.6, 6.4), new Mound(31, 7.2, 5.2)], ks = d.gen.karsts; this.list = [];
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { vertexPars: 'attribute float aGlow; varying float vGlow; varying vec3 vON;', vertex: 'vGlow = aGlow; vON = normal;', fragPars: 'varying float vGlow; varying vec3 vON;',
      diffuse: 'vec3 w3 = abs(vON); w3 /= w3.x + w3.y + w3.z; vec4 n3 = texture2D(uNoiseTex, vWPos.zy * 0.16) * w3.x + texture2D(uNoiseTex, vWPos.xz * 0.16) * w3.y + texture2D(uNoiseTex, vWPos.xy * 0.16) * w3.z; vec4 m3 = texture2D(uNoiseTex, vWPos.zy * 0.7) * w3.x + texture2D(uNoiseTex, vWPos.xz * 0.7) * w3.y + texture2D(uNoiseTex, vWPos.xy * 0.7) * w3.z; if (vGlow < 0.995) diffuseColor.rgb *= (0.5 + 1.0 * n3.r) * (0.55 + 0.9 * m3.r);',
      final: 'float pg = 0.8 + 0.2 * sin(uTime * 0.9 + vWPos.x * 0.7 + vWPos.z); if (vGlow > 0.995) outgoingLight += diffuseColor.rgb * 1.5 * pg * step(0.45, diffuseColor.g); else outgoingLight += (diffuseColor.rgb * 9.0 + 0.05) * vec3(0.16, 0.95, 0.80) * vGlow * pg;' });
    // a mound wants a level bed: mouths must not be buried, so the flattest few of many places are used
    const site = (L, want, kind, shape, n, seed) => { const S = shapes[shape], found = [];
      for (let i = 0; i < 1600; i++) { const x = L[0] + (hash2(i, seed, 1) - 0.5) * 2 * L[2], z = L[1] + (hash2(i, seed, 2) - 0.5) * 2 * L[3], lv = d.waterLevel(x, z), dep = lv - d.height(x, z); if (dep < want || dep > want + 9 || lv < -1) continue;
        let bad = 0; for (let q = 0; q < 16 && bad < 1.5; q++) { const a = q * 0.785, r = S.R * (q < 8 ? 0.9 : 1.5), h = lv - d.height(x + Math.cos(a) * r, z + Math.sin(a) * r); bad = Math.max(bad, dep - h, (h - dep) * 0.5); } if (bad < 1.5 && !ks.some((k) => Math.hypot(k.x - x, k.z - z) < k.R + S.R * 1.6)) found.push([bad, x, z, lv, dep, i]); }
      let got = 0; for (const [, x, z, lv, dep, i] of found.sort((a, b) => a[0] - b[0])) { if (got >= n) break; if (this.list.some((c) => Math.hypot(c.x - x, c.z - z) < 70)) continue;
        const rot = hash2(i, seed, 3) * TAU, m = new THREE.Mesh(S.geo, mat); m.position.set(x, lv - dep, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; this.group.add(m); this.list.push({ S, x, y: lv - dep, z, c: Math.cos(rot), s: Math.sin(rot), m, kind, lv }); got++; } };
    const [A, D, T] = LAKES; site([A.x, A.z, A.rx * 0.8, A.rz * 0.8], 10.5, 0, 0, 3, 11); site([D.x, D.z, D.rx * 0.8, D.rz * 0.8], 7.2, 2, 2, 1, 23); site([T.x, T.z, T.rx * 0.7, T.rz * 0.7], 12, 3, 1, 2, 31); site([420, 1290, 480, 110], 10.5, 1, 0, 2, 47); site([-500, 1300, 420, 120], 10.5, 1, 1, 2, 53);
    this.vents = this.list.map((c) => { const [x, z] = this.out(c, c.S.vent[0], c.S.vent[2]); return { x, z, y: d.height(x, z), h: 2.5, R: 1.3 }; });
  }
  /** From a mound's own space to the world. */
  out(c, x, z) { return [c.x + x * c.c + z * c.s, c.z - x * c.s + z * c.c]; }
  /** Distance to the rock of any mound, and which one. */
  dist(x, y, z) { let best = 1e9; for (const c of this.list) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > (c.S.reach + 2) ** 2) continue; const q = c.S.at(dx * c.c - dz * c.s, y - c.y, dx * c.s + dz * c.c); if (q < best) { best = q; this.hitC = c; } } return best; }
  inside(p) { return this.list.some((c) => { const dx = p.x - c.x, dz = p.z - c.z; return dx * dx + dz * dz < (c.S.R * 0.8) ** 2 && p.y < c.y + c.S.H * 0.8 && c.S.rock(dx * c.c - dz * c.s, p.y - c.y, dx * c.s + dz * c.c) < -0.8; }); }
  /** Keeps a ball of radius r out of the rock; p is moved. */
  push(p, r) { for (let i = 0; i < 3; i++) { const d = this.dist(p.x, p.y, p.z); if (d >= r) return i > 0; const e = 0.08, g = V(this.dist(p.x + e, p.y, p.z) - this.dist(p.x - e, p.y, p.z), this.dist(p.x, p.y + e, p.z) - this.dist(p.x, p.y - e, p.z), this.dist(p.x, p.y, p.z + e) - this.dist(p.x, p.y, p.z - e)); if (g.lengthSq() < 1e-9) return true; p.addScaledVector(g.normalize(), Math.min(0.5, r - d)); } return true; }
  /** How far one can look from p along d before rock gets in the way. */
  free(p, d, far) { if (this.dist(p.x, p.y, p.z) > far + 12) return far; for (let t = 0.3; t < far;) { const q = this.dist(p.x + d.x * t, p.y + d.y * t, p.z + d.z * t); if (q < 0.26) return Math.max(0.5, t - 0.1); t += Math.max(0.12, Math.min(1, q * 0.7)); } return far; }
  /** Air from a spring of bubbles at this point? */
  air(x, y, z) { for (const v of this.vents) if (Math.hypot(v.x - x, v.z - z) < v.R && y > v.y - 0.5 && y < v.y + v.h + 1) return true; for (const v of this.springs || []) if (Math.hypot(v.x - x, v.z - z) < v.R && y > v.y - 0.5) return true; return false; }
  /** Springs on the open lake bed, at most one in every 46 m square. */
  spring(i, j) { const x = (i + 0.15 + 0.7 * hash2(i, j, 71)) * 46, z = (j + 0.15 + 0.7 * hash2(i, j, 72)) * 46, d = this.world.data; if (hash2(i, j, 73) > 0.62 || Math.abs(x) > PLAY || Math.abs(z) > PLAY) return null; const y = d.height(x, z), h = d.waterLevel(x, z) - y; if (h < 4 || this.dist(x, y + 1, z) < 1.5) return null; return { x, y, z, h, R: 1.1 }; }

  // --- what can be gathered down here: calls add(id, x, z, y) ---
  finds(add) {
    const d = this.world.data; for (const c of this.list) for (const [i, [x, z]] of c.S.finds.entries()) { const [X, Z] = this.out(c, x, z); add(i < 2 ? 'muk' : 'hoi', X, Z, d.height(X, Z) - 0.02); }
    const S = 19, N = Math.floor(PLAY / S); for (let j = -N; j < N; j++) for (let i = -N; i < N; i++) { const h = (k) => hash2(i, j, k); if (h(121) > 0.42) continue; const x = (i + h(122)) * S, z = (j + h(123)) * S, y = d.height(x, z), dep = d.waterLevel(x, z) - y; if (dep < 2 || dep > 15 || d.slope(x, z) > 0.8 || this.dist(x, y + 0.3, z) < 0.7) continue; add(h(124) < (waterKind(x, z) === 1 ? 0.62 : waterKind(x, z) === 0 ? 0.45 : 0.15) ? 'sarai' : 'hoi', x, z, y); }
  }

  // --- plants ---
  cell(i, j) {
    const key = i + j * 4096; let c = this.cells.get(key); if (c) return c; if (this.cells.size > 1500) this.cells.clear(); c = []; const d = this.world.data, mx = (i + 0.5) * CELL, mz = (j + 0.5) * CELL;
    if (d.waterLevel(mx, mz) - d.height(mx, mz) > 0.9) { const kind = waterKind(mx, mz), G = GROWS[kind], sum = G.reduce((a, g) => a + g[1], 0), lush = smooth(0.25, 0.75, 0.5 + 0.5 * Math.sin(mx * 0.06 + 2 * Math.sin(mz * 0.045)) * Math.sin(mz * 0.07)), n = Math.round(lerp(3, 17, lush));
      for (let k = 0; k < n; k++) { const h = (s) => hash2(i * 31 + k, j * 17 - k, 130 + s), a = h(0) * TAU, cl = h(1) < 0.7 ? 1.9 : 4, x = mx + (hash2(i, j, 140 + (k % 3)) - 0.5) * 6 + Math.cos(a) * cl * h(2), z = mz + (hash2(i, j, 144 + (k % 3)) - 0.5) * 6 + Math.sin(a) * cl * h(2), y = d.height(x, z), dep = d.waterLevel(x, z) - y; if (dep < 1.1 || d.slope(x, z) > 1.3) continue; let w = h(3) * sum, g = G[0]; for (const q of G) if ((w -= q[1]) <= 0) { g = q; break; }
        const H = Math.min(lerp(g[2], g[3], h(4) ** 1.6), dep - 0.4); if (H < g[2] * 0.6 || this.dist(x, y + 0.4, z) < 0.35) continue; const tall = g[0] === 'ribbon' || g[0] === 'kelp' || g[0] === 'lamp', wide = tall ? lerp(0.8, 1.35, h(5)) * (g[0] === 'kelp' ? 2.2 : 1.25) : H, q = new THREE.Color(TONES[g[0]] ? TONES[g[0]][Math.floor(h(6) * TONES[g[0]].length)] : '#ffffff').multiplyScalar(lerp(0.75, 1.15, h(7))); c.push([KEYS.indexOf(g[0]), x, y, z, wide, H, h(8) * TAU, q.r, q.g, q.b]); } }
    this.cells.set(key, c); return c;
  }
  lay(f) {
    const n = KEYS.map(() => 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(), Y = V(0, 1, 0);
    for (let j = Math.floor((f.z - SEE) / CELL); j <= Math.floor((f.z + SEE) / CELL); j++) for (let i = Math.floor((f.x - SEE) / CELL); i <= Math.floor((f.x + SEE) / CELL); i++) { if (Math.hypot((i + 0.5) * CELL - f.x, (j + 0.5) * CELL - f.z) > SEE) continue; for (const p of this.cell(i, j)) { const k = p[0]; if (n[k] >= MAXP) continue; const m = this.plants[k]; M.compose(P.set(p[1], p[2], p[3]), Q.setFromAxisAngle(Y, p[6]), S.set(p[4], p[5], p[4])).toArray(m.instanceMatrix.array, n[k] * 16); m.instanceColor.array.set([p[7], p[8], p[9]], n[k] * 3); n[k]++; } }
    this.plants.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    this.springs = []; for (let j = Math.floor((f.z - 60) / 46); j <= Math.floor((f.z + 60) / 46); j++) for (let i = Math.floor((f.x - 60) / 46); i <= Math.floor((f.x + 60) / 46); i++) { const s = this.spring(i, j); if (s) this.springs.push(s); }
    this.near = n.some(Boolean); this.fillBubbles(f);
  }

  // --- fish ---
  fishes() {
    const mk = (glow) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { vertexPars: 'attribute vec2 aSwim;', vertex: 'float tz = 0.5 - position.z; transformed.x += sin(aSwim.x - tz * 5.0) * 0.11 * tz * tz;', final: glow ? 'outgoingLight += diffuseColor.rgb * 2.6 * smoothstep(0.6, 0.95, diffuseColor.g);' : 'outgoingLight += diffuseColor.rgb * 0.08;' }), M = [mk(false), mk(true)];
    this.kinds = {}; for (const k in FISH) { const F = FISH[k], g = mergeGeometries(F.build()), m = new THREE.InstancedMesh(g, M[F.glow ? 1 : 0], F.n * 4); g.setAttribute('aSwim', (m.sw = new THREE.InstancedBufferAttribute(new Float32Array(F.n * 8), 2))); m.frustumCulled = false; m.count = 0; this.group.add(m); this.kinds[k] = m; } this.schools = [];
  }
  /** A new school somewhere in the water around f. */
  spawn(f) {
    const d = this.world.data, a = Math.random() * TAU, r = 14 + Math.random() * 24, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, lv = d.waterLevel(x, z), y = d.height(x, z), dep = lv - y; if (dep < 1.5 || this.dist(x, y + dep * 0.5, z) < 1.4) return; const k = LIVES[waterKind(x, z)][Math.floor(Math.random() * 4)], F = FISH[k]; if (this.schools.filter((s) => s.k === k).length >= 4 || (k === 'carp' && dep < 2.4)) return;
    const c = V(x, lerp(y + 0.5, lv - 0.5, 0.2 + Math.random() * 0.5), z); this.schools.push({ k, F, c, to: c.clone(), t: 0, fish: Array.from({ length: F.n }, () => ({ p: c.clone().add(V((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 2.4)), v: V(Math.random() - 0.5, 0, Math.random() - 0.5), L: lerp(...F.len, Math.random()), ph: Math.random() * 6, o: V((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 2), y: 0 })) });
  }
  swim(dt, f, player) {
    const d = this.world.data, here = player.swimming || player.depth > 0.3, scare = here ? 2.2 + Math.min(2.6, player.speed) : 0, px = player.pos.x, py = player.pos.y + 1, pz = player.pos.z, n = {}; if (this.near && this.schools.length < 7 && Math.random() < dt * 3) this.spawn(f);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = V();
    this.schools = this.schools.filter((s) => {
      if (Math.hypot(s.c.x - f.x, s.c.z - f.z) > 62) return false; s.t -= dt; if (s.t < 0 || s.c.distanceTo(s.to) < 1) { s.t = 5 + Math.random() * 7; for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, r = 5 + Math.random() * 11, x = s.c.x + Math.cos(a) * r, z = s.c.z + Math.sin(a) * r, y = d.height(x, z), lv = d.waterLevel(x, z); if (lv - y > 1.3 && this.dist(x, (y + lv) / 2, z) > 1.2) { s.to.set(x, lerp(y + 0.5, lv - 0.45, Math.random() * 0.8), z); break; } } }
      const to = s.to.clone().sub(s.c); s.c.addScaledVector(to.normalize(), s.F.v * 0.7 * dt); const m = this.kinds[s.k];
      for (const o of s.fish) {
        const p = o.p, v = o.v, w = s.F.v, ax = s.c.x + o.o.x - p.x, ay = s.c.y + o.o.y - p.y, az = s.c.z + o.o.z - p.z; v.x += (ax * 0.9 + Math.sin(this.t * 0.9 + o.ph * 3) * 0.5) * dt; v.y += (ay * 1.1 + Math.sin(this.t * 0.7 + o.ph) * 0.15) * dt; v.z += (az * 0.9 + Math.cos(this.t * 0.8 + o.ph * 2) * 0.5) * dt;
        const fx = p.x - px, fy = p.y - py, fz = p.z - pz, q = Math.hypot(fx, fy, fz); let lim = w * 1.5; if (q < scare) { const k = (26 * (1 - q / scare)) / Math.max(q, 0.1); v.x += fx * k * dt; v.y += fy * k * 0.6 * dt; v.z += fz * k * dt; o.fear = 1; } o.fear = Math.max(0, (o.fear || 0) - dt * 0.8); lim += o.fear * 3.2;
        const gy = d.height(p.x, p.z) + 0.18, lv = d.waterLevel(p.x, p.z) - 0.16; if (p.y < gy + 0.25) v.y += 5 * dt; if (p.y > lv - 0.2) v.y -= 5 * dt; const sp = v.length(); if (sp > lim) v.multiplyScalar(1 - (1 - lim / sp) * damp(5, dt)); else v.multiplyScalar(1 - 0.35 * dt); p.addScaledVector(v, dt); if (lv - gy < 0.3) { v.x += ax * dt * 4; v.z += az * dt * 4; } p.y = clamp(p.y, Math.min(gy, lv), lv); if (this.list.length) this.push(p, 0.12 + o.L * 0.3);
        const ty = Math.atan2(v.x, v.z); o.y += Math.atan2(Math.sin(ty - o.y), Math.cos(ty - o.y)) * damp(5 + o.fear * 6, dt); o.ph += dt * (4 + sp * 9) * (0.24 / Math.max(0.2, o.L)) ** 0.5; const i = n[s.k] = (n[s.k] ?? -1) + 1; if (i >= m.instanceMatrix.count) continue;
        M.compose(p, Q.setFromEuler(E.set(-Math.atan2(v.y, Math.hypot(v.x, v.z) + 0.3) * 0.7, o.y, 0)), S.setScalar(o.L)).toArray(m.instanceMatrix.array, i * 16); m.sw.array[i * 2] = o.ph; }
      return true; });
    for (const k in this.kinds) { const m = this.kinds[k]; m.count = (n[k] ?? -1) + 1; m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = m.sw.needsUpdate = true; }
  }

  // --- bubbles: rising on their own in the shader. a: x, y, z, height to rise. b: start time (or phase), size, speed, 1 = endless ---
  bubbles() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.bA = new THREE.InstancedBufferAttribute(new Float32Array(BUB * 4), 4); this.bB = new THREE.InstancedBufferAttribute(new Float32Array(BUB * 4), 4); g.setAttribute('a', this.bA); g.setAttribute('b', this.bB); g.instanceCount = BUB; this.bNext = 0; for (let i = 0; i < BUB; i++) this.bB.setXYZW(i, -1e3, 0, 1, 0);
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `${GLSL_COMMON}\nattribute vec4 a; attribute vec4 b; varying vec2 q; varying float k; varying vec3 w; void main(){ q = position.xy; float y = b.w > 0.5 ? mod(uTime * b.z + b.x, a.w) : (uTime - b.x) * b.z; k = step(0.0, y) * step(y, a.w) * smoothstep(0.0, 0.25, y) * step(0.0001, b.y); float s = b.y * (0.7 + 0.6 * y / max(a.w, 0.1)) * k; w = a.xyz + vec3(sin(y * 5.0 + b.x * 9.0) * 0.07 * min(1.0, y), y, cos(y * 4.3 + b.x * 7.0) * 0.07 * min(1.0, y)); vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * s * vec2(1.0, 0.86); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `${GLSL_COMMON}\nvarying vec2 q; varying float k; varying vec3 w; void main(){ float r = length(q); if (r > 1.0 || k < 0.01) discard; float rim = smoothstep(0.55, 0.95, r) * smoothstep(1.0, 0.94, r), hi = smoothstep(0.34, 0.12, length(q - vec2(-0.35, 0.42))); gl_FragColor = vec4(aerial(vec3(0.62, 0.92, 0.95) * (uLum + 0.02) * (0.6 + rim * 0.9 + hi * 2.0), w), clamp(0.10 + rim * 0.75 + hi, 0.0, 1.0)); }` });
    this.bub = new THREE.Mesh(g, m); this.bub.frustumCulled = false; this.bub.renderOrder = 64; this.group.add(this.bub);
  }
  fillBubbles(f) { // endless ones fill the first 140 slots, breath the rest
    let i = 0; const src = [...this.vents, ...(this.springs || [])].map((v) => [Math.hypot(v.x - f.x, v.z - f.z), v]).filter((o) => o[0] < 70).sort((a, b) => a[0] - b[0]).slice(0, 5); for (const [, v] of src) for (let k = 0; k < 28 && i < 140; k++, i++) { const a = hash2(k, 7, 3) * TAU, r = 0.42 * Math.sqrt(hash2(k, 8, 3)); this.bA.setXYZW(i, v.x + Math.cos(a) * r, v.y, v.z + Math.sin(a) * r, v.h); this.bB.setXYZW(i, hash2(k, 9, 3) * 40, 0.018 + 0.05 * hash2(k, 10, 3) ** 2, 0.7 + 0.7 * hash2(k, 11, 3), 1); } for (; i < 140; i++) this.bB.setXYZW(i, 0, 0, 1, 0); this.bA.needsUpdate = this.bB.needsUpdate = true;
  }
  /** n bubbles from p that rise to height top. */
  puff(p, n, top, big = 1) { for (let k = 0; k < n; k++) { const i = 140 + (this.bNext++ % (BUB - 140)); this.bA.setXYZW(i, p.x + (Math.random() - 0.5) * 0.14 * big, p.y + Math.random() * 0.1, p.z + (Math.random() - 0.5) * 0.14 * big, Math.max(0.05, top - p.y)); this.bB.setXYZW(i, U.uTime.value + k * 0.045 * Math.random(), (0.012 + Math.random() * 0.03) * big, 0.9 + Math.random() * 0.6, 0); } this.bA.needsUpdate = this.bB.needsUpdate = true; }

  // --- specks and shafts of light, only while the camera is under ---
  specks() {
    const N = 260, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(() => Math.random()), 4)); g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `${GLSL_COMMON}\nattribute vec4 a; varying vec2 q; varying float k; void main(){ q = position.xy; const float L = 15.0; vec3 o = a.xyz * L + vec3(sin(uTime * 0.13 + a.w * 9.0), uTime * 0.05 * (a.w - 0.4), cos(uTime * 0.11 + a.w * 7.0)) * 0.9, w = cameraPosition + mod(o - cameraPosition, L) - L * 0.5; vec4 v = viewMatrix * vec4(w, 1.0); k = smoothstep(7.4, 4.0, length(v.xyz)) * smoothstep(0.35, 0.9, -v.z) * step(w.y, uUnder.y - 0.05); v.xy += position.xy * (0.006 + 0.011 * a.w * a.w); gl_Position = projectionMatrix * v; }`, fragmentShader: `${GLSL_COMMON}\nvarying vec2 q; varying float k; void main(){ float d = dot(q, q); if (d > 1.0) discard; gl_FragColor = vec4(mix(uWaterCol, vec3(0.9, 1.0, 0.92) * uLum, 0.55), (1.0 - d) * 0.42 * k); }` });
    this.snow = new THREE.Mesh(g, m); const R = 16, h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(R * 4).map(() => Math.random()), 4)); h.instanceCount = R;
    const n = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `${GLSL_COMMON}\nattribute vec4 a; varying vec2 q; varying float k; varying vec3 w; void main(){ q = vec2(position.x * 2.0, position.y); const float L = 34.0; vec2 o = cameraPosition.xz + mod(a.xy * L - cameraPosition.xz, L) - L * 0.5; float D = 13.0; vec3 dir = normalize(vec3(uSunDir.x * 0.55, uSunDir.y, uSunDir.z * 0.55)), top = vec3(o.x, uUnder.y, o.y), side = normalize(cross(dir, cameraPosition - top)); w = top - dir * (1.0 - position.y) * D + side * position.x * mix(0.7, 2.6, a.z) * (1.3 - 0.5 * position.y); k = smoothstep(17.0, 9.0, distance(o, cameraPosition.xz)) * smoothstep(1.5, 4.0, distance(o, cameraPosition.xz)) * (0.5 + 0.5 * sin(uTime * (0.25 + a.w * 0.3) + a.w * 20.0)) * bakedSun(top); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, fragmentShader: `${GLSL_COMMON}\nvarying vec2 q; varying float k; varying vec3 w; void main(){ float e = 1.0 - abs(q.x); gl_FragColor = vec4(uWaterCol * min(vec3(1.0), uSunCol * 0.4) * vec3(1.6, 1.15, 1.0) * e * e * q.y * q.y * k * 0.55 * smoothstep(0.0, 0.5, w.y - groundHeight(w.xz)), 1.0); }` });
    this.rays = new THREE.Mesh(h, n); for (const [i, o] of [this.snow, this.rays].entries()) { o.frustumCulled = false; o.renderOrder = 66 + i; o.visible = false; this.group.add(o); }
  }

  /** eye: where the camera is. Tells every material whether it is being looked at through water. */
  look(eye) { const lv = this.world.data.waterLevel(eye.x, eye.z), on = eye.y < lv && lv - this.world.data.height(eye.x, eye.z) > 0.2, L = LOOK[waterKind(eye.x, eye.z)]; U.uUnder.value.set(on ? 1 : 0, lv, L[1], 0); U.uWaterCol.value.setRGB(...L[0]).multiply(U.uLum.value).multiplyScalar(1 + 0.5 * (1 - Math.min(1, U.uLum.value.g))); this.snow.visible = on; this.rays.visible = on && eye.y > lv - 14; this.wet = on; return on; }
  update(dt, player) {
    const f = player.pos; this.t += dt; if (this.last.distanceToSquared(f) > 30) { this.last.copy(f); this.lay(f); } this.swim(dt, f, player); const d = this.world.data; for (const c of this.list) c.m.visible = Math.hypot(c.x - f.x, c.z - f.z) < 170;
    if (player.under > 0.5 && (this.breath -= dt) < 0) { this.breath = player.sprinting ? 1.1 : 2.3 + Math.random(); player.anim.bones.head.getWorldPosition((this.mouth ||= V())); this.puff(this.mouth, 6, d.waterLevel(f.x, f.z)); this.out1 = true; }
  }
}
