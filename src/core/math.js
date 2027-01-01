// Small math helpers + seeded gradient noise. Pure JS so it also runs inside workers.
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Smoothstep that also accepts reversed edges (a > b). */
export const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a) => {
  a = (a + Math.PI) % (Math.PI * 2);
  return a < 0 ? a + Math.PI : a - Math.PI;
};

/** Smooth curve through [x, y] points that never overshoots. */
export function spline(p) {
  const n = p.length, h = [], d = [], m = []; for (let i = 0; i < n - 1; i++) { h[i] = p[i + 1][0] - p[i][0]; d[i] = (p[i + 1][1] - p[i][1]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (x) => { x = clamp(x, p[0][0], p[n - 1][0]); let i = 0; while (i < n - 2 && x > p[i + 1][0]) i++; const t = (x - p[i][0]) / h[i], a = t * t * (3 - 2 * t); return p[i][1] * (1 - a) + p[i + 1][1] * a + h[i] * t * (1 - t) * ((1 - t) * m[i] - t * m[i + 1]); };
}

/** Deterministic PRNG. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Integer lattice hash -> [0,1). */
export function hash2(x, y, k = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export class Noise {
  constructor(seed = 1) {
    const r = rng(seed);
    const p = new Uint8Array(256).map((_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = (r() * (i + 1)) | 0;
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    this.p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    this.gx = new Float32Array(256);
    this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a);
    }
    this.dx = 0; this.dy = 0;
  }
  /** Gradient noise, roughly [-1, 1]. */
  n(x, y) {
    const p = this.p, gx = this.gx, gy = this.gy;
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const A = p[X] + Y, B = p[X + 1] + Y;
    const a = p[A], b = p[B], c = p[A + 1], d = p[B + 1];
    const va = gx[a] * fx + gy[a] * fy;
    const vb = gx[b] * (fx - 1) + gy[b] * fy;
    const vc = gx[c] * fx + gy[c] * (fy - 1);
    const vd = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    const ab = va + u * (vb - va);
    return (ab + v * (vc + u * (vd - vc) - ab)) * 1.5;
  }
  /** Same as n() but also writes analytic derivatives to this.dx / this.dy. */
  nd(x, y) {
    const p = this.p, gx = this.gx, gy = this.gy;
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const du = 30 * fx * fx * (fx * (fx - 2) + 1);
    const dv = 30 * fy * fy * (fy * (fy - 2) + 1);
    const A = p[X] + Y, B = p[X + 1] + Y;
    const a = p[A], b = p[B], c = p[A + 1], d = p[B + 1];
    const va = gx[a] * fx + gy[a] * fy;
    const vb = gx[b] * (fx - 1) + gy[b] * fy;
    const vc = gx[c] * fx + gy[c] * (fy - 1);
    const vd = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    const k = va - vb - vc + vd;
    this.dx = (gx[a] + u * (gx[b] - gx[a]) + v * (gx[c] - gx[a]) + u * v * (gx[a] - gx[b] - gx[c] + gx[d]) + du * (vb - va + v * k)) * 1.5;
    this.dy = (gy[a] + u * (gy[b] - gy[a]) + v * (gy[c] - gy[a]) + u * v * (gy[a] - gy[b] - gy[c] + gy[d]) + dv * (vc - va + u * k)) * 1.5;
    return (va + u * (vb - va) + v * (vc - va) + u * v * k) * 1.5;
  }
  fbm(x, y, oct = 4, gain = 0.5) {
    let a = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.n(x, y); t += a; a *= gain;
      const nx = x * 1.6 + y * 1.2 + 17.3;
      y = y * 1.6 - x * 1.2 + 9.1; x = nx;
    }
    return s / t;
  }
}
