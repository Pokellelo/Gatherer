// The hunter: an original armoured character modelled in code and skinned to a small skeleton.
// Faces +z in bind pose, +x is the character's left. Units are metres.
import * as THREE from 'three';
import { patch } from '../render/shared.js';
import { lerp, smooth, clamp01, rng } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// name: [parent, x, y, z] in bind space
export const BONES = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.06, 0], chest: ['spine', 0, 1.22, -0.005], neck: ['chest', 0, 1.455, -0.012], head: ['neck', 0, 1.535, 0.0],
  clavL: ['chest', 0.045, 1.41, 0], armL: ['clavL', 0.168, 1.398, -0.005], foreL: ['armL', 0.196, 1.125, -0.005], handL: ['foreL', 0.206, 0.882, 0], fingL: ['handL', 0.208, 0.795, 0.004],
  clavR: ['chest', -0.045, 1.41, 0], armR: ['clavR', -0.168, 1.398, -0.005], foreR: ['armR', -0.196, 1.125, -0.005], handR: ['foreR', -0.206, 0.882, 0], fingR: ['handR', -0.208, 0.795, 0.004],
  thighL: ['hips', 0.088, 0.915, 0], shinL: ['thighL', 0.098, 0.5, 0.004], footL: ['shinL', 0.1, 0.095, -0.02], toeL: ['footL', 0.104, 0.03, 0.105],
  thighR: ['hips', -0.088, 0.915, 0], shinR: ['thighR', -0.098, 0.5, 0.004], footR: ['shinR', -0.1, 0.095, -0.02], toeR: ['footR', -0.104, 0.03, 0.105],
  pony1: ['head', 0, 1.735, -0.098], pony2: ['pony1', 0, 1.67, -0.2], pony3: ['pony2', 0, 1.54, -0.25], ponyE: ['pony3', 0, 1.38, -0.262],
  scarf1: ['chest', 0.075, 1.43, -0.085], scarf2: ['scarf1', 0.09, 1.27, -0.15], scarfE: ['scarf2', 0.1, 1.08, -0.17],
  flapF1: ['hips', 0, 0.925, 0.118], flapF2: ['flapF1', 0, 0.78, 0.135], flapFE: ['flapF2', 0, 0.6, 0.14],
  flapB1: ['hips', 0, 0.95, -0.118], flapB2: ['flapB1', 0, 0.79, -0.145], flapBE: ['flapB2', 0, 0.58, -0.155],
  tass: ['hips', 0.135, 0.965, 0], back: ['chest', 0, 1.25, -0.14],
};
export const BONE_NAMES = Object.keys(BONES);
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

// surface kinds: [roughness, metalness, pattern]
const M = { skin: [0.55, 0, 0], leather: [0.62, 0, 1], cloth: [0.9, 0, 2], steel: [0.34, 0.92, 3], dark: [0.45, 0.85, 3], brass: [0.33, 0.95, 3], scale: [0.48, 0.12, 4], fur: [0.95, 0, 5], hair: [0.46, 0.05, 6], glass: [0.06, 0.55, 0], bone: [0.55, 0, 7], eye: [0.4, 0, 0] };
const C = {
  skin: '#d9a07c', lip: '#bd7565', brow: '#8d8f98', hair: '#bcc2cb', hairD: '#838a98', steel: '#a2a19c', rim: '#77756f', steelD: '#5c5f63', brass: '#c99a4a', leather: '#6b432a', leatherD: '#3a2518', strap: '#50321f',
  scale: '#c9651a', scaleL: '#dc9a35', cloth: '#2c3f3a', clothD: '#1c2826', hide: '#cbbd9d', fur: '#b98d78', furL: '#dcc0a8', red: '#8f2c20', bone: '#ded2b4', glass: '#23333b', white: '#f2efe9', iris: '#2a6478',
};

