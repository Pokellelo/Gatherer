// Pitfalls: a hole dug by hand, bamboo laid across it, and a woven cover of leaves on top. People and pets walk over one, the great beast falls in.
// The ground itself is cut away by inPit() in render/shared.js; this draws what is seen inside and above the hole.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, patch, GLSL_COMMON } from '../render/shared.js';
import { itemMaterial, mix, tint } from './gatherables.js';
import { ITEM } from './items.js';
import { CAMP, HOME, PLAY, TOWN } from './layout.js';
import { clamp, clamp01, damp, hash2, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0);
export const WIDE = 2.6, DEEP = 2.9, KEEP = 3, ROUNDS = 7; // radius, depth, how many a hunter can keep at a time, rounds of work in one
const SLOTS = 4, NA = 64, POLES = 14, LEAVES = 84, BARE = 200; // BARE: seconds until grass has closed over an old one
/** Outline of the hole, the same as in inPit(): radius at angle a, measured from +x towards +z. */
const outline = (a) => 1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 7 + 2);
/** What has been done after so many rounds: radius, depth, heap of soil, bamboo, cover. */
const LEVEL = [[1.35, 0.16, 0.1, 0, 0], [2.0, 1.05, 0.5, 0, 0], [2.4, 2.05, 0.85, 0, 0], [WIDE, DEEP, 1, 0, 0], [WIDE, DEEP, 1, 0.5, 0], [WIDE, DEEP, 1, 1, 0], [WIDE, DEEP, 0.55, 1, 0.5], [WIDE, DEEP, 0.12, 1, 1]];
// Soil from outside in: share of the radius, and height. b: heap at this angle, d: depth
const SOIL = [[1.62, () => -0.1], [1.47, (b) => 0.42 * b - 0.04], [1.3, (b) => b], [1.15, (b) => 0.72 * b + 0.03], [1.05, () => 0.075], [1, () => 0.03], [0.975, (b, d) => -Math.min(0.14, d * 0.5)], ...[0.2, 0.4, 0.6, 0.8, 1].map((u) => [lerp(0.965, 0.84, u), (b, d) => -lerp(Math.min(0.14, d * 0.5), d, u)]), [0.72, (b, d) => -d - 0.03], [0.38, (b, d) => -d + 0.04], [0, (b, d) => -d]];
const LID = [1.2, 1.06, 0.93, 0.74, 0.5, 0.26, 0];

const DISSOLVE = { vertexPars: 'attribute float aK; varying float vK;', vertex: 'vK = aK;', fragPars: 'varying float vK;' };
const soilMaterial = () => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...DISSOLVE, diffuse: /* glsl */ `{
  vec4 a = texture2D(uNoiseTex, vWPos.xz * 0.43 + vWPos.y * 0.21), b = texture2D(uNoiseTex, vWPos.zx * 0.61 + vWPos.y * vec2(0.9, -1.3)), c = texture2D(uNoiseTex, vWPos.zx * 1.9 + vWPos.y * 1.3);
  float e = texture2D(uNoiseTex, vWPos.xz * 3.7 + vWPos.y * 2.9).a;
  if (vK < 0.999 && a.r * 0.4 + c.a * 0.3 + e * 0.3 > mix(0.16, 0.86, vK)) discard;
  diffuseColor.rgb *= 0.46 + 0.62 * a.r + 0.7 * (b.g - 0.4) + 0.7 * (c.a - 0.5) + 0.6 * (e - 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.25, 0.19) * (0.4 + dot(diffuseColor.rgb, vec3(2.0))), smoothstep(0.80, 0.86, texture2D(uNoiseTex, vWPos.zx * 0.93 + vWPos.y * 0.7).a)); }` });
const lidMaterial = () => patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { ...DISSOLVE, diffuse: /* glsl */ `{
  vec2 p = vWPos.xz; vec4 a = texture2D(uNoiseTex, p * 0.31), b = texture2D(uNoiseTex, p * 1.3), c = texture2D(uNoiseTex, p.yx * 0.09);
  if (a.r * 0.45 + b.a * 0.55 > mix(0.16, 0.94, vK)) discard;
  vec4 bio = texture2D(uBiomeTex, mapUv(p)); vec3 litter = mix(vec3(0.075, 0.046, 0.022), vec3(0.235, 0.15, 0.062), smoothstep(0.3, 0.68, b.r)) * (0.62 + 0.76 * a.a);
  diffuseColor.rgb = mix(litter, grassTint(p, bio) * (0.62 + 0.76 * b.a), 0.25 + 0.4 * smoothstep(0.4, 0.62, c.g)) * (0.72 + 0.5 * smoothstep(0.1, 0.5, b.b)); }` });
