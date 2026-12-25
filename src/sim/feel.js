// 四根小条：肚子、喝水、精神、心情，和头顶的小气泡挑谁。只有规则，不碰画面。
// 前三样就是窝里一直有的 need.food / water / energy，怎么降、多低去吃都在 critter.js，这里一样不改；心情（need.joy）是给人看的，不管它做什么
const { min, max, round } = Math;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const KEYS = ['food', 'water', 'energy', 'joy'];

// —— 心情 ——
// 二十分钟从满降到 0.4 就停。自己玩、互相理毛也高兴一点，但到不了满；你陪着的才涨得多
export const JOY = { rest: 0.4, fall: 0.6 / 1200, alone: 0.7, rub: 0.05, close: 0.03, act: 0.2 };
const YOURS = { treat: 0.15, toy: 0.3, carry: 0.12, gift: 0.1 };
const THEIRS = { greet: 0.01, groom: 0.03, play: 0.05, chase: 0.05, huddle: 0.02, wheel: 0.04, bath: 0.04, dig: 0.02, tunnel: 0.02, hide: 0.02, hammock: 0.02, lookout: 0.02, lounge: 0.02, bask: 0.03, drive: 0.06, selfie: 0.03, peas: 0.03, forage: 0.02, chew: 0.02, cross: 0.02 };
export const fade = (joy, dt) => (joy > JOY.rest ? max(JOY.rest, joy - JOY.fall * dt) : joy);
export const lift = (joy, by) => min(1, joy + by);
// 窝里发生了一件事：是你陪的，还是它们自己玩的
export const gladder = (joy, kind) => (YOURS[kind] ? lift(joy, YOURS[kind]) : THEIRS[kind] ? max(joy, min(JOY.alone, joy + THEIRS[kind])) : joy);

// —— 存档 ——  feel: { at 记下的时间, v: { 编号: [肚子, 喝水, 精神, 心情] } }
export function readFeel(raw, real) {
  const e = obj(raw), v = {};
  for (const [k, q] of Object.entries(obj(e.v))) if (/^\d{1,2}$/.test(k) && real(+k) && Array.isArray(q) && q.length === KEYS.length && q.every(Number.isFinite)) v[+k] = q.map((n) => min(1, max(0, n)));
  return { at: Number.isFinite(e.at) ? min(8.64e15, max(0, e.at)) : 0, v };
}
export const pack = (need) => KEYS.map((k) => round(min(1, max(0, need[k])) * 1000) / 1000);
export const unpack = (q) => Object.fromEntries(KEYS.map((k, i) => [k, q[i]]));
// 你不在的时候：走得再久，每条最多少四分之一，也不会低过 0.35；本来就更低的不动
export const AWAY = { most: 0.25, floor: 0.35, full: 6 * 3600e3 };
export function rested(feel, now) {
  const gone = feel.at ? max(0, now - feel.at) : 0, d = AWAY.most * min(1, gone / AWAY.full), v = {};
  for (const k in feel.v) v[k] = feel.v[k].map((n) => (n > AWAY.floor ? max(AWAY.floor, n - d) : n));
  return { at: now, v };
}

// —— 念出来的 ——
const SAY = { food: ['饿了', '有点饿', '不太饿', '饱饱的'], water: ['渴了', '有点渴', '不太渴', '喝够了'], energy: ['困了', '有点困', '还有劲', '精神很好'], joy: ['想玩一会儿', '有点闷', '心情不错', '很开心'] };
export const NAME = { food: '肚子', water: '喝水', energy: '精神', joy: '心情' };
export const LOW = 0.35;
export const words = (k, v) => SAY[k][v < 0.2 ? 0 : v < (k === 'joy' ? 0.5 : 0.4) ? 1 : v < 0.75 ? 2 : 3];

// —— 小气泡 ——
// 粮碗、水壶快空了，它自己解决不了的才冒。水壶永远留一个底（sim.js 的 FLOOR），所以线划得高一点
export const EMPTY = { food: 0.1, water: 0.2 };
export const WANT = { most: 2, stay: 14, again: 240, kind: 75, gap: 9, glum: 0.5, bond: 2 };
// 爱玩的：扑来扑去、追着跑、蹦、爬高，占一样就算
export const playful = (nature) => { const w = nature?.want || {}; return w.play >= 1.5 || w.tag >= 3 || w.popcorn >= 2 || w.lookout >= 5; };
// 这一只这会儿想要什么。q: { food, water, joy, awake 醒着, out 没躲在屋里也没忙着, idle 闲着, playful, bond 熟到几级 }
export function wantOf(q, care) {
  if (!q.awake || !q.out) return '';
  if (q.food < LOW && care.food < EMPTY.food) return 'food';
  if (q.water < LOW && care.water < EMPTY.water) return 'water';
  if (!q.idle || q.joy >= WANT.glum) return '';
  return q.playful ? 'play' : q.bond >= WANT.bond ? 'heart' : '';
}
// 该新冒哪一个。shown 正冒着的 [{ i, kind }]；seen 每只、每样上回是什么时候 { 编号或名字: 秒 }；一回最多添一个，同一样不两只一起冒
export function pickWant(list, { care, now, shown = [], seen = {} }) {
  const since = (k) => now - (seen[k] ?? -1e9);
  if (shown.length >= WANT.most || since('any') < WANT.gap) return null;
  const rank = ['food', 'water', 'heart', 'play'];
  const L = list.filter((q) => !shown.some((s) => s.i === q.i) && since(q.i) >= WANT.again).map((q) => ({ i: q.i, kind: wantOf(q, care), low: min(q.food, q.water, q.joy) }))
    .filter((q) => q.kind && since(q.kind) >= WANT.kind && !shown.some((s) => s.kind === q.kind));
  return L.sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || a.low - b.low)[0] || null;
}
// 冒着的这个还作不作数
export const stands = (kind, q, care) => q.awake && q.out && (kind in EMPTY ? care[kind] < EMPTY[kind] : q.joy < WANT.glum + 0.05);
