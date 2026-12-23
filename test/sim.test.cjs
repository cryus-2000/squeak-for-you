// node test/sim.test.cjs            跑测试
// node test/sim.test.cjs --play     模拟每天玩 5 / 15 / 40 分钟，打印几周的曲线
const assert = require('assert'), fs = require('fs'), path = require('path'), Module = require('module');
const root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({
  stdin: { contents: `export * from './src/sim/sim.js'; export * as store from './src/store.js'; export * as goods from './src/sim/goods.js'; export * as copy from './src/sim/copy.js'; export { PETS, HOMES } from './src/pets.js';`, resolveDir: root },
  bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8',
}).outputFiles[0].text;
const m = new Module('sim'); m._compile(code, path.join(root, 'sim.bundle.cjs'));
const { createSim, STEPS, store, goods, copy, PETS, HOMES } = m.exports;
const { readSave, loadSave, writeSave, SAVE_KEY } = store;

const rng = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const HOUR = 3600e3, DAY = 24 * HOUR, T0 = new Date(2026, 2, 2, 9, 0).getTime();
function make(raw, { at = T0, seed = 1 } = {}) {
  const w = { t: at, notices: [], lines: [], saves: 0 };
  w.sim = createSim({ save: readSave(raw), now: () => w.t, random: rng(seed), onChange: () => w.saves++, onNotice: (x) => w.notices.push(x), onDiary: (x) => w.lines.push(x) });
  return w;
}
const again = (w, o) => make(JSON.parse(JSON.stringify(w.sim.state)), { at: w.t, ...o });
const V1 = { version: 1, which: 2, mute: false, night: true, music: true, pats: 63, rubbed: 7, seeds: 41, remainder: 3.2, noticed: true, owned: { blanket: true, cushion: false, lamp: true }, equipped: { blanket: true, cushion: false, lamp: false, nest: true, hood: false } };
const OLD = Object.keys(V1);

