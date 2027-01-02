// The weather. Most days are like any other; now and then one brings rain, a gale, haze, great heat or a thunderstorm for a few hours. The same save always has the same weather, so it can be foretold.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { clamp01, hash2, lerp, rng, smooth } from '../core/math.js';

const CHANCE = 0.3, RAMP = 0.7; // how many days bring something; hours it takes to come and to go
/** cloud: -1 clear .. 1 closed. rain, wind, haze, heat: 0..1. odds: how often, compared with the others. from: earliest and latest hour it begins. lasts: hours. */
export const SORTS = {
  soft: { name: 'Soft rain', odds: 3, from: [7, 15], lasts: [3, 5], cloud: 0.62, rain: 0.34, wind: 0, haze: 0.1, heat: 0, begins: 'A soft rain sets in. Steps and smells carry less far.', tip: 'Steps and scents carry less far, and rock gets a little slippery.' },
  rain: { name: 'Rain', odds: 2.2, from: [8, 15], lasts: [3, 5], cloud: 0.92, rain: 0.75, wind: 0.15, haze: 0.2, heat: 0, begins: 'It starts to rain. Creatures hear and smell you less, but wet rock is hard to hold on to.', tip: 'Creatures go back to their nests and hardly hear or smell you. Wet rock tires you out, and no steel lights a fire.' },
  storm: { name: 'Thunderstorm', odds: 1.5, from: [12.5, 16], lasts: [2.5, 3.5], cloud: 1, rain: 1, wind: 0.6, haze: 0.25, heat: 0, begins: 'A thunderstorm breaks. Thunder drowns your steps, but it wakes sleepers too.', tip: 'Thunder drowns every step but may wake a sleeping giant. Frightened pets stay calm beside you.' },
  gale: { name: 'Strong gale', odds: 1.7, from: [7.5, 14], lasts: [4, 6], cloud: 0.35, rain: 0, wind: 1, haze: 0, heat: 0, begins: 'The wind rises to a gale. Your scent flies far downwind, and walking against it is hard work.', tip: 'Scents fly far with the wind and steps are lost in it. Walking against it is slow, and birds stay on the ground.' },
  haze: { name: 'Haze', odds: 1.7, from: [5.5, 8], lasts: [5, 7], cloud: 0.1, rain: 0, wind: -0.3, haze: 1, heat: 0, begins: 'Haze lies over the land. You see less, and so does everything else.', tip: 'Nobody sees far, neither you nor the creatures. Their ears are as good as ever.' },
  sunny: { name: 'Blazing sun', odds: 2, from: [9.5, 11.5], lasts: [4.5, 6], cloud: -0.8, rain: 0, wind: -0.2, haze: 0.06, heat: 1, begins: 'The sun is blazing. You tire and get hungry sooner, and creatures doze in the heat.', tip: 'You tire and get hungry sooner. Creatures doze longer, but sweat is easy to smell.' },
};
const KEYS = Object.keys(SORTS), TOTAL = KEYS.reduce((s, k) => s + SORTS[k].odds, 0), DROPS = 3200, BOX = 24, TALL = 15, SPLASH = 620, ROOFS = 6;
/** How much of it gets through to the hunter, by clothes: wet, wind, heat. */
export const SHIELD = { trail: [0.8, 0.8, 0.8], moss: [0.15, 0.7, 1.2], diver: [0.3, 1.1, 0.4], wind: [0.95, 0.15, 0.65] };
const clock12 = (h) => `${Math.floor(h)}:${h % 1 >= 0.5 ? '30' : '00'}`;

