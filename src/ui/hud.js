import { ITEMS, ITEM } from '../world/items.js';
import { REGIONS, HALF, SIZE, RES, CAMP, TOWN, LAKES, SUN, PLAY } from '../world/layout.js';
import { STALLS } from '../town/market.js';
import { ORDERS } from '../pets/pet.js';
import { clamp, lerp } from '../core/math.js';

const $ = (s, r = document) => r.querySelector(s);
const COIN = '<svg class="coin" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#8f5f1c"/><circle cx="10" cy="9.3" r="8.6" fill="#f0bd4f"/><circle cx="10" cy="9.3" r="6.3" fill="none" stroke="#b9802b" stroke-width="1.3"/><path d="M10 5.6l2.6 7.2H7.4z" fill="#b9802b"/></svg>'; // a little chedi on the face
const LABELS = { town: [TOWN.x - 30, TOWN.z + 105], camp: [CAMP.x, CAMP.z + 60], doi: [330, -1330], cloud: [-470, -800], tarn: [LAKES[2].x, LAKES[2].z], valley: [-560, -110], lake: [200, 190], jungle: [1420, -600], darklake: [1190, 480], ravine: [1210, -260], bay: [560, 1180], west: [-1500, -40] };

export class Hud {
  constructor(input) {
    this.input = input;
    const ui = (this.ui = document.createElement('div')); ui.id = 'ui';
    ui.innerHTML = `
      <div id="hud" class="hide">
        <div id="vitals"><div class="nm">Stamina</div><div class="bar"><i></i><s></s></div><div class="nm">Food</div><div class="bar food"><i></i></div><div id="purse">${COIN}<b>0</b></div><div id="order" class="hide"></div><div id="steed" class="hide"><div class="nm"></div><div class="bar hp"><i></i></div><div class="bar food"><i></i></div></div></div>
        <div id="mini"><canvas width="380" height="380"></canvas><div class="rg"></div></div>
        <div id="prompt" class="hide"></div>
        <div id="ring" class="hide"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="30"/><circle cx="37" cy="37" r="30"/></svg><img alt=""></div>
        <div id="tool" class="hide"><img alt=""><b></b><span></span></div><div id="orders" class="hide"></div><div id="trip" class="hide"></div><div id="feed"></div><div id="place" class="hide"><h2></h2><p></p></div><div id="hints"></div><div id="toast" class="hide"></div>
      </div>
      <div id="title" class="hide"><h1>Gatherer</h1><p>Wander misty ridges, emerald bays and a ravine roofed with giant roots. Fill your pouch with whatever the land is growing.</p><div class="go"></div></div>
      <div id="pause" class="menu hide"><div class="sheet"></div></div><div id="pouch" class="menu hide"><div class="sheet"></div></div>
      <div id="pet" class="menu hide"><div class="sheet"></div></div><div id="craft" class="menu hide"></div><div id="market" class="menu hide"><div class="sheet"></div></div><div id="store" class="menu hide"><div class="sheet"></div></div><div id="black"></div><div id="map" class="menu hide"><div class="sheet"><h2>Field map</h2><canvas width="1400" height="1400"></canvas><div class="ft"></div></div></div>`;
    document.body.append(ui);
    this.el = Object.fromEntries(['hud', 'mini', 'prompt', 'ring', 'feed', 'place', 'hints', 'toast', 'title', 'pause', 'pouch', 'map', 'pet', 'store', 'steed', 'black', 'craft', 'tool', 'trip', 'market', 'purse', 'order', 'orders'].map((k) => [k, $('#' + k, ui)]));
    this.bar = $('#vitals .bar', ui); this.fill = $('i', this.bar); this.cap = $('s', this.bar); this.foodBar = $('#vitals .food', ui); this.foodFill = $('i', this.foodBar); this.arc = $('#ring circle + circle', ui); this.mctx = $('#mini canvas', ui).getContext('2d'); this.rg = $('.rg', ui);
    this.show = (k, on) => this.el[k].classList.toggle('hide', !on);
    this.device();
  }
  key(a) {
    const g = this.input.glyph(a), turn = { '▲': 0, '▶': 90, '◀': -90, '▼': 180 }[g];
    if (turn !== undefined) return `<kbd class="dpad"><svg viewBox="0 0 24 24"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 2h6v7H9z" fill="currentColor" transform="rotate(${turn} 12 12)"/></svg></kbd>`;
    const c = { '○': 'cO', B: 'cB', A: 'cA', '✕': 'cX', Y: 'cY', '△': 'cY' }[g] || ''; return `<kbd class="${this.input.device === 'kb' ? '' : c}">${g}</kbd>`;
  }
  device() {
    const d = this.input.device, r = document.body.classList; r.toggle('pad', d !== 'kb'); r.toggle('ps', d === 'ps');
    const rows = [['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Jump'], ['sneak', 'Sneak'], ['crawl', this.input.device === 'kb' ? 'Crawl' : 'Crawl (hold)'], ['gather', 'Gather'], ['recenter', 'Camera behind'], ['ride', 'Call / ride'], ['order', 'Pet orders'], ['pet', 'Companion'], ['craft', 'Craft'], ['aim', 'Throw bait (hold)'], ['pouch', 'Pouch'], ['map', 'Map']];
    this.el.hints.innerHTML = rows.map(([a, t]) => `${this.key(a)}<span>${t}</span>`).join('');
    $('.go', this.ui).innerHTML = d === 'kb' ? 'Click or press any key to set out' : `Press ${this.key('confirm')} to set out`;
    this.promptKey = this.toolKey = null; this.onDevice?.();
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

  minimap(p, yaw, camYaw, nodes, pet, nests) {
    const x = this.mctx, R = 190, scale = R / 105, im = 1024 / SIZE;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#2c5c70'; x.fillRect(0, 0, 380, 380);
    x.translate(R, R); x.rotate(camYaw); x.scale(scale, scale);
    x.imageSmoothingEnabled = true; x.drawImage(this.mapImg, (p.x - 160 + HALF) * im, (p.z - 160 + HALF) * im, 320 * im, 320 * im, -160, -160, 320, 320);
    for (const n of nodes) { x.beginPath(); x.arc(n.x - p.x, n.z - p.z, 2.7, 0, 7); x.fillStyle = ITEMS[n.k].color; x.strokeStyle = 'rgba(20,12,5,.9)'; x.lineWidth = 1.1; x.fill(); x.stroke(); }
    for (const n of nests.list) { const dx = n.x - p.x, dz = n.z - p.z; if (!nests.found.has(n.id) || Math.hypot(dx, dz) > 100) continue; x.save(); x.translate(dx, dz); x.rotate(-camYaw); this.nest(x, 0, 0, 6.5); x.restore(); }
    for (const o of nests.items) { const dx = o.pos.x - p.x, dz = o.pos.z - p.z; if (o.home || o.held || Math.hypot(dx, dz) > 100) continue; x.beginPath(); x.ellipse(dx, dz, 3.4, 4.4, camYaw, 0, 7); x.fillStyle = o.def.color; x.strokeStyle = '#1b0e05'; x.lineWidth = 1.5; x.fill(); x.stroke(); }
    if (pet?.noise) { const k = (performance.now() / 1700) % 1; x.beginPath(); x.arc(pet.pos.x - p.x, pet.pos.z - p.z, 4 + k * pet.noise, 0, 7); x.strokeStyle = `rgba(255,214,120,${0.9 * (1 - k)})`; x.lineWidth = 2; x.stroke(); }
    if (pet && !pet.rider) { const dx = pet.pos.x - p.x, dz = pet.pos.z - p.z, k = Math.min(1, 92 / Math.max(1, Math.hypot(dx, dz))); x.beginPath(); x.arc(dx * k, dz * k, 4.4, 0, 7); x.fillStyle = '#a6e04f'; x.strokeStyle = '#21350d'; x.lineWidth = 1.8; x.fill(); x.stroke(); }
    for (const [o, town] of [[CAMP, false], [TOWN, true]]) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (!town && d > 105) continue; const k = Math.min(1, 92 / Math.max(d, 1)); x.save(); x.translate(dx * k, dz * k); x.rotate(-camYaw); this.sign(x, 0, 0, town ? 6 : 5.5, town); x.restore(); } // the village always shows at the rim
    x.save(); x.rotate(-camYaw); const nx = Math.sin(camYaw) * 94, ny = -Math.cos(camYaw) * 94; x.fillStyle = '#fff4d8'; x.strokeStyle = '#1b140c'; x.lineWidth = 3; x.font = '700 15px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('N', nx, ny); x.fillText('N', nx, ny); x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0); this.arrow(x, R, R, yaw - camYaw + 0, 15);
  }

