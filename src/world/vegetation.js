// Places ~100k trees plus undergrowth, rocks and grass; draws meshes up close and impostors far away.
import * as THREE from 'three';
import { U, patch, GLSL_COMMON } from '../render/shared.js';
import { makeAtlas } from './atlas.js';
import { SPECIES, SPECIES_KEYS, PLANTS } from './flora.js';
import { HALF, SIZE, CAMP, TOWN, HOME, RAVINE } from './layout.js';
import { Noise, hash2, smooth, lerp, clamp, rng } from '../core/math.js';
import { resample } from './worldgen.js';

export const V = { uEye: { value: new THREE.Vector3() } };
const TCELL = 64, TN = SIZE / TCELL;

const DITHER = /* glsl */ `
  uniform vec3 uEye; uniform vec4 uLod; varying float vInst;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void lodDither() {
    float d = ign(gl_FragCoord.xy);
    if (d >= smoothstep(uLod.x, uLod.y, vInst) && uLod.y > 0.0) discard;
    if (d < smoothstep(uLod.z, uLod.w, vInst)) discard;
    // keep the hunter visible through foliage
    float e = distance(vWPos, uEye);
    if (d > smoothstep(0.5, 2.4, e)) discard;
    vec3 a = uPlayer + vec3(0.0, 1.0, 0.0) - uEye; float L = length(a); a /= L;
    float t = dot(vWPos - uEye, a);
    if (t > 0.0 && t < L - 0.5) { float q = length(vWPos - uEye - a * t); if (d * 0.86 + 0.14 > smoothstep(0.25, 1.15, q)) discard; }
  }`;
const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
  {
    vec3 o = instanceMatrix[3].xyz;
    vInst = distance(o.xz, uEye.xz);
    float ph = o.x * 0.11 + o.z * 0.07;
    float gust = (0.55 + 0.45 * sin(uTime * 0.6 - dot(o.xz, uWind.xy) * 0.022)) * (0.6 + 0.75 * uWind.z); vec2 to = normalize((vec3(uWind.x, 0.0, uWind.y) * mat3(instanceMatrix)).xz + 1e-5);
    float s = sin(uTime * 1.25 + ph) * 0.07 + sin(uTime * 2.7 + ph * 1.7 + position.y * 0.4) * 0.022;
    transformed.xz += to * (s * 1.15 + 0.05) * aWind * gust * (0.35 + position.y * 0.055);
    transformed += normal * sin(uTime * 5.2 + position.x * 3.1 + position.z * 4.3 + ph) * 0.014 * aWind * gust;
  }
  #endif`;

export function foliageMaterial(atlas, lod, opts = {}) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  return patch(m, {
    extra: { ...V, uLod: { value: new THREE.Vector4(...lod) } },
    vertexPars: 'attribute float aWind; uniform vec3 uEye; varying float vInst;',
    vertex: SWAY + (opts.vertex || ''),
    fragPars: DITHER,
    diffuse: `{ lodDither();
      vec2 mt = vMapUv * 2048.0; float ml = max(0.0, 0.5 * log2(max(dot(dFdx(mt), dFdx(mt)), dot(dFdy(mt), dFdy(mt)))));
      diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + ml * 0.28)); }`,
    normal: 'normal = normalize(vNormal);',
    lights: 'float dotNL = saturate(dot(geometryNormal, directLight.direction) * 0.72 + 0.28) + 0.85 * pow(saturate(dot(-geometryViewDir, directLight.direction)), 4.0) * saturate(0.6 - 0.4 * dot(geometryNormal, directLight.direction));',
  });
}
export function foliageDepth(atlas) {
  const m = new THREE.MeshDepthMaterial({ map: atlas, alphaTest: 0.42, side: THREE.DoubleSide });
  return patch(m, { depth: true, extra: V, vertexPars: 'attribute float aWind; uniform vec3 uEye; varying float vInst;', vertex: SWAY });
}

export class Vegetation {
  constructor(renderer, data, quality) {
    this.data = data;
    this.group = new THREE.Group();
    this.far = new THREE.Group();
    this.atlas = makeAtlas(renderer.capabilities.getMaxAnisotropy());
    this.q = quality;
    this.noise = new Noise(404);
    this.last = new THREE.Vector3(1e9, 0, 0); this.bare = []; this.patches = {}; // bare: round patches where no undergrowth stands, { x, z, r }
    this.place();
    this.buildTrees(renderer);
    this.buildPlants();
    this.buildRocks();
    this.buildGrass();
  }

