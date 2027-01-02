// What a good meal or a brew does for a while. Like clothes, every number in `does` multiplies something the hunter is good at, see wardrobe.js.
const A = (d, more = '') => `<path d="${d}" ${more}/>`;
export const BOONS = {
  legs: { name: 'Strong Legs', text: 'Dashing and swimming tire you less', color: '#e8a33a', does: { tire: 0.7 }, icon: A('M9 3h6l1 8 4 6v4H8v-5L7 11z') },
  grip: { name: 'Sure Grip', text: 'Climbing takes less strength', color: '#d9793a', does: { climb: 0.7 }, icon: A('M6 11V6a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v8c0 4-3 6-6 6s-5-2-7-6l-2-4c1-1 2-1 3 0z') },
  swift: { name: 'Light Feet', text: 'You run faster', color: '#8fc45a', does: { run: 1.07 }, icon: A('M3 9h9M2 13h7M4 17h6', 'fill="none" stroke="currentColor" stroke-width="2"') + A('M12 4l9 8-9 8 3-8z') },
  breath: { name: 'Deep Breath', text: 'A breath lasts longer under water', color: '#5fc6e8', does: { air: 1.35, swim: 1.1 }, icon: '<circle cx="9" cy="15" r="5.5"/><circle cx="17" cy="9" r="3.6"/><circle cx="11" cy="4.5" r="2.2"/>' },
  sated: { name: 'Well Fed', text: 'You get hungry half as fast', color: '#e06a4a', does: { hunger: 0.5 }, icon: A('M3 11h18c0 5-3 9-9 9s-9-4-9-9z') + A('M9 8c-1-2 1-2 0-4M14 8c-1-2 1-2 0-4', 'fill="none" stroke="currentColor" stroke-width="2"') },
  fresh: { name: 'Cool and Fresh', text: 'Stamina comes back faster', color: '#7fe0b0', does: { regen: 1.6 }, icon: A('M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z') },
  // from the bottles in the leg pouch
  stone: { name: 'Stone Skin', text: 'Blows and falls hurt less', color: '#d9a877', does: { tough: 0.45 }, icon: A('M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5z') },
  tireless: { name: 'Tireless', text: 'Dashing and climbing hardly tire you', color: '#ffb81c', does: { tire: 0.4, climb: 0.5, regen: 1.5 }, icon: A('M13 2 5 13h5l-2 9 11-13h-6z') },
  mend: { name: 'Mending', text: 'Wounds close by themselves', color: '#f0503c', does: { mend: 4 }, icon: A('M12 21C4 15 2 11 2 7.8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3.2-2 7.2-10 13.2z') },
  ghost: { name: 'Hardly There', text: 'Creatures look past you', color: '#7ce6ff', does: { sight: 0.25, scent: 0.2, noise: 0.5 }, icon: A('M12 2a8 8 0 0 1 8 8v12l-3-2-2.5 2-2.5-2-2.5 2L7 20l-3 2V10a8 8 0 0 1 8-8zM9 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z', 'fill-rule="evenodd"') },
  veil: { name: 'Starlight Veil', text: 'Harder to see, hear and smell', color: '#3fd6ff', does: { sight: 0.65, scent: 0.5, noise: 0.7 }, icon: A('M15 2a10 10 0 1 0 7 14A8.5 8.5 0 0 1 15 2z') },
};
const clean = (v) => (Number.isFinite(+v) ? Math.max(0, Math.min(3600, +v)) : 0);

export class Boons {
  /** save: what data() returned earlier. */
  constructor(save) { this.list = new Map(); this.over = []; if (save && typeof save === 'object') for (const k in save) if (Object.hasOwn(BOONS, k) && clean(save[k][0])) this.list.set(k, { t: clean(save[k][0]), T: Math.max(clean(save[k][1]), clean(save[k][0])) }); }
  data() { return Object.fromEntries([...this.list].map(([k, o]) => [k, [Math.round(o.t), Math.round(o.T)]])); }
  /** A second helping of the same does not add up, it only starts anew. */
  add(id, sec) { const o = this.list.get(id); this.list.set(id, { t: Math.max(o?.t || 0, sec), T: Math.max(o?.T || 0, sec) }); }
  has(id) { return this.list.has(id); }
  /** What everything at work does to a set of abilities. */
  on(kit) { const o = { ...kit }; for (const k of this.list.keys()) for (const a in BOONS[k].does) o[a] = (o[a] ?? 1) * BOONS[k].does[a]; return o; }
  /** Returns true when one has worn off; its name is then in `over`. */
  update(dt) { let gone = false; for (const [k, o] of this.list) if ((o.t -= dt) <= 0) { this.list.delete(k); this.over.push(BOONS[k].name); gone = true; } return gone; }
}
