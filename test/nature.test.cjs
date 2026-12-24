// node test/nature.test.cjs   性格：表里的键齐不齐、每个招牌动作真的演得出来、叫两声才来的那只、日记和图鉴怎么记
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }, real = Math.random;
dice(1); // 装载时也掷骰子，先定好，每次跑出来才一样
const X = (() => { // 要显卡的只有一句：拿房间照出环境光。换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Critter } from './src/home/critter.js'; export { Home } from './src/home/home.js'; export * as nature from './src/sim/nature.js'; export * as store from './src/store.js'; export { createSim } from './src/sim/sim.js'; export { PETS } from './src/pets.js'; export { MOODS } from './src/own.js'; export { noticeNew } from './src/home/notice.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('nature'); m._compile(r.outputFiles[0].text, path.join(root, 'nature.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
// 真的窝，不画出来
function nest({ Home }, seed, floors = 1, n = 5, key = 'rats') {
  dice(seed); const care = { food: 0.9, water: 0.9, clean: 0.9 }, ev = [];
  const h = new Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => care, getLayout: () => null, getBond: () => 3, sound: none, stopSound: none, save: none, event: (k, d) => ev.push([k, d]), notify: none, lite: false, night: false, getFloors: () => floors, residents: () => Array.isArray(n) ? n : Array.from({ length: n }, (_, i) => i) });
  return { h, ev, run(secs, look) { for (let i = 0; i < secs * 30; i++) { h.frame(1 / 30); if (look?.()) return true; } return false; } };
}
const KEYS = [['patrol', 'vet'], ['rush', 'corner'], ['flop', 'snooze'], ['zoom', 'snatch'], ['primp', 'redo'], ['come', 'tag-along'], ['haul', 'tuck'], ['sway', 'sniffyou'], ['stomp', 'summit'], ['pouch', 'inspect'], ['sprint', 'sandroll'], ['tunnel', 'slowcall']];
const MOOD = { play: ['zoom', 'snatch'], cuddle: ['redo', 'come'], tidy: ['haul', 'tuck'], dig: ['tunnel', 'stomp'], slow: ['flop', 'vet'] };
const HOME = { 9: 'syrian', 10: 'pearl', 11: 'striped' };
const tests = {
  async '表：键是定死的，每个都有话说，也都有人会演'() {
    const { nature: N, Critter, MOODS, PETS } = await X; assert.deepEqual(N.NATURE.map((q) => q.signs), KEYS); assert.deepEqual(Object.fromEntries(Object.entries(N.MOOD_NATURE).map(([k, v]) => [k, v.signs])), MOOD); assert.deepEqual(Object.keys(N.MOOD_NATURE).sort(), Object.keys(MOODS).sort());
    assert.deepEqual(Object.keys(N.SIGNS).sort(), [...new Set(KEYS.flat())].sort());
    for (const [k, v] of Object.entries(N.SIGNS)) { assert.equal(typeof Critter.prototype['sign_' + k], 'function', k); assert(v.say.includes('{a}') && !v.page.includes('{a}')); assert(!/解锁|瓜子|！！|[a-z]{3}/i.test(v.say + v.page), k); for (const p of PETS) assert(!(v.say + v.page).includes(p.name), k); }
    for (const q of [...N.NATURE, ...Object.values(N.MOOD_NATURE)]) { for (const k of ['put', 'woke']) assert(q.signs.includes(q.react[k]), q.signs + k + q.react[k]); for (const k of ['new', 'call', 'near', 'noise']) assert(q.react[k], q.signs + k); for (const v of Object.values(q.want)) assert(v > 0 && v < 20); }
    assert.equal(N.natureOf({ own: true, mood: 'dig' }, 12), N.MOOD_NATURE.dig); assert.deepEqual(N.signsOf({ own: true }, 13), []); assert.deepEqual(N.signsOf(undefined, 40), []);
  },
  async '每个招牌动作都演得完，演的时候报一声，演完手脚收干净'() {
    const M = await X, all = []; for (let i = 0; i < 12; i++) for (const key of KEYS[i]) {
      let seen = 0; for (let seed = 1; seed < 7 && !seen; seed++) {
        const w = nest(M, seed * 13 + i, 1, i > 8 ? [i] : [...new Set([i, 0, 4, 5])], HOME[i] || 'rats'); w.run(2); const p = w.h.pets.find((q) => q.index === i); Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 });
        p.interrupt(p['sign_' + key](), 'sign_' + key); const n0 = w.ev.length; w.run(60, () => p.doing !== 'sign_' + key && !p.queue); seen = w.ev.slice(n0).filter(([k, d]) => k === 'sign' && d.sign === key && d.pet === i).length; assert(w.h.pets.every((q) => [q.c.x, q.c.z, q.h].every(Number.isFinite)));
        w.run(1); assert(p.doing.startsWith('sign_') || !p.gusty && !p.rolls && p.hurry !== 0, `${key} ${p.doing} ${p.status} ${p.gusty} ${p.rolls}`); assert(Math.abs(p.rig.tilt) < 0.6);
      } if (!seen) all.push(i + key);
    } assert.deepEqual(all, [], '没演出来：' + all);
  },
  async '放着不管，隔几分钟就看得见；不是一刻不停'() {
    const M = await X, kinds = {}; for (const seed of [5, 6]) { const w = nest(M, seed, 1, 5); w.run(1200); const by = {}; for (const [k, d] of w.ev) if (k === 'sign') (by[d.pet] ||= []).push(d.sign);
    for (let i = 0; i < 5; i++) { assert(by[i]?.length >= 5 && by[i].length <= 24, i + ' ' + by[i]?.length); for (const q of by[i]) (kinds[i] ||= new Set()).add(q); } }
    for (let i = 0; i < 5; i++) assert.equal(kinds[i].size, 2, i + ' ' + [...kinds[i]]); // 两样招牌都露过脸；一窝二十分钟里碰巧只演一样，不算坏
  },
  async '钻隧道的时候被什么顶住了，过几秒自己出来，不会一直卡着'() {
    const M = await X, w = nest(M, 4, 1, [11], 'striped'); w.run(2); const p = w.h.pets[0]; while (p.asleep) w.run(5); p.interrupt(p.tunnel(), 'tunnel'); assert(w.run(20, () => p.busy)); const s = p.s;
    assert(w.run(20, () => { if (p.busy) p.s = Math.min(p.s, s + 0.02); return !p.busy; }), '还卡着'); w.run(20); assert(p.nav.clearance(p.c.x, p.c.z) > -0.2 || p.inside || p.busy, '没站到空地上');
  },
  async '团子：叫第一声不来，第二声才来'() {
    const M = await X, w = nest(M, 3, 1, [11], 'striped'); w.run(2); const p = w.h.pets[0]; while (p.asleep) w.run(5); assert.equal(w.h.callPet(p), false); w.run(1); assert.notEqual(p.doing, 'come'); while (p.asleep || p.inside || p.busy) w.run(1); /* 正钻着隧道的，等它出来再叫 */ assert.equal(w.h.callPet(p), true); w.run(3); assert.equal(p.doing, 'come'); assert(w.ev.some(([k, d]) => k === 'sign' && d.sign === 'slowcall'));
  },
  async '添了新东西：糯米先闻，别的等它闻完'() {
    const M = await X; let first = 0, n = 0; // 正跟别人碰鼻子、打闹，或者刚好去吃饭、去枕着谁的时候不算，那会儿谁有空谁先去
    for (let seed = 1; seed < 13; seed++) { const w = nest(M, seed, 1, [0, 3, 5, 8]); w.run(3); for (const p of w.h.pets) { Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 }); p.interrupt(p.idle(), 'idle'); } w.run(0.5); let who = null, at0; M.noticeNew(w.h, [w.h.items[1]], (p) => { if (who === null) { who = p.index; at0 = w.h.pets[0].doing; } }); w.run(6); if (who !== null && (who === 0 || !['with', 'play', 'buddyGroom', 'greet', 'tag', 'eat', 'cushion'].some((d) => d === at0 || d === w.h.pets[0].doing))) { n++; first += who === 0; } } assert(n >= 5 && first >= n - 1, first + '/' + n);
  },
  async '日记和图鉴：头一回写一条，一天最多两条，三回以后那一页添一句；旧存档照样读得进'() {
    const { createSim, store } = await X; let t = new Date(2026, 9, 5, 19).getTime(); const save = store.readSave({ v: 3, here: 4095, pats: 4095, steps: 12 }), s = createSim({ save, now: () => t, random: () => 0.5, onChange() {}, onNotice() { assert.fail('不该弹话'); } });
    const rows = s.likes(0).length, said = () => s.state.diary.filter((q) => q.id.startsWith('sign:')); assert.equal(s.event('sign', { pet: 0, sign: 'zoom' }), null); assert.equal(s.event('sign', { pet: 0 }), null); assert.equal(said().length, 0);
    s.event('sign', { pet: 0, sign: 'patrol' }); s.event('sign', { pet: 0, sign: 'patrol' }); s.event('sign', { pet: 3, sign: 'zoom' }); s.event('sign', { pet: 5, sign: 'tag-along' }); assert.equal(said().length, 2); assert.equal(s.likes(0).length, rows); s.event('sign', { pet: 0, sign: 'patrol' }); assert.equal(s.likes(0).length, rows + 1); assert(s.signs(0)[0].known && !s.signs(0)[1].known);
    t += 864e5; s.event('sign', { pet: 5, sign: 'tag-along' }); assert.equal(said().length, 3); s.event('sign', { pet: 5, sign: 'tag-along' }); assert.equal(said().length, 3);
    const back = store.readSave(JSON.parse(JSON.stringify(s.state))); assert.equal(back.pets[0].counts['sign:patrol'], 3); assert.equal(back.pets[5].counts['noted:tag-along'], 1); assert.equal(back.diary.filter((q) => q.id.startsWith('sign:')).length, 3);
  },
};
(async () => { let bad = 0; for (const [k, f] of Object.entries(tests)) try { await f(); console.log('ok  ', k); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 4).join('\n')); } Math.random = real; console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
