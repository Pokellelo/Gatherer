import { NAME_MAX, PARTS } from '../player/looks.js';
import { BOONS } from '../player/boons.js';
import { SERVE } from '../craft/dishes.js';
import { RECIPES } from '../craft/recipes.js';
import { HANDLING, usesOf } from '../craft/uses.js';
import { BREWS, FLASKS, SHELF, flask } from '../player/flasks.js';
import { KINDS, SORTS } from '../player/ankle.js';
import { ITEMS, ITEM } from '../world/items.js';
import { REGIONS, HALF, SIZE, RES, CAMP, TOWN, HOME, LAKES, SUN, PLAY } from '../world/layout.js';
import { STALLS } from '../town/market.js';
import { ORDERS, LEGS } from '../pets/pet.js';
import { cropOf } from '../town/garden.js';
import { SHIELD } from '../world/weather.js';
import { BAGS, FITS, TRAITS, effect } from '../player/wardrobe.js';
import { LANDS } from '../player/traces.js';
import { RANKS } from '../town/requests.js';
import { GROWS, paintGrowth } from './growth.js';
import { Layout, WIDGETS } from './layout.js';
import { clamp, lerp } from '../core/math.js';

const $ = (s, r = document) => r.querySelector(s);
/** What a controller writes names with. The last three are keys of their own. */
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '\'', '-', 'Space', 'Delete', 'Done'];
const COIN = '<svg class="coin" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#8f5f1c"/><circle cx="10" cy="9.3" r="8.6" fill="#f0bd4f"/><circle cx="10" cy="9.3" r="6.3" fill="none" stroke="#b9802b" stroke-width="1.3"/><path d="M10 5.6l2.6 7.2H7.4z" fill="#b9802b"/></svg>'; // a little chedi on the face
const LABELS = { town: [TOWN.x - 30, TOWN.z - 95], home: [HOME.x - 20, HOME.z + 75], camp: [CAMP.x, CAMP.z + 60], doi: [330, -1330], cloud: [-470, -800], tarn: [LAKES[2].x, LAKES[2].z], valley: [-560, -110], lake: [200, 190], jungle: [1420, -600], darklake: [1190, 480], ravine: [1210, -260], bay: [560, 1180], west: [-1500, -40] };

/** What the buttons do on foot, and what changes in the water, on a wall and in the saddle. */
const HINTS = {
  foot: [['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Jump'], ['sneak', 'Sneak'], ['crawl', 'Crawl'], ['gather', 'Gather'], ['recenter', 'Camera behind'], ['ride', 'Call / ride'], ['order', 'Pet orders'], ['pet', 'Companion'], ['craft', 'Craft'], ['aim', 'Use item (hold)'], ['pouch', 'Pouch'], ['map', 'Map']],
  swim: [['move', 'Swim'], ['look', 'Camera, steers a dive'], ['sprint', 'Swim fast (hold)'], ['sneak', 'Dive (hold)'], ['dodge', 'Come up (hold)'], ['gather', 'Gather'], ['ride', 'Call / ride'], ['pouch', 'Pouch'], ['map', 'Map']],
  climb: [['move', 'Climb'], ['look', 'Camera'], ['sprint', 'Climb fast (hold)'], ['dodge', 'Leap off'], ['sneak', 'Let go'], ['gather', 'Pick'], ['map', 'Map']],
  float: [['move', 'Ride'], ['look', 'Camera, steers a dive'], ['sprint', 'Swim fast (hold)'], ['sneak', 'Dive (hold)'], ['dodge', 'Come up (hold)'], ['gather', 'Gather'], ['ride', 'Hop off'], ['pouch', 'Pouch'], ['map', 'Map']],
  ride: [['move', 'Ride'], ['look', 'Camera'], ['sprint', 'Gallop (hold)'], ['dodge', 'Leap'], ['gather', 'Pick fruit'], ['ride', 'Hop off'], ['pet', 'Companion'], ['pouch', 'Pouch'], ['map', 'Map']],
};
const PIN = '#ff5d73'; // the hunter's own markers

export class Hud {
  /** places: saved places of the widgets, see layout.js. */
  constructor(input, places) {
    this.input = input;
    const ui = (this.ui = document.createElement('div')); ui.id = 'ui';
    ui.innerHTML = `
      <div id="hud" class="hide">
        <div class="dock tl"><div id="vitals"><div class="nm">Stamina</div><div class="bar"><i></i><s></s></div><div class="nm">Food</div><div class="bar food"><i></i></div><div id="air" class="hide"><div class="nm">Air</div><div class="bar air"><i></i></div></div><div id="boons"></div><div id="purse">${COIN}<b>0</b></div><div id="order" class="hide"></div><div id="steed" class="hide"><div class="nm"></div><div class="bar hp"><i></i><s></s></div><div class="bar food"><i></i></div></div></div><div id="quests"></div></div>
        <div class="dock tr"><div id="feed"></div><div id="mini"><canvas width="380" height="380"></canvas><div class="tm"><svg viewBox="0 0 48 27"><path d="M4 24A20 20 0 0 1 44 24M1 24H47"/><circle class="su" r="5"/><path class="mo" d="M2.6-4.6A5.3 5.3 0 1 0 2.6 4.6A4.3 4.3 0 0 1 2.6-4.6z"/></svg><span></span></div><div class="rg"></div><div id="trace" class="hide"><svg viewBox="0 0 24 24"><path d="M2 12Q12 1 22 12Q12 23 2 12z"/><circle cx="12" cy="12" r="3.2"/></svg><svg viewBox="0 0 24 24"><path d="M4 13.5a8 5 0 0 0 16 0M.8 14a11.2 8.4 0 0 0 22.4 0"/><path class="so" d="M9.2 2.5h5.2v6.4l2.2 2.2v2.2H7.4v-2.2l1.8-2.2z"/></svg><span></span></div></div></div>
        <div class="dock br"><div id="tool" class="hide"><img alt=""><b></b><span></span><div class="row"></div></div></div>
        <div class="dock bl"><div id="hints"></div></div>
        <div id="prompt" class="hide"></div><div id="watch" class="hide"><svg viewBox="0 0 48 30"><defs><clipPath id="wc"><rect x="0" y="30" width="48" height="30"/></clipPath></defs><path class="bk" d="M2 15Q24-7 46 15Q24 37 2 15z"/><path class="fl" clip-path="url(#wc)" d="M2 15Q24-7 46 15Q24 37 2 15z"/><path class="ln" d="M2 15Q24-7 46 15Q24 37 2 15z"/><ellipse class="pu" cx="24" cy="15" rx="3.4" ry="8"/><path class="sh" d="M4 14Q24 28 44 14M12 20l-3 5M24 22v6M36 20l3 5"/><g class="ri"><path class="bk" d="M2 15a22 13 0 0 1 44 0a22 13 0 0 1-44 0z"/><path class="fl" clip-path="url(#wc)" d="M2 15a22 13 0 0 1 44 0a22 13 0 0 1-44 0z"/><path class="ln" d="M2 15a22 13 0 0 1 44 0a22 13 0 0 1-44 0zM10 15a14 8 0 0 1 28 0a14 8 0 0 1-28 0z"/><ellipse class="pu" cx="24" cy="15" rx="5.4" ry="3.2"/></g></svg><span></span></div><div id="alarm" class="hide"></div>
        <div id="ring" class="hide"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="30"/><circle cx="37" cy="37" r="30"/><circle class="sp" cx="37" cy="37" r="30"/><path class="hd" d="M60 37h14"/></svg><img alt=""></div>
        <div id="orders" class="hide"></div><div id="trip" class="hide"></div><div id="place" class="hide"><h2></h2><p></p></div><div id="toast" class="hide"></div><div id="mark" class="hide"><svg viewBox="0 0 24 32"><path d="M12 31C5 20 2 16 2 11a10 10 0 0 1 20 0c0 5-3 9-10 20z"/><circle cx="12" cy="11" r="4"/></svg><span></span></div>
      </div>
      <div id="title" class="hide"><h1>Gatherer</h1><p>Wander misty ridges, emerald bays and a ravine roofed with giant roots. Fill your pouch with whatever the land is growing.</p><div class="go"></div></div>
      <div id="pause" class="menu hide"><div class="sheet"></div></div><div id="pouch" class="menu hide"><div class="sheet"></div></div>
      <div id="pet" class="menu hide"><div class="sheet"></div></div><div id="craft" class="menu hide"></div><div id="market" class="menu hide"><div class="sheet"></div></div><div id="store" class="menu hide"><div class="sheet"></div></div><div id="sow" class="menu hide"><div class="sheet"></div></div><div id="pens" class="menu hide"><div class="sheet"></div></div><div id="gear" class="menu hide"><div class="sheet"></div></div><div id="look" class="menu hide"><div class="sheet"></div></div><div id="kit" class="menu hide"><div class="sheet"></div></div><div id="board" class="menu hide"><div class="sheet"></div></div><div id="layout" class="menu hide"></div><div id="black"></div><div id="map" class="menu hide"><div class="sheet"><h2>Field map</h2><div class="land"><canvas width="1400" height="1400"></canvas><div class="grows"></div></div><div class="ft"></div></div></div>`;
    document.body.append(ui);
    this.el = Object.fromEntries(['hud', 'mini', 'prompt', 'ring', 'feed', 'place', 'hints', 'toast', 'title', 'pause', 'pouch', 'map', 'pet', 'store', 'steed', 'black', 'craft', 'tool', 'trip', 'market', 'purse', 'order', 'orders', 'watch', 'air', 'mark', 'sow', 'pens', 'gear', 'look', 'kit', 'alarm', 'trace', 'board', 'quests', 'vitals', 'layout'].map((k) => [k, $('#' + k, ui)]));
    this.bar = $('#vitals .bar', ui); this.fill = $('i', this.bar); this.cap = $('s', this.bar); this.foodBar = $('#vitals .food', ui); this.foodFill = $('i', this.foodBar); this.arc = $('#ring circle + circle', ui); this.mctx = $('#mini canvas', ui).getContext('2d'); this.rg = $('.rg', ui);
    this.show = (k, on) => this.el[k].classList.toggle('hide', !on);
    this.device(); this.layout = new Layout(this.el, places);
  }
  key(a) {
    const g = this.input.glyph(a), turn = { '▲': 0, '▶': 90, '◀': -90, '▼': 180 }[g];
    if (turn !== undefined) return `<kbd class="dpad"><svg viewBox="0 0 24 24"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 2h6v7H9z" fill="currentColor" transform="rotate(${turn} 12 12)"/></svg></kbd>`;
    const c = { '○': 'cO', B: 'cB', A: 'cA', '✕': 'cX', Y: 'cY', '△': 'cY' }[g] || ''; return `<kbd class="${this.input.device === 'kb' ? '' : c}">${g}</kbd>`;
  }
  device() {
    const d = this.input.device, r = document.body.classList; r.toggle('pad', d !== 'kb'); r.toggle('ps', d === 'ps');
    this.el.hints.innerHTML = [...HINTS[this.way || 'foot'], ...(this.dark && !['swim', 'float'].includes(this.way) ? [['lamp', 'Lantern']] : [])].map(([a, t]) => `${this.key(a)}<span>${t}${a === 'crawl' && d !== 'kb' ? ' (hold)' : ''}</span>`).join('');
    $('.go', this.ui).innerHTML = d === 'kb' ? 'Click or press any key to set out' : `Press ${this.key('confirm')} to set out`;
    this.promptKey = this.toolKey = null; this.el.alarm.innerHTML = `<b>!</b><span>${this.key('ride')} Whistle</span>`; this.onDevice?.();
  }