const tests = {
  '家具表和小窝的 CATALOG 一致'() {
    const src = fs.readFileSync(path.join(root, 'src/home/furniture.js'), 'utf8'), cat = {};
    const body = src.slice(src.indexOf('export const CATALOG'), src.indexOf('export function makeFurniture'));
    for (const q of body.matchAll(/^ {2}(\w+): \{\s*(?:\/\/[^\n]*\s*)?name: '([^']+)', cost: (\d+)([^\n]*)/gm)) cat[q[1]] = { name: q[2], cost: +q[3], only: q[4].match(/only: '(\w+)'/)?.[1], keep: /keep: true/.test(q[4]) || undefined };
    assert.deepEqual(Object.keys(cat).sort(), goods.GOODS.map((g) => g.key).sort());
    assert.deepEqual(Object.fromEntries(goods.GOODS.map((g) => [g.key, { name: g.name, cost: g.cost, only: g.only, keep: g.keep }])), cat);
    const def = src.slice(src.indexOf('export const DEFAULTS')), rats = def.slice(def.indexOf('rats:'), def.indexOf('hamster:')), ham = def.slice(def.indexOf('hamster:'));
    const keys = (t) => [...t.matchAll(/key: '(\w+)'/g)].map((q) => q[1]).sort();
    assert.deepEqual(keys(rats), [...goods.DEFAULT_KEYS.rats].sort()); assert.deepEqual(keys(ham), [...goods.DEFAULT_KEYS.hamster].sort());
  },
  '旧存档原样读入'() {
    const s = readSave(V1); for (const k of OLD) assert.deepEqual(s[k], V1[k], k);
    // 最早三只鼠的版本：没有 music 字段
    const { music, ...first } = { ...V1, which: 1, pats: 7, rubbed: 5, mute: true };
    assert.equal(readSave(first).music, false); assert.equal(readSave({ ...first, mute: false }).music, true);
    assert.equal(s.guide, 99); const w = make(V1);
    assert.equal(w.sim.guide(), null); assert.equal(w.sim.bond(0).level, 1); assert.equal(w.sim.bond(4).level, 0); assert(w.sim.bond(4).progress > 0);
    assert.match(w.sim.visit(), /还是那几只/); assert.equal(w.sim.state.seeds, 41);
    for (const k of OLD) assert.deepEqual(again(w).sim.state[k], V1[k], k);
  },
  '坏存档逐项回落'() {
    const junk = [undefined, null, 0, 'x', [], [1], true, NaN, Infinity, -1, 1e308, {}, { a: 1 }, '__proto__', () => 1, [[null]], { length: 9 }];
    const base = () => JSON.parse(JSON.stringify(make(V1).sim.state));
    const blank = readSave({}), shape = (v) => (Array.isArray(v) ? 'array' : typeof v);
    const check = (raw) => {
      const s = readSave(raw); assert.deepEqual(Object.keys(s), Object.keys(blank)); for (const k in blank) assert.equal(shape(s[k]), shape(blank[k]), k);
      const w = make(raw); w.sim.visit(); w.sim.tick(1); for (const h of HOMES) { const c = w.sim.comfort(h.key); assert(c.score >= 0 && c.score <= 100 && c.notes.length); w.sim.shop(h.key); }
      w.sim.stroke(0, 6, true); w.sim.event('treat', { pet: 1, food: 'seed' }); assert.equal(w.sim.today().length, 3); w.sim.diary(); w.sim.gifts(); PETS.forEach((_, i) => { w.sim.likes(i); assert(w.sim.weigh(i).g > 0); assert(w.sim.bond(i).level >= 0); });
      assert(!/NaN|Infinity|undefined/.test(JSON.stringify(w.sim.state))); JSON.parse(JSON.stringify(w.sim.state), (k, v) => { assert(v !== null || ['pet', 'home', 'rats', 'syrian', 'pearl', 'striped'].includes(k), k); return v; });
    };
    for (const j of junk) { check(j); for (const k of Object.keys(blank)) { const b = base(); b[k] = j; check(b); if (b[k] !== j || !blank[k] || typeof blank[k] !== 'object') continue; } }
    for (const j of junk) for (const k of ['homes', 'layouts', 'stock', 'snacks', 'bedding', 'pets', 'daily', 'gifts', 'diary', 'owned', 'equipped']) { const b = base(); const o = b[k]; if (Array.isArray(o)) { b[k] = [j, j, j]; check(b); } else for (const q of Object.keys(o)) { const c = base(); c[k][q] = j; check(c); } }
    const saved = global.localStorage;
    for (const text of ['{', '', 'null', '"a"', '[1,2', '\u0000', undefined]) { global.localStorage = { getItem: () => text }; assert.equal(loadSave().version, 1); }
    global.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } }; assert.equal(loadSave().seeds, 0); assert.equal(writeSave({}), false);
    const mem = {}; global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) }; const w = make(V1); assert(writeSave(w.sim.state)); assert(mem[SAVE_KEY]); assert.deepEqual(loadSave(), w.sim.state); global.localStorage = saved;
    // 很大的数不会加出圈
    const big = make({ ...V1, seeds: Number.MAX_SAFE_INTEGER }); big.sim.stroke(0, 5); assert.equal(big.sim.state.seeds, Number.MAX_SAFE_INTEGER);
  },
  '布置的检查：坏家具丢掉，花钱的收回柜子'() {
    const bowl = { key: 'bowl', x: 3, z: 1.5, r: 0 }, bottle = { key: 'bottle', x: 6, z: 1.5, r: 3 };
    let s = readSave({ ...V1, layouts: { rats: [bowl, bottle, { key: 'dig', x: 99, z: 0, r: 0 }, { key: 'sand', x: 0, z: 0, r: 0 }, { key: 'ghost', x: 0, z: 0 }, { key: 'house', x: 0, z: -2, r: 7, nest: 99 }] } });
    assert.deepEqual(s.layouts.rats.map((p) => p.key), ['bowl', 'bottle', 'house']); assert.equal(s.stock.dig, 1); assert.equal(s.layouts.rats[2].r, 3); assert.equal(s.layouts.rats[2].nest, 16);
    s = readSave({ ...V1, layouts: { rats: [bowl, { key: 'peas', x: 0, z: 0, r: 0 }] } }); assert.equal(s.layouts.rats, null); assert.equal(s.stock.peas, 1);
    const w = make(V1); assert.equal(w.sim.setLayout('rats', [bowl]), false); assert.equal(w.sim.setLayout('nowhere', []), false); assert(w.sim.setLayout('rats', [bowl, bottle])); assert.equal(w.sim.layout('rats').length, 2);
  },
  '瓜子：每 5 秒一颗，碎步也不丢'() {
    const w = make({}); let n = 0; for (let i = 0; i < 6000; i++) n += w.sim.stroke(3, 1 / 60, false);
    assert.equal(n, 20); assert.equal(w.sim.state.seeds, 20); assert.equal(w.sim.state.rubbed, 8);
    for (const bad of [NaN, -1, Infinity, 'x', undefined]) assert.equal(w.sim.stroke(0, bad), 0); assert.equal(w.sim.stroke(99, 1), 0); assert.equal(w.sim.state.seeds, 20);
  },
  '粮水垫料随时间下降，有底，加了就满'() {
    const w = make(V1), c = w.sim.care('rats'); w.sim.refill('rats', 'food'); w.sim.refill('rats', 'water'); w.sim.clean('rats');
    w.t += 10 * HOUR; w.sim.tick(1); assert(Math.abs(c.food - 0.5) < 0.01); assert(Math.abs(c.water - (1 - 10 / 26)) < 0.01); assert(Math.abs(c.clean - (1 - 10 / 96)) < 0.01);
    w.t += 90 * DAY; assert(w.sim.visit()); assert.equal(c.food, 0.02); assert.equal(c.water, 0.1); assert.equal(c.clean, 0.15);
    c.food = 0; assert.equal(c.food, 0.02); c.food = NaN; assert.equal(c.food, 0.02); assert(w.sim.refill('rats', 'food')); assert.equal(c.food, 1); assert.equal(w.sim.refill('rats', 'x'), false);
    c.food -= 0.1; assert(c.food > 0.99);
  },
  '钟往回拨、跨天、好多天没来'() {
    const w = make(V1); w.sim.refill('rats', 'food'); const food = w.sim.care('rats').food;
    w.t -= 40 * DAY; w.sim.tick(1); assert.equal(w.sim.care('rats').food, food); assert.equal(w.sim.state.seen, w.t); assert.equal(w.sim.today().length, 3);
    w.t += 400 * DAY; w.sim.visit(); w.t -= 399 * DAY; w.sim.visit(); w.sim.event('eat', { pet: 0 }); assert.equal(w.sim.today().length, 3);
    w.t = NaN; w.sim.tick(1); assert(Number.isFinite(w.sim.state.seen));
    const xp = w.sim.state.pets.map((p) => p.xp); w.t = T0 + 900 * DAY; w.sim.visit(); w.sim.state.pets.forEach((p, i) => assert(p.xp >= xp[i])); // 亲密度绝不掉
    // 做完没收的奖励第二天自动进罐子
    const v = make(V1, { seed: 5 }); v.sim.state.daily.tasks.forEach((q) => (q.have = 999)); const s0 = v.sim.state.seeds; v.t += DAY; v.sim.tick(1); assert.equal(v.sim.state.seeds, s0 + 8); assert.match(v.notices[0], /忘收/);
  },
  '今天的小事总是做得到'() {
    const seen = new Set();
    for (let n = 0; n < 400; n++) {
      const w = make(n % 2 ? V1 : {}, { seed: n + 1, at: T0 + n * DAY }), s = w.sim;
      if (n % 3 === 0) s.state.pets.forEach((p, i) => (p.xp = i * 25));
      if (n % 5 === 0) { const bare = [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }]; for (const h of HOMES) s.setLayout(h.key, bare); }
      if (n % 5 === 1) s.setLayout('rats', ['bowl', 'bottle', 'house', 'dig', 'shelf', 'peas', 'box', 'chew', 'wheel'].map((key, i) => ({ key, x: i - 4, z: 0, r: 0 })));
      if (n % 4 === 0) s.state.homes.pearl.clean = 0.3;
      s.state.daily.tasks = []; // 换了条件，重新抽一回
      const list = s.today(); assert.deepEqual(list.map((q) => q.id), ['care', 'play', 'watch']);
      for (const q of list) {
        seen.add(q.kind); assert(!/[{}]|undefined/.test(q.text), q.text);
        const keys = (s.layout(q.home) || goods.DEFAULT_KEYS[HOMES.find((h) => h.key === q.home).solo ? 'hamster' : 'rats'].map((key) => ({ key }))).map((p) => p.key), pets = q.pet !== null ? [q.pet] : HOMES.find((h) => h.key === q.home).pets;
        const need = { wheel: 'wheel', ratwheel: 'wheel', bath: 'sand', tunnel: 'tunnel', hammock: 'hammock', lookout: 'shelf', peas: 'peas', hide: 'box', chew: 'chew', ratdig: 'dig', nestplay: 'house' }[q.kind]; if (need) assert(keys.includes(need), q.kind);
        if (q.kind.startsWith('hand')) assert(pets.some((i) => s.bond(i).level >= 2));
        // 真的照着做一遍
        const p = pets[0], b = pets[1];
        const doIt = { food: () => s.refill(q.home, 'food'), water: () => s.refill(q.home, 'water'), clean: () => s.clean(q.home), weigh: () => s.weigh(p), stroke: () => s.stroke(p, 5, false), favourite: () => s.stroke(p, 5, true), treatsolo: () => s.closeAct(p, 'feed'), treat: () => s.event('treat', { pet: p, food: 'berry' }), nestplay: () => s.event('nest', { pet: p }), handsolo: () => s.event('hand', { pet: p }), tickle: () => s.closeAct(p, 'tickle'), wave: () => s.closeAct(p, 'wave'), peek: () => s.closeAct(p, 'peek'), stand: () => s.closeAct(p, 'stand'), drinks: () => s.event('drink', { pet: p }), eats: () => s.event('eat', { pet: p }), ratwheel: () => s.event('wheel', { pet: p }), digsolo: () => s.event('dig', { pet: p }), ratdig: () => s.event('dig', { pet: p }) }[q.kind] || (() => s.event(q.kind, { pet: p, with: b === undefined ? undefined : [b] }));
        for (let k = 0; k < 8; k++) doIt(); const now = s.today().find((t) => t.id === q.id); assert(now.done, q.kind + ' ' + q.text); assert.equal(now.have, now.need); const s0 = s.state.seeds; assert.equal(s.take(q.id), q.reward); assert.equal(s.take(q.id), 0); assert.equal(s.state.seeds, s0 + q.reward);
      }
    }
    assert.deepEqual(Object.keys(copy.TASKS).filter((k) => !seen.has(k)), []);
    // 不想做可以换
    { const { sim } = make(V1), a = sim.today(); assert(sim.swap('watch')); const b = sim.today(); assert.notEqual(a[2].kind, b[2].kind); assert.equal(a[0].kind, b[0].kind); sim.state.daily.tasks[0].have = 99; assert.equal(sim.swap('care'), false); assert.equal(sim.swap('x'), false); }
    // 家具半路收走，换一件做得到的
    const w = make(V1); w.sim.state.daily.tasks[2] = { kind: 'hammock', home: 'rats', pet: null, have: 0, taken: false }; w.sim.setLayout('rats', [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }]); assert.notEqual(w.sim.today()[2].kind, 'hammock');
  },
  '亲密度：当天递减但不归零，跨天恢复'() {
    const w = make({}); const gain = () => { const a = w.sim.state.pets[5].xp; for (let i = 0; i < 12; i++) w.sim.stroke(5, 5); return w.sim.state.pets[5].xp - a; };
    const a = gain(), b = gain(); for (let i = 0; i < 20; i++) gain(); const z = gain(); assert(a > b && b > z && z > 0); w.t += DAY; assert(Math.abs(gain() - a) < 1e-6);
    assert.equal(copy.TITLES.length, 6); assert.equal(STEPS.length, 6);
    const v = make({}); v.sim.state.pets[0].xp = 1e6; assert.deepEqual([v.sim.bond(0).level, v.sim.bond(0).progress], [5, 1]); assert.equal(v.sim.bond(99), null);
  },
  '买、收、摆、换垫料'() {
    const w = make({ ...V1, seeds: 100 }), s = w.sim, item = (k, h) => s.shop(h).find((q) => q.key === k);
    assert(item('dig', 'rats').locked); assert.match(item('dig', 'rats').why, /愿意靠近/); assert.equal(s.buy('dig', 'rats').ok, false); assert.equal(s.buy('hammock', 'syrian').ok, false); assert.equal(s.buy('chew').ok, false);
    let r = s.buy('chew', 'rats'); assert.deepEqual([r.ok, r.cost, r.from], [true, 2, 'new']); assert.equal(s.state.seeds, 98);
    assert(s.store('chew', 'rats')); assert.equal(item('chew', 'rats').stock, 1); r = s.buy('chew', 'pearl'); assert.deepEqual([r.ok, r.cost, r.from], [true, 0, 'stock']); assert.equal(item('chew', 'rats').stock, 0);
    assert.equal(s.store('bowl', 'rats'), false); assert.equal(s.store('nope', 'rats'), false); assert.equal(s.buy('wheel', 'rats').ok, false);
    assert.equal(s.buy('corn').ok, true); assert.equal(s.snacks()[1].left, 15); assert(s.useSnack('corn')); assert(s.useSnack('seed')); assert.equal(s.snacks()[1].left, 14); assert.equal(s.useSnack('x'), false);
    assert.equal(s.buy('paper', 'rats').cost, 20); assert.equal(s.bedding('rats').key, 'paper'); assert.equal(s.buy('aspen', 'rats').cost, 0); assert.equal(s.buy('paper', 'pearl').cost, 0); assert.equal(s.bedding('pearl').key, 'paper');
    assert.equal(s.buy('cushion').cost, 5); assert(s.state.owned.cushion && s.state.equipped.cushion); const poor = make({ ...V1, seeds: 1 }); assert.equal(poor.sim.buy('chew', 'rats').why, '还差 1 颗瓜子');
  },
  '舒适度的建议照做就能到 100'() {
    const w = make({ ...V1, seeds: 500 }); w.sim.state.pets.forEach((p) => (p.xp = 400));
    for (const h of HOMES) {
      const a = w.sim.comfort(h.key); w.sim.refill(h.key, 'food'); w.sim.refill(h.key, 'water'); w.sim.clean(h.key); assert(w.sim.comfort(h.key).score >= a.score);
      const k = [...goods.DEFAULT_KEYS[h.solo ? 'hamster' : 'rats'], 'dig', 'chew', 'millet']; w.sim.setLayout(h.key, k.map((key, i) => ({ key, x: i / 4, z: 0, r: 0, nest: 2 })));
      const b = w.sim.comfort(h.key); assert.equal(b.score, 100, JSON.stringify(b)); assert.equal(b.notes.length, 1);
    }
    assert.equal(w.sim.comfort('x'), null);
  },
  '仓鼠不会被写进群居的事，乱七八糟的事件不出错'() {
    const w = make(V1); for (const k of ['groom', 'huddle', 'play', 'chase', 'greet']) w.sim.event(k, { pet: 9, with: [10] }); w.sim.event('steal', { pet: 9, with: [0] }); assert.equal(w.sim.diary().length, 0);
    for (const k of ['eat', 'nope', '__proto__', 'toString', 5, null, undefined]) for (const d of [undefined, null, 5, {}, { pet: -1 }, { pet: 'a' }, { pet: 1.5 }, { pet: 0, with: 'x', item: '__proto__', food: 'toString' }, { pet: 0, with: [0, 0, 99], sec: NaN }]) w.sim.event(k, d);
    w.sim.closeAct(0, 'constructor'); w.sim.closeAct(77, 'feed'); w.sim.closeAct(9, 'tickle'); assert.equal(w.sim.weigh(77), null); assert.equal(w.sim.diary().some((q) => /挠布丁/.test(q.text)), false);
  },
  '日记：一天不超过 14 条、不重样，只留 30 天，模板都能填满'() {
    const w = make(V1, { seed: 9 }), r = rng(3), kinds = [...Object.keys(copy.LINES)]; let total = 0; const texts = new Set();
    for (let d = 0; d < 45; d++) {
      w.t = T0 + d * DAY; for (let k = 0; k < 500; k++) {
        w.t += 20e3 + r() * 40e3; const pet = Math.floor(r() * 12), mates = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((j) => j !== pet && r() < 0.3), kind = kinds[Math.floor(r() * kinds.length)];
        if (['tickle', 'wave', 'peek', 'stand'].includes(kind)) w.sim.closeAct(pet, kind); else w.sim.event(kind, { pet, with: mates, item: 'house', food: 'corn', sec: 8 });
      }
      const mine = w.sim.diary().filter((q) => q.day === w.sim.state.daily.day); assert(mine.length >= 8 && mine.length <= 14, mine.length); assert.equal(new Set(mine.map((q) => q.text)).size, mine.length); const ids = w.sim.state.diary.filter((q) => q.day === w.sim.state.daily.day).map((q) => q.id); const plain = ids.filter((x) => !/^(lv|secret|gift)/.test(x)); assert.equal(new Set(plain).size, plain.length); total += mine.length; mine.forEach((q) => texts.add(q.text));
      for (const q of mine) { assert(!/[{}]|undefined|NaN/.test(q.text), q.text); assert(q.pets.length); }
    }
    assert(new Set(w.sim.diary().map((q) => q.day)).size <= 30); const kb = JSON.stringify(w.sim.state).length / 1024; assert(kb < 90, kb); return `45 天 ${total} 条，不同的句子 ${texts.size} 句，存档 ${kb.toFixed(0)}K 字符`;
  },
  '小收藏：18 种都有鼠会送，3 级以上才送，一天至多两件'() {
    for (let i = 0; i < 12; i++) assert(goods.GIFTS.filter((g) => g.from.includes(i)).length >= 3, PETS[i].name); assert(goods.GIFTS.length >= 12); assert.equal(new Set(goods.GIFTS.map((g) => g.key)).size, goods.GIFTS.length);
    const w = make(V1); assert.equal(w.sim.event('gift', { pet: 5 }), null); w.sim.state.pets.forEach((p) => (p.xp = 400)); let days = 0;
    while (w.sim.gifts().some((g) => !g.found) && days < 60) { const had = w.sim.gifts().reduce((n, g) => n + g.count, 0); for (let i = 0; i < 12; i++) if (w.sim.event('gift', { pet: (i * 5 + days) % 12 })) w.sim.event('gift', { pet: (i * 5 + days) % 12 }); assert(w.sim.gifts().reduce((n, g) => n + g.count, 0) - had <= 2); w.t += DAY; days++; }
    assert(days < 60); return `全是最熟的话 ${days} 天集齐`;
  },
  '新玩家引导一句一句走，做了就过'() {
    const w = make({}), s = w.sim; assert.match(s.visit(), /九只大鼠/); assert.equal(s.guide().id, 'refill'); s.refill('rats', 'food'); assert.equal(s.guide().id, 'close'); assert.match(s.guide().text, /摸摸糯米/); s.closeAct(0, 'wave'); s.stroke(0, 3, false); assert.equal(s.guide().id, 'close'); s.stroke(0, 2.1, false); assert.equal(s.guide().id, 'treat'); s.event('treat', { pet: 1, food: 'seed' }); assert.equal(s.guide().id, 'touch'); s.event('petted', { pet: 0, sec: 6 }); assert.equal(s.guide().id, 'task'); s.state.daily.tasks[0].have = 9; s.take('care'); assert.equal(s.guide(), null); assert.equal(again(w).sim.guide(), null);
    s.restartGuide(); assert.equal(s.guide().id, 'refill'); s.passGuide(); assert.equal(s.guide().id, 'close'); s.skipGuide(); assert.equal(s.guide(), null); s.passGuide(); assert.equal(s.guide(), null);
  },
  '抱着摸过的一定进日记，满了也挤得进去'() {
    for (let n = 1; n < 40; n++) {
      const w = make(V1, { seed: n }), s = w.sim, pet = n % 12, mine = () => s.diary().filter((q) => q.pets[0] === pet && copyOf(q.text));
      const copyOf = (t) => s.state.diary.some((q) => q.text === t && q.id.startsWith('close:'));
      if (n % 3 === 0) for (let k = 0; k < 600; k++) { w.t += 60e3; s.event(['eat', 'dig', 'wheel', 'nest', 'sleep', 'toy', 'treat'][k % 7], { pet: (pet + 1 + (k % 7)) % 12, item: 'house', food: 'corn' }); }
      s.stroke(pet, 4, true); assert.equal(mine().length, 0); w.t += 9000; s.tick(1); assert.equal(mine().length, 0); // 才四秒，不写
      for (let k = 0; k < 8; k++) { w.t += 1000; s.stroke(pet, 1, n % 2 === 0); if (k % 3 === 0) s.brux(pet); } assert.equal(mine().length, 0);
      const q = s.rise(); assert.equal(Math.round(q.sec), 8); assert.equal(q.i, pet); assert.equal(mine().length, 1, 'seed ' + n); assert(!/[{}]|undefined/.test(mine()[0].text), mine()[0].text);
      assert.equal(s.rise(), null); assert(s.diary().filter((e) => e.day === s.state.daily.day).length <= 14);
      // 换一只就算上一回摸完了
      const other = (pet + 1) % 12; s.stroke(other, 5, true); s.stroke(other, 5, true); s.stroke(pet, 0.1, false); assert(s.state.diary.some((e) => e.id.startsWith('close:') && e.pets[0] === other));
    }
  },
  '特写里不凭空给东西，记着等它回窝叼来'() {
    let asked = 0; for (let n = 1; n < 30; n++) {
      const got = [], w = make(V1, { seed: n }); const sim = createSim({ save: w.sim.state, now: () => w.t, random: rng(n), onNotice: (x) => w.notices.push(x), onGift: (g) => got.push(g) }); sim.state.pets[5].xp = 120;
      for (let k = 0; k < 60; k++) { w.t += 1000; sim.stroke(5, 1, true); } assert.equal(got.length, 0); assert.equal(sim.gifts().filter((g) => g.found).length, 0);
      if (!sim.wantsGift(5)) continue; asked++; assert(w.notices.some((t) => /可可/.test(t) && /窝/.test(t))); assert(sim.giftDue(5)); const g = sim.event('gift', { pet: 5 }); assert(g.first); assert.equal(got.length, 1); assert.equal(sim.wantsGift(5), false); assert.deepEqual(sim.wanting(), []);
    } assert(asked > 10); return `29 回里 ${asked} 回想送`;
  },
  '十二只都摸过的那句话，从哪条路凑齐都不丢'() {
    const most = ((1 << 12) - 1) & ~(1 << 11), ways = [(s) => s.touch(11), (s) => s.event('petted', { pet: 11, sec: 2 }), (s) => s.closeAct(11, 'feed'), (s) => s.stroke(11, 1, false)];
    for (const go of ways) { const w = make({ ...V1, pats: most }); assert.equal(w.sim.finale(), ''); go(w.sim); assert.match(w.sim.finale(), /我也是/); const v = again(w); assert.match(v.sim.finale(), /我也是/); v.sim.finaleSeen(); assert.equal(v.sim.finale(), ''); assert(v.sim.diary().some((q) => /我也是/.test(q.text))); assert.equal(again(v).sim.finale(), ''); }
    assert.match(make({ ...V1, pats: 4095 }).sim.finale(), /我也是/); // 早就凑齐、没看到的
  },
  '没吃的零食能退回罐子'() {
    const { sim } = make(V1); assert(sim.useSnack('berry')); assert.equal(sim.state.snacks.berry, 4); assert(sim.returnSnack('berry')); assert.equal(sim.state.snacks.berry, 5); assert.equal(sim.returnSnack('seed'), false); assert.equal(sim.returnSnack('x'), false);
  },
  '两个页面同时开着，旧的不盖掉新的'() {
    const saved = global.localStorage, mem = {}; global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)) };
    const load = () => { const x = new Module('tab'); x._compile(code, path.join(root, 'sim.bundle.cjs')); return x.exports.store; };
    try {
      const a = load(), b = load(), sa = a.loadSave(); assert.equal(a.writeSave(sa), true); const sb = b.loadSave(); sb.seeds = 12; assert.equal(b.writeSave(sb), true);
      assert.equal(a.isStale(), true); assert.equal(a.writeSave(sa), 'stale'); assert.equal(JSON.parse(mem[a.SAVE_KEY]).seeds, 12); assert.equal(b.writeSave(sb), true);
      const c = load(); assert.equal(c.loadSave().seeds, 12); assert.equal(c.isStale(), false); assert.equal(c.writeSave(c.loadSave()), true); assert.equal(b.isStale(), true);
      delete mem[a.WHO_KEY]; assert.equal(a.writeSave(sa), true); // 旧版存档没有这一项，照常写
    } finally { global.localStorage = saved; }
  },
  '体重在合理范围，天天有点出入'() {
    const w = make(V1), lim = [[250, 350], [250, 350], [450, 600], [140, 200], [250, 350], [250, 350], [450, 600], [250, 350], [250, 350], [120, 150], [35, 50], [35, 50]], all = new Set();
    for (let d = 0; d < 30; d++) { lim.forEach(([a, b], i) => { const q = w.sim.weigh(i); assert(q.g >= a && q.g <= b, PETS[i].name + q.g); assert(!/[{}]/.test(q.text)); if (!i) all.add(q.g); }); w.t += DAY; } assert(all.size > 3);
  },
  '开门那句各种情况都通顺'() {
    const out = new Set(); for (let n = 0; n < 300; n++) { const w = make(V1, { seed: n + 1 }); w.sim.visit(); if (n % 2) { w.sim.refill('rats', 'food'); w.sim.refill('rats', 'water'); } w.t += [1e4, 1, 4, 11, 13, 25, 100][n % 7] * (n % 7 ? HOUR : 1); const t = w.sim.visit(); assert(t && !/[{}]|undefined/.test(t)); out.add(t); } assert(out.size > 40);
  },
  '文案干净'() {
    const all = []; (function walk(v) { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })({ copy, GIFTS: goods.GIFTS });
    for (const t of all) assert(!/治愈|温馨|陪伴|每一天|！|守护|美好|小确幸|萌|\p{Extended_Pictographic}/u.test(t), t);
    const lines = all.filter((t) => t.length > 8); assert.equal(new Set(lines).size, lines.length, lines.find((t, i) => lines.indexOf(t) !== i)); copy.OWN.forEach((o, i) => { for (const [k, v] of Object.entries(o)) { assert(copy.LINES[k], k); for (const l of v) assert((Array.isArray(l) ? l[1] : l).includes(PETS[i].name), l); } });
    assert.equal(copy.OWN.length, 12); assert.equal(copy.CLOSE.length, 12); assert.equal(copy.LIKES.length, 12); return `${lines.length} 句`;
  },
};

