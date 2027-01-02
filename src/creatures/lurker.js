// The boulder crab's life. It is blind and has no nose: it feels steps through the ground, all round and by day and night, and hunts the place where it last felt one.
// Whoever stands still does not exist for it. It feels best while it stands still itself, and badly while it walks: move when it moves, freeze when it stops.
// It hurls rocks at steps too far away to reach, and pounds the ground when somebody is close: see abilities.js.
// By day it lies buried beside its nest and passes for a boulder, at night it walks. Smoke means nothing to it, and it soon digs itself out of a pit.
import * as THREE from 'three';
import { Beast } from './beast.js';
import { buildCrab, CrabRig, shellAt, WIDE, LONG } from './crab.js';
import { clamp, damp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FEEL = 2.4, TOUCH = 0.8; // how much farther the ground carries a step than the air does; metres from its shell where it notices anybody who is there
export const CRAB = {
  id: 'crab', name: 'Boulder Crab', keeps: (n) => !n.high && n.kinds.includes('ember'), meet: 'It is blind, but it feels every step. Step aside softly, stand still, and it will lose you.', body: (w) => buildCrab(w.env, w.veg.atlas), blind: true, radius: 1.7,
  walk: 2.1, trot: 5.4, run: 8.8, charge: 14, dash: 1.35, hit: 2.1, held: [15, 11, 8], webbed: [8, 6, 4.5], lead: 2.5, spoil: 'kradong', parts: 2, nose: [11, 7, 7], arm: 3.7, girth: 0.9, stuck: 'Digging itself out',
};

export class Lurker extends Beast {
  constructor(world, nests) { super(world, nests, CRAB); }
  /** pulse: seconds it still feels the last step, felt: how plainly. ripple, ripT: how far that step could be felt, and how fresh it is. twist: how far the shell is turned away from where it walks. */
  build() { this.rig = new CrabRig(this.model); this.rings = [0, 1, 2, 3].map(() => V()); this.twist = this.pulse = this.felt = this.ripple = this.ripT = this.lid = this.front2 = this.gait = 0; this.hand = 1; this.was3 = V(); this.off = V(); }
  get front() { return this.front2; }
  get dormant() { return !this.world.clock.night; }
  /** It lies half under the nest and feels the weight of an egg. */
  notices() { return 6 + Math.random() * 3; }
  aim() { return this.seenAt; }
  /** The farther off a step, the less exactly it knows the place. */
  fix(h) { this.seenAt.copy(h); if (!this.near) this.seenAt.add(this.off); }

  // --- senses ---------------------------------------------------------------------------------------
  /** How well it feels the ground right now. */
  get ear() { return (this.state === 'slumber' ? 0.15 : this.asleep ? 0.5 : this.state === 'stir' ? 1.3 : this.mood === 'angry' ? 1 : this.speed > 0.8 ? 0.7 : 1.25) * (this.rage > 0 ? 1.15 : 1) * FEEL; }
  /** Everything that shakes the ground. */
  hear(p, r, who = 'hunter', b = null) {
    if (!this.active) return;
    if (who !== 'hunter') { if (this.mood !== 'angry' || who === 'call') super.hear(p, r * 1.5, who, b); else if (!this.pulse && !this.prey && !b?.ignored.has(this) && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < r * 1.5) { this.seenAt.copy(p); this.lost = Math.min(this.lost, 2); } return; } // while it has lost the hunter any noise will do
    const R = r * this.ear * (this.world.weather?.hush ?? 1), d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (R >= this.ripple || this.ripT < 0.55) { this.ripple = R; this.ripT = 1; }
    if (d > R || this.mood === 'dazed' || this.state === 'scramble') return; this.felt = Math.max(this.pulse > 0 ? this.felt : 0, 1 - d / R); this.pulse = 0.6; this.heard2 = true; const a = Math.random() * 6.283, o = Math.min(8, Math.max(0, d - 3) * (0.16 + 0.3 * (1 - this.felt))); this.off.set(Math.sin(a) * o, 0, Math.cos(a) * o);
  }
  sees(player) {
    this.near = false; if (player.state === 'faint' || this.mood === 'dazed') return 0; if (this.onBack) return this.asleep && this.pulse > 0 ? 0.3 : 0; const p = player.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    if (!this.asleep && !player.mount && Math.hypot(dx, dz) < WIDE + TOUCH && Math.abs(p.y - this.pos.y) < 2.4) { this.near = true; return 0.6; } return this.pulse > 0 ? 0.1 + 0.6 * this.felt : 0;
  }
  spots(pet) {
    if (!pet || pet.rider || pet.home || pet.down || this.asleep || this.mood === 'dazed') return 0; const d = Math.hypot(pet.pos.x - this.pos.x, pet.pos.z - this.pos.z), far = (pet.noise ? 60 : pet.swimming ? 0 : pet.speed > 0.6 ? pet.tread() * 1.45 : d < WIDE + 1.4 ? 5 : 0) * (pet.haul?.def.fragile ? 1.2 : 1); return d >= far ? 0 : 0.25 + 0.75 * smooth(far, far * 0.35, d);
  }
  smell() { this.scent = 0; }
  gasp() {}
  veiled() { return false; }
  cover() { return 0; }
  /** How far the hunter's last step could be felt; 0 a moment after standing still. */
  range() { return this.ripT > 0.15 ? this.ripple : 0; }
  /** What it is up to, for the sign over its shell. */
  get status() { return this.asleep ? '' : this.prey || this.state === 'trapped' || this.state === 'tangled' ? undefined : this.mood === 'angry' ? (this.lost > 1 ? 'It has lost you' : '') : this.pulse > 0 ? 'It feels your steps' : this.state === 'stir' || (this.mood === 'wary' && this.speed < 0.5 && !this.toy) ? 'It is listening' : ''; }

  /** A rock, aimed at where it felt the last step. */
  hurl(player, pet, h, t, now) { if (!now) return; const s = Math.sin(this.front), c = Math.cos(this.front); this.world.missiles?.send('rock', V(this.pos.x + s * 2.6, this.lid + 2, this.pos.z + c * 2.6), h); this.events.push('fling'); }
  /** Both claws come down, and a shock runs through the ground. */
  pound(player, pet, h, t, now) { if (!now) return; this.world.missiles?.pound(this.pos); this.events.push('quake'); }

  settleAt(n) { super.settleAt(n); this.nap = 4 + Math.random() * 10; this.pulse = this.ripT = 0; }
  update(dt, player, ctx) {
    this.pulse = Math.max(0, this.pulse - dt); this.ripT = Math.max(0, this.ripT - dt * 1.1); const was = this.asleep; if (was && !this.dormant) this.nap = Math.min(this.nap, 14); // at dusk it gets up
    super.update(dt, player, ctx); if (this.active && was !== this.asleep) this.events.push(was ? 'unearth' : 'burrow');
  }

  // --- body -----------------------------------------------------------------------------------------
  pose(dt) {
    const s = this.state, lie = this.asleep || s === 'stir', p = this.pos, d = this.world.data, angry = this.mood === 'angry', stuck = s === 'trapped' || s === 'scramble', fast = this.speed > 0.9 && s !== 'charge', id = s === 'cast' ? this.skill.id : '', up = id && (id === 'fury' || this.t < this.skill.wind); this.sag = (this.sag || 0) + ((s === 'winded' ? 1 : 0) - (this.sag || 0)) * damp(4, dt);
    // crabs walk sideways: the shell turns its flank to where it is going, and its claws to its prey when it stops or strikes
    if (!fast && Math.abs(this.twist) < 0.15) this.hand = Math.random() < 0.5 ? 1 : -1; this.twist += ((fast ? 1.2 * this.hand : s === 'charge' && this.t > 0.5 ? 0.25 * this.hand : 0) - this.twist) * damp(fast ? 2.6 : 5, dt); const yaw = (this.front2 = this.yaw + this.twist);
    if (Math.hypot(p.x - this.was3.x, p.z - this.was3.z) > 6) this.was3.copy(p); const vx = clamp((p.x - this.was3.x) / Math.max(dt, 1e-3), -15, 15), vz = clamp((p.z - this.was3.z) / Math.max(dt, 1e-3), -15, 15); this.was3.copy(p);
    const raise = id ? (up ? 1.25 : 0) : s === 'winded' ? 0 : s === 'roar' || (s === 'charge' && this.t < 0.5) ? 1 : s === 'bay' ? 0.7 : s === 'trapped' || s === 'tangled' ? 0.55 : angry ? 0.35 : 0, open = up || s === 'roar' || s === 'charge' ? 1 : angry ? 0.5 + 0.5 * Math.max(0, Math.sin(this.t * 5)) : s === 'trapped' || s === 'tangled' ? 0.8 : this.jaw * 1.2, tap = (s === 'eat' && this.chew > 0.1) || (s === 'probe' && this.poke > 0) ? 1 : 0;
    this.root.position.copy(p); this.root.rotation.y = yaw; this.rig.update(dt, { x: p.x, z: p.z, y: p.y, yaw, vx, vz, lie, sunk: this.sunk * 0.85 + this.sag * (0.5 + 0.06 * Math.sin(this.t * 8.5)), rim: stuck && this.sunk > 0.3 ? p.y : null, raise, open, tap, strain: this.strain, sniff: this.sniff || this.mood === 'wary' }, (x, z) => d.height(x, z));
    if (s === 'stir') this.model.bones.body.position.y += (0.34 * smooth(0.4, 1.5, this.t) * smooth(5.4, 4.4, this.t)) / this.root.scale.y; if (this.rig.footfall && (this.gait -= this.rig.footfall) <= 0) { this.gait = 3; this.events.push('step'); } this.breath += dt * 0.9;
    const w = this.model.temper; w.x += ((angry ? 2 : this.mood === 'wary' || this.pulse > 0 ? 1 : 0) - w.x) * damp(3.5, dt); w.y = smooth(0.25, 0.8, this.world.clock.dark) * (this.mood === 'asleep' ? 0.35 : 1);
    this.root.updateMatrixWorld(true); const sn = Math.sin(yaw), c = Math.cos(yaw), y = p.y + this.model.bones.body.position.y * this.root.scale.y; this.lid = y; for (const [i, f, h] of [[0, 3.5, p.y + 1.2], [1, 1.4, y], [2, 0, y + 1.2], [3, 0, y]]) this.rings[i].set(p.x + sn * f, h, p.z + c * f);
  }
  hull() { const b = this.model.bones, p = this.pos; return [[V(p.x, this.lid + 0.35, p.z), 2.35], ...['pawL', 'pawR'].map((n) => [b[n].getWorldPosition(V()), 0.95])]; }
  floor(x, z) {
    if (!this.root.visible) return null; const dx = x - this.pos.x, dz = z - this.pos.z; if (dx * dx + dz * dz > 8) return null; const s = Math.sin(this.front2), c = Math.cos(this.front2), h = shellAt(dx * c - dz * s, dx * s + dz * c); return h === null ? null : this.lid + h;
  }
  block(p, rad = 0.28) {
    if (!this.root.visible) return; const dx = p.x - this.pos.x, dz = p.z - this.pos.z; if (dx * dx + dz * dz > 20) return; const s = Math.sin(this.front2), c = Math.cos(this.front2), u = dx * c - dz * s, f = dx * s + dz * c, q = Math.hypot(u / (WIDE + rad), f / (LONG + rad)); if (q >= 1 || q < 1e-3) return;
    const top = this.lid + (shellAt(u * 0.9, f * 0.9) ?? 0); if (p.y > top - 0.88 || p.y + 1.6 < this.lid - 0.5) return; const k = 1 / q; p.x = this.pos.x + u * k * c + f * k * s; p.z = this.pos.z - u * k * s + f * k * c;
  }
}
