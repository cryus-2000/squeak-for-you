// 树屋：树下、树台、高台、鸟窝。纯数据，模型（house-tree.js）、走路、布置、镜头都从这里拿数
import { arc, climb, depthIn, loop, near, round2, spline } from '../plan.js';
const { PI, sin, cos, exp, hypot, max, abs, round } = Math, rad = (d) => (d * PI) / 180;
const Y1 = 3.5, Y2 = 6.3, SLAB = 0.24, M = 0.08;
export const TRUNK = { x: -0.5, z: -2.7, top: Y2 + 2.9 };
// 树干多粗：树根撒开，高处那间屋鼓出来一圈，里面才转得开身
export const trunkR = (y) => 1.62 + 0.52 / (1 + exp((y - 2.9) * 1.9)) + 0.34 * exp(-max(0, y + 0.1) / 0.55) + 0.16 * exp(-(((y - Y2 - 1.1) / 1.05) ** 2));
export const ROOTS = [0.02, 0.72, 1.93, 2.85, 3.7, 4.7, 5.6], NEST = { x: 5.7, z: -3.35, r: 2.1, bowl: 1.68, rim: 0.66, back: 0.82 }, POSTS = [[6.75, -4.25, 0.17], [6.35, 0.75, 0.17]];
// 洞口。DEN 树根的大洞，两边各开一扇小圆洞，转着看也看得见里头；DOORS 高处两个门洞；WINDOW 朝镜头的圆窗，底下是平的窗台
export const DEN = { a: rad(76), w: 1.26, h: 2.45 }, PORTS = [{ a: rad(17), y: 0.98, r: 0.66 }, { a: rad(136), y: 1.02, r: 0.6 }], DOORS = [{ a: rad(192), w: 0.56, h: 1.3 }, { a: rad(-7), w: 0.56, h: 1.3 }], WINDOW = { a: rad(68), y: 1.32, r: 0.68, sill: 0.8 };
export const ROOM = { r: (y) => trunkR(y) - 0.18, top: Y2 + 2.78 }; // 高处那间屋的里壁
const at = (a, r) => round2(TRUNK.x, TRUNK.z, r, a);
// 垫子中间凹、边上高：尾巴搁在上面的高低（模型照这个铺）
export const MAT = { r: 1.85, y: (d) => 0.085 + 0.12 * (d / 1.85) ** 3 }, CUSHION = (d) => 0.05 + 0.15 * (d / (NEST.bowl + 0.02)) ** 6;
const O = [
  loop([[-7.75, -0.3], [-7.1, 2.9], [-4, 4.75], [-0.2, 4.55], [3.6, 4.85], [6.9, 3.6], [7.75, 0], [6.9, -3.7], [3.4, -5.35], [-0.6, -5.65], [-4.6, -5.3], [-7.2, -3.7]]),
  loop([[1.5, -1.45], [2.75, 0.85], [4.9, 1.7], [6.8, 1], [7.45, -1.1], [7.45, -3.6], [6.1, -5.2], [3.4, -5.45], [1.35, -4.4], [1.1, -2.9]]),
  loop([[-2.12, -2.55], [-3.62, -1.95], [-3.5, -0.45], [-4.95, 0.9], [-6.95, 0.6], [-8.3, -1.3], [-8.4, -3.6], [-6.95, -5.45], [-4.2, -5.6], [-2.3, -4.8], [-1.75, -3.6]]),
];
// 旁边那棵矮树：树干在 STUB，树台绕着它朝前铺开，和主树的树台一样高。中间一座绳桥，从上树的坡道上头跨过去
export const STUB = { x: 12.55, z: -3.7, r: 0.8, top: 7.2 }, SIDE_POSTS = [[10.95, 1.05, 0.15], [14.35, 0.75, 0.15]];
const S1 = loop([[9.95, -0.7], [10.15, 1.25], [11.7, 2.2], [13.8, 2.05], [15.25, 0.75], [15.6, -1.6], [14.9, -3.9], [13.2, -5], [11.2, -4.55], [10, -2.9]]);
export const ROPE = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [6.72 + 3.4 * t, Y1 + 0.04 - 0.14 * sin(t * PI), 0.98 - 0.23 * t]; }); // 绳桥：两头搭在板子边上，中间垂一点
const crossing = [[5.1, Y1 + 0.03, 1], [6.1, Y1 + 0.03, 0.98], ...ROPE, [10.8, Y1 + 0.03, 0.72], [11.4, Y1 + 0.03, 0.6]];
const branch = climb(spline([[5.9, 3.45], [7.25, 2.75], [8.35, 1.25], [8.75, -0.8], [8.35, -2.75], [7.35, -3.75]]), 0.02, Y1 + 0.16).map(([x, y, z]) => [x, Math.min(y, Y1), z]), /* 到板子边上就齐平了，不留一道坎 */ spiral = climb(arc(TRUNK.x, TRUNK.z, 2.68, 34, 162, 32), Y1, Y2), L = at(rad(192), 1.62), D = at(rad(-7), 1.62);
export const deck = Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = D[0] + 0.12, x = a + (NEST.x - NEST.r + 0.1 - a) * t; return [x, Y2 + 0.04 - 0.16 * sin(t * PI), D[1] + (NEST.z - D[1]) * t]; });
const limb = (min, r0, r1, a, b, c) => ({ min, line: Array.from({ length: 25 }, (_, i) => { const t = i / 24, q = (e) => (1 - t) ** 2 * a[e] + 2 * t * (1 - t) * b[e] + t * t * c[e]; return [q(0), q(1), q(2), r0 + (r1 - r0) * t]; }) });

