// 睡觉、躲藏的家具：小木屋、绒布圆窝、格子吊床、快递纸箱、软木隧道的几种款式，和三件新的：绒布洞窝、蘑菇小屋、茶壶屋。
// 款式只换颜色、花纹和小装饰，占地、门洞、能站的面都不变。furniture.js 末尾把这里的条目并进 CATALOG。
// 注意：这个文件比 furniture.js 先执行，顶层不能用它导出的东西，只能在 build 里用。
import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { add, box, cyl, materials, wallWithHole } from './furniture.js';
import { wood } from './textures.js';
import { batch } from './util.js';

const { PI, sin, cos, abs, min, max, hypot, sqrt, atan2, sign } = Math, TAU = PI * 2;
// 自己的随机数：同一款每次都长一样，也不打乱别处的
let seed = 7; const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

// —— 画布上的小图案 ——
const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
function paint(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; seed = 11; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
const oval = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
const at = (g, x, y, r, a, f) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(r, r); f(g); g.restore(); };
const ART = {
  daisy: (g, petal = '#fffaf0', eye = '#e3ab45') => { g.fillStyle = petal; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; oval(g, cos(a) * 0.6, sin(a) * 0.6, 0.42, 0.22, a); } g.fillStyle = eye; oval(g, 0, 0, 0.3, 0.3); },
  paw: (g, c) => { g.fillStyle = c; oval(g, 0, 0.32, 0.5, 0.42); for (const [x, y] of [[-0.68, -0.16], [-0.27, -0.55], [0.27, -0.55], [0.68, -0.16]]) oval(g, x, y, 0.2, 0.26, x * 0.5); },
  berry: (g) => {
    g.fillStyle = '#d4685f'; g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-0.55, 0.75, -1.05, -0.05, -0.72, -0.5); g.bezierCurveTo(-0.45, -0.8, -0.15, -0.62, 0, -0.55); g.bezierCurveTo(0.15, -0.62, 0.45, -0.8, 0.72, -0.5); g.bezierCurveTo(1.05, -0.05, 0.55, 0.75, 0, 1); g.fill();
    g.fillStyle = '#ffe9b8'; for (const [x, y] of [[-0.42, -0.15], [0, -0.2], [0.42, -0.15], [-0.22, 0.18], [0.22, 0.18], [0, 0.52]]) oval(g, x, y, 0.055, 0.09);
    g.fillStyle = '#84a062'; for (const a of [-2.7, -2.15, -PI / 2, -1, -0.45]) oval(g, cos(a) * 0.3, -0.56 + sin(a) * 0.12, 0.3, 0.12, a);
  },
  seed: (g) => { g.fillStyle = '#4b3b32'; g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(0.8, 0, 0.5, 0.9, 0, 0.9); g.bezierCurveTo(-0.5, 0.9, -0.8, 0, 0, -1); g.fill(); g.strokeStyle = '#f3e7d2'; g.lineWidth = 0.13; g.beginPath(); g.moveTo(-0.2, 0.6); g.lineTo(-0.1, -0.35); g.moveTo(0.2, 0.6); g.lineTo(0.1, -0.35); g.stroke(); },
  cloud: (g, c = '#fffdf7') => { g.fillStyle = c; oval(g, -0.55, 0.15, 0.42, 0.32); oval(g, 0, -0.08, 0.52, 0.48); oval(g, 0.55, 0.14, 0.42, 0.34); oval(g, 0, 0.26, 0.85, 0.24); },
  sun: (g) => { g.fillStyle = '#e8b04c'; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; oval(g, cos(a) * 0.72, sin(a) * 0.72, 0.36, 0.15, a); } g.fillStyle = '#7a5236'; oval(g, 0, 0, 0.48, 0.48); g.fillStyle = '#9c7048'; for (let i = 0; i < 14; i++) { const r = 0.11 * sqrt(i); oval(g, cos(i * 2.4) * r, sin(i * 2.4) * r, 0.045, 0.045); } },
  leaf: (g, c = '#8fa771') => { g.fillStyle = c; g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(0, -0.75, 1, 0); g.quadraticCurveTo(0, 0.75, -1, 0); g.fill(); g.strokeStyle = 'rgba(255,250,230,.6)'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(-0.8, 0); g.lineTo(0.7, 0); g.stroke(); },
  star: (g, c = '#efc678') => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - PI / 2, r = i % 2 ? 0.5 : 1; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); },
};
const stitch = (g, pts, c, w = 4, d = [13, 9]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(d); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.setLineDash([]); };
const weave = (g, w, h, a = 0.05) => { g.fillStyle = `rgba(80,45,25,${a})`; for (let i = 0; i < w; i += 4) g.fillRect(i, 0, 1, h); for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1); };
const nap = (g, w, h, n = 9000) => { g.lineWidth = 1.1; for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = 0.9 + rnd() * 1.3, l = 2 + rnd() * 4; g.strokeStyle = i % 5 < 2 ? 'rgba(110,75,55,.13)' : 'rgba(255,253,248,.4)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } };

// —— 几种公用的材质：底子是白的，颜色写在顶点上，所以一件家具上的小零件能并成一块画 ——
const std = (o) => new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, ...o });
const mat = {
  get plain() { return once('plain', () => std({ vertexColors: true, roughness: 0.75 })); },
  get gloss() { return once('gloss', () => std({ vertexColors: true, roughness: 0.28 })); },
  get wool() { return once('wool', () => { const map = paint(512, 512, (g, w, h) => { g.fillStyle = '#f4f0ea'; g.fillRect(0, 0, w, h); nap(g, w, h, 14000); }, [2, 2]); return std({ map, bumpMap: map, bumpScale: 1.6, roughness: 1, vertexColors: true, side: DoubleSide }); }); },
  get fur() { return once('fur', () => { const m = std({ map: paint(256, 256, (g, w) => { for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) { const x = ((i + rnd() * 0.9) / 30) * w, y = ((j + rnd() * 0.9) / 30) * w, r = 5 + rnd() * 2.5; for (const ox of [0, x > w - r ? -w : x < r ? w : null]) for (const oy of [0, y > w - r ? -w : y < r ? w : null]) { if (ox === null || oy === null) continue; const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }), vertexColors: true, alphaTest: 0.5, roughness: 1 }); m.userData.thin = true; return m; }); },
  get pane() { return once('pane', () => std({ color: 0xffe3a8, emissive: 0xffa63f, emissiveIntensity: 0.32, roughness: 0.6 })); },
  wood: (a, b, n = 4) => once('wood' + a + b + n, () => std({ map: wood(a, b, [1, 1], n), roughness: 0.74 })),
  art: (k, w, h, draw, o = {}) => once('art' + k, () => std({ map: paint(w, h, draw), roughness: 0.95, ...o })),
};
const C = (c) => new Color(c);
// 给一块形状整个涂一种颜色，或者按点算颜色
const dye = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, f = typeof c === 'function' ? c : null, k = f ? null : C(c); for (let i = 0; i < n; i++) (f ? f(p.getX(i), p.getY(i), p.getZ(i)) : k).toArray(a, i * 3); g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g; };
const bit = (p, geo, c, x, y, z, r, s, m = mat.plain) => { const o = add(p, dye(geo, c), m, x, y, z, r); if (s) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); return o; };
const ball = (p, c, x, y, z, s, m, n = 12) => bit(p, new SphereGeometry(1, n, max(5, n >> 1)), c, x, y, z, null, s, m);
const cord = (p, pts, r, c, m, n = 20) => bit(p, new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), n, r, 7), c, 0, 0, 0, null, null, m);
const slab = (p, s, t, c, x, y, z, r, m) => bit(p, new ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 18 }), c, x, y, z, r, null, m);
// 把一小组零件拆开放回外面那层，好跟别的零件并成一块
function melt(p, w) { w.updateMatrix(); for (const o of [...w.children]) { o.updateMatrix(); o.geometry.applyMatrix4(o.matrix).applyMatrix4(w.matrix); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); p.add(o); } }
// 立体小花：面朝 +y，n 是朝向（欧拉角）
function flower(p, x, y, z, r, turn = [0, 0, 0], petal = '#fff8ec', eye = '#e3ab45', m) {
  const g = new Group(); g.position.set(x, y, z); g.rotation.set(...turn);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, o = ball(g, petal, cos(a) * r * 0.62, 0, sin(a) * r * 0.62, [r * 0.42, r * 0.13, r * 0.25], m, 8); o.rotation.y = -a; }
  ball(g, eye, 0, r * 0.08, 0, [r * 0.3, r * 0.2, r * 0.3], m, 8); melt(p, g);
}
const pawShape = (() => { let s; return () => (s ||= (() => { const o = (x, y, a, b, r) => { const q = new Shape(); q.absellipse(x, y, a, b, 0, TAU, false, r); return q; }; return [o(0, -0.3, 0.48, 0.4, 0), o(-0.66, 0.16, 0.19, 0.25, 0.35), o(-0.26, 0.52, 0.19, 0.26, 0.1), o(0.26, 0.52, 0.19, 0.26, -0.1), o(0.66, 0.16, 0.19, 0.25, -0.35)]; })()); })();
const paw = (p, c, x, y, z, k, r, t = 0.05, m) => { const g = new ExtrudeGeometry(pawShape(), { depth: t / k, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 8 }); return bit(p, g, c, x, y, z, r, k, m); };
const leafGeo = (l = 1, w = 0.42) => { const g = new SphereGeometry(1, 10, 6); g.scale(l / 2, 0.06 * l, w * l * 0.5); g.translate(l / 2, 0, 0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / l; q.setZ(i, q.getZ(i) * (1 - 0.5 * x)); q.setY(i, q.getY(i) - 0.22 * l * x * x); } g.computeVertexNormals(); return g; };
const leaf = (p, c, x, y, z, l, turn, tilt = 0, m) => bit(p, leafGeo(l), c, x, y, z, [0, turn, tilt], null, m);

// 一张网：f(u,v) 给位置，u、v 从 0 到 1。inside 翻面
function skin(nu, nv, f, { flip, uv = [1, 1], close } = {}) {
  const pos = [], st = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); st.push((i / nu) * uv[0], (j / nv) * uv[1]); if (i < nu && j < nv) { const k = j * (nu + 1) + i, q = k + nu + 1; flip ? idx.push(k, q, k + 1, k + 1, q, q + 1) : idx.push(k, k + 1, q, k + 1, q + 1, q); } }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(st, 2)); g.computeVertexNormals();
  g.userData.grid = [nu, nv, !!flip]; if (close) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
// 绒毛：照着底下的形状往外套几层，越往外越稀。网格够平的方向隔一格取一个，看不出来，三角少一半
function thin(g, h) {
  const [nu, nv, flip] = g.userData.grid || []; if (!nu) return g.index.array; const P = g.attributes.position, w = nu + 1; let a = nu % 2 ? 9 : 0, b = nv % 2 ? 9 : 0;
  const sag = (i, d) => hypot(P.getX(i) - (P.getX(i - d) + P.getX(i + d)) / 2, P.getY(i) - (P.getY(i - d) + P.getY(i + d)) / 2, P.getZ(i) - (P.getZ(i - d) + P.getZ(i + d)) / 2);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * w + i; if (i % 2) a = max(a, sag(k, 1)); if (j % 2) b = max(b, sag(k, w)); }
  const p = a < h * 0.5 ? 2 : 1, q = b < h * 0.5 ? 2 : 1, L = []; for (let j = 0; j < nv; j += q) for (let i = 0; i < nu; i += p) { const k = j * w + i, r = k + p, t = k + q * w, z = t + p; flip ? L.push(k, t, r, r, t, z) : L.push(k, r, t, r, z, t); } return L;
}
function fur(p, o, h = 0.008, layers = 4, scale = [9, 2], fade = 0.12) {
  const b = o.geometry, P = b.attributes.position, N = b.attributes.normal, U = b.attributes.uv, K = b.attributes.color, n = P.count, pos = [], nor = [], uv = [], col = [], idx = [], tri = thin(b, h);
  for (let k = 0; k < layers; k++) { const d = h * (k + 1), c = 0.88 + 0.045 * k; for (let i = 0; i < n; i++) { pos.push(P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i) * scale[0] + k * 0.006, U.getY(i) * scale[1] + k * 0.004); col.push(K.getX(i) * c, K.getY(i) * c, K.getZ(i) * c, 1 - fade * k); } for (const i of tri) idx.push(i + k * n); }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 4));
  const q = add(p, g, mat.fur, o.position.x, o.position.y, o.position.z, [o.rotation.x, o.rotation.y, o.rotation.z]); q.castShadow = false; return q;
}
// 拱门的边框
const arch = (rin, rout, cy) => { const s = new Shape(); s.moveTo(-rout, 0); s.lineTo(-rout, cy); s.absarc(0, cy, rout, PI, 0, true); s.lineTo(rout, 0); s.lineTo(rin, 0); s.lineTo(rin, cy); s.absarc(0, cy, rin, 0, PI, false); s.lineTo(-rin, 0); return s; };