export class Weather {
  constructor(world, scene, save) {
    this.world = world; this.seed = Number.isFinite(save?.seed) ? save.seed : Math.floor(Math.random() * 1e6); this.told = !!save?.told; this.met = !!save?.met; this.wet = clamp01(+save?.wet || 0); this.cloud = this.rain = this.wind = this.haze = this.heat = 0; this.kind = null; this.forced = null; this.flash = 0; this.next = 6; this.events = []; this.claps = []; this.bolt = null;
    this.drops = this.streaks(); this.splash = this.rings(); this.bolts = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.bolts.frustumCulled = false; this.bolts.visible = false; scene.add(this.drops, this.splash, this.bolts);
  }
  data() { return { seed: this.seed, told: this.told, met: this.met, wet: Math.round(this.wet * 100) / 100 }; }
  /** What a day brings: { kind, from, to } or null. The first day is always fair. */
  plan(day) {
    if (this.forced) return this.forced; if (day < 2) return null; const R = (i) => hash2(day * 3 + i, (this.seed % 9973) + i * 17, 90 + i); if (R(0) > CHANCE) return null; let q = R(1) * TOTAL, kind = KEYS[0]; for (const k of KEYS) { if ((q -= SORTS[k].odds) < 0) { kind = k; break; } } const s = SORTS[kind], from = Math.round(lerp(...s.from, R(2)) * 2) / 2; return { kind, from, to: Math.min(20.5, from + Math.round(lerp(...s.lasts, R(3)) * 2) / 2) };
  }
  /** In words, for somebody who asks. After dark the next day is what matters. */
  forecast(clock) {
    const late = clock.h >= 19, day = clock.day + (late ? 1 : 0), p = this.plan(day), when = late ? 'tomorrow' : 'today'; if (!p || (!late && clock.h > p.to)) return { kind: null, text: `${late ? 'Tomorrow will be' : 'The rest of the day is'} like any other: a little wind, a few clouds. Nothing to fear from the sky.` };
    const s = SORTS[p.kind], on = !late && clock.h >= p.from; return { kind: p.kind, text: `${s.name}, ${on ? `and it lasts until about ${clock12(p.to)}` : `${when} from about ${clock12(p.from)} to ${clock12(p.to)}`}. ${s.tip}` };
  }
  get name() { return this.kind ? SORTS[this.kind].name : ''; }
  /** 0..1, how far sounds carry, smells last and eyes reach compared with a fair day. */
  get hush() { return 1 - 0.42 * clamp01(this.rain) - 0.3 * clamp01(this.wind); }
  get smell() { return (1 - 0.65 * clamp01(this.rain)) * (1 + 0.3 * this.heat); }
  get clear() { return 1 - 0.5 * this.haze - 0.22 * clamp01(this.rain - 0.2); }
  /** Changes what the hunter can do. kit: as from effect(). fit: clothes. against: 1 straight into the wind, -1 with it. */
  wear(kit, fit, { against = 0, dry = false, swims = false } = {}) {
    if (!this.kind || dry) return kit; const [a, b, c] = SHIELD[fit] || SHIELD.trail, w = this.rain * a * (swims ? 0 : 1), g = Math.max(0, this.wind) * b * (swims ? 0.3 : 1), h = this.heat * c * (swims ? 0 : 1);
    kit.climb *= (1 + 0.6 * w) * (1 + 0.35 * g); kit.regen *= (1 - 0.35 * w) * (1 - 0.25 * h); kit.run *= (1 - 0.06 * w) * (1 - g * (against > 0 ? 0.16 : 0.05) * against); kit.tire *= (1 + 0.3 * h) * (1 + 0.25 * g * Math.max(0, against)); kit.hunger *= 1 + 0.35 * h; return kit;
  }
  /** Sets everything for this minute of the day. */
  set(clock) {
    const p = this.plan(clock.day), e = p ? smooth(p.from, p.from + RAMP, clock.h) * smooth(p.to, p.to - RAMP, clock.h) : 0, s = p && SORTS[p.kind]; for (const k of ['cloud', 'rain', 'wind', 'haze', 'heat']) this[k] = s ? s[k] * e : 0; if (s?.rain) this.rain = s.rain * smooth(0.35, 1, e); const was = this.kind; this.kind = e > 0.25 ? p.kind : null; return was !== this.kind;
  }
  /** Time that went by unseen. */
  lapse(clock) { this.set(clock); this.wet = this.rain > 0 ? 1 : 0; this.flash = 0; this.claps.length = 0; }
  update(dt, clock, eye) {
    if (this.set(clock)) this.events.push(this.kind ? 'begins' : 'ends'); this.wet = clamp01(this.wet + dt * (this.rain > 0.05 ? this.rain * 0.05 : -0.006 * (1 + this.heat))); this.flash = Math.max(0, this.flash - dt * 4.5);
    if (this.kind === 'storm' && this.rain > 0.6 && (this.next -= dt) < 0) { this.next = 7 + Math.random() * 15; this.strike(eye, 120 + Math.random() ** 1.5 * 800, Math.random() * 6.283); }
    for (const c of this.claps) c.t -= dt; while (this.claps.length && this.claps[0].t <= 0) { this.thunder = this.claps.shift(); this.events.push('thunder'); }
    const b = this.bolt; if (b) { b.t += dt; const k = b.t < 0.07 || (b.t > 0.12 && b.t < 0.2) ? 1 : 0.25; this.bolts.material.opacity = k * smooth(0.42, 0.2, b.t); if (b.again && b.t > 0.12) { b.again = false; this.flash = Math.max(this.flash, b.k * 0.8); } if (b.t > 0.42) { this.bolt = null; this.bolts.visible = false; } }
    U.uWeather.value.set(this.cloud, clamp01(this.rain), this.wet, this.flash); const on = this.rain > 0.02; this.drops.visible = on && U.uUnder.value.x < 0.5; this.splash.visible = this.drops.visible; if (on) this.cover(eye);
  }
  /** Rain stays outside: the nearest roofs go to the shaders. */
  cover(eye) {
    if (this.at && Math.hypot(this.at.x - eye.x, this.at.z - eye.z) < 1.5) return; this.at = { x: eye.x, z: eye.z }; const l = this.world.landmarks, all = [...l.town.roofs, ...l.home.roofs].map((r) => [Math.hypot(r.x - eye.x, r.z - eye.z) - Math.max(r.hw, r.hd), r]).filter(([d]) => d < BOX).sort((a, b) => a[0] - b[0]), A = this.drops.material.uniforms.uRoofA.value, B = this.drops.material.uniforms.uRoofB.value;
    for (let i = 0; i < ROOFS; i++) { const r = all[i]?.[1]; if (r) { A[i].set(r.x, r.z, r.hw, r.hd); B[i].set(r.c, r.s, r.y1, 1); } else B[i].w = 0; }
  }
  /** Is there a roof over p? */
  roofed(p) { const l = this.world.landmarks; for (const o of [l.town, l.home]) for (const r of o.roofs) { const dx = p.x - r.x, dz = p.z - r.z; if (Math.abs(dx * r.c - dz * r.s) < r.hw && Math.abs(dx * r.s + dz * r.c) < r.hd && p.y < r.y1) return true; } return false; }

