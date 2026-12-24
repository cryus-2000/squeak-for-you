// 特写里摆在鼠鼠旁边和身后的东西：靠垫、灯、窝棚、小摆件。全部现做几何体，一件最多三四次绘制，用到哪件才做哪件。
// 坐标：y 向上，地面 y = 0，z 朝着看的人。鼠鼠连动作带转身，占着半径 2.5 以内，东西都摆在外面；窝棚的内膛比它站起来还大一圈。
import {
  AdditiveBlending, Box3, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { ringAt, hoodAt } from './bedding.js';
import { paintBack, toTexture } from './backs.js';
import { SCENE, SCENE_SETS, sceneOf } from './scene.js';
import { INK, cherry, cloud as cloudy, daisy as flower, decal, dice, face, heart, leaf as leafy, paw, star, tile } from './patterns.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, pow, sign, sqrt } = Math, ss = MathUtils.smoothstep;
const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

// —— 材料：都是同一种着色器，边缘带一圈绒光；只有贴图不同 ——
const WHITE = decal(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); });
const mats = new Map();
function cloth(map = WHITE, { rough = 1, sheen = 0.24 } = {}) {
  const id = map.uuid + rough + sheen; if (mats.has(id)) return mats.get(id);
  const m = new MeshStandardMaterial({ map, roughness: rough, vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.sheen = { value: sheen }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float sheen;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*sheen*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.4);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'plush'; mats.set(id, m); return m;
}
// 自己发亮的（灯罩、小灯泡）和光晕、影子
const lit = new MeshBasicMaterial({ vertexColors: true, map: WHITE, side: DoubleSide });
const soft = (inner) => decal(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); inner.forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const halo = new MeshBasicMaterial({ map: soft([[0, 'rgba(255,255,255,.8)'], [0.25, 'rgba(255,255,255,.36)'], [0.6, 'rgba(255,255,255,.09)'], [1, 'rgba(255,255,255,0)']]), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending });
const shade = new MeshBasicMaterial({ map: soft([[0, 'rgba(74,44,34,.62)'], [0.5, 'rgba(74,44,34,.4)'], [1, 'rgba(74,44,34,0)']]), vertexColors: true, transparent: true, depthWrite: false });
const glassy = new MeshBasicMaterial({ map: decal(128, 64, (g) => { const q = g.createLinearGradient(0, 0, 128, 0); for (const [a, c] of [[0, 'rgba(255,252,240,.1)'], [0.14, 'rgba(255,252,240,.62)'], [0.2, 'rgba(255,252,240,.12)'], [0.5, 'rgba(255,240,210,.07)'], [0.62, 'rgba(255,252,240,.34)'], [0.67, 'rgba(255,252,240,.08)'], [1, 'rgba(255,252,240,.1)']]) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, 128, 64); }), vertexColors: true, transparent: true, depthWrite: false });

// —— 攒零件：同一种材料的并成一个网格，颜色写在顶点上 ——
function kit(root = new Group()) {
  const bins = new Map(), tint = new Color(), M = new Matrix4();
  const api = {
    root,
    add(mat, geo, color = '#fff', { at = [0, 0, 0], rot = [0, 0, 0], size = 1, uv, paint, fold } = {}) {
      const o = new Mesh(geo); o.position.set(...at); o.rotation.set(...rot); typeof size === 'number' ? o.scale.setScalar(size) : o.scale.set(...size); o.updateMatrix(); M.copy(o.matrix);
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(M), n = g.attributes.position.count, c = new Float32Array(n * 3), p = v3(), base = new Color(color), U = g.attributes.uv || new Float32BufferAttribute(new Float32Array(n * 2), 2);
      const src = geo.index ? geo.toNonIndexed().attributes.position : geo.attributes.position;
      for (let i = 0; i < n; i++) { p.fromBufferAttribute(src, i); tint.copy(base); if (paint) { const k = paint(p, U.getX(i), U.getY(i)); typeof k === 'number' ? tint.multiplyScalar(k) : tint.copy(k); } c.set([tint.r, tint.g, tint.b], i * 3); if (uv) U.setXY(i, (fold ? abs(U.getX(i) * 2 - 1) : U.getX(i)) * uv[0], U.getY(i) * uv[1]); }
      if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push({ p: g.attributes.position.array, n: g.attributes.normal.array, u: U.array, c });
      return api;
    },
    // 按参数铺一张面：f(u, v) → 点
    sheet(mat, nu, nv, f, color, o = {}) {
      const P = [], T = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P.push(q.x, q.y, q.z); T.push(i / nu, j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } }
      const g = new BufferGeometry(); g.setIndex(I); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('uv', new Float32BufferAttribute(T, 2)); g.computeVertexNormals(); return api.add(mat, g, color, o);
    },
    tube(mat, pts, r, color, { closed = false, n = pts.length * 4, sides = 8, uv = [6, 1], ...o } = {}) { return api.add(mat, new TubeGeometry(new CatmullRomCurve3(pts, closed), n, r, sides, closed), color, { uv, ...o }); },
    lathe(mat, pts, color, o = {}) { return api.add(mat, new LatheGeometry(pts.map((q) => new Vector2(...q)), o.seg || 40), color, o); },
    ball(mat, r, at, color, o = {}) { return api.add(mat, SPHERE, color, { at, size: typeof r === 'number' ? r : r, ...o }); },
    // 朝着看的人的光晕、贴地的影子
    halo(x, y, z, r, color) { return api.add(halo, QUAD, color, { at: [x, y, z], size: r }); },
    shade(x, z, rx, rz = rx, k = 1) { return api.add(shade, QUAD, '#fff', { at: [x, 0.012, z], rot: [-Math.PI / 2, 0, 0], size: [rx * k, rz * k, 1] }); },
    done() {
      for (const [mat, list] of bins) {
        const n = list.reduce((a, q) => a + q.p.length, 0), all = { p: new Float32Array(n), n: new Float32Array(n), c: new Float32Array(n), u: new Float32Array((n / 3) * 2) }; let i = 0;
        for (const q of list) { for (const k of ['p', 'n', 'c']) all[k].set(q[k], i); all.u.set(q.u, (i / 3) * 2); i += q.p.length; }
        const g = new BufferGeometry(); for (const [k, name, s] of [['p', 'position', 3], ['n', 'normal', 3], ['c', 'color', 3], ['u', 'uv', 2]]) g.setAttribute(name, new Float32BufferAttribute(all[k], s));
        const m = new Mesh(g, mat); m.renderOrder = mat === shade ? -40 : mat === halo ? 3 : mat === glassy ? 2 : 0; root.add(m);
      }
      return root;
    },
  };
  return api;
}
const SPHERE = new SphereGeometry(1, 22, 16);
const QUAD = new BufferGeometry(); QUAD.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); QUAD.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); QUAD.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
const mix = (a, b, t) => new Color(a).lerp(new Color(b), t);
const WOOD = '#cda06f', DARK = '#8d6040', CREAM = '#f8ecd8', GREEN = '#8ba276';

// 蝴蝶结
function bow(k, mat, x, y, z, s, color, turn = 0) {
  for (const d of [-1, 1]) { k.ball(mat, [s * 0.52, s * 0.34, s * 0.2], [x + d * s * 0.5 * cos(turn), y + d * s * 0.5 * sin(turn), z], color, { rot: [0, 0, turn + d * 0.3] }); k.sheet(mat, 3, 6, (u, v) => v3(x + d * s * (0.1 + 0.34 * v) + (u - 0.5) * s * (0.14 + 0.14 * v), y - v * s * 0.95, z + 0.02 + 0.05 * s * sin(v * 5)), color); }
  k.ball(mat, [s * 0.17, s * 0.19, s * 0.2], [x, y, z + s * 0.06], color);
}

