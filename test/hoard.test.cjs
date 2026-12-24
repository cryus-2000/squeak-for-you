// node test/hoard.test.cjs   存粮：账本、存档、换垫料、离开、碗、日记
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export * from './src/sim/sim.js'; export * from './src/store.js'; export * as L from './src/sim/larder.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false }).outputFiles[0].text;
const m = new Module('hoard'); m._compile(code, path.join(root, 'hoard.bundle.cjs')); const { createSim, readSave, L } = m.exports, T0 = new Date(2026, 2, 2, 9).getTime(), HOUR = 3600e3;
const sim = (raw, w = { t: T0 }) => { w.sim = createSim({ save: readSave(raw), now: () => w.t, random: () => 0.4, onChange: () => { w.n = (w.n || 0) + 1; }, onNotice() {}, onDiary() {}, onPage: () => false }); return w; };
const BASE = { version: 1, which: 9, here: 4095, steps: 500, guide: 99, seen: T0, homes: Object.fromEntries(['rats', 'syrian', 'pearl', 'striped'].map((k) => [k, { food: 1, water: 1, clean: 1 }])) };
const tests = {
  '老存档没有存粮，照样读'() { const s = readSave(BASE); assert.deepEqual(s.hoard, { rats: { in: '', out: '', cheek: '' }, syrian: { in: '', out: '', cheek: '' }, pearl: { in: '', out: '', cheek: '' }, striped: { in: '', out: '', cheek: '' } }); assert.equal(s.which, 9); },
  '坏掉的存粮一样样挑着读'() {
    for (const bad of [null, 3, 'x', [], { syrian: 5 }, { syrian: { in: 7, out: ['s'], cheek: {} } }, JSON.parse('{"__proto__":{"in":"s"}}')]) assert.equal(L.total(readSave({ ...BASE, hoard: bad }).hoard.syrian), 0);
    const h = readSave({ ...BASE, hoard: { syrian: { in: 'sX<c' + 's'.repeat(99), out: 'k'.repeat(99), cheek: 'pppppppppp' }, rats: { in: 'sssssssss', out: 'sss', cheek: 's' } } }).hoard;
    assert.equal(h.syrian.in.length, L.CAP.in); assert.equal(h.syrian.in.slice(0, 3), 'scs'); assert.equal(h.syrian.out.length, L.CAP.out); assert.equal(h.syrian.cheek.length, L.CHEEK); assert.deepEqual(h.rats, { in: 'ssssss', out: '', cheek: '' });
  },
  '存了再读，一粒不差'() { const h = { in: 'skcpb', out: 'eys', cheek: 'kc' }, w = sim({ ...BASE, hoard: { syrian: h } }); assert.deepEqual(readSave(JSON.parse(JSON.stringify(w.sim.state))).hoard.syrian, h); },
  '换垫料：干粮留着，菜和果子拿走'() { const w = sim({ ...BASE, homes: { ...BASE.homes, syrian: { food: 1, water: 1, clean: 0.2 } }, hoard: { syrian: { in: 'spskb', out: 'cey', cheek: '' } } }); w.sim.clean('syrian'); assert.equal(w.sim.hoard('syrian').in, 'ssk'); assert.equal(w.sim.hoard('syrian').out, 'cy'); assert.equal(w.sim.care('syrian').clean, 1); },
  '搬走多少碗里就少多少，搬不空'() { const w = sim(BASE); w.sim.haul('pearl', 0.1); assert.ok(Math.abs(w.sim.care('pearl').food - 0.9) < 1e-9); w.sim.haul('pearl', 9); assert.ok(w.sim.care('pearl').food > 0); w.sim.haul('nope', 1); w.sim.haul('pearl', -1); assert.ok(w.sim.care('pearl').food < 0.1); },
  '你不在的时候慢慢多，六成封顶'() { const h = { in: '', out: '', cheek: 'ss' }; assert.equal(L.whileAway(h, 4, () => 0.6), 8); assert.equal(h.cheek, ''); for (let i = 0; i < 20; i++) L.whileAway(h, 100, () => 0.1); assert.ok(L.total(h) <= Math.ceil(56 * 0.6) && L.total(h) > 30); },
  '点粮堆说的话'() { assert.equal(L.sayHoard({ in: 'kkk', out: 'sscss' }, 'out', '布丁'), '布丁在墙根存了 5 粒：4 颗葵花籽、1 粒玉米。屋里还有 3 粒。'); assert.equal(L.sayHoard({ in: '', out: '' }, 'in', '布丁'), ''); },
  '日记：大鼠藏零食，仓鼠囤粮'() { const w = sim(BASE); const n = w.sim.state.diary.length; w.sim.event('stash', { pet: 0, home: 'rats', food: 'seed' }); assert.equal(w.sim.state.diary.length, n + 1); assert.ok(w.sim.state.diary[n].text.includes('葵花籽')); w.sim.event('hoard', { pet: 9, item: 'hoard', n: 4 }); assert.equal(w.sim.event('stash', { pet: 9 }), null); assert.equal(readSave(JSON.parse(JSON.stringify(w.sim.state))).diary.length, w.sim.state.diary.length); },
};
module.exports = tests;
if (require.main === module || process.env.ALL) { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 9).join('\n')); } } process.exitCode = bad ? 1 : 0; }
