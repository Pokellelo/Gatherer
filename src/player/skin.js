// What people and animals are made of: the skeleton of a person, a mesh builder that skins as it goes, and one surface shader.
// Faces +z in bind pose, +x is the figure's left. Units are metres.
import * as THREE from 'three';
import { patch } from '../render/shared.js';
import { lerp, rng } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// name: [parent, x, y, z] in bind space
export const BONES = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.06, 0], chest: ['spine', 0, 1.22, -0.005], neck: ['chest', 0, 1.455, -0.012], head: ['neck', 0, 1.535, 0.0],
  clavL: ['chest', 0.045, 1.41, 0], armL: ['clavL', 0.168, 1.398, -0.005], foreL: ['armL', 0.196, 1.125, -0.005], handL: ['foreL', 0.206, 0.882, 0], fingL: ['handL', 0.209, 0.795, 0.004], tipL: ['fingL', 0.206, 0.763, 0.004],
  clavR: ['chest', -0.045, 1.41, 0], armR: ['clavR', -0.168, 1.398, -0.005], foreR: ['armR', -0.196, 1.125, -0.005], handR: ['foreR', -0.206, 0.882, 0], fingR: ['handR', -0.209, 0.795, 0.004], tipR: ['fingR', -0.206, 0.763, 0.004],
  thighL: ['hips', 0.088, 0.915, 0], shinL: ['thighL', 0.098, 0.5, 0.004], footL: ['shinL', 0.1, 0.095, -0.02], toeL: ['footL', 0.104, 0.03, 0.105],
  thighR: ['hips', -0.088, 0.915, 0], shinR: ['thighR', -0.098, 0.5, 0.004], footR: ['shinR', -0.1, 0.095, -0.02], toeR: ['footR', -0.104, 0.03, 0.105],
  pony1: ['head', 0, 1.714, -0.086], pony2: ['pony1', 0, 1.722, -0.152], pony3: ['pony2', 0, 1.655, -0.208], ponyE: ['pony3', 0, 1.54, -0.228],
  scarf1: ['chest', 0.04, 1.425, 0.1], scarf2: ['scarf1', 0.052, 1.315, 0.168], scarfE: ['scarf2', 0.06, 1.17, 0.168],
  flapF1: ['hips', 0.142, 1.035, -0.066], flapF2: ['flapF1', 0.172, 0.89, -0.108], flapFE: ['flapF2', 0.186, 0.665, -0.126],
  flapB1: ['hips', 0.116, 1.03, -0.088], flapB2: ['flapB1', 0.134, 0.9, -0.142], flapBE: ['flapB2', 0.14, 0.735, -0.158],
  mask: ['head', 0, 1.706, 0.12], tass: ['hips', 0.135, 0.965, 0], back: ['chest', 0, 1.25, -0.14],
  skirtFL: ['hips', 0.088, 0.93, 0], skirtFR: ['hips', -0.088, 0.93, 0], skirtBL: ['hips', 0.088, 0.93, 0], skirtBR: ['hips', -0.088, 0.93, 0],
  coatL1: ['hips', 0.085, 0.93, -0.15], coatL2: ['coatL1', 0.098, 0.72, -0.19], coatLE: ['coatL2', 0.11, 0.48, -0.215], coatR1: ['hips', -0.085, 0.93, -0.15], coatR2: ['coatR1', -0.098, 0.72, -0.19], coatRE: ['coatR2', -0.11, 0.48, -0.215],
};
export const BONE_NAMES = Object.keys(BONES);
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

