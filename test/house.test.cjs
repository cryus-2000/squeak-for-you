// node test/house.test.cjs   换房子：老存档不动、每座各记各的布置、买来的一件不多一件不少、旧版页面写过一回也找得回来
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export * from './src/sim/sim.js'; export * as store from './src/store.js'; export * as goods from './src/sim/goods.js'; export * as houses from './src/sim/houses.js'; export { TYPES, planOf } from './src/home/plans/index.js'; export { PETS } from './src/pets.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8' }).outputFiles[0].text;
const m = new Module('house'); m._compile(code, path.join(root, 'house.bundle.cjs')); const { createSim, store, goods, houses, TYPES, planOf, PETS } = m.exports, { readSave } = store, { FURNITURE, GROUND } = goods;
const rng = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const T0 = new Date(2026, 2, 2, 9, 0).getTime(), copy = (v) => JSON.parse(JSON.stringify(v));
const FULL = (o = {}) => ({ version: 1, which: 5, pats: 4095, rubbed: 4095, seeds: 900, here: 4095, steps: 400, guide: 99, seen: T0, finale: 2, pets: PETS.slice(0, 12).map(() => ({ xp: 300, used: {}, counts: {} })), floors: { want: 0, seen: 3 }, layouts: { rats: [...GROUND, { key: 'hammock', x: 6.25, z: -1.25, r: 3, lv: 1 }, { key: 'chew', x: 1, z: 3, r: 0, s: '' }] }, ...o });
const make = (raw, seed = 1) => { const w = { t: T0 }; w.sim = createSim({ save: readSave(raw), now: () => w.t, random: rng(seed) }); w.s = w.sim.state; return w; };
const cost = (k) => FURNITURE[k].cost > 0;
// 每样买来的一共几件：柜子里加每座房子里摆着的
const tally = (s) => { const n = {}, add = (k, c = 1) => { if (cost(k)) n[k] = (n[k] || 0) + c; }; for (const [k, c] of Object.entries(s.stock)) if (c) add(k, c); for (const L of [s.layouts.rats, ...Object.values(s.houses).map((h) => h.layout)]) for (const p of L || []) add(p.key); return n; };

