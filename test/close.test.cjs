// node test/close.test.cjs   特写和窝里对得上：吃了多少、称出来多少、垫子上的渣
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: "export * from './src/sim/sim.js'; export * as store from './src/store.js'; export { PETS } from './src/pets.js';", resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8' }).outputFiles[0].text;
const m = new Module('sim'); m._compile(code, path.join(root, 'x.cjs')); const { createSim, store, PETS } = m.exports;
let t = new Date(2026, 2, 2, 9, 0).getTime(); const sim = (raw) => createSim({ save: store.readSave(raw), now: () => t, random: () => 0.6 });
const ALL = { version: 1, here: 4095, steps: 200, guide: 99 };
{ // 喂了就重，重多少有个头；不喂就一个数
  const s = sim(ALL); for (const [i, most] of [[0, 6], [3, 3], [9, 3], [11, 1]]) {
    const a = s.weigh(i).g; assert.equal(s.weigh(i).g, a); assert.equal(s.belly(i), 0);
    for (let k = 0; k < 20; k++) s.closeAct(i, i === 11 ? 'feed' : 'berry'); const b = s.weigh(i); assert(b.g > a && b.g <= a + most, `${PETS[i].name} ${a} ${b.g}`); assert.match(b.text, /刚吃|你喂的/); assert(!/[{}]/.test(b.text)); assert(s.belly(i) > 0.9);
  }
  const f = s.belly(0); t += 30 * 60e3; assert(s.belly(0) < f); t += 60 * 60e3; assert.equal(s.belly(0), 0); t += 864e5; s.tick(1); assert.equal(s.belly(0), 0);
}
{ // 窝里撒的也算；存一遍读回来还在
  const s = sim(ALL); s.event('treat', { pet: 5, food: 'berry' }); assert(s.belly(5) > 0.1); assert(sim(JSON.parse(JSON.stringify(s.state))).belly(5) > 0.1);
}
for (const [a, b] of [[undefined, ''], ['ssab', 'ssab'], ['<b>', ''], ['s'.repeat(37), ''], [7, '']]) assert.equal(store.readSave({ ...ALL, crumbs: a }).crumbs, b);
console.log('全部通过');
