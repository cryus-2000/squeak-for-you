// 露营车：院子、车厢、顶篷、露台。格式见 PLAN.md 第 2 节。尺寸只写在这儿，模型（house-van.js）从这里拿
const { max, min, PI } = Math;
export const YARD = [-10.8, 8, -4.6, 6]; // 院子。前沿比打样往前挪了 .5：碗、水壶那一条原来太窄，来回会堵
export const BACK = -4.75, FRONT = 0.75, WALL = 0.16, SILL = 1.15, PORCH = { x: [-6.7, -5.15], z: [-4.35, -2.7], y: 1.6, gap: [-4.2, -2.8] };
export const LID = { x: [-4.95, 1.55], z: [-5, 1.05], y: [6.62, 7.42] }, AWNING = { x: [-10.95, -5.3], z: [-4.9, -0.75], y: [4.05, 4.5] };
export const GALLEY = [-1.9, 1.2]; // 灶台从哪儿到哪儿。原来从 -3 起，上车那块只剩一条 1.3 宽的缝，两只错不开
export const CLOTH = [-4.9, -1.65, 2.35, 5.15], MAT = [-6.5, -5.4, 0.3, 1.7]; // 野餐布、上车的门垫：x 从到，z 从到
export const SEATS = [[5, -0.9], [5.3, -2.75]]; // 驾驶座、副驾驶座的圆垫子
export const HUB = [-2.95, 4.9]; // 前后轮
const Z1 = YARD[3], Y = [0, 1.6, 4.55, 4.9], topOf = (n) => (n > 2 ? LID.y[1] + 0.5 : Y[2] + 1.2), E = [-11.05, 8.25];
const food = { 1: 'food', 2: 'food', 3: 'food' }, wheel = { 1: 'wheel', 2: 'wheel', 3: 'wheel' }, R = [YARD, [-5, 6.4, BACK, FRONT], [-4.7, 1.3, BACK, FRONT], [1.5, 6.3, BACK, FRONT]];
// 尾巴撞得到的板：[从, 到, 低, 高, 厚]
function panels(n) {
  const [, c, p, t] = Y, F = FRONT + 0.04, B = BACK - 0.08, L = [
    [[-10.8, 0, Z1 + 0.08], [8.08, 0, Z1 + 0.08], -0.3, 0.9, 0.16], [[8.08, 0, SILL], [8.08, 0, Z1 + 0.08], -0.3, 0.9, 0.16], [[-10.88, 0, -4.68], [-10.88, 0, Z1 + 0.08], -0.3, 1.1, 0.1], [[-10.8, 0, -4.68], [-6.8, 0, -4.68], -0.3, 1.1, 0.1],
    [[-5.26, 0, 0.9], [7.6, 0, 0.9], 0.6, c + 0.1, 0.3], ...HUB.map((x) => [[x - 0.9, 0, 0.82], [x + 0.9, 0, 0.82], 0, 1.5, 0.5]),
    [[-5.16, c, BACK], [-5.16, c, PORCH.gap[0]], -0.2, 2.9, WALL], [[-5.16, c, PORCH.gap[1]], [-5.16, c, FRONT], -0.2, 2.9, WALL], [[-5.2, c, B], [7.4, c, B], -0.2, 2.9, WALL], [[-5.1, c, F], [6.8, c, F], -0.24, 0.84, 0.14], [[-5.2, c, -2], [6.6, c, -2], -0.2, 0, 5.5], [[6.6, c, BACK], [6.6, c, FRONT], 0, 0.87, 0.2],
    [[GALLEY[0], c, -4.2], [GALLEY[1], c, -4.2], 0, 1.2, 1.1], [[PORCH.x[0], c, -3.52], [PORCH.x[1], c, -3.52], -0.14, 0, 1.65], [[-6.66, c, -2.7], [-6.66, c, -4.31], -0.2, 0.84, 0.12], [[-6.66, c, -4.31], [-5.2, c, -4.31], -0.2, 0.84, 0.12],
  ];
  for (const e of [-1, 1]) L.push([[-5.95 + e * 0.67, 0.02, 0.1], [-5.95 + e * 0.67, c, -2.7], -0.06, 0.84, 0.12]); L.push([[-5.95, 0.02, 0.13], [-5.95, c, -2.73], -0.058, 0.058, 1.3]);
  if (n < 3) L.push([[-5, p, -2], [5.9, p, -2], -0.2, 0, 5.5]);
  else L.push([[-4.9, p, -1.35], [5.9, p, -1.35], -0.2, 0, 4.2], [[-4.9, p, -4.1], [-1.3, p, -4.1], -0.2, 0, 1.3], [[1.5, p, -4.1], [5.9, p, -4.1], -0.2, 0, 1.3], [[3.9, c, -3.46], [-1.3, p, -3.46], -0.06, 0.66, 0.12], [[3.93, c, -4.13], [-1.33, p, -4.13], -0.058, 0.058, 1.28],
    [[-1.5, p, -3.42], [1.36, p, -3.42], -0.2, 0.84, 0.16], [[-4.76, p, F], [1.36, p, F], -0.2, 0.84, 0.14], [[-4.76, p, B], [-4.76, p, FRONT], 0, 2.1, 0.1], [[-4.8, p, B + 0.02], [1.36, p, B + 0.02], 0, 2.2, 0.1], [[1.36, p, B], [1.36, p, n > 3 ? -3.12 : FRONT], 0, 2.6, 0.1]);
  if (n > 3) L.push([[1.36, p, -1.88], [1.36, p, FRONT], 0, 2.6, 0.1], [[0.2, p, -2.5], [1.4, t, -2.5], -0.058, 0.058, 1.28], [[1.5, t, -2], [6.4, t, -2], -0.18, 0, 5.6], [[1.5, t, 0.8], [6.35, t, 0.8], -0.2, 0.84, 0.12], [[6.35, t, 0.8], [6.35, t, BACK], -0.2, 0.84, 0.12], [[1.5, t, BACK], [6.35, t, BACK], -0.2, 0.84, 0.12]);
  return L;
}

