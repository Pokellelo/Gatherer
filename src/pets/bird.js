// A pet with wings. It hops along beside a hunter who walks, and takes to the air when they run, climb, swim or are in trouble, or just because it feels like it.
import { Pet } from './pet.js';
import { SPECIES } from './species.js';
import { PLAY } from '../world/layout.js';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const HIGH = 3; // metres above the ground from which nothing on legs can reach it
export class Bird extends Pet {
  constructor(world, save) { super(world, save); this.aloft = false; this.above = 0; this.airT = 0; this.restT = 3; this.whim = 12 + Math.random() * 14; this.patience = 1; this.fast = 0; this.linger = 0; this.lift = 0; this.sense = Math.random() < 0.5 ? 1 : -1; this.lean = this.effort = this.brake = 0; this.spot = null; this.sway = Math.random() * 6; }
  /** Old enough for it, and fit. */
  get flies() { return this.growth >= this.sp.fledge && !this.down && !this.lame && !(this.daze > 0) && this.food > 0 && !this.blown; }
  /** No weather for wings. */
  get blown() { const w = this.world.weather; return !!w && !this.home && (w.wind > 0.5 || w.rain > 0.9); }
  get wading() { return this.flies; }
  /** Why not, in a few words. */
  get grounds() { return this.growth < this.sp.fledge ? 'is too young to fly' : this.blown ? 'will not fly in this weather' : this.food <= 0 ? 'is too hungry to fly' : 'is too badly hurt to fly'; }
  get steady() { return !this.aloft && super.steady; }
  /** Out of reach of whatever walks. */
  get high() { return !!this.aloft && this.above > HIGH; }
  /** On foot it is nothing to boast of; the wings are something else. */
  get cruise() { return super.top; }
  get top() { return this.aloft ? super.top : this.by(this.sp.foot) * lerp(1, 0.6, this.wound / 100) * (this.food <= 0 ? 0.6 : 1); }

