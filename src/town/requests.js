// The notice board: who in the village asks for what, what it pays, and the name one earns by helping.
import { ITEMS } from '../world/items.js';
import { BIG } from '../world/nests.js';
import { REGIONS } from '../world/layout.js';
import { clamp, hash2 } from '../core/math.js';

/** Good deeds needed for each name, and what comes with it. */
export const RANKS = [
  { at: 0, name: 'Newcomer' },
  { at: 4, name: 'Helping Hand', gift: 'Take on three requests at a time' },
  { at: 10, name: 'Trusted Gatherer', gift: 'Stalls pay you 5% more' },
  { at: 20, name: 'Pathfinder', gift: 'Requests pay 20% more' },
  { at: 36, name: 'Friend of the Village', gift: 'Stalls pay you 10% more' },
];
const MORE = 1.6; // times the usual price and a little on top, so that a request beats selling the same finds
/** Where the teacher wants somebody to go, with a point on or near a trail. */
export const PLACES = { cloud: [-440, -760], tarn: [-800, -1190], ravine: [1160, -350], darklake: [1300, 330], bay: [-30, 1000], jungle: [780, -330], west: [-1260, 120] };
const ASKED = ITEMS.filter((i) => !i.late); // the same day always brings the same notices, so this list must not change
const LATER = ['khao', 'yai'].map((id) => ITEMS.find((i) => i.id === id)); // these two take turns on a notice of their own, which leaves the other four as they were
const ASK = {
  Mushroom: [['Uncle Dam, cook', 'The guest house is full tonight and my pot is empty. Nothing fills a pot like these.'], ['Grandmother Bua, healer', 'My knees tell me the rains are coming. I need these for the brew before they do.']],
  Herb: [['Grandmother Bua, healer', 'My drying racks are bare. Fill them, and the whole village stays on its feet.'], ['Uncle Dam, cook', 'I have fish, I have rice, I have nothing that smells of anything. Please.']],
  Berry: [['Fah, nine years old', 'I am NOT going to eat them all by myself. They are for a cake.'], ['Uncle Dam, cook', 'A trader wants forty jars of jam. I have the jars.']],
  Fruit: [['Uncle Dam, cook', 'My cousin is getting married and two hundred people like dessert.'], ['Fah, nine years old', 'The tree is too tall and Mother is watching me. You climb it.']],
  Vine: [['Kaeo, weaver', 'Three baskets are ordered and I have vine for half of one.'], ['Captain Nok, trader', 'A boat is only as good as its ropes, and mine are older than I am.']],
  Flower: [['Abbot Thep', 'For the evening prayer. The spirits notice when the flowers are fresh.'], ['Kaeo, weaver', 'I need the colour for a wedding cloth. Nothing else gives this shade.']],
  Honey: [['Grandmother Bua, healer', 'Half the village is coughing. Honey helps, and it makes them stop complaining.']],
  Shell: [['Chai, potter', 'Ground to powder it gives my glaze its shine. You hold your breath better than I do.'], ['Captain Nok, trader', 'The city pays well for these. I pay you well, and everyone is happy.']],
  Insect: [['Fah, nine years old', 'I promised my little brother a lamp that is alive. We let them go in the morning, honest.'], ['Abbot Thep', 'We set them free over the water for those who are gone. It is an old custom.']],
};
ASK.Grain = [['Uncle Dam, cook', 'The rice trader is late again. What grows wild by the lake tastes better anyway, do not tell him.'], ['Abbot Thep', 'Every morning we share rice at the temple gate, and the jar is nearly empty.']];
ASK.Silk = [['Kaeo, weaver', 'One golden thread in the hem and a cloth sells for twice as much. I know which woods the spiders like. I do not like the spiders.'], ['Captain Nok, trader', 'My best net has a hole you could sail through. Nothing mends it like spider silk.']];
const EGG = [['Captain Nok, trader', 'A buyer in the city pays a fortune for one of these. Whole! One crack and the deal is off.'], ['Teacher Mali', 'I want to measure one and see it hatch. Carry it as if it were your own.']];
const SCALE = [['Abbot Thep', 'Long ago a scale like this hung over the temple door and sang in the wind. I would like to hear it again.'], ['Chai, potter', 'I have a kiln that cracks every door I give it. A giant scale would not crack.']];
const TRAP = [['Headman Sak', 'The drake comes closer to our fields every week. Let it fall into a pit once, and it will remember which side of the hill is ours.']];
const WATCH = [['Teacher Mali', 'I am writing a book about the Hill Drake. Stay close to one while it sleeps, for half a minute, and tell me how it breathes. If it roars at you, you will have to start again.']];
const SURVEY = { cloud: 'Is the cloud forest still as green as they say?', tarn: 'The old map shows a lake full of stars, high in the mountains.', ravine: 'They say a roof of roots has grown over the whole ravine.', darklake: 'Nobody has come back from the black lake with a good drawing of it.', bay: 'The beach moves with every storm, and my map is three storms old.', jungle: 'My map has a green blot where the jungle should be.', west: 'The hills in the west are a white spot on my map.' };
export const WATCHED = 30, NEAR = 18; // seconds beside the sleeping drake, and how close

