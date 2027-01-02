// Time of day: where the sun and the moon stand, and what colour they give the world.
import * as THREE from 'three';
import { U } from '../render/shared.js';
import { clamp01, lerp, smooth } from '../core/math.js';

const RAD = Math.PI / 180;
/** Hours that pass per second of play, by hour: dawn and dusk take their time, the night is shorter than the day. */
const RATE = [[0, 0.027], [4.8, 0.027], [5.4, 0.0105], [7.2, 0.0105], [8, 0.0155], [16.6, 0.0155], [17.2, 0.0105], [18.9, 0.0105], [19.6, 0.027], [24, 0.027]];
/** Seconds of play from one morning to the next. */
export const DAYLONG = RATE.slice(1).reduce((s, [b, w], i) => { const [a, u] = RATE[i]; return s + (Math.abs(w - u) < 1e-9 ? (b - a) / u : ((b - a) * Math.log(w / u)) / (w - u)); }, 0);
export const START = 8.5; // a new game begins on a clear morning
const SWITCH = -7.5; // the sun this many degrees under the horizon: from here on shadows belong to the moon

// The look of the sky by the height of the sun in degrees. All colours are linear light.
// sun: direct light. sky, gnd: light from above and below. zen, mid: the dome. ha, hb: haze low and high. glow: round the sun. lit, dark: clouds.
const LOOK = [
  { el: -16, sun: [0, 0, 0], sky: [0.076, 0.130, 0.250], gnd: [0.040, 0.054, 0.066], zen: [0.0030, 0.0075, 0.0230], mid: [0.0125, 0.0250, 0.0560], ha: [0.0160, 0.0310, 0.0620], hb: [0.0095, 0.0200, 0.0460], glow: [0.020, 0.030, 0.050], lit: [0.050, 0.070, 0.115], dark: [0.0085, 0.0145, 0.0320], band: 0, expo: 1.85, stars: 1, mist: 1.3 },
  { el: -9, sun: [0, 0, 0], sky: [0.150, 0.195, 0.360], gnd: [0.070, 0.074, 0.092], zen: [0.0090, 0.0220, 0.0720], mid: [0.0460, 0.0620, 0.1400], ha: [0.0560, 0.0660, 0.1300], hb: [0.0300, 0.0440, 0.1020], glow: [0.010, 0.010, 0.014], lit: [0.085, 0.085, 0.145], dark: [0.0240, 0.0300, 0.0660], band: 0.32, expo: 1.72, stars: 0.72, mist: 1.3 },
  { el: -4, sun: [0, 0, 0], sky: [0.330, 0.340, 0.570], gnd: [0.150, 0.125, 0.130], zen: [0.0300, 0.0750, 0.2150], mid: [0.1750, 0.1750, 0.3150], ha: [0.2050, 0.1750, 0.2700], hb: [0.1150, 0.1300, 0.2500], glow: [0.420, 0.150, 0.050], lit: [0.520, 0.240, 0.270], dark: [0.1250, 0.1150, 0.2250], band: 0.85, expo: 1.40, stars: 0.12, mist: 1.3 },
  { el: 0, sun: [0.55, 0.15, 0.035], sky: [0.640, 0.560, 0.720], gnd: [0.330, 0.220, 0.165], zen: [0.0520, 0.1380, 0.3900], mid: [0.5000, 0.3700, 0.4000], ha: [0.6000, 0.3700, 0.3300], hb: [0.3500, 0.3100, 0.4300], glow: [1.250, 0.420, 0.090], lit: [1.600, 0.620, 0.330], dark: [0.3100, 0.2500, 0.3700], band: 1, expo: 1.22, stars: 0, mist: 1.35 },
  { el: 4, sun: [2.9, 1.08, 0.33], sky: [0.840, 0.740, 0.840], gnd: [0.480, 0.330, 0.220], zen: [0.0560, 0.1650, 0.4700], mid: [0.5900, 0.5200, 0.5400], ha: [0.6900, 0.5000, 0.4400], hb: [0.4100, 0.4100, 0.5600], glow: [1.250, 0.520, 0.140], lit: [1.750, 0.940, 0.560], dark: [0.4100, 0.3600, 0.4700], band: 0.5, expo: 1.10, stars: 0, mist: 1.3 },
  { el: 10, sun: [4.0, 2.22, 1.02], sky: [1.030, 1.050, 1.180], gnd: [0.600, 0.480, 0.280], zen: [0.0560, 0.1850, 0.5400], mid: [0.5700, 0.6600, 0.7800], ha: [0.6600, 0.6300, 0.6600], hb: [0.4300, 0.5200, 0.7500], glow: [0.980, 0.500, 0.180], lit: [1.700, 1.260, 0.900], dark: [0.5000, 0.5000, 0.6300], band: 0.12, expo: 1.03, stars: 0, mist: 1.2 },
  { el: 22, sun: [4.3, 3.18, 2.05], sky: [1.180, 1.330, 1.560], gnd: [0.660, 0.600, 0.350], zen: [0.0550, 0.1960, 0.5900], mid: [0.5200, 0.7200, 0.9400], ha: [0.5900, 0.7000, 0.8500], hb: [0.4200, 0.6000, 0.8800], glow: [0.680, 0.400, 0.165], lit: [1.600, 1.410, 1.200], dark: [0.5600, 0.6300, 0.7700], band: 0, expo: 1, stars: 0, mist: 1.05 },
  { el: 36, sun: [4.3, 3.698, 2.838], sky: [1.24, 1.44, 1.72], gnd: [0.675, 0.6345, 0.378], zen: [0.055, 0.20, 0.60], mid: [0.50, 0.73, 0.98], ha: [0.56, 0.72, 0.90], hb: [0.42, 0.63, 0.92], glow: [0.55, 0.36, 0.16], lit: [1.55, 1.45, 1.30], dark: [0.58, 0.67, 0.82], band: 0, expo: 1, stars: 0, mist: 1 },
];
const DAY = LOOK.at(-1), MOON = [0.340, 0.500, 0.860], MOONGLOW = [0.055, 0.080, 0.125];