// —— 靠垫 ——
// out(θ) 外形半径；厚度往边上收；贴图正对着铺
function pillow({ out, fat = 0.46, front, back = '#fff', seam, trim = 0.032, puff = 2.6, dent, ruffle }) {
  const k = kit(), R = 1.35, m = cloth(front), plain = cloth(tile('linen')), at = (a, q, d) => { const r = out(a) * q, z = fat * sqrt(max(0, 1 - pow(q, puff))) * (1 - 0.05 * sin(a * 9) * q * q); return v3(r * cos(a), r * sin(a), d * z - (dent ? dent(r * cos(a), r * sin(a)) * d * (d > 0) : 0)); };
  const skin = (d, mat, color) => { const P = [], T = [], I = [], nu = 80, nv = 18; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu) * TAU, p = at(a, sin((j / nv) * Math.PI * 0.5), d); P.push(p.x, p.y, p.z); T.push(0.5 + p.x / (2 * R), 0.5 + p.y / (2 * R)); if (i < nu && j < nv) { const o = j * (nu + 1) + i; d > 0 ? I.push(o, o + nu + 1, o + nu + 2, o, o + nu + 2, o + 1) : I.push(o, o + nu + 2, o + nu + 1, o, o + 1, o + nu + 2); } } const g = new BufferGeometry(); g.setIndex(I); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('uv', new Float32BufferAttribute(T, 2)); g.computeVertexNormals(); k.add(mat, g, color); };
  skin(1, m, '#fff'); skin(-1, plain, back);
  if (ruffle) k.sheet(plain, 200, 4, (u, v) => { const a = u * TAU, r = out(a) + v * 0.2; return v3(r * cos(a), r * sin(a), 0.055 * v * sin(a * 34)); }, ruffle, { uv: [30, 1] });
  k.tube(plain, Array.from({ length: 72 }, (_, i) => at((i / 72) * TAU, 1, 1)), trim, seam, { closed: true, n: 160, sides: 6, uv: [40, 1] });
  return k;
}
const square = (a, r = 1.1, n = 5) => r / pow(pow(abs(cos(a)), n) + pow(abs(sin(a)), n), 1 / n) * (1 + 0.035 * pow(abs(sin(2 * a)), 6));
const CUSHIONS = {
  plaid() { const k = pillow({ out: (a) => square(a), front: face('plaid'), back: '#f0dcbc', seam: '#a65a48', dent: (x, y) => 0.13 * Math.exp(-(x * x + y * y) * 22) }); k.ball(cloth(tile('linen')), [0.085, 0.085, 0.04], [0, 0, 0.35], '#a65a48'); return { root: k.done(), low: 1.12 }; },
  daisy() { return { root: pillow({ out: (a) => 0.98 + 0.21 * pow(abs(cos(a * 4)), 0.62), front: face('daisy'), back: '#f5e8d2', seam: '#ecd9bb', dent: (x, y) => 0.1 * ss(0.62 - Math.hypot(x, y), 0, 0.12) - 0.13 * ss(0.5 - Math.hypot(x, y), 0, 0.4) }).done(), low: 1.12 }; },
  cloud() {
    // 五团圆的外轮廓
    const blobs = [[-0.78, -0.12, 0.5], [-0.32, 0.28, 0.6], [0.34, 0.2, 0.56], [0.82, -0.16, 0.46], [0, -0.22, 0.56]], out = (a) => { let r = 0; for (const [x, y, q] of blobs) { const b = x * cos(a) + y * sin(a), c = x * x + y * y - q * q, d = b * b - c; if (d > 0) r = max(r, b + sqrt(d)); } return min(r, sin(a) < 0 ? 0.68 / max(0.001, -sin(a)) : 9); };
    const k = pillow({ out, front: face('cloud'), back: '#e8e6ec', seam: '#d7d6e2', fat: 0.44, puff: 3 }); return { root: k.done(), low: 0.72 };
  },
  berry() {
    const out = (a) => { const y = sin(a); return y > 0 ? 1.04 + 0.05 * y : 1.04 * (1 + 0.2 * pow(-y, 3)) * (1 - 0.1 * sin(2 * (abs(a - Math.PI * 1.5))) ** 2); };
    const k = pillow({ out, front: face('berry'), back: '#c0605a', seam: '#a84c49', fat: 0.52 }), felt = cloth(tile('linen'));
    for (let i = 0; i < 7; i++) { const a = -1.32 + (i / 6) * 2.64; k.sheet(felt, 6, 8, (u, v) => { const w = 0.19 * sin(Math.PI * pow(v, 0.6)) * (u * 2 - 1), l = v * 0.62, x = sin(a) * l + cos(a) * w, y = 1.03 - cos(a) * l * 0.62 + sin(a) * w + 0.04; return v3(x, y, 0.05 + 0.52 * sqrt(max(0, 1 - pow(min(1, Math.hypot(x, y) / 1.09), 2.6))) + 0.035 + 0.05 * v * v); }, i % 2 ? '#8ba276' : '#7c9569', { paint: (p) => 1 }); }
    k.tube(felt, [v3(0, 1.0, 0.1), v3(0.02, 1.2, 0.12), v3(0.1, 1.36, 0.12)], 0.05, '#6f8a5c'); return { root: k.done(), low: 1.2 };
  },
  cheese() {
    // 圆角三角：一牙奶酪
    const c = [[-0.98, -0.5], [1.05, -0.5], [0.34, 0.66]], q = 0.3, out = (a) => { let r = 0; for (let i = 0; i < 3; i++) { const [x0, y0] = c[i], [x1, y1] = c[(i + 1) % 3], L = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / L, ny = -(x1 - x0) / L, d = nx * x0 + ny * y0 + q, k = nx * cos(a) + ny * sin(a); if (k > 0) r += pow(k / d, 13); } return 0.94 * pow(r, -1 / 13); };
    return { root: pillow({ out, front: face('cheese'), back: '#eec674', seam: '#d49c48', fat: 0.5, puff: 4 }).done(), low: 0.8 };
  },
};

