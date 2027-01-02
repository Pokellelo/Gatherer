// Giant nests and the big finds in them: eggs and scales so large that they fill both arms.
import * as THREE from 'three';
import { patch } from '../render/shared.js';
import { RES, CELL, HALF } from './layout.js';
import { clamp01, hash2, lerp, rng, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// price: in baht at any stall. at: [height, distance] of the middle while carried. mid: height of the middle when lying down.
// hand: where the hands hold, from the middle (x mirrored). reach: distance to lift from. tilt: how it leans while carried.
// back: how it lies on a pet: height of the middle above the saddle, distance behind it, turn that lays it down.
const EGG = { at: [1.1, 0.42], mid: 0.315, hand: [0.295, -0.1, 0.05], reach: 0.7, r: 0.28, fragile: true, tilt: -0.1, lie: 0.55, back: [0.245, 0.0, new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)] };
export const BIG = {
  tiger: { ...EGG, name: 'Tiger-stripe Egg', price: 320, color: '#f2b53a' },
  speckled: { ...EGG, name: 'Speckled Egg', price: 240, color: '#c08a4e' },
  ember: { ...EGG, name: 'Ember Egg', price: 480, color: '#ff7a2a' },
  cloud: { ...EGG, name: 'Cloud Egg', price: 560, color: '#8fc6ef' },
  scale: { name: 'Giant Scale', price: 280, color: '#35b39a', at: [0.97, 0.335], mid: 0.15, hand: [0.345, -0.03, 0.02], reach: 0.72, r: 0.34, fragile: false, tilt: -0.16, lie: 1.38, back: [0.012, 0.0, new THREE.Quaternion(0.045, 0, 0, 1).normalize().multiply(new THREE.Quaternion(0, Math.SQRT1_2, Math.SQRT1_2, 0))] },
};
BIG.shell = { ...BIG.scale, name: 'Giant Shell Plate', price: 360, color: '#9aa392' }; // from a boulder crab. New kinds go at the end: the shader knows them by their number
const KINDS = Object.keys(BIG);
// Roughly where each nest is; the exact spot is the flattest clearing nearby.
const SITES = [
  [-400, 110, ['speckled', 'speckled', 'scale']], [-170, -130, ['tiger', 'tiger', 'tiger']], [-430, -560, ['scale', 'speckled']], [-600, 500, ['speckled', 'speckled', 'speckled']], [130, -240, ['tiger', 'scale', 'tiger']],
  [720, -200, ['speckled', 'tiger', 'scale']], [1330, 190, ['ember', 'ember', 'scale']], [830, 560, ['scale', 'ember']], [-740, -960, ['ember', 'scale', 'ember']], [140, 930, ['tiger', 'speckled', 'tiger']],
];
// Nests on top of climbable towers: roughly where the tower stands, and what lies up there.
const PEAKS = [[-120, 200, ['cloud', 'scale']], [-640, 330, ['cloud', 'cloud', 'scale']], [-407, 655, ['cloud', 'cloud']], [1226, 697, ['cloud', 'ember', 'cloud']], [-763, 1204, ['cloud', 'scale', 'cloud']]];
const R = 2.75, REFILL = 15 * 60, LOOSE = 12, BITS = 42; // nest radius; seconds until an emptied place is filled again; finds remembered outside nests

/** Height of the woven bowl above the ground, d metres from its middle. */
const bowl = (d) => 0.1 + 0.32 * smooth(0.85, 1.7, d) - 0.42 * smooth(1.85, R, d);

