// node test/goto.test.cjs [名字里的几个字]   点一下桌面，小木车自己开过去：随便点哪儿都不碰东西，要么开到了要么说了为什么，点和按住分得清，半路能改，没上车先点也算数，怎么打断都收得干净
const assert = require('assert'), T = require('./car.test.cjs'), { X, nest, screen, dice, gap, FLOORS, SCREENS } = T, none = () => {};
const { hypot, sin, cos, max, min, abs } = Math, KINDS = Object.keys(FLOORS), DT = 1 / 30, WING = { wood: 4, book: 5, green: 4, tree: 5, van: 5 };
const ready = (w) => { w.run(1); for (const p of w.H.pets) p.need.energy = 0.9; w.run(30, () => w.H.car.can(w.H.pets[0], true) && !w.H.pets[0].queue); return w.H.pets[0]; };
// 只有车，没有鼠：一步步开。坐着的那只用个空架子顶着
const alone = (M, w, i = 3) => { const c = w.H.car; c.map(); const style = M.styleOf(M.PETS[i], i); c.begin(style); c.rider = { outing: { on: true, car: c }, r: 0.4, shown: [] }; return () => { c.trip.frame(DT); return c.step(DT); }; };
// 坐上车
const aboard = (w) => { assert.ok(w.run(30, () => w.H.car.call(w.H.pets[0])), '叫不来'); assert.ok(w.run(150, () => w.H.car.rider?.outing?.on), '没上车'); return w.H.car.rider; };
const ui = (said) => { Object.assign(globalThis, { addEventListener: none, matchMedia: () => ({ matches: false }) }); Object.assign(document, { addEventListener: none, documentElement: { dataset: {} } }); return { size: '', note: (t) => said.push(t), dock: { refresh: none } }; };
const low = (H) => (innerWidth / innerHeight < 0.85 ? innerHeight - 150 : innerHeight - H.pad.b);