/** Direction towards a body that rises in the east at 0 and sets in the west at PI, leaning over to one side at its height. */
const arc = (v, a, low, high) => { const t = lerp(low, high, smooth(0.66, 1.57, Math.min(Math.abs(a), Math.abs(Math.PI - a)))), s = Math.sin(a); return v.set(Math.cos(a), s * Math.cos(t), s * Math.sin(t)).normalize(); };
/** Direction towards the sun or the moon at hour h. */
export const sunAt = (h, v = new THREE.Vector3()) => arc(v, ((h - 6) / 12) * Math.PI, 0.0925, 0.60);
export const moonAt = (h, v = new THREE.Vector3()) => arc(v, ((((h + 24 - 17.5) % 24)) / 12) * Math.PI, -0.1, -0.52);
const rise = (v) => Math.asin(v.y) / RAD;

export class Clock {
  /** save: what data() returned in an earlier session. */
  constructor(save) { const h = +save?.h; this.h = Number.isFinite(h) ? ((h % 24) + 24) % 24 : START; this.day = Math.max(1, Math.floor(+save?.day || 1)); this.sun = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.events = []; this.look = {}; this.apply(); }
  data() { return { h: +this.h.toFixed(3), day: this.day }; }
  get rate() { let i = 1; while (RATE[i][0] < this.h) i++; const [a, u] = RATE[i - 1], [b, w] = RATE[i]; return lerp(u, w, (this.h - a) / (b - a)); }
  /** Let time go by. events: 'dawn', 'day', 'dusk' and 'night' as they begin. */
  update(dt) { this.pass(dt * this.rate); }
  pass(hours) { const was = this.part; this.h += hours; if (this.h >= 24) { this.h -= 24; this.day++; } if (this.part !== was) this.events.push(this.part); }
  /** Seconds of play from now until the given hour. */
  until(h) { let s = 0, t = this.h, left = (h - t + 24) % 24; while (left > 0) { const k = Math.min(0.05, left); let i = 1; while (RATE[i][0] < t) i++; const [a, u] = RATE[i - 1], [b, w] = RATE[i]; s += k / lerp(u, w, (t - a) / (b - a)); t = (t + k) % 24; left -= k; } return s; }
  /** Jump ahead to an hour; returns the seconds of play that were skipped. */
  skip(h) { const s = this.until(h); this.pass((h - this.h + 24) % 24); this.apply(); return s; }

