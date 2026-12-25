// 书架小屋的侧屋：左边再靠一只窄书架。底下塞满书，中间一格和一格一样高，尺子搭过去当桥，顶上也倒扣一本小一点的书。尺寸在 plans/book.js 的 NOOK，料和小零件借大书架的（house-book.js 的 kit）
import { Color, CylinderGeometry, Group, InstancedMesh, Matrix4, PlaneGeometry, SphereGeometry } from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { Leaves } from './green-props.js';
import { BACK, FRONT, NOOK, OUT, WALL as T } from './plans/book.js';
import { reseed, rnd } from './textures.js';

const { PI, sin, cos, abs, min, max } = Math;
const COLD = new Color('#cdbb98'), WARM = new Color('#fff3d6');
export function porchBook({ plan, kit, lite }) {
  const { paint, board, paper, felt, dyed, brass, rule, cord, fairy, cloths, block, stain, lie, stand, panel, lay, rail, lace, frame, sconce, knob, tome, weld } = kit, F = plan.floors[plan.wing], [x0, x1] = NOOK.x, y = F.y, top = NOOK.top, z = NOOK.door, half = NOOK.half, a = x0 - T, b = x1 + T, w = b - a, cx = (a + b) / 2, D = FRONT - BACK, cz = (FRONT + BACK) / 2, slab = plan.slab; reseed(611);
  // 底下：左边两格敞着，立着躺着都是书；右边一扇小柜门
  const base = new Group(), under = y - slab, cut = -9.55; box(base, w, 0.16, D + 0.2, paint, cx, -0.42, cz); box(base, w - 0.1, under + 0.5, 0.1, paint, cx, (under - 0.5) / 2, BACK - 0.15); for (const x of [a + T / 2, b - T / 2]) box(base, T, under + 0.5, D + 0.2, paint, x, (under - 0.5) / 2, cz - 0.1); box(base, 0.14, under + 0.36, D, paint, cut, (under - 0.36) / 2 + 0.02, cz);
  box(base, cut - a - T, under + 0.4, 0.06, paper[3], (cut + a + T) / 2, under / 2 - 0.2, FRONT - 1.5);
  let x = a + T + 0.05; for (let i = 0; x < cut - 0.95; i++) { const e = 0.24 + rnd() * 0.17; stand(base, x + e / 2, -0.34, FRONT - 0.3 - (i % 3) * 0.06, e - 0.015, 1.24 + 0.36 * rnd(), 1.0, cloths[(i * 3 + 2) % 8], i % 3); x += e; }
  { let h = -0.34; const W = cut - 0.1 - x - 0.08; for (const [i, t] of [0.3, 0.24, 0.34, 0.22].entries()) { lie(base, x + 0.06 + W / 2, h, FRONT - 0.85, W - 0.04 * i, 0.95, t, cloths[(i * 5 + 1) % 8], (rnd() - 0.5) * 0.06); h += t; } }
  { const c = (cut + b - T) / 2 + 0.03, W = b - T - cut - 0.16, H = under + 0.22; box(base, W, H, 0.09, paint, c, H / 2 - 0.29, FRONT - 0.03); for (const h of [-0.17, H - 0.41]) box(base, W - 0.24, 0.05, 0.04, paint, c, h, FRONT + 0.03); for (const s of [-1, 1]) box(base, 0.05, H - 0.24, 0.04, paint, c + s * (W / 2 - 0.12), H / 2 - 0.29, FRONT + 0.03); knob(base, c - W / 2 + 0.28, H / 2 - 0.25, FRONT + 0.015); }
  // 搁板、毡子、垂下来的花边
  box(base, w + 0.06, slab, D + 0.1, board, cx, y - slab / 2, cz); box(base, w + 0.06, 0.24, 0.12, board, cx, y - 0.11, FRONT + 0.1); lay(base, felt[2], [x0 + 0.01, x1 + 0.08, BACK + 0.01, FRONT - 0.02], y + F.cloth); lace(base, a, b, y - 0.22, FRONT + 0.17);
  // 当桥的木尺：两头各压住一点，刻度朝前；两边是铅笔栏杆
  { const p = -OUT + 0.02, q = x1 + 0.06, L = p - q, m = (p + q) / 2, W = 2 * half + 0.16; box(base, L + 0.3, 0.08, W, board, m, y - 0.022, z); const f = new PlaneGeometry(L + 0.3, W); f.rotateX(-PI / 2); const uv = f.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, 0.1 + 0.62 * uv.getX(i), 0.752 + 0.246 * uv.getY(i)); add(base, f, rule, m, y + 0.021, z);
    for (const s of [-1, 1]) { rail(base, [-OUT - 0.09, y, z + s * (half + 0.07)], [b - 0.02, y, z + s * (half + 0.07)], 1, { ink: 1 }); box(base, L + 0.3, 0.2, 0.08, board, m, y - 0.08, z + s * (half + 0.06)); } }
  // 框子：后墙贴墙纸，左边整块侧板，右边敞着，只有两根柱子、一道拱和矮栏
  const g = new Group(), h = top - y, wall = box(g, w, h, 0.12, paper[2], cx, (y + top) / 2, BACK - 0.06); { const uv = wall.geometry.attributes.uv, p = wall.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getY(i) / 2.4); } box(g, w, h, 0.1, paint, cx, (y + top) / 2, BACK - 0.17); box(g, w - T, 0.16, 0.05, board, cx, y + 0.08, BACK + 0.025);
  panel(g, paint, a + T / 2, BACK - 0.2, FRONT, y, top, null); box(g, 0.24, h, 0.1, paint, a + 0.1, (y + top) / 2, FRONT + 0.05); { const e = a - 0.025, p = BACK + 0.35, q = FRONT - 0.45, c = y + 0.4, d = top - 0.4; for (const v of [c, d]) box(g, 0.05, 0.08, q - p, paint, e, v, (p + q) / 2); for (const v of [p, q]) box(g, 0.05, d - c + 0.08, 0.08, paint, e, (c + d) / 2, v); }
  for (const v of [BACK + 0.02, FRONT - 0.06]) box(g, T, h, 0.22, paint, b - T / 2, (y + top) / 2, v); box(g, T, 0.26, D, paint, b - T / 2, top - 0.13, cz); box(g, w - 0.1, 0.2, 0.1, paint, cx, top - 0.1, FRONT + 0.05);
  for (const [s, v] of [[1, FRONT - 0.16], [-1, BACK + 0.12]]) { const L = [[b - T / 2, top - 0.85, v], [b - T / 2, top - 0.5, v - s * 0.1], [b - T / 2, top - 0.27, v - s * 0.55]]; tube(g, L, 0.05, board, 12); } // 柱头的弯托
  rail(g, [b - T / 2, y, BACK + 0.13], [b - T / 2, y, z - half - 0.09], 2); rail(g, [b - T / 2, y, z + half + 0.09], [b - T / 2, y, FRONT - 0.16], 1); rail(g, [x0, y, FRONT + 0.04], [b - 0.1, y, FRONT + 0.04], 3);
  { const r = half + 0.05, H = 1.55, L = [[b - T / 2, y, z - r], [b - T / 2, y + H * 0.6, z - r]]; for (let i = 0; i <= 14; i++) { const u = PI - (i / 14) * PI; L.push([b - T / 2, y + H + sin(u) * r * 0.75, z + cos(u) * r]); } L.push([b - T / 2, y + H * 0.6, z + r], [b - T / 2, y, z + r]); tube(g, L, 0.045, board, 48); }
  frame(g, 3, -9.2, y + 2.62, 0.72, 0.72, -0.03); frame(g, 1, -11.9, y + 2.2, 0.62, 0.7, 0.04); sconce(g, -10.5, top - 0.95);
  // 右后角小搁板，摆几本小书
  box(g, 1.3, 0.07, 0.42, board, -9.1, y + 1.62, BACK + 0.21); for (const [i, [W, H]] of [[0.17, 0.42], [0.2, 0.34], [0.15, 0.46], [0.18, 0.38]].entries()) stand(g, -9.62 + i * 0.2, y + 1.655, BACK + 0.36, W, H, 0.3, cloths[(i * 3 + 4) % 8], i % 3);
  // 顶：线脚、一本倒扣的小书、两本躺着的，一盆垂下来的常春藤，檐下一串灯
  const t = new Group(); box(t, w + 0.06, 0.32, D + 0.28, paint, cx, top + 0.16, cz - 0.05); box(t, w + 0.3, 0.1, D + 0.5, board, cx, top + 0.37, cz - 0.01); lace(t, a - 0.02, b + 0.02, top + 0.02, FRONT + 0.15); const ty = top + 0.42; tome(t, cx - 0.42, ty, BACK + 0.25, 1.62, 1.12, 3.9, ['#5e7688', '#4d6373']);
  lie(t, b - 0.5, ty, -1.3, 0.86, 1.15, 0.24, '#d9a441', 0.1); lie(t, b - 0.52, ty + 0.24, -1.34, 0.74, 1.0, 0.2, '#b5553f', -0.12);
  const px = b - 0.5, pz = -0.05; cyl(t, 0.27, 0.2, 0.36, dyed, px, ty + 0.18, pz, null, 20).geometry && stain(t.children.at(-1).geometry, '#f0e0c2'); stain(cyl(t, 0.3, 0.3, 0.08, dyed, px, ty + 0.36, pz, null, 20).geometry, '#f7ecd6'); stain(cyl(t, 0.25, 0.25, 0.02, dyed, px, ty + 0.395, pz, null, 16).geometry, '#5b4030');
  const n = 14, on = (u) => [a + 0.02 + u * (w - 0.04), top + 0.26 - 0.15 * abs(sin(u * 4 * PI)), FRONT + 0.34]; tube(t, Array.from({ length: 57 }, (_, i) => on(i / 56)), 0.012, cord, 70);
  const Q = new InstancedMesh(kit.dress().bulb ? kit.dress().bulb() : new SphereGeometry(0.075, 10, 8), fairy, n), m = new Matrix4(); for (let i = 0; i < n; i++) { const [u, v, s] = on((i + 0.5) / n); Q.setMatrixAt(i, m.makeTranslation(u, v - 0.075, s)); } t.add(Q);
  const c = new Color(), tint = kit.dress().tint; let was = -1; const tick = (d) => { d = Math.round(d * 50) / 50; if (d === was) return; was = d; for (let i = 0; i < n; i++) { c.lerpColors(COLD, WARM.clone().multiplyScalar(1 + 1.6 * d), 0.55 + 0.45 * d); if (tint) c.multiply(tint(i)); Q.setColorAt(i, c); } Q.instanceColor.needsUpdate = true; }; tick(0);
  for (const q of [base, g, t]) weld(q);
  const P = new Leaves(lite); for (let i = 0; i < 22; i++) { const u = i * 2.4, r = 0.2; P.leaf(px + sin(u) * r * ((i % 4) / 4), ty + 0.4, pz + cos(u) * r * ((i % 4) / 4), u, 0.5 + 0.9 * ((i % 5) / 5), 0.3 + 0.08 * (i % 3), 0.6, ['#8fb06a', '#a7c37e', '#7da25a'][i % 3]); }
  for (const [sx, sz, len] of [[0.3, 0.2, 1.25], [0.05, 0.32, 0.85], [0.34, -0.1, 1.6]]) for (let k = 0; k < len / 0.13; k++) { const v = k * 0.13, o = min(1, v / 0.25), X = px + sx * (0.8 + 0.5 * o) + 0.05 * sin(v * 6), Z = pz + sz * (0.8 + 0.9 * o); P.leaf(X, ty + 0.4 - max(0, v - 0.15), Z, k * 1.9 + (sx > sz ? 1.2 : 0), 1.5 + 0.5 * cos(k), 0.2, 0.85, ['#8fb06a', '#a7c37e', '#7da25a'][k % 3]); } P.mesh(t);
  return { base, frame: g, top: t, lamp: [-10.5, top - 1.25, -2.6], tick };
}
