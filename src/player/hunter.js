// The hunter: an original armoured character modelled in code and skinned to a small skeleton.
// Faces +z in bind pose, +x is the character's left. Units are metres.
import * as THREE from 'three';
import { patch } from '../render/shared.js';
import { lerp, smooth, clamp01, rng } from '../core/math.js';
import { buildBasket, buildLegPouch, buildAnklePouch } from './gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// name: [parent, x, y, z] in bind space
export const BONES = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.06, 0], chest: ['spine', 0, 1.22, -0.005], neck: ['chest', 0, 1.455, -0.012], head: ['neck', 0, 1.535, 0.0],
  clavL: ['chest', 0.045, 1.41, 0], armL: ['clavL', 0.168, 1.398, -0.005], foreL: ['armL', 0.196, 1.125, -0.005], handL: ['foreL', 0.206, 0.882, 0], fingL: ['handL', 0.209, 0.795, 0.004], tipL: ['fingL', 0.206, 0.763, 0.004],
  clavR: ['chest', -0.045, 1.41, 0], armR: ['clavR', -0.168, 1.398, -0.005], foreR: ['armR', -0.196, 1.125, -0.005], handR: ['foreR', -0.206, 0.882, 0], fingR: ['handR', -0.209, 0.795, 0.004], tipR: ['fingR', -0.206, 0.763, 0.004],
  thighL: ['hips', 0.088, 0.915, 0], shinL: ['thighL', 0.098, 0.5, 0.004], footL: ['shinL', 0.1, 0.095, -0.02], toeL: ['footL', 0.104, 0.03, 0.105],
  thighR: ['hips', -0.088, 0.915, 0], shinR: ['thighR', -0.098, 0.5, 0.004], footR: ['shinR', -0.1, 0.095, -0.02], toeR: ['footR', -0.104, 0.03, 0.105],
  pony1: ['head', 0, 1.735, -0.098], pony2: ['pony1', 0, 1.67, -0.2], pony3: ['pony2', 0, 1.54, -0.25], ponyE: ['pony3', 0, 1.38, -0.262],
  scarf1: ['chest', 0.04, 1.425, 0.1], scarf2: ['scarf1', 0.052, 1.315, 0.168], scarfE: ['scarf2', 0.06, 1.17, 0.168],
  flapF1: ['hips', 0, 0.925, 0.118], flapF2: ['flapF1', 0, 0.78, 0.135], flapFE: ['flapF2', 0, 0.6, 0.14],
  flapB1: ['hips', 0, 0.95, -0.118], flapB2: ['flapB1', 0, 0.79, -0.145], flapBE: ['flapB2', 0, 0.58, -0.155],
  tass: ['hips', 0.135, 0.965, 0], back: ['chest', 0, 1.25, -0.14],
};
export const BONE_NAMES = Object.keys(BONES);
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

// surface kinds: [roughness, metalness, pattern]
export const M = { skin: [0.55, 0, 0], leather: [0.62, 0, 1], cloth: [0.9, 0, 2], steel: [0.34, 0.92, 3], dark: [0.45, 0.85, 3], brass: [0.33, 0.95, 3], scale: [0.48, 0.12, 4], fur: [0.95, 0, 5], hair: [0.46, 0.05, 6], glass: [0.06, 0.55, 0], bone: [0.55, 0, 7], eye: [0.4, 0, 0], wicker: [0.58, 0, 8] };
export const C = {
  skin: '#d9a07c', lip: '#b4604f', brow: '#8d8f98', hair: '#bcc2cb', hairD: '#838a98', steel: '#a5a6a3', rim: '#77756f', steelD: '#5c5f63', brass: '#c99a4a', leather: '#6b432a', leatherD: '#3a2518', strap: '#50321f',
  scale: '#c9651a', scaleL: '#dc9a35', cloth: '#2c3f3a', clothD: '#1c2826', hide: '#a98a5e', fur: '#7d5840', furL: '#d6b48e', red: '#8f2c20', scarf: '#d08a2c', scarfD: '#a65f1c', bone: '#ded2b4', glass: '#23333b', white: '#f2efe9', iris: '#2a6478',
};
const KIT = { C, M }, PAL = C;

