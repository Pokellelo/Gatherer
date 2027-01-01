// Heads: a clean, simply shaded face with large eyes, and hair made of flat pointed locks that lie on the skull.
// x and y are measured from the middle of the head unless a function says otherwise.
import * as THREE from 'three';
import { BONES, EYE, M } from './skin.js';
import { clamp, lerp, smooth, spline, rng } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, H = [['head', 1]];
export const HC = V(0, 1.628, 0.012);
const TOP = 0.123, bell = (d, s) => Math.exp(-(d * d) / (s * s));

// The skull as level rings: half width, reach to the front and back, the middle of each ring and how square its front is.
const WIDE = spline([[-TOP, 0.055], [-0.108, 0.0575], [-0.094, 0.0592], [-0.076, 0.0636], [-0.055, 0.0688], [-0.03, 0.0732], [0, 0.0768], [0.03, 0.0802], [0.06, 0.0842], [0.085, 0.0858], [0.105, 0.0826], [TOP, 0.076]]);
const FRONT = spline([[-TOP, 0.068], [-0.108, 0.0752], [-0.094, 0.0819], [-0.076, 0.0919], [-0.055, 0.0959], [-0.03, 0.0925], [0, 0.0912], [0.03, 0.0943], [0.06, 0.0979], [0.085, 0.101], [0.105, 0.1018], [TOP, 0.1]]);
const BACK = spline([[-TOP, 0.034], [-0.108, 0.0554], [-0.094, 0.0716], [-0.076, 0.0827], [-0.055, 0.0827], [-0.03, 0.0892], [0, 0.094], [0.03, 0.099], [0.06, 0.1008], [0.085, 0.0968], [0.105, 0.0941], [TOP, 0.09]]);
const MID = spline([[-TOP, 0.05], [-0.11, 0.04], [-0.09, 0.022], [-0.07, 0.005], [-0.05, -0.004], [-0.02, -0.006], [0, -0.005], [0.03, -0.004], [TOP, -0.004]]);
const SQUARE = spline([[-TOP, 2], [-0.1, 2.1], [-0.06, 2.3], [-0.015, 2.5], [0.03, 2.45], [0.07, 2.2], [TOP, 2]]);
const round = (y) => Math.sqrt(Math.max(0, 1 - (y / TOP) ** 2));

/** What rises from the skull: nose, brow, cheeks, lips and chin. */
function relief(x, y) {
  const a = Math.abs(x), t = y + 0.0535;
  return 0.0118 * bell(a, lerp(0.0068, 0.0046, smooth(0, 0.03, t))) * bell(t, t > 0 ? 0.0175 : 0.0052) + 0.0032 * bell(a, 0.0046) * bell(y + 0.026, 0.016)
    - 0.0046 * bell(a - 0.035, 0.021) * bell(y + 0.013, 0.017) + 0.0022 * bell(a - 0.034, 0.026) * bell(y - 0.017, 0.008) + 0.003 * bell(a - 0.043, 0.02) * bell(y + 0.047, 0.018)
    + 0.0021 * bell(a, 0.019) * bell(y + 0.0835, 0.0105) - 0.002 * bell(a, 0.016) * bell(y + 0.0985, 0.0055) + 0.0026 * bell(a, 0.015) * bell(y + 0.112, 0.008);
}
/** Point of the head at angle a (0 = forwards) and height y; k scales the relief. */
function skull(a, y, k = 1) {
  const r = round(y), sn = Math.sin(a), cs = Math.cos(a), e = cs > 0 ? 2 / SQUARE(y) : 1, x = Math.sign(sn) * Math.abs(sn) ** e * r * WIDE(y);
  return V(x, y, MID(y) + (cs > 0 ? cs ** e * r * FRONT(y) + (k ? k * relief(x, y) * smooth(0, 0.3, cs) : 0) : cs * r * BACK(y)));
}
/** The point of the face in front of (x, y), o metres off the skin, in bind space. */
function onFace(x, y, o = 0) { const w = Math.max(1e-5, round(y) * WIDE(y)), s = Math.min(1, Math.abs(x) / w) ** (SQUARE(y) / 2); return skull(Math.sign(x) * Math.asin(Math.min(1, s)), y).add(HC).add(V(0, 0, o)); }
/** Direction the simplified face looks in there: lighting follows this, so the nose and lips never turn blotchy. */
function plain(a, y) {
  const e = 2e-3, y0 = Math.max(-TOP, y - e), y1 = Math.min(TOP, y + e), q = skull(a, y, 0), n = skull(a + e, y, 0).sub(skull(a - e, y, 0)).cross(skull(a, y1, 0).sub(skull(a, y0, 0)));
  const out = q.clone().sub(V(0, 0, MID(y))); if (n.lengthSq() < 1e-14) return V(0, Math.sign(y), 0); n.normalize(); return n.dot(out) < 0 ? n.negate() : n;
}
/** Turn the normals of a finished sheet towards fn(j, i); k(j, i): how far. */
function relight(s, grid, fn, k) { const n = V(); grid.forEach((row, j) => row.forEach((id, i) => { const t = fn(j, i); n.fromArray(s.n, id * 3); if (n.dot(t) < 0) t.negate(); n.lerp(t, k(j, i)).normalize().toArray(s.n, id * 3); })); }

