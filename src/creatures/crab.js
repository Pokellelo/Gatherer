// The boulder crab: a giant that is blind, feels every step through the ground, and buried to the rim passes for a mossy rock.
// Drawn in metres, faces +z, +x is its left. Six walking legs find their own footing, two claws and two long feelers in front.
import * as THREE from 'three';
import { Skin, M as HM, creatureMaterial } from '../player/skin.js';
import { PLANTS } from '../world/flora.js';
import { foliageMaterial } from '../world/vegetation.js';
import { U } from '../render/shared.js';
import { Plates } from './plates.js';
import { clamp, clamp01, damp, lerp, rng, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0);
export const SIZE = 2.6, WIDE = 2.55, LONG = 2.0, RIM = 1.5, TALL = 1.5; // SIZE: how much larger than its surface patterns; half width, half length, height of the rim and of the dome above it
const L1 = 2.45, L2 = 3.45, STAND = 4.55; // thigh, shank with its point, how far from the middle the feet stand
// walking legs: angle from the front, on either side
export const LEGS = [0.98, 1.62, 2.3].flatMap((a, i) => [1, -1].map((s) => ({ a: a * s, s, i, group: (i + (s > 0 ? 0 : 1)) % 2 })));
export const hipOf = (a) => V(Math.sin(a) * WIDE * 0.72, RIM - 0.22, Math.cos(a) * LONG * 0.74);
const SHOULDER = [1.25, 1.22, 1.35], WRIST = [2.3, 1.2, 2.55], HINGE = [1.72, 1.35, 3.25], FEELER = [[0.42, 1.5, 1.95], [0.85, 2.15, 3.0], [1.35, 2.3, 4.2], [1.75, 1.6, 5.5]];
const BONES = { body: [null, 0, RIM, 0] };
LEGS.forEach((l, k) => { const h = hipOf(l.a), d = V(Math.sin(l.a), 0, Math.cos(l.a)), e = h.clone().addScaledVector(d, L1); BONES['up' + k] = ['body', h.x, h.y, h.z]; BONES['lo' + k] = ['up' + k, e.x, e.y, e.z]; });
for (const [n, s] of [['L', 1], ['R', -1]]) { const m = ([x, y, z]) => [x * s, y, z]; BONES['arm' + n] = ['body', ...m(SHOULDER)]; BONES['paw' + n] = ['arm' + n, ...m(WRIST)]; BONES['nip' + n] = ['paw' + n, ...m(HINGE)]; FEELER.slice(0, 3).forEach((p, i) => { BONES[`f${i}${n}`] = [i ? `f${i - 1}${n}` : 'body', ...m(p)]; }); }
const NAMES = Object.keys(BONES), M = { ...HM, rock: [0.94, 0, 1], shell: [0.5, 0, 15], point: [0.4, 0, 12] };
const C = { rock: new THREE.Color('#7d776b'), dark: new THREE.Color('#4c4942'), moss: new THREE.Color('#5d7a30'), moss2: new THREE.Color('#87953f'), leg: new THREE.Color('#9a4522'), legT: new THREE.Color('#d98a45'), pale: new THREE.Color('#e3c79a'), tip: new THREE.Color('#2b1b14') };

// the shell: a dome whose sides are broken off like those of a boulder
const CUTS = (() => { const r = rng(91), l = []; for (let i = 0; i < 19; i++) { const a = i * 2.4 + r() * 0.7, e = i < 9 ? 0.15 + r() * 0.3 : 0.55 + r() * 0.6; l.push([V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), 0.82 + r() * 0.13]); } return l; })();
/** Point on top of the shell. a: round it, q: 0 in the middle, 1 at the rim. */
export function top(a, q, o = 0) {
  const t = q * Math.PI * 0.5, u = V(Math.sin(a) * Math.sin(t) ** 0.92, Math.cos(t) ** 0.85, Math.cos(a) * Math.sin(t) ** 0.92); for (const [n, d] of CUTS) { const k = u.dot(n) - d; if (k > 0) u.addScaledVector(n, -k * 0.88); }
  const w = 1 + 0.018 * Math.sin(a * 7 + q * 9) + 0.014 * Math.sin(a * 13 - q * 21 + 2) + o; return V(u.x * WIDE * w, RIM + u.y * TALL * w, u.z * LONG * w * (u.z > 0 ? 0.96 : 1));
}
/** How high the shell stands over its rim at (x, z) from its middle, or null beside it. */
export const shellAt = (x, z) => { const q = Math.hypot(x / WIDE, z / LONG); return q > 0.97 ? null : TALL * Math.cos(Math.asin(Math.min(1, q))) ** 0.85 * 0.95; };

