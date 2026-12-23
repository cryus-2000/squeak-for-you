// 多层小窝的数据对不对：送的东西摆得下、每条坡道和每件家具都走得到、留着走路的地方没挡住。npm test 会一起跑，也能单独跑
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({
  stdin: { contents: `export * as L from './src/home/levels.js'; export { Nav, flood, rectDistance } from './src/home/nav.js'; export { CATALOG, DEFAULTS } from './src/home/furniture.js'; export { GOODS, GROUND, most } from './src/sim/goods.js'; export { PETS } from './src/pets.js';`, resolveDir: root },
  bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl' },
}).outputFiles[0].text;
const m = new Module('levels'); m._compile(code, path.join(root, 'levels.bundle.cjs'));
const { L, Nav, flood, rectDistance, CATALOG, DEFAULTS, GOODS, GROUND, most, PETS } = m.exports, { abs, cos, sin, max, PI } = Math;
const box = ({ key, x, z, r = 0 }) => { const [w, d] = CATALOG[key].size, a = (r % 2 ? d : w) / 2, b = (r % 2 ? w : d) / 2; return [x - a, x + a, z - b, z + b]; };
const turn = (p, x, z) => { const a = ((p.r || 0) * PI) / 2, c = cos(a), s = sin(a); return { x: p.x + x * c + z * s, z: p.z - x * s + z * c, a }; };
const R = (() => { const rats = PETS.filter((p) => !p.hamster); return rats[0].body.radius * max(...rats.map((p) => p.scale)) * 1.06 + 0.06; })(); // 和窝里 problem() 用的一样
// 一层楼的地图。Nav 以 0 为中心，所以先把这层挪到中间
function floorOf(lv, floors, items) {
  const [x0, x1, z0, z1] = L.walkOf(lv), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, move = (q) => ({ ...q, x: q.x - cx, z: q.z - cz });
  const solids = [...L.solidsOf(lv, floors), ...items.flatMap((p) => CATALOG[p.key].solids.map(([x, z, w, d, a = 0]) => { const q = turn(p, x, z); return { x: q.x, z: q.z, a: q.a + a, w, d }; }))].map(move);
  const nav = new Nav([x1 - x0, z1 - z0], solids, 0.2); return { nav, at: (x, z) => move({ x, z }), from(x, z) { const q = move({ x, z }), see = flood(nav, q, R); return (a, b) => { const w = move({ x: a, z: b }); return see(w.x, w.z); }; }, room(x, z) { const w = move({ x, z }); return nav.clearance(w.x, w.z); } };
}
// 这层所有的门口和坡道口，从第一个坡道口出发都到得了
function walkable(lv, floors, items) {
  const f = floorOf(lv, floors, items), ends = L.linksOf(floors).flatMap((l) => [l.from === lv && l.line[0], l.to === lv && l.line.at(-1)].filter(Boolean)), see = f.from(ends[0][0], ends[0][2]);
  for (const e of ends) assert(see(e[0], e[2]), `${lv} 坡道口走不到`);
  for (const p of items) { const doors = CATALOG[p.key].spots.flatMap((s) => [s.from, s.to].filter(Boolean)).map((q) => turn(p, ...q)), ok = doors.map((q) => f.room(q.x, q.z) >= R && see(q.x, q.z)); assert(['bowl', 'peas', 'chew'].includes(p.key) ? ok.some(Boolean) : ok.every(Boolean), `${lv}/${floors} 走不到${p.key}`); }
}

