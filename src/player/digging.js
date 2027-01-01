// What the hunter holds while working on a pit: a spade, a length of bamboo, an armful of leaves. All of them follow the two hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heart, mix, tint } from '../world/gatherables.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Handle end at the origin, blade down along -y, its flat side towards +z. About 1.25 m long. */
export function spade() {
  const wood = (x, y, z) => mix('#6b4526', '#a77748', 0.4 + 0.3 * Math.sin(y * 31 + x * 90) + 0.3 * Math.sin(z * 120)), iron = (x, y) => mix('#8f969c', '#4b4f54', 0.35 + 0.35 * Math.sin(x * 40 + y * 23) + (y > -1.0 ? 0.3 : 0)), P = [];
  P.push(tint(new THREE.CylinderGeometry(0.0165, 0.0185, 0.94, 10, 6).translate(0, -0.47, 0), wood), tint(new THREE.CapsuleGeometry(0.0175, 0.1, 4, 10).rotateZ(Math.PI / 2), wood), tint(new THREE.CylinderGeometry(0.024, 0.02, 0.16, 10).translate(0, -0.93, 0), iron));
  const g = new THREE.BoxGeometry(0.2, 0.3, 0.008, 8, 8, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), t = 0.5 - y / 0.3, w = 1 - 0.55 * Math.max(0, (t - 0.62) / 0.38) ** 2; q.setXYZ(i, x * w, y - 1.14 - 0.02 * (1 - Math.abs(x) * 10) * t, q.getZ(i) + 1.6 * x * x + 0.05 * t * t); } g.computeVertexNormals(); P.push(tint(g, iron)); return mergeGeometries(P.map((o) => { if (o.index) o = o.toNonIndexed(); o.deleteAttribute('uv'); return o; }));
}
const bamboo = () => tint(new THREE.CylinderGeometry(0.036, 0.042, 3, 8, 30).translate(0, -0.9, 0), (x, y) => { const n = Math.abs((y * 2.2) % 1); return mix('#a9a05a', '#5d5a2a', n > 0.94 ? 1 : 0.3 * n); });
const armful = () => mergeGeometries(Array.from({ length: 13 }, (_, i) => heart(V(0.07 * Math.cos(i * 2.4), 0.03 + 0.012 * i, 0.07 * Math.sin(i * 2.4)), i * 2.4, 0.24 + 0.02 * (i % 4), 1.25 - 0.05 * i, ['#3f7428', '#6b5a2a', '#4c7a2a'][i % 3], ['#8fbf4c', '#b08a4a', '#a9b65a'][i % 3])));

export class Digging {
  constructor(player, mat) {
    this.player = player; this.parts = { dig: new THREE.Mesh(spade(), mat), lay: new THREE.Mesh(bamboo(), mat), strew: new THREE.Mesh(armful(), mat) }; for (const m of Object.values(this.parts)) { m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; player.model.add(m); } this.a = V(); this.b = V(); this.was = 0;
  }
  /** Call once the hunter has moved. ready: the spade is carried in both hands while choosing a place. Returns what the hands just did: 'cut', 'fling', 'set', 'strew' or nothing. */
  update(ready) {
    const p = this.player, act = p.state === 'gather' ? p.item.act : null, k = act ? p.t / p.item.time : 0, c = (k * 2) % 1, B = p.anim.bones, { a, b } = this; let e = null;
    for (const n in this.parts) this.parts[n].visible = n === (act === 'unlay' ? '' : act || (ready ? 'dig' : '')) && p.anim.w[act ? 'gather' : 'spade'] > 0.35;
    if (act) { const past = (t) => (this.was < t || this.was > c + 0.3) && c >= t; if (act === 'dig') e = past(0.36) ? 'cut' : past(0.72) ? 'fling' : null; else e = past(act === 'strew' ? 0.42 : 0.62) ? (act === 'strew' ? 'strew' : 'set') : null; this.was = c; } else { this.was = 1; if (!ready) return null; }
    const m = this.parts[act === 'strew' ? 'strew' : act === 'lay' ? 'lay' : 'dig'], r = p.model; r.updateMatrixWorld(true); r.worldToLocal(B.handL.getWorldPosition(a)); r.worldToLocal(B.handR.getWorldPosition(b));
    if (m === this.parts.strew) { m.position.copy(a).add(V(-0.04, 0.05, 0.06)); m.scale.setScalar(1); return e; }
    const y = a.clone().sub(b).normalize(), x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = V().crossVectors(x, y); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(a).addScaledVector(y, 0.03).addScaledVector(V(0, -0.045, 0.02), 1); if (act === 'lay') m.visible &&= c < 0.68 && c > 0.04; return e;
  }
  /** Where the blade is, out in the world. */
  tip() { return this.player.model.localToWorld(V(0, -1.2, 0.03).applyQuaternion(this.parts.dig.quaternion).add(this.parts.dig.position)); }
  hand() { return this.player.anim.bones.handR.getWorldPosition(V()); }
}