// ———————————————— 小木屋 ————————————————
const HW = 3.4, HD = 2.8, HH = 1.5, EAVE = 0.07, RIDGE = 0.5, RUN = HD / 2 + 0.18, TILT = atan2(RIDGE - EAVE, RUN);
const HOUSE = {
  oak: { wall: ['#dfb58b', '#925d38'], trim: '#a8703f', roof: 'tile', tile: ['#c9796a', '#bf6b58', '#d38a76', '#c4745f'], ridge: '#a9594a', petal: '#fff7e8', sill: '#a8703f', rug: ['#d99a86', '#fbeeda'] },
  moss: { wall: ['#efe2ca', '#c7a67c'], trim: '#8f6f4c', roof: 'moss', ridge: '#8f6f4c', petal: '#f3c9bf', sill: '#8f6f4c', rug: ['#9fb287', '#f6efdd'] },
  berry: { wall: ['#f7ead6', '#d9b792'], trim: '#c98478', roof: 'berry', petal: '#f0b9b4', sill: '#c98478', rug: ['#d9857b', '#fdeee2'] },
  cheese: { wall: ['#e6c08a', '#b27a40'], trim: '#b98247', roof: 'cheese', petal: '#fff7e8', sill: '#b98247', rug: ['#e6bd62', '#fdf2d8'] },
  sky: { wall: ['#f6efe2', '#cdb99b'], trim: '#7f97a8', roof: 'tile', tile: ['#86a1b5', '#7893a9', '#96aebf', '#8aa4b2'], ridge: '#647f94', petal: '#f6d98f', sill: '#7f97a8', rug: ['#8fa9ba', '#f7f1e4'] },
};
// 瓦片：圆头朝下，一排压一排
function tiles(lid, colors) {
  const s = new Shape(); s.moveTo(-0.178, 0); s.lineTo(-0.178, -0.33); s.absarc(0, -0.33, 0.178, PI, TAU, false); s.lineTo(0.178, 0);
  const geo = new ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 6 });
  const n = 10, rows = 4, m = batch(new InstancedMesh(geo, once('tile', () => std({ roughness: 0.62 })), (n * rows + rows / 2) * 2)), M = new Matrix4(), T = new Matrix4(), c = new Color(); let k = 0; seed = 3;
  const len = hypot(RUN, RIDGE - EAVE), lift = 0.075, X = new Vector3(), Y = new Vector3(), Z = new Vector3();
  for (const f of [1, -1]) for (let r = 0; r < rows; r++) { const odd = r % 2, cnt = n + odd; for (let i = 0; i < cnt; i++) {
    const up = 0.44 + r * 0.385, a = TILT - lift, x = (i - (cnt - 1) / 2) * 0.366, u = min(up, len - 0.02), z = HD / 2 + f * (RUN + 0.03 - u * cos(TILT)), y = EAVE + 0.045 + u * sin(TILT);
    X.set(f, 0, 0); Y.set(0, sin(a), -f * cos(a)); Z.set(0, cos(a), f * sin(a)); M.makeBasis(X, Y, Z).setPosition(max(-1.71, min(1.71, x)), y, z);
    if (k < m.count) { m.setMatrixAt(k, M.multiply(T.makeRotationZ((rnd() - 0.5) * 0.04))); c.set(colors[Math.floor(rnd() * colors.length)]); m.setColorAt(k++, c); }
  } }
  m.count = k; m.castShadow = false; m.receiveShadow = true; lid.add(m); // 影子由底下的屋顶板投，一片片瓦再投一遍看不出来
}
// 胖胖的一整块屋顶。bump(x,z) 往上或往下多少
function puffy(lid, nu, nv, bump, color, m, uv = [4, 3.4]) {
  const W = HW / 2 + 0.15, e = (t) => (1 - abs(t) ** 14) ** 0.4;
  const top = (p, q) => 0.03 + (0.13 + 0.38 * (1 - abs(q) ** 1.7)) * e(p) * e(q);
  const g = skin(nu, nv, (u, v) => { const p = sin((u - 0.5) * PI), q = sin((v - 0.5) * PI), x = p * W, z = HD / 2 + q * RUN; return [x, top(p, q) + bump(x, z - HD / 2, e(p) * e(q)), z]; }, { flip: true, uv });
  const o = add(lid, dye(g, color), m); return { o, y: (x, z) => top(x / W, z / RUN) + bump(x, z, 1) };
}
function house(g, s) {
  if (!HOUSE[s]) s = 'oak'; const M = materials(), P = HOUSE[s], w = HW, d = HD, h = HH, W = mat.wood(...P.wall), F = d / 2;
  box(g, w + 0.1, 0.06, d + 0.1, M.oak, 0, 0.03, 0);
  wallWithHole(g, w, h, 0.1, [[0, 0.62, 0.52, true]], W, 0, 0.05, F - 0.05);
  box(g, w, h, 0.1, W, 0, 0.05 + h / 2, -F + 0.05);
  for (const q of [-1, 1]) wallWithHole(g, d - 0.2, h, 0.1, [[0, 0.95, 0.28]], W, q * (w / 2 - 0.05), 0.05, 0, PI / 2);
  // 圆润的门框、窗框、墙角
  slab(g, arch(0.53, 0.655, 0.62), 0.03, P.trim, 0, 0.05, F + 0.005);
  for (const q of [-1, 1]) { bit(g, new TorusGeometry(0.29, 0.036, 8, 30), P.trim, q * (w / 2 + 0.005), 1, 0, [0, PI / 2, 0]); for (const z of [-1, 1]) bit(g, new CylinderGeometry(0.075, 0.075, h, 12), P.trim, q * (w / 2 - 0.03), 0.05 + h / 2, z * (F - 0.03)); }
  // 门两边各一扇小圆窗，晚上透一点暖光，窗下的木槽里开着花
  for (const q of [-1, 1]) {
    const x = q * 1.16, y = 0.96, z = F + 0.012;
    const p = add(g, new CylinderGeometry(0.21, 0.21, 0.012, 28), mat.pane, x, y, z, [PI / 2, 0, 0]); p.castShadow = false;
    bit(g, new TorusGeometry(0.22, 0.034, 8, 30), P.trim, x, y, z + 0.008); bit(g, new CylinderGeometry(0.014, 0.014, 0.42, 6), P.trim, x, y, z + 0.012); bit(g, new CylinderGeometry(0.014, 0.014, 0.42, 6), P.trim, x, y, z + 0.012, [0, 0, PI / 2]);
    bit(g, new CylinderGeometry(0.06, 0.05, 0.5, 10), P.sill, x, 0.62, F + 0.02, [0, 0, PI / 2], [1, 1, 0.7]);
    for (let i = 0; i < 4; i++) { const u = x + (i - 1.5) * 0.13; ball(g, i % 2 ? '#8ba46c' : '#9db37c', u, 0.69, F + 0.025, [0.075, 0.05, 0.04], undefined, 8); if (i < 3) flower(g, u + 0.065, 0.735 + (i % 2) * 0.025, F + 0.05, 0.062, [1.1, 0, 0], P.petal); }
  }
  paw(g, '#fbf0dc', 0, 1.42, F + 0.004, 0.1, null, 0.02);
  // 地上一块圆地毯，掀开屋顶看得见
  const rug = mat.art('rug' + s, 256, 256, (c, a) => { c.fillStyle = P.rug[0]; c.fillRect(0, 0, a, a); c.fillStyle = P.rug[1]; oval(c, 128, 128, 104, 104); c.fillStyle = P.rug[0]; oval(c, 128, 128, 84, 84); at(c, 128, 128, 42, 0, (q) => ART.paw(q, P.rug[1])); c.lineWidth = 3; c.strokeStyle = P.rug[1]; c.setLineDash([9, 8]); c.beginPath(); c.arc(128, 128, 118, 0, 7); c.stroke(); nap(c, a, a, 4000); });
  const r = add(g, new CylinderGeometry(1.02, 1.04, 0.012, 48), rug, 0, 0.063, -0.12); r.scale.x = 1.35; r.castShadow = false;
  // 后墙里面挂着两张小画
  for (const [x, a, k] of [[-0.62, 0.05, 'berry'], [0.62, -0.06, 'seed']]) {
    box(g, 0.44, 0.44, 0.02, M.oak, x, 1.12, -F + 0.112, [0, 0, a]);
    const q = add(g, new PlaneGeometry(0.36, 0.36), mat.art('pic', 256, 128, (c) => { c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, 256, 128); at(c, 64, 66, 38, 0.1, ART.berry); at(c, 180, 66, 26, -0.2, ART.seed); at(c, 208, 76, 20, 0.5, ART.seed); }), x, 1.12, -F + 0.125, [0, 0, a]);
    const u = q.geometry.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) / 2 + (k === 'seed' ? 0.5 : 0)); q.castShadow = false;
  }
  // —— 屋顶，整个能掀起来 ——
  const lid = new Group(); lid.position.set(0, h + 0.06, -d / 2); g.add(lid);
  const y0 = (z) => EAVE + 0.045 + (RIDGE - EAVE) * (1 - abs(z) / RUN);
  if (P.roof === 'tile') {
    const t = new Shape(); t.moveTo(-0.18, 0); t.lineTo(d + 0.18, 0); t.lineTo(d + 0.18, EAVE); t.lineTo(d / 2, RIDGE); t.lineTo(-0.18, EAVE); const k = new ExtrudeGeometry(t, { depth: w + 0.2, bevelEnabled: false }); k.rotateY(-PI / 2); k.translate(w / 2 + 0.1, 0, 0);
    const u = k.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.35, u.getY(i) * 0.35); add(lid, k, W);
    tiles(lid, P.tile);
    bit(lid, new CylinderGeometry(0.075, 0.075, w + 0.2, 14), P.ridge, 0, RIDGE + 0.05, d / 2, [0, 0, PI / 2]); for (const q of [-1, 1]) ball(lid, P.ridge, q * (w / 2 + 0.11), RIDGE + 0.05, d / 2, 0.095);
    if (s === 'sky') for (const [x, z, a] of [[-0.9, 0.75, 0.3], [0.75, 1.05, -0.2], [1.2, 0.45, 0.4]]) { const t2 = new Shape(); for (let i = 0; i < 10; i++) { const b = (i / 10) * TAU + a, r2 = i % 2 ? 0.065 : 0.13; t2.lineTo(cos(b) * r2, sin(b) * r2); } t2.closePath(); slab(lid, t2, 0.012, '#f3d795', x, y0(z) + 0.055, d / 2 + z, [-PI / 2 + TILT, 0, 0]); }
    else { bit(lid, new CylinderGeometry(0.15, 0.17, 0.4, 16), '#d9a184', 1.02, 0.4, 0.95); bit(lid, new TorusGeometry(0.15, 0.04, 8, 20), '#c98a6c', 1.02, 0.6, 0.95, [PI / 2, 0, 0]); ball(lid, '#5a4034', 1.02, 0.585, 0.95, [0.13, 0.015, 0.13]); }
  } else {
    box(lid, w + 0.2, 0.07, d + 0.3, W, 0, 0.035, d / 2);
    if (P.roof === 'moss') {
      const a = C('#8ea267'), b = C('#b3bf83'), q = new Color(), n = (x, z) => 0.5 + 0.25 * sin(x * 4.1 + z * 2.3) + 0.25 * cos(z * 5.3 - x * 2.7);
      const { o, y } = puffy(lid, 64, 48, (x, z, e) => 0.035 * (n(x, z) - 0.5) * e + 0.02 * sin(x * 9 + 1) * cos(z * 8) * e, (x, _, z) => q.copy(a).lerp(b, n(x, z - d / 2)), mat.wool); fur(lid, o, 0.013, 5, [7, 6], 0.11);
      seed = 21; const spots = [[-1.25, 0.5, 0], [-0.95, 1.05, 1], [-0.35, 0.72, 0], [0.12, 1.2, 2], [0.62, 0.62, 0], [1.3, 1.0, 0], [1.05, 0.2, 1], [-0.55, 0.12, 2], [-1.4, 1.25, 2], [0.3, -0.5, 0], [-0.9, -0.7, 0], [1, -0.9, 0]];
      for (const [x, z, k] of spots) flower(lid, x, y(x, z) + 0.075, d / 2 + z, 0.12 + 0.02 * k, [0.25, x * 5, 0], ['#fffaf0', '#f3cfc6', '#f6e3ab'][k]);
      for (const [x, z, k] of [[1.32, 0.52, 1], [1.13, 0.68, 0.7], [-1.15, 0.12, 0.8]]) { cyl(lid, 0.03 * k, 0.045 * k, 0.2 * k, mat.wood('#f3e6cf', '#d9c3a0', 1), x, y(x, z) + 0.1 * k, d / 2 + z, null, 10); ball(lid, '#c97a68', x, y(x, z) + 0.19 * k, d / 2 + z, [0.12 * k, 0.085 * k, 0.12 * k]); for (let i = 0; i < 5; i++) ball(lid, '#fff5e4', x + cos(i * 2.4) * 0.07 * k * (i ? 1 : 0), y(x, z) + (0.27 - (i ? 0.03 : 0)) * k, d / 2 + z + sin(i * 2.4) * 0.07 * k * (i ? 1 : 0), 0.018 * k, undefined, 6); }
    } else if (P.roof === 'berry') {
      const { o, y } = puffy(lid, 48, 40, () => 0, (x, _, z) => C('#d46f66').lerp(C('#e59a8c'), max(0, min(1, (abs(z - d / 2) - 0.75) * 0.9))), mat.wool); fur(lid, o, 0.007, 4, [8, 7]);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 8 + (r % 2); i++) for (const f of [1, -1]) { const x = (i - (7 + (r % 2)) / 2) * 0.42, z = f * (0.42 + r * 0.34); if (abs(x) > 1.72) continue; const k = ball(lid, '#fbe3ae', x, y(x, z) + 0.022, d / 2 + z, [0.028, 0.02, 0.055], mat.gloss, 8); k.rotation.x = f * 0.3; }
      // 顶上一圈叶子
      for (let i = 0; i < 13; i++) for (const f of [1, -1]) { const x = (i - 6) * 0.27; leaf(lid, i % 2 ? '#8ba764' : '#9cb575', x, RIDGE + 0.075, d / 2, 0.42 + 0.06 * (i % 3), -f * PI / 2 + (rnd() - 0.5) * 0.5, -0.16, mat.plain); }
      cord(lid, [[0, RIDGE + 0.02, d / 2], [0.03, RIDGE + 0.12, d / 2 + 0.03], [0.12, RIDGE + 0.16, d / 2 + 0.05]], 0.045, '#7f9a59');
    } else {
      const H = [[-1.2, 0.72, 0.27], [-0.42, 1.05, 0.2], [0.28, 0.62, 0.3], [1.15, 0.98, 0.24], [1.02, 0.18, 0.17], [-0.62, 0.22, 0.17], [-1.42, 1.28, 0.12], [0.68, 1.3, 0.13], [-0.15, 0.1, 0.1], [1.52, 0.45, 0.11], [-1.05, -0.6, 0.25], [0.2, -0.75, 0.22], [1.1, -0.7, 0.2]];
      const q = new Color(), lo = C('#c98f38'), hi = C('#edc668'), dent = (x, z) => { let y = 0; for (const [a, b, r] of H) { const t = hypot(x - a, z - b) / r; if (t < 1) y = min(y, -0.36 * r * sqrt(1 - t ** 4) - 0.008); } return y; };
      puffy(lid, 124, 100, (x, z, e) => dent(x, z) * e, (x, _, z) => q.copy(hi).lerp(lo, min(1, -dent(x, z - d / 2) * 11)), once('cheese', () => std({ vertexColors: true, roughness: 0.5 })));
    }
  }
  // 屋檐下一串小三角旗
  const flags = s === 'sky' ? ['#f3d795', '#f6efe2', '#a9bfcb'] : s === 'berry' ? ['#fff3e4', '#9cb575', '#e8aaa0'] : ['#f6e6c8', '#9db08a', '#e0a08c'];
  for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.31, f = new Shape(); f.moveTo(-0.11, 0); f.lineTo(0.11, 0); f.lineTo(0, -0.17); bit(lid, new ExtrudeGeometry(f, { depth: 0.008, bevelEnabled: false }), flags[i % 3], x, -0.005 - 0.035 * abs(sin((i / 10) * PI * 2)), d + 0.1, null, null); }
  const nest = new Group(); nest.position.y = 0.075; g.add(nest);
  g.userData.lid = lid; g.userData.nest = nest; g.userData.nestR = 1.15;
}

