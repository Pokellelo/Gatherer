// All sound is synthesised: wind, birds, cicadas, water, footsteps, rustles and chimes.
import { clamp01, lerp } from './math.js';
import { Steps } from './steps.js';
export class Sound {
  constructor() { this.ctx = null; this.vol = 0.7; this.next = 1; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.master = c.createGain(); this.master.gain.value = this.vol; const comp = c.createDynamicsCompressor(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.4; this.master.connect(this.lp).connect(comp).connect(c.destination);
    const n = c.sampleRate * 3, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 4000; i++) d[i] = lerp(d[n - 4000 + i], d[i], i / 4000);
    // small outdoor reverb
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.5; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg).connect(this.master);
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = g; s.connect(fl).connect(gn).connect(this.master); s.start(0, Math.random() * 2); return { f: fl, g: gn }; };
    this.wind = loop('lowpass', 420, 0.3, 0); this.water = loop('bandpass', 700, 0.5, 0); this.cic = loop('bandpass', 5200, 16, 0); this.pour = loop('highpass', 1900, 0.2, 0); this.patter = loop('bandpass', 620, 0.5, 0); this.howl = loop('bandpass', 380, 3.2, 0);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'triangle'; lfo.frequency.value = 23; lg.gain.value = 0.02; this.cicL = lg; lfo.connect(lg).connect(this.cic.g.gain); lfo.start(); this.steps = new Steps(c); this.steps.warm();
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  burst({ f = 1000, q = 0.8, type = 'bandpass', a = 0.004, d = 0.08, g = 0.2, to = null, delay = 0, rate = 1 }) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain();
    s.buffer = this.noise; s.playbackRate.value = rate; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + a + d);
    this.env(gn, t, a, g, d); s.connect(fl).connect(gn).connect(this.master); s.start(t, Math.random() * 2, a + d + 0.05);
  }
  tone({ f = 440, to = null, type = 'sine', a = 0.005, d = 0.3, g = 0.1, delay = 0, wet = 0.5, pan = 0 }) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), gn = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d); this.env(gn, t, a, g, d); o.connect(gn).connect(p).connect(this.master);
    if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.verb); } o.start(t); o.stop(t + a + d + 0.05);
  }
  /** A foot coming down. kind: see steps.js, hard: 0 walking to 1 running, below 0 sneaking. heavy: louder and deeper, for paws and landings. k: loudness by distance. */
  step(kind, hard, heavy = 0, k = 1) {
    if (!this.ctx || k < 0.03) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), soft = hard < 0; this.foot = -(this.foot || 1);
    s.buffer = this.steps.pick(kind, hard > 0.35 ? 1 : 0); s.playbackRate.value = (0.95 + 0.11 * Math.random()) * (1 + 0.015 * this.foot) * (1 - 0.04 * Math.max(0, hard)) * (1 - 0.2 * heavy); g.gain.value = (soft ? 0.16 + 0.13 * hard : 0.15 + 0.15 * hard) * (1 + 0.6 * heavy) * k; p.pan.value = 0.09 * this.foot;
    if (soft) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 3000; l.Q.value = 0.3; s.connect(l).connect(g); } else s.connect(g); g.connect(p).connect(this.master); if (kind === 'stone' || kind === 'wood') { const w = c.createGain(); w.gain.value = 0.3; p.connect(w).connect(this.verb); } s.start(t);
    if (!soft && !heavy) this.burst({ f: 5200 * (0.85 + Math.random() * 0.3), q: 9, d: 0.035, g: 0.013 + hard * 0.012, delay: 0.02 }); // what hangs from the belt
  }
  rustle() { for (let i = 0; i < 3; i++) this.burst({ f: 2400 + Math.random() * 2400, a: 0.03, d: 0.1, g: 0.07, q: 0.8, delay: i * 0.07 + Math.random() * 0.03 }); }
  pick(rare) { const s = [523.25, 659.25, 783.99, 1046.5, 1318.5]; this.burst({ f: 900, d: 0.04, g: 0.2 }); for (let i = 0; i <= rare + 1; i++) { this.tone({ f: s[i], type: 'triangle', d: 0.4, g: 0.09, delay: 0.04 + i * 0.07, wet: 0.8 }); this.tone({ f: s[i] * 2.01, d: 0.25, g: 0.025, delay: 0.04 + i * 0.07, wet: 0.8 }); } }
  /** A carrying, two-note honk. k: loudness by distance. */
  /** A hornbill: short hollow honks, higher while it is small. */
  gok(k = 1, n = 2, up = 1) { if (k < 0.02) return; const q = up * (this.plume ? 1.9 - 0.9 * this.plume : 1); for (let i = 0; i < n; i++) { const f = (390 - i * 26) * q * (0.97 + Math.random() * 0.06), delay = i * 0.19; this.tone({ f: f * 1.16, to: f * 0.86, type: 'sawtooth', a: 0.012, d: 0.14, g: 0.055 * k, delay, wet: 0.9 }); this.tone({ f: f * 2.32, to: f * 1.7, type: 'triangle', a: 0.012, d: 0.12, g: 0.07 * k, delay, wet: 0.9 }); this.burst({ f: 1050 * q, to: 800 * q, a: 0.01, d: 0.11, g: 0.09 * k, q: 3, delay }); } }
  /** One beat of large wings; the air whistles through the feathers. lot: it takes off, a flurry. */
  wing(k = 1, size = 1, lot = false) { if (k < 0.02) return; for (let i = 0; i < (lot ? 3 : 1); i++) { const delay = i * 0.17, g = k * (0.35 + 0.65 * size); this.burst({ f: 420 - 130 * size, to: 170, type: 'lowpass', a: 0.05, d: 0.15, g: 0.34 * g, delay }); this.burst({ f: 1500 - 500 * size, to: 700, a: 0.05, d: 0.13, g: 0.07 * g, q: 1.6, delay: delay + 0.02 }); } }
  /** Something taps against a shell from inside. */
  tap() { for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) this.burst({ f: 1900 + Math.random() * 300, q: 6, d: 0.035, g: 0.2, delay: i * 0.13 }); }
  /** Claws snapping and feet drumming: all a small crab has to say. */
  chitter(k = 1, n = 5, up = 1) { if (k < 0.02) return; for (let i = 0; i < n; i++) { const delay = i * 0.075 + Math.random() * 0.02, f = (1500 + 700 * (i % 2)) * up * (0.95 + Math.random() * 0.1); this.burst({ f, q: 5, d: 0.03, g: 0.3 * k, delay }); this.tone({ f: f * 0.42, to: f * 0.36, type: 'triangle', d: 0.035, g: 0.1 * k, delay, wet: 0.5 }); } }
  call(k = 1) { if (this.clicks) { this.chitter(1.5 * k, 10); return; } if (this.plume) { this.gok(1.7 * k, 4); return; } if (k < 0.02) return; for (const [f, to, delay, d] of [[330, 470, 0, 0.2], [500, 360, 0.2, 0.34]]) { this.tone({ f, to, type: 'sawtooth', a: 0.03, d, g: 0.07 * k, delay, wet: 0.9 }); this.tone({ f: f * 1.5, to: to * 1.5, type: 'triangle', a: 0.03, d, g: 0.1 * k, delay, wet: 0.9 }); } this.burst({ f: 900, to: 600, a: 0.02, d: 0.3, g: 0.12 * k, q: 1.5 }); }
  whistle() { this.tone({ f: 1250, to: 1900, a: 0.02, d: 0.16, g: 0.07, wet: 0.9 }); this.tone({ f: 1500, to: 2350, a: 0.02, d: 0.24, g: 0.08, delay: 0.2, wet: 0.9 }); }
  paw(hard, kind, k = 1) { if (kind) this.step(kind, hard, 0.7, k); this.burst({ f: 95 + Math.random() * 30, type: 'lowpass', d: 0.1, g: 0.3 + 0.35 * hard }); this.burst({ f: 1500 + Math.random() * 500, d: 0.05, g: 0.05 + 0.05 * hard, delay: 0.01 }); }
  tack() { this.burst({ f: 700, to: 1300, a: 0.03, d: 0.16, g: 0.16, q: 1.4 }); this.burst({ f: 3600, q: 7, d: 0.09, g: 0.06, delay: 0.16 }); }
  snort() { if (this.clicks) { this.chitter(0.5, 3); return; } if (this.plume) { this.gok(0.5, 1); return; } for (let i = 0; i < 2; i++) this.burst({ f: 520 - i * 120, to: 260, a: 0.02, d: 0.13, g: 0.26, q: 2.2, delay: i * 0.17 }); }
  /** A frightened squeal. k: loudness by distance. */
  yelp(k = 1) { if (this.clicks) { this.chitter(k, 7, 1.4); return; } if (this.plume) { this.gok(1.3 * k, 2, 1.5); return; } if (k < 0.03) return; for (const [f, to, delay, d, g] of [[560, 980, 0, 0.1, 0.07], [980, 430, 0.1, 0.32, 0.08]]) { this.tone({ f, to, type: 'sawtooth', a: 0.015, d, g: g * k, delay, wet: 0.7 }); this.tone({ f: f * 1.5, to: to * 1.5, type: 'triangle', a: 0.015, d, g: g * 1.2 * k, delay, wet: 0.7 }); } }
  hurt(hard) { this.burst({ f: 190, type: 'lowpass', d: 0.16, g: 0.5 + 0.3 * hard }); this.burst({ f: 900, to: 300, a: 0.01, d: 0.14, g: 0.2 }); this.tone({ f: 190, to: 110, type: 'sawtooth', a: 0.01, d: 0.16, g: 0.05, wet: 0.2 }); }
  eat() { for (let i = 0; i < 3; i++) this.burst({ f: 1500 - i * 250, a: 0.005, d: 0.07, g: 0.22, q: 1.2, delay: i * 0.13 }); this.tone({ f: 440, to: 587, type: 'triangle', d: 0.25, g: 0.06, delay: 0.4, wet: 0.4 }); }
  /** Hot soup off a spoon; last: the bowl is emptied. */
  slurp(last) { const r = 0.9 + Math.random() * 0.25; this.burst({ f: 1500 * r, to: 3600 * r, a: last ? 0.16 : 0.09, d: last ? 0.3 : 0.14, g: 0.1, q: 2.6 }); this.burst({ f: 700 * r, to: 1500 * r, a: 0.1, d: last ? 0.28 : 0.12, g: 0.06, q: 4 }); this.gulp(last ? 0.5 : 0.34); if (last) this.tone({ f: 210, to: 160, a: 0.1, d: 0.5, type: 'triangle', g: 0.05, delay: 0.85, wet: 0.2 }); }
  gulp(delay = 0) { this.tone({ f: 230, to: 120, a: 0.015, d: 0.09, g: 0.15, delay, wet: 0.1 }); this.tone({ f: 150, to: 260, a: 0.01, d: 0.06, g: 0.07, delay: delay + 0.08 }); }
  /** A bite and some chewing. hard: how much it crunches, 0 to 1. */
  munch(hard = 0) { const r = 0.9 + Math.random() * 0.2; this.burst({ f: (900 + 2300 * hard) * r, a: 0.004, d: 0.05 + 0.03 * hard, g: 0.16 + 0.1 * hard, q: 1.1 }); this.burst({ f: 420 * r, type: 'lowpass', d: 0.07, g: 0.2 }); for (let i = 1; i < 4; i++) this.burst({ f: (650 + 1300 * hard) * (0.85 + Math.random() * 0.3), a: 0.008, d: 0.05, g: (0.075 + 0.05 * hard) * (1 - i * 0.18), q: 1.2, delay: 0.16 + i * 0.2 }); }
  // --- crafting: every right key climbs the scale
  note(i) { const f = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5][i] || 1318.5; this.tone({ f, type: 'triangle', d: 0.32, g: 0.11, wet: 0.7 }); this.tone({ f: f * 2, d: 0.16, g: 0.035, wet: 0.7 }); this.tone({ f: f * 3.01, d: 0.07, g: 0.02, wet: 0.3 }); }
  plop(n) { this.tone({ f: 300 + n * 60, to: 130, d: 0.1, g: 0.2, wet: 0.2 }); this.burst({ f: 1100, d: 0.04, g: 0.12 }); }
  mash(i) { this.tone({ f: 120, to: 48, d: 0.2, g: 0.5, wet: 0.25 }); this.burst({ f: 260, type: 'lowpass', d: 0.1, g: 0.8 }); this.burst({ f: 2600, q: 5, d: 0.045, g: 0.16 }); this.burst({ f: 900, to: 320, a: 0.02, d: 0.2, g: 0.3 + i * 0.1, q: 2, delay: 0.03 }); }
  twist(i) { this.burst({ f: 900 + i * 220, to: 2600 + i * 300, a: 0.03, d: 0.12, g: 0.24, q: 2.5 }); this.burst({ f: 3200, q: 9, d: 0.05, g: 0.12, delay: 0.14 }); }
  tick(i) { this.tone({ f: 659.25, type: 'triangle', d: 0.07, g: 0.08 + i * 0.02, wet: 0.3 }); this.burst({ f: 2400, q: 8, d: 0.03, g: 0.1 }); }
  cinch(i) { this.burst({ f: 420 + i * 140, to: 1500 + i * 500, a: 0.05, d: 0.2, g: 0.34, q: 3 }); this.tone({ f: 150 + i * 40, to: 95, d: 0.16, g: 0.26, delay: 0.1, wet: 0.2 }); this.burst({ f: 2700, q: 6, d: 0.05, g: 0.16, delay: 0.13 }); }
  grind(i) { this.burst({ f: 620 + i * 90, to: 380, a: 0.06, d: 0.2, g: 0.36, q: 1.1 }); this.burst({ f: 2500, to: 1900, q: 2.5, a: 0.05, d: 0.14, g: 0.11, delay: 0.02 }); this.tone({ f: 98 + i * 8, to: 76, a: 0.03, d: 0.16, g: 0.17, wet: 0.2 }); }
  pack(i) { this.tone({ f: 135 + i * 20, to: 58, d: 0.17, g: 0.42, wet: 0.2 }); this.burst({ f: 320, type: 'lowpass', d: 0.1, g: 0.7 }); this.burst({ f: 1900, to: 700, a: 0.02, d: 0.22, g: 0.2, q: 0.7, delay: 0.02 }); }
  /** The blade going through a coconut. */
  chop() { this.burst({ f: 3300, q: 4, d: 0.035, g: 0.4 }); this.tone({ f: 420, to: 180, type: 'triangle', d: 0.09, g: 0.3, wet: 0.3 }); this.tone({ f: 130, to: 52, d: 0.2, g: 0.5, wet: 0.25 }); this.burst({ f: 1300, to: 500, a: 0.01, d: 0.26, g: 0.24, q: 0.6, delay: 0.05 }); }
  scoop(i) { for (let k = 0; k < 3; k++) this.burst({ f: 900 + i * 160 + k * 180, to: 1900 + k * 200, a: 0.035, d: 0.07, g: 0.24, q: 2.2, delay: k * 0.075 }); }
  thread(i) { this.burst({ f: 1100 + i * 300, to: 3000 + i * 500, a: 0.05, d: 0.16, g: 0.2, q: 2.4 }); this.tone({ f: 520 + i * 90, to: 470, type: 'triangle', d: 0.07, g: 0.1, delay: 0.17, wet: 0.4 }); }
  ratchet(i) { for (let k = 0; k < 5; k++) { this.burst({ f: 2100 + i * 350 + k * 90, q: 6, d: 0.025, g: 0.3, delay: k * 0.036 }); this.tone({ f: 300 + i * 70 + k * 16, to: 260, type: 'triangle', d: 0.03, g: 0.08, delay: k * 0.036, wet: 0.2 }); } }
  // --- things thrown. k: loudness by distance
  /** A smoke ball bursting, and the dust rushing out of it. */
  poof(k) { if (k < 0.03) return; this.burst({ f: 190, type: 'lowpass', d: 0.2, g: 1.1 * k }); this.burst({ f: 1100, to: 240, a: 0.02, d: 0.75, g: 0.6 * k, q: 0.5 }); this.burst({ f: 3800, to: 1300, a: 0.12, d: 1.5, g: 0.11 * k, q: 0.6, delay: 0.05 }); }
  /** Two halves of a coconut shell meeting. */
  clack(k) { if (k < 0.02) return; const j = 0.96 + Math.random() * 0.08; this.tone({ f: 690 * j, to: 610 * j, type: 'triangle', d: 0.06, g: 0.34 * k, wet: 0.8 }); this.tone({ f: 1240 * j, to: 1130 * j, d: 0.035, g: 0.16 * k, wet: 0.6 }); this.burst({ f: 1500 * j, q: 3.5, d: 0.03, g: 0.5 * k }); }
  crunch(k) { if (k < 0.03) return; for (let i = 0; i < 6; i++) this.burst({ f: 900 + Math.random() * 1700, q: 3, d: 0.05, g: 0.5 * k, delay: i * 0.03 + Math.random() * 0.03 }); this.burst({ f: 260, type: 'lowpass', d: 0.14, g: 0.9 * k }); }
  tie(q) { this.burst({ f: 1800, to: 500, d: 0.08, g: 0.4, q: 1.2 }); this.tone({ f: 170, to: 80, d: 0.14, g: 0.3, wet: 0.2 }); const s = [[], [783.99, 1046.5], [1046.5, 1318.5, 1568, 2093]][q]; s.forEach((f, i) => { this.tone({ f, type: 'triangle', d: 0.5, g: 0.09, delay: i * 0.025, wet: 1 }); }); if (!q) this.tone({ f: 330, to: 262, type: 'triangle', d: 0.25, g: 0.08 }); }
  wrong() { this.tone({ f: 155, to: 110, type: 'square', d: 0.13, g: 0.045, wet: 0.1 }); this.burst({ f: 300, d: 0.06, g: 0.25 }); }
  // --- cooking
  rice() { for (let i = 0; i < 16; i++) this.burst({ f: 3600 + Math.random() * 3800, q: 3, a: 0.003, d: 0.03, g: 0.05 + Math.random() * 0.05, delay: i * 0.018 + Math.random() * 0.012 }); this.burst({ f: 5200, to: 3800, a: 0.05, d: 0.26, g: 0.07, q: 0.7 }); }
  simmer(i) { this.burst({ f: 900 + i * 90, to: 1500, a: 0.05, d: 0.2, g: 0.1, q: 1.4 }); for (let k = 0; k < 4; k++) { const f = 190 + Math.random() * 260; this.tone({ f, to: f * 1.7, a: 0.008, d: 0.06, g: 0.07, delay: 0.03 + k * 0.06 + Math.random() * 0.03, wet: 0.15 }); } this.tone({ f: 620, to: 560, type: 'triangle', d: 0.05, g: 0.05, delay: 0.1, wet: 0.2 }); }
  cut(i) { this.burst({ f: 2600, q: 3, d: 0.03, g: 0.32 }); this.tone({ f: 300 - i * 14, to: 150, type: 'triangle', d: 0.08, g: 0.28, wet: 0.2 }); this.burst({ f: 1500, a: 0.01, d: 0.07, g: 0.12, q: 0.9, delay: 0.02 }); }
  sizzle(i = 0) { this.burst({ f: 6200, to: 4300, a: 0.02, d: 0.55 + i * 0.12, g: 0.1 + i * 0.02, q: 0.5 }); this.burst({ f: 2900, to: 1900, a: 0.01, d: 0.3, g: 0.07, q: 0.8 }); for (let k = 0; k < 7; k++) this.burst({ f: 2200 + Math.random() * 4200, q: 6, a: 0.001, d: 0.02, g: 0.09, delay: 0.05 + Math.random() * 0.5 }); }
  shell(i) { this.tone({ f: 1250 + i * 130, to: 980 + i * 120, type: 'triangle', d: 0.05, g: 0.13, wet: 0.35 }); this.burst({ f: 3300, q: 5, d: 0.03, g: 0.18 }); this.tone({ f: 1900 + i * 90, d: 0.04, g: 0.05, delay: 0.05, wet: 0.35 }); }
  fan(i) { this.burst({ f: 380, to: 760 + i * 60, type: 'lowpass', a: 0.07, d: 0.16, g: 0.5, q: 0.6 }); this.burst({ f: 240, to: 420, type: 'lowpass', a: 0.1, d: 0.34, g: 0.22 + i * 0.05, q: 0.8, delay: 0.08 }); for (let k = 0; k < 3 + i; k++) this.burst({ f: 2600 + Math.random() * 3000, q: 7, a: 0.001, d: 0.02, g: 0.09, delay: 0.12 + Math.random() * 0.3 }); }
  /** A dish is put down. q as for a knot: 0 clumsy, 1 good, 2 perfect. */
  dish(q) { this.tone({ f: 190, to: 110, d: 0.1, g: 0.25, wet: 0.2 }); this.burst({ f: 1900, q: 2, d: 0.05, g: 0.22 }); [[330, 262], [783.99, 1046.5], [1046.5, 1318.5, 1568, 2093]][q].forEach((f, i) => this.tone({ f, type: 'triangle', d: q ? 0.5 : 0.25, g: 0.085, delay: 0.03 + i * 0.03, wet: q ? 1 : 0.4 })); if (q) this.sizzle(0); }
  /** A bottle fills: the note climbs as the air in it gets less. k: how full it is, 0 to 1. */
  trickle(k) { const f = 320 + 520 * k; this.burst({ f: 1900, to: 3100, a: 0.04, d: 0.36, g: 0.1, q: 1.2 }); this.tone({ f, to: f * 1.5, a: 0.05, d: 0.34, g: 0.07, wet: 0.2 }); for (let i = 0; i < 6; i++) { const q = f * (0.9 + 0.1 * i + Math.random() * 0.2); this.tone({ f: q, to: q * 1.5, a: 0.005, d: 0.04, g: 0.06, delay: 0.02 + i * 0.05, wet: 0.15 }); } }
  /** A cork: in with a squeak, or out with a pop. */
  cork(q = 0) { this.burst({ f: 1500, to: 2400, a: 0.02, d: 0.07, g: 0.14, q: 6 }); this.tone({ f: 260, to: 130, d: 0.08, g: 0.3, delay: 0.05, wet: 0.2 }); [[330], [783.99, 1046.5], [1046.5, 1318.5, 1568]][q].forEach((f, i) => this.tone({ f, type: 'triangle', d: 0.4, g: 0.07, delay: 0.08 + i * 0.035, wet: q ? 1 : 0.3 })); }
  /** Steel on flint. hot: it has caught. */
  flint(hot) { const j = 0.94 + Math.random() * 0.12; this.burst({ f: 5200 * j, to: 3400, q: 3, a: 0.002, d: 0.09, g: 0.34 }); this.tone({ f: 2700 * j, to: 2500, a: 0.001, d: 0.07, g: 0.05, wet: 0.3 }); this.burst({ f: 7200, q: 1.4, a: 0.01, d: 0.16, g: 0.08, delay: 0.03 }); if (hot) this.catch(); }
  /** Tinder catching fire. */
  catch() { this.burst({ f: 260, to: 620, type: 'lowpass', a: 0.12, d: 0.6, g: 0.6, q: 0.7, delay: 0.1 }); for (let k = 0; k < 10; k++) this.burst({ f: 2400 + Math.random() * 3200, q: 7, a: 0.001, d: 0.02, g: 0.1, delay: 0.2 + Math.random() * 0.9 }); }
  slice() { this.burst({ f: 3600, to: 6200, a: 0.02, d: 0.07, g: 0.1, q: 2 }); this.burst({ f: 900, d: 0.04, g: 0.12, q: 1.5, delay: 0.05 }); }
  /** Glass against glass. */
  clink() { this.tone({ f: 2350, to: 2300, type: 'triangle', a: 0.002, d: 0.16, g: 0.07, wet: 0.4 }); this.tone({ f: 3520, a: 0.002, d: 0.09, g: 0.045, delay: 0.012, wet: 0.4 }); this.burst({ f: 420, type: 'lowpass', d: 0.05, g: 0.3 }); }
  uncork() { this.tone({ f: 380, to: 760, a: 0.002, d: 0.05, g: 0.26, wet: 0.3 }); this.burst({ f: 1300, a: 0.002, d: 0.035, g: 0.22 }); }
  pop(i) { this.tone({ f: 420 + i * 110, to: 760 + i * 160, d: 0.09, g: 0.14, wet: 0.4 }); this.burst({ f: 240, type: 'lowpass', d: 0.07, g: 0.35 }); }
  fanfare(g) { const s = [[392, 440], [523.25, 659.25, 783.99], [523.25, 659.25, 783.99, 1046.5, 1318.5]][g]; s.forEach((f, i) => { const last = i === s.length - 1; this.tone({ f, type: 'triangle', d: last ? 1.1 : 0.22, g: 0.11, delay: i * 0.085, wet: 0.9 }); this.tone({ f: f * 2.005, d: last ? 0.8 : 0.14, g: 0.03, delay: i * 0.085, wet: 1 }); }); if (g > 1) { this.chime(); [261.6, 392, 523.25].forEach((f) => this.tone({ f, type: 'triangle', a: 0.02, d: 1.3, g: 0.05, delay: 0.34, wet: 0.9 })); } }
  /** Coins changing hands; n: how many clinks. */
  coins(n = 3) { for (let i = 0; i < Math.min(7, n); i++) { const f = 2300 + Math.random() * 1500, d = i * 0.055 + Math.random() * 0.015; this.tone({ f, d: 0.16, g: 0.05, delay: d, wet: 0.4 }); this.tone({ f: f * 1.51, d: 0.1, g: 0.028, delay: d, wet: 0.4 }); this.burst({ f: 6200, q: 6, d: 0.03, g: 0.06, delay: d }); } }
  toss() { this.burst({ f: 500, to: 1900, a: 0.05, d: 0.14, g: 0.22, q: 0.9 }); }
  squish() { this.burst({ f: 700, to: 260, a: 0.006, d: 0.14, g: 0.34, q: 1.6 }); this.tone({ f: 190, to: 85, d: 0.1, g: 0.2, wet: 0.2 }); }
  grow() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ f, type: 'triangle', a: 0.01, d: 0.6, g: 0.07, delay: i * 0.1, wet: 1 })); }
  jump() { this.burst({ f: 520, to: 1500, a: 0.03, d: 0.15, g: 0.15, q: 0.7 }); this.burst({ f: 180, type: 'lowpass', d: 0.08, g: 0.35 }); }
  /** Cloth and leather brushing over the ground. */
  crawl(kind) { if (kind) this.step(kind, -0.85); this.burst({ f: 900, to: 1900, a: 0.09, d: 0.2, g: 0.07, q: 0.5 }); this.burst({ f: 170, type: 'lowpass', a: 0.02, d: 0.1, g: 0.14 }); }
  heave() { this.burst({ f: 420, to: 900, a: 0.05, d: 0.18, g: 0.2, q: 0.8 }); this.tone({ f: 210, to: 320, type: 'triangle', a: 0.03, d: 0.18, g: 0.06, wet: 0.3 }); }
  // --- the great beast. k: loudness by distance
  stomp(k) { if (k < 0.03) return; this.burst({ f: 62 + Math.random() * 14, type: 'lowpass', d: 0.26, g: 1.5 * k }); this.tone({ f: 52, to: 30, d: 0.24, g: 0.5 * k, wet: 0.3 }); this.burst({ f: 900, d: 0.07, g: 0.07 * k, delay: 0.03 }); }
  growl(k) { if (k < 0.03) return; for (const [f, g] of [[58, 0.2], [87, 0.12], [61, 0.16]]) this.tone({ f: f * 1.25, to: f * 0.8, type: 'sawtooth', a: 0.18, d: 0.9, g: g * k, wet: 0.7 }); this.burst({ f: 240, to: 130, a: 0.2, d: 0.9, g: 0.5 * k, q: 1.2 }); }
  roar(k) { if (k < 0.03) return; for (const [f, to, d, g] of [[150, 62, 1.5, 0.2], [226, 88, 1.3, 0.13], [101, 48, 1.7, 0.22], [455, 190, 1.0, 0.04]]) this.tone({ f, to, type: 'sawtooth', a: 0.12, d, g: g * k, wet: 1 }); this.burst({ f: 620, to: 210, a: 0.12, d: 1.5, g: 0.75 * k, q: 0.8 }); this.burst({ f: 1900, to: 700, a: 0.1, d: 0.9, g: 0.16 * k, q: 0.9 }); }
  cough(k) { if (k < 0.03) return; for (const [d, f] of [[0, 1], [0.24, 0.86]]) { this.burst({ f: 520 * f, to: 190, a: 0.012, d: 0.2, g: 0.95 * k, q: 1, delay: d }); this.tone({ f: 150 * f, to: 74, type: 'sawtooth', a: 0.012, d: 0.19, g: 0.2 * k, delay: d, wet: 0.6 }); } }
  yawn(k) { if (k < 0.03) return; for (const [f, to, delay, d, g] of [[82, 150, 0, 0.7, 0.15], [150, 58, 0.66, 1.3, 0.16]]) { this.tone({ f, to, type: 'sawtooth', a: 0.16, d, g: g * k, delay, wet: 0.8 }); this.tone({ f: f * 1.5, to: to * 1.5, type: 'triangle', a: 0.16, d, g: g * 0.7 * k, delay, wet: 0.8 }); } this.burst({ f: 420, to: 190, a: 0.5, d: 1.4, g: 0.36 * k, q: 1 }); }
  /** Fire gathering in its throat, leaving it, and going off. */
  inhale(k) { if (k < 0.03) return; this.burst({ f: 260, to: 1500, a: 0.7, d: 0.3, g: 0.6 * k, q: 0.9 }); this.tone({ f: 58, to: 120, type: 'sawtooth', a: 0.7, d: 0.3, g: 0.13 * k, wet: 0.6 }); }
  spit(k) { if (k < 0.03) return; this.burst({ f: 1500, to: 260, a: 0.015, d: 0.75, g: 0.95 * k, q: 0.6 }); this.tone({ f: 130, to: 52, type: 'sawtooth', a: 0.02, d: 0.5, g: 0.2 * k, wet: 0.7 }); }
  boom(k) { if (k < 0.03) return; this.burst({ f: 130, to: 45, type: 'lowpass', d: 0.6, g: 1.7 * k }); this.burst({ f: 900, to: 240, d: 0.45, g: 0.5 * k, q: 0.6 }); for (let i = 0; i < 6; i++) this.burst({ f: 2200 + Math.random() * 2600, q: 6, d: 0.025, g: 0.12 * k, delay: 0.08 + Math.random() * 0.5 }); }
  /** A rock breaking on the ground. */
  smash(k) { if (k < 0.03) return; this.burst({ f: 150, to: 60, type: 'lowpass', d: 0.3, g: 1.6 * k }); for (let i = 0; i < 7; i++) this.burst({ f: 700 + Math.random() * 1700, q: 2.5, d: 0.05, g: 0.4 * k, delay: i * 0.03 + Math.random() * 0.04 }); }
  /** A tail through the air. */
  swish(k) { if (k < 0.03) return; this.burst({ f: 240, to: 950, a: 0.16, d: 0.28, g: 0.8 * k, q: 0.8 }); }
  pant(k) { if (k < 0.03) return; for (const [d, f] of [[0, 1], [0.72, 0.8]]) this.burst({ f: 420 * f, to: 210 * f, a: 0.2, d: 0.42, g: 0.5 * k, q: 1.1, delay: d }); }
  /** A long breath through the nose before it lifts its head, and the short ones when it smells something. */
  sigh(k) { if (k < 0.03) return; this.burst({ f: 360, to: 150, a: 0.35, d: 1.3, g: 0.42 * k, q: 1.1 }); this.tone({ f: 74, to: 58, type: 'sawtooth', a: 0.3, d: 0.9, g: 0.09 * k, wet: 0.6 }); }
  sniff(k) { if (k < 0.03) return; for (let i = 0; i < 3; i++) this.burst({ f: 700 + i * 90, to: 1100, a: 0.06, d: 0.13, g: 0.3 * k, q: 1.5, delay: i * 0.26 }); }
  snore(k, out) { if (k < 0.03) return; this.burst({ f: out ? 210 : 320, to: out ? 120 : 420, a: out ? 0.25 : 0.5, d: out ? 1.3 : 0.8, g: 0.34 * k, q: 1.6 }); if (!out) this.tone({ f: 66, to: 74, type: 'sawtooth', a: 0.4, d: 0.7, g: 0.07 * k, wet: 0.4 }); }
  /** What a guardian sounds like: the drake has a throat, the crab only claws, joints and the bubbles at its mouth. */
  voice(id) { return id === 'crab' ? (this.claws ||= this.crab()) : this; }
  crab() {
    const clack = (k, f, delay = 0) => { this.burst({ f: f * 2.4, q: 3.5, d: 0.035, g: 0.55 * k, delay }); this.tone({ f, to: f * 0.72, type: 'triangle', d: 0.1, g: 0.2 * k, delay, wet: 0.7 }); this.burst({ f: f * 0.55, type: 'lowpass', d: 0.08, g: 0.7 * k, delay }); }, hiss = (k, d, f = 2600) => this.burst({ f, to: f * 0.55, a: d * 0.3, d, g: 0.3 * k, q: 0.8 }), on = (f) => (k, ...a) => { if (k >= 0.03) f(k, ...a); };
    return {
      stomp: on((k) => { this.burst({ f: 120 + Math.random() * 50, type: 'lowpass', d: 0.13, g: 0.95 * k }); this.burst({ f: 1500 + Math.random() * 900, q: 2.5, d: 0.035, g: 0.13 * k, delay: 0.012 }); this.burst({ f: 1900 + Math.random() * 900, q: 2.5, d: 0.03, g: 0.09 * k, delay: 0.07 + Math.random() * 0.05 }); }),
      growl: on((k) => { hiss(k * 1.1, 0.8); clack(k * 0.8, 430); clack(k * 0.7, 380, 0.15); }),
      roar: on((k) => { for (let i = 0; i < 9; i++) clack(k * (0.8 + 0.05 * i), 470 - i * 14 + (i % 2) * 60, i * 0.085 - i * i * 0.002); hiss(k * 2, 1.5, 3100); this.burst({ f: 170, to: 70, a: 0.1, d: 1.3, g: 1.1 * k, q: 0.9 }); for (let i = 0; i < 22; i++) this.burst({ f: 1250, q: 7, d: 0.022, g: 0.3 * k, delay: 0.5 + i * 0.033 }); }),
      sigh: on((k) => { hiss(k * 0.8, 1.1, 1500); for (let i = 0; i < 4; i++) this.burst({ f: 900 + Math.random() * 700, q: 4, d: 0.04, g: 0.18 * k, delay: 0.2 + i * 0.16 + Math.random() * 0.08 }); }),
      snore: on((k, out) => { if (out) for (let i = 0, d = 0; i < 4; i++, d += 0.07 + Math.random() * 0.13) { const f = 210 + Math.random() * 150; this.tone({ f, to: f * 1.8, d: 0.06, g: 0.1 * k, delay: d, wet: 0.3 }); } }),
      yawn: on((k) => hiss(k * 1.3, 1.9, 1300)),
      pant: on((k) => { hiss(k * 1.2, 0.5, 2200); this.burst({ f: 1900, to: 900, a: 0.2, d: 0.5, g: 0.3 * k, q: 0.8, delay: 0.72 }); }),
      scrape: on((k) => { for (let i = 0; i < 4; i++) { this.burst({ f: 800 + Math.random() * 500, to: 340, a: 0.05, d: 0.22, g: 0.34 * k, q: 0.9, delay: i * 0.3 }); clack(k * 0.4, 360 + Math.random() * 90, 0.12 + i * 0.3); } hiss(k, 1.1); }),
      crunch: on((k) => { clack(k, 410); clack(k * 1.1, 350, 0.07); this.crunch(k); }),
      dig: on((k) => { this.burst({ f: 420, to: 130, a: 0.12, d: 1.1, g: 1.2 * k, q: 0.5 }); this.burst({ f: 90, type: 'lowpass', a: 0.06, d: 0.8, g: 1.3 * k }); for (let i = 0; i < 12; i++) this.burst({ f: 500 + Math.random() * 1700, q: 2.5, d: 0.05, g: 0.24 * k, delay: 0.1 + Math.random() * 0.9 }); }),
    };
  }
  /** Everything sounds far away under water. */
  under(on) { if (!this.ctx || this.sub === on) return; this.sub = on; this.lp.frequency.setTargetAtTime(on ? 620 : 20000, this.ctx.currentTime, on ? 0.06 : 0.03); }
  plunge() { this.burst({ f: 700, to: 180, d: 0.5, g: 0.55, q: 0.5 }); this.burst({ f: 260, to: 90, type: 'lowpass', a: 0.05, d: 0.8, g: 0.6 }); for (let i = 0; i < 5; i++) this.tone({ f: 260 + Math.random() * 300, to: 620 + Math.random() * 300, d: 0.07, g: 0.05, delay: 0.15 + i * 0.07, wet: 0.2 }); }
  bubbles() { for (let i = 0, d = 0; i < 6; i++, d += 0.04 + Math.random() * 0.08) { const f = 190 + Math.random() * 260; this.tone({ f, to: f * 1.9, d: 0.06, g: 0.11, delay: d, wet: 0.3 }); } }
  surface(gasp) { this.burst({ f: 1200, to: 500, d: 0.3, g: 0.34, q: 0.5 }); if (gasp) this.burst({ f: 900, to: 2100, a: 0.22, d: 0.3, g: 0.24, q: 1.4, delay: 0.12 }); }
  heart() { for (const d of [0, 0.19]) this.burst({ f: 70, type: 'lowpass', d: 0.13, g: 1.1, delay: d }); }
  /** A pick timed just right; n in a row climbs the scale. */
  snap(n) { const f = [659.25, 783.99, 880, 1046.5, 1174.66, 1318.5][Math.min(5, n - 1)]; this.burst({ f: 2600, d: 0.03, g: 0.22 }); this.tone({ f, type: 'triangle', d: 0.18, g: 0.12, wet: 0.5 }); this.tone({ f: f * 1.5, type: 'triangle', d: 0.26, g: 0.09, delay: 0.045, wet: 0.7 }); }
  // --- webs, and prising things off
  /** Silk paid out between the fingers. */
  silk() { const j = 0.9 + Math.random() * 0.2; this.burst({ f: 2300 * j, to: 4600 * j, a: 0.05, d: 0.16, g: 0.11, q: 2.2 }); this.tone({ f: 880 * j, to: 905 * j, type: 'triangle', d: 0.14, g: 0.02, delay: 0.14, wet: 0.6 }); }
  /** Something heavy flies into the threads: they sing as they stretch. k: loudness by distance. */
  snare(k) { if (k < 0.03) return; for (const [f, d] of [[98, 0], [147, 0.02], [196, 0.05], [294, 0.08], [440, 0.12]]) this.tone({ f: f * 0.8, to: f * 1.5, type: 'triangle', a: 0.02, d: 0.55 + d * 3, g: 0.2 * k, delay: d, wet: 0.8 }); this.burst({ f: 900, to: 3600, a: 0.08, d: 0.3, g: 0.34 * k, q: 1.1 }); this.burst({ f: 110, type: 'lowpass', d: 0.3, g: 0.9 * k, delay: 0.05 }); }
  /** Every heave makes them creak. */
  tug(k) { if (k < 0.03) return; const j = 0.85 + Math.random() * 0.3; for (let i = 0; i < 4; i++) this.tone({ f: (170 + i * 60) * j, to: (250 + i * 90) * j, type: 'sawtooth', a: 0.03, d: 0.1, g: 0.028 * k, delay: i * 0.09, wet: 0.5 }); this.burst({ f: 1500 * j, to: 2700 * j, a: 0.12, d: 0.24, g: 0.13 * k, q: 3 }); }
  rip(k) { if (k < 0.03) return; for (let i = 0; i < 9; i++) this.tone({ f: 380 + Math.random() * 900, to: 200, type: 'triangle', d: 0.09, g: 0.1 * k, delay: i * 0.035 + Math.random() * 0.03, wet: 0.5 }); this.burst({ f: 3200, to: 700, a: 0.02, d: 0.42, g: 0.42 * k, q: 0.7 }); }
  /** A knife working under a scale, and the scale coming away. */
  pry() { const j = 0.85 + Math.random() * 0.3; this.burst({ f: 820 * j, to: 1500 * j, a: 0.07, d: 0.13, g: 0.14, q: 5 }); this.tone({ f: 210 * j, to: 330 * j, type: 'sawtooth', a: 0.05, d: 0.12, g: 0.02, wet: 0.3 }); }
  peel() { this.burst({ f: 1900, to: 500, d: 0.1, g: 0.42, q: 1.6 }); this.burst({ f: 3100, q: 5, d: 0.04, g: 0.22, delay: 0.03 }); for (const [f, d] of [[523, 0.05], [784, 0.09], [1175, 0.14]]) this.tone({ f, type: 'triangle', d: 0.4, g: 0.07, delay: d, wet: 0.8 }); }
  // --- pits
  /** The spade going in, and the soil flying off it. */
  dig() { const j = 0.9 + Math.random() * 0.25; this.burst({ f: 1500 * j, to: 420, a: 0.012, d: 0.13, g: 0.3, q: 0.9 }); this.burst({ f: 170 * j, type: 'lowpass', d: 0.11, g: 0.7 }); this.burst({ f: 3800 * j, q: 5, d: 0.05, g: 0.09 }); this.tone({ f: 1900 * j, to: 1700, d: 0.05, g: 0.012, wet: 0.3 }); }
  fling() { this.burst({ f: 900, to: 2300, a: 0.06, d: 0.16, g: 0.13, q: 0.7 }); for (let i = 0; i < 5; i++) this.burst({ f: 260 + Math.random() * 200, type: 'lowpass', d: 0.05, g: 0.22, delay: 0.42 + Math.random() * 0.25 }); }
  bamboo() { for (const [d, f] of [[0, 620], [0.07, 820]]) { const j = f * (0.92 + Math.random() * 0.16); this.tone({ f: j, to: j * 0.93, type: 'triangle', d: 0.11, g: 0.14, delay: d, wet: 0.5 }); this.tone({ f: j * 2.6, d: 0.05, g: 0.05, delay: d, wet: 0.4 }); this.burst({ f: 1900, q: 3, d: 0.03, g: 0.13, delay: d }); } }
  /** Bamboo snapping, earth going down and something very heavy after it. k: loudness by distance. */
  cavein(k) { if (k < 0.03) return; for (let i = 0; i < 9; i++) { const d = i * 0.035 + Math.random() * 0.05; this.burst({ f: 1400 + Math.random() * 1900, q: 3.5, d: 0.05, g: 0.34 * k, delay: d }); this.tone({ f: 500 + Math.random() * 420, to: 320, type: 'triangle', d: 0.07, g: 0.1 * k, delay: d, wet: 0.5 }); } this.burst({ f: 520, to: 110, a: 0.06, d: 0.9, g: 0.8 * k, q: 0.5, delay: 0.1 }); }
  thump(k) { if (k < 0.03) return; this.burst({ f: 78, to: 40, type: 'lowpass', d: 0.55, g: 2.1 * k }); this.tone({ f: 48, to: 24, d: 0.5, g: 0.7 * k, wet: 0.4 }); this.burst({ f: 1300, to: 400, a: 0.02, d: 0.6, g: 0.24 * k, q: 0.5, delay: 0.05 }); }
  /** Claws tearing at the edge, a strained growl behind them. */
  scrape(k) { if (k < 0.03) return; for (let i = 0; i < 4; i++) this.burst({ f: 700 + Math.random() * 500, to: 320, a: 0.05, d: 0.24, g: 0.3 * k, q: 0.9, delay: i * 0.32 }); for (const [f, g] of [[74, 0.18], [111, 0.1]]) this.tone({ f, to: f * 1.35, type: 'sawtooth', a: 0.25, d: 1.1, g: g * k, wet: 0.7 }); this.burst({ f: 300, to: 420, a: 0.25, d: 1, g: 0.36 * k, q: 1.3 }); }
  thud() { this.burst({ f: 120, type: 'lowpass', d: 0.16, g: 0.6 }); this.burst({ f: 1500, d: 0.07, g: 0.08, delay: 0.02 }); }
  crack() { for (let i = 0; i < 5; i++) this.burst({ f: 2600 + Math.random() * 2600, q: 4, d: 0.04, g: 0.3, delay: i * 0.03 * Math.random() }); this.burst({ f: 700, to: 220, a: 0.01, d: 0.3, g: 0.35, q: 1, delay: 0.06 }); }
  land(kind) { if (kind) this.step(kind, 1, 1); this.burst({ f: 130, type: 'lowpass', d: 0.2, g: 0.7 }); this.burst({ f: 3800, q: 5, d: 0.1, g: 0.08 }); }
  splash() { this.burst({ f: 1500, to: 350, a: 0.02, d: 0.6, g: 0.45, q: 0.5 }); }
  region() { [[392, 0], [587.33, 0.16], [783.99, 0.34]].forEach(([f, d]) => { this.tone({ f, type: 'triangle', a: 0.01, d: 1.4, g: 0.05, delay: d, wet: 1 }); }); }
  ui(ok) { this.tone({ f: ok ? 660 : 480, type: 'triangle', d: 0.08, g: 0.05, wet: 0.1 }); }
  bird() {
    const pan = Math.random() * 1.6 - 0.8, b = 1700 + Math.random() * 2000, k = Math.random(), g = 0.012 + Math.random() * 0.02, v = { type: 'sine', wet: 1, pan, a: 0.02 };
    if (k < 0.4) for (let i = 0; i < 3 + Math.random() * 4; i++) this.tone({ ...v, f: b * (1 + Math.random() * 0.2), to: b * 1.35, d: 0.07, g, delay: i * 0.13 });
    else if (k < 0.75) { this.tone({ ...v, f: b * 0.7, to: b * 0.95, d: 0.25, g }); this.tone({ ...v, f: b * 0.95, to: b * 0.62, d: 0.4, g, delay: 0.3 }); }
    else for (let i = 0; i < 9; i++) this.tone({ ...v, f: b * 0.5, to: b * 0.56, d: 0.05, g: g * 0.9, delay: i * 0.085 });
  }
  /** k: loudness by distance. Near ones crack before they roll. */
  thunder(k) { if (k > 0.55) { this.burst({ f: 2600, to: 500, a: 0.002, d: 0.24, g: 0.5 * k, q: 0.5 }); this.burst({ f: 1400, to: 300, a: 0.002, d: 0.3, g: 0.45 * k, q: 0.5, delay: 0.09 }); } for (let i = 0; i < 7; i++) this.burst({ f: 190 - i * 14 + Math.random() * 50, to: 48, type: 'lowpass', a: 0.06 + i * 0.03, d: 0.7 + Math.random() * 0.9, g: (0.95 - i * 0.1) * k, delay: i * 0.28 + Math.random() * 0.18, rate: 0.6 }); }
  /** A temple wind bell, now and then. */
  chime() { const f = [1046.5, 1174.7, 1396.9, 1568, 1760], g = 0.008 + Math.random() * 0.008, pan = Math.random() * 1.4 - 0.7; for (let i = 0, d = 0; i < 2 + Math.random() * 4; i++, d += 0.12 + Math.random() * 0.4) { const h = f[Math.floor(Math.random() * 5)]; this.tone({ f: h, d: 1.9, g, delay: d, wet: 1, pan }); this.tone({ f: h * 2.76, d: 0.7, g: g * 0.35, delay: d, wet: 1, pan }); } }
  /** Flint and wick, or a breath that puts it out. */
  lamp(on) { if (!on) { this.burst({ f: 1600, to: 400, a: 0.05, d: 0.2, g: 0.12, q: 0.6 }); return; } for (let i = 0; i < 2; i++) this.burst({ f: 3800, q: 3, d: 0.04, g: 0.16, delay: i * 0.13 }); this.burst({ f: 700, to: 1700, a: 0.05, d: 0.25, g: 0.14, q: 0.8, delay: 0.27 }); }
  /** The temple gong at sunrise and sunset. k: loudness by distance. */
  gong(k) { if (k < 0.03) return; for (const [f, g, d] of [[98, 0.24, 5], [147.3, 0.11, 4], [196.8, 0.09, 3.4], [262, 0.05, 2.6], [331, 0.035, 2], [523, 0.015, 1.2]]) this.tone({ f, a: 0.012, d, g: g * k, wet: 1 }); this.burst({ f: 320, to: 160, d: 0.3, g: 0.25 * k }); }
  rooster(k) { if (k < 0.03) return; for (const [t, f, to, d] of [[0, 520, 640, 0.16], [0.24, 640, 820, 0.2], [0.5, 900, 980, 0.4], [0.95, 860, 520, 0.7]]) { this.tone({ f, to, type: 'sawtooth', a: 0.03, d, g: 0.03 * k, delay: t, wet: 1 }); this.tone({ f: f * 2, to: to * 2, type: 'triangle', a: 0.03, d, g: 0.02 * k, delay: t, wet: 1 }); } }
  cricket() { const f = 4100 + Math.random() * 900, pan = Math.random() * 1.8 - 0.9, g = 0.004 + Math.random() * 0.007; for (let i = 0; i < 3 + Math.random() * 3; i++) this.tone({ f, a: 0.006, d: 0.028, g, delay: i * 0.055, pan, wet: 0.3 }); }
  frog() { const f = 150 + Math.random() * 130, pan = Math.random() * 1.6 - 0.8, n = 4 + Math.random() * 6, g = 0.012 + Math.random() * 0.02; for (let i = 0; i < n; i++) this.tone({ f: f * (1 + i * 0.012), to: f * 1.25, type: 'sawtooth', a: 0.008, d: 0.032, g, delay: i * 0.05, pan, wet: 0.5 }); }
  owl() { const pan = Math.random() * 1.6 - 0.8, g = 0.03 + Math.random() * 0.03; for (const [t, f, d] of [[0, 330, 0.35], [0.62, 330, 0.14], [0.84, 318, 0.6]]) this.tone({ f, to: f * 0.93, a: 0.06, d, g, delay: t, pan, wet: 1 }); }
  /** e: { town, high, forest, jungle, water, dark } each 0..1, chorus: the birds are greeting the sun */
  ambient(dt, e) {
    if (!this.ctx) return; const t = this.ctx.currentTime, gust = 0.6 + 0.4 * Math.sin(t * 0.37) * Math.sin(t * 0.11 + 1);
    this.wind.g.gain.setTargetAtTime((0.03 + 0.10 * clamp01(e.high)) * gust, t, 0.5); this.wind.f.frequency.setTargetAtTime(260 + 380 * gust * (0.5 + e.high), t, 0.6);
    const wet = clamp01(e.rain || 0), blow = clamp01(e.gale || 0), dim = e.roof ? 0.45 : 1; this.pour.g.gain.setTargetAtTime(0.085 * wet * wet * dim, t, 0.5); this.patter.g.gain.setTargetAtTime(0.13 * wet * (e.roof ? 1.3 : 1), t, 0.5); if (blow) this.wind.g.gain.setTargetAtTime((0.05 + 0.2 * blow) * gust * dim, t, 0.4); this.howl.g.gain.setTargetAtTime(0.11 * blow * blow * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.53) * Math.sin(t * 0.21 + 2))) * dim, t, 0.7); this.howl.f.frequency.setTargetAtTime(300 + 260 * gust, t, 0.9);
    this.water.g.gain.setTargetAtTime(0.085 * e.water * (0.7 + 0.3 * Math.sin(t * 0.9)), t, 0.4);
    const dark = e.dark || 0, quiet = 1 - Math.max(wet, blow * 0.7), c = (0.02 * e.forest + 0.035 * e.jungle) * lerp(1, 0.3, dark) * quiet * (1 + 0.9 * (e.heat || 0)); this.cic.g.gain.setTargetAtTime(c, t, 1.5); this.cicL.gain.setTargetAtTime(c * 0.8, t, 1.5);
    if (e.town && (this.bell = (this.bell ?? 2) - dt) < 0) { this.chime(); this.bell = 4 + Math.random() * 9; }
    if ((this.next -= dt) < 0) { if (Math.random() > dark * 1.4 && Math.random() < quiet * 1.3) this.bird(); this.next = lerp(5, 1.2, clamp01(e.forest + e.jungle * 0.5)) * (0.4 + Math.random() * 1.4) * (e.chorus ? 0.35 : 1); }
    if (dark < 0.3) return; if ((this.cri = (this.cri ?? 1) - dt) < 0) { this.cricket(); this.cri = (0.14 + Math.random() * 0.4) / dark; }
    if ((this.croak = (this.croak ?? 2) - dt) < 0) { if (e.water > 0.08) this.frog(); this.croak = (0.5 + Math.random() * 2.8) / Math.max(0.25, e.water); } if ((this.hoot = (this.hoot ?? 9) - dt) < 0) { if (e.forest > 0.2) this.owl(); this.hoot = 15 + Math.random() * 34; }
  }
}