const tests = {
  '老存档：老字段逐字一样，住在木屋，另外几座没住过'() {
    const s = readSave(FULL()), t = readSave(copy(s)); assert.deepEqual(copy(t), copy(s)); assert.equal(s.house, 'wood'); assert.deepEqual(s.houses, {}); assert.equal(s.layouts.rats.length, FULL().layouts.rats.length); assert.deepEqual(s.floors, { want: 0, seen: 3 });
    const L = make(FULL()).sim.houses(); assert.deepEqual(L.map((h) => h.name), ['木屋', '书架小屋', '玻璃花房', '树屋', '露营车']); assert.deepEqual(L.map((h) => h.state), ['住着', '没住过', '没住过', '没住过', '没住过']); assert(L.every((h) => h.ok && h.floors.length >= 3 && h.text));
  },
  '三层搭好以前不能换，搭好以后一直能换'() {
    const w = make(FULL({ floors: { want: 0, seen: 2 } })); assert(!w.sim.houses()[1].ok); assert(!w.sim.moveTo('tree').ok); assert.equal(w.s.house, 'wood'); w.sim.raise(); assert(w.sim.houses()[1].ok); assert(w.sim.moveTo('tree').ok); w.s.floors.seen = 1; assert(w.sim.houses().every((h) => h.ok));
  },
  '只看一眼：什么都不记'() { const w = make(FULL()), was = JSON.stringify(w.s); for (const t of TYPES) { const p = w.sim.peekHouse(t); assert.equal(p.floors, planOf(t).openFloors(9)); p.layout.forEach((q) => (q.x = 99)); p.look.wall = 'x'; } assert.equal(w.sim.peekHouse('igloo'), null); assert.equal(JSON.stringify(w.s), was); },
  '搬去再搬回来：木屋一件没动，瓜子没少'() {
    const w = make(FULL()), wood = copy(w.s.layouts.rats), seeds = w.s.seeds;
    for (const t of TYPES.slice(1)) { const r = w.sim.moveTo(t); assert(r.ok && r.first, t); assert.equal(w.sim.house(), t); assert.equal(w.sim.floors().shown, planOf(t).openFloors(9)); assert.equal(w.sim.floors().due, false); const L = w.sim.layout('rats'); assert(L.some((p) => p.key === 'bowl') && L.some((p) => p.key === 'bottle')); assert(!w.sim.moveTo(t).ok); assert(w.sim.setLayout('rats', L)); assert.deepEqual(w.sim.layout('rats'), L, t); }
    const r = w.sim.moveTo('wood'); assert(r.ok && !r.first); assert.deepEqual(w.s.layouts.rats, wood); assert.equal(w.s.seeds, seeds); assert.deepEqual(w.sim.houses().map((h) => h.state), ['住着', '住过', '住过', '住过', '住过']);
  },
  '换房子不碰盼头：加盖、做过的小事、脚印都在，别的房子里没有加盖这回事，只有侧屋'() {
    const w = make(FULL()); w.s.goals.done = 7; w.s.goals.pets = { 0: 4 }; w.s.goals.prints = { 0: 1 }; const was = copy(w.s.goals); for (const t of [...TYPES.slice(1), 'wood', 'van']) { assert(w.sim.moveTo(t).ok); assert.deepEqual(copy({ ...w.s.goals, more: was.more }), was); assert.equal(w.sim.goal()?.title, planOf(t).wing === null ? undefined : '搭' + planOf(t).floors[planOf(t).wing].name); assert.equal(w.sim.floors().due, false); const v = make(copy(w.s)); assert.deepEqual(copy(v.s.goals), copy(w.s.goals)); }
    // 别的房子按几只搭几层，不用点开工；木屋的那本账不跟着动
    w.s.houses.tree.floors.seen = 1; w.s.goals.ok = 1; w.sim.moveTo('tree'); assert(w.sim.floors().due); assert.equal(w.sim.startFloor(), false); assert.equal(w.sim.raise().to, 4); assert.equal(w.s.goals.ok, 1); assert.equal(w.s.floors.seen, 3); w.sim.moveTo('wood'); assert.equal(w.sim.floors().built, 3);
  },
  '线上那版页面写过一回：小事和脚印也回得来'() {
    for (const move of [null, 'book']) { const w = make(FULL()); if (move) w.sim.moveTo(move); w.s.goals.done = 9; w.s.goals.prints = { 5: 2 }; w.s.goals.pets = { 5: 12 }; const b = JSON.parse(store.houseBackup(w.s)), old = copy(w.s); delete old.house; delete old.houses; delete old.goals; const s = readSave(store.mendHouses(old, b)); assert.deepEqual(copy(s.goals), copy(readSave(copy(w.s)).goals)); assert.equal(s.house, move || 'wood'); assert.deepEqual(readSave(store.mendHouses({ ...old, steps: -1 }, b)).goals.prints, {}); }
  },
  '气氛和地上的渣各记各的'() {
    const w = make(FULL()); w.sim.marks('rats').husks.push([1, 1, 0]); assert(w.sim.setLook('rats', { light: 'snow' }).ok); w.sim.moveTo('van'); assert.equal(w.sim.look('rats').light, 'oak'); assert.deepEqual(w.sim.marks('rats').husks, []); w.sim.marks('rats').husks.push([2, -1, 1]);
    const v = make(copy(w.s)); assert.deepEqual(v.sim.marks('rats').husks, [[2, -1, 1]]); v.sim.moveTo('wood'); assert.equal(v.sim.look('rats').light, 'snow'); assert.deepEqual(v.sim.marks('rats').husks, [[1, 1, 0]]);
  },
  '存档里混进了这座换不了的墙和屋顶：不要它，别的照留，照样搬得进去'() {
    for (const t of TYPES.slice(1)) { const w = make(FULL()); w.sim.moveTo(t); w.sim.setLook('rats', { light: 'snow' }); const s = copy(w.s); Object.assign(s.houses[t].look, { wall: 'berry', roof: 'berry', floor: 'berry', curtain: 'berry' }); const v = make(s); assert.deepEqual(Object.keys(v.s.houses[t].look).filter((k) => !houses.wearsIn(t).includes(k)), [], t); assert.equal(v.sim.look('rats').light, 'snow'); }
  },
  '从头开始：回木屋，另外几座都清掉'() { const w = make(FULL()); w.sim.moveTo('book'); w.sim.restart(); assert.equal(w.s.house, 'wood'); assert.deepEqual(w.s.houses, {}); assert.equal(store.houseBackup(w.s), null); },
  '鼠少的时候住得矮，来了新的再往上收拾，一步可能多两块'() {
    const w = make(FULL({ here: 0b11111111111, own: [] })), n = w.sim.residents('rats').length; w.s.here = 0b101111; w.sim.moveTo('tree'); const a = w.sim.floors(); assert.equal(a.shown, 1); w.s.here = 4095; const f = w.sim.floors(); assert.equal(f.open, 4); assert(f.due); const had = tally(w.s), r = w.sim.raise(); assert(n >= 5); assert.equal(r.to, 4); assert(/收拾好了/.test(r.text)); assert.equal(w.sim.floors().due, false); assert.equal(w.sim.raise(), null);
    assert(w.sim.fold(3)); assert.equal(w.sim.floors().shown, 4, '树屋第三块和第四块是一起的'); assert(w.sim.fold(2)); assert.equal(w.sim.floors().shown, 2); assert(w.sim.floors().stowed > 0); const L = w.sim.layout('rats'), all = w.s.houses.tree.layout.length; w.sim.setLayout('rats', L); assert.equal(w.s.houses.tree.layout.length, all); assert(had);
  },
  '乱搬乱买乱存三百步：买来的一件不多一件不少'() {
    for (let seed = 1; seed <= 12; seed++) {
      const R = rng(seed * 77), pick = (a) => a[Math.floor(R() * a.length)]; let w = make(FULL({ seeds: 1e6 }), seed), want = tally(w.s), was = null; const been = new Set(), add = (k, c) => { if (cost(k)) want[k] = (want[k] || 0) + c; if (!want[k]) delete want[k]; };
      for (let n = 0; n < 300; n++) {
        const k = R(); was = w.sim.house();
        if (k < 0.25) { const t = pick(TYPES), r = w.sim.moveTo(t, { bring: R() < 0.4 }); if (r.first) for (const p of w.sim.layout('rats')) add(p.key, 1); }
        else if (k < 0.6) { const g = pick(goods.GOODS.filter((q) => q.only !== 'hamster')), r = w.sim.buy(g.key, 'rats'); if (r.ok) { const P = planOf(w.sim.house()), L = [...w.sim.layout('rats'), { key: g.key, x: 1, z: 1, r: 0, s: r.style || '' }]; assert(P.inZone); if (r.from === 'new') add(g.key, 1); assert(w.sim.setLayout('rats', L)); } }
        else if (k < 0.8) { const L = w.sim.layout('rats'), i = Math.floor(R() * L.length), p = L[i]; if (p && !FURNITURE[p.key].keep) { const rest = L.filter((_, j) => j !== i); w.sim.store(p.key, 'rats', p.s); w.sim.setLayout('rats', rest); if (!cost(p.key)) w.s.stock[p.key] = 0; } }
        else if (k < 0.88) w.sim.setLayout('rats', null);
        else if (k < 0.94) w.sim.fold(1 + Math.floor(R() * 4)); else w = make(copy(w.s), seed + n);
        assert.deepEqual(tally(w.s), Object.fromEntries(Object.keys(want).sort().map((q) => [q, want[q]]).filter((q) => q[1])), `seed ${seed} step ${n} ${was} ${k}`);
      }
      void been;
    }
  },
  '搬走前说的“买来的几件”，和真收进木箱的一样；不带就一件不动'() {
    const raw = FULL(); raw.layouts.rats.push({ key: 'mushroom', x: 2.5, z: -1, r: 0, lv: 1 }); for (const bring of [true, false]) {
      const w = make(raw), n0 = tally(w.s), before = copy(w.s.layouts.rats), { go, stay } = houses.bought(w.s), box = copy(w.s.stock); assert(go.length && stay.length); assert.equal(go.length + stay.length, before.length); assert.deepEqual(copy(w.s.layouts.rats), before, '只是数一数');
      assert(w.sim.moveTo('tree', { bring }).ok); const more = Object.keys(w.s.stock).reduce((n, k) => n + (w.s.stock[k] || 0) - (box[k] || 0), 0); assert.equal(more, bring ? go.length : 0); assert.deepEqual(copy(w.s.layouts.rats), bring ? copy(stay) : before);
      const n1 = tally(w.s), gift = tally({ stock: {}, layouts: { rats: [] }, houses: { tree: w.s.houses.tree } }); for (const k of Object.keys(gift)) n1[k] -= gift[k]; for (const k of Object.keys({ ...n0, ...n1 })) assert.equal(n1[k] || 0, n0[k] || 0, k);
    }
  },
  '坏掉的存档：读得出来，买的都还在，坏一座不连累别的'() {
    const w = make(FULL()); for (const t of TYPES.slice(1)) w.sim.moveTo(t); const good = copy(w.s), n0 = tally(w.s);
    for (const [k, bad] of [['house', 'igloo'], ['house', 7], ['houses', 5], ['houses', []], ['houses', { tree: 3 }]]) { const s = readSave({ ...copy(good), [k]: bad }); assert(TYPES.includes(s.house)); assert(s.house === 'wood' || s.houses[s.house]); }
    { const g = copy(good); g.houses.tree.layout = g.houses.tree.layout.filter((p) => p.key !== 'bowl'); g.houses.book.layout.forEach((p) => (p.x += 40)); g.houses.van.floors = { want: 3.5, seen: 99 }; const s = readSave(g); assert(s.houses.tree.layout.some((p) => p.key === 'bowl')); assert.deepEqual(tally(s), n0); assert.deepEqual(copy(s.houses.green), good.houses.green); assert.equal(s.houses.van.floors.seen, 2); }
    { const s = readSave({ ...copy(good), houses: { ...copy(good.houses), igloo: { layout: [1] } } }); assert.deepEqual(s.houses.igloo, { layout: [1] }, '认不出的房子原样留着'); assert(make(copy(s)).sim.houses().length === 5); }
  },
  '旧版页面写过一回：几座房子都找得回来；在旧版里从头开始过就不补'() {
    const w = make(FULL()); w.sim.moveTo('tree'); const b = JSON.parse(store.houseBackup(w.s)), old = copy(w.s); delete old.house; delete old.houses; old.steps += 3; const s = readSave(store.mendHouses(old, b)); assert.equal(s.house, 'tree'); assert.deepEqual(copy(s.houses), copy(w.s.houses));
    assert.equal(readSave(store.mendHouses({ ...old, steps: 0 }, b)).house, 'wood'); assert.equal(readSave(store.mendHouses({ ...copy(w.s), house: 'wood', houses: {} }, b)).house, 'wood'); for (const bad of [null, 5, {}, { houses: 5, steps: 0 }]) assert(readSave(store.mendHouses(old, bad)));
    // 从头开始以后又玩了很久，脚印比备份还多，可是来过的、摸过的没那么多：照样不补
    const anew = { ...copy(old), steps: old.steps + 500, here: 0b101111, pats: 0b11, told: undefined, own: undefined }; assert.equal(readSave(store.mendHouses(anew, b)).house, 'wood'); assert.equal(store.retell(anew, JSON.parse(store.retold(w.s))).told, undefined); assert.equal(store.mend(anew, JSON.parse(store.backup(w.s))).own, undefined);
    const mem = {}; global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { if (k === store.OWN_KEY) throw new Error('full'); mem[k] = v; }, removeItem: (k) => delete mem[k] }; w.s.steps += 1; assert.equal(store.writeSave(w.s), true); assert(mem[store.HOUSE_KEY] && mem[store.TOLD_KEY], '一份备份存不下，另外两份照存'); global.localStorage.setItem = (k, v) => (mem[k] = v); w.s.steps += 1; assert.equal(store.writeSave(w.s), true); mem[store.SAVE_KEY] = JSON.stringify(old); assert.equal(store.loadSave().house, 'tree'); delete global.localStorage;
  },
  '舒适度和小事：每座都算得出来，自带的窝算睡位'() { const w = make(FULL()); for (const t of TYPES) { w.sim.moveTo(t); const c = w.sim.comfort('rats'); assert(c.score > 0 && c.notes.length); assert(w.sim.today().length === 3); assert(w.sim.lookParts('rats').length >= 2); assert(w.sim.shop('rats').length); } },
};
(async () => { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { await f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 24).join('\n').slice(0, 1400)); } } console.log(bad ? `${bad} 项没过` : '全部通过'); process.exitCode = bad ? 1 : 0; })();
