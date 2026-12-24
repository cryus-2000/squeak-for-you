// 背后那间屋子的模型和打光，只在烘焙时用（见 bake.cjs），不进游戏。
// 摊平了的一面墙：x 往右（就是窝里背景那条弧的弧长），y 往上，z 朝屋里。1 个单位 10 厘米，地板 -9，桌面 -.5
import {
  AddEquation, BoxGeometry, Color, CustomBlending, CylinderGeometry, DirectionalLight, DoubleSide, FloatType, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, OneFactor, OrthographicCamera,
  PCFSoftShadowMap, PlaneGeometry, PointLight, Scene, ShaderMaterial, Shape, ExtrudeGeometry, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer, CanvasTexture, RepeatWrapping, SRGBColorSpace, NoToneMapping, LinearSRGBColorSpace, NearestFilter,
} from 'three';
import { FX0, FX1, FZ0, FZ1, X0, X1, Y0, Y1 } from './size.js';

const { PI, sin, cos, sqrt, max, min, abs, floor } = Math;
let seed = 11; const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296, any = (a) => a[floor(rnd() * a.length)], span = (a, b) => a + rnd() * (b - a);
const WIN = [[-61, -1.4, 26, 21], [40, -1.4, 22, 21]]; // 两扇窗：左、下、宽、高
const FLOOR = -9;

const scene = new Scene(), world = new Group(); scene.add(world);
const mats = new Map(), mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new MeshLambertMaterial({ color: c, side: DoubleSide, ...o })); return mats.get(k); };
const add = (g, m, x, y, z, r = [0, 0, 0], to = world) => { const o = new Mesh(g, m.isMaterial ? m : mat(m)); o.position.set(x, y, z); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const box = (x, y, z, w, h, d, c, r, to) => add(new BoxGeometry(w, h, d), c, x + w / 2, y + h / 2, z + d / 2, r, to);
const cyl = (x, y, z, a, b, h, c, r, to) => add(new CylinderGeometry(a, b, h, 28), c, x, y + h / 2, z, r, to);
const lathe = (x, y, z, pts, c, to) => add(new LatheGeometry(pts.map((p) => new Vector2(...p)), 36), c, x, y, z, [0, 0, 0], to);
const canvas = (w, h, draw, rep = [1, 1]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t; };
const grain = (base, line, planks, rep) => canvas(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let p = 0; p < planks; p++) { const y0 = (p * h) / planks, ph = h / planks; g.fillStyle = `rgba(${rnd() < 0.5 ? '255,235,205' : '80,40,15'},${0.05 + rnd() * 0.14})`; g.fillRect(0, y0, w, ph); for (let i = 0; i < 14; i++) { g.strokeStyle = line; g.globalAlpha = 0.08 + rnd() * 0.12; g.lineWidth = 1 + rnd() * 3; const y = y0 + rnd() * ph; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 5, (w * 2) / 3, y - 5, w, y); g.stroke(); } g.globalAlpha = 1; if (planks > 1) { g.fillStyle = 'rgba(50,25,10,.5)'; g.fillRect(0, y0, w, 3); } } }, rep);

const puffy = (w, h, d, r) => { const s = new Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.absarc(a, -b, r, -PI / 2, 0); s.lineTo(w / 2, b); s.absarc(a, b, r, 0, PI / 2); s.lineTo(-a, h / 2); s.absarc(-a, b, r, PI / 2, PI); s.lineTo(-w / 2, -b); s.absarc(-a, -b, r, PI, PI * 1.5); const g = new ExtrudeGeometry(s, { depth: max(0.1, d - 1.2), bevelSize: 0.5, bevelThickness: 0.6, bevelSegments: 6, curveSegments: 12 }); g.translate(0, 0, -(d - 1.2) / 2); g.computeVertexNormals(); return g; };
const WALL = '#ecdcc3', HONEY = '#c58d57', OAK = '#bd8a5a', PAINT = '#f6eedf';
// 墙：窗洞留空
{ const s = new Shape(); s.moveTo(X0 - 30, FLOOR); s.lineTo(X1 + 30, FLOOR); s.lineTo(X1 + 30, 60); s.lineTo(X0 - 30, 60); s.closePath(); for (const [x, y, w, h] of WIN) { const q = new Shape(); q.moveTo(x, y); q.lineTo(x, y + h); q.lineTo(x + w, y + h); q.lineTo(x + w, y); q.closePath(); s.holes.push(q); } add(new ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), WALL, 0, 0, -3); }
box(X0 - 30, FLOOR, 0, X1 - X0 + 60, 1.5, 0.35, PAINT);
{ const f = grain('#a67c58', '#5c3a22', 7, [18, 4]); const p = add(new PlaneGeometry(300, 70), mat('#ffffff', { map: f }), 0, FLOOR, 35, [-PI / 2, 0, 0]); p.castShadow = false; }
// 地毯
// 方的，织了几道条纹，两头有流苏（圆的从上面看像盘子）
const rug = (x, z, a, b, c1, c2, c3) => { box(x - a, FLOOR, z - b, 2 * a, 0.14, 2 * b, c1); for (const q of [-0.86, 0.72]) box(x + q * a, FLOOR + 0.02, z - b, a * 0.14, 0.14, 2 * b, c2); for (const q of [-0.62, 0.55]) box(x + q * a, FLOOR + 0.02, z - b, a * 0.06, 0.14, 2 * b, c3); for (let i = -3; i <= 3; i++) add(new BoxGeometry(2.2, 0.14, 2.2), i % 2 ? c2 : c3, x + i * a * 0.13, FLOOR + 0.1, z, [0, PI / 4, 0]); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) box(x + s * (a + 0.5) - 0.6, FLOOR, z - b + (i + 0.3) * ((2 * b) / 34), 1.2, 0.08, 0.3, '#f2e8d4'); };
rug(-26, 15, 19, 8, '#e6d8bf', '#c08a72', '#a9b494'); rug(52, 16, 20, 10, '#dcdcc8', '#93a283', '#d2ab86');

