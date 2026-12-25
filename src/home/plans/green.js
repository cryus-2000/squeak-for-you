// 玻璃花房：花圃、多边形的回廊和花台。格式见 houses/PLAN.md
const { min, max, abs, sqrt } = Math;
export const X = 7.5, BACK = -4.75, WALL = 0.16, OUT = X + WALL;
const C = 2.6, HALF = X + WALL / 2, R = HALF + C, APEX = sqrt(R * R - C * C);
export const RISE = 4.7, springOf = (n) => (n < 2 ? 2.6 : 6.1), arch = (x) => { const a = min(HALF, abs(x)) + C; return (RISE * sqrt(max(0, R * R - a * a))) / APEX; }, ridgeOf = (n) => springOf(n) + RISE + 0.25;
// 门脸那道白拱（离墙 0.98）正好横在这条视线上吗。e、p 是眼睛和要看的地方，u 是 [dx, dy, dz]
export const ribbed = (n, e, [dx, dy, dz]) => { const t = (0.98 - e.z) / dz, x = e.x + dx * t; return t > 0 && t < 1 && abs(x) < HALF && abs(e.y + dy * t - springOf(n) - arch(x)) < 0.24; };
const P1 = [[-7.5, -4.75], [3, -4.75], [3, 0.05], [2.3, 0.75], [-5.4, 0.75], [-6.1, 0.05], [-6.1, -2.62], [-7.5, -2.62]], P2 = [[2.7, -4.75], [6.5, -4.75], [6.5, -0.95], [5.8, -0.25], [-0.5, -0.25], [-0.5, -3.42], [2.7, -3.42]];
const food = { 1: 'food', 2: 'food' }, MID = 0.98, ZB = BACK - WALL / 2, Y = [0, 3.4, 6.4], FR = [4.75, 0.75, -0.25];

