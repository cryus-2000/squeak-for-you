// 小窝的整套样子：墙、屋顶、地毯、窗帘、灯、挂饰、桌上，每样单独换。名字和价钱在 sim/styles.js。
// 贴图分几帧画好、着色器在后面编好，才从左往右一刷换上去；没换完又点了别的，就接着换成最后点的那个。
// 只有一层的围栏、仓鼠家：墙头搭一溜小瓦檐，檐下挂短帘和灯串，桌上铺布、摆小东西
import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, ExtrudeGeometry, Shape,
  ShapeGeometry, SphereGeometry, Vector2, Vector3,
} from 'three';
import { LOOK, fullLook } from '../sim/styles.js';
import { airy, hangString } from './sway.js';
import { Bits, THING, any, ball, block, cone, pine, ring, rod, spiky, star, stuff, tree, turn } from './bits.js';
import { MOTIF, board, cloth, paint, plaid, put, scales, stitch, weft } from './motif.js';
import { box, tube } from './furniture.js';
import { brew } from './util.js';
import { laneFree } from './plans/car.js';
import { BACK, LV, PITCH, X } from './levels.js';
import { canvas, gingham, plush, reseed, rnd } from './textures.js';

const { PI, sin, cos, abs, max, min, floor, round, ceil, hypot, tan } = Math;
const SLOTS = Object.keys(LOOK).map((key) => ({ key }));