export class Skin {
  /** index: bone name -> skeleton index */
  constructor(index = BI) { this.index = index; this.p = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.n = []; this.idx = []; this.r = rng(7); }
  v(p, col, mat, bones) {
    this.p.push(p.x, p.y, p.z);
    const c = col.isColor ? col : new THREE.Color(col); this.c.push(c.r, c.g, c.b); this.m.push(...mat);
    let t = 0; for (const b of bones) t += b[1];
    for (let i = 0; i < 4; i++) { const b = bones[i]; this.si.push(b ? this.index[b[0]] : 0); this.sw.push(b ? b[1] / t : 0); }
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

/** look: colours to replace; plain: everyday short hair, no goggles or ponytail, lighter mesh. */
export function buildHead(s, look = {}) {
  const C = { ...PAL, blush: '#c27f60', ...look }, plain = !!look.plain;
  const c = V(0, 1.628, 0.012), H = [['head', 1]], nu = plain ? 64 : 104, nv = plain ? 60 : 96, grid = [];
  const skin = new THREE.Color(C.skin), lip = new THREE.Color(C.lip), brow = new THREE.Color(C.brow), shade = new THREE.Color(C.blush);
  const g2 = (x, y, x0, y0, sx, sy) => Math.exp(-((x - x0) ** 2) / (sx * sx) - ((y - y0) ** 2) / (sy * sy));
  const faceZ = (x, y) => { // extra depth on the front, x/y relative to the head centre
    const ax = Math.abs(x);
    let z = 0;
    z += 0.0138 * g2(ax, y, 0, -0.025, 0.0088, 0.0115) + 0.0075 * g2(ax, y, 0, -0.006, 0.0066, 0.021) + 0.0028 * g2(ax, y, 0.0085, -0.03, 0.0055, 0.007); // nose
    z -= 0.0088 * g2(ax, y, 0.032, 0.002, 0.0205, 0.0145);  // sockets
    z += 0.0042 * g2(ax, y, 0.031, 0.026, 0.024, 0.0085);   // brow
    z += 0.0052 * g2(ax, y, 0.041, -0.024, 0.02, 0.017);   // cheeks
    const sm = y - ax * ax * 11; // corners of the mouth turn up a little
    z += 0.0058 * g2(ax, sm, 0, -0.0515, 0.0165, 0.005) + 0.0064 * g2(ax, sm, 0, -0.0622, 0.0135, 0.0056) - 0.0038 * g2(ax, sm, 0, -0.0565, 0.02, 0.0022); // lips
    z += 0.0075 * g2(ax, y, 0, -0.091, 0.019, 0.014);        // chin
    return z;
  };
  /** Point of the head at angle a (0 = forwards) and height y, relative to the head centre. */
  const face = (a, y) => {
    const cr = Math.sqrt(Math.max(0, 1 - (y / 0.117) ** 2)), front = Math.max(0, Math.cos(a)), jaw = smooth(0.0, -0.1, y); // narrows towards the chin
    const x = Math.sin(a) * cr * lerp(0.0755, 0.047, jaw * 0.95); let z = Math.cos(a) * cr * (Math.cos(a) > 0 ? lerp(0.088, 0.086, jaw) : lerp(0.098, 0.062, jaw));
    if (y < -0.05 && z > 0) z += 0.012 * smooth(-0.05, -0.1, y);
    return V(x, y + (y < 0 ? -0.006 * front * jaw : 0), z + faceZ(x, y) * smooth(0.15, 0.6, front));
  };
  /** The same point found from x and y, o metres in front of the skin, in bind space. */
  const on = (x, y, o = 0) => { const w = Math.sqrt(Math.max(1e-6, 1 - (y / 0.117) ** 2)) * lerp(0.0755, 0.047, smooth(0, -0.1, y) * 0.95); return face(Math.asin(Math.max(-1, Math.min(1, x / w))), y).add(c).add(V(0, 0, o)); };
  for (let j = 0; j <= nv; j++) {
    const row = [], y = Math.sin((j / nv - 0.5) * Math.PI) * 0.117;
    for (let i = 0; i <= nu; i++) {
      // denser columns on the face
      let a = ((i % nu) / nu) * TAU; if (a > Math.PI) a -= TAU; a = a * (0.55 + 0.45 * Math.abs(a / Math.PI));
      const q = face(a, y), col = skin.clone(), ax = Math.abs(q.x), sm = y - ax * ax * 11;
      if (Math.cos(a) > 0.2) {
        col.lerp(shade, 0.55 * g2(ax, y, 0.042, -0.026, 0.02, 0.014) + 0.35 * g2(ax, y, 0, -0.027, 0.009, 0.008));
        col.lerp(lip, clamp01(1.0 * (g2(ax, sm, 0, -0.0522, 0.0155, 0.0033) + g2(ax, sm, 0, -0.061, 0.0125, 0.0045)) - 0.18));
        col.lerp(new THREE.Color('#6d3a30'), 0.85 * g2(ax, sm, 0, -0.0564, 0.0165, 0.0012) + 0.6 * g2(ax, y, 0.0052, -0.0355, 0.0028, 0.0022));
        col.lerp(new THREE.Color('#7a4334'), 0.55 * g2(ax, y, 0.032, 0.014, 0.018, 0.006));
      }
      row.push(s.v(q.add(c), col, M.skin, H));
    }
    grid.push(row);
  }
  s.sheet(grid);
  s.lock([-1, -0.55, 0, 0.55, 1].map((u) => { const x = u * 0.0172; return on(x, -0.0566 + x * x * 11, 0.0004); }), (t) => [0.0007, 0.00085 * Math.sin(t * Math.PI) + 0.00012], { col: '#6b3029', mat: M.skin, b: H, n: 14, seg: 5 });
  // eyes: the iris, its glint and the closing lid are all drawn in the shader (kinds 13 and 14), so they can move
  const EW = 0.0168, EU = 0.0108, ED = 0.0074, EY = 0.002, seed = (look.seed ?? 0) + 1, lidC = new THREE.Color(C.skin).lerp(shade, 0.55).multiplyScalar(0.84);
  for (const sd of [1, -1]) {
    const ex = sd * 0.0318, alm = (u) => Math.sqrt(Math.max(0, 1 - u * u)), n = plain ? 12 : 18, ez = on(ex, EY).z;
    const P = (u, v, o) => V(ex + u * EW, c.y + EY + v * alm(u) * (v > 0 ? EU : ED) + u * sd * 0.0016, ez + o + 0.0026 * (1 - u * u) * (1 - v * v * 0.5) - u * u * (u * sd > 0 ? 0.0078 : 0.0012));
    for (const [k, o, col] of [[13, 0.0012, C.iris], [14, 0.0021, lidC]]) s.sheet(Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1; return s.v(P(u * (k > 13 ? 1.03 : 1), v * (k > 13 ? 1.05 : 1), o), col, [k > 13 ? seed : u, v, k], H); })));
    // lashes with a small wing, the crease above and a faint lower line
    const line = (us, v, o, lift = 0) => us.map((u) => P(u, v, o).add(V(0, lift, 0)));
    const up = line([-1, -0.6, -0.2, 0.2, 0.6, 1], 1, 0.0032), wing = V(sd * 0.0032, 0.0016, -0.0024); if (sd > 0) up[5].add(wing); else up[0].add(wing);
    s.lock(up, (t) => { const q = sd > 0 ? t : 1 - t; return [0.0012, 0.0008 + 0.0013 * q * Math.min(1, (1 - q) * 6)]; }, { col: '#17110f', mat: M.cloth, b: H, n: 18, seg: 5 });
    s.lock(line([-0.85, -0.3, 0.3, 0.9], 1, 0.0022, 0.0038), (t) => [0.0008, 0.0005 * Math.sin(t * Math.PI) + 0.0001], { col: '#8a503c', mat: M.skin, b: H, n: 10, seg: 4 });
    s.lock(line([-0.8, -0.3, 0.3, 0.85], -1, 0.0018), (t) => [0.0008, 0.0005 * Math.sin(t * Math.PI) + 0.0001], { col: '#6b3c30', mat: M.skin, b: H, n: 10, seg: 4 });
    // brow: a tapered arch that follows the bone
    s.lock([[0.0125, 0.0232], [0.022, 0.0268], [0.034, 0.0296], [0.0445, 0.0275], [0.052, 0.0228]].map(([x, y]) => on(sd * x, y, 0.0006)), (t) => [0.0011 * (1 - t * 0.5) + 0.0003, (0.0031 * (1 - t) ** 0.6 + 0.0003) * Math.min(1, t * 9 + 0.35)], { col: new THREE.Color(C.brow).multiplyScalar(0.72), mat: M.hair, b: H, n: 14, seg: 6 });
    // ear
    s.ball(V(sd * 0.0775, c.y - 0.008, c.z - 0.008), { x: 0.009, y: 0.027, z: 0.016 }, new THREE.Color(C.skin).lerp(shade, 0.3), M.skin, H, 7);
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
  if (plain) { // soft fringe and temples
    // one smooth side-swept sheet from the crown to just above the brows, then the temples
    const part = look.part ?? 0.35, n = 30, rows = 8; s.sheet(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, q = lerp(-1.5, 1.5, u), v = j / rows, d = Math.min(1, Math.abs(q - part) / 1.1), end = lerp(0.082, 0.036, smooth(0, 1, d)) + 0.004 * Math.sin(q * 23), y = lerp(0.116, end, v), R = Math.sqrt(Math.max(0.02, 1 - (y / 0.1285) ** 2)), k = 1.045 + 0.05 * Math.sin(v * 2.6) + 0.012 * Math.sin(q * 31 + v * 2); return s.v(V(Math.sin(q) * 0.0835 * R * k, c.y + y, c.z + Math.cos(q) * 0.0975 * R * k), new THREE.Color(C.hair).lerp(new THREE.Color(C.hairD), 0.5 + 0.5 * Math.sin(q * 31)), M.hair, H); })));
    for (const sd of [1, -1]) s.lock([V(sd * 0.079, c.y + 0.05, c.z + 0.035), V(sd * 0.084, c.y + 0.01, c.z + 0.024), V(sd * 0.079, c.y - (look.long ? 0.1 : 0.028), c.z + 0.018)], (t) => [0.017 * (1 - t * 0.75), 0.007 * (1 - t * 0.6)], { col: C.hair, b: H, n: 6, seg: 6, up: V(0, 0, 1) });
    return;
  }
  // swept fringe: broad overlapping clumps parted over the left brow
  for (let i = 0; i < 12; i++) {
    const t = i / 11, a = lerp(-1.2, 1.25, t), x0 = Math.sin(a * 0.8) * 0.05, away = Math.abs(t - 0.62), L = lerp(0.05, 0.118, Math.min(1, away * 1.9)) * (0.92 + r() * 0.16), sw = t < 0.6 ? -1 : 1, lay = i % 2 * 0.0025;
    const rt = V(x0, c.y + 0.112 - Math.abs(x0) * 0.35, c.z + 0.055), m = V(Math.sin(a) * 0.084, c.y + 0.072, c.z + Math.cos(a) * (0.101 + lay)), e = V(Math.sin(a + sw * 0.42) * 0.089, c.y + 0.078 - L, c.z + Math.cos(a + sw * 0.42) * (0.099 + lay));
    s.lock([rt, rt.clone().lerp(m, 0.55).add(V(0, 0.017, 0.012)), m, m.clone().lerp(e, 0.6).add(V(0, 0, 0.004)), e], (q) => [0.021 * (1 - q ** 2.2 * 0.97) * (0.75 + 0.25 * Math.sin(Math.min(1, q * 1.6) * 1.57)) + 0.0003, 0.0068 * (1 - q ** 1.6 * 0.95) + 0.0003], { col: C.hairD, col2: '#e3e8f0', b: H, n: 13, seg: 8 });
  }
  // side locks framing the face
  for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const z = 0.04 - i * 0.033, L = [0.15, 0.118, 0.135][i]; s.lock([V(sd * 0.06, c.y + 0.085, c.z + z), V(sd * 0.0865, c.y + 0.03, c.z + z + 0.01), V(sd * 0.089, c.y - 0.04, c.z + z + 0.014), V(sd * (0.082 - i * 0.003), c.y + 0.015 - L, c.z + z + 0.024)], (q) => { const k = Math.min(1, 0.04 + q * 6); return [0.0185 * (1 - q ** 2.2 * 0.97) * k, 0.009 * (1 - q ** 1.8 * 0.94) * k]; }, { col: C.hairD, col2: '#e3e8f0', b: H, n: 12, seg: 8, up: V(0, 0, 1) }); }
  // high ponytail
  const B = BONES, bp = (n) => V(B[n][1], B[n][2], B[n][3]);
  s.lock([V(0, 1.728, -0.066), V(0, 1.737, -0.1), V(0, 1.735, -0.125)], () => [0.026, 0.026], { col: C.red, mat: M.cloth, b: [['head', 0.5], ['pony1', 0.5]], n: 5, seg: 12 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, o = i ? 0.024 : 0, off = (k) => V(Math.cos(a) * o * k, Math.sin(a) * o * k * 0.5, Math.sin(a) * o * k), Lk = 0.82 + r() * 0.3;
    s.lock([bp('pony1').add(off(0.5)), bp('pony2').add(off(1.5)), bp('pony3').add(off(1.5)), bp('pony3').lerp(bp('ponyE'), Lk).add(off(1.9))], (q) => { const w = (0.5 + 0.75 * Math.sin(Math.min(1, q * 1.3 + 0.12) * Math.PI * 0.86)) * (1 - q ** 3) * Math.min(1, 0.3 + q * 6); return [0.026 * w + 0.0006, 0.02 * w + 0.0006]; },
      { col: i % 2 ? C.hair : C.hairD, col2: '#e4e9f1', n: 14, seg: 7, b: (q) => (q < 0.33 ? [['pony1', 1 - q], ['pony2', q]] : q < 0.66 ? [['pony2', 1 - (q - 0.33) * 3], ['pony3', (q - 0.33) * 3]] : [['pony3', 1]]) });
  }
  // goggles pushed up on the forehead
  const band = (q) => { const a = q * TAU; return V(Math.sin(a) * 0.0915, c.y + 0.064 + 0.018 * Math.cos(a), c.z + Math.cos(a) * (Math.cos(a) > 0 ? 0.107 : 0.109)); };
  s.lock(Array.from({ length: 25 }, (_, i) => band(i / 24)), () => [0.0115, 0.005], { col: C.leatherD, mat: M.leather, b: H, n: 48, seg: 6 });
  for (const sd of [1, -1]) { const d = V(sd * 0.36, 0.3, 1).normalize(), p = V(sd * 0.0345, c.y + 0.084, c.z + 0.106); s.disc(p, d, 0.0262, 0.0115, C.brass, M.brass, H, 18); s.disc(p.clone().addScaledVector(d, 0.006), d, 0.0205, 0.0082, C.glass, M.glass, H, 18, 0.006); }
  s.lock([V(-0.012, c.y + 0.085, c.z + 0.117), V(0, c.y + 0.088, c.z + 0.12), V(0.012, c.y + 0.085, c.z + 0.117)], () => [0.005, 0.005], { col: C.brass, mat: M.brass, b: H, n: 3, seg: 6 });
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
  s.loft([1.045, 1.085, 1.13, 1.175, 1.215].map((y) => { const [a, b] = at(y); return { c: [0, y, 0], rx: a + 0.004, rz: b + 0.004, b: tb(y), f: (q, sn, cs) => bust(y > 1.18 ? 0.1 : 0.02)(q, sn, cs) * (1 + 0.014 * Math.abs(Math.cos(q * 9))) }; }), { seg: 72, col: C.hide, mat: M.cloth });
  const surf = (a, y, o) => { const [rx, rz] = at(y); const sn = Math.sin(a), cs = Math.cos(a), k = bust(lerp(0.02, 0.2, smooth(1.14, 1.27, y)) * smooth(1.4, 1.3, y))(a, sn, cs); return V(sn * (rx * k + o), y, cs * (rz * k + o) - 0.005 * smooth(1.25, 1.4, y)); };
  // scale bodice, front and back
  s.plate((u, v) => { const a = (u - 0.5) * 2.5, y = lerp(1.185 + 0.03 * Math.cos((u - 0.5) * Math.PI * 2), 1.4 - 0.022 * Math.cos((u - 0.5) * Math.PI), v); return surf(a, y, 0.012); }, { nu: 22, nv: 12, th: 0.01, col: C.scale, mat: M.scale, b: (u, v) => tb(lerp(1.19, 1.38, v)), rim: C.leather });
  s.plate((u, v) => surf(Math.PI + (u - 0.5) * 2.7, lerp(1.19, 1.385, v), 0.012), { nu: 18, nv: 8, th: 0.01, col: C.leather, mat: M.leather, b: (u, v) => tb(lerp(1.19, 1.38, v)), rim: C.leatherD });
  // two buckled straps, a lacing down the middle and a wrapped sash at the waist
  for (const y of [1.172, 1.118]) { s.plate((u, v) => surf((u - 0.5) * 2.1, y + (v - 0.5) * 0.019 - 0.008 * Math.cos((u - 0.5) * 3.1), 0.0125), { nu: 18, nv: 2, th: 0.005, col: C.strap, mat: M.leather, b: tb(y), rim: C.leatherD }); const q = 0.2; s.disc(surf(q, y - 0.007, 0.016), V(Math.sin(q), 0, 1), 0.0125, 0.003, C.brass, M.brass, tb(y), 14, 0.001); s.disc(surf(q, y - 0.007, 0.0185), V(Math.sin(q), 0, 1), 0.0075, 0.002, C.leatherD, M.leather, tb(y), 10); }
  s.loft([[1.088, 0.131, 0.1], [1.086, 0.139, 0.108], [1.07, 0.147, 0.115], [1.048, 0.149, 0.117], [1.03, 0.153, 0.119], [1.008, 0.158, 0.122], [0.99, 0.158, 0.118]].map(([y, a, b], i) => ({ c: [0, y, -0.002], rx: a, rz: b, b: tb(y), tx: 0.06, f: (q) => 1 + 0.013 * Math.sin(y * 260 + Math.sin(q) * 2.4) })), { seg: 48, col: C.red, mat: M.cloth });
  buildBasket(s, KIT, surf, tb);

  // belt and pouches
  s.loft([0.965, 0.985, 1.012, 1.03].map((y, i) => ({ c: [0, y, -0.004], rx: [0.167, 0.169, 0.158, 0.148][i], rz: [0.121, 0.122, 0.114, 0.107][i], b: hip, tx: 0 })), { seg: 32, col: C.leatherD, mat: M.leather });
  s.loft([0.935, 0.95, 0.972].map((y, i) => ({ c: [0, y, -0.005], rx: [0.173, 0.176, 0.174][i], rz: [0.126, 0.128, 0.126][i], b: hip, tx: -0.17 })), { seg: 32, col: C.leather, mat: M.leather });
  s.disc(V(0, 0.998, 0.117), V(0, 0, 1), 0.03, 0.006, C.brass, M.brass, hip, 20, 0.007); s.disc(V(0, 0.998, 0.125), V(0, 0, 1), 0.014, 0.004, C.red, M.glass, hip, 14, 0.006);
  const pouch = (x, y, z, w, h, d, col, bone = hip) => {
    s.loft([0, 0.12, 0.5, 0.85, 1].map((t) => ({ c: [x, y + (t - 0.5) * h, z], rx: w * (0.82 + 0.2 * Math.sin(t * 3.1)), rz: d * (0.78 + 0.25 * Math.sin(t * 3.1)), e: 4, b: bone })), { seg: 16, col, mat: M.leather, capA: true, capB: true });
    s.loft([0.55, 0.62, 1.02, 1.08].map((t, i) => ({ c: [x, y + (t - 0.5) * h, z + Math.sign(z || 1) * 0.004], rx: w * [1.05, 1.1, 1.05, 0.7][i], rz: d * [1.12, 1.16, 1.06, 0.7][i], e: 4, b: bone })), { seg: 16, col: C.leatherD, mat: M.leather, capB: true });
    s.disc(V(x, y + h * 0.08, z + Math.sign(z || 1) * (d + 0.008)), V(0, 0, Math.sign(z || 1)), 0.008, 0.003, C.brass, M.brass, bone, 8, 0.003);
  };
  pouch(-0.085, 0.925, -0.148, 0.046, 0.085, 0.03, C.leather); pouch(0.07, 0.93, -0.148, 0.04, 0.07, 0.027, '#7c5232');

  // fur trim round the hips
  for (const [n, y, o, L] of [[64, 0.952, 0.004, 0.072], [56, 0.958, 0.013, 0.05]]) furRing(s, (q) => { const a = q * TAU, x = Math.sin(a), z = Math.cos(a); return [V(x * (0.166 + o), y, z * (0.121 + o) - 0.005), V(x, 0, z)]; }, n, L, hip);

  // cloth panels front and back
  for (const [k, z0, sgn, L0, W] of [['F', 0.128, 1, 0.36, 0.062], ['B', -0.125, -1, 0.4, 0.085]]) {
    s.plate((u, v) => { const w = lerp(W, W * 1.18, v), x = (u - 0.5) * 2 * w, tip = v > 0.86 ? (1 - Math.abs(u - 0.5) * 2) * 0.05 * ((v - 0.86) / 0.14) : 0; return V(x, 0.955 - v * L0 - tip, z0 + sgn * (0.012 + 0.016 * v - Math.abs(u - 0.5) ** 2 * 0.08)); },
      { nu: 8, nv: 14, th: 0.004, col: C.red, mat: M.cloth, rim: C.brass, b: (u, v) => { const t = v * L0 / 0.33; return t < 0.5 ? [['hips', Math.max(0, 1 - t * 5)], [`flap${k}1`, 1]] : [[`flap${k}1`, Math.max(0, 1 - (t - 0.5) * 4)], [`flap${k}2`, Math.min(1, (t - 0.4) * 3)]]; } });
  }
  // layered steel tassets on the left hip; the right thigh carries the vial panel
  for (let i = 2; i >= 0; i--) {
    const y1 = 0.972 - i * 0.07, o = 0.014 + i * 0.01, w = 1.62 - i * 0.13;
    s.plate((u, v) => { const q = (u - 0.5) * 2, a = Math.PI / 2 + q * w * 0.5, r = o + v * 0.018 + 0.004 * Math.exp(-((q / 0.13) ** 2)); return V(Math.sin(a) * (0.172 + r), y1 - v * lerp(0.098, 0.078, q * q) + 0.006 * q * q, Math.cos(a) * (0.128 + r)); }, { nu: 18, nv: 5, th: 0.006, col: C.steel, mat: M.steel, rim: C.brass, ax: [0.06, 0], b: i < 1 ? [['hips', 0.5], ['tass', 0.5]] : [['tass', 1]] });
    for (const u of [-0.8, 0.8]) { const a = Math.PI / 2 + u * w * 0.5; s.disc(V(Math.sin(a) * (0.178 + o), y1 - 0.016, Math.cos(a) * (0.134 + o)), V(Math.sin(a), 0, Math.cos(a)), 0.0062, 0.003, C.brass, M.brass, i < 1 ? [['hips', 0.5], ['tass', 0.5]] : [['tass', 1]], 8, 0.003); }
  }

  // scarf: a loose cloth cowl in soft spiral folds with two trailing ends
  const cowl = [[1.395, 0.088, 0.086, 0.95], [1.402, 0.108, 0.104, 1], [1.418, 0.116, 0.108, 1], [1.438, 0.112, 0.103, 0.9], [1.458, 0.103, 0.096, 0.75], [1.478, 0.094, 0.089, 0.55], [1.496, 0.086, 0.083, 0.45], [1.508, 0.077, 0.075, 0.4], [1.504, 0.066, 0.064, 0.4], [1.48, 0.058, 0.057, 0.4]];
  const fine = []; for (let i = 0; i < cowl.length - 1; i++) for (let j = 0; j < 4; j++) { const q = j / 4, A = cowl[i], B = cowl[i + 1]; fine.push(A.map((v, k) => lerp(v, B[k], q))); }
  s.loft(fine.map(([y, a, b, w]) => ({ c: [0, y, 0.002], rx: a, rz: b, ty: -0.24, b: [['chest', w], ['neck', 1.001 - w]], f: (q) => 1 + 0.055 * Math.sin(2 * q + y * 150) + 0.022 * Math.sin(5 * q - y * 95) + 0.05 * Math.max(0, Math.cos(q)) ** 3 })), { seg: 54, col: C.scarf, mat: M.cloth });
  const sc = (n) => V(BONES[n][1], BONES[n][2], BONES[n][3]);
  for (const o of [0, 1]) s.lock([sc('scarf1').add(V(-0.01 - o * 0.02, 0.012, -0.02)), sc('scarf1').lerp(sc('scarf2'), 0.5).add(V(-o * 0.03, 0, 0.016)), sc('scarf2').add(V(-o * 0.035, 0, 0)), sc('scarfE').add(V(-o * 0.045, 0.06 * o, 0))], (t) => [(0.021 + t * 0.018) * (1 + 0.06 * Math.sin(t * 21)), 0.0055], { col: C.scarf, col2: o ? C.scarfD : C.scarf, mat: M.cloth, n: 16, seg: 8, up: V(0, 0, 1), b: (t) => (t < 0.45 ? [['chest', Math.max(0, 1 - t * 6)], ['scarf1', 1]] : [['scarf1', 1 - (t - 0.45) * 1.8], ['scarf2', (t - 0.45) * 1.8 + 0.1]]) });
}

