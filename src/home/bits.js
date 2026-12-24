// 毛毡、松枝、木头小东西：一件件拼好，按料子并成一两个网格，颜色写在顶点上，全窝只用这几种材质。正面都朝 +z
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, Matrix3, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { plush, reseed, rnd } from './textures.js';
const { PI, sin, cos, abs, max, floor } = Math;

let S;
export const stuff = () => (S ||= {
  felt: new MeshStandardMaterial({ map: (reseed(77), plush('#ffffff', [1.5, 1.5])), vertexColors: true, roughness: 1, side: DoubleSide }), // 毛毡、纸、木头
  glaze: new MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }), // 陶、浆果、彩球
  lit: new MeshBasicMaterial({ vertexColors: true }), // 自己会亮的
});
// 用过的外形留一份，拼的时候抄
const stock = new Map(), geo = (key, make) => { if (!stock.has(key)) stock.set(key, make()); return stock.get(key); };
export const ball = (w = 10, h = 8) => geo(`b${w},${h}`, () => new SphereGeometry(1, w, h));
export const cone = (n = 6, open = false) => geo(`c${n}${open}`, () => new ConeGeometry(1, 1, n, 1, open));
export const rod = (n = 8, top = 1) => geo(`r${n},${top}`, () => new CylinderGeometry(top, 1, 1, n));
export const ring = (t = 0.2, a = 8, b = 20) => geo(`t${t},${a},${b}`, () => new TorusGeometry(1, t, a, b));
export const turn = (key, pts, n = 18) => geo('l' + key, () => new LatheGeometry(pts.map((p) => new Vector2(...p)), n));
// 圆边的方块、毛毡片：剪出形状，边上鼓一点
export const puff = (key, draw, d = 0.1, r = 0.06, seg = 8) => geo('p' + key, () => { const s = new Shape(); draw(s); const g = new ExtrudeGeometry(s, { depth: d, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -d / 2); return g; });
const block = (w, h, d, r = 0.06) => puff(`x${w},${h},${d},${r}`, (s) => { s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); }, d - 2 * r, r);
export const star = (n = 5, k = 0.5) => puff(`s${n},${k}`, (s) => { for (let i = 0; i < n * 2; i++) { const a = (i / n) * PI + PI / 2, r = i % 2 ? k : 1; i ? s.lineTo(cos(a) * r, sin(a) * r) : s.moveTo(cos(a) * r, sin(a) * r); } s.closePath(); }, 0.12, 0.12);

