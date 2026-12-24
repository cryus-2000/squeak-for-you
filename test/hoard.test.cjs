// node test/hoard.test.cjs   存粮：账本、存档、换垫料、离开、碗、日记
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export * from './src/sim/sim.js'; export * from './src/store.js'; export * as L from './src/sim/larder.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false }).outputFiles[0].text;
const m = new Module('hoard'); m._compile(code, path.join(root, 'hoard.bundle.cjs')); const { createSim, readSave, L } = m.exports, T0 = new Date(2026, 2, 2, 9).getTime(), HOUR = 3600e3;
const sim = (raw, w = { t: T0 }) => { w.sim = createSim({ save: readSave(raw), now: () => w.t, random: () => 0.4, onChange: () => { w.n = (w.n || 0) + 1; }, onNotice() {}, onDiary() {}, onPage: () => false }); return w; };
// —— 粮堆真的怎么摆 ——  借画面那边的 Larder 来算，不画
const H = (() => { let v; return () => (v ||= (() => { const none = () => {}, code = require('esbuild').buildSync({ stdin: { contents: `export { Larder, Pile, heapUp } from './src/home/hoard.js'; export { createJar } from './src/close/jar.js'; export { createCrumbs } from './src/close/crumbs.js'; export { Pantry } from './src/home/pantry.js'; export { feeding, buildFeed, grains } from './src/home/feed.js'; export { Keeps } from './src/home/keeps.js'; export { Scene, Group, Vector3, InstancedMesh } from 'three';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, loader: { '.webp': 'dataurl' } }).outputFiles[0].text;
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'getImageData' || k === 'createImageData' ? (x, y, w = x, h = y) => ({ data: new Uint8ClampedArray(4 * w * h) }) : () => ({ addColorStop: none, width: 9 })), set: (t, k, q) => ((t[k] = q), true) }), el = () => ({ width: 9, height: 9, style: {}, getContext: () => ctx, addEventListener: none, removeEventListener: none });
  globalThis.document ||= { createElement: el, createElementNS: el }; globalThis.innerWidth ||= 1440; globalThis.innerHeight ||= 900; const q = new Module('pile'); q._compile(code, path.join(root, 'pile.bundle.cjs')); return q.exports; })()); })();
const { freshen } = L;
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// house：有没有小木屋
function yard(hoard, o = {}) {
  const { Larder, Scene, Group, Vector3 } = H(), home = { key: 'syrian', data: { solo: o.solo ?? true }, unit: 0.9, scene: new Scene(), items: [], care: { food: 1 }, time: 0, still: !!o.still, earth: () => 0, keepHoard: () => (home.saves = (home.saves || 0) + 1), getHoard: () => home.hoard };
  home.hoard = hoard; home.house = { key: 'house', x: 1, z: 0, a: 0, spots: [{ act: 'sleep', from: [0, 1] }], group: new Group() }; if (o.house !== false) home.items.push(home.house);
  class L extends Larder { findNook() { return { x: home.nook || 0, z: 0, spots: [] }; } } const larder = (home.larder = new L(home)), mouth = new Vector3(0.3, 0.1, 0.1);
  return { home, larder, mouth, run(s) { for (let i = 0; i < s * 60; i++) larder.tick(1 / 60); }, again: (q = o) => yard(readSave(JSON.parse(JSON.stringify({ ...BASE, hoard: { syrian: home.hoard } }))).hoard.syrian, q).larder };
}
const shape = (p) => [p.l, p.seed, p.x, p.y, p.z, ...p.q.toArray()].join(), layout = (L) => Object.fromEntries(Object.entries(L.piles).map(([k, p]) => [k, p.list.map(shape)])), poses = (P) => new Map(P.list.map((p) => { const s = P.now(p); return [p, [s.x, s.y, s.z, s.s, ...s.q.toArray()].join()]; }));
const holds = (P, p) => P.list.some((q) => q.on === p); // 有没有靠它撑着的
// 从前（没有 at）是这么堆的：老存档打开得一粒不差
function before(text, R, k) {
  const { sin, cos, sqrt, hypot, PI } = Math, SH = { s: [0.068, 0.036], c: [0.058, 0.042], p: [0.062, 0.062], b: [0.088, 0.08], k: [0.06, 0.036], e: [0.07, 0.066], y: [0.07, 0.045] }, hash = (i, q = 0) => { const x = sin(i * 127.1 + q * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); }, L = [];
  [...text].forEach((l, i) => { const [r, h] = SH[l]; let best, cost = 1e9; for (let n = 0; n < 72; n++) { const d = (R - r * k) * sqrt((n + 0.3) / 72), a = hash(i) * PI * 2 + n * 2.39996, x = cos(a) * d, z = sin(a) * d; let y = h * k; for (const q of L) { const e = hypot(q.x - x, q.z - z) / ((q.r + r) * k * 0.94); if (e < 1) y = Math.max(y, q.y + (q.h + h) * k * 0.96 * sqrt(1 - e * e)); } const c = y + 0.62 * d + 0.012 * hash(i * 31 + n, 2); if (c < cost) { cost = c; best = { r, h, x, y, z }; } } L.push(best); });
  return L;
}
const BASE = { version: 1, which: 9, here: 4095, steps: 500, guide: 99, seen: T0, homes: Object.fromEntries(['rats', 'syrian', 'pearl', 'striped'].map((k) => [k, { food: 1, water: 1, clean: 1 }])) };
const tests = {
  '老存档没有存粮，照样读'() { const s = readSave(BASE); assert.deepEqual(s.hoard, { rats: { in: '', out: '', cheek: '' }, syrian: { in: '', out: '', cheek: '' }, pearl: { in: '', out: '', cheek: '' }, striped: { in: '', out: '', cheek: '' } }); assert.equal(s.which, 9); },
  '坏掉的存粮一样样挑着读'() {
    for (const bad of [null, 3, 'x', [], { syrian: 5 }, { syrian: { in: 7, out: ['s'], cheek: {} } }, JSON.parse('{"__proto__":{"in":"s"}}')]) assert.equal(L.total(readSave({ ...BASE, hoard: bad }).hoard.syrian), 0);
    const h = readSave({ ...BASE, hoard: { syrian: { in: 'sX<c' + 's'.repeat(99), out: 'k'.repeat(99), cheek: 'pppppppppp' }, rats: { in: 'sssssssss', out: 'sss', cheek: 's' } } }).hoard;
    assert.equal(h.syrian.in.length, L.CAP.in); assert.equal(h.syrian.in.slice(0, 3), 'scs'); assert.equal(h.syrian.out.length, L.CAP.out); assert.equal(h.syrian.cheek.length, L.CHEEK); assert.deepEqual(h.rats, { in: 'ssssss', out: '', cheek: '' });
  },
  '存了再读，一粒不差'() { const h = { in: 'skcpb', out: 'eys', cheek: 'kc' }, w = sim({ ...BASE, hoard: { syrian: h } }); assert.deepEqual(readSave(JSON.parse(JSON.stringify(w.sim.state))).hoard.syrian, h); },
  '换垫料：干粮留着，菜和果子拿走'() { const w = sim({ ...BASE, homes: { ...BASE.homes, syrian: { food: 1, water: 1, clean: 0.2 } }, hoard: { syrian: { in: 'spskb', out: 'cey', cheek: '' } } }); w.sim.clean('syrian'); assert.equal(w.sim.hoard('syrian').in, 'ssk'); assert.equal(w.sim.hoard('syrian').out, 'cy'); assert.equal(w.sim.care('syrian').clean, 1); },
  '搬走多少碗里就少多少，搬不空'() { const w = sim(BASE); w.sim.haul('pearl', 0.1); assert.ok(Math.abs(w.sim.care('pearl').food - 0.9) < 1e-9); w.sim.haul('pearl', 9); assert.ok(w.sim.care('pearl').food > 0); w.sim.haul('nope', 1); w.sim.haul('pearl', -1); assert.ok(w.sim.care('pearl').food < 0.1); },
  '你不在的时候慢慢多，六成封顶'() { const h = { in: '', out: '', cheek: 'ss' }; assert.equal(L.whileAway(h, 4, () => 0.6), 8); assert.equal(h.cheek, ''); for (let i = 0; i < 20; i++) L.whileAway(h, 100, () => 0.1); assert.ok(L.total(h) <= Math.ceil(56 * 0.6) && L.total(h) > 30); },
  '点粮堆说的话'() { assert.equal(L.sayHoard({ in: 'kkk', out: 'sscss' }, 'out', '布丁'), '布丁在墙根存了 5 粒：4 颗葵花籽、1 粒玉米。屋里还有 3 粒。'); assert.equal(L.sayHoard({ in: '', out: '' }, 'in', '布丁'), ''); },
  '日记：大鼠藏零食，仓鼠囤粮'() { const w = sim(BASE); const n = w.sim.state.diary.length; w.sim.event('stash', { pet: 0, home: 'rats', food: 'seed' }); assert.equal(w.sim.state.diary.length, n + 1); assert.ok(w.sim.state.diary[n].text.includes('葵花籽')); w.sim.event('hoard', { pet: 9, item: 'hoard', n: 4 }); assert.equal(w.sim.event('stash', { pet: 9 }), null); assert.equal(readSave(JSON.parse(JSON.stringify(w.sim.state))).diary.length, w.sim.state.diary.length); },
  // —— 落下的就待在那儿 ——
  '老存档没有位置：打开和从前堆的一粒不差'() {
    const h = { in: 'skcpbeyskckksscskpkkcsskbkkscs', out: 'kskcpsskbeykksc', cheek: '' }, { larder: L } = yard({ ...h });
    for (const [w, t] of [['in', h.in], ['out', h.out]]) assert.deepEqual(L.piles[w].list.map((p) => [p.x, p.y, p.z]), before(t, L.piles[w].R, L.k).map((p) => [p.x, p.y, p.z]));
    const loose = yard({ ...h }, { house: false }).larder; assert.deepEqual(loose.piles.out.list.map((p) => [p.x, p.y, p.z]), before(h.in + h.out, loose.piles.out.R, loose.k).map((p) => [p.x, p.y, p.z]));
  },
  '放、拿、理几千回：没碰的那些一动不动，刷新以后一个样'() {
    let puts = 0, takes = 0, tidied = 0, tall = 0;
    for (const o of [{}, { house: false }, { solo: false }]) for (const seed of [1, 2, 3]) {
      const rnd = dice(seed), Y = yard({ in: '', out: '', cheek: '' }, o), L = Y.larder, real = Math.random; Math.random = rnd;
      try { for (let i = 0; i < 420; i++) {
        const r = rnd(), w = L.solo === false || (L.host && rnd() < 0.5) ? 'in' : 'out', P = L.piles[w], was = Object.values(L.piles).map((p) => [p, poses(p)]); let moved = null; Y.mouth.set((rnd() - 0.5) * 1.6, 0.1, (rnd() - 0.5) * 0.8);
        if (r < 0.5) { const l = 'scpbkey'[Math.floor(rnd() * 7)], n = P.list.length; if (L.put(w, l, Y.mouth)) { puts++; moved = P.list[P.list.length - 1]; assert.equal(P.list.length, n + 1); assert.equal(moved.l, l); assert.ok(!was.find(([p]) => p === P)[1].has(moved)); } }
        else if (r < 0.75) { const free = P.loose(P.world({ x: 0, y: 0, z: 0 })), old = [...P.list], got = L.take(w, Y.mouth); if (old.length) { takes++; moved = old.find((p) => !P.list.includes(p)); assert.equal(got.l, moved.l); assert.ok(free.includes(moved), '拿的是没被压着的'); } else assert.equal(got, null); }
        else { Y.run(0.8); was.forEach((q) => (q[1] = poses(q[0]))); const m = L.plan(w, Y.mouth); if (m) { tidied++; moved = m.p; L.raise(m); const hand = new (H().Group)(); hand.position.set(rnd(), 0.4, rnd()); for (let e = 0; e < 1; e += 0.1) { L.tick(1 / 60); for (const [p, q] of was) for (const [k, v] of poses(p)) if (k !== moved) assert.equal(v, q.get(k)); } if (rnd() < 0.2) L.letGo(m, hand); else { L.settleDown(m, hand); assert.equal(P.list[P.list.length - 1], m.p); } } }
        for (const [p, q] of was) for (const [k, v] of poses(p)) if (k !== moved) assert.equal(v, q.get(k), `第 ${i} 回动了别的`); // 连半路上的也不跳
        for (const p of Object.values(L.piles)) tall = Math.max(tall, p.top); if (rnd() < 0.6) Y.run(rnd() * 0.6);
        if (i % 30 === 0) assert.deepEqual(layout(Y.again()), layout(L));
      } } finally { Math.random = real; }
      assert.equal(L.data.in.length + L.data.out.length, Object.values(L.piles).reduce((n, p) => n + p.list.length, 0));
    }
    assert.ok(puts > 900 && takes > 500 && tidied > 300, [puts, takes, tidied].join()); assert.ok(tall < 0.62, '堆得太高 ' + tall);
  },
  '拱一下是原地晃：从躺着的样子开始，回到一样的样子'() {
    const Y = yard({ in: 'skcskcskkkcs', out: 'kkskcskksc', cheek: '' }), P = Y.larder.piles.out, was = poses(P), rest = P.mesh.geometry.attributes.position.array.slice(); P.jostle(3, Y.mouth); assert.deepEqual([...poses(P).values()], [...was.values()]);
    let last = new Map(P.list.map((p) => [p, P.now(p)])), far = 0; for (let i = 0; i < 90; i++) { Y.larder.tick(1 / 60); for (const p of P.list) { const s = P.now(p), o = last.get(p); far = Math.max(far, Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z)); assert.ok(s.q.angleTo(o.q) < 0.06 && Math.abs(s.y - o.y) < 0.004); last.set(p, s); } }
    assert.ok(far > 0.001 && far < 0.02); assert.deepEqual([...poses(P).values()], [...was.values()]); assert.deepEqual(P.mesh.geometry.attributes.position.array, rest);
  },
  '换垫料拿走中间的菜：只有靠它撑着的往下落，慢慢落'() {
    for (const o of [{}, { house: false }]) {
      const Y = yard({ in: 'skbpckpskckpsbkcskks', out: 'kpskbckspkcsk', cheek: '' }, o), L = Y.larder; let fell = 0, still = 0; Y.run(0.1);
      const old = Object.values(L.piles).flatMap((P) => P.list.map((p) => ({ P, p, s: P.now(p), up: p.on }))), n = L.data.in.length + L.data.out.length, gone = new Set(old.filter(({ p }) => 'pb'.includes(p.l)).map(({ p }) => p)), on = new Map(old.map(({ p, up }) => [p, up]));
      assert.equal(m.exports.L.freshen(L.data), gone.size); assert.equal(L.data.in.length + L.data.out.length, n - gone.size); let last = null;
      const leant = (p) => { for (let q = on.get(p); q; q = on.get(q)) if (gone.has(q)) return true; return false; };
      for (let i = 0; i < 70; i++) { L.tick(1 / 60); const now = new Map(old.filter(({ p }) => !gone.has(p)).map(({ P, p }) => [p, P.now(p)])); for (const { p, s } of old) { if (gone.has(p)) continue; const q = now.get(p); if (last) assert.ok(Math.abs(q.y - last.get(p).y) < 0.03 && q.q.angleTo(last.get(p).q) < 0.35); else assert.ok(Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 1e-9); assert.ok(q.y <= s.y + 1e-9); assert.ok(Math.hypot(q.x - s.x, q.z - s.z) < 1e-9); if (!leant(p)) { assert.equal(q.y, s.y); } } last = now; }
      for (const { p, s } of old) if (!gone.has(p)) p.y < s.y ? fell++ : still++; assert.ok(fell && still > fell, [fell, still].join()); assert.deepEqual(layout(Y.again()), layout(L)); assert.ok(Object.values(L.piles).every((P) => !P.gone.length));
    }
  },
  '收走小木屋再摆回来：墙根原来的不动，账不乱'() {
    const Y = yard({ in: 'skckskcs', out: 'kkscks', cheek: '' }), L = Y.larder; L.put('out', 'e', Y.mouth); L.take('in', Y.mouth); Y.run(1); const was = layout(L).out, d = { ...L.data };
    Y.home.items = []; L.settle(); Y.run(1); assert.equal(L.piles.in.list.length, 0); assert.deepEqual(layout(L).out.slice(0, was.length), was); assert.equal(L.piles.out.list.length, was.length + d.in.length); assert.deepEqual(layout(Y.again({ house: false })), layout(L));
    L.put('out', 'c', Y.mouth); L.take('out', Y.mouth); Y.home.items = [Y.home.house]; L.settle(); Y.run(1); assert.equal(L.piles.in.list.length, L.data.in.length); assert.equal(L.piles.out.list.length, L.data.out.length); assert.deepEqual(layout(yard(readSave({ ...BASE, hoard: { syrian: L.data } }).hoard.syrian).larder), layout(L));
  },
  '墙根那堆要换地方：整堆收起来再摆出来，一粒粒的样子不变'() {
    const Y = yard({ in: '', out: 'kkscksskc', cheek: '' }), L = Y.larder; Y.run(0.5); const was = layout(L).out, g = L.piles.out.group; Y.home.nook = 2; L.settle(); let x = 0; for (let i = 0; i < 60; i++) { L.tick(1 / 60); if (g.position.x !== x) { assert.ok(g.scale.x < 0.01); x = g.position.x; } } assert.equal(g.position.x, 2); assert.equal(g.scale.x, 1); assert.deepEqual(layout(L).out, was);
  },
  '你不在的时候添的，搁在原来的上头'() { const Y = yard({ in: 'skck', out: 'kks', cheek: '' }), L = Y.larder; L.take('in', Y.mouth); Y.run(1); const was = layout(L); m.exports.L.whileAway(L.data, 6, () => 0.3); Y.run(1); const now = layout(L); for (const w of ['in', 'out']) assert.deepEqual(now[w].slice(0, was[w].length), was[w]); assert.ok(now.in.length + now.out.length > was.in.length + was.out.length); },
  '位置坏了就照字母堆，从前的版本只看字母也读得出'() {
    const Y = yard({ in: 'skckps', out: 'kksc', cheek: '' }), L = Y.larder; L.take('in', Y.mouth); const d = JSON.parse(JSON.stringify(L.data)), read = (h) => readSave({ ...BASE, hoard: { syrian: h } }).hoard.syrian; assert.deepEqual(read(d), d);
    assert.ok(/^[scpbkey]+$/.test(d.in) && d.at.in.length === d.in.length * 3); // 从前的版本只认 in、out、cheek 三串字母
    for (const at of [null, 7, 'x', {}, { in: d.at.in }, { in: 'i', out: '' }, { in: d.at.in + d.at.in, out: '' }, { in: d.at.in, out: d.at.in }, { in: '', out: d.at.out + 'o00' }, { in: 'i__', out: '' }, { in: 'o00', out: '' }]) { const h = read({ ...d, at }); assert.equal(h.at, undefined, JSON.stringify(at)); assert.equal(h.in, d.in); yard(h).run(0.1); }
    assert.equal(read({ ...d, in: d.in + 'X' }).at, undefined); assert.ok(JSON.stringify(yard({ in: 'k'.repeat(34), out: 's'.repeat(22), cheek: '' }).home.hoard.at).length < 200);
  },
  '特写的瓜子罐：掉一颗、花几颗，原来躺着的都不动'() {
    const { createJar, Scene, InstancedMesh } = H(), jar = createJar(new Scene()), mesh = jar.root.children.find((o) => o instanceof InstancedMesh), cell = (k) => [...mesh.instanceMatrix.array.slice(k * 16, k * 16 + 16)].join(), rnd = dice(5); jar.layout(4, 1);
    let n = 3; jar.set(n, true); jar.tick(1 / 60);
    for (let i = 0; i < 700; i++) { const a = jar.count, was = Array.from({ length: a }, (_, k) => cell(k)); if (i > 500 || rnd() < 0.15) { n = Math.max(0, n - 1 - Math.floor(rnd() * 5)); jar.set(n); } else jar.drop(++n); const keep = Math.min(a, jar.count); for (let j = 0; j < 45; j++) { jar.tick(1 / 60); for (let k = 0; k < keep; k++) assert.equal(cell(k), was[k], `${n} 颗的时候第 ${k} 颗动了`); } }
  },
  '特写的瓜子罐：花掉了马上浅下去'() {
    const { createJar, Scene, InstancedMesh } = H(), jar = createJar(new Scene()), mesh = jar.root.children.find((o) => o instanceof InstancedMesh), seen = () => { let n = 0; for (let k = 0; k < mesh.count; k++) if (Math.abs(mesh.instanceMatrix.array[k * 16]) + Math.abs(mesh.instanceMatrix.array[k * 16 + 2]) > 1e-3) n++; return n; }; jar.layout(4, 1);
    jar.set(20, true); for (let i = 0; i < 90; i++) jar.tick(1 / 60); assert.equal(seen(), 20); jar.set(5); for (let i = 0; i < 120; i++) jar.tick(1 / 60); assert.equal(seen(), 5);
  },
  '捧着的时候底下换了垫料：还捧着，堆里不多画一粒，放下接得上'() {
    let Y, L, P, m; for (let i = 3; i < 21; i++) { Y = yard({ in: '', out: 'ks' + 'p'.repeat(i - 2) + 'k', cheek: '' }); L = Y.larder; P = L.piles.out; const p = P.list[P.list.length - 1]; m = { p, where: 'out', to: { n: p.n } }; if (p.on?.l === 'p') break; } Y.run(0.5); assert.equal(m.p.on?.l, 'p');
    const n = L.data.out.length; L.raise(m); L.tick(1 / 60); const gone = [...L.data.out].filter((l) => 'pb'.includes(l)).length; freshen(L.data); for (let i = 0; i < 40; i++) { L.tick(1 / 60); assert.ok(m.p.held); assert.ok(P.now(m.p).s < 0.01); }
    const hand = new (H().Group)(); hand.position.set(0.2, 0.4, 0); L.settleDown(m, hand); const s = P.now(m.p); assert.ok(Math.abs(P.world(s).x - 0.2) < 0.01); Y.run(1); assert.ok(!m.p.held && !m.p.from); assert.equal(P.list.length, n - gone); assert.deepEqual(layout(Y.again()), layout(L));
  },
  '小收藏：新来的那件蹦一下，原来的都不动'() {
    const { Keeps } = H(), K = Object.create(Keeps.prototype), gifts = new (H().InstancedMesh)(undefined, undefined, 1); Object.assign(K, { home: {}, gifts, key: null });
    K.fill({ button: { n: 1 }, bell: { n: 1 } }); const was = K.gifts.geometry.attributes.position.array.slice(); assert.ok(!K.pop); K.fill({ button: { n: 1 }, bell: { n: 1 }, yarn: { n: 1 } }); assert.equal(K.pop, 1);
    const all = () => [...K.gifts.geometry.attributes.position.array], rest = all(), ok = (now) => { const [[a, n]] = K.fresh, old = [...now.slice(0, a * 3), ...now.slice((a + n) * 3)]; assert.deepEqual(old, [...was]); }; ok(rest); K.hop(0.05); ok(all()); assert.notDeepEqual(all(), rest); K.hop(0); all().forEach((v, i) => assert.ok(Math.abs(v - rest[i]) < 1e-6));
  },
  '架子上的罐子：买一包、撒一颗，原来躺着的都不动'() {
    const { Pantry } = H(), P = Object.create(Pantry.prototype), slots = Array.from({ length: 40 }, (_, i) => ({ y: 0.05 + i * 0.012 })); assert.ok(P.fill);
    for (const have of [0, 3, 20, 24, 60, 400]) { const j = { key: 'corn', cap: 40, slots: slots.map((s) => ({ ...s, drop: 0 })), left: have, n: 0 }; j.n = P.count.call(P, j); const from = j.n; j.left += 10; Object.assign(P, { home: {}, time: 0, stir() {} }); P.fill(j, 10); for (let i = 0; i < from; i++) assert.equal(j.slots[i].drop, 0); for (const g of j.guests) assert.ok(g.i >= j.n && g.at < j.n); assert.equal(j.slots.filter((s) => s.drop).length + j.guests.length, Math.min(10, 40 - from)); }
    const seat = (keep) => ((P.keep = keep), P.seat()); assert.deepEqual(seat(['bed', 'wheel', 'sand']), ['bed', 'wheel', 'sand', null, null]); assert.deepEqual(seat(['box', 'bed', 'sand', 'wheel', 'chew']), ['bed', 'wheel', 'sand', 'box', 'chew']); assert.deepEqual(seat(['box', 'sand', 'wheel', 'chew']), ['box', 'wheel', 'sand', null, 'chew']);
  },
  '粮碗：吃下去、倒上来，留在碗里的都不动'() {
    const { feeding, buildFeed, Group } = H(), g = new Group(); buildFeed(g); const F = g.userData.feed, f = { key: 'bowl', x: 0, z: 0, a: 0, lv: 0, group: g, def: {} }, rnd = dice(9), cell = (i) => { const [m2, k] = F.slot[i]; return [...m2.instanceMatrix.array.slice(k * 16, k * 16 + 16)].join(); };
    const home = { ...feeding, time: 0, pets: [], items: [f], later: [], navs: [{ clearance: () => 0 }], unit: 1, span: () => [-9, 9], yOf: () => 0, footprint: () => ({ w: 1, d: 1 }), local: (q, x, z) => [x, z], supper() {}, lookIn() {} }, step = (goal) => { home.time += 1 / 60; home.tendBowl(f, F, goal, 1 / 60); }; let goal = 200; step(goal);
    for (let i = 0; i < 40; i++) { const was = F.n; goal = i % 4 === 3 ? 236 : Math.max(3, goal - Math.floor(rnd() * 60)); const keep = Math.min(was, goal), old = Array.from({ length: keep }, (_, k) => cell(k)); for (let j = 0; j < 260; j++) { step(goal); if (j % 20 === 0) for (let k = 0; k < keep; k++) assert.equal(cell(k), old[k]); } assert.equal(F.n, goal); }
  },
  '垫子上的渣：满了以后换掉最早的一片，别的不动，重开一个样'() {
    const { createCrumbs, Scene } = H(), at = (c) => { const L = []; c.each((x, y, z) => L.push([x, z].join())); return L; }, a = createCrumbs(new Scene()); for (let i = 0; i < 80; i++) { const was = at(a); a.add('sab'[i % 3]); const now = at(a); assert.ok(was.every((q) => now.includes(q)) || was.filter((q) => !now.includes(q)).length < 2); } const b = createCrumbs(new Scene()); b.load(a.text); assert.deepEqual(at(b), at(a));
  },
};
module.exports = tests;
if (require.main === module || process.env.ALL) { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 9).join('\n')); } } process.exitCode = bad ? 1 : 0; }
