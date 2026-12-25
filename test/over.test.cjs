// node test/over.test.cjs [名字里的几个字]   去开小木车：爬着翻围栏，不蹦。五种房子（加木屋一层的平房）× 9 只大鼠，出去、回来各量一遍；上车下车一步步踩；下面有鼠就等；半路打断
const assert = require('assert'), path = require('path'), { X, nest, screen } = require('./car.test.cjs'); const { Vector3 } = require(path.join(__dirname, '../node_modules/three'));
const { hypot, abs, sin, cos, max, min } = Math, HOUSES = ['flat', 'wood', 'book', 'green', 'tree', 'van'], RATS = [0, 1, 2, 3, 4, 5, 6, 7, 8], tread = (z) => (z < -0.6 || z > 0.76 ? 0 : z < -0.33 ? 0.05 + (0.2 * (z + 0.6)) / 0.27 : 0.25);

// 开一趟，每帧量：翻的时候四只脚在不在说好的地方、身子进围栏多深、有没有一刻四脚都不沾；全程每帧挪多少
function trip(M, type, i, [w, h]) {
  screen(w, h); const N = nest(M, { type, seed: 11 + i, folk: [i] }), H = N.H, c = H.car, p = H.pets[0], id = `${type} ${p.pet.name} ${w}x${h}`; N.run(2); p.need.energy = 0.9;
  assert.ok(N.run(40, () => c.call(p) === p || c.rider === p || p.next === 'drive'), id + ' 叫不来');
  const R = [0, 1].map(() => ({ n: 0, paw: 0, hind: 0, deep: -9, move: 0, grab: 0, down: null })), V = new Vector3(), O = { R, id, move: 0, slip: 0, out: false }; let last = null, feet = null;
  O.ok = N.run(180, () => {
    const o = p.outing, S = p.scaling, J = p.shown.map((v) => v.clone()), move = last ? max(...J.map((v, j) => v.distanceTo(last[j]))) : 0; last = J; if (o) { O.out = true; O.move = max(O.move, move); }
    if (S) {
      const r = R[S.back ? 1 : 0], at = (v) => [(v.x - S.w.x) * S.n.x + (v.z - S.w.z) * S.n.z, v.y]; if (r.n++) r.move = max(r.move, move); let held = 0; const f1 = [];
      for (let l = 0; l < 4; l++) { const f = S.feet[l]; if (f.b || !f.a || f.a.h.kind === 'air') continue; held++; const [a, y] = at(p.rig.feet[l].world), d = abs((a - f.x) * f.n[0] + (y - f.y) * f.n[1]), k = f.a.h.kind; if (l > 1 && k === 'bar') { r.paw = max(r.paw, d); r.lift = max(r.lift ?? -9, y - S.F.top); r.sink = max(r.sink ?? -9, S.F.top - y); r.grab |= 1 << (l - 2); } if (l < 2) r.hind = max(r.hind, d); f1[l] = a; }
      if (!held) r.loose = (r.loose || 0) + 1; const lat = (p.c.x - S.w.x) * cos(S.w.h) - (p.c.z - S.w.z) * sin(S.w.h);
      // 花房那架梯子的横档：肚子别压进去；尾巴一节节的中间也不从横木里切过去
      const L = S.F.ladder; if (L) for (const y of L.down) for (const s of [-0.2, 0, 0.2]) { const a = L.at(y) + 0.03; V.set(S.w.x + sin(S.w.h) * a + cos(S.w.h) * (s + lat), y, S.w.z + cos(S.w.h) * a - sin(S.w.h) * (s + lat)); r.deep = max(r.deep, M.depth(p.rig, V.x, V.y, V.z)); }
      const P = p.rig.tailPts, [u, v] = S.F.bar; for (let i = 1; i < P.length; i++) for (const t of [0.25, 0.5, 0.75]) { V.lerpVectors(P[i - 1], P[i], t); const o = (V.x - S.w.x) * sin(S.w.h) + (V.z - S.w.z) * cos(S.w.h); r.tail = max(r.tail || 0, min(o - u, v - o, S.F.top - V.y, V.y - S.F.top + 0.2)); }
      for (const [a0, a1, y0, y1] of S.F.solid) for (const a of [a0, a1]) for (let y = max(y0, -0.45); y <= y1 + 1e-6; y += 0.06) for (const s of [-0.25, 0, 0.25]) { V.set(S.w.x + sin(S.w.h) * a + cos(S.w.h) * (s + lat), y, S.w.z + cos(S.w.h) * a - sin(S.w.h) * (s + lat)); r.deep = max(r.deep, M.depth(p.rig, V.x, V.y, V.z)); }
    }
    // 上车下车：贴着踏板的后脚不滑
    if (o?.treads) { const L = [0, 1].map((l) => { const f = p.rig.feet[l].world, [a, b] = c.local(f.x, f.z); return [a, b, f.y - c.y - (abs(a) < 0.47 ? tread(b) : 0)]; }); if (feet) { const d = L.map((q, l) => (q[2] < 0.02 && feet[l][2] < 0.02 ? hypot(q[0] - feet[l][0], q[1] - feet[l][1]) : 0)); O.slip = max(O.slip, ...d); if (L.every((q) => q[2] > 0.06)) O.both = (O.both || 0) + 1; } feet = L; O.steps = (O.steps || 0) + 1; } else feet = null;
    return O.out && !o && !p.busy;
  });
  O.inside = p.y0 === p.c.y && H.navs[0].clearance(p.c.x, p.c.z) > 0; H.dispose(); return O;
}
function sound(O) {
  const { id, R } = O; assert.ok(O.ok, id + ' 没回来'); assert.ok(O.inside, id + ' 回来没落在窝里'); assert.ok(O.move < 0.13, id + ' 有一帧挪了 ' + O.move); assert.ok(O.steps > 60, id + ' 上下车没踩步子'); assert.ok(O.slip < 0.045, id + ' 上下车后脚在滑 ' + O.slip); assert.ok(!O.both, id + ' 上下车两只后脚一起腾空');
  R.forEach((r, i) => { const t = id + (i ? ' 回来' : ' 出去'); assert.ok(r.n > 90 && r.n < 330, t + ' 翻了 ' + r.n / 30 + ' 秒'); assert.equal(r.grab, 3, t + ' 两只前爪没都搭上沿'); assert.ok(r.paw < 0.025, t + ' 前爪离上沿 ' + r.paw); assert.ok(r.lift < 0.012, t + ' 前爪悬在上沿上面 ' + r.lift); assert.ok(r.sink < 0.012, t + ' 前爪陷进上沿 ' + r.sink); assert.ok(r.hind < 0.03, t + ' 后脚离蹬的面 ' + r.hind); assert.ok(r.deep < 0.045, t + ' 身子进围栏 ' + r.deep); assert.ok(r.move < 0.07, t + ' 翻的时候一帧挪了 ' + r.move); assert.ok((r.loose || 0) <= (id.includes('栗子') ? 5 : 3), t + ' 四只脚都没扒着 ' + r.loose + ' 帧'); /* 后脚蹬起来换前爪接住的那一下，一眨眼；再长就像飘着了 */ assert.ok(r.tail < 0.03, t + ' 尾巴切进横木 ' + r.tail); });
}
module.exports = { trip, sound }; if (require.main !== module) return;

