// What can be made, and the key combination that makes it. Each step is one part of the work at the bench.
// needs: an item id, or a kind of item (any berry will do). yields: how many come out of a rough, good and perfect job.
// keeps: the kind of ingredient the finished thing remembers. words: praise after so many right keys. made: one, several.
export const RECIPES = [
  {
    id: 'bait', name: 'Berry Bait', desc: 'Crushed berries in a banana leaf, tied with vine. Throw it and whatever has a nose comes to look.',
    needs: [{ kind: 'Berry', n: 3, label: 'Berries' }, { item: 'thao', n: 2, label: 'Climbing Vine' }],
    yields: [1, 2, 3], max: 12, keeps: 'Berry', words: { 7: 'Ready' }, made: ['bait', 'baits'],
    steps: [
      { act: 'toss', name: 'Toss', call: 'Toss the berries in', keys: ['up', 'up'] },
      { act: 'mash', name: 'Crush', call: 'Crush them', keys: ['down', 'down'] },
      { act: 'wrap', name: 'Wrap', call: 'Wind the vine', keys: ['left', 'right', 'left', 'right'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'doze', name: 'Lotus Bait', desc: 'Blue lotus ground into the berries. Whatever eats it has to lie down and sleeps like a stone.',
    needs: [{ kind: 'Berry', n: 3, label: 'Berries' }, { item: 'bua', n: 2, label: 'Blue Lotus' }, { item: 'thao', n: 1, label: 'Climbing Vine' }],
    yields: [1, 1, 2], max: 4, keeps: 'Berry', words: { 4: 'Finer', 5: 'Smooth', 8: 'Nearly' }, made: ['lotus bait', 'lotus baits'],
    steps: [
      { act: 'toss', name: 'Toss', call: 'Toss everything in', keys: ['up', 'up'] },
      { act: 'grind', name: 'Grind', call: 'Grind it, round and round', keys: ['left', 'down', 'right', 'up'] },
      { act: 'wrap', name: 'Wrap', call: 'Wind the vine', keys: ['right', 'left', 'right'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'smoke', name: 'Smoke Ball', desc: 'Mushroom dust packed in dry leaves. It bursts where it lands, and nothing sees through the cloud. Throw it and run.',
    needs: [{ kind: 'Mushroom', n: 3, label: 'Mushrooms' }, { kind: 'Herb', n: 1, label: 'Herb' }, { item: 'thao', n: 1, label: 'Climbing Vine' }],
    yields: [1, 2, 3], max: 6, keeps: 'Mushroom', words: { 4: 'Finer', 5: 'Like flour', 7: 'Once more' }, made: ['smoke ball', 'smoke balls'],
    steps: [
      { act: 'toss', name: 'Toss', call: 'Toss the mushrooms in', keys: ['up', 'up'] },
      { act: 'grind', name: 'Grind', call: 'Grind them to dust', keys: ['right', 'down', 'left', 'up'] },
      { act: 'pack', name: 'Pack', call: 'Press it together', keys: ['down', 'down'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'clap', name: 'Coconut Clapper', desc: 'Two shells on a wound-up vine. Throw it and be gone: soon it clatters loud enough to wake a drake, and that will come to look.',
    needs: [{ item: 'maphrao', n: 1, label: 'Young Coconut' }, { item: 'thao', n: 2, label: 'Climbing Vine' }],
    yields: [1, 1, 2], max: 4, keeps: 'Fruit', words: { 1: 'Strike!', 3: 'And the other', 7: 'Tighter', 8: 'Once more' }, made: ['clapper', 'clappers'],
    steps: [
      { act: 'split', name: 'Split', call: 'Raise the blade', keys: ['up', 'down'] },
      { act: 'scoop', name: 'Hollow', call: 'Scrape the shells out', keys: ['left', 'right'] },
      { act: 'string', name: 'String', call: 'Pull the vine through', keys: ['up', 'up'] },
      { act: 'wind', name: 'Wind up', call: 'Wind it up', keys: ['right', 'right', 'right'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'trap', name: 'Pit Trap Kit', desc: 'A net of vine with leaves woven in, and a small spade. Spread over a deep hole it looks like solid ground.',
    needs: [{ item: 'thao', n: 4, label: 'Climbing Vine' }, { kind: 'Herb', n: 3, label: 'Herbs' }],
    yields: [1, 1, 2], max: 3, keeps: 'Herb', words: { 2: 'Nice', 8: 'Nearly' }, made: ['trap kit', 'trap kits'],
    steps: [
      { act: 'lay', name: 'Lay', call: 'Lay the vines crosswise', keys: ['left', 'left', 'up', 'up'] },
      { act: 'pull', name: 'Pull', call: 'Pull the net tight', keys: ['down', 'down'] },
      { act: 'leaf', name: 'Weave', call: 'Weave the leaves in', keys: ['right', 'up', 'left'] },
      { act: 'tie', name: 'Roll up', call: 'Tie it when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'web', name: 'Web Trap', desc: 'Golden silk on crossed sticks. Strung from a tree it is up in seconds, and whatever runs into it hangs there kicking for a moment.',
    needs: [{ item: 'yai', n: 3, label: 'Golden Silk' }, { item: 'thao', n: 2, label: 'Climbing Vine' }],
    yields: [1, 1, 2], max: 4, keeps: 'Silk', words: { 1: 'Across', 5: 'Keep it tight', 8: 'Faster!', 9: 'Nearly' }, made: ['web trap', 'web traps'],
    steps: [
      { act: 'cross', name: 'Cross', call: 'Cross the sticks', keys: ['left', 'right'] },
      { act: 'spin', name: 'Wind', call: 'Wind the silk, round and round', keys: ['up', 'right', 'down', 'left', 'up', 'right', 'down', 'left'] },
      { act: 'tie', name: 'Tie', call: 'Pull when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'small', name: 'Small Bottle', desc: '', pick: 'Mushroom',
    needs: [{ item: 'khon', n: 2, label: 'Termite Mushroom' }, { kind: 'Herb', n: 1, label: 'Herb' }],
    yields: [1, 1, 2], max: 4, keeps: 'Mushroom', words: { 1: 'And the herb', 3: 'It takes colour', 5: 'Nearly', 7: 'Pour', 8: 'To the brim' }, made: ['small bottle', 'small bottles'],
    steps: [
      { act: 'steep', name: 'Steep', call: 'Drop the mushrooms in', keys: ['down', 'down'] },
      { act: 'whirl', name: 'Swirl', call: 'Swirl the flask', keys: ['left', 'right', 'left', 'right'] },
      { act: 'decant', name: 'Pour', call: 'Lift it off the fire', keys: ['up', 'right', 'right'] },
      { act: 'tie', name: 'Cork', call: 'Cork it when the ring closes', keys: ['confirm'] },
    ],
  },
  {
    id: 'long', name: 'Long Bottle', desc: '', pick: 'Mushroom',
    needs: [{ item: 'khon', n: 3, label: 'Termite Mushroom' }, { kind: 'Herb', n: 2, label: 'Herbs' }],
    yields: [1, 1, 2], max: 3, keeps: 'Mushroom', words: { 2: 'And the herbs', 4: 'Hotter!', 7: 'It takes colour', 10: 'Pour', 11: 'To the brim' }, made: ['long bottle', 'long bottles'],
    steps: [
      { act: 'steep', name: 'Steep', call: 'Drop the mushrooms in', keys: ['down', 'down', 'down'] },
      { act: 'kindle', name: 'Kindle', call: 'Wake the flame', keys: ['up', 'up'] },
      { act: 'whirl', name: 'Swirl', call: 'Swirl it, round and round', keys: ['left', 'up', 'right', 'down'] },
      { act: 'decant', name: 'Pour', call: 'Lift it off the fire', keys: ['up', 'right', 'right'] },
      { act: 'tie', name: 'Cork', call: 'Cork it when the ring closes', keys: ['confirm'] },
    ],
  },
];
export const GRADES = ['Rough', 'Good', 'Perfect'];
/** misses: wrong keys. knot: 0 loose, 1 snug, 2 tight. */
export const grade = (misses, knot) => { const s = (misses === 0 ? 2 : misses <= 2 ? 1 : 0) + knot; return s === 4 ? 2 : s >= 2 ? 1 : 0; };
