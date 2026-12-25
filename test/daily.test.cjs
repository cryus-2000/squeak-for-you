// node test/daily.test.cjs   日常的小动作：演得完、不跳、收得干净，跟手指、跟同伴的真的会发生
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {}, { abs } = Math;
const real = Math.random; let q = 1; Math.random = () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // 各个模块装载时就把 Math.random 拿走了，所以只换种子，不换函数
const dice = (n) => { q = n * 7919; };
dice(1); // 装载时也掷骰子，先定好，每次跑出来才一样
const X = (() => { // 要显卡的只有一句：拿房间照出环境光。换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Home } from './src/home/home.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('daily'); m._compile(r.outputFiles[0].text, path.join(root, 'daily.bundle.cjs')); return m.exports; });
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
const SMALL = ['sneeze', 'lickNose', 'cock', 'sideRest', 'pancake', 'lickPaws'], clean = (p) => { assert(!p.duet && !p.prop && !p.reachOut && !p.action.mouth && p.shutTo === undefined && !p.rollTo && p.rig.tilt === 0, JSON.stringify([p.doing, p.status, p.shutTo, p.rollTo, p.rig.tilt])); };
// 只演一个，演完停住；中间每一帧看一眼
const act = (w, p, gen, look, T = 60) => { let done = false, go = false; p.interrupt((function* () { yield* p.wait(0.6); go = true; yield* gen; done = true; yield* p.wait(1); })(), 'trial'); w.run(T, () => { if (go && !done) look?.(); return done; }); return done; };
const tests = {
  async '十二只都会吃会喝会睡，想做的事不止一两样：哪一样算成了 NaN，就会一直在屋里转悠'() {
    const M = await X; for (const [key, n] of [['rats', [0, 1, 2, 3, 4, 5, 6, 7, 8]], ['syrian', [9]], ['pearl', [10]], ['striped', [11]]]) {
      const h = nest(M, 3, 1, n, key).h; for (let k = 0; k < 90; k++) h.step(1 / 30); assert.deepEqual(h.pets.map((p) => p.index), n);
      for (const p of h.pets) { p.fresh = p.balk = p.glow = 0; p.messy = null; p.doing = 'loaf'; /* 这会儿正好在睡的话，下一样当然不想再睡 */ const did = {}; for (let k = 0; k < 500; k++) { Object.assign(p.need, { food: 0.25, water: 0.25, energy: 0.3 }); const d = p.choose(); did[d] = (did[d] || 0) + 1; } for (const k of ['eat', 'drink', 'sleep']) assert(did[k] > 2, p.pet.name + ' ' + k + ' ' + JSON.stringify(did)); assert(Object.keys(did).length > 7, p.pet.name + JSON.stringify(did)); }
    }
  },
  async '零碎的小动作都演得完，不跳，不翻得太快，演完收干净'() {
    const M = await X; for (const key of [...SMALL, 'pancakeHere']) for (const ham of [false, true]) {
      const w = nest(M, 3, 1, ham ? [9] : [0], ham ? 'syrian' : 'rats'); w.run(2); const p = w.h.pets[0]; let J = null, roll = null, last = null; assert(act(w, p, p[key](), () => { const q = p.rig.joint.map((o) => o.clone()); if (last === p.lv && J) q.forEach((o, i) => assert(o.distanceTo(J[i]) < 0.2, key + ' 跳了一下 ' + o.distanceTo(J[i]))); J = q; last = p.lv; assert(abs(p.rig.roll - (roll ?? p.rig.roll)) < 0.11, key + ' 翻得太快'); roll = p.rig.roll; assert(isFinite(p.c.x + p.rig.joint[4].y)); }), key); clean(p); assert(!ham || !/同伴|别的/.test(p.status));
    }
  },
  async '几种睡姿：真的睡着，舌头不露在外面，醒了翻回来'() {
    const M = await X, seen = new Set(); for (let seed = 1; seed < 30 && seen.size < 4; seed++) { const w = nest(M, seed, 1, [0]); w.run(1); const p = w.h.pets[0]; p.inside = null; p.interrupt(p.nap(6), 'sleep'); w.run(5); if (p.asleep) seen.add(p.rig.goalName); assert(!p.tip?.visible); w.run(5, () => !p.asleep); w.run(3); assert(abs(p.rig.roll) < 0.3 || p.asleep, p.status); }
    for (const k of ['sidle', 'splatted', 'tucked', 'curl']) assert(seen.has(k), [...seen].join());
  },
  async '摸到一半停手：来要一次就算了；接着摸就接着享受；摸久了歪倒，记日记不重复'() {
    const M = await X, asks = new Set(); let tipped = 0;
    for (let seed = 1; seed < 9; seed++) { const w = nest(M, seed, 1, [0]); w.run(2); const p = w.h.pets[0]; p.need.joy = 0.9; p.need.fun = 0.9; p.interrupt(p.stroked(), 'stroked'); let t = 0; w.run(4, () => { p.touched = true; }); w.run(9, () => { asks.add(p.status); return p.doing !== 'stroked'; }); assert.notEqual(p.doing, 'stroked'); assert.equal(w.ev.filter(([k]) => k === 'petted').length, 1);
      p.interrupt(p.stroked(), 'stroked'); w.run(15, () => { p.touched = true; tipped += /歪倒/.test(p.status); }); w.run(15, () => p.doing !== 'stroked'); assert.notEqual(p.doing, 'stroked'); w.run(2); assert.equal(w.ev.filter(([k]) => k === 'petted').length, 2);
      p.interrupt(p.stroked(), 'stroked'); w.run(3, () => { p.touched = true; }); w.run(6, () => /顶你|搭一只/.test(p.status)); w.run(2, () => { p.touched = true; }); assert(/眯起眼睛|摊成/.test(p.status), p.status); }
    assert(asks.has('拿头顶你的手') && asks.has('搭一只爪过来'), [...asks].join()); assert(tipped);
  },
  async '手指停在旁边：凑过来闻，真的伸出舌头舔；鼠标停着不动也舔得到'() {
    const M = await X; for (const who of [0, 1, 2, 3, 4]) { let licked = 0; for (let seed = 1; seed < 9 && licked < 11; seed++) { const w = nest(M, seed, 1, [who]); w.run(2); const p = w.h.pets[0], at = p.best((q) => -abs(Math.hypot(q.x - p.c.x, q.z - p.c.z) - 1.5), 12); if (!at) continue;
      w.h.onGround = () => ({ ...at, lv: 0 }); w.h.finger = { px: 0, py: 0, at: w.h.time }; w.h.fingerT = 1e9; const from = w.h.pointed(0); w.h.finger.at -= 20; /* 老早就停在那儿了 */ assert.equal(w.h.pointed(0), null); assert(act(w, p, p.fingered(from), () => { licked += p.tip?.visible ? 1 : 0; })); clean(p); w.run(0.2); assert(!p.tip?.visible); } assert(licked > 10, who + ' ' + licked); }
  },
  async '舔到一半手拿开：马上就不舔了'() {
    const M = await X; let cut = 0; for (let seed = 1; seed < 8; seed++) { const w = nest(M, seed, 1, [0]); w.run(2); const p = w.h.pets[0], at = p.best(() => 0, 6); if (!at) continue; w.h.onGround = () => ({ ...at, lv: 0 }); w.h.finger = { px: 0, py: 0, at: w.h.time }; w.h.fingerT = 1e9;
      const want = seed % 2 ? /轻轻舔/ : /凑过来闻/; let go = false, done = false; p.interrupt((function* () { yield* p.kiss(); done = true; yield* p.wait(2); })(), 'trial'); if (!w.run(20, () => (go = want.test(p.status)) || done) || !go) continue; w.run(0.3); w.h.finger = null; w.run(0.1); let late = 0; w.run(1, () => { late += p.tip?.visible ? 1 : 0; }); assert.equal(late, 0); assert(done, p.status); clean(p); cut++; } assert(cut > 3, '次数 ' + cut);
  },
  async '摸了多久就记多久，歪倒以后也不多算'() {
    const M = await X; for (const T of [5, 9, 14, 20]) for (let seed = 1; seed < 4; seed++) { const w = nest(M, seed, 1, [0]); w.run(2); const p = w.h.pets[0]; p.interrupt(p.stroked(), 'stroked'); w.run(5, () => /眯起/.test(p.status)); w.run(T, () => { p.touched = true; }); w.run(12, () => p.doing !== 'stroked'); const L = w.ev.filter(([k]) => k === 'petted'); assert.equal(L.length, 1); assert(abs(L[0][1].sec - T) < 0.25, T + ' 秒记成了 ' + L[0][1].sec); }
  },
  async '仓鼠手短：还想要的时候只拿头顶；舔爪时头低得浅'() {
    const M = await X, w = nest(M, 3, 1, [9], 'syrian'), p = w.h.pets[0]; w.run(2); p.need.joy = p.need.fun = 0.9; let butt = 0; for (let n = 0; n < 8; n++) act(w, p, p.askMore(), () => { assert(!/搭一只/.test(p.status)); butt += /拿头顶/.test(p.status); }); assert(butt); let low = 0; act(w, p, p.lickPaws(), () => { if (/舔干净/.test(p.status)) low = Math.min(low, p.rig.goal.head); }); assert(low > -0.9 && low < 0, low);
  },
  async '叼着你给的纸巾，半路被叫走：纸巾掉在地上，不会没了'() {
    const M = await X; let cut = 0; for (let seed = 1; seed < 14; seed++) { const w = nest(M, seed, 1, [0, 1]); w.run(3); const [p, o] = w.h.pets, at = p.best(() => 0, 6); if (!at || !p.onFloor || !o.onFloor) continue; p.need.energy = o.need.energy = 0.9; w.h.dropPaper(at.x, at.z); const n = w.h.papers.length; o.interrupt(o.wait(30), 'wait'); p.interrupt(seed % 2 ? p.tug() : p.paper(), seed % 2 ? 'tug' : 'paper');
      if (!w.run(20, () => p.prop?.userData.paper && !p.inside && !p.busy)) continue; assert.equal(w.h.papers.length, n - 1); p.interrupt(p.wait(3), 'wait'); w.run(0.3); assert(!p.prop); assert.equal(w.h.papers.length, n); cut++; } assert(cut > 3, '次数 ' + cut);
  },
  async '脑袋还在碗里就被叫走：先抬头退开，身子不从碗上碾过去'() {
    const M = await X; let cut = 0; for (let seed = 1; seed < 6; seed++) { const w = nest(M, seed, 1, [seed % 5]); w.run(1); const p = w.h.pets[0], bowl = w.h.items.find((f) => f.key === 'bowl'), far = p.best((q) => Math.hypot(q.x - bowl.x, q.z - bowl.z), 12); p.interrupt(p.eat(), 'eat'); if (!w.run(40, () => p.reachOut && p.rig.goalName === 'bowl')) continue; w.run(0.9); if (!p.reachOut) continue;
      p.interrupt(p.come(far.x, far.z, 0), 'come'); let worst = 0; w.run(4, () => { if (!p.slot && !p.lean && !p.inside && !p.link && !p.busy) worst = Math.max(worst, w.h.clears(p, bowl)); }); assert(/叫它|看你/.test(p.status), p.status); assert(worst < 0.1, '压着碗 ' + worst); cut++; } assert(cut > 2, '次数 ' + cut);
  },
  async '吃完舔爪：旁边挤着别的家具就原地舔，不在缝里转身'() {
    const M = await X, w = nest(M, 2, 1, [0]); w.run(2); const p = w.h.pets[0], bowl = w.h.items.find((f) => f.key === 'bowl'), at = p.best((q) => p.nav.clearance(q.x, q.z), 40); for (const tight of [true, false]) { p.put(at.x, at.z, 0); const push = p.nav.push; p.nav.push = function (x, z, r, skip) { return tight && skip === bowl ? [0.1, 0] : push.call(this, x, z, r, skip); }; p.messy = bowl; p.ate = null; for (let n = 1; !p.ate && n < 50; n++) { dice(n); if (p.dailyNext() !== 'lickPaws') { p.messy = bowl; p.ate = null; } } let walked = false; assert(act(w, p, p.lickPaws(), () => { walked ||= /找个地方/.test(p.status); })); delete p.nav.push; assert.equal(walked, !tight); clean(p); }
  },
  async '从吊床、窝里出来，身子刚离开就又被叫：落回地上，不悬在半空'() {
    const M = await X; let cut = 0; for (let seed = 1; seed < 12; seed++) { const w = nest(M, seed, 1, [0]); w.run(1); const p = w.h.pets[0], s = p.find(seed % 2 ? 'hammock' : 'sleep')[0]; if (!s) continue; p.interrupt((function* () { if (yield* p.enter(s, 1.6)) yield* p.wait(1); })(), 'trial'); if (!w.run(40, () => p.inside && !p.busy)) continue; w.run(0.5); if (!p.inside) continue; p.interrupt(p.wait(3), 'wait'); if (!w.run(12, () => !p.inside && !p.busy && p.mode === 'track' && p.c.y - p.y0 > 0.06)) continue; p.interrupt(p.wait(3), 'wait'); w.run(1); assert(abs(p.c.y - p.y0) < 0.01, '悬着 ' + p.c.y); cut++; } assert(cut > 2, '次数 ' + cut);
  },
  async '高兴时叫它：一路小跳着来，落地站在地上；没心情的走过来'() {
    const M = await X; for (const joy of [0.9, 0]) { let air = 0; for (let seed = 1; seed < 5; seed++) { const w = nest(M, seed, 1, [0]); w.run(2); const p = w.h.pets[0]; Object.assign(p.need, { joy, fun: joy, energy: 0.8, food: 0.9 }); p.skip = p.glad() > 0.6; const at = p.best((q) => Math.hypot(q.x - p.c.x, q.z - p.c.z), 12); act(w, p, p.goTo(at.x, at.z, { speed: 2.2 }), () => { air = Math.max(air, p.ground[2].y - p.y0); }, 20); p.skip = false; w.run(1); assert(abs(p.c.y - p.y0) < 0.02 || p.link, p.c.y); } assert(joy ? air > 0.05 : air < 0.01, joy + ' ' + air); }
  },
  async '两只拽纸条：纸在两张嘴中间，拽完只剩一只叼着，半路喊停也收干净'() {
    const M = await X; let whole = 0, cut = 0; for (let seed = 1; seed < 26 && (whole < 3 || cut < 2); seed++) { const w = nest(M, seed, 1, [0, 1]); w.run(3); const [p, o] = w.h.pets; if (!p.onFloor || !o.onFloor) continue; p.need.energy = o.need.energy = 0.9; o.interrupt(o.wait(9), 'wait'); w.run(0.1); p.interrupt(p.tug(), 'tug'); if (!w.run(25, () => w.h.ribbons?.length)) continue;
      const r = w.h.ribbons[0], A = r.mesh.geometry.attributes.position; w.run(0.5); if (!w.h.ribbons.length) continue; const m = p.rig.mouthPoint(); assert(Math.hypot((A.getX(0) + A.getX(1)) / 2 - m.x, (A.getZ(0) + A.getZ(1)) / 2 - m.z) < 0.02); assert(!p.prop && !o.prop);
      if (seed % 2) { o.evict(0); w.run(0.3); assert.equal(w.h.ribbons.length, 0); assert(!r.mesh.parent); cut++; } else { let two = false; w.run(9, () => { two ||= !!(p.prop && o.prop); return !w.h.ribbons.length; }); w.run(0.2); assert.equal(w.h.ribbons.length, 0); assert(!two); whole++; } w.run(12); assert(!p.duet?.on || p.duet.kind !== 'tug'); }
    assert(whole >= 2 && cut >= 2, whole + ' ' + cut);
  },
  async '拿同伴当枕头、往鼠堆里挤、跟着站起来'() {
    const M = await X; let pil = 0, pile = 0, up = 0; for (let seed = 1; seed < 25; seed++) { const w = nest(M, seed, 1, [0, 1, 2]); w.run(2); const [p, o, q] = w.h.pets; for (const z of [o, q]) z.interrupt(z.wait(9), 'wait'); w.run(0.1); p.interrupt(p.cushion(), 'cushion'); w.run(16, () => { if (/^拿.*当枕头/.test(p.status)) { pil++; return true; } }); assert.ok(w.run(30, () => p.doing !== 'cushion' || /^去找/.test(p.status)), p.status); // 枕完了马上又想再枕一回，也算起来过
      const a = o.best(() => 0, 6); if (a) { q.evict(0); o.evict(0); o.put(a.x, a.z, 0); const b = q.best((z) => -abs(Math.hypot(z.x - a.x, z.z - a.z) - 1.2), 40); if (b) { q.put(b.x, b.z, 0); for (const z of [o, q]) z.interrupt(z.nap(60, 'curl'), 'sleep'); w.run(2.5); const H = p.heap(); if (H) { p.interrupt(p.pileIn(H), 'sleep'); w.run(20, () => { if (/挤/.test(p.status)) { pile++; return true; } }); w.run(6); } } }
      w.h.echoed = 0; for (const z of [o, q]) z.interrupt(z.wait(5), 'wait'); w.run(0.5); p.interrupt(p.standUp(3), 'rear'); w.run(3, () => { if (/跟着站/.test(o.status + q.status)) { up++; return true; } }); }
    assert(pil > 2 && pile > 1 && up > 1, [pil, pile, up].join());
  },
  async '话都接得住：不带感叹号，不重复，仓鼠不提同伴'() {
    const src = fs.readFileSync(path.join(root, 'src/home/daily.js'), 'utf8'), said = [...src.matchAll(/status = (?:\w+ \? )?'([^']+)'/g)].map((q) => q[1]); assert(said.length > 15); for (const q of said) assert(!/[！!—]|像是|好像/.test(q), q);
    const M = await X, w = nest(M, 2, 1, [9], 'syrian'), p = w.h.pets[0], q = p.dailyWants(); assert.equal(q.tug, 0); assert.equal(q.cushion, 0); w.run(200, () => { assert(!/同伴|鼠堆|枕头|也跟着/.test(p.status), p.status); });
  },
};
(async () => { let bad = 0; for (const [k, f] of Object.entries(tests)) try { await f(); console.log('ok  ', k); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 4).join('\n')); } Math.random = real; console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
