// Crafting: a recipe is performed as a key combination, and how cleanly it is done decides how much comes out.
import { ITEMS, ITEM } from '../world/items.js';
import { RECIPES, GRADES, grade } from './recipes.js';
import { Bench } from './bench.js';
import { DISHES } from './dishes.js';
import { BREWS, FUNGI } from '../player/flasks.js';

const DIRS = ['up', 'down', 'left', 'right'], BEAT = 0.4; // the ring closes on the fourth beat
const SNUG = 0.17, TIGHT = 0.075; // seconds either side of the beat
const ARROW = '<svg viewBox="0 0 40 40"><path d="M20 5 34 20h-8v14H14V20H6z"/></svg>';
const ANY = { Berry: 'mao', Herb: 'kaphrao', Mushroom: 'khon', Fruit: 'maphrao', Silk: 'yai', Grain: 'khao', Shell: 'hoi' }; // shown while nothing of that kind is at hand

const NOISE = { wrap: 'twist', lay: 'twist', pull: 'cinch', grind: 'grind', string: 'thread', wind: 'ratchet', spin: 'thread', stir: 'simmer', whirl: 'simmer' }; // the sound of a step, where the scene does not make it itself

export class Craft {
  /** bag: { count(id), take(id), held(recipe), full(recipe), give(recipe, n, id), tabs() } */
  constructor(hud, input, sound, bag) {
    Object.assign(this, { hud, input, sound, bag }); this.phase = 'pick'; this.root = hud.el.craft;
    this.root.innerHTML = `<div class="sheet"><h2></h2><div id="bench"><canvas></canvas><div class="call"></div><svg class="knot" viewBox="-60 -60 120 120"><circle class="goal" r="20"/><circle class="close" r="20"/></svg><div class="won"><b></b><span></span></div><div id="picks"></div><div id="recipe"></div></div><div id="combo"></div><div class="ft"></div></div>`;
    const $ = (s) => this.root.querySelector(s); this.$ = { head: $('h2'), stage: $('#bench'), call: $('.call'), knot: $('.knot'), goal: $('.goal'), close: $('.close'), won: $('.won'), info: $('#recipe'), picks: $('#picks'), combo: $('#combo'), ft: $('.ft') };
    const b = (this.bench = new Bench($('canvas'))); b.onPlop = (n) => sound.plop(n); b.onThud = (i) => { sound.mash(i); input.rumble(0.9, 0.3, 120 + i * 60); }; b.onLeaf = () => sound.rustle(); b.onLand = (i) => sound.pop(i); b.onPack = (i) => { sound.pack(i); input.rumble(0.8, 0.3, 120 + i * 60); }; b.onChop = () => { sound.chop(); input.rumble(1, 0.5, 200); }; b.onScoop = (i) => { sound.scoop(i); input.rumble(0.2, 0.6, 130); }; b.onClack = () => sound.clack(0.9); b.onStick = () => { sound.bamboo(); input.rumble(0.4, 0.3, 80); };
    b.onPour = () => { sound.rice(); input.rumble(0.1, 0.4, 200); }; b.onCut = (i) => { sound.cut(i); input.rumble(0.7, 0.3, 90); }; b.onStick2 = (i) => { sound.pop(i); input.rumble(0.3, 0.3, 60); }; b.onSizzle = (i) => { sound.sizzle(i); input.rumble(0.2, 0.5, 160); }; b.onShell = (i) => sound.shell(i); b.onFan = (i) => { sound.fan(i); input.rumble(0.1, 0.4, 110); }; b.onSwirl = (i) => sound.plop(i + 2); b.onDish = (q) => sound.dish(q); b.onTrickle = (i, k) => { sound.trickle(k); input.rumble(0.1, 0.35, 220); }; b.onCork = (q) => { sound.cork(q); input.rumble(0.5 + q * 0.2, 0.3, 90); }; this.book = RECIPES; this.cap = FUNGI[0]; this.fungus(this.cap);
    this.use(RECIPES[0]);
  }
  use(r) { this.recipe = r; this.tiles = null; this.keys = r.steps.flatMap((s, g) => s.keys.map((k, i) => ({ k, i, g, s }))); }
  /** Look at another recipe. */
  choose(r) { if (r === this.recipe && this.phase === 'pick') return; this.use(r); this.sound.ui(true); this.toPick(); }