  place() {
    const { data, noise } = this, step = 6.4, n = Math.floor(SIZE / step);
    const buckets = Array.from({ length: TN * TN }, () => []);
    const rocks = [];
    const S = Object.fromEntries(SPECIES_KEYS.map((k, i) => [k, i]));
    const ravine = resample(RAVINE.pts, 20);
    const plant = (x, y, z, sp, sc, r) => buckets[clamp(((x + HALF) / TCELL) | 0, 0, TN - 1) + clamp(((z + HALF) / TCELL) | 0, 0, TN - 1) * TN].push(x, y, z, sp, sc, r);
    for (const T of [TOWN, HOME]) for (const [u, v, sp, sc] of T.trees) plant(T.x + u, data.height(T.x + u, T.z + v) - 0.12, T.z + v, S[sp], sc, hash2(u * 7, v * 7, 3));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + hash2(i, j, 1)) * step - HALF, z = (j + hash2(i, j, 2)) * step - HALF;
      const f = data.bio(x, z, 0), r0 = hash2(i, j, 3), r1 = hash2(i, j, 4), r2 = hash2(i, j, 5);
      const h = data.height(x, z), wl = data.waterLevel(x, z);
      if (h < wl + 0.25 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 3 || Math.hypot(x - HOME.x, z - HOME.z) < HOME.r + 2 || data.nearNest(x, z, 5.4)) continue;
      const jungle = x > 600 && z < 950 && z > -520;
      const lone = f < 0.15 && z < 880 && r0 < 0.006 && data.bio(x, z, 3) < 0.05 && Math.hypot(x - CAMP.x, z - CAMP.z) > 40;
      const shore = z > 860 && h < 6 && h > 1.1 && r0 < 0.10 && data.bio(x, z, 3) < 0.05;
      const sl = f > 0.02 || r0 < 0.3 ? data.slope(x, z) : 0;
      const cliff = sl > 0.95 && sl < 3.4 && r0 < 0.34 && noise.n(x / 26, z / 26) > -0.25;
      // boulders
      if (r1 < 0.016 && data.bio(x, z, 3) < 0.05 && sl < 1.1) rocks.push([x, h, z, 0.35 + 2.1 * r2 ** 3, (r0 * 3) | 0]);
      if (!(r0 < f * (jungle ? 0.66 : 0.52)) && !lone && !cliff && !shore) continue;
      let sp, sc = 0.78 + r2 * 0.5;
      if (cliff) { sp = S.bush; sc = 0.6 + r2 * 0.9; }
      else if (shore) sp = S.palm;
      else if (Math.hypot(x + 430, z + 790) < 210) sp = r1 < 0.8 ? S.moss : S.rain;
      else if (jungle) {
        sp = r1 < 0.2 ? S.yang : r1 < 0.62 ? S.rain : r1 < 0.75 ? S.bamboo : r1 < 0.87 ? S.moss : r1 < 0.94 ? S.bush : S.palm;
      } else if (z > 860) sp = r1 < 0.25 ? S.palm : r1 < 0.6 ? S.rain : r1 < 0.8 ? S.copse : S.bush;
      else if (z < -460) sp = r1 < 0.3 ? S.rain : r1 < 0.62 ? S.copse : r1 < 0.72 ? S.yang : r1 < 0.78 ? S.bamboo : S.bush;
      else if (x < -1100) sp = r1 < 0.45 ? S.rain : r1 < 0.75 ? S.copse : S.bush;
      else sp = r1 < 0.52 ? S.copse : r1 < 0.66 ? S.bamboo : r1 < 0.75 ? S.palm : r1 < 0.87 ? S.rain : S.bush;
      if (sl > 0.75 && !cliff && r2 > 0.3) { sp = S.bush; }
      // no tall crowns poking through the root arches
      if (jungle && sp !== S.bush) { let near = false; for (const p of ravine) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < 900) { near = true; break; } if (near) sp = r1 < 0.5 ? S.bush : S.moss; }
      plant(x, h - 0.12 - sl * 0.35, z, sp, sc, r1 * 97 % 1);
    }
    let total = 0; for (const b of buckets) total += b.length / 6;
    this.count = total;
    this.trees = new Float32Array(total * 6);
    this.cellStart = new Uint32Array(TN * TN + 1);
    let o = 0;
    buckets.forEach((b, i) => { this.cellStart[i] = o / 6; this.trees.set(b, o); o += b.length; });
    this.cellStart[TN * TN] = total;
    this.rocks = rocks;
    this.rockCells = new Map();
    rocks.forEach((r, i) => { const k = Math.floor(r[0] / 32) + Math.floor(r[2] / 32) * 1000; if (!this.rockCells.has(k)) this.rockCells.set(k, []); this.rockCells.get(k).push(i); });
  }

  /** Calls fn(x, y, z, species, scale, rnd) for trees in range. */
  near(px, pz, R, fn) {
    const c0 = clamp(Math.floor((px - R + HALF) / TCELL), 0, TN - 1), c1 = clamp(Math.floor((px + R + HALF) / TCELL), 0, TN - 1);
    const d0 = clamp(Math.floor((pz - R + HALF) / TCELL), 0, TN - 1), d1 = clamp(Math.floor((pz + R + HALF) / TCELL), 0, TN - 1), t = this.trees;
    for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) {
      const c = j * TN + i;
      for (let k = this.cellStart[c] * 6, e = this.cellStart[c + 1] * 6; k < e; k += 6) {
        const dx = t[k] - px, dz = t[k + 2] - pz;
        if (dx * dx + dz * dz < R * R) fn(t[k], t[k + 1], t[k + 2], t[k + 3], t[k + 4], t[k + 5]);
      }
    }
  }

  /** Trunk radius of a species index at scale 1; 0 for bushes. */
  trunkOf(sp) { return SPECIES[SPECIES_KEYS[sp]].trunk; }

  /** Push a circle out of tree trunks and boulders. */
  collide(p, rad) {
    this.near(p.x, p.z, 4, (x, y, z, sp, sc) => {
      const R = SPECIES[SPECIES_KEYS[sp]].trunk * sc; if (!R) return;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = R + rad;
      if (d < m && d > 1e-4 && p.y < y + 5) { p.x = x + (dx / d) * m; p.z = z + (dz / d) * m; }
    });
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      for (const id of this.rockCells.get(Math.floor(p.x / 32) + i + (Math.floor(p.z / 32) + j) * 1000) || []) {
        const r = this.rocks[id], R = r[3] * 0.92; if (R < 0.5) continue;
        const dx = p.x - r[0], dz = p.z - r[2], d = Math.hypot(dx, dz), m = R + rad * 0.7;
        if (d < m && d > 1e-4 && p.y < r[1] + r[3]) { p.x = r[0] + (dx / d) * m; p.z = r[2] + (dz / d) * m; }
      }
    }
  }

  buildTrees(renderer) {
    const { D0, D1 } = this.q;
    const depth = foliageDepth(this.atlas);
    const mats = [foliageMaterial(this.atlas, [0, 0, D0 - 7, D0]), foliageMaterial(this.atlas, [D0 - 7, D0, D1 - 14, D1])];
    this.treeMeshes = SPECIES_KEYS.map((k) => [0, 1].map((lod) => {
      const geo = SPECIES[k].build(lod);
      const cap = lod ? 2600 : 700;
      const m = new THREE.InstancedMesh(geo, mats[lod], cap);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.customDepthMaterial = depth; m.castShadow = lod === 0; m.receiveShadow = lod === 0;
      m.frustumCulled = false; m.count = 0;
      this.group.add(m);
      return m;
    }));
    this.bakeImpostors(renderer);
  }

  bakeImpostors(renderer) {
    const W = 4096, H = 2048, tw = W / SPECIES_KEYS.length;
    const mk = () => new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    const rts = [mk(), mk()];
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.atlas }, uMode: { value: 0 } }, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: 'varying vec2 vU; varying vec3 vN, vC; void main(){ vU = uv; vN = normal; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform int uMode; varying vec2 vU; varying vec3 vN, vC; void main(){ vec4 t = texture2D(map, vU); if (t.a < 0.35) discard; gl_FragColor = uMode == 0 ? vec4(sqrt(t.rgb * vC), 1.0) : vec4(normalize(vN) * 0.5 + 0.5, 1.0); }',
    });
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), dims = [];
    const old = renderer.getRenderTarget(), ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()).clone(), ca = renderer.getClearAlpha();
    renderer.autoClear = false;
    rts.forEach((rt, mode) => {
      mat.uniforms.uMode.value = mode;
      rt.scissorTest = true;
      SPECIES_KEYS.forEach((k, i) => {
        const geo = this.treeMeshes[i][0].geometry, b = geo.boundingBox;
        const hw = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.03, top = b.max.y * 1.02, bot = -0.4;
        dims[i] = new THREE.Vector4(hw, bot, top, 0);
        const m = new THREE.Mesh(geo, mat); scene.add(m);
        cam.left = -hw; cam.right = hw; cam.top = top; cam.bottom = bot; cam.near = 0.1; cam.far = 200;
        cam.position.set(0, 0, 100); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        rt.viewport.set(i * tw, 0, tw, H); rt.scissor.set(i * tw, 0, tw, H);
        renderer.setRenderTarget(rt);
        renderer.setClearColor(mode ? new THREE.Color().setRGB(0.5, 0.8, 0.8, THREE.LinearSRGBColorSpace) : new THREE.Color().setRGB(0.26, 0.33, 0.16, THREE.LinearSRGBColorSpace), 0);
        renderer.clear();
        renderer.render(scene, cam);
        scene.remove(m);
      });
      rt.viewport.set(0, 0, W, H); rt.scissorTest = false;
    });
    renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(cc, ca);
    mat.dispose();

    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(this.count * 4), b = new Float32Array(this.count * 2), t = this.trees;
    for (let i = 0; i < this.count; i++) {
      a[i * 4] = t[i * 6]; a[i * 4 + 1] = t[i * 6 + 1]; a[i * 4 + 2] = t[i * 6 + 2]; a[i * 4 + 3] = t[i * 6 + 4];
      b[i * 2] = t[i * 6 + 3]; b[i * 2 + 1] = t[i * 6 + 5];
    }
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('aTree', new THREE.InstancedBufferAttribute(b, 2));
    g.instanceCount = this.count;
    const n = SPECIES_KEYS.length;
    this.impMat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...V, uAlb: { value: rts[0].texture }, uNor: { value: rts[1].texture }, uDim: { value: dims }, uD: { value: new THREE.Vector2(this.q.D1 - 14, this.q.D1) } },
      side: THREE.DoubleSide, alphaToCoverage: true,
      vertexShader: /* glsl */ `${GLSL_COMMON}
        attribute vec4 aPos; attribute vec2 aTree; uniform vec3 uEye; uniform vec4 uDim[${n}]; uniform vec2 uD;
        varying vec2 vU; varying vec3 vWPos, vR, vF; varying float vT, vD, vH;
        void main(){
          vD = distance(aPos.xz, uEye.xz);
          if (vD < uD.x) { gl_Position = vec4(0.0, 0.0, -9.0, 1.0); return; }
          vec4 dm = uDim[int(aTree.x + 0.5)];
          vec3 f = uEye - aPos.xyz; f.y = 0.0; f = normalize(f);
          vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
          float flip = aTree.y > 0.5 ? 1.0 : -1.0;
          float s = aPos.w;
          vec3 up = vec3(0.0, 1.0, 0.0);
          vec3 w = aPos.xyz + r * position.x * dm.x * s + up * mix(dm.y, dm.z, position.y) * s;
          float sway = sin(uTime * 1.25 + aPos.x * 0.11 + aPos.z * 0.07) * 0.10 * position.y; w += r * sway;
          vWPos = w; vR = r * flip; vF = f; vT = fract(aTree.y * 7.31); vH = position.y;
          vU = vec2((floor(aTree.x + 0.5) + clamp(position.x * flip * 0.5 + 0.5, 0.004, 0.996)) / ${n}.0, position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}
        uniform sampler2D uAlb, uNor; uniform vec2 uD;
        varying vec2 vU; varying vec3 vWPos, vR, vF; varying float vT, vD, vH;
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main(){
          vec4 t = texture2D(uAlb, vU);
          vec2 mt = vU * vec2(4096.0, 2048.0); float ml = max(0.0, 0.5 * log2(max(dot(dFdx(mt), dFdx(mt)), dot(dFdy(mt), dFdy(mt)))));
          float al = t.a * (1.0 + ml * 0.22);
          float aa = smoothstep(0.42, 0.42 + max(fwidth(al), 0.06), al);
          if (aa <= 0.0) discard;
          if (ign(gl_FragCoord.xy) >= smoothstep(uD.x, uD.y, vD)) discard;
          vec3 nn = texture2D(uNor, vU).xyz * 2.0 - 1.0;
          vec3 N = normalize(vR * nn.x + vec3(0.0, 1.0, 0.0) * nn.y + vF * max(nn.z, 0.12));
          vec3 alb = t.rgb * t.rgb * mix(vec3(0.78, 0.86, 0.72), vec3(1.16, 1.10, 0.92), vT);
          float nl = clamp(dot(N, uSunDir) * 0.72 + 0.28, 0.0, 1.0);
          vec3 rd = normalize(vWPos - cameraPosition);
          nl += 0.85 * pow(max(dot(rd, uSunDir), 0.0), 4.0) * clamp(0.6 - 0.4 * dot(N, uSunDir), 0.0, 1.0);
          float ao = mix(0.5, 1.0, smoothstep(0.1, 0.75, vH));
          vec3 amb = mix(uGndAmb, uSkyAmb, N.y * 0.5 + 0.5);
          vec3 col = alb * 0.31831 * (uSunCol * nl * bakedSun(vWPos) * mix(0.72, 1.0, vH) + amb) * ao;
          gl_FragColor = vec4(aerial(col, vWPos), aa);
        }`,
    });
    const m = new THREE.Mesh(g, this.impMat);
    m.frustumCulled = false;
    this.far.add(m);
    this.impostors = m;
  }

  buildPlants() {
    const R = this.q.plants;
    const mat = foliageMaterial(this.atlas, [0, 0, R - 16, R], { vertex: `
      #ifdef USE_INSTANCING
      { vec3 o2 = instanceMatrix[3].xyz; vec2 dv = o2.xz - uPlayer.xz; float dl = length(dv);
        float pu = smoothstep(1.5, 0.2, dl) * step(abs(o2.y - uPlayer.y), 1.6) * smoothstep(0.0, 1.0, position.y + 0.1);
        transformed.y *= 1.0 - 0.45 * pu; transformed.xz += (dv / max(dl, 0.01)) * 0.3 * pu; }
      #endif` });
    const depth = foliageDepth(this.atlas);
    this.plantKeys = Object.keys(PLANTS);
    this.plantMeshes = this.plantKeys.map((k) => {
      const m = new THREE.InstancedMesh(PLANTS[k](), mat, 2400);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2400 * 3), 3);
      m.customDepthMaterial = depth; m.castShadow = k === 'banana' || k === 'shrub' || k === 'taro' || k === 'fern'; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      this.group.add(m); return m;
    });
    this.plantCache = new Map();
  }

  plantCell(ci, cj) {
    const key = ci + cj * 4096;
    let c = this.plantCache.get(key);
    if (c) return c;
    if (this.plantCache.size > 900) this.plantCache.clear();
    c = [];
    const { data } = this, K = Object.fromEntries(this.plantKeys.map((k, i) => [k, i])), S = 16, n = 46;
    for (let i = 0; i < n; i++) {
      const a = hash2(ci * 73 + i, cj, 11), b = hash2(ci * 73 + i, cj, 12), r = hash2(ci * 73 + i, cj, 13), s = hash2(ci * 73 + i, cj, 14);
      const x = (ci + a) * S, z = (cj + b) * S;
      if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue;
      const h = data.height(x, z), wl = data.waterLevel(x, z), up = h - wl;
      if (up < -0.5 || data.bio(x, z, 3) > 0.18) continue;
      const sl = data.slope(x, z); if (sl > 1.15) continue;
      const f = data.bio(x, z, 0), g = data.bio(x, z, 1), sand = data.bio(x, z, 2);
      if (Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r - 1 || data.nearNest(x, z, 3.2)) continue;
      if (Math.abs(z - TOWN.z - TOWN.pier.z) < 5.5 && x > TOWN.x + TOWN.pier.x0 - 3 && x < TOWN.x + TOWN.pier.x0 + TOWN.pier.len + 5) continue; // keep the pier clear
      let k = -1;
      const patchy = this.noise.n(x / 19, z / 19);
      if (up < 0.55) { if (r < 0.34 && patchy > 0.05 && z < 900) k = K.reed; }
      else if (sand > 0.5) { if (r < 0.03) k = K.shrub; }
      else if (f > 0.3) {
        if (r < 0.72 * f) { const q = s * 0.7 + patchy * 0.35 + 0.15; k = q < 0.3 ? K.fern : q < 0.5 ? K.taro : q < 0.74 ? K.shrub : q < 0.80 ? K.banana : K.fern; }
      } else if (g > 0.35) { if (r < 0.3 * g) k = s < 0.8 ? K.tuft : K.flower; }
      else if (r < 0.16) k = s < 0.45 ? K.tuft : s < 0.8 ? K.flower : K.shrub;
      if (k < 0) continue;
      const sc = (0.75 + s * 0.65) * (k === K.banana ? 1.25 : k === K.fern ? 1.2 : 1);
      const t = 0.8 + hash2(i, ci ^ cj, 15) * 0.4;
      const gold = k === K.tuft ? g : 0;
      c.push([k, x, h - 0.03, z, sc, a * 6.28, t * lerp(1, 1.9, gold), t * lerp(1, 1.25, gold), t * lerp(0.9, 0.62, gold)]);
    }
    this.plantCache.set(key, c);
    return c;
  }

  buildRocks() {
    const mat = patch(new THREE.MeshLambertMaterial(), {
      extra: { ...V, uLod: { value: new THREE.Vector4(0, 0, 190, 220) } },
      vertexPars: 'varying vec3 vWN; varying float vInst; uniform vec3 uEye;',
      vertex: 'vWN = mat3(instanceMatrix) * normal; vInst = distance(instanceMatrix[3].xyz, uEye);',
      fragPars: DITHER + 'varying vec3 vWN;',
      diffuse: /* glsl */ `lodDither();
        vec3 rn = normalize(vWN); vec3 w = abs(rn); w /= w.x + w.y + w.z;
        vec4 a = texture2D(uNoiseTex, vWPos.zy * 0.33) * w.x + texture2D(uNoiseTex, vWPos.xz * 0.33) * w.y + texture2D(uNoiseTex, vWPos.xy * 0.33) * w.z;
        vec4 b = texture2D(uNoiseTex, vWPos.xz * 0.9 + vWPos.y * 0.5);
        vec3 c = mix(vec3(0.17, 0.165, 0.15), vec3(0.42, 0.40, 0.35), a.r) * (0.6 + 0.5 * a.b + 0.4 * (b.a - 0.5));
        c = mix(c, vec3(0.085, 0.14, 0.03) * (0.5 + b.r), smoothstep(0.35, 0.8, rn.y + (a.g - 0.5) * 0.9) * 0.85);
        diffuseColor.rgb = c * (0.55 + 0.45 * smoothstep(-0.6, 0.5, rn.y));`,
    });
    const n = new Noise(9);
    this.rockMeshes = [0, 1, 2].map((k) => {
      const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const a = n.n(v.x * 1.3 + k * 9, v.y * 1.3 + v.z * 1.7), b = Math.abs(n.n(v.x * 3 + v.z * 2, v.y * 3 + k * 5));
        v.multiplyScalar(1 + 0.3 * a - 0.22 * b); v.y *= 0.72;
        for (const [nx, ny, nz, d] of [[0.7, 0.5, 0.5, 0.72], [-0.6, 0.6, 0.52, 0.66], [0.1, 0.5, -0.86, 0.7]]) { const q = v.x * nx + v.y * ny + v.z * nz - d; if (q > 0) v.addScaledVector(new THREE.Vector3(nx, ny, nz), -q * 0.85); }
        p.setXYZ(i, v.x, v.y, v.z);
      }
      // weld normals
      const m = new Map(); g.computeVertexNormals(); const N = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join(); const e = m.get(key) || [0, 0, 0]; e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); m.set(key, e); }
      for (let i = 0; i < p.count; i++) { const e = m.get([p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(3)).join()), l = Math.hypot(...e); N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); }
      const mesh = new THREE.InstancedMesh(g, mat, 500); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      this.group.add(mesh); return mesh;
    });
  }

  buildGrass() {
    const N = this.q.grassN, R = this.q.grassR, cell = (2 * R) / N;
    const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
    // one instance = a tuft of blades; x carries the blade id, y height fraction, z side
    const BL = 4, SEG = 3;
    for (let b = 0; b < BL; b++) for (let s = 0; s <= SEG; s++) { const o = pos.length / 3; if (s < SEG) { pos.push(b, s / SEG, -1, b, s / SEG, 1); if (s < SEG - 1) idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); else idx.push(o, o + 1, o + 2); } else pos.push(b, 1, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    // index order from the centre outwards is not needed: every tuft is placed by gl_InstanceID
    const ids = new Float32Array(N * N); for (let i = 0; i < ids.length; i++) ids[i] = i;
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
    g.instanceCount = N * N;
    const mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
      extra: V,
      vertexPars: /* glsl */ `attribute float aId; uniform vec3 uEye; varying vec3 vTint; varying float vTip; varying vec3 vGN;
        vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }`,
      vertex: /* glsl */ `
        vec2 gi = vec2(mod(aId, ${N}.0), floor(aId / ${N}.0));
        vec2 c0 = floor(uEye.xz / ${cell.toFixed(5)});
        vec2 cellId = c0 + mod(gi - c0, ${N}.0) - ${N / 2}.0;
        vec2 h1 = h22(mod(cellId, 4096.0)), h2 = h22(mod(cellId, 4096.0) + 91.7 + position.x * 13.0);
        vec2 gp = (cellId + h1 + (h2 - 0.5) * 0.9) * ${cell.toFixed(5)};
        float gd = distance(gp, uEye.xz);
        vec2 guv = mapUv(gp);
        vec4 gb = textureLod(uBiomeTex, guv, 0.0), gn = textureLod(uNormalTex, guv, 0.0);
        vGN = groundNormal(gn, gp);
        float gy = groundHeight(gp);
        float patchN = textureLod(uNoiseTex, gp * 0.017, 0.0).r, patchF = textureLod(uNoiseTex, gp * 0.11, 0.0).g;
        float dens = smoothstep(0.50, 0.15, gb.a) * smoothstep(0.55, 0.25, gb.b) * smoothstep(0.64, 0.76, vGN.y) * step(0.45, gy);
        dens *= mix(1.0, smoothstep(0.50, 0.66, patchF) * 0.55, smoothstep(0.35, 0.8, gb.r));
        dens *= 1.0 - smoothstep(${(R * 0.62).toFixed(1)}, ${(R * 0.98).toFixed(1)}, gd);
        dens *= pitGrass(gp);
        float keep = step(h2.x, dens);
        float gh = mix(0.20, 0.56, smoothstep(0.3, 0.75, patchN)) * (0.55 + 0.75 * h2.y);
        gh = mix(gh, gh * 1.25 + 0.16, gb.g) * keep * (1.0 - 0.5 * smoothstep(0.05, 0.15, gb.a));
        float ang = h2.y * 6.283 + position.x * 1.7;
        vec2 dir = vec2(cos(ang), sin(ang)), side2 = vec2(-dir.y, dir.x);
        float t = position.y;
        float wid = mix(0.013, 0.021, h1.x) * (1.0 + gd * 0.055) * (1.0 - t * 0.55);
        float gust = textureLod(uNoiseTex, gp * 0.012 - uDrift * 0.05, 0.0).r;
        vec2 lean = dir * (0.18 + 0.38 * h1.y) + uWind.xy * ((gust - 0.42) * (0.75 + 0.75 * uWind.z) + 0.16 * uWind.z) + 0.05 * sin(uTime * 3.1 + gp.x * 2.0 + h1 * 6.0);
        vec2 away = gp - uPlayer.xz; float al = length(away);
        float press = smoothstep(0.85, 0.15, al) * step(abs(gy - uPlayer.y), 1.0);
        lean = mix(lean, away / max(al, 0.01) * 1.3, press * 0.85); gh *= 1.0 - 0.45 * press;
        vec2 off = lean * t * t * gh + side2 * position.z * wid;
        transformed = vec3(gp.x + off.x, gy + gh * t * (1.0 - 0.22 * dot(lean, lean) * t) - 0.02, gp.y + off.y);
        if (keep < 0.5) transformed = vec3(uEye.x, -500.0, uEye.z);
        vTint = grassTint(gp, gb) * (0.85 + 0.4 * h1.x); vTip = t;`,
      fragPars: 'varying vec3 vTint; varying float vTip; varying vec3 vGN;',
      diffuse: 'diffuseColor.rgb = vTint * mix(0.42, 1.65, vTip) + vec3(0.05, 0.045, 0.0) * vTip * vTip;',
      normal: 'normal = normalize((viewMatrix * vec4(normalize(vGN + vec3(0.0, 0.25, 0.0)), 0.0)).xyz);',
      lights: 'float dotNL = saturate(dot(geometryNormal, directLight.direction)) + 0.9 * vTip * pow(saturate(dot(-geometryViewDir, directLight.direction)), 3.0);',
    });
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.grass = new THREE.Mesh(g, mat);
    this.grass.frustumCulled = false; this.grass.receiveShadow = true;
    this.group.add(this.grass);
  }

  /** Undergrowth makes way. key: who asks for it, list: where. */
  clear(key, list) { this.patches[key] = list; this.bare = Object.values(this.patches).flat(); this.last.set(1e9, 0, 0); }
  update(eye, focus) {
    V.uEye.value.copy(eye);
    if (this.last.distanceToSquared(focus) < 16) return;
    this.last.copy(focus);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const { D0, D1 } = this.q;
    const counts = this.treeMeshes.map(() => [0, 0]);
    const put = (mesh, i, x, y, z, sx, sy, rot, r, g, b) => {
      M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, rot), S.set(sx, sy, sx)); M.toArray(mesh.instanceMatrix.array, i * 16);
      if (mesh.instanceColor) { const c = mesh.instanceColor.array; c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
    };
    this.near(focus.x, focus.z, D1 + 12, (x, y, z, sp, sc, rnd) => {
      const d = Math.hypot(x - focus.x, z - focus.z), t = (rnd * 7.31) % 1;
      const r = lerp(0.78, 1.16, t), g = lerp(0.86, 1.1, t), b = lerp(0.72, 0.92, t);
      for (const lod of [0, 1]) {
        if (lod === 0 ? d > D0 + 12 : d < D0 - 20) continue;
        const m = this.treeMeshes[sp][lod];
        if (counts[sp][lod] >= m.instanceMatrix.count) continue;
        put(m, counts[sp][lod]++, x, y, z, sc, sc, rnd * 6.283, r, g, b);
      }
    });
    const flush = (m, n) => {
      m.count = n; m.visible = n > 0;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; }
    };
    this.treeMeshes.forEach((ms, i) => ms.forEach((m, l) => flush(m, counts[i][l])));
    // undergrowth
    const R = this.q.plants + 6, pc = this.plantMeshes.map(() => 0);
    for (let j = Math.floor((focus.z - R) / 16); j <= Math.floor((focus.z + R) / 16); j++) for (let i = Math.floor((focus.x - R) / 16); i <= Math.floor((focus.x + R) / 16); i++) {
      for (const p of this.plantCell(i, j)) {
        if ((p[1] - focus.x) ** 2 + (p[3] - focus.z) ** 2 > R * R || pc[p[0]] >= 2400 || this.bare.some((b) => (p[1] - b.x) ** 2 + (p[3] - b.z) ** 2 < b.r * b.r)) continue;
        put(this.plantMeshes[p[0]], pc[p[0]]++, p[1], p[2], p[3], p[4], p[4], p[5], p[6], p[7], p[8]);
      }
    }
    this.plantMeshes.forEach((m, i) => flush(m, pc[i]));
    const rc = [0, 0, 0];
    for (const r of this.rocks) {
      if ((r[0] - focus.x) ** 2 + (r[2] - focus.z) ** 2 > 225 * 225 || rc[r[4]] >= 500 || this.bare.some((b) => (r[0] - b.x) ** 2 + (r[2] - b.z) ** 2 < b.r * b.r)) continue;
      put(this.rockMeshes[r[4]], rc[r[4]]++, r[0], r[1] + r[3] * 0.12, r[2], r[3], r[3] * 0.95, r[0] * 7.7);
    }
    this.rockMeshes.forEach((m, i) => flush(m, rc[i]));
  }
}
