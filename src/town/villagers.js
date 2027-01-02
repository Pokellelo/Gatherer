// The people of the village: same skeleton and animation as the hunter, simpler bodies, everyday clothes.
import * as THREE from 'three';
import { TOWN } from '../world/layout.js';
import { BONES, BONE_NAMES, M, Skin, creatureMaterial } from '../player/skin.js';
import { BASE, BASE as C } from '../player/outfits.js';
import * as W from '../player/clothes.js';
import { buildHead } from '../player/head.js';
import { Animator } from '../player/animator.js';
import { KITCHEN, GUEST, SEAT } from './kitchen.js';
import { mix, tint } from '../world/gatherables.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

let faces = 0; // each villager blinks in their own rhythm
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

const SKIN = ['#c98d62', '#b97c52', '#d6a67c', '#a66d47'], dim = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
/** A villager's clothes: short jacket, trousers or a woven tube skirt, sandals, and a shawl, hat or flowers. */
function clothe(s, o) {
  const C = { ...BASE, skin: o.skin, main: o.top, mainD: dim(o.top, 0.55), hem: o.trim, gold: o.trim, linen: o.trim, sash: o.sash, sashD: dim(o.sash, 0.6), legs: o.bottom }, from = s.p.length;
  W.base(s, o.bottom); W.bodice(s, C, { seams: [1.25], low: 0.98 }); W.collar(s, C, { high: 1.476, r: 0.061, open: 0.3 });
  for (const sd of [1, -1]) s.sheet([-1, 0, 1].map((u) => Array.from({ length: 12 }, (_, i) => { const y = lerp(0.985, 1.43, i / 11); return s.v(W.trunk(sd * 0.055 + u * 0.05, y, 0.0135 + 0.0012 * (1 - u * u)), o.trim, M.cloth, W.spineAt(y)); })));
  for (const y of [1.36, 1.28, 1.2, 1.12]) s.ball(W.trunk(0, y, 0.0165), { x: 0.013, y: 0.0042, z: 0.0035 }, C.mainD, M.cloth, W.spineAt(y), 5);
  if (!o.skirt) { W.skirt(s, C, { from: 0.1, to: TAU - 0.1, low: 0.84, pleats: 9, depth: 0.003, trim: null }); }
  W.sash(s, C, { low: 0.985, top: 1.045, edge: null });
  const V3 = s.p; for (let i = from; i < V3.length; i += 3) { const y = V3[i + 1], f = 1 + ((o.stout ?? 1) - 1) * smooth(1.42, 1.2, y); V3[i] *= f; V3[i + 2] *= f; }
  if (o.shawl) { // over the left shoulder, one end hanging behind
    const T = (a, y, q = 0.022) => W.trunk(a, y, q), P = [T(-1.35, 1.05), T(-0.75, 1.13, 0.024), T(-0.1, 1.25, 0.03), T(0.45, 1.36, 0.026), V(0.1, 1.468, 0.03), V(0.102, 1.476, -0.04), T(Math.PI - 0.6, 1.37, 0.022), T(Math.PI - 0.5, 1.24, 0.024), T(Math.PI - 0.42, 1.08, 0.03)];
    s.lock(P, (t) => [0.05 * lerp(0.62, 1, Math.abs(t - 0.52) * 2), 0.0065 + 0.002 * Math.sin(t * 40) ** 2], { col: o.sash, mat: M.cloth, n: 40, seg: 8, up: V(0, 0.3, 1), b: (t) => (t > 0.35 ? [['chest', 1]] : W.spineAt(lerp(1.05, 1.3, t / 0.35))) });
  }
  for (const sd of [1, -1]) {
    const n = sd > 0 ? 'L' : 'R', ft = `foot${n}`, tt = `toe${n}`, X = (x) => x * sd; W.arm(s, sd, o.skin, M.skin, 1.3); W.hand(s, C, sd, null); if (o.sleeve === 0) W.shortSleeve(s, C, sd, { cuff: o.trim }); else W.sleeve(s, C, sd, { col: o.top, from: 1.5, cuff: o.trim, end: 0.965, fat: 1.06 });
    W.bareLeg(s, C, sd); if (!o.skirt) W.trousers(s, C, sd, { col: o.bottom, loose: 1.15, low: 0.245 });
    const secs = [[-0.08, 0.024, 0.05, [[ft, 1]]], [-0.05, 0.034, 0.085, [[ft, 1]]], [0, 0.035, 0.085, [[ft, 1]]], [0.05, 0.04, 0.062, [[ft, 1]]], [0.095, 0.044, 0.046, [[ft, 0.4], [tt, 0.6]]], [0.135, 0.038, 0.036, [[tt, 1]]], [0.16, 0.018, 0.026, [[tt, 1]]]];
    const foot = (w, lo, hi, col, mat) => s.sheet(secs.map(([z, ww, hh, b]) => Array.from({ length: 11 }, (_, i) => { const q = ((i % 10) / 10) * TAU, sn = Math.sin(q), cs = Math.cos(q); return s.v(V(X(0.102) + sn * (ww + w), cs > 0 ? lerp(lo, hi ?? hh, cs) : lo - 0.012 * -cs, z * (1 + w * 2)), col, mat, b); }))); foot(0, 0.022, null, o.skin, M.skin); foot(0.007, 0.012, 0.022, C.leatherD, M.leather);
    s.lock([V(X(0.058), 0.03, 0.03), V(X(0.085), 0.072, 0.05), V(X(0.125), 0.07, 0.05), V(X(0.147), 0.03, 0.03)], () => [0.01, 0.004], { col: C.leather, mat: M.leather, b: [[ft, 1]], n: 6, seg: 5 });
  }
  if (o.skirt) { // a tube skirt shared between both legs, woven in bands with a broad hem
    const seg = 30, col = (c) => new THREE.Color(c), base = col(o.bottom), line = col(o.trim), hem = col(o.hem || o.sash), rows = [[0, base], [0.05, base], [0.12, base], [0.2, base], [0.2, line], [0.222, line], [0.222, base], [0.26, base], [0.26, line], [0.272, line], [0.272, base], [0.36, base], [0.46, base], [0.46, line], [0.482, line], [0.482, base], [0.52, base], [0.52, line], [0.532, line], [0.532, base], [0.62, base], [0.7, base], [0.76, base], [0.76, line], [0.782, line], [0.782, hem], [0.86, hem], [0.94, hem], [0.94, line], [0.962, line], [0.962, hem], [1, hem]];
    s.sheet(rows.map(([q, c]) => { const y = lerp(0.995, 0.2, q); return Array.from({ length: seg + 1 }, (_, i) => { const a = ((i % seg) / seg) * TAU, x = Math.sin(a), z = Math.cos(a), wl = smooth(-0.7, 0.7, x), kn = smooth(0.6, 0.4, y), hi = smooth(0.8, 0.97, y), e = 1 - hi * 0.9, r = 1 + 0.012 * Math.sin(a * 7) * smooth(0.1, 0.6, q); return s.v(V(x * lerp(0.168, 0.196, smooth(0, 0.3, q)) * r, y, (z * lerp(0.126, 0.152, q) + 0.01 * q) * r), c, M.cloth, [['hips', hi * 0.9 + 0.001], [`thigh${wl > 0.5 ? 'L' : 'R'}`, Math.max(wl, 1 - wl) * (1 - kn) * e + 1e-4], [`thigh${wl > 0.5 ? 'R' : 'L'}`, Math.min(wl, 1 - wl) * (1 - kn) * e + 1e-4], [wl > 0.5 ? 'shinL' : 'shinR', kn * e + 1e-4]]); }); }));
  }
}
function hat(s, o) {
  const H = [['head', 1]], y = 1.705;
  if (o.hat === 'cone') { s.loft([[0.0, 0.245], [0.012, 0.248], [0.05, 0.185], [0.1, 0.115], [0.145, 0.055], [0.172, 0.004]].map(([h, r]) => ({ c: [0, y + h, -0.005], rx: r, rz: r, b: H, ty: -0.12 })), { seg: 26, col: '#c9ab6a', mat: M.wicker }); s.loft([[0.002, 0.244], [0.05, 0.12], [0.075, 0.03]].map(([h, r]) => ({ c: [0, y + h, -0.005], rx: r, rz: r, b: H, ty: -0.12 })), { seg: 20, col: '#7d6236', mat: M.wicker }); }
  if (o.hat === 'wrap') { // a cloth wound round the head, crossed above the brow
    s.loft([[1.668, 0.096, 0.11], [1.69, 0.1, 0.115], [1.715, 0.097, 0.112], [1.74, 0.083, 0.097], [1.76, 0.055, 0.066], [1.77, 0.004, 0.005]].map(([h, a, b]) => ({ c: [0, h, 0.006], rx: a, rz: b, b: H, ty: 0.1 })), { seg: 26, col: o.sash, mat: M.cloth });
    for (const [k, c] of [[1, o.trim], [-1, o.sash]]) s.lock(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return V(Math.sin(a) * 0.1, 1.692 + 0.016 * k * Math.sin(a) + 0.012 * Math.cos(a), Math.cos(a) * 0.117 + 0.006); }), (t) => [0.0165 + 0.002 * Math.sin(t * 50), 0.0085], { col: c, mat: M.cloth, b: H, n: 44, seg: 7, up: V(0, 0, 1) });
  }
  if (o.bun) { s.ball(V(0, 1.738, -0.088), { x: 0.046, y: 0.043, z: 0.042 }, o.hair, M.hair, H, 9); s.disc(V(0, 1.735, -0.052), V(0, 0.3, 1), 0.032, 0.006, C.brass, M.brass, H, 10, 0.004); for (const [x, yy, z, c] of [[0.045, 1.742, -0.052, '#f4efe2'], [0.062, 1.728, -0.045, '#e0486a'], [0.058, 1.752, -0.066, '#f0b030']]) { s.ball(V(x, yy, z), 0.006, '#f2c33c', M.cloth, H, 4); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; s.ball(V(x + 0.005, yy + Math.cos(a) * 0.0105, z + Math.sin(a) * 0.0105), { x: 0.0045, y: 0.0075, z: 0.0075 }, c, M.cloth, H, 4); } } }
}

