// Assembles the world and owns the per-frame render preparation (LOD, reflections, shadows).
import * as THREE from 'three';
import { WorldData } from './data.js';
import { Terrain } from './terrain.js';
import { Water } from './water.js';
import { makeSky } from './sky.js';
import { Vegetation } from './vegetation.js';
import { Landmarks } from './landmarks.js';
import { U, makeNoiseTexture, sunDir } from '../render/shared.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

export class World {
  async load(renderer, scene, quality, progress) {
    this.scene = scene; this.quality = quality;
    progress(0, 'Raising the mountains');
    this.data = new WorldData();
    await this.data.generate((p) => progress(p * 0.7, p < 0.5 ? 'Raising the mountains' : 'Filling the lakes'));
    U.uHeightTex.value = this.data.heightTex; U.uNormalTex.value = this.data.normalTex; U.uBiomeTex.value = this.data.biomeTex;
    U.uNoiseTex.value = makeNoiseTexture();
    progress(0.74, 'Growing the jungle'); await tick();
    this.veg = new Vegetation(renderer, this.data, quality);
    progress(0.88, 'Pitching the tents'); await tick();
    this.terrain = new Terrain(this.data);
    this.water = new Water();
    this.sky = makeSky();
    this.landmarks = new Landmarks(this.data, this.veg);
    scene.add(this.terrain.mesh, this.water.group, this.sky, this.veg.group, this.veg.far, this.landmarks.group);

    const sun = (this.sun = new THREE.DirectionalLight(U.uSunCol.value, 1));
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadow, quality.shadow);
    const c = sun.shadow.camera, e = (this.shadowR = 46);
    c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = 260;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 1.6;
    this.hemi = new THREE.HemisphereLight(U.uSkyAmb.value, U.uGndAmb.value, 1);
    scene.add(sun, sun.target, this.hemi);

    // Image-based light for metal and leather, captured from the sky itself.
    const envScene = new THREE.Scene(); envScene.add(makeSky());
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.15, 0.06) }));
    ground.position.y = -4; envScene.add(ground);
    const pm = new THREE.PMREMGenerator(renderer);
    this.env = pm.fromScene(envScene, 0.02, 0.1, 100).texture;
    pm.dispose();
    this.right = new THREE.Vector3(); this.upv = new THREE.Vector3(); this.c = new THREE.Vector3();
  }

  /** Ground including walkways. */
  ground(x, z, y = Infinity) {
    const g = this.data.height(x, z), w = this.landmarks.walkHeight(x, z);
    return w !== null && y > w - 0.9 ? Math.max(g, w) : g;
  }

  /** Keep the shadow frustum glued to the hunter, snapped to texels so edges do not crawl. */
  updateShadow(focus, forward) {
    const s = this.sun, c = this.c.copy(focus).addScaledVector(forward, this.shadowR * 0.45);
    const texel = (this.shadowR * 2) / this.quality.shadow;
    this.right.set(0, 1, 0).cross(sunDir).normalize(); this.upv.copy(sunDir).cross(this.right);
    const a = Math.round(c.dot(this.right) / texel) * texel, b = Math.round(c.dot(this.upv) / texel) * texel, d = c.dot(sunDir);
    c.set(0, 0, 0).addScaledVector(this.right, a).addScaledVector(this.upv, b).addScaledVector(sunDir, d);
    s.target.position.copy(c); s.position.copy(c).addScaledVector(sunDir, 130);
    s.target.updateMatrixWorld(); s.updateMatrixWorld();
  }

  reflectLevel(x, z) { return this.data.waterLevel(x, z); }

  renderReflection(renderer, camera, eye) {
    const on = this.quality.reflect && this.water.setup(camera, this.reflectLevel(camera.position.x, camera.position.z));
    this.water.uni.uReflOn.value = on ? 1 : 0;
    if (!on) return;
    const { terrain, veg, water, landmarks, scene } = this;
    const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    const hide = [veg.group, water.group, ...this.noReflect].filter((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const uD = veg.impMat.uniforms.uD.value, keep = [uD.x, uD.y]; uD.set(-2, -1); // impostors stand in for near trees
    terrain.select(water.cam, eye);
    renderer.setRenderTarget(water.rt); renderer.clear(); renderer.render(scene, water.cam); renderer.setRenderTarget(null);
    uD.set(...keep);
    hide.forEach((o) => (o.visible = true));
    renderer.shadowMap.autoUpdate = sh;
  }
  noReflect = [];
}