// outline of the open eye, u from the inner (-1) to the outer corner (+1)
const lidUp = (u) => Math.max(0, 1 - Math.abs(u) ** 2.3) ** 0.58 * (1 + 0.05 * u) * EYE.up, lidLow = (u) => Math.max(0, 1 - Math.abs(u) ** 2.5) ** 0.62 * (1 + 0.06 * u) * EYE.low, slant = (u) => 0.002 * u;

/** look: skin, lip, brow, iris, hair, hairD, hairL colours; cut: the hairstyle; arch: lifts the inner brows; smile; plain: a lighter mesh for bystanders. */
export function buildHead(s, look = {}) {
  const C = { skin: '#d19468', lip: '#b8604c', blush: '#c9714e', brow: '#6f5632', iris: '#45b39d', hair: '#e4d6b6', hairD: '#8f7850', hairL: '#faf1d8', ...look }, lite = !!look.plain;
  const nu = lite ? 64 : 112, nv = lite ? 56 : 100, skin = new THREE.Color(C.skin), lip = new THREE.Color(C.lip), blush = new THREE.Color(C.blush), deep = skin.clone().multiply(new THREE.Color('#dbbab0')), ink = new THREE.Color(C.skin).multiply(new THREE.Color('#90594b')), grid = [], at = [];
  for (let j = 0; j <= nv; j++) {
    const row = [], y = Math.sin((j / nv - 0.5) * Math.PI) * TOP; at.push([]);
    for (let i = 0; i <= nu; i++) { // columns are closer together on the face
      let a = ((i % nu) / nu) * TAU; if (a > Math.PI) a -= TAU; a *= 0.5 + 0.5 * Math.abs(a / Math.PI); const q = skull(a, y), x = Math.abs(q.x), col = skin.clone();
      if (Math.cos(a) > 0) {
        col.lerp(blush, 0.3 * bell(x - 0.046, 0.017) * bell(y + 0.045, 0.012) + 0.22 * bell(x, 0.008) * bell(y + 0.05, 0.007)); col.lerp(lip, 0.42 * bell(x, 0.0125) * (bell(y + 0.0795, 0.0026) + bell(y + 0.0885, 0.0036)));
        col.lerp(deep, 0.75 * bell(x, 0.0062) * bell(y + 0.0612, 0.0028) + 0.35 * bell(x - 0.036, 0.021) * bell(y - 0.0045, 0.0055));
      }
      col.lerp(deep, 0.85 * smooth(-0.106, -0.121, y) + 0.75 * smooth(-0.06, -0.11, y) * smooth(0.03, -0.02, q.z));
      row.push(s.v(q.add(HC), col, M.skin, H)); at[j].push([a, y]);
    }
    grid.push(row);
  }
  s.sheet(grid); relight(s, grid, (j, i) => plain(...at[j][i]), (j, i) => { const [a, y] = at[j][i]; return 0.92 - 0.5 * bell(a, 0.16) * bell(y + 0.05, 0.016); });

  // everything drawn on the face is a strip that follows it: pts [x, y, width]
  const stroke = (pts, o, col, mat = M.ink, n = 16) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y, w]) => V(x, y, w * 10)), false, 'centripetal'), g = [[], [], []];
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n), l = Math.hypot(t.x, t.y) || 1, w = Math.max(0, p.z) / 20; [1, 0, -1].forEach((k, j) => g[j].push(s.v(onFace(p.x - (t.y / l) * w * k, p.y + (t.x / l) * w * k, o + (k ? 0 : 0.0004)), col, mat, H))); }
    s.sheet(g);
  };
  const sm = look.smile ?? 0; stroke([[-0.0168, -0.081 + sm, 0.0003], [-0.0092, -0.0834, 0.0012], [0, -0.0833 - sm * 0.4, 0.0009], [0.0092, -0.0834, 0.0012], [0.0168, -0.081 + sm, 0.0003]], 0.0005, ink);
  stroke([[-0.0045, -0.0592, 0.0002], [0, -0.0606, 0.0014], [0.0045, -0.0592, 0.0002]], 0.0004, ink.clone().lerp(deep, 0.55), M.ink, 8);
  stroke([[-0.0065, -0.0938, 0.0002], [0, -0.0947, 0.0013], [0.0065, -0.0938, 0.0002]], 0.0004, deep, M.skin, 8);

  // eyes: iris, glints and the closing lid are drawn by the shader, in millimetres (kinds 13 and 14); the lashes ride on the lid (17)
  const seed = (look.seed ?? 0) + 1, n = lite ? 14 : 22, lid = skin.clone().lerp(deep, 0.35), lash = new THREE.Color(look.lash || '#2a1713');
  for (const sd of [1, -1]) {
    const P = (u, y, o) => onFace(sd * (EYE.x + u * EYE.w), EYE.y + slant(u) + y, o), us = Array.from({ length: n + 1 }, (_, i) => Math.sin((i / n - 0.5) * Math.PI));
    for (const [kind, o] of [[13, 0.0008], [14, 0.0016]]) s.sheet(Array.from({ length: n + 1 }, (_, j) => us.map((u) => { const a = lidUp(u) * 1.02, b = -lidLow(u) * 1.02, f = j / n, y = lerp(a, b, f); return s.v(P(u, y, o), kind > 13 ? lid : C.iris, kind > 13 ? [seed, f, 14] : [sd * u * EYE.w * 1000, (y + slant(u)) * 1000, 13], H); })));
    // upper lashes: a strong line that swells towards the outer corner and ends in a flick
    const wing = [[1.1, 0.0014, 0.0034], [1.25, 0.0046, 0.0004]], up = [...Array.from({ length: n + 1 }, (_, i) => { const u = lerp(-1, 1, i / n); return [u, lidUp(u), lerp(0.0018, 0.0046, smooth(-1, 0.5, u)) * lerp(1, 0.84, smooth(0.7, 1, u))]; }), ...wing];
    s.sheet([0, 0.55, 1].map((k) => up.map(([u, y, t]) => s.v(P(u, y - 0.0006 + t * k, 0.0034 - 0.0016 * k), lash, [seed, (lidUp(clamp(u, -1, 1)) + lidLow(clamp(u, -1, 1))) * 0.97, 17], H))));
    const edge = (us2, y, w, o, col) => stroke(us2.map((u, i) => [sd * (EYE.x + u * EYE.w), EYE.y + slant(u) + y(u), w[i]]), o, col, M.ink, 12);
    edge([-0.72, -0.3, 0.2, 0.65, 0.95], (u) => lidUp(u) + 0.0075 - 0.0016 * Math.abs(u), [0.0002, 0.0007, 0.0008, 0.0008, 0.0002], 0.0005, ink);
    edge([-0.35, 0.1, 0.5, 0.82, 1.0], (u) => -lidLow(u) - 0.0002, [0.0002, 0.0007, 0.001, 0.0012, 0.0006], 0.0014, lash.clone().lerp(ink, 0.55));
    const b = look.arch ?? 0; stroke([[0.0135, 0.0094 + b, 0.0028], [0.025, 0.0137 + b * 0.9, 0.0052], [0.04, 0.0186 + b * 0.4, 0.0046], [0.052, 0.0178, 0.0026], [0.0605, 0.0126, 0.0003]].map(([x, y, w]) => [sd * x, y, w]), 0.0008, C.brow, M.ink, 18);
    // ear
    s.ball(V(sd * 0.0785, HC.y - 0.012, HC.z - 0.008), { x: 0.0085, y: 0.0265, z: 0.0155 }, skin.clone().lerp(blush, 0.25), M.skin, H, 8); s.ball(V(sd * 0.0835, HC.y - 0.011, HC.z - 0.004), { x: 0.0055, y: 0.017, z: 0.0085 }, deep, M.skin, H, 6);
  }
  // neck, in the shade of the jaw
  const nk = (k) => skin.clone().lerp(deep, k * 0.8);
  s.loft([{ c: [0, 1.43, -0.016], rx: 0.06, rz: 0.055, b: [['chest', 1]], col: nk(0.1) }, { c: [0, 1.468, -0.012], rx: 0.0465, rz: 0.047, b: [['neck', 1]], col: nk(0.35) }, { c: [0, 1.5, -0.008], rx: 0.0435, rz: 0.0455, b: [['neck', 0.8], ['head', 0.2]], col: nk(0.9) }, { c: [0, 1.53, -0.005], rx: 0.043, rz: 0.046, b: [['neck', 0.5], ['head', 0.5]], col: nk(1) }, { c: [0, 1.585, -0.002], rx: 0.046, rz: 0.05, b: H, col: nk(1) }], { col: C.skin, mat: M.skin, seg: 24 });
  (CUTS[look.cut] || CUTS.short)(s, C, look);
}