const T = {
  async 电脑上每种房子每只大鼠() { const M = await X; for (const type of HOUSES) for (const i of RATS) sound(trip(M, type, i, [1440, 900])); },
  async 手机上每种房子大中小() { const M = await X; for (const type of HOUSES) for (const i of [2, 3, 8]) sound(trip(M, type, i, [390, 844])); },
  async 花房的小木梯() {
    const M = await X; for (const s of [[1440, 900], [390, 844]]) for (const fl of [1, 3]) { screen(...s); const { H, run } = nest(M, { type: 'green', more: { getFloors: () => fl } }); run(3); const st = H.car.stile, id = s.join('x') + ' ' + fl + ' 层'; assert.ok(st?.a, id + ' 没有梯子'); H.car.map(); for (const p of H.pets) { const g = H.car.gate(p); assert.ok(g, id + ' ' + p.pet.name + ' 翻不出去'); assert.ok(abs(g.x - st.a) < 0.05, id + ' 没从梯子走'); } H.dispose(); }
    screen(1440, 900); const { H, run } = nest(M, { type: 'wood' }); run(3); assert.ok(!H.car.stile?.a, '别的房子不挂梯子'); H.dispose();
  },
  async 手机上自己去开也整只看得见() {
    const M = await X; for (const type of ['tree', 'van', 'wood']) { screen(390, 844); const { H, run } = nest(M, { type, folk: [2], seed: 7 }), c = H.car, p = H.pets[0], id = type; run(2); p.need.energy = 0.9; assert.ok(run(40, () => { p.need.energy = 0.9; if (c.can(p, true) && !c.rider && p.doing !== 'drive') p.interrupt(p.drive(), 'drive'); return c.rider === p; }), id + ' 没去'); let least = 1e9, n = 0, jump = 0, was = null; const x0 = H.cam.sx; run(40, () => { const S = p.scaling; if (S && S.S - S.P.s0 > 0.4 * (S.P.s1 - S.P.s0)) { n++; for (const v of p.shown) { const x = H.screen(v)[0]; least = min(least, x, innerWidth - x); } } if (was !== null) jump = max(jump, abs(H.cam.sx - was) * innerWidth / 2); was = H.cam.sx; return p.outing?.on; }); assert.ok(n > 30, id); assert.ok(least > 22, id + ' 离画面边只有 ' + least.toFixed(0)); assert.ok(jump < 4, id + ' 镜头一下挪了 ' + jump); run(8); assert.ok(abs(H.cam.sx - x0) * innerWidth / 2 < 3, id + ' 上了车镜头没还回去'); H.dispose(); } screen(1440, 900);
  },
  async 胆子大的利索些() { const M = await X, t = [8, 0].map((i) => trip(M, 'wood', i, [1440, 900]).R[0].n); assert.ok(t[0] < t[1], '麻薯 ' + t[0] + ' 糯米 ' + t[1]); },
  async 窝里落脚处有鼠就等() {
    const M = await X; screen(1440, 900); const { H, run } = nest(M, { type: 'wood', folk: [0, 1] }), c = H.car, [p, q] = H.pets; run(2); p.need.energy = 0.9; assert.ok(run(150, () => { p.need.energy = 0.9; return c.call(p) === p || p.next === 'drive'; })); assert.ok(run(300, () => { if (!c.rider && !c.coming && !p.outing) c.call(p); p.need.energy = max(p.need.energy, 0.7); return p.scaling?.back; })); const L = p.settleAt || p.scaling.to || null; assert.ok(p.scaling, '在往回翻');
    let close = 9; q.interrupt(q.wait(0.1), 'stand'); run(12, () => { if (p.scaling && p.settleAt) for (const a of q.circles()) close = min(close, hypot(a.x - p.settleAt.x, a.z - p.settleAt.z) - a.r); return !p.outing; }); assert.ok(close > 0, '落脚的地方被占了 ' + close + (L ? '' : ' ')); H.dispose();
  },
  async 半路打断都收得干净() {
    const M = await X; screen(1440, 900); for (const [n, at] of [[25, 0], [60, 0], [100, 0], [40, 1]]) {
      const { H, run } = nest(M, { type: 'book', folk: [0, 3] }), c = H.car, p = H.pets[0]; run(2); p.need.energy = 0.9; assert.ok(run(150, () => { p.need.energy = 0.9; return c.call(p) === p || p.next === 'drive'; })); assert.ok(run(300, () => { if (!c.rider && !c.coming && !p.outing) c.call(p); p.need.energy = max(p.need.energy, 0.7); return p.scaling && +!!p.scaling.back === at; })); run(n / 30); assert.ok(p.scaling, '还在翻');
      p.evict(0); run(0.1); const id = `第 ${n} 帧${at ? '（回来）' : ''}`; assert.ok(!p.scaling && !p.outing && !p.settleAt, id + ' 没收拾'); assert.ok(!c.rider, id + ' 车还占着'); assert.ok(!p.action.sole && !p.action.surface, id + ' 脚还挂着'); run(3); assert.ok(H.navs[p.lv].clearance(p.c.x, p.c.z) > 0, id + ' 不在窝里'); assert.ok(run(150, () => { p.need.energy = 0.9; return c.call(p) === p || p.next === 'drive'; }), id + ' 再叫不来'); H.dispose();
    }
  },
};
(async () => { let bad = 0; for (const [n, f] of Object.entries(T)) { if (process.argv[2] && !n.includes(process.argv[2])) continue; const t = Date.now(); try { await f(); console.log('ok  ', n, ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL', n, '\n', e.message); } } process.exit(bad ? 1 : 0); })();
