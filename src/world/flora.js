// Procedural tree and plant geometry.
import * as THREE from 'three';
import { T, tileUv } from './atlas.js';
import { rng, lerp, clamp01 } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Collects triangles with normal, uv, colour (tint * occlusion) and wind weight. */
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; }
  vert(p, n, uv, c, w) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(uv[0], uv[1]); this.c.push(c[0], c[1], c[2]); this.w.push(w);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }

  /** Tapered tube through points. radii per point. */
  tube(pts, radii, { seg = 7, tile = T.BARK, tint = [1, 1, 1], wind = [0, 0], vScale = 0.35, ao0 = 0.55, flare = 0 } = {}) {
    let prev = null, side = V(1, 0, 0), len = 0;
    const t = V(), b = V(), q = V(), nn = V();
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], c = pts[Math.min(pts.length - 1, k + 1)];
      t.subVectors(c, a).normalize();
      side.addScaledVector(t, -side.dot(t)).normalize();
      if (side.lengthSq() < 0.1) side.set(0, 0, 1);
      b.crossVectors(t, side);
      if (k) len += pts[k].distanceTo(pts[k - 1]);
      const f = k / (pts.length - 1), ring = [];
      let v = (len * vScale) % 2; if (v > 1) v = 2 - v;
      for (let s = 0; s <= seg; s++) {
        const an = (s / seg) * Math.PI * 2;
        const rr = radii[k] * (1 + (flare && k < 2 ? flare * (1 - k * 0.6) * (0.5 + 0.5 * Math.sin(an * 4 + 1)) : 0));
        nn.set(0, 0, 0).addScaledVector(side, Math.cos(an)).addScaledVector(b, Math.sin(an));
        q.copy(pts[k]).addScaledVector(nn, rr);
        const su = (s / seg) * 2, ao = lerp(ao0, 1, clamp01(f * 2.2));
        ring.push(this.vert(q, nn, tileUv(tile, su > 1 ? 2 - su : su, v), [tint[0] * ao, tint[1] * ao, tint[2] * ao], lerp(wind[0], wind[1], f)));
      }
      if (prev) for (let s = 0; s < seg; s++) { this.tri(prev[s], ring[s], prev[s + 1]); this.tri(prev[s + 1], ring[s], ring[s + 1]); }
      prev = ring;
    }
  }

  /** Flat card centred on p. right/up are half-extent vectors. Normals lean away from `center`. */
  card(p, right, up, tile, { center = null, tint = [1, 1, 1], wind = 1, puff = 0.8, base = 1 } = {}) {
    const fn = V().crossVectors(right, up).normalize(), ids = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = V().copy(p).addScaledVector(right, x).addScaledVector(up, y);
      const n = fn.clone();
      if (center) n.lerp(V().subVectors(q, center).normalize(), puff).normalize();
      const sh = y < 0 ? base : 1;
      ids.push(this.vert(q, n, tileUv(tile, (x + 1) / 2, (y + 1) / 2), [tint[0] * sh, tint[1] * sh, tint[2] * sh], wind));
    }
    this.tri(ids[0], ids[1], ids[2]); this.tri(ids[0], ids[2], ids[3]);
  }

  /** Curved strip (fronds, big leaves): starts at p, heads along dir, droops with gravity. */
  strip(p, dir, len, wid, tile, { segs = 5, droop = 0.9, tint = [1, 1, 1], wind = 1, fold = 0.25, base = 0.5, v0 = 0 } = {}) {
    const d = dir.clone().normalize(), q = p.clone(), sd = V().crossVectors(d, UP).normalize();
    if (sd.lengthSq() < 0.1) sd.set(1, 0, 0);
    let prev = null;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, n = V().crossVectors(sd, d).normalize();
      const v = lerp(v0, 1, t), sh = lerp(base, 1.05, Math.min(1, t * 1.6));
      const row = [];
      for (const x of [-1, 0, 1]) {
        const e = q.clone().addScaledVector(sd, (x * wid) / 2).addScaledVector(n, Math.abs(x) * wid * fold);
        const nn = n.clone().addScaledVector(sd, -x * fold * 1.2).normalize();
        row.push(this.vert(e, nn.lerp(UP, 0.35).normalize(), tileUv(tile, (x + 1) / 2, v), [tint[0] * sh, tint[1] * sh, tint[2] * sh], wind * t));
      }
      if (prev) for (const o of [0, 1]) { this.tri(prev[o], prev[o + 1], row[o + 1]); this.tri(prev[o], row[o + 1], row[o]); }
      prev = row;
      q.addScaledVector(d, len / segs);
      d.y -= (droop / segs) * (0.4 + t * 1.5); d.normalize();
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 1));
    g.setIndex(this.i);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

