// Modelling kit for the village: simple shapes collected into one mesh that shares one material.
import * as THREE from 'three';
import { patch } from '../render/shared.js';
import { rng } from '../core/math.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Surface kinds understood by townMaterial(). */
export const K = { WOOD: 0, TILE: 1, PLASTER: 2, THATCH: 3, CLOTH: 4, GOLD: 5, LAMP: 6, STONE: 7, PANE: 8 };
const TAU = Math.PI * 2, UP = V(0, 1, 0);

export class Kit {
  constructor(seed = 5) { this.p = []; this.n = []; this.c = []; this.k = []; this.m = new THREE.Matrix4(); this.r = rng(seed); this.col = new Map(); this.lamps = []; } // lamps: every lantern hung, { p: where in the world, hex, s: size }
  /** Everything built by fn sits at x, y, z turned by rot. */
  at(x, y, z, rot, fn) { const old = this.m; this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z)); fn(this); this.m = old; }
  world(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
  color(hex) { let c = this.col.get(hex); if (!c) this.col.set(hex, (c = new THREE.Color(hex))); return c; }
  /** Pieces of one kind differ slightly in brightness, like real timber. */
  shade(j) { return 1 + (this.r() - 0.5) * j; }

  tri(A, B, C, nA, nB, nC, uA, uB, uC, c, j, kind, sway) {
    for (const [P, N, U] of [[A, nA, uA], [B, nB, uB], [C, nC, uC]]) {
      const q = P.clone().applyMatrix4(this.m), m = N.clone().transformDirection(this.m);
      this.p.push(q.x, q.y, q.z); this.n.push(m.x, m.y, m.z); this.c.push(c.r * j, c.g * j, c.b * j); this.k.push(kind, U[0], U[1], sway ? sway(P) : 0);
    }
  }
  quad(a, b, c, d, hex, kind, uv = null, j = 0.16) {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), w = a.distanceTo(b), h = a.distanceTo(d), u = uv || [[0, 0], [w, 0], [w, h], [0, h]], q = this.color(hex), s = this.shade(j);
    this.tri(a, b, c, n, n, n, u[0], u[1], u[2], q, s, kind); this.tri(a, c, d, n, n, n, u[0], u[2], u[3], q, s, kind);
  }
  /** Box centred on x, z and standing on y. Grain runs along the longest side of every face. */
  box(x, y, z, w, h, d, hex, kind = K.WOOD, rot = 0) {
    const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y + h / 2, z); this.solid(M, w, h, d, hex, kind);
  }
  solid(M, w, h, d, hex, kind) {
    const q = this.color(hex), s = this.shade(0.28), o = this.r() * 9, D = [w / 2, h / 2, d / 2];
    for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, N = V().setComponent(ax, sg).transformDirection(M), long = D[a1] > D[a2] ? 0 : 1;
      const P = (i, j) => { const v = V(); v.setComponent(ax, sg * D[ax]); v.setComponent(a1, i * D[a1]); v.setComponent(a2, j * D[a2]); return v.applyMatrix4(M); }, U = (i, j) => { const a = i * D[a1], b = j * D[a2]; return long ? [a + o, b + o] : [b + o, a + o]; };
      const f = sg > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]], A = f.map((e) => P(...e)), B = f.map((e) => U(...e));
      this.tri(A[0], A[1], A[2], N, N, N, B[0], B[1], B[2], q, s, kind); this.tri(A[0], A[2], A[3], N, N, N, B[0], B[2], B[3], q, s, kind);
    }
  }
  /** Square timber from a to b. */
  beam(a, b, w, h, hex, kind = K.WOOD) { const m = new THREE.Matrix4().lookAt(a, b, Math.abs(b.y - a.y) > a.distanceTo(b) * 0.98 ? V(0, 0, 1) : UP).setPosition(a.clone().lerp(b, 0.5)); this.solid(m, w, h, a.distanceTo(b), hex, kind); }
  /** Round shape along a path; radii can taper to nothing. */
  tube(pts, radii, hex, kind = K.WOOD, seg = 7, caps = true) {
    const rings = []; let side = null, len = 0; const q = this.color(hex), s = this.shade(0.25);
    pts.forEach((p, i) => {
      const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      if (!side) { side = V().crossVectors(t, Math.abs(t.y) > 0.9 ? V(1, 0, 0) : UP); } side.addScaledVector(t, -side.dot(t)).normalize(); const up = V().crossVectors(side, t);
      if (i) len += p.distanceTo(pts[i - 1]); const R = Array.isArray(radii) ? radii[i] : radii;
      rings.push(Array.from({ length: seg + 1 }, (_, k) => { const a = (k / seg) * TAU, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return { p: p.clone().addScaledVector(n, R), n, u: [(k / seg) * Math.max(R, 0.04) * 6.28, len] }; }));
    });
    const put = (a, b, c) => this.tri(a.p, b.p, c.p, a.n, b.n, c.n, a.u, b.u, c.u, q, s, kind);
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { put(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1]); put(rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]); }
    if (caps) for (const [e, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) { const n = pts[e].clone().sub(pts[o]).normalize(); for (let k = 0; k < seg; k++) this.tri(pts[e], rings[e][k].p, rings[e][k + 1].p, n, n, n, [0, 0], [0.1, 0], [0.1, 0.1], q, s, kind); }
  }
  pole(a, b, r0, r1, hex, kind, seg) { this.tube([a, b], [r0, r1], hex, kind, seg); }
  /** Turned shape: profile [[radius, y], ...] round the y axis at x, z. seg 4 gives square tiers, flat shades them. */
  lathe(x, y, z, prof, hex, kind, seg = 14, { flat = false, turn = 0, hexes = null } = {}) {
    const P = (r, h, k) => { const a = (k / seg) * TAU + turn; return V(x + Math.sin(a) * r, y + h, z + Math.cos(a) * r); };
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1, q = this.color(hexes?.[i] || hex);
      for (let k = 0; k < seg; k++) {
        const N = (kk) => { const a = ((flat ? k + 0.5 : kk) / seg) * TAU + turn; return V(Math.sin(a) * (dh / l), -dr / l, Math.cos(a) * (dh / l)); }, a = P(r0, h0, k), b = P(r0, h0, k + 1), c = P(r1, h1, k + 1), d = P(r1, h1, k), w = TAU / seg * Math.max(r0, r1);
        const U = [[k * w, h0], [(k + 1) * w, h0], [(k + 1) * w, h1 + Math.abs(dr)], [k * w, h1 + Math.abs(dr)]];
        if (r0 > 1e-4) this.tri(a, b, c, N(k), N(k + 1), N(k + 1), U[0], U[1], U[2], q, 1, kind); if (r1 > 1e-4) this.tri(a, c, d, N(k), N(k + 1), N(k), U[0], U[2], U[3], q, 1, kind);
      }
    }
  }
  ball(x, y, z, r, hex, kind = K.PLASTER, seg = 7, sy = 1) { const n = Math.max(3, seg >> 1) + 1; this.lathe(x, y, z, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]; }), hex, kind, seg, { turn: this.r() * 6 }); }
  /** Curved sheet fn(u, v) -> point. hex may be a function of (u, v). */
  sheet(fn, nu, nv, hex, kind, { uv = null, sway = null } = {}) {
    const e = 1e-3, G = []; for (let j = 0; j <= nv; j++) { G.push([]); for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v), n = fn(Math.min(1, u + e), v).sub(fn(Math.max(0, u - e), v)).cross(fn(u, Math.min(1, v + e)).sub(fn(u, Math.max(0, v - e)))).normalize(); G[j].push({ p, n, u: uv ? uv(u, v, p) : [u, v] }); } }
    const s = this.shade(0.12), f = typeof hex === 'function';
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i], q = this.color(f ? hex((i + 0.5) / nu, (j + 0.5) / nv) : hex); this.tri(a.p, b.p, c.p, a.n, b.n, c.n, a.u, b.u, c.u, q, s, kind, sway); this.tri(a.p, c.p, d.p, a.n, c.n, d.n, a.u, c.u, d.u, q, s, kind, sway); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aKind', F(this.k, 4)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

