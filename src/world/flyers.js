// What flies: a river of bats that pours out of a stone tower at dusk and comes home before sunrise, and white egrets crossing the valley by day.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { clamp01, lerp, rng } from '../core/math.js';

const BATS = 700, LONG = 820, FLY = 15, BIRDS = 13; // how many bats, length of their path in metres, their speed
/** Two swept wings and a body; x is the span, z forwards. aWing: how much a corner takes part in the flapping. */
function wings(span, chord, body, pale) {
  const p = [], w = [], c = [], T = (pts) => { for (const [x, y, z, f, s] of pts) { p.push(x, y, z); w.push(f); c.push(s); } };
  for (const s of [1, -1]) { T([[0, 0, chord * 0.5, 0, 0.8], [s * span * 0.27, 0, chord * 0.72, 0.5, 1], [s * span * 0.22, 0, -chord * 0.3, 0.45, 0.85]]); T([[0, 0, chord * 0.5, 0, 0.8], [s * span * 0.22, 0, -chord * 0.3, 0.45, 0.85], [0, 0, -chord * 0.5, 0, 0.75]]); T([[s * span * 0.27, 0, chord * 0.72, 0.5, 1], [s * span * 0.5, 0, -chord * 0.1, 1.15, pale], [s * span * 0.22, 0, -chord * 0.3, 0.45, 0.85]]); }
  const r = body * 0.13; for (const [a, b] of [[[r, 0, 0], [0, r, 0]], [[0, r, 0], [-r, 0, 0]], [[-r, 0, 0], [0, -r, 0]], [[0, -r, 0], [r, 0, 0]]]) { T([[...a, 0, 0.9], [0, 0, body * 0.62, 0, 1], [...b, 0, 0.9]]); T([[...a, 0, 0.9], [...b, 0, 0.9], [0, 0, -body * 0.62, 0, 0.8]]); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1)); g.setAttribute('aTone', new THREE.Float32BufferAttribute(c, 1)); return g;
}
const TURN = /* glsl */ `vec3 along(vec3 d, vec3 v) { vec3 f = normalize(d), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)); return r * v.x + cross(f, r) * v.y + f * v.z; }`;
const paint = (c, k) => `${GLSL_COMMON}\nvarying vec3 w; varying float tone; uniform float uFade; void main(){ gl_FragColor = vec4(aerial(${c} * tone * ${k}, w), uFade); }`;

