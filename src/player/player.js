import * as THREE from 'three';
import { createHunter } from './hunter.js';
import { Animator } from './animator.js';
import { Basket } from './basket.js';
import { Walker, fallDamage } from '../core/walker.js';
import { trunkAhead } from '../world/trunks.js';
import { CAMP, PLAY } from '../world/layout.js';
import { U } from '../render/shared.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const WALK = 1.75, RUN = 4.7, SPRINT = 7.3, SWIM = 2.3, SNEAK = 1.6, CRAWL = 0.7, JUMP = 6.5, FLOAT = 1.28;
const LADEN = 0.78, LIFT_T = 1.0, DROP_T = 1.05, WREST_T = 0.95; // pace with both arms full; seconds to pick up and set down
const STOW = [0.8, 1.2, 1.75, 2.4], UNSTOW = [0.4, 0.75, 1.1, 1.75]; // onto a pet: the find lies on its back, sash over it, ropes tied, done. Off again: ropes off, sash off, lifted, in both arms
const CLIMB = 1.35, OFF = 0.34; // metres of rock per second; gap between the body and the wall
const BREATH = 42, DIVE = 1.75; // seconds of air in the lungs; metres down or up per second
const HUNGER = 100 / (14 * 60); // food lost per second at an easy pace: a full bar lasts about 14 minutes
const HIP = 0.95, MOUNT_T = 0.5;

export class Player extends Walker {
  constructor(world, outfit, who) {
    super(world, { radius: 0.3, float: FLOAT, steep: 1.12 });
    const h = createHunter(world.env, outfit, who);
    this.model = h.root; this.anim = new Animator(h); this.basket = this.anim.basket = new Basket(h.bones.back);
    this.damage = h.damage; this.health = 100; this.safe = 99; this.flash = 0; this.mount = null; this.hop = null; this.aiming = false; this.aimUp = 0;
    this.kit = { run: 1, tire: 1, climb: 1, swim: 1, air: 1, noise: 1, sight: 1, scent: 1, hunger: 1, regen: 1, tough: 1, mend: 1, blend: {} }; // what clothes and basket do, see wardrobe.js
    this.sink = 0; this.sinkV = 0; this.under = 0; this.air = 100; this.drown = 0; // sink: metres below the surface swim
    this.stance = 0; this.cargo = null; this.jumpAsk = 0; this.footing = 0; this.tilt = { x: 0, z: 0 }; this.wall = { k: 0, n: new THREE.Vector2(0, 1), s: 2, push: 0, wait: 0, up: 0, side: 0, t: 0 }; this.ease = new THREE.Vector3(); // stance: 0 upright, 1 sneaking, 2 flat on the ground. cargo: the big find in both arms
    this.state = 'move'; this.t = 0; this.stamina = 100; this.food = 100; this.tired = false; this.walkMode = false;
    this.turn = 0; this.accelF = 0; this.look = { yaw: 0, pitch: 0 }; this.warp(CAMP.x + 1.5, CAMP.z + 7, 0.35);
  }
  warp(x, z, yaw = this.yaw) {
    if (this.mount) { this.mount.rider = null; this.mount = null; } this.hop = null; if (this.aloft) this.quit(); this.place(x, z, yaw); this.state = 'move'; this.node = null; this.stance = 0; this.wall.k = 0; this.ease.set(0, 0, 0); this.sync();
  }
  /** Below half food the stamina bar itself shrinks, down to half length when starving. */
  get maxStamina() { return 50 + Math.min(50, this.food); }
  /** In the village and at home nothing uses up stamina: there it can only rise. haven is set from outside. */
  get stamina() { return this.vigor; }
  set stamina(v) { if (!this.haven) this.vigor = v; else if (v > this.vigor) this.vigor = Math.max(this.vigor, Math.min(v, this.maxStamina)); }
  hunger(dt) { if (!this.haven) this.food = Math.max(0, this.food - dt * HUNGER * this.kit.hunger * (this.sprinting ? 2.5 : this.state === 'climb' ? 1.9 : this.swimming ? 1.6 : 1)); }
  eat(item) { this.food = Math.min(100, this.food + item.food); this.health = Math.min(100, this.health + item.food * 0.5); }
  sync(dt = 0) {
    const m = this.model.position; m.copy(this.pos); this.lie(dt); U.uPlayer.value.copy(this.pos);
    const c = this.wall; if (c.k > 0.001) { const d = (OFF * c.k) / Math.hypot(1, c.s); m.x -= c.n.x * c.s * d; m.z -= c.n.y * c.s * d; m.y += d; }
    if (this.ease.lengthSq() > 1e-6) { this.ease.multiplyScalar(1 - damp(9, dt)); m.add(this.ease); }
    if (this.mount) { this.mount.seat.getWorldPosition(m); m.y -= HIP; }
    if (this.hop) { const h = this.hop, k = Math.min(1, (h.t += dt) / MOUNT_T), e = k * k * (3 - 2 * k); m.lerpVectors(h.from, m.clone(), e); m.y += Math.sin(Math.PI * k) * 0.3; if (k >= 1) this.hop = null; }
  }