/** Soft brown clouds of dust, lit by the sky. */
const dustMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `${GLSL_COMMON}
    attribute vec4 aAt; attribute vec3 aHow; varying vec2 q; varying float k; varying vec3 c; varying vec3 w;
    void main() { q = position.xy; k = aHow.x; w = aAt.xyz; float s = sin(aHow.y), o = cos(aHow.y); vec4 v = viewMatrix * vec4(aAt.xyz, 1.0); v.xy += mat2(o, s, -s, o) * position.xy * aAt.w; c = mix(vec3(0.34, 0.215, 0.13), vec3(0.46, 0.34, 0.22), aHow.z) * (uSunCol * bakedSun(aAt.xyz) * 0.2 + uSkyAmb * 0.32 + uGndAmb * 0.1); gl_Position = projectionMatrix * v; }`,
  fragmentShader: /* glsl */ `${GLSL_COMMON}
    varying vec2 q; varying float k; varying vec3 c; varying vec3 w;
    void main() { float d = dot(q, q); if (d > 1.0) discard; float n = texture2D(uNoiseTex, q * 0.16 + w.xz * 0.07).r; gl_FragColor = vec4(aerial(c, w), k * (1.0 - d) * (1.0 - d) * smoothstep(0.22, 0.62, n)); }` });

const pole = () => tint(new THREE.CylinderGeometry(0.045, 0.052, 1, 8, 24), (x, y) => { const n = Math.abs(((y + 0.5) * 6) % 1 - 0.5) * 2; return mix('#a9a05a', '#5d5a2a', n > 0.93 ? 1 : 0.35 * n + 0.15 * Math.sin(y * 9)); });
/** A broad leaf lying flat, its tip along +z. */
function blade() {
  const g = new THREE.PlaneGeometry(1, 1, 2, 6).rotateX(-Math.PI / 2), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const t = q.getZ(i) + 0.5, x = q.getX(i) * 2, w = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.09)) ** 0.8 * 0.2; q.setXYZ(i, x * w, 0.05 * Math.abs(x) + 0.1 * Math.sin(t * 2.6) - 0.02, t - 0.5); }
  g.computeVertexNormals(); return tint(g, (x, y, z) => mix('#9a9a9a', '#ffffff', Math.abs(x) < 0.012 ? 1 : 0.35 + 0.35 * Math.sin(z * 40 + Math.abs(x) * 60)));
}
const LEAF = ['#4c7a2a', '#6b9136', '#3c6427', '#8a8a3a', '#7a5a2a', '#94703a', '#5c8430', '#a88a48'].map((c) => new THREE.Color(c)), EARTH = ['#4a3220', '#6b4a30', '#835a3a', '#3a2818'].map((c) => new THREE.Color(c));

/** Loose things flying about: clods, broken bamboo, leaves. */
class Loose {
  constructor(geo, mat, n, scene) { this.n = n; this.list = []; this.next = 0; const m = (this.mesh = new THREE.InstancedMesh(geo, mat, n)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; m.setColorAt(0, LEAF[0]); scene.add(m); }
  add(p, v, s, c, life, drag = 0) { this.list[this.next] = { p, v, s, c, t: life, drag, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)), w: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(drag ? 8 : 16), still: false }; this.next = (this.next + 1) % this.n; }
  update(dt, floor) {
    const M = Loose.M, S = Loose.S, Q = Loose.Q; let k = 0;
    for (const o of this.list) {
      if (!o || o.t <= 0) continue; o.t -= dt;
      if (!o.still) { o.v.y -= 15 * dt; if (o.drag) { o.v.multiplyScalar(1 - damp(o.drag, dt)); o.v.y = Math.max(o.v.y, -1.5); } o.p.addScaledVector(o.v, dt); o.q.premultiply(Q.set(o.w.x * dt * 0.5, o.w.y * dt * 0.5, o.w.z * dt * 0.5, 1).normalize()); const f = floor(o.p.x, o.p.z) + 0.03; if (o.p.y < f && o.v.y < 0) { o.p.y = f; if (o.v.y < -2.5 && !o.drag) { o.v.multiplyScalar(0.35); o.v.y *= -0.6; } else o.still = true; } }
      this.mesh.setMatrixAt(k, M.compose(o.p, o.q, S.copy(o.s).multiplyScalar(smooth(0, 0.5, o.t)))); this.mesh.setColorAt(k++, o.c);
    }
    this.mesh.count = k; this.mesh.visible = k > 0; if (k) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; } else this.list.length = this.next = 0;
  }
  static M = new THREE.Matrix4(); static S = V(); static Q = new THREE.Quaternion();
}

