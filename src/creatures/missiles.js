// What giants send after somebody far away: fire from the drake's throat, rocks from the crab's claws, and the shock that runs through the ground when it pounds it.
// Trees, boulders and hills stop a missile, water puts fire out, and a jump carries over the shock.
import * as THREE from 'three';
import { U } from '../render/shared.js';
import { mix, tint } from '../world/gatherables.js';
import { clamp01, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 420, GLOW = new THREE.Color(1, 0.46, 0.14), HOT = [9, 5, 1.5], RED = [4.2, 0.7, 0.08];
/** speed: metres a second, g: how fast it drops, r: its size, blast: metres its burst reaches, harm: health a full hit costs the hunter, and a pet with the wound it leaves. */
const KINDS = { fire: { speed: 29, g: 5, r: 0.45, blast: 2.7, harm: [24, 20, 12] }, rock: { speed: 23, g: 11, r: 0.6, blast: 2, harm: [22, 20, 14] } };
const WAVE = { speed: 11, reach: 14, harm: [15, 14, 6] };

export class Missiles {
  constructor(world, scene, mat) {
    this.world = world; world.missiles = this; this.list = []; this.waves = []; this.bits = []; this.events = []; // events: [what, place]
    const geo = tint(new THREE.IcosahedronGeometry(1, 1).scale(1, 0.82, 0.92), (x, y, z) => mix('#262420', '#565044', 0.5 + 0.5 * Math.sin(x * 5 + y * 3) * Math.sin(z * 4 + 1))); this.rocks = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.visible = false; m.scale.setScalar(KINDS.rock.r); scene.add(m); return m; });
    const g = new THREE.InstancedBufferGeometry(), dyn = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', (this.at = dyn())); g.setAttribute('aCol', (this.col = dyn())); g.instanceCount = 0; // aAt: middle and size. aCol: colour and strength
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aAt, aCol; varying vec2 q; varying vec4 c; void main() { q = position.xy; c = aCol; vec4 v = viewMatrix * vec4(aAt.xyz, 1.0); v.xy += position.xy * aAt.w; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 q; varying vec4 c; void main() { float d = max(0.0, 1.0 - length(q)); gl_FragColor = vec4(c.rgb * c.a * d * d, 1.0); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 72; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** One spark. s: size, T: seconds it lasts. */
  spark(p, v, s, T) { if (this.bits.length < N - 12) this.bits.push({ p, v, s, t: 0, T }); }
  /** Fire gathers at a mouth. k: 0..1, how far it has come. */
  kindle(p, k) { this.lamp = { p: p.clone(), k: k * 0.7 }; for (let i = 0; i < 2; i++) { const d = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); this.spark(p.clone().addScaledVector(d, 1.3 * (1 - 0.5 * k)), d.multiplyScalar(-2.4), 0.12 + 0.3 * k, 0.4); } }
  /** Sends one from a towards b, which moves with (vx, vz). lead: how much of that it allows for, 0..1. */
  send(kind, a, b, vx = 0, vz = 0, lead = 0) {
    const K = KINDS[kind], t0 = Math.hypot(b.x - a.x, b.z - a.z) / K.speed, x = b.x + vx * t0 * lead, z = b.z + vz * t0 * lead, t = Math.max(0.15, Math.hypot(x - a.x, z - a.z) / K.speed), y = this.world.ground(x, z, b.y + 1) + 0.7;
    const o = { kind, K, p: V().copy(a), v: V((x - a.x) / t, (Math.max(y, b.y + 0.5) - a.y) / t + 0.5 * K.g * t, (z - a.z) / t), t: 0, m: kind === 'rock' ? this.rocks.find((m) => !m.visible) : null }; if (o.m) o.m.visible = true; this.list.push(o); return o;
  }
  /** The ground is struck at p. */
  pound(p) { this.waves.push({ p: V().copy(p), r: 1.5, puff: 2, done: new Set() }); }
  update(dt, player, pet, pits, torch) {
    for (const o of [...this.list]) for (let n = 2, h = dt / 2; n > 0 && !o.gone; n--) this.fly(o, h, player, pet); this.list = this.list.filter((o) => !o.gone);
    for (const w of this.waves) { w.r += WAVE.speed * dt; if (w.r > w.puff) { pits.cloud(w.p, 11, w.r, 1.1 + 0.05 * w.r); w.puff += 2.6; } this.shock(w, player, pet); } this.waves = this.waves.filter((w) => w.r < WAVE.reach);
    for (const b of this.bits) { b.t += dt; b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.max(0, 1 - 1.8 * dt)); b.v.y += 1.6 * dt; } this.bits = this.bits.filter((b) => b.t < b.T);
    const A = this.at.array, C = this.col.array; let n = 0; const put = (p, s, a, k) => { if (n >= N) return; A.set([p.x, p.y, p.z, s], n * 4); C.set([lerp(HOT[0], RED[0], k), lerp(HOT[1], RED[1], k), lerp(HOT[2], RED[2], k), a], n * 4); n++; };
    for (const o of this.list) if (o.kind === 'fire') { put(o.p, 1.35, 0.5, 0.8); put(o.p, 0.62, 1, 0); } for (const b of this.bits) { const k = b.t / b.T; put(b.p, b.s * (1 - 0.6 * k), (1 - k) * 0.7, k); }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) this.at.needsUpdate = this.col.needsUpdate = true;
    // the fire lends its light to the one lantern the shaders know, unless the hunter carries one
    const f = this.list.find((o) => o.kind === 'fire'), l = f ? { p: f.p, k: 1 } : this.lamp; if (l && torch.k < 0.5) { U.uTorch.value.set(l.p.x, l.p.y, l.p.z, 15); U.uTorchCol.value.copy(GLOW).multiplyScalar(6 * l.k * (0.35 + 0.65 * this.world.clock.dark)); } this.lamp = null;
  }
  fly(o, dt, player, pet) {
    const w = this.world, p = o.p, v = o.v, K = o.K; o.t += dt; v.y -= K.g * dt; p.addScaledVector(v, dt); if (o.m) { o.m.position.copy(p); o.m.rotation.set(o.t * 5, o.t * 2, 0); } else if (Math.random() < dt * 130) this.spark(V(p.x + (Math.random() - 0.5) * 0.4, p.y + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.4), V(v.x * 0.12, 0.4, v.z * 0.12), 0.4 + 0.4 * Math.random(), 0.3 + 0.35 * Math.random());
    const body = (q, r, tall) => Math.hypot(q.x - p.x, q.z - p.z) < r + K.r && p.y > q.y - 0.3 && p.y < q.y + tall + K.r, lvl = w.data.waterLevel(p.x, p.z);
    if ((player.state !== 'faint' && player.under < 0.5 && body(player.pos, 0.4, 1.8)) || (pet && !pet.home && !pet.down && !pet.rider && !pet.high && body(pet.pos, pet.radius, 1.2))) { this.burst(o, player, pet); return; }
    if (lvl > w.data.height(p.x, p.z) + 0.15 && p.y < lvl) { o.gone = true; if (o.m) o.m.visible = false; this.events.push(['wet', p]); return; }
    const q = { x: p.x, y: p.y, z: p.z }; if (o.t > 0.12) { w.veg.collide(q, K.r * 0.5); w.landmarks.collide(q, K.r * 0.5); } if (q.x !== p.x || q.z !== p.z || p.y < w.ground(p.x, p.z, p.y + 0.5) + K.r * 0.6 || o.t > 8) this.burst(o, player, pet);
  }
  /** It goes off: most harm in the middle, none at the edge, and none through a trunk it has struck. */
  burst(o, player, pet) {
    o.gone = true; if (o.m) o.m.visible = false; const K = o.K, p = o.p, [harm, hp, wound] = K.harm, k = (q) => 1 - smooth(1, K.blast, Math.hypot(q.x - p.x, q.z - p.z)), level = (q) => p.y > q.y - 1.2 && p.y < q.y + 2.8, l = Math.hypot(o.v.x, o.v.z) || 1, ux = o.v.x / l, uz = o.v.z / l, yaw = Math.atan2(ux, uz);
    if (player.state !== 'faint' && player.under < 0.5 && level(player.pos)) { const a = k(player.pos); if (a > 0.05) { player.hurt(harm * a * (player.mount ? 0.5 : 1)); if (a > 0.55 && !player.mount) player.knock(ux * 5, uz * 5, 3.6); } }
    if (pet && !pet.home && !pet.down && !pet.high && level(pet.pos)) { const a = k(pet.pos); if (a > 0.05) { pet.hurt(hp * a, wound * a, yaw); if (a > 0.55 && !pet.rider) pet.knock(ux * 5, uz * 5, 3.2); } }
    if (o.kind === 'fire') for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = 1.5 + 5.5 * Math.random(); this.spark(V(p.x, p.y + 0.1, p.z), V(Math.cos(a) * s, 0.5 + 4 * Math.random(), Math.sin(a) * s), 0.35 + 0.6 * Math.random(), 0.35 + 0.5 * Math.random()); } this.events.push([o.kind, p]);
  }
  /** Who stands on the ground when the shock passes is thrown up. */
  shock(w, player, pet) {
    const [harm, hp, wound] = WAVE.harm, fade = clamp01(1.25 - w.r / WAVE.reach), hit = (q, id) => { const d = Math.hypot(q.x - w.p.x, q.z - w.p.z); return !w.done.has(id) && d < w.r && d > w.r - 1.1 && Math.abs(q.y - w.p.y) < 4; }, out = (q) => { const x = q.x - w.p.x, z = q.z - w.p.z, d = Math.hypot(x, z) || 1; return [x / d, z / d]; };
    const P = player.pos; if (!player.mount && player.grounded && !player.swimming && player.state !== 'climb' && player.state !== 'faint' && hit(P, 'hunter')) { w.done.add('hunter'); const [x, z] = out(P); player.hurt(harm * fade); player.knock(x * 3.5, z * 3.5, 4.4); this.events.push(['shock', P]); }
    if (pet && !pet.home && !pet.down && !pet.high && pet.grounded && !pet.swimming && hit(pet.pos, 'pet')) { w.done.add('pet'); const [x, z] = out(pet.pos); pet.hurt(hp * fade, wound * fade, Math.atan2(x, z)); if (pet.rider) player.hurt(harm * 0.4 * fade); else pet.knock(x * 3, z * 3, 3.4); }
  }
  /** Draws one spark and one rock, so that the shaders are ready before they are needed. */
  warm(p) { this.rocks[0].visible = !!p; this.mesh.visible = !!p; this.mesh.geometry.instanceCount = p ? 1 : 0; if (p) { this.rocks[0].position.set(p.x, p.y + 1, p.z + 2); this.at.array.set([p.x, p.y + 1, p.z, 0.1], 0); this.col.array.set([1, 1, 1, 0.01], 0); this.at.needsUpdate = this.col.needsUpdate = true; } }
}