const q0 = new Quaternion(), e0 = new Euler(), p0 = new Vector3(), s0 = new Vector3(), m0 = new Matrix4(), c0 = new Color();
const spans = new WeakMap(), spanOf = (g) => { let s = spans.get(g); if (!s) { let lo = 1e9, hi = -1e9; const p = g.attributes.position.array; for (let i = 1; i < p.length; i += 3) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; } spans.set(g, s = [lo, hi]); } return s; };
export class Bits {
  constructor() { this.bins = { felt: [], glaze: [], lit: [] }; this.m = [new Matrix4()]; this.bin = 'felt'; }
  push(x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1) { this.m.push(this.m.at(-1).clone().multiply(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s)))); return this; }
  pop() { this.m.pop(); return this; }
  as(bin, f) { const was = this.bin; this.bin = bin; f(); this.bin = was; return this; }
  // tone：顶端亮、底下暗一点，毛毡才不像塑料片
  add(g, color, [x, y, z] = [0, 0, 0], r = [0, 0, 0], s = 1, tone = 0.12) {
    const k = Array.isArray(s) ? s : [s, s, s]; m0.compose(p0.set(x, y, z), q0.setFromEuler(e0.set(...r)), s0.set(...k)); const m = new Matrix4().multiplyMatrices(this.m.at(-1), m0);
    this.bins[this.bin].push({ g, m, c: c0.set(color).toArray(), tone }); return this;
  }
  tube(pts, r, color, n = 24, sides = 6) { return this.add(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n, r, sides), color); }
  // 并成网格
  meshes() {
    const out = [];
    for (const [bin, list] of Object.entries(this.bins)) {
      if (!list.length) continue; let nv = 0, ni = 0; for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), nm = new Matrix3(); let o = 0, q = 0;
      for (const { g, m, c, tone } of list) { // 直接算数组，一串松枝几千根也不卡
        const p = g.attributes.position.array, n = g.attributes.normal.array, count = p.length / 3, e = m.elements, d = nm.getNormalMatrix(m).elements, [lo, hi] = spanOf(g);
        for (let i = 0; i < count; i++) {
          const j = i * 3, k = (o + i) * 3, x = p[j], y = p[j + 1], w = p[j + 2], u = n[j], v = n[j + 1], q = n[j + 2], X = e[0] * x + e[4] * y + e[8] * w + e[12], Y = e[1] * x + e[5] * y + e[9] * w + e[13], Z = e[2] * x + e[6] * y + e[10] * w + e[14];
          const a = d[0] * u + d[3] * v + d[6] * q, b = d[1] * u + d[4] * v + d[7] * q, f = d[2] * u + d[5] * v + d[8] * q, l = 1 / (Math.sqrt(a * a + b * b + f * f) || 1), t = 1 - tone + tone * 1.6 * ((y - lo) / (hi - lo || 1));
          P[k] = X; P[k + 1] = Y; P[k + 2] = Z; N[k] = a * l; N[k + 1] = b * l; N[k + 2] = f * l; C[k] = c[0] * t; C[k + 1] = c[1] * t; C[k + 2] = c[2] * t; U[(o + i) * 2] = (X + Z * 0.7) * 0.8; U[(o + i) * 2 + 1] = (Y + Z * 0.6) * 0.8;
        }
        if (g.index) { const s = g.index.array; for (let i = 0; i < s.length; i++) I[q++] = s[i] + o; } else for (let i = 0; i < count; i++) I[q++] = i + o; o += count;
      }
      const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(P, 3)); G.setAttribute('normal', new BufferAttribute(N, 3)); G.setAttribute('uv', new BufferAttribute(U, 2)); G.setAttribute('color', new BufferAttribute(C, 3)); G.setIndex(new BufferAttribute(I, 1));
      const mesh = new Mesh(G, stuff()[bin]); mesh.castShadow = mesh.receiveShadow = bin !== 'lit'; out.push(mesh);
    }
    return out;
  }
}