/** Timber, roof tiles, plaster, thatch, cloth, gold leaf, paper lanterns and stone in one material. */
export function townMaterial() {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    vertexPars: 'attribute vec4 aKind; varying vec3 vKind;',
    vertex: 'vKind = aKind.xyz; transformed.xz += aKind.w * vec2(sin(uTime * 1.9 + position.x * 0.9 + position.y * 0.7), 0.7 * cos(uTime * 1.4 + position.z * 0.8));',
    fragPars: 'varying vec3 vKind;',
    diffuse: /* glsl */ `int kd = int(vKind.x + 0.5);
      { vec2 q = vKind.yz; vec3 c = diffuseColor.rgb; float wide = fwidth(q.x) + fwidth(q.y);
        vec4 n = texture2D(uNoiseTex, vec2(vWPos.x + vWPos.z, vWPos.y * 1.4 + (vWPos.x - vWPos.z) * 0.4) * 0.23), grain = texture2D(uNoiseTex, vec2(q.x * 1.7, q.y * 0.11) + floor(q.x / 0.17) * 0.37), reed = texture2D(uNoiseTex, vec2(q.x * 2.3, q.y * 0.16)), m = texture2D(uNoiseTex, (vWPos.xz + vWPos.y * 0.7) * 0.9);
        if (kd == 0) { float b = q.x / 0.17, f = fract(b), far = 1.0 - smoothstep(0.03, 0.14, wide); c *= (0.78 + 0.72 * grain.r) * (0.84 + 0.36 * n.r); c *= mix(1.0, (0.86 + 0.28 * fract(sin(floor(b) * 91.7) * 437.3)) * mix(0.42, 1.0, smoothstep(0.0, 0.07, f) * smoothstep(1.0, 0.93, f)), far); }
        else if (kd == 1) { vec2 t = q / vec2(0.19, 0.27); float row = floor(t.y); t.x += mod(row, 2.0) * 0.5; vec2 f = fract(t); float far = 1.0 - smoothstep(0.06, 0.2, wide), id = fract(sin(dot(floor(t), vec2(12.98, 78.23))) * 4375.5); c *= (0.66 + 0.62 * n.r) * mix(1.0, (0.78 + 0.44 * id) * mix(0.42, 1.12, smoothstep(0.0, 0.3, f.y)) * (0.82 + 0.26 * sin(f.x * 3.1416)), far); c = mix(c, vec3(0.06, 0.085, 0.03), smoothstep(0.58, 0.8, n.g) * 0.5); }
        else if (kd == 2) { c *= 0.84 + 0.26 * n.r; c *= mix(1.0, 0.72, smoothstep(0.55, 0.8, m.g) * 0.6); }
        else if (kd == 3) { float f = fract(q.y / 0.42); c *= (0.42 + 0.95 * reed.r) * mix(0.62, 1.08, f) * (0.8 + 0.4 * n.r); }
        else if (kd == 4) { c *= 0.84 + 0.26 * n.r + 0.1 * (m.a - 0.5); }
        else if (kd == 5) { c *= 0.66 + 0.6 * n.r; }
        else if (kd == 7) { c *= (0.55 + 0.7 * m.r) * (0.8 + 0.4 * n.r) * mix(0.72, 1.0, smoothstep(0.1, 0.5, m.b)); c = mix(c, vec3(0.085, 0.12, 0.035), smoothstep(0.56, 0.78, n.g) * 0.45); }
        diffuseColor.rgb = c; }`,
    final: /* glsl */ `if (kd == 6) outgoingLight = diffuseColor.rgb * mix(0.55 * min(1.0, uLum.g), 2.3, uLamp.x) * (0.75 + 0.4 * abs(dot(normal, normalize(vViewPosition)))) + outgoingLight * mix(0.62, 0.25, uLamp.x); // paper by day, a light by night
      if (kd == 8 && uLamp.x > 0.0) { float h = fract(vColor.r * 40000.0); outgoingLight += vec3(1.05, 0.46, 0.13) * uLamp.x * smoothstep(0.0, 0.12, uLamp.y - h) * (0.7 + 0.5 * h); } // every window goes dark at its own time
      if (kd == 5) { vec3 r = reflect(-normalize(vViewPosition), normal); float s = max(dot(r, normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0); outgoingLight += diffuseColor.rgb * (1.1 * smoothstep(-0.2, 1.0, (vec4(r, 0.0) * viewMatrix).y) * uLum + uSunCol * 0.85 * pow(s, 26.0) * bakedSun(vWPos)); }`,
  });
}
