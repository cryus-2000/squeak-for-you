// node test/car.test.cjs [名字里的几个字]   桌上的小木车：五种房子、三种屏幕都有地方停，手机一打开就看得见、点得着，怎么指都撞不着东西，走过去也不穿过桌上的东西，每只大鼠两只前爪真的握着横杆、身子圆圆的，开完回到窝里
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }; dice(1);
const X = (() => { // 和 pals.test.cjs 一样：要显卡的那一句换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Home } from './src/home/home.js'; export { PETS } from './src/pets.js'; export { depth, samples } from './src/home/body.js'; export { RIG, styleOf } from './src/home/car.js'; export { stance } from './src/home/driver.js'; export * as path from './src/home/car-path.js'; export { carOf } from './src/home/plans/car.js'; export * as route from './src/home/car-route.js'; export { houseOf, pensOf } from './src/home/car-ground.js'; export { createVisit } from './src/ui/visit.js'; export { placesOf } from './src/home/where.js'; export * as goto from './src/home/car-goto.js'; export { pick } from './src/ui/drive-pick.js'; export { rectDistance } from './src/home/nav.js'; export { SIZE } from './src/home/pantry.js'; export { createSim } from './src/sim/sim.js'; export * as store from './src/store.js'; export { LINES, OWN } from './src/sim/copy.js'; export { createDrive } from './src/ui/drive.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('car'); m._compile(r.outputFiles[0].text, path.join(root, 'car.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.Image = class { set src(v) { this.width = this.height = 256; } decode() { return Promise.resolve(); } addEventListener() {} };
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
const screen = (w, h) => Object.assign(globalThis, { innerWidth: w, innerHeight: h, window: globalThis }); screen(1440, 900);
const FLOORS = { flat: 1, wood: 3, book: 4, green: 3, tree: 4, van: 4 }, SCREENS = { wide: [[1440, 900], [1024, 768]], low: [[844, 390]], tall: [[390, 844]] };
function nest({ Home }, { type = 'wood', seed = 3, folk = [0, 1, 2, 3, 4, 5, 6, 7, 8], key = 'rats', look = {}, more = {} } = {}) {
  dice(seed); const care = { food: 0.9, water: 0.9, clean: 0.9 }, ev = [], [w, h] = [innerWidth, innerHeight];
  const H = new Home(key, { renderer: { domElement: { width: w, height: h }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getHouse: () => (type === 'flat' ? 'wood' : type), getCare: () => care, getLayout: () => null, getLook: () => look, getBond: () => 3, getDesk: () => ({ gifts: true, unread: false }), getPantry: () => ({ snacks: [], stock: {}, bedding: 'paper', open: '', grain: 1, keep: none, say: none }), sound: none, stopSound: none, save: none, event: (k, d) => ev.push([k, d]), notify: none, lite: false, night: false, getFloors: () => FLOORS[type], residents: () => folk, ...more });
  H.pad = h > w ? { t: 100, r: 0, b: 132, l: 0 } : h < 500 ? { t: 20, r: 34, b: 60, l: 34 } : { t: 36, r: 57, b: 110, l: 57 };
  return { H, ev, run(secs, look) { for (let i = 0; i < secs * 30; i++) { H.frame(1 / 30); if (look?.()) return true; } return false; } };
}
const { hypot, sin, cos, max, min, abs } = Math;
module.exports = { X, nest, screen, dice, gap, FLOORS, SCREENS };
if (require.main !== module) return;
const KINDS = Object.keys(FLOORS), each = function* () { for (const type of KINDS) for (const [kind, L] of Object.entries(SCREENS)) for (const s of L) yield { type, kind, s }; };
const ready = (w) => { w.run(1); const p = w.H.pets[0]; p.need.energy = 0.9; w.run(30, () => w.H.car.can(p, true) && !p.queue); return p; };
// 车身四角和边上的点，有没有哪个进了桌上哪样东西里；离最近的多远
function gap(H, M) {
  const c = H.car, p = c.pos, P = H.pantry, out = []; for (const [x, y, r] of M.path.discs(p)) {
    let d = 9; const rect = (x0, z0, a, w, dd) => (d = min(d, M.rectDistance({ x: x0, z: z0, a, w, d: dd }, x, y)));
    for (const q of H.desk.items) rect(q.x, q.z, q.r, q.size[0] * q.s, q.size[2] * q.s); if (P.key) rect(P.root.position.x, P.root.position.z, P.root.rotation.y, (M.SIZE[0] / 2) * P.k, (M.SIZE[2] / 2) * P.k); for (const [a, b, w, dd] of c.plan.box) rect(a, b, 0, w, dd);
    for (const [a, b, r] of H.desk.taken(true)) if (!c.plan.box.some(([u, v, w, dd]) => abs(u - a) < w && abs(v - b) < dd)) d = min(d, hypot(a - x, b - y) - r); for (const q of M.houseOf(H, c)) d = min(d, M.rectDistance(q, x, y)); // 车开得到房子两边去，房子、楼梯、花盆都算
    d = min(d, hypot(c.yard.dish.x - x, c.yard.dish.z - y) - 0.24); out.push(d - 0.62); // 0.62：车身中线到最外边
  } return min(...out);
}
// 走在桌上的那只，身子有没有哪儿进了东西里：最深多少、是哪样。身子表面一圈圈的点加四只脚，跟书、本子、储物架、小牌子、停着的车一样样比
function bump(H, M, p) {
  const c = H.car, P = H.pantry, y = c.y, L = H.desk.items.map((q) => [q.key, q.x, q.z, q.r, q.size[0] * q.s, q.size[1] * q.s, q.size[2] * q.s]), q = c.at(0, 0, 0.38); L.push(['车', q.x, q.z, c.pos.h, 0.59, 0.5, 0.87]); if (P.key) L.push(['储物架', P.root.position.x, P.root.position.z, P.root.rotation.y, (M.SIZE[0] / 2) * P.k, M.SIZE[1] * P.k, (M.SIZE[2] / 2) * P.k]);
  let d = -9, who = ''; const A = M.samples(p.rig), pts = [...p.rig.feet.map((f) => [f.world.x, f.world.y, f.world.z])]; for (let i = 0; i < A.length; i += 3) pts.push([A[i], A[i + 1], A[i + 2]]);
  for (const [k, x, z, a, w, h, l] of L) for (const [X, Y, Z] of pts) { if (Y - y > h) continue; const e = -M.rectDistance({ x, z, a, w, d: l }, X, Z); if (e > d) { d = e; who = k; } } return [d, who];
}
const tests = {
  async '叫来的那只正往这边走着就等它，不半路换人'() {
    const M = await X; let came = 0; for (const [type, s, seed] of [['flat', [1440, 900], 3], ['tree', [1440, 900], 4], ['tree', [1440, 900], 5], ['flat', [390, 844], 2], ['wood', [390, 844], 3], ['van', [390, 844], 1]]) {
      screen(...s); const w = nest(M, { type, seed: seed * 13 }), H = w.H, c = H.car; w.run(8 + seed * 5); for (const p of H.pets) p.need.energy = max(p.need.energy, 0.7); w.run(120, () => !c.rider && !c.coming); let p = null; assert.ok(w.run(20, () => (p = c.call(null)))); let at = { ...p.c }, idle = 0, t = 0, off = 0, up = p.lv; const id = type + ' ' + s.join('x');
      const ok = w.run(90, () => { t += 1 / 30; const q = c.rider || c.coming?.p; if (q && q !== p) { assert.ok(off || up || idle > 3 || t > 21, `${id} ${p.pet.name}正走着就换成${q.pet.name}了，${t.toFixed(1)} 秒`); p = q; at = { ...q.c }; idle = 0; } off = p.doing !== 'drive'; up = p.lv; if (hypot(p.c.x - at.x, p.c.z - at.z) > 0.31) { at = { ...p.c }; idle = 0; } else idle += 1 / 30; return !!c.rider?.scaling; }); assert.ok(ok, id + ' 没来'); came++; H.dispose();
    } screen(1440, 900); assert.equal(came, 6);
  },
  async '五种房子、每种屏幕都有地方停；跑道不压储物架、书和本子，也不贴着围栏'() {
    const M = await X; for (const { type, kind, s } of each()) {
      screen(...s); const w = nest(M, { type }), H = w.H, c = H.car, id = type + ' ' + s.join('x'); w.run(4); assert.ok(c.spot && c.show === 1, id + ' 没地方停'); assert.equal(c.kind, kind); const { field, dish, tail } = c.yard;
      for (const [x, z, r] of [field, [tail.x, tail.z, 0.5], [dish.x, dish.z, 0.24]]) { assert.ok(!H.pantry.near(x, z, r), id + ' 压着储物架'); assert.ok(c.out(x, z) - r > c.plan.edge - 0.01, id + ' 贴着围栏'); for (const q of H.desk.items) assert.ok(!H.desk.over(q, x, z, r), id + ' 压着 ' + q.key); }
      assert.ok(hypot(dish.x - field[0], dish.z - field[1]) > field[2] + 0.24, id + ' 碟子在跑道里'); c.map(); for (const p of H.pets) assert.ok(c.gate(p), id + ' ' + p.pet.name + ' 翻不出去');
    } screen(1440, 900);
  },
  async '手机和平板竖着、横着，一打开整辆车都看得见，点得着，不在按钮底下'() {
    const M = await X, V = [[390, 844], [390, 664], [360, 640], [320, 568], [412, 780], [430, 932], [768, 1024], [820, 1180], [844, 390], [667, 375], [740, 360]]; for (const type of KINDS) for (const s of V) {
      screen(...s); const [w, h] = s, n = nest(M, { type }), H = n.H, c = H.car, id = type + ' ' + s.join('x'); if (h < 500) H.pad = { t: 0.05 * h, r: 0.04 * w, b: 69, l: 0.04 * w }; /* 横着的时候按钮从底下算起 64 高 */ n.run(4); let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (const x of [-0.55, 0.55]) for (const [y, z] of [[0, -0.5], [0.4, -0.3], [0, 1.2], [0.45, 1.2], [1, 0.78]]) { const [X, Y] = H.screen(c.at(x, y, z)); a = min(a, X); d = max(d, X); b = min(b, Y); e = max(e, Y); }
      const low = h - H.pad.b, seen = (min(d, w) - max(a, 0)) * (min(e, low) - max(b, H.pad.t)) / ((d - a) * (e - b)); assert.ok(seen > (h < 500 ? 0.85 : 0.999), `${id} 只露出 ${(seen * 100) | 0}%`); assert.ok(d - a > 34 && e - b > 28, `${id} 太小 ${d - a | 0}x${e - b | 0}`); assert.ok(c.hit((a + d) / 2, (b + min(e, low)) / 2), id + ' 点不着'); assert.ok(c.lift < 0.101, id + ' 窝往上挪太多'); assert.ok(H.pets.some((p) => c.gate(p)), id); H.dispose();
    } screen(1440, 900);
  },
  async '怎么乱指都撞不着：碟子、书、储物架、花箱、围栏'() {
    const M = await X; let least = 9, stuck = 0; for (const { type, s } of each()) {
      screen(...s); const w = nest(M, { type }), H = w.H, c = H.car, id = type + ' ' + s.join('x'); w.run(4); c.map(); c.begin({ ...M.styleOf(H.pets[3].pet, 3), lead: 1e9 }); const step = () => { c.trip.frame(1 / 30); return c.step(1 / 30); }; let g = null, still = 0; const D = c.yard.dish;
      for (let i = 0; i < 30 * 60; i++) { if (i % 24 === 0) g = Math.random() < 0.35 ? { x: D.x, z: D.z } : { x: c.yard.T.c.x + (Math.random() - 0.5) * 16, z: c.yard.T.c.z + (Math.random() - 0.6) * 12 }; c.hand = { ...g, fast: 1 }; const was = { ...c.pos }; step(); const d = gap(H, M); least = min(least, d); assert.ok(d > -0.005, `${id} 第 ${i} 步离得只剩 ${d.toFixed(3)}`); const v = hypot(c.pos.x - was.x, c.pos.z - was.z); assert.ok(v < 0.16, '车跳了一下'); still = v < 1e-4 && hypot(g.x - was.x, g.z - was.z) > 1.2 ? still + 1 : 0; stuck = max(stuck, still); }
      assert.ok(stuck < 30, id + ' 卡住了 ' + stuck); // 松手以后自己找得回来
      c.hand = null; let home = false; for (let i = 0; i < 30 * 40 && !home; i++) { const was = { ...c.pos }; home = step(); assert.ok(gap(H, M) > -0.005, id + ' 回来的路上碰着了'); assert.ok(hypot(c.pos.x - was.x, c.pos.z - was.z) < 0.16); } assert.ok(home, id + ' 没停回去'); assert.ok(hypot(c.pos.x - c.spot[0], c.pos.z - c.spot[1]) < 1e-6);
    } screen(1440, 900); console.log('     最近的一回离 ' + least.toFixed(3));
  },
  async '走去开车、吃完走回来：身子不穿过书、本子、储物架，也不穿过停着的车'() {
    const M = await X, bad = []; let trips = 0, worst = -9; for (const { type, s } of each()) for (const seed of [61, 62]) {
      screen(...s); const i = (seed * 2 + trips) % 9, w = nest(M, { type, seed, folk: [i, (i + 4) % 9] }), H = w.H, c = H.car, id = `${type} ${s.join('x')} ${seed}`; w.run(3); let p = null; ready(w); w.run(60, () => (p = c.call(H.pets[0]))); assert.ok(p, id + ' ' + H.pets.map((q) => q.status)); let gone = false, deep = [-9, '']; for (const q of H.pets) { const am = q.deskWalk; q.deskWalk = function* (x, z, v) { assert.ok(c.path(this.c, { x, z }, this.r), id + ' 没路'); yield* am.call(this, x, z, v); }; }
      const ok = w.run(200, () => { if (c.rider) p = c.rider; const o = p.outing; if (o) { gone = true; if (!p.riding) { const q = bump(H, M, p); if (q[0] > deep[0]) deep = [...q, p.status]; } } return gone && !o; }); assert.ok(ok, id + ' ' + p.status); trips++; worst = max(worst, deep[0]); if (deep[0] > 0.02) bad.push(id + ' ' + p.pet.name + ' ' + deep[0].toFixed(3) + deep.slice(1)); H.dispose();
    } screen(1440, 900); console.log(`     走了 ${trips} 趟，最挨近的一回 ${worst.toFixed(3)}`); assert.deepEqual(bad, []);
  },
  async '每只大鼠都开一趟：前爪一直在横杆上，后脚不滑，胸口不穿横杆，身子圆圆的，开完回到窝里'() {
    const M = await X, { RIG } = M, shape = []; for (let i = 0; i < 9; i++) {
      const type = KINDS[i % KINDS.length], w = nest(M, { type, seed: 11 + i, folk: [i] }), H = w.H, c = H.car, p = ready(w), S = M.styleOf(p.pet, i); assert.equal(c.call(p), p, p.pet.name); const said = new Set(), last = p.shown[2].clone(), V = last.clone(); let far = 0, slip = 0, deep = -9, jump = 0, on = 0, lean = 0, tail = 0, gone = false, tall = 0, tuck = 9;
      const ok = w.run(150, () => {
        const o = p.outing; said.add(p.status); jump = max(jump, p.shown[2].distanceTo(last)); last.copy(p.shown[2]);
        if (o?.on) { on++; if (o.up === 1 && on > 30) { const J = p.rig.joint, q = p.rig.sp.joints, e = p.rig.bones[1].elements; let l = 0; for (let j = 0; j < 4; j++) l += J[j].distanceTo(J[j + 1]); tall = max(tall, l / (q[4] - q[0]) / hypot(e[0], e[1], e[2])); } lean = max(lean, abs(o.lean)); for (const s of [0, 1]) { const a = p.action.paw[s], b = p.rig.feet[2 + s].world, h = p.action.hind[s], f = p.rig.feet[s].world; far = max(far, hypot(a.x - b.x, a.y + 0.012 * p.k - b.y, a.z - b.z)); slip = max(slip, hypot(h.x - f.x, h.z - f.z)); } }
        if (p.riding) for (let x = -0.4; x <= 0.41; x += 0.1) { c.at(x, RIG.bar, RIG.at, V); deep = max(deep, M.depth(p.rig, V.x, V.y, V.z) + RIG.thick); }
        if (p.riding && o.spent) { const T = p.rig.tailPts, a = T[0]; for (const q of T) tuck = min(tuck, (a.x - q.x) * sin(p.h) + (a.z - q.z) * cos(p.h)); } // 倒着退下来，尾巴一直在屁股后头
        if (o && !o.crossing) for (const q of p.rig.tailPts) tail = max(tail, c.y - q.y); if (o) gone = true; return gone && !o && !p.busy;
      });
      const n = p.pet.name; assert.ok(ok, n + ' 没回来：' + p.status); assert.ok(on > 60, n); assert.ok(far < 0.03, n + ' 前爪离横杆 ' + far.toFixed(3)); assert.ok(slip < 0.03, n + ' 后脚滑了 ' + slip.toFixed(3)); assert.ok(deep < 0, n + ' 穿了横杆 ' + deep.toFixed(3)); assert.ok(jump < 0.34, n + ' 一帧挪了 ' + jump.toFixed(2)); assert.ok(tail < 0.03, n + ' 尾巴进了桌子 ' + tail.toFixed(3)); assert.ok(tuck > -0.06, n + ' 下车时尾巴折到肚子底下 ' + tuck.toFixed(2)); assert.ok(lean > 0.02, n + ' 转弯没歪身子'); assert.ok(tall < 0.76, n + ' 站得又细又长 ' + tall.toFixed(2)); assert.ok(!p.rig.plump, n + ' 下了车还缩着'); shape.push(tall.toFixed(2));
      assert.ok(!p.busy && !p.lv && abs(p.c.y - p.y0) < 0.05 && H.navs[0].clearance(p.c.x, p.c.z) > 0.2, n + ' 没落在窝里'); assert.deepEqual(w.ev.filter((e) => e[0] === 'drive').map((e) => e[1].pet), [i]); assert.ok(!c.rider && !c.treat, n); w.run(16); assert.ok(c.treat, '碟子没补上');
      assert.equal([...said].some((q) => q.includes('歇着')), !!S.flop, n); assert.equal([...said].some((q) => q.includes('晃晃头')), !!S.sway, n);
    } console.log('     身子比平常短圆多少（1 是平常走路的样子）' + shape.join(' '));
  },
  async '半路打断：去布置、抱到跟前、关掉画面，车都回原处，鼠好好地在窝里'() {
    const M = await X; for (const how of ['edit', 'evict', 'dispose']) for (const at of ['on', 'crossing', 'riding']) {
      const w = nest(M, { type: 'wood', seed: 5, folk: [8, 0] }), H = w.H, c = H.car; ready(w); /* 两只都在爬楼梯就等一等再叫 */ assert.ok(w.run(90, () => c.call()), how + at + ' 叫不来'); assert.ok(w.run(120, () => { const o = c.rider?.outing; return at === 'riding' ? c.rider?.riding && !o.on : o?.[at]; }), how + at); const p = c.rider; w.run(0.3);
      if (how === 'edit') { H.setEditing(true, 0); w.run(1); H.setEditing(false); } else if (how === 'evict') p.evict(); else { H.dispose(); continue; } w.run(2); assert.ok(!c.rider && !p.outing && !p.riding, how + at); assert.ok(hypot(c.pos.x - c.spot[0], c.pos.z - c.spot[1]) < 1e-6); assert.ok(p.c.y > -0.05 && H.navs[0].clearance(p.c.x, p.c.z) > 0.1, how + at); w.run(5);
    }
  },
  async '你叫了就一定有一只来开：楼上的走下来，半路让了路、被喊去玩的接着来'() {
    const M = await X; for (const type of KINDS) for (const [k, s] of [[1440, 900], [390, 844]].entries()) { const seed = 1 + 3 * k;
      screen(...s); const w = nest(M, { type, seed }), c = w.H.car; w.run(8); for (const p of w.H.pets) p.need.energy = 0.9; assert.ok(c.call(), type); assert.ok(w.run(125, () => c.rider?.outing?.on), `${type} ${s.join('x')} ${seed} 没有谁来`);
    } screen(1440, 900);
  },
  async '没说要谁，就挑一楼离得近的；它走岔了换一只；开完了再叫，等它回窝就换下一只'() {
    const M = await X; screen(390, 844); let up = 0, n = 0; for (const type of ['wood', 'book', 'tree']) for (const seed of [1, 2, 3, 4, 5, 6]) { const w = nest(M, { type, seed }), c = w.H.car; w.run(12); for (const p of w.H.pets) p.need.energy = 0.9; const down = w.H.pets.some((p) => !p.lv && p.free && c.can(p, true)), p = c.call(); if (p && down) { n++; up += p.lv > 0; } w.H.dispose(); } assert.ok(n > 4 && !up, `${n} 回里有 ${up} 回叫了楼上的`);
    // 界面那一头：说了什么、镜头里看不看得见它
    const said = [], ui = { size: '', note: (t) => said.push(t), dock: { refresh: none } }; Object.assign(globalThis, { addEventListener: none, matchMedia: () => ({ matches: false }) }); Object.assign(document, { addEventListener: none, documentElement: { dataset: {} } });
    for (const type of ['flat', 'green', 'book', 'van']) {
      const w = nest(M, { type, seed: 9 }), H = w.H, c = H.car; H.view.zoom = 1; w.run(6); for (const p of H.pets) p.need.energy = 0.9; let shut = 0, wait = [0, 0], ride = [0, 0]; const D = M.createDrive({ ui, done: () => { shut = 1; } }); said.length = 0; let why = 1; w.run(30, () => !(why = D.start(H))); assert.ok(!why, why); const low = innerHeight - H.pad.b, seen = (v) => { const [x, y] = H.screen(v); return x > 8 && x < innerWidth - 8 && y > 40 && y < low; };
      let t = 0; assert.ok(w.run(130, () => { D.frame(H, 1 / 30); assert.ok(!shut, type + ' 提前收了'); const p = c.rider || c.coming?.p; if (++t > 50 && p && !p.outing?.on) { wait[0]++; wait[1] += seen(p.shown[2]); if (!p.lv) assert.match(D.say, /正过来/); } return p?.outing?.on; }), type + ' 没来'); assert.ok(wait[1] > wait[0] * 0.9, `${type} 等的时候它 ${wait} 帧里看不见`);
      c.style = { ...M.styleOf(H.pets[3].pet, 3), lead: 40 }; assert.match(D.say, /点一下/); let k = 0; w.run(16, () => { const L = [[382, 400], [8, 400], [195, 120], [195, 690]]; D.lead(...L[(k++ / 80 | 0) % 4]); D.frame(H, 1 / 30); ride[0]++; ride[1] += seen(c.at(0, 0.5, 0.35)); return !c.rider?.outing?.on; }); D.let(); assert.ok(k > 300 && ride[1] === ride[0], `${type} 栗子开得快，车出了画面 ${ride}`);
      assert.ok(w.run(120, () => { D.frame(H, 1 / 30); return c.rider?.outing?.spent; })); const last = c.rider; assert.equal(c.going, null); assert.equal(c.call(), null); D.stop(H); said.length = 0; assert.equal(D.start(H), null); assert.match(said[0], /刚开完，等它回了窝/); assert.doesNotMatch(D.say, /按住/); shut = 0; let next = null; assert.ok(w.run(60, () => { D.frame(H, 1 / 30); return (next = c.coming?.p) || shut; }), type); assert.ok(!shut && next !== last, type + ' 没叫来下一只'); assert.match(said[said.length - 1], /我们等它/);
      if (type === 'green') { said.length = 0; const p = next; c.can = ((f) => (q, a) => q !== p && f.call(c, q, a))(c.can); p.interrupt(p.wait(20), 'loaf'); assert.ok(w.run(40, () => { D.frame(H, 1 / 30); return D.who !== p; })); assert.ok(said.some((l) => l.includes('换' + M.PETS[D.who.index].name + '来开')), said.join()); } H.dispose();
    } screen(1440, 900);
  },
  async '黑豆趴着的时候你按住了，一秒左右就开起来'() {
    const M = await X, w = nest(M, { type: 'wood', seed: 4, folk: [2] }), c = w.H.car; ready(w); assert.ok(c.call()); assert.ok(w.run(150, () => c.rider?.status.includes('歇着') && c.pace === 0)); const p = c.rider; let n = 0; assert.ok(w.run(3, () => { c.hand = { x: c.pos.x + 3 * sin(c.pos.h + 0.4), z: c.pos.z + 3 * cos(c.pos.h + 0.4), fast: 0.4 }; n++; return c.pace > 0.3; }), p.status); assert.ok(n < 45, n + ' 帧');
  },
  async '围栏上的小相机不扎进储物架的罐子里，也不收起来'() {
    const M = await X; for (const s of [[1440, 900], [390, 844], [844, 390]]) for (const type of ['wood', 'book', 'green', 'tree', 'van']) { screen(...s); const { H, run } = nest(M, { type, folk: [0, 3], more: { snap() {}, mayShoot: () => true } }), S = H.snapper; run(4); const id = type + ' ' + s.join('x'); assert.ok(S.at !== null, id + ' 相机收起来了'); assert.ok(!H.pantry.near(...S.front(S.at), 0.1), id + ' 相机扎进储物架'); if (type === 'book' && s[0] < s[1]) assert.ok(abs(S.root.position.x - 1.35) > 1.4, id + ' 相机离翻围栏那处太近'); H.dispose(); } screen(1440, 900);
  },
  async '要搭侧屋了：外头那只收了旗子就往回开，回了窝才算没有谁在外头'() {
    const M = await X, w = nest(M, { type: 'wood', seed: 4, folk: [0] }), c = w.H.car; ready(w); assert.equal(c.recall(), null); assert.ok(c.call()); assert.equal(c.recall(), w.H.pets[0]); assert.ok(w.run(150, () => c.rider?.outing?.on)); const Y = c.yard.p; c.trip.send({ x: Y.x + 6, z: Y.z + 3 }); assert.ok(w.run(40, () => c.trip.mode === 'there'));
    assert.equal(c.recall(), c.rider); assert.ok(!c.trip.goal && c.homeward); let t = 0; assert.ok(w.run(90, () => { t++; return !c.recall(); }), c.rider?.status); assert.ok(hypot(c.pos.x - Y.x, c.pos.z - Y.z) < 0.01, '车没停回原处'); { const p = w.H.pets[0]; assert.ok(!p.scaling && w.H.navs[0].clearance(p.c.x, p.c.z) > 0.1, '还没落进窝里 ' + JSON.stringify([!!p.busy, !!p.outing, !!p.scaling, p.c.x, p.c.z, p.status])); }
  },
  async '开完记进日记，也更熟一点；你带过路的更多；每只都有自己的一句；旧存档照样能开'() {
    const M = await X, bond = (s, i) => s.state.pets[i].xp; let all = ''; for (let i = 0; i < 9; i++) {
      assert.ok(M.OWN[i].drive.every((l) => l.includes(M.PETS[i].name))); const up = []; for (const led of [false, true]) { const s = M.createSim({ save: M.store.readSave({ v: 3, here: 4095, pats: 4095, steps: 12 }), now: () => 1.77e12, random: () => 0.3 }), was = bond(s, i); s.event('drive', { pet: i, led, home: 'rats' }); up.push(bond(s, i) - was); const d = JSON.stringify(s.state.diary); assert.ok(d.includes((led ? 'led:' : 'drive:')), d.slice(0, 200)); all += d; } assert.ok(up[0] > 0 && up[1] > up[0], M.PETS[i].name + up);
    }
    // 窝里热闹的时候也不能漏：每只每天头一趟你带着开的
    { let t = 1.77e12; const s = M.createSim({ save: M.store.readSave({ v: 3, here: 4095, pats: 4095, steps: 12 }), now: () => t, random: () => 0.3 }), led = () => s.state.diary.filter((q) => q.id.startsWith('led:')).length; for (const k of ['groom', 'huddle', 'nose', 'chase', 'nap', 'toy']) for (let i = 0; i < 4; i++) { t += 1000; try { s.event(k, { pet: i, with: [(i + 1) % 9], home: 'rats' }); } catch {} } t += 1000; const n0 = s.state.diary.length; assert.ok(n0 > 0); s.event('drive', { pet: 3, led: true, home: 'rats' }); assert.equal(led(), 1); t += 1000; s.event('drive', { pet: 3, led: true, home: 'rats' }); assert.equal(led(), 1); s.event('drive', { pet: 5, led: true, home: 'rats' }); assert.equal(led(), 2); const n = s.state.diary.length; s.event('drive', { pet: 6, led: false, home: 'rats' }); assert.equal(s.state.diary.length, n, '自己开的还是越写越稀'); }
    const s = M.createSim({ save: M.store.readSave({ v: 3, here: 4095 }), now: () => 1.77e12, random: () => 0.3 }), n = JSON.stringify(s.state.diary); s.event('drive', { pet: 9, home: 'syrian' }); assert.equal(JSON.stringify(s.state.diary), n); assert.doesNotMatch(all, /undefined|\{a\}/);
  },
  async '仓鼠不开；自己接来的大鼠开；没人叫的时候也会自己去'() {
    const M = await X; const solo = nest(M, { key: 'syrian', type: 'flat', folk: [9] }); solo.run(2); assert.ok(!solo.H.car); let went = 0; for (let seed = 1; seed < 6 && !went; seed++) { const w = nest(M, { type: 'flat', seed, folk: [3, 8, 1] }); w.run(200, () => { for (const p of w.H.pets) p.need.energy = max(p.need.energy, 0.7); return (went = w.H.car.rider ? 1 : 0); }); } assert.ok(went, '没有谁自己去开');
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [n, f] of Object.entries(tests)) { if (only && !n.includes(only)) continue; dice(1); const t = Date.now(); try { await f(); console.log('ok   ' + n + ' ' + ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL ' + n, '\n', String(e.stack).slice(0, 700)); } } if (bad) process.exit(1); console.log('全部通过'); })();