// —— 小东西 ——  r 差不多是半径，都画在原点
const any = (a) => a[floor(rnd() * a.length)];
export const THING = {
  daisy(b, r = 0.2, c = '#fffaf0', eye = '#e3ab3c', n = 9) { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; b.add(ball(8, 6), c, [cos(a) * r * 0.6, sin(a) * r * 0.6, 0.02 * (i % 2)], [0, 0, a], [r * 0.43, r * 0.2, r * 0.09]); } b.add(ball(10, 8), eye, [0, 0, r * 0.08], [0, 0, 0], [r * 0.28, r * 0.28, r * 0.2]); },
  leaf(b, r = 0.2, c = '#8fa678') { b.add(puff('leaf', (s) => { s.moveTo(0, 0); s.bezierCurveTo(0.62, 0.4, 0.5, 1.1, 0, 1.7); s.bezierCurveTo(-0.5, 1.1, -0.62, 0.4, 0, 0); }, 0.03, 0.06, 6), c, [0, 0, 0], [0.15, 0, 0], r); },
  oak(b, r = 0.2, c = '#c2703c') { b.add(puff('oak', (s) => { const L = [[0, -1], [0.3, -0.75], [0.24, -0.5], [0.58, -0.36], [0.4, -0.1], [0.68, 0.14], [0.4, 0.3], [0.44, 0.62], [0, 0.95]]; s.moveTo(0, -1); for (let i = 1; i < L.length; i++) s.quadraticCurveTo(max(L[i][0], L[i - 1][0]) * 1.15, (L[i][1] + L[i - 1][1]) / 2, ...L[i]); for (let i = L.length - 2; i >= 0; i--) s.quadraticCurveTo(-max(L[i][0], L[i + 1][0]) * 1.15, (L[i][1] + L[i + 1][1]) / 2, -L[i][0], L[i][1]); }, 0.03, 0.05, 4), c, [0, 0, 0], [0, 0, 0], r); b.add(rod(5), '#7a4a2a', [0, 0, r * 0.07], [0, 0, 0], [r * 0.03, r * 2.3, r * 0.03]); },
  berry(b, r = 0.2, c = '#c84e4e') {
    b.add(turn('berry', [[0, -1], [0.3, -0.88], [0.62, -0.42], [0.82, 0.08], [0.8, 0.4], [0.5, 0.62], [0, 0.66]], 16), c, [0, 0, 0], [0, 0, 0], [r, r, r * 0.85], 0.2);
    for (let i = 0; i < 26; i++) { const y = -0.72 + 1.15 * ((i + 0.5) / 26), a = i * 2.4, q = y < -0.42 ? 0.62 * ((y + 1) / 0.58) ** 0.6 : 0.62 + 0.2 * Math.min(1, (y + 0.42) / 0.5); b.add(ball(5, 4), '#f8dc9a', [cos(a) * q * r, y * r, sin(a) * q * r * 0.85], [0, -a, 0], [r * 0.05, r * 0.08, r * 0.05], 0); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047; b.add(ball(8, 5), '#7f9b62', [cos(a) * r * 0.36, r * 0.62, sin(a) * r * 0.36], [0, -a, -0.35], [r * 0.38, r * 0.07, r * 0.17]); } b.add(rod(5), '#7f9b62', [0, r * 0.84, 0], [0, 0, 0.15], [r * 0.05, r * 0.45, r * 0.05]);
  },
  cloud(b, r = 0.3, c = '#fbfaf4') { for (const [x, y, q] of [[-0.62, -0.08, 0.38], [-0.16, 0.14, 0.52], [0.36, 0.05, 0.44], [0.76, -0.12, 0.3], [0.1, -0.16, 0.42]]) b.add(ball(14, 10), c, [x * r, y * r, 0], [0, 0, 0], [q * r, q * r, q * r * 0.42], 0.16); },
  star(b, r = 0.2, c = '#f0cf7a', n = 5) { b.add(star(n, 0.52), c, [0, 0, 0], [0, 0, 0], r); },
  moon(b, r = 0.3, c = '#f3d98e') { b.add(puff('moon', (s) => { s.absarc(0, 0, 1, 0.75, 5.53, false); s.quadraticCurveTo(-0.2, 0, cos(0.75), sin(0.75)); }, 0.12, 0.12, 20), c, [0, 0, 0], [0, 0, 0.3], r); },
  acorn(b, r = 0.2, c = '#b8793f') { b.add(turn('nut', [[0, -1.12], [0.08, -1.02], [0.36, -0.82], [0.58, -0.38], [0.6, 0.02], [0, 0.05]], 14), c, [0, 0, 0], [0, 0, 0], r, 0.2); b.add(turn('cap', [[0.66, -0.12], [0.75, -0.02], [0.7, 0.2], [0.42, 0.44], [0, 0.52]], 14), '#7a5032', [0, 0, 0], [0, 0, 0], r, 0.25); for (let i = 0; i < 20; i++) { const h = 0.02 + 0.38 * (i / 20), a = i * 2.4, q = 0.74 * Math.sqrt(1 - (h / 0.58) ** 2); b.add(ball(5, 4), '#8f6240', [cos(a) * q * r, h * r, sin(a) * q * r], [0, 0, 0], r * 0.1, 0); } b.add(rod(5), '#6a4429', [0, r * 0.62, 0], [0, 0, 0.2], [r * 0.07, r * 0.34, r * 0.07]); },
  shroom(b, r = 0.2, c = '#b8523d') { b.add(turn('stem', [[0.42, -1], [0.3, -0.7], [0.22, -0.2], [0.24, 0.1], [0, 0.12]], 12), '#f3e6cd', [0, 0, 0], [0, 0, 0], r); b.add(turn('hat', [[0, -0.04], [0.6, -0.06], [0.95, 0], [0.9, 0.22], [0.6, 0.55], [0.25, 0.7], [0, 0.73]], 18), c, [0, 0, 0], [0, 0, 0], r, 0.25); for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 0.16 + 0.055 * i, q = 0.98 * Math.sqrt(max(0, 1 - (h / 0.74) ** 2)); b.add(ball(6, 5), '#fbeeda', [cos(a) * q * r * 0.95, h * r, sin(a) * q * r * 0.95], [0, 0, 0], r * (0.09 + 0.04 * (i % 2)), 0); } },
  // 松果：一片片鳞绕着往上
  cone(b, r = 0.3, c = '#8a5f3e') { b.add(ball(10, 8), '#5e3f28', [0, r * 0.75, 0], [0, 0, 0], [r * 0.5, r * 0.85, r * 0.5]); for (let i = 0; i < 52; i++) { const t = i / 52, a = i * 2.4, q = r * 0.68 * Math.sqrt(sin(PI * (0.12 + 0.82 * t))); b.add(ball(6, 4), any([c, '#9a6c47', '#7d5436']), [cos(a) * q, r * (0.06 + 1.5 * t), sin(a) * q], [0, -a, 0.55 - 0.9 * t], [r * 0.2, r * 0.055, r * 0.16], 0.1); } },
  bauble(b, r = 0.12, c = '#b9443e') { b.as('glaze', () => { b.add(ball(16, 12), c, [0, 0, 0], [0, 0, 0], r, 0.2); b.add(rod(8), '#d6b25e', [0, r * 1.02, 0], [0, 0, 0], [r * 0.24, r * 0.24, r * 0.24], 0); }); },
  // 小袜子
  sock(b, r = 0.3, c = '#b5463f') { b.add(puff('sock', (s) => { s.moveTo(-0.42, 1); s.lineTo(0.3, 1); s.lineTo(0.3, -0.1); s.bezierCurveTo(0.5, -0.25, 1, -0.2, 1.02, -0.55); s.bezierCurveTo(1, -0.95, 0.2, -0.95, -0.12, -0.8); s.bezierCurveTo(-0.5, -0.6, -0.4, -0.2, -0.42, 0); s.closePath(); }, 0.18, 0.12, 8), c, [0, 0, 0], [0, 0, 0], r, 0.16); b.add(block(0.98, 0.42, 0.52, 0.16), '#fbf5ea', [-0.06 * r, r * 0.98, 0], [0, 0, 0], r); b.add(ball(8, 6), '#fbf5ea', [r * 0.72, -r * 0.56, r * 0.14], [0, 0, 0], [r * 0.24, r * 0.24, r * 0.12]); b.add(star(5, 0.52), '#f1dcae', [-r * 0.05, r * 0.25, r * 0.18], [0, 0, 0], [r * 0.2, r * 0.2, r * 0.1]); },
  gift(b, w = 1, h = 0.7, d = 0.9, c = '#b5463f', tie = '#f3e4c4') { b.add(block(w, h, d, 0.05), c, [0, h / 2, 0], [0, 0, 0], 1, 0.12); b.add(block(w + 0.05, 0.12, d + 0.05, 0.03), c, [0, h - 0.05, 0]); for (const [x, z] of [[0.14, d + 0.07], [w + 0.07, 0.14]]) b.add(block(1, 1, 1, 0.02), tie, [0, h / 2 + 0.015, 0], [0, 0, 0], [x, h + 0.03, z], 0.05); for (const s of [-1, 1]) { b.add(ring(0.3, 6, 16), tie, [s * 0.15, h + 0.12, 0], [0.3, s * 0.4, s * 0.5], [0.15, 0.1, 0.12]); b.add(ball(8, 5), tie, [s * 0.14, h + 0.045, 0.14], [0, s * -0.7, 0], [0.16, 0.02, 0.05]); } b.add(ball(8, 6), tie, [0, h + 0.09, 0], [0, 0, 0], 0.065); },
  cane(b, r = 0.5) { const p = (t) => (t < 0.62 ? [0, (t / 0.62) * 1.5 * r, 0] : [r * 0.32 * (1 - cos(((t - 0.62) / 0.38) * PI)), 1.5 * r + r * 0.32 * sin(((t - 0.62) / 0.38) * PI), 0]); for (let i = 0; i < 16; i++) b.tube([0, 0.33, 0.66, 1].map((k) => p((i + k) / 16)), r * 0.085, i % 2 ? '#fbf4e8' : '#bf4942', 4, 8); },
};
// 松枝：沿着一条线长满针叶。pts 是路线，r 针多长
export function pine(b, at, len, { r = 0.17, step = 0.045, tones = ['#4d6b4c', '#5b7a56', '#3f5a44', '#6d8a62'], down = 0.2 } = {}) {
  const n = floor(len / step), needle = cone(3, true);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, [x, y, z] = at(t), [x1, y1] = at(Math.min(1, t + 0.01)), tilt = Math.atan2(y1 - y, x1 - x); for (let k = 0; k < 5; k++) { const a = i * 1.9 + k * 1.257 + rnd() * 0.5, l = r * (0.75 + rnd() * 0.5), dx = 0.75, u = cos(a), v = sin(a); if (v < -0.55) continue; const d = new Vector3(dx, u - down, v * 0.9).normalize(), q = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d)); b.push(x, y, z, [0, 0, tilt]); b.add(needle, any(tones), [d.x * l * 0.5, d.y * l * 0.5, d.z * l * 0.5], [q.x, q.y, q.z], [0.014, l, 0.014], 0.3); b.pop(); } }
}
// 小圣诞树：一圈圈枝条往下垂，枝上长针叶。h 高
export function tree(b, h, lite) {
  const R = h * 0.36, rows = 15, tones = ['#466248', '#54734f', '#3a5441', '#648259']; b.add(rod(8, 0.6), '#76502f', [0, h * 0.42, 0], [0, 0, 0], [h * 0.028, h * 0.85, h * 0.028]);
  b.add(cone(14), '#34493a', [0, h * 0.56, 0], [0, 0, 0], [R * 0.66, h * 0.82, R * 0.66], 0.3);
  const K = lite ? 500 : 1100; for (let i = 0; i < K; i++) { const t = (i + rnd()) / K, a = i * 2.4, q = R * 0.66 * (1 - t) + 0.02, n = 0.34 * (h / 4.2) * (0.75 + 0.5 * rnd()); b.push(cos(a) * q, h * (0.16 + 0.81 * t), sin(a) * q, [0, -a, 0]); b.add(cone(3, true), tones[i % 4], [n * 0.3, -n * 0.18, 0], [rnd() - 0.5, 0, -2.1 + 0.5 * rnd()], [0.034 * (h / 4.2), n, 0.034 * (h / 4.2)], 0.3); b.pop(); }
  for (let j = 0; j < rows; j++) { const t = j / (rows - 1), y = h * (0.17 + 0.76 * t), l = R * (1 - t) ** 0.85 + 0.12, m = floor(5 + 11 * (1 - t));
    for (let i = 0; i < m; i++) { const a = (i / m) * PI * 2 + j * 0.7 + rnd() * 0.25, L = l * (0.88 + rnd() * 0.24), k = floor((lite ? 12 : 22) * (0.35 + 0.65 * (L / R))); b.push(0, y, 0, [0, -a, -0.32 + 0.25 * t + rnd() * 0.12]);
      for (let q = 0; q < k; q++) { const u = 0.18 + 0.82 * (q / k), s = q % 2 ? 1 : -1, n = 0.36 * (1 - 0.35 * u) * (h / 4.2); b.add(cone(3, true), tones[(q + i) % 4], [L * u + n * 0.3, 0.02 + (q % 3) * 0.02, s * n * 0.3], [s * 0.95, 0, -PI / 2 + 0.12], [0.03 * (h / 4.2), n, 0.03 * (h / 4.2)], 0.3); } b.pop(); } }
}
export { block, any };
export const spiky = () => geo('spiky', () => { // 折纸星：二十面体每个面拔一个尖
  const g = new IcosahedronGeometry(0.16, 0), p = g.attributes.position, out = [], a = new Vector3(), c = new Vector3(), d = new Vector3(), m = new Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); c.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); m.copy(a).add(c).add(d).normalize().multiplyScalar(0.36); for (const [u, v] of [[a, c], [c, d], [d, a]]) out.push(...u.toArray(), ...v.toArray(), ...m.toArray()); }
  const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(out, 3)); q.setAttribute('uv', new Float32BufferAttribute(out.flatMap((_, i) => (i % 3 === 2 ? [[0, 0], [1, 0], [0.5, 1]][floor(i / 3) % 3] : [])), 2)); q.computeVertexNormals(); return q;
});
