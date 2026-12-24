// 玩的、用的那几件：跑轮、瞭望台、挖挖盆、浴沙盆、水盆、盆栽、石板、夜灯、苹果枝、粮碗水壶的外样，还有小桥、小推车、地毯、花盆。
// 只管长什么样。占地、门口、能站的面在 furniture.js 里，换款式不许动那些。
// 每件用 brush 画：零件按材质并成一整块，颜色写在顶点上，一件只画两三次。
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Group, IcosahedronGeometry, OctahedronGeometry,
  LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, Quaternion, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { plush, wood } from './textures.js';
import { itemOf } from '../sim/styles.js';

const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math, TAU = PI * 2;
// 全套就用这些颜色，搭在一起不打架
export const C = {
  cream: '#fbefd8', milk: '#fff8ea', oat: '#ead6b4', pine: '#e2ba91', oak: '#b5825a', bark: '#8a6344', cocoa: '#6b4a36', ink: '#54392c',
  coral: '#dc8b73', berry: '#cf6457', pink: '#f2c4b6', blush: '#eaa596', honey: '#ecc26c', sun: '#e9ae49', orange: '#e79a53',
  sage: '#a3b78d', leaf: '#7fa062', moss: '#62834e', mint: '#cfdcc0', sky: '#b1cad6', blue: '#7f9fb5', navy: '#56697f', plum: '#a98098',
};
// 自己的随机数：同一款每次长得一样，也不打乱别处贴图的顺序
let seed = 1; const R = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

// —— 材质：全窝共用 ——
let S; const arts = new Map();
function mats() {
  if (S) return S;
  const std = (o) => new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, ...o }), nap = plush('#f4f1ec', [3, 3]);
  return (S = {
    wood: std({ roughness: 0.7, map: wood('#fffaf2', '#a98258') }), felt: std({ roughness: 1, map: nap, side: DoubleSide }),
    glaze: std({ roughness: 0.3, side: DoubleSide }), matte: std({ roughness: 0.92, side: DoubleSide }),
  });
}
// 画出来的面：同名的只画一次
function art(name, w, h, draw, o = {}) {
  if (arts.has(name)) return arts.get(name);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; seed = 77; draw(g, w, h);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, map, vertexColors: true, ...o }); arts.set(name, m); return m;
}

// —— 刷子 ——
const V = new Vector3(), Q = new Quaternion(), E = new Euler(), K = new Vector3(), M4 = new Matrix4(), c0 = new Color(), c1 = new Color();
const mat4 = (p, r, s = 1) => new Matrix4().compose(V.set(...(p || [0, 0, 0])), Q.setFromEuler(r ? E.set(r[0], r[1], r[2], r[3] || 'XYZ') : E.set(0, 0, 0, 'XYZ')), typeof s === 'number' ? K.setScalar(s) : K.set(...(s || [1, 1, 1])));
// color 可以是一个颜色，也可以是 [下面, 上面]，中间慢慢过渡
function brush(parent, shadow = true) {
  const bins = new Map(), stack = [new Matrix4()];
  const b = (m, geo, color = '#fff', p, r, s) => {
    const n = geo.attributes.position.count, y = geo.attributes.position, col = new Float32Array(n * 3), two = Array.isArray(color);
    c0.set(two ? color[0] : color); if (two) { c1.set(color[1]); geo.computeBoundingBox(); } const lo = two && geo.boundingBox.min.y, hi = two && geo.boundingBox.max.y - lo || 1;
    for (let i = 0; i < n; i++) { const t = two ? (y.getY(i) - lo) / hi : 0; col[i * 3] = c0.r + (two ? (c1.r - c0.r) * t : 0); col[i * 3 + 1] = c0.g + (two ? (c1.g - c0.g) * t : 0); col[i * 3 + 2] = c0.b + (two ? (c1.b - c0.b) * t : 0); }
    geo.setAttribute('color', new BufferAttribute(col, 3)); if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i)); geo.clearGroups();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    geo.applyMatrix4(M4.multiplyMatrices(stack[stack.length - 1], mat4(p, r, s))); bins.has(m) ? bins.get(m).push(geo) : bins.set(m, [geo]); return b;
  };
  b.at = (p, r, s, fn) => { stack.push(new Matrix4().multiplyMatrices(stack[stack.length - 1], mat4(p, r, s))); fn(b); stack.pop(); return b; };
  b.end = () => { for (const [m, list] of bins) { const g = list.length > 1 ? mergeGeometries(list) : list[0], o = new Mesh(g, m); if (list.length > 1) for (const q of list) q.dispose(); o.castShadow = shadow && !m.transparent; o.receiveShadow = true; o.name = 'paint'; parent.add(o); } bins.clear(); return parent; };
  return b;
}
// —— 零件 ——
const ball = (a = 12, b = 8) => new SphereGeometry(1, a, b), rod = (r0, r1, h, n = 16) => new CylinderGeometry(r0, r1, h, n), ring = (r, t, a = 44, b = 8, arc = TAU) => new TorusGeometry(r, t, b, a, arc);
const lat = (pts, n = 40) => new LatheGeometry(pts.map((q) => new Vector2(...q)), n), pipe = (pts, r, n = 20, k = 7) => new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), n, r, k);
// 圆角木料，木纹顺着长边
function bar(w, h, d, r = 0.04) {
  const g = new RoundedBoxGeometry(w, h, d, 2, min(r, w / 2.05, h / 2.05, d / 2.05)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = R() * 3;
  for (let i = 0; i < p.count; i++) { const X = abs(n.getX(i)), Y = abs(n.getY(i)), Z = abs(n.getZ(i)), [a, A, c, B] = X > Y && X > Z ? [p.getZ(i), d, p.getY(i), h] : Y > Z ? [p.getX(i), w, p.getZ(i), d] : [p.getX(i), w, p.getY(i), h]; A >= B ? uv.setXY(i, a * 0.35 + o, c * 0.35 + o) : uv.setXY(i, c * 0.35 + o, a * 0.35 + o); }
  return g;
}
const cut = (s, d = 0.05, k = 6, e = 0.35) => { const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: d * e, bevelThickness: d * e, bevelSegments: 2, curveSegments: k }); g.translate(0, 0, -d / 2); return g; };
const heart = () => { const s = new Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-0.5, -0.5, -1.05, 0, -0.95, 0.45); s.bezierCurveTo(-0.85, 0.95, -0.2, 0.95, 0, 0.45); s.bezierCurveTo(0.2, 0.95, 0.85, 0.95, 0.95, 0.45); s.bezierCurveTo(1.05, 0, 0.5, -0.5, 0, -0.9); return s; };
const star = (n = 5, q = 0.56) => { const s = new Shape(), P = Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + (i * PI) / n, r = i % 2 ? q : 1; return [cos(a) * r, sin(a) * r]; }), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], N = P.length; s.moveTo(...mid(P[N - 1], P[0])); for (let i = 0; i < N; i++) s.quadraticCurveTo(...P[i], ...mid(P[i], P[(i + 1) % N])); return s; };
const moon = () => { const s = new Shape(); s.absarc(0, 0, 1, 0.95, TAU - 0.95, false); s.quadraticCurveTo(-0.55, 0, cos(0.95), sin(0.95)); return s; };
const leafS = () => { const s = new Shape(); s.moveTo(0, -1); s.bezierCurveTo(0.62, -0.5, 0.55, 0.45, 0, 1); s.bezierCurveTo(-0.55, 0.45, -0.62, -0.5, 0, -1); return s; };
const drop = () => { const s = new Shape(); s.moveTo(0, -1); s.bezierCurveTo(-0.55, -0.8, -1, -0.1, -0.92, 0.35); s.bezierCurveTo(-0.8, 0.85, 0.8, 0.85, 0.92, 0.35); s.bezierCurveTo(1, -0.1, 0.55, -0.8, 0, -1); return s; };
const leaf = (b, m, col, p, r, s = 0.12) => { const g = new PlaneGeometry(1, 2, 2, 4), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), w = sqrt(max(0, 1 - abs(y) ** 1.7)) * 0.98 + 0.02; q.setX(i, x * w * 0.95); q.setZ(i, abs(x) * 0.45 * w - y * y * 0.22); } g.computeVertexNormals(); return b(m, g, col, p, r, s); };

// 鼓鼓的小图案：朝 +z，半径差不多是 1
const PIX = {
  daisy(b, m, a = C.milk, c = C.sun) { for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; b(m, ball(6, 4), a, [cos(t) * 0.62, sin(t) * 0.62, 0], [0, 0, t], [0.42, 0.27, 0.13]); } b(m, ball(8, 5), c, [0, 0, 0.06], null, [0.33, 0.33, 0.2]); },
  paw(b, m, a = C.coral) { b(m, ball(12, 6), a, [0, -0.25, 0], null, [0.6, 0.48, 0.17]); for (const [x, y, r] of [[-0.68, 0.3, 0.22], [-0.25, 0.68, 0.24], [0.25, 0.68, 0.24], [0.68, 0.3, 0.22]]) b(m, ball(9, 5), a, [x, y, 0], [0, 0, -x * 0.4], [r, r * 1.2, 0.15]); },
  heart(b, m, a = C.coral) { b(m, cut(heart(), 0.22), a); },
  star(b, m, a = C.honey) { b(m, cut(star(), 0.22, 3), a, null, null, 1.12); },
  moon(b, m, a = C.honey) { b(m, cut(moon(), 0.24, 14), a); },
  cloud(b, m, a = C.milk) { for (const [x, y, r] of [[-0.62, -0.12, 0.42], [-0.12, 0.16, 0.55], [0.5, -0.06, 0.45], [0, -0.28, 0.42]]) b(m, ball(12, 7), a, [x, y, 0], null, [r, r, 0.2]); },
  berry(b, m, a = C.berry) { b(m, cut(drop(), 0.28), a, [0, -0.05, 0]); for (const [x, y] of [[-0.42, 0.18], [0, 0.3], [0.42, 0.18], [-0.24, -0.16], [0.24, -0.16], [0, -0.5]]) b(m, ball(6, 4), C.honey, [x, y, 0.24], null, [0.055, 0.1, 0.05]); for (let i = -2; i < 3; i++) leaf(b, m, C.leaf, [i * 0.2, 0.68, 0.2 - abs(i) * 0.03], [0.2, 0, -i * 0.55 + PI], 0.3); },
  carrot(b, m) { b(m, new CylinderGeometry(0.42, 0.06, 1.5, 10), C.orange, [0, -0.2, 0], null, [1, 1, 0.4]); b(m, ball(10, 5), C.orange, [0, 0.55, 0], null, [0.42, 0.18, 0.17]); for (const y of [0.25, -0.1, -0.45]) b(m, bar(0.28, 0.045, 0.03, 0.015), '#c97a3a', [0.05 * (y > 0 ? 1 : -1), y, 0.15 + y * 0.05]); for (const i of [-1, 0, 1]) leaf(b, m, C.leaf, [i * 0.18, 1.0, 0.02], [0, 0, -i * 0.45], [0.22, 0.45, 0.3]); },
  radish(b, m) { b(m, ball(12, 8), [C.milk, C.berry], [0, -0.05, 0], null, [0.58, 0.62, 0.25]); b(m, new CylinderGeometry(0.08, 0.01, 0.5, 6), C.milk, [0, -0.8, 0]); for (const i of [-1, 0, 1]) leaf(b, m, C.leaf, [i * 0.2, 0.85, 0.02], [0, 0, -i * 0.5], [0.24, 0.42, 0.3]); },
  seed(b, m, a = C.ink) { b(m, cut(drop(), 0.26), a, [0, 0.05, 0], [0, 0, PI], [0.6, 0.95, 1]); for (const x of [-0.24, 0, 0.24]) b(m, ball(6, 5), C.cream, [x, 0, 0.2], [0, 0, -x * 0.5], [0.05, 0.55, 0.05]); },
  fish(b, m, a = C.blue) { b(m, ball(12, 7), a, [-0.1, 0, 0], null, [0.72, 0.42, 0.18]); b(m, cut(heart(), 0.2), a, [0.72, 0, 0], [0, 0, PI / 2], 0.36); b(m, ball(6, 5), C.ink, [-0.48, 0.1, 0.13], null, 0.07); },
  mouse(b, m, a = C.oat, e = C.pink) { for (const s of [-1, 1]) { b(m, ball(12, 7), a, [s * 0.62, 0.55, -0.04], null, [0.42, 0.42, 0.14]); b(m, ball(10, 6), e, [s * 0.62, 0.55, 0.04], null, [0.27, 0.27, 0.11]); b(m, ball(8, 6), C.ink, [s * 0.32, -0.06, 0.2], null, 0.085); b(m, ball(8, 5), e, [s * 0.5, -0.28, 0.14], null, [0.15, 0.09, 0.06]); } b(m, ball(14, 8), a, [0, -0.12, 0], null, [0.8, 0.66, 0.24]); b(m, ball(8, 5), C.coral, [0, -0.24, 0.24], null, [0.1, 0.075, 0.06]); },
  leaf(b, m, a = C.leaf) { b(m, cut(leafS(), 0.16), a); },
};
const pix = (b, m, name, p, r, s, ...how) => b.at(p, r, s, () => PIX[name](b, m, ...how));
const LEFT = [0, -PI / 2, 0], RIGHT = [0, PI / 2, 0], BACK = [0, PI, 0], UP = [-PI / 2, 0, 0];

