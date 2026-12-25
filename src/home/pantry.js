// 储物角：房子旁边桌上的小木架。粮罐、每种零食各一个玻璃罐、一袋垫料、一只装着收起来的家具的小木箱。
// 里面有多少全照存档来：每隔一会儿看一眼，多了就落进去，少了就少下去，不用别处来通知。
// 添粮是同一只粮罐：从架子上拿走（那儿空着），到碗边倒，倒完放回来，浅下去一截；见底了大袋子歪过来补满。见 lend / back
// 一共 6 次绘制（木架、布和杂物、罐里的东西、玻璃、盖子、标签），葵花籽、小仓鼠家的西兰花各另算 1 次；画影子时再加 3 次。
import {
  Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, fuse, materials } from './furniture.js';
import { houseView } from './view.js';
import { TREATS, floret } from './treats.js';
import { pieceMesh } from './hoard.js';
import { BEDDING, FURNITURE } from '../sim/goods.js';
import { batch } from './util.js';

const { PI, sin, cos, min, max, abs, hypot, sqrt, round, floor, log, sign } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const HAND = "STKaiti,'Kaiti SC',KaiTi,'Songti SC','Noto Serif SC',serif";
const SHORT = { seed: '葵花籽', corn: '玉米', berry: '蓝莓', yogurt: '酸奶豆', pea: '豌豆', broccoli: '西兰花' };
const KIBBLE = [0xc79255, 0xa8743f, 0xe2be7c, 0x8fa35b, 0xd98d5b, 0x8a6a48];

// —— 尺寸（架子自己的坐标：脚底 0，+z 朝着你）——
const LOW = 0.34, HIGH = 0.92, FRONT = 0.42, REAR = -0.4; // 前后两级台阶的面，和各自的中线
const SNACK = { r: 0.31, h: 0.68, neck: 0.215 }, BIG = { r: 0.4, h: 0.95, neck: 0.29 };
const STAND = 0.5, SACK = [-1.29, HIGH + STAND, REAR], GRAIN = [-0.42, HIGH, REAR], BAG = [0.4, HIGH, REAR], CRATE = [1.24, HIGH, REAR];
export const SIZE = [3.5, 2.2, 1.9]; // 宽 高 深，连罐子

let seed = 7; const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

// —— 罐里的东西怎么堆：一颗一颗往下落，挑最低的坑待着 ——
// 返回一串位置，从下往上，堆到 top 那么高为止。R 罐子里面的半径，s 一颗多大（半径），reach 最长的那头伸出去多远
function heap(R, s, reach, top) {
  const L = [], far = R - reach;
  for (;;) {
    let best = null;
    for (let t = 0; t < 26; t++) {
      const a = rnd() * 2 * PI, q = far * sqrt(rnd()), x = cos(a) * q, z = sin(a) * q; let y = s;
      for (const o of L) { const d2 = (o.x - x) ** 2 + (o.z - z) ** 2, k = 4 * s * s; if (d2 < k) y = max(y, o.y + sqrt(k - d2)); }
      if (!best || y < best.y) best = { x, y, z };
    }
    if (best.y > top || L.length > 180) break; L.push(best);
  }
  return L.sort((a, b) => a.y - b.y);
}
// 有 n 份的时候罐里看得见几颗：少的时候一颗就是一颗，多了慢慢往满里长，9999 正好顶到罐口
export function visible(n, cap) {
  if (n <= 0) return 0; const one = floor(cap * 0.6); if (n <= one) return round(n);
  return min(cap, one + max(1, round(((cap - one) * log(n / one)) / log(9999 / one))));
}

// —— 带颜色的几何 ——
const dye = (g, c, f) => { const k = new Color(c), p = g.attributes.position, a = []; for (let i = 0; i < p.count; i++) { const m = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : 1; if (m.isColor) a.push(m.r, m.g, m.b); else a.push(k.r * m, k.g * m, k.b * m); } g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g; };
const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; };
const join = (L) => mergeGeometries(L.map(plain));
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));
// 方方胖胖的布袋，口上卷一道边。rows: [高, 胖瘦]
function pouch(w, d, rows, color, trim, band) {
  const N = 28, pos = [], idx = [], col = [], base = new Color(color), edge = new Color(trim), c = new Color(), sq = (v, e) => sign(v) * abs(v) ** e;
  rows.forEach(([y, k, isTrim], j) => { for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * PI, fold = 1 + 0.022 * sin(a * 7 + j * 0.9) + 0.016 * sin(a * 11 - j * 1.7);
    pos.push(sq(cos(a), 0.62) * w * k * fold, y + 0.012 * sin(a * 3 + j), sq(sin(a), 0.62) * d * k * fold);
    c.copy(isTrim ? edge : base).multiplyScalar((0.9 + 0.1 * min(1, y * 5)) * (1 - 0.07 * max(0, sin(a * 7 + j * 0.9 + PI)))); if (band && y > band[0] && y < band[1]) c.set(band[2]); col.push(c.r, c.g, c.b);
    if (j) { const p = (j - 1) * N + i, q = (j - 1) * N + ((i + 1) % N), r = j * N + i, s = j * N + ((i + 1) % N); idx.push(p, r, q, q, r, s); }
  } });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 袋口露出来的一堆：一粒一粒的小团