export const PLAN = {
  v: 1, type: 'van', name: '露营车', ground: '院子', slab: 0.2, steer: true, rail: { in: 0.02, thick: 0.1, stop: 0.06 }, front: { z: R[0][3] + 0.02, top: 0.885, thick: 0.11, glass: 0.035 },
  words: { up: '往上爬', down: '往下走', on: '正在爬坡道', wait: '在坡道口等着', scout: '去上头看看', first: '头一回上来，到处闻闻', higher: '想上去看看', lower: '想下去看看', smell: '闻到底下有好吃的', over: '到露台去', crossing: '正往对面走', waitOver: '等着过去' }, fence: 0.885, // fence：第 0 块前面那道矮板的横木有多高
  mats: [{ rect: CLOTH, y: 0.035 }, { rect: MAT, y: 0.018 }, ...SEATS.map(([x, z]) => ({ lv: 1, rect: [x - 0.6, x + 0.6, z - 0.6, z + 0.6], y: 0.065 }))], // 铺着的东西，尾巴搁在离那块地面这么高的地方
  stages: [{ rats: 0, floors: 2, want: [0.6, 0.4] }, { rats: 6, floors: 3, want: [0.45, 0.35, 0.2] }, { rats: 9, floors: 4, want: [0.45, 0.27, 0.13, 0.15] }],
  floors: [
    { name: '院子', y: 0, cloth: 0, area: R[0], under: [-5.25, SILL], room: 99, out: '超出院子了', rails: [] },
    { name: '车厢', y: 1.6, cloth: 0.03, area: R[1], walk: [-5, 6.4, BACK, 0.67], room: 7, out: '超出车厢了', rails: [{ line: [[-5, FRONT], [6.4, FRONT]], peer: true }] },
    { name: '顶篷', y: 4.55, cloth: 0.03, area: R[2], holes: [[-1.3, 1.3, BACK, -3.45]], walk: [-4.62, 1.22, BACK, 0.67], room: 2, out: '超出顶篷了', rails: [{ line: [[-4.7, FRONT], [1.3, FRONT]], peer: true }] },
    { name: '露台', y: 4.9, cloth: 0, area: R[3], walk: [1.5, 6.22, -4.67, 0.67], room: 3, out: '超出露台了', rails: [{ line: [[1.5, FRONT], [6.3, FRONT]], peer: true }] },
  ],
  links: [
    { from: 0, to: 1, kind: 'ramp', w: 1.14, cap: 2, ramp: { a: [-5.95, 0.02, 0.1], b: [-5.95, 1.6, -2.7] }, line: [[-5.95, 0, 2.1], [-5.95, 0, 1.2], [-5.95, 0.05, 0.25], [-5.95, 0.4, -0.55], [-5.95, 1.56, -2.6], [-5.92, 1.64, -3.02], [-5.68, 1.64, -3.38], [-5.1, 1.64, -3.5], [-4.3, 1.63, -3.42]] },
    { from: 1, to: 2, kind: 'ramp', w: 1.12, cap: 2, ramp: { a: [3.9, 1.6, -4.13], b: [-1.3, 4.55, -4.13] }, line: [[4.5, 1.63, -3], [4.7, 1.63, -3.6], [4.4, 1.65, -4.05], [3.7, 1.79, -4.13], [-1.25, 4.6, -4.13], [-2.2, 4.58, -4.05]] },
    { from: 2, to: 3, kind: 'ramp', w: 1.12, cap: 2, ramp: { a: [0.2, 4.55, -2.5], b: [1.4, 4.9, -2.5] }, line: [[-0.75, 4.58, -2.5], [0.15, 4.6, -2.5], [1.4, 4.97, -2.5], [2.3, 4.9, -2.5]] },
  ],
  door: { x: -5.95, z: 2.1 },
  zones: [
    { key: 'van', lv: 0, min: 2, solid: true, rect: [-5.25, 8, -4.6, SILL], say: 'van' }, { key: 'stairs', lv: 0, min: 2, solid: true, rect: [-6.8, -5.1, -4.6, 0.12] }, { key: 'door', lv: 0, min: 2, rect: [-6.8, -5.1, 0.12, 2.6] },
    { key: 'landing', lv: 1, min: 2, rect: [-5, -3.7, BACK, -2.35] }, { key: 'kitchen', lv: 1, min: 2, solid: true, rect: [GALLEY[0], GALLEY[1], BACK, -3.55], say: 'kitchen' }, { key: 'strip', lv: 1, min: 3, solid: true, rect: [-1.3, 3.9, BACK, -3.45] }, { key: 'foot', lv: 1, min: 3, rect: [3.8, 5.3, BACK, -2.25] },
    { key: 'cab', lv: 1, min: 2, rect: [4.95, 6.4, BACK, FRONT], say: 'cab', linger: true }, { key: 'helm', lv: 1, min: 2, solid: true, rect: [5.72, 6.4, -1.42, -0.38], say: 'cab' },
    { key: 'hole', lv: 2, min: 3, solid: true, rect: [-1.3, 1.3, BACK, -3.45] }, { key: 'arrival', lv: 2, min: 3, rect: [-2.9, -1.3, BACK, -3.45] }, { key: 'plank', lv: 2, min: 4, solid: true, rect: [0.15, 1.3, -3.1, -1.9] }, { key: 'step', lv: 2, min: 4, rect: [-1.1, 1.3, -3.45, -1.8] },
    { key: 'top', lv: 3, min: 4, rect: [1.5, 2.75, -3.2, -1.8] },
  ],
  roofs: [{ lv: [0], shape: [-99, AWNING.x[1], -99, AWNING.z[1]], y: AWNING.y[0] - 0.1 }, { lv: [1], y: (x, z, n) => (n > 2 && x > -1.3 && x < 1.3 && z < -3.45 ? LID.y[0] : 4.35) }, { lv: [2], y: (x) => LID.y[0] + max(0, min(1, (x - LID.x[0]) / (LID.x[1] - LID.x[0]))) * (LID.y[1] - LID.y[0]) }],
  ban: { bowl: food, bottle: food, peas: food, wheel, shelf: { 1: 'low', 2: 'low' } },
  need: { shelf: 3.1 },
  say: { wheel: '跑轮太重，只能放院子里', food: '吃的喝的都放在院子里', keep: '上下车的地方要留着走路', low: '这里太矮了，放不下', shut: '这里还没打开', van: '这儿停着车', kitchen: '这儿是灶台', cab: '驾驶座要空着' },
  fixtures: [ // 坐到前面往外看。at 站哪儿，yaw 朝哪边，edge、bar 爪子搭在多远多高
    { kind: 'seat', key: 'driver', name: '驾驶座', lv: 1, min: 2, act: 'drive', at: [5.05, -0.9], yaw: PI / 2, edge: 5.88, stop: 0.16, bar: 0.79, paws: 0.3, look: [14, 2.9, -0.6], status: '握着方向盘看路' },
    { kind: 'seat', key: 'mate', name: '副驾驶座', lv: 1, min: 2, act: 'drive', at: [5.6, -2.7], yaw: PI / 2, edge: 6.44, stop: 0.04, bar: 0.88, paws: 0.2, tall: true, look: [14, 2.8, -3.2], status: '趴在车窗前看外面' },
  ],
  kits: [ // 院子只放非在地上不可的几件，右边一大片草地空着，留给以后添的
    [{ key: 'wheel', x: -8.8, z: -3.25, r: 0 }, { key: 'house', x: -9.25, z: 4.25, r: 1 }, { key: 'bottle', x: -4.25, z: 2, r: 0 }, { key: 'bowl', x: -3, z: 2.25, r: 0 }, { key: 'tunnel', x: 1, z: 2.25, r: 1 }, { key: 'bed', x: -3, z: -0.75, r: 1, lv: 1 }],
    [{ key: 'bed', x: -3, z: -0.75, r: 1, lv: 2 }],
    [{ key: 'hammock', x: 4.5, z: -3.25, r: 0, lv: 3 }, { key: 'lantern', x: 5.75, z: 0.25, r: 0, lv: 3 }],
  ],
  panels,
  screens: (n) => [[1, -5.2, 6, BACK, FRONT + 0.12, 4.45, 4.45], [0, ...AWNING.x, ...AWNING.z, ...AWNING.y], ...(n > 2 ? [[2, ...LID.x, ...LID.z, ...LID.y]] : [])], // 会挡住人的平板：[在哪层之上才挡, x0, x1, z0, z1, 左边的高, 右边的高]
  view: {
    house: { az: 0.4, el: 0.25, x: -1.4, at: (n) => [(E[0] + E[1]) / 2, topOf(n) / 2 - 0.4, 0], pts: (n) => { const t = topOf(n), up = n > 2, x = up ? LID.x[1] : 5.4; return [[E[0], -0.5, Z1 + 0.2], [E[1], -0.5, Z1 + 0.2], [E[1], 0, -4.9], [E[0], 4.3, -0.7], [E[0], 4.3, -4.9], [LID.x[0], up ? LID.y[0] + 0.4 : t, 1], [x, t, 1], [x, t, -5], ...(n > 3 ? [[6.5, Y[3] + 3.3, 0.9]] : [])]; } },
    window: { az: 0.42, el: 0.34, x: -0.8, half: 4.4, pan: E, rows: (n) => [[-0.9, Z1 + 0.1], [topOf(n) - 0.4, 0]], peaks: () => [] },
    orbit: { az: [-0.35, 1.25], el: [0.14, 0.62] }, edit: { az: 0.42, el: 1 }, pan: { x: E, z: [-4.75, Z1 + 0.2] },
    floors: R.map(([a, b, c, d], l) => ({ az: 0.3, el: [0.46, 0.28, 0.24, 0.3][l], mid: [(a + b) / 2, (c + d) / 2], x: [a - 0.3, b + 0.3], tall: [a - 0.3, b + 0.3], z: [c, d], edit: [a - 0.3, b + 0.3].flatMap((q) => [[q, Y[l], c], [q, Y[l], d], [q, Y[l] + 2.6, c]]) })),
  },
};
