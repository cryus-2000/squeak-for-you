// 树屋的侧屋：旁边一棵矮树，树台绕着树干朝前铺开，一座绳桥从树台搭过来。树干正面有个小树洞，里头的橡果在 grove-props.js。尺寸在 plans/tree.js，料和零件借大树的（house-tree.js 的 kit）
import { BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, SphereGeometry } from 'three';
import { add } from './furniture.js';
import { ROPE, SIDE_POSTS, STUB } from './plans/tree.js';
import { reseed } from './textures.js';

const { PI, sin, cos, max, exp, round, min } = Math, TAU = PI * 2, lerp = (a, b, t) => a + (b - a) * t;
const COLD = new Color('#cdbb98'), WARM = new Color('#fff3d6'), ROOTS = [0.5, 1.75, 3.1, 4.4, 5.5];
const TUFTS = [[12.5, 8.15, -3.9, 1.75, 1.0], [10.95, 7.45, -3.35, 1.3, 0.8], [14.35, 7.55, -3.3, 1.35, 0.82], [12.75, 7.35, -2.3, 1.25, 0.72], [13.5, 8.75, -4.1, 1.15, 0.72], [11.3, 8.25, -4.5, 1.1, 0.72]];
const BOUGHS = [[[[12.55, 5.7, -3.7], [12.5, 6.5, -3.75], [12.4, 7.3, -3.85], [12.5, 8.3, -3.9]], 0.5], [[[12.4, 6, -3.65], [11.9, 6.6, -3.5], [11.3, 7, -3.4], [10.7, 7.4, -3.3]], 0.34], [[[12.75, 6, -3.65], [13.3, 6.6, -3.5], [13.9, 7.05, -3.35], [14.5, 7.5, -3.3]], 0.34], [[[12.6, 6.1, -3.5], [12.7, 6.75, -3.0], [12.8, 7.2, -2.4]], 0.28]];
// 树干多粗：底下有树根，正面 y 在树台上 .84 的地方凹进去一个洞
const girth = (a, y, y1) => { let r = STUB.r + 0.018 * sin(a * 7 + 1.4 * sin(y)) + 0.012 * sin(a * 15 + y); for (const q of ROOTS) r += 0.5 * exp(-((Math.atan2(sin(a - q), cos(a - q)) / 0.24) ** 2)) * exp(-max(0, y + 0.45) / 0.45); r += 0.16 * exp(-max(0, y + 0.45) / 0.8) + 0.05 * exp(-(((y - y1 - 2.4) / 0.6) ** 2)); return y > 5.4 ? r * (1 - 0.42 * min(1, (y - 5.4) / 1.5) ** 2) : r; }; // 顶上慢慢收细，藏进叶子里
export function porchTree({ plan, kit, lite }) {
  const { bark, deck, post, rope, coral, cream, moss, rugs, bulb, limb, fan, hem, grow, along, beside, treads, line, stick, lamps, fences, foliage, weld } = kit, lv = plan.wing, F = plan.floors[lv], Y = F.y, P = F.area.poly, SLAB = plan.slab; reseed(4412);
  const trunk = (y0, y1, rows) => {
    const n = lite ? 72 : 112, pos = [], uv = [], col = [], idx = [], c = new Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - PI / 2, y = lerp(y0, y1, j / rows), x = STUB.r * cos(a), e = sin(a) > 0 ? (x / 0.43) ** 2 + ((y - Y - 0.84) / 0.35) ** 2 : 9, k = e < 1 ? (1 - e) ** 0.42 : 0, r = girth(a, y, Y); // k：凹进去几成
      pos.push(STUB.x + r * cos(a), y, STUB.z + r * sin(a) - 0.44 * k); uv.push((i / n) * 3, y * 0.24); c.set('#ffffff').lerp(new Color('#8a6a52'), 0.5 * exp(-max(0, y + 0.45) / 0.5) + 0.12 * (0.5 + 0.5 * sin(a * 7))).lerp(new Color('#6b4327'), 0.8 * k); col.push(c.r, c.g, c.b);
      if (i < n && j < rows) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // 矮树的下半截、树台和底下的撑木、绳桥
  const base = new Group(); add(base, trunk(-0.52, Y - 0.02, lite ? 26 : 44), bark);
  add(base, fan(P, () => Y, 6, 0.28), deck); add(base, fan(P, () => Y - SLAB, 2, 0.28, true), deck); add(base, hem(P, [[-0.02, Y], [0.07, Y - 0.01], [0.13, Y - 0.08], [0.12, Y - 0.17], [0.03, Y - 0.25], [-0.02, Y - SLAB]]), bark);
  { const R = grow(P, -0.34); add(base, fan(R, (x, z, t) => Y + (t > 0.99 ? 0.004 : F.cloth + 0.006 * sin(x * 2.3 + z) * cos(z * 3 - x)), lite ? 16 : 34, 0.36), rugs[1]); line(base, [...R, R[0], R[1]].filter((_, i) => i % 2 === 0).map(([x, z]) => [x, Y + 0.022, z]), 0.026, rope, 2); }
  for (const [x, z, r] of SIDE_POSTS) { add(base, limb([[x, -0.56, z], [x + 0.07, Y - 2.3, z + 0.04], [x - 0.05, Y - 1.1, z], [x, Y - SLAB, z]], (t) => r * (1.25 - 0.35 * t), 18, 10), bark); for (const e of [-1, 1]) add(base, limb([[x, Y - 1.15, z], [x + e * 0.35, Y - 0.6, z - 0.2], [x + e * 0.62, Y - SLAB, z - 0.3]], (t) => 0.1 - 0.03 * t, 10, 8), bark); }
  for (const a of [0.35, 1.3, 2.3, 3.6, 5.6]) { const at = (r, y) => [STUB.x + r * cos(a), y, STUB.z + r * sin(a)], far = a > 3 ? 1.15 : 2.3; add(base, limb([at(0.55, Y - 1.5), at(0.55 + far * 0.45, Y - 1.0), at(0.6 + far, Y - SLAB - 0.02)], (t) => 0.15 - 0.06 * t, 14, 10), bark); }
  { const L = ROPE, B = [[L[0][0] - 0.2, Y + 0.035, L[0][2]], ...L, [L.at(-1)[0] + 0.16, Y + 0.035, L.at(-1)[2]]]; treads(base, B, 1.14, 0.24, deck, 0.055); // 绳桥，和去鸟窝那座一个做法
    for (const e of [-1, 1]) { line(base, beside(B, e * 0.48, -0.075), 0.032, rope, 3); line(base, beside(B, e * 0.61, 0.02), 0.03, rope, 3); const T = B.map(([x, y, z], i) => [x, y + 0.82 - 0.1 * sin((i / (B.length - 1)) * PI), z]), top = beside(T, e * 0.64); line(base, top, 0.036, rope, 3); line(base, beside(T, e * 0.63, -0.4), 0.02, rope, 3); const a = along(top, 0.42), b = along(beside(B, e * 0.61, 0.02), 0.42); for (let i = 1; i < min(a.length, b.length); i++) stick(base, b[i], a[i], 0.014, 0.014, rope);
      for (const p of [beside(B, e * 0.67)[0], beside(B, e * 0.67).at(-1)]) { stick(base, [p[0], Y - 0.3, p[2]], [p[0], Y + 0.98, p[2]], 0.08, 0.062); add(base, new SphereGeometry(0.085, 12, 8), coral, p[0], Y + 1.02, p[2]); } } }
  for (const [a, y, r] of [[1.0, 0.55, 0.24], [0.92, 0.85, 0.17], [2.35, 1.6, 0.2], [2.45, 1.85, 0.14]]) { const at = [STUB.x + (girth(a, y, Y) + 0.02) * cos(a), y, STUB.z + (girth(a, y, Y) + 0.02) * sin(a)], q = add(base, new SphereGeometry(r, 16, 8, 0, TAU, 0, PI / 2), coral, ...at); q.scale.y = 0.42; const c = add(base, new SphereGeometry(r * 0.93, 14, 6, 0, TAU, PI / 2, PI / 2), cream, ...at); c.scale.y = 0.24; }
  // 上半截树干、一圈护栏
  const frame = new Group(); add(frame, trunk(Y - 0.04, 6.9, lite ? 46 : 84), bark); add(frame, fan(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU, r = girth(a, 6.9, Y); return [STUB.x + r * cos(a), STUB.z + r * sin(a)]; }), () => 6.9, 3, 0.3), deck); fences(frame, lv, 99, { y: Y });
  // 枝叶、纸灯、灯串
  const top = new Group(); for (const [L, r] of BOUGHS) add(top, limb(L, (t) => lerp(r, 0.07, t ** 0.7), 22, 12), bark); foliage(top, TUFTS, lite ? 60 : 118);
  for (const [x, y, z, r, w] of TUFTS) { const c = new IcosahedronGeometry(1, lite ? 2 : 3), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = 1 + 0.07 * sin(p.getX(i) * 5 + x) * cos(p.getZ(i) * 5) + 0.05 * sin(p.getY(i) * 7); p.setXYZ(i, p.getX(i) * r * 0.8 * a, p.getY(i) * w * 0.76 * a, p.getZ(i) * r * 0.74 * a); } c.computeVertexNormals(); add(top, c, moss, x, y, z); }
  lamps(top, [[10.95, 7.0, 6.05, -2.75, 0.22], [14.5, 7.1, 6.2, -2.6, 0.24]]);
  const n = 14, K = [[10.35, 7.2, -2.7], [12.6, 6.85, -1.6], [14.95, 7.25, -2.65]], wire = (t) => { const q = t * 2, i = min(1, q | 0), e = q - i; return K[i].map((v, j) => lerp(v, K[i + 1][j], e) - (j === 1 ? 1.1 * e * (1 - e) : 0)); }; line(top, Array.from({ length: 41 }, (_, i) => wire(i / 40)), 0.012, rope, 2);
  const Q = new InstancedMesh(kit.dress()?.bulb?.() || new SphereGeometry(0.075, 10, 8), bulb, n), m = new Matrix4(); for (let i = 0; i < n; i++) { const p = wire((i + 0.5) / n); Q.setMatrixAt(i, m.makeTranslation(p[0], p[1] - 0.08, p[2])); } Q.castShadow = false; top.add(Q);
  const c = new Color(); let was = -1; const tick = (d) => { d = round(d * 50) / 50; if (d === was) return; was = d; for (let i = 0; i < n; i++) { c.lerpColors(COLD, WARM.clone().multiplyScalar(1 + 1.6 * d), 0.55 + 0.45 * d); const t = kit.dress()?.tint?.(i); if (t) c.multiply(t); Q.setColorAt(i, c); } Q.instanceColor.needsUpdate = true; }; tick(0);
  for (const g of [base, frame, top]) weld(g);
  return { base, frame, top, lamp: [12.7, Y + 2.05, -1.1], tick };
}