function mound(n, w, d, y, s, colors, flat = 1) {
  const L = []; for (let i = 0; i < n; i++) { const a = i * 2.4, q = sqrt((i + 0.4) / n), g = new SphereGeometry(s * (0.85 + rnd() * 0.4), 7, 5); g.scale(1.15, flat, 1); L.push(at(dye(g, colors[i % colors.length], () => 0.9 + rnd() * 0.12), cos(a) * q * w, y + 0.09 * (1 - q * q), sin(a) * q * d, rnd(), rnd() * 6, rnd())); } return L;
}
// 收起来的家具：每样一件巴掌大的小样，一眼认得出是什么。都落在箱子里，底在 0
const wheelMini = () => [dye(at(new TorusGeometry(0.2, 0.022, 6, 28), 0, 0.24, 0.05), 0x8fc0a2), dye(at(new TorusGeometry(0.2, 0.022, 6, 28), 0, 0.24, -0.07), 0x8fc0a2), dye(at(new CylinderGeometry(0.195, 0.195, 0.11, 24), 0, 0.24, -0.01, PI / 2), 0xe8c690)];
const block = (w, h, d, c, ...p) => dye(at(new BoxGeometry(w, h, d), ...p), c), rod = (r, l, c, ...p) => dye(at(new CylinderGeometry(r, r, l, 9), ...p), c);
const MINI = {
  house: () => [block(0.36, 0.24, 0.26, 0xd8aa7e, 0, 0.12, 0), block(0.42, 0.04, 0.32, 0xc8745a, 0, 0.26, 0, 0.12), dye(at(new CylinderGeometry(0.07, 0.07, 0.01, 14), 0, 0.1, 0.134, PI / 2), 0x5d3a22)],
  bed: () => [dye(at(new TorusGeometry(0.15, 0.065, 8, 24), 0, 0.2, 0, 0.35), 0xefc6b4), dye(at(new CylinderGeometry(0.13, 0.13, 0.03, 18), 0, 0.2, -0.02, 0.35 + PI / 2), 0xfbf0e0)],
  wheel: wheelMini,
  tunnel: () => [dye(at(new CylinderGeometry(0.12, 0.12, 0.42, 14, 1, true), 0, 0.24, 0, 0, 0, 0.18), 0x7a5637), dye(at(new CylinderGeometry(0.095, 0.095, 0.424, 14), 0, 0.24, 0, 0, 0, 0.18), 0x4a311e), dye(at(new TorusGeometry(0.108, 0.018, 6, 18), -0.038, 0.447, 0, PI / 2, 0.18), 0xa27a52)],
  hammock: () => [dye(at(new CylinderGeometry(0.085, 0.085, 0.4, 14), 0, 0.25, 0, 0, 0, -0.15), 0xfff1da, (x, y) => new Color(floor((y + 9) * 14) % 2 ? 0xe2a18a : 0xfff1da)), dye(at(new TorusGeometry(0.089, 0.012, 6, 16), 0, 0.25, 0, PI / 2, -0.15), 0x9b7446)],
  sand: () => [block(0.4, 0.12, 0.3, 0xfaf3e6, 0, 0.16, 0, 0.5), block(0.34, 0.02, 0.24, 0xecdcb8, 0, 0.215, 0.03, 0.5)],
  dig: () => [block(0.4, 0.13, 0.3, 0xb68057, 0, 0.17, 0, 0.5), block(0.34, 0.02, 0.24, 0x6d4a30, 0, 0.23, 0.032, 0.5)],
  shelf: () => [block(0.38, 0.03, 0.2, 0xd8aa7e, 0, 0.4, 0), rod(0.018, 0.4, 0xb68057, -0.16, 0.2, 0.07), rod(0.018, 0.4, 0xb68057, 0.16, 0.2, 0.07), rod(0.018, 0.4, 0xb68057, -0.16, 0.2, -0.07), rod(0.018, 0.4, 0xb68057, 0.16, 0.2, -0.07), block(0.34, 0.025, 0.16, 0xe0b78b, 0, 0.22, 0)],
  box: () => [block(0.32, 0.27, 0.27, 0xc99e6b, 0, 0.18, 0), block(0.05, 0.274, 0.274, 0xe7cfa0, 0, 0.18, 0), block(0.15, 0.015, 0.27, 0xb98a58, -0.22, 0.33, 0, 0, 0, 0.5), block(0.15, 0.015, 0.27, 0xb98a58, 0.22, 0.33, 0, 0, 0, -0.5)],
  chew: () => [rod(0.03, 0.56, 0x8d6844, -0.04, 0.3, 0, 0.1, 0, 0.16), rod(0.024, 0.5, 0xa27a52, 0.05, 0.28, 0.03, -0.08, 0, -0.2), rod(0.02, 0.46, 0x6f4d31, 0, 0.28, -0.05, 0.05, 0, 0.02), dye(at(new SphereGeometry(0.05, 8, 5).scale(1, 0.3, 0.6), -0.1, 0.52, 0.02, 0, 0, 0.6), 0x86a562), dye(at(new SphereGeometry(0.05, 8, 5).scale(1, 0.3, 0.6), 0.12, 0.47, 0.03, 0, 0, -0.5), 0x9db36f)],
  peas: () => [dye(at(new CylinderGeometry(0.2, 0.15, 0.12, 20), 0, 0.2, 0, 0.45), 0xbcd6cf), dye(at(new CylinderGeometry(0.175, 0.175, 0.01, 20), 0, 0.252, 0.026, 0.45), 0x9ad0d8), ...[[-0.06, 0], [0.05, 0.03], [0, -0.06]].map(([x, z]) => dye(at(new SphereGeometry(0.03, 8, 6), x, 0.265 - z * 0.45, 0.03 + z), 0x8dbb4c))],
  millet: () => [dye(at(new CylinderGeometry(0.1, 0.075, 0.16, 14), 0, 0.14, 0), 0xd98a72), ...[-0.3, 0, 0.32].flatMap((a) => [rod(0.009, 0.26, 0x86a562, -sin(a) * 0.12, 0.33, 0, 0, 0, a), dye(at(new SphereGeometry(0.042, 8, 6).scale(1, 2.1, 1), -sin(a) * 0.24, 0.32 + cos(a) * 0.17, 0, 0, 0, a), 0xd9b25a)])],
  stone: () => [dye(at(new SphereGeometry(0.2, 14, 8).scale(1, 0.24, 0.75), 0, 0.23, 0, 0.4, 0, 0.1), 0xb7b1a8), dye(at(new SphereGeometry(0.15, 12, 8).scale(1, 0.24, 0.8), 0.02, 0.31, 0, 0.3, 0.6, -0.1), 0xc6c0b4)],
  lantern: () => [dye(at(new CylinderGeometry(0.1, 0.1, 0.2, 12), 0, 0.24, 0), 0xffe3ad), dye(at(new CylinderGeometry(0.05, 0.12, 0.07, 12), 0, 0.37, 0), 0x9db08a), dye(at(new CylinderGeometry(0.12, 0.12, 0.03, 12), 0, 0.13, 0), 0x9db08a), dye(at(new TorusGeometry(0.05, 0.01, 6, 14), 0, 0.44, 0), 0x8a6a48)],
  bottle: () => [dye(at(new CylinderGeometry(0.09, 0.09, 0.3, 14), 0, 0.27, 0), 0xb9dfe2), dye(at(new CylinderGeometry(0.05, 0.06, 0.08, 12), 0, 0.46, 0), 0xd98a72)],
};
const NOOK = [[-0.19, 0, -0.1, 0.25], [0.19, 0, -0.08, -0.3], [0, 0.03, 0.1, 0.1], [-0.17, 0.3, 0.02, -0.25], [0.17, 0.3, -0.02, 0.35]]; // 木箱里的五个位置，后两个搁在上面

