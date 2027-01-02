// Uniforms and GLSL shared by every material in the world, so lighting, haze and wind always agree.
import * as THREE from 'three';
import { SIZE, HALF, RES, SUN } from '../world/layout.js';
import { Noise } from '../core/math.js';

export const sunDir = new THREE.Vector3(...SUN).normalize();

export const U = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector3(0.83, 0.55, 0.6) }, // where it blows to (x, z) and how hard, 0 to 1
  uDrift: { value: new THREE.Vector2() }, // how far it has carried things
  uHeightTex: { value: null },
  uNormalTex: { value: null },
  uBiomeTex: { value: null },
  uNoiseTex: { value: null },
  uSunDir: { value: sunDir },
  uSunCol: { value: new THREE.Color(1.0, 0.86, 0.66).multiplyScalar(4.3) },
  uSkyAmb: { value: new THREE.Color(0.62, 0.72, 0.86).multiplyScalar(2.0) },
  uGndAmb: { value: new THREE.Color(0.50, 0.47, 0.28).multiplyScalar(1.35) },
  uPlayer: { value: new THREE.Vector3() },
  // the sky of the hour, kept up to date by world/clock.js
  uSunPos: { value: sunDir.clone() }, uMoonPos: { value: new THREE.Vector3(0, -1, 0) }, // where they stand; uSunDir is whichever of the two casts the light
  uZenith: { value: new THREE.Color(0.055, 0.20, 0.60) }, uMid: { value: new THREE.Color(0.50, 0.73, 0.98) }, uHazeA: { value: new THREE.Color(0.56, 0.72, 0.90) }, uHazeB: { value: new THREE.Color(0.42, 0.63, 0.92) },
  uGlow: { value: new THREE.Color(0.55, 0.36, 0.16) }, uCloudLit: { value: new THREE.Color(1.55, 1.45, 1.30) }, uCloudDark: { value: new THREE.Color(0.58, 0.67, 0.82) },
  uHeaven: { value: new THREE.Vector4(0, 0, 0, 0) }, // stars, afterglow, moon, turn of the sky
  uLum: { value: new THREE.Color(1, 1, 1) }, // brightness and tint of the light compared with full day, for things that are not lit by the sun itself
  uMist: { value: 1 }, uDisc: { value: 1 }, uWeather: { value: new THREE.Vector4(0, 0, 0, 0) }, // clouds (-1 clear to 1 closed), rain, how wet the ground is, lightning; see world/weather.js
  uShadeTex: { value: null }, uShade: { value: new THREE.Vector2(0, 0) }, // shadows of the mountains, see shade.js
  uLampTex: { value: null }, uLampDir: { value: null }, uLampAt: { value: [0, 1, 2].map(() => new THREE.Vector4(1e6, 1e6, 1, 0)) }, // lantern light round the houses, see world/lamps.js
  uLamp: { value: new THREE.Vector2(0, 1) }, // lanterns lit, windows still awake
  uTorch: { value: new THREE.Vector4(0, 0, 0, 0) }, uTorchCol: { value: new THREE.Color(1, 0.6, 0.3) }, // the lantern carried along: where, and how far it reaches
  uUnder: { value: new THREE.Vector4() }, // camera under water (0/1), height of that surface, loss of sight per metre
  uWaterCol: { value: new THREE.Color(0.05, 0.37, 0.33) },
  uCamRight: { value: new THREE.Vector3() },
  uPit: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1e6, 1e6, 0, 0)) }, uPits: { value: 0 }, // pitfalls, see world/pits.js: middle, radius, grass left on the cover (from 2 on: filled in again, 2 bare earth, 3 grown over)
  uHearth: { value: new THREE.Vector3(1e6, 1e6, 0) }, // where a campfire is laid no grass stands: middle, radius
};

