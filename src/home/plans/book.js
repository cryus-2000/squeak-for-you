// 书架小屋：桌面小院 + 三格搁板。拉出来的抽屉是小院自带的窝，斜靠着的一本画册就是进出抽屉的坡道
export const X = 6.6, WALL = 0.2, OUT = X + WALL, BACK = -4.75, FRONT = 0.75, TOP = 11.3;
export const YARD = [-OUT, 8.35, 0.85, 8], TERRACE = [5.25, 8.35, FRONT, 4.75];
export const DRAWER = { x: [-4.65, -0.95], z: [FRONT, 3.5], floor: 0.12, brim: 1.18, fill: 0.72, notch: [-3.4, -2.2, 0.82] };
// 画册坡道：脚、顶、宽。抽屉前脸在这儿挖低了一块，走上去就是布条
export const LEAN = { x: -2.8, w: 1.02, a: [-2.8, 0.02, 5.1], b: [-2.8, 0.86, 3.58] };
export const MIDDLE = { x: -1.75, hole: [-2.2, 0.5], high: 2.6 }, UPPER = { x: 0, hole: [-2.5, 0.5], high: 2.3 }, SIDE = { z: [-4.65, -3.4], high: 1.75 };
const Y = [0, 1.7, 5.7, 8.9], inside = [-X - 0.1, X + 0.1, -99, FRONT + 0.1];
export const topOf = (n) => (n > 3 ? TOP : n > 2 ? Y[3] : 5.5); // 顶板坐在多高
const { PI } = Math;
export const NESTS = [[-3.72, 1.72], [-1.88, 1.72]]; // 两个位子的圆心
// 布条堆到多高：窝心和进出的路是 fill，边上高出一圈。模型照着堆，尾巴也照着碰
export function heap(x, z) { const nest = Math.min(...NESTS.map(([p, q]) => Math.hypot(x - p, z - q))), way = Math.hypot(Math.max(0, Math.abs(x - LEAN.x) - 0.5), Math.max(0, 2.4 - z)), k = Math.max(0, Math.min(1, (Math.min(nest / 0.95, way / 0.6) - 0.8) / 0.5)); return DRAWER.fill + 0.27 * k * k * (3 - 2 * k); }
// 沿画册走到顶，进去绕半圈盘好；出来从另一边绕回画册。s：1 左边那个，-1 右边那个
function nestWay(cx, cz, s) {
  const { x, a, b } = LEAN, y = DRAWER.fill, at = (q, u, h = y) => [cx + s * q, h, cz + u];
  return { curl: s, in: [[x, 0, a[2] + 0.02], [x, 0.09, a[2] - 0.12], [x, b[1] + 0.06, b[2]], [x, b[1] + 0.02, 3.3], [x + s * 0.04, y + 0.04, 2.95], at(0.62, 0.86), at(0.46, 0.42), at(0.4, 0.05), at(0.28, -0.28), at(0, -0.41), at(-0.3, -0.28), at(-0.4, 0.02)],
    out: [at(-0.42, 0.28), at(-0.36, 0.6), at(-0.1, 0.92), at(0.3, 1.1), at(0.68, 1.3), [x, b[1], 3.4], [x, b[1] + 0.06, b[2]], [x, 0.09, a[2] - 0.12], [x, 0, a[2] + 0.05], [x, 0, 6]] };
}
// 左边再靠着的那只窄书架：x 从 -12.8 到 -8.1，深浅和大书架一样，屋里和一格一样高。两只中间搭一块木板，door 是木板的正中在 z 几，half 门洞半宽，high 门洞多高
export const NOOK = { x: [-12.8, -8.1], y: Y[1], top: 5.3, door: -1, half: 0.62, high: 1.9 };
const [NX0, NX1] = NOOK.x, NZ = NOOK.door;
// 侧屋：怎么填见 README“给一座房子加侧屋”
const nook = {
  name: '小书架', from: 1, area: [NX0, NX1, BACK, FRONT], room: 5, want: [0.33, 0.17, 0.14, 0.1, 0.26], out: '超出小书架了',
  rails: [{ line: [[NX0, FRONT], [NX1, FRONT]], peer: true }],
  door: { w: 2 * NOOK.half, line: [[-5.35, 1.73, NZ], [-6.1, 1.73, NZ], [-7.4, 1.73, NZ], [-8.6, 1.73, NZ], [-9.3, 1.73, NZ]], out: [-X, -5.15, NZ - 0.55, NZ + 0.6], in: [-9.45, NX1, NZ - 0.6, NZ + 0.6] },
  roof: () => NOOK.top - 0.05,
  // 左侧板、后墙、右边门口两边的矮栏、前沿的护栏、搁板、底下的柜子、木板和它两边的矮栏
  panels: (() => {
    const L = [], P = (a, b, lo, hi, t) => L.push([a, b, lo, hi, t]), y = NOOK.y, h = NOOK.top - y, mid = (BACK + FRONT) / 2, r = NX1 + 0.1, e = NOOK.half + 0.06;
    P([NX0 - 0.1, y, BACK], [NX0 - 0.1, y, FRONT], 0, h, WALL); P([NX0 - 0.2, y, BACK - 0.06], [NX1 + 0.2, y, BACK - 0.06], 0, h, 0.12); P([r, y, BACK], [r, y, NZ - e], 0, 0.8, 0.12); P([r, y, NZ + e], [r, y, FRONT], 0, 0.8, 0.12);
    P([NX0, y, FRONT + 0.04], [NX1, y, FRONT + 0.04], 0, 0.8, 0.12); P([NX0 - 0.2, y, mid], [NX1 + 0.2, y, mid], -0.2, 0, FRONT - BACK + 0.1); P([-OUT, y, NZ], [NX1 + 0.2, y, NZ], -0.12, 0, 2 * NOOK.half + 0.2); for (const s of [-1, 1]) P([-OUT, y, NZ + s * e], [r, y, NZ + s * e], 0, 0.8, 0.08);
    return L;
  })(),
  fixtures: [{ kind: 'piece', key: 'picture', x: -10.45, z: -3.7, r: 0 }, { kind: 'piece', key: 'teacup', x: -12.2, z: -1.35, r: 1 }], // 摊开的大绘本、插着小雏菊的茶杯：样子在 nook-props.js
  kit: [{ key: 'lantern', x: -12.25, z: 0.25, r: 0 }],
  goal: { done: 6, close: 7 },
  talk: { pass: '正在过木板', rail: ['到栏杆边上去', '扒着栏杆看外面'], to: { scout: '过木板去看看', first: '头一回过来，到处闻闻' } },
  words: { gets: '左边再靠一个窄书架，一格那儿搭块木板就能走过去，里头摊着一本大绘本。', building: '木板和书架都到啦！手上空下来，我们就把它靠过去。', built: '小书架靠好啦，木板也搭稳了，看看谁先过去翻书。', quiet: '小书架备好了，想搭的时候去“布置”里搭起来。', diary: '书架小屋左边又靠了一个窄书架，搭了块木板，里头摊着一本大绘本。' },
  view: {
    at: [-2, (TOP + 2) / 2 - 0.4, 0], pts: [[NX0 - 0.4, -0.5, 1], [NX0 - 0.4, NOOK.top + 1.4, 1], [NX0 - 0.4, NOOK.top + 1.4, -4.9]], pan: [-12.9, 8.6], shot: 7,
    floor: { az: 0.3, el: 0.34, mid: [(NX0 + NX1) / 2, -2], x: [NX0 - 0.4, NX1 + 0.4], tall: [NX0 - 0.5, NX1 + 0.6], z: [BACK, FRONT], edit: [NX0 - 0.3, NX1 + 0.3].flatMap((q) => [[q, NOOK.y, BACK], [q, NOOK.y, FRONT], [q, NOOK.y + 2.2, BACK]]), editX: (NX0 + NX1) / 2 },
  },
};
const low = { shelf: { 3: 'low' } }, food = { 1: 'food', 2: 'food', 3: 'food' }, wall = (lv, min, x, z0, z1) => ({ key: 'wall', lv, min, solid: true, rect: [x - 0.1, x + 0.1, z0, z1] });

