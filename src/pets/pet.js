// A companion: follows the hunter's trail, carries things, gets hungry and hurt, and can be ridden once grown.
import * as THREE from 'three';
import { Walker, fallDamage } from '../core/walker.js';
import { SPECIES, STAGES } from './species.js';
import { QuadRig } from './rig.js';
import { Basket, slotsFor } from '../player/basket.js';
import { PLAY, HOME } from '../world/layout.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const sum = (inv) => Object.values(inv).reduce((a, b) => a + b, 0);

/** What it can be told to do: the line shown while it does so, and the button text. */
export const ORDERS = { follow: ['', 'Follow'], stay: ['is waiting', 'Stay'], wander: ['is roaming', 'Wander'], lure: ['is making noise', 'Lure'] };
const LURE = 40, CALL = 1.7; // seconds a lure lasts, seconds between calls
const YARD = [-4, 15, 0.8, 7.4], HAY = 0.4; // free ground in front of the shelter at home (x0, x1, z0, z1 from its centre); food per second from the trough

export class Pet extends Walker {
  /** save: whatever data() returned earlier, or just { species }. */
  constructor(world, save) {
    const sp = SPECIES[save.species]; super(world, sp); this.sp = sp; this.species = save.species;
    this.name = save.name || sp.pet; this.growth = clamp(save.growth ?? 1, 0, 1); this.food = clamp(save.food ?? 85, 0, 100); this.inv = { ...save.inv }; this.health = Math.min(save.health ?? Infinity, this.maxHealth);
    const m = sp.build(world.env); this.model = m.root; this.seat = m.seat; this.tack = m.tack; this.bare = m.bare; this.damage = m.damage; this.bones = m.bones; this.rig = new QuadRig(m);
    this.load = new Basket(m.packs.bone, m.packs.shapes.map((s) => slotsFor(s, m.packs.origin, { inset: 0.045, each: m.packs.each, layers: 0.16 })).reduce((a, b) => a.flatMap((x, i) => [x, b[i]]))); this.load.group.visible = true;
    this.crumbs = []; this.moving = false; this.rider = null; this.turn = 0; this.stuck = 0; this.idle = 0; this.safe = 99; this.hit = 0; this.down = this.health <= 0;
    this.order = ORDERS[save.order] && save.order !== 'lure' ? save.order : 'follow'; this.post = Array.isArray(save.post) && save.post.every(Number.isFinite) ? save.post : null; this.home = !!save.home; if (!this.post) this.order = 'follow'; if (this.home) this.lodge(); this.noise = 0; // noise: how far its calls carry right now, in metres
    this.applyGrowth(); this.load.fill(this.inv);
  }
  data() { const { species, name, growth, food, health, inv, order, home } = this; return { species, name, growth, food, health, inv, home, order: order === 'lure' ? 'follow' : order, post: this.post }; }
  /** Left at the shelter at home: it roams the yard, eats hay and rests until somebody takes it along. */
  lodge() { this.order = 'wander'; this.home = true; this.post = [HOME.x + 7, HOME.z + 4]; this.goal = null; this.rests = 1; this.mark = null; this.crumbs.length = 0; this.called = this.moving = false; this.noise = 0; }

