// Webs: the small ones of the golden orb spiders, where silk is gathered, and the great ones the hunter strings from a tree to catch something far larger.
// The threads are drawn in the shader, so they stay fine up close and never flicker far away. The sheet they lie on bulges over whatever has run into it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, GLSL_COMMON } from '../render/shared.js';
import { itemMaterial, mix, tint, vine } from './gatherables.js';
import { Trunk } from './trunks.js';
import { SPECIES_KEYS } from './flora.js';
import { CAMP, HOME, PLAY, TOWN } from './layout.js';
import { clamp, damp, hash2, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0);
export const KEEP = 3, ROUNDS = 4; // how many a hunter can keep up at a time, rounds of work in one
const SLOTS = 4, NU = 34, NV = 20, EDGE = 12, LOW = 0.34, HIGH = 3.75, NEAR = 3.4, FAR = 9.2, POLE = 5.4, TORN = 7; // LOW, HIGH: between these heights it hangs. NEAR, FAR: how far apart the two ends may be. POLE: how far from the tree the pole stands if there is no second one
const REACH = { yang: 9, rain: 4.9, palm: 6, copse: 2.75 }; // how high up a trunk at scale 1 a line will hold

const PATTERN = /* glsl */ `
  uniform vec2 uEdge[${EDGE}]; uniform float uGrow, uTorn, uGap, uThick, uSpokes;
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  /** x: how much of the pixel is silk, y: how much of that is dew. q: metres from the hub, seed: one web's own irregularities. */
  vec2 silk(vec2 q, float seed) {
    float px = max(length(fwidth(q)) * 0.62, 1e-5), r = length(q), a = atan(q.y, q.x), s = (a / 6.28318 + 0.5) * uSpokes, c = 0.0, dew = 0.0, frame = 1e3; bool in0 = false;
    #define THREAD(d, w) (clamp((w) / px, 0.0, 1.0) * (1.0 - smoothstep(max(w, px) * 0.55, max(w, px) * 1.25, d)))
    for (int i = 0; i < ${EDGE}; i++) { vec2 A = uEdge[i], B = uEdge[(i + 1) % ${EDGE}], d = B - A, e = q - A; float k = clamp(dot(e, d) / dot(d, d), 0.0, 1.0), m = length(e - d * k); frame = min(frame, m); if (float(i) + k < uGrow * 4.6 * ${EDGE}.0) c = max(c, THREAD(m, uThick * 1.9)); if ((A.y > q.y) != (B.y > q.y) && q.x < (B.x - A.x) * (q.y - A.y) / (B.y - A.y) + A.x) in0 = !in0; }
    if (!in0) return vec2(c, 0.0);
    // spokes: each a little off its even place
    float i0 = floor(s), lo = -1.0, hi = 1e3; for (float j = -1.0; j < 2.5; j += 1.0) { float n = mod(i0 + j, uSpokes), at = i0 + j + 0.5 * (h1(n + seed * 17.0) - 0.5), t = (at / uSpokes - 0.5) * 6.28318; if (at <= s) lo = max(lo, at); else hi = min(hi, at); if (cos(a - t) > 0.0 && h1(n * 3.7 + seed) < (uGrow - 0.18) * 3.4) c = max(c, THREAD(abs(r * sin(a - t)), uThick)); }
    // the spiral: straight from spoke to spoke, sagging a little towards the hub, and no two turns alike
    float k = clamp((s - lo) / max(hi - lo, 0.01), 0.0, 1.0), rr = r * (1.0 + (0.05 + 0.10 * smoothstep(0.1, 0.9, r)) * 4.0 * k * (1.0 - k)), v = pow(rr / uGap, 0.93) - lo / uSpokes, n = floor(v), f = abs(v - n - 0.5 - 0.34 * (h1(n * 1.3 + seed) - 0.5) - 0.13 * (h1(n + mod(lo + 40.0, uSpokes) * 7.1) - 0.5)) * uGap;
    float done = smoothstep(0.52, 1.0, uGrow), R = 3.4 * (1.0 - done), spun = step(R, rr * (uThick > 0.003 ? 1.0 : 5.0)) * step(0.001, done) * smoothstep(uGap * 0.28, uGap * 0.5, frame) * smoothstep(uGap * 0.55, uGap * 0.95, r);
    spun *= step(0.07, h1(n * 5.1 + mod(lo + 40.0, uSpokes) * 3.3 + seed)); // here and there one is missing
    c = max(c, spun * THREAD(f, uThick * 0.72)); c = max(c, THREAD(abs(r - uGap * 0.42), uThick) * step(0.3, uGrow)); c = max(c, THREAD(r, uThick * 2.4) * step(0.2, uGrow));
    float bead = fract(a * rr / (uThick * 11.0)) - 0.5, size = uThick * 2.1; dew = spun * clamp(size / px, 0.0, 1.0) * (1.0 - smoothstep(size * 0.5, size, length(vec2(bead * uThick * 11.0, f)))); return vec2(max(c, dew), dew);
  }
  /** Silk holds the light: it glows golden against the sun and shows a little of the rainbow. */
  vec4 shine(vec2 w, vec2 q, vec3 P, float gold) {
    vec3 rd = normalize(P - cameraPosition); float s = max(dot(rd, uSunDir), 0.0), lit = bakedSun(P); vec3 tint = mix(vec3(0.93, 0.95, 0.97), vec3(1.0, 0.80, 0.36), gold), bow = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + length(q) * 1.1 + rd.y * 3.0 + rd.x * 2.0));
    float back = 0.16 + 0.5 * s * s + 1.5 * pow(s, 18.0); vec3 c = tint * (uSunCol * lit * back * 0.55 + uSkyAmb * 0.3 + uGndAmb * 0.08) * mix(vec3(1.0), bow * 1.5, 0.28); vec3 d = P - uTorch.xyz; c += tint * uTorchCol * 0.5 * uTorch.w * 0.12 / (1.0 + dot(d, d) * 0.25) * step(0.01, uTorch.w);
    c += w.y * (uSunCol * lit * (0.14 + 2.0 * pow(s, 6.0)) + uSkyAmb * 0.5); return vec4(aerial(c, P), 1.0);
  }`;

