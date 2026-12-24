// node test/tunes.test.cjs   背景音乐：放哪首、从哪儿循环、切换和小车、没取到也没事、存档里的选择
const assert = require('assert'), fs = require('fs'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const bundle = (contents) => { const m = new Module('tunes'); m._compile(require('esbuild').buildSync({ stdin: { contents, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', loader: { '.mp3': 'dataurl' } }).outputFiles[0].text, path.join(root, 'tunes.bundle.cjs')); return m.exports; };
const { TUNES, baseTune, loopPoints, seam, createSound, readSave, loadSave, writeSave, SAVE_KEY } = bundle("export * from './src/tunes.js'; export * from './src/audio.js'; export * from './src/store.js';");

// 一个只记账的 AudioContext，时间自己拨
function stage({ missing = [], music = true, tune = 'new', night = false, file = false } = {}) {
  const w = { t: 0, asked: [], playing: new Set(), timers: [], on: {} }, S = (w.settings = { mute: true, music, tune, night });
  const param = (v = 0) => { const p = { value: v, to: v, setTargetAtTime(x) { p.to = x; }, setValueAtTime(x) { p.to = x; }, cancelScheduledValues() {} }; return p; };
  const node = (o = {}) => ({ gain: param(1), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), playbackRate: param(1), connect: (n) => n, disconnect() {}, ...o });
  const buffer = (sec, rate = 1000) => { const x = new Float32Array(Math.round(sec * rate)).fill(0.1); return { duration: x.length / rate, length: x.length, sampleRate: rate, numberOfChannels: 1, getChannelData: () => x }; };
  class Ctx {
    constructor() { this.state = 'suspended'; this.destination = node(); w.ctx ||= this; } get currentTime() { return w.t; }
    createGain() { return node(); } createDynamicsCompressor() { return node(); } createBiquadFilter() { return node(); }
    createBufferSource() { const s = node({ start: (at, from) => { s.at = at; s.from = from; w.playing.add(s); }, stop: (at) => { s.end = at; } }); return s; }
    decodeAudioData(b, ok) { ok(b.secs ? buffer(b.secs) : buffer(0.3)); }
    resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); }
  }
  const G = { window: { AudioContext: Ctx, OfflineAudioContext: Ctx, addEventListener() {} }, location: { protocol: file ? 'file:' : 'https:' }, document: { hidden: false, baseURI: 'https://x.test/', addEventListener: (k, f) => (w.on[k] = f) },
    fetch: async (u) => { const n = String(u).split('/').pop(); w.asked.push(n); const m = Object.values(TUNES).find((q) => q.url.endsWith(n)); return missing.includes(n) ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => ({ secs: m?.loop || 180 }) }; },
    setTimeout: (f, ms) => { const q = { f, at: w.t + ms / 1000 }; w.timers.push(q); return q; }, clearTimeout: (q) => { w.timers = w.timers.filter((o) => o !== q); } };
  const keep = {}; for (const k in G) { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: G[k], configurable: true, writable: true }); }
  w.end = () => { for (const k in G) if (keep[k]) Object.defineProperty(globalThis, k, keep[k]); else delete globalThis[k]; };
  w.sound = createSound({ settings: S });
  w.go = async (sec = 0) => { for (let q = 0; q < 30; q++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); const till = w.t + sec; for (;;) { const n = w.timers.filter((q) => q.at <= till).sort((a, b) => a.at - b.at)[0]; if (!n) break; w.timers = w.timers.filter((q) => q !== n); w.t = Math.max(w.t, n.at); n.f(); for (let q = 0; q < 30; q++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); } w.t = till; for (const s of w.playing) if (s.end <= w.t) { w.playing.delete(s); s.onended?.(); } };
  w.now = () => w.sound.probe().tune; w.held = () => w.sound.probe().held.filter((k) => k.startsWith('m-')).sort(); return w;
}
const run = (o, f) => async () => { const w = stage(o); try { await f(w); } finally { w.end(); } };

