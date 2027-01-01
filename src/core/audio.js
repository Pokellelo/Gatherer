// All sound is synthesised: wind, birds, cicadas, water, footsteps, rustles and chimes.
import { clamp01, lerp } from './math.js';
export class Sound {
  constructor() { this.ctx = null; this.vol = 0.7; this.next = 1; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.master = c.createGain(); this.master.gain.value = this.vol; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    const n = c.sampleRate * 3, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 4000; i++) d[i] = lerp(d[n - 4000 + i], d[i], i / 4000);
    // small outdoor reverb
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.5; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg).connect(this.master);
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = g; s.connect(fl).connect(gn).connect(this.master); s.start(0, Math.random() * 2); return { f: fl, g: gn }; };
    this.wind = loop('lowpass', 420, 0.3, 0); this.water = loop('bandpass', 700, 0.5, 0); this.cic = loop('bandpass', 5200, 16, 0);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'triangle'; lfo.frequency.value = 23; lg.gain.value = 0.02; this.cicL = lg; lfo.connect(lg).connect(this.cic.g.gain); lfo.start();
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
  step(surface, hard) {
    const g = 0.10 + hard * 0.09, j = 0.85 + Math.random() * 0.3;
    if (surface === 'water') { this.burst({ f: 900 * j, to: 380, d: 0.2, g: g * 1.5, q: 0.7 }); return; }
    if (surface === 'wood') { this.tone({ f: 130 * j, to: 75, d: 0.09, g: g * 1.5, wet: 0.2 }); this.burst({ f: 700 * j, d: 0.05, g: g * 0.8 }); }
    else if (surface === 'sand') this.burst({ f: 1500 * j, to: 700, a: 0.015, d: 0.13, g: g * 0.85, q: 0.5 });
    else { this.burst({ f: 210 * j, type: 'lowpass', d: 0.07, g: g * 1.9 }); this.burst({ f: (surface === 'dirt' ? 1700 : 3300) * j, a: 0.01, d: 0.09, g: g * 0.5, q: 0.6, delay: 0.012 }); }
    this.burst({ f: 5200 * j, q: 9, d: 0.035, g: g * 0.16, delay: 0.02 }); // armour
  }
  rustle() { for (let i = 0; i < 3; i++) this.burst({ f: 2400 + Math.random() * 2400, a: 0.03, d: 0.1, g: 0.07, q: 0.8, delay: i * 0.07 + Math.random() * 0.03 }); }
  pick(rare) { const s = [523.25, 659.25, 783.99, 1046.5, 1318.5]; this.burst({ f: 900, d: 0.04, g: 0.2 }); for (let i = 0; i <= rare + 1; i++) { this.tone({ f: s[i], type: 'triangle', d: 0.4, g: 0.09, delay: 0.04 + i * 0.07, wet: 0.8 }); this.tone({ f: s[i] * 2.01, d: 0.25, g: 0.025, delay: 0.04 + i * 0.07, wet: 0.8 }); } }
  eat() { for (let i = 0; i < 3; i++) this.burst({ f: 1500 - i * 250, a: 0.005, d: 0.07, g: 0.22, q: 1.2, delay: i * 0.13 }); this.tone({ f: 440, to: 587, type: 'triangle', d: 0.25, g: 0.06, delay: 0.4, wet: 0.4 }); }
  roll() { this.burst({ f: 500, to: 1500, a: 0.07, d: 0.22, g: 0.18, q: 0.7 }); this.burst({ f: 160, type: 'lowpass', d: 0.16, g: 0.5, delay: 0.24 }); this.burst({ f: 4200, q: 6, d: 0.1, g: 0.06, delay: 0.26 }); }
  land() { this.burst({ f: 130, type: 'lowpass', d: 0.2, g: 0.7 }); this.burst({ f: 3800, q: 5, d: 0.1, g: 0.08 }); }
  splash() { this.burst({ f: 1500, to: 350, a: 0.02, d: 0.6, g: 0.45, q: 0.5 }); }
  region() { [[392, 0], [587.33, 0.16], [783.99, 0.34]].forEach(([f, d]) => { this.tone({ f, type: 'triangle', a: 0.01, d: 1.4, g: 0.05, delay: d, wet: 1 }); }); }
  ui(ok) { this.tone({ f: ok ? 660 : 480, type: 'triangle', d: 0.08, g: 0.05, wet: 0.1 }); }
  bird() {
    const pan = Math.random() * 1.6 - 0.8, b = 1700 + Math.random() * 2000, k = Math.random(), g = 0.012 + Math.random() * 0.02, v = { type: 'sine', wet: 1, pan, a: 0.02 };
    if (k < 0.4) for (let i = 0; i < 3 + Math.random() * 4; i++) this.tone({ ...v, f: b * (1 + Math.random() * 0.2), to: b * 1.35, d: 0.07, g, delay: i * 0.13 });
    else if (k < 0.75) { this.tone({ ...v, f: b * 0.7, to: b * 0.95, d: 0.25, g }); this.tone({ ...v, f: b * 0.95, to: b * 0.62, d: 0.4, g, delay: 0.3 }); }
    else for (let i = 0; i < 9; i++) this.tone({ ...v, f: b * 0.5, to: b * 0.56, d: 0.05, g: g * 0.9, delay: i * 0.085 });
  }
  /** e: { high, forest, jungle, water } each 0..1 */
  ambient(dt, e) {
    if (!this.ctx) return; const t = this.ctx.currentTime, gust = 0.6 + 0.4 * Math.sin(t * 0.37) * Math.sin(t * 0.11 + 1);
    this.wind.g.gain.setTargetAtTime((0.03 + 0.10 * clamp01(e.high)) * gust, t, 0.5); this.wind.f.frequency.setTargetAtTime(260 + 380 * gust * (0.5 + e.high), t, 0.6);
    this.water.g.gain.setTargetAtTime(0.085 * e.water * (0.7 + 0.3 * Math.sin(t * 0.9)), t, 0.4);
    const c = 0.02 * e.forest + 0.035 * e.jungle; this.cic.g.gain.setTargetAtTime(c, t, 1.5); this.cicL.gain.setTargetAtTime(c * 0.8, t, 1.5);
    if ((this.next -= dt) < 0) { this.bird(); this.next = lerp(5, 1.2, clamp01(e.forest + e.jungle * 0.5)) * (0.4 + Math.random() * 1.4); }
  }
}
