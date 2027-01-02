// What a giant can do to somebody it hunts, and what makes it do so. One list for each kind, read from top to bottom: the first ability that is ready and whose conditions all hold is used.
//   when: the conditions, all of them together (to add a new kind of condition, add a line to TESTS):
//     in:     states it can start from: 'chase', 'rest' (after a charge), 'bay' (below somebody out of reach)
//     after:  seconds it must have been in that state
//     from, to: metres to its prey
//     ahead, behind: how far its prey is off its nose, in radians, at most and at least
//     sees:   it sees or feels its prey right now. fresh: it did so less than so many seconds ago
//     up:     its prey is out of reach, up a tree or in deep water (true), or is not (false)
//     angry, calm: its anger is at least, at most this (0..1)
//     fit, tired:  the same for its stamina
//     rain:   it does not rain harder than this
//   cost: stamina it takes. cool: seconds until it can do the same again; an angry giant needs fewer.
//   wind: seconds it draws breath or takes aim, the time to get out of the way. rest: seconds it stands still afterwards. turn: how fast it turns meanwhile.
//   does: a method of Beast, called once after the wind-up. rush: a charge instead, which starts at this second of it.
// Neither stamina nor anger is ever shown. They can be read off what it does: a tired giant slows down and has to stop and pant, a furious one does things a calm one does not.
import { clamp01, lerp } from '../core/math.js';

const HUNT = ['chase', 'rest'];
/** Rage gives it a second breath instead of letting it stop. */
const FURY = { id: 'fury', when: { in: HUNT, angry: 0.75, tired: 0.22 }, cost: 0, cool: 100, wind: 0.5, rest: 1.2, turn: 2, does: 'rave' };
export const ABILITIES = {
  drake: [
    FURY,
    { id: 'tail', when: { in: HUNT, after: 0.3, to: 8, behind: 1.5, up: false, fit: 0.1 }, cost: 0.07, cool: 6, wind: 0.5, rest: 0.95, turn: 0, does: 'lash' },
    { id: 'bellow', when: { in: ['chase'], after: 1, to: 13, sees: true, angry: 0.55, fit: 0.25 }, cost: 0.1, cool: 28, wind: 0.55, rest: 1.2, turn: 2, does: 'bellow' },
    { id: 'bellow', when: { in: ['bay'], after: 4, to: 15, angry: 0.4 }, cost: 0.1, cool: 28, wind: 0.55, rest: 1.2, turn: 2, does: 'bellow' },
    { id: 'charge', when: { in: ['chase'], from: 4.5, to: 24, ahead: 0.22, sees: true, fit: 0.1 }, cost: 0.1, cool: 0, rush: 0 },
    { id: 'lunge', when: { in: ['chase'], to: 6.5, ahead: 0.5, fit: 0.04 }, cost: 0.05, cool: 0, rush: 0.1 },
    { id: 'firebolt', when: { in: ['chase'], after: 0.5, from: 22, to: 62, ahead: 0.3, sees: true, up: false, fit: 0.2, rain: 0.8 }, cost: 0.14, cool: 9, wind: 1, rest: 0.55, turn: 1.6, does: 'spit' },
  ],
  crab: [
    FURY,
    { id: 'tremor', when: { in: HUNT, after: 0.3, to: 9, fresh: 1.5, up: false, angry: 0.35, fit: 0.2 }, cost: 0.16, cool: 13, wind: 0.8, rest: 0.9, turn: 1.5, does: 'pound' },
    { id: 'charge', when: { in: ['chase'], from: 4.5, to: 12, ahead: 0.22, sees: true, fit: 0.1 }, cost: 0.1, cool: 0, rush: 0 },
    { id: 'lunge', when: { in: ['chase'], from: 1.2, to: 6.5, ahead: 0.5, fresh: 1.5, fit: 0.04 }, cost: 0.05, cool: 0, rush: 0.1 },
    { id: 'hurl', when: { in: ['chase'], after: 0.5, from: 14, to: 42, ahead: 0.3, fresh: 0.5, up: false, fit: 0.2 }, cost: 0.14, cool: 9, wind: 1, rest: 0.6, turn: 1.8, does: 'hurl' },
  ],
};

/** f: { state, t, far, off, sees, lost, up, anger, stamina, rain } */
const TESTS = {
  in: (v, f) => v.includes(f.state), after: (v, f) => f.t >= v, from: (v, f) => f.far >= v, to: (v, f) => f.far <= v, ahead: (v, f) => f.off <= v, behind: (v, f) => f.off >= v,
  sees: (v, f) => f.sees === v, fresh: (v, f) => f.lost < v, up: (v, f) => f.up === v, angry: (v, f) => f.anger >= v, calm: (v, f) => f.anger <= v, fit: (v, f) => f.stamina >= v, tired: (v, f) => f.stamina <= v, rain: (v, f) => f.rain <= v,
};
export const fits = (when, f) => Object.keys(when).every((k) => TESTS[k](when[k], f));

const TIRING = 0.024, SPENT = 0.02; // stamina a run takes per second; what counts as none left
const REGAIN = { sleep: 0.05, slumber: 0.05, stir: 0.05, winded: 0.11, rest: 0.02, bay: 0.03, roar: 0.02, cast: 0, charge: 0, scramble: 0, trapped: 0, tangled: 0 }; // stamina per second, 0.025 for anything else
/** Its temper and its breath, both 0..1, and when each ability was last used. */
export class Drive {
  constructor(id) { this.list = ABILITIES[id]; this.reset(); }
  reset() { this.anger = 0; this.stamina = 1; this.cool = {}; this.frenzy = 0; }
  vex(n) { this.anger = clamp01(this.anger + n); }
  spend(n) { this.stamina = clamp01(this.stamina - n); }
  get spent() { return this.stamina <= SPENT; }
  /** How fast it runs, compared with a rested one. */
  get pace() { return lerp(0.82, 1, clamp01(this.stamina / 0.25)) * (this.frenzy > 0 ? 1.08 : 1); }
  /** o: { state, mood, seen, running, strain, heat }. strain: how hard it struggles in a trap, heat: of the day, 0..1. */
  update(dt, o) {
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt); this.frenzy = Math.max(0, this.frenzy - dt);
    if (o.running) this.spend(TIRING * (1 + 0.5 * o.heat) * dt); else if (o.strain) this.stamina = Math.max(Math.min(this.stamina, 0.15), this.stamina - 0.02 * o.strain * dt); else this.spend(-(REGAIN[o.state] ?? 0.025) * dt);
    this.vex(dt * (o.mood === 'angry' ? (o.state === 'bay' ? 0.025 : o.seen ? 0.02 : 0) : o.mood === 'asleep' ? -0.02 : o.mood === 'calm' ? -0.01 : o.mood === 'wary' ? -0.004 : 0));
  }
  /** The ability that suits the moment, or null. */
  pick(f) { f.anger = this.anger; f.stamina = this.stamina; return this.list.find((k) => !this.cool[k.id] && fits(k.when, f)) || null; }
  use(k) { this.spend(k.cost); this.cool[k.id] = k.cool * lerp(1.1, 0.65, this.anger); }
}
