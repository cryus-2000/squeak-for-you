// node test/wing-gv.test.cjs [名字里的几个字]   玻璃花房右边的小花房、露营车左边的小帐篷：目标和存档跟木屋的阳光房走一条路；走得进去、有人去、尾巴不穿玻璃和帆布；桌上的东西都让开；自带的摆设站得住；话里说的是自己家的东西
const assert = require('assert'), path = require('path'), { X, nest, dice, screen, SCREENS } = require('./car.test.cjs'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export { apart, joined } from './src/sim/wings.js'; export { planOf } from './src/home/plans/index.js'; export { checkHouse } from './src/sim/houses.js'; export { shell } from './src/home/decks.js'; export { cast as ray } from './src/home/shape.js'; export { BUILT } from './src/home/furniture.js'; export { bow, WING as G } from './src/home/plans/green.js'; export { cloth, WING as V } from './src/home/plans/van.js'; export * as store from './src/store.js'; export { createSim } from './src/sim/sim.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl', '.mp3': 'dataurl' } }).outputFiles[0].text;
const m = new Module('winggv'); m._compile(code, path.join(root, 'winggv.bundle.cjs')); const { apart, joined, planOf, checkHouse, shell, ray, BUILT, bow, G, cloth, V, store, createSim } = m.exports, { readSave } = store;
const TYPES = ['green', 'van'], T0 = new Date(2026, 2, 2, 9).getTime(), RATS = [0, 1, 2, 3, 5, 9, 4, 6, 10, 7, 8, 11], NAME = { green: '小花房', van: '小帐篷' };
const make = (raw) => { let t = T0; const said = [], sim = createSim({ save: readSave(raw), now: () => t, random: () => 0.5, onNotice: (s) => said.push(s), around: () => null, onPage() {} }); return { sim, said, go(sec) { for (let i = 0; i < sec; i += 2) { t += 2000; sim.tick(2); } } }; };
const old = (type, n, seen, more = {}) => ({ version: 1, guide: 99, steps: 200, here: RATS.slice(0, n).reduce((a, i) => a | (1 << i), 0), pats: 4095, floors: { want: 0, seen: 3 }, goals: { ok: 3, done: 9 }, house: type, houses: { [type]: { layout: null, floors: { want: 0, seen } } }, ...more });
const each = async (f) => { for (const t of TYPES) try { await f(t, planOf(t), planOf(t).wing); } catch (e) { e.message = `${t}：${e.message}`; e.stack = `${t} ${e.stack}`; throw e; } };