/** The way to a front door and through it: the last step is taken inside, where nobody sees them any more. */
const DOOR = { west: [[-26, -12], [-25.6, -13.2], [-27.3, -16.2, 1]], south: [[-25, 12], [-24, 16.3], [-25.9, 18.9, 1]], garden: [[-5.9, 28], [-6.7, 31.2, 1]], lane: [[6.6, 28.3], [7.2, 31.5, 1]], square: [[14.6, 10.7], [17.1, 12.5, 1]], east: [[28.6, -17.3], [31.6, -18.5, 1]] };
const NORTH = (x) => [[x, -9.5], ...DOOR.west], SOUTH = (x) => [[x, 9.5], ...DOOR.south];
// hours: when they come out and when they go in. exit: where a walker leaves the usual round to go home.
const FOLK = [ // at / path are metres from the centre of the village
  { at: [-25.5, -6.9], yaw: 0, hours: [5.75, 23.05], way: NORTH(-25.5), tall: 0.95, look: { skirt: true, top: '#a83a5c', bottom: '#4a2338', trim: '#e3b85a', sash: '#e3b85a', hat: 'cone', bun: true, sleeve: 0 } },
  { at: [-20.5, -7], yaw: 0, hours: [5.8, 23.1], way: NORTH(-20.5), tall: 1, look: { top: '#274a6b', bottom: '#1d2c40', trim: '#c9d2d8', sash: '#b8402c', stout: 1.12 } },
  { at: [-15.5, -6.9], yaw: 0, hours: [5.7, 23.02], way: NORTH(-15.5), tall: 0.94, look: { skirt: true, top: '#5f8a4a', bottom: '#6b2f24', trim: '#f0dca8', sash: '#d98a2c', hat: 'wrap', stout: 1.08 } },
  { at: [-20.5, 7], yaw: Math.PI, hours: [5.85, 23.08], way: SOUTH(-20.5), tall: 0.97, look: { top: '#c8a24e', bottom: '#4a3a2c', trim: '#6b3a22', sash: '#3f7a86', hat: 'cone', sleeve: 0 } },
  { at: [-25.5, 6.9], yaw: Math.PI, hours: [5.72, 23.15], way: SOUTH(-25.5), tall: 0.93, look: { skirt: true, shawl: true, top: '#2f6f6a', bottom: '#5a2340', trim: '#f0c860', sash: '#c8452f', bun: true } },
  { at: [11.4, 15.2], yaw: 2.9, hours: [6.6, 21.8], way: [[12.7, 12.3], ...DOOR.square], tall: 1.02, look: { top: '#3c5a46', bottom: '#2b2a26', trim: '#d9a032', sash: '#8f2c20', stout: 1.1, hat: 'wrap' } },
  { spot: 'board', side: 2.5, grey: true, seer: true, tall: 0.93, look: { shawl: true, top: '#56707f', bottom: '#3b3630', trim: '#dfe6e8', sash: '#8fa9b5', hat: 'cone' } }, // tells the weather
  { spot: 'rest', side: -1.5, tall: 0.96, look: { skirt: true, shawl: true, top: '#efe4cf', bottom: '#2f5f6a', trim: '#d9a032', sash: '#c8553a', bun: true, sleeve: 0 } },
  { path: [[-29, 1.2], [-12, -1], [1, -3], [1.6, -15], [0.4, -3], [-12, 1.2]], hours: [6.1, 20.6], exit: 0, way: [[-29.5, -4], [-29.5, -10], ...DOOR.west], speed: 1.1, rest: 5, tall: 0.97, look: { skirt: true, shawl: true, top: '#7a4a8a', bottom: '#3a2450', trim: '#e9c9d8', sash: '#e0a23a', bun: true } },
  { path: [[3, 1.5], [22, 0.6], [44, 0], [70, 0.5], [90, 0.3], [70, -0.4], [44, 0], [20, -0.8]], hours: [5.5, 20.2], exit: 7, way: [[23, -3.5], [24.5, -8.5], [28, -14.5], ...DOOR.east], speed: 1.25, rest: 9, tall: 1.03, look: { top: '#31506e', bottom: '#57432e', trim: '#1e2c3a', sash: '#c23a2a', hat: 'cone', sleeve: 0 } },
  { path: [[-2, 3], [-6, 0], [-4, -6], [3, -8], [6, -3], [1, 4], [0, 16], [0.5, 8]], hours: [6.8, 19.3], exit: 6, way: [[0.3, 25.5], ...DOOR.lane], speed: 2.9, rest: 2.2, tall: 0.68, kid: true, look: { top: '#e08a2c', bottom: '#2f5f7a', trim: '#f4e8c8', sash: '#f4e8c8', sleeve: 0 } },
  { at: [KITCHEN.x + 0.5, KITCHEN.z - 1.62], yaw: 0, act: 'stir', hours: [6.05, 22.9], way: [[KITCHEN.x - 1.85, KITCHEN.z - 1.6], [KITCHEN.x - 2.4, KITCHEN.z - 0.3], [KITCHEN.x - 3.9, KITCHEN.z - 0.6], [29.4, -12.4], ...DOOR.east], tall: 0.98, look: { top: '#c9582e', bottom: '#3a2a24', trim: '#f0dca8', sash: '#f0e6d0', stout: 1.16, hat: 'wrap', sleeve: 0 } },
  { at: [KITCHEN.x + GUEST[0], KITCHEN.z + GUEST[1]], yaw: Math.PI / 2, sit: SEAT.top - 0.3, hours: [11.2, 14.6], more: [17.6, 21.9], way: [[KITCHEN.x - 2.3, KITCHEN.z + 1.75], [KITCHEN.x - 1, KITCHEN.z + 2.9], [26, -3.6], [23.5, -2.5], [14.6, 8], ...DOOR.square], tall: 0.97, look: { skirt: true, top: '#3f6f9a', bottom: '#4a2a50', trim: '#e9d8b0', sash: '#d9802c', bun: true } },
  { at: [-15.6, 27.2], yaw: -0.7, work: true, hours: [6.3, 18.4], way: [[-12, 25.4], [-8, 25.9], ...DOOR.garden], tall: 0.98, look: { top: '#6f7f8e', bottom: '#3a342c', trim: '#2c343c', sash: '#a8622c', hat: 'cone' } },
];

