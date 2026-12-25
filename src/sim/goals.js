// 看得见的盼头：下一层楼还差什么，三件小事做完以后接着做点什么，跟谁做得多了就给它印一枚小脚印。
// 只有规则和文字，不碰画面。界面在 ui/goals.js，木牌和脚印在 home/post.js、home/prints.js
import { CORE, HOMES, PETS } from '../pets.js';
import { openFloors } from '../home/levels.js';
import { BEDDING, FAVOURITE, FURNITURE, fits } from './goods.js';
import { SETS, TABLES } from './styles.js';

const { max, min, floor, abs } = Math;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const int = (v, lo, hi, or) => (Number.isFinite(v) ? floor(min(hi, max(lo, v))) : or);

// —— 加盖 ——  每一层要凑齐的几样，都是平常玩着就会有的，不要瓜子
export const FLOOR_GOAL = [null, { rats: 6, patted: 5, done: 3 }, { rats: 9, close: 5, done: 8 }];
const CN = ['', '一', '两', '三'];
// 侧屋（plan.wing.goal）：楼都搭好了才轮到它。done 从这时候往后数，close 跟别的一样
export const GOAL_SAY = {
  more: '再陪它们做 {n} 件小事',
  first: '还差{n}样，就能{t}啦。',
  title: ['', '加盖二楼', '加盖三楼'], rats: '窝里住进 {n} 只大鼠', patted: '摸过 {n} 只大鼠', close: '有 {n} 只大鼠跟你熟了', done: '陪它们做 {n} 件小事',
  gets: ['', '楼上会挂张吊床，放个圆窝。', '三楼铺绿格子布，角上放只纸箱。'], left: '还差{n}样', full: '都齐了',
  go: '开工', wait: '', ready: '木料都备齐啦，可以给它们搭起来了哦。', building: '木料到啦，我们要盖新楼了！手上空下来就搭。', shut: '楼梯口被挡住了，去“布置”里挪开一点就能搭。',
  notice: '木料都备齐啦，可以{t}了。', tall: '三层都搭好了。想换个房子住，就去“布置”里挑一座。', look: '看看还差什么',
};
// 每一样怎么凑：写在那一样底下。verb 是带着去的那一下
export const HOW = {
  knock: ['门口的小纸箱在动，打开看看。', '打开'], rat: ['还有一只在来的路上，再等等它哦。', '去摸摸'], hamster: ['下一只来的是小仓鼠哦，再等等它。', '去摸摸'],
  patted: ['还没摸过{list}呢。', '去摸摸'], close: ['{a}快跟你熟了，再多摸摸它吧。', '去摸摸'], done: ['我们先去{t}吧。', '看看'], see: ['坐下来陪它们待一会儿吧。', '看看'],
};
// 左上那枚写什么：有瓜子收就写几颗；能开工了、正凑着哪一层，就写那一层；都没有，就是今天做了几件
export function headline(a, g) {
  if (a.seeds) return { kind: 'seeds', text: `收 ${a.seeds} 颗`, say: `小事做到了，收 ${a.seeds} 颗瓜子` }; const today = `今天的小事，做到 ${a.done} 件，一共 ${a.total} 件`;
  if (g?.ready) return { kind: 'ready', text: `${g.floor}能开工了`, say: `${g.title}，都齐了，能开工了。${today}` };
  if (g && !g.building) return { kind: 'floor', text: `${g.title} ${g.conds.length - g.left}/${g.conds.length}`, say: `${g.title}，要凑${CN[g.conds.length]}样，还差${CN[g.left]}样。${today}` };
  return { kind: 'today', text: a.label, say: today };
}