const tests = {
  '该放哪首：关着就是关着，白天、夜里、都睡着、选了萨蒂'() {
    const b = (o) => baseTune({ music: true, tune: 'new', night: false, dozing: false, ...o });
    assert.deepEqual([b({}), b({ night: true }), b({ dozing: true }), b({ tune: 'satie', night: true }), b({ music: false }), b({ music: false, tune: 'satie' })], ['day', 'night', 'night', 'satie', null, null]);
  },
  '循环的头尾：裁掉空白的、留着空白的都对得上'() {
    const loop = 3.21, r = 44100, body = Math.round(loop * r), sig = (i) => 0.2 * Math.sin(i / 9 + 1);
    for (const rate of [44100, 48000, 24000]) for (const pad of [0, 576, 1105, 2257]) {
      const lead = Math.round((pad / r) * rate), n = Math.round(loop * rate), x = new Float32Array(lead + n + (pad ? Math.round((700 / r) * rate) : 0)); for (let i = 0; i < n; i++) x[lead + i] = sig(i); for (let i = 1; i < 30 && i < lead; i++) x[lead - i] = 0.003; // 编码留下的一点前响
      const p = loopPoints(x, rate, loop); assert(Math.abs(p.start - pad / r) < 2 / rate, `${rate} ${pad} ${p.start}`); assert(Math.abs(p.end - p.start - loop) < 2 / rate); assert(p.end <= x.length / rate + 1e-9);
    }
    const s = loopPoints(new Float32Array(1000), 1000, 3); assert.deepEqual(s, { start: 0, end: 1 }); assert(body > 0);
  },
  '接缝抹平：头尾差的那一步没了，别处一点不动'() {
    const rate = 24000, x = new Float32Array(rate).map((_, i) => 0.1 + (i / rate) * 0.05), was = x.slice(), p = { start: 0, end: 1 }; seam(x, rate, p);
    assert(Math.abs(x[0] - x[rate - 1]) < 0.0005); const n = rate * 0.004; for (let i = n; i < rate - n; i++) assert.equal(x[i], was[i]); assert(x.every((v, i) => Math.abs(v - was[i]) < 0.03));
  },
  '三首和页面要的文件都在，构建和说明里都列了'() {
    const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), all = [read('build.cjs'), read('README.md'), read('audio/CREDITS.md')];
    for (const { url } of Object.values(TUNES)) { assert(fs.existsSync(path.join(root, url)), url); for (const t of all) assert(t.includes(path.basename(url, '.mp3')), url); }
    for (const t of [all[1], all[2], read('src/ui/ui.js')]) assert(t.includes('Suno'));
  },
  '没点过之前什么都不取；点了只取白天那首': run({}, async (w) => {
    w.sound.sync(); w.sound.scene('home'); await w.go(1); assert.deepEqual(w.asked, []); w.sound.unlock(true); await w.go(1); assert.deepEqual(w.asked, ['music-day.mp3']); assert.equal(w.now(), 'day');
    const s = [...w.playing].find((q) => q.loop); assert(s); assert.equal(s.loopStart, 0); assert(Math.abs(s.loopEnd - TUNES.day.loop) < 0.002);
  }),
  '关着音乐的：不取也不响，小车也不响': run({ music: false }, async (w) => { w.sound.unlock(true); await w.go(1); w.sound.car(true); await w.go(9); assert.deepEqual(w.asked, []); assert.equal(w.now(), null); }),
  '天黑换夜曲，白天那首慢慢退、不占内存；天亮从原处接着': run({}, async (w) => {
    w.sound.unlock(true); await w.go(20); const a = [...w.playing].find((q) => q.loop); w.settings.night = true; w.sound.sync(); await w.go(0.1); assert.equal(w.now(), 'night'); assert(a.end - w.t > 4); assert.deepEqual(w.held(), ['m-night']);
    await w.go(12); assert.equal([...w.playing].filter((q) => q.loop).length, 1); w.settings.night = false; w.sound.sync(); await w.go(0.1); assert.equal(w.now(), 'day'); const b = [...w.playing].find((q) => q.loop && !q.end); assert(b.from > 15 && b.from < 21, String(b.from));
  }),
  '睡稳了才换夜曲，碰一下就醒不换': run({}, async (w) => {
    w.sound.scene('home'); w.sound.unlock(true); await w.go(2); w.sound.nap(true); await w.go(3); w.sound.nap(false); await w.go(9); assert.deepEqual(w.asked, ['music-day.mp3']); w.sound.nap(true); await w.go(6); assert.equal(w.now(), 'night');
    w.sound.scene('closeup'); await w.go(6); assert.equal(w.now(), 'day'); w.sound.sleep(true); await w.go(6); assert.equal(w.now(), 'night'); w.sound.sleep(false); await w.go(6); assert.equal(w.now(), 'day');
  }),
  '小木车：开了换它那首，停了接回来，用完就放掉': run({}, async (w) => {
    w.sound.scene('home'); w.sound.unlock(true); await w.go(8); for (let i = 0; i < 9; i++) w.sound.car(true); await w.go(3); assert.equal(w.now(), 'car'); assert.deepEqual(w.held(), ['m-car', 'm-day']); assert.equal(w.asked.filter((n) => n === 'music-car.mp3').length, 1);
    w.sound.car(false); await w.go(0.1); assert.equal(w.now(), 'day'); assert.deepEqual(w.held(), ['m-day']); w.sound.car(true); await w.go(2); w.sound.scene('closeup'); await w.go(1); assert.equal(w.now(), 'day');
  }),
  '萨蒂还在：选了就放它，弹完歇一两分钟，开小车时让位': run({ tune: 'satie' }, async (w) => {
    w.sound.unlock(true); await w.go(5); assert.deepEqual(w.asked, ['satie.mp3']); assert.equal(w.now(), 'satie'); w.sound.car(true); await w.go(3); assert.equal(w.now(), 'car'); w.sound.car(false); await w.go(3); assert.equal(w.now(), 'satie');
    const s = [...w.playing].find((q) => q.buffer.duration > 100 && !q.end); s.onended(); assert.equal(w.now(), null); await w.go(30); assert.equal(w.now(), null); assert(w.sound.probe().resting); await w.go(100); assert.equal(w.now(), 'satie');
    w.settings.tune = 'new'; w.sound.sync(); await w.go(1); assert.equal(w.now(), 'day'); assert.deepEqual(w.held(), ['m-day']);
  }),
  '少了文件：安安静静，试三回就算了；少了小车那首，窝里的接着放': run({ missing: ['music-car.mp3', 'music-night.mp3'] }, async (w) => {
    w.sound.unlock(true); await w.go(2); w.sound.car(true); await w.go(200); assert.equal(w.now(), 'day'); assert.equal(w.asked.filter((n) => n === 'music-car.mp3').length, 3); w.sound.car(false); w.settings.night = true; w.sound.sync(); await w.go(200); w.sound.sync(); assert.equal(w.now(), null); assert.equal(w.asked.filter((n) => n === 'music-night.mp3').length, 3);
    w.settings.night = false; w.sound.sync(); await w.go(1); assert.equal(w.now(), 'day');
  }),
  '切走就停，回来接着': run({}, async (w) => {
    w.sound.unlock(true); await w.go(3); document.hidden = true; w.on.visibilitychange(); await w.go(1); assert.equal(w.ctx.state, 'suspended'); w.sound.car(true); await w.go(3); assert.deepEqual(w.asked, ['music-day.mp3']); w.sound.car(false);
    document.hidden = false; w.on.visibilitychange(); await w.go(1); assert.equal(w.ctx.state, 'running'); assert.equal(w.now(), 'day');
  }),
  '关掉音乐：退下去，内存也放掉；再打开接着放': run({}, async (w) => { w.sound.unlock(true); await w.go(9); w.settings.music = false; w.sound.sync(); assert.equal(w.now(), null); assert.deepEqual(w.held(), []); await w.go(5); assert.equal([...w.playing].filter((q) => q.loop).length, 0); w.settings.music = true; w.sound.sync(); await w.go(1); assert.equal(w.now(), 'day'); }),
  '存档：从前开着的听新的，关着的还是关着；选过萨蒂的，旧版页面写过一回也还在'() {
    for (const music of [true, false]) { const s = readSave({ which: 5, mute: false, music, pats: 3 }); assert.equal(s.music, music); assert.equal(s.tune, 'new'); } assert.equal(readSave({ tune: 'satie' }).tune, 'satie'); assert.equal(readSave({ tune: 7 }).tune, 'new');
    const box = {}, had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } } });
    try {
      const s = readSave({ which: 5, music: true, pats: 3, steps: 9 }); s.tune = 'satie'; assert.equal(writeSave(s), true); assert.equal(loadSave().tune, 'satie');
      const { tune, ...old } = JSON.parse(box[SAVE_KEY]); box[SAVE_KEY] = JSON.stringify(old); const back = loadSave(); assert.equal(back.tune, 'satie'); assert.equal(back.pats, 3);
      back.tune = 'new'; writeSave(back); const { tune: _, ...two } = JSON.parse(box[SAVE_KEY]); box[SAVE_KEY] = JSON.stringify(two); assert.equal(loadSave().tune, 'new');
    } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
  },
};
module.exports = tests;
if (require.main === module) (async () => { let bad = 0; for (const [n, f] of Object.entries(tests)) try { await f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } process.exitCode = bad ? 1 : 0; })();
