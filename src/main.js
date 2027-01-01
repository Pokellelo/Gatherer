import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './ui/style.css';
import * as THREE from 'three';
import { World } from './world/index.js';
import { Gatherables } from './world/gatherables.js';
import { ITEMS } from './world/items.js';
import { CAMP, PLAY } from './world/layout.js';
import { regionAt } from './world/worldgen.js';
import { Player } from './player/player.js';
import { FollowCamera } from './player/camera.js';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { Hud } from './ui/hud.js';
import { Post } from './render/post.js';
import { U } from './render/shared.js';
import { clamp, damp, lerp, smooth } from './core/math.js';

const QUALITY = {
  Low: { D0: 34, D1: 90, plants: 48, grassN: 190, grassR: 30, shadow: 1024, reflect: false, pr: 0.8, msaa: 2 },
  Medium: { D0: 44, D1: 125, plants: 66, grassN: 280, grassR: 40, shadow: 2048, reflect: true, pr: 1, msaa: 4 },
  High: { D0: 54, D1: 155, plants: 82, grassN: 360, grassR: 48, shadow: 3072, reflect: true, pr: 1.5, msaa: 4 },
};
const SAVE = 'gatherer-save-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } };
const save = load();
const opt = { quality: 'High', sens: 1, invert: false, follow: true, volume: 0.7, hints: true, ...save.opt };
if (!QUALITY[opt.quality]) opt.quality = 'High';
const inv = save.inv || {}, seen = new Set(save.seen || []);
const q = QUALITY[opt.quality];

const canvas = document.querySelector('#view'), bar = document.querySelector('#load .bar i'), msg = document.querySelector('#load p');
const fail = (t) => { msg.textContent = t; document.querySelector('#load .bar').remove(); };

