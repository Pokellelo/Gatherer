// What a find is good for, gathered from everything that asks for one. The pouch lists it.
import { RECIPES } from './recipes.js';
import { DISHES } from './dishes.js';
import { BREWS } from '../player/flasks.js';
import { SORTS } from '../player/ankle.js';
import { BAGS, FITS } from '../player/wardrobe.js';
import { SEEDS } from '../town/garden.js';

/** What a campfire in the wild can be laid with. */
export const TINDER = ['takhrai', 'kaphrao', 'thao'];
/** Finds that can be used as they are, which means eaten. Everything else is only there to make something of. */
export const usable = (it) => it.food > 0;

const asks = (r, it) => r.needs.some((n) => (n.item ? n.item === it.id : n.kind === it.kind)), named = (l) => l.map((r) => r.name);
/** How each thing from the bench is used: what it is, and how to go about it. */
export const HANDLING = { bait: ['Bait', 'Thrown'], doze: ['Bait', 'Thrown'], smoke: ['Tool', 'Thrown'], clap: ['Tool', 'Thrown'], web: ['Trap', 'Hung from a tree'], trap: ['Trap', 'Dug into open ground'] };
/** Rows of [where, names]. Bottles take any mushroom, and the mushroom decides what is in them. */
export function usesOf(it) {
  const made = (all) => named(Object.values(all).filter((o) => o.needs && it.id in o.needs)), brew = BREWS[it.id], bottles = RECIPES.filter((r) => r.pick);
  return [
    ['Bench', named(RECIPES.filter((r) => !r.pick && asks(r, it)))],
    ['Bottles', brew ? [brew.small.name, brew.long.name] : named(bottles.filter((r) => asks(r, it)))],
    ['Cooking', named(DISHES.filter((r) => asks(r, it)))],
    ['Wardrobe', [...made(FITS), ...made(BAGS)]],
    ['Ankle tools', Object.values(SORTS).flatMap((s) => made(s.makes))],
    ['Outdoors', [...(TINDER.includes(it.id) ? ['Campfire'] : []), ...(SEEDS.includes(it) ? ['Planting at home'] : [])]],
  ].filter(([, l]) => l.length);
}
