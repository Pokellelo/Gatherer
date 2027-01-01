// Hand-made places: the ridge camp, boardwalk, bridges and the giant roots over the ravine.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, U } from '../render/shared.js';
import { CAMP, RAVINE, BOARDWALK } from './layout.js';
import { resample, PathField } from './worldgen.js';
import { Builder } from './flora.js';
import { T } from './atlas.js';
import { foliageMaterial, foliageDepth } from './vegetation.js';
import { Town } from '../town/town.js';
import { Home } from '../town/home.js';
import { markTowers } from './towers.js';
import { rng, lerp, Noise, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Gives a geometry a flat vertex colour and strips what merging does not need. */
export function paint(g, hex, jitter = 0, rnd = Math.random) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3), j = 1 + (rnd() - 0.5) * jitter;
  for (let i = 0; i < n; i++) { a[i * 3] = c.r * j; a[i * 3 + 1] = c.g * j; a[i * 3 + 2] = c.b * j; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function beam(a, b, w, h, hex, r, jitter = 0.35) {
  const len = a.distanceTo(b), g = paint(new THREE.BoxGeometry(w, h, len), hex, jitter, r);
  const m = new THREE.Matrix4().lookAt(a, b, V(0, 1, 0)); m.setPosition(a.clone().lerp(b, 0.5));
  return g.applyMatrix4(m);
}
export const pole = (a, b, r0, r1, hex, r, seg = 7) => {
  const g = paint(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg), hex, 0.3, r);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, V(1, 1, 1)));
};