// —— 贴图 ——  全窝共用，用到才画；几个家轮着看，留最近用过的
const kit = new Map(), using = new Set();
const TEX = {
  white: () => canvas(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); }),
  paint,
  soft: () => canvas(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, 'rgba(255,255,255,.5)'); q.addColorStop(0.6, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }),
  disc: () => canvas(64, 64, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 0, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(0.7, 'rgba(255,255,255,.8)'); q.addColorStop(0.86, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }),
  // 墙
  'wall.snow': () => board('#f8ead2', (g, w, h) => { for (let i = 0; i < 4; i++) { put(g, w, h, 'pine', 64 + i * 128, 86, 40, 0, i % 2 ? '#6f8a72' : '#58755f'); put(g, w, h, 'flake', 128 * i, 78, 21, 0.2 * i, '#b9554b'); put(g, w, h, 'heart', 64 + i * 128, 256, 13, 0, '#b9554b'); put(g, w, h, 'flake', 128 * i, 256, 30, 0, '#fffdf8'); put(g, w, h, 'flake', 64 + i * 128, 426, 25, 0.3, '#b9554b'); put(g, w, h, 'star', 128 * i, 430, 11, 0, '#d9b670'); }
    for (const y of [186, 326]) { g.fillStyle = '#b9554b'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 8, y - 4); g.lineTo(x + 16, y + 6); g.lineTo(x + 8, y + 1); g.fill(); } } }),
  'wall.daisy': () => board('#f5d88e', (g, w, h) => { g.fillStyle = 'rgba(255,248,222,.5)'; for (let i = 0; i < 8; i++) g.fillRect(i * 64 + 10, 0, 26, h); for (const [x, y, r, k] of [[74, 82, 34, 0], [240, 58, 25, 1], [402, 110, 33, 0], [160, 214, 28, 1], [330, 244, 36, 0], [480, 250, 24, 1], [60, 316, 30, 0], [228, 392, 33, 1], [408, 408, 28, 0], [96, 470, 23, 1]]) { put(g, w, h, 'sprig', x + r * 0.7, y + r * 1.25, r * 0.85, k ? 0.5 : -0.4, '#94a97e'); put(g, w, h, 'daisy', x, y, r, k); } }),
  'wall.berry': () => board('#ffe6d2', (g, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + (j % 2) * 64 + 32, y = j * 128 + 60; if ((i + j) % 3 === 1) { put(g, w, h, 'daisy', x, y, 22, i, '#fffdf8', '#edbd58', 6); } else put(g, w, h, 'berry', x, y, 30, 0.35 * sin(i * 3 + j * 5), (i + j) % 2 ? '#d3686a' : '#c9595a'); put(g, w, h, 'dot', x + 64, y - 8, 5, 0, '#e9aea3'); put(g, w, h, 'dot', x + 58, y + 52, 3.5, 0, '#a9bb90'); } }),
  'wall.cloud': () => board('#b3cbe0', (g, w, h) => { for (const [x, y, r] of [[92, 72, 52], [342, 122, 64], [160, 250, 44], [452, 296, 50], [70, 418, 60], [300, 424, 46]]) put(g, w, h, 'cloud', x, y, r); for (const [x, y, r] of [[216, 56, 11], [488, 40, 9], [36, 190, 9], [272, 210, 12], [420, 206, 8], [214, 336, 9], [368, 352, 12], [186, 478, 10], [430, 474, 11], [18, 304, 11]]) put(g, w, h, 'star', x, y, r, x, '#f6e7b4'); }),
  'wall.acorn': () => board('#ebd3a2', (g, w, h) => { for (const [k, x, y, r, a, c] of [['leaf', 70, 76, 40, 0.5, '#c1713e'], ['acorn', 196, 60, 24, -0.3], ['shroom', 320, 90, 34, 0.05], ['leaf', 446, 70, 34, -0.6, '#98994f'], ['sprig', 134, 176, 30, 0.7, '#7f8a55'], ['leaf', 254, 214, 38, 2.4, '#d0963f'], ['acorn', 392, 214, 27, 0.4], ['shroom', 40, 256, 29, -0.1, '#a96a40'], ['leaf', 150, 326, 37, -0.4, '#a85a36'], ['sprig', 318, 326, 30, -0.7, '#7f8a55'], ['leaf', 466, 344, 40, 1, '#c1713e'], ['acorn', 62, 436, 26, 0.2], ['shroom', 226, 440, 33, 0.08], ['leaf', 372, 452, 36, -1.1, '#98994f']]) put(g, w, h, k, x, y, r, a, ...(c ? [c] : [])); }),
  // 瓦
  'roof.snow': () => scales(['#a8483f', '#b3534a', '#9d413a', '#ad4d44'], '#6e2a26'), 'roof.daisy': () => scales(['#90a67d', '#9db28a', '#869d74', '#a7b994'], '#5f7352'), 'roof.berry': () => scales(['#d77f82', '#e09593', '#cf7378', '#e7a7a0'], '#9c4a50'),
  'roof.cloud': () => scales(['#6f8bab', '#7d98b5', '#6480a0', '#8aa3bd'], '#41587a'), 'roof.acorn': () => scales(['#94583a', '#a5673f', '#875035', '#b0764a'], '#57301f'),
  // 楼上铺的布。一格 3 个单位见方
  'felt.snow': () => plushy('#a3b196', (g, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) MOTIF.flake(g, i * 128 + (j % 2) * 64 + 32, j * 128 + 64, (i + j) % 2 ? 22 : 15, i, (i + j) % 2 ? '#fffdf8' : '#b9554b'); }), 'loft.snow': () => plaid('#b9514a', [[0, 0.3, '#7f2f2d', 0.4], [0.42, 0.05, '#f7ead6', 0.75], [0.52, 0.16, '#4f6b55', 0.6], [0.74, 0.03, '#f0d9a0', 0.7]]),
  'felt.daisy': () => plushy('#adbd8c', (g) => { for (const [x, y, r] of [[90, 90, 30], [330, 60, 22], [220, 230, 33], [450, 250, 26], [80, 370, 25], [340, 420, 32]]) MOTIF.daisy(g, x, y, r, x); }), 'loft.daisy': () => gingham('#f8ecc6', '#dfa52e'),
  'felt.berry': () => plushy('#dd9d97', (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) MOTIF.dot(g, i * 64 + (j % 2) * 32 + 16, j * 64 + 32, 8, 0, '#fff6ee'); }), 'loft.berry': () => gingham('#fff6ec', '#d2686a'),
  'felt.cloud': () => plushy('#a3bad0', (g) => { for (const [x, y, r] of [[100, 100, 44], [360, 170, 56], [180, 330, 50], [420, 430, 42]]) MOTIF.cloud(g, x, y, r, 0, '#fffefa', 'rgba(110,140,170,.35)'); }), 'loft.cloud': () => gingham('#f3f3ee', '#86a3c2'),
  'felt.acorn': () => plushy('#989a66', (g) => { for (const [x, y, r, c] of [[90, 100, 34, '#b8683a'], [330, 80, 28, '#cf9a48'], [210, 260, 32, '#96824a'], [440, 280, 34, '#b8683a'], [90, 420, 28, '#cf9a48'], [350, 440, 32, '#a85a36']]) MOTIF.leaf(g, x, y, r, x, c); }), 'loft.acorn': () => plaid('#d99b56', [[0, 0.26, '#8a4a2a', 0.45], [0.4, 0.05, '#fbe9c6', 0.7], [0.54, 0.2, '#6f7443', 0.5], [0.82, 0.03, '#5a2f1c', 0.6]]),
  // 窗帘。一格 .5 宽、.6 高
  'drape.snow': () => cloth('#b04a43', (g, w) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { put(g, w, w, 'flake', 64 + i * 128, 40 + j * 128, 26, 0, '#fdf4e6'); put(g, w, w, 'dot', i * 128, 104 + j * 128, 8, 0, '#fdf4e6'); } }), 'drape.daisy': () => cloth('#e9bf5f', (g, w) => { for (const [x, y] of [[60, 60], [190, 120], [70, 200]]) { put(g, w, w, 'sprig', x + 20, y + 30, 24, -0.5); put(g, w, w, 'daisy', x, y, 32, x, '#fffaf0', '#c98f38'); } }),
  'drape.berry': () => gingham('#fff6ec', '#cf5d5f'), 'drape.cloud': () => cloth('#6f8db2', (g, w) => { for (const [x, y, r] of [[50, 50, 24], [180, 90, 17], [90, 170, 20], [214, 214, 24]]) put(g, w, w, 'star', x, y, r, x, x % 20 ? '#f7f1df' : '#f0cf80'); }), 'drape.acorn': () => plaid('#cf8e4e', [[0, 0.28, '#7d4226', 0.45], [0.44, 0.06, '#fbe9c6', 0.7], [0.6, 0.2, '#6f7443', 0.5]]),
  // 灯罩：透光的，图案颜色浅
  'shade.snow': () => lamp('#fff1d2', (g, w) => { g.fillStyle = 'rgba(200,120,70,.25)'; g.fillRect(0, 0, w, 3); }), 'shade.daisy': () => lamp('#fff3cf', (g, w) => { for (let i = 0; i < 10; i++) { g.strokeStyle = 'rgba(214,160,60,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * 25.6, 0); g.lineTo(i * 25.6, w); g.stroke(); } }), 'shade.berry': () => lamp('#ffeccf', (g, w) => { g.fillStyle = 'rgba(222,112,88,.45)'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 16, w); for (let i = 0; i < 3; i++) g.fillRect(0, i * 85 + 10, w, 42); }),
  'shade.cloud': () => lamp('#ffeab4', (g, w) => { for (const [x, y, r] of [[40, 60, 20], [130, 110, 27], [215, 70, 16], [80, 190, 18], [200, 200, 24]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(214,166,90,.55)'); q.addColorStop(0.8, 'rgba(214,166,90,.4)'); q.addColorStop(1, 'rgba(214,166,90,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }), 'shade.acorn': () => lamp('#f6b765', (g, w) => { for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(150,80,30,${0.08 + 0.1 * (i % 2)})`; g.fillRect(i * 16, 0, 6, w); } }),
  // 桌布。一格 4 个单位
  'table.snow': () => cloth('#4c6853', (g, w) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = (i + (j % 2) * 0.5 + 0.25) * (w / 3), y = (j + 0.5) * (w / 3); put(g, w, w, (i + j) % 3 ? 'flake' : 'star', x, y, (i + j) % 3 ? 30 : 14, i, (i + j) % 3 ? 'rgba(244,236,220,.8)' : '#d8b978'); } }, 512), 'table.daisy': () => gingham('#eff0d8', '#7f9c62'),
  'table.berry': () => cloth('#f6e6cf', (g, w) => { for (const [x, y, r, k] of [[90, 100, 34, 1], [340, 70, 27, 0], [220, 260, 36, 1], [452, 300, 32, 1], [84, 400, 27, 0], [330, 440, 34, 1]]) k ? (put(g, w, w, 'sprig', x + 26, y - 18, 26, 0.9, '#a3b58a'), put(g, w, w, 'berry', x, y, r, 0.3 * sin(x))) : put(g, w, w, 'daisy', x, y, r, 0, '#fff', '#edbd58', 6); }, 512),
  'table.cloud': () => cloth('#5d7694', (g, w) => { for (const [x, y, r] of [[60, 80, 14], [220, 40, 9], [390, 110, 16], [130, 210, 10], [300, 240, 14], [470, 260, 9], [70, 350, 12], [240, 400, 17], [420, 420, 12]]) put(g, w, w, 'star', x, y, r, x, '#f1e4bd'); for (let i = 0; i < 30; i++) put(g, w, w, 'dot', (i * 197) % 512, (i * 311) % 512, 2.4, 0, 'rgba(240,240,230,.7)'); }, 512),
  'table.acorn': () => plaid('#a9623a', [[0, 0.24, '#5f2f1d', 0.4], [0.32, 0.03, '#f3dcae', 0.6], [0.44, 0.2, '#68703f', 0.55], [0.7, 0.03, '#f3dcae', 0.6], [0.8, 0.12, '#d99a4e', 0.45]], 512),
  // 圆毯
  'rug.snow': () => rug('snow', '#f0e6d6', '#b04a43', (g) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; MOTIF.heart(g, 256 + cos(a) * 168, 256 + sin(a) * 168, 15, a + PI / 2, '#b9554b'); } g.strokeStyle = '#58755f'; g.lineWidth = 7; g.beginPath(); g.arc(256, 256, 134, 0, 7); g.stroke(); MOTIF.flake(g, 256, 256, 104, 0, '#b04a43'); }), 'rug.daisy': () => rug('daisy', '#fdf8e9', '#a7b98d', (g) => { g.fillStyle = 'rgba(150,140,90,.25)'; for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * PI * 2; g.beginPath(); g.ellipse(256 + cos(a) * 118, 256 + sin(a) * 118, 88, 4, a, 0, 7); g.fill(); } g.fillStyle = '#e8b94e'; g.beginPath(); g.arc(256, 256, 58, 0, 7); g.fill(); for (let i = 0; i < 40; i++) MOTIF.dot(g, 256 + cos(i * 2.4) * 8.4 * Math.sqrt(i), 256 + sin(i * 2.4) * 8.4 * Math.sqrt(i), 3, 0, '#cf952f'); }),
  'rug.berry': () => rug('berry', '#d5686a', '#fbeee0', (g) => { for (let i = 0; i < 30; i++) { const x = 256 + (((i * 83) % 260) - 130), y = 130 + ((i * 131) % 290); g.fillStyle = '#fbe3a8'; g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, 5, 9, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#8fa874'; for (let i = -3; i <= 3; i++) { g.save(); g.translate(256 + i * 26, 116 + abs(i) * 5); g.rotate(-i * 0.42); g.beginPath(); g.ellipse(0, 10, 18, 52, 0, 0, 7); g.fill(); g.restore(); } }), 'rug.cloud': () => rug('cloud', '#fbfaf4', '#8ba6c3', (g) => { for (const [x, y, r] of [[150, 270, 17], [370, 250, 21], [258, 180, 15], [300, 330, 14]]) MOTIF.star(g, x, y, r, x, '#efd28a'); }),
  'rug.acorn': () => rug('acorn', '#c9823f', '#7a4527', (g) => { const c = ['#8b4f2c', '#e3c48c', '#7d814c', '#c1713e', '#e3c48c', '#a85a36']; for (let r = 0; r < 6; r++) { const b = 138 - r * 21, a = b + 90 - r * 3; g.fillStyle = c[r]; g.beginPath(); g.ellipse(256, 256, a, b, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,30,15,.3)'; g.lineWidth = 2.4; for (let i = 0; i < 90 - r * 9; i++) { const t = (i / (90 - r * 9)) * PI * 2; g.beginPath(); g.moveTo(256 + cos(t) * (a - 1), 256 + sin(t) * (b - 1)); g.lineTo(256 + cos(t + 0.06) * (a - 20), 256 + sin(t + 0.06) * (b - 20)); g.stroke(); } } MOTIF.leaf(g, 256, 256, 44, 1.2, '#b8683a'); }),
};
let nap; const plushy = (base, draw) => { const c = (nap ||= plush('#ffffff', [1, 1]).image); return canvas(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); draw(g, w, h); g.globalAlpha = 0.8; g.globalCompositeOperation = 'multiply'; g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }); };
const lamp = (base, draw) => canvas(256, 256, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); draw(g, w); });
// 毯子的外形：几个圆拼成一团，从中间往外看不打折。[x, y, r]，外面大约到 1
const RUG = {
  snow: [[0, 0, 1]], acorn: [[-0.36, 0, 0.62], [-0.18, 0, 0.64], [0, 0, 0.65], [0.18, 0, 0.64], [0.36, 0, 0.62]], daisy: Array.from({ length: 10 }, (_, i) => [cos((i / 10) * PI * 2) * 0.7, sin((i / 10) * PI * 2) * 0.7, 0.29]).concat([[0, 0, 0.78]]),
  berry: [[-0.4, 0.42, 0.5], [0.4, 0.42, 0.5], [0, 0.1, 0.66], [0, -0.4, 0.44], [0, -0.66, 0.28]], cloud: [[-0.62, -0.1, 0.36], [-0.15, 0.2, 0.52], [0.38, 0.1, 0.46], [0.72, -0.14, 0.28], [0.05, -0.18, 0.44]],
};
const edgeAt = (list, a) => { let out = 0; const c = cos(a), s = sin(a); for (const [x, y, r] of list) { const b = x * c + y * s, d = b * b - (x * x + y * y - r * r); if (d > 0) out = max(out, b + Math.sqrt(d)); } return out; };
const rug = (key, base, edge, draw) => canvas(512, 512, (g, w) => {
  const blob = (c, less) => { g.fillStyle = c; for (const [x, y, r] of RUG[key]) { g.beginPath(); g.arc(256 + x * 250, 256 - y * 250, max(1, r * 250 - less), 0, 7); g.fill(); } };
  g.fillStyle = edge; g.fillRect(0, 0, w, w); blob(base, 20); draw(g);
  const ringPts = Array.from({ length: 181 }, (_, i) => { const a = (i / 180) * PI * 2, r = edgeAt(RUG[key], a) * 250 - 11; return [256 + cos(a) * r, 256 - sin(a) * r]; }); stitch(g, ringPts, 'rgba(255,250,238,.85)', 3.4, 12, 9); if (edge === '#fbeee0') stitch(g, ringPts, '#c9595a', 3.4, 12, 9); weft(g, w, w, 0.07, 4);
});
function tex(id) { let t = kit.get(id); if (!t) { reseed(id.length * 7919 + id.charCodeAt(id.length - 1) * 131); t = TEX[id](); t.repeat.set(1, 1); t.userData.id = id; } else kit.delete(id); kit.set(id, t); return t; }
function trim() { const held = new Set([...using].flatMap((f) => f())); for (const [id, t] of kit) { if (kit.size <= 20) return; if (!held.has(id)) { t.dispose(); kit.delete(id); } } }

// —— 会换色的料子 ——  底下留着旧花样，刷子从左往右过去才露出新的
export function dyed(o, map, rep = [1, 1], tint = '#ffffff') {
  const m = new MeshStandardMaterial({ roughness: 0.8, ...o, map }); map.repeat.set(1, 1); const a = { map, rep, tint };
  const u = { dMap: { value: map }, dRep: { value: new Vector2(...rep) }, dRep0: { value: new Vector2(...rep) }, dTint: { value: new Color(tint) }, dTint0: { value: new Color(tint) }, dWipe: { value: 1 }, dSpan: { value: new Vector2(-9, 10) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vDye;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDye = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D dMap; uniform vec2 dRep, dRep0, dSpan; uniform vec3 dTint, dTint0; uniform float dWipe; varying vec3 vDye;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 dyeNew = texture2D(map, vMapUv * dRep); dyeNew.rgb *= dTint;
if (dWipe < 1.) { vec3 dyeOld = texture2D(dMap, vMapUv * dRep0).rgb * dTint0; float e = (vDye.x - dSpan.x) / (dSpan.y - dSpan.x) + .025 * sin(vDye.y * 5. + vDye.z * 3.) + .012 * sin(vDye.y * 23.); dyeNew.rgb = mix(dyeOld, dyeNew.rgb, smoothstep(e - .05, e + .05, dWipe * 1.2 - .1)); }
diffuseColor *= dyeNew;`);
  };
  m.customProgramCacheKey = () => 'dye'; m.userData.dye = { u, plain: a, now: a, emit: !!o.emissiveMap };
  return m;
}
const paintOn = (m, to, wipe) => { // to 空的就是缺省。wipe：先留着旧的
  const d = m.userData.dye, { u } = d, n = to || d.plain; if (n === d.now) { u.dMap.value = n.map; u.dRep0.value.set(...n.rep); u.dTint0.value.set(n.tint); return; }
  const old = wipe ? d.now : n; u.dMap.value = old.map; u.dRep0.value.set(...old.rep); u.dTint0.value.set(old.tint); m.map = n.map; if (d.emit) m.emissiveMap = n.map; u.dRep.value.set(...n.rep); u.dTint.value.set(n.tint); d.now = n;
};

// 每种料子在每套里用哪张贴图、铺多密、染什么色。没写的就是缺省
const TRIM = { snow: '#b98656', daisy: '#dcbd92', berry: '#dcae82', cloud: '#e0c7a6', acorn: '#a06c43' }, SLAB = { snow: '#c99a69', daisy: '#d6b48a', berry: '#e6bd94', cloud: '#d6bd9e', acorn: '#b88452' };
const REP = { felt: [5, 2], loft: [15, 6] };
const SKIN = {
  wall: (k) => ['wall.' + k, [1, 1]], slab: (k) => ['paint', [1, 1], SLAB[k]], post: (k) => ['paint', [1, 1], TRIM[k]], frame: (k) => ['paint', [4, 1], TRIM[k]],
  roof: (k) => ['roof.' + k, [0.714, 3.545]], felt: (k) => ['felt.' + k, REP.felt], loft: (k) => ['loft.' + k, k === 'snow' || k === 'acorn' ? [6, 2.4] : REP.loft],
  drape: (k) => ['drape.' + k, k === 'berry' ? [4, 5] : k === 'acorn' ? [1.4, 3] : [1.1, 2.6]], shade: (k) => ['shade.' + k, [1, 1]],
};
const SLOT = { wall: 'wall', slab: 'wall', post: 'wall', frame: 'wall', roof: 'roof', felt: 'floor', loft: 'floor', drape: 'curtain', shade: 'light' };

// 灯：罩子的外形（大小和原来的圆纸灯差不多）、灯串的颜色和外形
const lath = (pts, n = 24) => new LatheGeometry(pts.map((p) => new Vector2(...p)), n);
const SHADE = {
  oak: () => { const g = new SphereGeometry(0.27, 22, 16); g.scale(1, 0.84, 1); return g; },
  snow: () => { const g = spiky().clone(); g.scale(1.05, 1.05, 1.05); return g; },
  daisy: () => { const g = lath([[0.05, 0.22], [0.15, 0.2], [0.24, 0.08], [0.27, -0.08], [0.36, -0.24], [0.33, -0.23], [0.25, -0.08], [0.2, 0.06], [0.04, 0.17]], 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.13 * cos(a * 6) * max(0, min(1, (0.05 - y) / 0.28)); p.setXYZ(i, p.getX(i) * k, y - 0.05 * cos(a * 6) * max(0, -y / 0.24), p.getZ(i) * k); } g.computeVertexNormals(); return g; },
  berry: () => lath([[0.17, 0.2], [0.2, 0.2], [0.36, -0.2], [0.38, -0.24], [0.34, -0.22], [0.17, 0.18]], 28),
  cloud: () => new SphereGeometry(0.29, 26, 18),
  acorn: () => lath([[0, -0.34], [0.04, -0.31], [0.17, -0.24], [0.27, -0.06], [0.28, 0.05], [0.33, 0.06], [0.33, 0.12], [0.2, 0.24], [0, 0.28]], 24),
};
const GLOW = { oak: ['#ffd9a0'], snow: ['#ffb45c', '#e8604e', '#8cc480', '#ffd98a', '#7fb0dc'], daisy: ['#ffe49a', '#fff2cc'], berry: ['#ffb0a0', '#ffe3bd'], cloud: ['#ffe9ad', '#dbe8ff'], acorn: ['#ffb766', '#ff9a4e'] };
const BULB = { oak: () => new SphereGeometry(0.075, 10, 8), snow: () => { const g = new SphereGeometry(0.075, 10, 8); g.scale(1, 1.45, 1); return g; }, daisy: () => { const g = star(6, 0.6).clone(); g.scale(0.115, 0.115, 0.09); return g; }, berry: () => new SphereGeometry(0.1, 12, 8), cloud: () => { const g = star(5, 0.52).clone(); g.scale(0.135, 0.135, 0.11); return g; }, acorn: () => { const g = lath([[0, -0.12], [0.075, -0.06], [0.1, 0.02], [0.085, 0.08], [0.03, 0.12]], 12); return g; } };

// —— 挂饰 ——  沿 at(t) 挂一串，total 多长
const LINE = { snow: '#5b4a35', daisy: '#8ea377', berry: '#c98d78', cloud: '#e6dcc6', acorn: '#7d5a38' };
function string(b, key, at, L, big = 1, low = false) {
  const n = max(3, round(L / (0.52 * big))), each = (f) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; f(i, ...at(t)); } }, K = 0.92 * big;
  if (key !== 'snow') b.tube(Array.from({ length: n * 2 + 1 }, (_, i) => at(i / (n * 2))), 0.014, LINE[key], n * 5, 5);
  if (key === 'daisy') each((i, x, y, z) => { b.push(x, y - 0.02, z + 0.04, [0, 0, i], K); if (i % 2) for (const a of [0.9, -2.2]) { b.push(0, 0, 0, [0, 0, a]); THING.leaf(b, 0.13, a > 0 ? '#8ea377' : '#a3b58c'); b.pop(); } else THING.daisy(b, 0.21 + 0.025 * (i % 4), i % 4 ? '#fffaf0' : '#f6dc84', i % 4 ? '#e3ab3c' : '#b97f34'); b.pop(); });
  else if (key === 'berry') each((i, x, y, z) => { b.push(x, y - 0.19 * K, z + 0.05, [0, i, 0.12 * sin(i * 2)], K); if (i % 3 === 2) { b.push(0, 0.1, 0, [0, -i, 0]); THING.daisy(b, 0.16, '#fff8ef', '#e9b64c', 6); b.pop(); } else THING.berry(b, 0.18, i % 3 ? '#d26062' : '#c44c4e'); b.pop(); });
  else if (key === 'cloud') each((i, x, y, z) => { const d = 0.1 + 0.1 * (i % 2); b.add(rod(4), '#e6dcc6', [x, y - d / 2, z], [0, 0, 0], [0.006, d, 0.006]); b.push(x, y - d - 0.12, z + 0.03, [0, 0, 0.1 * sin(i * 3)], K); if (i % 4 === 0) THING.cloud(b, 0.26); else if (i % 4 === 2) THING.moon(b, 0.16); else THING.star(b, 0.12, i % 4 === 1 ? '#f0d28a' : '#9db6d0'); b.pop(); });
  else if (key === 'acorn') each((i, x, y, z) => { b.push(x, y - 0.14, z + 0.05, [0, 0, [0.5, -0.2, 2.6, 0.1][i % 4]], K); if (i % 2 === 0) THING.oak(b, 0.23, ['#c1713e', '#d39c48', '#a85a36', '#92914e'][(i / 2) % 4]); else if (i % 4 === 1) THING.acorn(b, 0.14); else { b.push(0, 0, 0, [0, 0, 0]); THING.shroom(b, 0.17); b.pop(); } b.pop(); });
  else if (key === 'snow') {
    pine(b, at, L, { r: 0.17 * big, step: 0.05 * big }); const red = '#b8403a';
    for (let i = 0; i < n * 2; i++) { const [x, y, z] = at((i + 0.5) / (n * 2)); if (i % 2) for (const [u, v] of [[-0.05, 0], [0.05, 0.02], [0, -0.07]]) b.as('glaze', () => b.add(ball(8, 6), red, [x + u, y + v, z + 0.12], [0, 0, 0], 0.045)); else if (i % 4 === 0) { b.push(x, y - 0.17, z + 0.09); THING.bauble(b, 0.085 * big, i % 8 ? '#d9b463' : red); b.pop(); } }
    if (!low) for (const t of [0.17, 0.5, 0.83]) { const [x, y, z] = at(t), c = t === 0.5 ? '#54705a' : '#b04a43'; b.add(rod(4), '#5b4a35', [x, y - 0.12, z + 0.06], [0, 0, 0], [0.01, 0.24, 0.01]); b.push(x, y - 0.5, z + 0.1, [0, 0, 0.1 * sin(t * 20)]); THING.sock(b, 0.3, c); b.pop(); }
  }
}
// 原来的三角小旗
function flags(to, cloths, at, k) {
  const f = new Shape(); f.moveTo(-0.2, 0); f.lineTo(0.2, 0); f.lineTo(0, -0.42); const g = new Group(), bins = [[], [], [], []]; for (let i = 0; i < k; i++) bins[i % 4].push(at((i + 0.5) / k));
  bins.forEach((L, i) => { if (!L.length) return; const s = new ShapeGeometry(f), P = [], N = [], U = [], I = []; for (const [x, y, z] of L) { const o = P.length / 3; for (let q = 0; q < s.attributes.position.count; q++) { P.push(s.attributes.position.getX(q) + x, s.attributes.position.getY(q) + y, z); N.push(0, 0, 1); U.push(s.attributes.uv.getX(q), s.attributes.uv.getY(q)); } for (const q of s.index.array) I.push(q + o); } s.dispose(); g.add(mesh(P, N, U, I, cloths[i], false)); });
  to.add(g); return g;
}
const mesh = (P, N, U, I, mat, cast = true) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setIndex(I); if (!N) g.computeVertexNormals(); const m = new Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m; };

// —— 屋脊上的小装饰、积雪 ——
function finial(b, key) { const pole = (h, c = '#c9a26a') => b.add(rod(8), c, [0, h / 2, 0], [0, 0, 0], [0.035, h, 0.035]);
  if (key === 'snow') { pole(0.3, '#d6b25e'); b.push(0, 0.55, 0); THING.star(b, 0.34, '#e9c46c'); b.pop(); } else if (key === 'daisy') { pole(0.34, '#8ea377'); b.push(0, 0.56, 0.02); THING.daisy(b, 0.36); b.pop(); } else if (key === 'berry') { pole(0.12, '#b98a5c'); b.push(0, 0.42, 0); THING.berry(b, 0.32); b.pop(); } else if (key === 'cloud') { pole(0.24, '#d8c9a6'); b.push(0.05, 0.52, 0, [0, 0, 0.15]); THING.moon(b, 0.32); b.pop(); } else { b.push(0, 0.42, 0); THING.acorn(b, 0.36); b.pop(); } }
// 一片厚厚的雪：w 宽，h 从脊往下多长，下沿起伏。平躺在 xy 平面，厚度往 +z
function drift(w, h, wave = 0.16, thick = 0.1, seed = 0) {
  const s = new Shape(), n = round(w / 0.1), low = (t) => h + wave * (1.5 * abs(sin(t * w * 1.7 + seed)) ** 0.7 + 0.9 * sin(t * w * 0.8 + seed * 2) - 0.6); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); for (let i = 0; i <= n; i++) s.lineTo(w / 2 - (i / n) * w, low(1 - i / n)); s.closePath();
  return new ExtrudeGeometry(s, { depth: thick, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 });
}
// 铺满一面屋顶的雪：w 宽，h 从脊到檐多长。面上微微起伏，四边圆圆地包下去，檐口厚薄不齐、垂出去一点。摆法和 drift 一样
function snowfall(w, h, seed = 0) {
  const NX = 64, NY = 30, P = [], U = [], I = [], hum = (x, y) => sin(x * 1.1 + seed) * sin(y * 0.9 + seed * 2) + 0.55 * sin(x * 2.3 + y * 1.3 + seed) + 0.3 * sin(x * 4.1 - y * 2.7), round1 = (d, r) => Math.sqrt(max(0, 1 - (1 - min(1, d / r)) ** 2));
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const x = (i / NX - 0.5) * w, v = 1 - (1 - j / NY) ** 1.5, lip = h + 0.16 + 0.07 * sin(x * 1.7 + seed) + 0.09 * max(0, sin(x * 2.9 + seed * 3)), y = v * lip, side = round1(w / 2 - abs(x), 0.2), end = round1(lip - y, 0.26);
    P.push(x, y, -0.1 + (0.27 + 0.045 * hum(x, y) + 0.05 * v) * min(side, end)); U.push(i / NX, v); if (i < NX && j < NY) { const a = j * (NX + 1) + i; I.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
  }
  return mesh(P, null, U, I, null).geometry;
}
const SNOW = '#fbfaf8';

// —— 桌上的一组小东西 ——  立在原点，高的在后。大约占 3.4 × 3
const SET = {
  snow(b, lite) {
    tree(b, 4.4, lite); b.add(turn('tub', [[0, 0], [0.52, 0], [0.56, 0.06], [0.68, 0.62], [0.72, 0.68], [0.66, 0.7], [0.6, 0.6], [0, 0.58]], 20), '#a9764c', [0, 0, 0], [0, 0, 0], 1); b.add(ring(0.12, 6, 28), '#b04a43', [0, 0.42, 0], [PI / 2, 0, 0], [0.64, 0.64, 0.7]);
    const deco = 34; for (let i = 0; i < deco; i++) { const t = 0.05 + 0.84 * (i / deco), a = i * 2.4 + 0.4, y = 4.4 * (0.2 + 0.72 * t), r = 4.4 * 0.36 * (1 - t) ** 0.85 * 0.9 + 0.1; b.push(cos(a) * r, y - 0.18, sin(a) * r, [0, PI / 2 - a, 0]); if (i % 3 === 0) THING.bauble(b, 0.13, ['#b9443e', '#d9b463', '#f0e6d2'][(i / 3) % 3 | 0]); else if (i % 3 === 1) b.as('lit', () => b.add(ball(8, 6), ['#ffcf7a', '#ff9a6a', '#ffe6b0'][i % 4 % 3], [0, 0.1, 0.03], [0, 0, 0], [0.055, 0.085, 0.055], 0)); else i % 2 ? THING.star(b, 0.13, '#f3e2b8') : THING.berry && b.add(block(0.2, 0.2, 0.06, 0.02), '#d99a6c', [0, 0, 0], [0, 0, 0.5]); b.pop(); }
    b.push(0, 4.62, 0); THING.star(b, 0.34, '#ecc768'); b.pop();
    for (const [x, z, r, ...g] of [[1.35, 0.75, 0.3, 1.1, 0.75, 0.95, '#b5463f', '#f3e4c4'], [-1.15, 1.15, -0.4, 0.85, 0.55, 0.85, '#f1e5cf', '#b5463f'], [0.35, 1.65, 0.15, 0.62, 0.42, 0.7, '#58755f', '#e8cb86']]) { b.push(x, 0, z, [0, r, 0]); THING.gift(b, ...g); b.pop(); }
    b.push(-0.35, 0.05, 1.75, [PI / 2, 0, 0.7]); THING.cane(b, 0.5); b.pop(); b.push(1.95, 0, 1.6, [0, 0, 0.3]); THING.cone(b, 0.24); b.pop();
  },
  daisy(b) {
    b.as('glaze', () => { b.add(turn('jug', [[0, 0], [0.62, 0], [0.74, 0.2], [0.78, 0.7], [0.6, 1.25], [0.5, 1.5], [0.58, 1.72], [0.54, 1.72], [0.44, 1.5], [0, 1.4]], 28), '#dfe6d2'); b.add(ring(0.16, 8, 20), '#dfe6d2', [0.8, 0.95, 0], [0, 0, 0], [0.34, 0.42, 0.34]); b.add(ring(0.06, 6, 30), '#8fa678', [0, 0.22, 0], [PI / 2, 0, 0], [0.745, 0.745, 0.6]); });
    for (let i = 0; i < 17; i++) { const a = i * 2.4, q = 0.14 + 0.72 * Math.sqrt(i / 17), h = 3 - 0.9 * q + 0.22 * sin(i * 5), x = cos(a) * q * 1.15, z = sin(a) * q * 0.95; b.tube([[x * 0.2, 1.4, z * 0.2], [x * 0.55, 2, z * 0.55], [x, h, z]], 0.022, '#8aa070', 8, 5); b.push(x, h, z, [-0.55 + 0.6 * z, 0.75 * x + 0.3, i]); THING.daisy(b, 0.3 + 0.05 * (i % 3), i % 5 ? '#fffbf2' : '#f8e094'); b.pop(); if (i % 2) { b.push(x * 0.7, 1.75 + 0.2 * (i % 3), z * 0.7, [0.3 * z, 0, -x * 1.6]); THING.leaf(b, 0.26, i % 4 > 1 ? '#8ea377' : '#a3b58c'); b.pop(); } }
    for (const [x, z, r] of [[1.35, 0.95, 0.4], [1.8, 0.3, 1.7], [-1.25, 1, 2.2]]) { b.push(x, 0.06, z, [-PI / 2, 0, r]); THING.daisy(b, 0.24); b.pop(); }
    b.push(1.3, 0, 1.5, [0, -0.4, 0]); b.as('glaze', () => { b.add(turn('cup', [[0, 0.04], [0.3, 0.02], [0.42, 0.16], [0.48, 0.5], [0.44, 0.5], [0.38, 0.2], [0, 0.16]], 24), '#f3cf73'); b.add(ring(0.2, 8, 16), '#f3cf73', [0.5, 0.28, 0], [0, 0, 0], [0.15, 0.17, 0.15]); b.add(turn('dish', [[0, 0.02], [0.5, 0.02], [0.68, 0.09], [0.66, 0.11], [0, 0.05]], 26), '#fbf6e8'); b.add(ball(16, 4), '#a8703e', [0, 0.4, 0], [0, 0, 0], [0.41, 0.012, 0.41], 0); }); b.pop();
  },
  berry(b) {
    const wick = (y, r, i) => b.add(ring(0.055 / r, 6, 34), i % 2 ? '#d2a468' : '#c08f55', [0, y, 0], [PI / 2, 0, i * 0.4], [r, r * 0.84, r]); for (let i = 0; i < 9; i++) wick(0.06 + i * 0.1, 0.92 + 0.035 * i, i); b.add(rod(24), '#a87a46', [0, 0.05, 0], [0, 0, 0], [0.9, 0.06, 0.76]); for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; b.add(rod(5), '#b7864c', [cos(a) * 1.07, 0.5, sin(a) * 0.9], [sin(a) * 0.15, 0, -cos(a) * 0.16], [0.03, 0.98, 0.03]); } b.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * PI; return [cos(a) * 1.2, 0.95 + sin(a) * 1.35, 0]; }), 0.06, '#c08f55', 30, 7);
    b.add(ball(20, 8), '#fbf0e2', [0, 0.72, 0], [0, 0, 0], [1.08, 0.2, 0.9]); for (let i = 0; i < 17; i++) { const a = i * 2.4, q = 0.86 * Math.sqrt(i / 17); b.push(cos(a) * q, 1.16 - 0.32 * q + 0.02 * (i % 3), sin(a) * q * 0.82, [sin(i * 3) * 0.9, i, cos(i * 5) * 0.9]); THING.berry(b, 0.29 + 0.03 * (i % 3), ['#c84e4e', '#d0585a', '#bd4446'][i % 3]); b.pop(); }
    for (const [x, z, r] of [[1.55, 0.85, 1.35], [1.05, 1.4, -1.3], [-1.35, 1.05, 1.5]]) { b.push(x, 0.24, z, [0.1, r, 1.45]); THING.berry(b, 0.28); b.pop(); } b.push(1.65, 0.05, 1.5, [-PI / 2, 0, 0.4]); THING.daisy(b, 0.22, '#fff9f0', '#e9b64c', 6); b.pop();
  },
  cloud(b) {
    const book = (y, w, d, h, c, r) => { b.push(0, y, 0, [0, r, 0]); for (const s of [0, 1]) b.add(block(w, 0.07, d, 0.03), c, [0, 0.035 + s * (h - 0.07), 0]); b.add(block(w - 0.12, h - 0.13, d - 0.1, 0.01), '#f6eeda', [0.03, h / 2, 0]); b.add(block(0.08, h, d, 0.03), c, [-w / 2 + 0.02, h / 2, 0]); b.pop(); }; book(0, 2.3, 1.7, 0.42, '#6f88a8', 0.12); book(0.42, 2, 1.5, 0.34, '#e0bd72', -0.18); book(0.76, 1.8, 1.35, 0.3, '#f0e8d8', 0.1);
    b.add(rod(20), '#d8b988', [0, 1.12, 0], [0, 0, 0], [0.42, 0.12, 0.42]); b.as('lit', () => b.add(ball(30, 22), '#ffd488', [0, 1.78, 0], [0, 0, 0], 0.66, 0.02)); for (const [x, y, z, r] of [[0.75, 1.42, 0.35, 0.34], [-0.72, 1.36, 0.4, 0.28]]) { b.push(x, y, z); THING.cloud(b, r); b.pop(); }
    for (const [x, z, r, c] of [[1.75, 0.95, 0.24, '#f0d28a'], [1.4, 1.5, 0.17, '#a9bfd6'], [-1.6, 1.05, 0.2, '#f0d28a']]) { b.push(x, 0.06, z, [-PI / 2, 0, x]); THING.star(b, r, c); b.pop(); }
  },
  acorn(b) {
    const gourd = (x, z, r, c, k = 0.74) => { for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2; b.add(ball(12, 10), c, [x + cos(a) * r * 0.48, r * k * 0.98, z + sin(a) * r * 0.48], [0, -a, 0], [r * 0.54, r * k, r * 0.33], 0.22); } b.tube([[x, r * k * 1.65, z], [x + 0.02, r * k * 2.1, z], [x + r * 0.22, r * k * 2.45, z + 0.05]], r * 0.1, '#7d7a48', 8, 7); }; gourd(0, 0, 1.15, '#d5803a'); gourd(1.35, 0.85, 0.62, '#efe0bd'); gourd(-1.35, 0.7, 0.52, '#b85f34', 0.95);
    for (const [x, z, r, q] of [[0.55, 1.55, 0.3, 0.2], [2.05, 0.35, 0.27, -0.2]]) { b.push(x, 0, z, [0, 0, q]); THING.cone(b, r); b.pop(); } for (const [x, z, r] of [[-0.5, 1.45, 1.35], [1.2, 1.75, -1.2], [-0.15, 1.75, 1.8]]) { b.push(x, 0.13, z, [0, r, 1.35]); THING.acorn(b, 0.2); b.pop(); }
    for (const [x, z, r, c] of [[-1.95, 1.35, 0.5, '#c1713e'], [0.1, 2.15, 2.4, '#d39c48'], [1.9, 1.5, -0.8, '#92914e']]) { b.push(x, 0.035, z, [-PI / 2, 0, r]); THING.oak(b, 0.36, c); b.pop(); } b.push(-1, 0.42, 1.55, [0, 0, -0.08]); THING.shroom(b, 0.4); b.pop();
  },
};
// 散在桌布上的：很矮，不挡东西。都在哪儿，桌上摆别的时候也要让开（desk.js）
export const scatter = (flat, W, D, shift, mid = 0, away = null) => (flat ? [[W / 2 + 1.2, D / 2 - 0.4], [W / 2 + 2.1, D / 2 - 1.7], [W / 2 + 1.1, D / 2 - 2.6], [-W / 2 + 1, D / 2 + 1], [0.8, D / 2 + 0.95]].map(([x, z]) => [x, z + mid]) : [[-9.4, 5.1], [-11.6, 4.3], [-5.4, 6.2], [-1.6, 6.35], [1.6, 6.1], [4.6, 6.4], [11.3, 2.2], [10.6, 4.6]].map(shift).filter(([x, z]) => !away || x < away[0] - 0.6 || x > away[1] + 0.6 || z < away[2] - 0.6 || z > away[3] + 0.6)); // away：侧屋占着的那块
// 桌布上那一组大的（小树、花罐、南瓜）摆哪儿、多大：[x, z, 缩放]。小木车要绕开它（car-ground.js）
export const setAt = (flat, solo, W, D, mid, shift, away) => { const s = flat ? (solo ? 0.62 : 0.8) : 1; return flat ? [W / 2 + (solo ? 1.75 : 2.3), mid - D / 2 + (solo ? 0.1 : 0.5), s] : away && away[1] < 0 ? [(away[0] + away[1]) / 2, away[2] - 2.5, s] /* 让到侧屋后头 */ : [...shift([-11.3, -0.2]), s]; };
// 房子占的地方比 15 乘 9.5 的那块大多少，桌上的东西跟着往外让
export function outward(plan) {
  const [a, b, , d] = plan ? plan.LV[0].rect : [-X, X, 0, 4.75], out0 = min(0, a + X), out1 = max(0, b - X), outZ = max(0, d - 4.75);
  return { out0, out1, outZ, shift: ([x, z, ...rest]) => [x + (x < 0 ? (abs(x) > X ? out0 : 0) : x > X ? out1 : 0), z + (z > 4.75 ? outZ : 0), ...rest] };
}
function litter(b, key, spots) { spots.forEach(([x, z], i) => { const a = i * 2.1 + 0.4; b.push(x, 0, z); if (key === 'snow') { if (i % 3 === 0) { b.push(0, 0, 0, [0, a, 0.5]); THING.cone(b, 0.25); b.pop(); } else if (i % 3 === 1) { b.push(0, 0.05, 0, [-PI / 2, 0, a]); THING.star(b, 0.22, '#e6c471'); b.pop(); } else { b.push(0, 0.05, 0, [-PI / 2, 0, a]); THING.cane(b, 0.46); b.pop(); } } else if (key === 'daisy') { b.push(0, 0.05, 0, [-PI / 2, 0, a]); THING.daisy(b, 0.24, i % 3 ? '#fffbf2' : '#f8e094'); b.pop(); if (i % 2) { b.push(0.26, 0.05, 0.12, [-PI / 2, 0, a]); THING.leaf(b, 0.2); b.pop(); } } else if (key === 'berry') { b.push(0, 0.22, 0, [0.1, a, 1.45]); THING.berry(b, 0.26); b.pop(); } else if (key === 'cloud') { b.push(0, 0.06, 0, [-PI / 2, 0, a]); THING.star(b, 0.2 + 0.05 * (i % 2), ['#f0d28a', '#a9bfd6', '#f7f3e6'][i % 3]); b.pop(); } else if (i % 3 === 1) { b.push(0, 0.12, 0, [0, a, 1.35]); THING.acorn(b, 0.19); b.pop(); } else { b.push(0, 0.03, 0, [-PI / 2, 0, a]); THING.oak(b, 0.34, ['#c1713e', '#d39c48', '#92914e'][i % 3]); b.pop(); } b.pop(); }); }
const HEM = { snow: ['#f3e8d4', '#b04a43'], daisy: ['#fdf8ea', '#e0b550'], berry: ['#d2686a', '#fbf3e6'], cloud: ['#f1ebdc', '#e2bd62'], acorn: ['#f0dcb0', '#7d4226'] };

