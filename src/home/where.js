// 四个窝在同一张长桌上各摆在哪儿。只算，不碰画面。单位和窝里一样（1 = 10 厘米），原点是鼠鼠家的正中，+x 往右，+z 朝着你
// 鼠鼠家不动，三只仓鼠照按钮的顺序排在它右边；左边留着，木屋、书架小屋、露营车的侧屋往那边长。位置从房子的平面算出来：
// 平面里写了的地面、楼梯、侧屋、桌上那几样真东西、小木车的跑道都算进占地，哪种房子往外伸了（花房和树屋的侧屋在右边），邻居就跟着往外让
// 盖到第几层都照盖满的算，所以一座房子住着，邻居的位置就一直不变
import { HOMES } from '../pets.js';
import { boxOf } from './plan.js';
import { planOf } from './plans/index.js';
import { deskOf } from './plans/desk.js';
import { carOf } from './plans/car.js';
import { yard } from './car-path.js';

const { min, max } = Math;
export const TABLE = [-54, 130, -23, 40]; // 桌子：左右、后沿、前沿
// 两家的东西之间空多少：平常看着一家的时候，邻居刚好不在画面里，各种屏幕都一样（量过，见 test/table.test.cjs）。鼠鼠家的楼高、镜头远，要多空些
const GAP = [14.6, 7];
// 三只前后错开一点：竖屏是从右往左看的，正后方的邻居最容易露出来
const STEP = [-8, 6, -8];
const wider = (B, x0, x1, z0, z1) => { B[0] = min(B[0], x0); B[1] = max(B[1], x1); B[2] = min(B[2], z0); B[3] = max(B[3], z1); return B; };

// 鼠鼠家连桌上的东西一共占多大：[x0, x1, z0, z1]
const kept = {}; export function groundOf(type) {
  if (kept[type]) return kept[type]; const P = planOf(type), B = [1e9, -1e9, 1e9, -1e9];
  for (const f of P.floors) wider(B, ...boxOf(f.area)); const [left, , , front] = B; wider(B, left - 8.6, left, front - 1, front + 4.6); /* 储物架摆在房子左边或者前面，照屏幕宽窄挪，见 pantry.js 的 spot */ for (const r of [P.view.pan]) if (r) wider(B, r.x[0], r.x[1], r.z[0], r.z[1]);
  for (const l of P.links) for (const [x, , z] of l.line?.length ? l.line : [l.ramp.a, l.ramp.b]) wider(B, x - l.w / 2 - 0.2, x + l.w / 2 + 0.2, z - l.w / 2, z + l.w / 2);
  const side = P.view.side, S = side?.desk?.shelf; if (S) wider(B, S[0] - 2 * S[3], S[0] + 2 * S[3], S[1] - 1.5 * S[3], S[1] + 1.5 * S[3]); // 搭了侧屋，架子到它说的那处去
  for (const D of side ? [deskOf(type), deskOf(type, side)] : [deskOf(type)]) for (const kind of ['wide', 'low', 'tall']) {
    for (const L of Object.values(D?.[kind] || {})) for (const [x, z, , s] of L) wider(B, x - s, x + s, z - s, z + s);
    for (const flat of type === 'wood' ? [false, true] : [false]) for (const s of carOf(type, flat, kind)?.spots || []) { const [x, z, r] = yard(s).field; wider(B, x - r, x + r, z - r, z + r); }
  }
  for (const [x, z, r] of deskOf(type, side)?.busy || []) wider(B, x - r, x + r, z - r, z + r);
  return (kept[type] = B);
}
// 仓鼠家的围栏，外加储物架、篮子、桌布伸出去的
export const penOf = ([W, D]) => [-W / 2 - 1.8, W / 2 + 3.3, -D / 2 - 1.9, D / 2 + 4.4];
export const boxAt = (key, type) => (key === 'rats' ? groundOf(type) : penOf(HOMES.find((h) => h.key === key).size));
const laid = {}; export function placesOf(type) {
  if (laid[type]) return laid[type]; const out = { rats: { x: 0, z: 0 } }; let edge = groundOf(type)[1];
  HOMES.filter((h) => h.solo).forEach((h, i) => { const b = penOf(h.size), x = Math.ceil((edge + GAP[+(i > 0)] - b[0]) * 2) / 2; out[h.key] = { x, z: STEP[i % STEP.length] }; edge = x + b[1]; });
  return (laid[type] = out);
}
