// node test/parcel.test.cjs [名字里的几个字]   窝里没空地时，纸箱搁在围栏外的桌上：新来的走出箱口、爬过围栏进窝，不蹦；箱子不压桌上的东西；半路跳过、打断都收得干净
const assert = require('assert'), path = require('path'), { X, nest, screen } = require('./car.test.cjs'); const { Vector3 } = require(path.join(__dirname, '../node_modules/three'));
const { hypot, abs, sin, cos, max, min } = Math, HOUSES = ['flat', 'wood', 'book', 'green', 'tree', 'van'];

// 窝里一点空地也没有的样子：只剩“放在外面”这一条
function open(M, { type = 'wood', key = 'rats', i = 5, size = [1440, 900], floors, seed = 3 }) {
  screen(...size); const folk = key === 'rats' ? [0, 1, 2, 3, 4] : [i], w = nest(M, { type, key, folk, seed, ...(floors ? { more: { getFloors: () => floors } } : {}) }), H = w.H; w.run(3);
  if (key !== 'rats') { const p = H.pets[0]; p.script?.return?.(); } H.scan = () => null; H.setBox(true); return { ...w, box: H.box };
}
function arrive(M, o) {
  const w = open(M, o), { H, run, box: f } = w, id = [o.type || 'wood', o.key || '', o.i ?? 5, (o.size || []).join('x'), o.quick ? '快' : ''].join(' '); assert.ok(f, id + ' 没地方放纸箱'); if (!f.far) { H.dispose(); return { id, far: false }; }
  const V = new Vector3(), R = { id, far: true, n: 0, paw: 0, grab: 0, deep: -9, tail: 0, move: 0, wall: -9 }; let done = false, last = null; H.join(o.i ?? 5).then(() => (done = true)); const J = H.joining, p = J.p; if (o.quick) J.quick = true; R.p = p; R.H = H; R.run = run; R.J = J; R.f = f;
  const outs = () => J.out || done; if (o.stop) return R;
  R.ok = run(60, () => {
    if (!p.rig.group.visible) return outs(); const now = p.shown.map((v) => v.clone()); if (last) { const m = max(...now.map((v, j) => v.distanceTo(last[j]))); if (m > R.move) { R.move = m; R.when = p.status; } } last = now; const S = p.scaling, u = H.unit;
    const P = p.rig.tailPts;
    if (S && S.F.ladder) assert.ok(H.car.stile.root.visible && abs(H.car.stile.root.position.x - S.w.x) < 0.01, id + ' 爬的时候梯子不在');
    if (S) {
      R.n++; const at = (v) => [(v.x - S.w.x) * S.n.x + (v.z - S.w.z) * S.n.z, v.y], lat = (p.c.x - S.w.x) * cos(S.w.h) - (p.c.z - S.w.z) * sin(S.w.h);
      for (let l = 2; l < 4; l++) { const q = S.feet[l]; if (q.b || q.a?.h.kind !== 'bar') continue; const [a, y] = at(p.rig.feet[l].world); R.paw = max(R.paw, abs((a - q.x) * q.n[0] + (y - q.y) * q.n[1])); R.grab |= 1 << (l - 2); }
      const [u0, v0] = S.F.bar; for (let i = 1; i < P.length; i++) for (const t of [0.25, 0.5, 0.75]) { V.lerpVectors(P[i - 1], P[i], t); const a = (V.x - S.w.x) * sin(S.w.h) + (V.z - S.w.z) * cos(S.w.h); R.tail = max(R.tail, min(a - u0, v0 - a, S.F.top - V.y, V.y - S.F.top + 0.2)); }
      for (const [a0, a1, y0, y1] of S.F.solid) for (const a of [a0, a1]) for (let y = max(y0, -0.45); y <= y1 + 1e-6; y += 0.06) for (const s of [-0.25, 0, 0.25]) { V.set(S.w.x + sin(S.w.h) * a + cos(S.w.h) * (s + lat), y, S.w.z + cos(S.w.h) * a - sin(S.w.h) * (s + lat)); R.deep = max(R.deep, M.depth(p.rig, V.x, V.y, V.z)); }
    }
    // 箱子两边的板：身子和尾巴都不穿出去
    if (!S) for (const s of [-0.66, 0.66]) for (let z = -0.8; z <= 0.9; z += 0.1) for (const y of [0.15, 0.4, 0.65]) { const a = f.a, X0 = f.x + (s * cos(a) + z * sin(a)) * u, Z0 = f.z + (z * cos(a) - s * sin(a)) * u; R.wall = max(R.wall, M.depth(p.rig, X0, f.y + y * u, Z0)); }
    return outs();
  }); R.in = p.c.y === p.y0 && H.navs[0].clearance(p.c.x, p.c.z) > 0; return R;
}
function sound(R) {
  const { id } = R; assert.ok(R.ok, id + ' 没进来 ' + R.p.status); assert.ok(R.in, id + ' 没落在窝里'); assert.ok(R.n > 60, id + ' 没爬，一下就进去了 ' + R.n); assert.equal(R.grab, 3, id + ' 两只前爪没都搭上沿'); assert.ok(R.paw < 0.025, id + ' 前爪离上沿 ' + R.paw);
  assert.ok(R.deep < 0.045, id + ' 身子进围栏 ' + R.deep); assert.ok(R.tail < 0.035, id + ' 尾巴切过横木 ' + R.tail); assert.ok(R.wall < 0.045, id + ' 身子进箱板 ' + R.wall); assert.ok(R.move < 0.14, `${id} 有一帧挪了 ${R.move}（${R.when}）`);
}
module.exports = { open, arrive, sound }; if (require.main !== module) return;

