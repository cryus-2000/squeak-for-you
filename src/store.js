import { PETS, HOMES, ALL_PETS, CORE } from './pets.js';
import { readOwn } from './own.js';
import { BEDDING, FURNITURE, GIFTS, GREENS, SNACKS, fits, most } from './sim/goods.js';
import { HABITS } from './sim/guide.js';
import { checkHoard } from './sim/larder.js';
import { styleKey } from './sim/styles.js';
import { readLook, readStyles } from './sim/style.js';
import { allowed } from './home/levels.js';
import { depthIn } from './home/plan.js';
import { planOf } from './home/plans/index.js';
const { most: MOST, base: BASE } = planOf('wood'); // MOST 连侧屋一共几块地面
const rectOf = (lv) => planOf('wood').LV[lv]?.rect || null;
import { readHouses } from './sim/houses.js';
import { readGoals } from './sim/goals.js';
import { apart, joined, readWings } from './sim/wings.js';
import { readFeel } from './sim/feel.js';

export const DECOR = [
  { key: 'blanket', name: '绿绒毯', original: '白毯子', cost: 3 },
  { key: 'cushion', name: '格子靠垫', original: '亚麻靠垫', cost: 5 },
  { key: 'lamp', name: '床头灯', original: '日光', cost: 8 },
];
export const SHELTERS = [
  { key: 'nest', name: '桃子窝' },
  { key: 'hood', name: '小帐篷' },
];
// 亲密度：累计多少算几级
export const STEPS = [0, 8, 45, 100, 180, 290];
export const SAVE_KEY = 'squeak-loft-v1';
export const TIPS = ['treat', 'touch', 'task', 'shop', 'floors', 'carry'];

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
    const lv = o.lv === undefined ? 0 : o.lv, a = Number.isInteger(lv) && lv > 0 ? !h.solo && lv < MOST && allowed(g.key, lv) && rectOf(lv) : lv === 0 && (h.solo ? [-h.size[0] / 2, h.size[0] / 2, -h.size[1] / 2, h.size[1] / 2] : rectOf(0)), z = !h.solo && !lv && Number.isFinite(o.fz) ? o.fz : o.z; // fz 见下面的 tuck
    const ok = a && Number.isFinite(o.x) && Number.isFinite(z) && o.x >= a[0] && o.x <= a[1] && z >= a[2] && z <= a[3];
    if (!ok || !fits(g, h.solo) || (count[g.key] || 0) >= most(g, h.solo, BASE)) { if (g.cost) saved.push(g.key); continue; }
    count[g.key] = (count[g.key] || 0) + 1;
    const nest = int(o.nest, 0, 36, 0), worn = int(o.worn, 0, 99, 0); // 纸巾铺了几条、啃了刨了几回
    const s = styleKey(g.key, o.s); // 款式：本来的样子不写，认不出的当本来的样子
    keep.push({ key: g.key, x: o.x, z, r: Number.isInteger(o.r) ? ((o.r % 4) + 4) % 4 : 0, ...(lv ? { lv } : {}), ...(nest ? { nest } : {}), ...(worn ? { worn } : {}), ...(s ? { s } : {}) });
  }
  if (count.bowl && count.bottle) return { layout: keep, saved };
  for (const p of keep) if (FURNITURE[p.key].cost) saved.push(p.key);
  return { layout: null, saved };
}

// 木屋一楼后来往前加深过。先前的页面只认得 z 到 4.75，再往前的当成摆到了外面，粮碗在那儿的话整套布置都不要了。
// 所以写进存档的时候 z 收回老地方里头，真的位置另记在 fz 上：老页面照样摆得出来，新的读 fz
const OLD = 4.75;
export function tuck(layout) {
  if (!Array.isArray(layout) || !layout.some((p) => !p.lv && p.z > OLD)) return layout;
  const down = layout.filter((p) => !p.lv && p.z <= OLD); // 挑个离别的东西远一点的地方，右前角的楼梯口空出来
  return layout.map((p) => {
    if (p.lv || !(p.z > OLD)) return p;
    let z = 1.75, far = -1; for (let q = p.x > 4 ? 1.75 : 3; q >= -3.5; q -= 0.25) { const d = Math.min(1.8, ...down.map((o) => Math.hypot(o.x - p.x, o.z - q))); if (d > far + 0.01) far = d, z = q; }
    const t = { ...p, z, fz: p.z }; down.push(t); return t;
  });
}
const tucked = (q, s = apart(q)) => (s?.layouts?.rats ? { ...s, layouts: { ...s.layouts, rats: tuck(s.layouts.rats) } } : s); // 侧屋也拆开放，见 sim/wings.js

