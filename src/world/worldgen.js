// Builds the heightfield and the derived maps (normals, occlusion, baked sun, biomes).
// Pure functions of the layout + seed, so every worker produces identical results.
import { Noise, clamp, clamp01, lerp, smooth, rng } from '../core/math.js';
import { SIZE, HALF, RES, CELL, SEED, SUN, LAKES, RIVERS, RAVINE, CAMP, TOWN, HOME, TRAILS, KARSTS, SPUR, PLAY } from './layout.js';

/** Catmull-Rom resample of a coarse polyline to roughly `step` metre spacing. */
export function resample(pts, step = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, q = p1.slice();
      for (let a = 0; a < p1.length; a++) {
        q[a] = 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3);
      }
      out.push(q);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

/** Nearest-segment queries against many polylines, bucketed on a grid. */
export class PathField {
  constructor(maxD) { this.maxD = maxD; this.g = 64; this.cells = new Array(80 * 80).fill(null); this.segs = []; this.d = 0; this.v = 0; this.w = 0; this.t = 0; }
  /** pts: [x, z, value]; w: path half width. */
  add(pts, w) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], id = this.segs.length;
      this.segs.push([a[0], a[1], b[0], b[1], a[2] || 0, b[2] || 0, w, i / (pts.length - 1), (i + 1) / (pts.length - 1)]);
      const x0 = Math.floor((Math.min(a[0], b[0]) - this.maxD) / this.g), x1 = Math.floor((Math.max(a[0], b[0]) + this.maxD) / this.g);
      const z0 = Math.floor((Math.min(a[1], b[1]) - this.maxD) / this.g), z1 = Math.floor((Math.max(a[1], b[1]) + this.maxD) / this.g);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        if (x < -40 || x >= 40 || z < -40 || z >= 40) continue;
        const k = x + 40 + (z + 40) * 80;
        (this.cells[k] ||= []).push(id);
      }
    }
  }
  /** Returns distance (or Infinity); details land in this.v / this.w / this.t. */
  query(x, z) {
    const cx = Math.floor(x / 64) + 40, cz = Math.floor(z / 64) + 40;
    const c = cx >= 0 && cx < 80 && cz >= 0 && cz < 80 ? this.cells[cx + cz * 80] : null;
    if (!c) return Infinity;
    let best = this.maxD * this.maxD, hit = false;
    for (let i = 0; i < c.length; i++) {
      const s = this.segs[c[i]];
      const ex = s[2] - s[0], ez = s[3] - s[1];
      const t = clamp01(((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez));
      const dx = x - s[0] - ex * t, dz = z - s[1] - ez * t, d = dx * dx + dz * dz;
      if (d < best) { best = d; hit = true; this.v = s[4] + (s[5] - s[4]) * t; this.w = s[6]; this.t = s[7] + (s[8] - s[7]) * t; }
    }
    return hit ? Math.sqrt(best) : Infinity;
  }
}

export class WorldGen {
  constructor() {
    this.a = new Noise(SEED); this.b = new Noise(SEED + 7); this.c = new Noise(SEED + 13);
    this.rivers = new PathField(260);
    for (const r of RIVERS) this.rivers.add(resample(r.pts, 20), r.w);
    this.ravine = new PathField(200);
    this.ravine.add(resample(RAVINE.pts, 12), RAVINE.half);
    this.spur = new PathField(300);
    this.spur.add(resample(SPUR, 20), 1);
    this.buildKarsts();
    this.campY = this.raw(CAMP.x, CAMP.z);
    this.buildTrails();
    this.lanes = new PathField(10);
    for (const T of [TOWN, HOME]) for (const l of T.lanes) this.lanes.add(resample(l.pts, 4).map(([x, z]) => [T.x + x, T.z + z]), l.w);
  }