class Skin {
  constructor() { this.p = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.n = []; this.idx = []; this.r = rng(7); }
  v(p, col, mat, bones) {
    this.p.push(p.x, p.y, p.z);
    const c = col.isColor ? col : new THREE.Color(col); this.c.push(c.r, c.g, c.b); this.m.push(...mat);
    let t = 0; for (const b of bones) t += b[1];
    for (let i = 0; i < 4; i++) { const b = bones[i]; this.si.push(b ? BI[b[0]] : 0); this.sw.push(b ? b[1] / t : 0); }
    return this.p.length / 3 - 1;
  }
  /** Grid of vertices -> triangles + smooth normals welded by position. grid[j][i]. */
  sheet(grid) {
    const start = this.idx.length;
    for (let j = 0; j < grid.length - 1; j++) for (let i = 0; i < grid[j].length - 1; i++) { const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1]; this.idx.push(a, b, c, b, d, c); }
    const acc = new Map(), P = this.p, key = (i) => `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
    const A = V(), B = V(), D = V();
    for (let t = start; t < this.idx.length; t += 3) {
      const [a, b, c] = [this.idx[t], this.idx[t + 1], this.idx[t + 2]];
      A.fromArray(P, a * 3); B.fromArray(P, b * 3).sub(A); D.fromArray(P, c * 3).sub(A); B.cross(D);
      for (const i of [a, b, c]) { const k = key(i); if (!acc.has(k)) acc.set(k, V()); acc.get(k).add(B); }
    }
    for (const row of grid) for (const i of row) { const n = (acc.get(key(i)) || V(0, 1, 0)).clone().normalize(); this.n[i * 3] = n.x; this.n[i * 3 + 1] = n.y; this.n[i * 3 + 2] = n.z; }
  }
  /** Loft horizontal rings. ring: {c:[x,y,z], rx, rz, e?, b:[[bone,w]], col?, mat?, f?(a)->scale, ty?:tilt} */
  loft(rings, { seg = 20, col = C.cloth, mat = M.cloth, capA = false, capB = false } = {}) {
    const grid = [], all = [...rings];
    const cap = (r) => ({ ...r, rx: r.rx * 0.001, rz: r.rz * 0.001 });
    if (capA) all.unshift(cap(rings[0])); if (capB) all.push(cap(rings[rings.length - 1]));
    for (const r of all) {
      const row = [], e = 2 / (r.e || 2);
      for (let s = 0; s <= seg; s++) {
        const a = ((s % seg) / seg) * TAU, sn = Math.sin(a), cs = Math.cos(a), k = r.f ? r.f(a, sn, cs) : 1;
        const X = Math.sign(sn) * Math.abs(sn) ** e * r.rx * k, Z = Math.sign(cs) * Math.abs(cs) ** e * r.rz * k;
        row.push(this.v(V(r.c[0] + X, r.c[1] + (r.ty || 0) * Z + (r.tx || 0) * X, r.c[2] + Z), r.col || col, r.mat || mat, r.b));
      }
      grid.push(row);
    }
    this.sheet(grid);
  }
  /** Curved armour plate with thickness and a raised rim. fn(u,v) -> outer surface point. */
  plate(fn, { nu = 10, nv = 6, th = 0.008, col = C.steel, mat = M.steel, b, rim = null, ax = [0, 0] }) {
    const E = 1e-3, pts = [], nor = [];
    for (let j = 0; j <= nv; j++) { pts.push([]); nor.push([]); for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v);
      const du = fn(Math.min(1, u + E), v).sub(fn(Math.max(0, u - E), v)), dv = fn(u, Math.min(1, v + E)).sub(fn(u, Math.max(0, v - E)));
      pts[j].push(p); nor[j].push(du.cross(dv).normalize());
    } }
    // Make sure normals point away from the limb axis (ax = [x, z], or a point for anything unusual).
    let o = 0; pts.forEach((row, j) => row.forEach((p, i) => { const q = ax.isVector3 ? ax : V(ax[0], p.y, ax[1]); o += nor[j][i].dot(p.clone().sub(q).normalize()); }));
    if (o < 0) nor.forEach((row) => row.forEach((n) => n.negate()));
    const B = (u, v) => (typeof b === 'function' ? b(u, v) : b);
    const edge = (i, j) => i === 0 || j === 0 || i === nu || j === nv;
    const outer = pts.map((row, j) => row.map((p, i) => this.v(p, rim && edge(i, j) ? rim : col, mat, B(i / nu, j / nv))));
    this.sheet(outer);
    const inner = pts.map((row, j) => row.map((p, i) => this.v(p.clone().addScaledVector(nor[j][i], -th), C.leatherD, M.leather, B(i / nu, j / nv))));
    this.sheet(inner);
    const loop = []; for (let i = 0; i <= nu; i++) loop.push([i, 0]); for (let j = 1; j <= nv; j++) loop.push([nu, j]); for (let i = nu - 1; i >= 0; i--) loop.push([i, nv]); for (let j = nv - 1; j >= 0; j--) loop.push([0, j]);
    const g = [0, 1].map((k) => loop.map(([i, j]) => this.v(pts[j][i].clone().addScaledVector(nor[j][i], k ? -th : 0), rim || col, mat, B(i / nu, j / nv))));
    this.sheet(g);
  }
  /** Tapered lock / strap along a curve. size(t) -> [w, h]; bones(t). */
  lock(pts, size, { col = C.hair, col2 = null, mat = M.hair, b, n = 10, seg = 7, up = V(0, 1, 0) }) {
    const cur = new THREE.CatmullRomCurve3(pts), grid = [], c1 = new THREE.Color(col), c2 = new THREE.Color(col2 || col);
    let side = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = cur.getPoint(t), T = cur.getTangent(t);
      if (!side) { side = V().crossVectors(T, up); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); }
      side.addScaledVector(T, -side.dot(T)).normalize();
      const nn = V().crossVectors(side, T), [w, h] = size(t), row = [], col3 = c1.clone().lerp(c2, t);
      for (let s = 0; s <= seg; s++) { const a = ((s % seg) / seg) * TAU; row.push(this.v(p.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(nn, Math.sin(a) * h), col3, mat, typeof b === 'function' ? b(t) : b)); }
      grid.push(row);
    }
    this.sheet(grid);
  }
  ball(c, r, col, mat, b, seg = 8) {
    const rings = []; for (let i = 0; i <= seg; i++) { const a = (i / seg - 0.5) * Math.PI; rings.push({ c: [c.x, c.y + Math.sin(a) * (r.y ?? r), c.z], rx: Math.cos(a) * (r.x ?? r) + 1e-5, rz: Math.cos(a) * (r.z ?? r) + 1e-5, b }); }
    this.loft(rings, { seg: seg + 4, col, mat });
  }
  /** Disc/cylinder along an axis (rivets, lenses, buckles). */
  disc(c, axis, r, h, col, mat, b, seg = 12, dome = 0) {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axis.clone().normalize()), P = (x, y, z) => V(x, y, z).applyQuaternion(q).add(c), g = [];
    for (const [rr, z] of [[r, -h], [r, h * 0.6], [r * 0.9, h], [r * 0.5, h + dome * 0.75], [0.0001, h + dome]]) { const row = []; for (let s = 0; s <= seg; s++) { const a = ((s % seg) / seg) * TAU; row.push(this.v(P(Math.cos(a) * rr, Math.sin(a) * rr, z), col, mat, b)); } g.push(row); }
    this.sheet(g);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); return g;
  }
}

function buildHead(s) {
  const c = V(0, 1.628, 0.012), H = [['head', 1]], nu = 104, nv = 96, grid = [];
  const skin = new THREE.Color(C.skin), lip = new THREE.Color(C.lip), brow = new THREE.Color(C.brow), shade = new THREE.Color('#c27f60');
  const g2 = (x, y, x0, y0, sx, sy) => Math.exp(-((x - x0) ** 2) / (sx * sx) - ((y - y0) ** 2) / (sy * sy));
  const faceZ = (x, y) => { // extra depth on the front, x/y relative to the head centre
    const ax = Math.abs(x);
    let z = 0;
    z += 0.0165 * g2(ax, y, 0, -0.024, 0.0095, 0.014) + 0.0085 * g2(ax, y, 0, -0.004, 0.0075, 0.022); // nose
    z -= 0.0095 * g2(ax, y, 0.031, 0.004, 0.0185, 0.0125);  // sockets
    z += 0.0045 * g2(ax, y, 0.03, 0.024, 0.024, 0.008);   // brow
    z += 0.0045 * g2(ax, y, 0.04, -0.026, 0.02, 0.018);   // cheeks
    z += 0.006 * g2(ax, y, 0, -0.0515, 0.017, 0.0055) + 0.0062 * g2(ax, y, 0, -0.062, 0.0145, 0.0055) - 0.0035 * g2(ax, y, 0, -0.0565, 0.02, 0.0022); // lips
    z += 0.007 * g2(ax, y, 0, -0.09, 0.02, 0.014);        // chin
    return z;
  };
  for (let j = 0; j <= nv; j++) {
    const row = [], ph = (j / nv - 0.5) * Math.PI, y = Math.sin(ph) * 0.117, cr = Math.cos(ph);
    for (let i = 0; i <= nu; i++) {
      // denser columns on the face
      let a = ((i % nu) / nu) * TAU; if (a > Math.PI) a -= TAU; a = a * (0.55 + 0.45 * Math.abs(a / Math.PI));
      const front = Math.max(0, Math.cos(a));
      const jaw = smooth(0.0, -0.1, y); // narrows towards the chin
      let x = Math.sin(a) * cr * lerp(0.0755, 0.05, jaw * 0.95), z = Math.cos(a) * cr * (Math.cos(a) > 0 ? lerp(0.088, 0.086, jaw) : lerp(0.098, 0.062, jaw));
      if (y < -0.05 && z > 0) z += 0.012 * smooth(-0.05, -0.1, y);
      let yy = y + (y < 0 ? -0.006 * front * jaw : 0);
      z += faceZ(x, y) * smooth(0.15, 0.6, front);
      const col = skin.clone(), ax = Math.abs(x);
      if (front > 0.2) {
        col.lerp(shade, 0.35 * g2(ax, y, 0.04, -0.028, 0.02, 0.016));
        col.lerp(lip, clamp01(0.95 * (g2(ax, y, 0, -0.0522, 0.0155, 0.0033) + g2(ax, y, 0, -0.0605, 0.0125, 0.004)) - 0.25));
        col.lerp(new THREE.Color('#6d3a30'), 0.7 * g2(ax, y, 0, -0.0562, 0.0155, 0.0011));
        col.lerp(brow, clamp01(1.5 * g2(ax, y - (ax - 0.03) * 0.12, 0.033, 0.0245, 0.0165, 0.0035)));
        col.lerp(new THREE.Color('#5a3428'), 0.75 * g2(ax, y, 0.031, 0.009, 0.0165, 0.005));
      }
      row.push(s.v(V(c.x + x, c.y + yy, c.z + z), col, M.skin, H));
    }
    grid.push(row);
  }
  s.sheet(grid);
  // eyes
  const pupil = new THREE.Color('#0b0d10'), iris = new THREE.Color(C.iris), white = new THREE.Color(C.white);
  for (const sd of [1, -1]) {
    const e = V(sd * 0.0305, c.y + 0.0035, c.z + 0.0735), gr = [], n = 28;
    for (let j = 0; j <= n; j++) { const row = []; for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, almond = Math.sqrt(Math.max(0, 1 - u * u)), yy = v * almond * (v > 0 ? 0.0092 : 0.0066) + u * sd * 0.0012;
      const x = u * 0.0152, d = Math.hypot(x, yy - 0.0006);
      const col = d < 0.003 ? pupil : d < 0.0076 ? iris.clone().lerp(pupil, d > 0.0064 ? 0.55 : 0.1) : white.clone();
      col.multiplyScalar(lerp(1, 0.55, smooth(0.2, 1, v))); if (Math.hypot(x - 0.002, yy - 0.003) < 0.0012) col.set('#ffffff');
      row.push(s.v(V(e.x + x, e.y + yy, e.z + 0.0035 * (1 - u * u) - Math.abs(u) ** 2 * (u * sd > 0 ? 0.009 : 0.002)), col, M.eye, H));
    } gr.push(row); }
    s.sheet(gr);
    const L = (u, k) => V(e.x + u * 0.016, e.y + Math.sqrt(Math.max(0, 1 - u * u)) * 0.0092 + u * sd * 0.0012 + k, e.z + 0.0045 * (1 - u * u) - u * u * (u * sd > 0 ? 0.0075 : 0.001) + 0.0012);
    s.lock([-1, -0.5, 0, 0.5, 1].map((u) => L(u, 0.0004)), (t) => [0.0014, 0.0012 + 0.001 * Math.sin(t * Math.PI)], { col: '#1c1718', mat: M.cloth, b: H, n: 10, seg: 5 });
    // ear
    s.ball(V(sd * 0.0775, c.y - 0.008, c.z - 0.008), { x: 0.009, y: 0.027, z: 0.016 }, C.skin, M.skin, H, 7);
  }
  // neck
  s.loft([{ c: [0, 1.43, -0.016], rx: 0.058, rz: 0.055, b: [['chest', 1]] }, { c: [0, 1.47, -0.012], rx: 0.047, rz: 0.047, b: [['neck', 1]] }, { c: [0, 1.53, -0.004], rx: 0.044, rz: 0.046, b: [['neck', 0.6], ['head', 0.4]] }, { c: [0, 1.58, 0.0], rx: 0.046, rz: 0.05, b: H }], { col: C.skin, mat: M.skin });
  // hair cap with a parted hairline
  const cap = []; const hv = 20, hu = 48;
  for (let j = 0; j <= hv; j++) { const row = []; for (let i = 0; i <= hu; i++) {
    const a = ((i % hu) / hu) * TAU, ca = Math.cos(a), lo = ca > 0 ? lerp(-0.12, 0.47, smooth(0.0, 0.5, ca)) : lerp(-0.12, -0.52, smooth(0, 0.6, -ca));
    const ph = lerp(lo * 1.5, Math.PI / 2, j / hv), cr = Math.cos(ph), groove = 1 + 0.018 * Math.sin(a * 17 + j * 0.2) * cr;
    const k = 1 + 0.02 * smooth(0, 0.15, j / hv);
    row.push(s.v(V(Math.sin(a) * cr * 0.0835 * groove * k, c.y + Math.sin(ph) * 0.1285 * k, c.z + ca * cr * (ca > 0 ? 0.0955 : 0.107) * groove * k), new THREE.Color(C.hair).lerp(new THREE.Color(C.hairD), 0.5 - 0.5 * Math.sin(a * 17)), M.hair, H));
  } cap.push(row); }
  s.sheet(cap);
  const r = s.r;
  // swept fringe
  for (let i = 0; i < 11; i++) {
    const t = i / 10, a = lerp(-1.15, 1.2, t), x0 = Math.sin(a * 0.8) * 0.05, L = lerp(0.075, 0.125, Math.abs(t - 0.38) * 1.7) * (0.9 + r() * 0.2), sw = t < 0.36 ? -1 : 1;
    const rt = V(x0, c.y + 0.112 - Math.abs(x0) * 0.35, c.z + 0.055), m = V(Math.sin(a) * 0.083, c.y + 0.07, c.z + Math.cos(a) * 0.101), e = V(Math.sin(a + sw * 0.34) * 0.088, c.y + 0.078 - L, c.z + Math.cos(a + sw * 0.34) * 0.098);
    s.lock([rt, rt.clone().lerp(m, 0.55).add(V(0, 0.017, 0.012)), m, e], (q) => [0.0165 * (1 - q * 0.94) + 0.0005, 0.0062 * (1 - q * 0.9) + 0.0004], { col: C.hair, col2: '#dfe5ee', b: H, n: 9, seg: 6 });
  }
  // side locks framing the face
  for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const z = 0.045 - i * 0.03; s.lock([V(sd * 0.06, c.y + 0.085, c.z + z), V(sd * 0.0855, c.y + 0.03, c.z + z + 0.012), V(sd * 0.085, c.y - 0.05, c.z + z + 0.018), V(sd * (0.07 - i * 0.004), c.y - 0.135 + i * 0.02, c.z + z + 0.026)], (q) => [0.015 * (1 - q * 0.92), 0.008 * (1 - q * 0.9)], { col: C.hair, col2: '#dfe5ee', b: H, n: 9, seg: 6, up: V(0, 0, 1) }); }
  // high ponytail
  const B = BONES, bp = (n) => V(B[n][1], B[n][2], B[n][3]);
  s.lock([V(0, 1.728, -0.066), V(0, 1.737, -0.1), V(0, 1.735, -0.125)], () => [0.026, 0.026], { col: C.red, mat: M.cloth, b: [['head', 0.5], ['pony1', 0.5]], n: 5, seg: 12 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, o = i ? 0.024 : 0, off = (k) => V(Math.cos(a) * o * k, Math.sin(a) * o * k * 0.5, Math.sin(a) * o * k), Lk = 0.82 + r() * 0.3;
    s.lock([bp('pony1').add(off(0.5)), bp('pony2').add(off(1.5)), bp('pony3').add(off(1.5)), bp('pony3').lerp(bp('ponyE'), Lk).add(off(1.9))], (q) => { const w = (0.5 + 0.75 * Math.sin(Math.min(1, q * 1.3 + 0.12) * Math.PI * 0.86)) * (1 - q ** 3); return [0.026 * w + 0.0006, 0.02 * w + 0.0006]; },
      { col: i % 2 ? C.hair : C.hairD, col2: '#e4e9f1', n: 14, seg: 7, b: (q) => (q < 0.33 ? [['pony1', 1 - q], ['pony2', q]] : q < 0.66 ? [['pony2', 1 - (q - 0.33) * 3], ['pony3', (q - 0.33) * 3]] : [['pony3', 1]]) });
  }
  // goggles pushed up on the forehead
  const band = (q) => { const a = q * TAU; return V(Math.sin(a) * 0.0815, c.y + 0.062 + 0.018 * Math.cos(a), c.z + Math.cos(a) * (Math.cos(a) > 0 ? 0.099 : 0.1005)); };
  s.lock(Array.from({ length: 25 }, (_, i) => band(i / 24)), () => [0.0115, 0.005], { col: C.leatherD, mat: M.leather, b: H, n: 48, seg: 6 });
  for (const sd of [1, -1]) { const d = V(sd * 0.36, 0.3, 1).normalize(), p = V(sd * 0.0345, c.y + 0.083, c.z + 0.101); s.disc(p, d, 0.0262, 0.0115, C.brass, M.brass, H, 18); s.disc(p.clone().addScaledVector(d, 0.006), d, 0.0205, 0.0082, C.glass, M.glass, H, 18, 0.006); }
  s.lock([V(-0.012, c.y + 0.084, c.z + 0.112), V(0, c.y + 0.087, c.z + 0.115), V(0.012, c.y + 0.084, c.z + 0.112)], () => [0.005, 0.005], { col: C.brass, mat: M.brass, b: H, n: 3, seg: 6 });
}

function buildBody(s) {
  const hip = [['hips', 1]], sp = [['spine', 1]], ch = [['chest', 1]], mix = (a, b, t) => [[a, 1 - t], [b, t]];
  // padded undersuit
  const bust = (k) => (a, sn, cs) => 1 + k * Math.max(0, cs) * (0.35 + 0.65 * Math.exp(-(((Math.abs(sn) - 0.5) / 0.3) ** 2)));
  s.loft([
    { c: [0, 0.83, 0], rx: 0.085, rz: 0.075, b: hip }, { c: [0, 0.87, -0.004], rx: 0.142, rz: 0.104, b: hip }, { c: [0, 0.925, -0.008], rx: 0.163, rz: 0.117, b: hip }, { c: [0, 0.98, -0.006], rx: 0.154, rz: 0.108, b: hip },
    { c: [0, 1.035, -0.002], rx: 0.132, rz: 0.095, b: mix('hips', 'spine', 0.5) }, { c: [0, 1.09, 0], rx: 0.12, rz: 0.089, b: sp }, { c: [0, 1.15, 0.001], rx: 0.124, rz: 0.092, b: mix('spine', 'chest', 0.3) },
    { c: [0, 1.21, 0], rx: 0.139, rz: 0.1, b: mix('spine', 'chest', 0.75), f: bust(0.08) }, { c: [0, 1.27, 0], rx: 0.151, rz: 0.106, b: ch, f: bust(0.2) }, { c: [0, 1.325, -0.004], rx: 0.158, rz: 0.108, b: ch, f: bust(0.13) },
    { c: [0, 1.375, -0.01], rx: 0.155, rz: 0.1, b: ch }, { c: [0, 1.415, -0.014], rx: 0.128, rz: 0.083, b: ch }, { c: [0, 1.445, -0.015], rx: 0.082, rz: 0.066, b: ch }, { c: [0, 1.462, -0.014], rx: 0.056, rz: 0.054, b: ch },
  ], { seg: 32, col: C.cloth, mat: M.cloth, capA: true });

  // Cuirass: hide bodice with a scale chest and steel ribs
  const torso = [[1.045, 0.139, 0.102], [1.1, 0.13, 0.098], [1.155, 0.133, 0.1], [1.21, 0.148, 0.109], [1.27, 0.161, 0.115], [1.33, 0.166, 0.115], [1.385, 0.158, 0.104]];
  const at = (y) => { let i = 0; while (i < torso.length - 2 && y > torso[i + 1][0]) i++; const a = torso[i], b = torso[i + 1], t = clamp01((y - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
  const tb = (y) => (y < 1.09 ? mix('hips', 'spine', smooth(1.0, 1.09, y)) : y < 1.24 ? mix('spine', 'chest', smooth(1.1, 1.24, y)) : ch);
  s.loft([1.045, 1.085, 1.13, 1.175, 1.215].map((y) => { const [a, b] = at(y); return { c: [0, y, 0], rx: a + 0.004, rz: b + 0.004, b: tb(y), f: bust(y > 1.18 ? 0.1 : 0.02) }; }), { seg: 32, col: C.hide, mat: M.leather });
  const surf = (a, y, o) => { const [rx, rz] = at(y); const sn = Math.sin(a), cs = Math.cos(a), k = bust(lerp(0.02, 0.2, smooth(1.14, 1.27, y)) * smooth(1.4, 1.3, y))(a, sn, cs); return V(sn * (rx * k + o), y, cs * (rz * k + o) - 0.005 * smooth(1.25, 1.4, y)); };
  // scale bodice, front and back
  s.plate((u, v) => { const a = (u - 0.5) * 2.5, y = lerp(1.185 + 0.03 * Math.cos((u - 0.5) * Math.PI * 2), 1.4 - 0.022 * Math.cos((u - 0.5) * Math.PI), v); return surf(a, y, 0.012); }, { nu: 22, nv: 12, th: 0.01, col: C.scale, mat: M.scale, b: (u, v) => tb(lerp(1.19, 1.38, v)), rim: C.leather });
  s.plate((u, v) => surf(Math.PI + (u - 0.5) * 2.7, lerp(1.19, 1.385, v), 0.012), { nu: 18, nv: 8, th: 0.01, col: C.leather, mat: M.leather, b: (u, v) => tb(lerp(1.19, 1.38, v)), rim: C.leatherD });
  // steel rib bands and central clasp
  for (const [y, w] of [[1.075, 0.98], [1.125, 0.86], [1.17, 0.74]]) s.plate((u, v) => surf((u - 0.5) * 2 * w, y + (v - 0.5) * 0.034 - 0.014 * Math.cos((u - 0.5) * 3.1), 0.011 + 0.004 * Math.sin(v * Math.PI)), { nu: 14, nv: 3, th: 0.006, col: C.steel, mat: M.steel, b: tb(y), rim: C.steelD });
  for (const y of [1.06, 1.11, 1.155]) s.disc(surf(0, y, 0.016), V(0, 0, 1), 0.0095, 0.004, C.brass, M.brass, tb(y), 10, 0.004);
  // diagonal weapon strap across the chest and back
  const strap = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = lerp(-0.95, 1.45, t), y = lerp(1.4, 1.03, t); strap.push(surf(a, Math.min(y, 1.385), 0.02).setY(y)); }
  s.lock(strap, () => [0.017, 0.0042], { col: C.strap, mat: M.leather, b: (t) => tb(lerp(1.4, 1.03, t)), n: 26, seg: 6, up: V(1, 0.5, 0) });
  const sb = surf(-0.1, 1.265, 0.028); s.disc(sb, V(-0.1, 0, 1), 0.019, 0.005, C.brass, M.brass, ch, 14, 0.003);

  // belt and pouches
  s.loft([0.965, 0.985, 1.012, 1.03].map((y, i) => ({ c: [0, y, -0.004], rx: [0.167, 0.169, 0.158, 0.148][i], rz: [0.121, 0.122, 0.114, 0.107][i], b: hip, tx: 0 })), { seg: 32, col: C.leatherD, mat: M.leather });
  s.loft([0.935, 0.95, 0.972].map((y, i) => ({ c: [0, y, -0.005], rx: [0.173, 0.176, 0.174][i], rz: [0.126, 0.128, 0.126][i], b: hip, tx: -0.17 })), { seg: 32, col: C.leather, mat: M.leather });
  s.disc(V(0, 0.998, 0.117), V(0, 0, 1), 0.03, 0.006, C.brass, M.brass, hip, 20, 0.007); s.disc(V(0, 0.998, 0.125), V(0, 0, 1), 0.014, 0.004, C.red, M.glass, hip, 14, 0.006);
  const pouch = (x, y, z, w, h, d, col, bone = hip) => {
    s.loft([0, 0.12, 0.5, 0.85, 1].map((t) => ({ c: [x, y + (t - 0.5) * h, z], rx: w * (0.82 + 0.2 * Math.sin(t * 3.1)), rz: d * (0.78 + 0.25 * Math.sin(t * 3.1)), e: 4, b: bone })), { seg: 16, col, mat: M.leather, capA: true, capB: true });
    s.loft([0.55, 0.62, 1.02, 1.08].map((t, i) => ({ c: [x, y + (t - 0.5) * h, z + Math.sign(z || 1) * 0.004], rx: w * [1.05, 1.1, 1.05, 0.7][i], rz: d * [1.12, 1.16, 1.06, 0.7][i], e: 4, b: bone })), { seg: 16, col: C.leatherD, mat: M.leather, capB: true });
    s.disc(V(x, y + h * 0.08, z + Math.sign(z || 1) * (d + 0.008)), V(0, 0, Math.sign(z || 1)), 0.008, 0.003, C.brass, M.brass, bone, 8, 0.003);
  };
  pouch(-0.085, 0.925, -0.148, 0.046, 0.085, 0.03, C.leather); pouch(0.07, 0.93, -0.148, 0.04, 0.07, 0.027, '#7c5232'); pouch(-0.182, 0.915, 0.02, 0.026, 0.1, 0.048, C.leather);

  // fur trim round the hips
  const fr = s.r; for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU + fr() * 0.08, x = Math.sin(a), z = Math.cos(a), L = 0.06 + fr() * 0.035; s.lock([V(x * 0.165, 0.95, z * 0.12 - 0.005), V(x * 0.192, 0.925, z * 0.147 - 0.005), V(x * 0.19, 0.94 - L, z * 0.145 - 0.005)], (q) => [0.02 * (1 - q * 0.9), 0.008 * (1 - q * 0.85)], { col: C.fur, col2: C.furL, mat: M.fur, b: hip, n: 4, seg: 5, up: V(x, 0, z) }); }

  // cloth panels front and back
  for (const [k, z0, sgn, L0, W] of [['F', 0.128, 1, 0.36, 0.062], ['B', -0.125, -1, 0.4, 0.085]]) {
    s.plate((u, v) => { const w = lerp(W, W * 1.18, v), x = (u - 0.5) * 2 * w, tip = v > 0.86 ? (1 - Math.abs(u - 0.5) * 2) * 0.05 * ((v - 0.86) / 0.14) : 0; return V(x, 0.955 - v * L0 - tip, z0 + sgn * (0.012 + 0.016 * v - Math.abs(u - 0.5) ** 2 * 0.08)); },
      { nu: 8, nv: 14, th: 0.004, col: C.red, mat: M.cloth, rim: C.brass, b: (u, v) => { const t = v * L0 / 0.33; return t < 0.5 ? [['hips', Math.max(0, 1 - t * 5)], [`flap${k}1`, 1]] : [[`flap${k}1`, Math.max(0, 1 - (t - 0.5) * 4)], [`flap${k}2`, Math.min(1, (t - 0.4) * 3)]]; } });
  }
  // layered steel tassets on the left hip, leather guard on the right
  for (let i = 0; i < 4; i++) {
    const y1 = 0.985 - i * 0.068, o = 0.012 + i * 0.011;
    s.plate((u, v) => { const a = Math.PI / 2 + (u - 0.5) * (1.7 - i * 0.12); return V(Math.sin(a) * (0.172 + o + v * 0.016), y1 - v * 0.092 + 0.014 * Math.cos((u - 0.5) * 3.1) * -v, Math.cos(a) * (0.128 + o + v * 0.014)); }, { nu: 12, nv: 4, th: 0.006, col: C.steel, mat: M.steel, rim: C.rim, b: i < 1 ? hip : [['tass', 1]] });
    for (const u of [0.1, 0.9]) { const a = Math.PI / 2 + (u - 0.5) * (1.7 - i * 0.12); s.disc(V(Math.sin(a) * (0.177 + o), y1 - 0.02, Math.cos(a) * (0.132 + o)), V(Math.sin(a), 0, Math.cos(a)), 0.0062, 0.003, C.brass, M.brass, i < 1 ? hip : [['tass', 1]], 8, 0.003); }
  }
  s.plate((u, v) => { const a = -Math.PI / 2 + (u - 0.5) * 1.3; return V(Math.sin(a) * (0.18 + v * 0.02), 0.965 - v * 0.15 * (1 - 0.3 * Math.abs(u - 0.5) * 2), Math.cos(a) * (0.135 + v * 0.02)); }, { nu: 10, nv: 5, th: 0.006, col: C.leather, mat: M.leather, rim: C.leatherD, b: [['hips', 0.7], ['thighR', 0.3]] });

  // scarf: thick scale wrap with a trailing end
  const wrap = (y, rx, rz, h, tilt, off) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU + off; return V(Math.sin(a) * rx, y + tilt * Math.cos(a) + h * Math.sin(a * 2), Math.cos(a) * rz + 0.002); });
  s.lock(wrap(1.447, 0.094, 0.088, 0.005, -0.026, 0), (t) => [0.029 + 0.004 * Math.sin(t * 19), 0.021], { col: C.scale, mat: M.scale, b: [['chest', 0.75], ['neck', 0.25]], n: 40, seg: 10 });
  s.lock(wrap(1.487, 0.08, 0.077, 0.004, -0.02, 1), (t) => [0.024, 0.018 + 0.003 * Math.sin(t * 23)], { col: C.scaleL, mat: M.scale, b: [['chest', 0.45], ['neck', 0.55]], n: 40, seg: 10 });
  const sc = (n) => V(BONES[n][1], BONES[n][2], BONES[n][3]);
  for (const o of [0, 1]) s.lock([sc('scarf1').add(V(-0.02 - o * 0.03, 0.01, 0.02)), sc('scarf1').lerp(sc('scarf2'), 0.5).add(V(-o * 0.03, 0, -0.012)), sc('scarf2').add(V(-o * 0.035, 0, 0)), sc('scarfE').add(V(-o * 0.045, 0.06 * o, 0))], (t) => [0.02 + t * 0.016, 0.0055], { col: C.scale, col2: o ? C.scaleL : C.scale, mat: M.scale, n: 12, seg: 7, up: V(0, 0, 1), b: (t) => (t < 0.45 ? [['chest', Math.max(0, 1 - t * 6)], ['scarf1', 1]] : [['scarf1', 1 - (t - 0.45) * 1.8], ['scarf2', (t - 0.45) * 1.8 + 0.1]]) });
}

function buildArm(s, L) {
  const sd = L ? 1 : -1, n = L ? 'L' : 'R', a = `arm${n}`, f = `fore${n}`, h = `hand${n}`, g = `fing${n}`, c = `clav${n}`, X = (x) => x * sd;
  const ring = (x, y, r, b, k = 1, z = -0.004) => ({ c: [X(x), y, z], rx: r, rz: r * k, b });
  const bare = !L;
  // upper arm and forearm
  s.loft([ring(0.118, 1.418, 0.03, [['chest', 1]]), ring(0.142, 1.412, 0.05, [[c, 0.6], [a, 0.4]]), ring(0.166, 1.39, 0.0555, [[a, 1]]), ring(0.176, 1.34, 0.0505, [[a, 1]]), ring(0.183, 1.27, 0.047, [[a, 1]]), ring(0.19, 1.2, 0.0425, [[a, 1]]), ring(0.194, 1.155, 0.0395, [[a, 0.8], [f, 0.2]]), ring(0.196, 1.125, 0.0392, [[a, 0.5], [f, 0.5]]), ring(0.198, 1.095, 0.0402, [[a, 0.2], [f, 0.8]]), ring(0.2, 1.05, 0.041, [[f, 1]]), ring(0.203, 0.98, 0.0365, [[f, 1]]), ring(0.205, 0.91, 0.0295, [[f, 1]]), ring(0.206, 0.88, 0.0275, [[f, 0.5], [h, 0.5]])],
    { seg: 18, col: bare ? C.skin : C.clothD, mat: bare ? M.skin : M.cloth });
  // sleeve hem
  s.loft([ring(0.17, 1.375, 0.061, [[a, 1]]), ring(0.178, 1.33, 0.0575, [[a, 1]]), ring(0.184, 1.275, 0.0545, [[a, 1]]), ring(0.1845, 1.27, 0.05, [[a, 1]])], { seg: 18, col: C.cloth, mat: M.cloth });
  // glove
  const gl = L ? C.leatherD : C.leather;
  s.loft([ring(0.206, 0.9, 0.034, [[f, 0.6], [h, 0.4]], 1, 0), ring(0.207, 0.872, 0.031, [[h, 1]], 1.05, 0), { c: [X(0.209), 0.845, 0.004], rx: 0.021, rz: 0.041, e: 3, b: [[h, 1]] }, { c: [X(0.21), 0.812, 0.005], rx: 0.0185, rz: 0.044, e: 3, b: [[h, 1]] }, { c: [X(0.21), 0.79, 0.005], rx: 0.0165, rz: 0.041, e: 3, b: [[h, 0.5], [g, 0.5]] }], { seg: 16, col: gl, mat: M.leather, capB: true });
  for (let i = 0; i < 4; i++) { const z = 0.033 - i * 0.0195, len = [0.064, 0.074, 0.07, 0.055][i], tip = bare ? C.skin : gl; s.lock([V(X(0.21), 0.797, z), V(X(0.209), 0.797 - len * 0.5, z + 0.002), V(X(0.201), 0.797 - len, z + 0.001)], (t) => [0.0092 * (1 - t * 0.25), 0.0095 * (1 - t * 0.28) * (t > 0.95 ? 0.5 : 1)], { col: gl, col2: tip, mat: M.leather, b: [[g, 1]], n: 6, seg: 7, up: V(1, 0, 0) }); }
  s.lock([V(X(0.203), 0.853, 0.034), V(X(0.196), 0.83, 0.056), V(X(0.19), 0.8, 0.064)], (t) => [0.0115 * (1 - t * 0.35), 0.0105 * (1 - t * 0.35)], { col: gl, mat: M.leather, b: [[h, 1]], n: 6, seg: 7 });

  if (L) {
    // steel shoulder: three overlapping lames and a crest
    for (let i = 0; i < 4; i++) {
      const y = 1.455 - i * 0.047, R = 0.077 + i * 0.0065;
      s.plate((u, v) => { const t = (u - 0.5) * 3.5, top = i === 0 ? v : 0.35 + v * 0.65, drop = (1 - Math.cos(top * 1.35)) * 0.075; const r = R * Math.sin(Math.min(1.5, 0.35 + top * 1.15)); return V(X(0.158 + Math.cos(t) * r * 1.02 + i * 0.008), y - drop, -0.005 + Math.sin(t) * r * 1.16); }, { nu: 16, nv: 5, th: 0.006, col: C.steel, mat: M.steel, rim: C.rim, ax: V(X(0.15), 1.36, 0), b: i < 2 ? [[c, 0.55], [a, 0.45]] : [[a, 0.8], [c, 0.2]] });
    }
    for (const t of [-1.2, 0, 1.2]) s.disc(V(X(0.158 + Math.cos(t) * 0.0775), 1.408, -0.005 + Math.sin(t) * 0.089), V(Math.cos(t) * sd, 0.3, Math.sin(t)), 0.0075, 0.003, C.brass, M.brass, [[c, 0.55], [a, 0.45]], 8, 0.004);
    s.plate((u, v) => V(X(0.112 - v * 0.022 + u * 0.022), 1.435 + v * 0.085 * Math.sin(u * 2.4 + 0.5), lerp(-0.072, 0.066, u)), { nu: 12, nv: 4, th: 0.006, col: C.steel, mat: M.steel, rim: C.rim, ax: V(0, 1.45, 0), b: [[c, 0.5], ['chest', 0.5]] });
    // full steel vambrace and elbow cop
    s.loft([ring(0.201, 1.07, 0.05, [[f, 1]]), ring(0.2, 1.085, 0.053, [[f, 1]]), ring(0.202, 1.03, 0.049, [[f, 1]]), ring(0.204, 0.96, 0.0435, [[f, 1]]), ring(0.206, 0.915, 0.0415, [[f, 1]]), ring(0.206, 0.9, 0.0465, [[f, 1]]), ring(0.206, 0.896, 0.041, [[f, 1]])], { seg: 18, col: C.steel, mat: M.steel });
    s.disc(V(X(0.232), 1.125, -0.018), V(sd, 0, -0.5), 0.036, 0.008, C.steel, M.steel, [[a, 0.5], [f, 0.5]], 14, 0.014);
  } else {
    // leather spaulder ringed with fur, wrapped bracer
    s.plate((u, v) => { const t = (u - 0.5) * 3.3, r = 0.077 * Math.sin(0.3 + v * 1.25); return V(X(0.155 + Math.cos(t) * r), 1.462 - (1 - Math.cos(v * 1.5)) * 0.1, -0.005 + Math.sin(t) * r * 1.14); }, { nu: 14, nv: 6, th: 0.007, col: C.leather, mat: M.leather, rim: C.leatherD, ax: V(X(0.15), 1.36, 0), b: [[c, 0.5], [a, 0.5]] });
    for (let i = 0; i < 26; i++) { const t = (i / 25 - 0.5) * 3.9, L2 = 0.045 + s.r() * 0.03, cx = Math.cos(t), cz = Math.sin(t); s.lock([V(X(0.157 + cx * 0.07), 1.385, -0.005 + cz * 0.08), V(X(0.16 + cx * 0.086), 1.365, -0.005 + cz * 0.098), V(X(0.164 + cx * 0.082), 1.37 - L2, -0.005 + cz * 0.094)], (q) => [0.016 * (1 - q * 0.9), 0.007 * (1 - q * 0.85)], { col: C.fur, col2: C.furL, mat: M.fur, b: [[a, 0.75], [c, 0.25]], n: 4, seg: 5 }); }
    s.loft([ring(0.2, 1.045, 0.043, [[f, 1]]), ring(0.2, 1.05, 0.0465, [[f, 1]]), ring(0.203, 0.98, 0.0425, [[f, 1]]), ring(0.205, 0.915, 0.0365, [[f, 1]]), ring(0.206, 0.905, 0.039, [[f, 1]]), ring(0.206, 0.897, 0.034, [[f, 1]])], { seg: 18, col: C.leather, mat: M.leather });
    for (const y of [1.025, 0.98, 0.935]) s.loft([ring(0.2025, y + 0.008, lerp(0.041, 0.048, (y - 0.9) / 0.14), [[f, 1]]), ring(0.2025, y, lerp(0.043, 0.05, (y - 0.9) / 0.14), [[f, 1]]), ring(0.2025, y - 0.008, lerp(0.041, 0.048, (y - 0.9) / 0.14), [[f, 1]])], { seg: 16, col: C.leatherD, mat: M.leather });
  }
}

function buildLeg(s, L) {
  const sd = L ? 1 : -1, n = L ? 'L' : 'R', t = `thigh${n}`, k = `shin${n}`, f = `foot${n}`, o = `toe${n}`, X = (x) => x * sd;
  const ring = (x, y, r, b, kz = 1, z = 0, extra = {}) => ({ c: [X(x), y, z], rx: r, rz: r * kz, b, ...extra });
  s.loft([ring(0.078, 0.93, 0.07, [['hips', 0.8], [t, 0.2]], 1.25, -0.004), ring(0.084, 0.88, 0.0845, [['hips', 0.35], [t, 0.65]], 1.13, -0.004), ring(0.088, 0.82, 0.0865, [[t, 1]], 1.06), ring(0.091, 0.74, 0.08, [[t, 1]], 1.05), ring(0.094, 0.66, 0.0705, [[t, 1]], 1.05, 0.002), ring(0.097, 0.58, 0.0605, [[t, 1]], 1.03, 0.004), ring(0.098, 0.535, 0.0555, [[t, 0.75], [k, 0.25]], 1.05, 0.006), ring(0.098, 0.5, 0.0545, [[t, 0.5], [k, 0.5]], 1.05, 0.006), ring(0.099, 0.465, 0.0545, [[t, 0.25], [k, 0.75]], 1.03, 0.002), ring(0.1, 0.4, 0.057, [[k, 1]], 1.05, -0.008), ring(0.1, 0.3, 0.05, [[k, 1]], 1.05, -0.01), ring(0.1, 0.2, 0.039, [[k, 1]], 1.05, -0.012), ring(0.1, 0.12, 0.035, [[k, 0.7], [f, 0.3]], 1.1, -0.014)], { seg: 20, col: L ? C.clothD : C.cloth, mat: M.cloth });
  // thigh strap
  for (const [y, c2] of L ? [[0.7, C.leather]] : [[0.72, C.leather], [0.665, C.leatherD]]) s.loft([ring(0.0925, y + 0.012, 0.0785, [[t, 1]], 1.05), ring(0.0925, y, 0.0815, [[t, 1]], 1.05), ring(0.0935, y - 0.012, 0.0765, [[t, 1]], 1.05)], { seg: 20, col: c2, mat: M.leather });

  // greave: flared cuff, ridged shin, buckled behind
  const ridge = (q) => (a, sn, cs) => 1 + q * Math.max(0, cs) ** 6;
  s.loft([ring(0.099, 0.455, 0.0635, [[k, 1]], 1.06, 0, { f: ridge(0.1) }), ring(0.099, 0.462, 0.07, [[k, 1]], 1.07, 0, { f: ridge(0.12) }), ring(0.1, 0.43, 0.0675, [[k, 1]], 1.06, -0.003, { f: ridge(0.14) }), ring(0.1, 0.36, 0.0655, [[k, 1]], 1.05, -0.007, { f: ridge(0.18) }), ring(0.1, 0.27, 0.0565, [[k, 1]], 1.06, -0.009, { f: ridge(0.2) }), ring(0.1, 0.18, 0.0475, [[k, 1]], 1.1, -0.011, { f: ridge(0.18) }), ring(0.1, 0.13, 0.0475, [[k, 1]], 1.13, -0.011, { f: ridge(0.14) }), ring(0.1, 0.122, 0.043, [[k, 1]], 1.1, -0.011)], { seg: 28, col: C.steel, mat: M.steel });
  for (const y of [0.385, 0.215]) s.loft([ring(0.1, y + 0.012, lerp(0.052, 0.0685, (y - 0.2) / 0.19), [[k, 1]], 1.08, -0.01), ring(0.1, y, lerp(0.0545, 0.071, (y - 0.2) / 0.19), [[k, 1]], 1.08, -0.01), ring(0.1, y - 0.012, lerp(0.051, 0.0675, (y - 0.2) / 0.19), [[k, 1]], 1.08, -0.01)], { seg: 20, col: C.leatherD, mat: M.leather });
  // knee cop: pointed plate with wings
  s.plate((u, v) => { const a = (u - 0.5) * 2.5, y = lerp(0.435, 0.585, v), q = Math.sin(v * Math.PI), pt = Math.max(0, 1 - Math.abs(u - 0.5) * 3.2); return V(X(0.098) + Math.sin(a) * (0.0645 + 0.011 * q), y + (v > 0.5 ? 0.022 * pt : -0.012 * pt), 0.004 + Math.cos(a) * (0.068 + 0.021 * q) + 0.009 * pt * q); }, { nu: 14, nv: 8, th: 0.007, col: C.steel, mat: M.steel, rim: C.rim, ax: [X(0.098), 0], b: [[t, 0.45], [k, 0.55]] });
  s.plate((u, v) => { const a = (u - 0.5) * 2.1; return V(X(0.096) + Math.sin(a) * (0.073 + 0.004 * v), lerp(0.56, 0.655, v) + 0.02 * v * Math.cos(a), 0.003 + Math.cos(a) * (0.08 + 0.004 * v)); }, { nu: 12, nv: 4, th: 0.006, col: C.steel, mat: M.steel, rim: C.rim, ax: [X(0.098), 0], b: [[t, 1]] });

  // sabaton: leather boot under overlapping plates, pointed toe
  const foot = (z, w, hgt, b, y0 = 0.0) => ({ z, w, hgt, b, y0 });
  const secs = [foot(-0.085, 0.022, 0.06, [[f, 1]], 0.008), foot(-0.075, 0.034, 0.095, [[f, 1]]), foot(-0.045, 0.039, 0.13, [[f, 1]]), foot(-0.005, 0.0405, 0.13, [[f, 1]]), foot(0.035, 0.043, 0.1, [[f, 1]]), foot(0.075, 0.047, 0.078, [[f, 0.8], [o, 0.2]]), foot(0.11, 0.047, 0.064, [[f, 0.35], [o, 0.65]]), foot(0.145, 0.04, 0.051, [[o, 1]]), foot(0.175, 0.025, 0.037, [[o, 1]], 0.003), foot(0.195, 0.006, 0.02, [[o, 1]], 0.008)];
  const mk = (list, out, col, mat) => { const g = list.map((q) => { const row = []; for (let i = 0; i <= 14; i++) { const a = ((i % 14) / 14) * TAU, sn = Math.sin(a), cs = Math.cos(a); row.push(s.v(V(X(0.102) + sn * (q.w + out), cs > 0 ? q.y0 + 0.018 + cs * (q.hgt - 0.018 + out) : q.y0 + 0.018 + cs * 0.018, q.z), col, mat, q.b)); } return row; }); s.sheet(g); };
  mk(secs, 0, C.leatherD, M.leather);
  const plates = [[0.012, 0.062], [0.05, 0.1], [0.088, 0.135], [0.122, 0.201]];
  plates.forEach(([z0, z1], i) => s.plate((u, v) => { const z = lerp(z0, z1, v); let j = 0; while (j < secs.length - 2 && z > secs[j + 1].z) j++; const A = secs[j], B = secs[j + 1], q = clamp01((z - A.z) / (B.z - A.z)), w = lerp(A.w, B.w, q), h = lerp(A.hgt, B.hgt, q), a = (u - 0.5) * 2.9, off = 0.0065 + 0.0035 * (1 - v); return V(X(0.102) + Math.sin(a) * (w + off), 0.018 + Math.max(0, Math.cos(a)) * (h - 0.018 + off) * (1 + 0.07 * Math.max(0, Math.cos(a)) ** 8), z); }, { nu: 14, nv: 4, th: 0.005, col: C.steel, mat: M.steel, rim: C.rim, ax: V(X(0.102), -0.2, (z0 + z1) / 2), b: i < 2 ? [[f, 1]] : [[f, 0.25], [o, 0.75]] }));
}

/** Great blade: bone edge riveted to a steel spine, carried diagonally on the back. */
function buildWeapon(s) {
  const b = [['back', 1]], O = V(0.0, 1.16, -0.205), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, -0.62));
  const P = (x, y, z) => V(x, y, z).applyQuaternion(q).add(O); // y along the sword, grip up towards the right shoulder
  // blade points down-left, grip at the top
  const grid = (sec, n, col, mat) => { const g = []; for (const S of sec) { const row = []; for (let i = 0; i <= n; i++) row.push(s.v(S(((i % n) / n) * TAU), typeof col === 'function' ? col(((i % n) / n) * TAU) : col, mat, b)); g.push(row); } s.sheet(g); };
  const Y0 = 0.3, Y1 = -0.92, outline = (t) => { const w = lerp(0.085, 0.118, smooth(0, 0.65, t)) * (t > 0.84 ? Math.sqrt(Math.max(0.0, 1 - ((t - 0.84) / 0.16) ** 2)) : 1); return w + 0.006 * Math.sin(t * 40) * (t < 0.84 ? 1 : 0); };
  const secs = []; for (let i = 0; i <= 40; i++) { const t = i / 40, y = lerp(Y0, Y1, t), w = outline(t) + 0.0005; secs.push((a) => { const cx = Math.cos(a), sx = Math.sin(a); return P(Math.sign(cx) * Math.abs(cx) ** 0.9 * w + 0.01 * Math.sin(t * 3), y, Math.sign(sx) * Math.abs(sx) ** 1.5 * 0.0145); }); }
  grid(secs, 16, C.bone, M.bone);
  s.plate((u, v) => P(lerp(-0.046, 0.046, u) * (1 - 0.45 * smooth(0.55, 1, v)), lerp(Y0 + 0.01, Y1 + 0.2, v), -0.0185 - 0.007 * Math.sin(u * Math.PI)), { nu: 6, nv: 16, th: 0.006, col: C.steelD, mat: M.dark, rim: C.steel, ax: V(0, 1.1, 0.3), b });
  for (let i = 0; i < 6; i++) for (const x of [-0.027, 0.027]) s.disc(P(x * (i > 3 ? 0.75 : 1), 0.24 - i * 0.175, -0.026), V(0, 0, -1).applyQuaternion(q), 0.0085, 0.003, C.brass, M.brass, b, 8, 0.005);
  // wrapped leather binding
  for (const y of [0.2, 0.165, 0.13]) { const w = 0.096; s.lock([P(-w, y, 0), P(-w * 0.7, y, -0.03), P(w * 0.7, y + 0.01, -0.03), P(w, y + 0.01, 0), P(w * 0.7, y, 0.022), P(-w * 0.7, y, 0.022), P(-w, y, 0)], () => [0.014, 0.004], { col: C.strap, mat: M.leather, b, n: 24, seg: 6, up: V(0, 0, 1) }); }
  // guard, grip, pommel
  const g1 = []; for (const [y, w, d] of [[0.3, 0.06, 0.02], [0.305, 0.115, 0.027], [0.335, 0.125, 0.029], [0.345, 0.07, 0.022]]) g1.push((a) => P(Math.cos(a) * w, y + 0.03 * Math.abs(Math.cos(a)) ** 3, Math.sin(a) * d)); grid(g1, 16, C.steelD, M.dark);
  const g2 = []; for (let i = 0; i <= 18; i++) { const r = 0.0155 + 0.0018 * (i % 2); g2.push((a) => P(Math.cos(a) * r, 0.34 + i * 0.0165, Math.sin(a) * r)); } grid(g2, 10, C.red, M.cloth);
  const g3 = []; for (const [y, r] of [[0.635, 0.016], [0.64, 0.027], [0.665, 0.03], [0.685, 0.021], [0.695, 0.0005]]) g3.push((a) => P(Math.cos(a) * r, y, Math.sin(a) * r)); grid(g3, 12, C.brass, M.brass);
}

function hunterMaterial(env) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 });
  return patch(mat, {
    vertexPars: 'attribute vec3 aMat; varying vec3 vMat; varying vec3 vBP; varying vec3 vBN;',
    vertex: 'vMat = aMat; vBP = position; vBN = normal;',
    fragPars: /* glsl */ `varying vec3 vMat; varying vec3 vBP; varying vec3 vBN; float gRough, gMetal, gBump;
      vec4 tri(vec3 p, vec3 w) { return texture2D(uNoiseTex, p.zy) * w.x + texture2D(uNoiseTex, p.xz) * w.y + texture2D(uNoiseTex, p.xy) * w.z; }`,
    diffuse: /* glsl */ `{
      vec3 w = pow(abs(normalize(vBN)), vec3(3.0)); w /= w.x + w.y + w.z;
      vec4 n = tri(vBP * 2.3, w), m = tri(vBP * 7.0, w);
      float id = floor(vMat.z + 0.5); gRough = vMat.x; gMetal = vMat.y; gBump = 0.0;
      vec3 c = diffuseColor.rgb;
      if (id == 0.0) { c *= 0.94 + 0.12 * n.r; }
      else if (id == 1.0) { c *= 0.55 + 0.9 * n.r; c = mix(c, c * 1.7 + 0.02, smoothstep(0.62, 0.85, m.r) * 0.6); gBump = m.a * 0.0011 + n.b * 0.0008; gRough = mix(0.5, 0.82, n.r); }
      else if (id == 2.0) { vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 420.0; float wv = 0.5 + 0.25 * (sin(q.x) + sin(q.y)); c *= (0.72 + 0.35 * wv) * (0.7 + 0.6 * n.r); gBump = wv * 0.0006; }
      else if (id == 3.0) { float wear = smoothstep(0.42, 0.75, n.r); float scr = smoothstep(0.66, 0.9, tri(vBP * vec3(3.0, 19.0, 3.0), w).b); c *= 0.60 + 0.34 * wear; c += scr * 0.05; c = mix(c, vec3(0.13, 0.08, 0.05), smoothstep(0.60, 0.85, m.r * 0.5 + n.r * 0.5) * 0.35); gRough += 0.20 * (1.0 - wear) + 0.1 * (m.a - 0.5); gBump = m.r * 0.0011; }
      else if (id == 4.0) { // overlapping scales
        vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * vec2(62.0, 54.0); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5; vec2 f = fract(q) - vec2(0.5, 0.0);
        float d = length(vec2(f.x * 1.05, f.y - 0.75) ); float e = smoothstep(0.42, 0.78, d); float idn = fract(sin(dot(floor(q), vec2(12.98, 78.23))) * 43758.5);
        c *= (0.72 + 0.5 * idn) * mix(1.15, 0.30, e); gBump = (1.0 - e) * 0.0022 + f.y * 0.0012; gRough = 0.42 + 0.3 * e; }
      else if (id == 5.0) { float st = tri(vBP * vec3(26.0, 3.0, 26.0), w).r; c *= 0.5 + 1.0 * st; gBump = st * 0.0016; }
      else if (id == 6.0) { float st = tri(vBP * vec3(17.0, 1.6, 17.0), w).r; c *= 0.55 + 0.9 * st; gBump = st * 0.0014; gRough = 0.36 + 0.3 * st; }
      else if (id == 7.0) { vec2 bq = vec2(vBP.x * 0.814 + vBP.y * 0.581, vBP.y * 0.814 - vBP.x * 0.581); float st = texture2D(uNoiseTex, bq * vec2(9.0, 0.8)).r; c *= 0.5 + 0.75 * st; c = mix(c, vec3(0.16, 0.10, 0.055), smoothstep(0.55, 0.72, n.r) * 0.5); gBump = st * 0.002 + m.a * 0.0006; }
      diffuseColor.rgb = c; }`,
    normal: /* glsl */ `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
      if (abs(dt) > 1e-12) normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(gBump) * r1 + dFdy(gBump) * r2)); }`,
    hook: (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'); },
  });
}

export function createHunter(env) {
  const s = new Skin();
  buildBody(s); buildHead(s); buildArm(s, true); buildArm(s, false); buildLeg(s, true); buildLeg(s, false); buildWeapon(s);
  const geo = s.geometry(), bones = {}, list = [];
  for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const mesh = new THREE.SkinnedMesh(geo, hunterMaterial(env));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(bones.hips, mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  return { root, mesh, bones };
}
