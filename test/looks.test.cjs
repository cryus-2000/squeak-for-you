// 整套样子的数据、名下和存档：node test/looks.test.cjs
const path = require('path'), assert = require('assert'), esbuild = require('esbuild');
const load = (f) => { const m = { exports: {} }; new Function('module', 'exports', 'require', esbuild.buildSync({ entryPoints: [path.join(__dirname, '..', f)], bundle: true, format: 'cjs', write: false, loader: { '.webp': 'dataurl' } }).outputFiles[0].text)(m, m.exports, require); return m.exports; };
const L = load('src/sim/styles.js'), S = load('src/store.js'), K = Object.keys(L.LOOK), keys = L.LOOK_SETS.map((q) => q.k);
assert.deepStrictEqual(K, ['wall', 'roof', 'floor', 'curtain', 'light', 'garland', 'table']); assert.deepStrictEqual(keys, ['oak', 'snow', 'daisy', 'berry', 'cloud', 'acorn']);
// 每个部位六套都有，和 looks.js 里画的对得上；下雪天整套白送
for (const p of K) assert.deepStrictEqual(L.LOOK[p].items.map((q) => q.k), keys, p);
for (const q of L.LOOK_SETS) { assert((q.cost || 0) <= 15 && q.text && q.name); assert.deepStrictEqual(q.parts, Object.fromEntries(K.map((p) => [p, q.k]))); }
for (const p of K) assert(!L.itemOf('look', p, 'snow').cost && !L.itemOf('look', p, 'snow').gift);
assert.deepStrictEqual(L.fullLook({ wall: 'snow', roof: 'zz', floor: 3, table: '__proto__' }), { wall: 'snow', roof: 'oak', floor: 'oak', curtain: 'oak', light: 'oak', garland: 'oak', table: 'oak' }); assert.strictEqual(L.fullLook().wall, 'oak');
// 存档：认得的留着，原木不写，来回读一样
const once = S.readSave({ version: 1, seeds: 9, pats: 3, look: { rats: { wall: 'snow', roof: 'oak', floor: 'x' }, pearl: { light: 'cloud' }, zz: { wall: 'snow' } } }), twice = S.readSave(JSON.parse(JSON.stringify(once)));
assert.deepStrictEqual(twice, once); assert.deepStrictEqual(once.look.rats, { wall: 'snow' }); assert.strictEqual(once.look.pearl.light, 'cloud'); assert.deepStrictEqual(once.wear.got.look, { light: ['cloud'] }); assert(!once.look.zz && !('looks' in once));
console.log('looks ok');