// —— 平着画的图案，给碗边、圆盘、地毯用 ——
const P2 = {
  blob(g, x, y, rx, ry, a = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); },
  daisy(g, x, y, r, a = C.milk, c = C.sun, n = 8) { g.fillStyle = a; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + 0.2; P2.blob(g, x + cos(t) * r * 0.62, y + sin(t) * r * 0.62, r * 0.4, r * 0.23, t); } g.fillStyle = c; P2.blob(g, x, y, r * 0.3, r * 0.3); g.fillStyle = 'rgba(120,70,20,.25)'; for (let i = 0; i < 7; i++) P2.blob(g, x + (R() - 0.5) * r * 0.4, y + (R() - 0.5) * r * 0.4, r * 0.035, r * 0.035); },
  paw(g, x, y, r, a = C.coral) { g.fillStyle = a; P2.blob(g, x, y + r * 0.28, r * 0.56, r * 0.46); for (const [u, v, q] of [[-0.7, -0.2, 0.21], [-0.26, -0.62, 0.23], [0.26, -0.62, 0.23], [0.7, -0.2, 0.21]]) P2.blob(g, x + u * r, y + v * r, q * r, q * r * 1.25, u * 0.5); },
  berry(g, x, y, r, a = C.berry) { g.fillStyle = a; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 0.6, y + r * 0.8, x - r, y + r * 0.1, x - r * 0.9, y - r * 0.35); g.bezierCurveTo(x - r * 0.75, y - r * 0.8, x + r * 0.75, y - r * 0.8, x + r * 0.9, y - r * 0.35); g.bezierCurveTo(x + r, y + r * 0.1, x + r * 0.6, y + r * 0.8, x, y + r); g.fill(); g.fillStyle = '#f6dca0'; for (const [u, v] of [[-0.45, -0.15], [0, -0.28], [0.45, -0.15], [-0.24, 0.2], [0.24, 0.2], [0, 0.55]]) P2.blob(g, x + u * r, y + v * r, r * 0.05, r * 0.1); g.fillStyle = C.leaf; for (let i = -2; i < 3; i++) P2.blob(g, x + i * r * 0.24, y - r * 0.68 + abs(i) * r * 0.05, r * 0.13, r * 0.3, i * 0.6); },
  seed(g, x, y, r, a = 0) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = C.ink; g.beginPath(); g.moveTo(0, -r); g.bezierCurveTo(r * 0.55, -r * 0.4, r * 0.6, r * 0.8, 0, r * 0.85); g.bezierCurveTo(-r * 0.6, r * 0.8, -r * 0.55, -r * 0.4, 0, -r); g.fill(); g.strokeStyle = C.cream; g.lineWidth = r * 0.1; for (const s of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(s * r * 0.4, -r * 0.6); g.quadraticCurveTo(s * r * 1.6, 0, s * r, r * 0.62); g.stroke(); } g.restore(); },
  leaf(g, x, y, r, a = 0, c = C.leaf) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.62, 0, 0, r); g.quadraticCurveTo(-r * 0.62, 0, 0, -r); g.fill(); g.strokeStyle = 'rgba(255,255,240,.4)'; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(0, r * 0.8); g.stroke(); g.restore(); },
  cloud(g, x, y, r, c = C.milk) { g.fillStyle = c; for (const [u, v, q] of [[-0.62, 0.1, 0.38], [-0.1, -0.16, 0.52], [0.52, 0.04, 0.42], [0, 0.2, 0.4]]) P2.blob(g, x + u * r, y + v * r, q * r, q * r * 0.92); },
  star(g, x, y, r, c = C.honey, a = 0) { g.fillStyle = g.strokeStyle = c; g.lineWidth = r * 0.3; g.beginPath(); for (let i = 0; i < 10; i++) { const t = a - PI / 2 + (i * PI) / 5, q = i % 2 ? r * 0.42 : r * 0.82; g.lineTo(x + cos(t) * q, y + sin(t) * q); } g.closePath(); g.fill(); g.stroke(); },
  stitch(g, pts, c = C.milk, w = 5, d = [16, 13]) { g.save(); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(d); g.beginPath(); pts(); g.stroke(); g.restore(); },
  // 手刷的底：深一块浅一块
  wash(g, w, h, c, n = 60, k = 0.09) { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, r = (0.08 + R() * 0.2) * max(w, h) * 0.6, q = g.createRadialGradient(x, y, 0, x, y, r), t = i % 2 ? '255,250,235' : '120,80,50'; q.addColorStop(0, `rgba(${t},${k})`); q.addColorStop(1, `rgba(${t},0)`); g.fillStyle = q; for (const o of [-w, 0, w]) { g.save(); g.translate(o, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } } },
};
// 绕一圈的花边：n 个图案，画在长条上
const band = (name, back, n, each, o) => art(name, 1536, 192, (g, w, h) => { P2.wash(g, w, h, back, 40); for (let i = 0; i < n; i++) each(g, ((i + 0.5) / n) * w, h / 2, i, w / n, w, h); }, { roughness: 0.38, side: DoubleSide, ...o });
const disc = (name, draw, o) => art(name, 1024, 1024, (g, w) => { g.translate(w / 2, w / 2); draw(g, w / 2); }, o);
// 桶形的面上，画布的上边对着口沿
const wall = (b, m, pts, n = 48) => b(m, lat(pts, n), '#fff');

// —— 一件一件 ——
const gem = {}; // 只用一回的小形状
const looks = {};

// 跑轮：圈和踏条还是木头的，背板像一块画了画的圆木板
const plate = (name, draw) => disc('wheel-' + name, (g, r) => { g.save(); g.translate(-r, -r); P2.wash(g, r * 2, r * 2, draw.base, 50, 0.07); g.restore(); draw(g, r); });
const plates = {
  ears: Object.assign((g, r) => {
    P2.stitch(g, () => g.arc(0, 0, r * 0.9, 0, TAU), C.coral, 7, [26, 20]);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU + 0.2; i % 2 ? P2.paw(g, cos(t) * r * 0.66, sin(t) * r * 0.66, r * 0.1, C.blush) : P2.daisy(g, cos(t) * r * 0.66, sin(t) * r * 0.66, r * 0.135, '#fffdf4', C.sun); }
    for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * TAU + 0.2; P2.leaf(g, cos(t) * r * 0.7, sin(t) * r * 0.7, r * 0.06, t + 1, C.sage); P2.leaf(g, cos(t) * r * 0.61, sin(t) * r * 0.61, r * 0.05, t - 0.6, C.sage); }
  }, { base: C.cream }),
  sunflower: Object.assign((g, r) => {
    for (const [n, a, b, c, o] of [[18, 0.72, 0.13, '#dc9f3c', 0.17], [18, 0.68, 0.13, '#efc25e', 0]]) for (let i = 0; i < n; i++) { const t = (i / n) * TAU + o; g.save(); g.rotate(t); const q = g.createLinearGradient(r * 0.4, 0, r * 0.95, 0); q.addColorStop(0, '#d98f34'); q.addColorStop(0.4, c); q.addColorStop(1, '#f7da8c'); g.fillStyle = q; g.beginPath(); g.moveTo(r * 0.36, 0); g.quadraticCurveTo(r * a, -r * b * 1.35, r * 0.95, 0); g.quadraticCurveTo(r * a, r * b * 1.35, r * 0.36, 0); g.fill(); g.strokeStyle = 'rgba(160,95,25,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(r * 0.45, 0); g.lineTo(r * 0.85, 0); g.stroke(); g.restore(); }
    g.fillStyle = '#6d4a31'; P2.blob(g, 0, 0, r * 0.45, r * 0.45); for (let i = 0; i < 260; i++) { const q = r * 0.43 * sqrt(i / 260), t = i * 2.39996; g.fillStyle = i % 3 ? '#8d6442' : '#4e3322'; P2.blob(g, cos(t) * q, sin(t) * q, r * 0.017, r * 0.01, t); }
  }, { base: '#b9c99f' }),
  orange: Object.assign((g, r) => {
    g.fillStyle = '#e79a4c'; P2.blob(g, 0, 0, r, r); g.fillStyle = '#fff3d9'; P2.blob(g, 0, 0, r * 0.93, r * 0.93); const n = 10;
    for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); const q = g.createLinearGradient(r * 0.1, 0, r * 0.88, 0); q.addColorStop(0, '#f6c777'); q.addColorStop(1, '#ee9f4d'); g.fillStyle = g.strokeStyle = q; g.lineWidth = r * 0.05; const a = PI / n - 0.075; g.beginPath(); g.moveTo(r * 0.16, 0); g.lineTo(cos(a) * r * 0.82, -sin(a) * r * 0.82); g.arc(0, 0, r * 0.82, -a, a); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,240,200,.4)'; for (let k = 0; k < 16; k++) { const l = r * (0.3 + R() * 0.5), t = (R() - 0.5) * 1.5 * a * (l / r); P2.blob(g, l * cos(t), l * sin(t), r * 0.035, r * 0.01, t); } g.restore(); }
  }, { base: '#fff3d9' }),
  moon: Object.assign((g, r) => {
    for (let i = 0; i < 26; i++) { const t = i * 2.4, q = r * (0.28 + 0.6 * ((i * 0.37) % 1)); i % 3 ? (g.fillStyle = '#f4e3ba', P2.blob(g, cos(t) * q, sin(t) * q, r * 0.012, r * 0.012)) : P2.star(g, cos(t) * q, sin(t) * q, r * 0.05, '#f3d48d', t); }
    g.fillStyle = '#f3d795'; g.beginPath(); g.arc(-r * 0.3, -r * 0.42, r * 0.27, 0.6, TAU - 0.9); g.quadraticCurveTo(-r * 0.36, -r * 0.4, -r * 0.3 + cos(0.6) * r * 0.27, -r * 0.42 + sin(0.6) * r * 0.27); g.fill();
    P2.cloud(g, r * 0.42, -r * 0.2, r * 0.27, '#dfe6e8'); P2.cloud(g, -r * 0.48, r * 0.24, r * 0.25, '#cfdbe0'); P2.cloud(g, r * 0.25, r * 0.62, r * 0.23, '#dfe6e8');
  }, { base: '#7088a0' }),
  berry: Object.assign((g, r) => {
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = 'rgba(221,140,120,.4)'; const s = r / 4; for (let i = -5; i < 5; i += 2) { g.fillRect(i * s + s * 0.5, -r, s, r * 2); g.fillRect(-r, i * s + s * 0.5, r * 2, s); } g.restore();
    P2.stitch(g, () => g.arc(0, 0, r * 0.93, 0, TAU), C.berry, 7, [22, 18]);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.3; P2.berry(g, cos(t) * r * 0.62, sin(t) * r * 0.62, r * 0.14); P2.daisy(g, cos(t + 0.52) * r * 0.72, sin(t + 0.52) * r * 0.72, r * 0.075); }
  }, { base: '#fdeedd' }),
};
export const WHEEL_R = 1.7, WHEEL_W = 1.15;
looks.wheel = (root, s, X) => {
  const m = mats(), { M, tilt } = X, g = new Group(), spin = new Group(), r = WHEEL_R, W = WHEEL_W, y = r + 0.2; g.rotation.y = tilt; root.add(g); spin.position.set(0, y, 0); g.add(spin); root.userData.spin = spin;
  const T = { ears: [C.sage, C.coral, C.pine], sunflower: [C.leaf, C.sun, C.pine], orange: [C.orange, C.leaf, C.oat], moon: [C.navy, C.honey, C.oat], berry: [C.berry, C.leaf, C.cream] }[s];
  const track = new CylinderGeometry(r, r, W, 64, 1, true), uv = track.attributes.uv; track.rotateZ(PI / 2); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 8);
  const t = new Mesh(track, (gem.track ||= Object.assign(m.wood.clone(), { side: DoubleSide, vertexColors: false, color: new Color(C.pine) }))); t.castShadow = t.receiveShadow = true; spin.add(t);
  const b = brush(spin), back = brush(spin, false), pl = plate(s, plates[s]); pl.side = DoubleSide; back(pl, new CircleGeometry(r, 56), '#fff', [-W / 2, 0, 0], RIGHT).end();
  for (const q of [-1, 1]) b(m.wood, ring(r, 0.062, 64, 10), T[0], [(q * W) / 2, 0, 0], RIGHT);
  // 圈上一圈小钉子，转起来看得出在转
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b(m.wood, ball(8, 5), i % 2 ? T[1] : C.milk, [W / 2 + 0.05, cos(a) * r, sin(a) * r], null, [0.025, 0.045, 0.045]); }
  b.end();
  for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU, k = X.box(spin, W - 0.08, 0.025, 0.05, M.oak, 0, cos(a) * (r - 0.02), sin(a) * (r - 0.02), [a, 0, 0]); k.castShadow = false; }
  // 架子
  const f = brush(g), x = -W / 2 - 0.2; f(m.wood, rod(0.1, 0.1, 0.34), C.oak, [x + 0.06, y, 0], [0, 0, PI / 2]); f(m.wood, ball(14, 8), T[1], [x - 0.12, y, 0], null, [0.07, 0.17, 0.17]);
  for (const q of [-1, 1]) { f(m.wood, bar(0.15, r + 0.42, 0.2, 0.06), C.oak, [x, (r + 0.24) / 2, q * 0.55], [-q * 0.3, 0, 0]); f(m.wood, ball(12, 8), T[0], [x, 0.09, q * 1.18], null, [0.2, 0.1, 0.16]); }
  // 正中的轴帽装在轴上，轮子转它不转，脸一直是正的
  const hub = [-W / 2 + 0.03, y, 0];
  if (s === 'ears') pix(f, m.wood, 'mouse', hub, RIGHT, 0.5, C.oat, C.pink); else if (s === 'sunflower') f(m.wood, ball(16, 8), C.cocoa, hub, null, [0.07, 0.3, 0.3]); else if (s === 'moon') pix(f, m.wood, 'star', hub, RIGHT, 0.26, C.honey); else if (s === 'berry') pix(f, m.wood, 'berry', hub, RIGHT, 0.38); else { f(m.wood, ball(14, 7), '#fff0cf', hub, null, [0.06, 0.17, 0.17]); for (const q of [-1, 1]) leaf(f, m.felt, C.leaf, [hub[0] + 0.09, y + 0.14, q * 0.12], [0, PI / 2, q * -0.9], 0.13); }
  f(m.wood, bar(0.38, 0.12, 2.4, 0.05), C.oak, [x, 0.06, 0]);
  if (s === 'ears') for (const q of [-1, 1]) f.at([-W / 2 - 0.1, y + 1.27, q * 1.27], [q * 0.35, 0, 0], 1, () => { f(m.wood, ball(20, 10), C.oat, null, null, [0.07, 0.42, 0.42]); f(m.felt, ball(16, 8), C.pink, [0.045, 0, 0], null, [0.045, 0.29, 0.29]); });
  f.end();
};