  // --- stats, all derived from growth ----------------------------------------------------------
  by(pair) { return lerp(pair[0], pair[1], this.growth); }
  get maxHealth() { return Math.round(this.by(this.sp.health)); }
  get capacity() { return Math.round(this.by(this.sp.carry)); }
  get carried() { return sum(this.inv); }
  /** Top speed right now; hunger and injuries slow it down. */
  get top() { return this.by(this.sp.speed) * (this.food <= 0 ? 0.55 : lerp(0.8, 1, smooth(0, 30, this.food))) * lerp(0.6, 1, smooth(0, 0.45, this.health / this.maxHealth)); }
  get stage() { return STAGES.find(([g]) => this.growth < g)[1]; }
  get rideable() { return this.growth >= this.sp.ride && !this.down; }
  /** Returns true when it reaches a new stage. */
  grow(amount) { const was = this.stage, ride = this.rideable, k = this.health / this.maxHealth; this.growth = clamp(this.growth + amount, 0, 1); this.health = k * this.maxHealth; this.applyGrowth(); if (this.stage === was) return false; this.events.push(!ride && this.rideable ? 'ridable' : 'stage'); return true; }
  applyGrowth() {
    const s = this.by(this.sp.size); this.model.scale.setScalar(s); this.bones.head.scale.setScalar(lerp(1.3, 1, this.growth)); this.radius = this.sp.radius * s; this.float = this.sp.float * s;
    this.tack.visible = this.load.group.visible = this.growth >= this.sp.ride; if (this.bare) this.bare.visible = !this.tack.visible;
  }
  feed(item) { this.food = Math.min(100, this.food + item.food * (item.kind === this.sp.likes ? 1.5 : 1)); this.health = Math.min(this.maxHealth, this.health + item.food * 0.5); this.sniffT = 1.6; }
  hurt(n) {
    if (n <= 0 || this.down) return; this.health = Math.max(0, this.health - n); this.hit = 1; this.safe = 0; this.events.push('hurt');
    if (!this.health) { this.down = true; this.events.push('down'); }
  }
  /** Put one unit in or take one out; the panniers show it. */
  put(id) { this.inv[id] = (this.inv[id] || 0) + 1; this.load.add(id); }
  take(id) { if (--this.inv[id] <= 0) delete this.inv[id]; this.load.remove(id, this.inv[id] || 0); }
  get room() { return this.capacity - this.carried; }

  live(dt) {
    const work = this.rider ? (this.sprinting ? 3.2 : 1.5) : this.order === 'lure' ? 5 : 1; this.food = Math.max(0, this.food - dt * this.sp.hunger * work); this.safe += dt; this.hit = Math.max(0, this.hit - dt * 2.4);
    if (this.home) { this.food = Math.min(100, this.food + dt * HAY); this.health = Math.min(this.maxHealth, this.health + dt * 3); }
    if (this.food <= 0) this.health = Math.max(Math.min(this.health, this.maxHealth * 0.25), this.health - dt * 0.6);
    else if (this.safe > 7) this.health = Math.min(this.maxHealth, this.health + dt * (this.food > 40 ? 2.6 : 1.3));
    if (this.growth < 1 && !this.down && (this.age = (this.age || 0) + dt) > 2) { this.grow(this.age * this.sp.grow * smooth(0, 50, this.food)); this.age = 0; }
    if (this.down && this.health > this.maxHealth * 0.25) { this.down = false; this.events.push('up'); }
    const u = this.damage; u.uHurt.value += (1 - this.health / this.maxHealth - u.uHurt.value) * damp(5, dt); u.uHit.value = this.hit * this.hit;
  }
  onLand(v) { this.rig.land(v); const d = fallDamage(v); if (d) { this.hurt(d * 0.7); this.rider?.hurt(d * 0.45); } }

  // --- ridden -----------------------------------------------------------------------------------
  drive(dt, input, camYaw) {
    const w = this.world, mag = Math.hypot(input.move.x, input.move.y), prev = this.yaw; let target = 0; this.sprinting = false; this.depth = w.data.waterLevel(this.pos.x, this.pos.z) - w.ground(this.pos.x, this.pos.z, this.pos.y);
    if (mag > 0.05) {
      const diff = wrapAngle(camYaw + Math.atan2(input.move.x, -input.move.y) - this.yaw), rate = lerp(4.2, 2.1, smooth(2, 11, this.speed));
      this.yaw += clamp(diff * 7, -rate, rate) * dt; this.sprinting = !!input.sprint && mag > 0.5 && !this.swimming;
      target = this.swimming ? this.by(this.sp.swim) : this.sprinting ? this.top : Math.min(this.top, this.by(this.sp.trot) * Math.min(1, mag / 0.9)); target *= 1 - 0.6 * smooth(0.7, 2.6, Math.abs(diff)); target = this.terrain(target);
    }
    if (input.hit('dodge') && this.grounded && !this.swimming) { this.grounded = false; this.vy = this.sp.jump; this.pos.y += 0.02; this.events.push('leap'); }
    this.go(dt, target, this.grounded ? 9 : this.swimming ? 5 : 2, 14); this.finish(dt, prev, 0);
  }
  terrain(v) {
    const w = this.world, p = this.pos; if (!this.grounded || this.swimming || w.landmarks.walkHeight(p.x, p.z) !== null) return v; const g = w.data.gradient(p.x, p.z, this.g), up = g.x * Math.sin(this.yaw) + g.y * Math.cos(this.yaw);
    return v * (up > 0 ? 1 - 0.55 * smooth(0.3, 1.2, up) : 1) * (1 - 0.4 * smooth(0.1, 0.6, this.depth));
  }
  go(dt, target, acc, dec) { this.speed += clamp(target - this.speed, -dec * dt, acc * dt); this.step(Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt); this.settle(dt); }
  finish(dt, prevYaw, lookYaw) {
    this.turn += (wrapAngle(this.yaw - prevYaw) / Math.max(dt, 1e-3) - this.turn) * damp(10, dt); this.sniffT = Math.max(0, (this.sniffT || 0) - dt); this.live(dt); this.load.update(dt);
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
    this.rig.update(dt, { speed: this.speed, turn: this.turn, grounded: this.grounded, vy: this.vy, swimming: this.swimming, lie: this.down || (!this.rider && this.idle > 14), sniff: this.sniffT > 0 || (!this.rider && this.idle > 2 && Math.sin(this.idle * 0.7) > 0.45), lookYaw }, (x, z) => this.world.ground(x, z, this.pos.y + 0.6));
    if (this.rig.footfall) this.events.push('step');
  }

