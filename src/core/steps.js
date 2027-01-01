// Footsteps, made grain by grain: every kind of ground is a recipe of dull thuds, brushed noise, crackles and drops, heard once under the heel and once under the ball of the foot.
// A few variants of each are worked out ahead for walking and for running, so that no two steps in a row are the same.
const RATE = 32000, TAU = Math.PI * 2, MANY = 4;

/** Something to draw sound into. t: seconds from the start, d: how long it dies away, g: how loud. */
class Take {
  constructor(len, r) { this.o = new Float32Array(Math.ceil(len * RATE)); this.r = r; }
  /** A puff of noise round f hertz that may slide to another pitch. q: how narrow. */
  hiss(t, f, q, d, g, { a = 0.002, to = f } = {}) {
    const o = this.o, n0 = Math.floor(t * RATE), n = Math.floor((a + d) * RATE), r = this.r, k = 1 / q, loud = g / Math.sqrt(Math.min(1, (Math.min(f, to) / q / (RATE / 2)) * 1.57)); let s1 = 0, s2 = 0, c = 0, h1 = 0, h2 = 0, h3 = 0;
    for (let i = 0; i < n && n0 + i < o.length; i++) {
      const x = i / RATE; if (i % 24 === 0) { c = Math.tan((Math.PI * Math.min(f * (to / f) ** (i / n), RATE * 0.46)) / RATE); h1 = 1 / (1 + c * (c + k)); h2 = c * h1; h3 = c * h2; }
      const v3 = (r() * 2 - 1) - s2, v1 = h1 * s1 + h2 * v3, v2 = s2 + h2 * s1 + h3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; if (n0 + i >= 0) o[n0 + i] += k * v1 * loud * (x < a ? x / a : Math.exp((-5 * (x - a)) / d));
    }
  }
  /** Something that rings or thuds. */
  ring(t, f, d, g, { a = 0.002, to = f } = {}) { const o = this.o, n0 = Math.floor(t * RATE), n = Math.floor((a + d) * RATE); let p = 0; for (let i = 0; i < n && n0 + i < o.length; i++) { const x = i / RATE; p += (TAU * f * (to / f) ** (i / n)) / RATE; o[n0 + i] += Math.sin(p) * g * (x < a ? x / a : Math.exp((-5 * (x - a)) / d)); } }
  /** n tiny sounds scattered over a stretch of time, thickest at its beginning. */
  scatter(n, t, span, f) { for (let i = 0; i < n; i++) f(t + span * this.r() ** 1.5, this.r, i); }
  /** A drop falling back: a short rising blip. */
  drop(t, f, g) { this.ring(t, f, 0.022 + 0.02 * this.r(), g, { a: 0.003, to: f * (1.35 + 0.5 * this.r()) }); }
}
const mix = (a, b, k) => a + (b - a) * k;

