// The crafting bench: a small scene of its own with a stone mortar, drawn on its own canvas inside the menu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tint, mix } from '../world/gatherables.js';
import { ITEM } from '../world/items.js';
import { piece } from '../player/basket.js';
import { pouch, dozePouch, band, bow } from './bait.js';
import { dust, shell, strap } from './smokeball.js';
import { madeGeometry } from './made.js';
import { digger, igniter, knife } from '../player/blades.js';
import { Net } from './net.js';
import { Nut } from './nut.js';
import { Loom } from './loom.js';
import { Stove } from './stove.js';
import { Still } from './still.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const grain = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const out = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const SIZE = 9, REST = 0.52; // the bait is built life-size and shown this much larger
// camera position and target for each part of the work
const VIEW = { pick: [[1.5, 3.9, 6.9], [1.15, 0.42, 0]], toss: [[-0.5, 3.6, 5.5], [-0.35, 0.75, 0]], mash: [[0, 3.4, 4.7], [0, 0.8, 0]], wrap: [[0, 2.3, 4.1], [0, 0.62, 0]], tie: [[0, 1.9, 3.5], [0, 0.72, 0]], done: [[0, 2.5, 5.4], [0, 1.12, 0]],
  lay: [[0, 4.3, 4.1], [0, 0.1, 0.1]], net: [[0, 3.8, 3.5], [0, 0.1, 0.1]], roll: [[0, 3.0, 4.0], [0, 0.3, 0.1]], rolled: [[0, 2.1, 4.1], [0, 0.72, 0.1]], rolls: [[0, 2.6, 5.5], [0, 0.95, 0.1]],
  split: [[0.5, 2.9, 5.0], [0, 0.85, 0]], scoop: [[0, 3.5, 4.1], [0, 0.35, 0.1]], string: [[0, 2.5, 4.6], [0, 0.72, 0]], wind: [[0, 2.0, 4.0], [0, 0.75, 0]],
  cross: [[0, 4.0, 4.3], [0, 0.15, 0.1]], spin: [[0, 4.1, 3.5], [0, 0.12, 0.1]], weft: [[0, 4.5, 3.3], [0, 0.12, 0.1]],
  steep: [[-0.9, 3.1, 5.7], [-0.65, 1.1, 0]], kindle: [[-0.3, 2.1, 4.7], [-0.25, 1.0, -0.1]], whirl: [[-0.3, 2.7, 4.6], [-0.3, 1.25, -0.1]], decant: [[0.45, 2.5, 6.3], [0.35, 1.22, 0.2]], brewed: [[1.1, 1.9, 4.4], [0.95, 0.72, 0.5]],
  pour: [[-0.2, 3.9, 5.0], [0, 0.95, -0.2]], stir: [[0, 3.8, 3.9], [0, 1.0, -0.4]], press: [[0, 2.7, 5.0], [0, 0.55, 0.9]], drop: [[0, 3.2, 4.9], [0, 0.6, 0.9]], chop: [[0, 3.6, 4.9], [0, 0.35, 0.8]], thread: [[0.1, 3.0, 5.4], [0.1, 0.6, 0.8]], grill: [[0, 3.4, 4.0], [0, 0.85, -0.5]], fan: [[0, 3.1, 4.9], [0, 0.85, -0.1]], open: [[0.3, 3.0, 5.9], [0, 0.85, 0.8]] };

/** Insert points so a stone profile carries fine speckle. */
const fine = (pts) => pts.flatMap(([x, y], i) => { const q = pts[i + 1]; if (!q) return [[x, y]]; const n = Math.max(1, Math.round(Math.hypot(q[0] - x, q[1] - y) / 0.035)); return Array.from({ length: n }, (_, k) => [lerp(x, q[0], k / n), lerp(y, q[1], k / n)]); });
const _geo = {}, berryGeo = (id) => (_geo[id] ||= mergeGeometries(piece(id)));

