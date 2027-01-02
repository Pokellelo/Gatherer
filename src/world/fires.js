// Small fires, their smoke, and steam over hot pots: soft sprites that face the camera and are moved by the shader. Everything in one draw.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';

const MAX = 260, FAR = 95, KINDS = { flame: [0, 11], smoke: [1, 8], steam: [2, 9] }; // sprites for each kind
export class Fires {
  constructor(scene) {
    this.list = []; this.t = 0; const g = new THREE.InstancedBufferGeometry(), dyn = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', (this.at = dyn())); g.setAttribute('aHow', (this.how = dyn())); g.instanceCount = 0; // aAt: foot and size. aHow: seed, kind, strength
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec3 uWind; attribute vec4 aAt, aHow; varying vec2 q; varying float k, kd, st, sd; varying vec3 vWPos; float h(float n) { return fract(sin(n * 91.7) * 4371.3); }
        void main() {
          q = position.xy; kd = aHow.y; st = aHow.z; float z = aAt.w, sp = kd < 0.5 ? 1.5 : kd < 1.5 ? 0.16 : 0.34, ph = uTime * sp + h(aHow.x) * 7.0; k = fract(ph); float id = floor(ph) + aHow.x * 31.0, a = h(id) * 6.283; sd = h(id + 1.7) * 6.283;
          vec3 c = aAt.xyz; c.xz += vec2(cos(a), sin(a)) * (kd < 0.5 ? 0.13 : kd < 1.5 ? 0.1 : 0.15) * h(id + 3.0) * z; c.y += (kd < 0.5 ? 0.06 + k * 0.5 : kd < 1.5 ? 0.45 + k * 4.2 : 0.02 + k * 0.72) * z;
          c.xz += uWind.xy * uWind.z * k * k * (kd < 0.5 ? 0.12 : kd < 1.5 ? 2.2 : 0.3) * z; c.x += sin(uTime * 1.3 + id) * 0.05 * k * z;
          float s = (kd < 0.5 ? 0.15 * (1.0 - k * 0.75) : kd < 1.5 ? 0.16 + k * 0.85 : 0.075 + k * 0.17) * z; vec4 v = viewMatrix * vec4(c, 1.0); v.xy += position.xy * s * vec2(1.0, kd < 0.5 ? 1.6 : 1.0); vWPos = c; gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        varying vec2 q; varying float k, kd, st, sd; varying vec3 vWPos;
        void main() {
          float d = max(0.0, 1.0 - length(q)); if (d <= 0.0) discard;
          if (kd < 0.5) { vec3 c = mix(vec3(9.0, 4.6, 1.1), vec3(5.0, 0.9, 0.08), k + (1.0 - d) * 0.4); gl_FragColor = vec4(c * d * d * (1.0 - k) * st, 0.0); return; }
          float n = texture2D(uNoiseTex, q * 0.16 + sd + vec2(0.0, -uTime * 0.03)).r, a = smoothstep(0.0, 0.75, d + (n - 0.5) * 0.7) * smoothstep(0.0, 0.18, k) * (1.0 - k) * st * (kd < 1.5 ? 0.3 : 0.34); if (a < 0.003) discard;
          vec3 l = uSkyAmb * 0.55 + uGndAmb * 0.35 + uSunCol * bakedSun(vWPos) * 0.3; vec3 c = (kd < 1.5 ? vec3(0.5, 0.51, 0.54) : vec3(0.95)) * l + (kd < 1.5 ? vec3(0.30, 0.12, 0.03) * exp(-k * 6.0) : vec3(0.0)); gl_FragColor = vec4(aerial(c, vWPos) * a, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 71; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** what: { flame, smoke, steam } with strengths, size: 1 for a fire that two people can sit at. Returns something whose `on` can be changed. */
  add(p, what, size = 1) { const o = { p, what, size, on: true, seed: this.list.length + 1 }; this.list.push(o); this.t = 0; return o; }
  drop(o) { this.list = this.list.filter((q) => q !== o); this.t = 0; }
  update(dt, eye) {
    if ((this.t -= dt) > 0) return; this.t = 0.4; let n = 0; const A = this.at.array, H = this.how.array;
    for (const o of this.list) { if (!o.on || (o.p.x - eye.x) ** 2 + (o.p.z - eye.z) ** 2 > FAR * FAR) continue; for (const w in o.what) { const [kind, m] = KINDS[w]; for (let i = 0; i < m && n < MAX; i++, n++) { A.set([o.p.x, o.p.y, o.p.z, o.size], n * 4); H.set([i / m + o.seed * 0.137, kind, o.what[w], 0], n * 4); } } }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.how.needsUpdate = true;
  }
}
