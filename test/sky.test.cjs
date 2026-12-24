// 外面的天：node test/sky.test.cjs
const path = require('path'), assert = require('assert'), fs = require('fs'), esbuild = require('esbuild');
const m = { exports: {} }; new Function('module', 'exports', esbuild.buildSync({ entryPoints: [path.join(__dirname, '../src/home/sky.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text)(m, m.exports);
const { forecast, skyOf, mood, under } = m.exports, at = (h, d = 24) => new Date(2026, 11, d, h, 0);
// 同一天里不变；一年下来晴天最多，雨天最少但有
const n = {}; for (let i = 0; i < 365; i++) { const a = new Date(2027, 0, 1 + i, 8), b = new Date(2027, 0, 1 + i, 21); assert.equal(forecast(a), forecast(b)); n[forecast(a)] = (n[forecast(a)] || 0) + 1; }
assert(n.clear > 215 && n.clear < 280 && n.cloud > 45 && n.rain > 20 && n.rain < n.cloud, JSON.stringify(n));
// 下雪天的屋顶或桌布、特写背后选的天，两边对得上；雪看样子，盖过雨
assert.equal(skyOf({ look: { roof: 'snow' }, back: 'rain', at: at(12) }).kind, 'snow'); assert.equal(skyOf({ look: { table: 'snow' }, at: at(12) }).kind, 'snow'); assert.equal(skyOf({ back: 'snow', at: at(12) }).kind, 'snow'); assert.equal(skyOf({ back: 'rain', at: at(12) }).kind, 'rain');
assert.deepEqual(skyOf({ back: 'dusk', at: at(12) }), { kind: 'clear', gold: 1 }); assert.deepEqual(skyOf(), { kind: 'clear', gold: 0 });
// 斜阳：中午没有，傍晚最浓，早上有一点，夜里不算
const g = (h) => skyOf({ at: at(h) }).gold; assert.equal(g(12), 0); assert(g(18) > 0.8 && g(6) >= 0.45 && g(6) < 0.6); assert.equal(g(22), 0); assert.equal(g(3), 0);
for (const kind of ['clear', 'cloud', 'rain', 'snow', '？']) for (const v of Object.values(mood({ kind, gold: 1 }))) assert(v >= 0 && v <= 1); assert(mood({ kind: 'rain', gold: 1 }).gold < 0.5);
// 一个太阳：片子要的傍晚和本来的斜阳不叠着加；平时照旧
{ const day = mood(skyOf({ at: at(12) })), eve = mood(skyOf({ back: 'dusk' })), wet = mood({ kind: 'rain', gold: 0 }); assert.deepEqual(under(eve), { ...eve, low: 0 }); assert.deepEqual([under(day, 1).gold, under(day, 1).low], [1, 1]); assert.equal(under(eve, 0.4).gold, 1); assert(under(wet, 1).low < 0.5); }
// 背景那张图在，而且不大
assert(fs.statSync(path.join(__dirname, '../assets/parlour.webp')).size < 120e3); console.log('ok 外面的天');
