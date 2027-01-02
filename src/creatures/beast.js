// The drake's life: it sleeps curled round its nest, wanders and feeds, and hunts down whatever steals from it.
// It sees ahead (less of you when you sneak, crawl or stand in cover), hears how loud you are, and cannot be fought.
// A pet that teases it, strays too close or is the only one within reach becomes its prey instead of the hunter.
// A covered pit gives way under it and holds it for a while, a little less each time it is caught again soon.
// By day its sleep is light: every so often it lifts its head and looks round, and soon it notices that an egg is gone. By night it sleeps deeply.
// A web strung between trees holds it only for a moment, but it cannot be seen coming. While it is helpless or asleep a scale can be prised off it: see drops.js for what comes off when.
// What it does to somebody it hunts is a table in abilities.js. Running and fighting tire it until it has to stop for breath, and what annoys it adds to its anger, which decides what it dares.
// Smoke blinds it and makes it cough, lotus in a bait puts it to sleep, and it goes to look for anything that clatters, even out of its sleep.
import * as THREE from 'three';
import { Walker } from '../core/walker.js';
import { QuadRig } from '../pets/rig.js';
import { buildDrake, SIZE } from './drake.js';
import { Drive } from './abilities.js';
import { PLAY, TOWN } from '../world/layout.js';
import { REACH } from '../player/traces.js';
import { clamp, clamp01, damp, lerp, smooth, wrapAngle } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PACE = Math.sqrt(SIZE); // large animals move their legs more slowly
const LEASH = 170, ROAM = 75; // metres from its nest: how far it goes after somebody, and how far it wanders
const SIGHT = [66, 30, 13], EYES = [1.5, 0.95, 0.3]; // metres it can make you out: upright, sneaking, crawling. Height of what it looks at
/** What sets one kind of guardian apart. keeps: its nests. held: seconds in a pit, the first time and when caught again, webbed: the same for a web. lead: metres from its middle to what runs into a web first. spoil: what can be prised off it, parts: how often. nose: metres it smells bait awake, in a light and in a deep sleep.
 * dash: seconds a charge lasts, hit: how wide it strikes, arm: metres to what it sniffs at or eats, girth: how much farther from trees it keeps. blind: it hunts where it last felt somebody. */
export const DRAKE = {
  id: 'drake', name: 'Hill Drake', keeps: (n) => n.kinds[0] === 'tiger', meet: 'It sees, it hears, and it cannot be fought.', body: (w) => buildDrake(w.env, w.veg.atlas),
  walk: 2.6, trot: 6, run: 9.2, charge: 15, dash: 2.3, hit: 1.75, held: [30, 22, 16, 11], webbed: [11, 8, 6, 4.5], lead: 4.6, spoil: 'klet', parts: 3, nose: [48, 30, 14], arm: 5.1, girth: 0, stuck: 'Stuck',
};
// Body as a chain of thick rings, [bone, offset along z, half width, half height]
const RINGS = [['head', 0.5, 0.12, 0.09], ['head', 0.12, 0.24, 0.17], ['neck', 0.05, 0.27, 0.25], ['chest', 0.1, 0.48, 0.41], ['body', -0.02, 0.51, 0.44], ['rump', -0.12, 0.46, 0.41], ['tail1', 0.05, 0.25, 0.25], ['tail2', 0, 0.18, 0.18], ['tail3', 0, 0.12, 0.13], ['tail4', 0, 0.08, 0.09], ['tailE', 0, 0.03, 0.06]];
const MOODS = { sleep: 'asleep', roam: 'calm', home: 'calm', eat: 'calm', lured: 'wary', rouse: 'wary', alert: 'wary', search: 'wary', gloat: 'wary', roar: 'angry', chase: 'angry', charge: 'angry', rest: 'angry', bay: 'angry', cast: 'angry', winded: 'angry', trapped: 'trapped', tangled: 'trapped', scramble: 'angry', choke: 'dazed', woozy: 'dazed', slumber: 'asleep', probe: 'wary', stir: 'wary' };
const SINK = 2.35; // how deep it sinks into a pit
const DOZE = [75, 52, 36, 24], CHOKE = [5.6, 4.2, 3.2], COUGH = 1.3; // the same for the sleep after a lotus bait and for smoke; seconds between coughs
const PANT = 4.6, LASH = 0.42; // seconds it stands and pants, and seconds its tail takes to come round
const STIR = [5.6, 1.3], LIGHT = [15, 32], DEEP = [55, 95]; // how long it looks round in its sleep and when its eyes open; seconds between two looks by day and by night
const used = (l, n) => l[Math.min(l.length - 1, Math.max(0, Math.ceil(n - 0.05)))];