// --- hair --------------------------------------------------------------------------------------
const HX = 0.0838, HY = 0.1292, HF = 0.0945, HB = 0.1058, HZ = -0.004;
/** Lay a point on the surface the hair rests on, lifted off it by o. Returns [point, outward direction]; below the ears hair hangs straight. */
function press(p, o) {
  const z = p.z - HZ, Z = z > 0 ? HF : HB, e = z > 0 ? 2.35 : 2.1, f = (q) => (Math.abs(q.x) / HX) ** e + (Math.abs(q.z - HZ) / Z) ** e, hang = p.y < 0, a = f(p), k = hang ? a ** (-1 / e) : (a ** (2 / e) + (p.y / HY) ** 2) ** -0.5, tp = hang ? 1 - 0.07 * smooth(0, -0.12, p.y) : 1;
  const q = V(p.x * k * tp, hang ? p.y : p.y * k, HZ + z * k * tp), fl = f(q) ** (2 / e - 1), n = V((Math.sign(q.x) * (Math.abs(q.x) / HX) ** (e - 1) * fl) / HX, hang ? 0 : q.y / (HY * HY), (Math.sign(q.z - HZ) * (Math.abs(q.z - HZ) / Z) ** (e - 1) * fl) / Z).normalize();
  return [q.addScaledVector(n, o), n];
}
/** Key of a lock: angle round the head (0 = forwards, + = left), height, lift. */
const key = ([a, y, o = 0.006]) => { const c = y > 0 ? Math.sqrt(Math.max(0, 1 - (y / HY) ** 2)) : 1, cs = Math.cos(a); return [V(Math.sin(a) * HX * c, y, HZ + cs * (cs > 0 ? HF : HB) * c), o]; };

