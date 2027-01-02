// What can be cooked over a fire, and how it is eaten. Recipes have the same form as those of the bench, see recipes.js.
import { ITEM } from '../world/items.js';
import { piece } from '../player/basket.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cooler, morsel, mussel, mussels, riceBall, skewer, soup, sticky } from './plate.js';

const BASIC = { cook: true, max: Infinity };
export const DISHES = [
  {
    ...BASIC, id: 'onigiri', name: 'Rice Ball', desc: 'Rice pressed round chopped herbs, with a strip of leaf to hold it by. Made for eating while you walk.',
    needs: [{ item: 'khao', n: 2, label: 'Wild Rice' }, { kind: 'Herb', n: 1, label: 'Herb' }], yields: [1, 2, 3], keeps: 'Herb', words: { 1: 'Let it flow', 4: 'Keep stirring', 7: 'Firmly' }, made: ['rice ball', 'rice balls'],
    steps: [
      { act: 'pour', name: 'Pour', call: 'Pour the rice in', keys: ['up', 'up'] },
      { act: 'stir', name: 'Stir', call: 'Stir it, round and round', keys: ['left', 'down', 'right', 'up'] },
      { act: 'press', name: 'Shape', call: 'Press it into shape', keys: ['left', 'right', 'down'] },
      { act: 'tie', name: 'Wrap', call: 'Wrap it when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    ...BASIC, id: 'satay', name: 'Mushroom Skewer', desc: 'Whole caps and leaves over the coals until the edges are crisp. One hand is enough to eat it.',
    needs: [{ kind: 'Mushroom', n: 3, label: 'Mushrooms' }, { kind: 'Herb', n: 1, label: 'Herb' }], yields: [1, 2, 3], keeps: 'Mushroom', words: { 2: 'One more', 4: 'Hear it hiss', 5: 'And back' }, made: ['skewer', 'skewers'],
    steps: [
      { act: 'thread', name: 'Thread', call: 'Push them onto the stick', keys: ['right', 'right', 'right'] },
      { act: 'grill', name: 'Turn', call: 'Turn it over the coals', keys: ['up', 'down', 'up'] },
      { act: 'tie', name: 'Take off', call: 'Off the fire when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    ...BASIC, id: 'niao', name: 'Berry Sticky Rice', desc: 'Warm rice that has soaked up the juice of berries, in a folded leaf. Sweet enough to make you run.',
    needs: [{ item: 'khao', n: 2, label: 'Wild Rice' }, { kind: 'Berry', n: 2, label: 'Berries' }], yields: [1, 2, 2], keeps: 'Berry', words: { 1: 'Let it flow', 4: 'Keep stirring', 7: 'And the rest' }, made: ['helping', 'helpings'],
    steps: [
      { act: 'pour', name: 'Pour', call: 'Pour the rice in', keys: ['up', 'up'] },
      { act: 'stir', name: 'Stir', call: 'Stir it, round and round', keys: ['right', 'down', 'left', 'up'] },
      { act: 'drop', name: 'Berries', call: 'Scatter the berries', keys: ['left', 'right'] },
      { act: 'tie', name: 'Fold', call: 'Fold the leaf when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    ...BASIC, id: 'tomyam', name: 'Hot Mushroom Soup', desc: 'Tom Yam over a wood fire: lemongrass, basil and whatever mushrooms the woods gave. Sit down for this one.',
    needs: [{ kind: 'Mushroom', n: 2, label: 'Mushrooms' }, { item: 'takhrai', n: 1, label: 'Lemongrass' }, { item: 'kaphrao', n: 1, label: 'Holy Basil' }], yields: [1, 1, 2], keeps: 'Mushroom', words: { 1: 'Again', 4: 'All of it', 6: 'Smell that', 8: 'Nearly' }, made: ['bowl of soup', 'bowls of soup'],
    steps: [
      { act: 'chop', name: 'Chop', call: 'Chop it small', keys: ['down', 'down', 'down'] },
      { act: 'pour', name: 'Tip in', call: 'Into the pot', keys: ['up', 'up'] },
      { act: 'stir', name: 'Stir', call: 'Stir it, round and round', keys: ['left', 'down', 'right', 'up'] },
      { act: 'tie', name: 'Ladle', call: 'Ladle it out when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    ...BASIC, id: 'yang', name: 'Grilled Mussels', desc: 'Moon mussels on the grate with lemongrass. They open when they are done, and not a moment before.',
    needs: [{ item: 'hoi', n: 3, label: 'Moon Mussels' }, { item: 'takhrai', n: 1, label: 'Lemongrass' }], yields: [1, 2, 2], keeps: 'Shell', words: { 2: 'One more', 4: 'Hotter', 6: 'They open!' }, made: ['leaf of mussels', 'leaves of mussels'],
    steps: [
      { act: 'lay', name: 'Lay', call: 'Lay them on the grate', keys: ['left', 'up', 'right'] },
      { act: 'fan', name: 'Fan', call: 'Fan the coals', keys: ['left', 'right', 'left', 'right'] },
      { act: 'tie', name: 'Take off', call: 'Off the fire when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    ...BASIC, id: 'cooler', name: 'Coconut Cooler', desc: 'A young coconut with its top cut off, berries and a flower in the cold water. Needs no fire, only a steady hand.',
    needs: [{ item: 'maphrao', n: 1, label: 'Young Coconut' }, { kind: 'Berry', n: 1, label: 'Berry' }], yields: [1, 1, 2], keeps: 'Berry', words: { 1: 'Strike!', 3: 'And a flower', 5: 'Round again' }, made: ['cooler', 'coolers'],
    steps: [
      { act: 'split', name: 'Open', call: 'Raise the blade', keys: ['up', 'down'] },
      { act: 'drop', name: 'Fill', call: 'Drop the berries in', keys: ['left', 'right'] },
      { act: 'swirl', name: 'Swirl', call: 'Swirl it with the straw', keys: ['left', 'right'] },
      { act: 'tie', name: 'Finish', call: 'Lift the straw when the ring closes', keys: ['confirm'] },
    ],
  },
];

/** How a dish is eaten: see Eating.start. walk: both legs stay free. boon: what it does afterwards, for sec seconds. sound: what a mouthful sounds like. */
const keep = (f) => { const m = []; return (i) => (m[i] ??= f(i)); };
export const SERVE = {
  onigiri: { act: 'bite', n: 3, cyc: 1.15, geo: keep((i) => (i < 3 ? riceBall(i) : null)), scale: 1.55, boon: 'legs', sec: 300, sound: 'munch' },
  satay: { act: 'skewer', n: 5, cyc: 0.85, geo: keep((i) => skewer(5 - i)), scale: 1.35, boon: 'grip', sec: 300, sound: 'munch' },
  niao: { act: 'scoop', n: 3, cyc: 1.15, geo: keep((i) => sticky(i)), scale: 1.5, bit: keep(() => morsel()), boon: 'swift', sec: 300, sound: 'munch' },
  tomyam: { act: 'bowl', n: 4, cyc: 1.1, geo: keep(() => soup()), squat: true, boon: 'sated', sec: 480, sound: 'slurp' },
  yang: { act: 'shell', n: 3, cyc: 1.15, geo: keep((i) => mussels(i)), scale: 1.4, bit: keep((i) => mussel(0.9, !i)), squat: true, boon: 'breath', sec: 360, sound: 'slurp' },
  cooler: { act: 'straw', n: 3, cyc: 1.25, geo: keep(() => cooler()), scale: 1.45, boon: 'fresh', sec: 360, sound: 'gulp' },
};
const RAW = {};
/** Something eaten as it was picked: one or two bites from the hand, a coconut is drunk from. */
export const nibble = (id) => { const g = (RAW[id] ||= mergeGeometries(piece(id))), nut = id === 'maphrao', n = nut ? 2 : ITEM[id].food > 20 ? 2 : 1; return { act: nut ? 'drink' : 'bite', n, cyc: nut ? 1.1 : 0.85, geo: (i) => (i < n || nut ? g : null), low: 0.03, scale: nut ? 1.15 : 0.85, sound: nut ? 'gulp' : 'munch' }; };
