// Fireflies: lights that drift over damp ground at night. The shader moves them; a box of them goes along with the camera, each at home in its own spot of the world.
// By the water whole groups flash together, the way they do in the trees along Thai rivers.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { rng } from '../core/math.js';

const N = 1700, BOX = 84;
export class Fireflies {
  constructor() {
    const r = rng(808), g = new THREE.InstancedBufferGeometry(), A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(N * n).map(() => r()), n); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', A(4)); g.setAttribute('b', A(3)); g.instanceCount = N;
    this.amount = { value: 0 };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uMany: this.amount }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `${GLSL_COMMON}
        attribute vec4 a; attribute vec3 b; uniform float uMany; varying vec2 q; varying float k; varying vec3 c;
        void main(){
          q = position.xy; k = 0.0; gl_Position = vec4(0.0, 0.0, -9.0, 1.0); const float L = ${BOX.toFixed(1)}; float t = uTime;
          vec2 p = a.xz * L + 1.9 * vec2(sin(t * (0.19 + 0.2 * a.w) + b.x * 40.0), cos(t * (0.16 + 0.2 * b.y) + b.z * 40.0)) + 0.28 * vec2(sin(t * 1.1 + a.w * 60.0), cos(t * 0.9 + a.w * 37.0));
          p = cameraPosition.xz + mod(p - cameraPosition.xz, L) - L * 0.5; float far = distance(p, cameraPosition.xz), g = groundHeight(p), w = uUnder.y, up = g - w; if (far > L * 0.5 || uUnder.x > 0.5) return;
          vec4 bio = textureLod(uBiomeTex, mapUv(p), 0.0); float shore = smoothstep(6.5, 1.2, up) * smoothstep(-7.0, -0.4, up), clump = smoothstep(0.40, 0.64, textureLod(uNoiseTex, p * 0.0115, 0.0).r);
          float many = max(max(bio.r * 0.6, shore * 0.95), 0.16) * (1.0 - 0.85 * bio.a) * mix(0.22, 1.25, clump) * uMany; if (b.x > many) return;
          float group = fract(sin(dot(floor(p / 17.0), vec2(12.98, 78.23))) * 4375.5), own = 0.5 + 0.5 * sin(t * (0.9 + 0.8 * b.y) + b.z * 50.0), flash = pow(max(0.0, sin(t * 2.7 + group * 6.283 + b.y * 0.5)), 5.0); k = mix(smoothstep(0.22, 0.85, own), flash, step(0.45, shore) * step(b.z, 0.8));
          k *= smoothstep(L * 0.5, L * 0.38, far) * smoothstep(0.5, 1.6, far); c = mix(vec3(0.62, 1.0, 0.16), vec3(1.0, 0.86, 0.25), b.z * b.z); if (k < 0.01) return;
          vec3 o = vec3(p.x, max(g, w) + 0.3 + 2.5 * a.y * a.y * (1.0 + bio.r) + 0.3 * sin(t * (0.5 + 0.4 * b.x) + b.y * 30.0), p.y); vec4 v = viewMatrix * vec4(o, 1.0); v.xy += position.xy * (0.085 + 0.0052 * -v.z); gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec2 q; varying float k; varying vec3 c; void main(){ float d = dot(q, q); if (d > 1.0) discard; gl_FragColor = vec4((c * 1.7 * exp(-d * 7.0) + (c + 0.5) * 5.0 * exp(-d * 60.0)) * k * (1.0 - d), 1.0); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 71; this.mesh.visible = false;
  }
  /** They come out once it is dark and grow fewer after midnight. */
  update(clock) { const h = clock.h, n = clock.dark * (h < 12 && h > 1 ? Math.max(0.35, 1 - (h - 1) * 0.2) : 1); this.amount.value = n * Math.max(0, 1 - 2 * U.uWeather.value.y); this.mesh.visible = n > 0.25; }
}
