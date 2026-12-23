// 多层的大鼠窝：尺寸、坡道、哪儿不能摆、每层送什么。纯数据，不碰 three，存档、规则、窝和测试都用这一份。
// lv 是楼层（0 一楼，1 二楼，2 阁楼），floors 是一共几层。单位和窝里一样。长方形都是 [x0, x1, z0, z1]
const { abs, tan, min, max } = Math;

export const X = 7.5, BACK = -4.75, WALL = 0.16, SLAB = 0.2, EAVE = 2.3, PITCH = 0.4;
// y 楼面，front 前沿，rect 能摆家具的地方，walk 鼠能走的地方，cloth 布面比楼面高多少
export const LV = [
  { name: '一楼', y: 0, front: 4.75, rect: [-7.5, 7.5, -4.75, 4.75], walk: [-7.5, 7.5, -4.75, 4.75], cloth: 0 },
  { name: '二楼', y: 4, front: 0.75, rect: [-7.5, 7.5, -4.75, 0.75], walk: [-7.5, 7.5, -4.75, 0.67], cloth: 0.03 },
  { name: '三楼', y: 7.2, front: -0.75, rect: [-0.5, 7.5, -4.75, -0.75], walk: [-0.5, 7.42, -4.75, -0.83], cloth: 0.03 },
];
export const MOST = LV.length;
export const rectOf = (lv) => LV[lv]?.rect || null;
export const walkOf = (lv) => LV[lv]?.walk || null;
// 几只大鼠搭几层
export const openFloors = (rats) => 1 + (rats >= 6) + (rats >= 9);

// 坡道：a 脚，b 顶，w 两边栏杆里面的宽度。踩的面比坡道高 .07
export const RAMPS = [
  { from: 0, to: 1, w: 1.14, a: [8.36, 0.02, 3.5], b: [8.36, 4, -3.5] },
  { from: 1, to: 2, w: 1.12, a: [-6.2, 4, -4.13], b: [-0.5, 7.2, -4.13] },
];
// 上下楼走的中线，从下往上。用之前每 .12 取一点，xz 抹平 4 遍，y 抹平 14 遍，不低于踩的面
export const LINKS = [
  { from: 0, to: 1, line: [[6.5, 0, 4.15], [7.5, 0, 4.15], [8.05, 0, 4.05], [8.33, 0.05, 3.6], [8.36, 0.4, 2.95], [8.36, 3.95, -3.35], [8.24, 4.04, -3.85], [7.85, 4.04, -4.08], [7.2, 4.03, -4.1]] },
  { from: 1, to: 2, line: [[-6.8, 4.03, -3], [-7, 4.03, -3.6], [-6.7, 4.05, -4.05], [-6, 4.18, -4.13], [-0.55, 7.25, -4.13], [0.4, 7.23, -4.05]] },
];
// 地面上去楼梯口要走得到的那一点
export const DOOR = { x: 6.5, z: 4.1 };
export const linksOf = (floors) => LINKS.filter((l) => l.to < floors);

// 留着走路、不许摆东西的地方。min：有几层以后才算
export const KEEP = [
  { key: 'door', lv: 0, min: 2, rect: [5.9, 7.5, 3.4, 4.75] },
  { key: 'landing', lv: 1, min: 2, rect: [5.9, 7.5, -4.75, -3.45] },
  { key: 'strip', lv: 1, min: 3, rect: [-6.2, -0.5, -4.75, -3.45] },
  { key: 'foot', lv: 1, min: 3, rect: [-7.5, -6.1, -4.75, -2.25] },
  { key: 'post', lv: 1, min: 3, rect: [-0.52, -0.28, -0.97, -0.73] },
  { key: 'arrival', lv: 2, min: 3, rect: [-0.5, 1.1, -4.75, -3.45] },
];
export const keepOf = (lv, floors) => KEEP.filter((k) => k.lv === lv && floors >= k.min);
// 走路时绕开的：上阁楼的坡道和撑阁楼的柱子。格式和家具的 solids 一样（中心、半宽、半深、斜角）
export const solidsOf = (lv, floors) => keepOf(lv, floors).filter((k) => k.key === 'strip' || k.key === 'post').map(({ rect: [a, b, c, d] }) => ({ x: (a + b) / 2, z: (c + d) / 2, w: (b - a) / 2, d: (d - c) / 2, a: 0 }));

// 粮、水、跑轮、水盆只在一楼：照看和排队都认一个地方
export const GROUND_ONLY = ['bowl', 'bottle', 'wheel', 'peas'];
const BANNED = [[], GROUND_ONLY, [...GROUND_ONLY, 'shelf']];
export const allowed = (key, lv) => !!BANNED[lv] && !BANNED[lv].includes(key);
// 瞭望台上还要站得直，得比台面高出一截（阁楼底下 3.0 也不够）；别的都比最矮的屋檐矮
const NEED = { shelf: 3.1 };
// 头顶还有多高。x、z 是哪一处，敞着的地方是 Infinity
export function ceiling(lv, x, z, floors) {
  const over = LV[lv + 1]; if (floors < 2) return Infinity;
  if (lv + 1 < floors && z < over.front && x > over.rect[0] - 0.1) return over.y - SLAB - LV[lv].y;
  const top = LV[floors - 1]; if (z > top.front + 0.55) return Infinity;
  return top.y + EAVE + max(0, X + WALL - abs(x)) * tan(PITCH) - LV[lv].y;
}

const hit = (a, b) => min(a[1], b[1]) - max(a[0], b[0]) > 0.01 && min(a[3], b[3]) - max(a[2], b[2]) > 0.01;
export const SAY = {
  out: ['超出围栏了', '超出楼板了', '超出楼板了'], wheel: '跑轮太重，只能放一楼', food: '吃的喝的都放在一楼', keep: '楼梯口要留着走路', low: '这里太矮了，放不下', shut: '这层楼收起来了',
};
// 这件东西占着 box 这块地，在这层行不行。不行就返回原因；和别的家具挤不挤、路通不通由窝里另外看
export function trouble(key, lv, box, floors) {
  const r = rectOf(lv); if (!r || lv >= floors) return SAY.shut;
  if (key === 'wheel' && lv) return SAY.wheel; if (GROUND_ONLY.includes(key) && lv) return SAY.food;
  if (!allowed(key, lv)) return SAY.low;
  if (box[0] < r[0] - 0.01 || box[1] > r[1] + 0.01 || box[2] < r[2] - 0.01 || box[3] > r[3] + 0.01) return SAY.out[lv];
  if (keepOf(lv, floors).some((k) => hit(k.rect, box))) return SAY.keep;
  if (lv && NEED[key]) for (const x of [box[0], (box[0] + box[1]) / 2, box[1]]) for (const z of [box[2], (box[2] + box[3]) / 2, box[3]]) if (ceiling(lv, x, z, floors) < NEED[key]) return SAY.low;
  return null;
}

// 新搭的一层里先摆上的，每层只送一回。靠两头放，中间空出一大块，再添件大的也摆得下；门口前面都留着一个身长
export const KITS = [
  [],
  [{ key: 'hammock', x: 6.25, z: -1.25, r: 3, lv: 1 }, { key: 'bed', x: -6, z: -0.75, r: 1, lv: 1 }],
  [{ key: 'box', x: 6.25, z: -3.25, r: 3, lv: 2 }, { key: 'lantern', x: 7, z: -1.25, r: 0, lv: 2 }],
];