async function boot() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch { fail('This browser could not start WebGL 2. Turn on hardware acceleration and reload.'); return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.12, 9000);
  const world = new World();
  await world.load(renderer, scene, q, (p, t) => { bar.style.transform = `scaleX(${p})`; msg.textContent = t; });
  const gather = new Gatherables(world); scene.add(gather.group); world.noReflect = [gather.group];
  const player = new Player(world); scene.add(player.model); player.basket.fill(inv); player.food = clamp(save.food ?? 100, 0, 100);
  const input = new Input(canvas), hud = new Hud(input), sound = new Sound(), cam = new FollowCamera(camera, world), post = new Post(renderer, scene, camera, q.msaa);
  hud.icons = gather.icons(renderer); hud.buildMap(world.data, world.data.gen.trailPts); input.onDevice = () => hud.device();
  const apply = () => { input.sens = opt.sens; input.invert = opt.invert; cam.follow = opt.follow; sound.setVolume(opt.volume); hud.show('hints', opt.hints); };
  apply();
  if (save.pos && Math.abs(save.pos[0]) < PLAY && Math.abs(save.pos[1]) < PLAY) player.warp(...save.pos);
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify({ opt, inv, food: player.food, seen: [...seen], pos: mode === 'title' && !save.pos ? undefined : [player.pos.x, player.pos.z, player.yaw] })); } catch { /* storage blocked */ } };

  // --- resolution: start at the preset and ease down only if the GPU struggles
  let pr = Math.min(devicePixelRatio, q.pr), scale = 1, slow = 0, fast = 0;
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(Math.round(w * pr * scale), Math.round(h * pr * scale), false); post.size(w, h, pr * scale); };
  addEventListener('resize', resize); resize();

  // --- menus
  let mode = 'title', menu = null, sel = 0, region = null, edgeT = 0, auto = 0, expo = 1, warned = 0;
  const steps = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  const rows = [
    { label: 'Resume', go: () => close() },
    { label: 'Return to camp', go: () => { player.warp(CAMP.x + 1.5, CAMP.z + 7, 0.35); cam.snap(player); close(); } },
    { label: 'Camera speed', value: () => `${Math.round(opt.sens * 100)}%`, adj: (d) => (opt.sens = clamp(Math.round((opt.sens + d * 0.1) * 10) / 10, 0.2, 3)) },
    { label: 'Invert vertical look', value: () => (opt.invert ? 'On' : 'Off'), adj: () => (opt.invert = !opt.invert) },
    { label: 'Camera drifts behind you (controller)', value: () => (opt.follow ? 'On' : 'Off'), adj: () => (opt.follow = !opt.follow) },
    { label: 'Volume', value: () => `${Math.round(opt.volume * 100)}%`, adj: (d) => (opt.volume = clamp(Math.round((opt.volume + d * 0.1) * 10) / 10, 0, 1)) },
    { label: 'Control hints', value: () => (opt.hints ? 'On' : 'Off'), adj: () => (opt.hints = !opt.hints) },
    { label: 'Graphics (reloads)', value: () => opt.quality, adj: (d) => { opt.quality = steps(Object.keys(QUALITY), opt.quality, d); persist(); location.reload(); } },
    { label: 'Fullscreen', value: () => (document.fullscreenElement ? 'On' : 'Off'), adj: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.then?.(draw, () => {}); } },
  ];
  const act = (i, click) => { sel = i; const r = rows[i]; if (r.go) r.go(); else { r.adj(1); apply(); draw(); } sound.ui(true); void click; };
  const eat = () => {
    const it = ITEMS[sel]; if (!inv[it.id]) return;
    if (player.food > 99) { hud.toast('You are full.'); sound.ui(false); return; }
    inv[it.id]--; player.eat(it); player.basket.remove(it.id, inv[it.id]); sound.eat(); draw(); persist();
  };
  const draw = () => { if (menu === 'pause') hud.drawPause(rows, sel, act); if (menu === 'pouch') hud.drawPouch(inv, sel, player.food, (i) => { sel = i; draw(); }, eat); if (menu === 'map') hud.drawMap(player.pos, player.yaw, seen); };
  const open = (m) => { if (menu) hud.show(menu, false); menu = m; sel = 0; input.menu = true; hud.show(m, true); draw(); if (document.pointerLockElement) document.exitPointerLock(); sound.ui(true); persist(); };
  const close = () => { if (!menu) return; hud.show(menu, false); menu = null; input.menu = false; sound.ui(false); if (input.device === 'kb') input.lock(); persist(); };
  hud.onDevice = () => draw();
  document.addEventListener('pointerlockchange', () => { if (!input.locked && mode === 'play' && !menu && input.device === 'kb') open('pause'); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !menu && !input.locked) input.lock(); });
  hud.el.map.classList.add('on'); hud.el.map.addEventListener('click', () => menu === 'map' && close());
  addEventListener('beforeunload', persist); document.addEventListener('visibilitychange', () => document.hidden && persist()); setInterval(persist, 15000);

  const begin = () => { mode = 'play'; hud.show('title', false); hud.show('hud', true); sound.start(); cam.snap(player); if (input.device === 'kb') input.lock(); };

  // --- per frame helpers
  const v = new THREE.Vector3(), fwd = new THREE.Vector3(), eye = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 }; };
  const surface = () => { const p = player.pos; return player.depth > 0.05 ? 'water' : world.landmarks.walkHeight(p.x, p.z) !== null ? 'wood' : world.data.bio(p.x, p.z, 2) > 0.5 ? 'sand' : world.data.bio(p.x, p.z, 3) > 0.45 ? 'dirt' : 'grass'; };

  let picked = -1;
  const gathering = () => {
    if (player.state === 'gather') {
      const n = player.node, it = ITEMS[n.k], k = player.t / it.time, whole = Math.floor(k);
      if (whole > picked) {
        picked = whole;
        if (whole > 0) { const qty = Math.random() < 0.18 ? 2 : 1, first = !(it.id in inv); inv[it.id] = (inv[it.id] || 0) + qty; for (let i = 0; i < qty; i++) player.basket.add(it.id); hud.got(it, qty, inv[it.id], first); sound.pick(it.rare); input.rumble(0.25, 0.5, 90); gather.take(n); }
        if (!n.left) { player.cancelGather(); hud.setRing(null); return; }
        sound.rustle();
      }
      const s = project(n.x, n.y + it.h + 0.5, n.z); hud.setRing(it, k - whole, s); hud.setPrompt(null); return;
    }
    hud.setRing(null);
    const can = player.state === 'move' && !player.swimming && player.grounded, n = can ? gather.target(player.pos, player.yaw) : null; player.interest = n;
    if (n) { const it = ITEMS[n.k]; hud.setPrompt(n, it, project(n.x, n.y + it.h + 0.38, n.z)); if (input.hit('gather')) { picked = -1; player.startGather(n, it); } } else hud.setPrompt(null);
  };

  const tick = (dt) => {
    U.uTime.value += dt; auto += dt; input.poll(dt);
    if (mode === 'title') {
      if (input.any) { input.flush(); begin(); return; }
      player.update(dt, { move: { x: 0, y: 0 }, hit: () => false }, player.yaw + Math.PI + 0.6 * Math.sin(auto * 0.3));
      const a = player.yaw + 0.42 + Math.sin(auto * 0.07) * 0.5, d = 3.5; const p = player.pos;
      camera.position.set(p.x + Math.sin(a) * d, p.y + 1.25, p.z + Math.cos(a) * d); camera.position.y = Math.max(camera.position.y, world.data.height(camera.position.x, camera.position.z) + 0.4);
      const sx = Math.cos(a) * -0.95, sz = -Math.sin(a) * -0.95; camera.lookAt(p.x + sx, p.y + 1.18, p.z + sz); camera.updateMatrixWorld();
    } else {
      if (menu) {
        if (input.hit('back') || input.hit('pause') || (menu !== 'pause' && input.hit(menu))) close();
        else {
          const grid = menu === 'pouch', n = grid ? ITEMS.length : rows.length, dx = (input.hit('right') ? 1 : 0) - (input.hit('left') ? 1 : 0), dy = (input.hit('down') ? 1 : 0) - (input.hit('up') ? 1 : 0);
          if (menu !== 'map' && (dx || dy)) { if (grid) sel = (sel + dx + dy * 4 + n) % n; else if (dy) sel = (sel + dy + n) % n; else if (rows[sel].adj) { rows[sel].adj(dx); apply(); } draw(); sound.ui(false); }
          if (input.hit('confirm')) { if (menu === 'pause') act(sel); else if (grid) eat(); }
        }
      } else {
        for (const m of ['pause', 'pouch', 'map']) if (input.hit(m)) { open(m); break; }
        if (input.hit('hints')) { opt.hints = !opt.hints; apply(); }
      }
      if (!menu) {
        player.update(dt, input, cam.yaw); player.hunger(dt); cam.update(dt, input, player); gathering();
        const p = player.pos, hard = smooth(2, 7, player.speed);
        for (const e of player.events) { if (e === 'step') sound.step(surface(), hard); else if (e === 'roll') sound.roll(); else if (e === 'land') { sound.land(); input.rumble(0.6, 0.3, 130); } else if (e === 'splash') sound.splash(); else if (e === 'edge' && auto > edgeT) { edgeT = auto + 5; hud.toast('The map ends here. Turn back.'); } }
        player.events.length = 0;
        const r = regionAt(p.x, p.z); if (r !== region) { region = r; const first = !seen.has(r); seen.add(r); hud.region(r, first || auto > (hud.rt || 0)); if (first) sound.region(); hud.rt = auto + 25; }
        hud.vitals(player);
        const hungry = player.food < 5 ? 2 : player.food < 30 ? 1 : 0; if (hungry > warned) hud.toast(hungry > 1 ? 'You are starving. Eat something from your pouch.' : 'Getting hungry. Open your pouch to eat.'); warned = hungry;
        const nodes = []; gather.near(p.x, p.z, 92, (n) => n.left && nodes.push(n)); hud.minimap(p, player.yaw, cam.yaw, nodes);
        const near = world.data.waterLevel(p.x, p.z) + 7 - p.y, f = world.data.bio(p.x, p.z, 0);
        sound.ambient(dt, { high: (p.y - 20) / 180, forest: f, jungle: r === 'jungle' || r === 'darklake' || r === 'ravine' ? 1 : 0, water: clamp(near / 7, 0, 1) * (p.z > 850 || r.includes('lake') || r === 'tarn' ? 1 : 0.15) });
      }
    }
    gather.update(dt, player.pos); player.basket.update(dt);
    input.flush();
  };

  const render = (dt) => {
    const p = player.pos; camera.getWorldPosition(eye); fwd.subVectors(p, eye).setY(0); if (fwd.lengthSq() < 0.01) fwd.set(0, 0, 1); fwd.normalize();
    world.veg.update(eye, p); world.updateShadow(p, fwd);
    // Eyes adapt when stepping under the canopy or into a mountain's shade.
    const bio = world.data.bio(p.x, p.z, 0), i = clamp(Math.round((p.x + 2048) / 2), 0, 2048) + clamp(Math.round((p.z + 2048) / 2), 0, 2048) * 2049, sun = world.data.normal[i * 4 + 3] / 255;
    expo += (lerp(0.92, 1.62, clamp(bio * 0.9 + (1 - sun) * 0.55 + (region === 'ravine' ? 0.5 : 0), 0, 1)) - expo) * damp(1.3, dt); post.grade.uniforms.uExp.value = expo;
    world.renderReflection(renderer, camera, eye); world.terrain.select(camera, eye);
    renderer.info.reset(); post.render(dt);
  };

  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0.001, 0.05);
    tick(dt); render(dt);
    if (!document.hidden && raw < 0.25) { // adaptive resolution
      if (raw > 1 / 45) { slow += raw; fast = 0; } else { slow = Math.max(0, slow - raw * 0.5); if (raw < 1 / 57) fast += raw; }
      if (slow > 1.6 && scale > 0.6) { scale = Math.max(0.6, scale - 0.1); slow = 0; resize(); } else if (fast > 12 && scale < 1) { scale = Math.min(1, scale + 0.05); fast = 0; resize(); }
    }
  };
  render(0.016); // compile shaders behind the loading screen
  hud.show('title', true); const L = document.querySelector('#load'); L.style.opacity = 0; setTimeout(() => L.remove(), 950);
  const G = { world, player, cam, camera, input, gather, hud, renderer, inv, tick, render, opt, post, THREE, get mode() { return mode; }, get menu() { return menu; }, get scale() { return scale; }, begin, paused: false };
  if (import.meta.env.DEV) window.__game = G;
  if (import.meta.env.DEV && location.search.includes('manual')) return; // tests step frames themselves
  requestAnimationFrame((t) => { last = t; frame(t); });
}
boot().catch((e) => { console.error(e); fail('The world failed to load. Reload the page to try again.'); });
