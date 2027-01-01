// Throwing bait: the arc preview, flight with bounces and water, and the scent that draws creatures in.
import * as THREE from 'three';
import { baitGeometry } from './bait.js';
import { itemMaterial } from '../world/gatherables.js';
import { ITEM } from '../world/items.js';
import { PLAY } from '../world/layout.js';
import { clamp, hash2, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const G = 15, SPEED = 14, R = 0.07, STEP = 1 / 60, DOTS = 26, BITS = 48, LIFE = 75; // a bait keeps its scent for LIFE seconds

export class Baits {
  constructor(world, scene) {
    this.world = world; this.list = []; this.events = []; this.mat = itemMaterial(false); this.group = new THREE.Group(); scene.add(this.group);
    const glow = (o) => new THREE.MeshBasicMaterial({ color: 0xffe7b0, transparent: true, opacity: o, depthWrite: false, depthTest: false });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glow(0.85), DOTS); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 40).rotateX(-Math.PI / 2), glow(0.9)); this.spot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20).rotateX(-Math.PI / 2), glow(0.9)); this.ring.add(this.spot);
    this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 }), BITS); this.puffs = []; this.next = 0; this.bits.setColorAt(0, new THREE.Color(1, 1, 1));
    for (const m of [this.dots, this.ring, this.bits]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 80; this.group.add(m); } this.spot.renderOrder = 80; this.t = 0;
  }
  /** Where a throw starts and how fast, for a hunter at p looking along the camera. */
  launch(p, camYaw, camPitch) {
    const yaw = camYaw + Math.PI, e = clamp(0.5 - camPitch * 1.25, -0.5, 1.15), f = V(Math.sin(yaw), 0, Math.cos(yaw)), right = V(-f.z, 0, f.x);
    return { p: V(p.x, p.y + 1.62, p.z).addScaledVector(f, 0.3).addScaledVector(right, 0.26), v: f.multiplyScalar(Math.cos(e) * SPEED).add(V(0, Math.sin(e) * SPEED, 0)) };
  }
  /** Advance a body one step; true on contact. Used for both the preview and the real thing, so they agree. */
  fly(o, dt) {
    const w = this.world, p = o.p, v = o.v; v.y -= G * dt; p.addScaledVector(v, dt); o.hit = null;
    const q = { x: p.x, y: p.y - 0.3, z: p.z }; w.veg.collide(q, R); w.landmarks.collide(q, R); const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { p.x = q.x; p.z = q.z; const nx = dx / d, nz = dz / d, into = v.x * nx + v.z * nz; if (into < 0) { v.x -= 1.35 * into * nx; v.z -= 1.35 * into * nz; } v.multiplyScalar(0.7); o.hit = 'wall'; }
    const g = w.ground(p.x, p.z, p.y + 0.5), lvl = w.data.waterLevel(p.x, p.z);
    if (lvl > g + 0.15 && p.y < lvl) { o.hit = 'water'; p.y = lvl; return true; }
    if (p.y < g + R) { p.y = g + R; o.hit = 'ground'; return true; } return !!o.hit;
  }
  /** Show the arc for a launch, or hide it with null. */
  preview(l) {
    this.dots.visible = this.ring.visible = !!l; if (!l) return; const o = { p: l.p.clone(), v: l.v.clone() }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), pts = [o.p.clone()]; let hit = false;
    for (let i = 0; i < 240 && !hit; i++) { hit = this.fly(o, STEP); if (i % 3 === 2) pts.push(o.p.clone()); } this.land = o.p.clone();
    const shift = (this.t * 1.5) % 1; for (let i = 0; i < DOTS; i++) { const k = ((i + shift) / DOTS) * (pts.length - 1), a = Math.floor(k), p = pts[a].clone().lerp(pts[Math.min(pts.length - 1, a + 1)], k - a), t = (i + shift) / DOTS; this.dots.setMatrixAt(i, M.compose(p, Q, S.setScalar((0.02 + 0.045 * t) * smooth(0.02, 0.12, t)))); } this.dots.instanceMatrix.needsUpdate = true;
    const n = V(0, 1, 0), d = this.world.data; if (o.hit === 'ground' && this.world.landmarks.walkHeight(o.p.x, o.p.z) === null) { const g = d.gradient(o.p.x, o.p.z, new THREE.Vector2()); n.set(-g.x, 1, -g.y).normalize(); } this.ring.position.copy(o.p).addScaledVector(n, 0.06); this.ring.quaternion.setFromUnitVectors(UP, n); this.ring.scale.setScalar(1 + 0.07 * Math.sin(this.t * 6));
  }
  throw(l, berry) {
    const m = new THREE.Mesh(baitGeometry(berry), this.mat); m.castShadow = m.receiveShadow = true; this.group.add(m);
    const b = { p: l.p.clone(), v: l.v.clone(), m, berry, item: ITEM[berry], t: 0, bounce: 0, rest: false, water: false, size: 1, ignored: new Set(), color: new THREE.Color(ITEM[berry].color), puff: 0, spin: V(6 + 4 * hash2(l.p.x, l.p.z, 5), 3, 2) };
    m.position.copy(b.p); this.list.push(b); if (this.list.length > 8) this.drop(this.list[0]); return b;
  }
  drop(b) { this.group.remove(b.m); this.list = this.list.filter((o) => o !== b); b.gone = true; }
  /** A creature has eaten it. */
  eat(b) { this.burst(b.p, b.color, 12, 1.6); this.drop(b); }
  burst(p, c, n, up) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = 0.4 + Math.random() * up * 0.6; this.puff({ p: p.clone().add(V(0, 0.05, 0)), v: V(Math.cos(a) * q, up * (0.5 + Math.random() * 0.8), Math.sin(a) * q), t: 0.7, g: 7, s: 0.024, c }); } }
  /** A ring of dust where something makes a loud noise. */
  ripple(p) { const c = new THREE.Color('#ffe2a0'); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; this.puff({ p: V(p.x + Math.cos(a) * 0.8, p.y + 0.55, p.z + Math.sin(a) * 0.8), v: V(Math.cos(a) * 5, 0.5, Math.sin(a) * 5), t: 0.75, g: 1.2, s: 0.035, c }); } }
  puff(o) { o.T = o.t; this.puffs[this.next++ % BITS] = o; }
  /** Nearest resting bait a creature at p can smell. who: anything that may have turned one down before. */
  nearest(p, range, who) { let best = null, bd = range; for (const b of this.list) if (b.rest && !b.ignored.has(who)) { const d = Math.hypot(b.p.x - p.x, b.p.z - p.z); if (d < bd) { bd = d; best = b; } } return best; }

  update(dt) {
    this.t += dt;
    for (const b of [...this.list]) {
      b.t += dt; if (!b.rest) {
        let left = dt; while (left > 1e-5 && !b.rest) { // same small steps as the preview
          const h = Math.min(STEP, left); left -= h; if (!this.fly(b, h)) continue;
          if (b.hit === 'water') { b.rest = b.water = true; this.events.push(['water', b]); this.burst(b.p, new THREE.Color('#dff3f5'), 12, 2.6); } else if (b.hit === 'ground') {
            const hard = -b.v.y; if (!b.bounce++) { this.events.push(['ground', b]); this.burst(b.p, b.color, 9, 1.7); } b.v.y = hard * 0.3; b.v.x *= 0.5; b.v.z *= 0.5; if (b.bounce > 3 || hard < 1.4) { b.rest = true; b.p.y -= R * 0.25; }
          } else this.events.push(['wall', b]);
        }
        b.m.rotation.x += b.spin.x * dt * (b.bounce ? 0.5 : 1); b.m.rotation.y += b.spin.y * dt; if (Math.abs(b.p.x) > PLAY + 20 || Math.abs(b.p.z) > PLAY + 20) this.drop(b);
      } else {
        const k = 1 - Math.exp(-9 * dt), q = b.m.rotation; q.x += (Math.round(q.x / 6.283) * 6.283 + (b.water ? 0.12 * Math.sin(this.t * 1.7) : 0) - q.x) * k; q.z += ((b.water ? 0.1 * Math.sin(this.t * 2.1) : 0) - q.z) * k; if (b.water) b.p.y = this.world.data.waterLevel(b.p.x, b.p.z) + 0.015 * Math.sin(this.t * 2);
        if ((b.puff -= dt) < 0) { b.puff = 0.28; const a = Math.random() * 6.283; this.puff({ p: b.p.clone().add(V(Math.cos(a) * 0.05, 0.08, Math.sin(a) * 0.05)), v: V(0.1 * Math.cos(a) + 0.1, 0.32, 0.1 * Math.sin(a)), t: 2.2, g: 0, s: 0.016, c: b.color }); }
      }
      const s = smooth(LIFE, LIFE - 2, b.t); b.m.scale.setScalar(1.25 * s); b.m.position.copy(b.p); if (b.t > LIFE) this.drop(b);
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(); let any = false;
    for (let i = 0; i < BITS; i++) { const o = this.puffs[i]; if (o && o.t > 0) { any = true; o.t -= dt; o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt); const k = o.t / o.T; this.bits.setMatrixAt(i, M.compose(o.p, Q, S.setScalar(Math.max(0, o.s * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)))))); this.bits.setColorAt(i, o.c); } else this.bits.setMatrixAt(i, M.makeScale(0, 0, 0)); }
    this.bits.visible = any; if (any) { this.bits.instanceMatrix.needsUpdate = true; this.bits.instanceColor.needsUpdate = true; }
  }
}