/** One flat lock with a crest, pointed at the end. keys follow the head; loose: bones(t) for hair that swings. */
function lock(s, keys, w, h, { col, tip = col, root = col, flank = null, n = 14, b = H, seg = 8, full = 0.42, blunt = 0, slim = 0.35, pos = null, flip = 0 }) {
  const ks = pos ? null : keys.map(key), cur = new THREE.CatmullRomCurve3(pos || ks.map((k) => k[0]), false, 'centripetal'), up = pos ? null : new THREE.CatmullRomCurve3(ks.map((k, i) => V(k[1], i, 0))), c0 = new THREE.Color(root), c1 = new THREE.Color(col), c2 = new THREE.Color(tip), cf = flank && new THREE.Color(flank), g = [], P = [], N = [];
  for (let i = 0; i <= n; i++) { const t = i / n; if (pos) { P.push(cur.getPoint(t).add(HC)); N.push(null); continue; } const u = cur.getUtoTmapping ? t : t, [p, m] = press(cur.getPoint(u), up.getPoint(u).x); P.push(p.add(HC)); N.push(m); }
  const side = V(), T = V(); let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n; T.subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize(); const m = N[i] || (last ? last.clone() : V(0, 0.4, -1)); side.crossVectors(T, m).normalize(); const up2 = V().crossVectors(side, T); last = up2.clone();
    const grow = smooth(0, full, t), wi = w * lerp(slim, 1, grow) * (blunt ? 1 : Math.max(0, 1 - Math.max(0, (t - full) / (1 - full)) ** 1.75)) + 0.0002, hi = h * lerp(slim * 0.5, 1, grow) * Math.max(0.04, 1 - Math.max(0, (t - full) / (1 - full)) ** 2.2), cc = t < 0.5 ? c0.clone().lerp(c1, smooth(0, 0.35, t)) : c1.clone().lerp(c2, smooth(0.5, 1, t));
    g.push(Array.from({ length: seg + 1 }, (_, j) => { const a = ((j % seg) / seg) * TAU, sn = Math.sin(a), cv = cf ? cc.clone().lerp(cf, 0.78 * (1 - smooth(0.05, 0.85, sn))) : cc; return s.v(P[i].clone().addScaledVector(side, Math.cos(a) * wi).addScaledVector(up2, (sn > 0 ? sn ** 0.85 : sn * 0.3) * hi + flip * t * t), cv, M.hair, typeof b === 'function' ? b(t) : b); }));
  }
  s.sheet(g);
}
/** The layer next to the scalp. hem(a): how far down it reaches at each angle. */
function cap(s, hem, col, lift = 0.003, nu = 40, nv = 14) {
  const g = []; for (let j = 0; j <= nv; j++) g.push(Array.from({ length: nu + 1 }, (_, i) => { const a = ((i % nu) / nu) * TAU, q = a > Math.PI ? a - TAU : a, lo = hem(q), t = j / nv, y = lerp(lo, HY * 0.9999, lo < 0 ? (t < 0.5 ? (t * 2) * (-lo / (HY - lo)) : lerp(-lo / (HY - lo), 1, Math.sin((t * 2 - 1) * Math.PI / 2))) : Math.sin((t * Math.PI) / 2)), [p] = press(key([q, y])[0], lift); return s.v(p.add(HC), col, M.hair, H); })); s.sheet(g);
}
const HAIRLINE = spline([[0, 0.066], [0.5, 0.062], [0.9, 0.04], [1.15, 0.0], [1.3, -0.022], [1.5, 0.004], [1.75, 0.0], [2.0, -0.05], [2.4, -0.085], [Math.PI, -0.1]]);