// 两根柱子中间挂一串小旗
function bunting(b, m, p, q, dip, n, cols, k = 0.2) {
  const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - dip * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
  b(m.felt, pipe([0, 0.25, 0.5, 0.75, 1].map(at), 0.014, 16, 5), C.oat); const a = atan2(q[0] - p[0], q[2] - p[2]) - PI / 2;
  for (let i = 0; i < n; i++) { const s = new Shape(); s.moveTo(-0.45, 0); s.lineTo(0.45, 0); s.quadraticCurveTo(0.3, -0.8, 0, -1); s.quadraticCurveTo(-0.3, -0.8, -0.45, 0); b(m.felt, cut(s, 0.05, 4), cols[i % cols.length], at((i + 0.5) / n), [0.06 * (i % 2 ? 1 : -1), a, 0], k); }
}
const SHELF = 1.24;
looks.shelf = (g, s) => {
  const m = mats(), b = brush(g), T = { flags: [C.pine, C.oak, C.sage], boat: ['#dfe7e6', C.blue, C.berry], mushroom: [C.oat, C.oak, C.berry], tree: [C.pine, C.bark, C.leaf] }[s];
  // 台面一条一条木板
  for (let i = 0; i < 5; i++) b(m.wood, bar(2.3, 0.1, 0.4, 0.035), s === 'boat' ? (i % 2 ? C.milk : T[0]) : i % 2 ? T[0] : '#dfb47c', [-0.95, SHELF - 0.05, -0.82 + i * 0.41]);
  for (const x of [-1.98, 0.08]) for (const z of [-0.9, 0.9]) {
    if (s === 'mushroom') { b(m.matte, lat([[0, 0], [0.16, 0], [0.13, 0.35], [0.1, 0.9], [0.12, 1.14]], 14), [C.oat, C.milk], [x, 0, z]); } else b(m.wood, rod(0.085, 0.095, 1.14), s === 'boat' ? T[1] : T[1], [x, 0.57, z]), b(m.wood, ball(10, 6), T[2], [x, 0.05, z], null, [0.13, 0.07, 0.13]);
    if (s === 'boat') for (const y of [0.35, 0.8]) b(m.felt, ring(0.1, 0.03, 16, 6), C.oat, [x, y, z], [PI / 2, 0, 0]);
  }
  // 坡道和防滑条
  const len = hypot(2.0, 1.16), a = atan2(1.16, 2.0); b(m.wood, bar(len, 0.07, 0.95, 0.03), T[0], [1.17, 0.61, 0.45], [0, 0, -a]);
  for (const z of [-0.035, 0.935]) b(m.wood, bar(len, 0.1, 0.05, 0.022), T[1], [1.17, 0.62, z], [0, 0, -a]);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8; b(m.wood, bar(0.07, 0.05, 0.85, 0.02), T[1], [0.17 + 2.0 * t, 1.24 - 1.16 * t, 0.45], [0, 0, -a]); }
  if (s === 'flags') {
    // 后面一排圆头小栅栏，隔一片挖个心
    for (let i = 0; i < 7; i++) { const x = -2.0 + i * 0.35, c = [C.cream, C.sage, C.cream, C.coral, C.cream, C.sage, C.cream][i]; b(m.wood, bar(0.27, 0.5, 0.06, 0.028), c, [x, 1.45, -0.98]); b(m.wood, ball(14, 8), c, [x, 1.69, -0.98], null, [0.135, 0.135, 0.032]); if (i % 2 === 0) pix(b, m.felt, i % 4 ? 'paw' : 'heart', [x, 1.58, -0.94], null, 0.075, C.coral); }
    b(m.wood, bar(2.4, 0.07, 0.06, 0.028), C.oak, [-0.95, 1.36, -0.93]);
    for (const x of [-2.02, 0.12]) { b(m.wood, rod(0.045, 0.05, 1.5, 10), C.oak, [x, 1.98, -1.02]); b(m.wood, ball(10, 8), C.honey, [x, 2.76, -1.02], null, 0.08); }
    bunting(b, m, [-2.02, 2.68, -1.02], [0.12, 2.68, -1.02], 0.28, 8, [C.coral, C.honey, C.sage, C.cream, C.sky], 0.24);
    bunting(b, m, [-1.95, 1.12, 1.0], [0.05, 1.12, 1.0], 0.1, 7, [C.sage, C.cream, C.coral, C.honey], 0.2);
  } else if (s === 'boat') {
    b(m.wood, rod(0.04, 0.055, 1.75, 12), C.oak, [-1.35, 2.1, -1.0]); b(m.wood, ball(10, 8), C.honey, [-1.35, 3.0, -1.0], null, 0.07);
    const sail = (pts, c) => { const q = new Shape(pts.map((v) => new Vector2(...v))); b(m.matte, cut(q, 0.03, 4), c, [0, 0, -0.98]); };
    sail([[-1.28, 1.75], [-0.35, 1.75], [-1.28, 2.9]], C.milk); sail([[-1.42, 1.85], [-2.02, 1.85], [-1.42, 2.7]], '#f3d9cb'); pix(b, m.felt, 'fish', [-0.98, 2.03, -0.95], null, 0.2, C.blue);
    for (const y of [1.98, 2.24]) b(m.felt, bar(y < 2 ? 0.7 : 0.48, 0.05, 0.02, 0.008), y < 2 ? '#e6b9a8' : '#e6b9a8', [y < 2 ? -0.96 + 0.02 : -1.06, y + 0.2, -0.955]);
    for (const x of [-2.02, -1.35, -0.6, 0.12]) b(m.wood, rod(0.045, 0.045, 0.46, 10), T[1], [x, 1.45, -0.98]), b(m.wood, ball(8, 6), C.milk, [x, 1.7, -0.98], null, 0.065); b(m.felt, pipe([[-2.02, 1.62, -0.98], [-1.68, 1.55, -0.98], [-1.35, 1.62, -0.98], [-0.97, 1.55, -0.98], [-0.6, 1.62, -0.98], [-0.24, 1.55, -0.98], [0.12, 1.62, -0.98]], 0.028, 40, 6), C.oat);
    // 船帮和救生圈
    b(m.wood, bar(2.25, 0.34, 0.07, 0.032), T[1], [-0.95, 0.98, 1.0]); b(m.wood, bar(2.25, 0.06, 0.085, 0.028), C.milk, [-0.95, 1.05, 1.0]);
    for (let i = 0; i < 8; i++) b(m.felt, ring(0.2, 0.062, 8, 8, TAU / 8 + 0.02), i % 2 ? C.milk : C.berry, [-0.95, 0.78, 1.06], [0, 0, (i / 8) * TAU]);
  } else if (s === 'mushroom') {
    const cap = (x, y, z, r, c) => { b(m.matte, lat([[0, 0], [r * 0.32, 0], [r * 0.26, y * 0.6], [r * 0.3, y]], 12), [C.oat, C.milk], [x, SHELF, z]); b(m.matte, lat([[0, r * 0.75], [r * 0.45, r * 0.68], [r * 0.85, r * 0.4], [r, r * 0.05], [r * 0.9, -r * 0.03], [0, r * 0.04]], 20), c, [x, SHELF + y, z]); for (let i = 0; i < 7; i++) { const t = i * 2.4, e = 0.3 + 0.5 * ((i * 0.37) % 1), q = sin(e * 1.5) * r; b(m.matte, ball(7, 5), C.milk, [x + cos(t) * q * 0.96, SHELF + y + r * 0.75 * cos(e * 1.45) + 0.005, z + sin(t) * q * 0.96], null, [r * 0.13, r * 0.07, r * 0.13]); } };
    cap(-1.92, 0.85, -0.92, 0.32, C.berry); cap(-1.4, 0.4, -1.0, 0.2, C.coral); cap(-0.88, 0.36, -1.02, 0.19, C.berry); cap(-0.4, 0.34, -1.0, 0.18, C.honey); cap(0.05, 0.62, -0.93, 0.27, C.coral);
    for (let i = 0; i < 17; i++) leaf(b, m.felt, i % 3 ? C.sage : C.leaf, [-2.02 + i * 0.133, 1.06, 1.03], [0.15, 0, PI + (i % 2 ? 0.25 : -0.25)], [0.09, 0.17, 0.1]);
    pix(b, m.felt, 'daisy', [-1.7, 1.12, 1.08], null, 0.13); pix(b, m.felt, 'daisy', [-0.55, 1.1, 1.08], null, 0.11, C.pink);
  } else {
    // 靠后墙一溜矮树篱，结着小苹果
    for (const x of [-1.98, -0.95, 0.08]) b(m.wood, rod(0.07, 0.085, 0.75, 10), C.bark, [x, 1.55, -0.98]);
    seed = 9; for (let i = 0; i < 26; i++) { const x = -2.0 + (i / 25) * 2.1, y = 1.72 + 0.24 * sin((i / 25) * PI * 3) ** 2 + (i % 2) * 0.16, q = 0.17 + R() * 0.07; b(m.matte, new IcosahedronGeometry(1, 1), [C.moss, i % 3 ? C.sage : C.leaf], [x, y, -1.02 + R() * 0.08], [R() * 3, 0, R()], [q, q, 0.15]); }
    for (const [x, y] of [[-1.75, 1.86], [-1.2, 1.72], [-0.72, 1.95], [-0.25, 1.75], [0.0, 1.98]]) { b(m.glaze, ball(12, 8), [C.berry, '#e2857a'], [x, y, -0.84], null, 0.085); b(m.matte, rod(0.01, 0.01, 0.08, 5), C.bark, [x, y + 0.11, -0.84]); }
    for (let i = 0; i < 17; i++) leaf(b, m.felt, i % 3 ? C.leaf : C.sage, [-2.0 + i * 0.13, 1.06 - 0.04 * (i % 2), 1.03], [0.15, 0, PI + (i % 2 ? 0.4 : -0.4)], [0.085, 0.14, 0.1]); for (const x of [-1.62, -0.95, -0.28]) b(m.glaze, ball(10, 8), C.berry, [x, 0.95, 1.05], null, 0.07);
  }
  b.end();
};

