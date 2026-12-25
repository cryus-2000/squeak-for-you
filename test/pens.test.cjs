// node test/pens.test.cjs [名字里的几个字]   同一张桌上的三只仓鼠窝和五座房子的侧屋，小车都认得：绕得开、点得着；开到布丁家门口，里头那只跑过来扒着围栏，两只隔着围栏看看闻闻
const assert = require('assert'), path = require('path'), T = require('./car.test.cjs'), { X, nest, screen, dice, FLOORS } = T, { Vector3, Matrix4 } = require(path.join(__dirname, '../node_modules/three'));
const { hypot, abs, min, max, sin, cos, ceil } = Math, DT = 1 / 30, KINDS = Object.keys(FLOORS), WING = { wood: 4, book: 5, green: 4, tree: 5, van: 5 }, SIZES = [[1440, 900], [844, 390], [390, 844]], PET = { syrian: 9, pearl: 10, striped: 11 };
const inside = (S, x, z) => S.reduce((d, q) => min(d, hypot(max(abs(x - q.x) - q.w, 0), max(abs(z - q.z) - q.d, 0))), 9);
// 坐着的那只用个空架子顶着，只看车
const alone = (M, w, i = 3) => { const c = w.H.car; c.map(); c.begin(M.styleOf(M.PETS[i], i)); c.rider = { outing: { on: true, car: c }, r: 0.4, shown: [] }; return () => { c.trip.frame(DT); return c.step(DT); }; };
const tests = {
  async '仓鼠窝自己摆在桌上的东西，都在小车绕开的那一片里'() {
    const M = await X; for (const s of [...SIZES, [1024, 768]]) for (const [key, i] of Object.entries(PET)) for (const table of ['oak', 'snow']) {
      screen(...s); const w = nest(M, { key, folk: [i], look: { table } }), H = w.H, id = key + ' ' + s.join('x') + ' ' + table; w.run(3); const rats = nest(M, {}), at = M.placesOf('wood')[key], S = M.pensOf(rats.H, rats.H.car.kind).filter((q) => q.pen === key).map((q) => ({ ...q, x: q.x - at.x, z: q.z - at.z })), P = H.pantry, L = []; assert.equal(M.pensOf(H, 'wide').length, 0);
      if (P.key) L.push(['储物架', P.root.position.x, P.root.position.z, P.root.rotation.y, (M.SIZE[0] / 2) * P.k, (M.SIZE[2] / 2) * P.k]); for (const q of H.desk.items) L.push([q.key, q.x, q.z, q.r, q.size[0] * q.s, q.size[2] * q.s]); assert.ok(L.length > 0 || s[0] === 390, id);
      for (const [k, x, z, a, u, v] of L) for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const X0 = x + p * u * cos(a) + q * v * sin(a), Z0 = z - p * u * sin(a) + q * v * cos(a); assert.ok(inside(S, X0, Z0) < 0.12, `${id} ${k} 露在外头 ${X0.toFixed(2)},${Z0.toFixed(2)}`); } H.dispose(); rats.H.dispose();
    } screen(1440, 900);
  },
  async '侧屋搭起来了才算；画出来的侧屋、花箱、沙袋都在里头'() {
    const M = await X, V = [new Vector3(), new Vector3(), new Vector3()]; for (const [type, n] of Object.entries(WING)) for (const on of [0, 1]) {
      const w = nest(M, { type, folk: [0], more: { getFloors: () => n - 1 + on } }), H = w.H, c = H.car, id = type + (on ? ' 侧屋' : ''); w.run(4); c.map(); assert.equal(!!H.annex, !!on); const S = [...M.houseOf(H, c), ...c.trip.G.things], [x0, x1, z0, z1] = H.plan.LV[H.plan.wing].rect, mid = [(x0 + x1) / 2, (z0 + z1) / 2]; assert.equal(M.houseOf(H, c).some((q) => q.key === 'house' && abs(q.x - mid[0]) < 0.4 && abs(q.z - mid[1]) < 0.4), !!on, id);
      const skip = new Set(); H.scene.updateMatrixWorld(true); for (const r of [H.pantry.root, H.desk.root, c.root, c.plate, c.shade, c.stile.root, H.room.table, H.room.patch, ...H.pets.map((p) => p.rig.group)]) r?.traverse((o) => skip.add(o)); let most = 0, where = '';
      H.scene.traverse((o) => { const P = o.isMesh && !skip.has(o) && o.geometry?.attributes?.position; if (!P) return; for (let q = o; q; q = q.parent) if (!q.visible) return; const I = o.geometry.index, N = I ? I.count : P.count, ms = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { const m = new Matrix4(); o.getMatrixAt(i, m); return m.premultiply(o.matrixWorld); }) : [o.matrixWorld];
        for (const m of ms) for (let i = 0; i + 2 < N; i += 3) { V.forEach((v, j) => v.fromBufferAttribute(P, I ? I.getX(i + j) : i + j).applyMatrix4(m)); const lo = min(V[0].y, V[1].y, V[2].y), hi = max(V[0].y, V[1].y, V[2].y); if (hi < -0.4 || lo > 1.3) continue; const l = max(V[0].distanceTo(V[1]), V[1].distanceTo(V[2]), V[0].distanceTo(V[2])), K = min(8, max(1, ceil(l / 0.4))); if (l > 30) continue;
          for (let a = 0; a <= K; a++) for (let b = 0; a + b <= K; b++) { const u = a / K, t = b / K, q = 1 - u - t, x = V[0].x * q + V[1].x * u + V[2].x * t, y = V[0].y * q + V[1].y * u + V[2].y * t, z = V[0].z * q + V[1].z * u + V[2].z * t; if (y < -0.4 || y > 1.3) continue; let d = 9; for (const s of S) { d = min(d, M.rectDistance(s, x, z)); if (d <= 0.05) break; } if (d > most) { most = d; where = [x, y, z].map((v) => v.toFixed(2)).join(); } } } });
      assert.ok(most < 0.2, `${id} 有一处没算进去，出去 ${most.toFixed(2)}，在 ${where}`); H.dispose();
    }
  },
  async '每种房子、有没有侧屋、三种屏幕：开得到布丁家门口，后两家太远就停在最近的地方说一声，都开得回来'() {
    const M = await X, secs = []; let least = 9; for (const type of KINDS) for (const n of WING[type] ? [0, WING[type]] : [0]) for (const s of SIZES) {
      screen(...s); const w = nest(M, { type, ...(n ? { more: { getFloors: () => n } } : {}) }), H = w.H, c = H.car, t = c.trip, id = [type, n ? '侧屋' : '', s.join('x')].join(' '); w.run(4); const step = alone(M, w, n ? 7 : 3), at = M.placesOf(H.type).syrian, go = () => { const end = step(); least = min(least, t.G.ready ? t.G.clear(c.pos.x, c.pos.z) : 9); return end; };
      for (const key of n ? ['syrian'] : ['syrian', 'striped']) {
        t.word = null; assert.ok(t.send({ pen: key })); let f = 0; while (t.mode !== 'there' && f++ < 30 * 60) go(); assert.equal(t.mode, 'there', id + key); assert.equal(t.word.k, key === 'syrian' ? 'by' : 'pen', id + key); if (key !== 'syrian') continue; secs.push(f * DT);
        const nose = c.at(0, 0, 0.6), front = at.z + 3.75; assert.ok(nose.x > at.x - 0.5 && nose.x < at.x + 6.2, id + ' 没停在门口 ' + (nose.x - at.x).toFixed(1)); assert.ok(nose.z - front > 0.5 && nose.z - front < 3.2, id + ' 离围栏 ' + (nose.z - front).toFixed(2)); assert.ok(cos(c.pos.h) < 0.35, id + ' 背对着人家'); }
      t.leave(); let home = false; for (let i = 0; i < 30 * 70 && !home; i++) home = go(); assert.ok(home, id + ' 没开回来'); c.rider = null; H.dispose();
    } screen(1440, 900); secs.sort((a, b) => a - b); console.log(`     开到布丁家：一半在 ${secs[secs.length >> 1] | 0} 秒以内，最长 ${secs.at(-1) | 0}；离东西最近 ${least.toFixed(2)}`); assert.ok(secs.at(-1) < 42); assert.ok(least > 0.6);
  },
  async '点得着那三只窝，房子前头和桌上的东西照旧'() {
    const M = await X; const w = nest(M, { type: 'wood' }), H = w.H, c = H.car; w.run(4); alone(M, w); c.trip.ground(); const P = M.placesOf('wood'); for (const key of Object.keys(PET)) { const { x, z } = P[key]; H.point({ az: 0.34, el: 0.5, d: 30, x, z, y: 0.5, sx: 0, sy: 0 }); assert.deepEqual(M.pick(H, 720, 450), { pen: key }, key); assert.equal(M.pick(H, 720, 890)?.pen, undefined); } H.dispose();
  },
  async '到了门口：里头那只跑过来扒着上沿，两只互相看着；车走了它就下来。睡着的不叫醒'() {
    const M = await X; for (const [i, sleepy, s] of [[3, 0, [1440, 900]], [7, 0, [390, 844]], [0, 1, [1440, 900]]]) {
      screen(...s); const w = nest(M, { type: 'wood', folk: [i], seed: 7 + i }), h = nest(M, { key: 'syrian', folk: [9], seed: 4 }), H = w.H, c = H.car, t = c.trip, q = h.H.pets[0], id = M.PETS[i].name; h.H.warm = true; h.run(2); w.run(1); const p = H.pets[0]; p.need.energy = 0.9; if (sleepy) { q.interrupt = () => assert.fail('把睡着的叫起来了'); Object.defineProperty(q, 'asleep', { get: () => true }); }
      const homes = new Map([['rats', H], ['syrian', h.H]]), V = M.createVisit({ row: { place: (o) => M.placesOf('wood')[o.key] }, homes, warm: () => assert.fail('早就搭好了') }), both = (n, ok) => { for (let k = 0; k < n * 30; k++) { H.frame(DT); V.frame(H, DT); if (t.mode === 'go' || t.mode === 'there' || ok === 'out') h.H.frame(DT); if (ok?.call?.()) return true; } return false; };
      assert.ok(both(40, () => { p.need.energy = 0.9; return c.call(p); })); assert.ok(both(150, () => c.rider?.outing?.on), id); assert.ok(t.send({ pen: 'syrian' })); assert.ok(both(60, () => t.mode === 'there'), id + ' 没到'); const said = new Set(); let up = 0, paw = 0, look = 0, deep = -9, n = 0;
      both(20, () => { said.add(p.status); if (t.mode !== 'there') return true; if (c.host?.state === 'up' && q.lean?.u >= 5) { up++; for (const f of [2, 3]) { const y = q.rig.feet[f].world.y; paw = max(paw, abs(y - 1.11)); } const a = q.rig.mouthPoint(), o = q.rig.joint[4], at = M.placesOf('wood').syrian, J = p.rig.joint[4], d1 = [a.x - o.x, a.z - o.z], d2 = [J.x - at.x - o.x, J.z - at.z - o.z]; if (n++ > 40) look += Math.acos((d1[0] * d2[0] + d1[1] * d2[1]) / hypot(...d1) / hypot(...d2)) < 0.8; } });
      if (sleepy) { assert.ok([...said].some((v) => v.includes('睡着呢')), [...said].join()); assert.equal(up, 0); } else { assert.ok(up > 90, `${id} 只扒了 ${(up / 30).toFixed(1)} 秒`); assert.ok(paw < 0.1, id + ' 布丁的前爪离上沿 ' + paw.toFixed(2)); assert.ok(look > 0.75 * (n - 41), `${id} 布丁没看它，${n} 帧里只看了 ${look}`); assert.ok([...said].some((v) => v.includes('互相闻闻')) && [...said].some((v) => v.includes('你看我')), [...said].join()); assert.ok(both(12, () => { h.H.frame(DT); return q.doing !== 'host'; }), id + ' 布丁还扒着'); assert.equal(c.host, null); }
      assert.ok(both(120, () => !c.rider), id + ' 没回窝'); H.dispose(); h.H.dispose();
    } screen(1440, 900);
  },
  async '每一种层数、有没有侧屋、三种屏幕，大的小的都翻得出去；从头到尾不碰侧屋和搭过去的绳桥、木板'() {
    const M = await X, seg = (x, z, a, b) => { const u = b[0] - a[0], v = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * u + (z - a[2]) * v) / (u * u + v * v || 1))); return hypot(x - a[0] - t * u, z - a[2] - t * v); };
    for (const type of KINDS) for (let n = 1; n <= (WING[type] || 1); n++) for (const s of SIZES) {
      screen(...s); const { H, run } = nest(M, { type, more: { getFloors: () => n } }), c = H.car, id = [type, n, '层', s.join('x')].join(' '); run(4); c.map(); assert.equal(!!H.annex, n === WING[type], id); const W = H.annex && H.plan.LV[H.plan.wing].rect, L = H.annex ? H.plan.links.filter((l) => l.wing) : [];
      for (const p of H.pets) { const g = c.gate(p), who = id + ' ' + p.pet.name; assert.ok(g, who + ' 翻不出去'); for (let t = 0; t <= 1; t += 0.05) {
        const x = g.x + (g.xo - g.x) * t, z = g.zi + (g.zo - g.zi) * t; if (W) assert.ok(hypot(max(W[0] - x, 0, x - W[1]), max(W[2] - z, 0, z - W[3])) > p.r + 0.1, who + ' 蹭着侧屋');
        for (const l of L) { const q = l.line?.length ? l.line : [l.ramp.a, l.ramp.b]; for (let j = 1; j < q.length; j++) if (min(q[j - 1][1], q[j][1]) < 1.8) assert.ok(seg(x, z, q[j - 1], q[j]) - l.w / 2 > p.r + 0.1, who + ' 蹭着去侧屋的路'); }
      } } H.dispose();
    } screen(1440, 900);
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [n, f] of Object.entries(tests)) { if (only && !n.includes(only)) continue; dice(1); const t = Date.now(); try { await f(); console.log('ok   ' + n + ' ' + ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL ' + n, '\n', String(e.stack).slice(0, 900)); } } if (bad) process.exit(1); console.log('全部通过'); })();
