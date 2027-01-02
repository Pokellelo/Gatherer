// Scales and stones on a giant's body that can be prised off one by one, and grow back.
import * as THREE from 'three';
import { lerp } from '../core/math.js';

const P = new THREE.Vector3();
export class Plates {
  /** list: { bone, p: middle at rest, from, to: its vertices }. rest(name): where a bone stands at rest. */
  constructor(mesh, list, bones, rest) { this.mesh = mesh; this.bones = bones; this.pos = mesh.geometry.attributes.position; this.full = this.pos.array.slice(); this.list = list.map((o) => ({ ...o, at: o.p.clone().sub(rest(o.bone)), k: 1, gone: false })); }
  where(o, v) { return this.bones[o.bone].localToWorld(v.copy(o.at)); }
  /** The one closest to a place in the world, and where it sits. */
  nearest(q) { let best = null, bd = 1e9; for (const o of this.list) { if (o.gone) continue; const d = this.where(o, P).distanceToSquared(q); if (d < bd) { bd = d; best = o; } } return best && { plate: best, at: this.where(best, new THREE.Vector3()) }; }
  get missing() { return this.list.filter((o) => o.gone).length; }
  take(o) { o.gone = true; this.size(o, 0); }
  /** One of the lost ones starts to grow again. */
  renew() { const o = this.list.find((q) => q.gone); if (o) o.gone = false; }
  size(o, k) { o.k = k; const a = this.pos.array, f = this.full; for (let i = o.from; i < o.to; i++) { a[i * 3] = lerp(o.p.x, f[i * 3], k); a[i * 3 + 1] = lerp(o.p.y, f[i * 3 + 1], k); a[i * 3 + 2] = lerp(o.p.z, f[i * 3 + 2], k); } this.pos.needsUpdate = true; }
  update(dt) { for (const o of this.list) if (!o.gone && o.k < 1) this.size(o, Math.min(1, o.k + dt / 20)); }
}