  command(order, yaw) {
    super.command(order, yaw); this.spot = null; if (this.aloft) { this.airT = Math.max(this.airT, 3); if (order === 'stay' || order === 'wander') this.settleBy(this.pos.x, this.pos.z); else this.linger = 5; } else if (order === 'lure' && this.flies) this.rise();
  }
  near(player, camYaw, dist) { super.near(player, camYaw, dist); this.alight(); const p = this.pos, lvl = this.world.data.waterLevel(p.x, p.z); if (this.flies && lvl - p.y > this.float) { p.y = lvl + 1.5; this.rise(); this.above = 1.5; } }
  place(x, z, yaw) { super.place(x, z, yaw); this.aloft = false; }
  lodge() { super.lodge(); this.alight(); }
  knock(x, z, up) { this.alight(); super.knock(x, z, up); }
  /** Somewhere to come down close to x, z, and no higher or lower than y. Told to stay there, that is where it waits. */
  settleBy(x, z, y = null) { for (const r of [0, 4, 9, 16, 26, 42, 64]) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i * 0.628 + r, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (this.open(X, Z) && (y === null || Math.abs(this.world.ground(X, Z, y + 1) - y) < 3)) { this.spot = [X, Z]; if (this.post && this.order !== 'lure') this.post = [X, Z]; return true; } } return false; }

  rise() { if (this.aloft || !this.flies) return; this.aloft = true; this.airT = this.sink = this.sinkV = this.above = 0; this.lift = 2.4; this.grounded = this.swimming = false; this.vy = 0; this.speed = Math.max(this.speed, 2.2); this.effort = 1; this.brake = 0; this.linger = 7 + Math.random() * 9; this.idle = 0; this.goal = this.mark = this.spot = null; this.events.push('wings'); }
  /** Back on its feet. */
  alight() { this.aloft = false; if (this.rig) this.rig.air = null; this.above = 0; this.restT = 2.5 + Math.random() * 2; this.whim = 16 + Math.random() * 26; this.patience = 0.6 + Math.random() * 4; this.fast = 0; this.spot = null; this.slide.set(0, 0); }

  act(dt, player, camYaw) {
    if (this.aloft) { this.soar(dt, player); return; } this.restT -= dt; const t = player.pos, p = this.pos, d = Math.hypot(t.x - p.x, t.z - p.z), b = this.threat, heel = this.order === 'follow';
    if (this.flies && !this.home && !(this.attend > 0)) {
      this.fast = heel && player.speed > this.top * 0.85 ? this.fast + dt : 0; if (this.speed > 0.5 || this.order === 'wander') this.whim -= dt * (heel ? 1 : 0.5); const urge = player.swimming || player.state === 'climb' || d > 13 || this.bankT > 0 || Math.abs(t.y - p.y) > 4;
      if (b || this.swimming || this.order === 'lure' || (heel && ((urge && this.restT < 0) || this.fast > this.patience)) || (this.whim < 0 && !player.stance)) { this.rise(); this.soar(dt, player); return; }
    } super.act(dt, player, camYaw);
  }
  seek(dt, bait) { if (!this.aloft) return super.seek(dt, bait); if (!this.spot) this.settleBy(bait.p.x, bait.p.z); this.soar(dt, null); return null; }

  /** One frame in the air: where to, how high, then wings and weight do the rest. */
  soar(dt, player) {
    const p = this.pos, prev = this.yaw, w = this.world, D = w.data, s = this.model.scale.x, b = this.threat, top = this.cruise, floor = (x, z) => Math.max(D.waterLevel(x, z), w.ground(x, z, p.y + 0.5)); this.airT += dt; this.sway += dt; this.noise = this.depth = this.idle = this.attend = 0; this.soft = this.grounded = this.swimming = this.sprinting = false; this.moving = true; this.crumbs.length = 0;
    if (this.order === 'lure') this.calling(dt); const lure = this.order === 'lure', wait = this.post && this.order !== 'follow', climbs = !wait && player?.state === 'climb'; let home = wait || !player ? { x: this.post?.[0] ?? p.x, y: 0, z: this.post?.[1] ?? p.z } : player.pos, v = Math.min(5.4, top * 0.6), rad = lure ? 8 : 6.2, alt = lure ? 5.2 : 3.2; if (wait || !player) home.y = floor(home.x, home.z);
    if (!this.flies) { if (!this.spot) this.settleBy(p.x, p.z); } else if (b) { this.spot = null; alt = 7.5; rad = 8; } else if (player) { // has it a reason to stay up?
      const calm = wait ? !lure : !player.swimming && !climbs && player.speed < 3; if (!calm) this.linger = Math.max(this.linger, 1.2); else this.linger -= dt * (player.stance && !wait ? 4 : 1);
      if (this.spot && !wait && this.airT > 2 && (!calm || Math.hypot(this.spot[0] - home.x, this.spot[1] - home.z) > 14)) this.spot = null; if (!this.spot && this.linger < 0 && this.airT > 4) { const a = Math.atan2(p.x - home.x, p.z - home.z), q = wait ? 0 : 2.8; if (!this.settleBy(home.x + Math.sin(a) * q, home.z + Math.cos(a) * q, home.y)) this.linger = 4; }
    }
    let tx, tz; if (this.spot) [tx, tz] = this.spot; else {
      let cx = home.x, cz = home.z; if (climbs) { const g = D.gradient(cx, cz, this.g, 2), l = Math.hypot(g.x, g.y); if (l > 0.3) { cx -= (g.x / l) * 7; cz -= (g.y / l) * 7; } } const pv = wait || !player || climbs ? 0 : player.speed, ox = p.x - cx, oz = p.z - cz, far = Math.hypot(ox, oz);
      if (pv > 2.5) { const a = player.mount ? player.mount.yaw : player.yaw, fx = Math.sin(a), fz = Math.cos(a), q = this.sense * (2.4 + Math.sin(this.sway * 0.4)); cx += fx * (2.5 + pv * 0.4) + fz * q; cz += fz * (2.5 + pv * 0.4) - fx * q; const along = (cx - p.x) * fx + (cz - p.z) * fz; tx = cx + fx * 5; tz = cz + fz * 5; v = clamp(pv + along * 0.55 + Math.max(0, far - 14) * 0.3, 3.4, top); } // over the shoulder of somebody in a hurry
      else if (far > rad * 2.2) { tx = cx; tz = cz; v = clamp(v + (far - rad * 2.2) * 0.3, 4, top); } else { const r = rad * (1 + 0.16 * Math.sin(this.sway * 0.5)), a = Math.atan2(ox, oz) + this.sense * clamp(0.75 - (far - r) * 0.08, 0.3, 1.1); tx = cx + Math.sin(a) * r; tz = cz + Math.cos(a) * r; } // round and round
      if (b) v = top;
    }
    const land = !!this.spot, goal = Math.hypot(tx - p.x, tz - p.z), diff = wrapAngle(Math.atan2(tx - p.x, tz - p.z) - this.yaw); if (land) v = clamp(goal * 0.95 + 0.6, 1.2, v); const rate = land ? 3.4 : 2.1; this.yaw += clamp(diff * 2.6, -rate, rate) * dt; this.lean += (clamp(-diff * 0.8, -0.62, 0.62) * (land ? 0.5 : 1) - this.lean) * damp(4, dt);
    // never lower than what lies ahead
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), here = floor(p.x, p.z); let base = here; if (!land || goal > 5) for (const k of [3, 7, 12]) base = Math.max(base, floor(p.x + fx * k, p.z + fz * k) - k * 0.12); this.above = p.y - here; const up = land ? here + clamp((goal - 0.7) * 0.5, 0, 4) : Math.max(base + (b ? 6 : 2.1), Math.max(home.y, Math.min(here, home.y + 4)) + alt + 0.6 * Math.sin(this.sway * 0.7)), climb = clamp((up - p.y) * 1.5, land ? -2.6 : this.above > 9 ? -6.5 : -3, 4.4);
    this.lift += (climb - this.lift) * damp(3.4, dt); const close = land ? smooth(4, 1, goal) * smooth(3, 1, this.above) : 0; this.brake += (close - this.brake) * damp(7, dt); this.speed += clamp(v * (1 - 0.35 * smooth(0.8, 2.6, Math.abs(diff))) - this.speed, -9 * dt, 6.5 * dt);
    const x0 = p.x, z0 = p.z, len = this.speed * dt; if (floor(p.x + fx * (len + 0.6 * s), p.z + fz * (len + 0.6 * s)) < p.y + 0.5) { p.x += fx * len; p.z += fz * len; w.veg.collide(p, 0.35 * s); w.landmarks.collide(p, 0.35 * s); p.x = clamp(p.x, -PLAY, PLAY); p.z = clamp(p.z, -PLAY, PLAY); }
    if (Math.hypot(p.x - x0, p.z - z0) < len * 0.35 && this.speed > 1) { this.lift = Math.max(this.lift, 2.8); this.speed = Math.max(1.5, this.speed - 12 * dt); if (!this.veer) { this.veer = 1.2; this.sense *= -1; } this.yaw += this.sense * 1.6 * dt; } this.veer = Math.max(0, (this.veer || 0) - dt); // up and round whatever is in the way
    p.y += this.lift * dt; const low = floor(p.x, p.z); if (p.y < low + (land ? 0 : 0.35)) { p.y = Math.min(low + (land ? 0 : 0.35), p.y + 6 * dt + Math.max(0, -this.lift * dt)); this.lift = Math.max(this.lift, 0); }
    const g = w.ground(p.x, p.z, p.y + 0.5); if (land && p.y - g < 0.08 && goal < 2.4 && D.waterLevel(p.x, p.z) < g + 0.1) { p.y = g; this.grounded = true; this.alight(); this.vy = 0; this.speed = Math.min(this.speed, 1.2); this.rig.land(5); this.events.push('perch'); }
    else { const glide = !land && !b && this.airT > 2.2 && Math.sin(this.sway * 0.83) > 0.3 && climb < 0.9 && Math.abs(diff) < 1.1; this.effort += ((glide ? 0 : lerp(0.55, 1, clamp(smooth(0, 3, this.lift) + (this.airT < 0.8 ? 1 : 0) + close * 0.6, 0, 1))) - this.effort) * damp(5, dt); this.rig.air = { bank: this.lean, climb: this.lift, effort: clamp(this.effort, 0, 1), brake: this.brake }; }
    if (player && this.order === 'follow' && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > 110) { this.near(player); this.finish(dt, this.yaw, 0); return; } this.finish(dt, prev, this.spot || lure ? 0 : clamp(wrapAngle(Math.atan2(home.x - p.x, home.z - p.z) - this.yaw), -0.9, 0.9) * 0.6); if (this.rig.flap) this.events.push('flap');
  }
}
/** The right kind of companion for what was saved. */
export const petOf = (world, s) => new (SPECIES[s?.species]?.can.fly ? Bird : Pet)(world, SPECIES[s?.species] ? s : { ...s, species: 'armadillo' });
