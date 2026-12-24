// 存一份、读回来：一字不差地回来；坏的、别人的、太大的、更新的都不认，而且什么都不动；换到一半存不下就原样放回去
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..');
const load = (text) => { const m = { exports: {} }; new Function('module', 'exports', 'require', text)(m, m.exports, require); return m.exports; };
const { B, S } = load(require('esbuild').buildSync({ stdin: { contents: "export * as B from './src/backup.js'; export * as S from './src/store.js';", resolveDir: root }, bundle: true, format: 'cjs', write: false, charset: 'utf8', loader: { '.webp': 'dataurl' } }).outputFiles[0].text);
const J = (v) => JSON.parse(JSON.stringify(v)), OWN = ['小葵', '年糕糕', '芝麻'].map((name, i) => ({ name, coat: ['husky', 'beigeCap', 'chocDots'][i], ear: 'dumbo', fur: 'plain', mood: 'play', spot: 'ear', day: '2026-12-20' }));
const day = (i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
const RICH = { version: 1, here: 4095, steps: 400, since: 200, guide: 99, pats: 32767, rubbed: 32767, seeds: 77, floors: { want: 3, seen: 3 }, own: OWN, adopt: true, told: { moved: true }, pets: Array.from({ length: 15 }, (_, i) => ({ xp: i * 20, used: { apple: 2 }, counts: { play: 3 }, gift: '', weighed: 300 })),
  layouts: { rats: [{ key: 'bowl', x: 3, z: 1.5, r: 0, s: 'berry' }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }, { key: 'wheel', x: 4.5, z: -3.5, r: 0 }, { key: 'house', x: -5.25, z: -2.75, r: 0, nest: 20 }] },
  diary: Array.from({ length: 420 }, (_, i) => ({ day: day(i / 14 | 0), time: '12:30', text: `${i}可可在跑轮上越跑越快，我们喊它慢点<b>`.repeat(8), pets: [5], id: 'wheel' })) };
const CASES = { 新窝: null, 早先的: { version: 1, seeds: 12, pats: 7, equipped: { nest: true } }, 养满的: RICH };
const save = (k) => S.readSave(CASES[k]), T0 = Date.UTC(2026, 11, 20, 10);
const seal = (q) => { const text = JSON.stringify(q), b = new TextEncoder().encode(text); let h = 0x811c9dc5; for (const x of b) h = Math.imul(h ^ x, 0x01000193); return `squeak1.${B.squash(b)}.${(h >>> 0).toString(36).padStart(7, '0')}`; }; // 校验对得上、里头乱来的
const env = (over) => ({ edition: B.EDITION, at: T0, photos: { n: 0 }, save: J(save('养满的')), ...over });
const why = (t) => { const r = B.unpack(t); assert(!r.ok, '不该认：' + String(t).slice(0, 60)); assert(!r.save); return r.why; };