/** Chooses the clearings. Runs on the raw terrain, before anything grows, so trees and grass can keep away. */
export function findNests(data, towers = []) {
  const out = [];
  for (const [X, Z, kinds] of SITES) {
    let best = null, bs = 1e9;
    for (let i = 0; i < 700; i++) {
      const a = i * 2.39996, d = 4.2 * Math.sqrt(i), x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, h = data.height(x, z); if (h - data.waterLevel(x, z) < 1.1 || data.bio(x, z, 3) > 0.02) continue;
      let lo = h, hi = h, path = 0; for (let k = 0; k < 8; k++) { const b = (k / 8) * TAU, q = data.height(x + Math.cos(b) * R, z + Math.sin(b) * R); lo = Math.min(lo, q); hi = Math.max(hi, q); path = Math.max(path, data.bio(x + Math.cos(b) * 7, z + Math.sin(b) * 7, 3)); }
      const s = (hi - lo) * 60 + path * 40 + d * 0.35; if (s < bs) { bs = s; best = { x, z, y: h, kinds, tilt: hi - lo }; } if (bs < d * 0.35) break;
    }
    if (best && best.tilt < 2.2) out.push(best);
  }
  for (const [X, Z, kinds] of PEAKS) { const k = towers.filter((t) => t.climb).sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z))[0]; if (!k || Math.hypot(k.x - X, k.z - Z) > 60) continue; k.nest = true; out.push({ x: k.x, z: k.z, y: data.height(k.x, k.z), kinds, tilt: 0, high: true }); }
  return out;
}
/** Bare earth under every nest: the trail channel of the biome map keeps grass and plants away. */
export function clearNests(data, nests) {
  for (const n of nests) { const c = (v) => Math.round((v + HALF) / CELL), i0 = c(n.x), j0 = c(n.z); for (let j = j0 - 3; j <= j0 + 3; j++) for (let i = i0 - 3; i <= i0 + 3; i++) { if (i < 0 || j < 0 || i >= RES || j >= RES) continue; const k = (j * RES + i) * 4 + 3, d = Math.hypot(i * CELL - HALF - n.x, j * CELL - HALF - n.z); data.biome[k] = Math.max(data.biome[k], Math.round(235 * smooth(4.6, 2.9, d))); } }
}

