// Ban Rim Nong, the home village: assembles the buildings and answers where one can stand, bump and do things.
import { TOWN } from '../world/layout.js';
import { Kit, K, V, townMaterial } from './kit.js';
import { Place } from './place.js';
import { kitchen } from './kitchen.js';
import { build, garland, lantern, jar, basketOf, LAMPS } from './buildings.js';
import { itemMaterial } from '../world/gatherables.js';
import { clamp01, hash2, lerp } from '../core/math.js';

const { WOOD, TILE, PLASTER, CLOTH, GOLD, STONE, THATCH } = K, DARK = 0x4a2d1a, TEAK = 0x7a4a28;

export class Town extends Place {
  constructor(data) {
    super(data, TOWN, TOWN.r + 65); this.boats = []; this.mat = townMaterial(); this.ware = itemMaterial(false);
    const k = new Kit(11); k.m.setPosition(TOWN.x, TOWN.y, TOWN.z);
    for (const b of TOWN.buildings) { k.at(b.x, 0, b.z, b.rot, () => build(k, b)); this.shape(b); }
    this.square(k); this.lights(k); this.garden(k); this.pier(k); this.cook = kitchen(k, this);
    this.group.add(k.mesh(this.mat)); this.lamps = k.lamps; this.moor();
  }

  // --- the places between the buildings ---------------------------------------------------------
  square(k) {
    // the old tree, ringed by a bench and wrapped in cloth
    const [tx, tz] = TOWN.trees[0]; k.lathe(tx, -0.2, tz, [[1.95, 0], [1.95, 0.5], [1.8, 0.55], [1.6, 0.55], [1.55, 0.42], [0, 0.5]], 0x9a948a, STONE, 20); k.lathe(tx, 0.36, tz, [[2.05, 0], [2.05, 0.07], [1.62, 0.07], [1.62, 0]], TEAK, WOOD, 20); this.solid(tx, tz, 2, 3);
    const sc = TOWN.trees[0][3], an = hash2(tx * 7, tz * 7, 3) * 6.28, lean = (y) => { const t = (y / sc + 0.8 + 0.12) / 8, x = (0.5 * t + 0.6 * Math.sin(t * Math.PI)) * sc, z = -0.3 * t * sc; return [x * Math.cos(an) + z * Math.sin(an), z * Math.cos(an) - x * Math.sin(an)]; }; // where the leaning trunk is at height y
    [0xe8b23a, 0xc2392a, 0xf0e6d0, 0x3f7a86, 0xe9557e].forEach((c, i) => { const y = 1.35 + i * 0.15, [ox, oz] = lean(y + 0.07); k.lathe(tx + ox, y, tz + oz, [[0.5, 0], [0.53, 0.07], [0.495, 0.145]], c, CLOTH, 16); }); const [ox, oz] = lean(1.4); k.sheet((u, v) => V(tx + ox - 0.15 + u * 0.3, 1.75 - v * 1.05, tz + oz + 0.56 + 0.05 * v), 2, 8, 0xe8b23a, CLOTH, { sway: (p) => 0.05 * clamp01(1.75 - p.y) });
    // well
    const wx = -7.5, wz = -7; k.lathe(wx, -0.2, wz, [[0.95, 0], [0.95, 0.95], [0.72, 0.95], [0.72, 0.4]], 0x8b857a, STONE, 16); k.lathe(wx, 0.35, wz, [[0.72, 0], [0, 0.001]], 0x1d3a3f, PLASTER, 12); for (const s of [1, -1]) k.pole(V(wx + s * 0.95, -0.3, wz), V(wx + s * 0.95, 2.1, wz), 0.07, 0.06, DARK); k.pole(V(wx - 1.1, 1.75, wz), V(wx + 1.1, 1.75, wz), 0.07, 0.07, TEAK); k.pole(V(wx + 0.1, 1.75, wz), V(wx + 0.1, 0.98, wz), 0.014, 0.014, 0xcbb88a, CLOTH, 4); k.lathe(wx + 0.1, 0.74, wz, [[0.13, 0], [0.17, 0.26], [0.15, 0.26], [0, 0.18]], TEAK, WOOD, 9);
    for (const s of [1, -1]) k.quad(V(wx - 1.3, 2.55, wz), V(wx + 1.3, 2.55, wz), V(wx + 1.3, 2.05, wz + s * 0.85), V(wx - 1.3, 2.05, wz + s * 0.85), 0x8f7a48, THATCH); this.solid(wx, wz, 1, 1.2); jar(k, wx - 1.5, 0, wz + 0.8, 0.36); this.solid(wx - 1.5, wz + 0.8, 0.36, 0.7);
    // spirit house
    const sx = 10.5, sz = -7; k.pole(V(sx, -0.2, sz), V(sx, 1.3, sz), 0.13, 0.1, 0xe6dfd0, PLASTER, 10); k.lathe(sx, 0, sz, [[0.42, 0], [0.42, 0.16], [0.16, 0.24]], 0xe6dfd0, PLASTER, 8); k.box(sx, 1.3, sz, 1, 0.08, 0.9, 0xe6dfd0, PLASTER); k.box(sx, 1.38, sz - 0.08, 0.5, 0.42, 0.44, 0xb8321f, PLASTER); for (const a of [1, -1]) for (const c of [1, -1]) k.pole(V(sx + a * 0.38, 1.38, sz + c * 0.34), V(sx + a * 0.38, 1.85, sz + c * 0.34), 0.03, 0.03, 0xd9a032, GOLD, 6);
    for (let t = 0; t < 2; t++) for (const s of [1, -1]) k.sheet((u, v) => V(sx + s * v * (0.66 - t * 0.26), 1.84 + t * 0.34 + 0.5 * (1 - v) ** 1.6, sz + (u * 2 - 1) * (0.56 - t * 0.14)), 3, 5, t ? 0xd9a032 : 0xb9521c, t ? GOLD : TILE, { uv: (u, v) => [u, v * 0.8] }); k.lathe(sx, 2.66, sz, [[0.06, 0], [0.07, 0.1], [0, 0.5]], 0xd9a032, GOLD, 8); for (let i = 0; i < 9; i++) k.ball(sx - 0.4 + i * 0.1, 1.42, sz + 0.4, 0.045, [0xffb52e, 0xe0486a, 0xf0e6d0][i % 3], CLOTH, 5); this.solid(sx, sz, 0.45, 2);
    // the notice board, turned towards whoever arrives
    const B = { x: -4.5, z: 5.2, rot: 0.62 }; k.at(B.x, 0, B.z, B.rot, () => {
      for (const s of [1, -1]) k.pole(V(s * 1.02, -0.3, 0), V(s * 1.02, 2.28, 0), 0.075, 0.06, DARK); for (const [y, h] of [[0.84, 0.09], [1.92, 0.09]]) k.box(0, y, 0, 2.1, h, 0.12, DARK); for (let i = 0; i < 4; i++) k.box(0, 0.93 + i * 0.248, -0.01, 1.96, 0.24, 0.05, [TEAK, 0x845433, 0x74452a, 0x805030][i]);
      for (const s of [1, -1]) k.quad(V(-1.35, 2.66, 0), V(1.35, 2.66, 0), V(1.35, 2.22, s * 0.62), V(-1.35, 2.22, s * 0.62), 0x8f7a48, THATCH);
      [[-0.68, 1.62, 0.36, 0.46, 0.06, 0xf1e4c2], [-0.22, 1.58, 0.34, 0.38, -0.05, 0xe8d3a2], [0.24, 1.66, 0.4, 0.5, 0.03, 0xf6ecd2], [0.72, 1.56, 0.34, 0.36, -0.09, 0xe9c9a0], [-0.5, 1.12, 0.3, 0.24, -0.04, 0xf3e7c8], [0.5, 1.13, 0.42, 0.26, 0.05, 0xefdcb0]].forEach(([x, y, w, h, a, c], i) => { // top edge y, a little crooked
        const c0 = Math.cos(a), s0 = Math.sin(a), P = (u, v, o) => V(x + u * c0 - v * s0, y + u * s0 + v * c0, 0.022 + o); k.sheet((u, v) => P((u - 0.5) * w, -v * h, 0.004 + 0.035 * v ** 2.5), 1, 5, c, CLOTH); for (let j = 0; j < Math.floor(h / 0.07) - 1; j++) { const v = -0.1 - j * 0.062, L = w * (j % 3 === 2 ? 0.25 : 0.38), f = 0.01 + 0.035 * (-v / h) ** 2.5; k.quad(P(-L, v, f), P(L * (0.7 + 0.3 * ((i + j) % 2)), v, f), P(L * (0.7 + 0.3 * ((i + j) % 2)), v + 0.018, f - 0.001), P(-L, v + 0.018, f - 0.001), 0x4a3626, PLASTER); }
        k.ball(x, y - 0.035, 0.045, 0.022, [0xc2392a, 0xe8b23a, 0x3f7a86][i % 3], PLASTER, 6); });
      lantern(k, 1.2, 1.72, 0.16, LAMPS[2], 0.9); k.beam(V(1.02, 2.16, 0), V(1.24, 2.16, 0.18), 0.045, 0.045, DARK);
    }); this.boxes.push(this.rect(B, 0, 0, 1.1, 0.12, -1, 2.3)); this.spots.board = this.rect(B, 0, 1.15, 0, 0, 0, 1.75);
    // things left about
    for (const [x, z, r, f] of [[-9, 8.6, 0.34, [0x6b9a3c]], [12.6, 9.6, 0.36, [0xffb52e, 0xd9902a]], [-11.5, -8.8, 0.3, [0xd8283a]]]) { basketOf(k, x, 0, z, r, f); this.solid(x, z, r, 0.5); }
    for (const [x, z, a] of [[-8.4, 5.6, 1.1], [4.5, -9.2, 0.1]]) k.at(x, 0, z, a, () => { k.box(0, 0.4, 0, 1.9, 0.07, 0.42, TEAK); for (const s of [1, -1]) k.box(s * 0.75, 0, 0, 0.1, 0.4, 0.36, DARK); this.boxes.push(this.rect({ x, z, rot: a }, 0, 0, 0.95, 0.21, -1, 0.45)); });
    // bamboo fence along the western edge, open at the road and the trail's corner
    this.fence(k, [[-33, -5.2], [-34.5, -12], [-33, -21]]); this.fence(k, [[-33, 5.2], [-32.4, 14.5]]);
  }
  lights(k) {
    const pole = (x, z, h = 4.3) => { k.pole(V(x, -0.3, z), V(x, h, z), 0.08, 0.055, DARK, WOOD, 7); k.lathe(x, h, z, [[0.08, 0], [0.1, 0.1], [0, 0.3]], 0xd9a032, GOLD, 8); this.solid(x, z, 0.1, 4); return V(x, h - 0.08, z); };
    const N = [-29, -18, -11.5].map((x) => pole(x, -3.5)), Z = [-23, -13].map((x) => pole(x, 3.5)); garland(k, N[0], Z[0], 5, 0.5, 0); garland(k, Z[0], N[1], 5, 0.5, 2); garland(k, N[1], Z[1], 5, 0.5, 4); garland(k, Z[1], N[2], 4, 0.5, 1);
    const ring = [[-11, 9.5], [-3.5, 13], [4.2, 13.2], [12.5, 2.5], [12, -4.2], [4.8, -12], [-1.2, -12.2]].map(([x, z]) => pole(x, z, 4.6)); for (let i = 0; i < ring.length - 1; i++) if (i !== 2) garland(k, ring[i], ring[i + 1], 6, 0.7, i); garland(k, N[2], ring[6], 7, 0.8, 3); garland(k, Z[1], ring[0], 4, 0.5, 5);
    const E = [[18.5, 2.9], [26, 2.9], [35, 2.9]].map(([x, z]) => pole(x, z)), F = [[20, -2.9], [30, -2.9], [38, -2.9]].map(([x, z]) => pole(x, z)); garland(k, ring[3], E[0], 4, 0.4, 2); garland(k, E[0], F[0], 4, 0.4, 0); garland(k, F[0], E[1], 5, 0.5, 3); garland(k, E[1], F[1], 5, 0.5, 1); garland(k, F[1], E[2], 5, 0.5, 4); garland(k, E[2], F[2], 4, 0.4, 2);
  }
  garden(k) { // vegetable beds behind the southern houses' path
    const gx = -18.5, gz = 27.5; k.at(gx, 0, gz, 0.15, () => { for (let r = 0; r < 3; r++) { const z = 1.1 + r * 1.35; k.box(0, -0.2, z, 5, 0.34, 0.85, 0x4a2f1b, PLASTER); for (let i = 0; i < 9; i++) { const x = -2.2 + i * 0.55, h = 0.24 + 0.1 * k.r(); if (r === 1) { k.ball(x, 0.26, z, 0.15, 0x7fa84a, CLOTH, 7, 0.9); } for (let j = 0; j < 6; j++) { const a = j * 1.05 + i; k.sheet((u, v) => V(x + Math.sin(a) * v * 0.26 + Math.cos(a) * (u - 0.5) * 0.19 * Math.sin(0.3 + v * 2.6), 0.13 + h * Math.sin(v * 2.2), z + Math.cos(a) * v * 0.26 - Math.sin(a) * (u - 0.5) * 0.19 * Math.sin(0.3 + v * 2.6)), 1, 3, [0x4f7f2c, 0x6b9a3c, 0x8a9a3a][r], CLOTH); } } } });
    this.boxes.push(this.rect({ x: gx, z: gz, rot: 0.15 }, 0, 2.45, 2.55, 1.85, -1, 0.3));
  }
  pier(k) {
    const P = TOWN.pier, g = (x, z = P.z) => this.data.height(TOWN.x + x, TOWN.z + z) - TOWN.y, y = P.y - TOWN.y; let x0 = P.x0; while (g(x0) > y + 0.02 && x0 < P.x0 + 20) x0 += 0.25; x0 -= 1; const x1 = x0 + P.len, hw = P.half;
    for (let x = x0; x < x1; x += 0.31) k.box(x, y - 0.06 + 0.012 * (k.r() - 0.5), P.z, 0.28, 0.06, hw * 2 + 0.16 * k.r(), 0x8a6844); for (const s of [1, -1]) k.beam(V(x0, y - 0.16, P.z + s * (hw - 0.25)), V(x1, y - 0.16, P.z + s * (hw - 0.25)), 0.16, 0.2, DARK);
    let prev = [], n = 0; for (let x = x0 + 0.5; x < x1; x += 3.4, n++) for (const [i, s] of [1, -1].entries()) { const z = P.z + s * (hw + 0.02), tall = n % 3 === 1 ? 2.5 : 0.95; k.pole(V(x, Math.min(g(x, z), y) - 0.6, z), V(x, y + tall, z), 0.1, 0.085, DARK, WOOD, 7); this.solids.push({ x: TOWN.x + x, z: TOWN.z + z, r: 0.1, y0: TOWN.y + y - 1, y1: TOWN.y + y + tall }); if (tall > 1) { k.beam(V(x, y + 2.35, z), V(x, y + 2.35, z - s * 0.55), 0.05, 0.06, DARK); lantern(k, x, y + 1.82, z - s * 0.5, LAMPS[(n + i) % 4]); } const p = V(x, y + 0.82, z); if (prev[i]) { const a = prev[i], M = 6; k.tube(Array.from({ length: M + 1 }, (_, j) => { const t = j / M; return a.clone().lerp(p, t).add(V(0, -0.9 * t * (1 - t), 0)); }), 0.025, 0xc2a877, CLOTH, 4, false); } prev[i] = p; }
    // platform with a little shelter at the far end
    const px = x1 + 2.6, ps = 3.1; for (let x = px - ps; x < px + ps; x += 0.31) k.box(x + 0.15, y - 0.06, P.z, 0.28, 0.06, ps * 2, 0x8a6844); for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) { const X = px + a * (ps - 0.2), Z = P.z + c * (ps - 0.2); k.pole(V(X, g(X, Z) - 0.6, Z), V(X, y - 0.04, Z), 0.14, 0.13, DARK); }
    for (const a of [-1, 1]) for (const c of [-1, 1]) { const X = px + a * 1.9, Z = P.z + c * 1.9; k.pole(V(X, y, Z), V(X, y + 2.5, Z), 0.1, 0.09, TEAK); this.solids.push({ x: TOWN.x + X, z: TOWN.z + Z, r: 0.12, y0: TOWN.y + y - 1, y1: TOWN.y + y + 3 }); }
    for (let e = 0; e < 4; e++) { const a = (e * Math.PI) / 2, R = 2.7, f = (o) => (u, v) => { const r = lerp(0.04, R, v), q = (u * 2 - 1) * r; return V(px + q * Math.cos(a) + r * Math.sin(a), y + 2.45 + o + 1.9 * (0.45 * (1 - v) + 0.55 * (1 - v) ** 2) + 0.2 * Math.abs(u * 2 - 1) ** 4 * v, P.z - q * Math.sin(a) + r * Math.cos(a)); }; k.sheet(f(0), 8, 6, 0x8f7a48, THATCH, { uv: (u, v) => [(u * 2 - 1) * R * v, v * 3.2] }); k.sheet(f(-0.07), 4, 3, DARK, WOOD); } lantern(k, px, y + 1.95, P.z, 0xffc24a, 1.3); k.lathe(px, y + 4.3, P.z, [[0.1, 0], [0.12, 0.12], [0, 0.55]], 0xd9a032, GOLD, 8);
    for (const c of [-1, 1]) { k.box(px, y + 0.38, P.z + c * 1.95, 3.3, 0.07, 0.4, TEAK); for (const a of [-1.2, 1.2]) k.box(px + a, y, P.z + c * 1.95, 0.1, 0.4, 0.34, DARK); this.boxes.push(this.rect({ x: px, z: P.z + c * 1.95, rot: 0 }, 0, 0, 1.65, 0.2, y - 1, y + 0.43)); } basketOf(k, px + 2.5, y, P.z + 2.4, 0.32, null); jar(k, px + 2.4, y, P.z - 2.5, 0.3);
    const flat = { y0: P.y, y1: P.y, c: 1, s: 0, edge: 0 }; this.floors.push({ ...flat, x: TOWN.x + (x0 + x1) / 2, z: TOWN.z + P.z, hw: (x1 - x0) / 2 + 0.1, hd: hw + 0.05 }, { ...flat, x: TOWN.x + px, z: TOWN.z + P.z, hw: ps + 0.1, hd: ps + 0.05 });
    this.roofs.push(this.rect({ x: px, z: P.z, rot: 0 }, 0, 0, 2.5, 2.5, y + 2.4, y + 3.6)); this.pierX = [x0, x1, px + ps];
  }
  /** Long wooden boats tied up at the pier; they rock on the water. */
  moor() {
    const P = TOWN.pier, [, x1] = this.pierX; [[x1 - 9, P.z + P.half + 1.15, 0.03, 0x8f3a22, [0xe8b23a, 0xe0486a, 0x3f7a86]], [x1 - 17.5, P.z - P.half - 1.2, Math.PI - 0.04, 0x2f6a66, [0xf0e6d0, 0xe0486a, 0xe8b23a]], [x1 - 1.6, P.z - P.half - 2.9, 0.1, 0x6f4327, [0xc2392a, 0xf0e6d0, 0xe8b23a]]].forEach(([x, z, rot, c, silk], i) => {
      const k = new Kit(40 + i), L = 4.1, W = (t) => 0.72 * (1 - Math.abs(t) ** 2.6) ** 0.7 + 0.05, keel = (t) => -0.28 + 0.75 * Math.max(0, t) ** 3.4 + 0.28 * Math.max(0, -t) ** 4, rim = (t) => 0.3 + 1.15 * Math.max(0, t) ** 3 + 0.35 * Math.max(0, -t) ** 3; // bow towards +x
      const hull = (o) => (u, v) => { const t = u * 2 - 1, a = (v - 0.5) * Math.PI, w = W(t) - o; return V(t * L, lerp(rim(t), keel(t) + o, Math.cos(a) ** 0.55), Math.sin(a) * w); }; k.sheet(hull(0), 22, 10, (u, v) => (Math.abs(v - 0.5) > 0.4 ? c : 0x7a4a28), WOOD, { uv: (u, v) => [v * 2.4, u * 8] }); k.sheet(hull(0.05), 22, 8, 0x8a5c36, WOOD, { uv: (u, v) => [v * 2.4, u * 8] });
      for (const s of [1, -1]) k.tube(Array.from({ length: 19 }, (_, j) => { const t = (j / 18) * 1.98 - 0.99; return V(t * L, rim(t) + 0.02, s * W(t)); }), 0.04, c, WOOD, 5); for (const t of [-0.55, -0.18, 0.2, 0.52]) k.box(t * L, 0.14, 0, 0.34, 0.05, W(t) * 1.9, 0xa47a4b); k.tube([V(L * 0.93, 1.05, 0), V(L * 1.02, 1.5, 0), V(L * 1.09, 2.05, 0)], [0.09, 0.07, 0.03], c, WOOD, 6);
      silk.forEach((h, j) => { k.lathe(L * (1 + j * 0.022), 1.42 + j * 0.12, 0, [[0.1, 0], [0.13, 0.06], [0.1, 0.12]], h, CLOTH, 8); k.sheet((u, v) => V(L * (1 + j * 0.022) + 0.1 + v * 0.1, 1.45 + j * 0.12 - v * 0.75, (j - 1) * 0.09 + (u - 0.5) * 0.09), 1, 6, h, CLOTH, { sway: (p) => 0.08 * clamp01(1.6 - p.y) }); });
      if (i === 1) { basketOf(k, -0.4, 0.02, 0, 0.34, [0xc9dc5a, 0x8fb04a]); basketOf(k, 0.7, 0.02, 0.05, 0.32, [0xffb52e]); } if (i === 2) { k.pole(V(-2.6, 0.28, 0.3), V(2, 0.42, 0.34), 0.03, 0.03, 0xb59a5c, WOOD, 5); k.tube([V(-0.8, 0.02, 0), V(-0.1, 0.06, 0)], [0.28, 0.2], 0x8f9a8a, CLOTH, 7); }
      const m = k.mesh(this.mat); m.position.set(TOWN.x + x, 0.04, TOWN.z + z); m.rotation.y = rot; this.group.add(m); this.boats.push(m); this.boxes.push({ x: m.position.x, z: m.position.z, c: Math.cos(rot), s: Math.sin(rot), hw: L * 0.95, hd: 0.62, y0: -3, y1: 0.45 });
    });
  }
  update(dt) { this.t += dt; this.boats.forEach((m, i) => { const t = this.t + i * 2.1; m.position.y = 0.04 + 0.03 * Math.sin(t * 1.1); m.rotation.x = 0.035 * Math.sin(t * 0.9 + 1); m.rotation.z = 0.012 * Math.sin(t * 0.7); }); }
}
