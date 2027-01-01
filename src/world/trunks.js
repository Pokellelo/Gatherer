// Tree trunks as something to hold on to: where the axis runs and how thick it is, taken from the same curves as the models.
import * as THREE from 'three';
import { TRUNK, SPECIES_KEYS } from './flora.js';
import { clamp01, lerp } from '../core/math.js';

// top: highest a foot can get (at scale 1), cost: stamina per second while climbing
const HOLD = { palm: { top: 8.25, cost: 4.4 }, copse: { top: 1.75, cost: 4 }, rain: { top: 5.7, cost: 4.6 }, yang: { top: 13.6, cost: 5 } };
const LINES = {};
const line = (key) => (LINES[key] ||= TRUNK[key](0).map(({ p, r }) => [p.x, p.y, p.z, r]));
export const climbable = (sp) => !!HOLD[SPECIES_KEYS[sp]];

export class Trunk {
  constructor(x, y, z, sp, sc, rnd) { this.key = SPECIES_KEYS[sp]; Object.assign(this, { x, y, z, sp, sc }); this.line = line(this.key); this.c = Math.cos(rnd * 6.283); this.s = Math.sin(rnd * 6.283); this.top = HOLD[this.key].top * sc; this.cost = HOLD[this.key].cost; this.pegs = false; }
  /** Centre and radius h metres above the root, as [x, z, r]. */
  at(h) { const L = this.line, v = h / this.sc; let i = 0; while (i < L.length - 2 && v > L[i + 1][1]) i++; const a = L[i], b = L[i + 1], t = clamp01((v - a[1]) / (b[1] - a[1])), X = lerp(a[0], b[0], t) * this.sc, Z = lerp(a[2], b[2], t) * this.sc; return [this.x + X * this.c + Z * this.s, this.z - X * this.s + Z * this.c, lerp(a[3], b[3], t) * this.sc]; }
  inside(x, y, z) { const [cx, cz, r] = this.at(y - this.y); return Math.hypot(x - cx, z - cz) < r; }
  /** World position for a point of the model. */
  point(lx, ly, lz) { return new THREE.Vector3(this.x + (lx * this.c + lz * this.s) * this.sc, this.y + ly * this.sc, this.z + (lz * this.c - lx * this.s) * this.sc); }
}

/** The climbable trunk straight ahead within arm's reach, if any. want: heading. */
export function trunkAhead(veg, p, want, pad = 0.62) {
  let best = null, bd = 9; veg.near(p.x, p.z, 2.4, (x, y, z, sp, sc, rnd) => {
    if (!climbable(sp) || sc < 0.6) return; const t = new Trunk(x, y, z, sp, sc, rnd), h = p.y - y; if (h < -1.2 || h > t.top) return; const [cx, cz, r] = t.at(Math.max(0, h) + 0.6), dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz);
    if (d - r < pad && d < bd && (dx * Math.sin(want) + dz * Math.cos(want)) / d > 0.8) { bd = d; best = t; }
  }); return best;
}