/** Leafy ball made of crossed cards. */
function puffball(b, r, c, rad, n, tile, crown, tint, squash = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, y = r() * 2 - 0.75, k = Math.sqrt(Math.max(0, 1 - y * y)), d = 0.35 + 0.6 * Math.sqrt(r());
    const p = V(c.x + Math.cos(a) * k * rad * d, c.y + y * rad * squash * d, c.z + Math.sin(a) * k * rad * d);
    const s = rad * (0.62 + r() * 0.34);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 2.2, r() * 6.28, (r() - 0.5) * 1.5));
    // darker towards the crown's heart and underside
    const o = lerp(0.45, 1.1, clamp01(0.5 + 0.5 * ((p.y - crown.y) / crown.r) + 0.25 * (d - 0.5)));
    const v = o * (0.9 + r() * 0.2);
    b.card(p, V(s, 0, 0).applyQuaternion(q), V(0, s, 0).applyQuaternion(q), tile, { center: V(c.x * 0.6 + crown.x * 0.4, c.y - rad * 0.45, c.z * 0.6 + crown.z * 0.4), tint: [tint[0] * v, tint[1] * v, tint[2] * v], wind: 1, puff: 0.86 });
  }
}

const bend = (a, b, k, side, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return a.clone().lerp(b, t).addScaledVector(side, Math.sin(t * Math.PI) * k); });

/** Trunk axis and radius of the species that can be climbed, root to fork. Shared by the models and by whoever climbs them. */
const ringed = (pts, r) => pts.map((p, i) => ({ p, r: r(i / (pts.length - 1)) }));
export const TRUNK = {
  yang: (lod) => ringed(bend(V(0, -0.8, 0), V(0.8, 24, 0.4), 0.5, V(0, 0, 1), lod ? 4 : 8), (t) => lerp(0.62, 0.24, t)),
  rain: (lod) => ringed(bend(V(0, -0.8, 0), V(0.5, 7.2, -0.3), 0.6, V(1, 0, 0), lod ? 3 : 6), (t) => lerp(0.66, 0.4, t)),
  palm: (lod) => ringed(new THREE.CatmullRomCurve3([V(0, -0.4, 0), V(0.5, 3, 0.1), V(1.5, 6.6, 0.3), V(2.1, 10, 0.4)]).getPoints(lod ? 5 : 12), (t) => lerp(0.27, 0.15, t ** 0.6)),
  copse: (lod) => ringed(bend(V(0, -0.5, 0), V(0.2, 3, 0.1), 0.2, V(1, 0, 0), lod ? 2 : 4), (t) => lerp(0.33, 0.22, t)),
};
const pathOf = (t) => [t.map((q) => q.p), t.map((q) => q.r)];

