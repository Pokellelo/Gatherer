// What the hunter walks on. It follows the thresholds by which terrain.js paints the ground, so that a step sounds like what you see.
/** kind of ground at p, for core/steps.js. depth: metres of water over it. */
export function underfoot(world, p, depth = 0) {
  const d = world.data, l = world.landmarks; if (depth > 0.28) return 'wade'; if (depth > 0.04) return 'water';
  const deck = l.walkHeight(p.x, p.z); if (deck !== null && p.y > deck - 0.5) return l.tread; if (world.pits?.under(p, 1.75)) return 'twigs';
  const forest = d.bio(p.x, p.z, 0), sand = d.bio(p.x, p.z, 2) * (1 - 0.6 * forest) > 0.45, path = d.bio(p.x, p.z, 3) > 0.48;
  if (d.slope(p.x, p.z) > 1.02) return 'stone'; if (sand) return depth > -0.12 ? 'mud' : 'sand'; if (depth > -0.3) return 'mud'; if (path) return 'dirt';
  return forest > 0.72 ? 'leaves' : d.bio(p.x, p.z, 1) > 0.42 ? 'gold' : 'grass';
}
