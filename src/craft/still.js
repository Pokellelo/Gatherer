// Brewing, on the canvas of the bench: a round flask over a small burner, mushrooms that melt into it, and the bottle it is poured into.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint } from '../world/gatherables.js';
import { piece } from '../player/basket.js';
import { BREWS, bottle } from '../player/flasks.js';
import { damp, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = 11, out = (k) => 1 - (1 - k) ** 3, ease = (k) => k * k * (3 - 2 * k), back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, lathe = (pts, seg = 44) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const join = (l) => mergeGeometries(l.map((g) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
const _raw = {}, raw = (id) => (_raw[id] ||= mergeGeometries(piece(id))), R = 0.6, WATER = '#a9cfcf', STAND = V(-0.45, 1.3, -0.25), GLASS = V(1.0, 0.03, 0.55); // where the flask's belly hangs, and where the bottle stands
const H = { small: 0.07 * S, long: 0.142 * S }, CORK = { small: 0.95, long: 0.97 };

/** The belly of the flask is a ball round the origin, its neck goes up. */
const flaskGeo = () => lathe([...Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + (i / 14) * 2.72; return [Math.cos(a) * R, Math.sin(a) * R]; }), [0.19, 0.62], [0.17, 0.72], [0.165, 1.06], [0.24, 1.12], [0.25, 1.16], [0.2, 1.16]]);
const burner = () => join([tint(lathe([[0.3, 0], [0.46, 0.02], [0.5, 0.18], [0.44, 0.33], [0.3, 0.38], [0.14, 0.38], [0.1, 0.3], [0, 0.3]]), (x, y, z) => mix('#7d3b20', '#d08350', 0.3 + y * 1.3 + 0.12 * Math.sin(Math.atan2(x, z) * 23 + y * 31))), tint(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12).translate(0, 0.43, 0), () => '#e8dcc0')]);
const tripod = () => join([tint(new THREE.TorusGeometry(0.44, 0.03, 8, 40).rotateX(Math.PI / 2).translate(0, 0.9, 0), () => '#4a5054'), ...[0.5, 2.6, 4.7].map((a) => { const g = new THREE.CylinderGeometry(0.026, 0.03, 0.96, 8).translate(0, 0.47, 0).rotateX(-0.17).translate(0, 0, 0.6); return tint(g.rotateY(a), () => '#4a5054'); })]);
/** A ball cut off at height h, which is the water in the flask. */
const pool = (h) => { const n = 16, top = Math.asin(Math.max(-0.999, Math.min(0.999, h / R))), r = R * 0.955; return lathe([...Array.from({ length: n }, (_, i) => { const a = lerp(-Math.PI / 2, top, i / (n - 1)); return [Math.cos(a) * r, Math.sin(a) * r]; }), [0, Math.sin(top) * r]]); };
const flame = () => { const g = new THREE.SphereGeometry(0.13, 14, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.13, k = y > 0 ? 1 - y * 0.72 : 1; p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 0.34 : y * 0.1, p.getZ(i) * k); } return tint(g, (x, y) => mix('#ffd34a', '#ff5a1a', smooth(0.02, 0.3, y))); };

