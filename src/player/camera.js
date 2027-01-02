// Hunter-style follow camera: orbits behind the shoulder line, hugs terrain, recentres on demand.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const DIST = [3.3, 4.9, 7.2];
export class FollowCamera {
  constructor(camera, world) {
    this.camera = camera; this.world = world; this.yaw = 0; this.pitch = 0.16; this.zoom = 1; this.dist = DIST[1]; this.cur = DIST[1];
    this.focus = new THREE.Vector3(); this.recenter = null; this.follow = true; this.side = 0; this.fov = 54; this.shake = 0;
  }
  snap(player) { this.focus.copy(player.pos).y += 1.42; this.yaw = player.yaw + Math.PI; this.pitch = 0.16; this.cur = this.dist; this.place(); }

  update(dt, input, player) {
    if (input.look.x || input.look.y) this.recenter = null;
    this.yaw -= input.look.x; this.pitch = clamp(this.pitch + input.look.y, -0.62, 1.15);
    if (input.hit('recenter')) this.recenter = { yaw: player.yaw + Math.PI, t: 0 };
    if (input.hit('zoom')) this.zoom = (this.zoom + 1) % 3;
    if (input.wheel && !player.aiming) this.zoom = clamp(this.zoom + Math.sign(input.wheel), 0, 2);
    if (this.recenter) {
      const r = this.recenter; r.t += dt; const k = damp(13, dt);
      this.yaw += wrapAngle(r.yaw - this.yaw) * k; this.pitch += (0.16 - this.pitch) * k;
      if (r.t > 0.5) this.recenter = null;
    } else if (this.follow && input.device !== 'kb' && !input.padLook && player.speed > 1) {
      // On a pad the view drifts round to the direction of travel.
      const d = wrapAngle(player.yaw + Math.PI - this.yaw);
      this.yaw += Math.sin(d) * 0.75 * dt * smooth(1, 5, player.speed) * (Math.abs(d) < 2.5 ? 1 : 0);
    }
    const aim = player.aiming ? 1 : 0; this.side += (aim - this.side) * damp(9, dt); if (aim) this.recenter = null;
    this.dist += ((aim ? 3.1 : player.state === 'dine' ? 2.7 : DIST[this.zoom] + (player.mount ? 2.1 : 0)) - this.dist) * damp(7, dt);
    const sink = player.mount ? 2.0 : player.state === 'faint' ? 0.5 : player.state === 'dine' ? 0.92 : player.swimming ? 0.95 : player.state === 'climb' ? 1.15 : player.state === 'gather' || player.state === 'lift' || player.state === 'drop' ? 1.12 : [1.42, 1.1, 0.55][player.stance];
    const kx = damp(16, dt), ky = damp(player.grounded ? 9 : 14, dt);
    this.focus.x += (player.pos.x - this.focus.x) * kx; this.focus.z += (player.pos.z - this.focus.z) * kx;
    this.focus.y += (player.pos.y + sink - this.focus.y) * ky;
    const fov = 54 + 6 * smooth(5, 7.4, player.speed) * (player.swimming ? 0 : 1) + 6 * smooth(8, 12.5, player.speed);
    this.fov += (fov - this.fov) * damp(4, dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
    this.deep = player.under > 0.5; this.shake = Math.max(0, this.shake - dt * 2.6); this.place(dt);
    player.model.visible = this.cur > 0.8; // backed against a wall: look past the hunter, not through them
  }

  place(dt = 1) {
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp, f = this.view ||= new THREE.Vector3(), w = this.world; f.copy(this.focus);
    // over the right shoulder while aiming, unless a wall is there
    for (let o = 0.72 * this.side; o > 0.02; o -= 0.11) { const x = f.x + Math.cos(this.yaw) * o, z = f.z - Math.sin(this.yaw) * o; if (!w.landmarks.blocks(x, f.y, z)) { f.x = x; f.z = z; f.y += 0.12 * this.side; break; } }
    // March outwards until terrain would block the view.
    let free = this.dist;
    for (let i = 1; i <= 16; i++) {
      const d = (i / 16) * this.dist, x = f.x + dx * d, z = f.z + dz * d, y = f.y + dy * d;
      if (w.data.height(x, z) + 0.32 > y) { free = Math.max(0.9, ((i - 1) / 16) * this.dist); break; }
      if (w.landmarks.blocks(x, y, z)) { // walls: find the exact gap, they can be right behind the hunter
        let a = ((i - 1) / 16) * this.dist, b = d; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (w.landmarks.blocks(f.x + dx * m, f.y + dy * m, f.z + dz * m)) b = m; else a = m; }
        free = Math.max(0.35, a - 0.02); break;
      }
    }
    if (this.deep && w.depths) free = Math.min(free, w.depths.free(f, { x: dx, y: dy, z: dz }, free));
    this.cur = free < this.cur ? lerp(this.cur, free, damp(22, dt)) : lerp(this.cur, free, damp(4, dt));
    const c = this.camera.position; c.set(f.x + dx * this.cur, f.y + dy * this.cur, f.z + dz * this.cur);
    const lv = w.data.waterLevel(c.x, c.z), bed = w.data.height(c.x, c.z) + 0.3; c.y = Math.max(c.y, bed); // above or below the surface, never half in it
    if (this.deep && lv - bed > 0.3) c.y = Math.min(c.y, lv - 0.24); else c.y = Math.max(c.y, lv + 0.22);
    this.camera.lookAt(f.x, f.y, f.z);
    if (this.shake > 0) { const s = this.shake * this.shake * 0.05, t = performance.now() * 0.05; this.camera.rotateX(Math.sin(t * 1.7) * s); this.camera.rotateZ(Math.sin(t * 2.3 + 1) * s); }
    this.camera.updateMatrixWorld();
  }
}
