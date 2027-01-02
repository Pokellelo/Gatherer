// The market: what each stall deals in, what it pays and charges, and how demand and stock change over time.
import { ITEMS } from '../world/items.js';
import { hash2 } from '../core/math.js';

/** Keys match the town's spots; the number is the stall's `goods` in the village plan. deals: its own trade, paid better and kept in stock. */
export const STALLS = {
  stall0: { name: 'Mushroom stall', deals: (i) => i.kind === 'Mushroom' && i.rare < 3, trade: 'mushrooms' },
  stall1: { name: 'Potter', deals: (i) => i.rare === 3 || i.kind === 'Shell' || i.kind === 'Insect' || i.kind === 'Scale', trade: 'shells and rare curiosities' },
  stall2: { name: 'Herb stall', deals: (i) => ['Herb', 'Flower', 'Grain'].includes(i.kind), trade: 'herbs, flowers and rice' },
  stall3: { name: 'Weaver', deals: (i) => i.kind === 'Vine' || i.kind === 'Silk', trade: 'vines and silk' },
  stall4: { name: 'Fruit stall', deals: (i) => (i.kind === 'Berry' || i.kind === 'Fruit') && i.rare < 3, trade: 'berries and fruit' },
};
export const ROUND = 600; // seconds of play between deliveries
// Own trade and demand together pay 1.875 times the base price, always less than the charge, so reselling never earns.
const OWN = 1.25, WANTED = 1.5, CHARGE = 2;

export class Market {
  /** save: what data() returned in an earlier session. */
  constructor(save) { this.round = Math.max(0, Math.floor(+save?.round || 0)); this.t = Math.min(ROUND, Math.max(0, +save?.t || 0)); this.bought = { ...save?.bought }; this.demand(); }
  data() { return { round: this.round, t: Math.round(this.t), bought: this.bought }; }
  /** One common and one scarcer find are in demand each round. */
  demand() { const pick = (l, k) => l[Math.floor(hash2(this.round, k, 91) * l.length)].id; this.wanted = [pick(ITEMS.filter((i) => i.rare === 1), 1), pick(ITEMS.filter((i) => i.rare > 1 && !i.late), 2)]; }
  /** Returns true when fresh goods have come in. */
  update(dt) { this.t += dt; if (this.t < ROUND) return false; this.t = 0; this.round++; this.bought = {}; this.demand(); return true; }
  /** night: set while the lanterns of the night market are lit; every stall then pays the better price for anything. */
  night = false;
  /** More than 1 for somebody the village thinks well of. */
  favour = 1;
  get minutes() { return Math.max(1, Math.ceil((ROUND - this.t) / 60)); }

  /** Never as much as the stall would charge, or finds could be passed round for a profit. */
  pays(stall, item) { return Math.min(item.price * CHARGE - 1, Math.round(item.price * (this.night || STALLS[stall].deals(item) ? OWN : 1) * (this.wanted.includes(item.id) ? WANTED : 1) * this.favour)); }
  charges(item) { return item.price * CHARGE; }
  stock(stall, item) {
    if (!STALLS[stall].deals(item) || item.off) return 0; const [lo, hi] = [[], [6, 10], [2, 4], [0, 1]][item.rare];
    return Math.max(0, lo + Math.floor(hash2(this.round, ITEMS.indexOf(item), 92) * (hi - lo + 1)) - (this.bought[item.id] || 0));
  }
  buy(item) { this.bought[item.id] = (this.bought[item.id] || 0) + 1; }
}
