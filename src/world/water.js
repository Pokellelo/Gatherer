// Sea, lakes and rivers. A single planar reflection follows whichever water surface is closest.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';
import { GLSL_SKY } from './sky.js';
import { LAKES } from './layout.js';

export class Water {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType });
    this.cam = new THREE.PerspectiveCamera();
    this.uni = {
      uRefl: { value: this.rt.texture }, uReflMat: { value: new THREE.Matrix4() }, uReflLevel: { value: 0 }, uReflOn: { value: 1 },
    };
    this.group = new THREE.Group();
    const sea = new THREE.PlaneGeometry(14000, 14000, 1, 1).rotateX(-Math.PI / 2);
    this.meshes = [new THREE.Mesh(sea, this.material(0))];
    for (const L of LAKES) {
      if (L.level <= 0) continue;
      const g = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, this.material(L.level));
      m.scale.set(L.rx * 1.3, 1, L.rz * 1.3); m.position.set(L.x, L.level, L.z);
      this.meshes.push(m);
    }
    for (const m of this.meshes) { m.renderOrder = 60; m.frustumCulled = m.position.y > 0; this.group.add(m); }
    this.plane = new THREE.Plane(); this.v = new THREE.Vector3(); this.t = new THREE.Vector3();
  }

  material(level) {
    return new THREE.ShaderMaterial({
      uniforms: { ...U, ...this.uni, uLevel: { value: level } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vWPos; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `${GLSL_COMMON}\n${GLSL_SKY}
        varying vec3 vWPos;
        uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflLevel, uReflOn, uLevel;
        vec2 ripple(vec2 p, float s, vec2 v) {
          vec2 q = p * s + v * uTime; float e = 0.006;
          float a = texture2D(uNoiseTex, q).r;
          return vec2(texture2D(uNoiseTex, q + vec2(e, 0.0)).r - a, texture2D(uNoiseTex, q + vec2(0.0, e)).r - a) / e;
        }
        void main(){
          float g = groundHeight(vWPos.xz);
          float depth = vWPos.y - g;
          if (depth < -0.05) discard;
          vec3 d = vWPos - cameraPosition; float dist = length(d); vec3 rd = d / dist;
          if (uUnder.x > 0.5) { // from below: the sky squeezed into a round window, the deep mirrored all around it
            vec2 rp = ripple(vWPos.xz, 0.16, vec2(0.011, 0.017)) * 0.4 + ripple(vWPos.xz, 0.047, vec2(-0.006, 0.0045)) * 0.6; vec3 m = normalize(vec3(-rp.x * 0.05, 1.0, -rp.y * 0.05)); float c0 = dot(rd, m);
            vec3 out0 = refract(rd, -m, 1.33); float win = smoothstep(0.655, 0.735, c0); vec3 sky = skyColor(normalize(vec3(out0.x, max(out0.y, 0.05), out0.z)), false) * 1.15 + uSunCol * 1.2 * pow(max(dot(normalize(out0 + 1e-4), uSunDir), 0.0), 90.0);
            vec3 mir = waterHaze(reflect(rd, -m)) * 1.5 + uWaterCol * 0.5 * smoothstep(0.2, 0.9, abs(rp.x + rp.y) * 0.25); gl_FragColor = vec4(mix(waterHaze(rd), mix(mir, sky * mix(vec3(1.0), uWaterCol * 2.2, 0.45), win), exp(-dist * uUnder.z)), 1.0); return;
          }
          float sea = smoothstep(900.0, 1120.0, abs(vWPos.z)) * step(uLevel, 0.5);
          float jungle = smoothstep(620.0, 820.0, vWPos.x) * (1.0 - sea);
          float fade = 1.0 / (1.0 + dist * 0.012);
          vec2 r = ripple(vWPos.xz, 0.16, vec2(0.011, 0.017)) * 0.35 + ripple(vWPos.xz, 0.047, vec2(-0.006, 0.0045)) * 0.65;
          float chop = mix(0.0055, 0.016, sea) * mix(1.0, 0.5, jungle);
          vec3 n = normalize(vec3(-r.x * chop * (0.25 + fade), 1.0, -r.y * chop * (0.25 + fade)));
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
          fres = min(fres, 0.85);

          // body colour: turquoise over pale sand, deep blue-green further out, tannin brown in the jungle
          vec3 shallow = mix(vec3(0.10, 0.34, 0.27), vec3(0.085, 0.47, 0.37), sea);
          vec3 deep = mix(vec3(0.010, 0.085, 0.085), vec3(0.008, 0.115, 0.155), sea);
          shallow = mix(shallow, vec3(0.085, 0.085, 0.035), jungle); deep = mix(deep, vec3(0.016, 0.024, 0.014), jungle);
          float view = depth / max(0.18, -rd.y * 0.75 + 0.25);
          vec3 body = mix(shallow, deep, 1.0 - exp(-view * mix(0.16, 0.085, sea)));
          float sun = bakedSun(vWPos);
          vec3 light = 0.42 * uSkyAmb / vec3(1.24, 1.44, 1.72) + 0.95 * sun * uSunCol / vec3(4.3, 3.698, 2.838); // 1.37 at noon
          body *= light;
          float alpha = 1.0 - exp(-view * mix(mix(0.55, 0.42, sea), 0.95, jungle));

          vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
          vec3 refl = skyColor(rr, true);
          if (uReflOn > 0.5 && abs(uLevel - uReflLevel) < 0.5) {
            vec4 pp = uReflMat * vec4(vWPos, 1.0);
            vec2 uv = pp.xy / pp.w + n.xz * vec2(1.0, 1.6) * (0.35 + 0.65 * fade);
            vec2 edge = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(1.0), vec2(0.97), uv);
            refl = mix(refl, texture2D(uRefl, clamp(uv, 0.002, 0.998)).rgb, edge.x * edge.y);
          }
          vec3 col = mix(body, refl, fres);
          // glitter
          vec3 hN = normalize(vec3(-r.x * 0.10, 1.0, -r.y * 0.10));
          float sp = pow(max(dot(reflect(rd, hN), uSunDir), 0.0), 420.0);
          col += uSunCol * (uSunCol.b > uSunCol.r ? 7.0 : 2.1) * sp * sun; // the moon leaves a brighter path than it would
          // lapping foam
          float nf = texture2D(uNoiseTex, vWPos.xz * 0.11 + uTime * 0.012).r;
          float wave = 0.5 + 0.5 * sin(uTime * 0.9 - depth * 5.0 + nf * 6.0);
          float foam = smoothstep(0.55, 0.0, depth - nf * 0.35 * wave) * smoothstep(0.40, 0.62, nf + wave * 0.16);
          foam *= mix(0.22, 0.85, sea) * (1.0 - jungle * 0.8);
          // rings around a wading hunter
          float pd = distance(vWPos.xz, uPlayer.xz);
          if (pd < 3.2 && uPlayer.y < vWPos.y + 0.1 && uPlayer.y > vWPos.y - 1.75) foam += 0.22 * smoothstep(0.75, 1.0, sin(pd * 9.0 - uTime * 7.0)) * smoothstep(3.2, 0.4, pd);
          col = mix(col, vec3(0.92, 0.95, 0.94) * light * 0.9, clamp(foam, 0.0, 1.0));
          alpha = max(max(alpha, fres), foam);
          alpha *= smoothstep(-0.02, 0.10, depth);
          gl_FragColor = vec4(aerial(col, vWPos), alpha);
        }`,
    });
  }

  /** Point the mirror camera at the nearest surface. Returns false when no reflection is needed. */
  setup(camera, level) {
    this.uni.uReflLevel.value = level;
    if (camera.position.y <= level + 0.02) return false;
    const c = this.cam;
    c.copy(camera, false);
    camera.getWorldDirection(this.t);
    c.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z);
    const up = this.v.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(c.position.x + this.t.x, c.position.y - this.t.y, c.position.z + this.t.z);
    c.updateMatrixWorld(true);
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    // Oblique near plane clips everything under the surface.
    this.plane.setComponents(0, 1, 0, -(level - 0.25)).applyMatrix4(c.matrixWorldInverse);
    const p = this.plane, P = c.projectionMatrix.elements;
    const qx = (Math.sign(p.normal.x) + P[8]) / P[0], qy = (Math.sign(p.normal.y) + P[9]) / P[5], qz = -1, qw = (1 + P[10]) / P[14];
    const s = 2 / (p.normal.x * qx + p.normal.y * qy + p.normal.z * qz + p.constant * qw);
    this.uni.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    P[2] = p.normal.x * s; P[6] = p.normal.y * s; P[10] = p.normal.z * s + 1; P[14] = p.constant * s;
    return true;
  }
}
