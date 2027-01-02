// A handful of glowing motes that wind up round the hunter when a bottle does its work.
import * as THREE from 'three';

const N = 46, LAST = 1.9;
export class Motes {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a[i * 3] = (i * 0.618) % 1; a[i * 3 + 1] = (i * 0.754) % 1; a[i * 3 + 2] = i % 3; } g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, col: { value: new THREE.Color() }, px: { value: 900 } },
      vertexShader: 'uniform float t, px; varying float vA; void main() { float k = clamp(t * 1.25 - position.y * 0.45, 0.0, 1.0), e = 1.0 - pow(1.0 - k, 2.0), a = position.x * 6.2832 + e * (3.2 + position.z), r = mix(0.16, 0.62, sin(min(1.0, k * 1.1) * 3.1416)) * (0.7 + 0.4 * position.y); vec4 p = modelViewMatrix * vec4(cos(a) * r, mix(0.15, 2.05, e * (0.55 + 0.45 * position.x)), sin(a) * r, 1.0); gl_Position = projectionMatrix * p; vA = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.55, k); gl_PointSize = px * (0.05 + 0.03 * position.z) * (0.5 + 0.5 * vA) / max(0.3, -p.z); }',
      fragmentShader: 'uniform vec3 col; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, c = smoothstep(1.0, 0.0, d); gl_FragColor = vec4((col * 2.6 + 1.2 * pow(c, 6.0)) * c * c * vA, 1.0); }' });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.t = LAST; scene.add(this.mesh);
  }
  burst(color) { this.mat.uniforms.col.value.set(color); this.t = 0; this.mesh.visible = true; }
  update(dt, player) { if (this.t >= LAST) { this.mesh.visible = false; return; } this.t += dt; this.mat.uniforms.t.value = this.t; this.mat.uniforms.px.value = innerHeight * 1.1; this.mesh.position.copy(player.model.position); }
}
