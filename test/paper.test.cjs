// node test/paper.test.cjs   纸巾条不穿进别的东西里：铺在窝里的、散在地上的、叼在嘴里的，都往真的三角面上量
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {};
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; };
dice(1);
const X = (() => {
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const contents = `export { Home } from './src/home/home.js'; export { DEFAULTS } from './src/home/furniture.js'; export { planOf } from './src/home/plans/index.js'; export { KITS } from './src/home/levels.js'; export { cast, solid, shapeOf } from './src/home/shape.js'; export { ground } from './src/home/paper.js'; export { depth } from './src/home/body.js'; export * as S from './src/sim/styles.js'; export * as T from 'three';`;
  return require('esbuild').build({ stdin: { contents, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('paper'); m._compile(r.outputFiles[0].text, path.join(root, 'paper.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : /Gradient|Pattern/.test(k) ? () => ({ addColorStop: none, setTransform: none }) : k in t ? t[k] : none), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis, addEventListener: none, removeEventListener: none });
function nest(M, type = 'wood', key = 'rats', more = {}) {
  dice(3); const care = { food: 0.9, water: 0.9, clean: 0.95 }, P = M.planOf(type), rats = key === 'rats', lay = rats ? (type === 'wood' ? [...M.DEFAULTS.rats, ...M.KITS.flat()] : P.kitAt(P.stages.length - 1)) : null, n = rats ? P.openFloors(9) : 1;
  const h = new M.Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => care, getLayout: () => lay, getFloors: () => n, getHouse: () => type, residents: () => Array.from({ length: rats ? 9 : 20 }, (_, i) => i), getBond: () => 3, sound: none, stopSound: none, save: none, event: none, notify: none, lite: false, night: false, ...more });
  return h;
}
const flat = (M, mesh, mat) => { const p = mesh.geometry.attributes.position, ix = mesh.geometry.index, v = new M.T.Vector3(), out = []; for (let i = 0; i < Math.min(ix.count, mesh.geometry.drawRange.count); i++) { v.fromBufferAttribute(p, ix.getX(i)); if (mat) v.applyMatrix4(mat); out.push(v.x, v.y, v.z); } return out; };
const world = (M, m) => { let r = m; while (r.parent) r = r.parent; r.updateMatrixWorld(true); return flat(M, m, m.matrixWorld); };
// 有几条边穿过了这个面
const cuts = (M, S, t) => { let n = 0; for (let i = 0; i < t.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) if (M.cast(S, t[i + a], t[i + a + 1], t[i + a + 2], t[i + b] - t[i + a], t[i + b + 1] - t[i + a + 1], t[i + b + 2] - t[i + a + 2])) n++; return n; };
// 一层里家具的面，世界坐标
const furniture = (M, h, lv) => { const out = [], v = new M.T.Vector3(); for (const f of h.on(lv)) { f.group.updateMatrixWorld(true); f.group.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible || o.material.transparent || o.material.userData.thin) return; const p = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); } }); } return out.length ? M.solid(out) : null; };
// 这几条都贴着地、不碰家具
const lying = (M, h, L = h.papers) => { const S = []; for (const t of L) { const lv = t.lv || 0, tri = world(M, t.mesh); S[lv] ??= furniture(M, h, lv); assert.equal(S[lv] ? cuts(M, S[lv], tri) : 0, 0, `穿进家具 ${lv} 层 ${t.x.toFixed(2)},${t.z.toFixed(2)}`); for (let i = 0; i < tri.length; i += 3) { const g = M.ground(h, tri[i], tri[i + 2], lv), d = tri[i + 1] - g; assert.ok(d > -0.03 && d < 0.3, `离地 ${d.toFixed(3)}`); } } };

