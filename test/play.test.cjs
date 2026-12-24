// node test/play.test.cjs   打着玩：每一样真的演到、演得完、收得干净，两只真的碰得到；什么时候喊停都停得住；不越出窝；仓鼠没有
const assert = require('assert'), path = require('path'), fs = require('fs'), Module = require('module'), root = path.join(__dirname, '..'), none = () => {}, { abs, hypot, max } = Math;
const dice = (n) => { let q = (n * 7919 + 1) % 2147483647; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }, real = Math.random;
dice(1);
const X = (() => { // 要显卡的只有一句，换成空的
  const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /home[\\/]home\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), q = s.replace(/new PMREMGenerator\(renderer\)\.fromScene\([^;]*?\)\.texture/, 'null'); assert.notEqual(q, s); return { contents: q, loader: 'js', resolveDir: path.dirname(a.path) }; }); } };
  const mods = `export { Home } from './src/home/home.js'; export { FORMS, romp } from './src/home/play.js'; export { overlap, samples, near } from './src/home/body.js'; export { LINES, OWN } from './src/sim/copy.js'; export { MOODS } from './src/own.js'; export { PETS } from './src/pets.js';`;
  return require('esbuild').build({ stdin: { contents: mods, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, plugins: [stub], loader: { '.webp': 'dataurl', '.mp3': 'dataurl' }, logLevel: 'error' }).then((r) => { const m = new Module('play'); m._compile(r.outputFiles[0].text, path.join(root, 'play.bundle.cjs')); return m.exports; });
})();
const pic = (w, h) => ({ width: w | 0, height: h | 0, data: new Uint8ClampedArray(4 * (w | 0) * (h | 0)) }), ctx = new Proxy({}, { get: (t, k) => (k === 'getImageData' ? (x, y, w, h) => pic(w, h) : k === 'createImageData' ? pic : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 256, height: 256 } : k in t ? t[k] : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 256, height: 256, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener: none, removeEventListener: none }) };
Object.assign(globalThis, { innerWidth: 1440, innerHeight: 900, window: globalThis });
function nest({ Home }, seed, floors = 1, n = [0, 1], key = 'rats') {
  dice(seed); const care = { food: 0.9, water: 0.9, clean: 0.9 }, ev = [];
  const h = new Home(key, { renderer: { domElement: { width: 1440, height: 900 }, shadowMap: {}, capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, compile: none, render: none, info: {} }, getCare: () => care, getLayout: () => null, getBond: () => 3, sound: none, stopSound: none, save: none, event: (k, d) => ev.push([k, d]), notify: none, lite: false, night: false, getFloors: () => floors, residents: () => n });
  return { h, ev, run(secs, look) { for (let i = 0; i < secs * 30; i++) { h.frame(1 / 30); if (look?.(i)) return true; } return false; } };
}
const hold = function* () { for (;;) yield; };
// 摆在空地上面对面，旁边的都站着不动；开头、中间、收尾由这里点
function stage(M, seed, { a = 0, b = 1, open = 'bow', forms = ['box'], end = 'wash', more = [] } = {}) {
  const w = nest(M, seed, 1, [...new Set([a, b, ...more])]); w.run(0.3); const [p, o] = [a, b].map((i) => w.h.pets.find((q) => q.index === i));
  w.h.pets.forEach((q, i) => { q.evict(0); q.queue = null; q.script = hold(); q.put(-5 + 2 * i, -3.6, 0); });
  const put = (q, x, h) => { q.put(x, 1.6, h); q.script = hold(); Object.assign(q.need, { energy: 0.9, food: 0.9, water: 0.9 }); }; put(p, -0.8, 1.57); put(o, 1.7, open === 'sneak' ? 1.57 : -1.4); w.run(0.2);
  const L = [...forms]; p.nearest = () => o; p.opener = () => open; p.rounds = () => forms.length; p.nextForm = (A, B, d) => { if (d.now !== 'open' && d.no.size) return null; const k = L.shift(); if (k === 'leap') d.over = p.overAt(A, B); return k; }; p.ending = () => end; p.onlookers = none; p.script = p.play(); p.doing = 'play'; return { ...w, p, o };
}
const clean = (p, tag) => { assert(!p.duet && !p.seeking && !p.held && !p.dreamy && !p.guest, tag + ' 还挂着'); assert(!p.reachOut && !p.action.mouth && !p.action.paw && !p.action.kick && !p.action.fold && p.shutTo === undefined && !p.rollTo && !p.bendTo && !p.unbend, `${tag} 没收干净 ${JSON.stringify([p.action.mouth, p.action.paw, p.action.kick, p.shutTo, p.rollTo, p.bendTo, p.unbend])}`); assert(!p.rig.tilt && !p.rig.bob, tag + ' 头还歪着'); };
const TALK = /[！!—]|像是|好像|大概|发呆|你|愣|四处|意犹未尽|咬|怕|疼|undefined/;
const forms = { nape: 0, box: 0, pin: 0, half: 0, wrestle: 0, shove: 0, circle: 0, rump: 0, leap: 0, spring: 0, let: 0 };
// 跟着演完，每一帧都看：不散架、不跳、不互相穿、不压家具
function follow(M, s, tag, look, T = 45) {
  const { p, o, h } = s, J = new Map(); let on = false, deep = 0, near = 9, talk = new Set();
  const over = !s.run(T, (i) => {
    const d = p.duet || o.duet; if (d?.kind === 'play') { on = true; s.D = d; } else if (on) return true;
    for (const q of [p, o]) { assert(isFinite(q.c.x + q.c.y + q.h + q.rig.joint[4].y), tag); const was = J.get(q); if (was) q.rig.joint.forEach((j, k) => assert(j.distanceTo(was[k]) < 0.36, `${tag} 跳了一下 ${j.distanceTo(was[k])}`)); J.set(q, q.rig.joint.map((j) => j.clone())); if (p.duet?.kind === 'play' && q.duet === p.duet) talk.add(q.status); if (on && !q.busy) for (const b of q.balls) assert(q.nav.clearance(b.x, b.z) > b.r - 0.12, tag + ' 压着家具'); }
    if (d && i % 2 === 0) { const v = M.near(p.rig, o.rig) && M.overlap(p.rig, o.rig, M.samples(p.rig), M.samples(o.rig)); if (v) deep = max(deep, v.d); near = Math.min(near, hypot(p.c.x - o.c.x, p.c.z - o.c.z)); } look?.(d, i);
  });
  assert(on, tag + ' 没打起来'); assert(!over, tag + ' 没完没了'); assert(deep < 0.16, `${tag} 穿进去 ${deep}`); for (const t of talk) assert(!TALK.test(t) || t === '在发呆', t); return { near, talk };
}
const tests = {
  async '名字不撞：没盖掉走路、转身那些本来就有的'() {
    const M = await X, p = nest(M, 1).h.pets[0], src = fs.readFileSync(path.join(root, 'src/home/critter.js'), 'utf8'); for (const k of Object.keys(M.romp)) { assert(!Object.hasOwn(p, k), k); assert(!new RegExp('^  (get |set )?\\*?' + k + '\\(', 'm').test(src), k); assert(!new RegExp('this\\.' + k + ' = ').test(src), k); }
  },
  async '每一样玩法都真的演到，碰得到，演得完，收得干净'() {
    const M = await X; assert.deepEqual(Object.keys(M.FORMS).sort(), Object.keys(forms).sort());
    for (const key in forms) for (let seed = 1; seed < 5 || (forms[key] < 3 && seed < 9); seed++) { // 临时演不成的换个种子补几回
      const s = stage(M, seed, { forms: [key], ...(key === 'let' ? { a: 3 } : {}) }); let paws = 0, mouth = 0, said = new Set(); const r = follow(M, s, key + seed, (d) => { if (d?.now === key) { for (const [x, y] of [[s.p, s.o], [s.o, s.p]]) { said.add(x.status); if (x.action.paw) paws++; if (x.action.mouth) mouth++; if (key === 'pin' && abs(x.rig.roll) > 2.9) forms.up = 1; } } });
      s.run(0.6); const e = s.ev.filter(([k]) => k === 'play'); if (!e.length) continue; /* 没有地方跳、横着躺不下，就不演 */ assert.equal(e.length, 1, key); if (!e[0][1].how.includes(key)) continue; forms[key]++; assert(e[0][1].how.includes('wash')); assert(said.size >= 2, [...said].join()); assert(r.near < 1.9, key + ' 离得太远 ' + r.near);
      if (!['circle', 'shove', 'leap'].includes(key)) assert(paws + mouth > 8, key + ' 没碰到'); if (key === 'pin' || key === 'let') assert(['pinMe', 'pinIt', 'letMe', 'letIt'].some((k) => e[0][1].how.includes(k)));
    }
    assert(forms.up); delete forms.up; for (const k in forms) assert(forms[k] >= 3, k + ' 只演成 ' + forms[k]);
  },
  async '屏幕一秒六十帧的时候，每一样也都演得成；一块儿蹦的不会撞上'() {
    const M = await X; for (const key in forms) { let n = 0; for (let seed = 1; seed < 4; seed++) { const s = stage(M, seed, { forms: [key], ...(key === 'let' ? { a: 3 } : {}) }); let on = false; for (let i = 0; i < 45 * 60; i++) { s.h.frame(1 / 60); if (s.p.duet?.kind === 'play') on = true; else if (on) break; } n += s.ev.some(([k, d]) => k === 'play' && d.how.includes(key)); } assert(n >= 2, key + ' 六十帧只演成 ' + n); }
    for (let seed = 1; seed < 7; seed++) { const s = stage(M, seed, { end: 'hop' }); let on = false, after = 0; s.run(45, () => { if (s.p.duet?.kind === 'play') on = true; else if (on && ++after > 45) return true; if (!after) return false; const v = M.near(s.p.rig, s.o.rig) && M.overlap(s.p.rig, s.o.rig, M.samples(s.p.rig), M.samples(s.o.rig)); assert(!v || v.d < 0.12, '蹦的时候撞上了 ' + (v && v.d)); }); assert(after, '没蹦'); }
  },
  async '六种开头、六种收尾都接得上，收完两只都空出来'() {
    const M = await X; for (const open of ['bow', 'sneak', 'charge', 'hops', 'poke', 'coy']) for (const seed of [1, 2]) { const s = stage(M, seed, { open }); follow(M, s, open); const e = s.ev.find(([k]) => k === 'play'); assert(e && e[1].how.includes('box'), open + JSON.stringify(e)); }
    for (const end of ['flop', 'wash', 'lick', 'nose', 'hop', 'chase']) { let n = 0; for (const seed of [1, 2, 3]) { const s = stage(M, seed, { end }); follow(M, s, end); const e = s.ev.find(([k]) => k === 'play'); if (!e) { assert(!s.D.how.length && !s.D.on, end); continue; } /* 一上来就没找着地方，散了 */ n++; assert(e[1].how.includes(end), end); if (end !== 'chase') { s.run(6, () => false); assert(!s.D.on); } } assert(n >= 2, end + ' ' + n); }
  },
  async '半路喊停：哪一样、什么时候、叫走哪一只，都马上停住，不留尾巴'() {
    const M = await X; let n = 0; for (const key of Object.keys(forms)) for (let c = 0; c < 6; c++) {
      const s = stage(M, c + 1, { forms: [key], open: ['bow', 'sneak', 'charge', 'hops', 'poke', 'coy'][c], ...(key === 'let' ? { a: 3 } : {}) }), who = c % 2 ? s.o : s.p, wait = 0.3 + c * 0.35; let t = 0; if (!s.run(30, () => { const d = s.p.duet; if (d?.kind === 'play' && (c < 3 ? d.now === key : d.now === 'open')) t += 1 / 30; return t > wait; })) continue;
      n++; delete s.p.nearest; who.interrupt(who.wait(30), 'stroked'); s.run(1.3); const other = who === s.p ? s.o : s.p; assert.equal(who.doing, 'stroked', `${key} ${c} ${who.pet.name} ${who.doing} ${who.status} ${who.busy} ${!!who.queue}`); clean(who, `${key} ${c} ${who.pet.name}`); assert(!other.duet || other.duet.kind !== 'play', key); assert(!other.held && !other.dreamy); s.run(0.7); assert(abs(who.c.y - who.y0) < 0.03, key + ' 没落地'); assert(abs(who.rig.roll) < 0.3, `${key} 没翻回来 ${who.rig.roll}`);
    } assert(n > 45, n);
  },
  async '脾气管着谁爱怎么玩：懒的爱躺着，跳得动的才跳背，小的才让'() {
    const M = await X, w = nest(M, 2, 1, [0, 1, 2, 3, 4]); w.run(0.2); const T = w.h.pets.map((p) => p.temper()), lazy = T.find((t) => t.lazy), quick = T.find((t) => t.quick), small = T.reduce((a, b) => (a.k < b.k ? a : b)), big = T.reduce((a, b) => (a.k > b.k ? a : b)); assert(lazy && quick);
    const F = M.FORMS; assert(F.half.w(quick, lazy) > 1.5 * F.half.w(quick, quick)); assert(F.leap.w(quick, lazy) > 0 && F.leap.w(lazy, quick) === 0); assert(F.let.w(small, big) > 0 && F.let.w(big, small) === 0 && F.let.w(big, big) === 0); assert(F.circle.w(lazy, quick) < 0.2 * F.circle.w(quick, quick));
  },
  async '放着不管也玩得花：几十场里样样都有，很少有两场一模一样'() {
    const M = await X, seen = {}, all = []; for (let seed = 1; seed < 15; seed++) { const w = nest(M, seed, 1, [0, 1, 2, 3, 4]); for (let i = 0; i < 5; i++) { for (const p of w.h.pets) Object.assign(p.need, { energy: 0.9, food: 0.9, water: 0.9 }); const p = w.h.pets[(seed + i) % 5]; if (!p.inside && !p.busy && !p.duet) p.interrupt(p.play(), 'play'); w.run(28); } for (const [k, d] of w.ev) if (k === 'play') { all.push(d.how.join()); d.how.forEach((q) => (seen[q] = (seen[q] || 0) + 1)); } }
    assert(all.length > 25, all.length); const kinds = Object.keys(forms).filter((k) => seen[k]); assert(kinds.length >= 9, kinds.join()); assert(['flop', 'wash', 'lick', 'nose', 'hop', 'chase'].filter((k) => seen[k]).length >= 5, JSON.stringify(seen)); assert(new Set(all).size > 0.85 * all.length, new Set(all).size + '/' + all.length); assert(seen.watch, '没有围观的');
  },
  async '楼上地方小，挑得开的玩；谁也不掉出去'() {
    const M = await X; let n = 0; for (let seed = 1; seed < 9; seed++) { const w = nest(M, seed, 3, [0, 1, 2, 3, 4, 5]); w.run(1); const lv = 1 + (seed % 2), [p, o] = w.h.pets; if (w.h.lvs <= lv) continue; const a = w.h.navs[lv], S = []; for (let i = 0; i < 400; i++) { const x = (Math.random() - 0.5) * 16, z = (Math.random() - 0.5) * 12; if (a.clearance(x, z) > 0.75) S.push({ x, z }); } const c = S[0], e = c && S.find((q) => { const l = hypot(q.x - c.x, q.z - c.z); return l > 1.9 && l < 3.5; }); if (!e) continue;
      for (const [q, s] of [[p, c], [o, e]]) { q.evict(lv); q.put(s.x, s.z, 0); q.lv = lv; Object.assign(q.need, { energy: 0.9, food: 0.9, water: 0.9 }); q.interrupt(hold(), 'wait'); } w.run(0.3); p.nearest = () => o; o.interrupt(o.wait(4), 'loaf'); p.interrupt(p.play(), 'play'); let been = false; w.run(40, () => { if (p.duet?.kind === 'play') been = true; else if (been) return true; for (const q of [p, o]) if (q.duet?.kind === 'play' && !q.busy) { assert.equal(q.lv, lv); assert(q.c.y > q.y0 - 0.05); for (const b of q.balls) assert(q.nav.clearance(b.x, b.z) > b.r - 0.14, `${q.duet.now} 出界 ${q.nav.clearance(b.x, b.z) - b.r}`); } }); n += w.ev.some(([k]) => k === 'play'); } assert(n >= 2, '楼上只打成 ' + n);
  },
  async '第三只：停下来看，看完还跟着一起追'() {
    const M = await X; let look = 0, run = 0; for (let seed = 1; seed < 9; seed++) { const s = stage(M, seed, { forms: ['pin', 'nape'], end: 'chase', more: [3] }), q = s.h.pets.find((x) => x.index === 3); q.put(0.9, -0.9, 0); s.p.nextForm = (A, B, d) => (d.how.includes('pin') ? 'nape' : 'pin'); s.p.onlookers = (o, d) => { q.interrupt(q.lookOn(s.p, o, d, s.p.middleOf(o)), 'watch'); }; const at = {}; s.run(45, () => { if (/^在旁边看/.test(q.status)) at.look = 1; if (/^追着/.test(q.status) && !q.duet) at.run = 1; assert(q.status.length < 24); }); look += at.look || 0; run += at.run || 0; s.run(8); assert(!/^追着/.test(q.status) || q.duet, q.status); } assert(look >= 5 && run >= 1, look + ' ' + run);
  },
  async '不打架的时候：蹭脸、并排走、从背上翻过去、跟着去吃饭'() {
    const M = await X, n = { cheek: 0, amble: 0, clamber: 0, meal: 0 };
    for (let seed = 1; seed < 13; seed++) {
      let s = stage(M, seed); s.o.script = s.o.wait(1); s.p.script = s.p.greet(); s.run(14, () => /^蹭.*的脸/.test(s.p.status) && ++n.cheek);
      s = stage(M, seed); s.o.script = s.o.wait(1); s.p.script = s.p.amble(); s.run(16, () => /肩并肩/.test(s.p.status) && s.p.speed > 0.4 && s.o.speed > 0.4 && ++n.amble);
      s = stage(M, seed); s.p.script = hold(); s.p.put(-0.8, 1.6, 1.57); s.o.put(1.4, 1.6, -1.2); s.run(0.2); s.o.doing = 'loaf'; s.o.rig.setPose('flop', 9); s.o.script = s.o.wait(60); s.run(1); if (s.p.lounger()) { s.p.script = s.p.clamber(); let top = 0; s.run(16, () => { top = max(top, s.p.c.y - s.p.y0); return top > 0.3 && s.p.c.y - s.p.y0 < 0.01 && !s.p.duet; }); if (top > 0.3) { n.clamber++; s.run(0.5); assert(abs(s.p.c.y - s.p.y0) < 0.03); assert(!s.p.busy); } }
      s = stage(M, seed); s.p.script = hold(); s.o.put(-0.8, 1.6, -1.57); s.p.put(1.2, -0.6, 0); s.run(0.1); s.o.need.food = s.p.need.food = 0.3; s.o.interrupt(s.o.eat(), 'eat'); s.run(0.4); if (s.p.diner()) { s.p.interrupt(s.p.sameMeal(), 'sameMeal'); s.run(1, () => /^跟着.*去吃饭/.test(s.p.status) && ++n.meal); }
    } for (const k in n) assert(n[k] >= 2, k + ' ' + n[k]);
  },
  async '仓鼠独居：想都不会想，嘴上也不提'() {
    const M = await X, w = nest(M, 2, 1, [9], 'syrian'), p = w.h.pets[0]; assert.deepEqual(p.palWants(), { amble: 0, clamber: 0, sameMeal: 0 }); const kinds = new Set(); w.run(300, () => { kinds.add(p.doing); assert(!p.duet); }); for (const k of ['play', 'tag', 'amble', 'clamber', 'sameMeal', 'watch', 'greet']) assert(!kinds.has(k), k); assert(!w.ev.some(([k]) => k === 'play'));
  },
  async '日记只写真演过的：带条件的句子，条件都是报得出来的'() {
    const M = await X, ok = new Set(['rat', 'ham', 'night', 'where', 'b', 'many', 'pounce', 'coy', 'watch', 'flop', 'wash', 'lick', 'nose', 'hop', 'chase', ...Object.keys(forms), ...['pounce', ...Object.keys(forms)].flatMap((k) => [k + 'Me', k + 'It'])]);
    const sets = [M.LINES.play, ...M.OWN.map((o) => o.play || []), ...Object.values(M.MOODS).map((m) => m.own.play || [])]; let n = 0; for (const s of sets) for (const l of s) if (Array.isArray(l)) { n++; for (const t of l[0].split(' ')) assert(ok.has(t), t); } else assert(!/按|躺|推|顶|跳|滚|舔|洗|拱/.test(l), '没条件，却写了具体动作：' + l); assert(n > 15); assert(M.LINES.play.filter((l) => !Array.isArray(l)).length >= 2);
  },
};
(async () => { let bad = 0; const only = process.argv[2]; for (const [k, f] of Object.entries(tests)) if (!only || k.includes(only)) try { await f(); console.log('ok  ', k); } catch (e) { bad++; console.log('FAIL', k, '\n', e.stack.split('\n').slice(0, 4).join('\n')); } Math.random = real; console.log(bad ? bad + ' 条没过' : '全部通过'); process.exit(bad ? 1 : 0); })();
