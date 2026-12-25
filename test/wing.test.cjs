// node test/wing.test.cjs [名字里的几个字]   侧屋（木屋左边的阳光房）：什么时候能搭、不影响换房子；存档拆开合上；走得进去、尾巴不穿玻璃、收起再搭回来都在老地方；按钮和键盘有第五枚
const assert = require('assert'), path = require('path'), fs = require('fs'), { X, nest, dice, screen, SCREENS } = require('./car.test.cjs'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export { apart, joined, readWings } from './src/sim/wings.js'; export { planOf, TYPES } from './src/home/plans/index.js'; export { shell } from './src/home/decks.js'; export * as here from './src/home/here.js'; export { FURNITURE } from './src/sim/goods.js'; export { cast as ray } from './src/home/shape.js'; export { ICONS } from './src/icons.js'; export * as store from './src/store.js'; export { createSim } from './src/sim/sim.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl', '.mp3': 'dataurl' } }).outputFiles[0].text;
const m = new Module('wing'); m._compile(code, path.join(root, 'wing.bundle.cjs')); const { apart, joined, planOf, TYPES, ICONS, store, createSim, shell, ray, here, FURNITURE } = m.exports, { readSave } = store;
const P = planOf('wood'), W = P.wing, T0 = new Date(2026, 2, 2, 9).getTime(), RATS = [0, 1, 2, 3, 5, 9, 4, 6, 10, 7, 8, 11];
const make = (raw) => { let t = T0; const said = [], sim = createSim({ save: readSave(raw), now: () => t, random: () => 0.5, onNotice: (s) => said.push(s), around: () => null, onPage() {} }); return { sim, said, go(sec) { for (let i = 0; i < sec; i += 2) { t += 2000; sim.tick(2); } } }; };
const old = (n, seen, more = {}) => ({ version: 1, guide: 99, steps: 200, here: RATS.slice(0, n).reduce((a, i) => a | (1 << i), 0), pats: 4095, floors: { want: 0, seen }, goals: { ok: seen, done: 9 }, ...more });