/** The hunter's fringe falls from a parting over the left eye. skip: how many of its locks are left out, beginning with the outer ones. */
const FRINGE = [
  [[[0.1, 0.116, 0.006], [-0.72, 0.096, 0.013], [-1.1, 0.045, 0.018], [-1.27, -0.03, 0.017], [-1.26, -0.118, 0.011]], 0.0205, 0.008, 0.1], [[[0.5, 0.114, 0.006], [0.98, 0.086, 0.012], [1.2, 0.04, 0.016], [1.31, -0.028, 0.016], [1.27, -0.112, 0.011]], 0.0195, 0.008, 0.1],
  [[[0.2, 0.113, 0.006], [-0.4, 0.093, 0.014], [-0.82, 0.05, 0.02], [-1.06, -0.005, 0.019], [-1.1, -0.078, 0.012]], 0.0215, 0.0085, 0.03], [[[0.4, 0.111, 0.006], [0.68, 0.084, 0.013], [0.92, 0.045, 0.018], [1.1, -0.004, 0.017], [1.13, -0.07, 0.011]], 0.0195, 0.008, 0.02],
  [[[0.34, 0.109, 0.006], [0.45, 0.08, 0.014], [0.62, 0.048, 0.019], [0.8, 0.016, 0.018], [0.93, -0.022, 0.012]], 0.0165, 0.0075, 0.06], [[[0.3, 0.108, 0.006], [0.06, 0.088, 0.0155], [-0.36, 0.053, 0.0215], [-0.7, 0.008, 0.02], [-0.86, -0.045, 0.013]], 0.0205, 0.0085, 0],
  [[[0.3, 0.107, 0.006], [0.12, 0.084, 0.0165], [-0.12, 0.052, 0.022], [-0.34, 0.02, 0.02], [-0.46, -0.008, 0.015]], 0.0165, 0.008, 0.07], [[[0.3, 0.106, 0.006], [0.2, 0.082, 0.0165], [0.07, 0.047, 0.021], [-0.03, 0.012, 0.019], [-0.07, -0.027, 0.014]], 0.0125, 0.0075, 0.02],
  [[[0.33, 0.106, 0.006], [0.3, 0.082, 0.015], [0.28, 0.055, 0.018], [0.3, 0.032, 0.016], [0.36, 0.012, 0.012]], 0.0095, 0.006, 0.1],
];
const fringe = (L, skip = 0) => { for (const [k, w, h, d] of FRINGE.slice(skip)) { k[0][2] = 0.0015; L(k, w, h, d, { n: 20, full: 0.42, slim: 0.3 }); } };

