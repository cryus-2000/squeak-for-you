import { PETS, HOMES, ALL_PETS } from './pets.js';
import { BEDDING, FURNITURE, GIFTS, GREENS, SNACKS, fits, most } from './sim/goods.js';
import { HABITS } from './sim/guide.js';
import { MOST, allowed, rectOf } from './home/levels.js';

export const DECOR = [
  { key: 'blanket', name: '绿绒毯', original: '白毯子', cost: 3 },
  { key: 'cushion', name: '格子靠垫', original: '亚麻靠垫', cost: 5 },
  { key: 'lamp', name: '床头灯', original: '日光', cost: 8 },
];
export const SHELTERS = [
  { key: 'nest', name: '桃子窝' },
  { key: 'hood', name: '小帐篷' },
];
export const ACTIONS = [
  ['feed', '嗑瓜子', 'seed'],
  ['apple', '啃苹果'],
  ['berry', '吃蓝莓'],
  ['wave', '握手', 'paw'],
  ['wash', '洗脸'],
  ['sleep', '哄睡', 'moon'],
];
export const SAVE_KEY = 'squeak-loft-v1';

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
const num = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const int = (v, lo, hi, or) => Math.floor(num(v, lo, hi, or));
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
// 新玩家一开始有哪几只（可可必须在），后面按什么顺序来，脚印攒到多少来一位
export const START = [0, 1, 2, 3, 5], ORDER = [9, 4, 6, 10, 7, 8, 11], GATES = [8, 20, 36, 56, 80, 108, 140];
const bits = (a) => a.reduce((n, i) => n | (1 << i), 0);
// 2.0 才有的字段。有它们、又没有脚印的，就是十二只都在的那一版
const TWO = ['home', 'pets', 'homes', 'layouts', 'stock', 'snacks', 'bedding', 'daily', 'diary', 'gifts', 'guide', 'seen'];
export const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const day = (v) => (isDay(v) ? v : '');

// 日记里一条的来历（按模板去重用）、每只鼠攒下的次数，都只认短短的英文键
const KEYLIKE = /^[a-z0-9:.-]{1,40}$/i;
export const DIARY_DAYS = 30, DIARY_MAX = 14;

// 布置逐件检查。认不出、摆到围栏外的丢掉；花钱买的收进柜子，不让它白白没了。
// lv 是大鼠家的楼层，一楼不写。数量按三层都开着算，收起楼上不会丢东西
export function checkLayout(home, value) {
  const h = HOMES.find((x) => x.key === home), saved = [], keep = [];
  if (!h || !Array.isArray(value)) return { layout: null, saved };
  const count = {};
  for (const p of value.slice(0, 60)) {
    const o = obj(p), g = typeof o.key === 'string' && own(FURNITURE, o.key);
    if (!g) continue;
    const lv = o.lv === undefined ? 0 : o.lv, a = Number.isInteger(lv) && lv > 0 ? !h.solo && lv < MOST && allowed(g.key, lv) && rectOf(lv) : lv === 0 && [-h.size[0] / 2, h.size[0] / 2, -h.size[1] / 2, h.size[1] / 2];
    const ok = a && Number.isFinite(o.x) && Number.isFinite(o.z) && o.x >= a[0] && o.x <= a[1] && o.z >= a[2] && o.z <= a[3];
    if (!ok || !fits(g, h.solo) || (count[g.key] || 0) >= most(g, h.solo, MOST)) { if (g.cost) saved.push(g.key); continue; }
    count[g.key] = (count[g.key] || 0) + 1;
    const nest = int(o.nest, 0, 16, 0);
    keep.push({ key: g.key, x: o.x, z: o.z, r: Number.isInteger(o.r) ? ((o.r % 4) + 4) % 4 : 0, ...(lv ? { lv } : {}), ...(nest ? { nest } : {}) });
  }
  if (count.bowl && count.bottle) return { layout: keep, saved };
  for (const p of keep) if (FURNITURE[p.key].cost) saved.push(p.key);
  return { layout: null, saved };
}

