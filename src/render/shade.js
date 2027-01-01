// Shadows of the mountains for wherever the sun or the moon stands. One height map tells up to which height every spot lies in shade:
// it starts as the ground shifted one step along the light, and every pass doubles how far it looks. One pass a frame, so it costs next to nothing.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, GLSL_COMMON } from './shared.js';
import { HALF, SIZE } from '../world/layout.js';

const STEP = 4, PASSES = 11; // metres of the first step; the last pass has looked STEP * 2 ** (PASSES - 1) metres far
const VERT = 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Shade {
  constructor(renderer, size) {
    this.renderer = renderer; const type = renderer.extensions.has('OES_texture_float_linear') && renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
    this.rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(size, size, { type, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }));
    this.first = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { uHeightTex: U.uHeightTex, uMove: { value: new THREE.Vector2() }, uDrop: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: `${GLSL_COMMON}\nvarying vec2 q; uniform vec2 uMove; uniform float uDrop; void main(){ gl_FragColor = vec4(groundHeight(q * ${SIZE.toFixed(1)} - ${HALF.toFixed(1)} + uMove) - uDrop, 0.0, 0.0, 1.0); }` }));
    this.more = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { uPrev: { value: null }, uMove: { value: new THREE.Vector2() }, uDrop: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: 'precision highp sampler2D; varying vec2 q; uniform sampler2D uPrev; uniform vec2 uMove; uniform float uDrop; void main(){ vec2 o = abs(mod(q + uMove + 1.0, 2.0) - 1.0); gl_FragColor = vec4(max(texture2D(uPrev, q).r, texture2D(uPrev, o).r - uDrop), 0.0, 0.0, 1.0); }' }));
    this.on = 0; this.k = 0; this.dir = new THREE.Vector3(); this.made = new THREE.Vector3(0, -1, 0); this.all();
  }
  /** One pass. The finished map replaces the shown one after the last. */
  pass() {
    const r = this.renderer, old = r.getRenderTarget(); if (!this.k) { this.dir.copy(U.uSunDir.value); this.tan = Math.max(0.022, this.dir.y / Math.hypot(this.dir.x, this.dir.z)); this.ux = this.dir.x / Math.hypot(this.dir.x, this.dir.z); this.uz = this.dir.z / Math.hypot(this.dir.x, this.dir.z); this.a = (this.on + 1) % 3; this.b = (this.on + 2) % 3; }
    const L = this.k ? STEP * 2 ** (this.k - 1) : STEP, q = this.k ? this.more : this.first, u = q.material.uniforms; u.uDrop.value = L * this.tan; if (this.k) { u.uPrev.value = this.rt[this.a].texture; u.uMove.value.set((this.ux * L) / SIZE, (this.uz * L) / SIZE); } else u.uMove.value.set(this.ux * L, this.uz * L);
    r.setRenderTarget(this.rt[this.b]); q.render(r); r.setRenderTarget(old); [this.a, this.b] = [this.b, this.a];
    if (++this.k === PASSES) { this.k = 0; this.on = this.a; this.made.copy(this.dir); U.uShadeTex.value = this.rt[this.on].texture; U.uShade.value.set(STEP * this.tan, 1 / Math.max(0.5, 7 * this.tan)); return true; }
    return false;
  }
  /** Everything at once, after a jump in time. */
  all() { this.k = 0; while (!this.pass()); }
  /** Once a frame: keeps up with the light. */
  update() { const d = this.made.dot(U.uSunDir.value); if (!this.k && d < 0.9) this.all(); else if (this.k || d < 0.9999975) this.pass(); }
}