// —— 灯 ——  y / color：光从哪儿来、什么颜色
const LIGHTS = {
  lamp() {
    const k = kit(), glaze = cloth(WHITE, { rough: 0.4, sheen: 0.2 }), wood = cloth(tile('wood'));
    k.lathe(glaze, [[0, 0.02], [0.3, 0.02], [0.34, 0.07], [0.33, 0.14], [0.37, 0.27], [0.36, 0.42], [0.27, 0.56], [0.13, 0.64], [0.1, 0.7], [0, 0.71]], '#a9ba9a', { paint: (p) => mix('#8fa583', '#c0cdb0', ss(p.y, 0.05, 0.6)) });
    k.lathe(wood, [[0, 0.68], [0.075, 0.68], [0.075, 0.95], [0, 0.95]], WOOD);
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; k.ball(glaze, [0.05, 0.05, 0.015], [sin(a) * 0.372, 0.33, cos(a) * 0.372], CREAM, { rot: [0, a, 0] }); }
    // 打褶的布罩子，下沿一圈小波浪
    k.sheet(lit, 180, 12, (u, v) => { const a = u * TAU, p = 0.012 * sin(a * 30), r = 0.34 + (0.66 - 0.34) * pow(1 - v, 0.86) + p; return v3(r * sin(a), 0.86 + 0.7 * v - (v < 0.04 ? 0.05 * abs(sin(a * 9)) : 0), r * cos(a)); }, '#fff', { paint: (p) => mix(mix('#e99f55', '#ffe2a0', ss(p.y, 0.8, 1.12)), '#f2b264', ss(p.y, 1.2, 1.6)).multiplyScalar(0.94 + 0.07 * sin(Math.atan2(p.x, p.z) * 30)) });
    k.tube(cloth(tile('linen')), ring(0.345, 1.56, 30), 0.022, '#c77a5b', { closed: true, n: 60 });
    k.sheet(cloth(tile('linen')), 144, 1, (u, v) => { const a = u * TAU; return v3(0.672 * sin(a), 0.875 - v * (0.05 + 0.05 * abs(sin(a * 12))), 0.672 * cos(a)); }, '#c77a5b');
    k.halo(0, 1.15, 0.1, 1.9, '#8a5a2a').shade(0, 0, 0.72, 0.5); return { root: k.done(), y: 1.08, color: 0xffb743, power: 2 };
  },
  mush() {
    const k = kit(), wood = cloth(tile('wood')), clay = cloth(WHITE, { rough: 0.6, sheen: 0.2 });
    k.lathe(wood, [[0, 0], [0.62, 0], [0.66, 0.05], [0.64, 0.13], [0, 0.14]], WOOD, { uv: [2, 0.4] });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.2 + 0.4 * ((i * 7) % 10) / 10; k.ball(cloth(tile('linen')), [0.1, 0.055, 0.1], [cos(a) * r, 0.14, sin(a) * r], i % 2 ? '#93a873' : '#7f9763'); }
    for (const [x, z, h, r, t] of [[-0.12, 0.02, 0.92, 0.46, 0.06], [0.36, 0.14, 0.52, 0.28, -0.14], [-0.44, 0.24, 0.36, 0.2, 0.16]]) {
      k.lathe(clay, [[r * 0.34, 0.1], [r * 0.27, h * 0.5], [r * 0.25, h]], '#f6e6cc', { at: [x, 0, z], rot: [0, 0, t] }); const ox = x - sin(t) * h, cap = [[r * 0.24, 0], [r * 0.7, -0.02], [r, 0.03], [r * 0.99, r * 0.2], [r * 0.82, r * 0.56], [r * 0.48, r * 0.8], [0, r * 0.87]];
      k.lathe(lit, cap, '#fff', { at: [ox, h * cos(t), z], rot: [0, 0, t], paint: (p) => mix('#ffdf9e', '#e8835f', ss(p.y, -0.01, r * 0.6)) });
      for (let i = 0; i < 8; i++) { const a = i * 0.8 + x * 5, q = i % 2 ? 0.62 : 0.34, s = r * (i % 2 ? 0.12 : 0.16); k.ball(lit, [s, s * 0.4, s], [ox + sin(a) * r * (q + 0.24), h * cos(t) + r * (q > 0.5 ? 0.42 : 0.72), z + cos(a) * r * (q + 0.24)], '#fff3d6', { rot: [cos(a) * (q + 0.3), 0, -sin(a) * (q + 0.3)] }); }
      k.halo(ox, h + r * 0.2, z + 0.1, r * 3, '#7a4726');
    }
    k.shade(0, 0.02, 0.98, 0.7); return { root: k.done(), y: 0.95, color: 0xffa766, power: 1.9 };
  },
  moon() {
    const k = kit(), wood = cloth(tile('wood')), r = dice(4), R = 0.62, pits = Array.from({ length: 15 }, () => { const a = r() * TAU, y = r() * 1.8 - 0.9, q = sqrt(1 - y * y); return [q * cos(a), y, q * sin(a), 0.1 + r() * 0.2]; }).concat([[-0.42, 0.42, 0.8, 0.3], [0.38, 0.55, 0.74, 0.17], [0.3, -0.2, 0.93, 0.24], [-0.3, -0.5, 0.8, 0.2], [0.62, 0.12, 0.77, 0.13], [-0.68, -0.08, 0.72, 0.15], [0.08, 0.16, 0.98, 0.1], [0.45, -0.62, 0.64, 0.14]]);
    k.add(lit, new SphereGeometry(R, 56, 40), '#fff', { at: [0, 1.02, 0], paint: (p) => { const n = p.clone().normalize(); let d = 0; for (const [x, y, z, w] of pits) d += Math.exp(-((n.x - x) ** 2 + (n.y - y) ** 2 + (n.z - z) ** 2) / (w * w)); return mix('#ffeebf', '#e0ae6c', min(1, d * 0.75)).lerp(new Color('#e59d5c'), 0.62 * ss(1 - n.z, 0.3, 1.0)); } });
    for (const a of [0.5, 2.6, 4.7]) k.tube(wood, [v3(cos(a) * 0.46, 0.0, sin(a) * 0.46), v3(cos(a) * 0.37, 0.28, sin(a) * 0.37), v3(cos(a) * 0.4, 0.56, sin(a) * 0.4)], 0.042, WOOD, { uv: [1, 0.2] }); k.tube(wood, ring(0.385, 0.42, 24), 0.03, WOOD, { closed: true, n: 48, uv: [2, 0.2] });
    k.halo(0, 1.02, -0.62, 2.1, '#a07a48').shade(0, 0, 0.8, 0.55); return { root: k.done(), y: 1.05, color: 0xffd08a, power: 1.9 };
  },
  jar() {
    const k = kit(), r = dice(15), cork = cloth(tile('card')), body = [[0, 0.03], [0.42, 0.03], [0.47, 0.09], [0.48, 0.2], [0.48, 0.78], [0.44, 0.92], [0.34, 1.0], [0.34, 1.12]];
    k.lathe(glassy, body, '#fff'); k.lathe(cork, [[0, 1.05], [0.32, 1.05], [0.35, 1.24], [0.3, 1.27], [0, 1.27]], '#d9ad7c', { uv: [2, 0.3] }); k.tube(cloth(tile('linen')), ring(0.358, 1.05, 24), 0.026, '#c69a68', { closed: true, n: 60, uv: [20, 1] }); bow(k, cloth(tile('linen')), 0.02, 1.04, 0.38, 0.17, '#c9786a');
    const path = Array.from({ length: 40 }, (_, i) => { const a = i * 0.82, q = 0.3 + 0.08 * sin(i * 2.1); return v3(cos(a) * q, 0.1 + 0.021 * i, sin(a) * q); }); k.tube(cloth(WHITE), path, 0.008, '#a87848', { n: 160, sides: 4 });
    for (let i = 1; i < 40; i += 2) { const p = path[i], s = 0.034 + r() * 0.014; k.ball(lit, s, [p.x, p.y, p.z], i % 3 ? '#ffe9a8' : '#ffd07c'); k.halo(p.x, p.y, p.z + 0.04, 0.2, '#8a5c22'); }
    k.halo(0, 0.56, 0.4, 1.35, '#5c3f1c').shade(0, 0, 0.72, 0.52); return { root: k.done(), y: 0.62, color: 0xffc270, power: 1.7 };
  },
  // 横过身后的一串：挂在画面两头外面。wide 时靠 fit 拉宽、抬高
  string() {
    const k = kit(), line = (t) => v3((t - 0.5) * 9.2, 2.86 - 0.46 * (1 - pow(abs(((t * 2) % 1) * 2 - 1), 2)), 0.1 * sin(t * 9)), n = 24, hues = ['#ffe2a0', '#ffd0a0', '#fff0c8', '#ffc8a4'];
    k.tube(cloth(WHITE), Array.from({ length: 60 }, (_, i) => line(i / 59)), 0.013, '#7a6148', { n: 160, sides: 5 });
    for (let i = 0; i < n; i++) { const p = line((i + 0.5) / n), c = hues[i % 4], s = i % 3 === 1; k.add(cloth(WHITE), new CylinderGeometry(0.026, 0.032, 0.07, 8), '#7a6148', { at: [p.x, p.y - 0.045, p.z] }); if (s) k.add(lit, starry(), c, { at: [p.x, p.y - 0.2, p.z], size: 0.135, paint: (q) => mix('#f2b565', '#fff3cc', ss(q.z, 0.05, 0.3)) }); else k.ball(lit, [0.068, 0.088, 0.068], [p.x, p.y - 0.155, p.z], c); k.halo(p.x, p.y - 0.17, p.z + 0.12, 0.44, s ? '#94672c' : '#7e5426'); }
    return { root: k.done(), y: 2.4, color: 0xffcf8c, power: 1.3, hang: true };
  },
};
const ring = (r, y, n = 24, f = () => 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return v3((r + f(a)) * sin(a), y, (r + f(a)) * cos(a)); });
let starGeo; // 鼓鼓的小星星
function starry() { if (starGeo) return starGeo; const g = new SphereGeometry(1, 30, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, y), k = 0.74 + 0.26 * cos(a * 5); p.setXYZ(i, x * k, y * k, z * 0.4); } g.computeVertexNormals(); return (starGeo = g); }