// 把任何来路的数据理成一份完整的存档。旧字段的规则和 1.x 一样，2.0 只多加字段
export function readSave(raw) {
  const e = obj(raw), fresh = !Object.keys(e).length;
  const t = {
    version: 1,
    which: Number.isInteger(e.which) && PETS[e.which] ? e.which : 5, // 没摸过谁就先是可可
    mute: e.mute === true,
    night: e.night === true,
    music: typeof e.music === 'boolean' ? e.music : e.mute !== true,
    pats: Number.isInteger(e.pats) ? e.pats & ALL_PETS : 0,
    rubbed: Number.isInteger(e.rubbed) ? e.rubbed & ALL_PETS : 0,
    seeds: Number.isSafeInteger(e.seeds) && e.seeds > 0 ? e.seeds : 0,
    remainder: Number.isFinite(e.remainder) && e.remainder >= 0 && e.remainder < 5 ? e.remainder : 0,
    noticed: e.noticed === true,
    owned: {},
    equipped: {},
  };
  const owned = obj(e.owned), equipped = obj(e.equipped);
  for (const { key } of DECOR) {
    t.owned[key] = owned[key] === true;
    t.equipped[key] = t.owned[key] && equipped[key] === true;
  }
  for (const { key } of SHELTERS) t.equipped[key] = equipped[key] === true;

  // —— 2.0 新增 ——
  t.auto = e.auto === true; // 白天黑夜跟着现在的时间走
  t.home = HOMES.some((h) => h.key === e.home) ? e.home : 'rats'; // 上次待在哪个家
  t.seen = num(e.seen, 0, 8.64e15, 0); // 上次结算的时间
  t.guide = fresh ? 0 : int(e.guide, 0, 99, 99); // 引导走到第几句，老玩家直接算走完
  t.finale = int(e.finale, 0, 2, 0); // 十二只都摸过以后的那句话：0 还没到，1 该说了，2 说过了
  // —— 谁已经到了 ——
  const count = (v) => Number.isFinite(v) && v >= 0, valid = Number.isInteger(e.here) && e.here > 0 && e.here <= ALL_PETS;
  // 摸过的、熟过的、日记里写到过的，肯定是到了的，标记坏了也不收回
  const met = t.pats | t.rubbed | bits(PETS.map((_, i) => i).filter((i) => obj(list(e.pets)[i]).xp > 0)) | bits(list(e.diary).flatMap((q) => list(obj(q).pets)).filter((i) => Number.isInteger(i) && PETS[i]));
  if (valid) t.here = e.here | met;
  else if (!count(e.steps) && TWO.some((k) => own(e, k) !== undefined)) t.here = ALL_PETS; // 2.0 的存档，或者坏到认不出：宁可都留着
  else t.here = met | (fresh || count(e.steps) ? 0 : bits([0, 1, 2, 3, 4])); // 更早的版本有前五只
  t.here |= bits(START);
  const come = (i) => !!((t.here >> i) & 1);
  t.steps = count(e.steps) ? int(e.steps, 0, 1e9, 0) : valid ? ORDER.reduce((n, i, k) => (come(i) ? GATES[k] : n), 0) : 0;
  t.since = int(e.since, 0, t.steps, 0); // 上一位来的时候脚印是多少，进度从这儿画起
  t.seenNew = Number.isInteger(e.seenNew) ? e.seenNew & ALL_PETS : 0; // 谁的纸箱已经提过了
  t.intro = Number.isInteger(e.intro) ? e.intro & t.here & ~(t.pats | t.rubbed) : 0; // 到了、可还没来得及介绍的（纸箱开到一半就关了页面），摸过就不用再说
  if (!come(t.which)) t.which = 5;
  if (!HOMES.find((h) => h.key === t.home).pets.some(come)) t.home = 'rats';
  t.owe = e.owe === true; // 仓鼠家的瞭望台收走了，进窝的时候要说一声
  t.homes = {}; t.layouts = {}; t.stock = {}; t.snacks = {}; t.bedding = { owned: {}, use: {} };
  const homes = obj(e.homes), layouts = obj(e.layouts), stock = obj(e.stock), snacks = obj(e.snacks), bed = obj(e.bedding);
  for (const [key, g] of Object.entries(FURNITURE)) if (!g.keep || g.rats > 1) t.stock[key] = int(stock[key], 0, 99, 0);
  for (const h of HOMES) {
    const c = h.pets.some(come) ? obj(homes[h.key]) : { food: 1, water: 1, clean: 1 }; // 还没住进来的，粮水都是满的
    t.homes[h.key] = { food: num(c.food, 0, 1, fresh && h.key === 'rats' ? 0.25 : 0.7), water: num(c.water, 0, 1, 0.75), clean: num(c.clean, 0, 1, 0.9) };
    const { layout, saved } = checkLayout(h.key, layouts[h.key]);
    t.layouts[h.key] = layout;
    for (const k of saved) t.stock[k] = Math.min(99, t.stock[k] + 1);
    // 瞭望台后来只给大鼠（仓鼠眼神差，会摔）。仓鼠家摆过的收进柜子，瓜子也退回去；收走以后布置里就没有了，不会退两回
    const high = h.solo ? saved.filter((k) => FURNITURE[k].only === 'rats') : [];
    if (high.length) { t.seeds = Math.min(Number.MAX_SAFE_INTEGER, t.seeds + high.reduce((n, k) => n + FURNITURE[k].cost, 0)); t.owe ||= high.includes('shelf'); }
  }
  for (const s of [...SNACKS, ...GREENS]) if (s.cost) t.snacks[s.key] = int(snacks[s.key], 0, 9999, s.level ? 0 : 5);
  for (const b of BEDDING) t.bedding.owned[b.key] = !b.cost || obj(bed.owned)[b.key] === true;
  for (const h of HOMES) { const k = obj(bed.use)[h.key]; t.bedding.use[h.key] = typeof k === 'string' && own(t.bedding.owned, k) ? k : 'paper'; }

  // 楼层：want 想搭几层（0 是有几层搭几层），seen 已经搭起来给看过的
  const fl = obj(e.floors), whole = (v, lo, or) => (Number.isInteger(v) && v >= lo && v <= MOST ? v : or);
  t.floors = { want: whole(fl.want, 0, 0), seen: whole(fl.seen, 1, 1) };
  // 小知识翻开了哪几页。at：0 还没提过，1 提过了，2 看过了
  t.book = {};
  const book = obj(e.book);
  for (const { key } of HABITS) { const q = own(book, key); if (q && typeof q === 'object' && !Array.isArray(q)) t.book[key] = { day: day(q.day), pet: Number.isInteger(q.pet) && PETS[q.pet] && come(q.pet) ? q.pet : 0, at: Number.isInteger(q.at) && q.at >= 0 && q.at < 2 ? q.at : 2 }; }

  const pets = Array.isArray(e.pets) ? e.pets : null;
  t.pets = PETS.map((_, i) => {
    const p = obj(pets?.[i]), used = {}, counts = {};
    for (const [k, v] of Object.entries(obj(p.used)).slice(0, 20)) if (KEYLIKE.test(k) && v > 0) used[k] = num(v, 0, 1e5, 0);
    for (const [k, v] of Object.entries(obj(p.counts)).slice(0, 80)) if (KEYLIKE.test(k) && v > 0) counts[k] = num(v, 0, 1e9, 0);
    // 以前摸过它的，算已经认识了
    const known = pets ? 0 : (t.rubbed >> i) & 1 ? 14 : (t.pats >> i) & 1 ? 5 : 0;
    return { xp: num(p.xp, 0, 1e6, known), used, counts, gift: day(p.gift), weighed: int(p.weighed, 0, 2000, 0) };
  });

  const d = obj(e.daily);
  t.daily = {
    day: day(d.day), gifts: int(d.gifts, 0, 99, 0), did: {}, prev: list(d.prev).filter((v) => typeof v === 'string' && KEYLIKE.test(v)).slice(0, 6),
    tasks: list(d.tasks).slice(0, 3).map(obj).filter((q) => typeof q.kind === 'string' && KEYLIKE.test(q.kind)).map((q) => ({
      kind: q.kind, home: HOMES.some((h) => h.key === q.home) ? q.home : null, pet: Number.isInteger(q.pet) && PETS[q.pet] ? q.pet : null, have: num(q.have, 0, 1e4, 0), taken: q.taken === true,
    })),
  };
  for (const [k, v] of Object.entries(obj(d.did)).slice(0, 40)) if (KEYLIKE.test(k) && v > 0) t.daily.did[k] = int(v, 0, 999, 0);
  t.diary = trimDiary(list(e.diary).map(obj).filter((q) => day(q.day) && typeof q.text === 'string' && q.text).map((q) => ({
    day: q.day, time: typeof q.time === 'string' && /^\d\d:\d\d$/.test(q.time) ? q.time : '12:00', text: q.text.slice(0, 160),
    pets: list(q.pets).filter((i) => Number.isInteger(i) && PETS[i]).slice(0, 9), id: typeof q.id === 'string' && KEYLIKE.test(q.id) ? q.id : '',
  })));
  t.gifts = {};
  const gifts = obj(e.gifts);
  for (const g of GIFTS) {
    const q = obj(gifts[g.key]), n = int(q.n, 0, 9999, 0);
    if (n) t.gifts[g.key] = { n, pet: Number.isInteger(q.pet) && PETS[q.pet] && come(q.pet) ? q.pet : g.from.find(come) ?? 0, day: day(q.day) };
  }
  return t;
}

