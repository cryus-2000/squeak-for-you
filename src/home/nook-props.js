// 小书架自带的两件：摊开的大绘本、插着小雏菊的茶杯。尺寸和怎么用写在 furniture.js 的 BUILT
import { BufferGeometry, Float32BufferAttribute, LatheGeometry, MeshStandardMaterial, TorusGeometry, Vector2 } from 'three';
import { PAD, add, box, materials, tube } from './furniture.js';
import { Leaves } from './green-props.js';
import { canvas } from './textures.js';

const { PI, sin, cos, exp, abs } = Math;
let ART, COVER, EDGE, CUP, LINE, TAG;
const std = (color, roughness = 0.9, o = {}) => new MeshStandardMaterial({ color, roughness, ...o });
// 左页：月亮底下，一只小老鼠坐在书堆上；右页：一地小花，天上飘着一粒蒲公英
const art = () => (ART ||= std(0xffffff, 0.95, { map: canvas(1024, 444, (g, W, H) => {
  const e = (x, y, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, page = (x, bg, f) => { g.save(); g.translate(x, 0); g.beginPath(); g.roundRect(34, 34, 444, 376, 16); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 512, H); f(); g.restore(); };
  g.fillStyle = '#fbf2dd'; g.fillRect(0, 0, W, H);
  page(0, '#7890a0', () => { for (let i = 0; i < 24; i++) e(50 + ((i * 97) % 420), 48 + ((i * 53) % 170), 2 + (i % 3), 2 + (i % 3), 0, '#f6e7b8'); e(382, 112, 44, 44, 0, '#f8e7b4'); e(398, 102, 40, 40, 0, '#7890a0'); e(256, 470, 330, 130, 0, '#5f7786'); for (const [x, y, w, h, c] of [[150, 338, 200, 34, '#b5553f'], [166, 306, 170, 32, '#d9a441'], [156, 276, 186, 30, '#f0e0c2']]) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 7); g.fill(); } g.strokeStyle = '#e0b7a4'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(198, 262); g.quadraticCurveTo(116, 266, 124, 318); g.stroke(); e(244, 232, 50, 46, 0, '#efe2cc'); e(278, 184, 33, 29, 0.2, '#efe2cc'); e(258, 152, 17, 17, 0, '#efe2cc'); e(258, 153, 10, 11, 0, '#e7b5a5'); e(293, 156, 15, 15, 0, '#efe2cc'); e(293, 157, 9, 10, 0, '#e7b5a5'); e(290, 180, 4.5, 5, 0, '#30241d'); e(311, 190, 5, 4, 0, '#d98f86'); e(286, 226, 11, 9, 0.4, '#e7b5a5'); });
  page(512, '#f3dfae', () => { e(110, 104, 34, 34, 0, '#f2b968'); e(250, 470, 340, 150, 0, '#a9b98f'); e(420, 480, 260, 140, 0, '#93a878'); for (let i = 0; i < 17; i++) { const x = 60 + ((i * 131) % 400), y = 322 + ((i * 47) % 74), c = ['#fffaf0', '#e59a8c', '#f0cf7a'][i % 3]; g.strokeStyle = '#6f8759'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 28); g.stroke(); for (let k = 0; k < 6; k++) e(x + cos(k * 1.047) * 9, y + sin(k * 1.047) * 9, 7, 5, k * 1.047, c); e(x, y, 5, 5, 0, '#d9a441'); } g.strokeStyle = '#a98d6a'; g.lineWidth = 3; g.beginPath(); g.moveTo(330, 208); g.quadraticCurveTo(318, 172, 326, 140); g.stroke(); for (let k = 0; k < 13; k++) { const a = -PI + (k / 12) * PI; g.beginPath(); g.moveTo(326, 140); g.lineTo(326 + cos(a) * 44, 140 + sin(a) * 44); g.stroke(); e(326 + cos(a) * 44, 140 + sin(a) * 44, 5, 5, 0, '#fffaf0'); } });
}) }));
// 从外往里：红布书皮、一叠书页、印着画的最上面一页。书脊在正中，沿 z
export function picture(g) {
  const { w, d, h } = PAD, top = (x) => h - 0.045 * exp(-((x / 0.1) ** 2)) - 0.05 * Math.max(0, (abs(x) - w / 2 + 0.22) / 0.22) ** 2, n = 44, pos = [], uv = [], idx = [], side = [], sid = [];
  COVER ||= std(0xb5553f, 0.8); EDGE ||= std(0xf1e4c6, 1); TAG ||= std(0xe0a63f, 0.95);
  for (const s of [-1, 1]) box(g, w / 2 - 0.02, 0.035, d - 0.01, COVER, s * (w / 4), 0.018, 0, null); box(g, 0.2, 0.03, d - 0.01, COVER, 0, 0.016, 0);
  const W = w - 0.1, D = d - 0.1; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * W, y = top(x); for (const z of [-1, 1]) { pos.push(x, y, (z * D) / 2); uv.push(i / n, z < 0 ? 1 : 0); side.push(x, y, (z * D) / 2, x, 0.03, (z * D) / 2); } if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const b = i * 4; sid.push(b, b + 4, b + 1, b + 1, b + 4, b + 5, b + 2, b + 3, b + 6, b + 3, b + 7, b + 6); } }
  const sheet = (p, u, i, m) => { const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('uv', new Float32BufferAttribute(u || new Float32Array((p.length / 3) * 2), 2)); q.setIndex(i); q.computeVertexNormals(); return add(g, q, m); };
  sheet(pos, uv, idx, art()); sheet(side, null, sid, EDGE); for (const s of [-1, 1]) box(g, 0.02, top(W / 2) - 0.03, D, EDGE, (s * W) / 2, (top(W / 2) + 0.03) / 2, 0);
  { const P = [], I = [], L = [[-0.86, h - 0.02], [-0.5, h - 0.022], [0, h - 0.024], [0.6, h - 0.02], [0.88, h - 0.02], [0.96, 0.07], [1.02, 0.012], [1.22, 0.012]]; L.forEach(([z, y], i) => { const x = 0.05 * sin(z * 2.4); P.push(x - 0.045, y, z, x + 0.045, y, z); if (i) I.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); }); const m = sheet(P, null, I, TAG); m.receiveShadow = true; } // 书签带子
}
// 茶杯：一只碟子托着，里头插了几枝小雏菊。杯沿的高矮就是前爪搭的地方
export function teacup(g) {
  CUP ||= std(0xfbf4e6, 0.32); LINE ||= std(0xd98a72, 0.5); const M = materials(), lathe = (L, m, y = 0) => add(g, new LatheGeometry(L.map((q) => new Vector2(...q)), 40), m, 0, y, 0);
  lathe([[0, 0.02], [0.24, 0.02], [0.3, 0.012], [0.5, 0.075], [0.52, 0.09], [0.5, 0.1], [0.28, 0.045], [0, 0.045]], CUP); lathe([[0, 0.05], [0.2, 0.05], [0.21, 0.09], [0.3, 0.16], [0.385, 0.3], [0.42, 0.47], [0.425, 0.5], [0.4, 0.505], [0.385, 0.47], [0.34, 0.3], [0.2, 0.15], [0, 0.13]], CUP);
  for (const [r, y, t] of [[0.412, 0.5, 0.017], [0.512, 0.092, 0.012]]) add(g, new TorusGeometry(r, t, 8, 44).rotateX(PI / 2), LINE, 0, y, 0); tube(g, [[-0.36, 0.42, -0.14], [-0.56, 0.44, -0.24], [-0.6, 0.29, -0.26], [-0.45, 0.2, -0.19], [-0.31, 0.22, -0.13]], 0.035, CUP, 20);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; add(g, new TorusGeometry(0.035, 0.012, 6, 12), LINE, sin(a) * 0.37, 0.29, cos(a) * 0.37, [0, a, 0]); } // 一圈小花边
  add(g, new LatheGeometry([new Vector2(0.38, 0.4), new Vector2(0, 0.42)], 30), M.soil, 0, 0, 0); const P = new Leaves();
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.3 * Math.sqrt((i + 0.5) / 26); P.leaf(sin(a) * r, 0.41, cos(a) * r, a, 0.2 + 2.1 * r, 0.24 + 0.16 * (1 - 3 * r), 0.42, ['#9ab173', '#b2c78a', '#86a263'][i % 3]); }
  for (const [x, z, y, r] of [[-0.12, -0.2, 0.92, 0.1], [0.16, -0.16, 0.86, 0.095], [0.02, -0.04, 0.78, 0.085], [-0.25, -0.02, 0.7, 0.08], [0.27, 0, 0.68, 0.078]]) { tube(g, [[x * 0.4, 0.4, z * 0.4], [x * 0.8, (0.4 + y) / 2, z * 0.8], [x, y - 0.02, z]], 0.011, M.leaf, 8); P.flower(x, y, z + 0.02, x * 1.2, 0.75, r, '#fffaf0'); }
  P.mesh(g, 9);
}