/** A disc of rings around the middle, drawn from above. */
function disc(rings) {
  const g = new THREE.BufferGeometry(), n = rings * NA, idx = []; for (const [k, s] of [['position', 3], ['color', 3], ['aK', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
  for (let j = 0; j < rings - 1; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + ((i + 1) % NA), c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); } g.setIndex(idx); return g;
}

export class Pits {
  constructor(world, scene) {
    this.world = world; world.pits = this; this.list = []; this.events = []; this.group = new THREE.Group(); scene.add(this.group); this.t = 0; const mat = (this.mat = itemMaterial(false)), soil = soilMaterial(), lid = lidMaterial();
    const inst = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n * SLOTS); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, LEAF[0]); this.group.add(m); return m; }; this.poles = inst(pole(), POLES); this.leaves = inst(blade(), LEAVES);
    const stick = tint(new THREE.CylinderGeometry(0.014, 0.02, 1.5, 6).translate(0, 0.6, 0), (x, y) => mix('#6a5a34', '#a89a5c', y)), cloth = new THREE.PlaneGeometry(0.42, 0.2, 8, 2).translate(0.21, 1.2, 0); { const q = cloth.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i); q.setZ(i, 0.03 * Math.sin(x * 15)); q.setY(i, q.getY(i) + (Math.abs(q.getY(i) - 1.2) > 0.05 ? (q.getY(i) > 1.2 ? -1 : 1) * x * 0.1 : 0) - x * 0.12); } cloth.computeVertexNormals(); } const flag = tint(cloth, (x) => mix('#f07a1e', '#ffb04a', x * 1.6));
    this.slots = Array.from({ length: SLOTS }, (_, i) => { const a = new THREE.Mesh(disc(SOIL.length), soil), b = new THREE.Mesh(disc(LID.length), lid), f = new THREE.Group(), c = new THREE.Mesh(flag, mat); a.castShadow = a.receiveShadow = b.receiveShadow = true; f.add(new THREE.Mesh(stick, mat), c); f.children[0].castShadow = c.castShadow = true; for (const m of [a, b, f]) { m.visible = false; m.frustumCulled = false; this.group.add(m); } return { i, soil: a, lid: b, flag: f, cloth: c, used: null }; });
    this.clods = new Loose(new THREE.IcosahedronGeometry(1, 0), patch(new THREE.MeshLambertMaterial()), 160, this.group); this.sticks = new Loose(this.poles.geometry, mat, 40, this.group); this.blown = new Loose(this.leaves.geometry, mat, 90, this.group);
    const dg = new THREE.InstancedBufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); dg.setIndex([0, 1, 2, 0, 2, 3]); dg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(64 * 4), 4)); dg.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(64 * 3), 3)); this.dust = new THREE.Mesh(dg, dustMaterial()); this.dust.frustumCulled = false; this.dust.visible = false; this.dust.renderOrder = 60; this.clouds = []; this.nextCloud = 0; this.group.add(this.dust);
    // where the next one would go
    const g = new THREE.BufferGeometry(), n = 72; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n * 4 + 1) * 3), 3)); const rim = [], fill = []; for (let i = 0; i < n; i++) { const k = (i + 1) % n, [a, b, c, d] = [i, k, n + i, n + k]; if (i % 6 < 4) rim.push(a, c, b, b, c, d); fill.push(2 * n + i, 3 * n + i, 2 * n + k, 2 * n + k, 3 * n + i, 3 * n + k, 3 * n + i, 4 * n, 3 * n + k); }
    g.setIndex([...rim, ...fill]); g.addGroup(0, rim.length, 0); g.addGroup(rim.length, fill.length, 1); this.guide = new THREE.Mesh(g, [0.95, 0.17].map((opacity) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.guide.frustumCulled = false; this.guide.visible = false; this.guide.renderOrder = 79; this.group.add(this.guide);
  }

  // --- choosing a place -----------------------------------------------------------------------------
  /** A pit in front of somebody at p looking along yaw. why: what speaks against it, or ''. */
  plan(p, yaw, { nests, gather, beast }) {
    const x = p.x + Math.sin(yaw) * 3.5, z = p.z + Math.cos(yaw) * 3.5, d = this.world.data, w = this.world, near = (q, r) => Math.hypot(q.x - x, q.z - z) < r, y = d.height(x, z), rim = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [x + Math.cos(a) * WIDE, z + Math.sin(a) * WIDE]; }), hs = rim.map(([a, b]) => d.height(a, b)), mean = hs.reduce((a, b) => a + b, 0) / 12;
    let tree = ''; w.veg.near(x, z, 5, (a, b, c, sp, sc) => { const t = w.veg.trunkOf(sp) * sc; if (t && Math.hypot(a - x, c - z) < WIDE + 0.45 + t) tree = 'A tree is in the way'; }); const q = { x, y: y + 0.1, z }; let find = false; gather?.near(x, z, WIDE + 0.6, () => (find = true));
    const why = Math.max(Math.abs(x), Math.abs(z)) > PLAY - 6 ? 'The map ends here' : near(TOWN, TOWN.r + 6) ? 'Not this close to the village' : near(HOME, 34) ? 'Not beside your own house' : near(CAMP, 22) ? 'Not in the camp' : rim.some(([a, b], i) => d.waterLevel(a, b) > hs[i] - DEEP * 0.3) ? 'The ground is too wet' : Math.max(...hs) - Math.min(...hs) > 2.3 ? 'Too steep to dig' : Math.abs(mean - y) > 0.34 || Math.abs(y - p.y) > 1.7 ? 'Too uneven to dig'
      : nests.list.some((n) => near(n, 8.2)) ? 'Too close to the nest' : nests.items.some((o) => !o.held && near(o.pos, WIDE + 1)) ? 'Something lies here' : this.list.some((o) => o.state !== 'patch' && near(o, 7.5)) ? 'Another pit is too close' : this.list.some((o) => near(o, 4)) ? 'The ground is still loose here' : beast?.active && Math.hypot(beast.pos.x - x, beast.pos.z - z) < 7.5 ? 'Not under its feet' : tree || (find ? 'Something useful grows here' : rim.some(([a, b]) => w.landmarks.walkHeight(a, b) !== null) ? 'Not on a path of planks' : (w.veg.collide(q, WIDE + 0.3), w.landmarks.collide(q, WIDE + 0.3), Math.hypot(q.x - x, q.z - z) > 0.02) ? 'Something is in the way' : '');
    return { x, z, y, why };
  }
  /** Outline on the ground for a plan, or nothing. */
  preview(o) {
    this.guide.visible = !!o; if (!o) return; const q = this.guide.geometry.attributes.position, n = 72, d = this.world.data, turn = this.t * 0.25; for (const [j, k] of [1.035, 0.985, 0.985, 0.55].entries()) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn, r = WIDE * outline(a) * k, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; q.setXYZ(j * n + i, x, d.height(x, z) + 0.07, z); }
    q.setXYZ(4 * n, o.x, o.y + 0.07, o.z); q.needsUpdate = true; for (const m of this.guide.material) m.color.set(o.why ? '#ff6a4c' : '#ffe7b0');
  }

  // --- the work -------------------------------------------------------------------------------------
  /** Breaks the ground at a plan. from: where the hunter stands. Returns the pit, and in `gone` one that had to go for it. */
  dig(plan, herb, from) {
    const live = this.list.filter((o) => o.state === 'open' || o.state === 'set'); this.gone = live.length >= KEEP ? live[0] : null; if (this.gone) this.cave(this.gone);
    return this.make({ x: plan.x, z: plan.z, herb, a: Math.atan2(from.z - plan.z, from.x - plan.x), state: 'open', work: 0, t: 0 });
  }
  make({ x, z, herb, a, state, work, t }) {
    let s = this.slots.find((q) => !q.used); if (!s) { const o = this.list.find((q) => q.state === 'patch') || this.list[0]; this.remove(o); s = this.slots.find((q) => !q.used); }
    const o = { x, z, y: this.world.data.height(x, z), herb: ITEM[herb] ? herb : 'kaphrao', a, state, work, t, part: 0, lv: state === 'set' ? ROUNDS : work, seed: Math.round(x * 7 + z * 13), s, d: {}, key: '', shut: 0 }; s.used = o; this.list.push(o);
    o.poles = Array.from({ length: POLES }, (_, i) => this.lay(o, i)); o.leaves = Array.from({ length: LEAVES }, (_, i) => { const h = (k) => hash2(o.seed, i, k), q = i * 2.4 + h(1) * 0.5, r = WIDE * Math.sqrt((i + 0.4) / LEAVES) * 1.3, lx = x + Math.cos(q) * r, lz = z + Math.sin(q) * r, size = 0.42 + 0.5 * h(2); return { p: V(lx, this.world.data.height(lx, lz) + lerp(0.165, 0.03, smooth(0.96, 1.16, r / WIDE)) + 0.035 * h(3), lz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler((h(4) - 0.5) * 0.3, h(5) * TAU, (h(6) - 0.5) * 0.35, 'YXZ')), s: size, c: LEAF[Math.floor(h(7) * LEAF.length)], at: 0.06 + 0.8 * h(8) }; }); this.clear(); return o;
  }
  /** One length of bamboo: seven one way, seven across. */
  lay(o, i) {
    const l = i < 7 ? 0 : 1, k = (i % 7) - 3, h = (n) => hash2(o.seed, i, 20 + n) - 0.5, a = o.a + l * 1.5708 + h(0) * 0.14, s = k * 0.74 + h(1) * 0.12, ux = Math.cos(a), uz = Math.sin(a), L = Math.sqrt(Math.max(0.3, WIDE * WIDE - s * s)) + 0.42 + 0.3 * (h(2) + 0.5), H = (x, z) => this.world.data.height(x, z) - 0.02 + l * 0.05, e = [-1, 1].map((q) => { const x = o.x - uz * s + ux * L * q, z = o.z + ux * s + uz * L * q; return V(x, H(x, z), z); }), d = e[1].clone().sub(e[0]); let over = 0; for (let j = 1; j < 8; j++) { const m = e[0].clone().addScaledVector(d, j / 8); over = Math.max(over, m.y - H(m.x, m.z)); } for (const q of e) q.y -= over;
    return { p: e[0].clone().add(e[1]).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), len: d.length(), u: V(ux, 0, uz).multiplyScalar(l ? (h(4) < 0 ? -1 : 1) : 1), w: 0.85 + 0.35 * (h(3) + 0.5), at: ((i % 7) * 2 + l + 0.5) / POLES };
  }
  /** What the next round is: dig, frame or cover. */
  step(o) { return o.work < 3 ? 'dig' : o.work < 5 ? 'frame' : 'cover'; }
  /** A round is done. */
  forward(o) { o.work++; o.part = 0; if (o.work >= ROUNDS) { o.state = 'set'; o.t = 0; this.events.push(['set', o]); } }
  /** Where the hunter works: a point on the rim towards p, turned a little further round each round. */
  edge(o, p, turn = 0) { const a = Math.atan2(p.z - o.z, p.x - o.x) + turn, r = Math.max(o.state === 'set' ? 2.2 : 0, LEVEL[Math.min(ROUNDS, o.work + 1)][0]) * outline(a), ca = Math.cos(a), sa = Math.sin(a), x = o.x + ca * r, z = o.z + sa * r, q = { x: x + ca * 0.68, y: this.world.data.height(x, z), z: z + sa * 0.68 }, c = { ...q }; this.world.veg.collide(c, 0.3); if (turn && Math.hypot(c.x - q.x, c.z - q.z) > 0.01) return this.edge(o, p); return { x, y: q.y, z, reach: 0.68, stand: [q.x, q.z, Math.atan2(-ca, -sa)] }; }
  /** The pit whose rim the hunter stands at, facing it. */
  at(p, yaw) { for (const o of this.list) { if (o.state !== 'open' && o.state !== 'set') continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d < WIDE + 1.5 && d > 1.2 && Math.abs(p.y - o.y) < 2 && Math.cos(Math.atan2(dx, dz) - yaw) > 0.5) return o; } return null; }
  /** Taken up again, or given up. */
  cave(o) { if (o.state === 'open' || o.state === 'set' || o.state === 'sprung') { o.state = 'fill'; o.t = 0; o.from = { ...o.d }; } }
  remove(o) { this.list = this.list.filter((q) => q !== o); const s = o.s; s.used = null; s.soil.visible = s.lid.visible = s.flag.visible = false; this.clear(); }
  /** Undergrowth makes way. */
  clear() { const v = this.world.veg; v.bare = this.list.map((o) => ({ x: o.x, z: o.z, r: WIDE + 0.9 })); v.last.set(1e9, 0, 0); }

  // --- what it does ---------------------------------------------------------------------------------
  /** A finished one right under p. */
  under(p, r) { return this.list.find((o) => o.state === 'set' && Math.hypot(o.x - p.x, o.z - p.z) < r) || null; }
  /** Any that gapes open, as obstacles: [x, z, radius]. */
  gaps() { return this.list.filter((o) => this.gapes(o)).map((o) => [o.x, o.z, o.d.r]); }
  gapes(o) { return o.d.depth > 0.5 && o.d.lid < 0.9; }
  /** The cover gives way under something heavy. */
  spring(o) {
    o.state = 'sprung'; o.t = 0; const d = this.world.data, R = Math.random;
    for (const q of o.poles) for (const e of [-0.27, 0.27]) this.sticks.add(q.p.clone().addScaledVector(q.u, e * q.len), V((R() - 0.5) * 2.5, 1 + R() * 2.2, (R() - 0.5) * 2.5), V(q.w, q.len * (0.3 + 0.15 * R()), q.w), Pits.WHITE, 2.5 + R() * 2);
    for (const q of o.leaves) { const a = Math.atan2(q.p.z - o.z, q.p.x - o.x); this.blown.add(q.p.clone(), V(Math.cos(a) * (1 + R() * 3.5), 3 + R() * 4.5, Math.sin(a) * (1 + R() * 3.5)), V(q.s, q.s, q.s), q.c, 3 + R() * 3, 1.7); }
    this.scatter(V(o.x, d.height(o.x, o.z) + 0.1, o.z), 60, { out: 4.5, up: 5.5, r: WIDE * 0.9, size: 0.07 }); this.cloud(o, 16, WIDE * 1.1, 2.2);
  }
  /** Clods of earth thrown up from around p. */
  scatter(p, n, { out = 2, up = 3, r = 0.3, size = 0.05, dir = null, spread = 0.5 } = {}) { const R = Math.random; for (let i = 0; i < n; i++) { const a = dir === null ? R() * TAU : dir + (R() - 0.5) * spread * 2, q = out * (0.3 + 0.7 * R()), b = R() * TAU, e = r * Math.sqrt(R()), s = size * (0.45 + R()); this.clods.add(V(p.x + Math.cos(b) * e, p.y, p.z + Math.sin(b) * e), V(Math.cos(a) * q, up * (0.5 + 0.6 * R()), Math.sin(a) * q), V(s, s * 0.8, s), EARTH[Math.floor(R() * 4)], 1.4 + R() * 1.6); } }
  /** Dust rising from a ring round o. */
  cloud(o, n, r, size) { const R = Math.random, d = this.world.data; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.5, q = r * (0.55 + 0.5 * R()), x = o.x + Math.cos(a) * q, z = o.z + Math.sin(a) * q; this.clouds[this.nextCloud++ % 64] = { p: V(x, d.height(x, z) + 0.3, z), v: V(Math.cos(a) * (0.9 + R()), 0.7 + R() * 0.9, Math.sin(a) * (0.9 + R())), s: size * (0.55 + 0.5 * R()), t: 0, T: 1.6 + R() * 1.5, a: R() * 6, w: R() - 0.5, c: R() }; } }
  /** Nobody walks into an open hole. Somebody already over one is carried to the rim in a moment. */
  collide(p, rad, who) { for (const o of this.list) { const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > 4.5 || Math.abs(dz) > 4.5 || !this.gapes(o) || Math.abs(p.y - o.y) > 1.6 || (who?.grounded && p.y > this.world.data.height(p.x, p.z) + 0.45)) continue; const d = Math.hypot(dx, dz) || 0.01, m = o.d.r * outline(Math.atan2(dz, dx)) + 0.06 + rad * 0.6; if (d >= m) continue; const k = m - d > 0.7 ? Math.min(0.14, m - d) : m - d; p.x += (dx / d) * k; p.z += (dz / d) * k; } }
  floor = (x, z) => { const h = this.world.data.height(x, z); for (const o of this.list) { const dx = x - o.x, dz = z - o.z; if (o.d.depth > 0.05 && o.d.lid < 0.9 && dx * dx + dz * dz < (o.d.r * 0.9) ** 2) return h - o.d.depth; } return h; };

  // --- looks ----------------------------------------------------------------------------------------
  /** Measures of a pit right now. */
  size(o) {
    const i = Math.min(ROUNDS - 1, Math.floor(o.lv)), k = clamp01(o.lv - i), L = LEVEL[i].map((v, j) => lerp(v, LEVEL[i + 1][j], k)), d = o.d; [d.r, d.depth, d.heap, d.frame, d.lid] = L; d.fade = 1;
    if (o.state === 'sprung') { d.r = WIDE + 0.5 * smooth(0, 0.3, o.t); d.depth = DEEP; d.heap = 0.12 + 0.3 * smooth(0, 0.4, o.t); d.frame = d.lid = 0; }
    if (o.state === 'fill') { const f = o.from, q = smooth(0, 3.2, o.t); d.r = f.r; d.depth = lerp(f.depth, -0.03, q); d.heap = lerp(f.heap, 0.05, q); d.frame = f.frame * (1 - smooth(0, 0.7, o.t)); d.lid = f.lid * (1 - smooth(0, 0.7, o.t)); }
    if (o.state === 'patch') { d.r = WIDE; d.depth = -0.03; d.heap = 0.05; d.frame = d.lid = 0; d.fade = 1 - smooth(BARE * 0.45, BARE * 0.95, o.t); } return d;
  }
  shape(o) {
    const d = this.size(o), key = [d.r, d.depth, d.heap, d.lid, d.fade].map((v) => v.toFixed(3)).join(); if (key === o.key) return; o.key = key; const H = (x, z) => this.world.data.height(x, z), s = o.s, c = new THREE.Color(), TOP = Pits.TOP, CLAY = Pits.CLAY, LOOSE = Pits.LOOSE;
    const draw = (m, rings, height, color, k) => { const g = m.geometry, P = g.attributes.position, C = g.attributes.color, K = g.attributes.aK; for (let j = 0, n = 0; j < rings.length; j++) for (let i = 0; i < NA; i++, n++) { const a = (i / NA) * TAU, h = j === rings.length - 1 ? 0 : hash2(o.seed + i, j, 3) - 0.5, r = d.r * outline(a) * (rings[j][0] ?? rings[j]), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, y = height(j, a, h); P.setXYZ(n, x, H(x, z) + y, z); if (color) { color(y, h, j); C.setXYZ(n, c.r, c.g, c.b); } K.setX(n, typeof k === 'number' ? k : k(j)); } P.needsUpdate = C.needsUpdate = K.needsUpdate = true; g.computeVertexNormals(); const Q = g.attributes.normal; for (let i = (rings.length - 1) * NA; i < rings.length * NA; i++) Q.setXYZ(i, 0, 1, 0); };
    const berm = (a) => d.heap * 0.66 * (0.16 + 0.84 * smooth(0.25, -0.75, Math.cos(a - o.a))) * (0.82 + 0.18 * Math.sin(a * 5 + o.seed) + 0.12 * Math.sin(a * 11));
    draw(s.soil, SOIL, (j, a, h) => SOIL[j][1](berm(a), d.depth) + h * (j > 6 && j < 13 ? 0.1 * Math.min(1, d.depth) : j < 4 ? 0.06 * d.heap : 0.02) + (j > 4 ? 0.045 * smooth(0.12, -0.03, d.depth) : 0), (y, h) => { const b = -y; if (b < 0.02) c.copy(LOOSE).lerp(TOP, 0.35 + h * 0.5); else c.copy(TOP).lerp(CLAY, smooth(0.3, 0.75, b + h * 0.35)).multiplyScalar(lerp(1, 0.16, smooth(0.15, 2.5, b))); }, (j) => d.fade * (j === 0 ? 0.25 : j < 5 ? lerp([1, 0.72, 0.95, 1, 1][j], 0.34, smooth(0.5, 1, d.lid)) : 1)); s.soil.visible = d.fade > 0.01;
    s.lid.visible = d.lid > 0.01; if (s.lid.visible) draw(s.lid, LID, (j, a, h) => (j > 1 ? 0.155 - 0.03 * (j === 2) + h * 0.03 : j ? 0.09 : -0.04), null, d.lid);
  }
  update(dt, focus) {
    this.t += dt; const M = new THREE.Matrix4(), S = V(), P = V(), Q = new THREE.Quaternion(); let np = 0, nl = 0; const P4 = U.uPit.value;
    for (const o of [...this.list]) {
      o.t += dt; const far = Math.hypot(focus.x - o.x, focus.z - o.z); if (o.state === 'fill' && o.t > 3.4) { o.state = 'patch'; o.t = 0; } if (o.state === 'patch' && o.t > BARE && far > 45) { this.remove(o); continue; } if (o.state === 'sprung' && o.t > 60) this.cave(o); // nobody came out of it
      const want = o.state === 'set' ? ROUNDS : Math.min(ROUNDS, o.work + 0.85 * o.part); o.lv += (want - o.lv) * damp(9, dt); if (Math.abs(want - o.lv) < 0.002) o.lv = want; this.shape(o); const d = o.d, show = far < 170; for (const k of ['soil', 'lid']) if (!show) o.s[k].visible = false; else if (k === 'soil') o.s.soil.visible = d.fade > 0.01; else o.s.lid.visible = d.lid > 0.01;
      const f = o.s.flag; f.visible = show && o.state === 'set'; if (f.visible) { const a = o.a + 0.55, r = WIDE + 0.42, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; f.position.set(x, this.world.data.height(x, z), z); f.scale.setScalar(smooth(0, 0.35, o.t)); o.s.cloth.rotation.y = 0.6 + 0.35 * Math.sin(this.t * 1.3 + o.x) + 0.12 * Math.sin(this.t * 4.1); }
      if (!show) continue;
      if (d.frame > 0.001) for (const q of o.poles) { const k = smooth(0, 1, (d.frame - q.at) * POLES * 0.5 + 0.5); if (k <= 0) continue; this.poles.setMatrixAt(np, M.compose(P.copy(q.p).addScaledVector(q.u, (1 - k) * 2.6).setY(q.p.y + (1 - k) * 0.6), q.q, S.set(q.w, q.len, q.w))); this.poles.setColorAt(np++, Pits.WHITE); }
      if (d.lid > 0.001) for (const q of o.leaves) { const k = clamp01((d.lid - q.at) * 7); if (k <= 0) continue; const e = 1 - (1 - k) ** 2, from = o.hand || q.p; P.lerpVectors(from, q.p, e); P.y += Math.sin(Math.PI * k) * 0.8 * (1 - k * 0.4); this.leaves.setMatrixAt(nl, M.compose(P, k < 1 ? Q.setFromAxisAngle(UP, (1 - k) * 5).multiply(q.q) : q.q, S.setScalar(q.s * smooth(0, 0.3, k)))); this.leaves.setColorAt(nl++, q.c); }
    }
    for (const [m, n] of [[this.poles, np], [this.leaves, nl]]) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    for (const s of this.slots) { const o = s.used; if (o) P4[s.i].set(o.x, o.z, o.d.r, o.state === 'patch' ? 2 + smooth(BARE * 0.4, BARE, o.t) : 0.55 * smooth(0.6, 1, o.d.lid)); else P4[s.i].set(1e6, 1e6, 0, 0); } U.uPits.value = this.list.length ? 1 : 0;
    for (const l of [this.clods, this.sticks, this.blown]) if (l.list.length) l.update(dt, this.floor);
    if (this.clouds.length) { let n = 0; const g = this.dust.geometry, A = g.attributes.aAt, B = g.attributes.aHow; for (const o of this.clouds) { if ((o.t += dt) >= o.T) continue; const k = o.t / o.T; o.v.multiplyScalar(1 - damp(1.1, dt)); o.p.addScaledVector(o.v, dt); A.setXYZW(n, o.p.x, o.p.y, o.p.z, o.s * (0.45 + 0.9 * Math.sqrt(k))); B.setXYZ(n++, 0.62 * smooth(0, 0.12, k) * (1 - smooth(0.25, 1, k)), o.a + o.w * o.t, o.c); } g.instanceCount = n; this.dust.visible = n > 0; A.needsUpdate = B.needsUpdate = true; if (!n) this.clouds.length = this.nextCloud = 0; }
  }
  /** Draws one of everything in front of somebody at p, so that nothing has to compile later. Call again with null to tidy up. */
  warm(p) {
    if (p) { const o = (this.probe = this.make({ x: p.x, z: p.z, a: 0, state: 'open', work: 6, t: 0 })); o.lv = 6.5; this.scatter(p, 2); this.cloud(p, 2, 1, 1); this.sticks.add(V(p.x, p.y + 1, p.z), V(), V(1, 1, 1), LEAF[0], 1); this.blown.add(V(p.x, p.y + 1, p.z), V(), V(1, 1, 1), LEAF[0], 1); this.preview({ ...p, why: '' }); this.update(0.016, p); o.s.flag.visible = true; }
    else { this.remove(this.probe); this.probe = null; this.preview(null); for (const l of [this.clods, this.sticks, this.blown]) { l.list.length = l.next = 0; l.mesh.visible = false; } this.clouds.length = this.nextCloud = 0; this.dust.visible = false; this.update(0.016, { x: 0, z: 0 }); }
  }

  // --- saving ---------------------------------------------------------------------------------------
  data() { const r = (v) => Math.round(v * 100) / 100; return this.list.filter((o) => o !== this.probe).map((o) => ({ x: r(o.x), z: r(o.z), a: r(o.a), herb: o.herb, work: o.work, state: o.state === 'open' || o.state === 'set' ? o.state : 'patch', t: o.state === 'patch' ? Math.round(o.t) : 0 })); }
  restore(list) { for (const o of Array.isArray(list) ? list.slice(0, SLOTS) : []) if (o && [o.x, o.z, o.a].every(Number.isFinite) && Math.max(Math.abs(o.x), Math.abs(o.z)) < PLAY && ['open', 'set', 'patch'].includes(o.state)) this.make({ x: o.x, z: o.z, a: o.a, herb: o.herb, state: o.state, work: clamp(Math.floor(+o.work || 0), 0, o.state === 'open' ? ROUNDS - 1 : ROUNDS), t: Math.max(0, +o.t || 0) }); }
  static TOP = new THREE.Color('#3b2817'); static CLAY = new THREE.Color('#96653f'); static LOOSE = new THREE.Color('#765236'); static WHITE = new THREE.Color('#ffffff');
}
