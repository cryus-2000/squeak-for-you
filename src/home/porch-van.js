// 露营车边上的小帐篷：木托底、一整张地布，后坡和两头是米色厚帆布，前面那片条纹布用两根木杆撑起来当檐，对着院子的一头敞着。尺寸在 plans/van.js 的 WING
import { BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { WING, YARD, cloth } from './plans/van.js';
import { reseed } from './textures.js';
import { strand } from './wing-bits.js';

const { max, sin, cos, PI, abs, ceil } = Math;
export function porchVan({ kit, lite }) {
  const { M, wall, post, cream, sail, duck, check, sheet, mat, pane, frame: oak, string, bulb, rail, hem, lay, done, pearl } = kit, { x: [x0, x1], z: [z0, z1], door: dz, half, ridge: [rz, ry], eave: EV, lip: [lz, ly] } = WING;
  const X0 = x0 - 0.1, X1 = x1 + 0.12, cx = (x0 + x1) / 2, w = x1 - x0, ZB = z0 - 0.1, SHUT = 2.2, PZ = 4.62, edge = YARD[0] - 0.16; reseed(6203); // SHUT：左头的帆布拉到 z 几；PZ：前面两根杆；edge：院子那圈木框的外沿
  // 一片布：f(u, v) 给出位置，u、v 从 0 到 1；k 花纹多密
  const drape = (g, f, N, K, m, uv) => { const p = [], t = [], ix = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const q = f(i / N, j / K); p.push(...q); t.push(...uv(q)); if (i < N && j < K) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } } const e = new BufferGeometry(); e.setIndex(ix); e.setAttribute('position', new Float32BufferAttribute(p, 3)); e.setAttribute('uv', new Float32BufferAttribute(t, 2)); e.computeVertexNormals(); return add(g, e, m); };
  const flat = (o) => { o.castShadow = false; return o; };

  // —— 托底和地布 ——
  const base = new Group(), front = 0.36; box(base, edge - x0 + 0.16, 0.44, z1 - z0 + 0.16 + front, M.oak, (edge + x0 - 0.16) / 2, -0.29, (z0 - 0.16 + z1 + front) / 2);
  box(base, edge - x0 + 0.1, 0.06, z1 - z0 + 0.1 + front, wall, (edge + x0 - 0.1) / 2, -0.035, (z0 - 0.1 + z1 + front) / 2); lay(base, sheet, [x0 + 0.02, x1 + 0.06, z0 + 0.02, z1 - 0.06], 0.026, 0.45, true);
  box(base, YARD[0] - x1 + 0.12, 0.05, 2 * half + 0.16, wall, (YARD[0] + x1) / 2, 0.011, dz); // 门口垫平的一块木板
  flat(box(base, 1.05, 0.012, 1.2, mat, x1 - 0.66, 0.027, dz));

  // —— 杆子、矮栏杆、帆布墙 ——
  const frame = new Group(), pole = (x, z, h) => { cyl(frame, 0.055, 0.07, h + 0.3, M.oak, x, (h - 0.3) / 2 + 0.05, z, null, 14); add(frame, new SphereGeometry(0.1, 14, 10), cream, x, h + 0.16, z); };
  pole(X0 - 0.02, rz, ry); pole(X1 + 0.02, rz, ry); pole(X0, PZ, cloth(PZ)); pole(X1, PZ, cloth(PZ)); for (const x of [X0, X1]) cyl(frame, 0.05, 0.06, EV + 0.1, M.oak, x, EV / 2, ZB + 0.04);
  box(frame, X1 - X0, 0.22, 0.13, oak, (X0 + X1) / 2, 0.03, z1 + 0.02); rail(frame, [X0 + 0.02, 0, z1], [X1 - 0.02, 0, z1], 3); rail(frame, [X0, 0, SHUT + 0.1], [X0, 0, z1], 1); box(frame, 0.12, 0.22, z1 - SHUT, oak, X0, 0.03, (z1 + SHUT) / 2);
  // 后墙和左头：帆布一道道竖褶，底下压一条木边
  const fold = (s) => 0.028 * sin(s * 5.2) + 0.012 * sin(s * 11.7 + 1); const q = lite ? 0.5 : 1;
  drape(frame, (u, v) => { const x = X0 + u * (X1 - X0), y = v * EV; return [x, y, ZB + fold(x) * (1 - 0.6 * v)]; }, ceil(44 * q), 4, duck, ([x, y]) => [x * 0.4, y * 0.4]); box(frame, X1 - X0, 0.2, 0.1, oak, (X0 + X1) / 2, 0.03, ZB);
  drape(frame, (u, v) => { const z = ZB + u * (SHUT - ZB), y = v * EV; return [X0 + fold(z + 3) * (1 - 0.6 * v), y, z]; }, ceil(40 * q), 4, duck, ([, y, z]) => [z * 0.4, y * 0.4]); box(frame, 0.1, 0.2, SHUT - ZB, oak, X0, 0.03, (SHUT + ZB) / 2);
  drape(frame, (u, v) => { const z = ZB + u * (-0.62 - ZB), y = v * EV; return [X1 + fold(z) * (1 - 0.6 * v), y, z]; }, ceil(20 * q), 4, duck, ([, y, z]) => [z * 0.4, y * 0.4]); box(frame, 0.1, 0.2, -0.62 - ZB, oak, X1, 0.03, (-0.62 + ZB) / 2);
  // 左头开着一扇圆窗，缝一圈珊瑚色的边，窗上头卷着小布帘
  { const y = 1.12, z = -1.35, r = 0.46; flat(add(frame, new CircleGeometry(r, 36), pane, X0 + 0.06, y, z, [0, PI / 2, 0])); add(frame, new TorusGeometry(r, 0.045, 10, 44), M.coral, X0 + 0.06, y, z, [0, PI / 2, 0]); box(frame, 0.03, 0.03, 2 * r, cream, X0 + 0.075, y, z); box(frame, 0.03, 2 * r, 0.03, cream, X0 + 0.075, y, z); cyl(frame, 0.075, 0.075, 1.02, check, X0 + 0.12, y + r + 0.13, z, [PI / 2, 0, 0], 16); for (const s of [-0.3, 0.3]) add(frame, new TorusGeometry(0.085, 0.016, 6, 18), M.oak, X0 + 0.12, y + r + 0.13, z + s); }
  // 后墙缝着两只布口袋，插着小木勺、一卷地图
  for (const [x, m, up] of [[x0 + 3.35, check, 0], [x0 + 4.15, M.coral, 1]]) { box(frame, 0.56, 0.44, 0.05, m, x, 1.12, ZB + 0.09); box(frame, 0.6, 0.07, 0.07, M.sageMatte, x, 1.35, ZB + 0.1); for (const e of [-0.22, 0.22]) add(frame, new SphereGeometry(0.028, 10, 6), cream, x + e, 1.35, ZB + 0.135); if (up) { cyl(frame, 0.07, 0.07, 0.52, cream, x - 0.08, 1.48, ZB + 0.08, [0, 0, 0.14], 14); add(frame, new TorusGeometry(0.073, 0.014, 6, 16), M.coral, x - 0.1, 1.55, ZB + 0.08, [PI / 2, 0.14, 0]); } else { cyl(frame, 0.02, 0.02, 0.44, M.oak, x + 0.1, 1.5, ZB + 0.08, [0, 0, -0.12], 8); const s = add(frame, new SphereGeometry(0.075, 12, 8), M.oak, x + 0.13, 1.74, ZB + 0.08); s.scale.set(0.9, 1.2, 0.45); } }
  // 对着院子那头：帆布往后收成一束，拿布带扎着；前面那根杆上也扎一束
  const bunch = (x, z, h) => { const e = new LatheGeometry([[0.13, 0.04], [0.19, 0.1], [0.2, 0.45], [0.15, 0.85], [0.08, 1.05], [0.075, 1.12], [0.13, 1.35], [0.17, 1.8], [0.13, h]].map((p) => new Vector2(...p)), 26), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.16 * sin(a * 6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } e.computeVertexNormals(); add(frame, e, duck, x, 0, z); add(frame, new TorusGeometry(0.09, 0.03, 8, 22), M.coral, x, 1.08, z, [PI / 2, 0, 0]); };
  bunch(X1, -0.62, EV); bunch(X1 + 0.02, PZ - 0.1, 2.9);

  // —— 顶 ——  后坡帆布、前檐条纹布、两头的三角，檐边一圈荷叶边和小灯
  const top = new Group(), A = X0 - 0.16, C = X1 + 0.16, sag = (x) => 0.05 * (0.5 - 0.5 * cos(((x - A) / (C - A)) * PI * 2)), at = (u, z) => { const x = A + u * (C - A); return [x, cloth(z) - sag(x), z]; };
  drape(top, (u, v) => at(u, ZB - 0.22 + v * (rz - ZB + 0.22)), 20, 14, duck, ([x, , z]) => [x * 0.4, z * 0.4]); drape(top, (u, v) => at(u, rz + v * (lz - rz)), 24, 18, sail, ([x, , z]) => [x * 0.5, z * 0.5]);
  cyl(top, 0.05, 0.05, C - A - 0.1, M.oak, (A + C) / 2, ry - 0.06, rz, [0, 0, PI / 2], 12); cyl(top, 0.045, 0.045, C - A - 0.1, M.oak, (A + C) / 2, cloth(PZ) - 0.13, PZ, [0, 0, PI / 2], 12);
  tube(top, Array.from({ length: 13 }, (_, i) => { const p = at(i / 12, rz); return [p[0], p[1] + 0.02, p[2]]; }), 0.05, M.coral, 24); // 屋脊上包一道珊瑚色的边
  hem(top, (t) => at(t, lz), C - A, A); hem(top, (t) => at(1, rz + t * (lz - rz)), lz - rz, 0, duck); hem(top, (t) => at(0, rz + t * (lz - rz)), lz - rz, 0, duck);
  const gable = (x, z) => drape(top, (u, v) => { const q = ZB + u * (z - ZB), h = max(EV, cloth(q) - 0.05); return [x, EV - 0.03 + v * (h - EV + 0.03), q]; }, 18, 5, duck, ([, y, q]) => [q * 0.4, y * 0.4]); gable(X0, SHUT); gable(X1, -0.62);
  tube(top, [[X1 + 0.01, EV - 0.02, ZB], [X1 + 0.01, EV - 0.02, -0.62]], 0.03, cream, 4); tube(top, [[X1 + 0.02, EV, -0.62], [X1 + 0.02, cloth(-0.62) - 0.04, -0.62]], 0.03, cream, 4);
  // 拉绳：左前角拴在桌上的小沙袋上，右前角拴在院子的角柱上
  { const p = [X0, cloth(PZ) + 0.12, PZ], b = [X0 - 0.55, -0.24, PZ + 0.95]; tube(top, [p, [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2 - 0.05, (p[2] + b[2]) / 2], b], 0.014, string, 12).castShadow = false; tube(top, [[X1, cloth(PZ) + 0.12, PZ], [(X1 + YARD[0]) / 2 - 0.04, 2.05, 5.35], [YARD[0] - 0.08, 1.02, YARD[3] + 0.06]], 0.014, string, 12).castShadow = false; }
  { const s = add(base, new SphereGeometry(0.24, 20, 14), check, X0 - 0.55, -0.38, PZ + 0.95); s.scale.set(1, 0.62, 0.85); cyl(base, 0.05, 0.07, 0.1, M.oak, X0 - 0.55, -0.23, PZ + 0.95, null, 10); }
  // 屋脊底下一盏灯，檐边一串小灯；屋脊两头各一面小三角旗
  const lx = cx + 0.4, lampY = ry - 0.72; cyl(top, 0.012, 0.012, 0.6, M.oak, lx, lampY + 0.36, rz + 0.1); cyl(top, 0.09, 0.1, 0.06, M.oak, lx, lampY + 0.2, rz + 0.1); top.userData.lamps = [[lx, lampY, rz + 0.1]];
  const tick = strand(top, { n: lite ? 12 : 16, bulb, cord: string, geo: pearl(), bright: 0.7, at: (t) => { const p = at(0.02 + 0.96 * t, lz); return [p[0], p[1] - 0.24 - 0.17 * abs(sin(t * 5 * PI)), lz - 0.03]; } });
  for (const [x, m] of [[X0 - 0.02, sail], [X1 + 0.02, M.coral]]) drape(frame, (u, v) => [x, ry + 0.14 - v * 0.32 * (1 - u) - u * 0.16, rz + 0.04 + u * 0.5], 6, 4, m, ([, y, z]) => [z, y]);
  return { base: done(base), frame: done(frame), top: done(top), lamp: [lx, lampY - 0.35, rz + 0.2], tick };
}
