import { ITEMS, ITEM } from '../world/items.js';
import { REGIONS, HALF, SIZE, RES, CAMP, LAKES, SUN, PLAY } from '../world/layout.js';
import { clamp, lerp } from '../core/math.js';

const $ = (s, r = document) => r.querySelector(s);
const LABELS = { camp: [CAMP.x, CAMP.z + 60], doi: [330, -1330], cloud: [-470, -800], tarn: [LAKES[2].x, LAKES[2].z], valley: [-560, -110], lake: [200, 190], jungle: [1420, -600], darklake: [1190, 480], ravine: [1210, -260], bay: [560, 1180], west: [-1500, -40] };

export class Hud {
  constructor(input) {
    this.input = input;
    const ui = (this.ui = document.createElement('div')); ui.id = 'ui';
    ui.innerHTML = `
      <div id="hud" class="hide">
        <div id="vitals"><div class="nm">Stamina</div><div class="bar"><i></i><s></s></div><div class="nm">Food</div><div class="bar food"><i></i></div></div>
        <div id="mini"><canvas width="380" height="380"></canvas><div class="rg"></div></div>
        <div id="prompt" class="hide"></div>
        <div id="ring" class="hide"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="30"/><circle cx="37" cy="37" r="30"/></svg><img alt=""></div>
        <div id="feed"></div><div id="place" class="hide"><h2></h2><p></p></div><div id="hints"></div><div id="toast" class="hide"></div>
      </div>
      <div id="title" class="hide"><h1>Gatherer</h1><p>Wander misty ridges, emerald bays and a ravine roofed with giant roots. Fill your pouch with whatever the land is growing.</p><div class="go"></div></div>
      <div id="pause" class="menu hide"><div class="sheet"></div></div><div id="pouch" class="menu hide"><div class="sheet"></div></div>
      <div id="map" class="menu hide"><div class="sheet"><h2>Field map</h2><canvas width="1400" height="1400"></canvas><div class="ft"></div></div></div>`;
    document.body.append(ui);
    this.el = Object.fromEntries(['hud', 'mini', 'prompt', 'ring', 'feed', 'place', 'hints', 'toast', 'title', 'pause', 'pouch', 'map'].map((k) => [k, $('#' + k, ui)]));
    this.bar = $('#vitals .bar', ui); this.fill = $('i', this.bar); this.cap = $('s', this.bar); this.foodBar = $('#vitals .food', ui); this.foodFill = $('i', this.foodBar); this.arc = $('#ring circle + circle', ui); this.mctx = $('#mini canvas', ui).getContext('2d'); this.rg = $('.rg', ui);
    this.show = (k, on) => this.el[k].classList.toggle('hide', !on);
    this.device();
  }
  key(a) { const g = this.input.glyph(a), c = { '○': 'cO', B: 'cB', A: 'cA', '✕': 'cX', Y: 'cY', '△': 'cY' }[g] || ''; return `<kbd class="${this.input.device === 'kb' ? '' : c}">${g}</kbd>`; }
  device() {
    const d = this.input.device, r = document.body.classList; r.toggle('pad', d !== 'kb'); r.toggle('ps', d === 'ps');
    const rows = [['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Roll'], ['gather', 'Gather'], ['recenter', 'Camera behind'], ['pouch', 'Pouch'], ['map', 'Map']];
    this.el.hints.innerHTML = rows.map(([a, t]) => `${this.key(a)}<span>${t}</span>`).join('');
    $('.go', this.ui).innerHTML = d === 'kb' ? 'Click or press any key to set out' : `Press ${this.key('confirm')} to set out`;
    this.promptKey = null; this.onDevice?.();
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

  minimap(p, yaw, camYaw, nodes) {
    const x = this.mctx, R = 190, scale = R / 105, im = 1024 / SIZE;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#2c5c70'; x.fillRect(0, 0, 380, 380);
    x.translate(R, R); x.rotate(camYaw); x.scale(scale, scale);
    x.imageSmoothingEnabled = true; x.drawImage(this.mapImg, (p.x - 160 + HALF) * im, (p.z - 160 + HALF) * im, 320 * im, 320 * im, -160, -160, 320, 320);
    for (const n of nodes) { x.beginPath(); x.arc(n.x - p.x, n.z - p.z, 2.7, 0, 7); x.fillStyle = ITEMS[n.k].color; x.strokeStyle = 'rgba(20,12,5,.9)'; x.lineWidth = 1.1; x.fill(); x.stroke(); }
    const cd = Math.hypot(CAMP.x - p.x, CAMP.z - p.z), k = Math.min(1, 92 / Math.max(cd, 1)); x.save(); x.translate((CAMP.x - p.x) * k, (CAMP.z - p.z) * k); x.rotate(-camYaw); x.beginPath(); x.moveTo(0, -5.5); x.lineTo(5.5, 4.5); x.lineTo(-5.5, 4.5); x.closePath(); x.fillStyle = '#d86f2c'; x.strokeStyle = '#2a1206'; x.lineWidth = 1.4; x.fill(); x.stroke(); x.restore();
    x.save(); x.rotate(-camYaw); const nx = Math.sin(camYaw) * 94, ny = -Math.cos(camYaw) * 94; x.fillStyle = '#fff4d8'; x.strokeStyle = '#1b140c'; x.lineWidth = 3; x.font = '700 15px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('N', nx, ny); x.fillText('N', nx, ny); x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0); this.arrow(x, R, R, yaw - camYaw + 0, 15);
  }

  drawMap(p, yaw, seen) {
    const cv = $('#map canvas', this.ui), x = cv.getContext('2d'), W = cv.width, s = W / (PLAY * 2 + 60), P = (v) => (v + PLAY + 30) * s, im = 1024 / SIZE;
    x.drawImage(this.mapImg, (HALF - PLAY - 30) * im, (HALF - PLAY - 30) * im, (PLAY * 2 + 60) * im, (PLAY * 2 + 60) * im, 0, 0, W, W);
    const g = x.createRadialGradient(W / 2, W / 2, W * 0.38, W / 2, W / 2, W * 0.75); g.addColorStop(0, 'rgba(60,36,12,0)'); g.addColorStop(1, 'rgba(45,26,8,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, W);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const k in LABELS) { const on = seen.has(k); x.font = `700 ${on ? 30 : 26}px Cinzel, serif`; x.lineWidth = 7; x.strokeStyle = 'rgba(24,15,6,.82)'; x.fillStyle = on ? '#fff1d0' : 'rgba(255,241,208,.6)'; const t = on ? REGIONS[k][0] : '?', [a, b] = LABELS[k]; x.strokeText(t, P(a), P(b)); x.fillText(t, P(a), P(b)); }
    const cx = P(CAMP.x), cy = P(CAMP.z); x.beginPath(); x.moveTo(cx, cy - 17); x.lineTo(cx + 17, cy + 13); x.lineTo(cx - 17, cy + 13); x.closePath(); x.fillStyle = '#d86f2c'; x.strokeStyle = '#2a1206'; x.lineWidth = 4; x.stroke(); x.fill();
    this.arrow(x, P(p.x), P(p.z), yaw, 24);
    $('#map .ft', this.ui).innerHTML = `<span>${this.key('back')} Close</span><span>${seen.size} of ${Object.keys(REGIONS).length} places discovered</span>`;
  }

  vitals({ stamina, maxStamina, tired, food }) {
    this.fill.style.transform = `scaleX(${stamina / 100})`; this.bar.classList.toggle('low', tired); this.cap.style.width = `${100 - maxStamina}%`;
    this.foodFill.style.transform = `scaleX(${food / 100})`; this.foodBar.classList.toggle('low', food < 15);
  }
  setPrompt(node, item, pos) {
    this.show('prompt', !!node); if (!node) { this.promptKey = null; return; }
    const k = node.id + '|' + this.input.device + '|' + node.left; if (k !== this.promptKey) { this.promptKey = k; this.el.prompt.innerHTML = `${this.key('gather')}<span>${item.name}</span><small>${item.kind}</small>`; }
    this.el.prompt.style.transform = `translate(${pos.x}px,${pos.y}px) translate(-50%,-100%)`;
  }
  setRing(item, k, pos) { this.show('ring', !!item); if (!item) return; if (this.ringId !== item.id) { this.ringId = item.id; $('#ring img', this.ui).src = this.icons[item.id]; } this.arc.style.strokeDashoffset = 188.5 * (1 - k); this.el.ring.style.transform = `translate(${pos.x}px,${pos.y}px)`; }
  got(item, n, total, first) {
    const d = document.createElement('div'); d.className = 'got'; d.style.setProperty('--c', item.color); d.innerHTML = `<img src="${this.icons[item.id]}" alt=""><div>${first ? '<em>New find</em>' : ''}<b>${item.name}</b> <span>\u00d7${n}</span></div><em>${total}</em>`;
    this.el.feed.append(d); while (this.el.feed.children.length > 4) this.el.feed.firstChild.remove(); setTimeout(() => d.classList.add('out'), 3200); setTimeout(() => d.remove(), 3800);
  }
  region(k, first) { this.rg.textContent = REGIONS[k][0]; if (!first) return; $('h2', this.el.place).textContent = REGIONS[k][0]; $('p', this.el.place).textContent = REGIONS[k][1]; this.show('place', true); clearTimeout(this.pt); this.pt = setTimeout(() => this.show('place', false), 3600); }
  toast(t) { this.el.toast.textContent = t; this.show('toast', true); clearTimeout(this.tt); this.tt = setTimeout(() => this.show('toast', false), 2300); }

  drawPouch(inv, sel, food, pick, eat) {
    const it = ITEMS[sel], have = it.id in inv, n = inv[it.id] || 0, tot = Object.values(inv).reduce((a, b) => a + b, 0), root = $('#pouch .sheet', this.ui);
    root.innerHTML = `<h2>Pouch</h2><div id="meal"><span>Food</span><div class="bar food ${food < 15 ? 'low' : ''}"><i style="transform:scaleX(${food / 100})"></i>${n && food <= 99 ? `<u style="left:${food}%;width:${Math.min(100 - food, it.food)}%"></u>` : ''}</div></div><div id="grid">${ITEMS.map((i, k) => `<div class="slot on ${i.id in inv ? (inv[i.id] ? '' : 'out') : 'no'} ${k === sel ? 'sel' : ''}" data-i="${k}"><img src="${this.icons[i.id]}" alt="">${inv[i.id] ? `<i>${inv[i.id]}</i>` : ''}</div>`).join('')}</div>
      <div id="info"><img src="${this.icons[it.id]}" alt="" style="${have ? '' : 'filter:brightness(0) opacity(.45)'}"><h3>${have ? it.name : 'Not found yet'}</h3>${have ? `<div class="th">${it.thai}</div><p>${it.desc}</p>` : '<p>Keep exploring. Something is growing out there that you have not picked.</p>'}<dl><dt>Kind</dt><dd>${it.kind}</dd><dt>Found</dt><dd>${it.where}</dd><dt>Rarity</dt><dd>${['', 'Common', 'Uncommon', 'Rare'][it.rare]}</dd><dt>Carried</dt><dd>${n}</dd>${have ? `<dt>Food</dt><dd>+${it.food}</dd>` : ''}</dl>${n ? `<button class="eat on" ${food > 99 ? 'disabled' : ''}>${food > 99 ? 'You are full' : `${this.key('confirm')} Eat one`}</button>` : ''}</div>
      <div class="ft"><span>${this.key('back')} Close</span><span>${Object.keys(inv).filter((k) => ITEM[k]).length} of ${ITEMS.length} species, ${tot} carried</span></div>`;
    root.querySelectorAll('.slot').forEach((e) => (e.onclick = () => pick(+e.dataset.i))); const btn = $('.eat', root); if (btn) btn.onclick = eat;
  }
  drawPause(rows, sel, pick) {
    const root = $('#pause .sheet', this.ui), G = (a) => this.key(a), d = this.input.device, other = (a) => { const s = this.input.device; this.input.device = 'kb'; const k = this.key(a); this.input.device = d === 'kb' ? 'xbox' : d; const p = this.key(a); this.input.device = s; return [k, p]; };
    root.innerHTML = `<h2>Paused</h2><div>${rows.map((r, i) => `<button class="row on ${i === sel ? 'sel' : ''}" data-i="${i}">${r.label}${r.value ? `<b>${r.value()}</b>` : ''}</button>`).join('')}</div>
      <div class="keys"><span class="hd">Controls</span><span class="hd">Keyboard</span><span class="hd">Controller</span>${[['move', 'Move'], ['look', 'Camera'], ['sprint', 'Dash (hold)'], ['dodge', 'Roll'], ['gather', 'Gather'], ['recenter', 'Camera behind'], ['zoom', 'Zoom'], ['walk', 'Toggle walk'], ['pouch', 'Pouch'], ['map', 'Map']].map(([a, t]) => { const [k, p] = other(a); return `<div>${t}</div><span>${k}</span><span class="pad">${p}</span>`; }).join('')}</div>
      <div class="ft"><span>${G('confirm')} Select</span><span>${G('back')} Resume</span></div>`;
    root.querySelectorAll('.row').forEach((e) => { e.onclick = () => pick(+e.dataset.i, true); });
  }
}