/** Cloth folds: a gentle ripple that differs from ring to ring. */
const folds = (k, n, ph) => (a) => 1 + k * (0.6 * Math.sin(a * n + ph) + 0.4 * Math.sin(a * (n + 2) - ph * 1.7));
/** Finger or strap end: full width, rounded off over the last stretch. */
const tipped = (t, from = 0.84) => Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (t - from) / (1 - from)) ** 2));
/** Fur made of overlapping tufts round a ring; at(a) -> [root, outward normal]. */
function furRing(s, at, n, len, b) {
  const r = s.r, dark = new THREE.Color(C.fur), light = new THREE.Color(C.furL);
  for (let i = 0; i < n; i++) {
    const a = (i + r() * 0.7) / n, [p, o] = at(a), L = len * (0.7 + r() * 0.6), side = V(o.z, 0, -o.x).multiplyScalar((r() - 0.5) * 0.024), lift = 0.012 + r() * 0.01;
    s.lock([p, p.clone().addScaledVector(o, lift).add(V(0, -L * 0.3, 0)), p.clone().addScaledVector(o, lift * 1.1).add(side).add(V(0, -L, 0))], (q) => [0.0135 * (1 - q * 0.9), 0.0065 * (1 - q * 0.85)], { col: dark.clone().multiplyScalar(0.7 + r() * 0.45), col2: light.clone().multiplyScalar(0.75 + r() * 0.35), mat: M.fur, b, n: 4, seg: 5, up: o });
  }
}

