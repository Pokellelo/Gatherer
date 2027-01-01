import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';

export const GLSL_SKY = /* glsl */ `
float cloudFbm(vec2 p) {
  return texture2D(uNoiseTex, p).r * 0.55 + texture2D(uNoiseTex, p * 2.3 + 0.31).r * 0.28 + texture2D(uNoiseTex, p * 5.9 - 0.17).r * 0.17;
}
vec3 skyBase(vec3 rd) {
  float y = max(rd.y, 0.0);
  float s = max(dot(rd, uSunDir), 0.0);
  vec3 c = mix(vec3(0.50, 0.73, 0.98), vec3(0.055, 0.20, 0.60), 1.0 - exp(-y * 3.6));
  c = mix(c, hazeColor(rd), exp(-y * 11.0));
  c += vec3(1.0, 0.72, 0.42) * (0.10 * pow(s, 6.0) + 0.35 * pow(s, 60.0));
  return c;
}
vec3 skyColor(vec3 rd, bool clouds) {
  vec3 c = skyBase(rd);
  if (!clouds || rd.y < -0.02) return c;
  float s = max(dot(rd, uSunDir), 0.0);
  float y = max(rd.y, 0.0);
  // high thin streaks
  vec2 q = rd.xz / (y + 0.16);
  float cir = cloudFbm(q * vec2(0.055, 0.13) + uTime * 0.00035);
  c = mix(c, vec3(1.02, 1.0, 0.98), smoothstep(0.54, 0.86, cir) * 0.34 * smoothstep(0.03, 0.3, y));
  // cumulus deck
  vec2 p = rd.xz / (y + 0.11) * 0.085 + vec2(uTime * 0.0005, 0.0);
  float d = cloudFbm(p);
  float cov = smoothstep(0.545, 0.665, d);
  float lit = clamp((d - cloudFbm(p + uSunDir.xz * 0.018)) * 5.5 + 0.55, 0.0, 1.0);
  vec3 cc = mix(vec3(0.58, 0.67, 0.82), vec3(1.55, 1.45, 1.30), lit) + vec3(1.0, 0.75, 0.45) * pow(s, 10.0) * 0.5;
  c = mix(c, cc, cov * smoothstep(0.045, 0.20, y) * 0.92);
  // towering banks sitting on the horizon
  float az = atan(rd.z, rd.x) / 6.28318;
  float n = cloudFbm(vec2(az * 3.0, y * 0.95)) * 0.62 + texture2D(uNoiseTex, vec2(az * 1.0, 0.37)).g * 0.52;
  float bank = smoothstep(0.0, 0.055, n - 0.44 - y * 1.05) * smoothstep(0.0, 0.05, y + 0.02);
  float n2 = cloudFbm(vec2(az * 3.0 + 0.006, y * 0.95 + 0.028));
  float bl = clamp((cloudFbm(vec2(az * 3.0, y * 0.95)) - n2) * 5.0 + 0.62 + y * 0.9, 0.0, 1.0);
  vec3 bc = mix(vec3(0.58, 0.70, 0.90), vec3(1.50, 1.40, 1.26), bl);
  c = mix(c, mix(bc, hazeColor(rd), exp(-y * 13.0)), bank * 0.94);
  return c;
}
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_COMMON}\n${GLSL_SKY}
      varying vec3 vDir;
      void main(){
        vec3 rd = normalize(vDir);
        if (uUnder.x > 0.5) { gl_FragColor = vec4(waterHaze(rd), 1.0); return; }
        vec3 c = skyColor(rd, true);
        float s = dot(rd, uSunDir);
        c += vec3(1.0, 0.86, 0.62) * 14.0 * smoothstep(0.99962, 0.99986, s);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), mat);
  m.frustumCulled = false; m.renderOrder = 50; // after opaques: early-z rejects hidden sky
  return m;
}