  /** Which mushroom goes into the bottles; that decides what they do. */
  fungus(id) { this.cap = id; for (const r of RECIPES) if (r.pick) { const b = BREWS[id][r.id]; r.needs[0].item = id; r.needs[0].label = ITEM[id].name; r.name = b.name; r.desc = b.text; } }
  swap(id) { if (id === this.cap || !this.recipe.pick) return; this.fungus(id); this.sound.ui(true); this.toPick(); }

  // --- what is at hand
  /** Items a recipe would use up, commonest first, or null if something is missing. */
  plan(r = this.recipe) {
    const out = []; for (const n of r.needs) {
      const pool = n.item ? [[n.item, this.bag.count(n.item)]] : ITEMS.filter((i) => i.kind === n.kind).sort((a, b) => a.rare - b.rare || this.bag.count(b.id) - this.bag.count(a.id)).map((i) => [i.id, this.bag.count(i.id)]);
      let left = n.n; for (const [id, have] of pool) { const k = Math.min(left, have); for (let i = 0; i < k; i++) out.push(id); left -= k; } if (left) return null;
    } return out;
  }
  has(n) { return n.item ? this.bag.count(n.item) : ITEMS.reduce((a, i) => a + (i.kind === n.kind ? this.bag.count(i.id) : 0), 0); }
  /** The three berries or herbs about to be used. */
  parts(plan, r = this.recipe) { if (r.pick) return Array(3).fill(this.cap); const b = (plan || []).filter((id) => ITEM[id].kind === r.keeps); return b.length === 3 ? b : Array(3).fill(ANY[r.keeps]); }

  /** Lays out what the recipe takes. */
  lay() { if (this.recipe.cook) { const r = this.recipe; this.bench.reset(null, r.id, undefined, this.ids || r.needs.flatMap((n) => Array(n.n).fill(n.item || ANY[n.kind]))); return; } this.bench.reset(this.parts(this.ids), this.recipe.id, this.ids?.find((id) => ITEM[id].kind === 'Herb')); }
  /** fire: cook something instead of working at the bench. */
  open(fire = false) { const most = [...FUNGI].sort((a, b) => this.bag.count(b) - this.bag.count(a))[0]; if (!this.bag.count(this.cap) && this.bag.count(most)) this.fungus(most); const book = fire ? DISHES : RECIPES; if (book !== this.book) { this.book = book; this.use(book.find((r) => this.plan(r)) || book[0]); } this.toPick(); }
  close() { this.input.single = false; this.phase = 'pick'; }
  toPick() { this.phase = 'pick'; this.input.single = false; this.ids = this.plan(); this.lay(); this.draw(); }
  start() {
    this.ids = this.plan(); if (!this.ids || this.bag.full(this.recipe)) { this.sound.ui(false); return; }
    this.lay(); this.bench.view = this.recipe.steps[0].act; this.phase = 'play'; this.input.single = true; this.at = 0; this.misses = 0; this.ring = -1; this.t = 0; this.sound.ui(true); this.draw(); this.say(this.keys[0].s.call);
  }
  say(t, cls = '') { const c = this.$.call; c.textContent = t; c.className = 'call ' + cls; void c.offsetWidth; c.classList.add('in'); }