const tests = {
  async '侧屋排在楼后头，和底层一样平，只跟底层挨着'() {
    await each((t, P, W) => { assert.equal(W, P.base); assert.equal(P.most, W + 1); assert.equal(P.floors[W].name, NAME[t]); assert.deepEqual(P.beside(W), [0]); assert.equal(P.LV[W].y, P.LV[0].y); const l = P.links.find((q) => q.to === W); assert.equal(l.from, 0); assert(l.line.every((q) => Math.abs(q[1] - l.line[0][1]) < 0.05), '门是平的'); });
  },
  async '楼没盖满不提；盖满了再凑两样、点过开工才搭；搭好自带两样摆设，都合规矩'() {
    await each((t, P, W) => {
      const w = make(old(t, 12, W)), s = w.sim, rats = s.residents('rats'); assert.equal(s.floors().built, W); assert(!s.floors().due); rats.forEach((i, k) => { s.state.pets[i].xp = k < 6 ? 400 : 0; }); let g = s.goal(); assert(g?.wing, JSON.stringify(g)); assert.deepEqual(g.conds.map((c) => c.key), ['more', 'close']); assert(!g.ready); assert(!s.startFloor());
      s.state.goals.done += 6; s.state.pets[rats[7]].xp = 400; g = s.goal(); assert(g.ready, JSON.stringify(g.conds)); const seeds = s.state.seeds; assert(s.startFloor()); assert(s.floors().due); const r = s.raise(); assert.equal(r.shown, W + 1); assert(r.text.includes(NAME[t]), r.text); assert.equal(s.state.seeds, seeds); assert.equal(s.goal(), null);
      const L = [...P.kits.flat()].filter((p) => p.lv === W); assert.equal(L.length, 2); const all = P.kitAt(P.stages.length - 1), { layout, saved } = checkHouse(t, all); assert.equal(saved.length, 0, JSON.stringify(saved)); assert.equal(layout.filter((p) => p.lv === W).length, 2);
    });
  },
  async '收起来家具不丢，搭回来原样；存档拆开合上一样，上一版读到的只有楼'() {
    await each((t, P, W) => {
      const lay = P.kitAt(P.stages.length - 1), s = make(old(t, 12, W, { houses: { [t]: { layout: lay.filter((p) => (p.lv || 0) < W), floors: { want: 0, seen: W } } }, wings: { [t]: { from: 0, ok: true, said: 2, seen: true, items: lay.filter((p) => p.lv === W) } } })).sim; assert.equal(s.floors().shown, W + 1);
      const was = JSON.stringify(s.state.houses[t].layout), out = apart(JSON.parse(JSON.stringify(s.state))); assert.equal(out.houses[t].floors.seen, W); assert(out.houses[t].layout.every((p) => (p.lv || 0) < W)); assert.equal(out.wings[t].items.length, 2); assert.equal(JSON.stringify(joined(JSON.parse(JSON.stringify(out))).houses[t].layout), was);
      s.fold(W); assert.equal(s.floors().shown, W); assert(!s.layout('rats').some((p) => p.lv === W)); const again = make(apart(JSON.parse(JSON.stringify(s.state)))).sim; assert.equal(again.floors().shown, W); again.fold(W + 1); assert.equal(JSON.stringify(again.state.houses[t].layout), was);
      assert.equal(readSave(old(t, 9, W)).houses[t].floors.seen, W, '没侧屋的老存档不会多出来');
    });
  },
  '四件自带的东西站的地方跟阳光房那两件一样；顶够高，鼠站起来碰不着'() {
    for (const [a, b] of [['lily', 'planter'], ['posy', 'planter'], ['leafpad', 'sunpad'], ['bedroll', 'sunpad']]) { assert.deepEqual(BUILT[a].solids, BUILT[b].solids); assert.deepEqual(BUILT[a].spots.map((s) => [s.from, s.seats]), BUILT[b].spots.map((s) => [s.from, s.seats])); assert.notEqual(BUILT[a].name, BUILT[b].name); }
    for (let x = G.x[0] + 0.6; x < G.x[1] - 0.6; x += 0.2) assert(G.spring + bow(x) > 2.3, `小花房 x ${x}`); for (let z = V.z[0] + 0.6; z < V.z[1]; z += 0.2) assert(cloth(z) > 2.1, `帐篷 z ${z} 高 ${cloth(z)}`);
  },
  async '有鼠进来，躺垫子、闻花；说的是自己家的东西；尾巴不穿玻璃和帆布；没有谁走到外头'() {
    const M = await X; await each((t, P, W) => {
      let inside = 0, bask = 0, smell = 0, pts = 0, bad = 0, far = 0, crossed = 0; const what = [], say = new Set();
      for (const seed of [3, 4, 5, 6, 7, 8]) {
        const w = nest(M, { type: t, seed, more: { getFloors: () => W + 1 } }), { H } = w; assert.equal(H.lvs, W + 1); assert(H.annex); const S = shell(P, W + 1), [x0, x1, z0, z1] = P.LV[W].rect, was = H.pets.map((p) => p.lv);
        w.run(170, () => { H.pets.forEach((p, i) => { assert([p.c.x, p.c.y, p.c.z, p.h].every(Number.isFinite)); if (p.lv !== was[i]) { if (p.lv === W || was[i] === W) crossed++; was[i] = p.lv; } if (p.lv !== W) return; inside++; say.add(p.status); if (p.doing === 'bask') bask++; if (/睡莲|野花/.test(p.status)) smell++;
          if (!p.link) far = Math.max(far, x0 - p.c.x, p.c.x - x1, z0 - p.c.z, p.c.z - z1); const V = p.rig.tailPts; for (let j = 1; j < V.length; j++) { pts++; if (ray(S, V[j - 1].x, V[j - 1].y, V[j - 1].z, V[j].x - V[j - 1].x, V[j].y - V[j - 1].y, V[j].z - V[j - 1].z)) { bad++; if (what.length < 4) what.push([p.pet.name, p.status, V[j].toArray().map((v) => v.toFixed(2))].join(' ')); } } }); });
      }
      const words = [...say].join(' '); if (t === 'van') assert(!/软垫|窗/.test(words), words); assert(crossed >= 6, `进出 ${crossed} 回`); assert(inside > 1500, `待了 ${inside}`); assert(bask > 60, `躺着 ${bask}`); assert(smell > 30, `闻花 ${smell}`); assert(pts > 1e4); assert(bad / pts < 0.0005, `尾巴穿了 ${bad}/${pts} ${what}`); assert(far < 0.3, `站到外头 ${far}`);
    });
  },
  async '桌上的东西都让开它：本子、篮子、礼盒、木架、小车和它开出去的路、小相机，每种屏幕'() {
    const M = await X, { rectDistance } = M; await each((t, P, W) => { for (const L of Object.values(SCREENS)) for (const s of L) {
      screen(...s); const w = nest(M, { type: t, seed: 8, more: { getFloors: () => W + 1, snap() {}, mayShoot: () => true } }), { H } = w, id = s.join('x'), [x0, x1, z0, z1] = P.LV[W].rect, off = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); w.run(3); assert.equal(H.lvs, W + 1);
      const all = H.desk.items.map((q) => [q.key, q.x, q.z, q.r, q.size[0] * q.s, q.size[2] * q.s]); if (H.pantry.key) all.push(['木架', H.pantry.root.position.x, H.pantry.root.position.z, H.pantry.root.rotation.y, (M.SIZE[0] / 2) * H.pantry.k, (M.SIZE[2] / 2) * H.pantry.k]);
      for (const [k, x, z, a, ww, d] of all) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const c = Math.cos(a), n = Math.sin(a), g = off(x + i * ww * c + j * d * n, z - i * ww * n + j * d * c); assert(g > 0.05, `${id} ${k} 压着侧屋 ${g}`); }
      for (const [i, A] of all.entries()) for (const B of all.slice(i + 1)) assert(rectDistance({ x: B[1], z: B[2], a: B[3], w: B[4], d: B[5] }, A[1], A[2]) > 0, `${id} ${A[0]} ${B[0]}`);
      assert(off(H.car.pos.x, H.car.pos.z) > 0.9, id + ' 小车停进侧屋'); assert(off(H.snapper.lens.x, H.snapper.lens.z) > 0.1, id + ' 相机'); assert(off(H.car.yard.dish.x, H.car.yard.dish.z) > 0.3, id + ' 小碟');
      let near = 9, on = 0; for (let k = 0; k < 4 && on <= 60; k++) { /* 叫了不一定来，半路上可能让别的事绊住：多叫几回 */ for (const p of H.pets) Object.assign(p.need, { energy: 0.9 }); let d = null; w.run(60, () => (d = H.pets.find((p) => H.car.can(p, true)))); if (d) d = H.car.call(d); if (d) w.run(60, () => { if (!H.car.rider?.outing?.on) return on > 60; on++; near = Math.min(near, off(H.car.pos.x, H.car.pos.z)); }); } assert(on > 60, id + ' 没开出去'); assert(near > 0.6, `${id} 小车蹭着侧屋 ${near}`);
    } }); screen(1440, 900);
  },
  async '过场里侧屋落下来，原来摆在那儿的本子、礼盒先收起来，演完摆到新地方'() {
    const M = await X; screen(1440, 900); await each((t, P, W) => { let n = W; const { H, run } = nest(M, { type: t, seed: 9, more: { getFloors: () => n } }), [x0, x1, z0, z1] = P.LV[W].rect, bad = () => H.desk.root.visible && H.desk.items.some((q) => H.desk.ring(q).some(([x, z]) => x > x0 - 0.2 && x < x1 + 0.2 && z > z0 && z < z1 + 0.3)); run(4); assert(H.desk.items.length); n = W + 1; Object.defineProperty(H, 'filming', { value: true, configurable: true }); H.setFloors(n, { now: true }); run(1); assert(H.annex && !bad(), '过场里还压着'); delete H.filming; run(3); assert(H.desk.root.visible && H.desk.items.length && !bad(), '演完没摆好'); });
  },
  async '收着、搭着、关灯开灯都不出错；里头正有鼠也收得起来'() {
    const M = await X; await each((t, P, W) => { const w = nest(M, { type: t, seed: 6, more: { getFloors: () => W + 1 } }), { H } = w; assert(w.run(150, () => H.pets.some((p) => p.lv === W && !p.link))); H.setFloors(W, { now: true }); w.run(8); assert.equal(H.lvs, W); assert(!H.annex); assert(H.pets.every((p) => p.lv < W)); H.setFloors(W + 1, { now: true }); w.run(4); assert.equal(H.lvs, W + 1); assert(H.annex); H.tuckIn(true); w.run(12); H.wakeUp(); w.run(3); for (const p of H.pets) assert([p.c.x, p.c.y, p.c.z].every(Number.isFinite)); }); dice(1);
  },
};
(async () => { let n = 0; for (const [k, f] of Object.entries(tests)) { if (process.argv[2] && !k.includes(process.argv[2])) continue; try { await f(); n++; console.log('ok', k); } catch (e) { console.log('NOT OK', k, '\n', (e.stack || e).slice(0, 900)); process.exitCode = 1; } } console.log(n + ' passed'); })();