const CUTS = {
  /** The hunter: cream locks swept across the brow, chin length at the sides, half of it tied up behind. */
  swept(s, C) {
    const r = rng(11), tone = (k) => new THREE.Color(C.hair).lerp(new THREE.Color(C.hairD), k), L = (keys, w, h, k = 0, o = {}) => lock(s, keys, w, h, { root: tone(0.42 + k), col: tone(k), tip: new THREE.Color(C.hair).lerp(new THREE.Color(C.hairL), 0.7 - k), flank: C.hairD, ...o });
    cap(s, (a) => HAIRLINE(Math.abs(a)), tone(0.9));
    // loose layer below the tie: long underneath, shorter on top
    for (let i = 0; i < 13; i++) { const f = i / 12, a = lerp(1.62, TAU - 1.62, f), d = Math.abs(f - 0.5) * 2, e = a + (f - 0.5) * 0.12 + (r() - 0.5) * 0.1, y = lerp(-0.145, -0.118, d) - r() * 0.012; L([[a, 0.04, 0.004], [a, -0.03, 0.007], [e, -0.085, 0.008], [e + (f - 0.5) * 0.15, y, 0.004 + 0.012 * d + r() * 0.006]], 0.0215 + r() * 0.004, 0.0065, 0.28 + r() * 0.2, { full: 0.5, slim: 0.9 }); }
    for (let i = 0; i < 10; i++) { const f = i / 9, a = lerp(1.5, TAU - 1.5, f), d = Math.abs(f - 0.5) * 2, e = a + (f - 0.5) * 0.25 + (r() - 0.5) * 0.14, y = lerp(-0.088, -0.07, d) - r() * 0.02; L([[a, 0.078, 0.005], [a, 0.02, 0.0105], [e, -0.045, 0.014], [e + (f - 0.5) * 0.2, y, 0.013 + r() * 0.008]], 0.0255 + r() * 0.006, 0.0075, r() * 0.2, { full: 0.5, slim: 0.95 }); }
    // drawn back over the crown to the tie
    for (let i = 0; i < 13; i++) { const f = i / 12 - 0.5, a = f * 2.75, y = HAIRLINE(Math.abs(a)) + 0.03, x = f * 2; L([[a, Math.max(0.03, y), 0.001], [a * 1.02, 0.1 - 0.035 * x * x, 0.0075 + (i % 2) * 0.002], [Math.sign(f || 1) * lerp(Math.PI, 1.9, Math.abs(x) ** 0.7), 0.112 - 0.022 * Math.abs(x), 0.0105 + (i % 2) * 0.0025], [Math.sign(f || 1) * (Math.PI - 0.1 * Math.abs(x)), 0.086 + 0.007 * (1 - Math.abs(x)), 0.009]], 0.0235, 0.0065, (i % 2) * 0.12 + r() * 0.08, { blunt: 1, full: 0.45, slim: 0.55, n: 18 }); }
    fringe(L);
    // the tail: a red cord, a gold bead and a burst of pointed locks
    const B = (n) => V(...BONES[n].slice(1)).sub(HC), p1 = B('pony1'), p2 = B('pony2'), p3 = B('pony3'), p4 = B('ponyE'), dir = p2.clone().sub(p1).normalize(), tail = (q) => (q < 0.4 ? [['pony1', 1 - q * 1.6], ['pony2', q * 1.6]] : q < 0.72 ? [['pony2', 1 - (q - 0.4) * 2.6], ['pony3', (q - 0.4) * 2.6]] : [['pony3', 1]]);
    s.loft([[-0.02, 0.019], [-0.012, 0.0225], [0, 0.0215], [0.01, 0.0225], [0.018, 0.019]].map(([d, q]) => { const c = p1.clone().addScaledVector(dir, d).add(HC); return { c: [c.x, c.y, c.z], rx: q, rz: q * 0.5, ty: -1.15, b: [['head', 0.55], ['pony1', 0.45]] }; }), { seg: 16, col: C.tie || '#b3271e', mat: M.cloth });
    for (let i = 0; i < 12; i++) { const a = i * 2.39996, q = i ? 0.5 + 0.5 * Math.sqrt(i / 11) : 0, off = (k) => V(Math.cos(a) * 0.03 * k * q, Math.sin(a) * 0.013 * k * q, Math.sin(a) * 0.024 * k * q), l = 0.5 + r() * 0.62; lock(s, null, 0.019, 0.012, { pos: [p1.clone().addScaledVector(dir, -0.008).add(off(0.3)), p1.clone().lerp(p2, 0.55).add(off(0.95)).add(V(0, 0.006, 0)), p2.clone().lerp(p3, 0.35).add(off(1.35)), p3.clone().lerp(p4, 0.55 * l).add(off(2)), p3.clone().lerp(p4, l).add(off(3.1)).add(V(0, 0.012 * (i % 3), 0))], n: 18, full: 0.35, root: tone(0.5), col: tone(0.1 + (i % 3) * 0.1), tip: new THREE.Color(C.hair).lerp(new THREE.Color(C.hairL), 0.6), flank: C.hairD, b: tail }); }
  },
  /** What a hood leaves to be seen: the fringe and a lock in front of each ear. */
  tucked(s, C) {
    const tone = (k) => new THREE.Color(C.hair).lerp(new THREE.Color(C.hairD), k), L = (keys, w, h, k = 0, o = {}) => lock(s, keys, w, h, { root: tone(0.42 + k), col: tone(k), tip: new THREE.Color(C.hair).lerp(new THREE.Color(C.hairL), 0.7 - k), flank: C.hairD, ...o });
    cap(s, (a) => Math.max(-0.02, HAIRLINE(Math.abs(a))), tone(0.75), 0.004); fringe(L, 2);
    for (const [sg, y] of [[1, -0.126], [-1, -0.134]]) L([[sg * 0.95, 0.09, 0.004], [sg * 1.16, 0.03, 0.012], [sg * 1.17, -0.045, 0.014], [sg * 1.08, y, 0.012]], 0.019, 0.0085, 0.12, { n: 18 });
  },
  /** Everyday hair of the village: a smooth side-swept fringe and a neat back. long: falls to the jaw. */
  short(s, C, look) {
    const r = rng(40 + (look.seed ?? 0)), tone = (k) => new THREE.Color(C.hair).lerp(new THREE.Color(C.hairD), k), L = (keys, w, h, k = 0, o = {}) => lock(s, keys, w, h, { root: tone(0.5 + k), col: tone(k), tip: tone(k), n: 8, seg: 6, ...o }), part = look.part ?? (((look.seed ?? 0) % 2) * 2 - 1) * 0.4, sg = Math.sign(part), low = look.long ? -0.1 : -0.03;
    cap(s, (a) => HAIRLINE(Math.abs(a)), tone(0.35), 0.0045, 32, 12);
    for (let i = 0; i < 8; i++) { const f = i / 7, a = lerp(1.55, TAU - 1.55, f), d = Math.abs(f - 0.5) * 2; L([[a, 0.1, 0.006], [a, 0.03, 0.01], [a, lerp(-0.1, low - 0.01, d) - r() * 0.01, 0.006]], 0.033, 0.008, 0.1 + r() * 0.2, { full: 0.6 }); }
    for (let i = 0; i < 5; i++) { const q = i / 4, a = lerp(0.35, 1.25, q); L([[part, 0.113, 0.006], [lerp(part, -sg * a, 0.55), 0.09, 0.012], [-sg * a, lerp(0.052, 0.035, q), 0.014], [-sg * (a + 0.3), lerp(0.022, low, q), 0.009]], 0.0225, 0.008, r() * 0.2); }
    for (let i = 0; i < 3; i++) { const q = i / 2, a = lerp(0.75, 1.3, q); L([[part, 0.113, 0.006], [sg * a * 0.85, 0.088, 0.011], [sg * a, 0.045, 0.013], [sg * (a + 0.16), lerp(0.02, low, q), 0.008]], 0.0215, 0.008, r() * 0.2); }
  },
};
