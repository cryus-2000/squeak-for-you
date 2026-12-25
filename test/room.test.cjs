// node test/room.test.cjs [名字里的几个字]   鼠多了不挤：木屋一楼加深以后老存档照旧、旧页面也读得了新存档；出厂的摆法和“帮我摆”留得出两只错身的宽度；多挂一个水壶；踩着小木垫每只大鼠都按得到相机
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), { X, nest, screen } = require('./car.test.cjs'), { abs, hypot, max, min } = Math;
const build = (contents) => { const m = new Module('room'); m._compile(require('esbuild').buildSync({ stdin: { contents, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl' } }).outputFiles[0].text, path.join(root, 'room.bundle.cjs')); return m.exports; };
const { readSave, checkLayout, tuck, backup, writeSave, SAVE_KEY, OWN_KEY, GROUND, FURNITURE, DEFAULTS, CATALOG, YARD, planOf, TYPES, B, arrange } = build(`export * from './src/store.js'; export { GROUND, FURNITURE } from './src/sim/goods.js'; export { DEFAULTS, CATALOG } from './src/home/furniture.js'; export { YARD } from './src/home/plans/wood.js'; export { TYPES, planOf } from './src/home/plans/index.js'; export * as B from './src/backup.js'; export { arrange } from './src/ui/arrange.js';`);
const copy = (v) => JSON.parse(JSON.stringify(v)), dice = (s) => { Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// 加深以前那一版的出厂摆法，和它认布置的规矩（store.js 的 checkLayout，线上 e26d1d6）
const WAS = [['house', -5.25, -2.75, 0], ['hammock', 0, -3.25, 0], ['wheel', 4.5, -3.5, 0], ['tunnel', -1.75, 0.75, 1], ['bowl', 3, 1.5, 0], ['bottle', 6.75, 1.75, 3], ['bed', -5.5, 2.75, 1], ['hammock', 6.25, -1.25, 3, 1], ['bed', -6, -0.75, 1, 1], ['box', 6.25, -3.25, 3, 2]].map(([key, x, z, r, lv]) => ({ key, x, z, r, ...(lv && { lv }) }));
const oldRead = (list) => list.filter((p) => p.lv || (abs(p.x) <= 7.5 && abs(p.z) <= 4.75)).map(({ fz, ...p }) => p); // 不认识的字段不留
const has = (L, k) => L.some((p) => p.key === k);
const tests = {
  '一楼加深了两格：后墙、楼梯、楼上都没动，老摆法一件不挪'() {
    assert.deepEqual(YARD, { size: [15, 11.5], mid: 1 }); assert.deepEqual(planOf('wood').LV.slice(0, planOf('wood').base).map((l) => l.rect), [[-7.5, 7.5, -4.75, 6.75], [-7.5, 7.5, -4.75, 0.75], [-0.5, 7.5, -4.75, -0.75]]); assert.deepEqual(planOf('wood').door, { x: 6.5, z: 4.1 });
    const s = readSave({ version: 1, steps: 300, here: 4095, floors: { want: 0, seen: 3 }, layouts: { rats: copy(WAS) } }); assert.deepEqual(s.layouts.rats, WAS); assert.deepEqual(readSave(copy(s)).layouts.rats, WAS); assert.equal(tuck(WAS), WAS); // 没有往前摆的，写出来和从前一个字不差
  },
  async '老摆法进窝：位置、方向都原样，楼梯口通着'() { const M = await X, w = nest(M, { more: { getLayout: () => copy(WAS) } }); assert.deepEqual(w.H.items.filter((f) => !f.fixed).map((f) => ({ key: f.key, x: f.x, z: f.z, r: f.r, ...(f.lv && { lv: f.lv }) })), WAS); assert.equal(w.H.lvs, 3); for (const f of w.H.items) assert(!w.H.problem(f), f.key); w.run(2); assert.deepEqual(w.H.items.map((f) => [f.x, f.z]), WAS.map((f) => [f.x, f.z])); },
  '摆在前面那一截的：存下来再读，一格不差；旧页面读得了，一件不丢'() {
    const L = [...WAS.slice(0, 4), { key: 'bowl', x: 3, z: 6, r: 0 }, { key: 'bottle', x: 6.75, z: 5.5, r: 3 }, { key: 'bed', x: -5.75, z: 5, r: 1, nest: 9 }, ...WAS.slice(7)], s = readSave({ version: 1, steps: 300, here: 4095, floors: { want: 0, seen: 3 }, layouts: { rats: L } }); assert.deepEqual(s.layouts.rats, L);
    const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } }; assert.equal(writeSave(s), true); const raw = JSON.parse(box[SAVE_KEY]), old = oldRead(raw.layouts.rats); assert.deepEqual(s.layouts.rats, L, '写存档不该动正在用的那份');
    assert.equal(old.length, L.length); assert(has(old, 'bowl') && has(old, 'bottle')); for (const p of old.filter((q) => !q.lv)) { const [w, d] = CATALOG[p.key].size, e = (p.r % 2 ? w : d) / 2; assert(p.z + e <= 4.76, p.key + ' 伸到老围栏外头'); assert(!(p.x > 4 && p.z + e > 3.45), p.key + ' 压着楼梯口'); }
    assert.deepEqual(readSave(raw).layouts.rats, L); assert.deepEqual(JSON.parse(box[OWN_KEY]).layouts.rats, raw.layouts.rats); assert.deepEqual(readSave(JSON.parse(backup(s))).layouts.rats, L);
    const t = B.unpack(B.pack(s)); assert(t.ok); assert.deepEqual(t.save.layouts.rats, L); assert(B.EDITION > 1); delete globalThis.localStorage;
    for (const fz of [7, 99, NaN, '6', null, -9]) { const r = checkLayout('rats', [...L.slice(0, 6), { key: 'chew', x: 0, z: 1, r: 0, fz }]).layout; assert(r.every((p) => p.z <= 6.75 && p.z >= -4.75 && !('fz' in p)), String(fz)); } // 乱写的 fz 不害人
  },
  '出厂的几份摆法对得上，每座房子一开始都有两个水壶'() {
    assert.deepEqual(DEFAULTS.rats, GROUND); assert.deepEqual(planOf('wood').kitAt(0), GROUND); for (const t of TYPES) { const n = planOf(t).kitAt(0).filter((p) => p.key === 'bottle'); assert.equal(n.length, 2, t); assert(FURNITURE.bottle.rats >= 2); assert(hypot(n[0].x - n[1].x, n[0].z - n[1].z) > 3, t + ' 两个水壶挤在一处'); }
  },
  async '出厂的摆法：一楼的楼梯口、粮碗、水壶、软垫、吊床、圆窝边上都过得下两只'() {
    const M = await X, bad = []; // 花房的坡道脚夹在香草台和翻土床中间，后墙那个水壶挨着吊床一头（挪到去坡道的窄路边上试过，让来让去的反倒多），树屋的圆窝三面贴着树根，都是房子自带的，挪不开
    const own = { green: ['口', 'hammock'], tree: ['bed'] }; for (const type of TYPES) { const w = nest(M, { type }); for (const [f] of w.H.cramped(0)) { const k = f?.key || '口'; if (!own[type]?.includes(k)) bad.push(type + ' ' + k); } } assert.deepEqual(bad, []);
    const w = nest(M, {}); assert(w.H.cramped(1).every(([f]) => f), '二楼的口子挤');
  },
  async '“帮我摆”：比从前宽松，粮水都在，一件不丢；不点它就一件不挪'() {
    const M = await X; let sum = 0; for (let seed = 1; seed <= 6; seed++) {
      const w = nest(M, { seed }), { H } = w; dice(seed); for (const k of ['house', 'box', 'rug', 'stone', 'tunnel', 'hammock']) H.autoPlace(k, null, 0); const n = H.items.length; assert(n >= 13, String(n)); const was = H.items.map((f) => [f.x, f.z, f.r]); w.run(1); assert.deepEqual(H.items.map((f) => [f.x, f.z, f.r]), was);
      const r = arrange(H, { lv: 0 }); assert(r && !r.out.length); assert.equal(H.items.length, n); for (const f of H.on(0)) assert(!H.problem(f) && !H.blocks(f), f.key); assert(H.doorFree()); sum += H.cramped(0).reduce((q, p) => q + p[1], 0);
    } assert(sum / 6 < 4.5, '平均还差 ' + sum / 6 + ' 处'); console.log('     一楼 13 件上下，平均还差 ' + (sum / 6).toFixed(1) + ' 处（从前的规矩同样这几局是 6.7 处）');
  },
  async '一起去坡道口的，后头的不催前头的；要过的那只不过了，让路的马上就收'() {
    const M = await X, w = nest(M, { type: 'tree' }), { H } = w, S = H.links.find((l) => l.from === 0).up[0], [a, b] = H.pets; w.run(1); for (const p of H.pets) p.evict(0); a.put(S.x - 1.3, S.z - 0.6, 1, 0); b.put(S.x - 3.4, S.z - 1.2, 1, 0); const lane = b.laneTo(S).lane; for (const p of [a, b]) Object.assign(p, { giving: null, yielding: false, gave: 0, heading: null, setOut: 1 }); Object.defineProperty(a, 'polite', { get: () => true });
    a.bound = b.bound = 1; b.plead(a, S, lane, true); assert.equal(a.giving, null, '前头的被催着让开了'); a.bound = 2; b.plead(a, S, lane, true); assert(a.giving, '不同路的还是请它让一让'); a.giving = null;
    a.refuge = () => null; const g = a.stepAside(lane, b); g.next(); b.bound = null; let n = 0; while (!g.next(1 / 30).done && n < 400) n++; assert(n < 60, '人都走了还在让 ' + n + ' 帧');
  },
  async '树屋的高台窄：脸对脸又没处躲的时候，窄一点的地方也肯站，错得开；添的家具不往口子跟前放'() {
    const M = await X, w = nest(M, { type: 'tree' }), { H } = w, [a, b] = H.pets, S = H.links.find((l) => l.from === 2).up[0]; w.run(1); for (const p of H.pets) if (p.lv === 2) p.evict(0); dice(5); let tight = 0, found = 0;
    for (let i = 0; i < 400; i++) { /* 试的回数要够多：只看十来回，碰巧就差出三成去 */ const at = () => { for (;;) { const x = -7 + 4.5 * Math.random(), z = -5 + 4 * Math.random(); if (H.navs[2].clearance(x, z) > 0.5) return [x, z]; } }; a.put(...at(), 6 * Math.random(), 2); b.put(...at(), 6 * Math.random(), 2); if (hypot(a.c.x - b.c.x, a.c.z - b.c.z) < 1.2) continue; const lane = a.laneTo(S)?.lane; if (!lane) continue;
      if (b.refuge(lane, a)) continue; tight++; const q = b.refuge(lane, a, b.c, true); if (!q) continue; found++; assert(b.nav.clearance(q.x, q.z) >= b.r); assert(lane.every((p) => hypot(p.x - q.x, p.z - q.z) > a.r + b.r)); }
    console.log('     没处躲 ' + tight + ' 回，放宽以后躲开 ' + found + ' 回'); assert(tight > 25 && found > tight * 0.3, tight + ' ' + found);
    for (const type of TYPES) { const { H } = nest(M, { type }), E = H.ends(0); for (const k of ['rug', 'stone', 'chew']) { const f = H.autoPlace(k, null, 0); if (!f) continue; const s = H.footprint(f), d = min(...E.map((e) => hypot(max(0, abs(e.x - f.x) - s.w), max(0, abs(e.z - f.z) - s.d)))); assert(d > 2 * H.girth(), `${type} ${k} 离口子只有 ${d.toFixed(2)}`); } }
  },
  async '每只大鼠都踩得上小木垫、按得到相机；矮围栏的那几家不用垫'() {
    const M = await X; for (const type of ['wood', 'green']) for (let i = 0; i < 9; i++) {
      const shots = [], w = nest(M, { type, seed: 3 + i, folk: [i], more: { snap() {}, mayShoot: () => true } }), { H } = w, S = H.snapper, p = H.pets[0], id = type + ' ' + p.pet.name; S.expose = () => { if (S.due) { S.took = S.due.how; S.due = null; shots.push(S.took); } }; H.car.next = S.next = 1e9; w.run(2); assert(S.step, id + ' 没有垫的'); S.next = 0; assert(S.reach(p), id + ' 够不着');
      let up = 0, on = 0, btn = 9, sunk = 0, seen = false; const D = S.step, over = (f) => abs(f.at.x - D.x) < D.w && abs(f.at.z - D.z) < D.d;
      for (let n = 0; n < 3 && !shots.length; n++) { S.next = 1e9; if (!w.run(60, () => !p.lv && p.free)) { p.evict(0); w.run(1); } /* 在楼上、在睡觉的先等它下来 */ S.next = 0; p.interrupt(p.selfie('good'), 'selfie'); seen = false; w.run(50, () => { const g = p.lean; if (g) { seen = true; for (const f of p.rig.feet.slice(0, 2)) { if (g.u >= 5) { up++; if (over(f) && abs(f.at.y - p.y0 - D.h) < 0.05) on++; } if (over(f)) sunk = max(sunk, p.y0 + D.h - f.at.y); } } if (S.pressTo) { const b = S.button(S.press), a = p.rig.feet[3].world; btn = min(btn, hypot(a.x - b.x, a.y - b.y, a.z - b.z)); } return seen && !p.lean && S.by !== p; }); }
      assert.deepEqual(shots, ['good'], id + ' 没拍成'); assert(on / up > 0.8, `${id} 后脚只有 ${(on / up).toFixed(2)} 的时候踩在木垫上`); assert(btn < 0.05, `${id} 爪子离按钮 ${btn.toFixed(3)}`); assert(sunk < 0.05, `${id} 后脚陷进木头 ${sunk.toFixed(3)}`); w.run(3); assert(abs(p.c.y - p.y0) < 0.02 || p.lv || p.link || p.inside || p.busy, id + ' 下来以后还浮着'); assert(!p.perch || p.lean, id); H.dispose();
    }
    for (const type of ['wood', 'green']) { const { H } = nest(M, { type, more: { snap() {}, mayShoot: () => true } }), S = H.snapper; H.frame(1 / 30); S.settle(); const D = S.step, at = S.at; assert(D, type); for (let n = 0; n < 3; n++) { S.settle(); assert.equal(S.at, at, type + ' 相机自己换了地方'); assert(S.step); }
      for (const p of H.links.find((l) => l.from === 0).up) if (p.y < 0.6) assert(hypot(max(0, abs(p.x - D.x) - D.w), max(0, abs(p.z - D.z) - D.d)) > H.girth(), type + ' 木垫挡在坡道口'); for (const f of H.on(0)) assert(!(abs(f.x - D.x) < D.w && abs(f.z - D.z) < D.d), type + ' 木垫压着 ' + f.key); }
    for (const type of ['book', 'tree', 'van']) { const w = nest(M, { type, more: { snap() {}, mayShoot: () => true } }); w.run(2); assert(!w.H.snapper.step); for (const p of w.H.pets) assert(w.H.snapper.reach(p), type + p.pet.name); }
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [n, f] of Object.entries(tests)) { if (only && !n.includes(only)) continue; screen(1440, 900); const t = Date.now(); try { await f(); console.log('ok   ' + n + ' ' + (((Date.now() - t) / 1000) | 0) + 's'); } catch (e) { bad++; console.log('FAIL', n, '\n', (e.stack || String(e)).slice(0, 1500)); } } console.log(bad ? `${bad} 项没过` : '全部通过'); process.exit(bad ? 1 : 0); })();