// —— 三件做完以后的小事 ——  who：rat 某只大鼠 / any 随便哪只 / rats 大鼠家。awake 得醒着，asleep 得睡着；watch 只能等它自己来，等久了就换
export const MORE = {
  pet: { who: 'any', on: 'stroke', need: 20 }, spot: { who: 'any', on: 'favourite', need: 10 }, snack: { who: 'any', on: 'treat', food: true }, rouse: { who: 'rat', on: 'treat', food: true, asleep: true, w: 3 },
  tickle: { who: 'rat', on: 'tickle' }, wave: { who: 'any', on: 'wave' }, peek: { who: 'any', on: 'peek' }, stand: { who: 'any', on: 'stand' }, brux: { who: 'rat', on: 'brux', lv: 2 },
  chase: { who: 'rat', on: 'toy', awake: true }, lift: { who: 'any', on: 'carry', item: true, awake: true },
  nose: { who: 'rats', on: 'greet', watch: true, w: 0.5 }, lick: { who: 'rats', on: 'groom', watch: true, w: 0.5 }, sip: { who: 'rats', on: 'drink', watch: true, w: 0.5 },
  sign: { who: 'any', on: 'sign', awake: true, watch: true, w: 2.5 },
};
const FOOD = { seed: '一颗葵花籽', apple: '一片苹果', berry: '一颗蓝莓', yogurt: '一口酸奶' };
export const MORE_SAY = {
  pet: '摸{a}一小会儿', spot: '照{a}最喜欢的地方揉一揉', snack: '喂{a}{food}', rouse: '把睡着的{a}抱起来，喂它{food}', tickle: '挠挠{a}的痒痒', wave: '跟{a}握握手', peek: '跟{a}玩一会儿躲猫猫', stand: '逗{a}站起来够一够', brux: '摸到{a}咯吱咯吱磨牙',
  chase: '拿逗逗棒引{a}扑一下', lift: '把{a}托起来，送到一件家具上', nose: '等两只大鼠碰碰鼻子', lick: '看谁给谁舔毛', sip: '看一只大鼠去喝水',
};
// 招牌动作：等它自己做一回。键和 sim/nature.js 里的一样
export const SIGN_SAY = {
  patrol: '看{a}把窝里巡一圈', vet: '看{a}绕着一样东西闻个遍', rush: '看{a}往粮碗那边冲', corner: '看{a}叼着吃的躲去墙角', flop: '看{a}走两步就趴下', snooze: '看{a}翻个身接着睡', zoom: '看{a}忽然跑上一大圈', snatch: '看{a}叼起一颗就跑',
  primp: '看{a}从爪子洗到身上', redo: '看{a}把乱了的毛重新理好', come: '看{a}自己跑到前面来找你', 'tag-along': '看{a}一路跟着你走', haul: '看{a}来回搬纸条', tuck: '看{a}把窝边压平', sway: '看{a}停下来晃晃头', sniffyou: '看{a}过来时停下闻一闻',
  stomp: '看{a}踩上去跺两脚', summit: '看{a}找个最高的地方待着', pouch: '看{a}装满腮帮子拍拍脸', inspect: '看{a}去查一遍存粮', sprint: '看{a}在跑轮上猛跑一阵', sandroll: '看{a}在沙盆里打滚', tunnel: '看{a}刨着刨着钻进洞里', slowcall: '叫{a}两声，看它抬不抬头',
};
const NAPS = ['snooze']; // 睡着了才做得出来的那一样
export const DID = { line: '“{t}”，做到了。', by: '这回是{a}。', among: '{a}也在里头。', care: { food: '{a}有得吃了。', water: '{a}有干净水喝了。', clean: '{a}踩着干爽了。' }, all: '大鼠们', print: '再陪{a}做 {n} 件，就能印个小脚印啦。', asleep: '它睡着了，等它醒了再来吧', rest: '都做完啦，辛苦你啦', full: '{a}今天玩累啦，明天再陪它吧。', again: '再来一件', next: '歇一会儿，看看它们在忙什么。', later: '上面的先做两件，这里就会有新的哦。' };

