// A companion: follows the hunter's trail, carries things, gets hungry and hurt, and can be ridden once grown.
import * as THREE from 'three';
import { Walker, fallDamage } from '../core/walker.js';
import { SPECIES, STAGES } from './species.js';
import { QuadRig } from './rig.js';
import { Basket, slotsFor } from '../player/basket.js';
import { PLAY, HOME } from '../world/layout.js';
import { studio } from '../render/shared.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const sum = (inv) => Object.values(inv).reduce((a, b) => a + b, 0);

/** What it can be told to do: the line shown while it does so, and the button text. */
export const ORDERS = { follow: ['', 'Follow'], stay: ['is waiting', 'Stay'], wander: ['is roaming', 'Wander'], lure: ['is making noise', 'Lure'] };
const LURE = 40, CALL = 1.7; // seconds a lure lasts, seconds between calls
const LAME = 55, HEAL = [0.05, 0.26, 0.3]; // wound from which it cannot carry anybody. Healing per second: left alone, dressed, and on top of that at home
export const LEGS = ['left hind leg', 'right hind leg', 'left foreleg', 'right foreleg'];
const YARD = [-4, 15, 0.8, 7.4], HAY = 0.4; // free ground in front of the shelter at home (x0, x1, z0, z1 from its centre); food per second from the trough

export class Pet extends Walker {
  /** save: whatever data() returned earlier, or just { species }. */
  constructor(world, save) {
    const sp = SPECIES[save.species]; super(world, sp); this.sp = sp; this.species = save.species;
    this.name = save.name || sp.pet; this.growth = clamp(Number.isFinite(save.growth) ? save.growth : 1, 0, 1); this.food = clamp(Number.isFinite(save.food) ? save.food : 85, 0, 100); this.inv = { ...save.inv }; this.health = Number.isFinite(save.health) ? clamp(save.health, 0, this.maxHealth) : this.maxHealth;
    this.wound = clamp(+save.wound || 0, 0, 100); this.leg = clamp(Math.round(+save.leg || 0), 0, 3); this.dressed = !!save.dressed && this.wound > 0; // an injury: 0 none .. 100. It limps on that leg, and heals far quicker once dressed
    this.daze = 0; this.strain = 0; this.plan = 0; this.spin = 1; this.jink = 0; this.quick = true; this.frozen = false; this.rush = 0; this.roll = { t: 1, side: 1 };
    const m = sp.build(world.env); this.model = m.root; this.seat = m.seat; this.tack = m.tack; this.bare = m.bare; this.lash = m.lash; this.haul = null; this.attend = 0; // haul: the big find strapped onto its back. attend: seconds it stands still to be loaded
    this.damage = m.damage; this.bones = m.bones; this.wraps = m.wraps || []; this.rig = new (sp.rig || QuadRig)(m); this.model.rotation.order = 'YXZ';
    this.load = new Basket(m.packs.bone, m.packs.shapes.map((s) => slotsFor(s, m.packs.origin, { inset: 0.045, each: m.packs.each, layers: 0.16 })).reduce((a, b) => a.flatMap((x, i) => [x, b[i]]))); this.load.group.visible = true;
    this.crumbs = []; this.moving = false; this.rider = null; this.turn = 0; this.stuck = 0; this.idle = 0; this.safe = 99; this.hit = 0; this.down = this.health <= 0;
    this.order = ORDERS[save.order] && save.order !== 'lure' ? save.order : 'follow'; this.post = Array.isArray(save.post) && save.post.every(Number.isFinite) ? save.post : null; this.home = !!save.home; if (!this.post) this.order = 'follow'; if (this.home) this.lodge(); this.noise = 0; // noise: how far its calls carry right now, in metres
    this.hush = clamp(+save.hush || 0, 0, 1); this.soft = false; this.waits = false; this.sink = this.sinkV = this.want = this.tip = 0; this.heave = null; this.air = 100; this.gulp = false; this.bankT = 0; // hush: how well it has learned to tread softly. waits: on the bank, because the hunter is in the water. sink: metres below its surface swim, want: where it would like to be
    this.applyGrowth(); this.load.fill(this.inv);
  }
  /** A big find goes onto its back, or null takes it off; cloth and ropes are cut to fit. */
  bear(o) { this.haul = o; this.fitted = undefined; this.bound = 3; this.lashing(); }
  /** How far the tying has got: 1 it lies on the cloth, 2 the sash is over it, 3 the ropes hold it. */
  bind(n) { this.bound = n; this.bands?.geometry.setDrawRange(0, this.bands.cuts[n - 1]); }
  lashing() { const s = this.model.scale.x, k = this.haul && `${this.haul.def.fragile ? 'egg' : 'scale'}${Math.round(s * 40)}`; if (k === this.fitted) return; this.fitted = k; this.bands?.removeFromParent(); this.bands?.geometry.dispose(); this.bands = k ? this.lash(this.haul.def.fragile ? 'egg' : 'scale', 1 / s) : null; this.bind(this.bound); }
  /** Where a find lies when it is strapped on: fills in position and turn of its middle. */
  berth(def, p = new THREE.Vector3(), q = new THREE.Quaternion()) { const s = this.seat, k = this.model.scale.x; s.updateWorldMatrix(true, false); p.set(0, def.back[0] / k, -def.back[1] / k).applyMatrix4(s.matrixWorld); s.getWorldQuaternion(q).multiply(def.back[2]); return p; }
  /** Which side of it p stands at, close enough to load it: 1 left, -1 right, 0 neither. */
  flank(p) { const s = this.model.scale.x, dx = p.x - this.pos.x, dz = p.z - this.pos.z, a = Math.sin(this.yaw), c = Math.cos(this.yaw), x = dx * c - dz * a, z = dx * a + dz * c; return Math.abs(p.y - this.pos.y) < 0.8 && Math.abs(z) < 0.95 * s && Math.abs(x) > 0.35 * s && Math.abs(x) < 1.7 * s ? Math.sign(x) : 0; }
  /** Calm enough to have something put on its back or taken off it. */
  get steady() { return !this.rider && !this.threat && this.daze <= 0 && this.grounded && !this.swimming && this.speed < 1.6; }
  data() { const { species, name, growth, food, health, inv, home, wound, leg, dressed } = this, order = this.waits ? 'follow' : this.order; return { species, name, growth, food, health, inv, home, hush: Math.round(this.hush * 1000) / 1000, haul: this.haul?.kind, wound: Math.round(wound * 10) / 10, leg, dressed, order: order === 'lure' ? 'follow' : order, post: this.post }; }
  /** Left at the shelter at home: it roams the yard, eats hay and rests until somebody takes it along. */
  lodge() { this.order = 'wander'; this.home = true; this.post = [HOME.x + 7, HOME.z + 4]; this.goal = null; this.rests = 1; this.mark = null; this.crumbs.length = 0; this.called = this.moving = false; this.noise = 0; }

