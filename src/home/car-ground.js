// 小木车能去的那片桌面：桌上有什么、开得到哪儿、想去的地方去不了就挪到最近的一处。只算，不碰画面。
// 桌上要绕开的东西都从 solidsOf 和 houseOf 这两处问。以后桌上多了什么，往 houseOf 里加一行就行：找路、停车、防撞、点它都会跟着认
import { SIZE } from './pantry.js';
import { outward, setAt } from './looks.js';
import { boxOf } from './plan.js';
import { rectDistance } from './nav.js';
import { CAR, FIELD, sweep } from './car-path.js';
import { placesOf } from './where.js';
import { HOMES } from '../pets.js';

const { min, max, abs, hypot, sin, cos, ceil, round, PI } = Math;
// 每样都是 { x, z, a 转, w 半宽, d 半深, r 再胖一圈, h 多高, key 叫什么 }

// 围栏外头桌上摆着的：储物架、本子、小盒、篮子、木牌、纸箱、小相机、花箱、桌布上散的小东西、装零食的小碟
export function solidsOf(H, car) {
  const C = car.plan, P = H.pantry, S = [], c = (x, z, r, h = 0, key = '') => S.push({ x, z, a: 0, w: 0, d: 0, r, h, key }), rect = (x, z, a, w, d, h = 0, key = '') => S.push({ x, z, a, w, d, r: 0, h, key }), { dish } = car.yard;
  if (P?.root && P.key) rect(P.root.position.x, P.root.position.z, P.root.rotation.y, (SIZE[0] / 2) * P.k, (SIZE[2] / 2) * P.k, SIZE[1] * P.k, 'pantry');
  for (const q of H.desk?.items || []) rect(q.x, q.z, q.r, q.size[0] * q.s, q.size[2] * q.s, q.size[1] * q.s, q.key);
  if (H.sign) c(H.sign[0], H.sign[1], 0.95 * H.sign[2], 1.5 * H.sign[2], 'sign'); if (H.box?.out) { c(H.box.x, H.box.z, 1.1, 0.9, 'box'); if (H.box.mouth) c(H.box.mouth.x, H.box.mouth.z, 0.8 * H.unit); } if (H.snapper?.at != null) c(H.snapper.lens.x, H.snapper.lens.z, 0.32, 0, 'snapper'); // 小相机支在围栏外头，车和鼠都从旁边过
  for (const [x, z, r] of H.desk?.taken(true) || []) if (!C.box.some(([a, b, w, d]) => abs(a - x) < w && abs(b - z) < d)) c(x, z, r); // 花箱按真的大小算
  for (const [x, z, w, d] of C.box) rect(x, z, 0, w, d); c(dish.x, dish.z, 0.26, 0.1, 'dish'); return S;
}
// 房子自己占的地方，连楼梯、侧屋，一直到围栏前头那道边。floors 是点着房子时用的：[地面, 多高]
// 还没写进平面里的边角（量画出来的模型得来）：[x0, x1, z0, z1]
const MORE = { green: [[8.3, 11.1, -4.7, -1.7], [8.8, 12.5, -1.7, 1.9], [8.2, 9.4, 3.2, 4.9]] }; // 花房右边那盆花、水壶和它的长嘴、几只空盆
const SIDED = { green: [[7.7, 9.4, -2, 3.2], [11.9, 15.6, 4.2, 5.35]], van: [[-17.6, -16.9, 5.1, 5.85]] }; // 搭着侧屋才有的：玻璃短廊外头的花箱和框、小花房前面的花箱；帐篷角上的沙袋和拉绳
// 同一张桌上的三只仓鼠窝：围栏，外加它们自己摆在桌上的储物架、本子、桌布角上的东西。那几家没搭起来的时候也得知道，所以按它们会摆的那一片算（宽屏在前面靠左，竖屏在右边），见 test/pens.test.cjs
// pen 是哪一家。front：围栏前面空着的那一段 [x0, x1, z]，车就停在这儿
export function pensOf(H, kind) {
  if (H.data.solo) return []; const P = placesOf(H.type), S = []; for (const h of HOMES) { if (!h.solo) continue; const { x, z } = P[h.key], [W, D] = h.size.map((v) => v / 2), box = (a, b, c, d, e) => S.push({ x: x + (a + b) / 2, z: z + (c + d) / 2, a: 0, w: (b - a) / 2, d: (d - c) / 2, r: 0, h: e, key: 'pen', pen: h.key, front: [x + 2.5, x + W - 0.6, z + D + 0.35] });
    box(-W - 0.35, W + 0.35, -D - 0.35, D + 0.35, 2.6); box(W, W + 3.3, -D - 1.9, D, 1.6); if (kind === 'tall') box(-W, 1.4, D, D + 1.5, 0.3); else box(-W - 1.8, 2.1, D, D + 5.2, 1.6);
  } return S;
}
// 有几样实际上比点得着的那块大一圈：盒盖往后斜着、篮子的提手、书签、相机的架子；散在桌布上的有长有短
const WIDER = { gifts: 0.25, diary: 0.3, care: 0.06, snapper: 0.36, small: 0.42, set: 0.7 };
// 换了桌布，角上多一组大的
function dressed(H, S) { if (H.room.looks.now.table === 'oak') return; const W = H.annex && H.plan.LV[H.plan.wing].rect, [x, z, s] = setAt(H.flat, H.data.solo, ...H.size, H.mid, outward(H.plan).shift, W); S.push({ x, z, a: 0, w: 0, d: 0, r: 1.88 * s, h: 2.4 * s, key: 'set' }); }
export function houseOf(H, car) {
  const C = car.plan, front = H.flat ? 6.97 : C.edge, S = pensOf(H, car.kind), box = (x0, x1, z0, z1, h, key = 'house') => S.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: 0, w: (x1 - x0) / 2, d: (z1 - z0) / 2, r: 0, h, key });
  if (H.flat) { dressed(H, S); const [x0, , z0] = H.span(0); box(x0 - 0.35, C.side ? C.edge : 7.85, z0 - 0.35, front, 1.7); return S; }
  const F = H.plan.floors, own = F.filter((f) => !f.wing), B = own.map((f) => boxOf(f.area)); box(min(...B.map((b) => b[0])) - 0.35, max(...B.map((b) => b[1])) + 0.35, min(...B.map((b) => b[2])) - 0.35, front, 1.7);
  for (const l of H.plan.links) if (!l.wing) { const L = l.line?.length ? l.line : [l.ramp.a, l.ramp.b], w = l.w / 2 + 0.25, X = L.map((p) => p[0]), Z = L.map((p) => p[2]); box(min(...X) - w, max(...X) + w, min(...Z) - w, max(...Z) + w, 1.7); }
  if (H.plan.wing != null && H.lvs > H.plan.base) { const [x0, x1, z0, z1] = H.plan.LV[H.plan.wing].rect; box(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.35, 2.6); for (const b of SIDED[H.type] || []) box(...b, 1.7, 'pot'); }
  if (car.stile?.a != null && car.over?.ladder) { const { w } = car.over.ladder, z = H.span(0)[3]; box(car.stile.a - w - 0.1, car.stile.a + w + 0.1, z, z + 0.52, 1.2, 'stile'); } // 花房那架小木梯的脚
  for (const b of MORE[H.type] || []) box(...b, 1.7, 'pot'); dressed(H, S);
  return S;
}

