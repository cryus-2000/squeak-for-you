// 小木车怎么走：只算，不碰画面。位置记的是后轮轴正中 { x, z, h }，h 是车头朝向（0 朝着你）。
// k 是弯多急：正的往它自己的左边拐，负的往右。跑道是一个往右拐的圆，停车的地方就在圆上。
const { sin, cos, hypot, atan2, min, max, abs, PI } = Math, TAU = PI * 2;
const wrap = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => min(b, max(a, v));

// 轴距、车尾和踏板到后轮轴、车头到后轮轴、半宽；R 跑道半径，short 抄近道的那条，tight 最急能拐多急
export const CAR = { base: 0.92, back: 0.6, front: 1.25, half: 0.6, R: 1.5, short: 1.2, tight: 1.1 };
// 沿半径 R 转一整圈，车身最远扫到离圆心多远
export const sweep = (R) => hypot(R + CAR.half, CAR.front);
// 整条跑道占的圆：转弯时临时打满方向也不出去
export const FIELD = sweep(CAR.tight) + CAR.R - CAR.tight + 0.01;

// 往前开 d，弯度 k
export function roll({ x, z, h }, d, k) {
  if (abs(k) < 1e-4) return { x: x + sin(h) * d, z: z + cos(h) * d, h };
  const g = h + k * d; return { x: x + (cos(h) - cos(g)) / k, z: z + (sin(g) - sin(h)) / k, h: g };
}
// 从停车的地方出发的跑道
export function track(p, R = CAR.R) {
  const c = { x: p.x - cos(p.h) * R, z: p.z + sin(p.h) * R }, len = TAU * R;
  return {
    c, R, len, at: (s) => roll(p, s, -1 / R),
    // 开到第几米了；离跑道多远
    along(q) { const a = wrap(p.h - atan2(c.z - q.z, q.x - c.x)); return (a < 0 ? a + TAU : a) * R; },
    off: (q) => hypot(q.x - c.x, q.z - c.z) - R,
  };
}
// 朝 (x, z) 开，这会儿该拐多急
export function toward(p, x, z) {
  const dx = x - p.x, dz = z - p.z, a = wrap(atan2(dx, dz) - p.h), d = max(0.4, hypot(dx, dz)), most = 1 / CAR.tight;
  return abs(a) > PI / 2 ? most * Math.sign(a) : clamp((2 * sin(a)) / d, -most, most);
}
// 从这儿把方向打满，左边或右边总有一边能原地绕下去，什么都碰不着。每一步都守住它，就永远撞不上。clear(x, z)：离最近的东西多远
export const safe = (p, clear) => [1, -1].some((s) => clear(p.x + s * cos(p.h) * CAR.tight, p.z - s * sin(p.h) * CAR.tight) >= sweep(CAR.tight));
// 想拐 want，往前开 d：会碰着就换成最接近的拐法。返回真用的弯度，哪样都不行就是 null
export function veer(p, want, d, clear) {
  const most = 1 / CAR.tight; want = clamp(want, -most, most); if (safe(roll(p, d, want), clear)) return want;
  let best = null; for (let i = 0; i <= 24; i++) { const k = -most + (2 * most * i) / 24; if ((best === null || abs(k - want) < abs(best - want)) && safe(roll(p, d, k), clear)) best = k; }
  return best;
}
// 离跑道远了怎么开回去：直走、缓拐、急拐几种走法一格格往外试，先碰上跑道的那条最短。返回沿路的点，找不着是 null
export function way(p, T, clear, most = 9000) {
  const step = 0.36, K = [0, -1 / 1.4, 1 / 1.4, -1 / 1.12, 1 / 1.12], seen = new Set(), key = (q) => Math.round(q.x / 0.24) + ',' + Math.round(q.z / 0.24) + ',' + (((Math.round(q.h / (PI / 12)) % 24) + 24) % 24), Q = [{ ...p, up: null }];
  for (let i = 0; i < Q.length && i < most; i++) {
    const q = Q[i]; if (abs(T.off(q)) < 0.2 && abs(wrap(T.at(T.along(q)).h - q.h)) < 0.25) { const L = []; for (let a = q; a; a = a.up) L.push(a); return L.reverse(); }
    for (const k of K) { const n = roll(q, step, k), id = key(n); if (seen.has(id) || !safe(n, clear)) continue; seen.add(id); n.up = q; Q.push(n); }
  }
  return null;
}
// 车占的地方，沿车身一串圆 [x, z, r]，盖住四个角
export const discs = (p) => [-0.2, 0.32, 0.85].map((o) => [p.x + sin(p.h) * o, p.z + cos(p.h) * o, 0.73]);
// 停车的地方 → 上下车时鼠站哪儿、装零食的小碟放哪儿（都在跑道外圈，车扫不到碟子）
export function yard([x, z, h]) {
  const p = { x, z, h }, T = track(p), at = (out, back) => ({ x: x + cos(h) * out - sin(h) * back, z: z - sin(h) * out - cos(h) * back }), l = hypot(CAR.R, 1.7), D = 3.32;
  return { p, T, tail: at(0, 1.7), dish: at((CAR.R * D) / l - CAR.R, (1.7 * D) / l), field: [T.c.x, T.c.z, FIELD] };
}
