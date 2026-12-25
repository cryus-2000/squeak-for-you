// node test/scraps.test.cjs   地上的零食、小礼物，嘴里叼着的那颗：不埋进地里、不叠在一处、不从身子里穿过去，都往真的面上量
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {}, { hypot, max, min, sin } = Math;
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; };
dice(1);
const X = (() => {
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const contents = `export { Home } from './src/home/home.js'; export { DEFAULTS } from './src/home/furniture.js'; export { planOf } from './src/home/plans/index.js'; export { KITS } from './src/home/levels.js'; export { cast, solid } from './src/home/shape.js'; export { depth, clearOf, samples } from './src/home/body.js'; export * as T from 'three';`;
  return require('esbuild').build({ stdin: { contents, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('scraps'); m._compile(r.outputFiles[0].text, path.join(root, 'scraps.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : /Gradient|Pattern/.test(k) ? () => ({ addColorStop: none, setTransform: none }) : k in t ? t[k] : none), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
const KINDS = ['seed', 'berry', 'yogurt', 'corn', 'broccoli', 'pea'], HOMES = [['flat', 'rats'], ['wood', 'rats'], ['book', 'rats'], ['green', 'rats'], ['tree', 'rats'], ['van', 'rats'], ['wood', 'syrian'], ['wood', 'pearl'], ['wood', 'striped']];
function nest(M, type, key, seed = 3, more = {}) {
  dice(seed); const flat = type === 'flat', T = flat ? 'wood' : type, P = M.planOf(T), rats = key === 'rats', lay = rats && !flat ? (T === 'wood' ? [...M.DEFAULTS.rats, ...M.KITS.flat()] : P.kitAt(P.stages.length - 1)) : null, care = { food: 0.9, water: 0.9, clean: 0.95 };
  const h = new M.Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => care, getLayout: () => lay, getFloors: () => (rats && !flat ? P.openFloors(9) : 1), getHouse: () => T, residents: () => Array.from({ length: 20 }, (_, i) => i).filter((i) => !rats || i < 7), getBond: () => 3, sound: none, stopSound: none, save: none, event: none, notify: none, lite: false, night: false, ...more });
  h.frame(1 / 30); return h;
}
const corners = (M, m) => { const out = []; m.updateWorldMatrix(true, true); m.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) out.push(new M.T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); }); return out; };
const faces = (M, L) => { const out = [], v = new M.T.Vector3(); for (const g of L) { g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible || o.material.transparent || o.material.userData.thin) return; const p = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); } }); } return M.solid(out); };
const into = (M, S, c, V) => { let d = 0; for (const v of V) { const x = v.x - c.x, y = v.y - c.y, z = v.z - c.z, h = M.cast(S, c.x, c.y, c.z, x, y, z); if (h) d = max(d, (1 - h.t) * hypot(x, y, z)); } return d; }; // 从正中往外看，被面挡住的那一截有多长
const hold = function* () { for (;;) yield; };