// 方盆：四块圆角板，四角一根小柱
function tray(b, m, w, d, h, col, post, mt = m.wood) {
  for (const s of [-1, 1]) { b(mt, bar(w - 0.06, h, 0.09, 0.035), col, [0, h / 2, s * (d / 2 - 0.045)]); b(mt, bar(0.09, h, d - 0.06, 0.035), col, [s * (w / 2 - 0.045), h / 2, 0]); }
  b(mt, bar(w - 0.1, 0.05, d - 0.1, 0.02), col, [0, 0.025, 0]);
  if (post) for (const x of [-1, 1]) for (const z of [-1, 1]) { b(mt, rod(0.075, 0.08, h + 0.05), post, [x * (w / 2 - 0.05), h / 2 + 0.025, z * (d / 2 - 0.05)]); b(mt, ball(10, 6), post, [x * (w / 2 - 0.05), h + 0.05, z * (d / 2 - 0.05)], null, [0.095, 0.06, 0.095]); }
}
// 盆里铺的一层。中间高低起伏，靠边堆高一点；rake 是耙出来的纹
function fill(g, w, d, level, mat, rake = 0, tint) {
  const q = new PlaneGeometry(w - 0.14, d - 0.14, 44, 36); q.rotateX(-PI / 2); const p = q.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = max(0, abs(x) / (w / 2) - 0.75) * 0.3 + max(0, -z / (d / 2) - 0.55) * 0.14; p.setY(i, level + 0.03 * sin(x * 4 + 1) * cos(z * 5) + e + (rake ? rake * sin(hypot(x * 0.9 + 0.1, z) * 21) : 0)); }
  q.computeVertexNormals(); const o = new Mesh(q, tint ? (gem['fill' + tint] ||= Object.assign(mat.clone(), { color: new Color(tint) })) : mat); o.receiveShadow = o.castShadow = true; g.add(o); g.userData.bed = o; // 刨出来的坑画在它上面，见 traces.js
}
looks.dig = (g, s, { M }) => {
  const m = mats(), b = brush(g), w = 2.7, d = 2.2, h = 0.46; fill(g, w, d, 0.2, M.soil, 0, { leaves: '#f0d8b8', bones: '#ffe3bf' }[s]);
  const lump = (n) => { for (let i = 0; i < n; i++) { const q = 0.06 + R() * 0.07; b(m.matte, new IcosahedronGeometry(1, 1), '#7d573a', [(R() - 0.5) * 2.2, 0.24, -0.72 - R() * 0.2], [R() * 3, R() * 3, 0], [q, q * 0.7, q]); } }; seed = 31;
  if (s === 'garden') {
    tray(b, m, w, d, h, C.pine, C.sage);
    // 外面贴一圈小栅栏
    for (let i = 0; i < 9; i++) { const x = -1.16 + i * 0.29; b(m.wood, bar(0.2, 0.36, 0.035, 0.016), i % 2 ? C.cream : C.mint, [x, 0.18, 1.11]); b(m.wood, ball(10, 6), i % 2 ? C.cream : C.mint, [x, 0.355, 1.11], null, [0.1, 0.08, 0.018]); }
    pix(b, m.felt, 'carrot', [-0.58, 0.2, 1.15], [0, 0, 0.12], 0.14); pix(b, m.felt, 'radish', [0, 0.21, 1.15], [0, 0, -0.1], 0.15); pix(b, m.felt, 'carrot', [0.58, 0.2, 1.15], [0, 0, -0.12], 0.14);
    // 后排一行菜，露个头
    for (const [x, k] of [[-1.05, 0], [-0.68, 1], [-0.3, 0], [0.1, 1], [0.48, 0]]) { b(m.matte, ball(12, 7), k ? C.berry : C.orange, [x, 0.27, -0.84], null, [0.1, 0.07, 0.1]); for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + x; leaf(b, m.felt, i % 2 ? C.leaf : C.sage, [x + cos(t) * 0.055, 0.46, -0.84 + sin(t) * 0.055], [sin(t) * 0.35, -t, -cos(t) * 0.35], k ? [0.085, 0.16, 0.1] : [0.04, 0.2, 0.08]); } }
    b(m.wood, bar(0.05, 0.55, 0.05, 0.02), C.oak, [1.0, 0.45, -0.88]); b(m.wood, bar(0.42, 0.28, 0.05, 0.024), C.cream, [1.0, 0.72, -0.86], [0, 0, 0.06]); pix(b, m.felt, 'paw', [1.0, 0.72, -0.82], [0, 0, 0.06], 0.095, C.coral); lump(5);
  } else if (s === 'bones') {
    tray(b, m, w, d, h, '#dcb98a', C.bark); b(m.felt, pipe([[-1.25, 0.34, 1.12], [-0.6, 0.26, 1.13], [0, 0.34, 1.12], [0.6, 0.26, 1.13], [1.25, 0.34, 1.12]], 0.03, 30, 6), C.oat);
    const bone = (p, r, k) => b.at(p, r, k, () => { b(m.matte, rod(0.13, 0.13, 1.2, 10), C.milk, null, [0, 0, PI / 2]); for (const x of [-1, 1]) for (const y of [-1, 1]) b(m.matte, ball(10, 7), C.milk, [x * 0.65, y * 0.15, 0], null, 0.21); });
    bone([-0.55, 0.14, 1.13], [0, 0, 0.1], [0.2, 0.2, 0.1]); bone([0.55, 0.14, 1.13], [0, 0, -0.1], [0.2, 0.2, 0.1]);
    // 露出来的小龙骨架：一根脊梁，几条肋，一个圆脑袋
    b(m.matte, pipe([[-0.75, 0.27, -0.8], [-0.35, 0.4, -0.84], [0.1, 0.42, -0.85], [0.55, 0.3, -0.82], [0.85, 0.25, -0.76]], 0.042, 24, 7), C.milk); for (let i = 0; i < 6; i++) { const x = -0.42 + i * 0.16, k = 0.17 - abs(i - 2) * 0.018; b(m.matte, ring(k, 0.024, 12, 6, PI), C.milk, [x, 0.25, -0.82], [0, PI / 2, 0]); }
    b(m.matte, ball(14, 9), C.milk, [-0.95, 0.34, -0.76], [0, 0.3, 0.1], [0.2, 0.15, 0.14]); b(m.matte, ball(8, 6), C.cocoa, [-0.98, 0.39, -0.625], null, 0.035); b(m.matte, ball(8, 6), C.cocoa, [-1.1, 0.33, -0.66], null, 0.018);
    // 螺
    for (let i = 0; i < 26; i++) { const t = i * 0.42, k = 0.02 + i * 0.0075; b(m.matte, ball(7, 5), i % 2 ? '#e7c9a2' : '#d8b186', [1.0 + cos(t) * k, 0.3 + sin(t) * k * 0.9, -0.83 + 0.01], null, 0.02 + i * 0.0021); } lump(6);
  } else if (s === 'leaves') {
    tray(b, m, w, d, h, '#cf9f68', C.cocoa); const F = [C.orange, C.berry, C.honey, '#c98a4c', C.sage];
    for (let i = 0; i < 46; i++) { const x = (R() - 0.5) * 2.35, z = i < 26 ? -0.95 + R() * 0.35 : (R() - 0.5) * 1.8; leaf(b, m.felt, F[i % 5], [x, 0.235 + (z < -0.6 ? 0.03 + R() * 0.16 : 0.015 * (i % 3)), z], [-PI / 2 + (R() - 0.5) * 0.5, 0, R() * TAU], 0.085 + R() * 0.045); }
    for (const [x, z] of [[-0.85, -0.78], [0.15, -0.86], [0.75, -0.75]]) { b(m.matte, ball(10, 8), [C.oak, '#d6a468'], [x, 0.38, z], [0.5, 0, 0.5], [0.075, 0.1, 0.075]); b(m.matte, ball(10, 6), C.cocoa, [x - 0.035, 0.45, z - 0.03], [0.5, 0, 0.5], [0.09, 0.05, 0.09]); }
    for (const x of [-0.86, -0.3, 0.3, 0.86]) pix(b, m.felt, 'leaf', [x, 0.24, 1.12], [0, 0, x], 0.13, F[abs(Math.round(x * 3)) % 4]);
  } else {
    tray(b, m, w, d, h, C.cream, C.blush); for (let i = 0; i < 7; i++) pix(b, m.felt, 'daisy', [-1.05 + i * 0.35, 0.235 + 0.05 * (i % 2 ? 1 : -1), 1.115], [0, 0, i], 0.12, [C.blush, C.sky, C.honey][i % 3], i % 3 === 2 ? C.coral : C.sun);
    for (let i = 0; i < 15; i++) { const x = -1.12 + i * 0.16, z = -0.88 + 0.1 * (i % 3), y = 0.42 + 0.1 * ((i * 0.37) % 1), c = [C.milk, C.blush, C.sky, C.honey, C.plum][i % 5]; b(m.matte, pipe([[x, 0.2, z], [x + 0.02, (y + 0.2) / 2, z], [x, y, z + 0.02]], 0.012, 5, 4), C.leaf); pix(b, m.felt, 'daisy', [x, y, z + 0.03], [-0.75, 0, i], 0.085, c, C.sun); if (i % 2) leaf(b, m.felt, C.leaf, [x + 0.06, 0.3, z], [0, 0, -0.7], [0.05, 0.1, 0.06]); }
  }
  b.end();
};
// 圆角长方形走一圈：第 k 成处的位置和朝外的方向
function lap(a, c, r, k) {
  const e = [2 * (a - r), 2 * (c - r)], q = (PI / 2) * r, L = 2 * (e[0] + e[1]) + 4 * q; let d = (((k % 1) + 1) % 1) * L;
  for (let i = 0; i < 4; i++) { const side = e[i % 2], t = (i * PI) / 2, dx = cos(t), dz = -sin(t), nx = sin(t), nz = cos(t), hx = i % 2 ? c - r : a - r, hz = i % 2 ? a : c; if (d < side) return [dx * (d - hx) + nx * hz, dz * (d - hx) + nz * hz, nx, nz]; d -= side; if (d < q) { const u = t + d / r, cx = dx * hx + nx * (hz - r), cz = dz * hx + nz * (hz - r); return [cx + sin(u) * r, cz + cos(u) * r, sin(u), cos(u)]; } d -= q; }
  return [0, 0, 0, 1];
}
const round4 = (a, c, r) => { const s = new Shape(); s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, -c + r); s.lineTo(a, c - r); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c); return s; };
// 一整圈的面：rows 是 [往外多少, 高]，可以随位置变
function skirt(b, mt, col, a, c, r, rows, n = 200) {
  const R0 = rows(0).length, pos = [], idx = []; for (let i = 0; i <= n; i++) { const [x, z, nx, nz] = lap(a, c, r, 0.5 + i / n); for (const [o, y] of rows(i / n)) pos.push(x + nx * o, y, z + nz * o); if (i < n) for (let j = 0; j < R0 - 1; j++) { const k = i * R0 + j; idx.push(k, k + R0, k + 1, k + 1, k + R0, k + R0 + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); b(mt, g, col);
}
looks.sand = (g, s, { M }) => {
  const m = mats(), b = brush(g), w = 2.7, d = 2.2, h = 0.42, T = { face: C.oat, shell: C.pink, cloud: C.sky, honey: C.honey }[s];
  fill(g, w, d, 0.16, M.sand, s === 'shell' || s === 'cloud' ? 0.011 : 0.006); 
  // 陶的：圆角，外面鼓一点，口沿厚厚的
  const a = 1.37, c = 1.12, r = 0.24; skirt(b, m.glaze, T, a, c, r, () => [[-0.05, 0], [0, 0.05], [0.012, 0.2], [0, 0.35], [-0.012, h - 0.02], [-0.045, h + 0.008], [-0.085, h - 0.02], [-0.095, 0.3], [-0.095, 0.1]]);
  // 釉从口沿淌下来
  const glaze = (k, seedling) => { const n = 26, drip = (t) => { const x = t * n + seedling, i = Math.floor(x), f = x - i, l = (q) => 0.05 + 0.13 * (((q % n) * 0.618) % 1); return l(i) * (0.5 + 0.5 * cos(f * TAU)) ** 0.6 * (f < 0.5 ? 1 : 0) + (f < 0.5 ? 0 : l(i + 1) * (0.5 + 0.5 * cos(f * TAU)) ** 0.6) + 0.035; }; skirt(b, m.glaze, k, a, c, r, (t) => { const y = h - 0.02 - drip(t); return [[0.004, y - 0.012], [0.022, y + 0.004], [0.02, y + 0.03], [0.008, h - 0.02], [-0.045, h + 0.02], [-0.09, h - 0.02]]; }, 420); };
  if (s === 'face') {
    // 正面一张脸，后面两个角支着耳朵
    for (const x of [-1, 1]) { b(m.glaze, ball(16, 10), T, [x * 1.08, h + 0.1, -1.05], null, [0.23, 0.23, 0.06]); b(m.matte, ball(14, 8), C.pink, [x * 1.08, h + 0.1, -1.01], null, [0.145, 0.145, 0.045]); b(m.glaze, ball(10, 8), C.ink, [x * 0.3, 0.25, 1.125], null, [0.055, 0.065, 0.03]); b(m.glaze, ball(6, 5), C.milk, [x * 0.3 + 0.018, 0.275, 1.15], null, 0.014); b(m.matte, ball(12, 7), C.blush, [x * 0.52, 0.17, 1.125], null, [0.1, 0.06, 0.02]); for (const k of [-1, 1]) b(m.matte, pipe([[x * 0.68, 0.18 + k * 0.025, 1.135], [x * 0.88, 0.18 + k * 0.06, 1.135]], 0.006, 4, 4), C.cocoa); }
    b(m.glaze, ball(10, 7), C.coral, [0, 0.215, 1.128], null, [0.045, 0.034, 0.03]); b(m.matte, pipe([[-0.075, 0.165, 1.135], [-0.035, 0.145, 1.137], [0, 0.17, 1.137], [0.035, 0.145, 1.137], [0.075, 0.165, 1.135]], 0.008, 14, 5), C.cocoa);
  } else if (s === 'shell') { glaze(C.milk, 0.3); for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; b.at([x, 0.1, 1.13], null, 0.12, () => { for (let k = -2; k < 3; k++) b(m.matte, ball(8, 5), k % 2 ? C.cream : C.blush, [sin(k * 0.42) * 0.55, cos(k * 0.42) * 0.5, 0], [0, 0, -k * 0.42], [0.2, 0.62, 0.17]); b(m.matte, ball(8, 5), C.cream, [0, -0.1, 0.03], null, [0.3, 0.16, 0.15]); }); } }
  else if (s === 'cloud') { glaze('#eef3f1', 0.7); for (const [x, y, k] of [[-0.82, 0.15, 0.17], [0.05, 0.14, 0.2], [0.9, 0.16, 0.16]]) pix(b, m.glaze, 'cloud', [x, y - 0.03, 1.13], null, [k, k, k * 0.5], C.milk); }
  else { glaze('#dc9a45', 1.4); for (const [x, y] of [[-0.75, 0.13], [0.35, 0.11], [0.95, 0.15]]) b.at([x, y, 1.13], [0, 0, 0.2], 0.095, () => { b(m.matte, ball(12, 8), C.honey, null, null, [0.8, 0.55, 0.3]); for (const q of [-0.2, 0.25]) b(m.matte, ball(10, 6), C.cocoa, [q, 0, 0.03], null, [0.11, 0.53, 0.31]); for (const q of [-0.1, 0.3]) b(m.matte, ball(10, 6), C.milk, [q, 0.62, 0], [0, 0, -0.4 * q], [0.24, 0.36, 0.1]); b(m.matte, ball(6, 5), C.ink, [-0.55, 0.1, 0.24], null, 0.07); }); }
  // 后排躺着的贝壳、海星、小石头
  for (const [x, k, c] of [[0.95, 0.1, '#cfc4b4'], [1.1, 0.07, '#e4d9c6']]) b(m.matte, ball(10, 7), c, [x, 0.23, -0.86], null, [k * 1.2, k * 0.7, k]);
  if (s !== 'honey') { b(m.matte, cut(star(5, 0.5), 0.25, 3), C.coral, [-0.95, 0.27, -0.82], [-1.2, 0, 0.4], 0.14); b(m.matte, ball(10, 6), C.pink, [-0.55, 0.24, -0.87], [0.3, 0, 0.2], [0.1, 0.06, 0.08]); } else for (const x of [-0.95, -0.7]) b(m.matte, ball(10, 7), x < -0.8 ? '#cfc4b4' : '#bdb3a4', [x, 0.23, -0.84], null, [0.12, 0.07, 0.09]);
  b.end();
};

looks.peas = (g, s, { M }) => {
  const m = mats(), b = brush(g), T = { pond: [C.sage, '#dfe7cf'], duck: [C.honey, C.milk], fish: [C.milk, C.milk], melon: ['#7fa062', '#eb9a8c'] }[s];
  b(m.glaze, lat([[0, 0.04], [0.82, 0.05], [0.93, 0.28]], 56), T[1]); b(m.glaze, lat([[0.93, 0.28], [0.955, 0.312], [0.98, 0.32], [1.01, 0.31], [1.03, 0.28]], 56), { pond: '#c4d3ab', duck: C.milk, fish: C.blue, melon: '#eef0d8' }[s]);
  const pts = [[0, 0], [0.95, 0], [0.985, 0.06], [1.015, 0.16], [1.03, 0.28]];
  if (s === 'pond') { b(m.glaze, lat(pts, 56), T[0]); for (let i = 0; i < 12; i++) { const t = ((i + 0.5) / 12) * TAU; b(m.glaze, ball(10, 6), i % 2 ? C.mint : '#c4d3ab', [sin(t) * 1.0, 0.13, cos(t) * 1.0], [0, t, 0], [0.13, 0.1, 0.03]); } }
  else if (s === 'melon') wall(b, band('peas-melon', '#8bab6c', 14, (g, x, y, i, k, w, h) => { g.strokeStyle = '#4f7443'; g.lineWidth = k * 0.3; g.beginPath(); for (let j = 0; j <= 8; j++) g.lineTo(x + sin(j * 2.1 + i) * k * 0.12, (j / 8) * h); g.stroke(); }), pts.slice(1), 56);
  else wall(b, s === 'duck' ? band('peas-duck', C.honey, 12, (g, x, y, i) => { y -= 22; if (i % 2) P2.daisy(g, x, y + 8, 40); else { g.fillStyle = C.milk; for (const q of [-26, 0, 26]) P2.blob(g, x + q, y + (q ? 0 : 14), 9, 9); } }) : band('peas-fish', C.milk, 9, (g, x, y, i, k) => { y -= 24; g.fillStyle = C.blue; P2.blob(g, x - 8, y, 44, 25); g.beginPath(); g.moveTo(x + 28, y); g.lineTo(x + 60, y - 24); g.lineTo(x + 60, y + 24); g.fill(); g.fillStyle = C.milk; P2.blob(g, x - 32, y - 5, 5, 5); g.strokeStyle = C.milk; g.lineWidth = 4; for (const q of [-8, 8]) { g.beginPath(); g.arc(x + q - 14, y, 18, -0.8, 0.8); g.stroke(); } g.fillStyle = C.sky; P2.blob(g, x + k * 0.5, y - 12, 7, 7); P2.blob(g, x + k * 0.5 + 6, y + 14, 5, 5); }), pts.slice(1), 56);
  // 盆底画的
  if (s === 'fish') pix(b, m.glaze, 'fish', [0.1, 0.05, 0.05], [-PI / 2, 0, 0.4], [0.3, 0.3, 0.06], C.blue); else if (s === 'melon') for (let i = 0; i < 14; i++) { const t = i * 2.4, q = 0.25 + 0.5 * ((i * 0.37) % 1); b(m.glaze, ball(7, 5), C.ink, [cos(t) * q, 0.055, sin(t) * q], [0, -t, 0], [0.05, 0.015, 0.028]); } else for (let i = 0; i < 9; i++) { const t = i * 2.4, q = 0.3 + 0.42 * ((i * 0.37) % 1); b(m.matte, ball(8, 6), ['#cfc4b4', '#b9b2a4', '#ddd0bc'][i % 3], [cos(t) * q, 0.06, sin(t) * q], null, [0.09, 0.045, 0.07]); }
  b.end();
  const w = new Mesh(new CircleGeometry(0.9, 48), M.water); w.rotation.x = -PI / 2; w.position.y = 0.24; g.add(w);
  const pea = (gem.pea ||= new MeshStandardMaterial({ color: 0x8dbb4c, roughness: 0.45 })), out = [0, 1, 2].map((k) => { const o = new Mesh(mergeGeometries([k, k + 3, k + 6].map((i) => new SphereGeometry(0.065, 14, 10).translate(cos(i * 2.4) * 0.22 * sqrt(i), 0, sin(i * 2.4) * 0.22 * sqrt(i)))), pea); o.position.y = 0.24; o.castShadow = o.receiveShadow = true; g.add(o); return o; });
  // 漂着的：靠后，不挡捞的地方。跟豌豆一起起伏，原点在水面上
  const raft = (x, z, r, fn) => { const o = new Group(), q = brush(o); fn(q); q.end(); o.position.set(x, 0.24, z); o.rotation.y = r; g.add(o); out.push(o); };
  const pad = (q, x, z, r, t, c) => { const k = new CircleGeometry(r, 22, 0.25, TAU - 0.5); q(m.matte, k, c, [x, 0.012, z], [-PI / 2, 0, t]); };
  if (s === 'pond') raft(-0.1, -0.6, 0, (q) => { pad(q, -0.16, 0.02, 0.17, 0.5, C.leaf); pad(q, 0.15, -0.04, 0.13, 2.2, C.sage); pad(q, 0.36, 0.1, 0.09, 4, C.leaf); for (const [n, r, e, c, y] of [[8, 0.085, 1.1, C.blush, 0.04], [6, 0.05, 0.6, C.pink, 0.065]]) for (let i = 0; i < n; i++) { const t = (i / n) * TAU + r * 9; q(m.matte, ball(8, 6), c, [-0.16 + sin(t) * r, y, 0.02 + cos(t) * r], [e, t, 0, 'YXZ'], [0.038, 0.065, 0.016]); } q(m.matte, ball(8, 6), C.sun, [-0.16, 0.065, 0.02], null, 0.035); });
  if (s === 'duck') raft(-0.05, -0.55, 0.7, (q) => { q(m.wood, ball(16, 10), C.honey, [0, 0.07, 0], null, [0.14, 0.1, 0.2]); q(m.wood, ball(10, 7), C.honey, [0, 0.13, -0.17], [0.6, 0, 0], [0.06, 0.05, 0.09]); q(m.wood, ball(14, 10), C.honey, [0, 0.22, 0.1], null, 0.095); q(m.wood, ball(10, 6), C.orange, [0, 0.2, 0.2], null, [0.045, 0.02, 0.05]); for (const k of [-1, 1]) { q(m.wood, ball(7, 5), C.ink, [k * 0.055, 0.245, 0.165], null, 0.015); q(m.wood, ball(10, 6), '#dca94f', [k * 0.125, 0.09, -0.02], [0.2, 0, 0], [0.03, 0.06, 0.12]); } });
  if (s === 'fish') raft(0.1, -0.6, 0.4, (q) => { q(m.wood, bar(0.34, 0.05, 0.2, 0.024), C.oak, [0, 0.02, 0]); q(m.wood, rod(0.01, 0.01, 0.3, 6), C.bark, [0, 0.18, 0]); const t = new Shape([[0.01, 0.08], [0.17, 0.1], [0.01, 0.32]].map((v) => new Vector2(...v))); q(m.felt, cut(t, 0.015, 2), C.milk, [0, 0, 0]); });
  if (s === 'melon') raft(0, -0.6, 0.3, (q) => { pad(q, 0, 0, 0.17, 1.4, C.leaf); pad(q, 0.24, 0.08, 0.1, 3, C.sage); });
  g.userData.peas = out;
};

// 一支谷穗：小米一粒粒挤着，尖上细一点
function ear(b, m, p, r, k = 1) {
  b.at(p, r, k, () => { const n = 96; b(m.matte, ball(7, 7), '#c99b49', null, null, [0.044, 0.23, 0.044]); for (let i = 0; i < n; i++) { const y = -1 + (2 * (i + 0.5)) / n, t = i * 2.4, w = 0.06 * sqrt(max(0.06, 1 - y * y * 0.88)) * (1 - y * 0.16), c = ['#e8c273', '#dcb05a', '#f0d08a'][i % 3]; b(m.matte, new OctahedronGeometry(0.0235, 0), c, [cos(t) * w, y * 0.25, sin(t) * w], [t, i, 0]); } });
}
looks.millet = (g, s) => {
  const m = mats(), b = brush(g), pot = [[0.28, 0], [0.32, 0.2], [0.355, 0.4]];
  if (s === 'sack') { b(m.felt, lat([[0, 0], [0.26, 0], [0.34, 0.1], [0.33, 0.24], [0.26, 0.34], [0.33, 0.46], [0.31, 0.47], [0.24, 0.36]], 26), C.oat); b(m.felt, ring(0.27, 0.022, 28, 6), C.coral, [0, 0.335, 0], [PI / 2, 0, 0]); for (const k of [-1, 1]) b(m.felt, ring(0.05, 0.016, 14, 6), C.coral, [k * 0.055, 0.33, 0.29], [0, 0, 0], [1, 0.7, 1]); pix(b, m.felt, 'seed', [0, 0.17, 0.335], [-0.05, 0, 0.2], 0.085); }
  else {
    const mt = { clay: band('pot-clay', '#d88f74', 7, (g, x, y, i) => (i % 2 ? P2.blob((g.fillStyle = '#f7e6cd', g), x, y + 8, 9, 9) : P2.paw(g, x, y + 6, 52, '#fbeed8')), { roughness: 0.8 }), face: art('pot-face', 1536, 192, (g, w, h) => { P2.wash(g, w, h, '#ecd9ba', 40); const x = w * 0.5; for (const k of [-1, 1]) { g.fillStyle = C.ink; P2.blob(g, x + k * 82, h * 0.42, 17, 19); g.fillStyle = '#fff'; P2.blob(g, x + k * 82 + 5, h * 0.37, 5, 5); g.fillStyle = '#eba898'; P2.blob(g, x + k * 140, h * 0.62, 32, 17); g.strokeStyle = C.cocoa; g.lineWidth = 4; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + k * 178, h * 0.6 + q * 9); g.lineTo(x + k * 236, h * 0.6 + q * 22); g.stroke(); } } g.fillStyle = C.coral; P2.blob(g, x, h * 0.55, 16, 11); g.strokeStyle = C.cocoa; g.lineWidth = 6; g.beginPath(); g.arc(x - 14, h * 0.64, 14, 0.1, PI - 0.1); g.moveTo(x + 28, h * 0.64); g.arc(x + 14, h * 0.64, 14, 0.1, PI - 0.1); g.stroke(); }, { roughness: 0.6, side: DoubleSide }), cup: band('pot-cup', '#eef0e6', 6, (g, x, y, i, k, w, h) => { P2.daisy(g, x, y + 6, 58, '#ffffff', C.sun); P2.leaf(g, x + k * 0.42, y + 20, 30, 0.7); P2.leaf(g, x + k * 0.56, y - 14, 24, -0.6); if (!i) { g.fillStyle = C.blue; g.fillRect(0, h - 170, w, 9); g.fillRect(0, h - 14, w, 9); } }) }[s];
    b.at(null, [0, s === 'face' ? PI : 0, 0], 1, () => wall(b, mt, pot, 40)); const c = { clay: '#d88f74', face: '#ecd9ba', cup: C.milk }[s], k = s === 'cup' ? m.glaze : m.matte;
    b(k, lat([[0, 0.002], [0.28, 0.002]], 30), c); if (s === 'clay') b(k, lat([[0.34, 0.33], [0.385, 0.34], [0.385, 0.43], [0.33, 0.44], [0.3, 0.36]], 36), '#cc7f65'); else b(k, lat([[0.355, 0.4], [0.358, 0.425], [0.33, 0.43], [0.3, 0.36]], 36), s === 'cup' ? C.blue : c);
    if (s === 'face') for (const q of [-1, 1]) { b(k, ball(14, 9), c, [q * 0.27, 0.5, 0.06], [0, 0, 0], [0.13, 0.13, 0.04]); b(k, ball(12, 7), C.pink, [q * 0.27, 0.5, 0.095], null, [0.08, 0.08, 0.02]); }
    if (s === 'cup') b(k, ring(0.11, 0.028, 18, 8), C.milk, [0.4, 0.22, 0]);
  }
  b(m.matte, new CircleGeometry(0.3, 24), '#7a553a', [0, 0.36, 0], UP);
  // 正面垂下来的一穗，站起来正好够着
  b(m.matte, pipe([[0, 0.36, 0.06], [0.02, 0.9, 0.16], [0, 1.33, 0.33], [0, 1.3, 0.45]], 0.014, 14, 5), C.leaf); const e = brush(g); ear(e, m, [0, 1.12, 0.47], [0.12, 0, 0]); seed = 12;
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + 0.5, r = 0.12 + 0.35 * ((i % 4) / 4), h = 1.3 + 0.5 * R(), x = cos(a), z = sin(a); b(m.matte, pipe([[x * 0.1, 0.36, z * 0.1], [x * r * 0.7, h * 0.7, z * r * 0.7], [x * r * 1.5, h - 0.1, z * r * 1.5]], 0.014, 10, 5), C.leaf); ear(e, m, [x * r * 1.55, h, z * r * 1.55], [z * 0.6, 0, -x * 0.6], 0.96); }
  for (let i = 0; i < 9; i++) { const a = i * 2.2 + 1.1, l = 0.45 + 0.25 * R(); if (abs(((a + 6 - PI / 2) % TAU)) < 0.3) continue; leaf(b, m.felt, i % 2 ? C.sage : C.leaf, [cos(a) * 0.24, 0.36 + l * 0.8, sin(a) * 0.24], [0.42, PI / 2 - a, 0, 'YXZ'], [0.045, l, 0.22]); }
  e.end(); g.userData.ears = g.children[0]; // 九穗单独一块，吃秃了好改
  b.end();
};