const R = (v) => Math.round(v / 10) * 10, DAY = 24, DAWN = 6;
/** Notice number slot of a day. The same day always brings the same five. */
function make(day, slot) {
  const h = (k) => hash2(day * 7 + 3, slot * 13 + k, 171), pick = (l, k) => l[Math.floor(h(k) * l.length)], id = `${day}.${slot}`, say = (l) => { const [who, text] = pick(l, 5); return { who, text }; };
  const fetch = (list, lo, hi, pts, hours) => { const it = pick(list, 1), n = lo + Math.floor(h(2) * (hi - lo + 1)); return { id, day, slot, kind: 'fetch', item: it.id, n, goal: `${n} × ${it.name}`, hint: it.where, pay: R(30 + it.price * n * MORE), pts, hours, ...say(ASK[it.kind]) }; };
  const big = (k) => ({ id, day, slot, kind: 'big', big: k, n: 1, goal: `One ${BIG[k].name}`, hint: BIG[k].fragile ? 'In giant nests. In your arms or on a pet' : 'In and around giant nests. In your arms or on a pet', pay: R(BIG[k].price * 1.5), pts: 3, hours: 48, ...say(k === 'scale' ? SCALE : EGG) });
  if (slot === 4) { const it = LATER[day % 2]; return it.id === 'khao' ? fetch([it], 6, 10, 1, 24) : fetch([it], 3, 5, 2, 30); }
  if (slot === 0) return fetch(ASKED.filter((i) => i.rare === 1), 6, 10, 1, 24);
  if (slot === 1) return h(0) < 0.7 ? fetch(ASKED.filter((i) => i.rare === 2), 3, 5, 2, 30) : fetch(ASKED.filter((i) => i.rare === 3), 1, 2, 3, 48);
  if (slot === 2) { if (h(0) < 0.4) return big(pick(['speckled', 'speckled', 'scale', 'ember', 'cloud'], 1)); const at = pick(Object.keys(PLACES), 1), [x, z] = PLACES[at], d = Math.hypot(x + 264, z - 248); return { id, day, slot, kind: 'survey', at, n: 1, goal: `Go to ${REGIONS[at][0]} and report back`, hint: `${(d / 1000).toFixed(1)} km from the village`, pay: R(80 + d * 0.13), pts: 2, hours: 36, who: 'Teacher Mali', text: `${SURVEY[at]} Go and have a look for me.` }; }
  const k = h(0); if (k < 0.34) return { id, day, slot, kind: 'watch', n: WATCHED, goal: `Stay within ${NEAR} m of a sleeping Hill Drake for ${WATCHED} seconds`, hint: 'It sleeps beside nests with tiger-striped eggs', pay: 320, pts: 3, hours: 48, ...say(WATCH) };
  if (k < 0.67) return { id, day, slot, kind: 'trap', n: 1, goal: 'Let a Hill Drake fall into a pit trap', hint: 'Trap kits are made at the bench', pay: 380, pts: 3, hours: 60, ...say(TRAP) }; return big('tiger');
}

