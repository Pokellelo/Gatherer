// Eating and drinking: what is held, how often it goes to the mouth, and what each mouthful does. The movements themselves are in animator.js, see eat().
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint } from '../world/gatherables.js';
import { clamp01, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const join = (l) => mergeGeometries(l.map((g) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
/** A bowl with something in it, its foot at the origin. */
export function bowl(broth, bits, { r = 0.088, out = '#3f6f9a', rim = '#f2ead8' } = {}) {
  const P = [tint(lathe([[0, 0], [r * 0.46, 0], [r * 0.5, r * 0.12], [r * 0.86, r * 0.46], [r, r * 0.86]]), (x, y, z) => (y > r * 0.72 || (y > r * 0.4 && Math.sin(Math.atan2(z, x) * 10) > 0.55) ? rim : out)), tint(lathe([[r, r * 0.86], [r * 0.93, r * 0.85], [r * 0.84, r * 0.56]]), () => rim), tint(lathe([[r * 0.88, r * 0.66], [0, r * 0.68]]), (x, y, z) => mix(broth, '#fff2d0', 0.12 + 0.12 * Math.sin(x * 160) * Math.sin(z * 190)))];
  bits.forEach((c, j) => { for (let i = 0; i < 5; i++) { const a = (i + j * 0.27) * 1.256 + j, d = r * (0.2 + 0.13 * ((i * 3 + j) % 5)), g = new THREE.SphereGeometry(r * (0.11 + 0.04 * (i % 3)), 7, 5); g.scale(1.5, 0.6, 1).rotateY(a * 2).translate(Math.cos(a) * d, r * 0.7, Math.sin(a) * d); P.push(tint(g, () => c)); } }); return join(P);
}
/** Its handle starts at the origin and runs along +z; the hollow is 0.15 m away. */
const spoon = () => { const c = new THREE.SphereGeometry(0.024, 12, 6, 0, 6.2832, 1.5708, 1.5708); c.scale(0.95, 0.6, 1.3).translate(0, 0.002, 0.155); return join([tint(new THREE.CylinderGeometry(0.0055, 0.0065, 0.14, 7).rotateX(Math.PI / 2).translate(0, 0.002, 0.068), () => '#d9b27a'), tint(c, () => '#e6c58e')]); };

export class Eating {
  constructor(player, mat) {
    this.player = player; player.eating = this; this.now = null; this.k = 0; const add = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; player.model.add(m); return m; };
    this.main = add(new THREE.BufferGeometry()); this.side = add((this.spoon = spoon())); this.v = V(); this.a = V(); this.b = V(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  /**
   * o: { act, n: mouthfuls, cyc: seconds each, geo(i): what is left after i mouthfuls, seat: { x, y, z, yaw, h }, table, squat, bite(i), done(all) }
   * What was in the hands before is finished at once.
   */
  start(o) { this.stop(true); this.now = { lead: o.seat ? 1.05 : 0.3, tail: o.seat ? 0.75 : 0.15, ...o, t: 0, i: 0 }; this.put(0); if (o.seat) { const p = this.player; p.state = 'dine'; p.t = 0; p.speed = 0; p.stance = 0; p.gPos = [o.seat.x, o.seat.z]; p.gYaw = o.seat.yaw; } }
  put(i) { const g = this.now.geo(i); this.main.geometry = g || this.main.geometry; this.bare = !g; }
  /** all: whatever is left goes down in one gulp; otherwise it is lost. */
  stop(all) { const o = this.now; if (!o) return; this.now = null; if (all) for (let i = o.i; i < o.n; i++) o.bite?.(i, true); if (o.seat && this.player.state === 'dine') this.player.state = 'move'; o.done?.(all || o.i >= o.n, o.i); }
  hurry() { if (this.now) this.now.rush = true; }
  get span() { const o = this.now; return o.lead + o.n * o.cyc + o.tail; }
  /** For the animator: which movement, how far along it is, and whether this is the last mouthful. */
  get pose() { const o = this.now; if (!o) return null; const u = (o.t - o.lead) / o.cyc, i = Math.min(o.n - 1, Math.max(0, Math.floor(u))); return { act: o.act, tall: o.tall, c: u < 0 ? 0 : u >= o.n ? 1 : u - i, i, last: i === o.n - 1, on: o.t > o.lead * 0.72 && u < o.n + 0.1 }; }
  get sitting() { const o = this.now; return !o ? null : o.seat ? (o.t < this.span - o.tail * 0.75 ? { h: o.seat.h } : null) : o.squat && o.t < this.span - 0.2 ? { h: 0.24, low: true } : null; }

  update(dt) {
    const o = this.now, P = this.player, A = P.anim; if (o) {
      if (o.seat && P.state !== 'dine') { this.stop(false); this.hide(); return; } o.t += dt * (o.rush ? 3.2 : 1); const e = this.pose; for (; o.i < o.n && o.t >= o.lead + (o.i + 0.44) * o.cyc;) { o.bite?.(o.i); o.i++; if (o.geo) this.put(o.i); } if (o.t >= this.span) { this.stop(true); this.hide(); return; } void e;
    } else if (this.k < 0.01) { this.hide(); return; }
    this.k = A.w.eat; this.hold(o);
  }
  hide() { this.main.visible = this.side.visible = false; this.k = this.now ? 1 : 0; }
  /** Puts the things where the hands are. */
  hold(o) {
    const P = this.player, r = P.model, B = P.anim.bones, A = P.anim, m = this.main, s = this.side; r.updateMatrixWorld(true); const at = (n, x, y, z, v) => r.worldToLocal(B[n].localToWorld(v.set(x, y, z)));
    at('head', 0, 0.03, 0.118, (A.mouth ||= V())); if (!o) { this.hide(); return; } const e = this.pose, act = o.act, k = A.w.eat, show = k > 0.3 && !this.bare; s.visible = false; m.visible = show;
    if (act === 'bowl') {
      const h = at('handL', 0, -0.075, 0.02, this.a), tip = A.tipUp || 0; h.y += 0.03; h.z += 0.02; h.x -= 0.02; if (o.table) { r.worldToLocal(this.b.set(o.table.x, o.table.y, o.table.z)); const on = smooth(0.35, 0.95, k) * smooth(o.lead * 0.62, o.lead, o.t) * (1 - smooth(this.span - o.tail * 1.05, this.span - o.tail * 0.6, o.t)); m.position.lerpVectors(this.b, h, on); m.visible = true; } else m.position.copy(h); (A.bowlAt ||= V()).copy(m.position); m.quaternion.setFromEuler(this.e.set(-1.05 * tip, 0, 0)); m.scale.setScalar(1);
      if (show && tip < 0.4) { const g = at('handR', 0, -0.075, 0.015, this.b), t = A.spoonAt || g; s.visible = true; s.geometry = this.spoon; s.scale.setScalar(1); s.position.copy(g); const d = t.clone().sub(g); if (d.lengthSq() > 1e-5) s.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); }
    } else {
      const S = o.scale || 1, M = A.mouth, u = (A.biteUp || 0) * k, hand = at('handR', 0.004, -0.085, 0.03, this.a), q = m.quaternion, set = (x, y, z) => q.setFromEuler(this.e.set(x, y, z)); m.scale.setScalar(S);
      if (act === 'scoop' || act === 'shell') { // the dish in the left hand, a bit of it in the right one
        const h = at('handL', 0, -0.07, 0.02, this.b); m.position.set(h.x - 0.03, h.y + 0.035 * S, h.z + 0.03); set(0.12, 0.5, 0); (A.bowlAt ||= V()).copy(m.position); const on = show && o.bit && e.on && e.c > 0.1 && e.c < (act === 'shell' ? 0.82 : 0.47); s.visible = !!on; if (on) { s.geometry = o.bit(act === 'shell' && e.c > 0.48 ? 1 : 0); s.position.set(hand.x + 0.012, hand.y + 0.016, hand.z + 0.014); s.scale.setScalar(S); s.quaternion.setFromEuler(this.e.set(act === 'shell' ? -1.25 * smooth(0.34, 0.5, e.c) * smooth(0.82, 0.66, e.c) : 0, Math.PI, 0)); }
      } else if (act === 'straw') { const h = at('handL', 0, -0.07, 0.02, this.b); m.position.addVectors(h, hand).multiplyScalar(0.5); m.position.z += 0.01; m.position.lerp(this.v.set(M.x + 0.006, M.y - 0.122 * S, M.z + 0.03), u); set(-0.06 * u, 0, 0);
      } else if (act === 'skewer') { const d = this.v.set(lerp(0.34, 0.97, u), lerp(0.9, 0.2, u), lerp(0.28, -0.06, u)).normalize(); q.setFromUnitVectors(V(0, 1, 0), d); m.position.copy(hand).addScaledVector(d, 0.075 * S);
      } else if (act === 'flask') { const t = A.tipUp || 0, L = o.tall * S, d = this.v.set(0.12, 0.95, 0.22).normalize(); hand.x += 0.012; hand.z += 0.012; this.b.subVectors(M, hand); const near = t * smooth(0.26, 0.13, this.b.length()); d.lerp(this.b.normalize(), near).normalize(); q.setFromUnitVectors(V(0, 1, 0), d); m.position.copy(hand).addScaledVector(d, -0.3 * L).lerp(this.b.copy(M).addScaledVector(d, -0.97 * L), near);
      } else if (act === 'drink') { const t = A.tipUp || 0; m.position.set(hand.x + 0.03, hand.y + 0.03, hand.z + 0.045).lerp(this.v.set(M.x, M.y + 0.012, M.z + 0.078 * S), u); set(-1.45 * t, 0, 0);
      } else { m.position.set(hand.x + 0.012, hand.y + 0.03, hand.z + 0.034).lerp(this.v.set(M.x, M.y - (o.low ?? 0.046) * S, M.z + 0.03 + 0.012 * S), u); set(lerp(0.05, -0.28, u), 0.42, 0.06); }
    }
  }
}
void clamp01;
