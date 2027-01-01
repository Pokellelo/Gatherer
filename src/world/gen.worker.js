import { WorldGen } from './worldgen.js';
let gen = null, heights = null;
self.onmessage = (e) => {
  const { id, job, a, b, H } = e.data;
  gen ||= new WorldGen();
  if (H) heights = H;
  if (job === 'heights') {
    const out = gen.fillHeights(a, b);
    self.postMessage({ id, out }, [out.buffer]);
  } else {
    const out = gen.fillMaps(heights, a, b);
    self.postMessage({ id, out }, [out.normal.buffer, out.biome.buffer]);
  }
};
