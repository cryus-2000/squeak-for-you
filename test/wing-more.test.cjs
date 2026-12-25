// node test/wing-more.test.cjs [房子] [名字里的几个字]   别的房子的侧屋：凑齐、开工、搭好、收起、搬走再回来；存档拆开合上；走得过去、有人躺有人闻、尾巴不穿东西、不掉下去；桌上的东西让开它。木屋的在 wing.test.cjs
const assert = require('assert'), path = require('path'), { X, nest, dice, screen, SCREENS } = require('./car.test.cjs'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export { apart, joined } from './src/sim/wings.js'; export { planOf, TYPES } from './src/home/plans/index.js'; export { shell } from './src/home/decks.js'; export { cast as ray } from './src/home/shape.js'; export { BUILT } from './src/home/furniture.js'; export { LINES } from './src/sim/copy.js'; export * as store from './src/store.js'; export { createSim } from './src/sim/sim.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl', '.mp3': 'dataurl' } }).outputFiles[0].text;
const m = new Module('wingmore'); m._compile(code, path.join(root, 'wingmore.bundle.cjs')); const { apart, joined, planOf, TYPES, BUILT, LINES, store, createSim, shell, ray } = m.exports, { readSave } = store;
const T0 = new Date(2026, 2, 2, 9).getTime(), copy = (o) => JSON.parse(JSON.stringify(o)), SIDED = TYPES.filter((t) => t !== 'wood' && planOf(t).wing !== null);
const make = (raw) => { let t = T0; const sim = createSim({ save: readSave(raw), now: () => t, random: () => 0.5, onNotice() {}, around: () => null, onPage() {} }); return { sim, go(sec) { for (let i = 0; i < sec; i += 2) { t += 2000; sim.tick(2); } } }; };
const save = (more = {}) => ({ version: 1, guide: 99, steps: 200, here: 4095, pats: 4095, floors: { want: 0, seen: 3 }, goals: { ok: 3, done: 9 }, ...more });