  /** Map signs: a gabled house for the village, a tent for the camp. */
  sign(x, px, py, s, town) { x.beginPath(); if (town) { for (const [a, b] of [[0, -1.15], [1.15, -0.1], [0.75, -0.1], [0.75, 0.9], [-0.75, 0.9], [-0.75, -0.1], [-1.15, -0.1]]) x.lineTo(px + a * s, py + b * s); } else for (const [a, b] of [[0, -1], [1, 0.8], [-1, 0.8]]) x.lineTo(px + a * s, py + b * s); x.closePath(); x.fillStyle = town ? '#f0b93c' : '#d86f2c'; x.strokeStyle = '#2a1206'; x.lineWidth = s * 0.25; x.lineJoin = 'round'; x.stroke(); x.fill(); }

  drawMap(p, yaw, seen, nests) {
    const cv = $('#map canvas', this.ui), x = cv.getContext('2d'), W = cv.width, s = W / (PLAY * 2 + 60), P = (v) => (v + PLAY + 30) * s, im = 1024 / SIZE;
    x.drawImage(this.mapImg, (HALF - PLAY - 30) * im, (HALF - PLAY - 30) * im, (PLAY * 2 + 60) * im, (PLAY * 2 + 60) * im, 0, 0, W, W);
    const g = x.createRadialGradient(W / 2, W / 2, W * 0.38, W / 2, W / 2, W * 0.75); g.addColorStop(0, 'rgba(60,36,12,0)'); g.addColorStop(1, 'rgba(45,26,8,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, W);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const k in LABELS) { const on = seen.has(k); x.font = `700 ${on ? 30 : 26}px Cinzel, serif`; x.lineWidth = 7; x.strokeStyle = 'rgba(24,15,6,.82)'; x.fillStyle = on ? '#fff1d0' : 'rgba(255,241,208,.6)'; const t = on ? REGIONS[k][0] : '?', [a, b] = LABELS[k]; x.strokeText(t, P(a), P(b)); x.fillText(t, P(a), P(b)); }
    for (const n of nests.list) if (nests.found.has(n.id)) this.nest(x, P(n.x), P(n.z), 15);
    this.sign(x, P(CAMP.x), P(CAMP.z), 17, false); this.sign(x, P(TOWN.x), P(TOWN.z), 19, true);
    this.arrow(x, P(p.x), P(p.z), yaw, 24);
    $('#map .ft', this.ui).innerHTML = `<span>${this.key('back')} Close</span><span>${seen.size} of ${Object.keys(REGIONS).length} places discovered, ${nests.found.size} of ${nests.list.length} nests</span>`;
  }

  vitals({ stamina, maxStamina, tired, food }) {
    this.fill.style.transform = `scaleX(${stamina / 100})`; this.bar.classList.toggle('low', tired); this.cap.style.width = `${100 - maxStamina}%`;
    this.foodFill.style.transform = `scaleX(${food / 100})`; this.foodBar.classList.toggle('low', food < 15);
  }
  /** Small bars for the pet being ridden. */
  steed(pet) { const on = !!pet?.rider; if (on !== this.steedOn) { this.steedOn = on; this.show('steed', on); } if (!on) return; const e = this.el.steed, [hp, fd] = e.querySelectorAll('.bar'), h = pet.health / pet.maxHealth; e.firstChild.textContent = pet.name; hp.firstChild.style.transform = `scaleX(${h})`; fd.firstChild.style.transform = `scaleX(${pet.food / 100})`; hp.classList.toggle('low', h < 0.25); fd.classList.toggle('low', pet.food < 15); }
  /** The four orders, laid out like the d-pad. cur: what the pet is doing now, null hides it. */
  orders(name, cur) {
    this.show('orders', !!cur); if (!cur) return; const at = { follow: 1, stay: 2, wander: 3, lure: 4 }, note = { follow: 'At your heel', stay: 'Wait here', wander: 'Roam nearby', lure: 'Run ahead, loud' };
    this.el.orders.innerHTML = `<b>${name}</b>` + Object.entries(at).map(([k, i]) => `<div class="o${i} ${k === cur ? 'cur' : ''}" data-o="${k}">${this.key('order' + i)}<span>${ORDERS[k][1]}<small>${note[k]}</small></span></div>`).join('');
  }
  /** One line under the purse while the pet is off doing something. */
  doing(t) { if (t === this.doingT) return; this.doingT = t; this.show('order', !!t); this.el.order.textContent = t; }
  /** What is ready to throw, or the big find in both arms (load: its name). */
  tool(icon, n, aiming, load = '') {
    const k = `${icon ? n : 0}|${aiming}|${load}|${this.input.device}`; if (k === this.toolKey && icon === this.toolIcon) return; this.toolKey = k; this.toolIcon = icon; this.show('tool', !!icon); this.el.tool.classList.toggle('aim', aiming); if (!icon) return;
    const [img, b, s] = this.el.tool.children; img.src = icon; b.textContent = n; b.style.display = load ? 'none' : ''; s.innerHTML = load ? `${load} &ensp;${this.key('gather')} Set down` : aiming ? `Let go to throw &ensp;${this.key('dodge')} Cancel` : `${this.key('aim')} Berry Bait`;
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
  drawMarket(key, market, inv, pet, cap, money, sel, pick, act) {
    const s = STALLS[key], it = ITEMS[sel], root = $('#market .sheet', this.ui), mine = (i) => (inv[i.id] || 0) + (pet?.inv[i.id] || 0), n = mine(it), left = market.stock(key, it), pay = market.pays(key, it), cost = market.charges(it), known = (i) => i.id in inv || mine(i) > 0 || s.deals(i), want = (i) => market.wanted.includes(i.id), tot = Object.values(inv).reduce((a, b) => a + b, 0), space = tot < cap || (pet?.rideable && pet.room > 0);
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, c = (v) => `<span class="sum">${COIN}${v}</span>`, why = left < 1 ? (s.deals(it) ? 'Sold out' : 'Not sold here') : money < cost ? `Not enough for ${c(cost)}` : !space ? 'No room to carry it' : '';
    root.innerHTML = `<h2>${s.name}<span class="cash">${COIN}<b>${(this.cash ?? money).toLocaleString('en')}</b></span></h2>
      <div><div id="grid">${ITEMS.map((i, k) => `<div class="slot on ${known(i) ? (mine(i) + market.stock(key, i) ? '' : 'out') : 'no'} ${k === sel ? 'sel' : ''} ${s.deals(i) ? 'own' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${want(i) ? '<em>Wanted</em>' : ''}${market.stock(key, i) ? `<u>${market.stock(key, i)}</u>` : ''}${mine(i) ? `<i>${mine(i)}</i>` : ''}</div>`).join('')}</div><p class="legend"><u>For sale here</u><i>You carry (basket ${tot} / ${cap})</i></p></div>
      <div id="deal"><img src="${this.icons[it.id]}" alt="" style="${known(it) ? '' : 'filter:brightness(0) opacity(.45)'}"><h3>${known(it) ? it.name : 'Not found yet'}</h3><dl><dt>They pay</dt><dd>${c(pay)}</dd><dt>They ask</dt><dd>${s.deals(it) ? c(cost) : 'Not sold here'}</dd></dl>
        <p>${[want(it) ? 'In demand, pays half as much again.' : '', s.deals(it) ? `${s.name === 'Potter' || s.name === 'Weaver' ? 'The ' + s.name.toLowerCase() : 'This stall'} pays extra for ${s.trade}.` : ''].filter(Boolean).join(' ')}</p>
        ${btn('confirm', `Sell one ${n ? c('+' + pay) : ''}`, n > 0)}${btn('feed', `Sell all ${n || ''} ${n ? c('+' + (pay * n).toLocaleString('en')) : ''}`, n > 0)}${btn('take', why || `Buy one ${c('\u2212' + cost)}`, !why)}</div>
      <div class="ft"><span>${this.key('back')} Close</span><span>Wanted now: ${market.wanted.map((id) => (known(ITEM[id]) ? ITEM[id].name : 'something you have not found')).join(', ')}</span><span>New goods in ${market.minutes} min</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  fade(on) { this.el.black.classList.toggle('on2', on); }
  setPrompt(node, item, pos, key = 'gather') {
    this.show('prompt', !!node); if (!node) { this.promptKey = null; return; }
    const k = node.id + '|' + this.input.device + '|' + node.left; if (k !== this.promptKey) { this.promptKey = k; this.el.prompt.innerHTML = `${this.key(key)}<span>${item.name}</span><small>${item.kind}</small>`; }
    this.el.prompt.style.transform = `translate(${pos.x}px,${pos.y}px) translate(-50%,-100%)`;
  }
  setRing(item, k, pos) { this.show('ring', !!item); if (!item) return; if (this.ringId !== item.id) { this.ringId = item.id; $('#ring img', this.ui).src = this.icons[item.id]; } this.arc.style.strokeDashoffset = 188.5 * (1 - k); this.el.ring.style.transform = `translate(${pos.x}px,${pos.y}px)`; }
  got(item, n, total, first) {
    const d = document.createElement('div'); d.className = 'got'; d.style.setProperty('--c', item.color); d.innerHTML = `<img src="${this.icons[item.id]}" alt=""><div>${first ? '<em>New find</em>' : ''}<b>${item.name}</b> <span>\u00d7${n}</span></div><em>${total}</em>`;
    this.el.feed.append(d); while (this.el.feed.children.length > 4) this.el.feed.firstChild.remove(); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 3800);
  }
  region(k, first) { this.rg.textContent = REGIONS[k][0]; if (!first) return; $('h2', this.el.place).textContent = REGIONS[k][0]; $('p', this.el.place).textContent = REGIONS[k][1]; this.show('place', true); clearTimeout(this.pt); this.pt = setTimeout(() => this.show('place', false), 3600); }
  toast(t) { this.el.toast.textContent = t; this.show('toast', true); clearTimeout(this.tt); this.tt = setTimeout(() => this.show('toast', false), 2300); }

  tabs(on, pet) { return `<span class="tabs">${this.key('prev')}<a class="on ${on === 'pouch' ? 'cur' : ''}" data-m="pouch">Pouch</a><a class="on ${on === 'pet' ? 'cur' : ''}" data-m="pet">${pet}</a><a class="on ${on === 'craft' ? 'cur' : ''}" data-m="craft">Craft</a>${this.key('next')}</span>`; }
  hookTabs(root) { root.querySelectorAll('.tabs a').forEach((e) => (e.onclick = () => this.onTab(e.dataset.m))); }
  drawPet(pet, inv, cap, sel, pick, act) {
    const it = ITEMS[sel], root = $('#pet .sheet', this.ui), mine = inv[it.id] || 0, its = pet.inv[it.id] || 0, known = it.id in inv || its > 0, tot = Object.values(inv).reduce((a, b) => a + b, 0), pct = (v) => `<i style="transform:scaleX(${v})"></i>`, hp = pet.health / pet.maxHealth, like = it.kind === pet.sp.likes;
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`, can = { confirm: mine > 0 && pet.room > 0, take: its > 0 && tot < cap, feed: it.food > 0 && mine + its > 0 && pet.food <= 99 };
    root.innerHTML = `<h2>${this.tabs('pet', pet.name)}</h2><div id="beast"><img src="${this.petIcon}" alt=""><p>${pet.stage} ${pet.sp.name}${pet.down ? '. Too hurt to walk' : ''}</p>
      <dl><dt>Health</dt><dd><div class="bar hp ${hp < 0.25 ? 'low' : ''}">${pct(hp)}</div><b>${Math.round(pet.health)} / ${pet.maxHealth}</b></dd><dt>Food</dt><dd><div class="bar food ${pet.food < 15 ? 'low' : ''}">${pct(pet.food / 100)}</div><b>${Math.round(pet.food)} / 100</b></dd><dt>Speed</dt><dd><div class="bar">${pct(Math.min(1, pet.top / 15))}</div><b>${(pet.top * 3.6).toFixed(0)} km/h</b></dd><dt>Carrying</dt><dd><div class="bar">${pct(pet.carried / pet.capacity)}</div><b>${pet.carried} / ${pet.capacity}</b></dd><dt>Growth</dt><dd><div class="bar grow">${pct(pet.growth)}</div><b>${Math.floor(pet.growth * 100)}%</b></dd></dl><p class="dim">Favourite food: ${pet.sp.likes.toLowerCase()}s. ${pet.growth < 1 ? 'Grows with time while it is fed, and with every expedition you bring it home from.' : ''}</p></div>
      <div id="bags"><div id="grid">${ITEMS.map((i, k) => { const a = inv[i.id] || 0, b = pet.inv[i.id] || 0; return `<div class="slot on ${a + b ? '' : i.id in inv ? 'out' : 'no'} ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${b ? `<u>${b}</u>` : ''}${a ? `<i>${a}</i>` : ''}</div>`; }).join('')}</div>
      <p class="legend"><u>${pet.name}'s panniers</u><i>Your basket (${tot} / ${cap})</i></p><div class="acts"><b>${known ? it.name : 'Not found yet'}</b>${btn('confirm', 'Give', can.confirm)}${btn('take', 'Take back', can.take)}${btn('feed', known && it.food ? `Feed +${Math.round(it.food * (like ? 1.5 : 1))}` : 'Feed', can.feed)}</div></div>
      <div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a))); this.hookTabs(root);
  }
  /** Storehouse: basket on one side, shelves on the other. */
  drawStore(inv, store, pet, cap, sel, pick, act) {
    const it = ITEMS[sel], root = $('#store .sheet', this.ui), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), mine = inv[it.id] || 0, kept = store[it.id] || 0, known = it.id in inv || kept > 0, tot = sum(inv), all = tot + (pet ? pet.carried : 0);
    const btn = (a, label, on) => `<button class="eat on" data-a="${a}" ${on ? '' : 'disabled'}>${this.key(a)} ${label}</button>`;
    root.innerHTML = `<h2>Storehouse</h2><div id="grid">${ITEMS.map((i, k) => { const a = inv[i.id] || 0, b = store[i.id] || 0; return `<div class="slot on ${a + b ? '' : i.id in inv ? 'out' : 'no'} ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${b ? `<u>${b}</u>` : ''}${a ? `<i>${a}</i>` : ''}</div>`; }).join('')}</div>
      <p class="legend"><u>Stored here (${sum(store)})</u><i>Your basket (${tot} / ${cap})</i></p><div class="acts"><b>${known ? it.name : 'Not found yet'}</b>${btn('confirm', 'Store', mine > 0)}${btn('take', 'Take out', kept > 0 && tot < cap)}${btn('feed', 'Store all', all > 0)}</div>
      <p class="dim">${pet ? `Store all also empties ${pet.name}'s panniers.` : 'Everything is safe here until you need it.'}</p><div class="ft"><span>${this.key('back')} Close</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); root.querySelectorAll('.eat').forEach((e) => (e.onclick = () => act(e.dataset.a)));
  }
  drawPouch(inv, sel, food, petName, cap, pick, eat) {
    const it = ITEMS[sel], have = it.id in inv, n = inv[it.id] || 0, tot = Object.values(inv).reduce((a, b) => a + b, 0), root = $('#pouch .sheet', this.ui);
    root.innerHTML = `<h2>${this.tabs('pouch', petName)}</h2><div id="meal"><span>Food</span><div class="bar food ${food < 15 ? 'low' : ''}"><i style="transform:scaleX(${food / 100})"></i>${n && food <= 99 ? `<u style="left:${food}%;width:${Math.min(100 - food, it.food)}%"></u>` : ''}</div></div><div id="grid">${ITEMS.map((i, k) => `<div class="slot on ${i.id in inv ? (inv[i.id] ? '' : 'out') : 'no'} ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${inv[i.id] ? `<i>${inv[i.id]}</i>` : ''}</div>`).join('')}</div>
      <div id="info"><img src="${this.icons[it.id]}" alt="" style="${have ? '' : 'filter:brightness(0) opacity(.45)'}"><h3>${have ? it.name : 'Not found yet'}</h3>${have ? `<div class="th">${it.thai}</div><p>${it.desc}</p>` : '<p>Keep exploring. Something is growing out there that you have not picked.</p>'}<dl><dt>Kind</dt><dd>${it.kind}</dd><dt>Found</dt><dd>${it.where}</dd><dt>Rarity</dt><dd>${['', 'Common', 'Uncommon', 'Rare'][it.rare]}</dd><dt>Carried</dt><dd>${n}</dd>${have ? `<dt>Food</dt><dd>${it.food ? '+' + it.food : 'Not edible'}</dd>` : ''}</dl>${n && it.food ? `<button class="eat on" ${food > 99 ? 'disabled' : ''}>${food > 99 ? 'You are full' : `${this.key('confirm')} Eat one`}</button>` : ''}</div>
      <div class="ft"><span>${this.key('back')} Close</span><span>${Object.keys(inv).filter((k) => ITEM[k]).length} of ${ITEMS.length} species, ${tot} of ${cap} carried</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); const btn = $('.eat', root); if (btn) btn.onclick = eat; this.hookTabs(root);
  }
  drawPause(rows, sel, pick) {
    const root = $('#pause .sheet', this.ui), G = (a) => this.key(a), d = this.input.device, other = (a) => { const s = this.input.device; this.input.device = 'kb'; const k = this.key(a); this.input.device = d === 'kb' ? 'xbox' : d; const p = this.key(a); this.input.device = s; return [k, p]; };
    root.innerHTML = `<h2>Paused</h2><div>${rows.map((r, i) => `<button class="row on ${i === sel ? 'sel' : ''}" data-i="${i}">${r.label}${r.value ? `<b>${r.value()}</b>` : ''}</button>`).join('')}</div>
      <div class="keys"><span class="hd">Controls</span><span class="hd">Keyboard</span><span class="hd">Controller</span>${[['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Jump'], ['sneak', 'Sneak'], ['crawl', 'Crawl (hold on controller)'], ['gather', 'Gather, lift, set down'], ['recenter', 'Camera behind'], ['zoom', 'Zoom'], ['walk', 'Toggle walk'], ['ride', 'Call / ride pet'], ['order', 'Pet orders, then pick one'], ['pet', 'Companion'], ['craft', 'Craft'], ['aim', 'Aim bait, let go to throw'], ['pouch', 'Pouch'], ['map', 'Map']].map(([a, t]) => { const [k, p] = other(a); return `<div>${t}</div><span>${k}</span><span class="pad">${p}</span>`; }).join('')}</div>
      <div class="ft"><span>${G('confirm')} Select</span><span>${G('back')} Resume</span></div>`;
    root.querySelectorAll('.row').forEach((e) => { e.onclick = () => pick(+e.dataset.i, true); });
  }
}
