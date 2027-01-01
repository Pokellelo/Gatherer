// Crafting: a recipe is performed as a key combination, and how cleanly it is done decides how much comes out.
import { ITEMS, ITEM } from '../world/items.js';
import { RECIPES, GRADES, grade } from './recipes.js';
import { Bench } from './bench.js';

const DIRS = ['up', 'down', 'left', 'right'], BEAT = 0.4; // the ring closes on the fourth beat
const SNUG = 0.17, TIGHT = 0.075; // seconds either side of the beat
const ARROW = '<svg viewBox="0 0 40 40"><path d="M20 5 34 20h-8v14H14V20H6z"/></svg>';
const PRAISE = ['', '', 'Nice', '', 'Smooth', '', '', 'Ready'];

export class Craft {
  /** bag: { count(id), take(id), tools, full(recipe), give(recipe, ids), face(sheet tabs html) } */
  constructor(hud, input, sound, bag) {
    Object.assign(this, { hud, input, sound, bag }); this.recipe = RECIPES[0]; this.phase = 'pick'; this.root = hud.el.craft;
    this.root.innerHTML = `<div class="sheet"><h2></h2><div id="bench"><canvas></canvas><div class="call"></div><svg class="knot" viewBox="-60 -60 120 120"><circle class="goal" r="20"/><circle class="close" r="20"/></svg><div class="won"><b></b><span></span></div><div id="recipe"></div></div><div id="combo"></div><div class="ft"></div></div>`;
    const $ = (s) => this.root.querySelector(s); this.$ = { head: $('h2'), stage: $('#bench'), call: $('.call'), knot: $('.knot'), goal: $('.goal'), close: $('.close'), won: $('.won'), info: $('#recipe'), combo: $('#combo'), ft: $('.ft') };
    const b = (this.bench = new Bench($('canvas'))); b.onPlop = (n) => sound.plop(n); b.onThud = (i) => { sound.mash(i); input.rumble(0.9, 0.3, 120 + i * 60); }; b.onLeaf = () => sound.rustle(); b.onLand = (i) => sound.pop(i);
    this.keys = this.recipe.steps.flatMap((s, g) => s.keys.map((k, i) => ({ k, i, g, s })));
  }

  // --- what is at hand
  /** Items a recipe would use up, commonest first, or null if something is missing. */
  plan(r = this.recipe) {
    const out = []; for (const n of r.needs) {
      const pool = n.item ? [[n.item, this.bag.count(n.item)]] : ITEMS.filter((i) => i.kind === n.kind).sort((a, b) => a.rare - b.rare || this.bag.count(b.id) - this.bag.count(a.id)).map((i) => [i.id, this.bag.count(i.id)]);
      let left = n.n; for (const [id, have] of pool) { const k = Math.min(left, have); for (let i = 0; i < k; i++) out.push(id); left -= k; } if (left) return null;
    } return out;
  }
  has(n) { return n.item ? this.bag.count(n.item) : ITEMS.reduce((a, i) => a + (i.kind === n.kind ? this.bag.count(i.id) : 0), 0); }
  berries(plan) { const b = (plan || []).filter((id) => ITEM[id].kind === 'Berry'); return b.length === 3 ? b : ['mao', 'mao', 'mao']; }

  open() { this.toPick(); }
  close() { this.input.single = false; this.phase = 'pick'; }
  toPick() { this.phase = 'pick'; this.input.single = false; this.ids = this.plan(); this.bench.reset(this.berries(this.ids)); this.draw(); }
  start() {
    this.ids = this.plan(); if (!this.ids || this.bag.full(this.recipe)) { this.sound.ui(false); return; }
    this.bench.reset(this.berries(this.ids)); this.bench.view = 'toss'; this.phase = 'play'; this.input.single = true; this.at = 0; this.misses = 0; this.ring = -1; this.t = 0; this.sound.ui(true); this.draw(); this.say(this.keys[0].s.call);
  }
  say(t, cls = '') { const c = this.$.call; c.textContent = t; c.className = 'call ' + cls; void c.offsetWidth; c.classList.add('in'); }

