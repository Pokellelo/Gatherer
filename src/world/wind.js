// The wind: it turns slowly through the day and carries every smell with it, the hunter's as well as a bait's. Grass, trees and drifting seeds show where it blows.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { clamp01, lerp, rng } from '../core/math.js';

const S = Math.sin, WRAP = 20; // the drift starts over after this much, which every user of it divides evenly
export class Wind {
  constructor() { this.fix = null; this.a = 0; this.s = 0.5; this.seeds = new Seeds(); this.turn(20); }
  /** The same hour of the same day always has the same wind. a: heading it blows towards, like a yaw. s: 0 a breath, 1 a stiff breeze. */
  turn(hours) { const T = hours; this.a = 0.7 + 1.45 * S(T * 0.26 + 1) + 1.1 * S(T * 0.113 + 2.2); this.s = clamp01(0.58 + 0.42 * S(T * 0.83) * S(T * 0.37 + 2) + 0.1 * S(T * 2.1)); this.s = Math.max(0.05, this.s + (this.blow > 0 ? (1.55 - this.s) * this.blow : this.blow || 0)); if (this.fix) Object.assign(this, this.fix); this.dx = S(this.a); this.dz = Math.cos(this.a); const v = 1.5 + 4.5 * this.s; this.x = this.dx * v; this.z = this.dz * v; }
  /** weather: a gale makes it blow far harder, haze and heat let it drop. */
  update(dt, clock, weather) {
    this.blow = weather?.wind || 0;
    this.turn(clock.day * 24 + clock.h); const k = (0.4 + 0.6 * this.s) * dt, d = U.uDrift.value; U.uWind.value.set(this.dx, this.dz, this.s); d.set((d.x + this.dx * k + WRAP) % WRAP, (d.y + this.dz * k + WRAP) % WRAP); this.seeds.update(clock); if (weather?.rain > 0) this.seeds.amount.value *= Math.max(0, 1 - weather.rain * 3);
  }
  /** How much farther than in still air a smell gets in the direction (dx, dz). */
  stretch(dx, dz) { const c = (dx * this.dx + dz * this.dz) / (Math.hypot(dx, dz) || 1), s = 0.4 + 0.6 * Math.min(1.25, this.s), side = 1 - 0.3 * s; return c > 0 ? lerp(side, 1 + 0.9 * s, c ** 1.5) : lerp(side, 1 - 0.76 * s, -c); }
  /** 0..1, how strongly something at a that can be smelt r metres away in still air reaches b. */
  carry(a, b, r) { const dx = b.x - a.x, dz = b.z - a.z; return clamp01(1 - Math.hypot(dx, dz) / (r * this.stretch(dx, dz))); }
}

/** Tufts of seed that sail past by day, each at home in its own spot of a box round the camera. */
const N = 260, BOX = 60;
class Seeds {
  constructor() {
    const r = rng(4711), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(() => r()), 4)); g.instanceCount = N; this.amount = { value: 0 };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uMany: this.amount }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `${GLSL_COMMON}
        attribute vec4 a; uniform float uMany; varying vec2 q; varying float k, turn; varying vec3 vAt;
        void main(){
          q = position.xy; k = 0.0; gl_Position = vec4(0.0, 0.0, -9.0, 1.0); const float L = ${BOX.toFixed(1)}; float t = uTime; if (a.w > uMany || uUnder.x > 0.5) return;
          vec2 p = a.xz * L + uDrift * ${(BOX / WRAP).toFixed(1)} + 0.7 * vec2(sin(t * 0.5 + a.w * 60.0), cos(t * 0.43 + a.x * 50.0)); p = cameraPosition.xz + mod(p - cameraPosition.xz, L) - L * 0.5;
          float far = distance(p, cameraPosition.xz), g = max(groundHeight(p), uUnder.y); vec4 bio = textureLod(uBiomeTex, mapUv(p), 0.0); if (bio.a > 0.6) return;
          vAt = vec3(p.x, g + 0.35 + 3.4 * a.y * a.y + 0.35 * sin(t * (0.7 + 0.5 * a.x) + a.z * 30.0), p.y); k = smoothstep(L * 0.5, L * 0.32, far) * smoothstep(0.6, 2.0, far); turn = t * (0.6 + a.x) + a.y * 40.0;
          vec4 v = viewMatrix * vec4(vAt, 1.0); v.xy += position.xy * (0.045 + 0.0016 * -v.z); gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        varying vec2 q; varying float k, turn; varying vec3 vAt;
        void main(){
          float c = cos(turn), s = sin(turn); vec2 p = mat2(c, s, -s, c) * q; float d = length(p), ang = atan(p.y, p.x), hair = pow(abs(cos(ang * 4.5)), 9.0) * smoothstep(0.98, 0.3, d); float al = max(hair * 0.85, smoothstep(0.26, 0.12, d)) * k; if (al < 0.03) discard;
          vec3 light = uSunCol * bakedSun(vAt) * 0.55 + uSkyAmb * 0.75; gl_FragColor = vec4(aerial(vec3(0.95, 0.93, 0.86) * 0.3183 * light * 1.25, vAt), al);
        }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 70;
  }
  update(clock) { const n = 1 - clock.dark; this.amount.value = n * 0.9; this.mesh.visible = n > 0.1; }
}
