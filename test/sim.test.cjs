// node test/sim.test.cjs            跑测试
// node test/sim.test.cjs --play     模拟每天玩 5 / 15 / 40 分钟，打印几周的曲线
const assert = require('assert'), fs = require('fs'), path = require('path'), Module = require('module');
const root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({
  stdin: { contents: `export * from './src/sim/sim.js'; export * as store from './src/store.js'; export * as goods from './src/sim/goods.js'; export * as look from './src/sim/styles.js'; export * as copy from './src/sim/copy.js'; export * as pages from './src/sim/guide.js'; export * as levels from './src/home/levels.js'; export { PETS, HOMES } from './src/pets.js';`, resolveDir: root },
  bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8',
}).outputFiles[0].text;
const m = new Module('sim'); m._compile(code, path.join(root, 'sim.bundle.cjs'));
const { look: dress, createSim, STEPS, store, goods, copy, pages, levels, PETS, HOMES } = m.exports;
const { readSave, loadSave, writeSave, SAVE_KEY } = store;

const rng = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const HOUR = 3600e3, DAY = 24 * HOUR, T0 = new Date(2026, 2, 2, 9, 0).getTime();
function make(raw, { at = T0, seed = 1 } = {}) {
  const w = { t: at, notices: [], lines: [], saves: 0, pages: [], busy: false };
  w.sim = createSim({ save: readSave(raw), now: () => w.t, random: rng(seed), onChange: () => w.saves++, onNotice: (x) => w.notices.push(x), onDiary: (x) => w.lines.push(x), onPage: (x) => (w.busy ? false : void w.pages.push(x)) });
  return w;
}
const again = (w, o) => make(JSON.parse(JSON.stringify(w.sim.state)), { at: w.t, ...o });
const V1 = { version: 1, which: 2, mute: false, night: true, music: true, pats: 63, rubbed: 7, seeds: 41, remainder: 3.2, noticed: true, owned: { blanket: true, cushion: false, lamp: true }, equipped: { blanket: true, cushion: false, lamp: false, nest: true, hood: false } };
const OLD = Object.keys(V1);
// 2.0 的存档：十二只都在，没有 here / steps；里面还有已经拿掉的“伸手”
const TWO = {
  ...V1, pats: 2087, auto: false, home: 'pearl', seen: T0 - 20 * HOUR, guide: 99, finale: 0,
  homes: { rats: { food: 0.5, water: 0.5, clean: 0.6 }, syrian: { food: 0.4, water: 0.6, clean: 0.7 }, pearl: { food: 0.3, water: 0.6, clean: 0.5 }, striped: { food: 0.9, water: 0.9, clean: 0.9 } },
  layouts: { rats: null, syrian: null, pearl: null, striped: null }, stock: { chew: 1 }, snacks: { corn: 5, berry: 2, yogurt: 0 }, bedding: { owned: { paper: true }, use: { rats: 'paper' } },
  pets: PETS.map((_, i) => ({ xp: i * 9, used: { hand: 7, stroke: 4 }, counts: { hand: 3, rub: 40 }, gift: '', weighed: 0 })),
  daily: { day: '2026-03-01', gifts: 0, prev: ['handsolo'], tasks: [{ kind: 'food', home: 'pearl', pet: null, have: 1, taken: true }, { kind: 'hand', home: 'rats', pet: null, have: 1, taken: false }, { kind: 'bath', home: null, pet: 10, have: 0, taken: false }] },
  diary: [{ day: '2026-03-01', time: '20:11', text: '可可钻进你袖口，鼻子从另一边拱出来。', pets: [5], id: 'hand:p5.1' }], gifts: { button: { n: 1, pet: 8, day: '2026-03-01' } },
};
const FULL = { ...V1, guide: 99 }; // 只要有一个 2.0 的字段就算
const START = store.START, ORDER = store.ORDER, GATES = store.GATES, ALL = 4095, bits = (a) => a.reduce((n, i) => n | (1 << i), 0);
const said = (s) => [s.visit(), s.hello().line, ...HOMES.flatMap((h) => s.comfort(h.key)?.notes || []), ...s.today().map((q) => q.text), ...s.diary().map((q) => q.text), ...[undefined, 'rats', ...s.homes()].flatMap((h) => s.shop(h).map((q) => q.why)), ...s.gifts().flatMap((g) => g.from), s.guide()?.text || '', s.next()?.text || '', s.headcount('rats'), Object.values(s.restartText()).join(''), JSON.stringify(s.book())];
const clean = (s, more = []) => { const gone = PETS.filter((_, i) => !s.here(i)); for (const t of [...said(s), ...more]) for (const p of gone) assert(!t.includes(p.name), `${p.name}还没来：${t}`); };