/** Tileable 4-channel noise: R soft fbm, G blotches, B cracks, A fine grain. */
export function makeNoiseTexture(size = 512) {
  const n = [new Noise(3), new Noise(5), new Noise(8), new Noise(21)];
  const data = new Uint8Array(size * size * 4);
  const per = (N, x, y, f) => {
    // Wrap the lattice by blending is costly; instead use integer-period gradient noise.
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const g = (ix, iy, dx, dy) => { const h = N.p[N.p[((ix % f) + f) % f] + (((iy % f) + f) % f)]; return N.gx[h] * dx + N.gy[h] * dy; };
    const a = g(xi, yi, fx, fy), b = g(xi + 1, yi, fx - 1, fy), c = g(xi, yi + 1, fx, fy - 1), d = g(xi + 1, yi + 1, fx - 1, fy - 1);
    return (a + u * (b - a) + v * (c - a + u * (a - b - c + d))) * 1.5;
  };
  const fbm = (N, x, y, f, o) => { let a = 1, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * per(N, x * f, y * f, f); t += a; a *= 0.55; f *= 2; } return s / t; };
  const put = (v) => Math.max(0, Math.min(255, v * 255));
  for (let j = 0, o = 0; j < size; j++) for (let i = 0; i < size; i++, o += 4) {
    const x = i / size, y = j / size;
    data[o] = put(0.5 + 0.95 * fbm(n[0], x, y, 4, 6));
    data[o + 1] = put(0.5 + 0.95 * fbm(n[1], x, y, 7, 4));
    data[o + 2] = put(1 - Math.abs(fbm(n[2], x, y, 6, 5)) * 3.2);
    data[o + 3] = put(0.5 + 0.9 * fbm(n[3], x, y, 48, 3));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export const GLSL_COMMON = /* glsl */ `
#ifndef WORLD_COMMON
#define WORLD_COMMON
uniform float uTime; uniform vec3 uWind; uniform vec2 uDrift;
uniform highp sampler2D uHeightTex;
uniform sampler2D uNormalTex;
uniform sampler2D uBiomeTex;
uniform sampler2D uNoiseTex;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyAmb;
uniform vec3 uGndAmb;
uniform vec3 uPlayer;
uniform vec4 uUnder;
uniform vec3 uWaterCol, uHazeA, uHazeB, uGlow, uLum;
uniform float uMist; uniform vec4 uWeather;
uniform highp sampler2D uShadeTex;
uniform vec2 uShade;
// The map mirrors past its borders, so the horizon never ends.
vec2 mapCoord(vec2 xz) { return abs(mod((xz + ${HALF.toFixed(1)}) / ${SIZE.toFixed(1)} + 1.0, 2.0) - 1.0); }
vec2 mapUv(vec2 xz) { return (mapCoord(xz) * ${(RES - 1).toFixed(1)} + 0.5) / ${RES.toFixed(1)}; }
vec2 mapFlip(vec2 xz) { return sign(mod((xz + ${HALF.toFixed(1)}) / ${SIZE.toFixed(1)} + 1.0, 2.0) - 1.0); }
float groundHeight(vec2 xz) {
  vec2 p = mapCoord(xz) * ${(RES - 1).toFixed(1)};
  ivec2 i = ivec2(min(floor(p), vec2(${(RES - 2).toFixed(1)})));
  vec2 f = p - vec2(i);
  float a = texelFetch(uHeightTex, i, 0).r, d = texelFetch(uHeightTex, i + ivec2(1, 1), 0).r;
  if (f.x > f.y) { float b = texelFetch(uHeightTex, i + ivec2(1, 0), 0).r; return a + (b - a) * f.x + (d - b) * f.y; }
  float c = texelFetch(uHeightTex, i + ivec2(0, 1), 0).r;
  return a + (c - a) * f.y + (d - c) * f.x;
}
vec3 groundNormal(vec4 nm, vec2 xz) {
  vec2 n = (nm.xy * 2.0 - 1.0) * mapFlip(xz);
  return normalize(vec3(n.x, sqrt(max(0.02, 1.0 - dot(n, n))), n.y));
}
// Pitfalls: where the ground is cut away, and how much grass is left standing. The outline is the one in world/pits.js.
uniform vec4 uPit[4]; uniform float uPits; uniform vec3 uHearth;
bool inPit(vec2 xz) {
  if (uPits > 0.5) for (int i = 0; i < 4; i++) { vec2 d = xz - uPit[i].xy; float r = uPit[i].z, q = dot(d, d); if (uPit[i].w > 1.5 || q > r * r * 1.14) continue; float a = atan(d.y, d.x); if (sqrt(q) < r * (1.0 + 0.035 * sin(a * 3.0 + 1.0) + 0.025 * sin(a * 7.0 + 2.0))) return true; }
  return false;
}
float pitGrass(vec2 xz) {
  float k = 1.0; if (uPits > 0.5) for (int i = 0; i < 4; i++) { vec2 d = xz - uPit[i].xy; float r = uPit[i].z * 1.17; if (dot(d, d) < r * r) k = min(k, uPit[i].w > 1.5 ? uPit[i].w - 2.0 : uPit[i].w); } return k * smoothstep(uHearth.z * 0.8, uHearth.z * 1.15 + 0.001, distance(xz, uHearth.xy));
}
// How much of the sun or moon reaches wp past the mountains. uShadeTex: the height up to which each spot lies in shade.
float bakedSun(vec3 wp) { return smoothstep(-1.0, -0.08, (wp.y - texture2D(uShadeTex, mapCoord(wp.xz)).r - uShade.x) * uShade.y); }

vec3 hazeColor(vec3 rd) {
  float s = max(dot(rd, uSunDir), 0.0);
  vec3 c = mix(uHazeA, uHazeB, clamp(rd.y * 3.0, 0.0, 1.0));
  return c + uGlow * (0.35 * pow(s, 3.0) + 0.5 * pow(s, 14.0));
}
// Looking through water: what lies far away, and how light fades and ripples on the way down.
vec3 waterHaze(vec3 rd) { return uWaterCol * mix(0.30, 1.45, smoothstep(-0.75, 0.95, rd.y)) * exp(-max(uUnder.y - cameraPosition.y, 0.0) * 0.055); }
vec3 sunken(vec3 col, vec3 wp, float dist, vec3 rd) {
  float down = uUnder.y - wp.y;
  if (down > 0.0) {
    vec2 q = wp.xz + uSunDir.xz * down * 0.55;
    float a = texture2D(uNoiseTex, q * 0.060 + uTime * vec2(0.0110, 0.0070)).b, b = texture2D(uNoiseTex, q * 0.073 - uTime * vec2(0.0090, -0.0110)).b;
    float net = smoothstep(0.66, 0.98, min(a, b));
    col *= exp(-down * vec3(0.135, 0.040, 0.036)) * (0.86 + 2.6 * net * exp(-down * 0.10));
  }
  return mix(waterHaze(rd), col, exp(-dist * uUnder.z * vec3(1.45, 1.0, 0.95)));
}
// Thin blue air everywhere plus mist that pools in the lowlands.
vec3 aerial(vec3 col, vec3 wp) {
  vec3 d = wp - cameraPosition;
  float dist = length(d);
  vec3 rd = d / max(dist, 0.001);
  if (uUnder.x > 0.5) return sunken(col, wp, dist, rd);
  const float b = 0.021;
  float ry = abs(rd.y) < 0.0005 ? 0.0005 : rd.y;
  float mist = 0.00085 * uMist * exp(-max(cameraPosition.y, 0.0) * b) * (1.0 - exp(-clamp(dist * ry * b, -30.0, 30.0))) / (ry * b);
  float amt = 1.0 - exp(-(mist * smoothstep(20.0, 420.0, dist) + dist * 0.000235));
  return mix(col, hazeColor(rd), clamp(amt, 0.0, 1.0));
}
// Ground tint shared by terrain and grass blades so they blend seamlessly.
vec3 grassTint(vec2 xz, vec4 bio) {
  float a = texture2D(uNoiseTex, xz * 0.0045).r;
  float b = texture2D(uNoiseTex, xz * 0.021).g;
  vec3 c = mix(vec3(0.105, 0.185, 0.030), vec3(0.205, 0.285, 0.050), smoothstep(0.3, 0.72, a * 0.65 + b * 0.35));
  c = mix(c, vec3(0.43, 0.345, 0.085), bio.g * (0.62 + 0.38 * b));
  return mix(c, vec3(0.062, 0.105, 0.026), bio.r * 0.72);
}
#endif
`;

// Lantern light: what hangs round the houses comes from two maps (colour and mean height, mean direction), the lantern in hand is worked out here.
const GLSL_LAMPS = /* glsl */ `
uniform sampler2D uLampTex, uLampDir; uniform vec4 uLampAt[3]; uniform vec2 uLamp; uniform vec4 uTorch; uniform vec3 uTorchCol;
vec3 lampLight(vec3 wp, vec3 n) {
  vec3 l = vec3(0.0);
  if (uLamp.x > 0.001) for (int i = 0; i < 3; i++) {
    vec2 q = (wp.xz - uLampAt[i].xy) * uLampAt[i].z; if (max(abs(q.x), abs(q.y)) > 0.495) continue;
    vec2 uv = vec2((q.x + 0.5 + float(i)) / 3.0, q.y + 0.5); vec4 c = textureLod(uLampTex, uv, 0.0), d = textureLod(uLampDir, uv, 0.0);
    l += c.rgb * (0.34 + 0.9 * max(dot(n, d.xyz), 0.0)) * (1.0 - smoothstep(0.6, 4.2, wp.y - c.a)) * uLampAt[i].w * uLamp.x;
  }
  if (uTorch.w > 0.0) { vec3 d = uTorch.xyz - wp; float r = length(d), a = max(0.0, 1.0 - r / uTorch.w); l += uTorchCol * a * a / (0.35 + r * r * 0.11) * (0.28 + 0.8 * max(dot(n, d / max(r, 0.01)), 0.0)); }
  return l;
}`;

/** Runs fn with the plain light of noon and no shadows, for pictures in menus. */
export function studio(fn) {
  const set = { uShade: [0, 0], uLamp: [0, 1], uTorch: [0, 0, 0, 0], uLum: [1, 1, 1], uHazeA: [0.56, 0.72, 0.90], uHazeB: [0.42, 0.63, 0.92], uGlow: [0, 0, 0] }, old = {};
  for (const k in set) { old[k] = U[k].value.toArray(); U[k].value.fromArray(set[k]); } const u = U.uUnder.value.x; U.uUnder.value.x = 0;
  try { return fn(); } finally { for (const k in set) U[k].value.fromArray(old[k]); U.uUnder.value.x = u; }
}

const ENV = THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapIntensity', '(envMapIntensity * uLum)');
/** Gives a built-in material the world's mountain shadows, lantern light and aerial haze. */
export function patch(mat, { vertexPars = '', vertex = '', fragPars = '', diffuse = '', normal = '', lights = null, extra = null, final = '', depth = false, hook = null } = {}) {
  mat.fog = false;
  const key = (mat.customKey = (patch.n = (patch.n || 0) + 1));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, extra || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\nvarying vec3 vWPos;\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWPos = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL_COMMON}\nvarying vec3 vWPos;\n${depth ? '' : GLSL_LAMPS}\n${fragPars}`).replace('#include <envmap_physical_pars_fragment>', ENV);
    hook?.(sh);
    if (depth) {
      if (diffuse) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `${diffuse}\n#include <alphatest_fragment>`);
      return;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <alphatest_fragment>', `${diffuse}\n#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
        .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= bakedSun(vWPos);'))
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * 0.3183 * lampLight(vWPos, inverseTransformDirection(normal, viewMatrix));\n${final}\n outgoingLight = aerial(outgoingLight, vWPos);\n#include <opaque_fragment>`);
    if (lights) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', lights));
  };
  mat.customProgramCacheKey = () => 'w' + key;
  return mat;
}