// —— 窗 ——
for (const [x, y, w, h] of WIN) {
  for (const [a, b, c, d] of [[x - 0.9, y - 0.4, w + 1.8, 1], [x - 0.9, y + h - 0.5, w + 1.8, 1.3], [x - 0.9, y, 1.3, h], [x + w - 0.4, y, 1.3, h]]) box(a, b, -0.7, c, d, 1.2, HONEY);
  const n = 3; for (let i = 1; i < n; i++) box(x + (w * i) / n - 0.45, y, -1.6, 0.9, h, 0.9, HONEY); box(x, y + 8.4, -1.5, w, 0.55, 0.6, HONEY);
  for (let i = 0; i < n; i++) { const a = x + (w * i) / n; for (const q of [a + 0.4, a + w / n - 0.8]) box(q, y, -1.4, 0.5, h, 0.5, '#cf9a64'); box(a, y + 0.5, -1.4, w / n, 0.6, 0.5, '#cf9a64'); }
  box(x - 2.2, y - 1, -1.8, w + 4.4, 0.75, 5.6, '#cf9b67'); // 宽窗台
  for (const q of [x + 1, x + w - 1.8]) box(q, y - 3, 0, 0.8, 2.1, 2.2, HONEY);
}
// 半透的纱帘：一道道褶，透光
const sheer = (x, w, y0, y1, z, gather = 1, c = '#fbf4e6') => { const g = new PlaneGeometry(w, y1 - y0, 160, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getY(i) / (y1 - y0) + 0.5; const pull = 1 - 0.3 * gather * Math.exp(-(((v - 0.32) / 0.16) ** 2)); p.setX(i, (u - 0.5) * w * pull); p.setZ(i, 0.42 * sin(u * w * 3.1 + sin(u * 7) * 1.6) * (0.75 + 0.25 * sin(u * 23 + v))); } g.computeVertexNormals(); add(g, mat(c, { emissive: c, emissiveIntensity: 0.06 }), x + w / 2, (y0 + y1) / 2, z); };
for (const [x, , w] of WIN) { sheer(x - 4.4, 5.2, FLOOR + 0.3, 22, 1.7); sheer(x + w - 0.8, 5.6, FLOOR + 0.3, 22, 1.7); cyl(x + w / 2, 22 - (w + 12) / 2, 1.8, 0.28, 0.28, w + 12, OAK, [0, 0, PI / 2]); }