const tests = {
  '款式表没有写错的'() {
    const { TABLES, SETS, CATS, KINDS, STYLES, TONES, kindOf, itemOf } = dress;
    for (const type in TABLES) for (const of in TABLES[type]) {
      const L = TABLES[type][of]; assert(L.length, of); assert(!L[0].cost && !L[0].gift, `${of} 的第一项得是白送的`); assert.equal(new Set(L.map((q) => q.k)).size, L.length); assert.equal(new Set(L.map((q) => q.name)).size, L.length);
      for (const q of L) { assert(/^[a-z]+$/.test(q.k) && q.name && q.sw.length > 1 && q.sw.every((c) => /^#[0-9a-f]{6}$/.test(c)), `${of}.${q.k}`); assert((q.cost || 0) <= (q.old ? 8 : 4)); assert(q.tone.split(' ').every((x) => TONES.includes(x))); assert(!/治愈|梦幻|ins/.test(q.name)); }
    }
    for (const type in SETS) for (const q of SETS[type]) { assert(q.name && TONES.includes(q.tone)); for (const p in q.parts) assert(itemOf(type, p, q.parts[p]), `${q.k}.${p}`); }
    for (const k in STYLES) assert(goods.FURNITURE[k], k);
    for (const g of goods.GOODS) assert(KINDS.some((c) => c.key === kindOf(g)), g.key);
    assert.deepEqual(CATS.map((c) => c.name), ['家具', '垫料', '装扮', '房子']); for (const k of KINDS) assert(goods.GOODS.some((g) => g.kind === 'furniture' && kindOf(g) === k.key), k.key);
  },
  '旧存档推出特写布置，旧开关还照原样'() {
    const s = (owned, equipped) => readSave({ version: 1, owned, equipped });
    let t = s({ blanket: true, lamp: true }, { blanket: true, lamp: true, nest: true }); assert.deepEqual(t.scene, { blanket: 'green', cushion: 'linen', light: 'lamp', shelter: 'nest', back: 'room', toy: 'none' }); assert(t.equipped.blanket && t.equipped.lamp && t.equipped.nest && !t.equipped.hood);
    t = s({}, { nest: true, hood: true }); assert.equal(t.scene.shelter, 'both'); assert(t.equipped.nest && t.equipped.hood);
    t = s({}, {}); assert.deepEqual(t.scene, { blanket: 'white', cushion: 'linen', light: 'none', shelter: 'none', back: 'room', toy: 'none' });
  },
  '坏数据当缺省，已经有的不丢'() {
    for (const bad of [null, 3, [], 'x', { rats: 4, zz: { wall: 'sky' } }, { rats: { wall: 'nope', roof: ['sky'], __proto__: 1 } }]) {
      const t = readSave({ version: 1, look: bad, scene: bad, wear: bad }); assert.deepEqual(t.look.rats, {}); assert.equal(t.scene.blanket, 'white'); assert.deepEqual(t.wear, { got: { style: {}, look: {}, scene: {} }, kept: {} });
    }
    const t = readSave({ version: 1, look: { rats: { wall: 'cloud', floor: 'zz' } }, wear: { got: { style: { house: ['berry', 'berry', 'zz'], no: ['a'] } } } });
    assert.deepEqual(t.look.rats, { wall: 'cloud' }); assert.deepEqual(t.wear.got.look, { wall: ['cloud'] }); assert.deepEqual(t.wear.got.style, { house: ['berry'] }); assert.deepEqual(readSave(JSON.parse(JSON.stringify(t))), t);
  },
  '换款式：买、换回、收起来再拿出来'() {
    const w = make({ version: 1, seeds: 9, guide: 99, pats: 1 }), s = w.sim, at = (k) => s.layout('rats').findIndex((p) => p.key === k); assert(s.setLayout('rats', goods.GROUND.map((p) => ({ ...p }))));
    const n = at('house'), c = s.styles('house').find((q) => q.k === 'berry'); assert(!c.owned && c.cost); assert.equal(s.setStyle('rats', n, 'berry').ok, false); assert(s.buyStyle('style', 'house', 'berry').ok); assert.equal(s.state.seeds, 9 - c.cost); assert(s.buyStyle('style', 'house', 'berry').cost === 0);
    assert(s.setStyle('rats', n, 'berry').ok); assert.equal(s.styleOf('rats', n), 'berry'); assert.equal(s.setStyle('rats', n, 'nope').ok, false);
    const v = again(w).sim; assert.equal(v.styleOf('rats', n), 'berry'); assert(v.setStyle('rats', n, dress.STYLES.house[0].k).ok); assert(!('s' in v.layout('rats')[n])); assert(v.styles('house').find((q) => q.k === 'berry').owned);
    v.store('house', 'rats', 'berry'); assert.equal(v.keptStyle('house'), 'berry'); const z = make(JSON.parse(JSON.stringify(v.state))).sim; const r = z.buy('house', 'rats'); assert(r.ok && !r.cost); assert.equal(r.style, 'berry');
  },
  '整套：付一次，名下都有了，每家各穿各的'() {
    const w = make({ ...FULL, seeds: 40 }), s = w.sim, q = s.sets('look', 'rats').find((x) => x.k === 'berry'), before = s.state.seeds, r = s.buySet('look', 'berry', 'rats'); assert(r.ok); assert.equal(s.state.seeds, before - q.cost);
    assert.equal(s.look('rats').wall, 'berry'); assert.equal(s.look('syrian').wall, dress.LOOK.wall.items[0].k); assert(s.sets('look', 'rats').find((x) => x.k === 'berry').use); assert(s.setLook('rats', { wall: dress.LOOK.wall.items[0].k }).ok); assert(!('wall' in s.state.look.rats));
    const p = s.buySet('scene', 'peach'); assert(p.ok); assert(s.state.equipped.nest && s.state.equipped.cushion && s.state.owned.cushion); assert.equal(make({ version: 1, seeds: 0 }).sim.buySet('scene', 'peach').ok, false); assert.equal(s.setScene({ blanket: 'nope' }).ok, false);
  },
  '随手一搭只用已经有的'() {
    const w = make({ ...FULL, seeds: 5 }), s = w.sim, slots = [...s.lookParts('rats').map((p) => ({ type: 'look', of: p.part })), { type: 'style', of: 'house' }, { type: 'scene', of: 'cushion' }]; let prev = slots.map(({ type, of }) => dress.itemOf(type, of).k); const seen = new Set();
    for (let i = 0; i < 40; i++) { const m = s.mix(slots, prev); slots.forEach(({ type, of }, k) => assert(s.owns(type, of, m.picks[k]), `${of} ${m.picks[k]}`)); seen.add(m.picks.join()); prev = m.picks; } assert(seen.size > 1); assert.equal(s.state.seeds, 5);
  },
  '过场：存档里记着看过哪些，老存档不补开场'() {
    const film = (raw) => readSave(raw).film;
    assert.deepEqual(film(null), { mode: 'full', seen: { open: false, finale: false } });
    assert.deepEqual(film(V1).seen, { open: true, finale: false }); assert.deepEqual(film({ ...FULL, finale: 2 }).seen, { open: true, finale: true });
    assert.deepEqual(film({ ...FULL, film: { mode: 'brief', seen: { open: false, finale: true } } }), { mode: 'brief', seen: { open: false, finale: true } });
    for (const bad of [7, 'x', null, [], { mode: 9, seen: 3 }, { mode: 'no', seen: { open: 1, finale: 'y' } }]) assert.deepEqual(film({ ...FULL, film: bad }), { mode: 'full', seen: { open: true, finale: false } });
    const w = make({ ...FULL, film: { mode: 'brief', seen: { open: true, finale: true } } }); w.sim.restart(); assert.deepEqual(w.sim.state.film, { mode: 'brief', seen: { open: false, finale: false } });
  },
  '过场：熟到头的那一下每只只有一回，早就熟到头的不补'() {
    const pets = PETS.map((_, i) => ({ xp: i === 5 ? STEPS[5] - 0.5 : i === 1 ? STEPS[5] + 9 : 0 }));
    const w = make({ ...FULL, pets }), s = w.sim; assert(!s.kissDue(1)); assert(!s.kissDue(5)); assert(!s.kissDue(99));
    for (let k = 0; k < 40 && s.bond(5).level < 5; k++) { s.stroke(5, 5, true); w.t += 5000; } assert.equal(s.bond(5).level, 5); assert(s.kissDue(5));
    assert(again(w).sim.kissDue(5)); // 没来得及演就关了页面，下回还欠着
    s.kissed(5); assert(!s.kissDue(5)); assert(!again(w).sim.kissDue(5)); assert.equal(readSave({ ...FULL, pets, kissed: 'x' }).kissed, 2); assert.equal(readSave({ ...FULL, kissed: 1e6 }).kissed & ~4095, 0);
  },
  '家具表和小窝的 CATALOG 一致'() {
    const src = fs.readFileSync(path.join(root, 'src/home/furniture.js'), 'utf8'), cat = {};
    const extra = fs.readFileSync(path.join(root, 'src/home/pieces-sleep.js'), 'utf8'), body = src.slice(src.indexOf('export const CATALOG'), src.indexOf('export function makeFurniture')) + extra.slice(extra.indexOf('export const SLEEP_NEW'));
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
      const w = make(raw); w.sim.visit(); w.sim.tick(1); for (const h of HOMES) { const c = w.sim.comfort(h.key); assert(w.sim.homes().includes(h.key) ? c.score >= 0 && c.score <= 100 && c.notes.length : c === null); w.sim.shop(h.key); }
      w.sim.stroke(0, 6, true); w.sim.event('treat', { pet: 1, food: 'seed' }); assert.equal(w.sim.today().length, 3); w.sim.diary(); w.sim.gifts(); clean(w.sim, w.lines.map((q) => q.text)); w.sim.next(); w.sim.welcome(); assert.equal(w.sim.state.here & bits(START), bits(START)); PETS.forEach((_, i) => { w.sim.likes(i); if (w.sim.here(i)) assert(w.sim.weigh(i).g > 0); else assert.equal(w.sim.weigh(i), null); assert(w.sim.bond(i).level >= 0); });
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
  '留下的痕迹：啃过的、铺的、地上的都存得住，坏的丢掉'() {
    const bowl = { key: 'bowl', x: 3, z: 1.5, r: 0 }, bottle = { key: 'bottle', x: 6, z: 1.5, r: 3 }, chew = { key: 'chew', x: 0, z: 3, r: 0, worn: 12 }, house = { key: 'house', x: -4, z: -2, r: 0, nest: 9 };
    const s = readSave({ ...V1, layouts: { rats: [bowl, bottle, chew, house], syrian: [{ ...bowl, x: 2 }, { ...bottle, x: 4 }, { ...house, x: -3, worn: 'x' }] }, marks: { rats: { husks: [[1, 2, 0], [99, 0, 0], ['a', 1], null], papers: [[0, 0]], treats: [['seed', 1, 1, 0], ['ghost', 1, 1, 0], 'x'] }, syrian: 5, ghost: {} } });
    assert.equal(s.layouts.rats[2].worn, 12); assert.equal(s.layouts.rats[3].nest, 9); assert.equal(s.layouts.syrian[2].worn, undefined);
    assert.deepEqual(s.marks.rats, { husks: [[1, 2, 0]], papers: [[0, 0, 0]], treats: [['seed', 1, 1, 0]] }); assert.deepEqual(s.marks.syrian, { husks: [], papers: [], treats: [] }); assert.deepEqual(readSave(JSON.parse(JSON.stringify(s))), s);
    assert.deepEqual(readSave(V1).marks.rats, { husks: [], papers: [], treats: [] }); // 老存档
  },
  '布置的检查：坏家具丢掉，花钱的收回柜子'() {
    const bowl = { key: 'bowl', x: 3, z: 1.5, r: 0 }, bottle = { key: 'bottle', x: 6, z: 1.5, r: 3 };
    let s = readSave({ ...V1, layouts: { rats: [bowl, bottle, { key: 'dig', x: 99, z: 0, r: 0 }, { key: 'sand', x: 0, z: 0, r: 0 }, { key: 'ghost', x: 0, z: 0 }, { key: 'house', x: 0, z: -2, r: 7, nest: 99 }] } });
    assert.deepEqual(s.layouts.rats.map((p) => p.key), ['bowl', 'bottle', 'house']); assert.equal(s.stock.dig, 1); assert.equal(s.layouts.rats[2].r, 3); assert.equal(s.layouts.rats[2].nest, 36);
    s = readSave({ ...V1, layouts: { rats: [bowl, { key: 'peas', x: 0, z: 0, r: 0 }] } }); assert.equal(s.layouts.rats, null); assert.equal(s.stock.peas, 1);
    const w = make(V1); assert.equal(w.sim.setLayout('rats', [bowl]), false); assert.equal(w.sim.setLayout('nowhere', []), false); assert(w.sim.setLayout('rats', [bowl, bottle])); assert.equal(w.sim.layout('rats').length, 2);
  },
  '款式：认得的留着，认不出的回到原来那款，一件不丢'() {
    const L = [{ key: 'bowl', x: 3, z: 1.5, r: 0, s: 'daisy' }, { key: 'bottle', x: 6, z: 1.5, r: 3, s: 'ears' }, { key: 'wheel', x: 4, z: -3, r: 0, s: 'constructor' }, { key: 'dig', x: -4, z: 2, r: 0, s: 7 }, { key: 'rug', x: 0, z: 3, r: 0, s: 'patch' }, { key: 'bridge', x: 0, z: 0, r: 0 }];
    const s = readSave({ ...V1, layouts: { rats: L } }); assert.deepEqual(s.layouts.rats.map((p) => [p.key, p.s]), [['bowl', 'daisy'], ['bottle', undefined], ['wheel', undefined], ['dig', undefined], ['rug', 'patch'], ['bridge', undefined]]);
    assert.deepEqual(readSave(JSON.parse(JSON.stringify(s))).layouts.rats, s.layouts.rats);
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
      const w = make([{}, FULL, V1, { ...V1, steps: 9, here: bits([...START, 9]) }][n % 4], { seed: n + 1, at: T0 + n * DAY }), s = w.sim;
      if (n % 3 === 0) s.state.pets.forEach((p, i) => (p.xp = i * 25));
      if (n % 5 === 0) { const bare = [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }]; for (const h of s.homes()) s.setLayout(h.key, bare); }
      if (n % 5 === 1) s.setLayout('rats', ['bowl', 'bottle', 'house', 'dig', 'shelf', 'peas', 'box', 'chew', 'wheel'].map((key, i) => ({ key, x: i - 4, z: 0, r: 0 })));
      if (n % 3 === 0) for (const h of s.homes()) s.state.homes[h].clean = 0.3; if (n % 6 === 0) { s.state.house = 'van'; s.state.houses.van = { layout: null, floors: { want: 0, seen: 2 } }; } // 露营车不铺垫料，那件小事叫扫一扫
      s.state.daily.tasks = []; // 换了条件，重新抽一回
      const list = s.today(); assert.deepEqual(list.map((q) => q.id), ['care', 'play', 'watch']);
      for (const q of list) {
        seen.add(/扫一扫/.test(q.text) ? 'sweep' : q.kind); assert(!/[{}]|undefined/.test(q.text), q.text);
        const keys = (s.layout(q.home) || goods.DEFAULT_KEYS[HOMES.find((h) => h.key === q.home).solo ? 'hamster' : 'rats'].map((key) => ({ key }))).map((p) => p.key), pets = q.pet !== null ? [q.pet] : HOMES.find((h) => h.key === q.home).pets;
        const need = { wheel: 'wheel', ratwheel: 'wheel', bath: 'sand', tunnel: 'tunnel', hammock: 'hammock', lookout: 'shelf', peas: 'peas', hide: 'box', chew: 'chew', ratdig: 'dig', nestplay: 'house' }[q.kind]; if (need) assert(keys.includes(need), q.kind);
        for (const [i, p] of PETS.entries()) if (!s.here(i)) assert(q.pet !== i && !q.text.includes(p.name)); assert(s.homes().includes(q.home));
        // 真的照着做一遍
        const p = pets[0], b = pets[1];
        const doIt = { food: () => s.refill(q.home, 'food'), water: () => s.refill(q.home, 'water'), clean: () => s.clean(q.home), weigh: () => s.weigh(p), stroke: () => s.stroke(p, 5, false), favourite: () => s.stroke(p, 5, true), treatsolo: () => s.closeAct(p, 'feed'), treat: () => s.event('treat', { pet: p, food: 'berry' }), nestplay: () => s.event('nest', { pet: p }), tickle: () => s.closeAct(p, 'tickle'), wave: () => s.closeAct(p, 'wave'), peek: () => s.closeAct(p, 'peek'), stand: () => s.closeAct(p, 'stand'), drinks: () => s.event('drink', { pet: p }), eats: () => s.event('eat', { pet: p }), selfie: () => s.event('selfie', { pet: p, how: 'good' }), ratwheel: () => s.event('wheel', { pet: p }), digsolo: () => s.event('dig', { pet: p }), ratdig: () => s.event('dig', { pet: p }) }[q.kind] || (() => s.event(q.kind, { pet: p, with: b === undefined ? undefined : [b] }));
        for (let k = 0; k < 8; k++) doIt(); const now = s.today().find((t) => t.id === q.id); assert(now.done, q.kind + ' ' + q.text); assert.equal(now.have, now.need); const s0 = s.state.seeds; assert.equal(s.take(q.id), q.reward); assert.equal(s.take(q.id), 0); assert.equal(s.state.seeds, s0 + q.reward);
      }
    }
    assert.deepEqual(Object.keys(copy.TASKS).filter((k) => !seen.has(k)), []);
    // 不想做可以换
    { const { sim } = make(FULL), a = sim.today(); assert(sim.swap('watch')); const b = sim.today(); assert.notEqual(a[2].kind, b[2].kind); assert.equal(a[0].kind, b[0].kind); sim.state.daily.tasks[0].have = 99; assert.equal(sim.swap('care'), false); assert.equal(sim.swap('x'), false); }
    // 家具半路收走，换一件做得到的
    const w = make(V1); w.sim.state.daily.tasks[2] = { kind: 'hammock', home: 'rats', pet: null, have: 0, taken: false }; w.sim.setLayout('rats', [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }]); assert.notEqual(w.sim.today()[2].kind, 'hammock');
  },
  '亲密度：摸多久长多少，越摸越慢的事不会有；喂零食当天递减但不归零，跨天恢复'() {
    const p = make({}).sim, mins = []; for (let sec = 5; mins.length < 5; sec += 5) { p.stroke(5, 5); while (p.bond(5).level > mins.length) mins.push(sec / 60); } assert(mins[0] < 1 && mins[4] < 20, mins.join()); for (let i = 1; i < 5; i++) assert(mins[i] - mins[i - 1] < 8, mins.join());
    const w = make({}); const gain = () => { const a = w.sim.state.pets[5].xp; for (let i = 0; i < 4; i++) w.sim.event('treat', { pet: 5, food: 'seed' }); return w.sim.state.pets[5].xp - a; };
    const a = gain(), b = gain(); for (let i = 0; i < 20; i++) gain(); const z = gain(); assert(a > b && b > z && z > 0); w.t += DAY; assert(Math.abs(gain() - a) < 1e-6);
    assert.equal(copy.TITLES.length, 6); assert.equal(STEPS.length, 6);
    const v = make({}); v.sim.state.pets[0].xp = 1e6; assert.deepEqual([v.sim.bond(0).level, v.sim.bond(0).progress], [5, 1]); assert.equal(v.sim.bond(99), null);
  },
  '付了瓜子、还没找好摆哪儿就关了页面：东西在木箱里，不用再花一回'() {
    const w = make({ ...FULL, seeds: 500 }), s = w.sim, g = s.shop('rats').find((q) => q.kind === 'furniture' && q.cost && !q.locked && !q.full && !q.stock), n = s.state.seeds, r = s.buy(g.key, 'rats', true); assert.deepEqual([r.ok, r.cost, r.from], [true, g.cost, 'new']); assert.equal(s.state.seeds, n - g.cost);
    const v = make(JSON.parse(JSON.stringify(s.state))).sim, had = () => v.shop('rats').find((q) => q.key === g.key).stock; assert.equal(had(), 1); assert.deepEqual([v.buy(g.key, 'rats', true).cost, had()], [0, 1]); assert.deepEqual([v.buy(g.key, 'rats').cost, had(), v.state.seeds], [0, 0, n - g.cost]);
  },
  '买、收、摆、换垫料'() {
    const w = make({ ...FULL, seeds: 100 }), s = w.sim, item = (k, h) => s.shop(h).find((q) => q.key === k);
    assert(item('dig', 'rats').locked); assert.match(item('dig', 'rats').why, /愿意靠近/); assert.equal(s.buy('dig', 'rats').ok, false); assert.equal(s.buy('hammock', 'syrian').ok, false); assert.equal(s.buy('chew').ok, false);
    let r = s.buy('chew', 'rats'); assert.deepEqual([r.ok, r.cost, r.from], [true, 2, 'new']); assert.equal(s.state.seeds, 98);
    assert(s.store('chew', 'rats')); assert.equal(item('chew', 'rats').stock, 1); r = s.buy('chew', 'pearl'); assert.deepEqual([r.ok, r.cost, r.from], [true, 0, 'stock']); assert.equal(item('chew', 'rats').stock, 0);
    assert.equal(s.store('bowl', 'rats'), false); assert.equal(s.store('nope', 'rats'), false); assert.equal(s.buy('wheel', 'rats').ok, false);
    assert.equal(s.buy('corn').ok, true); assert.equal(s.snacks()[1].left, 15); assert(s.useSnack('corn')); assert(s.useSnack('seed')); assert.equal(s.snacks()[1].left, 14); assert.equal(s.useSnack('x'), false);
    assert.equal(s.bedding('rats').key, 'paper'); assert.equal(s.buy('aspen', 'rats').cost, 0); assert.equal(s.bedding('rats').key, 'aspen'); s.state.pets.forEach((p) => (p.xp = 50)); assert.equal(s.buy('hemp', 'rats').cost, 45); assert.equal(s.buy('hemp', 'pearl').cost, 0); assert.equal(s.bedding('pearl').name, '汉麻秆');
    assert.equal(s.buy('cushion').cost, 5); assert(s.state.owned.cushion && s.state.equipped.cushion); const poor = make({ ...V1, seeds: 1 }); assert.equal(poor.sim.buy('chew', 'rats').why, '还差 1 颗瓜子');
  },
  '舒适度的建议照做就能到 100'() {
    const w = make({ ...FULL, seeds: 500 }); w.sim.state.pets.forEach((p) => (p.xp = 400));
    for (const h of HOMES) {
      const a = w.sim.comfort(h.key); w.sim.refill(h.key, 'food'); w.sim.refill(h.key, 'water'); w.sim.clean(h.key); assert(w.sim.comfort(h.key).score >= a.score);
      const k = [...goods.DEFAULT_KEYS[h.solo ? 'hamster' : 'rats'], 'dig', 'chew', 'millet']; w.sim.setLayout(h.key, k.map((key, i) => ({ key, x: i / 4, z: 0, r: 0, nest: 2 })));
      const b = w.sim.comfort(h.key); assert.equal(b.score, 100, JSON.stringify(b)); assert.equal(b.notes.length, 1);
    }
    assert.equal(w.sim.comfort('x'), null);
  },
  '仓鼠不会被写进群居的事，乱七八糟的事件不出错'() {
    const w = make(FULL); for (const k of ['groom', 'huddle', 'play', 'chase', 'greet']) w.sim.event(k, { pet: 9, with: [10] }); w.sim.event('steal', { pet: 9, with: [0] }); assert.equal(w.sim.diary().length, 0);
    for (const k of ['eat', 'nope', '__proto__', 'toString', 5, null, undefined]) for (const d of [undefined, null, 5, {}, { pet: -1 }, { pet: 'a' }, { pet: 1.5 }, { pet: 0, with: 'x', item: '__proto__', food: 'toString' }, { pet: 0, with: [0, 0, 99], sec: NaN }]) w.sim.event(k, d);
    w.sim.closeAct(0, 'constructor'); w.sim.closeAct(77, 'feed'); w.sim.closeAct(9, 'tickle'); assert.equal(w.sim.weigh(77), null); assert.equal(w.sim.diary().some((q) => /挠布丁/.test(q.text)), false);
  },
  '日记：一天不超过 14 条、不重样，只留 30 天，模板都能填满'() {
    const w = make(FULL, { seed: 9 }), r = rng(3), kinds = [...Object.keys(copy.LINES)]; let total = 0; const texts = new Set();
    for (let d = 0; d < 45; d++) {
      w.t = T0 + d * DAY; for (let k = 0; k < 500; k++) {
        w.t += 20e3 + r() * 40e3; const pet = Math.floor(r() * 12), mates = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((j) => j !== pet && r() < 0.3), kind = kinds[Math.floor(r() * kinds.length)];
        if (['tickle', 'wave', 'peek', 'stand'].includes(kind)) w.sim.closeAct(pet, kind); else w.sim.event(kind, { pet, with: mates, item: 'house', food: 'corn', sec: 8 });
      }
      const mine = w.sim.diary().filter((q) => q.day === w.sim.state.daily.day); assert(mine.length >= 8 && mine.length <= 14, mine.length); assert.equal(new Set(mine.map((q) => q.text)).size, mine.length); const ids = w.sim.state.diary.filter((q) => q.day === w.sim.state.daily.day).map((q) => q.id); const plain = ids.filter((x) => !/^(lv|secret|gift|new)/.test(x)); assert.equal(new Set(plain).size, plain.length); total += mine.length; mine.forEach((q) => texts.add(q.text));
      for (const q of mine) { assert(!/[{}]|undefined|NaN/.test(q.text), q.text); assert(q.pets.length); }
    }
    assert(new Set(w.sim.diary().map((q) => q.day)).size <= 30); const kb = JSON.stringify(w.sim.state).length / 1024; assert(kb < 90, kb); return `45 天 ${total} 条，不同的句子 ${texts.size} 句，存档 ${kb.toFixed(0)}K 字符`;
  },
  '小收藏：18 种都有鼠会送，3 级以上才送，一天至多两件'() {
    for (let i = 0; i < 12; i++) assert(goods.GIFTS.filter((g) => g.from.includes(i)).length >= 3, PETS[i].name); assert(goods.GIFTS.length >= 12); assert.equal(new Set(goods.GIFTS.map((g) => g.key)).size, goods.GIFTS.length);
    const w = make(FULL); assert.equal(w.sim.event('gift', { pet: 5 }), null); w.sim.state.pets.forEach((p) => (p.xp = 400)); let days = 0;
    while (w.sim.gifts().some((g) => !g.found) && days < 60) { const had = w.sim.gifts().reduce((n, g) => n + g.count, 0); for (let i = 0; i < 12; i++) if (w.sim.event('gift', { pet: (i * 5 + days) % 12 })) w.sim.event('gift', { pet: (i * 5 + days) % 12 }); assert(w.sim.gifts().reduce((n, g) => n + g.count, 0) - had <= 2); w.t += DAY; days++; }
    assert(days < 60); return `全是最熟的话 ${days} 天集齐`;
  },
  '新玩家引导一句一句走，做了就过'() {
    const w = make({}), s = w.sim; assert.match(s.visit(), /五只大鼠/); assert.equal(s.guide().id, 'refill'); s.refill('rats', 'food'); assert.equal(s.guide().id, 'close'); assert.match(s.guide().text, /摸摸.*可可/); s.closeAct(0, 'wave'); s.stroke(0, 3, false); assert.equal(s.guide().id, 'close'); s.stroke(0, 2.1, false); assert.equal(s.guide(), null); /* 开头只教两件，别的用到再说，见 own.test.cjs */ assert.equal(again(w).sim.guide(), null);
    s.restartGuide(); assert.equal(s.guide().id, 'refill'); s.passGuide(); assert.equal(s.guide().id, 'close'); s.skipGuide(); assert.equal(s.guide(), null); s.passGuide(); assert.equal(s.guide(), null);
  },
  '抱着摸过的一定进日记，满了也挤得进去'() {
    for (let n = 1; n < 40; n++) {
      const w = make(FULL, { seed: n }), s = w.sim, pet = n % 12, mine = () => s.diary().filter((q) => q.pets[0] === pet && copyOf(q.text));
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
    for (const go of ways) { const w = make({ ...FULL, pats: most }); assert.equal(w.sim.finale(), ''); go(w.sim); assert.match(w.sim.finale(), /我也是/); const v = again(w); assert.match(v.sim.finale(), /我也是/); v.sim.finaleSeen(); assert.equal(v.sim.finale(), ''); assert(v.sim.diary().some((q) => /我也是/.test(q.text))); assert.equal(again(v).sim.finale(), ''); }
    assert.match(make({ ...FULL, pats: 4095 }).sim.finale(), /我也是/); // 早就凑齐、没看到的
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
      { const d = load(), sd = d.loadSave(); c.loadSave(); const sc = c.loadSave(); for (let i = 0; i < 3; i++) { sc.seeds = 40 + i; assert.equal(c.writeSave(sc), true); } // d 先开着、还没写过，c 又存了几回：d 要认得出自己旧了
        assert.equal(d.isStale(), true); sd.seeds = 1; assert.equal(d.writeSave(sd), 'stale'); assert.equal(JSON.parse(mem[c.SAVE_KEY]).seeds, 42); assert.equal(c.isStale(), false); }
      delete mem[a.WHO_KEY]; assert.equal(a.writeSave(sa), true); // 旧版存档没有这一项，照常写
    } finally { global.localStorage = saved; }
  },
  '体重在合理范围，天天有点出入'() {
    const w = make(FULL), lim = [[250, 350], [250, 350], [450, 600], [140, 200], [250, 350], [250, 350], [450, 600], [250, 350], [250, 350], [120, 150], [35, 50], [35, 50]], all = new Set();
    for (let d = 0; d < 30; d++) { lim.forEach(([a, b], i) => { const q = w.sim.weigh(i); assert(q.g >= a && q.g <= b, PETS[i].name + q.g); assert(!/[{}]/.test(q.text)); if (!i) all.add(q.g); }); w.t += DAY; } assert(all.size > 3);
  },
  '开门那句各种情况都通顺'() {
    const out = new Set(); for (let n = 0; n < 300; n++) { const w = make(n % 3 ? FULL : V1, { seed: n + 1 }); w.sim.visit(); if (n % 2) { w.sim.refill('rats', 'food'); w.sim.refill('rats', 'water'); } w.t += [1e4, 1, 4, 11, 13, 25, 100][n % 7] * (n % 7 ? HOUR : 1); const t = w.sim.visit(); assert(t && !/[{}]|undefined/.test(t)); out.add(t); } assert(out.size > 40);
  },
  '文案干净'() {
    const all = []; (function walk(v) { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })({ copy, GIFTS: goods.GIFTS, pages: { ...pages, SOURCES: [] }, SAY: levels.SAY });
    for (const t of all) assert(!/治愈|温馨|陪伴|每一天|袖口|手心|守护|美好|小确幸|萌|\p{Extended_Pictographic}/u.test(t), t); const loud = all.filter((t) => t.includes('！')); assert(loud.length <= all.length * 0.1, `“！”太多：${loud.length} / ${all.length}`); for (const t of loud) assert(!/！.*！/.test(t), t); // 感叹号留给真高兴的时候
    const lines = all.filter((t) => t.length > 8); assert.equal(new Set(lines).size, lines.length, lines.find((t, i) => lines.indexOf(t) !== i)); copy.OWN.forEach((o, i) => { for (const [k, v] of Object.entries(o)) { assert(copy.LINES[k], k); for (const l of v) assert((Array.isArray(l) ? l[1] : l).includes(PETS[i].name), l); } });
    assert.equal(copy.OWN.length, 12); assert.equal(copy.CLOSE.length, 12); assert.equal(copy.LIKES.length, 12); return `${lines.length} 句`;
  },

  // —— 一位一位来 ——
  '新玩家：先是五只，下一位只有一个剪影，没开的家不掉粮水'() {
    const w = make(null), s = w.sim, st = s.state; assert.equal(st.here, bits([0, 1, 2, 3, 5])); assert.equal(st.steps, 0); assert.deepEqual(s.homes(), ['rats']); assert.deepEqual(s.residents('rats'), START); assert.deepEqual(s.residents('pearl'), []); assert.equal(s.headcount('rats'), '五只大鼠');
    const q = s.next(); assert.deepEqual([q.i, q.have, q.need, q.ready, q.progress], [9, 0, 8, false, 0]); assert.equal(s.welcome(), null); assert.equal(s.hello().fresh, true); assert.match(s.hello().line, /莉莉/); clean(s);
    assert.deepEqual([...START, ...ORDER].sort((a, b) => a - b), PETS.map((_, i) => i)); assert.deepEqual(GATES, [8, 20, 36, 56, 80, 108, 140]);
    for (const f of [() => s.stroke(9, 5), () => s.event('petted', { pet: 9, sec: 50 }), () => s.closeAct(9, 'feed'), () => s.touch(9), () => s.weigh(9), () => s.event('treat', { pet: 4, food: 'seed' }), () => s.refill('pearl', 'food'), () => s.clean('syrian')]) f();
    assert.deepEqual([st.steps, st.pats, st.pets[9].xp, st.pets[4].xp, st.seeds], [0, 0, 0, 0, 0]); assert.equal(s.setLayout('pearl', null), false); assert.equal(s.buy('chew', 'pearl').ok, false); assert.equal(s.comfort('pearl'), null);
    assert(!s.shop().some((g) => g.only === 'hamster')); // 还没有仓鼠，不卖浴沙盆
    w.t += 40 * DAY; s.tick(1); assert.deepEqual(st.homes.pearl, { food: 1, water: 1, clean: 1 }); assert(st.homes.rats.food < 0.1);
    st.steps = 8; const r = s.welcome(); assert.deepEqual([r.i, r.home, r.solo, r.name], [9, 'syrian', true, '布丁']); assert.equal(s.care('syrian').food, 1); w.t += 10 * HOUR; s.tick(1); assert(s.care('syrian').food < 0.6); assert.equal(s.care('pearl').food, 1); assert(s.shop().some((g) => g.only === 'hamster'));
  },
  '脚印：只涨不减，花瓜子不扣，各样有上限'() {
    const w = make(null), s = w.sim, st = s.state; s.stroke(0, 4.9); assert.equal(st.steps, 0); s.stroke(0, 0.1); assert.equal(st.steps, 1); s.event('petted', { pet: 1, sec: 15 }); assert.equal(st.steps, 4); assert.equal(st.seeds, 4);
    assert(s.buy('chew', 'rats').ok); assert.equal(st.seeds, 2); assert.equal(st.steps, 4);
    st.daily.tasks = []; const plus = (f) => { const a = st.steps, d = st.daily.did.task || 0; f(); return st.steps - a - 2 * ((st.daily.did.task || 0) - d); };
    assert.equal(plus(() => s.refill('rats', 'food')), 2); assert.equal(plus(() => s.refill('rats', 'food')), 0); // 满的，不算
    assert.equal(plus(() => s.closeAct(0, 'berry')), 2); assert.equal(plus(() => s.weigh(0)), 2); assert.equal(plus(() => s.closeAct(0, 'scale')), 0);
    assert.equal(plus(() => { for (let i = 0; i < 9; i++) s.closeAct(0, 'berry'); }), 4); assert.equal(plus(() => { for (let i = 0; i < 9; i++) s.event('toy', { pet: 0 }); }), 5);
    const a = st.steps; w.t += DAY; s.tick(1); assert.equal(st.steps, a + 10); s.tick(1); assert.equal(st.steps, a + 10); assert.equal(plus(() => s.closeAct(0, 'berry')), 2);
    const t = s.today(); const b = st.steps; st.daily.tasks[1] = { kind: 'wave', home: null, pet: 0, have: 0, taken: false }; s.closeAct(0, 'wave'); assert.equal(st.steps, b + 4); s.take('play'); assert.equal(st.steps, b + 4); assert.equal(t.length, 3);
  },
  '托起来：亲密一天头几回算得多，后面越来越少；写得进日记'() {
    const w = make(null), s = w.sim, st = s.state, xp = (n, item) => { const a = st.pets[0].xp; for (let i = 0; i < n; i++) s.event('carry', { pet: 0, item }); return st.pets[0].xp - a; };
    const first = xp(3, 'house'), more = xp(3, 'house'), late = xp(30, 'house'); assert(first > 1.4 && first < 3, `${first}`); assert(more < first * 0.6); assert(late < 4.5, `${late}`); assert.equal(st.pets[0].counts.carry, 36);
    w.t += DAY; s.tick(1); assert(xp(1) < xp(1, 'wheel')); assert(st.diary.filter((q) => /^carry:/.test(q.id)).every((q) => !/[{}]/.test(q.text)));
  },
  '一位一位来：欢迎只有一次，同时只有一位，不看也不丢'() {
    for (let n = 0; n < 12; n++) {
      let w = make(null, { seed: n + 1 }), came = [], r = rng(n + 9);
      for (let k = 0; k < 4000 && came.length < 7; k++) {
        const s = w.sim, q = s.next(), here = s.state.here; s.stroke(START[k % 5], 1 + r() * 4); w.t += 4000;
        assert(s.next() && s.next().i === q.i); assert(s.state.here === here); if (k % 7 === 0) clean(s, w.notices);
        if (r() < 0.05) { const was = JSON.stringify(s.next()); w = again(w, { seed: k }); assert.equal(JSON.stringify(w.sim.next()), was); }
        if (w.sim.next().ready && r() < 0.2) { const i = w.sim.next().i, a = w.sim.welcome(); assert.equal(a.i, i); came.push(i); assert(w.sim.here(i)); assert.notEqual(w.sim.next()?.i, i); w = again(w, { seed: k }); assert(w.sim.here(i)); }
      }
      assert.deepEqual(came, ORDER); assert.equal(w.sim.next(), null); assert.equal(w.sim.welcome(), null); assert.equal(w.sim.state.here, ALL); assert.equal(w.sim.homes().length, 4); assert.equal(w.sim.headcount('rats'), '九只大鼠');
      for (const i of ORDER) assert.equal(w.sim.diary().filter((q) => q.text.startsWith(PETS[i].name + '坐着小纸箱来了')).length, 1);
    }
  },
  '纸箱：手停下来才提一次，关掉再开还在'() {
    const w = make(null), s = w.sim, box = () => w.notices.filter((t) => /纸箱/.test(t)).length; for (let k = 0; k < 60; k++) { s.stroke(0, 1); w.t += 1000; if (k % 2) s.tick(2); } assert(s.next().ready); assert.equal(box(), 0);
    for (let k = 0; k < 10; k++) { w.t += 2000; s.tick(2); } assert.equal(box(), 1); assert.equal(box(), 1);
    const v = again(w); assert.equal(v.sim.next().ready, true); assert.match(v.sim.visit(), /纸箱/); assert.match(v.sim.hello().line, /纸箱/); v.t += 6e4; v.sim.tick(1); assert.equal(v.notices.filter((t) => /纸箱/.test(t)).length, 0);
    // 够好几位了也是一位一位提，中间歇一口气
    s.state.steps = 40; s.welcome(); assert(s.next().ready); s.tick(1); assert.equal(box(), 1); w.t += 16e3; s.tick(1); assert.equal(box(), 2);
    // 放回窝里也算停下来
    const u = make(null); u.sim.state.steps = 8; u.sim.stroke(0, 1); u.sim.rise(); u.t += 1000; u.sim.tick(1); assert.equal(u.notices.length, 0); u.t += 3000; u.sim.tick(1); assert.equal(u.notices.length, 1);
  },
  '1.x 存档：原来五只加可可，摸过的都在，瓜子不折算'() {
    const base = { ...V1, seeds: 5000 }; for (const [pats, rubbed, more] of [[0, 0, []], [7, 5, []], [31, 31, []], [63, 7, []], [1 << 9, 0, [9]], [0, 1 << 11, [11]], [ALL, 0, [6, 7, 8, 9, 10, 11]]]) {
      const w = make({ ...base, pats, rubbed }), st = w.sim.state; assert.equal(st.here, bits([0, 1, 2, 3, 4, 5, ...more])); assert.equal(st.steps, 0); assert.equal(st.seeds, 5000); if (!more.length) { assert.equal(w.sim.next().i, 9); assert.equal(w.sim.next().ready, false); } clean(w.sim);
      assert.equal(again(w).sim.state.here, st.here);
    }
    const w = make(base); w.sim.state.steps = 8; w.sim.welcome(); const q = w.sim.next(); assert.deepEqual([q.i, q.need, q.progress], [6, 36, 0]);
  },
  '2.0 存档：十二只都留着，“伸手”换成别的'() {
    for (const raw of [TWO, FULL, { ...V1, home: 'rats' }, { ...V1, pets: null }, { ...V1, seen: 5 }]) { const s = readSave(raw); assert.equal(s.here, ALL); }
    const w = make(TWO), s = w.sim, st = s.state; assert.equal(s.next(), null); assert.equal(s.welcome(), null); assert.equal(st.home, 'pearl'); assert.equal(st.seeds, TWO.seeds + 3); // 做完没收的伸手，瓜子照给
    assert(st.homes.pearl.food < 0.3); st.pets.forEach((p, i) => assert.equal(p.xp, i * 9)); assert.match(s.diary()[0].text, /袖口/); assert(!s.today().some((q) => /hand/.test(q.kind))); assert.equal(s.gifts()[0].count, 1); assert.equal(s.event('hand', { pet: 0 }), null);
    const same = make({ ...TWO, daily: { ...TWO.daily, day: '2026-03-02' } }); assert.equal(same.sim.state.seeds, TWO.seeds + 3); assert(!same.sim.today().some((q) => /hand/.test(q.kind))); assert.equal(again(same).sim.state.seeds, TWO.seeds + 3);
    st.pats = ALL & ~2; assert.equal(s.finale(), ''); s.touch(1); assert.match(s.finale(), /我也是/);
  },
  'here / steps 坏了：到了的不收回，别的照常来'() {
    const w = make(null); w.sim.state.steps = 40; for (let k = 0; k < 3; k++) w.sim.welcome(); w.sim.stroke(9, 30); const good = JSON.parse(JSON.stringify(w.sim.state)), here = bits([...START, 9, 4, 6]); assert.equal(good.here, here); assert.equal(w.sim.next().i, 10);
    for (const j of [undefined, null, 'x', NaN, -1, 1.5, 1e308, [], {}, true, 0, 4096]) {
      const a = readSave({ ...good, here: j }); assert.equal(a.here & bits([...START, 9]), bits([...START, 9])); assert.equal(a.steps, good.steps); // 摸过的、日记里写过的都认得出来
      assert.equal(a.here, here);
      const b = readSave({ ...good, steps: j }); assert.equal(b.here, here); assert(b.steps >= 0 && Number.isSafeInteger(b.steps)); if (!(j >= 0) || typeof j !== 'number') assert.equal(b.steps, 36);
      const c = readSave({ ...good, here: j, steps: 'x' }); assert.equal(c.here, ALL); // 两样都坏，宁可多留
      readSave({ ...good, since: j, seenNew: j });
    }
    assert.equal(readSave({ ...good, here: bits(START) }).here, here); assert.equal(readSave({ ...good, here: 1 }).here, here); // 少了几位，按摸过的和日记补回来
    const s = readSave({ ...readSave(null), which: 7, home: 'pearl' }); assert.equal(s.which, 5); assert.equal(s.home, 'rats');
  },
  '两个页面同时等着一只纸箱，只算一次'() {
    const saved = global.localStorage, mem = {}; global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)) };
    const open = () => { const x = new Module('tab'); x._compile(code, path.join(root, 'sim.bundle.cjs')); const e = x.exports, state = e.store.loadSave(); return { e, last: null, sim: null, go() { this.sim = e.createSim({ save: state, now: () => T0, random: rng(4), onChange: () => (this.last = e.store.writeSave(state)) }); this.last = e.store.writeSave(state); return this; } }; };
    try {
      const a = open().go(); a.sim.state.steps = 8; a.sim.tick(1); assert.equal(a.e.store.writeSave(a.sim.state), true); const b = open().go(); assert(a.sim.next().ready && b.sim.next().ready);
      assert.equal(b.sim.welcome().i, 9); assert.equal(b.last, true); a.sim.welcome(); assert.equal(a.last, 'stale'); a.sim.restart(); assert.equal(a.last, 'stale'); // 旧页面里点了不作数，也清不掉新的
      const c = open().go(); assert(c.sim.here(9)); assert.equal(c.sim.next().i, 4); assert.equal(c.sim.diary().filter((q) => /布丁坐着/.test(q.text)).length, 1);
    } finally { global.localStorage = saved; }
  },
  '新来的没介绍完就关了页面，下回还补得上'() {
    const a = make({ version: 1, here: 47, steps: 9 }), r = a.sim.welcome(); assert(r.i === 9);
    const b = make(JSON.parse(JSON.stringify(a.sim.state))); assert(b.sim.unmet().length === 1); assert.deepEqual({ ...b.sim.unmet()[0] }, { ...r });
    b.sim.introduced(9); assert(!b.sim.unmet().length);
    const c = make({ ...JSON.parse(JSON.stringify(a.sim.state)), pats: 1 << 9 }); assert(!c.sim.unmet().length); // 已经摸过的不再介绍
    assert(!make({ version: 1, intro: 1 << 11 }).sim.unmet().length); assert(!make({ version: 1, intro: 'x' }).sim.unmet().length);
  },
  '从头开始：清干净，只留声音和灯'() {
    const w = make({ ...TWO, mute: true, music: false, night: true, auto: true }), s = w.sim, st = s.state; s.stroke(5, 30, true); s.setLayout('rats', [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }]); assert.match(s.restartText().lose, /12 只.*颗瓜子/); w.t += 5000;
    assert(s.restart()); assert.equal(s.state, st); assert.deepEqual([st.mute, st.music, st.night, st.auto], [true, false, true, true]); assert.deepEqual([st.here, st.steps, st.seeds, st.pats, st.finale, st.diary.length, st.guide, st.which, st.home], [bits(START), 0, 0, 0, 0, 0, 0, 5, 'rats']); assert.deepEqual(st.gifts, {}); assert(st.pets.every((p) => !p.xp && !Object.keys(p.counts).length)); assert.equal(st.layouts.rats, null); assert.equal(s.care('rats').food, 0.25);
    assert.equal(s.rise(), null); assert.equal(s.hello().fresh, true); const v = again(w); assert.equal(v.sim.hello().fresh, true); assert.match(v.sim.visit(), /五只大鼠/); assert.match(s.visit(), /五只大鼠/); assert.equal(s.guide().id, 'refill'); assert.equal(s.next().i, 9); clean(s);
    st.steps = 8; assert.equal(s.welcome().i, 9); assert.equal(s.homes().length, 2);
  },
  '只开过网页没进窝的，第二天还算头一回；进过的才有每天那十步'() {
    const w = make(null); w.sim.hello(); w.sim.tick(2, true); const v = make(JSON.parse(JSON.stringify(w.sim.state)), { at: T0 + DAY }); assert.equal(v.sim.state.steps, 0); assert.equal(v.sim.hello().fresh, true); assert.equal(v.sim.next().ready, false); assert.match(v.sim.visit(), /添粮/);
    v.sim.refill('rats', 'food'); const a = v.sim.state.steps; assert.equal(make(JSON.parse(JSON.stringify(v.sim.state)), { at: T0 + 2 * DAY }).sim.state.steps, a + 10);
  },
  '还在开始界面时不提纸箱，进门那句会说'() {
    const w = make({ ...FULL, steps: 8, here: bits(START) }), s = w.sim, box = () => w.notices.filter((t) => t === copy.PARCEL.notice).length; s.tick(2, true); assert.equal(box(), 0); assert.match(s.visit(), /纸箱/); w.t += 3e4; s.tick(2); assert.equal(box(), 0);
    const u = make({ ...FULL, steps: 8, here: bits(START) }); u.sim.tick(2); assert.equal(u.notices.filter((t) => t === copy.PARCEL.notice).length, 1);
  },
  '隔天回来不会回回只说碗空了'() {
    const kind = (t) => Object.keys(copy.VISIT).find((k) => copy.VISIT[k].some((l) => new RegExp('^' + l.replace(/\{\w\}/g, '.{1,3}')).test(t))), at = (h) => { const n = {}; for (let k = 0; k < 200; k++) { const w = make({ ...FULL, homes: { rats: { food: 1, water: 1, clean: 1 } } }, { seed: k + 1, at: T0 }); w.sim.visit(); w.t += h * HOUR; const q = kind(w.sim.visit()); n[q] = (n[q] || 0) + 1; } return n; };
    for (const h of [20, 24, 30, 50]) { const n = at(h); assert(n.day > 60 && n.day < 140, JSON.stringify(n)); assert.equal(n.day + (n.food || 0) + (n.water || 0), 200); } for (const h of [72, 240]) assert.deepEqual(at(h), { days: 200 }); assert(!at(12).day);
    const w = make({ ...FULL }); w.t += 72 * HOUR; assert.equal(w.sim.hello().line, '隔了 3 天，它们都好好的。'); const v = make({ ...FULL }); v.t += 24 * HOUR; assert.match(v.sim.hello().line, /粮碗/);
  },
  '重看引导时碗是满的，就不说快空了'() {
    const s = make(null).sim; assert.match(s.guide().text, /快空了/); s.refill('rats', 'food'); s.restartGuide(); assert.equal(s.guide().id, 'refill'); assert.doesNotMatch(s.guide().text, /空/);
  },
  '开始界面那句只说真的'() {
    const w = make({ ...FULL, seen: T0, homes: {} }), s = w.sim, st = s.state, home = [{ index: 1, status: '在发呆' }, { index: 5, status: '在喝水' }, { index: 3, status: '在跑轮上飞奔' }];
    st.which = 3; assert.deepEqual(s.hello(home), { fresh: false, title: '莉莉的小老鼠', button: '回来啦', line: '栗子在跑轮上飞奔。' }); st.which = 0; assert.equal(s.hello(home).line, '可可在喝水。'); assert.equal(s.hello().line, '糯米在窝里。');
    st.homes.rats.food = 0.05; assert.match(s.hello(home).line, /粮碗/); st.homes.rats.food = 1; st.homes.rats.water = 0.1; assert.match(s.hello(home).line, /水壶/); st.homes.rats.water = 1;
    const v = make(null); v.sim.refill('rats', 'food'); v.sim.stroke(0, 5); assert.equal(v.sim.hello([{ index: 9, status: '在喝水' }]).line.includes('布丁'), false); for (const j of [null, 5, 'x', [null, {}, { index: 0 }]]) assert(v.sim.hello(j).line);
    const before = JSON.stringify(s.state); s.hello(home); assert.equal(JSON.stringify(s.state), before);
  },
  '任何几只在场，文案都不点还没来的名'() {
    const kinds = Object.keys(copy.LINES); let n = 0;
    for (let k = 0; k <= 7; k++) for (let seed = 1; seed < 9; seed++) {
      const here = bits([...START, ...ORDER.slice(0, k)]), w = make({ version: 1, guide: seed % 2 ? 99 : 0, here, steps: k ? GATES[k - 1] : 0 }, { seed: seed * 31 + k }), s = w.sim, r = rng(seed); assert.equal(s.state.here, here); if (seed % 3 === 0) s.state.pets.forEach((p, i) => { if (s.here(i)) p.xp = 300; });
      for (let d = 0; d < 3; d++) { for (let j = 0; j < 150; j++) { w.t += 40e3; const pet = Math.floor(r() * 12); s.event(kinds[Math.floor(r() * kinds.length)], { pet, with: [0, 4, 7, 8, 6].filter(() => r() < 0.5), item: 'house', food: 'corn', sec: 9 }); if (r() < 0.2) s.stroke(pet, 5, true); if (r() < 0.2) s.event('gift', { pet }); if (r() < 0.2) s.closeAct(pet, ['tickle', 'stand', 'feed'][j % 3]); } if (d % 2) { s.swap('play'); s.swap('watch'); } w.t += [3, 14, 30][d] * HOUR; clean(s, [...w.notices, ...w.lines.map((q) => q.text)]); n++; }
      for (const q of s.diary()) assert(q.pets.every(s.here)); if (k < 7) assert.equal(s.finale(), '');
    } return n + ' 组';
  },
  // —— 楼层 ——
  '楼层：六只两层，九只三层，搭好才算数'() {
    const w = make(null), s = w.sim, st = s.state; assert.deepEqual(s.floors(), { open: 1, built: 1, shown: 1, want: 0, due: false, stowed: 0 }); assert.equal(s.raise(), null); assert.equal(st.layouts.rats, null);
    for (const [n, open] of [[1, 1], [2, 2], [3, 2], [5, 2], [6, 3], [7, 3]]) { st.goals.ok = 3; while (s.arrived().length < 5 + n) { st.steps = 200; s.welcome(); } assert.equal(s.floors().open, open, n); assert.equal(s.floors().shown, 1); } // 布丁是仓鼠，不算
    assert.equal(s.floors().due, true); assert.equal(s.layout('rats'), null); const r = s.raise(); assert.deepEqual([r.from, r.to, r.shown, r.quiet, r.text], [1, 3, 3, false, copy.FLOORS.both]); assert.deepEqual(r.kit, [...levels.KITS[1], ...levels.KITS[2]]); assert.equal(s.raise(), null);
    const l = s.layout('rats'); assert.deepEqual(l, [...goods.GROUND, ...levels.KITS[1], ...levels.KITS[2]]); assert.equal(s.floors().due, false); assert.deepEqual(again(w).sim.layout('rats'), l); assert.equal(s.diary().filter((q) => /二楼|三楼/.test(q.text)).length, 2);
    // 一层一层来
    const v = make(null), a = v.sim; a.state.goals.ok = 3; for (let k = 0; k < 3; k++) { a.state.steps = 200; a.welcome(); if (k === 1) assert.equal(a.raise().text, copy.FLOORS.two); } assert.equal(a.raise(), null); while (a.next()) { a.state.steps = 200; a.welcome(); } assert.equal(a.raise().text, copy.FLOORS.three); assert.deepEqual(a.layout('rats'), l);
    // 从头开始又是一层
    s.restart(); assert.deepEqual(st.floors, { want: 0, seen: 1 }); assert.equal(st.layouts.rats, null); assert.deepEqual(st.book, {});
  },
  '楼层：收起来再搭回去一件不少，收着的不算数'() {
    const w = make({ ...FULL, seeds: 200 }), s = w.sim; s.state.pets.forEach((p) => (p.xp = 400)); s.raise(); const mine = [...s.layout('rats'), { key: 'dig', x: 0.5, z: -2, r: 1, lv: 1 }, { key: 'stone', x: 3, z: -1.5, r: 0, lv: 2 }]; assert(s.setLayout('rats', mine)); const full = JSON.stringify(s.layout('rats'));
    const score = () => { s.refill('rats', 'food'); s.refill('rats', 'water'); s.clean('rats'); return s.comfort('rats').score; }, high = score(); assert(s.fold(1)); assert.deepEqual([s.floors().shown, s.floors().stowed, s.state.floors.want], [1, 6, 1]); assert.equal(s.layout('rats').length, goods.GROUND.length); assert(s.layout('rats').every((p) => !p.lv)); assert(score() < high);
    assert(!s.today().some((q) => ['ratdig', 'hide'].includes(q.kind))); assert.equal(s.shop('rats').find((q) => q.key === 'dig').full, true); // 收着的也占数
    assert(s.setLayout('rats', s.layout('rats'))); assert.equal(s.floors().stowed, 6); const v = again(w).sim; assert.equal(v.floors().stowed, 6); assert(v.fold(2)); assert.equal(v.floors().stowed, 3); assert(v.fold(3)); assert.equal(v.state.floors.want, 0); assert.equal(JSON.stringify(v.layout('rats')), full);
    // 收着一楼摆弄家具，楼上的不动；想往收着的那层放也放不上去
    s.setLayout('rats', [...goods.GROUND, { key: 'chew', x: 0, z: 3, r: 0 }, { key: 'chew', x: 0, z: -1, r: 0, lv: 1 }]); s.fold(3); assert.deepEqual(s.layout('rats').filter((p) => p.lv).length, 6); assert.equal(s.layout('rats').filter((p) => p.key === 'chew').length, 1);
    for (const j of [0, 4, -1, 1.5, '2', null, undefined, NaN]) assert.equal(s.fold(j), false);
    // 收着的时候又多一层：不擅自搭回来
    const u = make({ version: 1, guide: 99, here: bits([0, 1, 2, 3, 4, 5, 6, 7]), steps: 200 }).sim; assert.equal(u.raise().to, 2); u.fold(1); while (u.next()) u.welcome(); assert.equal(u.raise(), null); /* 没点开工就不搭 */ u.state.goals.ok = 3; const r = u.raise(); assert.deepEqual([r.quiet, r.shown, r.text], [true, 1, copy.FLOORS.quiet]); assert.equal(u.floors().stowed, 4);
  },
  '楼层：送的东西只送一回，来回重摆不会多'() {
    const w = make(FULL), s = w.sim, st = s.state; s.raise(); const own = (k) => s.layout('rats').filter((p) => p.key === k).length + st.stock[k], had = [own('box'), own('lantern')]; assert.deepEqual(had, [1, 1]);
    for (let k = 0; k < 5; k++) { s.setLayout('rats', null); assert.deepEqual([own('box'), own('lantern')], had); assert.equal(s.layout('rats').length, goods.GROUND.length + levels.KITS[1].length + levels.KITS[2].length); }
    for (let k = 0; k < 4; k++) { s.store('box', 'rats'); s.setLayout('rats', s.layout('rats').filter((p) => p.key !== 'box')); assert.equal(own('box'), 1); s.setLayout('rats', null); assert.equal(own('box'), 1); assert.equal(st.stock.box, 0); }
    // 柜子里没有了就不摆，不凭空送
    s.setLayout('rats', s.layout('rats').filter((p) => p.key !== 'lantern')); s.setLayout('rats', null); assert.equal(own('lantern'), 0); assert.equal(again(w).sim.raise(), null);
    // 只有一层的时候，恢复出厂还是 null，和从前一样
    const v = make({ version: 1, guide: 99, here: bits(START), layouts: { rats: [{ key: 'bowl', x: 1, z: 1 }, { key: 'bottle', x: 3, z: 1 }, { key: 'dig', x: 0, z: 0 }] } }).sim; v.setLayout('rats', null); assert.equal(v.layout('rats'), null); assert.equal(v.state.stock.dig, 1);
  },
  '楼层：存档里的 lv 逐件检查，老布置一个数都不动'() {
    const base = [{ key: 'bowl', x: 3, z: 1.5, r: 0 }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }], read = (p, home = 'rats') => { const s = readSave({ ...FULL, seeds: 0, layouts: { [home]: [...base.map((q) => ({ ...q, x: 2 })), p] } }); return [s.layouts[home].slice(2), s.stock]; };
    const old = [...base, { key: 'house', x: -5.123456, z: -2.71828, r: 2, nest: 3 }, { key: 'dig', x: 0.1, z: 4.75, r: 1 }]; assert.equal(JSON.stringify(readSave({ ...FULL, layouts: { rats: old } }).layouts.rats), JSON.stringify(old)); assert.deepEqual(readSave(V1).floors, { want: 0, seen: 1 });
    assert.deepEqual(read({ key: 'dig', x: 1, z: -2, r: 0, lv: 1 })[0], [{ key: 'dig', x: 1, z: -2, r: 0, lv: 1 }]); assert.deepEqual(read({ key: 'dig', x: 1, z: -2, r: 0, lv: 0 })[0], [{ key: 'dig', x: 1, z: -2, r: 0 }]);
    for (const lv of [-1, 3, 1.5, NaN, Infinity, '1', null, true, [], {}, 1e308]) { const [l, stock] = read({ key: 'dig', x: 1, z: -2, r: 0, lv }); assert.deepEqual(l, []); assert.equal(stock.dig, 1); }
    for (const [key, x, z, lv] of [['peas', 0, -2, 1], ['shelf', 3, -2.5, 2], ['dig', 0, 1, 1], ['dig', -2, -3, 2], ['dig', 3, -0.5, 2], ['chew', 8, -3, 1]]) { const [l, stock] = read({ key, x, z, r: 0, lv }); assert.deepEqual(l, [], key); assert.equal(stock[key], 1); } assert.deepEqual(read({ key: 'wheel', x: 0, z: -2, lv: 1 })[0], []);
    const [l, stock] = read({ key: 'dig', x: 0, z: -2, r: 0, lv: 1 }, 'pearl'); assert.deepEqual(l, []); assert.equal(stock.dig, 1); // 仓鼠家没有楼上
    for (const j of [undefined, null, 0, 'x', [], [2], {}, { want: 9, seen: 9 }, { want: -1, seen: 0 }, { want: 1.5, seen: '2' }, { want: true, seen: null }]) assert.deepEqual(readSave({ ...FULL, floors: j }).floors, { want: 0, seen: 1 }); assert.deepEqual(readSave({ ...FULL, floors: { want: 2, seen: 3 } }).floors, { want: 2, seen: 3 });
    // 说看过三层，可只有五只：还是一层，东西留着
    const w = make({ version: 1, guide: 99, here: bits(START), floors: { want: 0, seen: 3 }, layouts: { rats: [...base, { key: 'box', x: 3, z: -2, r: 0, lv: 2 }] } }); assert.deepEqual([w.sim.floors().shown, w.sim.floors().stowed], [1, 1]); assert.equal(w.sim.layout('rats').length, 2);
  },
  '楼层：多一层多放一个；水壶大鼠家能挂两个，收得回一个'() {
    const many = (key, n, lv) => Array.from({ length: n }, () => ({ key, x: 1, z: -2, r: 0, ...(lv ? { lv } : {}) })), keep = [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }], got = (s, k) => s.layout('rats').filter((p) => p.key === k).length;
    const s = make(FULL).sim, item = (k, h = 'rats') => s.shop(h).find((q) => q.key === k); s.setLayout('rats', [...keep, ...many('box', 2)]); assert.equal(item('box').full, true); s.raise(); assert.equal(got(s, 'box'), 3); assert.equal(item('box').full, false); s.setLayout('rats', [...keep, ...many('box', 9), ...many('dig', 3)]); assert.equal(got(s, 'box'), 4); assert.equal(got(s, 'dig'), 1); assert.equal(item('box').full, true);
    assert.equal(item('bottle').full, false); assert.equal(item('bowl').full, true); assert.equal(item('bottle', 'pearl').full, true); assert.equal(s.store('bottle', 'rats'), false); assert.equal(s.store('bottle', 'pearl'), false);
    assert(s.buy('bottle', 'rats').ok); s.setLayout('rats', [...keep, { key: 'bottle', x: 5, z: 1, r: 0 }]); assert.equal(got(s, 'bottle'), 2); assert.equal(item('bottle').full, true); assert.equal(s.buy('bottle', 'rats').ok, false); assert.equal(s.store('bottle', 'rats'), true); assert.equal(s.store('bowl', 'rats'), false); s.setLayout('rats', keep); assert.equal(s.buy('bottle', 'rats').from, 'stock');
    assert.equal(readSave({ ...FULL, layouts: { pearl: [...keep, ...many('bottle', 2)] } }).layouts.pearl.length, 2);
  },

  // —— 图鉴 ——
  '图鉴：看见才翻开，大鼠仓鼠分得清，每页都翻得到'() {
    const w = make(FULL), s = w.sim, open = () => s.book().habits.filter((h) => h.open).map((h) => h.key); assert.deepEqual(open(), []); assert.equal(s.book().total, 24); assert.equal(pages.HABITS.length, 24);
    const only = (f, keys) => { const a = open(); f(); assert.deepEqual(open().filter((k) => !a.includes(k)), keys); };
    only(() => s.closeAct(9, 'peek'), []); only(() => s.closeAct(9, 'wave'), []); only(() => s.event('petted', { pet: 9, sec: 60 }), []); only(() => s.event('tunnel', { pet: 9 }), []); only(() => { s.stroke(9, 6, true); s.brux(9); }, []); only(() => s.event('petted', { pet: 0, sec: 2 }), []); only(() => s.closeAct(0, 'tickle', { idle: true }), []); only(() => s.event('groom', { pet: 0 }), []); only(() => s.event('nope', { pet: 0 }), []);
    only(() => s.event('treat', { pet: 9, food: 'seed' }), ['pouch']); only(() => s.event('treat', { pet: 0, food: 'seed' }), ['carry']); only(() => s.weigh(9), []); only(() => s.weigh(0), ['learn']); only(() => { s.stroke(5, 6, true); s.brux(5); }, ['brux']); only(() => s.event('wheel', { pet: 10 }), ['wheel']); only(() => s.event('lookout', { pet: 8, item: 'shelf' }), ['stand']);
    for (const h of pages.HABITS) for (const [way, kinds] of Object.entries(h.reveal)) for (const kind of kinds) for (const pet of h.who === 'hamster' ? [10] : h.who === 'rat' ? [3] : [3, 10]) {
      const q = make(FULL).sim; if (way === 'home') q.event(kind, { pet, with: [4], sec: 9, food: 'corn' }); else if (way === 'hook') { q.stroke(pet, 6, false); q.brux(pet); } else if (kind === 'scale') q.weigh(pet); else q.closeAct(pet, kind); const g = q.book().habits.find((p) => p.key === h.key); assert(g.open, h.key + kind); assert.deepEqual([g.pet, g.by, g.text, g.fresh], [pet, PETS[pet].name, h.text, true]);
    }
    const g = s.book().habits.find((h) => !h.open); assert(g.when && !g.title && !g.text); assert.equal(s.readPage('brux'), true); assert.equal(s.readPage('brux'), false); assert.equal(s.readPage('x'), false); assert.equal(s.readPage('toString'), false); assert.equal(again(w).sim.book().habits[0].fresh, false);
  },
  '图鉴：提一声就好，不在摸的时候，不连着来'() {
    const w = make(FULL), s = w.sim; s.stroke(5, 6, true); s.brux(5); for (let k = 0; k < 40; k++) { w.t += 1000; s.stroke(5, 1, true); s.tick(1); } assert.equal(w.pages.length, 0); s.rise(); w.t += 3000; s.tick(1); assert.equal(w.pages.length, 0);
    w.busy = true; w.t += 9000; s.tick(1); assert.equal(w.pages.length, 0); w.busy = false; s.tick(1); assert.equal(w.pages.length, 1); assert.deepEqual(w.pages[0].keys, ['brux']); assert.equal(w.pages[0].text, '小知识翻开一页：咯咯磨牙。');
    s.event('play', { pet: 0, with: [1] }); w.t += 30e3; s.tick(1); s.event('greet', { pet: 0, with: [1] }); w.t += 30e3; s.tick(1); assert.equal(w.pages.length, 1); w.t += 190e3; s.tick(1, true); assert.equal(w.pages.length, 1); s.tick(1); assert.equal(w.pages.length, 2); assert.equal(w.pages[1].text, '小知识翻开了 2 页。'); w.t += 1e6; s.tick(1); assert.equal(w.pages.length, 2);
    // 乱玩一小时：两回之间至少隔九十秒，每页只提一回
    const v = make(FULL, { seed: 3 }), r = rng(8), kinds = Object.keys(copy.LINES), at = []; for (let k = 0; k < 1800; k++) { v.t += 2000; const pet = Math.floor(r() * 12); if (r() < 0.4) v.sim.event(kinds[Math.floor(r() * kinds.length)], { pet, with: [(pet + 1) % 9], sec: 6, food: 'seed' }); const n = v.pages.length; v.sim.tick(2); if (v.pages.length > n) at.push(v.t); } at.forEach((t, k) => assert(!k || t - at[k - 1] >= 90e3)); const keys = v.pages.flatMap((p) => p.keys); assert.equal(new Set(keys).size, keys.length); assert(keys.length > 15);
    // 新玩家头两步引导没走完先不提；提过的下回开门不再提
    const u = make(null); u.sim.event('greet', { pet: 0, with: [1] }); u.t += 60e3; u.sim.tick(1); assert.equal(u.pages.length, 0); assert.equal(u.sim.book().open, 1); u.sim.skipGuide(); u.sim.tick(1); assert.equal(u.pages.length, 1); const x = again(u); x.t += 1e6; x.sim.tick(1); assert.equal(x.pages.length, 0); return `一小时提 ${at.length} 回`;
  },
  '图鉴：没到的只有剪影，正文里也不点名'() {
    const s = make(null).sim, b = s.book(); assert.deepEqual(b.pets[9], { i: 9, here: false, text: '还没来' }); assert.equal(b.pets.length, 12); assert.equal(b.pets[5].type, '暹罗'); assert.equal(b.pets[5].weight, '还没称过'); assert.equal(b.pets[5].likes.length, 5); assert(b.habits.filter((h) => h.later).every((h) => h.who === 'hamster')); clean(s);
    const all = () => { const q = s.book(); return JSON.stringify([q.pets.map((p) => p.facts), q.care]); }; assert.match(all(), /咱家黑豆是绝育过的公鼠/); assert.match(all(), /也不能跟大鼠住/);
    while (s.next()) { s.state.steps = 200; s.welcome(); clean(s); } assert.match(all(), /所以年糕那一身白底下/); assert.match(all(), /咱家黑豆和芋圆是绝育过的公鼠/); assert.match(all(), /所以布丁、汤圆、团子各住各的/); assert(!/\{(males|hams)\}/.test(all())); assert(s.book().habits.every((h) => !h.later));
    s.weigh(5); assert.match(s.book().pets[5].weight, /^\d+ 克$/); assert.equal(pages.CARE[0].key, 'together'); s.book().sources.forEach((q, i) => { assert.equal(q.n, i + 1); assert(q.text && q.link && q.note, q.url); assert.match(q.url, /^https:\/\//); assert(!/undefined|\.\.|, ,/.test(q.text), q.text); });
    assert.equal(pages.FACTS.length, 12); for (const c of pages.CARE) for (const t of c.text) assert(t.length <= 70, t); for (const h of pages.HABITS) assert(h.text.length <= 70 && h.when.length <= 20, h.key);
  },
  '参考文献：论文在前，著者、刊名、年份齐，网页不重复'() {
    const S = pages.SOURCES, papers = S.filter((q) => q.doi), web = S.filter((q) => !q.doi); assert.deepEqual(S, [...papers, ...web]); assert(papers.length >= 17); const urls = S.map((q) => pages.cite(q).url); assert.equal(new Set(urls).size, urls.length);
    for (const q of papers) { assert.match(q.by, /^[A-Z-]{2,}( [A-Z](-[A-Z])?)+(, |$)/, q.doi); assert(q.by.split(', ').length <= 4 && (q.by.split(', ').length < 4 || q.by.endsWith(', et al')), q.by); assert(q.journal && q.title && q.at, q.doi); assert(Number.isInteger(q.year) && q.year > 1900 && q.year <= 2026, q.doi); assert.match(q.doi, /^10\.\d{4,}\/\S+$/); }
    for (const q of web) { assert(q.by && q.title, q.url); for (const d of [q.date, q.seen]) assert(d === undefined || /^\d{4}-\d\d-\d\d$/.test(d), q.url); }
    const at = (doi) => { const c = pages.cite(S.find((q) => q.doi === doi)); return c.text + c.link; };
    assert.equal(at('10.1126/science.aax4705'), 'REINHOLD A S, SANGUINETTI-SCHECK J I, HARTMANN K, et al. Behavioral and neural correlates of hide-and-seek in rats[J]. Science, 2019, 365(6458): 1180-1183. DOI: 10.1126/science.aax4705'); assert.match(at('10.3791/4288'), /Experiments, 2013\(71\)\. DOI/);
    assert.match(pages.cite(web.find((q) => /msdvetmanual.*hamsters$/.test(q.url))).text, /^MSD Veterinary Manual\. Hamsters\[EB\/OL\]\. \(2026-09-04\)\[2026-12-24\]\. $/); return `${papers.length} 篇论文，${web.length} 个网页`;
  },
  '图鉴：存档坏了逐页回落'() {
    const ok = { day: '2026-03-01', pet: 3, at: 1 }; assert.deepEqual(readSave({ ...FULL, book: { play: ok, ghost: ok, toString: ok } }).book, { play: ok });
    for (const j of [undefined, null, 5, 'x', [], [ok]]) assert.deepEqual(readSave({ ...FULL, book: j }).book, {}); for (const j of [null, 5, 'x', [], true]) assert.deepEqual(readSave({ ...FULL, book: { play: j } }).book, {});
    assert.deepEqual(readSave({ ...FULL, book: { play: { day: 7, pet: 99, at: 'x' } } }).book.play, { day: '', pet: 0, at: 2 }); assert.equal(readSave({ ...readSave(null), book: { play: { ...ok, pet: 7 } } }).book.play.pet, 0); assert.deepEqual(readSave(V1).book, {}); assert.deepEqual(readSave(TWO).book, {});
  },
  '改过的说法：老东西照样认，仓鼠家的瞭望台收走并退瓜子'() {
    const keep = [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }], shelf = { key: 'shelf', x: 0, z: -1, r: 0 }, raw = { ...FULL, seeds: 5, layouts: { pearl: [...keep, shelf], striped: [...keep, shelf], rats: [...keep, shelf] } }, s = readSave(raw);
    assert.equal(s.seeds, 25); assert.equal(s.stock.shelf, 2); assert.deepEqual(s.layouts.pearl, keep); assert.equal(s.layouts.rats.length, 3); const b = readSave(JSON.parse(JSON.stringify(s))); assert.equal(b.seeds, 25); assert.equal(b.stock.shelf, 2);
    const m = make(raw).sim; assert(!m.shop('pearl').some((q) => q.key === 'shelf')); assert(m.shop('rats').some((q) => q.key === 'shelf')); assert.equal(m.buy('shelf', 'pearl').ok, false);
    const bed = readSave({ ...FULL, bedding: { owned: { hemp: true, chamomile: true }, use: { rats: 'chamomile', pearl: 'hemp', syrian: 'aspen' } } }).bedding; assert.deepEqual(bed.use, { rats: 'chamomile', pearl: 'hemp', syrian: 'aspen', striped: 'paper' }); assert(bed.owned.aspen && bed.owned.paper && bed.owned.hemp); assert.equal(readSave(null).bedding.use.rats, 'paper');
    assert.deepEqual(m.snacks().map((q) => q.key), ['seed', 'corn', 'berry', 'yogurt']); assert.deepEqual(m.snacks('syrian'), m.snacks('rats')); for (const h of ['pearl', 'striped']) { assert.deepEqual(m.snacks(h).map((q) => q.key), ['seed', 'corn', 'pea', 'broccoli']); assert(m.shop(h).filter((q) => q.unfit).every((q) => q.locked)); assert.equal(m.buy('berry', h).ok, false); assert(m.buy('pea', h).ok); } assert.equal(m.buy('pea', 'rats').ok, false);
    assert(m.useSnack('pea') && m.returnSnack('pea') && m.useSnack('broccoli')); assert.deepEqual(['feed', 'apple', 'berry', 'yogurt', 'pouch', 'wave'].map((k) => m.eats(10, k)), [true, false, false, false, true, true]); assert(m.eats(9, 'yogurt') && m.eats(5, 'berry')); assert.equal(make(null).sim.state.which, 5); assert.equal(readSave({ ...V1, which: 3 }).which, 3);
    const text = JSON.stringify(copy) + JSON.stringify(goods); assert(!/羊毛|亚麻|洋甘菊|点点头顶|敲/.test(text));
  },
  '专属的句子里不提别的鼠'() {
    const names = PETS.map((p) => p.name), walk = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(walk) : []);
    for (const k of ['OWN', 'CLOSE', 'LIKES']) copy[k].forEach((v, i) => { for (const t of walk(v)) names.forEach((q, j) => assert(j === i || !t.includes(q), t)); }); copy.SCALE.own.forEach((t) => names.forEach((q) => assert(!t.includes(q), t)));
    for (const k of ['LINES', 'PETTING', 'TASKS', 'NOTES', 'GUIDE', 'LEVELS', 'NEXT', 'WISH', 'AGAIN', 'PARCEL', 'HELLO', 'RESTART', 'TICKLE', 'ARRIVE']) for (const t of walk(copy[k])) names.forEach((q) => assert(!t.includes(q), t));
    for (const g of goods.GIFTS) names.forEach((q) => assert(!g.text.includes(q), g.text)); assert.deepEqual(Object.keys(copy.ARRIVE).map(Number).sort((a, b) => a - b), [...ORDER].sort((a, b) => a - b));
  },
  '仓鼠家的瞭望台收走了，进窝说一声，只说一回'() {
    const keep = [{ key: 'bowl', x: 1, z: 1, r: 0 }, { key: 'bottle', x: 3, z: 1, r: 0 }], shelf = { key: 'shelf', x: 0, z: -1, r: 0 }, back = (s) => readSave(JSON.parse(JSON.stringify(s)));
    const s = readSave({ ...FULL, layouts: { pearl: [...keep, shelf] } }); assert.equal(s.owe, true); assert.equal(back(s).owe, true); // 还没说就关了页面，下回接着说
    s.owe = false; assert.equal(back(s).owe, false);
    for (const layouts of [{ rats: [...keep, shelf] }, { pearl: keep }, {}]) assert.equal(readSave({ ...FULL, layouts }).owe, false); assert.equal(readSave(null).owe, false); assert.equal(readSave({ ...FULL, owe: 'x' }).owe, false);
    assert.match(copy.TALL, /瞭望台.*瓜子/);
  },
  '还没解锁的说清楚等什么；开始界面那句读得通；引导里叫的是按钮上那只'() {
    const s = make({ ...FULL, here: ALL, steps: 200 }).sim, why = ['rats', 'pearl'].flatMap((h) => s.shop(h).filter((q) => q.locked).map((q) => q.why)).filter((t) => t && t.includes('“')); assert(why.length); for (const t of why) assert.match(t, /^等.+跟你到了“.+”/);
    const m = make({ ...FULL, here: ALL, steps: 200, seen: T0 - HOUR }).sim, line = (status) => m.hello([{ index: 5, status }]).line; m.refill('rats', 'food'); m.refill('rats', 'water'); assert.equal(line('去吃东西'), '可可正要去吃东西。'); assert.equal(line('在四处闻闻'), '可可在四处闻闻。');
    const g = make({}).sim; g.passGuide(); assert.match(g.guide(10).text, /汤圆/); assert(!/汤圆/.test(g.guide().text));
  },
  ...require('./levels.test.cjs'),
  ...require('./nest.test.cjs'),
  ...require('./own.test.cjs'),
};