// ———————————————— 绒布圆窝 ————————————————
// lobes 几瓣，deep 缝线陷多深；圈的粗细和高度都不超过原来的
const BED = {
  rose: { lobes: 12, deep: 0.11, rim: ['#d3927f', '#e3ab98'], pad: ['#f1d3c3', '#fff3e6'], art: 'daisy', thread: '#fff6e8' },
  bear: { lobes: 0, rim: ['#ba8655', '#c79768'], pad: ['#f3e0c2', '#b98a5c'], art: 'paw' },
  donut: { lobes: 0, rim: ['#e4ba84', '#ecc896'], glaze: '#eba6a2', pad: ['#fdeee2', '#e08f8a'], art: 'berry' },
  daisy: { lobes: 14, deep: 0.3, rim: ['#eadfc9', '#fff8ea'], pad: ['#e2ad42', '#b97f2c'], art: 'dots' },
  cloud: { lobes: 9, deep: 0.17, rim: ['#9dbac8', '#bcd1d9'], pad: ['#f8f3e6', '#8ea9b8'], art: 'star', thread: '#ffffff' },
};
function bed(g, s) {
  if (!BED[s]) s = 'rose'; const P = BED[s], R = 1.14, r = 0.28, a0 = C(P.rim[0]), a1 = C(P.rim[1]), gl = P.glaze && C(P.glaze), q = new Color();
  const drip = (a) => 0.02 + 0.055 * sin(a * 7) + 0.035 * sin(a * 11 + 1);
  const pull = (a) => (P.lobes ? P.deep * (1 - abs(sin((a * P.lobes) / 2))) ** (s === 'daisy' ? 2.2 : 3) : 0);
  const ring = skin(120, 18, (u, v) => { const a = u * TAU, b = v * TAU - PI / 2, k = pull(a), t = r * (1 - k * (s === 'daisy' && cos(b) > 0 ? 1.3 : 1)), c = R - r * k * (s === 'daisy' ? 0.35 : 0) + t * cos(b); return [cos(a) * c, 0.27 + t * sin(b) - 0.02, sin(a) * c]; }, { flip: true, uv: [7, 1.6], close: true });
  const t = add(g, dye(ring, (x, y, z) => { const a = atan2(z, x), k = pull(a) / (P.deep || 1); if (gl && y > 0.25 + drip(a)) return q.copy(gl); return q.copy(a1).lerp(a0, min(1, k * 1.2 + 0.25)); }), mat.wool); fur(g, t, 0.007, 4);
  // 垫子：中间绣着图案，四周一圈针脚
  const pad = mat.art('pad' + s, 512, 512, (c, w) => {
    c.fillStyle = P.pad[0]; c.fillRect(0, 0, w, w); const m = w / 2;
    if (P.art === 'dots') { c.fillStyle = P.pad[1]; for (let i = 1; i < 90; i++) { const d = 23 * sqrt(i); oval(c, m + cos(i * 2.4) * d, m + sin(i * 2.4) * d, 6.5, 6.5); } }
    else if (P.art === 'paw') at(c, m, m + 8, 105, 0, (k) => ART.paw(k, P.pad[1]));
    else for (let i = 0; i < 9; i++) { const d = i ? 142 : 0, a = i * (TAU / 8); at(c, m + cos(a) * d, m + sin(a) * d, i ? 27 : 50, i ? a + PI / 2 : 0, P.art === 'daisy' ? (k) => ART.daisy(k, i % 2 ? '#fbe6d2' : '#ffffff', '#dba143') : P.art === 'star' ? (k) => ART.star(k, i % 2 ? '#a9c0cc' : '#ecc87c') : ART.berry); }
    if (P.art !== 'dots') { c.strokeStyle = P.pad[1]; c.lineWidth = 5; c.lineCap = 'round'; c.setLineDash([15, 12]); c.beginPath(); c.arc(m, m, 196, 0, 7); c.stroke(); c.setLineDash([]); } nap(c, w, w, 9000);
  }, { roughness: 1 });
  const cushion = skin(48, 10, (u, v) => { const a = u * TAU, d = 0.98 * v; return [cos(a) * d, 0.13 + 0.03 * sqrt(max(0, 1 - v ** 4)) + 0.1 * max(0, v - 0.84), sin(a) * d]; }, { close: true }), U = cushion.attributes.uv, Q = cushion.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, 0.5 + Q.getX(i) / 1.9, 0.5 - Q.getZ(i) / 1.9);
  add(g, cushion, pad).castShadow = false;
  if (P.thread) for (let i = 0; i < P.lobes; i++) { const a = (i / P.lobes) * TAU, o = bit(g, new TorusGeometry(r * (1 - P.deep) + 0.03, 0.011, 5, 30), P.thread, cos(a) * R, 0.25, sin(a) * R, [0, -a, 0]); o.castShadow = false; }
  if (s === 'rose') for (let i = 0; i < 12; i += 2) { const a = ((i + 0.5) / 12) * TAU + 0.26; flower(g, cos(a) * (R + 0.1), 0.25 + 0.32, sin(a) * (R + 0.1), 0.125, [sin(a) * 0.35, 0, -cos(a) * 0.35], i % 4 ? '#fff8ec' : '#fbe6d4'); }
  if (s === 'bear') {
    for (const k of [-1, 1]) { const a = -PI / 2 + k * 0.56, x = cos(a) * (R + 0.08), z = sin(a) * (R + 0.08), e = ball(g, '#c79a6c', x, 0.6, z, [0.27, 0.27, 0.13], mat.wool, 18); e.rotation.y = -k * 0.3; const n = ball(g, '#eed0ab', x + k * 0.02, 0.6, z + 0.075, [0.17, 0.17, 0.08], mat.wool, 14); n.rotation.y = -k * 0.3; }
    // 圈沿正面是它的脸
    ball(g, '#f3dfc2', 0, 0.3, R + 0.17, [0.31, 0.2, 0.15], mat.wool, 18); ball(g, '#4d3226', 0, 0.42, R + 0.27, [0.1, 0.065, 0.06], mat.gloss); cord(g, [[-0.12, 0.29, R + 0.31], [-0.06, 0.25, R + 0.33], [0, 0.3, R + 0.33], [0.06, 0.25, R + 0.33], [0.12, 0.29, R + 0.31]], 0.015, '#4d3226', undefined, 16);
    for (const k of [-1, 1]) { ball(g, '#35231b', k * 0.45, 0.46, R + 0.1, [0.065, 0.07, 0.06], mat.gloss); ball(g, '#ffffff', k * 0.45 - 0.02, 0.5, R + 0.15, 0.016, mat.gloss, 6); ball(g, '#de8f7c', k * 0.62, 0.3, R + 0.13, [0.1, 0.06, 0.06], mat.wool); }
  }
  if (s === 'donut') { const cs = ['#fff6e6', '#f2cf7c', '#a9bf8b', '#a8c3cf', '#d9776f']; seed = 31; for (let i = 0; i < 64; i++) { const a = i * 2.39996 + rnd() * 0.3, b = PI / 2 + (rnd() - 0.5) * 1.9, x = R + cos(b) * (r + 0.02), o = bit(g, new CylinderGeometry(0.017, 0.017, 0.1, 6), cs[i % 5], cos(a) * x, 0.25 + sin(b) * (r + 0.02), sin(a) * x); o.lookAt(cos(a) * R, 0.25, sin(a) * R); o.rotateZ(rnd() * PI); } }
  if (s === 'cloud') { const f = new Shape(); for (let i = 0; i < 10; i++) { const b = (i / 10) * TAU + PI / 2, d = i % 2 ? 0.06 : 0.12; f.lineTo(cos(b) * d, sin(b) * d); } f.closePath(); cord(g, [[0.98, 0.3, 0.98], [1.02, 0.22, 1.04], [1.03, 0.14, 1.07]], 0.01, '#e7d9bd'); slab(g, f, 0.03, '#efc678', 1.03, 0.08, 1.06, [0, PI / 4, 0.1]); }
}