// —— 小东西 ——
const BOOK = ['#cf9a86', '#dcc09a', '#a9b69c', '#efe2c8', '#a3b2ba', '#cda582', '#dfb3a2', '#94a7a3', '#e9d6b4', '#e6d9c4'];
const stand = (x0, x1, y, z, top, lean = 0.12, d = 2) => { let x = x0; while (x < x1 - 0.3) { const w = span(0.28, 0.72), h = top * span(0.66, 1), q = new Group(); q.position.set(x, y, z); if (rnd() < lean) { q.rotation.z = -0.16; x += 0.4; } world.add(q); const c = any(BOOK); box(0, 0, 0, w, h, d * span(0.8, 1), c, [0, 0, 0], q); if (rnd() < 0.6) box(-0.005, h * 0.72, d * 0.98, w + 0.01, h * 0.08, 0.06, '#f4e8cf', [0, 0, 0], q); x += w + 0.03; } };
const pile = (x, y, z, n, w = 3) => { for (let i = 0; i < n; i++) { const h = span(0.35, 0.6), a = w * span(0.82, 1), q = new Group(); q.position.set(x + span(-0.15, 0.15), y, z); q.rotation.y = span(-0.16, 0.16); world.add(q); const c = any(BOOK); box(-a / 2, 0, -1, a, h, 2.1, c, [0, 0, 0], q); box(-a / 2 + 0.06, h * 0.14, -0.96, a - 0.1, h * 0.72, 2.12, '#f6ecd6', [0, 0, 0], q); box(-a / 2 - 0.01, 0, -1, 0.12, h, 2.13, c, [0, 0, 0], q); y += h; } return y; };
const mug = (x, y, z, c, s = 1) => { lathe(x, y, z, [[0, 0], [0.42 * s, 0], [0.5 * s, 0.1], [0.52 * s, 1.05 * s], [0.46 * s, 1.05 * s], [0.44 * s, 0.2], [0, 0.18]], c); add(new TorusGeometry(0.3 * s, 0.09 * s, 10, 24), c, x + 0.56 * s, y + 0.55 * s, z); cyl(x, y + 0.86 * s, z, 0.45 * s, 0.45 * s, 0.02, '#7a4a2c'); };
const potOf = (x, y, z, r, h, c) => lathe(x, y, z, [[0, 0], [r * 0.72, 0], [r * 0.96, h * 0.8], [r * 1.06, h * 0.8], [r * 1.08, h], [r * 0.92, h], [r * 0.86, h * 0.86], [0, h * 0.84]], c);
const leafShape = (() => { const s = new Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.55, 0.15, 0.5, 0.8, 0, 1.1); s.bezierCurveTo(-0.5, 0.8, -0.55, 0.15, 0, 0); const g = new ShapeGeometry(s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.35 * p.getX(i) ** 2 * 3 - 0.18 * p.getY(i) ** 2); g.computeVertexNormals(); return g; })();
const GREEN = ['#7c9a5b', '#8fab6a', '#6b8a50', '#9cb878'];
const leaf = (x, y, z, s, a, tilt, roll = 0, c = any(GREEN)) => { const o = add(leafShape, mat(c, { emissive: c, emissiveIntensity: 0.05 }), x, y, z); o.rotation.order = 'YXZ'; o.rotation.set(tilt, a, roll); o.scale.setScalar(s); return o; };
const bush = (x, y, z, r, n, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4, k = i / n; leaf(x + sin(a) * r * 0.25 * k, y + r * 0.3 * (1 - k), z + cos(a) * r * 0.25 * k, s * span(0.8, 1.2), a, 0.25 + 1.05 * k); } };
const trail = (x, y, z, L, dx = 0, s = 0.8) => { const n = floor(L / 0.62), ph = rnd() * 6; for (let i = 0; i < n; i++) { const t = i / n; leaf(x + dx * t + 0.32 * sin(i * 0.8 + ph), y - L * t, z + 0.25 * cos(i * 1.7), s * (1 - 0.35 * t) * span(0.8, 1.15), span(-0.8, 0.8), 2.6 + span(-0.4, 0.4), (i % 2 ? 1 : -1) * 0.7); } };
// 左窗台：看得最多的一块。书、杯子、花盆
const SILL = WIN[0][1] - 0.25, sz = 1.5;
potOf(-57.6, SILL, sz, 1.25, 2, '#d38a6d'); bush(-57.6, SILL + 1.7, sz, 2.6, 26, 2);
{ const y = pile(-52.6, SILL, sz, 3, 3.3); mug(-52.4, y, sz, '#f3ead8'); }
stand(-49.6, -45.4, SILL, 0.6, 2.7, 0.2, 1.9); potOf(-44, SILL, sz, 0.95, 1.5, '#f0e7d6'); for (let i = 0; i < 16; i++) leaf(-44, SILL + 1.3, sz, span(1.6, 2.7), i * 2.4, 0.12 + 0.05 * i, 0, any(['#8aa58a', '#9db59a', '#7b967c'])); // 一盆尖叶子
lathe(-39.4, SILL, sz, [[0, 0], [0.62, 0], [0.9, 0.7], [0.72, 1.5], [0.36, 2], [0.42, 2.3], [0.3, 2.3], [0.26, 1.9], [0, 0.3]], '#a9bcc0'); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.35 + 0.1 * i, h = 5 - 0.24 * i; cyl(-39.4 + (sin(a) * r) / 2, SILL + 2, sz + (cos(a) * r) / 2, 0.05, 0.05, h - 2, '#8aa06a', [(cos(a) * r) / h, 0, (-sin(a) * r) / h]); add(new SphereGeometry(0.52, 14, 10), any(['#f2d9d0', '#eab7a6', '#fbf2e4', '#e9c98d']), -39.4 + sin(a) * r, SILL + h, sz + cos(a) * r).scale.y = 0.78; }
// 窗框上垂下来的绿萝
box(-38, 13.6, 0.5, 7, 0.5, 3, HONEY); potOf(-34.6, 14.1, 2, 1.4, 2.1, '#efe3cd'); bush(-34.6, 15.8, 2, 2.4, 20, 1.7); for (const [x, L, d] of [[-36.2, 9, -0.6], [-35.4, 12.5, 0.4], [-34.2, 7, 0.6], [-33.4, 10.5, 0.9], [-36.8, 5, -1]]) trail(x, 15.4, 3.2, L, d, 1.05);
// 右窗台
{ const y0 = WIN[1][1] - 0.25; potOf(45, y0, sz, 1.3, 2, '#e8d3b0'); bush(45, y0 + 1.7, sz, 2.8, 26, 2.1); pile(50, y0, sz, 4, 3.2); mug(54, y0, sz, '#a9bba0'); stand(56, 60, y0, 0.6, 2.6, 0.2, 1.9); }