function build(s) {
  const B = [['body', 1]], r = rng(5), n = 60, nv = 26, tint = (p, a, q) => { const k = 0.5 + 0.5 * Math.sin(a * 5 + p.y * 7) * Math.sin(p.x * 3.1 + p.z * 4.3 + 1), m = smooth(0.42, 0.95, (p.y - RIM) / TALL + 0.22 * Math.sin(p.x * 2.7 + 1) * Math.sin(p.z * 3.3)); return C.rock.clone().lerp(C.dark, 0.15 + 0.5 * k * k).lerp(k > 0.55 ? C.moss : C.moss2, 0.88 * m).multiplyScalar(0.92 + 0.16 * r() * (q > 0 ? 1 : 0)); };
  s.sheet(Array.from({ length: nv + 1 }, (_, j) => { const q = j / nv; return Array.from({ length: n + 1 }, (_, i) => { const a = ((i % n) / n) * TAU, p = top(a, q); return s.v(p, tint(p, a, q), M.rock, B); }); }));
  // below the rim: a lip, then the pale underside
  s.sheet([[1, 0], [1.012, -0.1], [0.95, -0.2], [0.8, -0.34], [0.55, -0.46], [0.001, -0.5]].map(([k, y], j) => Array.from({ length: n + 1 }, (_, i) => { const p = top(((i % n) / n) * TAU, 1); return s.v(V(p.x * k, p.y + y, p.z * k), j < 2 ? C.dark : j < 3 ? C.leg : C.pale, j < 2 ? M.rock : M.shell, B); })));
  // smaller stones grown onto the shell
  for (let i = 0; i < 16; i++) { const a = r() * TAU, q = 0.25 + 0.68 * r(), p = top(a, q, -0.02), R = 0.11 + 0.17 * r() * r() + (i < 4 ? 0.14 : 0), from = s.p.length / 3; s.ball(p, { x: R * (0.9 + 0.4 * r()), y: R * 0.75, z: R * (0.9 + 0.4 * r()) }, tint(p, a, q).lerp(C.rock, 0.4), M.rock, B, 7); s.plates.push({ bone: 'body', p: p.clone(), from, to: s.p.length / 3 }); }
  // mouth plates, and two milky domes where eyes used to be
  for (const d of [1, -1]) { s.ball(V(d * 0.27, 1.2, 1.78), { x: 0.25, y: 0.33, z: 0.14 }, C.pale, M.shell, B, 10); s.ball(V(d * 0.62, 1.33, 1.74), { x: 0.13, y: 0.24, z: 0.12 }, C.legT, M.shell, B, 9); s.ball(V(d * 0.95, 1.46, 1.72), 0.13, '#d9d3c2', M.eye, B, 10); }

  const along = (a, b, t) => a.clone().lerp(b, t), seg = (pts, R, col, mat, b, k = 14) => s.lock(pts, (t) => { const q = R(t); return Array.isArray(q) ? q : [q, q]; }, { col: '#ffffff', mat, b, n: k, seg: 11, up: UP, ...col });
  LEGS.forEach((l, k) => {
    const h = hipOf(l.a), d = V(Math.sin(l.a), 0, Math.cos(l.a)), e = h.clone().addScaledVector(d, L1), f = e.clone().addScaledVector(d, L2), up = [['up' + k, 1]], lo = [['lo' + k, 1]];
    s.ball(h, { x: 0.36, y: 0.32, z: 0.36 }, C.leg, M.shell, [['body', 0.6], ['up' + k, 0.4]], 10); // thigh: flat and strong, a mossy ridge on top
    seg([h, along(h, e, 0.4).add(V(0, 0.05, 0)), e], (t) => [lerp(0.25, 0.2, t) * (1 + 0.28 * Math.sin(Math.PI * t)), lerp(0.36, 0.27, t) * (1 + 0.35 * Math.sin(Math.PI * t))], { col: C.leg, col2: C.legT }, M.shell, up); for (let i = 0; i < 4; i++) { const p = along(h, e, 0.25 + i * 0.19).add(V(0, 0.36, 0)); s.ball(p, { x: 0.15, y: 0.09, z: 0.15 }, i % 2 ? C.moss : C.rock, M.rock, up, 6); }
    s.ball(e, { x: 0.27, y: 0.27, z: 0.27 }, C.legT, M.shell, [['up' + k, 0.5], ['lo' + k, 0.5]], 9);
    const m = along(e, f, 0.5); seg([e, along(e, f, 0.25), m], (t) => lerp(0.235, 0.17, t) * (1 + 0.18 * Math.sin(Math.PI * t)), { col: C.leg, col2: C.legT }, M.shell, lo, 9); s.ball(m, 0.2, C.leg, M.shell, lo, 8); seg([m, along(m, f, 0.5).add(V(0, 0.07, 0)), f], (t) => lerp(0.175, 0.016, t ** 1.25), { col: C.legT, col2: C.tip }, M.point, lo, 12);
  });
  for (const [N, d] of [['L', 1], ['R', -1]]) {
    const q = ([x, y, z]) => V(x * d, y, z), S = q(SHOULDER), W = q(WRIST), H = q(HINGE), arm = [['arm' + N, 1]], paw = [['paw' + N, 1]], nip = [['nip' + N, 1]], big = d > 0 ? 1.12 : 0.94; // one claw is the larger one
    s.ball(S, 0.38, C.leg, M.shell, [['body', 0.5], ['arm' + N, 0.5]], 10); seg([S, along(S, W, 0.5).add(V(d * 0.16, 0.05, 0)), W], (t) => [0.3 + 0.08 * Math.sin(Math.PI * t), 0.34 + 0.08 * Math.sin(Math.PI * t)], { col: C.leg, col2: C.legT }, M.shell, arm, 10); s.ball(W, 0.36, C.legT, M.shell, [['arm' + N, 0.5], ['paw' + N, 0.5]], 10);
    const T = q([0.75, 1.0, 4.35]), P = [W, q([2.28, 1.16, 3.0]), q([1.8, 1.1, 3.6]), q([1.15, 1.0, 4.1]), T]; seg(P, (t) => [(t < 0.45 ? lerp(0.3, 0.56, smooth(0, 0.4, t)) : lerp(0.56, 0.03, ((t - 0.45) / 0.55) ** 0.72)) * big, (t < 0.45 ? lerp(0.34, 0.66, smooth(0, 0.4, t)) : lerp(0.66, 0.04, ((t - 0.45) / 0.55) ** 0.6)) * big], { col: C.leg, col2: C.tip }, M.shell, paw, 22);
    seg([H, q([1.35, 1.72, 3.75]), q([0.98, 1.6, 4.2]), q([0.72, 1.2, 4.5])], (t) => [lerp(0.27, 0.02, t ** 1.3) * big, lerp(0.24, 0.02, t ** 1.3) * big], { col: C.legT, col2: C.tip }, M.point, nip, 14); // the moving finger
    for (let i = 0; i < 5; i++) { const t = i / 4; s.ball(q([lerp(1.55, 0.98, t), lerp(1.32, 1.1, t), lerp(3.62, 4.2, t)]), 0.085 - 0.03 * t, C.pale, M.bone, paw, 6); s.ball(q([lerp(1.4, 0.95, t), lerp(1.52, 1.4, t), lerp(3.6, 4.16, t)]), 0.07 - 0.025 * t, C.pale, M.bone, nip, 6); } for (let i = 0; i < 6; i++) s.ball(q([lerp(2.35, 1.5, i / 5), 1.72 + 0.1 * Math.sin(i * 1.3) - 0.06 * i, lerp(2.75, 3.75, i / 5)]), { x: 0.17, y: 0.1, z: 0.17 }, i % 2 ? C.rock : C.moss, M.rock, paw, 6);
    const F = FEELER.map(q); seg(F, (t) => lerp(0.075, 0.014, t ** 0.7), { col: C.legT, col2: C.pale }, M.shell, (t) => { const k = Math.min(2, Math.floor(t * 3)), f = t * 3 - k; return f > 0.8 && k < 2 ? [[`f${k}${N}`, 1.8 - f], [`f${k + 1}${N}`, f - 0.8]] : [[`f${k}${N}`, 1]]; }, 26);
  }
}