/** Collects bent tubes and sheets into one vertex-coloured geometry. */
class Weave {
  constructor() { this.p = []; this.c = []; this.i = []; }
  tube(pts, r0, r1, col, seg = 5, n = pts.length * 2) {
    const cur = new THREE.CatmullRomCurve3(pts), c = new THREE.Color(col), T = V(), side = V(), up = V(), base = this.p.length / 3;
    for (let j = 0; j <= n; j++) {
      const t = j / n, q = cur.getPoint(t); cur.getTangent(t, T); side.crossVectors(T, Math.abs(T.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(); up.crossVectors(side, T); const r = lerp(r0, r1, t) * (j === n ? 0.35 : 1), sh = 0.82 + 0.3 * hash2(j, base, 4);
      for (let s = 0; s < seg; s++) { const a = (s / seg) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r; this.p.push(q.x + side.x * x + up.x * y, q.y + side.y * x + up.y * y, q.z + side.z * x + up.z * y); this.c.push(c.r * sh, c.g * sh, c.b * sh); }
    }
    for (let j = 0; j < n; j++) for (let s = 0; s < seg; s++) { const a = base + j * seg + s, b = base + j * seg + ((s + 1) % seg); this.i.push(a, a + seg, b, b, a + seg, b + seg); }
  }
  /** grid[j][i] = [Vector3, Color] */
  sheet(grid) { const w = grid[0].length, base = this.p.length / 3; for (const row of grid) for (const [q, c] of row) { this.p.push(q.x, q.y, q.z); this.c.push(c.r, c.g, c.b); } for (let j = 0; j < grid.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = base + j * w + i; this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

/** One nest, woven to fit its ground. h(x, z): terrain height relative to the middle. */
function buildNest(seed, kinds, h) {
  const r = rng(seed), wood = new Weave(), soft = new Weave(), P = (a, d, o = 0) => { const x = Math.cos(a) * d, z = Math.sin(a) * d; return V(x, h(x, z) + bowl(d) + o, z); }, one = (l) => l[Math.floor(r() * l.length)];
  const browns = ['#6b4a2c', '#7d5a38', '#8d7253', '#574028', '#9a8466', '#4b3623'], straw = ['#e6c35a', '#d8ac3f', '#f0d47a', '#c99a35', '#b98c3c'];
  // rim: long sticks laid round and round, a few poking out
  for (let i = 0; i < 400; i++) {
    const a = r() * TAU, d = 1.15 + 1.5 * Math.sqrt(r()), len = (0.9 + r() * 1.1) / d, sk = (r() - 0.5) * 0.7, lift = r() * 0.13 * smooth(1, 1.6, d) * smooth(2.5, 2, d), s = r() < 0.5 ? 1 : -1, w = 0.011 + 0.022 * r() ** 2, out = r() < 0.16 ? 0.35 : 0;
    wood.tube([-0.5, -0.17, 0.17, 0.5].map((t) => P(a + s * t * len, Math.max(0.85, d + sk * t + out * Math.max(0, t)), lift + out * Math.max(0, t) * 0.7 + (r() - 0.5) * 0.03)), w, w * 0.45, one(browns), 5, 6);
  }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 1.5 + r() * 0.7, k = 0.5 + r() * 0.7, b = a + (r() - 0.5) * 1.5, q = P(a, d, 0.02); wood.tube([P(a + 0.25, d - 0.45, 0.01), q, q.clone().add(V(Math.cos(b) * k * 0.5, 0.12 + r() * 0.2, Math.sin(b) * k * 0.5)), q.clone().add(V(Math.cos(b) * k, 0.12 + r() * 0.35, Math.sin(b) * k))], 0.022, 0.005, one(browns), 5, 7); }
  // fallen boughs heaped round the outside, with side branches
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + r() * 0.7, d = 2.35 + r() * 0.35, span = (1.3 + r() * 0.9) * (r() < 0.5 ? 1 : -1), arch = 0.12 + r() * 0.5, w = 0.055 + r() * 0.05, G = (t, o) => { const q = a + span * t * 0.55, e = d + 0.9 * t * t, x = Math.cos(q) * e, z = Math.sin(q) * e; return V(x, h(x, z) + o, z); };
    const pts = [-1, -0.5, 0, 0.5, 1].map((t) => G(t, 0.03 + arch * (1 - t * t) + (r() - 0.5) * 0.08)); wood.tube(pts, w, w * 0.3, one(['#5a4632', '#6f5a43', '#7c6a54']), 8, 16);
    for (let k = 0; k < 3; k++) { const q = pts[1 + k].clone(), b = r() * TAU, l = 0.35 + r() * 0.5; wood.tube([q, q.clone().add(V(Math.cos(b) * l * 0.5, 0.1 + r() * 0.15, Math.sin(b) * l * 0.5)), q.clone().add(V(Math.cos(b) * l, 0.08 + r() * 0.3, Math.sin(b) * l))], w * 0.4, 0.004, '#67523c', 5, 6); }
  }
  // bedding: a packed floor under golden straw
  const fl = new THREE.Color('#6e4f27'), ed = new THREE.Color('#3d2d1a');
  soft.sheet(Array.from({ length: 15 }, (_, j) => Array.from({ length: 41 }, (_, i) => { const d = (j / 14) * 2.8; return [P((i / 40) * TAU, d, -0.035 - 0.1 * smooth(2.2, 2.8, d)), fl.clone().lerp(ed, smooth(0.9, 1.5, d)).multiplyScalar(0.8 + 0.4 * hash2(i % 40, j, 9))]; })));
  for (let i = 0; i < 330; i++) { const a = r() * TAU, d = 1.55 * Math.sqrt(r()), b = a + 1.57 + (r() - 0.5) * 2.2, l = 0.35 + r() * 0.55, x = Math.cos(a) * d, z = Math.sin(a) * d, o = 0.004 + r() * 0.05; soft.tube([-0.5, 0, 0.5].map((t) => { const X = x + Math.cos(b) * l * t, Z = z + Math.sin(b) * l * t; return V(X, h(X, Z) + bowl(Math.hypot(X, Z)) + o + 0.05 * r() * Math.abs(t), Z); }), 0.0085, 0.003, one(straw), 3, 4); }
  // what hatched earlier: half shells with a broken edge
  const pal = kinds.includes('ember') ? ['#4c4a4b', '#8d8582'] : kinds[0] === 'tiger' ? ['#ead9b0', '#fff6e0'] : ['#b98f5c', '#ecdcc0'];
  for (let k = 0; k < 2; k++) { const a = r() * TAU, d = 1.15 + r() * 0.35, c = P(a, d, 0.13), M = new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromEuler(new THREE.Euler(1.9 + r() * 0.9, r() * 6, r())), V(1, 1, 1)); for (const [s, col] of [[1, pal[0]], [0.955, pal[1]]]) soft.sheet(Array.from({ length: 9 }, (_, j) => Array.from({ length: 25 }, (_, i) => { const q = (i / 24) * TAU, top = 1.5 + 0.4 * (hash2(i % 24, k, seed) - 0.5) + 0.15 * Math.sin(q * 2), t = (j / 8) * top; return [V(Math.sin(t) * Math.cos(q) * 0.2 * s, -Math.cos(t) * 0.26 * s, Math.sin(t) * Math.sin(q) * 0.2 * s).applyMatrix4(M), new THREE.Color(col).multiplyScalar(0.85 + 0.25 * hash2(i % 24, j, 5))]; }))); }
  return [wood.build(), soft.build()];
}

const FIT = 1.18;
/** Outline of an egg at t, from -PI/2 at the blunt end to PI/2: [along its axis, half width]. */
export const eggAt = (t) => { const y = Math.sin(t); return [y * 0.325 * FIT, Math.cos(t) * 0.24 * (1 - 0.15 * y - 0.05 * y * y) * FIT]; };
/** A point of the great scale: u across, v from the tip to the root, o: 1 the outside, -1 the inside. Broad at the root, drawn to a point below, domed, with a keel down the middle. */
export const scaleAt = (u, v, o) => { const q = u * 2 - 1, w = 0.37 * Math.min(1, 0.05 + 1.45 * Math.pow(v, 0.62)) * Math.sqrt(Math.max(0.004, 1 - Math.max(0, (v - 0.52) / 0.485) ** 2.6)), y = lerp(-0.5, 0.42, v) + 0.05 * (1 - q * q) * smooth(0.8, 1, v), rim = Math.min(1, Math.min(1 - Math.abs(q), v, 1 - v) * 9); return V(q * w, y, 0.13 * (1 - q * q) * Math.sin(Math.PI * clamp01(0.15 + v * 0.75)) + 0.022 * Math.exp(-((q / 0.13) ** 2)) * (1 - v * 0.6) + o * (0.006 + 0.016 * Math.sqrt(rim)) - 0.07).multiplyScalar(FIT); };

/** A plate of the boulder crab: the same span, but a broken edge, and stones grown onto the outside. */
const STONES = [[0.3, 0.72, 0.12, 0.07], [0.68, 0.6, 0.15, 0.085], [0.42, 0.4, 0.1, 0.05], [0.62, 0.84, 0.09, 0.05], [0.56, 0.22, 0.08, 0.04]];
const plateAt = (u, v, o) => { const p = scaleAt(u, v, o), q = u * 2 - 1, e = smooth(0.55, 1, Math.max(Math.abs(q), Math.abs(v * 2 - 1))), a = Math.atan2(v - 0.5, q), k = 1 + e * (0.05 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 11)); p.x *= k * (1 + 0.25 * smooth(0.45, 0, v)); p.y *= k; if (o > 0) { let h = 0; for (const [x, y, r, t] of STONES) h = Math.max(h, t * Math.sqrt(Math.max(0, 1 - ((u - x) ** 2 + ((v - y) * 1.2) ** 2) / (r * r)))); p.z += h + 0.007 * Math.sin(u * 31 + v * 9) * Math.sin(v * 27 - u * 12) * (1 - e); } return p; };

/** The find itself, centred on its middle. An egg stands on its blunt end; a scale is upright, its outside facing +z. */
function buildBig(kind) {
  const p = [], uv = [], ix = [], put = (nu, nv, f) => { const b = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q.x, q.y, q.z); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } };
  const flat = !BIG[kind].fragile, at = kind === 'shell' ? plateAt : scaleAt; if (!flat) put(56, 44, (u, v) => { const t = (v - 0.5) * Math.PI, y = Math.sin(t), [h, c] = eggAt(t), a = u * TAU, lump = kind === 'ember' ? 1 + 0.012 * Math.sin(a * 7 + y * 9) * Math.sin(y * 13 - a * 3) : 1; return V(-Math.cos(a) * c * lump, h, Math.sin(a) * c * lump); });
  else { put(36, 44, (u, v) => at(u, v, 1)); put(36, 44, (u, v) => at(1 - u, v, -1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(KINDS.indexOf(kind)), 1)); g.setIndex(ix); g.computeVertexNormals();
  if (!flat) { const n = g.attributes.normal; for (let j = 0; j <= 44; j++) { const a = j * 57, b = a + 56, q = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); } } // no seam
  return g;
}