export class Requests {
  /** save: what data() returned in an earlier session, or anything at all. now: hours since the first day. */
  constructor(save, now = 0) {
    const list = (v) => (Array.isArray(v) ? v : []); this.pts = Math.max(0, Math.floor(+save?.pts || 0)); this.now = now; this.events = []; this.gone = new Set(list(save?.gone).filter((k) => /^\d+\.[0-4]$/.test(k)));
    this.mine = list(save?.mine).filter((q) => q && Number.isInteger(q.day) && q.day >= 0 && [0, 1, 2, 3, 4].includes(q.slot) && Number.isFinite(+q.due)).slice(0, 3).map((q) => { const o = make(q.day, q.slot); return { ...o, due: Math.min(+q.due, now + o.hours), p: clamp(+q.p || 0, 0, o.n) }; }); this.turn();
  }
  data() { return { pts: this.pts, gone: [...this.gone], mine: this.mine.map((q) => ({ day: q.day, slot: q.slot, due: +q.due.toFixed(2), p: +q.p.toFixed(1) })) }; }
  /** Fresh notices go up at sunrise. */
  turn() { const d = Math.max(0, Math.floor((this.now - DAWN) / DAY)); if (d === this.day) return false; this.day = d; this.all = [0, 1, 2, 3, 4].map((s) => make(d, s)); this.gone = new Set([...this.gone].filter((k) => +k.split('.')[0] >= d)); return true; }
  get open() { return this.all.filter((q) => !this.gone.has(q.id) && !this.mine.some((m) => m.id === q.id)); }
  get rank() { let i = 0; while (RANKS[i + 1] && this.pts >= RANKS[i + 1].at) i++; return i; }
  get limit() { return this.rank >= 1 ? 3 : 2; }
  /** How much better the stalls pay. */
  get favour() { return this.rank >= 4 ? 1.1 : this.rank >= 2 ? 1.05 : 1; }
  pays(q) { return R(q.pay * (this.rank >= 3 ? 1.2 : 1)); }
  accept(q) { if (this.mine.length >= this.limit || !this.open.includes(q)) return false; this.mine.push({ ...q, due: this.now + q.hours, p: 0 }); return true; }
  /** Giving one back costs a little of the good name. */
  drop(q) { this.mine = this.mine.filter((o) => o !== q); this.gone.add(q.id); this.pts = Math.max(0, this.pts - 1); }
  /** Returns the new name if this one earns it. */
  settle(q) { const was = this.rank; this.mine = this.mine.filter((o) => o !== q); this.gone.add(q.id); this.pts += q.pts; return this.rank > was ? RANKS[this.rank] : null; }
  /** now: hours since the first day. events: ['late', request] and ['fresh']. */
  update(now) { this.now = now; for (const q of [...this.mine]) if (now > q.due) { this.drop(q); this.events.push(['late', q]); } if (this.turn()) this.events.push(['fresh']); }

  // --- what happens out there; each returns the requests it has just completed
  done(kind, test = () => true) { const l = this.mine.filter((q) => q.kind === kind && q.p < q.n && test(q)); for (const q of l) q.p = q.n; return l; }
  /** Time spent near the sleeping drake; roar: it has noticed, start again. */
  watch(dt, roar) { const l = []; for (const q of this.mine) if (q.kind === 'watch' && q.p < q.n) { if (roar) q.p = 0; else if ((q.p = Math.min(q.n, q.p + dt)) >= q.n) l.push(q); } return l; }
}