if (!process.argv.includes('--play')) {
  let bad = 0; for (const [n, f] of Object.entries(tests)) { try { const r = f(); console.log('ok  ', n, r ? '· ' + r : ''); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } }
  console.log(bad ? `${bad} 项没过` : '全部通过'); process.exitCode = bad ? 1 : 0;
} else play();

// —— 模拟玩家 ——
// 一场里：约三成时间在摸，其余看和玩。小窝里的事件频率按一只鼠每分钟约 0.8 件算。有余钱就买想买的。
function play() {
  const FULL2 = { version: 1, guide: 0 }; arrive();
  for (const mins of [5, 15, 40]) {
    const w = make(FULL2, { seed: mins }), r = rng(mins * 7), s = w.sim, rows = []; let earned = 0, tasks = 0, days = {};
    const spend = () => { for (const h of HOMES) for (const it of s.shop(h.key)) if (it.kind === 'furniture' && it.cost && !it.count && !it.locked) { const b = s.buy(it.key, h.key); if (b.ok) { const now = s.layout(h.key) || goods.DEFAULT_KEYS[h.solo ? 'hamster' : 'rats'].map((key) => ({ key, x: 0, z: 0, r: 0 })); s.setLayout(h.key, [...now, { key: it.key, x: 0, z: 0, r: 0 }]); } } for (const it of s.shop()) if ((it.kind === 'bedding' || it.kind === 'decor') && !it.owned && !it.locked) s.buy(it.key, 'rats'); };
    for (let d = 0; d < 60; d++) {
      w.t = T0 + d * DAY + 11 * HOUR; s.visit(); const s0 = s.state.seeds; for (const h of HOMES) { s.refill(h.key, 'food'); s.refill(h.key, 'water'); if (s.care(h.key).clean < 0.3) s.clean(h.key); }
      let got = 0; const pets = PETS.map((_, i) => i).sort((a, b) => (r() - 0.5) + (a === 5 ? -0.3 : 0) - (b === 5 ? -0.3 : 0)).slice(0, mins < 10 ? 4 : 12);
      const ratsOnly = () => Math.floor(r() * 9);
      for (let sec = 0; sec < mins * 60; sec += 5) {
        w.t += 5000; const pet = pets[Math.floor(sec / 45) % pets.length];
        if (r() < 0.3) s.stroke(pet, 5, r() < 0.4);
        else if (r() < 0.12) s.closeAct(pet, ['feed', 'berry', 'wave', 'peek', 'stand'][Math.floor(r() * 5)]);
        else if (r() < 0.1) s.event('toy', { pet: ratsOnly() });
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
// 每位新来的要等多久。三种玩法：一直摸 / 边摸边玩 / 每天来五分钟
function arrive() {
  const out = {}, care = (s) => { for (const k of s.homes()) { s.refill(k, 'food'); s.refill(k, 'water'); if (s.care(k).clean < 0.5) s.clean(k); } };
  const mixed = (w, r, sec) => { const s = w.sim, pets = s.arrived(), pet = pets[Math.floor(sec / 45) % pets.length], a = r(); if (a < 0.3) s.stroke(pet, 5, r() < 0.4); else if (a < 0.38) s.closeAct(pet, ['feed', 'berry', 'wave', 'peek', 'stand'][Math.floor(r() * 5)]); else if (a < 0.44) s.event('toy', { pet: 1 }); if (r() < 0.5) s.event(['eat', 'drink', 'groom', 'play', 'chase', 'greet'][Math.floor(r() * 6)], { pet: 0, with: [1] }); };
  for (const [label, day, step] of [['只摸（分钟）', 1e9, (w) => w.sim.stroke(0, 5)], ['混着玩（分钟）', 1e9, mixed], ['每天 5 分钟（第几天）', 300, mixed]]) {
    const all = [];
    for (let seed = 1; seed <= 40; seed++) {
      const w = make(null, { seed }), r = rng(seed * 7), at = []; let total = 0;
      for (let d = 0; d < 60 && at.length < 7; d++) { w.t = T0 + d * DAY; w.sim.visit(); if (step === mixed) care(w.sim); for (let sec = 0; sec < day && at.length < 7; sec += 5) { step(w, r, sec); w.t += 5000; total += 5; if (w.sim.next().ready) { w.sim.welcome(); at.push(day < 1e9 ? d + 1 : total / 60); } } }
      all.push(at);
    }
    out[label] = Object.fromEntries(store.ORDER.map((i, k) => { const v = all.map((a) => a[k]).sort((a, b) => a - b), f = (x) => +x.toFixed(1); return [PETS[i].name, f(v[0]) === f(v[39]) ? f(v[20]) : `${f(v[20])}（${f(v[0])}~${f(v[39])}）`]; }));
  }
  console.log('新来的什么时候到'); console.table(out);
}