/** Shell patterns and horn, drawn in the shader. */
function bigMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.55, roughness: 0.5 });
  return patch(m, {
    vertexPars: 'attribute float aK; varying float vK; varying vec3 vBP; varying vec3 vBN; varying vec2 vQ;', vertex: 'vK = aK; vBP = position; vBN = normal; vQ = uv;',
    final: 'outgoingLight += gGlow;',
    fragPars: /* glsl */ `varying float vK; varying vec3 vBP; varying vec3 vBN; varying vec2 vQ; float gRough, gMetal, gBump; vec3 gGlow;
      vec4 tri(vec3 p, vec3 w) { return texture2D(uNoiseTex, p.zy) * w.x + texture2D(uNoiseTex, p.xz) * w.y + texture2D(uNoiseTex, p.xy) * w.z; }`,
    diffuse: /* glsl */ `{
      vec3 w = pow(abs(normalize(vBN)), vec3(3.0)); w /= w.x + w.y + w.z; vec4 n = tri(vBP * 0.9 + 0.13, w), m = tri(vBP * 2.7, w), f = tri(vBP * 9.0, w); float id = floor(vK + 0.5); vec3 c; gGlow = vec3(0.0); gMetal = 0.0; gRough = 0.5; gBump = f.a * 0.0004;
      if (id == 0.0) { // broken golden bands on cream, like a tiger
        float a = atan(vBP.x, vBP.z), v = vBP.y * 46.0 + 3.2 * sin(a * 2.0 + vBP.y * 7.0) + (n.r - 0.5) * 15.0 + sin(a * 5.0) * 0.7, s = sin(v) + 0.9 * (m.g - 0.52) * 2.0 - 0.18;
        c = mix(vec3(0.74, 0.64, 0.43), vec3(0.62, 0.26, 0.02), smoothstep(-0.05, 0.16, s)); c *= 0.86 + 0.25 * n.g; gRough = 0.38; }
      else if (id == 1.0) { // tan, freckled and blotched
        c = mix(vec3(0.36, 0.20, 0.085), vec3(0.56, 0.37, 0.19), smoothstep(0.35, 0.7, n.r + vBP.y * 0.4)); c = mix(c, vec3(0.115, 0.045, 0.018), smoothstep(0.55, 0.64, m.r) * 0.85); c = mix(c, vec3(0.09, 0.036, 0.015), smoothstep(0.64, 0.72, f.g) * 0.8); gRough = 0.55; gBump += m.r * 0.0008; }
      else if (id == 2.0) { // pumice grey, split by fire that breathes
        float cr = 1.0 - smoothstep(0.0, 0.045, abs(m.g - 0.5)), cr2 = 1.0 - smoothstep(0.0, 0.03, abs(f.r - 0.5)), hot = smoothstep(0.50, 0.68, n.r + 0.12 * sin(vBP.y * 6.0 + 1.0)), br = 0.72 + 0.28 * sin(uTime * 1.4 + n.g * 9.0);
        c = mix(vec3(0.045, 0.042, 0.045), vec3(0.19, 0.175, 0.165), f.b * 0.75 + 0.15 * m.a); c = mix(c, vec3(0.16, 0.03, 0.008), hot * 0.8); gGlow = (vec3(1.0, 0.13, 0.01) * hot * 0.10 + vec3(1.0, 0.24, 0.02) * (cr * (0.12 + 1.1 * hot) + cr2 * hot * 0.35)) * br; gRough = 0.85; gBump = f.b * 0.003 - cr * 0.002; }
      else if (id == 3.0) { // sky blue under drifting white, a faint pearl sheen
        vec3 V0 = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(vNormal), V0)), 2.0), sw = smoothstep(0.40, 0.66, n.r + 0.35 * (m.r - 0.5) + 0.10 * sin(vBP.y * 16.0 + n.g * 7.0));
        c = mix(vec3(0.10, 0.30, 0.52), vec3(0.20, 0.44, 0.62), n.g + vBP.y); c = mix(c, vec3(0.74, 0.77, 0.78), sw * 0.9); c = mix(c, vec3(0.05, 0.11, 0.24), smoothstep(0.68, 0.74, f.g) * 0.7); c += vec3(0.16, 0.07, 0.20) * fr; gRough = 0.32; }
      else if (id == 5.0) { // stone and moss outside, mother of pearl inside
        vec3 V0 = normalize(vViewPosition); float fr = 1.0 - abs(dot(normalize(vNormal), V0)), side = smoothstep(-0.15, 0.1, vBN.z), moss = smoothstep(0.5, 0.66, n.r + 0.25 * (vBP.y + 0.1)) * side, lay = sin((vBP.y + 0.3 * vBP.x * vBP.x) * 60.0 + n.g * 9.0);
        vec3 stone = mix(vec3(0.055, 0.05, 0.042), vec3(0.24, 0.22, 0.185), f.b * 0.7 + 0.3 * m.g); stone = mix(stone, mix(vec3(0.05, 0.085, 0.018), vec3(0.16, 0.2, 0.05), f.r), moss * 0.85);
        vec3 pearl = mix(vec3(0.42, 0.50, 0.50), vec3(0.58, 0.44, 0.50), 0.5 + 0.5 * sin(fr * 7.0 + n.r * 8.0 + vBP.y * 5.0)) * (0.9 + 0.1 * lay);
        c = mix(pearl, stone, side); gRough = mix(0.22, 0.9, side); gBump = mix(lay * 0.0005, f.b * 0.004 + m.g * 0.002, side); }
      else { // horn: growth rings, fine ribs, a sheen that slides from jade to violet
        vec3 V0 = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(vNormal), V0)), 1.5), gr = length(vec2(vBP.x * 1.25, vBP.y - 0.62)) * 15.0 + (n.r - 0.5) * 1.6, ring = 1.0 - 2.0 * pow(fract(gr), 3.0), rib = sin(vQ.x * 150.0 + n.g * 3.0), old = smoothstep(0.55, 0.0, vQ.y + (m.g - 0.5) * 0.35);
        c = mix(vec3(0.012, 0.10, 0.085), vec3(0.04, 0.27, 0.17), clamp(0.25 + 0.5 * n.g + 0.3 * sin(gr * 0.9), 0.0, 1.0)); c = mix(c, vec3(0.30, 0.20, 0.085), old * 0.9); c = mix(c, vec3(0.10, 0.045, 0.20), fr * 0.9); c = mix(c, vec3(0.36, 0.27, 0.12), smoothstep(0.88, 0.99, vQ.y) + smoothstep(0.90, 1.0, abs(vQ.x - 0.5) * 2.0) * 0.8); c *= (0.42 + 0.66 * smoothstep(-0.9, 0.5, ring)) * (0.9 + 0.12 * rib) * (0.8 + 0.4 * f.r);
        gRough = 0.34 + 0.3 * m.r + 0.2 * old; gMetal = 0.12; gBump = ring * 0.0022 + rib * 0.0004; }
      diffuseColor.rgb = c; }`,
    normal: /* glsl */ `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1); if (abs(dt) > 1e-12) normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(gBump) * r1 + dFdy(gBump) * r2)); }`,
    hook: (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'); },
  });
}