export class Flyers {
  constructor(world) {
    this.world = world; this.group = new THREE.Group(); const r = rng(5150), A = (n, k, f) => new THREE.InstancedBufferAttribute(new Float32Array(n * k).map(f), k);
    this.b = { uA: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uRun: { value: new THREE.Vector4() }, uFade: { value: 1 } }; // mouth of the cave, where they head, [front, tail, time, direction]
    const g = wings(0.95, 0.34, 0.3, 0.7); g.setAttribute('a', A(BATS, 4, () => r())); g.instanceCount = BATS;
    this.bats = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...this.b }, side: THREE.DoubleSide, vertexShader: /* glsl */ `${GLSL_COMMON}\n${TURN}
      attribute vec4 a; attribute float aWing, aTone; uniform vec3 uA, uD; uniform vec4 uRun; varying vec3 w; varying float tone;
      vec3 way(float s, float t) { vec3 side = vec3(-uD.z, 0.0, uD.x); float q = s / ${LONG.toFixed(1)}; return uA + uD * s + side * (sin(s * 0.014 - t * 0.16) * 30.0 * smoothstep(0.0, 0.25, q) + sin(s * 0.041 + t * 0.23) * 7.0 * smoothstep(0.0, 0.1, q)) + vec3(0.0, 74.0 * pow(q, 0.7) + sin(s * 0.019 + t * 0.2) * 9.0 * smoothstep(0.0, 0.2, q), 0.0); }
      void main(){
        float t = uRun.z, s = mod(a.x * ${LONG.toFixed(1)} + t * ${FLY.toFixed(1)} * uRun.w, ${LONG.toFixed(1)}); tone = aTone; w = vec3(0.0); if (s > uRun.x || s < uRun.y) { gl_Position = vec4(0.0, 0.0, -9.0, 1.0); return; }
        vec3 p = way(s, t), d = (way(s + 3.0, t) - p) * uRun.w; float wide = 1.0 + 9.0 * smoothstep(0.0, 260.0, s), f = t * (17.0 + 6.0 * a.w) + a.w * 60.0; vec3 o = (a.yzw - 0.5) * vec3(1.6, 1.0, 1.6) * wide + 0.7 * sin(t * vec3(2.1, 2.7, 1.9) + a.w * vec3(40.0, 70.0, 90.0));
        float fl = sin(f) * 0.95; vec3 v = position; v.y += aWing * abs(v.x) * fl * 1.5; v.x *= 1.0 - 0.25 * abs(fl) * aWing; float far = distance(p, cameraPosition); w = p + o + along(d, v * (1.0 + far * 0.0022)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`, fragmentShader: paint('vec3(0.030, 0.024, 0.022)', '(0.25 + uLum)') }));
    this.f = { uO: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uRun: { value: new THREE.Vector4() }, uFade: { value: 1 } };
    const h = wings(1.45, 0.3, 0.85, 1); h.setAttribute('a', A(BIRDS, 4, () => r())); h.setAttribute('i', A(BIRDS, 1, (_, i) => i)); h.instanceCount = BIRDS;
    this.birds = new THREE.Mesh(h, new THREE.ShaderMaterial({ uniforms: { ...U, ...this.f }, side: THREE.DoubleSide, vertexShader: /* glsl */ `${GLSL_COMMON}\n${TURN}
      attribute vec4 a; attribute float i, aWing, aTone; uniform vec3 uO, uD; uniform vec4 uRun; varying vec3 w; varying float tone;
      void main(){
        float t = uRun.z, k = ceil(i * 0.5), sd = mod(i, 2.0) * 2.0 - 1.0; vec3 side = vec3(-uD.z, 0.0, uD.x), p = uO + side * sd * k * 1.9 - uD * k * 2.3 + (a.xyz - 0.5) * 0.9 + 0.35 * sin(t * 0.7 + a.w * 30.0);
        float glide = smoothstep(0.1, 0.6, sin(t * 0.55 + k * -0.35)), fl = sin(t * 5.4 - k * 0.7 + a.w) * (1.0 - 0.85 * glide) * 0.75 + 0.12; vec3 v = position; v.y += aWing * abs(v.x) * fl; float far = distance(p, cameraPosition); w = p + along(uD, v * (1.0 + far * 0.0014)); tone = aTone * (0.82 + 0.18 * step(0.0, fl)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`, fragmentShader: paint('vec3(0.95, 0.95, 0.92)', '(0.95 * uLum)') }));
    for (const m of [this.bats, this.birds]) { m.frustumCulled = false; m.visible = false; this.group.add(m); } this.t = 0; this.wait = 12; this.fly = null;
  }
  /** The stone tower the bats live in: a good one near p, high enough to be seen. */
  tower(p) { let best = null; for (const k of this.world.data.gen.karsts) { if (k.H < 45) continue; const d = Math.hypot(k.x - p.x, k.z - p.z), s = Math.abs(d - 230) - k.H * 0.6; if (d > 90 && d < 700 && (!best || s < best.s)) best = { s, k }; } return best?.k; }
  /** out: leaving at dusk, or coming home at dawn. */
  swarm(p, out) {
    const k = this.tower(p), d = this.world.data; if (!k) return false; const u = new THREE.Vector3(p.x - k.x, 0, p.z - k.z).normalize(), foot = Math.min(...[0, 1, 2, 3, 4, 5].map((i) => d.height(k.x + Math.sin(i * 1.047) * k.reach, k.z + Math.cos(i * 1.047) * k.reach))), y = lerp(foot, d.height(k.x, k.z), 0.6); let r = 0; while (r < k.R * 2.4 && d.height(k.x + u.x * r, k.z + u.z * r) > y) r += 1.5;
    this.b.uA.value.set(k.x + u.x * (r + 0.5), y, k.z + u.z * (r + 0.5)); const a = Math.atan2(u.x, u.z) + 0.75; this.b.uD.value.set(Math.sin(a), 0, Math.cos(a)); this.run = { t: 0, out, last: out ? 105 : 80 }; return true;
  }
  update(dt, clock, p) {
    this.t += dt; const h = clock.h;
    if (!this.run) { const dusk = h > 18.05 && h < 18.3, dawn = h > 5.25 && h < 5.5; if ((dusk || dawn) && this.done !== `${clock.day}${dusk}`) { this.done = `${clock.day}${dusk}`; this.swarm(p, dusk); } }
    const R = this.run; this.bats.visible = !!R; if (R) { R.t += dt; const a = R.t * FLY, b = (R.t - R.last) * FLY; if (R.out) this.b.uRun.value.set(a, b, this.t, 1); else this.b.uRun.value.set(LONG - b, LONG - a, this.t, -1); if (b > LONG) this.run = null; }
    if (!this.fly) { if (clock.dark < 0.2 && (this.wait -= dt) < 0) { const a = Math.random() * 6.283, s = (Math.random() - 0.5) * 160, c = 420; this.fly = { t: 0, x: p.x - Math.sin(a) * c + Math.cos(a) * s, z: p.z - Math.cos(a) * c - Math.sin(a) * s, a, y: Math.max(p.y, 0) + 34 + Math.random() * 40, v: 11 }; this.f.uD.value.set(Math.sin(a), 0, Math.cos(a)); } }
    const f = this.fly; this.birds.visible = !!f; if (f) { f.t += dt; const x = f.x + Math.sin(f.a) * f.v * f.t, z = f.z + Math.cos(f.a) * f.v * f.t; let g = 0; for (const k of [0, 30, 70]) g = Math.max(g, this.world.data.height(x + Math.sin(f.a) * k, z + Math.cos(f.a) * k) + 22); f.y = Math.max(lerp(f.y, Math.max(f.y, g), clamp01(dt * 0.9)), 20); this.f.uO.value.set(x, f.y, z); this.f.uRun.value.z = this.t; if (f.t * f.v > 900) { this.fly = null; this.wait = 35 + Math.random() * 70; } }
  }
}
