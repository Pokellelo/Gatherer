// The hunter: one skeleton, one skinned mesh and whatever outfit is worn (outfits.js).
import * as THREE from 'three';
import { BONES, BONE_NAMES, Skin, creatureMaterial } from './skin.js';
import { BASE, OUTFITS, dress, ankleTools, legPouch, vials } from './outfits.js';

export const C = BASE;

export function createHunter(env, outfit = 'trail') {
  const skin = creatureMaterial(env, true), bones = {}, list = [], made = new Map();
  for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const geometry = (id) => { if (!made.has(id)) { const s = new Skin(), used = new Set(); dress(s, id); s.sw.forEach((w, i) => { if (w > 0.02) used.add(BONE_NAMES[s.si[i]]); }); made.set(id, [s.geometry(), used]); } return made.get(id); };
  const mesh = new THREE.SkinnedMesh(geometry(outfit)[0], skin.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(bones.hips, mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  const part = () => { const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), skin.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = m.visible = false; root.add(m); m.bind(mesh.skeleton, new THREE.Matrix4()); return m; }, build = (fn) => { const s = new Skin(); fn(s); return s.geometry(); }, leather = new Map(), pouch = part(), glass = part(), blades = part(); let inside = '', worn = '';
  return { root, mesh, bones, /** What looks out of the ankle pouch: { knife, digger, fire }. */ strap(what) { const k = [what.knife, what.digger, what.fire].join(); blades.visible = true; if (k === worn) return; worn = k; blades.geometry.dispose(); blades.geometry = build((s) => ankleTools(s, this.outfit, what)); }, /** What hangs on the right leg. on: the pouch is worn; small, long: the colours of its bottles, null where none is. */ carry(on, small, long) {
    pouch.visible = on; glass.visible = on && [...small, ...long].some(Boolean); if (!on) return; const id = this.outfit; if (!leather.has(id)) leather.set(id, build((s) => legPouch(s, id))); pouch.geometry = leather.get(id);
    const k = [id, ...small, ...long].join(); if (k === inside || !glass.visible) return; inside = k; glass.geometry.dispose(); glass.geometry = build((s) => vials(s, id, small, long));
  }, damage: skin.damage, outfit, used: geometry(outfit)[1], /** Change clothes; used: the bones that carry something, so that only those swing. */ wear(id) { if (OUTFITS[id]) [mesh.geometry, this.used] = geometry((this.outfit = id)); } };
}
