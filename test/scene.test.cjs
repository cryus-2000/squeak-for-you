// 特写布置的数据：node test/scene.test.cjs
const assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url'), fs = require('fs'), os = require('os');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-')), f = path.join(dir, 'scene.mjs'); fs.copyFileSync(path.join(__dirname, '../src/close/scene.js'), f);
  const { SCENE, SCENE_SETS, partOf, fromOld, sceneOf, decorOf } = await import(pathToFileURL(f)); fs.rmSync(dir, { recursive: true });
  for (const slot in SCENE) { const L = SCENE[slot].items; assert(!L[0].cost && !L[0].gift); assert(L.length >= 5); assert.equal(new Set(L.map((q) => q.k)).size, L.length); for (const q of L) assert(/^[a-z]+$/.test(q.k) && (q.cost || 0) <= (q.old ? 8 : 4)); }
  for (const s of SCENE_SETS) for (const p in s.parts) assert(partOf(p, s.parts[p]), `${s.k}.${p}`);
  const plain = fromOld(); for (const bad of [null, undefined, 3, 'x', [], { blanket: 'zz', toy: 4, back: {} }, { scene: 7 }, { scene: { light: '__proto__' } }]) assert.deepEqual(sceneOf(bad), plain);
  assert.deepEqual(sceneOf({ blanket: true, cushion: true, lamp: true, nest: true, hood: true }), { blanket: 'green', cushion: 'plaid', light: 'lamp', shelter: 'both', back: 'room', toy: 'none' });
  for (let i = 0; i < 32; i++) { const o = Object.fromEntries(['blanket', 'cushion', 'lamp', 'nest', 'hood'].map((k, j) => [k, !!((i >> j) & 1)])), d = decorOf(sceneOf(o)); for (const k in o) assert.equal(d[k], o[k], k); assert.deepEqual(sceneOf(d), sceneOf(o)); }
  console.log('ok   特写布置：数据没写错，旧开关对得上，坏数据当缺省');
})().catch((e) => { console.error(e); process.exit(1); });