/** The great web, one sheet per trap. ghost: the picture of where it would hang. */
const sheetMaterial = (ghost = false) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !ghost, side: THREE.DoubleSide, uniforms: { ...U, uEdge: { value: Array.from({ length: EDGE }, () => new THREE.Vector2()) }, uGrow: { value: 1 }, uTorn: { value: 0 }, uGap: { value: 0.21 }, uThick: { value: ghost ? 0.014 : 0.0085 }, uSpokes: { value: 22 }, uSeed: { value: 1 }, uSway: { value: 0 }, uMark: { value: new THREE.Color('#ffe7b0') } },
  vertexShader: /* glsl */ `${GLSL_COMMON}
    attribute vec2 aQ; attribute vec2 aPin; uniform float uSway, uTorn; varying vec2 q; varying vec3 P; varying float u;
    void main() { q = aQ; u = aPin.y; vec3 p = position; float t = uTime, g = uWind.z; p.xz += uWind.xy * aPin.x * (0.05 + 0.16 * g) * (0.6 + 0.4 * sin(t * 1.7 + aQ.x * 1.3) + 0.25 * sin(t * 4.3 + aQ.y * 2.1)); p += vec3(sin(t * 21.0 + aQ.y * 3.0), 0.0, cos(t * 19.0 + aQ.x * 2.0)) * uSway * aPin.x * 0.09; p.xz += uWind.xy * uTorn * aPin.x * 0.5 * sin(t * 2.9 + aQ.y * 2.0 + aQ.x);
      vec4 w = modelMatrix * vec4(p, 1.0); P = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `${GLSL_COMMON}
    uniform vec4 uTorch; uniform vec3 uTorchCol, uMark; uniform float uSeed; varying vec2 q; varying vec3 P; varying float u; ${PATTERN}
    void main() { if (uTorn > 0.0) { float n = texture2D(uNoiseTex, q * 0.21 + uSeed).r, m = texture2D(uNoiseTex, q.yx * 0.5).g; if (abs(u - 0.5 + (n - 0.5) * 0.5) < 0.05 + 0.20 * uTorn || n * 0.6 + m * 0.4 < 0.18 + 0.62 * uTorn * uTorn) discard; }
      vec2 w = silk(q, uSeed); if (w.x < 0.01) discard; ${ghost ? 'gl_FragColor = vec4(uMark, w.x * 0.95);' : 'gl_FragColor = vec4(shine(w, q, P, 0.45).rgb, clamp(w.x * 0.92, 0.0, 1.0));'} }` });
/** The small webs, all in one draw. aAt: hub and how much is left of it, aHow: heading, size, seed. */
const wildMaterial = (edge) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uEdge: { value: edge }, uGrow: { value: 1 }, uTorn: { value: 0 }, uGap: { value: 0.03 }, uThick: { value: 0.0016 }, uSpokes: { value: 26 } },
  vertexShader: /* glsl */ `${GLSL_COMMON}
    attribute vec4 aAt; attribute vec3 aHow; varying vec2 q; varying vec3 P; varying vec2 v;
    void main() { q = position.xy * vec2(0.6, 0.66); v = vec2(aAt.w, aHow.z); float c = cos(aHow.x), s = sin(aHow.x), b = (1.0 - dot(position.xy, position.xy) * 0.5) * (0.02 + 0.05 * uWind.z) * sin(uTime * 1.9 + aHow.z * 40.0); vec3 o = vec3(q * aHow.y, b); P = aAt.xyz + vec3(c * o.x + s * o.z, o.y, c * o.z - s * o.x); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }`,
  fragmentShader: /* glsl */ `${GLSL_COMMON}
    uniform vec4 uTorch; uniform vec3 uTorchCol; varying vec2 q; varying vec3 P; varying vec2 v; ${PATTERN}
    void main() { float far = smoothstep(46.0, 34.0, distance(P, cameraPosition)); if (far <= 0.0) discard; if (v.x < 0.99 && texture2D(uNoiseTex, q * 0.9 + v.y).r > 0.28 + 0.5 * v.x) discard; vec2 w = silk(q, v.y); if (w.x < 0.01) discard; gl_FragColor = vec4(shine(w, q, P, 0.85).rgb, clamp(w.x, 0.0, 1.0) * far); }` });

/** Places on the outline of a small web where its threads hold on to the twigs. */
const HOLD = [[-0.5, -0.2], [-0.47, 0.22], [-0.25, 0.52], [0.16, 0.58], [0.46, 0.34], [0.5, -0.12], [0.2, -0.5], [-0.22, -0.52]];
const dead = (pts, r, seg = 20) => vine(pts.map((p) => V(...p)), r, '#4f3d2a', '#8a7454', seg, 5);
/** Two dry saplings leaning into each other, the web hangs in between. */
const twigs = () => mergeGeometries([
  dead([[-0.62, -0.1, 0.02], [-0.6, 0.5, 0], [-0.53, 1.0, -0.02], [-0.33, 1.45, 0], [0.02, 1.66, 0.02], [0.34, 1.62, 0.03]], 0.014, 30), dead([[0.66, -0.1, 0], [0.6, 0.45, 0.02], [0.55, 0.95, 0.02], [0.46, 1.34, 0], [0.24, 1.72, -0.02], [-0.02, 1.95, -0.05]], 0.012, 26),
  dead([[-0.57, 0.72, 0], [-0.74, 0.95, 0.06], [-0.8, 1.2, 0.1]], 0.007, 8), dead([[-0.42, 1.3, 0], [-0.5, 1.6, -0.06], [-0.44, 1.82, -0.1]], 0.007, 8), dead([[0.58, 0.7, 0], [0.76, 0.98, -0.04], [0.8, 1.3, -0.08]], 0.007, 8), dead([[0.5, 1.2, 0], [0.66, 1.5, 0.05], [0.64, 1.72, 0.08]], 0.006, 8), dead([[-0.6, 0.3, 0], [-0.3, 0.33, 0.03], [0.06, 0.38, 0.02], [0.22, 0.37, 0]], 0.008, 12), dead([[0.34, 1.62, 0.03], [0.5, 1.56, 0.06], [0.62, 1.42, 0.08]], 0.008, 8),
]);
/** A golden orb spider, head down in the middle of its web. About 17 cm from toe to toe. */
function spider() {
  const P = [], ball = (x, y, z, a, b, c, f) => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(a, b, c); g.translate(x, y, z); return tint(g, f); };
  P.push(ball(0, 0.03, 0.019, 0.0125, 0.027, 0.0125, (x, y) => mix('#57501f', '#d9c25a', 0.5 + 0.5 * Math.sin(y * 320 + Math.abs(x) * 90))), ball(0, -0.008, 0.016, 0.0095, 0.0125, 0.008, () => '#c9c4b2'), ball(0, -0.021, 0.016, 0.004, 0.005, 0.004, () => '#2a1d12'));
  for (const s of [1, -1]) for (const [i, [x, y, kx, ky]] of [[0.052, -0.072, 0.03, -0.03], [0.074, -0.034, 0.038, -0.016], [0.05, 0.026, 0.03, 0.012], [0.056, 0.086, 0.034, 0.04]].entries()) P.push(vine([V(s * 0.006, -0.01 + i * 0.002, 0.014), V(s * kx, ky, 0.036), V(s * lerp(kx, x, 0.6), lerp(ky, y, 0.6), 0.024), V(s * x, y, 0.003)], 0.0021, '#1f140c', '#d8951c', 16, 4));
  return mergeGeometries(P.map((g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }));
}
const bamboo = () => tint(new THREE.CylinderGeometry(0.046, 0.056, 1, 10, 40), (x, y) => { const n = Math.abs(((y + 0.5) * 11) % 1 - 0.5) * 2; return mix('#a9a05a', '#5d5a2a', n > 0.93 ? 1 : 0.35 * n + 0.15 * Math.sin(y * 9)); });

export class Webs {
  constructor(world, scene, gather) {
    this.world = world; world.webs = this; this.list = []; this.events = []; this.t = 0; this.group = new THREE.Group(); scene.add(this.group); const mat = itemMaterial(false); this.gather = gather;
    const inst = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; };
    const sheet = (ghost) => { const g = new THREE.BufferGeometry(), n = (NU + 1) * (NV + 1), idx = []; for (const [k, s] of [['position', 3], ['aQ', 2], ['aPin', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s)); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(idx); const m = new THREE.Mesh(g, sheetMaterial(ghost)); m.frustumCulled = false; m.visible = false; m.renderOrder = ghost ? 79 : 58; this.group.add(m); return m; };
    this.slots = Array.from({ length: SLOTS }, () => ({ m: sheet(false), used: null })); this.ghost = sheet(true); this.poles = inst(bamboo(), SLOTS + 1); this.ropes = inst(tint(new THREE.CylinderGeometry(1, 1, 1, 6, 12), (x, y) => mix('#8f8a68', '#e6dcae', 0.5 + 0.5 * Math.sin(y * 90 + Math.atan2(x, 0.5) * 2))), 64); this.coils = inst(tint(new THREE.TorusGeometry(1, 0.035, 7, 30).rotateX(Math.PI / 2), (x, y, z) => mix('#8f8a68', '#efe6bd', 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 26 + y * 60))), 96); this.pegs = inst(tint(new THREE.CylinderGeometry(0.02, 0.012, 0.34, 6), () => '#8a6f46'), SLOTS * 2);
    // where the silk grows
    this.twigs = inst(twigs(), 48); this.spiders = inst(spider(), 48); this.spiders.castShadow = false; const w = new THREE.InstancedBufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); w.setIndex([0, 1, 2, 0, 2, 3]); w.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(48 * 4), 4)); w.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(48 * 3), 3)); w.instanceCount = 0;
    this.wild = new THREE.Mesh(w, wildMaterial(Array.from({ length: EDGE }, (_, i) => { const k = (i / EDGE) * HOLD.length, a = HOLD[Math.floor(k)], b = HOLD[(Math.floor(k) + 1) % HOLD.length], f = k % 1, s = 1 - 0.1 * Math.sin(Math.PI * f); return new THREE.Vector2(lerp(a[0], b[0], f) * s, lerp(a[1], b[1], f) * s); }))); this.wild.frustumCulled = false; this.wild.renderOrder = 57; this.group.add(this.wild); this.last = V(1e9); this.kept = '';
  }

  // --- choosing a place -----------------------------------------------------------------------------
  /** The trunk nearest to p that a line would hold on, within r metres of its bark. */
  tree(p, r, test = () => true) { let best = null, bd = r; this.world.veg.near(p.x, p.z, r + 2, (x, y, z, sp, sc, rnd) => { const k = REACH[SPECIES_KEYS[sp]]; if (!k) return; const d = Math.hypot(x - p.x, z - p.z) - this.world.veg.trunkOf(sp) * sc; if (d < bd && Math.abs(y - p.y) < 2.4 && test(x, z, d)) { bd = d; best = new Trunk(x, y, z, sp, sc, rnd); best.high = k * sc; } }); return best; }
  /** Strung from the tree beside somebody at p, looking along yaw, to another one or to a pole. why: what speaks against it, or ''. */
  plan(p, yaw, { nests, beast }) {
    const d = this.world.data, w = this.world, a = this.tree(p, 2.6); if (!a) return { why: 'Stand beside a tree', x: p.x + Math.sin(yaw) * 1.5, y: p.y + 1.2, z: p.z + Math.cos(yaw) * 1.5 };
    let dx = p.x + Math.sin(yaw) * 3.4 - a.x, dz = p.z + Math.cos(yaw) * 3.4 - a.z, l = Math.hypot(dx, dz); if (l < 1) { dx = Math.sin(yaw); dz = Math.cos(yaw); l = 1; } dx /= l; dz /= l;
    // a second tree if one stands about there
    let b = null, bs = 0.62; w.veg.near(a.x, a.z, FAR + 1.5, (x, y, z, sp, sc, rnd) => { const k = REACH[SPECIES_KEYS[sp]], ux = x - a.x, uz = z - a.z, q = Math.hypot(ux, uz); if (!k || k * sc < 2.3 || q < 0.5) return; const g = q - (w.veg.trunkOf(sp) * sc) - a.at(1)[2]; if (g < NEAR || g > FAR || Math.abs(y - a.y) > 1.9) return; const o = Math.acos(clamp((ux * dx + uz * dz) / q, -1, 1)) + g * 0.02; if (o < bs) { bs = o; b = new Trunk(x, y, z, sp, sc, rnd); b.high = k * sc; } });
    if (b) { const q = Math.hypot(b.x - a.x, b.z - a.z); dx = (b.x - a.x) / q; dz = (b.z - a.z) / q; } const L = POLE + a.at(1)[2], X = b ? b.x : a.x + dx * L, Z = b ? b.z : a.z + dz * L, ga = d.height(a.x, a.z), gb = d.height(X, Z), end = (o, g, s) => [HIGH, lerp(LOW, HIGH, 0.52), LOW].map((h) => { const y = g + Math.min(h, o ? o.high : HIGH), [cx, cz, r] = o ? o.at(y - o.y) : [X, Z, 0.05]; return [cx + dx * s * r, y, cz + dz * s * r, r]; });
    const A = end(a, ga, 1), B = end(b, gb, -1), o = { A, B, pole: b ? null : [X, gb, Z], dx, dz, x: (A[1][0] + B[1][0]) / 2, z: (A[1][2] + B[1][2]) / 2, len: Math.hypot(B[1][0] - A[1][0], B[1][2] - A[1][2]) }; o.y = (A[0][1] + A[2][1] + B[0][1] + B[2][1]) / 4;
    const near = (q, r) => Math.hypot(q.x - o.x, q.z - o.z) < r, line = Array.from({ length: 9 }, (_, i) => [lerp(A[2][0], B[2][0], (i + 1) / 10), lerp(A[2][2], B[2][2], (i + 1) / 10)]); let block = false, high = 0; for (const [i, [x, z]] of line.entries()) { const g = d.height(x, z), q = { x, y: g + 0.2, z }; high = Math.max(high, Math.abs(g - lerp(ga, gb, (i + 1) / 10))); if (i && (b ? i < 8 : true)) { w.veg.collide(q, 0.2); w.landmarks.collide(q, 0.25); } if (Math.hypot(q.x - x, q.z - z) > 0.02) block = true; }
    o.why = a.high < 2.3 ? 'This tree is too small' : Math.max(Math.abs(X), Math.abs(Z)) > PLAY - 4 ? 'The map ends here' : near(TOWN, TOWN.r + 6) ? 'Not this close to the village' : near(HOME, 32) ? 'Not beside your own house' : near(CAMP, 22) ? 'Not in the camp' : line.some(([x, z]) => d.waterLevel(x, z) > d.height(x, z) + 0.5) ? 'The ground is too wet' : Math.abs(ga - gb) > 1.9 || high > 0.85 ? 'The ground is too uneven' : block || line.some(([x, z]) => w.landmarks.walkHeight(x, z) !== null) ? 'Something is in the way' : nests.list.some((n) => near(n, 5.5)) ? 'Too close to the nest' : this.list.some((q) => q.state !== 'torn' && near(q, 4)) ? 'Another web is too close' : beast?.active && near(beast.pos, 5.5) ? 'Not under its feet' : ''; return o;
  }
  preview(o) { const m = this.ghost; m.visible = !!o && !!o.A; this.shown = m.visible ? o : null; if (!m.visible) return; this.shape(m, o); m.material.uniforms.uMark.value.set(o.why ? '#ff6a4c' : '#ffe7b0'); }

  // --- looks ----------------------------------------------------------------------------------------
  /** Lays the sheet out between its six points of hold. */
  shape(m, o) {
    const P = m.geometry.attributes.position, Q = m.geometry.attributes.aQ, K = m.geometry.attributes.aPin, E = m.material.uniforms.uEdge.value, q = (p) => [(p[0] - o.x) * o.dx + (p[2] - o.z) * o.dz, p[1] - o.y], ring = [o.A[0], o.A[1], o.A[2], o.B[2], o.B[1], o.B[0]].map(q), pull = [0.72, 0.72, 0.78, 0.72, 0.72, 0.84];
    ring.forEach(([x, y], i) => { const [u, v] = ring[(i + 1) % 6], k = pull[i]; E[i * 2].set(x, y); E[i * 2 + 1].set(((x + u) / 2) * (i % 3 === 2 ? 1 : k), ((y + v) / 2) * (i % 3 === 2 ? k : 1)); });
    for (let j = 0, n = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, n++) { const u = i / NU, v = j / NV, c = [0, 1, 2].map((k) => lerp(lerp(o.A[2][k], o.A[0][k], v), lerp(o.B[2][k], o.B[0][k], v), u)); P.setXYZ(n, ...c); Q.setXY(n, ...q(c)); K.setXY(n, Math.sin(Math.PI * u) * (0.35 + 0.65 * Math.sin(Math.PI * v)), u); } P.needsUpdate = Q.needsUpdate = K.needsUpdate = true;
  }
  /** Pulls the sheet over the body of whoever hangs in it. */
  drape(o) {
    const P = o.s.m.geometry.attributes.position, fx = o.dz * o.side, fz = -o.dx * o.side, hull = o.who.hull(), k = o.k; for (let j = 0, n = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, n++) {
      const u = i / NU, v = j / NV, x = lerp(lerp(o.A[2][0], o.A[0][0], v), lerp(o.B[2][0], o.B[0][0], v), u), y = lerp(lerp(o.A[2][1], o.A[0][1], v), lerp(o.B[2][1], o.B[0][1], v), u), z = lerp(lerp(o.A[2][2], o.A[0][2], v), lerp(o.B[2][2], o.B[0][2], v), u); let push = 0, sx = 0, sy = 0;
      for (const [c, r0] of hull) { const r = r0 + 0.07, ax = c.x - x, az = c.z - z, a = ax * o.dx + az * o.dz, h = c.y - y, q = Math.hypot(a, h), f = ax * fx + az * fz, d = q < r ? f + Math.sqrt(r * r - q * q) * 0.96 : f * Math.max(0, 1 - (q - r) / 2.1) ** 1.25; if (d > push) { push = d; const t = Math.min(0.34, 0.5 * Math.exp(-Math.max(0, q - r) * 1.1)) * smooth(0, 1.2, d); sx = a * t; sy = h * t; } }
      const e = smooth(0, 0.2, Math.min(u, 1 - u)) * k; P.setXYZ(n, x + fx * push * e + o.dx * sx * e, y + sy * e, z + fz * push * e + o.dz * sx * e);
    } P.needsUpdate = true; o.loose = true;
  }
  /** What is left of it hangs from the trunks. */
  droop(o) {
    const P = o.s.m.geometry.attributes.position, k = smooth(0, 0.9, o.t), b = k * (1 + 0.14 * Math.sin(o.t * 6) * Math.exp(-o.t)); if (!o.from) o.from = P.array.slice(); for (let j = 0, n = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, n++) { const u = i / NU, v = j / NV, E = u < 0.5 ? o.A : o.B, w = Math.min(u, 1 - u) * 2, c = [0, 1, 2].map((q) => lerp(E[2][q], E[0][q], v)), g = lerp(o.A[2][1], o.B[2][1], u) - LOW; P.setXYZ(n, lerp(o.from[n * 3], c[0] + (u < 0.5 ? 1 : -1) * o.dx * w * 0.5, b), Math.max(g + 0.05, lerp(o.from[n * 3 + 1], c[1] - w * (0.7 + v * 1.7), b)), lerp(o.from[n * 3 + 2], c[2] + (u < 0.5 ? 1 : -1) * o.dz * w * 0.5, b)); } P.needsUpdate = true;
  }

  // --- the work -------------------------------------------------------------------------------------
  /** Starts one at a plan. In `gone`: one that had to go for it. */
  hang(plan) { const live = this.list.filter((o) => o.state !== 'torn'); this.gone = live.length >= KEEP ? live[0] : null; if (this.gone) this.remove(this.gone); return this.make({ ...plan, state: 'open', work: 0 }); }
  make({ A, B, pole, state, work }) {
    let s = this.slots.find((q) => !q.used); if (!s) { this.remove(this.list.find((q) => q.state === 'torn') || this.list[0]); s = this.slots.find((q) => !q.used); } const x = (A[1][0] + B[1][0]) / 2, z = (A[1][2] + B[1][2]) / 2, len = Math.hypot(B[1][0] - A[1][0], B[1][2] - A[1][2]);
    const o = { A, B, pole, x, z, y: (A[0][1] + A[2][1] + B[0][1] + B[2][1]) / 4, dx: (B[1][0] - A[1][0]) / len, dz: (B[1][2] - A[1][2]) / len, len, state, work, part: 0, lv: state === 'set' ? ROUNDS : work, t: 0, k: 0, sway: 0, s, seed: (Math.abs(Math.round(x * 7 + z * 13)) % 97) / 9.7 }; s.used = o; s.m.material.uniforms.uSeed.value = o.seed; s.m.material.uniforms.uTorn.value = 0; this.shape(s.m, o); this.list.push(o); return o;
  }
  remove(o) { this.list = this.list.filter((q) => q !== o); o.s.used = null; o.s.m.visible = false; if (o.who?.web === o) o.who.web = null; }
  forward(o) { o.work++; o.part = 0; if (o.work >= ROUNDS) { o.state = 'set'; o.t = 0; o.sway = 1; this.events.push(['set', o]); } }
  /** Where the hunter works: where they stand, half a step back from the web, looking at it. */
  edge(o, p) { const c = this.closest(o, p), s = Math.sign((p.x - c.x) * o.dz - (p.z - c.z) * o.dx) || 1, off = Math.max(0.75, Math.abs((p.x - c.x) * o.dz - (p.z - c.z) * o.dx)), x = c.x + o.dz * s * off, z = c.z - o.dx * s * off; return { x: c.x, y: this.world.data.height(c.x, c.z), z: c.z, reach: off, stand: [x, z, Math.atan2(c.x - x, c.z - z) + 0.35 * Math.sign((o.x - c.x) * o.dx + (o.z - c.z) * o.dz) * -s] }; }
  closest(o, p, pad = 0.5) { const k = clamp((p.x - o.x) * o.dx + (p.z - o.z) * o.dz, pad - o.len / 2, o.len / 2 - pad); return { x: o.x + o.dx * k, z: o.z + o.dz * k, k }; }
  /** The web within arm's reach of the hunter, if they look at it. */
  at(p, yaw) { for (const o of this.list) { if (o.state !== 'open' && o.state !== 'set') continue; const c = this.closest(o, p), d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 1.7 && Math.abs(p.y - this.world.data.height(c.x, c.z)) < 1.4 && (d < 0.4 || Math.cos(Math.atan2(c.x - p.x, c.z - p.z) - yaw) > 0.45)) return o; } return null; }

  // --- what it does ---------------------------------------------------------------------------------
  /** Does the way from a to b lead through a finished one? */
  cross(ax, az, bx, bz) { for (const o of this.list) { if (o.state !== 'set') continue; const n = (x, z) => (x - o.x) * o.dz - (z - o.z) * o.dx, p = n(ax, az), q = n(bx, bz); if (p * q > 0 || p === q) continue; const k = p / (p - q), s = (lerp(ax, bx, k) - o.x) * o.dx + (lerp(az, bz, k) - o.z) * o.dz; if (Math.abs(s) < o.len / 2 - 0.25) return o; } return null; }
  /** A finished one within r metres of p. */
  beside(p, r) { return this.list.find((o) => { if (o.state !== 'set') return false; const c = this.closest(o, p, 0); return Math.hypot(c.x - p.x, c.z - p.z) < r; }) || null; }
  /** Where somebody at from walks to who wants something at p beside a web: a little past it. */
  beyond(p, r, from) { const o = this.beside(p, r); if (!o) return null; const c = this.closest(o, p, 1.2), s = Math.sign((from.x - o.x) * o.dz - (from.z - o.z) * o.dx) || 1; return { x: c.x - o.dz * s * 3.4, z: c.z + o.dx * s * 3.4 }; }
  /** Somebody has run into it. */
  snare(o, who) { o.state = 'full'; o.who = who; o.t = 0; o.k = 0; o.sway = 2.4; o.side = Math.sign((who.pos.x - o.x) * o.dz - (who.pos.z - o.z) * o.dx) * -1 || 1; }
  tear(o) { if (o.state !== 'full' && o.state !== 'set') return; o.state = 'torn'; o.t = 0; o.sway = 3; o.from = null; if (o.who) o.who.web = null; o.who = null; }
  /** Poles are in the way of feet. */
  collide(p, rad) { for (const o of this.list) { if (!o.pole || o.state === 'torn') continue; const dx = p.x - o.pole[0], dz = p.z - o.pole[2], d = Math.hypot(dx, dz), m = 0.07 + rad; if (d < m && d > 1e-4 && p.y < o.pole[1] + 4) { p.x = o.pole[0] + (dx / d) * m; p.z = o.pole[2] + (dz / d) * m; } } }

  /** who: bodies that may brush through: [{ x, y, z }, ...] */
  update(dt, focus, who = []) {
    this.t += dt; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), P = V(); let np = 0, nr = 0, nc = 0, ng = 0;
    const rope = (a, b, r) => { if (nr >= 64) return; const d = b.clone().sub(a), l = d.length(); this.ropes.setMatrixAt(nr++, M.compose(P.copy(a).addScaledVector(d, 0.5), Q.setFromUnitVectors(UP, d.divideScalar(l || 1)), S.set(r, l, r))); };
    const stand = (o, k, rise = 1) => { const [x, y, z] = o.pole, lean = o.state === 'full' ? 0.1 * Math.sin(this.t * 9) * o.sway : 0; if (np <= SLOTS) this.poles.setMatrixAt(np++, M.compose(P.set(x, y + (HIGH + 0.25) * 0.5 * rise - 0.35, z), Q.setFromAxisAngle(V(o.dx, 0, o.dz), lean), S.set(1, (HIGH + 0.75) * rise, 1))); if (rise < 1 || !k) return; for (const s of [1, -1]) { const e = V(x + o.dx * 1.5 + o.dz * s * 1.25, 0, z + o.dz * 1.5 - o.dx * s * 1.25); e.y = this.world.data.height(e.x, e.z) + 0.07; rope(V(x, y + HIGH - 0.1, z), e, 0.009); if (ng < SLOTS * 2) this.pegs.setMatrixAt(ng++, M.compose(e, Q.setFromUnitVectors(UP, V(-o.dx, 1.6, -o.dz).normalize()), S.set(1, 1, 1))); } };
    for (const o of [...this.list]) {
      o.t += dt; o.sway *= Math.exp(-dt * 1.9); const m = o.s.m, u = m.material.uniforms, far = Math.hypot(focus.x - o.x, focus.z - o.z); if (o.state === 'torn' && o.t > TORN) { this.remove(o); continue; } if (o.state === 'full' && (!o.who || o.who.web !== o || o.t > 40)) this.tear(o);
      const want = o.state === 'open' ? Math.min(ROUNDS, o.work + 0.9 * o.part) : ROUNDS; o.lv += (want - o.lv) * damp(7, dt); if (Math.abs(want - o.lv) < 0.002) o.lv = want; u.uGrow.value = o.lv / ROUNDS; u.uSway.value = o.sway; u.uTorn.value = o.state === 'torn' ? Math.max(0.001, 0.35 * smooth(0, 0.5, o.t) + 0.65 * smooth(TORN * 0.45, TORN, o.t)) : 0; m.visible = far < 190 && o.lv > 0.01; if (!m.visible) continue;
      if (o.state === 'full') { o.k = Math.min(1, o.k + dt * 12); this.drape(o); } else if (o.state === 'torn') this.droop(o); for (const p of who) if (o.state === 'set') { const c = this.closest(o, p, 0.2), d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 0.55) o.sway = Math.max(o.sway, 1.1); }
      const fade = o.state === 'torn' ? 1 - smooth(TORN - 1, TORN, o.t) : 1; if (o.pole) stand(o, 1, smooth(0, 0.12, o.lv / ROUNDS) * fade); for (const [i, E] of [o.A, o.B].entries()) for (const [j, [x, y, z, r]] of E.entries()) { if (o.lv < (i * 3 + j) * 0.16 + 0.05) continue; const s = i ? 1 : -1, n = r < 0.1 ? 2 : 3; for (let k = 0; k < n; k++) if (nc < 96) this.coils.setMatrixAt(nc++, M.compose(P.set(x + o.dx * s * r, y + (k - (n - 1) / 2) * 0.042, z + o.dz * s * r), Q.setFromAxisAngle(V(1, 0, 0.4).normalize(), 0.05 * (k - 1)), S.set((r + 0.02) * fade, 0.7, (r + 0.02) * fade))); }
    }
    if (this.shown?.pole) stand(this.shown, 0); for (const [m, n] of [[this.poles, np], [this.ropes, nr], [this.coils, nc], [this.pegs, ng]]) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; } this.silken(focus);
  }
  /** The small webs round the hunter. */
  silken(focus) {
    const g = this.gather; if (!g || (g.stamp === this.kept && this.last.distanceToSquared(focus) < 9)) return; this.kept = g.stamp; this.last.copy(focus); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), P = V(), a = this.wild.geometry.attributes.aAt, b = this.wild.geometry.attributes.aHow; let n = 0, sp = 0;
    g.near(focus.x, focus.z, 110, (o) => { if (o.k !== g.silk || n >= 48) return; this.twigs.setMatrixAt(n, M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.yaw), S.setScalar(o.s))); a.setXYZW(n, o.x, o.y + 1.02 * o.s, o.z, o.left ? o.left / o.max : 0); b.setXYZ(n++, o.yaw, o.s, hash2(o.x, o.z, 9)); if (o.left) this.spiders.setMatrixAt(sp++, M.compose(P.set(o.x + Math.sin(o.yaw) * 0.01, o.y + 1.02 * o.s, o.z + Math.cos(o.yaw) * 0.01), Q, S.setScalar(o.s * 1.25))); });
    this.twigs.count = n; this.twigs.visible = n > 0; this.spiders.count = sp; this.spiders.visible = sp > 0; this.twigs.instanceMatrix.needsUpdate = this.spiders.instanceMatrix.needsUpdate = a.needsUpdate = b.needsUpdate = true; this.wild.geometry.instanceCount = n;
  }
  /** Draws one of everything in front of somebody at p, so that nothing has to compile later. Call again with null to tidy up. */
  warm(p) {
    if (p) { const e = (x) => [HIGH, 2, LOW].map((h) => [p.x + x, p.y + h, p.z + 2, 0.3]); this.probe = this.make({ A: e(-2), B: e(2), pole: [p.x + 2, p.y, p.z + 2], state: 'set', work: ROUNDS }); this.preview({ ...this.probe, why: '' }); this.update(0.016, p); this.twigs.visible = this.spiders.visible = true; } else { this.remove(this.probe); this.probe = null; this.preview(null); this.kept = ''; this.update(0.016, p || V()); }
  }

  // --- saving ---------------------------------------------------------------------------------------
  data() { const r = (v) => Math.round(v * 100) / 100; return this.list.filter((o) => o !== this.probe && (o.state === 'open' || o.state === 'set')).map((o) => ({ A: o.A.map((p) => p.map(r)), B: o.B.map((p) => p.map(r)), pole: o.pole && o.pole.map(r), work: o.work, state: o.state })); }
  restore(list) { const ok = (e) => Array.isArray(e) && e.length === 3 && e.every((p) => Array.isArray(p) && p.length === 4 && p.every(Number.isFinite) && Math.max(Math.abs(p[0]), Math.abs(p[2])) < PLAY); for (const o of Array.isArray(list) ? list.slice(0, KEEP) : []) if (o && ok(o.A) && ok(o.B) && (!o.pole || (Array.isArray(o.pole) && o.pole.length === 3 && o.pole.every(Number.isFinite))) && Math.hypot(o.A[1][0] - o.B[1][0], o.A[1][2] - o.B[1][2]) > 1) this.make({ A: o.A, B: o.B, pole: o.pole || null, state: o.state === 'set' ? 'set' : 'open', work: o.state === 'set' ? ROUNDS : clamp(Math.floor(+o.work || 0), 0, ROUNDS - 1) }); }
}