export class Nests {
  constructor(world) {
    const { data, landmarks } = world; this.world = world; this.list = data.nests; this.group = new THREE.Group(); this.items = []; this.found = new Set(); this.events = []; this.mat = bigMaterial(world.env); this.geo = Object.fromEntries(KINDS.map((k) => [k, buildBig(k)]));
    this.list.forEach((n, i) => { // geometry is woven when the nest first comes into sight
      n.id = i; n.slots = n.kinds.map((kind, j) => { const a = (j / n.kinds.length) * TAU + hash2(i, j, 41) * 0.8, d = 0.5 + 0.08 * hash2(i, j, 42), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d; return { kind, x, z, yaw: hash2(i, j, 43) * TAU, t: 0 }; });
      n.slots.forEach((s, j) => this.add(s.kind, s.x, s.z, s.yaw, [i, j]));
    });
    const chip = new THREE.SphereGeometry(0.075, 5, 3, 0, 1.5, 0.9, 1.1).translate(-0.04, 0, -0.04); this.bits = new THREE.InstancedMesh(chip, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), BITS); for (let i = 0; i < BITS; i++) this.bits.setColorAt(i, new THREE.Color(1, 1, 1)); this.bits.visible = false; this.bits.frustumCulled = false; this.group.add(this.bits);
    this.wood = landmarks.wood; this.soft = landmarks.cloth; landmarks.nests = this; world.scene.add(this.group);
  }
  /** Height of a nest's floor or rim, or null away from nests. */
  floor(x, z) { for (const n of this.list) { const dx = x - n.x, dz = z - n.z; if (Math.abs(dx) < R && Math.abs(dz) < R) { const d = Math.hypot(dx, dz); if (d < R) return this.world.data.height(x, z) + Math.max(0, bowl(d)); } } return null; }
  /** Finds lying about are solid. */
  collide(p, rad) { for (const o of this.items) { if (o.held) continue; const dx = p.x - o.pos.x, dz = p.z - o.pos.z; if (Math.abs(dx) > 1 || Math.abs(dz) > 1 || Math.abs(p.y - o.pos.y) > 0.9) continue; const d = Math.hypot(dx, dz), m = o.def.r * 0.85 + rad; if (d < m && d > 1e-4) { p.x = o.pos.x + (dx / d) * m; p.z = o.pos.z + (dz / d) * m; } } }

  add(kind, x, z, yaw, home = null) {
    const def = BIG[kind], m = new THREE.Mesh(this.geo[kind], this.mat); m.castShadow = m.receiveShadow = true; const o = { kind, def, home, yaw, held: false, mesh: m, pos: V(x, 0, z), n: (this.n = (this.n || 0) + 1) }; o.id = 'big' + o.n;
    this.rest(o); this.group.add(m); this.items.push(o); return o;
  }
  /** Lies at o.pos, leaning a little with the ground. */
  rest(o) { o.pos.y = this.world.ground(o.pos.x, o.pos.z, o.pos.y || Infinity); o.q = this.lying(o); o.mesh.position.copy(o.pos); o.mesh.position.y += o.def.mid; o.mesh.quaternion.copy(o.q); }
  lying(o) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.def.lie, o.yaw, 0, 'YXZ')); }
  drop(o) { this.unstrap(o); this.group.remove(o.mesh); this.items = this.items.filter((q) => q !== o); }

  /** Best one to pick up from a position and facing. */
  target(p, yaw) { let best = null, bs = 1e9; for (const o of this.items) { if (o.held) continue; const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz); if (d > 1.55 || Math.abs(o.pos.y - p.y) > 1) continue; const a = Math.cos(Math.atan2(dx, dz) - yaw), s = d - a * 0.6; if ((a > -0.1 || d < 0.8) && s < bs) { bs = s; best = o; } } return best; }
  lift(o) { o.held = true; if (o.home) { this.list[o.home[0]].slots[o.home[1]].t = REFILL; o.home = null; } }
  /** A free spot an arm's length ahead, or null. */
  spot(p, yaw, def) {
    const w = this.world; for (const a of [0, 0.5, -0.5, 1, -1, 1.7, -1.7]) { const x = p.x + Math.sin(yaw + a) * def.reach, z = p.z + Math.cos(yaw + a) * def.reach, y = w.ground(x, z, p.y + 0.6), q = { x, y, z }; if (Math.abs(y - p.y) > 0.5 || w.data.waterLevel(x, z) > y + 0.02) continue; w.veg.collide(q, def.r); w.landmarks.collide(q, def.r); if (Math.hypot(q.x - x, q.z - z) < 0.03) return V(x, y, z); } return null;
  }
  /** Onto a pet's back, and off it again. It settles in from wherever it was. */
  strap(o, pet) { o.held = true; o.on = pet; o.home = null; o.from = { p: o.mesh.position.clone(), q: o.mesh.quaternion.clone(), t: 0 }; this.world.scene.add(o.mesh); pet.bear(o); }
  unstrap(o) { const p = o.on; if (!p) return; o.on = null; this.group.add(o.mesh); p.bear(null); }
  put(o, at, yaw) { this.unstrap(o); o.held = false; o.yaw = yaw; o.pos.copy(at); this.rest(o); const loose = this.items.filter((q) => !q.home && !q.held); if (loose.length > LOOSE) this.drop(loose[0]); }

  /** A dropped egg bursts into shell and yolk. */
  smash(o, dry = false) {
    const p = o.mesh.position, c = new THREE.Color(o.def.color), pale = new THREE.Color('#efe0c0'), yolk = new THREE.Color(dry ? '#f4ead6' : '#f0a020'); this.drop(o); this.chips = Array.from({ length: BITS }, (_, i) => { const a = (i / BITS) * TAU * 5, k = hash2(i, 1, 51), up = hash2(i, 2, 51); this.bits.setColorAt(i, i % 3 === 0 ? yolk : i % 3 === 1 ? pale : c); return { p: p.clone().add(V(Math.cos(a) * 0.15, (up - 0.5) * 0.4, Math.sin(a) * 0.15)), v: V(Math.cos(a) * (0.5 + k * 2), 0.6 + up * 2, Math.sin(a) * (0.5 + k * 2)), r: V(k * 9, up * 9, a), s: i % 3 === 0 ? 0.5 + k * 0.5 : 0.6 + k }; });
    this.bits.instanceColor.needsUpdate = true; this.chipT = 0; this.bits.visible = true;
  }
  shatter(dt) {
    if (!this.chips) return; this.chipT += dt; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V(), fade = smooth(9, 7.5, this.chipT);
    this.chips.forEach((b, i) => { const g = this.world.ground(b.p.x, b.p.z, b.p.y + 0.5) + 0.015; if (b.p.y > g) { b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.v, dt * 3); if (b.p.y <= g) b.p.y = g; } this.bits.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(E.set(b.r.x, b.r.y, b.r.z)), S.setScalar(b.s * fade))); });
    this.bits.instanceMatrix.needsUpdate = true; if (this.chipT > 9) { this.chips = null; this.bits.visible = false; }
  }

  /** Saved with the game: which places are empty, what was left where, which nests are known. */
  data(held, p) { return { taken: this.list.flatMap((n) => n.slots.map((s, j) => (s.t > 0 ? [n.id, j, Math.round(s.t)] : null)).filter(Boolean)), loose: this.items.filter((o) => !o.home && !o.held).map((o) => [o.kind, +o.pos.x.toFixed(2), +o.pos.z.toFixed(2), +o.yaw.toFixed(2)]).concat(held ? [[held.kind, +p.x.toFixed(2), +p.z.toFixed(2), 0]] : []), found: [...this.found] }; }
  restore(s) {
    for (const [i, j, t] of s?.taken || []) { const q = this.list[i]?.slots[j]; if (!q || !(t > 0)) continue; q.t = Math.min(REFILL, t); const o = this.items.find((k) => k.home && k.home[0] === i && k.home[1] === j); if (o) this.drop(o); }
    for (const [k, x, z, yaw] of (s?.loose || []).slice(-LOOSE)) if (BIG[k] && Number.isFinite(x) && Number.isFinite(z)) this.add(k, x, z, +yaw || 0);
    for (const i of s?.found || []) if (this.list[i]) this.found.add(i);
  }

  /** Time that went by unseen. */
  lapse(s) { for (const n of this.list) for (const q of n.slots) if (q.t > 0) q.t = Math.max(0.01, q.t - s); }
  /** p: the hunter. hold: null, or { o, at, yaw, k } with the load k of the way from the ground (at) to the arms. */
  update(dt, p, hold, model) {
    this.shatter(dt);
    for (const n of this.list) {
      const d = Math.hypot(n.x - p.x, n.z - p.z), on = d < 190; if (on && !n.mesh) { const h = (x, z) => this.world.data.height(n.x + x, n.z + z) - n.y; n.mesh = new THREE.Group(); buildNest(n.id * 31 + 7, n.kinds, h).forEach((g, i) => { const m = new THREE.Mesh(g, i ? this.soft : this.wood); m.castShadow = !i; m.receiveShadow = true; n.mesh.add(m); }); n.mesh.position.set(n.x, n.y, n.z); this.group.add(n.mesh); }
      if (n.mesh) n.mesh.visible = on; if (d < 16 && !this.found.has(n.id)) { this.found.add(n.id); this.events.push('nest'); }
      n.slots.forEach((s, j) => { if (s.t > 0) { s.t = Math.max(0.01, s.t - dt); if (s.t <= 0.01 && d > 90) { s.t = 0; this.add(s.kind, s.x, s.z, s.yaw, [n.id, j]); this.events.push('refill'); } } });
    }
    for (const o of this.items) {
      if (!o.on) { o.mesh.visible = o.held || Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 150; continue; }
      const f = o.from, m = o.mesh; o.on.berth(o.def, m.position, m.quaternion); o.pos.copy(o.on.pos); m.visible = o.on.model.visible; if (f) { f.t += dt; const k = smooth(0, 0.22, f.t); if (k >= 1) o.from = null; else { m.position.lerp(f.p, 1 - k); m.quaternion.slerp(f.q, 1 - k); } }
    }
    if (!hold) return; const { o, at, k } = hold, a = model.anim.loadAt, q = new THREE.Quaternion(), e = new THREE.Euler(o.def.tilt, 0, 0);
    if (!a) return; model.model.updateMatrixWorld(); o.mesh.position.copy(a); model.model.localToWorld(o.mesh.position); q.setFromEuler(e); q.premultiply(model.model.quaternion); if (hold.rest) o.q = hold.rest; else if (at) o.q = this.lying({ ...o, yaw: hold.yaw }); o.mesh.quaternion.copy(o.q).slerp(q, smooth(0, 0.85, k)); if (k >= 1) o.pos.copy(p);
  }

  /** Small pictures for the HUD. */
  icons(renderer) {
    const S = 160, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(S * S * 4), out = {}, old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(), at = this.world.data.nests[0], o = at ? V(at.x, at.y + 30, at.z) : V(0, 90, 0);
    for (const k of KINDS) {
      const scene = new THREE.Scene(), m = new THREE.Mesh(this.geo[k], this.mat), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20), sun = new THREE.DirectionalLight(0xfff0d8, 3); m.position.copy(o); m.rotation.set(0, BIG[k].fragile ? 0 : 0.5, BIG[k].fragile ? 0.2 : 0.15); sun.position.copy(o).add(V(1.5, 3, 2.5)); sun.target = m; scene.add(m, sun, new THREE.HemisphereLight(0xcfe4ff, 0x6b6a4a, 1.6)); cam.position.copy(o).add(V(0.3, 0.35, BIG[k].fragile ? 1.85 : 2.5)); cam.lookAt(o);
      renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); renderer.setRenderTarget(null);
      const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), im = x.createImageData(S, S); for (let y = 0; y < S; y++) im.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); x.putImageData(im, 0, 0); out[k] = cv.toDataURL();
    }
    renderer.setClearColor(old, oa); rt.dispose(); return out;
  }
}
