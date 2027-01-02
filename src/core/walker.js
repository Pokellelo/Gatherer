// Ground movement shared by the hunter and every pet: slopes, sliding, swimming, falling, obstacles.
import * as THREE from 'three';
import { PLAY } from '../world/layout.js';
import { clamp, damp, smooth } from './math.js';

export class Walker {
  /** radius: collision size, float: depth at which it swims, steep: rise/run it can no longer climb. */
  constructor(world, { radius = 0.3, float = 1.28, steep = 1.12 } = {}) {
    Object.assign(this, { world, radius, float, steep });
    this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.vy = 0; this.grounded = true; this.swimming = false; this.depth = 0;
    this.slide = new THREE.Vector2(); this.g = new THREE.Vector2(); this.events = [];
  }
  onSplash() {}
  /** Touchdown at v m/s. */
  onLand() {}

  place(x, z, yaw = this.yaw) { this.pos.set(x, 0, z); this.pos.y = this.world.ground(x, z); this.yaw = yaw; this.speed = 0; this.vy = 0; this.grounded = true; this.swimming = false; this.slide.set(0, 0); }

  /** Try a horizontal move; cliffs deflect it along their contour. */
  step(dx, dz) {
    const w = this.world, p = this.pos;
    if (Math.hypot(dx, dz) < 1e-6) return;
    const onWalk = () => w.landmarks.walkHeight(p.x + dx, p.z + dz) !== null;
    const blocked = (x, z) => { const len = Math.hypot(x, z); return w.ground(p.x + x, p.z + z, p.y) - p.y > this.steep * 1.12 * len + 0.06; };
    const sunk = this.swimming && this.sink > 0.3, wall = (x, z) => w.data.height(p.x + x, p.z + z) - p.y - 0.62 > 1.7 * Math.hypot(x, z) + 0.05; // a diver glides up slopes but not through walls
    if (sunk && wall(dx, dz)) { const g = w.data.gradient(p.x + dx, p.z + dz, this.g, 0.9), l = Math.hypot(g.x, g.y) || 1, into = Math.max(0, (dx * g.x + dz * g.y) / l); dx -= (g.x / l) * into; dz -= (g.y / l) * into; if (wall(dx, dz)) { this.speed *= 0.8; return; } }
    if (!this.swimming && !onWalk() && blocked(dx, dz)) { // in the air too, so nobody jumps up a cliff
      const g = w.data.gradient(p.x + dx, p.z + dz, this.g, 0.9), l = Math.hypot(g.x, g.y) || 1, nx = g.x / l, nz = g.y / l, into = Math.max(0, dx * nx + dz * nz);
      dx -= nx * into; dz -= nz * into;
      if (blocked(dx, dz)) { this.speed *= 0.8; return; }
    }
    p.x += dx; p.z += dz;
    w.veg.collide(p, this.radius); w.landmarks.collide(p, this.radius); w.pits?.collide(p, this.radius, this); w.webs?.collide(p, this.radius);
    const lim = PLAY; if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) { p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); this.events.push('edge'); }
  }

  /** Sliding, buoyancy and gravity. Call once per frame after step(). */
  settle(dt) {
    const w = this.world, p = this.pos, F = this.float;
    // Slide down faces that are too steep to stand on.
    if (this.grounded && !this.swimming && w.landmarks.walkHeight(p.x, p.z) === null) {
      const g = w.data.gradient(p.x, p.z, this.g, 1.4), l = Math.hypot(g.x, g.y), k = smooth(this.steep * 1.02, this.steep * 1.5, l);
      if (k > 0) { this.slide.x -= (g.x / l) * 15 * k * dt; this.slide.y -= (g.y / l) * 15 * k * dt; }
      this.slide.multiplyScalar(1 - damp(k > 0 ? 1.4 : 9, dt));
      if (this.slide.lengthSq() > 0.01) { p.x += this.slide.x * dt; p.z += this.slide.y * dt; w.veg.collide(p, this.radius); }
    } else if (this.grounded || this.swimming) this.slide.multiplyScalar(0.9);

    const ground = w.ground(p.x, p.z, p.y), lvl = w.data.waterLevel(p.x, p.z), depth = lvl - ground, wasSwim = this.swimming;
    if (this.swimming) this.swimming = depth > F - 0.12; else if (depth > F && p.y < lvl - F + 0.1) this.swimming = true;
    if (this.swimming) {
      if (!wasSwim) { this.events.push('splash'); this.onSplash(); }
      this.grounded = false; this.vy = 0; const sink = this.sink || 0; p.y += (lvl - F - sink + Math.sin(performance.now() * 0.0016) * 0.035 * Math.max(0, 1 - sink * 2) - p.y) * damp(6 + Math.min(14, sink * 40), dt);
    } else if (this.grounded || wasSwim) {
      if (ground < p.y - 0.42 - this.speed * dt) { this.grounded = false; this.vy = 0; }
      else { this.grounded = true; p.y += (ground - p.y) * (Math.abs(ground - p.y) < 0.02 ? 1 : damp(26, dt)); if (p.y < ground - 0.12) p.y = ground - 0.12; }
    }
    if (!this.grounded && !this.swimming) {
      this.vy -= 19 * dt; p.y += this.vy * dt; this.slide.multiplyScalar(0.995); p.x += this.slide.x * dt; p.z += this.slide.y * dt;
      if (p.y <= ground) { const v = -this.vy; p.y = ground; this.grounded = true; this.vy = 0; if (v > 4) this.events.push('land'); if (v > 13) this.speed = 0; this.onLand(v); }
    }
  }
}
/** Damage from a fall: harmless up to about 4 m, deadly from about 22 m. */
export const fallDamage = (v) => Math.max(0, v - 12.5) * 6;