  /** How the hunter is getting about: foot, swim, climb or ride. */
  going(way, dark) { if (way !== this.way || dark !== this.dark) { this.way = way; this.dark = dark; this.device(); } }
  /** A small arc under which the sun crosses by day and the moon by night. */
  /** sky: the name of the weather while there is any. */
  time(c, sky = '') {
    if (sky !== this.skyT) { this.skyT = sky; if (!this.skyEl) { this.skyEl = document.createElement('b'); this.skyEl.className = 'wx'; $('#mini .tm span', this.ui).after(this.skyEl); } this.skyEl.textContent = sky; }
    const day = c.h >= 6 && c.h < 18, k = ((c.h - (day ? 6 : 18) + 24) % 24) / 12, key = Math.round(k * 90) + (day ? 0 : 1000); if (key === this.timeKey) return; this.timeKey = key; const e = (this.timeEl ||= $('#mini .tm', this.ui)), at = `translate(${(24 - 20 * Math.cos(k * Math.PI)).toFixed(1)} ${(24 - 20 * Math.sin(k * Math.PI)).toFixed(1)})`; e.classList.toggle('night', !day); $('.su', e).setAttribute('transform', at); $('.mo', e).setAttribute('transform', at); if (c.name !== this.timeName) $('span', e).textContent = this.timeName = c.name;
  }

