// node test/wheel.test.cjs   上下跑轮：真的一步一步爬进去、爬出来，不横着滑，不穿过轮子；半路上叫它、托它、搬走轮子，都收拾得干净
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }, real = Math.random;
dice(1); // 装载时也掷骰子，先定好，每次跑出来才一样
const X = (() => { // 要显卡的只有一句：拿房间照出环境光。换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Home } from './src/home/home.js'; export { samples } from './src/home/body.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('wheel'); m._compile(r.outputFiles[0].text, path.join(root, 'wheel.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
// 一只醒着的，别的都先不在；night、layout 照平常
function alone({ Home }, key, i, seed = 5, n = 1) {
  dice(seed); const h = new Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => ({ food: 0.9, water: 0.9, clean: 0.9 }), getLayout: () => null, getBond: () => 3, sound: none, stopSound: none, save: none, event: none, notify: none, lite: false, night: false, getFloors: () => 1, residents: () => Array.from({ length: 12 }, (_, k) => k) });
  const f = h.items.find((q) => q.key === 'wheel'), T = f.def.tilt, u = h.unit, L = h.pets.slice(i, i + n);
  for (const o of h.pets) if (!L.includes(o)) { o.script = (function* () { for (;;) yield; })(); o.queue = null; o.rig.group.visible = false; o.stands = () => false; }
  for (const p of L) Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 });
  const step = (dt = 1 / 60) => h.frame(dt), till = (fn, secs = 40) => { for (let t = 0; t < secs; t += 1 / 60) { step(); if (fn()) return true; } return false; };
  return { h, f, u, p: L[0], q: L[1], step, till, loc: (v) => { const [x, z] = h.local(f, v.x, v.z, T); return [x, v.y / u, z]; }, wheel: (p = L[0], secs = 2.5) => { p.stint = secs; p.interrupt((function* () { yield* p.wheel(); yield* p.leave(); p.done = true; yield* p.wait(1); })(), 'wheel'); } };
}
// 什么都没挂着
const tidy = (w, p, why) => { assert.ok(!p.hoop && !p.action.place, why + '：脚还归跑轮管着'); assert.ok(!p.cup && !p.perched, why + '：还当自己在轮子里'); assert.ok(!w.f.spots[0].taken.includes(p) && w.f.spots[0].door !== p, why + '：还占着跑轮'); assert.ok(p.mode !== 'wheel' && !p.inside, why); assert.ok(Math.abs(p.c.y - p.y0) < 0.05, why + '：悬在半空 ' + p.c.y); };
const tests = {
  async '大的小的、大鼠仓鼠都是走着上去、走着下来：不横着滑，不穿过轮子'() {
    const M = await X, { min, max, abs, hypot, sin, cos } = Math;
    for (const [key, i] of [['rats', 2], ['rats', 3], ['syrian', 0], ['pearl', 0]]) {
      const w = alone(M, key, i), { p, f, h } = w, k = p.k, a = f.a + f.def.tilt, name = p.pet.name, S = { in: 0, out: 0 }, steps = { in: new Set(), out: new Set() }; let was = null, ran = 0;
      w.wheel(); const DT = 1 / 60; let t = 0;
      for (; t < 70 && !p.done; t += DT) {
        w.step(); if (p.mode === 'wheel') ran += DT; const ph = p.hoop ? (ran ? 'out' : 'in') : null; if (!ph) { was = null; continue; } S[ph] += DT; if (!p.hoop.on && p.shed && !p.off0) { p.off0 = true; assert.equal(h.clears(p, f), 0, name + ' 还压着轮子就松了手，会被往外弹一下'); }
        const J = p.rig.joint.slice(0, 5).map((v) => v.clone()), v = p.hoop.v;
        if (was) J.forEach((j, n) => { const dx = (j.x - was[n].x) / DT + sin(a) * v, dz = (j.z - was[n].z) / DT + cos(a) * v, F = p.rig.fwd[min(n, 3)], l = hypot(F.x, F.z) || 1; assert.ok(j.distanceTo(was[n]) / DT < 4.2 * k, name + ph + ' 一下子闪过去了'); if (n < 4) assert.ok(abs(dx * F.z - dz * F.x) / l < 1.35 * k, name + ph + ' 横着滑：' + (abs(dx * F.z - dz * F.x) / l / k).toFixed(2)); });
        was = J; for (const [n, s] of p.hoop.steps.entries()) if (s && p.hoop.on) { steps[ph].add(n + s.on); if (s.t >= 1) assert.ok(p.rig.feet[n].at.distanceTo(p.rig.feet[n].world) < 0.5 * k, name + ph + ' 脚够不着踩的地方'); }
        const V = M.samples(p.rig); let rim = 0, plate = 0, tread = 0; for (let n = 0; n < V.length; n += 3) { const [x, y, z] = w.loc({ x: V[n], y: V[n + 1], z: V[n + 2] }), r = hypot(y - 1.9, z); for (const s of [-1, 1]) rim = max(rim, 0.062 - hypot(r - 1.7, x - s * 0.575)); if (r < 1.7) plate = max(plate, min(0.3, -0.575 - x)); if (x < 0.5 && x > -0.57) tread = max(tread, min(0.3, r - 1.68)); }
        assert.ok(rim < 0.05 && plate < 0.02 && tread < 0.03, name + ph + ' 身子穿过了轮子：' + [rim, plate, tread].map((q) => q.toFixed(3)));
      }
      assert.ok(p.done, name + ' 没下来'); assert.ok(ran > 1, name + ' 没跑'); for (const ph of ['in', 'out']) { assert.ok(S[ph] > 1.2 && S[ph] < 3.2, name + ph + ' 用了 ' + S[ph].toFixed(2) + ' 秒'); for (let n = 0; n < 4; n++) assert.ok(steps[ph].has(n + 'rim') || steps[ph].has(n + 'in') && steps[ph].has(n + 'out'), name + ph + ' 第 ' + n + ' 只脚没迈过圈沿：' + [...steps[ph]]); } w.till(() => false, 0.2); tidy(w, p, name + ' 下来以后');
    }
  },
  async '正爬着、正跑着、正下来，被叫走、摸、托起来、轮子搬走：都收拾干净，也不占着'() {
    const M = await X, seen = {}; let n = 0;
    const when = { look: (p) => p.slot?.s.wheel && !p.hoop && p.rig.goalName === 'sniff', in: (p, w) => p.hoop && !p.perched && !p.ran && w.t++ > 45, run: (p) => p.mode === 'wheel' && p.speed > p.k, out: (p, w) => p.ran && p.hoop && w.t++ > 50 };
    const what = {
      call: (w) => { w.p.interrupt((function* () { w.p.came = true; yield* w.p.wait(30); })(), 'come'); }, stroke: (w) => w.h.stroke(w.p, 0.2), lift: (w) => { w.h.lift(w.p, 700, 400, false); },
      gone: (w) => w.h.remove(w.f), evict: (w) => w.p.evict(), edit: (w) => { w.h.setEditing(true); w.till(() => false, 0.5); w.f.x += 0; w.h.setEditing(false); },
    };
    for (const [a, at] of Object.entries(when)) for (const [b, go] of Object.entries(what)) {
      const w = alone(M, 'rats', 3, 5 + n++), { p } = w, why = a + ' ' + b; w.t = 0; w.wheel(p, 5); let ok = w.till(() => { if (p.mode === 'wheel') p.ran = true; return at(p, w); }, 60); assert.ok(ok, why + ' 没等到'); seen[b] = (seen[b] || 0) + 1;
      go(w); if (b === 'lift') { assert.ok(!p.hoop && !p.action.place && !p.cup, why); w.till(() => false, 1); w.h.dropHand(true); }
      if (b === 'call') assert.ok(w.till(() => p.came, 8), why + '：叫不动');
      else if (b === 'stroke') assert.ok(w.till(() => p.done || !p.slot, 30), why + ' 没做完');
      else if (b === 'edit') w.till(() => p.done || !p.slot, 30);
      w.till(() => !p.hoop && !p.busy, 12); if (b === 'gone') assert.ok(!p.hoop && !p.action.place && !p.cup && p.mode !== 'wheel', why); else if (b !== 'lift' || !p.slot) { w.till(() => !p.slot, 20); tidy(w, p, why); } assert.ok(Number.isFinite(p.c.x + p.c.y + p.c.z + p.h), why);
    }
  },
  async '有一只在跑，另一只等着：前一只下来了，后一只上得去'() {
    const M = await X, w = alone(M, 'rats', 2, 9, 2), { p, q, f } = w; w.wheel(p, 4); assert.ok(w.till(() => p.mode === 'wheel', 40)); q.stint = 3; q.interrupt((function* () { if (yield* q.waitTurn(f, 'wheel')) { yield* q.wheel(); q.rode = true; yield* q.leave(); } q.done = true; yield* q.wait(2); })(), 'wheel');
    let both = 0; assert.ok(w.till(() => { if (w.f.spots[0].taken.filter(Boolean).length > 1 || (p.hoop && q.hoop)) both++; return q.done; }, 70), '后一只没轮到'); assert.ok(q.rode); assert.equal(both, 0); w.till(() => false, 0.2); tidy(w, q, '后一只');
  },
  async '托着放到跑轮跟前：自己爬上去跑'() {
    const M = await X; for (const [key, i] of [['rats', 0], ['syrian', 0]]) { const w = alone(M, key, i, 11), { p, f } = w; w.till(() => false, 0.5); p.interrupt(p.sent(f, 'wheel', { sleepy: false }), 'wheel'); let climbed = false; assert.ok(w.till(() => { climbed ||= !!p.hoop; return p.mode === 'wheel'; }, 40), p.pet.name + ' 没上去'); assert.ok(climbed); assert.ok(w.till(() => p.slot?.f !== f, 60), p.pet.name + ' 没下来'); tidy(w, p, p.pet.name); }
  },
};
module.exports = tests;
if (require.main === module || process.env.ALL) (async () => { let bad = 0; for (const [n, f] of Object.entries(tests)) { if (process.env.ONLY && !n.includes(process.env.ONLY)) continue; try { await f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } finally { Math.random = real; } } process.exitCode = bad ? 1 : 0; })();