const slab = (n = 48) => { const g = new SphereGeometry(1, n, 22), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = atan2(z, x), k = 1 + 0.035 * sin(a * 3) + 0.025 * cos(a * 5); p.setXYZ(i, Math.sign(x) * abs(x) ** 0.75 * 1.15 * k, max(-0.5, min(0.32, y)) * 0.32, Math.sign(z) * abs(z) ** 0.75 * 0.88 * k); uv.setXY(i, 0.5 + p.getX(i) / 2.5, 0.5 - p.getZ(i) / 1.95); } g.computeVertexNormals(); return g; };
const speck = (g, w, h, n, cols, k = 3) => { for (let i = 0; i < n; i++) { g.globalAlpha = 0.25 + R() * 0.45; g.fillStyle = cols[i % cols.length]; P2.blob(g, R() * w, R() * h, 1 + R() * k, 1 + R() * k); } g.globalAlpha = 1; };
looks.stone = (g, s) => {
  const m = mats(), b = brush(g), T = {
    moss: () => art('stone-moss', 768, 600, (g, w, h) => { P2.wash(g, w, h, '#b9b9ac', 70, 0.16); speck(g, w, h, 1500, ['#98988b', '#d3d1c4', '#8a8c80']); P2.paw(g, w * 0.5, h * 0.5, 92, 'rgba(118,118,106,.5)'); P2.paw(g, w * 0.5 + 3, h * 0.5 + 4, 88, '#a9a99c'); }, { roughness: 0.8 }),
    cookie: () => art('stone-cookie', 768, 600, (g, w, h) => { P2.wash(g, w, h, '#deb27a', 80, 0.15); speck(g, w, h, 2200, ['#c79559', '#efcb97', '#b98549']); for (let i = 0; i < 17; i++) { const t = i * 2.4, q = 0.42 * sqrt((i + 0.5) / 17), x = w * (0.5 + cos(t) * q), y = h * (0.5 + sin(t) * q); g.fillStyle = 'rgba(120,70,30,.35)'; P2.blob(g, x + 3, y + 5, 31, 25, t); g.fillStyle = '#6b4632'; P2.blob(g, x, y, 28, 22, t); g.fillStyle = 'rgba(255,235,210,.25)'; P2.blob(g, x - 7, y - 7, 9, 5, t); } }, { roughness: 0.88 }),
    tile: () => art('stone-tile', 768, 600, (g, w, h) => { g.fillStyle = '#efe4cf'; g.fillRect(0, 0, w, h); const n = 5, k = w / n; for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * k, y = (j + 0.5) * k, c = (i + j) % 2; g.fillStyle = c ? '#fdf6e6' : '#c3d5da'; g.beginPath(); g.roundRect(x - k * 0.46, y - k * 0.46, k * 0.92, k * 0.92, 16); g.fill(); if (c) { P2.daisy(g, x, y, k * 0.27, '#8facbf', C.sun, 8); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P2.leaf(g, x + u * k * 0.33, y + v * k * 0.33, k * 0.09, atan2(u, -v), C.sage); } else { P2.daisy(g, x, y, k * 0.17, C.milk, C.coral, 6); g.strokeStyle = '#fff8ea'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, k * 0.33, 0, TAU); g.stroke(); } } }, { roughness: 0.3 }),
    melon: () => art('stone-melon', 768, 600, (g, w, h) => { P2.wash(g, w, h, '#6f9256', 40, 0.12); const e = (k, c) => { g.fillStyle = c; P2.blob(g, w / 2, h / 2, w * k, h * k * 1.0); }; e(0.415, '#eef0d2'); e(0.385, '#e78d80'); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,225,205,.16)'; P2.blob(g, w * (0.2 + R() * 0.6), h * (0.2 + R() * 0.6), 50 * R(), 26 * R(), 3 * R()); } for (let i = 0; i < 18; i++) { const t = (i / 18) * TAU, q = i % 2 ? 0.29 : 0.19; g.save(); g.translate(w * (0.5 + cos(t) * q), h * (0.5 + sin(t) * q)); g.rotate(atan2(sin(t) * h, cos(t) * w) + PI / 2); g.fillStyle = C.ink; g.beginPath(); g.moveTo(0, 15); g.quadraticCurveTo(12, -12, 0, -14); g.quadraticCurveTo(-12, -12, 0, 15); g.fill(); g.restore(); } }, { roughness: 0.75 }),
  }[s]();
  b(T, slab(), '#fff', [0, 0.06, 0]); seed = 5;
  if (s === 'moss') { for (let i = 0; i < 30; i++) { const a = i < 18 ? 2.15 + i * 0.1 : 5.2 + (i - 18) * 0.07, q = 0.05 + R() * 0.05, k = 0.97 + 0.035 * sin(a * 3) + 0.025 * cos(a * 5), x = Math.sign(cos(a)) * abs(cos(a)) ** 0.75 * 1.15 * k, z = Math.sign(sin(a)) * abs(sin(a)) ** 0.75 * 0.88 * k; b(m.matte, new IcosahedronGeometry(1, 1), [C.moss, i % 3 ? C.sage : C.leaf], [x, 0.05 + R() * 0.05, z], null, [q * 1.3, q, q * 1.1]); } for (const [x, z, k] of [[-0.86, -0.62, 0.07], [-0.98, -0.45, 0.055], [0.78, -0.72, 0.065]]) { b(m.matte, rod(0.007, 0.007, 0.16, 5), C.leaf, [x, 0.14, z]); pix(b, m.felt, 'daisy', [x, 0.22, z + 0.01], [-0.8, 0, x], k); } }
  if (s === 'cookie') for (const [x, z] of [[1.02, 0.66], [-1.05, 0.62], [0.95, -0.72]]) b(m.matte, new IcosahedronGeometry(1, 0), '#d3a66c', [x, 0.02, z], [x, z, 0], 0.05);
  b.end();
};

