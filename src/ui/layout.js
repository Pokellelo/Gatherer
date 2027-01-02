// Where the parts of the HUD stand. Untouched they stack up in their corners; one that was moved keeps its own place.
import { clamp } from '../core/math.js';

export const WIDGETS = { vitals: 'Status bars', quests: 'Requests', mini: 'Minimap', feed: 'New finds', tool: 'Item in hand', hints: 'Control hints' };
const CORNER = { vitals: 'tl', quests: 'tl', mini: 'tr', feed: 'tr', tool: 'br', hints: 'bl' }, IDS = Object.keys(WIDGETS), EDGE = 6;

export class Layout {
  /** els: the elements by name. saved: what data() returned in an earlier session, or anything at all. */
  constructor(els, saved) {
    this.els = els; this.at = {}; this.off = new Set();
    for (const id of IDS) {
      const s = saved?.[id]; if (!s || typeof s !== 'object') continue; if (s.off) this.off.add(id);
      if (['l', 'c', 'r'].includes(s.h) && ['t', 'b'].includes(s.v) && Number.isFinite(s.x) && Number.isFinite(s.y)) this.at[id] = { h: s.h, v: s.v, x: clamp(s.x, 0, 1), y: clamp(s.y, 0, 1) };
    }
    addEventListener('resize', () => this.place()); this.place();
    const grown = new ResizeObserver(() => this.place()); for (const id of IDS) grown.observe(els[id]); // longer names and more rows must not run off the screen
  }
  data() { return Object.fromEntries(IDS.filter((id) => this.at[id] || this.off.has(id)).map((id) => [id, { ...this.at[id], ...(this.off.has(id) ? { off: true } : {}) }])); }
  /** x and y are parts of the window: from the nearest edge, or to the middle of the widget for h = c. So each grows away from its edge. */
  place() {
    for (const id of IDS) {
      const e = this.els[id], a = this.at[id], [v, h] = a ? [a.v, a.h] : CORNER[id], s = e.style, W = innerWidth, H = innerHeight;
      for (const k of ['t', 'b', 'l', 'c', 'r']) e.classList.toggle(`at-${k}`, k === v || k === h); e.classList.toggle('moved', !!a); e.classList.toggle('off', this.off.has(id));
      s.left = s.right = s.top = s.bottom = s.transform = ''; if (!a) continue;
      const w = e.offsetWidth, x = a.h === 'c' ? clamp(a.x * W, w / 2, Math.max(w / 2, W - w / 2)) : clamp(a.x * W, 0, Math.max(0, W - w)), y = clamp(a.y * H, 0, Math.max(0, H - e.offsetHeight));
      s[a.h === 'r' ? 'right' : 'left'] = `${x}px`; s[a.v === 't' ? 'top' : 'bottom'] = `${y}px`; if (a.h === 'c') s.transform = 'translateX(-50%)';
    }
  }
  /** Put the upper left corner of a widget there. What shared its corner stays where it is. */
  put(id, left, top) { if (!this.at[id]) { const mates = IDS.filter((k) => CORNER[k] === CORNER[id] && !this.at[k]).map((k) => [k, this.els[k].getBoundingClientRect()]); for (const [k, r] of mates) this.pin(k, r.left, r.top, r.width, r.height); } const e = this.els[id]; this.pin(id, left, top, e.offsetWidth, e.offsetHeight); this.place(); }
  pin(id, left, top, w, h) {
    const W = innerWidth, H = innerHeight, l = clamp(left, EDGE, Math.max(EDGE, W - w - EDGE)), t = clamp(top, EDGE, Math.max(EDGE, H - h - EDGE)), mid = (l + w / 2) / W, side = mid < 0.36 ? 'l' : mid > 0.64 ? 'r' : 'c', v = t + h / 2 < H / 2 ? 't' : 'b';
    this.at[id] = { h: side, v, x: side === 'l' ? l / W : side === 'r' ? (W - l - w) / W : mid, y: v === 't' ? t / H : (H - t - h) / H };
  }
  nudge(id, dx, dy) { const r = this.els[id].getBoundingClientRect(); this.put(id, r.left + dx, r.top + dy); }
  toggle(id) { if (!this.off.delete(id)) this.off.add(id); this.place(); }
  reset() { this.at = {}; this.off.clear(); this.place(); }
}
