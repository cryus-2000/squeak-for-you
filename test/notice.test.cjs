// 顶上那条提示的先后。钟和定时都是假的，一格一格拨
const assert = require('node:assert/strict'), path = require('path'), root = path.resolve(__dirname, '..');
const out = require('esbuild').buildSync({ stdin: { contents: "export * from './src/ui/notice.js';", resolveDir: root }, bundle: true, format: 'cjs', write: false, logLevel: 'error' }).outputFiles[0].text;
const m = { exports: {} }; new Function('module', 'exports', out)(m, m.exports); const { createQueue, KINDS } = m.exports;

function make(may) {
  const w = { t: 1000, log: [], face: '', jobs: [], ok: () => true };
  w.q = createQueue({ may: may || ((n) => w.ok(n)), now: () => w.t, wait: (f, ms) => { const j = { f, at: w.t + ms }; w.jobs.push(j); return j; }, stop: (j) => { w.jobs = w.jobs.filter((q) => q !== j); }, show: (n, guiding) => { w.face = n ? n.text : guiding ? '教程' : ''; if (w.log.at(-1) !== w.face) w.log.push(w.face); } });
  w.go = (ms) => { const end = w.t + ms; for (;;) { const j = w.jobs.filter((q) => q.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; w.t = j.at; w.jobs = w.jobs.filter((q) => q !== j); j.f(); } w.t = end; };
  w.add = (kind, text = kind, o) => w.q.push({ kind, text, ...o }); return w;
}
const T = {
  '不方便的时候都留着，出来以后按先后一条一条说'() {
    const w = make(); w.ok = () => false; for (const k of ['fresh', 'pals', 'page', 'gift', 'parcel']) w.add(k); assert.equal(w.face, '');
    w.ok = () => true; w.q.poke(); assert.equal(w.face, 'parcel'); w.go(60e3); assert.deepEqual(w.log.filter(Boolean), ['parcel', 'gift', 'page', 'pals', 'fresh', 'parcel']); // 小纸箱让别人说完，再回来挂着
    w.go(9e5); assert.equal(w.face, 'parcel'); w.q.tap(); assert.equal(w.face, '');
  },
  '点得动的点了才做，点了就走'() {
    const w = make(); let n = 0; w.add('parcel', '纸箱', { go: () => n++ }); w.q.tap(); w.q.tap(); assert.equal(n, 1); assert.equal(w.face, ''); w.add('pals'); w.q.tap(); assert.equal(w.face, 'pals');
  },
  '存不进去的一直在最前头，别的都等着'() {
    const w = make(); w.add('broken', '存不了'); w.add('parcel'); w.add('gift'); w.go(9e5); assert.equal(w.face, '存不了'); w.q.tap(); assert.equal(w.face, 'parcel');
  },
  '手上动作的回应马上换上，说完接着刚才那句'() {
    const w = make(); w.add('gift'); w.go(1000); w.add('reply', '粮添好了', { ms: 2000 }); assert.equal(w.face, '粮添好了'); w.add('reply', '水换好了', { ms: 2000 }); assert.equal(w.face, '水换好了'); w.go(2000); assert.equal(w.face, 'gift'); w.go(6000); assert.equal(w.face, '');
    assert.equal(w.log.filter((t) => t === '粮添好了').length, 1);
    w.add('reply', '接着说', { ms: 2000 }); w.go(400); w.ok = () => false; w.q.poke(); assert.equal(w.face, ''); w.go(9000); w.ok = () => true; w.q.poke(); assert.equal(w.face, '接着说'); w.go(1900); assert.equal(w.face, '接着说'); w.go(200); assert.equal(w.face, '');
  },
  '同一种没说的只留最后一条；同一句不说两遍'() {
    const w = make(); w.add('say', '一'); w.add('page', '甲'); w.add('page', '乙'); w.add('page', '乙'); w.add('say', '一'); w.go(60e3); assert.deepEqual(w.log.filter(Boolean), ['一', '乙']);
    for (const t of 'abcdefg') w.add('say', t); w.go(60e3); assert.deepEqual(w.log.filter(Boolean).slice(2), ['a', 'd', 'e', 'f', 'g']);
  },
  '新东西一回只介绍一样，被打断了还是那一样'() {
    const w = make(); let seen = 0; w.add('fresh', '头一样', { seen: () => seen++ }); w.go(500); w.ok = () => false; w.q.poke(); assert.equal(w.face, ''); w.ok = () => true; w.q.poke(); assert.equal(w.face, '头一样');
    w.add('fresh', '第二样', { seen: () => assert.fail() }); w.go(60e3); assert.equal(w.face, ''); assert(seen > 0); assert(!w.log.includes('第二样'));
  },
  '教程一直挂着：小礼物能插进来，图鉴翻页得等'() {
    const w = make(); w.q.stand(true); assert.equal(w.face, '教程'); assert(w.q.guiding); w.add('page'); assert.equal(w.face, '教程'); w.add('gift'); assert.equal(w.face, 'gift'); assert(!w.q.guiding); w.go(6000); assert.equal(w.face, '教程');
    w.q.stand(false); assert.equal(w.face, 'page'); w.go(9000); assert.equal(w.face, '');
    w.add('parcel'); w.go(9000); assert.equal(w.face, 'parcel'); w.q.stand(true); assert.equal(w.face, '教程'); w.q.stand(false); assert.equal(w.face, 'parcel');
  },
  '抱着的时候小纸箱只露一面，回到窝里再挂'() {
    let close = true; const w = make((n) => (close && n.kind === 'parcel' ? (n.peeked ? false : 7000) : true)); w.add('parcel'); assert.equal(w.face, 'parcel'); w.go(7000); assert.equal(w.face, ''); w.go(60e3); assert.equal(w.face, ''); close = false; w.q.poke(); assert.equal(w.face, 'parcel');
  },
  '轮到说的时候已经不是那么回事了，就不说；正说着的也收掉'() {
    const w = make(); let ok = true; w.add('gift'); w.add('say', '还差一样', { when: () => ok }); ok = false; w.go(60e3); assert.deepEqual(w.log.filter(Boolean), ['gift']);
    ok = true; w.add('say', '木料搬来了', { when: () => ok }); assert.equal(w.face, '木料搬来了'); ok = false; w.q.poke(); assert.equal(w.face, ''); w.go(60e3); assert.equal(w.face, '');
  },
  '小事做到了当下就说：看清了的让开不再来，才说一眼的回头再说'() {
    const w = make(); w.add('say', '闲话', { ms: 6000 }); w.go(3000); w.add('task', '做到了'); assert.equal(w.face, '做到了'); w.go(60e3); assert.deepEqual(w.log.filter(Boolean), ['闲话', '做到了']);
    const v = make(); v.add('say', '闲话', { ms: 6000 }); v.go(500); v.add('more', '又做到了'); assert.equal(v.face, '又做到了'); v.go(60e3); assert.deepEqual(v.log.filter(Boolean), ['闲话', '又做到了', '闲话']);
    const u = make(); u.add('task', '一'); u.add('task', '二'); u.go(60e3); assert.deepEqual(u.log.filter(Boolean), ['一', '二']); u.add('broken', '存不了'); u.add('task', '三'); assert.equal(u.face, '存不了');
  },
  '做到了的看过一眼就不再说第二遍'() {
    const w = make(); w.add('task', '做到了'); w.go(1500); w.add('reply', '165 克', { ms: 2000 }); w.go(60e3); assert.deepEqual(w.log.filter(Boolean), ['做到了', '165 克']);
    w.add('more', '又一件'); w.go(1500); w.ok = () => false; w.q.poke(); w.go(9e3); w.ok = () => true; w.q.poke(); assert.equal(w.face, '');
  },
  '用不着的收起来'() { const w = make(); w.add('parcel', '箱子'); w.add('gift'); w.q.drop('箱子'); assert.equal(w.face, 'gift'); assert.equal(KINDS.fresh.once, true); },
};
for (const [k, f] of Object.entries(T)) { f(); console.log('ok 提示：' + k); }
