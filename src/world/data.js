// Runs the generator across workers and exposes fast CPU-side terrain queries.
import * as THREE from 'three';
import { RES, CELL, HALF, LAKES } from './layout.js';
import { WorldGen, PathField } from './worldgen.js';
import * as layout from './layout.js';
import { clamp, Noise } from '../core/math.js';
import { cacheGet, cachePut } from '../core/cache.js';
import { findNests, clearNests } from './nests.js';

/** Changes whenever the generator or the layout does, so stale worlds are never loaded. */
function worldKey() {
  const src = WorldGen.toString() + PathField.toString() + Noise.toString() + JSON.stringify(layout);
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619);
  return 'world-' + (h >>> 0).toString(36);
}

export class WorldData {
  async generate(onProgress) {
    const key = worldKey(), hit = await cacheGet(key);
    if (hit) { this.H = hit.H; this.normal = hit.normal; this.biome = hit.biome; onProgress?.(1); }
    else { await this.compute(onProgress); await cachePut(key, { H: this.H, normal: this.normal, biome: this.biome }); }
    this.gen = new WorldGen(); this.nests = findNests(this, this.gen.karsts); clearNests(this, this.nests); // after caching, so the stored world stays as generated
    this.upload();
  }
  /** Is there a giant nest within r metres? */
  nearNest(x, z, r) { return this.nests.some((n) => Math.abs(n.x - x) < r && Math.hypot(n.x - x, n.z - z) < r); }

  async compute(onProgress) {
    const n = clamp((navigator.hardwareConcurrency || 4) - 2, 2, 10);
    const workers = Array.from({ length: n }, () => new Worker(new URL('./gen.worker.js', import.meta.url), { type: 'module' }));
    const strips = n * 3; // more strips than workers keeps the load balanced
    const rows = Array.from({ length: strips + 1 }, (_, i) => Math.round((i * RES) / strips));
    let done = 0;
    const run = (job, H, sink) => new Promise((resolve, reject) => {
      let next = 0, left = strips;
      const sent = new Set();
      const feed = (w) => {
        if (next >= strips) return;
        const id = next++;
        w.postMessage({ id, job, a: rows[id], b: rows[id + 1], H: sent.has(w) ? null : H });
        sent.add(w);
      };
      for (const w of workers) {
        w.onerror = (e) => reject(new Error(e.message || 'World generation worker failed'));
        w.onmessage = (e) => {
          sink(e.data.id, e.data.out);
          onProgress?.(++done / (strips * 2));
          if (--left === 0) resolve(); else feed(w);
        };
        feed(w);
      }
    });
    const total = RES * RES;
    // Shared memory needs cross-origin isolation, so strips are copied back instead.
    this.H = new Float32Array(total);
    await run('heights', null, (id, out) => this.H.set(out, rows[id] * RES));
    this.normal = new Uint8Array(total * 4);
    this.biome = new Uint8Array(total * 4);
    await run('maps', this.H, (id, out) => {
      this.normal.set(out.normal, rows[id] * RES * 4);
      this.biome.set(out.biome, rows[id] * RES * 4);
    });
    workers.forEach((w) => w.terminate());
  }

  upload() {
    this.heightTex = new THREE.DataTexture(this.H, RES, RES, THREE.RedFormat, THREE.FloatType);
    this.heightTex.internalFormat = 'R32F';
    this.heightTex.needsUpdate = true;
    const tex = (d) => {
      const t = new THREE.DataTexture(d, RES, RES, THREE.RGBAFormat);
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      return t;
    };
    this.normalTex = tex(this.normal);
    this.biomeTex = tex(this.biome);
  }

  /** Ground height using the same triangulation the GPU mesh uses. */
  height(x, z) {
    const fx = clamp((x + HALF) / CELL, 0, RES - 1.001), fz = clamp((z + HALF) / CELL, 0, RES - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * RES + i, H = this.H;
    const a = H[k], b = H[k + 1], c = H[k + RES], d = H[k + RES + 1];
    return u > v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
  }
  gradient(x, z, out, e = 1.2) {
    out.x = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    out.y = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    return out;
  }
  slope(x, z) {
    const e = 1.5;
    return Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
  }
  /** channel: 0 forest, 1 gold, 2 sand, 3 trail -> [0,1] */
  bio(x, z, channel) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, RES - 1), j = clamp(Math.round((z + HALF) / CELL), 0, RES - 1);
    return this.biome[(j * RES + i) * 4 + channel] / 255;
  }
  /** Nothing grows under a floor: marks the ground round x, z as trodden. hw, hd: half the width and depth. */
  pave(x, z, hw, hd) { const g = (v) => clamp(Math.round((v + HALF) / CELL), 0, RES - 1); for (let j = g(z - hd); j <= g(z + hd); j++) for (let i = g(x - hw); i <= g(x + hw); i++) this.biome[(j * RES + i) * 4 + 3] = 255; this.biomeTex.needsUpdate = true; }
  /** 1 if light from direction d reaches (x, y, z) past the mountains, else 0. */
  lit(x, y, z, d) { const l = Math.hypot(d.x, d.z), sx = d.x / l, sz = d.z / l, m = d.y / l; for (let t = 6, st = 5; t < 2600 && y + t * m < 430; t += st, st *= 1.1) if (this.height(x + sx * t, z + sz * t) > y + t * m) return 0; return 1; }
  waterLevel(x, z) {
    for (const L of LAKES) {
      if (L.level > 0 && ((x - L.x) / L.rx) ** 2 + ((z - L.z) / L.rz) ** 2 < 1.69) return L.level;
    }
    return 0;
  }
}