// ———————————————— 吊床 ————————————————
const SHEET = {
  plaid: { bg: '#fff1da', hem: '#c9735c', knob: '#cf7f63', draw(g, w, h) { g.fillStyle = '#d08a70'; g.globalAlpha = 0.5; const n = w / 14; for (let x = 0; x < w; x += n * 2) g.fillRect(x, 0, n, h); for (let y = 0; y < h; y += n * 2) g.fillRect(0, y, w, n); g.globalAlpha = 1; for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) if ((i + j) % 2 === 0) at(g, (i * 2 + 1.5) * n, (j * 2 + 1.5) * n, 21, i, ART.daisy); } },
  berry: { bg: '#fdf3e4', hem: '#d57f78', knob: '#8ba46c', draw(g, w, h) { for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const x = (i + (j % 2) / 2 + 0.25) * (w / 8.6), y = (j + 0.5) * (h / 5); if ((i + j) % 3 === 2) at(g, x, y, 26, i * 2, (q) => ART.daisy(q, '#f3c6bd')); else at(g, x, y, 34, (i % 3) * 0.35 - 0.3, ART.berry); } } },
  cloud: { bg: '#a9c4d2', hem: '#f8f1e2', knob: '#e9c57c', draw(g, w, h) { for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) / 2 + 0.3) * (w / 5.6), y = (j + 0.5) * (h / 4); if ((i * 2 + j) % 5 === 3) at(g, x, y, 25, 0.3, ART.star); else at(g, x, y, 56 - (i % 2) * 12, 0, ART.cloud); } } },
  sun: { bg: '#f7e6bd', hem: '#8ba06b', knob: '#e0a645', draw(g, w, h) { for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) { const x = (i + (j % 2) / 2 + 0.3) * (w / 6.6), y = (j + 0.5) * (h / 4); if ((i + j) % 3 === 1) { at(g, x - 14, y, 20, 0.4, ART.seed); at(g, x + 16, y + 6, 18, -0.5, ART.seed); } else { at(g, x + 42, y + 30, 24, 0.6, ART.leaf); at(g, x, y, 44, i, ART.sun); } } } },
};
const sag = (x, z) => 0.7 + 0.6 * min(1.1, abs(x) / 1.45) ** 2.6 * (0.5 + 0.5 * (z / 0.9) ** 2) + 0.06 * (z / 0.9) ** 2;
function hammock(g, s) {
  if (!SHEET[s]) s = 'plaid'; const M = materials(), P = SHEET[s];
  for (const x of [-1.55, 1.55]) { for (const z of [-0.95, 0.95]) { cyl(g, 0.07, 0.085, 1.72, M.oak, x, 0.86, z); ball(g, P.knob, x, 1.8, z, 0.105); bit(g, new TorusGeometry(0.075, 0.024, 6, 18), P.hem, x, 1.62, z, [PI / 2, 0, 0]); ball(g, '#8a5636', x, 0.04, z, [0.12, 0.05, 0.1]); } cyl(g, 0.055, 0.055, 1.9, M.oak, x, 1.7, 0, [PI / 2, 0, 0]); }
  for (const z of [-0.95, 0.95]) cyl(g, 0.045, 0.045, 3.1, M.oak, 0, 0.12, z, [0, 0, PI / 2]);
  const sheet = new PlaneGeometry(2.9, 1.8, 36, 20); sheet.rotateX(-PI / 2); const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = max(abs(x) / 1.45, abs(z) / 0.9), c = min(abs(x) / 1.45, abs(z) / 0.9), X = x * (1 - 0.05 * (1 - c)), Z = z * (1 - 0.06 * (1 - c) * e); p.setXYZ(i, X, sag(X, Z), Z); }
  sheet.computeVertexNormals();
  const face = mat.art('sheet' + s, 1024, 640, (c, w, h) => { c.fillStyle = P.bg; c.fillRect(0, 0, w, h); P.draw(c, w, h); c.strokeStyle = P.hem; c.lineWidth = 40; c.strokeRect(0, 0, w, h); const e = 32; stitch(c, [[e, e], [w - e, e], [w - e, h - e], [e, h - e], [e, e]], P.bg === '#a9c4d2' ? '#ffffff' : P.hem, 4); weave(c, w, h, 0.07); }, { side: DoubleSide });
  const cloth = add(g, sheet, face);
  // 前后两条花边，跟着布沿一起起伏
  const N = 72, scal = (u) => 0.055 + 0.085 * abs(sin(u * PI * 12)) ** 0.7, lace = [];
  for (const row of [20, 0]) {
    const geo = skin(N, 2, () => [0, 0, 0]), q = geo.attributes.position, f = row ? 1 : -1;
    const lay = () => { for (let i = 0; i <= N; i++) { const t = (i / N) * 36, a = min(35, t | 0), k = t - a, A = row * 37 + a, x = p.getX(A) * (1 - k) + p.getX(A + 1) * k, y = p.getY(A) * (1 - k) + p.getY(A + 1) * k, z = p.getZ(A) * (1 - k) + p.getZ(A + 1) * k; for (let j = 0; j < 3; j++) q.setXYZ(j * (N + 1) + i, x, y + 0.004 - (j / 2) * scal(i / N), z + f * (0.006 + 0.012 * j)); } q.needsUpdate = true; geo.computeVertexNormals(); };
    lay(); lace.push(lay); const o = add(cloth, dye(geo, P.hem), once('lace', () => std({ vertexColors: true, side: DoubleSide, roughness: 1 }))); o.userData.soft = true; let seen = p.version; o.frustumCulled = false; o.onBeforeRender = () => { if (seen !== p.version) { seen = p.version; lay(); } };
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { cord(g, [[x * 1.43, 1.34, z * 0.88], [x * 1.5, 1.52, z * 0.92], [x * 1.55, 1.68, z * 0.95]], 0.026, '#cfae7c'); ball(g, P.hem, x * 1.44, 1.37, z * 0.89, 0.05); }
  // 后面两根柱子中间拉一串小旗，前面的柱子上挂个绒球
  const line = (u) => [u * 1.5, 1.72 - 0.2 * (1 - u * u), -0.95]; cord(g, [-1, -0.5, 0, 0.5, 1].map(line), 0.012, '#cfae7c');
  const cs = [P.hem, '#fbf0dc', P.knob]; for (let i = 0; i < 9; i++) { const [x, y, z] = line((i - 4) / 4.6), f = new Shape(); f.moveTo(-0.1, 0); f.lineTo(0.1, 0); f.lineTo(0, -0.18); bit(g, new ExtrudeGeometry(f, { depth: 0.01, bevelEnabled: false }), cs[i % 3], x, y, z - 0.005); }
  for (const x of [-1.55, 1.55]) { cord(g, [[x, 1.62, 1.02], [x + 0.01, 1.5, 1.04], [x, 1.4, 1.03]], 0.01, '#cfae7c', undefined, 8); ball(g, P.knob, x, 1.35, 1.03, 0.07, mat.wool); }
  cloth.userData.soft = true; g.userData.cloth = cloth; g.userData.rest = Float32Array.from({ length: p.count }, (_, i) => p.getY(i)); g.userData.grid = [37, 21];
}

