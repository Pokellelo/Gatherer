// Outfits: a palette and a list of pieces each.
import { M } from './skin.js';
import { buildFace, buildHair } from './head.js';
import { buildBasket, buildLegPouch, buildAnklePouch, buildAnkleTools, buildVials } from './gear.js';
import * as W from './clothes.js';
import * as X from './specials.js';
import { DYES, TONES, USUAL, headOf } from './looks.js';

/** Colours shared by all outfits; an outfit replaces what it needs. */
export const BASE = {
  skin: '#d19468', steel: '#b3b8bb', steelD: '#6a7178', brass: '#c99a4a', gold: '#d8a73c', goldD: '#a87722', leather: '#7a4726', leatherD: '#3f2617', strap: '#5f3820',
  main: '#1f8c9c', mainD: '#125f6e', hem: '#0f5060', under: '#3c4452', glove: '#2f343e', legs: '#66717f', boot: '#2c2a30', plate: '#2f4258', flap: '#8c6a45', bracer: '#b05f26', linen: '#efe6d2', scarf: '#17697a', sash: '#b5261c', sashD: '#7d1612', fur: '#b9a27e', furL: '#f0e5cc',
};

export const OUTFITS = {
  trail: {
    colors: {}, cut: 'swept',
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C); W.placket(s, C); W.skirt(s, C, { from: -0.86, to: 1.16, pleats: 9 }); W.skirt(s, C, { from: 1.72, to: 5.05, pleats: 15 }); W.sash(s, C); W.belt(s, C); W.belt(s, C, { y: 0.968, w: 0.0135, o: 0.024, tilt: -0.045, col: C.strap }); W.crest(s, C); W.sashTails(s, C);
      W.neckcloth(s, C); W.collar(s, C); W.furCollar(s, C); W.neckGoggles(s, C);
      for (const sd of [1, -1]) { W.arm(s, sd, C.under, M.cloth); W.sleeve(s, C, sd, { from: 1.25 }); W.puff(s, C, sd); W.armStrap(s, C, sd, 1.212, 0.0475); W.bracer(s, C, sd); W.hand(s, C, sd, 'full'); W.trousers(s, C, sd, { loose: 0.35 }); W.knee(s, C, sd); W.boot(s, C, sd); }
      W.pauldron(s, C, 1); W.thighStrap(s, C, 1);
    },
  },
  // Woods: hood, a cape of leaves and nothing that clinks.
  moss: {
    colors: { main: '#565a36', mainD: '#373c22', hem: '#2a2e1a', under: '#57452f', glove: '#4a3522', legs: '#5c4c36', boot: '#4f3a26', linen: '#cfc39a', sash: '#6b4023', sashD: '#4a2b16', gold: '#b99a52', goldD: '#8a6f34', leather: '#6b452a', strap: '#4f3220', bracer: '#6b452a', trim: '#c9bd84', wood: '#8a6238', wrap: '#8d8257', wrapD: '#5d5636', leaves: ['#5c6f38', '#73823f', '#485a2e', '#85894a', '#525f33', '#7d6a38', '#667a3c'] },
    cut: 'tucked', lift: 0.013,
    dress(s, C) {
      const rag = (u) => 0.05 * (0.5 + 0.5 * Math.sin(u * 37)) * (0.55 + 0.45 * Math.sin(u * 91 + 2));
      W.base(s, C.legs); W.bodice(s, C, { top: 1.44, seams: [1.2] }); W.skirt(s, C, { from: -0.95, to: 1.0, pleats: 8, low: 0.73, trim: null, cut: rag }); W.skirt(s, C, { from: 1.25, to: 5.03, pleats: 15, low: 0.73, trim: null, cut: rag }); W.sash(s, C, { edge: null }); W.belt(s, C); W.belt(s, C, { y: 0.968, w: 0.0115, o: 0.024, tilt: -0.045, col: C.strap }); W.crest(s, C);
      for (const sd of [1, -1]) { X.tails(s, C, sd, { trim: null, low: 0.46, rag: 0.13, front: 1.5, col: C.mainD, dark: C.hem }); W.arm(s, sd, C.under, M.cloth); W.sleeve(s, C, sd, { from: 1.5 }); W.armStrap(s, C, sd, 1.19, 0.0525); W.bracer(s, C, sd, { edge: C.trim }); W.hand(s, C, sd, 'half'); W.trousers(s, C, sd, { loose: 0.55, low: 0.36 }); W.knee(s, C, sd, { col: C.leather, mat: M.leather, trim: C.leatherD, flaps: null }); W.boot(s, C, sd, { high: 0.2, cap: null, plate: null, cuff: false }); X.wraps(s, C, sd); }
      X.leafCape(s, C); X.hood(s, C); W.thighStrap(s, C, 1);
    },
  },
  // Water: bare arms, goggles and a gourd to rest on.
  diver: {
    colors: { main: '#24405f', mainD: '#162a40', hem: '#ee7a55', legs: '#24405f', linen: '#f2e8d2', sash: '#c23b2c', sashD: '#8a2519', gold: '#e2b45a', strap: '#4a3324', wood: '#7a4a28', woodL: '#b8814a', lens: '#7fe3ee', gourd: '#d99a3c', wrap: '#2f5274', wrapD: '#1b334c', boot: '#1f3852', tie: '#ee7a55' },
    cut: 'swept',
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C, { seams: [Math.PI - 0.5] }); X.stripes(s, C); W.collar(s, C, { col: C.main, high: 1.476, r: 0.06, open: 0.02, trim: C.hem, spread: 0.03 }); X.necklace(s, C);
      W.skirt(s, C, { from: -2.1, to: 2.25, pleats: 13, low: 0.78, top: 0.99, col: C.sash, dark: C.sashD, hem: null, trim: null, mat: M.plaid, cut: (u) => 0.1 * Math.abs(u - 0.62) }); W.skirt(s, C, { from: 1.9, to: 4.5, pleats: 9, low: 0.8, col: C.sash, dark: C.sashD, hem: null, trim: null, mat: M.plaid, o: -0.004 }); W.sash(s, C, { low: 0.972, top: 1.022, edge: null }); W.belt(s, C, { y: 1.03, w: 0.013, o: 0.0235 }); W.sashTails(s, C); X.gourd(s, C); X.mask(s, C);
      for (const sd of [1, -1]) { W.arm(s, sd, C.skin, M.skin); X.armhole(s, C, sd); W.armStrap(s, C, sd, 1.222, 0.0485); X.bangles(s, C, sd, [[0.945, 0.0325, 0.0042, C.hem], [0.932, 0.0322, 0.003, C.linen]]); W.hand(s, C, sd, sd < 0 ? 'half' : null); W.trousers(s, C, sd, { loose: 0.06, low: 0.57 }); W.bareLeg(s, C, sd, 0.64); W.boot(s, C, sd, { high: 0.16, cap: null, plate: null, strap: null, cuff: false, sole: '#d9694a' }); X.wraps(s, C, sd, { y1: 0.37, n: 8 }); }
      X.shinKnife(s, C, -1); W.thighStrap(s, C, 1, 0.64, { r: 0.0775 });
    },
  },
  // Open country: a cream coat with yellow edges, rolled sleeves and light shoes.
  wind: {
    colors: { main: '#dfd2b6', mainD: '#b9a47c', hem: '#dea22c', vest: '#333b4b', under: '#dfd2b6', legs: '#3b5a80', linen: '#fbf6ea', sash: '#dea22c', sashD: '#a86f16', boot: '#9a6138', leather: '#7d4a28', strap: '#6b4226', bangle: '#cf3a2b', wrap: '#e9dcc0', wrapD: '#bfa97e', tie: '#eeb02e', glove: '#8a5430' },
    cut: 'swept',
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C, { col: C.vest, line: '#20262f', o: 0.0095, seams: [0.3] }); X.buttons(s, C); W.skirt(s, C, { from: -1.2, to: 1.2, pleats: 7, low: 0.79, depth: 0.004, col: C.vest, dark: '#20262f', hem: '#262d3a', trim: C.gold, o: -0.006, cut: (u) => 0.055 * Math.abs(u - 0.5) * 2 }); W.collar(s, C, { col: C.linen, high: 1.478, r: 0.058, open: 0.5 }); X.coat(s, C); W.collar(s, C, { col: C.main, high: 1.524, r: 0.079, open: 1.25, trim: C.hem, spread: 0.034 }); W.sash(s, C, { low: 1.0, top: 1.078, edge: null }); W.belt(s, C, { y: 1.032, w: 0.0135 }); W.crest(s, C, { y: 1.033 }); W.sashTails(s, C, { col: C.bangle });
      for (const sd of [1, -1]) { X.tails(s, C, sd, { low: 0.45 }); W.arm(s, sd, C.skin, M.skin, 1.2); W.sleeve(s, C, sd, { from: 1.5, end: 1.075, cuff: C.hem, fat: 1.06 }); X.bangles(s, C, sd, [[0.962, 0.0365, 0.0046, C.bangle], [0.944, 0.0358, 0.0046, C.bangle], [0.927, 0.0345, 0.0036, C.gold, M.brass]]); W.hand(s, C, sd, 'half'); W.trousers(s, C, sd, { loose: 0.85, low: 0.15 }); W.boot(s, C, sd, { high: 0.19, cap: null, plate: null }); }
      W.thighStrap(s, C, 1);
    },
  },
};

