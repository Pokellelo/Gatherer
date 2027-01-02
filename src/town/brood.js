// The straw in the shelter: an egg laid here is kept warm by the animals, and after a while something climbs out.
import * as THREE from 'three';
import { HOME } from '../world/layout.js';
import { clamp, hash2, smooth } from '../core/math.js';

export const HATCH = 330; // seconds of play in the straw; a night's sleep counts in full
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What hatches from which egg. */
export const YOUNG = { cloud: 'hornbill' };

export class Brood {
  /** save: what data() returned earlier. */
  constructor(world, nests, save) {
    const q = world.landmarks.home.rect(HOME.buildings.find((b) => b.k === 'stable'), 2, -0.5, 0, 0, 0, 1.3); this.world = world; this.nests = nests; this.at = V(q.x, q.y0 + 0.3, q.z); this.place = { x: q.x, z: q.z, y0: q.y0, y1: q.y1 }; this.kind = null; this.t = 0; this.events = []; this.knockT = 0; this.nudge = 0; this.hatched = !!save?.hatched;
    this.egg = new THREE.Mesh(nests.geo.cloud, nests.mat); this.egg.castShadow = this.egg.receiveShadow = true; this.egg.visible = false; world.scene.add(this.egg); if (YOUNG[save?.kind]) { this.kind = save.kind; this.t = clamp(+save.t || 0, 0, HATCH); } this.show();
  }
  data() { return { kind: this.kind, t: Math.round(this.t), hatched: this.hatched }; }
  show() { this.egg.visible = !!this.kind; if (this.kind) this.egg.geometry = this.nests.geo[this.kind]; }
  lay(kind) { this.kind = kind; this.t = 0; this.show(); this.pose(); }
  /** Is somebody at p standing over the straw? */
  by(p) { return Math.hypot(p.x - this.at.x, p.z - this.at.z) < 1.75 && Math.abs(p.y - this.place.y0) < 1; }
  /** 0..1 */
  get k() { return this.t / HATCH; }
  /** What can be seen of it. */
  get sign() { return this.k < 0.35 ? 'Warm in the straw' : this.k < 0.7 ? 'Something moves inside' : 'It is about to hatch'; }
  pose() { const a = Math.sin(this.knockT * 24) * 0.16 * this.nudge, m = this.egg; m.position.copy(this.at); m.position.y += 0.2 + 0.02 * Math.abs(a); m.rotation.set(-0.34 + a * 0.5, 0.6, a, 'YXZ'); }
  /** Time in the straw. Returns the kind of egg that has just hatched. */
  pass(dt) { if (!this.kind) return null; this.t += dt; if (this.t < HATCH) return null; const k = this.kind; this.kind = null; this.t = 0; this.hatched = true; this.show(); return k; }
  /** near: metres to the hunter. */
  update(dt, near) {
    if (!this.kind) return null; if (near < 60) { this.wait = (this.wait ?? 4) - dt; if (this.wait < 0 && this.k > 0.35) { this.wait = (1 + 7 * (1 - this.k)) * (0.6 + 0.8 * hash2(Math.floor(this.t), 3, 7)); this.nudge = 1; this.knockT = 0; if (near < 9) this.events.push('knock'); } this.knockT += dt; this.nudge *= 1 - smooth(0.1, 0.8, this.knockT) * Math.min(1, dt * 6); this.pose(); }
    return this.pass(dt);
  }
}