// ———————————————— 纸箱 ————————————————
// 一张大图：上半张是正面（1024x532），左下是两侧（430x268），右下是顶盖（512x430）
const PEN = {
  base(g, w, h, c = '#cba06c') { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(255,235,205,.10)' : 'rgba(110,70,35,.08)'; g.fillRect(0, rnd() * h, w, 1 + rnd() * 2); } for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(100,62,30,.16)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 1); } },
  line(g, c, w, f) { g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 2; i++) { g.lineWidth = w * (1 - i * 0.45); g.globalAlpha = 0.72; g.save(); g.translate(rnd() * 4 - 2, rnd() * 4 - 2); g.beginPath(); f(g); g.stroke(); g.restore(); } g.globalAlpha = 1; },
  // 蜡笔涂色：一道一道斜着抹，留点缝
  fill(g, c, x, y, w, h, clip) { g.save(); g.beginPath(); clip ? clip(g) : g.rect(x, y, w, h); g.clip(); g.fillStyle = c; g.globalAlpha = 0.62; g.fillRect(x, y, w, h); g.strokeStyle = c; g.globalAlpha = 0.6; g.lineWidth = 7; for (let i = -h; i < w; i += 9) { g.beginPath(); g.moveTo(x + i + rnd() * 4, y + h); g.lineTo(x + i + h * 0.7 + rnd() * 6, y); g.stroke(); } g.restore(); },
};
// 正面图里的门：中心 512，宽 426，拱顶在 y≈94
const door = (g, o = 0) => { g.moveTo(512 - 213 - o, 540); g.lineTo(512 - 213 - o, 307); g.arc(512, 307, 213 + o, PI, 0); g.lineTo(512 + 213 + o, 540); };
const BOX = {
  post: (g) => {
    PEN.base(g, 1024, 1024); g.fillStyle = 'rgba(243,222,176,.9)'; g.fillRect(452, 0, 120, 70); g.fillRect(512 + 215, 532, 82, 492);
    at(g, 170, 330, 74, -0.12, (q) => ART.paw(q, 'rgba(120,72,44,.82)')); PEN.line(g, '#7d4e30', 7, (q) => { q.rect(60, 190, 220, 250); });
    g.save(); g.translate(850, 300); g.rotate(0.07); g.fillStyle = '#fbf3e3'; g.fillRect(-92, -108, 184, 216); g.fillStyle = '#cf7763'; g.fillRect(-92, -108, 184, 46); g.fillStyle = '#fbf3e3'; g.font = '600 32px "Kaiti SC","KaiTi","STKaiti",serif'; g.textAlign = 'center'; g.fillText('小心轻放', 0, -74); g.fillStyle = '#5f4433'; g.font = '30px "Kaiti SC","KaiTi","STKaiti",serif'; g.fillText('里面有鼠', 0, -18); at(g, 0, 48, 34, 0, ART.berry); g.restore();
    at(g, 215, 780, 60, 0.1, (q) => ART.paw(q, 'rgba(120,72,44,.75)')); at(g, 665, 720, 48, -0.3, (q) => ART.paw(q, 'rgba(120,72,44,.6)')); at(g, 900, 850, 40, 0.4, (q) => ART.paw(q, 'rgba(120,72,44,.6)'));
  },
  bus: (g) => {
    PEN.base(g, 1024, 1024); PEN.fill(g, '#e2ab4a', 0, 60, 1024, 400); PEN.fill(g, '#fbf0d8', 0, 300, 1024, 46); PEN.line(g, '#7a4f2c', 9, (q) => { q.moveTo(0, 300); q.lineTo(1024, 300); q.moveTo(0, 346); q.lineTo(1024, 346); q.rect(14, 60, 996, 400); });
    for (const x of [48, 172, 752, 876]) { PEN.fill(g, '#bcd7de', x, 112, 100, 140); PEN.line(g, '#7a4f2c', 7, (q) => q.roundRect(x, 112, 100, 140, 22)); } at(g, 98, 205, 42, 0, (q) => { q.fillStyle = '#a98c7a'; oval(q, 0, 0.2, 0.75, 0.7); oval(q, -0.6, -0.5, 0.36, 0.36); oval(q, 0.6, -0.5, 0.36, 0.36); q.fillStyle = '#33241c'; oval(q, -0.28, 0.05, 0.09, 0.11); oval(q, 0.28, 0.05, 0.09, 0.11); q.fillStyle = '#e59a94'; oval(q, 0, 0.35, 0.13, 0.09); });
    at(g, 926, 205, 42, 0, (q) => { q.fillStyle = '#f3e7d6'; oval(q, 0, 0.2, 0.75, 0.7); oval(q, -0.6, -0.5, 0.36, 0.36); oval(q, 0.6, -0.5, 0.36, 0.36); q.fillStyle = '#33241c'; oval(q, -0.28, 0.05, 0.09, 0.11); oval(q, 0.28, 0.05, 0.09, 0.11); q.fillStyle = '#e59a94'; oval(q, 0, 0.35, 0.13, 0.09); });
    PEN.line(g, '#7a4f2c', 9, (q) => door(q, 14)); g.fillStyle = '#6b452c'; g.font = '600 44px "Kaiti SC","KaiTi","STKaiti",serif'; g.textAlign = 'center'; g.fillText('瓜子路', 160, 412); g.fillText('5 路', 870, 412);
    PEN.fill(g, '#e2ab4a', 0, 532, 430, 330); PEN.fill(g, '#fbf0d8', 512, 532, 512, 492); at(g, 768, 780, 90, 0, (q) => ART.paw(q, '#e2ab4a'));
  },
  castle: (g) => {
    PEN.base(g, 1024, 1024, '#cfa878'); PEN.line(g, '#8a7f86', 5, (q) => { for (let j = 0; j < 7; j++) { q.moveTo(0, 40 + j * 72); q.lineTo(1024, 40 + j * 72); for (let i = 0; i < 9; i++) { const x = i * 128 + (j % 2) * 64; q.moveTo(x, 40 + j * 72); q.lineTo(x, 112 + j * 72); } } });
    for (const x of [150, 874]) { PEN.fill(g, '#7f97ab', x - 52, 130, 104, 190, (q) => { q.moveTo(x - 52, 320); q.lineTo(x - 52, 190); q.arc(x, 190, 52, PI, 0); q.lineTo(x + 52, 320); q.closePath(); }); PEN.line(g, '#5d4a52', 8, (q) => { q.moveTo(x - 52, 320); q.lineTo(x - 52, 190); q.arc(x, 190, 52, PI, 0); q.lineTo(x + 52, 320); q.closePath(); q.moveTo(x, 140); q.lineTo(x, 320); q.moveTo(x - 52, 230); q.lineTo(x + 52, 230); }); }
    PEN.line(g, '#a65c4e', 14, (q) => door(q, 18)); for (const [x, y] of [[70, 440], [120, 470], [230, 450], [800, 465], [900, 440], [960, 470]]) { PEN.line(g, '#7d9a5e', 8, (q) => { q.moveTo(x, 532); q.quadraticCurveTo(x + 8, y + 30, x, y); }); at(g, x, y, 22, x, (q) => ART.daisy(q, x % 20 ? '#f0b8ae' : '#fff8ec')); }
    PEN.line(g, '#8a7f86', 5, (q) => { for (let j = 0; j < 5; j++) { q.moveTo(0, 580 + j * 66); q.lineTo(430, 580 + j * 66); for (let i = 0; i < 4; i++) { const x = i * 120 + (j % 2) * 60; q.moveTo(x, 580 + j * 66); q.lineTo(x, 646 + j * 66); } } }); PEN.fill(g, '#b98a6a', 512, 532, 512, 492); at(g, 768, 780, 80, 0.2, ART.star);
  },
  shop: (g) => {
    PEN.base(g, 1024, 1024); PEN.fill(g, '#a9bd90', 0, 340, 1024, 200); PEN.line(g, '#6d7f55', 8, (q) => { q.moveTo(0, 340); q.lineTo(1024, 340); for (let i = 0; i < 13; i++) { q.moveTo(i * 84, 344); q.lineTo(i * 84, 532); } });
    for (const x of [52, 762]) { PEN.fill(g, '#fdf3dc', x, 150, 210, 170); PEN.line(g, '#8a5a3a', 9, (q) => { q.rect(x, 150, 210, 170); q.moveTo(x - 8, 262); q.lineTo(x + 218, 262); }); } for (let i = 0; i < 4; i++) { at(g, 82 + i * 48, 228, 20, i * 0.4 - 0.5, ART.seed); at(g, 792 + i * 50, 232, 19, 0.2, i % 2 ? ART.berry : (q) => ART.leaf(q)); } for (let i = 0; i < 3; i++) at(g, 100 + i * 60, 296, 15, i, (q) => ART.daisy(q));
    g.fillStyle = '#7a4f2c'; g.font = '600 40px "Kaiti SC","KaiTi","STKaiti",serif'; g.textAlign = 'center'; g.fillText('今日 开张', 866, 306); PEN.line(g, '#a65c4e', 10, (q) => door(q, 14)); PEN.fill(g, '#e3a08c', 0, 532, 430, 60); at(g, 215, 740, 60, 0, ART.berry); for (let i = 0; i < 6; i++) PEN.fill(g, i % 2 ? '#fbf0dc' : '#d98876', 512 + i * 86, 532, 86, 492);
  },
};
// 把一面墙的贴图坐标对到大图的一块上
const onto = (o, w, h, [x, y, a, b], N = 1024) => { const p = o.geometry.attributes.position, u = o.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + (p.getX(i) / w + 0.5) * a) / N, 1 - (y + (1 - p.getY(i) / h) * b) / N); return o; };
function carton(g, s) {
  if (!BOX[s]) s = 'post'; const w = 2.5, d = 2.1, h = 1.3, M = mat.art('box' + s, 1024, 1024, BOX[s]), F = [2, 2, 1020, 528], S = [4, 534, 422, 270];
  const floor = box(g, w, 0.03, d, M, 0, 0.015, 0), u = floor.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.45 + u.getX(i) * 0.04, 0.02);
  g.userData.card = { M, F, S, onto }; // 啃出缺口的时候 traces.js 照着重画四面墙
  onto(wallWithHole(g, w, h, 0.05, [[0, 0.55, 0.52, true]], M, 0, 0, d / 2), w, h, F);
  onto(wallWithHole(g, w, h, 0.05, [], M, 0, 0, -d / 2), w, h, S);
  for (const q of [-1, 1]) onto(wallWithHole(g, d, h, 0.05, [[0.2 * q, 0.85, 0.26]], M, (q * w) / 2, 0, 0, PI / 2), d, h, S);
  const lid = new Group(); lid.position.set(0, h, -d / 2); g.add(lid);
  // 顶上两片盖子，中间留一道缝
  for (const q of [-1, 1]) { const o = add(lid, new CylinderGeometry(1, 1, 1, 4, 1), M, 0, 0, 0); o.geometry.dispose(); const b = new ExtrudeGeometry((() => { const f = new Shape(), a = w / 2 - 0.008, z = d; f.moveTo(0, 0); f.lineTo(a, 0); f.lineTo(a, z); f.lineTo(0, z); return f; })(), { depth: 0.025, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); b.rotateX(PI / 2); if (q < 0) b.translate(-w / 2, 0, 0); else b.translate(0.008, 0, 0); b.translate(0, 0.04, 0); o.geometry = b; const p = b.attributes.position, v = b.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, (514 + (p.getX(i) / w + 0.5) * 508) / 1024, 1 - (534 + (p.getZ(i) / d) * 488) / 1024); }
  if (s === 'post') { // 胶带贴在缝上，一头垂下来；上面压着一片叶子和一朵花
    const t = once('tape', () => std({ color: 0xead3a0, roughness: 0.38 })); box(lid, 0.24, 0.008, d + 0.02, t, 0, 0.052, d / 2); box(lid, 0.24, 0.2, 0.008, t, 0, -0.045, d + 0.035);
    cord(lid, [[-w / 2, 0.056, 0.5], [0, 0.066, 0.5], [w / 2, 0.056, 0.5]], 0.014, '#f0e2c4'); 
  }
  if (s === 'bus') { for (const x of [-0.92, 0.92]) { bit(g, new CylinderGeometry(0.2, 0.2, 0.045, 28), '#6d5444', x, 0.2, d / 2 + 0.05, [PI / 2, 0, 0]); bit(g, new CylinderGeometry(0.1, 0.1, 0.06, 20), '#f3e3c4', x, 0.2, d / 2 + 0.05, [PI / 2, 0, 0]); } box(lid, 1.5, 0.07, 0.06, once('rack', () => std({ color: 0xb98a5c })), 0, 0.08, 0.55); box(lid, 1.5, 0.07, 0.06, once('rack', () => 0), 0, 0.08, 1.35); bit(lid, new CylinderGeometry(0.13, 0.13, 0.8, 16), '#c98474', -0.15, 0.24, 0.95, [0, 0, PI / 2], null, mat.wool); for (const x of [-0.42, 0.12]) bit(lid, new TorusGeometry(0.132, 0.014, 6, 24), '#f3e3c4', x, 0.24, 0.95, [0, PI / 2, 0]); }
  if (s === 'castle') { // 城垛：一块一块的纸板
    const k = once('merlon', () => std({ map: paint(128, 128, (q) => { PEN.base(q, 128, 128, '#cfa878'); PEN.line(q, '#8a7f86', 6, (e) => { e.rect(6, 6, 116, 116); e.moveTo(6, 64); e.lineTo(122, 64); e.moveTo(64, 6); e.lineTo(64, 64); }); }), roughness: 0.95 })), m = (x, z, r) => { const o = box(lid, 0.3, 0.22, 0.04, k, x, 0.15, z, [0, r, 0]), v = o.geometry.attributes.uv, n = new PlaneGeometry(1, 1).attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, n.getX(i % 4), n.getY(i % 4)); };
    for (let i = 0; i < 5; i++) { m((i - 2) * 0.54, d - 0.01, 0); m((i - 2) * 0.54, 0.03, 0); } for (let i = 0; i < 3; i++) for (const q of [-1, 1]) m(q * (w / 2 - 0.02), 0.53 + i * 0.52, PI / 2);
    cord(lid, [[0.95, 0.04, 0.5], [0.95, 0.75, 0.5]], 0.018, '#b98a5c', undefined, 4); const f = new Shape(); f.moveTo(0, 0); f.quadraticCurveTo(0.2, 0.06, 0.4, -0.02); f.lineTo(0.3, -0.13); f.lineTo(0.4, -0.26); f.quadraticCurveTo(0.2, -0.2, 0, -0.26); slab(lid, f, 0.004, '#cf7763', 0.96, 0.72, 0.5);
  }
  if (s === 'shop') { // 前面一溜布遮阳棚
    for (let i = 0; i < 8; i++) { const a = i / 8, c = i % 2 ? '#fbf0dc' : '#d98876', q = skin(4, 8, (u, v) => { const x = (a + u / 8 - 0.5) * (w + 0.04), e = min(1, v / 0.75), l = 0.06 * sqrt(max(0, 1 - (u * 2 - 1) ** 2)); return [x, h + 0.012 - 0.17 * e - (v > 0.75 ? ((v - 0.75) / 0.25) * (0.03 + l) : 0) + 0.02 * sin(e * PI), d / 2 + 0.03 + 0.16 * e]; }, { flip: true }); bit(g, q, c, 0, 0, 0, null, null, mat.wool); }
    const t = mat.art('sign', 512, 192, (q) => { q.fillStyle = '#b98553'; q.fillRect(0, 0, 512, 192); q.fillStyle = '#fbf0dc'; q.beginPath(); q.roundRect(16, 16, 480, 160, 40); q.fill(); q.fillStyle = '#7a4a2c'; q.font = '600 104px "Kaiti SC","KaiTi","STKaiti",serif'; q.textAlign = 'center'; q.fillText('瓜子铺', 262, 132); at(q, 60, 96, 30, 0.2, ART.seed); at(q, 456, 96, 30, -0.2, ART.seed); }), o = box(lid, 1.1, 0.36, 0.05, t, 0, 0.23, d - 0.12, [-0.12, 0, 0]), v = o.geometry.attributes.uv, n = new PlaneGeometry(1, 1).attributes.uv; for (let i = 0; i < v.count; i++) i < 16 ? v.setXY(i, 0.01, 0.5) : v.setXY(i, n.getX(i % 4), n.getY(i % 4));
  }
  g.userData.lid = lid;
}

