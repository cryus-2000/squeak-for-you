// 一种材质画完整栋房子：所有花纹叠成一摞（贴图数组），每个零件在顶点上写着用第几张、多糙、亮不亮、什么颜色。
// 这样一格的木头、墙纸、布、书、灯罩合成一块，只画一次（再加影子一次），不管里面有多少种料。
import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, LinearMipmapLinearFilter, Matrix3, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';

const N = 512, MAX = 16, SLOTS = 8;
// 一共 count 层；set(i, 画布贴图) 一层层填（读完就扔），没填的是纯白。uGlow 灯罩多亮，uBulb 灯泡多亮
export function createSkin(count) {
  const data = new Uint8Array(N * N * 4 * count).fill(255), pen = document.createElement('canvas'); pen.width = pen.height = N; const g = pen.getContext('2d', { willReadFrequently: true });
  const read = (i, t, k = 1) => { // k：原图在这一层里横竖各铺几遍
    const c = t.image, w = N / k; g.imageSmoothingQuality = 'high'; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) g.drawImage(c, a * w, b * w, w, w);
    const d = g.getImageData(0, 0, N, N).data; for (let y = 0; y < N; y++) data.set(d.subarray(y * N * 4, (y + 1) * N * 4), (i * N + N - 1 - y) * N * 4); t.dispose(); // 画布是从上往下数的
  };
  const tex = new DataArrayTexture(data, N, N, count); tex.colorSpace = SRGBColorSpace; tex.wrapS = tex.wrapT = RepeatWrapping; tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = 1006; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
  const u = { tSkin: { value: tex }, uTint: { value: Array.from({ length: MAX }, () => new Color(1, 1, 1)) }, uGlow: { value: new Color(0, 0, 0) }, uBulb: { value: new Color(1, 1, 1) }, uRise: { value: new Float32Array(SLOTS) } };
  // 几组合成一块以后，每组升多高写在 uRise 里，影子也跟着
  const RISE = `#include <begin_vertex>\ntransformed.y += uRise[int(slot + .5)];`, HEAD = `#include <common>\nattribute float slot; uniform float uRise[${SLOTS}];`, rising = (m, key) => { m.onBeforeCompile = (s) => { s.uniforms.uRise = u.uRise; s.vertexShader = s.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', RISE); }; m.customProgramCacheKey = () => key; return m; };
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', HEAD + '\nattribute vec3 part;\nvarying vec3 vPart;\nvarying vec2 vCloth;').replace('#include <begin_vertex>', RISE).replace('#include <uv_vertex>', '#include <uv_vertex>\nvPart = part; vCloth = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2DArray tSkin; uniform vec3 uTint[${MAX}]; uniform vec3 uGlow, uBulb;\nvarying vec3 vPart; varying vec2 vCloth;`)
      .replace('#include <map_fragment>', 'int layer = int(vPart.x + .5); diffuseColor.rgb *= texture(tSkin, vec3(vCloth, float(layer))).rgb * uTint[layer];')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPart.y;')
      .replace('#include <emissivemap_fragment>', 'if (vPart.z > .5) totalEmissiveRadiance += uBulb * diffuseColor.rgb; else if (vPart.z > .1) totalEmissiveRadiance += uGlow * diffuseColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'skin-array';
  const depth = rising(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), 'skin-depth');
  return { mat, depth, rising, u, tint: (i, c) => u.uTint.value[i].set(c), set(i, t, k) { read(i, t, k); tex.needsUpdate = true; }, dispose() { tex.dispose(); mat.dispose(); depth.dispose(); } };
}
// 料：第几层、多糙、颜色。glow：0 不亮，.3 灯罩，1 灯泡。rep：花纹横竖各铺几遍
export const stuff = (layer, rough, color = '#ffffff', { glow = 0, rep = [1, 1] } = {}) => ({ stuff: true, layer, rough, color: new Color(color), glow, rep, transparent: false });

// 把一组里用料的零件合成一块；真的材质（透明板）各合各的；会动的、成片的留着
export function bake(root, skin) {
  root.updateMatrixWorld(true); const bins = new Map(), stay = [], nm = new Matrix3(), V = new Vector3(), C = new Color(), white = new Color(1, 1, 1);
  root.traverse((o) => { if (!o.isMesh) return; if (o.isInstancedMesh) return void stay.push(o); const k = o.material.stuff ? 'skin' : o.material.uuid + o.renderOrder; bins.has(k) ? bins.get(k).push(o) : bins.set(k, [o]); });
  const out = [];
  for (const [k, L] of bins) {
    let nv = 0, ni = 0; for (const o of L) { const n = o.geometry.attributes.position.count; nv += n; ni += o.geometry.index ? o.geometry.index.count : n; }
    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), S = k === 'skin', K = S && new Uint8Array(nv * 4), A = S && new Float32Array(nv * 3); let v = 0, i = 0;
    for (const o of L) {
      const { position: p, normal: n, uv, color: c } = o.geometry.attributes, x = o.geometry.index, m = o.material, v0 = v; nm.getNormalMatrix(o.matrixWorld); const flip = o.matrixWorld.determinant() < 0;
      for (let q = 0; q < p.count; q++, v++) {
        V.fromBufferAttribute(p, q).applyMatrix4(o.matrixWorld).toArray(P, v * 3); V.fromBufferAttribute(n, q).applyMatrix3(nm).normalize().toArray(Q, v * 3); if (uv) { U[v * 2] = uv.getX(q) * (m.rep?.[0] ?? 1); U[v * 2 + 1] = uv.getY(q) * (m.rep?.[1] ?? 1); }
        if (S) { C.copy(m.color).multiply(c ? C2.setRGB(c.getX(q), c.getY(q), c.getZ(q)) : white); K[v * 4] = C.r * 255; K[v * 4 + 1] = C.g * 255; K[v * 4 + 2] = C.b * 255; K[v * 4 + 3] = 255; A[v * 3] = m.layer; A[v * 3 + 1] = m.rough; A[v * 3 + 2] = m.glow; }
      }
      const cnt = x ? x.count : p.count; for (let q = 0; q < cnt; q += 3) for (const e of flip ? [0, 2, 1] : [0, 1, 2]) I[i++] = v0 + (x ? x.getX(q + e) : q + e);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(Q, 3)); g.setAttribute('uv', new BufferAttribute(U, 2)); g.setIndex(new BufferAttribute(I, 1)); if (S) { g.setAttribute('color', new BufferAttribute(K, 4, true)); g.setAttribute('part', new BufferAttribute(A, 3)); }
    const m = new Mesh(g, S ? skin.mat : L[0].material); m.castShadow = S; m.receiveShadow = S; m.renderOrder = L[0].renderOrder; out.push(m);
  }
  const gone = new Set(); root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !gone.has(o.geometry)) { gone.add(o.geometry); o.geometry.dispose(); } }); for (const o of stay) root.attach(o); const hold = root.userData.hold || []; for (const c of [...root.children]) if (!stay.includes(c) && !hold.includes(c)) root.remove(c); for (const m of out) root.add(m); return root;
}
const C2 = new Color();

