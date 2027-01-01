// What gives the hunter away besides noise: how well the clothes go with the ground, and the smell, which the wind carries and water washes off.
import { clamp01, smooth } from '../core/math.js';

/** Kinds of ground an outfit can blend into, see `blend` in wardrobe.js. */
export const LANDS = { green: 'green grass', wood: 'woods', gold: 'golden grass', sand: 'sand and rock', water: 'water' };
export const REACH = 20, WASH = 120; // metres a hunter can be smelt in still air; seconds until the smell is back after a swim
/** How much of each kind there is round a place. */
export function land(data, p, wet = false) {
  if (wet) return { green: 0, wood: 0, gold: 0, sand: 0, water: 1 }; const b = (i) => data.bio(p.x, p.z, i), wood = smooth(0.3, 0.62, b(0)), gold = smooth(0.25, 0.55, b(1)) * (1 - wood), sand = Math.max(smooth(0.3, 0.6, b(2)), smooth(0.8, 1.2, data.slope(p.x, p.z)), smooth(0.45, 0.75, b(3))) * (1 - wood) * (1 - gold);
  return { green: Math.max(0, 1 - wood - gold - sand), wood, gold, sand, water: 0 };
}
export class Traces {
  constructor(world, player) { this.world = world; this.player = player; this.washed = 0; this.blend = 1; this.t = 0; player.blend = player.scent = 1; }
  update(dt) {
    const h = this.player, wet = h.swimming || h.depth > 0.8; this.washed = wet ? WASH : Math.max(0, this.washed - dt); this.fresh = wet && !this.was; this.was = wet || this.washed > WASH - 4;
    if ((this.t -= dt) < 0) { this.t = 0.25; const l = land(this.world.data, h.pos, h.swimming || h.depth > 0.5), m = h.kit.blend; let s = 0; for (const k in l) s += l[k] * (m[k] ?? 1); this.blend = s; this.land = Object.keys(l).reduce((a, k) => (l[k] > l[a] ? k : a), 'green'); }
    h.blend += (this.blend - h.blend) * Math.min(1, dt * 4); h.scent = h.kit.scent * (h.mount ? 1.25 : 1) * (1 - 0.85 * clamp01(this.washed / WASH));
  }
  /** Metres the smell carries in still air. */
  get reach() { return REACH * this.player.scent; }
}