/** lod: 0 full, 1 reduced */
export const SPECIES = {
  // Emergent dipterocarp: pale column, small high crown.
  yang: { h: 30, trunk: 0.55, build(lod) {
    const r = rng(11), b = new Builder(), seg = lod ? 5 : 9;
    b.tube(...pathOf(TRUNK.yang(lod)), { seg, tile: T.PALE, flare: 0.9, tint: [0.92, 0.88, 0.8], wind: [0, 0.35], vScale: 0.16 });
    const crown = { x: 0.8, y: 25, z: 0.4, r: 6 };
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + r() * 0.4, t = i / 9, y0 = 17.5 + t * 6.5, R = lerp(5.4, 2.6, t) * (0.8 + r() * 0.4);
      const s = V(0.8 * (y0 / 24), y0, 0.3), e = V(Math.cos(a) * R + 0.8, y0 + 2.2 + r() * 2.4, Math.sin(a) * R + 0.4);
      b.tube(bend(s, e, 0.5, UP, lod ? 2 : 4), (lod ? [0.17, 0.1, 0.04] : [0.17, 0.13, 0.1, 0.07, 0.03]), { seg: lod ? 3 : 5, tile: T.PALE, tint: [0.7, 0.66, 0.58], wind: [0.3, 0.9], ao0: 0.9 });
      puffball(b, r, e, 2.5 + r() * 0.8, lod ? 6 : 13, T.LEAF_B, crown, [0.84, 0.92, 0.74], 0.62);
    }
    puffball(b, r, V(0.8, 27, 0.4), 2.9, lod ? 7 : 14, T.LEAF_B, crown, [0.95, 1, 0.8], 0.6);
    return b.build();
  } },
  // Broad rainforest canopy tree.
  rain: { h: 18, trunk: 0.5, build(lod) {
    const r = rng(23), b = new Builder();
    const fork = V(0.5, 7.2, -0.3);
    b.tube(...pathOf(TRUNK.rain(lod)), { seg: lod ? 5 : 9, flare: 1.1, tint: [0.95, 0.95, 0.9], wind: [0, 0.2], vScale: 0.2 });
    const crown = { x: 0.3, y: 12.5, z: 0, r: 6.5 };
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + r() * 0.5, t = i / 12, R = lerp(6.0, 2.0, t) * (0.85 + r() * 0.3), e = V(Math.cos(a) * R, lerp(10.3, 15.6, t) + r(), Math.sin(a) * R);
      b.tube(bend(fork.clone().add(V(0, -1 + t, 0)), e, 0.9, UP, lod ? 2 : 4), (lod ? [0.26, 0.14, 0.05] : [0.27, 0.2, 0.15, 0.1, 0.04]), { seg: lod ? 3 : 5, tint: [0.8, 0.78, 0.7], wind: [0.15, 0.85], ao0: 0.8 });
      puffball(b, r, e, 2.9 + r(), lod ? 6 : 13, i % 3 ? T.LEAF_A : T.LEAF_C, crown, i % 3 ? [0.82, 0.95, 0.76] : [0.74, 0.9, 0.74], 0.66);
    }
    return b.build();
  } },
  // Twisted, moss-draped cloud-forest tree.
  moss: { h: 11, trunk: 0.36, build(lod) {
    const r = rng(37), b = new Builder(), crown = { x: 0, y: 8.4, z: 0, r: 4.5 };
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.5, lean = 1.6 + r() * 1.6;
      const pts = [V(0, -0.5, 0), V(Math.cos(a) * 0.35, 1.3, Math.sin(a) * 0.35), V(Math.cos(a + 0.5) * lean * 0.7, 3.2, Math.sin(a + 0.5) * lean * 0.7), V(Math.cos(a) * lean * 1.2, 5.2, Math.sin(a) * lean * 1.2), V(Math.cos(a - 0.5) * lean * 1.5, 7.4 + r(), Math.sin(a - 0.5) * lean * 1.5)];
      const cur = new THREE.CatmullRomCurve3(pts).getPoints(lod ? 5 : 11);
      b.tube(cur, cur.map((_, i) => lerp(0.36, 0.1, i / (cur.length - 1))), { seg: lod ? 4 : 7, tint: [0.72, 0.84, 0.58], wind: [0, 0.35], vScale: 0.5, flare: 0.6 });
      for (let j = 0; j < 4; j++) {
        const s = cur[Math.floor(cur.length * (0.42 + j * 0.15))], a2 = a + (j - 1.5) * 1.5, e = V(s.x + Math.cos(a2) * 2.3, s.y + 1 + r() * 1.5, s.z + Math.sin(a2) * 2.3);
        b.tube(bend(s, e, 0.45, UP, lod ? 2 : 4), (lod ? [0.1, 0.06, 0.02] : [0.11, 0.085, 0.06, 0.04, 0.02]), { seg: lod ? 3 : 5, tint: [0.72, 0.86, 0.55], wind: [0.2, 0.8], ao0: 0.9 });
        puffball(b, r, e, 1.5 + r() * 0.5, lod ? 4 : 8, T.LEAF_A, crown, [0.72, 0.86, 0.62], 0.6);
        if (!lod) for (let m = 0; m < 2; m++) { const p = s.clone().lerp(e, 0.3 + m * 0.35), an = r() * 3; b.card(p.add(V(0, -0.62, 0)), V(Math.cos(an) * 0.42, 0, Math.sin(an) * 0.42), V(0, 0.75, 0), T.MOSS, { tint: [0.8, 0.9, 0.62], wind: 0.9 }); }
      }
    }
    return b.build();
  } },
  palm: { h: 13, trunk: 0.24, build(lod) {
    const r = rng(41), b = new Builder(), [pts, radii] = pathOf(TRUNK.palm(lod));
    b.tube(pts, radii, { seg: lod ? 4 : 8, tile: T.PALE, tint: [0.72, 0.64, 0.54], wind: [0, 0.5], vScale: 0.5, flare: 0.5 });
    const top = pts[pts.length - 1], n = lod ? 11 : 19;
    for (let i = 0; i < n; i++) { const a = i * 2.4, e = 1.15 - (i / n) * 1.75; b.strip(top, V(Math.cos(a), e, Math.sin(a)), 4.3 + r() * 0.6, 1.9, T.PALM, { segs: lod ? 3 : 6, droop: 1.25, wind: 1.3, tint: i > n * 0.82 ? [1.05, 0.86, 0.5] : [0.95, 1, 0.75], base: 0.6 }); }
    return b.build();
  } },
  bamboo: { h: 12, trunk: 0.8, build(lod) {
    const r = rng(53), b = new Builder(), n = lod ? 9 : 17;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 0.18 + 0.09 * Math.sqrt(i) * 2.2, H = 8 + r() * 3.6, o = 1.4 + r() * 2.2;
      const pts = new THREE.CatmullRomCurve3([V(Math.cos(a) * d, -0.3, Math.sin(a) * d), V(Math.cos(a) * (d + o * 0.12), H * 0.45, Math.sin(a) * (d + o * 0.12)), V(Math.cos(a) * (d + o * 0.5), H * 0.84, Math.sin(a) * (d + o * 0.5)), V(Math.cos(a) * (d + o * 1.25), H, Math.sin(a) * (d + o * 1.25))]).getPoints(lod ? 4 : 8);
      b.tube(pts, pts.map((_, k) => lerp(0.06, 0.015, k / (pts.length - 1))), { seg: lod ? 3 : 5, tile: T.CULM, wind: [0, 1], vScale: 0.5, tint: [0.95, 1, 0.8] });
      const m = lod ? 4 : 8;
      for (let k = 0; k < m; k++) { const t = 0.4 + 0.6 * (k / (m - 1)), p = pts[Math.min(pts.length - 1, Math.round(t * (pts.length - 1)))], a2 = a + (r() - 0.5) * 3; const s = lod ? 1.25 : 0.95; b.card(V(p.x + Math.cos(a2) * 0.5, p.y + 0.15, p.z + Math.sin(a2) * 0.5), V(-Math.sin(a2) * s, 0, Math.cos(a2) * s), V(Math.cos(a2) * 0.55 * s, 0.72 * s, Math.sin(a2) * 0.55 * s), T.BAMBOO, { center: V(0, H * 0.45, 0), tint: [0.95, 1.02, 0.72], wind: 1.2, puff: 0.6 }); }
    }
    return b.build();
  } },
  // Round valley tree.
  copse: { h: 9, trunk: 0.3, build(lod) {
    const r = rng(61), b = new Builder(), fork = V(0.2, 3, 0.1);
    b.tube(...pathOf(TRUNK.copse(lod)), { seg: lod ? 4 : 8, flare: 0.6, wind: [0, 0.15] });
    const crown = { x: 0, y: 5.8, z: 0, r: 3.4 };
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, t = i / 9, R = lerp(2.7, 0.7, t), e = V(Math.cos(a) * R, lerp(4.4, 7.5, t), Math.sin(a) * R);
      b.tube(bend(fork, e, 0.3, UP, lod ? 1 : 3), (lod ? [0.13, 0.03] : [0.14, 0.1, 0.06, 0.03]), { seg: lod ? 3 : 5, wind: [0.15, 0.8], ao0: 0.8 });
      puffball(b, r, e, 1.7 + r() * 0.35, lod ? 6 : 12, T.LEAF_B, crown, [1, 1, 0.78], 0.75);
    }
    return b.build();
  } },
  // Shrub that clings to cliffs and fills forest edges.
  bush: { h: 3.4, trunk: 0, build(lod) {
    const r = rng(71), b = new Builder(), crown = { x: 0, y: 1.2, z: 0, r: 2 };
    for (let i = 0; i < 6; i++) { const a = i * 2.4, R = i ? 0.95 : 0; puffball(b, r, V(Math.cos(a) * R, 0.75 + (i % 3) * 0.5, Math.sin(a) * R), 1.2, lod ? 4 : 9, i % 2 ? T.LEAF_A : T.LEAF_B, crown, [0.84, 0.94, 0.72], 0.85); }
    return b.build();
  } },
};
export const SPECIES_KEYS = Object.keys(SPECIES);