export class Beast extends Walker {
  constructor(world, nests, sp = DRAKE) {
    super(world, { radius: sp.radius || 0.85, float: 2.6, steep: 1.2 }); this.sp = sp; this.nests = nests; this.homes = nests.list.filter(sp.keeps); this.model = sp.body(world); this.root = this.model.root; this.build(); world.scene.add(this.root); this.state = 'sleep'; this.t = 0; this.aware = 0; this.rage = 0; this.bored = 0; this.seenAt = V(); this.lost = 0; this.seen = false; this.known = false; this.turn = 0; this.look = 0; this.jaw = 0; this.goal = null; this.curl = 1; this.lids = 1; this.tick = 0; this.side = 1; this.active = false; this.hidden = 0; this.breath = 0; this.onBack = false; this.laps = 0; this.wait = 2; this.stay = 60; this.nap = 60; this.still = 20; this.whiff = 0; this.miss = null; this.up = 0; this.scent = 0; this.nosed = false; this.muse = 0; this.lure = 0; this.prey = null; this.irk = 0; this.tease = 0; this.rushes = 0; this.caught = 0; this.sunk = 0; this.strain = 0; this.claw = 0; this.pit = null; this.held = 0; this.dosed = 0; this.gassed = 0; this.lungs = 0; this.toy = null; this.poke = 0; this.web = null; this.snags = 0; this.parts = sp.parts; this.tugged = 0; this.drive = new Drive(sp.id); this.skill = null; this.did = false; this.swing = 0; this.lashed = new Set(); world.landmarks.beast ||= this; // prey: the pet it is after, or null for the hunter. irk: 0..1, how much the pet annoys it
    if (this.homes.length) this.settleAt(this.homes[0]); else this.root.visible = false;
  }
  build() { this.rig = new QuadRig(this.model); this.rings = RINGS.map(() => V()); }
  get mood() { return MOODS[this.state]; }
  get asleep() { return this.state === 'sleep' || this.state === 'slumber'; }
  /** Moves in beside a nest and goes to sleep. */
  settleAt(n) {
    const d = this.world.data; let best = null; this.nest = n; this.own = true;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, x = n.x + Math.sin(a) * 6, z = n.z + Math.cos(a) * 6, q = { x, y: d.height(x, z), z }; this.world.veg.collide(q, 2.1); const s = d.slope(x, z) * 4 + Math.abs(d.height(x, z) - n.y) + Math.hypot(q.x - x, q.z - z) * 2; if (!best || s < best.s) best = { s, x, z, a }; }
    this.bed = best; this.place(best.x, best.z, best.a + Math.PI / 2); this.own = false; this.set('sleep'); this.prey = null; if (this.pit) this.world.pits.cave(this.pit); this.pit = null; if (this.web) this.world.webs.tear(this.web); this.web = null; if (this.was0 !== n) { this.was0 = n; this.mend(1e6); } this.sunk = this.strain = 0; this.irk = this.tease = 0; this.aware = 0; this.rage = 0; this.drive.reset(); this.skill = null; this.toy = this.food = null; this.doze(); this.miss = null; this.eggs = this.count(); this.curl = this.lids = 1; this.nap = 70 + Math.random() * 60; this.rig.w.lie = 1; this.pose(1 / 60);
  }
  /** Which way its body points. */
  get front() { return this.yaw; }
  /** The part of the day it sleeps deeply and does not go out. */
  get dormant() { return this.world.clock.night; }
  /** Seconds until it feels in its sleep that an egg is gone. */
  notices() { return this.dormant ? 24 + Math.random() * 10 : 7 + Math.random() * 4; }
  /** Where it takes the hunter to be. */
  aim(player) { return player.pos; }
  /** Takes note of where the hunter is. */
  fix(h) { this.seenAt.copy(h); }
  /** Seconds until it stirs the next time. */
  doze() { const [a, b] = this.dormant ? DEEP : LIGHT; this.still = lerp(a, b, Math.random()); this.whiff = 0; }
  count() { return this.nests.items.filter((o) => o.home && o.home[0] === this.nest.id).length; }
  set(s) { if (this.state !== s) { this.was = this.state; this.events.push(s); if (s === 'roar') this.drive.vex(0.25); } this.state = s; this.t = 0; if (s !== 'search') this.muse = 0; } // muse: seconds it goes on sniffing at what it has bitten to pieces

  // --- senses ---------------------------------------------------------------------------------------
  /** Something made a sound that carries r metres. who: 'hunter', 'pet' (its steps), 'call' (a pet's lure), 'thing' or 'clap' (a clapper, which is b). */
  hear(p, r, who = 'hunter', b = null) {
    if (!this.active) return; r *= this.world.weather?.hush ?? 1; if (this.mood === 'trapped' || this.mood === 'dazed' || this.state === 'scramble') { if (who === 'hunter' && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < r) this.seenAt.copy(p); return; } const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), asleep = this.asleep, R = r * (this.state === 'slumber' ? 0.2 : asleep ? (this.dormant ? 0.42 : 0.62) : 1); if (d > R) return; const k = 1 - d / R;
    if (who === 'clap' && !asleep && this.state !== 'rouse') { if (b.ignored.has(this)) return; if (this.mood === 'angry') { if (this.lost > 1.2 && !this.prey) this.seenAt.copy(p); } else if (this.state !== 'probe') { this.toy = b; this.food = null; this.poke = 0; this.seenAt.copy(p); this.set('probe'); } return; }
    if (who === 'call') { if (this.mood === 'angry') { this.tease++; this.drive.vex(0.03); if (this.prey) { this.seenAt.copy(p); this.lost = Math.min(this.lost, 1); } if (this.prey || !this.lost) return; } this.seenAt.copy(p); if (asleep) { this.aware = Math.min(0.8, this.aware + 0.3); if (this.aware > 0.6) { this.lure = 8; this.set('rouse'); } } else { this.lure = 5; if (this.state !== 'lured' && this.state !== 'rouse') this.set('lured'); } return; }
    if (this.mood === 'angry') { if (who === 'hunter') this.seenAt.copy(p); return; }
    this.aware = Math.max(this.aware, Math.min(0.82, this.aware + (0.06 + 0.3 * k) * (this.rage > 0 ? 1.5 : 1) * (who === 'pet' ? 0.8 : 1))); this.seenAt.copy(p); this.heard = 1; // ears alone never give you away for certain
    if ((who === 'thing' || who === 'clap') && this.aware > 0.1) this.aware = Math.max(this.aware, 0.45);
  }
  /** How well hidden is somebody low at p: 0 in the open, 1 in the thick of it. */
  cover(p, stance) {
    if (!stance) return 0; const v = this.world.veg, d = this.world.data; let c = stance === 2 && d.bio(p.x, p.z, 1) > 0.3 ? 0.55 : 0; if (Math.hypot(p.x - this.nest.x, p.z - this.nest.z) < 3.7) c += stance === 2 ? 0.8 : 0.3; // flat in the long golden grass, or behind the rim of the nest
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of v.plantCell(Math.floor(p.x / 16) + i, Math.floor(p.z / 16) + j)) { const s = Math.hypot(q[1] - p.x, q[3] - p.z); if (s < 1.5 * q[4]) c += (v.plantKeys[q[0]] === 'tuft' ? 0.25 : 0.42) * (1 - s / (1.5 * q[4]) * 0.5); }
    v.near(p.x, p.z, 3, (x, y, z, sp, sc) => { if (v.treeMeshes && !v.trunkOf(sp) && Math.hypot(x - p.x, z - p.z) < 1.9 * sc) c += 0.75; }); return clamp01(c);
  }
  /** Is the line from its eyes to (x, y, z) clear of ground? */
  clear(x, y, z) { const e = this.rings[1], d = this.world.data; for (let i = 1; i < 12; i++) { const k = i / 12; if (d.height(lerp(e.x, x, k), lerp(e.z, z, k)) > lerp(e.y + 0.4, y, k)) return false; } return true; }
  /** Smoke round its head, or between it and a place. */
  veiled(x, y, z) { const s = this.world.smoke, e = this.rings[1]; return !!s && s.list.length > 0 && (s.inside(e) || s.between(e, x, y, z)); }
  /** From how many metres away the hunter can be made out right now, in full view. */
  range(player, hidden = this.hidden) { const st = player.mount || player.state === 'climb' ? 0 : player.stance, D = this.world.clock.dark, lamp = player.torch.k * D; return (this.world.weather?.clear ?? 1) * SIGHT[st] * lerp(lerp(1, 0.55, D), 1.45, lamp) * (1 - 0.72 * hidden * (1 - 0.5 * lamp)) * (player.mount ? 1 : player.kit.sight * player.blend); }
  /** 0..1, how plainly it sees the hunter right now. */
  sees(player) {
    const p = player.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz); if (this.asleep || this.blink || this.mood === 'dazed' || this.onBack || player.state === 'faint' || player.under > 0.5) return 0;
    const st = player.mount || player.state === 'climb' ? 0 : player.stance, far = this.range(player) * (this.rage > 0 ? 1.25 : 1); if (d > far) return 0;
    const a = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw - this.look * 0.8)), f = a < 0.95 ? 1 : a < 1.75 ? 0.35 : d < 7 && !st ? 0.3 : 0; if (!f || !this.clear(p.x, p.y + EYES[st], p.z) || this.veiled(p.x, p.y + EYES[st], p.z)) return 0;
    return f * (0.25 + 0.75 * smooth(far, far * 0.35, d)) * (this.state === 'stir' ? 0.45 : 1);
  }
  /** Stirring, but with its eyes still closed. */
  get blink() { return this.state === 'stir' && this.t < STIR[1]; }

  /** Heavy rain and great heat send it to its bed and keep it there: 0..1. */
  get idles() { const w = this.world.weather; return w ? clamp01(Math.max((w.rain - 0.4) * 1.8, w.heat * 0.8)) : 0; }
  /** Thunder: a sleeper may look up, whoever is awake turns round and wonders. */
  startle(k) {
    if (!this.active || Math.random() > k) return; const a = Math.random() * 6.283, at = () => this.seenAt.set(this.pos.x + Math.sin(a) * 30, this.pos.y, this.pos.z + Math.cos(a) * 30);
    if (this.state === 'sleep') { if (Math.random() < 0.4) { at(); this.set('stir'); } } else if (this.state === 'roam' || this.state === 'home') { at(); this.aware = Math.max(this.aware, 0.35); this.set('alert'); }
  }
  /** The hunter's smell, when the wind brings it over. It makes it come and look, but never sure. In a light sleep it stirs sooner. */
  smell(dt, h, player, k) {
    if (this.tick % 6 === 0) this.scent = this.mood === 'dazed' || this.mood === 'trapped' || this.state === 'slumber' || this.world.smoke?.inside(this.rings[1]) ? 0 : this.world.wind.carry(h, this.rings[1], REACH * player.scent * (this.world.weather?.smell ?? 1)); const q = this.scent; if (q < 0.04) { this.nosed = false; return; }
    if (this.state === 'sleep') { if (!this.world.clock.night) this.still -= dt * 3.5 * q; return; } if (k > 0 || this.prey || this.food || this.toy || (this.mood !== 'calm' && this.mood !== 'wary') || this.bored > 0) return; // food and riddles keep its nose busy
    this.aware = Math.max(this.aware, Math.min(0.58, this.aware + dt * (0.05 + 0.3 * q) * (this.state === 'stir' ? 0.4 : 1))); this.heard = 1; if (this.tick % 40 === 0) { const o = 13 * (1 - q); this.seenAt.set(h.x + (Math.random() - 0.5) * o, h.y, h.z + (Math.random() - 0.5) * o); } if (!this.nosed && this.aware > 0.25) { this.nosed = true; this.events.push('scent'); }
  }
  /** The same for a pet on its own feet. One that keeps quiet is easily missed. */
  spots(pet) {
    if (!pet || pet.rider || pet.home || pet.down || pet.high || this.asleep || this.blink || this.mood === 'dazed') return 0; const p = pet.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz), far = (this.world.weather?.clear ?? 1) * (pet.noise ? 60 : this.prey ? 58 : this.state === 'bay' ? 40 : pet.speed > 3 && !pet.soft ? 36 : 17) * (pet.haul?.def.fragile ? 1.35 : 1) * lerp(1, 0.6, this.world.clock.dark); if (d > far) return 0;
    const a = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw - this.look * 0.8)), f = a < 0.95 ? 1 : a < 1.75 ? 0.5 : d < 7 ? 0.3 : 0; return !f || !this.clear(p.x, p.y + 0.8, p.z) || this.veiled(p.x, p.y + 0.8, p.z) ? 0 : f * (0.25 + 0.75 * smooth(far, far * 0.35, d));
  }
  /** Up a tree, on a rock or in deep water: the hunter is out of its reach. */
  beyond(player) { const h = player.pos, g = this.world.data.height(h.x, h.z); return h.y - g > 2.7 || this.world.data.waterLevel(h.x, h.z) - g > 1.3; }
  /** Whom to go for while it is angry: a pet that keeps calling, or the one within reach while the hunter is not. */
  choose(player, pet, k, kp, dt) {
    this.tease = Math.max(0, this.tease - dt * 0.3); const p = this.pos, D = (q) => Math.hypot(q.x - p.x, q.z - p.z), dh = D(player.pos);
    if (this.prey?.high) { this.prey = null; this.irk = this.tease = 0; this.lost = Math.max(this.lost, 2); } // it has flown
    if (this.prey) { if (this.prey.rider || this.prey.home || (this.onBack && this.state !== 'charge') || (k > 0 && dh < 9 && dh < D(this.prey.pos) * 0.7 && this.state === 'chase' && !this.beyond(player))) { this.prey = null; this.lost = 0; } return; }
    if (this.mood !== 'angry' || this.state === 'charge' || this.state === 'roar' || this.onBack || !kp) return; const loot = player.cargo?.held && player.cargo.def.fragile;
    if (this.tease > (loot ? 4.5 : 2.2) || (this.state === 'bay' && this.t > 2 && D(pet.pos) < 30) || (pet.haul?.def.fragile && !loot && D(pet.pos) < dh * 0.8)) this.after(pet); // an egg on its back makes the pet the thief
  }
  /** Turns on the pet. */
  after(pet) { this.prey = pet; this.tease = 0; this.irk = 1; this.lost = 0; this.seenAt.copy(pet.pos); this.events.push('prey'); this.set(this.mood === 'angry' ? 'chase' : 'roar'); }

  // --- caught ---------------------------------------------------------------------------------------
  /** The ground gives way: o is the pit it has stepped on. */
  fall(o) {
    this.pit = o; this.prey = this.food = null; this.irk = this.tease = 0; this.arrived = false; this.speed = 0; this.toy = null; this.held = used(this.sp.held, this.caught); this.drive.vex(0.3); this.caught = Math.min(4, this.caught + 1); this.claw = 0; this.set('trapped'); this.world.pits.spring(o);
  }
  /** Head first into a web. */
  snag(o) {
    this.web = o; this.prey = this.food = this.toy = null; this.irk = this.tease = 0; this.arrived = false; this.held = used(this.sp.webbed, this.snags); this.drive.vex(0.3); this.snags = Math.min(4, this.snags + 1); this.claw = 0; this.world.webs.snare(o, this); this.pull = { x: 0, v: Math.min(13, this.speed), fx: o.dz * o.side, fz: -o.dx * o.side, from: [this.pos.x, this.pos.z] }; this.speed = 0; this.set('tangled');
  }
  /** It hangs in the web as in a net of rubber: in it goes, back it swings, and every heave stretches the threads. */
  tangle(dt, player) {
    const q = this.pull, t = this.t, p = this.pos, left = this.held - t, w = (t - 0.9) % 2.4, was = this.strain, go = t < 0.9 ? 0 : left < 2 ? 1 : smooth(0, 0.2, w) * smooth(1.65, 1.25, w); this.speed = 0; this.squeeze = 0; this.strain += (go - this.strain) * damp(9, dt); this.claw += dt * 1.8 * this.strain; if (was < 0.5 && this.strain >= 0.5) { this.hitOne = false; this.events.push('tug'); }
    q.v += (-26 * (q.x - 1.7) - 4.6 * q.v + this.strain * (17 + 9 * Math.sin(this.claw * 12.6))) * dt; q.x += q.v * dt; p.x = q.from[0] + q.fx * q.x; p.z = q.from[1] + q.fz * q.x; this.world.veg.collide(p, 0.9); p.y = this.world.data.height(p.x, p.z); this.yaw += wrapAngle(Math.atan2(q.fx, q.fz) + 0.16 * this.strain * Math.sin(this.claw * 6.283) - this.yaw) * damp(2.4, dt); if (this.web) this.web.sway = Math.max(this.web.sway, 1.7 * this.strain);
    this.jaw = t < 0.9 ? 0.6 : 0.12 + 0.45 * this.strain * (0.6 + 0.4 * Math.sin(t * 9)); this.snap(player); if (left <= 0) { if (this.web) this.world.webs.tear(this.web); this.web = null; this.strain = 0; this.events.push('tear'); this.rage = Math.max(this.rage, 45); this.cool = 0.8; this.laps = 0; if (this.lost < 3.5) { this.aware = 1; this.lost = 0; this.set('roar'); } else { this.aware = 0.6; this.set('search'); } } return clamp(wrapAngle(Math.atan2(this.seenAt.x - p.x, this.seenAt.z - p.z) - this.yaw), -1, 1);
  }
  /** Helpless it may be, but not its jaws. */
  snap(player) { const a = this.rings[0], h = player.pos; if (this.hitOne || this.strain < 0.6 || player.mount || player.state === 'faint' || Math.hypot(a.x - h.x, a.z - h.z) > this.sp.hit || Math.abs(h.y + 0.9 - a.y) > 2) return; this.hitOne = true; const d = Math.atan2(h.x - this.pos.x, h.z - this.pos.z); player.hurt(18); player.knock(Math.sin(d) * 6, Math.cos(d) * 6, 3.5); this.events.push('hit'); }
  /** What a web bulges over: [middle, radius], ... */
  hull() { return this.rings.slice(0, 7).map((c, i) => [c, Math.max(RINGS[i][2], RINGS[i][3]) * SIZE]); }

  // --- what it can lose ------------------------------------------------------------------------------
  /** The scale within reach of somebody at p who looks along yaw, if it holds still long enough: { plate, at }. */
  loose(p, yaw) {
    if (!this.active || this.parts < 1 || !(this.state === 'sleep' || this.stuck > 0.6) || this.state === 'choke') return null; const q = Beast.HAND.set(p.x + Math.sin(yaw) * 0.75, p.y + 1.15, p.z + Math.cos(yaw) * 0.75), o = this.model.plates.nearest(q); if (!o) return null; const dy = Math.abs(o.at.y - q.y); return Math.hypot(o.at.x - q.x, o.at.z - q.z) < 1.25 && dy < 1.35 ? o : null;
  }
  /** Off it comes. Asleep it feels that, and the more so the lighter it sleeps. */
  part(o) { this.drive.vex(0.15); this.model.plates.take(o); this.parts--; if (this.asleep) { this.aware = Math.min(1, this.aware + (this.state === 'slumber' ? 0.1 : this.dormant ? 0.27 : 0.36)); this.seenAt.copy(this.model.plates.where(o, V())); } else if (this.stuck) this.strain = Math.max(this.strain, 0.9); this.events.push('flinch'); }
  /** They grow back in their own time. */
  mend(dt) { const was = Math.floor(this.parts); this.parts = Math.min(this.sp.parts, this.parts + dt / 300); for (let n = Math.min(this.sp.parts, Math.floor(this.parts)) - was; n > 0; n--) this.model.plates.renew(); }

  /** Seconds it will still be out of action: in a pit or a web, coughing or drugged. */
  get stuck() { return ['trapped', 'tangled', 'choke', 'slumber'].includes(this.state) ? Math.max(0, this.held - this.t) : 0; }
  /** Smoke in its eyes and its throat. */
  gasp() { this.drive.vex(0.15); this.hot = this.mood === 'angry' || this.rage > 0; this.prey = this.food = this.toy = null; this.irk = this.tease = 0; this.lost = Math.max(this.lost, 1.5); this.held = used(CHOKE, this.gassed); this.gassed = Math.min(3, this.gassed + 1); this.set('choke'); }
  /** A heading that leads out onto firm, free ground. */
  wayOut() {
    const o = this.pit, d = this.world.data, L = 5.4; for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, 3.14]) { const x = o.x + Math.sin(this.yaw + a) * L, z = o.z + Math.cos(this.yaw + a) * L, q = { x, y: d.height(x, z), z }; this.world.veg.collide(q, 1.5); this.world.landmarks.collide(q, 1.2); if (Math.hypot(q.x - x, q.z - z) < 0.05 && Math.abs(q.y - o.y) < 2.6 && d.waterLevel(x, z) < q.y + 0.6) return this.yaw + a; } return this.yaw;
  }
  struggle(dt, player) {
    const o = this.pit, p = this.pos, t = this.t, k = damp(t < 0.6 ? 6 : 3, dt), s = Math.sin(this.yaw), c = Math.cos(this.yaw), left = this.held - t; this.speed = 0; this.squeeze = 0; p.x += (o.x + s * 0.7 - p.x) * k; p.z += (o.z + c * 0.7 - p.z) * k;
    const w = (t - 1.1) % 3.3, was = this.strain, go = t < 1.1 ? 0 : left < 3.5 ? 1 : smooth(0, 0.25, w) * smooth(2, 1.55, w); this.strain += (go - this.strain) * damp(9, dt); this.claw += dt * 1.55 * this.strain; if (was < 0.5 && this.strain >= 0.5) this.events.push('heave');
    this.snap(player); if (was < 0.5 && this.strain >= 0.5) this.hitOne = false; this.sunk = t < 0.42 ? SINK * (t / 0.42) ** 2 : SINK * (1 + 0.09 * Math.exp(-5 * (t - 0.42)) * Math.cos(18 * (t - 0.42)) - 0.05 * this.strain * (0.5 + 0.5 * Math.sin(this.claw * 6.283 * 2))); if (t - dt < 0.42 && t >= 0.42) this.events.push('thump');
    const a = wrapAngle(Math.atan2(this.seenAt.x - p.x, this.seenAt.z - p.z) - this.yaw); this.tugged = Math.max(0, this.tugged - dt); if (this.lost < 3) this.yaw += clamp(a * 0.7, -0.3, 0.3) * dt * this.strain * (this.tugged ? 0.25 : 1); /* tugged: somebody hangs on to one of its scales */ this.jaw = t < 1.1 ? 0.6 : 0.14 + 0.06 * Math.sin(t * 6) + 0.4 * this.strain;
    if (left <= 0) { this.out = this.wayOut(); this.from = [p.x, p.z]; this.set('scramble'); } return clamp(a, -1, 1);
  }
  scramble(dt) {
    const o = this.pit, p = this.pos, t = this.t, k = smooth(0.25, 1.25, t), L = 5.3, x = o.x + Math.sin(this.out) * L, z = o.z + Math.cos(this.out) * L; this.yaw += wrapAngle(this.out - this.yaw) * damp(5, dt); this.speed = 0; p.x = lerp(this.from[0], x, k); p.z = lerp(this.from[1], z, k); this.sunk = SINK * (1 - smooth(0.05, 0.95, t)) - 0.35 * Math.sin(Math.PI * clamp01((t - 0.6) / 0.65)); this.strain = 1 - smooth(0.9, 1.25, t); this.claw += dt * 2.6; this.jaw = 0.5;
    if (t - dt < 0.9 && t >= 0.9) this.world.pits.cave(o); if (t - dt < 1.25 && t >= 1.25) { this.events.push('landed'); this.sunk = 0; }
    if (t > 1.5) { this.pit = null; this.sunk = this.strain = 0; this.rage = Math.max(this.rage, 55); this.cool = 1; this.laps = 0; this.arrived = false; if (this.lost < 2.5) { this.aware = 1; this.lost = 0; this.set('roar'); } else { this.aware = 0.6; this.set('search'); } }
  }

  // --- moving ---------------------------------------------------------------------------------------
  /** Heading that leads towards (x, z) without walking into trees, cliffs or deep water. */
  steer(x, z) {
    const p = this.pos, d = this.world.data, want = Math.atan2(x - p.x, z - p.z), dist = Math.hypot(x - p.x, z - p.z); if (this.tick % 8 && this.way !== undefined && dist > 6) return this.way; let best = want, bs = 1e9; const near = []; this.world.veg.near(p.x, p.z, 10, (a, b, c, sp, sc) => { const r = this.world.veg.trunkOf(sp) * sc; if (r) near.push([a, c, r + this.sp.girth]); }); if (Math.hypot(x - this.nest.x, z - this.nest.z) > 3) near.push([this.nest.x, this.nest.z, 2.6]);
    for (const q of this.world.pits?.gaps() || []) near.push(q);
    for (const o of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.6, -1.6]) {
      const a = want + o, sx = Math.sin(a), sz = Math.cos(a), L = Math.min(8, dist); let s = Math.abs(o) * 1.1 + Math.abs(wrapAngle(a - this.yaw)) * 0.35;
      for (const [tx, tz, r] of near) { const ux = tx - p.x, uz = tz - p.z, k = ux * sx + uz * sz; if (k < 0 || k > L) continue; const q = Math.abs(ux * sz - uz * sx) - r; if (q < 1.5) s += (1.6 - Math.max(0, q)) * 1.7 * (1.2 - k / L); }
      for (const k of [2.5, 5, 8]) { if (k > L + 1) break; const X = p.x + sx * k, Z = p.z + sz * k, h = d.height(X, Z); if (d.waterLevel(X, Z) - h > 1.3) s += 6; const g = Math.abs(h - p.y) / k; if (g > 0.75) s += (g - 0.6) * 9; if (Math.max(Math.abs(X), Math.abs(Z)) > PLAY - 6 || Math.hypot(X - TOWN.x, Z - TOWN.z) < TOWN.r + 14) s += 12; }
      if (s < 5 && this.world.webs?.cross(p.x, p.z, p.x + sx * (L + 3), p.z + sz * (L + 3))) s -= 0.7; // it does not see a web, and the gap between two trees looks like the way
      if (s < bs) { bs = s; best = a; }
    }
    this.blocked = bs > 5; return (this.way = best);
  }
  /** Walks towards a place; true once there. */
  walkTo(dt, x, z, speed, near = 2.5, rate = 1.5) {
    const p = this.pos, d = Math.hypot(x - p.x, z - p.z); if (d < near) { this.pace(dt, 0); return true; }
    const diff = wrapAngle(this.steer(x, z) - this.yaw); this.yaw += clamp(diff * 2.6, -rate, rate) * dt; this.pace(dt, speed * (1 - 0.7 * smooth(0.5, 1.7, Math.abs(diff))) * (this.blocked ? 0.35 : 1));
    this.mark ||= { x: p.x, z: p.z, t: 0 }; this.mark.t += dt; if (Math.hypot(this.mark.x - p.x, this.mark.z - p.z) > 1.2) this.mark = null; else if (this.mark.t > 3.5) { this.mark = null; this.squeeze = 1.2; this.goal = null; return 'stuck'; } return false;
  }
  pace(dt, v) { this.speed += clamp(v - this.speed, -9 * dt, (this.state === 'charge' ? 16 : 6) * dt); this.squeeze = Math.max(0, (this.squeeze || 0) - dt); const r = this.radius; if (this.squeeze) this.radius = -0.4; this.step(Math.sin(this.yaw) * this.speed * dt, Math.cos(this.yaw) * this.speed * dt); this.radius = r; }
  face(dt, p, rate = 1.3) { const a = wrapAngle(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw); this.yaw += clamp(a * 2.2, -rate, rate) * dt * smooth(0.25, 0.9, Math.abs(a)); return a; }
  /** A level, dry place to wander to. */
  spot(r0, r1) { const d = this.world.data, n = this.nest; for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, r = lerp(r0, r1, Math.random()), x = n.x + Math.sin(a) * r, z = n.z + Math.cos(a) * r; if (d.height(x, z) > d.waterLevel(x, z) + 0.3 && d.slope(x, z) < 0.55 && Math.abs(d.height(x, z) - n.y) < 30) return [x, z]; } return [this.bed.x, this.bed.z]; }

  // --- one frame ------------------------------------------------------------------------------------
  /** ctx: { baits, pet }. The hunter may be standing on its back, and is then carried along. */
  update(dt, player, { baits, pet }) {
    if (!this.homes.length) return; this.mend(dt); this.model.plates.update(dt); const p = this.pos, h = player.pos; let far = Math.hypot(h.x - p.x, h.z - p.z);
    if (far > 230) { const n = this.homes.find((q) => q !== this.nest && Math.hypot(q.x - h.x, q.z - h.z) < 210); if (n) { this.settleAt(n); far = Math.hypot(h.x - p.x, h.z - p.z); } }
    this.active = far < 260; this.root.visible = far < 330; if (!this.active) { if (this.state !== 'sleep') { this.settleAt(this.nest); this.events.length = 0; } return; }
    this.own = true; this.tick++; this.t += dt; this.rage = Math.max(0, this.rage - dt); this.bored = Math.max(0, this.bored - dt); this.caught = Math.max(0, this.caught - dt / 300); this.snags = Math.max(0, this.snags - dt / 240); this.dosed = Math.max(0, this.dosed - dt / 300); this.gassed = Math.max(0, this.gassed - dt / 120); this.lungs = Math.max(0, this.lungs - dt); this.cool = Math.max(0, (this.cool || 0) - dt);
    // who stands on the back rides along
    const top = player.mount || player.state === 'climb' ? null : this.floor(h.x, h.z), on = top !== null && player.grounded && Math.abs(h.y - top) < 0.6 && top > this.world.data.height(h.x, h.z) + 0.5; this.onBack = on; const old = on ? this.root.matrixWorld.clone().invert() : null, yaw0 = this.yaw, front = this.front;

    if (this.tick % 12 === 0) this.hidden = this.cover(h, player.mount || player.state === 'climb' ? 0 : player.stance); const k = this.sees(player), kp = this.spots(pet); this.choose(player, pet, k, kp, dt); this.seen = (this.prey ? kp : k) > 0;
    if (this.mood !== 'angry') { this.irk = kp > 0 ? Math.min(1, this.irk + dt * kp * (pet.noise ? 0.2 : 0.1) * (pet.haul?.def.fragile ? 1.6 : 1) * (this.bored > 0 ? 0.3 : 1)) : Math.max(0, this.irk - dt * 0.07); if (kp > 0 && !k) this.seenAt.copy(pet.pos); }
    if (this.prey) { if (kp > 0) { this.seenAt.copy(pet.pos); this.lost = 0; } else this.lost += dt; }
    else if (k > 0) { this.fix(h); this.lost = 0; if (this.mood !== 'angry') this.aware = Math.min(1, this.aware + dt * (0.35 + 1.6 * k) * (player.cargo?.held && player.cargo.def.fragile ? 2 : 1) * (this.rage > 0 ? 1.7 : 1 + 0.5 * this.drive.anger) * (this.bored > 0 ? (this.beyond(player) ? 0.03 : 0.3) : 1)); }
    else { this.lost += dt; if (!this.heard && this.mood !== 'angry') this.aware = Math.max(0, this.aware - dt * (this.asleep ? 0.05 : this.mood === 'wary' ? 0.05 : 0.14)); }
    this.smell(dt, h, player, k); if (this.onBack && !this.asleep && this.mood !== 'dazed') this.aware = Math.min(1, this.aware + dt * (player.speed < 0.2 ? 0.02 : player.stance ? 0.07 : 0.3)); this.heard = 0;
    if (Math.hypot(p.x - this.nest.x, p.z - this.nest.z) < 14 && this.state !== 'slumber' && this.mood !== 'dazed') {
      const c = this.count(), lost = c < this.eggs; if (!lost) this.miss = null; else if (this.state === 'sleep' && this.miss === null) this.miss = this.notices(); // in its sleep it takes a while to feel that something is gone
      if (lost && !this.blink && (this.state !== 'sleep' || (this.miss -= dt) < 0)) { this.rage = 75; this.drive.anger = Math.max(this.drive.anger, 0.7); this.miss = null; this.events.push('rage'); this.aware = Math.max(this.aware, 0.6); this.seenAt.copy(this.sp.blind ? this.nest : h).add(V((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16)); if (this.state === 'sleep') this.set('rouse'); else if (this.mood === 'calm' || this.state === 'stir') this.set('alert'); this.eggs = c; } else if (!lost) this.eggs = c;
    }

    this.drive.update(dt, { state: this.state, mood: this.mood, seen: this.seen, running: this.speed > this.sp.trot + 0.6 && this.state !== 'charge', strain: this.mood === 'trapped' ? this.strain : 0, heat: this.world.weather?.heat || 0 });
    this.think(dt, player, baits, pet, far);
    if (!this.lungs && !['choke', 'trapped', 'tangled', 'scramble'].includes(this.state) && !(this.state === 'charge' && this.t < 1.3) && this.world.smoke?.inside(this.rings[1])) this.gasp();
    this.settle(dt); if (!['trapped', 'tangled', 'scramble', 'sleep', 'slumber'].includes(this.state) && !this.swimming) { const o = this.world.pits?.under(this.rings[3], 1.85), L = this.sp.lead + this.speed * dt, w = !o && this.speed > 0.25 && this.world.webs?.cross(p.x, p.z, p.x + Math.sin(this.yaw) * L, p.z + Math.cos(this.yaw) * L); if (o) this.fall(o); else if (w) this.snag(w); }
    this.turn += (wrapAngle(this.yaw - yaw0) / Math.max(dt, 1e-3) - this.turn) * damp(6, dt); this.pose(dt, player);
    if (on && this.onBack) { const q = h.clone().applyMatrix4(old).applyMatrix4(this.root.matrixWorld); h.x = q.x; h.z = q.z; player.yaw += wrapAngle(this.front - front); const f = this.floor(h.x, h.z); if (f !== null) h.y = f; }
    this.own = false;
  }
  think(dt, player, baits, pet, far) {
    const p = this.pos, foe = this.prey, h = foe ? foe.pos : this.aim(player), s = this.state, t = this.t, n = this.nest, home = Math.hypot(p.x - n.x, p.z - n.z); let look = 0; this.sniff = false; if (foe || this.sp.blind) far = Math.hypot(h.x - p.x, h.z - p.z); const { walk: WALK, trot: TROT, run: RUN, charge: CHARGE, nose } = this.sp; const at = () => clamp(wrapAngle(Math.atan2(this.seenAt.x - p.x, this.seenAt.z - p.z) - this.yaw), -1.1, 1.1);
    if (this.mood === 'calm' && s !== 'eat') { const b = baits.nearest(p, nose[0], this, true); if (b && Math.hypot(b.p.x - n.x, b.p.z - n.z) < LEASH) { this.food = b; this.set('eat'); return; } }
    if ((this.mood === 'calm' || this.mood === 'wary') && s !== 'sleep' && s !== 'rouse' && this.aware >= 1) { this.set('roar'); return; }
    if ((this.mood === 'calm' || this.mood === 'wary') && s !== 'sleep' && s !== 'rouse' && s !== 'gloat' && this.irk >= 1) { this.after(pet); return; }
    if (this.mood === 'calm' && Math.max(this.aware, this.irk) > 0.4) { this.set('alert'); return; }
    switch (s) {
      case 'trapped': look = this.struggle(dt, player); break;
      case 'tangled': look = this.tangle(dt, player); break;
      case 'scramble': this.scramble(dt); break;
      case 'sleep': { // by night it sleeps long and deeply
        const night = this.dormant, b = this.tick % 15 ? null : baits.nearest(p, night ? nose[2] : nose[1], this, true); this.pace(dt, 0); if (!night) this.nap -= dt * (1 - 0.8 * this.idles); if (!(this.tick % 15)) this.whiff = b ? this.whiff + dt * 15 : 0;
        if (this.aware > 0.62) this.set('rouse'); else if (this.whiff > 4 && b) { this.food = b; this.whiff = 0; this.events.push('whiff'); this.set('rouse'); } else if (this.nap < 0 && !night && this.drive.stamina > 0.6) { this.set('roam'); this.stay = 150 + Math.random() * 120; this.goal = null; } else if ((this.still -= dt) < 0) { this.doze(); this.set('stir'); } break;
      }
      case 'stir': this.pace(dt, 0); look = t < STIR[1] ? 0 : Math.sin((t - STIR[1]) * 1.65); if (this.aware > 0.45 && !this.blink) this.set('alert'); else if (t > STIR[0]) { this.aware = Math.min(this.aware, 0.3); this.set('sleep'); } break; // a slow look to either side
      case 'slumber': this.pace(dt, 0); if (this.aware > 0.62 || t > this.held) { this.aware = Math.min(this.aware, 0.5); this.set('rouse'); } break;
      case 'woozy': this.yaw += Math.sin(t * 1.9) * 0.4 * dt; this.pace(dt, t < 3.4 ? 0.9 : 0); look = 0.7 * Math.sin(t * 1.5); this.jaw = 0.85 * smooth(1.4, 1.9, t) * smooth(3.3, 2.8, t); if (t - dt < 1.4 && t >= 1.4) this.events.push('yawn'); if (t > 4.4) { this.held = used(DOZE, this.dosed); this.dosed = Math.min(4, this.dosed + 1); this.aware = 0; this.set('slumber'); } break; // the lotus works: it sways, yawns and lies down where it stands
      case 'choke': this.pace(dt, 0); look = 0.8 * Math.sin(t * 5.2) * smooth(0, 0.5, t); this.jaw = 0.6 * Math.max(0, Math.sin(((t % COUGH) / COUGH) * 9.4)) * (t % COUGH < COUGH * 0.67 ? 1 : 0); if (Math.floor((t - dt) / COUGH) !== Math.floor(t / COUGH)) this.events.push('cough'); if (t > this.held) { this.lungs = 12; this.aware = this.hot ? 0.6 : 0.5; this.lost = Math.max(this.lost, 3); this.arrived = false; this.set(this.hot ? 'search' : 'alert'); } break;
      case 'rouse': this.pace(dt, 0); look = this.food ? 0 : at(); if (t > 1.9) this.set(this.food && !this.food.gone && this.aware < 0.4 ? 'eat' : this.lure > 0 ? 'lured' : 'alert'); break;
      case 'roam': {
        this.stay -= dt * (this.dormant ? 12 : 1 + 7 * this.idles); if (this.stay < 0 || this.drive.stamina < 0.3) { this.set('home'); break; }
        if (!this.goal) { this.pace(dt, 0); this.sniff = this.wait > 1.5; look = 0.7 * Math.sin(this.t * 0.7); if ((this.wait = (this.wait ?? 2) - dt) < 0) this.goal = this.spot(14, ROAM); } else if (this.walkTo(dt, ...this.goal, WALK, 3, 0.8)) { this.goal = null; this.wait = 4 + Math.random() * 7; } break;
      }
      case 'home': if (home > 25 ? this.walkTo(dt, n.x, n.z, this.rage > 0 ? TROT : WALK * 1.3, 24) && false : this.walkTo(dt, this.bed.x, this.bed.z, WALK, 1.3, 1)) { const a = wrapAngle(this.bed.a + Math.PI / 2 - this.yaw); this.yaw += clamp(a * 2, -0.9, 0.9) * dt; if (Math.abs(a) < 0.15 || t > 40) { if (this.rage > 20) { this.set('search'); this.seenAt.set(...this.spot3()); } else { this.set('sleep'); this.doze(); this.nap = 60 + Math.random() * 70; } } } break;
      case 'eat': {
        const b = this.food; if (!b || b.gone) { this.set('roam'); this.stay = Math.max(this.stay || 0, 40); this.goal = null; break; }
        // It steps closer to sniff at a cover of leaves.
        const trap = this.world.pits?.under(b.p, 3.4) || this.world.webs?.beyond(b.p, 3.2, p), r = trap ? this.walkTo(dt, trap.x, trap.z, WALK * 1.35, 0.5, 1.3) : this.walkTo(dt, b.p.x, b.p.z, WALK * 1.35, this.sp.arm, 1.3); if (r === 'stuck') { b.ignored.add(this); this.food = null; } else if (r) { const a = this.face(dt, b.p, 1); look = clamp(a, -0.9, 0.9); this.sniff = true; this.chew = (this.chew || 0) + dt; this.jaw = this.chew > 2.6 ? 0.25 + 0.25 * Math.sin(this.t * 9) : 0.06; if (this.chew > 4.2) { this.chew = 0; baits.eat(b); this.food = null; if (b.kind === 'doze') { this.set('woozy'); break; } this.events.push('ate'); } } else this.chew = 0; break;
      }
      case 'probe': { // something is clattering over there: it goes and puts an end to that
        const b = this.toy, over = () => { this.toy = null; this.arrived = true; this.set('search'); this.t = 0; }; if (!b || b.gone) { over(); break; } if (home > LEASH || Math.hypot(b.p.x - n.x, b.p.z - n.z) > LEASH) { b.ignored.add(this); this.toy = null; this.aware = Math.min(this.aware, 0.3); this.set('home'); break; }
        look = clamp(wrapAngle(Math.atan2(b.p.x - p.x, b.p.z - p.z) - this.yaw), -1.1, 1.1); const web = this.world.webs?.beyond(b.p, 3.2, p), r = web ? this.walkTo(dt, web.x, web.z, this.rage > 0 ? TROT : WALK * 1.7, 0.5, 1.4) : this.walkTo(dt, b.p.x, b.p.z, this.rage > 0 ? TROT : WALK * 1.7, this.sp.arm - 0.5, 1.4); if (r === 'stuck') { b.ignored.add(this); over(); break; } if (!r) { this.poke = 0; break; }
        this.face(dt, b.p, 1.2); this.poke += dt; this.sniff = this.poke < 2.6; this.jaw = this.poke < 2.6 ? 0.06 : 0.9 * smooth(2.6, 2.9, this.poke) * smooth(3.25, 3.1, this.poke); if (this.poke > 3.1) { this.poke = 0; baits.crush(b); this.events.push('crunch'); this.seenAt.copy(b.p); over(); this.muse = 11; } break;
      }
      case 'lured': this.lure -= dt; look = at(); if (this.walkTo(dt, this.seenAt.x, this.seenAt.z, TROT, 7, 1.4) && this.lure < 0) this.set('search'); if (home > LEASH) { this.set('home'); this.aware = 0; } break;
      case 'alert': this.pace(dt, 0); look = at(); this.face(dt, this.seenAt, 0.9); if (t > 1.5) { if (Math.max(this.aware, this.irk) > 0.3) this.set('search'); else { this.set('roam'); this.stay = Math.max(this.stay || 0, 30); this.goal = null; } } break;
      case 'search': if (!this.arrived) { look = at(); if (this.walkTo(dt, this.seenAt.x, this.seenAt.z, this.rage > 0 ? TROT : WALK * 1.7, 4, 1.5) || t > 16) { this.arrived = true; this.t = 0; } } else { this.pace(dt, 0); this.sniff = this.t < 2.5 + this.muse; look = (this.t < this.muse ? 0.3 : 0.95) * Math.sin(this.t * 0.9); if (this.t > 6 + this.muse) { this.arrived = false; this.muse = 0; if (this.laps++ < (this.rage > 0 ? 5 : this.drive.anger > 0.5 ? 2 : 0)) { this.seenAt.set(...this.spot3()); this.t = 0; } else { this.laps = 0; this.aware = Math.min(this.aware, 0.1); this.set(home > 30 || Math.random() < 0.5 ? 'home' : 'roam'); this.stay = 40; this.goal = null; } } } break;
      case 'roar': this.pace(dt, 0); this.face(dt, h, 2); look = at(); this.jaw = 0.72 * smooth(0.25, 0.5, t) * smooth(1.6, 1.3, t); if (t > 1.7) { this.set('chase'); this.arrived = false; } break;
      case 'chase': {
        look = at(); const up = h.y - this.world.data.height(h.x, h.z), wet = this.world.data.waterLevel(h.x, h.z) - this.world.data.height(h.x, h.z), theft = foe ? foe.haul?.def.fragile : player.cargo?.held && player.cargo.def.fragile; this.jaw = 0.12 + 0.05 * Math.sin(this.t * 5);
        if (foe?.down) { this.seenAt.copy(h); this.stood = 0; this.set('gloat'); break; } if (!foe && player.state === 'faint') { this.calm(); break; } if (home > LEASH * (theft ? 1.6 : 1)) { this.calm(25); break; }
        if (this.lost > (foe ? 5 : 7)) { this.aware = foe ? 0.3 : 0.5; this.irk = foe ? 0.3 : 0; this.prey = null; this.set('search'); this.arrived = false; break; }
        if (foe ? wet > 1.3 : (up > 2.7 && player.state !== 'move') || wet > 1.3 || (up > 2.7 && !this.onBack && player.grounded)) { if (far < 11) { this.set('bay'); break; } }
        if (this.onBack) { this.set('bay'); break; } if (this.drive.spent) { this.set('winded'); break; }
        const r = this.walkTo(dt, this.seenAt.x, this.seenAt.z, RUN * this.drive.pace, 2, 2.3), a = Math.abs(wrapAngle(Math.atan2(h.x - p.x, h.z - p.z) - this.yaw)); if (r === true) { if (this.lost > 1) this.lost += dt * 2; if (this.sp.blind) this.face(dt, h, 2.6); }
        this.act(player, far, a); break;
      }
      case 'charge': { // head down, then a straight rush: step aside late
        look = 0; if (t < 0.5) { this.pace(dt, 1); this.face(dt, h, 2.2); this.jaw = 0.5; } else { this.yaw += clamp(wrapAngle(Math.atan2(h.x - p.x, h.z - p.z) - this.yaw) * 2, -0.3, 0.3) * dt; this.pace(dt, CHARGE); this.jaw = 0.3; this.strike(player, pet); } if (t > this.sp.dash || (this.hitOne && t > 0.7)) { this.drive.vex(this.hitOne ? -0.05 : 0.07); this.cool = 1; this.set('rest'); } break;
      }
      case 'rest': this.pace(dt, 0); look = at(); this.jaw = 0.16 + 0.08 * Math.sin(this.t * 7); if (t > (this.hitOne ? 3 : 1.1)) this.set('chase'); else if (!this.hitOne) this.act(player, far, Math.abs(wrapAngle(Math.atan2(h.x - p.x, h.z - p.z) - this.yaw)), true); break;
      case 'cast': this.cast(dt, player, pet, h); look = this.skill?.turn === 0 ? 0 : at(); break;
      case 'winded': this.pace(dt, 0); this.jaw = 0.3 + 0.16 * Math.sin(t * 8.5); if (Math.floor((t - dt) / 1.5) !== Math.floor(t / 1.5)) this.events.push('pant'); if (t > PANT) { if (this.lost > 4) { this.aware = 0.5; this.arrived = false; this.set('search'); } else this.set('chase'); } break; // nothing left: now is the time to get away
      case 'gloat': if (this.walkTo(dt, this.seenAt.x, this.seenAt.z, WALK, 5, 1.2)) { look = at(); this.sniff = true; this.stood += dt; } if (this.stood > 3 || t > 14) this.calm(40); break; // the pet lies still: a sniff, and it has lost interest
      case 'bay': // out of reach: it waits below, then loses interest
        this.pace(dt, 0); this.face(dt, h, 1.2); look = at(); this.jaw = 0.3 + 0.2 * Math.sin(this.t * 2.5); if (this.onBack) { if (t > 0.9) { this.onBack = false; this.events.push('buck'); const a = this.yaw + (Math.random() < 0.5 ? 1 : -1) * 1.57; player.knock(Math.sin(a) * 7, Math.cos(a) * 7, 5); this.drive.vex(0.15); this.cool = 1.2; this.set('chase'); } break; }
        if (t > 20) this.calm(30); else if (t > 1.2 && far < 30 && h.y - this.world.data.height(h.x, h.z) < 2.2 && this.world.data.waterLevel(h.x, h.z) - this.world.data.height(h.x, h.z) < 1.2) this.set('chase'); else if (far > 16) this.set('chase'); else this.act(player, far, Math.abs(wrapAngle(Math.atan2(h.x - p.x, h.z - p.z) - this.yaw))); break;
    }
    if (!['charge', 'roar', 'bay', 'chase', 'rest', 'eat', 'trapped', 'tangled', 'scramble', 'choke', 'woozy', 'probe', 'cast', 'winded'].includes(this.state)) this.jaw = 0; this.look += (look - this.look) * damp(3.2, dt);
  }
  spot3() { const [x, z] = this.spot(10, 55); return [x, 0, z]; }
  rush() { this.rushes++; this.hitOne = false; this.set('charge'); }
  calm(bored = 12) { this.drive.anger *= 0.6; this.prey = null; this.irk = this.tease = 0; this.aware = 0; this.bored = bored; this.lost = 9; this.arrived = false; this.set('home'); }
  // --- abilities, see abilities.js ------------------------------------------------------------------
  /** Uses whatever ability fits the moment; off: how far its prey is off its nose. soon: it need not wait until it has recovered. */
  act(player, far, off, soon = false) {
    if (this.cool && !soon) return false; const k = this.drive.pick({ state: this.state, t: this.t, far, off, sees: this.seen, lost: this.lost, up: this.beyond(this.prey || player), rain: this.world.weather?.rain || 0 }); if (!k) return false;
    this.drive.use(k); if (k.rush !== undefined) { this.rush(); this.t = k.rush; return true; } this.back = this.state === 'bay' ? this.t : null; this.skill = k; this.did = false; this.lashed.clear(); this.events.push(k.id); this.set('cast'); return true;
  }
  cast(dt, player, pet, h) {
    const k = this.skill, t = this.t; this.step1 = dt; this.pace(dt, 0); if (k.turn && t < k.wind) this.face(dt, h, k.turn); this[k.does](player, pet, h, t - k.wind, !this.did && t >= k.wind); if (t >= k.wind) this.did = true;
    if (t > k.wind + k.rest) { this.cool = 0.6; this.skill = null; if (this.back === null) this.set('chase'); else { const b = this.back; this.set('bay'); this.t = b + t; } } // the time it waits below a tree goes on
  }
  // Each gets the seconds since the wind-up ended (negative before), and now: this is the moment.
  /** Fire over a long distance. It aims at where its prey will be, more or less: who changes direction is missed. */
  spit(player, pet, h, t, now) {
    const m = this.rings[0]; this.jaw = t < 0 ? 0.55 * smooth(-0.55, -0.1, t) : 0.75 * smooth(0.5, 0.15, t); if (t < 0) this.world.missiles?.kindle(m, 1 + t / this.skill.wind); if (!now) return;
    const q = this.prey || player.mount || player, lead = this.prey && Math.random() < this.prey.nerve ? 0.15 : lerp(0.55, 1, Math.random()); this.world.missiles?.send('fire', m, this.seen ? h : this.seenAt, Math.sin(q.yaw) * q.speed, Math.cos(q.yaw) * q.speed, lead); this.events.push('fire');
  }
  /** The tail comes round to the side where its prey stands. */
  lash(player, pet, h, t, now) {
    if (this.t < 0.03) { const a = wrapAngle(Math.atan2(h.x - this.pos.x, h.z - this.pos.z) - this.yaw); this.side = a > 0 ? 1 : -1; this.whirl = Math.PI - Math.abs(a) + 0.35; } if (t >= 0 && t < LASH) this.yaw -= (this.side * this.whirl * Math.min(this.step1, LASH - t)) / LASH; if (now) this.events.push('swish'); this.jaw = 0.25; if (t < 0 || t > LASH) return;
    const near = (q, r) => this.rings.some((a, i) => i > 5 && Math.hypot(a.x - q.x, a.z - q.z) < RINGS[i][2] * SIZE + 0.55 + r && Math.abs(q.y + 0.8 - a.y) < 1.9), push = (q) => { const a = Math.atan2(q.x - this.pos.x, q.z - this.pos.z); return [Math.sin(a) * 7, Math.cos(a) * 7, a]; };
    const mount = player.mount; if (!mount && player.state !== 'faint' && !this.lashed.has(player) && near(player.pos, 0.3)) { this.lashed.add(player); const [x, z] = push(player.pos); player.hurt(22); player.knock(x, z, 4.4); this.events.push('hit'); }
    if (pet && !pet.home && !pet.down && !pet.high && !this.lashed.has(pet) && near(pet.pos, pet.radius)) { this.lashed.add(pet); const [x, z, a] = push(pet.pos); pet.hurt(22, 14, a); if (mount) { player.hurt(10); this.events.push('hit'); } else { pet.knock(x, z, 3.6); this.events.push('maul'); } }
  }
  /** Loud enough to take one's breath away, also up in a tree. */
  bellow(player, pet, h, t, now) { this.jaw = 0.8 * smooth(-0.25, 0, t) * smooth(1.1, 0.8, t); if (now && player.state !== 'faint' && player.pos.distanceTo(this.pos) < 18) { player.stamina = Math.max(0, player.stamina - 32); player.cancelGather(); this.events.push('stun'); } }
  /** A second breath. */
  rave(player, pet, h, t, now) { this.jaw = 0.72 * smooth(-0.25, 0, t) * smooth(1.1, 0.8, t); if (now) { this.drive.stamina = Math.max(this.drive.stamina, 0.7); this.drive.frenzy = 12; } }

  /** Anything the head runs into. */
  strike(player, pet) {
    if (this.hitOne) return; const a = this.rings[0], ux = Math.sin(this.yaw), uz = Math.cos(this.yaw), near = (x, y, z, r) => Math.hypot(a.x - x, a.z - z) < r && Math.abs(y + 0.9 - a.y) < 2.6, h = player.pos;
    if (pet && !pet.rider && !pet.home && !pet.down) { const q = pet.pos, l = 0.55 * pet.model.scale.x, s = Math.sin(pet.yaw) * l, c = Math.cos(pet.yaw) * l, r = 1.3 + pet.radius; if (near(q.x + s, q.y, q.z + c, r) || near(q.x - s, q.y, q.z - c, r)) { this.hitOne = true; pet.hurt(50, 38, this.yaw); pet.knock(ux * 8, uz * 8, 5); this.events.push('maul'); return; } }
    if (!near(h.x, h.y, h.z, this.sp.hit)) return; this.hitOne = true; if (player.mount) { pet.hurt(34, 24, this.yaw); player.hurt(14); player.knock(ux * 9.5, uz * 9.5, 5.5); pet.knock(ux * 6, uz * 6, 3.5); } else { player.hurt(36); player.knock(ux * 9.5, uz * 9.5, 5.5); } this.events.push('hit');
  }

  // --- body -----------------------------------------------------------------------------------------
  pose(dt) {
    const s = this.state, lie = this.asleep || s === 'stir', b = this.model.bones, E = Beast.E, q = Beast.Q, add = (n, x, y, z = 0) => b[n].quaternion.multiply(q.setFromEuler(E.set(x, y, z, 'YXZ'))); this.root.position.copy(this.pos); this.root.position.y -= this.sunk; this.root.rotation.y = this.yaw; const stuck = s === 'trapped' || s === 'scramble', hu = this.strain, cl = this.claw * 6.283, sk = clamp01(this.sunk / SINK), net = s === 'tangled' ? 1 : 0; this.root.rotation.z = net * 0.05 * hu * Math.sin(cl);
    const g = (x, z) => this.world.data.height(x, z); this.rig.update(dt / PACE, { speed: (this.speed + net * 1.9 * hu) * PACE, turn: this.turn * PACE, grounded: true, vy: 0, swimming: false, lie, sniff: this.sniff, lookYaw: clamp(this.look, -0.9, 0.9), held: stuck ? { rim: this.sunk / SIZE, tilt: -0.27 * sk - 0.08 * hu + 0.06 * hu * Math.sin(cl * 2) - (s === 'scramble' ? 0.3 * Math.sin(Math.PI * clamp01(this.t / 1.1)) : 0), roll: hu * 0.1 * Math.sin(cl), heave: hu * 0.03 * Math.sin(cl * 2 + 1), claw: this.claw, strain: hu } : null }, g); if (this.rig.footfall) this.events.push('step');
    this.curl += ((lie ? 1 : 0) - this.curl) * damp(lie ? 0.9 : 2.2, dt); this.lids += ((s === 'stir' ? (this.t < STIR[1] * 0.8 || this.t > STIR[0] - 0.5 ? 1 : 0.3) : lie ? 1 : s === 'choke' ? 0.85 : s === 'woozy' ? 0.35 + 0.35 * smooth(0, 4, this.t) : 0) - this.lids) * damp(lie && s !== 'stir' ? 1.2 : 7, dt); this.up += ((s === 'stir' && this.t > 0.35 && this.t < STIR[0] - 0.7 ? 1 : 0) - this.up) * damp(3.4, dt); const curl = this.curl * smooth(0.3, 0.9, this.rig.w.lie), c = curl * (1 - this.up), sd = this.sideOf(), br = Math.sin((this.breath += dt * (lie ? 1.1 : 2.2)));
    const id = s === 'cast' ? this.skill.id : '', roar = s === 'roar' || id === 'bellow' || id === 'fury', go = id ? this.t - this.skill.wind : 0; // rear: the neck draws back for a firebolt and snaps forward. swing: the tail draws back to one side and comes round on the other. sag: the head hangs while it pants
    this.rear = (this.rear || 0) + ((id === 'firebolt' ? (go < 0 ? -0.5 : go < 0.3 ? 0.28 : 0) : 0) - (this.rear || 0)) * damp(go < 0 ? 4 : 16, dt); this.sag = (this.sag || 0) + ((s === 'winded' ? 1 : 0) - (this.sag || 0)) * damp(4, dt); this.swing += ((id === 'tail' ? this.side * (go < 0 ? -0.55 : go < LASH + 0.15 ? 0.45 : 0) : 0) - this.swing) * damp(go < 0 ? 6 : id ? 9 : 4, dt);
    // asleep: the tail and neck close round the nest, chin on the ground; otherwise the head follows its interest
    this.reach = (this.reach || 0) + (((s === 'probe' && this.poke > 2.3) || (s === 'eat' && this.chew > 2.3) ? 1 : 0) - (this.reach || 0)) * damp(7, dt); add('neck', c * 0.3 - this.up * 0.42 + this.reach * 0.3 - (s === 'bay' ? 0.45 : 0) + (s === 'charge' ? 0.3 : 0) - (roar ? 0.35 : 0) + this.rear + this.sag * (0.34 + 0.05 * Math.sin(this.t * 8.5)) + net * hu * 0.2 * Math.sin(cl * 2), c * 0.55 * sd + this.look * 0.25 + net * hu * 0.4 * Math.sin(cl)); add('head', c * -0.05 + this.up * 0.3 + this.reach * 0.14 + (s === 'charge' ? 0.1 : 0) - (roar ? 0.2 : 0) + this.rear * 0.4, c * 0.5 * sd + this.look * 0.2 + net * hu * 0.35 * Math.sin(cl - 0.7), net * hu * 0.25 * Math.sin(cl + 0.5)); for (const [i, n] of this.model.tail.entries()) add(n, curl * [-0.05, 0.12, 0.1, 0.05][i] + sk * [1.05, 0.05, -0.3, -0.35][i] + sk * hu * 0.16 * Math.sin(cl + i), curl * -0.42 * sd - this.swing * [0.3, 0.42, 0.45, 0.45][i] + sk * (0.1 + 0.3 * hu) * Math.sin(this.breath * 1.6 + cl * 0.5 - i * 0.6)); add('chest', c * -0.02 - br * 0.008, 0);
    this.jawK = (this.jawK || 0) + (this.jaw - (this.jawK || 0)) * damp(11, dt); b.jaw.quaternion.setFromEuler(E.set(this.jawK, 0, 0)); const f = (this.mood === 'angry' ? 0.5 : this.mood === 'wary' ? 0.2 : 0) + (roar ? 0.35 : 0) + net * 0.45; this.frill = (this.frill || 0) + (f - (this.frill || 0)) * damp(6, dt); add('earL', 0, -this.frill, 0); add('earR', 0, this.frill, 0);
    for (const n of ['lidL', 'lidR']) b[n].scale.setScalar(Math.max(0.02, lie || this.lids > 0.05 ? this.lids : Math.max(0, 1 - Math.abs(((this.breath * 0.13) % 1) - 0.5) * 70)));
    this.root.updateMatrixWorld(true); RINGS.forEach(([n, z], i) => b[n].localToWorld(this.rings[i].set(0, 0, z)));
  }
  sideOf() { return 1; } // lies with the nest on its left: see settleAt
  /** Height of its back over (x, z), or null. */
  floor(x, z) {
    if (!this.root.visible || Math.abs(x - this.pos.x) > 10 || Math.abs(z - this.pos.z) > 10) return null; let best = null; const r = this.rings;
    for (let i = 2; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], ux = b.x - a.x, uz = b.z - a.z, l = ux * ux + uz * uz, k = clamp01(((x - a.x) * ux + (z - a.z) * uz) / l), q = Math.hypot(a.x + ux * k - x, a.z + uz * k - z), w = lerp(RINGS[i][2], RINGS[i + 1][2], k) * SIZE; if (q > w) continue; const y = lerp(a.y, b.y, k) + lerp(RINGS[i][3], RINGS[i + 1][3], k) * SIZE * 0.97 * Math.sqrt(1 - 0.75 * smooth(0.45, 1, q / w)); if (best === null || y > best) best = y; }
    return best;
  }
  /** Keeps others from walking through the body. rad: their size. */
  block(p, rad = 0.28) {
    if (!this.root.visible || Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 11) return; const r = this.rings;
    for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], ux = b.x - a.x, uz = b.z - a.z, k = clamp01(((p.x - a.x) * ux + (p.z - a.z) * uz) / (ux * ux + uz * uz || 1)), cx = a.x + ux * k, cz = a.z + uz * k, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), m = lerp(RINGS[i][2], RINGS[i + 1][2], k) * SIZE + rad, y = lerp(a.y, b.y, k), hh = lerp(RINGS[i][3], RINGS[i + 1][3], k) * SIZE; if (d < m && d > 1e-3 && p.y < y + hh - 0.88 && p.y + 1.6 > y - hh) { p.x = cx + (dx / d) * m; p.z = cz + (dz / d) * m; } }
  }
  static E = new THREE.Euler(); static Q = new THREE.Quaternion(); static HAND = new THREE.Vector3();
}
