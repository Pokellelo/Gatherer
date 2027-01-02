// Who the hunter is: the name and everything that can be picked for the looks, apart from what the wardrobe is for.
// A look holds ids only, so that a colour can be changed here without touching any save.

/** skin, lips, blush */
export const TONES = {
  porcelain: { name: 'Porcelain', skin: '#f0cdb2', lip: '#c96f66', blush: '#e08f78' }, peach: { name: 'Peach', skin: '#e3b08a', lip: '#c2675a', blush: '#d68263' }, honey: { name: 'Honey', skin: '#d19468', lip: '#b8604c', blush: '#c9714e' }, olive: { name: 'Olive', skin: '#bb8b5c', lip: '#a35a47', blush: '#b36c48' },
  amber: { name: 'Amber', skin: '#a9703f', lip: '#96503c', blush: '#a85a36' }, chestnut: { name: 'Chestnut', skin: '#875233', lip: '#7e4034', blush: '#93492f' }, umber: { name: 'Umber', skin: '#70442c', lip: '#6b342c', blush: '#743a28' }, ebony: { name: 'Ebony', skin: '#5a3827', lip: '#713a34', blush: '#70392a' },
};
/** the hair, its shade, its light and the brows */
export const SHADES = {
  cream: { name: 'Cream', hair: '#e4d6b6', hairD: '#8f7850', hairL: '#faf1d8', brow: '#6f5632' }, gold: { name: 'Gold', hair: '#cf9d4b', hairD: '#7c5320', hairL: '#f0cd83', brow: '#70491f' }, copper: { name: 'Copper', hair: '#b4562a', hairD: '#652812', hairL: '#e08a4d', brow: '#652d16' }, chestnut: { name: 'Chestnut', hair: '#6e4327', hairD: '#381e10', hairL: '#a26b42', brow: '#3b2113' },
  black: { name: 'Black', hair: '#2a2224', hairD: '#100c0e', hairL: '#54484c', brow: '#1a1315' }, silver: { name: 'Silver', hair: '#b4b7bd', hairD: '#646972', hairL: '#e6e9ee', brow: '#555963' }, wine: { name: 'Wine', hair: '#7e2b3d', hairD: '#3d101c', hairL: '#b65468', brow: '#3f1520' }, lagoon: { name: 'Lagoon', hair: '#3f8f93', hairD: '#1b4a52', hairL: '#86cdca', brow: '#20464d' },
};
export const EYES = { jade: { name: 'Jade', iris: '#45b39d' }, sky: { name: 'Sky', iris: '#4f93cf' }, moss: { name: 'Moss', iris: '#7d9c3f' }, amber: { name: 'Amber', iris: '#cf8a2c' }, hazel: { name: 'Hazel', iris: '#8a5a2c' }, umber: { name: 'Umber', iris: '#543120' }, slate: { name: 'Slate', iris: '#7b8794' }, violet: { name: 'Violet', iris: '#8a63b8' } };
/** What head.js can change about a face, see FACE there. */
export const FACES = {
  calm: { name: 'Calm', face: {} },
  merry: { name: 'Merry', face: { smile: 0.0034, mouth: 1.16, open: 1.05, arch: 0.0035, cheek: 1.5, nose: 0.85 } },
  gentle: { name: 'Gentle', face: { jaw: 1.03, chin: 0.6, nose: 0.78, tilt: -0.0015, arch: 0.005, brow: 0.78, smile: 0.0013, mouth: 0.9 } },
  keen: { name: 'Keen', face: { jaw: 0.94, chin: 1.3, nose: 1.12, tilt: 0.0026, open: 0.84, arch: -0.0032, brow: 0.95 } },
  rugged: { name: 'Rugged', face: { jaw: 1.085, chin: 1.9, nose: 1.2, wide: 1.2, open: 0.84, arch: -0.0025, drop: 0.0018, brow: 1.4, lash: 0.55, mouth: 1.12, stubble: 0.85 } },
  freckled: { name: 'Freckled', face: { nose: 0.82, open: 1.03, smile: 0.0022, arch: 0.0025, freckles: true } },
};
/** Each is a cut in head.js. */
export const HAIRS = { swept: { name: 'Half-up tail' }, long: { name: 'Long' }, bob: { name: 'Bob' }, braids: { name: 'Two braids' }, knot: { name: 'Topknot' }, short: { name: 'Side part' }, tousled: { name: 'Tousled' }, curls: { name: 'Curls' }, crop: { name: 'Close crop' } };
/** Everyday clothes, built in outfits.js. They are worn whenever nothing special from the wardrobe is. */
export const WEARS = {
  tunic: { name: 'Trail Tunic', text: 'Hard-wearing, comfortable and at home anywhere. It does nothing badly.' },
  shirt: { name: 'Field Shirt', text: 'A cotton shirt with short sleeves and wide trousers, as worn in the rice fields. It does nothing badly.' },
  vest: { name: 'Vest and Linen', text: 'Rolled linen sleeves under a buttoned vest. It does nothing badly.' },
  sarong: { name: 'Sarong', text: 'Bare arms and a checked cloth round the hips, easy to move in. It does nothing badly.' },
};
export const DYES = {
  lake: { name: 'Lake', dot: '#1f8c9c', colors: {} }, leaf: { name: 'Leaf', dot: '#5f8040', colors: { main: '#5f8040', mainD: '#3a5226', hem: '#2e421f', scarf: '#48652f', sash: '#c0792a', sashD: '#7f4a14' } }, turmeric: { name: 'Turmeric', dot: '#d39a2e', colors: { main: '#cf962d', mainD: '#8f611a', hem: '#74480f', scarf: '#8c4a20', sash: '#7d2c22', sashD: '#4f1812' } },
  clay: { name: 'Clay', dot: '#b4492e', colors: { main: '#ad472d', mainD: '#702817', hem: '#561c10', scarf: '#7b3220', sash: '#2f5d6b', sashD: '#1b3a45' } }, orchid: { name: 'Orchid', dot: '#8b4f8f', colors: { main: '#834a89', mainD: '#522b58', hem: '#3f2046', scarf: '#5f3466', sash: '#d09a3a', sashD: '#8d6118' } },
  night: { name: 'Night', dot: '#323a4f', colors: { main: '#343d54', mainD: '#1f2536', hem: '#171c2a', scarf: '#2a3145' } }, rice: { name: 'Rice', dot: '#dfd3b8', colors: { main: '#dacdb0', mainD: '#a8966f', hem: '#8a7650', scarf: '#b06a3a', sash: '#3e7f86', sashD: '#245057' } },
};

