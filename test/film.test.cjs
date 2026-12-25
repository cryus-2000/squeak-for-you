// 换画面、放片子的时候窗口变了大小、显卡歇了一下：该接着走的一定接着走，而且只走一回；片子前没说完的话，放完了从头说。
// ui.js、cut.js、scenes.js 都照真的跑，窝、声音、网页本身换成空壳，钟自己拨
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), root = path.resolve(__dirname, '..');
const HOLLOW = /(audio|thumbs|props|homeview|closeview|album|adopt|brush)\.js$/;
const names = {}; for (const f of ['ui', 'scenes']) for (const [, n, from] of fs.readFileSync(path.join(root, `src/ui/${f}.js`), 'utf8').matchAll(/^import \{([^}]+)\} from '([^']+)'/gm)) (names[from] ||= new Set()), n.split(',').forEach((s) => names[from].add(s.trim()));
const code = require('esbuild').build({
  stdin: { contents: "export { createUI } from './src/ui/ui.js'; export { createCut } from './src/ui/cut.js';", resolveDir: root }, bundle: true, format: 'cjs', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl' },
  plugins: [{ name: 'hollow', setup(b) {
    b.onResolve({ filter: HOLLOW }, (a) => (/src\/ui\/(ui|scenes)\.js$/.test(a.importer.replace(/\\/g, '/')) ? { path: a.path, namespace: 'hollow' } : null));
    b.onLoad({ filter: /.*/, namespace: 'hollow' }, (a) => ({ contents: [...names[a.path]].map((n) => `export const ${n} = globalThis.hollow('${n}');`).join('\n') }));
  } }],
});

const any = () => { const own = {}; return new Proxy(function () {}, { get: (t, k) => (k in own ? own[k] : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : (own[k] = any())), set: (t, k, v) => ((own[k] = v), true), apply: () => any() }); };
function page() {
  const seen = new Map(), said = [], opened = []; let timers = [], now = 1000, id = 1, film = null;
  const list = (q) => { const has = new Set(); return { add: (...a) => { a.forEach((c) => has.add(c)); if (q === '#note' && a.includes('shown')) said.push([now, last]); }, remove: (...a) => { a.forEach((c) => has.delete(c)); }, toggle: (c, on = !has.has(c)) => (on ? has.add(c) : has.delete(c)), contains: (c) => has.has(c) }; }; let last = '';
  const make = (q) => { const e = Object.assign(any(), { querySelectorAll: () => [], querySelector: find, closest: () => null, textContent: '', hidden: true, classList: list(q), append: (t) => { if (q === '#note') { last = t; e.textContent = t; } }, getContext: () => any(), animate: () => ({ cancel() {} }) }); e.children = q === 'cut' ? [] : [0, 1].map(() => ({ style: {}, getContext: () => any(), animate: () => ({ cancel() {} }), querySelector: find })); return e; };
  function find(q) { if (q === 'dialog[open]') return null; if (!seen.has(q)) seen.set(q, make(q)); return seen.get(q); }
  const rats = Object.assign(any(), { key: 'rats', data: { solo: false, name: '鼠鼠家', pets: [0] }, pets: [], live: true, film: () => { let end; const done = new Promise((r) => (end = r)); film = { end }; return { done, skip: () => end({ skipped: true }), release() {} }; } });
  const home = Object.assign(any(), { home: rats, open(k) { opened.push(k); }, near: async () => {}, slide(k, ms, ready) { opened.push(k); ready?.(); return new Promise((r) => setTimeout(r, 1000)); }, lifting: false });
  const store = new Map(), g = {
    document: Object.assign(make(''), { createElement: () => make('div'), hidden: false, documentElement: make('') }), matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, innerWidth: 1280, innerHeight: 800, requestAnimationFrame: () => 0, performance: { now: () => now },
    setTimeout: (f, ms = 0) => { timers.push([now + ms, id, f]); return id++; }, clearTimeout: (n) => { timers = timers.filter((t) => t[1] !== n); }, setInterval: () => 0, clearInterval() {}, getComputedStyle: any, hollow: (n) => (n === 'createHomeView' ? () => home : any()),
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  };
  const was = Object.keys(g).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k in g) Object.defineProperty(globalThis, k, { value: g[k], configurable: true, writable: true });
  const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };
  return { find, make, said, opened, home, settle, get film() { return film; }, note: () => (find('#note').classList.contains('shown') ? find('#note').textContent : ''), async pass(ms) { const till = now + ms; for (;;) { timers.sort((a, b) => a[0] - b[0]); if (!timers.length || timers[0][0] > till) break; const [t, , f] = timers.shift(); now = Math.max(now, t); f(); await settle(); } now = till; }, leave() { for (const [k, d] of was) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; } };
}

