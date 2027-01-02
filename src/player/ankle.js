// The ankle pouch: one knife, one digging tool and one fire starter, each in several makes with a look and a use of its own.
export const SORTS = {
  knife: {
    name: 'Knife', makes: {
      iron: { name: 'Camp Knife', text: 'Plain iron, a little nicked, and it has never let you down.', does: {} },
      shell: { name: 'Shell Knife', text: 'Mother of pearl from a Boulder Crab. It slides under a scale without a sound.', plus: ['A slip is heard only half as far', 'Prising and cutting plants take a little less time'], does: { pry: 0.82, hush: 0.45, cut: 0.85 }, needs: { kradong: 1, thao: 2 }, price: 160 },
      scale: { name: 'Scale Knife', text: 'Ground from a drake scale, and there is nothing it does not cut.', plus: ['Prising takes little more than half the time', 'Plants are cut a third faster'], does: { pry: 0.58, hush: 0.85, cut: 0.66 }, needs: { klet: 2, thao: 2 }, price: 260 },
    },
  },
  digger: {
    name: 'Spade or axe', makes: {
      spade: { name: 'Folding Spade', text: 'Folds up small and digs a pit for a drake, if you give it time.', does: {} },
      axe: { name: 'Camp Axe', text: 'An axe on one side and a hoe on the other. Loud, but bamboo and firewood are no trouble.', plus: ['Frames and covers of pits are done in half the time', 'Your fires burn twice as long'], minus: ['Digging is heard further'], does: { frame: 0.52, loud: 1.3, wood: 2 }, needs: { thao: 4, yai: 1 }, price: 180 },
      shell: { name: 'Shell Spade', text: 'A whole plate of Boulder Crab on a stick. Earth slides off it like water.', plus: ['Digging takes a third less time', 'It is heard only half as far'], does: { dig: 0.64, loud: 0.5 }, needs: { kradong: 2, thao: 3 }, price: 240 },
    },
  },
  fire: {
    name: 'Fire starter', makes: {
      steel: { name: 'Fire Steel', text: 'Three good strokes and the tinder glows, as long as it is dry.', does: { strokes: 3, stroke: 1.1 } },
      glass: { name: 'Burning Glass', text: 'A lens of polished shell. Hold it still and let the sun do the work.', plus: ['One try, without a sound'], minus: ['Only in the sun'], does: { strokes: 1, stroke: 2, sun: true }, needs: { muk: 1, yai: 1 }, price: 120 },
      drake: { name: 'Drake Flint', text: 'The horn of a drake scale on steel: one stroke and a shower of green sparks.', plus: ['One stroke is enough', 'Lights in the rain too'], does: { strokes: 1, stroke: 0.9, rain: true }, needs: { klet: 1, hinghoi: 2 }, price: 220 },
    },
  },
};
export const KINDS = Object.keys(SORTS), FIRST = { knife: 'iron', digger: 'spade', fire: 'steel' };
const PLAIN = { pry: 1, hush: 1, cut: 1, dig: 1, frame: 1, loud: 1, wood: 1, strokes: 3, stroke: 1.1, sun: false, rain: false };

/** What has been made and what is in the pouch. Keeps clean whatever a save holds. */
export class Ankle {
  constructor(s = {}) { s = s && typeof s === 'object' ? s : {}; for (const k of KINDS) { const all = SORTS[k].makes, own = new Set((Array.isArray(s.own?.[k]) ? s.own[k] : []).filter((m) => Object.hasOwn(all, m))).add(FIRST[k]); (this.own ||= {})[k] = own; this[k] = own.has(s[k]) ? s[k] : FIRST[k]; } }
  data() { return { own: Object.fromEntries(KINDS.map((k) => [k, [...this.own[k]]])), ...Object.fromEntries(KINDS.map((k) => [k, this[k]])) }; }
  make(kind, id = this[kind]) { return SORTS[kind].makes[id]; }
  has(kind, id) { return this.own[kind].has(id); }
  add(kind, id) { this.own[kind].add(id); }
  get does() { return Object.assign({}, PLAIN, ...KINDS.map((k) => this.make(k).does)); }
  /** The nine places of the kit screen: a column for each kind. */
  at(i) { const kind = KINDS[i % 3], id = Object.keys(SORTS[kind].makes)[Math.floor(i / 3)]; return { kind, id, ...SORTS[kind].makes[id] }; }
}