// —— 小脚印 ——  软陶按一个爪印，系根它颜色的带子。need 陪它做过几件；cost 瓜子
export const PRINTS = [{ need: 3, cost: 0 }, { need: 10, cost: 30 }, { need: 22, cost: 60 }];
export const PRINT_SAY = {
  title: '小脚印', none: '多陪陪同一只，能拿到它的小脚印哦。', name: '{a}的小脚印', notice: '给{a}印了一枚小脚印，挂到木架底下啦。', kept: '给{a}印了一枚小脚印，收在“今天的小事”里了。', did: ['拿软陶按了一下{a}的前爪，印子浅浅的，我们等它晾干再挂起来。', '给{a}的小脚印绕了一圈麻绳，拿着不硌手了。', '{a}的小脚印边上压了几朵干花，有点歪，我们都觉得好看。'],
  dry: '软陶上按了一下{a}的前爪，印子浅浅的，晾干就收好。', // 没有架子挂的房子里这么写
  make: ['', '绕一圈麻绳', '压几朵干花'], more: '再陪它做 {n} 件', enough: '今天陪了它好久，明天再来吧', full: '都做好了', short: '还差 {n} 颗瓜子', done: ['', '绕好啦。', '压好了，花一朵都没碎。'],
};
export const NEWS = { one: '{x}可以换上啦，在“布置”里，不花瓜子。', styles: '有新花色可以换了：{x}。去“布置”里挑，不花瓜子。', furniture: '{home}能添新家具了：{x}。', also: '另外{home}有 {n} 样新家具能买了。', each: '另外{home}各有 {n} 样新家具能买了。', scene: '{x}可以换上了，抱过来点“换个景”，不花瓜子。', scenes: '抱过来也有新样子了，点“换个景”看看。', bedding: '有新垫料可以买了：{x}。' };
// 好一会儿没动静、你又一直陪着的时候，说一句就快到了的那件
export const NEAR = { goal: '就差一样啦：{x}，然后就能{t}。', bond: '{a}跟你又熟了些。{next}。', more: '这会儿正好可以{t}。' };
const HUSHED = 150e3, NEARS = 6; // 静了多久才说；一天最多几句
const REST = 90e3, STALE = 120, HELD = 3; // 做完歇多久再说下一件；等着看的最多挂多少秒；一只鼠一天算几件

// 存档：ok 点过头的楼层，done 一共做完几件，pets 跟每只做过几件，prints 每只的脚印做到第几步，more 正做着的，last 最近做过的，told 提到哪儿了
export function readGoals(e, t) {
  const g = obj(e.goals), known = PETS.length ? CORE + t.own.length : 0, real = (i) => Number.isInteger(i) && i >= 0 && i < known, rats = HOMES.find((h) => h.key === 'rats').pets.filter((i) => i < CORE && (t.here >> i) & 1).length + t.own.length;
  const each = (v, most) => Object.fromEntries(Object.entries(obj(v)).filter(([k, n]) => real(+k) && String(+k) === k && n > 0).map(([k, n]) => [k, int(n, 0, most, 0)])), told = obj(g.told), text = (v) => typeof v === 'string' && /^[a-z:-]{1,30}$/.test(v);
  // 从前的存档没有 ok：早就该搭的那几层照旧自己搭起来
  return {
    ok: Number.isInteger(g.ok) && g.ok >= 1 && g.ok <= FLOOR_GOAL.length ? g.ok : !Object.keys(obj(e)).length ? 1 : openFloors(rats), done: int(g.done, 0, 1e9, 0), pets: each(g.pets, 1e6), prints: each(g.prints, PRINTS.length),
    more: (Array.isArray(g.more) ? g.more : []).slice(0, 1).map(obj).filter((q) => text(q.kind) && has(MORE, q.kind)).map((q) => ({ kind: q.kind, pet: real(q.pet) ? q.pet : -1, key: text(q.key) ? q.key : '', have: Number.isFinite(q.have) ? min(1e3, max(0, q.have)) : 0 })),
    last: (Array.isArray(g.last) ? g.last : []).filter(text).slice(-6), told: { bond: int(told.bond, -1, 5, -1), pets: int(told.pets, -1, 99, -1), floor: int(told.floor, 0, 3, 0), hint: int(told.hint, 0, 3, 0), house: int(told.house, 0, 1, 0), homes: Object.fromEntries(HOMES.map((h) => [h.key, int(obj(told.homes)[h.key], -1, 5, -1)])) }, // homes 每个家的家具说到几级了，-1 是还没记过
  };
}