const links = [
  { from: 0, to: 1, kind: 'curve', w: 1.14, cap: 2, tread: 0.02, ramp: { path: branch }, shade: { t: 0.16 }, line: [[4.6, 0, 3.55], ...branch, [6.7, Y1 + 0.03, -4.05], [5.9, Y1 + 0.03, -4.1]] },
  { from: 1, to: 2, min: 4, kind: 'curve', w: 1.14, cap: 2, tread: 0.02, ramp: { path: spiral }, shade: { t: 0.16 }, line: [[2.55, Y1 + 0.03, -3.6], [2.3, Y1 + 0.03, -2.6], ...spiral, [-3.25, Y2 + 0.03, -2.5], [-3.55, Y2 + 0.03, -3.2]] },
  // 穿过高处那间屋，再过吊桥。没有 ramp：脚下就是 line。cap 1：一次一只。屋里靠后墙走，圆窗跟前空着，趴在那儿的不挡路
  { from: 2, to: 3, min: 4, kind: 'level', w: 1.1, cap: 1, shade: { line: deck, t: 0.12 }, line: [[-3.4, Y2 + 0.03, -3.25], [...at(rad(192), 1.95)].toSpliced(1, 0, Y2 + 0.04), [...at(rad(192), 1.25)].toSpliced(1, 0, Y2 + 0.04), [TRUNK.x - 0.5, Y2 + 0.04, TRUNK.z - 0.56], [TRUNK.x, Y2 + 0.04, TRUNK.z - 0.62], [TRUNK.x + 0.5, Y2 + 0.04, TRUNK.z - 0.55], [...at(rad(-7), 1.2)].toSpliced(1, 0, Y2 + 0.04), ...deck, [NEST.x - 1.1, Y2 + 0.08, NEST.z], [NEST.x - 0.3, Y2 + 0.08, NEST.z + 0.05], [NEST.x + 0.35, Y2 + 0.08, NEST.z + 0.3], [NEST.x + 0.75, Y2 + 0.08, NEST.z + 0.6]] },
];
// 护栏沿着板子的边走，路口、贴着树干的地方空着。朝前的几段可以趴着往外看
const side = (P) => (P.reduce((s, [x, z], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * z; }, 0) > 0 ? 1 : -1);
const ways = [...links, { from: 1, to: 4, line: crossing }]; // 连绳桥一起算：树台上那个口子一直留着，桥没搭的时候先用一截护栏拦上（panels、house-tree.js 的 gate）
const railsOf = (lv, y, P = O[lv]) => {
  const n = P.length, s = side(P), out = [], face = (i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; return (-(b[0] - a[0]) / hypot(b[0] - a[0], b[1] - a[1])) * s; }; // 往外的那边有多朝前
  const ok = P.map(([x, z]) => hypot(x - TRUNK.x, z - TRUNK.z) > trunkR(y + 0.4) + 0.16 && !ways.some((l) => { if (l.from !== lv && l.to !== lv) return false; const q = near(l.line, x, z); return q.d < 0.7 && q.y < y + 0.95 && q.y > y - 0.9; })), k = ok.indexOf(false); let cur = null;
  const end = () => { if (cur?.line.length > 2) out.push(cur); cur = null; };
  for (let i = 0; i <= n; i++) { const j = (k + i) % n, front = face(j) > 0.45; if (!ok[j]) { end(); continue; } if (cur && cur.peer !== front) { cur.line.push(P[j]); end(); } (cur ||= { line: [], peer: front }).line.push(P[j]); } end();
  return out;
};
const food = { 1: 'food', 2: 'food' }, trunk = (lv, r) => ({ key: 'trunk', lv, min: 1, solid: true, disc: [TRUNK.x, TRUNK.z, r], say: 'trunk' });
const floors = [
  { name: '树下', y: 0, cloth: 0, fit: 'solids', area: { poly: O[0], inset: M }, room: 99, out: '超出木板了', rails: railsOf(0, 0) },
  { name: '树台', y: Y1, cloth: 0.03, fit: 'solids', area: { poly: O[1], inset: M }, room: 3, out: '超出木板了', rails: railsOf(1, Y1) },
  { name: '高台', y: Y2, cloth: 0.03, fit: 'solids', area: { poly: O[2], inset: M }, room: 3, out: '超出木板了', rails: railsOf(2, Y2) },
  { name: '鸟窝', y: Y2, cloth: 0.06, slab: 0.5, bare: true, area: { disc: [NEST.x, NEST.z, NEST.r], inset: M }, walk: { disc: [NEST.x, NEST.z, NEST.bowl], inset: 0 }, room: 2, out: '超出木板了', rails: [], soft: (x, z) => Y2 + 0.02 + CUSHION(Math.min(NEST.bowl, hypot(x - NEST.x, z - NEST.z))) }, // 一张搭好的窝，不摆家具；脚只踩在窝沿里面
];

