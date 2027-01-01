import * as THREE from 'three';
import { createHunter } from './hunter.js';
import { Animator } from './animator.js';
import { Basket } from './basket.js';
import { CAMP, PLAY } from '../world/layout.js';
import { U } from '../render/shared.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const WALK = 1.75, RUN = 4.7, SPRINT = 7.3, SWIM = 2.3, ROLL_T = 0.74, FLOAT = 1.28;
const HUNGER = 100 / (14 * 60); // food lost per second at an easy pace: a full bar lasts about 14 minutes
const STEEP = 1.12; // rise/run the hunter can no longer climb

export class Player {
  constructor(world) {
    this.world = world;
    const h = createHunter(world.env);
    this.model = h.root; this.anim = new Animator(h); this.basket = this.anim.basket = new Basket(h.bones.back);
    this.pos = new THREE.Vector3(CAMP.x + 1.5, 0, CAMP.z + 7); this.yaw = 0.35; this.speed = 0; this.vy = 0; this.grounded = true; this.swimming = false;
    this.state = 'move'; this.t = 0; this.stamina = 100; this.food = 100; this.tired = false; this.walkMode = false; this.slide = new THREE.Vector2(); this.g = new THREE.Vector2(); this.events = [];
    this.turn = 0; this.accelF = 0; this.look = { yaw: 0, pitch: 0 }; this.depth = 0; this.warp(this.pos.x, this.pos.z, this.yaw);
  }
  warp(x, z, yaw = this.yaw) {
    this.pos.set(x, 0, z); this.pos.y = this.world.ground(x, z); this.yaw = yaw; this.speed = 0; this.vy = 0; this.grounded = true; this.swimming = false; this.state = 'move'; this.node = null; this.slide.set(0, 0); this.sync();
  }
  /** Below half food the stamina bar itself shrinks, down to half length when starving. */
  get maxStamina() { return 50 + Math.min(50, this.food); }
  hunger(dt) { this.food = Math.max(0, this.food - dt * HUNGER * (this.sprinting ? 2.5 : this.swimming ? 1.6 : 1)); }
  eat(item) { this.food = Math.min(100, this.food + item.food); }
  sync() { this.model.position.copy(this.pos); this.model.rotation.y = this.yaw; U.uPlayer.value.copy(this.pos); }

  startGather(node, item) {
    this.state = 'gather'; this.t = 0; this.node = node; this.item = item; this.speed = 0;
    const dx = node.x - this.pos.x, dz = node.z - this.pos.z; this.gYaw = Math.atan2(dx, dz);
    const d = Math.hypot(dx, dz) || 1, want = item.reach; this.gPos = [node.x - (dx / d) * want, node.z - (dz / d) * want];
  }
  cancelGather() { if (this.state === 'gather') { this.state = 'move'; this.node = null; } }

