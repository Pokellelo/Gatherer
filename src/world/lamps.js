// Lantern light. Every lantern round the houses is painted once into two maps seen from above, so a whole village of them costs no more than one;
// the small lantern the hunter takes along is worked out in the shaders (uTorch).
import * as THREE from 'three';
import { U } from '../render/shared.js';
import { Kit, K, V } from '../town/kit.js';
import { lantern } from '../town/buildings.js';
import { BONES } from '../player/skin.js';
import { damp } from '../core/math.js';

const N = 256, REACH = 11, UP = V(0, 1, 0);
export class Lamps {
  /** places: up to three { x, z, size, lamps: [{ x, y, z, color, power, reach }] }, size being the width of the painted square in metres. */
  constructor(places) {
    const W = N * 3, col = new Float32Array(W * N * 4), dir = new Float32Array(W * N * 4), half = THREE.DataUtils.toHalfFloat; this.places = places; this.t = 0;
    places.forEach((P, k) => {
      const s = P.size / N, sum = new Float32Array(N * N);
      for (const l of P.lamps) {
        const R = l.reach || REACH, u = (l.x - P.x) / s + N / 2, v = (l.z - P.z) / s + N / 2, n = Math.ceil(R / s);
        for (let j = Math.max(0, Math.floor(v - n)); j <= Math.min(N - 1, v + n); j++) for (let i = Math.max(0, Math.floor(u - n)); i <= Math.min(N - 1, u + n); i++) {
          const dx = (u - i - 0.5) * s, dz = (v - j - 0.5) * s, q = Math.hypot(dx, dz); if (q > R) continue; const f = (1 - (q / R) ** 2) ** 2 / (1 + (q / 2.1) ** 2), w = f * l.power, o = (j * W + i + k * N) * 4, h = l.low ? 1.3 : 1.9, L = Math.hypot(dx, h, dz); // as seen by something a good way below the lantern
          col[o] += l.color.r * w; col[o + 1] += l.color.g * w; col[o + 2] += l.color.b * w; col[o + 3] += l.y * w; dir[o] += (dx / L) * w; dir[o + 1] += (h / L) * w; dir[o + 2] += (dz / L) * w; sum[j * N + i] += w;
        }
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * W + i + k * N) * 4, w = sum[j * N + i]; if (w > 1e-6) { col[o + 3] /= w; for (let c = 0; c < 3; c++) dir[o + c] /= w; } else col[o + 3] = -99; }
      U.uLampAt.value[k].set(P.x, P.z, 1 / P.size, 1);
    });
    const tex = (a) => { const t = new THREE.DataTexture(Uint16Array.from(a, (v) => half(Math.max(-60000, Math.min(60000, v)))), W, N, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    U.uLampTex.value = tex(col); U.uLampDir.value = tex(dir);
  }
  /** Fires flicker; the third place is the camp with its fire. */
  update(dt) { this.t += dt; const t = this.t; U.uLampAt.value[2].w = 0.92 + 0.10 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + 0.07 * Math.sin(t * 17.7); }
}

const TIP = [0.262, 2.085, 0.15], HANG = 0.34, GLOW = new THREE.Color(1, 0.56, 0.21), FAR = 16; // where the stick ends (as the hunter stands), length of string and lantern, how far its light carries
/** The hunter's own lantern: it swings from a bamboo stick tucked into the basket, over the left shoulder. */
export class Torch {
  constructor(bone, mat) {
    const o = BONES.back.slice(1), P = (x, y, z) => V(x - o[0], y - o[1], z - o[2]), k = new Kit(3), q = new Kit(4); this.on = false; this.k = 0; this.t = 0;
    k.tube(new THREE.CatmullRomCurve3([P(0.205, 1.28, -0.27), P(0.226, 1.62, -0.275), P(0.25, 1.92, -0.2), P(0.261, 2.06, -0.03), P(...TIP)]).getPoints(16), Array.from({ length: 17 }, (_, i) => 0.0125 - 0.00041 * i), 0xb59a5c, K.WOOD, 7); k.tube([P(TIP[0], TIP[1] + 0.006, TIP[2] - 0.02), P(TIP[0], TIP[1] - 0.01, TIP[2] + 0.005)], [0.011, 0.011], 0x6b4326, K.CLOTH, 6);
    q.tube([V(0, 0, 0), V(0, -0.09, 0)], 0.004, 0x3a2b1c, K.CLOTH, 4, false); lantern(q, 0, -0.32, 0, 0xe8741c, 0.48);
    this.group = new THREE.Group(); this.stick = k.mesh(mat); this.body = q.mesh(mat); this.body.castShadow = this.stick.castShadow = false; this.tip = P(...TIP); this.body.position.copy(this.tip); this.group.add(this.stick, this.body); this.group.visible = false; bone.add(this.group);
    this.bob = V(); this.was = V(); this.w = V(); this.q = new THREE.Quaternion();
  }
  /** lit: whether it may burn right now (not under water). */
  update(dt, lit) {
    this.t += dt; this.k += ((this.on && lit ? 1 : 0) - this.k) * damp(this.on ? 6 : 11, dt); const k = this.k, g = this.group; g.visible = k > 0.03; if (!g.visible) { U.uTorch.value.w = 0; this.fresh = true; return; }
    g.scale.setScalar(Math.min(1, k * 1.15) / g.parent.scale.x); g.updateWorldMatrix(true, false); const tip = g.localToWorld(this.w.copy(this.tip)), b = this.bob; if (this.fresh || b.distanceToSquared(tip) > 4) { b.copy(tip); b.y -= HANG; this.was.copy(b); this.fresh = false; }
    const n = Math.max(1, Math.round(dt / 0.009)), h = dt / n; for (let i = 0; i < n; i++) { const vx = (b.x - this.was.x) * (1 - 1.7 * h), vy = (b.y - this.was.y) * (1 - 1.7 * h), vz = (b.z - this.was.z) * (1 - 1.7 * h); this.was.copy(b); b.x += vx; b.y += vy - 9.8 * h * h; b.z += vz; b.sub(tip).setLength(HANG).add(tip); if (b.y > tip.y - HANG * 0.55) b.y = tip.y - HANG * 0.55; }
    const d = b.clone().sub(tip).normalize().negate(); g.getWorldQuaternion(this.q).invert(); this.body.quaternion.setFromUnitVectors(UP, d.applyQuaternion(this.q));
    const f = 0.95 + 0.035 * Math.sin(this.t * 11.3) * Math.sin(this.t * 7.1) + 0.02 * Math.sin(this.t * 23); U.uTorch.value.set(b.x, b.y, b.z, FAR * k); U.uTorchCol.value.copy(GLOW).multiplyScalar(4.2 * k * f);
  }
}