// 树台上绳桥那个口子：没搭桥时补上的那一截护栏
export const GATE = (() => { const P = O[1], R = floors[1].rails.flatMap((r) => r.line), on = (p) => R.some((q) => hypot(q[0] - p[0], q[1] - p[1]) < 0.01), n = P.length, L = []; let k = P.findIndex((p) => near(crossing, ...p).d < 0.7); while (!on(P[(k + n - 1) % n])) k--; k = (k + n - 1) % n; for (L.push(P[k]); L.length < 2 || !on(L.at(-1)); ) L.push(P[(k = (k + 1) % n)]); return L; })();
// 侧屋：怎么填见 README“给一座房子加侧屋”
const grove = {
  name: '矮树台', from: 1, fit: 'solids', area: { poly: S1, inset: M }, room: 4, want: [0.33, 0.18, 0.15, 0.08, 0.26], out: '超出木板了', slab: SLAB, rails: railsOf(4, Y1, S1),
  door: { w: 1.16, line: crossing, out: [4.95, 7, 0.45, 1.6], in: [9.9, 11.7, 0, 1.4], shade: { line: ROPE, t: 0.14 } },
  zones: [{ key: 'trunk', solid: true, disc: [STUB.x, STUB.z, STUB.r + 0.06], say: 'trunk' }],
  panels: [
    ...railsOf(4, Y1, S1).flatMap(({ line: L }) => L.slice(1).map((b, i) => [[L[i][0], Y1, L[i][1]], [b[0], Y1, b[1]], -0.2, 0.84, 0.12])),
    ...ROPE.slice(1).flatMap((b, i) => { const a = ROPE[i]; return [[a, b, -0.12, 0, 1.16], ...[-0.62, 0.62].map((e) => [[a[0], a[1], a[2] + e], [b[0], b[1], b[2] + e], 0, 0.8, 0.06])]; }),
    ...Array.from({ length: 14 }, (_, i) => { const p = (k) => round2(STUB.x, STUB.z, STUB.r - 0.1, (k / 14) * 2 * PI), [a, b] = p(i), [c, d] = p(i + 1); return [[a, Y1, b], [c, Y1, d], -0.1, 2.6, 0.24]; }),
  ],
  fixtures: [{ kind: 'piece', key: 'moss', x: 14, z: -0.75, r: 3 }, { kind: 'piece', key: 'acorns', x: STUB.x, z: STUB.z + STUB.r - 0.02, r: 0 }], // 苔藓垫、藏着橡果的小树洞：样子在 grove-props.js
  kit: [{ key: 'flower', x: 11.1, z: -2.75, r: 0 }],
  goal: { done: 6, close: 7 },
  talk: { pass: '正在过桥', rail: ['到栏杆边上去', '扒着栏杆看外面'], to: { scout: '过桥去看看', first: '头一回过桥来，到处闻闻', find: '过桥去找' }, back: { down: '过桥回大树去', higher: '想回大树那边看看', lower: '想回大树那边看看', smell: '闻到树下有好吃的' } },
  words: { gets: '旁边种一棵矮树，搭一座绳桥过去。上头铺了苔藓，树洞里还藏着橡果。', building: '木板和麻绳都到啦！手上空下来，我们就把绳桥搭起来。', built: '绳桥拴好啦，矮树台也铺上了苔藓，看看谁先过桥。', quiet: '矮树台的木板备好了，想搭的时候去“布置”里搭起来。', diary: '树屋旁边多了一棵矮树，从树台搭了绳桥过去，上头铺了一块苔藓。' },
};
// —— 尾巴撞得到的 ——  护栏、坡道，再加上树干（里外两层，洞口空着）、板子、吊桥和窝沿
const HOLES = { 0: [DEN, ...PORTS], 1: [], 2: [...DOORS, WINDOW] };
const strips = (S, y, x0, x1, z0, z1, t) => { const out = []; for (let z = z0; z < z1; z += 0.22) { let a = null; for (let x = x0; x <= x1 + 0.01; x += 0.08) { const on = x <= x1 && depthIn(S, x, z) > 0; if (on && a === null) a = x; if (!on && a !== null) { if (x - a > 0.1) out.push([[a, y, z], [x, y, z], -t, 0, 0.23]); a = null; } } } return out; };
function panels(n, wing) {
  const T = [], y = floors.map((f) => f.y);
  for (const f of floors.slice(0, n)) for (const { line: L } of f.rails) for (let i = 1; i < L.length; i += 2) { const a = L[i - 1], b = L[Math.min(L.length - 1, i + 1)]; T.push([[a[0], f.y, a[1]], [b[0], f.y, b[1]], -0.2, 0.84, 0.12]); }
  for (const l of links) if (n >= (l.min ?? 2) && l.ramp) { const P = l.ramp.path, o = l.w / 2 + 0.1; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], q = hypot(b[0] - a[0], b[2] - a[2]), nx = (-(b[2] - a[2]) / q) * o, nz = ((b[0] - a[0]) / q) * o; for (const e of [-1, 1]) T.push([[a[0] + nx * e, a[1], a[2] + nz * e], [b[0] + nx * e, b[1], b[2] + nz * e], -0.06, 0.84, 0.12]); T.push([a, b, -0.058, 0.058, l.w + 0.16]); } }
  if (n > 1 && !wing) for (let i = 1; i < GATE.length; i++) T.push([[GATE[i - 1][0], Y1, GATE[i - 1][1]], [GATE[i][0], Y1, GATE[i][1]], -0.2, 0.84, 0.12]);
  // 树干一圈 56 块。有洞的那几块断开，洞上面照样挡；切得细，门框边上才不漏
  for (let i = 0; i < 56; i++) for (const [lo, hi, lv] of [[0, Y1 - 0.1, 0], [Y1 - 0.1, Y2 - 0.02, 1], [Y2, Y2 + 2.4, 2]]) {
    const m = (lo + hi) / 2, r = trunkR(lv ? m : 0.9) - (lv === 1 ? 0.12 : 0.17), a0 = (i / 56) * 2 * PI, a1 = ((i + 1) / 56) * 2 * PI, am = (a0 + a1) / 2, hole = HOLES[lv].find((h) => abs(Math.atan2(sin(am - h.a), cos(am - h.a))) * r < (h.w || h.r) + 0.04 && (lv < 2 || n > 3)), [ax, az] = at(a0, r), [bx, bz] = at(a1, r), put = (p, q) => q - p > 0.05 && T.push([[ax, lo, az], [bx, lo, bz], p, q, lv === 1 ? 0.24 : 0.3]);
    if (!hole) put(0, hi - lo); else if (hole.h) put(hole.h - 0.1, hi - lo); else { put(0, hole.sill ?? hole.y - hole.r + 0.06); put(hole.y + hole.r - 0.06, hi - lo); }
  }
  // 树根：一条条往外伸，越往外越矮
  for (const a of ROOTS) for (const [r0, r1, h, t] of [[1.9, 2.5, 0.44, 0.8], [2.5, 2.68, 0.24, 0.6], [2.68, 2.84, 0.11, 0.4]]) { const [ax, az] = at(a, r0), [bx, bz] = at(a, r1); T.push([[ax, 0, az], [bx, 0, bz], -0.1, h, t]); }
  if (n > 1) T.push(...strips(floors[1].area, Y1, 1, 7.5, -5.5, 1.8, SLAB)); if (n > 2) T.push(...strips(floors[2].area, Y2, -8.3, -1.7, -5.7, 1, SLAB));
  if (n > 3) {
    for (let i = 1; i < deck.length; i++) { const a = deck[i - 1], b = deck[i]; T.push([a, b, -0.12, 0, 1.1]); for (const e of [-0.6, 0.6]) T.push([[a[0], a[1], a[2] + e], [b[0], b[1], b[2] + e], 0, 0.8, 0.06]); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, b = ((i + 1) / 24) * 2 * PI, m = (a + b) / 2; if (abs(Math.atan2(sin(m - PI), cos(m - PI))) < 0.36) continue; const p = (q) => [NEST.x + 1.84 * cos(q), Y2, NEST.z + 1.84 * sin(q)]; T.push([p(a), p(b), -0.3, 0.62, 0.3]); }
    T.push(...strips({ disc: [NEST.x, NEST.z, NEST.r - 0.1] }, Y2 + 0.05, NEST.x - NEST.r, NEST.x + NEST.r, NEST.z - NEST.r, NEST.z + NEST.r, 0.3), [[L[0] - 0.1, Y2 + 0.03, TRUNK.z], [D[0] + 0.1, Y2 + 0.03, TRUNK.z], -0.12, 0, 2.6]);
  }
  return T;
}