// —— 小摆件 ——  r：占地半径
const TOYS = {
  yarn() {
    const k = kit(), wool = cloth(decal(256, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 32; i++) { const q = g.createLinearGradient(0, i * 8, 0, i * 8 + 8); q.addColorStop(0, '#9c8a80'); q.addColorStop(0.45, '#fff'); q.addColorStop(1, '#8f7d74'); g.fillStyle = q; g.fillRect(0, i * 8, 256, 8); g.strokeStyle = 'rgba(120,96,84,.28)'; g.lineWidth = 1; for (let x = 0; x < 256; x += 7) { g.beginPath(); g.moveTo(x, i * 8 + 7); g.lineTo(x + 5, i * 8 + 1); g.stroke(); } } }));
    const ball = (x, z, r, c, s) => { const d = dice(s); k.ball(wool, r * 0.95, [x, r, z], c, { rot: [0.6, 0.4, 0.9] }); for (let i = 0; i < 13; i++) { const ax = v3(d() - 0.5, d() - 0.5, d() - 0.5).normalize(), u = v3(ax.y, -ax.x, 0.01).normalize(), w = ax.clone().cross(u), h = (d() - 0.5) * 0.7 * r, q = sqrt(r * r - h * h) * 0.985; k.tube(cloth(tile('linen')), Array.from({ length: 16 }, (_, j) => v3(x, r, z).addScaledVector(ax, h).addScaledVector(u, q * cos((j / 16) * TAU)).addScaledVector(w, q * sin((j / 16) * TAU))), r * 0.062, c, { closed: true, n: 34, sides: 5, uv: [10, 1] }); } k.shade(x + 0.03, z, r * 1.5, r * 1.2); };
    ball(0, 0, 0.4, '#e39f8d', 3); ball(0.52, 0.3, 0.25, '#e9ce94', 8);
    k.tube(cloth(tile('linen')), [v3(-0.3, 0.12, 0.26), v3(-0.44, 0.03, 0.4), v3(-0.2, 0.026, 0.62), v3(-0.3, 0.026, 0.54), v3(-0.5, 0.026, 0.66), v3(-0.72, 0.026, 0.56)], 0.024, '#e39f8d', { n: 60, sides: 6, uv: [16, 1] }); return { root: k.done(), r: 0.5 };
  },
  plant() {
    const k = kit(), clay = cloth(tile('linen')), leafM = cloth(WHITE, { rough: 0.62, sheen: 0.2 }), d = dice(6);
    k.lathe(clay, [[0, 0.02], [0.44, 0.02], [0.46, 0.05], [0.42, 0.09], [0, 0.09]], '#c98566', { uv: [4, 1] }); k.lathe(clay, [[0.26, 0.08], [0.35, 0.44], [0.4, 0.45], [0.405, 0.58], [0.35, 0.585], [0.34, 0.5], [0, 0.5]], '#d49273', { uv: [4, 1] });
    for (const x of [-0.13, 0.13]) k.ball(cloth(WHITE), [0.024, 0.03, 0.012], [x, 0.32, 0.325], '#5d3b30', { rot: [0.25, 0, 0] }); k.tube(cloth(WHITE), [v3(-0.045, 0.265, 0.318), v3(0, 0.243, 0.313), v3(0.045, 0.265, 0.318)], 0.009, '#5d3b30', { sides: 5 }); for (const x of [-0.2, 0.2]) k.ball(cloth(WHITE), [0.045, 0.026, 0.01], [x, 0.265, 0.27], '#e8a893', { rot: [0.25, x * 3, 0] });
    // 圆圆的叶子，一根细杆顶一片
    for (let i = 0; i < 19; i++) { const a = i * 2.4, q = 0.1 + 0.5 * sqrt((i + 0.5) / 19), h = 1.28 - q * 0.85 + d() * 0.12, x = cos(a) * q, z = sin(a) * q, s = 0.15 + d() * 0.06; k.tube(leafM, [v3(x * 0.2, 0.5, z * 0.2), v3(x * 0.45, 0.5 + (h - 0.5) * 0.6, z * 0.45), v3(x, h, z)], 0.013, '#a9a16e', { n: 8, sides: 5 }); k.ball(leafM, [s, 0.022, s], [x * 1.06, h, z * 1.06], ['#8aa677', '#9db685', '#789667'][i % 3], { rot: [0.5 + z * 0.8, 0, -x * 1.15], paint: (p) => mix(['#7f9d6c', '#93ad7b', '#6f8d5f'][i % 3], '#c5d1a2', ss(1 - Math.hypot(p.x, p.z), 0, 0.9) * 0.55) }); }
    k.shade(0, 0, 0.68, 0.52); return { root: k.done(), r: 0.76 };
  },
  mouse() {
    const k = kit(), felt = cloth(tile('blossom')), plain = cloth(tile('linen')), ink = cloth(WHITE, { rough: 0.35 });
    // 水滴身子，圆耳朵，毛线尾巴，肚子上一颗心
    k.sheet(felt, 40, 26, (u, v) => { const a = u * TAU, t = v * Math.PI, r = 0.44 * pow(sin(t), 0.82) * (1 - 0.34 * v), y = 0.4 - cos(t) * 0.44 + 0.1 * v; return v3(r * sin(a), max(0.01, y), r * cos(a) * 0.95); }, '#fff', { uv: [3, 1.4] });
    k.ball(plain, [0.35, 0.31, 0.33], [0, 0.98, 0.06], '#ead7bd'); k.ball(plain, [0.17, 0.135, 0.17], [0, 0.92, 0.32], '#f4e6d0'); k.ball(plain, [0.05, 0.04, 0.04], [0, 0.965, 0.48], '#d98c84');
    for (const s of [-1, 1]) { k.ball(plain, [0.2, 0.2, 0.06], [s * 0.29, 1.26, -0.02], '#dcc3a4', { rot: [0, s * 0.25, -s * 0.2] }); k.ball(felt, [0.135, 0.135, 0.05], [s * 0.285, 1.25, 0.025], '#f0b7aa', { rot: [0, s * 0.25, -s * 0.2] }); k.ball(ink, 0.037, [s * 0.15, 1.03, 0.345], '#40302d'); k.ball(plain, [0.055, 0.035, 0.02], [s * 0.225, 0.93, 0.305], '#eeb0a2', { rot: [0, s * 0.6, 0] }); k.ball(plain, [0.1, 0.1, 0.17], [s * 0.2, 0.09, 0.34], '#ead7bd'); k.ball(plain, [0.08, 0.17, 0.09], [s * 0.36, 0.56, 0.2], '#ead7bd', { rot: [-0.4, 0, s * 0.5] }); for (const y of [-0.02, 0.04]) k.tube(ink, [v3(s * 0.12, 0.93 + y * 0.5, 0.44), v3(s * 0.32, 0.93 + y * 2.4, 0.4)], 0.005, '#8a6a58', { sides: 4 }); }
    k.tube(plain, [v3(0.1, 0.1, -0.3), v3(0.42, 0.05, -0.34), v3(0.62, 0.045, -0.06), v3(0.52, 0.045, 0.24), v3(0.72, 0.045, 0.36)], 0.036, '#d9938a', { n: 40, uv: [10, 1] }); k.ball(plain, 0.036, [0.72, 0.045, 0.36], '#d9938a'); bow(k, plain, 0, 0.74, 0.34, 0.17, '#a9bfc9'); k.shade(0, 0.02, 0.72, 0.56); return { root: k.done(), r: 0.6 };
  },
  blocks() {
    const k = kit(), w = 0.5, paint = [(g) => heart(g, 38, INK.berry), (g) => star(g, 42, '#d9a24c'), (g) => paw(g, 44, INK.moss), (g) => flower(g, 48, '#fbf5e9', '#e6b766'), (g) => cherry(g, 40)];
    const faceOf = (i, c) => cloth(decal(128, 128, (g) => { g.drawImage(tile('wood').image, 10 + i * 40, 20, 100, 128, 0, 0, 128, 128); g.fillStyle = 'rgba(255,240,212,.42)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = c; g.lineWidth = 7; g.strokeRect(13, 13, 102, 102); g.save(); g.translate(64, 66); paint[i](g); g.restore(); }), { rough: 0.75, sheen: 0.12 });
    const cube = roundCube(w, 0.055);
    [[-0.27, 0, 0, 0.16, 0], [0.3, 0, 0.02, -0.24, 1], [0.0, w, 0.0, 0.34, 2]].forEach(([x, y, z, t, i]) => k.add(faceOf(i, ['#cc7a68', '#8ca4ae', '#92a67c'][i]), cube, '#fff', { at: [x, y + w / 2 + 0.005, z], rot: [0, t, 0] }));
    k.lathe(cloth(tile('wood')), [[0, 0], [0.19, 0], [0.2, 0.03], [0.02, 0.36], [0, 0.365]], '#e7ab96', { at: [0.02, w * 2 + 0.005, 0] }); k.shade(0, 0.02, 0.86, 0.62); return { root: k.done(), r: 0.62 };
  },
  tulip() {
    const k = kit(), milk = cloth(WHITE, { rough: 0.32, sheen: 0.3 }), petal = cloth(WHITE, { rough: 0.7, sheen: 0.3 });
    k.lathe(milk, [[0, 0.02], [0.24, 0.02], [0.3, 0.1], [0.33, 0.28], [0.27, 0.46], [0.15, 0.6], [0.14, 0.7], [0.19, 0.78], [0.17, 0.785], [0.12, 0.7], [0, 0.66]], '#f4ede1', { paint: (p) => mix('#c9d3d2', '#fbf6ec', ss(p.y, 0.02, 0.5)) }); k.tube(cloth(tile('linen')), ring(0.152, 0.65, 20), 0.02, '#c69a68', { closed: true, n: 40 }); bow(k, cloth(tile('linen')), 0.02, 0.64, 0.18, 0.15, '#c69a68');
    for (const [x, z, h, c, c2] of [[0.0, 0.05, 1.56, '#e6a09a', '#f8ddd0'], [-0.3, 0.02, 1.32, '#efc987', '#faeac4'], [0.32, 0.06, 1.24, '#d98882', '#f5cfc2']]) {
      k.tube(petal, [v3(x * 0.1, 0.6, 0), v3(x * 0.45, 0.6 + (h - 0.6) * 0.55, z * 0.5), v3(x, h, z)], 0.024, '#8ba276', { n: 14, sides: 6 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, o = i % 2 ? 1 : 0.86; k.sheet(petal, 6, 9, (u, v) => { const w = (u - 0.5) * 1.5 * sin(Math.PI * (0.1 + v * 0.7)), r = 0.145 * o * pow(sin(Math.PI * min(1, 0.1 + v * 0.74)), 0.7); return v3(x + r * sin(a + w), h - 0.03 + 0.34 * v * (1 - 0.3 * v * (abs(u - 0.5) * 2) ** 2.4), z + r * cos(a + w)); }, '#fff', { paint: (p) => mix(c, c2, 0.75 * ss(h + 0.12 - p.y, 0, 0.16) + 0.1 * o) }); }
      const s = sign(x) || 1; k.sheet(petal, 4, 10, (u, v) => { const l = v * 0.8, w = (u - 0.5) * 0.17 * sin(Math.PI * pow(min(1, v * 0.96 + 0.04), 0.6)); return v3(x * 0.2 + s * (0.06 + 0.42 * v * v) + w * 0.4, 0.62 + l * (1 - 0.28 * v), 0.08 + w); }, '#93aa7e', { paint: (p) => mix('#7d9669', '#b0c295', ss(p.y, 0.6, 1.3)) });
    }
    k.shade(0, 0, 0.54, 0.42); return { root: k.done(), r: 0.5 };
  },
};
function roundCube(w, r) { const g = new BufferGeometry(), P = [], T = [], I = [], n = 6, h = w / 2 - r; const F = [[v3(0, 0, 1), v3(1, 0, 0), v3(0, 1, 0)], [v3(0, 0, -1), v3(-1, 0, 0), v3(0, 1, 0)], [v3(1, 0, 0), v3(0, 0, -1), v3(0, 1, 0)], [v3(-1, 0, 0), v3(0, 0, 1), v3(0, 1, 0)], [v3(0, 1, 0), v3(1, 0, 0), v3(0, 0, -1)], [v3(0, -1, 0), v3(1, 0, 0), v3(0, 0, 1)]]; const N = [], cl = (x) => MathUtils.clamp(x, -h, h);
  for (const [d, a, b] of F) { const o = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = (t) => { const q = t / n; return q < 0.34 ? -w / 2 + (q / 0.34) * r : q > 0.66 ? w / 2 - ((1 - q) / 0.34) * r : -h + ((q - 0.34) / 0.32) * 2 * h; }, x = e(i), y = e(j), p = v3().addScaledVector(d, w / 2).addScaledVector(a, x).addScaledVector(b, y), c = v3(cl(p.x), cl(p.y), cl(p.z)), m = p.sub(c).normalize(); N.push(m.x, m.y, m.z); p.copy(c).addScaledVector(m, r); P.push(p.x, p.y, p.z); T.push(0.5 + x / w, 0.5 + y / w); if (i < n && j < n) { const q = o + j * (n + 1) + i; I.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } } }
  g.setIndex(I); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(T, 2)); return g; }

// —— 窝棚 ——  turn：跟着鼠鼠转的（矮口子一直对着脸）；root：不转的
// 窝圈：外形就是 bedding.js 里那一圈（小碟、纸板、秤都照着它的高度走），这里只管面料和花边
function nestRing(k, mat, color, { trims = [], uv = [9, 1.6], wave = 1 } = {}) {
  k.sheet(mat, 150, 28, (u, v) => ringAt(u, v - 0.25, wave), color, { uv, paint: (p) => new Color(color).multiplyScalar(0.62 + 0.38 * ss(p.y, -0.05, 0.3)) });
  for (const [m, r, c, mt] of trims) k.tube(mt || cloth(tile('linen')), Array.from({ length: 110 }, (_, i) => ringAt(i / 110, m, wave)), r, c, { closed: true, n: 220, sides: 7, uv: [60, 1] });
}
// 棚子：f(T, M)，T 从一头到另一头，M 从前沿到后面；里外两层，里层往里头暗下去
function shell(k, f, outer, inner, { gap = 0.05, uvO = [6, 3], uvI = [6, 3], color = '#fff', lining = '#fff', nu = 80, nv = 26, deep = 0.5, fold = false } = {}) {
  const mid = v3(0, 0.9, -1.2), dim = (p, u, v) => 1 - deep * ss(v, 0.02, 0.75) - 0.18 * ss(0.5 - p.y, 0, 0.5);
  k.sheet(outer, nu, nv, f, color, { uv: uvO, fold }); k.sheet(inner, nu, nv, (u, v) => { const p = f(u, v); return p.add(mid.clone().sub(p).setLength(gap)); }, lining, { uv: uvI, fold, paint: (p, u, v) => new Color(lining).multiplyScalar(dim(p, u, v)) });
}
// 宽一点高一点的拱：a 半宽，b 高，n 越大肩越方，前沿在 z0，进深 d
const arch = (a, b, n, z0, d) => (u, v) => { const t = Math.PI * u, s = v * Math.PI * 0.5, c = cos(t), y = sin(t), q = pow(pow(abs(c), n) + pow(abs(y), n), -1 / n); return v3(-a * c * q * pow(cos(s), 0.5), b * y * q * pow(cos(s), 0.42), z0 - d * sin(s)); };
const rim = (k, f, r, color, mat, o = {}) => k.tube(mat, Array.from({ length: 61 }, (_, i) => f(i / 60, 0)), r, color, { n: 130, sides: 9, uv: [26, 1], ...o });

const BUILD = {
  peach(k, knit) { nestRing(k, knit, '#ee9f88', { trims: [[0.109, 0.024, '#fff0dc'], [0.386, 0.016, '#fff0dc']], uv: [8, 1] }); // 缝在外侧的小叶子标签
    const p = ringAt(0.13, 0.02), felt = cloth(tile('linen')); for (const [a, s] of [[-0.5, 1], [0.55, 0.8]]) k.sheet(felt, 6, 8, (u, v) => { const w = 0.1 * s * sin(Math.PI * pow(v, 0.7)) * (u * 2 - 1), l = v * 0.34 * s, x = sin(a) * l + cos(a) * w, y = cos(a) * l - sin(a) * w, q = ringAt(0.13 + x * 0.075, 0.1 + y * 0.32); return q.add(v3(q.x, 0.6, q.z).setLength(0.03)); }, a < 0 ? '#8ba276' : '#9db388'); void p; },
  bear(k, knit) {
    // 比原来放大一点、往后挪了一点：站起来、蹦上秤都碰不到棚顶
    const set = (p) => v3(p.x * 1.1, p.y * 1.2 + 0.01, p.z * 1.15 - 1.05), P = (x, y, z) => { const q = set(v3(x, y, z)); return [q.x, q.y, q.z]; };
    shell(k, (u, v) => set(hoodAt(u, v)), knit, cloth(tile('dots')), { color: '#a3b78f', uvO: [5, 2], uvI: [5, 2.4], deep: 0.46 });
    const f = (t) => set(hoodAt(t, 0)); k.tube(knit, Array.from({ length: 61 }, (_, i) => f(i / 60)), 0.162, '#b4c4a0', { n: 130, sides: 12, uv: [12, 1] }); k.tube(cloth(tile('linen')), Array.from({ length: 61 }, (_, i) => f(i / 60).add(v3(0, 0, 0.155))), 0.036, '#fff0dc', { n: 130, sides: 7, uv: [40, 1] });
    for (const s of [-1, 1]) { k.ball(knit, [0.3, 0.34, 0.15], P(1.34 * s, 2.09, -0.237), '#a3b78f', { rot: [0, 0, -s * 0.52], uv: [2, 1] }); k.ball(cloth(tile('linen')), [0.19, 0.235, 0.1], P(1.34 * s, 2.08, -0.165), '#f2c4b2', { rot: [0, 0, -s * 0.52] }); }
    // 顶上睡着的小脸：两只闭着的眼睛、鼻子
    const ink = cloth(WHITE); for (const s of [-1, 1]) k.tube(ink, [-0.09, -0.045, 0, 0.045, 0.09].map((x) => set(v3(s * 0.33 + x, 2.345 - 0.04 * cos((x / 0.09) * 1.5), 0.092))), 0.016, '#5d3f35', { sides: 5 }); k.ball(cloth(tile('linen')), [0.085, 0.062, 0.05], P(0, 2.36, 0.105), '#c9786a'); for (const s of [-1, 1]) k.ball(cloth(tile('linen')), [0.085, 0.05, 0.03], P(s * 0.6, 2.235, 0.075), '#eeb0a2', { rot: [0, 0, -s * 0.3] });
  },
  berryRing(k) { nestRing(k, cloth(tile('seeds')), '#fff', { trims: [[0.25, 0.04, '#f9ecd6']], uv: [9, 1.2], wave: 0.35 }); },
  berryHood(k) {
    const f = arch(2.5, 2.98, 2.35, -1.08, 2.2), felt = cloth(tile('linen')); shell(k, f, cloth(tile('seeds')), cloth(tile('blossom')), { uvO: [5, 2.4], uvI: [5, 2.4] }); rim(k, f, 0.17, '#fff', cloth(tile('seeds')), { uv: [13, 0.8], sides: 14 }); k.tube(cloth(tile('linen')), Array.from({ length: 61 }, (_, i) => f(i / 60, 0).add(v3(0, 0, 0.165))), 0.036, '#f9ecd6', { n: 130, sides: 7, uv: [40, 1] });
    // 花萼：几片毛毡叶子从顶上搭下来
    const lay = (x, y, up) => { const t = Math.acos(MathUtils.clamp(-x / 2.5, -1, 1)), q = f(t / Math.PI, y); return q.add(v3(q.x * 0.3, 1, 0.5).setLength(up)); };
    for (let i = 0; i < 7; i++) { const a = -1.38 + i * 0.46; k.sheet(felt, 8, 12, (u, v) => { const w = 0.26 * sin(Math.PI * pow(v, 0.62)) * (u * 2 - 1), l = v * 1.02, x = sin(a) * l + cos(a) * w, y = -cos(a) * l * 0.66 + sin(a) * w * 0.7, q = lay(x, 0.03, 0); return v3(x, q.y + 0.2 + y * 0.48 * v + 0.05 * sin(v * 5 + i), q.z + 0.1 + 0.36 * sin(min(1.57, v * 2.2))); }, i % 2 ? '#8ba276' : '#7a9367', { paint: (p) => 1 }); }
    k.tube(felt, [v3(0, 3.1, -0.95), v3(0.03, 3.27, -0.95), v3(0.14, 3.42, -0.91)], 0.075, '#6f8a5c');
  },
  basketRing(k) { nestRing(k, cloth(tile('wicker'), { rough: 0.8, sheen: 0.12 }), '#fff', { uv: [14, 2.2], wave: 0.1 });
    // 搭在篮口的格子布，外沿一圈小波浪
    k.sheet(cloth(tile('gingham')), 220, 10, (u, v) => { const m = 0.47 - 0.33 * v - (v > 0.95 ? 0.022 * abs(sin(u * TAU * 21)) : 0), q = ringAt(u, m, 0.1), a = u * TAU; const n = v3(sin(a) * cos(m * TAU), sin(m * TAU) * 0.9, cos(a) * cos(m * TAU)).setLength(0.013 + 0.004 * sin(a * 42) * v); return q.add(n); }, '#fff', { uv: [16, 0.95] }); },
  basketHandle(k) {
    const f = (t) => { const a = Math.PI * t; return v3(-2.5 * cos(a) * pow(abs(cos(a)), -0.12), 0.1 + 3.02 * pow(sin(a), 0.72), -1.12); }, w = cloth(tile('wicker'), { rough: 0.8, sheen: 0.12 }), P = (o, ph) => Array.from({ length: 90 }, (_, i) => { const t = i / 89, a = t * 60 + ph; return f(t).add(v3(o * cos(a) * sin(Math.PI * t) + o * 0.6 * cos(a), o * sin(a) * 0.6, o * sin(a))); });
    for (const ph of [0, 2.1, 4.2]) k.tube(w, P(0.062, ph), 0.055, '#fff', { n: 260, sides: 6, uv: [30, 0.4] });
    // 顶上别一小束花
    const felt = cloth(tile('linen')), pet = cloth(WHITE, { rough: 0.8, sheen: 0.3 }); for (const [x, s, c] of [[-0.46, 0.2, '#e6a59b'], [0.02, 0.27, '#fbf3e4'], [0.46, 0.19, '#f0d08c']]) { const t = Math.acos(-x / 2.5) / Math.PI, y = f(t).y, z = -0.94; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.ball(pet, [s * 0.44, s * 0.23, s * 0.1], [x + cos(a) * s * 0.58, y + sin(a) * s * 0.58, z], c, { rot: [0, 0, a] }); } k.ball(felt, [s * 0.3, s * 0.3, s * 0.16], [x, y, z + 0.03], c === '#fbf3e4' ? '#e3b25e' : '#fbf0da'); }
    for (const [x, a] of [[-0.75, 1.1], [-0.24, -2.3], [0.27, 2.5], [0.74, -1.0]]) { const y = f(Math.acos(-x / 2.5) / Math.PI).y; k.sheet(felt, 5, 7, (u, v) => { const w = 0.09 * sin(Math.PI * pow(v, 0.7)) * (u * 2 - 1), l = v * 0.34; return v3(x + sin(a) * l + cos(a) * w, y + cos(a) * l - sin(a) * w, -0.97); }, '#8ba276'); }
  },
  tipi(k) {
    const n = 1.32, A = 2.72, B = 3.3, Z = -1.62, side = (h) => A * pow(1 - pow(min(1, h / B), n), 1 / n), f = (u, v) => { const s = u < 0.5 ? -1 : 1, h = B * (1 - pow(abs(u * 2 - 1), 1.5)) , d = v * Math.PI * 0.5, w = side(h); return v3(s * w * cos(d), h, Z - (0.25 + 2.35 * (w / A)) * sin(d) + 0.03 * sin(d * 14) * (w / A)); };
    shell(k, f, cloth(tile('stripe')), cloth(tile('stripe')), { uvO: [2.4, 2.2], uvI: [2.4, 2.2], nu: 80, deep: 0.42, fold: true });
    const felt = cloth(tile('linen')), wood = cloth(tile('wood')); rim(k, f, 0.045, '#e39b84', felt);
    // 四根杆子在顶上交叉
    for (const [x, z, X, Z2] of [[-A - 0.05, Z + 0.03, 0.2, Z - 0.02], [A + 0.05, Z + 0.03, -0.2, Z + 0.05]]) { const pts = Array.from({ length: 9 }, (_, i) => { const h = (B * i) / 8; return v3(sign(x) * (side(h) + 0.06), h, z); }); pts.push(v3(X, B + 0.34, Z2)); k.tube(wood, pts, 0.05, WOOD, { n: 40, uv: [1, 0.3] }); }
    bow(k, felt, 0, B + 0.02, Z + 0.1, 0.24, '#e39b84');
    // 两边挽起来的门帘
    for (const s of [-1, 1]) { k.sheet(cloth(tile('stripe')), 14, 24, (u, v) => { const h = 2.42 * (1 - v), w = v < 0.62 ? MathUtils.lerp(0.62, 0.16, ss(v, 0, 0.62)) : MathUtils.lerp(0.16, 0.42, ss(v, 0.62, 1)), x = side(h) + 0.02 - u * w * (h > 1.2 ? 0.55 : 0.55); return v3(s * x, h + 0.01, Z + 0.1 + 0.055 * sin(u * 16) + 0.05 * v); }, '#fff', { uv: [0.7, 2.2] }); const h = 2.42 * 0.38; bow(k, felt, s * (side(h) - 0.05), h, Z + 0.24, 0.2, '#e39b84'); }
    // 前沿一串小三角旗
    const flag = ['#e39b84', '#efcf88', '#a3b48e', '#f7ecd9', '#aac3cf']; for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, x = -1.24 + 2.48 * t, y = 2.47 - 0.25 * (1 - (2 * t - 1) ** 2), z = Z + 0.13; k.sheet(felt, 4, 4, (u, v) => v3(x + (u - 0.5) * 0.23 * (1 - v), y - v * 0.24, z + 0.02 * sin(v * 4 + i)), flag[i % 5]); } k.tube(felt, Array.from({ length: 12 }, (_, i) => { const t = i / 11; return v3(-1.28 + 2.56 * t, 2.49 - 0.25 * (1 - (2 * t - 1) ** 2), Z + 0.12); }), 0.014, '#fff0dc', { sides: 5 });
  },
  cap(k) {
    // 矮胖的奶油色菌柄做后墙，上面扣一顶大伞
    const f = arch(2.5, 2.66, 3, -1.35, 1.9), stem = cloth(tile('linen')), Y = 2.5, Z = -2.4, R = 2.85; shell(k, f, stem, cloth(tile('dots')), { color: '#f5e7cd', uvO: [8, 4], uvI: [5, 2.4], deep: 0.4 }); rim(k, f, 0.07, '#fff3dd', stem);
    const wob = (a) => 1 + 0.02 * sin(a * 5), up = (u, v) => { const a = u * TAU, q = v * Math.PI * 0.5, r = R * pow(cos(q), 0.8) * wob(a); return v3(r * sin(a), Y + 0.12 + 1.08 * sin(q), Z + r * cos(a) * 0.45); }; k.sheet(cloth(tile('spots')), 90, 22, up, '#fff', { uv: [4, 1.3] });
    // 伞底下的褶
    k.sheet(stem, 180, 8, (u, v) => { const a = u * TAU, r = R * wob(a) * (1 - 0.5 * v); return v3(r * sin(a), Y + 0.12 - 0.13 * sin(min(1, v * 3) * Math.PI * 0.5) + 0.2 * v + 0.018 * sin(a * 60), Z + r * cos(a) * 0.45); }, '#f3dfc0', { paint: (p) => new Color('#f3dfc0').multiplyScalar(1 - 0.45 * ss(1 - Math.hypot(p.x / R, (p.z - Z) / (R * 0.45)), 0, 0.5)) });
    k.tube(stem, Array.from({ length: 60 }, (_, i) => up(i / 60, 0)), 0.085, '#d78673', { closed: true, n: 140, uv: [40, 1] });
    // 右脚边几棵草，两朵小蘑菇。左边留给尾巴
    for (let s = 1, i = 0; i < 9; i++) { const x = 2.4 + 0.09 * i, h = 0.3 + 0.12 * ((i * 3) % 4); k.sheet(stem, 3, 6, (u, v) => v3(x + (u - 0.5) * 0.11 * (1 - v) + s * 0.12 * v * v * ((i % 3) - 0.6), h * v, -1.32 + 0.04 * i), i % 2 ? '#8ba276' : '#9cb287'); }
    for (const [x, s] of [[2.62, 0.17], [2.98, 0.12]]) { k.lathe(stem, [[s * 0.4, 0], [s * 0.34, s * 1.5]], '#f5e7cd', { at: [x, 0, -1] }); k.lathe(cloth(tile('spots')), [[s * 0.3, 0], [s * 1.15, 0.02], [s, s * 0.6], [s * 0.5, s * 0.95], [0, s * 1.02]], '#fff', { at: [x, s * 1.4, -1], uv: [0.7, 0.3] }); }
  },
  box(k) {
    const m = cloth(tile('card'), { sheen: 0.08 }), X = 2.42, Y = 2.1, T = 3.12, F = -1.35, B = -3.2, D = '#b07f50', slab = (pts, uv, deep) => k.sheet(m, 10, 10, (u, v) => { const a = pts[0].clone().lerp(pts[1], u), b = pts[3].clone().lerp(pts[2], u); return a.lerp(b, v); }, '#fff', { uv, paint: deep });
    const dark = (p) => new Color('#fff').multiplyScalar(1 - 0.34 * ss(F - p.z, 0.05, 1.9) - 0.12 * ss(0.5 - p.y, 0, 0.5));
    slab([v3(-X, 0, F), v3(-X, 0, B), v3(-X, Y, B), v3(-X, Y, F)], [1, 1], dark); slab([v3(X, 0, F), v3(X, 0, B), v3(X, Y, B), v3(X, Y, F)], [1, 1], dark); slab([v3(-X, 0, B), v3(X, 0, B), v3(X, Y, B), v3(-X, Y, B)], [2, 1], dark); // 后墙上也画了：小窗、相框、星星
    k.sheet(cloth(decal(1024, 512, (g) => { g.drawImage(tile('card').image, 0, 0, 512, 256, 0, 0, 1024, 512); g.lineCap = g.lineJoin = 'round'; g.globalAlpha = 0.9; g.fillStyle = '#b9d0d6'; g.fillRect(150, 70, 230, 190); g.save(); g.translate(230, 140); cloudy(g, 52); g.translate(80, 62); cloudy(g, 36); g.restore(); g.strokeStyle = '#f8ecd4'; g.lineWidth = 15; g.strokeRect(150, 70, 230, 190); g.beginPath(); g.moveTo(265, 70); g.lineTo(265, 260); g.moveTo(150, 165); g.lineTo(380, 165); g.stroke(); g.fillStyle = '#f3e5c8'; g.fillRect(660, 84, 170, 160); g.strokeStyle = '#c9665b'; g.lineWidth = 12; g.strokeRect(660, 84, 170, 160); g.save(); g.translate(745, 168); paw(g, 56, '#a8765a'); g.restore(); for (const [x, y, r, c] of [[500, 80, 26, '#efcf88'], [570, 170, 18, '#f8ecd4'], [470, 210, 16, '#e39b84'], [910, 120, 22, '#efcf88'], [70, 150, 20, '#e39b84']]) { g.save(); g.translate(x, y); g.rotate(x); star(g, r, c); g.restore(); } g.globalAlpha = 1; for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(214,171,123,.45)'; g.fillRect(Math.random() * 1024, Math.random() * 512, 4, 2); } }), { sheen: 0.08 }), 24, 24, (u, v) => { const x = (u * 2 - 1) * X; return v3(x, min(0.35 + v * 2.42, Y + (T - Y) * (1 - abs(x) / X) - 0.03), B + 0.02); }, '#fff', { paint: (p) => new Color('#fff').multiplyScalar(abs(p.x) > (T - p.y) / (T - Y) * X ? 0.7 : 0.74) }); k.sheet(m, 8, 4, (u, v) => v3((u * 2 - 1) * X * (1 - v), Y + (T - Y) * v, B), '#fff', { uv: [2, 0.5], paint: dark });
    // 屋顶两片，出檐；瓦楞断面露在前沿
    const E = 0.3, sl = (T - Y) / X; for (const s of [-1, 1]) { const lo = v3(s * (X + E), Y - sl * E, F + 0.2), hi = v3(0, T, F + 0.2), lo2 = lo.clone().setZ(B - 0.15), hi2 = hi.clone().setZ(B - 0.15); slab([lo, hi, hi2, lo2], [1.3, 1], (p) => new Color('#e6b1a0').multiplyScalar(1 - 0.3 * ss(F - p.z, 0.3, 2))); k.sheet(m, 40, 2, (u, v) => { const p = lo.clone().lerp(hi, u); p.y += 0.085 * v; return p.add(v3(0, 0, 0.012 * sin(u * 150) * (v === 0.5))); }, '#c08e5e', { paint: (p, u, v) => new Color('#e9c394').lerp(new Color('#9c6c40'), 0.5 + 0.5 * sin(u * 220)) }); slab([lo.clone().setY(lo.y + 0.085), hi.clone().setY(T + 0.085), hi2.clone().setY(T + 0.085), lo2.clone().setY(lo.y + 0.085)], [1.3, 1], () => new Color('#dd9f8d')); }
    // 正面：两扇翻开的纸板，蜡笔画着太阳、花、爪印
    const art = (n) => cloth(decal(256, 512, (g, w, h) => { g.drawImage(tile('card').image, 0, 0, 256, 512, 0, 0, w, h); g.lineCap = 'round'; const wax = (c, l) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = l; }; g.globalAlpha = 0.85; if (n) { wax('#e0a94e', 9); g.beginPath(); g.arc(128, 120, 38, 0, TAU); g.stroke(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.beginPath(); g.moveTo(128 + cos(a) * 54, 120 + sin(a) * 54); g.lineTo(128 + cos(a) * 76, 120 + sin(a) * 76); g.stroke(); } wax('#c9665b', 8); g.save(); g.translate(128, 270); heart(g, 42, '#c9665b'); g.restore(); } else { wax('#7f9a80', 8); for (const [x, y] of [[80, 250], [176, 200]]) { g.beginPath(); g.moveTo(x, 420); g.quadraticCurveTo(x - 14, y + 90, x, y); g.stroke(); g.save(); g.translate(x, y); flower(g, 44, x < 100 ? '#e7a79a' : '#fbf5e9', '#e0a94e', 7); g.restore(); g.save(); g.translate(x - 6, 350); g.rotate(1); leafy(g, 52, 17, '#7f9a80'); g.restore(); } g.save(); g.translate(128, 92); paw(g, 40, '#7d5646'); g.restore(); } g.globalAlpha = 1; for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(214,171,123,.5)'; g.fillRect(Math.random() * 256, Math.random() * 512, 3, 2); } g.fillStyle = 'rgba(248,236,212,.8)'; g.fillRect(0, 470, 256, 20); }), { sheen: 0.08 });
    for (const s of [-1, 1]) { const a = 0.7, w = 0.86; k.sheet(art(s > 0), 2, 2, (u, v) => { const q = s > 0 ? u : 1 - u; return v3(s * (X + q * w * cos(a)), v * Y * 0.92, F + q * w * sin(a) * 0.6); }, '#fff'); }
    // 山墙上一颗心、一截胶带、檐下小灯笼似的毛球
    const felt = cloth(tile('linen')); for (let i = 0; i < 11; i++) { const t = i / 10, x = -2.3 + 4.6 * t, y = T - sl * abs(x) - 0.1 - 0.05 * abs(sin(i * 1.57)); k.ball(felt, 0.075, [x, y, F + 0.24], ['#e39b84', '#efcf88', '#a3b48e', '#f7ecd9', '#aac3cf'][i % 5]); } void D;
  },
};
// liner：窝里铺的布；ring：转不转；big：棚子高，镜头要退多一点
const SHELTERS = {
  nest: { ring: 'peach', liner: 'blossom' }, hood: { still: ['bear'] }, both: { ring: 'peach', still: ['bear'], liner: 'blossom' },
  basket: { ring: 'basketRing', still: ['basketHandle'], liner: 'gingham' }, berry: { ring: 'berryRing', still: ['berryHood'], liner: 'blossom' },
  tipi: { still: ['tipi'] }, cap: { still: ['cap'] }, box: { still: ['box'] },
};

// parent 是场景，knitMap 是那张毛线布的照片贴图
let knit = null; // 毛线布那张照片，特写建好以后才有
export function createProps(parent, knitMap) {
  const made = {}, now = { cushion: null, light: null, toy: null, ring: null, still: [] };
  const under = new Mesh(QUAD.clone(), shade); under.geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(18).fill(1), 3)); under.rotation.x = -Math.PI / 2; under.renderOrder = -40; under.visible = false; parent.add(under);
  // 每种材料放一小片不显示的，着色器跟着特写一起先编好，换布置的时候不顿
  knit = cloth(knitMap); for (const m of [knit, lit, halo, glassy]) { const o = new Mesh(under.geometry, m); o.visible = false; parent.add(o); }
  const get = (id, make) => { if (!made[id]) { const q = make(); made[id] = q.root ? q : { root: q }; made[id].root.visible = false; parent.add(made[id].root); } return made[id]; };
  const part = (name) => get('s.' + name, () => { const k = kit(); BUILD[name](k, knit); return k.done(); });
  const swap = (slot, next) => { if (now[slot] === next) return; if (now[slot]) now[slot].root.visible = false; now[slot] = next; if (next) next.root.visible = true; };
  let away = 0, shone = 1;
  return {
    // 灯亮到几成：天色变过去的那一会儿，灯罩和光晕跟着暗一下再亮
    glow(k) { if (k === shone) return; shone = k; lit.color.setScalar(0.72 + 0.28 * k); halo.opacity = k; },
    // 换上这一套；返回窝里铺什么布、灯是什么颜色
    show(s) {
      swap('cushion', CUSHIONS[s.cushion] ? get('c.' + s.cushion, CUSHIONS[s.cushion]) : null);
      swap('light', LIGHTS[s.light] ? get('l.' + s.light, LIGHTS[s.light]) : null);
      swap('toy', TOYS[s.toy] ? get('t.' + s.toy, TOYS[s.toy]) : null);
      const q = SHELTERS[s.shelter] || {}; swap('ring', q.ring ? part(q.ring) : null);
      for (const o of now.still) o.root.visible = false; now.still = (q.still || []).map(part); for (const o of now.still) o.root.visible = true;
      return { liner: q.liner || null, light: now.light };
    },
    // half：地面中线上画面有多宽（一半）；shift：小摆件要不要让开（秤、纸板正从那边过）
    place(half, aspect, turn, hood, busy, dt) {
      const wide = aspect > 1.12, back = half * 1.24, L = now.light, C = now.cushion, T = now.toy;
      if (now.ring) now.ring.root.rotation.y = turn;
      under.visible = !!C;
      if (C) { const size = wide ? (hood ? 0.98 : 0.86) : 0.8, x = min(hood ? 3.95 : 2.95, back - (wide ? 1.02 : 0.62)); C.root.position.set(x, C.low * size * 0.985, -2.9); C.root.rotation.set(-0.24, -0.36, C.low < 0.9 ? -0.06 : -0.16); C.root.scale.setScalar(size); under.position.set(x, 0.012, -2.78); under.scale.set(1.5 * size, 0.62 * size, 1); }
      if (L) { if (L.hang) { L.root.position.set(0, wide ? (hood ? 0.12 : -0.2) : hood ? 1.25 : 0.75, hood ? -3.45 : -2.9); L.root.scale.set(1, 1, 1); } else L.root.position.set(-min(hood ? 3.55 : T && wide ? 2.42 : 2.72, back - (wide ? 0.78 : 0.52)), 0, T && wide && !hood ? -3.1 : -2.75); }
      if (T) {
        away = MathUtils.damp(away, busy ? 1 : 0, busy ? 14 : 5, dt); let x = max(0.4, half * 0.523 - T.r * 0.6 - 0.05), z = 4.9; // 竖屏摆在右前面空地上：左边是瓜子罐
        if (wide) for (z = -1.25; z > -2.2; z -= 0.1) { x = -min(hood ? 3.95 : 3.3, (half * (10.5 - z)) / 10.7 - T.r * 0.92); if (Math.hypot(x, z) > 2.6 + T.r * 0.86) break; } // 横屏在左后方，离鼠鼠一定远，画面窄就往后挪
        T.root.position.set(x - away * (wide ? 2.2 : -2.4), 0, z); T.root.rotation.y = wide ? 0.5 : -0.32; T.root.visible = away < 0.97; T.root.scale.setScalar(wide ? 0.86 : 0.56);
      }
      return L ? { x: L.hang ? -1.6 : L.root.position.x, y: L.y + L.root.position.y, z: L.root.position.z } : null;
    },
    made, now,
  };
}

// —— 挑选面板的小图 ——  单独做一件给 ui/thumbs.js 拍。光晕和影子拍不出来，去掉
const bare = (g) => { const L = []; g.traverse((o) => { if (o.material === halo || o.material === shade) L.push(o); }); for (const o of L) o.removeFromParent(); return g; };
const facing = (g) => { g.rotation.set(-0.4852, 0.5548, 0, 'YXZ'); const q = new Group(); q.add(g); return q; };
export function thing(slot, k) {
  if (slot === 'shelter') { const g = new Group(), q = SHELTERS[k]; for (const n of [q.ring, ...(q.still || [])]) if (n) { const b = kit(); BUILD[n](b, knit || cloth()); const o = b.done(); if (n === q.ring) o.rotation.y = -0.25; g.add(o); } return g; }
  if (slot === 'blanket') { const b = kit(), plain = k === 'white', at = (u, v, w = 0) => { const x = (u - 0.5) * 2, z = (v - 0.5) * 2; return v3(x * (1.5 + w), 0.09 * sin(x * 3 + z) + 0.06 * sin(z * 5 - x), z * (1.3 + w)); }; b.sheet(plain ? knit || cloth() : cloth(tile(k)), 40, 36, (u, v) => at(u, v), plain ? '#fff3df' : '#fff', { uv: plain ? [1.6, 1.4] : [0.86, 0.75] });
    b.tube(cloth(tile('linen')), Array.from({ length: 80 }, (_, i) => { const a = (i / 80) * TAU, c = cos(a), s = sin(a), m = 1 / max(abs(c), abs(s)); return at(0.5 + (c * m) / 2, 0.5 + (s * m) / 2, 0.04 + 0.05 * abs(sin(i * 1.18))); }), 0.055, '#fbf0da', { closed: true, n: 200, uv: [30, 1] }); return b.done(); }
  if (slot === 'back') { const b = kit(), p = k === 'room' ? null : paintBack(k, 1.3, 150), t = p && toTexture(p.canvas), w = cloth(tile('wood')); b.sheet(t ? new MeshBasicMaterial({ map: t, vertexColors: true }) : cloth(tile('linen')), 1, 1, (u, v) => v3((u - 0.5) * 2.6, (v - 0.5) * 2, 0), p ? '#fff' : '#e8cfa4'); for (const [x, y, a, c] of [[0, 1.05, 2.86, 0.16], [0, -1.05, 2.86, 0.16], [-1.36, 0, 0.16, 2.2], [1.36, 0, 0.16, 2.2]]) b.sheet(w, 1, 1, (u, v) => v3(x + (u - 0.5) * a, y + (v - 0.5) * c, 0.05), '#d9ad7c'); return facing(b.done()); }
  if (slot === 'light' && k === 'string') { const b = kit(), at = (t) => v3((t - 0.5) * 2, 0.5 * pow(t * 2 - 1, 2), 0); b.tube(cloth(WHITE), Array.from({ length: 20 }, (_, i) => at(i / 19)), 0.022, '#7a6148'); ['#ffd0a0', '#ffe2a0', '#ffc8a4', '#ffe2a0', '#ffd0a0'].forEach((c, i) => { const p = at((i + 0.5) / 5); b.add(cloth(WHITE), new CylinderGeometry(0.05, 0.06, 0.13, 10), '#7a6148', { at: [p.x, p.y - 0.09, 0] }); if (i % 2) b.add(lit, starry(), c, { at: [p.x, p.y - 0.36, 0], size: 0.24, paint: (q) => mix('#f2b565', '#fff3cc', ss(q.z, 0.05, 0.3)) }); else b.ball(lit, [0.13, 0.17, 0.13], [p.x, p.y - 0.3, 0], c); }); return facing(b.done()); } // 整串太长，拍一小截
  return bare({ cushion: CUSHIONS, light: LIGHTS, toy: TOYS }[slot][k]().root);
}
// 整套的小图：毯子上摆着窝、靠垫、灯和小摆件，就是那一套里的几样真东西
function whole(parts) {
  const p = sceneOf(parts), g = new Group(), box = new Box3(), size = new Vector3();
  const put = (slot, w, x, y, z, turn = 0) => { const k = p[slot]; if (slot !== 'blanket' && k === SCENE[slot].items[0].k) return; const o = thing(slot, k), q = new Group(); q.add(o); o.rotation.y += turn; box.setFromObject(q); box.getSize(size); const m = w / max(size.x, size.y); q.scale.setScalar(m); q.position.set(x - (box.min.x + box.max.x) * m / 2, y - box.min.y * m, z - (box.min.z + box.max.z) * m / 2); g.add(q); };
  put('blanket', 4.6, 0, -0.1, 0); put('shelter', p.shelter === 'nest' ? 2.7 : 3, 0.1, 0, -0.25); put('cushion', 1.35, 1.95, 0, -0.75); if (p.light === 'string') put('light', 4.2, 0, 1.75, -1.5); else put('light', 1.2, -1.95, 0, -0.75); put('toy', 0.95, -1.6, 0, 1);
  g.userData.view = [0.1, 0.42, 1]; g.userData.close = 0.72; return g;
}
// 登记到 ui/thumbs.js 的 THINGS：键是 'scene:部位:哪款'、'scene:set:哪套'。本来的样子（不搭、不放、日光、照片）不登记，画色卡
export function listThings(THINGS) {
  for (const slot in SCENE) SCENE[slot].items.forEach((q, i) => { if (i || slot === 'blanket') THINGS[`scene:${slot}:${q.k}`] = () => thing(slot, q.k); });
  for (const q of SCENE_SETS) THINGS[`scene:set:${q.k}`] = () => whole(q.parts);
}