// w：sim 借过来的几样。around() 返回眼前这个家里谁睡着 [{ i, asleep }]，没有画面就是 null
export function createGoals(w) {
  const { next, s, now, random, change, notice, write, name, come, level, arrived, rats, countIn, paw, bondUp, quiet, floors, today, around, wooden, rack, signs } = w, G = () => s.goals, fill = (t, i) => t.replaceAll('{a}', i >= 0 && PETS[i] ? name(i) : '');
  let restTill = -1e15, held = 0, signed = false, seenAt = -1e15, nudged = -1, told = ''; const isRat = (i) => !PETS[i].hamster;

  // —— 加盖 ——
  const built = () => max(s.floors.seen, G().ok);
  // 差着的那一样怎么凑。tip 一句话，verb 按钮上的字，to 去哪儿：parcel 开纸箱 / pet 抱到跟前（pet 是谁，-1 随便）/ tasks 底下那几件
  function how(key, short) {
    const out = ([tip, verb], to, pet = -1) => ({ tip, verb, to, pet });
    if (key === 'rats') { const q = next(); return q?.ready ? out(HOW.knock, 'parcel') : out(q && !isRat(q.i) ? HOW.hamster : HOW.rat, 'pet'); }
    if (key === 'patted') { const L = rats().filter((i) => !((s.pats >> i) & 1)), names = L.slice(0, 2).map(name).join('、') + (L.length > 2 ? '它们' : ''); return out([HOW.patted[0].replace('{list}', names), HOW.patted[1]], 'pet', L[0]); }
    if (key === 'close') { const i = rats().filter((k) => level(k) < 1).sort((a, b) => s.pets[b].xp - s.pets[a].xp)[0]; return out([fill(HOW.close[0], i), HOW.close[1]], 'pet', i); }
    const t = agenda().now?.text; return out(!t ? [DID.next, HOW.done[1]] : /^[看等]/.test(t) ? HOW.see : [HOW.done[0].replace('{t}', t), HOW.done[1]], 'tasks'); // 说得出是哪一件，就说那一件
  }
  function goal() {
    if (!wooden() || s.floors.seen >= FLOOR_GOAL.length) return annex(); const F = floors(), building = F.due, lv = building ? F.seen : built(), c = FLOOR_GOAL[lv]; if (!c) return null;
    const have = { rats: rats().length, patted: rats().filter((i) => (s.pats >> i) & 1).length, close: rats().filter((i) => level(i) >= 1).length, done: G().done };
    const conds = Object.entries(c).map(([key, need]) => ({ key, text: GOAL_SAY[key].replace('{n}', need), have: min(need, have[key]), need, done: have[key] >= need, ...(have[key] >= need || building ? {} : how(key, need - have[key])) })), ready = !building && conds.every((q) => q.done);
    return { lv, title: GOAL_SAY.title[lv], floor: GOAL_SAY.title[lv].slice(2), gets: GOAL_SAY.gets[lv], conds, left: conds.filter((q) => !q.done).length, ready, building, go: GOAL_SAY.go, text: building ? GOAL_SAY.building : ready ? GOAL_SAY.ready : GOAL_SAY.wait };
  }
  function annex() {
    const { plan: P, type } = w.side(); if (P.wing === null) return null; const F = floors(), building = F.due, g = P.floors[P.wing]; if (F.seen < P.base || F.seen > P.base) return null;
    const W = (s.wings[type] ||= { from: G().done, ok: false, said: 0 }), have = { more: max(0, G().done - W.from), close: rats().filter((i) => level(i) >= 1).length };
    const conds = Object.entries({ more: g.goal.done, close: g.goal.close }).map(([key, need]) => ({ key, text: GOAL_SAY[key].replace('{n}', need), have: min(need, have[key]), need, done: have[key] >= need, ...(have[key] >= need || building ? {} : how(key)) })), ready = !building && conds.every((q) => q.done);
    return { lv: P.wing, wing: true, title: `搭${g.name}`, floor: g.name, gets: g.words.gets, conds, left: conds.filter((q) => !q.done).length, ready, building, go: GOAL_SAY.go, text: building ? g.words.building : ready ? GOAL_SAY.ready : GOAL_SAY.wait };
  }
  function startFloor() { const q = goal(); if (!q?.ready) return false; if (q.wing) s.wings[w.side().type].ok = true; else G().ok = q.lv + 1; change(); return true; }

  // —— 接着做的那一件 ——
  const foodFor = (i) => { const f = FAVOURITE[i]; return f === 'berry' && s.snacks.berry < 1 ? 'apple' : has(FOOD, f) ? f : 'apple'; };
  const keysOf = (i) => signs(i).filter((k) => has(SIGN_SAY, k));
  function possible(q) {
    const d = has(MORE, q.kind) && MORE[q.kind]; if (!d) return false; const see = around();
    if (d.who === 'rats') return !see || see.filter((p) => isRat(p.i) && !p.asleep).length > (q.kind === 'sip' ? 0 : 1);
    if (!come(q.pet) || (d.who === 'rat' && !isRat(q.pet)) || (d.lv && level(q.pet) < d.lv)) return false;
    if (q.kind === 'sign' && (!signed || !keysOf(q.pet).includes(q.key))) return false;
    if (d.food && !has(FOOD, foodFor(q.pet))) return false;
    if (see) { const p = see.find((o) => o.i === q.pet), nap = NAPS.includes(q.key); if ((d.awake || d.asleep) && !p) return false; if (d.asleep && !p.asleep) return false; if (d.awake && p.asleep !== nap) return false; }
    else if (d.asleep) return false;
    return true;
  }
  function draw(skip) {
    const pool = [], last = G().last, who = arrived();
    for (const [kind, d] of Object.entries(MORE)) {
      if (kind === skip) continue; const list = d.who === 'rats' ? [{ kind, pet: -1, key: '' }] : who.flatMap((pet) => (kind === 'sign' ? keysOf(pet).map((key) => ({ kind, pet, key })) : [{ kind, pet, key: '' }])), ok = list.filter(possible);
      // 刚做过的少来；谁做得少就多轮到一点；别的家里的少说，免得来回跑
      const see = around(); for (const q of ok) pool.push([q, ((d.w || 1) * (last.includes(kind) ? 0.1 : 1) * (q.pet >= 0 ? (last.includes(`p:${'abcdefghijklmno'[q.pet]}`) ? 0.15 : 1) * (see && !see.some((p) => p.i === q.pet) ? 0.25 : 1) * (1 + 1 / (1 + (G().pets[q.pet] || 0))) : 1)) / ok.length]);
    }
    if (!pool.length) return null; let r = random() * pool.reduce((n, q) => n + q[1], 0); for (const q of pool) if ((r -= q[1]) < 0) return { ...q[0], have: 0 }; return { ...pool[0][0], have: 0 };
  }
  const say = (q) => fill(q.kind === 'sign' ? SIGN_SAY[q.key] || '' : MORE_SAY[q.kind], q.pet).replace('{food}', FOOD[foodFor(q.pet)] || '');
  // 该不该有下一件：照料和陪玩都做完了才接着来，等着看的那件可以慢慢等
  const due = () => today().every((q) => q.done || q.id === 'watch');
  function keep(dt) {
    const g = G(), q = g.more[0], t = now(); if (abs(t - restTill) > 6e5) restTill = -1e15; // 钟被拨过
    if (q) { held += dt; const ok = possible(q); if ((!ok && !q.have) || (MORE[q.kind].watch && held > STALE && !q.have) || (q.pet >= 0 && !come(q.pet))) { const n = draw(q.kind); held = 0; g.more = n ? [n] : []; change(); } return; }
    if (t < restTill || s.guide < 2 || !due()) return; const n = draw(); if (n) { held = 0; g.more = [n]; seenAt = t; change(); }
  }
  function swap() { const q = G().more[0]; if (!q) return false; const n = draw(q.kind); held = 0; G().more = n ? [n] : []; change(); return true; }
  // 做完一件：不管是三件里的还是后来的，都算数
  function did(i) {
    const g = G(); g.done = min(1e9, g.done + 1); if (!(i >= 0) || !come(i)) return ''; const u = s.pets[i].used; if ((u.did || 0) >= HELD) return ''; u.did = (u.did || 0) + 1; g.pets[i] = (g.pets[i] || 0) + 1; if (u.did === HELD && (g.prints[i] || 0) < PRINTS.length && g.pets[i] < PRINTS[g.prints[i] || 0].need) return fill(DID.full, i);
    const n = PRINTS[0].need - g.pets[i]; return !g.prints[i] && (n === 1 || (n > 0 && g.done === 1)) ? fill(DID.print, i).replace('{n}', n) : '';
  }
  // 三件里的一件做到了，是谁：单子上写了名字的不重复；照料的说那家
  function who(q, i, need) { if (q.pet !== null) return ''; const h = HOMES.find((o) => o.key === q.home); if (DID.care[q.kind]) return DID.care[q.kind].replace('{a}', h.solo ? name(h.pets[0]) : DID.all); return i >= 0 ? fill(need > 1 ? DID.among : DID.by, i) : ''; }
  // 窝里、特写里真的发生了什么
  function see(kind, i, { n = 1, food, item } = {}) {
    if (kind === 'sign') signed = true; const g = G(), q = g.more[0], d = q && MORE[q.kind]; if (!d || d.on !== kind || (q.pet >= 0 ? q.pet !== i : !isRat(i))) return;
    if ((d.food && food !== foodFor(i)) || (d.item && !item) || (q.kind === 'sign' && q.key !== item)) return;
    q.have = min(d.need || 1, q.have + n); if (q.have < (d.need || 1) - 1e-6) return;
    const text = say(q); g.more = []; g.last = [...g.last, q.kind, ...(q.pet >= 0 ? [`p:${'abcdefghijklmno'[q.pet]}`] : [])].slice(-6); restTill = now() + REST; paw('more'); const more = did(i), tail = q.pet >= 0 ? more : ''; bondUp(i, 'play', 1.6); notice(DID.line.replace('{t}', text) + (tail || (q.pet < 0 ? fill(DID.by, i) : '')), { kind: 'more', pet: i });
  }
  const row = (q) => { const d = MORE[q.kind], p = q.pet >= 0 && (d.awake || q.kind === 'sign') && around()?.find((o) => o.i === q.pet); return { id: 'more', kind: q.kind, key: q.key, text: say(q), have: floor(q.have + 1e-6), need: d.need || 1, unit: d.need ? ' 秒' : '', done: false, taken: false, reward: 0, home: q.pet >= 0 ? PETS[q.pet].home : 'rats', pet: q.pet >= 0 ? q.pet : null, note: p?.asleep && !NAPS.includes(q.key) && q.have ? DID.asleep : '' }; };
  // 今天这张单子：三件，加上后来的一件。now 是这会儿最该看的
  function agenda() {
    const list = today().map((q) => ({ ...q, unit: ['stroke', 'favourite'].includes(q.kind) ? ' 秒' : '', note: '' })), more = G().more[0], rows = more ? [...list, row(more)] : list, done = list.filter((q) => q.done).length, seeds = list.reduce((n, q) => n + (q.done && !q.taken ? q.reward : 0), 0);
    const cur = rows.find((q) => !q.done && q.id !== 'watch') || rows.find((q) => !q.done) || null;
    return { rows, done, total: list.length, seeds, now: cur, next: more ? '' : due() ? DID.next : DID.later, label: seeds ? `收 ${seeds} 颗` : more && done === list.length ? DID.again : `今天 ${done}/${list.length}`, text: cur ? cur.text : DID.rest, at: seenAt };
  }

  // —— 小脚印 ——
  function prints() {
    return arrived().map((i) => {
      const stage = G().prints[i] || 0, n = G().pets[i] || 0, p = PRINTS[stage], left = p ? max(0, p.need - n) : 0;
      return { i, name: fill(PRINT_SAY.name, i), note: left && (s.pets[i].used.did || 0) >= HELD ? PRINT_SAY.enough : '', stage, n, need: p?.need || 0, cost: p?.cost || 0, can: !!p && !left && stage > 0 && s.seeds >= p.cost, make: p ? PRINT_SAY.make[stage] : '', text: !p ? PRINT_SAY.full : left ? PRINT_SAY.more.replace('{n}', left) : s.seeds < p.cost ? PRINT_SAY.short.replace('{n}', p.cost - s.seeds) : '' };
    });
  }
  const mark = (i, to) => { G().prints[i] = to; write({ id: `print:${to}`, text: fill(to === 1 && !rack() ? PRINT_SAY.dry : PRINT_SAY.did[to - 1], i), pets: [i] }, 'must'); change(); };
  function press(i) {
    const q = prints().find((p) => p.i === i); if (!q || !q.can) return { ok: false, why: q?.text || '', cost: 0 };
    s.seeds -= q.cost; mark(i, q.stage + 1); return { ok: true, why: '', cost: q.cost, text: PRINT_SAY.done[q.stage] };
  }

  // —— 该提一声的 ——  手停下来了才说，一回一句
  // 交情到了、来得多了，花色和家具会悄悄能用：说清楚是哪几样，家具说清楚是哪个家的
  function news(bond, pets) {
    const t = G().told, was = { bond: t.bond, pets: t.pets }, now = w.homes(), grown = now.filter((h) => h.level > t.homes[h.key]).map((h) => ({ ...h, was: t.homes[h.key] })); if (bond <= was.bond && pets <= was.pets && !grown.length) return false;
    t.bond = max(bond, was.bond); t.pets = max(pets, was.pets); for (const h of grown) t.homes[h.key] = h.level; change(); if (was.bond < 0 || was.pets < 0) return false;
    const fresh = (g) => !!g && ((g.pets > was.pets && g.pets <= t.pets) || (g.bond > was.bond && g.bond <= t.bond)), names = [], scenes = [], sets = Object.values(SETS).flat().filter((q) => fresh(q.gift)); let ware = ''; names.push(...sets.map((q) => `“${q.name}”一整套`));
    if (!sets.length) for (const type in TABLES) for (const of in TABLES[type]) for (const q of TABLES[type][of]) if (fresh(q.gift)) { if (type === 'scene') scenes.push(`“${q.name}”`); else { if (type === 'style' && !names.length) ware = of; names.push((type === 'style' && FURNITURE[of] ? `${FURNITURE[of].name}的` : '') + `“${q.name}”`); } }
    const list = (a, most) => a.slice(0, most).join('、') + (a.length > most ? `等 ${a.length} 样` : ''), rooms = grown.filter((h) => h.was >= 0).map((h) => ({ ...h, goods: Object.values(FURNITURE).filter((g) => g.level > h.was && g.level <= h.level && !g.keep && fits(g, h.solo)) })).filter((h) => h.goods.length).sort((a, b) => (b.key === s.home) - (a.key === s.home)); // 眼前这个家的先说
    const styled = names.length, also = new Map(), beds = now.some((h) => h.bed) ? BEDDING.filter((g) => g.level > was.bond && g.level <= t.bond).map((g) => g.name) : [];
    for (const h of styled ? rooms : rooms.slice(1)) also.set(h.goods.length, [...(also.get(h.goods.length) || []), h.name]);
    const text = (names.length ? (names.length > 1 ? NEWS.styles : NEWS.one).replace('{x}', list(names, rooms.length ? 1 : 3)) : '')
      + (!styled && rooms.length ? NEWS.furniture.replace('{home}', rooms[0].name).replace('{x}', list(rooms[0].goods.map((g) => g.name), 3)) : '')
      + [...also].map(([n, L]) => (L.length > 1 ? NEWS.each : NEWS.also).replace('{home}', L.join('、')).replace('{n}', n)).join('') + (beds.length && !styled ? NEWS.bedding.replace('{x}', beds.join('、')) : '') + (!scenes.length || rooms.length ? '' : styled || beds.length ? NEWS.scenes : NEWS.scene.replace('{x}', list(scenes, 3)));
    // 点“去挑”：说的头一样在哪一格、哪个家，就开到哪儿
    const solo = !!now.find((h) => h.key === s.home)?.solo, at = ware ? { tab: 'furniture', ware, home: fits(FURNITURE[ware], solo) ? '' : 'rats' } : styled ? { tab: 'look' } : rooms.length ? { tab: 'furniture', ware: rooms[0].goods[0].key, home: rooms[0].key } : beds.length ? { tab: 'bedding', home: now.find((h) => h.key === s.home && h.bed) ? '' : now.find((h) => h.bed).key } : null;
    if (text) notice(text, { kind: 'news', at }); return !!text;
  }
  const same = (q) => { const p = goal(); return !!p && p.lv === q.lv && p.left === q.left && !p.building; }; // 排着队的那句，轮到说的时候还是不是这么回事
  function tick(dt) {
    keep(dt); if (!quiet()) return; const g = G(), i = arrived().find((k) => !g.prints[k] && (g.pets[k] || 0) >= PRINTS[0].need);
    if (i !== undefined) { mark(i, 1); return notice(fill(rack() ? PRINT_SAY.notice : PRINT_SAY.kept, i), { kind: 'print', pet: i }); }
    const q = goal(), W = q?.wing ? s.wings[w.side().type] : null, tall = wooden() && s.floors.seen >= FLOOR_GOAL.length;
    if ((!q || q.wing) && tall && !g.told.house && w.shelf()) { g.told.house = 1; change(); return notice(GOAL_SAY.tall, { kind: 'house' }); } // 现在的界面自己会说（ui/homebar.js），没给 shelf 就不说
    if (q?.ready && (W ? W.said < 2 : g.told.floor < q.lv)) { if (W) W.said = 2; else g.told.floor = q.lv; change(); return notice(GOAL_SAY.notice.replace('{t}', q.title), { kind: 'goal', ok: () => !!goal()?.ready }); }
    if (q && !q.ready && !q.building && g.done > 0 && (W ? !W.said : g.told.hint < q.lv)) { if (W) W.said = 1; else g.told.hint = q.lv; if (q.left === 1) told = q.title; /* 差一样的话已经说了 */ change(); return notice(GOAL_SAY.first.replace('{n}', CN[q.left] || q.left).replace('{t}', q.title), { kind: 'goal', hint: true, ok: () => same(q) }); } // 每一层提一次：有这么一回事，差几样
    if (news(w.bond(), arrived().length) || w.silent() < HUSHED || !w.playing() || (s.daily.did.near || 0) >= NEARS) return;
    const close = arrived().map((k) => [k, w.nearly(k)]).filter((p) => p[1] && p[0] !== nudged).sort((a, b) => b[1].progress - a[1].progress)[0], a = agenda().now, miss = q && q.left === 1 && !q.building && told !== q.title && q.conds.find((c) => !c.done);
    const text = miss ? NEAR.goal.replace('{t}', q.title).replace('{x}', miss.text) : close && close[1].progress > 0.35 ? fill(NEAR.bond, close[0]).replace('{next}', close[1].next) : a && a.id !== 'watch' ? NEAR.more.replace('{t}', a.text) : ''; if (!text) return;
    if (miss) told = q.title; const by = !miss && close && close[1].progress > 0.35, was = by && level(close[0]); if (by) nudged = close[0]; s.daily.did.near = (s.daily.did.near || 0) + 1; change(); notice(text, { kind: 'near', ok: () => (miss ? same(q) : by ? level(close[0]) === was : agenda().now?.text === a.text) });
  }
  news(w.bond(), arrived().length); // 头一回打开新版：从现在的样子记起，不补说
  return { did, see, tick, who, reset() { restTill = seenAt = -1e15; held = 0; told = ''; news(w.bond(), arrived().length); }, api: { goal, startFloor, agenda, prints, press, swapMore: swap } };
}