function buildArm(s, L) {
  const sd = L ? 1 : -1, n = L ? 'L' : 'R', a = `arm${n}`, f = `fore${n}`, h = `hand${n}`, g = `fing${n}`, e = `tip${n}`, c = `clav${n}`, X = (x) => x * sd;
  const ring = (x, y, r, b, k = 1, z = -0.004, extra = {}) => ({ c: [X(x), y, z], rx: r, rz: r * k, b, ...extra }), A = [[a, 1]], F = [[f, 1]];
  // the arm itself: shoulder cap, biceps in front, triceps behind, a full forearm that flattens into the wrist
  s.loft([ring(0.114, 1.42, 0.03, [['chest', 1]]), ring(0.138, 1.414, 0.05, [[c, 0.6], [a, 0.4]]), ring(0.163, 1.392, 0.057, [[a, 0.85], [c, 0.15]], 1.04), ring(0.175, 1.345, 0.0515, A, 1.06), ring(0.183, 1.275, 0.0455, A, 1.12, 0.001), ring(0.189, 1.21, 0.0415, A, 1.1), ring(0.194, 1.158, 0.0375, [[a, 0.85], [f, 0.15]], 1.03), ring(0.196, 1.125, 0.0372, [[a, 0.5], [f, 0.5]], 1.04, -0.006), ring(0.199, 1.088, 0.0405, [[a, 0.15], [f, 0.85]], 1.08, -0.002), ring(0.201, 1.04, 0.0415, F, 1.08, 0), ring(0.203, 0.98, 0.0355, F, 1.06), ring(0.205, 0.92, 0.0275, F, 1.18), ring(0.206, 0.88, 0.0235, [[f, 0.5], [h, 0.5]], 1.3)],
    { seg: 20, col: L ? C.clothD : C.skin, mat: L ? M.cloth : M.skin });
  if (L) { // full quilted sleeve, gathered at the elbow and into the bracer
    s.loft([ring(0.15, 1.402, 0.058, [[c, 0.5], [a, 0.5]]), ring(0.168, 1.37, 0.061, A), ring(0.179, 1.3, 0.0565, A, 1.05, -0.004, { f: folds(0.025, 3, 1) }), ring(0.186, 1.23, 0.053, A, 1.06, -0.005, { f: folds(0.045, 3, 2.1) }), ring(0.191, 1.185, 0.0525, A, 1.06, -0.007, { f: folds(0.045, 4, 3) }), ring(0.195, 1.155, 0.0515, [[a, 0.8], [f, 0.2]], 1.08, -0.006, { f: folds(0.05, 4, 4.4) }), ring(0.197, 1.128, 0.0535, [[a, 0.5], [f, 0.5]], 1.1, -0.008, { f: folds(0.05, 4, 0.3) }), ring(0.199, 1.1, 0.0505, [[a, 0.2], [f, 0.8]], 1.08, -0.004, { f: folds(0.045, 4, 1.8) }), ring(0.2, 1.065, 0.051, F, 1.05, -0.002, { f: folds(0.03, 3, 2.6) }), ring(0.202, 1.02, 0.045, F, 1.03)], { seg: 26, col: C.cloth, mat: M.cloth });
  } else { // short sleeve with a rolled cuff
    s.loft([ring(0.15, 1.402, 0.06, [[c, 0.5], [a, 0.5]]), ring(0.168, 1.372, 0.064, A), ring(0.178, 1.33, 0.0625, A, 1.05, -0.004, { f: folds(0.025, 3, 1) }), ring(0.184, 1.285, 0.0615, A, 1.07, -0.003, { f: folds(0.035, 4, 2.4) })], { seg: 24, col: C.cloth, mat: M.cloth });
    s.loft([[1.292, 0.0605], [1.288, 0.0655], [1.27, 0.0675], [1.252, 0.0655], [1.248, 0.0595], [1.256, 0.05]].map(([y, r], i) => ring(0.1845, y, r, A, 1.08, -0.002, { f: folds(0.02, 3, 2.4 + i * 0.2) })), { seg: 24, col: '#3a5249', mat: M.cloth });
  }

  // hands: a tapered palm with a thumb muscle, fingers in three segments with a resting curl
  const gl = L ? C.leatherD : C.leather, skin = L ? gl : C.skin, sk = L ? M.leather : M.skin;
  const palm = (o, col, mat, to = 0.787) => s.loft([ring(0.206, 0.905, 0.0265 + o, [[f, 0.7], [h, 0.3]], 1.2, 0), ring(0.207, 0.878, 0.0235 + o, [[h, 1]], 1.32, 0.001), { c: [X(0.209), 0.85, 0.004], rx: 0.0185 + o, rz: 0.0375 + o, e: 2.6, b: [[h, 1]] }, { c: [X(0.21), 0.82, 0.006], rx: 0.0165 + o, rz: 0.0425 + o, e: 2.8, b: [[h, 1]] }, { c: [X(0.21), to, 0.005], rx: 0.0135 + o, rz: 0.0395 + o, e: 3, b: [[h, 0.6], [g, 0.4]] }], { seg: 18, col, mat, capB: true });
  palm(0, skin, sk, 0.802); palm(0.0024, gl, M.leather, 0.792);
  for (let i = 0; i < 4; i++) {
    const z = 0.0335 - i * 0.0192, len = [0.071, 0.079, 0.074, 0.058][i], curl = 0.006 + i * 0.0028, sp = (1.5 - i) * 0.0022, w = [0.0088, 0.0092, 0.0088, 0.0078][i];
    const pts = [V(X(0.21), 0.8, z), V(X(0.2095 - curl * 0.25), 0.797 - len * 0.34, z + sp * 0.5), V(X(0.2075 - curl), 0.797 - len * 0.68, z + sp), V(X(0.203 - curl * 2.1), 0.797 - len, z + sp)];
    const fb = (t) => (t < 0.36 ? [[g, 1]] : t < 0.52 ? [[g, 1 - (t - 0.36) / 0.16], [e, (t - 0.36) / 0.16 + 1e-3]] : [[e, 1]]), fat = (t) => 1 - t * 0.22 + 0.07 * Math.exp(-(((t - 0.45) / 0.09) ** 2));
    s.lock(pts, (t) => [w * fat(t) * tipped(t), w * 1.02 * fat(t) * tipped(t)], { col: skin, mat: sk, b: fb, n: 12, seg: 8, up: V(1, 0, 0) });
    s.lock([pts[0], pts[1], pts[1].clone().lerp(pts[2], L ? 0.9 : 0.35)], (t) => [(w + 0.0017) * (t > 0.93 ? 0.93 : 1), (w + 0.0017) * (t > 0.93 ? 0.93 : 1)], { col: gl, mat: M.leather, b: (t) => fb(t * (L ? 0.6 : 0.42)), n: 7, seg: 8, up: V(1, 0, 0) });
  }
  const th = [V(X(0.205), 0.862, 0.026), V(X(0.2), 0.84, 0.047), V(X(0.193), 0.815, 0.059), V(X(0.186), 0.787, 0.061)];
  s.lock(th, (t) => [0.0135 * (1 - t * 0.38) * tipped(t), 0.0122 * (1 - t * 0.36) * tipped(t)], { col: skin, mat: sk, b: [[h, 1]], n: 11, seg: 9 });
  s.lock([th[0], th[1], th[1].clone().lerp(th[2], 0.55)], (t) => [0.0152 * (1 - t * 0.2), 0.0138 * (1 - t * 0.2)], { col: gl, mat: M.leather, b: [[h, 1]], n: 6, seg: 9 });

  // overlapping lames that wrap the shoulder like an armadillo's shell
  const shell = (p0, p1, R, col, mat, rim, b, wide = 1.72, flare = 0) => s.plate((u, v) => { const t = (u - 0.5) * 2 * wide, ph = lerp(p0, p1, v), r = R + flare * v * v + 0.0035 * Math.exp(-((t / 0.22) ** 2)), q = Math.sin(ph) * r; return V(X(0.146 + Math.cos(t) * q * 1.02), 1.378 + Math.cos(ph) * r * 1.02, -0.005 + Math.sin(t) * q * 1.12); }, { nu: 22, nv: 6, th: 0.006, col, mat, rim, ax: V(X(0.146), 1.37, 0), b });
  const up = [[c, 0.6], [a, 0.4]], lo = [[a, 0.85], [c, 0.15]];
  if (L) {
    s.loft([ring(0.132, 1.44, 0.05, [[c, 0.8], [a, 0.2]]), ring(0.15, 1.425, 0.07, up), ring(0.163, 1.385, 0.077, [[a, 0.7], [c, 0.3]]), ring(0.172, 1.335, 0.073, A), ring(0.174, 1.325, 0.064, A)], { seg: 20, col: C.leather, mat: M.leather });
    shell(1.72, 2.06, 0.1, C.steel, M.steel, C.brass, A, 1.45, 0.012); shell(1.3, 1.78, 0.0965, C.steel, M.steel, C.brass, lo, 1.56, 0.007); shell(0.82, 1.38, 0.093, C.steel, M.steel, C.brass, lo, 1.66, 0.005); shell(0.12, 0.92, 0.0905, C.steel, M.steel, C.brass, up, 1.75, 0.004);
    for (const t of [-1.25, 1.25]) for (const [ph, b] of [[0.72, up], [1.2, lo], [1.6, lo]]) { const q = Math.sin(ph) * 0.098; s.disc(V(X(0.146 + Math.cos(t) * q), 1.378 + Math.cos(ph) * 0.1, -0.005 + Math.sin(t) * q * 1.12), V(Math.cos(t) * sd, 0.3, Math.sin(t)), 0.0055, 0.003, C.brass, M.brass, b, 8, 0.003); }
    // bracer: leather sleeve laced inside, two steel splints outside
    s.loft([ring(0.2015, 1.052, 0.046, F, 1.06), ring(0.2015, 1.058, 0.0515, F, 1.06), ring(0.202, 1.045, 0.0535, F, 1.06), ring(0.202, 1.03, 0.0495, F, 1.06), ring(0.204, 0.965, 0.0435, F, 1.06), ring(0.206, 0.91, 0.0375, F, 1.14), ring(0.206, 0.9, 0.041, F, 1.14), ring(0.206, 0.89, 0.0405, F, 1.14), ring(0.206, 0.886, 0.034, F, 1.14)], { seg: 22, col: C.leather, mat: M.leather });
    const splint = (y0, y1, r0, r1, w, rim) => s.plate((u, v) => { const t = (u - 0.5) * 2 * w, r = lerp(r0, r1, v) + 0.0045 * Math.exp(-((t / 0.2) ** 2)); return V(X(0.2035 + Math.cos(t) * r), lerp(y0, y1, v) + 0.01 * Math.cos(t * 1.4) * (v - 0.5), Math.sin(t) * r * 1.1); }, { nu: 14, nv: 4, th: 0.0045, col: C.steel, mat: M.steel, rim, b: F, ax: [X(0.203), 0] });
    splint(0.915, 0.985, 0.0435, 0.05, 1.15, C.brass); splint(0.972, 1.045, 0.0505, 0.0565, 1.25, C.brass);
    for (const y of [0.935, 1.008]) s.loft([ring(0.2035, y + 0.007, lerp(0.044, 0.0525, (y - 0.93) / 0.08), F, 1.08), ring(0.2035, y, lerp(0.0465, 0.056, (y - 0.93) / 0.08), F, 1.08), ring(0.2035, y - 0.007, lerp(0.0435, 0.052, (y - 0.93) / 0.08), F, 1.08)], { seg: 20, col: C.leatherD, mat: M.leather });
    s.plate((u, v) => { const t = (u - 0.5) * 2, q = (v - 0.5) * 2; return V(X(0.2325 - t * t * 0.007 - q * q * 0.002), 0.843 + q * 0.021, 0.004 + t * 0.029); }, { nu: 8, nv: 5, th: 0.003, col: C.steel, mat: M.steel, rim: C.brass, b: [[h, 1]], ax: V(X(0.2), 0.84, 0) });
  } else {
    shell(0.15, 1.34, 0.083, C.leather, M.leather, C.leatherD, up, 1.68, 0.006); shell(0.1, 0.78, 0.0885, '#7d5030', M.leather, C.brass, up, 1.62, 0.003);
    s.disc(V(X(0.1735), 1.452, -0.005), V(sd * 0.5, 1, 0), 0.011, 0.004, C.brass, M.brass, up, 12, 0.004);
    furRing(s, (q) => { const t = (q - 0.5) * 4.1; return [V(X(0.15 + Math.cos(t) * 0.079), 1.376, -0.005 + Math.sin(t) * 0.09), V(Math.cos(t) * sd, 0, Math.sin(t))]; }, 44, 0.05, lo);
    // wrapped leather bracer
    s.loft([ring(0.2, 1.05, 0.043, F, 1.06), ring(0.2, 1.056, 0.0475, F, 1.06), ring(0.201, 1.04, 0.0485, F, 1.06), ring(0.203, 0.98, 0.0425, F, 1.06), ring(0.205, 0.92, 0.034, F, 1.16), ring(0.206, 0.902, 0.0345, F, 1.18), ring(0.206, 0.894, 0.031, F, 1.18)], { seg: 20, col: C.leather, mat: M.leather });
    s.lock(Array.from({ length: 37 }, (_, i) => { const t = i / 36, q = t * TAU * 3.5, r = lerp(0.0365, 0.05, t); return V(X(0.2045 - 0.003 * t) + Math.sin(q) * r, lerp(0.912, 1.04, t), -0.003 + Math.cos(q) * r * 1.1); }), () => [0.0075, 0.0026], { col: C.leatherD, mat: M.leather, b: F, n: 84, seg: 5, up: V(0, 1, 0) });
  }
}

