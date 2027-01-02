import { GROWS } from './ui/growth.js';
import '@fontsource/cinzel/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './ui/style.css';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { World } from './world/index.js';
import { Gatherables } from './world/gatherables.js';
import { Nests, BIG } from './world/nests.js';
import { WREST, facts, offer, small } from './creatures/drops.js';
import { Pits, ROUNDS } from './world/pits.js';
import { Webs, ROUNDS as SPUN } from './world/webs.js';
import { ITEMS, ITEM } from './world/items.js';
import { CAMP, TOWN, HOME, PLAY, REGIONS } from './world/layout.js';
import { regionAt } from './world/worldgen.js';
import { underfoot } from './world/ground.js';
import { Player } from './player/player.js';
import { Wardrobe, BAGS, effect } from './player/wardrobe.js';
import { PARTS, WEARS, anyLook, cleanLook, cleanName } from './player/looks.js';
import { piece } from './player/basket.js';
import { Digging } from './player/digging.js';
import { Ankle } from './player/ankle.js';
import { BURNS, Campfire, WARM } from './world/campfire.js';
import { Traces } from './player/traces.js';
import { ORDERS } from './pets/pet.js';
import { petOf } from './pets/bird.js';
import { NEWBORN, SPECIES } from './pets/species.js';
import { Weather, SORTS } from './world/weather.js';
import { Brood, ROOM, YOUNG } from './town/brood.js';
import { HATCHERY } from './town/home.js';
import { Depths } from './world/underwater.js';
import { Beast } from './creatures/beast.js';
import { Lurker } from './creatures/lurker.js';
import { Missiles } from './creatures/missiles.js';
import { Expedition } from './pets/expedition.js';
import { Craft } from './craft/craft.js';
import { TINDER, usable } from './craft/uses.js';
import { RECIPES } from './craft/recipes.js';
import { Baits, WAIT } from './craft/throwing.js';
import { madeGeometry } from './craft/made.js';
import { dust } from './craft/smokeball.js';
import { Smoke } from './world/smoke.js';
import { Villagers } from './town/villagers.js';
import { PRICE, SEAT, mealOf } from './town/kitchen.js';
import { BOONS, Boons } from './player/boons.js';
import { Eating, bowl } from './player/eating.js';
import { BREWS, Belt, FLASKS, SHELF, bottle, flask } from './player/flasks.js';
import { Motes } from './player/motes.js';
import { SERVE, nibble } from './craft/dishes.js';
import { Fires } from './world/fires.js';
import { Market, STALLS } from './town/market.js';
import { Requests, PLACES as GOALS, NEAR } from './town/requests.js';
import { Clock, DAYLONG } from './world/clock.js';
import { Torch } from './world/lamps.js';
import { Garden, SEEDS } from './town/garden.js';
import { FollowCamera } from './player/camera.js';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { Hud, LETTERS } from './ui/hud.js';
import { WIDGETS } from './ui/layout.js';
import { Post } from './render/post.js';
import { U, studio } from './render/shared.js';
import { clamp, damp, lerp, smooth } from './core/math.js';

