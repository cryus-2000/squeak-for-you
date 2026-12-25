// 侧屋自带的两件：一排能凑上去闻的花、晒太阳的软垫。尺寸和怎么用写在 furniture.js 的 BUILT
import { ExtrudeGeometry, MeshStandardMaterial, Shape } from 'three';
import { PAD, add, box, materials, tube } from './furniture.js';
import { Leaves, flowerBox, pot } from './green-props.js';
import { canvas, plush } from './textures.js';

const { PI, sin } = Math;
// 花台：两条矮木凳托着一只长花箱，两头各一盆。+z 是鼠站的一边
export function planter(g) {
  const M = materials(), P = new Leaves();
  box(g, 3.4, 0.07, 0.72, M.pine, 0, 0.12, -0.1); for (const x of [-1.45, 0, 1.45]) box(g, 0.12, 0.1, 0.62, M.oak, x, 0.05, -0.1);
  flowerBox(g, P, M.pine, 0, 0.155, -0.13, 2.5, { h: 0.3, d: 0.4, tall: 0.44, drop: 0.2, tone: ['#f0b6a4', '#fff4e4', '#f6d58a'] });
  for (const [x, m] of [[-1.5, M.ceramic], [1.5, M.coral]]) { pot(g, x, 0.155, -0.13, 0.22, 0.32, m); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt((i + 0.5) / 34); P.leaf(x + sin(a) * r, 0.46, -0.13 + Math.cos(a) * r, a, 0.15 + 2.2 * r, 0.3 + 0.2 * (1 - 5 * r), 0.5, ['#8fb06a', '#a7c37e', '#7da25a'][i % 3]); if (i % 5 === 0) P.flower(x + sin(a) * r * 1.4, 0.86 - r, -0.13 + Math.cos(a) * r * 1.4, a * 0.3, 0.7, 0.075, m === M.coral ? '#fffaf0' : '#f2a99a'); } }
  P.mesh(g, 6);
}
// 软垫：厚厚一块，奶油底、鹅黄条子，四角各一个小结
let TOP, SIDE;
const stripes = () => (TOP ||= new MeshStandardMaterial({ roughness: 1, map: canvas(512, 256, (q, w, h) => { q.fillStyle = '#fbeed2'; q.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { q.fillStyle = '#f2c977'; q.fillRect(x + 12, 0, 20, h); q.fillStyle = '#f7dfa8'; q.fillRect(x + 38, 0, 5, h); } q.globalAlpha = 0.07; for (let y = 0; y < h; y += 3) { q.fillStyle = y % 2 ? '#8a6a3a' : '#fff'; q.fillRect(0, y, w, 1); } }) }));
export function sunpad(g) {
  const { w, d, h } = PAD, r = 0.28, b = 0.06, s = new Shape(), a = w / 2 - b, c = d / 2 - b; s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.absarc(a - r, -c + r, r, -PI / 2, 0); s.lineTo(a, c - r); s.absarc(a - r, c - r, r, 0, PI / 2); s.lineTo(-a + r, c); s.absarc(-a + r, c - r, r, PI / 2, PI); s.lineTo(-a, -c + r); s.absarc(-a + r, -c + r, r, PI, PI * 1.5);
  const e = new ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 10 }), p = e.attributes.position, uv = e.attributes.uv; e.rotateX(-PI / 2); e.translate(0, b, 0); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4.3, p.getZ(i) / 2.15);
  add(g, e, stripes()); SIDE ||= new MeshStandardMaterial({ roughness: 1, map: plush('#e9b765') });
  tube(g, [[-a, h / 2, -c + r - b], [-a - b, h / 2, 0], [-a, h / 2, c - r + b]], 0.022, SIDE, 20); tube(g, [[a, h / 2, -c + r - b], [a + b, h / 2, 0], [a, h / 2, c - r + b]], 0.022, SIDE, 20);
}
