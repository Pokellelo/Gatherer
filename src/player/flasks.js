// The leg pouch: four loops for small bottles, which work at once, and three sleeves for long ones, which last.
// What a bottle does, and its colour, comes from the mushroom in it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint } from '../world/gatherables.js';

/** now: what a small bottle does at once. boon and sec: what stays for a while, see boons.js. */
export const BREWS = {
  khon: { color: '#b98656', small: { name: 'Hearty Drops', text: 'As filling as a good meal, in one gulp.', now: 'food' }, long: { name: 'Stone Skin Brew', text: 'Blows and falls hurt less than half as much.', boon: 'stone', sec: 300 } },
  rangok: { color: '#ffb81c', small: { name: 'Golden Drops', text: 'All your stamina back, at once.', now: 'vigor' }, long: { name: 'Golden Brew', text: 'Dashing and climbing hardly tire you.', boon: 'tireless', sec: 180 } },
  lin: { color: '#d2281c', small: { name: 'Red Drops', text: 'Closes most wounds on the spot.', now: 'heal' }, long: { name: 'Red Brew', text: 'Wounds close by themselves, even in the middle of trouble.', boon: 'mend', sec: 240 } },
  dao: { color: '#3fd6ff', small: { name: 'Starlight Drops', text: 'For a few breaths you are hardly there: no smell, and eyes slide off you. Enough to slip away.', boon: 'ghost', sec: 25 }, long: { name: 'Starlight Brew', text: 'Harder to see, to hear and to smell. For a long visit to a nest.', boon: 'veil', sec: 240 } },
};
export const FUNGI = Object.keys(BREWS), LOOPS = { small: 4, long: 3 }, SHELF = 9; // SHELF: how many of each fit on the shelf at home
/** Every kind of bottle as it is called among the tools: small-lin, long-dao ... */
export const FLASKS = Object.keys(LOOPS).flatMap((s) => FUNGI.map((f) => `${s}-${f}`));
export const flask = (k) => { const [size, id] = String(k).split('-'); return LOOPS[size] && BREWS[id] ? { size, id, ...BREWS[id][size], color: BREWS[id].color } : null; };

export class Belt {
  /** save: what data() returned earlier. The first time there is a little something in it. */
  constructor(save) {
    const s = save && typeof save === 'object' ? save : { small: ['rangok', 'rangok', 'lin'], long: ['rangok'] }; this.shelf = {}; for (const k of FLASKS) { const n = Math.floor(+s.shelf?.[k]); if (n > 0) this.shelf[k] = Math.min(SHELF, n); }
    for (const k in LOOPS) this[k] = Array.from({ length: LOOPS[k] }, (_, i) => (Array.isArray(s[k]) && Object.hasOwn(BREWS, s[k][i] ?? '') ? s[k][i] : null));
  }
  data() { return { small: this.small, long: this.long, shelf: this.shelf }; }
  /** Bottles of one size, or of one kind of it. */
  count(size, id) { return this[size].filter((x) => (id ? x === id : x)).length; }
  free(size) { return this[size].indexOf(null); }
  put(size, id) { const i = this.free(size); if (i >= 0) this[size][i] = id; return i; }
  /** Takes the last one of a kind out. */
  use(size, id) { const i = this[size].lastIndexOf(id); if (i >= 0) this[size][i] = null; return i; }
  /** For the tool button: each kind once, with how many there are. */
  get bar() { return FLASKS.map((k) => ({ k, ...flask(k) })).map((b) => ({ ...b, n: this.count(b.size, b.id) })).filter((b) => b.n); }
}

const SHAPE = { small: [0.0165, 0.07], long: [0.0125, 0.142] };
const join = (l) => mergeGeometries(l.map((g) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
/** A bottle in the hand, life-size, its foot at the origin. id: the mushroom, or null for an empty one. part: only the glass, only the cork. level: how full. */
export function bottle(size, id, { cork = true, glass = true, level = 1 } = {}) {
  const [r, h] = SHAPE[size], P = [], lathe = (pts, c) => P.push(tint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * r, y * h)), 36), c)), small = size === 'small', c = id && BREWS[id].color, full = lerp(0.1, small ? 0.66 : 0.8, level);
  const body = small ? [[0, 0], [0.8, 0], [1, 0.1], [1, 0.52], [0.86, 0.64], [0.44, 0.74], [0.4, 0.86], [0.52, 0.88], [0.52, 0.94], [0.34, 0.94]] : [[0, 0], [0.5, 0], [0.9, 0.035], [1, 0.1], [1, 0.84], [0.72, 0.9], [0.66, 0.95], [0.84, 0.96], [0.84, 0.985], [0.56, 0.985]];
  const fine = body.flatMap(([x, y], i) => { const q = body[i + 1]; if (!q || q[1] - y < 0.06) return [[x, y]]; const at = [y, ...(c ? [full - 0.004, full + 0.004] : []), (y + q[1]) / 2, y + (q[1] - y) * 0.2].filter((v) => v >= y && v < q[1]).sort((a, b) => a - b); return at.map((v) => [x + ((q[0] - x) * (v - y)) / (q[1] - y), v]); }); // rings where the liquid ends, so that it ends sharply
  if (glass) lathe(fine, (x, y, z) => { const a = Math.atan2(x, z), t = y / h, shine = Math.max(0, Math.cos(a - 0.75)) ** 90 * (t > 0.06 && t < 0.9 ? 0.8 : 0.2) + 0.18 * Math.max(0, Math.cos(a + 1.1)) ** 40; return mix(c && t < full ? mix(c, '#2a0d04', 0.22 * (1 - t) + 0.12 * Math.sin(a * 2 + 1)) : c ? mix(c, '#e9f4ee', 0.72) : '#b7cfc8', '#ffffff', shine); });
  if (glass) P.push(tint(new THREE.TorusGeometry(r * (small ? 0.5 : 0.78), r * 0.1, 6, 18).rotateX(Math.PI / 2).translate(0, h * (small ? 0.8 : 0.915), 0), () => '#6b3d1c'));
  if (cork) lathe(small ? [[0, 0.86], [0.34, 0.86], [0.42, 1.06], [0.36, 1.1], [0, 1.1]] : [[0, 0.95], [0.54, 0.95], [0.66, 1.045], [0.56, 1.06], [0, 1.06]], (x, y, z) => mix('#9a6a3c', '#d3a066', 0.5 + 0.5 * Math.sin(x * 900 + y * 700) * Math.sin(z * 800)));
  return join(P);
}
const lerp = (a, b, k) => a + (b - a) * k;
