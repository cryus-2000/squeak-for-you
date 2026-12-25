// 小花房、小帐篷自带的四件：睡莲缸、印花软垫；插野花的木箱、拼布铺盖。站哪儿、怎么爬和木屋那两件一样（见 furniture.js 的 BUILT），所以沿口、软垫的尺寸不能改
import { CircleGeometry, ExtrudeGeometry, MeshStandardMaterial, Path, Shape, SphereGeometry } from 'three';
import { PAD, add, box, cyl, materials, tube } from './furniture.js';
import { Leaves, varnish } from './green-props.js';
import { canvas, plush, reseed, rnd } from './textures.js';

const { PI, sin, cos, sqrt } = Math, K = {};
const once = (k, f) => (K[k] ||= f());
// 圆头的长条：半长 a，半宽 r
const oval = (a, r, S = Shape) => { const s = new S(); s.moveTo(-a + r, -r); s.lineTo(a - r, -r); s.absarc(a - r, 0, r, -PI / 2, PI / 2); s.lineTo(-a + r, r); s.absarc(-a + r, 0, r, PI / 2, PI * 1.5); return s; };
const slab = (s, depth, bevel = 0) => new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 18 }).rotateX(-PI / 2);

// 睡莲缸：鼠尾草绿的长缸，搁在两根矮木条上，水面漂着叶子和两三朵睡莲。+z 是鼠站的一边
export function lily(g) {
  const M = materials(), P = new Leaves(), Z = -0.22, ring = (a, r, t) => { const s = oval(a, r); s.holes.push(oval(a - t, r - t, Path)); return s; }; reseed(901);
  for (const x of [-1.05, 0, 1.05]) box(g, 0.16, 0.07, 0.62, M.oak, x, 0.035, Z);
  add(g, slab(oval(1.58, 0.31), 0.04), M.sage, 0, 0.07, Z); add(g, slab(ring(1.62, 0.33, 0.06), 0.32, 0.012), M.sage, 0, 0.1, Z); add(g, slab(ring(1.66, 0.37, 0.09), 0.03, 0.018), M.ceramic, 0, 0.437, Z);
  const water = once('water', () => new MeshStandardMaterial({ color: '#7fa99b', roughness: 0.08, metalness: 0.05 })), pad = once('pad', () => new MeshStandardMaterial({ color: '#7fa65c', roughness: 0.55, side: 2 })), pale = once('pale', () => new MeshStandardMaterial({ color: '#a5c178', roughness: 0.6, side: 2 }));
  add(g, slab(oval(1.55, 0.26), 0.01), water, 0, 0.385, Z).castShadow = false;
  // 叶子：圆圆一片，缺一个小口，边上翘一点
  [[-1.2, -0.04, 0.2, 0.6, 0], [-0.86, 0.1, 0.13, 2.1, 1], [-0.62, -0.1, 0.17, 4.2, 0], [-0.1, 0.06, 0.19, 1.2, 0], [0.24, -0.1, 0.14, 3.6, 1], [0.66, 0.08, 0.16, 5.2, 0], [0.98, -0.07, 0.19, 0.2, 0], [1.3, 0.07, 0.12, 2.8, 1]].forEach(([x, z, r, a, m]) => { const q = new CircleGeometry(r, 26, 0.22, PI * 2 - 0.44), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i)) / r; p.setZ(i, 0.016 * l ** 4); } q.rotateX(-PI / 2); q.computeVertexNormals(); add(g, q, m ? pale : pad, x, 0.402, Z + z, [0, a, 0]).castShadow = false; });
  // 睡莲：三圈尖瓣，外头平、里头立
  const bloom = (x, z, k, C) => { for (const [n, lean, len, y, c] of [[9, 1.25, 0.21, 0, C[0]], [8, 0.85, 0.2, 0.01, C[1]], [6, 0.42, 0.16, 0.02, C[2]]]) for (let i = 0; i < n; i++) P.leaf(x, 0.425 + y, Z + z, (i / n) * PI * 2 + lean, lean, len * k, 0.95, c); add(g, new SphereGeometry(0.036 * k, 12, 8), once('yolk', () => new MeshStandardMaterial({ color: '#efb53e', roughness: 0.9 })), x, 0.475, Z + z); };
  const PINK = ['#f29c94', '#f8b9ab', '#ffdccb'], PALE = ['#ffeccf', '#fff6e2', '#fffdf4']; bloom(-0.4, 0.04, 1.35, PINK); bloom(0.46, 0.02, 1.4, PALE); bloom(1.12, 0.05, 1.15, PINK); bloom(-1.02, -0.05, 1.1, PALE);
  // 两头靠后几根水草
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const a = i * 2.4; P.leaf(s * (1.42 + 0.05 * sin(a)), 0.36, Z - 0.06 + 0.1 * cos(a), a, 0.08 + 0.022 * i, 0.98 - 0.045 * i, 0.12, ['#8fb06a', '#a7c37e', '#7da25a'][i % 3]); }
  P.mesh(g); varnish(g);
}
// 插野花的木箱：一只旧苹果箱，里头挤着搪瓷杯、玻璃罐、铁皮罐，插着院子里摘来的花
export function posy(g) {
  const M = materials(), P = new Leaves(), Z = -0.2; reseed(733);
  for (const z of [Z - 0.29, Z + 0.29]) for (const y of [0.15, 0.36]) box(g, 3.24, 0.19, 0.05, M.pine, 0, y, z); for (const s of [-1, 1]) { box(g, 0.06, 0.4, 0.58, M.pine, s * 1.59, 0.255, Z); for (const z of [-0.24, 0.24]) box(g, 0.09, 0.44, 0.09, M.oak, s * 1.53, 0.24, Z + z); } box(g, 3.2, 0.05, 0.56, M.oak, 0, 0.09, Z); box(g, 3.28, 0.035, 0.07, M.oak, 0, 0.4685, Z + 0.29); box(g, 3.28, 0.035, 0.07, M.oak, 0, 0.4685, Z - 0.29);
  const glass = once('jar', () => new MeshStandardMaterial({ color: '#dcece6', roughness: 0.12, transparent: true, opacity: 0.42, depthWrite: false }));
  const jars = [[-1.22, 0.2, 'mug'], [-0.62, 0.17, 'jar'], [0, 0.21, 'tin'], [0.6, 0.17, 'jar'], [1.2, 0.2, 'mug']], TALL = [['#fffaf0', 0.1], ['#e58f78', 0.085], ['#f2cf74', 0.075], ['#b9a3cf', 0.08]];
  jars.forEach(([x, r, kind], j) => {
    const z = Z - 0.04; if (kind === 'jar') { const o = cyl(g, r, r, 0.42, glass, x, 0.32, z, null, 24); o.castShadow = false; cyl(g, r * 0.93, r * 0.93, 0.22, once('dew', () => new MeshStandardMaterial({ color: '#a9c9bd', roughness: 0.1 })), x, 0.23, z, null, 20); cyl(g, r + 0.012, r + 0.012, 0.05, M.metal, x, 0.51, z, null, 24); }
    else { cyl(g, r, r * 0.96, 0.44, kind === 'mug' ? M.ceramic : M.sage, x, 0.33, z, null, 28); cyl(g, r + 0.014, r + 0.014, 0.03, kind === 'mug' ? M.coral : M.metal, x, 0.55, z, null, 28); cyl(g, r - 0.02, r - 0.02, 0.01, M.soil, x, 0.557, z, null, 24); }
    for (let i = 0; i < 15; i++) { const a = i * 2.4 + j, q = r * 0.75 * sqrt((i + 0.5) / 15); P.leaf(x + sin(a) * q * 0.6, 0.53, z + cos(a) * q * 0.6, a, 0.12 + 2 * q, 0.3 + 0.16 * rnd(), i % 3 ? 0.42 : 0.14, ['#8fb06a', '#a7c37e', '#7da25a', '#b9c07a'][i % 4]); }
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + j * 1.3, q = 0.05 + 0.15 * sqrt(i / 7), y = 0.96 - 0.8 * q + 0.08 * rnd() - (cos(a) > 0 ? 0.1 : 0), [c, k] = TALL[(i * 3 + j) % 4]; P.leaf(x + sin(a) * q * 0.3, 0.52, z + cos(a) * q * 0.3, a, q * 1.5, y - 0.52, 0.05, '#8aa35e'); P.flower(x + sin(a) * q * 1.3, y, z + cos(a) * q * 1.1, sin(a) * 0.7, 0.35 + 0.5 * rnd(), k, c); }
  });
  // 箱沿搭着的几片叶子、两只小松果
  for (let i = 0; i < 40; i++) P.leaf((rnd() - 0.5) * 3, 0.4, Z + 0.2 - 0.36 * (i % 2), rnd() * 6, 0.7 + 0.5 * rnd(), 0.15 + 0.06 * rnd(), 1, ['#9aba6e', '#86aa5e'][i % 2]);
  P.mesh(g, 8); varnish(g);
}
// 软垫：和阳光房那块一样大小，换个花样
function cushion(g, top, trim) {
  const { w, d, h } = PAD, r = 0.28, b = 0.06, a = w / 2 - b, c = d / 2 - b, s = new Shape(); s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.absarc(a - r, -c + r, r, -PI / 2, 0); s.lineTo(a, c - r); s.absarc(a - r, c - r, r, 0, PI / 2); s.lineTo(-a + r, c); s.absarc(-a + r, c - r, r, PI / 2, PI); s.lineTo(-a, -c + r); s.absarc(-a + r, -c + r, r, PI, PI * 1.5);
  const e = new ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 10 }), p = e.attributes.position, uv = e.attributes.uv; e.rotateX(-PI / 2); e.translate(0, b, 0); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5); add(g, e, top);
  const L = []; for (let i = 0; i <= 64; i++) { const q = s.getPoint(i / 64); L.push([q.x * 1.02, h / 2, -q.y * 1.04]); } tube(g, L, 0.024, trim, 120); // 绕一圈滚边
}
const threads = (q, w, h) => { q.globalAlpha = 0.07; for (let y = 0; y < h; y += 3) { q.fillStyle = y % 2 ? '#8a6a3a' : '#fff'; q.fillRect(0, y, w, 1); } q.globalAlpha = 1; };
export function leafpad(g) { // 奶油底，散着小枝小叶和几朵珊瑚色小花，外圈一道绿边
  cushion(g, once('leafy', () => new MeshStandardMaterial({ roughness: 1, map: canvas(1024, 448, (q, w, h) => {
    reseed(415); q.fillStyle = '#f8ecd2'; q.fillRect(0, 0, w, h); q.strokeStyle = '#a9ba8b'; q.lineWidth = 12; q.strokeRect(34, 34, w - 68, h - 68); q.lineWidth = 3; q.strokeRect(50, 50, w - 100, h - 100);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) { const x = 100 + (i + (j % 2 ? 0.5 : 0)) * 88, y = 92 + j * 88; if (x > w - 80) continue; q.save(); q.translate(x, y); q.rotate((rnd() - 0.5) * 2.4); if ((i + 2 * j) % 4 === 1) { q.fillStyle = '#dd927c'; for (let k = 0; k < 5; k++) { q.beginPath(); q.ellipse(11 * cos(k * 1.257), 11 * sin(k * 1.257), 9, 7, k * 1.257, 0, 7); q.fill(); } q.fillStyle = '#f3d27c'; q.beginPath(); q.arc(0, 0, 6, 0, 7); q.fill(); } else { q.strokeStyle = q.fillStyle = i % 2 ? '#93a873' : '#7f9a68'; q.lineWidth = 3; q.beginPath(); q.moveTo(0, 26); q.quadraticCurveTo(4, 0, 0, -22); q.stroke(); for (const [a, b, t] of [[-9, 10, -0.8], [10, 2, 0.8], [-8, -8, -0.7], [8, -14, 0.6], [0, -26, 0]]) { q.save(); q.translate(a, b); q.rotate(t); q.beginPath(); q.ellipse(0, 0, 5.5, 12, 0, 0, 7); q.fill(); q.restore(); } } q.restore(); }
    threads(q, w, h); }) })), once('leafrim', () => new MeshStandardMaterial({ roughness: 1, map: plush('#8fa673') })));
}
export function bedroll(g) { // 拼布铺盖：四种布一块块拼起来，针脚露在外头
  cushion(g, once('patches', () => new MeshStandardMaterial({ roughness: 1, map: canvas(1024, 448, (q, w, h) => {
    reseed(626); const C = ['#a9b98f', '#f0dfbd', '#dc9f84', '#ecd092', '#b9c8c2'], nx = 7, ny = 3, a = w / nx, b = h / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (i * 2 + j * 3) % 5, x = i * a, y = j * b; q.fillStyle = C[k]; q.fillRect(x, y, a + 1, b + 1); q.fillStyle = q.strokeStyle = 'rgba(255,250,238,.55)'; if (k === 0) for (let u = 0; u < 9; u++) { q.beginPath(); q.arc(x + ((u % 3) + 0.5) * (a / 3), y + (Math.floor(u / 3) + 0.5) * (b / 3), 7, 0, 7); q.fill(); } else if (k === 2) for (let u = 0; u < 4; u++) { q.fillRect(x + (u + 0.25) * (a / 4), y, a / 9, b); } else if (k === 4) { q.lineWidth = 7; for (let u = 0; u < 4; u++) { q.beginPath(); q.moveTo(x, y + (u + 0.5) * (b / 4)); q.lineTo(x + a, y + (u + 0.5) * (b / 4)); q.moveTo(x + (u + 0.5) * (a / 4), y); q.lineTo(x + (u + 0.5) * (a / 4), y + b); q.stroke(); } } else if (k === 3) { q.fillStyle = 'rgba(200,120,90,.5)'; for (let u = 0; u < 5; u++) { q.beginPath(); q.arc(x + a * (0.2 + 0.6 * rnd()), y + b * (0.2 + 0.6 * rnd()), 6, 0, 7); q.fill(); } } }
    q.strokeStyle = 'rgba(120,75,45,.5)'; q.setLineDash([11, 8]); q.lineWidth = 3; for (let i = 1; i < nx; i++) for (const o of [-7, 7]) { q.beginPath(); q.moveTo(i * a + o, 0); q.lineTo(i * a + o, h); q.stroke(); } for (let j = 1; j < ny; j++) for (const o of [-7, 7]) { q.beginPath(); q.moveTo(0, j * b + o); q.lineTo(w, j * b + o); q.stroke(); } q.setLineDash([]);
    threads(q, w, h); }) })), once('patchrim', () => new MeshStandardMaterial({ roughness: 1, map: plush('#c47f66') })));
}