// 画面顶到哪儿：树还矮的时候树冠可以出画，老鼠才不会太小
const CROP = (n) => (n > 3 ? 12.75 : n > 1 ? 10.9 : 10.4), V = [[-7.75, 7.75, -5.65, 4.85, 0.46], [1.1, 7.45, -5.45, 1.7, 0.3], [-8.4, -1.75, -5.6, 0.9, 0.24], [3.6, 7.8, -5.4, -1.3, 0.26]], Y = floors.map((f) => f.y);
const win = WINDOW.a, seatR = ROOM.r(Y2 + WINDOW.sill) - 0.02;

grove.view = {
  at: [3.35, CROP(4) * 0.44, -0.5], pts: [[-10.1, -0.5, 4.6], [15.7, -0.5, 1], [15.7, STUB.top + 2, -2.5]], pan: [-8.7, 15.9], shot: Y1 + 3.6,
  desk: { shelf: [-8.6, 3.95, 0.5, 0.82], // 右边那片桌面给矮树了，本子、礼盒挪到左前面和绳桥外头
    wide: { guidebook: [[-7.4, 7.9, 0.3, 0.85], [-5.5, 6.7, 0.3, 1.05], [-4.8, 6.2, 0.25, 0.85]], diary: [[-8.9, 6.2, 0.35, 0.92], [-7.3, 5.75, 0.35, 0.9], [8.8, 3.1, 0.3, 0.85]], care: [[-4.1, 6.2, 0.3, 0.85], [-3.9, 5.95, 0.3, 0.8], [-5.2, 5.6, 0.3, 0.8]], gifts: [[-5.9, 7.1, 0.3, 0.93], [8.8, 3, 0.25, 0.8], [-7.3, 5.3, 0.3, 0.9]] },
    low: { guidebook: [[-7.3, 8, 0.3, 0.95]], care: [[-4, 6.2, 0.3, 0.95]], diary: [[-5.8, 6.8, 0.3, 0.95], [9.5, 3.5, 0.35, 0.85], [-7.3, 5.4, 0.3, 0.8]], gifts: [[-9.1, 6.2, 0.3, 0.95], [-7.3, 5.4, 0.3, 0.9], [-7.4, 6.6, 0.3, 0.85]] } },
  floor: { az: 0.3, el: 0.34, mid: [12.75, -1.4], x: [9.6, 15.9], tall: [9.5, 16], z: [-5, 2.2], edit: [9.6, 15.9].flatMap((q) => [[q, Y1, -5], [q, Y1, 2.2], [q, Y1 + 2.2, -5]]), editX: 12.75 },
};

