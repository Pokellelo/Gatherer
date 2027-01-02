// The garden beds at home: plant one of what you found, water it, and come back to a few more of it.
import * as THREE from 'three';
import { HOME } from '../world/layout.js';
import { patch } from '../render/shared.js';
import { ITEM, ITEMS } from '../world/items.js';
import { clamp01, hash2, lerp } from '../core/math.js';

const TIME = [0, 420, 660, 1080], CROP = [0, [3, 4], [2, 3], [2, 2]]; // seconds of play until ripe and how many it bears, by rarity
const WET = 300, THIRST = 0.55; // how long watered soil stays wet; growth in dry soil compared with wet
/** What takes root in a bed: no lotus, nothing off a tree or out of the water. */
export const SEEDS = ITEMS.filter((i) => ['Mushroom', 'Herb', 'Berry', 'Vine', 'Grain'].includes(i.kind) && !['bua', 'sarai'].includes(i.id));

/** Minutes until ripe in wet soil, and how many a plant bears. */
export const cropOf = (it) => ({ minutes: TIME[it.rare] / 60, lo: CROP[it.rare][0], hi: CROP[it.rare][1] });

export class Garden {
  /** save: what data() returned in an earlier session. */
  constructor(gather, save) {
    this.gather = gather; gather.garden = this; this.t = 0; this.group = new THREE.Group();
    this.plots = HOME.beds.map(([x, z], i) => ({ i, x: HOME.x + x, z: HOME.z + z, y: HOME.y + 0.25, id: null, g: 0, wet: 0, node: null }));
    const g = new THREE.SphereGeometry(0.52, 18, 8, 0, 6.3, 0, 1.5708), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j), k = 1 + 0.1 * Math.sin(x * 21) * Math.cos(z * 17); p.setXYZ(j, x * k, p.getY(j) * 0.17 * k, z * k); } g.computeVertexNormals();
    this.soil = new THREE.InstancedMesh(g, patch(new THREE.MeshLambertMaterial()), this.plots.length); this.soil.receiveShadow = true; this.soil.frustumCulled = false; const M = new THREE.Matrix4(); this.plots.forEach((q, i) => this.soil.setMatrixAt(i, M.makeRotationY(i * 1.7).setPosition(q.x, q.y - 0.03, q.z))); this.group.add(this.soil);
    if (Array.isArray(save)) save.forEach((s, i) => { const q = this.plots[i]; if (!q || !s || !SEEDS.some((o) => o.id === s.id)) return; this.sow(q, s.id); q.g = clamp01(+s.g || 0); q.wet = Math.max(0, +s.wet || 0); if (q.g >= 1) { this.ripen(q); q.node.left = Math.max(1, Math.min(q.node.max, +s.left || q.node.max)); } });
    this.show();
  }
  data() { return this.plots.map((q) => (q.id ? { id: q.id, g: +q.g.toFixed(4), wet: Math.round(q.wet), left: q.node.left } : null)); }
  sow(q, id) { const it = ITEM[id], k = ITEMS.indexOf(it), [a, b] = CROP[it.rare]; q.id = id; q.g = 0; q.node = this.gather.add(k, q.x, q.z, q.y, { plot: q, grow: 0, reach: 0.95, max: a + Math.floor(hash2(q.i, this.t, 5) * (b - a + 1)) }); q.node.left = 0; this.show(); }
  ripen(q) { q.g = 1; q.node.grow = 1; q.node.left = q.node.max; this.gather.dirty = true; }
  /** The last of a plant was picked. */
  picked(n) { const q = n.plot; this.gather.remove(n); q.id = null; q.node = null; q.g = 0; this.show(); }
  water() { let n = 0; for (const q of this.plots) if (q.id && q.g < 1) { if (q.wet < WET * 0.9) n++; q.wet = WET; } this.show(); return n; }
  /** Minutes until ripe if it stays as wet as it is now. */
  left(q) { const T = TIME[ITEM[q.id].rare], need = (1 - q.g) * T, w = Math.min(need, q.wet); return Math.max(1, Math.ceil((w + (need - w) / THIRST) / 60)); }
  /** The plot in front of somebody at p. */
  at(p, yaw) { let best = null, bs = 1.7; for (const q of this.plots) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 1.7 || Math.abs(q.y - p.y) > 1) continue; const s = d - 0.5 * Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - yaw); if (s < bs) { bs = s; best = q; } } return best; }
  show() { const c = new THREE.Color(), d = new THREE.Color('#5a3a22'), w = new THREE.Color('#2a180d'); this.plots.forEach((q, i) => this.soil.setColorAt(i, c.copy(d).lerp(w, q.wet > 0 ? 1 : 0))); this.soil.instanceColor.needsUpdate = true; this.gather.dirty = true; }
  /** Grows wherever the hunter is. Returns the name of something that has just ripened. */
  update(dt) {
    this.t += dt; let ripe = null, dry = false; this.step = (this.step || 0) + dt;
    for (const q of this.plots) if (q.id && q.g < 1) { q.g += (dt / TIME[ITEM[q.id].rare]) * (q.wet > 0 ? 1 : THIRST); if (q.wet > 0 && (q.wet -= dt) <= 0) dry = true; q.node.grow = Math.min(1, q.g); if (q.g >= 1) { this.ripen(q); ripe = ITEM[q.id].name; } }
    if (dry) this.show(); if (this.step > 2) { this.step = 0; this.gather.dirty = true; } return ripe;
  }
}
/** Size of a plant that is still growing. */
export const sized = (g) => lerp(0.16, 1, g ** 0.8);