const RAMPS = [{ a: [-6.84, 0.02, 3.4], b: [-6.84, 3.4, -2.6], w: 1.14 }, { a: [-2.6, 3.4, -4.13], b: [2.7, 6.4, -4.13], w: 1.12 }];
// 第二间小玻璃房在右边：x 从 9.7 到 15.1，中间一道玻璃短廊（hall）连着花圃，门开在右墙上。spring 齐檐多高，rise 拱顶再高多少
export const WING = { x: [9.7, 15.1], z: [-3.4, 4.1], door: -0.05, half: 0.62, hall: [OUT, 9.62], spring: 2.3, rise: 1.95 };
const [WX0, WX1] = WING.x, [WZ0, WZ1] = WING.z, WC = (WX0 + WX1) / 2, WH = (WX1 - WX0) / 2 + 0.08, DZ = WING.door, DH = WING.half;
export const bow = (x) => (WING.rise / RISE) * arch(((x - WC) / WH) * HALF); // 小房子的拱，和大房子一个弧度
const annexe = {
  name: '小花房', from: 0, ahead: true, // 水壶、花盆原来就摆在那块桌面上：先挪开，再落台基
  area: [WX0, WX1, WZ0, WZ1], walk: [WX0, WX1, WZ0, WZ1 - 0.08], room: 6, want: [0.36, 0.24, 0.2, 0.2], out: '超出小花房了',
  rails: [{ line: [[WX0, WZ1], [WX1, WZ1]], peer: true }],
  door: { w: 2 * DH, line: [[6, 0, DZ], [6.9, 0, DZ], [7.6, 0.03, DZ], [8.6, 0.03, DZ], [9.9, 0.03, DZ], [10.6, 0.03, DZ]], out: [5.8, 7.5, -0.72, 0.62], in: [WX0, 10.85, -0.72, 0.62] },
  roof: (x) => WING.spring + bow(x) - 0.1,
  panels: [
    ...[-1, 1].map((s) => [[OUT, 0, DZ + s * (DH + 0.1)], [WX0 - 0.08, 0, DZ + s * (DH + 0.1)], -0.3, 1.7, 0.1]), // 短廊两边的玻璃
    [[WX0 - 0.08, 0, WZ0], [WX0 - 0.08, 0, DZ - DH], -0.3, 2.4, WALL], [[WX0 - 0.08, 0, DZ + DH], [WX0 - 0.08, 0, WZ1], -0.3, 2.4, WALL], [[WX1 + 0.08, 0, WZ0], [WX1 + 0.08, 0, WZ1], -0.3, 2.4, WALL], [[WX0 - 0.16, 0, WZ0 - 0.08], [WX1 + 0.16, 0, WZ0 - 0.08], -0.3, 3, WALL], [[WX0 - 0.1, 0, WZ1], [WX1 + 0.1, 0, WZ1], -0.26, 0.84, 0.14],
  ],
  fixtures: [{ kind: 'piece', key: 'lily', x: 12.6, z: -2.8, r: 0 }, { kind: 'piece', key: 'leafpad', x: 14.1, z: 1.85, r: 3 }], // 睡莲缸、印花软垫：样子在 wing-props-gv.js
  kit: [{ key: 'lantern', x: 10.25, z: -2.75, r: 0 }, { key: 'flower', x: 10.25, z: 3.5, r: 1 }],
  goal: { done: 6, close: 7 }, talk: { pass: '正穿过短廊' },
  words: { gets: '花圃右边接一道玻璃短廊，走过去是间小花房，能闻睡莲、晒太阳。', building: '白木框和玻璃都到啦！手上空下来，我们就搭小花房。', built: '小花房搭好啦，短廊通着呢，看看谁先走过去。', quiet: '小花房的玻璃备好了，想搭的时候去“布置”里搭起来。', diary: '玻璃花房右边接了间小花房，摆了一缸睡莲，铺了张印花软垫。' },
  view: {
    at: [3.85, (ridgeOf(3) + 0.35) / 2 - 0.4, 0], pts: [[WX1 + 0.35, -0.5, WZ1 + 0.3], [WX1 + 0.35, WING.spring + 0.2, WZ1 + 0.1], [WX1 + 0.35, WING.spring + 0.2, WZ0]], pan: [-7.8, 15.4], shot: 4.4,
    // 桌上：右边 x 7.6 到 15.5 归短廊和小花房，它前面那一溜又给底下两行盖着，日记、礼盒都挪到左边，跟篮子、木架排在一处
    desk: {
      wide: { diary: [[-6.6, 7.4, 0.3, 1.1], [-7, 6.4, 0.3, 1], [-7.6, 5.4, 0.3, 0.9]], gifts: [[-9, 6.1, 0.35, 1.05], [-5.5, 8.4, 0.3, 0.95], [-1.6, 5.2, 0.25, 0.9]] },
      low: { guidebook: [[-7, 7.8, 0.3, 0.85], [-7.4, 7.4, 0.3, 0.8]], care: [[-7, 6.1, 0.3, 0.85]], diary: [[-9.1, 7.6, 0.3, 0.85], [-7.2, 7, 0.3, 1], [-7.4, 6.6, 0.3, 0.9]], gifts: [[-8.5, 6.4, 0.3, 0.8], [-8.8, 5.6, 0.3, 1], [-8.6, 5.4, 0.3, 0.9]] },
    },
    floor: { az: 0.3, el: 0.4, mid: [WC, 0.35], x: [WX0 - 0.3, WX1 + 0.4], tall: [WX0 - 0.4, WX1 + 0.4], z: [WZ0, WZ1], edit: [[WX0 - 0.2, 0, WZ0], [WX1 + 0.2, 0, WZ0], [WX0 - 0.2, 0, WZ1 + 0.1], [WX1 + 0.2, 0, WZ1 + 0.1], [WX0 - 0.2, 2.6, WZ0], [WX1 + 0.2, 2.6, WZ0]], editX: WC },
  },
};
// 尾巴撞得到的板：围板和墙、楼板（多边形切成一条条横带）、护栏、坡道
function panels(n, wing) {
  const L = [[[-X, 0, 4.83], [X + 0.1, 0, 4.83], -0.3, 1.14, 0.16], ...(wing ? [[[7.58, 0, BACK], [7.58, 0, DZ - DH], -0.3, 1.14, 0.16], [[7.58, 0, DZ + DH], [7.58, 0, 4.83], -0.3, 1.14, 0.16]] : [[[7.58, 0, BACK], [7.58, 0, 4.83], -0.3, 1.14, 0.16]]), [[-7.58, 0, BACK], [-7.58, 0, 4.83], -0.3, 12, 0.16], [[-7.6, 0, -4.83], [7.6, 0, -4.83], -0.3, 12, 0.16]];
  for (const f of PLAN.floors.slice(1, n)) {
    const { y, area: { poly: Q }, rails } = f; for (const { line: l } of rails) for (let i = 1; i < l.length; i++) L.push([[l[i - 1][0], y, l[i - 1][1]], [l[i][0], y, l[i][1]], -0.24, 0.84, 0.12]);
    for (let z = BACK + 0.05; z < 0.8; z += 0.1) { const c = []; Q.forEach(([ax, az], i) => { const [bx, bz] = Q[(i + 1) % Q.length]; if (az > z !== bz > z) c.push(ax + ((z - az) / (bz - az)) * (bx - ax)); }); c.sort((a, b) => a - b); for (let i = 0; i + 1 < c.length; i += 2) L.push([[c[i], y, z], [c[i + 1], y, z], -0.2, 0, 0.1]); }
  }
  for (const { a, b, w } of RAMPS.slice(0, n - 1)) { const l = sqrt((b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2), o = w / 2 + 0.1, nx = (-(b[2] - a[2]) / l) * o, nz = ((b[0] - a[0]) / l) * o; for (const e of [-1, 1]) L.push([[a[0] + nx * e, a[1], a[2] + nz * e], [b[0] + nx * e, b[1], b[2] + nz * e], -0.06, 0.84, 0.12]); L.push([a, b, -0.058, 0.058, w + 0.16]); }
  return L;
}

export const PLAN = {
  wing: annexe,
  v: 1, type: 'green', name: '玻璃花房', ground: '花圃', slab: 0.2,
  rack: false, stages: [{ rats: 0, floors: 1, want: [1] }, { rats: 6, floors: 2, want: [0.6, 0.4] }, { rats: 9, floors: 3, want: [0.43, 0.3, 0.27] }],
  floors: [
    { name: '花圃', y: 0, cloth: 0, area: [-7.5, 7.5, -4.75, 4.75], room: 99, out: '超出花房了', rails: [] },
    { name: '回廊', y: 3.4, cloth: 0.03, area: { poly: P1 }, walk: { poly: P1, inset: 0.08 }, room: 5, out: '超出回廊了', rails: [{ line: [[-5.4, 0.75], [2.3, 0.75]], peer: true }, { line: [[-6.1, -2.62], [-6.1, 0.05], [-5.4, 0.75]] }, { line: [[2.3, 0.75], [3, 0.05], [3, -4.7]] }] },
    { name: '花台', y: 6.4, cloth: 0.03, area: { poly: P2 }, walk: { poly: P2, inset: 0.08 }, room: 3, out: '超出花台了', rails: [{ line: [[-0.5, -0.25], [5.8, -0.25]], peer: true }, { line: [[2.7, -3.42], [-0.5, -3.42], [-0.5, -0.25]] }, { line: [[5.8, -0.25], [6.5, -0.95], [6.5, -4.7]] }] },
  ],
  links: [
    { from: 0, to: 1, kind: 'ramp', w: 1.14, cap: 2, ramp: { a: RAMPS[0].a, b: RAMPS[0].b }, line: [[-5.4, 0, 4.05], [-5.98, 0, 4.05], [-6.53, 0, 3.95], [-6.81, 0.05, 3.5], [-6.84, 0.4, 2.85], [-6.84, 3.36, -2.45], [-6.72, 3.44, -2.95], [-6.33, 3.44, -3.18], [-5.68, 3.43, -3.2]] },
    { from: 1, to: 2, kind: 'ramp', w: 1.12, cap: 2, ramp: { a: RAMPS[1].a, b: RAMPS[1].b }, line: [[-3.2, 3.43, -3], [-3.4, 3.43, -3.6], [-3.1, 3.45, -4.05], [-2.4, 3.58, -4.13], [2.65, 6.45, -4.13], [3.6, 6.43, -4.05]] },
  ],
  door: { x: -5.4, z: 4.05 }, // 往坡道那边靠一点：右边花圃跟前垫着小木垫，拍照的站那儿
  zones: [
    { key: 'pot', lv: 0, solid: true, say: 'pot', disc: [-7, -4.25, 0.5] }, // 左后角那盆藤
    { key: 'door', lv: 0, min: 2, rect: [-7.5, -4.75, 3.4, 4.75] }, { key: 'strip', lv: 0, min: 2, rect: [-7.5, -6.1, -2.65, 3.4], solid: true }, { key: 'post', lv: 0, min: 2, rect: [1.3, 1.5, 0.45, 0.65], solid: true }, { key: 'post', lv: 0, min: 2, rect: [-4.7, -4.5, 0.45, 0.65], solid: true },
    { key: 'lane', lv: 0, min: 2, rect: [-6.1, -3.8, 1.9, 3.4] },
    { key: 'landing', lv: 1, min: 2, rect: [-7.5, -4.9, -4.75, -2.4] }, { key: 'strip', lv: 1, min: 3, rect: [-2.6, 2.7, -4.75, -3.45], solid: true }, { key: 'foot', lv: 1, min: 3, rect: [-3.9, -2.5, -4.75, -2.25] }, { key: 'post', lv: 1, min: 3, rect: [-0.5, -0.3, -0.55, -0.35], solid: true },
    { key: 'arrival', lv: 2, min: 3, rect: [2.7, 4.7, -4.75, -3.2] },
  ],
  roofs: [{ y: (x, z, n) => springOf(n) + arch(x) }], // 一层的时候玻璃顶也在
  ban: { bowl: food, bottle: food, peas: food, wheel: { 1: 'wheel', 2: 'wheel' }, shelf: { 2: 'low' } },
  need: { shelf: 3.1, wheel: 3.7, hammock: 1.85 }, needIn: 0.12,
  say: { wheel: '跑轮太重，只能放在花圃', food: '吃的喝的都放在花圃', keep: '坡道口要留着走路', pot: '这儿有一盆藤', low: '头顶太矮了，放不下', shut: '这层收起来了', fixed: '这是花房自带的，搬不走' },
  fixtures: [{ kind: 'piece', key: 'plot', lv: 0, x: -1.25, z: 3.5, r: 2 }, { kind: 'piece', key: 'herbs', lv: 0, x: 4.75, z: 4, r: 2 }], // 尺寸和落点在 furniture.js 的 CATALOG，标 fixed，不卖、不收、不进存档
  kits: [
    [{ key: 'house', x: -4.25, z: -3.25, r: 0 }, { key: 'hammock', x: -0.25, z: -3.25, r: 0 }, { key: 'wheel', x: 5.25, z: -3.5, r: 0 }, { key: 'bowl', x: 0.5, z: 0.5, r: 0 }, { key: 'bottle', x: 6.75, z: -1.25, r: 3 }, { key: 'bottle', x: 2.5, z: -4, r: 0 }],
    [{ key: 'rug', x: -3.5, z: -0.75, r: 0, lv: 1 }, { key: 'bed', x: 1.5, z: -1.5, r: 3, lv: 1 }],
    [{ key: 'bed', x: 1, z: -1.75, r: 1, lv: 2 }, { key: 'lantern', x: 6, z: -4.25, r: 0, lv: 2 }],
  ],
  screens: null, panels,
  view: {
    house: { az: 0.3, el: 0.33, x: 0.3, at: (n) => [0.3, (ridgeOf(n) + 0.35) / 2 - 0.4, 0], pts: (n) => { const s = springOf(n), r = ridgeOf(n) + 0.35; return [[-7.8, -0.5, 5.8], [7.8, -0.5, 5.8], [-7.8, s, MID], [7.8, s, MID], [7.8, s, ZB], [-7.8, s, ZB], [0, r, ZB], [0, r, MID], [10.2, 0.4, 0.6]]; } },
    window: { az: 0.2, el: 0.36, x: 1.5, half: 3.7, pan: [-7.8, 7.8], rows: (n) => [[-0.5, 7.9], [Y[n - 1] + (n < 3 ? 1.9 : 1.5), -4.7]] } /* 拱顶不算进去：尖儿伸到顶上的字后面，换来老鼠大一圈 */,
    orbit: { az: [-0.75, 1], el: [0.2, 0.62] }, edit: { az: 0.42, el: 1 }, pan: { x: [-7.8, 7.8], z: [-4.75, 5.5] },
    floors: [[-7.5, 7.5, 0.46], [-7.5, 3, 0.3], [-0.5, 6.5, 0.24]].map(([a, b, el], l) => ({ az: 0.3, el, mid: [(a + b) / 2, (FR[l] + BACK) / 2], x: [a - (l === 2 ? 0.7 : 0.2), b + 0.5], tall: [a - 0.2, 7.8], z: [BACK, FR[l]], edit: [a - 0.2, b + 0.2].flatMap((q) => [[q, Y[l], BACK], [q, Y[l], FR[l]], [q, Y[l] + 2.2, BACK]]) })),
  },
};