if (!process.argv.includes('--play')) {
  let bad = 0; for (const [n, f] of Object.entries(tests)) { try { const r = f(); console.log('ok  ', n, r ? '· ' + r : ''); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } }
  console.log(bad ? `${bad} 项没过` : '全部通过'); process.exitCode = bad ? 1 : 0;
} else play();

// —— 模拟玩家 ——
// 一场里：约三成时间在摸，其余看和玩。小窝里的事件频率按一只鼠每分钟约 0.8 件算。有余钱就买想买的。
function play() {
  for (const mins of [5, 15, 40]) {
    const w = make({}, { seed: mins }), r = rng(mins * 7), s = w.sim, rows = []; let earned = 0, tasks = 0, days = {};
    const spend = () => { for (const h of HOMES) for (const it of s.shop(h.key)) if (it.kind === 'furniture' && it.cost && !it.count && !it.locked) { const b = s.buy(it.key, h.key); if (b.ok) { const now = s.layout(h.key) || goods.DEFAULT_KEYS[h.solo ? 'hamster' : 'rats'].map((key) => ({ key, x: 0, z: 0, r: 0 })); s.setLayout(h.key, [...now, { key: it.key, x: 0, z: 0, r: 0 }]); } } for (const it of s.shop()) if ((it.kind === 'bedding' || it.kind === 'decor') && !it.owned && !it.locked) s.buy(it.key, 'rats'); };
    for (let d = 0; d < 60; d++) {
      w.t = T0 + d * DAY + 11 * HOUR; s.visit(); const s0 = s.state.seeds; for (const h of HOMES) { s.refill(h.key, 'food'); s.refill(h.key, 'water'); if (s.care(h.key).clean < 0.3) s.clean(h.key); }
      let got = 0; const pets = PETS.map((_, i) => i).sort((a, b) => (r() - 0.5) + (a === 5 ? -0.3 : 0) - (b === 5 ? -0.3 : 0)).slice(0, mins < 10 ? 4 : 12);
      const ratsOnly = () => Math.floor(r() * 9);
      for (let sec = 0; sec < mins * 60; sec += 5) {
        w.t += 5000; const pet = pets[Math.floor(sec / 45) % pets.length];
        if (r() < 0.3) s.stroke(pet, 5, r() < 0.4);
        else if (r() < 0.12) s.closeAct(pet, ['feed', 'berry', 'wave', 'peek', 'stand'][Math.floor(r() * 5)]);
        else if (r() < 0.1) s.event('hand', { pet }); else if (r() < 0.1) s.event('toy', { pet: ratsOnly() });
        if (r() < 0.6) { const a = ratsOnly(), b = (a + 1 + Math.floor(r() * 8)) % 9; s.event(['eat', 'drink', 'wheel', 'groom', 'play', 'chase', 'greet', 'tunnel', 'hammock', 'sleep', 'huddle', 'nest', 'dig'][Math.floor(r() * 13)], { pet: a, with: [b], item: 'house' }); }
        if (r() < 0.12) s.event(['wheel', 'bath', 'hoard', 'dig', 'eat'][Math.floor(r() * 5)], { pet: 9 + Math.floor(r() * 3) });
      }
      for (const q of s.today()) { if (q.kind === 'weigh') s.weigh(q.pet); if (q.kind === 'treatsolo') s.closeAct(q.pet, 'feed'); if (['wave', 'peek', 'tickle', 'stand'].includes(q.kind)) s.closeAct(q.pet, q.kind); }
      for (const q of s.today()) if (s.take(q.id)) { tasks++; }
      earned += s.state.seeds - s0; spend();
      const lv = PETS.map((_, i) => s.bond(i).level), mark = (k, ok) => { if (ok && !days[k]) days[k] = d + 1; }; for (let l = 1; l <= 5; l++) { mark(`首只${l}级`, lv.some((x) => x >= l)); mark(`全员${l}级`, lv.every((x) => x >= l)); }
      const left = HOMES.flatMap((h) => s.shop(h.key).filter((q) => q.kind === 'furniture' && q.cost && !q.count)); mark('大鼠家配齐', !s.shop('rats').some((q) => q.kind === 'furniture' && q.cost && !q.count)); mark('四家配齐', !left.length); mark('垫料配齐', s.shop().filter((q) => q.kind === 'bedding').every((q) => q.owned)); mark('收藏集齐', s.gifts().every((g) => g.found));
      if ([1, 2, 3, 5, 7, 10, 14, 21, 28, 42, 60].includes(d + 1)) rows.push({ 天: d + 1, 累计挣: earned, 余: s.state.seeds, 小事: tasks, 家具未买: left.length, 收藏: s.gifts().filter((g) => g.found).length, 日记当天: s.diary().filter((q) => q.day === s.state.daily.day).length, 喜好: PETS.reduce((n, _, i) => n + s.likes(i).filter((l) => l.known).length, 0) + '/60', 亲密度: lv.join('') });
    }
    console.log(`\n每天 ${mins} 分钟`); console.table(rows); console.log(days);
    if (process.argv.includes('--diary')) { const all = s.diary().slice(-30); for (const q of all) console.log(q.day, q.time, q.text); }
  }
}