const CELL = 0.25, NEED = sweep(CAR.tight) + 0.1, SIDE = CAR.tight;
// 旗子插在离绕圈的圆心多远的地方，车才停得到它旁边：在外侧、在里侧
const NEAR = 1.3, RING = [2, 2.62], KEEP = 0.26, RIM = 1.6; // 旗子离这片桌面的边留一点，车还要绕
export class Ground {
  // 一格格往外画，work() 每回画一点，画完 ready
  constructor(H, car) {
    const T = car.yard.T.c, house = houseOf(H, car), B = house.filter((q) => q.key === 'house'), x0 = min(...B.map((q) => q.x - q.w)), x1 = max(...B.map((q) => q.x + q.w)), z1 = max(...B.map((q) => q.z + q.d)), pen = house.find((q) => q.pen); this.pens = house.filter((q) => q.pen);
    const wide = (q) => ({ ...q, r: q.r + max(0, min(WIDER[q.key || (q.r > 0 && q.r < 0.5 ? 'small' : '')] || 0, rectDistance(q, T.x, T.z) - FIELD)) }); this.house = house.map(wide); this.things = solidsOf(H, car).map(wide); /* 停车那一圈是早就挑好的空地，胖出来的不占它 */ this.solids = [...this.things, ...this.house]; this.home = T; this.ready = false;
    this.box = [min(x0 - 12, T.x - 5), max(x1 + 12, T.x + 5, pen ? pen.x + pen.w + 1.2 : 0), min(z1 - 12, T.z - 4.5, pen ? pen.front[2] - 0.6 : 0), max(z1 + 11, T.z + 5)]; // 左边出去将近一个房子宽，往前到桌面中间；右边一直到头一家仓鼠的门口，再往后的两家太远了，一趟开不回来
    this.nx = ceil((this.box[1] - this.box[0]) / CELL) + 1; this.nz = ceil((this.box[3] - this.box[2]) / CELL) + 1; this.job = this.draw();
  }
  static keyOf(H, car) { return [...solidsOf(H, car), ...houseOf(H, car)].map((q) => [q.x, q.z, q.w, q.d, q.r].map((v) => v.toFixed(2))).join() + car.key; }
  // 离最近的东西多远；桌面这一片的边也算
  clear(x, z) {
    const [a, b, c, d] = this.box; let q = min(x - a, b - x, z - c, d - z);
    for (const s of this.solids) { const t = q + s.w + s.d + s.r + 1e-9, dx = x - s.x, dz = z - s.z; if (t > 0 && dx * dx + dz * dz < t * t) q = min(q, rectDistance(s, x, z)); } return q;
  }
  at(x, z) { const i = round((x - this.box[0]) / CELL), j = round((z - this.box[2]) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  X(k) { return this.box[0] + (k % this.nx) * CELL; }
  Z(k) { return this.box[2] + ((k / this.nx) | 0) * CELL; }
  // ring：车能在哪些圆心上原地绕圈；其中哪些从停车的地方开得过去（挪着圆心一路走，或者一左一右换个圆心）；body：后轮轴能到哪些格子
  *draw() {
    const { nx, nz } = this, n = nx * nz, free = new Uint8Array(n), ring = (this.ring = new Uint8Array(n)), body = (this.body = new Uint8Array(n)); let c = 0;
    for (let k = 0; k < n; k++) { free[k] = this.clear(this.X(k), this.Z(k)) >= NEED ? 1 : 0; if (++c % 900 === 0) yield; }
    const st = [], put = (k) => { if (k >= 0 && free[k] && !ring[k]) { ring[k] = 1; st.push(k); } }, { x, z } = this.home; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) put(this.at(x + i * 0.2, z + j * 0.2));
    const spill = function* (nx) { while (st.length) { const k = st.pop(), i = k % nx; if (i) put(k - 1); if (i < nx - 1) put(k + 1); put(k - nx < 0 ? -1 : k - nx); put(k + nx < n ? k + nx : -1); if (++c % 3000 === 0) yield; } }; yield* spill(nx);
    for (let more = true; more; ) { more = false; for (let k = 0; k < n; k++) { if (!free[k] || ring[k]) continue; for (let a = 0; a < 24; a++) { const q = this.at(this.X(k) + 2 * SIDE * cos((a * PI) / 12), this.Z(k) + 2 * SIDE * sin((a * PI) / 12)); if (q >= 0 && ring[q]) { put(k); more = true; break; } } if (++c % 400 === 0) yield; } yield* spill(nx); }
    const O = []; for (let a = 0; a < 32; a++) O.push([round((SIDE * cos((a * PI) / 16)) / CELL), round((SIDE * sin((a * PI) / 16)) / CELL)]);
    for (let k = 0; k < n; k++) if (ring[k]) { const i = k % nx, j = (k / nx) | 0; for (const [a, b] of O) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < nz) body[v * nx + u] = 1; } if (++c % 700 === 0) yield; }
    this.ready = true;
  }
  work(n = 1) { for (let i = 0; i < n && !this.ready; i++) this.job.next(); return this.ready; }
  // 旗子插这儿，车停得到旁边吗
  fits(x, z, keep = KEEP) {
    const [a, b, c, d] = this.box; if (this.clear(x, z) < keep || min(x - a, b - x, z - c, d - z) < RIM) return false; const R = ceil(RING[1] / CELL), k0 = this.at(x, z); if (k0 < 0) return false; const i0 = k0 % this.nx, j0 = (k0 / this.nx) | 0;
    for (let j = max(0, j0 - R); j <= min(this.nz - 1, j0 + R); j++) for (let i = max(0, i0 - R); i <= min(this.nx - 1, i0 + R); i++) { if (!this.ring[j * this.nx + i]) continue; const d = hypot(this.box[0] + i * CELL - x, this.box[2] + j * CELL - z); if (d < NEAR || (d > RING[0] && d < RING[1])) return true; } return false;
  }
  // 离 (x, z) 最近、插得了旗子的地方。ok：另外还要避开什么。一圈圈往外找，找一圈歇一下
  *nearest(x, z, ok = () => true, far = 14) {
    const [a, b, c, d] = this.box, X = min(b - RIM, max(a + RIM, x)), Z = min(d - RIM, max(c + RIM, z)); let n = 0;
    for (let r = 0; r < far; r += 0.25) { let best = null, bd = 1e9; const m = r ? ceil((2 * PI * r) / 0.3) : 1; for (let i = 0; i < m; i++) { const u = X + r * cos((i / m) * 2 * PI), v = Z + r * sin((i / m) * 2 * PI), q = hypot(u - x, v - z); if (q < bd && this.fits(u, v) && ok(u, v)) { best = { x: u, z: v }; bd = q; } if (++n % 60 === 0) yield; } if (best) return best; } return null;
  }
  // 仓鼠家门口：围栏前面空着的那一段，挨近一点、往中间一点的先挑
  post(key, ok = () => true) {
    const q = this.pens.find((s) => s.pen === key); if (!q) return null; const [a, b, z] = q.front, m = (a + b) / 2, L = []; for (let x = a; x <= b + 1e-6; x += 0.25) for (const g of [0.5, 0.75, 1, 1.3]) L.push([abs(x - m) + 2 * g, x, z + g]);
    const s = L.sort((u, v) => u[0] - v[0]).find(([, x, y]) => this.fits(x, y, 0.2) && ok(x, y)); return s ? { x: s[1], z: s[2] } : null;
  }
  // 桌上一样东西旁边，哪儿最合适：先挑朝着你这一面的，也别太绕。eye：镜头在哪边；from：车在哪儿
  *beside(q, eye, from, ok = () => true) {
    const c = cos(q.a), s = sin(q.a), l = hypot(eye.x - q.x, eye.z - q.z) || 1, L = []; let best = null, bd = 1e9;
    for (const g of [0.3, 0.55, 0.9]) for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * PI, u = cos(t), v = sin(t), k = min((q.w + q.r + g) / (abs(u) || 1e-9), (q.d + q.r + g) / (abs(v) || 1e-9)); const e = q.w ? k : q.r + g; L.push([q.x + u * e * c + v * e * s, q.z - u * e * s + v * e * c, g]); }
    let n = 0; for (const [x, z, g] of L) { const w = 1.6 * g - (1.3 * ((x - q.x) * (eye.x - q.x) + (z - q.z) * (eye.z - q.z))) / l / (hypot(x - q.x, z - q.z) || 1) + 0.07 * hypot(x - from.x, z - from.z); if (w < bd && this.fits(x, z, 0.2) && ok(x, z)) { best = { x, z }; bd = w; } if (++n % 24 === 0) yield; } return best;
  }
}