const tests = {
  '压了再摊开一样：空的、一个字、全一样、乱的、比字典还长的'() {
    let s = 7; const noise = (n) => Uint8Array.from({ length: n }, () => (s = (s * 16807) % 2147483647) & 255);
    for (const b of [new Uint8Array(), noise(1), noise(2), new Uint8Array(5000), noise(3000), noise(200000), new Uint8Array(200001).map((_, i) => i % 7)]) { const r = B.unfold(B.squash(b)); assert(r && Buffer.compare(Buffer.from(r), Buffer.from(b)) === 0, b.length); }
    assert.equal(B.unfold(B.squash(new Uint8Array(4e6))), null); assert.equal(B.unfold('a.b'), null); // 小小一段摊开成一大片的不要
    for (let i = 0; i < 300; i++) B.unfold(Array.from(noise(40), (v) => 'ABCxyz019-_'[v % 11]).join('')); // 乱写的不会卡住、不会报错
  },
  '三种存档都一字不差地回来，多出来的话和断行不碍事'() {
    for (const k in CASES) {
      const was = save(k), t = B.pack(was, { at: T0, photos: 4 }), r = B.unpack(t); assert(r.ok, k); assert.deepEqual(J(r.save), J(was), k); assert.equal(r.info.at, T0); assert.equal(r.info.photos, 4); assert.equal(r.info.seeds, was.seeds);
      const broken = `小葵 18:30\r\n看这个：\u200b${t.replace(/(.{50})/g, '$1\r\n ')}\n 收到了吗 ok`; assert.deepEqual(J(B.unpack(broken).save), J(was), k + '夹着别的话');
      console.log(`   ${k}：存档 ${JSON.stringify(was).length} 字，收成 ${t.length} 字`); assert(t.length < B.MAX / 3);
    }
    const i = B.unpack(B.pack(save('养满的'))).info; assert.equal(i.rats, 15); assert.deepEqual(i.own, ['小葵', '年糕糕', '芝麻']); assert.equal(B.about(save('新窝')).rats, 5);
  },
  '粮堆跟着一起回来：每一粒在哪儿都在，对不上的只丢位置，不丢粮'() {
    const L = load(require('esbuild').buildSync({ entryPoints: [path.join(root, 'src/sim/larder.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text), was = save('新窝'), key = Object.keys(was.hoard).find((k) => k !== 'rats');
    assert(key); was.hoard[key] = L.checkHoard({ in: 'ksc', out: 'kk', cheek: 's', at: { in: L.writeAt([{ src: 'in', seed: 0, n: 4 }, { src: 'in', seed: 1, n: 30 }, { src: 'in', seed: 9, n: 71 }]), out: L.writeAt([{ src: 'out', seed: 2, n: 5 }]) } }, true); assert(was.hoard[key].at, '位置没认'); const r = B.unpack(B.pack(was, { at: T0 })); assert(r.ok); assert.deepEqual(J(r.save.hoard), J(was.hoard));
    const bad = J(was); bad.hoard[key].at.in += 'zzz'; const q = B.unpack(seal(env({ save: bad }))); assert(q.ok); assert.equal(q.save.hoard[key].in, 'ksc'); assert.equal(q.save.hoard[key].at, undefined);
  },
  '不认的都说得出为什么'() {
    const t = B.pack(save('养满的'), { at: T0 }), [a, b, c] = t.split('.');
    for (const x of ['', '  \n', null, undefined, 5, {}]) assert.equal(why(x), 'empty'); assert.equal(why('x'.repeat(B.MAX + 1)), 'big');
    for (const x of ['你好', '{}', '[1,2]', JSON.stringify(save('养满的')), '<html>', '\u0000\u0001', 'PK\u0003\u0004']) assert.equal(why(x), 'foreign');
    for (const n of [9, 20, 200, t.length >> 1, t.length - 9, t.length - 1]) assert.equal(why(t.slice(0, n)), 'broken', '断在 ' + n);
    for (const n of [5, 100, b.length >> 1, b.length - 5]) assert.equal(why(`${a}.${b.slice(0, n)}${b[n] === 'A' ? 'B' : 'A'}${b.slice(n + 1)}.${c}`), 'broken', '改了第 ' + n); assert.equal(why(`${a}.${b}.0000000`), 'broken');
    assert.equal(why(`squeak2.${b}.${c}`), 'newer'); assert.equal(why('squeak9.什么都有'), 'newer');
    const s = env().save; for (const q of [env({ edition: B.EDITION + 1 }), env({ save: { ...s, version: 2 } }), env({ save: { ...s, garden: {} } }), env({ save: { ...s, stock: { ...s.stock, piano: 1 } } })]) assert.equal(why(seal(q)), 'newer');
    for (const q of [null, 1, [], {}, env({ save: null }), env({ save: [] }), env({ at: 'x' }), env({ at: 1e300 }), env({ edition: '1' }), env({ save: { version: 1 } }), env({ save: { ...s, pets: {} } }), env({ save: { ...s, steps: null } })]) assert.equal(why(seal(q)), 'broken', JSON.stringify(q)?.slice(0, 60));
    assert(B.unpack(seal(env())).ok); assert(B.unpack(seal(env({ photos: { n: 3, list: ['以后的照片'] } }))).ok, '带着照片的，旧页面照样读得回窝'); assert.equal(B.unpack(seal(env({ photos: { n: '<b>' } }))).info.photos, 0);
  },
  '里头藏着网页标签的：除了日记正文，哪儿都留不下尖括号'() {
    const BAD = '<img src=x onerror=alert(1)>', s = env().save, was = J(s); let left = 0;
    const walk = (v, f, at = '') => { for (const k of Object.keys(v)) { if (v[k] && typeof v[k] === 'object') walk(v[k], f, `${at}.${k}`); else f(v, k, `${at}.${k}`); } };
    for (const mode of ['文字', '全部', '名字']) {
      const q = J(was); if (mode === '名字') { const all = []; (function find(v) { if (v && typeof v === 'object') { all.push(v); Object.values(v).forEach(find); } })(q); for (const v of all) if (v !== q && v !== q.stock && !Array.isArray(v)) v[BAD] = BAD; } else walk(q, (o, k) => { if (mode === '全部' && k !== 'steps' || typeof o[k] === 'string') o[k] = BAD; });
      const r = B.unpack(seal(env({ save: q }))); assert(r.ok, mode); walk(r.save, (o, k, at) => { assert(!/[<>]/.test(k), `${mode} ${at}`); if (/[<>]/.test(String(o[k]))) { assert.match(at, /^\.diary\.\d+\.text$/, mode); left++; } }); assert(!r.info.own.some((n) => /[<>&"]/.test(n)));
    }
    assert(left > 0); assert(/esc\(q\.text\)/.test(fs.readFileSync(path.join(root, 'src/ui/ui.js'), 'utf8')), '日记正文进页面前要转义');
    const p = B.unpack(seal(JSON.parse(JSON.stringify(env()).replace('"save":{', '"save":{"__proto__":{"polluted":1},')))); assert(!p.ok); assert.equal({}.polluted, undefined);
  },
  '换上去：旧的收好，换得回来；存不下就一样都没动'() {
    const store = () => { const d = {}; let left = Infinity; return { d, limit(n) { left = n; }, getItem: (k) => d[k] ?? null, removeItem(k) { delete d[k]; }, setItem(k, v) { if (left-- <= 0) throw new Error('满了'); d[k] = String(v); } }; };
    const old = save('早先的'), next = B.unpack(B.pack(save('养满的'))).save;
    for (let n = 0; n < 3; n++) { const L = (globalThis.localStorage = store()); assert.equal(S.writeSave(old), true); L.d[S.UNDO_KEY] = '更早的'; const was = { ...L.d }; L.limit(n); const real = L.setItem; let k = 0; L.setItem = (a, b) => { if (k++ === n) throw new Error('满了'); L.limit(9); real(a, b); }; assert.equal(S.swapSave(next, '这份'), false, '第 ' + n); assert.deepEqual(L.d, was); }
    const L = (globalThis.localStorage = store()); S.writeSave(old); assert.equal(S.swapSave(next, B.pack(old)), true); assert.deepEqual(J(S.loadSave()), J(next));
    const back = B.unpack(L.d[S.UNDO_KEY]); assert.deepEqual(J(back.save), J(old)); assert.equal(S.swapSave(back.save, B.pack(next)), true); assert.deepEqual(J(S.loadSave()), J(old), '备份的几份小抄不能把新的又补回来'); assert.deepEqual(J(B.unpack(L.d[S.UNDO_KEY]).save), J(next));
    L.d[S.WHO_KEY] = '别的页面'; const was = { ...L.d }; assert.equal(S.swapSave(next, 'x'), 'stale'); assert.deepEqual(L.d, was); S.dropUndo(); assert(!(S.UNDO_KEY in L.d)); delete globalThis.localStorage;
  },
  '链接的卡片和图标：地址对得上，文件都在，不大'() {
    const page = fs.readFileSync(path.join(root, 'src/page.html'), 'utf8'), home = 'https://cryus-2000.github.io/squeak-for-you/', size = (f) => { const p = path.join(root, f); assert(fs.existsSync(p), f); return fs.statSync(p).size; };
    const links = [...page.matchAll(/(?:content|href)="([^"]*share\/[^"]+)"/g)].map((m) => m[1]); assert(links.length >= 3);
    for (const u of links) { if (/^https?:/.test(u)) assert(u.startsWith(home), u); size(u.replace(home, '')); } for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) assert(page.includes(`"${k}"`), k); assert(page.includes(`property="og:url" content="${home}"`));
    const m = JSON.parse(fs.readFileSync(path.join(root, 'share/app.webmanifest'), 'utf8')), at = (u) => new URL(u, home + 'share/app.webmanifest').href; assert.equal(at(m.start_url), home); assert.equal(at(m.scope), home); let sum = 0; for (const i of m.icons) assert(size('share/' + i.src) < 9e4, i.src);
    for (const f of fs.readdirSync(path.join(root, 'share'))) sum += size('share/' + f); assert(sum < 3.5e5, '一共 ' + sum); const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8'); assert(readme.includes('share/'));
  },
};
(async () => { for (const [name, f] of Object.entries(tests)) { await f(); console.log('ok 存档搬家：' + name); } })().catch((e) => { console.error(e); process.exit(1); });