const TOP = { house: 0.62, bed: 1.4, pocket: 0.55, mushroom: 0.7, teapot: 0.7 }, tests = {
  async '铺在窝里的：每种窝、每种款式都贴着面，不穿过去'() {
    const M = await X, homes = { rats: nest(M), pearl: nest(M, 'wood', 'pearl') }; let n = 0;
    for (const key of Object.keys(TOP)) for (const { k } of M.S.STYLES?.[key] || M.S.stylesOf(key)) {
      const h = homes[key === 'teapot' ? 'pearl' : 'rats'], f = h.place({ key, x: 0, z: 0, r: 1, s: k, nest: 36 }), S = M.shapeOf(f), m = f.pile.m, cap = TOP[key]; assert.equal(f.pile.n, 36);
      const tri = flat(M, m); assert.ok(cuts(M, S, tri) <= 2, `${key} ${k} 穿过去 ${cuts(M, S, tri)} 处`);
      for (let i = 0; i < tri.length; i += 3) if (tri[i + 1] < cap) { const q = M.cast(S, tri[i], cap, tri[i + 2], 0, -cap - 0.05, 0); assert.ok(tri[i + 1] > (q ? cap - q.t * (cap + 0.05) : 0) - 0.003, `${key} ${k} 陷下去`); }
      h.remove(f); n++;
    }
    return n + ' 种';
  },
  async '散在地上的：五座房子每一层、仓鼠家，挨着家具扔也不穿'() {
    const M = await X; let n = 0;
    for (const [type, key] of [['wood', 'rats'], ['book', 'rats'], ['green', 'rats'], ['tree', 'rats'], ['van', 'rats'], ['wood', 'pearl']]) {
      const h = nest(M, type, key); for (let lv = 0; lv < h.lvs; lv++) { while (h.papers.length) h.takePaper(h.papers[0]); for (const f of h.on(lv).slice(0, 10)) { const a = h.footprint(f); h.dropPaper(f.x + a.w + 0.1, f.z + 0.2, lv); } n += h.papers.length; lying(M, h); }
    }
    return n + ' 条';
  },
  async '一小片地方扔十二条：谁也不穿谁，垫料里立着的碎料也戳不出来'() {
    const M = await X; let n = 0;
    for (const [type, key] of [['wood', 'pearl'], ['book', 'rats'], ['tree', 'rats']]) {
      const h = nest(M, type, key), v = new M.T.Vector3(), m = new M.T.Matrix4(), [x0, x1, z0, z1] = h.span(0); h.frame(1 / 60); for (const p of h.pets) p.rig.group.visible = false; while (h.papers.length) h.takePaper(h.papers[0]);
      let at = null; for (let x = x0 + 1; x < x1 - 1; x += 0.3) for (let z = z0 + 1; z < z1 - 1; z += 0.3) { const c = h.navs[0].clearance(x, z); if (h.footing(0, x, z) === 'bed' && (!at || c > at[2])) at = [x, z, c]; }
      for (let i = 0; i < 12; i++) h.dropPaper(at[0] + (Math.random() - 0.5) * 1.2, at[1] + (Math.random() - 0.5) * 1.2, 0);
      const S = h.papers.map((t) => M.solid(world(M, t.mesh))), T = h.papers.map((t) => world(M, t.mesh)); for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) assert.equal(cuts(M, S[j], T[i]), 0, `${type} ${j} 和 ${i} 互相穿`);
      const F = h.room.shavings, G = F.geometry.attributes.position, all = M.solid(T.flat()); let out = 0; for (let i = 0; i < F.count; i++) { F.getMatrixAt(i, m); for (let g = 0; g < G.count; g++) { v.fromBufferAttribute(G, g).applyMatrix4(m); if (M.cast(all, v.x, v.y, v.z, 0, -0.3, 0)) out++; } } assert.equal(out, 0, type + ' 碎料戳出来 ' + out); n += T.length;
    }
    return n + ' 条';
  },
  async '摞着的不互相穿，拿走底下的上面的落下来；鼠走过去压平，不动位置'() {
    const M = await X, h = nest(M, 'wood', 'pearl'); for (const p of h.pets) p.rig.group.visible = false; const [x0, x1, z0, z1] = h.span(0); let at = null; for (let x = x0 + 1; x < x1 - 1 && !at; x += 0.2) for (let z = z0 + 1; z < z1 - 1; z += 0.2) if (h.navs[0].clearance(x, z) > 0.8) { at = [x, z]; break; } assert.ok(at);
    h.dropPaper(...at, 0); h.dropPaper(at[0] + 0.05, at[1], 0); const [a, b] = h.papers, top = () => Math.max(...world(M, b.mesh).filter((_, i) => i % 3 === 1)), was = top(); assert.ok(cuts(M, M.solid(world(M, a.mesh)), world(M, b.mesh)) <= 2); h.takePaper(a); assert.ok(top() <= was + 0.03, '没落下来'); /* 上面没东西压着，两头会多卷起来一点 */ lying(M, h);
    const p = h.pets[0], x = b.x, before = Math.max(...b.press); assert.equal(before, 0); p.rig.group.visible = true; p.c.x = b.x; p.c.z = b.z; p.inside = null; p.balls = [{ x: b.x, z: b.z, r: 0.4 }]; const real = p.lv; p.lv = 0; for (let i = 0; i < 20; i++) h.traces.step(1 / 60); assert.ok(Math.max(...b.press) > 0.8, '没压平'); assert.equal(b.x, x); p.lv = real; lying(M, h);
  },
  async '存了再开、搬过家具，都重新躺好；存的还是那三个数'() {
    const M = await X, marks = { treats: [], husks: [], papers: [[2, 2, 0], [-1, 1, 0], [0.5, 0, 1]] }, h = nest(M, 'wood', 'rats', { getMarks: () => marks }); assert.equal(h.papers.length, 3); lying(M, h);
    h.live = true; h.traces.note(); for (const q of marks.papers) assert.equal(q.length, 3); h.live = false;
    // 把铺着纸的窝搬到一条纸上头：窝里的跟着走，地上的让开
    const f = h.items.find((q) => q.key === 'bed' && !q.lv) || h.place({ key: 'bed', x: 4.75, z: 2, r: 0 }); f.nest = 12; h.traces.dress(f); const n = f.pile.n; h.carry(true); f.x = h.papers[0].x; f.z = h.papers[0].z; h.sync(f); h.refresh(); h.carry(false);
    assert.equal(f.nest, 12); assert.equal(f.pile.n, n); lying(M, h);
  },
  async '叼在嘴里的：垂在嘴边跟着走，不进地里，不穿过身子'() {
    const M = await X, h = nest(M); let seen = 0, low = 0, all = 0, body = 0;
    for (let i = 0; i < 5400 && seen < 700; i++) {
      if (i % 200 === 0) { const p = h.pets.find((q) => q.free && !q.prop); if (p) { h.dropPaper(p.c.x + 1, p.c.z, p.lv); p.interrupt(p.paper(), 'paper'); } }
      h.frame(1 / 60); for (const p of h.pets) if (p.prop?.userData.sway) { seen++; const t = world(M, p.prop), m = p.rig.mouthPoint(new M.T.Vector3()); let near = 9; for (let q = 0; q < t.length; q += 3) { all++; near = Math.min(near, Math.hypot(t[q] - m.x, t[q + 1] - m.y, t[q + 2] - m.z)); if (!p.link && !p.inside && !p.slot && t[q + 1] < (p.lv ? h.yOf(p.lv) : h.earth(t[q], t[q + 2]))) low++; /* 垫料有高有低：低处比零还低一点，照真的地面量 */ if (Math.hypot(t[q] - m.x, t[q + 1] - m.y, t[q + 2] - m.z) > 0.2 * p.k && M.depth(p.rig, t[q], t[q + 1], t[q + 2]) > 0.02) body++; assert.ok(Number.isFinite(t[q + 1])); } assert.ok(near < 0.2 * p.k, '离了嘴 ' + near); }
    }
    assert.ok(seen > 200, '只叼着走了 ' + seen); assert.equal(low, 0); assert.ok(body / all < 0.002, '穿过身子 ' + body); return seen + ' 帧';
  },
};
(async () => { let bad = 0; for (const [k, f] of Object.entries(tests)) { try { console.log('ok  ', k, (await f()) || ''); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 4).join('\n')); } } console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