// ———————————————— 隧道 ————————————————
const ARC = PI * 1.44, TL = 3.2;
const pipe = (nu, nv, rad, flip, uv) => skin(nu, nv, (u, v) => { const a = (u - 0.5) * ARC, z = (v - 0.5) * TL, q = rad(a, z, v); return [sin(a) * q, 0.52 + cos(a) * q, z * (1 + 0.012 * sin(a * 5))]; }, { flip, uv });
const lip = (g, r, t, c, m) => { for (const s of [-1, 1]) bit(g, new TorusGeometry(r, t, 10, 44, ARC), c, 0, 0.52, (s * TL) / 2, [0, 0, PI / 2 - ARC / 2], null, m); };
function tunnel(g, s) {
  const M = materials(); seed = 17;
  if (s === 'patch') {
    const T = mat.art('patch', 1024, 1024, (c, w) => { const n = 8, k = w / n, cs = ['#e9b8a6', '#f6e7c9', '#a9bd90', '#a8c1cc', '#ecc87c', '#d98876', '#f3ddd0', '#c6d2ae']; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (i * 3 + j * 5 + ((i * j) % 3)) % 8, x = i * k, y = j * k; c.fillStyle = cs[q]; c.fillRect(x, y, k, k); c.save(); c.beginPath(); c.rect(x, y, k, k); c.clip(); const m = x + k / 2, o = y + k / 2; if (q === 1) at(c, m, o, 34, 0, ART.berry); else if (q === 2 || q === 7) for (const [a, b] of [[-28, -28], [28, 28], [-28, 28], [28, -28], [0, 0]]) at(c, m + a, o + b, 13, 0, (e) => ART.daisy(e)); else if (q === 3) at(c, m, o, 42, 0, ART.cloud); else if (q === 0) { c.globalAlpha = 0.35; c.fillStyle = '#fff6e6'; for (let e = 0; e < k; e += 32) { c.fillRect(x + e, y, 16, k); c.fillRect(x, y + e, k, 16); } } else if (q === 4) at(c, m, o, 36, 0.3, (e) => ART.paw(e, '#fff3da')); else if (q === 5) { c.fillStyle = '#fbeedd'; for (let e = 0; e < 16; e++) oval(c, x + 16 + (e % 4) * 32, y + 16 + (e >> 2) * 32, 5, 5); } c.restore(); }
      for (let i = 0; i <= n; i++) { stitch(c, [[i * k + 7, 0], [i * k + 7, w]], 'rgba(255,250,238,.95)', 3, [9, 8]); stitch(c, [[0, i * k + 7], [w, i * k + 7]], 'rgba(255,250,238,.95)', 3, [9, 8]); } weave(c, w, w, 0.06); }, { side: DoubleSide });
    const puff = (a, z, v) => 0.745 + 0.04 * (abs(sin(v * PI * 8)) * abs(sin((a / ARC + 0.5) * PI * 9))) ** 0.45; add(g, pipe(72, 64, puff, 1, [9 / 8, 1]), T); bit(g, pipe(40, 6, () => 0.675, 0, [3, 3]), '#f6ead4', 0, 0, 0, null, null, mat.wool); lip(g, 0.715, 0.06, '#d98876', mat.wool);
    for (const z of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 3.2; ball(g, ['#f6e7c9', '#a9bd90', '#ecc87c'][i % 3], sin(a) * 0.8, 0.52 + cos(a) * 0.8, z * (TL / 2 + 0.02), 0.062, mat.wool, 10); }
    return;
  }
  if (s === 'worm') {
    const n = 6, a = C('#a9bd83'), b = C('#c5d2a0'), q = new Color(), rib = (v) => abs(sin(v * PI * n)) ** 0.5;
    const o = bit(g, pipe(48, 72, (x, z, v) => 0.715 + 0.075 * rib(v), 1, [5, 6]), (x, y, z) => q.copy(a).lerp(b, 0.15 + 0.85 * (Math.floor((z / TL + 0.5) * n) % 2) * rib(max(0, min(1, z / TL + 0.5)))), 0, 0, 0, null, null, mat.wool); fur(g, o, 0.006, 4, [4, 4]);
    bit(g, pipe(40, 6, () => 0.675, 0, [3, 3]), '#f3ebcf', 0, 0, 0, null, null, mat.wool); lip(g, 0.72, 0.065, '#e7c778', mat.wool);
    // 正面是它的脸，圆嘴巴就是洞口
    for (const k of [-1, 1]) { ball(g, '#fffaf0', k * 0.3, 1.31, 1.5, [0.15, 0.16, 0.12], mat.gloss, 18); ball(g, '#3d2c22', k * 0.275, 1.32, 1.59, [0.07, 0.085, 0.05], mat.gloss, 14); ball(g, '#ffffff', k * 0.255, 1.35, 1.635, 0.02, mat.gloss, 8); ball(g, '#e5a08c', k * 0.63, 0.95, 1.6, [0.1, 0.075, 0.05], mat.wool); cord(g, [[k * 0.17, 1.27, 1.35], [k * 0.22, 1.5, 1.36], [k * 0.33, 1.62, 1.4]], 0.02, '#8a9c62'); ball(g, '#dc8f78', k * 0.34, 1.64, 1.4, 0.065, mat.wool); }
    for (let i = 0; i < 5; i++) flower(g, 0.06 * sin(i * 2), 1.318, -1.33 + i * 0.533, 0.12, [0, i, 0], ['#fff8ec', '#f3c6bd', '#f6dc96'][i % 3], '#d99a3c', mat.wool); 
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) ball(g, '#dc9a80', k * 0.69, 0.07, -1.33 + i * 0.533, [0.09, 0.07, 0.11], mat.wool, 10);
    return;
  }
  const birch = s === 'birch', T = birch ? mat.art('birch', 512, 512, (c, w) => { c.fillStyle = '#f1eadc'; c.fillRect(0, 0, w, w); for (let i = 0; i < 120; i++) { c.fillStyle = i % 2 ? 'rgba(214,194,164,.25)' : 'rgba(255,255,255,.4)'; c.fillRect(rnd() * w, 0, 3 + rnd() * 14, w); } for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(${70 + rnd() * 40},${58 + rnd() * 30},52,${0.35 + rnd() * 0.5})`; oval(c, rnd() * w, rnd() * w, 1.5 + rnd() * 3, 7 + rnd() * 30); } for (let i = 0; i < 6; i++) { const x = rnd() * w, y = rnd() * w; c.fillStyle = 'rgba(66,52,46,.85)'; oval(c, x, y, 11, 26); c.fillStyle = 'rgba(150,120,95,.9)'; oval(c, x, y, 5, 14); } }, { side: DoubleSide }) : M.cork;
  const rad = (a, z) => 0.76 * (1 + (birch ? 0.018 : 0.045) * sin(a * 9 + z * 2) * cos(z * 3.1 + a));
  const o = pipe(48, 16, rad, 1), U = o.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i) * 1.6, U.getX(i) * 1.5); add(g, o, T); add(g, pipe(40, 14, () => 0.66, 0), birch ? once('birchIn', () => std({ color: 0xe3c79b, roughness: 1, side: DoubleSide })) : M.corkIn); lip(g, 0.71, 0.058, birch ? '#d9b98a' : '#8f6b48');
  // 顶上一条青苔，开着小花，长着蘑菇
  const top = (x, z) => 0.52 + sqrt(max(0.1, rad(x, z) ** 2 - x * x)), n = (x, z) => sin(z * 3.7 + x * 5) * 0.5 + cos(z * 7.1 - x * 3) * 0.3;
  const moss = skin(18, 60, (u, v) => { const z = (v - 0.5) * 2.7, W = 0.3 + 0.09 * sin(z * 4.3) + 0.06 * sin(z * 9 + 1), e = sqrt(max(0, 1 - abs(v * 2 - 1) ** 6)), x = (u - 0.5) * 2 * W * e + 0.08 * sin(z * 2.2), k = max(0, 1 - (u * 2 - 1) ** 4) * e; return [x, top(x, z) - 0.03 + (0.085 + 0.022 * n(x, z)) * k, z]; }, { flip: true, uv: [1.4, 5] });
  const a = C('#7f965a'), b = C('#aebd7b'), q = new Color(), m = bit(g, moss, (x, y, z) => q.copy(a).lerp(b, 0.5 + 0.5 * n(x, z)), 0, 0, 0, null, null, mat.wool); fur(g, m, 0.011, 5, [3, 3], 0.12);
  for (const [x, z, k] of [[0.05, -1.05, 0], [0.18, -0.72, 1], [-0.12, -0.38, 0], [0.14, 0.12, 0], [-0.05, 0.62, 1], [0.16, 0.92, 0], [-0.1, 1.16, 1]]) flower(g, x, top(x, z) + 0.095, z, 0.1 + 0.02 * k, [0.15, z * 4, -x], birch ? ['#f3c6bd', '#fff8ec'][k] : ['#fffaf0', '#f6dc96'][k]);
  for (const [x, z, k] of [[-0.1, -0.02, 1], [-0.24, 0.16, 0.72], [0.24, -0.98, 0.7]]) { const y = top(x, z); bit(g, new CylinderGeometry(0.035 * k, 0.05 * k, 0.2 * k, 10), '#f6ead4', x, y + 0.1 * k, z); ball(g, birch ? '#d9a35c' : '#c9705f', x, y + 0.2 * k, z, [0.13 * k, 0.09 * k, 0.13 * k], undefined, 14); for (let i = 0; i < 5; i++) ball(g, '#fff5e4', x + cos(i * 1.3 + 0.6) * 0.075 * k, y + 0.265 * k, z + sin(i * 1.3 + 0.6) * 0.075 * k, 0.018 * k, undefined, 6); }
  for (let i = 0; i < 8; i++) { const z = -1.2 + i * 0.35, k = i % 2 ? 1 : -1; leaf(g, i % 3 ? '#8ba764' : '#a3b87c', k * 0.2, top(k * 0.2, z) + 0.05, z, 0.27, (k > 0 ? 0 : PI) + sin(i * 3) * 0.7, -0.35); }
}

// ———————————————— 绒布洞窝（新）————————————————
// 前面敞着大口，后面收拢；里头比纸箱还宽一点，路线跟纸箱一样
const PK = { w: 1.27, h: 1.06, z0: -1.07, z1: 0.8 };
const POCKET = {
  bunny: { out: ['#ecdfcf', '#f6ecdf'], lip: '#fbf4e8', inn: '#f3cfc4', mat: '#e6b3a6' },
  frog: { out: ['#a3b87f', '#b9c997'], lip: '#cbd8ab', inn: '#f6eccb', mat: '#dce3bd' },
  shark: { out: ['#8fa6b5', '#a6bac5'], lip: '#f3f1e8', inn: '#c9776f', mat: '#de948a' },
  toast: { out: ['#c58f56', '#d6a76c'], lip: '#b57c44', inn: '#f6e0b4', mat: '#ecc98f' },
};
const cave = (u, v, o = 0) => { const t = (PK.z1 - (PK.z0 + (PK.z1 - PK.z0) * v)) / (PK.z1 - PK.z0), k = (1 - t ** 3.6) ** (1 / 2.4), a = u * PI, e = 0.8; const c = cos(a), n = sin(a); return [-sign(c) * abs(c) ** e * (PK.w * k - o), 0.03 + n ** e * max(0, PK.h * k - o), PK.z0 + (PK.z1 - PK.z0) * v + (o ? o * (1 - v) : 0)]; };
function pocket(g, s) {
  if (!POCKET[s]) s = 'bunny'; const P = POCKET[s], a = C(P.out[0]), b = C(P.out[1]), q = new Color(), bow = (v) => 1 - (1 - v) ** 2;
  const o = bit(g, skin(56, 34, (u, v) => cave(u, bow(v)), { flip: true, uv: [5, 3] }), (x, y, z) => (s === 'shark' && y < 0.3 ? q.set('#eef0ea') : q.copy(a).lerp(b, min(1, y))), 0, 0, 0, null, null, mat.wool); fur(g, o, 0.008, 4, [3.4, 3.4]);
  bit(g, skin(48, 24, (u, v) => cave(u, bow(v), 0.05), { uv: [4, 3] }), P.inn, 0, 0, 0, null, null, mat.wool);
  // 口沿卷一圈厚边，底下垫子伸出来一点
  const edge = []; for (let i = 0; i <= 24; i++) { const [x, y] = cave(i / 24, 1, 0.02); edge.push([x, y, PK.z1 + 0.01]); }
  const roll = cord(g, edge, 0.085, P.lip, mat.wool, 60); roll.geometry.attributes.uv.array.forEach((_, i, L) => { L[i] *= i % 2 ? 0.5 : 6; }); fur(g, roll, 0.008, 4, [2, 2]);
  const pad = skin(44, 8, (u, v) => { const t = u * TAU, d = sqrt(v), n = 2.6, c = cos(t), w = sin(t); return [sign(c) * abs(c) ** (2 / n) * 1.2 * d, 0.03 + 0.032 * sqrt(max(0, 1 - v ** 5)), 0.0 + sign(w) * abs(w) ** (2 / n) * (w > 0 ? 1.07 : 1.02) * d]; }, { flip: true, uv: [4, 1], close: true });
  bit(g, pad, P.mat, 0, 0, 0, null, null, mat.wool).castShadow = false;
  const F = PK.z1;
  if (s === 'bunny') {
    // 两只长耳朵从头顶搭下来
    const E = new CatmullRomCurve3([[0.36, 1.08], [0.5, 1.36], [0.82, 1.42], [1.1, 1.2], [1.27, 0.86], [1.3, 0.56]].map(([x, y]) => new Vector3(x, y, 0))), ear = (k, w, t, z) => skin(20, 26, (u, v) => { const c = E.getPoint(v), d = E.getTangent(v), a = u * TAU, r = w * (0.62 + 0.55 * v) * (1 - abs(2 * v - 1) ** 7) ** 0.5; return [k * (c.x - d.y * cos(a) * r), c.y + d.x * cos(a) * r, z + sin(a) * t * (1 - abs(2 * v - 1) ** 7) ** 0.5]; }, { flip: k > 0, uv: [2, 3], close: true });
    for (const k of [-1, 1]) { fur(g, bit(g, ear(k, 0.17, 0.065, F - 0.03), '#e9dac8', 0, 0, 0, null, null, mat.wool), 0.007, 3, [2, 2]); bit(g, ear(k, 0.09, 0.05, F + 0.035), '#e9ada0', 0, 0, 0, null, null, mat.wool); }
    for (const k of [-1, 1]) { ball(g, '#3d2a21', k * 0.27, 1.17, F + 0.035, [0.06, 0.07, 0.06], mat.gloss); ball(g, '#ffffff', k * 0.25, 1.205, F + 0.085, 0.016, mat.gloss, 6); ball(g, '#e79f91', k * 0.45, 1.09, F + 0.075, [0.085, 0.05, 0.045], mat.wool); } ball(g, '#cf7d72', 0, 1.13, F + 0.1, [0.06, 0.04, 0.045], mat.gloss); ball(g, '#fffaf2', 0, 0.5, PK.z0 - 0.02, 0.15, mat.wool, 16);
  } else if (s === 'frog') {
    for (const k of [-1, 1]) { ball(g, '#a3b87f', k * 0.52, 1.13, F - 0.12, [0.23, 0.22, 0.19], mat.wool, 20); ball(g, '#fffaf0', k * 0.52, 1.17, F - 0.0, [0.155, 0.155, 0.1], mat.gloss, 18); ball(g, '#3d3226', k * 0.5, 1.17, F + 0.07, [0.075, 0.085, 0.045], mat.gloss, 14); ball(g, '#ffffff', k * 0.47, 1.205, F + 0.112, 0.02, mat.gloss, 8); ball(g, '#e29482', k * 0.98, 0.82, F + 0.075, [0.11, 0.07, 0.06], mat.wool); for (const t of [-0.11, 0, 0.11]) ball(g, '#b9c997', k * 1.1 + t, 0.045, 0.97 - abs(t) * 0.5, [0.06, 0.04, 0.09], mat.wool, 10); }
    for (const k of [-1, 1]) ball(g, '#7d9160', k * 0.06, 1.12, F + 0.09, 0.014, mat.gloss, 6);
  } else if (s === 'shark') {
    // 嘴里两排软软的布牙
    for (let i = 1; i < 12; i++) { const [x, y] = cave(i / 12, 1, 0.09), l = i % 2 ? 0.2 : 0.16, t = new CylinderGeometry(0, 0.095, l, 10); t.scale(1, 1, 0.45); const dx = -x, dy = 0.42 - y; bit(g, t, '#fffdf5', x + dx * 0.05, y + dy * 0.05, F + 0.035, [0, 0, atan2(-dx, dy)], null, mat.wool); }
    const f = new Shape(); f.moveTo(-0.34, 0); f.quadraticCurveTo(-0.05, 0.16, -0.12, 0.52); f.quadraticCurveTo(0.3, 0.36, 0.34, -0.03); slab(g, f, 0.12, '#8fa6b5', -0.06, 1.0, 0.0, [0, PI / 2, 0], mat.wool);
    for (const k of [-1, 1]) { ball(g, '#fffaf0', k * 0.6, 1.09, F - 0.13, [0.13, 0.14, 0.11], mat.gloss, 16); ball(g, '#2f2a2a', k * 0.6, 1.12, F - 0.05, [0.075, 0.09, 0.06], mat.gloss); ball(g, '#ffffff', k * 0.575, 1.155, F + 0.005, 0.019, mat.gloss, 6); for (let i = 0; i < 3; i++) cord(g, [[k * 1.262, 0.42, 0.42 - i * 0.14], [k * 1.215, 0.6, 0.43 - i * 0.14], [k * 1.1, 0.74, 0.42 - i * 0.14]], 0.013, '#6f8898', undefined, 6); }
  } else {
    for (const k of [-1, 1]) { ball(g, '#4a3022', k * 0.24, 1.15, F + 0.07, [0.055, 0.068, 0.055], mat.gloss); ball(g, '#ffffff', k * 0.225, 1.185, F + 0.115, 0.015, mat.gloss, 6); ball(g, '#ea9c84', k * 0.43, 1.08, F + 0.085, [0.085, 0.05, 0.04], mat.wool); } cord(g, [[-0.08, 1.12, F + 0.115], [0, 1.075, F + 0.12], [0.08, 1.12, F + 0.115]], 0.016, '#5b3c2b', undefined, 10);
    // 一块化开的黄油搭在上面
    const p = skin(20, 20, (u, v) => { const x = (u - 0.5) * 0.72, z = (v - 0.5) * 0.66, d = hypot(x / 0.36, z / 0.33), e = max(0, 1 - max(abs(x) / 0.36, abs(z) / 0.33) ** 10) ** 0.4; void d; return [x + 0.12, 1.055 + 0.075 * e - 0.05 * x * x, z - 0.05]; }, { flip: true }); bit(g, p, '#f3d683', 0, 0, 0, null, null, mat.gloss);
  }
  const N = new Group(); N.position.y = 0.055; N.scale.setScalar(0.72); g.add(N); g.userData.nest = N;
}

// ———————————————— 蘑菇小屋、茶壶屋（新）————————————————
// 圆墙：r(y) 是半径，正面开一个拱门（半宽 .5，到 cy 处起拱）
const DOOR_R = 0.5, DOOR_Y = 0.56;
function drum(r, H, o = 0, { flip, uv = [1, 1] } = {}) {
  const th = Math.asin(DOOR_R / r(DOOR_Y)), cols = []; for (let i = 0; i <= 18; i++) cols.push([-th + (i / 18) * th * 2, 1]); for (let i = 0; i <= 44; i++) cols.push([th + (i / 44) * (TAU - 2 * th), 0]); const rows = 18, n = cols.length, pos = [], st = [], idx = [];
  for (let j = 0; j <= rows; j++) cols.forEach(([a, d], i) => { const x = r(DOOR_Y) * sin(a), y0 = d ? DOOR_Y + sqrt(max(0, DOOR_R ** 2 - x * x)) : 0, y = y0 + (H - y0) * (j / rows), q = r(y) - o; pos.push(sin(a) * q, y, cos(a) * q); st.push((a / TAU + 0.5) * uv[0], (y / H) * uv[1]); if (j < rows && i < n - 1) { const k = j * n + i; flip ? idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1) : idx.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); } });
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(st, 2)); g.computeVertexNormals(); return g;
}
const doorway = (p, r, t, c, m, o = 0.02) => { const L = [], put = (x, y) => { const q = r(y) + o; L.push([x, y, sqrt(max(0, q * q - x * x))]); }; for (let i = 0; i < 4; i++) put(-DOOR_R, 0.05 + (i / 4) * (DOOR_Y - 0.05)); for (let i = 0; i <= 14; i++) { const a = PI - (i / 14) * PI; put(cos(a) * DOOR_R, DOOR_Y + sin(a) * DOOR_R); } for (let i = 3; i >= 0; i--) put(DOOR_R, 0.05 + (i / 4) * (DOOR_Y - 0.05)); return cord(p, L, t, c, m, 50); };
// 圆形的门（鼠从正前方进，绕半圈盘在正中）
const roundWay = (z, y = 0.05) => ({ from: [0, z + 0.85], seats: [[0, y, -0.45, -PI / 2]], ways: [{
  curl: 1, in: [[0, 0, z + 0.2], [0.03, y, z - 0.25], [0.26, y, 0.45], [0.4, y, -0.03], [0.28, y, -0.35], [0, y, -0.46], [-0.29, y, -0.34], [-0.4, y, -0.04]],
  out: [[-0.33, y, 0.37], [-0.08, y, z - 0.3], [0, 0, z + 0.2], [0, 0, z + 0.9]],
}] });
const MUSH = {
  cocoa: { cap: ['#a9765a', '#c0916f'], dot: '#fbeeda', body: ['#f3e6cf', '#d9c09a'], trim: '#a8704f', gill: '#f0ddc0' },
  pink: { cap: ['#dc9a92', '#ecb9ad'], dot: '#fffaf0', body: ['#f9eee0', '#e3c9ab'], trim: '#c98478', gill: '#fbe6da' },
  berry: { cap: ['#cf5f58', '#dd7a6e'], dot: '#fbe3ae', body: ['#f8ecd9', '#dfc4a0'], trim: '#8ba46c', gill: '#f6d5c8' },
  acorn: { cap: ['#8f6845', '#a57d55'], dot: '#7b5738', body: ['#d9a868', '#a8743d'], trim: '#7f5a3b', gill: '#b98f60' },
};
function mushroom(g, s) {
  if (!MUSH[s]) s = 'cocoa'; const M = materials(), P = MUSH[s], H = 1.2, r = (y) => 1.2 + 0.075 * (1 - y / H) ** 2 + 0.03 * sin(y * 2.6), F = r(0);
  cyl(g, F + 0.03, F + 0.05, 0.045, M.oak, 0, 0.0225, 0, null, 48);
  const T = once('stem' + s, () => { const m = std({ map: wood(...P.body, [1, 1], 1), roughness: 0.85 }); m.map.center.set(0.5, 0.5); m.map.rotation = PI / 2; m.map.repeat.set(1, 4); return m; });
  add(g, drum(r, H, 0, { uv: [5, 1] }), T); bit(g, drum(r, H, 0.055, { flip: true }), P.gill, 0, 0, 0, null, null, mat.wool); doorway(g, r, 0.055, P.trim);
  const rug = add(g, new CylinderGeometry(1.0, 1.0, 0.01, 40), mat.art('mrug' + s, 256, 256, (c, w) => { c.fillStyle = P.cap[1]; c.fillRect(0, 0, w, w); c.fillStyle = P.cap[0]; oval(c, 128, 128, 92, 92); c.fillStyle = P.cap[1]; oval(c, 128, 128, 78, 78); for (let i = 0; i < 7; i++) at(c, 128 + (i ? cos((i / 6) * TAU) * 56 : 0), 128 + (i ? sin((i / 6) * TAU) * 56 : 0), i ? 14 : 30, i, ART.daisy); stitch(c, Array.from({ length: 41 }, (_, i) => [128 + cos((i / 40) * TAU) * 108, 128 + sin((i / 40) * TAU) * 108]), '#fff8ea', 4, [9, 8]); nap(c, w, w, 3000); }), 0, 0.047, 0); rug.castShadow = false;
  // 墙边一扇小圆窗（画上去的，晚上有光），墙脚长着草和小花
  for (const a of [-0.95, 0.95]) { const q = r(0.72) + 0.012, x = sin(a) * q, z = cos(a) * q, w = new Group(); w.position.set(x, 0.72, z); w.rotation.y = a; add(w, new CylinderGeometry(0.165, 0.165, 0.014, 24), mat.pane, 0, 0, 0, [PI / 2, 0, 0]).castShadow = false; bit(w, new TorusGeometry(0.17, 0.03, 8, 26), P.trim, 0, 0, 0.005); bit(w, new CylinderGeometry(0.012, 0.012, 0.32, 6), P.trim, 0, 0, 0.012); bit(w, new CylinderGeometry(0.012, 0.012, 0.32, 6), P.trim, 0, 0, 0.012, [0, 0, PI / 2]); melt(g, w); }
  for (const a of [-0.6, -0.72, 0.62, 1.5, -1.5, 2.4, -2.5]) { const q = F + 0.03, x = sin(a) * q, z = cos(a) * q; for (let i = 0; i < 3; i++) leaf(g, i % 2 ? '#8ba764' : '#a3b87c', x, 0.04, z, 0.2, -a + PI / 2 + (i - 1) * 1.1 + PI, 0.95); if (abs(a) < 1) flower(g, x, 0.17, z, 0.07, [0.7, a, 0], a > 0 ? '#f3c6bd' : '#fffaf0'); }
  const lid = new Group(); lid.position.set(0, H, -1.25); g.add(lid);
  const R = 1.44, dome = 0.76, Z = 1.25, a = C(P.cap[0]), b = C(P.cap[1]), q = new Color();
  const cap = (u, v) => { const t = u * TAU, d = sin((v * PI) / 2), y = s === 'acorn' ? (1 - d ** 2.6) * 0.62 : (1 - d ** 2.3) * dome, e = v > 0.96 ? 1 - (v - 0.96) * 0.3 : 1; return [cos(t) * R * d * e, y + 0.02 + (s === 'berry' ? 0.05 * (1 - d) : 0), Z + sin(t) * R * d * e]; };
  const top = (x, z) => { const d = min(1, hypot(x, z) / R); return (s === 'acorn' ? (1 - d ** 2.6) * 0.62 : (1 - d ** 2.3) * dome) + 0.02 + (s === 'berry' ? 0.05 * (1 - d) : 0); };
  const o = bit(lid, skin(64, 24, cap, { flip: true, uv: [6, 2], close: true }), (x, y, z) => q.copy(b).lerp(a, min(1, y * 1.5)), 0, 0, 0, null, null, mat.wool); if (s !== 'acorn') fur(lid, o, 0.007, 4, [2.6, 2.6]);
  bit(lid, new TorusGeometry(R - 0.035, 0.055, 10, 56), P.cap[1], 0, 0.02, Z, [PI / 2, 0, 0], null, mat.wool);
  // 伞底的褶子
  const gill = skin(120, 3, (u, v) => { const t = u * TAU, d = 0.01 + (R - 0.07) * v; return [cos(t) * d, -0.02 + 0.03 * (1 - v) + 0.012 * v * sin(u * TAU * 40), Z + sin(t) * d]; }); bit(lid, gill, P.gill, 0, 0, 0, null, null, once('gill', () => std({ vertexColors: true, side: DoubleSide, roughness: 1 })));
  if (s === 'berry') {
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9 + k * 5; i++) { const t = ((i + (k % 2) / 2) / (9 + k * 5)) * TAU, d = 0.58 + k * 0.24, x = cos(t) * d, z = sin(t) * d, m = ball(lid, P.dot, x, top(x, z) + 0.012, Z + z, [0.027, 0.018, 0.05], mat.gloss, 8); m.rotation.set(0, PI / 2 - t, 0); m.rotateX(0.5 * d); }
    for (let i = 0; i < 7; i++) leaf(lid, i % 2 ? '#8ba764' : '#9cb575', 0, top(0, 0) + 0.03, Z, 0.62, (i / 7) * TAU, -0.06); cord(lid, [[0, top(0, 0), Z], [0.02, top(0, 0) + 0.13, Z], [0.1, top(0, 0) + 0.2, Z + 0.03]], 0.05, '#7f9a59');
  } else if (s === 'acorn') {
    // 橡碗的鳞片，一圈压一圈
    const e = new SphereGeometry(1, 8, 6); e.scale(0.13, 0.035, 0.15); const m = batch(new InstancedMesh(e, once('scale', () => std({ roughness: 0.85 })), 220)), I = new Matrix4(), Y = new Vector3(), X = new Vector3(), W = new Vector3(), c = new Color(); let n = 0; seed = 9;
    for (let k = 0; k < 8; k++) { const d = 0.16 + k * 0.175, cnt = Math.round((d * TAU) / 0.215); for (let i = 0; i < cnt; i++) { const t = ((i + (k % 2) / 2) / cnt) * TAU, x = cos(t) * d, z = sin(t) * d, sl = (top(cos(t) * (d + 0.03), sin(t) * (d + 0.03)) - top(x, z)) / 0.03; W.set(cos(t), sl, sin(t)).normalize(); X.set(-sin(t), 0, cos(t)); Y.crossVectors(W, X); if (Y.y < 0) { Y.negate(); X.negate(); } I.makeBasis(X, Y, W).setPosition(x, top(x, z) + 0.012, Z + z); m.setMatrixAt(n, I); m.setColorAt(n++, c.set(P.cap[0]).lerp(b, rnd() * 0.9)); } }
    m.count = n; m.castShadow = m.receiveShadow = true; lid.add(m); cord(lid, [[0, 0.58, Z], [0.02, 0.72, Z], [0.09, 0.82, Z + 0.02]], 0.06, '#7b5738'); leaf(lid, '#a8b57a', 0.06, 0.7, Z, 0.5, -0.5, 0.1); leaf(lid, '#c79a55', 0.04, 0.69, Z, 0.42, -2, 0.05);
  } else for (const [t, d, k] of [[1.57, 0.5, 0.2], [0.75, 0.86, 0.16], [2.45, 0.9, 0.19], [1.62, 1.12, 0.13], [0.1, 0.6, 0.17], [3.3, 0.55, 0.16], [4.6, 0.7, 0.2], [5.6, 0.98, 0.15], [3.75, 1.05, 0.16], [0.35, 1.2, 0.1], [2.85, 1.22, 0.1], [1.15, 1.24, 0.08], [2.02, 1.24, 0.09]]) { const x = cos(t) * d, z = sin(t) * d, e = 0.02, nx = -(top(x + e, z) - top(x - e, z)) / (2 * e), nz = -(top(x, z + e) - top(x, z - e)) / (2 * e), m = ball(lid, P.dot, x, top(x, z), Z + z, [k, 0.035, k], mat.wool, 18); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(nx, 1, nz).normalize()); }
  const N = new Group(); N.position.y = 0.055; N.scale.setScalar(0.72); g.add(N); g.userData.lid = lid; g.userData.nest = N;
}

const POT = {
  daisy: { bg: '#fbf5ea', trim: '#9db08a', knob: '#e3ab45', inn: '#efe3cf', draw(g, w, h) { for (let i = 0; i < 26; i++) { const x = ((i + 0.5) / 26) * w, y = h * (0.3 + 0.42 * ((i * 0.618) % 1)); g.strokeStyle = '#94a97a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y + 34, x - 6, y + 62); g.stroke(); at(g, x + 10, y + 42, 15, 0.7, ART.leaf); at(g, x, y, 24, i, (q) => ART.daisy(q, i % 3 ? '#ffffff' : '#f4cfc5')); g.strokeStyle = 'rgba(170,140,110,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 24, 0, 7); g.stroke(); } } },
  blue: { bg: '#f6f3ea', trim: '#6f8ea6', knob: '#6f8ea6', inn: '#e6e4da', draw(g, w, h) { const c = '#6f8ea6'; for (let i = 0; i < 12; i++) { const x = ((i + 0.5) / 12) * w; g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 84, h * 0.6); g.bezierCurveTo(x - 40, h * 0.2, x + 40, h * 0.95, x + 86, h * 0.6); g.stroke(); at(g, x, h * 0.42, 34, i, (q) => ART.daisy(q, c, '#f6f3ea')); at(g, x + 50, h * 0.72, 17, 0.8, (q) => ART.leaf(q, '#8fa9bb')); at(g, x - 50, h * 0.36, 17, 2.4, (q) => ART.leaf(q, '#8fa9bb')); } g.fillStyle = c; for (let i = 0; i < 64; i++) oval(g, (i / 64) * w, h * 0.09, 6, 6); } },
  berry: { bg: '#f9dcd2', trim: '#d57f78', knob: '#d4685f', inn: '#fbeadf', draw(g, w, h) { for (let i = 0; i < 22; i++) { const x = ((i + 0.5) / 22) * w; if (i % 2) at(g, x, h * (0.34 + 0.3 * ((i * 0.37) % 1)), 32, 0.2 - (i % 3) * 0.2, ART.berry); else at(g, x, h * (0.34 + 0.36 * ((i * 0.53) % 1)), 20, i, ART.daisy); } g.fillStyle = '#fff6ea'; for (let i = 0; i < 40; i++) { const x = (i / 40) * w; g.fillRect(x, 0, w / 80, h * 0.13); } } },
  clay: { bg: '#c98f6b', trim: '#8f5d42', knob: '#f1e2c8', inn: '#b67d5b', draw(g, w, h) { for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? 'rgba(100,58,36,.2)' : 'rgba(255,226,196,.22)'; oval(g, rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); } g.fillStyle = '#f1e2c8'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.27 + 0.07 * sin((x / w) * TAU * 9) + 0.04 * sin((x / w) * TAU * 17 + 1))); g.lineTo(w, 0); g.fill(); for (let i = 0; i < 9; i++) at(g, ((i + 0.5) / 9) * w, h * 0.62, 28, 0.1, (q) => ART.paw(q, '#f1e2c8')); } },
};
function teapot(g, s) {
  if (!POT[s]) s = 'daisy'; const P = POT[s], H = 1.14, r = (y) => 1.08 + 0.2 * sin(min(1, (y + 0.12) / 1.3) * PI) ** 0.8, clay = s === 'clay', gl = clay ? mat.plain : mat.gloss;
  const T = mat.art('pot' + s, 2048, 512, (c, w, h) => { c.fillStyle = P.bg; c.fillRect(0, 0, w, h); P.draw(c, w, h); }, { roughness: clay ? 0.7 : 0.24, side: DoubleSide });
  bit(g, new CylinderGeometry(1.1, 1.06, 0.045, 48), P.trim, 0, 0.0225, 0, null, null, gl); add(g, drum(r, H), T); bit(g, drum(r, H, 0.05, { flip: true }), P.inn, 0, 0, 0, null, null, gl); doorway(g, r, 0.05, P.trim, gl);
  bit(g, new TorusGeometry(r(H) - 0.02, 0.045, 10, 56), P.trim, 0, H, 0, [PI / 2, 0, 0], null, gl);
  // 壶嘴朝右，把手朝左
  const spout = skin(24, 24, (u, v) => { const a = u * TAU, t = v, x = 1.12 + 0.72 * t + 0.06 * sin(t * PI), y = 0.42 + 0.72 * t * t + 0.12 * t, k = 0.25 * (1 - t) + 0.125 * t + 0.02 * (t > 0.92 ? (t - 0.92) * 12 : 0), dx = 0.72, dy = 1.44 * t + 0.12, l = hypot(dx, dy); return [x + (cos(a) * k * -dy) / l, y + (cos(a) * k * dx) / l, sin(a) * k]; }, { uv: [0.001, 0.001], close: true }); bit(g, spout, P.bg, 0, 0, 0, null, null, once('spout', () => std({ vertexColors: true, side: DoubleSide, roughness: 0.28 }))); bit(g, new TorusGeometry(0.14, 0.026, 8, 24), P.trim, 1.845, 1.255, 0, null, null, gl).rotation.set(0, PI / 2, 1.135, 'ZYX');
  cord(g, [[-1.12, 1.0, 0], [-1.5, 1.12, 0], [-1.82, 0.92, 0], [-1.8, 0.55, 0], [-1.5, 0.33, 0], [-1.18, 0.34, 0]], 0.085, P.trim, gl, 36);
  const rug = add(g, new CylinderGeometry(0.98, 0.98, 0.01, 40), mat.art('trug' + s, 256, 256, (c, w) => { c.fillStyle = P.trim; c.fillRect(0, 0, w, w); c.fillStyle = '#f4e3c6'; for (let i = 0; i < 24; i++) oval(c, 128 + cos((i / 24) * TAU) * 109, 128 + sin((i / 24) * TAU) * 109, 7, 7); c.fillStyle = '#ecd6b2'; oval(c, 128, 128, 90, 90); c.fillStyle = '#f4e3c6'; oval(c, 128, 128, 76, 76); at(c, 128, 124, 40, 0, (q) => ART.paw(q, P.trim)); nap(c, w, w, 2500); }), 0, 0.047, 0); rug.castShadow = false;
  const lid = new Group(), Z = 1.06; lid.position.set(0, H + 0.02, -Z); g.add(lid); const R = r(H) - 0.0;
  const dome = skin(56, 16, (u, v) => { const a = u * TAU, d = sin((v * PI) / 2); return [cos(a) * R * d, 0.42 * sqrt(max(0, 1 - d * d)) ** 1.1 + 0.02, Z + sin(a) * R * d]; }, { close: true, uv: [2, 1] }), U = dome.attributes.uv, Q = dome.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, 0.5 + Q.getX(i) / 2.7, 0.5 - (Q.getZ(i) - Z) / 2.7);
  add(lid, dome, mat.art('potlid' + s, 768, 768, (c, w) => {
    c.fillStyle = P.bg; c.fillRect(0, 0, w, w); const m = w / 2, ring = (n, d, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; at(c, m + cos(a) * d, m + sin(a) * d, 1, a + PI / 2, (q) => f(q, i)); } }, k = (r, f) => (q) => { q.scale(r, r); f(q); };
    if (clay) { c.fillStyle = '#f1e2c8'; c.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU, d = 178 + 22 * sin(a * 7) + 10 * sin(a * 12 + 1); c.lineTo(m + cos(a) * d, m + sin(a) * d); } c.fill(); ring(8, 252, k(24, (q) => ART.paw(q, '#f1e2c8'))); }
    else if (s === 'blue') { ring(9, 222, k(38, (q) => ART.daisy(q, P.trim, P.bg))); ring(9, 222, (q) => { q.rotate(0.35); q.translate(0, 0); }); ring(18, 296, k(12, (q) => ART.leaf(q, '#8fa9bb'))); ring(24, 140, k(6, (q) => { q.fillStyle = P.trim; oval(q, 0, 0, 1, 1); })); }
    else { ring(8, 225, (q, i) => (i % 2 && s === 'berry' ? k(40, ART.berry)(q) : k(s === 'berry' ? 28 : 36, (e) => ART.daisy(e, i % 2 ? '#f4cfc5' : '#ffffff'))(q))); ring(s === 'berry' ? 8 : 16, 295, k(15, (q) => ART.leaf(q))); c.strokeStyle = P.trim; c.lineWidth = 6; c.beginPath(); c.arc(m, m, 128, 0, 7); c.stroke(); }
  }, { roughness: clay ? 0.7 : 0.24 }));
  bit(lid, new CylinderGeometry(R - 0.03, R - 0.03, 0.02, 48), P.inn, 0, 0.0, Z, null, null, gl); bit(lid, new TorusGeometry(R * 0.985, 0.045, 10, 56), P.trim, 0, 0.035, Z, [PI / 2, 0, 0], null, gl);
  if (s === 'berry') { ball(lid, '#d4685f', 0, 0.55, Z, [0.15, 0.16, 0.15], mat.gloss, 18); for (let i = 0; i < 6; i++) leaf(lid, '#8ba764', 0, 0.68, Z, 0.17, (i / 6) * TAU, -0.2); }
  else if (s === 'daisy') { bit(lid, new CylinderGeometry(0.05, 0.07, 0.12, 12), P.trim, 0, 0.47, Z, null, null, gl); flower(lid, 0, 0.56, Z, 0.2, [0.35, 0, 0], '#fffaf0', '#e3ab45', mat.gloss); } else { bit(lid, new CylinderGeometry(0.06, 0.09, 0.1, 14), P.trim, 0, 0.46, Z, null, null, gl); ball(lid, P.knob, 0, 0.57, Z, [0.13, 0.11, 0.13], gl, 18); }
  const N = new Group(); N.position.y = 0.055; N.scale.setScalar(0.7); g.add(N); g.userData.lid = lid; g.userData.nest = N;
}

// 老五样只换 build；后三件是整条的。also：除了睡觉，想躲一躲的时候也会钻进来
export const SLEEP_LOOKS = { house, bed, hammock, box: carton, tunnel };
export const SLEEP_NEW = {
  pocket: { name: '绒布洞窝', cost: 5, size: [3, 2.5], only: 'rats', solids: [[0, 0, 1.3, 1.08]],
    room: [1.18, 0.98, 0.46], floor: () => 0.05, climb: (x, z) => (z < 1.04 ? 0.05 : 0),
    spots: [{ act: 'sleep', also: 'hide', inside: true, ...roundWay(1.05, 0.05) }], build: pocket,
  },
  mushroom: { name: '蘑菇小屋', cost: 8, size: [3, 3], solids: [[0, 0, 1.3, 1.3]],
    room: [0.98, 0.98, 0.46], floor: () => 0.05, climb: (x, z) => (z < 1.34 ? 0.05 : 0),
    spots: [{ act: 'sleep', also: 'hide', inside: true, ...roundWay(1.25, 0.05) }], build: mushroom,
  },
  teapot: { name: '茶壶屋', cost: 8, size: [4, 3], only: 'hamster', solids: [[0, 0, 1.28, 1.28], [0, 0, 1.92, 0.27]],
    room: [0.96, 0.96, 0.46], floor: () => 0.05, climb: (x, z) => (z < 1.14 ? 0.05 : 0),
    spots: [{ act: 'sleep', also: 'hide', inside: true, ...roundWay(1.2, 0.05) }], build: teapot,
  },
};
// 有盖子的矮屋顶下最多掀多大，见 furniture.js 的 lidMax
export const SLEEP_LIDS = { mushroom: [1.4, 2.72], teapot: [1.2, 2.36] };
