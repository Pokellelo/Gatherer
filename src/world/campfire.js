// A small fire laid in the wild: a ring of stones, sticks and a handful of dry herbs. One at a time; it burns down by itself. Good for cooking, for light and for warming up, and its smoke can be seen from far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mix, tint } from './gatherables.js';
import { U } from '../render/shared.js';
import { CAMP, HOME, PLAY, TOWN } from './layout.js';
import { smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, plain = (g) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
export const BURNS = 240, WARM = 4.2, GLOW = new THREE.Color(1, 0.5, 0.17); // seconds, metres
const ring = () => mergeGeometries([...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.1 * Math.sin(i * 5), r = 0.4 + 0.02 * Math.sin(i * 3.1), s = 0.1 + 0.022 * Math.sin(i * 4.7); return tint(new THREE.IcosahedronGeometry(s, 1).scale(1.15, 0.78, 1).rotateY(i * 1.3).translate(Math.cos(a) * r, 0.045, Math.sin(a) * r), (x, y, z) => mix(['#77736a', '#8b857a', '#6a665e'][i % 3], '#3a322b', Math.max(0, 1 - (Math.hypot(x, z) - 0.28) * 7))); }), tint(new THREE.CylinderGeometry(0.34, 0.36, 0.03, 20).translate(0, 0.012, 0), (x, y, z) => mix('#1d1713', '#4a4038', 0.5 + 0.5 * Math.sin(x * 40) * Math.sin(z * 37)))].map(plain));
const sticks = () => mergeGeometries([...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.3; return tint(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 7).translate(0, 0.21, 0).rotateX(-0.82).translate(0, 0.03, 0.3).rotateY(a), (x, y) => mix('#2a1a10', '#7a5433', Math.min(1, Math.hypot(x, 0) * 3 + 0.1))); }), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = 0.09 * Math.sqrt(i / 9); return tint(new THREE.SphereGeometry(0.05, 6, 4).scale(1.5, 0.45, 0.8).rotateY(a * 2).translate(Math.cos(a) * d, 0.05 + 0.012 * (i % 3), Math.sin(a) * d), () => ['#8a8a3e', '#a3924c', '#6f7a34'][i % 3]); })].map(plain));