/** What has taken root on top of it. */
function garden(bone, atlas) {
  const r = rng(23), m = foliageMaterial(atlas, [0, 0, 1e6, 2e6]), E = new THREE.Euler(), Q = new THREE.Quaternion();
  for (const [k, n, size] of [['tuft', 26, 0.62], ['fern', 15, 0.6], ['flower', 9, 0.62]]) {
    const g = new THREE.InstancedMesh(PLANTS[k](), m, n); g.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.frustumCulled = false; g.receiveShadow = true;
    for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * (k === 'tuft' ? 0.62 : 0.74), p = top(a, q, -0.012).sub(V(0, RIM, 0)).divideScalar(SIZE), sc = (size * (0.5 + 0.75 * r())) / SIZE; g.setMatrixAt(i, new THREE.Matrix4().compose(p, Q.setFromEuler(E.set(Math.cos(a) * q * 0.7, r() * 6.3, -Math.sin(a) * q * 0.7)), V(sc, sc, sc))); } bone.add(g);
  }
}

/** Glowing caps among the plants and a spark at the tip of each feeler: seen only in the dark, and coloured by its temper (x: 0 calm, 1 listening, 2 hunting; y: how dark it is). */
function lights(bones) {
  const temper = { value: new THREE.Vector2() }, size = { value: 1 }, r = rng(77), m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, temper, size }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 a; uniform float uTime; uniform vec2 temper; uniform float size; varying vec2 q; varying vec3 c; varying float k;
      void main(){
        q = position.xy; vec4 v = modelViewMatrix * vec4(a.xyz, 1.0); float far = -v.z, s = abs(a.w) * size, tip = step(a.w, 0.0), t = temper.x; k = temper.y * (0.72 + 0.28 * sin(uTime * (1.1 + 1.6 * t) + a.x * 9.0 + a.z * 7.0)) * exp(-far * 0.012) * smoothstep(0.4, 1.4, far) * (1.0 + 0.35 * t) * (1.0 + 0.7 * tip);
        vec3 calm = mix(vec3(0.10, 0.85, 0.80), vec3(0.34, 0.50, 1.0), fract(a.x * 7.3)); c = mix(mix(calm, vec3(1.0, 0.58, 0.10), clamp(t, 0.0, 1.0)), vec3(1.0, 0.13, 0.04), clamp(t - 1.0, 0.0, 1.0)); v.xy += position.xy * s * (1.0 + 0.012 * far); v.z += 0.1; gl_Position = projectionMatrix * v; if (temper.y < 0.02) gl_Position = vec4(0.0, 0.0, -9.0, 1.0);
      }`,
    fragmentShader: 'varying vec2 q; varying vec3 c; varying float k; void main(){ float d = dot(q, q); if (d > 1.0) discard; float e = dot(q * vec2(1.0, 1.7), q * vec2(1.0, 1.7)); gl_FragColor = vec4((c * 0.42 * exp(-d * 5.0) + (c + 0.25) * 2.6 * smoothstep(0.045, 0.02, e)) * k * (1.0 - d), 1.0); }' });
  const put = (bone, l) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(l.flat()), 4)); g.instanceCount = l.length; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 70; bone.add(o); };
  const l = []; for (let i = 0; i < 13; i++) { const a = i * 2.4 + r(), q = 0.3 + 0.6 * r(); for (let n = 2 + Math.floor(r() * 3); n > 0; n--) { const p = top(a + (r() - 0.5) * 0.34, q + (r() - 0.5) * 0.14, 0.05 + 0.03 * r()).sub(V(0, RIM, 0)).divideScalar(SIZE); l.push([p.x, p.y, p.z, 0.22 + 0.24 * r()]); } } put(bones.body, l);
  for (const [n, s] of [['L', 1], ['R', -1]]) put(bones['f2' + n], [[((FEELER[3][0] - FEELER[2][0]) * s) / SIZE, (FEELER[3][1] - FEELER[2][1]) / SIZE, (FEELER[3][2] - FEELER[2][2]) / SIZE, -0.36]]); return { temper, size };
}

export function buildCrab(env, atlas) {
  const index = Object.fromEntries(NAMES.map((n, i) => [n, i])), bones = {}, list = [], F = 1 / SIZE;
  for (const n of NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(), q = p ? BONES[p] : [0, 0, 0, 0]; b.name = n; b.position.set((x - q[1]) * F, (y - q[2]) * F, (z - q[3]) * F); if (p) bones[p].add(b); bones[n] = b; list.push(b); }
  const root = new THREE.Group(), mat = creatureMaterial(env), skeleton = new THREE.Skeleton(list), s = new Skin(index); s.plates = []; root.add(bones.body); build(s); const geo = s.geometry(); geo.scale(F, F, F);
  const mesh = new THREE.SkinnedMesh(geo, mat.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true); skeleton.calculateInverses(); mesh.bind(skeleton, new THREE.Matrix4()); if (atlas) garden(bones.body, atlas); root.scale.setScalar(SIZE);
  const glow = lights(bones); return { root, bones, skeleton, index, material: mat.material, damage: mat.damage, temper: glow.temper.value, glow: glow.size, plates: new Plates(mesh, s.plates.map((o) => ({ ...o, p: o.p.multiplyScalar(F) })), bones, (n) => V(...BONES[n].slice(1)).multiplyScalar(F)) };
}

const X = V(), Y = V(), Z = V(), A = V(), H = V(), N = V(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
/** Puts every foot on the ground and moves the rest. It can walk in any direction, whichever way the body points. */
export class CrabRig {
  constructor(model) {
    this.b = model.bones; this.w = { lie: 1 }; this.footfall = 0; this.t = 0; this.tilt = [0, 0]; this.y = RIM; this.raise = this.open = this.fold = this.tap = 0;
    this.legs = LEGS.map((l) => { const d = V(Math.sin(l.a), 0, Math.cos(l.a)), z = V().crossVectors(d, UP); return { ...l, hip: hipOf(l.a).sub(V(0, RIM, 0)), out: d, inv: new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(d, UP, z)).invert(), p: V(1e9, 0, 0), from: V(), to: V(), t: 1 }; });
  }
  /** o: { x, z, yaw, vx, vz, y: ground under it, lie, sunk, rim: y of a pit's edge or null, raise, open, tap, strain }. ground(x, z). */
  update(dt, o, ground) {
    const w = this.w, b = this.b, v = Math.hypot(o.vx, o.vz), s = Math.sin(o.yaw), c = Math.cos(o.yaw); this.t += dt; this.footfall = 0; w.lie += ((o.lie ? 1 : 0) - w.lie) * damp(o.lie ? 1.3 : 3.2, dt); for (const k of ['raise', 'open', 'tap']) this[k] += ((o[k] || 0) - this[k]) * damp(9, dt);
    // feet
    const dur = clamp(0.44 - 0.032 * v, 0.15, 0.44), far = lerp(0.5, 1.25, clamp01(v / 6)), busy = [0, 1].map((g) => this.legs.some((l) => l.group === g && l.t < 1));
    for (const l of this.legs) {
      const R = lerp(STAND, 2.5, w.lie) * (o.rim != null ? 0.84 : 1), a = o.yaw + l.a, lead = 0.16 + dur * 0.5, x = o.x + Math.sin(a) * R + o.vx * lead, z = o.z + Math.cos(a) * R + o.vz * lead, d = Math.hypot(l.p.x - x, l.p.z - z); if (d > 9) { l.p.set(x, ground(x, z), z); l.t = 1; continue; }
      if (l.t < 1) { l.t = Math.min(1, l.t + dt / dur); l.to.x = lerp(l.to.x, x, 0.12); l.to.z = lerp(l.to.z, z, 0.12); const k = l.t * l.t * (3 - 2 * l.t); l.p.lerpVectors(l.from, l.to, k); l.p.y += Math.sin(Math.PI * l.t) * (0.45 + 0.06 * v); if (l.t >= 1) { l.p.y = ground(l.p.x, l.p.z); this.footfall++; } }
      else if (d > far && (!busy[1 - l.group] || d > far * 2.1)) { l.t = 0; l.from.copy(l.p); l.to.set(x, ground(x, z), z); busy[l.group] = true; }
    }
    // body: it follows the lie of the land and sways a little
    const g = (u, f) => ground(o.x + u * c + f * s, o.z - u * s + f * c), px = (Math.atan2(g(0, -2) - g(0, 2), 4) * 0.8) * (1 - 0.3 * w.lie), rz = Math.atan2(g(2, 0) - g(-2, 0), 4) * 0.8, k = damp(5, dt); this.tilt[0] += (px - this.tilt[0]) * k; this.tilt[1] += (rz - this.tilt[1]) * k;
    const breath = Math.sin(this.t * 1.3), up = RIM - 1.62 * w.lie - (o.sunk || 0) + 0.03 * breath * (1 - w.lie) + 0.05 * Math.min(1, v / 4) * Math.sin(this.t * 11) + 0.28 * this.raise; b.body.position.y = up / SIZE; eu.set(this.tilt[0] - 0.16 * this.raise + 0.05 * (o.strain || 0) * Math.sin(this.t * 9), 0, this.tilt[1] + 0.07 * (o.strain || 0) * Math.sin(this.t * 7)); b.body.quaternion.setFromEuler(eu); qb.copy(b.body.quaternion).invert();
    this.legs.forEach((l, i) => {
      H.copy(l.hip); A.set((l.p.x - o.x) * c - (l.p.z - o.z) * s, l.p.y - o.y - up, (l.p.x - o.x) * s + (l.p.z - o.z) * c); if (o.rim != null) { A.y += 0.1; if (o.strain) A.y += 0.5 * o.strain * Math.max(0, Math.sin(this.t * 8 + i * 2.1)); } A.applyQuaternion(qb); // foot seen from the body
      N.subVectors(A, H); let d = N.length(); const reach = clamp(d, 1.15, L1 + L2 - 0.06); N.divideScalar(d || 1); d = reach; const ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); Z.crossVectors(N, UP); if (Z.lengthSq() < 1e-4) Z.crossVectors(l.out, UP); Z.normalize(); Y.crossVectors(Z, N).normalize();
      X.copy(N).multiplyScalar(ca).addScaledVector(Y, sa); q1.setFromRotationMatrix(m1.makeBasis(X, Y.crossVectors(Z, X), Z)).multiply(l.inv); const knee = H.addScaledVector(X, L1); A.copy(l.hip).addScaledVector(N, d).sub(knee).normalize(); q2.setFromRotationMatrix(m1.makeBasis(A, Y.crossVectors(Z, A), Z)).multiply(l.inv); b['up' + i].quaternion.copy(q1); b['lo' + i].quaternion.copy(q1).invert().multiply(q2);
    });
    // claws: folded in front, held up wide to threaten, tucked away when it digs itself in
    for (const [n, d] of [['L', 1], ['R', -1]]) { const r = this.raise, ph = this.t * 1.1 + (d > 0 ? 0 : 1.7), idle = 0.05 * Math.sin(ph) * (1 - w.lie); b['arm' + n].quaternion.setFromEuler(eu.set(-0.75 * r + 0.42 * w.lie + idle, d * (0.42 * r - 0.3 * w.lie), 0)); b['paw' + n].quaternion.setFromEuler(eu.set(-0.5 * r + 0.1 * w.lie + this.tap * 0.5 * Math.max(0, Math.sin(this.t * 7 + (d > 0 ? 0 : 3))), d * (0.5 * r - 0.35 * w.lie), d * 0.3 * r)); b['nip' + n].quaternion.setFromEuler(eu.set(-0.62 * this.open * (0.75 + 0.25 * Math.sin(ph * 5)) - 0.08, 0, 0)); }
    // the feelers sweep the ground ahead of it
    for (const [n, d] of [['L', 1], ['R', -1]]) for (let i = 0; i < 3; i++) { const t = this.t * (1.2 + 1.4 * (o.sniff ? 1 : 0)) + i * 0.7 + (d > 0 ? 0 : 2.1); b[`f${i}${n}`].quaternion.setFromEuler(eu.set((i ? 0.07 : 0.1) * Math.sin(t * 1.7) + 0.2 * (1 - w.lie) * (i === 1 ? 0.5 + 0.5 * Math.sin(t) : 0) - 0.35 * this.raise * (i ? 0 : 1) + w.lie * (i ? 0.28 : 0.1), d * ((i ? 0.12 : 0.28) * Math.sin(t) + 0.25 * w.lie), 0)); }
  }
}