looks.lantern = (g, s) => {
  const m = mats(), b = brush(g), lit = (name, o) => (gem['lit' + name] ||= new MeshStandardMaterial({ color: 0xffe0a6, roughness: 0.6, emissive: 0xffb24d, emissiveIntensity: 0.25, side: DoubleSide, ...o })), add = (geo, mt, y = 0) => { const o = new Mesh(geo, mt); o.position.y = y; o.receiveShadow = true; g.add(o); return mt; }; let mt, h = 0.9;
  b(m.wood, lat([[0, 0], [0.32, 0], [0.345, 0.05], [0.31, 0.1], [0, 0.1]], 30), s === 'moon' ? C.pine : C.oak);
  if (s === 'paper') {
    const skin = art('lamp-paper', 1024, 256, (g, w, h) => { P2.wash(g, w, h, '#ffeccb', 40, 0.06); for (let i = 0; i < 6; i++) { const x = ((i + 0.5) / 6) * w; i % 2 ? P2.star(g, x, h * 0.42, 24, '#d98a5a') : P2.paw(g, x, h * 0.52, 44, '#d98a72'); g.fillStyle = 'rgba(150,95,50,.35)'; g.fillRect((i / 6) * w - 2, 0, 5, h); } }, { vertexColors: false });
    mt = add(lat([[0.2, 0.1], [0.3, 0.22], [0.33, 0.5], [0.3, 0.8], [0.22, 0.98]], 30), lit('paper', { color: 0xffffff, map: skin.map, emissiveMap: skin.map }));
    for (const y of [0.35, 0.62]) b(m.wood, ring(y < 0.5 ? 0.318 : 0.322, 0.011, 30, 5), C.oak, [0, y, 0], [PI / 2, 0, 0]);
    b(m.wood, lat([[0.3, 0.97], [0.31, 1.0], [0.2, 1.06], [0.07, 1.13], [0, 1.14]], 24), C.coral); b(m.felt, pipe([[-0.2, 1.05, 0], [-0.13, 1.32, 0], [0, 1.41, 0], [0.13, 1.32, 0], [0.2, 1.05, 0]], 0.02, 18, 6), C.oat); b(m.felt, ball(8, 6), C.honey, [0, 0.03, 0.34], null, 0.035);
  } else if (s === 'mushroom') {
    b(m.matte, lat([[0.13, 0.09], [0.15, 0.2], [0.11, 0.5], [0.13, 0.72]], 22), [C.oat, C.milk]); mt = add(lat([[0, 1.18], [0.17, 1.15], [0.31, 1.02], [0.39, 0.83], [0.4, 0.74], [0.36, 0.7], [0.13, 0.73]], 36), lit('mushroom', { color: 0xe9907a, emissive: 0xff7a45 })); h = 0.6;
    for (let i = 0; i < 9; i++) { const t = i * 2.4 + 0.6, e = [0.05, 0.62, 0.7, 0.95, 0.9, 1.15, 1.2, 1.1, 0.75][i], q = sin(e) * 0.4; b(m.matte, ball(9, 6), C.milk, [cos(t) * q, 0.76 + cos(e) * 0.42, sin(t) * q], [sin(t) * e, 0, -cos(t) * e], [0.055, 0.02, 0.055]); }
    for (const [x, z, k] of [[0.2, 0.17, 1], [-0.22, 0.12, 0.75]]) { b(m.matte, rod(0.022 * k, 0.03 * k, 0.17 * k, 8), C.milk, [x, 0.1 + 0.085 * k, z]); b(m.matte, lat([[0, 0.07], [0.05, 0.05], [0.075, 0], [0, 0.005]], 14), C.coral, [x, 0.1 + 0.16 * k, z], null, k); } for (let i = 0; i < 7; i++) leaf(b, m.felt, C.sage, [cos(i * 0.9 + 2) * 0.24, 0.15, sin(i * 0.9 + 2) * 0.24], [0.2, i, 0.3 * (i % 2 ? 1 : -1)], [0.035, 0.09, 0.06]);
  } else if (s === 'moon') {
    mt = add(cut(moon(), 0.34, 26, 0.3), lit('moon', { color: 0xffe3a4 }), 0); const o = g.children[g.children.length - 1]; o.position.set(0.02, 0.62, 0); o.rotation.z = -0.35; o.scale.set(0.46, 0.46, 0.42);
    b(m.wood, bar(0.3, 0.1, 0.24, 0.045), C.oak, [0, 0.13, 0]); b(m.felt, pipe([[0.36, 0.88, 0], [0.37, 0.81, 0], [0.36, 0.75, 0]], 0.006, 6, 4), C.oat); pix(b, m.wood, 'star', [0.36, 0.66, 0], [0, 0, 0.2], 0.1, C.coral);
    // 打盹的眼睛
    b(m.matte, ring(0.045, 0.009, 10, 5, PI), C.cocoa, [-0.24, 0.65, 0.128], [0, 0, PI]); b(m.matte, ball(8, 5), C.blush, [-0.2, 0.55, 0.12], null, [0.045, 0.028, 0.014]); pix(b, m.felt, 'cloud', [-0.13, 0.2, 0.17], null, [0.13, 0.13, 0.2], C.milk); pix(b, m.felt, 'cloud', [0.16, 0.17, 0.14], null, [0.1, 0.1, 0.2], C.sky);
  } else if (s === 'cabin') {
    b(m.wood, bar(0.5, 0.5, 0.42, 0.03), C.cream, [0, 0.35, 0]); const gable = new Shape([[-0.25, 0], [0.25, 0], [0, 0.26]].map((v) => new Vector2(...v))); b(m.wood, cut(gable, 0.4, 1, 0.01), C.cream, [0, 0.59, 0]);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) b(m.wood, bar(0.115, 0.025, 0.125, 0.011), (i + j) % 3 ? C.coral : '#cf7a63', [k * (0.32 - i * 0.086), 0.6 + i * 0.09, -0.24 + j * 0.12], [0, 0, -k * 0.81]);
    b(m.wood, bar(0.1, 0.06, 0.62, 0.026), C.oak, [0, 0.93, 0]); b(m.wood, bar(0.09, 0.2, 0.09, 0.02), C.oak, [0.17, 0.9, -0.1]); b(m.felt, pipe([[0, 0.94, 0], [-0.05, 1.05, 0.02], [0.05, 1.05, -0.02], [0, 0.94, 0]], 0.012, 14, 5), C.oat); h = 0.55;
    const win = [], put = (geo, x, y, z, r) => win.push(geo.applyMatrix4(mat4([x, y, z], r))); put(new CircleGeometry(0.075, 18), 0.115, 0.42, 0.214); put(new CircleGeometry(0.06, 18), 0, 0.68, 0.214); const door = new Shape(); door.moveTo(-0.07, 0); door.lineTo(0.07, 0); door.lineTo(0.07, 0.15); door.absarc(0, 0.15, 0.07, 0, PI, false); const ds = new PlaneGeometry(0.001, 0.001); put(ds, 0, 0, 0); for (const k of [-1, 1]) put(new CircleGeometry(0.085, 18), k * 0.254, 0.4, 0, [0, (k * PI) / 2, 0]); put(new CircleGeometry(0.08, 18), 0, 0.42, -0.214, BACK);
    mt = add(mergeGeometries(win), lit('cabin', { color: 0xffe2a8 })); b(m.wood, cut(door, 0.02, 8), C.sage, [-0.11, 0.11, 0.213]); b(m.wood, ball(6, 5), C.honey, [-0.07, 0.21, 0.235], null, 0.014);
    for (const [x, y, z, q, r] of [[0.115, 0.42, 0.217, 0.08, null], [0, 0.68, 0.217, 0.064, null], [0.257, 0.4, 0, 0.09, RIGHT], [-0.257, 0.4, 0, 0.09, RIGHT]]) { b(m.wood, ring(q, 0.014, 20, 6), C.oak, [x, y, z], r); b(m.wood, bar(0.014, q * 2, 0.012, 0.005), C.oak, [x, y, z], r); b(m.wood, bar(q * 2, 0.014, 0.012, 0.005), C.oak, [x, y, z], r); }
    for (let i = 0; i < 6; i++) pix(b, m.felt, 'daisy', [-0.24 + i * 0.1 + (i > 1 ? 0.05 : -0.02), 0.13, 0.25], [-0.5, 0, i], 0.035, i % 2 ? C.pink : C.milk);
  } else {
    b(m.matte, pipe([[0, 0.08, 0], [0.03, 0.35, 0], [0, 0.62, 0]], 0.032, 12, 8), C.leaf); for (const k of [-1, 1]) leaf(b, m.felt, k > 0 ? C.leaf : C.sage, [k * 0.17, 0.36, 0.03], [0.1, k * 0.5, -k * 0.5], [0.1, 0.31, 0.16]);
    const cup = [], P = (r, o, w, y) => { for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU + o, q = new SphereGeometry(1, 16, 12); q.scale(w, 0.32, 0.1); q.applyMatrix4(mat4([sin(t) * r, y, cos(t) * r], [0, t, 0])); cup.push(q); } }; P(0.14, 0, 0.2, 0.86); P(0.13, PI / 3, 0.19, 0.88);
    mt = add(mergeGeometries(cup), lit('tulip', { color: 0xf2ab95, emissive: 0xff8a55 })); b(m.matte, ball(10, 6), C.leaf, [0, 0.6, 0], null, [0.09, 0.05, 0.09]);
  }
  b.end(); const l = new PointLight(0xffb765, 0, 8, 1.6); l.position.set(0, h, s === 'cabin' || s === 'mushroom' ? 0.45 : 0); g.add(l); g.userData.lamp = { m: mt, l };
};

const BARK = (M) => (gem.bark ||= Object.assign(M.cork.clone(), { color: new Color(1.75, 1.6, 1.45) }));
looks.chew = (g, s, { M }) => {
  const m = mats(), b = brush(g), t = brush(g), list = [], stick = (pts, r, c = C.bark, n = 22) => { list.push([pts, r]); t(BARK(M), pipe(pts, r, n, 9), '#fff'); for (const [p, q] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) { const d = new Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).normalize(), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d)); t(m.matte, rod(r * 0.97, r * 1.0, 0.03, 12), '#efd3a6', [p[0] + d.x * 0.01, p[1] + d.y * 0.01, p[2] + d.z * 0.01], [e.x, e.y, e.z]); t(m.matte, rod(r * 0.45, r * 0.45, 0.034, 10), '#d3a970', [p[0] + d.x * 0.011, p[1] + d.y * 0.011, p[2] + d.z * 0.011], [e.x, e.y, e.z]); } };
  if (s === 'bundle') {
    // 三根底下、两根上面、一根压顶，两道麻绳
    for (const [y, z, r] of [[0.09, -0.18, 0.088], [0.09, 0, 0.088], [0.09, 0.18, 0.088], [0.235, -0.085, 0.078], [0.235, 0.07, 0.078]]) stick([[-0.68 + z * 0.3, y, z], [0, y + 0.012, z + 0.01], [0.68 + z * 0.2, y, z - 0.01]], r); for (const x of [-0.4, 0.4]) { for (const k of [-0.03, 0, 0.03]) b(m.felt, pipe([[x + k, 0.03, -0.27], [x + k, 0.18, -0.255], [x + k, 0.325, -0.09], [x + k, 0.325, 0.08], [x + k, 0.18, 0.255], [x + k, 0.03, 0.29]], 0.018, 20, 5), C.oat); for (const k of [-1, 1]) b(m.felt, ring(0.055, 0.014, 12, 5), C.coral, [x + k * 0.055, 0.35, 0.0], [-1.1, 0, k * 0.4], [1, 0.75, 1]); }
    leaf(b, m.felt, C.leaf, [0.6, 0.33, 0.02], [-1.2, 0, 0.8], 0.09);
  } else if (s === 'wreath') {
    // 细柳条绕的一圈，立着靠自己的脚；前后两面都够得着
    for (let k = 0; k < 4; k++) b(BARK(M), pipe(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * TAU * 0.999; return [cos(t) * (0.42 + 0.03 * sin(t * 5 + k * 1.6)), 0.48 + sin(t) * (0.4 + 0.03 * sin(t * 5 + k * 1.6)), 0.045 * cos(t * 5 + k * 1.6)]; }), 0.034, 60, 6), '#f3cfa4');
    stick([[-0.62, 0.12, 0.1], [0, 0.16, 0.03], [0.62, 0.12, 0.1]], 0.105); stick([[-0.6, 0.1, -0.16], [0, 0.15, -0.12], [0.6, 0.12, -0.17]], 0.09); stick([[-0.3, 0.27, -0.02], [0, 0.29, 0], [0.32, 0.27, 0.01]], 0.07);
    for (const [t, k, c] of [[2.5, 0.12, C.milk], [2.0, 0.09, C.pink], [2.95, 0.085, C.honey]]) pix(b, m.felt, 'daisy', [cos(t) * 0.42, 0.48 + sin(t) * 0.4, 0.09], [0, 0, t], k, c, C.sun); for (const t of [1.7, 2.25, 2.75, 3.2, 0.5, 0.75]) leaf(b, m.felt, t < 1 ? C.sage : C.leaf, [cos(t) * 0.46, 0.48 + sin(t) * 0.44, 0.07], [0.1, 0, t], [0.05, 0.1, 0.07]);
  } else {
    stick([[-0.7, 0.14, 0.08], [-0.2, 0.17, -0.05], [0.36, 0.14, 0.06], [0.68, 0.22, -0.06]], 0.12); stick([[-0.6, 0.1, -0.2], [0, 0.32, 0.03], [0.55, 0.38, 0.12]], 0.075); stick([[0.42, 0.36, 0.08], [0.56, 0.5, -0.03], [0.63, 0.66, -0.08]], 0.035);
    const L = [[0.6, 0.47, 0.14, 0.4], [0.62, 0.4, -0.1, 2], [-0.46, 0.27, -0.06, 4], [0.65, 0.72, -0.12, 0.2], [0.55, 0.62, -0.02, 1.2], [-0.62, 0.22, -0.16, 5]]; for (const [x, y, z, t] of L) leaf(b, m.felt, t > 1.5 ? C.leaf : C.sage, [x, y, z], [-1.0, t, 0.5], [0.07, 0.13, 0.1]);
    if (s === 'apple') for (const [x, y, z, k] of [[0.66, 0.3, 0.15, 0.115], [0.54, 0.5, -0.16, 0.095]]) { b(m.glaze, lat([[0.02, -0.8], [0.55, -0.92], [0.95, -0.35], [0.98, 0.25], [0.62, 0.72], [0.15, 0.62], [0, 0.5]], 18), ['#e6b25f', C.berry], [x, y - 0.02, z], [0.15, x, 0.12], k); b(m.matte, rod(0.012, 0.009, 0.1, 6), C.bark, [x, y + 0.075, z], [0.1, 0, 0.2]); }
    else for (const [x, y, z, k, r] of [[0.65, 0.72, -0.06, 0.11, 0.3], [0.5, 0.52, 0.07, 0.095, -0.4], [0.62, 0.42, 0.2, 0.09, 0.2], [-0.45, 0.27, 0.1, 0.085, -0.5], [-0.58, 0.27, 0.02, 0.08, 0.1]]) { b.at([x, y, z], [-0.7 + r, r, 0], k, () => { for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; b(m.felt, ball(8, 5), i % 2 ? '#fbe3dc' : '#f6d1c8', [cos(t) * 0.55, sin(t) * 0.55, 0], [0, 0, t], [0.5, 0.42, 0.13]); } for (let i = 0; i < 6; i++) b(m.felt, ball(5, 4), C.sun, [cos(i) * 0.18, sin(i) * 0.18, 0.17], null, 0.075); }); }
  }
  t.end(); g.userData.twigs = [...g.children]; g.userData.sticks = { list, bark: BARK(M) }; // 啃过以后 traces.js 照着 sticks 重画
  b.end();
};

