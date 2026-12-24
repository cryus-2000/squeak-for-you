// node test/feel.test.cjs   四根小条和小气泡的规则：存取校验、离开时降多少、心情的上下限、气泡挑谁
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const out = require('esbuild').buildSync({ stdin: { contents: `export * as F from './src/sim/feel.js'; export * as store from './src/store.js'; export { NATURE, MOOD_NATURE } from './src/sim/nature.js'; export { LINES } from './src/sim/copy.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' });
const m = new Module('feel'); m.paths = module.paths; m._compile(out.outputFiles[0].text, path.join(root, 'feel.cjs'));
const { F, store, NATURE, MOOD_NATURE, LINES } = m.exports, real = (i) => i < 12, H = 3600e3, near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} ${b}`);
const rat = (i, o) => ({ i, food: 0.9, water: 0.9, joy: 0.9, awake: true, out: true, idle: true, playful: false, bond: 5, ...o }), full = { food: 1, water: 1 }, none = { food: 0, water: 0.1 };
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const tests = {
  '坏的存档读成空的，数收进 0 到 1'() {
    for (const bad of [undefined, null, 3, 'x', [], { v: [] }, { v: { 0: [1, 1, 1] } }, { v: { 0: [1, 1, 1, null] } }, { v: { 40: [1, 1, 1, 1], a: [1, 1, 1, 1] } }]) assert.deepEqual(F.readFeel(bad, real).v, {});
    assert.deepEqual(F.readFeel({ at: 5, v: { 2: [-1, 2, 0.5, 0.4] } }, real), { at: 5, v: { 2: [0, 1, 0.5, 0.4] } }); assert.equal(F.readFeel({ at: 'x' }, real).at, 0);
    const n = { food: 0.1234, water: 0.5, energy: 1.2, joy: -1 }; assert.deepEqual(F.unpack(F.pack(n)), { food: 0.123, water: 0.5, energy: 1, joy: 0 });
  },
  '离开：最多降四分之一，不低过 0.35，本来更低的不动，时钟倒着走也不涨'() {
    const f = { at: 1000, v: { 0: [1, 0.5, 0.2, 0.35] } }, go = (h) => F.rested(f, 1000 + h * H).v[0];
    assert.deepEqual(go(0), f.v[0]); assert.deepEqual(go(1000), [0.75, 0.35, 0.2, 0.35]); assert(go(1)[0] > 0.9 && go(1)[0] < 1); assert.deepEqual(go(-5), f.v[0]); assert.deepEqual(F.rested({ at: 0, v: {} }, 9).v, {});
  },
  '心情：二十分钟落到 0.4 就停，自己玩涨不满，你陪着能涨满'() {
    let j = 1; for (let s = 0; s < 1200; s++) j = F.fade(j, 1); near(j, 0.4); assert.equal(F.fade(j, 999), F.JOY.rest); assert.equal(F.fade(0.2, 9), 0.2);
    for (let k = 0; k < 99; k++) j = F.gladder(j, 'play'); near(j, 0.7); assert.equal(F.gladder(0.9, 'play'), 0.9); for (let k = 0; k < 9; k++) j = F.gladder(j, 'toy'); assert.equal(j, 1); assert.equal(F.gladder(0.5, 'sleep'), 0.5);
  },
  '气泡：能自己解决的不冒，睡着、躲着的不冒'() {
    assert.equal(F.wantOf(rat(0, { food: 0.1 }), full), ''); assert.equal(F.wantOf(rat(0, { food: 0.1 }), none), 'food'); assert.equal(F.wantOf(rat(0, { water: 0.1 }), none), 'water'); assert.equal(F.wantOf(rat(0, { food: 0.35 }), none), '');
    for (const o of [{ awake: false }, { out: false }]) assert.equal(F.wantOf(rat(0, { food: 0.1, joy: 0.1, ...o }), none), '');
    assert.equal(F.wantOf(rat(0, { joy: 0.4 }), full), 'heart'); assert.equal(F.wantOf(rat(0, { joy: 0.4, playful: true }), full), 'play'); assert.equal(F.wantOf(rat(0, { joy: 0.4, bond: 1 }), full), ''); assert.equal(F.wantOf(rat(0, { joy: 0.4, idle: false }), full), '');
  },
  '气泡：最多两只，同一只隔几分钟，同一样不两只一起'() {
    const L = [rat(0, { food: 0.3 }), rat(1, { food: 0.1 }), rat(2, { joy: 0.4 })], ask = (o) => F.pickWant(L, { care: none, now: 1000, ...o });
    assert.deepEqual([ask().i, ask().kind], [1, 'food']); assert.equal(ask({ shown: [{ i: 1, kind: 'food' }] }).i, 2); assert.equal(ask({ shown: [{ i: 1, kind: 'food' }, { i: 5, kind: 'play' }] }), null);
    assert.equal(ask({ seen: { 1: 900 } }).i, 0); assert.equal(ask({ seen: { food: 990, 2: 900 } }), null); assert.equal(ask({ seen: { any: 995 } }), null); assert.equal(F.pickWant([], { care: none, now: 0 }), null);
  },
  '气泡：碗满了、哄高兴了就收'() {
    assert(F.stands('food', rat(0), none)); assert(!F.stands('food', rat(0), full)); assert(F.stands('heart', rat(0, { joy: 0.5 }), full)); assert(!F.stands('play', rat(0), full)); assert(!F.stands('food', rat(0, { awake: false }), none));
  },
  '爱玩的有几只，不是全部；词都念得出来'() {
    const n = NATURE.filter(F.playful).length; assert(n >= 2 && n <= 8, n); assert(F.playful(MOOD_NATURE.play)); assert(!F.playful(undefined));
    for (const k of F.KEYS) { const s = new Set([0, 0.36, 0.6, 1].map((v) => F.words(k, v))); assert.equal(s.size, 4); assert(F.NAME[k]); } assert(LINES.hungry.length <= 3);
  },
  '存档：旧的读得进；存了再读还在；认不得 feel 的旧页面存过一回也补得回来'() {
    const old = store.readSave({ v: 3, here: 4095, pats: 4095, steps: 12 }); assert.deepEqual(old.feel, { at: 0, v: {} });
    old.feel = { at: 1e12, v: { 0: [0.5, 0.6, 0.7, 0.8], 11: [0.1, 0.2, 0.3, 0.4] } }; assert.deepEqual(store.readSave(JSON.parse(JSON.stringify(old))).feel, old.feel);
    const raw = JSON.parse(JSON.stringify(old)); delete raw.feel; assert.deepEqual(store.readSave(store.refeel(raw, JSON.parse(store.refelt(old)))).feel, old.feel);
    assert.equal(store.refelt({ ...old, steps: 0 }), null); const other = { ...raw, steps: 1 }; assert.equal(store.refeel(other, JSON.parse(store.refelt(old))), other, '从头来过的不补');
  },
};
let bad = 0; for (const [k, f] of Object.entries(tests)) try { f(); } catch (e) { bad++; console.log('FAIL', k, e.stack.slice(0, 500)); }
console.log(bad ? `${bad} failed` : 'feel ok'); process.exitCode = bad ? 1 : 0;
