// The hunter: one skeleton, one skinned mesh and whatever outfit is worn (outfits.js).
import * as THREE from 'three';
import { BONES, BONE_NAMES, Skin, creatureMaterial } from './skin.js';
import { BASE, OUTFITS, dress } from './outfits.js';

export const C = BASE;

export function createHunter(env, outfit = 'trail') {
  const skin = creatureMaterial(env, true), bones = {}, list = [], made = new Map();
  for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; if (p) { const q = BONES[p]; b.position.set(x - q[1], y - q[2], z - q[3]); bones[p].add(b); } else b.position.set(x, y, z); bones[n] = b; list.push(b); }
  const geometry = (id) => { if (!made.has(id)) { const s = new Skin(), used = new Set(); dress(s, id); s.sw.forEach((w, i) => { if (w > 0.02) used.add(BONE_NAMES[s.si[i]]); }); made.set(id, [s.geometry(), used]); } return made.get(id); };
  const mesh = new THREE.SkinnedMesh(geometry(outfit)[0], skin.material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(bones.hips, mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  return { root, mesh, bones, damage: skin.damage, outfit, used: geometry(outfit)[1], /** Change clothes; used: the bones that carry something, so that only those swing. */ wear(id) { if (OUTFITS[id]) [mesh.geometry, this.used] = geometry((this.outfit = id)); } };
}