  /** Paints the whole map once: relief shading over biome colours. */
  buildMap(data, trails) {
    const N = 1024, c = (this.mapImg = document.createElement('canvas')); c.width = c.height = N;
    const x = c.getContext('2d'), im = x.createImageData(N, N), { H, normal, biome } = data, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const k = j * 2 * RES + i * 2, q = k * 4, h = H[k], nx = normal[q] / 127.5 - 1, nz = normal[q + 1] / 127.5 - 1, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
      const wx = i * 4 - HALF, wz = j * 4 - HALF, wl = data.waterLevel(wx, wz), li = 0.55 + 0.62 * Math.max(0, -nx * SUN[0] * 0.9 - nz * 0.55 + ny * 0.62);
      let col = mix([176, 178, 118], [212, 190, 118], biome[q + 1] / 255); col = mix(col, [92, 124, 74], (biome[q] / 255) * 0.9); col = mix(col, [186, 172, 148], clamp((0.74 - ny) / 0.16, 0, 1)); col = mix(col, [232, 214, 170], (biome[q + 2] / 255) * 0.8);
      col = col.map((v) => v * li);
      if (h < wl) col = mix([112, 172, 164], [44, 92, 112], clamp((wl - h) / 15, 0, 1));
      im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    x.strokeStyle = 'rgba(120,58,26,.95)'; x.lineWidth = 2.2; x.setLineDash([6, 4]); x.lineJoin = 'round';
    for (const t of trails) { x.beginPath(); t.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] + HALF) / 4, (p[1] + HALF) / 4)); x.stroke(); }
  }

  arrow(x, px, py, yaw, s) { x.save(); x.translate(px, py); x.rotate(-yaw); x.beginPath(); x.moveTo(0, s); x.lineTo(s * 0.68, -s * 0.72); x.lineTo(0, -s * 0.34); x.lineTo(-s * 0.68, -s * 0.72); x.closePath(); x.fillStyle = '#fff4d8'; x.strokeStyle = '#3a1d0c'; x.lineWidth = s * 0.17; x.stroke(); x.fill(); x.restore(); }

  /** Map sign of a giant nest: an egg in a bowl of twigs. */
  nest(x, px, py, s) { x.lineJoin = 'round'; x.strokeStyle = '#2a1206'; x.lineWidth = s * 0.25; x.beginPath(); x.ellipse(px, py - s * 0.25, s * 0.5, s * 0.7, 0, 0, 7); x.fillStyle = '#fbe9bd'; x.stroke(); x.fill(); x.beginPath(); x.moveTo(px - s, py); x.quadraticCurveTo(px, py + s * 0.5, px + s, py); x.quadraticCurveTo(px + s * 0.7, py + s, px, py + s); x.quadraticCurveTo(px - s * 0.7, py + s, px - s, py); x.closePath(); x.fillStyle = '#a8703a'; x.stroke(); x.fill(); }

  /** A pit: crossed bamboo over a dark hole; only the hole while it is being dug; red once something fell in. */
  pit(x, px, py, s, state) { x.beginPath(); x.arc(px, py, s, 0, 7); x.fillStyle = '#2a1408'; x.strokeStyle = state === 'sprung' ? '#7fd8e6' : state === 'set' ? '#ffb04a' : '#b9a27a'; x.lineWidth = s * 0.36; x.fill(); x.stroke(); if (state !== 'set') return; x.lineWidth = s * 0.24; x.beginPath(); for (const k of [-0.34, 0.34]) { const e = Math.sqrt(1 - k * k) * s; x.moveTo(px + k * s, py - e); x.lineTo(px + k * s, py + e); x.moveTo(px - e, py + k * s); x.lineTo(px + e, py + k * s); } x.stroke(); }
  /** A web: spokes and two turns of thread. */
  web(x, px, py, s, state) { x.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a) * s, d = Math.sin(a) * s; x.moveTo(px - c, py - d); x.lineTo(px + c, py + d); } for (const r of [0.5, 0.86]) for (let i = 0; i <= 8; i++) { const a = (i * Math.PI) / 4; x[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * s * r, py + Math.sin(a) * s * r); } x.lineJoin = 'round'; x.strokeStyle = '#2a1408'; x.lineWidth = s * 0.5; x.stroke(); x.strokeStyle = state === 'full' ? '#7fd8e6' : state === 'set' ? '#ffe08a' : '#b9a27a'; x.lineWidth = s * 0.2; x.stroke(); }
  /** A marker: a pin whose tip stands on the spot. */
  pin(x, px, py, s, n) { x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px - s * 0.35, py - s * 0.75, px - s * 0.8, py - s, px - s * 0.8, py - s * 1.55); x.arc(px, py - s * 1.55, s * 0.8, Math.PI, 0); x.bezierCurveTo(px + s * 0.8, py - s, px + s * 0.35, py - s * 0.75, px, py); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = '#2a0810'; x.lineWidth = s * 0.3; x.stroke(); x.fillStyle = PIN; x.fill(); if (n) { x.fillStyle = '#fff'; x.font = `700 ${s * 1.15}px 'Alegreya Sans', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, px, py - s * 1.5); } else { x.beginPath(); x.arc(px, py - s * 1.55, s * 0.32, 0, 7); x.fillStyle = '#fff'; x.fill(); } }
  route(x, pts, w, dash) { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.setLineDash(dash); x.lineCap = 'round'; x.strokeStyle = 'rgba(42,8,16,.75)'; x.lineWidth = w * 1.9; x.stroke(); x.strokeStyle = PIN; x.lineWidth = w; x.stroke(); x.setLineDash([]); x.lineCap = 'butt'; }

  /** marks: the hunter's own markers, next one first. */
  /** wind, and smells: [x, z, metres it carries in still air, colour as r,g,b] of the hunter and of baits. */
  minimap(p, yaw, camYaw, nodes, pet, nests, beast, marks = [], pits = [], wind = null, smells = [], webs = []) {
    const x = this.mctx, R = 190, scale = R / 105, im = 1024 / SIZE;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#2c5c70'; x.fillRect(0, 0, 380, 380);
    x.translate(R, R); x.rotate(camYaw); x.scale(scale, scale);
    x.imageSmoothingEnabled = true; x.drawImage(this.mapImg, (p.x - 160 + HALF) * im, (p.z - 160 + HALF) * im, 320 * im, 320 * im, -160, -160, 320, 320);
    for (const [ox, oz, reach, c] of smells) { if (reach < 0.5 || Math.hypot(ox - p.x, oz - p.z) > 150) continue; x.save(); x.translate(ox - p.x, oz - p.z); x.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, r = reach * wind.stretch(Math.sin(a), Math.cos(a)); x[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } x.closePath(); const g = x.createRadialGradient(0, 0, 0, 0, 0, reach * 1.9); g.addColorStop(0, `rgba(${c},.6)`); g.addColorStop(1, `rgba(${c},.14)`); x.fillStyle = g; x.fill(); x.strokeStyle = `rgba(${c},.95)`; x.lineWidth = 0.9; x.setLineDash([2.2, 2.2]); x.stroke(); x.setLineDash([]); x.restore(); }
    if (marks.length) this.route(x, [[0, 0], ...marks.map(([a, b]) => [a - p.x, b - p.z])], 1.5, [3.5, 4.5]);
    for (const n of nodes) { x.beginPath(); x.arc(n.x - p.x, n.z - p.z, 2.7, 0, 7); x.fillStyle = ITEMS[n.k].color; x.strokeStyle = 'rgba(20,12,5,.9)'; x.lineWidth = 1.1; x.fill(); x.stroke(); }
    for (const o of pits) { const dx = o.x - p.x, dz = o.z - p.z; if (o.state === 'patch' || o.state === 'fill' || Math.hypot(dx, dz) > 100) continue; x.save(); x.translate(dx, dz); x.rotate(-camYaw); this.pit(x, 0, 0, 6, o.state); x.restore(); }
    for (const o of webs) { const dx = o.x - p.x, dz = o.z - p.z; if (o.state === 'torn' || Math.hypot(dx, dz) > 100) continue; x.save(); x.translate(dx, dz); x.rotate(-camYaw); this.web(x, 0, 0, 7.5, o.state); x.restore(); }
    for (const n of nests.list) { const dx = n.x - p.x, dz = n.z - p.z; if (!nests.found.has(n.id) || Math.hypot(dx, dz) > 100) continue; x.save(); x.translate(dx, dz); x.rotate(-camYaw); this.nest(x, 0, 0, 6.5); x.restore(); }
    for (const o of nests.items) { const dx = o.pos.x - p.x, dz = o.pos.z - p.z; if (o.home || o.held || Math.hypot(dx, dz) > 100) continue; x.beginPath(); x.ellipse(dx, dz, 3.4, 4.4, camYaw, 0, 7); x.fillStyle = o.def.color; x.strokeStyle = '#1b0e05'; x.lineWidth = 1.5; x.fill(); x.stroke(); }
    if (beast?.known && beast.active) { const dx = beast.pos.x - p.x, dz = beast.pos.z - p.z; if (Math.hypot(dx, dz) < 104) { const c = { asleep: '#9fb4c8', calm: '#f3e6c4', wary: '#ffc23c', angry: '#ff4a2a', trapped: '#7fd8e6' }[beast.mood], a = Math.PI / 2 - beast.yaw - beast.look * 0.8, blind = beast.sp.blind; if (blind && beast.ripT > 0) { const k = beast.ripT; x.beginPath(); x.arc(0, 0, beast.ripple * (1 - 0.35 * k * k), 0, 7); x.strokeStyle = `rgba(255,190,90,${0.95 * k})`; x.lineWidth = 2; x.stroke(); x.fillStyle = `rgba(255,190,90,${0.13 * k})`; x.fill(); } if (!blind && beast.mood !== 'asleep') { x.beginPath(); x.moveTo(dx, dz); x.arc(dx, dz, 42, a - 0.95, a + 0.95); x.closePath(); x.globalAlpha = 0.2; x.fillStyle = c; x.fill(); x.globalAlpha = 1; } x.save(); x.translate(dx, dz); x.rotate(-beast.front); x.beginPath(); if (blind) { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, r = i % 2 ? 5 : 7.6; x.lineTo(Math.sin(a) * r * 1.1, Math.cos(a) * r * 0.9); } x.closePath(); x.moveTo(6.4, 10.5); x.arc(4, 10.5, 2.4, 0, 7); x.moveTo(-1.6, 10.5); x.arc(-4, 10.5, 2.4, 0, 7); } else for (const [u, v] of [[0, 9], [4.5, 2], [7.5, -6], [3, -3], [0, -8], [-3, -3], [-7.5, -6], [-4.5, 2]]) x.lineTo(u, v); x.closePath(); x.fillStyle = c; x.strokeStyle = '#22100a'; x.lineWidth = 1.8; x.stroke(); x.fill(); x.restore(); } }
    if (pet?.noise) { const k = (performance.now() / 1700) % 1; x.beginPath(); x.arc(pet.pos.x - p.x, pet.pos.z - p.z, 4 + k * pet.noise, 0, 7); x.strokeStyle = `rgba(255,214,120,${0.9 * (1 - k)})`; x.lineWidth = 2; x.stroke(); }
    if (pet && !pet.rider) { const dx = pet.pos.x - p.x, dz = pet.pos.z - p.z, k = Math.min(1, 92 / Math.max(1, Math.hypot(dx, dz))); x.beginPath(); x.arc(dx * k, dz * k, 4.4, 0, 7); x.fillStyle = pet.down || pet.chased ? '#ff5a38' : pet.wound > 0 ? '#ffb648' : '#a6e04f'; x.strokeStyle = '#21350d'; x.lineWidth = 1.8; x.fill(); x.stroke(); }
    for (const [o, k] of [[CAMP, 'camp'], [TOWN, 'town'], [HOME, 'home']]) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (k === 'camp' && d > 105) continue; const q = Math.min(1, 92 / Math.max(d, 1)); x.save(); x.translate(dx * q, dz * q); x.rotate(-camYaw); this.sign(x, 0, 0, k === 'camp' ? 5.5 : 6, k); x.restore(); } // village and home always show at the rim
    for (let i = marks.length - 1; i >= 0; i--) { const dx = marks[i][0] - p.x, dz = marks[i][1] - p.z, d = Math.hypot(dx, dz); if (i && d > 100) continue; const q = Math.min(1, 90 / Math.max(d, 1)); x.save(); x.translate(dx * q, dz * q); x.rotate(-camYaw); this.pin(x, 0, d > 90 ? 5 : 0, 6.2, marks.length > 1 ? i + 1 : 0); x.restore(); }
    if (wind) this.breeze(x, wind);
    x.save(); x.rotate(-camYaw); const nx = Math.sin(camYaw) * 94, ny = -Math.cos(camYaw) * 94; x.fillStyle = '#fff4d8'; x.strokeStyle = '#1b140c'; x.lineWidth = 3; x.font = '700 15px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('N', nx, ny); x.fillText('N', nx, ny); x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0); this.arrow(x, R, R, yaw - camYaw + 0, 15);
  }

  /** Three chevrons that come in over the rim where the wind comes from and drift the way it blows. */
  breeze(x, w) {
    const t = (performance.now() / (2600 - 1500 * w.s)) % 1; x.save(); x.rotate(-w.a); x.lineCap = x.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { const q = (i + t) / 3, y = -99 + 30 * q, s = 5.2 + 1.6 * w.s; x.beginPath(); x.moveTo(-s, y - s * 0.75); x.lineTo(0, y); x.lineTo(s, y - s * 0.75); x.globalAlpha = Math.sin(Math.PI * q); x.strokeStyle = 'rgba(12,26,34,.8)'; x.lineWidth = 4.6; x.stroke(); x.strokeStyle = '#eafbff'; x.lineWidth = 2.3; x.stroke(); }
    x.restore();
  }
  /** How far off the hunter can be seen, in metres, or felt by a creature that is blind; null hides it. good: 1 well hidden, -1 standing out. */
  /** pet: [name, metres] if its steps give it away from farther off than it is worth. */
  trace(m, good = 0, feel = false, pet = null) { const k = m === null ? '' : `${Math.round(m)} ${good} ${feel} ${pet}`; if (k === this.traceK) return; this.traceK = k; this.show('trace', m !== null); if (m === null) return; this.el.trace.className = `${good > 0 ? 'good' : good < 0 ? 'bad' : ''}${feel ? ' feel' : ''}`; const t = this.el.trace.lastChild; t.textContent = feel ? (m < 0.5 ? 'Not felt' : `Felt from ${Math.round(m)} m`) : `Seen from ${Math.round(m)} m`; if (pet) { const s = document.createElement('small'); s.textContent = `${pet[0]} heard from ${pet[1]} m`; t.append(s); } }
  /** The sign over a guardian: an eye, or rings in the ground for one that is blind. */
  sense(blind) { this.blind = blind; this.el.watch.classList.toggle('blind', blind); }

  /** Map signs: a gabled house for the village, one with a chimney in teal for home, a tent for the camp. */
  sign(x, px, py, s, k) { const house = k !== 'camp', own = k === 'home'; x.beginPath(); if (own) { for (const [a, b] of [[0, -1.15], [0.45, -0.74], [0.45, -1.1], [0.8, -1.1], [0.8, -0.42], [1.15, -0.1], [0.75, -0.1], [0.75, 0.9], [0.25, 0.9], [0.25, 0.25], [-0.25, 0.25], [-0.25, 0.9], [-0.75, 0.9], [-0.75, -0.1], [-1.15, -0.1]]) x.lineTo(px + a * s, py + b * s); } else if (house) { for (const [a, b] of [[0, -1.15], [1.15, -0.1], [0.75, -0.1], [0.75, 0.9], [-0.75, 0.9], [-0.75, -0.1], [-1.15, -0.1]]) x.lineTo(px + a * s, py + b * s); } else for (const [a, b] of [[0, -1], [1, 0.8], [-1, 0.8]]) x.lineTo(px + a * s, py + b * s); x.closePath(); x.fillStyle = own ? '#4fd0c0' : house ? '#f0b93c' : '#d86f2c'; x.strokeStyle = '#2a1206'; x.lineWidth = s * 0.25; x.lineJoin = 'round'; x.stroke(); x.fill(); }

  /** Where a point of the map canvas lies in the world. */
  mapAt(e) { const cv = e.target, s = (PLAY * 2 + 60) / cv.clientWidth, f = (v) => clamp(v * s - PLAY - 30, -PLAY, PLAY); return [f(e.offsetX), f(e.offsetY)]; }
  /** marks: the hunter's markers in order; cur: where the cursor is. */
  /** grow: what grows where, { id: the one picked or '', nodes, inv, mapped: those whose areas are known, pick }. */
  drawMap(p, yaw, seen, nests, marks, cur, pits = [], webs = [], grow) {
    const cv = $('#map canvas', this.ui), out = cv.getContext('2d'), W = cv.width, s = W / (PLAY * 2 + 60), P = (v) => (v + PLAY + 30) * s, im = 1024 / SIZE, shown = grow.mapped.has(grow.id) ? grow.id : '', key = `${seen.size}|${nests.found.size}|${shown}`; this.drawGrows(grow);
    if (this.sheetKey !== key) { this.sheetKey = key; const c = (this.sheet ||= document.createElement('canvas')); c.width = c.height = W; this.drawSheet(c.getContext('2d'), W, P, im, seen, nests, { id: shown, nodes: grow.nodes }); }
    out.drawImage(this.sheet, 0, 0); if (marks.length) this.route(out, [[P(p.x), P(p.z)], ...marks.map(([a, b]) => [P(a), P(b)])], 4.5, [10, 13]);
    for (const o of pits) if (o.state !== 'patch' && o.state !== 'fill') this.pit(out, P(o.x), P(o.z), 15, o.state); for (const o of webs) if (o.state !== 'torn') this.web(out, P(o.x), P(o.z), 17, o.state); this.arrow(out, P(p.x), P(p.z), yaw, 24); marks.forEach(([a, b], i) => this.pin(out, P(a), P(b), 17, i + 1));
    const on = this.near(marks, cur); if (cur) { const [a, b] = [P(cur[0]), P(cur[1])]; for (const [c, w] of [['rgba(30,10,8,.8)', 8], [on >= 0 ? '#ffd2d8' : '#fff4d8', 3.6]]) { out.strokeStyle = c; out.lineWidth = w; out.beginPath(); out.arc(a, b, on >= 0 ? 30 : 19, 0, 7); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { out.moveTo(a + u * 12, b + v * 12); out.lineTo(a + u * 30, b + v * 30); } out.stroke(); } }
    const ft = `<span>${this.key('confirm')} ${on >= 0 ? 'Remove this marker' : marks.length ? 'Add to the route' : 'Place a marker'}</span>${marks.length ? `<span>${this.key('feed')} Clear markers</span>` : ''}<span>${this.key('prev')}${this.key('next')} What grows where</span><span>${this.key('back')} Close</span><span>${seen.size} of ${Object.keys(REGIONS).length} places discovered, ${nests.found.size} of ${nests.list.length} nests</span>`; if (ft !== this.mapFt) { this.mapFt = ft; $('#map .ft', this.ui).innerHTML = ft; }
  }
  /** The list beside the map: pick something to see where it grows, pick it again to hide the areas. */
  drawGrows({ id, inv, mapped, pick }) {
    const key = id + '|' + GROWS.map((i) => +(i.id in inv) + 2 * mapped.has(i.id)).join(''); if (key === this.growKey) return; this.growKey = key; const root = $('#map .grows', this.ui), it = ITEM[id], on = mapped.has(id), have = on || id in inv;
    root.innerHTML = `<div class="herbs">${GROWS.map((i) => `<div class="slot on ${mapped.has(i.id) ? '' : 'no'} ${i.id === id ? 'sel' : ''}" data-i="${i.id}"><img src="${this.icons[i.id]}" alt=""></div>`).join('')}</div>${it ? `<h3>${have ? it.name : 'Not found yet'}</h3><p>${on ? it.where : 'Gather it once, or help somebody in the village who asks for it, and its areas show here.'}</p>` : `<h3>What grows where</h3><p>${mapped.size ? 'Pick something to see its areas.' : 'The areas of what you gather show here. People in the village know some, too.'}</p>`}`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = (ev) => { ev.stopPropagation(); pick(e.dataset.i === id ? '' : e.dataset.i); }));
  }
  /** The marker under the cursor, or -1. */
  near(marks, q) { let best = -1, bd = 62; if (q) marks.forEach(([a, b], i) => { const d = Math.hypot(a - q[0], b - 32 - q[1]); if (d < bd) { bd = d; best = i; } }); return best; }
  /** The printed part of the map: land, names, nests and houses. */
  drawSheet(x, W, P, im, seen, nests, grow) {
    x.drawImage(this.mapImg, (HALF - PLAY - 30) * im, (HALF - PLAY - 30) * im, (PLAY * 2 + 60) * im, (PLAY * 2 + 60) * im, 0, 0, W, W);
    const g = x.createRadialGradient(W / 2, W / 2, W * 0.38, W / 2, W / 2, W * 0.75); g.addColorStop(0, 'rgba(60,36,12,0)'); g.addColorStop(1, 'rgba(45,26,8,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, W); if (grow.id) paintGrowth(x, W, grow.nodes, grow.id);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const k in LABELS) { const on = seen.has(k); x.font = `700 ${on ? 30 : 26}px Cinzel, serif`; x.lineWidth = 7; x.strokeStyle = 'rgba(24,15,6,.82)'; x.fillStyle = on ? '#fff1d0' : 'rgba(255,241,208,.6)'; const t = on ? REGIONS[k][0] : '?', [a, b] = LABELS[k]; x.strokeText(t, P(a), P(b)); x.fillText(t, P(a), P(b)); }
    for (const n of nests.list) if (nests.found.has(n.id)) this.nest(x, P(n.x), P(n.z), 15);
    this.sign(x, P(CAMP.x), P(CAMP.z), 17, 'camp'); this.sign(x, P(TOWN.x), P(TOWN.z), 17, 'town'); this.sign(x, P(HOME.x), P(HOME.z), 17, 'home');
  }
  /** The pet has frozen in front of a charge: a whistle saves it. */
  alarm(pos) { this.show('alarm', !!pos); if (!pos) return; const x = clamp(pos.ok ? pos.x : innerWidth - pos.x, 90, innerWidth - 90), y = clamp(pos.ok ? pos.y : innerHeight, 110, innerHeight - 110); this.el.alarm.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
  /** The next marker out in the world, or null while it is off the screen. */
  mark(pos, t) { this.show('mark', !!pos); if (!pos) return; const e = this.el.mark; e.style.transform = `translate(${pos.x}px,${pos.y}px) translate(-50%,-100%)`; if (t !== this.markT) { this.markT = t; e.lastChild.textContent = t; } }

  vitals({ stamina, maxStamina, tired, food, air, under, fresh }) {
    this.show('air', under > 0.5 || air < 99); (this.airFill ||= $('.air i', this.ui)).style.transform = `scaleX(${air / 100})`; if (this.airLow !== (air < 28) || this.airNew !== fresh) { this.airLow = air < 28; this.airNew = fresh; this.airFill.parentNode.className = `bar air ${this.airLow ? 'low' : ''} ${fresh ? 'fresh' : ''}`; } const gone = under > 0.5 ? Math.max(0, 1 - air / 28) : 0; if (gone !== this.gone) { this.gone = gone; this.el.hud.style.boxShadow = gone ? `inset 0 0 ${18 + gone * 20}vmin rgba(0,10,22,${0.35 + gone * 0.55})` : ''; }
    this.fill.style.transform = `scaleX(${stamina / 100})`; this.bar.classList.toggle('low', tired); this.cap.style.width = `${100 - maxStamina}%`;
    this.foodFill.style.transform = `scaleX(${food / 100})`; this.foodBar.classList.toggle('low', food < 15);
  }
  /** Small bars for the pet while it is ridden, in danger or injured. The hatched part only comes back once the wound heals. */
  /** What a meal or a brew still does, and for how long. list: id -> { t, T } in seconds. */
  boons(list) { const key = [...list].map(([k, o]) => k + (o.t > 90 ? Math.ceil(o.t / 60) + 'm' : Math.ceil(o.t / 5) * 5)).join(); if (key === this.boonKey) return; this.boonKey = key; $('#boons', this.ui).innerHTML = [...list].map(([k, o]) => { const b = BOONS[k]; return `<span style="--c:${b.color}" class="${o.t < 20 ? 'low' : ''}"><svg viewBox="0 0 24 24" fill="currentColor">${b.icon}</svg>${b.name}<small>${o.t > 90 ? `${Math.ceil(o.t / 60)} min` : `${Math.ceil(o.t / 5) * 5} s`}</small></span>`; }).join(''); }
  steed(pet) {
    const on = !!pet && (!!pet.rider || (!pet.home && (!!pet.chased || pet.down || pet.wound > 0 || pet.safe < 8))); if (on !== this.steedOn) { this.steedOn = on; this.show('steed', on); } if (!on) return; const e = this.el.steed, [hp, fd] = e.querySelectorAll('.bar'), h = pet.health / pet.maxHealth, t = pet.down ? 'cannot get up' : pet.chased ? 'is being chased' : pet.wound > 0 ? (pet.dressed ? 'is healing' : 'is injured') : ''; if (t !== this.steedT || e.firstChild.dataset.n !== pet.name) { this.steedT = t; e.firstChild.dataset.n = pet.name; e.firstChild.innerHTML = `${pet.name}${t ? `<small>${t}</small>` : ''}`; } hp.lastChild.style.width = `${100 - (100 * pet.cap) / pet.maxHealth}%`; hp.firstChild.style.transform = `scaleX(${h})`; fd.firstChild.style.transform = `scaleX(${pet.food / 100})`; hp.classList.toggle('low', h < 0.25); fd.classList.toggle('low', pet.food < 15); }
  /** The four orders, laid out like the d-pad. cur: what the pet is doing now, null hides it. */
  orders(name, cur) {
    this.show('orders', !!cur); if (!cur) return; const at = { follow: 1, stay: 2, wander: 3, lure: 4 }, note = { follow: 'At your heel', stay: 'Wait here', wander: 'Roam nearby', lure: 'Loud, and risky' };
    this.el.orders.innerHTML = `<b>${name}</b>` + Object.entries(at).map(([k, i]) => `<div class="o${i} ${k === cur ? 'cur' : ''}" data-o="${k}">${this.key('order' + i)}<span>${ORDERS[k][1]}<small>${note[k]}</small></span></div>`).join('');
  }
  /** One line under the purse while the pet is off doing something. */
  doing(t) { if (t === this.doingT) return; this.doingT = t; this.show('order', !!t); this.el.order.textContent = t; }
  /** The tool at hand, or the big find in both arms (load: its name). bar: every kind in stock, { k, n, icon }, in order; hand: the one at hand. While aiming all of them are shown, otherwise only its neighbours. */
  tool(icon, n, aiming, load = '', verb = '', { name = '', go = '', bar = [], hand = '' } = {}) {
    const more = !load && bar.length > 1, swap = more && (aiming || this.input.device === 'kb'), k = `${icon ? n : 0}|${aiming}|${load}|${verb}|${name}|${go}|${bar.map((b) => b.k + b.n + b.icon.length)}|${hand}|${this.input.device}`; if (k === this.toolKey && icon === this.toolIcon) return; this.toolKey = k; this.toolIcon = icon; this.show('tool', !!icon); this.el.tool.classList.toggle('aim', aiming); if (!icon) return;
    const [img, b, s, row] = this.el.tool.children; const few = aiming ? bar.length : 7, from = clamp(bar.findIndex((q) => q.k === hand) - 3, 0, Math.max(0, bar.length - few)), rest = bar.length - few; row.classList.toggle('all', aiming); row.innerHTML = more ? bar.slice(from, from + few).map((q) => `<i class="${q.k === hand ? 'on' : ''}"><img src="${q.icon}" alt=""><u>${q.n}</u></i>`).join('') + (rest > 0 ? `<em>+${rest}</em>` : '') + (swap ? this.key('swap') : '') : ''; img.src = icon; b.textContent = n; b.style.display = load ? 'none' : ''; s.innerHTML = load ? `${load} &ensp;${this.key('gather')} ${verb}` : (aiming ? `${go} &ensp;${this.key('dodge')} Cancel` : `${this.key('aim')} ${name}`);
  }
  /** Coming home: what the trip was worth. */
  trip(t, pet, from) {
    const km = t.dist >= 1000 ? `${(t.dist / 1000).toFixed(1)} km` : `${Math.round(t.dist / 10) * 10} m`, up = pet.growth - from;
    this.el.trip.innerHTML = `<h3>Home from the wild</h3><dl><dd>${km}</dd><dd>${t.finds}</dd><dd>${t.places.length}</dd><dt>travelled</dt><dt>finds</dt><dt>${t.places.length === 1 ? 'place' : 'places'}</dt></dl><p>${up > 0.0005 ? `${pet.name} grew ${(up * 100).toFixed(1)}%${t.hurt ? ', less for the fall' : ''}` : `${pet.name} is fully grown`}</p><div class="bar grow"><i style="transform:scaleX(${from})"></i></div>`;
    clearTimeout(this.tr); setTimeout(() => this.show('trip', true), 700); setTimeout(() => { const i = $('.bar i', this.el.trip); if (i) i.style.transform = `scaleX(${pet.growth})`; }, 1500); this.tr = setTimeout(() => this.show('trip', false), 8000);
  }
  /** Money; the figure rolls to its new value and glows when it changes. */
  purse(n) {
    if (this.cash === undefined) this.cash = n; else if (this.cash !== n) { const d = n - this.cash; this.cash += Math.sign(d) * Math.max(1, Math.floor(Math.abs(d) * 0.16)); } else if (this.cashShown === n) return;
    this.cashShown = this.cash; const t = this.cash.toLocaleString('en'); this.el.purse.lastChild.textContent = t; const m = $('#market .cash b', this.ui); if (m) { m.textContent = t; m.parentNode.classList.toggle('roll', this.cash !== n); }
  }
  /** A market stall: its goods and your finds in one grid. */
  /** load: the big find on the pet, { name, icon, pay }, or nothing. */
  drawMarket(key, market, inv, pet, cap, money, shown, sel, pick, act, load) {
    const s = STALLS[key], big = load && sel >= ITEMS.length, it = ITEMS[sel] || ITEMS[0], root = $('#market .sheet', this.ui), mine = (i) => (inv[i.id] || 0) + (pet?.inv[i.id] || 0), n = mine(it), left = market.stock(key, it), pay = market.pays(key, it), cost = market.charges(it), known = (i) => i.id in inv || mine(i) > 0 || s.deals(i), want = (i) => market.wanted.includes(i.id), tot = Object.values(inv).reduce((a, b) => a + b, 0), space = tot < cap || (pet?.tacked && pet.room > 0);
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, c = (v) => `<span class="sum">${COIN}${v}</span>`, why = left < 1 ? (s.deals(it) ? 'Sold out' : 'Not sold here') : money < cost ? `Not enough for ${c(cost)}` : !space ? 'No room to carry it' : '';
    root.innerHTML = `<h2>${s.name}<span class="cash">${COIN}<b>${(this.cash ?? money).toLocaleString('en')}</b></span></h2>
      <div><div id="grid">${shown.filter((k) => ITEMS[k]).map((k) => [ITEMS[k], k]).map(([i, k]) => `<div class="slot on ${k === sel ? 'sel' : ''} ${s.deals(i) ? 'own' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${want(i) ? '<em>Wanted</em>' : ''}${market.stock(key, i) ? `<u>${market.stock(key, i)}</u>` : ''}${mine(i) ? `<i>${mine(i)}</i>` : ''}</div>`).join('')}${load ? `<div class="slot on ${big ? 'sel' : ''}" data-i="${ITEMS.length}"><img src="${load.icon}" alt=""><i>1</i></div>` : ''}${shown.length ? '' : '<p class="none">Sold out, and you carry nothing to sell.</p>'}</div><p class="legend"><u>For sale here</u><i>You carry (basket ${tot} / ${cap})</i></p></div>
      ${big ? `<div id="deal"><img src="${load.icon}" alt=""><h3>${load.name}</h3><dl><dt>They pay</dt><dd>${c(load.pay)}</dd></dl><p>On ${pet.name}'s back. It is untied for you when you sell it.</p>${btn('confirm', `Sell it ${c('+' + load.pay)}`, true)}</div>` : `<div id="deal"><img src="${this.icons[it.id]}" alt="" style="${known(it) ? '' : 'filter:brightness(0) opacity(.45)'}"><h3>${known(it) ? it.name : 'Not found yet'}</h3><dl><dt>They pay</dt><dd>${c(pay)}</dd><dt>They ask</dt><dd>${s.deals(it) ? c(cost) : 'Not sold here'}</dd></dl>
        <p>${[want(it) ? 'In demand, pays half as much again.' : '', market.night ? 'Night market: every stall pays its better price for anything.' : s.deals(it) ? `${s.name === 'Potter' || s.name === 'Weaver' ? 'The ' + s.name.toLowerCase() : 'This stall'} pays extra for ${s.trade}.` : ''].filter(Boolean).join(' ')}</p>
        ${btn('confirm', `Sell one ${n ? c('+' + pay) : ''}`, n > 0)}${btn('feed', `Sell all ${n || ''} ${n ? c('+' + (pay * n).toLocaleString('en')) : ''}`, n > 0)}${btn('take', why || `Buy one ${c('\u2212' + cost)}`, !why)}</div>`}
      <div class="ft"><span>${this.key('back')} Close</span><span>Wanted now: ${market.wanted.map((id) => (known(ITEM[id]) ? ITEM[id].name : 'something you have not found')).join(', ')}</span><span>New goods in ${market.minutes} min</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  noticeIcon(q) { return q.kind === 'fetch' ? this.icons[q.item] : q.kind === 'big' ? this.bigIcons[q.big] : this.icons[{ survey: 'map', watch: 'watch', trap: 'pit' }[q.kind]]; }
  /** The requests taken on, under the bars: [{ id, icon, have, n, name, ready, left }]. */
  quests(l) {
    const k = l.map((q) => `${q.id} ${q.have} ${q.ready} ${q.left}`).join('|'); if (k === this.questK) return; this.questK = k;
    this.el.quests.innerHTML = l.map((q) => `<div class="${q.ready ? 'ok' : ''}"><img src="${q.icon}" alt=""><span>${q.n ? `<b>${q.have} / ${q.n}</b> ` : ''}${q.name}</span><small>${q.ready ? 'To the board, ' : ''}${q.left}</small></div>`).join('');
  }
  /** The notice board: requests taken on first, then what else hangs there. state(q) gives { have, ready, left }. */
  drawBoard(asked, sel, state, pick, act, money) {
    const mine = asked.mine, open = asked.open, l = [...mine, ...open], q = l[sel], root = $('#board .sheet', this.ui), r = asked.rank, next = RANKS[r + 1], btn = (a, label, on, c = '') => `<button class="eat on ${c}" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, coin = (v) => `<span class="sum">${COIN}${v}</span>`;
    const card = (o, i) => { const s = state(o), own = i < mine.length; return `<button class="note on ${i === sel ? 'sel' : ''} ${own && s.ready ? 'ok' : ''}" data-i="${i}"><img src="${this.noticeIcon(o)}" alt=""><b>${o.goal}</b><small>${own ? (s.ready ? 'Ready to hand in' : `${s.left} left`) : o.who}</small>${coin(asked.pays(o))}</button>`; };
    let body = '<p class="none">Nothing hangs here any more. New requests come at sunrise.</p>'; if (q) { const s = state(q), own = sel < mine.length, full = mine.length >= asked.limit, done = Math.min(s.have, q.n);
      body = `<div class="paper"><img src="${this.noticeIcon(q)}" alt=""><h3>${q.goal}</h3><p class="say">${q.text}</p><p class="who">${q.who}</p><dl><dt>Where</dt><dd>${q.hint}${q.kind === 'fetch' ? (s.known ? '. The areas are on your map' : '. Take it on to get the areas on your map') : ''}</dd><dt>Time</dt><dd>${own ? `${s.left} left` : `About ${s.left}`}</dd>${q.kind === 'fetch' || (own && q.kind === 'watch') ? `<dt>${q.kind === 'watch' ? 'Watched' : 'You carry'}</dt><dd>${Math.floor(done)} of ${q.n}${q.kind === 'watch' ? ' seconds' : ''}</dd>` : ''}<dt>Reward</dt><dd>${coin(asked.pays(q))}<i>${'\u2605'.repeat(q.pts)}</i></dd></dl></div>
        ${own ? btn('confirm', s.ready ? (q.kind === 'fetch' || q.kind === 'big' ? 'Hand it over' : 'Report back') : { fetch: 'You do not have enough yet', big: 'You have not brought it yet', survey: 'You have not been there yet', watch: 'You have not watched long enough', trap: 'It has not been in a pit yet' }[q.kind], s.ready) + btn('take', 'Give it up', true, 'low') : btn('confirm', full ? `You already have ${mine.length} requests` : 'Take it on', !full)}`; }
    root.innerHTML = `<h2>Notice board<span class="cash">${COIN}<b>${(this.cash ?? money).toLocaleString('en')}</b></span></h2><div class="list"><h4>Taken on <i>${mine.length} of ${asked.limit}</i></h4>${mine.map(card).join('') || '<p class="none">Nothing yet</p>'}<h4>On the board</h4>${open.map((o, i) => card(o, i + mine.length)).join('') || '<p class="none">New requests come at sunrise</p>'}</div><div class="read">${body}</div>
      <div class="name"><b>${RANKS[r].name}</b><div class="bar"><i style="transform:scaleX(${next ? (asked.pts - RANKS[r].at) / (next.at - RANKS[r].at) : 1})"></i></div><span>${next ? `${next.at - asked.pts} more \u2605 to ${next.name}: ${next.gift[0].toLowerCase() + next.gift.slice(1)}` : 'The village could not think more of you'}</span></div>
      <div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.note').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); $('.note.sel', root)?.scrollIntoView({ block: 'nearest' }); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  fade(on) { this.el.black.classList.toggle('on2', on); }
  setPrompt(node, item, pos, key = 'gather') {
    this.show('prompt', !!node); if (!node) { this.promptKey = null; return; }
    const k = node.id + '|' + this.input.device + '|' + node.left + item.name + item.kind; if (k !== this.promptKey) { this.promptKey = k; this.el.prompt.innerHTML = `${key ? this.key(key) : ''}<span>${item.name}</span><small>${item.kind}</small>`; }
    this.el.prompt.style.transform = `translate(${pos.x}px,${pos.y}px) translate(-50%,-100%)`;
  }
  /** k: 0..1 round the ring; spot: { a, w, s } the part where pressing again pays off, and how that went. */
  setRing(item, k, pos, spot) { this.show('ring', !!item); if (!item) return; if (this.ringId !== item.id) { this.ringId = item.id; $('#ring img', this.ui).src = this.icons[item.id]; } this.arc.style.strokeDashoffset = 188.5 * (1 - k); const sp = (this.spotEl ||= $('#ring .sp', this.ui)), hd = (this.headEl ||= $('#ring .hd', this.ui)); hd.style.transform = `rotate(${k * 360}deg)`; if (spot) { const key = `${spot.a.toFixed(3)}${spot.s}`; if (key !== this.spotKey) { this.spotKey = key; sp.style.strokeDasharray = `${188.5 * spot.w} 188.5`; sp.style.transform = `rotate(${spot.a * 360}deg)`; this.el.ring.className = spot.s; } } else if (this.spotKey !== '-') { this.spotKey = '-'; sp.style.strokeDasharray = '0 188.5'; this.el.ring.className = ''; } this.el.ring.style.transform = `translate(${pos.x}px,${pos.y}px)`; }
  got(item, n, total, first) {
    const d = document.createElement('div'); d.className = 'got'; d.style.setProperty('--c', item.color); d.innerHTML = `<img src="${this.icons[item.id]}" alt=""><div>${first ? '<em>New find</em>' : ''}<b>${item.name}</b> <span>\u00d7${n}</span></div><em>${total}</em>`;
    this.el.feed.append(d); while (this.el.feed.children.length > 4) this.el.feed.firstChild.remove(); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 3800);
  }
  region(k, first) { this.rg.textContent = REGIONS[k][0]; if (!first) return; $('h2', this.el.place).textContent = REGIONS[k][0]; $('p', this.el.place).textContent = REGIONS[k][1]; this.show('place', true); clearTimeout(this.pt); this.pt = setTimeout(() => this.show('place', false), 3600); }
  toast(t, ms = 2300) { this.el.toast.textContent = t; this.show('toast', true); clearTimeout(this.tt); this.tt = setTimeout(() => this.show('toast', false), ms); }
  /** The eye over a great beast: shut while it sleeps, filling as it grows suspicious, red once it hunts. Sticks to the screen's edge. */
  watch(mood, aware, pos, t = '') {
    if (mood !== this.watchOn) { this.watchOn = mood; this.show('watch', !!mood); if (mood) this.el.watch.className = `${mood}${this.blind ? ' blind' : ''}`; } if (!mood) return; const e = this.el.watch, W = innerWidth, H = innerHeight; let { x, y } = pos; if (!pos.ok) { x = W - x; y = H; }
    const m = Math.max(50, t.length * 4.3 + 14), out = !pos.ok || x < 50 || x > W - 50 || y < 60 || y > H - 90; x = clamp(x, m, W - m); y = clamp(y, 60, H - 90); e.classList.toggle('out', out); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; const r = (this.wr ||= $('#wc rect', this.ui)); r.setAttribute('y', 30 - 30 * (mood === 'angry' ? 1 : aware)); if (t !== this.watchT) { this.watchT = t; e.lastChild.textContent = t; }
  }

  tabs(on, pet) { return `<span class="tabs">${this.key('prev')}<a class="on ${on === 'pouch' ? 'cur' : ''}" data-m="pouch">Pouch</a><a class="on ${on === 'kit' ? 'cur' : ''}" data-m="kit">Kit</a><a class="on ${on === 'pet' ? 'cur' : ''}" data-m="pet">${pet}</a><a class="on ${on === 'craft' ? 'cur' : ''}" data-m="craft">Craft</a>${this.key('next')}</span>`; }
  hookTabs(root) { root.querySelectorAll('.tabs a').forEach((e) => (e.onclick = () => this.onTab(e.dataset.m))); }
  /** How many slots the grid of a screen has side by side; that depends on the window. */
  cols(menu) { const g = $(`#${menu} #grid`, this.ui); return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 1; }
  /** shown, here and below: the places in ITEMS that have a slot, which is only what there is. */
  drawPet(pet, inv, cap, shown, sel, here, pick, act) {
    const it = ITEMS[sel], root = $('#pet .sheet', this.ui), mine = inv[it.id] || 0, its = pet.inv[it.id] || 0, any = mine + its > 0, tot = Object.values(inv).reduce((a, b) => a + b, 0), pct = (v) => `<i style="transform:scaleX(${v})"></i>`, hp = pet.health / pet.maxHealth, mins = (s) => `${Math.max(1, Math.round(s / 60))} min`, like = it.kind === pet.sp.likes;
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, can = { confirm: here && mine > 0 && pet.room > 0, take: here && its > 0 && tot < cap, feed: here && it.food > 0 && mine + its > 0 && pet.food <= 99 };
    root.innerHTML = `<h2>${this.tabs('pet', pet.name)}</h2><div id="beast"><img src="${pet.icon}" alt=""><p>${pet.stage} ${pet.sp.name}${pet.down ? '. Cannot get up' : pet.wound > 0 && here ? `. Injured ${(pet.sp.limbs || LEGS)[pet.leg]}` : here ? '' : pet.home ? '. Resting at home' : '. Too far away'}</p>
      <dl><dt>Health</dt><dd><div class="bar hp ${hp < 0.25 ? 'low' : ''}">${pct(hp)}<s style="width:${100 - (100 * pet.cap) / pet.maxHealth}%"></s></div><b>${Math.round(pet.health)} / ${pet.maxHealth}</b></dd><dt>Food</dt><dd><div class="bar food ${pet.food < 15 ? 'low' : ''}">${pct(pet.food / 100)}</div><b>${Math.round(pet.food)} / 100</b></dd><dt>Speed</dt><dd><div class="bar">${pct(Math.min(1, (pet.cruise ?? pet.top) / 15))}</div><b>${((pet.cruise ?? pet.top) * 3.6).toFixed(0)} km/h</b></dd><dt>Carrying</dt><dd><div class="bar">${pct(pet.carried / pet.capacity)}</div><b>${pet.carried} / ${pet.capacity}</b></dd><dt>Silence</dt><dd><div class="bar">${pct(clamp(1.08 - pet.loud * 0.62, 0.03, 1))}</div><b>heard ${Math.round(pet.tread(pet.by(pet.sp.trot), false))} m</b></dd><dt>Growth</dt><dd><div class="bar grow">${pct(pet.growth)}</div><b>${Math.floor(pet.growth * 100)}%</b></dd></dl><p class="able">${[pet.sp.can.fly ? (pet.flies ? 'Flies, over water too' : pet.growth < pet.sp.fledge ? 'Cannot fly yet' : 'Cannot fly now') : '', pet.sp.can.dive ? 'Swims and dives' : pet.sp.can.swim ? 'Swims, cannot dive' : 'Cannot swim', pet.sp.rides === false ? 'Cannot be ridden' : '', pet.sp.hauls ? (pet.haul ? `Carries the ${pet.haul.def.name}` : pet.tacked ? 'Carries one egg or scale' : 'Too small for big finds') : ''].filter(Boolean).map((t) => `<b>${t}</b>`).join('')}</p><p class="dim">${pet.haul ? 'With a load like that it is slower and cannot be ridden. ' : ''}${pet.wound > 0 ? `It limps${pet.lame ? (pet.sp.can.fly ? ' and cannot fly' : ' and cannot carry you') : ' and is slower'}. ${pet.dressed ? `The wound is dressed and heals in about ${mins(pet.heals)}.` : `Left alone that takes about ${mins(pet.heals)}. Stand beside it with 2 herbs and 1 climbing vine to dress the wound, or rest at home.`}` : `Favourite food: ${pet.sp.likes.toLowerCase()}s. ${pet.growth < 1 ? 'Grows with time while it is fed, and with every expedition you bring it home from. ' : ''}${pet.hush < 0.95 ? 'Sneak with it at your side and it learns to tread softly.' : 'It has learned to tread softly.'}`}</p></div>
      <div id="bags"><div id="grid">${shown.map((k) => { const i = ITEMS[k], a = inv[i.id] || 0, b = pet.inv[i.id] || 0; return `<div class="slot on ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${b ? `<u>${b}</u>` : ''}${a ? `<i>${a}</i>` : ''}</div>`; }).join('')}${shown.length ? '' : '<p class="none">Neither of you carries anything.</p>'}</div>
      <p class="legend"><u>${pet.name}'s panniers</u><i>Your basket (${tot} / ${cap})</i></p><div class="acts"><b>${any ? it.name : ''}</b>${btn('confirm', 'Give', can.confirm)}${btn('take', 'Take back', can.take)}${btn('feed', any && it.food ? `Feed +${Math.round(it.food * (like ? 1.5 : 1))}` : 'Feed', can.feed)}</div></div>
      <div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.hookTabs(root);
  }
  /** Storehouse: basket on one side, shelves on the other. */
  drawStore(inv, store, pet, cap, shown, sel, pick, act) {
    const it = ITEMS[sel], root = $('#store .sheet', this.ui), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), mine = inv[it.id] || 0, kept = store[it.id] || 0, tot = sum(inv), all = tot + (pet ? pet.carried : 0);
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`;
    root.innerHTML = `<h2>Warehouse</h2><div id="grid">${shown.map((k) => { const i = ITEMS[k], a = inv[i.id] || 0, b = store[i.id] || 0; return `<div class="slot on ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${b ? `<u>${b}</u>` : ''}${a ? `<i>${a}</i>` : ''}</div>`; }).join('')}${shown.length ? '' : '<p class="none">Nothing is stored here, and your basket is empty.</p>'}</div>
      <p class="legend"><u>Stored here (${sum(store)})</u><i>Your basket (${tot} / ${cap})</i></p><div class="acts"><b>${mine + kept ? it.name : ''}</b>${btn('confirm', 'Store', mine > 0)}${btn('take', 'Take out', kept > 0 && tot < cap)}${btn('feed', 'Store all', all > 0)}</div>
      <p class="dim">${pet ? `Store all also empties ${pet.name}'s panniers.` : 'Everything is safe here until you need it.'}</p><div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  /** Planting: what could go into a garden bed. count: how many are at hand. */
  drawSow(list, shown, sel, count, pick, act) {
    const it = list[sel], root = $('#sow .sheet', this.ui), n = count(it.id), c = cropOf(it);
    root.innerHTML = `<h2>Plant a bed</h2><div id="grid">${shown.map((k) => `<div class="slot on ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[list[k].id]}" alt=""><i>${count(list[k].id)}</i></div>`).join('')}${shown.length ? '' : '<p class="none">You have nothing to plant.</p>'}</div>
      <div id="info">${n ? `<img src="${this.icons[it.id]}" alt=""><h3>${it.name}</h3><p>One goes into the soil and more come out. Watered beds grow almost twice as fast.</p><dl><dt>Ripe after</dt><dd>${c.minutes} min, watered</dd><dt>Bears</dt><dd>${c.lo === c.hi ? c.lo : `${c.lo} to ${c.hi}`}</dd><dt>At hand</dt><dd>${n}</dd></dl><button class="eat on">${this.key('confirm')} Plant one</button>` : '<p>Mushrooms, herbs, berries, vines and grain can grow here.</p>'}</div>
      <div class="ft"><span>${this.key('back')} Close</span><span>Counts your basket, the panniers and the warehouse</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); const btn = $('.eat', root); if (btn) btn.onclick = () => act('confirm');
  }
  /** The shelter: who stays at home and who comes along. meal: what one helping from the stores would be. */
  drawPens(pets, active, sel, meal, pick, act) {
    const p = pets[sel], root = $('#pens .sheet', this.ui), bar = (k, v, low) => `<div class="bar ${k} ${low ? 'low' : ''}"><i style="transform:scaleX(${v})"></i></div>`, btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, along = (q) => q === active && !q.home;
    root.innerHTML = `<h2>Shelter</h2><div id="herd">${pets.map((q, i) => `<div class="pen on ${i === sel ? 'sel' : ''}" data-i="${i}"><img src="${q.icon}" alt=""><div><h3>${q.name}</h3><p>${q.stage} ${q.sp.name}</p><p class="st">${q.down ? 'Badly hurt, resting' : along(q) ? `Travels with you${q.wound > 0 ? ', injured' : ''}` : q.wound > 0 ? `Resting, well again in ${Math.max(1, Math.round(q.heals / 60))} min` : 'At home'}</p><dl><dt>Health</dt><dd>${bar('hp', q.health / q.maxHealth, q.health < q.maxHealth * 0.25)}</dd><dt>Food</dt><dd>${bar('food', q.food / 100, q.food < 15)}</dd><dt>Growth</dt><dd>${bar('grow', q.growth)}</dd></dl></div></div>`).join('')}</div>
      <div class="acts two">${btn('confirm', along(p) ? `Leave ${p.name} at home` : `Take ${p.name} along`, true)}${btn('feed', p.food > 96 ? `${p.name} is full` : meal ? `Feed ${meal.name}` : 'Nothing to feed', p.food <= 96 && !!meal)}</div>
      <p class="dim">Pets at home eat hay, heal quickly and keep growing. Only one that travels with you learns from expeditions.</p><div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.pen').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); $('.pen.sel', root)?.scrollIntoView({ block: 'nearest' }); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  /** The wardrobe. w: what has been made and what is worn; need: [{ id, n, have }] for the row picked; known(id): ever found. */
  drawGear(w, sel, need, money, known, pick, act) {
    const rows = w.rows, r = rows[sel], has = w.has(r), on = w.on(r), fit = r.kind === 'fit' ? r.id : w.fit, bag = r.kind === 'bag' ? r.id : w.bag, strap = r.kind === 'leg', now = effect(w.fit, w.bag, w.leg), next = effect(fit, bag, strap ? !w.leg : w.leg), root = $('#gear .sheet', this.ui), poor = money < r.price, can = has || (!poor && need.every((q) => q.have >= q.n));
    const rack = (kind, t) => `<div><h3>${t}</h3>${rows.map((q, i) => (q.kind !== kind ? '' : `<button class="fit on ${i === sel ? 'sel' : ''} ${w.has(q) ? '' : 'no'}" data-i="${i}">${q.name}<em>${w.on(q) ? (kind === 'bag' ? 'Carried' : 'Worn') : w.has(q) ? '' : `${COIN}${q.price}`}</em></button>`)).join('')}</div>`;
    root.innerHTML = `<h2>Wardrobe<span class="cash">${COIN}<b>${(this.cash ?? money).toLocaleString('en')}</b></span></h2><div class="racks">${rack('fit', 'Clothes')}<div>${rack('bag', 'Baskets')}${rack('leg', 'On the leg')}</div></div><p>${r.text}</p>
      <div class="lands"><span>Blends into</span>${Object.entries(LANDS).filter(([k]) => (next.blend[k] ?? 1) < 0.8).map(([k, t]) => `<b class="${k}">${t}</b>`).join('') || '<em>nothing in particular</em>'}${Object.entries(LANDS).some(([k]) => (next.blend[k] ?? 1) > 1.08) ? `<span>Stands out in</span>${Object.entries(LANDS).filter(([k]) => (next.blend[k] ?? 1) > 1.08).map(([k, t]) => `<b class="bad">${t}</b>`).join('')}` : ''}${SHIELD[fit].some((v) => v < 0.5) ? `<span>Keeps off</span>${['Rain', 'Wind', 'Heat'].filter((t, i) => SHIELD[fit][i] < 0.5).map((t) => `<b>${t}</b>`).join('')}` : ''}</div>
      <dl class="traits">${TRAITS.map(([t, f]) => { const a = f(now, BAGS[w.bag].size), b = f(next, BAGS[bag].size), lo = Math.min(a, b), d = Math.abs(a - b); return `<dt>${t}</dt><dd><div class="bar"><i style="transform:scaleX(${lo})"></i>${d > 0.01 ? `<u class="${b > a ? 'up' : 'down'}" style="left:${lo * 100}%;width:${d * 100}%"></u>` : ''}</div>${t === 'Room' ? `<b>${BAGS[bag].size}</b>` : ''}</dd>`; }).join('')}</dl>
      ${has ? '' : `<div class="parts">${need.map((q) => `<span class="${q.have >= q.n ? '' : 'short'}"><img src="${this.icons[q.id]}" alt="" style="${known(q.id) ? '' : 'filter:brightness(0) opacity(.5)'}"><b>${Math.min(q.have, 99)} / ${q.n}</b><small>${known(q.id) ? ITEM[q.id].name : 'Not found yet'}</small></span>`).join('')}</div>`}
      <button class="eat on" ${can && (!on || strap) ? '' : 'disabled'}>${strap ? `${this.key('confirm')} ${on ? 'Take it off' : 'Strap it on'}` : on ? (r.kind === 'fit' ? 'You are wearing this' : 'You are carrying this') : has ? `${this.key('confirm')} ${r.kind === 'fit' ? 'Put it on' : 'Take it along'}` : !can && poor ? `Not enough money, it costs <span class="sum">${COIN}${r.price}</span>` : !can ? 'You still need the finds above' : `${this.key('confirm')} Have it made <span class="sum">${COIN}${r.price}</span>`}</button>
      <div class="ft"><span>${this.key('back')} Close</span><span>${this.input.device === 'kb' ? 'Turn round: drag or arrow keys' : `${this.key('look')} Turn round`}</span><span>${this.key('feed')} Change your looks</span>${has ? '' : '<span>Counts the warehouse too</span>'}</div>`;
    root.querySelectorAll('.fit').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); $('.eat', root).onclick = act;
  }
  /** Who the hunter is. sel: the row, 0 the name, then PARTS, then the button. grid: the letter picked while a controller writes the name, or null. fresh: the very first time. */
  drawLook(who, sel, grid, fresh, on) {
    const root = $('#look .sheet', this.ui), kb = this.input.device === 'kb', last = PARTS.length + 1, top = root.scrollTop;
    const row = (p, i) => `<div class="pick ${sel === i ? 'sel' : ''}" data-i="${i}"><span>${p.label}</span><div>${Object.entries(p.all).map(([id, o]) => `<button class="${p.dot ? 'dot' : 'chip'} ${who[p.id] === id ? 'cur' : ''}" data-i="${i}" data-id="${id}" ${p.dot ? `style="--c:${p.dot(o)}" aria-label="${o.name}" title="${o.name}"` : ''}>${p.dot ? '' : o.name}</button>`).join('')}${p.dot ? `<em>${p.all[who[p.id]].name}</em>` : ''}</div></div>`;
    root.innerHTML = `<h2>${fresh ? 'Who are you?' : 'Your looks'}</h2><div class="pick ${sel === 0 ? 'sel' : ''}" data-i="0"><span>Name</span><div><input type="text" maxlength="${NAME_MAX * 2}" value="${who.name}" placeholder="Gatherer" spellcheck="false" autocomplete="off" aria-label="Name">${grid === null && !kb && sel === 0 ? `<em>${this.key('confirm')} Write</em>` : ''}</div></div>
      ${grid === null ? `${PARTS.map((p, i) => row(p, i + 1)).join('')}<button class="eat on ${sel === last ? 'sel' : ''}">${sel === last ? this.key('confirm') : ''} ${fresh ? 'Set out' : 'Done'}</button>` : `<div class="abc">${LETTERS.map((c, i) => `<button class="${i === grid ? 'sel' : ''} ${c.length > 1 ? 'wide' : ''}" data-l="${i}">${c}</button>`).join('')}</div>`}
      <div class="ft">${grid === null ? `<span>${this.key('left')}${this.key('right')} Change</span><span>${kb ? 'Turn round: drag or' : ''} ${this.key('prev')}${this.key('next')}${kb ? '' : ' Turn round'}</span><span>${this.key('feed')} Surprise me</span>${fresh ? '' : `<span>${this.key('back')} Leave it as it was</span>`}` : `<span>${this.key('confirm')} Pick</span><span>${this.key('take')} Delete</span><span>${this.key('back')} Done</span>`}</div>`;
    root.scrollTop = top; const field = $('input', root);
    root.querySelectorAll('[data-id]').forEach((e) => (e.onclick = () => on.pick(+e.dataset.i, e.dataset.id))); root.querySelectorAll('[data-l]').forEach((e) => (e.onclick = () => on.letter(+e.dataset.l))); const go = $('.eat', root); if (go) go.onclick = on.done;
    field.oninput = () => on.name(field.value); field.onfocus = () => on.focus(); field.onblur = () => { field.value = who.name; }; field.onkeydown = (e) => { if (['Enter', 'Tab', 'ArrowDown'].includes(e.code) && !e.isComposing) { e.preventDefault(); field.blur(); on.next(); } };
    root.querySelector('.pick.sel')?.scrollIntoView({ block: 'nearest' });
  }
  /** Put the cursor into the name. */
  writeName() { const f = $('#look input', this.ui); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
  /** What a bottle leaves behind for a while. Small ones just do their work. */
  lasts(size, id) { const d = BREWS[id][size], b = d.boon && BOONS[d.boon]; return b ? `<div class="serves" style="--c:${b.color}"><svg viewBox="0 0 24 24" fill="currentColor">${b.icon}</svg><div><b>${b.name}</b> ${d.sec < 90 ? `${d.sec} seconds` : `${Math.round(d.sec / 60)} min`}<br>${b.text}.</div></div>` : ''; }
  /** The kit: what hangs on the hunter's leg, which is shown beside it. c: the place looked at. */
  drawKit(belt, on, sel, c, home, pet, craft, pick, act) {
    const root = $('#kit .sheet', this.ui), G = (a) => this.key(a), cell = (i, k, n) => { const f = k && flask(k); return `<div class="loop on ${f && f.size === 'long' || i > 3 && i < 7 ? 'tall' : ''} ${i === sel ? 'sel' : ''} ${f && n ? '' : 'none'}" data-i="${i}" style="${f ? `--c:${f.color}` : ''}">${f && n ? `<img src="${craft.icon(f.size, f.id)}" alt="">` : ''}${i > 6 && n ? `<i>${n}</i>` : ''}</div>`; };
    const any = c.id && (c.n ?? 1), shelf = c.shelf, free = shelf && belt.free(c.size) >= 0, lone = (t) => `<p class="dim">${t}</p>`;
    root.innerHTML = `<h2>${this.tabs('kit', pet)}</h2>${this.pockets(0, on ? '' : 'hangs at home')}<div class="loops ${on ? '' : 'off'}"><div>${[0, 1, 2, 3].map((i) => cell(i, belt.small[i] && `small-${belt.small[i]}`, 1)).join('')}</div><div>${[0, 1, 2].map((i) => cell(i + 4, belt.long[i] && `long-${belt.long[i]}`, 1)).join('')}</div></div>
      <div class="about">${c.id ? `<h3 style="color:${c.color}">${c.name}</h3><p>${c.text}</p>${this.lasts(c.size, c.id)}` : `<h3>${c.size === 'small' ? 'An empty loop' : 'An empty sleeve'}</h3><p>${c.size === 'small' ? 'Holds a small bottle. Those work at once.' : 'Holds a long bottle. Those last for a while.'} Brew one from mushrooms under Craft.</p>`}</div>
      ${home ? `<h3>On the shelf <em>up to ${SHELF} of each</em></h3><div class="loops shelf">${['small', 'long'].map((s) => FLASKS.map((k, i) => (belt.shelf[k] && flask(k).size === s ? cell(i + 7, k, belt.shelf[k]) : '')).join('')).filter(Boolean).map((h) => `<div>${h}</div>`).join('') || '<p class="dim">No bottles.</p>'}</div>` : ''}
      <div class="acts ${home ? '' : 'one'}">${shelf ? `<button class="eat on" data-a="confirm" ${c.n && free ? '' : 'disabled'}>${!c.n ? 'None of these' : free ? `${G('confirm')} Into the pouch` : 'No room in the pouch'}</button>` : `<button class="eat on" data-a="confirm" ${any && on ? '' : 'disabled'}>${G('confirm')} Drink it</button>${home ? `<button class="eat on" data-a="take" ${any ? '' : 'disabled'}>${G('take')} Put on the shelf</button>` : ''}`}${home ? `<button class="eat on" data-a="feed">${G('feed')} ${on ? 'Take the pouch off' : 'Strap the pouch on'}</button>` : ''}</div>
      ${lone(on ? `The pouch makes you a little slower. ${home ? 'You can leave it here.' : 'You can change it at home.'} Outside, hold ${G('aim')} and press ${G('swap')} to pick a bottle, let go to drink.` : 'Without the pouch you are a little faster and tire later, but you have no bottles with you.')}<div class="ft"><span>${G('back')} Close</span></div>`;
    root.querySelectorAll('[data-i]').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.hookTabs(root);
  }
  /** Which of the two pockets the kit screen shows. */
  pockets(k, more = '') { return `<div class="pockets">${['Leg pouch', 'Ankle pouch'].map((t, i) => `<a class="on ${i === k ? 'cur' : ''}" data-i="${i * 15}">${t}</a>`).join('')}<em>${more}</em></div>`; }
  /** The ankle pouch: a knife, a digging tool and a fire starter. c: the make looked at, need: what it takes. */
  drawAnkle(ankle, sel, c, need, money, known, home, pet, craft, pick, act) {
    const root = $('#kit .sheet', this.ui), G = (a) => this.key(a), has = ankle.has(c.kind, c.id), on = ankle[c.kind] === c.id, poor = money < (c.price || 0), can = has || (!poor && need.every((q) => q.have >= q.n)), list = (a, k) => (a || []).map((t) => `<li class="${k}">${t}</li>`).join('');
    root.innerHTML = `<h2>${this.tabs('kit', pet)}</h2>${this.pockets(1)}<div class="makes">${KINDS.map((k) => `<span>${SORTS[k].name}</span>`).join('')}${Array.from({ length: 9 }, (_, i) => { const q = ankle.at(i), own = ankle.has(q.kind, q.id); return `<div class="loop on ${i + 15 === sel ? 'sel' : ''} ${own ? '' : 'none'} ${ankle[q.kind] === q.id ? 'in' : ''}" data-i="${i + 15}"><img src="${craft.icon(q.kind, q.id)}" alt="${q.name}"></div>`; }).join('')}</div>
      <div class="about tool"><h3>${c.name} <em>${on ? 'In the pouch' : has ? 'Yours' : ''}</em></h3><p>${c.text}</p><ul>${list(c.plus, 'plus')}${list(c.minus, 'minus')}</ul></div>
      ${has ? '' : `<div class="parts">${need.map((q) => `<span class="${q.have >= q.n ? '' : 'short'}"><img src="${this.icons[q.id]}" alt="" style="${known(q.id) ? '' : 'filter:brightness(0) opacity(.5)'}"><b>${Math.min(q.have, 99)} / ${q.n}</b><small>${known(q.id) ? ITEM[q.id].name : 'Not found yet'}</small></span>`).join('')}</div>`}
      <div class="acts one"><button class="eat on" data-a="confirm" ${home && can && !on ? '' : 'disabled'}>${on ? 'You carry this one' : !home ? (has ? 'You can change it at home' : 'You can have it made at home') : has ? `${G('confirm')} Put it in the pouch` : !can && poor ? `Not enough money, it costs <span class="sum">${COIN}${c.price}</span>` : !can ? 'You still need the finds above' : `${G('confirm')} Have it made <span class="sum">${COIN}${c.price}</span>`}</button></div>
      ${c.kind === 'fire' ? `<p class="dim">Two herbs or vines make a campfire: hold ${G('aim')}, pick it with ${G('swap')}, let go.</p>` : ''}<div class="ft"><span>${G('back')} Close</span></div>`;
    root.querySelectorAll('[data-i]').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.hookTabs(root);
  }
  /** What a dish does, for the recipe and for the pouch. */
  serves(id, more = '') { const d = SERVE[id]; if (!d) return ''; const b = BOONS[d.boon]; return `<div class="serves" style="--c:${b.color}"><svg viewBox="0 0 24 24" fill="currentColor">${b.icon}</svg><div><b>${b.name}</b> ${Math.round(d.sec / 60)} min<br>${b.text}. ${d.squat ? 'Eaten sitting down.' : 'Eaten while you walk.'} ${more}</div></div>`; }
  /** The pouch: a list on the left, all about the one picked on the right. part: 0 what can be used, 1 what is only for crafting; counts: kinds in each. made: what the bench made, { id, n, icon }, listed from the end of ITEMS on; hand: what is at hand. wanted: the accepted requests that ask for the one picked; asked: is there any for this item. */
  drawPouch({ inv, shown, sel, part, counts, food, pet, cap, wanted, asked, made, hand }, pick, act, turn) {
    const m = made[sel - ITEMS.length], r = m && RECIPES.find((q) => q.id === m.id), it = ITEMS[sel] || ITEMS[0], n = m || !shown.includes(sel) ? 0 : inv[it.id], tot = Object.values(inv).reduce((a, b) => a + b, 0), root = $('#pouch .sheet', this.ui), top = $('.list', root)?.scrollTop || 0, full = food > 99 && !SERVE[it.id], uses = usesOf(it), row = (t, d) => `<dt>${t}</dt><dd>${d}</dd>`;
    root.innerHTML = `<h2>${this.tabs('pouch', pet.name)}</h2><div id="meal"><span>Food</span><div class="bar food ${food < 15 ? 'low' : ''}"><i style="transform:scaleX(${food / 100})"></i>${n && it.food && food <= 99 ? `<u style="left:${food}%;width:${Math.min(100 - food, it.food)}%"></u>` : ''}</div><b>${Math.round(food)} / 100</b><span>Basket</span><div class="bar load ${tot >= cap ? 'full' : ''}"><i style="transform:scaleX(${Math.min(1, tot / cap)})"></i></div><b>${tot} / ${cap}</b></div>
      <div class="finds"><div class="sorts">${this.key('left')}${['Usable', 'For crafting'].map((t, i) => `<a class="on ${i === part ? 'cur' : ''}" data-p="${i}">${t} <small>${counts[i]}</small></a>`).join('')}${this.key('right')}</div>
        <div class="list on">${shown.map((k) => { const t = made[k - ITEMS.length], i = t ? { id: t.id, name: RECIPES.find((q) => q.id === t.id).name } : ITEMS[k]; return `<button class="find on ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${t ? t.icon : this.icons[i.id]}" alt=""><span>${i.name}</span>${i.id === hand ? '<em class="held">In hand</em>' : ''}${asked(i.id) ? '<em>Request</em>' : ''}<b>${t ? t.n : inv[i.id]}</b></button>`; }).join('')}${shown.length ? '' : `<p class="none">${tot ? (part ? 'Nothing here that is only for crafting.' : 'Nothing here that you can use.') : 'Your basket is empty.'}</p>`}</div></div>
      <div class="item">${m?.n ? `<div class="top"><img src="${m.icon}" alt=""><div><h3>${r.name}</h3><p>${r.desc}</p></div></div><dl class="facts">${row('Kind', HANDLING[m.id][0])}${row('Use', `${HANDLING[m.id][1]}: hold ${this.key('aim')}, aim, let go`)}${row('Carried', `${m.n} of ${r.max}, they take no room in the basket`)}${row('Made from', r.needs.map((q) => `${q.n} ${q.label}`).join(', '))}</dl><button class="eat on" data-a="confirm">${this.key('confirm')} ${m.id === hand ? 'Close, it is in your hand' : 'Take in hand'}</button>` : n ? `<div class="top"><img src="${this.icons[it.id]}" alt=""><div><h3>${it.name}</h3><div class="th">${it.thai}</div><p>${it.desc}</p></div></div>
        ${wanted.map((q) => `<div class="ask ${q.ready ? 'ok' : ''}"><b>${q.who} asked for ${q.n}</b><span>${Math.min(q.have, q.n)} / ${q.n}</span><small>${q.ready ? 'You have enough. Take them to the notice board in the village.' : `${q.n - q.have} more to find.`} ${q.left} left.</small></div>`).join('')}${this.serves(it.id)}
        ${uses.length || !it.food ? '<h4>Used for</h4>' : ''}<dl>${uses.map(([t, l]) => row(t, l.join(', '))).join('')}${uses.length || it.food ? '' : row('Village', 'Selling and requests')}${it.food && it.kind === pet.sp.likes && it.kind !== 'Dish' ? row('Pet food', `${pet.name}'s favourite`) : ''}</dl><dl class="facts">${row('Kind', `${it.kind}, ${['', 'common', 'uncommon', 'rare'][it.rare]}`)}${row('Found', it.where)}${it.food ? row('Food', `+${it.food}`) : ''}${row('Worth', `<span class="sum">${COIN}${it.price}</span>`)}</dl>
        ${it.food ? `<div class="acts two"><button class="eat on" data-a="confirm" ${full ? 'disabled' : ''}>${full ? 'You are full' : `${this.key('confirm')} Eat one`}</button><button class="eat on" data-a="take">${this.key('take')} ${it.id === hand ? 'Keep in hand' : 'Take in hand'}</button></div>` : ''}` : tot ? '' : '<p class="none">What you gather on the way shows up here.</p>'}</div>
      <div class="ft"><span>${this.key('up')}${this.key('down')} Choose</span><span>${this.key('back')} Close</span></div>`;
    const list = $('.list', root), at = $('.find.sel', root); list.scrollTop = top; if (at) { const a = at.offsetTop - list.offsetTop, b = a + at.offsetHeight; if (a < list.scrollTop) list.scrollTop = a; else if (b > list.scrollTop + list.clientHeight) list.scrollTop = b - list.clientHeight; }
    root.querySelectorAll('.find').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('[data-p]').forEach((e) => (e.onclick = () => turn(+e.dataset.p))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.hookTabs(root);
  }
  /** Moving the widgets about: an example in those that are empty right now, and a frame around each to take hold of. */
  arrange(on, { pick, drop } = {}) {
    document.body.classList.toggle('arranging', on); this.ui.querySelectorAll('.sample').forEach((e) => e.remove()); if (!on) { if (this.toolDemo) { this.toolDemo = false; this.toolKey = null; this.show('tool', false); } this.layout.place(); return; }
    const it = ITEM.mao, e = document.createElement('div'); e.className = 'got sample'; e.style.setProperty('--c', it.color); e.innerHTML = `<img src="${this.icons[it.id]}" alt=""><div><b>${it.name}</b> <span>+3</span></div>`; this.el.feed.append(e);
    if (!this.el.quests.childElementCount) { const q = document.createElement('div'); q.className = 'sample'; q.innerHTML = `<img src="${this.icons[it.id]}" alt=""><span><b>3 / 10</b> ${it.name}</span><small>20 min</small>`; this.el.quests.append(q); }
    if (this.el.tool.classList.contains('hide')) { this.toolDemo = true; this.toolKey = null; this.tool(this.icons.mao, 3, false, '', '', { name: 'Berry Bait' }); }
    const root = this.el.layout; root.innerHTML = Object.entries(WIDGETS).map(([id, t]) => `<div class="frame on" data-w="${id}"><b>${t}</b></div>`).join('') + '<div class="sheet on"></div>';
    root.querySelectorAll('.frame').forEach((f, i) => {
      let grip = null; const id = f.dataset.w;
      f.onpointerdown = (e) => { if (e.button) return; const r = this.el[id].getBoundingClientRect(); grip = [e.clientX - r.left, e.clientY - r.top, e.clientX, e.clientY]; f.setPointerCapture(e.pointerId); pick(i); };
      f.onpointermove = (e) => { if (!grip || (grip.length > 2 && Math.hypot(e.clientX - grip[2], e.clientY - grip[3]) < 4)) return; grip.length = 2; this.layout.put(id, e.clientX - grip[0], e.clientY - grip[1]); this.frames(); };
      f.onpointerup = f.onpointercancel = () => { if (grip) drop(); grip = null; };
    });
  }
  /** The frames follow the widgets. */
  frames() { this.el.layout.querySelectorAll('.frame').forEach((f) => { const r = this.el[f.dataset.w].getBoundingClientRect(); Object.assign(f.style, { left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` }); }); }
  drawLayout(sel, pick, act) {
    const root = $('#layout .sheet', this.ui), G = (a) => this.key(a), kb = this.input.device === 'kb', ids = Object.keys(WIDGETS);
    this.el.layout.querySelectorAll('.frame').forEach((f, i) => { f.classList.toggle('sel', i === sel); f.classList.toggle('no', this.layout.off.has(f.dataset.w)); });
    root.innerHTML = `<h2>Screen layout</h2>${ids.map((id, i) => `<button class="row on ${i === sel ? 'sel' : ''}" data-i="${i}">${WIDGETS[id]}<b>${this.layout.off.has(id) ? 'Hidden' : 'Shown'}</b></button>`).join('')}
      <div class="acts two"><button class="eat on" data-a="confirm">${G('confirm')} ${this.layout.off.has(ids[sel]) ? 'Show' : 'Hide'}</button><button class="eat on" data-a="feed">${G('feed')} Reset all</button></div>
      <div class="ft"><span>${G('prev')}${G('next')} Choose</span><span>${kb ? 'Drag, or ' : ''}${G('move')} Move</span><button class="eat on" data-a="back">${G('back')} Done</button></div>`;
    root.querySelectorAll('.row').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.frames();
  }
  drawPause(rows, sel, pick, when) {
    const root = $('#pause .sheet', this.ui), G = (a) => this.key(a), d = this.input.device, other = (a) => { const s = this.input.device; this.input.device = 'kb'; const k = this.key(a); this.input.device = d === 'kb' ? 'xbox' : d; const p = this.key(a); this.input.device = s; return [k, p]; };
    root.innerHTML = `<h2>Paused<span class="when">${when}</span></h2><div>${rows.map((r, i) => `<button class="row on ${i === sel ? 'sel' : ''}" data-i="${i}">${r.label}${r.value ? `<b>${r.value()}</b>` : ''}</button>`).join('')}</div>
      <div class="keys"><span class="hd">Controls</span><span class="hd">Keyboard</span><span class="hd">Controller</span>${[['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Jump'], ['sneak', 'Sneak, dive while swimming'], ['crawl', 'Crawl (hold on controller)'], ['gather', 'Gather, lift, set down'], ['recenter', 'Camera behind'], ['zoom', 'Zoom'], ['walk', 'Toggle walk'], ['ride', 'Call / ride pet'], ['order', 'Pet orders, then pick one'], ['pet', 'Companion'], ['craft', 'Craft'], ['aim', 'Use tool or bottle (hold, let go)'], ['lamp', 'Lantern'], ['pouch', 'Pouch'], ['map', 'Map and markers']].map(([a, t]) => { const [k, p] = other(a); return `<div>${t}</div><span>${k}</span><span class="pad">${p}</span>`; }).join('')}</div>
      <div class="ft"><span>${G('confirm')} Select</span><span>${G('back')} Resume</span></div>`;
    root.querySelectorAll('.row').forEach((e) => { e.onclick = () => pick(+e.dataset.i, true); });
  }
}