// s: the take, t: when this part of the foot comes down, w: how much weight is on it (1 heel, less for the ball), run: 0 walking, 1 running
const GROUND = {
  /** Soft green grass: the blades brush, the ground only gives a dull pat. */
  grass(s, t, w, run) { const r = s.r; s.ring(t, 98, 0.065, 0.22 * w, { to: 56 }); s.hiss(t, 330, 0.7, 0.05, 0.12 * w); s.hiss(t, 2900 + r() * 700, 0.55, 0.13 + 0.04 * run, 0.17 * w, { a: 0.028 - 0.012 * run, to: 4600 }); s.scatter(13, t, 0.15, (x) => s.hiss(x, 3200 + r() * 4300, 2, 0.008 + 0.014 * r(), 0.11 * w * (0.4 + r()), { a: 0.003 })); },
  /** Tall dry grass: a longer, brighter swish, and stalks that snap. */
  gold(s, t, w, run) { const r = s.r; s.ring(t, 100, 0.06, 0.17 * w, { to: 58 }); s.hiss(t, 4200 + r() * 900, 0.6, 0.2, 0.17 * w, { a: 0.045 - 0.02 * run, to: 6200 }); s.hiss(t + 0.03, 1900, 0.8, 0.12, 0.07 * w, { a: 0.03 }); s.scatter(20, t, 0.2, (x) => s.hiss(x, 4200 + r() * 5600, 2.6, 0.005 + 0.01 * r(), 0.14 * w * (0.3 + r()))); s.scatter(3, t, 0.08, (x) => s.hiss(x, 1700 + r() * 1300, 4, 0.012, 0.2 * w * r())); },
  /** Fallen leaves: everything crackles. */
  leaves(s, t, w) { const r = s.r; s.ring(t, 88, 0.07, 0.34 * w, { to: 50 }); s.hiss(t, 1500, 0.6, 0.1, 0.1 * w, { a: 0.012, to: 2600 }); s.scatter(26, t, 0.16, (x) => s.hiss(x, 1300 + r() * 4200, 3, 0.004 + 0.012 * r(), 0.26 * w * (0.2 + r() ** 2 * 1.3))); if (r() < 0.35) { s.hiss(t + 0.02 * r(), 1150 + r() * 500, 5, 0.02, 0.5 * w); s.ring(t + 0.01, 620 + r() * 200, 0.018, 0.14 * w); } },
  /** Bare trodden earth: a clean, short thud and a trace of grit. */
  dirt(s, t, w, run) { const r = s.r; s.ring(t, 142, 0.055, 0.5 * w, { to: 70 }); s.ring(t, 285, 0.03, 0.2 * w, { to: 170 }); s.hiss(t, 520, 0.8, 0.045, 0.34 * w, { to: 300 }); s.hiss(t + 0.004, 1150 + r() * 300, 0.8, 0.035 + 0.02 * run, 0.09 * w, { to: 800 }); s.scatter(4, t, 0.05, (x) => s.hiss(x, 2200 + r() * 1800, 3, 0.006, 0.06 * w * (0.4 + r()))); },
  /** Dry sand: no click at all, it gives way and runs off. */
  sand(s, t, w, run) { const r = s.r; s.ring(t, 74, 0.08, 0.3 * w, { a: 0.01, to: 46 }); s.hiss(t, 820 + r() * 160, 0.55, 0.14, 0.2 * w, { a: 0.03 - 0.012 * run, to: 520 }); s.hiss(t + 0.02, 3600, 0.5, 0.13 + 0.05 * run, 0.055 * w, { a: 0.03, to: 2400 }); s.scatter(18, t + 0.02, 0.15, (x) => s.hiss(x, 2600 + r() * 3600, 2, 0.006, 0.035 * w * r())); },
  /** Rock and paving: a hard tap of the sole. */
  stone(s, t, w, run) { const r = s.r; s.ring(t, 196, 0.03, 0.4 * w, { a: 0.001, to: 118 }); s.hiss(t, 2300 + r() * 500, 1.3, 0.016, 0.42 * w, { a: 0.0008 }); s.hiss(t, 950, 1.6, 0.03, 0.24 * w, { a: 0.001 }); s.hiss(t + 0.012, 4300, 0.9, 0.05 + 0.03 * run, 0.055 * w, { a: 0.01 }); s.scatter(3, t + 0.01, 0.07, (x) => s.hiss(x, 3600 + r() * 2500, 4, 0.005, 0.08 * w * r())); },
  /** Planks: they knock and ring hollow. */
  wood(s, t, w) { const r = s.r, j = 0.92 + 0.16 * r(); for (const [f, d, g] of [[118, 0.12, 0.38], [214, 0.1, 0.36], [362, 0.07, 0.27], [597, 0.045, 0.16], [930, 0.026, 0.09]]) s.ring(t, f * j, d, g * w, { a: 0.0015, to: f * j * 0.95 }); s.hiss(t, 1500, 1, 0.014, 0.24 * w, { a: 0.001 }); if (r() < 0.22) s.ring(t + 0.05, 420 * j, 0.09, 0.035 * w, { a: 0.03, to: 520 * j }); },
  /** Wet earth at the water's edge: it squelches and lets go again. */
  mud(s, t, w) { const r = s.r; s.ring(t, 84, 0.08, 0.38 * w, { to: 48 }); s.hiss(t, 620, 1.3, 0.1, 0.32 * w, { a: 0.008, to: 260 }); s.hiss(t + 0.085, 360, 3.2, 0.07, 0.24 * w, { a: 0.03, to: 1150 }); s.scatter(5, t + 0.05, 0.12, (x) => s.drop(x, 380 + r() * 620, 0.07 * w)); },
  /** A hand deep: every step slaps the surface, and drops fall back. */
  water(s, t, w, run) { const r = s.r; s.hiss(t, 1250 + r() * 300, 0.6, 0.11, 0.42 * w, { a: 0.004, to: 520 }); s.hiss(t + 0.012, 4200, 0.5, 0.17 + 0.07 * run, 0.15 * w, { a: 0.02, to: 2600 }); s.ring(t, 104, 0.05, 0.2 * w, { to: 60 }); s.scatter(9 + 4 * run, t + 0.05, 0.27, (x) => s.drop(x, 650 + r() * 1700, 0.075 * w * (0.4 + r()))); },
  /** Up to the knees: water pushed aside, with bubbles. */
  wade(s, t, w) { const r = s.r; s.hiss(t, 360, 0.9, 0.3, 0.5 * w, { a: 0.07, to: 230 }); s.hiss(t + 0.03, 950, 0.6, 0.26, 0.2 * w, { a: 0.07, to: 620 }); s.hiss(t + 0.08, 2900, 0.6, 0.2, 0.06 * w, { a: 0.07 }); s.scatter(8, t + 0.05, 0.3, (x) => s.drop(x, 230 + r() * 520, 0.11 * w * (0.4 + r()))); },
  /** A nest or a cover of branches: twigs bending and breaking. */
  twigs(s, t, w) { const r = s.r; s.ring(t, 120, 0.05, 0.2 * w, { to: 70 }); s.hiss(t, 2600, 0.6, 0.12, 0.08 * w, { a: 0.02 }); s.scatter(15, t, 0.17, (x) => { s.hiss(x, 800 + r() * 2600, 5, 0.006 + 0.012 * r(), 0.34 * w * (0.2 + r() ** 2)); if (r() < 0.3) s.ring(x, 480 + r() * 700, 0.014, 0.08 * w); }); },
  /** The back of something large: thick hide or shell, with moss on it. */
  back(s, t, w) { s.ring(t, 172, 0.06, 0.4 * w, { to: 108 }); s.ring(t, 420, 0.04, 0.2 * w, { to: 360 }); s.hiss(t, 1300, 1, 0.035, 0.24 * w); s.hiss(t, 2700, 0.6, 0.08, 0.06 * w, { a: 0.015 }); },
};
export const KINDS = Object.keys(GROUND);
// how loud each one comes out over the others
const LEVEL = { grass: 1, gold: 0.95, leaves: 0.95, dirt: 1.15, sand: 0.95, stone: 1.2, wood: 1.15, mud: 0.9, water: 1.1, wade: 0.95, twigs: 0.9, back: 1.1 }, LONG = { water: 0.52, wade: 0.56, mud: 0.4 };

