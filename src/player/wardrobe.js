// What the hunter can wear and carry: what it is good for, what it takes to make, and what it does.
// Every number in `does` multiplies something; what is not named stays as it is.
const PLAIN = {
  run: 1, // pace when running and dashing
  tire: 1, // stamina used by dashing and swimming fast
  climb: 1, // stamina used by climbing
  swim: 1, // pace in the water
  air: 1, // how long a breath lasts
  noise: 1, // how far footsteps and other sounds carry
  sight: 1, // from how far away creatures notice the hunter
  scent: 1, // from how far away they can smell the hunter
  hunger: 1, // how fast food is used up
  regen: 1, // how fast stamina comes back
  tough: 1, // how much a blow or a fall hurts
  mend: 1, // how fast wounds close
};
export const FITS = {
  trail: { name: 'Trail Tunic', text: 'Hard-wearing, comfortable and at home anywhere. It does nothing badly.', does: {}, blend: {} },
  moss: { name: 'Moss Cloak', text: 'A hood and a cape of leaves for the woods. Between trees creatures look straight past you, your steps are soft and the leaves cover your scent.', does: { noise: 0.6, scent: 0.7, run: 0.96 }, blend: { wood: 0.45, green: 0.66, gold: 0.95, sand: 1.05 }, needs: { thao: 8, takhrai: 4, lin: 2 }, price: 320 },
  diver: { name: 'Pearl Diver', text: 'Bare arms, wooden goggles and a gourd to rest on. You swim like a fish and a breath lasts almost twice as long.', does: { swim: 1.4, air: 1.9, tire: 0.9 }, blend: { water: 0.5, wood: 0.95, green: 1.05, gold: 1.15, sand: 1.1 }, needs: { sarai: 6, hoi: 3, thao: 4 }, price: 420 },
  wind: { name: 'Wind Runner', text: 'A light coat and lighter shoes for open country. Fast, tireless and good on a rock face, and its colours melt into dry grass and sand. Anywhere else it is easy to see, and always easy to hear.', does: { run: 1.11, tire: 0.7, climb: 0.72, noise: 1.35 }, blend: { gold: 0.55, sand: 0.72, green: 1.15, wood: 1.3, water: 1.1 }, needs: { ueang: 2, raspberry: 8, takhrai: 6 }, price: 480 },
};
export const BAGS = {
  light: { name: 'Light Basket', size: 60, text: 'Small, high on the back and hardly there. For quick trips and hard climbs.', does: { run: 1.04, tire: 0.85, climb: 0.82, noise: 0.85, scent: 0.9 }, needs: { thao: 6, takhrai: 2 }, price: 120 },
  pack: { name: 'Pack Basket', size: 100, text: 'The basket every gatherer starts out with.', does: {} },
  great: { name: 'Great Basket', size: 150, text: 'Half as much again fits in. You will feel it on every slope.', does: { run: 0.94, tire: 1.15, climb: 1.25, noise: 1.12, scent: 1.2 }, needs: { thao: 14, dala: 3 }, price: 560 },
};
/** What hangs on the legs. It can be left at home. */
export const LEGS = {
  pouch: { name: 'Leg Pouch', text: 'Loops for four small bottles and sleeves for three long ones, brewed from mushrooms at the bench. It slaps against the leg, so you are a little slower and tire a little sooner.', does: { run: 0.97, tire: 1.1, climb: 1.05 } },
};
/** Everything a set of clothes and a basket do together, and the leg pouch if it is worn. */
export const effect = (fit, bag, leg = false) => { const o = { ...PLAIN }; for (const d of [FITS[fit].does, BAGS[bag].does, leg ? LEGS.pouch.does : {}]) for (const k in d) o[k] *= d[k]; o.blend = FITS[fit].blend; return o; };
const best = (o) => Math.min(1, ...Object.values(o.blend));

// How that is shown: a name and how long the bar is, half of it for the plain tunic and the pack basket.
const bar = (v, e) => Math.max(0.06, Math.min(1, 0.5 * v ** e));
export const TRAITS = [
  ['Speed', (o) => bar(o.run, 4)], ['Endurance', (o) => bar(1 / o.tire, 1.4)], ['Climbing', (o) => bar(1 / o.climb, 1.5)], ['Swimming', (o) => bar(o.swim, 1.7)],
  ['Breath', (o) => bar(o.air, 1)], ['Silence', (o) => bar(1 / o.noise, 1.15)], ['Hiding', (o) => bar(1 / (o.sight * best(o)), 0.9)], ['Room', (o, size) => size / 160],
];

/** The wardrobe at home: what has been made so far and what is worn. Keeps clean whatever a save holds. */
export class Wardrobe {
  constructor(s = {}) { const pick = (l, all) => new Set((Array.isArray(l) ? l : []).filter((k) => Object.hasOwn(all, k))); this.fits = pick(s.fits, FITS).add('trail'); this.bags = pick(s.bags, BAGS).add('pack'); this.fit = this.fits.has(s.fit) ? s.fit : 'trail'; this.bag = this.bags.has(s.bag) ? s.bag : 'pack'; this.leg = s.leg !== false; }
  data() { return { fits: [...this.fits], bags: [...this.bags], fit: this.fit, bag: this.bag, leg: this.leg }; }
  /** Name and description of the everyday clothes, which are picked with the looks. */
  plain = null;
  /** Every row of the screen: clothes first, then baskets, then the leg pouch. */
  get rows() { return [...Object.keys(FITS).map((id) => ({ kind: 'fit', id, ...FITS[id], ...(id === 'trail' ? this.plain : null) })), ...Object.keys(BAGS).map((id) => ({ kind: 'bag', id, ...BAGS[id] })), { kind: 'leg', id: 'pouch', ...LEGS.pouch }]; }
  has(r) { return r.kind === 'leg' || (r.kind === 'fit' ? this.fits : this.bags).has(r.id); }
  on(r) { return r.kind === 'leg' ? this.leg : this[r.kind] === r.id; }
  add(r) { (r.kind === 'fit' ? this.fits : this.bags).add(r.id); }
  /** The leg pouch goes on and off, everything else is changed for something else. */
  wear(r) { if (r.kind === 'leg') this.leg = !this.leg; else this[r.kind] = r.id; }
}