/** Tools of the ankle pouch: the model, where the picture is taken from, what it looks at, and the tilt. */
const pair = (id) => { const [l, r] = igniter(id); return l ? mergeGeometries([l.clone().rotateZ(0.5).translate(0.03, 0.0, 0), r.clone().translate(-0.032, 0.0, 0.01)]) : r; };
const TOOL = { knife: [knife, [0.52, -0.02, 0.26], [0, -0.085, 0], -0.75], digger: [digger, [0.75, -0.9, 1.35], [0, -1.02, 0.02], 0.62], fire: [pair, [0.1, 0.06, 0.42], [0, -0.012, 0], 0.1] };
export class Bench {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = (this.scene = new THREE.Scene()); s.fog = new THREE.Fog(0x1a130b, 7.5, 13.5); this.camera = new THREE.PerspectiveCamera(32, 2, 0.1, 40); this.eye = V(...VIEW.pick[0]); this.aim = V(...VIEW.pick[1]); this.view = 'pick';
    const sun = new THREE.DirectionalLight(0xffe2b4, 3.6); sun.position.set(-3.2, 6, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 14 }); sun.shadow.radius = 4; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0006;
    const rim = new THREE.PointLight(0xff9a4a, 26, 14); rim.position.set(3.4, 2.6, -3); s.add(sun, rim, new THREE.HemisphereLight(0xcfe0ff, 0x6a4a28, 1.25));
    const mat = (rough) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, side: THREE.DoubleSide }); this.mat = mat(0.72); this.wet = mat(0.28); this.rock = mat(0.85);
    const add = (g, m, parent = s, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }; this.add = add;
    // plank table with a woven mat
    const planks = []; for (let i = 0; i < 12; i++) { const g = new THREE.BoxGeometry(1.14, 0.2, 18, 1, 1, 60); planks.push(tint(g.translate((i - 5.5) * 1.17, -0.13, 0), (x, y, z) => mix('#4a2e18', '#8a5c34', 0.3 + 0.35 * grain(i, 1, 2) + 0.18 * Math.sin(z * 1.3 + i * 4) + 0.12 * Math.sin(x * 40 + z * 0.8)))); } add(mergeGeometries(planks), this.mat, s, false);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const h = (i + j) % 2, t = 0.82 + 0.18 * grain(i, j, 3); x.fillStyle = `rgb(${(h ? 206 : 178) * t},${(h ? 168 : 138) * t},${(h ? 104 : 80) * t})`; x.fillRect(i * 16, j * 16, 16, 16); x.fillStyle = 'rgba(60,34,10,.35)'; if (h) x.fillRect(i * 16, j * 16, 16, 2); else x.fillRect(i * 16, j * 16, 2, 16); }
    const mt = new THREE.CanvasTexture(c); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(7, 4); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 8; const mg = new THREE.BoxGeometry(6.6, 0.05, 3.9); const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ map: mt, roughness: 0.9 })); mm.position.set(0, -0.005, 0); mm.receiveShadow = true; s.add(mm);
    const leaf = new THREE.PlaneGeometry(2.1, 1.25, 30, 12), lp = leaf.attributes.position; for (let i = 0; i < lp.count; i++) { const u = lp.getX(i) / 1.05, w = Math.sqrt(Math.max(0, 1 - u ** 4)) * (0.82 + 0.05 * Math.sin(u * 23)), y = lp.getY(i) * w; lp.setXYZ(i, lp.getX(i), 0.05 + 0.13 * y * y + 0.05 * u * u, -y); } leaf.computeVertexNormals();
    const lm = add(tint(leaf, (X, y, z) => (Math.abs(z) < 0.03 ? '#c3d67c' : mix('#35702a', '#6fa63e', 0.5 + 0.5 * Math.sin(X * 46 + Math.abs(z) * 24)))), this.mat); lm.position.set(-2.15, 0, 0.35); lm.rotation.y = 0.35;
    // mortar, pestle, coil of vine
    const stone = (a, b) => (X, y, z) => mix(a, b, grain(X, y, z) * 0.62 + y * 0.16);
    this.mortar = new THREE.Group(); s.add(this.mortar); add(tint(lathe(fine([[0, 0], [0.7, 0], [0.76, 0.08], [0.62, 0.2], [0.68, 0.38], [0.94, 0.92], [0.98, 1.06], [0.93, 1.12], [0.83, 1.1], [0.72, 0.76], [0.46, 0.46], [0, 0.38]]), 110), stone('#55524c', '#a39c8e')), this.rock, this.mortar);
    const pg = new THREE.IcosahedronGeometry(0.66, 5), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const a = pp.getX(i), b = pp.getY(i), d = pp.getZ(i), k = 1 + 0.05 * Math.sin(a * 11 + d * 5) * Math.sin(d * 13 + b * 3); pp.setXYZ(i, a * k, b * 0.34 * k, d * k); } pg.computeVertexNormals(); this.pulp = add(tint(pg, () => '#ffffff'), this.wet.clone(), this.mortar); this.pulp.position.y = 0.55;
    this.pestle = add(tint(lathe(fine([[0, 0], [0.16, 0.02], [0.235, 0.12], [0.235, 0.3], [0.17, 0.55], [0.14, 1.1], [0.165, 1.55], [0.16, 1.72], [0.09, 1.8], [0, 1.81]]), 48), stone('#4b4844', '#8f897d')), this.rock);
    this.coil = new THREE.Group(); s.add(this.coil); this.coils = [0, 1].map((i) => { const o = add(berryGeo('thao'), this.mat, this.coil); o.scale.setScalar(8.5); o.position.set(i * 0.16, 0.2 + i * 0.3, i * -0.1); o.rotation.y = i * 2.2; return o; }); this.coil.position.set(2.2, 0, 0.55);
    // the bait being wrapped
    this.bundle = new THREE.Group(); s.add(this.bundle); this.body = add(pouch('mao'), this.mat, this.bundle); this.bands = [0, 1, 2, 3].map((i) => add(band(i), this.mat, this.bundle)); this.turns = this.bands.map((o) => o.geometry); this.straps = [strap(0), strap(1)]; this.bow = add(bow(), this.mat, this.bundle);
    this.berries = [0, 1, 2].map(() => add(berryGeo('mao'), this.wet)); this.prizes = [0, 1, 2].map(() => add(madeGeometry('bait', 'mao'), this.mat));
    this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.3 }), 160); this.bits.frustumCulled = false; s.add(this.bits); this.drops = []; this.next = 0; this.icons = {};
    this.herbs = [0, 1, 2].map(() => add(berryGeo('kaphrao'), this.mat)); this.lotus = [0, 1].map(() => add(berryGeo('bua'), this.mat)); this.net = new Net(this); this.nut = new Nut(this); this.loom = new Loom(this); this.stove = new Stove(this); this.still = new Still(this);
    this.reset(['mao', 'mao', 'mao']);
  }

  // --- small animation helpers
  tween(key, d, fn, done, delay = 0) { this.tw = this.tw.filter((t) => t.key !== key); this.tw.push({ key, t: -delay, d, fn, done }); }
  kick(o, v) { this.sq[o][1] += v; }
  spray(p, n, colors, { up = 3, out: o = 2, size = 0.05, life = 0.9 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = o * (0.35 + 0.65 * Math.random()); this.drops[this.next++ % 160] = { p: p.clone(), v: V(Math.cos(a) * q, up * (0.5 + 0.7 * Math.random()), Math.sin(a) * q), t: life * (0.6 + 0.6 * Math.random()), s: size * (0.5 + Math.random()), c: new THREE.Color(colors[i % colors.length]) }; } }

  /** Lay out fresh ingredients. ids: the three finds the recipe remembers. kind: the recipe's id. herb: the one that goes in besides. */
  reset(ids, kind = 'bait', herb = 'kaphrao', cook = null) {
    const brew = kind === 'small' || kind === 'long', cap = ids?.[0], off = cook || brew; if (off) ids = ['mao', 'mao', 'mao']; const net = (this.kind = kind) === 'trap', nut = kind === 'clap', dusty = kind === 'smoke', web = kind === 'web', herbs = net ? ids : [herb, herb, herb]; if (net || nut || web) ids = ['mao', 'mao', 'mao']; this.scene2 = cook ? this.stove : brew ? this.still : net ? this.net : nut ? this.nut : web ? this.loom : null; this.ids = ids; this.tw = []; this.sq = { mortar: [0, 0], bundle: [0, 0] }; this.shake = 0; this.freeze = 0; this.time = 0; this.turn = 0; this.turnT = 0; this.level = 0; this.wrapped = false; this.tied = false; this.view = 'pick'; this.drops.length = 0;
    const col = ids.reduce((c, id) => c.add(dusty ? dust(id) : new THREE.Color(ITEM[id].color)), new THREE.Color(0, 0, 0)).multiplyScalar(1 / ids.length); if (kind === 'doze') col.lerp(new THREE.Color('#5b62c8'), 0.5); this.pulp.material.roughness = dusty ? 0.95 : 0.28; this.juice = [col.getStyle(), col.clone().lerp(new THREE.Color('#fff'), 0.25).getStyle(), col.clone().multiplyScalar(0.6).getStyle()]; this.pulp.material.color.copy(col);
    this.berries.forEach((b, i) => { b.geometry = berryGeo(ids[i]); b.visible = !this.scene2; b.scale.setScalar(ids[i] === 'lin' ? 3.6 : 4.6); b.position.set(-2.55 + i * 0.44, 0.36, 0.48 - (i % 2) * 0.36 + i * 0.03); b.rotation.set(0.2 * i, i * 1.7, 0.1); });
    this.mortar.position.set(0, 0, 0); this.mortar.scale.setScalar(1); this.pulp.visible = false; this.pestleRest(); this.coils.forEach((c) => { c.visible = true; c.scale.setScalar(8.5); });
    this.lotus.forEach((o, i) => { o.visible = kind === 'doze'; o.scale.setScalar(4.6); o.position.set(-1.72 + i * 0.36, 0.3, 1.0 - i * 0.14); o.rotation.set(0.5, i * 1.3, -0.25 + i * 0.5); });
    this.herbs.forEach((h, i) => { h.visible = net || (dusty && !i); if (!h.visible) return; h.geometry = berryGeo(herbs[i]); const q = h.geometry; q.computeBoundingBox(); h.userData.s = 0.95 / q.boundingBox.getSize(V()).length() * 1.15; h.scale.setScalar(h.userData.s); h.position.set(-2.6 + i * 0.47, 0.3 + 0.05 * (i % 2), 0.62 - i * 0.2); if (dusty) h.position.set(-1.5, 0.3, 1.05); h.rotation.set(-1.15, 0.5 + i * 0.5, 0.3 * (i - 1)); });
    if (this.scene2) { this.mortar.position.set(-2.0, 0, -1.45); this.pestle.position.set(-1.88, 0.46, -1.45); this.pestle.rotation.set(0.1, 0.3, -0.24); } this.mortar.visible = this.pestle.visible = !off; if (off) this.coils.forEach((c) => (c.visible = false)); for (const o of [this.net, this.nut, this.loom, this.stove, this.still]) if (o === this.scene2) o.reset(brew ? [cap] : cook || herbs, kind); else o.hide();
    this.body.geometry = dusty ? shell(ids[0]) : kind === 'doze' ? dozePouch(ids[0]) : pouch(ids[0]); this.bands.forEach((b, i) => { b.geometry = (dusty ? this.straps : this.turns)[dusty ? i % 2 : i]; b.userData.n = b.geometry.attributes.position.count; }); this.bundle.visible = false; this.bundle.position.set(0, REST, 0); this.bands.forEach((b) => (b.visible = false)); this.bow.visible = false; this.prizes.forEach((p) => { p.visible = false; if (!off) p.geometry = madeGeometry(kind, ids[0]); });
  }
  pestleRest() { this.pestle.position.set(1.25, 0.26, -1.05); this.pestle.rotation.set(0, 0, -1.5); this.pestle.rotation.y = 0.3; }

  // --- the work, one call per key. i: how many times this step has been done so far
  work(act, i) { (this.scene2 || this)[act](i); }
  toss(i) {
    this.view = 'toss'; const go = i === 0 ? [0] : [1, 2];
    go.forEach((n, j) => {
      const b = this.berries[n], a = b.position.clone(), q = n * 2.2, e = V(Math.cos(q) * 0.25, 0.72 + n * 0.1, Math.sin(q) * 0.25), rx = b.rotation.x; this.tween('b' + n, 0.3, (k) => { b.position.lerpVectors(a, e, k); b.position.y += Math.sin(Math.PI * k) * 1.55; b.rotation.x = rx - k * 7; }, () => { this.kick('mortar', 1.6); this.onPlop?.(n); this.spray(e.clone().setY(1), 5, this.juice, { up: 1.8, out: 0.8, size: 0.03 }); }, j * 0.08);
    });
    const o = this.lotus[i]; if (o.visible) { const a = o.position.clone(), e = V(0.18 - i * 0.36, 0.82, 0.2); this.tween('lotus' + i, 0.32, (k) => { o.position.lerpVectors(a, e, k); o.position.y += Math.sin(Math.PI * k) * 1.4; o.rotation.x = 0.5 - k * 6; }, null, 0.07); }
    if (i === 1) { const p = this.pestle.position.clone(), r = this.pestle.rotation.z; this.tween('pestle', 0.3, (k) => { const e = out(k); this.pestle.position.set(lerp(p.x, 0.12, e), lerp(p.y, 2.0, e) + Math.sin(Math.PI * k) * 0.4, lerp(p.z, 0, e)); this.pestle.rotation.set(0, 0.3, lerp(r, -0.16, e)); }, null, 0.12); }
  }
  /** The pestle goes round the bowl, a quarter with every key. */
  grind(i) {
    this.view = 'mash'; const P = this.pestle, dusty = this.kind === 'smoke', at = (k) => ((dusty ? k : 2 - k) * Math.PI) / 2, lean = (a, r, y, t) => { P.position.set(Math.cos(a) * r, y, Math.sin(a) * r); P.quaternion.setFromAxisAngle(V(Math.sin(a), 0, -Math.cos(a)), t); };
    if (!i) for (const [n, b] of [...this.berries, ...this.lotus].entries()) { this.tw = this.tw.filter((t) => t.key !== (n < 3 ? 'b' + n : 'lotus' + (n - 3))); const q = n * 2.2; if (b.visible) b.position.set(Math.cos(q) * 0.27, 0.68 + n * 0.03, Math.sin(q) * 0.27); }
    const from = i ? at(i - 1) : at(0), to = at(i), p0 = P.position.clone(); this.tween('pestle', i ? 0.17 : 0.13, (k) => { const e = k * k * (3 - 2 * k); if (i) lean(lerp(from, to, e), 0.3, 0.6, 0.36); else { lean(to, 0.3, 0.6, 0.36 * k); P.position.lerpVectors(p0, P.position.clone(), k); } }, i === 3 ? () => { const p = P.position.clone(), r = P.rotation.z; this.tween('pestle', 0.22, (k) => { const e = out(k); P.position.set(lerp(p.x, 0, e), lerp(0.6, 2.3, e), lerp(p.z, 0, e)); P.rotation.set(0, 0.3, lerp(r, 0, e)); }, () => (dusty ? this.toPack() : this.toWrap())); } : null);
    const s0 = this.pulp.visible ? this.pulp.scale.x : 0.3, s1 = [0.6, 0.78, 0.9, 1][i]; this.pulp.visible = true; this.level = i + 1; this.tween('pulp', 0.22, (k) => { this.pulp.scale.setScalar(lerp(s0, s1, back(k))); this.pulp.position.y = 0.5 + 0.03 * i; });
    for (const b of [...this.berries, ...this.lotus]) if (i < 2) { const s = b.scale.x; b.scale.set(s * 0.82, s * (i ? 0.3 : 0.5), s * 0.82); b.position.y = 0.66; } else b.visible = false;
    this.kick('mortar', 2.6); this.shake = Math.max(this.shake, 0.24); this.spray(V(Math.cos(to) * 0.45, 1.0, Math.sin(to) * 0.45), 10 + i * 4, this.juice, { up: 1.7 + i * 0.25, out: 1.5, size: dusty ? 0.03 : 0.042 });
  }
  /** The dust goes into its leaves, still loose. */
  toPack() { if (this.wrapped) return; this.toWrap(); this.tween('bundle', 0.3, (k) => { this.pop = 1.34 * back(k); this.bundle.position.y = REST + 0.14 + Math.sin(Math.PI * k) * 0.6; }); const P = this.pestle, p = P.position.clone(); this.tween('clear', 0.3, (k) => { const e = out(k); this.mortar.position.set(-1.9 * e, 0, -1.25 * e); this.pulp.scale.setScalar(Math.max(0.01, 1 - k * 1.6)); P.position.set(lerp(p.x, 0, e), lerp(p.y, 2.5, e), lerp(p.z, 0, e)); P.rotation.set(0, 0.3, 0); }, () => (this.pulp.visible = false)); }
  pack(i) {
    this.toPack(); this.tw = this.tw.filter((t) => t.key !== 'clear' && t.key !== 'bundle'); this.mortar.position.set(-1.9, 0, -1.25); this.pulp.visible = false; this.view = i ? 'tie' : 'wrap'; const P = this.pestle, p = P.position.clone(), b = this.bands[i], from = i ? 1.15 : 1.34, to = i ? 1 : 1.15; P.rotation.set(0, 0.3, 0);
    this.tween('pestle', 0.085, (k) => { P.position.set(lerp(p.x, 0, k), lerp(p.y, 1.12 - i * 0.07, k * k), lerp(p.z, 0, k)); }, () => {
      this.freeze = 0.045; this.shake = 0.5 + i * 0.2; this.kick('bundle', 5.5); this.pop = to; this.bundle.position.y = REST + 0.14 * (1 - i); this.onPack?.(i); this.spray(V(0, 0.55, 0), 26 + i * 8, this.juice, { up: 1.6, out: 3.4, size: 0.034 });
      b.visible = true; b.geometry.setDrawRange(0, 0); this.tween('band' + i, 0.24, (k) => b.geometry.setDrawRange(0, Math.floor((b.userData.n * out(k)) / 3) * 3)); const q = this.pestle.position.clone(); this.tween('pestle', 0.26, (k) => { const e = out(k); P.position.set(lerp(q.x, i ? 1.6 : 0, e), lerp(q.y, i ? 0.26 : 2.3, e) + (i ? Math.sin(Math.PI * k) * 1.1 : 0), lerp(q.z, i ? -1.3 : 0, e)); P.rotation.set(0, 0.3, i ? -1.5 * e : 0); });
    }); void from; const c = this.coils[1 - i], s0 = c.scale.x, s1 = i ? 5.5 : 0.01; this.tween('coil' + i, 0.2, (k) => c.scale.setScalar(lerp(s0, s1, k)), () => (c.visible = s1 > 1)); const h = this.herbs[0]; if (h.visible) this.tween('herb0', 0.16, (k) => h.scale.setScalar(h.userData.s * (1 - k) + 0.001), () => (h.visible = false));
  }
  mash(i) {
    this.view = 'mash'; for (const n of [0, 1, 2]) { this.tw = this.tw.filter((t) => t.key !== 'b' + n); const b = this.berries[n], q = n * 2.2; b.position.set(Math.cos(q) * 0.25, 0.7 + n * 0.06, Math.sin(q) * 0.25); }
    const p = this.pestle.position.clone(), r = this.pestle.rotation.z, x = i ? -0.12 : 0.12;
    this.tween('pestle', 0.085, (k) => { this.pestle.position.set(lerp(p.x, x, k), lerp(p.y, 0.62 - i * 0.1, k * k), lerp(p.z, 0, k)); this.pestle.rotation.set(0, 0.3, lerp(r, x * -0.7, k)); }, () => {
      this.level = i + 1; this.freeze = 0.05; this.shake = 0.55 + i * 0.35; this.kick('mortar', 4.5); this.pulp.visible = true; const s0 = i ? 0.8 : 0.3, s1 = i ? 1 : 0.8; this.tween('pulp', 0.2, (k) => { const e = lerp(s0, s1, back(k)); this.pulp.scale.set(e, e, e); this.pulp.position.y = 0.5 + 0.1 * i; }); this.pulp.scale.setScalar(s0);
      this.berries.forEach((b, n) => { if (i) b.visible = false; else { b.scale.set(5.2, 2.4, 5.2); b.position.y = 0.66; b.position.x *= 1.5; b.position.z *= 1.5; } });
      this.spray(V(0, 1.02, 0), 26 + i * 12, this.juice, { up: 3.6 + i, out: 2.3, size: 0.055 }); this.onThud?.(i);
      this.tween('pestle', 0.24, (k) => { this.pestle.position.y = lerp(0.62 - i * 0.1, i ? 2.4 : 1.95, out(k)); }, i ? () => this.toWrap() : null);
    });
  }
  /** The pulp goes into its leaf and the mortar makes room. */
  toWrap() {
    if (this.wrapped) return; this.wrapped = true; this.view = 'wrap'; this.level = 2; this.tw = this.tw.filter((t) => t.key !== 'pestle'); [...this.berries, ...this.lotus].forEach((b) => (b.visible = false));
    const pp = this.pestle.position.clone(), pr = this.pestle.rotation.z; this.tween('clear', 0.32, (k) => { const e = out(k); this.mortar.position.set(-1.9 * e, 0, -1.25 * e); this.pulp.scale.setScalar(Math.max(0.01, 1 - k * 1.6)); this.pestle.position.set(lerp(pp.x, 1.5, e), lerp(pp.y, 0.26, k), lerp(pp.z, -1.3, e)); this.pestle.rotation.set(0, 0.3, lerp(pr, -1.5, e)); }, () => (this.pulp.visible = false));
    this.bundle.visible = true; this.bundle.scale.setScalar(0.01); this.tween('bundle', 0.34, (k) => { this.pop = back(k); this.bundle.position.y = REST + Math.sin(Math.PI * k) * 0.75; }, () => this.kick('bundle', 3)); this.pop = 0.01; this.onLeaf?.();
  }
  wrap(i) {
    this.toWrap(); this.view = i > 2 ? 'tie' : 'wrap'; const b = this.bands[i], dir = i % 2 ? 1 : -1; b.visible = true; b.geometry.setDrawRange(0, 0);
    this.turnT += dir * 1.15; this.kick('bundle', 2.4); this.tween('band' + i, 0.2, (k) => { b.geometry.setDrawRange(0, Math.floor((b.userData.n * out(k)) / 3) * 3); b.scale.setScalar(lerp(1.75, 1, out(k))); }, () => { this.shake = Math.max(this.shake, 0.22); this.spray(V(0, REST, 0.4), 6, ['#c2cf6a', '#8fa548', '#e8d48a'], { up: 1.8, out: 1.6, size: 0.03 }); });
    const c = this.coils[1 - (i >> 1)], s0 = c.scale.x, s1 = i % 2 ? 0.01 : 5.5; this.tween('coil' + (i >> 1), 0.2, (k) => c.scale.setScalar(lerp(s0, s1, k)), () => (c.visible = s1 > 1));
  }
  /** q: 0 loose, 1 snug, 2 tight */
  tie(q) {
    this.tied = true; this.pop = 1; this.bundle.position.y = REST; this.bow.visible = true; this.tween('bow', 0.3, (k) => this.bow.scale.setScalar(Math.max(0.01, back(k))), null); this.bow.scale.setScalar(0.01); this.kick('bundle', 3 + q * 2.5); this.turnT = Math.round(this.turnT / 6.283) * 6.283; this.shake = 0.25 + q * 0.25; this.freeze = q > 1 ? 0.07 : 0;
    this.spray(V(0, REST + 0.5, 0.25), 8 + q * 22, q ? ['#ffd873', '#fff1c0', '#f0a53c'] : ['#8fa548'], { up: 2.4 + q, out: 1.4 + q * 0.7, size: 0.035 + q * 0.006, life: 1.1 });
  }
  finish(n) {
    if (this.scene2) { this.scene2.finish(n); return; }
    this.view = 'done'; const X = [[0], [-0.68, 0.68], [0, -1.25, 1.25]][n - 1] || []; const from = this.bundle.position.clone(); this.bundle.visible = false;
    X.forEach((x, i) => { const p = this.prizes[i]; p.visible = true; p.scale.setScalar(SIZE); p.position.copy(from); this.tween('p' + i, 0.42, (k) => { p.position.set(lerp(from.x, x, out(k)), REST + 0.12 + Math.sin(Math.PI * k) * (0.75 + i * 0.12), lerp(0, 0.1, k)); p.scale.setScalar(SIZE * (i ? Math.max(0.05, back(k)) : 1)); }, () => { this.onLand?.(i); this.spray(V(x, 0.1, 0.1), 7, ['#e8c46a', '#fff1c0'], { up: 1.5, out: 1.5, size: 0.028 }); }, i * 0.13); });
  }
  wrong() { this.shake = Math.max(this.shake, 0.3); if (this.scene2) { this.scene2.slip(); return; } this.kick(this.wrapped ? 'bundle' : 'mortar', -1.2); }

  // --- frame
  update(dt) {
    this.time += dt; if (this.freeze > 0) { this.freeze -= dt; return; }
    for (const t of [...this.tw]) { if (!this.tw.includes(t)) continue; t.t += dt; if (t.t < 0) continue; const k = Math.min(1, t.t / t.d); t.fn(k); if (k >= 1) { this.tw = this.tw.filter((o) => o !== t); t.done?.(); } }
    for (const k in this.sq) { const s = this.sq[k]; for (let i = 0; i < 2; i++) { s[1] += (-s[0] * 420 - s[1] * 15) * dt * 0.5; s[0] += s[1] * dt * 0.5; } s[0] = clamp(s[0], -0.3, 0.3); }
    const m = this.sq.mortar[0], b = this.sq.bundle[0] * 1.5; this.mortar.scale.set(1 + m * 0.35, 1 - m * 0.6, 1 + m * 0.35); this.turn += (this.turnT - this.turn) * damp(13, dt); const S = SIZE * (this.pop || 1); this.bundle.scale.set(S * (1 + b * 0.5), S * (1 - b), S * (1 + b * 0.5)); this.bundle.rotation.set(0, this.turn, 0.05 * Math.sin(this.turn * 2)); this.prizes.forEach((p, i) => { p.rotation.y = Math.sin(this.time * 1.1 + i) * 0.45; });
    this.scene2?.update?.(dt); this.shake = Math.max(0, this.shake - dt * 3.4); const [e, a] = VIEW[this.view], K = damp(this.view === 'pick' ? 5 : 7, dt); this.eye.lerp(V(...e), K); this.aim.lerp(V(...a), K);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(); for (let i = 0; i < 160; i++) { const d = this.drops[i]; if (d && d.t > 0) { d.t -= dt; d.v.y -= 11 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0.05) { d.p.y = 0.05; d.v.set(d.v.x * 0.3, -d.v.y * 0.25, d.v.z * 0.3); } const k = d.s * smooth(0, 0.3, d.t); this.bits.setMatrixAt(i, M.compose(d.p, Q, P.setScalar(k))); this.bits.setColorAt(i, d.c); } else this.bits.setMatrixAt(i, M.makeScale(0, 0, 0)); } this.bits.instanceMatrix.needsUpdate = true; if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }
  render() {
    const el = this.renderer.domElement, w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const pr = Math.min(devicePixelRatio, 1.5); if (w !== this.w || h !== this.h || pr !== this.pr) { this.w = w; this.h = h; this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); }
    const c = this.camera; c.aspect = w / h; c.fov = 32; c.updateProjectionMatrix(); c.position.copy(this.eye); if (this.shake > 0) { const s = this.shake * this.shake * 0.16; c.position.x += Math.sin(this.time * 91) * s; c.position.y += Math.sin(this.time * 113 + 1) * s; } c.lookAt(this.aim); c.updateMatrixWorld(); this.renderer.render(this.scene, c);
  }
  /** Draw every part once, so nothing has to compile during a recipe. */
  warm() {
    const all = [this.pulp, this.bundle, ...this.bands, this.bow, ...this.prizes, ...this.berries, ...this.herbs, ...this.lotus]; all.forEach((o) => (o.visible = true)); this.net.warm(); this.nut.warm(); this.loom.warm(); this.stove.warm(); this.still.warm(); this.spray(V(0, 1, 0), 4, ['#fff']); this.update(0.001); this.render(); this.reset(['mao', 'mao', 'mao']); this.render();
  }
  /** Where the knot is on the canvas, in percent. */
  knot() { const v = (this.scene2?.spot ? this.scene2.spot : this.kind === 'trap' ? V(-0.1, 0.15, 0.15) : this.kind === 'clap' ? V(0, 0.72, 0) : this.kind === 'web' ? V(0, 0.2, 0.1) : V(0, REST + 0.5, 0)).project(this.camera); return [(v.x * 0.5 + 0.5) * 100, (0.5 - v.y * 0.5) * 100]; }
  /** Small picture of something finished. */
  icon(of, kind = 'bait') {
    const tool = TOOL[kind], trap = kind === 'trap', key = kind + of; if (this.icons[key]) return this.icons[key]; const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.01, 5), sun = new THREE.DirectionalLight(0xfff0d8, 3.6), r = this.renderer; sun.position.set(-1, 2, 2); s.add(new THREE.Mesh(tool ? tool[0](of) : madeGeometry(kind, of), this.mat), sun, new THREE.HemisphereLight(0xcfe4ff, 0x6b6a4a, 2)); if (tool) { c.position.set(...tool[1]); c.lookAt(...tool[2]); c.rotateZ(tool[3]); } else if (trap) { c.position.set(0.2, 0.42, 0.56); c.lookAt(0, -0.005, 0.02); c.rotateZ(-0.5); } else if (kind === 'clap') { c.position.set(0.1, 0.17, 0.42); c.lookAt(0, 0.0, 0); } else if (kind === 'web') { c.position.set(0.1, 0.1, 0.68); c.lookAt(0, -0.004, 0); } else if (kind === 'small') { c.position.set(0.04, 0.075, 0.24); c.lookAt(0, 0.037, 0); c.rotateZ(0.3); } else if (kind === 'long') { c.position.set(0.05, 0.13, 0.4); c.lookAt(0, 0.074, 0); c.rotateZ(0.62); } else { c.position.set(0.06, 0.13, 0.36); c.lookAt(0, 0.02, 0); }
    r.setPixelRatio(1); r.setSize(144, 144, false); r.render(s, c); this.icons[key] = r.domElement.toDataURL(); this.w = 0; return this.icons[key];
  }
}