// 墙上的画。颜色都淡，别抢
const frame = (x, y, w, h, paint, c = '#b98a5e') => { box(x - 0.35, y - 0.35, 0.05, w + 0.7, h + 0.7, 0.35, c); box(x, y, 0.3, w, h, 0.14, '#f7efe0'); add(new PlaneGeometry(w * 0.72, h * 0.72), mat('#ffffff', { map: canvas(128, 160, paint) }), x + w / 2, y + h / 2, 0.46); };
const wash = (c) => (g, w, h) => { g.fillStyle = '#f3e8d2'; g.fillRect(0, 0, w, h); c(g, w, h); };
frame(-27.5, 3.2, 7, 9, wash((g) => { g.fillStyle = '#b8c5a2'; g.beginPath(); g.ellipse(64, 140, 90, 50, 0, 0, 7); g.fill(); g.fillStyle = '#e3b48e'; g.beginPath(); g.arc(80, 60, 20, 0, 7); g.fill(); }));
frame(-17.5, 5, 5.4, 5.4, wash((g) => { g.fillStyle = '#c98c74'; for (const [x, y, r] of [[64, 96, 24], [36, 62, 11], [56, 46, 11], [78, 48, 11], [96, 68, 11]]) { g.beginPath(); g.ellipse(x, y, r, r * 1.2, 0, 0, 7); g.fill(); } }), '#d6b78e');
frame(-17.8, -2.4, 6.2, 4.8, wash((g) => { g.fillStyle = '#9fb1b8'; g.fillRect(0, 80, 128, 80); g.fillStyle = '#e9cf9e'; g.beginPath(); g.arc(44, 70, 18, 0, 7); g.fill(); }));
frame(-90, 2.4, 8, 10, wash((g) => { g.fillStyle = '#a9b98f'; g.beginPath(); g.ellipse(64, 90, 30, 52, 0, 0, 7); g.fill(); })); frame(-78.5, 5.5, 6, 6, wash((g) => { g.fillStyle = '#d9a084'; g.beginPath(); g.arc(64, 84, 30, 0, 7); g.fill(); }), '#d6b78e');

const basket2 = (x, y, z, r = 1.9, h = 3) => { for (let i = 0; i < 7; i++) add(new TorusGeometry(r * (0.9 + 0.1 * (i / 6)), 0.26, 8, 36), i % 2 ? '#dcbb8e' : '#d3ae80', x, y + 0.25 + (i * h) / 7, z - 0.2, [PI / 2, 0, 0]).scale.y = 0.75; };
// —— 书架 ——  窝的右边露出来的就是它。浅木头，格子里疏疏朗朗
{ const x = -3.5, w = 30, d = 3.4, c = '#d6ae86', back = '#cda37c'; box(x, FLOOR, 0, w, 25.4, 0.3, back); for (const q of [0, 9.8, 19.8, w - 0.6]) box(x + q, FLOOR, 0, 0.6, 25.4, d, c); const ys = [-9, -3.4, 1.9, 7.1, 11.6, 16.1]; for (const y of ys) box(x, y, 0, w, 0.5, d, c);
  const at = (i, j) => [x + [0.8, 10.6, 20.6][i], ys[j] + 0.5, 0.7];
  for (const [i, j, a, b, h] of [[0, 1, 0, 5.4, 3.6], [0, 2, 4, 8, 3.5], [0, 3, 0, 4.2, 3], [1, 1, 3.2, 8.8, 3.7], [1, 2, 0, 3.6, 3.7], [1, 3, 4.4, 8.8, 3.1], [2, 1, 0, 6, 3.6], [2, 2, 4.4, 8.2, 3.5], [2, 3, 0, 5, 3], [0, 4, 2, 8, 3], [1, 4, 0, 5, 3], [2, 4, 3, 8, 3], [0, 0, 0, 6, 4], [1, 0, 0, 4, 4]]) { const [u, v, z] = at(i, j); stand(u + a, u + b, v, z, h, 0.14, 2.1); }
  const p = (i, j, dx) => { const [u, v] = at(i, j); return [u + dx, v, 1.9]; };
  { const [a, b, z] = p(0, 1, 7); lathe(a, b, z, [[0, 0], [1, 0], [1.2, 0.8], [1.15, 2.1], [0.9, 2.3], [0.85, 2.2], [0, 0.4]], '#ead9bb'); } { const [a, b, z] = p(0, 2, 1.6); potOf(a, b, z, 0.95, 1.4, '#d99a80'); bush(a, b + 1.2, z, 1.7, 18, 1.2); }
  { const [a, b, z] = p(0, 3, 6.8); const y = pile(a, b, z - 0.4, 3, 2.9); add(new SphereGeometry(0.55, 18, 12), '#e6cb95', a, y + 0.5, z - 0.3); } { const [a, b, z] = p(1, 1, 1.5); pile(a, b, z - 0.3, 5, 2.6); } { const [a, b, z] = p(1, 3, 2); lathe(a, b, z, [[0, 0], [0.7, 0], [1.05, 1], [0.6, 2], [0.4, 2.7], [0.5, 2.9], [0.3, 2.9], [0, 0.4]], '#8fa7a4'); }
  basket2(...p(2, 0, 4.4)); basket2(...p(1, 0, 7)); basket2(...p(2, 2, 2.2), 1.5, 2); { const [a, b, z] = p(1, 2, 7); box(a - 1.5, b, z - 0.6, 3, 2.7, 0.3, '#e7d2ae'); box(a - 1.2, b + 0.3, z - 0.3, 2.4, 2.1, 0.06, '#f6efe2'); mug(a - 0.2, b, z + 1, '#d99a80', 0.8); } { const [a, b, z] = p(2, 1, 7.4); lathe(a, b, z, [[0, 0], [0.9, 0], [1.1, 1.2], [0.95, 2.1], [0, 2.1]], '#c9ab7f'); }
  { const [a, b, z] = p(2, 3, 7); potOf(a, b, z, 0.9, 1.3, '#efe3cd'); bush(a, b + 1.1, z, 1.6, 14, 1.1); for (const [q, L] of [[-0.6, 5], [0.4, 7], [0.9, 4]]) trail(a + q, b + 1.3, 3.5, L, q * 0.6, 0.85); } { const [a, b, z] = p(1, 4, 6.8); mug(a, b, z, '#a9bba0', 1.3); } }
