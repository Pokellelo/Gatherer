// An expedition starts when the hunter leaves the village and their plot, and ends on coming home. The active pet grows from what it saw.
import { TOWN, HOME } from '../world/layout.js';

const OUT = 120, BEST = 0.06; // metres from the village centre; most growth a single trip can give

export class Expedition {
  /** save: what data() returned in an earlier session, if a trip was under way. */
  constructor(save) { this.trip = save && Array.isArray(save.places) ? { dist: +save.dist || 0, finds: +save.finds || 0, places: [...save.places], hurt: !!save.hurt } : null; this.last = null; }
  data() { return this.trip; }
  find(n) { if (this.trip) this.trip.finds += n; }
  faint() { if (this.trip) this.trip.hurt = true; }
  /** 0..1: a full score is 2.5 km, 40 finds and three regions. */
  static score(t) { return (Math.min(1, t.dist / 2500) * 0.5 + Math.min(1, t.finds / 40) * 0.3 + Math.min(1, t.places.length / 3) * 0.2) * (t.hurt ? 0.5 : 1); }
  /** Call every frame. Returns the finished trip with its growth once back in the village. */
  update(p, region) {
    const l = this.last, d = l ? Math.hypot(p.x - l[0], p.z - l[1]) : 0; this.last = [p.x, p.z];
    if (region === 'town' || region === 'home') { const t = this.trip; this.trip = null; return t && (t.dist > 300 || t.finds >= 5) ? { ...t, growth: BEST * Expedition.score(t) } : null; }
    if (!this.trip) { if (Math.hypot(p.x - TOWN.x, p.z - TOWN.z) > OUT && Math.hypot(p.x - HOME.x, p.z - HOME.z) > 70) this.trip = { dist: 0, finds: 0, places: [], hurt: false }; else return null; }
    if (d < 3) this.trip.dist += d; // longer jumps are teleports
    if (!this.trip.places.includes(region)) this.trip.places.push(region); return null;
  }
}