/** Everyday clothes, picked with the looks (looks.js). They take the place of `trail`, and a dye colours them. */
export const EVERYDAY = {
  tunic: OUTFITS.trail,
  // Rice fields: short sleeves, wide trousers and a checked cloth for a belt.
  shirt: {
    colors: { legs: '#3b4150', linen: '#efe6d2', boot: '#7a5233', gold: '#cdb68a', goldD: '#8f7a50', trim: '#efe6d2' },
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C, { seams: [1.25] }); X.buttons(s, { ...C, gold: C.linen }, { x: 0.05 }); W.skirt(s, C, { from: 0.06, to: Math.PI * 2 - 0.06, low: 0.845, pleats: 11, depth: 0.0035, trim: null }); W.collar(s, C, { col: C.main, high: 1.478, r: 0.061, open: 0.34, trim: C.linen });
      W.skirt(s, C, { from: -2.3, to: 2.3, top: 1.04, low: 0.93, pleats: 15, depth: 0.003, col: C.sash, dark: C.sashD, hem: null, trim: null, mat: M.plaid, o: 0.007 }); W.sash(s, C, { low: 0.995, top: 1.06, edge: null }); W.sashTails(s, C);
      for (const sd of [1, -1]) { W.arm(s, sd, C.skin, M.skin, 1.3); W.shortSleeve(s, C, sd, { cuff: C.linen }); W.hand(s, C, sd, null); X.bangles(s, C, sd, sd > 0 ? [[0.93, 0.034, 0.0034, C.sash]] : []); W.bareLeg(s, C, sd); W.trousers(s, C, sd, { loose: 1.1, low: 0.27 }); W.boot(s, C, sd, { high: 0.16, cap: null, plate: null, cuff: false }); }
      W.thighStrap(s, C, 1, 0.655, { r: 0.0945 });
    },
  },
  // Town: linen sleeves rolled to the elbow under a vest.
  vest: {
    colors: { legs: '#57493b', linen: '#efe6d2', under: '#efe6d2', boot: '#4a2f1f', gold: '#d8a73c' },
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C, { o: 0.0095, seams: [0.3, 1.2] }); X.buttons(s, C); W.skirt(s, C, { from: -2.6, to: 2.6, pleats: 9, low: 0.87, depth: 0.003, trim: C.gold, cut: (u) => 0.05 * Math.abs(u - 0.5) * 2 }); W.collar(s, C, { col: C.linen, high: 1.49, r: 0.061, open: 0.42 }); W.neckcloth(s, C, { fat: 0.8 }); W.belt(s, C); W.crest(s, C);
      for (const sd of [1, -1]) { W.arm(s, sd, C.skin, M.skin, 1.2); W.sleeve(s, C, sd, { col: C.linen, from: 1.5, end: 1.085, cuff: C.linen, fat: 1.08 }); W.armStrap(s, C, sd, 1.235, 0.056); W.hand(s, C, sd, null); W.trousers(s, C, sd, { loose: 0.45 }); W.boot(s, C, sd, { cap: null, plate: null }); }
      W.thighStrap(s, C, 1);
    },
  },
  // Waterside: bare arms, a checked cloth round the hips and cloth strips round the shins.
  sarong: {
    colors: { legs: '#4a4238', linen: '#f2e8d2', boot: '#8a5a38', wrap: '#dccfae', wrapD: '#a8976f', gold: '#e2b45a' },
    dress(s, C) {
      W.base(s, C.legs); W.bodice(s, C, { seams: [Math.PI - 0.5] }); W.placket(s, C); W.collar(s, C, { col: C.main, high: 1.474, r: 0.06, open: 0.3, trim: C.linen }); X.necklace(s, { ...C, hem: C.sash });
      W.skirt(s, C, { from: -2.1, to: 2.25, pleats: 13, low: 0.68, top: 0.99, col: C.sash, dark: C.sashD, hem: null, trim: null, mat: M.plaid, cut: (u) => 0.1 * Math.abs(u - 0.62) }); W.skirt(s, C, { from: 1.9, to: 4.5, pleats: 9, low: 0.7, col: C.sash, dark: C.sashD, hem: null, trim: null, mat: M.plaid, o: -0.004 }); W.sash(s, C, { low: 0.972, top: 1.03, edge: null }); W.belt(s, C, { y: 1.035, w: 0.0125, o: 0.0235 }); W.sashTails(s, C);
      for (const sd of [1, -1]) { W.arm(s, sd, C.skin, M.skin); X.armhole(s, C, sd, C.linen); X.bangles(s, C, sd, [[0.945, 0.0325, 0.0042, C.sash], [0.932, 0.0322, 0.003, C.linen]]); W.hand(s, C, sd, null); W.trousers(s, C, sd, { loose: 0.06, low: 0.57 }); W.bareLeg(s, C, sd, 0.64); W.boot(s, C, sd, { high: 0.16, cap: null, plate: null, strap: null, cuff: false }); X.wraps(s, C, sd, { y1: 0.37, n: 8 }); }
      W.thighStrap(s, C, 1, 0.64, { r: 0.0775 });
    },
  },
};