// 只留最近 30 个写过日记的日子，每天至多 DIARY_MAX 条
export function trimDiary(all) {
  const by = {};
  for (const q of all) (by[q.day] ||= []).push(q);
  return Object.keys(by).sort().slice(-DIARY_DAYS).flatMap((k) => by[k].slice(0, DIARY_MAX));
}

export function loadSave() {
  let raw;
  known = who();
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch {}
  return readSave(raw);
}
// 同时开着两个页面时，旧的那个不能把新的盖掉：谁最后写的记在 WHO_KEY 里。
// 发现最后一笔不是自己认得的，就说明别的页面更新，这边不再写
export const WHO_KEY = SAVE_KEY + ':who';
const me = Math.random().toString(36).slice(2, 10);
let known = null, wrote = '';
const who = () => { try { return localStorage.getItem(WHO_KEY); } catch { return null; } };
export const isStale = () => { const w = who(); return w !== null && w !== me && w !== known; };
// 返回 true 存好了；false 存不进去（无痕模式、空间满了），由界面说一声；'stale' 别的页面更新
export function writeSave(state) {
  if (isStale()) return 'stale';
  try {
    const text = JSON.stringify(state);
    if (text === wrote && who() === me) return true;
    localStorage.setItem(SAVE_KEY, text); localStorage.setItem(WHO_KEY, me); wrote = text; return true;
  } catch { return false; }
}
