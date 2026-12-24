// 两边合到一处以后才有的事：几份备份一起留得住，招牌动作两头都记，桌上的东西每种房子都有地方，左上那枚和提示
const assert = require('node:assert/strict'), path = require('path'), Module = require('module'), root = path.resolve(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export { createSim } from './src/sim/sim.js'; export * as store from './src/store.js'; export { deskOf } from './src/home/plans/desk.js'; export { TYPES, planOf } from './src/home/plans/index.js'; export { MORE } from './src/sim/goals.js'; export { KINDS } from './src/ui/notice.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'error' }).outputFiles[0].text;
const m = new Module('whole'); m._compile(code, path.join(root, 'whole.bundle.cjs')); const { createSim, store, deskOf, TYPES, planOf, MORE } = m.exports, copy = (v) => JSON.parse(JSON.stringify(v));
const FULL = { version: 1, guide: 99, here: 4095, pats: 4095, steps: 300, seeds: 60, floors: { want: 0, seen: 3 } };
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => void (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const make = (raw, more) => { const said = [], sim = createSim({ save: store.readSave(raw), onNotice: (t, g, top, q) => said.push(q?.kind || ''), ...more }); return { sim, s: sim.state, said }; };
const LATER = ['told', 'goals', 'house', 'houses']; // 线上那版不认识的

const T = {
  '说过的、盼头、房子：线上那版来回写几趟，一样都不丢'() {
    const w = make(FULL); assert(w.sim.moveTo('tree').ok); Object.assign(w.s.told, { moved: true, dress: true, seen: ['care', 'houses'] }); w.s.goals.done = 7; w.s.goals.prints = { 5: 2 }; w.s.goals.pets = { 5: 12 };
    const want = copy(Object.fromEntries(LATER.map((k) => [k, w.s[k]]))); assert.equal(store.writeSave(w.s), true);
    for (let i = 0; i < 4; i++) {
      const old = JSON.parse(mem[store.SAVE_KEY || 'squeak-loft-v1']), b = JSON.parse(mem[store.OWN_KEY]); for (const k of LATER) { delete old[k]; delete b[k]; } old.steps += 2; b.steps = old.steps; // 旧版读了、玩了一会儿、连 own 那份备份也重写了
      mem['squeak-loft-v1'] = JSON.stringify(old); mem[store.OWN_KEY] = JSON.stringify(b); const s = store.loadSave(); for (const k of LATER) assert.deepEqual(copy(s[k]), want[k], `${k} 第 ${i} 趟`); assert.equal(s.steps, 300 + 2 * (i + 1)); store.writeSave(s);
    }
    const old = JSON.parse(mem['squeak-loft-v1']); for (const k of LATER) delete old[k]; old.steps = 0; mem['squeak-loft-v1'] = JSON.stringify(old); const s = store.loadSave(); assert.equal(s.house, 'wood'); assert.deepEqual(s.houses, {}); // 在旧版里从头开始过，不补
  },
  '招牌动作：次数记着，正想看它的那件小事也算做到'() {
    let hit = 0; for (let seed = 1; seed < 400 && !hit; seed++) {
      let n = seed; const w = make(FULL, { random: () => ((n = (n * 16807) % 2147483647) / 2147483647), around: () => [...Array(12).keys()].map((i) => ({ i, asleep: false })) }), { sim, s } = w; sim.event('sign', { pet: 0, sign: 'vet' }); assert.equal(s.pets[0].counts['sign:vet'], 1);
      for (const q of s.daily.tasks) { q.have = 99; q.taken = true; } sim.tick(2); const q = s.goals.more[0]; if (q?.kind !== 'sign') continue;
      const was = s.pets[q.pet].counts[`sign:${q.key}`] || 0, need = MORE.sign.need || 1; for (let k = 0; k < need; k++) sim.event('sign', { pet: q.pet, sign: q.key }); assert.equal(s.pets[q.pet].counts[`sign:${q.key}`], was + need); assert(w.said.includes('more'), '小事说做到了'); hit = 1;
    }
    assert(hit, '没碰上看招牌动作的那种小事');
  },
  '桌上的东西：每种房子三种屏幕都有地方，不在房子占的地上'() {
    for (const type of TYPES) { const D = deskOf(type), [a, b, , d] = planOf(type).LV[0].rect; assert(D && Array.isArray(D.busy), type); for (const k of ['wide', 'low', 'tall']) for (const q of ['care', 'guidebook', 'diary', 'gifts']) { assert(D[k][q]?.length, `${type} ${k} ${q}`); for (const [x, z] of D[k][q]) assert(x < a || x > b || z > d, `${type} ${k} ${q} ${x},${z}`); } }
  },
};
for (const [k, f] of Object.entries(T)) { f(); console.log('ok 合到一处：' + k); }