const tests = {
  '侧屋排在楼后头：不当阁楼，楼数、换房子的几层都不算它'() {
    assert.equal(P.base, 3); assert.equal(W, 3); assert.equal(P.most, 4); assert.equal(P.up(4), 3); assert(!P.loft(W)); assert.deepEqual(P.beside(W), [0]); assert.equal(P.LV[W].y, P.LV[0].y);
    const l = P.links.find((q) => q.to === W); assert.equal(l.from, 0); assert(l.line.every((q) => Math.abs(q[1] - l.line[0][1]) < 0.05), '门是平的'); for (const t of TYPES) { const q = planOf(t); assert(q.wing === null ? q.most === q.base : q.wing === q.base, t); }
  },
  '不因为鼠数自动送：三层搭好、九只都在，等多久都还是三层；没搭侧屋一样能换房子'() {
    const w = make(old(12, 3)); w.go(1200); const F = w.sim.floors(); assert.equal(F.built, 3); assert.equal(F.open, 3); assert(!F.due); const H = make(old(12, 3)).sim, side = make({ ...old(12, 3), wings: { wood: { from: 0, ok: true, said: 2, seen: true, items: [] } } }).sim;
    assert.equal(side.floors().built, 4); for (const s of [H, side]) { assert(s.moveTo('book').ok, '三层就能搬'); assert.equal(s.floors().built <= planOf('book').base, true); assert(s.moveTo('wood').ok); } assert.equal(H.floors().built, 3); assert.equal(side.floors().built, 4, '搬走再回来，侧屋还在'); assert(!make(old(8, 2)).sim.moveTo('book').ok);
  },
  '再做完 6 件小事、7 只熟了才备齐；小事从搭好三楼以后数起；开工才搭，不花瓜子'() {
    const w = make(old(12, 3, { seeds: 50 })), s = w.sim, rats = s.residents('rats'); assert.equal(rats.length, 9); rats.forEach((i, k) => { s.state.pets[i].xp = k < 6 ? 400 : 0; }); let g = s.goal(); assert(g.wing); assert.deepEqual(g.conds.map((c) => [c.key, c.have, c.need]), [['more', 0, 6], ['close', 6, 7]]); assert(g.conds.every((c) => c.tip && c.verb && !/undefined|[{}]/.test(c.text + c.tip))); assert(!s.startFloor());
    s.state.goals.done += 6; g = s.goal(); assert(g.conds[0].done && !g.ready); s.state.pets[rats[7]].xp = 400; const seeds = s.state.seeds; g = s.goal(); assert(g.ready, JSON.stringify(g.conds)); assert(!s.floors().due); assert(s.startFloor()); assert(s.floors().due); assert.equal(s.goal().building, true); const r = s.raise(); assert.equal(r.shown, 4); assert(/阳光房/.test(r.text)); assert.equal(s.state.seeds, seeds); assert.equal(s.goal(), null);
    assert(s.layout('rats') === null || s.layout('rats').filter((p) => p.lv === W).length === 2, '搭好就带一盏小夜灯、一盆花');
  },
  '收起来家具不丢，搭回来原样；楼还没收、侧屋先收'() {
    const w = make({ ...old(9, 3), layouts: { rats: [{ key: 'bowl', x: 3, z: 1.5, r: 0 }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }] }, wings: { wood: { from: 0, ok: true, said: 2, seen: true, items: [{ key: 'flower', x: -8.5, z: 4, r: 0, lv: 3 }] } } }), s = w.sim; assert.equal(s.floors().shown, 4); const was = JSON.stringify(s.state.layouts.rats); s.fold(3); assert.equal(s.floors().shown, 3); assert.equal(s.floors().stowed, 1); assert(!s.layout('rats').some((p) => p.lv === W)); const again = make(apart(JSON.parse(JSON.stringify(s.state)))).sim; assert.equal(again.floors().shown, 3); assert.equal(again.floors().stowed, 1); again.fold(4); assert.equal(JSON.stringify(again.state.layouts.rats), was);
  },
  '存档：写出去的老地方只有楼，上一版认得；读回来一样；上一版改过楼里的摆设，侧屋的还在'() {
    const s = make({ ...old(9, 3), layouts: { rats: [{ key: 'bowl', x: 3, z: 1.5, r: 0 }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }] }, wings: { wood: { from: 4, ok: true, said: 2, seen: true, items: [{ key: 'flower', x: -8.5, z: 4, r: 0, lv: 3 }] } } }).sim.state, out = apart(JSON.parse(JSON.stringify(s)));
    assert.equal(s.floors.seen, 4); assert.equal(out.floors.seen, 3); assert(out.layouts.rats.every((p) => (p.lv || 0) < 3)); assert.equal(out.wings.wood.items.length, 1); assert.deepEqual(joined(JSON.parse(JSON.stringify(out))).layouts.rats, s.layouts.rats); assert.equal(readSave(out).floors.seen, 4);
    const touched = JSON.parse(JSON.stringify(out)); touched.layouts.rats[0].x = 1; const back = readSave(touched); assert.equal(back.layouts.rats[0].x, 1); assert(back.layouts.rats.some((p) => p.key === 'flower' && p.lv === 3)); assert.deepEqual(readSave({ ...out, wings: { ...out.wings, igloo: { ok: true, odd: 1 } } }).wings.igloo, { ok: true, odd: 1 }, '不认识的房子原样留着');
    assert.equal(readSave(old(9, 3)).floors.seen, 3); assert.doesNotThrow(() => readSave({ ...old(9, 3), wings: 7 })); assert.doesNotThrow(() => readSave({ ...old(9, 3), wings: { wood: { items: 'x', seen: 'y', marks: 3 } } }));
  },
  '第五枚按钮、第五个键、搬过去的图标都在；铺地的东西不自带'() {
    const ui = fs.readFileSync(path.join(root, 'src/ui/homeview.js'), 'utf8'), mk = fs.readFileSync(path.join(root, 'src/ui/markup.js'), 'utf8'); assert(/'1', '2', '3', '4', '5'/.test(ui)); assert(/\[\.\.\.LV, \{ name: '' \}, \{ name: '' \}\]/.test(mk)); assert(ICONS.aside); assert.equal(Math.max(...TYPES.map((t) => planOf(t).most)) <= 5, true);
    assert(!P.kitAt(P.stages.length - 1).some((p) => p.lv === W && p.key === 'rug'));
  },
  async '各处都走得到、有人去：一开门就有鼠进来，躺垫子、闻花、趴窗；尾巴不穿玻璃和墙'() {
    const M = await X; let inside = 0, bask = 0, smell = 0, pts = 0, bad = 0, far = 0, crossed = 0; const what = [];
    for (const seed of [3, 4, 5]) {
      const w = nest(M, { seed, more: { getFloors: () => 4 } }), { H } = w; assert.equal(H.lvs, 4); assert(H.annex); const S = shell(P, 4), [x0, x1, z0, z1] = P.LV[W].rect, was = H.pets.map((p) => p.lv);
      w.run(150, () => { H.pets.forEach((p, i) => { assert([p.c.x, p.c.y, p.c.z, p.h].every(Number.isFinite)); if (p.lv !== was[i]) { if (p.lv === W || was[i] === W) crossed++; was[i] = p.lv; } if (p.lv !== W) return; inside++; if (p.doing === 'bask') bask++; if (/闻|窗|外头|外面/.test(p.status)) smell++;
        if (!p.link) far = Math.max(far, x0 - p.c.x, p.c.x - x1, z0 - p.c.z, p.c.z - z1);
        const V = p.rig.tailPts; for (let j = 1; j < V.length; j++) { pts++; if (ray(S, V[j - 1].x, V[j - 1].y, V[j - 1].z, V[j].x - V[j - 1].x, V[j].y - V[j - 1].y, V[j].z - V[j - 1].z)) { bad++; if (what.length < 4) what.push([p.pet.name, p.status, V[j].toArray().map((v) => v.toFixed(2))].join(' ')); } } }); });
    }
    assert(crossed >= 6, `进出 ${crossed} 回`); assert(inside > 1500, `待了 ${inside}`); assert(bask > 60, `晒太阳 ${bask}`); assert(smell > 30, `闻花、看外面 ${smell}`); assert(pts > 1e4); assert(bad / pts < 0.0005, `尾巴穿了 ${bad}/${pts} ${what}`); assert(far < 0.3, `站到外头 ${far}`);
  },
  async '桌上的东西都让开它：本子、篮子、礼盒、木架、小车和它开出去的路、小相机，每种屏幕'() {
    const M = await X, { rectDistance } = M; for (const L of Object.values(SCREENS)) for (const s of L) {
      screen(...s); const w = nest(M, { seed: 8, more: { getFloors: () => 4, snap() {}, mayShoot: () => true } }), { H } = w, id = s.join('x'), [x0, x1, z0, z1] = P.LV[W].rect, off = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); w.run(3); assert.equal(H.lvs, 4);
      const all = H.desk.items.map((q) => [q.key, q.x, q.z, q.r, (q.size[0] * q.s), (q.size[2] * q.s)]); if (H.pantry.key) all.push(['木架', H.pantry.root.position.x, H.pantry.root.position.z, H.pantry.root.rotation.y, (M.SIZE[0] / 2) * H.pantry.k, (M.SIZE[2] / 2) * H.pantry.k]);
      for (const [k, x, z, a, ww, d] of all) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const c = Math.cos(a), n = Math.sin(a), g = off(x + i * ww * c + j * d * n, z - i * ww * n + j * d * c); assert(g > 0.05, `${id} ${k} 压着侧屋 ${g}`); }
      for (const [i, A] of all.entries()) for (const B of all.slice(i + 1)) assert(rectDistance({ x: B[1], z: B[2], a: B[3], w: B[4], d: B[5] }, A[1], A[2]) > 0, `${id} ${A[0]} ${B[0]}`);
      assert(off(H.car.pos.x, H.car.pos.z) > 0.9, id + ' 小车停进侧屋'); assert(off(H.snapper.lens.x, H.snapper.lens.z) > 0.1, id); assert(off(H.car.yard.dish.x, H.car.yard.dish.z) > 0.3, id);
      let near = 9, on = 0; for (const p of H.pets) Object.assign(p.need, { energy: 0.9 }); let d = null; w.run(60, () => (d = H.pets.find((p) => H.car.can(p, true)))); if (d) d = H.car.call(d); if (d) w.run(60, () => { if (!H.car.rider?.outing?.on) return on > 60; on++; near = Math.min(near, off(H.car.pos.x, H.car.pos.z)); }); assert(on > 60, id + ' 没开出去'); assert(near > 0.6, `${id} 小车蹭着侧屋 ${near}`);
    } screen(1440, 900);
  },
  async '关灯以后收着、搭着都不出错；窝里正有鼠也收得起来，都回到一楼'() {
    const M = await X, w = nest(M, { seed: 6, more: { getFloors: () => 4 } }), { H } = w; assert(w.run(120, () => H.pets.some((p) => p.lv === W && !p.link))); H.setFloors(3, { now: true }); w.run(8); assert.equal(H.lvs, 3); assert(!H.annex); assert(H.pets.every((p) => p.lv < 3)); H.setFloors(4, { now: true }); w.run(4); assert.equal(H.lvs, 4); assert(H.annex); H.tuckIn(true); w.run(12); H.wakeUp(); w.run(3); for (const p of H.pets) assert([p.c.x, p.c.y, p.c.z].every(Number.isFinite)); dice(1);
  },
  '侧屋没搭，楼收起来以后“都搭起来”真搭得回来；侧屋搭了也一样。五座房子都查'() {
    for (const t of TYPES) for (const side of [false, true]) {
      const Q = planOf(t), raw = { ...old(12, 3), house: t, houses: t === 'wood' ? {} : { [t]: { floors: { want: 0, seen: Q.base } } } }; if (side) raw.wings = { [t]: { from: 0, ok: true, said: 2, seen: true, items: [] } };
      const { sim } = make(raw), full = sim.floors().shown, id = `${t} ${side ? '有' : '没'}侧屋`; assert.equal(sim.state.house, t, id); assert.equal(sim.floors().built, side ? Q.most : Q.base, id);
      for (let n = 1; n < full; n++) { assert(sim.fold(n), id); const now = sim.floors().shown; assert(now < full || Q.snap(n) >= full, `${id} 收到 ${n}，还剩 ${now}`); assert(sim.unfold(), id); assert.equal(sim.floors().shown, full, `${id} 从 ${n} 层搭不回来`); }
    }
  },
  '选中一件，下一行装得下：转一下、收起来，加上能去的地方不超过四格；侧屋去得了也回得来'() {
    let three = 0; for (const t of TYPES) { here.settle(t); const Q = planOf(t); for (let lvs = 1; lvs <= Q.most; lvs++) for (let lv = 0; lv < lvs; lv++) for (const key of Object.keys(FURNITURE)) if (Q.allowed(key, lv)) {
      const L = here.ways(key, lv, lvs), id = [t, lvs, lv, key].join(' '); assert(L.length <= 2, id + ' 多了：' + L.map((q) => q[0])); assert.equal(new Set(L.map((q) => q[0])).size, L.length); for (const [, to, text] of L) assert(to !== lv && to >= 0 && to < lvs && Q.allowed(key, to) && text, id);
      const by = Q.beside(Q.wing)[0]; if (lvs === Q.most && lv === by && Q.allowed(key, Q.wing)) { assert(L.some((q) => q[0] === 'aside'), id); if (by > 0 && Q.allowed(key, by - 1) && Q.allowed(key, by + 1)) three++; } if (lv === Q.wing && Q.allowed(key, by)) assert.equal(L[0][1], by, id);
    } } here.settle('wood'); assert(three > 0, '没查到三处都能去的，白查了');
  },
};
(async () => { let n = 0; for (const [k, f] of Object.entries(tests)) { if (process.argv[2] && !k.includes(process.argv[2])) continue; try { await f(); n++; console.log('ok', k); } catch (e) { console.log('NOT OK', k, '\n', (e.stack || e).slice(0, 900)); process.exitCode = 1; } } console.log(n + ' passed'); })();