const tests = {
  '数据填全了：叫什么、几句话、去处、开工的条件'(type, P, W) {
    const f = P.floors[W]; assert.equal(W, P.base); assert.equal(P.most, W + 1); assert(P.most <= 5, '楼层按钮最多五枚'); assert(f.name && f.name.length <= 4); for (const k of ['gets', 'building', 'built', 'quiet', 'diary']) assert(f.words[k] && !/[{}]|undefined/.test(f.words[k]), k); assert(!f.talk || f.talk.pass);
    const own = P.fixtures.filter((q) => q.kind === 'piece' && q.wing).map((q) => q.key); assert(own.length >= 1 && own.length <= 2, own.join()); for (const k of own) assert(BUILT[k]?.fixed && BUILT[k].cost === 0, k); for (const k of own) { const b = BUILT[k]; if (b.lie) for (const q of ['go', 'sun', 'night', 'rain', 'snow', 'done']) assert(b.lie[q], k + q); for (const s of b.spots) if (s.act === 'smell') assert(s.going && s.doing); }
    for (const k of own.filter((k) => !['sunpad', 'planter'].includes(k))) for (const s of BUILT[k].spots.slice(0, 1)) if (LINES[`${s.act}.${k}`]) assert(LINES[`${s.act}.${k}`].length >= 3); const l = P.links.find((q) => q.to === W); assert.equal(l.kind, 'level'); assert.equal(l.from, f.from);
  },
  '凑齐、开工、搭好、收起、搬走再回来：不花瓜子，家具不丢，上一版读得了'(type, P, W) {
    const w = make(save({ seeds: 60 })), s = w.sim, seeds = s.state.seeds; assert(s.moveTo(type).ok); s.state.houses[type].floors.seen = P.base; w.go(20); let g = s.goal(); assert(g?.wing, '没提侧屋'); assert(!g.ready); assert(g.conds.every((c) => c.text && c.tip && !/undefined|[{}]/.test(c.text + c.tip))); assert(!s.startFloor());
    s.state.goals.done += 6; s.residents('rats').forEach((i) => (s.state.pets[i].xp = 400)); g = s.goal(); assert(g.ready, JSON.stringify(g.conds)); assert(s.startFloor()); const r = s.raise(); assert.equal(r.shown, P.most); assert.equal(r.text, P.floors[W].words.built); assert.equal(s.state.seeds, seeds); assert.equal(s.goal(), null);
    const L = s.layout('rats'), kit = P.kits.at(-1).map((q) => q.key); if (L) assert.deepEqual(L.filter((q) => q.lv === W).map((q) => q.key), kit); s.setLayout('rats', [...(L || P.kits.slice(0, -1).flat().map((q) => ({ ...q }))).filter((q) => q.lv !== W), ...P.kits.at(-1).map((q) => ({ ...q, lv: W }))]); const was = copy(s.layout('rats'));
    const out = apart(copy(s.state)), H = out.houses[type]; assert.equal(H.floors.seen, P.base, '上一版看见的只有楼'); assert(H.layout.every((q) => (q.lv || 0) < W)); assert.equal(out.wings[type].items.length, kit.length); assert.deepEqual(copy(readSave(out).houses[type].layout), was);
    const again = make(out).sim; assert.equal(again.floors().shown, P.most); again.fold(W); assert.equal(again.floors().shown, P.base); assert(!again.layout('rats').some((q) => q.lv === W)); again.fold(P.most); assert.deepEqual(copy(again.layout('rats')), was); assert(again.moveTo('wood').ok); assert.equal(again.floors().built, 3); assert(again.moveTo(type).ok); assert.equal(again.floors().built, P.most); assert.deepEqual(copy(again.layout('rats')), was); void joined;
  },
  async '走得过去、有人躺有人闻；不掉下去，尾巴不穿东西'(type, P, W) {
    const M = await X; let inside = 0, bask = 0, smell = 0, rail = 0, pts = 0, bad = 0, crossed = 0, low = 0, out = 0; const what = [], Y = P.LV[W].y, [x0, x1, z0, z1] = P.LV[W].rect, S = shell(P, P.most);
    for (let seed = 3; seed < 6 || (seed < 11 && !(bask > 60 && smell > 30)); seed++) { // 三局里碰巧谁也没去躺的，多看几局
      const w = nest(M, { type, seed, more: { getFloors: () => P.most } }), { H } = w; assert.equal(H.lvs, P.most); const was = H.pets.map((p) => p.lv);
      w.run(150, () => { H.pets.forEach((p, i) => { assert([p.c.x, p.c.y, p.c.z, p.h].every(Number.isFinite)); if (p.lv !== was[i]) { if (p.lv === W || was[i] === W) crossed++; was[i] = p.lv; } if (p.lv !== W) return; inside++; if (p.doing === 'bask') bask++; if (p.doing === 'smell' || /闻/.test(p.status)) smell++; if (p.status === (P.floors[W].talk?.rail || [0, '趴在窗边看外面'])[1]) rail++;
        if (!p.link) { low = Math.max(low, Y - p.c.y); out = Math.max(out, x0 - p.c.x, p.c.x - x1, z0 - p.c.z, p.c.z - z1); }
        const V = p.rig.tailPts; for (let j = 1; j < V.length; j++) { pts++; if (ray(S, V[j - 1].x, V[j - 1].y, V[j - 1].z, V[j].x - V[j - 1].x, V[j].y - V[j - 1].y, V[j].z - V[j - 1].z)) { bad++; if (what.length < 4) what.push([p.pet.name, p.status, V[j].toArray().map((v) => v.toFixed(2))].join(' ')); } } }); });
    }
    const say = `进出 ${crossed} 躺 ${bask} 闻 ${smell} 栏杆 ${rail} 里头 ${inside} 尾巴 ${bad}/${pts} 低 ${low.toFixed(2)} 外 ${out.toFixed(2)}`; if (process.env.SAY) console.log(type, say, what); assert(crossed >= 6 && inside > 1500 && bask > 60 && smell > 30 && pts > 1e4, say); assert(bad / pts < 0.0005, `${say} ${what}`); assert(low < 0.06 && out < 0.3, say);
  },
  async '桌上的东西都让开它：本子、篮子、礼盒、木架、小车和它开出去的路，每种屏幕'(type, P, W) {
    const M = await X, { rectDistance } = M; for (const s of Object.values(SCREENS).flat()) {
      screen(...s); const w = nest(M, { type, seed: 8, more: { getFloors: () => P.most, snap() {}, mayShoot: () => true } }), { H } = w, id = s.join('x'), [x0, x1, z0, z1] = P.LV[W].rect, off = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); w.run(3); assert.equal(H.lvs, P.most);
      const all = H.desk.items.map((q) => [q.key, q.x, q.z, q.r, (q.size[0] * q.s), (q.size[2] * q.s)]); if (process.env.SAY) console.log(type, id, all.map((q) => q[0]).join()); if (H.pantry.key) all.push(['木架', H.pantry.root.position.x, H.pantry.root.position.z, H.pantry.root.rotation.y, (M.SIZE[0] / 2) * H.pantry.k, (M.SIZE[2] / 2) * H.pantry.k]); assert(all.length >= 3, `${id} 桌上只剩 ${all.length} 样`);
      for (const [k, x, z, a, ww, d] of all) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const c = Math.cos(a), n = Math.sin(a), g = off(x + i * ww * c + j * d * n, z - i * ww * n + j * d * c); assert(g > 0.05, `${id} ${k} 压着侧屋 ${g}`); }
      for (const [i, A] of all.entries()) for (const B of all.slice(i + 1)) assert(rectDistance({ x: B[1], z: B[2], a: B[3], w: B[4], d: B[5] }, A[1], A[2]) > 0, `${id} ${A[0]} ${B[0]}`);
      assert(off(H.car.pos.x, H.car.pos.z) > 0.9, id + ' 小车停进侧屋'); assert(off(H.car.yard.dish.x, H.car.yard.dish.z) > 0.3, id);
      let near = 9, on = 0; for (const p of H.pets) Object.assign(p.need, { energy: 0.9 }); let d = null; w.run(60, () => (d = H.pets.find((p) => H.car.can(p, true)))); if (d) d = H.car.call(d); if (d) w.run(60, () => { if (!H.car.rider?.outing?.on) return on > 60; on++; near = Math.min(near, off(H.car.pos.x, H.car.pos.z)); }); if (process.env.SAY) console.log(id, '车', on, near.toFixed(2)); assert(on > 60, id + ' 没开出去'); assert(near > 0.6, `${id} 小车蹭着侧屋 ${near}`);
    } screen(1440, 900);
  },
  async '头一只从底下上来，也一路走进侧屋'(type, P, W) {
    const M = await X; let n = 0, all = 0; for (let seed = 1; seed <= 12; seed++) {
      const w = nest(M, { type, seed, more: { getFloors: () => P.most } }), { H } = w; w.run(4); const p = H.pets.find((q) => q.lv === 0 && q.k > 0.85 && !q.asleep && q.onFloor && !q.slot); if (!p) continue; all++; p.interrupt(p.firstUp(W, H.freeSpot(p, 0.62, W) || H.middle(W)), 'explore'); p.cast = true;
      if (w.run(45, () => p.landed && p.lv === W)) { n++; assert.equal(p.status, P.wordsFor(P.floors[W].from, W).first); } p.cast = false;
    } if (process.env.SAY) console.log(type, n + '/' + all); assert(all >= 8 && n >= all / 2, `${n}/${all}`); // 半路给别的鼠挡住、改了主意的都算没到：过场里会换一只去，见 film.js 的 rises
  },
  async '搭小帐篷的片子：小木屋挡在前头，等它过了门镜头才推近'(type, P, W) {
    if (type !== 'van') return; const M = await X; let seen = 0, early = 0; for (let seed = 1; seed <= 6; seed++) {
      let n = P.base; const w = nest(M, { type, seed, more: { getFloors: () => n } }), { H } = w; w.run(4); n = P.most; H.live = true; H.setFloors(n, { grow: true }); H.film('floors'); assert(H.reel, '片子没开演'); let wide = 0, low = 99, till = 0, came = false;
      w.run(30, () => { if (!H.reel) return true; if (H.star?.to !== W) return; if (!wide) { wide = H.cam.d; till = H.time + 6.5; } const p = H.star.p; if (p.lv === W) came = true; else if (!came && H.time < till) low = Math.min(low, H.cam.d); }); // 七秒还没到就不等了，那种不算
      assert(!H.reel, '片子没放完'); if (process.env.SAY) console.log(seed, wide, low, came); if (came && wide) { seen++; if (low < wide * 0.9) early++; }
    } assert(seen >= 3, seen + ' 局看到它进去'); assert.equal(early, 0, early + ' 局推早了');
  },
  async '老布置挡着去侧屋的路：挪开就好，不用收走'(type, P, W) {
    if (type !== 'tree') return; const M = await X, old = [...P.kits.slice(0, -1).flat().filter((q) => q.key !== 'hammock').map((q) => ({ ...q })), { key: 'hammock', x: 4.75, z: -0.75, r: 2, lv: 1 }]; // 上一版默认的吊床，正挡着绳桥口
    for (const from of [P.base, P.most]) { let n = from; const w = nest(M, { type, seed: 3, more: { getFloors: () => n, getLayout: () => old } }), { H } = w; w.run(1); if (from < P.most) { assert.equal(H.items.find((q) => q.key === 'hammock').z, -0.75); n = P.most; H.setFloors(n, { now: true }); w.run(2); } const f = H.items.find((q) => q.key === 'hammock'); assert(f, '吊床给收走了'); assert.equal(H.stowed.length, 0); assert(!H.shutAt(1)); if (process.env.SAY) console.log(from, f.x, f.z, f.r); }
  },
  async '树台上等着下楼的也占地方：挤满了就先别往上来；给挤出边的，出得深就回得快'(type, P, W) {
    if (type !== 'tree') return; const M = await X, w = nest(M, { type, seed: 5, more: { getFloors: () => P.most } }), { H } = w; w.run(1); const [me, ...G] = H.pets, n = H.berths(2); assert(G.length > n + 1); for (const p of H.pets) { p.interrupt(p.wait(99), 'explore'); p.link = null; p.lv = 0; p.bound = null; }
    G.slice(0, n + 1).forEach((p, i) => { p.lv = 2; p.bound = 0; assert.equal(H.mayGo(me, 2), i < n, `台上 ${i + 1} 只`); }); assert(!H.jammed(me, 0) && !H.jammed(me, W)); const p = G[0]; p.bound = null; p.mode = 'still'; p.blend = 1;
    for (const q of H.pets) q.rig.group.visible = q === p; const nav = H.navs[2], h = {}, out = () => Math.max(...p.circles().map((c) => c.r - nav.edge(c.x, c.z))); let c = 0, A = 0, B = 0; for (let k = 0; k < nav.d.length && c < 9; k++) { const x = nav.X(k % nav.nx), z = nav.Z(Math.floor(k / nav.nx)), d = nav.edge(x, z, h); if (Math.abs(d - 0.15) > 0.1 || nav.apart(x, z) < 0.6) continue; p.c.x = x; p.c.z = z; p.h = Math.atan2(z - h.z, h.x - x); p.first = false; p.pose(1 / 60); const was = out(); if (was < 0.3) continue; c++; for (let t = 0; t < 8; t++) { p.pose(1 / 60); H.resolve(1 / 60); } A += was; B += Math.max(0, out()); }
    if (process.env.SAY) console.log(c, B / A); assert(c >= 5, c + ''); assert(B / A < 0.4, '回得慢 ' + B / A);
  },
  async '里头有鼠也收得起来，都回到楼里；关灯开灯不出错'(type, P, W) {
    const M = await X, w = nest(M, { type, seed: 6, more: { getFloors: () => P.most } }), { H } = w; assert(w.run(120, () => H.pets.some((p) => p.lv === W && !p.link))); H.setFloors(P.base, { now: true }); w.run(8); assert.equal(H.lvs, P.base); assert(!H.annex); assert(H.pets.every((p) => p.lv < W)); H.setFloors(P.most, { now: true }); w.run(4); assert.equal(H.lvs, P.most); assert(H.annex); H.tuckIn(true); w.run(12); H.wakeUp(); w.run(3); for (const p of H.pets) assert([p.c.x, p.c.y, p.c.z].every(Number.isFinite)); dice(1);
  },
};
(async () => { const A = process.argv.slice(2), only = A.filter((a) => TYPES.includes(a)), like = A.find((a) => !TYPES.includes(a)); let n = 0; assert(SIDED.length, '一座都没有'); for (const type of SIDED) { if (only.length && !only.includes(type)) continue; for (const [k, f] of Object.entries(tests)) { if (like && !k.includes(like)) continue; try { await f(type, planOf(type), planOf(type).wing); n++; console.log('ok', type, k); } catch (e) { console.log('NOT OK', type, k, '\n', (e.stack || e).slice(0, 900)); process.exitCode = 1; } } } console.log(n + ' passed'); })();