const HAVEN = new Set(['home', 'town']); // where nothing wears the hunter out and wounds close at once
const QUALITY = {
  Low: { D0: 34, D1: 90, plants: 48, grassN: 190, grassR: 30, shadow: 1024, reflect: false, pr: 0.8, msaa: 2 },
  Medium: { D0: 44, D1: 125, plants: 66, grassN: 280, grassR: 40, shadow: 2048, reflect: true, pr: 1, msaa: 4 },
  High: { D0: 54, D1: 155, plants: 82, grassN: 360, grassR: 48, shadow: 3072, reflect: true, pr: 1.5, msaa: 4 },
};
const SAVE = 'gatherer-save-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } };
const save = load();
const opt = { quality: 'High', sens: 1, invert: false, follow: true, volume: 0.7, ...save.opt };
if (opt.hints === false) opt.hud = { ...opt.hud, hints: { off: true } }; delete opt.hints; // saves from before the layout could be changed
if (!QUALITY[opt.quality]) opt.quality = 'High';
const known = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, n]) => ITEM[k] && n >= 0));
const inv = known(save.inv), store = known(save.store), seen = new Set(save.seen || []);
const market = new Market(save.market); let money = Math.max(0, Math.floor(+save.money || 0));
const marks = Array.isArray(save.marks) ? save.marks.filter((m) => Array.isArray(m) && m.length === 2 && m.every(Number.isFinite)).slice(0, 9) : []; // the hunter's own markers on the map, next one first
const TOOLS = ['bait', 'doze', 'smoke', 'clap', 'web', 'trap'], LAID = new Set(['trap', 'web', 'fire']), HANDS = [...TOOLS, 'fire', ...FLASKS, ...ITEMS.filter(usable).map((i) => i.id)], FL = Object.fromEntries(FLASKS.map((k) => [k, flask(k)])); // what the bench makes, in the order the tool button goes through them, and after that the bottles of the leg pouch and whatever can be eaten
const tools = Object.fromEntries(TOOLS.map((k) => [k, (Array.isArray(save.tools?.[k]) ? save.tools[k] : []).filter((id) => ITEM[id])])); // things made at the bench: each remembers one of the finds it was made from
let who = cleanLook(save.look), introduced = !!save.look; // the hunter's name and looks, and whether they have been picked yet
const wardrobe = new Wardrobe(save.gear), belt = new Belt(save.belt), q = QUALITY[opt.quality];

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
  const clock = (world.clock = new Clock(save.time)), hours = () => clock.day * 24 + clock.h, asked = new Requests(save.asked, hours()), nests = new Nests(world); nests.restore(save.nests);
  // The guardians of the nests. They live so far apart that only one is ever awake to the hunter: that one is `beast`.
  const drake = new Beast(world, nests), crab = new Lurker(world, nests), guards = [drake, crab]; drake.known = !!save.drake; crab.known = !!save.crab; drake.caught = clamp(+save.caught || 0, 0, 4); crab.caught = clamp(+save.caught2 || 0, 0, 4); guards.forEach((g, i) => { const n = +save.parts?.[i]; if (n >= 0 && n < g.sp.parts) { g.parts = n; const l = g.model.plates.list; for (let k = Math.ceil(g.sp.parts - n); k > 0; k--) g.model.plates.take(l[(k * 37) % l.length]); } }); let beast = drake;
  const depths = new Depths(world); scene.add(depths.group); const gather = new Gatherables(world), garden = new Garden(gather, save.garden); scene.add(gather.group, garden.group); world.noReflect = [gather.group, garden.group, nests.group, depths.group];
  const pits = new Pits(world, scene); pits.restore(save.pits); const webs = new Webs(world, scene, gather); webs.restore(save.webs); world.noReflect.push(pits.group, webs.group);
  const player = new Player(world, wardrobe.fit, who); wardrobe.plain = WEARS[who.wear]; scene.add(player.model); player.torch = new Torch(player.anim.bones.back, world.landmarks.town.mat); player.torch.on = !!save.lamp; player.basket.fill(inv); player.food = clamp(save.food ?? 100, 0, 100); player.health = clamp(save.health ?? 100, 30, 100);
  /** Put on what the wardrobe says, or try something else on. Only what is really worn has an effect. */
  const hue = (id) => id && BREWS[id].color, leg = (on = wardrobe.leg) => player.anim.carry(on, belt.small.map(hue), belt.long.map(hue));
  const weather = (world.weather = clock.weather = new Weather(world, scene, save.weather)); weather.set(clock);
  const ankle = new Ankle(save.ankle); const outfit = (fit = wardrobe.fit, bag = wardrobe.bag, on = wardrobe.leg) => { player.anim.strap(ankle); if (player.anim.outfit !== fit) player.anim.wear(fit); leg(on); if (player.basket.size !== BAGS[bag].size) player.basket.resize(BAGS[bag].size, inv); suit(); }; /** How the hunter stands in the weather. */
  const shelter = () => { const p = player.pos, w = world.wind; return { dry: !weather.ready || !weather.kind || player.under > 0.5 || weather.roofed(p) || (weather.rain > 0 && weather.wind < 0.3 && warmth(p)), swims: player.swimming, against: -(Math.sin(player.yaw) * w.dx + Math.cos(player.yaw) * w.dz) }; };
  const boons = new Boons(save.boons), suit = () => { player.kit = weather.wear(boons.on(effect(wardrobe.fit, wardrobe.bag, wardrobe.leg)), wardrobe.fit, shelter()); }; outfit();
  // Every pet owned; the active one travels with the hunter.
  // Saves from before pets could grow (no version) held full-size ones: those start again at the size that can just be ridden.
  const pets = (save.pets?.length ? save.pets.map((s) => (save.v ? s : { ...s, growth: Math.min(s.growth ?? 1, 0.8) })) : [{ species: 'armadillo', growth: 0.8 }]).map((s) => petOf(world, s)); let pet = pets[clamp(save.pet || 0, 0, pets.length - 1)]; for (const p of pets) { if (p !== pet && !p.home) p.lodge(); scene.add(p.model); }
  const brood = new Brood(world, nests, save.brood);
  const town = world.landmarks.town, house = world.landmarks.home, folk = new Villagers(world); scene.add(folk.group); { const v = folk.list.find((q) => q.d.seer); town.spots.sky = { x: v.pos.x + Math.sin(v.home) * 0.9, z: v.pos.z + Math.cos(v.home) * 0.9, y0: v.pos.y, y1: town.O.y + 1.35 }; }
  const input = new Input(canvas), hud = new Hud(input, opt.hud), sound = new Sound(), cam = new FollowCamera(camera, world), post = new Post(renderer, scene, camera, q.msaa);
  hud.icons = gather.icons(renderer, { thao: mergeGeometries(piece('thao')), hinghoi: mergeGeometries(piece('hinghoi')), khao: mergeGeometries(piece('khao')) }); { const svg = (s) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`)}`;
    hud.icons.water = svg('<path d="M24 5C15 18 10 24 10 31a14 14 0 0 0 28 0C38 24 33 18 24 5z" fill="#5fc6e8" stroke="#1d4f66" stroke-width="2"/><path d="M17 31a7 7 0 0 0 6 7" fill="none" stroke="#eaf9ff" stroke-width="3"/>');
    hud.icons.dig = svg('<path d="M35 7 22 24" stroke="#3a2210" stroke-width="7"/><path d="M35 7 22 24" stroke="#c08a52" stroke-width="4"/><path d="M31 4l8 6" stroke="#3a2210" stroke-width="7"/><path d="M31 4l8 6" stroke="#c08a52" stroke-width="4"/><path d="M17 20l10 8c1 7-6 15-15 15-3-9 0-18 5-23z" fill="#aeb7bd" stroke="#30363b" stroke-width="2.4"/><path d="M21 27 14 38" stroke="#6d777e" stroke-width="2.4"/>');
    hud.icons.frame = svg('<g stroke="#3d3a16" stroke-width="7"><path d="M6 15h36M6 33h36M15 6v36M33 6v36"/></g><g stroke="#b9ad5e" stroke-width="4"><path d="M6 15h36M6 33h36M15 6v36M33 6v36"/></g><path d="M24 13v4M24 31v4M13 24h4M31 24h4" stroke="#5d5a2a" stroke-width="2"/>');
    hud.icons.fire = svg('<path d="M25 4c3 9 13 14 13 26a14 14 0 0 1-28 0c0-7 4-9 5-15 4 2 5 5 5 8 4-5 6-11 5-19z" fill="#ff8a2a" stroke="#4a1a06" stroke-width="2.4"/><path d="M25 24c1 5 6 6 6 12a7 7 0 0 1-14 0c0-5 6-6 8-12z" fill="#ffe08a"/>');
    hud.icons.cover = svg('<path d="M8 40C6 20 18 8 41 7c1 22-10 35-33 33z" fill="#6f9f3c" stroke="#23380f" stroke-width="2.6"/><path d="M8 40 31 17M17 31l-1-10M17 31l10 1M24 24V13M24 24h11" fill="none" stroke="#dbe9a6" stroke-width="2"/>');
    hud.icons.map = svg('<path d="M5 10l13-4 12 4 13-4v32l-13 4-12-4-13 4z" fill="#ecd9ac" stroke="#3a2614" stroke-width="2.4"/><path d="M18 6v32M30 10v32" stroke="#b08f58" stroke-width="1.8"/><path d="M10 32c5-9 9 2 14-6s7-3 9-8" fill="none" stroke="#a8323c" stroke-width="2.6" stroke-dasharray="1 5"/><path d="M33 21c-4-5-5-7-5-9a5 5 0 0 1 10 0c0 2-1 4-5 9z" fill="#d8433c" stroke="#3a0f0c" stroke-width="1.8"/>');
    hud.icons.watch = svg('<path d="M4 22Q24 40 44 22" fill="#d9a13a" stroke="#2b1708" stroke-width="3"/><path d="M4 22Q24 34 44 22Q24 50 4 22z" fill="#8a5a22" stroke="#2b1708" stroke-width="2"/><path d="M11 30l-4 6M24 35v7M37 30l4 6" stroke="#2b1708" stroke-width="3"/><path d="M27 5h8l-8 8h8M38 11h5l-5 5h5" fill="none" stroke="#bcd6e8" stroke-width="2.6"/>');
    hud.icons.web = svg('<path d="M24 4v40M4 24h40M10 10l28 28M38 10 10 38" stroke="#2b1c08" stroke-width="4.5"/><path d="M24 4v40M4 24h40M10 10l28 28M38 10 10 38" stroke="#ffe9a8" stroke-width="2"/><path d="M24 9q5 3 10 5-1 6 5 10-6 4-5 10-6 1-10 5-4-4-10-5 1-6-5-10 6-4 5-10 6-1 10-5zM24 17q3 2 5 2 0 3 2 5-2 2-2 5-3 0-5 2-2-2-5-2 0-3-2-5 2-2 2-5 3 0 5-2z" fill="none" stroke="#ffd45e" stroke-width="2.2"/>');
    hud.icons.pit = svg('<ellipse cx="24" cy="29" rx="20" ry="11" fill="#7a5230" stroke="#2b1708" stroke-width="2.4"/><ellipse cx="24" cy="31" rx="14.5" ry="7" fill="#1a0c05"/><path d="M24 4v15M18 13l6 7 6-7" fill="none" stroke="#ffce5a" stroke-width="4"/>'); } hud.bigIcons = studio(() => nests.icons(renderer)); for (const k in BIG) hud.icons['big' + k] = hud.bigIcons[k]; hud.buildMap(world.data, world.data.gen.trailPts); input.onDevice = () => hud.device();
  const apply = () => { input.sens = opt.sens; input.invert = opt.invert; cam.follow = opt.follow; sound.setVolume(opt.volume); };
  const placed = () => { opt.hud = hud.layout.data(); persist(); }, hintsKey = () => { hud.layout.toggle('hints'); placed(); };
  apply();
  if (save.pos && Math.abs(save.pos[0]) < PLAY && Math.abs(save.pos[1]) < PLAY) player.warp(...save.pos);
  for (const p of pets) if (p.post) p.place(p.post[0], p.post[1]); if (!pet.post) pet.near(player, player.yaw - 2.2, 3.4);
  const trip = new Expedition(save.trip), baits = new Baits(world, scene), held = new THREE.Mesh(madeGeometry('bait', 'mao'), baits.mat), smoke = new Smoke(world, scene), missiles = new Missiles(world, scene, baits.mat); held.position.set(0, -0.11, 0.035); held.castShadow = true; held.visible = false; player.anim.bones.handR.add(held); const digging = new Digging(player, baits.mat), eating = new Eating(player, baits.mat), fires = new Fires(scene), blaze = new Campfire(world, scene, fires, baits.mat); blaze.restore(save.fire); digging.equip(ankle); world.noReflect.push(smoke.mesh, fires.mesh, blaze.group, blaze.guide); const pots = [...town.cook.pots.map((p) => fires.add(p, { steam: 1 }, 1.1)), fires.add(town.cook.rice, { steam: 0.8 }, 0.7)]; { const h = house.hearth; fires.add(h, { flame: 0.9, smoke: 0.55 }, 0.85); fires.add({ x: h.x, y: h.y + 0.68, z: h.z }, { steam: 0.8 }, 0.8); }
  for (const [i, s] of (save.pets || []).entries()) if (Object.hasOwn(BIG, s.haul || '') && pets[i]) { const a = pets[i], o = nests.add(s.haul, a.pos.x, a.pos.z, 0); nests.strap(o, a); o.from = null; } // what was strapped onto a pet
  const motes = new Motes(scene); let hand = HANDS.includes(save.hand) ? save.hand : 'bait', dived = false, airT = 0, lampKnown = !!save.lit, hauled = !!save.hauled; const dry = player.pos.clone(); // last safe ground, where a find is left if the hunter has to swim
  let stage = null, before = null; // while the looks are being picked: where the hunter really is, and the looks from before
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify({ v: 2, look: introduced ? (before || who) : undefined, opt, inv, store, tools, money, market: market.data(), asked: asked.data(), pitted: taught, trip: trip.data(), nests: nests.data(player.cargo?.held && !player.cargo.on ? player.cargo : null, dry), hauled, drake: drake.known, crab: crab.known, caught: Math.round(drake.caught * 100) / 100, caught2: Math.round(crab.caught * 100) / 100, pits: pits.data(), webs: webs.data(), parts: guards.map((g) => Math.round(g.parts * 100) / 100), webbed: snared, wrested, warmed, boons: boons.data(), hand, quick, food: player.food, health: player.health, pets: pets.map((p) => p.data()), pet: pets.indexOf(pet), garden: garden.data(), time: clock.data(), lamp: player.torch.on, lit: lampKnown, marks, gear: wardrobe.data(), belt: belt.data(), ankle: ankle.data(), fire: blaze.data(), brood: brood.data(), weather: weather.data(), seen: [...seen], sought, mapped: [...mapped], pos: mode === 'title' && !save.pos ? undefined : stage || [player.pos.x, player.pos.z, player.yaw] })); } catch { /* storage blocked */ } };

  // --- resolution: start at the preset and ease down only if the GPU struggles
  let pr = Math.min(devicePixelRatio, q.pr), scale = 1, slow = 0, fast = 0;
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(Math.round(w * pr * scale), Math.round(h * pr * scale), false); post.size(w, h, pr * scale); };
  addEventListener('resize', resize); resize();

  // --- menus
  let mode = 'title', menu = null, sel = 0, region = null, edgeT = 0, auto = 0, expo = 1, warned = 0, petWarned = 0, airWarn = 0;
  const steps = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
  /** Travel home, to the village or to the ridge camp. A pet left at home stays there. */
  const PLACES = { home: [HOME.x + HOME.arrive[0], HOME.z + HOME.arrive[1], HOME.arrive[2]], town: [TOWN.x + TOWN.home[0], TOWN.z + TOWN.home[1], TOWN.home[2]], camp: [CAMP.x + 1.5, CAMP.z + 7, 0.35] };
  const travel = (to = 'home') => { const n = burden(); leave(); unload(); if (n) hud.toast(`You left the ${n} behind.`); player.warp(...PLACES[to]); if (!pet.home) { if (pet.down && to === 'home') pet.lodge(); else { pet.command('follow'); pet.near(player, player.yaw - 2.2, 3.4); } } cam.snap(player); };
  /** Arms empty in a hurry: the find stays where the hunter last stood. */
  const leave = (why) => { const o = player.cargo; if (!o) return; if (o.held && !o.on) { nests.put(o, dry, player.yaw); gather.dirty = true; if (why) hud.toast(why.replace('{}', o.def.name)); } player.release(); };
  /** The same for the one on the pet's back. */
  const unload = () => { const o = pet.haul, p = pet.pos; if (!o || pet.home) return; nests.put(o, world.data.waterLevel(p.x, p.z) > world.data.height(p.x, p.z) + 0.1 ? dry : p, pet.yaw); gather.dirty = true; };
  /** The big finds under way, which a jump across the map would leave behind. */
  const burden = () => [...new Set([player.cargo, !pet.home && pet.haul])].filter((o) => o && (o.held || o === pet.haul)).map((o) => o.def.name).join(' and the ');
  const stays = () => { const n = burden(); return n && `Leaves the ${n} here`; };
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0), room = () => player.basket.size - total(inv);
  const rows = [
    { label: 'Resume', go: () => close() },
    { label: 'Return home', value: stays, go: () => { travel('home'); close(); } },
    { label: 'Go to the village', value: stays, go: () => { travel('town'); close(); } },
    { label: 'Go to the ridge camp', value: stays, go: () => { travel('camp'); close(); } },
    { label: 'Camera speed', value: () => `${Math.round(opt.sens * 100)}%`, adj: (d) => (opt.sens = clamp(Math.round((opt.sens + d * 0.1) * 10) / 10, 0.2, 3)) },
    { label: 'Invert vertical look', value: () => (opt.invert ? 'On' : 'Off'), adj: () => (opt.invert = !opt.invert) },
    { label: 'Camera drifts behind you (controller)', value: () => (opt.follow ? 'On' : 'Off'), adj: () => (opt.follow = !opt.follow) },
    { label: 'Volume', value: () => `${Math.round(opt.volume * 100)}%`, adj: (d) => (opt.volume = clamp(Math.round((opt.volume + d * 0.1) * 10) / 10, 0, 1)) },
    { label: 'Control hints', value: () => (hud.layout.off.has('hints') ? 'Off' : 'On'), adj: hintsKey },
    { label: 'Screen layout', value: () => 'Move, hide', go: () => open('layout') },
    { label: 'Graphics (reloads)', value: () => opt.quality, adj: (d) => { opt.quality = steps(Object.keys(QUALITY), opt.quality, d); persist(); location.reload(); } },
    { label: 'Fullscreen', value: () => (document.fullscreenElement ? 'On' : 'Off'), adj: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.then?.(draw, () => {}); } },
  ];
  const act = (i, click) => { sel = i; const r = rows[i]; if (r.go) r.go(); else { r.adj(1); apply(); draw(); } sound.ui(true); void click; };
  /** Hands free for something to eat? Returns what is in the way. */
  const busy = (d) => (player.cargo ? 'You need your hands for that. Set the big find down first.' : player.swimming || player.state === 'climb' ? 'Not here, you need both hands.' : player.state !== 'move' ? 'Not now.' : eating.now ? 'One thing after the other.' : d?.squat && player.mount ? 'Hop off first, this one is eaten sitting down.' : d?.squat && world.data.waterLevel(player.pos.x, player.pos.z) > player.pos.y + 0.05 ? 'Find a dry place to sit down first.' : '');
  const chew = (d, gulp, last) => { if (gulp) return; if (d.sound === 'slurp') sound.slurp(last); else if (d.sound === 'gulp') { sound.gulp(0); sound.gulp(0.32); } else sound.munch(d.act === 'skewer' ? 0.5 : 0); input.rumble(0.05, 0.15, 50); };
  /** A dish goes down mouthful by mouthful, see dishes.js. What is left of it is lost when something interrupts the meal. */
  const serve = (it) => {
    const d = SERVE[it.id], b = BOONS[d.boon], no = busy(d) || (player.food > 99 && (boons.list.get(d.boon)?.t || 0) > d.sec * 0.5 ? 'You are full.' : ''); if (no) { hud.toast(no); sound.ui(false); return; }
    inv[it.id]--; player.basket.remove(it.id, inv[it.id]); tidbit = null; close(); const steam = it.id === 'tomyam' || it.id === 'yang' ? fires.add(player.pos.clone(), { steam: 0.22 }, 0.3) : null;
    eating.start({ ...d, steam, bite: (i, gulp) => { player.eat({ food: it.food / d.n }); chew(d, gulp, i === d.n - 1); }, done: (all, i) => { if (steam) fires.drop(steam); const sec = Math.round((d.sec * (all ? d.n : i)) / d.n); if (!sec) return; boons.add(d.boon, sec); suit(); if (d.boon === 'fresh') { player.tired = false; player.stamina = player.maxStamina; } sound.grow(); hud.toast(`${b.name}: ${b.text[0].toLowerCase() + b.text.slice(1)} for ${sec < 90 ? `${sec} seconds` : `${Math.round(sec / 60)} minutes`}.`, 4200); persist(); } }); persist();
  };
  let tidbit = null; // the last thing eaten out of the open pouch: one bite of it is still to be seen when the pouch is closed
  const aftertaste = () => { const id = tidbit; tidbit = null; if (!id || busy() || player.aiming) return; const d = nibble(id); eating.start({ ...d, bite: (i, gulp) => chew(d, gulp, false) }); };
  const eat = () => {
    const it = ITEMS[sel]; if (part || !it || !inv[it.id] || !it.food) return; if (SERVE[it.id]) { serve(it); return; }
    if (player.food > 99) { hud.toast('You are full.'); sound.ui(false); return; }
    inv[it.id]--; player.eat(it); player.basket.remove(it.id, inv[it.id]); sound.eat(); tidbit = it.id; draw(); persist();
  };
  /** The same with the pouch shut, for what is at hand. */
  const taste = (id) => {
    const it = ITEM[id]; if (!inv[id]) return; if (SERVE[id]) { serve(it); return; } const no = busy() || (player.food > 99 ? 'You are full.' : ''); if (no) { hud.toast(no); sound.ui(false); return; }
    inv[id]--; player.eat(it); player.basket.remove(id, inv[id]); tidbit = id; aftertaste(); persist();
  };
  /** Pouch: eat one, or take what is picked in hand, which is all that can be done with a tool in here. */
  const pouchAct = (a) => {
    const tool = TOOLS[sel - ITEMS.length], k = tool || ITEMS[sel]?.id; if (a === 'confirm' && !tool) { eat(); return; } if (part || a === 'feed' || !(tool ? tools[k].length : inv[k] && usable(ITEM[k]))) return;
    hand = k; close(); sound.tack(); persist();
  };
  /** Companion screen: give or take a whole stack, feed one (from the basket first, then the panniers). */
  const petAct = (a) => {
    const id = ITEMS[sel].id; let n = 0; if (!petHere()) { sound.ui(false); return; }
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
  /** At home the shelves of the warehouse are at hand too, and are used first. */
  const reach = (id) => carried(id) + (region === 'home' ? store[id] || 0 : 0), use = (id) => { if (region === 'home' && store[id] > 0) store[id]--; else spend(id); };
  // --- weather
  const warmth = (p) => blaze.lit && blaze.near(p, WARM); let dressT = 0, rainT = 0;
  const skies = (dt) => {
    weather.ready = true;    weather.update(dt, clock, camera.position); if ((dressT -= dt) < 0) { dressT = 0.25; if (weather.kind || weather.was) suit(); weather.was = !!weather.kind; } if (weather.rain > 0.25 && (rainT -= dt) < 0) { rainT = 12; garden.water(); }
    for (const e of weather.events.splice(0)) {
      if (e === 'thunder') { const d = weather.thunder.d, k = 1 - smooth(80, 1000, d) * 0.8; sound.thunder(k * (player.under > 0.5 ? 0.3 : 1)); if (k > 0.6) input.rumble(0.5 * k, 0.25 * k, 420); for (const g of guards) g.startle(k); if (pet.scare(player) && k > 0.3) { sound.yelp(1 - smooth(6, 60, pet.pos.distanceTo(player.pos))); if (!shook && mode === 'play') { shook = true; hud.toast(`${pet.name} is afraid of thunder. Right beside you it stays calm.`, 4600); } } }
      else if (mode === 'play') { if (e === 'begins') { const s = SORTS[weather.kind]; hud.toast(`${s.begins}${weather.met ? '' : ' The old weather reader by the notice board could have told you.'}`, weather.met ? 5200 : 8000); weather.met = true; if (weather.kind === 'gale' && pet.aloft) pet.linger = 0; } else hud.toast('The weather settles. It is a day like any other again.', 3200); persist(); }
    }
  };
  let shook = false;
  /** The old weather reader looks up, and says what this day holds. */
  const foretell = () => { const f = weather.forecast(clock), s = folk.list.find((v) => v.d.seer); if (s) { s.greet = 1.8; s.cool = 45; } weather.told = true; hud.toast(`\u201c${f.text}\u201d`, 9000); persist(); };
  let bed = null; // the garden plot somebody is about to plant
  const sowAct = () => {
    const it = SEEDS[sel], q = bed; if (!q || q.id || reach(it.id) < 1) { sound.ui(false); return; }
    close(); toil({ x: q.x, y: q.y, z: q.z, reach: 0.95 }, { ...it, h: 0.1, time: 1.1 }, () => { if (q.id || reach(it.id) < 1) return; use(it.id); garden.sow(q, it.id); sound.rustle(); sound.pop(0); input.rumble(0.3, 0.3, 80); persist(); });
  };
  /** The next helping for a pet at the shelter: its favourite kind first, then whatever is worth least. */
  const meal = (p) => ITEMS.filter((i) => i.food > 0 && i.kind !== 'Dish' && reach(i.id) > 0).sort((a, b) => (b.kind === p.sp.likes) - (a.kind === p.sp.likes) || a.price - b.price)[0];
  const pensAct = (a) => {
    const p = pets[sel], it = meal(p); if (a === 'feed') { if (!it || p.food > 96) { sound.ui(false); return; } use(it.id); p.feed(it); sound.eat(); draw(); persist(); return; } if (a !== 'confirm') return;
    if (p === pet && !p.home) p.lodge(); else { if (p !== pet && !pet.home) pet.lodge(); pet = p; p.command('follow'); } hud.steedOn = undefined; sound.whistle(); draw(); persist();
  };
  /** At the wardrobe: put on what is there, or have it made from finds and money first. */
  const parts = (r) => Object.entries(r.needs || {}).map(([id, n]) => ({ id, n, have: reach(id) }));
  const gearAct = () => {
    const r = wardrobe.rows[sel], n = parts(r); if (wardrobe.on(r) && r.kind !== 'leg') { sound.ui(false); return; }
    if (!wardrobe.has(r)) { if (money < r.price || n.some((q) => q.have < q.n)) { sound.ui(false); return; } money -= r.price; for (const q of n) for (let i = 0; i < q.n; i++) use(q.id); wardrobe.add(r); sound.coins(5); sound.grow(); input.rumble(0.3, 0.6, 160); hud.toast(`${r.name} is finished.`); }
    if (r.kind === 'bag' && total(inv) > r.size) { hud.toast(`You carry ${total(inv)} finds, more than fit in this basket. Put some in the warehouse first.`, 4200); sound.ui(false); } else { wardrobe.wear(r); sound.rustle(); player.anim.land(1.2); }
    outfit(); draw(); persist();
  };
  // --- the leg pouch: what is in it, what stands on the shelf at home, and drinking
  const atHome = () => region === 'home', onShelf = (k) => belt.shelf[k] || 0;
  /** Whether a bottle would do nothing now; returns what to say then. */
  const idle = (b) => (b.now === 'food' ? player.food > 96 && 'You are full.' : b.now === 'vigor' ? !player.tired && player.stamina > player.maxStamina - 4 && 'You are not tired.' : b.now === 'heal' ? player.health > 98 && 'You are not hurt.' : (boons.list.get(b.boon)?.t || 0) > b.sec * 0.5 && 'The last one is still at work.') || '';
  const quaff = (k) => {
    const b = FL[k], no = busy() || idle(b); if (no) { hud.toast(no); sound.ui(false); return false; } const slot = belt.use(b.size, b.id); if (slot < 0) return false; leg(); sound.uncork(); const g = [bottle(b.size, b.id, { cork: false }), bottle(b.size, null, { cork: false })], long = b.size === 'long';
    eating.start({ act: 'flask', n: 1, cyc: long ? 1.75 : 1.15, tall: long ? 0.142 : 0.07, scale: long ? 1.2 : 1.4, geo: (i) => g[i], bite: (i, gulp) => { if (gulp) return; for (let j = 0; j < (long ? 3 : 2); j++) sound.gulp(j * 0.24); input.rumble(0.1, 0.3, 120); }, done: (all, i) => {
      g.forEach((q) => q.dispose()); if (!all && !i) { belt[b.size][slot] ||= b.id; leg(); return; } // nothing was drunk yet: the cork goes back on
      if (b.now === 'food') player.eat({ food: 45 }); else if (b.now === 'vigor') { player.tired = false; player.stamina = player.maxStamina; } else if (b.now === 'heal') player.health = Math.min(100, player.health + 55); else { boons.add(b.boon, b.sec); suit(); }
      motes.burst(b.color); sound.grow(); input.rumble(0.2, 0.6, 200); hud.toast(b.boon ? `${b.name}: ${BOONS[b.boon].text[0].toLowerCase() + BOONS[b.boon].text.slice(1)} for ${b.sec < 90 ? `${b.sec} seconds` : `${Math.round(b.sec / 60)} minutes`}.` : `${b.name}: ${{ food: 'you are not hungry any more', vigor: 'your stamina is back', heal: 'your wounds close' }[b.now]}.`, 3400); persist();
    } }); persist(); return true;
  };
  /** The places of the kit screen: seven in the pouch, then the eight kinds on the shelf. From fifteen on it is the ankle pouch, a column for each kind of tool. */
  const kitAt = (i) => { if (i >= 15) return ankle.at(i - 15); if (i >= 7) { const k = FLASKS[i - 7]; return { shelf: k, n: onShelf(k), ...FL[k], k }; } const size = i < 4 ? 'small' : 'long', at = i < 4 ? i : i - 4, id = belt[size][at]; return { size, at, k: id && `${size}-${id}`, ...(id ? FL[`${size}-${id}`] : {}) }; };
  const strapOn = (c, a, no) => {
    if (a !== 'confirm' || ankle[c.kind] === c.id) return no(); if (!atHome()) return no('You can change your tools at home.'); const n = parts(c);
    if (!ankle.has(c.kind, c.id)) { if (money < c.price || n.some((q) => q.have < q.n)) return no(); money -= c.price; for (const q of n) for (let i = 0; i < q.n; i++) use(q.id); ankle.add(c.kind, c.id); sound.coins(4); sound.grow(); input.rumble(0.3, 0.6, 160); hud.toast(`${c.name} is finished.`); }
    ankle[c.kind] = c.id; player.anim.strap(ankle); digging.equip(ankle); sound.rustle(); sound.tack(); draw(); persist();
  };
  const kitAct = (a) => {
    const c = kitAt(sel), no = (t) => { if (t) hud.toast(t); sound.ui(false); };
    if (c.kind) return strapOn(c, a, no); if (a === 'feed') { if (!atHome()) return no('Leave the pouch or fetch it at home.'); wardrobe.wear({ kind: 'leg' }); sound.rustle(); outfit(); }
    else if (c.shelf) { if (a !== 'confirm' || !c.n) return no(); if (belt.put(c.size, c.id) < 0) return no(c.size === 'small' ? 'All four loops are taken.' : 'All three sleeves are taken.'); belt.shelf[c.shelf]--; sound.clink(); leg(); }
    else if (!c.id) return no();
    else if (a === 'take') { if (!atHome()) return no('The shelf is at home.'); if (onShelf(c.k) >= SHELF) return no('The shelf is full of these.'); belt[c.size][c.at] = null; belt.shelf[c.k] = onShelf(c.k) + 1; sound.clink(); leg(); }
    else { if (!wardrobe.leg) return no('The pouch hangs at home.'); const t = busy() || idle(c); if (t) return no(t); const k = c.k; close(); quaff(k); return; }
    draw(); persist();
  };
  const shelved = () => (atHome() ? FLASKS.flatMap((k, i) => (onShelf(k) ? [i + 7] : [])) : []); // the places of the kinds that stand on the shelf
  const kitMove = (dx, dy) => { const S = shelved(), n = S.length, at = S.indexOf(sel); if (sel > 14) { const q = sel - 15, c = ((q % 3) + dx + 3) % 3, r = Math.floor(q / 3) + dy; sel = r < 0 ? (n ? S[Math.min(c, n - 1)] : c) : 15 + Math.min(2, r) * 3 + c; return; } if (dy > 0 && (sel > 6 || !n)) { sel = 15 + Math.min(2, (sel > 6 ? at : sel) % 4); return; } if (dy < 0 && sel < 7) return; if (dx) sel = sel < 7 ? (sel + dx + 7) % 7 : S[(at + dx + n) % n]; if (dy && n) sel = sel < 7 ? S[Math.min(sel, n - 1)] : Math.min(6, at); };
  /** The kit screen shows the real leg, from the side the pouch hangs on. */
  const kitEye = new THREE.Vector3(), kitAim = new THREE.Vector3(); const showLeg = (dt, cut) => {
    const P = player, y = P.yaw, low = sel > 14, turn = [1.45, 2, 2.7][(sel - 15) % 3], L = low && P.anim.bones.shinL.getWorldPosition(new THREE.Vector3()), q = L || P.anim.bones.thighR.getWorldPosition(new THREE.Vector3()), R = [-Math.cos(y), Math.sin(y)], F = [Math.sin(y), Math.cos(y)], off = innerWidth > innerHeight ? 0.3 : 0, D = [F[0] * Math.cos(turn) - R[0] * Math.sin(turn), F[1] * Math.cos(turn) - R[1] * Math.sin(turn)], e = low ? new THREE.Vector3(q.x + D[0] * 0.95, q.y + 0.12, q.z + D[1] * 0.95) : new THREE.Vector3(q.x + R[0] * 1.15 - F[0] * 0.1, q.y + 0.1, q.z + R[1] * 1.15 - F[1] * 0.1), a = low ? new THREE.Vector3(q.x + D[1] * off * 0.8, q.y - 0.2, q.z - D[0] * off * 0.8) : new THREE.Vector3(q.x + F[0] * off, q.y - 0.17, q.z + F[1] * off); e.y = Math.max(e.y, world.data.height(e.x, e.z) + 0.25);
    if (cut) { camera.getWorldPosition(kitEye); camera.getWorldDirection(kitAim).multiplyScalar(3).add(kitEye); } const k = damp(9, dt); kitEye.lerp(e, k); kitAim.lerp(a, k); camera.position.copy(kitEye); camera.lookAt(kitAim); const f = camera.fov + (42 - camera.fov) * k; if (Math.abs(f - camera.fov) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  };
  /** Trying things on: the hunter stands before the clothes, the camera looks in from the porch. */
  let turn = 0, turnTo = 0; const trying = (dt) => {
    const s = house.spots.gear, f = Math.atan2(s.s, s.c) - 0.5, p = player.pos, k = damp(9, dt), R = [Math.cos(f), -Math.sin(f)]; turnTo -= input.look.x * 1.15; turn += (turnTo - turn) * damp(10, dt);
    p.x += (s.x - p.x) * k; p.z += (s.z - p.z) * k; player.yaw = f + 0.25 + turn; player.update(dt, STILL, f); player.basket.update(dt); player.events.length = 0;
    const d = 2.6, off = innerWidth > innerHeight ? 0.72 : 0, y = p.y + 1.0; camera.position.set(p.x + Math.sin(f) * d + R[0] * off * 0.6, y + 0.32, p.z + Math.cos(f) * d + R[1] * off * 0.6); camera.lookAt(p.x + R[0] * off, y, p.z + R[1] * off); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  };
  // --- who the hunter is: name, face, hair and everyday clothes, picked before setting out and later at the wardrobe
  let grid = null, nearness = 0; const LAST = PARTS.length + 1;
  /** The same place as for trying clothes on. The camera comes close for everything above the collar. */
  const posing = (dt, cut) => {
    const s = house.spots.gear, f = Math.atan2(s.s, s.c) - 0.5, p = player.pos, R = [Math.cos(f), -Math.sin(f)], wide = innerWidth > innerHeight; turnTo -= input.look.x * 1.15; turn += (turnTo - turn) * damp(10, dt); nearness += ((PARTS[sel - 1]?.near ? 1 : 0) - nearness) * (cut ? 1 : damp(6, dt));
    p.x = s.x; p.z = s.z; player.yaw = f + 0.25 + turn; player.update(dt, STILL, f); player.basket.update(dt); player.events.length = 0;
    const k = nearness, d = lerp(2.6, 1.25, k), off = wide ? lerp(0.72, 0.235, k) : 0, y = p.y + lerp(1.0, 1.57, k), fov = lerp(46, 34, k); camera.position.set(p.x + Math.sin(f) * d + R[0] * off * 0.6, y + lerp(0.32, 0.07, k), p.z + Math.cos(f) * d + R[1] * off * 0.6); camera.lookAt(p.x + R[0] * off, y, p.z + R[1] * off); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  };
  const dressUp = () => { player.anim.restyle(who); player.anim.strap(ankle); leg(); wardrobe.plain = WEARS[who.wear]; };
  const openLook = () => {
    outfit('trail'); before = { ...who }; grid = null; if (!introduced) { stage = [player.pos.x, player.pos.z, player.yaw]; const s = house.spots.gear; player.warp(s.x, s.z); } open('look'); turn = turnTo = 0; posing(0.016, true); draw();
  };
  const doneLook = (keep = true) => {
    const first = !introduced; if (keep) who.name = cleanName(who.name).trim(); else { who = before; dressUp(); } before = null; introduced = true; grid = null; document.activeElement?.blur?.(); outfit();
    if (!first) { open('gear'); return; }
    if (stage) { player.warp(...stage); stage = null; } sound.grow(); close(); cam.snap(player); if (who.name) hud.toast(`Good luck out there, ${who.name}.`, 3600);
  };
  const lookPick = (i, id) => { const p = PARTS[i - 1]; sel = i; if (who[p.id] !== id) { who[p.id] = id; dressUp(); if (p.id === 'wear' || p.id === 'dye') sound.rustle(); } draw(); };
  const lookStep = (d) => { const p = PARTS[sel - 1]; if (p) lookPick(sel, steps(Object.keys(p.all), who[p.id], d)); };
  /** The first letter of every word is a capital. */
  const letter = (i) => { const c = LETTERS[i], n = who.name; grid = i; if (c === 'Done') grid = null; else who.name = c === 'Delete' ? [...n].slice(0, -1).join('') : cleanName(n + (c === 'Space' ? ' ' : !n || /[ '-]$/.test(n) ? c : c.toLowerCase())); draw(); };
  const lookOn = { pick: lookPick, letter: (i) => { sound.ui(true); letter(i); }, done: () => doneLook(), name: (t) => { who.name = cleanName(t); }, focus: () => { if (sel !== 0) { sel = 0; hud.el.look.querySelectorAll('.pick').forEach((e) => e.classList.toggle('sel', e.dataset.i === '0')); } }, next: () => { sel = 1; sound.ui(false); draw(); } };
  const looking = (dt) => {
    posing(dt); const H = (a) => input.hit(a), dx = (H('right') ? 1 : 0) - (H('left') ? 1 : 0), dy = (H('down') ? 1 : 0) - (H('up') ? 1 : 0), writing = document.activeElement instanceof HTMLInputElement;
    if (writing) { if (input.device === 'kb') { if (H('back') || H('pause')) document.activeElement.blur(); return; } document.activeElement.blur(); }
    if (grid !== null) {
      const n = LETTERS.length, cols = 7; if (H('back') || H('pause')) { grid = null; sound.ui(false); draw(); } else if (H('take')) { const g = grid; letter(LETTERS.indexOf('Delete')); grid = g; draw(); sound.ui(false); } else if (H('confirm')) { letter(grid); sound.ui(true); }
      else if (dx || dy) { grid = dx ? (grid + dx + n) % n : grid + dy * cols; if (grid < 0) grid = Math.min(n - 1, grid + cols * Math.ceil(n / cols)); else if (grid >= n) grid = Math.floor((grid - dy * cols) / cols) < Math.floor((n - 1) / cols) ? n - 1 : grid % cols; draw(); sound.ui(false); } return;
    }
    if (H('back') || H('pause')) { if (introduced) doneLook(false); return; }
    if (H('prev')) turnTo -= 0.75; if (H('next')) turnTo += 0.75;
    if (H('feed')) { who = anyLook(who); dressUp(); sound.rustle(); draw(); } else if (H('confirm')) { sound.ui(true); if (sel === LAST) doneLook(); else if (sel) { sel++; draw(); } else if (input.device === 'kb') hud.writeName(); else { grid = 0; draw(); } }
    else if (dy) { sel = (sel + dy + LAST + 1) % (LAST + 1); sound.ui(false); draw(); } else if (dx && PARTS[sel - 1]) { lookStep(dx); sound.ui(false); }
  };
  /** Markers on the map: one press sets one, pressing on it takes it away again. */
  let cursor = null, sought = GROWS.some((i) => i.id === save.sought) ? save.sought : ''; // sought: whose areas the map shows
  // what the map can show: picked at least once, or somebody in the village has said where it grows. Saves from before this go by what was ever carried.
  const mapped = new Set((Array.isArray(save.mapped) ? save.mapped : Object.keys(inv)).filter((id) => GROWS.some((i) => i.id === id))); for (const q of asked.mine) if (q.kind === 'fetch') mapped.add(q.item);
  const seek = (id) => { sought = id; sound.ui(!!id); draw(); persist(); };
  const pin = (q) => { const i = hud.near(marks, q); if (i >= 0) marks.splice(i, 1); else if (marks.length < 9) marks.push([Math.round(q[0]), Math.round(q[1])]); else { sound.ui(false); return; } sound.ui(i < 0); draw(); persist(); };
  const chart = (dt) => { // the map screen: the left stick or the direction keys move the cursor
    const K = (c) => (input.keys.has(c) ? 1 : 0), x = clamp(input.move.x + K('ArrowRight') - K('ArrowLeft'), -1, 1), y = clamp(K('ArrowDown') - K('ArrowUp') - input.move.y, -1, 1), m = Math.hypot(x, y);
    if (m > 0.05) { const v = 1050 * dt * m ** 0.5; cursor = [clamp(cursor[0] + x * v, -PLAY, PLAY), clamp(cursor[1] + y * v, -PLAY, PLAY)]; draw(); } const step = input.hit('next') - input.hit('prev'); if (step) { const ids = ['', ...GROWS.map((i) => i.id).filter((id) => mapped.has(id))]; if (ids.length > 1) seek(ids[(Math.max(0, ids.indexOf(sought)) + step + ids.length) % ids.length]); else sound.ui(false); } if (input.hit('confirm')) pin(cursor); else if (input.hit('feed') && marks.length) { marks.length = 0; sound.ui(false); draw(); persist(); }
  };
  /** Moving and hiding the parts of the HUD. sel: the one taken hold of. */
  const layAct = (a) => { if (a === 'back') { open('pause'); sel = rows.findIndex((r) => r.label === 'Screen layout'); draw(); return; } if (a === 'feed') hud.layout.reset(); else hud.layout.toggle(WIDGET[sel]); placed(); sound.ui(true); draw(); };
  const arranging = (dt) => {
    const H = (a) => input.hit(a), K = (c) => (input.keys.has(c) ? 1 : 0), P = (i) => (input.pad && input.padPrev[i] ? 1 : 0), step = H('next') - H('prev');
    if (H('back') || H('pause')) { layAct('back'); return; } if (H('confirm')) layAct('confirm'); else if (H('feed')) layAct('feed');
    if (step) { sel = (sel + step + WIDGET.length) % WIDGET.length; sound.ui(false); draw(); }
    const x = clamp(input.move.x + K('ArrowRight') - K('ArrowLeft') + P(15) - P(14), -1, 1), y = clamp(K('ArrowDown') - K('ArrowUp') + P(13) - P(12) - input.move.y, -1, 1), m = Math.hypot(x, y);
    if (m > 0.05) { const v = innerHeight * 0.6 * dt * Math.min(1, m); hud.layout.nudge(WIDGET[sel], x * v, y * v); shifted = true; } else if (shifted) { shifted = false; placed(); } hud.frames();
  };
  const WIDGET = Object.keys(WIDGETS); let shifted = false;
  let stall = null;
  /** The big find on the pet, if that is near enough to sell from. It takes the slot after the small finds. */
  const pack = () => (petHere() ? pet.haul : null);
  const shop = (k) => { stall = k; open('market'); if (pack()) { sel = ITEMS.length; draw(); return; } const own = ITEMS.findIndex((i) => STALLS[k].deals(i) && carried(i.id) > 0); sel = own >= 0 ? own : ITEMS.findIndex((i) => STALLS[k].deals(i)); draw(); };
  /** Market stall: sell one, sell every one of a kind, or buy one. */
  const marketAct = (a) => {
    if (sel >= ITEMS.length) { const o = pack(); if (!o || a === 'take') { sound.ui(false); return; } const pay = worth(stall, o.def); nests.drop(o); money += pay; sel = 0; sound.coins(9); input.rumble(0.3, 0.6, 160); hud.toast(`Sold the ${o.def.name} for ${pay} baht.`); draw(); persist(); return; }
    const it = ITEMS[sel], was = money;
    if (a === 'take') {
      const cost = market.charges(it), pan = room() <= 0; if (!market.stock(stall, it) || money < cost || (pan && !(petHere() && pet.tacked && pet.room > 0))) { sound.ui(false); return; }
      money -= cost; market.buy(it); if (pan) { inv[it.id] ||= 0; pet.put(it.id); } else { inv[it.id] = (inv[it.id] || 0) + 1; player.basket.add(it.id); }
    } else { const n = a === 'feed' ? carried(it.id) : Math.min(1, carried(it.id)); if (!n) { sound.ui(false); return; } for (let i = 0; i < n; i++) spend(it.id); money += n * market.pays(stall, it); }
    sound.coins(a === 'take' ? 2 : 2 + Math.round(Math.abs(money - was) / 12)); input.rumble(0.1, 0.35, 60); draw(); persist();
  };
  // --- the notice board: what the village asks for
  const ready = (q) => (q.kind === 'fetch' ? carried(q.item) >= q.n : q.kind === 'big' ? [player.cargo?.held && !player.cargo.on && player.cargo, pack()].find((o) => o && o.kind === q.big) || false : q.p >= q.n);
  const thanks = (q) => {
    const o = q.kind === 'big' && ready(q); if (q.kind === 'fetch') for (let i = 0; i < q.n; i++) spend(q.item); if (o) { if (player.cargo === o) player.release(); nests.drop(o); gather.dirty = true; }
    const pay = asked.pays(q), up = asked.settle(q); money += pay; market.favour = asked.favour; sound.coins(8); input.rumble(0.3, 0.6, 160); const by = q.who.split(',')[0]; if (up) { setTimeout(() => sound.grow(), 500); hud.toast(`${by} pays ${pay} baht. The village now calls you ${up.name}: ${up.gift[0].toLowerCase() + up.gift.slice(1)}.`, 6000); } else hud.toast(`\u201cThank you${who.name ? `, ${who.name}` : ''}!\u201d ${by} pays ${pay} baht.`, 3200); persist();
  };
  const notices = () => [...asked.mine, ...asked.open];
  const boardAct = (a) => {
    const l = notices(), q = l[sel]; if (!q) { sound.ui(false); return; } const mine = asked.mine.includes(q);
    if (a === 'take') { if (!mine) { sound.ui(false); return; } asked.drop(q); market.favour = asked.favour; sound.ui(false); } else if (a !== 'confirm') return;
    else if (mine) { if (!ready(q)) { sound.ui(false); return; } thanks(q); } else { if (!asked.accept(q)) { sound.ui(false); return; } sound.rustle(); sound.tack(); input.rumble(0.1, 0.3, 60); if (q.kind === 'survey') { const at = GOALS[q.at]; if (marks.length < 9 && !marks.some((m) => m[0] === at[0] && m[1] === at[1])) marks.push([...at]); hud.toast('The place is marked on your map.'); } if (q.kind === 'fetch') { sought = q.item; if (!mapped.has(q.item)) { mapped.add(q.item); hud.toast(`${q.who.split(',')[0]} tells you where to look. Your map now shows where to find ${ITEM[q.item].name}.`, 5200); } } sel = asked.mine.length - 1; }
    sel = Math.min(sel, Math.max(0, notices().length - 1)); draw(); persist();
  };
  const errands = (dt) => { // what happens out there and matters to somebody
    asked.update(hours()); for (const [e, q] of asked.events.splice(0)) { if (e === 'late') { market.favour = asked.favour; hud.toast(`Too late for ${q.who.split(',')[0]}: ${q.goal}.`, 4200); sound.ui(false); } else if (region === 'town') hud.toast('New requests hang on the notice board.', 3200); }
    for (const q of asked.done('survey', (q) => q.at === region)) { sound.region(); hud.toast(`You have seen enough for ${q.who}. Report back at the notice board.`, 4600); persist(); }
    const close = drake.active && drake.asleep && player.state !== 'faint' && drake.pos.distanceTo(player.pos) < NEAR; if (close || drake.mood === 'angry') for (const q of asked.watch(close ? dt : 0, drake.mood === 'angry')) { sound.region(); hud.toast(`That is enough for the book. Get away quietly and tell ${q.who}.`, 4600); persist(); }
    if ((errT -= dt) < 0) { errT = 0.4; for (const q of asked.mine) { const r = !!ready(q); if (r && !q.told && (q.kind === 'fetch' || q.kind === 'big')) hud.toast(q.kind === 'big' ? `This is what ${q.who.split(',')[0]} is looking for. Bring it to the notice board in one piece.` : `You have everything for ${q.who.split(',')[0]}. Take it to the notice board.`, 3800); q.told = r; } hud.quests(asked.mine.map((q) => ({ id: q.id, icon: hud.noticeIcon(q), have: q.kind === 'fetch' ? Math.min(q.n, carried(q.item)) : q.kind === 'watch' ? Math.floor(q.p) : 0, n: q.kind === 'fetch' || q.kind === 'watch' ? q.n : 0, name: q.kind === 'fetch' ? ITEM[q.item].name : q.kind === 'big' ? BIG[q.big].name : q.kind === 'survey' ? REGIONS[q.at][0] : q.kind === 'watch' ? 'Watch the drake sleep' : 'Trap the drake', ready: !!ready(q), left: lasts(q.due - hours()) }))); }
  };
  let errT = 0; market.favour = asked.favour;
  /** Hours of the game as minutes of play; the night passes faster than the day, so this is rough. */
  const lasts = (h) => { const d = Math.floor(h / 24), m = (d * DAYLONG + clock.until((clock.h + h) % 24)) / 60; return m < 1.5 ? '1 min' : `${Math.round(m)} min`; };
  const craft = new Craft(hud, input, sound, {
    count: reach, tools, take: use,
    held: (r) => (r.cook ? inv[r.id] || 0 : r.pick ? belt.count(r.id) : tools[r.id].length), full: (r) => (r.pick ? ((wardrobe.leg && belt.free(r.id) >= 0) || (atHome() && onShelf(`${r.id}-${craft.cap}`) < SHELF) ? false : !wardrobe.leg && !atHome() ? 'Your leg pouch is at home' : 'No room in the leg pouch') : r.cook ? room() < r.yields[2] - r.needs.reduce((a, n) => a + n.n, 0) * (region === 'home' ? 0 : 1) : tools[r.id].length >= r.max), tabs: () => hud.tabs('craft', pet.name),
    give: (r, n, berry) => { if (r.cook) { n = Math.max(1, Math.min(n, room())); inv[r.id] = (inv[r.id] || 0) + n; for (let i = 0; i < n; i++) player.basket.add(r.id); persist(); return n; } if (r.pick) { const key = `${r.id}-${berry}`; let k = 0, up = 0; for (; k < n; k++) if (wardrobe.leg && belt.put(r.id, berry) >= 0) continue; else if (atHome() && onShelf(key) < SHELF) { belt.shelf[key] = onShelf(key) + 1; up++; } else break; leg(); if (up) hud.toast(up < k ? 'One is in the pouch, one on the shelf.' : up > 1 ? 'They stand on the shelf with your spare bottles.' : 'It stands on the shelf with your spare bottles.', 3200); persist(); return k; } const k = Math.min(n, r.max - tools[r.id].length); for (let i = 0; i < k; i++) tools[r.id].push(berry); persist(); return k; },
  });
  /** The pouch has two parts: 0 what can be used, 1 what is only good for crafting. What the bench made comes first and counts on from the end of ITEMS. */
  let part = 0; const inPart = (p) => [...(p ? [] : TOOLS.flatMap((t, i) => (tools[t].length ? [ITEMS.length + i] : []))), ...ITEMS.flatMap((i, k) => (inv[i.id] > 0 && usable(i) === !p ? [k] : []))];
  const turnPart = () => { part = 1 - part; sel = inPart(part)[0] ?? 0; sound.ui(true); draw(); };
  /** What the open screen lists, as places in ITEMS (or SEEDS): only what is there. null for screens without such a list. */
  const listed = () => {
    if (menu === 'pouch') return inPart(part); const f = { pet: (i) => inv[i.id] > 0 || pet.inv[i.id] > 0, store: (i) => inv[i.id] > 0 || store[i.id] > 0, market: (i) => carried(i.id) > 0 || market.stock(stall, i) > 0, sow: (i) => reach(i.id) > 0 }[menu]; if (!f) return null;
    const l = (menu === 'sow' ? SEEDS : ITEMS).flatMap((i, k) => (f(i) ? [k] : [])); if (menu === 'market' && pack()) l.push(ITEMS.length); return l;
  };
  /** When the last of a kind is gone, the cursor goes on to the next one there is. */
  const settle = (l) => { if (l.length && !l.includes(sel)) sel = l.find((k) => k > sel) ?? l[l.length - 1]; };
  const draw = () => { const l = listed(); if (l) settle(l); if (menu === 'kit' && sel > 6 && sel < 15) { const s = shelved(); if (s.length) settle(s); else sel = 0; } if (menu === 'craft') craft.draw(); if (menu === 'layout') hud.drawLayout(sel, (i) => { sel = i; draw(); }, layAct); if (menu === 'look') hud.drawLook(who, sel, grid, !introduced, lookOn); if (menu === 'kit' && sel > 14) { const c = kitAt(sel); hud.drawAnkle(ankle, sel, c, parts(c), money, (id) => id in inv || store[id] > 0, atHome(), pet.name, craft, (i) => { sel = i; draw(); }, kitAct); } else if (menu === 'kit') hud.drawKit(belt, wardrobe.leg, sel, kitAt(sel), atHome(), pet.name, craft, (i) => { sel = i; draw(); }, kitAct); if (menu === 'gear') { const r = wardrobe.rows[sel]; outfit(r.kind === 'fit' ? r.id : undefined, r.kind === 'bag' ? r.id : undefined, r.kind === 'leg' ? true : undefined); hud.drawGear(wardrobe, sel, parts(r), money, (id) => id in inv || store[id] > 0, (i) => { sel = i; draw(); }, gearAct); } if (menu === 'sow') hud.drawSow(SEEDS, l, sel, reach, (i) => { sel = i; draw(); }, sowAct); if (menu === 'pens' || menu === 'pet') for (const p of pets) if (p.iconKey !== p.looks) { p.iconKey = p.looks; p.icon = p.portrait(renderer); } if (menu === 'pens') { hud.drawPens(pets, pet, sel, meal(pets[sel]), (i) => { sel = i; draw(); }, pensAct); } if (menu === 'board') hud.drawBoard(asked, sel, (q) => ({ have: q.kind === 'fetch' ? carried(q.item) : q.p, ready: !!ready(q), known: mapped.has(q.item), left: lasts(asked.mine.includes(q) ? q.due - hours() : q.hours) }), (i) => { sel = i; draw(); }, boardAct, money); if (menu === 'market') hud.drawMarket(stall, market, inv, petHere() ? pet : null, player.basket.size, money, l, sel, (i) => { sel = i; draw(); }, marketAct, pack() && { ...pack().def, icon: hud.bigIcons[pack().kind], pay: worth(stall, pack().def) }); if (menu === 'store') hud.drawStore(inv, store, petHere() ? pet : null, player.basket.size, l, sel, (i) => { sel = i; draw(); }, storeAct); if (menu === 'pause') hud.drawPause(rows, sel, act, `${who.name ? `${who.name}, day` : 'Day'} ${clock.day}, ${clock.name.toLowerCase()}`); if (menu === 'pet') hud.drawPet(pet, inv, player.basket.size, l, sel, petHere(), (i) => { sel = i; draw(); }, petAct); if (menu === 'pouch') hud.drawPouch({ inv, shown: l, sel, part, hand, made: TOOLS.map((k) => ({ id: k, n: tools[k].length, icon: tools[k].length ? craft.icon(k, tools[k].at(-1)) : '' })), counts: [0, 1].map((p) => inPart(p).length), food: player.food, pet, cap: player.basket.size, asked: (id) => asked.mine.some((q) => q.item === id), wanted: asked.mine.filter((q) => q.item === ITEMS[sel]?.id).map((q) => ({ who: q.who, n: q.n, have: carried(q.item), ready: !!ready(q), left: lasts(q.due - hours()) })) }, (i) => { sel = i; draw(); }, pouchAct, (p) => { if (p !== part) turnPart(); }); if (menu === 'map') hud.drawMap(player.pos, player.yaw, seen, nests, marks, cursor, pits.list, webs.list, { id: sought, nodes: gather.nodes, inv, mapped, pick: seek }); };
  const open = (m, fire = false) => { if (menu === 'craft') craft.close(); if (menu) hud.show(menu, false); if (menu === 'layout') hud.arrange(false); if (m === 'layout') hud.arrange(true, { pick: (i) => { sel = i; draw(); }, drop: placed }); player.aiming = player.sipping = held.visible = false; site = null; pits.preview(null); webs.preview(null); blaze.preview(null); orderT = 0; hud.orders(pet.name, null); baits.preview(null); if (m === 'craft') craft.open(fire); if (m === 'map') cursor = [player.pos.x, player.pos.z]; menu = m; sel = 0; if (m === 'pouch') { part = !inPart(0).length && inPart(1).length ? 1 : 0; sel = inPart(part)[0] ?? 0; } if (m === 'gear') { sel = wardrobe.rows.findIndex((r) => wardrobe.on(r)); turn = turnTo = 0; } hud.show('hud', m !== 'gear' && m !== 'kit' && m !== 'look'); if (m === 'kit') { const i = [...belt.small, ...belt.long].findIndex(Boolean); sel = Math.max(0, i); showLeg(0, true); } input.menu = true; hud.show(m, true); draw(); if (document.pointerLockElement) document.exitPointerLock(); sound.ui(true); persist(); };
  const close = () => { if (!menu) return; if (menu === 'layout') hud.arrange(false); if (menu === 'craft') craft.close(); if (menu === 'kit' || menu === 'look') hud.show('hud', true); if (menu === 'gear') { outfit(); hud.show('hud', true); player.yaw = Math.atan2(house.spots.gear.s, house.spots.gear.c) + Math.PI; cam.snap(player); } hud.show(menu, false); menu = null; input.menu = false; input.pressed.clear(); sound.ui(false); if (input.device === 'kb') input.lock(); persist(); aftertaste(); };
  hud.onTab = (m) => { if (m !== menu) { const s = menu === 'kit' || !ITEMS[sel] ? 0 : sel; open(m); if (m === 'pouch') { if (s && inv[ITEMS[s].id] > 0) { sel = s; part = usable(ITEMS[s]) ? 0 : 1; } } else if (m !== 'kit') sel = s; draw(); } };
  const TABS = ['pouch', 'kit', 'pet', 'craft'], cycle = (a) => hud.onTab(steps(TABS, menu, a === 'next' ? 1 : -1));
  hud.onDevice = () => draw();
  document.addEventListener('pointerlockchange', () => { if (!input.locked && mode === 'play' && !menu && input.device === 'kb') open('pause'); });
  canvas.addEventListener('click', () => { if (mode === 'play' && !menu && !input.locked) input.lock(); });
  hud.el.map.classList.add('on'); hud.el.map.addEventListener('click', (e) => { if (menu !== 'map') return; if (e.target.tagName === 'CANVAS') pin((cursor = hud.mapAt(e))); else if (!e.target.closest('.sheet')) close(); }); hud.el.map.addEventListener('mousemove', (e) => { if (menu === 'map' && e.target.tagName === 'CANVAS') { cursor = hud.mapAt(e); draw(); } });
  hud.el.gear.addEventListener('mousemove', (e) => { if (menu === 'gear' && e.buttons && !e.target.closest('.sheet')) turnTo += e.movementX * 0.011; }); hud.el.gear.classList.add('on'); hud.el.look.addEventListener('mousemove', (e) => { if (menu === 'look' && e.buttons && !e.target.closest('.sheet')) turnTo += e.movementX * 0.011; }); hud.el.look.classList.add('on');
  addEventListener('beforeunload', persist); document.addEventListener('visibilitychange', () => document.hidden && persist()); setInterval(persist, 15000);

  const begin = () => { mode = 'play'; hud.show('title', false); hud.show('hud', true); sound.start(); cam.snap(player); if (!introduced) openLook(); else if (input.device === 'kb') input.lock(); };

  // --- per frame helpers
  const v = new THREE.Vector3(), fwd = new THREE.Vector3(), eye = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 }; };
  const surface = (q = player) => underfoot(world, q.pos, q.depth);

  let picked = -1, climbed = false;
  /** Finds go in the basket; once that is full, in the panniers if the pet is at hand. */
  const canCarry = () => room() > 0 || (pet.room > 0 && pet.tacked && pet.pos.distanceTo(player.pos) < 20);
  const nearPet = () => pet.rideable && !pet.rider && Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z) < 3.6 && Math.abs(pet.pos.y - player.pos.y) < 2;
  /** What it takes to dress a wound: two herbs, the cheapest first, and a vine. Null if something is missing. */
  const salve = () => { const h = []; for (const i of ITEMS.filter((i) => i.kind === 'Herb').sort((a, b) => a.price - b.price)) for (let k = Math.min(2 - h.length, reach(i.id)); k > 0; k--) h.push(i.id); return h.length === 2 && reach('thao') > 0 ? [...h, 'thao'] : null; };
  const ails = () => pet.wound > 3 && !pet.dressed && !pet.rider && !pet.chased && pet.daze <= 0 && pet.grounded && Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z) < 3.4 && Math.abs(pet.pos.y - player.pos.y) < 2;
  const nurse = () => {
    const p = pet.pos, kit = salve(); if (!kit) { sound.ui(false); return; } if (pet.order !== 'stay' && !pet.home) pet.command('follow'); pet.called = false;
    toil({ x: p.x, y: p.y + 0.35, z: p.z, reach: 0.98 }, { id: kit[0], h: 0.55, time: 2.6 }, () => { const q = salve(); if (!q || !ails()) return; for (const id of q) use(id); pet.tend(); sound.tie(1); sound.snort(); input.rumble(0.2, 0.4, 120); hud.toast(`The wound is dressed. ${pet.name} will be well in about ${Math.max(1, Math.round(pet.heals / 60))} min.`, 3600); persist(); });
  };
  /** One button: hop off, climb on, or whistle. */
  const rideKey = () => {
    if (player.state === 'faint' || player.hop) return; if (player.cargo && nearPet()) { full(); return; }
    if (player.mount) player.dismount(); else if (nearPet() && player.state === 'move') player.ride(pet); else if (pet.haul && !player.cargo && pet.pos.distanceTo(player.pos) < 3.6) { hud.toast(`${pet.name} carries the ${pet.haul.def.name}. Take it down before you ride.`); sound.ui(false); } else if (pet.lame && pet.sp.rides !== false && !pet.down && !pet.chased && pet.pos.distanceTo(player.pos) < 3.6) { hud.toast(`${pet.name} is too badly hurt to carry you.`); sound.ui(false); }
    else if (pet.home && region !== 'home') { hud.toast(`${pet.name} is resting at home.`); sound.ui(false); }
    else { sound.whistle(); for (const b of baits.list) b.ignored.add(pet); if (pet.down) hud.toast(`${pet.name} cannot get up. Go to it and dress the wound.`); else { pet.command('follow'); if (pet.pos.distanceTo(player.pos) > 32) pet.near(player, cam.yaw, 13); } }
  };
  /** The order wheel: one button opens it, the next press gives the order. Number keys work at any time. */
  let orderT = 0; const LIST = ['follow', 'stay', 'wander', 'lure'], DIRS = ['up', 'down', 'right', 'left'];
  const ordering = (dt) => {
    const P = input.pressed; let n = LIST.findIndex((_, i) => input.hit('order' + (i + 1)));
    if (orderT > 0) { orderT -= dt; const d = DIRS.findIndex((k) => input.hit(k)); if (d >= 0) n = d; if (input.device !== 'kb') for (const k of ['ride', 'pet', 'craft', 'order']) P.delete(k); else if (input.hit('order')) { orderT = 0; P.delete('order'); } }
    if (input.hit('order')) { if (player.mount) hud.toast(`Hop off to give ${pet.name} orders.`); else if (pet.home) hud.toast(region === 'home' ? `Call ${pet.name} first to take it along.` : `${pet.name} is resting at home.`); else if (pet.down) hud.toast(`${pet.name} is too hurt to take orders.`); else { orderT = 4; sound.ui(true); hud.orders(pet.name, pet.order); } return; }
    if (n >= 0 && pet.home) { orderT = 0; hud.toast(region === 'home' ? `Call ${pet.name} first to take it along.` : `${pet.name} is resting at home.`); } else if (n >= 0 && !player.mount && player.state !== 'faint') {
      orderT = 0; const k = LIST[n]; if (pet.down) hud.toast(`${pet.name} is too hurt to take orders.`); else if (pet.pos.distanceTo(player.pos) > 130) hud.toast(`${pet.name} is too far away to hear. Call it back first.`); else if (k === 'lure' && pet.haul) { hud.toast(`${pet.name} cannot run about with the ${pet.haul.def.name} on its back.`); sound.ui(false); } else if (k === 'lure' && pet.food < 10) { hud.toast(`${pet.name} is too hungry to run around.`); sound.ui(false); }
      else { sound.whistle(); pet.command(k, cam.yaw + Math.PI); hud.toast(k === 'follow' ? `${pet.name} follows you.` : k === 'lure' ? `${pet.name} runs ahead to make noise.` : `${pet.name} ${ORDERS[k][0]}.`); persist(); }
    }
    if (orderT <= 0) hud.orders(pet.name, null); hud.doing(pet.home ? `${pet.name} is at home` : pet.order === 'follow' ? '' : pet.waits ? `${pet.name} waits on the bank` : `${pet.name} ${ORDERS[pet.order][0]}`);
  };
  const petHere = () => pet.pos.distanceTo(player.pos) < 40, full = () => { hud.toast('Your hands are full. Set it down first.'); sound.ui(false); };
  let fainted = 0, sleeping = 0, wake = 6.3, lostIt = '';
  /** Jump ahead to an hour. Everything that takes time has gone on meanwhile; returns what ripened in the garden. */
  /** An egg in the hatchery has opened: a new companion, tiny, and it stays at home until it is taken along. */
  const hatch = ({ kind, s }) => {
    const sp = SPECIES[YOUNG[kind]], taken = new Set(pets.map((p) => p.name)), name = sp.names.find((n) => !taken.has(n)) || `${sp.pet} ${pets.filter((p) => p.sp === sp).length + 1}`, q = house.rect(HATCHERY, HATCHERY.nests[s.i][0], HATCHERY.d / 2 + 1);
    const p = petOf(world, { species: YOUNG[kind], name, growth: NEWBORN, food: 60, home: true }); p.place(q.x, q.z, HATCHERY.rot); p.rests = 9; pets.push(p); scene.add(p.model);
    nests.smash({ kind, def: BIG[kind], mesh: s.egg }, true); const k = 1 - smooth(8, 50, brood.mid.distanceTo(player.pos)); if (k > 0.1) { sound.crack(); const was = [sound.plume, sound.clicks]; sound.plume = sp.can.fly ? p.model.scale.x : 0; sound.clicks = sp.clicks; if (sp.can.fly) sound.gok(k, 3); else sound.yelp(k); [sound.plume, sound.clicks] = was; } sound.grow(); return p;
  };
  const born = (l) => (l.length > 1 ? `${l.length} eggs have hatched at home: ${l.map((p) => `${p.name} the ${p.sp.name}`).join(', ')}.` : `An egg has hatched! ${l[0].name}, a tiny ${l[0].sp.name}, waits at the hatchery at home.`);
  let chicks = []; // hatched while the hunter slept
  const lapse = (h, hay) => { blaze.put(null); // hay: the pets stood at a trough meanwhile
    const s = clock.skip(h), ripe = new Set(); if (boons.update(s)) suit(); boons.over.length = 0; for (let t = s; t > 0; t -= 5) { const d = Math.min(5, t), r = garden.update(d); if (r) ripe.add(r); market.update(d); for (const p of pets) { const at = p.home; p.home ||= hay; p.live(d); p.home = at; } } for (const p of pets) p.events = p.events.filter((e) => e !== 'hurt' && e !== 'down');
    for (const g of guards) g.mend(s); chicks.push(...brood.pass(s).map(hatch)); gather.lapse(s); nests.lapse(s); folk.settle(); clock.events.length = 0; weather.lapse(clock); suit(); world.shade.all(); return [...ripe];
  };
  /** Past mid-afternoon a rest lasts until morning. */
  const late = () => clock.h >= 16.5 || clock.h < 5.5, closed = () => clock.h >= 23 || clock.h < 5.9;
  const lampKey = () => { const t = player.torch; if (!t.on && player.swimming) { hud.toast('It would not burn in the water.'); sound.ui(false); return; } t.on = !t.on; lampKnown = true; sound.lamp(t.on); persist(); };
  let hour = Math.floor(clock.h);
  /** What the hour brings: opening times, the temple gong, and a word when night falls. */
  const daily = () => {
    gather.setNight(clock.dark > 0.5); const nm = clock.h >= 18.5 && clock.h < 23; if (nm !== market.night) { market.night = nm; if (region === 'town' && mode === 'play') hud.toast(nm ? 'The night market opens. Every stall pays its better price for anything.' : 'The stalls close until sunrise.', 3600); }
    for (const e of clock.events.splice(0)) { if (e === 'night' && !player.torch.on && mode === 'play') hud.toast(lampKnown ? 'Night falls.' : `It is getting dark. ${input.glyph('lamp')} lights your lantern, but it can be seen from far away.`, 5600); if (e === 'day') player.torch.on = false; }
    const h = Math.floor(clock.h); if (h === hour) return; hour = h; const d = Math.hypot(player.pos.x - TOWN.x - 2, player.pos.z - TOWN.z + 28); if (h === 6 || h === 18) for (let i = 0; i < 3; i++) setTimeout(() => sound.gong(1 - smooth(30, 620, d)), i * 2600); if (h === 6) setTimeout(() => sound.rooster(1 - smooth(40, 300, d)), 5200);
  };
  const collapse = (dt) => { // fade out, wake up rested at camp
    if (player.state !== 'faint' && !fainted) return; fainted += dt; if (fainted > 1.7) hud.fade(true);
    if (fainted > 3 && player.state === 'faint') { player.health = 55; player.food = Math.max(player.food, 30); trip.faint(); lapse((clock.h + 5) % 24); player.torch.on = false; lostIt = burden(); travel('home'); region = null; persist(); }
    if (fainted > 3.5) { fainted = 0; hud.fade(false); hud.toast(`${pet.down ? `Somebody from the village found you and ${pet.name} and brought you home.` : pet.home || pet.lame ? 'Somebody from the village found you and carried you home.' : pet.sp.rides === false ? `${pet.name} called until somebody from the village came and carried you home.` : `${pet.name} carried you home.`} Hours have passed.${lostIt ? ` The ${lostIt} was left behind.` : ''}`, 4200); }
  };
  /** A rest at home or in the guest house heals the hunter and the pet, and lasts until evening or morning. */
  let grown = [];
  const rest = (dt) => {
    if (!sleeping) return; const was = sleeping; sleeping += dt;
    if (was < 1.3 && sleeping >= 1.3) { grown = lapse(wake, true); player.torch.on = false; player.health = 100; player.stamina = player.maxStamina; pet.mend(); if (!petHere() && !pet.home) { pet.command('follow'); pet.near(player, player.yaw, 4); } persist(); }
    if (sleeping > 2) { sleeping = 0; hud.fade(false); hud.toast(`${pet.home && !petHere() ? 'You wake up rested.' : `You and ${pet.name} wake up rested.`}${grown.length ? ` ${grown.join(' and ')} ripened in your garden.` : clock.h > 12 ? ' The lanterns are being lit.' : ' The sun is coming up.'}${chicks.length ? ` ${born(chicks)}` : ''}`, chicks.length ? 7000 : 4200); chicks = []; }
  };
  const SPOTS = { board: { name: 'Notice board', kind: 'Requests', go: () => { open('board'); const i = asked.mine.findIndex(ready); if (i > 0) { sel = i; draw(); } } }, sky: { name: 'Old weather reader', kind: 'Ask about the sky', go: () => foretell() }, gear: { name: 'Wardrobe', kind: 'Clothes and baskets', go: () => open('gear') }, store: { name: 'Warehouse', kind: 'Put finds away', go: () => open('store') }, pens: { name: 'Shelter', kind: 'Your pets', go: () => open('pens') }, meal: { get name() { return `Eat: ${mealOf(clock.day).name}`; }, get kind() { return `${PRICE} baht, and you are well again`; }, go: () => dine() }, cook: { name: 'Cook', kind: 'Over the fire', go: () => open('craft', true) }, water: { name: 'Water jar', kind: 'Water the garden', go: () => pour() }, rest: { name: 'Rest', kind: 'Guest house', own: 'Your bed', go: () => { wake = late() ? 6.3 : 18; sleeping = 0.01; hud.fade(true); sound.ui(true); } }, ...Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, { name: s.name, kind: 'Buy and sell', go: () => shop(k) }])) };
  // --- a meal at the cookhouse: everything is well again afterwards, the pet's bowl included
  const dine = () => {
    if (money < PRICE) { hud.toast(`A meal costs ${PRICE} baht. Sell something at the market first.`); sound.ui(false); return; } const c = town.cook, m = mealOf(clock.day), full = bowl(m.broth, m.bits), left = bowl(m.broth, m.bits.slice(0, 1)), was = { health: player.health, food: player.food }, two = petHere() && !pet.home, steam = fires.add(new THREE.Vector3(c.table.x, c.table.y, c.table.z), { steam: 0.45 }, 0.5);
    money -= PRICE; sound.coins(3); input.rumble(0.1, 0.35, 60); hud.toast(`${m.name}, ${m.text}.${two ? ` ${pet.name} gets a bowl too.` : ''}`, 3600); folk.serve(); persist();
    eating.start({ act: 'bowl', n: 5, cyc: 1.05, geo: (i) => (i < 3 ? full : left), seat: { ...c.seat, h: SEAT.top - 0.3 }, table: c.table, steam,
      bite: (i, gulp) => { const k = (i + 1) / 5; player.health = Math.max(player.health, lerp(was.health, 100, k)); player.food = Math.max(player.food, lerp(was.food, 100, k)); if (gulp) return; sound.slurp(i === 4); input.rumble(0.05, 0.15, 50); if (two && i === 1) { pet.food = 100; pet.sniffT = 2.5; sound.eat(); } },
      done: () => { fires.drop(steam); full.dispose(); left.dispose(); player.health = 100; player.food = 100; player.air = 100; player.tired = false; player.vigor = player.maxStamina; if (two) { pet.food = 100; pet.mend(); } boons.add(m.boon, 480); suit(); sound.grow(); const b = BOONS[m.boon]; hud.toast(`${two ? `You and ${pet.name} are` : 'You are'} full, rested and well again. ${b.name}: ${b.text[0].toLowerCase() + b.text.slice(1)} for a while.`, 5200); persist(); } });
  };
  /** The meal goes on: the camera comes round to the front, and a press of the button eats faster. */
  const mealtime = (dt) => {
    const o = eating.now, open = !closed(); if (pots[0].on !== open) { for (const q of pots) q.on = open; fires.t = 0; } if (o?.seat) { if (o.t > 0.4 && (input.hit('gather') || input.hit('confirm') || input.hit('dodge'))) eating.hurry(); if (Math.hypot(input.look.x, input.look.y) > 0.004) o.own = true; if (!o.own) cam.yaw += Math.sin(player.gYaw + 0.62 - cam.yaw) * damp(1.6, dt); }
    if (boons.update(dt)) { suit(); hud.toast(`${boons.over.splice(0).join(' and ')} wears off.`); } hud.boons(boons.list);
    eating.update(dt); if (o?.steam && eating.main.visible) { eating.main.getWorldPosition(o.steam.p); o.steam.p.y += 0.05; fires.t = 0; } fires.update(dt, camera.position);
  };
  /** What a stall pays for a big find; the potter collects curiosities. */
  const worth = (k, def) => Math.round(def.price * (k === 'stall1' || market.night ? 1.25 : 1));
  const campfire = world.landmarks.fire, outdoors = { O: { y: campfire.y }, spots: { cook: { x: campfire.x, z: campfire.z, y0: campfire.y, y1: campfire.y + 1.9 } } };
  const spotHere = () => { const p = player.pos; for (const o of [town, house, outdoors, blaze]) for (const k in o.spots) { const s = o.spots[k]; if (SPOTS[k] && Math.hypot(s.x - p.x, s.z - p.z) < s.y1 - o.O.y && Math.abs(p.y - s.y0) < 1.2) return [k, s, k === 'rest' ? { ...SPOTS.rest, name: late() ? 'Sleep until morning' : 'Rest until evening', kind: SPOTS.rest[o === house ? 'own' : 'kind'] } : (STALLS[k] || k === 'meal') && closed() ? { name: k === 'meal' ? 'Cookhouse' : SPOTS[k].name, kind: 'Closed until sunrise', shut: true } : SPOTS[k]]; } return null; };
  /** Every planted bed gets its share from the jar. */
  const pour = () => { const s = house.spots.water; if (!garden.plots.some((q) => q.id && q.g < 1)) { hud.toast('Nothing is growing yet. Plant something in a bed first.'); sound.ui(false); return; } toil({ x: s.x, y: s.y0 + 0.5, z: s.z, reach: 0.95 }, { id: 'water', h: 0.5, time: 1.2 }, () => { const n = garden.water(), c = new THREE.Color('#bfe9ff'); for (const q of garden.plots) if (q.id) baits.burst(new THREE.Vector3(q.x, q.y + 0.5, q.z), c, 4, 1.3); sound.splash(); hud.toast(n ? `${n} ${n === 1 ? 'plant' : 'plants'} watered.` : 'The soil is still wet.'); persist(); }); };
  /** A bait in smelling distance beats walking at heel. */
  const lured = (dt) => {
    if (pet.home || pet.order === 'stay' || pet.order === 'lure' || pet.threat || pet.daze > 0) return false; const b = !pet.down && !pet.called && baits.nearest(pet.pos, 38, pet); if (!b || b.p.distanceTo(player.pos) > 60) return false; const r = pet.seek(dt, b); if (!r) return true;
    if (r === 'ate') { pet.feed({ kind: b.item.kind, food: b.item.food * 2.5 }); baits.eat(b); sound.eat(); hud.toast(`${pet.name} ate the bait.`); persist(); } else { b.ignored.add(pet); if (r === 'full') hud.toast(`${pet.name} is too full and leaves the bait.`); } return true;
  };
  // --- the tool at hand: hold to aim, let go to throw the bait or break the ground for a pit
  let blocked = false, loose = null, site = null; const KITS = { bait: 'Berry Bait', doze: 'Lotus Bait', smoke: 'Smoke Ball', clap: 'Coconut Clapper', trap: 'Pit Trap Kit', web: 'Web Trap', fire: 'Campfire', ...Object.fromEntries(ITEMS.filter(usable).map((i) => [i.id, i.name])), ...Object.fromEntries(FLASKS.map((k) => [k, FL[k].name])) }, mouth = () => ({ x: player.pos.x, y: player.pos.y - 0.34 * player.anim.w.sneak, z: player.pos.z }); // a throw starts lower while sneaking
  const tinder = () => TINDER.reduce((a, id) => a + carried(id), 0), sip = (k) => !!(FL[k] || ITEM[k]), stock = (k) => (ITEM[k] ? inv[k] || 0 : k === 'fire' ? Math.floor(tinder() / 2) : FL[k] ? (wardrobe.leg ? belt.count(FL[k].size, FL[k].id) : 0) : tools[k].length);
  const throwing = (dt) => {
    const can = player.state === 'move' && !player.cargo && !player.mount && !player.hop && !player.swimming && player.grounded && !sleeping; const other = (d = 1, ok = () => true) => { for (let i = 1; i < HANDS.length; i++) { const k = HANDS[(HANDS.indexOf(hand) + d * i + HANDS.length * 2) % HANDS.length]; if (ok(k) && stock(k)) return k; } return null; }; if (!stock(hand) && !player.aiming && !player.sipping && !loose) hand = (!ITEM[hand] && other(1, (k) => !ITEM[k])) || other() || hand; // food only comes to hand by itself when there is nothing else
    const turnBy = input.hit('swap') ? 1 : input.hit('swapback') ? -1 : player.aiming || player.sipping ? Math.sign(input.wheel) : 0; if (turnBy && !loose && !player.cargo) { const k = other(turnBy); if (k) { hand = k; if (player.aiming || player.sipping) { player.sipping = sip(k); player.aiming = sip(k) || !can ? false : LAID.has(k) ? k : true; } sound.tack(); persist(); } else if (!input.wheel) { hud.toast('You have nothing else to use. Make more at the crafting bench.'); sound.ui(false); } } const next = sip(hand) || hand === 'fire' ? stock(hand) && hand : tools[hand].at(-1), dig = LAID.has(hand), web = hand === 'web', fire = hand === 'fire', bare = fire || hand === 'trap'; if (player.aiming && !bare) held.geometry = madeGeometry(hand, next);
    if (!input.aim && !player.aiming) blocked = false; if (player.sipping) { if (input.hit('dodge')) { player.sipping = false; blocked = true; player.jumpAsk = 0; } else if (!input.aim) { player.sipping = false; if (ITEM[hand]) taste(hand); else quaff(hand); } }
    if (player.aiming && input.hit('dodge')) { player.aiming = false; blocked = true; player.jumpAsk = 0; }
    if (input.aim && !player.aiming && !player.sipping && !blocked && !loose) { if (next && sip(hand)) { const no = busy(SERVE[hand]); if (no) { blocked = true; hud.toast(no); sound.ui(false); } else player.sipping = true; } else if (!next) { blocked = true; hud.toast('You have nothing to use. Gather something to eat, or make baits, smoke, bottles or a trap at the crafting bench.'); sound.ui(false); } else if (player.mount) { blocked = true; hud.toast(fire ? 'Hop off to lay a fire.' : web ? 'Hop off to hang the web.' : dig ? 'Hop off to dig.' : 'Hop off to throw.'); } else if (player.cargo) { blocked = true; full(); } else if (can) { player.aiming = dig ? hand : true; if (!bare) held.geometry = madeGeometry(hand, next); } }
    if (player.aiming) {
      if (!can) { player.aiming = false; blocked = true; } else if (!input.aim && dig) { player.aiming = false; if (site?.why) { hud.toast(`${site.why}.`); sound.ui(false); } else if (site) (fire ? kindle : web ? hang : breakGround)(site); } else if (!input.aim) { player.aiming = false; player.anim.throwK = 0; loose = { t: 0.13, yaw: cam.yaw, pitch: cam.pitch, kind: hand }; } else player.aimUp = clamp(0.5 - cam.pitch * 1.25, -0.5, 1.15);
    }
    site = LAID.has(player.aiming) ? (fire ? (blaze.lit && blaze.near(player.pos, 2.4) ? { ...blaze.o, more: true, why: '' } : blaze) : web ? webs : pits) : null; if (site && !site.more) site = site.plan(player.pos, player.yaw, { nests, gather, beast, pits }); if (fire && site && !site.why && !site.more) site.why = wontLight(); pits.preview(web || fire ? null : site); webs.preview(web ? site : null); blaze.preview(fire ? site : null); baits.preview(player.aiming === true ? baits.launch(mouth(), cam.yaw, cam.pitch) : null); held.visible = player.aiming === true || player.aiming === 'web' || !!loose;
    if (loose && (loose.t -= dt) <= 0) { baits.throw(baits.launch(mouth(), loose.yaw, loose.pitch), tools[loose.kind].pop(), loose.kind); sound.toss(); input.rumble(0.2, 0.5, 80); loose = null; held.visible = false; persist(); }
    const load = player.cargo?.held && player.state !== 'drop' && player.state !== 'stow' ? player.cargo : null; const pic = (k) => (ITEM[k] ? hud.icons[k] : k === 'fire' ? craft.icon('fire', ankle.fire) : FL[k] ? craft.icon(FL[k].size, FL[k].id) : craft.icon(k, tools[k].at(-1))), now = stock(hand), bar = HANDS.filter(stock).map((k) => ({ k, n: stock(k), icon: pic(k) })); hud.tool(load ? hud.bigIcons[load.kind] : now && pic(hand), now, !!player.aiming || !!player.sipping, load?.def.name, load && flank()?.[0].unfit === '' ? 'Strap it on' : 'Set down', { name: KITS[hand], go: player.sipping ? `Let go to ${ITEM[hand] && hand !== 'maphrao' && hand !== 'cooler' ? 'eat' : 'drink'}: ${KITS[hand]}` : dig ? site?.why || (fire ? (site?.more ? 'Let go to add wood' : 'Let go to lay a fire here') : web ? 'Let go to hang it here' : 'Let go to dig here') : 'Let go to throw', bar, hand });
  };
  // --- pits: seven rounds of work, which can be left and taken up again
  const WORK = { dig: { act: 'dig', time: 1.5 }, frame: { act: 'lay', time: 1.35 }, cover: { act: 'strew', time: 1.35 } };
  const breakGround = (s) => { const herb = tools.trap.pop(), o = pits.dig(s, herb, player.pos); if (pits.gone) hud.toast('You can keep three pits at a time. The oldest one has caved in.', 3600); labour(o); persist(); };
  /** One round after another until the pit is finished, or the hunter walks off. */
  const labour = (o) => {
    const k = pits.step(o); toil(pits.edge(o, player.pos, o.going ? 0.3 : 0), { id: k, h: 0.45, mark: 0.17, act: WORK[k].act, time: WORK[k].time * ankle.does[k === 'dig' ? 'dig' : 'frame'] }, () => { pits.forward(o); if (o.state === 'open') { o.going = true; labour(o); } persist(); }); work.pit = o; o.going = false;
  };
  /** Takes a finished one apart again. */
  const undo = (o) => { toil(pits.edge(o, player.pos), { id: 'frame', h: 0.45, mark: 0.17, act: 'unlay', time: 2 }, () => { if (o.state !== 'set') return; pits.cave(o); tools.trap.push(o.herb); hand = 'trap'; sound.bamboo(); hud.toast('You took the trap kit up again and filled the pit in.'); persist(); }); };
  // --- a campfire: dry herbs and sticks are laid, then it has to be lit with what is in the ankle pouch
  const wontLight = () => (ankle.does.sun && (clock.h < 7 || clock.h > 17.2 || weather.cloud > 0.5) ? 'The burning glass needs the sun' : weather.rain > 0.2 && !ankle.does.rain ? 'The tinder is too wet' : ''), hearth = (o) => { const p = player.pos, d = Math.hypot(p.x - o.x, p.z - o.z) || 1, r = 0.86; return { x: o.x, y: o.y, z: o.z, stand: [o.x + ((p.x - o.x) / d) * r, o.z + ((p.z - o.z) / d) * r, Math.atan2(o.x - p.x, o.z - p.z)] }; };
  const kindle = (s) => { const old = blaze.lit && !s.more; toil(hearth(s), { id: 'fire', h: 0.35, act: 'strew', time: 1.3 }, () => { if (stock('fire') < 1) return; for (let i = 0; i < 2; i++) spend(TINDER.find((id) => carried(id) > 0)); if (s.more) { if (blaze.lit) { blaze.feed(BURNS * ankle.does.wood); sound.catch(); hud.toast('The fire burns up again.'); } } else { blaze.lay(s); sound.bamboo(); if (old) hud.toast('You can keep one fire at a time. The old one is out.', 3200); light(); } persist(); }); };
  /** One stroke after another until the tinder glows. */
  const light = () => {
    const o = blaze.o, D = ankle.does, no = wontLight(); if (!o || o.t > 0) return; if (no) { hud.toast(`${no}.`); sound.ui(false); return; }
    toil(hearth(o), { id: 'fire', h: 0.35, act: D.sun ? 'focus' : 'strike', time: D.stroke, ...(D.sun ? null : { mark: 0.17 }) }, () => {
      if (blaze.o !== o || o.t > 0) return; if (++o.strokes < D.strokes) { light(); return; } blaze.light(BURNS * D.wood); sound.catch(); input.rumble(0.3, 0.5, 180); hud.toast(warmed ? 'The fire is burning.' : `The fire is burning, for about ${Math.round((BURNS * D.wood) / 60)} minutes. You can cook on it, and wounds close faster beside it. Its smoke can be seen from far away.`, warmed ? 2000 : 6400); warmed = true; persist();
    });
  };
  let warmed = !!save.warmed, haze = 0; const firelight = (dt) => {
    const o = blaze.o, p = player.pos; if (blaze.update(dt, player.torch, clock.dark, 1 + 1.6 * weather.rain + (weather.rain > 0.9 ? 3 : 0) + 0.5 * Math.max(0, weather.wind))) { if (Math.hypot(o.x - p.x, o.z - p.z) < 60) hud.toast(weather.rain > 0.3 ? 'The rain has put out your campfire.' : 'Your campfire has burned down.'); persist(); } if (!blaze.lit || !dt) return; if (blaze.near(p, WARM) && player.state === 'move' && player.speed < 0.4 && player.health < 100) player.health = Math.min(100, player.health + dt * 1.8);
    if ((haze += dt * (1 - 0.7 * weather.rain)) > 14) { haze = 0; if (!beast.asleep) beast.hear(o, 42, 'thing'); } // whoever is awake comes to look where the smoke is from
  };
  // --- webs: four short rounds, all from where the hunter stands
  const hang = (s) => { const of = tools.web.pop(), o = webs.hang(s); if (webs.gone) hud.toast('You can keep three webs at a time. The oldest one has come down.', 3600); void of; weave(o); persist(); };
  const weave = (o) => { toil(webs.edge(o, player.pos), { id: 'web', h: 1.1, mark: 0.17, act: 'spin', time: 1.3 }, () => { webs.forward(o); if (o.state === 'open') weave(o); persist(); }); work.pit = o; digging.to = new THREE.Vector3(...(o.work % 2 ? o.B : o.A)[o.work > 1 ? 1 : 0]); };
  const unhang = (o) => { toil(webs.edge(o, player.pos), { id: 'web', h: 1.1, mark: 0.17, act: 'spin', time: 1.6 }, () => { if (o.state !== 'set') return; webs.remove(o); tools.web.push('yai'); hand = 'web'; sound.silk(); hud.toast('You wound the web up again.'); persist(); }); digging.to = new THREE.Vector3(...o.A[1]); };
  let snared = !!save.webbed;
  const spinning = (dt) => { webs.update(dt, player.pos, [player.pos, pet.pos]); for (const [e] of webs.events.splice(0)) if (e === 'set') { sound.tie(2); input.rumble(0.2, 0.6, 140); hud.toast(snared ? 'The web is up.' : `The web is up. You and ${pet.name} slip through it. Get something large to run after you, straight through it.`, snared ? 2400 : 6400); } };
  // --- prising something off a giant that holds still
  const lore = (o) => facts(beast, clock, weather, ankle.knife, o.plate.bone), stake = (o) => offer(beast.sp.id, lore(o), WREST.reduce((a, b) => a + b) * ankle.does.pry); let wrested = !!save.wrested;
  /** A small one comes off: into the basket, or onto the pet. */
  const spoil = (q, o) => {
    const row = small(q.sp.id, lore(o)), it = ITEM[row.item]; q.part(o.plate); sound.peel(); input.rumble(0.5, 0.7, 160); baits.burst(o.at, new THREE.Color(it.color), 12, 2); const first = !(it.id in inv); let n = 0; inv[it.id] ||= 0;
    while (n < (row.n || 1) && canCarry()) { if (room() > 0) { inv[it.id]++; player.basket.add(it.id); } else pet.put(it.id); n++; } if (!n) { hud.toast(`There is no room for the ${it.name}.`); return; } trip.find(n); hud.got(it, n, inv[it.id] + (pet.inv[it.id] || 0), first);
  };
  const prise = (o, big = null, round = 0) => {
    const q = beast, it = ITEM[q.sp.spoil], p = player.pos, still = () => q.active && !o.plate.gone && (q.state === 'sleep' || q.stuck > 0.2) && Math.hypot(q.model.plates.where(o.plate, v).x - p.x, v.z - p.z) < (big ? 3 : 2.6);
    toil({ x: o.at.x, y: o.at.y, z: o.at.z, stand: [p.x, p.z, Math.atan2(o.at.x - p.x, o.at.z - p.z)] }, { ...it, ...(big && { id: 'big' + big.row.big }), h: 0, mark: 0.16, act: round ? 'heave' : 'prise', time: (big ? WREST[round] : it.time) * ankle.does.pry }, () => {
      if (!still()) return; if (big && round < WREST.length - 1) { prise(o, big, round + 1); return; }
      if (big && Math.random() < big.chance) { // it starts at arm's length: that is where its near edge was
        const at = q.model.plates.where(o.plate, new THREE.Vector3()), def = BIG[big.row.big], far = Math.hypot(at.x - p.x, at.z - p.z); if (far > 1) { at.x = p.x + (at.x - p.x) / far; at.z = p.z + (at.z - p.z) / far; } at.y = clamp(at.y, p.y + 0.35, p.y + 1.5); q.part(o.plate); sound.peel(); sound.crack(); sound.heave(); input.rumble(0.9, 0.8, 320); cam.shake = Math.max(cam.shake, 0.35); baits.burst(at, new THREE.Color(def.color), 26, 3); const f = nests.add(big.row.big, at.x, at.z, player.yaw); f.mesh.position.copy(at); trip.find(1); player.startWrest(f, at);
        hud.toast(wrested ? `The ${def.name} came off!` : `The ${def.name} came off! It fills both your arms: carry it to safety or strap it onto ${pet.name}, before the ${q.sp.name.toLowerCase()} is free.`, wrested ? 2400 : 6400); wrested = true;
      } else { spoil(q, o); if (big) hud.toast('It splintered. Only a small piece came off.', 3000); } persist();
    }); work.still = still; if (big) work.each = (k) => { q.tugged = 0.2; q.model.plates.loosen(o.plate, round ? (round - 0.6 + k * 0.8 + 0.25 * Math.sin(k * 12.57)) / WREST.length : 0.12 * k); }; work.slip = () => { q.hear(p, 13 * player.kit.noise * ankle.does.hush, 'thing'); sound.crack(); };
  };
  /** Spade, bamboo and leaves in motion, and the noise they make. */
  const spadework = () => {
    const e = digging.update(player.aiming === 'trap'), o = work?.pit; if (!e || player.state !== 'gather') { if (o && player.state === 'gather') o.hand = digging.hand(); return; } const p = player.pos, f = Math.PI / 2 - player.yaw; if (e === 'slice') { sound.slice(); return; } if (e === 'spark') { const q = blaze.o, D = ankle.does; if (!q) return; if (D.sun) return; sound.flint(); input.rumble(0.35, 0.2, 60); baits.burst(new THREE.Vector3(q.x, q.y + 0.24, q.z), new THREE.Color(ankle.fire === 'drake' ? '#8dffb0' : '#ffd27a'), ankle.fire === 'drake' ? 16 : 8, 1.6); beast.hear(p, 6 * player.kit.noise); return; } if (e === 'silk') { sound.silk(); beast.hear(p, 4 * player.kit.noise); return; } if (e === 'heave') { sound.heave(); sound.pry(); input.rumble(0.35, 0.55, 220); beast.hear(p, 7 * player.kit.noise * ankle.does.hush, 'thing'); return; } if (e === 'pry') { sound.pry(); input.rumble(0.1, 0.35, 70); return; } if (o) o.hand = digging.hand(); beast.hear(p, (e === 'strew' ? 5 : 11 * (e === 'set' ? 1 : ankle.does.loud)) * player.kit.noise);
    if (e === 'cut') { sound.dig(); input.rumble(0.35, 0.25, 90); pits.scatter(digging.tip(), 5, { out: 1.2, up: 1.8, r: 0.1, size: 0.035 }); } else if (e === 'fling') { sound.fling(); pits.scatter(digging.tip(), 16, { out: 5.6, up: 4.6, r: 0.12, size: 0.06, dir: f, spread: 0.34 }); } else if (e === 'set') { sound.bamboo(); input.rumble(0.15, 0.3, 60); } else sound.rustle();
  };
  let taught = !!save.pitted;
  const pitfalls = (dt) => {
    pits.update(dt, player.pos); for (const [e] of pits.events.splice(0)) if (e === 'set') { sound.tie(2); input.rumble(0.3, 0.7, 160); hud.toast(taught ? 'The pit trap is set.' : `The pit trap is set. You and ${pet.name} can walk across it. Something as heavy as a drake falls in, and a bait on top brings it there.`, taught ? 2400 : 7000); taught = true; persist(); }
  };
  const baitNoise = () => { for (const [e, b] of baits.events) { const k = b.p.distanceTo(player.pos), far = 1 - smooth(6, 105, k); if (e === 'clack') { beast.hear(b.p, 72, 'clap', b); sound.clack(far); continue; } if (e !== 'water' && e !== 'wet') beast.hear(b.p, 17, 'thing'); if (e === 'smoke') { smoke.burst(b.p, dust(b.of)); sound.poof(far); cam.shake = Math.max(cam.shake, 0.25 * (1 - smooth(3, 14, k))); input.rumble(0.5, 0.3, 120); continue; } if (e === 'wet') { sound.splash(); hud.toast('The smoke ball got wet.'); continue; } if (b.kind === 'clap') { if (e === 'water') hud.toast('The clapper got wet. It will not make a sound.'); else if (e === 'ground') hud.toast(`It clatters in ${WAIT} seconds. Be somewhere else by then.`, 3200); }
    if (k > 45) continue; if (e === 'water') sound.splash(); else if (e === 'ground') { if (b.kind === 'clap') sound.clack(0.35); else sound.squish(); } else sound.plop(0); } baits.events.length = 0; };
  /** Wings: taking off, each beat, and coming down. True if that is all there is to e. */
  const winging = (e) => { if (e !== 'wings' && e !== 'flap' && e !== 'perch') return false; const k = 1 - smooth(3, 42, pet.pos.distanceTo(player.pos)); if (k > 0) sound.wing(e === 'flap' ? 0.5 * k : k, pet.model.scale.x, e === 'wings'); if (e === 'wings') { if (k > 0.3 && Math.random() < 0.4) sound.gok(0.35 * k); beast.hear(pet.pos, pet.by([5, 13]) * (1 - 0.5 * pet.hush), 'pet'); } return true; };
  /** Every step of a pet on its own feet can be heard, by how loud this one treads. */
  let giveaway = 0, paws = 0;
  const treads = () => { const r = pet.tread(), was = beast.aware; beast.hear(pet.pos, r, 'pet'); if (beast.aware > was && beast.aware > 0.25 && beast.known && (beast.mood === 'calm' || beast.mood === 'asleep') && auto > giveaway) { giveaway = auto + 90; hud.toast(`The ${beast.sp.name.toLowerCase()} ${beast.sp.blind ? 'feels' : 'can hear'} ${pet.name}. Sneak, and ${pet.name} treads softly too, or tell it to stay.`, 5200); } };
  const companion = (dt) => {
    attend(); if (input.hit('ride')) rideKey(); if (!player.mount) { if (!lured(dt)) pet.act(dt, player, cam.yaw); if (player.state === 'move') pet.block(player.pos); }
    for (const p of pets) { p.rig.dark = clock.dark; p.model.visible = p === pet || p.pos.distanceTo(player.pos) < 130; } // nobody sees the others from afar
    for (const p of pets) if (p !== pet) { if (region === 'home' || region === 'town') { p.act(dt, player, cam.yaw); if (player.state === 'move' && !player.mount) p.block(player.pos); } else p.live(dt); p.events.length = 0; }
    sound.plume = pet.sp.can.fly ? pet.model.scale.x : 0; sound.clicks = pet.sp.clicks; for (const e of pet.events) { if (pet.sp.can.fly && winging(e)) continue; if (e === 'step' && !player.mount) treads(); if (e === 'step') sound.paw((pet.sp.can.fly ? 0.25 : 1) * smooth(3, 10, pet.speed) * (player.mount ? 1 : Math.max(0, 1 - pet.pos.distanceTo(player.pos) / 18)), surface(pet), player.mount ? 1 : 0.5 * Math.max(0, 1 - pet.pos.distanceTo(player.pos) / 14) ** 2); else if (e === 'splash') sound.splash(); else if (e === 'dive' || e === 'surface') { if (player.mount) continue; const k = 1 - smooth(4, 40, pet.pos.distanceTo(player.pos)); if (k > 0) { if (e === 'dive') { depths.puff(pet.model.position.clone().add({ x: 0, y: 0.6, z: 0 }), 22, world.data.waterLevel(pet.pos.x, pet.pos.z), 2.2); if (k > 0.3) sound.bubbles(); } else if (k > 0.3) sound.snort(); } } else if (e === 'waits') { sound.snort(); hud.toast(`${pet.name} ${pet.sp.can.fly ? pet.grounds : 'cannot swim'} and waits on the bank for you.`, 3600); } else if (e === 'bank') { if (player.mount) { sound.snort(); hud.toast(`${pet.name} cannot swim. Find a way round, or hop off.`); } } else if (e === 'land') { sound.land(player.mount ? surface(pet) : null); if (player.mount) { cam.shake = 0.5; input.rumble(0.7, 0.3, 140); } } else if (e === 'hurt') sound.yelp(1 - smooth(6, 90, pet.pos.distanceTo(player.pos))); else if (e === 'frozen') sound.yelp(1 - smooth(10, 110, pet.pos.distanceTo(player.pos))); else if (e === 'wound') { if (pet.health) hud.toast(salve() ? `${pet.name} is injured and limps. Stand beside it to dress the wound.` : `${pet.name} is injured and limps. Two herbs and a climbing vine make a dressing, and a rest at home heals it too.`, 5200); persist(); } else if (e === 'healed') { sound.snort(); hud.toast(`${pet.name} has recovered from its injury.`); persist(); } else if (e === 'leap') sound.tack(); else if (e === 'jolt') { const o = pet.haul; if (o?.def.fragile) { nests.smash(o); sound.crack(); beast.hear(pet.pos, 38); hud.toast(`The ${o.def.name} on ${pet.name}'s back broke.`, 3600); persist(); } } else if (e === 'call') { beast.hear(pet.pos, pet.noise, 'call'); sound.call(1 - smooth(5, 95, pet.pos.distanceTo(player.pos))); baits.ripple(pet.pos); } else if (e === 'spent') hud.toast(`${pet.name} is out of breath and comes back.`); else if (e === 'down') { if (player.mount) player.dismount(); hud.toast(`${pet.name} is badly hurt and cannot get up. Dress its wound, or give it time.`, 5200); persist(); } else if (e === 'up') { sound.snort(); hud.toast(`${pet.name} is back on its feet.`); } else if (e === 'stage') { sound.grow(); hud.toast(`${pet.name} has grown: ${pet.stage.toLowerCase()}.`); } else if (e === 'ridable') { sound.grow(); hud.toast(pet.sp.rides === false ? `${pet.name} is big enough to carry a few small things for you.` : `${pet.name} is big enough to ride.`); } else if (e === 'edge' && player.mount && auto > edgeT) { edgeT = auto + 5; hud.toast('The map ends here. Turn back.'); } }
    if (player.mount && pet.speed > 1 && auto > stepT) { stepT = auto + 0.3; if (pet.grounded) beast.hear(pet.pos, 2 + pet.tread()); else if (pet.swimming && pet.sink < 0.5) beast.hear(pet.pos, 8); } pet.events.length = 0; hud.steed(pet); hud.alarm(pet.frozen && beast.t < 1.7 ? project(pet.pos.x, pet.pos.y + 2.1, pet.pos.z) : null);
    const h = pet.food <= 0 ? 2 : pet.food < 20 ? 1 : 0; if (h > petWarned) hud.toast(h > 1 ? `${pet.name} is starving and can barely run.` : `${pet.name} is hungry. Feed it from the companion screen.`); petWarned = h;
  };
  /** The pet whose side the hunter stands at, facing it, and which side that is: 1 left, -1 right. */
  const flank = () => { const p = player.pos; if (player.state !== 'move' || player.mount || player.swimming) return null; for (const q of pets) { if (q !== pet && region !== 'home' && region !== 'town') continue; const s = q.steady ? q.flank(p) : 0; if (s && Math.cos(q.yaw - (s * Math.PI) / 2 - player.yaw) > 0.15) return [q, s]; } return null; };
  /** A pet waits while somebody steps up to load or unload it. */
  const attend = () => { const o = player.cargo?.held && !player.cargo.on, p = player.pos; for (const q of pets) if ((o ? !q.unfit : q.haul && player.speed < 2.6) && !q.rider && !q.threat && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < (o ? 3.2 : 2)) q.attend = Math.max(q.attend, 0.4); };
  const over = (q) => project(q.pos.x, q.pos.y + (q.haul ? 2.35 : 1.9) * q.model.scale.x, q.pos.z);
  const setDown = (o) => { const q = nests.spot(player.pos, player.yaw, o.def); if (q) player.startDrop(q); else { hud.toast('There is no room to set it down here.'); sound.ui(false); } };
  /** Both arms full: sell it at a stall, strap it onto a pet, or set it down. */
  const hauling = () => {
    const o = player.cargo; player.interest = null; if (player.state !== 'move' || !player.grounded || player.swimming) { hud.setPrompt(null); return; }
    const at = spotHere(), k = at && STALLS[at[0]] && !at[2].shut ? at[0] : null;
    if (k) {
      const s = at[1], pay = worth(k, o.def); hud.setPrompt({ id: 'sell' + k + o.kind, left: 0 }, { name: `Sell ${o.def.name}`, kind: `${pay} baht, ${STALLS[k].name.toLowerCase()}` }, project(s.x, s.y0 + 1.9, s.z));
      if (input.hit('gather')) { hud.setPrompt(null); player.release(); nests.drop(o); money += pay; sound.coins(9); input.rumble(0.3, 0.6, 160); hud.toast(`Sold the ${o.def.name} for ${pay} baht.`); persist(); }
      return;
    }
    const nest = YOUNG[o.kind] && brood.by(player.pos, true); if (nest) {
      const s = nest.at, full = pets.length + brood.count >= ROOM; hud.setPrompt({ id: 'lay' + nest.i + full, left: full ? 0 : 1 }, full ? { name: 'No room for another pet', kind: `${ROOM} at most, eggs included` } : { name: 'Lay the egg in the nest', kind: 'It hatches after a night, or a few minutes' }, project(s.x, s.y + 0.8, s.z), full ? null : 'gather');
      if (full) { if (input.hit('gather')) setDown(o); return; } if (input.hit('gather')) { hud.setPrompt(null); player.release(); nests.drop(o); brood.lay(nest, o.kind); gather.dirty = true; sound.rustle(); input.rumble(0.15, 0.3, 90); hud.toast('The egg lies warm. Give it a night, and look after it until something moves.', 5200); persist(); } return;
    }
    const want = at && at[0] === 'board' && asked.mine.find((q) => q.kind === 'big' && q.big === o.kind); if (want) { const s = at[1]; hud.setPrompt({ id: 'hand' + o.kind, left: 0 }, { name: `Hand over the ${o.def.name}`, kind: `${asked.pays(want)} baht, ${want.who.split(',')[0]}` }, project(s.x, s.y0 + 1.9, s.z)); if (input.hit('gather')) { hud.setPrompt(null); thanks(want); } return; }
    const f = flank(), no = f && f[0].unfit; if (f && !no) { const [q, s] = f; hud.setPrompt({ id: 'stow' + q.name, left: 1 }, { name: `Strap it onto ${q.name}`, kind: o.def.name }, over(q)); if (input.hit('gather')) { hud.setPrompt(null); player.startStow(q, s); } return; }
    const d = Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z); if (no) hud.setPrompt({ id: 'stow' + no, left: 0 }, { name: no, kind: '' }, over(f[0]), null); else if (d < 2.9 && !pet.unfit && pet.steady && !pet.home) hud.setPrompt({ id: 'side', left: 0 }, { name: `${pet.name} can carry this`, kind: 'Stand at its side' }, over(pet), null); else hud.setPrompt(null);
    if (input.hit('gather')) setDown(o);
  };
  /** Keeps the find in the hunter's arms and answers what happens to it. */
  const carrying = (e) => {
    const o = player.cargo;
    if (e === 'lift' && o) { if (o.home) trip.find(1); nests.lift(o); gather.dirty = true; sound.heave(); input.rumble(0.35, 0.3, 160); if (!hauled && !pet.unfit && petHere()) hud.toast(`${pet.name} can carry this for you. Stand at its side to strap it on.`, 4600); persist(); }
    else if (e === 'wrest' && o) { nests.lift(o); gather.dirty = true; persist(); }
    else if (e === 'set' && o) { nests.put(o, player.dropAt, player.gYaw); gather.dirty = true; sound.thud(); input.rumble(0.45, 0.2, 110); persist(); }
    else if (e === 'stow' && o && player.aloft) { const a = player.aloft; nests.strap(o, a); a.bind(1); sound.thud(); input.rumble(0.35, 0.2, 110); persist(); }
    else if (e === 'wrap') { sound.rustle(); input.rumble(0.05, 0.2, 60); } else if (e === 'tied') { sound.tie(1); input.rumble(0.2, 0.45, 120); if (!hauled) { hauled = true; hud.toast(`${player.aloft.name} carries it now: slower, and you cannot ride meanwhile. Stand at its side to take it down.`, 5600); } persist(); }
    else if (e === 'unstow' && o) { nests.unstrap(o); gather.dirty = true; sound.heave(); input.rumble(0.35, 0.3, 160); persist(); }
    else if (e === 'laden') full();
    else if (e === 'jolt' && o) { if (o.held && o.def.fragile) { player.release(); nests.smash(o); sound.crack(); beast.hear(player.pos, 38); input.rumble(0.8, 0.5, 200); hud.toast(`The ${o.def.name} broke.`); persist(); } else leave('You dropped the {}.'); }
  };
  /** How far the hunter's own noises carry, in metres. */
  const LOUD = { jump: 9, land: 17, splash: 20, hurt: 9, grab: 5, slip: 12, jolt: 0, mount: 7 };
  const loud = (e) => { const r = e === 'step' ? (player.state === 'climb' ? 3 : player.stance === 2 ? 0.8 : player.stance ? 2.2 : 4 + player.speed * 3.2) : LOUD[e]; if (r) beast.hear(player.pos, r * player.kit.noise); };
  /** The great beast: what it does, what it sounds like, and the eye that shows how much it knows. */
  const learnt = new Set(), learn = (id, text) => { if (learnt.has(id) || beast.pos.distanceTo(player.pos) > 75) return; learnt.add(id); hud.toast(text, 4600); }; // told once each time the game is played
  /** Fire and rocks in the air, and the shock in the ground. */
  const volley = (dt) => {
    missiles.update(dt, player, pet, pits, player.torch); for (const [e, p] of missiles.events.splice(0)) {
      const d = player.pos.distanceTo(p), k = 1 - smooth(6, 90, d), near = 1 - smooth(3, 18, d); if (e === 'wet') { if (k > 0.3) sound.splash(); continue; } if (e === 'shock') { sound.land(); input.rumble(0.7, 0.4, 220); cam.shake = Math.max(cam.shake, 0.6); continue; }
      if (e === 'fire') { sound.boom(k); pits.cloud(p, 5, 1.3, 1.3); } else { sound.smash(k); pits.cloud(p, 6, 1.2, 1.3); pits.scatter(p, 22, { out: 4, up: 4, r: 0.4, size: 0.09 }); } cam.shake = Math.max(cam.shake, 0.6 * near); input.rumble(0.6 * near, 0.4 * near, 220);
    }
  };
  const keeper = (dt) => {
    traces.update(dt); if (traces.fresh && !washed) { washed = true; hud.toast('The water washes your scent off. For a while nothing can smell you.', 4200); }
    for (const g of guards) { g.update(dt, player, { baits, pet }); if (g.active && g !== beast) { beast = world.landmarks.beast = g; hud.sense(!!g.sp.blind); } } const nm = beast.sp.name.toLowerCase(), say = sound.voice(beast.sp.id), blind = beast.sp.blind; beast.block(player.mount ? pet.pos : player.pos, player.mount ? pet.radius + 0.3 : 0.28); if (!player.mount && !pet.aloft) beast.block(pet.pos, pet.radius); if (player.mount) player.pos.copy(pet.pos);
    const d = beast.pos.distanceTo(player.pos), k = 1 - smooth(8, 120, d), near = 1 - smooth(4, 34, d);
    for (const e of beast.events) {
      if (e === 'step') { const h = smooth(1, 10, beast.speed); say.stomp(k * k * (0.35 + 0.65 * h)); if (near > 0) { cam.shake = Math.max(cam.shake, near * (0.22 + 0.5 * h)); input.rumble(0.5 * near, 0.1, 70); } }
      else if (e === 'alert' || e === 'rage' || e === 'bay') { say.growl(k); if (e === 'alert' && blind && beast.known && !heeded && beast.heard2) { heeded = true; hud.toast('It has felt your steps. Steal a few metres to the side and stand still until it loses interest.', 5600); } if (e === 'rage' && d < 150) hud.toast(`The ${nm} has noticed that something is missing from its nest!`, 3600); } else if (e === 'roar') { setTimeout(() => say.roar(k), 260); setTimeout(() => { if (near > 0) cam.shake = 0.9 * near; input.rumble(0.9 * near, 0.5 * near, 700); }, 400); if (player.state === 'gather' && !beast.prey) player.cancelGather(); } else if (e === 'prey') hud.toast(`The ${nm} goes for ${pet.name}. Whistle to call it back.`, 4200); else if (e === 'maul') { const q = 1 - smooth(6, 80, pet.pos.distanceTo(player.pos)); sound.stomp(q); cam.shake = Math.max(cam.shake, 0.6 * q); input.rumble(0.7 * q, 0.4 * q, 200); } else if (e === 'charge') say.growl(k * 1.2); else if (e === 'hit') { sound.land(); sound.hurt(1); cam.shake = 1; } else if (e === 'buck') { say.growl(1); hud.toast('It threw you off.'); } else if (e === 'trapped') { const o = beast.pit, dx = player.pos.x - o.x, dz = player.pos.z - o.z, q = Math.hypot(dx, dz) || 1; if (q < 3.1 && Math.abs(player.pos.y - o.y) < 1.6 && !player.mount && !beast.onBack && player.state !== 'faint') { const far = clamp(q / 1.5, 0, 1), ax = lerp(Math.sin(beast.yaw), dx / q, far), az = lerp(Math.cos(beast.yaw), dz / q, far), v = 7.5 / (Math.hypot(ax, az) || 1); player.knock(ax * v, az * v, 5.2); } sound.cavein(Math.max(k, 0.12)); setTimeout(() => say.roar(k), 620); cam.shake = Math.max(cam.shake, 0.7 * near); input.rumble(0.8 * near, 0.6 * near, 320); { const q = blind ? null : asked.done('trap')[0]; hud.toast(`The ${nm} fell into your pit! It will be stuck for about ${Math.round(beast.held)} seconds.${q ? ` ${q.who} will be glad to hear it.` : wrested ? '' : ` Let it tire itself out, then try to pull a ${blind ? BIG.shell.name : BIG.scale.name} off it. Keep away from its ${blind ? 'claws' : 'jaws'}.`}`, wrested ? 4600 : 6400); } persist(); } else if (e === 'thump') { sound.thump(k); if (near > 0) cam.shake = Math.max(cam.shake, near); input.rumble(near, 0.4 * near, 260); } else if (e === 'heave') { say.scrape(k); pits.cloud(beast.pit, 5, 3.3, 1.3); if (near > 0) cam.shake = Math.max(cam.shake, 0.25 * near); for (const s of [1, -1]) { const b = beast.model.bones[s > 0 ? 'pawL' : 'pawR'].getWorldPosition(new THREE.Vector3()); pits.scatter(b, 9, { out: 3.2, up: 3.2, r: 0.4, size: 0.07 }); } } else if (e === 'scramble') { say.growl(k * 1.3); sound.fling(); pits.cloud(beast.pos, 10, 3.4, 1.9); pits.scatter(beast.pos, 30, { out: 4, up: 4.5, r: 2.6, size: 0.08 }); hud.toast(`The ${nm} is climbing out!`, 2600); } else if (e === 'landed') { say.stomp(k * 1.3); cam.shake = Math.max(cam.shake, 0.9 * near); input.rumble(0.9 * near, 0.3 * near, 200); pits.cloud(beast.pos, 10, 2.4, 1.6); }
      else if (e === 'tangled') { sound.snare(Math.max(k, 0.12)); setTimeout(() => say.growl(k * 1.4), 380); cam.shake = Math.max(cam.shake, 0.6 * near); input.rumble(0.7 * near, 0.7 * near, 300); hud.toast(`The ${nm} ran into your web! It will be tangled up for about ${Math.round(beast.held)} seconds.${snared ? '' : ` Time to run, or to prise off a ${ITEM[beast.sp.spoil].name}. Keep away from its ${blind ? 'claws' : 'jaws'}.`}`, snared ? 3600 : 6400); snared = true; persist(); }
      else if (e === 'tug') { sound.tug(k); say.scrape(k * 0.45); if (near > 0) cam.shake = Math.max(cam.shake, 0.18 * near); } else if (e === 'tear') { sound.rip(k); hud.toast(`The ${nm} has torn the web!`, 2400); persist(); } else if (e === 'flinch') { if (beast.asleep) say.sigh(1); else say.growl(k); }
      else if (e === 'scent') { sound.sniff(1 - smooth(5, 70, d)); if (beast.known && auto > smelt) { smelt = auto + 45; hud.toast(nosed ? `The ${nm} has caught your scent.` : `The wind carries your scent to the ${nm}. Go round, so that the wind blows from it to you.`, nosed ? 2600 : 5600); nosed = true; } }
      else if (e === 'ate') { sound.eat(); hud.toast(`The ${nm} ate the bait.`); }
      else if (e === 'stir') { say.sigh(1 - smooth(5, 60, d)); if (blind) { if (!listened && d < 34 && beast.known) { listened = true; hud.toast('It is listening. Stand still until it settles again.', 4200); } } else if (!stirred && d < 34 && beast.known) { stirred = true; hud.toast('It is stirring. Lie flat behind the nest or stay behind its back until it sleeps again.', 4600); } } else if (e === 'whiff') { sound.sniff(1 - smooth(5, 60, d)); hud.toast(`The ${nm} has caught the smell of the bait.`, 2600); }
      else if (e === 'choke') { sound.cough(k); hud.toast(`The ${nm} is choking on the smoke. Run!`, 3000); } else if (e === 'cough') { sound.cough(k); if (near > 0) cam.shake = Math.max(cam.shake, 0.2 * near); }
      else if (e === 'woozy') { sound.eat(); hud.toast(`The ${nm} ate the lotus bait.`, 2600); } else if (e === 'yawn') say.yawn(k); else if (e === 'slumber') { sound.thump(k * 0.5); hud.toast(`It sleeps like a stone, for about ${Math.round(beast.held)} seconds.`, 4200); }
      else if (e === 'probe') { say.growl(k * 0.5); hud.toast(`The ${nm} goes to see what is clattering.`, 3200); } else if (e === 'crunch') { say.crunch(Math.max(k, 0.1)); hud.toast(blind ? 'It crushed the clapper.' : 'It bit the clapper to pieces.'); }
      else if (e === 'firebolt') { sound.inhale(k); learn('fire', 'It breathes fire at whoever is far away. Change direction, or get behind a tree.'); } else if (e === 'fire') { sound.spit(k); say.growl(k); } else if (e === 'tail') { say.growl(k); learn('tail', 'Keep away from its tail.'); } else if (e === 'swish') sound.swish(k);
      else if (e === 'bellow' || e === 'fury') { setTimeout(() => say.roar(k), 180); cam.shake = Math.max(cam.shake, 0.5 * near); if (e === 'fury') learn('fury', 'You have made it furious. It has found new strength.'); } else if (e === 'stun') { cam.shake = Math.max(cam.shake, 0.9 * near); input.rumble(0.9 * near, 0.7 * near, 600); learn('stun', 'Its bellow takes your breath away. With no stamina left you lose your hold.'); }
      else if (e === 'hurl') { say.growl(k); learn('hurl', 'It hurls rocks at where it felt your last step. Steal aside.'); } else if (e === 'fling') sound.swish(k); else if (e === 'tremor') { say.growl(k * 1.3); learn('tremor', 'It is about to strike the ground. Jump over the shock.'); } else if (e === 'quake') { sound.thump(k); sound.boom(k * 0.6); pits.cloud(beast.pos, 12, 3, 1.8); pits.scatter(beast.pos, 30, { out: 4.5, up: 5, r: 2.6, size: 0.08 }); cam.shake = Math.max(cam.shake, near); input.rumble(0.9 * near, 0.4 * near, 320); }
      else if (e === 'winded' || e === 'pant') { say.pant(1 - smooth(6, 70, d)); if (e === 'winded') learn('winded', `The ${nm} is out of breath. Get away while you can!`); }
      else if (e === 'unearth' || e === 'burrow') { say.dig(k); if (near > 0) cam.shake = Math.max(cam.shake, 0.4 * near); pits.cloud(beast.pos, e === 'burrow' ? 7 : 12, 3.4, 1.6); if (e === 'unearth') pits.scatter(beast.pos, 34, { out: 4.2, up: 4.4, r: 2.6, size: 0.08 }); }
    }
    beast.events.length = 0; if (beast.asleep && beast.active && Math.sin(beast.breath) * snore < 0) { snore = -snore; say.snore(1 - smooth(3, 32, d), snore > 0); }
    if (!beast.known && beast.active && d < (blind && beast.asleep ? 5 : 50) && beast.clear(player.pos.x, player.pos.y + 1.4, player.pos.z)) { beast.known = true; hud.toast(blind ? `That boulder is ${beast.asleep ? 'breathing' : 'alive'}: a ${beast.sp.name}. ${beast.sp.meet}` : `A ${beast.sp.name} guards this nest. ${beast.sp.meet}`, blind ? 6600 : 5200); sound.region(); persist(); }
    if (blind && !fumed && beast.known && beast.mood !== 'asleep' && smoke.list.length && smoke.inside(beast.rings[1])) { fumed = true; hud.toast('Smoke means nothing to a creature without eyes.', 3600); }
    const r = beast.rings[2], show = beast.active && beast.known && d < 80; const left = beast.stuck; hud.watch(show ? beast.mood : null, left ? left / beast.held : Math.max(beast.aware, beast.irk), show ? project(r.x, r.y + 2.2, r.z) : null, left ? `${{ trapped: beast.sp.stuck, tangled: 'Tangled up', choke: 'Coughing', slumber: 'Fast asleep' }[beast.state]}, ${Math.ceil(left)} s` : beast.state === 'woozy' ? 'Drowsy' : beast.status !== undefined ? beast.status : beast.blink ? 'Stirring' : beast.state === 'stir' ? (player.stance && beast.hidden > 0.5 ? 'Hidden' : 'Looking around') : smoke.list.length && beast.mood !== 'asleep' && beast.veiled(player.pos.x, player.pos.y + 1, player.pos.z) ? 'It cannot see you' : beast.prey ? `After ${pet.name}` : beast.scent > 0.1 && !beast.seen && beast.mood !== 'angry' && !clock.night ? 'It smells you' : player.stance && beast.hidden > 0.5 && beast.mood !== 'angry' ? 'Hidden' : '');
  };
  const traces = new Traces(world, player); let snore = 1, stepT = 0, stirred = false, listened = false, heeded = false, fumed = false, washed = false, nosed = false, smelt = 0, coverT = 0;
  let spot = null, streak = 0, told = false, quick = !!save.quick;
  /** Work with the hands that is not picking: kneel at node for as long as the item says, then done() is called. */
  let work = null; const toil = (node, item, done) => { work = { node, item, done }; spot = item.mark ? { a: lerp(0.4, 0.66, Math.random()), w: item.mark, s: '' } : null; player.startGather(node, item); };
  /** k: 0..1 of the round. Pressing again inside the bright mark finishes it at once; one try each. */
  const strike = (k) => { if (!spot || spot.s || k <= 0.08 || !input.hit('gather')) return; if (k >= spot.a - 0.012 && k <= spot.a + spot.w + 0.02) { spot.s = 'hit'; player.hurry(); streak++; sound.snap(streak); input.rumble(0.15, 0.7, 60); if (streak === 3) { quick = true; persist(); } } else { spot.s = 'miss'; streak = 0; sound.tack(); work?.slip?.(); } };
  const tell = (what) => { if (quick || told) return; told = true; hud.toast(`Press ${input.glyph('gather')} again inside the bright mark to ${what} faster.`, 4200); };
  /** The find on a tree that is closest to hand: from the ground, from a hold, or from a pet's back. */
  const overhead = () => {
    const p = player.pos, y = player.yaw; if (player.swimming) return gather.below({ x: p.x, y: p.y + 1.05, z: p.z }, y); if (player.state === 'climb') { const m = player.model.position; return gather.above({ x: m.x, y: m.y + 1.38, z: m.z }, { all: 1.25 }, y); }
    if (player.mount) { const m = player.model.position; if (player.mount.swimming) return player.under > 0.5 && pet.speed < 1.5 ? gather.below({ x: m.x, y: m.y + 0.95, z: m.z }, y) : null; return pet.speed < 1.5 ? gather.above({ x: m.x, y: m.y + 1.4, z: m.z }, { flat: 1.35, up: 1.15 }, y) : null; } return gather.above({ x: p.x, y: p.y + 1.4, z: p.z }, { flat: 1.5, up: 0.72 }, y);
  };
  const CUT = new Set(['Herb', 'Vine', 'Grain', 'Flower']); const gathering = () => {
    const job = player.taking; if (job && work && job.node === work.node) { const w = work, k = job.t / w.item.time; hud.setPrompt(null); if (w.still && !w.still()) { work = null; player.cancelGather(); hud.setRing(null); return; } w.each?.(Math.min(1, k)); if (w.pit) w.pit.part = Math.max(w.pit.part, Math.min(1, k)); if (k >= 1) { work = null; player.cancelGather(); hud.setRing(null); w.done(); } else { if (w.item.mark) { strike(k); tell('work'); } hud.setRing(w.item, k, project(w.node.x, w.node.y + w.item.h + 0.5, w.node.z), w.item.mark ? spot : null); } return; } work = null; if (job) {
      const n = job.node, it = ITEMS[n.k], k = job.t / job.item.time, whole = Math.floor(k);
      if (whole > picked) {
        picked = whole; player.rush = 0; spot = { a: lerp(0.4, 0.66, Math.random()), w: [0, 0.19, 0.165, 0.14][it.rare], s: '' };
        if (whole > 0) { const own = room(), qty = Math.min(own > 0 ? own : pet.room, (Math.random() < 0.18 + (it.kind === 'Mushroom' ? 0.35 * weather.wet : 0) ? 2 : 1) * (it.id === 'hoi' && gather.night ? 2 : 1)), first = !(it.id in inv); if (own > 0) { inv[it.id] = (inv[it.id] || 0) + qty; for (let i = 0; i < qty; i++) player.basket.add(it.id); } else { inv[it.id] ||= 0; for (let i = 0; i < qty; i++) pet.put(it.id); } trip.find(qty); if (!it.off && !mapped.has(it.id)) { mapped.add(it.id); if (mapped.size === 1) hud.toast(`Your map now shows where to find ${it.name}, and so it will for everything you pick.`, 5200); } hud.got(it, qty, inv[it.id] + (pet.inv[it.id] || 0), first); sound.pick(it.rare); input.rumble(0.25, 0.5, 90); gather.take(n); }
        if (!n.left || !canCarry()) { player.cancelGather(); hud.setRing(null); return; }
        sound.rustle();
      }
      // pressing again while the ring passes the bright mark finishes the pick at once; one try each
      strike(k - whole); tell('pick');
      const s = project(n.x, n.y + it.h + 0.5, n.z); hud.setRing(it, k - whole, s, spot); hud.setPrompt(null); return;
    }
    hud.setRing(null); if (player.cargo) { hauling(); return; } if (site) { const web = hand === 'web'; player.interest = null; hud.setPrompt({ id: 'site' + hand, left: 0 }, { name: site.why || (hand === 'fire' ? (site.more ? 'Add wood' : 'Lay a campfire here') : web ? 'Hang the web here' : 'Dig a pit here'), kind: site.why ? '' : hand === 'fire' ? 'Takes two herbs or vines' : web ? (site.pole ? 'From this tree to a pole' : 'From tree to tree') : 'About ten seconds of work' }, project(site.x, site.y + 0.5, site.z), null); return; }
    const f = player.aiming ? null : flank(), laden = f?.[0].haul ? f : null, at = laden && spotHere();
    const can = player.state === 'move' && !player.swimming && player.grounded && !player.aiming && !loose, big = can ? nests.target(player.pos, player.yaw) : null, low = can && !big ? gather.target(player.pos, player.yaw) : null, top = !big && !low && !loose && !player.aiming && !player.hop && (can || player.state === 'climb' || (player.swimming && player.state === 'move') || (player.mount && (!player.mount.swimming || player.under > 0.5))) ? overhead() : null, n = low || (top?.ok ? top.n : null); const part = can && !big ? beast.loose(player.pos, player.yaw) : null; player.interest = big ? big.pos : part ? part.at : n; const plot = can && !big && !low && region === 'home' ? garden.at(player.pos, player.yaw) : null;
    if (big) { hud.setPrompt(big, { name: big.def.name, kind: 'Carry' }, project(big.pos.x, big.pos.y + 0.95, big.pos.z)); if (input.hit('gather')) { hud.setPrompt(null); player.startLift(big); } }
    else if (part) { const it = ITEM[beast.sp.spoil], big = stake(part), go = big?.chance ? big : null, ok = go || canCarry(), left = `${Math.ceil(beast.stuck)} s left`; hud.setPrompt({ id: go ? 'wrest' : 'part', left: Math.floor(beast.parts) }, go ? { name: `Pull off a ${BIG[go.row.big].name}`, kind: `${Math.round(go.chance * 100)}% chance, ${left}` } : { name: `Prise off a ${it.name}`, kind: !ok ? 'No room to carry it' : beast.state === 'sleep' ? 'It may wake up' : big ? `${left}. ${BIG[big.row.big].name}: ${big.why}` : left }, project(part.at.x, part.at.y + 0.35, part.at.z), ok ? 'gather' : null); if (ok && input.hit('gather')) { hud.setPrompt(null); prise(part, go); } }
    else if (n && !gather.open(n)) { const it = ITEMS[n.k]; hud.setPrompt(n, { name: it.name, kind: it.when === 'day' ? 'Opens in the morning' : 'Opens after dark' }, project(n.x, n.y + it.h + 0.38, n.z), null); }
    else if (n) { const it = ITEMS[n.k]; hud.setPrompt(n, it, project(n.x, n.y + it.h + 0.38, n.z)); if (input.hit('gather')) { if (canCarry()) { picked = -1; player.startGather(n, CUT.has(it.kind) ? { ...it, blade: true, time: it.time * ankle.does.cut } : it); } else { hud.toast('No room left. Eat something or hand some over.'); sound.ui(false); } } }
    else if (can && plot && !plot.id) { hud.setPrompt({ id: 'plot' + plot.i, left: 0 }, { name: 'Garden bed', kind: 'Plant something' }, project(plot.x, plot.y + 0.6, plot.z)); if (input.hit('gather')) { hud.setPrompt(null); bed = plot; open('sow'); } }
    else if (can && plot) hud.setPrompt({ id: 'plot' + plot.i, left: garden.left(plot) }, { name: ITEM[plot.id].name, kind: `Ripe in ${garden.left(plot)} min${plot.wet > 0 ? '' : ', the soil is dry'}` }, project(plot.x, plot.y + 0.75, plot.z), null);
    else if (can && !sleeping && ails() && !spotHere() && !(laden && !salve())) { const q = pet.pos, kit = salve(); hud.setPrompt({ id: 'nurse', left: kit ? 1 : 0 }, { name: pet.down ? `Help ${pet.name} up` : `Dress ${pet.name}'s wound`, kind: kit ? '2 herbs, 1 climbing vine' : 'Needs 2 herbs and 1 climbing vine' }, project(q.x, q.y + 1.75, q.z), kit ? 'gather' : null); if (input.hit('gather')) { if (kit) hud.setPrompt(null); nurse(); } }
    else if (can && !sleeping && laden && !(at && STALLS[at[0]] && !at[2].shut)) { const [q, s] = laden; hud.setPrompt({ id: 'unstow', left: 1 }, { name: `Take down the ${q.haul.def.name}`, kind: `On ${q.name}'s back` }, over(q)); if (input.hit('gather')) { hud.setPrompt(null); player.startUnstow(q, s); } }
    else if (top && (player.mount || !spotHere())) { const it = ITEMS[top.n.k], s = project(top.n.x, top.n.y + 0.4, top.n.z), up = top.n.y - player.pos.y; hud.setPrompt(top.n, { name: it.name, kind: player.swimming || player.mount?.swimming ? (player.under > 0.5 ? 'Swim closer' : `${Math.max(1, Math.round(-0.3 - up))} m down. Hold ${input.glyph('sneak')} to dive`) : player.state === 'climb' ? 'Climb closer' : `${Math.max(1, Math.round(up))} m up. Climb${up < 4.2 && !player.mount ? ' or ride' : ''}` }, { x: clamp(s.x, 120, innerWidth - 120), y: clamp(s.y, 90, innerHeight - 120) }, null); }
    else if (can && !sleeping && blaze.o && !blaze.lit && !blaze.o.ash && blaze.near(player.pos, 1.7)) { const o = blaze.o, no = wontLight(); hud.setPrompt({ id: 'tinder', left: no ? 0 : 1 }, { name: 'Light the fire', kind: no || ankle.make('fire').name }, project(o.x, o.y + 0.8, o.z), no ? null : 'gather'); if (!no && input.hit('gather')) { hud.setPrompt(null); light(); } }
    else if (can && !sleeping && brood.by(player.pos)) { const n = brood.by(player.pos), s = n.at; hud.setPrompt({ id: 'egg' + n.i + brood.sign(n) + brood.left(n), left: 0 }, n.kind ? { name: BIG[n.kind].name, kind: `${brood.sign(n)}, about ${brood.left(n)} min` } : { name: 'Warm nest', kind: 'Lay a giant egg in it and it will hatch' }, project(s.x, s.y + 0.9, s.z), null); }
    else if (can && !sleeping && spotHere()) { const [k, s, a] = spotHere(); hud.setPrompt({ id: k, left: 0 }, a, project(s.x, s.y0 + (s.y1 - s.y0 < 1.6 ? 1.1 : 1.9), s.z), a.shut ? null : 'gather'); if (!a.shut && input.hit('gather')) { hud.setPrompt(null); a.go(); } }
    else if (can && !sleeping && pits.at(player.pos, player.yaw)) { const o = pits.at(player.pos, player.yaw), set = o.state === 'set'; hud.setPrompt({ id: 'pit' + o.state, left: o.work }, { name: set ? 'Take up the trap' : 'Keep digging', kind: set ? 'You get the kit back' : `Pit trap, ${o.work} of ${ROUNDS} rounds done` }, project(o.x, o.y + 0.6, o.z)); if (input.hit('gather')) { hud.setPrompt(null); if (set) undo(o); else labour(o); } }
    else if (can && !sleeping && webs.at(player.pos, player.yaw)) { const o = webs.at(player.pos, player.yaw), set = o.state === 'set', c = webs.closest(o, player.pos); hud.setPrompt({ id: 'web' + o.state, left: o.work }, { name: set ? 'Take the web down' : 'Keep weaving', kind: set ? 'You can hang it somewhere else' : `Web trap, ${o.work} of ${SPUN} rounds done` }, project(c.x, world.data.height(c.x, c.z) + 1.5, c.z)); if (input.hit('gather')) { hud.setPrompt(null); (set ? unhang : weave)(o); } }
    else if (can && nearPet()) { const p = pet.pos; hud.setPrompt({ id: 'pet', left: 0 }, { name: `Ride ${pet.name}`, kind: pet.sp.name }, project(p.x, p.y + 1.75, p.z), 'ride'); } else hud.setPrompt(null);
  };

  /** Markers: one that was reached is struck off, the next one stands out in the world. */
  const guide = () => {
    const p = player.pos; let i = marks.length - 1; while (i >= 0 && Math.hypot(marks[i][0] - p.x, marks[i][1] - p.z) > 9) i--; if (i >= 0) { marks.splice(0, i + 1); sound.note(4); if (!marks.length) hud.toast('You reached your marker.'); persist(); }
    const m = marks[0]; if (!m) { hud.mark(null); return; } const d = Math.hypot(m[0] - p.x, m[1] - p.z), s = project(m[0], Math.max(world.data.height(m[0], m[1]), world.data.waterLevel(m[0], m[1])) + 2.4, m[1]); hud.mark(s.ok && s.x > 20 && s.x < innerWidth - 20 && s.y > 40 && s.y < innerHeight - 20 ? s : null, d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 5) * 5} m`);
  };

  const quat = new THREE.Quaternion(), lying = (a, def) => { a.berth(def, v, quat); return quat; };
  const STILL = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, hit: () => false };
  const tick = (dt) => {
    U.uTime.value += dt; auto += dt; input.poll(dt); if (mode === 'play' && !menu) clock.update(dt); world.wind.update(dt, clock, weather); if (!menu) skies(dt); daily();
    if (mode === 'title') {
      if (input.any) { input.flush(); begin(); return; }
      player.update(dt, { move: { x: 0, y: 0 }, hit: () => false }, player.yaw + Math.PI + 0.6 * Math.sin(auto * 0.3)); pet.act(dt, player, player.yaw); pet.events.length = 0;
      const a = player.yaw + 0.42 + Math.sin(auto * 0.07) * 0.5, d = 3.5; const p = player.pos;
      camera.position.set(p.x + Math.sin(a) * d, p.y + 1.25, p.z + Math.cos(a) * d); camera.position.y = Math.max(camera.position.y, world.data.height(camera.position.x, camera.position.z) + 0.4);
      const sx = Math.cos(a) * -0.95, sz = -Math.sin(a) * -0.95; camera.lookAt(p.x + sx, p.y + 1.18, p.z + sz); camera.updateMatrixWorld();
    } else {
      if (menu === 'craft') {
        const go = craft.handle(); if (go === 'close') close(); else if (go) cycle(go); else craft.update(dt);
      } else if (menu === 'look') looking(dt); else if (menu === 'layout') arranging(dt);
      else if (menu) {
        if (menu === 'gear' && input.hit('feed')) openLook(); else if (input.hit('back') || input.hit('pause') || (menu !== 'pause' && input.hit(menu))) close();
        else {
          if (menu === 'kit') showLeg(dt); if (menu === 'map') chart(dt); else {
            const l = listed(), n = l ? l.length : { pause: rows, pens: pets, gear: wardrobe.rows, board: notices() }[menu]?.length || 1, cols = l ? hud.cols(menu) : 1, dx = (input.hit('right') ? 1 : 0) - (input.hit('left') ? 1 : 0), dy = (input.hit('down') ? 1 : 0) - (input.hit('up') ? 1 : 0);
            if (menu === 'gear') trying(dt); if (dx && menu === 'gear') turnTo += dx * 0.75; else if (dx && menu === 'pouch') turnPart(); else if (menu === 'kit') { if (dx || dy) { kitMove(dx, dy); draw(); sound.ui(false); } } else if (dx || dy) { if (dx && menu === 'pause') { if (rows[sel].adj) { rows[sel].adj(dx); apply(); } } else if (n) { let q = l ? Math.max(0, l.indexOf(sel)) : sel; if (dx) q = (q + dx + n) % n; const s = q + dy * cols; if (dy) q = s < 0 ? Math.min(n - 1, q + cols * Math.floor((n - 1) / cols)) : s < n ? s : Math.floor(q / cols) < Math.floor((n - 1) / cols) ? n - 1 : q % cols; sel = l ? l[q] : q; } draw(); sound.ui(false); }
            const does = { pet: petAct, store: storeAct, market: marketAct, board: boardAct, pens: pensAct, gear: gearAct, kit: kitAct, pouch: pouchAct }[menu]; if (does) { for (const a of ['confirm', 'take', 'feed']) if (input.hit(a) && (a === 'confirm' || menu !== 'gear')) { does(a); break; } } else if (input.hit('confirm')) { if (menu === 'pause') act(sel); else if (menu === 'sow') sowAct(); }
            if (menu === 'pouch' || menu === 'pet' || menu === 'kit') for (const a of ['prev', 'next']) if (input.hit(a)) { cycle(a); break; }
          }
        }
      } else {
        ordering(dt);
        for (const m of ['pause', 'pouch', 'pet', 'craft', 'map']) if (input.hit(m)) { open(m); break; }
        if (input.hit('lamp')) lampKey(); if (input.hit('hints')) hintsKey();
      }
      if (!menu) {
        player.haven = HAVEN.has(region); pet.haven = player.haven && pet.pos.distanceTo(player.pos) < 70; player.update(dt, sleeping ? STILL : input, cam.yaw, cam.pitch); player.hunger(dt); if (player.cargo && (player.swimming || player.state === 'faint')) leave(player.swimming ? 'You cannot swim with the {}. It is back on the shore.' : ''); if (player.grounded && !player.mount && player.depth < 0.25) dry.copy(player.pos); companion(dt); keeper(dt); errands(dt); folk.block(player.mount ? pet.pos : player.pos, player.mount ? pet.radius : 0.28); collapse(dt); rest(dt); if (player.state === 'climb' && player.wall.tree) cam.yaw += Math.sin(player.yaw + Math.PI - cam.yaw) * damp(1.9, dt); cam.update(dt, input, player); throwing(dt); gathering(); spadework(); mealtime(dt);
        const p = player.pos, hard = smooth(2, 7, player.speed);
        for (const e of player.events) { carrying(e); loud(e); if (e === 'step') { if (player.state === 'climb') sound.crawl(); else if (player.stance === 2) sound.crawl(surface()); else sound.step(surface(), player.stance ? -0.75 : hard); } else if (e === 'jump') sound.jump(); else if (e === 'grab') { sound.tack(); input.rumble(0.2, 0.3, 70); if (!climbed) { climbed = true; hud.toast(player.wall.tree ? 'Climbing drains stamina. Up in the crown you can rest.' : 'Climbing drains stamina, more on steeper rock.'); } } else if (e === 'slip') { sound.heave(); input.rumble(0.5, 0.4, 180); hud.toast('You lost your grip.'); } else if (e === 'stance') sound.tack(); else if (e === 'land') { sound.land(surface()); input.rumble(0.6, 0.3, 130); } else if (e === 'splash') sound.splash(); else if (e === 'dive') { sound.plunge(); depths.puff(player.model.position.clone().add({ x: 0, y: 1, z: 0 }), 22, world.data.waterLevel(p.x, p.z), 2.2); if (!dived) { dived = true; hud.toast(`${input.glyph('sneak')} down, ${input.glyph('dodge')} up. Springs of bubbles give you air.`, 4200); } } else if (e === 'surface' || e === 'gasp') sound.surface(e === 'gasp'); else if (e === 'mount') sound.tack(); else if (e === 'hurt') { const k = player.wounds; sound.hurt(k); cam.shake = 0.6 + 0.4 * k; player.anim.w.flinch = 1; input.rumble(0.9, 0.6, 220); } else if (e === 'edge' && auto > edgeT) { edgeT = auto + 5; hud.toast('The map ends here. Turn back.'); } }
        player.events.length = 0;
        const r = regionAt(p.x, p.z); if (r !== region) { if (HAVEN.has(r) && !HAVEN.has(region) && !fainted && player.health < 97) { sound.grow(); hud.toast('Safe again. Your wounds are healed.', 3200); } region = r; const first = !seen.has(r); seen.add(r); hud.region(r, first || auto > (hud.rt || 0)); if (first) sound.region(); hud.rt = auto + 25; }
        guide(); hud.going(player.mount ? (player.mount.swimming && player.mount.sp.can.dive ? 'float' : 'ride') : player.swimming ? 'swim' : player.state === 'climb' ? 'climb' : 'foot', clock.dark > 0.45); hud.time(clock, weather.name);
        const t = trip.update(p, r); if (t) { const g = pet.growth; pet.grow(pet.home ? 0 : t.growth); hud.trip(t, pet, g); setTimeout(() => sound.grow(), 900); persist(); }
        hud.vitals(player); if (depths.out1) { depths.out1 = false; sound.bubbles(); } if (player.air < 28 && player.under > 0.5 && (airT -= dt) < 0) { airT = player.air < 12 ? 0.7 : 1.3; sound.heart(); } const low = player.air < 30 && player.under > 0.5 ? 2 : 0; if (low && airWarn < 1) hud.toast('Running out of air. Get to the surface.'); airWarn = low;
        const hungry = player.food < 5 ? 2 : player.food < 30 ? 1 : 0; if (hungry > warned) hud.toast(hungry > 1 ? 'You are starving. Eat something from your pouch.' : 'Getting hungry. Open your pouch to eat.'); warned = hungry;
        const nodes = []; gather.near(p.x, p.z, 92, (n) => gather.there(n) && gather.open(n) && nodes.push(n)); const feels = beast.active && beast.known && beast.sp.blind && p.distanceTo(beast.pos) < 120, stalk = drake.active && drake.known && drake.mood !== 'asleep' && p.distanceTo(drake.pos) < 120; if (!drake.active && auto > coverT) { coverT = auto + 0.3; drake.hidden = drake.cover(p, player.mount ? 0 : player.stance); } const wild = r !== 'town' && r !== 'home' && player.under < 0.5, trot = !player.mount && !pet.home && pet.grounded && pet.speed > 0.5 && pet.pos.distanceTo(p) < 60 ? pet.tread() : 0; paws = trot > paws ? trot : Math.max(trot, paws - 0.16 * (paws + 4)); const gives = beast.active && beast.known && paws > 5 ? [pet.name, Math.round(paws)] : null; if (feels) { const m = beast.range(player); hud.trace(wild ? m : null, m < 8 ? 1 : m > 24 ? -1 : 0, true, gives); } else hud.trace(wild && (stalk || player.stance) ? drake.range(player) : null, player.mount ? 0 : player.blend * (1 - 0.5 * drake.hidden) < 0.8 ? 1 : player.blend > 1.08 ? -1 : 0, false, gives); hud.minimap(p, player.yaw, cam.yaw, nodes, pet, nests, beast, marks, pits.list, world.wind, beast.active && beast.known ? [...baits.list.filter((b) => b.rest && (b.kind === 'bait' || b.kind === 'lotus')).map((b) => [b.p.x, b.p.z, beast.sp.nose[beast.mood !== 'asleep' ? 0 : beast.dormant ? 2 : 1], '240,130,190']), ...(beast.sp.blind ? [] : [[p.x, p.z, traces.reach, '255,240,170']])] : [], webs.list);
        const near = world.data.waterLevel(p.x, p.z) + 7 - p.y, f = world.data.bio(p.x, p.z, 0);
        sound.ambient(dt, { town: r === 'town' ? 1 : 0, high: (p.y - 20) / 180, forest: f, jungle: r === 'jungle' || r === 'darklake' || r === 'ravine' ? 1 : 0, dark: clock.dark, chorus: clock.h > 5.2 && clock.h < 7.6, rain: weather.rain, gale: Math.max(0, weather.wind), heat: weather.heat, roof: weather.rain > 0 && weather.roofed(p), water: clamp(near / 7, 0, 1) * (p.z > 850 || r.includes('lake') || r === 'tarn' ? 1 : 0.15) });
      }
    }
    if (!menu) { const o = player.cargo; nests.update(dt, player.pos, o?.held && !o.on ? { o, k: player.hold.lift, at: player.state === 'drop', yaw: player.gYaw, rest: player.aloft && lying(player.aloft, o.def) } : null, player); gather.big = nests.items; for (const e of nests.events.splice(0)) { if (e === 'nest') { hud.toast('You found a giant nest. It is on your map now.'); sound.region(); } else if (e === 'refill') gather.dirty = true; } }
    if (!menu) { const ripe = garden.update(dt); if (ripe && mode === 'play') hud.toast(`${ripe} is ripe in your garden.`); const open = brood.update(dt, player.pos); for (const e of brood.events.splice(0)) if (e === 'knock' && mode === 'play') sound.tap(); if (open.length) { hud.toast(born(open.map(hatch)), 7000); persist(); } }
    if (!menu) { pitfalls(dt); spinning(dt); baits.update(dt); baitNoise(); smoke.update(dt); if (mode === 'play' && market.update(dt) && region === 'town') hud.toast('Fresh goods at the market.'); } hud.purse(money); town.update(dt); if (!menu) { folk.update(dt, player, pet, clock.h); if (weather.rain < 0.3 && weather.wind < 0.5) world.flyers.update(dt, clock, player.pos); else world.flyers.birds.visible = world.flyers.bats.visible = false; } player.torch.update(dt, !player.swimming && player.stance !== 2 && player.state !== 'faint'); firelight(menu ? 0 : dt); if (!menu) volley(dt); gather.update(dt, player.pos); depths.update(dt, player); player.basket.update(dt); motes.update(dt, player);
    input.flush();
  };

  let lit = 1, litT = 0;
  const render = (dt) => {
    clock.apply(); world.light(dt); if ((menu === 'gear' || menu === 'kit' || menu === 'look') && (clock.dark > 0.02 || menu === 'look')) { const glow = menu === 'look' ? lerp(0.45, 0.26, clock.dark) : clock.dark; U.uTorch.value.set(lerp(camera.position.x, player.pos.x, 0.35), player.pos.y + 1.9, lerp(camera.position.z, player.pos.z, 0.35), 9); U.uTorchCol.value.setRGB(2.6, lerp(1.9, 2.3, menu === 'look' ? 1 : 0), lerp(1.25, 1.95, menu === 'look' ? 1 : 0)).multiplyScalar(glow); } const p = player.pos; camera.getWorldPosition(eye); fwd.subVectors(p, eye).setY(0); if (fwd.lengthSq() < 0.01) fwd.set(0, 0, 1); fwd.normalize();
    world.veg.update(eye, p); world.updateShadow(p, fwd); smoke.face(eye);
    // Eyes adapt when stepping under the canopy or into a mountain's shade.
    if ((litT -= dt) < 0) { litT = 0.3; lit = world.data.lit(p.x, p.y + 1.5, p.z, U.uSunDir.value); } const bio = world.data.bio(p.x, p.z, 0);
    expo += (clock.expo * lerp(0.92, 1.62, clamp(bio * 0.9 + (1 - lit) * 0.55 + (region === 'ravine' ? 0.5 : 0), 0, 1) * (1 - 0.35 * clock.dark)) - expo) * damp(1.3, dt); post.grade.uniforms.uExp.value = expo; post.grade.uniforms.uNight.value = clock.dark;
    sound.under(depths.look(eye)); world.renderReflection(renderer, camera, eye); world.terrain.select(camera, eye);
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
  for (const i of ITEMS) for (const r of RECIPES) if (r.keeps === i.kind) craft.bench.icon(i.id, r.id); craft.bench.warm();
  tick(0.016); pet.icon = pet.portrait(renderer); pet.iconKey = pet.looks;
  // Draw everything once behind the loading screen, the distant village included, so nothing compiles mid-walk.
  const shy = [...town.group.children, ...folk.list.map((v) => v.root), nests.items[0]?.mesh, nests.bits, ...Object.values(digging.parts), ...guards.map((g) => g.root), depths.snow, depths.rays, depths.bub, ...depths.plants, ...Object.values(depths.kinds), depths.list[0]?.m, motes.mesh, weather.drops, weather.splash, weather.bolts].filter(Boolean), was = shy.map((o) => [o.frustumCulled, o.visible]), fv = folk.group.visible; folk.group.visible = true; shy.forEach((o) => { o.frustumCulled = false; o.visible = true; }); baits.preview(baits.launch(player.pos, cam.yaw, 0)); baits.bits.visible = held.visible = true; pits.warm(player.pos); webs.warm(player.pos); missiles.warm(player.pos); blaze.warm(player.pos); const face = smoke.face; smoke.face = () => smoke.warm(player.pos);
  render(0.016); smoke.face = face; pits.warm(null); webs.warm(null); missiles.warm(null); blaze.warm(null); baits.preview(null); baits.bits.visible = held.visible = false; shy.forEach((o, i) => { [o.frustumCulled, o.visible] = was[i]; }); folk.group.visible = fv;
  hud.show('title', true); const L = document.querySelector('#load'); L.style.opacity = 0; setTimeout(() => L.remove(), 950);
  const G = { get who() { return who; }, get stage() { return stage; }, weather, persist, brood, U, sound, world, clock, player, outfit, traces, asked, lapse, nests, get beast() { return beast; }, guards, drake, crab, pits, webs, smoke, missiles, digging, eating, fires, boons, suit, belt, ankle, blaze, leg, quaff, motes, depths, garden, marks, wardrobe, BIG, get pet() { return pet; }, set pet(v) { pet = v; }, petOf, pets, folk, town, store, tools, trip, baits, craft, market, get money() { return money; }, set money(v) { money = v; }, cam, camera, input, gather, hud, renderer, inv, tick, render, opt, post, THREE, get mode() { return mode; }, get menu() { return menu; }, get scale() { return scale; }, begin, paused: false };
  if (import.meta.env.DEV) window.__game = G;
  if (import.meta.env.DEV && location.search.includes('manual')) return; // tests step frames themselves
  requestAnimationFrame((t) => { last = t; frame(t); });
}
boot().catch((e) => { console.error(e); fail('The world failed to load. Reload the page to try again.'); });