  // --- one key
  press(k) {
    const want = this.keys[this.at]; if (!want) return;
    if (want.k === 'confirm') { if (k === 'confirm' && this.ring > BEAT * 1.2) this.pull(Math.abs(this.ring - BEAT * 3)); return; }
    if (k === 'confirm') return; const tile = this.tiles[this.at];
    if (k !== want.k) { this.misses++; this.bench.wrong(); this.sound.wrong(); this.input.rumble(0.3, 0.1, 90); tile.classList.remove('bad'); void tile.offsetWidth; tile.classList.add('bad'); this.say('Oops', 'bad'); return; }
    this.bench.work(want.s.act, want.i); this.sound.note(this.at); if (NOISE[want.s.act]) this.sound[NOISE[want.s.act]](want.i); if (!['mash', 'pack', 'scoop'].includes(want.s.act)) this.input.rumble(0.25, 0.5, 70);
    tile.classList.remove('next', 'bad'); tile.classList.add('ok'); this.at++; const next = this.keys[this.at]; this.tiles[this.at]?.classList.add('next');
    if (next.g !== want.g) { this.groups[want.g].classList.add('ok'); this.say(next.s.call); } else if (this.recipe.words[this.at]) this.say(this.recipe.words[this.at]);
    if (next.k === 'confirm') { this.ring = -0.45; this.beat = 0; }
  }
  pull(off) {
    const q = off < TIGHT ? 2 : off < SNUG ? 1 : 0, r = this.recipe; this.knot = q; this.at++; this.ring = -1; this.grade = grade(this.misses, q); this.$.knot.classList.remove('on'); this.tiles[this.keys.length - 1].className = `tile ${q ? 'ok' : 'bad'}`; this.groups[this.groups.length - 1].classList.add('ok');
    this.bench.work('tie', q); if (!r.cook && !r.pick) this.sound.tie(q); this.input.rumble(0.5 + q * 0.25, 0.5 + q * 0.25, 120 + q * 60); this.say((r.cook || r.pick ? ['Not quite', 'Well timed', 'Just right!'] : ['Loose knot', 'Snug', 'Tight!'])[q], q > 1 ? 'gold' : ''); this.$.stage.classList.toggle('flash', q === 2);
    for (const id of this.ids) this.bag.take(id); this.made = this.bag.give(r, r.yields[this.grade], this.ids.find((id) => ITEM[id].kind === r.keeps)); this.phase = 'tied'; this.t = 0; this.$.ft.innerHTML = '<span>&nbsp;</span>';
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
    const d = hit('right') - hit('left'); if (d) { const l = this.book, n = l.length; this.choose(l[(l.indexOf(this.recipe) + d + n) % n]); return null; } const e = hit('down') - hit('up'); if (e && this.recipe.pick) { const n = FUNGI.length; this.swap(FUNGI[(FUNGI.indexOf(this.cap) + e + n) % n]); return null; }
    if (hit('confirm')) this.phase === 'done' && !this.canMake() ? this.toPick() : this.start(); else if (this.book === DISHES) return null; else if (hit('prev')) return 'prev'; else if (hit('next')) return 'next';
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
  /** Small picture of something made here. of: what went into it. */
  icon(kind, of) { return this.bench.icon(of, kind); }

  draw() {
    const { hud, recipe: r } = this, $ = this.$, K = (a) => hud.key(a), play = this.phase === 'play' || this.phase === 'tied', done = this.phase === 'done'; this.root.dataset.phase = this.phase; if (!done && this.phase !== 'tied') $.stage.classList.remove('flash');
    const cook = this.book === DISHES; $.head.innerHTML = play ? r.name : cook ? 'Cooking' : this.bag.tabs(); if (!play && !cook) hud.hookTabs($.head);
    if (!play || !this.tiles || this.phase === 'play' && this.at === 0) {
      let n = 0; $.combo.innerHTML = r.steps.map((s) => `<div class="group"><div>${s.keys.map((k) => { const i = n++; return `<i class="tile ${k === 'confirm' ? 'key' : 'd-' + k} ${done ? 'ok' : play && i === 0 ? 'next' : ''}">${k === 'confirm' ? K('dodge') : ARROW}</i>`; }).join('')}</div><span>${s.name}</span></div>`).join('');
      this.tiles = [...$.combo.querySelectorAll('.tile')]; this.groups = [...$.combo.querySelectorAll('.group')];
    } else this.tiles[this.keys.length - 1].innerHTML = K('dodge');
    $.knot.classList.remove('on'); if (!play) $.call.className = 'call';
    const full = this.bag.full(r), can = this.canMake(), caps = r.pick && !play ? `<div class="caps">${K('up')}${FUNGI.map((id) => `<a class="${id === this.cap ? 'on' : ''}" data-c="${id}" style="--c:${BREWS[id].color}" title="${ITEM[id].name}"><img src="${hud.icons[id]}" alt=""><u>${this.bag.count(id)}</u></a>`).join('')}${K('down')}</div>` : '';
    if (done) { $.won.className = 'won g' + this.grade; $.won.innerHTML = `<b>${GRADES[this.grade]}</b><span>${this.made} ${r.made[this.made === 1 ? 0 : 1]}</span><small>${this.misses ? `${this.misses} slip${this.misses > 1 ? 's' : ''}` : 'No slips'}, ${cook || r.pick ? ['poor', 'good', 'perfect'][this.knot] + ' timing' : ['loose', 'snug', 'tight'][this.knot] + ' knot'}</small>`; void $.won.offsetWidth; $.won.classList.add('in'); } else $.won.className = 'won';
    const plan = this.plan(), icons = (n) => { const ids = plan ? [...new Set(plan.filter((id) => (n.item ? id === n.item : ITEM[id].kind === n.kind)))] : [n.item || ANY[n.kind]]; return ids.slice(0, 2).map((id) => `<img src="${hud.icons[id]}" alt="">`).join(''); };
    $.picks.innerHTML = play ? '' : K('left') + this.book.map((q, i) => `<a class="${q === r ? 'on' : ''}" data-i="${i}" title="${q.name}"><img src="${q.cook ? hud.icons[q.id] : this.icon(q.id, this.parts(this.plan(q), q)[0])}" alt=""><u>${this.bag.held(q)}</u>${q === r ? `<span>${q.cook ? q.name : ''}<small>${q.cook ? `${this.bag.held(q)} in the pouch` : `${this.bag.held(q)} of ${q.max}`}</small></span>` : ''}</a>`).join('') + K('right'); for (const a of $.picks.querySelectorAll('a')) a.onclick = () => this.choose(this.book[a.dataset.i]);
    $.info.innerHTML = `<h3>${r.name}</h3>${caps}${r.pick && hud.lasts(r.id, this.cap) || `<p>${r.desc}</p>`}<ul class="n${r.needs.length}">${r.needs.map((n) => `<li class="${this.has(n) >= n.n ? '' : 'short'}"><span class="ic">${icons(n)}</span>${n.label}<b>${this.has(n)} / ${n.n}</b></li>`).join('')}</ul>${r.cook ? hud.serves(r.id, `Perfect makes ${r.yields[2]}, rough ${r.yields[0]}.`) : `<p class="dim">A perfect job makes ${r.yields[2]}, a rough one ${r.yields[0]}.</p>`}<button class="eat on" ${can ? '' : 'disabled'}>${full ? (full === true ? 'Nothing more fits' : full) : can ? `${K('confirm')} Start` : 'Gather what is missing'}</button>`;
    const b = $.info.querySelector('button'); b.onclick = () => this.start(); for (const a of $.info.querySelectorAll('.caps a')) a.onclick = () => this.swap(a.dataset.c);
    $.ft.innerHTML = play ? `<span>${K('back')} Stop, nothing is used up</span>` : done ? `<span>${K('confirm')} ${can ? 'Make more' : 'Done'}</span><span>${K('left')} ${K('right')} Other recipe</span><span>${K('back')} Close</span>` : `<span>${K('back')} Close</span><span>${hud.input.device === 'kb' ? 'Arrow keys or WASD' : 'D-pad or left stick'} for the combination</span>`;
  }
}