// surface kinds: [roughness, metalness, pattern]
export const M = { skin: [0.55, 0, 0], leather: [0.62, 0, 1], cloth: [0.9, 0, 2], steel: [0.34, 0.92, 3], dark: [0.45, 0.85, 3], brass: [0.33, 0.95, 3], scale: [0.48, 0.12, 4], fur: [0.95, 0, 5], hair: [0.46, 0.05, 6], glass: [0.06, 0.55, 0], bone: [0.55, 0, 7], eye: [0.4, 0, 0], wicker: [0.58, 0, 8], ink: [0.45, 0, 18], plaid: [0.9, 0, 19], braid: [0.6, 0, 20] };
/** A person's eye: place on the face, half width, height above and below its middle. The shader below draws it in millimetres. */
export const EYE = { x: 0.0358, y: -0.0155, w: 0.0198, up: 0.0134, low: 0.0104 };
const LINING = '#3a2518';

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
    const acc = new Map(), P = this.p, Q = (v) => Math.round(v * 2e4), small = grid.every((row) => row.every((i) => Math.abs(P[i * 3]) < 3.2 && Math.abs(P[i * 3 + 1]) < 3.2 && Math.abs(P[i * 3 + 2]) < 3.2)); // a number is a much faster key than a text, but has room for 17 bits an axis only
    const key = small ? (i) => ((Q(P[i * 3]) + 65536) * 131072 + Q(P[i * 3 + 1]) + 65536) * 131072 + Q(P[i * 3 + 2]) + 65536 : (i) => `${Q(P[i * 3])},${Q(P[i * 3 + 1])},${Q(P[i * 3 + 2])}`;
    const A = V(), B = V(), D = V();
    for (let t = start; t < this.idx.length; t += 3) {
      const [a, b, c] = [this.idx[t], this.idx[t + 1], this.idx[t + 2]];
      A.fromArray(P, a * 3); B.fromArray(P, b * 3).sub(A); D.fromArray(P, c * 3).sub(A); B.cross(D);
      for (const i of [a, b, c]) { const k = key(i); if (!acc.has(k)) acc.set(k, V()); acc.get(k).add(B); }
    }
    for (const row of grid) for (const i of row) { const n = (acc.get(key(i)) || V(0, 1, 0)).clone().normalize(); this.n[i * 3] = n.x; this.n[i * 3 + 1] = n.y; this.n[i * 3 + 2] = n.z; }
  }
  /** Loft horizontal rings. ring: {c:[x,y,z], rx, rz, e?, b:[[bone,w]], col?, mat?, f?(a)->scale, ty?:tilt} */
  loft(rings, { seg = 20, col = '#808080', mat = M.cloth, capA = false, capB = false } = {}) {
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
  plate(fn, { nu = 10, nv = 6, th = 0.008, col = '#a5a6a3', mat = M.steel, b, rim = null, ax = [0, 0] }) {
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
    const inner = pts.map((row, j) => row.map((p, i) => this.v(p.clone().addScaledVector(nor[j][i], -th), LINING, M.leather, B(i / nu, j / nv))));
    this.sheet(inner);
    const loop = []; for (let i = 0; i <= nu; i++) loop.push([i, 0]); for (let j = 1; j <= nv; j++) loop.push([nu, j]); for (let i = nu - 1; i >= 0; i--) loop.push([i, nv]); for (let j = nv - 1; j >= 0; j--) loop.push([0, j]);
    const g = [0, 1].map((k) => loop.map(([i, j]) => this.v(pts[j][i].clone().addScaledVector(nor[j][i], k ? -th : 0), rim || col, mat, B(i / nu, j / nv))));
    this.sheet(g);
  }
  /** Tapered lock / strap along a curve. size(t) -> [w, h]; bones(t). */
  lock(pts, size, { col = '#808080', col2 = null, mat = M.hair, b, n = 10, seg = 7, up = V(0, 1, 0) }) {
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

/** Skin, cloth, armour and hide in one material. damage.uHurt (0..1) dirties and scratches it, damage.uHit flashes. */
/** person: the face and hair take no shadow from the figure's own head, which would only be a blur at that size. */
export function creatureMaterial(env, person = false) {
  const damage = { uOwn: { value: person ? 0.0015 : 0 }, uHurt: { value: 0 }, uHit: { value: 0 }, uLid: { value: -1 }, uGaze: { value: new THREE.Vector2() } }; // uLid: 0 open .. 1 shut, below 0 everyone blinks by themselves
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 });
  patch(mat, {
    extra: damage, final: 'outgoingLight += diffuseColor.rgb * gGlow; outgoingLight += vec3(1.0, 0.10, 0.05) * uHit * (0.16 + 0.9 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));',
    vertexPars: 'attribute vec3 aMat; uniform float uLid, uOwn; varying vec3 vMat; varying vec3 vBP; varying vec3 vBN;',
    vertex: `vMat = aMat; vBP = position; vBN = normal; if ((aMat.z > 13.5 && aMat.z < 14.5) || (aMat.z > 16.5 && aMat.z < 17.5)) { float s = aMat.x * 1.37, b = fract(uTime / (3.1 + fract(s) * 1.9) + s), shut = uLid < 0.0 ? max(0.0, 1.0 - abs(b - 0.5) * 48.0) : uLid; if (aMat.z > 16.0) transformed.y -= shut * aMat.y; else vMat.x = shut; }`,
    fragPars: /* glsl */ `varying vec3 vMat; varying vec3 vBP; varying vec3 vBN; uniform float uHurt, uHit; uniform vec2 uGaze; float gRough, gMetal, gBump, gGlow, gToon;
      #define SKIN_GLOW 0.09
      // hexagonal scutes: x = distance to the cell edge, y = random per cell
      vec2 hex(vec2 p) { vec2 r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b, id = p - g; return vec2(0.5 - max(abs(g.x), dot(abs(g), vec2(0.5, 0.866))), fract(sin(dot(floor(id * 2.0 + 0.5), vec2(12.98, 78.23))) * 43758.5)); }
      vec4 tri(vec3 p, vec3 w) { return texture2D(uNoiseTex, p.zy) * w.x + texture2D(uNoiseTex, p.xz) * w.y + texture2D(uNoiseTex, p.xy) * w.z; }`,
    diffuse: /* glsl */ `{
      vec3 w = pow(abs(normalize(vBN)), vec3(3.0)); w /= w.x + w.y + w.z;
      vec4 n = tri(vBP * 2.3, w), m = tri(vBP * 7.0, w);
      float id = floor(vMat.z + 0.5); gRough = vMat.x; gMetal = vMat.y; gBump = 0.0; gGlow = 0.0; gToon = 0.0;
      vec3 c = diffuseColor.rgb;
      if (id == 0.0) { if (vMat.x > 0.5) { c *= 0.98 + 0.04 * n.r; gGlow = SKIN_GLOW; gRough = 0.62; gToon = 1.0; } else c *= 0.94 + 0.12 * n.r; }
      else if (id == 1.0) { c *= 0.55 + 0.9 * n.r; c = mix(c, c * 1.7 + 0.02, smoothstep(0.62, 0.85, m.r) * 0.6); gBump = m.a * 0.0011 + n.b * 0.0008; gRough = mix(0.5, 0.82, n.r); }
      else if (id == 20.0) { c *= 0.86 + 0.24 * n.r; gRough = 0.5; gMetal = 0.25; gToon = 0.4; } // gilded trim
      else if (id == 21.0) { c *= 0.84 + 0.3 * n.r; gRough = 0.3; gMetal = 0.0; gGlow = 0.10 + 1.9 * smoothstep(0.62, 0.12, uLum.g) * (0.86 + 0.14 * sin(uTime * 1.7)); } // horn with a light inside that shows after dark
      else if (id == 2.0) { vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 900.0; float far = 1.0 - smoothstep(0.5, 1.8, fwidth(q.x) + fwidth(q.y)), wv = 0.5 + 0.25 * (sin(q.x) + sin(q.y)) * far; c *= (0.88 + 0.14 * wv) * (0.80 + 0.38 * n.r) * (0.95 + 0.10 * m.r); gBump = wv * 0.0003 * far + n.b * 0.0009; gRough = 0.95; gToon = 0.45; }
      else if (id == 19.0) { // checkered loincloth: two colours woven across each other
        vec2 q = vec2(atan(vBP.x, vBP.z) * 0.175, vBP.y) * 36.0, aw = fwidth(q) + 0.02, t = abs(fract(q) - 0.5) * 2.0; float far = 1.0 - smoothstep(0.5, 1.6, aw.x + aw.y), a = smoothstep(0.5 - aw.x * 2.0, 0.5 + aw.x * 2.0, t.x), b = smoothstep(0.5 - aw.y * 2.0, 0.5 + aw.y * 2.0, t.y), th = 0.5 + 0.25 * (sin(q.x * 31.0) + sin(q.y * 31.0)) * far;
        c = mix(vec3(0.80, 0.74, 0.62), c, mix(0.5, (a + b) * 0.5, far)); c *= (0.86 + 0.16 * th) * (0.82 + 0.34 * n.r); gBump = th * 0.0003 * far + n.b * 0.0009; gRough = 0.95; gToon = 0.45; }
      else if (id == 3.0) { float wear = smoothstep(0.42, 0.75, n.r); float scr = smoothstep(0.70, 0.92, tri(vBP * vec3(3.0, 19.0, 3.0), w).b); c *= 0.74 + 0.16 * wear; c += scr * 0.05; c = mix(c, vec3(0.13, 0.08, 0.05), smoothstep(0.64, 0.88, m.r * 0.5 + n.r * 0.5) * 0.22); gRough += 0.06 + 0.12 * (1.0 - wear) + 0.08 * (m.a - 0.5); gBump = m.r * 0.0005; }
      else if (id == 4.0) { // overlapping scales
        vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * vec2(62.0, 54.0); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5; vec2 f = fract(q) - vec2(0.5, 0.0);
        float d = length(vec2(f.x * 1.05, f.y - 0.75) ); float e = smoothstep(0.42, 0.78, d); float idn = fract(sin(dot(floor(q), vec2(12.98, 78.23))) * 43758.5);
        c *= (0.72 + 0.5 * idn) * mix(1.15, 0.30, e); gBump = (1.0 - e) * 0.0022 + f.y * 0.0012; gRough = 0.42 + 0.3 * e; }
      else if (id == 5.0) { float st = tri(vBP * vec3(26.0, 3.0, 26.0), w).r; c *= 0.66 + 0.68 * st; gBump = st * 0.0012; gToon = 0.35; }
      else if (id == 6.0) { float st = tri(vBP * vec3(15.0, 1.3, 15.0), w).r, sh = smoothstep(0.13, 0.03, abs(normalize(vBN).y - 0.36 - (st - 0.5) * 0.5)); c *= 0.78 + 0.40 * st; c += (c * 0.22 + 0.02) * sh; gBump = st * 0.0005; gRough = 0.55; gGlow = 0.03; gToon = 0.75; } // strands and a painted band of light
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
        vec2 q = vMat.xy - vec2(0.0, 1.5) - uGaze * vec2(4.6, 2.4), k = q / vec2(10.3, 12.4); float d = length(k), a = atan(k.y, k.x), lim = ${(EYE.up * 1000).toFixed(1)} * pow(max(0.0, 1.0 - pow(min(1.0, abs(vMat.x) / ${(EYE.w * 1000).toFixed(1)}), 2.3)), 0.58);
        vec3 ir = c * mix(0.30, 1.55, smoothstep(0.75, -0.80, k.y)) * (0.92 + 0.16 * sin(a * 24.0 + sin(a * 7.0) * 2.0) * smoothstep(0.35, 0.75, d)); ir += c * 0.9 * (1.0 - smoothstep(0.0, 0.26, abs(d - 0.60))) * smoothstep(-0.05, -0.75, k.y);
        ir *= mix(1.0, 0.16, smoothstep(0.80, 0.97, d)); ir = mix(ir, vec3(0.006, 0.008, 0.012), 1.0 - smoothstep(0.86, 1.06, length(q / vec2(3.9, 5.2)))); c = mix(ir, vec3(0.84, 0.82, 0.80) * mix(1.0, 0.72, smoothstep(12.0, 19.0, abs(vMat.x))), smoothstep(0.97, 1.04, d)); c *= mix(1.0, 0.42, smoothstep(lim - 6.5, lim - 1.0, vMat.y));
        float glint = 1.0 - smoothstep(0.78, 1.0, length((q - vec2(-3.9, 4.6)) / vec2(2.7, 3.3))); glint = max(glint, 0.55 * (1.0 - smoothstep(0.7, 1.0, length((q - vec2(4.0, -6.2)) / vec2(1.7, 1.5))))); c = mix(c, vec3(1.0), glint); gGlow = 0.06 + 0.8 * glint; gRough = 0.2; gMetal = 0.0; }
      else if (id == 14.0) { if (vMat.y > vMat.x) discard; c *= mix(0.72, 1.0, smoothstep(0.0, 0.16, vMat.x - vMat.y)); gGlow = SKIN_GLOW; gRough = 0.6; gMetal = 0.0; gToon = 1.0; }
      else if (id == 17.0 || id == 18.0) { gGlow = 0.03; gRough = 0.75; gMetal = 0.0; gToon = 1.0; } // lashes, brows, lines
      else if (id == 15.0) { // thick hide: ochre with broken tiger bands over pebbled scales, pale below
        gMetal = 0.0; vec2 q = (w.x > max(w.y, w.z) ? vBP.zy : w.y > w.z ? vBP.xz : vBP.xy) * 58.0 + (n.rg - 0.5) * 2.0; float far = 1.0 - smoothstep(0.35, 1.1, fwidth(q.x) + fwidth(q.y)); vec2 x = hex(q); float e = smoothstep(0.0, 0.2, x.x), side = clamp(vMat.y, 0.0, 1.0);
        float v = vBP.z * 17.0 + 2.2 * sin(vBP.y * 5.0 + vBP.z * 2.0) + (tri(vBP * 0.55, w).r - 0.5) * 11.0, s = sin(v) + 1.5 * (n.g - 0.5) - 0.28 + (1.0 - side) * 2.4;
        c = mix(c, vec3(0.030, 0.022, 0.016), smoothstep(-0.05, 0.25, -s) * 0.93); c *= mix(1.0, mix(0.62, 1.08, e) * (0.86 + 0.28 * x.y), far) * (0.55 + 0.85 * n.r) * mix(1.0, 0.72, smoothstep(0.5, 0.75, m.r)); gBump = e * 0.0014 * far + n.b * 0.0025; gRough = 0.62 + 0.25 * m.r; }
      else if (id == 16.0) { // the great scales: growth rings, jade turning to violet, a worn amber rim. metal slot: 0 middle .. 1 edge
        gMetal = 0.0; float rim = smoothstep(0.80, 0.97, vMat.y), ring = 0.5 + 0.5 * sin(vMat.y * 26.0 + (n.r - 0.5) * 7.0), fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.5);
        c = mix(c * (0.55 + 0.7 * n.g), vec3(0.10, 0.045, 0.20), fr * 0.55); c = mix(c, vec3(0.42, 0.30, 0.11), rim * 0.85); c *= (0.62 + 0.48 * ring) * (0.75 + 0.5 * m.r); c = mix(c, vec3(0.075, 0.115, 0.022) * (0.6 + n.r), smoothstep(0.56, 0.70, n.g + n.b * 0.10) * 0.8 * (1.0 - rim * 0.5)); gBump = ring * 0.0016; gRough = 0.34 + 0.32 * m.r; }
      if (uHurt > 0.02 && id < 12.5) { // dirt first, then scratches, then a pale face
        float g = n.g * 0.7 + m.r * 0.5, soil = smoothstep(0.98 - uHurt * 0.52, 1.12 - uHurt * 0.52, g), flesh = (id == 0.0 && vMat.x > 0.5) || id > 8.5 ? 1.0 : 0.0;
        c = mix(c, vec3(0.085, 0.052, 0.030), soil * mix(0.72, 0.5, flesh)); gRough = mix(gRough, 0.9, soil * 0.7); gMetal *= 1.0 - soil * 0.6;
        float cut = smoothstep(0.84, 0.95, tri(vBP * vec3(1.9, 5.5, 1.9) + 0.37, w).b) * smoothstep(0.80 - 0.42 * uHurt, 0.92 - 0.42 * uHurt, tri(vBP * 3.1 + 0.2, w).r + 0.12);
        if (id == 0.0 && vMat.x > 0.5) c = mix(c, vec3(dot(c, vec3(0.35, 0.5, 0.15))) * vec3(1.02, 0.96, 0.92), uHurt * 0.45);
        c = mix(c, mix(vec3(0.05, 0.03, 0.02), vec3(0.30, 0.020, 0.014), flesh), cut * 0.9); }
      diffuseColor.rgb = c; }`,
    normal: /* glsl */ `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
      if (abs(dt) > 1e-12) normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(gBump) * r1 + dFdy(gBump) * r2)); }`,
    hook: (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 if ((aMat.z < 0.5 && aMat.x > 0.5) || abs(aMat.z - 6.0) < 0.5 || (aMat.z > 12.5 && aMat.z < 14.5) || aMat.z > 16.5) vDirectionalShadowCoord[0].z -= uOwn;
#endif`); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'dotNL = mix(dotNL, smoothstep(0.02, 0.30, dotNL) * 0.80, gToon); // light in two clean tones\n vec3 irradiance = dotNL * directLight.color;')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;'); },
  });
  return { material: mat, damage };
}