  // --- one key
  press(k) {
    const want = this.keys[this.at]; if (!want) return;
    if (want.k === 'confirm') { if (k === 'confirm' && this.ring > BEAT * 1.2) this.pull(Math.abs(this.ring - BEAT * 3)); return; }
    if (k === 'confirm') return; const tile = this.tiles[this.at];
    if (k !== want.k) { this.misses++; this.bench.wrong(); this.sound.wrong(); this.input.rumble(0.3, 0.1, 90); tile.classList.remove('bad'); void tile.offsetWidth; tile.classList.add('bad'); this.say('Oops', 'bad'); return; }
    this.bench[want.s.act](want.i); this.sound.note(this.at); if (want.s.act === 'wrap') this.sound.twist(want.i); if (want.s.act !== 'mash') this.input.rumble(0.25, 0.5, 70);
    tile.classList.remove('next', 'bad'); tile.classList.add('ok'); this.at++; const next = this.keys[this.at]; this.tiles[this.at]?.classList.add('next');
    if (next.g !== want.g) { this.groups[want.g].classList.add('ok'); this.say(next.s.call); } else if (PRAISE[this.at]) this.say(PRAISE[this.at]);
    if (next.k === 'confirm') { this.ring = -0.45; this.beat = 0; }
  }
  pull(off) {
    const q = off < TIGHT ? 2 : off < SNUG ? 1 : 0, r = this.recipe; this.knot = q; this.at++; this.ring = -1; this.grade = grade(this.misses, q); this.$.knot.classList.remove('on'); this.tiles[this.keys.length - 1].className = `tile ${q ? 'ok' : 'bad'}`; this.groups[this.groups.length - 1].classList.add('ok');
    this.bench.tie(q); this.sound.tie(q); this.input.rumble(0.5 + q * 0.25, 0.5 + q * 0.25, 120 + q * 60); this.say(['Loose knot', 'Snug', 'Tight!'][q], q > 1 ? 'gold' : ''); this.$.stage.classList.toggle('flash', q === 2);
    for (const id of this.ids) this.bag.take(id); this.made = this.bag.give(r, r.yields[this.grade], this.ids.find((id) => ITEM[id].kind === 'Berry')); this.phase = 'tied'; this.t = 0; this.$.ft.innerHTML = '<span>&nbsp;</span>';
  }

  /** Reads the keys of this frame. Returns what the menu should do: 'close', 'prev', 'next' or nothing. */
  handle() {
    const p = this.input.pressed, hit = (a) => p.has(a);
    if (this.phase === 'play' || this.phase === 'tied') {
      if (hit('pause') || hit('back')) { if (this.phase === 'play') { this.sound.ui(false); this.toPick(); } return null; }
      if (this.phase === 'play') for (const a of p) if (a === 'confirm' || DIRS.includes(a)) this.press(a);
      return null;
    }
    if (hit('back') || hit('pause') || hit('craft')) return 'close';
    if (hit('confirm')) this.phase === 'done' && !this.canMake() ? this.toPick() : this.start(); else if (hit('prev')) return 'prev'; else if (hit('next')) return 'next';
    return null;
  }
  canMake() { return !!this.plan() && !this.bag.full(this.recipe); }

  update(dt) {
    this.bench.update(dt); this.t += dt;
    if (this.phase === 'play' && this.keys[this.at]?.k === 'confirm') {
      this.ring += dt; if (this.ring >= 0) { // tick, tick, tick, pull
        while (this.beat < 3 && this.ring >= this.beat * BEAT) { this.sound.tick(this.beat); this.input.rumble(0, 0.25, 40); this.beat++; }
        const left = BEAT * 3 - this.ring, k = Math.max(0.55, 1 + left * 1.55), off = Math.abs(left); this.$.knot.classList.add('on'); this.$.close.setAttribute('r', (20 * k).toFixed(2)); this.$.goal.classList.toggle('hot', off < SNUG); this.$.close.classList.toggle('hot', off < TIGHT);
        const [x, y] = this.bench.knot(); this.$.knot.style.left = x + '%'; this.$.knot.style.top = y + '%'; if (left < -SNUG - 0.05) this.pull(1);
      }
    }
    if (this.phase === 'tied' && this.t > 0.85) {
      this.phase = 'done'; this.t = 0; this.input.single = false; this.bench.finish(this.made); this.sound.fanfare(this.grade); if (this.grade > 1) this.input.rumble(0.4, 0.9, 260); this.draw();
    }
  }
  render() { this.bench.render(); }