// 粮碗：里面的尺寸、口沿都没动，只换釉色和外面一圈画
looks.bowl = (g, s) => {
  const m = mats(), b = brush(g), T = { paw: [C.milk, C.milk, '#8ea67a'], daisy: [C.milk, C.honey, C.sky], berry: [C.milk, C.berry, C.cream], gingham: [C.milk, C.blue, C.milk], seeds: [C.milk, C.cocoa, C.honey] }[s];
  b(m.glaze, lat([[0, 0.05], [0.3, 0.055], [0.37, 0.09], [0.43, 0.25], [0.46, 0.285]], 48), T[0]); b(m.glaze, lat([[0.46, 0.285], [0.485, 0.296], [0.51, 0.285], [0.518, 0.262]], 48), T[1]); b(m.glaze, lat([[0, 0], [0.43, 0], [0.43, 0.035]], 40), T[2]);
  const each = { paw: (g, x, y) => P2.paw(g, x, y, 54, C.milk), daisy: (g, x, y, i, k) => { P2.daisy(g, x, y, 60, '#fffdf5', C.sun); P2.leaf(g, x + k * 0.5, y + 14, 30, 0.8); P2.leaf(g, x + k * 0.5 + 6, y - 22, 22, -0.7); }, berry: (g, x, y, i, k) => { P2.berry(g, x, y + 6, 54); P2.daisy(g, x + k * 0.5, y, 26, '#fff', C.sun); }, gingham: (g, x, y, i, k, w, h) => { if (i) return; const q = 32; g.fillStyle = 'rgba(127,159,181,.5)'; for (let j = 0; j < w / q; j += 2) g.fillRect(j * q, 0, q, h); for (let j = 0; j < h / q; j += 2) g.fillRect(0, j * q, w, q); }, seeds: (g, x, y, i) => P2.seed(g, x, y, 56, i % 2 ? 0.5 : -0.4) }[s];
  wall(b, band('bowl-' + s, T[2], { paw: 9, daisy: 7, berry: 8, gingham: 1, seeds: 12 }[s], each), [[0.43, 0.035], [0.47, 0.06], [0.512, 0.15], [0.518, 0.262]], 56);
  b.end();
};
// 水壶：架子、瓶盖、瓶箍。玻璃、水和出水嘴在 furniture.js，瓶子中心在 (0, 1.55, -.12)
looks.bottle = (g, s) => {
  const m = mats(), b = brush(g), T = { ears: [C.pine, C.sage, C.oat], acorn: [C.oak, C.leaf, C.cocoa], berry: [C.cream, C.berry, C.berry], cloud: ['#dfe7e6', C.blue, C.sky] }[s];
  b(m.wood, bar(0.8, 0.1, 0.7, 0.045), T[0], [0, 0.05, -0.2]); b(m.wood, bar(0.14, 2.24, 0.12, 0.05), T[0], [0, 1.16, -0.46]);
  for (const y of [1.3, 1.86]) b(m.wood, ring(0.293, 0.024, 36, 8), T[1], [0, y, -0.12], [PI / 2, 0, 0]);
  // 瓶盖坐在瓶口上，瓶口 y = 2.17
  const cap = [0, 2.13, -0.12];
  if (s === 'ears') { b(m.wood, lat([[0.25, -0.02], [0.27, 0.03], [0.25, 0.12], [0.15, 0.21], [0, 0.24]], 26), T[2], cap); for (const k of [-1, 1]) { b(m.wood, ball(14, 9), T[2], [k * 0.2, 2.35, -0.12], null, [0.125, 0.125, 0.045]); b(m.felt, ball(12, 7), C.pink, [k * 0.2, 2.35, -0.085], null, [0.08, 0.08, 0.03]); b(m.wood, ball(7, 5), C.ink, [k * 0.085, 2.2, 0.125], null, 0.02); b(m.wood, ball(7, 5), C.blush, [k * 0.14, 2.165, 0.11], null, [0.03, 0.018, 0.012]); } b(m.wood, ball(8, 5), C.coral, [0, 2.175, 0.142], null, [0.022, 0.016, 0.014]); }
  else if (s === 'acorn') { b(m.wood, lat([[0.27, -0.03], [0.29, 0.02], [0.25, 0.13], [0.14, 0.21], [0, 0.23]], 26), T[2], cap); for (let i = 0; i < 65; i++) { const e = 0.32 + 1.12 * ((i % 5) / 4), t = ((Math.floor(i / 5) + (i % 2) * 0.5) / 13) * TAU; b(m.wood, ball(6, 4), i % 3 ? '#7d583f' : '#5d4130', [cos(t) * sin(e) * 0.272, 2.13 + cos(e) * 0.21, -0.12 + sin(t) * sin(e) * 0.272], null, 0.036); } b(m.wood, pipe([[0, 2.33, -0.12], [0.02, 2.42, -0.12], [0.07, 2.47, -0.12]], 0.022, 8, 6), C.bark); for (const k of [-1, 1]) leaf(b, m.felt, C.leaf, [k * 0.13, 2.4, -0.1], [0, 0, -k * 1.1], [0.07, 0.13, 0.08]); }
  else if (s === 'berry') { b(m.wood, lat([[0.25, -0.02], [0.28, 0.04], [0.26, 0.15], [0.15, 0.25], [0, 0.27]], 26), T[2], cap); for (let i = 0; i < 18; i++) { const t = i * 2.4, y = 0.05 + 0.13 * ((i * 0.37) % 1), r = y < 0.1 ? 0.278 : 0.25; b(m.wood, ball(5, 4), C.honey, [cos(t) * r, 2.13 + y, -0.12 + sin(t) * r], null, [0.012, 0.022, 0.012]); } for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; leaf(b, m.felt, C.leaf, [sin(t) * 0.11, 2.395, -0.12 + cos(t) * 0.11], [1.35, t, 0, 'YXZ'], [0.055, 0.12, 0.08]); } b(m.wood, rod(0.018, 0.022, 0.1, 7), C.leaf, [0, 2.44, -0.12]); }
  else { b(m.wood, lat([[0.25, -0.02], [0.27, 0.03], [0.25, 0.1], [0, 0.13]], 26), T[1], cap); for (const [x, y, r] of [[-0.15, 0.17, 0.12], [0, 0.23, 0.155], [0.16, 0.17, 0.115]]) b(m.felt, ball(14, 9), C.milk, [x, 2.13 + y, -0.12], null, [r, r * 0.92, 0.12]); for (const [x, y, c] of [[-0.1, 0.06, C.honey], [0.12, 0.05, C.honey]]) b(m.felt, cut(star(), 0.2, 3), c, [x, 2.13 + y, 0.15], null, 0.045); }
  // 底座前面一小块画
  const P = { ears: ['paw', C.coral], acorn: ['leaf', C.leaf], berry: ['daisy'], cloud: ['cloud', C.milk] }[s]; for (const x of [-0.27, 0.27]) pix(b, m.felt, P[0], [x, 0.105, 0.0], [-PI / 2, 0, x], [0.075, 0.075, 0.06], ...P.slice(1));
  b.end();
};

// —— 新添的几件 ——
// 小桥：中间平一段，两头缓缓下去。桥面高 bridgeY(x)
export const bridgeY = (x) => { const t = max(0, min(1, (1.86 - abs(x)) / 1.36)); return 0.04 + 0.52 * t * t * (3 - 2 * t); };
looks.bridge = (g, s) => {
  const m = mats(), b = brush(g), rail = 0.64, n = 20, cols = [C.coral, C.honey, C.sage, C.sky, C.blush, C.cream];
  for (let i = 0; i < n; i++) {
    const x = -1.74 + (i * 3.48) / (n - 1), y = bridgeY(x), a = atan2(bridgeY(x + 0.05) - bridgeY(x - 0.05), 0.1);
    if (s === 'bunting') b(m.wood, bar(0.165, 0.07, 1.26, 0.03), cols[i % 6], [x, y - 0.035, 0], [0, 0, a]);
    else { b(m.wood, rod(0.086, 0.086, 1.24, 10), s === 'birch' ? (i % 3 ? '#f4ead8' : '#e9dcc4') : s === 'vine' ? (i % 2 ? C.pine : '#d9ad75') : i % 2 ? C.oat : C.pine, [x, y - 0.08, 0], [PI / 2, 0, 0]); if (s === 'birch') for (let k = 0; k < 4; k++) b(m.matte, ball(5, 3), '#7d6a58', [x + (R() - 0.5) * 0.05, y - 0.002, -0.5 + k * 0.32 + R() * 0.1], null, [0.028, 0.006, 0.011]); for (const z of [-0.625, 0.625]) b(m.matte, rod(0.066, 0.066, 0.012, 10), '#ecd2a6', [x, y - 0.08, z], [PI / 2, 0, 0]); }
  }
  // 两边的托梁、小柱和扶手绳
  const xs = [-1.62, -1.08, -0.54, 0, 0.54, 1.08, 1.62], line = (h, z, k = 0) => xs.flatMap((x, i) => (i < 6 && k ? [[x, bridgeY(x) + h, z], [x + 0.27, bridgeY(x + 0.27) + h - k, z]] : [[x, bridgeY(x) + h, z]]));
  for (const k of [-1, 1]) {
    b(m.wood, pipe([[-1.82, 0.02, k * 0.5], ...xs.map((x) => [x, max(0.03, bridgeY(x) - 0.19), k * 0.5]), [1.82, 0.02, k * 0.5]], 0.05, 40, 7), C.oak);
    for (const x of xs) { const end = abs(x) > 1.6, h = end ? 0.42 : 0.32; b(m.wood, rod(0.04, 0.046, h + 0.1, 9), s === 'bunting' ? C.milk : C.oak, [x, bridgeY(x) + h / 2 - 0.05, k * rail]); s === 'snow' ? (b(m.matte, lat([[0, 0.09], [0.06, 0.07], [0.105, 0.015], [0.1, -0.01], [0, 0]], 14), abs(x) % 1 < 0.3 ? C.berry : C.coral, [x, bridgeY(x) + h, k * rail]), b(m.matte, ball(6, 4), C.milk, [x + 0.04, bridgeY(x) + h + 0.065, k * rail + 0.03], null, 0.017), b(m.matte, ball(6, 4), C.milk, [x - 0.045, bridgeY(x) + h + 0.055, k * rail - 0.02], null, 0.014)) : b(m.wood, ball(9, 7), end ? C.coral : s === 'bunting' ? cols[Math.round(abs(x) * 2) % 6] : C.pine, [x, bridgeY(x) + h + 0.02, k * rail], null, 0.062); }
    b(m.felt, pipe(line(0.27, k * rail, 0.07), 0.022, 60, 6), C.oat);
    if (s === 'vine') { b(m.matte, pipe(line(0.25, k * (rail + 0.01), -0.05), 0.012, 60, 5), C.leaf); for (let i = 0; i < 26; i++) { const x = -1.6 + (i / 25) * 3.2; leaf(b, m.felt, i % 3 ? C.leaf : C.sage, [x, bridgeY(x) + 0.27 + 0.05 * sin(i * 2), k * (rail + 0.03)], [0.4 * k, i, i % 2 ? 0.9 : -0.9], [0.05, 0.085, 0.06]); } for (const x of [-1.2, -0.35, 0.4, 1.25]) pix(b, m.felt, 'daisy', [x, bridgeY(x) + 0.3, k * (rail + 0.05)], k > 0 ? null : BACK, 0.09, x > 0 ? C.pink : C.milk); }
    if (s === 'birch') for (const x of [-0.27, 0.27]) pix(b, m.felt, 'heart', [x, bridgeY(x) + 0.13, k * (rail + 0.01)], k > 0 ? null : BACK, 0.065, C.coral);
    if (s === 'bunting') bunting(b, m, [-0.54 * 2, bridgeY(1.08) + 0.27, k * (rail + 0.03)], [0, bridgeY(0) + 0.27, k * (rail + 0.03)], 0.03, 5, [C.milk, C.coral, C.honey], 0.13), bunting(b, m, [0, bridgeY(0) + 0.27, k * (rail + 0.03)], [1.08, bridgeY(1.08) + 0.27, k * (rail + 0.03)], 0.03, 5, [C.sage, C.milk, C.coral], 0.13);
  }
  b.end();
};

// 干花小推车：前面那块板高 .72，扒着边正好够到花
looks.cart = (g, s) => {
  const m = mats(), b = brush(g), T = { sage: [C.pine, C.sage, C.coral], coral: [C.cream, C.berry, C.honey], sky: ['#e8dcc2', C.blue, C.coral] }[s];
  b(m.wood, bar(1.44, 0.07, 0.86, 0.03), T[0], [-0.08, 0.3, 0]);
  for (const z of [-0.43, 0.43]) for (let i = 0; i < 2; i++) b(m.wood, bar(1.5, 0.185, 0.06, 0.026), i ? T[0] : '#d8aa7e', [-0.08, 0.42 + i * 0.2, z]);
  for (const x of [-0.8, 0.64]) for (let i = 0; i < 2; i++) b(m.wood, bar(0.06, 0.185, 0.82, 0.026), i ? T[0] : '#d8aa7e', [x, 0.42 + i * 0.2, 0]);
  for (const x of [-0.8, 0.64]) for (const z of [-0.43, 0.43]) { b(m.wood, rod(0.045, 0.045, 0.46, 9), T[1], [x, 0.5, z]); b(m.wood, ball(9, 7), T[1], [x, 0.745, z], null, 0.06); }
  // 四个轮子，辐条是一朵花
  for (const x of [-0.5, 0.36]) { b(m.wood, rod(0.03, 0.03, 1.1, 8), C.oak, [x, 0.24, 0], [PI / 2, 0, 0]); for (const k of [-1, 1]) b.at([x, 0.245, k * 0.535], k > 0 ? null : BACK, 1, () => { b(m.wood, ring(0.2, 0.042, 28, 8), T[1]); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; b(m.wood, ball(8, 6), C.milk, [cos(t) * 0.1, sin(t) * 0.1, 0], [0, 0, t], [0.088, 0.04, 0.02]); } b(m.wood, ball(10, 6), T[2], [0, 0, 0.02], null, [0.05, 0.05, 0.03]); }); }
  // 拉手
  b(m.wood, pipe([[0.66, 0.34, 0], [0.86, 0.42, 0], [1.02, 0.66, 0]], 0.03, 12, 7), C.oak); b(m.wood, rod(0.032, 0.032, 0.36, 9), T[1], [1.03, 0.68, 0], [PI / 2, 0, 0]);
  // 一车干草干花，有几枝从前面垂下来
  seed = 21; b(m.matte, ball(18, 9), '#cdb06c', [-0.08, 0.6, 0], null, [0.66, 0.2, 0.36]);
  for (let i = 0; i < 90; i++) { const x = -0.08 + (R() - 0.5) * 1.2, z = (R() - 0.5) * 0.7, y = 0.66 + 0.14 * (1 - (x + 0.08) ** 2 * 1.8) + R() * 0.06, a = R() * TAU, l = 0.14 + R() * 0.16; b(m.matte, new CylinderGeometry(0.008, 0.008, l * 2, 4), ['#d9bf7c', '#c5a960', '#b7b877', '#e6d195'][i % 4], [x, y, z], [PI / 2 + (R() - 0.5) * 0.7, a, 0, 'YXZ']); }
  const F = [C.pink, C.honey, C.sky, C.milk, C.plum, C.coral]; for (let i = 0; i < 13; i++) { const x = -0.62 + (i % 7) * 0.18, z = i < 7 ? 0.2 : -0.1; pix(b, m.felt, 'daisy', [x + (i > 6 ? 0.08 : 0), 0.89 + 0.05 * sin(i * 2) - 0.09 * abs(x + 0.08), z], [-0.75 + 0.2 * sin(i), 0.2 * cos(i * 3), i], 0.085 + 0.02 * (i % 2), F[i % 6], i % 6 === 1 ? C.cocoa : C.sun); }
  for (const [x, l, c] of [[-0.08, 0, C.pink], [-0.34, 0.07, C.honey], [0.2, 0.05, C.sky]]) { b(m.matte, pipe([[x, 0.8, 0.28], [x, 0.86, 0.42], [x, 0.8 - l, 0.53]], 0.012, 8, 5), C.sage); pix(b, m.felt, 'daisy', [x, 0.77 - l, 0.55], [0.25, 0, x], 0.095, c, c === C.honey ? C.cocoa : C.sun); leaf(b, m.felt, C.sage, [x + 0.07, 0.84 - l, 0.5], [0.3, 0, -1.8], [0.035, 0.08, 0.05]); }
  b.end();
};

