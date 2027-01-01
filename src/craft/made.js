// Everything the bench turns out. kind: the recipe, of: the ingredient it remembers.
import { baitGeometry, dozeGeometry } from './bait.js';
import { smokeGeometry } from './smokeball.js';
import { clapGeometry } from './clapper.js';
import { kitGeometry } from './trap.js';

const MADE = { bait: baitGeometry, doze: dozeGeometry, smoke: smokeGeometry, clap: clapGeometry, trap: kitGeometry };
export const madeGeometry = (kind, of) => MADE[kind](of);