export const PLAN = {
  wing: grove,
  v: 1, type: 'tree', name: '树屋', bed: true, ground: '树下', slab: SLAB, busy: true, // busy：两条路的口子挨着，见 decks.js 的 crossing
  rail: { in: 0.05, thick: 0.1 }, middle: [[3, 3.4], [4.6, -2.4], [-5.4, -2.4], [5.7, -3.35], [12.4, -0.8]], // 扒着的横木；每块地面当中那一处空地
  words: { up: '上树去', down: '从树上下来', on: '正在爬坡道', wait: '在坡道口等着', scout: '去树上看看', first: '头一回上来，到处闻闻', higher: '想上去看看', lower: '想下去看看', smell: '闻到树下有好吃的', over: '过吊桥去', crossing: '正从树屋里过桥', waitOver: '等着过桥' },
  rack: false, clears: true, stages: [{ rats: 0, floors: 1, want: [1] }, { rats: 6, floors: 2, want: [0.62, 0.38] }, { rats: 9, floors: 4, want: [0.45, 0.26, 0.19, 0.1] }],
  floors, links, panels, door: { x: 4.6, z: 3.55 },
  zones: [
    { key: 'den', lv: 0, min: 1, disc: [...at(DEN.a, 3.45), 1] }, { key: 'door', lv: 0, min: 2, disc: [4.75, 3.55, 0.8] }, { key: 'ramp', lv: 0, min: 2, path: { link: 0, r: 0.72, y: [0, 1.7] } }, { key: 'arrival', lv: 1, min: 2, disc: [6.6, -4, 0.95] },
    { key: 'foot', lv: 1, min: 4, disc: [2.35, -2.75, 1.15] }, { key: 'foot2', lv: 1, min: 4, path: { link: 1, r: 0.72, y: [Y1, Y1 + 1.7] } }, { key: 'top', lv: 2, min: 4, disc: [-3.3, -2.9, 1.25] },
    trunk(0, 2.3), ...ROOTS.map((a) => ({ key: 'root', lv: 0, min: 1, solid: true, disc: [...at(a, 2.38), 0.24], say: 'trunk' })), ...[...ROOTS.map((a) => [a, 2.56, 0.4]), ...PORTS.map((q) => [q.a, 2.3, 0.32])].map(([a, r, w]) => ({ key: 'tip', lv: 0, min: 1, disc: [...at(a, r), w], say: 'trunk', linger: true })), ...[-1, 1].map((s) => ({ key: 'jamb', lv: 0, min: 1, solid: true, disc: [...at(DEN.a + (s * DEN.w) / 2.3, 2.62), 0.16], say: 'trunk' })), // tip：根梢和小圆洞的木框，老鼠跨得过去，家具的脚不行；jamb：树洞门框的两条腿
    trunk(1, 1.86), trunk(2, 1.78),
    ...POSTS.map(([x, z, r]) => ({ key: 'post', lv: 0, min: 2, solid: true, disc: [x, z, r + 0.03], say: 'trunk' })),
    { key: 'branch', lv: 0, min: 2, solid: true, path: { link: 0, r: 0.6, y: [0.3, 1.6] } }, { key: 'spiral', lv: 1, min: 4, solid: true, path: { link: 1, r: 0.62, y: [Y1 + 0.35, Y1 + 1.7] } },
  ],
  roofs: [],
  beams: [limb(2, 0.42, 0.2, [0.9, 1.7, -3.1], [2.6, 2.5, -3], [4.6, Y1 - 0.4, -2.3]), limb(4, 0.48, 0.22, [-1.7, Y2 - 2.7, -3.1], [-3.2, Y2 - 1.7, -3.1], [-5.6, Y2 - 0.28, -2.5]), limb(4, 0.32, 0.17, [-1.5, Y2 - 1.8, -3.9], [-3.1, Y2 - 1, -4.5], [-5, Y2 - 0.26, -4.5]), limb(4, 0.42, 0.24, [0.6, Y2 - 1.5, -3.9], [2.4, Y2 - 1.05, -4.7], [5.4, Y2 - 0.52, -3.7])],
  ban: { bowl: food, bottle: food, peas: food, wheel: { 1: 'wheel', 2: 'wheel' }, shelf: { 2: 'low' } },
  need: { shelf: 3.1, wheel: 3.7, hammock: 1.8, bottle: 2.35, house: 1.85, box: 1.75, '*': 1.55 },
  say: { wheel: '跑轮太重，只能放树下', food: '吃的喝的都放在树下', keep: '上下的路口要留着', low: '这里太矮了，放不下', trunk: '这儿是树干', shut: '还没搭到这儿' },
  fixtures: [
    { kind: 'spot', key: 'den', name: '树洞', lv: 0, min: 1, r0: MAT.r + 0.2, x: TRUNK.x, z: TRUNK.z, a: PI / 2 - DEN.a, soft: (x, z) => 0.015 + MAT.y(Math.min(MAT.r, hypot(x - TRUNK.x, z - TRUNK.z))), spots: [{ act: 'sleep', from: [0, 3.25], inside: true, seats: [[-0.64, 0.07, 0.12, PI / 2], [0.64, 0.07, 0.12, -PI / 2]], ways: [-1, 1].map((s) => ({ curl: s, in: [[0, 0, 2.6], [s * 0.05, 0.07, 2], [s * 0.3, 0.07, 1.5], [s * 0.7, 0.07, 1.05], [s * 1, 0.07, 0.6], [s * 1.02, 0.07, 0.15], [s * 0.74, 0.07, -0.12], [s * 0.42, 0.07, -0.02], [s * 0.34, 0.07, 0.3]], out: [[s * 0.3, 0.07, 0.9], [s * 0.1, 0.07, 1.3], [0, 0.07, 2.1], [0, 0, 2.6], [0, 0, 3.25]] })) }] },
    // 从桥这条路拐进来：转身、扒上窗台就把路让出来，后面的贴着后墙过。edge：at 往 yaw 那边多远是窗台里沿
    { kind: 'stop', key: 'window', name: '圆窗', link: 2, min: 4, act: 'window', at: at(win, 0.15), yaw: PI / 2 - win, bar: WINDOW.sill, edge: round((seatR - 0.03) * 1000) / 1000, aside: true, seats: 1 },
    { kind: 'floor', key: 'nest', name: '鸟窝', lv: 3, min: 4, act: 'sleep', seats: [[NEST.x - 0.1, 0.1, NEST.z - 0.72], [NEST.x + 0.25, 0.1, NEST.z + 0.72]] }, // 走到就能睡，不另外有门
  ],
  kits: [
    [{ key: 'wheel', x: -5, z: -2.5, r: 0 }, { key: 'bowl', x: 2, z: 2.25, r: 0 }, { key: 'bottle', x: 2.5, z: -0.75, r: 0 }, { key: 'bed', x: 4.75, z: -2.75, r: 0 }, { key: 'tunnel', x: -4.25, z: 2.5, r: 1 }, { key: 'bottle', x: 6.75, z: -0.5, r: 3 }],
    [{ key: 'hammock', x: 5.5, z: -1.25, r: 2, lv: 1 }],
    [{ key: 'bed', x: -6, z: -3.5, r: 1, lv: 2 }, { key: 'lantern', x: -7.5, z: -1.5, r: 0, lv: 2 }],
  ],
  screens: null,
  view: {
    house: { az: 0.34, el: 0.3, x: 0.35, at: (n) => [0.35, CROP(n) * 0.44, -0.5], pts: (n) => [[-8.6, -0.5, 1], [-4, -0.5, 5], [3.6, -0.5, 5.1], [9.4, -0.5, 0], ...(n > 1 ? [[-8.7, CROP(n) - 2.95, -1.8], [8.3, CROP(n) - 2.95, -2.8]] : []), [0.4, CROP(n), -3]] },
    // 竖屏先看树干、圆窗和鸟窝这一窗，往左划是高台和跑轮
    window: { az: 0.24, el: 0.32, x: 0.9, half: 4.25, pan: [-8.7, 9.4], rows: (n) => [[-0.5, 3.5], [CROP(n) - 3.4, -2]], peaks: (n) => [[null, -0.5, 6.1], [null, CROP(n) - 0.8, -3]] },
    orbit: { az: [-0.4, 0.62], el: [0.12, 0.5] }, edit: { az: 0.42, el: 1 }, pan: { x: [-8.7, 9.4], z: [-5.6, 5] },
    floors: V.map(([a, b, c, d, el], l) => ({ az: 0.3, el, mid: [(a + b) / 2, (c + d) / 2], x: [a - 0.3, b + 0.3], tall: [a - 0.3, b + 0.3], z: [c, d], edit: [a - 0.2, b + 0.2].flatMap((q) => [[q, Y[l], c], [q, Y[l], d], [q, Y[l] + 2.2, c]]) })),
  },
};
