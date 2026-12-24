// node test/homes.test.cjs   五种房子真的搭起来住一会儿：几层楼换一回垫料、送的家具摆得下、没铺垫料的地方不说刨垫料、自带的窝出来不被弹开、
//   树屋的坡道不堵、食物架不出画、仓鼠在碗边坐稳了装粮
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }, real = Math.random; dice(1);
const X = (() => { // 要显卡的只有一句：拿房间照出环境光。换成空的，别的都是真的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Home } from './src/home/home.js'; export { settle } from './src/home/here.js'; export { TYPES, planOf } from './src/home/plans/index.js'; export { Pantry } from './src/home/pantry.js'; export { createSim } from './src/sim/sim.js'; export { enroll } from './src/own.js'; export * as store from './src/store.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('homes'); m._compile(r.outputFiles[0].text, path.join(root, 'homes.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
function nest({ Home, settle, planOf }, type, seed = 3, key = 'rats', floors, rats = key === 'rats' ? 9 : 20) {
  dice(seed); settle(type); const P = planOf(type), care = { food: 0.9, water: 0.9, clean: 0.9 };
  const h = new Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getHouse: () => type, getCare: () => care, getLayout: () => (key === 'rats' ? P.kitAt(2).map((q) => ({ ...q })) : null), getBond: () => 3, sound: none, stopSound: none, save: none, event: none, notify: none, lite: false, night: false, getFloors: () => floors || (key === 'rats' ? P.most : 1), residents: () => Array.from({ length: rats }, (_, i) => i) });
  return { h, care, run(secs, look) { for (let i = 0; i < secs * 30; i++) { h.frame(1 / 30); look?.(); } } };
}
const tests = {
  async /* 放头一条：从同一颗种子开始，改以前会堵 */ '树屋住满十二只：坡道口不堵死，没有谁被硬挪走'() { const M = await X; M.enroll(['小葵', '年年', '芝麻'].map((name, i) => ({ name, coat: ['husky', 'beigeCap', 'chocDots'][i], ear: 'dumbo', fur: 'plain', mood: ['play', 'cuddle', 'dig'][i], spot: 'ear' }))); for (const s of [4, 1]) { const w = nest(M, 'tree', s, 'rats', 4, 15); assert.equal(w.h.pets.length, 12); w.run(450); assert(!w.h.jams && !w.h.evicted, `种子 ${s} 堵了 ${w.h.jams} 回，挪了 ${w.h.evicted} 只`); } M.enroll([]); },
  async '几层楼都换得了垫料：浪头一层层铺过去，铺完就停'() {
    const M = await X; for (const t of M.TYPES) { const w = nest(M, t), L = w.h.room.litter, P = M.planOf(t); assert.equal(w.h.lvs, P.most, t); assert(L.fronts.length >= P.most, t); w.run(1); w.care.clean = 0.2; w.run(1); w.care.clean = 1; w.run(0.5); assert(L.busy, t); w.run(9); assert(!L.busy, t); }
  },
  async '晚上灯都亮，快快地换楼层也不报错'() {
    const M = await X; for (const t of M.TYPES) { const { h } = nest(M, t), on = () => { let k = 0; h.scene.traverse((o) => { if (o.isPointLight && o.parent) k += o.intensity; }); return k; }, go = (d) => { for (let i = 0; i < 40; i++) h.room.update(i / 10, 0.1, d, 0, {}, () => d); return on(); }; const day = go(0), night = go(1); assert(night > day + 5, `${t} 白天 ${day} 晚上 ${night}`); for (let i = 0; i < 12; i++) { h.room.house.show(i % h.lvs, false); h.room.update(i / 10, 0.02, 1, 0, {}, () => 1); } }
  },
  async '每层都问得出哪儿摆得下：留空的地方是圆的也算'() {
    const M = await X; for (const t of M.TYPES) { const { h } = nest(M, t), f = h.items.find((q) => !q.fixed), was = [f.x, f.z, f.r]; let n = 0; for (let lv = 0; lv < h.lvs; lv++) for (const [, x, z] of h.places(f, lv, was)) { n++; assert(Number.isFinite(x + z), t); } assert(n > 0, t); }
  },
  async '送的那几样摆在哪儿，规矩都认'() {
    const M = await X; for (const t of M.TYPES.slice(1)) { const { h } = nest(M, t); for (const f of h.items.filter((q) => !q.fixed)) assert(!h.problem(f), `${t} ${f.key} lv${f.lv || 0} ${h.problem(f)}`); }
  },
  async '脚下是什么就说什么：花房和露营车不刨垫料'() {
    const M = await X; for (const t of ['green', 'van', 'book']) { const w = nest(M, t, 5), said = new Set(); w.run(150, () => w.h.pets.forEach((p) => said.add(p.status + (p.lv ? '+' : '')))); const bed = [...said].filter((s) => /垫料/.test(s)); assert(t === 'book' || !bed.length, t + bed); assert(!bed.some((s) => s.endsWith('+')), t + bed); assert(![...said].some((s) => /undefined|object/.test(s))); assert.equal(w.h.room.floor.visible, !!M.planOf(t).bed, t); }
  },
  async '抽屉和画册坡道算自带的窝自己的，刚出来的不弹开'() {
    const M = await X, { h } = nest(M, 'book'), f = h.items.find((q) => q.fixed && q.key === 'drawer'), S = h.navs[0].solids.filter((s) => s.f === f); assert.equal(S.length, f.def.solids.length * 2); assert.deepEqual(h.navs[0].push(-2.8, 4.3, 0.4, f), [0, 0]); assert.notDeepEqual(h.navs[0].push(-2.8, 4.3, 0.4), [0, 0]);
  },
  async '仓鼠在碗边装粮：坐下以后身子一点不动，嘴真的碰到粮，不进碗里'() {
    const M = await X; for (const key of ['syrian', 'pearl', 'striped']) for (const seed of [1, 2]) {
      const w = nest(M, 'wood', seed, key), { h } = w, p = h.pets[0], bowl = h.items.find((q) => q.key === 'bowl'), at = () => [2, 4].map((j) => ({ x: p.shown[j].x, z: p.shown[j].z })), off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); let picks = 0, was = null, move = 0, sunk = 0, miss = 0, dip = null, last = ''; p.choose = () => 'gather'; h.night = true;
      w.run(150, () => {
        if (w.care.food < 0.5) w.care.food = 1; Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 }); const on = /挑粮|塞/.test(p.status), now = at(); if (!on) { was = null; last = p.status; return; }
        if (/挑粮/.test(p.status) && p.action.mouth) { const m = p.rig.mouthPoint(); dip = [off(m, p.action.mouth), off(m, bowl) / h.unit]; } if (/塞/.test(p.status) && !/塞/.test(last)) { picks++; miss = Math.max(miss, dip[0]); assert(dip[1] < 0.6, `${key} 嘴没到碗里 ${dip[1]}`); was ||= now; }
        if (was) { now.forEach((q, i) => (move = Math.max(move, off(q, was[i])))); for (const c of p.circles()) if (c.at <= p.J[3]) sunk = Math.max(sunk, Math.hypot(...p.nav.push(c.x, c.z, c.r))); } last = p.status;
      }); assert(picks > 5, `${key} 只挑了 ${picks} 粒`); assert(move < 0.02, `${key} 装粮时挪了 ${move}`); assert(sunk < 0.05, `${key} 身子进了碗 ${sunk}`); assert(miss < 0.15, `${key} 嘴离粮 ${miss}`);
    }
  },
  async '绕着家具闻一圈：每一站都放得下整个身子'() {
    const M = await X; for (const t of M.TYPES) { const { h } = nest(M, t); for (const p of h.pets) for (const f of h.items.filter((q) => (q.lv || 0) === p.lv)) for (const q of p.circuit(f, 9)) { const a = Math.atan2(q.x - f.x, q.z - f.z); assert(p.nav.clearance(q.x + Math.sin(a) * p.rump, q.z + Math.cos(a) * p.rump) > p.r, `${t} ${f.key}`); } }
  },
  async '树屋的食物架：树再矮，左边也不出画'() {
    const M = await X, was = [innerWidth, innerHeight]; try { for (const [w, e] of [[1440, 900], [1024, 768], [844, 390], [390, 844], [360, 640]]) for (const n of [1, 2, 3, 4]) { Object.assign(globalThis, { innerWidth: w, innerHeight: e }); const { h } = nest(M, 'tree', 3, 'rats', n), A = h.anchor('shelf'), q = M.Pantry.prototype.lens.call({ home: h }, w / e < 0.85 ? 'window' : 'house', w / e < 0.85 ? { t: 96, r: 0, b: 132, l: 0 } : { t: e * 0.04, r: w * 0.04, b: 102, l: w * 0.04 }); assert(q.edges(A.x, A.z, A.a, A.k)[0] > 0, `${w}x${e} ${n} 层 ${q.edges(A.x, A.z, A.a, A.k)[0]}`); } } finally { Object.assign(globalThis, { innerWidth: was[0], innerHeight: was[1] }); }
  },
  async '订了吊床、人还在别的楼层或坡上：布一动不动，也不算躺着'() {
    const M = await X; let n = 0; for (const t of M.TYPES) { const { h } = nest(M, t), up = h.items.filter((q) => q.group.userData.cloth); for (const f of up) for (const p of h.pets) {
      const was = { lv: p.lv, link: p.link, slot: p.slot, busy: p.busy, inside: p.inside, shed: p.shed }, U = f.group.userData, low = () => { const P = U.cloth.geometry.attributes.position; let m = 0; for (let i = 0; i < P.count; i++) m = Math.max(m, Math.abs(P.getY(i) - U.rest[i])); return m; };
      const others = h.pets; h.pets = [p]; f.sagging = 0; for (let i = 0; i < U.rest.length; i++) { U.cloth.geometry.attributes.position.setY(i, U.rest[i]); }
      for (const [lv, link] of [[f.lv || 0, { L: h.links[0] }], [(f.lv || 0) + 1, null]]) { Object.assign(p, { lv, link, slot: { f }, busy: true, inside: null, shed: null }); assert(!p.lies(f), t); const a = low(); for (let i = 0; i < 20; i++) h.drape(f, 1 / 30); assert(Math.abs(low() - a) < 1e-6, t + ' 布动了 ' + low()); }
      Object.assign(p, { lv: f.lv || 0, link: null }); assert(p.lies(f)); Object.assign(p, was); h.pets = others; n++;
    } } assert(n > 9, '没有查到吊床');
  },
  async '正从吊床、窝里往下跳就被叫走：落到地上，不停在半空'() {
    const M = await X; for (const t of M.TYPES) { const { h } = nest(M, t); for (const p of h.pets) { p.put(p.c.x, p.c.z, p.h); p.lineUp(); for (const L of [p.ground, p.shown]) L.forEach((v, i) => v.copy(p.ground[i]).setY(p.y0 + 0.45)); Object.assign(p, { mode: 'track', busy: false, inside: null }); p.halt(); assert(Math.abs(p.c.y - p.y0) < 1e-6, t + ' 停在 ' + (p.c.y - p.y0)); } }
  },
  async '零食掉在哪儿都够得着：坡道底下、家具当中的，挪到走得到的地方'() {
    const M = await X; for (const t of M.TYPES) { const { h } = nest(M, t); for (let lv = 0; lv < h.lvs; lv++) { const nav = h.navs[lv], g = h.girth(), can = []; h.dropSpot(0, 0, 0.3, lv); for (let j = 0; j < nav.nz; j++) for (let i = 0; i < nav.nx; i++) if (nav.d[j * nav.nx + i] >= g && nav.main(nav.X(i), nav.Z(j))) can.push([nav.X(i), nav.Z(j)]); for (let x = -8; x <= 8; x += 0.5) for (let z = -5; z <= 5; z += 0.5) {
      const q = h.dropSpot(x, z, 0.3, lv); let d = 9; for (const [X, Z] of can) d = Math.min(d, Math.hypot(X - q.x, Z - q.z)); assert(d < 1.1, `${t} lv${lv} ${x},${z} 离走得到的地方 ${d}`);
    } } }
  },
  async '树根的根梢：家具的脚踩不上去，老鼠照样走得过去'() {
    const M = await X, { h } = nest(M, 'tree'), P = h.plan; let n = 0; const T = P.zonesOf(0, h.lvs).filter((q) => q.key === 'tip'); assert.equal(T.length, 9);
    for (const { disc: [x, z] } of T) { const out = [x + (x + 0.5) * 0.08, z + (z + 2.7) * 0.08]; const no = P.trouble('box', 0, null, h.lvs, [{ x: out[0], z: out[1], w: 0.05, d: 0.05, a: 0 }]); assert([P.say.trunk, P.floors[0].out].includes(no), no); n += no === P.say.trunk; assert(!P.solidsOf(0, h.lvs).some((s) => s.x === x && s.z === z)); }
    assert(n > 3);
  },
  async '不铺垫料的家不卖垫料，收拾说成打扫；仓鼠家照旧'() {
    const { createSim, store } = await X, full = { version: 1, guide: 99, here: 4095, steps: 400, pats: 4095, seeds: 900, floors: { want: 0, seen: 3 }, pets: Array.from({ length: 12 }, () => ({ xp: 300, used: {}, counts: {} })) };
    for (const t of ['wood', 'book', 'green', 'tree', 'van']) {
      const s = createSim({ save: store.readSave(JSON.parse(JSON.stringify(full))), now: () => 1.77e12 }); s.moveTo(t); const bed = !['green', 'van'].includes(t); assert.equal(s.beds('rats'), bed); assert.equal(s.shop('rats').some((g) => g.kind === 'bedding'), bed); assert.equal(s.buy('hemp', 'rats').ok, bed); assert(s.shop('syrian').some((g) => g.kind === 'bedding')); assert(s.buy('hemp', 'syrian').ok);
      assert.equal(s.state.bedding.use.rats, bed ? 'hemp' : 'paper'); assert.equal(/垫料/.test(JSON.stringify(s.tidy('rats'))), bed); s.state.homes.rats.clean = 0.16; assert.equal(s.comfort('rats').notes.some((n) => /垫料/.test(n)), bed, t); assert(s.clean('rats'));
    }
  },
};
(async () => { let bad = 0; for (const [k, f] of Object.entries(tests)) try { await f(); console.log('ok  ', k); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 4).join('\n')); } Math.random = real; console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