  /** Try a horizontal move; cliffs deflect it along their contour. */
  step(dx, dz) {
    const w = this.world, p = this.pos, d = Math.hypot(dx, dz);
    if (d < 1e-6) return;
    const onWalk = () => w.landmarks.walkHeight(p.x + dx, p.z + dz) !== null;
    const blocked = (x, z) => { const len = Math.hypot(x, z); return w.ground(p.x + x, p.z + z, p.y) - p.y > STEEP * 1.12 * len + 0.06; };
    if (!this.swimming && this.grounded && !onWalk() && blocked(dx, dz)) {
      const g = w.data.gradient(p.x + dx, p.z + dz, this.g, 0.9), l = Math.hypot(g.x, g.y) || 1, nx = g.x / l, nz = g.y / l, into = Math.max(0, dx * nx + dz * nz);
      dx -= nx * into; dz -= nz * into;
      if (blocked(dx, dz)) { this.speed *= 0.8; return; }
    }
    p.x += dx; p.z += dz;
    w.veg.collide(p, 0.3); w.landmarks.collide(p, 0.3);
    const lim = PLAY; if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) { p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); this.events.push('edge'); }
  }

  update(dt, input, camYaw) {
    const w = this.world, p = this.pos, prevSpeed = this.speed, prevYaw = this.yaw;
    const mag = Math.hypot(input.move.x, input.move.y);
    let want = null;
    if (mag > 0.05) { const a = Math.atan2(input.move.x, -input.move.y); want = camYaw + a; }
    this.t += dt;
    if (input.hit('walk')) this.walkMode = !this.walkMode;

    const level = w.data.waterLevel(p.x, p.z), g0 = w.ground(p.x, p.z, p.y); this.depth = level - g0;
    const canAct = this.grounded && !this.swimming;
    if (this.state === 'gather' && (mag > 0.35 && this.t > 0.25 || input.hit('dodge'))) this.cancelGather();
    if (this.state === 'move' && input.hit('dodge') && canAct && this.stamina > 12 && !this.tired && this.depth < 0.9) {
      this.state = 'roll'; this.t = 0; this.stamina -= 17; if (want !== null) this.yaw = want; this.events.push('roll');
    }

    let sprinting = false;
    if (this.state === 'roll') {
      const k = this.t / ROLL_T; this.speed = lerp(6.6, 1.6, smooth(0.35, 1, k));
      if (k >= 1) { this.state = 'move'; this.speed = mag > 0.3 ? 3.2 : 0.8; }
      this.step(Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt);
    } else if (this.state === 'gather') {
      const k = damp(11, dt); p.x += (this.gPos[0] - p.x) * k; p.z += (this.gPos[1] - p.z) * k; this.yaw += wrapAngle(this.gYaw - this.yaw) * k; this.speed = 0;
    } else {
      let target = 0;
      if (want !== null) {
        const diff = wrapAngle(want - this.yaw), rate = this.swimming ? 4 : lerp(11, 6.2, smooth(2, 7, this.speed));
        this.yaw += diff * damp(rate, dt);
        target = this.swimming ? SWIM : this.walkMode || mag < 0.55 ? Math.max(0.8, WALK * Math.min(1, mag / 0.55)) : RUN;
        if (input.sprint && mag > 0.5 && !this.tired && this.stamina > 0) { sprinting = true; target = this.swimming ? SWIM * 1.5 : SPRINT; }
        if (this.tired) target = Math.min(target, 2.4);
        target *= 1 - 0.45 * smooth(0.6, 2.6, Math.abs(diff)); // ease off through hard turns
        if (!this.swimming) target *= 1 - 0.55 * smooth(0.15, 1.15, this.depth);
        if (this.grounded && !this.swimming && w.landmarks.walkHeight(p.x, p.z) === null) {
          const g = w.data.gradient(p.x, p.z, this.g), up = g.x * Math.sin(this.yaw) + g.y * Math.cos(this.yaw);
          target *= up > 0 ? 1 - 0.62 * smooth(0.28, 1.1, up) : 1 + 0.06 * smooth(-0.1, -0.5, up);
        }
      }
      const rate = target > this.speed ? 13 : this.swimming ? 5 : 19;
      this.speed += clamp(target - this.speed, -rate * dt, rate * dt);
      this.step(Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt);
    }

    // Slide down faces that are too steep to stand on.
    if (this.grounded && !this.swimming && w.landmarks.walkHeight(p.x, p.z) === null) {
      const g = w.data.gradient(p.x, p.z, this.g, 1.4), l = Math.hypot(g.x, g.y), k = smooth(STEEP * 1.02, STEEP * 1.5, l);
      if (k > 0) { this.slide.x -= (g.x / l) * 15 * k * dt; this.slide.y -= (g.y / l) * 15 * k * dt; }
      this.slide.multiplyScalar(1 - damp(k > 0 ? 1.4 : 9, dt));
      if (this.slide.lengthSq() > 0.01) { p.x += this.slide.x * dt; p.z += this.slide.y * dt; w.veg.collide(p, 0.3); }
    } else this.slide.multiplyScalar(0.9);

    // Vertical motion
    const ground = w.ground(p.x, p.z, p.y), lvl = w.data.waterLevel(p.x, p.z), depth = lvl - ground;
    const wasSwim = this.swimming;
    if (this.swimming) this.swimming = depth > FLOAT - 0.12; else if (depth > FLOAT && p.y < lvl - FLOAT + 0.1) this.swimming = true;
    if (this.swimming) {
      if (!wasSwim) { this.events.push('splash'); if (this.state !== 'move') { this.state = 'move'; this.node = null; } }
      this.grounded = false; this.vy = 0; p.y += (lvl - FLOAT + Math.sin(performance.now() * 0.0016) * 0.035 - p.y) * damp(6, dt);
    } else if (this.grounded || wasSwim) {
      if (ground < p.y - 0.42 - this.speed * dt) { this.grounded = false; this.vy = 0; }
      else { this.grounded = true; p.y += (ground - p.y) * (Math.abs(ground - p.y) < 0.02 ? 1 : damp(26, dt)); if (p.y < ground - 0.12) p.y = ground - 0.12; }
    }
    if (!this.grounded && !this.swimming) {
      this.vy -= 19 * dt; p.y += this.vy * dt; this.slide.multiplyScalar(0.995); p.x += this.slide.x * dt; p.z += this.slide.y * dt;
      if (p.y <= ground) { p.y = ground; this.grounded = true; this.anim.land(-this.vy); if (this.vy < -4) this.events.push('land'); if (this.vy < -13) { this.speed = 0; } this.vy = 0; }
    }

    // Stamina
    if (sprinting && this.speed > 3 || (this.swimming && sprinting)) this.stamina -= dt * (this.swimming ? 9 : 8); else if (this.state !== 'roll') this.stamina += dt * (this.speed < 0.3 ? 30 : 19);
    this.stamina = clamp(this.stamina, 0, this.maxStamina);
    if (this.stamina <= 0) this.tired = true; else if (this.stamina > 32) this.tired = false;
    this.sprinting = sprinting;

    const idt = 1 / Math.max(dt, 1e-3);
    this.accelF += ((this.speed - prevSpeed) * idt - this.accelF) * damp(10, dt); this.turn += (wrapAngle(this.yaw - prevYaw) * idt - this.turn) * damp(10, dt);
    this.sync();
    // Glance towards whatever the camera (or the nearest find) points at.
    let ly = wrapAngle(camYaw + Math.PI - this.yaw); if (Math.abs(ly) > 1.9) ly = 0;
    const tgt = this.interest; let lp = 0;
    if (tgt && this.state === 'move') { const a = wrapAngle(Math.atan2(tgt.x - p.x, tgt.z - p.z) - this.yaw); if (Math.abs(a) < 1.6) { ly = a; lp = 0.35; } }
    this.anim.update(dt, { speed: this.state === 'gather' ? 0 : this.speed, accelF: this.accelF, turn: this.turn, grounded: this.grounded, vy: this.vy, rollK: this.state === 'roll' ? this.t / ROLL_T : -1,
      gather: this.state === 'gather' ? { t: this.t / this.item.time, h: this.item.h + clamp(this.node.y - p.y, -0.25, 0.4), reach: this.item.reach } : null, swimming: this.swimming, tired: this.tired && this.speed < 3, lookYaw: ly * 0.8, lookPitch: lp }, (x, z) => w.ground(x, z, p.y + 0.5));
    if (this.anim.footfall) this.events.push('step');
  }
}