  /** Lying down, the body follows the slope of the ground. */
  lie(dt) {
    const k = this.anim.w.prone, t = this.tilt; let fx = 0, fz = 0;
    if (k > 0.01) { const w = this.world, p = this.pos, s = Math.sin(this.yaw), c = Math.cos(this.yaw), g = (a, b) => w.ground(p.x + s * a + c * b, p.z + c * a - s * b, p.y + 0.5); fx = -Math.atan(clamp((g(0.6, 0) - g(-0.9, 0)) / 1.5, -1.2, 1.2)); fz = Math.atan(clamp((g(0, 0.3) - g(0, -0.3)) / 0.6, -1, 1)); }
    t.x += (fx - t.x) * damp(9, dt); t.z += (fz - t.z) * damp(9, dt); this.model.rotation.set(t.x * k + Math.atan2(1, this.wall.s) * this.wall.k, this.yaw, t.z * k, 'YXZ');
  }

  // --- climbing ---------------------------------------------------------------------------------------
  /** Pushing against rock too steep to walk, or jumping at it, takes hold of it. want: heading pushed towards. */
  grab(dt, want, mag) {
    const c = this.wall, w = this.world, p = this.pos; if (c.wait > 0 || this.sink > 0.3 || want === null || mag < 0.5 || this.cargo || this.aiming || this.hop || this.stance || this.tired || this.stamina < 8 || w.landmarks.walkHeight(p.x, p.z) !== null) { c.push = 0; return false; }
    const ux = Math.sin(want), uz = Math.cos(want), g = w.data.gradient(p.x + ux * 0.55, p.z + uz * 0.55, this.g, 0.8), s = Math.hypot(g.x, g.y), lvl = w.data.waterLevel(p.x, p.z), foot = this.swimming ? lvl - 0.35 : p.y;
    if (s < 1.35 || (g.x * ux + g.y * uz) / s < 0.6 || w.data.height(p.x + ux * 1.1, p.z + uz * 1.1) - foot < 1) { c.push = 0; return false; }
    c.push += dt; if (c.push < (this.grounded ? 0.16 : this.swimming ? 0.25 : 0)) return false;
    const nx = g.x / s, nz = g.y / s, at = this.grounded ? foot + 0.3 : foot + 0.05; let d = 0; while (d < 1.6 && w.data.height(p.x + nx * d, p.z + nz * d) < at) d += 0.04; if (d >= 1.6) return false;
    const from = this.model.position.clone(); p.x += nx * d; p.z += nz * d; p.y = w.data.height(p.x, p.z);
    Object.assign(c, { s, push: 0, up: 0, side: 0, t: 0 }); c.n.set(nx, nz); c.k = Math.max(c.k, 0.01); this.state = 'climb'; this.t = 0; this.vy = 0; this.slide.set(0, 0); this.swimming = false; this.grounded = true; this.speed = 0; this.ease.subVectors(from, p); this.events.push('grab'); return true;
  }
  /** Trees work the same way: run or jump against the trunk and hold on. */
  grabTree(dt, want, mag) {
    const c = this.wall, p = this.pos; if (c.wait > 0 || want === null || mag < 0.5 || this.cargo || this.aiming || this.hop || this.stance || this.tired || this.swimming || this.stamina < 8) { c.lean = 0; return false; }
    const t = trunkAhead(this.world.veg, p, want, this.grounded ? 0.45 : 0.66); if (!t) { c.lean = 0; return false; } c.lean = (c.lean || 0) + dt; if (this.grounded && c.lean < 0.3) return false;
    const from = this.model.position.clone(); t.pegs = this.world.veg.pegs?.has(`${Math.round(t.x)},${Math.round(t.z)}`); if (t.pegs) t.cost *= 0.55; const h = clamp(p.y - t.y + (this.grounded ? 0.28 : 0.05), 0.05, t.top), [x, z] = t.at(h); Object.assign(c, { tree: t, h, a: Math.atan2(p.x - x, p.z - z), lean: 0, up: 0, side: 0, t: 0, s: 12 }); c.k = Math.max(c.k, 0.01); this.state = 'climb'; this.t = 0; this.vy = 0; this.slide.set(0, 0); this.grounded = true; this.speed = 0;
    this.onTrunk(); this.ease.subVectors(from, p); this.events.push('grab'); return true;
  }
  onTrunk() { const c = this.wall, t = c.tree, [x, z, r] = t.at(c.h), [x2, z2] = t.at(c.h + 0.5), s = Math.sin(c.a), q = Math.cos(c.a); c.n.set(-s, -q); this.pos.set(x + s * r, t.y + c.h, z + q * r); const away = -((x2 - x) * s + (z2 - z) * q) * 2; c.goal = away > 0.084 ? 1 / away : 12; return r; }
  climbTree(dt, input) {
    const c = this.wall, t = c.tree, w = this.world, p = this.pos, mx = this.pick ? 0 : input.move.x, my = this.pick ? 0 : input.move.y, mag = Math.hypot(mx, my); c.t += dt;
    if (input.hit('dodge')) { this.letGo(0.45); this.grounded = false; this.vy = 4.2; this.slide.set(Math.sin(c.a) * 3.8, Math.cos(c.a) * 3.8); this.stamina -= 6; this.events.push('jump'); return; }
    if (input.hit('sneak') || input.hit('crawl')) { this.letGo(); this.grounded = false; this.events.push('stance'); return; }
    const fast = input.sprint && mag > 0.5, V = CLIMB * (fast ? 1.5 : 1) * (my < 0 ? 1.7 : 1) * (1 - 0.3 * smooth(0.6, 0.85, this.wounds)), q = damp(10, dt); c.up += ((Math.abs(my) > 0.3 * mag ? my : 0) * V - c.up) * q; c.side += ((Math.abs(mx) > 0.45 * mag ? mx : 0) * V * 0.8 - c.side) * q;
    const h0 = c.h; c.h = clamp(c.h + c.up * dt, 0, t.top); if (c.h === h0 && Math.abs(c.up) > 0.1) c.up *= 0.5; const r = this.onTrunk(); c.a += (c.side / (r + OFF * 0.8)) * dt; this.onTrunk(); c.s += (c.goal - c.s) * damp(5, dt); this.yaw += wrapAngle(c.a + Math.PI - this.yaw) * damp(12, dt); this.depth = -1; this.grounded = true; this.vy = 0;
    const going = Math.hypot(c.up, c.side); this.speed = going; c.rest = c.h > t.top - 0.35; // up in the crown there is a bough to sit against
    this.stamina += dt * (c.rest ? 15 : -t.cost * this.kit.climb * (c.up < -0.2 ? 0.45 : going > 0.15 ? (fast ? 1.8 : 1) : 0.3)); if (this.stamina <= 0) { this.letGo(1.2); this.grounded = false; this.slide.set(Math.sin(c.a) * 1.5, Math.cos(c.a) * 1.5); this.events.push('slip'); return; }
    if (c.t > 0.35 && c.up < -0.15 && p.y < w.data.height(p.x, p.z) + 0.12) this.letGo(0.5);
  }
  letGo(wait = 0.6) { const c = this.wall; this.pick = null; if (c.tree) { c.tree = null; c.k = 0; this.pos.x = this.model.position.x; this.pos.z = this.model.position.z; this.ease.set(0, 0, 0); } this.state = 'move'; c.wait = wait; c.push = 0; this.speed = 0; }
  climb(dt, input, want, mag) {
    const c = this.wall, w = this.world, p = this.pos, H = (x, z) => w.data.height(x, z), g = w.data.gradient(p.x, p.z, this.g, 0.7), s = Math.hypot(g.x, g.y), k = damp(9, dt); c.t += dt;
    if (s > 0.2) c.n.lerp({ x: g.x / s, y: g.y / s }, k).normalize(); c.s += (clamp(s, 0.6, 12) - c.s) * k; this.yaw += wrapAngle(Math.atan2(c.n.x, c.n.y) - this.yaw) * damp(10, dt);
    if (c.tree) { this.climbTree(dt, input); return; } if (this.pick) want = null;
    if (input.hit('dodge')) { this.letGo(); this.grounded = false; this.vy = 4.4; this.slide.set(-c.n.x * 3.8, -c.n.y * 3.8); this.stamina -= 6; this.events.push('jump'); return; }
    if (input.hit('sneak') || input.hit('crawl')) { this.letGo(); this.events.push('stance'); return; }
    // towards the wall is up, away from it is down
    let up = 0, side = 0; if (want !== null) { up = mag * (Math.sin(want) * c.n.x + Math.cos(want) * c.n.y); side = mag * (Math.sin(want) * c.n.y - Math.cos(want) * c.n.x); if (Math.abs(up) > 0.9 * mag) side = 0; else if (Math.abs(side) > 0.9 * mag) up = 0; }
    const fast = input.sprint && mag > 0.5, V = CLIMB * (fast ? 1.5 : 1) * (1 - 0.3 * smooth(0.6, 0.85, this.wounds)), q = damp(10, dt); c.up += (up * V - c.up) * q; c.side += (side * V * 0.85 - c.side) * q;
    const going = Math.hypot(c.up, c.side), run = Math.hypot(1, s), steep = clamp((Math.atan(s) - 0.85) / 0.6, 0, 1); this.speed = going;
    if (going > 0.03) {
      let dx = ((c.n.x * c.up) / run + c.n.y * c.side) * dt, dz = ((c.n.y * c.up) / run - c.n.x * c.side) * dt; const far = Math.hypot(dx, dz, H(p.x + dx, p.z + dz) - p.y), lim = going * 1.25 * dt; if (far > lim) { dx *= lim / far; dz *= lim / far; }
      const ox = p.x, oz = p.z; p.x = clamp(p.x + dx, -PLAY, PLAY); p.z = clamp(p.z + dz, -PLAY, PLAY); w.veg.collide(p, 0.2); w.landmarks.collide(p, 0.2); if (Math.hypot(p.x - ox, p.z - oz) > 0.2) { p.x = ox; p.z = oz; }
    }
    p.y = H(p.x, p.z); this.depth = w.data.waterLevel(p.x, p.z) - p.y; this.grounded = true; this.vy = 0;
    this.stamina -= dt * this.kit.climb * lerp(3, 10.5, steep) * (going > 0.15 ? (fast ? 1.9 : 1) : 0.3); // the steeper the wall, the harder it is to hold on
    if (this.stamina <= 0) { this.letGo(1.2); this.slide.set(-c.n.x * 1.5, -c.n.y * 1.5); this.events.push('slip'); return; }
    if (c.t < 0.35) return;
    if (s < 0.95) { this.letGo(0); this.speed = Math.max(0, up) * 1.6; this.events.push('ledge'); } // room to stand
    else if (c.up < -0.2) { const a = w.data.gradient(p.x - c.n.x * 0.7, p.z - c.n.y * 0.7, this.g, 0.7); if (Math.hypot(a.x, a.y) < 0.75) { const from = this.model.position.clone(); p.x -= c.n.x * 0.5; p.z -= c.n.y * 0.5; p.y = H(p.x, p.z); this.ease.add(from.sub(p).multiplyScalar(0.5)); this.letGo(0.5); } else if (this.depth > 1.2) this.letGo(0.8); }
  }

