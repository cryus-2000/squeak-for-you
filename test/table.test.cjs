// node test/table.test.cjs   四个窝摆在一张长桌上：谁也不碰谁，都在桌面上；哪种房子往外伸，邻居跟着让；平常看着一家，邻居不在画面里；滑过去两头严丝合缝
const assert = require('node:assert/strict'), path = require('path'), root = path.join(__dirname, '..'), { X, nest, screen, FLOORS } = require('./car.test.cjs');
const mods = "export * from './src/home/where.js'; export { createRow, between, lasts } from './src/ui/row.js'; export { SHADE } from './src/home/thrift.js'; export { planOf } from './src/home/plans/index.js'; export { HOMES } from './src/pets.js'; export { Scene, PerspectiveCamera, Object3D } from 'three';";
const load = require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = { exports: {} }; new Function('module', 'exports', 'require', r.outputFiles[0].text)(m, m.exports, require); return m.exports; });
const TYPES = ['wood', 'book', 'green', 'tree', 'van'], SOLO = ['syrian', 'pearl', 'striped'], real = (W, t) => Object.entries(W.placesOf(t)).map(([k, p]) => { const b = W.boxAt(k, t); return [k, b[0] + p.x, b[1] + p.x, b[2] + p.z, b[3] + p.z]; });
const tests = {
  async '五种房子：四家的占地隔得开，都在桌子上，顺序和按钮一样'() {
    const W = await load; for (const t of TYPES) { const L = real(W, t); for (let i = 1; i < L.length; i++) assert(L[i][1] - L[i - 1][2] >= 5, `${t} ${L[i][0]} 挨着 ${L[i - 1][0]}`); for (const [k, a, b, c, d] of L) assert(a > W.TABLE[0] && b < W.TABLE[1] && c > W.TABLE[2] && d < W.TABLE[3], `${t} ${k} 出了桌子`); }
  },
  async '真的搭起来量：家具、储物架、本子、小木车都在算出来的占地里'() {
    const M = await X, W = await load; let n = 0; for (const [w, h] of [[1440, 900], [390, 844], [844, 390]]) { screen(w, h); for (const [type, key] of [...Object.keys(FLOORS).map((t) => [t, 'rats']), ...SOLO.map((k) => ['wood', k])]) {
      const H = nest(M, { type, key, folk: key === 'rats' ? [0] : [{ syrian: 9, pearl: 10, striped: 11 }[key]] }).H, B = W.boxAt(key, type === 'flat' ? 'wood' : type); H.scene.updateMatrixWorld(true);
      for (const r of [H.pantry?.root, H.desk?.root, H.car?.root].filter(Boolean)) r.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.geometry.attributes.position) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); n++; assert(b.min.x > B[0] - 0.6 && b.max.x < B[1] + 0.6 && b.max.z < B[3] + 0.6, `${type} ${key} ${w}x${h} 伸出去了 ${[b.min.x, b.max.x, b.max.z].map((v) => v.toFixed(1))} / ${B.map((v) => v.toFixed(1))}`); });
    } } screen(1440, 900); assert(n > 100); return n + ' 样';
  },
  async '侧屋搭上以后也一样：五种房子，屋子和桌上的东西都没超出占地'() {
    const M = await X, W = await load; let n = 0; for (const [w, h] of [[1440, 900], [390, 844], [844, 390]]) { screen(w, h); for (const type of TYPES) {
      const H = nest(M, { type, folk: [0], more: { getFloors: () => W.planOf(type).most } }).H, B = W.boxAt('rats', type); assert(H.annex, type + ' 没搭侧屋'); H.scene.updateMatrixWorld(true);
      for (const r of [H.pantry?.root, H.desk?.root, H.car?.root, ...H.items.map((q) => q.group)].filter(Boolean)) r.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.geometry.attributes.position) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); n++; assert(b.min.x > B[0] - 0.6 && b.max.x < B[1] + 0.6 && b.max.z < B[3] + 0.6, `${type} ${w}x${h} 伸出去了 ${[b.min.x, b.max.x, b.max.z].map((v) => v.toFixed(1))} / ${B.map((v) => v.toFixed(1))}`); });
    } } screen(1440, 900); assert(n > 100); return n + ' 样';
  },
  async '房子右边加一间屋、楼梯往外挪：三只仓鼠一起往右让；左边加屋、往前加深不挤它们'() {
    const W0 = await load, fresh = async (f) => { const r = await require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }), m = { exports: {} }; new Function('module', 'exports', 'require', r.outputFiles[0].text)(m, m.exports, require); f(m.exports.planOf('wood')); return m.exports; };
    const area = (x0, x1, z0, z1) => ({ x: [x0, x1], z: [z0, z1] }), was = W0.placesOf('wood'), like = (P, a) => { const f = P.floors[0], n = Array.isArray(f.area) ? null : a; P.floors.push({ ...f, area: n || [a.x[0], a.x[1], a.z[0], a.z[1]] }); };
    const right = await fresh((P) => like(P, area(20, 30, -4, 4))); for (const k of SOLO) assert(right.placesOf('wood')[k].x > was[k].x + 5, k + ' 没让'); for (let L = real(right, 'wood'), i = 1; i < 4; i++) assert(L[i][1] - L[i - 1][2] >= 5);
    const left = await fresh((P) => like(P, area(-17.6, -12, -4, 8))); for (const k of SOLO) assert.deepEqual(left.placesOf('wood')[k], was[k]); const L = real(left, 'wood'); assert(L[0][1] > left.TABLE[0], '左边伸出了桌子');
  },
  async '滑过去：两头和各家自己的镜头一模一样，中间不倒退、不跳'() {
    const W = await load, a = { x: 0, y: 5, z: 0, az: -0.35, el: 0.3, d: 45, sx: 0.1, sy: -0.05 }, b = { x: 36, y: 0.5, z: -8, az: 0.4, el: 0.8, d: 26, sx: 0, sy: 0.02 }; for (const tall of [true, false]) {
      for (const [e, q] of [[0, a], [1, b]]) { const r = W.between(a, b, e, tall); for (const k in q) assert(Math.abs(r[k] - q[k]) < 1e-9, k); } let last = -1; for (let i = 0; i <= 60; i++) { const q = W.between(a, b, i / 60, tall); assert(q.x > last); last = q.x; } }
    const s = W.between({ ...a, az: 3 }, { ...b, az: -3 }, 0.5); assert(Math.abs(Math.abs(s.az) - Math.PI) < 0.01, '绕了远路'); for (const t of TYPES) for (const k of SOLO) { const P = W.placesOf(t), ms = W.lasts(P.rats, P[k]); assert(ms >= 900 && ms <= 1300, ms + ''); }
  },
  async '界面里叫得到的，row 里都有'() {
    const W = await load, row = W.createRow({ renderer: {}, homes: new Map(), houseType: () => 'wood', make() {}, pieces: () => [] }), fs = require('fs'); let n = 0; for (const f of fs.readdirSync(path.join(root, 'src/ui'))) if (f.endsWith('.js') && f !== 'row.js') for (const [, k] of fs.readFileSync(path.join(root, 'src/ui', f), 'utf8').matchAll(/\brow\??\.(prime|start|go|draw|slide|finish|haste|rush|cold|sees|place|shown|warming|on)\b/g)) { n++; assert(k in row, f + ' 用了 row.' + k); } assert(n > 8); return n + ' 处';
  },
  async '滑到一半：不在画面里的不画也不走；窗口藏起来、显卡歇了，照样到'() {
    const W = await load, homes = new Map(), drawn = [], ran = []; const make = (key) => { const scene = new W.Scene(), camera = new W.PerspectiveCamera(40, 1, 0.1, 400), h = { key, type: 'wood', flat: key !== 'rats', data: { solo: key !== 'rats' }, scene, camera, warm: true, time: 0, cam: { x: 0, y: 1, z: 0, az: 0, el: 0.7, d: 28, sx: 0, sy: 0 }, room: { sun: { key }, table: { material: {} }, parlour: { pan() {} }, seat() {}, around() {}, share() {} }, frame() { ran.push(key); }, groom() {}, point(q) { camera.position.set(q.x + Math.sin(q.az) * Math.cos(q.el) * q.d, q.y + Math.sin(q.el) * q.d, q.z + Math.cos(q.az) * Math.cos(q.el) * q.d); camera.lookAt(q.x, q.y, q.z); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); } }; scene.userData.key = key; homes.set(key, h); return h; };
    screen(1440, 900); const [A, B] = ['rats', 'syrian', 'pearl', 'striped'].map(make), renderer = { autoClear: true, render: (s) => drawn.push(s.userData.key) }, row = W.createRow({ renderer, homes, houseType: () => 'wood', make, pieces: () => [] });
    A.point(A.cam); row.draw(A, 1 / 60); assert.deepEqual(drawn, ['rats']); assert.deepEqual(ran, []); assert.equal(W.SHADE.lead, null);
    let there = false; row.slide(A, B, { ...A.cam }).then(() => (there = true)); let both = 0; for (let i = 0; i < 90 && row.on; i++) { drawn.length = 0; row.draw(B, 1 / 60); both += drawn.includes('rats') && drawn.includes('syrian'); } await null; await null; assert(there); assert(both > 20, '两个窝都要画'); assert(!drawn.includes('striped')); assert.equal(W.SHADE.lead, null);
    there = false; row.slide(B, A, { ...B.cam }).then(() => (there = true)); row.draw(A, 1 / 60); assert(row.on); row.cold(); await null; await null; assert(there && !row.on); assert(![...homes.values()].some((h) => h.warm), '要重新备');
    // 小车开到隔壁门口：车底那块淡影子等隔壁的桌面盖上来以后再画，画完还照原样亮着
    const shade = { visible: true, userData: { key: 'shade' } }, seen = []; A.car = { shade }; row.slide(B, A, { ...B.cam }); const render = (s) => { drawn.push(s.userData.key); if (s === A.scene) seen.push(shade.visible); }; renderer.render = render; drawn.length = 0; for (let i = 0; i < 20; i++) row.draw(A, 1 / 60); row.finish();
    drawn.length = seen.length = 0; row.slide(A, B, { ...A.cam }); for (let i = 0; i < 40; i++) { const n = drawn.length; row.draw(B, 1 / 60); const L = drawn.slice(n); if (L.includes('syrian')) assert.deepEqual([L[0], L.at(-1)], ['rats', 'shade']); } assert(seen.length && seen.every((v) => !v) && shade.visible); row.finish();
  },
};
(async () => { let bad = 0; for (const [k, f] of Object.entries(tests)) { try { const r = await f(); console.log('ok   同一张桌子：' + k, r || ''); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack); } } if (bad) process.exit(1); })();