// 几块烤好的（同一种材质）再接成一块：[[网格, 抬高多少, 第几组]]。原来那几块扔掉
export function join(L, skin) {
  let nv = 0, ni = 0; for (const [m] of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; } const g = new BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), slot = new Uint8Array(nv); let v = 0, i = 0;
  const A = Object.entries(L[0][0].geometry.attributes).map(([k, a]) => [k, a.itemSize, a.normalized, new a.array.constructor(nv * a.itemSize)]);
  for (const [m, dy, w] of L) { const q = m.geometry, n = q.attributes.position.count; for (const [k, z, , to] of A) to.set(q.attributes[k].array, v * z); const P = A.find((a) => a[0] === 'position')[3]; for (let j = 0; j < n; j++) P[(v + j) * 3 + 1] += dy; slot.fill(w, v, v + n); for (let j = 0; j < q.index.count; j++) I[i++] = q.index.array[j] + v; v += n; m.parent?.remove(m); q.dispose(); }
  for (const [k, z, norm, to] of A) g.setAttribute(k, new BufferAttribute(to, z, norm)); g.setAttribute('slot', new BufferAttribute(slot, 1)); g.setIndex(new BufferAttribute(I, 1)); const f = L[0][0], m = new Mesh(g, f.material); m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.frustumCulled = false; if (m.castShadow) m.customDepthMaterial = skin.depth; return m;
}