  draw() {
    const { hud, recipe: r } = this, $ = this.$, K = (a) => hud.key(a), play = this.phase === 'play' || this.phase === 'tied', done = this.phase === 'done'; this.root.dataset.phase = this.phase; if (!done && this.phase !== 'tied') $.stage.classList.remove('flash');
    $.head.innerHTML = play ? r.name : this.bag.tabs(); if (!play) hud.hookTabs($.head);
    if (!play || !this.tiles || this.phase === 'play' && this.at === 0) {
      let n = 0; $.combo.innerHTML = r.steps.map((s) => `<div class="group"><div>${s.keys.map((k) => { const i = n++; return `<i class="tile ${k === 'confirm' ? 'key' : 'd-' + k} ${done ? 'ok' : play && i === 0 ? 'next' : ''}">${k === 'confirm' ? K('dodge') : ARROW}</i>`; }).join('')}</div><span>${s.name}</span></div>`).join('');
      this.tiles = [...$.combo.querySelectorAll('.tile')]; this.groups = [...$.combo.querySelectorAll('.group')];
    } else this.tiles[this.keys.length - 1].innerHTML = K('dodge');
    $.knot.classList.remove('on'); if (!play) $.call.className = 'call';
    const have = this.bag.held(r), full = this.bag.full(r), can = this.canMake();
    if (done) { $.won.className = 'won g' + this.grade; $.won.innerHTML = `<b>${GRADES[this.grade]}</b><span>${this.made} ${this.made === 1 ? 'bait' : 'baits'}</span><small>${this.misses ? `${this.misses} slip${this.misses > 1 ? 's' : ''}` : 'No slips'}, ${['loose', 'snug', 'tight'][this.knot]} knot</small>`; void $.won.offsetWidth; $.won.classList.add('in'); } else $.won.className = 'won';
    const plan = this.plan(), icons = (n) => { const ids = plan ? [...new Set(plan.filter((id) => (n.item ? id === n.item : ITEM[id].kind === n.kind)))] : [n.item || 'mao']; return ids.slice(0, 2).map((id) => `<img src="${hud.icons[id]}" alt="">`).join(''); };
    $.info.innerHTML = `<h3><img src="${this.bench.icon(this.berries(plan)[0])}" alt="">${r.name}</h3><p>${r.desc}</p><ul>${r.needs.map((n) => `<li class="${this.has(n) >= n.n ? '' : 'short'}"><span class="ic">${icons(n)}</span>${n.label}<b>${this.has(n)} / ${n.n}</b></li>`).join('')}</ul><p class="dim">A clean job makes ${r.yields[2]}, a rough one ${r.yields[0]}. You carry ${have} of ${r.max}.</p><button class="eat on" ${can ? '' : 'disabled'}>${full ? 'Nothing more fits' : can ? `${K('confirm')} Start` : 'Gather what is missing'}</button>`;
    const b = $.info.querySelector('button'); b.onclick = () => this.start();
    $.ft.innerHTML = play ? `<span>${K('back')} Stop, nothing is used up</span>` : done ? `<span>${K('confirm')} ${can ? 'Make more' : 'Done'}</span><span>${K('back')} Close</span>` : `<span>${K('back')} Close</span><span>${hud.input.device === 'kb' ? 'Arrow keys or WASD' : 'D-pad or left stick'} for the combination</span>`;
  }
}