function buildLeg(s, L) {
  const sd = L ? 1 : -1, n = L ? 'L' : 'R', t = `thigh${n}`, k = `shin${n}`, f = `foot${n}`, o = `toe${n}`, X = (x) => x * sd, T = [[t, 1]], K = [[k, 1]];
  const ring = (x, y, r, b, kz = 1, z = 0, extra = {}) => ({ c: [X(x), y, z], rx: r, rz: r * kz, b, ...extra }), fo = (q, m, p) => ({ f: folds(q, m, p + (L ? 0 : 1.3)) });
  // loose trousers, bloused over the boot
  s.loft([ring(0.078, 0.935, 0.074, [['hips', 0.8], [t, 0.2]], 1.28, -0.004), ring(0.084, 0.88, 0.0905, [['hips', 0.35], [t, 0.65]], 1.14, -0.004), ring(0.088, 0.82, 0.0925, T, 1.07, 0, fo(0.012, 3, 0)), ring(0.091, 0.755, 0.0885, T, 1.05, 0, fo(0.02, 3, 1)), ring(0.094, 0.69, 0.0845, T, 1.05, 0.001, fo(0.026, 3, 2)), ring(0.096, 0.63, 0.0805, T, 1.04, 0.002, fo(0.035, 4, 3)), ring(0.097, 0.585, 0.0745, [[t, 0.9], [k, 0.1]], 1.05, 0.002, fo(0.045, 4, 4.2)), ring(0.098, 0.545, 0.0755, [[t, 0.72], [k, 0.28]], 1.05, 0.001, fo(0.05, 4, 5)), ring(0.098, 0.505, 0.0705, [[t, 0.5], [k, 0.5]], 1.08, 0.002, fo(0.05, 4, 0.4)), ring(0.099, 0.468, 0.076, [[t, 0.25], [k, 0.75]], 1.05, -0.004, fo(0.05, 4, 1.5)), ring(0.1, 0.43, 0.081, K, 1.05, -0.008, fo(0.05, 5, 2.4)), ring(0.1, 0.398, 0.079, K, 1.05, -0.009, fo(0.045, 5, 3)), ring(0.1, 0.378, 0.067, K, 1.05, -0.008, fo(0.02, 5, 3)), ring(0.1, 0.372, 0.052, K, 1.05, -0.008)], { seg: 30, col: L ? '#26362f' : C.cloth, mat: M.cloth });
  for (const [y, c2] of L ? [[0.69, C.leather]] : [[0.705, C.leather], [0.655, C.leatherD]]) { const r = lerp(0.0795, 0.0895, (y - 0.63) / 0.12); s.loft([ring(0.0935, y + 0.011, r + 0.001, T, 1.05), ring(0.0935, y + 0.008, r + 0.0045, T, 1.05), ring(0.0935, y - 0.008, r + 0.004, T, 1.05), ring(0.0935, y - 0.011, r, T, 1.05)], { seg: 24, col: c2, mat: M.leather }); if (L) s.disc(V(X(0.0935), y, r * 1.05 + 0.005), V(0, 0, 1), 0.0125, 0.003, C.brass, M.brass, T, 12, 0.001); }

  // tall leather boot with a turned cuff, creased at the ankle
  s.loft([ring(0.1, 0.4, 0.056, K, 1.05, -0.008), ring(0.1, 0.405, 0.0705, K, 1.05, -0.008), ring(0.1, 0.395, 0.0745, K, 1.05, -0.008), ring(0.1, 0.362, 0.0705, K, 1.06, -0.009), ring(0.1, 0.357, 0.065, K, 1.06, -0.009), ring(0.1, 0.31, 0.0615, K, 1.08, -0.012), ring(0.1, 0.25, 0.0555, K, 1.1, -0.013), ring(0.1, 0.19, 0.0475, K, 1.1, -0.012, fo(0.012, 3, 1)), ring(0.1, 0.155, 0.0445, [[k, 0.9], [f, 0.1]], 1.14, -0.012, fo(0.03, 3, 2.6)), ring(0.1, 0.132, 0.0465, [[k, 0.65], [f, 0.35]], 1.2, -0.01, fo(0.035, 3, 4)), ring(0.101, 0.11, 0.0435, [[k, 0.35], [f, 0.65]], 1.3, -0.006, fo(0.03, 3, 5.2)), ring(0.101, 0.085, 0.044, [[f, 1]], 1.4, -0.004)], { seg: 26, col: C.leather, mat: M.leather });
  // shin guard: one ridged plate in front, strapped behind
  s.plate((u, v) => { const a = (u - 0.5) * 2.5, y = lerp(0.15, 0.415, v), q = Math.max(0, Math.cos(a)) ** 7, r = lerp(0.0495, 0.0715, smooth(0, 0.85, v)) + 0.0045 + 0.007 * smooth(0.82, 1, v); return V(X(0.1) + Math.sin(a) * r, y + 0.03 * q * (v - 0.35) + 0.014 * (1 - Math.cos(a)) * (v > 0.5 ? -1 : 1), -0.011 + Math.cos(a) * r * 1.09 + 0.008 * q); }, { nu: 18, nv: 10, th: 0.006, col: C.steel, mat: M.steel, rim: C.brass, ax: [X(0.1), -0.01], b: K });
  for (const y of L ? [0.335] : [0.335, 0.215]) { const r = lerp(0.0565, 0.0725, (y - 0.215) / 0.12); const un = { f: (a, sn, cs) => 1 - 0.14 * smooth(0.25, 0.5, cs) }; s.loft([ring(0.1, y + 0.009, r, K, 1.1, -0.01, un), ring(0.1, y, r + 0.0035, K, 1.12, -0.009, un), ring(0.1, y - 0.009, r, K, 1.1, -0.01, un)], { seg: 32, col: C.leatherD, mat: M.leather }); s.disc(V(X(0.1 + r + 0.003), y, -0.008), V(sd, 0, 0), 0.0105, 0.003, C.brass, M.brass, K, 12, 0.001); }
  // knee: padded leather with a small steel cap
  const cop = (w, y0, y1, r, dome, col, mat, rim) => s.plate((u, v) => { const a = (u - 0.5) * 2 * w, q = Math.sin(v * Math.PI), e = Math.cos((u - 0.5) * Math.PI), y = lerp(lerp((y0 + y1) / 2, y0, 0.45 + 0.55 * e), lerp((y0 + y1) / 2, y1, 0.45 + 0.55 * e), v); return V(X(0.098) + Math.sin(a) * (r + dome * 0.3 * q), y, 0.003 + Math.cos(a) * (r * 1.05 + dome * q * e)); }, { nu: 16, nv: 8, th: 0.006, col, mat, rim, ax: [X(0.098), 0], b: (u, v) => [[t, lerp(0.35, 0.65, v)], [k, lerp(0.65, 0.35, v)]] });
  cop(1.25, 0.44, 0.585, 0.0765, 0.008, C.leather, M.leather, C.leatherD); cop(0.8, 0.466, 0.562, 0.0835, 0.008, '#8b8c89', M.steel, C.brass);

  // rounded boot on a thick sole with a heel
  const secs = [[-0.084, 0.02, 0.05], [-0.077, 0.033, 0.085], [-0.05, 0.0405, 0.118], [-0.01, 0.0425, 0.122], [0.03, 0.0435, 0.105], [0.07, 0.047, 0.083], [0.105, 0.0485, 0.069], [0.14, 0.0455, 0.06], [0.168, 0.038, 0.052], [0.186, 0.026, 0.042], [0.194, 0.012, 0.032], [0.1955, 0.001, 0.02]].map(([z, w, hg]) => ({ z, w, hg, b: z < 0.06 ? [[f, 1]] : z < 0.1 ? [[f, 0.65], [o, 0.35]] : z < 0.12 ? [[f, 0.3], [o, 0.7]] : [[o, 1]] }));
  const shoe = (list, out, y0, y1, col, mat) => s.sheet(list.map((q) => Array.from({ length: 19 }, (_, i) => { const a = ((i % 18) / 18) * TAU, sn = Math.sin(a), cs = Math.cos(a), up = y1 ?? q.hg + out, mid = y0 + 0.014, x = Math.sign(sn) * Math.abs(sn) ** (cs > 0 && y1 == null ? 0.8 : 0.35); return s.v(V(X(0.102) + x * (q.w + out) - sd * 0.004 * smooth(0.06, 0.19, q.z), cs > 0 ? mid + Math.abs(cs) ** 0.85 * (up - mid) : mid - Math.abs(cs) ** 0.5 * (mid - y0), q.z * (1 + out * 2.5)), col, mat, q.b); })));
  shoe(secs, 0, 0.008, null, C.leather, M.leather); shoe(secs, 0.0055, 0.002, 0.02, '#1f150e', M.leather); shoe(secs.slice(0, 4).map((q) => ({ ...q, w: q.w - 0.003 })), 0.004, -0.008, 0.012, '#1f150e', M.leather);
  // toe cap, instep plate and ankle strap
  const over = (z0, z1, w, off, col, mat, rim, b) => s.plate((u, v) => { const z = lerp(z0, z1, v); let j = 0; while (j < secs.length - 2 && z > secs[j + 1].z) j++; const A = secs[j], B = secs[j + 1], q = clamp01((z - A.z) / (B.z - A.z)), ww = lerp(A.w, B.w, q) + off, hg = lerp(A.hg, B.hg, q) + off, a = (u - 0.5) * 2 * w, sn = Math.sin(a); return V(X(0.102) + Math.sign(sn) * Math.abs(sn) ** 0.8 * ww - sd * 0.004 * smooth(0.06, 0.19, z), 0.022 + Math.max(0, Math.cos(a)) ** 0.85 * (hg - 0.022), z + off * 0.6); }, { nu: 16, nv: 6, th: 0.004, col, mat, rim, ax: V(X(0.102), -0.1, (z0 + z1) / 2), b });
  over(0.132, 0.1935, 1.5, 0.0035, '#50301d', M.leather, C.leatherD, [[o, 1]]); over(0.03, 0.1, 0.62, 0.0045, '#50301d', M.leather, C.leatherD, (u, v) => [[f, 1 - v * 0.45], [o, v * 0.45 + 1e-3]]);
  s.lock([V(X(0.056), 0.03, -0.012), V(X(0.061), 0.085, 0.012), V(X(0.1), 0.124, 0.026), V(X(0.141), 0.085, 0.012), V(X(0.147), 0.03, -0.012)], () => [0.0085, 0.003], { col: C.leatherD, mat: M.leather, b: [[f, 1]], n: 16, seg: 5, up: V(0, 0, 1) });
  s.disc(V(X(0.147), 0.072, 0.005), V(sd, 0.3, 0), 0.01, 0.003, C.brass, M.brass, [[f, 1]], 12, 0.001);
}