const bounce = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, soft = (t) => t * t * (3 - 2 * t), cl = (t) => max(0, min(1, t));

// ground(x, z)：垫料多高。clear：刨花让开的地方（毯子底下）
// host：楼搭起来以后由 house.js 给的一份（mount），只有一层时是空的
export function createLooks({ scene, plan, room, home, lite, renderer, ground }) {
  const other = !!plan && plan.type !== 'wood'; // 木屋以外的房子：墙、屋顶、地面是它自己的，只换挂旗、灯和桌布
  const { out0, out1, outZ, shift } = outward(plan);
  const [W, D] = home.size, mid = home.mid || 0, solo = !!home.solo, H = solo ? 2.1 : 2.8, bag = [], live = {}, root = new Group(); scene.add(root);
  let now = fullLook(), want = now, job = null, host = null, wipe = 1, dusk = 0, rugAt = null, rugR = 1, rects = [], ripple = 1, calm = false; const anims = [], own = [];
  const mat = (m) => { own.push(m); return m; };
  const bulb = mat(new MeshBasicMaterial({ color: 0xffffff })), clothMat = mat(new MeshStandardMaterial({ map: tex('white'), roughness: 1 })), rugMat = mat(new MeshStandardMaterial({ map: tex('white'), roughness: 1 }));
  const disc = mat(new MeshBasicMaterial({ map: tex('disc'), vertexColors: true, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, fog: false })), halo = mat(new MeshBasicMaterial({ map: tex('soft'), vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false })), snow = mat(new MeshStandardMaterial({ color: SNOW, roughness: 0.9, emissive: 0x9fb4cc, emissiveIntensity: 0.14, side: DoubleSide }));
  const printed = (m, id) => { const q = m.clone(); q.map = tex(id); q.userData.once = true; return q; };
  const names = () => { const s = ['white', 'soft', 'disc']; for (const { kind } of bag) { const k = now[SLOT[kind]]; if (k !== 'oak') s.push(SKIN[kind](k)[0]); } if (now.table !== 'oak') s.push('table.' + now.table); if (now.floor !== 'oak') s.push('rug.' + now.floor); return s; }; using.add(names);
  const skin = (kind, k) => { if (k === 'oak') return null; const [id, rep, tint = '#ffffff'] = SKIN[kind](k); return { map: tex(id), rep, tint }; };
  const flat = () => !host, air = { garland: 1, curtain: 0.7, light: 0.8 }; for (const m of [bulb, stuff().felt, stuff().glaze, stuff().lit]) airy(m);
  const span = () => (flat() ? [-W / 2 - 1, W / 2 + 1] : [-9, 10]);

  // —— 每一样怎么搭 ——  给出 [{ to, obj, pop }]，搭一块歇一口气（yield），不占满一帧。L 是要换成的整份样子
  const BUILD = {
    *garland(k, L) {
      const out = [], put = (to, f, pop = 'drop') => { const b = new Bits(); f(b); const g = new Group(); g.add(...b.meshes()); out.push({ to, obj: g, pop }); };
      if (flat()) {
        const y = H - 0.52 - (L.curtain !== 'oak' && !solo ? 0.06 : 0);
        if (k === 'oak') { const n = floor(W / 0.62), up = L.curtain === 'oak' ? 0 : -0.2, g = flags(new Group(), room.cloth, (t) => [(t - 0.5) * (W - 0.4), H - 0.32 - 0.32 * sin(((t * 3) % 1) * PI) + up, -D / 2 + 0.05], n); out.push({ to: room.flat, obj: g, pop: 'drop' }); return out; }
        const big = solo ? 0.86 : 1, sag = (L, n, d = 0.26) => (t) => [(t - 0.5) * L, y + 0.06 - d * abs(sin(t * n * PI)), 0.09];
        put(room.flat, (b) => { b.push(0, 0, -D / 2); string(b, k, sag(W - 0.5, 3), W - 0.3, big); b.pop(); }); yield; put(room.flat, (b) => { b.push(-W / 2, 0, 0, [0, PI / 2, 0]); string(b, k, sag(D - 0.5, 2), D - 0.3, big); b.pop(); }); return out;
      }
      const { n, parts, hang } = host;
      for (const [l, x0, x1, y, waves] of hang) { const at = (t) => [x0 + t * (x1 - x0), y - 0.24 * abs(sin(t * waves * PI)), BACK + 0.05]; if (k === 'oak') { const g = flags(new Group(), room.cloth, at, round((x1 - x0) / 0.62)); tube(g, Array.from({ length: 41 }, (_, i) => at(i / 40)), 0.012, host.string, 80).castShadow = false; out.push({ to: parts[l], obj: g, pop: 'drop' }); } else put(parts[l], (b) => string(b, k, (t) => { const p = at(t); p[2] += 0.05; return p; }, x1 - x0)); yield; }
      if (other) { if (k !== 'oak') for (let l = 1; l < n; l++) for (const { line: q, peer } of plan.floors[l].rails) if (peer && q.length === 2 && q[0][1] === q[1][1] && parts[l]) { const [[a, z], [b]] = q, L = b - a, m = max(1, round(L / 2.3)); put(parts[l], (g) => string(g, k, (t) => [a + t * L, 0.06 - 0.24 * abs(sin(t * m * PI)), z + 0.17], L, 0.74, true)); yield; } return out; } // 直的那几段栏杆，各挂一串
      if (k !== 'oak') for (let l = 1; l < n; l++) { const x0 = l === 2 ? LV[2].rect[0] : -X - 0.1, x1 = l === 1 ? 6.25 : X, L = x1 - x0, m = round(L / 2.3); put(parts[l], (b) => string(b, k, (t) => [x0 + t * L, 0.06 - 0.24 * abs(sin(t * m * PI)), LV[l].front + 0.17], L, 0.74, true)); yield; }
      if (k === 'snow') put(parts[0], (b) => { b.push(-X + 0.06, 2.95, -1.2, [0, PI / 2, 0]); const R = 0.42; pine(b, (t) => [cos(t * PI * 2) * R, sin(t * PI * 2) * R, 0], 3.4, { r: 0.17, step: 0.04 }); for (let i = 0; i < 9; i++) b.as('glaze', () => b.add(ball(8, 6), '#b8403a', [cos(i * 0.7) * R, sin(i * 0.7) * R, 0.12], [0, 0, 0], 0.05)); b.pop(); });
      return out;
    },
    *roof(k) {
      const out = [], g = new Group(); if (k === 'oak' || other) return out;
      if (flat()) { // 墙头的小瓦檐
        const sl = 0.42, P = 0.52, eave = (L, x, z, ry) => { const q = new Group(); q.position.set(x, H + 0.06, z); q.rotation.y = ry; g.add(q); for (const s of [-1, 1]) { const o = box(q, L, 0.07, sl, room.roofMat, 0, sin(P) * sl * 0.5 + 0.03, s * cos(P) * sl * 0.5, [s * P, 0, 0]), uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { const v = uv.getY(i) / (sl * 0.35); uv.setY(i, (s > 0 ? v : 1 - v) * 0.282); } } box(q, L + 0.06, 0.09, 0.13, room.frame, 0, sin(P) * sl + 0.07, 0);
          if (k === 'snow') { const up = sin(P) * sl + 0.1; for (const s of [-1, 1]) { const e = drift(L + 0.02, 0.31, 0.06, 0.07, s + x); e.applyMatrix4(new Matrix4().makeBasis(new Vector3(-s, 0, 0), new Vector3(0, -sin(P), s * cos(P)), new Vector3(0, cos(P), s * sin(P)))); const m = new Mesh(e, snow); m.position.set(0, up, 0); m.castShadow = m.receiveShadow = true; q.add(m); } } };
        eave(W + 0.62, 0, -D / 2 - 0.08, 0); eave(D + 0.42, -W / 2 - 0.08, 0.13, PI / 2); const b = new Bits(); b.push(-W / 2 - 0.08, H + 0.32, -D / 2 - 0.08, [0, 0.42, 0], solo ? 0.55 : 0.68); finial(b, k); b.pop(); g.add(...b.meshes()); out.push({ to: room.flat, obj: g, pop: 'rise', y: H }); return out;
      }
      const { n, parts } = host, zf = LV[n - 1].front + 0.55, zb = BACK - 0.35, O = X + 0.16, hh = O * tan(PITCH), mid = (zf + zb) / 2, dep = zf - zb; const b = new Bits(); b.push(0, hh + 0.26, zf - 0.1); finial(b, k); b.pop(); g.add(...b.meshes());
      if (k === 'snow') { const len = (O + 0.55) / cos(PITCH); for (const s of [-1, 1]) { const e = snowfall(dep + 0.22, len, s * 2); e.applyMatrix4(new Matrix4().makeBasis(new Vector3(0, 0, s), new Vector3(s * cos(PITCH), -sin(PITCH), 0), new Vector3(s * sin(PITCH), cos(PITCH), 0))); const m = new Mesh(e, snow); m.position.set(0, hh + 0.26, mid); m.castShadow = m.receiveShadow = true; g.add(m); }
        const r = new Mesh(ball(16, 10).clone(), snow); r.scale.set(0.34, 0.2, dep / 2 + 0.12); r.position.set(0, hh + 0.3, mid); r.castShadow = r.receiveShadow = true; g.add(r); }
      out.push({ to: parts[n], obj: g, pop: 'rise', y: hh }); return out;
    },
    *curtain(k) {
      if (!flat() || k === 'oak') return [];
      const g = new Group(), ruffle = (L, x, z, ry) => { const h = solo ? 0.34 : 0.42, nx = ceil(L * 9), P = [], U = [], I = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= 4; j++) { const u = (i / nx) * L, t = j / 4, sc = 0.07 * abs(sin(u * PI * 1.7)); P.push(u - L / 2, H - 0.04 - t * (h + sc - 0.05), 0.045 + (0.02 + 0.05 * t) * (0.6 + 0.5 * sin(u * 11 + sin(u * 2)))); U.push(u / 0.55, 1 - (t * h) / 1.45); if (i < nx && j < 4) { const a = i * 5 + j; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } } const m = mesh(P, null, U, I, room.drapeMat, false); m.position.set(x, 0, z); m.rotation.y = ry; g.add(m); };
      ruffle(W, 0, -D / 2, 0); ruffle(D, -W / 2, 0, PI / 2); return [{ to: room.flat, obj: g, pop: 'drop' }];
    },
    *light(k) {
      const cols = GLOW[k].map((c) => new Color(c));
      if (k === 'oak') return []; const g = new Group(), pts = [];
      if (flat()) { const line = (L, x, z, ry) => { const n = round(L / 0.72), at = (t) => { const u = (t - 0.5) * L, y = H - 0.1 - 0.14 * abs(sin(t * round(L / 2.4) * PI)); return ry ? [x + 0.2, y, -u] : [u, y, z + 0.2]; }; for (let i = 0; i < n; i++) pts.push(at((i + 0.5) / n)); tube(g, Array.from({ length: n * 3 + 1 }, (_, i) => at(i / (n * 3))), 0.011, room.wire, n * 4).castShadow = false; }; line(W - 0.4, 0, -D / 2, 0); line(D - 0.5, -W / 2, 0, 1);
        const q = new InstancedMesh(BULB[k](), bulb, pts.length), m = new Matrix4(); pts.forEach(([x, y, z], i) => { m.makeRotationY(x < -W / 2 + 0.25 ? PI / 2 : 0); m.setPosition(x, y - 0.09, z); q.setMatrixAt(i, m); q.setColorAt(i, cols[i % cols.length]); }); q.userData.string = cols; g.add(q); }
      else for (const p of host.bulbsAt()) pts.push(p);
      // 光晕：每颗后面一小团，天黑才显
      { const P = [], U = [], C = [], I = [], r = flat() ? 0.62 : 0.42; pts.forEach(([x, y, z], i) => { const o = P.length / 3, side = flat() && x < -W / 2 + 0.25, c = cols[i % cols.length]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(side ? -W / 2 + 0.13 : x + u * r, y - 0.09 + v * r, side ? z - u * r : flat() ? -D / 2 + 0.13 : z + 0.06); U.push((u + 1) / 2, (v + 1) / 2); C.push(c.r, c.g, c.b); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const m = mesh(P, null, U, I, halo, false); m.geometry.setAttribute('color', new Float32BufferAttribute(C, 3)); m.receiveShadow = false; m.renderOrder = 4; g.add(m); }
      return [{ to: flat() ? room.flat : host.parts[host.n], obj: g, pop: 'none' }];
    },
    *floor(k) {
      if (k === 'oak' || other) return [];
      const s = solo ? 0.86 * (W / 12) : 1, R = (rugR = 1.62 * s), [cx, cz] = (rugAt = place(R)), shape = RUG[k], nr = 7, na = 96, P = [], U = [], I = [], turnBy = 0.42;
      for (let j = 0; j <= nr + 1; j++) for (let i = 0; i <= na; i++) { const a = (i / na) * PI * 2, e = edgeAt(shape, a), r = min(1, j / nr) * e * R, x = cos(a) * r, z = -sin(a) * r, wx = cx + x * cos(turnBy) + z * sin(turnBy), wz = cz - x * sin(turnBy) + z * cos(turnBy); P.push(x, ground(wx, wz) + (j > nr ? -0.03 : 0.028 - (j === nr ? 0.008 : 0)), z); U.push(0.5 + (cos(a) * r) / R * 0.488, 0.5 + (sin(a) * r) / R * 0.488); if (j <= nr && i < na) { const q = j * (na + 1) + i; I.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
      const m = mesh(P, null, U, I, printed(rugMat, 'rug.' + k), false); m.rotation.y = turnBy; const g = new Group(); g.position.set(cx, 0, cz); g.add(m); return [{ to: root, obj: g, pop: 'spread' }];
    },
    *table(k) {
      if (k === 'oak') return []; const out = [], y = -0.5, away = host?.sided && plan ? plan.LV[plan.wing].rect : null /* 侧屋占着的那块 */, x0 = flat() ? -W / 2 - (solo ? 1.7 : 2.1) : min(-13.6 + out0, away ? away[0] - 1.9 : 0), x1 = flat() ? W / 2 + (solo ? 3.2 : 4) : max(13.4 + out1, away ? away[1] + 1.9 : 0), z0 = flat() ? mid - D / 2 - 1.8 : -7.4, z1 = flat() ? mid + D / 2 + (solo ? 1.5 : 1.9) : 7.3 + outZ, w = x1 - x0, d = z1 - z0;
      { // 桌布：圆角，边上一道镶边和一排小流苏
        const nx = ceil(w * 2), nz = ceil(d * 2), q = 1.1, P = [], U = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { let x = x0 + (i / nx) * w, z = z0 + (j / nz) * d; const ax = max(0, abs(x - (x0 + x1) / 2) - (w / 2 - q)), az = max(0, abs(z - (z0 + z1) / 2) - (d / 2 - q)), r = hypot(ax, az), k1 = r > 0 ? min(1, q * max(ax, az) / q / r) : 1; x -= Math.sign(x - (x0 + x1) / 2) * ax * (1 - k1); z -= Math.sign(z - (z0 + z1) / 2) * az * (1 - k1); P.push(x, 0.014 + 0.007 * sin(x * 1.3 + z * 0.7) * sin(z * 1.1 - x * 0.4), z); const tile = { daisy: 1.5, snow: 5, berry: 5, cloud: 5, acorn: 3.2 }[k]; U.push(x / tile, -z / tile); if (i < nx && j < nz) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
        const m = mesh(P, null, U, I, printed(clothMat, 'table.' + k), false), g = new Group(); g.add(m); const b = new Bits(), [c1, c2] = HEM[k], round4 = (inset) => { const r = q - inset, L = [], cx = [x1 - q, x0 + q, x0 + q, x1 - q], cz = [z1 - q, z1 - q, z0 + q, z0 + q]; for (let c = 0; c < 4; c++) for (let i = 0; i <= 8; i++) { const a = ((c + i / 8) * PI) / 2; L.push([cx[c] + cos(a) * r, cz[c] + sin(a) * r]); } L.push(L[0]); return L; };
        const band = (i0, i1, h, col) => { const A = round4(i0), B = round4(i1), p = [], n = [], u = [], id = []; A.forEach(([x, z], i) => { p.push(x, h, z, B[i][0], h, B[i][1]); n.push(0, 1, 0, 0, 1, 0); u.push(0, 0, 0, 1); if (i) { const o = i * 2; id.push(o - 2, o - 1, o, o - 1, o + 1, o); } }); const e = mesh(p, n, u, id, null).geometry; b.add(e, col, [0, 0, 0], [0, 0, 0], 1, 0); }; band(-0.03, 0.3, 0.03, c1); band(0.38, 0.44, 0.03, c2);
        // 绕着边走，隔一段一撮流苏
        const L = round4(-0.03), step = 0.17; let run = 0; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], l = hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az); for (; run < l; run += step) { const t = run / l; if (az + (bz - az) * t < z0 + 1) continue; b.push(ax + (bx - ax) * t, 0.02, az + (bz - az) * t, [0, ang, 0]); b.add(cone(4), c1, [0.1, 0.012, 0.03 * sin(i + run * 40)], [0, 0.25 * sin(run * 31), PI / 2], [0.03, 0.24, 0.045]); b.pop(); } run -= l; }
        const e = b.meshes(); for (const o of e) o.castShadow = false; g.add(...e); g.position.y = y; out.push({ to: root, obj: g, pop: 'roll', z: z0 }); yield; }
      const [px, pz, s] = setAt(flat(), solo, W, D, mid, shift, away), b = new Bits(); SET[k](b, lite); yield; const g = new Group(); g.add(...b.meshes()); g.scale.setScalar(s); g.position.set(px, y + 0.02, pz); g.rotation.y = flat() ? 0.42 : 0.3; const hold = new Group(); hold.add(g); hold.userData.foot = [px, y, pz]; out.push({ to: root, obj: hold, pop: 'grow', at: [px, y, pz] }); yield;
      const c = new Bits(); litter(c, k, scatter(flat(), W, D, shift, mid, away).filter(laneFree(plan?.type || 'wood', flat(), solo))); const l = new Group(); l.add(...c.meshes()); l.position.y = y + 0.02; out.push({ to: root, obj: l, pop: 'grow', at: [0, y, 0] });
      if (k === 'snow' && !flat()) out.push({ to: root, obj: far(), pop: 'none' }); return out;
    },
  };
  // 远处窗边一片虚掉的彩灯
  const far = () => { const P = [], U = [], C = [], I = [], cols = ['#ffbf6a', '#ff8a62', '#ffe0a0', '#9fd08a', '#ffcf8a'].map((c) => new Color(c)), az = 0.24; reseed(91); for (let i = 0; i < 34; i++) { const t = rnd(), s = -27 + (rnd() - 0.5) * 17 * (1 - t), y = -3 + t * 24, r = 0.9 + rnd() * 1, o = P.length / 3, c = any(cols), a = s / 46; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(sin(a) * 46 + u * r * cos(az), y + v * r, -cos(a) * 46 - u * r * sin(az)); U.push(0.5 + u * 0.5, 0.5 + v * 0.5); C.push(c.r, c.g, c.b); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } const m = mesh(P, null, U, I, disc, false); m.geometry.setAttribute('color', new Float32BufferAttribute(C, 3)); m.receiveShadow = false; m.renderOrder = -0.5; return m; };

  // 毯子放哪儿：前面靠中间，尽量不压在家具底下
  const place = (R) => { let best = null; const a = mid + D / 2, a0 = mid - D / 2, fx = W / 2; for (let x = -fx + R + 0.3; x <= fx - R - (flat() ? 0.3 : 1.8); x += 0.5) for (let z = a0 + R + 0.6; z <= a - R - 0.35; z += 0.5) { let c = 0.09 * abs(x - 0.4) + 0.16 * (a - R - 0.35 - z); for (const [u, v, w, d] of rects) { const ox = min(x + R, u + w) - max(x - R, u - w), oz = min(z + R, v + d) - max(z - R, v - d); if (ox > 0 && oz > 0) c += ox * oz * 1.2; } if (!best || c < best[2]) best = [x, z, c]; } return best ? [best[0], best[1]] : [0, 1]; };
  const sweep = (q) => { room.bare = q && ((x, z) => (x - q[0]) ** 2 + (z - q[1]) ** 2 < (q[2] * 1.01) ** 2); room.sweep(); };

  // 每种料子一小块，藏着，专门拿去编着色器
  const samples = new Group(); samples.visible = false; root.add(samples);
  { const s = stuff(), one = (m, shade) => { const q = new PlaneGeometry(0.1, 0.1); q.setAttribute('color', new Float32BufferAttribute(new Float32Array(12).fill(1), 3)); const o = m === bulb ? new InstancedMesh(q, m, 1) : new Mesh(q, m); if (m === bulb) o.setColorAt(0, new Color(1, 1, 1)); o.castShadow = o.receiveShadow = shade; samples.add(o); }; for (const m of [s.felt, s.glaze, clothMat, rugMat, snow, room.roofMat, room.drapeMat]) one(m, true); for (const m of [s.lit, halo, bulb]) one(m, false); }

  // —— 换 ——
  const drop = (list) => { for (const { obj } of list || []) { obj.parent?.remove(obj); obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material?.userData.once) o.material.dispose(); }); } };
  const pose = (e, t) => { const o = e.obj, q = cl(t); o.visible = q > 0.001; if (e.pop === 'none') return; const s = max(0.001, bounce(q));
    if (e.pop === 'drop') { o.scale.y = s; o.position.y = (1 - s) * (e.top ??= topOf(o)); } else if (e.pop === 'rise') { o.scale.y = s; o.position.y = (1 - s) * e.y; } else if (e.pop === 'spread') o.scale.set(s, 1, s); else if (e.pop === 'roll') { const k = max(0.001, soft(q)); o.scale.z = k; o.position.z = e.z * (1 - k); } else if (e.pop === 'grow') { o.scale.setScalar(s); const [x, y, z] = e.at; o.position.set(x * (1 - s), o.position.y, z * (1 - s)); if (o.userData.foot) o.position.y = y * (1 - s); } };
  const topOf = (o) => { let y = -1e9; o.traverse((m) => { if (!m.geometry) return; m.geometry.computeBoundingBox(); y = max(y, m.geometry.boundingBox.max.y); }); return y; };
  // 换上去那一刻顺手要做的
  const AFTER = { curtain: (k) => host?.extra(k !== 'oak'), light: (k) => { const cols = GLOW[k].map((c) => new Color(c)); host?.lights({ shade: SHADE[k], bulb: BULB[k], tint: (i) => cols[i % cols.length] }, k === 'oak'); }, floor: (k) => sweep(k === 'oak' ? null : [...rugAt, rugR]) };
  const all = (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
  const show = (slot, still, made) => { const old = live[slot], fresh = made || all(BUILD[slot](now[slot], now)); live[slot] = fresh; if (air[slot]) for (const e of fresh) hangString(e.obj, air[slot] * (now.garland === 'snow' && slot === 'garland' ? 0.4 : 1)); AFTER[slot]?.(now[slot]); if (still) { drop(old); for (const e of fresh) { e.to.add(e.obj); } return; } for (const e of old || []) anims.push({ e, t: 0, from: 1, to: 0, dur: 0.22, end: () => drop([e]) }); fresh.forEach((e, i) => { pose(e, 0); e.to.add(e.obj); anims.push({ e, t: -0.24 - 0.1 * i, from: 0, to: 1, dur: e.pop === 'roll' ? 0.5 : 0.6 }); }); };
  const shadows = () => { renderer.shadowMap.needsUpdate = true; };
  // 一次全换好
  const settle = () => { for (const a of anims.splice(0)) { pose(a.e, a.to); a.end?.(); } wipe = 1; for (const { m } of bag) m.userData.dye.u.dWipe.value = 1; };
  const rebuild = () => { settle(); for (const { key } of SLOTS) if (BUILD[key]) show(key, true); shadows(); };
  const changes = (was, to) => SLOTS.map((s) => s.key).filter((key) => BUILD[key] && (was[key] !== to[key] || (key === 'garland' && flat() && (was.curtain === 'oak') !== (to.curtain === 'oak'))));
  const dress = (to, still, made = {}) => {
    settle(); const was = now; now = to; for (const { m, kind } of bag) { const s = SLOT[kind], k = to[s]; paintOn(m, skin(kind, k), !still && was[s] !== k); const [a, b] = span(); m.userData.dye.u.dSpan.value.set(a, b); m.userData.dye.u.dWipe.value = still ? 1 : 0; } wipe = still ? 1 : 0;
    for (const key of changes(was, to)) show(key, still, made[key]); ripple = still || was.light === to.light ? 1 : 0; if (!flat() && !ripple) host.ripple(); trim(); shadows();
  };
  // 分几帧备料：贴图一张张画、传给显卡，再让着色器在后面编。每走一步就把手让出来
  function* prepare(to, made) {
    const ids = new Set(); for (const { kind } of bag) { const k = to[SLOT[kind]]; if (k !== 'oak') ids.add(SKIN[kind](k)[0]); } if (to.table !== 'oak') ids.add('table.' + to.table); if (to.floor !== 'oak') ids.add('rug.' + to.floor); if (to.light !== 'oak') ids.add('soft');
    for (const id of ids) { const had = kit.has(id), t = tex(id); if (!had) yield; renderer.initTexture(t); if (!had) yield; }
    renderer.initTexture(stuff().felt.map); yield; let done = false; const t0 = performance.now(), end = () => { done = true; }; brew(renderer, samples, new PerspectiveCamera(), scene).then(end, end); while (!done && performance.now() - t0 < 4000) yield;
    for (const key of changes(now, to)) { made[key] = yield* BUILD[key](to[key], to); yield; } // 东西也先搭好，在一边等着
  }
  const start = (to) => { const made = {}; job = { to, made, host, run: prepare(to, made) }; }, stop = () => { if (job) for (const k of Object.keys(job.made)) drop(job.made[k]); job = null; };
  const api = {
    root, get now() { return { ...now }; }, get busy() { return !!job || anims.length > 0 || wipe < 1; },
    // 登记一种料子：换样子时跟着换
    own(kind, m) { bag.push({ kind, m }); const k = now[SLOT[kind]]; if (k !== 'oak') paintOn(m, skin(kind, k)); return m; },
    // look 只写不一样的那几样。still：立刻换好，不走过场
    set(look, { still = false } = {}) { const to = fullLook(look); want = to; if (still) { stop(); if (!same(to, now) || anims.length || wipe < 1) dress(to, true); return; } if (same(to, now)) { stop(); return; } if (!job) start(to); },
    // 楼搭好、拆掉以后来认一次。h 见 house.js 的 mount
    mount(h) { stop(); host = h; rebuild(); if (!same(want, now)) start(want); },
    // 家具挪过：毯子换到空一点的地方。list：一楼每件的 [x, z, 半宽, 半深]
    furnish(list) { rects = list; if (now.floor === 'oak' || other) return; const [x, z] = place(rugR); if (rugAt && hypot(x - rugAt[0], z - rugAt[1]) < 0.3) return; show('floor', calm || !live.floor); shadows(); },
    set calm(v) { calm = v; },
    // lamp：灯亮到几成，跟窝里别的灯一起慢慢来；不说就跟着天色
    update(t, dt, d, lamp = d) {
      dusk = d;
      if (job) { if (!same(job.to, want) || job.host !== host) { stop(); if (!same(want, now)) start(want); } if (job && job.run.next().done) { const { to, made } = job; job = null; dress(to, calm, made); } }
      if (wipe < 1) { wipe = min(1, wipe + dt / 0.95); const k = soft(wipe); for (const { m } of bag) m.userData.dye.u.dWipe.value = wipe < 1 ? k : 1; }
      if (anims.length) { for (const a of [...anims]) { a.t += dt; const q = cl(a.t / a.dur); pose(a.e, a.from + (a.to - a.from) * q); if (q === 1) { anims.splice(anims.indexOf(a), 1); a.end?.(); } } shadows(); }
      if (ripple < 1) ripple = min(1, ripple + dt / 1.1);
      halo.opacity = (0.06 + 0.5 * lamp) * ripple; disc.opacity = 0.16 + 0.3 * lamp; const lit = stuff().lit; lit.color.setScalar(0.86 + 0.34 * lamp); const s = live.light?.[0]?.obj.children.find((o) => o.userData.string);
      if (s) { const key = round(lamp * 50) + round(ripple * 60) * 100; if (s.userData.key !== key) { s.userData.key = key; const n = s.count, c = new Color(); for (let i = 0; i < n; i++) s.setColorAt(i, c.copy(s.userData.string[i % s.userData.string.length]).multiplyScalar(0.25 + cl(ripple * (n + 6) / 6 - i / 6) * (0.6 + 1.3 * lamp))); s.instanceColor.needsUpdate = true; } }
    },
    dispose() { stop(); for (const k of Object.keys(live)) drop(live[k]); drop([{ obj: samples }]); using.delete(names); for (const m of own) m.dispose(); trim(); },
  };
  const same = (a, b) => SLOTS.every(({ key }) => a[key] === b[key]);
  return api;
}
// 给小图用的（见 samples.js）
export const KIT = { tex, SKIN, SHADE, BULB, GLOW, RUG, SET, SNOW, string, flags, finial, drift, edgeAt, mesh };