  get part() { const h = this.h; return h < 5.2 || h >= 19 ? 'night' : h < 7 ? 'dawn' : h < 17.3 ? 'day' : 'dusk'; }
  /** 0 in daylight, 1 in the dark. */
  get dark() { return smooth(2, -9, this.el); }
  get night() { return this.part === 'night'; }
  get name() { const h = this.h; return h < 4.6 ? 'Night' : h < 6 ? 'Before dawn' : h < 9 ? 'Morning' : h < 11.5 ? 'Late morning' : h < 13.5 ? 'Noon' : h < 17 ? 'Afternoon' : h < 19 ? 'Evening' : 'Night'; }

  /** Hands the light of this hour to every material. */
  apply() {
    sunAt(this.h, this.sun); moonAt(this.h, this.moon); const el = (this.el = rise(this.sun)), mel = rise(this.moon); let i = 1; while (i < LOOK.length - 1 && LOOK[i].el < el) i++; const a = LOOK[i - 1], b = LOOK[i], k = clamp01((el - a.el) / (b.el - a.el)), q = k * k * (3 - 2 * k), L = this.look;
    for (const n in DAY) if (n !== 'el') L[n] = Array.isArray(DAY[n]) ? DAY[n].map((_, j) => lerp(a[n][j], b[n][j], q)) : lerp(a[n], b[n], q);
    const open = this.weather ? this.weather.veil(L) : 1; // how much of sun, moon and stars the clouds let through
    const byMoon = el < SWITCH, m = (byMoon ? smooth(3, 17, mel) * smooth(SWITCH, -12.5, el) : 0) * open; this.byMoon = byMoon; this.moonlight = m;
    const S = (u, v, f = 1) => U[u].value.setRGB(v[0] * f, v[1] * f, v[2] * f, THREE.LinearSRGBColorSpace);
    U.uSunDir.value.copy(byMoon ? this.moon : this.sun); if (byMoon) S('uSunCol', MOON, m); else S('uSunCol', L.sun, smooth(-1.2, 1.2, el));
    if (byMoon) S('uGlow', MOONGLOW, m); else S('uGlow', L.glow, smooth(SWITCH, -3, el));
    S('uSkyAmb', L.sky); S('uGndAmb', L.gnd); S('uZenith', L.zen); S('uMid', L.mid); S('uHazeA', L.ha); S('uHazeB', L.hb); S('uCloudLit', L.lit); S('uCloudDark', L.dark);
    U.uSunPos.value.copy(this.sun); U.uDisc.value = open; U.uMoonPos.value.copy(this.moon); U.uHeaven.value.set(L.stars, L.band, smooth(-8, 2, mel) * open, (this.h / 24) * Math.PI * 2); U.uMist.value = L.mist;
    const c = U.uSunCol.value, y = U.uSkyAmb.value; U.uLum.value.setRGB(0.45 * (y.r / DAY.sky[0]) + 0.55 * (c.r / DAY.sun[0]), 0.45 * (y.g / DAY.sky[1]) + 0.55 * (c.g / DAY.sun[1]), 0.45 * (y.b / DAY.sky[2]) + 0.55 * (c.b / DAY.sun[2]), THREE.LinearSRGBColorSpace);
    U.uLamp.value.set(smooth(3.5, -3, el), this.h > 12 ? lerp(1, 0.3, smooth(21, 24, this.h)) : this.h < 4.8 ? 0.3 : lerp(0.3, 0.9, smooth(4.8, 5.6, this.h)));
    this.expo = L.expo; return this;
  }
}
