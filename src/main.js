import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './ui/style.css';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { World } from './world/index.js';
import { Gatherables } from './world/gatherables.js';
import { Nests, BIG } from './world/nests.js';
import { ITEMS, ITEM } from './world/items.js';
import { CAMP, TOWN, PLAY } from './world/layout.js';
import { regionAt } from './world/worldgen.js';
import { Player } from './player/player.js';
import { piece } from './player/basket.js';
import { Pet, ORDERS } from './pets/pet.js';
import { Expedition } from './pets/expedition.js';
import { Craft } from './craft/craft.js';
import { Baits } from './craft/throwing.js';
import { baitGeometry } from './craft/bait.js';
import { Villagers } from './town/villagers.js';
import { Market, STALLS } from './town/market.js';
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
const inv = save.inv || {}, store = save.store || {}, seen = new Set(save.seen || []);
const market = new Market(save.market); let money = Math.max(0, Math.floor(+save.money || 0));
const tools = { bait: (save.tools?.bait || []).filter((id) => ITEM[id]) }; // things made at the bench; a bait remembers its berry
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
  const nests = new Nests(world); nests.restore(save.nests);
  const gather = new Gatherables(world); scene.add(gather.group); world.noReflect = [gather.group, nests.group];
  const player = new Player(world); scene.add(player.model); player.basket.fill(inv); player.food = clamp(save.food ?? 100, 0, 100); player.health = clamp(save.health ?? 100, 30, 100);
  // Every pet owned; the active one travels with the hunter.
  // Saves from before pets could grow (no version) held full-size ones: those start again at the size that can just be ridden.
  const pets = (save.pets?.length ? save.pets.map((s) => (save.v ? s : { ...s, growth: Math.min(s.growth ?? 1, 0.8) })) : [{ species: 'armadillo', growth: 0.8 }]).map((s) => new Pet(world, s)), pet = pets[clamp(save.pet || 0, 0, pets.length - 1)]; scene.add(pet.model);
  const town = world.landmarks.town, folk = new Villagers(world); scene.add(folk.group);
  const input = new Input(canvas), hud = new Hud(input), sound = new Sound(), cam = new FollowCamera(camera, world), post = new Post(renderer, scene, camera, q.msaa);
  hud.icons = gather.icons(renderer, { thao: mergeGeometries(piece('thao')) }); hud.bigIcons = nests.icons(renderer); hud.buildMap(world.data, world.data.gen.trailPts); input.onDevice = () => hud.device();
  const apply = () => { input.sens = opt.sens; input.invert = opt.invert; cam.follow = opt.follow; sound.setVolume(opt.volume); hud.show('hints', opt.hints); };
  apply();
  if (save.pos && Math.abs(save.pos[0]) < PLAY && Math.abs(save.pos[1]) < PLAY) player.warp(...save.pos);
  if (pet.post) { pet.place(pet.post[0], pet.post[1]); } else pet.near(player, player.yaw - 2.2, 3.4);
  const trip = new Expedition(save.trip), baits = new Baits(world, scene), held = new THREE.Mesh(baitGeometry('mao'), baits.mat); held.position.set(0, -0.11, 0.035); held.castShadow = true; held.visible = false; player.anim.bones.handR.add(held);
  const dry = player.pos.clone(); // last safe ground, where a find is left if the hunter has to swim
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify({ v: 2, opt, inv, store, tools, money, market: market.data(), trip: trip.data(), nests: nests.data(player.cargo?.held ? player.cargo : null, dry), food: player.food, health: player.health, pets: pets.map((p) => p.data()), pet: pets.indexOf(pet), seen: [...seen], pos: mode === 'title' && !save.pos ? undefined : [player.pos.x, player.pos.z, player.yaw] })); } catch { /* storage blocked */ } };

  // --- resolution: start at the preset and ease down only if the GPU struggles
  let pr = Math.min(devicePixelRatio, q.pr), scale = 1, slow = 0, fast = 0;
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(Math.round(w * pr * scale), Math.round(h * pr * scale), false); post.size(w, h, pr * scale); };
  addEventListener('resize', resize); resize();

  // --- menus
  let mode = 'title', menu = null, sel = 0, region = null, edgeT = 0, auto = 0, expo = 1, warned = 0, petWarned = 0;
  const steps = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  /** Travel to the village (the default) or the ridge camp. */
  const home = (camp) => { leave('You left the {} behind.'); if (camp) player.warp(CAMP.x + 1.5, CAMP.z + 7, 0.35); else player.warp(TOWN.x + TOWN.home[0], TOWN.z + TOWN.home[1], TOWN.home[2]); pet.command('follow'); pet.near(player, player.yaw - 2.2, 3.4); cam.snap(player); };
  /** Arms empty in a hurry: the find stays where the hunter last stood. */
  const leave = (why) => { const o = player.cargo; if (!o) return; if (o.held) { nests.put(o, dry, player.yaw); gather.dirty = true; if (why) hud.toast(why.replace('{}', o.def.name)); } player.release(); };
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0), room = () => player.basket.size - total(inv);
  const rows = [
    { label: 'Resume', go: () => close() },
    { label: 'Return to the village', go: () => { home(); close(); } },
    { label: 'Go to the ridge camp', go: () => { home(true); close(); } },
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
    const it = ITEMS[sel]; if (!inv[it.id] || !it.food) return;
    if (player.food > 99) { hud.toast('You are full.'); sound.ui(false); return; }
    inv[it.id]--; player.eat(it); player.basket.remove(it.id, inv[it.id]); sound.eat(); draw(); persist();
  };
  /** Companion screen: give or take a whole stack, feed one (from the basket first, then the panniers). */
  const petAct = (a) => {
    const id = ITEMS[sel].id; let n = 0;
    if (a === 'confirm') while ((inv[id] || 0) > 0 && pet.room > 0) { inv[id]--; player.basket.remove(id, inv[id]); pet.put(id); n++; }
    else if (a === 'take') while ((pet.inv[id] || 0) > 0 && room() > 0) { pet.take(id); inv[id] = (inv[id] || 0) + 1; player.basket.add(id); n++; }
    else if (ITEMS[sel].food && pet.food <= 99 && (inv[id] > 0 || pet.inv[id] > 0)) { if (inv[id] > 0) { inv[id]--; player.basket.remove(id, inv[id]); } else pet.take(id); pet.feed(ITEMS[sel]); sound.eat(); draw(); persist(); return; }
    sound.ui(n > 0); if (n) { draw(); persist(); }
  };
  /** Storehouse: put one kind away, take as much as the basket holds, or put everything away (panniers too). */
  const storeAct = (a) => {
    const id = ITEMS[sel].id; let n = 0; const stow = (k) => { while ((inv[k] || 0) > 0) { inv[k]--; player.basket.remove(k, inv[k]); store[k] = (store[k] || 0) + 1; n++; } };
    if (a === 'confirm') stow(id); else if (a === 'feed') { for (const k in inv) stow(k); if (petHere()) for (const k of Object.keys(pet.inv)) while (pet.inv[k] > 0) { pet.take(k); store[k] = (store[k] || 0) + 1; inv[k] ||= 0; n++; } } else while (store[id] > 0 && room() > 0) { store[id]--; inv[id] = (inv[id] || 0) + 1; player.basket.add(id); n++; }
    sound.ui(n > 0); if (n) { if (a === 'feed') hud.toast(`${n} finds put away.`); draw(); persist(); }
  };
  /** Everything within reach: the basket, and the panniers if the pet is near. */
  const carried = (id) => (inv[id] || 0) + (petHere() ? pet.inv[id] || 0 : 0), spend = (id) => { if (inv[id] > 0) { inv[id]--; player.basket.remove(id, inv[id]); } else { inv[id] ||= 0; pet.take(id); } };
  let stall = null;
  const shop = (k) => { stall = k; open('market'); const own = ITEMS.findIndex((i) => STALLS[k].deals(i) && carried(i.id) > 0); sel = own >= 0 ? own : ITEMS.findIndex((i) => STALLS[k].deals(i)); draw(); };
  /** Market stall: sell one, sell every one of a kind, or buy one. */
  const marketAct = (a) => {
    const it = ITEMS[sel], was = money;
    if (a === 'take') {
      const cost = market.charges(it), pan = room() <= 0; if (!market.stock(stall, it) || money < cost || (pan && !(petHere() && pet.rideable && pet.room > 0))) { sound.ui(false); return; }
      money -= cost; market.buy(it); if (pan) { inv[it.id] ||= 0; pet.put(it.id); } else { inv[it.id] = (inv[it.id] || 0) + 1; player.basket.add(it.id); }
    } else { const n = a === 'feed' ? carried(it.id) : Math.min(1, carried(it.id)); if (!n) { sound.ui(false); return; } for (let i = 0; i < n; i++) spend(it.id); money += n * market.pays(stall, it); }
    sound.coins(a === 'take' ? 2 : 2 + Math.round(Math.abs(money - was) / 12)); input.rumble(0.1, 0.35, 60); draw(); persist();
  };
  const craft = new Craft(hud, input, sound, {
    count: carried, tools, take: spend,
    held: (r) => tools[r.id].length, full: (r) => tools[r.id].length >= r.max, tabs: () => hud.tabs('craft', pet.name),
    give: (r, n, berry) => { const k = Math.min(n, r.max - tools[r.id].length); for (let i = 0; i < k; i++) tools[r.id].push(berry); persist(); return k; },
  });
  const draw = () => { if (menu === 'craft') craft.draw(); if (menu === 'market') hud.drawMarket(stall, market, inv, petHere() ? pet : null, player.basket.size, money, sel, (i) => { sel = i; draw(); }, marketAct); if (menu === 'store') hud.drawStore(inv, store, petHere() ? pet : null, player.basket.size, sel, (i) => { sel = i; draw(); }, storeAct); if (menu === 'pause') hud.drawPause(rows, sel, act); if (menu === 'pet') hud.drawPet(pet, inv, player.basket.size, sel, (i) => { sel = i; draw(); }, petAct); if (menu === 'pouch') hud.drawPouch(inv, sel, player.food, pet.name, player.basket.size, (i) => { sel = i; draw(); }, eat); if (menu === 'map') hud.drawMap(player.pos, player.yaw, seen, nests); };
  const open = (m) => { if (menu === 'craft') craft.close(); if (menu) hud.show(menu, false); player.aiming = held.visible = false; orderT = 0; hud.orders(pet.name, null); baits.preview(null); if (m === 'craft') craft.open(); menu = m; sel = 0; input.menu = true; hud.show(m, true); draw(); if (document.pointerLockElement) document.exitPointerLock(); sound.ui(true); persist(); };
  const close = () => { if (!menu) return; if (menu === 'craft') craft.close(); hud.show(menu, false); menu = null; input.menu = false; input.pressed.clear(); sound.ui(false); if (input.device === 'kb') input.lock(); persist(); };
  hud.onTab = (m) => { if (m !== menu) { const s = sel; open(m); sel = s; draw(); } };
  const TABS = ['pouch', 'pet', 'craft'], cycle = (a) => hud.onTab(steps(TABS, menu, a === 'next' ? 1 : -1));
  hud.onDevice = () => draw();
  document.addEventListener('pointerlockchange', () => { if (!input.locked && mode === 'play' && !menu && input.device === 'kb') open('pause'); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !menu && !input.locked) input.lock(); });
  hud.el.map.classList.add('on'); hud.el.map.addEventListener('click', () => menu === 'map' && close());
  addEventListener('beforeunload', persist); document.addEventListener('visibilitychange', () => document.hidden && persist()); setInterval(persist, 15000);

  const begin = () => { mode = 'play'; hud.show('title', false); hud.show('hud', true); sound.start(); cam.snap(player); if (input.device === 'kb') input.lock(); };

  // --- per frame helpers
  const v = new THREE.Vector3(), fwd = new THREE.Vector3(), eye = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 }; };
  const surface = () => { const p = player.pos; return player.depth > 0.05 ? 'water' : world.landmarks.walkHeight(p.x, p.z) !== null ? (world.landmarks.stone ? 'dirt' : 'wood') : world.data.bio(p.x, p.z, 2) > 0.5 ? 'sand' : world.data.bio(p.x, p.z, 3) > 0.45 ? 'dirt' : 'grass'; };

  let picked = -1, climbed = false;
  /** Finds go in the basket; once that is full, in the panniers if the pet is at hand. */
  const canCarry = () => room() > 0 || (pet.room > 0 && pet.rideable && pet.pos.distanceTo(player.pos) < 20);
  const nearPet = () => pet.rideable && !pet.rider && Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z) < 3.6 && Math.abs(pet.pos.y - player.pos.y) < 2;
  /** One button: hop off, climb on, or whistle. */
  const rideKey = () => {
    if (player.state === 'faint' || player.hop) return; if (player.cargo && nearPet()) { full(); return; }
    if (player.mount) player.dismount(); else if (nearPet() && player.state === 'move') player.ride(pet);
    else { sound.whistle(); for (const b of baits.list) b.ignored.add(pet); if (pet.down) hud.toast(`${pet.name} is too hurt to come. Feed it or let it rest.`); else { pet.command('follow'); if (pet.pos.distanceTo(player.pos) > 32) pet.near(player, cam.yaw, 13); } }
  };
  /** The order wheel: one button opens it, the next press gives the order. Number keys work at any time. */
  let orderT = 0; const LIST = ['follow', 'stay', 'wander', 'lure'], DIRS = ['up', 'down', 'right', 'left'];
  const ordering = (dt) => {
    const P = input.pressed; let n = LIST.findIndex((_, i) => input.hit('order' + (i + 1)));
    if (orderT > 0) { orderT -= dt; const d = DIRS.findIndex((k) => input.hit(k)); if (d >= 0) n = d; if (input.device !== 'kb') for (const k of ['ride', 'pet', 'craft', 'order']) P.delete(k); else if (input.hit('order')) { orderT = 0; P.delete('order'); } }
    if (input.hit('order')) { if (player.mount) hud.toast(`Hop off to give ${pet.name} orders.`); else if (pet.down) hud.toast(`${pet.name} is too hurt to take orders.`); else { orderT = 4; sound.ui(true); hud.orders(pet.name, pet.order); } return; }
    if (n >= 0 && !player.mount && player.state !== 'faint') {
      orderT = 0; const k = LIST[n]; if (pet.down) hud.toast(`${pet.name} is too hurt to take orders.`); else if (pet.pos.distanceTo(player.pos) > 130) hud.toast(`${pet.name} is too far away to hear. Call it back first.`); else if (k === 'lure' && pet.food < 10) { hud.toast(`${pet.name} is too hungry to run around.`); sound.ui(false); }
      else { sound.whistle(); pet.command(k, cam.yaw + Math.PI); hud.toast(k === 'follow' ? `${pet.name} follows you.` : k === 'lure' ? `${pet.name} runs ahead to make noise.` : `${pet.name} ${ORDERS[k][0]}.`); persist(); }
    }
    if (orderT <= 0) hud.orders(pet.name, null); hud.doing(pet.order === 'follow' ? '' : `${pet.name} ${ORDERS[pet.order][0]}`);
  };
  const petHere = () => pet.pos.distanceTo(player.pos) < 40, full = () => { hud.toast('Your hands are full. Set it down first.'); sound.ui(false); };
  let fainted = 0, sleeping = 0;
  const collapse = (dt) => { // fade out, wake up rested at camp
    if (player.state !== 'faint' && !fainted) return; fainted += dt; if (fainted > 1.7) hud.fade(true);
    if (fainted > 3 && player.state === 'faint') { player.health = 55; player.food = Math.max(player.food, 30); trip.faint(); home(); region = null; persist(); }
    if (fainted > 3.5) { fainted = 0; hud.fade(false); hud.toast(`${pet.name} carried you back to the village.`); }
  };
  /** A rest at the guest house heals the hunter and the pet. */
  const rest = (dt) => {
    if (!sleeping) return; const was = sleeping; sleeping += dt;
    if (was < 1.3 && sleeping >= 1.3) { player.health = 100; player.stamina = player.maxStamina; pet.health = pet.maxHealth; pet.down = false; if (!petHere()) { pet.command('follow'); pet.near(player, player.yaw, 4); } persist(); }
    if (sleeping > 2) { sleeping = 0; hud.fade(false); hud.toast(`You and ${pet.name} wake up rested.`); }
  };
  const SPOTS = { store: { name: 'Storehouse', kind: 'Put finds away', go: () => open('store') }, rest: { name: 'Rest', kind: 'Guest house', go: () => { sleeping = 0.01; hud.fade(true); sound.ui(true); } }, ...Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, { name: s.name, kind: 'Buy and sell', go: () => shop(k) }])) };
  /** What a stall pays for a big find; the potter collects curiosities. */
  const worth = (k, def) => Math.round(def.price * (k === 'stall1' ? 1.25 : 1));
  const spotHere = () => { const p = player.pos; for (const k in SPOTS) { const s = town.spots[k]; if (Math.hypot(s.x - p.x, s.z - p.z) < s.y1 - TOWN.y && Math.abs(p.y - s.y0) < 1.2) return [k, s]; } return null; };
  /** A bait in smelling distance beats walking at heel. */
  const lured = (dt) => {
    if (pet.order === 'stay' || pet.order === 'lure') return false; const b = !pet.down && !pet.called && baits.nearest(pet.pos, 38, pet); if (!b || b.p.distanceTo(player.pos) > 60) return false; const r = pet.seek(dt, b); if (!r) return true;
    if (r === 'ate') { pet.feed({ kind: b.item.kind, food: b.item.food * 2.5 }); baits.eat(b); sound.eat(); hud.toast(`${pet.name} ate the bait.`); persist(); } else { b.ignored.add(pet); if (r === 'full') hud.toast(`${pet.name} is too full and leaves the bait.`); } return true;
  };
  // --- throwing: hold to aim, let go to throw
  let blocked = false, loose = null; const mouth = () => ({ x: player.pos.x, y: player.pos.y - 0.34 * player.anim.w.sneak, z: player.pos.z }); // a throw starts lower while sneaking
  const throwing = (dt) => {
    const can = player.state === 'move' && !player.cargo && !player.mount && !player.hop && !player.swimming && player.grounded && !sleeping, next = tools.bait.at(-1);
    if (!input.aim && !player.aiming) blocked = false;
    if (player.aiming && input.hit('dodge')) { player.aiming = false; blocked = true; }
    if (input.aim && !player.aiming && !blocked && !loose) { if (!next) { blocked = true; hud.toast('No bait left. Make some at the crafting bench.'); sound.ui(false); } else if (player.mount) { blocked = true; hud.toast('Hop off to throw.'); } else if (player.cargo) { blocked = true; full(); } else if (can) { player.aiming = true; held.geometry = baitGeometry(next); } }
    if (player.aiming) {
      if (!can) { player.aiming = false; blocked = true; } else if (!input.aim) { player.aiming = false; player.anim.throwK = 0; loose = { t: 0.13, yaw: cam.yaw, pitch: cam.pitch }; } else player.aimUp = clamp(0.5 - cam.pitch * 1.25, -0.5, 1.15);
    }
    baits.preview(player.aiming ? baits.launch(mouth(), cam.yaw, cam.pitch) : null); held.visible = player.aiming || !!loose;
    if (loose && (loose.t -= dt) <= 0) { baits.throw(baits.launch(mouth(), loose.yaw, loose.pitch), tools.bait.pop()); sound.toss(); input.rumble(0.2, 0.5, 80); loose = null; held.visible = false; persist(); }
    const load = player.cargo?.held && player.state !== 'drop' ? player.cargo : null; hud.tool(load ? hud.bigIcons[load.kind] : next && craft.bench.icon(next), tools.bait.length, player.aiming, load?.def.name);
  };
  const baitNoise = () => { for (const [e, b] of baits.events) { const k = b.p.distanceTo(player.pos); if (k > 45) continue; if (e === 'water') sound.splash(); else if (e === 'ground') sound.squish(); else sound.plop(0); } baits.events.length = 0; };
  const companion = (dt) => {
    if (input.hit('ride')) rideKey(); if (!player.mount) { if (!lured(dt)) pet.act(dt, player, cam.yaw); if (player.state === 'move') pet.block(player.pos); }
    for (const e of pet.events) { if (e === 'step') sound.paw(smooth(3, 10, pet.speed) * (player.mount ? 1 : Math.max(0, 1 - pet.pos.distanceTo(player.pos) / 18))); else if (e === 'splash') sound.splash(); else if (e === 'land') { sound.land(); if (player.mount) { cam.shake = 0.5; input.rumble(0.7, 0.3, 140); } } else if (e === 'hurt') { sound.snort(); } else if (e === 'leap') sound.tack(); else if (e === 'call') { sound.call(1 - smooth(5, 95, pet.pos.distanceTo(player.pos))); baits.ripple(pet.pos); } else if (e === 'spent') hud.toast(`${pet.name} is out of breath and comes back.`); else if (e === 'down') { if (player.mount) player.dismount(); hud.toast(`${pet.name} is badly hurt and needs rest.`); } else if (e === 'up') { sound.snort(); hud.toast(`${pet.name} is back on its feet.`); } else if (e === 'stage') { sound.grow(); hud.toast(`${pet.name} has grown: ${pet.stage.toLowerCase()}.`); } else if (e === 'ridable') { sound.grow(); hud.toast(`${pet.name} is big enough to ride.`); } else if (e === 'edge' && player.mount && auto > edgeT) { edgeT = auto + 5; hud.toast('The map ends here. Turn back.'); } }
    pet.events.length = 0; hud.steed(pet);
    const h = pet.food <= 0 ? 2 : pet.food < 20 ? 1 : 0; if (h > petWarned) hud.toast(h > 1 ? `${pet.name} is starving and can barely run.` : `${pet.name} is hungry. Feed it from the companion screen.`); petWarned = h;
  };
  /** Both arms full: sell it at a stall, or set it down. */
  const hauling = () => {
    const o = player.cargo; player.interest = null; if (player.state !== 'move' || !player.grounded || player.swimming) { hud.setPrompt(null); return; }
    const at = spotHere(), k = at && STALLS[at[0]] ? at[0] : null;
    if (k) {
      const s = at[1], pay = worth(k, o.def); hud.setPrompt({ id: 'sell' + k + o.kind, left: 0 }, { name: `Sell ${o.def.name}`, kind: `${pay} baht, ${STALLS[k].name.toLowerCase()}` }, project(s.x, s.y0 + 1.9, s.z));
      if (input.hit('gather')) { hud.setPrompt(null); player.release(); nests.drop(o); money += pay; sound.coins(9); input.rumble(0.3, 0.6, 160); hud.toast(`Sold the ${o.def.name} for ${pay} baht.`); persist(); }
      return;
    }
    hud.setPrompt(null); if (input.hit('gather')) { const q = nests.spot(player.pos, player.yaw, o.def); if (q) player.startDrop(q); else { hud.toast('There is no room to set it down here.'); sound.ui(false); } }
  };
  /** Keeps the find in the hunter's arms and answers what happens to it. */
  const carrying = (e) => {
    const o = player.cargo;
    if (e === 'lift' && o) { if (o.home) trip.find(1); nests.lift(o); gather.dirty = true; sound.heave(); input.rumble(0.35, 0.3, 160); persist(); }
    else if (e === 'set' && o) { nests.put(o, player.dropAt, player.gYaw); gather.dirty = true; sound.thud(); input.rumble(0.45, 0.2, 110); persist(); }
    else if (e === 'laden') full();
    else if (e === 'jolt' && o) { if (o.held && o.def.fragile) { player.release(); nests.smash(o); sound.crack(); input.rumble(0.8, 0.5, 200); hud.toast(`The ${o.def.name} broke.`); persist(); } else leave('You dropped the {}.'); }
  };
  const gathering = () => {
    if (player.state === 'gather') {
      const n = player.node, it = ITEMS[n.k], k = player.t / it.time, whole = Math.floor(k);
      if (whole > picked) {
        picked = whole;
        if (whole > 0) { const own = room(), qty = Math.min(own > 0 ? own : pet.room, Math.random() < 0.18 ? 2 : 1), first = !(it.id in inv); if (own > 0) { inv[it.id] = (inv[it.id] || 0) + qty; for (let i = 0; i < qty; i++) player.basket.add(it.id); } else { inv[it.id] ||= 0; for (let i = 0; i < qty; i++) pet.put(it.id); } trip.find(qty); hud.got(it, qty, inv[it.id] + (pet.inv[it.id] || 0), first); sound.pick(it.rare); input.rumble(0.25, 0.5, 90); gather.take(n); }
        if (!n.left || !canCarry()) { player.cancelGather(); hud.setRing(null); return; }
        sound.rustle();
      }
      const s = project(n.x, n.y + it.h + 0.5, n.z); hud.setRing(it, k - whole, s); hud.setPrompt(null); return;
    }
    hud.setRing(null); if (player.cargo) { hauling(); return; }
    const can = player.state === 'move' && !player.swimming && player.grounded && !player.aiming && !loose, big = can ? nests.target(player.pos, player.yaw) : null, n = can && !big ? gather.target(player.pos, player.yaw) : null; player.interest = big ? big.pos : n;
    if (big) { hud.setPrompt(big, { name: big.def.name, kind: 'Carry' }, project(big.pos.x, big.pos.y + 0.95, big.pos.z)); if (input.hit('gather')) { hud.setPrompt(null); player.startLift(big); } }
    else if (n) { const it = ITEMS[n.k]; hud.setPrompt(n, it, project(n.x, n.y + it.h + 0.38, n.z)); if (input.hit('gather')) { if (canCarry()) { picked = -1; player.startGather(n, it); } else { hud.toast('No room left. Eat something or hand some over.'); sound.ui(false); } } }
    else if (can && !sleeping && spotHere()) { const [k, s] = spotHere(), a = SPOTS[k]; hud.setPrompt({ id: k, left: 0 }, a, project(s.x, s.y0 + 1.9, s.z)); if (input.hit('gather')) { hud.setPrompt(null); a.go(); } }
    else if (can && nearPet()) { const p = pet.pos; hud.setPrompt({ id: 'pet', left: 0 }, { name: `Ride ${pet.name}`, kind: pet.sp.name }, project(p.x, p.y + 1.75, p.z), 'ride'); } else hud.setPrompt(null);
  };

  const STILL = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, hit: () => false };
  const tick = (dt) => {
    U.uTime.value += dt; auto += dt; input.poll(dt);
    if (mode === 'title') {
      if (input.any) { input.flush(); begin(); return; }
      player.update(dt, { move: { x: 0, y: 0 }, hit: () => false }, player.yaw + Math.PI + 0.6 * Math.sin(auto * 0.3)); pet.act(dt, player, player.yaw); pet.events.length = 0;
      const a = player.yaw + 0.42 + Math.sin(auto * 0.07) * 0.5, d = 3.5; const p = player.pos;
      camera.position.set(p.x + Math.sin(a) * d, p.y + 1.25, p.z + Math.cos(a) * d); camera.position.y = Math.max(camera.position.y, world.data.height(camera.position.x, camera.position.z) + 0.4);
      const sx = Math.cos(a) * -0.95, sz = -Math.sin(a) * -0.95; camera.lookAt(p.x + sx, p.y + 1.18, p.z + sz); camera.updateMatrixWorld();
    } else {
      if (menu === 'craft') {
        const go = craft.handle(); if (go === 'close') close(); else if (go) cycle(go); else craft.update(dt);
      } else if (menu) {
        if (input.hit('back') || input.hit('pause') || (menu !== 'pause' && input.hit(menu))) close();
        else {
          const grid = menu === 'pouch' || menu === 'pet' || menu === 'store' || menu === 'market', n = grid ? ITEMS.length : rows.length, dx = (input.hit('right') ? 1 : 0) - (input.hit('left') ? 1 : 0), dy = (input.hit('down') ? 1 : 0) - (input.hit('up') ? 1 : 0);
          if (menu !== 'map' && (dx || dy)) { if (grid) { if (dx) sel = (sel + dx + n) % n; const s = sel + dy * 5; if (dy) sel = s < 0 ? Math.min(n - 1, sel + 5 * Math.floor((n - 1) / 5)) : s < n ? s : Math.floor(sel / 5) < Math.floor((n - 1) / 5) ? n - 1 : sel % 5; } else if (dy) sel = (sel + dy + n) % n; else if (rows[sel].adj) { rows[sel].adj(dx); apply(); } draw(); sound.ui(false); }
          if (input.hit('confirm')) { if (menu === 'pause') act(sel); else if (menu === 'pouch') eat(); }
          if (menu === 'pet') for (const a of ['confirm', 'take', 'feed']) if (input.hit(a)) { petAct(a); break; }
          if (menu === 'store') for (const a of ['confirm', 'take', 'feed']) if (input.hit(a)) { storeAct(a); break; }
          if (menu === 'market') for (const a of ['confirm', 'take', 'feed']) if (input.hit(a)) { marketAct(a); break; }
          if (menu === 'pouch' || menu === 'pet') for (const a of ['prev', 'next']) if (input.hit(a)) { cycle(a); break; }
        }
      } else {
        ordering(dt);
        for (const m of ['pause', 'pouch', 'pet', 'craft', 'map']) if (input.hit(m)) { open(m); break; }
        if (input.hit('hints')) { opt.hints = !opt.hints; apply(); }
      }
      if (!menu) {
        player.update(dt, sleeping ? STILL : input, cam.yaw); player.hunger(dt); if (player.cargo && (player.swimming || player.state === 'faint')) leave(player.swimming ? 'You cannot swim with the {}. It is back on the shore.' : ''); if (player.grounded && !player.mount && player.depth < 0.25) dry.copy(player.pos); companion(dt); folk.block(player.mount ? pet.pos : player.pos, player.mount ? pet.radius : 0.28); collapse(dt); rest(dt); cam.update(dt, input, player); throwing(dt); gathering();
        const p = player.pos, hard = smooth(2, 7, player.speed);
        for (const e of player.events) { carrying(e); if (e === 'step') { if (player.stance === 2 || player.state === 'climb') sound.crawl(); else sound.step(surface(), player.stance ? -0.75 : hard); } else if (e === 'jump') sound.jump(); else if (e === 'grab') { sound.tack(); input.rumble(0.2, 0.3, 70); if (!climbed) { climbed = true; hud.toast('Climbing drains stamina, more on steeper rock.'); } } else if (e === 'slip') { sound.heave(); input.rumble(0.5, 0.4, 180); hud.toast('You lost your grip.'); } else if (e === 'stance') sound.tack(); else if (e === 'land') { sound.land(); input.rumble(0.6, 0.3, 130); } else if (e === 'splash') sound.splash(); else if (e === 'mount') sound.tack(); else if (e === 'hurt') { const k = player.wounds; sound.hurt(k); cam.shake = 0.6 + 0.4 * k; player.anim.w.flinch = 1; input.rumble(0.9, 0.6, 220); } else if (e === 'edge' && auto > edgeT) { edgeT = auto + 5; hud.toast('The map ends here. Turn back.'); } }
        player.events.length = 0;
        const r = regionAt(p.x, p.z); if (r !== region) { region = r; const first = !seen.has(r); seen.add(r); hud.region(r, first || auto > (hud.rt || 0)); if (first) sound.region(); hud.rt = auto + 25; }
        const t = trip.update(p, r); if (t) { const g = pet.growth; pet.grow(t.growth); hud.trip(t, pet, g); setTimeout(() => sound.grow(), 900); persist(); }
        hud.vitals(player);
        const hungry = player.food < 5 ? 2 : player.food < 30 ? 1 : 0; if (hungry > warned) hud.toast(hungry > 1 ? 'You are starving. Eat something from your pouch.' : 'Getting hungry. Open your pouch to eat.'); warned = hungry;
        const nodes = []; gather.near(p.x, p.z, 92, (n) => n.left && nodes.push(n)); hud.minimap(p, player.yaw, cam.yaw, nodes, pet, nests);
        const near = world.data.waterLevel(p.x, p.z) + 7 - p.y, f = world.data.bio(p.x, p.z, 0);
        sound.ambient(dt, { town: r === 'town' ? 1 : 0, high: (p.y - 20) / 180, forest: f, jungle: r === 'jungle' || r === 'darklake' || r === 'ravine' ? 1 : 0, water: clamp(near / 7, 0, 1) * (p.z > 850 || r.includes('lake') || r === 'tarn' ? 1 : 0.15) });
      }
    }
    if (!menu) { const o = player.cargo; nests.update(dt, player.pos, o?.held ? { o, k: player.hold.lift, at: player.state === 'drop', yaw: player.gYaw } : null, player); gather.big = nests.items; for (const e of nests.events.splice(0)) { if (e === 'nest') { hud.toast('You found a giant nest. It is on your map now.'); sound.region(); } else if (e === 'refill') gather.dirty = true; } }
    if (!menu) { baits.update(dt); baitNoise(); if (mode === 'play' && market.update(dt) && region === 'town') hud.toast('Fresh goods at the market.'); } hud.purse(money); town.update(dt); if (!menu) folk.update(dt, player, pet); gather.update(dt, player.pos); player.basket.update(dt);
    input.flush();
  };

  const render = (dt) => {
    const p = player.pos; camera.getWorldPosition(eye); fwd.subVectors(p, eye).setY(0); if (fwd.lengthSq() < 0.01) fwd.set(0, 0, 1); fwd.normalize();
    world.veg.update(eye, p); world.updateShadow(p, fwd);
    // Eyes adapt when stepping under the canopy or into a mountain's shade.
    const bio = world.data.bio(p.x, p.z, 0), i = clamp(Math.round((p.x + 2048) / 2), 0, 2048) + clamp(Math.round((p.z + 2048) / 2), 0, 2048) * 2049, sun = world.data.normal[i * 4 + 3] / 255;
    expo += (lerp(0.92, 1.62, clamp(bio * 0.9 + (1 - sun) * 0.55 + (region === 'ravine' ? 0.5 : 0), 0, 1)) - expo) * damp(1.3, dt); post.grade.uniforms.uExp.value = expo;
    world.renderReflection(renderer, camera, eye); world.terrain.select(camera, eye);
    renderer.info.reset(); post.render(dt); if (menu === 'craft') craft.render();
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
  for (const i of ITEMS) if (i.kind === 'Berry') craft.bench.icon(i.id); craft.bench.warm();
  tick(0.016); hud.petIcon = pet.portrait(renderer);
  // Draw everything once behind the loading screen, the distant village included, so nothing compiles mid-walk.
  const shy = [...town.group.children, ...folk.list.map((v) => v.root), nests.items[0]?.mesh, nests.bits].filter(Boolean), was = shy.map((o) => [o.frustumCulled, o.visible]), fv = folk.group.visible; folk.group.visible = true; shy.forEach((o) => { o.frustumCulled = false; o.visible = true; }); baits.preview(baits.launch(player.pos, cam.yaw, 0)); baits.bits.visible = held.visible = true;
  render(0.016); baits.preview(null); baits.bits.visible = held.visible = false; shy.forEach((o, i) => { [o.frustumCulled, o.visible] = was[i]; }); folk.group.visible = fv;
  hud.show('title', true); const L = document.querySelector('#load'); L.style.opacity = 0; setTimeout(() => L.remove(), 950);
  const G = { world, player, nests, BIG, pet, pets, folk, town, store, tools, trip, baits, craft, market, get money() { return money; }, set money(v) { money = v; }, cam, camera, input, gather, hud, renderer, inv, tick, render, opt, post, THREE, get mode() { return mode; }, get menu() { return menu; }, get scale() { return scale; }, begin, paused: false };
  if (import.meta.env.DEV) window.__game = G;
  if (import.meta.env.DEV && location.search.includes('manual')) return; // tests step frames themselves
  requestAnimationFrame((t) => { last = t; frame(t); });
}
boot().catch((e) => { console.error(e); fail('The world failed to load. Reload the page to try again.'); });