const T = {
  async 五种房子都爬进来() {
    const M = await X; const near = []; for (const type of HOUSES) for (const size of [[1440, 900], [390, 844], [844, 390]]) { const R = arrive(M, { type, size }); if (!R.far) { near.push(type + ' ' + size.join('x')); continue; } sound(R); R.run(4); assert.ok(!R.p.over, R.id + ' 尾巴还当自己在外面'); R.H.dispose(); }
    console.log('     桌上腾不出走路的地方，还紧挨着围栏放的：', near.join('，') || '没有'); assert.ok(near.length <= 3, near.join()); assert.ok(!near.some((q) => q.includes('1440')), '电脑上都放得开');
  },
  async 每只大鼠和仓鼠都会() {
    const M = await X; for (const i of [6, 7, 8]) { const R = arrive(M, { type: 'wood', i, quick: i === 7 }); sound(R); R.H.dispose(); } for (const [key, i] of [['syrian', 9], ['pearl', 10], ['striped', 11]]) for (const size of [[1440, 900], [390, 844]]) { const R = arrive(M, { key, i, size, quick: true }); assert.ok(R.far, R.id + ' 放不开'); sound(R); R.H.dispose(); }
  },
  async 箱子不压桌上的东西() {
    const M = await X; for (const type of HOUSES) for (const size of [[1440, 900], [1024, 768], [390, 844]]) { const { H, run, box: f } = open(M, { type, size }); if (!f.far) { H.dispose(); continue; } run(3); const id = type + ' ' + size.join('x');
      for (const [q, r] of [[f, 0.9], [f.mouth, 0.6]]) { assert.ok(!H.desk.items.some((o) => H.desk.over(o, q.x, q.z, r * H.unit)), id + ' 压着本子'); assert.ok(!H.pantry.near(q.x, q.z, r * H.unit), id + ' 压着储物架'); assert.ok(!H.car.spot || !H.car.keepOff(q.x, q.z, r * H.unit), id + ' 顶着小车'); } H.dispose(); }
  },
  async 半路跳过或打断() {
    const M = await X; for (const n of [10, 60, 120]) for (const how of ['跳过', '去布置', '抱起来']) {
      const R = arrive(M, { type: 'wood', stop: true }), { H, p, J, run } = R, id = how + ' ' + n; assert.ok(run(60, () => p.scaling), id + ' 没爬'); run(n / 30); assert.ok(p.scaling, id); if (how === '跳过') J.arrived(); else if (how === '去布置') H.endJoin(); else p.evict(0);
      run(how === '跳过' ? 0.2 : 1); assert.ok(!p.scaling && !p.settleAt && !p.action.sole && !p.action.surface, id + ' 没收拾'); assert.ok(p.c.y === p.y0 && H.navs[p.lv].clearance(p.c.x, p.c.z) > 0, id + ' 不在窝里'); assert.ok(J.out || !H.joining, id + ' 还在等'); run(40); assert.ok(!H.box && !p.over, id + ' 箱子没收走'); H.dispose();
    }
  },
};
(async () => { let bad = 0; for (const [n, f] of Object.entries(T)) { if (process.argv[2] && !n.includes(process.argv[2])) continue; const t = Date.now(); try { await f(); console.log('ok  ', n, ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.slice(0, 700)); } } if (!bad) console.log('全部通过'); process.exit(bad ? 1 : 0); })();