  /** Lightning d metres away in the direction a; the thunder follows. */
  strike(eye, d, a) {
    const k = 1 - smooth(100, 1000, d) * 0.75, x = eye.x + Math.sin(a) * d, z = eye.z + Math.cos(a) * d, y0 = Math.max(this.world.data.height(x, z), 0) - 2, side = [Math.cos(a), -Math.sin(a)], p = [], ix = [], R = Math.random;
    const arm = (X, Y, end, w, n, fork) => { let o = X, y = Y; for (let i = 0; i <= n; i++) { const t = i / n, ww = w * (1 - 0.6 * t), b = p.length / 3; for (const s of [-1, 1]) p.push(x + side[0] * (o + s * ww), y, z + side[1] * (o + s * ww)); if (i) ix.push(b - 2, b - 1, b, b - 1, b + 1, b); if (fork && i > 2 && i < n - 2 && R() < 0.3) arm(o, y, y - (Y - end) * (0.15 + R() * 0.25), ww * 0.55, 6, false); y += (end - Y) / n; o += (R() - 0.5) * ((Y - end) / n) * 1.3; } };
    arm(0, y0 + 210 + R() * 60, y0, 0.5 + d * 0.0022, 22, true); const g = this.bolts.geometry; g.dispose(); this.bolts.geometry = new THREE.BufferGeometry(); this.bolts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.bolts.geometry.setIndex(ix); this.bolts.visible = true; this.bolt = { t: 0, k, again: R() < 0.7 }; this.flash = k; this.claps.push({ t: Math.min(2.6, d / 340), d }); this.claps.sort((u, v) => u.t - v.t);
  }
  /** Changes the light of the hour. L: the look of world/clock.js, freshly mixed. */
  veil(L) {
    const c = clamp01(this.cloud), z = this.haze, h = this.heat, f = this.flash, mean = (v) => (v[0] + v[1] + v[2]) / 3, to = (n, m, t, k) => { const v = L[n]; for (let i = 0; i < 3; i++) v[i] = lerp(v[i], m * t[i], k); };
    if (c > 0) { const d = 1 - 0.34 * smooth(0.6, 1, c), m = mean(L.ha), s = mean(L.sky), g = mean(L.gnd); for (const n of ['sun', 'glow']) for (let i = 0; i < 3; i++) L[n][i] *= 1 - 0.93 * c; to('sky', s * 0.98 * d, [0.93, 1, 1.07], c); to('gnd', g * 0.85 * d, [0.95, 1, 1], c); to('zen', m * 0.56 * d, [0.9, 1, 1.12], c); to('mid', m * 0.74 * d, [0.93, 1, 1.08], c); to('ha', m * 0.84 * d, [0.95, 1, 1.05], c); to('hb', m * 0.78 * d, [0.94, 1, 1.07], c); to('lit', m * 0.98 * d, [0.96, 1, 1.04], c); to('dark', m * 0.5 * d, [0.92, 1, 1.1], c); L.stars *= 1 - c; L.band *= 1 - 0.8 * c; }
    if (z > 0) { const m = mean(L.ha); to('ha', m, [1.1, 1.0, 0.84], z * 0.85); to('hb', m, [1.06, 1.0, 0.9], z * 0.85); to('mid', m, [1.02, 1.0, 0.94], z * 0.75); to('zen', m * 0.6, [0.95, 1.0, 1.05], z * 0.6); L.sun[0] *= 1 - 0.3 * z; L.sun[1] *= 1 - 0.42 * z; L.sun[2] *= 1 - 0.58 * z; L.stars *= 1 - 0.8 * z; }
    if (h > 0) { L.sun[0] *= 1 + 0.16 * h; L.sun[1] *= 1 + 0.12 * h; L.sun[2] *= 1 + 0.02 * h; }
    L.mist *= 1 + 9 * z * z + 1.5 * clamp01(this.rain); if (f > 0) { const q = f * 1.5; for (const [n, t] of [['sky', 1], ['ha', 0.35], ['hb', 0.4], ['mid', 0.45], ['zen', 0.5]]) { L[n][0] += 0.75 * q * t; L[n][1] += 0.85 * q * t; L[n][2] += 1.1 * q * t; } } return 1 - 0.85 * c;
  }

