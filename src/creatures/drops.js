// What a giant can lose, and under which conditions. One table for each kind, read from top to bottom:
// the first row that fits and whose chance comes up is what comes off. The last row always fits.
//   item: a small find for the basket, n of them (1). big: a find that fills both arms, a key of BIG in world/nests.js.
//   chance: 0..1, 1 if left out. odds: [[needs, more], ...], what is added to the chance while those needs are met.
//   needs, all of them together (to add a new kind of need, add a line to TESTS):
//     in:    how it is held: 'pit', 'web', 'drugged' (lotus bait) or 'asleep'
//     spent: seconds it must have struggled already
//     blade: makes of the knife in the ankle pouch, see player/ankle.js
//     from:  bones the piece grows on
//     hour:  parts of the day: 'dawn', 'day', 'dusk', 'night'
//     sky:   any of 'wet', 'dry', 'hot', 'windy', 'hazy'
//     any:   a list of needs of which one is enough
import { SORTS } from '../player/ankle.js';
import { clamp01 } from '../core/math.js';

const CAUGHT = ['pit', 'web'], KEEN = ['shell', 'scale'], TRUNK = ['body', 'chest', 'rump']; // tail and neck thrash about too much to hold on to
export const DROPS = {
  drake: [
    { big: 'scale', chance: 0.8, needs: { in: ['pit'], from: TRUNK, spent: 4 }, odds: [[{ sky: ['wet'] }, 0.15]] }, // rain softens the skin under the horn
    { big: 'scale', chance: 0.8, needs: { in: ['web'], from: TRUNK, blade: KEEN }, odds: [[{ sky: ['wet'] }, 0.15]] }, // no time to saw at it there
    { item: 'klet', n: 2, chance: 0.3, needs: { in: CAUGHT, hour: ['night'] } },
    { item: 'klet' },
  ],
  crab: [ // a dry shell sits tight: it only gives in the cool of the night or in the rain
    { big: 'shell', chance: 0.8, needs: { in: ['pit'], spent: 2, any: [{ hour: ['night'] }, { sky: ['wet'] }] } },
    { big: 'shell', chance: 0.8, needs: { in: ['web'], blade: KEEN, any: [{ hour: ['night'] }, { sky: ['wet'] }] } },
    { item: 'kradong', n: 2, chance: 0.3, needs: { in: CAUGHT, sky: ['wet'] } },
    { item: 'kradong' },
  ],
};
/** Seconds of work for a big one with the plain knife: first the knife, then two long pulls. */
export const WREST = [1.7, 1.5, 1.5];

const HELD = { trapped: 'pit', tangled: 'web', slumber: 'drugged', sleep: 'asleep' };
const SKY = { wet: (w) => w.rain > 0.15 || w.wet > 0.4, dry: (w) => w.rain < 0.05 && w.wet < 0.1, hot: (w) => w.heat > 0.4, windy: (w) => w.wind > 0.5, hazy: (w) => w.haze > 0.5 };
const HOURS = { night: 'at night', day: 'by day', dawn: 'at dawn', dusk: 'at dusk' }, SKIES = { wet: 'in the rain', dry: 'in dry weather', hot: 'in great heat', windy: 'in a gale', hazy: 'in haze' };
/** Each need: does it hold, and if not, what to tell the hunter. f: see facts() */
const TESTS = {
  in: [(v, f) => v.includes(f.in), () => 'not while it is held like this'],
  spent: [(v, f) => f.spent >= v, (v, f) => `let it tire, ${Math.ceil(v - f.spent)} s`],
  blade: [(v, f) => v.includes(f.blade), (v) => `needs a ${v.map((k) => SORTS.knife.makes[k].name).join(' or ')}`],
  from: [(v, f) => v.includes(f.bone), () => 'reach for its back or flank'],
  hour: [(v, f) => v.includes(f.hour), (v) => `only ${v.map((k) => HOURS[k]).join(' or ')}`],
  sky: [(v, f) => v.some((k) => SKY[k](f.sky)), (v) => `only ${v.map((k) => SKIES[k]).join(' or ')}`],
  any: [(v, f) => v.some((q) => !lacks(q, f)), (v, f) => `only ${v.map((q) => lacks(q, f).replace('only ', '')).join(' or ')}`],
};
/** What is missing, in words, or '' if all needs are met. */
export function lacks(needs, f) { for (const k in needs || {}) if (!TESTS[k][0](needs[k], f)) return TESTS[k][1](needs[k], f); return ''; }

/** Everything the needs can ask about, as it is right now. */
export const facts = (beast, clock, weather, blade, bone) => ({ bone, in: HELD[beast.state], spent: beast.t, left: beast.stuck, hour: clock.part, sky: weather, blade });
export const odds = (row, f) => clamp01((row.chance ?? 1) + (row.odds || []).reduce((s, [n, more]) => s + (lacks(n, f) ? 0 : more), 0));
/** The big find one could go for now: { row, chance }, or { row, why } if something is missing, or null if there is none for the way it is held. time: seconds the work takes. */
export function offer(id, f, time) {
  let near = null; for (const row of DROPS[id]) { if (!row.big || !row.needs.in.includes(f.in)) continue; const why = lacks(row.needs, f) || (f.left < time + 0.4 ? 'too little time left' : ''); if (!why) return { row, chance: odds(row, f) }; near ||= { row, why }; } return near;
}
/** The small find that comes off. */
export const small = (id, f, rnd = Math.random) => DROPS[id].find((r) => r.item && !lacks(r.needs, f) && rnd() < odds(r, f)) || DROPS[id].at(-1);