export const PLANTS = {
  fern: () => { const b = new Builder(), r = rng(5); for (let i = 0; i < 11; i++) { const a = i * 2.4; b.strip(V(0, 0, 0), V(Math.cos(a), 1.3 - i * 0.07, Math.sin(a)), 0.95 + r() * 0.3, 0.42, T.FERN, { droop: 1.7, segs: 4, tint: [0.95, 1.05, 0.8], base: 0.35, fold: 0.1 }); } return b.build(); },
  taro: () => { const b = new Builder(), r = rng(6); for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), h = 0.35 + r() * 0.55, o = 0.16 + r() * 0.3, p = V(Math.cos(a) * o, h, Math.sin(a) * o); b.tube([V(0, 0, 0), V(p.x * 0.4, h * 0.6, p.z * 0.4), p], [0.016, 0.014, 0.01], { seg: 3, tile: T.CULM, tint: [0.7, 0.9, 0.6], wind: [0, 0.5] }); b.strip(p, V(Math.cos(a), 0.15, Math.sin(a)), 0.5 + r() * 0.2, 0.46, T.TARO, { droop: 1.1, segs: 3, wind: 0.8, base: 0.75, tint: [0.8, 1, 0.8] }); } return b.build(); },
  banana: () => { const b = new Builder(), r = rng(9), top = V(0.1, 1.7, 0); b.tube([V(0, -0.2, 0), V(0, 0.8, 0), top], [0.16, 0.13, 0.08], { seg: 6, tile: T.CULM, tint: [0.8, 0.85, 0.55], wind: [0, 0.2], vScale: 0.2 }); for (let i = 0; i < 9; i++) { const a = i * 2.4; b.strip(top, V(Math.cos(a), 1.9 - i * 0.17, Math.sin(a)), 2.1 + r() * 0.5, 0.72, T.BANANA, { droop: 1.5, segs: 6, wind: 0.9, base: 0.7, tint: [1, 1.05, 0.72] }); } return b.build(); },
  shrub: () => { const b = new Builder(), r = rng(13), c = { x: 0, y: 0.5, z: 0, r: 0.9 }; for (let i = 0; i < 4; i++) { const a = i * 2.1; puffball(b, r, V(Math.cos(a) * 0.35, 0.42 + (i % 2) * 0.3, Math.sin(a) * 0.35), 0.6, 7, i % 2 ? T.SHRUB : T.LEAF_A, c, [0.8, 0.95, 0.7], 0.85); } return b.build(); },
  flower: () => { const b = new Builder(); for (let i = 0; i < 3; i++) { const a = i * 1.05; b.card(V(0, 0.36, 0), V(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), V(0, 0.4, 0), T.FLOWER, { center: V(0, -0.6, 0), base: 0.5, wind: 0.5, puff: 1 }); } return b.build(); },
  reed: () => { const b = new Builder(); for (let i = 0; i < 4; i++) { const a = i * 0.8; b.card(V(0, 0.8, 0), V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6), V(0, 0.95, 0), T.REED, { center: V(0, -1, 0), base: 0.5, wind: 0.7, puff: 1 }); } return b.build(); },
  tuft: () => { const b = new Builder(); for (let i = 0; i < 3; i++) { const a = i * 1.05 + 0.3; b.card(V(0, 0.42, 0), V(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55), V(0, 0.5, 0), T.GRASS, { center: V(0, -0.8, 0), base: 0.45, wind: 0.6, puff: 1 }); } return b.build(); },
};