  // --- health: never shown as a number, only on the hunter's body ---------------------------------
  /** 0 = unhurt, 1 = about to collapse. */
  get wounds() { return 1 - this.health / 100; }
  hurt(n) {
    n *= this.kit.tough; if (n <= 0 || this.state === 'faint') return; this.health = Math.max(0, this.health - n); this.safe = 0; this.flash = 1; this.events.push('hurt', 'jolt'); this.cancelGather(); if (this.aloft) this.quit();
    if (!this.health) { if (this.mount) this.dismount(); this.state = 'faint'; this.t = 0; this.speed = 0; this.events.push('faint'); }
  }
  /** Rest and food heal; starving slowly wears the hunter down but never kills. */
  live(dt) {
    this.safe += dt; this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.state !== 'faint') { if (this.haven) this.health = Math.min(100, this.health + dt * 55); else if (this.food <= 0) { if (this.health > 30) this.health = Math.max(30, this.health - dt * 0.7); } else if (this.safe > 6 || this.kit.mend > 1) this.health = Math.min(100, this.health + dt * (this.food > 50 ? 2.2 : 1.1) * this.kit.mend); }
    const u = this.damage; u.uHurt.value += (this.wounds - u.uHurt.value) * damp(4, dt); u.uHit.value = this.flash * this.flash;
  }
  onSplash() { this.stance = 0; if (this.state === 'gather') { this.state = 'move'; this.node = null; } }
  onLand(v) { if (this.state === 'climb') return; this.anim.land(v); if (v > 9.5) this.events.push('jolt'); this.hurt(fallDamage(v)); }

  /** Thrown off one's feet, whatever one was doing. */
  knock(x, z, up) { if (this.mount) this.dismount(); this.cancelGather(); if (this.aloft) this.quit(); if (this.state === 'climb') this.letGo(1); this.stance = 0; this.speed = 0; this.slide.set(x, z); this.vy = up; this.grounded = false; this.pos.y += 0.05; this.hop = null; }

  // --- riding ---------------------------------------------------------------------------------------
  ride(pet) { this.cancelGather(); this.stance = 0; this.hop = { from: this.model.position.clone(), t: 0 }; this.mount = pet; pet.command('follow'); pet.rider = this; pet.idle = 0; this.state = 'ride'; this.t = 0; this.events.push('mount'); }
  dismount() {
    const m = this.mount, w = this.world; if (!m) return; this.hop = { from: this.model.position.clone(), t: 0 }; this.mount = null; m.rider = null; m.crumbs.length = 0; this.state = 'move'; this.events.push('mount'); let spot = [m.pos.x, m.pos.z];
    for (const a of [Math.PI / 2, -Math.PI / 2, 2.4, -2.4, Math.PI, 0]) { const x = m.pos.x + Math.sin(m.yaw + a) * 1.2, z = m.pos.z + Math.cos(m.yaw + a) * 1.2, h = w.ground(x, z, m.pos.y + 0.5), q = { x, y: h, z }; w.veg.collide(q, 0.3); w.landmarks.collide(q, 0.3); if ((m.swimming || Math.abs(h - m.pos.y) < 0.9) && Math.hypot(q.x - x, q.z - z) < 0.02) { spot = [x, z]; break; } }
    const deep = m.swimming && m.sink > 0.3; this.pos.x = spot[0]; this.pos.z = spot[1]; this.pos.y = m.swimming ? m.pos.y - 0.7 * (deep ? 0 : 1) : w.ground(spot[0], spot[1], m.pos.y + 0.5); this.speed = 0; this.vy = 0; this.grounded = !m.swimming; this.swimming = deep; this.sink = deep ? Math.max(0, w.data.waterLevel(spot[0], spot[1]) - FLOAT - this.pos.y) : 0; this.sinkV = 0; this.slide.set(0, 0);
  }
  rideAlong(dt, input, camYaw, camPitch) {
    const m = this.mount; this.picking(dt, input); if (this.pick) { const real = input; input = { ...real, move: { x: 0, y: 0 }, hit: (a) => real.hit(a) }; } m.drive(dt, input, camYaw, camPitch); if (!this.mount) return; // thrown off or knocked out
    this.pos.copy(m.pos); this.yaw = m.yaw; this.speed = m.speed; this.grounded = true; this.swimming = false; this.depth = m.depth; this.turn = m.turn; this.accelF = 0; this.sprinting = false; this.t += dt; this.stamina = clamp(this.stamina + dt * 19, 0, this.maxStamina); if (this.stamina > 32) this.tired = false;
    this.sync(dt); const q = m.seat.getWorldQuaternion(new THREE.Quaternion()), e = new THREE.Euler().setFromQuaternion(q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw)), 'YXZ');
    let ly = wrapAngle(camYaw + Math.PI - this.yaw); if (Math.abs(ly) > 1.9) ly = 0;
    this.anim.update(dt, { speed: 0, accelF: 0, turn: 0, grounded: true, vy: 0, gather: null, swimming: false, tired: false, lookYaw: ly * 0.7, lookPitch: 0, wounds: this.wounds, ride: { rx: e.x, rz: e.z, turn: m.turn, fast: smooth(6, 11, m.speed), phase: m.rig.phase, go: smooth(0.3, 2, m.speed), air: m.rig.w.air }, pluck: this.pluck(), eat: this.eating?.pose }, () => this.pos.y);
  }

  /** What is being picked right now, whatever the hunter hangs from or sits on. */
  get taking() { return this.state === 'gather' ? this : this.pick; }
  /** Finish the current pick at once. */
  hurry() { this.rush = 7; }
  picking(dt, input) { const q = this.pick; if (!q) return; q.t += dt * (1 + (this.rush || 0)); if ((Math.hypot(input.move.x, input.move.y) > 0.35 && q.t > 0.25) || (this.mount && this.mount.speed > 1.5)) this.pick = null; }
  pluck() { const q = this.pick; return q ? { t: q.t / q.item.time, at: q.node } : null; }
  startGather(node, item) {
    this.rush = 0; if (this.state === 'climb' || this.mount || this.swimming) { this.pick = { node, item, t: 0 }; return; }
    this.state = 'gather'; this.t = 0; this.node = node; this.item = item; this.speed = 0;
    const dx = node.x - this.pos.x, dz = node.z - this.pos.z; this.gYaw = Math.atan2(dx, dz);
    const d = Math.hypot(dx, dz) || 1, want = node.reach || item.reach; this.gPos = [node.x - (dx / d) * want, node.z - (dz / d) * want]; if (node.stand) { const [x, z, a] = node.stand; this.gPos = [x, z]; this.gYaw = a; }
  }
  // --- big finds, carried in both arms. o: { pos, def } from the nests --------------------------------
  startLift(o) { this.state = 'lift'; this.t = 0; this.cargo = o; this.speed = 0; this.stance = 0; this.face(o.pos, o.def.reach); }
  /** It comes off all at once: two steps back with it in both arms. at: where its middle is at that moment. */
  startWrest(o, at) { this.state = 'wrest'; this.t = 0; this.cargo = o; this.speed = 0; this.stance = 0; this.wrestAt = at; }
  /** Set it down at `at`, a spot within arm's reach. */
  startDrop(at) { this.state = 'drop'; this.t = 0; this.speed = 0; this.stance = 0; this.dropAt = at; this.face(at, this.cargo.def.reach); }
  /** Onto the back of a pet, and tied down there. side: 1 standing at its left, -1 at its right. */
  startStow(pet, side) { this.state = 'stow'; this.t = 0; this.speed = 0; this.stance = 0; this.aloft = pet; this.side = side; }
  startUnstow(pet, side) { this.startStow(pet, side); this.state = 'unstow'; }
  /** Beside the pet, both hands on its load. The pet may shift a little meanwhile, so the spot is worked out anew each frame. */
  tying(dt) {
    const a = this.aloft, p = this.pos, s = Math.sin(a.yaw), c = Math.cos(a.yaw), m = a.model.scale.x, d = this.side * (0.5 * m + 0.25), f = -0.06 * m, k = damp(11, dt), up = this.state === 'stow', T = up ? STOW : UNSTOW, was = this.t - dt;
    a.attend = 1; p.x += (a.pos.x + c * d + s * f - p.x) * k; p.z += (a.pos.z - s * d + c * f - p.z) * k; this.yaw += wrapAngle(a.yaw - (this.side * Math.PI) / 2 - this.yaw) * k; this.speed = 0;
    if (!a.steady) { this.quit(); return; } const past = (i) => was < T[i] && this.t >= T[i];
    if (up) { if (past(0)) this.events.push('stow'); else if (past(1)) { a.bind(2); this.events.push('wrap'); } else if (past(2)) { a.bind(3); this.events.push('tied'); } if (this.t >= T[3]) { this.cargo = null; this.quit(); } }
    else { if (past(0)) { a.bind(2); this.events.push('wrap'); } else if (past(1)) { a.bind(1); this.events.push('wrap'); } else if (past(2)) { this.cargo = a.haul; this.events.push('unstow'); } if (this.t >= T[3]) this.quit(); }
  }
  /** Done, or disturbed: whatever lies on the pet stays there, tied. */
  quit() { const a = this.aloft; this.aloft = null; if (this.state === 'stow' || this.state === 'unstow') this.state = 'move'; if (a?.haul) { a.bind(3); if (this.cargo === a.haul) this.cargo = null; } }
  face(q, want) { const dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.gYaw = Math.atan2(dx, dz); this.gPos = [q.x - (dx / d) * want, q.z - (dz / d) * want]; }
  /** Arms empty at once: sold, broken or lost. */
  release() { this.cargo = null; this.quit(); if (this.state === 'wrest' || this.state === 'lift' || this.state === 'drop') this.state = 'move'; }
  /** squat 0..1, lift 0 (on the ground) .. 1 (at the chest). */
  get hold() {
    if (!this.cargo) return null; const t = this.t, s = this.state;
    if (s === 'lift') return { squat: smooth(0, 0.36, t) * (1 - smooth(0.5, LIFT_T, t)), lift: smooth(0.42, LIFT_T, t) };
    if (s === 'wrest') { const k = smooth(0, 0.16, t) * smooth(WREST_T, 0.34, t); return { squat: 0.22 * k, lift: smooth(0.05, 0.42, t), push: -1.15 * k }; }
    if (s === 'drop') return { squat: smooth(0, 0.5, t) * (1 - smooth(0.68, DROP_T, t)), lift: 1 - smooth(0.04, 0.56, t) };
    if (s === 'stow') return { squat: 0, lift: 1 - smooth(0.14, STOW[0], t), push: smooth(0.25, 0.7, t) * (1 - smooth(0.9, 1.25, t)) };
    if (s === 'unstow') return { squat: 0, lift: smooth(UNSTOW[2], UNSTOW[3] - 0.05, t), push: smooth(0.7, 1.05, t) * (1 - smooth(1.2, 1.6, t)) };
    return { squat: 0, lift: 1 };
  }
  /** Level enough to push off from: nobody hops up a cliff face. */
  firm() { const w = this.world, p = this.pos; if (w.landmarks.walkHeight(p.x, p.z) !== null) return true; const g = w.data.gradient(p.x, p.z, this.g, 1.4); return Math.hypot(g.x, g.y) < this.steep; }
  cancelGather() { this.pick = null; this.rush = 0; if (this.state === 'gather') { this.state = 'move'; this.node = null; } }

  /** Down with the sneak button, up with the jump button; once below, swimming follows the camera. */
  dive(dt, input, want, camPitch) {
    const p = this.pos, w = this.world, was = this.sink, deep = was > 0.15, tilt = camPitch - 0.16, k = Math.abs(tilt) < 0.1 ? 0 : tilt - Math.sign(tilt) * 0.1; let v = 0, held = false; if (!this.pick) { if (input.low) { v = DIVE * this.kit.swim; held = true; } else if (input.rise) { v = -DIVE * 1.15 * this.kit.swim; held = true; } else if (deep && want !== null) v = Math.sin(clamp(k * 1.25, -1.3, 1.3)) * this.speed; }
    if (this.sprinting && held) v *= 1.4; if (this.air <= 0 || this.state === 'faint') v = Math.min(v, -1.6); this.sinkV += (v - this.sinkV) * damp(4.5, dt); const max = Math.max(0, this.depth - FLOAT + 0.58); this.sink = clamp(was + this.sinkV * dt, 0, max); if (this.sink === 0 || this.sink === max) this.sinkV *= 0.6;
    if (this.sink > 0.1 && w.depths) { const c = (this.mid ||= new THREE.Vector3()).set(p.x, w.data.waterLevel(p.x, p.z) - FLOAT - this.sink + 1.05, p.z), y = c.y; if (w.depths.push(c, 0.5)) { p.x = c.x; p.z = c.z; this.sink = clamp(this.sink - (c.y - y), 0, max); } }
    if (was <= 0.32 && this.sink > 0.32) this.events.push('dive'); else if (was > 0.32 && this.sink <= 0.32) this.events.push(this.air < 35 ? 'gasp' : 'surface');
  }
  breathe(dt) {
    const p = this.pos, m = this.mount, was = this.sink; if (m) { this.sink = m.swimming && m.sink > 0.15 ? Math.max(0, this.world.data.waterLevel(m.pos.x, m.pos.z) - FLOAT - m.pos.y - 0.3) : 0; if (was <= 0.32 && this.sink > 0.32) this.events.push('dive'); else if (was > 0.32 && this.sink <= 0.32) this.events.push(this.air < 35 ? 'gasp' : 'surface'); } else if (!this.swimming) { this.sink = 0; this.sinkV = 0; } this.under = smooth(0.2, 0.42, this.sink); const spring = this.under > 0.5 && this.world.depths?.air(p.x, p.y + 1.3, p.z); this.fresh = spring;
    if (this.under > 0.5 && !spring) this.air = Math.max(0, this.air - (dt * 100) / (BREATH * this.kit.air) * (this.sprinting ? 1.6 : 1)); else this.air = Math.min(100, this.air + dt * (spring ? 42 : 65));
    if (this.air > 0) this.drown = 0.6; else if ((this.drown += dt) > 1) { this.drown = 0; this.hurt(9); }
  }

  /** What the animation needs to know about the load: how far it has been lifted and where it lies, relative to the hunter. */
  carrying() {
    const h = this.hold; if (!h) return null; const a = this.aloft, q = a ? a.berth(this.cargo.def) : this.state === 'drop' ? this.dropAt : this.state === 'lift' ? this.cargo.pos : this.state === 'wrest' ? this.wrestAt.clone() : null, o = { ...h, def: this.cargo.def, free: (this.state === 'drop' && this.t > 0.56) || (this.state === 'stow' && this.t > STOW[0]), ground: null, aloft: a ? 1 - h.lift : 0 }; if (a || this.state === 'wrest') q.y -= this.cargo.def.mid;
    if (q) { const dx = q.x - this.pos.x, dz = q.z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); o.ground = [dx * c - dz * s, q.y - this.pos.y, dx * s + dz * c]; } return o;
  }

  /** Hands busy with cloth and ropes at the saddle. */
  knots() { const t = this.t, m = this.aloft?.model.scale.x; return this.state === 'stow' && t > STOW[0] + 0.1 && t < STOW[3] - 0.12 ? { t: (t - STOW[0]) / 0.62, h: 1.2 * m, reach: 0.34, both: true } : this.state === 'unstow' && t < UNSTOW[1] + 0.1 ? { t: 0.08 + t / 0.5, h: 1.2 * m, reach: 0.34, both: true } : null; }

  update(dt, input, camYaw, camPitch = 0.16) {
    this.live(dt); this.breathe(dt); if (this.mount) { this.rideAlong(dt, input, camYaw, camPitch); return; }
    if (this.state === 'faint') input = { move: { x: 0, y: 0 }, hit: () => false }; this.picking(dt, input);
    const w = this.world, p = this.pos, prevSpeed = this.speed, prevYaw = this.yaw;
    const mag = Math.hypot(input.move.x, input.move.y);
    let want = null;
    if (mag > 0.05) { const a = Math.atan2(input.move.x, -input.move.y); want = camYaw + a; }
    this.t += dt * (this.state === 'gather' ? 1 + (this.rush || 0) : 1);
    if (input.hit('walk')) this.walkMode = !this.walkMode;

    const level = w.data.waterLevel(p.x, p.z), g0 = w.ground(p.x, p.z, p.y); this.depth = level - g0;
    const canAct = this.grounded && !this.swimming, meal = this.eating?.now; if (meal) { if (this.state === 'faint' || this.flash > 0.9) this.eating.stop(false); else if (this.swimming || !['move', 'dine'].includes(this.state) || this.cargo || this.aiming || (meal.squat && (mag > 0.5 || !this.grounded))) this.eating.stop(!meal.squat); }
    if (this.state === 'gather' && (mag > 0.35 && this.t > 0.25 || input.hit('dodge'))) this.cancelGather();
    // stance: sneak, lie flat, stand. Deep water, a full pair of arms and a throw all need more height.
    const ready = this.state === 'move' && !this.hop && canAct;
    if (ready && input.hit('sneak')) { this.stance = this.stance === 1 ? 0 : 1; this.events.push('stance'); }
    if (ready && input.hit('crawl')) { if (this.cargo) this.events.push('laden'); else { this.stance = this.stance === 2 ? 1 : 2; this.events.push('stance'); } }
    if (this.swimming || this.depth > 0.75) { this.stance = 0; if (this.swimming) this.jumpAsk = 0; } else if (this.stance === 2 && (this.depth > 0.22 || this.cargo || this.aiming || this.state !== 'move')) this.stance = 1;
    // jump: forgiving by a tenth of a second on either side of the ground
    this.jumpAsk = input.hit('dodge') ? 0.13 : this.jumpAsk - dt; this.footing = canAct ? (this.firm() ? 0.1 : 0) : this.footing - dt;
    if (this.jumpAsk > 0 && this.state === 'move' && !this.hop && !this.aiming && !this.sipping && !this.swimming && this.footing > 0 && this.vy <= 0) {
      this.jumpAsk = 0;
      if (this.stance) { this.stance = 0; this.events.push('stance'); } else if (this.cargo) this.events.push('laden');
      else if (this.stamina > 8 && !this.tired && this.depth < 0.9) { this.vy = JUMP * (1 - 0.3 * smooth(0.6, 0.85, this.wounds)); this.grounded = false; this.footing = 0; p.y += 0.02; this.stamina -= 9; this.events.push('jump'); }
    }

    let sprinting = false; const c = this.wall; c.wait -= dt; if (this.state === 'move' && !this.grab(dt, want, mag)) this.grabTree(dt, want, mag);
    c.k += ((this.state === 'climb' ? 1 : 0) - c.k) * damp(this.state === 'climb' ? 11 : 9, dt); if (c.k < 0.002) c.k = 0;
    if (this.state === 'climb') this.climb(dt, input, want, mag);
    else if (this.state === 'lift' || this.state === 'drop') {
      const k = damp(11, dt); p.x += (this.gPos[0] - p.x) * k; p.z += (this.gPos[1] - p.z) * k; this.yaw += wrapAngle(this.gYaw - this.yaw) * k; this.speed = 0;
      if (this.state === 'lift') { if (this.t - dt < 0.42 && this.t >= 0.42) this.events.push('lift'); if (this.t >= LIFT_T) this.state = 'move'; }
      else { if (this.t - dt < 0.56 && this.t >= 0.56) this.events.push('set'); if (this.t >= DROP_T) this.release(); }
    } else if (this.state === 'wrest') {
      if (this.t - dt < 0.05 && this.t >= 0.05) this.events.push('wrest'); const v = 1.9 * smooth(0, 0.12, this.t) * smooth(0.62, 0.3, this.t); this.speed = 0; this.step(-Math.sin(this.yaw) * v * dt, -Math.cos(this.yaw) * v * dt); if (this.t >= WREST_T) this.state = 'move';
    } else if (this.aloft) this.tying(dt); else if (this.state === 'dine') { const k = damp(8, dt); p.x += (this.gPos[0] - p.x) * k; p.z += (this.gPos[1] - p.z) * k; this.yaw += wrapAngle(this.gYaw - this.yaw) * k; this.speed = 0; } else if (this.state === 'gather') {
      const k = damp(this.item.act ? 5 : 11, dt); p.x += (this.gPos[0] - p.x) * k; p.z += (this.gPos[1] - p.z) * k; this.yaw += wrapAngle(this.gYaw - this.yaw) * k; this.speed = 0;
    } else {
      let target = 0;
      if (want !== null) {
        const diff = wrapAngle(want - this.yaw), air = !this.grounded && !this.swimming, rate = (this.swimming ? 4 : this.stance === 2 ? 3 : lerp(11, 6.2, smooth(2, 7, this.speed))) * (air ? 0.35 : 1);
        if (!this.aiming) this.yaw += diff * damp(rate, dt);
        target = this.swimming ? SWIM * this.kit.swim : this.aiming ? WALK * 1.25 * Math.min(1, mag / 0.7) : this.walkMode || mag < 0.55 ? Math.max(0.8, WALK * Math.min(1, mag / 0.55)) : RUN * this.kit.run;
        const limp = smooth(0.6, 0.85, this.wounds); target *= 1 - 0.38 * limp;
        if (this.stance && input.sprint && mag > 0.5 && !this.tired && ready) this.stance = 0; // dashing stands you up
        if (input.sprint && !this.aiming && limp < 0.5 && mag > 0.5 && !this.tired && this.stamina > 0) { sprinting = true; target = this.swimming ? SWIM * 1.5 * this.kit.swim : SPRINT * this.kit.run; }
        if (this.under > 0.5) target *= 0.35 + 0.65 * Math.cos(clamp((camPitch - 0.16) * 1.1, -1.4, 1.4)); if (this.pick) target = 0;
        if (this.tired) target = Math.min(target, 2.4);
        if (this.stance === 1) target = Math.min(target, SNEAK * Math.min(1, mag / 0.8)); else if (this.stance === 2) target = Math.min(target, CRAWL * Math.min(1, mag / 0.8));
        if (this.anim.w.prone > 0.05 && this.anim.w.prone < 0.9) target *= 0.25; // getting down or up
        if (this.cargo) target *= LADEN;
        if (!this.aiming) target *= 1 - 0.45 * smooth(0.6, 2.6, Math.abs(diff)); // ease off through hard turns
        if (!this.swimming) target *= 1 - 0.55 * smooth(0.15, 1.15, this.depth);
        if (this.grounded && !this.swimming && w.landmarks.walkHeight(p.x, p.z) === null) {
          const g = w.data.gradient(p.x, p.z, this.g), up = g.x * Math.sin(this.yaw) + g.y * Math.cos(this.yaw);
          target *= up > 0 ? 1 - 0.62 * smooth(0.28, 1.1, up) : 1 + 0.06 * smooth(-0.1, -0.5, up);
        }
      }
      const rate = !this.grounded && !this.swimming ? 3.5 : target > this.speed ? 13 : this.swimming ? 5 : 19; // a jump keeps its run-up
      this.speed += clamp(target - this.speed, -rate * dt, rate * dt);
      if (this.aiming) this.yaw += wrapAngle(camYaw + Math.PI - this.yaw) * damp(14, dt); if (want !== null) this.heading = want; const go = this.aiming ? this.heading ?? this.yaw : this.yaw; // sidestep while aiming
      this.step(Math.sin(go) * this.speed * dt, Math.cos(go) * this.speed * dt);
    }

    if (this.swimming) this.dive(dt, input, want, camPitch); if (this.state !== 'climb') this.settle(dt);

    // Stamina
    if (sprinting && this.speed > 3 || (this.swimming && sprinting)) this.stamina -= dt * (this.swimming ? 9 : 8) * this.kit.tire; else if (this.state !== 'climb') this.stamina += dt * (this.speed < 0.3 ? 30 : 19) * this.kit.regen;
    this.stamina = clamp(this.stamina, 0, this.maxStamina);
    if (this.stamina <= 0) this.tired = true; else if (this.stamina > 32) this.tired = false;
    this.sprinting = sprinting;

    const idt = 1 / Math.max(dt, 1e-3);
    this.accelF += ((this.speed - prevSpeed) * idt - this.accelF) * damp(10, dt); this.turn += (wrapAngle(this.yaw - prevYaw) * idt - this.turn) * damp(10, dt);
    this.sync(dt);
    // Glance towards whatever the camera (or the nearest find) points at.
    let ly = wrapAngle(camYaw + Math.PI - this.yaw); if (Math.abs(ly) > 1.9) ly = 0;
    const tgt = this.interest; let lp = 0;
    if (tgt && this.state === 'move') { const a = wrapAngle(Math.atan2(tgt.x - p.x, tgt.z - p.z) - this.yaw); if (Math.abs(a) < 1.6) { ly = a; lp = 0.35; } }
    this.anim.update(dt, { speed: this.state === 'gather' ? 0 : this.speed, accelF: this.accelF, turn: this.turn, grounded: this.grounded && !this.hop, vy: this.vy, wounds: this.wounds, aim: this.aiming === true, aimUp: this.aimUp, faint: this.state === 'faint' ? this.t : 0, stance: this.stance, carry: this.carrying(), climb: this.state === 'climb' ? { up: c.up, side: c.side, strain: smooth(35, 5, this.stamina), ...(c.tree ? { solid: (x, y, z) => c.tree.inside(x, y, z), wide: clamp(c.tree.at(c.h + 0.8)[2] * 3.1, 0.34, 1) } : null) } : null, off: OFF,
      gather: this.state === 'gather' ? { t: this.t / this.item.time, h: this.node.hang ? this.node.y - p.y : this.item.h + clamp(this.node.y - p.y, -0.25, 0.4), reach: this.node.reach || this.item.reach, act: this.item.act, dy: this.node.y - p.y - 1.08 } : this.knots(), spade: this.aiming === 'trap', pluck: this.pluck(), eat: this.eating?.pose, sit: this.eating?.sitting, swimming: this.swimming, dive: this.under > 0.01 ? { k: this.under, pitch: clamp(Math.atan2(this.sinkV, Math.max(0.25, this.speed)), -1.15, 1.15), v: Math.hypot(this.speed, this.sinkV) } : null, tired: this.tired && this.speed < 3, lookYaw: ly * 0.8, lookPitch: lp, dir: this.aiming && this.heading != null ? wrapAngle(this.heading - this.yaw) : 0 }, (x, z) => w.ground(x, z, p.y + 0.5));
    if (this.anim.footfall) this.events.push('step');
  }
}