// 地毯：贴着垫料铺，薄薄一层，走在上面不垫脚
const rugArt = (name, w, h, draw) => art('rug-' + name, 1024, Math.round((1024 * h) / w), (g, W, H) => { draw(g, W, H); g.globalAlpha = 0.1; for (let i = 0; i < W; i += 7) { g.fillStyle = i % 2 ? '#5b3a28' : '#fff'; g.fillRect(i, 0, 2.5, H); } for (let i = 0; i < H; i += 7) { g.fillStyle = i % 2 ? '#5b3a28' : '#fff'; g.fillRect(0, i, W, 2.5); } g.globalAlpha = 1; }, { roughness: 1 });
looks.rug = (g, s) => {
  const m = mats(), b = brush(g, false), top = 0.014, flat = (mt, shape, k = 1) => { const q = new ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 40 }), uv = q.attributes.uv, p = q.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 2.9, 0.5 + p.getY(i) / 2.36); b(mt, q, '#fff', [0, top - 0.062, 0], UP, k); };
  const oval = (a, c, n = 0, e = 0) => { const q = new Shape(); for (let i = 0; i <= 120; i++) { const t = (i / 120) * TAU, k = 1 + (n ? e * (abs(cos((t * n) / 2)) - 1) : 0); q[i ? 'lineTo' : 'moveTo'](cos(t) * a * k, sin(t) * c * k); } return q; };
  const seam = (g, w, h, a, c, k, col, wd = 7) => P2.stitch(g, () => g.ellipse(w / 2, h / 2, (a / 2.9) * w * k, (c / 2.36) * h * k, 0, 0, TAU), col, wd, [24, 18]);
  if (s === 'daisy') flat(rugArt('daisy', 2.9, 2.36, (g, w, h) => { P2.wash(g, w, h, '#f1c5b6', 40, 0.06); g.save(); g.translate(w / 2, h / 2); for (let i = 0; i < 12; i++) { g.save(); g.scale(1, 1); g.rotate((i / 12) * TAU); g.strokeStyle = 'rgba(255,248,234,.9)'; g.lineWidth = 6; g.setLineDash([20, 15]); g.beginPath(); g.moveTo(w * 0.17, 0); g.lineTo(w * 0.38, 0); g.stroke(); g.restore(); } g.fillStyle = '#e8b956'; P2.blob(g, 0, 0, w * 0.15, w * 0.15); g.restore(); P2.stitch(g, () => g.arc(w / 2, h / 2, w * 0.125, 0, TAU), '#fff3d4', 6); g.fillStyle = 'rgba(150,95,30,.3)'; for (let i = 0; i < 26; i++) { const t = i * 2.4, q = w * 0.1 * sqrt(i / 26); P2.blob(g, w / 2 + cos(t) * q, h / 2 + sin(t) * q, 5, 5); } }), oval(1.36, 1.12, 12, 0.17));
  else if (s === 'paw') { const one = (c) => rugArt('paw', 2.9, 2.36, (g, w, h) => { P2.wash(g, w, h, '#e6a48f', 40, 0.07); }); const mt = one(); const mv = (q, x, y) => { const e = new Shape(q.getPoints().map((v) => new Vector2(v.x + x, v.y + y))); flat(mt, e); }; mv(oval(0.82, 0.62), 0, -0.38); for (const [x, y, a, c] of [[-0.98, 0.3, 0.27, 0.32], [-0.36, 0.74, 0.28, 0.33], [0.36, 0.74, 0.28, 0.33], [0.98, 0.3, 0.27, 0.32]]) mv(oval(a, c), x, y); const st = (x, z, a, c) => { const n = Math.round((a + c) * 13); for (let i = 0; i < n; i++) { const t = (i / n) * TAU; b(m.felt, ball(5, 3), C.milk, [x + cos(t) * a, top + 0.002, z + sin(t) * c], [0, -atan2(cos(t) * c, -sin(t) * a), 0], [0.038, 0.007, 0.011]); } }; st(0, 0.38, 0.73, 0.53); for (const [x, y, a, c] of [[-0.98, 0.3, 0.2, 0.25], [-0.36, 0.74, 0.21, 0.26], [0.36, 0.74, 0.21, 0.26], [0.98, 0.3, 0.2, 0.25]]) st(x, -y, a, c); }
  else if (s === 'berry') flat(rugArt('berry', 2.9, 2.36, (g, w, h) => { P2.wash(g, w, h, '#d97566', 40, 0.08); g.fillStyle = '#f8e3ae'; for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const x = w * (0.1 + i * 0.12 + (j % 2) * 0.06), y = h * (0.3 + j * 0.13); P2.blob(g, x, y, 7, 15); } g.fillStyle = '#86a568'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.17); for (let i = 7; i > 0; i--) { g.quadraticCurveTo(w * (i / 7) - w * 0.02, h * 0.17, w * ((i - 0.5) / 7), h * (0.2 + 0.12 * (1 - abs(i - 4) / 4))); g.quadraticCurveTo(w * ((i - 1) / 7) + w * 0.02, h * 0.17, w * ((i - 1) / 7), h * 0.15); } g.fill(); }), (() => { const q = new Shape(); q.moveTo(0, -1.12); q.bezierCurveTo(-0.75, -0.98, -1.4, -0.2, -1.32, 0.4); q.bezierCurveTo(-1.2, 1.1, -0.4, 1.08, 0, 0.98); q.bezierCurveTo(0.4, 1.08, 1.2, 1.1, 1.32, 0.4); q.bezierCurveTo(1.4, -0.2, 0.75, -0.98, 0, -1.12); return q; })());
  else if (s === 'patch') { flat(rugArt('patch', 2.9, 2.36, (g, w, h) => { const F = ['#f3dcb6', '#dca18b', '#b7c7a0', '#bfd1d8', '#f0c879', '#fbf0dc'], n = 5, k = 4, a = w / n, c = h / k; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const x = i * a, y = j * c, q = (i * 2 + j * 3) % 6, t = (i + j * 2) % 5; g.fillStyle = F[q]; g.fillRect(x, y, a, c); g.save(); g.beginPath(); g.rect(x, y, a, c); g.clip(); const L = q === 5 ? '#d98a72' : '#fff8ea'; g.fillStyle = L; if (t === 0) for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) P2.blob(g, x + (u + 0.5 + (v % 2) * 0.5) * a * 0.25, y + (v + 0.5) * c * 0.25, 7, 7); if (t === 1) { g.globalAlpha = 0.45; for (let u = 0; u < 6; u += 2) { g.fillRect(x + (u * a) / 6, y, a / 6, c); g.fillRect(x, y + (u * c) / 6, a, c / 6); } g.globalAlpha = 1; } if (t === 2) P2.daisy(g, x + a / 2, y + c / 2, a * 0.32, L, C.sun); if (t === 3) P2.paw(g, x + a / 2, y + c / 2, a * 0.27, L); if (t === 4) for (let u = -4; u < 9; u++) { g.save(); g.translate(x + u * a * 0.2, y); g.rotate(0.6); g.globalAlpha = 0.5; g.fillRect(0, -c, a * 0.08, c * 3); g.restore(); } g.restore(); P2.stitch(g, () => g.rect(x + 9, y + 9, a - 18, c - 18), 'rgba(255,250,236,.85)', 4, [13, 10]); } }), (() => { const q = new Shape(), a = 1.3, c = 1.06, r = 0.22; q.moveTo(-a + r, -c); q.lineTo(a - r, -c); q.quadraticCurveTo(a, -c, a, -c + r); q.lineTo(a, c - r); q.quadraticCurveTo(a, c, a - r, c); q.lineTo(-a + r, c); q.quadraticCurveTo(-a, c, -a, c - r); q.lineTo(-a, -c + r); q.quadraticCurveTo(-a, -c, -a + r, -c); return q; })()); for (let i = 0; i < 13; i++) for (const k of [-1, 1]) b(m.felt, pipe([[k * 1.3, 0.0, -0.9 + i * 0.15], [k * 1.4, 0.006, -0.89 + i * 0.15], [k * 1.47, -0.01, -0.9 + i * 0.15 + 0.02 * (i % 2 ? 1 : -1)]], 0.017, 5, 5), C.milk); }
  else { const F = [C.oat, '#e3c899', C.coral, C.oat, '#e3c899', C.sage, C.oat, C.cream]; for (let i = 0; i < 8; i++) { const k = 0.09 + i * 0.135; b(m.felt, new TorusGeometry(1, 0.075, 6, 70), F[i], [0, -0.012, 0], [PI / 2, 0, 0], [k * 1.24 + 0.03, k + 0.03, 0.34]); } b(m.felt, new CircleGeometry(0.2, 20), C.oat, [0, 0.0, 0], UP); b(m.felt, new CircleGeometry(1.06, 40), '#cdb084', [0, -0.012, 0], UP, [1.22, 1, 1]); }
  b.end();
};

// 小花盆：鼻子高的地方朝前歪着一朵，正好凑上去闻
looks.flower = (g, s) => {
  const m = mats(), b = brush(g), T = { daisy: [C.sky, C.milk, C.sun], cornflower: [C.cream, '#7f94c4', '#5d6ea3'], marigold: ['#9cae8a', C.orange, C.sun], berry: ['#d88f74', C.milk, C.sun] }[s], bloom = (x, y, z, r, k) => {
    if (s === 'marigold') b.at([x, y, z], r, k, () => { for (const [n, q, h, c] of [[12, 0.68, 0, '#e08a3e'], [9, 0.42, 0.12, '#eda24e'], [6, 0.2, 0.22, '#f3b75f']]) for (let i = 0; i < n; i++) { const t = (i / n) * TAU + q; b(m.felt, ball(6, 4), c, [cos(t) * q, sin(t) * q, h], [0, 0, t], [0.3, 0.17, 0.1]); } });
    else if (s === 'cornflower') b.at([x, y, z], r, k, () => { for (const [n, q, l, h] of [[10, 0.58, 0.72, 0.04], [7, 0.36, 0.5, 0.16]]) for (let i = 0; i < n; i++) { const t = (i / n) * TAU + h * 3; b(m.felt, new CylinderGeometry(0.2, 0.05, l, 6), h > 0.1 ? T[1] : i % 2 ? T[1] : '#98abd6', [cos(t) * q, sin(t) * q, h], [0, 0, t - PI / 2], [1, 1, 0.4]); } for (let i = 0; i < 7; i++) b(m.felt, ball(5, 4), i % 2 ? T[2] : C.plum, [cos(i * 0.9) * 0.2, sin(i * 0.9) * 0.2, 0.2], null, [0.07, 0.07, 0.16]); });
    else pix(b, m.felt, 'daisy', [x, y, z], r, k, T[1], T[2]); };
  const mt = { daisy: () => band('fl-daisy', '#b1cad6', 10, (g, x, y, i, k, w, h) => { P2.cloud(g, x, y + (i % 2 ? 16 : -4), i % 2 ? 34 : 50, '#f5f6ef'); }), cornflower: () => band('fl-corn', C.cream, 8, (g, x, y, i, k, w, h) => { if (!i) { g.fillStyle = '#c4cfe2'; for (let j = 0; j < 24; j += 2) g.fillRect((j / 24) * w, 0, w / 24, h); } }), marigold: () => band('fl-mari', '#9cae8a', 8, (g, x, y, i) => (i % 2 ? P2.star(g, x, y, 30, C.milk) : P2.paw(g, x, y, 44, C.milk))), berry: () => band('fl-berry', '#d88f74', 9, (g, x, y) => { g.fillStyle = '#fbeed8'; P2.blob(g, x - 40, y, 10, 10); P2.berry(g, x + 26, y + 4, 40, '#fbeed8'); }) }[s]();
  wall(b, mt, [[0.27, 0.02], [0.34, 0.14], [0.365, 0.28], [0.34, 0.4]], 40); b(m.glaze, lat([[0, 0.004], [0.27, 0.004], [0.27, 0.02]], 26), T[0]); b(m.glaze, lat([[0.34, 0.4], [0.385, 0.41], [0.39, 0.45], [0.36, 0.465], [0.32, 0.45], [0.31, 0.38]], 40), s === 'berry' ? '#cc7f65' : C.milk); b(m.matte, new CircleGeometry(0.32, 22), '#7a553a', [0, 0.41, 0], UP); seed = 8;
  const S2 = [[0, 0.76, 0.27, 0.13], [-0.3, 0.95, 0.12, 0.13], [0.28, 1.02, 0.05, 0.14], [0.02, 1.2, -0.12, 0.145], [-0.18, 1.08, -0.26, 0.11], [0.34, 0.82, -0.2, 0.115], [-0.38, 0.75, -0.12, 0.105]];
  S2.forEach(([x, y, z, k], i) => { if (s === 'berry' && i % 2 === 0) return; b(m.matte, pipe([[x * 0.3, 0.4, z * 0.3], [x * 0.7, (y + 0.42) / 2, z * 0.6], [x, y, z - 0.02]], 0.015, 9, 5), C.leaf); bloom(x, y, z, [i ? -0.55 + (z < 0 ? 0.15 : 0) : 0.05, x * 1.2, i], k * (s === 'berry' ? 0.7 : 1)); });
  if (s === 'berry') { for (const [x, y, z, k] of [[0, 0.7, 0.43, 0.12], [-0.3, 0.6, 0.33, 0.1], [0.32, 0.64, 0.28, 0.11], [0.36, 0.72, -0.15, 0.09]]) pix(b, m.glaze, 'berry', [x, y, z], [-0.1, x * 1.8, 0.15], [k, k, k * 1.6]); for (let i = 0; i < 9; i++) { const t = i * 0.72 + 0.35, r = 0.27, y = 0.72 + 0.14 * (i % 2); b.at([sin(t) * r, y, cos(t) * r * 0.85 - 0.04], [0, t, 0], 1, () => { for (const k of [-1, 0, 1]) leaf(b, m.felt, i % 2 ? C.leaf : C.sage, [k * 0.075, 0.03 - abs(k) * 0.03, 0.02], [0.95, 0, -k * 0.9], [0.07, 0.1, 0.07]); }); } }
  else for (let i = 0; i < 14; i++) { const t = i * 2.4 + 0.3, l = 0.16 + R() * 0.12; leaf(b, m.felt, i % 3 ? C.leaf : C.sage, [cos(t) * 0.24, 0.43 + l * 0.75, sin(t) * 0.24], [0.6, PI / 2 - t, 0, 'YXZ'], [s === 'cornflower' ? 0.03 : 0.065, l, 0.12]); }
  b.end();
};

// 缺省、认不出的都当头一款。X 是 furniture.js 里共用的材质和零件
export const PLAY = Object.fromEntries(Object.entries(looks).map(([key, build]) => [key, (g, s, X) => build(g, (itemOf('style', key, s) || itemOf('style', key)).k, X)]));