const tests = {
  async '撒在哪儿都躺在地面上：不埋进去、不悬着，不进家具和墙，落下来的路上不穿横梁；每个家每一层六种都试'() {
    const M = await X; let n = 0;
    for (const [type, key] of HOMES) {
      const h = nest(M, type, key), shell = h.flat ? null : h.shell(); for (let lv = 0; lv < h.lvs; lv++) {
        const S = faces(M, h.on(lv).filter((f) => f.key !== 'rug').map((f) => f.group)), [x0, x1, z0, z1] = h.span(lv), F = h.plan.floors?.[lv];
        for (let x = x0 + 0.2; x < x1; x += 0.9) for (let z = z0 + 0.2; z < z1; z += 0.9) {
          const kind = KINDS[n++ % 6]; h.addTreat(kind, x, z, lv); const t = h.treats[0], c = t.mesh.position, tag = `${type} ${key} ${lv} 层 ${kind} ${t.x.toFixed(2)},${t.z.toFixed(2)}`, top = c.y;
          for (const s of [S, shell]) if (s) assert.ok(!M.cast(s, t.x, top, t.z, 0, t.low + 0.06 - top, 0), tag + ' 落下来穿过了东西');
          c.y = t.low; t.vy = 0; if (kind === 'seed') t.mesh.rotation.x = 0; const V = corners(M, t.mesh), low = min(...V.map((v) => v.y)), g = lv ? (F.soft ? F.soft(t.x, t.z) : h.yOf(lv) + F.cloth) : max(h.earth(t.x, t.z), h.yOf(0) + h.soil(t.x, t.z, 0)); // 垫料，或者门口的垫子
          assert.ok(g - low < 0.03, `${tag} 埋进去 ${(g - low).toFixed(3)}`); assert.ok(low - g < 0.07, `${tag} 悬着 ${(low - g).toFixed(3)}`); for (const s of [S, shell]) if (s) assert.ok(into(M, s, c, V) < 0.03, tag + ' 进了家具、墙'); h.takeTreat(t);
        }
      }
    }
    return n + ' 颗';
  },
  async '一处撒八颗：谁也不叠着谁；点在鼠身上，落在它旁边'() {
    const M = await X; for (const [type, key] of HOMES) { const h = nest(M, type, key), p = h.pets[0], at = h.middle(0); for (const o of h.pets) { o.interrupt(hold(), 'wait'); } p.evict(0); p.put(at.x, at.z, 0); p.script = hold(); for (let i = 0; i < 5; i++) h.frame(1 / 30);
      for (let i = 0; i < 8; i++) h.lay(KINDS[i % 6], p.c.x, p.c.z, 1.6, 0); for (const a of h.treats) { const y = a.low; assert.ok(M.depth(p.rig, a.x, y, a.z) < 0, type + key + ' 压在身子底下'); for (const b of h.treats) if (a !== b) assert.ok(hypot(a.x - b.x, a.z - b.z) > 0.09, `${type} ${key} ${a.kind} ${b.kind} 叠着`); } }
  },
  async '跑起来：身子、尾巴碰着就骨碌开，没有一颗在谁身子里待着；还是照样吃得着'() {
    const M = await X; for (const [type, key] of HOMES) {
      const h = nest(M, type, key, 5), stay = new Map(); let long = 0, ate = 0, ids = 0, was = '', k = 0; const F = 30; for (let i = 0; i < F * 70; i++) {
        if (i % (F * 5) === 0 && h.treats.length < 6) { const lv = k % h.lvs, [a, b, c, d] = h.span(lv); h.addTreat(KINDS[k++ % 6], a + Math.random() * (b - a), c + Math.random() * (d - c), lv); }
        const n = h.treats.length, at = h.treats.map((t) => [t, t.x, t.z]); h.frame(1 / F); ate += max(0, n - h.treats.length);
        for (const [t, x, z] of at) if (h.treats.includes(t)) assert.ok(hypot(t.x - x, t.z - z) < 0.2, type + ' 零食闪了一下');
        for (const t of h.treats) for (const p of h.pets) { const c = t.mesh.position, id = (t.id ||= ++ids) * 100 + p.index; if (t.by === p || t.bite === p || M.clearOf(p.rig, c.x, c.y, c.z, 0.1) || M.depth(p.rig, c.x, c.y, c.z) < -0.02) { stay.delete(id); continue; } const s = (stay.get(id) || 0) + 1 / F; stay.set(id, s); if (s > long) { long = s; was = `${t.kind} ${p.pet.name} ${p.status}`; } }
      }
      assert.ok(long < 0.5, `${type} ${key} 在身子里待了 ${long.toFixed(2)} 秒 ${was}`); assert.ok(ate >= 2, `${type} ${key} 只吃掉 ${ate}`);
    }
  },
  async '叼在嘴前头：挨着嘴，不塞进自己脸里，不拖在地上'() {
    const M = await X; for (const kind of KINDS) { const h = nest(M, 'flat', 'rats'); for (const o of h.pets) o.interrupt(hold(), 'wait'); const p = h.pets[1]; p.evict(0); const at = h.middle(0); p.put(at.x, at.z, 0); p.script = p.enjoy(kind, true); let far = 0, n = 0, deep = 0, low = 9; for (let i = 0; i < 90; i++) { h.frame(1 / 30); const m = p.prop; if (!m || m === p.rig.food) continue; const V = corners(M, m), face = p.rig.mouthPoint(); if (i < 12) continue; n++; for (const v of V) { deep = max(deep, M.depth(p.rig, v.x, v.y, v.z)); low = min(low, v.y - h.earth(v.x, v.z)); } far = max(far, min(...V.map((v) => v.distanceTo(face)))); }
      assert.ok(n > 20, kind); assert.ok(deep < 0.06, `${kind} 进脸 ${deep.toFixed(3)}`); assert.ok(far < 0.07, `${kind} 没挨着嘴 ${far.toFixed(3)}`); assert.ok(low > -0.01, `${kind} 拖地 ${low.toFixed(3)}`); }
  },
  async '小礼物掉在脚背上就滚开，不嵌在脚里、不压在肚子底下'() {
    const M = await X, h = nest(M, 'flat', 'rats'); for (const o of h.pets) o.interrupt(hold(), 'wait'); const at = h.middle(0), p = h.pets[0]; p.evict(0); p.put(at.x, at.z, 0); p.script = hold(); h.frame(1 / 30); const f = p.rig.feet[0].at; h.show(h.trinket('button'), f.x, f.z, 1, 0, 0.2); const s = h.shows[0]; for (let i = 0; i < 45; i++) h.frame(1 / 30); assert.ok(s.mesh.position.y < 0.15); assert.ok(hypot(s.mesh.position.x - p.rig.feet[0].at.x, s.mesh.position.z - p.rig.feet[0].at.z) > 0.08, '嵌在脚里'); assert.ok(M.depth(p.rig, s.mesh.position.x, s.mesh.position.y, s.mesh.position.z) < 0, '压在肚子底下');
  },
  async '矮栏杆那几家：拍照的时候按钮、木夹子不扎在它胸口里，爪子照样按得着'() {
    const M = await X; let pressed = 0; for (const type of ['book', 'tree']) { const h = nest(M, type, 'rats', 1, { snap: none, mayShoot: () => true }); for (let i = 0; i < 40; i++) h.frame(1 / 30); const S = h.snapper, p = h.pets[0]; assert.ok(S.at !== null, type); for (const o of h.pets) if (o !== p) o.interrupt(hold(), 'wait'); p.evict(0); h.frame(1 / 30); S.next = -1; p.interrupt(p.selfie('good'), 'selfie'); let bad = 0, deep = 0;
      for (let i = 0; i < 30 * 30; i++) { h.frame(1 / 30); if (!p.lean || S.by !== p) { if (S.took) break; continue; } if (i % 2) continue; const C = faces(M, [S.root]), P = M.samples(p.rig), J = p.rig.joint; let d = 0; for (let q = 0; q < P.length; q += 3) { const v = { x: P[q], y: P[q + 1], z: P[q + 2] }, b = J.reduce((a, j) => (j.distanceTo(v) < a.distanceTo(v) ? j : a)); d = max(d, into(M, C, b, [v])); } if (d > 0.1) bad++; deep = max(deep, d); if (S.pressTo) { pressed++; const f = p.rig.feet[3].world, b = S.button(S.press); assert.ok(hypot(f.x - b.x, f.y - b.y, f.z - b.z) < 0.35); } }
      assert.ok(bad < 3, type + ' 扎进胸口 ' + deep.toFixed(2)); } assert.ok(pressed > 0, '没按着');
  },
  async '托着拖过屋子：身子不从坡道、柱子、扶手里拖过去'() {
    const M = await X; let bad = 0, all = 0; for (const type of ['wood', 'tree']) { const h = nest(M, type, 'rats', 4), S = h.shell(), p = h.pets.find((q) => !h.noLift(q)); let [x, y] = h.screen(p.rig.joint[2]); assert.ok(h.lift(p, x, y, false)); const L = h.items.slice(0, 8).map((f) => h.screen(new M.T.Vector3(f.x, h.yOf(f.lv) + 0.5, f.z)));
      for (const [tx, ty] of L) for (let i = 0; i < 45; i++) { x += (tx - x) * 0.08; y += (ty - y) * 0.08; h.moveHand(x, y); h.frame(1 / 30); if (h.hand.w < 0.9) continue; all++; const P = M.samples(p.rig), J = p.rig.joint; let d = 0; for (let q = 0; q < P.length; q += 3) { const v = { x: P[q], y: P[q + 1], z: P[q + 2] }, b = J.reduce((a, j) => (j.distanceTo(v) < a.distanceTo(v) ? j : a)); d = max(d, into(M, S, b, [v])); } if (d > 0.06) bad++; } }
    console.log(`     拖了 ${all} 帧，蹭进去 ${bad}`); assert.ok(bad < 0.08 * all, `${bad}/${all}`);
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [k, f] of Object.entries(tests)) if (!only || k.includes(only)) try { const t = Date.now(), r = await f(); console.log('ok  ', k, r || '', ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 3).join('\n')); } console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
