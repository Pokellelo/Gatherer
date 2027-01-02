// Quadtree terrain (CDLOD): one 32x32 grid instanced per node, displaced and morphed on the GPU.
import * as THREE from 'three';
import { HALF, SIZE, RES } from './layout.js';
import { patch, U } from '../render/shared.js';

const LEAF = 64, GRID = 32, LEVELS = 7, RANGE0 = 230, MAX_NODES = 1400, CUTS = 16;

export class Terrain {
  constructor(data) {
    this.data = data;
    this.buildBounds();
    const g = new THREE.InstancedBufferGeometry();
    const pos = [], idx = [], nor = [];
    for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) { pos.push(i, 0, j); nor.push(0, 1, 0); }
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const a = j * (GRID + 1) + i, b = a + 1, c = a + GRID + 1, d = c + 1;
      idx.push(a, d, b, a, c, d); // diagonal a-d, matches WorldData.height()
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    this.nodes = new THREE.InstancedBufferAttribute(new Float32Array(MAX_NODES * 4), 4);
    this.nodes.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aNode', this.nodes);
    this.geo = g;
    this.lod = { uLodCam: { value: new THREE.Vector2() } };
    this.mesh = new THREE.Mesh(g, this.material());
    // Squares with a pitfall in them are drawn apart: a shader that can cut holes is slower on every pixel it touches.
    const g2 = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal']) g2.setAttribute(k, g.getAttribute(k)); g2.setIndex(g.index);
    this.holed = new THREE.InstancedBufferAttribute(new Float32Array(CUTS * 4), 4); this.holed.setUsage(THREE.DynamicDrawUsage); g2.setAttribute('aNode', this.holed); g2.instanceCount = 0;
    this.cut = new THREE.Mesh(g2, this.material('if (inPit(vWPos.xz)) discard;')); this.cut.visible = false;
    for (const m of [this.mesh, this.cut]) { m.frustumCulled = false; m.receiveShadow = true; }
    this.frustum = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.box = new THREE.Box3();
  }

  buildBounds() {
    // min/max height pyramid for culling
    const H = this.data.H;
    this.bounds = [];
    let n = SIZE / LEAF;
    const q = LEAF / 2;
    let lo = new Float32Array(n * n).fill(1e9), hi = new Float32Array(n * n).fill(-1e9);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let a = 1e9, b = -1e9;
      for (let y = 0; y <= q; y++) for (let x = 0; x <= q; x++) { const h = H[(j * q + y) * RES + i * q + x]; if (h < a) a = h; if (h > b) b = h; }
      lo[j * n + i] = a; hi[j * n + i] = b;
    }
    this.bounds.push({ n, lo, hi });
    while (n > 1) {
      const m = n / 2, l2 = new Float32Array(m * m), h2 = new Float32Array(m * m);
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const k = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => (j * 2 + b) * n + i * 2 + a);
        l2[j * m + i] = Math.min(...k.map((v) => lo[v])); h2[j * m + i] = Math.max(...k.map((v) => hi[v]));
      }
      this.bounds.push({ n: m, lo: l2, hi: h2 }); lo = l2; hi = h2; n = m;
    }
  }

  /** Pick nodes for a camera. lodPos is always the main camera so reflections share the same mesh. */
  select(camera, lodPos) {
    this.lod.uLodCam.value.set(lodPos.x, lodPos.z);
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    let count = 0, cuts = 0;
    const arr = this.nodes.array, { box, frustum, bounds } = this, pits = U.uPits.value ? U.uPit.value.filter((q) => q.z > 0 && q.w <= 1.5) : [];
    const visit = (x, z, size, level) => {
      const b = bounds[level];
      // Mirror node index back into the map for bounds lookup.
      let i = Math.floor((x + HALF) / size), j = Math.floor((z + HALF) / size);
      const m = (v) => { const p = ((v % (2 * b.n)) + 2 * b.n) % (2 * b.n); return p < b.n ? p : 2 * b.n - 1 - p; };
      const k = m(j) * b.n + m(i);
      box.min.set(x, b.lo[k] - 1, z); box.max.set(x + size, b.hi[k] + 1, z + size);
      if (!frustum.intersectsBox(box)) return;
      const dx = Math.max(x - lodPos.x, 0, lodPos.x - x - size), dz = Math.max(z - lodPos.z, 0, lodPos.z - z - size);
      const d = Math.hypot(dx, dz);
      if (level > 0 && d < RANGE0 * 2 ** (level - 1)) {
        const h = size / 2;
        visit(x, z, h, level - 1); visit(x + h, z, h, level - 1); visit(x, z + h, h, level - 1); visit(x + h, z + h, h, level - 1);
      } else if (pits.length && level === 0 && cuts < CUTS && pits.some((q) => q.x + q.z * 1.1 > x && q.x - q.z * 1.1 < x + size && q.y + q.z * 1.1 > z && q.y - q.z * 1.1 < z + size)) { this.holed.array.set([x, z, size, RANGE0], cuts * 4); cuts++;
      } else if (count < MAX_NODES) {
        arr[count * 4] = x; arr[count * 4 + 1] = z; arr[count * 4 + 2] = size; arr[count * 4 + 3] = RANGE0 * 2 ** level; count++;
      }
    };
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) visit(i * SIZE - HALF, j * SIZE - HALF, SIZE, LEVELS - 1);
    this.geo.instanceCount = count;
    this.nodes.clearUpdateRanges(); this.nodes.addUpdateRange(0, count * 4);
    this.nodes.needsUpdate = true;
    this.cut.visible = cuts > 0; if (cuts) { this.cut.geometry.instanceCount = cuts; this.holed.needsUpdate = true; }
  }

  material(first = '') {
    return patch(new THREE.MeshLambertMaterial(), {
      extra: this.lod,
      vertexPars: 'attribute vec4 aNode; uniform vec2 uLodCam;',
      vertex: /* glsl */ `
        float cs = aNode.z / ${GRID}.0;
        vec2 xz = aNode.xy + position.xz * cs;
        float mk = clamp((distance(xz, uLodCam) / aNode.w - 0.72) / 0.23, 0.0, 1.0);
        vec2 odd = mod(position.xz, 2.0);
        xz -= odd * cs * mk;
        transformed = vec3(xz.x, groundHeight(xz), xz.y);`,
      fragPars: /* glsl */ `
        vec3 gN; float gAO; float gWet;
        vec3 rockColor(vec3 p, vec3 n, out float bump) {
          // Limestone: tall stains of orange, grey and black running down the face.
          vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
          float warp = texture2D(uNoiseTex, p.xz * 0.02 + p.y * 0.004).r * 0.06;
          #define TRI(s, c) (texture2D(uNoiseTex, p.zy * (s) + warp).c * w.x + texture2D(uNoiseTex, p.xy * (s) + warp).c * w.z + texture2D(uNoiseTex, p.xz * (s).xx).c * w.y)
          float big = TRI(vec2(0.011, 0.0035), r);
          float streak = TRI(vec2(0.055, 0.0042), g);
          float fine = TRI(vec2(0.21, 0.021), r);
          float crack = TRI(vec2(0.045, 0.016), b);
          float grain = TRI(vec2(0.33, 0.27), a);
          vec3 c = mix(vec3(0.30, 0.285, 0.255), vec3(0.52, 0.49, 0.43), smoothstep(0.35, 0.7, fine));
          c = mix(c, vec3(0.56, 0.30, 0.135), smoothstep(0.50, 0.68, big) * 0.75 * (1.0 - w.y));
          c = mix(c, vec3(0.075, 0.075, 0.072), smoothstep(0.52, 0.68, streak) * 0.82);
          c *= 0.62 + 0.38 * smoothstep(0.15, 0.6, crack) + 0.35 * (grain - 0.5);
          bump = fine * 0.55 + crack * 0.5 + grain * 0.16 + streak * 0.3;
          return c;
        }`,
      diffuse: /* glsl */ `
        ${first}
        vec2 muv = mapUv(vWPos.xz);
        vec4 nm = texture2D(uNormalTex, muv);
        vec4 bio = texture2D(uBiomeTex, muv);
        gN = groundNormal(nm, vWPos.xz); gAO = nm.z;
        float camD = distance(vWPos, cameraPosition);
        float near = 1.0 - smoothstep(30.0, 160.0, camD);
        vec2 p = vWPos.xz;
        vec4 n1 = texture2D(uNoiseTex, p * 0.031);
        vec4 n2 = texture2D(uNoiseTex, p * 0.19);
        vec4 n3 = texture2D(uNoiseTex, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.67);
        float det = mix(0.5, n2.r * 0.5 + n3.a * 0.5, 0.35 + 0.65 * near);

        vec3 grass = grassTint(p, bio) * (0.62 + 0.76 * det);
        // leaf litter and damp soil under the trees
        vec3 litter = mix(vec3(0.085, 0.052, 0.026), vec3(0.20, 0.125, 0.055), smoothstep(0.35, 0.72, n3.r)) * (0.6 + 0.8 * n2.a);
        vec3 col = mix(grass, litter, smoothstep(0.45, 0.95, bio.r * 0.9 + (n1.g - 0.5) * 0.9) * 0.8);
        vec3 dirt = mix(vec3(0.23, 0.135, 0.07), vec3(0.36, 0.23, 0.125), n2.r) * (0.82 + 0.36 * n3.a);
        float trail = smoothstep(0.35, 0.62, bio.a + (n2.g - 0.5) * 0.45);
        col = mix(col, dirt, trail);
        vec3 sand = mix(vec3(0.56, 0.47, 0.33), vec3(0.70, 0.61, 0.46), n2.r) * (0.88 + 0.24 * n3.a);
        col = mix(col, sand, smoothstep(0.3, 0.6, bio.b + (n2.g - 0.5) * 0.3) * (1.0 - bio.r));

        float bump = det;
        float steep = 1.0 - gN.y + (n1.r - 0.5) * 0.16 + (n2.r - 0.5) * 0.10;
        float rk = smoothstep(0.27, 0.38, steep);
        if (rk > 0.0) {
          float rb; vec3 rc = rockColor(vWPos, gN, rb);
          // creepers and moss cling to anything that is not quite vertical
          float moss = smoothstep(0.60, 0.40, steep + (n1.g - 0.5) * 0.5) * 0.85 + smoothstep(0.62, 0.75, texture2D(uNoiseTex, vec2(p.x + p.y, vWPos.y) * 0.017).g) * 0.6;
          rc = mix(rc, vec3(0.085, 0.14, 0.032) * (0.55 + det), clamp(moss, 0.0, 0.9));
          col = mix(col, rc, rk); bump = mix(bump, rb, rk);
        }
        // wet margin and lake bed
        float lvl = vWPos.y;
        gWet = smoothstep(0.55, 0.0, lvl) * step(-60.0, lvl);
        col *= mix(1.0, 0.55, gWet);
        col *= mix(0.42, 1.0, gAO) * mix(1.0, 0.74, bio.r);
        diffuseColor.rgb = col * (1.0 - 0.34 * uWeather.z);
        // screen-space bump from the combined detail height
        vec3 dpx = dFdx(vWPos), dpy = dFdy(vWPos);
        float hs = mix(0.016, 0.34, rk) * mix(1.0 - smoothstep(3.0, 28.0, camD), 1.0 - smoothstep(60.0, 420.0, camD), rk);
        float dbx = dFdx(bump) * hs, dby = dFdy(bump) * hs;
        vec3 r1 = cross(dpy, gN), r2 = cross(gN, dpx);
        float detj = dot(dpx, r1);
        vec3 sg = sign(detj) * (dbx * r1 + dby * r2);
        if (abs(detj) > 1e-7) gN = normalize(abs(detj) * gN - clamp(sg, -abs(detj) * 1.2, abs(detj) * 1.2));
      `,
      normal: 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);',
    });
  }
}
