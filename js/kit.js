// What the scenery is made with: photographs, painted textures, shader patches, strips along the loop and scattered copies.
import * as THREE from 'three';
import { TOTAL, frame } from './track.js';

const loader = new THREE.TextureLoader();
export async function photo(name, color, phone, kind = 'jpg') {
  const t = await loader.loadAsync(new URL(`../assets/${name}.${kind}`, import.meta.url).href);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = phone ? 4 : 12;
  return t;
}
// Leaves, bushes and grass photographed off scanned plants: assets/foliage.webp, eight pictures in one. Which part of it each one is: [left, bottom, width, height].
export const greens = { map: null };
export const LEAF = { tree: [[0, 0.5], [0.25, 0.5], [0, 0], [0.25, 0]].map(p => [...p, 0.25, 0.5]), bush: [[0.5, 0.5, 0.25, 0.5], [0.5, 0, 0.25, 0.5]], grass: [[0.75, 0.75, 0.25, 0.25], [0.75, 0.5, 0.25, 0.25]] };
export function cutout(g, [x, y, w, h]) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, x + (0.004 + 0.992 * uv.getX(i)) * w, y + (0.004 + 0.992 * uv.getY(i)) * h); return g; }
let seed = 11;
export const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(...repeat);
  return t;
}

// Adds code after a stage of a standard material's fragment shader.
export function patch(material, uniforms, head, after, dirt = false) {
  material.customProgramCacheKey = () => head + Object.values(after).join() + dirt;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;');
    if (dirt) shader.vertexShader = 'attribute float dirt;varying float vDirt;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDirt=dirt;');
    shader.fragmentShader = 'varying vec3 vSpot;\n' + head + '\n' + shader.fragmentShader;
    for (const [stage, code] of Object.entries(after)) shader.fragmentShader = shader.fragmentShader.replace(`#include <${stage}>`, `#include <${stage}>\n${code}`);
  };
  return material;
}

// Extrudes a cross-section of [x, y] points along the loop, or along part of it, in chunks.
export function sweep(points, step, material, repeat, chunks = 16, from = 0, to = TOTAL) {
  const group = new THREE.Group(), n = Math.ceil((to - from) / step / chunks), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const across = [0];
  for (let i = 1; i < points.length; i++) across.push(across[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  for (let c = 0; c < chunks; c++) {
    const pos = [], uv = [], idx = [], k = points.length;
    for (let i = 0; i <= n; i++) {
      const d = from + (c + i / n) * (to - from) / chunks;
      frame(d, 0, 0, 0, m);
      points.forEach((p, j) => {
        v.set(p[0], p[1], 0).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        uv.push(across[j] / across[k - 1], d / repeat);
        if (i < n && j < k - 1) { const a = i * k + j; idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
// Instances split by position round the loop, so off-screen chunks are skipped. far: a lighter shape for the ones a long way off,
// and until: how far off they are still drawn at all.
const watched = [];
export function scatter(geometry, material, matrices, shadow, chunks = 14, { far, until = Infinity } = {}) {
  const group = new THREE.Group(), size = Math.ceil(matrices.length / chunks);
  for (let i = 0; i < matrices.length; i += size) {
    const list = matrices.slice(i, i + size), mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.computeBoundingSphere();
    group.add(mesh);
    if (far || until < Infinity) watched.push({ mesh, near: geometry, far: far || geometry, until });
  }
  return group;
}
const LIGHT = 240; // from here on the lighter shapes do
export function thin(eye) {
  for (const { mesh, near, far, until } of watched) {
    const away = mesh.boundingSphere.center.distanceTo(eye) - mesh.boundingSphere.radius;
    mesh.visible = away < until;
    mesh.geometry = away < LIGHT ? near : far;
  }
}
