// 经营和陪伴这一层：瓜子、照顾、亲密度、日记、小收藏。只有规则和文字，不碰画面，node 里能直接跑。
import { ALL_PETS, CORE, HOMES, PETS } from '../pets.js';
import { NAMES, OWN_MAX, PRICE, SPOTS, TRAITS, checkName, enroll, known as listed, nameTaken } from '../own.js';
import { DECOR, DIARY_MAX, GATES, ORDER, START, STEPS, TIPS, checkLayout, readSave, trimDiary } from '../store.js';
import { KITS, openFloors } from '../home/levels.js';
import { BEDDING, DEFAULT_KEYS, FAVOURITE, FURNITURE, GIFTS, GOODS, GREENS, GROUND, SNACKS, SWEET, WEIGHTS, fits, most } from './goods.js';
import { freshen, total, whileAway } from './larder.js';
import { ABOUT, afresh, builtIn, checkHouse, denOf, firstTime, gifts, isType, packUp, wearsIn } from './houses.js';
import { TYPES, planOf } from '../home/plans/index.js';
import { createStyling } from './style.js';
import { SIGNS, signsOf } from './nature.js';
import { createGoals } from './goals.js';
import { KIND } from './lines-photo.js';
import { JOY } from './feel.js';
import { BOOK, CARE, FACTS, HABITS, SOURCES, cite } from './guide.js';
import { AGAIN, ARRIVE, CLOSE, COUNT, HELLO, FINALE, FINALE_DIARY, FLOORS, FLOOR_DIARY, FOODS, GUIDE, LEVELS, LIKES, LINES, NEXT, NOTES, OWN, OWN_SAY, PARCEL, PETTING, PLACES, RESTART, SCALE, TASKS, TIDY, TIP_TEXT, TITLES, UNKNOWN, VISIT, WISH } from './copy.js';

const { min, max, floor, round, exp, abs } = Math;
const HOUR = 3600e3, MINUTE = 60e3;
const two = (n) => String(n).padStart(2, '0');
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const homeOf = (key) => HOMES.find((h) => h.key === key);

// 从满到空要多少小时。水永远留一个底，粮碗最多见底，垫料再久也只是旧
export const LASTS = { food: 20, water: 26, clean: 96 };
export const FLOOR = { food: 0.02, water: 0.1, clean: 0.15 };
// 窝里吃一口、喝一口也会往下减，但大头已经算在时间里了，所以只记一点点
const BITE = 0.04;

export { STEPS };
// 每只鼠每天每种来源，前面涨得快，过了 cap 就慢下来，但一直有。摸不收：摸多久就长多少，一格比一格长一点（大约半分钟、两分半、四分钟、五分钟、七分钟），不会越摸越慢
const CAPS = { feed: 7, play: 5, care: 2, carry: 3 }; // carry：托去家具那儿，一天头几回算得多
// 原来伸手进窝攒的那份，分给了摸和喂
const MORE = { stroke: 1.25, feed: 1.3 };
const curve = (u, cap) => 0.92 * cap * (1 - exp(-u / cap)) + 0.08 * u;

// 脚印：同一类一天最多算几回，防着连点。摸不设上限
const PAWS = { food: [2, 3], water: [2, 3], clean: [2, 2], task: [2, 3], more: [1, 6], act: [2, 3], nest: [1, 5] }, BACK = 10;
const REWARD = { care: 2, play: 3, watch: 3 };
const TREAT_OF = { feed: 'seed', apple: 'apple', berry: 'berry', yogurt: 'yogurt', pouch: 'seed', pea: 'pea', broccoli: 'broccoli' };

// 今天的小事。at: rats 只在大鼠家 / solo 某只仓鼠 / any 随便哪只 / home 某个家；has: 家里要有这件家具；lv: 要熟到几级
const T = {
  food: { cat: 'care', at: 'home' }, water: { cat: 'care', at: 'home' }, clean: { cat: 'care', at: 'home', if: (c) => c.clean < 0.7 }, weigh: { cat: 'care', at: 'any' },
  stroke: { cat: 'play', at: 'any', need: 30 }, favourite: { cat: 'play', at: 'any', need: 15 }, toy: { cat: 'play', at: 'rats', need: 3 },
  treat: { cat: 'play', at: 'rats', need: 3 }, treatsolo: { cat: 'play', at: 'solo' }, nestplay: { cat: 'play', at: 'rats', has: ['house'] }, tickle: { cat: 'play', at: 'rat' }, drive: { cat: 'play', at: 'rats' }, wave: { cat: 'play', at: 'any' }, peek: { cat: 'play', at: 'any' }, stand: { cat: 'play', at: 'any' },
  groom: { cat: 'watch', at: 'rats' }, huddle: { cat: 'watch', at: 'rats', has: ['house', 'hammock'] }, play: { cat: 'watch', at: 'rats' }, chase: { cat: 'watch', at: 'rats' }, selfie: { cat: 'watch', at: 'rats', w: 0.4 }, greet: { cat: 'watch', at: 'rats' }, drinks: { cat: 'watch', at: 'rats', need: 3, on: 'drink' }, eats: { cat: 'watch', at: 'rats', need: 3, on: 'eat' },
  // 仓鼠白天多半在睡，等它做一件事要久一些，所以少抽到（w）
  wheel: { cat: 'watch', at: 'solo', has: ['wheel'], w: 0.25 }, bath: { cat: 'watch', at: 'solo', has: ['sand'], w: 0.5 }, digsolo: { cat: 'watch', at: 'solo', on: 'dig', w: 0.6 }, hoard: { cat: 'watch', at: 'solo', has: ['house', 'bed'], w: 0.6 }, ratwheel: { cat: 'watch', at: 'rats', has: ['wheel'], on: 'wheel' },
  tunnel: { cat: 'watch', at: 'rats', need: 2, has: ['tunnel'] }, hammock: { cat: 'watch', at: 'rats', has: ['hammock'] }, lookout: { cat: 'watch', at: 'rats', has: ['shelf'] }, peas: { cat: 'watch', at: 'rats', has: ['peas'] }, hide: { cat: 'watch', at: 'rats', has: ['box'] }, chew: { cat: 'watch', at: 'rats', has: ['chew'] }, ratdig: { cat: 'watch', at: 'rats', has: ['dig'], on: 'dig' },
};
const GONE = ['hand', 'handsolo']; // 旧存档里可能还有的小事，换成别的
const ON = { treatsolo: 'treat', nestplay: 'nest' };

// 日记：每种事一天最多写几条。吃喝睡天天有，少写；难得的多写
const PER_KIND = { hungry: 1, eat: 1, drink: 1, sleep: 1, wake: 1, greet: 1, chew: 1, tunnel: 1, scale: 1, wave: 1, peek: 1, stand: 1 };
const WEIGHTY = { eat: 0.3, drink: 0.25, wake: 0.3, greet: 0.35, sleep: 0.4, tunnel: 0.4, chew: 0.5, dig: 0.6, hide: 0.6, cool: 0.6, cross: 0.6, forage: 0.6, smell: 0.4, lounge: 0.5, bask: 0.6, petted: 0.7, carry: 0.6 };
// 小知识翻开了要提一声：手停下来多久以后，离上一回提多久
const HUSH = 6000, SPACE = 240e3;

