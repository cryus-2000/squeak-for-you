// node test/thrift.test.cjs   窝里省着画：影子该重画的时候都重画，都没动的时候不画；一条线碰不碰得到，和 three 自己量的一样
const assert = require('assert'), Module = require('module'), path = require('path');
const src = `export * as T from 'three'; export { SHADE, thrift } from './thrift.js'; export { blocked } from './ray.js';`;
const r = require('esbuild').buildSync({ stdin: { contents: src, resolveDir: path.join(__dirname, '../src/home') }, bundle: true, format: 'cjs', write: false, logLevel: 'error' }), m = new Module('thrift'); m._compile(r.outputFiles[0].text, 'thrift.bundle.cjs');
const { T, SHADE, thrift, blocked } = m.exports;

// 一块假画布：只数影子画了几回、每回画了谁
function stage() {
  const seen = [], frames = new WeakMap(), P = { get: (t) => { if (!frames.has(t)) frames.set(t, { __webglFramebuffer: {} }); return frames.get(t); } };
  const map = { enabled: true, autoUpdate: true, needsUpdate: false, type: T.PCFSoftShadowMap, render(lights, scene) { const sh = lights[0].shadow; sh.map ||= new T.WebGLRenderTarget(sh.mapSize.x, sh.mapSize.y); renderer.clear(); const L = []; scene.traverseVisible((o) => o.isMesh && o.castShadow && L.push(o)); seen.push(L); map.needsUpdate = false; } };
  const gl = { bindFramebuffer() {}, blitFramebuffer() {} }, renderer = { shadowMap: map, properties: P, setOpaqueSort() {}, getContext: () => gl, getRenderTarget: () => null, setRenderTarget() {}, initRenderTarget() {}, clear() {} };
  thrift(renderer); const scene = new T.Scene(), sun = new T.DirectionalLight(); sun.castShadow = true; scene.add(sun, sun.target);
  const add = (more = {}) => { const o = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()); o.castShadow = true; Object.assign(o, more); scene.add(o); return o; };
  const run = (n = 1, each) => { const was = SHADE.drawn; for (let i = 0; i < n; i++) { each?.(i); scene.updateMatrixWorld(true); map.render([sun], scene, null); } return SHADE.drawn - was; };
  return { add, run, seen, scene };
}
const rat = () => ({ bones: Array.from({ length: 3 }, () => new T.Matrix4()), tailPts: [new T.Vector3()] });
const tests = {
  '都没动就不画；不动的那些烤进底图，之后只画会动的'() { const s = stage(); for (let i = 0; i < 12; i++) s.add(); const g = rat(); s.add({ rig: g }); assert(s.run(200) < 6); assert.equal(s.run(50), 0); g.bones[1].elements[12] += 0.1; assert.equal(s.run(1), 1); assert.equal(s.seen.at(-1).length, 1); },
  '标了 moves 的（小车）一动，影子就跟着；停下就不画；不进底图'() {
    const s = stage(); for (let i = 0; i < 12; i++) s.add(); const car = new T.Group(), body = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()); body.castShadow = body.moves = true; car.add(body); s.scene.add(car); s.run(200); assert.equal(s.run(50), 0);
    s.run(3, () => { car.position.x += 0.02; }); const baked = SHADE.baked; assert.equal(s.run(40, () => { car.position.x += 0.02; }), 40); assert.equal(SHADE.baked, baked, '挪它不该重烤底图'); assert.deepEqual(s.seen.at(-1), [body]); assert.equal(s.run(50), 0);
  },
  '走了一只、收起一件、换成另一件：影子马上没'() {
    const s = stage(); for (let i = 0; i < 12; i++) s.add(); const a = s.add({ rig: rat() }), car = s.add({ moves: true }), b = s.add({ rig: rat() }); b.visible = false; s.run(200); assert.equal(s.run(50), 0);
    a.visible = false; assert.equal(s.run(30), 1); assert(!s.seen.at(-1).includes(a)); a.visible = true; assert.equal(s.run(1), 1); s.run(5); a.visible = false; b.visible = true; b.rig.cast = new Float32Array(3 * 12 + 3); s.run(1); assert(s.seen.at(-1).includes(b)); s.run(5); car.visible = false; assert.equal(s.run(30), 1);
  },
  '脑袋和尾巴跟着身子问，自己不算动'() { const s = stage(); for (let i = 0; i < 12; i++) s.add(); s.add({ rig: rat() }); const tail = s.add({ limb: true }); s.run(200); assert.equal(s.run(20, () => { tail.geometry.attributes.position.needsUpdate = true; }), 0); },
  '线碰不碰得到：两千条线，和 three 量的一样'() {
    let q = 7; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647, v = (k) => new T.Vector3((rnd() - 0.5) * k, (rnd() - 0.5) * k, (rnd() - 0.5) * k), L = [];
    for (let i = 0; i < 18; i++) { const g = [new T.SphereGeometry(0.7, 24, 16), new T.BoxGeometry(1, 0.2, 2, 6, 2, 6), new T.TorusGeometry(0.8, 0.1, 10, 40).toNonIndexed(), new T.PlaneGeometry(2, 1)][i % 4], o = i % 9 === 8 ? new T.InstancedMesh(g, new T.MeshStandardMaterial(), 2) : new T.Mesh(g, new T.MeshStandardMaterial({ side: [T.FrontSide, T.BackSide, T.DoubleSide][i % 3] })); o.position.copy(v(5)); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(0.8 + rnd(), 0.8 + rnd(), (i % 5 ? 1 : -1) * (0.5 + rnd())); if (o.isInstancedMesh) { o.setMatrixAt(0, new T.Matrix4().makeTranslation(1, 0, 0)); o.setMatrixAt(1, new T.Matrix4()); } o.updateMatrixWorld(true); L.push(o); }
    const ray = new T.Raycaster(); let hits = 0; for (let i = 0; i < 2000; i++) { const list = [L[i % L.length], L[(i * 7) % L.length]], o = v(9), d = v(3).add(list[0].position).sub(o).normalize(), far = 2 + rnd() * 6; ray.set(o, d); ray.far = far; const want = ray.intersectObjects(list, false).length > 0; assert.equal(blocked(list, o, d, far), want, 'line ' + i); hits += want; } assert(hits > 200 && hits < 1800, 'hits ' + hits);
  },
};
let bad = 0; for (const [k, f] of Object.entries(tests)) try { f(); console.log('ok  ', k); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 5).join('\n')); }
console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0);