export class Campfire {
  constructor(world, scene, fires, mat) {
    this.world = world; this.fires = fires; this.o = null; this.group = new THREE.Group(); const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.group.add(o); return o; }; this.ring = add(ring(), mat); this.sticks = add(sticks(), mat);
    this.coals = new THREE.Mesh(mergeGeometries(Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, d = 0.19 * Math.sqrt(i / 16); return plain(tint(new THREE.IcosahedronGeometry(0.042, 0).translate(Math.cos(a) * d, 0.045, Math.sin(a) * d), () => ['#ff6a1c', '#ff9a3a', '#c8340e'][i % 3])); })), new THREE.MeshBasicMaterial({ vertexColors: true })); this.group.add(this.coals); this.group.visible = false; scene.add(this.group);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(49 * 2 * 3), 3)); g.setIndex(Array.from({ length: 48 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat()); this.guide = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); this.guide.frustumCulled = false; this.guide.visible = false; scene.add(this.guide); this.t = 0;
  }
  /** Where a fire would go, and what speaks against it. */
  plan(p, yaw, { nests, beast, pits }) {
    const x = p.x + Math.sin(yaw) * 1.25, z = p.z + Math.cos(yaw) * 1.25, d = this.world.data, w = this.world, near = (q, r) => Math.hypot(q.x - x, q.z - z) < r, y = d.height(x, z), rim = Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * 0.55, z + Math.sin(i * 0.785) * 0.55]), hs = rim.map(([a, b]) => d.height(a, b)), q = { x, y: y + 0.1, z };
    const why = Math.max(Math.abs(x), Math.abs(z)) > PLAY - 6 ? 'The map ends here' : near(TOWN, TOWN.r + 4) ? 'No open fires in the village' : near(HOME, 26) ? 'You have a hearth in your yard' : near(CAMP, 16) ? 'The camp has its own fire' : rim.some(([a, b], i) => d.waterLevel(a, b) > hs[i] - 0.12) ? 'The ground is too wet' : Math.max(...hs) - Math.min(...hs) > 0.55 || Math.abs(y - p.y) > 0.8 ? 'Too steep for a fire' : nests.list.some((n) => near(n, 7)) ? 'Too close to the nest' : pits.list.some((o) => near(o, 4)) ? 'Not beside a pit' : beast?.active && Math.hypot(beast.pos.x - x, beast.pos.z - z) < 7 ? 'Not under its feet' : rim.some(([a, b]) => w.landmarks.walkHeight(a, b) !== null) ? 'Not on planks' : (w.veg.collide(q, 0.7), w.landmarks.collide(q, 0.7), Math.hypot(q.x - x, q.z - z) > 0.02) ? 'Something is in the way' : '';
    return { x, y, z, why };
  }
  preview(o) { const m = this.guide; m.visible = !!o; if (!o) return; const q = m.geometry.attributes.position, d = this.world.data; for (let i = 0; i <= 48; i++) for (const k of [0, 1]) { const a = (i / 48) * TAU, r = k ? 0.56 : 0.47, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; q.setXYZ(i * 2 + k, x, d.height(x, z) + 0.06, z); } q.needsUpdate = true; m.material.color.set(o.why ? '#ff6a4c' : '#ffe7b0'); }
  /** Stones and sticks are laid out; strokes: how far the lighting has come. */
  lay(s) { this.put(null); this.put({ x: s.x, y: s.y, z: s.z, strokes: 0, t: 0, T: 0 }); return this.o; }
  put(o) {
    if (this.flame) { this.fires.drop(this.flame); this.flame = null; } this.o = o; this.group.visible = !!o; if (o) U.uHearth.value.set(o.x, o.z, 0.72); else U.uHearth.value.set(1e6, 1e6, 0); this.world.veg.clear('fire', o ? [{ x: o.x, z: o.z, r: 1 }] : []); if (!o) return; const d = this.world.data, n = V(d.height(o.x - 0.4, o.z) - d.height(o.x + 0.4, o.z), 0.8, d.height(o.x, o.z - 0.4) - d.height(o.x, o.z + 0.4)).normalize(); this.group.position.set(o.x, o.y, o.z); this.group.quaternion.setFromUnitVectors(V(0, 1, 0), n); this.coals.visible = o.t > 0; this.sticks.visible = true; if (o.t > 0) this.burn();
  }
  burn() { const o = this.o; this.flame = this.fires.add(V(o.x, o.y + 0.02, o.z), { flame: 1, smoke: 0.8 }, 0.62); this.coals.visible = true; }
  light(seconds) { const o = this.o; if (!o) return; o.t = o.T = seconds; this.burn(); }
  /** More wood: it burns as long again. */
  feed(seconds) { const o = this.o; if (o?.t > 0) { o.T = Math.max(o.T, seconds); o.t = o.T; } }
  get lit() { return !!this.o && this.o.t > 0; }
  near(p, r) { const o = this.o; return !!o && Math.hypot(o.x - p.x, o.z - p.z) < r && Math.abs(o.y - p.y) < 1.4; }
  /** For the places where one can cook: looks like a spot of the town or the house. */
  get O() { return { y: this.o?.y || 0 }; }
  get spots() { const o = this.o; return o && o.t > 0 ? { cook: { x: o.x, z: o.z, y0: o.y, y1: o.y + 1.5 } } : {}; }
  /** wild: how much faster it burns down in rain and wind. */
  update(dt, torch, dark = 1, wild = 1) {
    this.t += dt; const o = this.o; if (!o) return false; if (o.ash > 0) { if ((o.ash -= dt) <= 0) this.put(null); return false; } if (!(o.t > 0)) return false; o.t -= dt * wild; const k = smooth(0, 25, o.t); if (this.flame) this.flame.size = 0.3 + 0.32 * k; if (o.t <= 0) { o.t = 0; o.ash = 40; this.fires.drop(this.flame); this.flame = null; this.coals.visible = this.sticks.visible = false; return true; }
    // it lends its light to the one lantern the shaders know, unless the hunter carries one
    if (torch.k < 0.5) { const f = (0.9 + 0.08 * Math.sin(this.t * 9.1) * Math.sin(this.t * 5.3) + 0.06 * Math.sin(this.t * 19)) * (0.45 + 0.55 * k); U.uTorch.value.set(o.x, o.y + 0.55, o.z, 13); U.uTorchCol.value.copy(GLOW).multiplyScalar(5 * f * (0.3 + 0.7 * dark)); } return false;
  }
  data() { const o = this.o; return o && !(o.ash > 0) ? [Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, Math.round(o.t), Math.round(o.T)] : undefined; }
  restore(a) { if (!Array.isArray(a) || !a.every(Number.isFinite) || a.length < 4 || Math.max(Math.abs(a[0]), Math.abs(a[1])) > PLAY) return; this.put({ x: a[0], z: a[1], y: this.world.data.height(a[0], a[1]), strokes: 0, t: Math.max(0, Math.min(1200, a[2])), T: Math.max(0, Math.min(1200, a[3])) }); }
  warm(p) { if (p) { this.kept = this.o; this.put({ x: p.x + 2, y: p.y, z: p.z, strokes: 0, t: 9, T: 9 }); this.preview({ x: p.x, y: p.y, z: p.z, why: '' }); } else { this.put(this.kept); this.preview(null); } }
}