  // --- stats, all derived from growth ----------------------------------------------------------
  by(pair) { return lerp(pair[0], pair[1], this.growth); }
  get maxHealth() { return Math.round(this.by(this.sp.health)); }
  get capacity() { return Math.round(this.by(this.sp.carry)); }
  get carried() { return sum(this.inv); }
  /** How loud its steps are: size and load against what it has learned. */
  get loud() { return this.by(this.sp.tread) * (1 + (this.tacked ? 0.35 * Math.min(1, this.carried / this.capacity) : 0) + (this.haul ? 0.2 : 0)) * lerp(1, 0.5, this.hush); }
  /** How many metres away a step can be heard at a speed. */
  tread(v = this.speed, soft = this.soft) { return (2.5 + v * 2.6) * this.loud * (soft ? 0.55 : 1); }
  /** How far its health can come back by itself while the wound is open. */
  get cap() { return this.maxHealth * (1 - 0.7 * (this.wound / 100)); }
  get lame() { return this.wound > LAME; }
  /** Seconds until the wound has healed the way things are now. */
  get heals() { return this.wound / (HEAL[this.dressed ? 1 : 0] + (this.home ? HEAL[2] : 0)); }
  /** The beast that is after it right now, or null. */
  get chased() { const b = this.world.landmarks.beast; return b?.active && b.prey === this && b.mood === 'angry' && !this.down ? b : null; }
  /** Water does not stop it. */
  get wading() { return this.sp.can.swim; }
  /** An angry beast close by, whoever it is after: nothing to stand beside. */
  get threat() { const b = this.world.landmarks.beast; if (!b?.active || b.mood !== 'angry' || this.down || this.home) return null; return b.prey === this || Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z) < (this.shy ? 18 : 13) ? b : null; }
  /** Changes whenever it looks different enough for a new picture. */
  get looks() { return `${Math.round(this.growth * 20)}${this.dressed ? this.leg : ''}${Math.round((1 - this.health / this.maxHealth) * 4)}${this.down}${this.haul?.kind || ''}`; }
  /** Top speed right now; hunger and injuries slow it down. */
  get top() { return this.by(this.sp.speed) * (this.food <= 0 ? 0.55 : lerp(0.8, 1, smooth(0, 30, this.food))) * lerp(0.6, 1, smooth(0, 0.45, this.health / this.maxHealth)) * lerp(1, 0.62, this.wound / 100) * (this.haul ? 0.82 : 1) * this.climate; }
  /** What the weather does to its pace. */
  get climate() { const w = this.world.weather, s = this.sp.weather; return w && s ? lerp(1, s.rain, clamp(w.rain, 0, 1)) * lerp(1, s.heat, w.heat) : 1; }
  /** Thunder. It crouches where it is, unless the hunter is right beside it. Returns true if it was frightened. */
  scare(player) { if (!this.sp.weather?.thunder || this.rider || this.down || this.home || this.haven || this.aloft || this.swimming || this.chased || this.pos.distanceTo(player.pos) < 5) return false; this.attend = 2.6; this.cower = 2.6; return true; }
  get stage() { return STAGES.find(([g]) => this.growth < g)[1]; }
  /** Big enough for saddle and panniers. */
  get tacked() { return this.growth >= this.sp.ride; }
  get rideable() { return this.sp.rides !== false && this.tacked && !this.down && !this.lame && !this.haul; }
  /** Why it cannot take a big find onto its back, or nothing if it can. */
  get unfit() { return !this.sp.hauls ? `${this.name} cannot carry anything this big` : !this.tacked ? `${this.name} is still too small to carry it` : this.haul ? `${this.name} already carries the ${this.haul.def.name}` : this.down || this.lame ? `${this.name} is too badly hurt to carry it` : ''; }
  /** Returns true when it reaches a new stage. */
  grow(amount) { const was = this.stage, ride = this.tacked, k = this.health / this.maxHealth; this.growth = clamp(this.growth + amount, 0, 1); this.health = k * this.maxHealth; this.applyGrowth(); if (this.stage === was) return false; this.events.push(!ride && this.tacked ? 'ridable' : 'stage'); return true; }
  applyGrowth() {
    const s = this.by(this.sp.size); this.model.scale.setScalar(s); this.bones.head.scale.setScalar(lerp(1.3, 1, this.growth)); this.radius = this.sp.radius * s; this.float = this.sp.float * s;
    if (this.haul) this.lashing(); this.tack.visible = this.load.group.visible = this.growth >= this.sp.ride; if (this.bare) this.bare.visible = !this.tack.visible;
  }
  feed(item) { this.food = Math.min(100, this.food + item.food * (item.kind === this.sp.likes ? 1.5 : 1)); this.health = Math.max(this.health, Math.min(this.cap, this.health + item.food * 0.5)); this.sniffT = 1.6; }
  /** n: health lost. wound: how bad an injury it leaves, on the side the blow came from (from: the way it was going). */
  hurt(n, wound = 0, from = null) {
    if (n <= 0 || this.down) return; this.health = Math.max(0, this.health - n); this.hit = 1; this.safe = 0; this.events.push('hurt');
    if (wound > 0) { if (this.wound < 5) { const a = from === null ? Math.random() * 6.283 : from + Math.PI - this.yaw; this.leg = (Math.cos(a) > 0 ? 2 : 0) + (Math.sin(a) > 0 ? 0 : 1); } this.wound = Math.min(100, this.wound + wound); this.dressed = false; if (this.order === 'lure') { this.command('follow'); this.called = false; } this.events.push('wound'); }
    if (!this.health) { this.down = true; this.events.push('down'); }
  }
  /** Herbs and a bandage: it gets up, and the wound heals about five times as fast. */
  tend() { this.dressed = true; this.wound = Math.max(1, this.wound - 10); this.health = Math.max(this.health, this.maxHealth * 0.3); if (this.down) { this.down = false; this.events.push('up'); } }
  /** Fully rested. */
  mend() { this.wound = 0; this.dressed = false; this.health = this.maxHealth; this.down = false; this.daze = 0; }
  /** Thrown off its feet; it rolls over and needs a moment. */
  knock(x, z, up) { if (this.haul) this.events.push('jolt'); this.slide.set(x, z); this.vy = up; this.grounded = false; this.pos.y += 0.05; this.speed = 0; this.daze = 1.1; const s = Math.cos(this.yaw) * x - Math.sin(this.yaw) * z; this.roll.t = this.haul ? 1 : 0; this.roll.side = s > 0 ? -1 : 1; }
  /** Put one unit in or take one out; the panniers show it. */
  put(id) { this.inv[id] = (this.inv[id] || 0) + 1; this.load.add(id); }
  take(id) { if (--this.inv[id] <= 0) delete this.inv[id]; this.load.remove(id, this.inv[id] || 0); }
  get room() { return this.capacity - this.carried; }

  live(dt) {
    const work = this.rider ? (this.sprinting ? 3.2 : 1.5) : this.order === 'lure' ? 5 : 1; this.food = Math.max(0, this.food - (this.haven ? 0 : dt * this.sp.hunger * work * (1 + 0.4 * (this.world.weather?.heat || 0)))); this.safe += dt; this.hit = Math.max(0, this.hit - dt * 2.4);
    const cap = this.cap, gain = (n) => (this.health = Math.max(this.health, Math.min(cap, this.health + n))); this.strain = Math.max(0, this.strain - dt * 0.06);
    if (this.home) { this.food = Math.min(100, this.food + dt * HAY); gain(dt * 3); }
    if (this.food <= 0 && !this.haven) this.health = Math.max(Math.min(this.health, this.maxHealth * 0.25), this.health - dt * 0.6);
    else if (this.safe > 7) gain(dt * (this.food > 40 ? 2.6 : 1.3) * (this.down ? 0.4 : 1));
    if (this.wound > 0 && this.food > 0) { this.wound -= dt * (HEAL[this.dressed ? 1 : 0] + (this.home ? HEAL[2] : 0)); if (this.wound <= 0) { this.wound = 0; this.dressed = false; this.events.push('healed'); } } this.wraps.forEach((w, i) => { w.visible = this.dressed && (i === this.leg || (i === 4 && this.wound > 30)); });
    if (this.growth < 1 && !this.down && (this.age = (this.age || 0) + dt) > 2) { this.grow(this.age * this.sp.grow * smooth(0, 50, this.food)); this.age = 0; }
    if (this.down && this.health > this.maxHealth * 0.25) { this.down = false; this.events.push('up'); }
    const u = this.damage; u.uHurt.value += (1 - this.health / this.maxHealth - u.uHurt.value) * damp(5, dt); u.uHit.value = this.hit * this.hit;
  }
  onLand(v) { this.rig.land(v); if (this.haul && v > 12) this.events.push('jolt'); const d = fallDamage(v); if (d) { this.hurt(d * 0.7, Math.max(0, d - 25) * 0.5); this.rider?.hurt(d * 0.45); } }

  // --- ridden -----------------------------------------------------------------------------------
  drive(dt, input, camYaw, camPitch = 0.16) {
    const w = this.world, mag = Math.hypot(input.move.x, input.move.y), prev = this.yaw; let target = 0; this.sprinting = false; this.depth = w.data.waterLevel(this.pos.x, this.pos.z) - w.ground(this.pos.x, this.pos.z, this.pos.y);
    if (mag > 0.05) {
      const diff = wrapAngle(camYaw + Math.atan2(input.move.x, -input.move.y) - this.yaw), rate = lerp(4.2, 2.1, smooth(2, 11, this.speed));
      this.yaw += clamp(diff * 7, -rate, rate) * dt; this.sprinting = !!input.sprint && mag > 0.5;
      target = this.swimming ? this.by(this.sp.swim) * (this.sprinting ? 1.35 : 1) : this.sprinting ? this.top : Math.min(this.top, this.by(this.sp.trot) * Math.min(1, mag / 0.9)); target *= 1 - 0.6 * smooth(0.7, 2.6, Math.abs(diff)); target = this.terrain(target);
    }
    if (input.hit('dodge') && this.grounded && !this.swimming) { this.grounded = false; this.vy = this.sp.jump; this.pos.y += 0.02; this.events.push('leap'); }
    if (this.swimming && this.sp.can.dive) { const a = camPitch - 0.16, k = Math.abs(a) < 0.1 ? 0 : a - Math.sign(a) * 0.1, V = this.by([1.4, 2.7]) * (this.sprinting ? 1.3 : 1); this.heave = this.rider?.air <= 0 ? -V : input.low ? V : input.rise ? -V * 1.15 : this.sink > 0.15 && mag > 0.05 ? Math.sin(clamp(k * 1.25, -1.3, 1.3)) * this.speed : 0; }
    this.go(dt, target, this.grounded ? 9 : this.swimming ? 5 : 2, 14); this.finish(dt, prev, 0);
  }
  terrain(v) {
    const w = this.world, p = this.pos; if (!this.grounded || this.swimming || w.landmarks.walkHeight(p.x, p.z) !== null) return v; const g = w.data.gradient(p.x, p.z, this.g), up = g.x * Math.sin(this.yaw) + g.y * Math.cos(this.yaw);
    return v * (up > 0 ? 1 - 0.55 * smooth(0.3, 1.2, up) : 1) * (1 - 0.4 * smooth(0.1, 0.6, this.depth));
  }
  /** Water too deep for one that cannot swim, right in front of it. */
  bank(s = 1) { if (this.sp.can.swim || this.swimming || !this.grounded) return false; const p = this.pos, w = this.world, r = (this.radius + 0.4 + this.speed * 0.2) * s, x = p.x + Math.sin(this.yaw) * r, z = p.z + Math.cos(this.yaw) * r; return w.data.waterLevel(x, z) - w.ground(x, z, p.y) > this.float * 0.8; }
  /** Up and down in the water, towards this.want or as its rider wishes (this.heave, metres per second). It has to come up for air. */
  plunge(dt) {
    const was = this.sink, s = this.model.scale.x; let tip = 0; if (!this.swimming) { this.sink = this.sinkV = 0; this.air = Math.min(100, this.air + dt * 60); this.gulp = false; } else if (was || this.want || this.heave > 0) {
      const p = this.pos, w = this.world, max = Math.max(0, this.depth - this.float - 0.06), under = was > 0.9 * s; this.air = clamp(this.air + dt * (under ? (w.depths?.air(p.x, p.y + 0.8 * s, p.z) ? 40 : -100 / this.sp.breath) : 55), 0, 100); if (this.air < 10) this.gulp = true; else if (this.air > 96) this.gulp = false;
      const v = this.gulp ? -2.2 : this.heave ?? clamp((Math.min(this.want, max) - was) * 1.8, -2.3, 2.3); this.sinkV += (v - this.sinkV) * damp(4, dt); this.sink = clamp(was + this.sinkV * dt, 0, max); if (this.sink === 0 || this.sink === max) this.sinkV *= 0.6;
      if (this.sink > 0.1 && w.depths) { const c = (this.mid ||= new THREE.Vector3()).set(p.x, w.data.waterLevel(p.x, p.z) - this.float - this.sink + 0.6 * s, p.z), y = c.y; if (w.depths.push(c, 0.55 * s)) { p.x = c.x; p.z = c.z; this.sink = clamp(this.sink - (c.y - y), 0, max); } }
      const L = 0.9 * s; if (was <= L && this.sink > L) this.events.push('dive'); else if (was > L && this.sink <= L) this.events.push('surface'); tip = this.sink > 0.05 ? Math.atan2(this.sinkV, Math.max(1.6, this.speed)) * 0.8 : 0;
    } this.tip += (tip - this.tip) * damp(4, dt); this.want = 0; this.heave = null;
  }
  go(dt, target, acc, dec) {
    this.bankT = Math.max(0, this.bankT - dt); if (target > 0 && this.bank()) { target = 0; this.speed = Math.min(this.speed, 0.4); if (!this.bankT) this.events.push('bank'); this.bankT = 1.5; } this.plunge(dt); this.speed += clamp(target - this.speed, -dec * dt, acc * dt); this.step(Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt); this.settle(dt);
  }
  finish(dt, prevYaw, lookYaw) {
    this.turn += (wrapAngle(this.yaw - prevYaw) / Math.max(dt, 1e-3) - this.turn) * damp(10, dt); this.sniffT = Math.max(0, (this.sniffT || 0) - dt); this.cower = Math.max(0, (this.cower || 0) - dt); this.live(dt); this.load.update(dt);
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw; this.tumble(dt);
    this.rig.update(dt, { speed: this.speed, turn: this.turn, grounded: this.grounded, vy: this.vy, swimming: this.swimming, limp: smooth(3, 38, this.wound) * (this.dressed ? 0.6 : 1), leg: this.leg, lie: this.down || this.frozen || this.cower > 0 || (!this.rider && this.idle > 14), sniff: this.sniffT > 0 || (!this.rider && this.idle > 2 && Math.sin(this.idle * 0.7) > 0.45), lookYaw }, (x, z) => this.world.ground(x, z, this.pos.y + 0.6));
    if (this.rig.footfall) this.events.push('step');
  }

  /** Rolling over after a blow, and lying on one side when it cannot get up. */
  tumble(dt) {
    const r = this.roll, m = this.model, h = 0.6 * m.scale.x; r.t = Math.min(1, r.t + dt / 0.62); r.lie = (r.lie || 0) + ((this.down ? 1 : 0) - (r.lie || 0)) * damp(3, dt); const e = r.t * (2 - r.t), a = r.side * (e * 2 * Math.PI * (r.t < 1 ? 1 : 0) + r.lie * 0.42); m.rotation.z = a; m.rotation.x = this.tip; if (Math.abs(this.tip) > 0.002) { const f = -h * Math.sin(this.tip); m.position.y += h * (1 - Math.cos(this.tip)); m.position.x += f * Math.sin(this.yaw); m.position.z += f * Math.cos(this.yaw); } if (!a) return;
    const x = h * Math.sin(a) * (r.t < 1 ? 1 : 0); m.position.x += x * Math.cos(this.yaw); m.position.z -= x * Math.sin(this.yaw); if (r.t < 1) m.position.y += h * (1 - Math.cos(a));
  }

  // --- on its own feet --------------------------------------------------------------------------
  /** yaw: the way the hunter is looking, where a lure runs off to. */
  command(order, yaw = this.yaw) {
    const p = this.pos; this.order = order; this.home = this.waits = this.soft = false; this.post = order === 'follow' ? null : [p.x, p.z]; this.goal = null; this.rests = 0; this.mark = null; this.crumbs.length = 0; this.idle = 0; this.moving = this.called = order === 'follow'; this.noise = 0; if (order === 'follow' && this.frozen) { this.quick = true; this.frozen = false; } // a whistle breaks the spell
    if (order === 'lure') { this.lureT = 0; this.callT = 0.5; this.lap = 0; for (const d of [46, 36, 27, 18, 10]) for (const a of [0, 0.3, -0.3, 0.7, -0.7]) { const x = p.x + Math.sin(yaw + a) * d, z = p.z + Math.cos(yaw + a) * d; if (this.open(x, z)) { this.post = [x, z]; return; } } }
  }
  /** Dry, fairly level ground. */
  open(x, z) { const d = this.world.data; return Math.max(Math.abs(x), Math.abs(z)) < PLAY - 5 && d.height(x, z) > d.waterLevel(x, z) + 0.15 && d.slope(x, z) < 0.6; }
  /** One frame of whatever it was told to do. */
  act(dt, player, camYaw) {
    this.soft = false; if (!this.wading && !this.down && !this.home) { // no swimmer: it waits on the bank until the hunter is out of the water
      if (player.swimming && this.order === 'follow') { this.command('stay'); this.waits = true; this.events.push('waits'); } else if (this.waits && !player.swimming && player.grounded) { if (this.order === 'stay') { this.command('follow'); this.called = false; } this.waits = false; }
    }
    const b = this.threat, l = this.world.landmarks.beast; this.attend = b ? 0 : Math.max(0, this.attend - dt); if (!b) this.frozen = false; this.shy = !!b; if (this.daze > 0) this.daze -= dt; if (this.called) this.brave = 3; else this.brave = Math.max(0, (this.brave || 0) - dt); // having come at a whistle it holds out beside the hunter for a moment
    if (b && !(this.brave > 0 && b.state !== 'charge')) this.flee(dt, b, player); else if (!this.brave && !this.down && !this.home && l?.active && l.mood === 'angry' && this.keepOff(dt, l, player)) return; else if (this.order === 'follow' || this.down) { this.noise = 0; this.follow(dt, player, camYaw); } else this.errand(dt, player); }
  /** Calling while it lures. Returns true once it has had enough. */
  calling(dt) {
    this.lureT += dt; this.noise = this.by([32, 70]); if ((this.callT -= dt) <= 0) { this.callT = CALL; this.events.push('call'); }
    if (this.lureT < LURE && this.food >= 3) return false; this.events.push('spent'); this.command('follow'); this.called = false; return true;
  }
  /** Something big is after it: run, or lead it a dance when told to lure. A rush is dodged if it keeps its nerve; each one makes that harder. */
  flee(dt, b, player) {
    const p = this.pos, prev = this.yaw, w = this.world, dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = Math.hypot(dx, dz) || 1, rush = b.state === 'charge', gap = Math.hypot(b.rings[0].x - p.x, b.rings[0].z - p.z); let look = 0;
    this.depth = w.data.waterLevel(p.x, p.z) - w.ground(p.x, p.z, p.y); this.sprinting = false; this.noise = 0; this.idle = 0; this.goal = null; const tease = this.order === 'lure' && !this.calling(dt);
    if (rush && this.rush !== b.rushes) { this.rush = b.rushes; this.quick = b.prey !== this || Math.random() < this.nerve; if (b.prey === this) this.strain = Math.min(8, this.strain + 1); if (!this.quick) this.events.push('frozen'); } this.frozen = rush && !this.quick;
    if (rush && this.quick && b.t > 0.45 && gap < 5.6 && this.grounded && !this.swimming && this.daze <= 0) this.aside(b);
    if ((this.plan -= dt) <= 0) { // the best way out of nine, judged by the ground a few steps ahead
      this.plan = 0.25; this.jink *= 0.6; const n = b.nest, far = (x, z, q) => Math.hypot(x - q.x, z - q.z), base = Math.atan2(dx, dz) + this.jink + (tease && !rush ? this.spin * lerp(0.3, 1.4, smooth(8, 15, d)) : 0); let bs = 1e9;
      for (const o of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 1.9, -1.9]) {
        const a = base + o, x1 = p.x + Math.sin(a) * 4, z1 = p.z + Math.cos(a) * 4, x = p.x + Math.sin(a) * 10, z = p.z + Math.cos(a) * 10, s = Math.abs(o) * 0.9 + Math.abs(wrapAngle(a - this.yaw)) * 0.3 + (this.open(x1, z1) ? 0 : 3) + (this.open(x, z) ? 0 : 1.4) + (tease ? 1.6 * smooth(30, 8, far(x, z, n)) + 2 * smooth(34, 10, far(x, z, player.pos)) : (far(p.x, p.z, n) - far(x, z, n)) * 0.05); if (s < bs) { bs = s; this.way = a; }
      }
    }
    const diff = wrapAngle(this.way - this.yaw), still = this.daze > 0 || this.frozen, top = this.swimming ? this.by(this.sp.swim) : this.top; if (!still) this.yaw += clamp(diff * 6, -4.4, 4.4) * dt; else look = wrapAngle(Math.atan2(-dx, -dz) - this.yaw);
    const target = still ? 0 : this.terrain(top * (tease && !rush ? lerp(1, 0.45, smooth(9, 17, d)) : 1) * (1 - 0.6 * smooth(0.8, 2.4, Math.abs(diff)))); this.mark ||= { x: p.x, z: p.z, t: 0 }; this.mark.t += dt; if (still || Math.hypot(this.mark.x - p.x, this.mark.z - p.z) > 1) this.mark = null; else if (this.mark.t > 0.6) { this.mark = null; this.spin *= -1; this.jink = this.spin * 1.5; this.plan = 0; }
    this.go(dt, target, 15, 20); this.finish(dt, prev, clamp(look, -0.9, 0.9));
  }
  /** Stands back and watches as long as the hunter, or the place it was told to wait at, has an angry beast beside it. */
  keepOff(dt, b, player) {
    const p = this.pos, q = b.pos, far = (x, z) => Math.hypot(x - q.x, z - q.z), dx = q.x - p.x, dz = q.z - p.z; if (far(p.x, p.z) > 27) return false; if (this.order === 'follow' ? far(player.pos.x, player.pos.z) > 18 : this.order !== 'stay' || far(this.post[0], this.post[1]) > 18) return false;
    const prev = this.yaw, a = wrapAngle(Math.atan2(dx, dz) - this.yaw); this.yaw += clamp(a, -1, 1) * smooth(0.5, 1.2, Math.abs(a)) * 2.4 * dt; this.idle = this.noise = 0; this.goal = this.mark = null; this.crumbs.length = 0; this.depth = this.world.data.waterLevel(p.x, p.z) - this.world.ground(p.x, p.z, p.y); this.go(dt, 0, 11, 16); this.finish(dt, prev, clamp(a, -0.9, 0.9)); return true;
  }
  /** Chance of keeping its head when something charges at it. */
  get nerve() { return clamp(0.97 - 0.08 * this.strain - 0.4 * (1 - this.health / this.maxHealth) - (this.food < 20 ? 0.15 : 0), 0.1, 0.97); }
  /** A leap out of the path of a charge. */
  aside(b) { const p = this.pos, at = (s) => b.yaw + s * 1.45, ok = (s) => this.open(p.x + Math.sin(at(s)) * 4.5, p.z + Math.cos(at(s)) * 4.5); let s = wrapAngle(Math.atan2(p.x - b.pos.x, p.z - b.pos.z) - b.yaw) < 0 ? -1 : 1; if (!ok(s) && ok(-s)) s = -s; this.slide.set(Math.sin(at(s)) * 8.5, Math.cos(at(s)) * 8.5); this.vy = 4.4; this.grounded = false; p.y += 0.05; this.speed *= 0.4; this.spin = s; this.events.push('leap'); }
  /** Bends a heading round the great beast if that stands or lies in the way. */
  skirt(a) { const b = this.world.landmarks.beast; if (!b?.active) return a; const dx = b.pos.x - this.pos.x, dz = b.pos.z - this.pos.z, d = Math.hypot(dx, dz), R = b.mood === 'angry' ? 7.5 : 5; if (d > 17) return a; const to = Math.atan2(dx, dz), off = wrapAngle(a - to), need = d < R ? 1.9 : Math.asin(R / d) + 0.1; return Math.abs(off) < need ? to + (off < 0 ? -need : need) : a; }
  errand(dt, player) {
    const p = this.pos, prev = this.yaw, w = this.world, dx = player.pos.x - p.x, dz = player.pos.z - p.z; let target = 0, look = wrapAngle(Math.atan2(dx, dz) - this.yaw); if (Math.hypot(dx, dz) > 14 || Math.abs(look) > 2.2) look = 0;
    this.depth = w.data.waterLevel(p.x, p.z) - w.ground(p.x, p.z, p.y); this.sprinting = false; this.noise = 0;
    if (this.order === 'lure') {
      look = 0; this.calling(dt);
    }
    if (this.order === 'stay') { const d = Math.hypot(this.post[0] - p.x, this.post[1] - p.z); if (d > 2.5 && !this.goal) this.goal = [...this.post]; } // nudged or washed away: walk back
    else if (this.home) { if (!this.goal && (this.rests -= dt) <= 0) this.goal = [HOME.x + lerp(YARD[0], YARD[1], Math.random()), HOME.z + lerp(YARD[2], YARD[3], Math.random())]; } else if (!this.goal && (this.rests -= dt) <= 0 && this.order !== 'follow') for (let i = 0; i < 12 && !this.goal; i++) {
      const lure = this.order === 'lure', a = lure ? (this.lap += 0.75 + Math.random() * 0.3) : Math.random() * 6.283, r = lure ? 9 + Math.random() * 7 : 3 + Math.random() * 15, x = this.post[0] + Math.sin(a) * r, z = this.post[1] + Math.cos(a) * r; const b = this.world.landmarks.beast; if (this.open(x, z) && !(!lure && b?.active && Math.hypot(x - b.pos.x, z - b.pos.z) < 20)) this.goal = [x, z];
    }
    if (this.attend > 0) { this.goal = this.mark = null; this.idle = 0; this.rests = Math.max(this.rests || 0, 1); }
    if (this.goal) {
      const gx = this.goal[0] - p.x, gz = this.goal[1] - p.z, d = Math.hypot(gx, gz), diff = wrapAngle(this.skirt(Math.atan2(gx, gz)) - this.yaw), lure = this.order === 'lure'; this.yaw += clamp(diff * 5, -3.4, 3.4) * dt; look = 0; this.idle = 0;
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
    const aloft = player.state === 'climb'; if (this.attend > 0) this.idle = 0; if (this.daze > 0 || this.attend > 0) this.moving = false; else if (aloft) { c.length = 0; this.moving = this.called = false; } // waits below while the hunter climbs
    else if (this.down) this.moving = this.called = false; else if (d > 5.2) this.moving = true; else if (d < (this.called ? 2.1 : 2.9)) this.moving = this.called = false;
    if (player.stance && d < 15 && !this.called) { this.soft = true; if (this.speed > 0.4 && this.hush < 1) { const b = this.world.landmarks.beast; this.hush = Math.min(1, this.hush + (dt / 1500) * (b?.active && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 90 ? 3 : 1)); } } // it copies the way the hunter walks, and learns from it, most of all when it matters
    if (this.swimming && this.sp.can.dive && player.under > 0.5) this.want = Math.max(0, this.world.data.waterLevel(p.x, p.z) - this.float - t.y - 0.3);
    let target = 0, look = wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - this.yaw);
    if (this.moving) {
      const g = d > 9 && c.length ? c[0] : [t.x, t.z], diff = wrapAngle(this.skirt(Math.atan2(g[0] - p.x, g[1] - p.z)) - this.yaw); this.yaw += clamp(diff * 5, -3.6, 3.6) * dt;
      target = d < 6 ? Math.max(1.7, player.speed) : Math.max(player.speed * 1.1 + (d - 6) * (this.soft ? 0.25 : 0.55), this.soft ? 1.9 : 3); target = this.terrain(Math.min(this.swimming ? this.by(this.sp.swim) : this.top, target) * (1 - 0.7 * smooth(0.8, 2.4, Math.abs(diff)))); look = 0; this.idle = 0;
      this.mark = this.mark || { x: p.x, z: p.z, t: 0 }; this.mark.t += dt; if (Math.hypot(this.mark.x - p.x, this.mark.z - p.z) > 1.2) this.mark = null; else if (this.mark.t > 2.6) { this.mark = null; if (d > 7 && !this.chased) this.near(player, camYaw); }
    } else { this.idle += dt; this.mark = null; }
    if (d > 75 && !aloft && !this.down && !this.chased) this.near(player, camYaw);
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
  block(p) { const s = this.model.scale.x; for (const [o, r] of this.sp.bulk || [[1.12, 0.2], [0.42, 0.52], [-0.48, 0.52]]) { const x = this.pos.x + Math.sin(this.yaw) * o * s, z = this.pos.z + Math.cos(this.yaw) * o * s, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r * s + 0.25; if (d < m && d > 1e-4 && Math.abs(p.y - this.pos.y) < 1.4 * s) { p.x = x + (dx / d) * m; p.z = z + (dz / d) * m; } } }

  /** Small picture for menus, in daylight whatever the hour. */
  portrait(renderer) { return studio(() => this.picture(renderer)); }
  picture(renderer) {
    const W = 420, Hh = 300, rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4, colorSpace: THREE.SRGBColorSpace }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / Hh, 0.1, 40), px = new Uint8Array(W * Hh * 4), home = this.model.parent, s = this.model.scale.x, p = this.model.position, a = this.yaw + 0.85;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(p.x + Math.sin(a - 0.5) * 3, p.y + 4, p.z + Math.cos(a - 0.5) * 3); sun.target.position.copy(p); scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe4ff, 0x6b6a4a, 1.9), this.model); const cargo = this.haul?.mesh, hold = cargo?.parent; if (cargo) { this.berth(this.haul.def, cargo.position, cargo.quaternion); scene.add(cargo); }
    cam.position.set(p.x + Math.sin(a) * 6.2 * s, p.y + 1.75 * s, p.z + Math.cos(a) * 6.2 * s); cam.lookAt(p.x, p.y + 0.72 * s, p.z); const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(), shown = this.model.visible; this.model.visible = true;
    renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, px); renderer.setRenderTarget(null); renderer.setClearColor(old, oa); home?.add(this.model); this.model.visible = shown; if (cargo) hold?.add(cargo); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d'), im = x.createImageData(W, Hh); for (let y = 0; y < Hh; y++) im.data.set(px.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); return cv.toDataURL();
  }
}
