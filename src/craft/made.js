// Everything the bench turns out. kind: the recipe, of: the ingredient it remembers.
import { baitGeometry, dozeGeometry } from './bait.js';
import { smokeGeometry } from './smokeball.js';
import { clapGeometry } from './clapper.js';
import { kitGeometry } from './trap.js';
import { snareGeometry } from './snare.js';
import { bottle } from '../player/flasks.js';

const MADE = { bait: baitGeometry, doze: dozeGeometry, smoke: smokeGeometry, clap: clapGeometry, trap: kitGeometry, web: snareGeometry, small: (id) => bottle('small', id), long: (id) => bottle('long', id) };
export const madeGeometry = (kind, of) => MADE[kind](of);