// —— 共用的材料，几个家都用同一份 ——
let S;
function stuff() {
  if (S) return S; // 玻璃：正面几乎看不见，越到边上越亮，罐子才有形
  const clear = (m) => { m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4); diffuseColor.a = mix(.1, .74, rim); outgoingLight += vec3(.1, .13, .12) * rim;\n#include <opaque_fragment>'); }; return m; }, M = materials(), L = (p, n = 30) => new LatheGeometry(p.map((q) => new Vector2(...q)), n);
  // 玻璃罐：厚底、圆肩、口上一道唇。按直径、高各 1 画，摆的时候再拉
  const glass = L([[0, 0.02], [0.86, 0.02], [0.97, 0.05], [1, 0.12], [1, 0.74], [0.95, 0.83], [0.72, 0.91], [0.7, 0.95], [0.77, 0.965], [0.77, 0.995], [0.68, 1], [0.66, 0.9], [0.9, 0.8]]);
  const lid = join([dye(new CylinderGeometry(0.72, 0.62, 0.09, 26).translate(0, 0.03, 0), 0xd5ac88), dye(new CylinderGeometry(0.86, 0.86, 0.07, 26).translate(0, 0.1, 0), 0xc08a55), dye(new SphereGeometry(0.2, 14, 10).scale(1, 0.55, 1).translate(0, 0.2, 0), 0xc9765b)]);
  S = {
    M, glassGeo: glass, lidGeo: lid, ball: new SphereGeometry(1, 6, 4), floret: floret(true),
    glass: clear(new MeshPhysicalMaterial({ color: 0xdfeeea, roughness: 0.05, transparent: true, opacity: 0.99, depthWrite: false, envMapIntensity: 2.2 })),
    soft: new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), bits: new MeshStandardMaterial({ roughness: 0.55 }), leaf: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    lid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    // 端到碗边那只：底下垫着白垫料，玻璃画厚一点，口上一圈木边，不然只看见粮飘着
    thick: new MeshPhysicalMaterial({ color: 0xbfd9d4, roughness: 0.08, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.6 }), hoop: join([dye(new TorusGeometry(0.77, 0.045, 8, 32).rotateX(PI / 2).translate(0, 0.985, 0).scale(1, 1, 1), 0xc08a55), dye(new CylinderGeometry(0.93, 0.9, 0.05, 32).translate(0, 0.02, 0), 0xc08a55)]),
  };
  for (const g of [glass, lid, S.ball, S.floret, S.hoop]) g.userData.pantry = 1;
  return S;
}