  // --- on its own feet --------------------------------------------------------------------------
  /** yaw: the way the hunter is looking, where a lure runs off to. */
  command(order, yaw = this.yaw) {
    const p = this.pos; this.order = order; this.home = false; this.post = order === 'follow' ? null : [p.x, p.z]; this.goal = null; this.rests = 0; this.mark = null; this.crumbs.length = 0; this.idle = 0; this.moving = this.called = order === 'follow'; this.noise = 0;
    if (order === 'lure') { this.lureT = 0; this.callT = 0.5; this.lap = 0; for (const d of [46, 36, 27, 18, 10]) for (const a of [0, 0.3, -0.3, 0.7, -0.7]) { const x = p.x + Math.sin(yaw + a) * d, z = p.z + Math.cos(yaw + a) * d; if (this.open(x, z)) { this.post = [x, z]; return; } } }
  }
  /** Dry, fairly level ground. */
  open(x, z) { const d = this.world.data; return Math.max(Math.abs(x), Math.abs(z)) < PLAY - 5 && d.height(x, z) > d.waterLevel(x, z) + 0.15 && d.slope(x, z) < 0.6; }
  /** One frame of whatever it was told to do. */
  act(dt, player, camYaw) { if (this.order === 'follow' || this.down) { this.noise = 0; this.follow(dt, player, camYaw); } else this.errand(dt, player); }
  errand(dt, player) {
    const p = this.pos, prev = this.yaw, w = this.world, dx = player.pos.x - p.x, dz = player.pos.z - p.z; let target = 0, look = wrapAngle(Math.atan2(dx, dz) - this.yaw); if (Math.hypot(dx, dz) > 14 || Math.abs(look) > 2.2) look = 0;
    this.depth = w.data.waterLevel(p.x, p.z) - w.ground(p.x, p.z, p.y); this.sprinting = false; this.noise = 0;
    if (this.order === 'lure') {
      this.lureT += dt; this.noise = this.by([32, 70]); if ((this.callT -= dt) <= 0) { this.callT = CALL; this.events.push('call'); } look = 0;
      if (this.lureT > LURE || this.food < 3) { this.events.push('spent'); this.command('follow'); }
    }
    if (this.order === 'stay') { const d = Math.hypot(this.post[0] - p.x, this.post[1] - p.z); if (d > 2.5 && !this.goal) this.goal = [...this.post]; } // nudged or washed away: walk back
    else if (this.home) { if (!this.goal && (this.rests -= dt) <= 0) this.goal = [HOME.x + lerp(YARD[0], YARD[1], Math.random()), HOME.z + lerp(YARD[2], YARD[3], Math.random())]; } else if (!this.goal && (this.rests -= dt) <= 0 && this.order !== 'follow') for (let i = 0; i < 12 && !this.goal; i++) {
      const lure = this.order === 'lure', a = lure ? (this.lap += 0.75 + Math.random() * 0.3) : Math.random() * 6.283, r = lure ? 9 + Math.random() * 7 : 3 + Math.random() * 15, x = this.post[0] + Math.sin(a) * r, z = this.post[1] + Math.cos(a) * r; if (this.open(x, z)) this.goal = [x, z];
    }
    if (this.goal) {
      const gx = this.goal[0] - p.x, gz = this.goal[1] - p.z, d = Math.hypot(gx, gz), diff = wrapAngle(Math.atan2(gx, gz) - this.yaw), lure = this.order === 'lure'; this.yaw += clamp(diff * 5, -3.4, 3.4) * dt; look = 0; this.idle = 0;
      target = this.terrain(Math.min(this.swimming ? this.by(this.sp.swim) : this.top, lure ? this.top * 0.86 : this.by([1.1, 1.9])) * (1 - 0.75 * smooth(0.6, 2, Math.abs(diff))));
      this.mark = this.mark || { x: p.x, z: p.z, t: 0 }; this.mark.t += dt; if (Math.hypot(this.mark.x - p.x, this.mark.z - p.z) > 0.9) this.mark = null;
      if (d < (lure ? 3 : 0.9) || this.mark?.t > 1.8) { this.goal = null; this.mark = null; this.rests = lure ? 0 : (this.home ? 4 : 2) + Math.random() * (this.home ? 16 : 7); if (!lure) this.sniffT = 1.5; }
    } else this.idle += dt;
    this.go(dt, target, 11, 16); this.finish(dt, prev, clamp(look, -0.9, 0.9) * 0.8);
  }
  /** Follow the hunter: straight when close, along their footprints when far, and catch up out of sight if lost. */
  follow(dt, player, camYaw) {
    const p = this.pos, t = player.pos, prev = this.yaw, d = Math.hypot(t.x - p.x, t.z - p.z), c = this.crumbs, last = c[c.length - 1];
    if (!last || Math.hypot(last[0] - t.x, last[1] - t.z) > 1.6) { c.push([t.x, t.z]); if (c.length > 90) c.shift(); }
    for (let i = c.length - 1; i >= 0; i--) if (Math.hypot(c[i][0] - p.x, c[i][1] - p.z) < 2.2) { c.splice(0, i + 1); break; }
    this.depth = this.world.data.waterLevel(p.x, p.z) - this.world.ground(p.x, p.z, p.y); this.sprinting = false;
    const aloft = player.state === 'climb'; if (aloft) { c.length = 0; this.moving = this.called = false; } // waits below while the hunter climbs
    else if (this.down) this.moving = this.called = false; else if (d > 5.2) this.moving = true; else if (d < (this.called ? 2.1 : 2.9)) this.moving = this.called = false;
    let target = 0, look = wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - this.yaw);
    if (this.moving) {
      const g = d > 9 && c.length ? c[0] : [t.x, t.z], diff = wrapAngle(Math.atan2(g[0] - p.x, g[1] - p.z) - this.yaw); this.yaw += clamp(diff * 5, -3.6, 3.6) * dt;
      target = d < 6 ? Math.max(1.7, player.speed) : Math.max(player.speed * 1.1 + (d - 6) * 0.55, 3); target = this.terrain(Math.min(this.swimming ? this.by(this.sp.swim) : this.top, target) * (1 - 0.7 * smooth(0.8, 2.4, Math.abs(diff)))); look = 0; this.idle = 0;
      this.mark = this.mark || { x: p.x, z: p.z, t: 0 }; this.mark.t += dt; if (Math.hypot(this.mark.x - p.x, this.mark.z - p.z) > 1.2) this.mark = null; else if (this.mark.t > 2.6) { this.mark = null; if (d > 7) this.near(player, camYaw); }
    } else { this.idle += dt; this.mark = null; }
    if (d > 75 && !aloft) this.near(player, camYaw);
    this.go(dt, target, 11, 16); this.finish(dt, prev, Math.abs(look) < 2.2 ? clamp(look, -0.9, 0.9) * 0.8 : 0);
  }
  /** Run to a bait and eat it. Returns what happened: 'ate', 'full', 'lost' or nothing while on the way. */
  seek(dt, bait) {
    const p = this.pos, prev = this.yaw, s = this.model.scale.x, dx = bait.p.x - p.x, dz = bait.p.z - p.z, d = Math.hypot(dx, dz), reach = 1.45 * s, diff = wrapAngle(Math.atan2(dx, dz) - this.yaw);
    if (this.bait !== bait) { this.bait = bait; this.seekT = 0; this.near0 = d; this.sniffed = 0; } this.seekT += dt; if (d < this.near0 - 0.5) { this.near0 = d; this.seekT = 0; }
    this.depth = this.world.data.waterLevel(p.x, p.z) - this.world.ground(p.x, p.z, p.y); this.sprinting = false; this.idle = 0; this.moving = false; let out = null;
    this.yaw += clamp(diff * 5, -3.8, 3.8) * dt; const there = d < reach + 0.25; if (there) { this.sniffT = Math.max(this.sniffT || 0, 0.3); this.sniffed += dt; if (this.sniffed > (this.food > 96 ? 1 : 1.5)) out = this.food > 96 ? 'full' : 'ate'; } else if (this.seekT > 3.5) out = 'lost';
    const go = there ? 0 : Math.min(this.swimming ? this.by(this.sp.swim) : this.top, 1.6 + Math.max(0, d - reach) * 1.9) * (1 - 0.8 * smooth(0.5, 1.9, Math.abs(diff))); this.go(dt, d < reach - 0.15 ? -0.8 : this.terrain(go), 13, 18); this.finish(dt, prev, 0); if (out) this.bait = null; return out;
  }
  /** Appear on open ground close to the hunter, behind the camera when camYaw is given. */
  near(player, camYaw = player.yaw + Math.PI, dist = 9) {
    const t = player.pos, w = this.world; let best = null;
    for (const r of [dist, dist * 0.6, dist * 1.4, 3]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
      const x = t.x + Math.sin(camYaw + a) * r, z = t.z + Math.cos(camYaw + a) * r, y = w.ground(x, z, t.y + 2), q = { x, y, z }; w.veg.collide(q, this.radius + 0.1); w.landmarks.collide(q, this.radius + 0.1);
      const bad = Math.abs(y - t.y) * 0.6 + w.data.slope(x, z) * 2 + Math.hypot(q.x - x, q.z - z) * 4 + Math.max(0, w.data.waterLevel(x, z) - y) * (player.swimming ? 0 : 2) + Math.abs(a) * 0.15; if (!best || bad < best[0]) best = [bad, x, z]; if (bad < 0.9) break;
    }
    this.place(best[1], best[2], Math.atan2(t.x - best[1], t.z - best[2])); this.pos.y = w.ground(best[1], best[2], t.y + 2); this.crumbs.length = 0; this.mark = null; this.moving = false; this.idle = 0;
  }
  /** Keep the hunter from walking through the body. */
  block(p) { const s = this.model.scale.x; for (const [o, r] of [[1.12, 0.2], [0.42, 0.52], [-0.48, 0.52]]) { const x = this.pos.x + Math.sin(this.yaw) * o * s, z = this.pos.z + Math.cos(this.yaw) * o * s, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r * s + 0.25; if (d < m && d > 1e-4 && Math.abs(p.y - this.pos.y) < 1.4 * s) { p.x = x + (dx / d) * m; p.z = z + (dz / d) * m; } } }

  /** Small picture for menus. */
  portrait(renderer) {
    const W = 420, Hh = 300, rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4, colorSpace: THREE.SRGBColorSpace }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / Hh, 0.1, 40), px = new Uint8Array(W * Hh * 4), home = this.model.parent, s = this.model.scale.x, p = this.model.position, a = this.yaw + 0.85;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(p.x + Math.sin(a - 0.5) * 3, p.y + 4, p.z + Math.cos(a - 0.5) * 3); sun.target.position.copy(p); scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe4ff, 0x6b6a4a, 1.9), this.model);
    cam.position.set(p.x + Math.sin(a) * 6.2 * s, p.y + 1.75 * s, p.z + Math.cos(a) * 6.2 * s); cam.lookAt(p.x, p.y + 0.72 * s, p.z); const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha();
    renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, px); renderer.setRenderTarget(null); renderer.setClearColor(old, oa); home?.add(this.model); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d'), im = x.createImageData(W, Hh); for (let y = 0; y < Hh; y++) im.data.set(px.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); return cv.toDataURL();
  }
}