// around：眼前这个家里谁睡着，[{ i, asleep }]，没有画面就是 null。shelf：菜单里有没有挑房子的那一页，有了才提换房子
export function createSim({ save, now = () => Date.now(), random = Math.random, onChange = () => {}, onNotice: notify = () => {}, onDiary = () => {}, onGift = () => {}, onLevel = () => {}, onParcel = () => {}, onPage = () => {}, stale = () => false, around = () => null, shelf = () => false }) {
  enroll(save.own);
  const s = save, any = (a) => a[floor(random() * a.length)];
  const clock = () => { const t = Number(now()); return Number.isFinite(t) && abs(t) < 8.64e15 ? t : s.seen || 0; };
  const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const isPet = (i) => Number.isInteger(i) && !!PETS[i];
  const name = (i) => PETS[i].name;
  const come = (i) => isPet(i) && (i >= CORE || ((s.here >> i) & 1) === 1), arrived = () => PETS.map((_, i) => i).filter(come);
  const residents = (key) => homeOf(key)?.pets.filter(come) || [];
  const opened = () => HOMES.filter((h) => h.pets.some(come)), openHome = (key) => opened().find((h) => h.key === key);
  // 刚开张、什么都还没做过。引导可以重看，所以不能只看引导
  const isNew = () => s.guide === 0 && !s.steps && !s.pats && !s.diary.length && arrived().length === START.length;
  let newcomer = isNew(), upgraded = !s.seen && !newcomer;
  let rubbedAt = -1e15, movedIn = -1e15, away = 0, lastSave = clock(), lastLine = -1e15, said = '', saidAt = -1e15, pageAt = -1e15;
  const onNotice = (...a) => { saidAt = clock(); notify(...a); };

  const change = () => { lastSave = clock(); onChange(s); };
  const earn = (n) => { s.seeds = min(Number.MAX_SAFE_INTEGER, s.seeds + max(0, floor(n))); };
  const level = (i) => { let l = 5; while (l && s.pets[i].xp < STEPS[l]) l--; return l; };
  // 一个家的交情：大鼠家看第三熟的那只，免得只摸一只就全开了
  const homeLevel = (key) => { const l = residents(key).map(level).sort((a, b) => b - a); return l[min(2, l.length - 1)]; };
  const topLevel = () => max(...opened().map((h) => homeLevel(h.key)));
  // —— 楼层 ——  room 按大鼠数量住得下几层；open 该有几层：木屋是其中点过头、要搭的（见 goals.js），别的房子就按数量；built 搭起来给看过的；shown 这会儿搭着的（楼上可以收起来）
  // 住的不是木屋，层数、每层送什么都问那座房子的平面（plan）；den 是它自己那份布置，见 sim/houses.js
  const wood = () => s.house === 'wood', plan = () => planOf(s.house), den = () => denOf(s), laid = (key) => (key === 'rats' ? den().layout : s.layouts[key]) ?? null;
  const strewn = (home) => home !== 'rats' || !!plan().bed; // 这个家的地上铺不铺垫料：花房是石子路，露营车是草地和地板
  // 侧屋排在楼后头，不看住了几只：楼搭满了，自己那几样凑齐、点过开工才有（见 goals.js、wings.js）
  const aside = (type, n, seen) => { const w = planOf(type).wing; return w !== null && n >= w && (seen > w || !!s.wings[type]?.ok) ? w + 1 : n; };
  const room = () => (wood() ? openFloors : plan().openFloors)(residents('rats').length), open = () => aside(s.house, wood() ? min(room(), max(s.floors.seen, s.goals.ok)) : room(), den().floors.seen), built = () => min(open(), den().floors.seen), shown = () => min(built(), den().floors.want || plan().most);
  const upTo = (key, n) => laid(key)?.filter((p) => (p.lv || 0) < n) ?? null, stowed = () => den().layout?.filter((p) => (p.lv || 0) >= shown()) || [];
  // 收在楼上的不算数：舒适度、睡位、小事都只看搭着的几层
  const keysIn = (key) => (homeOf(key).solo ? laid(key) : upTo(key, shown()))?.map((p) => p.key) || DEFAULT_KEYS[homeOf(key).solo ? 'hamster' : 'rats'];
  const extra = (key) => (key === 'rats' ? builtIn(s.house, shown()) : []), bedsIn = (key) => keysIn(key).reduce((n, k) => n + FURNITURE[k].sleep, 0) + extra(key).reduce((n, q) => n + q.sleep, 0); // 房子自带的窝也算
  const countIn = (key, what) => keysIn(key).filter((k) => k === what).length;
  // 买的时候连收着的一起数，免得搭回来放不下
  const countAll = (key, what) => countIn(key, what) + (key === 'rats' ? stowed().filter((p) => p.key === what).length : 0), limit = (g, h) => most(g, h.solo, wood() || h.solo ? min(built(), plan().base) : min(plan().stageAt(built()) + 1, plan().stages.filter((q) => !q.wing).length)); // 侧屋不多给名额：上一版页面读回去也不会嫌多
  // 新的一层搭好了：每层的东西只送一回，之后都是玩家自己的
  function raise() {
    if (!wood()) return raiseHere(); const to = open(), was = s.floors.seen, before = shown(); if (to <= was) return null;
    const list = (s.layouts.rats || GROUND).map((p) => ({ ...p })), kit = [];
    for (let lv = was; lv < to; lv++) if (!list.some((p) => p.lv === lv)) for (const p of KITS[lv]) if (list.filter((q) => q.key === p.key).length < most(FURNITURE[p.key], false, min(to, plan().base))) { list.push({ ...p }); kit.push({ ...p }); }
    s.layouts.rats = list; s.floors.seen = to;
    for (let lv = was; lv < to; lv++) write({ id: `new:floor${lv}`, text: lv === plan().wing ? sideSay().diary : FLOOR_DIARY[lv], pets: [residents('rats')[0]] }, 'must');
    fillTasks(); change(); const quiet = shown() === before;
    return { from: was, to, shown: shown(), quiet, kit, text: to > plan().base ? sideSay()[quiet ? 'quiet' : 'built'] : quiet ? FLOORS.quiet : to - was > 1 ? FLOORS.both : to > 2 ? FLOORS.three : FLOORS.two };
  }
  // 别的房子：名字从平面来，一步可能多出两块地面
  const sideSay = () => plan().floors[plan().wing].words;
  function raiseHere() {
    const P = plan(), d = den(), to = open(), was = d.floors.seen, before = shown(); if (to <= was) return null;
    const list = gifts(s.house, d.layout || [], P.stageAt(was), P.stageAt(to)), kit = list.slice((d.layout || []).length), names = P.floors.slice(was, to).map((f) => f.name).join('和'); d.layout = list; d.floors.seen = to;
    write({ id: `new:${s.house}${to}`, text: to > P.base && was >= P.base ? sideSay().diary : `${P.name}的${names}也收拾好了，能上去了。`, pets: [residents('rats')[0]] }, 'must');
    fillTasks(); change(); const quiet = shown() === before; return { from: was, to, shown: shown(), quiet, kit, text: to > P.base && was >= P.base ? sideSay()[quiet ? 'quiet' : 'built'] : quiet ? `${names}也备好了，想搭的时候去“布置”里搭起来。` : `${names}也收拾好了，我们上去看看吧。` };
  }
  // —— 换房子 ——  不要瓜子。木屋搭好三层以后随时能换，换过的一直能换；每座各记各的布置，搬走了也不丢
  const movable = () => s.floors.seen >= planOf('wood').base || TYPES.some((t) => s.houses[t]);
  const houses = () => TYPES.map((type) => { const P = planOf(type), here = s.house === type, been = type === 'wood' || !!s.houses[type]; return { type, name: P.name, floors: P.floors.slice(0, P.base).map((f) => f.name), text: ABOUT[type], state: here ? '住着' : been ? '住过' : '没住过', here, been, ok: movable() }; });
  // 只看一眼：给界面搭一座来看，什么都不记。layout、look 都是抄出来的，改了也不算
  function peekHouse(type) {
    if (!isType(type)) return null; const P = planOf(type), n = residents('rats').length, d = JSON.parse(JSON.stringify(type === 'wood' ? { layout: s.layouts.rats, floors: s.floors, look: s.look.rats } : s.houses[type] || firstTime(type, n))), up = min(aside(type, P.openFloors(n), d.floors.seen), d.floors.seen, d.floors.want || P.most);
    return { type, floors: up, layout: d.layout?.filter((p) => (p.lv || 0) < up) ?? null, look: styling.fullLook(d.look) };
  }
  // 搬过去；搬回来也是它。bring：把这座里花钱买的收进柜子带走。调之前界面先把窝里的布置存好
  function moveTo(type, { bring = false } = {}) {
    if (!isType(type) || type === s.house) return { ok: false, why: '已经住在这儿了' }; if (!movable()) return { ok: false, why: '木屋搭好三层以后，就能换着住了。' };
    settle(); if (bring) packUp(s, (key, k) => styling.keep(key, k)); const first = type !== 'wood' && !s.houses[type]; if (first) s.houses[type] = firstTime(type, residents('rats').length); s.house = type; const { name: called } = plan();
    if (first) write({ id: `new:${type}`, text: `搬进了${called}，大家挨个角落闻了一遍。`, pets: [residents('rats')[0]] }, 'must'); fillTasks(); change();
    return { ok: true, why: '', first, type, text: first ? `搬到${called}啦，它们正到处闻呢。` : type === 'wood' ? '回到木屋啦，东西都在老地方。' : `又回到${called}了，东西都在老地方。` };
  }
  // 想搭几层。收起来的家具原样留着，搭回来还在老地方
  function fold(n) {
    if (!Number.isInteger(n) || n < 1 || n > max(plan().base, built())) return false; n = plan().snap(n);
    den().floors.want = n >= built() ? 0 : n; fillTasks(); change(); return true;
  }
  // 都搭回来。侧屋没搭的时候也算数：界面数的层数里有它，这里只认搭好了的
  const unfold = () => fold(max(plan().base, built()));
  // 出厂的摆法：一楼那套，加上搭好的几层里白送的和还在手里的。买得着的从柜子里拿，来回重摆也不会多出来
  function factory() {
    if (!wood()) return afresh(s, s.house, plan().stageAt(built())); if (built() < 2) return null;
    const list = GROUND.map((p) => ({ ...p }));
    for (let lv = 1; lv < built(); lv++) for (const p of KITS[lv]) if (!FURNITURE[p.key].cost) list.push({ ...p }); else if (s.stock[p.key] > 0) { s.stock[p.key]--; list.push({ ...p }); }
    return list;
  }

  // —— 图鉴 ——
  // 看见了就翻开一页。大鼠和仓鼠各翻各的
  function flip(way, kind, i) {
    for (const h of HABITS) if (h.reveal[way]?.includes(kind) && !has(s.book, h.key) && (h.who === 'both' || (h.who === 'hamster') === !!PETS[i].hamster)) s.book[h.key] = { day: s.daily.day, pet: i, at: 0 };
  }
  // 摸着的时候不提，刚说过别的话也先不提；攒了几页就一起说。界面正忙就返回 false，过会儿再来
  function turned() {
    const t = clock(), list = HABITS.filter((h) => s.book[h.key]?.at === 0);
    if (!list.length || sitting || s.guide < 2 || abs(t - rubbedAt) < HUSH || abs(t - saidAt) < HUSH || abs(t - movedIn) < 20e3 || abs(t - pageAt) < SPACE) return;
    const n = list.length, h = list[n - 1];
    if (onPage({ keys: list.map((q) => q.key), key: h.key, title: h.title, count: n, text: n > 1 ? BOOK.many.replace('{n}', n) : BOOK.one.replace('{t}', h.title), button: BOOK.look }) === false) return;
    for (const q of list) s.book[q.key].at = 1; pageAt = t; change();
  }
  const fill = (t) => t.replace('{males}', () => { const a = [2, 6].filter(come); return `咱家${join(a)}是绝育过的公鼠，其余都是母鼠。`; })
    .replace('{hams}', () => { const a = arrived().filter((i) => PETS[i].hamster); return a.length > 1 ? `所以${a.map(name).join('、')}各住各的，也不跟大鼠住。` : a.length ? `所以${name(a[0])}自己住一间，也不跟大鼠住。` : '也不能跟大鼠住。'; });
  function book() {
    const pages = HABITS.map((h) => {
      const q = s.book[h.key], base = { key: h.key, who: h.who, open: !!q };
      return q ? { ...base, title: h.title, text: h.text, when: h.when, day: q.day, pet: q.pet, by: name(q.pet), fresh: q.at < 2, later: false }
        : { ...base, title: '', text: '', when: h.when, day: '', pet: null, by: '', fresh: false, later: h.who === 'hamster' && !arrived().some((i) => PETS[i].hamster) };
    });
    return {
      words: BOOK, open: pages.filter((h) => h.open).length, total: pages.length, fresh: pages.filter((h) => h.fresh).length,
      pets: PETS.map((p, i) => {
        if (!come(i)) return { i, here: false, text: BOOK.gone };
        const g = s.pets[i].weighed, f = FACTS[i];
        return { i, here: true, name: p.name, type: p.type, home: p.home, solo: !!p.hamster, trait: p.trait, cue: p.cue, spot: f.spot, facts: f.text.map((t) => (Array.isArray(t) ? t[come(t[0]) ? 1 : 2] : t)), likes: likes(i), bond: bond(i), grams: g, weight: g ? `${g} 克` : BOOK.unweighed };
      }),
      habits: pages, care: CARE.map((c) => ({ key: c.key, title: c.title, text: c.text.map(fill), game: c.game || '' })), sources: SOURCES.map((q, i) => ({ n: i + 1, ...cite(q), note: q.note })),
    };
  }

  // —— 时间 ——
  function settle() {
    const t = clock();
    if (!s.seen || t < s.seen) s.seen = t; // 头一回，或者钟被往回拨了：从现在重新算
    const gone = t - s.seen;
    if (gone > 0) {
      for (const h of opened()) { const c = s.homes[h.key]; for (const k in LASTS) c[k] = min(c[k], max(FLOOR[k], c[k] - gone / (LASTS[k] * HOUR))); }
      if (gone > 5 * MINUTE) away = max(away, gone);
      if (gone > HOUR) for (const h of opened()) if (h.solo) whileAway(s.hoard[h.key], gone / HOUR, random); // 你不在，它照样往家搬
      s.seen = t;
    }
    if (s.daily.day !== dayOf(t)) newDay(dayOf(t));
  }
  function newDay(day) {
    if (s.daily.day && !isNew()) walk(BACK); // 每天头一回来。只开过网页、还没进过窝的不算
    // 昨天做完忘了收的，直接放进罐子
    const left = s.daily.tasks.reduce((n, q) => (has(T, q.kind) && !q.taken && q.have >= (T[q.kind].need || 1) ? n + REWARD[T[q.kind].cat] : n), 0);
    if (left) { earn(left); onNotice(`上回忘收的 ${left} 颗瓜子，帮你放进罐子里了。`); }
    s.daily = { day, gifts: 0, did: {}, prev: s.daily.tasks.map((q) => q.kind), tasks: s.daily.tasks.filter((q) => has(T, q.kind) && !q.taken && q.have > 0 && q.have < (T[q.kind].need || 1)) }; // 做到一半的留着，明天接着做
    for (const p of s.pets) p.used = {};
    fillTasks(); change();
  }

  // —— 脚印和新来的 ——
  // 脚印只涨不减，不花瓜子
  function walk(n) { s.steps = min(1e9, s.steps + n); }
  function paw(kind, group = kind) {
    const [n, most] = PAWS[group], had = s.daily.did[kind] || 0; if (had >= most) return;
    s.daily.did[kind] = had + 1; walk(n);
  }
  // 下一位是谁。同时只有一位；够了就一直等着，点开才算到
  function next() {
    const k = ORDER.findIndex((i) => !come(i)); if (k < 0) return null;
    const need = GATES[k], ready = s.steps >= need, progress = ready ? 1 : clamp((s.steps - s.since) / max(1, need - s.since));
    return { i: ORDER[k], have: min(s.steps, need), need, ready, progress, label: PARCEL.label, text: ready ? PARCEL.ready : progress > 0.7 ? PARCEL.near : PARCEL.wait };
  }
  // 手停下来了才提，一位只提一回
  function announce() {
    const q = next(), t = clock(); if (!q && !s.adopt && adoption() && built() >= room() && !sitting && abs(t - rubbedAt) > 6000 && abs(t - movedIn) > 40e3 && abs(t - saidAt) > HUSH) { s.adopt = true; change(); onNotice(OWN_SAY.notice); return; } if (!q?.ready || (s.seenNew >> q.i) & 1 || sitting || abs(t - rubbedAt) < 2500 || abs(t - movedIn) < 15e3) return;
    s.seenNew |= 1 << q.i; change(); onNotice(PARCEL.notice); onParcel(q.i);
  }
  // 新来的那张卡片上写的
  function newCard(i) {
    const h = homeOf(PETS[i].home), solo = !!h.solo, [kind, line] = ARRIVE[i];
    return { i, home: h.key, solo, name: name(i), kind, text: line, note: solo ? PARCEL.solo.replace('{home}', h.name) : PARCEL.rats };
  }
  // 到了、还没来得及介绍的：纸箱开到一半就关了页面，下回进来补上
  const unmet = () => PETS.map((_, i) => i).filter((i) => come(i) && (s.intro >> i) & 1 && !(s.pats >> i & 1)).map(newCard);
  function introduced(i) { if ((s.intro >> i) & 1) { s.intro &= ~(1 << i); change(); } }
  function welcome() {
    settle(); const q = next(); if (!q?.ready) return null;
    const { i } = q, r = newCard(i);
    s.here |= 1 << i; s.intro |= 1 << i; s.seenNew |= 1 << i; s.since = min(s.steps, q.need); movedIn = clock();
    if (r.solo) s.homes[r.home] = { food: 1, water: 1, clean: 1 };
    write({ id: `new:${i}`, text: `${r.name}坐着小纸箱来了，是只${r.kind}。${r.text}`, pets: [i] }, 'must'); change();
    return r;
  }
  // 全部清掉重来，只留声音、曲子和白天夜晚的设置。同一个对象里换内容，界面手里的 state 不会断
  function restart() {
    const { mute, music, tune, night, auto } = s, { mode } = s.film;
    sitting = null; wants.clear(); for (const k in handed) delete handed[k];
    Object.assign(s, readSave(null), { mute, music, tune, night, auto }); enroll(s.own); s.film.mode = mode;
    newcomer = true; upgraded = false; said = ''; away = 0; lastLine = rubbedAt = movedIn = saidAt = pageAt = -1e15;
    early.clear(); waited = 0; settle(); fillTasks(); goals.reset(); change(); return true;
  }

  // —— 吃了多少 ——
  // 一样东西几克。大鼠吃得多，小仓鼠一口就是一口
  const GRAMS = { seed: 0.4, corn: 0.5, berry: 1.5, apple: 1.6, yogurt: 1.2, pea: 0.4, broccoli: 0.5 };
  const minute = () => { const d = new Date(clock()); return d.getHours() * 60 + d.getMinutes(); };
  // 肚子里有多满，0..1；一个来钟头消下去
  function belly(i) { const u = s.pets[i]?.used; return u?.belly ? clamp(u.belly - max(0, minute() - (u.bellyAt || 0)) / 75) : 0; }
  function eat(i, f) {
    const u = s.pets[i].used, g = GRAMS[f] || 0.4, kg = WEIGHTS[i];
    u.belly = max(0.01, clamp(belly(i) + (kg < 200 ? 0.16 : 0.08) + g * (kg < 200 ? 0.08 : 0.07))); u.bellyAt = minute();
    u.ate = min(kg * 0.018, (u.ate || 0) + (kg < 60 ? g * 0.4 : g)); // 当天吃进去的，称的时候算在里头
  }

  // —— 再接一只 ——
  // 差什么说什么；do 是界面能带着去的那一步
  function adoption() {
    if (s.here !== ALL_PETS) return null;
    const k = s.own.length, n = residents('rats').length, price = PRICE[k] ?? 0, need = [];
    if (k >= OWN_MAX) return { full: true, ok: false, left: 0, price: 0, need, text: OWN_SAY.full };
    const beds = (keys) => keys.reduce((m, q) => m + FURNITURE[q].sleep, 0), have = bedsIn('rats'), want = Math.ceil((n + 1) * 0.55), up = beds(stowed().map((p) => p.key));
    if (built() < room()) need.push({ key: 'floors', do: 'home', text: OWN_SAY.floors });
    if (have < want) need.push(have + up >= want ? { key: 'beds', do: 'unfold', text: OWN_SAY.unfold.replace('{n}', up) } : { key: 'beds', do: 'arrange', text: OWN_SAY.beds.replace('{have}', have).replace('{n}', want - have) });
    if (s.seeds < price) need.push({ key: 'seeds', do: '', text: OWN_SAY.seeds.replace('{n}', price - s.seeds) });
    return { full: false, ok: !need.length, left: OWN_MAX - k, price, need, beds: have, want, text: '' };
  }
  // 扣瓜子和到家是同一下：都改完了才存，存档是一整条，要么都在要么都不在
  function adopt(spec) {
    const no = (why) => ({ ok: false, why }), q = spec && typeof spec === 'object' ? spec : {};
    if (stale()) return no(OWN_SAY.stale);
    settle(); const a = adoption(); if (!a) return no(OWN_SAY.early); if (!a.ok) return no(a.need[0]?.text || a.text);
    const c = checkName(q.name); if (!c.ok) return no(c.why);
    if (!Object.entries(TRAITS).every(([f, t]) => listed(t, q[f]))) return no(OWN_SAY.pick);
    const spot = any(Object.keys(SPOTS).filter((k) => !s.own.some((o) => o.spot === k))); // 喜欢被摸哪儿，几只不一样，得自己摸出来
    const i = CORE + s.own.length;
    s.seeds -= a.price; s.own.push({ name: c.name, coat: q.coat, ear: q.ear, fur: q.fur, mood: q.mood, spot, day: s.daily.day });
    s.pets[i] = { xp: 0, used: {}, counts: {}, gift: '', weighed: 0 }; s.intro |= 1 << i; s.adopt = true; enroll(s.own); movedIn = clock();
    const r = newCard(i); write({ id: `new:${i}`, text: `${r.name}坐着小纸箱来了，是只${r.kind}。${r.text}`, pets: [i] }, 'must'); change();
    return { ok: true, why: '', cost: a.price, ...r };
  }
  function rename(i, name) {
    if (!Number.isInteger(i) || i < CORE || !s.own[i - CORE]) return { ok: false, why: OWN_SAY.fixed };
    const c = checkName(name, i); if (c.ok) { s.own[i - CORE].name = c.name; enroll(s.own); change(); } return c;
  }
  const suggest = (n = 4) => { const a = NAMES.filter((t) => !nameTaken(t)), out = []; while (a.length && out.length < n) out.push(...a.splice(floor(random() * a.length), 1)); return out; };

  // —— 照顾 ——
  // 给小窝用的可变对象：它照常减，这里只按比例记一点
  const cares = {};
  for (const h of HOMES) {
    const o = {};
    for (const k in LASTS) Object.defineProperty(o, k, {
      enumerable: true, get: () => s.homes[h.key][k],
      set(v) { const c = s.homes[h.key]; if (Number.isFinite(v)) c[k] = v < c[k] ? min(c[k], max(FLOOR[k], c[k] - (c[k] - v) * BITE)) : min(1, v); },
    });
    cares[h.key] = o;
  }
  function tend(key, what) {
    const h = openHome(key); if (!h || !has(LASTS, what)) return false;
    settle();
    const c = s.homes[key], was = c[what]; c[what] = 1; if (what === 'clean') freshen(s.hoard[key]);
    if (was < 0.8) for (const i of residents(key)) bondUp(i, 'care', (0.8 - was) * 2);
    if (was < 0.97) paw(what);
    progress(what, { home: key }); guide(what === 'food' ? 'refill' : ''); change();
    return true;
  }

  // —— 亲密度 ——
  function bondUp(i, from, raw) {
    if (!come(i) || !(raw > 0)) return;
    raw *= MORE[from] || 1;
    const p = s.pets[i], before = level(i), u = p.used[from] || 0, cap = CAPS[from];
    p.xp += cap ? curve(u + raw, cap) - curve(u, cap) : raw; p.used[from] = min(1e5, u + raw);
    for (let l = before + 1; l <= level(i); l++) { onNotice(LEVELS[l].replace('{a}', name(i)), null, l === 5 ? i : null, { kind: 'bond', pet: i }); onLevel(i, l); if (l > 1) write({ id: `lv:${l}`, text: LEVELS[l].replace('{a}', name(i)), pets: [i] }, true); }
  }
  function count(i, what, n = 1) {
    const p = s.pets[i], open = known(i); p.counts[what] = min(1e9, (p.counts[what] || 0) + n);
    const fresh = known(i).find((l) => !open.some((q) => q === l)); if (fresh) onNotice(`${name(i)}的喜好，记下一条：${fresh[2]}。`, null, null, { kind: 'like', pet: i });
  }
  const isKnown = (i, [what, n]) => (what === 'lv' ? level(i) >= n : (s.pets[i].counts[what] || 0) >= n);
  const known = (i) => LIKES[i].filter((l) => l[0] !== 'lv' && isKnown(i, l));

  // —— 日记 ——
  const today = () => s.diary.filter((q) => q.day === s.daily.day);
  // sure：难得的事，写到满为止；'must'：一定要写上，满了就划掉一条平常的
  const RARE = /^(lv|secret|gift|close|finale|new|print)\b/;
  function write({ id, text, pets }, sure) {
    if (sure === 'must' && today().length >= DIARY_MAX && !today().some((q) => q.text === text)) { const plain = (re) => s.diary.findIndex((q) => q.day === s.daily.day && !re.test(q.id)); let k = plain(RARE); if (k < 0) k = plain(/^(finale|new)\b/); if (k >= 0) s.diary.splice(k, 1); }
    const mine = today();
    if (mine.length >= (sure ? DIARY_MAX : DIARY_MAX - 2) || mine.some((q) => q.text === text)) return false;
    const d = new Date(clock()), entry = { day: s.daily.day, time: `${two(d.getHours())}:${two(d.getMinutes())}`, text, pets: [...new Set(pets)], id };
    s.diary = trimDiary([...s.diary, entry]); onDiary(entry); return true;
  }
  function jot(kind, i, { b, all, food, where, g, how } = {}, sure) {
    const mine = today(), t = clock(), n = mine.length;
    if (!sure) {
      // 越写越稀：短短来一趟能有几条，待一晚上也不至于十分钟写满
      if (t - lastLine < min(n * 30, 270) * 1000 && t >= lastLine) return;
      if (random() > (WEIGHTY[kind.split('.')[0]] ?? 1)) return;
      if (mine.filter((q) => q.id.split(':')[0] === kind).length >= (PER_KIND[kind] || 2)) return;
      if (mine.filter((q) => q.pets[0] === i).length >= 3) return;
    }
    const hour = new Date(t).getHours(), tags = { rat: !PETS[i].hamster, ham: !!PETS[i].hamster, night: hour >= 22 || hour < 5, where: !!where, box: where === PLACES.box, b: b !== undefined, many: all?.length > 2 }; for (const h of how || []) tags[h] = true; // 这一场真演过的，才写进日记
    // 地上没铺垫料的家，不写沾着木屑、铲起垫料的那几句
    const bare = !strewn(PETS[i].home), usable = (set, tag) => (set || []).map((l, k) => ({ id: `${kind}:${tag}${k}`, when: Array.isArray(l) ? l[0].split(' ') : [], text: Array.isArray(l) ? l[1] : l }))
      .filter((l) => l.when.every((w) => tags[w]) && (!l.text.includes('{b}') || b !== undefined) && (!l.text.includes('{food}') || food) && (!l.text.includes('{where}') || where) && (!l.text.includes('{list}') || all) && !(bare && /垫料|木屑|刨花/.test(l.text)));
    const own = usable(OWN[i][kind], `p${i}.`), lots = usable(LINES[kind], 'g');
    // 先用今天没用过的模板，再挑这个月写得最少、最久没写的
    const used = new Set(mine.map((q) => q.id)), last = {}; s.diary.forEach((q, k) => (last[q.id] = k + 1));
    let pool = [own, lots]; if (random() < 0.35) pool.reverse();
    pool = pool.map((p) => p.filter((l) => !used.has(l.id))).filter((p) => p.length);
    if (!pool.length) return;
    // 专属的刚写过，就先让给通用的
    const age = (l) => last[l.id] || 0, best = pool.map((p) => p.map((l) => ({ l, v: age(l) + random() * 4 })).sort((x, y) => x.v - y.v)[0]);
    const pick = best.length > 1 && best[0].v > best[1].v + 25 ? best[1].l : best[0].l;
    const text = pick.text.replaceAll('{a}', name(i)).replaceAll('{b}', b !== undefined ? name(b) : '').replaceAll('{food}', food || '').replaceAll('{where}', where || '').replaceAll('{g}', g).replaceAll('{list}', all ? join(all) : '');
    if (write({ id: pick.id, text, pets: all || (b !== undefined && text.includes(name(b)) ? [i, b] : [i]) }, sure)) lastLine = t;
  }
  const join = (a) => (a.length < 2 ? a.map(name).join('') : a.slice(0, -1).map(name).join('、') + '和' + name(a[a.length - 1]));
  // 招牌动作（sim/nature.js）：看见几回记在 counts 的 sign:键 里。头一回写进日记，一天最多两条，写不下就留到下一回；看见三回，它那一页也添一句
  function signed(i, key) {
    if (!signsOf(PETS[i], i).includes(key)) return null; const c = s.pets[i].counts, k = `sign:${key}`, n = (c[k] = min(1e9, (c[k] || 0) + 1));
    if (!c[`noted:${key}`] && today().filter((q) => q.id.startsWith('sign:')).length < 2 && write({ id: k, text: SIGNS[key].say.replaceAll('{a}', name(i)), pets: [i] }, true)) c[`noted:${key}`] = 1;
    change(); return { sign: key, n };
  }
  // 某一只的两个招牌动作：看见过几回、那一页上写的话
  const SIGN_NEEDS = { sprint: 'wheel', sandroll: 'sand' }; // 缺了这件就做不出来的，小事里不提
  const signs = (i) => (isPet(i) ? signsOf(PETS[i], i).map((key) => { const n = s.pets[i].counts[`sign:${key}`] || 0; return { key, n, known: n >= 3, text: SIGNS[key].page }; }) : []);
  // 熟了才有的段子：每条一辈子写一次，隔天才写下一条
  function secret(i) {
    const p = s.pets[i], l = level(i);
    CLOSE[i].forEach(([lv, text], k) => {
      const key = `secret${k}`; if (l < lv || p.counts[key] || today().some((q) => q.id.startsWith('secret') && q.pets[0] === i)) return;
      if (write({ id: `secret:${k}`, text, pets: [i] }, true)) p.counts[key] = 1;
    });
  }

  // —— 小收藏 ——
  // 熟一级，隔得短一点。手头没有新东西可送了，就再隔久些
  const gap = (i) => ([0, 0, 0, 3, 2, 1][level(i)] || -9) + (GIFTS.some((g) => g.from.includes(i) && !s.gifts[g.key]) ? 0 : 5);
  const handed = {}; // 这次开着的时候，谁刚送了什么
  const wants = new Set(); // 谁想送东西了。东西要在窝里叼着走过来放下，不在这儿凭空给
  const daysSince = (day) => (day ? round((Date.parse(s.daily.day) - Date.parse(day)) / 864e5) : 99);
  const mayGive = (i) => come(i) && gap(i) > 0 && s.daily.gifts < 2 && abs(daysSince(s.pets[i].gift)) >= gap(i);
  function pickGift(i) {
    const all = GIFTS.filter((g) => g.from.includes(i)), fresh = all.filter((g) => !s.gifts[g.key]);
    return any(fresh.length ? fresh : all);
  }
  function give(i, want, quiet) {
    if (!mayGive(i)) return null;
    const g = GIFTS.find((q) => q.key === want && q.from.includes(i)) || pickGift(i), first = !s.gifts[g.key];
    const mine = (s.gifts[g.key] ||= { n: 0, pet: i, day: s.daily.day }); mine.n = min(9999, mine.n + 1);
    s.pets[i].gift = s.daily.day; s.daily.gifts++; earn(2);
    write({ id: `gift:${g.key}`, text: first ? `${name(i)}叼来${g.name}，放在你手边。${g.text}` : any(AGAIN).replace('{a}', name(i)).replace('{gift}', g.name).replace('{n}', mine.n), pets: [i] }, true);
    wants.delete(i);
    const out = (handed[i] = { key: g.key, name: g.name, text: g.text, pet: i, first, day: s.daily.day });
    if (!quiet) { onNotice(`${name(i)}给你叼来${g.name}。`, out, null, { kind: 'gift', pet: i }); onGift(out); }
    return out;
  }

  // —— 今天的小事 ——
  const near = (q) => (q.pet !== null ? PETS[q.pet].home : q.home);
  function possible(q) {
    const d = has(T, q.kind) && T[q.kind]; if (!d || (q.pet !== null && !come(q.pet))) return false;
    const h = openHome(near(q)); if (!h) return false;
    const wants = { rats: q.pet === null && q.home === 'rats', home: q.pet === null, solo: q.pet !== null && h.solo, rat: q.pet !== null && !h.solo, any: q.pet !== null };
    if (!wants[d.at]) return false;
    if (d.lv && !(d.at === 'rats' ? residents(h.key).some((i) => level(i) >= d.lv) : level(q.pet) >= d.lv)) return false;
    return !d.has || d.has.some((k) => countIn(h.key, k));
  }
  function fillTasks(skip) {
    const keep = {};
    // 做到一半家具被收走了就换一件；做完的留着
    for (const q of s.daily.tasks) { const d = has(T, q.kind) && T[q.kind]; if (d && (q.pet === null || come(q.pet)) && (!q.home || openHome(q.home)) && !keep[d.cat] && (q.taken || q.have >= (d.need || 1) || possible(q))) keep[d.cat] = q; }
    const out = [];
    for (const cat of ['care', 'play', 'watch']) {
      if (keep[cat]) { out.push(keep[cat]); continue; }
      const c = [];
      for (const [kind, d] of Object.entries(T)) if (d.cat === cat && kind !== skip) {
        const base = { kind, home: null, pet: null, have: 0, taken: false };
        const list = d.at === 'rats' ? [{ ...base, home: 'rats' }] : d.at === 'home' ? opened().map((h) => ({ ...base, home: h.key })) : arrived().map((pet) => ({ ...base, pet }));
        const ok = list.filter((q) => possible(q) && (!d.if || d.if(s.homes[near(q)])));
        for (const q of ok) {
          // 粮水先给最缺的那家；最近没怎么理的鼠多轮到一点
          let w = (d.w || 1) / ok.length; if (kind in LASTS) w = (1.05 - s.homes[q.home][kind]) * 1.2;
          if (q.pet !== null) w *= 1.5 - level(q.pet) * 0.15;
          c.push([q, w * (s.daily.prev.includes(kind) ? 0.15 : 1)]);
        }
      }
      let r = random() * c.reduce((n, q) => n + q[1], 0), hit = c[0]; for (const q of c) if ((r -= q[1]) < 0) { hit = q; break; }
      out.push(hit[0]);
    }
    const same = out.length === s.daily.tasks.length && out.every((q, k) => q === s.daily.tasks[k]); s.daily.tasks = out; return !same;
  }
  function progress(kind, { home, pet, n = 1 } = {}) {
    for (const q of s.daily.tasks) {
      const d = T[q.kind], on = d.on || ON[q.kind] || q.kind, need = d.need || 1;
      if (on !== kind || q.have >= need || (q.pet !== null ? q.pet !== pet : q.home !== home)) continue;
      q.have = min(need, q.have + n); if (q.have < need) continue;
      paw('task'); const more = goals.did(q.pet ?? pet), tail = q.pet === null ? goals.who(q, pet, need) : more; onNotice(`“${say(q)}”，做到了。${tail}`, null, null, { kind: 'task', pet: q.pet ?? pet ?? homeOf(q.home).pets.find(come), id: d.cat, ok: () => !q.taken && s.daily.tasks.includes(q) });
    }
  }
  const say = (q) => TASKS[q.kind === 'clean' && !strewn(q.home) ? 'sweep' : q.kind].replace('{home}', q.home ? homeOf(q.home).name : '').replace('{a}', q.pet !== null ? name(q.pet) : '');

  // —— 引导 ——
  // 开头两件按顺序。别的用到再说：界面报一声“这会儿有鼠来讨吃的”，这里答该不该讲。讲过、自己做过都算完
  const TIP_GAP = 45e3; let tipAt = -1e15, tip = null;
  const over = () => { if (s.guide === 2 && TIPS.every((k) => s.tips[k])) s.guide = 99; };
  const early = new Set(), WAITED = 180; let waited = 0; // 头两件：先做了后一件也算；一直不理，过几分钟就不提了
  const onward = () => { do { s.guide++; waited = 0; } while (s.guide < 2 && early.has(GUIDE[s.guide][0])); if (s.guide === 2) { tipAt = clock(); over(); } };
  function guide(done) {
    early.add(done); if (s.guide < 2 && GUIDE[s.guide][0] === done) onward();
    if (!TIPS.includes(done)) return;
    if (tip === done) { tip = null; tipAt = clock(); }
    if (!s.tips[done] && s.guide < 99) { s.tips[done] = true; over(); }
  }
  function cue(id) {
    const t = clock(); if (s.guide !== 2 || !TIPS.includes(id) || s.tips[id] || tip || sitting || abs(t - tipAt) < TIP_GAP || abs(t - saidAt) < HUSH) return null;
    if (id === 'task' && !s.daily.tasks.some((q) => has(T, q.kind) && !q.taken && q.have >= (T[q.kind].need || 1))) return null;
    if (id === 'shop' && !shop('rats').some((q) => q.kind === 'furniture' && q.cost && !q.owned && !q.locked && !q.full && q.cost <= s.seeds)) return null;
    if (id === 'floors' && shown() < 2) return null;
    s.tips[id] = true; tip = id; over(); change(); return id;
  }

  // —— 十二只都摸过 ——
  // 不管是在窝里还是抱出来摸到的，凑齐就记下来，等界面找机会说
  function met(i) { s.pats |= 1 << i; if ((s.pats & ALL_PETS) === ALL_PETS && s.here === ALL_PETS && !s.finale) s.finale = 1; }
  if ((s.pats & ALL_PETS) === ALL_PETS && !s.finale) s.finale = 1; // 以前凑齐了却没看到那句话的，补上

  // —— 抱到跟前摸 ——
  // 一回一回地算：手停了八秒、换了一只、放回窝里，就算摸完一回，写进日记
  let sitting = null;
  function sit(i) { if (sitting?.i !== i) { rise(); sitting = { i, sec: 0, fav: 0, brux: 0, at: clock() }; } sitting.at = clock(); return sitting; }
  const lasted = (sec) => (sec < 22 ? '十几秒' : sec < 48 ? '半分钟' : sec < 80 ? '一分钟' : sec < 140 ? '两分钟' : sec < 600 ? `${round(sec / 60)} 分钟` : '好久');
  function rise() {
    const q = sitting; sitting = null; if (!q || !q.sec) return null;
    const { i } = q, p = s.pets[i], total = (p.used.sat || 0) + q.sec, first = !p.used.sat10 && total >= 10; p.used.sat = min(1e5, total);
    if (first || (q.sec >= 20 && random() < 0.35)) {
      if (first) p.used.sat10 = 1;
      const sec = first ? total : q.sec, rat = !PETS[i].hamster, kind = q.fav >= q.sec * 0.3 ? (rat && q.brux > 1 ? 'both' : 'fav') : rat && q.brux > 1 ? 'brux' : 'plain', used = new Set(today().map((e) => e.id));
      const list = PETTING[kind].map((t, k) => ({ id: `close:${kind}${k}`, t })), fresh = list.filter((l) => !used.has(l.id)), pick = any(fresh.length ? fresh : list);
      write({ id: pick.id, text: pick.t.replaceAll('{a}', name(i)).replaceAll('{cue}', PETS[i].cue).replaceAll('{len}', lasted(sec)).replaceAll('{n}', q.brux), pets: [i] }, first ? 'must' : false);
    }
    change(); return q;
  }

  // —— 摸 ——
  function rub(i, sec, favourite) {
    rubbedAt = clock();
    met(i); s.rubbed |= 1 << i; s.remainder += sec;
    const k = floor((s.remainder + 1e-9) / 5);
    if (k > 0) { s.remainder = max(0, s.remainder - k * 5); earn(k); walk(k); }
    bondUp(i, 'stroke', (sec / 5) * (favourite ? 1.4 : 1)); count(i, 'rub', sec); if (favourite) count(i, 'fav', sec);
    progress('stroke', { pet: i, home: PETS[i].home, n: sec }); if (favourite) progress('favourite', { pet: i, home: PETS[i].home, n: sec }); goals.see('stroke', i, { n: sec }); if (favourite) goals.see('favourite', i, { n: sec });
    return k;
  }
  // 平时在一起的时候，熟的鼠会送东西、会有专属的段子
  function warm(i) { if (level(i) >= 3) { secret(i); if (!wants.has(i) && mayGive(i) && random() < 0.25) { wants.add(i); return true; } } return false; }

  // —— 小窝里真的发生了什么 ——
  function event(kind, data) {
    if (typeof kind !== 'string') return null;
    const d = data && typeof data === 'object' ? data : {}, i = d.pet;
    if (!come(i)) return null;
    settle();
    const home = PETS[i].home, others = (Array.isArray(d.with) ? d.with : isPet(d.with) ? [d.with] : []).filter((j) => come(j) && j !== i && PETS[j].home === home);
    const b = others[0], all = [...new Set([i, ...others])], where = typeof d.item === 'string' && has(PLACES, d.item) ? PLACES[d.item] : undefined;
    const foodKey = typeof d.food === 'string' && has(FOODS, d.food) ? d.food : null, food = foodKey ? FOODS[foodKey] : undefined;
    let out = null;
    switch (kind) {
      case 'petted': {
        const sec = clamp(Number(d.sec) || 0, 0, 180); if (!sec) return null;
        out = rub(i, sec, !!d.favourite); if (sec >= 2) guide('touch'); if (sec >= 4) jot('petted', i); warm(i); break;
      }
      case 'treat':
        count(i, 'treat'); eat(i, foodKey); if (foodKey) count(i, foodKey); bondUp(i, 'feed', foodKey === FAVOURITE[i] ? 2.6 : 2); paw('treat', 'nest'); progress('treat', { pet: i, home });
        jot('treat', i, { food: food || '零食' }); guide('treat'); warm(i); break;
      case 'steal': if (b === undefined) return null; count(i, 'steal'); bondUp(i, 'feed', 1); jot('steal', i, { b, food: food || '零食' }); break;
      case 'toy': bondUp(i, 'play', 1.6); paw('toy', 'nest'); progress('toy', { pet: i, home }); jot('toy', i); break;
      case 'carry': // 托起来：送到家具跟前的算多一点
        count(i, 'carry'); bondUp(i, 'carry', where || d.item ? 1 : 0.4); if (d.item) paw('carry', 'nest'); jot('carry', i, { where }); break;
      case 'gift': // 今天已经送过就还是那一件，不重复算
        out = give(i, typeof d.gift === 'string' ? d.gift : d.gift?.key) || (handed[i]?.day === s.daily.day ? handed[i] : null); break;
      case 'groom': case 'play': case 'chase': case 'greet':
        if (b === undefined || PETS[i].hamster) return null;
        if (kind === 'groom') count(i, 'groom'); progress(kind, { pet: i, home }); jot(kind, i, { b, how: d.how }); break;
      case 'huddle':
        if (b === undefined || PETS[i].hamster) return null;
        for (const j of all) count(j, 'huddle'); progress(kind, { pet: i, home }); jot(kind, i, { all, b }); break;
      case 'lookout': case 'hammock': count(i, 'climb'); // 接着往下
      case 'eat': case 'drink': case 'wheel': case 'sleep': case 'wake': case 'dig': case 'hoard': case 'nest': case 'peas': case 'bath': case 'hide': case 'tunnel': case 'chew': case 'cool': case 'cross': case 'forage': case 'smell': case 'lounge': case 'bask':
        count(i, kind); progress(kind, { pet: i, home }); jot(LINES[`${kind}.${d.item}`] ? `${kind}.${d.item}` : kind, i, { b, where, food }); break; // 侧屋里那几件有自己的说法
      case 'hungry': jot(kind, i); change(); return null; // 碗空着，闻了闻又抬头看你
      case 'stash': if (PETS[i].hamster) return null; count(i, kind); jot(kind, i, { food: food || '零食' }); break; // 大鼠往窝里藏零食
      case 'drive': // 开了一趟小木车；你带过路的算多一点
        if (PETS[i].hamster) return null; count(i, 'drive'); bondUp(i, 'play', d.led ? 1.6 : 0.6); if (d.led) paw('drive', 'nest'); progress('drive', { pet: i, home }); jot(d.led ? 'led' : 'drive', i, { how: d.how }, !!d.led && !today().some((q) => q.pets[0] === i && q.id.startsWith('led:'))); warm(i); break; // 你带着开的，每只每天头一趟一定记上
      case 'selfie': if (PETS[i].hamster || !has(KIND, d.how)) return null; count(i, kind); progress(kind, { pet: i, home }); jot(KIND[d.how], i); break; // 自己按了小相机，拍成什么样写什么样
      case 'sign': out = signed(i, d.sign); if (!out) return null; break; // 招牌动作
      default: return null;
    }
    if (kind !== 'petted') goals.see(kind, i, { food: foodKey, item: kind === 'sign' ? d.sign : d.item });
    if (kind !== 'petted' || Number(d.sec) >= 4) flip('home', kind, i);
    change(); return out;
  }

  // 抱在跟前这一阵，谁高兴了多少。窝里的那只这会儿不在画面上，回头加给它
  const glad = {}, gladden = (i, by) => { glad[i] = (glad[i] || 0) + by; };
  // idle：挠痒痒那一段里没人挠，它自己蹦了两下
  function closeAct(i, kind, { idle } = {}) {
    if (!come(i) || typeof kind !== 'string') return;
    settle(); met(i);
    const home = PETS[i].home, f = has(TREAT_OF, kind) ? TREAT_OF[kind] : null;
    if (f) { count(i, 'treat'); eat(i, f); count(i, f); bondUp(i, 'feed', f === FAVOURITE[i] ? 2.6 : 2); progress('treat', { pet: i, home }); jot('treat', i, { food: FOODS[f] }); }
    else if (['wave', 'peek', 'tickle', 'stand'].includes(kind)) { if (kind === 'tickle' && PETS[i].hamster) return; bondUp(i, 'play', idle ? 0.5 : 1.6); if (!idle) { progress(kind, { pet: i, home }); jot(kind, i); } }
    else if (kind === 'sleep') { bondUp(i, 'play', 1); jot('hush', i); }
    else if (kind === 'wash') bondUp(i, 'play', 1);
    else if (kind !== 'scale') return; // 称重由 weigh 记
    if (kind !== 'scale' && !idle) { flip('close', kind, i); goals.see(f ? 'treat' : kind, i, { food: f }); }
    if (kind !== 'scale') { paw(`act:${kind}`, 'act'); gladden(i, idle ? JOY.act / 4 : JOY.act); }
    if (kind !== 'scale' && warm(i)) onNotice(any(WISH).replace('{a}', name(i)));
    change();
  }

  function weigh(i) {
    if (!come(i)) return null;
    settle();
    // 一天里上下浮动一点点，同一天前后只差一口饭
    const base = WEIGHTS[i], p = s.pets[i], seed = [...s.daily.day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, i * 97 + 7) * 7919 % 9973 / 9973;
    const g = round(base * (0.985 + 0.024 * seed) + (p.used.ate || 0)), was = p.weighed, d = abs(g - was), fed = g > was && (p.used.ate || 0) - (p.used.scaled || 0) >= 0.4 && has(p.used, 'scaled');
    const line = !was ? any(SCALE.first) : any(d === 0 ? SCALE.same : fed ? SCALE.fed : g > was ? SCALE.up : SCALE.down).replace('{d}', d);
    p.weighed = g; p.used.scaled = (p.used.ate || 0) + 0.001; paw('act:scale', 'act'); flip('close', 'scale', i); progress('weigh', { pet: i, home: PETS[i].home }); jot('scale', i, { g }); change();
    return { g, was, text: `${line}${random() < 0.5 || !was ? SCALE.own[i] : ''}` };
  }

  // —— 舒适度 ——
  function comfort(key) {
    const h = openHome(key); if (!h) return null;
    settle();
    const n = residents(key).length, c = s.homes[key], solo = h.solo, keys = keysIn(key), tag = (t) => keys.some((k) => FURNITURE[k].tags.includes(t)) || extra(key).some((q) => q.tags.includes(t)), rows = [];
    const put = (w, got, note, lack = '') => rows.push({ w, got: clamp(got), note, lack });
    // 过半就算够，不用天天盯着加到顶
    put(14, c.food / 0.5, c.food < 0.15 ? NOTES.food : NOTES.foodlow); put(14, c.water / 0.5, c.water < 0.2 ? NOTES.water : NOTES.waterlow); put(12, c.clean / 0.5, strewn(key) ? (c.clean < 0.3 ? NOTES.clean : NOTES.cleanlow) : c.clean < 0.3 ? NOTES.sweep : NOTES.sweeplow);
    const beds = bedsIn(key), want = solo ? 1 : Math.ceil(n * 0.55); // 大鼠爱挤着睡，九只有五个软和的睡位就够它们叠了，五只三个
    put(14, beds / want, solo ? NOTES.sleepSolo : !beds ? NOTES.sleepNone : NOTES.sleepMany.replace('{n}', n).replace('{have}', beds), 'sleep');
    put(9, +tag('hide'), solo ? NOTES.hidesolo : NOTES.hide, 'hide'); put(8, +tag('run'), NOTES.run, 'run');
    if (solo) put(9, +tag('bath'), NOTES.bath, 'bath'); else put(9, +tag('climb'), NOTES.climb, 'climb');
    put(8, +tag('dig'), solo ? NOTES.digsolo : strewn(key) ? NOTES.dig : NOTES.digbare, 'dig'); put(7, +tag('chew'), solo ? NOTES.chewsolo : NOTES.chew, 'chew'); put(5, +tag('forage'), solo ? NOTES.foragesolo : NOTES.forage, 'forage');
    const total = rows.reduce((n, r) => n + r.w, 0), score = round((100 * rows.reduce((n, r) => n + r.w * r.got, 0)) / total);
    const notes = rows.filter((r) => r.got < 0.999).sort((a, b) => b.w * (1 - b.got) - a.w * (1 - a.got)).slice(0, 3).map((r) => r.note);
    if (notes.length < 3 && !solo && keys.includes('house') && !(laid(key) || []).some((p) => p.nest)) notes.push(NOTES.nest);
    // 照看里那行话说的：最缺哪样家具，先说现在就摆得上的。fix：摆哪一件能补上，还没有就是空的
    const short = rows.filter((r) => r.lack && r.got < 0.999).sort((a, b) => b.w * (1 - b.got) - a.w * (1 - a.got)).map((r) => r.lack), goods = short.length ? shop(key).filter((g) => g.kind === 'furniture' && !g.locked && !g.full) : [];
    const fixes = (l) => goods.filter((g) => (l === 'sleep' ? FURNITURE[g.key].sleep > 0 : g.tags.includes(l))).sort((a, b) => !!b.stock - !!a.stock || a.cost - b.cost)[0]?.key || '';
    const lack = short.find(fixes) || (notes.includes(NOTES.nest) ? 'nest' : short[0] || ''), fix = fixes(lack);
    return { score, lack, fix, notes: notes.length ? notes : [NOTES.fine[[...s.daily.day + key].reduce((n, q) => n + q.charCodeAt(0), 0) % NOTES.fine.length]] };
  }

  // —— 买东西 ——
  const lockText = (lv, where) => (where === 'rats' ? `等三只大鼠跟你到了“${TITLES[lv]}”` : where ? `等${name(homeOf(where).pets[0])}跟你到了“${TITLES[lv]}”` : `等有一家跟你到了“${TITLES[lv]}”`);
  // 这家住的是不是小仓鼠：甜的不给，另有两样菜
  const tiny = (h) => !!h?.solo && WEIGHTS[h.pets[0]] < 60;
  const snacksFor = (home) => { const h = homeOf(home); return tiny(h) ? [...SNACKS.filter((g) => !SWEET.includes(g.key)), ...GREENS] : SNACKS; };
  const left = (g) => (g.cost ? s.snacks[g.key] : Infinity), snackOf = (key) => [...SNACKS, ...GREENS].find((g) => g.key === key);
  function shop(home) {
    settle();
    const h = openHome(home), list = [];
    for (const g of GOODS) {
      if (h ? !fits(g, h.solo) : !opened().some((q) => fits(g, q.solo))) continue;
      const stock = s.stock[g.key] || 0, placed = h ? countAll(home, g.key) : opened().reduce((n, q) => n + countAll(q.key, g.key), 0);
      const lv = h ? homeLevel(home) : max(...opened().filter((q) => fits(g, q.solo)).map((q) => homeLevel(q.key))), full = !!h && placed >= limit(g, h), locked = !stock && lv < g.level;
      list.push({ key: g.key, kind: g.kind, name: g.name, cost: g.cost, only: g.only, tags: g.tags, locked, why: full ? '这个家已经放够了' : locked ? lockText(g.level, h && home) : stock ? '木箱里有，直接拿来摆' : '', owned: placed + stock > 0, count: placed, stock, full });
    }
    const top = topLevel();
    // unfit：这家吃不了的，货架上别摆出来
    for (const g of new Set([...snacksFor(home), ...SNACKS])) { const unfit = tiny(h) && SWEET.includes(g.key), locked = unfit || top < g.level, n = left(g); list.push({ key: g.key, kind: 'treat', name: g.name, cost: g.cost, tags: g.tags, locked, unfit, why: unfit ? '太甜了，小仓鼠不能吃' : locked ? lockText(g.level) : g.cost ? `一包 ${g.pack} 份` : '随便撒', owned: n > 0, count: n, pack: g.pack }); }
    if (!h || strewn(home)) for (const g of BEDDING) { const owned = s.bedding.owned[g.key], locked = !owned && top < g.level, use = h ? s.bedding.use[home] === g.key : false; list.push({ key: g.key, kind: 'bedding', name: g.name, cost: g.cost, tags: g.tags, tint: g.tint, locked, why: locked ? lockText(g.level) : use ? '正铺着' : '', owned, count: owned ? 1 : 0, use }); }
    for (const g of DECOR) list.push({ key: g.key, kind: 'decor', name: g.name, cost: g.cost, tags: ['closeup'], locked: false, why: '', owned: s.owned[g.key], count: s.owned[g.key] ? 1 : 0, use: s.equipped[g.key] });
    return list;
  }
  // 返回 {ok, why, cost, from}。家具买到手后由界面去摆；摆不下就 store 收回柜子，下次不再花瓜子
  // hold：还没找好摆哪儿。钱付了先算在木箱里，一起存下；摆好了再 buy 一次，从木箱里拿出来。中途关了页面、收了摊，东西都在
  function buy(key, home, hold) {
    const no = (why) => ({ ok: false, why, cost: 0 }), it = shop(home).find((q) => q.key === key), h = openHome(home);
    if (!it) return no('这个家用不上');
    if (it.kind === 'furniture') {
      if (!h) return no('先挑一个家');
      if (it.full) return no(it.why);
      if (it.stock && hold) return { ok: true, why: '', cost: 0, from: 'stock' };
      if (it.stock) { s.stock[key]--; const style = styling.unkeep(key); change(); return { ok: true, why: '', cost: 0, from: 'stock', style }; } // style：收起来时是什么款式
    }
    if (it.locked) return no(it.why);
    const price = it.kind !== 'treat' && it.kind !== 'furniture' && it.owned ? 0 : it.cost;
    if (it.kind === 'treat' && !it.cost) return no('葵花籽随便撒，不用买');
    if (s.seeds < price) return no(`还差 ${price - s.seeds} 颗瓜子`);
    s.seeds -= price; if (it.kind === 'furniture') { guide('shop'); if (hold) { s.stock[key] = min(99, (s.stock[key] || 0) + 1); styling.keep(key, ''); } }
    if (it.kind === 'treat') s.snacks[key] = min(9999, s.snacks[key] + it.pack);
    if (it.kind === 'bedding') { s.bedding.owned[key] = true; if (h) { s.bedding.use[home] = key; if (s.homes[home].clean < 1) tend(home, 'clean'); } }
    if (it.kind === 'decor') { s.owned[key] = true; styling.wearOld(key); }
    change(); return { ok: true, why: '', cost: price, from: 'new' };
  }
  function store(key, home, style) {
    const g = typeof key === 'string' && has(FURNITURE, key) ? FURNITURE[key] : null;
    // 粮碗水壶得留着；大鼠家挂了两个水壶的，可以收起一个
    if (!g || (home !== undefined && !homeOf(home)) || (g.keep && !(g.rats > 1 && home === 'rats' && countIn(home, key) > 1))) return false;
    s.stock[key] = min(99, (s.stock[key] || 0) + 1); styling.keep(key, style); change(); return true;
  }
  function setLayout(key, arr) {
    if (!openHome(key)) return false;
    if (arr !== null) {
      // 窝里只知道搭着的几层，收起来的照旧
      const kept = key === 'rats' ? stowed() : [], n = shown(), here = key === 'rats' && !wood(), { layout, saved } = (here ? checkHouse : checkLayout)(here ? s.house : key, Array.isArray(arr) && key === 'rats' ? [...arr.filter((p) => !(p?.lv >= n)), ...kept] : arr);
      if (!layout) return false; if (here) { den().layout = layout; for (const p of saved) { s.stock[p.key] = min(99, (s.stock[p.key] || 0) + 1); styling.keep(p.key, p.s); } } else s.layouts[key] = layout;
    } else { for (const p of laid(key) || []) if (FURNITURE[p.key].cost) s.stock[p.key] = min(99, s.stock[p.key] + 1); if (key === 'rats') den().layout = factory(); else s.layouts[key] = null; }
    fillTasks(); change(); return true;
  }

  // —— 款式、气氛、特写的布置 ——  见 style.js
  const styling = createStyling({ s, den, wears: () => wearsIn(s.house), change, random, pets: () => arrived().length, bond: () => topLevel(), tower: () => shown() > 1, lockText: (lv) => lockText(lv) });

  // —— 盼头 ——  下一层楼、接着做的小事、小脚印，见 goals.js
  const goals = createGoals({
    next, s, now: clock, random, change: () => change(), notice: (t, m) => onNotice(t, null, null, m), write, name, come, level, arrived, rats: () => residents('rats'), countIn, paw, bondUp, around, wooden: wood, rack: () => plan().rack !== false /* 花房和树屋没有墙挂小木架 */, signs: (i) => signsOf(PETS[i], i).filter((k) => !SIGN_NEEDS[k] || countIn(PETS[i].home, SIGN_NEEDS[k])), today: () => today3(), bond: () => topLevel(), shelf, homes: () => opened().map((h) => ({ key: h.key, name: h.name, solo: !!h.solo, level: homeLevel(h.key), bed: strewn(h.key) })),
    silent: () => abs(clock() - saidAt), playing: () => abs(clock() - rubbedAt) < 60e3, nearly: (i) => { const b = bond(i); return b.level < 5 ? b : null; },
    floors: () => ({ due: open() > den().floors.seen, seen: den().floors.seen }), side: () => ({ plan: plan(), type: s.house }), quiet: () => !sitting && s.guide >= 2 && abs(clock() - rubbedAt) > HUSH && abs(clock() - saidAt) > HUSH && abs(clock() - movedIn) > 20e3,
  });
  const today3 = () => { settle(); if (fillTasks()) change(); return s.daily.tasks.map((q) => { const d = T[q.kind], need = d.need || 1; return { id: d.cat, kind: q.kind, text: say(q), have: min(need, floor(q.have + 1e-6)), need, done: q.have >= need - 1e-6, taken: q.taken, reward: REWARD[d.cat], home: near(q), pet: q.pet }; }); };

  // —— 回家 ——
  function visit() {
    settle();
    const gone = away, hour = new Date(clock()).getHours(), rats = residents('rats'), food = s.homes.rats.food, water = s.homes.rats.water;
    away = 0;
    // 熟的、胆大的更常来门口
    const pool = rats.map((i) => [i, 1 + level(i) + (i === 5 ? 1.5 : 0)]), pull = () => { let r = random() * pool.reduce((n, q) => n + q[1], 0); const k = max(0, pool.findIndex((q) => (r -= q[1]) < 0)); return pool.splice(k, 1)[0][0]; };
    const r = pull(), q = pull(), solos = opened().filter((x) => x.solo), h = solos.length ? any(solos).pets[0] : null;
    let set = 'soon', cared = false; const missed = gone > 60 * HOUR || (gone > 18 * HOUR && random() < 0.5); // 隔天回来碗多半是空的，别回回都只说碗
    if (newcomer && !said) set = 'first'; else if (upgraded && !said) set = 'returning';
    else if (missed) set = gone > 60 * HOUR ? 'days' : 'day';
    else if (gone > 0.5 * HOUR && food < 0.1) { set = 'food'; cared = true; } else if (gone > 0.5 * HOUR && water < 0.2) { set = 'water'; cared = true; }
    else if (gone > 0.75 * HOUR && (hour >= 21 || hour < 5)) set = 'night'; else if (gone > 3 * HOUR && hour < 10) set = 'morning';
    else if (gone > 18 * HOUR) set = 'day'; else if (gone > 0.75 * HOUR) set = 'hours';
    const lines = VISIT[set].filter((l) => (h !== null || !l.includes('{h}')) && (strewn('rats') || !/垫料|木屑/.test(l))), text = (lines.length > 1 ? any(lines.filter((l) => l !== said)) : lines[0]); said = text;
    let out = text.replaceAll('{r}', name(cared && random() < 0.5 && r !== 1 && q !== 1 ? 1 : r)).replaceAll('{q}', name(q)).replaceAll('{h}', h === null ? '' : name(h)).replaceAll('{n}', COUNT[rats.length]);
    // 出门久了，熟的那只可能在门口放了东西
    if (gone > 6 * HOUR) { const i = PETS.map((_, k) => k).filter(mayGive).sort(() => random() - 0.5)[0], g = i !== undefined && random() < 0.6 ? give(i, null, true) : null; if (g) out += `门口多了${g.name}，是${name(i)}放的。`; }
    // 纸箱还在门口等着的，每回进来都说一声
    const box = next(); if (box?.ready) { s.seenNew |= 1 << box.i; out += PARCEL.visit; }
    change(); return out;
  }
  // 开始界面那一句，只说真的。doing：窝里这会儿的样子 [{index, status}]，直接给 home.pets 就行
  function hello(doing) {
    settle(); const c = s.homes.rats, fresh = isNew(), out = (line) => ({ fresh, title: HELLO.title, button: fresh ? HELLO.enter : HELLO.back, line });
    if (fresh) return out(HELLO.first.replace('{n}', COUNT[residents('rats').length]));
    if (next()?.ready) return out(HELLO.parcel);
    if (away > 48 * HOUR) return out(HELLO.days.replace('{d}', floor(away / 24 / HOUR)));
    if (c.food < 0.1) return out(HELLO.food); if (c.water < 0.2) return out(HELLO.water);
    const seen = (Array.isArray(doing) ? doing : []).filter((q) => q && come(q.index) && typeof q.status === 'string' && q.status && !/发呆|你|愣/.test(q.status));
    const q = seen.find((p) => p.index === s.which) || seen.find((p) => p.index === 5) || seen[0]; if (q) return out(HELLO.doing.replace('{a}', name(q.index)).replace('{doing}', (q.status.startsWith('去') ? '正要' : '') + q.status));
    const last = s.diary[s.diary.length - 1]; return out(last && last.text.length <= 30 ? last.text : HELLO.plain.replace('{a}', name(s.which)));
  }

  // 旧存档里做完还没收的“伸手”，瓜子照给
  for (const q of s.daily.tasks) if (GONE.includes(q.kind) && q.have >= 1 && !q.taken) earn(REWARD.play);
  settle(); if (fillTasks()) change();

  const bond = (i) => { if (!isPet(i)) return null; const l = level(i), a = STEPS[l], b = STEPS[l + 1]; return { level: l, progress: b ? clamp((s.pets[i].xp - a) / (b - a)) : 1, title: TITLES[l], next: NEXT[l] }; };
  const likes = (i) => (isPet(i) ? LIKES[i].map((l) => { const ok = isKnown(i, l); return { known: ok, text: ok ? l[2] : UNKNOWN[l[0] === 'fav' || l[0] === 'lv' ? l[0] : has(FOODS, l[0]) ? 'food' : 'habit'] }; }).concat(signs(i).filter((q) => q.known).map((q) => ({ known: true, text: q.text }))) : []);

  return {
    state: s,
    // waiting：还在开始界面，先不提纸箱，进门那句会说
    tick(dt, waiting) { settle(); if (sitting && abs(clock() - sitting.at) > 8000) rise(); if (!waiting) { announce(); turned(); goals.tick(dt); if (s.guide < 2 && !sitting && (waited += dt) > WAITED) { onward(); change(); } } if (clock() - lastSave > 20e3 || clock() < lastSave) change(); },
    // 谁到了、谁住哪儿、开了哪几间、下一位
    adoption, adopt, rename, suggest, patted: (i) => ((s.pats >> i) & 1) === 1, cue, tip: () => tip, tipDone() { if (tip) { tip = null; tipAt = clock(); } }, did: guide,
    here: come, signs, arrived, residents, homes: () => opened().map((h) => h.key), next, welcome, unmet, introduced, restart, hello,
    headcount: (key) => (homeOf(key)?.solo ? PETS[homeOf(key).pets[0]].type : `${COUNT[residents('rats').length]}只大鼠`),
    // 从头开始前要说清楚的话
    restartText: () => ({ ...RESTART, lose: RESTART.lose.replace('{n}', arrived().length).replace('{seeds}', s.seeds) + (s.own.length ? RESTART.own.replace('{list}', s.own.map((o) => o.name).join('、')) : '') }),
    // goal() 下一层还差什么，startFloor() 开工；agenda() 今天的单子和这会儿该看哪件；prints() / press(i) 小脚印
    ...goals.api, takeAll() { return ['care', 'play', 'watch'].reduce((n, id) => n + this.take(id), 0); },
    event, closeAct, weigh, comfort, shop, buy, store, visit, ...styling.api,
    // 存粮。hoard 给小窝直接改，改完叫 keepHoard；haul：从碗里真的拿走这么多
    hoard: (key) => s.hoard[key], hoarded: (key) => total(s.hoard[key]), keepHoard: change, haul(key, n) { const c = s.homes[key]; if (c && n > 0) c.food = min(c.food, max(FLOOR.food, c.food - n)); },
    care: (key) => cares[key], refill: (key, what) => (what === 'food' || what === 'water') && tend(key, what), clean: (key) => tend(key, 'clean'),
    // 只给搭着的几层；一层都没多的时候和从前一样，没动过就是 null
    layout: (key) => (key === 'rats' && stowed().length ? upTo(key, shown()) : laid(key)), setLayout,
    // 换房子：houses 列出来（名字、每块地面叫什么、住着 / 住过 / 没住过、能不能换），peekHouse 只看不记，moveTo 搬过去。house 这会儿住哪种，marks 地上留着的那些
    house: () => s.house, houses, peekHouse, moveTo, marks: (key) => (key === 'rats' ? den().marks : s.marks[key]),
    // due：又该加一层了（木屋要点过开工），界面挑个时候放动画、再 raise()；stowed：楼上收着几件
    floors: () => ({ open: open(), built: built(), shown: shown(), want: den().floors.want, due: open() > den().floors.seen, stowed: stowed().length }), floorNames: () => plan().floors.map((f) => f.name), raise, fold, unfold,
    // 图鉴。guide() 是新玩家引导，早就有了，所以这个叫 book()
    book, readPage(key) { const q = has(s.book, key) && s.book[key]; if (!q || q.at > 1) return false; q.at = 2; change(); return true; },
    beds: strewn, tidy: (key) => TIDY[strewn(key) ? 'bed' : 'bare'], // 铺不铺垫料；收拾一回那几句怎么说
    bedding: (key) => { const g = BEDDING.find((q) => q.key === s.bedding.use[key]) || BEDDING[0]; return { key: g.key, name: g.name, tint: g.tint }; },
    touch(i) { if (come(i) && !(s.pats & (1 << i))) { met(i); change(); } },
    // 那句话该说了就返回它；说出来以后调 finaleSeen
    finale: () => (s.finale === 1 ? FINALE : ''), finaleSeen() { if (s.finale === 1) { s.finale = 2; write({ id: 'finale', text: FINALE_DIARY, pets: [s.which] }, 'must'); change(); } },
    stroke(i, dt, favourite) { if (!come(i) || !(dt > 0) || !Number.isFinite(dt)) return 0; settle(); const q = sit(i); dt = min(dt, 5); gladden(i, dt * JOY.close); q.sec += dt; if (favourite) q.fav += dt; if (q.sec >= 5) guide('close'); const k = rub(i, dt, !!favourite); if (k) { if (warm(i)) onNotice(any(WISH).replace('{a}', name(i))); change(); } return k; },
    // 特写里磨了一回牙；这一回摸完了（换一只、放回窝里、切走），返回 {i, sec, fav, brux}
    brux(i) { if (isPet(i) && sitting?.i === i) { sitting.brux++; flip('hook', 'brux', i); goals.see('brux', i); } }, rise,
    // 熟到头了、还没凑近过你的；做过就记下
    glad(i) { const n = glad[i] || 0; delete glad[i]; return n; }, // 取走就清零
    kissDue: (i) => come(i) && level(i) === 5 && !((s.kissed >> i) & 1), kissed(i) { if (isPet(i) && !((s.kissed >> i) & 1)) { s.kissed |= 1 << i; change(); } },
    bond, likes,
    today: today3,
    take(id) { settle(); const q = s.daily.tasks.find((t) => T[t.kind].cat === id); if (!q || q.taken || q.have < (T[q.kind].need || 1) - 1e-6) return 0; q.taken = true; const n = REWARD[id]; earn(n); guide('task'); change(); return n; },
    // 今天不想做这件，换一件；做完的不换
    swap(id) { settle(); const k = s.daily.tasks.findIndex((t) => T[t.kind].cat === id), q = s.daily.tasks[k]; if (!q || q.have >= (T[q.kind].need || 1)) return false; s.daily.tasks.splice(k, 1); fillTasks(q.kind); change(); return true; },
    diary: () => s.diary.map(({ day, time, text, pets }) => ({ day, time, text, pets: [...pets] })),
    gifts: () => GIFTS.map((g) => { const m = s.gifts[g.key]; return { key: g.key, name: m ? g.name : '还没见过', text: m ? g.text : '', from: m ? g.from.filter(come).map(name) : [], count: m ? m.n : 0, found: !!m, pet: m ? m.pet : null, day: m ? m.day : '' }; }),
    // 给哪家撒的。不说就是大鼠家那几样
    snacks: (home) => snacksFor(home).map((g) => ({ key: g.key, name: g.name, cost: g.cost, left: left(g) })),
    // 特写里这样东西喂不喂得（苹果、蓝莓、酸奶不给小仓鼠）
    eats: (i, kind) => isPet(i) && !(tiny(homeOf(PETS[i].home)) && SWEET.includes(TREAT_OF[kind])),
    useSnack(key) { const g = snackOf(key); if (!g) return false; if (!g.cost) return true; if (s.snacks[key] < 1) return false; s.snacks[key]--; change(); return true; },
    returnSnack(key) { if (!snackOf(key)?.cost) return false; s.snacks[key] = min(9999, s.snacks[key] + 1); change(); return true; },
    belly: (i) => (isPet(i) ? belly(i) : 0), // 特写里喂的是哪样零食；肚子里有多满
    snackFor: (kind) => TREAT_OF[kind] || null,
    giftDue: mayGive, wantsGift: (i) => wants.has(i) && mayGive(i), wanting: () => [...wants].filter(mayGive),
    // i：底下的大按钮这会儿写的是谁
    guide(i = s.which) { if (tip) return { id: tip, text: TIP_TEXT[tip], tip: true }; const g = s.guide < 2 && GUIDE[s.guide]; return g ? { id: g[0], text: (g[2] && s.homes[s.home].food > 0.5 ? g[2] : g[1]).replace('{a}', name(i)) } : null; },
    passGuide() { if (s.guide < 2) { onward(); change(); } }, skipGuide() { s.guide = 99; tip = null; change(); }, restartGuide() { early.clear(); waited = 0; s.guide = 0; s.tips = {}; tip = null; change(); },
  };
}