const tests = {
  async '五种房子、三种屏幕，屏幕上随便点：不碰桌上的东西和围栏，要么到了要么说了为什么，最后都停回原处'() {
    const M = await X; let n = 0, moved = 0, least = 9, long = 0, sum = 0, runs = 0, none0 = 0, far = 0; const list = []; for (const type of KINDS) for (const s of [[1440, 900], [844, 390], [390, 844]]) list.push({ type, s }); for (const [type, k] of Object.entries(WING)) list.push({ type, s: [1440, 900], more: { getFloors: () => k } }); list.push({ type: 'wood', s: [390, 844], look: { table: 'snow' } }, { type: 'flat', s: [1440, 900], look: { table: 'berry' } });
    for (const { type, s, more, look = {} } of list) {
      screen(...s); const w = nest(M, { type, more, look }), H = w.H, c = H.car, t = c.trip, id = [type, s.join('x'), more ? '侧屋' : '', look.table || ''].join(' '); w.run(4); assert.ok(c.spot, id); const step = alone(M, w); let hits = 0;
      const go = (what) => { const was = { ...c.pos }, end = step(), d = gap(H, M); least = min(least, d); assert.ok(d > -0.005, `${id} ${what} 离得只剩 ${d.toFixed(3)}`); assert.ok(hypot(c.pos.x - was.x, c.pos.z - was.z) < 0.16, id + ' 车跳了'); if (t.flag.on && t.mode === 'go') hits += M.route.covers(c.pos, t.flag.at, -0.05); return end; };
      for (let i = 0; i < 7; i++) {
        const x = 12 + Math.random() * (innerWidth - 24), y = innerHeight * 0.3 + Math.random() * (low(H) - innerHeight * 0.3), to = M.pick(H, x, y), what = `点 ${x | 0},${y | 0}`; if (!to) { far++; continue; } n++; t.word = null; assert.ok(t.send(to), id); let f = 0; while (t.mode !== 'there' && f++ < 30 * 70) { go(what); if (!t.on) break; }
        const said = t.word; assert.ok(said, `${id} ${what} 没有回应`); if (said.k === 'none') { none0++; assert.equal(t.mode, ''); continue; } assert.equal(t.mode, 'there', `${id} ${what} 开了 ${(f * DT) | 0} 秒还没到，${JSON.stringify(to.thing?.key || to)}`); moved += said.k === 'near' || said.k === 'nest'; long = max(long, f * DT); sum += f * DT; runs++;
        const g = t.goal, [a, b] = M.route.seen(c.pos, g); assert.ok(abs(a) < 1.45 && b > 0 && b < 2, `${id} ${what} 旗子在车的 ${a.toFixed(2)},${b.toFixed(2)}`); assert.ok(!M.route.covers(c.pos, g, -0.02), id + ' 压着旗子'); assert.ok(t.G.clear(g.x, g.z) > 0.1, id + ' 旗子插进东西里');
        if (!to.why && !to.thing && said.k === 'ok') assert.ok(hypot(g.x - to.x, g.z - to.z) < 0.95, id + ' 旗子插偏了也不说'); if (to.thing && said.k === 'by') assert.ok(M.rectDistance(to.thing, c.pos.x, c.pos.z) < 4.2, `${id} 去看${to.thing.key}，停得太远`);
      }
      assert.equal(hits, 0, id + ' 从旗子上压过去了'); t.leave(); let home = false; for (let i = 0; i < 30 * 60 && !home; i++) home = go('回来'); assert.ok(home, id + ' 没停回原处'); assert.ok(hypot(c.pos.x - c.spot[0], c.pos.z - c.spot[1]) < 1e-6); c.rider = null; H.dispose();
    } screen(1440, 900); console.log(`     点了 ${n} 处，到了 ${runs}，挪近了一点 ${moved}，说去不了 ${none0}，点在桌子外头 ${far}；一趟平均 ${(sum / runs).toFixed(0)} 秒，最长 ${long.toFixed(0)}；最近的一回离 ${least.toFixed(3)}`); assert.ok(none0 < n * 0.05 && runs > 100);
  },
  async '桌上的东西点得着，停在旁边看得见；点窝里也有话说'() {
    const M = await X, near = []; for (const type of KINDS) for (const s of [[1440, 900], [390, 844]]) {
      screen(...s); const w = nest(M, { type }), H = w.H, c = H.car, t = c.trip; w.run(4); const step = alone(M, w); t.ground(); while (!t.G.work(50)); for (const q of t.G.things.filter((v) => ['diary', 'guidebook', 'gifts', 'care', 'pantry', 'snapper'].includes(v.key))) {
        t.word = null; t.send({ thing: q }); let f = 0; while (t.mode !== 'there' && f++ < 2100 && (t.job || t.on)) step(); assert.equal(t.mode, 'there', `${type} ${s} ${q.key}`); const d = M.rectDistance(q, c.pos.x + sin(c.pos.h) * 0.5, c.pos.z + cos(c.pos.h) * 0.5); near.push(d); assert.ok(['by', 'near'].includes(t.word.k), q.key); }
      const mid = H.screen({ x: 0, y: 0.3, z: H.mid, clone() { return this; }, project: null }.constructor === Object ? new (c.root.position.constructor)(0, 0.3, H.mid) : null), inn = M.pick(H, ...mid); assert.equal(inn?.why, 'nest', type); t.word = null; t.send(inn); let f = 0; while (t.mode !== 'there' && f++ < 2100) step(); assert.equal(t.word.k, 'nest'); assert.equal(t.mode, 'there'); H.dispose();
    } screen(1440, 900); near.sort((a, b) => a - b); console.log(`     停下来离那样东西：一半在 ${near[near.length >> 1].toFixed(1)} 以内，最远 ${near.at(-1).toFixed(1)}`); assert.ok(near[(near.length * 0.9) | 0] < 3.6);
  },
  async '每只都去一趟：到了抬头看你，做自己那件小事，前爪一直在横杆上，不穿横杆；等不到你再点就开回去吃零食'() {
    const M = await X, { RIG } = M, how = { 2: '趴在横杆', 7: '晃晃头', 1: '闻闻', 5: '歪着头' }; for (let i = 0; i < 9; i++) {
      const w = nest(M, { type: KINDS[i % 6], seed: 21 + i, folk: [i] }), H = w.H, c = H.car, t = c.trip, p = ready(w), n = p.pet.name, seen = [], V = p.shown[2].clone(); aboard(w); const T0 = c.yard.T.c; assert.ok(t.send({ x: T0.x - 2, z: T0.z + 2.4 })); let far = 0, slip = 0, deep = -9, jump = 0, there = 0, eye = 9; const last = p.shown[2].clone(), end = { t: 0 };
      const ok = w.run(120, () => {
        end.t += DT; if (seen.at(-1) !== p.status) seen.push(p.status); jump = max(jump, p.shown[2].distanceTo(last)); last.copy(p.shown[2]); const o = p.outing; if (!o) return true; if (t.mode === 'there') { there += DT; if (t.since > 1 && t.since < 1.5) { const e = H.eye(), q = p.rig.joint[4], m = p.rig.mouthPoint(), a = [m.x - q.x, m.z - q.z], b = [e.x - q.x, e.z - q.z]; eye = min(eye, Math.acos((a[0] * b[0] + a[1] * b[1]) / hypot(...a) / hypot(...b))); } }
        if (o.on) for (const s of [0, 1]) { const a = p.action.paw[s], b = p.rig.feet[2 + s].world, h = p.action.hind[s], f = p.rig.feet[s].world; far = max(far, hypot(a.x - b.x, a.y + 0.012 * p.k - b.y, a.z - b.z)); slip = max(slip, hypot(h.x - f.x, h.z - f.z)); }
        if (p.riding) for (let x = -0.4; x <= 0.41; x += 0.1) { c.at(x, RIG.bar, RIG.at, V); deep = max(deep, M.depth(p.rig, V.x, V.y, V.z) + RIG.thick); } return false;
      });
      assert.ok(ok, n + ' 没回来 ' + p.status); assert.ok(there > 9 && there < 14, `${n} 停了 ${there.toFixed(1)} 秒`); assert.ok(seen.includes('到了，抬头看看你') && seen.some((q) => q.startsWith('停好了')) && seen.some((q) => q.includes('等你再点')), n + seen); if (how[i]) assert.ok(seen.some((q) => q.startsWith('停好了') && q.includes(how[i])), n + seen); assert.ok(eye < 1.2, `${n} 没看你，差 ${eye.toFixed(2)}`);
      assert.ok(far < 0.03, n + ' 前爪离横杆 ' + far.toFixed(3)); assert.ok(slip < 0.03, n + ' 后脚滑了'); assert.ok(deep < 0, n + ' 穿了横杆 ' + deep.toFixed(3)); assert.ok(jump < 0.34, n); assert.deepEqual(w.ev.filter((e) => e[0] === 'drive').map((e) => [e[1].led, e[1].how]), [[true, ['flag']]]); assert.ok(!t.flag.on && t.mode === '' && !c.rider, n); H.dispose();
    }
  },
  async '没上车先点了记着，上车就去；路上再点就改道；一直点会多陪一阵，最后自己说想回去'() {
    const M = await X, w = nest(M, { type: 'wood', seed: 5, folk: [3, 0] }), H = w.H, c = H.car, t = c.trip, T0 = c.yard?.T.c; ready(w); const T1 = c.yard.T.c; assert.ok(w.run(30, () => c.call(H.pets[0]))); w.run(0.5); assert.ok(!c.rider?.outing?.on); assert.ok(t.send({ x: T1.x - 3, z: T1.z + 1.5 })); w.run(1); assert.equal(t.mode, 'wait'); assert.equal(t.word.k, 'ok'); assert.ok(t.flag.root.visible); const g0 = t.goal;
    assert.ok(w.run(150, () => c.rider?.outing?.on)); assert.ok(w.run(3, () => t.mode === 'go'), t.mode); assert.equal(t.goal, g0); w.run(1.2); assert.ok(t.send({ x: T1.x + 3.5, z: T1.z + 2 })); w.run(0.6); assert.equal(t.mode, 'go'); assert.notEqual(t.goal, g0); assert.ok(w.run(40, () => t.mode === 'there')); assert.equal(t.trips, 1); assert.ok(hypot(c.pos.x - T1.x - 3.5, c.pos.z - T1.z - 2) < 2.2);
    // 一直点：每回都到，不半路掉头；过了一阵说开够了
    const p = c.rider, M0 = t.sent; let secs = 0, k = 0, turned = 0, words = []; const over = w.run(400, () => { secs += DT; if (t.word) { words.push(t.word.k); t.word = null; } if (t.mode === 'go' && c.homeward) turned++; if (t.mode === 'there' && t.since > 1 && t.since < 1 + 1.5 * DT) t.send({ x: T1.x + (k++ % 2 ? 4 : -4), z: T1.z + 1 + (k % 3) }); return !p.outing?.on; }); assert.ok(over, '一直不回来'); assert.equal(turned, 0, '半路掉头了'); assert.ok(t.trips >= 0 && k > 6, k + ' 趟'); assert.ok(words.includes('enough'), words.join()); assert.ok(secs > 60 && secs < 260, secs | 0); console.log(`     一直点，多陪了 ${secs | 0} 秒，去了 ${k} 处`);
  },
  async '点和按住分得清：快点一下、手指抖一下都算点；按久了、拖开了就是带路，松手不插旗；点到桌子外头、天上去了也有句话'() {
    const M = await X, said = [], U = ui(said); for (const s of [[1440, 900], [390, 844]]) {
      screen(...s); const w = nest(M, { type: 'flat', seed: 4, folk: [3] }), H = w.H, c = H.car, t = c.trip; ready(w); const D = M.createDrive({ ui: U, done: none }), real = performance.now.bind(performance); let now = 1000; performance.now = () => now; try {
        assert.equal(D.start(H, H.pets[0]), null); const tick = (n) => { for (let i = 0; i < n; i++) { now += 1000 * DT; D.frame(H, DT); H.frame(DT); } }; let ok = 0; for (let i = 0; i < 4500 && !ok; i++) { tick(1); ok = c.rider?.outing?.on; } assert.ok(ok); tick(60); assert.equal(said.filter((q) => String(q).includes('坐好啦')).length, 1, '坐稳了要说一声能点桌子，只说一回'); said.length = 0;
        const at = () => H.screen(c.at(0.4, 0, 2.6)), press = (path, frames) => { const [x, y] = at(), n = t.sent; let led = 0; for (let i = 0; i < frames; i++) { const [a, b] = path(i); D.lead(x + a, y + b); tick(1); led += !!c.hand; } D.let(); tick(1); return { sent: t.sent - n, led }; };
        assert.deepEqual(press(() => [0, 0], 3), { sent: 1, led: 0 }); tick(20); assert.ok(t.on); assert.deepEqual(press((i) => [6 * sin(i * 2), 7 * cos(i * 3)], 5), { sent: 1, led: 0 }, '抖了一下也算点');
        const hold = press(() => [0, 0], 30); assert.equal(hold.sent, 0); assert.ok(hold.led > 18); assert.ok(!t.on && !t.goal, '按住了旗子要收起来'); const drag = press((i) => [i * 9, 0], 6); assert.equal(drag.sent, 0); assert.ok(drag.led > 2, '拖开了就跟着走'); tick(5); assert.equal(c.hand, null);
        const [x, y] = at(), n = t.sent; D.lead(x, y); D.let(true); assert.equal(t.sent, n, '两根手指放大的时候不算点');
        said.length = 0; D.lead(innerWidth / 2, 1); D.let(); tick(10); D.lead(3, 3); D.let(); tick(10); assert.ok(said.length > 0, '点到外头没反应');
      } finally { performance.now = real; } D.stop(H); H.dispose();
    } screen(1440, 900);
  },
  async '底下那颗“去布丁家”：没上车先点也算数，点一下真开得到；在去的路上、到了、要回窝了就不放；布丁没搬来不提'() {
    const M = await X; for (const [type, sz, early] of [['wood', [390, 844], 1], ['tree', [844, 390], 0], ['green', [1440, 900], 0]]) {
      screen(...sz); let drawn = 0, open = true; const U = ui([]); U.dock = { refresh: () => { drawn++; D.say; } }; const w = nest(M, { type, seed: 4, folk: [3] }), H = w.H, c = H.car, t = c.trip, id = type + sz, D = M.createDrive({ ui: U, done: none, door: () => open }); ready(w); assert.ok(!D.near, id); D.visit(); assert.equal(t.sent, 0, '没在开车，点了不算');
      assert.ok(w.run(60, () => !D.start(H)), id); D.say; const tick = () => D.frame(H, DT), go = (n, ok) => w.run(n, () => { tick(); return ok(); }); w.run(0.2, () => { tick(); }); open = false; assert.ok(!D.near, '布丁没搬来'); open = true; assert.ok(D.near, id);
      if (!early) assert.ok(go(150, () => c.rider?.outing?.on), id); const n = t.sent, m = drawn; D.visit(); assert.equal(t.sent, n + 1); assert.ok(!D.near, id); D.visit(); assert.equal(t.sent, n + 1, '连点两下只算一回'); tick(); assert.ok(drawn > m, '底下那行要跟着重画');
      assert.ok(go(200, () => t.mode === 'there'), id + ' 没到'); assert.equal(t.goal.thing?.pen, 'syrian', id); assert.ok(!D.near, id); const T0 = c.yard.T.c; t.send({ x: T0.x - 2, z: T0.z + 2.4 }); assert.ok(go(10, () => D.near), id + ' 去别处了，按钮要回来');
      t.tired = true; assert.ok(!D.near, '玩够了不放'); t.tired = false; D.stop(H); assert.ok(!D.near); H.dispose();
    } screen(1440, 900);
  },
  async '插下的旗子、停下来的车，电脑和手机上都看得见，不在按钮底下'() {
    const M = await X, said = [], U = ui(said), bad = []; let all = 0; for (const type of KINDS) for (const s of [[1440, 900], [844, 390], [390, 844]]) {
      screen(...s); const w = nest(M, { type, seed: 6, folk: [3, 4] }), H = w.H, c = H.car, t = c.trip, id = type + ' ' + s.join('x'), D = M.createDrive({ ui: U, done: none }); ready(w); let why = 1; w.run(30, () => !(why = D.start(H))); assert.ok(!why, id + why); assert.ok(w.run(150, () => { D.frame(H, DT); return c.rider?.outing?.on; }), id); const V = c.root.position.constructor;
      for (let i = 0; i < 4; i++) {
        t.ground(); while (!t.G.work(50)); let to = null; for (let q = 0; q < 60 && !(to && !to.why && !to.thing); q++) to = M.pick(H, 20 + Math.random() * (innerWidth - 40), innerHeight * 0.3 + Math.random() * (low(H) - innerHeight * 0.3)); if (!to || to.why || to.thing) continue; t.tired = false; if (!t.send(to)) break; if (!w.run(70, () => { D.frame(H, DT); return t.mode === 'there' && t.since > 1; })) { assert.ok(!t.on, id + ' 没到'); break; }
        const see = (v) => { const [x, y] = H.screen(v); return x > 4 && x < innerWidth - 4 && y > 30 && y < low(H) + 6; }; all++; if (!see(c.at(0, 0.6, 0.4)) || !see(new V(t.goal.x, c.y + 0.5, t.goal.z))) bad.push(`${id} ${H.screen(c.at(0, 0.6, 0.4)).map(Math.round)} 旗 ${H.screen(new V(t.goal.x, c.y + 0.5, t.goal.z)).map(Math.round)}`);
      } D.stop(H); H.dispose();
    } screen(1440, 900); console.log(`     看了 ${all} 回`); assert.ok(all > 45); assert.deepEqual(bad, []);
  },
  async '半路打断：去布置、抱走、转屏幕、收起小车，旗子都收干净，车回原处，下一趟照样开'() {
    const M = await X; for (const how of ['edit', 'evict', 'turn', 'stop']) for (const at of ['wait', 'go', 'there']) {
      screen(1440, 900); const w = nest(M, { type: 'wood', seed: 5, folk: [8, 0] }), H = w.H, c = H.car, t = c.trip, id = how + ' ' + at, D = M.createDrive({ ui: ui([]), done: none }); ready(w); assert.ok(w.run(60, () => !D.start(H))); w.run(0.5, () => D.frame(H, DT)); const T0 = c.yard.T.c; t.send({ x: T0.x - 3, z: T0.z + 2 }); assert.ok(w.run(150, () => { D.frame(H, DT); return t.mode === at; }), id); w.run(0.4); const p = c.rider || c.coming.p;
      if (how === 'edit') { H.setEditing(true, 0); w.run(1); H.setEditing(false); } else if (how === 'evict') p.evict(); else if (how === 'turn') screen(390, 844); else D.stop(H);
      if (how === 'stop') { if (at === 'wait') assert.ok(!t.goal, id + ' 旗子还在'); } const end = w.run(200, () => !c.rider && !c.coming && !p.outing); assert.ok(end, id + ' ' + p.status); w.run(4); if (how !== 'evict' || at !== 'wait') assert.ok(!t.goal && !t.flag.root.visible && t.mode === '', `${id} 旗子还在 ${t.mode}`); assert.ok(hypot(c.pos.x - c.spot[0], c.pos.z - c.spot[1]) < 1e-6, id); assert.ok(p.c.y > -0.05, id); H.dispose();
    } screen(1440, 900);
  },
  async '找路分在很多帧里算；桌上多了东西，图会重画'() {
    const M = await X, w = nest(M, { type: 'wood' }), H = w.H, c = H.car, t = c.trip; w.run(4); alone(M, w); const T0 = c.yard.T.c; let most = 0, frames = 0; for (let i = 0; i < 8; i++) { t.send({ x: T0.x + (Math.random() - 0.5) * 20, z: T0.z + Math.random() * 5 }); while (t.job && frames < 4000) { t.frame(DT); frames++; most++; } } assert.ok(most > 16, '一口气算完了'); assert.ok(frames < 900, frames + ' 帧才算完');
    const G = t.G, q = H.desk.items[0]; q.x += 0.5; assert.ok(t.ground()); assert.notEqual(t.G, G); assert.ok(!t.ground()); c.rider = null;
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [n, f] of Object.entries(tests)) { if (only && !n.includes(only)) continue; dice(1); const t = Date.now(); try { await f(); console.log('ok   ' + n + ' ' + ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL ' + n, '\n', String(e.stack).slice(0, 900)); } } if (bad) process.exit(1); console.log('全部通过'); })();
