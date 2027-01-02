// Scales and stones on a giant's body that can be prised off one by one, and grow back.
import * as THREE from 'three';
import { damp, lerp } from '../core/math.js';

const P = new THREE.Vector3();
export class Plates {
  /** list: { bone, p: middle at rest, from, to: its vertices }. rest(name): where a bone stands at rest. */
  constructor(mesh, list, bones, rest) { this.mesh = mesh; this.bones = bones; this.pos = mesh.geometry.attributes.position; this.full = this.pos.array.slice(); this.list = list.map((o) => ({ ...o, at: o.p.clone().sub(rest(o.bone)), k: 1, gone: false, pull: 0, want: 0, ...this.span(o, rest(o.bone)) })); }
  /** size: how far its vertices reach from its middle. out: the way it comes off, straight away from the body's axis. */
  span(o, at) { let size = 0; const f = this.full; for (let i = o.from; i < o.to; i++) size = Math.max(size, Math.hypot(f[i * 3] - o.p.x, f[i * 3 + 1] - o.p.y, f[i * 3 + 2] - o.p.z)); const out = new THREE.Vector3(o.p.x - at.x, o.p.y - at.y, 0); return { size, out: out.lengthSq() > 1e-6 ? out.normalize() : out.set(0, 1, 0) }; }
  /** Worked loose by k, 0..1. Has to be said anew every frame, or it settles back. */
  loosen(o, k) { o.want = k; }
  where(o, v) { return this.bones[o.bone].localToWorld(v.copy(o.at)); }
  /** The one closest to a place in the world, and where it sits. */
  nearest(q) { let best = null, bd = 1e9; for (const o of this.list) { if (o.gone) continue; const d = this.where(o, P).distanceToSquared(q); if (d < bd) { bd = d; best = o; } } return best && { plate: best, at: this.where(best, new THREE.Vector3()) }; }
  get missing() { return this.list.filter((o) => o.gone).length; }
  take(o) { o.gone = true; o.pull = o.want = 0; this.size(o, 0); }
  /** One of the lost ones starts to grow again. */
  renew() { const o = this.list.find((q) => q.gone); if (o) o.gone = false; }
  size(o, k) { o.k = k; const a = this.pos.array, f = this.full, d = o.size * 0.38 * o.pull; for (let i = o.from; i < o.to; i++) { a[i * 3] = lerp(o.p.x, f[i * 3], k) + o.out.x * d; a[i * 3 + 1] = lerp(o.p.y, f[i * 3 + 1], k) + o.out.y * d; a[i * 3 + 2] = lerp(o.p.z, f[i * 3 + 2], k); } this.pos.needsUpdate = true; }
  update(dt) { for (const o of this.list) { if (o.gone) continue; const was = o.pull; o.pull += (o.want - o.pull) * damp(o.want ? 14 : 6, dt); if (o.pull < 0.002 && !o.want) o.pull = 0; o.want = 0; if (o.k < 1 || o.pull !== was) this.size(o, Math.min(1, o.k + dt / 20)); } }
}
