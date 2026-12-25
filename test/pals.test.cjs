// node test/pals.test.cjs   两只之间的事：把真的窝（不画出来）放着跑几十分钟，看还礼、打完接着追、枕着睡这些真的会发生，演完了不留尾巴
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }, real = Math.random;
dice(1); // 装载时也掷骰子，先定好，每次跑出来才一样
const X = (() => { // 要显卡的只有一句：拿房间照出环境光。换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Critter } from './src/home/critter.js'; export { Home } from './src/home/home.js'; import { acts } from './src/home/acts.js'; import { social } from './src/home/social.js'; import { newcomer, arrival } from './src/home/parcel.js'; import { hoarder, hoarding } from './src/home/hoard.js'; import { natured, temper } from './src/home/nature.js'; import { driver } from './src/home/driver.js'; import { overing } from './src/home/over.js'; import { pawing } from './src/home/paws.js'; import { idleActs } from './src/home/idle.js'; import { daily, pulling } from './src/home/daily.js'; import { leaning } from './src/home/lean.js'; import { hosting } from './src/home/visitor.js'; import { poser } from './src/home/camera.js'; import { romp } from './src/home/play.js'; import { climber, decks } from './src/home/decks.js'; import { lanes, walker } from './src/home/ways.js'; import { bedtime } from './src/home/bedtime.js'; import { wand } from './src/home/wand.js'; import { handled, hands } from './src/home/carry.js'; import { feeding } from './src/home/feed.js'; import { bedding } from './src/home/litter.js'; import { cinema, player } from './src/home/film.js'; import { spots, tending } from './src/home/spots.js'; import { mounting } from './src/home/mount.js'; import { wingActs, wingHome } from './src/home/wing-acts.js'; export const PARTS = { Critter: { acts, social, romp, newcomer, hoarder, leaning, hosting, poser, climber, handled, idleActs, daily, player, spots, walker, natured, mounting, driver, overing, pawing, wingActs }, Home: { arrival, decks, hoarding, feeding, bedding, hands, cinema, lanes, tending, temper, pulling, bedtime, wingHome, wand } };`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('pals'); m._compile(r.outputFiles[0].text, path.join(root, 'pals.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
// 五只大鼠的真窝
function nest({ Home }, seed, floors = 1, n = 5) {
  dice(seed); const care = { food: 0.9, water: 0.9, clean: 0.9 }, ev = [];
  const h = new Home('rats', { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => care, getLayout: () => null, getBond: () => 3, sound: none, stopSound: none, save: none, event: (k, d) => ev.push([k, d]), notify: none, lite: false, night: false, getFloors: () => floors, residents: () => Array.from({ length: n }, (_, i) => i) });
  return { h, ev, run(secs, look) { for (let i = 0; i < secs * 30; i++) { h.frame(1 / 30); if (look?.()) return true; } return false; } };
}
// 让有空的一只去做 what，做完为止。至少 times 回；还礼、接着追是看心情的，一直没轮到就多来几回，直到 enough
function often(M, what, times, look, enough) {
  const more = (n) => n < times || (n < 60 && !enough());
  for (let seed = 1, n = 0; more(n) && seed < 20; seed++) {
    const w = nest(M, seed); for (let i = 0; i < 6 && more(n); i++) { w.run(3); for (const p of w.h.pets) Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 }); const p = w.h.pets.find((q) => q.free); if (!p) continue; n++; p.interrupt(p[what](), what); w.run(1); w.run(45, () => { look?.(w.h, w.h.time); return !w.h.pets.some((q) => q.duet || q.seeking || q.held || q.queue); }); w.run(4, () => look?.(w.h, w.h.time)); }
  }
}
const count = (o, k, n = 0) => { const f = o[k]; o[k] = function* (...a) { const r = yield* f.apply(this, a); if (r) count.n[k] = (count.n[k] || 0) + 1; return r; }; };
count.n = {};
const tests = {
  async '几份动作拼到一起，没有重名的'() {
    const M = await X;
    for (const cls of ['Critter', 'Home']) {
      const src = fs.readFileSync(path.join(root, 'src/home', cls.toLowerCase() + '.js'), 'utf8'), body = src.slice(src.indexOf('export class ' + cls)), seen = new Map([...body.matchAll(/^  (?:get |set |\*|async )?([A-Za-z0-9_]+) ?\(/gm)].map((q) => [q[1], 'class'])), parts = M.PARTS[cls];
      assert.ok(seen.size > 30); for (const [part, L] of Object.entries(parts)) for (const k of Reflect.ownKeys(L)) { assert.ok(!seen.has(k), cls + '.' + String(k) + ' 有两份：' + seen.get(k) + ' 和 ' + part); seen.set(k, part); assert.ok(k in M[cls].prototype); }
      const mixed = [...src.match(new RegExp('Object\\.assign\\(' + cls + '\\.prototype, ([^)]*)\\)'))[1].split(', '), ...[...src.matchAll(/getOwnPropertyDescriptors\((\w+)\)/g)].map((q) => q[1])]; assert.ok(mixed.every((k) => k in parts), '多拼了一份，上面的 PARTS 也要加：' + mixed.join());
    }
  },
  async '舔完真的会还回去，打完真的会接着追，演完不留尾巴'() {
    const M = await X, S = M.Critter.prototype, since = new Map(); for (const k of ['giveBack', 'groomTurn', 'play', 'tagWith']) count(S, k);
    // duet、held、seeking 指着谁，那一只就得还在搭理它
    const look = (h, t) => { for (const p of h.pets) { const odd = (p.duet && !p.duet.on) || (p.held && p.held.seeking !== p) || (p.seeking && !p.seeking.held && !p.seeking.duet && !p.seeking.queue); if (!odd) since.delete(p); else if (!since.has(p)) since.set(p, t); else assert.ok(t - since.get(p) < 3, p.pet.name + p.status + '，挂着没人理'); } };
    often(M, 'buddyGroom', 12, look, () => count.n.giveBack && count.n.groomTurn >= 4); assert.ok(count.n.groomTurn >= 4, '一共才舔了 ' + count.n.groomTurn); assert.ok(count.n.giveBack >= 1, '舔了 ' + count.n.groomTurn + ' 回，还了 ' + (count.n.giveBack || 0) + ' 回');
    count.n.tagWith = 0; let games = 0; const real = M.Critter.prototype.tell; S.tell = function (k, d) { if (k === 'play') games++; return real.call(this, k, d); }; try { often(M, 'play', 12, look, () => count.n.tagWith && games >= 3); } finally { S.tell = real; } count.n.games = games; assert.ok(games >= 3, '一共才打了 ' + games); assert.ok(count.n.tagWith >= 1, '打了 ' + games + ' 回，接着追了 ' + count.n.tagWith + ' 回');
  },
  async '你追我赶：追起来了就算一回，半路岔开的也算，一场只算一回'() {
    const M = await X, S = M.Critter.prototype, real = S.tell, flee = S.flee; let bout = null, ran = 0, told = 0, twice = 0; count.n.tagWith = 0;
    S.tell = function (k, d) { if (k === 'chase') { told++; if (bout.told) twice++; bout.told = true; } return real.call(this, k, d); }; S.flee = function* (o, d) { if (!d.marked) { const ran = d.ran; d.marked = true; d.ran = () => { bout = d; ran(); }; } /* 同时有两场的时候，各算各的 */ yield* flee.call(this, o, d); if (d.legs && !d.seen) { d.seen = true; ran++; } };
    try { often(M, 'tag', 12, null, () => told >= 8); } finally { S.tell = real; S.flee = flee; } assert.ok(told >= 8, '只算了 ' + told + ' 回'); assert.equal(twice, 0); assert.ok(told >= ran, `跑起来 ${ran} 回，只算了 ${told} 回`);
  },
  async '枕着同伴睡：算真的睡着，睡够了就醒，不会躺到两分钟'() {
    const M = await X; let piles = 0, max = 0;
    for (let seed = 1; seed < 30 && piles < 2; seed++) {
      const w = nest(M, seed), [a, b] = w.h.pets; w.run(2); b.need.energy = 0.1; b.interrupt(b.nap(150), 'sleep'); if (!w.run(12, () => b.asleep && b.onFloor && !b.slot)) continue;
      a.need.energy = 0.3; a.interrupt(a.snuggle(b), 'sleep'); if (!w.run(30, () => a.pillow && a.status === '睡着了')) continue; w.run(3); if (a.status !== '睡着了') continue; assert.ok(a.asleep, '闭着眼躺着，却不算睡着'); piles++; const t = w.h.time; w.run(125, () => a.status !== '睡着了'); max = Math.max(max, w.h.time - t);
    }
    assert.ok(piles >= 2, '只枕着睡了 ' + piles + ' 回'); assert.ok(max < 100, '躺了 ' + max + ' 秒');
  },
  async '楼还在搭就打开布置：一口气搭完，不出错'() {
    const M = await X, w = nest(M, 3, 1, 9); w.run(1); w.h.room.floors(3, { grow: true }); w.run(0.3); w.h.room.house.show(0); w.run(1); w.h.room.house.show(null); w.run(1);
  },
  async '还没踏上坡道就顶住不动：几秒就退下来，不占着楼梯'() {
    const M = await X; let rode = 0, max = 0;
    for (let seed = 1; seed < 40 && rode < 3; seed++) {
      const w = nest(M, seed, 3, 5), h = w.h, L = h.links[0]; w.run(2); const p = h.pets.find((q) => q.free && !q.lv && !L.riders.length); if (!p) continue;
      Object.defineProperty(p, 'speed', { get: () => 0, set: none }); p.c.x = L.up[0].x - 0.6; p.interrupt(p.climb(L, true, 1.2), 'climb'); let since = null, got = false;
      w.run(20, () => { const me = L.riders.find((q) => q.p === p); if (!me || p.link /* 正好放在口子上，已经踏上坡了，不归这条管 */) since = null; else { got = true; since ??= h.time; max = Math.max(max, h.time - since); } }); if (got) rode++;
    }
    assert.ok(rode >= 1, '一次都没走上去试'); assert.ok(max < 7, '顶着占了 ' + max + ' 秒');
  },
  async '出门上楼下楼的，多半真的走到；等着让路的不挤、不卡、不赖在过道里'() {
    // 一趟：从 travel 出发，身子真的挪了地方才算；到了要去的那层才算到。被打断、半路放弃都算没到
    const M = await X, S = M.Critter.prototype, real = S.travel, T = []; let over = 0, jams = 0;
    S.travel = function* (lv, ...a) { const t = { p: this, lv, far: 0, x: this.c.x, z: this.c.z, from: this.lv, ok: null }; T.push(t); this.trip = t; try { return (t.ok = !!(yield* real.call(this, lv, ...a))); } finally { t.ok ??= false; this.trip = null; } };
    try {
      for (const [seed, n] of [[11, 9], [12, 9], [13, 12]]) {
        const w = nest(M, seed, 3, n), h = w.h; let i = 0;
        w.run(300, () => { for (const p of h.pets) { const t = p.trip; if (t) t.far = Math.max(t.far, p.lv !== t.from || p.link ? 9 : Math.hypot(p.c.x - t.x, p.c.z - t.z)); assert.ok([p.c.x, p.c.y, p.c.z, p.h].every(Number.isFinite)); }
          if (i++ % 6 === 0) for (const a of h.pets) for (const b of h.pets) if (a.index < b.index && a.onFloor && b.onFloor && a.lv === b.lv && !a.duet && !b.duet && !a.pal && !b.pal && !(a.asleep && b.asleep)) { let m = 0; for (const u of a.balls) for (const v of b.balls) m = Math.max(m, u.r + v.r - Math.hypot(u.x - v.x, u.z - v.z)); if (m > 0.25) over += 0.2; } });
        jams += (h.jams || 0) + (h.evicted || 0); for (const p of h.pets) p.trip = null;
      }
    } finally { S.travel = real; }
    const L = T.filter((t) => t.ok !== null && t.far > 0.6), ok = L.filter((t) => t.ok).length; count.n = { trips: L.length, ok, deep: Math.round(over) };
    assert.ok(L.length >= 30, '一共才出门 ' + L.length + ' 趟'); assert.ok(ok / L.length >= 0.75, L.length + ' 趟只到了 ' + ok); assert.equal(jams, 0, '卡住、被抱走 ' + jams + ' 回'); assert.ok(over < 12, '身子叠在一起 ' + over + ' 秒');
  },
  async '过道认得出来：一只坐下就堵住的地方算，宽敞处不算；要坐久的不选那儿'() {
    const M = await X, h = nest(M, 5, 3, 9).h, [a, b] = h.ends(1), P = h.spine(1); assert.ok(P.length > 20); assert.ok(h.throat(1, b.x, b.z) && h.throat(1, a.x, a.z), '楼梯口跟前'); assert.ok(!h.throat(1, 0, -1.8), '二楼正中间'); assert.ok(!h.throat(0, 0, 2.5), '一楼中间');
    let bad = 0; for (let i = 0; i < 300; i++) { const p = h.freeSpot(h.pets[0], 0.62, i % 3); if (p && h.throat(p.lv, p.x, p.z)) bad++; } assert.ok(bad <= 6, '挑在过道里 ' + bad + ' 回');
  },
  async '窄道里迎面碰上：晚出门的退开，早出门的先过，两只都到'() {
    const M = await X, w = nest(M, 7, 3, 9), h = w.h; w.run(0.2); const [a, b] = h.pets; for (const p of h.pets.slice(2)) { p.evict(0); p.script = (function* () { for (;;) yield; })(); p.queue = null; }
    const go = (p, x, z, face, lv, late) => { p.evict(1); p.put(x, z, face, 1); p.need.energy = 1; p.script = (function* () { yield* p.wait(late); p.done = yield* p.travel(lv, { speed: 1.4 }); for (;;) yield; })(); };
    go(a, -5, -1.5, 1.5, 0, 0.1); go(b, 5.6, -1.6, -1.5, 2, 0.6); w.run(70, () => a.done !== undefined && b.done !== undefined); assert.ok(a.done && b.done, '没走成：' + [a, b].map((p) => p.done + p.status)); assert.equal(h.evicted, 2 + h.pets.length - 2 + 0);
  },
};
module.exports = tests;
if (require.main === module || process.env.ALL) (async () => { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { await f(); console.log('ok  ', n, JSON.stringify(count.n)); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 9).join('\n')); } finally { Math.random = real; } } process.exitCode = bad ? 1 : 0; })();
