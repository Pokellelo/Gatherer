// What can be made, and the key combination that makes it. Each step is one part of the work at the bench.
// needs: an item id, or a kind of item (any berry will do). yields: how many come out of a rough, good and perfect job.
export const RECIPES = [
  {
    id: 'bait', name: 'Berry Bait', desc: 'Crushed berries in a banana leaf, tied with vine. Throw it and whatever has a nose comes to look.',
    needs: [{ kind: 'Berry', n: 3, label: 'Berries' }, { item: 'thao', n: 2, label: 'Climbing Vine' }],
    yields: [1, 2, 3], max: 12,
    steps: [
      { act: 'toss', name: 'Toss', call: 'Toss the berries in', keys: ['up', 'up'] },
      { act: 'mash', name: 'Crush', call: 'Crush them', keys: ['down', 'down'] },
      { act: 'wrap', name: 'Wrap', call: 'Wind the vine', keys: ['left', 'right', 'left', 'right'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
];
export const GRADES = ['Rough', 'Good', 'Perfect'];
/** misses: wrong keys. knot: 0 loose, 1 snug, 2 tight. */
export const grade = (misses, knot) => { const s = (misses === 0 ? 2 : misses <= 2 ? 1 : 0) + knot; return s === 4 ? 2 : s >= 2 ? 1 : 0; };
