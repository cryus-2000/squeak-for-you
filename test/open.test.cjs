// 哪些入口该有；老存档一样不少
const assert = require('node:assert/strict'), path = require('path'), root = path.resolve(__dirname, '..');
const out = require('esbuild').buildSync({ stdin: { contents: "export * from './src/ui/open.js'; export { sizeOf } from './src/ui/dock.js'; export { readSave, mend, backup, retell, retold } from './src/store.js'; export { createSim } from './src/sim/sim.js';", resolveDir: root }, bundle: true, format: 'cjs', write: false, logLevel: 'error' }).outputFiles[0].text;
const m = { exports: {} }; new Function('module', 'exports', out)(m, m.exports); const { open, arrivals, readSave, mend, backup, retell, retold, createSim, sizeOf } = m.exports, ALL = 4095;
const make = (raw) => { const save = readSave(raw), no = () => {}; return createSim({ save, onNotice: no, onChange: no, onDiary: no, onGift: no, onLevel: no, onPage: no, stale: () => false }); }, on = (s) => { const o = open(s); return Object.keys(o).filter((k) => o[k]); }, again = (s) => JSON.parse(JSON.stringify(s));
const OLD = { version: 1, which: 5, here: 47, steps: 15, pats: 47, guide: 99, seeds: 0 }, BASE = ['care', 'play', 'arrange', 'memory', 'diary', 'guidebook', 'films', 'next'];
const T = {
  '新玩家看到的'() { const s = make(null); assert.deepEqual(on(s), BASE); assert.deepEqual(s.state.told, { moved: true, dress: false, seen: [] }); },
  '还没做的，一样都不露'() { for (const raw of [null, OLD, { ...OLD, here: ALL, steps: 999, seeds: 999, floors: { want: 3, seen: 3 } }]) { const o = open(make(raw)); for (const k of ['photo', 'album', 'lesson', 'outing']) assert.equal(o[k], false); /* 相册要等第一张照片，见 photos.test.cjs */; } },
  '房子：木屋搭好三层才有；住进别的以后一直有'() {
    const T = (seen, more) => make({ ...OLD, here: ALL, steps: 999, floors: { want: 0, seen }, ...more }); assert(!open(make(null)).houses); assert(!open(T(1)).houses); assert(!open(T(2)).houses); const s = T(3); assert(open(s).houses);
    assert(s.moveTo('van').ok); assert(open(s).houses); s.state.floors.seen = 1; assert(open(s).houses);
  },
  '装扮：第一次攒够换一套就来，花光了也不走'() {
    const s = make(null); arrivals(s); s.state.seeds = 7; assert(!open(s).dress); s.state.seeds = 8; assert(open(s).dress); assert.deepEqual(arrivals(s), ['dress']); s.state.seeds = 0; assert(open(s).dress); assert.deepEqual(arrivals(s), []);
    assert(open(make(again(s.state))).dress);
  },
  '玩过的老存档：装扮一直有，那句“收进回忆”还没说，头一回算不亮'() {
    for (const raw of [OLD, { version: 1, pats: 1 }, { version: 1, seeds: 1 }, { ...OLD, steps: 0, pats: 0, guide: 1 }]) { const s = make(raw); assert.equal(s.state.told.moved, false); assert(open(s).dress); assert.deepEqual(arrivals(s), []); assert.deepEqual(arrivals(s), []); }
    const s = make({ ...OLD, wear: { got: { look: { wall: ['berry'] } } }, told: { moved: true, dress: false, seen: ['care'] } }); assert(open(s).dress);
  },
  '打开过一回、什么都没做的，还算新玩家'() { const raw = again(readSave(null)); delete raw.told; const s = make(raw); assert.equal(s.state.told.moved, true); assert(!open(s).dress); },
  '小收藏跟着第一件礼物，下一位和再接一只不同时在'() {
    const g = make({ ...OLD, gifts: { button: { n: 1, pet: 5, day: '2026-03-01' } } }); assert(open(g).gifts); const all = make({ ...OLD, here: ALL, steps: 200 }), o = open(all); assert(!o.next && o.adopt);
    const s = make(OLD); arrivals(s); s.state.gifts = { button: { n: 1 } }; assert.deepEqual(arrivals(s), ['gifts']);
  },
  '说过的话存得住：坏的不要，旧版页面写过一回也还在'() {
    assert.deepEqual(readSave({ ...OLD, told: { moved: 1, dress: 'x', seen: ['care', 'care', 3, '坏', null] } }).told, { moved: false, dress: false, seen: ['care'] }); assert.deepEqual(readSave({ ...OLD, told: null }).told, { moved: false, dress: false, seen: [] });
    const s = make(OLD); arrivals(s); s.state.told.moved = true; const kept = JSON.parse(retold(s.state)), old = again(s.state); delete old.told; delete old.own; assert.deepEqual(readSave(retell(mend(old, JSON.parse(backup(s.state))), kept)).told, s.state.told);
  },
  '线上那版也写 own、也重写备份：说过的照样在；在旧版里从头开始过就不补'() {
    const s = make(OLD); arrivals(s); s.state.told.moved = true; const kept = JSON.parse(retold(s.state)), old = again(s.state); delete old.told; assert(old.own); const b = JSON.parse(backup(s.state)); delete b.told;
    const load = (raw) => readSave(retell(mend(raw, b), kept)).told; for (let i = 0; i < 3; i++) assert.deepEqual(load({ ...old, steps: old.steps + i }), s.state.told);
    assert.deepEqual(load({ ...old, steps: 0, pats: 0, rubbed: 0, seeds: 0, guide: 0 }), { moved: true, dress: false, seen: [] }); assert.equal(retell(null, kept), null); assert.equal(retell(old, null), old);
  },
  '照看里说缺什么：先说现在就摆得上的，去摆的那件真摆得上'() {
    const s = make(null), f = s.comfort('rats'), g = s.shop('rats').find((q) => q.key === f.fix); if (f.fix) assert(!g.locked && !g.full); else assert(['', 'nest'].includes(f.lack) || s.shop('rats').filter((q) => q.kind === 'furniture' && !q.locked && !q.full).every((q) => !q.tags.includes(f.lack)));
    console.log('   头一天：', JSON.stringify([f.lack, f.fix]));
  },
  '屏幕算哪一类'() { for (const [w, h, t] of [[360, 640, 'tall'], [390, 844, 'tall'], [844, 390, 'low'], [1024, 768, 'wide'], [1440, 900, 'wide roomy'], [1440, 560, 'wide'], [768, 1024, 'tall'], [320, 568, 'tall']]) assert.equal(sizeOf(w, h), t, `${w}x${h}`); },
  '开始界面的大标题没被藏起来'() {
    const css = require('fs').readFileSync(process.env.CSS || require('path').join(__dirname, '../src/style.css'), 'utf8').replace(/\/\*[^]*?\*\//g, ''), split = (s) => s.split(/,(?![^(]*\))/).map((q) => q.trim());
    let n = 0; for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/display:\s*none/.test(body)) for (const one of split(sel)) for (const q of one.match(/:is\(([^)]*)\)/) ? split(one.match(/:is\(([^)]*)\)/)[1]) : [one]) { n++; assert(!/(^|#loft(\.\w+)?\s+)h1$/.test(q), `这条把所有 h1 都藏了：${one}`); }
    assert(n > 20);
  },
};
for (const [k, f] of Object.entries(T)) { f(); console.log('ok 入口：' + k); }
