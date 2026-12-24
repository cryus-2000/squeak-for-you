// 存档读不了、存不了的浏览器里也要打得开、进得去，而且说一声。ui.js 照真的跑，画面和声音那几块、网页本身换成空壳
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), root = path.resolve(__dirname, '..');
const HOLLOW = /(audio|thumbs|props|homeview|closeview|album|cut|scenes|adopt)\.js$/;
const names = Object.fromEntries([...fs.readFileSync(path.join(root, 'src/ui/ui.js'), 'utf8').matchAll(/^import \{([^}]+)\} from '([^']+)'/gm)].map(([, n, f]) => [f, n.split(',').map((s) => s.trim())]));
const code = require('esbuild').build({
  stdin: { contents: "export { createUI } from './src/ui/ui.js';", resolveDir: root }, bundle: true, format: 'cjs', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl' },
  plugins: [{ name: 'hollow', setup(b) {
    b.onResolve({ filter: HOLLOW }, (a) => (a.importer.replace(/\\/g, '/').endsWith('src/ui/ui.js') ? { path: a.path, namespace: 'hollow' } : null));
    b.onLoad({ filter: /.*/, namespace: 'hollow' }, (a) => ({ contents: names[a.path].map((n) => `export const ${n} = globalThis.hollow('${n}');`).join('\n') }));
  } }],
});

// 问什么有什么、叫什么都答应的空壳
const any = () => { const own = {}; return new Proxy(function () {}, { get: (t, k) => (k in own ? own[k] : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : (own[k] = any())), set: (t, k, v) => ((own[k] = v), true), apply: () => any() }); };
function page(storage) {
  const seen = new Map(), said = [], timers = [];
  const make = (q) => Object.assign(any(), { querySelectorAll: () => [], querySelector: find, closest: () => null, textContent: '', append: (t) => q === '#note' && said.push(t) });
  function find(q) { if (q === 'dialog[open]') return null; if (!seen.has(q)) seen.set(q, make(q)); return seen.get(q); }
  const film = { on: false, playing: '', opening: () => true, open: async () => null, back: async () => null, brief: () => false, seen() {}, prepare() {}, list: () => [], tick() {} };
  const home = Object.assign(any(), { card: null, fresh: false, editing: false, tool: '', snack: 'seed', home: Object.assign(any(), { key: 'rats', data: { solo: false, name: '鼠鼠家', pets: [0] }, pets: [] }) });
  const g = {
    document: Object.assign(make(''), { createElement: () => make(''), hidden: false }), matchMedia: () => ({ matches: false, addEventListener() {} }), innerWidth: 1280, innerHeight: 800, requestAnimationFrame: () => 0,
    setTimeout: (f) => timers.push(f), clearTimeout() {}, getComputedStyle: any, addEventListener() {}, hollow: (n) => (n === 'createScenes' ? () => film : n === 'createHomeView' ? () => home : any()),
  };
  const was = Object.keys({ ...g, localStorage: 0 }).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k in g) Object.defineProperty(globalThis, k, { value: g[k], configurable: true, writable: true }); Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...storage });
  return { find, make, said, wait() { for (const f of timers.splice(0)) f(); }, leave() { for (const [k, d] of was) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; } };
}

const shop = (over) => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), ...over }; };
const no = (name) => () => { throw Object.assign(new Error(name), { name }); };
const CASES = [['好好的', { value: shop() }, false], ['一碰就报错', { get: no('SecurityError') }, true], ['根本没有', { value: null }, true], ['读得了、存不进去', { value: shop({ setItem: no('QuotaExceededError') }) }, true]];

(async () => {
  const text = (await code).outputFiles[0].text;
  for (const [name, storage, blocked] of CASES) {
    const w = page(storage);
    try {
      const m = { exports: {} }; new Function('module', 'exports', 'require', text)(m, m.exports, require);
      const ui = m.exports.createUI({ renderer: any(), canvas: w.make(''), lite: false, gate: w.make(''), onView() {} });
      ui.persist(); ui.opened(); assert(ui.gated); // 还没进门就存不了：不能报错
      w.find('#enter').onclick(); assert(!ui.gated, name + '：进得去'); await new Promise((ok) => setImmediate(ok)); for (let i = 0; i < 8; i++) w.wait();
      assert.equal(w.said.filter((t) => /存不了东西/.test(t)).length, +blocked, `${name}：${blocked ? '要说一声，只说一回' : '不该说存不了'}`);
    } finally { w.leave(); }
    console.log('ok 开始：存档' + name);
  }
})().catch((e) => { console.error(e); process.exit(1); });
