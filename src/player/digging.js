// What the hunter holds while working: a spade, a length of bamboo or an armful of leaves for a pit, silk on its sticks for a web, a knife to prise something off. All of them follow the two hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heart, mix, tint } from '../world/gatherables.js';
import { madeGeometry } from '../craft/made.js';
import { digger, igniter, knife } from './blades.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bamboo = () => tint(new THREE.CylinderGeometry(0.036, 0.042, 3, 8, 30).translate(0, -0.9, 0), (x, y) => { const n = Math.abs((y * 2.2) % 1); return mix('#a9a05a', '#5d5a2a', n > 0.94 ? 1 : 0.3 * n); });
const armful = () => mergeGeometries(Array.from({ length: 13 }, (_, i) => heart(V(0.07 * Math.cos(i * 2.4), 0.03 + 0.012 * i, 0.07 * Math.sin(i * 2.4)), i * 2.4, 0.24 + 0.02 * (i % 4), 1.25 - 0.05 * i, ['#3f7428', '#6b5a2a', '#4c7a2a'][i % 3], ['#8fbf4c', '#b08a4a', '#a9b65a'][i % 3])));

export class Digging {
  constructor(player, mat) {
    this.player = player; this.parts = { dig: new THREE.Mesh(digger(), mat), lay: new THREE.Mesh(bamboo(), mat), strew: new THREE.Mesh(armful(), mat), spin: new THREE.Mesh(madeGeometry('web', 'yai'), mat), prise: new THREE.Mesh(knife(), mat), flint: new THREE.Mesh(igniter()[0], mat), strike: new THREE.Mesh(igniter()[1], mat), focus: new THREE.Mesh(igniter('glass')[1], mat), line: new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5), new THREE.MeshBasicMaterial({ color: 0xe8cf86 })) }; for (const m of Object.values(this.parts)) { m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; player.model.add(m); } this.a = V(); this.b = V(); this.was = 0; this.to = null; // to: where the thread in the hunter's hands leads
  }
  /** Takes the makes that are in the ankle pouch: { knife, digger, fire }. */
  equip(a) { const P = this.parts; P.prise.geometry = knife(a.knife); P.dig.geometry = digger(a.digger); const [l, r] = igniter(a.fire); if (l) { P.flint.geometry = l; P.strike.geometry = r; } else P.focus.geometry = r; }
  /** Call once the hunter has moved. ready: the spade is carried in both hands while choosing a place. Returns what the hands just did: 'cut', 'fling', 'set', 'strew', 'silk', 'pry', 'heave', 'slice', 'spark' or nothing. */
  update(ready) {
    const p = this.player, act = p.state === 'gather' ? p.item.act : null, k = act ? p.t / p.item.time : 0, c = (k * (act === 'prise' ? 3 : 2)) % 1, B = p.anim.bones, { a, b } = this; let e = null;
    const slice = !act && p.state === 'gather' && p.item.blade; for (const n in this.parts) this.parts[n].visible = n === (act === 'unlay' ? '' : act || (slice ? 'prise' : ready ? 'dig' : '')) && p.anim.w[act || slice ? 'gather' : 'spade'] > 0.35; this.parts.flint.visible = this.parts.strike.visible;
    this.parts.line.visible = false; if (slice) return this.cut((p.t / p.item.time) % 1); if (act === 'heave') { const was = this.was; this.was = c; return was < 0.34 && c >= 0.34 ? 'heave' : null; } if (act === 'spin' || act === 'prise') return this.fine(act, c); if (act === 'strike' || act === 'focus') return this.ignite(act, k % 1);
    if (act) { const past = (t) => (this.was < t || this.was > c + 0.3) && c >= t; if (act === 'dig') e = past(0.36) ? 'cut' : past(0.72) ? 'fling' : null; else e = past(act === 'strew' ? 0.42 : 0.62) ? (act === 'strew' ? 'strew' : 'set') : null; this.was = c; } else { this.was = 1; if (!ready) return null; }
    const m = this.parts[act === 'strew' ? 'strew' : act === 'lay' ? 'lay' : 'dig'], r = p.model; r.updateMatrixWorld(true); r.worldToLocal(B.handL.getWorldPosition(a)); r.worldToLocal(B.handR.getWorldPosition(b));
    if (m === this.parts.strew) { m.position.copy(a).add(V(-0.04, 0.05, 0.06)); m.scale.setScalar(1); return e; }
    const y = a.clone().sub(b).normalize(), x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = V().crossVectors(x, y); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(a).addScaledVector(y, 0.03).addScaledVector(V(0, -0.045, 0.02), 1); if (act === 'lay') m.visible &&= c < 0.68 && c > 0.04; return e;
  }
  /** The knife goes to the stalk as the hand reaches for a plant. */
  cut(c) {
    const p = this.player, r = p.model, m = this.parts.prise, { b } = this, was = this.was; this.was = c; r.updateMatrixWorld(true); r.worldToLocal(p.anim.bones.handR.getWorldPosition(b)); const k = Math.sin(Math.PI * Math.min(1, c * 1.15)), y = V(-0.55 + 0.25 * k, 0.1 + 0.2 * (1 - k), -0.85).normalize(), x = V().crossVectors(y, V(0, 1, 0)).normalize(), z = V().crossVectors(x, y); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(b).add(V(0.0, -0.06, 0.03)); m.scale.setScalar(1.05); return was < 0.34 && c >= 0.34 ? 'slice' : null;
  }
  /** Steel on flint, or a lens over the tinder. */
  ignite(act, c) {
    const p = this.player, r = p.model, B = p.anim.bones, { a, b } = this, was = this.was, P = this.parts; this.was = c; r.updateMatrixWorld(true); r.worldToLocal(B.handL.getWorldPosition(a)); r.worldToLocal(B.handR.getWorldPosition(b)); if (act === 'focus') { P.focus.position.copy(b).add(V(0.02, -0.02, 0.1)); P.focus.rotation.set(-1.25, 0, 0.15); return was < 0.8 && c >= 0.8 ? 'spark' : null; }
    P.flint.position.copy(a).add(V(-0.02, -0.07, 0.06)); P.flint.rotation.set(0.95, 0, 0.35); P.strike.position.copy(b).add(V(0.02, -0.06, 0.05)); P.strike.rotation.set(0.5, 1.2, 0); return was < 0.4 && c >= 0.4 ? 'spark' : null;
  }
  /** Work for the fingers: silk and knife. */
  fine(act, c) {
    const p = this.player, r = p.model, B = p.anim.bones, m = this.parts[act], { a, b } = this, was = this.was; this.was = c; r.updateMatrixWorld(true); r.worldToLocal(B.handL.getWorldPosition(a)); r.worldToLocal(B.handR.getWorldPosition(b));
    if (act === 'spin') { const l = this.parts.line; m.position.copy(a).add(V(0.01, 0.02, 0.05)); m.rotation.set(-0.3, 0.3, -(p.t * 9)); m.scale.setScalar(0.9); if (this.to && m.visible) { const e = r.worldToLocal(this.to.clone()).sub(b), d = e.length(); l.visible = true; l.position.copy(b).addScaledVector(e, 0.5); l.scale.set(1, d, 1); l.quaternion.setFromUnitVectors(V(0, 1, 0), e.divideScalar(d || 1)); } return c < was ? 'silk' : null; }
    const dir = V(0.16, -0.16 + 0.5 * Math.sin(Math.PI * c), 1).normalize(), y = dir.negate(), x = V(0, 0, 0).crossVectors(y, V(0, 1, 0)).normalize(), z = V().crossVectors(x, y); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(b).add(V(0.02, -0.03, 0.03)); m.scale.setScalar(1.25); return was < 0.36 && c >= 0.36 ? 'pry' : null;
  }
  /** Where the blade is, out in the world. */
  tip() { return this.player.model.localToWorld(V(0, -1.2, 0.03).applyQuaternion(this.parts.dig.quaternion).add(this.parts.dig.position)); }
  hand() { return this.player.anim.bones.handR.getWorldPosition(V()); }
}