const tests = {
  '楼层：几只大鼠几层，尺寸对得上'() {
    assert.deepEqual([0, 5, 6, 7, 8, 9].map(L.openFloors), [1, 1, 2, 2, 2, 3]);
    L.LV.forEach((l, i) => { const [a, b, c, d] = l.rect, w = l.walk; assert(a < b && c === L.BACK && d === l.front); assert(w[0] >= a && w[1] <= b && w[2] >= c && w[3] <= d, i); }); assert.equal(L.rectOf(3), null);
    for (const [k, r] of L.RAMPS.entries()) { assert.equal(r.a[1] - L.LV[r.from].y < 0.05, true); assert.equal(r.b[1], L.LV[r.to].y); const l = L.LINKS[k]; assert.deepEqual([l.from, l.to], [r.from, r.to]); const len = Math.hypot(r.b[0] - r.a[0], r.b[2] - r.a[2]), deg = (Math.atan2(r.b[1] - r.a[1], len) * 180) / PI; assert(deg < 30.2, deg); }
    // 坡道上那一段的中线在坡道正中间
    for (const [k, l] of L.LINKS.entries()) { const r = L.RAMPS[k], dx = r.b[0] - r.a[0], dz = r.b[2] - r.a[2], n = Math.hypot(dx, dz); for (const [x, y, z] of l.line) { const t = ((x - r.a[0]) * dx + (z - r.a[2]) * dz) / n / n; if (t < 0.02 || t > 0.98) continue; assert(abs((x - r.a[0]) * dz - (z - r.a[2]) * dx) / n < 0.06); assert(abs(y - 0.07 - r.a[1] - t * (r.b[1] - r.a[1])) < 0.12, `${k} ${y}`); } }
    for (const l of L.LINKS) for (const [e, lv] of [[l.line[0], l.from], [l.line.at(-1), l.to]]) { const w = L.walkOf(lv); assert(e[0] >= w[0] && e[0] <= w[1] && e[2] >= w[2] && e[2] <= w[3]); assert(abs(e[1] - L.LV[lv].y - L.LV[lv].cloth) < 0.02); }
  },
  '楼层：送的东西摆得下，坡道和门口都走得到'() {
    assert.deepEqual(GROUND, DEFAULTS.rats);
    for (const floors of [2, 3]) for (let lv = 0; lv < floors; lv++) {
      const items = lv ? L.KITS[lv] : GROUND; for (const p of items) { assert.equal(p.lv || 0, lv); assert.equal(L.trouble(p.key, lv, box(p), floors), null, `${floors} 层 ${p.key}`); }
      for (const p of items) for (const q of items) if (p !== q) { const a = box(p), b = box(q); assert(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], p.key + q.key); }
      walkable(lv, floors, items);
    }
    for (const p of GROUND) assert.equal(L.trouble(p.key, 0, box(p), 1), null);
  },
  '楼层：留着走路的地方把坡道口护住了，一层的时候什么都不拦'() {
    for (let lv = 0; lv < 3; lv++) assert.equal(L.keepOf(lv, 1).length + L.solidsOf(lv, 1).length, 0);
    for (const floors of [2, 3]) for (const l of L.linksOf(floors)) for (const [e, lv] of [[l.line[0], l.from], [l.line.at(-1), l.to]]) assert(L.keepOf(lv, floors).some(({ rect: [a, b, c, d] }) => e[0] >= a && e[0] <= b && e[2] >= c && e[2] <= d), `${l.from} ${lv}`);
    assert.equal(L.keepOf(1, 2).length, 1); assert.equal(L.solidsOf(1, 3).length, 2); assert.equal(L.trouble('chew', 0, [6, 7, 3.6, 4.6], 1), null); assert.equal(L.trouble('chew', 0, [6, 7, 3.6, 4.6], 2), L.SAY.keep);
    // 护住的地方外面随便摆，坡道口仍然走得到：每层拿一件大的到处试
    let n = 0; for (const [floors, lv] of [[2, 0], [2, 1], [3, 1], [3, 2]]) { const [x0, x1, z0, z1] = L.rectOf(lv); for (const key of ['bed', 'box', 'house']) for (let r = 0; r < 2; r++) for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) { const p = { key, x, z, r }; if (L.trouble(key, lv, box(p), floors)) continue; const f = floorOf(lv, floors, [p]); for (const l of L.linksOf(floors)) for (const [e, at] of [[l.line[0], l.from], [l.line.at(-1), l.to]]) if (at === lv) { const w = f.at(e[0], e[2]), k = f.nav.nearest(w.x, w.z, R); assert(k >= 0); const d = Math.hypot(f.nav.X(k % f.nav.nx) - w.x, f.nav.Z(Math.floor(k / f.nav.nx)) - w.z); assert(d < 0.75, `${floors} ${lv} ${key} ${x},${z} ${d}`); } n++; } }
    return n + ' 处';
  },
  '楼层：哪层能摆什么'() {
    const at = (key, lv, x, z, floors) => L.trouble(key, lv, box({ key, x, z, r: 0 }), floors);
    assert.equal(at('wheel', 1, 3, -2, 2), L.SAY.wheel); for (const k of ['bowl', 'bottle', 'peas']) assert.equal(at(k, 1, 3, -2, 2), L.SAY.food); assert.equal(at('bed', 1, 3, -2, 1), L.SAY.shut); assert.equal(at('bed', 2, 3, -2.5, 2), L.SAY.shut);
    assert.equal(at('bed', 1, 3, 0, 2), L.SAY.out[1]); assert.equal(at('bed', 2, 0, -2.5, 3), L.SAY.out[2]); assert.equal(at('bed', 0, 7, 0, 2), '超出围栏了');
    assert.equal(at('shelf', 1, 0, -2, 2), null); assert.equal(at('shelf', 1, -5.2, -1.5, 2), L.SAY.low); assert.equal(at('shelf', 1, 3, -2, 3), L.SAY.low); assert.equal(at('shelf', 2, 3, -2.5, 3), L.SAY.low); assert.equal(at('shelf', 1, -3.2, -0.6, 3), null); assert.equal(at('shelf', 0, 0, 0, 3), null);
    assert(abs(L.ceiling(0, 0, -2, 2) - 3.8) < 1e-9); assert(abs(L.ceiling(1, 3, -2, 3) - 3) < 1e-9); assert.equal(L.ceiling(0, 0, 3, 2), Infinity); assert(L.ceiling(1, 7.5, -2, 2) >= 2.3 && L.ceiling(1, 0, -2, 2) > 5); assert.equal(L.ceiling(0, 0, 0, 1), Infinity);
    for (const g of GOODS) if (g.only !== 'hamster') { let ok = 0; for (let x = -7; x <= 7; x += 0.25) for (let z = -4.5; z <= 0.5; z += 0.25) for (let r = 0; r < 2; r++) if (!L.trouble(g.key, 1, box({ key: g.key, x, z, r }), 3)) ok++; assert.equal(ok > 0, L.allowed(g.key, 1), g.key); }
    // 三层全放满也不超过存档里 60 件的上限
    assert(GOODS.filter((g) => g.only !== 'hamster').reduce((n, g) => n + most(g, false, 3), 0) <= 60);
  },
};
module.exports = tests;
if (require.main === module) { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { console.log('ok  ', n, f() || ''); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } } process.exitCode = bad ? 1 : 0; }