/** One step as samples. run: 0 or 1, r: random numbers from 0 to 1. */
export function footstep(kind, run, r = Math.random) {
  const s = new Take((LONG[kind] || 0.34) + 0.1, r), gap = mix(0.1, 0.045, run) * (0.9 + 0.2 * r()), o = s.o; GROUND[kind](s, 0.002, mix(0.8, 1, run), run); GROUND[kind](s, 0.002 + gap, mix(0.55, 0.5, run), run);
  // level by what the ear makes of it: low notes count for less
  let lp = 0, e = 0, top = 0; const c = 1 - Math.exp((-TAU * 260) / RATE), win = 1 - Math.exp(-1 / (0.035 * RATE)); for (const x of o) { lp += (x - lp) * c; const y = x - lp * 0.72; e += (y * y - e) * win; top = Math.max(top, e); }
  const g = (0.1 * LEVEL[kind]) / Math.sqrt(top || 1), fade = RATE * 0.03; for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g * 1.15) * Math.min(1, (o.length - i) / fade); return o;
}

/** Keeps the finished steps and hands out a different one each time. */
export class Steps {
  constructor(ctx) { this.ctx = ctx; this.set = Object.fromEntries(KINDS.map((k) => [k, [[], []]])); this.last = {}; }
  add(kind, run) { const o = footstep(kind, run), b = this.ctx.createBuffer(1, o.length, RATE); b.copyToChannel(o, 0); this.set[kind][run].push(b); }
  /** Works them out one by one while the game already runs. */
  warm() { let i = 0; const all = KINDS.length * 2 * MANY, next = () => { const k = KINDS[(i >> 1) % KINDS.length], l = this.set[k][i & 1]; if (l.length <= Math.floor(i / (KINDS.length * 2))) this.add(k, i & 1); if (++i < all) setTimeout(next, 30); }; setTimeout(next, 200); }
  pick(kind, run) { const k = this.set[kind] ? kind : 'dirt', l = this.set[k][run]; if (!l.length) this.add(k, run); let i = Math.floor(Math.random() * l.length); if (i === this.last[k]) i = (i + 1) % l.length; this.last[k] = i; return l[i]; }
}