/** The rows of the screen: what each is called, what there is to pick and how it is shown. near: the camera comes up to the face. */
export const PARTS = [
  { id: 'tone', label: 'Skin', all: TONES, dot: (o) => o.skin, near: true }, { id: 'face', label: 'Face', all: FACES, near: true }, { id: 'eyes', label: 'Eyes', all: EYES, dot: (o) => o.iris, near: true },
  { id: 'hair', label: 'Hair', all: HAIRS, near: true }, { id: 'shade', label: 'Hair colour', all: SHADES, dot: (o) => o.hair, near: true }, { id: 'wear', label: 'Clothes', all: WEARS }, { id: 'dye', label: 'Dye', all: DYES, dot: (o) => o.dot },
];
export const USUAL = { name: '', tone: 'honey', face: 'calm', eyes: 'jade', hair: 'swept', shade: 'cream', wear: 'tunic', dye: 'lake' };
export const NAME_MAX = 16;
/** Letters of any script, digits, spaces, apostrophes and hyphens: nothing that could be taken for markup. */
export const cleanName = (t) => [...String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{Nd} '\u2019-]/gu, '').replace(/\s+/g, ' ').trimStart()].slice(0, NAME_MAX).join('');
/** A complete look, whatever a save holds. */
export const cleanLook = (o) => { const q = o && typeof o === 'object' ? o : {}, r = { ...USUAL, name: cleanName(typeof q.name === 'string' ? q.name : '').trim() }; for (const p of PARTS) if (Object.hasOwn(p.all, q[p.id])) r[p.id] = q[p.id]; return r; };
/** Everything new except the name. */
export const anyLook = (o, rnd = Math.random) => { const r = { ...o }; for (const p of PARTS) { const k = Object.keys(p.all); r[p.id] = k[Math.floor(rnd() * k.length)]; } return r; };
/** What buildHead wants to know. hood: only what a hood leaves to be seen. */
export const headOf = (w, hood) => { const t = TONES[w.tone], h = SHADES[w.shade]; return { skin: t.skin, lip: t.lip, blush: t.blush, hair: h.hair, hairD: h.hairD, hairL: h.hairL, brow: h.brow, iris: EYES[w.eyes].iris, face: FACES[w.face].face, style: w.hair, cut: hood ? 'tucked' : w.hair }; };
