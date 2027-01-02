// The hatchery at home: four warm nests on a clay bench. An egg laid here opens after a while, and what climbs out is very small.
import * as THREE from 'three';
import { HATCHERY } from './home.js';
import { clamp, hash2, smooth } from '../core/math.js';

export const HATCH = 330; // seconds of play in a nest; a night's sleep counts in full
/** What hatches from which egg. */
export const YOUNG = { speckled: 'armadillo', cloud: 'hornbill', tiger: 'drake', ember: 'crab' };
/** Pets that find room at home, eggs in the nests included. */
export const ROOM = 10;

export class Brood {
  /** save: what data() returned earlier. Before the hatchery there was a single egg, in the shelter's straw. */
  constructor(world, nests, save) {
    this.nests = nests; this.events = []; const home = world.landmarks.home, old = Array.isArray(save?.eggs) ? save.eggs : [[save?.kind, save?.t]];
    this.slots = HATCHERY.nests.map(([u, y, v], i) => {
      const q = home.rect(HATCHERY, u, v, 0, 0, y, y), egg = new THREE.Mesh(nests.geo.cloud, nests.mat), s = { i, at: new THREE.Vector3(q.x, q.y0, q.z), egg, kind: null, t: 0, wait: 4, knockT: 0, nudge: 0 };
      egg.castShadow = egg.receiveShadow = true; world.scene.add(egg); const [kind, t] = Array.isArray(old[i]) ? old[i] : []; if (typeof kind === 'string' && Object.hasOwn(YOUNG, kind)) { s.kind = kind; s.t = clamp(+t || 0, 0, HATCH); } this.show(s); return s;
    });
    const o = home.rect(HATCHERY, 0, 0, 0, 0, 0, 0); this.mid = new THREE.Vector3(o.x, o.y0, o.z);
  }
  data() { return { eggs: this.slots.map((s) => (s.kind ? [s.kind, Math.round(s.t)] : null)) }; }
  get count() { return this.slots.filter((s) => s.kind).length; }
  show(s) { s.egg.visible = !!s.kind; if (s.kind) { s.egg.geometry = this.nests.geo[s.kind]; this.pose(s); } }
  lay(s, kind) { s.kind = kind; s.t = 0; this.show(s); }
  /** The nest somebody at p stands in front of, or null. empty: only one without an egg. */
  by(p, empty = false) { let best = null, bd = 1.9; for (const s of this.slots) { if (empty && s.kind) continue; const d = Math.hypot(p.x - s.at.x, p.z - s.at.z); if (d < bd && Math.abs(p.y - this.mid.y) < 1) { bd = d; best = s; } } return best; }
  /** What can be seen of an egg. */
  sign(s) { const k = s.t / HATCH; return k < 0.35 ? 'Lies warm' : k < 0.7 ? 'Something moves inside' : 'It is about to hatch'; }
  /** Minutes until it opens. */
  left(s) { return Math.max(1, Math.ceil((HATCH - s.t) / 60)); }
  pose(s) { const a = Math.sin(s.knockT * 24) * 0.16 * s.nudge, m = s.egg; m.position.copy(s.at); m.position.y += 0.27 + 0.02 * Math.abs(a); m.rotation.set(-0.2 + a * 0.5, 0.6 + s.i * 1.9, a, 'YXZ'); }
  /** Time in the nests. Returns the kind and nest of every egg that has just opened. */
  pass(dt) { const out = []; for (const s of this.slots) { if (!s.kind || (s.t += dt) < HATCH) continue; out.push({ kind: s.kind, s }); s.kind = null; s.t = 0; this.show(s); } return out; }
  /** p: the hunter. */
  update(dt, p) {
    const near = this.mid.distanceTo(p); if (near < 60) for (const s of this.slots) {
      if (!s.kind) continue; const k = s.t / HATCH; s.wait -= dt; if (s.wait < 0 && k > 0.35) { s.wait = (1 + 7 * (1 - k)) * (0.6 + 0.8 * hash2(Math.floor(s.t), 3 + s.i, 7)); s.nudge = 1; s.knockT = 0; if (near < 9) this.events.push('knock'); }
      s.knockT += dt; s.nudge *= 1 - smooth(0.1, 0.8, s.knockT) * Math.min(1, dt * 6); this.pose(s);
    }
    return this.pass(dt);
  }
}