/** who: the looks of whoever wears it. */
const look = (id, who = USUAL) => { const own = id !== 'trail' && OUTFITS[id], o = own || EVERYDAY[who.wear], C = { ...BASE, ...o.colors, ...(own ? {} : DYES[who.dye].colors), skin: TONES[who.tone].skin }; return { o, C, kit: { C, M, lift: o.lift || 0 } }; };
/** The hunter in three parts, each with a key that says what it depends on: whoever changes one thing need not build the rest again. */
export function partsOf(id, who = USUAL) {
  const { o, C } = look(id, who), hood = o.cut === 'tucked', h = { ...headOf(who, hood), tie: C.tie }, body = id !== 'trail' && OUTFITS[id] ? id : `${who.wear},${who.dye}`;
  return [[`face,${who.tone},${who.face},${who.eyes},${who.shade}`, (s) => buildFace(s, h)], [`hair,${who.hair},${who.shade},${hood},${C.tie}`, (s) => buildHair(s, h)], [`body,${body},${who.tone}`, (s) => dress(s, id, who)]];
}
/** Clothes, basket and ankle pouch. */
function dress(s, id, who) {
  const { o, C, kit } = look(id, who); o.dress(s, C); buildBasket(s, kit, W.trunk, W.spineAt); buildAnklePouch(s, kit);
}
/** The leg pouch and its bottles, which are separate so that they can be changed and left at home. */
export const legPouch = (s, id, who) => buildLegPouch(s, look(id, who).kit);
export const ankleTools = (s, id, what, who) => buildAnkleTools(s, look(id, who).kit, what);
export const vials = (s, id, small, long, who) => buildVials(s, look(id, who).kit, small, long);
