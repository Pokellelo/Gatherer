// Ground one can walk on, walls one bumps into and spots where something can be done, for a group of buildings round one centre.
import * as THREE from 'three';
import { V, K } from './kit.js';
import { clamp, clamp01, lerp } from '../core/math.js';

const { WOOD } = K;

export class Place {
  /** O: { x, y, z } the centre; reach: metres from it within which anything here can matter. */
  constructor(data, O, reach) {
    this.data = data; this.O = O; this.reach = reach; this.group = new THREE.Group(); this.t = 0;
    this.solids = []; // circles {x, z, r, y0, y1}
    this.boxes = [];  // turned rectangles {x, z, c, s, hw, hd, y0, y1}
    this.roofs = [];  // the same, but only the camera minds them
    this.floors = []; // {x, z, c, s, hw, hd, y0, y1, edge}: rises from y0 at the rim to y1 over edge metres
    this.spots = {};  // where the hunter can do something
  }

  // --- colliders --------------------------------------------------------------------------------
  /** Rectangle u, v metres from a building's centre, in its own frame. */
  rect(b, u, v, hw, hd, y0, y1, more) { const c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: this.O.x + b.x + u * c + v * s, z: this.O.z + b.z - u * s + v * c, c, s, hw, hd, y0: this.O.y + y0, y1: this.O.y + y1, ...more }; }
  post(b, u, v, r, h) { const q = this.rect(b, u, v, 0, 0, -1, h); this.solids.push({ x: q.x, z: q.z, r, y0: q.y0, y1: q.y1 }); }
  shape(b) {
    const w = b.w / 2, d = b.d / 2, wall = (...a) => this.boxes.push(this.rect(b, ...a)), roof = (...a) => this.roofs.push(this.rect(b, ...a)), floor = (u, v, hw, hd, h, edge) => this.floors.push(this.rect(b, u, v, hw, hd, 0, h, { edge, stone: b.k === 'temple' || b.k === 'sala' }));
    if (b.k === 'house') { wall(0, 0, w - 0.1, d, -1, 4); wall((w - 0.3) * 0.45, d + 0.7, 0.6, 0.75, -1, 1.3); roof(0, 0, w + 0.5, d + 0.4, 3.7, 3.6 + w); }
    else if (b.k === 'store') { wall(0, 0, w - 0.3, d, -1, 4); wall(0, d + 0.25, 1.05, 0.6, -1, 1.2); this.post(b, -2.3, d - 0.1, 0.5, 1); this.post(b, -2.5, d - 1, 0.5, 1); this.post(b, 2.35, d + 0.1, 0.5, 1); roof(0, 0, w, d, 3.6, 5.6); this.spots.store = this.rect(b, 0, d + 1.5, 0, 0, 0, 1.5); }
    else if (b.k === 'inn') { floor(0, 0, w, d, 0.42, 0.25); floor(0, d + 0.3, 1.2, 0.3, 0.22, 0.15); wall(0, -d / 2 + 0.05, w - 0.05, d / 2 + 0.05, -1, 3.2); for (const x of [-w + 0.15, -w / 3, w / 3, w - 0.15]) this.post(b, x, d - 0.15, 0.14, 3); for (const s of [-1, 1]) this.post(b, s * 2.5, 2.3, 0.5, 0.9); this.post(b, w + 0.5, 1.5, 0.42, 0.8); roof(0, 0, w + 0.6, d + 1, 3.1, 5); this.spots.rest = this.rect(b, 0, d - 1.5, 0, 0, 0.42, 1.9); }
    else if (b.k === 'stable') { for (const x of [-w + 0.2, 0, w - 0.2]) for (const z of [-d + 0.2, d - 0.2]) this.post(b, x, z, 0.17, 3); wall(0, -d + 0.2, w - 0.2, 0.08, -1, 1.1); for (const s of [1, -1]) wall(s * (w - 0.2), 0, 0.08, d - 0.2, -1, 1.1); wall(0, -0.4, 0.08, d - 0.6, -1, 1.1); wall(w - 1.2, d + 0.5, 0.75, 0.28, -1, 0.4); this.post(b, -w + 0.8, d + 0.4, 0.36, 0.5); this.post(b, -w + 1.7, d + 0.5, 0.3, 0.5); wall(-w - 0.85, -0.6, 0.4, 0.62, -1, 0.9); roof(0, 0, w + 0.5, d + 0.7, 2.9, 4.1); }
    else if (b.k === 'sala') { floor(0, 0, w, w, 0.45, 0.5); for (const x of [1, -1]) for (const z of [1, -1]) this.post(b, x * (w - 0.6), z * (w - 0.6), 0.18, 3); for (const s of [1, -1]) wall(0, s * (w - 0.65), w - 0.75, 0.2, -1, 0.88); roof(0, 0, w + 0.4, w + 0.4, 3, 4.6); }
    else if (b.k === 'temple') { floor(0, 0, w, d, 0.66, 1.05); wall(0, -1.75, 4.05, 6.25, -1, 5); for (const x of [-3.5, -1.55, 1.55, 3.5]) this.post(b, x, 7.3, 0.34, 4); for (const s of [1, -1]) { wall(s * 1.75, 8.9, 0.24, 1.8, -1, 1.6); this.post(b, s * 5.3, 11.2, 0.1, 6); this.post(b, s * 6.7, 5, 0.1, 6); } roof(0, -0.9, 5, 9.3, 4.3, 7); roof(0, -0.9, 2.6, 8.6, 6, 9); }
    else if (b.k === 'chedi') { wall(0, 0, 4.9, 4.9, -1, 0.5); wall(0, 0, 4.1, 4.1, -1, 2); roof(0, 0, 2.6, 2.6, 2, 7); for (const x of [1, -1]) for (const z of [1, -1]) this.post(b, x * 4.3, z * 4.3, 0.1, 2); }
    else if (b.k === 'stall') { wall(0, d - 0.35, w, 0.55, -1, 1.1); for (const s of [1, -1]) this.post(b, s * w, -d, 0.08, 3); this.post(b, w + 0.35, d - 0.1, 0.32, 0.5); this.post(b, -w - 0.35, 0.1, 0.38, 0.5); this.spots['stall' + b.goods] = this.rect(b, 0, d + 1, 0, 0, 0, 1.7); }
    else if (b.k === 'gate') { const g = w - 0.9; for (const s of [1, -1]) wall(s * g, 0, 0.58, 0.58, -1, 5); }
  }
  local(p, b) { const dx = p.x - b.x, dz = p.z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }
  around(x, z, R = this.reach) { const dx = x - this.O.x, dz = z - this.O.z; return dx * dx + dz * dz < R * R; }

  collide(p, rad) {
    if (!this.around(p.x, p.z)) return;
    for (const s of this.solids) { const dx = p.x - s.x, dz = p.z - s.z, m = s.r + rad, q = dx * dx + dz * dz; if (q < m * m && q > 1e-8 && p.y < s.y1 && p.y > s.y0) { const d = Math.sqrt(q); p.x = s.x + (dx / d) * m; p.z = s.z + (dz / d) * m; } }
    for (const b of this.boxes) {
      if (p.y > b.y1 || p.y < b.y0) continue; const [u, v] = this.local(p, b), cu = clamp(u, -b.hw, b.hw), cv = clamp(v, -b.hd, b.hd), du = u - cu, dv = v - cv, q = du * du + dv * dv; if (q >= rad * rad) continue;
      let U, W; if (q > 1e-10) { const k = rad / Math.sqrt(q); U = cu + du * k; W = cv + dv * k; } else if (b.hw - Math.abs(u) < b.hd - Math.abs(v)) { U = (u < 0 ? -1 : 1) * (b.hw + rad); W = v; } else { U = u; W = (v < 0 ? -1 : 1) * (b.hd + rad); }
      p.x = b.x + U * b.c + W * b.s; p.z = b.z - U * b.s + W * b.c;
    }
  }
  /** Floor height, or null on bare ground. */
  floor(x, z) {
    if (!this.around(x, z)) return null; let best = null;
    for (const f of this.floors) { const [u, v] = this.local({ x, z }, f), e = Math.min(f.hw - Math.abs(u), f.hd - Math.abs(v)); if (e < 0) continue; const h = lerp(f.y0, f.y1, f.edge ? clamp01(e / f.edge) : 1); if (best === null || h > best) { best = h; this.stone = f.stone; } }
    return best;
  }
  /** Would this point be inside a wall or a roof? Used by the camera. */
  blocks(x, y, z) {
    if (!this.around(x, z)) return false; const p = { x, z };
    for (const l of [this.boxes, this.roofs]) for (const b of l) { if (y < b.y0 || y > b.y1 + 0.15) continue; const [u, v] = this.local(p, b); if (Math.abs(u) < b.hw + 0.14 && Math.abs(v) < b.hd + 0.14) return true; }
    return false;
  }
  solid(x, z, r, h) { this.solids.push({ x: this.O.x + x, z: this.O.z + z, r, y0: this.O.y - 2, y1: this.O.y + h }); }
  /** Bamboo fence through points given in metres from the centre; it follows the ground. */
  fence(k, pts) { for (let i = 0; i < pts.length - 1; i++) { const a = V(pts[i][0], 0, pts[i][1]), b = V(pts[i + 1][0], 0, pts[i + 1][1]), n = Math.round(a.distanceTo(b) / 1.5), g = (p) => p.clone().setY(this.data.height(this.O.x + p.x, this.O.z + p.z) - this.O.y); for (let j = 0; j <= n; j++) { const p = g(a.clone().lerp(b, j / n)); k.pole(p.clone().add(V(0, -0.3, 0)), p.clone().add(V(0, 1.05, 0)), 0.045, 0.04, 0xb59a5c, WOOD, 6); if (j < n) { const q = g(a.clone().lerp(b, (j + 1) / n)); for (const h of [0.38, 0.85]) k.pole(p.clone().add(V(0, h, 0.03)), q.clone().add(V(0, h, 0.03)), 0.032, 0.032, 0xc2a766, WOOD, 5); } } const l = a.distanceTo(b); this.boxes.push(this.rect({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, rot: -Math.atan2(b.z - a.z, b.x - a.x) }, 0, 0, l / 2, 0.06, -2, 1.1)); } }
}
