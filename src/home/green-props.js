// 花房的盆盆罐罐：香草台、翻土床、花箱、藤、浇水壶。
// 省绘制：木头、陶、土、绳子全用一种材质（paint），颜色、糙不糙、木纹多深写在点上；叶子和花也并成一块。一层楼里它们各画一次
import { BufferGeometry, Color, Float32BufferAttribute, CylinderGeometry, DoubleSide, Mesh, LatheGeometry, MeshStandardMaterial, Object3D, PlaneGeometry, ShapeGeometry, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3, CatmullRomCurve3 } from 'three';
import { add, box, cyl, materials, tube } from './furniture.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas, rnd, wood } from './textures.js';

const { sin, cos, PI, min, max, sqrt } = Math;
let G;
// 一片叶子：根在原点，朝 +y 长，长 1，中间折一点，尖往后弯
function leafGeo() {
  if (G) return G; const s = new Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.34, 0.16, 0.36, 0.62, 0, 1); s.bezierCurveTo(-0.36, 0.62, -0.34, 0.16, 0, 0);
  G = new ShapeGeometry(s, 5); const v = G.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i); v.setZ(i, 0.55 * Math.abs(x) - 0.22 * y * y); } G.computeVertexNormals(); return G;
}
// 一朵花：脸朝 +z，半径 1，花瓣微微翘；花心的颜色写在顶点里，花瓣的颜色由每一朵自己定
const FG = {};
function bloomGeo(n) {
  if (FG[n]) return FG[n]; const p = [], c = [], ix = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, w = PI / n * 0.98, b = p.length / 3; for (const [r, t, z] of [[0.08, 0, 0], [0.62, -w, 0.1], [0.92, -w * 0.62, 0.2], [1, 0, 0.16], [0.92, w * 0.62, 0.2], [0.62, w, 0.1]]) { p.push(sin(a + t) * r, cos(a + t) * r, z); const q = r < 0.1 ? 0.86 : 1; c.push(q, q * 0.98, q * 0.96); } for (let k = 1; k < 5; k++) ix.push(b, b + k + 1, b + k); }
  const b = p.length / 3; p.push(0, 0, 0.3); c.push(1, 0.78, 0.25); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; p.push(sin(a) * 0.3, cos(a) * 0.3, 0.12); c.push(0.95, 0.66, 0.16); ix.push(b, b + 1 + ((i + 1) % 8), b + 1 + i); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return (FG[n] = g);
}
// —— 一种漆 ——  颜色 × 木纹的深浅。木纹那张图除以它自己的底色，剩下的就是明暗
const BASE = '#deb67e'; let PM, LM;
export const paintMat = () => {
  if (PM) return PM; PM = new MeshStandardMaterial({ map: wood(BASE, '#96622f', [1, 1], 1), vertexColors: true, roughness: 1, side: DoubleSide }); const base = new Color(BASE);
  PM.onBeforeCompile = (q) => {
    q.vertexShader = 'attribute vec2 finish; varying vec2 vFinish;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    q.fragmentShader = 'varying vec2 vFinish;\n' + q.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb / vec3(${base.r.toFixed(4)}, ${base.g.toFixed(4)}, ${base.b.toFixed(4)}), vec3(vFinish.y));`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vFinish.x;');
  };
  PM.customProgramCacheKey = () => 'green-paint'; return PM;
};
// [颜色, 粗糙, 木纹]
const COAT = new Map(); let ready = false;
export const coat = (m, color, rough, grain = 0) => { COAT.set(m, [new Color(color), rough, grain]); return m; };
const coats = () => { if (ready) return; ready = true; const M = materials(); coat(M.pine, '#e3bd86', 0.72, 1); coat(M.oak, '#b98352', 0.68, 0.8); coat(M.coral, '#d98a72', 0.55); coat(M.ceramic, '#faf3e6', 0.3); coat(M.sage, '#9db08a', 0.35); coat(M.soil, '#6d4a30', 1, 0.5); coat(M.metal, '#b9bdc0', 0.32); };
// 把 g 里上得了这种漆的零件并成一块（连里面的小组），返回那一块。keep(o) 说不并的
export function varnish(g, keep) {
  coats(); g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), bins = { true: [], false: [] }, gone = [];
  g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !COAT.has(o.material) || keep?.(o)) return; bins[o.castShadow].push(o); gone.push(o); });
  for (const cast of [true, false]) {
    const list = bins[cast]; if (!list.length) continue;
    const parts = list.map((o) => { const [c, r, w] = COAT.get(o.material), q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = q.attributes.position.count, C = new Float32Array(n * 3), F = new Float32Array(n * 2); for (let i = 0; i < n; i++) { C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; F[i * 2] = r; F[i * 2 + 1] = w; } for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); q.clearGroups(); q.setAttribute('color', new Float32BufferAttribute(C, 3)); q.setAttribute('finish', new Float32BufferAttribute(F, 2)); return q.applyMatrix4(back.clone().multiply(o.matrixWorld)); });
    const m = new Mesh(mergeGeometries(parts), paintMat()); for (const q of parts) q.dispose(); m.castShadow = cast; m.receiveShadow = true; m.name = 'paint'; g.add(m);
  }
  for (const o of gone) { o.parent.remove(o); o.geometry.dispose(); } return g;
}
const leafMat = () => { if (!LM) { LM = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.78, side: DoubleSide }); LM.userData.thin = true; } return LM; }; // thin：尾巴穿得过叶子，不当硬东西
const GREEN = ['#86aa5e', '#9aba6e', '#739a50', '#b0ca84'], O = new Object3D(), K = new Color();
// 攒叶子和花，最后并成一块铺出去。lite：手机上隔一片留一片，留下的大一点
export class Leaves {
  constructor(lite = false) { this.lite = lite; this.L = []; this.F = []; }
  // 位置、朝向（绕 y）、往外倒多少（0 直立，PI/2 平伸，更大就垂下去）、长、宽、颜色
  leaf(x, y, z, turn, lean, len, wide = 1, color = GREEN[(rnd() * 4) | 0]) { this.L.push([x, y, z, turn, lean, len, wide, color]); return this; }
  // 一朵花，脸朝 turn，仰起 up
  flower(x, y, z, turn, up, r, color) { this.F.push([x, y, z, turn, -up, r, 1, color]); return this; }
  mesh(g, petals = 5) {
    const P = [], N = [], C = [], I = [], v = new Vector3(); O.rotation.order = 'YXZ';
    for (const [all, geo] of [[this.L, leafGeo()], [this.F, bloomGeo(petals)]]) {
      const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, ix = geo.index.array, list = this.lite && all === this.L ? all.filter((_, i) => i % 2) : all, more = list === all ? 1 : 1.22;
      for (const [x, y, z, turn, lean, len, wide, color] of list) {
        O.position.set(x, y, z); O.rotation.set(lean, turn, 0); O.scale.set(len * wide * more, len, len); O.updateMatrix(); K.set(color).offsetHSL(0, 0, (rnd() - 0.5) * 0.05); const b = P.length / 3;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(O.matrix); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyQuaternion(O.quaternion); N.push(v.x, v.y, v.z); C.push(K.r * (c ? c.getX(i) : 1), K.g * (c ? c.getY(i) : 1), K.b * (c ? c.getZ(i) : 1)); }
        for (const i of ix) I.push(b + i);
      }
    }
    if (!I.length) return; const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(P, 3)); q.setAttribute('normal', new Float32BufferAttribute(N, 3)); q.setAttribute('color', new Float32BufferAttribute(C, 3)); q.setIndex(I);
    const m = new Mesh(q, leafMat()); m.name = 'leaves'; m.castShadow = !this.lite; m.receiveShadow = true; g.add(m); return m;
  }
}
const lathe = (g, pts, m, x, y, z, n = 26) => add(g, new LatheGeometry(pts.map((q) => new Vector2(...q)), n), m, x, y, z);
// 陶盆：带一圈厚沿，里面有土
export function pot(g, x, y, z, r, h, m, soil = materials().soil) {
  lathe(g, [[0, 0], [r * 0.7, 0], [r * 0.9, h * 0.7], [r, h * 0.7], [r * 1.04, h * 0.74], [r * 1.02, h], [r * 0.88, h], [r * 0.86, h * 0.86]], m, x, y, z); lathe(g, [[r * 0.88, h * 0.84], [r * 0.5, h * 0.92], [0, h * 0.93]], soil, x, y, z, 16);
}
let TAG; const tags = () => (TAG ||= new MeshStandardMaterial({ map: canvas(64, 64, (g) => { g.fillStyle = '#f7ecd6'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#7d8f63'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 54); g.quadraticCurveTo(30, 34, 34, 12); g.stroke(); g.fillStyle = '#8fa56f'; for (const [x, y, a] of [[24, 34, -0.8], [42, 30, 0.8], [27, 18, -0.6], [40, 16, 0.6]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 5, 10, 0, 0, 7); g.fill(); g.restore(); } }), roughness: 0.9 }));

// —— 香草台 ——  +z 是鼠站的一边。七盆：罗勒、莳萝、薄荷、迷迭香、欧芹、洋甘菊、百里香（葱蒜类对鼠有毒，一盆也没有）
export function herbs(g) {
  const M = materials(), P = new Leaves();
  box(g, 4.3, 0.09, 0.86, M.pine, 0, 0.1, -0.04); for (const x of [-1.95, 0, 1.95]) box(g, 0.12, 0.06, 0.76, M.oak, x, 0.03, -0.04); for (const z of [0.38, -0.46]) box(g, 4.3, 0.12, 0.05, M.oak, 0, 0.18, z);
  const Y = 0.145, H = 0.34, y = Y + H * 0.92, xs = [-1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65], Z = -0.13;
  xs.forEach((x, i) => { pot(g, x, Y, Z, 0.265, H, i % 3 === 1 ? M.ceramic : M.coral); });
  const ring = (n, f) => { for (let i = 0; i < n; i++) f(i * 2.4 + rnd() * 0.5, sqrt((i + 0.5) / n), i); };
  // 罗勒：圆圆的大叶子一层层
  ring(58, (a, r) => P.leaf(xs[0] + sin(a) * r * 0.2, y + 0.2 * (1 - r * r) + 0.03 * rnd(), Z + cos(a) * r * 0.2, a + rnd() - 0.5, 0.75 + 0.7 * r, 0.13 + 0.04 * rnd(), 1.5, ['#7ea653', '#96bc66', '#6f9a49'][(rnd() * 3) | 0]));
  // 莳萝：细细的一把，顶上散开
  ring(13, (a, r) => { const h = 0.36 + 0.26 * (1 - r), bx = sin(a) * r * 0.2, bz = cos(a) * r * 0.2; P.leaf(xs[1] + bx * 0.3, y - 0.02, Z + bz * 0.3, a, 0.22 * r + 0.05, h, 0.09, '#9ab56b'); for (let k = 0; k < 10; k++) { const t = 0.3 + 0.7 * (k / 10); P.leaf(xs[1] + bx * (0.3 + t), y + h * t * 0.95, Z + bz * (0.3 + t), a + k * 2.2, 0.75, 0.17, 0.16, k % 2 ? '#a9c77c' : '#94b566'); } });
  // 薄荷：一对一对的叶子
  ring(15, (a, r) => { const h = 0.1 + 0.12 * (1 - r); for (let k = 0; k < 4; k++) for (const s of [0, PI]) P.leaf(xs[2] + sin(a) * (0.03 + 0.2 * r), y + 0.03 + h * (k / 3), Z + cos(a) * (0.03 + 0.2 * r), a * 1.7 + ((k % 2) * PI) / 2 + s, 0.95 - 0.16 * k, 0.17 - 0.02 * k, 1, ['#8fb87c', '#7dab6a'][k % 2]); });
  // 迷迭香：直直的小枝，针叶
  ring(10, (a, r) => { const h = 0.32 + 0.24 * (1 - r) + 0.05 * rnd(), l = 0.2 * r, bx = sin(a) * (0.05 + 0.14 * r), bz = cos(a) * (0.05 + 0.14 * r); for (let k = 0; k < 17; k++) { const t = k / 17; P.leaf(xs[3] + bx + sin(a) * l * t * h, y + h * t, Z + bz + cos(a) * l * t * h, k * 2.4, 0.75, 0.115, 0.3, ['#86a582', '#6f9070'][k % 2]); } P.leaf(xs[3] + bx, y - 0.02, Z + bz, a, l, h, 0.07, '#8a7a58'); });
  // 欧芹：毛茸茸一团
  ring(64, (a, r) => P.leaf(xs[4] + sin(a) * r * 0.25, y + 0.04 + 0.17 * sqrt(1 - r * r * 0.9), Z + cos(a) * r * 0.25, a + rnd(), 0.3 + r, 0.12, 1.5, ['#86ad55', '#9fc46a', '#759c48'][(rnd() * 3) | 0]));
  // 洋甘菊
  ring(22, (a, r) => { P.leaf(xs[5] + sin(a) * 0.05, y - 0.01, Z + cos(a) * 0.05, a, 0.45 * r + 0.06, 0.4 + 0.1 * rnd(), 0.12, '#93b06c'); P.leaf(xs[5] + sin(a) * 0.1, y, Z + cos(a) * 0.1, a + 1, 0.8, 0.24, 0.35, '#a1ba78'); if (r < 0.92) P.flower(xs[5] + sin(a) * (0.05 + 0.23 * r), y + 0.46 - 0.16 * r + 0.06 * rnd(), Z + cos(a) * (0.05 + 0.23 * r), PI * (rnd() < 0.55) + (rnd() - 0.5) * 1.2, 0.8, 0.075, '#fffaf0'); });
  // 百里香：贴着盆沿往外趴，开一点点小粉花
  ring(60, (a, r, i) => { const x = xs[6] + sin(a) * r * 0.32, z = Z + cos(a) * r * 0.32, h = y + 0.19 - 0.17 * r * r; P.leaf(x, h, z, a + rnd(), 0.5 + 0.9 * r, 0.1, 1, ['#8ea77a', '#a3ba8b'][i % 2]); if (i % 4 === 0) P.flower(x, h + 0.07, z, a, 0.7, 0.045, '#eaa9b2'); });
  for (const x of xs) ring(16, (a) => { const r = 0.13 + 0.07 * rnd(); P.leaf(x + sin(a) * r, y - 0.03, Z + cos(a) * r, a, 0.15 + 0.5 * rnd(), 0.12 + 0.07 * rnd(), 1.1); }); // 盆口一圈小叶，遮住土
  P.mesh(g, 9); for (const i of [1, 3, 5]) { const t = add(g, new PlaneGeometry(0.18, 0.18), tags(), xs[i], Y + H * 0.4, -0.4, [0.14, PI, 0]); t.castShadow = false; }
  varnish(g);
}
// —— 翻土床 ——  矮木框，里面是松土，靠外一侧留了几棵小苗，角上插一把小铲子
export function plot(g) {
  const M = materials(), w = 4.82, d = 2.24, h = 0.46, P = new Leaves();
  for (const s of [-1, 1]) { for (const [y, t] of [[0.115, 0.11], [0.345, 0.09]]) { box(g, w, 0.222, t, M.pine, 0, y, s * (d / 2 - 0.05)); box(g, t, 0.222, d - 0.2, M.pine, s * (w / 2 - 0.05), y, 0); } for (const z of [-1, 1]) box(g, 0.17, h + 0.05, 0.17, M.oak, s * (w / 2 - 0.05), (h + 0.05) / 2, z * (d / 2 - 0.05)); }
  const q = new PlaneGeometry(w - 0.14, d - 0.14, 60, 28); q.rotateX(-PI / 2); const p = q.attributes.position, uv = q.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = max(Math.abs(x) - w / 2 + 0.5, Math.abs(z) - d / 2 + 0.42, 0); p.setY(i, 0.195 + 0.022 * sin(x * 4 + 1) * cos(z * 5) + 0.014 * sin(x * 11 + z * 7) + e * 0.28); uv.setXY(i, x * 0.35, z * 0.35); }
  q.computeVertexNormals(); add(g, q, M.soil);
  for (let i = 0; i < 16; i++) { const o = add(g, new SphereGeometry(0.05 + rnd() * 0.07, 8, 6), M.soil, (rnd() - 0.5) * 4.2, 0.23, -0.86 + rnd() * 0.12); o.scale.y = 0.6; }
  for (const [x, k] of [[-2.0, 1], [-1.62, 0.8], [-0.1, 1.1], [0.2, 0.8], [1.95, 0.9]]) for (let i = 0; i < 7; i++) { const a = i * 2.4; P.leaf(x, 0.27, -0.86, a, 0.35 + 0.1 * i, 0.2 * k + 0.02 * (7 - i), 0.95, i < 2 ? '#b4cf82' : GREEN[i % 4]); }
  P.mesh(g);
  const y = 0.62, a = 0.35; tube(g, [[2.12, 0.3, -0.62], [2.16, y, -0.66]], 0.02, M.metal, 4); cyl(g, 0.045, 0.036, 0.3, M.coral, 2.185, y + 0.14, -0.69, [-0.12, 0, -0.14], 12);
  const s = add(g, new SphereGeometry(0.1, 12, 8), M.metal, 2.11, 0.27, -0.61, [0, a, 0]); s.scale.set(0.8, 1.1, 0.25);
  varnish(g);
}
// —— 浇水壶 ——  鼠尾草绿的搪瓷壶
export function can(g, x, y, z, k = 1, turn = 0) {
  const M = materials(), q = new Object3D(); q.position.set(x, y, z); q.rotation.y = turn; q.scale.setScalar(k); q.updateMatrix(); const put = (f) => { const n = g.children.length; f(); for (const o of g.children.slice(n)) { o.updateMatrix(); o.applyMatrix4(q.matrix); } };
  put(() => {
    lathe(g, [[0, 0], [0.62, 0], [0.66, 0.05], [0.62, 0.12], [0.6, 0.86], [0.64, 0.92], [0.58, 0.97], [0.36, 1.12], [0.34, 1.12], [0.55, 0.94], [0.56, 0.2], [0, 0.18]], M.sage, 0, 0, 0, 36);
    tube(g, [[0.54, 0.24, 0], [0.86, 0.42, 0], [1.12, 0.86, 0], [1.34, 1.24, 0]], 0.075, M.sage, 20); const r = add(g, new CylinderGeometry(0.2, 0.09, 0.17, 20), M.sage, 1.4, 1.33, 0, [0, 0, -0.62]); r.castShadow = true; cyl(g, 0.185, 0.185, 0.02, M.ceramic, 1.455, 1.405, 0, [0, 0, -0.62], 20);
    tube(g, [[0.3, 1.1, 0], [0.12, 1.5, 0], [-0.35, 1.62, 0], [-0.82, 1.3, 0], [-0.92, 0.75, 0], [-0.58, 0.36, 0]], 0.05, M.oak, 30);
    add(g, new TorusGeometry(0.6, 0.02, 6, 40), M.ceramic, 0, 0.5, 0, [PI / 2, 0, 0]);
  });
}
// 花箱：长 w，沿 x。花往前垂。tall 花多高，drop 垂下去多少
export function flowerBox(g, P, wood, x, y, z, w, { h = 0.34, d = 0.42, tall = 0.42, drop = 0.3, tone = ['#e79a86', '#f6d9cf', '#fff4e4'], turn = 0 } = {}) {
  box(g, turn ? d : w, h, turn ? w : d, wood, x, y + h / 2, z); box(g, turn ? d + 0.06 : w + 0.06, 0.06, turn ? w + 0.06 : d + 0.06, wood, x, y + h, z); box(g, turn ? d - 0.08 : w - 0.08, 0.02, turn ? w - 0.08 : d - 0.08, materials().soil, x, y + h + 0.035, z);
  const n = Math.round(w * 30), face = turn ? (turn * PI) / 2 : 0, at = (u, v) => (turn ? [x + v * turn, z + u] : [x + u, z + v]);
  for (let i = 0; i < n; i++) { const [a, b] = at((rnd() - 0.5) * (w - 0.14), (rnd() - 0.5) * (d - 0.1)); P.leaf(a, y + h + 0.02 + tall * 0.4 * rnd(), b, rnd() * 6.3, 0.35 + 0.8 * rnd(), 0.17 + 0.12 * rnd(), 1); }
  for (let i = 0; i < w * 11; i++) { const u = (rnd() - 0.5) * w, v = d / 2 + 0.04 + 0.05 * rnd(), l = drop * (0.35 + 0.65 * rnd() * rnd() + 0.2); { const [a, b] = at(u, v); P.leaf(a, y + h + 0.04, b, face, 3.0, l * 0.95, 0.05, '#8a9a62'); } for (let k = 0; k < 5; k++) { const [a, b] = at(u + 0.06 * sin(k * 2 + i), v); P.leaf(a, y + h + 0.03 - l * (k / 4), b, face + (rnd() - 0.5) * 1.3, 2.35 + 0.5 * rnd(), 0.15, 1.05); } }
  for (let i = 0; i < w * 10; i++) { const v = (rnd() - 0.3) * d, [a, b] = at((rnd() - 0.5) * (w - 0.1), v); P.flower(a, y + h + tall * (0.5 + 0.5 * rnd()), b, face + 0.3 + (rnd() - 0.5) * 1.1, 0.3 + 0.6 * rnd(), 0.105 + 0.04 * rnd(), tone[(rnd() * tone.length) | 0]); }
}
// 藤：沿着 pts 爬，叶子两边错开；每隔一段开一朵花
export function vine(g, P, stem, pts, { step = 0.14, size = 0.22, spread = 0.14, bloom = 0, tone = '#fff4e4', out = [0, 0, 1], r = 0.03 } = {}) {
  const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), L = c.getLength(), n = Math.round(L / step), face = Math.atan2(out[0], out[2]); const t = tube(g, pts, r, stem, max(12, Math.round(L * 5))); t.castShadow = true;
  for (let i = 0; i < n; i++) { const p = c.getPoint((i + 0.5) / n), k = 0.6 + 0.4 * sin(min(1, (n - i) / (n * 0.35)) * PI / 2); for (const s of [-1, 1]) { const a = face + s * (0.5 + 0.9 * rnd()), q = spread * (0.3 + rnd()); P.leaf(p.x + sin(a) * q * 0.5 + out[0] * 0.03, p.y + (rnd() - 0.5) * spread, p.z + cos(a) * q * 0.5 + out[2] * 0.03, a, 1.0 + 0.9 * rnd(), size * k * (0.75 + 0.5 * rnd()), 1.05); } if (bloom && rnd() < bloom) P.flower(p.x + out[0] * 0.12, p.y + 0.05, p.z + out[2] * 0.12, face + (rnd() - 0.5) * 0.9, 0.2 + 0.3 * rnd(), 0.14, tone); }
}
export { add, box, cyl, tube };