/** Skin, cloth, armour and hide in one material. damage.uHurt (0..1) dirties and scratches it, damage.uHit flashes. */
export function creatureMaterial(env) {
  const damage = { uHurt: { value: 0 }, uHit: { value: 0 }, uLid: { value: -1 }, uGaze: { value: new THREE.Vector2() } }; // uLid: 0 open .. 1 shut, below 0 everyone blinks by themselves
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 });
  patch(mat, {
    extra: damage, final: 'outgoingLight += diffuseColor.rgb * gGlow; outgoingLight += vec3(1.0, 0.10, 0.05) * uHit * (0.16 + 0.9 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));',
    vertexPars: 'attribute vec3 aMat; uniform float uLid; varying vec3 vMat; varying vec3 vBP; varying vec3 vBN;',
    vertex: 'vMat = aMat; vBP = position; vBN = normal; if (aMat.z > 13.5 && aMat.z < 14.5) { float s = aMat.x * 1.37, b = fract(uTime / (3.1 + fract(s) * 1.9) + s); vMat.x = uLid < 0.0 ? max(0.0, 1.0 - abs(b - 0.5) * 48.0) : uLid; }',
    fragPars: /* glsl */ `varying vec3 vMat; varying vec3 vBP; varying vec3 vBN; uniform float uHurt, uHit; uniform vec2 uGaze; float gRough, gMetal, gBump, gGlow;
      // hexagonal scutes: x = distance to the cell edge, y = random per cell
      vec2 hex(vec2 p) { vec2 r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b, id = p - g; return vec2(0.5 - max(abs(g.x), dot(abs(g), vec2(0.5, 0.866))), fract(sin(dot(floor(id * 2.0 + 0.5), vec2(12.98, 78.23))) * 43758.5)); }
      vec4 tri(vec3 p, vec3 w) { return texture2D(uNoiseTex, p.zy) * w.x + texture2D(uNoiseTex, p.xz) * w.y + texture2D(uNoiseTex, p.xy) * w.z; }`,
    diffuse: /* glsl */ `{
      vec3 w = pow(abs(normalize(vBN)), vec3(3.0)); w /= w.x + w.y + w.z;
      vec4 n = tri(vBP * 2.3, w), m = tri(vBP * 7.0, w);
      float id = floor(vMat.z + 0.5); gRough = vMat.x; gMetal = vMat.y; gBump = 0.0; gGlow = 0.0;
      vec3 c = diffuseColor.rgb;
      if (id == 0.0) { c *= 0.94 + 0.12 * n.r; if (vMat.x > 0.5) { gGlow = 0.07; gRough = 0.5 + 0.14 * m.r; gBump = m.a * 0.00012; } }
      else if (id == 1.0) { c *= 0.55 + 0.9 * n.r; c = mix(c, c * 1.7 + 0.02, smoothstep(0.62, 0.85, m.r) * 0.6); gBump = m.a * 0.0011 + n.b * 0.0008; gRough = mix(0.5, 0.82, n.r); }
      else if (id == 2.0) { vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 900.0; float far = 1.0 - smoothstep(0.5, 1.8, fwidth(q.x) + fwidth(q.y)), wv = 0.5 + 0.25 * (sin(q.x) + sin(q.y)) * far; c *= (0.80 + 0.22 * wv) * (0.66 + 0.62 * n.r) * (0.92 + 0.16 * m.r); gBump = wv * 0.0003 * far + n.b * 0.0012; gRough = 0.95; }
      else if (id == 3.0) { float wear = smoothstep(0.42, 0.75, n.r); float scr = smoothstep(0.66, 0.9, tri(vBP * vec3(3.0, 19.0, 3.0), w).b); c *= 0.62 + 0.30 * wear; c += scr * 0.07; c = mix(c, vec3(0.13, 0.08, 0.05), smoothstep(0.60, 0.85, m.r * 0.5 + n.r * 0.5) * 0.35); gRough += 0.20 * (1.0 - wear) + 0.1 * (m.a - 0.5); gBump = m.r * 0.0011; }
      else if (id == 4.0) { // overlapping scales
        vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * vec2(62.0, 54.0); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5; vec2 f = fract(q) - vec2(0.5, 0.0);
        float d = length(vec2(f.x * 1.05, f.y - 0.75) ); float e = smoothstep(0.42, 0.78, d); float idn = fract(sin(dot(floor(q), vec2(12.98, 78.23))) * 43758.5);
        c *= (0.72 + 0.5 * idn) * mix(1.15, 0.30, e); gBump = (1.0 - e) * 0.0022 + f.y * 0.0012; gRough = 0.42 + 0.3 * e; }
      else if (id == 5.0) { float st = tri(vBP * vec3(26.0, 3.0, 26.0), w).r; c *= 0.5 + 1.0 * st; gBump = st * 0.0016; }
      else if (id == 6.0) { float st = tri(vBP * vec3(17.0, 1.6, 17.0), w).r; c *= 0.55 + 0.9 * st; gBump = st * 0.0014; gRough = 0.36 + 0.3 * st; }
      else if (id == 7.0) { vec2 bq = vec2(vBP.x * 0.814 + vBP.y * 0.581, vBP.y * 0.814 - vBP.x * 0.581); float st = texture2D(uNoiseTex, bq * vec2(9.0, 0.8)).r; c *= 0.5 + 0.75 * st; c = mix(c, vec3(0.16, 0.10, 0.055), smoothstep(0.55, 0.72, n.r) * 0.5); gBump = st * 0.002 + m.a * 0.0006; }
      else if (id == 8.0) { c *= 0.62 + 0.72 * n.r; c = mix(c, c * 1.5, smoothstep(0.6, 0.85, m.r) * 0.5); gBump = m.a * 0.0007; gRough = 0.5 + 0.25 * m.r; }
      else if (id == 9.0) { // armadillo armour: metal slot carries the band coordinate, -1 on the solid shields
        gMetal = 0.0; float a = atan(vBP.x, vBP.y - 0.66), far = 1.0;
        if (vMat.y < -0.5) { vec2 q = vec2(a * 0.46, vBP.z) * 27.0; far = 1.0 - smoothstep(0.35, 1.1, fwidth(q.y)); vec2 x = hex(q); float e = smoothstep(0.0, 0.13, x.x); c *= mix(1.0, mix(0.42, 1.12, e) * (0.82 + 0.34 * x.y), far); gBump = (e * 0.0030 + x.x * 0.003) * far; }
        else { float f = fract(vMat.y), u = a * 15.0; far = 1.0 - smoothstep(0.35, 1.1, fwidth(u)); float t = abs(fract(u) - 0.5) * 2.0, tr = smoothstep(-0.10, 0.10, f - 0.12 - t * 0.66); c *= mix(1.0, mix(1.32, 0.66, tr), far) * mix(0.35, 1.0, smoothstep(1.0, 0.72, f)) * mix(0.6, 1.0, smoothstep(0.0, 0.06, f)); gBump = (1.0 - tr) * 0.0026 * far; }
        c *= 0.72 + 0.56 * n.r; gRough = 0.46 + 0.3 * m.r; }
      else if (id == 10.0) { vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 40.0; float far = 1.0 - smoothstep(0.35, 1.1, fwidth(q.x) + fwidth(q.y)); vec2 x = hex(q); float e = smoothstep(0.0, 0.16, x.x); c *= mix(1.0, mix(0.62, 1.08, e) * (0.88 + 0.24 * x.y), far) * (0.7 + 0.6 * n.r); gBump = e * 0.0016 * far + n.b * 0.001; gRough = 0.6 + 0.25 * m.r; }
      else if (id == 11.0) { // sea-slug leaves: a dark net over bright green, glassy blue rims, purple tips. metal slot: 0 middle, 1 edge
        gMetal = 0.0; vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 62.0 + (n.rg - 0.5) * 5.0; float far = 1.0 - smoothstep(0.4, 1.2, fwidth(q.x) + fwidth(q.y)); vec2 x = hex(q); float e = smoothstep(0.02, 0.22, x.x), tip = smoothstep(0.0, 0.12, c.b - c.g), rim = smoothstep(0.80, 0.97, vMat.y);
        c *= mix(1.0, mix(0.42, 1.22, e) * (0.85 + 0.3 * x.y), far * (1.0 - tip)) * (0.8 + 0.4 * n.r); c = mix(c, vec3(0.20, 0.56, 0.52), rim * (0.8 - 0.6 * tip)); gBump = e * 0.0014 * far; gRough = 0.48; gGlow = 0.04 + 0.12 * rim; }
      else if (id == 12.0) { c *= 0.95 + 0.1 * n.r; gRough = 0.3 + 0.14 * m.r; } // smooth, wet skin
      else if (id == 13.0) { // eye, measured in millimetres
        vec2 e = vec2(vMat.x * 16.8, vMat.y * sqrt(max(0.0, 1.0 - vMat.x * vMat.x)) * (vMat.y > 0.0 ? 10.8 : 7.4)), q = e - vec2(0.0, 0.9) - uGaze * vec2(4.0, 2.4); float d = length(q), a = atan(q.y, q.x);
        vec3 white = vec3(0.80, 0.765, 0.735) * mix(1.0, 0.66, smoothstep(0.5, 1.0, abs(vMat.x))), ir = c * (0.75 + 0.35 * sin(a * 23.0 + sin(a * 7.0) * 2.0) * smoothstep(3.0, 6.0, d)) * mix(0.55, 2.1, smoothstep(5.0, -6.5, q.y));
        ir *= mix(1.0, 0.18, smoothstep(6.1, 7.5, d)); ir = mix(ir, vec3(0.008), 1.0 - smoothstep(2.9, 3.4, d)); c = mix(ir, white, smoothstep(7.2, 7.9, d)); c *= mix(1.0, 0.42, smoothstep(0.15, 1.0, vMat.y));
        float glint = (1.0 - smoothstep(1.3, 1.8, length(q - vec2(-2.5, 3.0)))) + 0.45 * (1.0 - smoothstep(0.6, 1.1, length(q - vec2(2.6, -2.8)))); c = mix(c, vec3(1.0), glint); gGlow = 0.05 + 0.75 * glint; gRough = 0.14; gMetal = 0.0; }
      else if (id == 14.0) { float edge = 1.0 - 1.8 * vMat.x; if (vMat.x < 0.02 || (vMat.y < edge && vMat.x < 0.8)) discard; c *= mix(0.12, 1.0, smoothstep(0.05, 0.24, vMat.y - edge)); gGlow = 0.07; gRough = 0.55; gMetal = 0.0; }
      if (uHurt > 0.02 && id < 12.5) { // dirt first, then scratches, then a pale face
        float g = n.g * 0.7 + m.r * 0.5, soil = smoothstep(0.98 - uHurt * 0.52, 1.12 - uHurt * 0.52, g), flesh = (id == 0.0 && vMat.x > 0.5) || id > 8.5 ? 1.0 : 0.0;
        c = mix(c, vec3(0.085, 0.052, 0.030), soil * mix(0.72, 0.5, flesh)); gRough = mix(gRough, 0.9, soil * 0.7); gMetal *= 1.0 - soil * 0.6;
        float cut = smoothstep(0.84, 0.95, tri(vBP * vec3(1.9, 5.5, 1.9) + 0.37, w).b) * smoothstep(0.80 - 0.42 * uHurt, 0.92 - 0.42 * uHurt, tri(vBP * 3.1 + 0.2, w).r + 0.12);
        if (id == 0.0 && vMat.x > 0.5) c = mix(c, vec3(dot(c, vec3(0.35, 0.5, 0.15))) * vec3(1.02, 0.96, 0.92), uHurt * 0.45);
        c = mix(c, mix(vec3(0.05, 0.03, 0.02), vec3(0.30, 0.020, 0.014), flesh), cut * 0.9); }
      diffuseColor.rgb = c; }`,
    normal: /* glsl */ `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
      if (abs(dt) > 1e-12) normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(gBump) * r1 + dFdy(gBump) * r2)); }`,
    hook: (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'); },
  });
  return { material: mat, damage };
}

export function createHunter(env) {
  const s = new Skin(), skin = creatureMaterial(env);
  buildBody(s); buildHead(s); buildArm(s, true); buildArm(s, false); buildLeg(s, true); buildLeg(s, false); buildLegPouch(s, KIT); buildAnklePouch(s, KIT);
  const geo = s.geometry(), bones = {}, list = [];
  for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const mesh = new THREE.SkinnedMesh(geo, skin.material);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(bones.hips, mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  return { root, mesh, bones, damage: skin.damage };
}