// 台灯：书架的一格里，天黑了点上
const LAMP = [3.4 + 0.1, 3.95, 3.1];
// 落地灯，在画和书架中间
const lampAt = [-8.4, 4.6, 3.4]; cyl(lampAt[0], FLOOR, lampAt[2], 1.4, 1.5, 0.35, '#8a6242'); cyl(lampAt[0], FLOOR, lampAt[2], 0.16, 0.16, 13, '#a87a50');
const shadeMat = new MeshLambertMaterial({ color: '#f6e7c9', emissive: '#ffcf8e', emissiveIntensity: 0, side: DoubleSide }); { const s = add(new CylinderGeometry(1.5, 2.6, 3.4, 40, 1, true), shadeMat, lampAt[0], lampAt[1], lampAt[2]); s.castShadow = false; }
// 单人沙发和一只抱枕，在画下面
const sofa = (x, c, c2, pillow) => { add(puffy(11, 9, 2.4, 2.2), c, x, -3.2, 3); add(puffy(11, 3.4, 8, 1), c2, x, -6.4, 6.5); for (const s of [-1, 1]) add(puffy(2.2, 5.4, 8.4, 1), c, x + s * 5.6, -5.6, 6.4); const p = add(puffy(4.4, 4.2, 1.6, 1.1), pillow, x + 1.6, -3, 5, [-0.25, -0.15, 0.22]); p.scale.setScalar(1); };
sofa(-23, '#e6d5b9', '#efe2ca', '#9dab86'); sofa(-84, '#b9c0a5', '#c6ccb3', '#eddcc0');
// 藤筐，毛线和毯子搭在筐边
const basket = (x, z, r, h) => { for (let i = 0; i < 9; i++) add(new TorusGeometry(r * (0.86 + 0.16 * sin((i / 8) * PI)), 0.32, 8, 40), i % 2 ? '#cfa470' : '#c3955f', x, FLOOR + 0.35 + (i * h) / 9, z, [PI / 2, 0, 0]); cyl(x, FLOOR + 0.1, z, r * 0.8, r * 0.8, 0.2, '#b98a58'); };
basket(-66.5, 7, 2.6, 4.6); for (const [a, b, c, r] of [[-67.4, 4.2, 7.4, 1.4], [-65.6, 4.3, 6.4, 1.3], [-66.2, 4.6, 8.2, 1.15]]) add(new SphereGeometry(r, 20, 14), any(['#d99a80', '#e9cf9f', '#a9b98f']), a, FLOOR + b, c); basket(32, 6, 2.8, 5); add(new SphereGeometry(2.2, 20, 14), '#ecdcc0', 32, FLOOR + 5, 6).scale.y = 0.6;
// 离桌子近的一小块地板，只有一层的窝从上面看得见：一块地毯、坐垫、一双拖鞋
rug(-6, 36, 14, 8, '#e9ddc6', '#a3b090', '#cc9780');
{ const q = new Group(); q.position.set(15, FLOOR, 27); q.rotation.y = 0.35; world.add(q); for (const [y, c] of [[0.9, '#c99a86'], [2.3, '#dfd0b4']]) { const g = puffy(7.4, 7.4, 1.7, 1.5); add(g, c, 0, y, 0, [-PI / 2, 0, 0.12 * y], q); } }
for (const [x, z, r] of [[-25.6, 31, 0.3], [-22.7, 32.2, 0.12]]) { const q = new Group(); q.position.set(x, FLOOR, z); q.rotation.y = r; world.add(q); const s = add(new SphereGeometry(1, 20, 12), '#e9dcc4', 0, 0.2, 0, [0, 0, 0], q); s.scale.set(0.95, 0.3, 2.3); const t = add(new SphereGeometry(1, 20, 12), '#c48d76', 0, 0.35, -0.9, [0, 0, 0], q); t.scale.set(1, 0.7, 1.4); }
// 龟背竹似的大盆栽，一左一右
for (const [x, z] of [[-70.5, 4], [70, 4]]) { potOf(x, FLOOR, z, 2.6, 4.6, '#eee2cd'); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 1 + 0.32 * i, h = 13 - 0.55 * i; cyl(x + (sin(a) * r) / 2, FLOOR + 4, z + abs(cos(a) * r) / 2, 0.12, 0.14, h - 4, '#7f9660', [(abs(cos(a)) * r) / h, 0, (-sin(a) * r) / h]); leaf(x + sin(a) * r, FLOOR + h, z + abs(cos(a) * r), 4.2, a * 0.4, 0.9 + 0.03 * i, sin(a) * 0.9); } }

