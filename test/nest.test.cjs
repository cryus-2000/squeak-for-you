// 小窝摆家具的规矩：楼梯口腾得出来、帮我摆不挡楼梯、楼上腾地方。不开画面，只跑真的规则。npm test 会一起跑，也能单独跑
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
// 找地方摆的那几处看钟：到点就算了。电脑正忙的时候钟走得快、活干得少，会平白说摆不下。这儿改看自己真用掉的时间
performance.now = () => process.cpuUsage().user / 1000;
globalThis.innerWidth ??= 1440; globalThis.innerHeight ??= 900;
const code = require('esbuild').buildSync({
  stdin: { contents: `export { Home } from './src/home/home.js'; export * as A from './src/ui/arrange.js'; export { CATALOG, DEFAULTS } from './src/home/furniture.js'; export { HOMES } from './src/pets.js'; export * as L from './src/home/levels.js'`, resolveDir: root },
  bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'dataurl' },
}).outputFiles[0].text;
const m = new Module('nest'); m._compile(code, path.join(root, 'nest.bundle.cjs'));
const { Home, A, CATALOG, DEFAULTS, HOMES, L } = m.exports;
// 没有画面的窝：place 只记位置，别的都是真的
function nest(items, lvs = 1) {
  const h = Object.create(Home.prototype);
  Object.assign(h, {
    key: 'rats', data: HOMES[0], unit: 1, size: HOMES[0].size, lvs, items: [], pets: [], spins: [], treats: [], papers: [], shelved: [], view: { lv: null }, editing: true, scene: { add() {}, remove() {} }, save() {}, setFloor() {}, mark() {},
    sync(f) { f.a = (f.r * Math.PI) / 2; },
    place(p) { const f = { ...p, a: 0, def: CATALOG[p.key], group: { traverse() {}, position: { set() {} }, rotation: {}, userData: {} } }; f.spots = f.def.spots.map((s) => ({ ...s, taken: [], door: null })); this.items.push(f); this.sync(f); return f; },
  });
  for (const p of items) h.place(p); h.refresh(); return h;
}
const list = (s) => s.trim().split(/\s+/).map((q) => { const [key, x, z, r] = q.split(','); return { key, x: +x, z: +z, r: +r }; });
const spots = (h) => JSON.stringify(h.items.map((f) => [f.key, f.x, f.z, f.r, f.lv || 0].join()).sort());
const sound = (h) => { for (const f of h.items) { assert(!h.overlaps(f), f.key + '叠着'); assert.equal(h.problem(f), null, f.key); } };
// 2.0 存档里挤满了的一楼，楼梯口都挡着
const CROWDED = [
  'house,-6,0.5,1 shelf,-0.75,-3.5,0 hammock,5.75,-3.5,0 wheel,-5.5,-3.5,0 box,0,-1,0 dig,2.25,3.25,1 peas,6.25,3.5,0 tunnel,-1.75,3.75,1 bed,6,0.25,2 bowl,2.75,0,2 bottle,-6.75,3.75,1 chew,-2,2.25,0 millet,3,-4.25,0 lantern,-7,2.75,0',
  'house,-5.25,-3.25,0 shelf,2.75,-3.5,0 wheel,-1.5,-3.5,0 hammock,-6.25,3,1 box,4,-0.5,0 peas,2.75,3.5,1 dig,-0.75,3.25,1 bed,5.5,3.25,2 tunnel,-1.25,0.25,1 bowl,-3.25,3.5,0 bottle,-6.75,-0.25,1 chew,7,-3.25,1 millet,5.5,-4.25,0 lantern,7,-0.75,1',
].map(list);

const tests = {
  '小窝：挤满的一楼也腾得出楼梯口，一件不少'() {
    const moved = CROWDED.map((items) => {
      const h = nest(items); h.lvs = 2; assert.equal(h.doorFree(), false); h.lvs = 1;
      let r = h.freeDoor(), t = 0; while (!r.ok && !A.clearDoor(h)) { assert.equal(spots(h), spots(nest(items))); assert(++t < 5); } // 随机着摆，一回没成就再来一回
      assert.equal(h.items.length, items.length); h.lvs = 2; h.refresh(); assert(h.doorFree()); sound(h); return r.ok ? r.moved.length : '全部';
    });
    return '挪了 ' + moved.join('、') + ' 件';
  },
  '小窝：楼梯口挡着的时候帮我摆，摆完就能上楼'() {
    for (const items of CROWDED) { const h = nest(items); h.shut = true; assert(A.arrange(h)); assert.equal(h.lvs, 1); h.lvs = 2; h.refresh(); assert(h.doorFree()); sound(h); }
  },
  '小窝：楼上刚搭好，大件也放得进去'() {
    for (const [key, lv] of [['dig', 1], ['house', 1], ['tunnel', 1], ['box', 1], ['shelf', 1], ['stone', 1], ['stone', 2], ['tunnel', 2], ['pocket', 1], ['mushroom', 1]]) {
      const h = nest([...DEFAULTS.rats, ...L.KITS[1], ...L.KITS[2]], 3), n = h.items.length, f = h.autoPlace(key, null, lv) || h.squeeze(key, lv, 500) || A.squeeze(h, key, lv);
      assert(f, `${lv} ${key}`); assert.equal(f.lv, lv); assert.equal(h.items.length, n + 1); sound(h);
    }
  },
  '小窝：楼上送的几件，门口前面都留着转身的地方'() {
    for (const n of [2, 3]) {
      const h = nest([...DEFAULTS.rats, ...L.KITS[1], ...(n > 2 ? L.KITS[2] : [])], n);
      for (const f of h.items.filter((q) => q.lv && q.spots.length)) assert(h.lane(f, h.on(f.lv)) >= 0, n + ' ' + f.key);
      sound(h);
    }
    // 门冲着墙、对着栏杆的，得说进不去
    for (const [key, x, z, r, lv] of [['bed', -3.5, -0.75, 1, 1], ['box', 5.75, -3.5, 0, 2]]) {
      const h = nest(DEFAULTS.rats, 3), f = h.place({ key, x, z, r, lv }); h.refresh();
      assert.match(h.problem(f) || '', /门口太窄/, key);
    }
  },
  '小窝：腾不出地方就一切照旧'() {
    const h = nest([...DEFAULTS.rats, ...L.KITS[1], ...L.KITS[2]], 3), was = spots(h);
    assert.equal(A.squeeze(h, 'dig', 2), null); assert.equal(spots(h), was); // 三楼小，挖挖盆放不下
    const f = h.items.find((q) => q.key === 'house'); assert.equal(A.fitIn(h, f, 2), false); assert.equal(spots(h), was);
  },
};
module.exports = tests;
if (require.main === module) { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { console.log('ok  ', n, f() || ''); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } } process.exitCode = bad ? 1 : 0; }