  buildKarsts() {
    const r = rng(SEED + 99), list = [];
    const flat = new PathField(60);
    for (const t of TRAILS) flat.add(resample(t.pts, 20), 2);
    const ok = (x, z, R) => {
      if (this.rivers.query(x, z) < R * 1.3 + 22 || flat.query(x, z) < Math.min(58, R * 1.35 + 8)) return false;
      if (Math.hypot(x - CAMP.x, z - CAMP.z) < R + 90) return false;
      return list.every((k) => Math.hypot(x - k.x, z - k.z) > (R + k.R) * 1.05);
    };
    const push = (x, z, R, H, s, rot) => list.push({ x, z, R, H, ax: R * Math.sqrt(s), az: R / Math.sqrt(s), c: Math.cos(rot), s: Math.sin(rot), phase: r() * 6.28, reach: R * Math.sqrt(s) * 2.1 });
    for (const k of KARSTS) push(...k);
    const scatter = (n, x0, x1, z0, z1, r0, r1, h0, h1) => {
      for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
        const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), k = r() ** 1.7, R = lerp(r0, r1, k);
        if (!ok(x, z, R)) continue;
        push(x, z, R, lerp(h0, h1, clamp01(k * 0.7 + r() * 0.45)), lerp(1, 1.9, r()), r() * 6.28); i++;
      }
    };
    scatter(20, -1250, -60, -200, 850, 12, 60, 22, 105);
    scatter(9, 560, 1300, 560, 900, 20, 60, 40, 110);
    scatter(8, 400, 900, -350, 200, 14, 40, 30, 80);
    scatter(58, -1900, 1900, 1180, 1960, 16, 95, 30, 165);
    this.karsts = list; this.routes(list, flat);
    this.kgrid = new Array(40 * 40).fill(null);
    for (const k of list) {
      for (let z = Math.floor((k.z - k.reach) / 128); z <= Math.floor((k.z + k.reach) / 128); z++)
        for (let x = Math.floor((k.x - k.reach) / 128); x <= Math.floor((k.x + k.reach) / 128); x++) {
          if (x < -20 || x >= 20 || z < -20 || z >= 20) continue;
          (this.kgrid[x + 20 + (z + 20) * 40] ||= []).push(k);
        }
    }
  }

  /**
   * Some of the smaller towers can be climbed: one buttress rises in steps, short steep pitches with a ledge to rest on
   * after each, up to a level summit. The rest keep their sheer walls.
   */
  routes(list, flat) {
    const r = rng(SEED + 5);
    for (const k of list) {
      const luck = r(), wob = r(); if (k.R < 15 || k.R > 64 || k.H > 112 || luck > 0.62 || Math.abs(k.x) > PLAY - 90 || Math.abs(k.z) > PLAY - 90) continue;
      const L = k.ax * 1.11, steps = Math.floor(L / 7); if (steps < 2) continue; let best = null;
      for (const s of [1, -1]) { // up the long side that is clearer of trails, rivers and the village
        const at = (d) => [k.x + k.c * k.ax * d * s, k.z + k.s * k.ax * d * s], foot = at(1.5), free = Math.min(flat.query(...foot), 50) + Math.min(this.rivers.query(...foot), 60), town = Math.hypot(foot[0] - TOWN.x, foot[1] - TOWN.z); if (town < TOWN.r + 26 || Math.hypot(foot[0] - HOME.x, foot[1] - HOME.z) < HOME.r + 26 || list.some((o) => o !== k && Math.hypot(foot[0] - o.x, foot[1] - o.z) < o.R * 1.25)) continue; if (!best || free > best.free) best = { free, s, foot, at };
      }
      if (!best) continue; k.H = clamp(k.H, steps * 5.8, steps * 7.8); k.climb = { s: best.s, steps, wob: wob * 6.28, foot: best.foot, ledges: Array.from({ length: steps }, (_, i) => best.at(1.45 - (1.11 * (i + 0.72)) / steps)) };
    }
  }

  buildTrails() {
    this.trails = new PathField(34);
    this.trailPts = TRAILS.map((t) => {
      const pts = resample(t.pts, 5);
      let y = pts.map((p) => Math.max(0.55, this.raw(p[0], p[1])));
      // Keep trails that cross water shallow enough to ford, and smooth out the bumps.
      for (let it = 0; it < 70; it++) {
        const q = y.slice();
        for (let i = 1; i < y.length - 1; i++) q[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4;
        y = q;
      }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < y.length; i++) y[i] = clamp(y[i], y[i - 1] - 1.9, y[i - 1] + 1.9);
        y.reverse(); pts.reverse();
      }
      return pts.map((p, i) => [p[0], p[1], y[i]]);
    });
    // Snap shared junctions to one height so trails meet cleanly.
    const ends = [];
    for (const t of this.trailPts) for (const idx of [0, t.length - 1]) ends.push([t, idx]);
    for (const [t, idx] of ends) {
      const e = t[idx];
      for (const o of this.trailPts) {
        if (o === t) continue;
        for (const p of o) {
          if (Math.hypot(p[0] - e[0], p[1] - e[1]) < 4) {
            const dy = p[2] - e[2];
            for (let k = 0; k < 14; k++) {
              const j = idx === 0 ? k : idx - k;
              if (t[j]) t[j][2] += dy * (1 - k / 14);
            }
            break;
          }
        }
      }
    }
    for (const t of this.trailPts) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < t.length; i++) t[i][2] = Math.min(t[i][2], t[i - 1][2] + 2.1);
        t.reverse();
      }
    }
    this.trailPts.forEach((p, i) => this.trails.add(p, TRAILS[i].w));
  }

  /** Terrain before trails and the camp pad. */
  raw(x, z) {
    const { a, b, c } = this;
    const q1 = a.n(x / 520 + 3.1, z / 520), q2 = b.n(x / 520, z / 520 + 7.7);
    const wx = x + 110 * q1, wz = z + 110 * q2;

    // Rolling valley floor.
    let h = 10 + 9 * a.fbm(x / 330, z / 330, 3) + 1.3 * b.fbm(x / 42, z / 42, 3);

    // Eastern jungle hills.
    const east = smooth(560, 1250, wx) * (1 - smooth(820, 1050, wz));
    if (east > 0) h += east * (10 + 46 * smooth(-0.35, 0.7, c.fbm(x / 300, z / 300, 4)));

    // Mountains: ridged noise whose detail fades on steep ground, like eroded slopes.
    const north = smooth(-430, -1120, wz);
    const west = smooth(-1130, -1750, wx) * smooth(1250, 700, wz) * 0.8;
    const m = Math.max(north, west);
    if (m > 0) {
      let px = wx / 960 + 11.3, pz = wz / 960 + 4.2, amp = 1, sum = 0, tot = 0, steep = 0, prev = 1;
      for (let i = 0; i < 7; i++) {
        const v = b.nd(px, pz);
        const rr = 1 - Math.sqrt(v * v + 0.0009) * 1.25; // slightly rounded crest
        sum += (amp * Math.max(0, rr) * prev) / (1 + 0.5 * steep);
        steep += amp * (b.dx * b.dx + b.dy * b.dy) * 0.35;
        tot += amp; amp *= 0.46;
        prev = clamp01(0.25 + rr * 0.85);
        const nx = px * 1.64 + pz * 1.16; pz = pz * 1.64 - px * 1.16 + 3.7; px = nx;
      }
      const ridge = clamp01((sum / tot - 0.12) * 1.25);
      const peak = 210 * Math.exp(-((x - 330) ** 2 + (z + 1480) ** 2) / 120000) + 170 * Math.exp(-((x + 1050) ** 2 + (z + 1500) ** 2) / 150000);
      h += m * (20 + 330 * ridge * ridge * (0.6 + 0.4 * ridge) + 70 * ridge + peak * (0.35 + ridge));
      // broken rock bands on the upper slopes
      const band = smooth(0.18, 0.6, c.fbm(x / 190 + 5, z / 190, 3)) * smooth(90, 190, h) * m;
      if (band > 0) {
        const s = h / 34, f = Math.floor(s), k = s - f;
        h = lerp(h, (f + smooth(0.28, 0.72, k)) * 34, band * 0.6);
      }
    }

    // Spur ridge the camp sits on.
    const sp = this.spur.query(x, z);
    if (sp < 300) {
      const crest = this.spur.v + 3 * b.n(x / 40, z / 40);
      const soft = Math.sqrt(sp * sp + 196) - 14;
      h = Math.max(h, 0) + Math.max(0, crest - soft * (0.56 + 0.12 * a.n(x / 90, z / 90)) - Math.max(h, 0)) * smooth(300, 200, sp);
    }

    // The sea to the south.
    const coast = wz - (1120 + 70 * a.n(x / 420, 9.3)) + 190 * Math.exp(-((x - 560) ** 2) / 26000);
    if (coast > -260) {
      const t = coast < 0 ? smooth(-260, 0, coast) : 1;
      h = lerp(h, 1.2, t);
      if (coast > 0) h -= 27 * smooth(0, 430, coast) + coast * 0.018;
    }

    // Rivers, with a broad flattened corridor so they read as valleys.
    const rd = this.rivers.query(x, z);
    if (rd < 260) {
      const w = this.rivers.w * (1 + 0.35 * a.n(x / 60, z / 60));
      h = lerp(h, Math.min(h, 4.5 + 2.5 * q1 + rd * 0.02), smooth(250, 45, rd));
      h = lerp(h, Math.min(h, -2.6), smooth(w + 13, w * 0.45, rd));
    }

    // Lakes.
    for (let i = 0; i < LAKES.length; i++) {
      const L = LAKES[i];
      const ux = (x - L.x) / L.rx, uz = (z - L.z) / L.rz;
      const d0 = ux * ux + uz * uz;
      if (d0 > (L.level > 0 ? 14 : 5)) continue;
      const d = Math.sqrt(d0) + 0.2 * a.n(x / 130 + 20, z / 130) + 0.07 * b.n(x / 37, z / 37);
      const target = L.level + (d < 1 ? -L.depth * smooth(1, 0.55, d) - 1.2 * (1 - d) : (d - 1) * (L.level > 0 ? 30 : 16));
      h = L.level > 0 ? lerp(h, target, smooth(3.3, 1.4, d)) : lerp(h, Math.min(h, target), smooth(1.9, 1.25, d));
    }

    // Root-roofed canyon: raise a plateau, then cut a slot through it.
    const vd = this.ravine.query(x, z);
    if (vd < 200) {
      const t = this.ravine.t, env = smooth(0, 0.16, t) * smooth(1, 0.86, t);
      const top = 41 + 9 * q2 + 3 * b.n(x / 24, z / 24);
      h = lerp(h, Math.max(h, top), smooth(185, 70, vd) * env);
      const e = vd + 3.4 * b.n(x / 15, z / 15) + 1.6 * c.n(x / 6, z / 6);
      h = lerp(7 + 0.06 * vd * vd * 0.3, h, smooth(this.ravine.w, this.ravine.w + 9, e));
    }

    // Limestone towers.
    const ks = this.kgrid[clamp(Math.floor(x / 128) + 20, 0, 39) + clamp(Math.floor(z / 128) + 20, 0, 39) * 40];
    if (ks) {
      for (let i = 0; i < ks.length; i++) {
        const k = ks[i], dx = x - k.x, dz = z - k.z;
        if (dx * dx + dz * dz > k.reach * k.reach) continue;
        const u = (dx * k.c + dz * k.s) / k.ax, v = (dz * k.c - dx * k.s) / k.az;
        const s = 1.5 / k.R;
        let d = Math.sqrt(u * u + v * v);
        d *= 1 + 0.3 * c.n(x * s + k.phase, z * s) + 0.13 * a.n(x / 21 + k.phase, z / 21) + 4.5 / k.R * b.n(x / 8, z / 8);
        if (d > 1.75) continue;
        // One flank is a forested ramp, the rest is sheer.
        const side = 0.5 + 0.5 * Math.cos(Math.atan2(v, u) - k.phase);
        const inner = lerp(1 - Math.min(0.5, 9 / k.R), 0.3, side ** 5);
        const wall = smooth(1, inner, d);
        const top = 1 - 0.5 * d * d + 0.2 * c.fbm(x / (k.R * 0.55), z / (k.R * 0.55), 3);
        const sea = h < 0 ? -h : 0;
        if (k.climb && d < 1.75) { // the stepped buttress, and a level top
          const c2 = k.climb, off = Math.abs(Math.atan2(v * k.az, u * k.ax * c2.s)), across = Math.abs(v * k.az), w = smooth(11.5, 7, across + 2.2 * b.n(x / 11 + c2.wob, z / 11)) * (off < 1.4 ? 1 : 0), run = clamp01((1.45 - (u * c2.s + 0.035 * a.n(x / 13, z / 13 + c2.wob))) / 1.11) * c2.steps, f = Math.min(c2.steps - 1, Math.floor(run)), ramp = (f + 0.95 * smooth(0, 0.38, run - f) + 0.05 * (run - f)) / c2.steps;
          const flatTop = smooth(0.72, 0.42, d), sheer = wall * lerp(top, 1, flatTop); h += lerp((k.H + sea) * sheer, Math.max(sea * smooth(0, 0.34, run) + k.H * ramp, (k.H + sea) * flatTop * sheer), w) + Math.min(13, k.H * 0.1) * smooth(1.7, 0.95, d) * (1 - wall) * (1 - w) * (h > -1 ? 1 : 0.35); continue;
        }
        h += (k.H + sea) * wall * top + Math.min(13, k.H * 0.1) * smooth(1.7, 0.95, d) * (1 - wall) * (h > -1 ? 1 : 0.35);
      }
    }
    return h;
  }

  height(x, z) {
    let h = this.raw(x, z);
    const td = this.trails.query(x, z);
    if (td < 34) {
      const diff = Math.abs(h - this.trails.v);
      // Rivers stay open where a trail crosses them: bridges are built there instead.
      h = lerp(h, this.trails.v, smooth(this.trails.w + 4 + Math.min(20, diff * 1.25), this.trails.w, td) * smooth(-0.9, 0.5, h));
    }
    // The village stands on a level shelf that falls away to the lake.
    const vd = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (vd < TOWN.r + 24) h = lerp(h, TOWN.y, smooth(TOWN.r + 24, TOWN.r, vd) * smooth(-0.7, 0.35, h));
    const hd = Math.hypot(x - HOME.x, z - HOME.z); if (hd < HOME.r + 20) h = lerp(h, HOME.y, smooth(HOME.r + 20, HOME.r, hd) * smooth(-0.7, 0.35, h));
    const cd = Math.hypot(x - CAMP.x, z - CAMP.z);
    if (cd < CAMP.r + 46) h = lerp(h, this.campY, smooth(CAMP.r + 44, CAMP.r, cd));
    return h;
  }

  /** 0..1: how trodden the ground is in the village and at the hunter's home (lanes, square, building plots). */
  trodden(x, z, wob) {
    const T = Math.hypot(x - HOME.x, z - HOME.z) < Math.hypot(x - TOWN.x, z - TOWN.z) ? HOME : TOWN, u = x - T.x, v = z - T.z, ld = this.lanes.query(x, z); let t = ld < 10 ? smooth(this.lanes.w + 1.6, this.lanes.w - 0.6, ld + wob) : 0;
    if (T === HOME) { t = Math.max(t, 0.23 * smooth(1.2, -0.8, Math.max(Math.abs(u) - T.w, Math.abs(v) - T.d))); for (const [a, b, w, d] of T.soil) t = Math.max(t, 0.9 * smooth(0.9, -0.5, Math.max(Math.abs(u - a) - w, Math.abs(v - b) - d) + wob * 0.5)); } // a mown yard with earth round the beds
    else t = Math.max(t, 0.16 * smooth(T.r + 3, T.r - 6, Math.hypot(u, v)), T.plaza ? smooth(T.plaza + 1.5, T.plaza - 2, Math.hypot(u, v) + wob * 1.5) : 0);
    for (const b of T.buildings) { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = u - b.x, dz = v - b.z, q = Math.max(Math.abs(dx * c - dz * s) - b.w / 2, Math.abs(dx * s + dz * c) - b.d / 2); t = Math.max(t, smooth(2.2, 0.4, q + wob * 0.5)); }
    return t;
  }

  fillHeights(row0, row1) {
    const out = new Float32Array((row1 - row0) * RES);
    for (let j = row0, o = 0; j < row1; j++) for (let i = 0; i < RES; i++) out[o++] = this.height(i * CELL - HALF, j * CELL - HALF);
    return out;
  }

  /** maps.normal: nx, nz, ao, sun. maps.biome: forest, gold, sand, trail. */
  fillMaps(H, row0, row1) {
    const n = (row1 - row0) * RES;
    const normal = new Uint8Array(n * 4), biome = new Uint8Array(n * 4);
    const N = RES - 1;
    const at = (i, j) => H[(j < 0 ? 0 : j > N ? N : j) * (N + 1) + (i < 0 ? 0 : i > N ? N : i)];
    const { a, b, c } = this;
    const sunTan = SUN[1] / Math.hypot(SUN[0], SUN[2]);
    const sx = SUN[0] / Math.hypot(SUN[0], SUN[2]), sz = SUN[2] / Math.hypot(SUN[0], SUN[2]);
    const sunRow = new Float32Array(RES);
    for (let j = row0, o = 0; j < row1; j++) {
      const z = j * CELL - HALF;
      // Sun visibility is soft, so every other texel is enough.
      for (let i = 0; i < RES; i += 2) {
        const h0 = at(i, j) + 0.8;
        let vis = 1;
        for (let t = 4, st = 3; t < 420 && vis > 0; t += st, st *= 1.11) {
          const hh = at((i + sx * t + 0.5) | 0, (j + sz * t + 0.5) | 0);
          const gap = h0 + t * CELL * sunTan - hh;
          const v = 0.5 + (gap / (t * CELL)) * 14;
          if (v < vis) vis = v;
          if (h0 + t * CELL * sunTan > 760) break;
        }
        sunRow[i] = clamp01(vis);
      }
      for (let i = 1; i < RES; i += 2) sunRow[i] = (sunRow[i - 1] + sunRow[i + 1]) * 0.5;

      for (let i = 0; i < RES; i++, o += 4) {
        const x = i * CELL - HALF, h = at(i, j);
        const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * CELL), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * CELL);
        const il = 1 / Math.sqrt(1 + gx * gx + gz * gz);
        normal[o] = Math.round((-gx * il * 0.5 + 0.5) * 255);
        normal[o + 1] = Math.round((-gz * il * 0.5 + 0.5) * 255);
        // Occlusion from how far the surroundings rise above this point, at two scales.
        let occ = 0;
        for (let r = 4; r < 20; r += 10) {
          const avg = (at(i - r, j) + at(i + r, j) + at(i, j - r) + at(i, j + r) + at(i - r, j - r) + at(i + r, j + r) + at(i + r, j - r) + at(i - r, j + r)) / 8;
          occ += 0.5 * clamp01((avg - h) / (r * CELL * 0.85));
        }
        normal[o + 2] = Math.round((1 - occ) * 255);
        normal[o + 3] = Math.round(sunRow[i] * 255);

        const slope = Math.sqrt(gx * gx + gz * gz);
        const nA = a.fbm(x / 210 + 40, z / 210, 4), nB = b.fbm(x / 60, z / 60 + 12, 3);
        const east = smooth(520, 760, x + 330 * nA) * smooth(1060, 940, z);
        const northness = smooth(-420, -640, z + 330 * nA);
        const westness = smooth(-1000, -1300, x + 380 * nA);
        // Forest density
        const cloud = Math.exp(-(((x + 430) / 190) ** 2 + ((z + 800) / 170) ** 2));
        let f = smooth(0.12, 0.5, nA + nB * 0.35);                     // valley copses
        f = Math.max(f, east * smooth(-0.75, -0.2, nA + nB * 0.4));   // dense jungle
        const mountain = smooth(-0.25, 0.3, nA + nB * 0.3 - (h - 110) / 210);
        f = lerp(f, mountain, Math.max(northness, westness));
        f = Math.max(f, smooth(0.3, 0.75, cloud));
        const nearSea = smooth(900, 1010, z);
        f = lerp(f, 0.9, nearSea * smooth(2.5, 6, h));
        f *= smooth(1.7, 1.15, slope);
        let water = 0;
        for (const L of LAKES) if (L.level > 0 && Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) < 1.45) water = L.level;
        f *= smooth(0.7, 2.2, h - water);
        const td = this.trails.query(x, z), tw = this.trails.w;
        f *= smooth(tw + 0.8, tw + 5, td);
        f *= smooth(CAMP.r + 2, CAMP.r + 26, Math.hypot(x - CAMP.x, z - CAMP.z));
        const vd = Math.hypot(x - TOWN.x, z - TOWN.z); f *= smooth(TOWN.r, TOWN.r + 20, vd); const hd = Math.hypot(x - HOME.x, z - HOME.z); f *= smooth(HOME.r, HOME.r + 14, hd);
        const rv = this.ravine.query(x, z);
        if (rv < 30) f *= smooth(9, 19, rv);
        // Golden fields
        const gx2 = x + 230 * nA, gz2 = z + 230 * b.fbm(x / 260, z / 260 + 30, 3);
        let g = smooth(660, 380, gx2) * smooth(-470, -230, gz2) * smooth(980, 800, gz2) * smooth(-1250, -900, gx2);
        g *= smooth(-0.3, 0.12, c.fbm(x / 170, z / 170, 3)) * smooth(0.5, 0.22, slope);
        g = Math.max(g, 0.55 * northness * smooth(0.1, 0.5, c.fbm(x / 120, z / 120, 3)) * smooth(90, 200, h));
        g *= lerp(0.25, 1, smooth(TOWN.r - 6, TOWN.r + 14, vd)) * lerp(0.2, 1, smooth(HOME.r - 4, HOME.r + 8, hd));
        // Sand: sea beaches, thin gravel elsewhere
        let s = smooth(900, 975, z) * smooth(3.4, 1.7, h + nB);
        s = Math.max(s, 0.75 * smooth(water + 0.9, water + 0.1, h + nB * 0.5));
        const tr = td < tw + 2.5 ? smooth(tw + 1.3, tw - 0.9, td + nB * 0.9) : 0;
        biome[o] = Math.round(clamp01(f) * 255);
        biome[o + 1] = Math.round(clamp01(g) * 255);
        biome[o + 2] = Math.round(clamp01(s) * 255);
        let t = Math.max(tr, rv < 24 ? 0.8 * smooth(13, 7, rv) * (smooth(0, 0.1, this.ravine.t) * smooth(1, 0.92, this.ravine.t)) : 0);
        const cd = Math.hypot(x - CAMP.x, z - CAMP.z);
        if (cd < CAMP.r + 6) t = Math.max(t, 0.75 * smooth(CAMP.r + 2, CAMP.r - 8, cd + nB * 5));
        if (vd < 52 || hd < 74) t = Math.max(t, this.trodden(x, z, nB * 1.2));
        biome[o + 3] = Math.round(clamp01(t) * 255);
      }
    }
    return { normal, biome };
  }
}

export function regionAt(x, z, h) {
  const near = (px, pz, r) => (x - px) ** 2 + (z - pz) ** 2 < r * r;
  if (near(TOWN.x, TOWN.z, TOWN.r + 12) || (Math.abs(z - TOWN.z) < 9 && x > TOWN.x && x < TOWN.x + TOWN.pier.x0 + TOWN.pier.len + 8)) return 'town';
  if (near(HOME.x, HOME.z, HOME.r + 6)) return 'home';
  if (near(CAMP.x, CAMP.z, 60)) return 'camp';
  const [dark, , ] = [LAKES[1]];
  if (near(LAKES[2].x, LAKES[2].z, 230)) return 'tarn';
  if (near(-430, -790, 190)) return 'cloud';
  if (near(1160, -330, 260) || near(1330, -60, 190)) return 'ravine';
  if (near(dark.x, dark.z, 250)) return 'darklake';
  if (z > 930) return 'bay';
  if (z < -520) return 'doi';
  if (x < -1180) return 'west';
  if (x > 640) return 'jungle';
  if (((x - 180) / 520) ** 2 + ((z - 190) / 350) ** 2 < 1) return 'lake';
  return 'valley';
}
