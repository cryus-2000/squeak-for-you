// node test/together.test.cjs [名字里的几个字]   小木车、小相机、跑轮、吊床、日常小动作碰到一处：谁也不穿过谁，叫得动，该专心的时候不走神
const assert = require('assert'), { X, nest, screen, FLOORS, SCREENS } = require('./car.test.cjs'), { hypot, min } = Math;
// 带小相机的窝。真拍照要显卡，这里只记一下按到了
const home = (M, o = {}) => { const shots = [], w = nest(M, { ...o, more: { snap() {}, mayShoot: () => true } }), S = w.H.snapper; S.expose = () => { if (S.due) { S.took = S.due.how; S.due = null; shots.push([w.H.car.rider?.index, S.took]); } }; w.H.car.next = S.next = 1e9; w.run(1.2); return Object.assign(w, { S, shots }); };
const calm = (w) => { for (const p of w.H.pets) Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 }); }, awake = (w, p) => w.run(60, () => !p.asleep && !p.inside && p.free);
const DAILY = ['sneeze', 'lickNose', 'cock', 'sideRest', 'pancake', 'cushion', 'tug', 'lickPaws', 'standToo', 'kiss'];
const tests = {
  async '小相机不挡车道，也不挡翻围栏的路：五种房子、每种屏幕'() {
    const M = await X; for (const type of Object.keys(FLOORS)) for (const L of Object.values(SCREENS)) for (const s of L) {
      screen(...s); const w = home(M, { type }), { S, H } = w, c = H.car, id = `${type} ${s.join('x')}`; w.run(3); assert(c.spot, id); assert(S.at !== null, id + ' 相机没地方夹'); assert(!c.keep(S.lens.x, S.lens.z, 0.3), id + ' 相机伸进车道');
      c.map(); assert(c.free(S.lens.x, S.lens.z) < 0, id); let n = 0; for (const p of H.pets) { const g = c.gate(p); if (!g) continue; n++; for (let t = 0; t <= 1; t += 0.05) for (const u of [0, 0.5, 1]) { const R = S.root.position, d = hypot(g.x + (g.xo - g.x) * t - R.x - (S.lens.x - R.x) * u, g.zi + (g.zo - g.zi) * t - R.z - (S.lens.z - R.z) * u); assert(d > p.r + 0.2, `${id} ${p.pet.name} 从相机上翻过去 ${d}`); } } assert(n >= 7, `${id} 只有 ${n} 只翻得出去`);
    } screen(1440, 900);
  },
  async '平常夹相机的几处摆了家具：换一处夹，不伸进车道，车照样开得出去'() {
    const M = await X; for (const type of ['van', 'flat', 'green']) { const w = home(M, { type, folk: [0, 5] }), { S, H } = w, was = S.at, roomy = S.roomy; S.roomy = (i) => i !== was && roomy.call(S, i); S.key = ''; w.run(1); assert.notEqual(S.at, was, type); assert(S.at === null || !H.car.keep(S.lens.x, S.lens.z, 0.3), type + ' 相机伸进车道'); H.car.map(); assert(M.path.safe(H.car.pos, H.car.free), type + ' 车开不出去'); }
  },
  async '车道上忽然多了东西，一步也开不出去：不在车上干站着，几秒就下来吃零食回窝'() {
    const M = await X; for (const seed of [1, 2, 3, 4, 5, 6]) { const w = home(M, { folk: [0, 5], seed }), { H } = w, c = H.car; calm(w); /* 刚好在睡、在爬楼梯的，等它有空再叫 */ assert(w.run(90, () => c.can(H.pets[0], true)), seed + ' 一直没空'); calm(w); const p = c.call(H.pets[0]); assert(p); assert(w.run(60, () => p.outing?.on)); c.free = () => 0; assert(w.run(8, () => !p.outing?.on), '还在车上'); assert(w.run(40, () => !p.outing), '没回窝'); assert(w.ev.some(([k]) => k === 'drive')); }
  },
  async '正拍着照、或者刚往相机那儿走，被叫去开车：放下就来，相机让出来；开着车不会去拍，也不走神'() {
    const M = await X; for (const late of [true, false]) {
      const w = home(M), { H, S } = w; let p, there = false; /* 路上挤，它等久了会自己算了（二十来回里有一回），那就再请一次；三次都到不了才算坏 */ for (let n = 0; n < 3 && !there; n++) { calm(w); S.next = 0; p = null; w.run(60, () => (p = H.pets.find((q) => q.free && !q.asleep && S.open(q)))); assert(p, '没有空着的'); p.interrupt(p.selfie('good'), 'selfie'); there = w.run(20, () => S.by === p && (!late || p.lean)); } assert(there, '没过去'); calm(w);
      assert.equal(H.car.call(p), p); assert(w.run(late ? 4 : 0.5, () => !S.by), '相机没让出来'); assert(w.run(60, () => p.outing), '没去开'); assert.equal(S.pressTo, 0);
      let on = 0; w.run(60, () => { if (!p.outing) return true; on++; assert(S.by !== p); assert(!p.lean && !p.rolling && !(p.action.lick > 0), p.status); assert(!DAILY.includes(p.doing), p.doing); assert(!p.free); }); assert(on > 300);
    }
  },
  async '在跑轮上叫得来开车；在吊床里睡着的不吵它，换一只来；从这两处都能去拍照'() {
    const M = await X; for (const [act, there] of [['wheel', (p) => p.mode === 'wheel'], ['hammock', (p) => p.inside && !p.busy]]) for (const go of ['drive', 'selfie']) {
      const w = home(M, { seed: 5, folk: [0, 1, 2, 5] }), { H, S } = w; calm(w); let p; w.run(90, () => (p = H.pets.find((q) => !q.lv && !q.asleep && !q.inside && q.free))); assert(p, '地上没有醒着的'); let on = false; for (let n = 0; n < 4 && !on; n++) { calm(w); p.interrupt(p[act](), act); on = w.run(25, () => there(p)); } assert(on, act + ' 没上去'); calm(w); w.run(1.5);
      if (go === 'drive') { w.run(20, () => H.car.ready && H.pets.some((q) => q !== p && H.car.can(q, true))); const nap = p.asleep, d = H.car.call(p); assert(d, act); assert.equal(d === p, !nap, act); if (act === 'wheel') assert(!nap); let woke = false; assert(w.run(60, () => { woke ||= !p.asleep; return H.car.rider?.outing?.on; }), act + ' 没开上：' + d.status); if (nap && !woke) assert.notEqual(H.car.rider, p); /* 自己睡醒了再来的不算吵它 */ }
      else { for (let n = 0; n < 5 && !w.shots.length; n++) { S.next = 0; if (!w.run(20, () => S.open(p))) continue; p.interrupt(p.selfie('good'), 'selfie'); w.run(40, () => w.shots.length); } assert(w.shots.length, act + ' 没拍上：' + p.status); }
      for (const q of H.pets) assert([q.c.x, q.c.y, q.c.z, q.h].every(Number.isFinite));
    }
  },
  async '一只开着车，另一只拍照：都做完，拍照的时候不打喷嚏、不歪头、不跟着站'() {
    const M = await X, w = home(M), { H, S } = w; calm(w); const p = H.pets[0]; awake(w, p); w.run(20, () => H.car.can(p, true)); let d = H.car.call(p); assert(d); assert(w.run(60, () => (d = H.car.rider)?.outing?.on)); /* 叫到楼上的，半路可以换成近的那只来 */ let q, posed = 0; for (let n = 0; n < 3 && !posed; n++) { /* 路上挤没走到的，再请一次；走到了就得一回做完 */ calm(w); S.next = 0; q = null; w.run(60, () => (q = H.pets.find((o) => o !== d && o.free && !o.asleep && S.open(o)))); assert(q, '没有空着的'); q.interrupt(q.selfie('good'), 'selfie');
      w.run(25, () => { if (S.by === q && q.lean) { posed++; assert.equal(q.doing, 'selfie'); assert(!q.free); assert(!(q.action.lick > 0) && !q.rolling); } return w.shots.length && !q.lean; }); }
    assert(posed > 60); assert.equal(w.shots.length, 1); w.run(25, () => w.ev.some(([k]) => k === 'selfie')); /* 拍完还要看一眼、爬下来才算完 */ assert(w.ev.some(([k]) => k === 'selfie')); assert(w.run(150, () => w.ev.some(([k]) => k === 'drive'))); assert(w.run(32, () => !d.outing)) /* 落脚的地方正好有谁趴着，要在外头等它让开，最多九秒 */;
  },
  async '刚闹完一场歇一歇：大家不马上又打起来；跟前没有空着的同伴就想不到打闹'() {
    const M = await X, w = home(M), { H } = w; calm(w); H.romped = H.time; const cool = H.rowdy(); H.romped = H.time - 60; const busy = H.pets.some((p) => p.duet?.kind === 'play' || p.duet?.kind === 'chase'); assert(cool < 0.5); if (!busy) assert(H.rowdy() > 1);
  },
  async '会动的都标了：小车、按钮、机身的影子不烤进底图'() {
    const M = await X, w = home(M); for (const root of [w.H.car.root, w.S.btn, w.S.head]) { let n = 0; root.traverse((o) => { if (o.isMesh && o.castShadow) { n++; assert.equal(o.moves, true); } }); assert(n > 0); }
  },
  async '停着的小车合成几件画：大小、位置、三角形一样多，件数少；一开走就换回分开的，开的时候轮子真的在转'() {
    const M = await X, w = home(M, { folk: [0, 5] }), { H } = w, c = H.car, sum = () => { let n = 0, tri = 0; const b = [9, 9, 9, -9, -9, -9]; H.scene.updateMatrixWorld(true); const walk = (o) => { if (!o.visible) return; if (o.isMesh) { n++; const g = o.geometry, P = g.attributes.position, v = P.array; tri += (g.index ? g.index.count : P.count) / 3; const e = o.matrixWorld.elements; for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) { const q = v[i * 3] * e[k] + v[i * 3 + 1] * e[k + 4] + v[i * 3 + 2] * e[k + 8] + e[k + 12]; b[k] = min(b[k], q); b[k + 3] = Math.max(b[k + 3], q); } } o.children.forEach(walk); }; walk(c.root); return { n, tri, b }; };
    w.run(3); assert(c.packed, '停着没合起来'); const A = sum(); c.unpack(); const B = sum(); assert(A.n < B.n, A.n + ' / ' + B.n); assert.equal(A.tri, B.tri); A.b.forEach((q, i) => assert(Math.abs(q - B.b[i]) < 1e-4, i + ' ' + q + ' ' + B.b[i]));
    calm(w); assert(w.run(90, () => c.can(H.pets[0], true))); const p = c.call(H.pets[0]); assert(p); let turned = 0, last = c.wheels[0].m.rotation.x; w.run(120, () => { const q = c.wheels[0].m.rotation.x; if (q !== last) { turned++; assert(!c.packed, '轮子在转还合着'); assert(c.wheels[0].hub.visible); } last = q; return turned > 60; }); assert(turned > 60, '没开起来');
  },
  async '拍照也让心情好一点，到不了满'() { const F = await require('esbuild').build({ entryPoints: [require('path').join(__dirname, '../src/sim/feel.js')], bundle: true, format: 'cjs', write: false }), m = { exports: {} }; new Function('module', 'exports', F.outputFiles[0].text)(m, m.exports); const { gladder, JOY } = m.exports; for (const k of ['selfie', 'drive']) { assert(gladder(0.4, k) > 0.4); assert(gladder(JOY.alone, k) <= JOY.alone); assert(min(1, gladder(0.9, k)) === 0.9); } },
};
(async () => { const only = process.argv[2]; for (const [k, f] of Object.entries(tests)) { if (only && !k.includes(only)) continue; await f(); console.log('ok 碰到一处：' + k); } })().catch((e) => { console.error(e); process.exit(1); });