  streaks() {
    const r = rng(811), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4).map(() => r()), 4)); g.instanceCount = DROPS;
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uRoofA: { value: Array.from({ length: ROOFS }, () => new THREE.Vector4()) }, uRoofB: { value: Array.from({ length: ROOFS }, () => new THREE.Vector4()) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `${GLSL_COMMON}
        attribute vec4 a; uniform vec4 uRoofA[${ROOFS}], uRoofB[${ROOFS}]; varying vec2 q; varying float k;
        void main(){
          q = position.xy; k = 0.0; gl_Position = vec4(0.0, 0.0, -9.0, 1.0); float much = uWeather.y; if (a.w > 0.12 + much * 0.9) return;
          const float L = ${BOX.toFixed(1)}, H = ${TALL.toFixed(1)}; float fall = mod(a.y * H * 7.0 - uTime * (10.5 + 3.5 * fract(a.w * 37.0)), H); vec2 lean = uWind.xy * (0.05 + 0.24 * uWind.z * uWind.z) + 0.03 * vec2(sin(a.x * 40.0), cos(a.z * 40.0));
          vec3 c = cameraPosition, p; p.y = c.y - H * 0.5 + fall; p.xz = a.xz * L - lean * (p.y - c.y); p.xz = c.xz + mod(p.xz - c.xz, L) - L * 0.5; if (p.y < max(groundHeight(p.xz), -50.0)) return;
          for (int i = 0; i < ${ROOFS}; i++) if (uRoofB[i].w > 0.5) { vec2 d = p.xz - uRoofA[i].xy; if (abs(d.x * uRoofB[i].x - d.y * uRoofB[i].y) < uRoofA[i].z && abs(d.x * uRoofB[i].y + d.y * uRoofB[i].x) < uRoofA[i].w && p.y < uRoofB[i].z) return; }
          float far = length(p - c), len = mix(0.16, 0.62, much); vec3 dir = normalize(vec3(-lean.x, 1.0, -lean.y)), side = normalize(cross(dir, p - c)); k = smoothstep(L * 0.5, L * 0.34, far) * smoothstep(0.5, 1.6, far) * mix(0.55, 1.0, much);
          p += dir * position.y * len + side * position.x * (0.0035 + 0.0009 * far); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        varying vec2 q; varying float k; void main(){ float al = (1.0 - q.x * q.x) * smoothstep(0.0, 0.25, q.y) * smoothstep(1.0, 0.6, q.y) * 0.34 * k; if (al < 0.01) discard; gl_FragColor = vec4(mix(uHazeA, uSkyAmb * 0.55, 0.5) * 1.35 + uWeather.w * 0.6, al); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 60; o.visible = false; return o;
  }
  /** Every drop that lands makes a little crown. */
  rings() {
    const r = rng(317), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(SPLASH * 4).map(() => r()), 4)); g.instanceCount = SPLASH;
    const d = this.drops.material.uniforms, m = new THREE.ShaderMaterial({ uniforms: { ...U, uRoofA: d.uRoofA, uRoofB: d.uRoofB }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `${GLSL_COMMON}
        attribute vec4 a; uniform vec4 uRoofA[${ROOFS}], uRoofB[${ROOFS}]; varying vec2 q; varying float k, t;
        void main(){
          q = position.xy; k = 0.0; gl_Position = vec4(0.0, 0.0, -9.0, 1.0); if (a.w > uWeather.y) return; const float L = 18.0; float s = uTime * 2.6 + a.y * 50.0, n = floor(s); t = s - n; vec2 p = fract(a.xz + vec2(n * 0.7548777, n * 0.5698403)) * L; p = cameraPosition.xz + mod(p - cameraPosition.xz, L) - L * 0.5; float y = groundHeight(p);
          for (int i = 0; i < ${ROOFS}; i++) if (uRoofB[i].w > 0.5) { vec2 d = p - uRoofA[i].xy; if (abs(d.x * uRoofB[i].x - d.y * uRoofB[i].y) < uRoofA[i].z && abs(d.x * uRoofB[i].y + d.y * uRoofB[i].x) < uRoofA[i].w) return; }
          vec3 w = vec3(p.x, y + 0.03, p.y); float far = distance(w, cameraPosition), r = 0.05 + 0.09 * t; k = smoothstep(L * 0.5, L * 0.3, far); vec4 v = viewMatrix * vec4(w, 1.0); v.xy += vec2(position.x * r, (position.y + 0.8) * r * 0.9); gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        varying vec2 q; varying float k, t; void main(){ float crown = smoothstep(0.34, 0.0, abs(length(vec2(q.x, (q.y + 0.7) * 1.1)) - 0.25 - 0.55 * t)) * step(-0.75, q.y) * (0.45 + 0.55 * pow(abs(sin(atan(q.x, q.y + 0.7) * 4.0)), 2.0)); float al = crown * (1.0 - t) * 0.6 * k; if (al < 0.01) discard; gl_FragColor = vec4(mix(uHazeA, uSkyAmb * 0.55, 0.4) * 1.5, al); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 59; o.visible = false; return o;
  }
}