export class Still {
  constructor(bench) {
    this.b = bench; const g = (this.group = new THREE.Group()); bench.scene.add(g); const add = (geo, m = bench.mat, p = g) => bench.add(geo, m, p), glass = new THREE.MeshStandardMaterial({ color: 0xdff4f0, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    this.fixed = add(join([burner().translate(STAND.x, 0, STAND.z), tripod().translate(STAND.x, 0, STAND.z)])); this.fire = new THREE.Mesh(flame(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92 })); this.fire.position.set(STAND.x, 0.52, STAND.z); g.add(this.fire); this.light = new THREE.PointLight(0xff8a3a, 0, 5); this.light.position.set(STAND.x, 0.75, STAND.z + 0.5); bench.scene.add(this.light);
    this.pot = new THREE.Group(); g.add(this.pot); this.brew = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.25 }); this.pools = Array.from({ length: 7 }, (_, i) => pool(lerp(-0.56, 0.24, i / 6))); this.pool = new THREE.Mesh(this.pools[6], this.brew); this.pot.add(this.pool); this.shell = new THREE.Mesh(flaskGeo(), glass); this.shell.renderOrder = 2; this.shell.castShadow = true; this.pot.add(this.shell);
    this.bits = [0, 1, 2].map(() => add(raw('khon'))); this.sprig = add(raw('kaphrao')); this.bubs = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(this.ball ||= new THREE.SphereGeometry(0.05, 10, 8), this.foam ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55 })); m.userData = { a: i * 2.4, r: 0.1 + 0.3 * ((i * 0.37) % 1), k: (i * 0.618) % 1, s: 0.6 + ((i * 0.53) % 1) }; this.pot.add(m); return m; });
    this.glass = add(bottle('small', null, { cork: false }), bench.wet); this.fill = add(bottle('small', 'khon', { cork: false }), bench.wet); this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 1, 8).translate(0, -0.5, 0), this.brew); g.add(this.stream); this.corks = { small: bottle('small', null, { glass: false }), long: bottle('long', null, { glass: false }) }; this.cork = add(this.corks.small); this.prizes = [0, 1].map(() => bench.add(bottle('small', 'khon'), bench.wet)); this.hide();
  }
  /** id: the mushroom. size: small or long. */
  reset([id], size) {
    const g = this.group; g.visible = true; this.size = size; this.id = id; this.end = new THREE.Color(BREWS[id].color); this.hue = this.hueT = 0; this.heat = 0.35; this.boil = this.boilT = 0.12; this.level = 1; this.swing = [0, 0]; this.spin = this.spinT = 0; this.poured = 0; this.tilt = 0; this.pot.position.copy(STAND); this.pot.rotation.set(0, 0, 0); this.lift = 0; this.hop = null;
    const box = raw(id); box.computeBoundingBox(); const s = 0.62 / box.boundingBox.getSize(V()).length() * (size === 'long' ? 1.3 : 1.4); this.bits.forEach((o, i) => { o.visible = i < (size === 'long' ? 3 : 2); o.geometry = box; o.userData.s = s; o.scale.setScalar(s); o.position.set(-2.62 + i * 0.5, 0.3, 0.62 - (i % 2) * 0.42); o.rotation.set(0.15, i * 1.9, 0.12); });
    const h = raw('kaphrao'); h.computeBoundingBox(); this.sprig.visible = true; this.sprig.geometry = h; this.sprig.userData.s = 1.05 / h.boundingBox.getSize(V()).length(); this.sprig.scale.setScalar(this.sprig.userData.s); this.sprig.position.set(-1.72, 0.3, 1.0); this.sprig.rotation.set(-1.15, 0.5, 0.3);
    this.glass.geometry = bottle(size, null, { cork: false }); this.fill.geometry = bottle(size, id, { cork: false }); for (const o of [this.glass, this.fill]) { o.scale.setScalar(S); o.position.copy(GLASS); } this.glass.visible = true; this.fill.visible = this.stream.visible = false; this.cork.geometry = this.corks[size]; this.cork.visible = true; this.cork.scale.setScalar(S); this.cork.position.set(GLASS.x + 0.55, GLASS.y - H[size] * CORK[size] + 0.1, GLASS.z + 0.25); this.cork.rotation.set(0, 0, 0); this.prizes.forEach((p) => { p.visible = false; p.geometry = bottle(size, id); }); this.fire.visible = true; this.paint();
  }
  paint() { const c = new THREE.Color(WATER).lerp(this.end, this.hue); this.brew.color.copy(c); this.brew.emissive.copy(c); this.juice = [c.getStyle(), c.clone().lerp(new THREE.Color('#fff'), 0.45).getStyle()]; }
  kick(x, z) { this.swing[0] += x; this.swing[1] += z; }
  get mouth() { return V(0, 1.16, 0).applyEuler(this.pot.rotation).add(this.pot.position); }

  // --- the work
  steep(i) {
    this.b.view = 'steep'; const o = this.bits[i], a = o.position.clone(), m = STAND.clone().add(V(0, 1.3, 0)), last = i === (this.size === 'long' ? 2 : 1), go = (q, key, from, delay = 0) => { const s = q.userData.s, r = q.rotation.x; this.b.tween(key, 0.34, (k) => { if (k < 0.72) { const e = k / 0.72; q.position.lerpVectors(from, m, e); q.position.y += Math.sin(Math.PI * e) * 0.9; q.rotation.x = r - e * 6; q.scale.setScalar(s * lerp(1, 0.42, e)); } else { const e = (k - 0.72) / 0.28; q.position.set(m.x, lerp(m.y, STAND.y + 0.2, e), m.z); } }, () => { q.visible = false; this.hueT = Math.max(this.hueT, (0.45 * (i + 1)) / (last ? i + 1 : 3)); this.kick(1.4, 0.6); this.b.onPlop?.(i); this.boilT = 0.3; this.b.spray(m.clone().setY(m.y - 0.05), 6, this.juice, { up: 1.6, out: 0.7, size: 0.026 }); }, delay); };
    go(o, 'bit' + i, a); if (last) go(this.sprig, 'sprig', this.sprig.position.clone(), 0.1);
  }
  /** A wave of the hand and the flame jumps up. */
  kindle(i) { this.b.view = 'kindle'; this.heat = 1.5 + i * 0.35; this.boilT = 0.7 + i * 0.3; this.hueT = Math.max(this.hueT, 0.55 + i * 0.1); this.b.shake = 0.14 + i * 0.1; this.b.onFan?.(i); this.b.spray(V(STAND.x, 0.55, STAND.z + 0.1), 12 + i * 8, ['#ffd34a', '#ff8a2a', '#fff1c0'], { up: 2.2 + i * 0.5, out: 1.1, size: 0.022, life: 0.6 }); }
  /** The flask is swirled at the neck and takes its colour. */
  whirl(i) { this.b.view = 'whirl'; const n = 4; this.spinT += 1.7; this.kick(i % 2 ? -3 : 3, i % 2 ? 1.6 : -1.6); this.hueT = Math.max(this.hueT, lerp(0.5, 1, (i + 1) / n)); this.boilT = 0.75; this.b.onSwirl?.(i); }
  /** Off the fire, over the bottle, and in. */
  decant(i) {
    this.b.view = 'decant'; this.hueT = 1; const over = V(GLASS.x - 1.12, GLASS.y + H[this.size] * 0.94 + 0.5, GLASS.z), P = this.pot, n = 3;
    if (!i) { const a = P.position.clone(); this.b.tween('pot', 0.3, (k) => { const e = ease(k); P.position.lerpVectors(a, over, e); P.position.y += Math.sin(Math.PI * k) * 0.35; }); this.boilT = 0.12; this.heat = 0.5; return; }
    this.b.tw = this.b.tw.filter((t) => t.key !== 'pot'); const r0 = P.rotation.z, r1 = -1.36 - 0.14 * i, p0 = P.position.clone(), p1 = V(GLASS.x + Math.sin(r1) * 1.16 - 0.03, GLASS.y + H[this.size] * 0.94 + 0.2 - Math.cos(r1) * 1.16, GLASS.z), f0 = this.poured, f1 = i >= n - 1 ? 1 : i / (n - 1); this.b.onTrickle?.(i, f1);
    this.b.tween('tilt', 0.34, (k) => { P.rotation.z = lerp(r0, r1, out(k)); P.position.lerpVectors(p0, p1, out(k)); this.poured = lerp(f0, f1, ease(k)); this.stream.visible = k > 0.2 && k < 0.97; }, i >= n - 1 ? () => this.away() : null);
  }
  away() { const P = this.pot, a = P.position.clone(), r = P.rotation.z; this.stream.visible = false; this.b.view = 'brewed'; this.b.tween('pot', 0.36, (k) => { const e = ease(k); P.position.lerpVectors(a, STAND, e); P.position.y += Math.sin(Math.PI * k) * 0.5; P.rotation.z = lerp(r, 0, e); }); }
  tie(q) {
    this.b.view = 'brewed'; this.b.tw = this.b.tw.filter((t) => t.key !== 'tilt' && t.key !== 'pot'); this.poured = 1; this.stream.visible = false; this.pot.position.copy(STAND); this.pot.rotation.z = 0; const c = this.cork, a = c.position.clone(), e = GLASS.clone(); this.b.tween('cork', 0.16, (k) => { c.position.lerpVectors(a, e, k * k); c.position.y += Math.sin(Math.PI * k) * 0.55; }, () => { c.position.copy(e); this.hop = 0; this.b.shake = 0.25 + q * 0.2; this.b.onCork?.(q); this.b.spray(this.spot, 8 + q * 20, q ? [this.juice[1], '#fff6d8', BREWS[this.id].color] : ['#b98a58'], { up: 2.2 + q * 0.8, out: 1.3 + q * 0.6, size: 0.03, life: 1.1 }); });
  }
  finish(n) {
    this.b.view = 'done'; const X = n > 1 ? [-0.62, 0.62] : [0], h = H[this.size]; for (const o of [this.glass, this.fill, this.cork]) o.visible = false; this.b.tween('clear', 0.35, (k) => { this.group.position.set(-0.4 * ease(k), 0, -1.5 * ease(k)); });
    X.forEach((x, i) => { const p = this.prizes[i]; p.visible = true; p.scale.setScalar(S); p.position.copy(GLASS); this.b.tween('p' + i, 0.44, (k) => { p.position.set(lerp(GLASS.x, x, out(k)), 0.03 + Math.sin(Math.PI * k) * (0.9 + i * 0.15), lerp(GLASS.z, 0.9, k)); p.scale.setScalar(S * lerp(i ? 0.05 : 1, this.size === 'long' ? 1 : 1.35, i ? back(k) : k)); }, () => { this.b.onLand?.(i); this.b.spray(V(x, 0.1 + h * 0.2, 1.0), 9, [BREWS[this.id].color, '#fff1c0'], { up: 1.6, out: 1.5, size: 0.028 }); }, i * 0.14); });
  }
  get spot() { return V(GLASS.x, GLASS.y + H[this.size] + 0.06, GLASS.z); }
  slip() { this.kick(-3, 2); }
  hide() { this.group.visible = false; this.group.position.set(0, 0, 0); this.light.intensity = 0; for (const p of this.prizes) p.visible = false; }
  warm() { this.reset(['khon'], 'long'); for (const o of [...this.bits, this.sprig, this.fill, this.stream, this.cork, ...this.prizes]) o.visible = true; this.update(0.01); }

  update(dt) {
    const t = this.b.time, P = this.pot, w = this.swing; this.heat += (0.55 - this.heat) * damp(1.6, dt); this.boil += (this.boilT - this.boil) * damp(3, dt); this.hue += (this.hueT - this.hue) * damp(4.5, dt); this.paint(); this.spin += (this.spinT - this.spin) * damp(7, dt);
    const f = this.heat * (0.9 + 0.14 * Math.sin(t * 17) + 0.08 * Math.sin(t * 29 + 1)); this.fire.scale.set(0.85 + 0.25 * f, f * 1.25, 0.85 + 0.25 * f); this.fire.rotation.z = 0.06 * Math.sin(t * 7); this.light.intensity = this.group.position.z < -0.5 ? 0 : 5 * f;
    for (let i = 0; i < 2; i++) w[i] *= Math.exp(-dt * 4.2); const sx = 0.05 * w[0] * Math.sin(t * 15), sz = 0.05 * w[1] * Math.cos(t * 15); if (!this.poured) { P.rotation.x = sz; if (Math.abs(P.rotation.z) < 0.5) P.rotation.z = sx; }
    // the surface stays level while the glass leans, and sinks as it is poured
    const left = 1 - 0.72 * this.poured, i = Math.round(left * 6), lean = P.rotation.z; this.pool.geometry = this.pools[Math.max(0, Math.min(6, i))]; this.pool.rotation.set(0.1 * Math.sin(this.spin * 2) * Math.min(1, Math.abs(w[0])) - P.rotation.x, 0, -lean + 0.12 * Math.cos(this.spin * 2) * Math.min(1, Math.abs(w[0]))); const top = lerp(-0.56, 0.24, i / 6);
    this.bubs.forEach((o) => { const u = o.userData; u.k = (u.k + dt * (0.35 + 0.9 * this.boil) * u.s) % 1; const y = lerp(-0.45, top - 0.02, u.k), r = Math.min(u.r, Math.sqrt(Math.max(0.01, R * R * 0.8 - y * y))), a = u.a + this.spin * 1.6 + u.k * 1.5; o.visible = u.s * 0.5 < this.boil && Math.abs(lean) < 0.6 && top > -0.3; o.position.set(Math.cos(a) * r, y, Math.sin(a) * r + (u.r > 0.25 ? 0.12 : 0)); o.scale.setScalar(u.s * smooth(0, 0.2, u.k) * (1 + 0.5 * u.k)); });
    if (this.stream.visible) { const m = this.mouth; this.stream.position.set(GLASS.x, m.y + 0.02, GLASS.z); this.stream.scale.set(1 + 0.15 * Math.sin(t * 40), m.y - GLASS.y - H[this.size] * 0.62 * this.poured, 1); }
    const q = Math.round(this.poured * 8) / 8; if (q !== this.shown) { this.shown = q; if (q > 0) this.fill.geometry = bottle(this.size, this.id, { cork: false, level: q }); } if (this.cork.visible) { this.fill.visible = q > 0; this.glass.visible = !q; }
    if (this.hop !== null) { this.hop += dt; const k = Math.min(1, this.hop / 0.3), s = 1 + 0.1 * Math.sin(k * Math.PI * 2) * (1 - k); for (const o of [this.fill, this.cork]) o.scale.set(S / Math.sqrt(s), S * s, S / Math.sqrt(s)); }
    this.prizes.forEach((p, i) => { if (p.visible) p.rotation.y = Math.sin(t * 1.1 + i) * 0.45; });
  }
}