// —— 标签：毛边纸，手写的字 ——
const CELL = [256, 128];
function drawLabels(g, list) {
  g.clearRect(0, 0, 512, 512); let r = 3; const j = () => ((r = (r * 7919 + 13) % 997) / 997 - 0.5) * 2;
  list.forEach(({ text, dot }, k) => {
    const x = (k % 2) * CELL[0], y = floor(k / 2) * CELL[1]; g.save(); g.translate(x + 128, y + 64);
    g.beginPath(); const P = []; for (let i = 0; i <= 14; i++) P.push([-116 + (232 * i) / 14, -52 + j() * 2.5]); for (let i = 1; i <= 7; i++) P.push([116 + j() * 2.5, -52 + (104 * i) / 7]); for (let i = 1; i <= 14; i++) P.push([116 - (232 * i) / 14, 52 + j() * 2.5]); for (let i = 1; i < 7; i++) P.push([-116 + j() * 2.5, 52 - (104 * i) / 7]);
    P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = '#fff6e0'; g.fill();
    g.strokeStyle = '#d8b98a'; g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeRect(-104, -41, 208, 82); g.setLineDash([]);
    const size = text.length > 2 ? 58 : 72, wide = dot ? 150 : 200; g.fillStyle = '#6b3d26'; g.font = `700 ${size}px ${HAND}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(j() * 0.03); g.fillText(text, dot ? 22 : 0, 3, wide);
    if (dot) { g.strokeStyle = '#a98a62'; g.lineWidth = 2; g.fillStyle = dot; g.beginPath(); g.ellipse(-76, 2, 15, 18, 0.4, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffffff66'; g.beginPath(); g.ellipse(-80, -5, 4, 6, 0.4, 0, 7); g.fill(); }
    g.restore();
  });
}

// 镜头要是停在 view，桌上一点落在画面哪儿：(x, y, z) → [x, y]
export function lensOf(H, view, P) {
  const w = innerWidth, h = innerHeight, f = H.framing(view, P), c = new PerspectiveCamera(H.camera.fov, w / h, 0.5, 400), v = new Vector3(); c.setViewOffset(w, h, (-f.sx * w) / 2, (f.sy * h) / 2, w, h);
  c.position.set(f.x + sin(f.az) * cos(f.el) * f.d, f.y + sin(f.el) * f.d, f.z + cos(f.az) * cos(f.el) * f.d); c.lookAt(f.x, f.y, f.z); c.updateMatrixWorld();
  return (x, y, z) => { v.set(x, y, z).project(c); return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]; };
}

export class Pantry {
  // home：小窝。getPantry(key) → { snacks: [{key, left}], stock: {家具: 几件}, bedding: 垫料的 key, open: 正拿着哪种零食, grain: 粮罐里还有多少 0..1, keep(v) 记下粮罐 }
  constructor(home) {
    this.home = home; this.data = home.getPantry(home.key); if (!this.data) return;
    const { M } = stuff(); seed = 7 + home.key.length * 31; this.time = 0; this.poll = 0; this.jobs = []; this.show = 1; this.wood = M.oak; this.dirty = true;
    this.root = new Group(); this.root.name = 'pantry'; home.scene.add(this.root); this.kinds = this.data.snacks.map((s) => s.key);
    this.rack(); this.jars(); this.cloth(); this.labels(); this.sync(); this.place(true);
  }

  rack() {
    const g = new Group(), m = this.wood, W = SIZE[0]; this.root.add(g);
    box(g, W, 0.08, 0.82, m, 0, LOW - 0.04, FRONT); box(g, W, LOW - 0.08, 0.07, m, 0, (LOW - 0.08) / 2, FRONT + 0.33); // 前面一级和它的挡板
    box(g, W, 0.08, 0.86, m, 0, HIGH - 0.04, REAR); box(g, W - 0.1, HIGH - LOW, 0.06, m, 0, (HIGH + LOW) / 2 - 0.04, 0.0);
    for (const s of [-1, 1]) { box(g, 0.08, LOW - 0.08, 0.7, m, s * (W / 2 - 0.09), (LOW - 0.08) / 2, FRONT); box(g, 0.08, HIGH - 0.08, 0.8, m, s * (W / 2 - 0.09), (HIGH - 0.08) / 2, REAR); }
    box(g, W, 0.05, 0.03, m, 0, HIGH + 0.02, REAR - 0.428); box(g, 0.76, STAND, 0.6, m, SACK[0], HIGH + STAND / 2, REAR); // 背后一道矮边；大粮袋垫高一截，歪过来正好够着粮罐口
    box(g, W, 0.035, 0.04, m, 0, LOW + 0.018, FRONT + 0.39);
    // 装家具的小木箱：几块板钉的，板子之间有缝
    const [x, y, z] = CRATE; for (const s of [-1, 1]) { for (let k = 0; k < 2; k++) { box(g, 0.86, 0.17, 0.045, m, x, y + 0.1 + k * 0.2, z + s * 0.3); box(g, 0.045, 0.17, 0.6, m, x + s * 0.41, y + 0.1 + k * 0.2, z); } for (const t of [-1, 1]) box(g, 0.06, 0.42, 0.06, m, x + s * 0.37, y + 0.21, z + t * 0.26); }
    box(g, 0.8, 0.03, 0.58, m, x, y + 0.03, z); fuse(g);
  }

  jars() {
    const { ball, bits, glassGeo, glass, lidGeo, lid, leaf } = S, n = this.kinds.length, span = 3.1 / n;
    this.J = [{ key: 'grain', p: GRAIN, d: BIG, s: 0.056, reach: 0.062, scale: null }, ...this.kinds.map((key, i) => {
      const t = TREATS[key].s, k = key === 'broccoli' ? 0.95 : 1.15, s = { seed: 0.055, corn: 0.063, berry: 0.083, yogurt: 0.075, pea: 0.073, broccoli: 0.09 }[key];
      return { key, p: [-1.55 + span * (i + 0.5), LOW, FRONT - 0.02], d: SNACK, s, reach: max(...t) * k * (key === 'seed' ? 0.8 : 1), scale: t.map((v) => v * k) };
    })];
    let count = 0, trees = 0; const m = new Matrix4(), c = new Color();
    for (const j of this.J) {
      j.m = new Matrix4().makeTranslation(...j.p); j.tilt = 0; j.lid = 0; j.n = 0; const spots = heap(j.d.r * 0.96, j.s, j.reach, j.d.h * 0.89 - j.s); j.cap = spots.length; j.tree = j.key === 'broccoli'; j.husk = j.key === 'seed'; j.first = j.tree ? trees : j.husk ? 0 : count; if (j.tree) trees += j.cap; else if (!j.husk) count += j.cap;
      j.slots = spots.map((q, i) => {
        const a = j.scale || [0.066, 0.045 + rnd() * 0.02, 0.055 + rnd() * 0.02], flat = j.tree ? 0.7 : 0.45;
        return { y: q.y + 0.03, p: new Vector3(q.x, q.y + 0.03, q.z), q: new Quaternion().setFromEuler(new Euler((rnd() - 0.5) * 6 * flat, rnd() * 6.3, (rnd() - 0.5) * 6 * flat)), s: j.husk ? new Vector3(1.12, 1.25, 1.12) : new Vector3(...a), drop: 0, wait: 0 };
      });
    }
    const inst = (geo, mat, k) => { const q = batch(new InstancedMesh(geo, mat, max(1, k)), mat === lid ? 1 : 0); q.userData.shared = true; q.frustumCulled = false; this.root.add(q); return q; };
    this.bits = inst(ball, bits, count); this.bits.castShadow = false; this.bits.receiveShadow = true; this.trees = trees ? inst(S.floret, leaf, trees) : null; const own = this.J.find((j) => j.husk), one = own && pieceMesh('s'); this.husks = own ? inst(one.geometry, (S.husk ||= one.material.clone()), own.cap) : null; // 黑白条的生葵花籽，和仓鼠粮堆里的一样；攒的瓜子是焦糖色，别认混
    this.lids = inst(lidGeo, lid, this.J.length); this.lids.castShadow = true; this.lids.receiveShadow = true;
    this.glass = inst(glassGeo, glass, this.J.length); this.glass.renderOrder = 4;
    for (const j of this.J) if (!j.tree && !j.husk) j.slots.forEach((_, i) => { c.set(j.key === 'grain' ? KIBBLE[i % KIBBLE.length] : TREATS[j.key].color).multiplyScalar(0.88 + rnd() * 0.2); this.bits.setColorAt(j.first + i, c); });
    m.makeScale(0, 0, 0); for (let i = 0; i < this.bits.count; i++) this.bits.setMatrixAt(i, m);
  }

  // 布袋、木箱里的小家具，合成一个网格；动哪件就改哪一段顶点
  cloth() {
    this.soft = new Mesh(new BufferGeometry(), S.soft); this.soft.castShadow = this.soft.receiveShadow = true; this.root.add(this.soft);
    const sack = [pouch(0.36, 0.27, [[0, 0.0], [0.0, 0.88], [0.05, 0.99], [0.3, 1.04], [0.62, 1], [0.86, 0.94], [0.93, 1.0, 1], [0.99, 1.02, 1], [1.02, 0.95, 1], [0.97, 0.87, 1], [0.86, 0.84, 1]], 0xcea47e, 0xe6cb9f, [0.14, 0.2, 0xc9765b]), ...mound(30, 0.27, 0.19, 0.88, 0.055, KIBBLE, 0.7)];
    this.parts = { sack: { g: join(sack).scale(1, 0.72, 1), p: SACK } };
  }
  // 木箱里谁待在哪个位置：原来在的不挪，新来的找空位；底下那件拿走了，搁在它上头的才落下来
  seat() {
    const old = this.nooks || [], want = this.keep.slice(0, NOOK.length), left = [...want], L = NOOK.map((_, i) => { const j = left.indexOf(old[i]); return j < 0 ? null : left.splice(j, 1)[0]; });
    for (const k of left) L[L.indexOf(null)] = k; for (const [up, low] of [[3, 0], [4, 1]]) if (L[up] && !L[low]) { L[low] = L[up]; L[up] = null; } return (this.nooks = L);
  }
  dress() {
    const b = BEDDING.find((q) => q.key === this.bed) || BEDDING[0], tint = new Color(b.tint), light = tint.clone().lerp(new Color(0xffffff), 0.35), old = this.parts.bag?.g; seed = 91;
    const curls = []; for (let i = 0; i < 34; i++) { const a = i * 2.4, q = sqrt((i + 0.4) / 34), g = new TorusGeometry(0.05 + rnd() * 0.02, 0.014, 4, 7, 3.6); curls.push(at(dye(g, i % 3 ? light : tint), cos(a) * q * 0.27, 0.72 + 0.12 * (1 - q * q) + rnd() * 0.03, sin(a) * q * 0.2, rnd() * 6, rnd() * 6, rnd() * 6)); }
    curls.push(at(dye(new SphereGeometry(0.3, 14, 8).scale(1, 0.4, 0.72), tint, () => 0.86), 0, 0.68, 0));
    this.parts.bag = { g: join([pouch(0.35, 0.27, [[0, 0], [0, 0.86], [0.06, 1.0], [0.28, 1.05], [0.52, 0.98], [0.68, 0.9], [0.74, 0.97, 1], [0.79, 0.99, 1], [0.81, 0.92, 1], [0.75, 0.84, 1]], 0xf1e4cb, 0x9db08a, [0.1, 0.13, 0x9db08a]), ...curls]), p: BAG }; old?.dispose();
    const L = []; this.seat().forEach((key, i) => { if (!key) return; const [x, y, z, a] = NOOK[i]; L.push(at(join((MINI[key] || MINI.box)()), x, 0.045 + y, z, 0, a)); });
    this.parts.crate?.g?.dispose(); this.parts.crate = { g: L.length ? join(L) : null, p: CRATE };
    // 拼起来，记住每件占哪一段
    let n = 0; const all = [], order = ['sack', 'bag', 'crate']; for (const k of order) { const q = this.parts[k]; q.from = n; q.n = q.g ? q.g.attributes.position.count : 0; n += q.n; if (q.g) all.push(q.g.clone().translate(...q.p)); }
    this.soft.geometry.dispose(); this.soft.geometry = mergeGeometries(all); this.soft.geometry.computeBoundingSphere(); this.soft.geometry.boundingSphere.radius += 1; for (const g of all) g.dispose();
  }
  // 把一件歪一歪、蹦一蹦。squash 竖着压扁一点
  sway(name, rz, dy, squash = 0) {
    const q = this.parts[name]; if (!q.n) return; const P = this.soft.geometry.attributes.position, N = this.soft.geometry.attributes.normal, a = q.g.attributes.position, b = q.g.attributes.normal, v = (this.v ||= new Vector3()), m = (this.mx ||= new Matrix4()), e = (this.eu ||= new Euler()); e.set(0, 0, rz); m.makeRotationFromEuler(e);
    const side = rz < 0 ? 0.33 : -0.33; // 绕着底边歪，不陷进板子里
    for (let i = 0; i < q.n; i++) { const w = 1 + squash * 0.5; v.set(a.getX(i) * w - side, a.getY(i) * (1 - squash), a.getZ(i) * w).applyMatrix4(m); P.setXYZ(q.from + i, v.x + side + q.p[0], v.y + dy + q.p[1], v.z + q.p[2]); v.set(b.getX(i), b.getY(i), b.getZ(i)).applyMatrix4(m); N.setXYZ(q.from + i, v.x, v.y, v.z); }
    P.needsUpdate = N.needsUpdate = true;
    const k = { sack: 5, bag: 6 }[name]; if (k && this.tags) this.slip(k, m.clone().premultiply(new Matrix4().makeTranslation(side + q.p[0], dy + q.p[1], q.p[2])).multiply(new Matrix4().makeTranslation(-side - q.p[0], -q.p[1], -q.p[2])));
  }

  labels() {
    const c = document.createElement('canvas'); c.width = c.height = 512; this.ink = c.getContext('2d'); this.paper = new CanvasTexture(c); this.paper.colorSpace = SRGBColorSpace; this.paper.anisotropy = 8;
    this.slips = []; let n = 0; const L = [], put = (k, w, x, y, z, r = 0, bend = 0) => {
      const g = new PlaneGeometry(w, w / 2, bend ? 8 : 1, 1), uv = g.attributes.uv, p = g.attributes.position, u0 = (k % 2) / 2, v0 = 1 - (floor(k / 2) + 1) / 4; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / 2, v0 + uv.getY(i) / 4);
      g.rotateZ(r); if (bend) { for (let i = 0; i < p.count; i++) { const a = p.getX(i) / bend; p.setXYZ(i, sin(a) * bend, p.getY(i), cos(a) * bend - bend); } g.computeVertexNormals(); } L.push(g.translate(x, y, z)); this.slips[k] = [n, p.count]; n += p.count;
    };
    put(0, 0.46, GRAIN[0], HIGH + 0.42, REAR + BIG.r + 0.008, 0.03, BIG.r + 0.008);
    this.J.slice(1).forEach((j, i) => put(i + 1, min(0.62, 2.6 / this.kinds.length), j.p[0], (LOW - 0.06) / 2 + 0.02, FRONT + 0.375, [0.03, -0.035, 0.02, -0.02, 0.03][i])); // 贴在台阶的挡板上，不遮罐里剩几颗
    put(5, 0.46, SACK[0], SACK[1] + 0.34, REAR + 0.29, -0.03, 1.1); put(6, 0.46, BAG[0], HIGH + 0.36, REAR + 0.3, -0.04, 0.9); put(7, 0.46, CRATE[0], HIGH + 0.2, REAR + 0.33, 0.02);
    const m = new MeshStandardMaterial({ map: this.paper, roughness: 1, alphaTest: 0.5, envMapIntensity: 0.6 }); this.tags = new Mesh(mergeGeometries(L), m); this.tags.receiveShadow = true; this.root.add(this.tags); this.flatTags = [this.tags.geometry.attributes.position.array.slice(), this.tags.geometry.attributes.normal.array.slice()];
  }
  // 贴在罐子、袋子上的标签跟着一起歪
  slip(k, m) {
    const P = this.tags.geometry.attributes.position, N = this.tags.geometry.attributes.normal, [a, b] = this.flatTags, [from, n] = this.slips[k], v = (this.v ||= new Vector3());
    for (let i = from; i < from + n; i++) { v.fromArray(a, i * 3).applyMatrix4(m); P.setXYZ(i, v.x, v.y, v.z); v.fromArray(b, i * 3).transformDirection(m); N.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = N.needsUpdate = true;
  }
  write() {
    const L = [{ text: '粮' }]; this.kinds.forEach((k) => L.push({ text: SHORT[k], dot: '#' + (k === 'broccoli' ? '4d7d33' : TREATS[k].color.toString(16).padStart(6, '0')) }));
    while (L.length < 5) L.push({ text: '' }); L.push({ text: '鼠粮' }); L.push({ text: (BEDDING.find((q) => q.key === this.bed) || BEDDING[0]).name.slice(0, 4) }, { text: '家具' }); drawLabels(this.ink, L); this.paper.needsUpdate = true;
  }

  // —— 看一眼存档 ——
  count(j) { return j.key === 'grain' || j.key === 'seed' ? round(j.cap * j.level) : visible(j.left, j.cap); }
  read() {
    const d = this.home.getPantry(this.home.key), solo = this.home.data.solo; this.data = d; this.open = d.open;
    const keep = []; this.stored = 0; for (const [k, n] of Object.entries(d.stock)) { const only = FURNITURE[k]?.only; if (!only || (only === 'hamster') === !!solo) { this.stored += n; for (let i = 0; i < min(n, 5); i++) keep.push([i, k]); } }
    keep.sort((a, b) => a[0] - b[0]); // 先每样来一件，再放第二件
    return { d, keep: keep.map((q) => q[1]) };
  }
  // 不演，直接摆成现在的样子
  sync() {
    const { d, keep } = this.read(); this.jobs = []; this.bed = d.bedding; this.keep = keep; this.dress(); this.write(); const care = this.home.care; this.clean = care.clean;
    for (const j of this.J) { j.level = j.key === 'grain' ? clamp(d.grain ?? 1, 0.15, 1) : 1; j.left = d.snacks.find((s) => s.key === j.key)?.left ?? 0; j.n = this.count(j); j.tilt = 0; j.lid = 0; j.guests = []; for (const s of j.slots) s.drop = s.wait = 0; }
    this.dirty = true;
  }
  look() {
    const { d, keep } = this.read(), H = this.home, care = H.care;
    for (const j of this.J) {
      if (j.key === 'grain') continue; const left = d.snacks.find((s) => s.key === j.key)?.left ?? 0, was = j.left; if (left === was) continue; j.left = left; if (left === Infinity) continue;
      if (left > was) this.fill(j, left - was); else this.take(j);
    }
    if (care.clean > this.clean + 0.02) this.puff(); this.clean = care.clean;
    if (d.bedding !== this.bed) { this.bed = d.bedding; this.dress(); this.write(); this.puff(); }
    if (keep.join() !== this.keep.join()) { const more = keep.length > this.keep.length; this.keep = keep; this.dress(); if (more) this.job('crate', 0.5, (t) => this.sway('crate', 0, 0.35 * (1 - ease(min(1, t * 1.6))), t > 0.6 ? 0.08 * sin((t - 0.6) * 2.5 * PI) : 0)); }
  }
  job(name, secs, run, end) { this.jobs = this.jobs.filter((q) => q.name !== name || (q.end?.(), false)); this.jobs.push({ name, t: 0, secs: this.home.still ? 0.01 : secs, run, end }); }

  // —— 看得见的变化 ——
  // 买来的落进罐里
  fill(j, more) {
    const from = j.n, to = this.count(j), show = max(0, to - from), start = to - show; j.n = to; if (this.home.still) { this.dirty = true; return; } // 只有多出来的往下落，原来躺着的不动
    // 罐里很多的时候，买一包看得见的只多一两颗：另外几颗借后面的空位落下来，落到上头几颗的位子上就混进去了
    j.guests = []; for (let i = to; i < min(j.cap, to + max(0, min(more, 10) - show)); i++) { const at = to - 1 - (i - to) % max(1, min(5, to)); if (at >= 0) j.guests.push({ i, at, wait: 0.35 + (show + i - to) * 0.055 + rnd() * 0.03, v: 0, drop: 1 }); }
    for (let i = start; i < to; i++) { const s = j.slots[i]; s.wait = 0.35 + (i - start) * 0.055 + rnd() * 0.03; s.drop = 1; s.v = 0; s.off = [(rnd() - 0.5) * 0.12 - (j.key === 'grain' ? 0.12 : 0), (rnd() - 0.5) * 0.12]; }
    j.falling = true; j.busy = this.time + 0.9 + (show + j.guests.length) * 0.055 + 0.5; this.home.sound?.('pour', null, 0.35); this.stir(0.5);
  }
  // 撒出去一颗：罐子朝窝里歪一下，最上面那颗没了
  take(j) { this.job(j.key, 0.55, (t) => { j.tilt = 0.42 * sin(PI * min(1, t)); if (t > 0.4) j.n = this.count(j); this.dirty = true; }, () => { j.tilt = 0; j.n = this.count(j); this.dirty = true; }); j.busy = max(j.busy || 0, this.time + 0.8); }
  // 瓜子随便撒，存档里没有数：少一点，见底了从粮袋旁边那半袋补上
  seed() { const j = this.J.find((q) => q.key === 'seed'); if (!j) return; j.level -= 0.04; if (j.level < 0.45) this.job('seedup', 1.6, () => {}, () => { const n = j.n; j.level = 1; j.n = n; this.fill(j, j.cap - n); }); this.take(j); }
  // 添粮：粮罐借去碗边。amount 是要倒掉大半碗的几成。返回一只一模一样的罐子，转轴在罐口边上，一歪就从那儿倒出来（怎么歪、倒多久归 feed.js）
  lend(amount) {
    const j = this.J?.[0]; if (!j) return null; const from = this.count(j), g = (this.twin ||= this.copy(j)); this.out = true; this.awayTo = 1;
    j.level = max(0.12, j.level - 0.1 - 0.22 * amount); this.data.keep?.(j.level < 0.34 ? 1 : j.level); g.userData.from = from; g.userData.to = this.count(j); return g;
  }
  // 放回架子上，见底了从大袋子里补
  back() { const j = this.J?.[0]; if (!j || !this.out) return; this.out = false; this.awayTo = 0; j.n = this.count(j); this.dirty = true; if (j.level < 0.34) this.job('back', 0.55, () => {}, () => this.top()); }
  // 碗边那只：玻璃、标签和里头的粮都照架子上的来。turn 绕罐口转；level(tip, done) 粮跟着往罐口滑、越倒越少
  copy(j) {
    const root = new Group(), turn = new Group(), r = j.d.r, h = j.d.h, lip = r * 0.77, bits = new InstancedMesh(S.ball, S.bits, j.cap), c = new Color(), m = new Matrix4(), q = new Vector3(); root.add(turn); root.visible = false;
    const body = new Group(); body.position.set(lip, -h, 0); turn.add(body); const glass = new Mesh(S.glassGeo, S.thick); glass.scale.set(r, h, r); glass.renderOrder = 4; const hoop = new Mesh(S.hoop, S.soft); hoop.scale.set(r, h, r); hoop.castShadow = true; body.add(glass, hoop, bits); bits.frustumCulled = false;
    for (let i = 0; i < j.cap; i++) { this.bits.getColorAt(j.first + i, c); bits.setColorAt(i, c); }
    const tag = new PlaneGeometry(0.46, 0.23, 8, 1), uv = tag.attributes.uv, p = tag.attributes.position; for (let i = 0; i < p.count; i++) { uv.setXY(i, uv.getX(i) / 2, 0.75 + uv.getY(i) / 4); const a = p.getX(i) / (r + 0.008); p.setXYZ(i, sin(a) * (r + 0.008), p.getY(i) + 0.42, cos(a) * (r + 0.008)); } tag.computeVertexNormals(); for (const a of [0, PI]) { const t = new Mesh(tag, this.tags.material); t.rotation.y = a; body.add(t); } // 朝哪边歪都看得见字
    root.traverse((o) => { if (o.isMesh && o.geometry !== tag) o.userData.shared = true; }); this.home.scene.add(root);
    root.userData = { turn, size: min(0.92, this.k / this.home.unit), drop: () => bits.dispose(), level: (tip, done) => {
      const { from, to } = root.userData, n = round(from + (to - from) * done), top = n ? j.slots[n - 1].y : 0, slide = max(0, h * 0.93 - top) * tip;
      for (let i = 0; i < n; i++) { const s = j.slots[i], y = s.y + slide, k = y > h * 0.72 ? 1 - 0.38 * clamp((y / h - 0.72) / 0.2, 0, 1) : 1; m.compose(q.set(s.p.x * k, y, s.p.z * k), s.q, s.s); bits.setMatrixAt(i, m); } bits.count = n; bits.instanceMatrix.needsUpdate = true;
    } }; return root;
  }
  // 大袋子歪过来，把粮罐补满
  top() {
    const j = this.J[0]; j.level = 1; j.busy = this.time + 3.4; let n = 0;
    this.data.keep?.(1); this.data.say?.('粮罐见底啦，正从旁边的大袋子里补满。');
    this.job('sack', 2.6, (t) => { const k = t < 0.25 ? ease(t / 0.25) : t > 0.75 ? ease((1 - t) / 0.25) : 1; this.sway('sack', -0.46 * k, 0); if (!n && t > 0.24) { n = 1; const left = j.n; j.n = left; this.fill(j, j.cap - left); } }, () => this.sway('sack', 0, 0));
  }
  puff() { this.job('bag', 0.6, (t) => this.sway('bag', 0.1 * sin(t * PI * 3) * (1 - t), 0, 0.14 * sin(t * PI * 2) * (1 - t)), () => this.sway('bag', 0, 0)); const p = this.world(BAG[0], HIGH + 0.95, REAR), c = (BEDDING.find((q) => q.key === this.bed) || BEDDING[0]).tint; if (!this.home.still) for (let i = 0; i < 5; i++) this.home.dust?.(p.x, p.y, p.z, 0, 0, c, 0.8); }
  // 罐子一响，醒着的鼠转过头来看
  stir(k) { const p = this.root.position; this.home.alert?.(p.x, p.z, k, !this.home.flat ? 0 : undefined); }
  world(x, y, z) { return this.root.localToWorld(new Vector3(x, y, z)); }

  // —— 摆在哪儿 ——
  // 一层：横屏在左前方，竖屏在画面下沿；有楼的：电脑上在房子左边的空桌上，手机上在房子前面
  spot() {
    const H = this.home, [W, D] = H.size, asp = innerWidth / innerHeight, tall = asp < 0.85, low = innerHeight < 500;
    const S = H.annex?.desk?.shelf; if (S && !tall && !low) return S; // 旁边搭了侧屋，电脑上架子到它自己说的那处去
    const A = H.anchor('shelf'); if (A) return [A.x, A.z, A.a, A.k]; if (H.lvs > 1) return tall ? this.corner() : low ? [-5.3, 8.7, 0.3, 1] : this.beside();
    const k = H.data.solo ? (H.unit < 0.8 ? 0.72 : 0.84) : 1; const q = k * (H.data.solo ? 0.92 : 0.86); return tall ? [W / 2 + 0.24 + 0.85 * q, H.mid - D / 2 + 2.75 * k, 1.37, q] : [-W / 2 + 2.1 * k, H.mid + D / 2 + 1.9 * k, 0.42, k];
  }
  // 照平常那个镜头，桌上一点落在画面横着的哪儿
  lens(mode, P) {
    const H = this.home, eye = lensOf(H, houseView(H.plan, H.lvs, mode, null, innerWidth, innerHeight), P), px = (x, y, z) => eye(x, y, z)[0];
    return { px, edges: (x, z, a, k) => { const X = (i, j) => px(x + (i * cos(a) + j * sin(a)) * k, 0.3, z + (j * cos(a) - i * sin(a)) * k); return [min(X(-1.75, 0.8), X(-1.75, -0.85)), max(X(1.75, 0.8), X(1.75, -0.85))]; } };
  }
  fresh() { const id = [innerWidth, innerHeight, this.home.lvs].join(); if (this.sideOf === id) return false; this.sideOf = id; return true; }
  // 竖屏：房子前面，贴着画面左边，给右下的楼层按钮让地方
  corner() {
    if (!this.fresh()) return this.side; const w = innerWidth, q = this.lens('window', { t: 96, r: 0, b: 132, l: 0 } /* 上面那枚、下面两行真占的地方，见 homeview.js 的 measure */), three = this.home.lvs > 2, short = three && innerHeight < 700, z = short ? 8.7 : three ? 8.85 : 8.95, k = short ? 0.8 : three ? 0.86 : 0.92; let x = -2.5;
    while (x > -7 && q.edges(x - 0.1, z, 0.24, k)[0] > w * 0.02) x -= 0.1; return (this.side = [round(x * 100) / 100, z, 0.24, k]);
  }
  // 电脑：房子左边还剩多宽就摆多大；窄得摆不下，就到房子前面去
  beside() {
    if (!this.fresh()) return this.side; const w = innerWidth, h = innerHeight, q = this.lens('house', { t: h * 0.04, r: w * 0.04, b: h * 0.09, l: w * 0.04 }), wall = q.px(-7.7, -0.5, 6.95), z = 6.4, a = 0.5;
    for (const k of [1.12, 1, 0.92, 0.84, 0.76]) for (let x = -9; x > -14; x -= 0.15) { const [l, r] = q.edges(x, z, a, k); if (r > wall - 8) continue; if (l > w * 0.015) return (this.side = [round(x * 100) / 100, z, a, k]); break; } // 右边离墙角留一点，左边别出画面
    return (this.side = [-4.4, 8.7, 0.34, 0.8]);
  }
  place(now) {
    const q = this.spot(), key = q.join(); if (key === this.key) return true; if (!now && this.show > 0.01) return false; // 先收起来，再在新地方摆出来
    this.key = key; const [x, z, a, k] = q; this.k = k; this.root.position.set(x, -0.5, z); this.root.rotation.y = a; this.root.updateMatrixWorld(true); this.hull = new Box3().setFromCenterAndSize(new Vector3(0, 1, 0), new Vector3(SIZE[0], 2, SIZE[2])); return true;
  }
  // 门口的纸箱别压在架子上
  near(x, z, r) { if (!this.root) return false; const p = this.root.position, a = this.root.rotation.y, dx = x - p.x, dz = z - p.z, u = dx * cos(a) - dz * sin(a), v = dx * sin(a) + dz * cos(a), k = this.k; return abs(u) < (SIZE[0] / 2) * k + r && abs(v) < (SIZE[2] / 2) * k + r; }
  // 跟着看一只的时候，架子正好挡在中间就让开
  blocks() { const w = this.home.view.follow; if (!w) return false; const inv = (this.inv ||= new Matrix4()).copy(this.root.matrixWorld).invert(), a = this.home.camera.position.clone().applyMatrix4(inv), b = w.shown[2].clone().applyMatrix4(inv), d = b.sub(a), t = (this.box3 ||= this.hull.clone().expandByScalar(0.25)); let lo = 0, hi = 1; for (const k of 'xyz') { const p = (t.min[k] - a[k]) / d[k], q = (t.max[k] - a[k]) / d[k]; lo = max(lo, min(p, q)); hi = min(hi, max(p, q)); } return lo < hi; }

  // —— 点它 ——
  // 返回 { key: grain | 零食 | bedding | stock, left }。罐子小，手指偏一点也算
  at(px, py) {
    if (!this.root || this.show < 0.9 || this.home.editing) return null; const c = this.home.camera.matrixWorld.elements, up = new Vector3(c[0], c[1], c[2]); let best = null, bd = 1;
    const T = (this.spots ||= [...this.J.map((j) => ({ key: j.key, c: [j.p[0], j.p[1] + j.d.h * 0.45, j.p[2]], r: j.d.r * 1.15, h: j.d.h * 0.62 })), { key: 'bedding', c: [BAG[0], HIGH + 0.45, REAR], r: 0.4, h: 0.55 }, { key: 'stock', c: [CRATE[0], HIGH + 0.3, REAR], r: 0.45, h: 0.4 }, { key: 'grain', c: [SACK[0], HIGH + 0.5, REAR], r: 0.4, h: 0.6 }]);
    for (const t of T) { const v = this.world(...t.c), [x, y] = this.home.screen(v), [x1, y1] = this.home.screen(v.clone().addScaledVector(up, t.r * this.k)), R = max(17, hypot(x1 - x, y1 - y)), d = hypot((px - x) / R, (py - y) / max(19, (R * t.h) / t.r)); if (d < bd) { bd = d; best = t; } }
    if (!best) return null; return best.key === 'stock' ? { key: 'stock', left: this.stored } : { key: best.key, left: this.J.find((j) => j.key === best.key)?.left };
  }
  // 点了一下、没什么可倒的时候，罐子晃一晃
  nudge(key) { const j = this.J.find((q) => q.key === key); if (j) this.job(key, 0.45, (t) => { j.tilt = 0.16 * sin(t * PI * 3) * (1 - t); this.dirty = true; }, () => { j.tilt = 0; this.dirty = true; }); else if (key === 'bedding') this.job('bag', 0.45, (t) => this.sway('bag', 0.08 * sin(t * PI * 3) * (1 - t), 0), () => this.sway('bag', 0, 0)); }

  // —— 每一帧 ——
  update(dt) {
    if (!this.root) return; const now = performance.now(), gone = now - (this.seen || now); this.seen = now; this.time += dt; const H = this.home, still = H.still;
    if (gone > 1500 && !H.editing) this.sync(); // 刚从别处回来，中间的不补演
    // 布置的时候收起来，不挡着；买的、收的，等布置完了再落进去
    const here = !H.editing && this.key === this.spot().join() && !this.blocks(); this.show = still ? +here : clamp(this.show + (here ? dt : -dt) / 0.28, 0, 1); if (!here && !H.editing && this.show < 0.01) this.place();
    const s = this.show * this.k; this.root.visible = this.show > 0.01; this.root.scale.setScalar(max(1e-3, s * (here ? 1 + 0.06 * sin(PI * this.show) : 1))); if (!this.root.visible) return;
    if (this.show === 1 && (this.poll -= dt) < 0) { this.poll = 0.12; this.look(); }
    for (const q of [...this.jobs]) { q.t = min(1, q.t + dt / q.secs); q.run(q.t); if (q.t >= 1) { this.jobs = this.jobs.filter((o) => o !== q); q.end?.(); } }
    let moving = this.dirty; for (const j of this.J) { const open = j.key === this.open || (j.busy || 0) > this.time, was = j.lid; j.lid = still ? +open : clamp(j.lid + (open ? dt : -dt) / 0.25, 0, 1); if (j.lid !== was || j.falling) { j.fresh = true; moving = true; } }
    const to = this.awayTo || 0; if ((this.away || 0) !== to) { this.away = still ? to : clamp((this.away || 0) + (to ? dt : -dt) / 0.3, 0, 1); moving = true; }
    if (moving) this.lay(dt); this.dirty = false;
  }
  lay(dt) {
    const m = (this.ma ||= new Matrix4()), jm = (this.mb ||= new Matrix4()), q = (this.qa ||= new Quaternion()), one = (this.vo ||= new Vector3(1, 1, 1)), v = (this.vb ||= new Vector3()), w = (this.vc ||= new Vector3()), e = (this.ea ||= new Euler()), none = (this.zero ||= new Matrix4().makeScale(0, 0, 0));
    this.J.forEach((j, k) => {
      const front = j.d.r * 0.8; // 朝后面的窝里歪：绕着罐底后沿转
      e.set(-j.tilt, 0, 0); q.setFromEuler(e); v.set(0, 0, front).applyQuaternion(q); jm.compose(w.set(j.p[0], j.p[1], j.p[2] - front).add(v), q, one);
      if (!k && this.away) { const s = max(1e-3, 1 - ease(this.away)); jm.multiply(m.makeScale(s, s, s)); } // 粮罐借走了，架子上空着
      m.makeScale(j.d.r, j.d.h, j.d.r).premultiply(jm); this.glass.setMatrixAt(k, m); if (!k && j.was !== j.tilt + (this.away || 0) * 9) { j.was = j.tilt + (this.away || 0) * 9; this.slip(0, (this.mc ||= new Matrix4()).makeTranslation(-j.p[0], -j.p[1], -j.p[2]).premultiply(jm)); }
      // 盖子掀起来，靠在罐子后面肩上
      const o = ease(j.lid), y = j.d.h, R = j.d.r; e.set(-1.05 * o, 0, 0.12 * o); q.setFromEuler(e); m.compose(w.set(0.05 * o, y + 0.1 * sin(PI * o) + 0.02 * o, -R * 0.78 * o), q, v.set(R, 0.5 * R + 0.12, R)).premultiply(jm); this.lids.setMatrixAt(k, m);
      const mesh = j.tree ? this.trees : j.husk ? this.husks : this.bits; let falling = false; const guests = j.guests || [];
      j.slots.forEach((s, i) => {
        if (i >= j.n) {
          const g = guests.find((o) => o.i === i); if (!g) return mesh.setMatrixAt(j.first + i, none); falling = true; if ((g.wait -= dt) > 0) return mesh.setMatrixAt(j.first + i, none);
          const o = j.slots[g.at]; g.v += 13 * dt; g.drop -= g.v * dt; if (g.drop <= 0 || g.at >= j.n) { j.guests = j.guests.filter((q) => q !== g); return mesh.setMatrixAt(j.first + i, none); }
          const up = (j.d.h + 0.42 - o.y) * g.drop, c = clamp((o.y + up - j.d.h * 0.72) / (j.d.h * 0.2), 0, 1); m.compose(w.set(o.p.x * (1 - c), o.y + up, o.p.z * (1 - c)), o.q, o.s).premultiply(jm); return mesh.setMatrixAt(j.first + i, m);
        }
        let up = 0, ox = 0, oz = 0; if (s.drop) { if ((s.wait -= dt) > 0) { falling = true; return mesh.setMatrixAt(j.first + i, none); } s.v += 13 * dt; s.drop -= s.v * dt; const top = j.d.h + 0.42 - s.y; if (s.drop <= 0) s.drop = 0; else { falling = true; up = top * s.drop; const c = clamp((s.y + up - j.d.h * 0.72) / (j.d.h * 0.2), 0, 1); ox = (s.off[0] - s.p.x) * c; oz = (s.off[1] - s.p.z) * c; } }
        m.compose(w.set(s.p.x + ox, s.y + up, s.p.z + oz), s.q, s.s).premultiply(jm); mesh.setMatrixAt(j.first + i, m);
      }); j.falling = falling;
    });
    for (const q of [this.bits, this.trees, this.husks, this.lids, this.glass]) if (q) q.instanceMatrix.needsUpdate = true;
  }
  dispose() { if (!this.root) return; this.twin?.userData.drop(); for (const q of [this.bits, this.trees, this.husks, this.lids, this.glass]) q?.dispose(); this.paper.dispose(); this.tags.material.dispose(); for (const q of Object.values(this.parts)) q.g?.dispose(); }
}
