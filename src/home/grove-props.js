// 矮树台自带的两件：一块厚苔藓、藏着橡果的小树洞（洞在树干上，见 porch-tree.js）。尺寸和怎么用写在 furniture.js 的 BUILT
import { BufferGeometry, Float32BufferAttribute, LatheGeometry, MeshStandardMaterial, SphereGeometry, Vector2 } from 'three';
import { PAD, add, tube } from './furniture.js';
import { Leaves } from './green-props.js';
import { canvas, rnd } from './textures.js';

const { PI, sin, cos, sign, abs, max, sqrt } = Math, TAU = PI * 2;
let FUR, NUT, CAP, TWIG, RED;
const std = (color, roughness = 0.9, o = {}) => new MeshStandardMaterial({ color, roughness, ...o });
const fur = () => (FUR ||= std(0xffffff, 1, { map: canvas(256, 256, (g, w) => { g.fillStyle = '#86a05a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * w, r = 14 + rnd() * 30; for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, i % 2 ? 'rgba(86,112,58,.34)' : 'rgba(186,204,136,.3)'); q.addColorStop(1, 'rgba(120,140,80,0)'); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, 2 * r, 2 * r); } } for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * w, a = rnd() * TAU, l = 2 + rnd() * 5; g.globalAlpha = 0.28 + rnd() * 0.3; g.strokeStyle = ['#6f8a48', '#a9c078', '#7d9852', '#bccd8c', '#5f7a40'][i % 5]; g.lineWidth = 1 + rnd() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } }, [1, 1]) }));
// 苔藓：边上圆鼓鼓地收下去，当中平的，两个位子就在平的那块上。外圈长几片小叶子、几朵小花
export function moss(g) {
  const { w, d, h } = PAD, n = 72, P = [], U = [], I = [], R = [[0, h], [0.55, h], [0.84, h], [0.93, h * 0.94], [0.985, h * 0.66], [1.0, h * 0.3], [0.985, 0]], edge = (a) => { const c = cos(a), s = sin(a), k = 1 + 0.018 * sin(a * 5 + 1) + 0.014 * sin(a * 11); return [sign(c) * abs(c) ** 0.72 * (w / 2 - 0.05) * k, sign(s) * abs(s) ** 0.72 * (d / 2 - 0.04) * k]; };
  R.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const [x, z] = edge((i / n) * TAU); P.push(x * r, y + (j < 2 ? 0.004 * sin(x * r * 9) * cos(z * r * 8) : 0), z * r); U.push(x * r * 0.8, z * r * 0.8 - (j > 3 ? (j - 3) * 0.05 : 0)); if (i < n && j < R.length - 1) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } } });
  const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(P, 3)); q.setAttribute('uv', new Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); { const N = q.attributes.normal; if (N.getY(n * 2) < 0) { const ix = q.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; q.computeVertexNormals(); } } add(g, q, fur());
  const L = new Leaves(); for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU + 0.05 * sin(i * 7), [x, z] = edge(a); if (z > 0.62 && abs(x) < 1.8) continue; L.leaf(x * 0.965, h * 0.5, z * 0.965, Math.atan2(x, z), 0.75 + 0.35 * sin(i * 3), 0.13 + 0.05 * (i % 3), 0.7, ['#9fb872', '#7f9a55', '#b9cb8a'][i % 3]); } // 上去的那一边不长，免得蹭着
  for (const [x, z, c] of [[-1.93, -0.72, '#fffaf0'], [-1.72, -0.79, '#f2a99a'], [1.95, -0.68, '#f6d58a'], [1.78, -0.78, '#fffaf0'], [0.05, -0.83, '#fffaf0'], [2.03, 0.45, '#f2a99a']]) L.flower(x, h + 0.05, z, x * 0.2, 1.15, 0.055, c); L.mesh(g, 6);
}
// 小树洞的木边和里头的橡果。零点在树干前面的地上，+z 是鼠站的一边；洞心高 .84
export function acorns(g) {
  NUT ||= std(0xc98a4a, 0.42); CAP ||= std(0x7d5a38, 0.95); TWIG ||= std(0xd8ab74, 0.8); RED ||= std(0xef9f84, 0.7);
  const ring = Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU, y = 0.84 + 0.36 * sin(a); return [0.44 * cos(a), y, 0.07 - 0.1 * abs(cos(a)) ** 2 + 0.05 * max(0, -sin(a))]; }); tube(g, ring, 0.055, TWIG, 60);
  const nut = (x, y, z, k, tilt, turn) => { const o = add(g, new LatheGeometry([[0.001, 0], [0.018, 0.012], [0.07, 0.06], [0.092, 0.13], [0.085, 0.19]].map((q) => new Vector2(...q)), 18), NUT, x, y, z, [tilt, turn, 0]), c = add(g, new SphereGeometry(0.104, 18, 9, 0, TAU, 0, PI / 2), CAP, 0, 0.17, 0); c.scale.y = 0.72; o.add(c); const s = add(g, new SphereGeometry(0.018, 8, 6), CAP, 0, 0.25, 0); o.add(s); o.scale.setScalar(k); };
  for (const [x, y, z, k, t, r] of [[-0.2, 0.62, -0.08, 1.1, 1.25, 0.5], [0.02, 0.61, -0.05, 1.15, 1.4, -0.4], [0.22, 0.63, -0.1, 1.05, 1.2, 1.2], [-0.1, 0.74, -0.16, 1.05, 1.0, -0.8], [0.13, 0.75, -0.16, 1.1, 1.3, 0.3], [0.02, 0.87, -0.2, 0.95, 0.4, 0]]) nut(x, y, z, k, t, r); void sqrt;
  for (const [x, y, r] of [[0.56, 0.5, 0.1], [0.65, 0.66, 0.075], [-0.6, 0.98, 0.085]]) { const m = add(g, new SphereGeometry(r, 14, 7, 0, TAU, 0, PI / 2), RED, x, y, -0.13); m.scale.y = 0.5; } // 洞边几朵小蘑菇
}