// 地上留着的：瓜子壳、没叼走的纸巾、没吃完的零食
function readMarks(h, v, P) { // P：不是木屋的，问它的平面
  const o = obj(v), W = h.size[0] / 2 + 2, D = h.size[1] / 2 + 1, far = h.solo ? D : rectOf(0)[3] + 1, onto = ([x, z, l]) => { const lv = int(l, 0, (P?.most || MOST) - 1, 0); return (P || planOf('wood').wing === lv ? depthIn((P || planOf('wood')).floors[lv].area, x, z) >= -1 : P ? depthIn(P.floors[lv].area, x, z) >= -1 : Math.abs(x) <= W && z >= -D && z <= far) && [x, z, h.solo ? 0 : lv]; }, at = (q) => (Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && onto(q)) || null, take = (L, n) => list(L).map(at).filter(Boolean).slice(-n);
  return { husks: take(o.husks, 28), papers: take(o.papers, 14), treats: list(o.treats).map((q) => { const p = Array.isArray(q) && [...SNACKS, ...GREENS].some((g) => g.key === q[0]) && at(q.slice(1)); return p ? [q[0], ...p] : null; }).filter(Boolean).slice(0, 8) };
}

// 把任何来路的数据理成一份完整的存档。旧字段的规则和 1.x 一样，2.0 只多加字段
export function readSave(raw) {
  const e = joined(obj(raw)), fresh = !Object.keys(e).length;
  const mine = readOwn(e.own), real = (i) => Number.isInteger(i) && i >= 0 && i < CORE + mine.length, KNOWN = (1 << (CORE + mine.length)) - 1, ours = KNOWN & ~ALL_PETS;
  const t = {
    version: 1,
    which: real(e.which) ? e.which : 5, // 没摸过谁就先是可可
    mute: e.mute === true,
    night: e.night === true,
    music: typeof e.music === 'boolean' ? e.music : e.mute !== true,
    tune: e.tune === 'satie' ? 'satie' : 'new', // 放哪一套曲子。从前的存档没有这一项，开着音乐的就听新的
    pats: Number.isInteger(e.pats) ? e.pats & KNOWN : 0,
    rubbed: Number.isInteger(e.rubbed) ? e.rubbed & KNOWN : 0,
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
  t.guide = fresh ? 0 : int(e.guide, 0, 99, 99); // 0 添粮 1 抱过来摸 2 剩下的用到再说 99 都说过了或者不用教
  if (t.guide >= 5) t.guide = 99; // 从前按顺序教完的
  t.tips = {}; // 用到再说的，说过的记 true。从前教到一半的，教过的几句不再说
  const tips = own(e, 'tips') === undefined ? { treat: t.guide > 2 && t.guide < 99, touch: t.guide > 3 && t.guide < 99 } : obj(e.tips);
  for (const k of TIPS) if (own(tips, k) === true) t.tips[k] = true;
  if (t.guide > 1 && t.guide < 99) t.guide = TIPS.every((k) => t.tips[k]) ? 99 : 2;
  t.finale = int(e.finale, 0, 2, 0); // 十二只都摸过以后的那句话：0 还没到，1 该说了，2 说过了
  // —— 过场 ——
  // mode：完整 / 简短。seen：放过哪几段。从前的存档不补放开场，那句话说过了就算看过
  const film = obj(e.film), shown = obj(film.seen);
  t.film = { mode: film.mode === 'brief' ? 'brief' : 'full', seen: { open: typeof shown.open === 'boolean' ? shown.open : !fresh, finale: shown.finale === true || t.finale === 2 } };
  // —— 界面上说过的 ——
  // moved：说过“日记、图鉴都收进回忆了”。dress：装扮来过了。seen：亮过一圈的入口。从前玩过的存档：那句话还没说，装扮一直有
  const told = obj(e.told), before = own(e, 'told') === undefined && !fresh && (t.guide > 0 || t.pats > 0 || t.rubbed > 0 || t.seeds > 0 || e.steps > 0);
  t.told = { moved: own(e, 'told') === undefined ? !before : told.moved === true, dress: before || told.dress === true, seen: [...new Set(list(told.seen).filter((k) => typeof k === 'string' && KEYLIKE.test(k)))].slice(0, 40) };
  // —— 谁已经到了 ——
  const count = (v) => Number.isFinite(v) && v >= 0, valid = Number.isInteger(e.here) && e.here > 0 && e.here <= ALL_PETS;
  // 摸过的、熟过的、日记里写到过的，肯定是到了的，标记坏了也不收回
  const met = ((t.pats | t.rubbed) & ALL_PETS) | bits(PETS.slice(0, CORE).map((_, i) => i).filter((i) => obj(list(e.pets)[i]).xp > 0)) | bits(list(e.diary).flatMap((q) => list(obj(q).pets)).filter((i) => real(i) && i < CORE));
  if (valid) t.here = e.here | met;
  else if (!count(e.steps) && TWO.some((k) => own(e, k) !== undefined)) t.here = ALL_PETS; // 2.0 的存档，或者坏到认不出：宁可都留着
  else t.here = met | (fresh || count(e.steps) ? 0 : bits([0, 1, 2, 3, 4])); // 更早的版本有前五只
  t.here |= bits(START);
  if (mine.length) t.here = ALL_PETS; // 十二只到齐了才接得到新的
  t.own = mine; // here 里只有 0-11：旧版页面把大于 4095 的当成坏的，会收回还没摸过的
  t.adopt = e.adopt === true || mine.length > 0; // “还能再接一只”提过了
  const come = (i) => !!(((t.here | ours) >> i) & 1);
  t.steps = count(e.steps) ? int(e.steps, 0, 1e9, 0) : valid ? ORDER.reduce((n, i, k) => (come(i) ? GATES[k] : n), 0) : 0;
  t.since = int(e.since, 0, t.steps, 0); // 上一位来的时候脚印是多少，进度从这儿画起
  t.seenNew = Number.isInteger(e.seenNew) ? e.seenNew & ALL_PETS : 0; // 谁的纸箱已经提过了
  t.intro = Number.isInteger(e.intro) ? e.intro & (t.here | ours) & ~(t.pats | t.rubbed) : 0; // 到了、可还没来得及介绍的（纸箱开到一半就关了页面），摸过就不用再说
  if (!come(t.which)) t.which = 5;
  if (!HOMES.find((h) => h.key === t.home).pets.some(come)) t.home = 'rats';
  t.owe = e.owe === true; // 仓鼠家的瞭望台收走了，进窝的时候要说一声
  t.marks = Object.fromEntries(HOMES.map((h) => [h.key, readMarks(h, obj(e.marks)[h.key])]));
  t.jar = num(e.jar, 0, 1, 1); // 储物架上的粮罐还有多少；只是样子，不影响添粮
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
  readHouses(t, e, { marks: (v, P) => readMarks(HOMES[0], v, P), look: readLook }); // 住哪种房子、另外几种房子各自的布置，见 sim/houses.js
  for (const s of [...SNACKS, ...GREENS]) if (s.cost) t.snacks[s.key] = int(snacks[s.key], 0, 9999, s.level ? 0 : 5);
  for (const b of BEDDING) t.bedding.owned[b.key] = !b.cost || obj(bed.owned)[b.key] === true;
  for (const h of HOMES) { const k = obj(bed.use)[h.key]; t.bedding.use[h.key] = typeof k === 'string' && own(t.bedding.owned, k) ? k : 'paper'; }

  // 存粮：谁家存了什么，见 sim/larder.js
  t.hoard = {}; for (const h of HOMES) t.hoard[h.key] = checkHoard(own(obj(e.hoard), h.key), h.solo);
  // 特写垫子上没抖掉的渣，一个字母一片（src/close/crumbs.js）
  t.crumbs = typeof e.crumbs === 'string' && /^[sabco]{0,36}$/.test(e.crumbs) ? e.crumbs : '';

  readStyles(t, e); // 款式、气氛、特写布置，见 sim/style.js

  // 楼层：want 想搭几层（0 是有几层搭几层），seen 已经搭起来给看过的
  const fl = obj(e.floors), whole = (v, lo, or) => (Number.isInteger(v) && v >= lo && v <= MOST ? v : or);
  t.floors = { want: whole(fl.want, 0, 0), seen: whole(fl.seen, 1, 1) };
  t.wings = readWings(e); // 侧屋能不能搭，见 sim/wings.js
  t.goals = readGoals(e, t); // 加盖点过头没有、小事做了几件、小脚印，见 sim/goals.js
  // 小知识翻开了哪几页。at：0 还没提过，1 提过了，2 看过了
  t.book = {};
  const book = obj(e.book);
  for (const { key } of HABITS) { const q = own(book, key); if (q && typeof q === 'object' && !Array.isArray(q)) t.book[key] = { day: day(q.day), pet: real(q.pet) && come(q.pet) ? q.pet : 0, at: Number.isInteger(q.at) && q.at >= 0 && q.at < 2 ? q.at : 2 }; }

  const pets = Array.isArray(e.pets) ? e.pets : null;
  t.pets = Array.from({ length: CORE + mine.length }, (_, i) => {
    const p = obj(pets?.[i]), used = {}, counts = {};
    for (const [k, v] of Object.entries(obj(p.used)).slice(0, 20)) if (KEYLIKE.test(k) && v > 0) used[k] = num(v, 0, 1e5, 0);
    for (const [k, v] of Object.entries(obj(p.counts)).slice(0, 80)) if (KEYLIKE.test(k) && v > 0) counts[k] = num(v, 0, 1e9, 0);
    // 以前摸过它的，算已经认识了
    const known = pets ? 0 : (t.rubbed >> i) & 1 ? 14 : (t.pats >> i) & 1 ? 5 : 0;
    return { xp: num(p.xp, 0, 1e6, known), used, counts, gift: day(p.gift), weighed: int(p.weighed, 0, 2000, 0) };
  });

  t.feel = readFeel(e.feel, (i) => real(i) && come(i)); // 每只这会儿饿不饿、渴不渴、困不困、高不高兴，见 sim/feel.js

  // 熟到头的那一下凑近，每只一次。从前就满了的不补
  t.kissed = Number.isInteger(e.kissed) ? e.kissed & KNOWN : bits(t.pets.flatMap((p, i) => (p.xp >= STEPS[5] ? [i] : [])));

  const d = obj(e.daily);
  t.daily = {
    day: day(d.day), gifts: int(d.gifts, 0, 99, 0), did: {}, prev: list(d.prev).filter((v) => typeof v === 'string' && KEYLIKE.test(v)).slice(0, 6),
    tasks: list(d.tasks).slice(0, 3).map(obj).filter((q) => typeof q.kind === 'string' && KEYLIKE.test(q.kind)).map((q) => ({
      kind: q.kind, home: HOMES.some((h) => h.key === q.home) ? q.home : null, pet: real(q.pet) ? q.pet : null, have: num(q.have, 0, 1e4, 0), taken: q.taken === true,
    })),
  };
  for (const [k, v] of Object.entries(obj(d.did)).slice(0, 40)) if (KEYLIKE.test(k) && v > 0) t.daily.did[k] = int(v, 0, 999, 0);
  t.diary = trimDiary(list(e.diary).map(obj).filter((q) => day(q.day) && typeof q.text === 'string' && q.text).map((q) => ({
    day: q.day, time: typeof q.time === 'string' && /^\d\d:\d\d$/.test(q.time) ? q.time : '12:00', text: q.text.slice(0, 160),
    pets: list(q.pets).filter(real).slice(0, 12), id: typeof q.id === 'string' && KEYLIKE.test(q.id) ? q.id : '',
  })));
  t.gifts = {};
  const gifts = obj(e.gifts);
  for (const g of GIFTS) {
    const q = obj(gifts[g.key]), n = int(q.n, 0, 9999, 0);
    if (n) t.gifts[g.key] = { n, pet: real(q.pet) && come(q.pet) ? q.pet : g.from.find(come) ?? 0, day: day(q.day) };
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
  try { raw = mend(raw, JSON.parse(localStorage.getItem(OWN_KEY))); } catch {}
  try { raw = retell(raw, JSON.parse(localStorage.getItem(TOLD_KEY))); } catch {}
  try { raw = refeel(raw, JSON.parse(localStorage.getItem(FEEL_KEY))); } catch {}
  try { raw = mendHouses(raw, JSON.parse(localStorage.getItem(HOUSE_KEY))); } catch {}
  try { raw = mendWings(raw, JSON.parse(localStorage.getItem(WING_KEY))); } catch {}
  try { if (own(obj(raw), 'tune') === undefined && localStorage.getItem(TUNE_KEY) === 'satie') raw = { ...obj(raw), tune: 'satie' }; } catch {}
  return readSave(raw);
}
// 同时开着两个页面时，旧的那个不能把新的盖掉：谁最后写的、写到第几笔，记在 WHO_KEY 里。
// 要带上第几笔：在后台先开着、自己还没写过的那一页，光看是谁写的，认不出人家后来又存了好多回
// 发现最后一笔不是自己认得的，就说明别的页面更新，这边不再写
// 旧版页面（浏览器缓存里的）读写一回，会把它不认识的都去掉：自己接的、款式、布置、新家具、存粮。所以另存一份，回到新版时补上。
// 新版每次都写 own（哪怕是空的），没有这一项就是旧版写的。脚印只涨不减：比备份还少，说明在旧版里从头开始过，不补
export const OWN_KEY = SAVE_KEY + ':own';
const LATER = ['tips', 'film', 'marks', 'jar', 'hoard', 'crumbs', 'look', 'scene', 'wear', 'adopt', 'book', 'goals', 'feel'];
// “说过的”自己存一份：线上那版页面也写 own，还会把上面那份备份重写一遍，只有它不认识的键才留得住
export const TOLD_KEY = SAVE_KEY + ':told';
// 备份比这份存档旧，才拿来补。脚印、来过的、摸过的只会多不会少：哪样比备份少，就是在旧版里从头开始过，不补（从头玩久了，光看脚印会认错）
const grown = (e, k) => e.steps >= k.steps && ['here', 'pats'].every((f) => !Number.isInteger(k[f]) || !Number.isInteger(e[f]) || !(k[f] & ALL_PETS & ~e[f]));
export function retell(raw, b) {
  const e = obj(raw), k = obj(b); if (own(e, 'told') !== undefined || !k.told || !grown(e, k)) return raw;
  return { ...e, told: k.told };
}
export const retold = (s) => JSON.stringify({ steps: s.steps, here: s.here, pats: s.pats, told: s.told });
// 四根小条也自己存一份，道理一样：线上那版写 own，却不认得 feel
export const FEEL_KEY = SAVE_KEY + ':feel';
export const refeel = (raw, b) => { const e = obj(raw), k = obj(b); return own(e, 'feel') !== undefined || !k.feel || !grown(e, k) ? raw : { ...e, feel: k.feel }; };
export const refelt = (s) => (s.steps > 0 ? JSON.stringify({ steps: s.steps, here: s.here, pats: s.pats, feel: s.feel }) : null);
// 选了萨蒂也另记一笔，旧版页面写过一回还在
export const TUNE_KEY = SAVE_KEY + ':tune';
const tuned = (s) => (s.tune === 'satie' ? 'satie' : null);
export function mend(raw, b) {
  const e = obj(raw), k = obj(b); if (own(e, 'own') !== undefined || !Array.isArray(k.own) || !grown(e, k)) return raw;
  const t = { ...e }; for (const f of LATER) if (own(e, f) === undefined && own(k, f) !== undefined) t[f] = k[f];
  if (k.stock) again(t, k);
  if (!k.own.length || e.here !== ALL_PETS) return t;
  const pets = list(e.pets).slice(0, CORE), join = (f) => (e[f] & ALL_PETS) | (k[f] & ~ALL_PETS); while (pets.length < CORE) pets.push({});
  return { ...t, own: k.own, adopt: true, pets: [...pets, ...list(k.pets)], pats: join('pats'), rubbed: join('rubbed'), intro: join('intro'), ...(Number.isInteger(e.kissed) && { kissed: join('kissed') }), which: k.which >= CORE && e.which === 5 ? k.which : e.which };
}
// 家具：旧版没有的那几样（柜子里连名字都没有）找回来。它没动过布置就整套还原；动过的照它摆的，款式按位置补上，摆不回去的收进柜子
function again(t, k) {
  const stock = obj(t.stock), old = obj(t.layouts), kept = obj(k.layouts), lost = (key) => own(k.stock, key) !== undefined && own(stock, key) === undefined, next = { ...stock }; t.layouts = { ...old };
  for (const key of Object.keys(k.stock)) if (lost(key)) next[key] = k.stock[key];
  for (const h of HOMES) {
    const was = list(kept[h.key]).map(obj), now = list(old[h.key]).map(obj); if (!was.length) continue;
    const same = (p, q) => p.key === q.key && p.x === q.x && p.z === q.z && (p.lv || 0) === (q.lv || 0), stay = was.filter((p) => !lost(p.key));
    if (now.length === stay.length && stay.every((p) => now.some((q) => same(p, q) && (p.r || 0) === (q.r || 0)))) { t.layouts[h.key] = was; continue; }
    if (now.length) t.layouts[h.key] = now.map((q) => { const p = was.find((o) => same(o, q)); return p?.s && !q.s ? { ...q, s: p.s } : q; });
    for (const p of was) if (lost(p.key)) next[p.key] = Math.min(99, (next[p.key] || 0) + 1);
  }
  t.stock = next;
}
export const backup = (q, s = tucked(q)) => (s.own?.length || s.steps > 0 ? JSON.stringify({ steps: s.steps, here: s.here, own: s.own || [], pets: s.pets.slice(CORE), pats: s.pats, rubbed: s.rubbed, intro: s.intro, kissed: s.kissed, which: s.which, stock: s.stock, layouts: s.layouts, ...Object.fromEntries(LATER.map((f) => [f, s[f]])) }) : null);
// 房子和盼头也另存一份：上一版页面认得 own、却不认得 houses 和 goals，写一回就把另外几座的布置、做过的小事和小脚印丢了。新版每次都写 houses（哪怕是空的），没有这一项就是旧版写的
export const HOUSE_KEY = SAVE_KEY + ':houses';
export function mendHouses(raw, b) { const e = obj(raw), k = obj(b); return own(e, 'houses') !== undefined || !k.houses || !grown(e, k) ? raw : { ...e, house: k.house, houses: k.houses, ...(own(e, 'goals') === undefined && k.goals ? { goals: k.goals } : {}) }; }
export const houseBackup = (q, s = apart(q)) => (Object.keys(obj(s.houses)).length || s.steps > 0 ? JSON.stringify({ steps: s.steps, here: s.here, pats: s.pats, house: s.house, houses: s.houses, goals: s.goals }) : null);
// 侧屋又是上一版不认得的一格，道理同上
export const WING_KEY = SAVE_KEY + ':wings';
export const mendWings = (raw, b) => { const e = obj(raw), k = obj(b); return own(e, 'wings') !== undefined || !k.wings || !grown(e, k) ? raw : { ...e, wings: k.wings }; };
export const wingBackup = (q, s = apart(q)) => (Object.keys(obj(s.wings)).length ? JSON.stringify({ steps: s.steps, here: s.here, pats: s.pats, wings: s.wings }) : null);
export const WHO_KEY = SAVE_KEY + ':who';
const me = Math.random().toString(36).slice(2, 10);
let known = null, wrote = '', pen = 0; const mine = (w) => w !== null && w.split('.')[0] === me;
const who = () => { try { return localStorage.getItem(WHO_KEY); } catch { return null; } };
export const isStale = () => { const w = who(); return w !== null && !mine(w) && w !== known; };
// 返回 true 存好了；false 存不进去（无痕模式、空间满了），由界面说一声；'stale' 别的页面更新
export function writeSave(state) {
  if (isStale()) return 'stale';
  try {
    const text = JSON.stringify(tucked(state));
    if (text === wrote && mine(who())) return true;
    localStorage.setItem(SAVE_KEY, text); localStorage.setItem(WHO_KEY, `${me}.${++pen}`); wrote = text;
    for (const [key, f] of [[OWN_KEY, backup], [HOUSE_KEY, houseBackup], [TOLD_KEY, retold], [FEEL_KEY, refelt], [TUNE_KEY, tuned], [WING_KEY, wingBackup]]) try { const b = f(state); if (b) localStorage.setItem(key, b); else localStorage.removeItem(key); } catch {} // 备份存不下，不算没存好；一份存不下，别的照存
    return true;
  } catch { return false; }
}

// 换成另一份存档（读回来的），换下来的那份收成一段字放在 UNDO_KEY 里，见 backup.js。
// 返回和 writeSave 一样；放不下就一样一样放回去，等于没动过
export const UNDO_KEY = SAVE_KEY + ':undo';
export function swapSave(next, kept) {
  if (isStale()) return 'stale';
  const keys = [SAVE_KEY, OWN_KEY, HOUSE_KEY, TOLD_KEY, FEEL_KEY, TUNE_KEY, WING_KEY, WHO_KEY, UNDO_KEY]; let was;
  try { was = keys.map((k) => [k, localStorage.getItem(k)]); localStorage.setItem(UNDO_KEY, kept); if (writeSave(next) === true) return true; } catch {}
  wrote = ''; if (!was) return false;
  try { for (const [k] of was) localStorage.removeItem(k); } catch {} // 先腾出地方，原来那些一定放得回去
  for (const [k, v] of was) if (v !== null) try { localStorage.setItem(k, v); } catch {}
  return false;
}
export const dropUndo = () => { try { localStorage.removeItem(UNDO_KEY); } catch {} };
