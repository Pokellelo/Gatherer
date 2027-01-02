// The dome: blue by day, burning at the edges of it, full of stars at night. Colours come from world/clock.js.
import * as THREE from 'three';
import { U, GLSL_COMMON } from '../render/shared.js';

export const GLSL_SKY = /* glsl */ `
uniform vec3 uSunPos, uMoonPos, uZenith, uMid, uCloudLit, uCloudDark; uniform vec4 uHeaven; // stars, afterglow, moon, turn of the sky
float cloudFbm(vec2 p) {
  return texture2D(uNoiseTex, p).r * 0.55 + texture2D(uNoiseTex, p * 2.3 + 0.31).r * 0.28 + texture2D(uNoiseTex, p * 5.9 - 0.17).r * 0.17;
}
vec3 skyBase(vec3 rd) {
  float y = max(rd.y, 0.0);
  float s = max(dot(rd, uSunDir), 0.0);
  vec3 c = mix(uMid, uZenith, 1.0 - exp(-y * 3.6));
  c = mix(c, hazeColor(rd), exp(-y * 11.0));
  c += uGlow * vec3(1.82, 2.0, 2.63) * (0.10 * pow(s, 6.0) + 0.35 * pow(s, 60.0));
  if (uHeaven.y > 0.001) { // afterglow: fire low over the sun, rose above it, a violet belt on the far side
    float a = 0.5 + 0.5 * dot(normalize(rd.xz + 1e-5), normalize(uSunPos.xz)), low = smoothstep(-0.16, 0.10, uSunPos.y);
    vec3 fire = mix(vec3(1.05, 0.30, 0.055), vec3(0.62, 0.20, 0.30), smoothstep(0.02, 0.26, y)) * mix(0.30, 1.0, low);
    c += uHeaven.y * (fire * a * a * a * exp(-y * 4.6) * 0.95 + vec3(0.20, 0.075, 0.16) * (1.0 - a) * exp(-pow((y - 0.16) * 7.0, 2.0)) * low);
  }
  return c;
}
float star(vec3 p, float n, float keep) { // one layer of points on a grid of cells
  p *= n; vec3 i = floor(p); vec3 h = fract(sin(vec3(dot(i, vec3(12.99, 78.23, 37.72)), dot(i, vec3(39.35, 11.14, 83.16)), dot(i, vec3(73.16, 52.24, 9.15)))) * 43758.55);
  if (h.x > keep) return 0.0; float d = length(p - i - 0.5 - (h - 0.5) * 0.6), t = 0.72 + 0.28 * sin(uTime * (1.5 + h.y * 3.0) + h.z * 40.0);
  return smoothstep(0.17, 0.02, d) * (0.16 + 1.3 * h.z * h.z * h.z * h.z) * t;
}
/** Stars, the Milky Way and the moon, all behind the clouds. */
vec3 heavens(vec3 rd) {
  vec3 c = vec3(0.0); float y = max(rd.y, 0.0);
  if (uHeaven.x > 0.01) {
    const vec3 ax = vec3(0.0, 0.342, -0.940); float cs = cos(uHeaven.w), sn = sin(uHeaven.w); vec3 d = rd * cs + cross(ax, rd) * sn + ax * dot(ax, rd) * (1.0 - cs); // turning about the northern star
    float fade = smoothstep(0.0, 0.22, y) * uHeaven.x, band = dot(d, vec3(0.6199, 0.5499, 0.5599)), w = exp(-band * band * 16.0); vec2 q = vec2(atan(dot(d, vec3(-0.5369, 0.8176, -0.2085)), dot(d, vec3(-0.5724, -0.1714, 0.8019))), band); float n = cloudFbm(q * 0.16), dust = smoothstep(0.42, 0.62, cloudFbm(q * vec2(0.26, 0.34) + 0.37));
    c += (star(d, 70.0, 0.030 + 0.05 * w) * 2.2 + star(d, 150.0, 0.06 + 0.22 * w) * 0.8) * mix(vec3(0.72, 0.84, 1.15), vec3(1.15, 0.95, 0.72), fract(dot(floor(d * 70.0), vec3(0.37, 0.71, 0.13)))) * fade;
    c += w * (0.35 + 1.3 * smoothstep(0.38, 0.68, n)) * (1.0 - 0.72 * dust * exp(-band * band * 90.0)) * vec3(0.021, 0.026, 0.040) * fade;
  }
  if (uHeaven.z > 0.01) {
    float m = dot(rd, uMoonPos); if (m > 0.9) {
      vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonPos)), u = cross(uMoonPos, r); vec2 q = vec2(dot(rd, r), dot(rd, u)) / 0.0235; float d = length(q), disc = smoothstep(1.02, 0.96, d), sea = smoothstep(0.42, 0.60, texture2D(uNoiseTex, q * 0.11 + 0.31).r + 0.14 * (texture2D(uNoiseTex, q * 0.37 + 0.6).r - 0.5)), limb = sqrt(max(0.0, 1.0 - d * d * 0.94));
      vec3 face = vec3(1.0, 0.97, 0.90) * (0.62 + 0.38 * limb) * mix(1.0, 0.5, sea) * (0.94 + 0.12 * texture2D(uNoiseTex, q * 0.5).a) * smoothstep(-1.25, 0.15, dot(q, vec2(-0.8, 0.6)) + limb);
      c = mix(c, vec3(0.0), disc) + face * mix(1.5, 0.30, uHeaven.x) * disc * uHeaven.z + vec3(0.34, 0.44, 0.66) * (0.34 * exp(-max(d - 1.0, 0.0) * 1.15) + 0.085 * exp(-max(d - 1.0, 0.0) * 0.26)) * (1.0 - disc) * uHeaven.z * max(uHeaven.x, 0.25);
    }
  }
  return c;
}
vec3 skyColor(vec3 rd, bool clouds, bool far) {
  vec3 c = skyBase(rd); if (far) c += heavens(rd);
  if (!clouds || rd.y < -0.02) return c;
  float s = max(dot(rd, uSunDir), 0.0);
  float y = max(rd.y, 0.0);
  // high thin streaks
  vec2 q = rd.xz / (y + 0.16);
  float cir = cloudFbm(q * vec2(0.055, 0.13) + uTime * 0.00035);
  c = mix(c, uCloudLit * vec3(0.66, 0.69, 0.754), smoothstep(0.54, 0.86, cir) * 0.34 * (1.0 - max(uWeather.x, 0.0)) * smoothstep(0.03, 0.3, y));
  // cumulus deck
  vec2 p = rd.xz / (y + 0.11) * 0.085 + vec2(uTime * 0.0005, 0.0);
  float d = cloudFbm(p);
  float shut = max(uWeather.x, 0.0), cov = smoothstep(0.545 - 0.45 * shut + 0.16 * max(-uWeather.x, 0.0), 0.665 - 0.22 * shut + 0.16 * max(-uWeather.x, 0.0), d);
  float lit = clamp((d - cloudFbm(p + uSunDir.xz * 0.018)) * 5.5 + 0.55, 0.0, 1.0);
  vec3 cc = mix(uCloudDark, uCloudLit, lit) + uGlow * vec3(1.82, 2.08, 2.8) * pow(s, 10.0) * 0.5;
  if (shut > 0.0) { float u = cloudFbm(p * 1.7 + 0.4 + uTime * 0.0011 * (1.0 + shut)); cc = mix(cc, mix(uCloudDark, uCloudLit, smoothstep(0.30, 0.74, u)) * (1.0 + uWeather.w * 1.4 * smoothstep(0.4, 0.75, u)), shut); } // closed: a slow ceiling of grey
  c = mix(c, cc, cov * smoothstep(0.045, 0.20, y) * 0.92);
  // towering banks sitting on the horizon
  float az = atan(rd.z, rd.x) / 6.28318;
  float n = cloudFbm(vec2(az * 3.0, y * 0.95)) * 0.62 + texture2D(uNoiseTex, vec2(az * 1.0, 0.37)).g * 0.52;
  float bank = smoothstep(0.0, 0.055, n - 0.44 - y * 1.05) * smoothstep(0.0, 0.05, y + 0.02);
  float n2 = cloudFbm(vec2(az * 3.0 + 0.006, y * 0.95 + 0.028));
  float bl = clamp((cloudFbm(vec2(az * 3.0, y * 0.95)) - n2) * 5.0 + 0.62 + y * 0.9, 0.0, 1.0);
  vec3 bc = mix(uCloudDark * vec3(1.0, 1.045, 1.1), uCloudLit * vec3(0.967, 0.965, 0.97), bl);
  c = mix(c, mix(bc, hazeColor(rd), exp(-y * 13.0)), bank * 0.94);
  return c;
}
vec3 skyColor(vec3 rd, bool clouds) { return skyColor(rd, clouds, false); }
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_COMMON}\n${GLSL_SKY}
      varying vec3 vDir; uniform float uDisc;
      void main(){
        vec3 rd = normalize(vDir);
        if (uUnder.x > 0.5) { gl_FragColor = vec4(waterHaze(rd), 1.0); return; }
        vec3 c = skyColor(rd, true, true);
        float s = dot(rd, uSunPos), low = smoothstep(0.42, 0.0, uSunPos.y); // near the horizon the sun swells and turns red
        c += mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.34, 0.08), low) * mix(14.0, 7.0, low) * smoothstep(mix(0.99962, 0.99915, low), mix(0.99986, 0.99938, low), s) * smoothstep(-0.05, -0.02, uSunPos.y) * max(0.0, uDisc * 1.18 - 0.18);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), mat);
  m.frustumCulled = false; m.renderOrder = 50; // after opaques: early-z rejects hidden sky
  return m;
}