export class Landmarks {
  constructor(data, veg) {
    this.data = data; this.veg = veg;
    this.group = new THREE.Group();
    this.walk = new PathField(6);
    this.solids = []; // {x, z, r, y0, y1}
    this.wood = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      diffuse: /* glsl */ `{ vec4 n = texture2D(uNoiseTex, vec2(vWPos.x + vWPos.z, vWPos.y * 2.0 + vWPos.x * 0.3) * 0.55);
        diffuseColor.rgb *= 0.62 + 0.55 * n.r + 0.3 * (n.a - 0.5);
        vec3 wn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
        float ms = smoothstep(0.52, 0.72, texture2D(uNoiseTex, vWPos.xz * 0.21 + vWPos.y * 0.13).g + abs(wn.y) * 0.08);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.155, 0.03) * (0.6 + n.r), ms * uMoss); }`,
      fragPars: 'uniform float uMoss;', extra: { uMoss: { value: 0.5 } },
    });
    this.cloth = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
      diffuse: 'diffuseColor.rgb *= 0.82 + 0.3 * texture2D(uNoiseTex, (vWPos.xz + vWPos.y) * 0.8).r + 0.12 * (texture2D(uNoiseTex, (vWPos.xy + vWPos.z) * 3.0).a - 0.5);',
    });
    this.r = rng(1234);
    this.walkways(); this.camp(); this.roots(); markTowers(this, data); this.town = new Town(data); this.home = new Home(data, this.town.mat); this.group.add(this.town.group, this.home.group);
  }
  add(geos, mat) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = m.receiveShadow = true;
    this.group.add(m); return m;
  }
  /** Height of a path of planks, a nest, a creature's back or a floor at (x, z), or null. tread: what that is made of, see core/steps.js. */
  walkHeight(x, z) { const d = this.walk.query(x, z); this.tread = 'wood'; if (d < this.walk.w) return this.walk.v; const n = this.nests?.floor(x, z); if (n != null) { this.tread = 'twigs'; return n; } const b = this.beast && !this.beast.own ? this.beast.floor(x, z) : null; if (b !== null) { this.tread = 'back'; return b; } for (const o of [this.town, this.home]) { const f = o.floor(x, z); if (f !== null) { this.tread = o.stone ? 'stone' : 'wood'; return f; } } return null; }
  /** Buildings the camera must not pass through. */
  blocks(x, y, z) { return this.town.blocks(x, y, z) || this.home.blocks(x, y, z); }

  walkways() {
    const { gen } = this.data, r = this.r, spans = [];
    gen.trailPts.forEach((pts, ti) => {
      const n = pts.length;
      // Boardwalk
      if (ti === BOARDWALK.trail) spans.push({ pts: pts.slice(Math.floor(n * BOARDWALK.from), Math.ceil(n * BOARDWALK.to)).map((p) => V(p[0], p[2] + 0.32, p[1])), moss: true });
      // Bridges wherever a trail meets water
      let s = -1;
      for (let i = 0; i < n; i++) {
        const wet = gen.raw(pts[i][0], pts[i][1]) < 0.75;
        if (wet && s < 0) s = i;
        if ((!wet || i === n - 1) && s >= 0) {
          const a = Math.max(0, s - 2), b = Math.min(n - 1, i + 1);
          if (i - s >= 2 && s > 2 && i < n - 3) {
            const seg = pts.slice(a, b + 1), m = seg.length - 1;
            const arch = (k) => Math.sin((k / m) * Math.PI) ** 0.6;
            spans.push({ pts: seg.map((p, k) => V(p[0], Math.max(lerp(seg[0][2], seg[m][2], k / m), 0.8) + 0.16 + arch(k) * 0.95, p[1])) });
          }
          s = -1;
        }
      }
    });
    const geos = [];
    for (const { pts } of spans) {
      for (let it = 0; it < 3; it++) for (let i = 1; i < pts.length - 1; i++) pts[i].y = (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4;
      const cur = new THREE.CatmullRomCurve3(pts), len = cur.getLength(), W = 1.05;
      this.walk.add(pts.map((p) => [p.x, p.z, p.y + 0.03]), W + 0.15);
      const at = (d) => { const u = Math.min(1, d / len), p = cur.getPointAt(u), t = cur.getTangentAt(u); return { p, s: V(-t.z, 0, t.x).normalize(), t }; };
      for (let d = 0; d < len; d += 0.3) {
        const { p, s } = at(d), w = W + (r() - 0.5) * 0.14, tilt = (r() - 0.5) * 0.02;
        geos.push(beam(p.clone().addScaledVector(s, -w).add(V(0, tilt, 0)), p.clone().addScaledVector(s, w).add(V(0, -tilt, 0)), 0.265, 0.055, 0x77583c, r, 0.5));
      }
      for (const sd of [-1, 1]) {
        let prev = null;
        for (let d = 0.2; d < len; d += 2.1) {
          const { p, s } = at(d), b = p.clone().addScaledVector(s, sd * (W + 0.02));
          const top = b.clone().add(V((r() - 0.5) * 0.06, 0.98, (r() - 0.5) * 0.06));
          const gy = this.data.height(b.x, b.z);
          geos.push(pole(V(b.x, Math.min(gy, b.y) - 0.4, b.z), top, 0.075, 0.062, 0x5d4126, r));
          if (prev) {
            geos.push(pole(prev.top, top, 0.05, 0.05, 0x6e4c2c, r, 6));
            geos.push(pole(prev.b.clone().add(V(0, 0.5, 0)), b.clone().add(V(0, 0.5, 0)), 0.033, 0.033, 0x6e4c2c, r, 5));
            geos.push(beam(prev.b.clone().add(V(0, -0.1, 0)), b.clone().add(V(0, -0.1, 0)), 0.1, 0.13, 0x4b301d, r));
          }
          prev = { top, b };
        }
      }
    }
    if (geos.length) this.add(geos, this.wood);
  }

  camp() {
    const r = this.r, y0 = this.data.height(CAMP.x, CAMP.z), cloth = [], wood = [];
    const G = (x, z) => this.data.height(CAMP.x + x, CAMP.z + z);
    const at = (x, z) => V(CAMP.x + x, G(x, z), CAMP.z + z);
    // dome tents
    const dome = (x, z, rot, R, H, c1, c2) => {
      const g = new THREE.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position;
      g.deleteAttribute('uv');
      const col = new Float32Array(p.count * 3), a = new THREE.Color(c1), b = new THREE.Color(c2);
      for (let i = 0; i < p.count; i += 3) {
        const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
        const door = cz > 0.55 && Math.abs(cx) < 0.36 && cy < 0.62;
        const k = door ? new THREE.Color(0x15181c) : (Math.floor((Math.atan2(cz, cx) / Math.PI) * 4 + 8) % 2 ? a : b);
        for (let q = 0; q < 3; q++) col.set([k.r, k.g, k.b], (i + q) * 3);
      }
      for (let i = 0; i < p.count; i++) { // squared footprint like a real pole tent
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), q = 1 / Math.max(Math.abs(X), Math.abs(Z), 0.001) * Math.hypot(X, Z), f = lerp(1, Math.min(q, 1.3), 1 - Y);
        p.setXYZ(i, X * f * R, Math.pow(Y, 0.85) * H, Z * f * R);
      }
      g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.rotateY(rot); const o = at(x, z); g.translate(o.x, o.y - 0.04, o.z); cloth.push(g);
      this.solids.push({ x: o.x, z: o.z, r: R * 1.02, y0: o.y - 1, y1: o.y + H });
    };
    dome(-9, 3.5, 1.2, 1.75, 1.45, 0x2d73b8, 0x9fb4cc);
    dome(-10.5, -2.2, 1.6, 1.6, 1.35, 0xd6641e, 0xe08a3c);
    dome(-7, -7.5, 2.2, 1.7, 1.4, 0x2f86c9, 0x1f4f86);
    dome(8.8, -7.6, -2.3, 1.6, 1.35, 0xc95a1d, 0x6f7f8e);

    // the guild tent: canvas over crossed poles
    const g0 = at(7.5, 1.6), rot = new THREE.Matrix4().makeRotationY(-1.9).setPosition(g0);
    const L = 2.7, W = 2.3, H = 3.0, tri = [], tc = [];
    const quad = (a, b, c, d, hex, n = 8) => {
      const k = new THREE.Color(hex), P = (u, v) => { const q = a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v); const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.16; q.y -= sag; return q; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = P((i + u) / n, (j + v) / n); tri.push(q.x, q.y, q.z); const e = 1 - 0.25 * Math.pow(1 - (j + v) / n, 3); tc.push(k.r * e, k.g * e, k.b * e); }
    };
    quad(V(-W, 0, -L), V(-W, 0, L), V(0, H, L), V(0, H, -L), 0xb79a66); quad(V(W, 0, L), V(W, 0, -L), V(0, H, -L), V(0, H, L), 0xa98b58);
    quad(V(-W, 0, -L), V(W, 0, -L), V(0.01, H, -L), V(-0.01, H, -L), 0x8f7448);
    quad(V(-W, 0, L), V(-W * 0.45, 0, L + 0.35), V(-0.05, H * 0.96, L), V(-0.06, H * 0.97, L), 0x9c3a22, 4); quad(V(W * 0.45, 0, L + 0.35), V(W, 0, L), V(0.06, H * 0.97, L), V(0.05, H * 0.96, L), 0x9c3a22, 4);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.computeVertexNormals(); cloth.push(tg.applyMatrix4(rot));
    const loc = (x, y, z) => V(x, y, z).applyMatrix4(rot);
    for (const z of [-L - 0.05, L + 0.05]) for (const s of [-1, 1]) wood.push(pole(loc(s * (W + 0.1), -0.3, z), loc(-s * 0.35, H + 0.5, z), 0.075, 0.05, 0x6b4a2c, r));
    wood.push(pole(loc(0, H + 0.02, -L - 0.5), loc(0, H + 0.02, L + 0.5), 0.06, 0.06, 0x6b4a2c, r));
    this.solids.push({ x: g0.x, z: g0.z, r: 2.6, y0: g0.y - 1, y1: g0.y + H });

    // fire pit
    const f = at(0, -1.5); this.fire = f.clone(); this.lamps = [{ p: f.clone().add(V(0, 0.55, 0)), hex: 0xff7a22, power: 11, reach: 17, low: true }];
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, s = paint(new THREE.IcosahedronGeometry(0.17 + r() * 0.06, 1), 0x77736a, 0.4, r); s.translate(f.x + Math.cos(a) * 0.62, f.y + 0.06, f.z + Math.sin(a) * 0.62); wood.push(s); }
    for (let i = 0; i < 6; i++) { const a = i * 1.05; wood.push(pole(V(f.x + Math.cos(a) * 0.48, f.y + 0.02, f.z + Math.sin(a) * 0.48), V(f.x - Math.cos(a) * 0.06, f.y + 0.5, f.z - Math.sin(a) * 0.06), 0.055, 0.045, 0x3a2618, r)); }
    for (const s of [-1, 1]) { wood.push(pole(V(f.x + s * 0.95, f.y - 0.2, f.z), V(f.x + s * 0.95, f.y + 1.15, f.z), 0.04, 0.035, 0x5d4126, r)); }
    wood.push(pole(V(f.x - 1.05, f.y + 1.1, f.z), V(f.x + 1.05, f.y + 1.1, f.z), 0.028, 0.028, 0x5d4126, r));
    this.solids.push({ x: f.x, z: f.z, r: 0.8, y0: f.y - 1, y1: f.y + 1 });
    for (const [x, z, rt] of [[-2.1, -2.4, 0.4], [1.9, -3.0, -0.6], [0.3, 1.1, 1.5]]) { const o = at(x, z), d = V(Math.sin(rt), 0, Math.cos(rt)); wood.push(pole(o.clone().addScaledVector(d, -0.9).add(V(0, 0.18, 0)), o.clone().addScaledVector(d, 0.9).add(V(0, 0.18, 0)), 0.22, 0.2, 0x5b4026, r, 9)); this.solids.push({ x: o.x, z: o.z, r: 0.55, y0: o.y - 1, y1: o.y + 0.5 }); }

    // supply chest and crates
    const box = (x, z, rt, w, h, d, hex) => { const o = at(x, z), m = new THREE.Matrix4().makeRotationY(rt).setPosition(o); const P = (a, b, c) => V(a, b, c).applyMatrix4(m);
      const B = (bw, bh, bd, px, py, pz, c) => wood.push(paint(new THREE.BoxGeometry(bw, bh, bd), c, 0.2, r).applyMatrix4(new THREE.Matrix4().makeRotationY(rt).setPosition(P(px, py, pz))));
      B(w, h, d, 0, h / 2, 0, hex); for (const s of [-1, 1]) { B(0.07, h + 0.05, d + 0.05, s * (w / 2 - 0.06), h / 2, 0, 0x4a3a2a); } B(w + 0.06, 0.08, d + 0.06, 0, h * 0.7, 0, 0x4a3a2a); this.solids.push({ x: o.x, z: o.z, r: Math.max(w, d) * 0.55, y0: o.y - 1, y1: o.y + h }); };
    box(4.4, -3.6, 0.5, 1.5, 0.85, 0.85, 0x2f5f8f); box(3.2, 4.3, -0.3, 0.8, 0.7, 0.8, 0x8a6238); box(4.1, 4.9, 0.4, 0.65, 0.55, 0.65, 0x94693c);
    // banners
    for (const [x, z] of [[-3.5, 11], [4.5, 12]]) {
      const o = at(x, z); wood.push(pole(o.clone().add(V(0, -0.3, 0)), o.clone().add(V(0, 4.6, 0)), 0.065, 0.045, 0x5d4126, r)); wood.push(pole(o.clone().add(V(-0.1, 4.2, 0)), o.clone().add(V(0.95, 4.2, 0)), 0.03, 0.03, 0x5d4126, r));
      const b = new THREE.PlaneGeometry(0.8, 2.3, 6, 10), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const v = (1.15 - p.getY(i)) / 2.3; p.setZ(i, Math.sin(v * 4 + p.getX(i) * 3) * 0.08 * v); if (v > 0.99) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) * 0.55); }
      b.computeVertexNormals(); const pg = paint(b, 0xa83222); const c = pg.attributes.color, pp = pg.attributes.position; for (let i = 0; i < c.count; i++) { const d = Math.hypot(pp.getX(i), pp.getY(i) - 0.3); if (d < 0.24 || pp.getY(i) > 1.0) c.setXYZ(i, 0.75, 0.52, 0.16); }
      pg.translate(o.x + 0.48, o.y + 3.0, o.z); cloth.push(pg); this.solids.push({ x: o.x, z: o.z, r: 0.14, y0: o.y - 1, y1: o.y + 5 });
    }
    this.add(wood, patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { diffuse: '{ vec4 n = texture2D(uNoiseTex, vec2(vWPos.x + vWPos.z, vWPos.y * 2.0) * 0.55); diffuseColor.rgb *= 0.62 + 0.6 * n.r + 0.3 * (n.a - 0.5); }' }));
    this.add(cloth, this.cloth);

    // flames and smoke: soft camera-facing sprites animated in the shader
    const n = 26, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1)); g.instanceCount = n;
    const fm = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uO: { value: f }, uLum: U.uLum }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute float aI; uniform float uTime; uniform vec3 uO; varying vec2 q; varying float k, sm; float h(float n){return fract(sin(n*91.7)*4371.3);} void main(){ q = position.xy; sm = step(0.5, aI); float sp = mix(1.5, 0.13, sm); float ph = uTime*sp + h(aI)*7.0; k = fract(ph); float id = floor(ph)+aI*31.0; float a = h(id)*6.28; vec3 c = uO + vec3(cos(a),0.0,sin(a))*0.2*h(id+3.0); c.y += mix(0.12 + k*0.75, 0.8 + k*7.0, sm); c.x += sm*k*k*2.6; float s = mix(0.24*(1.0-k*0.75), 0.25+k*1.25, sm); vec4 v = viewMatrix*vec4(c,1.0); v.xy += position.xy*s*vec2(1.0, mix(1.5,1.0,sm)); gl_Position = projectionMatrix*v; }',
      fragmentShader: 'uniform vec3 uLum; varying vec2 q; varying float k, sm; void main(){ float d = max(0.0, 1.0-length(q)); if (sm > 0.5) { float a = d*d*0.16*smoothstep(0.0,0.15,k)*(1.0-k); gl_FragColor = vec4((vec3(0.62,0.64,0.68)*uLum + vec3(0.10,0.045,0.012)*exp(-k*5.0))*a, a); } else { vec3 c = mix(vec3(9.0,4.6,1.1), vec3(5.0,0.9,0.08), k+ (1.0-d)*0.4); gl_FragColor = vec4(c*d*d*(1.0-k), 0.0); } }' });
    const fm2 = new THREE.Mesh(g, fm); fm2.frustumCulled = false; fm2.renderOrder = 70; this.group.add(fm2); this.flames = fm2;
  }

  roots() {
    const r = this.r, n3 = new Noise(66), pts = resample(RAVINE.pts, 2), data = this.data;
    const mat = patch(new THREE.MeshLambertMaterial(), {
      vertexPars: 'varying vec3 vWN; attribute vec2 aTube; varying vec2 vTube;', vertex: 'vWN = normal; vTube = aTube;', fragPars: 'varying vec3 vWN; varying vec2 vTube;',
      diffuse: /* glsl */ `{ vec4 a = texture2D(uNoiseTex, vec2(vTube.x * 0.9, vTube.y * 0.035)); vec4 b = texture2D(uNoiseTex, vWPos.xz * 0.16 + vWPos.y * 0.07);
        vec3 c = mix(vec3(0.07, 0.045, 0.028), vec3(0.27, 0.19, 0.125), a.r) * (0.5 + 0.75 * a.b);
        float ms = smoothstep(0.28, 0.72, normalize(vWN).y * 0.62 + b.g * 0.62);
        c = mix(c, mix(vec3(0.07, 0.11, 0.02), vec3(0.20, 0.27, 0.06), b.r), ms);
        diffuseColor.rgb = c * (0.55 + 0.45 * smoothstep(-0.9, 0.4, normalize(vWN).y)); }`,
    });
    const geos = [], moss = new Builder();
    const tube = (curve, r0, r1, seg = 12, n = 34) => {
      const P = [], N = [], I = [], TU = [], F = curve.computeFrenetFrames(n), ph = r() * 50;
      for (let i = 0; i <= n; i++) {
        const t = i / n, c = curve.getPointAt(t), R = lerp(r0, r1, Math.sin(t * Math.PI));
        for (let s = 0; s <= seg; s++) {
          const a = (s / seg) * 6.2832, nn = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a));
          const q = R * (1 + 0.24 * n3.n(Math.cos(a) * 1.7 + ph, Math.sin(a) * 1.7 + t * 7) + 0.1 * Math.cos(a * 5 + t * 9 + ph));
          P.push(c.x + nn.x * q, c.y + nn.y * q, c.z + nn.z * q); N.push(nn.x, nn.y, nn.z); TU.push(Math.min(s, seg - s) / seg * 4, t * curve.getLength() * 6);
          if (i < n && s < seg) { const k = i * (seg + 1) + s; I.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); }
        }
        if (i % 2 === 1 && R > 0.5) for (let m = 0; m < 2; m++) { const an = r() * 3.1, w = 0.5 + r() * 0.9, h = 0.8 + r() * 1.9; moss.card(V(c.x + (r() - 0.5) * R * 1.3, c.y - R * 0.72 - h, c.z + (r() - 0.5) * R * 1.3), V(Math.cos(an) * w, 0, Math.sin(an) * w), V(0, h, 0), T.MOSS, { tint: [0.9, 1, 0.66], wind: 0.5 }); }
        if (i % 2 === 0 && i > 2 && i < n - 2 && R > 0.8) { const s = 0.9 + r() * 0.8, an = r() * 6; moss.card(V(c.x, c.y + R + s * 0.35, c.z), V(Math.cos(an) * s, 0, Math.sin(an) * s), V(0, s * 0.7, 0), r() < 0.5 ? T.FERN : T.LEAF_A, { center: V(c.x, c.y - 1, c.z), tint: [0.8, 0.95, 0.65], wind: 0.5 }); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTube', new THREE.Float32BufferAttribute(TU, 2)); g.setIndex(I);
      geos.push(g);
    };
    const L = pts.length;
    for (let k = Math.floor(L * 0.15); k < L * 0.87; k += 6 + Math.floor(r() * 4)) {
      const p = pts[k], q = pts[Math.min(L - 1, k + 2)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, tx = dx / l, tz = dz / l;
      const fy = data.height(p[0], p[1]), low = r() < 0.55, y0 = fy + (low ? 11 + r() * 9 : 24 + r() * 11), s = r() < 0.5 ? 1 : -1, drift = (r() - 0.5) * 22;
      const P = (lat, y, al) => V(p[0] + nx * lat * s + tx * al, y, p[1] + nz * lat * s + tz * al);
      const R = 0.8 + r() * 1.5;
      tube(new THREE.CatmullRomCurve3([P(-25, y0 - 3, -drift), P(-15, y0 + 1, -drift * 0.6), P(-5, y0 + 4.5 + r() * 2, -drift * 0.15), P(5, y0 + 4 + r() * 2, drift * 0.25), P(15, y0 - 0.5, drift * 0.7), P(25, y0 - 6, drift)]), R * 1.35, R * 0.8);
      // a thinner companion that peels away
      if (r() < 0.75) { const d2 = drift + (r() - 0.5) * 14; tube(new THREE.CatmullRomCurve3([P(-22, y0 - 5, -drift), P(-9, y0 + 2.5, -drift * 0.3), P(2, y0 + 7 + r() * 3, d2 * 0.3), P(13, y0 + 2, d2 * 0.8), P(23, y0 - 5, d2 * 1.2)]), 0.55, 0.36, 8, 22); }
      // root running down a wall to the floor
      if (r() < 0.55) { const a2 = (r() - 0.5) * 8; tube(new THREE.CatmullRomCurve3([P(18, y0 + 10, a2), P(14.5, y0, a2 + 1), P(12.2, fy + 8, a2 + 2.5), P(9.8, fy + 2, a2 + 2), P(7, fy - 0.7, a2 + 4)]), 0.5, 0.75, 9, 20); }
    }
    const m = this.add(geos, mat); m.frustumCulled = true;
    const mg = moss.build(), mm = new THREE.InstancedMesh(mg, foliageMaterial(this.veg.atlas, [0, 0, 330, 380]), 1);
    const mc = mg.boundingSphere.center.clone(); mg.translate(-mc.x, 0, -mc.z); mm.setMatrixAt(0, new THREE.Matrix4().makeTranslation(mc.x, 0, mc.z)); mm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
    mm.customDepthMaterial = foliageDepth(this.veg.atlas); mm.castShadow = mm.receiveShadow = true; mm.frustumCulled = false;
    this.group.add(mm); this.rootMoss = mm;
  }

  collide(p, rad) {
    this.town.collide(p, rad); this.home.collide(p, rad); this.nests?.collide(p, rad);
    for (const s of this.solids) {
      const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + rad;
      if (d < m && d > 1e-4 && p.y < s.y1 && p.y > s.y0) { p.x = s.x + (dx / d) * m; p.z = s.z + (dz / d) * m; }
    }
  }
}