(async () => {
  const text = (await code).outputFiles[0].text, load = () => { const m = { exports: {} }; new Function('module', 'exports', 'require', text)(m, m.exports, require); return m.exports; };
  const run = async (name, fn) => { const w = page(); try { await fn(w, load()); } finally { w.leave(); } console.log('ok 过场：' + name); };
  const enter = async (w, m) => { const ui = m.createUI({ renderer: any(), canvas: w.make('#c'), lite: false, gate: w.make(''), onView() {} }); ui.resize(1280, 800); w.find('#enter').onclick(); await w.settle(); ui.scenes.skip(); await w.settle(); await w.pass(60000); return ui; };

  await run('排着的那一步，清场、再排、到点，都只走一回', async (w, m) => {
    for (const how of ['clear', 'after', 'time', 'flush']) {
      const cut = m.createCut({ canvas: w.make('#c'), lite: false }); let n = 0; cut.after(() => n++);
      if (how === 'clear') cut.clear(); if (how === 'after') cut.after(() => {}); if (how === 'time') await w.pass(1000); if (how === 'flush') cut.flush(true);
      assert.equal(n, 1, how + '：走一回'); cut.clear(); cut.flush(true); await w.pass(2000); assert.equal(n, 1, how + '：不走第二回');
    }
  });
  for (const [name, hit] of [['窗口变了大小', (ui) => ui.resize(700, 900)], ['显卡歇了一下', (ui) => ui.lost()]]) await run(`去别家的路上${name}：照样到，按钮还能按`, async (w, m) => {
    const ui = await enter(w, m); assert(!ui.moving, '进门以后不在路上'); w.opened.length = 0;
    ui.hop('syrian'); assert(ui.moving); hit(ui); await w.settle(); await w.pass(3000);
    assert(!ui.moving, '不能一直当自己还在路上'); assert.deepEqual(w.opened, ['syrian'], '到了，只到一回');
    ui.hop('pearl'); await w.pass(3000); assert.deepEqual(w.opened, ['syrian', 'pearl'], '还能再走');
  });
  await run('备隔壁那家的时候出了错：照样换过去，不会卡在路上', async (w, m) => {
    const ui = await enter(w, m), say = console.error; console.error = () => {}; w.home.near = async () => { throw Error('试一下'); }; w.opened.length = 0; ui.hop('syrian'); await w.settle(); await w.pass(100); console.error = say; assert.deepEqual(w.opened, ['syrian']); assert(!ui.moving);
  });
  await run('片子前没说完的话，放完了从头说，说够时间', async (w, m) => {
    const ui = await enter(w, m); ui.scenes.skip(); await w.settle(); const line = '这一句要看得清楚，别一闪就没了。';
    ui.note(line, 3000, 1); assert.equal(w.note(), line); await w.pass(400);
    ui.scenes.roll('floors'); await w.settle(); assert(ui.scenes.on, '片子开始了'); assert.equal(w.note(), '', '放着的时候不盖在画面上'); await w.pass(7000); assert.equal(w.note(), '');
    w.film.end({}); await w.settle(); assert(!ui.scenes.on, '放完了');
    assert.equal(w.note(), line, '放完了接着说'); await w.pass(2300); assert.equal(w.note(), line, '看得清的时间'); await w.pass(1500); assert.equal(w.note(), '', '说完就收');
  });
  // 编着色器的时候有一家被收走了：不报错，剩下的编好了照样往下走（three 自带的 compileAsync 会卡死在这儿，过场就放不出来）
  const u = await require('esbuild').build({ entryPoints: [path.join(root, 'src/home/util.js')], bundle: true, format: 'cjs', write: false, logLevel: 'error' }), m = { exports: {} }; new Function('module', 'exports', 'require', u.outputFiles[0].text)(m, m.exports, require);
  const prog = () => ({ ok: false, isReady() { return this.ok; } }), a = prog(), b = prog(), info = { programs: [a, b] }; let asked = null, done = false; const real = globalThis.setTimeout, nap = (ms) => new Promise((r) => real(r, ms));
  m.exports.brew({ info, compile: (...q) => { asked = q; } }, 1, 2, 3).then(() => { done = true; }); await nap(40); assert.deepEqual(asked, [1, 2, 3]); assert(!done, '还没编好'); info.programs = [b]; await nap(40); assert(!done); b.ok = true; await nap(60); assert(done, '收走的不等，编好了就走');
  console.log('ok 过场：编着色器的时候有一家被收走，照样往下走');
})().catch((e) => { console.error(e); process.exit(1); });
