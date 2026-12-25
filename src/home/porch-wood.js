// 木屋的阳光房：木台基、木地板，后面和左边是落地玻璃，前面敞着、只有一道窗台，斜的玻璃顶。尺寸在 plans/wood.js 的 WING
import { DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry } from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { Leaves, pot, vine } from './green-props.js';
import { X, WALL as T } from './levels.js';
import { WING } from './plans/wood.js';
import { canvas, reseed } from './textures.js';

const { atan2, hypot, sin, cos, PI, abs } = Math;
// 玻璃上斜斜的几道反光，白天看得见，天黑就淡下去
let GLINT; const glint = () => (GLINT ||= new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false, opacity: 0.3, map: canvas(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (const [x, s, a] of [[20, 46, 0.5], [82, 12, 0.4], [150, 26, 0.35]]) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x + 60, 0); g.lineTo(x + s + 60, 0); g.lineTo(x + s - 40, h); g.lineTo(x - 40, h); g.fill(); } }) }));
export function porchWood({ room, kit, lite }) {
  const { M, post, slab, paper, string, rail, weld, bulb } = kit, clear = room.glass, { x: [x0, x1], z: [z0, z1], top: [t1, t0], door, half } = WING, b = -X - T, w = b - x0, cx = (x0 + b) / 2, D = z1 - z0, cz = (z0 + z1) / 2, yAt = (x) => t0 + ((t1 - t0) * (x - x0)) / w;
  const pane = (g, geo, x, y, z, r) => { const p = add(g, geo, clear, x, y, z, r); p.castShadow = p.receiveShadow = false; p.renderOrder = 5; return p; }; reseed(77);
  // 台基和地板
  const base = new Group(); box(base, w + 0.24, 0.42, D + 0.28, post, cx - 0.12, -0.27, cz); const N = 14; for (let i = 0; i < N; i++) box(base, w / N - 0.022, 0.07, D, slab, x0 + ((i + 0.5) * w) / N, 0, cz);
  box(base, 0.34, 0.05, 2 * half + 0.1, post, b + 0.08, 0.012, door); // 门槛，平的
  // 框子：四角和中间的柱、玻璃下面的矮板、横档
  const frame = new Group(), L = x0 - 0.08, B = z0 - 0.08, col = (x, z, h, s = 0.17) => box(frame, s, h + 0.2, s, post, x, h / 2 - 0.1, z);
  col(L, B, t0); col(L, z1 + 0.05, t0); col(b - 0.09, B, t1 - 0.05); col(b - 0.09, z1 + 0.05, t1 - 0.05); for (const x of [x0 + w / 3, x0 + (2 * w) / 3]) col(x, B, yAt(x), 0.11); for (const z of [z0 + D / 3, z0 + (2 * D) / 3]) col(L, z, t0, 0.11);
  box(frame, w, 0.34, 0.12, post, cx, 0.13, B); box(frame, 0.12, 0.34, D, post, L, 0.13, cz); box(frame, w, 0.06, 0.09, post, cx, 1.5, B); box(frame, 0.09, 0.06, D, post, L, 1.5, cz); box(frame, 0.14, 0.14, D + 0.2, post, L, t0 + 0.02, cz);
  const shine = (g, W, H, x, y, z, r) => { const o = add(g, new PlaneGeometry(W, H), glint(), x, y, z, r); o.castShadow = o.receiveShadow = false; o.renderOrder = 6; return o; };
  for (let i = 0; i < 3; i++) { shine(frame, w / 3 - 0.14, 1.16, x0 + ((i + 0.5) * w) / 3, 0.9, B + 0.02); shine(frame, D / 3 - 0.14, 1.16, L + 0.02, 0.9, z0 + ((i + 0.5) * D) / 3, [0, PI / 2, 0]); }
  { const s = new Shape(); s.moveTo(x0, 0.3); s.lineTo(b, 0.3); s.lineTo(b, t1); s.lineTo(x0, t0); s.closePath(); pane(frame, new ShapeGeometry(s), 0, 0, B); pane(frame, new PlaneGeometry(D, t0 - 0.3), L, (t0 + 0.3) / 2, cz, [0, PI / 2, 0]); }
  box(frame, w, 0.2, 0.12, post, cx, 0.06, z1); rail(frame, [x0 - 0.02, 0, z1], [b - 0.1, 0, z1], 5); // 前面的窗台，高矮和楼上的栏杆一样，前爪才搭得准
  { const q = [], r = half + 0.03, h = 1.15; for (let i = 0; i <= 14; i++) { const u = PI - (i / 14) * PI; q.push([b - 0.01, h + sin(u) * r, door + cos(u) * r]); } tube(frame, [[b - 0.01, 0, door - r], [b - 0.01, h * 0.55, door - r], ...q, [b - 0.01, h * 0.55, door + r], [b - 0.01, 0, door + r]], 0.05, post, 44); } // 门洞的边
  // 顶：斜的玻璃、椽子；檐下一串灯、一盏吊灯，后面梁上垂几盆绿
  const top = new Group(), a = atan2(t1 - t0, w), len = hypot(w + 0.35, t1 - t0), ox = cx - 0.17, my = yAt(ox) + 0.1, tilt = (o) => { o.rotation.z = a; return o; };
  tilt(pane(top, new PlaneGeometry(len, D + 0.3).rotateX(-PI / 2), ox, my + 0.06, cz));
  for (let i = 0; i < 5; i += 2) { const o = add(top, new PlaneGeometry(len - 0.5, (D + 0.24) / 5 - 0.12).rotateX(-PI / 2), glint(), ox, my + 0.07, z0 - 0.12 + ((D + 0.24) * (i + 0.5)) / 5); o.castShadow = o.receiveShadow = false; o.renderOrder = 6; tilt(o); }
  for (let i = 0; i <= 5; i++) tilt(box(top, len, 0.11, 0.09, post, ox, my, z0 - 0.12 + ((D + 0.24) * i) / 5)); for (const x of [x0 - 0.2, x0 + w * 0.36, x0 + w * 0.7, b - 0.08]) tilt(box(top, 0.12, 0.1, D + 0.34, post, x, yAt(x) + 0.09, cz));
  const lx = -10.4, lz = 1.6, ly = yAt(lx) - 0.42; cyl(top, 0.012, 0.012, 0.4, string, lx, ly + 0.26, lz); add(top, kit.dress().shade(), paper, lx, ly, lz).castShadow = false; cyl(top, 0.09, 0.1, 0.06, string, lx, ly + 0.22, lz);
  const n = 18, at = (t) => { const x = x0 + t * (w - 0.12); return [x, yAt(x) - 0.06 - 0.17 * abs(sin(t * 4 * PI)), z1 + 0.16]; }, m = new Matrix4(), wire = tube(top, Array.from({ length: 73 }, (_, i) => at(i / 72)), 0.012, string, 90); wire.castShadow = false;
  const Q = new InstancedMesh(new SphereGeometry(0.075, 10, 8), bulb, n); for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); Q.setMatrixAt(i, m.makeTranslation(x, y - 0.075, z)); } top.add(Q);
  const P = new Leaves(lite); for (const [x, z, k] of [[-12.4, z0 + 0.42, 0.9], [-10.9, z0 + 0.38, 1], [-9.3, z0 + 0.42, 0.95]]) { const y = 1.86; for (const s of [-1, 1]) tube(top, [[x + s * 0.2, y + 0.2, z], [x + s * 0.09, (y + yAt(x)) / 2 + 0.15, z], [x, yAt(x) + 0.05, z]], 0.01, string, 10); pot(top, x, y - 0.1, z, 0.23 * k, 0.32, k < 0.93 ? M.coral : M.ceramic); for (let i = 0; i < 16; i++) { const u = i * 2.4, r = 0.17 * k; P.leaf(x + sin(u) * r, y + 0.18, z + cos(u) * r, u, 1 + 1.3 * ((i % 5) / 5), 0.32 + 0.1 * (i % 3), 0.5, ['#8fb06a', '#a7c37e', '#7da25a'][i % 3]); } }
  vine(top, P, M.leaf, [[x0 + 0.05, t0 - 0.02, z0 + 0.06], [x0 + w * 0.3, yAt(x0 + w * 0.3) - 0.1, z0 + 0.07], [x0 + w * 0.65, yAt(x0 + w * 0.65) - 0.03, z0 + 0.07], [b - 0.2, t1 - 0.12, z0 + 0.06]], { step: 0.2, size: 0.17, spread: 0.12, bloom: 0.25, tone: '#fff4e4', r: 0.018 }); P.mesh(top);
  return { base: weld(base), frame: weld(frame), top: weld(top), lamp: [lx, ly - 0.3, lz], tick: (d) => { glint().opacity = 0.34 * (1 - 0.85 * d); } };
}