class Villager {
  constructor(d, i, world, material) {
    this.d = d; this.world = world; this.r = 0.26 * Math.max(0.8, d.tall); const s = new Skin(), look = { skin: SKIN[i % 4], hair: d.grey ? '#9a9a98' : '#1d1715', ...d.look };
    buildHead(s, { skin: look.skin, brow: '#2a1d18', hair: look.hair, hairD: '#0d0908', hairL: '#2b211d', lash: '#1a0f0c', iris: '#6b3f22', arch: 0.0045, smile: 0.0017, plain: true, seed: faces++ }); clothe(s, look); hat(s, look);
    const bones = {}, list = []; for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
    const mesh = new THREE.SkinnedMesh(s.geometry(), material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const root = (this.root = new THREE.Group()); root.add(bones.hips, mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
    root.scale.setScalar(d.tall); if (d.kid) bones.head.scale.setScalar(1.55);
    this.anim = new Animator({ root, mesh, bones }); this.anim.springs = []; this.anim.t = i * 7.3; this.speed = 0; this.turn = 0; this.wait = i; this.leg = 0; this.greet = 0; this.cool = 0; this.skip = 0;
    let x, z, yaw = d.yaw || 0; if (d.spot) { const q = world.landmarks.town.spots[d.spot], c = q.c, sn = q.s; x = q.x + d.side * c - 0.55 * sn; z = q.z - d.side * sn - 0.55 * c; yaw = Math.atan2(sn, c); } else { const [u, v] = d.at || d.path[0]; x = TOWN.x + u; z = TOWN.z + v; }
    if (d.act === 'stir') { const P = [tint(new THREE.CylinderGeometry(0.008, 0.009, 0.52, 7).translate(0, 0.2, 0), () => '#8a5f34'), tint(new THREE.SphereGeometry(0.042, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.8, 1).translate(0, -0.07, 0), () => '#a9b0b4')]; this.ladle = P.map((g) => { const m = new THREE.Mesh(g, world.landmarks.town.ware); m.castShadow = true; m.frustumCulled = false; root.add(m); return m; }); void mix; }
    this.home = yaw; this.yaw = yaw; this.pos = V(x, world.ground(x, z), z); this.seat = this.pos.clone(); this.inside = false; this.trek = null; this.stale = true; this.place();
  }
  /** At home at this hour? */
  off(h) { const q = this.d.hours, m = this.d.more; return !!q && ((this.d.path && this.world.weather?.rain > 0.5) || h < q[0] || h >= q[1]) && !(m && h >= m[0] && h < m[1]); }
  /** Puts them where they belong at hour h. For times when nobody was watching. */
  settle(h) { const d = this.d; this.trek = null; this.stale = false; this.speed = 0; this.inside = this.off(h); if (this.inside || !d.hours) return; if (d.path) this.leg = d.exit; const [u, v] = d.at || d.path[d.exit]; this.pos.set(TOWN.x + u, 0, TOWN.z + v); this.pos.y = this.world.ground(this.pos.x, this.pos.z); this.yaw = this.home; this.wait = Math.random() * 4; this.place(); }
  place() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  update(dt, player, others, hour) {
    const p = this.pos, t = player.pos, d = this.d, dx = t.x - p.x, dz = t.z - p.z, far = Math.hypot(dx, dz); if (far > 170) { this.stale = true; this.root.visible = false; return; }
    if (this.stale) this.settle(hour); const off = this.off(hour);
    if (!this.trek && off !== this.inside && (this.inside || !d.path || this.leg % d.path.length === d.exit)) { this.trek = off ? d.way.map((q) => q) : [...d.way.slice(0, -1).reverse(), d.at || d.path[d.exit]]; this.wait = 0; if (!off) { const [u, v] = d.way.at(-1); p.set(TOWN.x + u, 0, TOWN.z + v); p.y = this.world.ground(p.x, p.z); this.through = true; this.inside = false; if (d.path) this.leg = d.exit; } }
    this.root.visible = !this.inside; if (this.inside) return; const T = this.trek, busy = d.work && !T;
    this.skip += dt; if (far > 45 && this.skip < 0.05) return; dt = this.skip; this.skip = 0; const seated = d.sit && !T; // distant people move at a lower rate
    this.cool -= dt; const before = this.yaw, near = far < 3.6 && Math.abs(t.y - p.y) < 2, to = Math.atan2(dx, dz); let want = 0, face = this.home;
    if (near && this.cool < 0 && !busy && !seated && (player.mount ? player.mount.speed : player.speed) < 5.5) { this.greet = 1.9; this.cool = 45; }
    this.greet = Math.max(0, this.greet - dt);
    if (T || d.path) {
      const [u, v, door] = T ? T[0] : d.path[(this.leg + 1) % d.path.length], gx = TOWN.x + u - p.x, gz = TOWN.z + v - p.z, gd = Math.hypot(gx, gz); face = Math.atan2(gx, gz);
      if (this.wait > 0) { this.wait -= dt; face = this.yaw; } else if (gd < 0.5) { if (T) { this.through = !!door; T.shift(); if (!T.length) { this.trek = null; if (door) { this.inside = true; this.speed = 0; } } } else { this.leg = (this.leg + 1) % d.path.length; this.wait = this.leg % 3 || off ? 0 : d.rest * (0.6 + Math.random() * 0.8); } } else want = T ? Math.min(2.2, d.speed || 1.15) : d.speed; this.through = !!door || (this.through && !!T) || (!!d.sit && !!T && T.length < 2);
      const ahead = (x, z, r) => { const ax = x - p.x, az = z - p.z, l = Math.hypot(ax, az); return l < r && Math.cos(Math.atan2(ax, az) - face) > 0.35; };
      if (want && (ahead(t.x, t.z, 1.3) || (this.pet && ahead(this.pet.pos.x, this.pet.pos.z, 1.9)) || others.some((o) => o !== this && ahead(o.pos.x, o.pos.z, 0.8)))) { this.held = (this.held || 0) + dt; if (this.held < 3) want = 0; else face += 0.9; } else this.held = 0;
      if (this.greet) { want = 0; face = to; }
      if (d.sit && !this.trek && !this.inside) { p.x = TOWN.x + d.at[0]; p.z = TOWN.z + d.at[1]; }
    } else if (this.greet || (near && !busy && !seated)) face = this.home + clamp(wrapAngle(to - this.home), -1.1, 1.1);
    this.yaw += clamp(wrapAngle(face - this.yaw) * 6, -3.5, 3.5) * dt; this.speed += clamp(want - this.speed, -5 * dt, 3 * dt);
    if (this.speed > 0.01) { p.x += Math.sin(this.yaw) * this.speed * dt; p.z += Math.cos(this.yaw) * this.speed * dt; if (!this.through) this.world.landmarks.collide(p, this.r); } const g = this.world.ground(p.x, p.z, p.y + 0.4); p.y += (g - p.y) * damp(14, dt);
    this.turn += (wrapAngle(this.yaw - before) / Math.max(dt, 1e-3) - this.turn) * damp(8, dt); this.place(); const k = this.d.tall; let ly = wrapAngle(to - this.yaw); if (far > 7 || Math.abs(ly) > 1.7) ly = 0;
    this.anim.update(dt, { speed: this.speed / k, accelF: 0, turn: this.turn, grounded: true, vy: 0, gather: busy ? { t: this.anim.t * 0.55, h: 0.18, reach: 0.5 } : d.act && !T && !this.greet ? { t: this.anim.t * 0.42, act: d.act } : null, sit: seated ? { h: d.sit } : null, eat: seated ? { act: 'scoop', c: clamp((this.anim.t * 0.5) % 2.4, 0, 1), on: true } : null, swimming: false, tired: false, lookYaw: busy ? 0 : ly, lookPitch: 0, wai: this.greet > 0.25 }, busy || far > 25 ? () => p.y : (x, z) => this.world.ground(x, z, p.y + 0.4));
    if (this.ladle) { const B = this.anim.bones, a = this.root.worldToLocal(B.handR.localToWorld(V(0, -0.07, 0.02))), on = this.anim.w.gather > 0.4; for (const m of this.ladle) { m.visible = on; m.position.copy(a).add(V(0.02, -0.14, 0.03)); m.rotation.set(-0.35, 0, 0.25); } }
  }
}

export class Villagers {
  constructor(world) {
    this.group = new THREE.Group(); const { material } = creatureMaterial(world.env, true); this.list = FOLK.map((d, i) => new Villager(d, i, world, material)); this.list.forEach((v) => this.group.add(v.root)); this.world = world;
  }
  /** After a night's sleep everybody is where the hour wants them. */
  settle() { for (const v of this.list) v.stale = true; }
  update(dt, player, pet, hour) {
    const away = Math.hypot(player.pos.x - TOWN.x, player.pos.z - TOWN.z) > 260; this.group.visible = !away; if (away) { this.settle(); return; }
    for (const v of this.list) { v.pet = pet; v.update(dt, player, this.list, hour); }
  }
  /** The cook greets whoever has ordered. */
  serve() { const c = this.list.find((v) => v.d.act === 'stir'); if (c && !c.inside && !c.trek) { c.greet = 1.8; c.cool = 45; } }
  /** People are solid: ease the walker round them. */
  block(p, rad = 0.28) { for (const v of this.list) { if (v.inside) continue; const dx = p.x - v.pos.x, dz = p.z - v.pos.z, m = v.r + rad, q = dx * dx + dz * dz; if (q < m * m && q > 1e-8 && Math.abs(p.y - v.pos.y) < 1.6) { const d = Math.sqrt(q); p.x = v.pos.x + (dx / d) * m; p.z = v.pos.z + (dz / d) * m; } } }
}
