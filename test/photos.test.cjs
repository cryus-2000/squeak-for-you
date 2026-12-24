// 相册：存多少、满了怎么办、存不了怎么办，还有拍照的日记
const assert = require('node:assert/strict'), path = require('path'), root = path.resolve(__dirname, '..');
const out = require('esbuild').buildSync({ stdin: { contents: "export * from './src/photos.js'; export { poser, bare, PATIENCE } from './src/home/camera.js'; export { Rig } from './src/home/rig.js'; export * from './src/sim/lines-photo.js'; export { open, arrivals } from './src/ui/open.js'; export { readSave } from './src/store.js'; export { createSim } from './src/sim/sim.js'; export { PETS } from './src/pets.js'; export * as copy from './src/sim/copy.js';", resolveDir: root }, bundle: true, format: 'cjs', loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.ogg': 'dataurl' }, write: false, logLevel: 'error' }).outputFiles[0].text;
const m = { exports: {} }; new Function('module', 'exports', out)(m, m.exports); const { poser, bare, PATIENCE, Rig, createPhotos, spare, LIMIT, HOWS, KIND, PHOTO, PHOTO_LINES, open, arrivals, readSave, createSim, PETS, copy } = m.exports;
// 够用的假 IndexedDB。full：总共放得下多少字节；mute：永远不回话；S.oops：接下来几回写各出什么岔子（close 是线已经断了）
function fakeDB({ full = Infinity, mute = false, broken = false } = {}) {
  const S = {}, X = { oops: [], opens: 0, down: false }, later = (f) => setImmediate(f), size = () => [...(S.data?.values() || [])].reduce((n, b) => n + b.byteLength, 0), copy = (v) => (v instanceof ArrayBuffer ? v.slice(0) : structuredClone(v));
  const link = () => { let shut = false; const db = { objectStoreNames: { contains: (k) => k in S }, createObjectStore: (k) => { S[k] = new Map(); }, close() { shut = true; }, transaction(names, mode) {
    if (shut) throw err('InvalidStateError'); const oops = mode === 'readwrite' ? X.oops.shift() : null; if (oops === 'InvalidStateError') throw err(oops);
    const was = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, new Map(v)])), t = {}; let bad = false; if (oops && oops !== 'late') bad = oops; later(() => later(() => { if (bad) { Object.assign(S, was); t.error = err(bad); t.onabort?.(); } else if (oops === 'late') return; // 进去了，可是一直没回话
       else t.oncomplete?.(); }));
    const req = (v) => { const r = {}; later(() => { r.result = v; r.onsuccess?.(); }); return r; };
    t.objectStore = (k) => ({ put(v, id) { S[k].set(id, copy(v)); if (size() > full) bad = 'QuotaExceededError'; }, delete(id) { S[k].delete(id); }, clear() { S[k].clear(); }, get: (id) => req(S[k].get(id)), getAll: () => req([...S[k].values()].map(copy)) }); return t;
  } }; return (X.db = db); }, err = (name) => Object.assign(new Error(name), { name });
  return { S, X, open() { X.opens++; if (broken || X.down) throw new Error('SecurityError'); const r = {}; if (!mute) later(() => { r.result = link(); if (!S.meta) r.onupgradeneeded?.(); r.onsuccess?.(); }); return r; } };
}
const buf = (n = 100) => new ArrayBuffer(n), shot = (o = {}) => ({ pet: 0, name: '糯米', how: 'good', buf: buf(), type: 'image/jpeg', ...o });
const make = (raw) => { const save = readSave(raw), no = () => {}; let t = Date.UTC(2026, 11, 20, 4); const s = createSim({ save, now: () => t, random: () => 0.01, onNotice: no, onChange: no, onDiary: no, onGift: no, onLevel: no, onPage: no, stale: () => false }); return Object.assign(s, { skip: (ms) => (t += ms) }); };
const T = {
  '满了先让最早的，别住的不动'() {
    const L = Array.from({ length: 60 }, (_, i) => ({ id: `${i}`, at: i, size: 10, pin: i < 3 })); assert.deepEqual(spare(L, 10), ['3']); assert.deepEqual(spare(L.slice(1), 10), []); assert.deepEqual(spare([...L].reverse(), 10), ['3']);
    assert.deepEqual(spare(L, 10, { max: 60, bytes: 580 }), ['3', '4', '5']); assert.deepEqual(spare([], 10), []); // 张数、体积，哪样先到都算
    assert(LIMIT.pins < LIMIT.max && LIMIT.pins * 200e3 < LIMIT.bytes); // 别满了也总有地方放新的
  },
  async '存得住：重开还在，内容对，别针和看过没有也在'() {
    const idb = fakeDB(); let t = 1e12; const a = createPhotos({ idb, now: () => t++ }); assert.equal(await a.open(), true); const p = await a.add(shot({ buf: buf(321) })), q = await a.add(shot({ pet: 5, name: '可可', how: 'nose' })); assert(a.safe); assert(a.fresh); assert(await a.pin(p.id, true)); await a.see([p.id, q.id]);
    const b = createPhotos({ idb }); await b.open(); assert.deepEqual(b.list.map((x) => [x.id, x.pet, x.how, x.pin, x.seen]), [[p.id, 0, 'good', true, true], [q.id, 5, 'nose', false, true]]); assert.equal((await b.read(p.id)).byteLength, 321); assert(!b.fresh);
    await b.remove(p.id); assert.equal(await b.read(p.id), null); assert.equal(idb.S.data.size, 1); await b.clear(); assert.equal(b.count, 0); assert.equal(idb.S.meta.size + idb.S.data.size, 0);
  },
  async '拍到第 61 张，库里还是 60 张，别住的那张在'() {
    const idb = fakeDB(); let t = 1e12; const a = createPhotos({ idb, now: () => t++ }); await a.open(); const first = await a.add(shot()); await a.pin(first.id, true); const second = await a.add(shot()); for (let i = 0; i < 59; i++) await a.add(shot());
    assert.equal(a.count, 60); assert.equal(idb.S.data.size, 60); assert.equal(idb.S.meta.size, 60); assert(a.list.some((p) => p.id === first.id)); assert(!a.list.some((p) => p.id === second.id));
    for (const p of a.list.slice(1, LIMIT.pins)) assert(await a.pin(p.id, true)); assert.equal(await a.pin(a.list.at(-1).id, true), false); assert.equal(a.pins, LIMIT.pins);
  },
  async '浏览器说满了：让出最早的几张再存；实在存不进就先拿在手上'() {
    let t = 1e12; const idb = fakeDB({ full: 1000 }), a = createPhotos({ idb, now: () => t++ }); await a.open(); for (let i = 0; i < 10; i++) await a.add(shot()); assert(a.safe); const p = await a.add(shot()); assert(a.safe); assert.equal(a.count, 6); assert(idb.S.data.has(p.id));
    const z = createPhotos({ idb: fakeDB({ full: 10 }) }); await z.open(); const q = await z.add(shot()); assert(!z.safe); assert.equal((await z.read(q.id)).byteLength, 100); assert.equal(z.count, 1);
  },
  async '不是因为满了才没存进去：一张旧的也不丢，再试一回就好'() {
    for (const oops of ['InvalidStateError', 'UnknownError', 'AbortError', 'late']) {
      let t = 1e12; const idb = fakeDB(), a = createPhotos({ idb, patience: 60, now: () => t++ }); await a.open(); for (let i = 0; i < 20; i++) await a.add(shot()); const ids = a.list.map((p) => p.id);
      idb.X.oops = [oops]; const p = await a.add(shot()); assert.deepEqual(a.list.map((q) => q.id), [...ids, p.id], oops); assert.equal(idb.S.data.size, 21, oops); assert.equal(idb.S.meta.size, 21); assert(a.safe, oops);
      idb.X.oops = Array(9).fill(oops === 'late' ? 'AbortError' : oops); const q = await a.add(shot()); await new Promise((ok) => setTimeout(ok, 10)); assert.equal(a.count, 22); assert.equal(idb.S.data.size, 21); assert(!a.safe); assert(await a.read(q.id)); assert(await a.read(ids[0])); // 一直不行：新的拿在手上，旧的都在
      idb.X.oops = []; const r = await a.add(shot()); assert(a.safe); assert(idb.S.data.has(q.id) && idb.S.data.has(r.id)); assert.equal(idb.S.data.size, 23); // 好了以后补进去
    }
  },
  async '满 60 张时没存进去，最早的那张也不先扔'() { let t = 1e12; const idb = fakeDB(), a = createPhotos({ idb, now: () => t++ }); await a.open(); for (let i = 0; i < 60; i++) await a.add(shot()); const first = a.list[0].id; idb.X.oops = Array(9).fill('UnknownError'); await a.add(shot()); assert(idb.S.data.has(first)); assert(await a.read(first)); idb.X.oops = []; await a.add(shot()); await a.add(shot()); assert.equal(idb.S.data.size, 60); assert.equal(a.count, 60); },
  async '满了，让出几张也还是存不进：让出的原样放回去'() { let t = 1e12; const idb = fakeDB({ full: 1000 }), a = createPhotos({ idb, now: () => t++ }); await a.open(); for (let i = 0; i < 10; i++) await a.add(shot({ buf: buf(100 - i) })); const ids = a.list.map((p) => p.id), p = await a.add(shot({ buf: buf(900) })); assert.deepEqual(a.list.map((q) => q.id), [...ids, p.id]); assert(ids.every((id) => idb.S.data.has(id))); assert.equal((await a.read(p.id)).byteLength, 900); assert(!a.safe); },
  async '玩着玩着库断了：自己接回去，照片还看得见，不说留不住'() {
    for (const how of ['onclose', 'onversionchange', 'close']) { const idb = fakeDB(), a = createPhotos({ idb }); await a.open(); const p = await a.add(shot({ buf: buf(77) })), q = await a.add(shot()); const cut = () => idb.X.db[how]();
      cut(); assert.equal((await a.read(p.id)).byteLength, 77, how); assert(a.safe); cut(); assert(await a.pin(p.id, true)); assert.equal(idb.S.meta.get(p.id).pin, true); cut(); await a.remove(q.id); assert.equal(idb.S.data.size, 1); cut(); const r = await a.add(shot()); assert(idb.S.data.has(r.id)); assert.equal(a.count, 2); assert(a.safe); cut(); await a.clear(); assert.equal(idb.S.data.size, 0); assert.equal(a.count, 0); assert.equal(idb.X.opens, 6); }
    // 接不回去：歇一会儿再试，不来回地试；这中间删掉的，接上以后不回来
    let n = 0; const idb = fakeDB(), a = createPhotos({ idb, rest: 40, changed: () => { n++; } }); await a.open(); const p = await a.add(shot()), q = await a.add(shot()), was = idb.X.opens; idb.X.down = true; idb.X.db.onclose(); n = 0; for (let i = 0; i < 5; i++) assert.equal(await a.read(q.id), null); assert.equal(idb.X.opens, was + 1); assert.equal(n, 1); assert(!a.safe); await a.remove(p.id);
    idb.X.down = false; await new Promise((ok) => setTimeout(ok, 60)); assert(await a.read(q.id)); await new Promise((ok) => setTimeout(ok, 20)); assert(a.safe); assert.deepEqual(a.list.map((x) => x.id), [q.id]); assert.equal(idb.S.data.size, 1);
  },
  '往相机那儿走太久就算了：最多十五秒，相机让出来'() {
    for (const jam of [false, true]) {
      const home = { time: 0, still: true }, S = { lens: {}, by: null, next: 0, open: () => !S.by, hold(p) { S.by = p; return { x: 5, z: 5, h: 0, wall: {} }; } }; home.snapper = S; let asked = 0;
      const p = { home, index: 5, k: 1, c: { x: 0, z: 0 }, *wait(T, f) { for (let t = 0; t < T; t += yield) f?.(t, 0); }, *goTo(x, z, { until }) { asked++; for (let t = 0; t < (jam ? 99 : 1.5); t += yield) if (until()) return true; return false; }, *face() { assert.fail('还没走到就当走到了'); }, release() {} };
      const s = poser.selfie.call(p, 'good'); let r = s.next(); for (; !r.done && home.time < 60; r = s.next(1 / 30)) home.time += 1 / 30; assert(r.done); assert(home.time < PATIENCE + 0.5, `${home.time}`); assert.equal(S.by, null); assert(S.next > home.time); assert(asked <= 2);
    }
  },
  '拍照时眼睛只画眼珠，拍完一样不少'() {
    for (const i of [2, 7, 14, 0]) { const pet = PETS[i] || PETS[1], g = bare(new Rig(pet)), { part, hard, glow } = g.attributes, I = g.index.array, n = g.userData.bare, eye = (k) => [1, 2].includes(part.getX(k)); assert.equal(bare({ headGroup: { children: [{ children: [{ geometry: g }] }] } }), g); assert(n > 0 && n < I.length && n % 3 === 0); assert.equal(g.drawRange.count, Infinity);
      I.forEach((k, j) => { if (j >= n) assert(eye(k) && !hard.getY(k)); else assert(!eye(k) || (hard.getY(k) === 1 && !glow.getX(k))); }); assert.deepEqual([...new Set([...I.slice(0, n)].map((k) => part.getX(k)))].sort(), [1, 2, 3, 4, 5]); }
  },
  async '存不了的浏览器：没有、不许开、一直不回话，照样拍照样看'() {
    for (const idb of [undefined, null, fakeDB({ broken: true }), fakeDB({ mute: true })]) { const a = createPhotos({ idb, patience: 30 }); assert.equal(await a.open(), false); const p = await a.add(shot()); assert(p); assert(!a.safe); assert.equal((await a.read(p.id)).byteLength, 100); assert(await a.pin(p.id, true)); await a.remove(p.id); assert.equal(a.count, 0); assert.equal(await a.read(p.id), null); }
  },
  async '库还没开好就拍了一张，开好以后补进去'() { const idb = fakeDB(), a = createPhotos({ idb }), p = a.add(shot()), o = a.open(); await p; await o; await new Promise((ok) => setTimeout(ok, 20)); assert.equal(a.count, 1); assert.equal(idb.S.data.size, 1); assert(a.safe); },
  async '坏的记录不要，不认识的样子当普通的'() { const idb = fakeDB(), a = createPhotos({ idb }); await a.open(); idb.S.meta.set('x', { id: 3 }); idb.S.meta.set('y', { id: 'y', at: 1, pet: 0, size: 5, how: '怪', name: '糯'.repeat(50) }); const b = createPhotos({ idb }); await b.open(); assert.equal(b.count, 1); assert.equal(b.list[0].how, 'good'); assert.equal(b.list[0].name.length, 12); assert.equal(await b.read('y'), null); },
  async '一天几张就够，第二天接着拍'() { let t = new Date(2026, 11, 20, 12).getTime(); const a = createPhotos({ now: () => t }); await a.open(); for (let i = 0; i < LIMIT.day; i++) { assert(a.room()); await a.add(shot()); t += 6e4; } assert(!a.room()); t += 864e5; assert(a.room()); },
  '相册的入口：拍了第一张才有'() { const s = make({ version: 1, which: 5, here: 47, steps: 15, pats: 47, guide: 99 }); assert.equal(open(s).album, false); arrivals(s); s.photos = () => 1; assert.equal(open(s).album, true); assert.deepEqual(arrivals(s), ['album']); assert.deepEqual(arrivals(s), []); s.photos = () => 0; assert.equal(open(s).album, false); },
  '日记：拍成什么样写什么样，没来的、仓鼠、不认识的不写'() {
    assert.deepEqual(Object.keys(KIND), HOWS); for (const h of HOWS) { const s = make({ version: 1, which: 5, here: 4095, steps: 400, pats: 4095, guide: 99 }); s.event('selfie', { pet: 0, how: h }); const q = s.state.diary.filter((d) => d.id.startsWith('selfie')); assert.equal(q.length, 1, h); assert.equal(q[0].id.split(':')[0], KIND[h]); assert(q[0].text.includes('糯米')); assert.equal(s.state.pets[0].counts.selfie, 1); }
    const s = make({ version: 1, which: 5, here: 4095, steps: 400, pats: 4095, guide: 99 }), n = s.state.diary.length; assert.equal(s.event('selfie', { pet: 9, how: 'good' }), null); s.event('selfie', { pet: 0, how: '__proto__' }); s.event('selfie', { pet: 0 }); assert.equal(s.state.diary.length, n);
  },
  '每种照片都有话说，话里不夸不催'() {
    for (const h of HOWS) { assert(PHOTO_LINES[KIND[h]].length >= 3); assert(PHOTO.took[h].includes('{a}')); if (h !== 'good') assert(PHOTO.how[h]); } for (const [i, q] of Object.entries(m.exports.PHOTO_OWN)) for (const k in q) assert.equal(copy.OWN[i][k], q[k], PETS[i].name);
    const all = [...Object.values(PHOTO_LINES).flat(), ...Object.values(PHOTO.took), ...Object.values(PHOTO.how), ...Object.values(PHOTO).filter((t) => typeof t === 'string')].map((t) => (Array.isArray(t) ? t[1] : t)); for (const t of all) assert(!/！|—|像是|好像|大概|什么都没发生|不是.*而是|温馨|陪伴|美好/.test(t), t); assert(all.filter((t) => /[啦呢哦呀吧]。?$/.test(t)).length < all.length * 0.4);
  },
};
(async () => { for (const [k, f] of Object.entries(T)) { await f(); console.log('ok 相册：' + k); } })().catch((e) => { console.error(e); process.exit(1); });