// —— 光 ——
const sunDir = new Vector3(-0.62, 0.62, 1).normalize(); // 从左前方斜进来，和照着窝的那束一个方向
const light = new DirectionalLight('#ffffff', 1), lampLight = new PointLight('#ffffff', 0, 0, 2); scene.add(light, light.target, lampLight); light.castShadow = true; light.shadow.mapSize.setScalar(4096); Object.assign(light.shadow.camera, { left: -140, right: 140, top: 100, bottom: -100, near: 1, far: 460 }); light.shadow.bias = -0.0006; light.shadow.normalBias = 0.05; light.shadow.radius = 1;
lampLight.castShadow = true; lampLight.shadow.mapSize.setScalar(1024); lampLight.shadow.bias = -0.002; lampLight.shadow.normalBias = 0.04;
// 太阳穿过对面那扇窗：几块格子，加一点叶子影。只有打太阳那层时在场
const gobo = new Group(); scene.add(gobo); gobo.visible = false;
{ const D = 60, s = new Shape(); s.moveTo(-400, -200); s.lineTo(400, -200); s.lineTo(400, 200); s.lineTo(-400, 200); s.closePath(); const hole = (x, y, w, h) => { const q = new Shape(); q.moveTo(x, y); q.lineTo(x + w, y); q.lineTo(x + w, y + h); q.lineTo(x, y + h); q.closePath(); s.holes.push(q); };
  // 落在墙上哪儿（y 往下还会淌到地板上），这里直接按墙上的位置开洞，再顺着光挪出去
  for (const [x, y] of [[-33, -7], [2, -6], [-92, -5], [66, -6], [2, -36], [-50, -30]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) hole(x + i * 8.4, y + j * 8.6, 7.6, 7.8);
  const m = new Mesh(new ShapeGeometry(s), new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false })); m.castShadow = true; m.position.copy(sunDir).multiplyScalar(D / sunDir.z); gobo.add(m);
  for (let i = 0; i < 240; i++) { const o = new Mesh(leafShape, m.material), c = any([-26, 9, -84, 73]); o.position.copy(m.position).add(new Vector3(c + span(-9, 9), 8 + span(-5, 6), span(-6, 0))); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.setScalar(span(0.9, 2)); o.castShadow = true; gobo.add(o); } }

