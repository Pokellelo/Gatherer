// Clouds from smoke balls: soft puffs that swell up in a second, hang about and thin out. Nothing sees into, out of or through one.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { clamp01, hash2, smooth } from '../core/math.js';

const CLOUDS = 3, PUFFS = 52, N = CLOUDS * PUFFS, R = 5.6, BLOOM = 1.15, LIFE = 18, FADE = 5; // metres across a cloud's half, seconds to swell, to live and to thin out

export class Smoke {
  constructor(world, scene) {
    this.world = world; world.smoke = this; this.list = []; this.n = 0;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); const dyn = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('aAt', (this.at4 = dyn(4))); g.setAttribute('aLook', (this.look = dyn(4))); g.instanceCount = 0; // aAt: middle and size. aLook: colour and how solid
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 aAt, aLook; varying vec2 vQ; varying vec3 vWPos, vC, vR, vU; varying float vA, vS;
        void main() {
          vQ = position.xy; vS = fract(aAt.w * 7.13 + aAt.x * 0.37) * 6.283; vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vC = aLook.rgb; vA = aLook.a; vWPos = aAt.xyz + (vR * vQ.x + vU * vQ.y) * aAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(vWPos, 1.0);
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        varying vec2 vQ; varying vec3 vWPos, vC, vR, vU; varying float vA, vS;
        void main() {
          float d = length(vQ); if (d > 1.0) discard; float c = cos(vS), s = sin(vS); vec2 q = mat2(c, s, -s, c) * vQ + vS;
          float n = texture2D(uNoiseTex, q * 0.115 + vec2(0.0, uTime * 0.006)).r * 0.62 + texture2D(uNoiseTex, q * 0.29 - vec2(uTime * 0.009, 0.0)).r * 0.38;
          float a = smoothstep(1.0, 0.22, d + (n - 0.5) * 1.5) * smoothstep(1.0, 0.68, d) * vA; a *= smoothstep(0.0, 0.85, vWPos.y - groundHeight(vWPos.xz)) * smoothstep(0.55, 4.2, distance(cameraPosition, vWPos)); if (a < 0.004) discard;
          vec3 f = normalize(cameraPosition - vWPos), m = normalize(vR * vQ.x + vU * vQ.y + f * (0.35 + sqrt(max(0.0, 1.0 - d * d))) + (n - 0.5) * 0.9 * (vR + vU));
          float wrap = clamp(dot(m, uSunDir) * 0.55 + 0.45, 0.0, 1.0); vec3 light = uSunCol * bakedSun(vWPos) * wrap * 0.92 + mix(uGndAmb, uSkyAmb, m.y * 0.5 + 0.5) * 1.05;
          vec3 col = vC * 0.3183 * light * (0.72 + 0.56 * n); gl_FragColor = vec4(aerial(col, vWPos), a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 75; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** A ball has burst at p. color: of the dust. */
  burst(p, color) {
    const w = this.world, y = Math.max(w.data.height(p.x, p.z), w.data.waterLevel(p.x, p.z)), c = { x: p.x, z: p.z, y: Math.max(y, p.y - 1.5) + 1.5, t: 0, r: 0, k: 0, color: new THREE.Color(color), n: ++this.n }; if (this.list.length >= CLOUDS) this.list.shift(); this.list.push(c);
    c.puffs = Array.from({ length: PUFFS }, (_, i) => { const a = i * 2.39996, u = (i + 0.5) / PUFFS, d = Math.sqrt(u), h = hash2(i, c.n, 7), up = (1 - d * d) ** 0.5 * (0.25 + 0.95 * hash2(i, c.n, 8)); return { x: Math.cos(a) * d * R * 0.86, z: Math.sin(a) * d * R * 0.86, y: up * 2.9 - 0.95, s: 1.7 + 1.2 * h, wait: 0.35 * u * h, rise: 0.05 + 0.09 * hash2(i, c.n, 9), shade: 0.82 + 0.3 * hash2(i, c.n, 10) }; }); return c;
  }
  /** Is it thick enough round this point to sting? */
  inside(p, r = 0.85) { return this.list.some((c) => c.k > 0.35 && Math.hypot(p.x - c.x, p.z - c.z) < c.r * r && Math.abs(p.y - c.y) < 4.6); }
  /** Does a cloud hide b from a? */
  between(a, x, y, z) {
    for (const c of this.list) { if (c.k < 0.35) continue; const ux = x - a.x, uz = z - a.z, l = ux * ux + uz * uz || 1, k = clamp01(((c.x - a.x) * ux + (c.z - a.z) * uz) / l), q = Math.hypot(a.x + ux * k - c.x, a.z + uz * k - c.z); if (q < c.r * 0.8 && a.y + (y - a.y) * k < c.y + 2.6) return true; } return false;
  }
  update(dt) {
    for (const c of [...this.list]) { c.t += dt; if (c.t > LIFE) { this.list = this.list.filter((o) => o !== c); continue; } const e = 1 - Math.exp((-3.4 * c.t) / BLOOM); c.r = R * e; c.k = e * smooth(LIFE, LIFE - FADE, c.t); const w = this.world.wind; if (w) { c.x += w.x * dt * 0.1; c.z += w.z * dt * 0.1; } }
  }
  /** Sets the puffs out for this view, farthest first. */
  face(eye) {
    const all = []; for (const c of this.list) for (const q of c.puffs) { const t = c.t - q.wait; if (t <= 0) continue; const e = 1 - Math.exp((-3.4 * t) / BLOOM), x = c.x + q.x * e, y = c.y + q.y * e + q.rise * c.t, z = c.z + q.z * e; all.push([(x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2, x, y, z, q.s * (0.35 + 0.65 * e) * (1 + 0.022 * c.t), 0.74 * c.k * smooth(0, 0.18, t), c.color, q.shade]); }
    const n = (this.mesh.geometry.instanceCount = all.length); this.mesh.visible = n > 0; if (!n) return; all.sort((a, b) => b[0] - a[0]); const A = this.at4.array, L = this.look.array; all.forEach(([, x, y, z, s, a, c, h], i) => { A.set([x, y, z, s], i * 4); L.set([c.r * h, c.g * h, c.b * h, a], i * 4); }); this.at4.needsUpdate = this.look.needsUpdate = true;
  }
  /** Draws one puff, so that the shader is ready before it is needed. */
  warm(p) { this.at4.array.set([p.x, p.y + 1, p.z, 1], 0); this.look.array.set([1, 1, 1, 0.01], 0); this.at4.needsUpdate = this.look.needsUpdate = true; this.mesh.geometry.instanceCount = 1; this.mesh.visible = true; }
}