export const PLAN = {
  wing: nook,
  v: 1, type: 'book', name: '书架小屋', bed: true, ground: '小院', slab: 0.2, hem: 1.4, fence: 0.8, rail: { in: 0.01, top: 0.83, thick: 0.06, glass: 0.03 }, front: { z: YARD[3] + 0.03, top: 0.83, thick: 0.06, glass: 0.03 },
  words: { up: '往上一格爬', down: '往下走', on: '正在爬坡道', wait: '在坡道口等着', scout: '去上头看看', first: '头一回上来，到处闻闻', higher: '想上去看看', lower: '想下去看看', smell: '闻到底下有好吃的' },
  stages: [{ rats: 0, floors: 2, want: [0.5, 0.5] }, { rats: 6, floors: 3, want: [0.4, 0.32, 0.28] }, { rats: 9, floors: 4, want: [0.48, 0.2, 0.18, 0.14] }],
  steer: true, // 照 want 分鼠：见 decks.js 的 elsewhere、restless、linger
  floors: [
    { name: '小院', y: 0, cloth: 0, area: YARD, room: 99, out: '超出小院了', rails: [] },
    { name: '一格', y: Y[1], cloth: 0.03, area: [-X, X, BACK, FRONT], room: 3, out: '超出搁板了', // 书台只走不摆：在 walk 里，不在 area 里
      walk: { poly: [[-X, BACK], [X, BACK], [X, FRONT], [8.35, FRONT], [8.35, 4.75], [TERRACE[0], 4.75], [TERRACE[0], FRONT], [-X, FRONT]] }, rails: [{ line: [[-5.28, FRONT], [MIDDLE.x, FRONT]], peer: true }, { line: [[MIDDLE.x, FRONT], [TERRACE[0], FRONT]], peer: true }, { line: [[TERRACE[0], FRONT + 0.2], [TERRACE[0], 4.75], [8.35, 4.75], [8.35, FRONT + 0.2]] }] },
    { name: '二格', y: Y[2], cloth: 0.03, area: [-X, X, BACK, FRONT], room: 3, out: '超出搁板了', rails: [{ line: [[-X, FRONT], [X, FRONT]], peer: true }] },
    { name: '三格', y: Y[3], cloth: 0.03, area: [UPPER.x, X, BACK, FRONT], room: 2, out: '超出搁板了', rails: [{ line: [[UPPER.x, FRONT], [X, FRONT]], peer: true }, { line: [[UPPER.x, FRONT], [UPPER.x, -3.42]] }] },
  ],
  links: [
    { from: 0, to: 1, kind: 'ramp', w: 1.14, cap: 2, ramp: { a: [-5.92, 0.02, 3.72], b: [-5.92, 1.7, 0.78] }, line: [[-4.95, 0, 5], [-5.7, 0, 4.75], [-5.92, 0.02, 4.1], [-5.92, 0.2, 3.55], [-5.92, 1.76, 0.8], [-5.92, 1.73, 0.1], [-5.85, 1.73, -0.45]] },
    { from: 1, to: 2, kind: 'ramp', w: 1.14, cap: 2, ramp: { a: [7.55, 1.72, 3.5], b: [7.55, 5.7, -3.5] }, line: [[6.02, 1.73, 2.2], [6.05, 1.73, 3.3], [6.4, 1.73, 4], [7, 1.73, 4.15], [7.5, 1.74, 3.8], [7.55, 1.85, 3.3], [7.55, 5.7, -3.42], [7.42, 5.74, -3.9], [7, 5.74, -4.04], [5.9, 5.73, -4.02]] },
    { from: 2, to: 3, kind: 'ramp', w: 1.12, cap: 2, ramp: { a: [-5.52, 5.7, -4.13], b: [UPPER.x, 8.9, -4.13] }, line: [[-6.02, 5.73, -2.3], [-6.07, 5.73, -3.1], [-6.02, 5.73, -3.75], [-5.7, 5.75, -4.13], [-5.4, 5.84, -4.13], [-0.05, 8.95, -4.13], [0.9, 8.93, -4.05]] },
  ],
  door: { x: -4.95, z: 5 },
  zones: [
    { key: 'foot0', lv: 0, min: 2, rect: [YARD[0], -4.4, 3.5, 6.1] }, { key: 'nest', lv: 0, min: 2, say: 'nest', rect: [-3.75, -1.85, 3.5, YARD[3]] },
    { key: 'arrive1', lv: 1, min: 2, rect: [-X, -5.15, -1.1, FRONT] }, { key: 'arch1', lv: 1, min: 2, rect: [-2.4, -1.1, -1.6, FRONT] }, { key: 'terraceway', lv: 1, min: 2, rect: [TERRACE[0], TERRACE[1], FRONT, TERRACE[3]] }, { key: 'gate', lv: 1, min: 2, rect: [5.2, X, -1.1, FRONT] },
    { key: 'landing', lv: 2, min: 3, rect: [5.15, X, BACK, -3.35] }, { key: 'arch2', lv: 2, min: 4, rect: [-0.7, 0.7, -1.9, FRONT] }, { key: 'foot3', lv: 2, min: 4, rect: [-X, -5.35, BACK, -1.9] }, { key: 'arrive3', lv: 3, min: 4, rect: [UPPER.x, 1.7, BACK, -3.45] },
    // 走路也要绕开的：抽屉、斜靠着的画册、两条坡道、垫书台的画册、隔板、墙角的书
    { key: 'drawer', lv: 0, min: 2, solid: true, rect: [DRAWER.x[0], DRAWER.x[1], 0, DRAWER.z[1] + 0.06] }, { key: 'lean', lv: 0, min: 2, solid: true, rect: [LEAN.x - LEAN.w / 2 - 0.04, LEAN.x + LEAN.w / 2 + 0.04, 3.5, LEAN.a[2]] },
    { key: 'ramp0', lv: 0, min: 2, solid: true, rect: [-6.63, -5.21, 0, 3.66] }, { key: 'terrace', lv: 0, min: 2, solid: true, rect: [5.5, 9, 0, TERRACE[3]] }, { key: 'ramp1', lv: 1, min: 3, solid: true, rect: [6.88, 8.22, FRONT, 3.42] },
    wall(1, 2, MIDDLE.x, BACK, MIDDLE.hole[0]), wall(1, 2, MIDDLE.x, MIDDLE.hole[1], FRONT), wall(2, 4, UPPER.x, -3.45, UPPER.hole[0]), wall(2, 4, UPPER.x, UPPER.hole[1], FRONT),
    { key: 'strip', lv: 2, min: 4, solid: true, rect: [-5.52, UPPER.x, BACK, -3.45] }, { key: 'books', lv: 3, min: 4, solid: true, rect: [1.72, 3.28, BACK, -3.88] },
  ],
  // 头一条：小院贴着书架的那一溜，小木屋的后檐会伸进一格的栏杆里，往前挪一点
  roofs: [{ lv: [0], min: 2, shape: [-5.2, TERRACE[0], YARD[2], 1.05], y: 2.35 }, { min: 2, max: 2, shape: inside, y: 5.5 }, { min: 3, max: 3, shape: inside, y: 8.88 }, { min: 4, shape: inside, y: TOP }],
  ban: { bowl: food, bottle: food, peas: food, wheel: { 0: 'wheel', 2: 'wheel', 3: 'wheel' }, ...low },
  need: { wheel: 3.65, shelf: 3.1, house: 2.36, box: 1.45, hammock: 2.3, bottle: 2.4, '*': 1.55 },
  say: { wheel: '跑轮只有一格放得下', food: '吃的喝的都放在小院里', nest: '抽屉口要留着进出', keep: '过道要留着走路', low: '这里太矮了，放不下', shut: '这格还没搭上' },
  // 抽屉：小院自带的一张窝，左右各一个位子，都从中间的画册走上来，下去也走这儿
  fixtures: [{ kind: 'spot', key: 'drawer', name: '抽屉窝', lv: 0, min: 2, x: 0, z: 0, a: 0, spots: [{ act: 'strips', also: 'sleep', from: [LEAN.x, 6.15], seats: NESTS.map(([x, z], i) => [x, DRAWER.fill, z - 0.4, i ? PI / 2 : -PI / 2]), ways: NESTS.map(([cx, cz], i) => nestWay(cx, cz, i ? -1 : 1)) }] }],
  kits: [
    [{ key: 'hammock', x: 3.25, z: 2.1, r: 0 }, { key: 'bowl', x: 3, z: 6.25, r: 0 }, { key: 'bottle', x: 7.5, z: 5.75, r: 3 }, { key: 'bottle', x: -6, z: 7, r: 1 }, { key: 'house', x: -4.25, z: -3.15, r: 0, lv: 1 }, { key: 'wheel', x: 4.35, z: -3.35, r: 0, lv: 1 }],
    [{ key: 'bed', x: 2.75, z: -3.25, r: 0, lv: 2 }, { key: 'rug', x: -3.25, z: -2, r: 0, lv: 2 }],
    [{ key: 'box', x: 5, z: -3.4, r: 0, lv: 3 }],
  ],
  // 尾巴撞得到的：后墙、侧板、隔板（门洞上面有一截）、楼板、护栏、三条坡道、书台、抽屉
  panels: (n, wing) => {
    const L = [], P = (a, b, lo, hi, t) => L.push([a, b, lo, hi, t]), at = (x, z0, z1, y, lo, hi, t = WALL) => P([x, y, z0], [x, y, z1], lo, hi, t), [, y1, y2, y3] = Y, f = FRONT + 0.04, e = X + WALL / 2, top = topOf(n);
    const door = (x, [z0, z1], high, y, h, a = BACK, b = FRONT) => { at(x, a, z0, y, 0, h); at(x, z1, b, y, 0, h); at(x, z0, z1, y, high, h); };
    P([-OUT, y1, BACK - 0.06], [OUT, y1, BACK - 0.06], 0, top - y1, 0.12); if (wing) { door(-e, [NOOK.door - NOOK.half, NOOK.door + NOOK.half], NOOK.high, y1, y2 - y1); at(-e, BACK, FRONT, y2, 0, top - y2); } else at(-e, BACK, FRONT, y1, 0, top - y1); if (n > 2) { at(e, BACK, FRONT, y1, 0, y2 - y1); door(e, SIDE.z, SIDE.high, y2, top - y2); } else at(e, BACK, FRONT, y1, 0, top - y1);
    // 小院：木盘的边、抽屉柜、抽屉、画册坡道、书台
    const [a, b, c, d] = YARD, [d0, d1] = DRAWER.x, dz = DRAWER.z[1], [q0, q1, qh] = DRAWER.notch; P([a - 0.1, 0, d + 0.08], [b + 0.1, 0, d + 0.08], -0.3, 0.8, 0.14); at(a - 0.08, c, d, 0, -0.3, 0.8, 0.14); at(b + 0.08, c, d, 0, -0.3, 0.8, 0.14);
    P([-OUT, 0, FRONT], [d0, 0, FRONT], 0, y1 - 0.2, 0.2); P([d1, 0, FRONT], [OUT, 0, FRONT], 0, y1 - 0.2, 0.2); for (const x of [d0 + 0.05, d1 - 0.05]) at(x, FRONT, dz, 0, 0, DRAWER.brim, 0.12); P([d0, 0, dz], [q0, 0, dz], 0, DRAWER.brim + 0.08, 0.15); P([q1, 0, dz], [d1, 0, dz], 0, DRAWER.brim + 0.08, 0.15); P([q0, 0, dz], [q1, 0, dz], 0, qh, 0.15);
    P(LEAN.a, LEAN.b, -0.05, 0.05, LEAN.w); const [t0, t1, tz, t2] = TERRACE, tx = (t0 + t1) / 2, tw = t1 - t0; P([tx, y1, tz], [tx, y1, t2], -y1, 0, tw); at(t1 - 0.06, tz, t2, y1, 0, 0.8, 0.12); at(t0 + 0.06, tz + 0.2, t2, y1, 0, 0.8, 0.12); P([t0, y1, t2 - 0.06], [t1, y1, t2 - 0.06], 0, 0.8, 0.12);
    // 搁板、前沿的护栏、隔板
    const slab = (y, x0) => P([x0, y, (BACK + FRONT) / 2], [OUT, y, (BACK + FRONT) / 2], -0.2, 0, FRONT - BACK + 0.1); slab(y1, -OUT); P([-5.28, y1, f], [t0, y1, f], 0, 0.8, 0.12); door(MIDDLE.x, MIDDLE.hole, MIDDLE.high, y1, (n > 2 ? y2 : top) - y1);
    const ramp = ({ a, b, w }, both = true) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), o = w / 2 + 0.1, nx = (-dz / l) * o, nz = (dx / l) * o; for (const s of both ? [-1, 1] : [Math.sign(nz)]) P([a[0] + nx * s, a[1], a[2] + nz * s], [b[0] + nx * s, b[1], b[2] + nz * s], -0.06, 0.78, 0.12); P(a, b, -0.05, 0.058, w + 0.18); };
    ramp({ a: [-5.92, 0.02, 3.72], b: [-5.92, y1, 0.78], w: 1.14 });
    if (n > 2) { slab(y2, -OUT); P([-X, y2, f], [X, y2, f], 0, 0.8, 0.12); ramp({ a: [7.55, 1.72, 3.5], b: [7.55, y2, -3.5], w: 1.14 }); P([OUT, y2, -4.13], [8.25, y2, -4.13], -0.16, 0.04, 1.4); at(8.2, -4.84, -3.46, y2, 0, 0.8, 0.12); P([OUT, y2, -4.8], [8.25, y2, -4.8], 0, 0.8, 0.12); }
    if (n > 3) { slab(y3, UPPER.x - 0.1); P([UPPER.x, y3, f], [X, y3, f], 0, 0.8, 0.12); at(UPPER.x, -3.42, FRONT, y3, 0, 0.8, 0.12); door(UPPER.x, UPPER.hole, UPPER.high, y2, y3 - y2 - 0.2, -3.45); ramp({ a: [-5.52, y2, -4.13], b: [UPPER.x, y3, -4.13], w: 1.12 }, false); P([-4.3, y2, -3.6], [UPPER.x, y2, -3.6], 0, 0.6, 0.2); }
    return L;
  },
  screens: null,
  view: {
    house: { az: 0.34, el: 0.27, x: 0.6, at: (n) => [0.6, (topOf(n) + 2) / 2 - 0.4, 0], pts: (n) => { const t = topOf(n); return [[-7.1, -0.5, 8.2], [8.6, -0.5, 8.2], [8.5, 2.5, 4.8], [-7.1, t + 0.3, 1], [7.1, t + 0.3, 1], [0, t + 3.25, 0.5], [0, t + 3.25, -4.4], [7.1, t + 0.3, -5], ...(n > 2 ? [[8.4, 6.8, -3.5], [8.4, 6.8, -4.9]] : [])]; } },
    window: { az: 0.14, el: 0.25, x: -1.2, half: 4.5, pan: [-7.1, 8.6], rows: (n) => [[-0.5, 10.3], [Y[n - 1] + 1.75, 1]], peaks: () => [] },
    orbit: { az: [-0.35, 1], el: [0.16, 0.62] }, edit: { az: 0.42, el: 1 }, pan: { x: [-7.1, 8.6], z: [-4.75, 8] },
    floors: [[-6.8, 8.35, 0.85, 8, 0.5], [-6.6, 8.35, BACK, 0.75, 0.3], [-6.6, 6.6, BACK, 0.75, 0.26], [0, 6.6, BACK, 0.75, 0.22]].map(([a, b, c, d, el], l) => ({ az: 0.3, el, mid: [(a + b) / 2, (c + d) / 2], x: [a - 0.3, b + 0.3], tall: [a - 0.3, b + 0.3], z: [c, d], edit: [a - 0.2, b + 0.2].flatMap((q) => [[q, Y[l], c], [q, Y[l], d], [q, Y[l] + 2.2, c]]) })),
  },
};