// —— 渲染：一遍遍换光的方向、镜头在光圈上的位置，叠起来取平均。影子、墙角的暗、虚化都是真的 ——
export async function bake(W, H, N, APER) {
  const R = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = PCFSoftShadowMap; R.toneMapping = NoToneMapping; R.outputColorSpace = LinearSRGBColorSpace;
  const opt = { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter }, one1 = new WebGLRenderTarget(W, H, { ...opt, samples: 4 }), sum1 = new WebGLRenderTarget(W, H, opt);
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { t: { value: one1.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=min(texture2D(t,u),vec4(6.));}', blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, depthTest: false, depthWrite: false })), qs = new Scene(); qs.add(quad); const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // 平行投影，往下斜着看；光圈上挪一点，前后的东西就错开。焦点在窝那儿，离墙 60
  const wall = new OrthographicCamera(X0, X1, Y1, Y0, 0, 400), TILT = 0.3, FOCUS = 62; wall.matrixAutoUpdate = false;
  const aim = (dx, dy) => { const cam = wall; cam.position.set(0, 0, 200); cam.rotation.set(0, 0, 0); cam.updateMatrix(); cam.updateMatrixWorld(); cam.left = X0; cam.right = X1; cam.top = Y1; cam.bottom = Y0; cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements, kx = dx / FOCUS, ky = dy / FOCUS; // 剪切：屏幕上的 y = y - z·tan(TILT)
    e[8] = (2 / (X1 - X0)) * -(-kx) * 1; e[9] = (2 / (Y1 - Y0)) * (ky - TILT); e[12] += 200 * e[8] + (2 / (X1 - X0)) * dx; e[13] += 200 * e[9] + (2 / (Y1 - Y0)) * dy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; };
  // 往下看地板的那一张：高的东西往远处倒，和窝里的镜头差不多斜
  const FW = 384, FH = 192, one2 = new WebGLRenderTarget(FW, FH, { ...opt, samples: 4 }), sum2 = new WebGLRenderTarget(FW, FH, opt), down = new OrthographicCamera(-1, 1, 1, -1, 0, 400), LEAN = 1.14, UP = 15; down.matrixAutoUpdate = false;
  const look = (dx, dy) => { down.position.set((FX0 + FX1) / 2, 200, (FZ0 + FZ1) / 2); down.rotation.set(-PI / 2, 0, 0); down.updateMatrix(); down.updateMatrixWorld(); const w = FX1 - FX0, h = FZ1 - FZ0; down.left = -w / 2; down.right = w / 2; down.top = h / 2; down.bottom = -h / 2; down.updateProjectionMatrix(); const e = down.projectionMatrix.elements, kx = (2 / w) * (dx / (UP - FLOOR)), ky = (2 / h) * (dy / (UP - FLOOR)), kz = (2 / h) * LEAN; e[8] = kx; e[9] = ky + kz; e[12] += (200 - UP) * kx; e[13] += (200 - UP) * ky + (200 - FLOOR) * kz; };
  const layer = (count, set, flr) => { const one = flr ? one2 : one1, sum = flr ? sum2 : sum1, cam = flr ? down : wall, W = sum.width, H = sum.height, turn = flr ? look : aim; quad.material.uniforms.t.value = one.texture; R.setRenderTarget(sum); R.setClearColor(0, 0); R.clear(); for (let i = 1; i <= count; i++) { const a = halton(i, 2) * PI * 2, r = sqrt(halton(i, 3)) * APER; turn(cos(a) * r, sin(a) * r); set(i, halton); R.setRenderTarget(one); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(sum); R.autoClear = false; R.render(qs, flat); R.autoClear = true; } const buf = new Float32Array(W * H * 4); R.readRenderTargetPixels(sum, 0, 0, W, H, buf); for (let i = 0; i < buf.length; i++) buf[i] /= count; return buf; };
  const from = (d) => { light.position.copy(d).multiplyScalar(200).add(new Vector3((X0 + X1) / 2, 0, 10)); light.target.position.set((X0 + X1) / 2, 0, 10); light.target.updateMatrixWorld(); };
  const out = {}, d = new Vector3(), C = new Color();
  // 天光：从左前方那扇大窗来得多，别处来的是墙和地板反回来的暖色
  const sky = (i, h) => { const z = h(i, 5) ** 0.7, a = h(i, 7) * PI * 2, q = sqrt(1 - z * z); d.set(cos(a) * q, sin(a) * q, z + 0.04).normalize(); from(d); const win = max(0, d.dot(new Vector3(-0.66, 0.38, 0.64))) ** 3; d.y < -0.05 ? C.setRGB(0.62, 0.46, 0.32) : C.setRGB(0.86, 0.79, 0.7); C.multiplyScalar(0.72); C.r += win * 2.5; C.g += win * 2.42; C.b += win * 2.3; light.color.copy(C); light.intensity = 1.75; }; out.sky = layer(N, sky); out.sky2 = layer(N, sky, 1);
  const lit = [...mats.values()].filter((m) => m.emissiveIntensity && m.emissive.getHex()); for (const m of lit) { m.userData.e = m.emissiveIntensity; m.emissiveIntensity = 0; } // 透光的那一点只算在天光里
  gobo.visible = true; const sun = (i, h) => { d.copy(sunDir); d.x += (h(i, 5) - 0.5) * 0.02; d.y += (h(i, 7) - 0.5) * 0.02; from(d.normalize()); light.color.setRGB(1, 1, 1); light.intensity = 3; }; out.sun = layer(Math.ceil(N * 0.6), sun); out.sun2 = layer(Math.ceil(N * 0.6), sun, 1); gobo.visible = false;
  // 夜里：落地灯一团暖光，书架上一点，窗外一点月光
  shadeMat.emissiveIntensity = 0.9; const V = new Vector3();
  const dark = (i, h) => { const k = i % 3; if (k) { light.intensity = 0; light.castShadow = false; lampLight.castShadow = true; V.set(lampAt[0] + (h(i, 5) - 0.5) * 2, lampAt[1] + (h(i, 7) - 0.5) * 2, lampAt[2] + (h(i, 11) - 0.5) * 2); if (h(i, 13) > 0.55) { V.z += 9; V.x += 5; } lampLight.position.copy(V); lampLight.color.setRGB(1, 0.62, 0.32); lampLight.intensity = 190; } else { light.castShadow = true; lampLight.castShadow = false; lampLight.intensity = 0; const z = h(i, 5), a = h(i, 7) * PI * 2, q = sqrt(1 - z * z); d.set(cos(a) * q, sin(a) * q, z + 0.04).normalize(); from(d); light.color.setRGB(0.62, 0.42, 0.27); light.intensity = 0.62; } }; out.night = layer(N, dark); out.night2 = layer(N, dark, 1);
  shadeMat.emissiveIntensity = 0; lampLight.intensity = 0;
  // 玻璃在哪儿：别的全黑，窗洞后面一块白
  const keep = new Map(); world.traverse((o) => { if (o.isMesh) { keep.set(o, o.material); o.material = new MeshBasicMaterial({ color: 0, side: DoubleSide }); } }); const back = new Mesh(new PlaneGeometry(400, 200), new MeshBasicMaterial({ color: 0xffffff })); back.position.z = -4; scene.add(back);
  out.pane = layer(Math.ceil(N / 3), () => {}); scene.remove(back); for (const [o, m] of keep) o.material = m; R.dispose(); return out;
}

// —— 窗外 ——  一小张：绿的、雪天的。虚得厉害，画出光斑就行
export function outside(kind, S) {
  const c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d'), w = S * 2, disc = (x, y, r, f, q = 1) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, r * q, 0, 0, 7); g.fill(); };
  seed = kind === 'snow' ? 77 : 41; const s = g.createLinearGradient(0, 0, 0, w); const [a, b, d] = kind === 'snow' ? ['#e6ecf0', '#eef1f2', '#f6f5f2'] : ['#fbf8e6', '#eef0cf', '#bccb8d']; s.addColorStop(0, a); s.addColorStop(0.5, b); s.addColorStop(1, d); g.fillStyle = s; g.fillRect(0, 0, w, w);
  g.filter = `blur(${S * 0.012}px)`;
  if (kind === 'snow') {
    for (let i = 0; i < 9; i++) disc((i / 8) * w, w * 0.72, w * 0.12, ['#c5d0d3', '#d3dcde', '#b8c6c8'][i % 3], 0.9); disc(w * 0.3, w * 1.02, w * 0.62, '#fbfaf7', 0.4); disc(w * 0.9, w * 1.03, w * 0.5, '#f5f6f6', 0.36);
    for (const [x, y, k] of [[0.16, 0.86, 0.62], [0.42, 0.8, 0.42], [0.63, 0.88, 0.72], [0.9, 0.82, 0.5]]) for (let j = 0; j < 5; j++) { const r = w * k * (0.3 - j * 0.045), yy = w * (y - k * (0.12 + j * 0.17)); g.fillStyle = j % 2 ? '#7f9a8a' : '#6f8d7d'; g.beginPath(); g.moveTo(w * x - r, yy); g.lineTo(w * x, yy - w * k * 0.3); g.lineTo(w * x + r, yy); g.fill(); g.fillStyle = '#fbfbf9'; g.beginPath(); g.moveTo(w * x - r * 0.62, yy - w * k * 0.1); g.lineTo(w * x, yy - w * k * 0.31); g.lineTo(w * x + r * 0.62, yy - w * k * 0.1); g.quadraticCurveTo(w * x, yy - w * k * 0.17, w * x - r * 0.62, yy - w * k * 0.1); g.fill(); }
  } else {
    for (let i = 0; i < 130; i++) { const t = rnd(), x = rnd() * w, y = w * (1.02 - t ** 1.25 * 0.92); disc(x, y, w * span(0.03, 0.085), any(['#8fae63', '#a8c17a', '#7a9c55', '#bccf8e', '#6d8f4c']) + (t > 0.7 ? '99' : 'cc')); }
    for (const x of [0.2, 0.74]) { g.fillStyle = '#7d6a4acc'; g.fillRect(w * x, w * 0.3, w * 0.035, w * 0.8); }
    for (let i = 0; i < 46; i++) disc(rnd() * w, rnd() * w * 0.8, w * span(0.012, 0.04), any(['#fffce9', '#f6f7cf', '#eef3bd']) + 'cc'); for (let i = 0; i < 16; i++) disc(rnd() * w, w * span(0.78, 1), w * 0.02, any(['#f3d3c4', '#fff3e0', '#e9b79f']));
  }
  // 光圈那样的圆片虚化。用浮点数叠，不然一圈圈的
  const a0 = g.getImageData(0, 0, w, w).data, n = 160, o = document.createElement('canvas'); o.width = o.height = S; const q = o.getContext('2d'), im = q.createImageData(S, S), R = w * 0.055, P = Array.from({ length: n }, (_, i) => { const a = i * 2.39996, r = sqrt((i + 0.5) / n) * R; return [Math.round(cos(a) * r), Math.round(sin(a) * r)]; }), cl = (v) => max(0, min(w - 1, v));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = [0, 0, 0]; for (const [dx, dy] of P) { const j = (cl(y * 2 + dy) * w + cl(x * 2 + dx)) * 4; for (let k = 0; k < 3; k++) v[k] += (a0[j + k] / 255) ** 4.4; } const j = (y * S + x) * 4; for (let k = 0; k < 3; k++) im.data[j + k] = 255 * sqrt((v[k] / n) ** 0.5); im.data[j + 3] = 255; } // 亮处在光圈里占得重；存法和别的几行一样，按平方根
  q.putImageData(im, 0, 0); return o;
}
