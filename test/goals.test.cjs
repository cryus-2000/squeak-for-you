// node test/goals.test.cjs          盼头：加盖的条件、接着做的小事、小脚印、从前的存档
// node test/goals.test.cjs --play   头 40 分钟什么时候有动静；每天 5 / 15 / 40 分钟，两个月的曲线
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(__dirname, '..');
const code = require('esbuild').buildSync({ stdin: { contents: `export * from './src/sim/sim.js'; export * as store from './src/store.js'; export * as goals from './src/sim/goals.js'; export * as goods from './src/sim/goods.js'; export * as copy from './src/sim/copy.js'; export { PETS, HOMES } from './src/pets.js'; export { planOf } from './src/home/plans/index.js';`, resolveDir: root }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8' }).outputFiles[0].text;
const m = new Module('goals'); m._compile(code, path.join(root, 'goals.bundle.cjs')); const { createSim, store, goals: G, goods, copy, PETS, HOMES, planOf } = m.exports, { readSave, mend, backup } = store;
const rng = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const HOUR = 3600e3, DAY = 24 * HOUR, T0 = new Date(2026, 2, 2, 9, 0).getTime(), bits = (a) => a.reduce((n, i) => n | (1 << i), 0), COMING = [0, 1, 2, 3, 5, ...store.ORDER], first = (n) => bits(COMING.slice(0, n));
const KEYS = ['patrol vet', 'rush corner', 'flop snooze', 'zoom snatch', 'primp redo', 'come tag-along', 'haul tuck', 'sway sniffyou', 'stomp summit', 'pouch inspect', 'sprint sandroll', 'tunnel slowcall'].map((t) => t.split(' '));
function make(raw, { at = T0, seed = 1 } = {}) {
  const w = { t: at, said: [], levels: [], around: null }; w.sim = createSim({ save: readSave(raw), now: () => w.t, random: rng(seed), onNotice: (t, g, top, m) => w.said.push({ t: w.t, text: t, kind: m?.kind || '', at: m?.at }), around: () => w.around, onPage: (p) => void w.said.push({ t: w.t, text: p.text, kind: 'page' }) }); return w;
}
const save = (w) => JSON.parse(JSON.stringify(w.sim.state)), again = (w, o) => make(save(w), { at: w.t, ...o });
const V1 = { version: 1, which: 2, pats: 63, rubbed: 7, seeds: 41 }, TWO = { ...V1, guide: 99, home: 'rats' }; // 十二只都在、还没有楼
const LIVE = (n, seen, more = {}) => ({ version: 1, guide: 99, here: first(n), steps: 200, pats: first(n), floors: { want: 0, seen }, ...more });
const wait = (w, sec) => { for (let k = 0; k < sec; k += 2) { w.t += 2000; w.sim.tick(2); } };
// 照着单子做一件
function doIt(w, q) {
  const s = w.sim, rat = s.residents('rats')[0], other = s.residents('rats')[1], i = q.pet ?? rat, fav = goods.FAVOURITE[i], act = { seed: 'feed', apple: 'apple', yogurt: 'yogurt', berry: 'berry' }[fav] || 'apple';
  const on = { food: () => { w.sim.state.homes[q.home].food = 0.3; s.refill(q.home, 'food'); }, water: () => { w.sim.state.homes[q.home].water = 0.3; s.refill(q.home, 'water'); }, clean: () => s.clean(q.home), weigh: () => s.weigh(i), treat: () => s.event('treat', { pet: i, food: 'seed' }), treatsolo: () => s.closeAct(i, 'feed'), nestplay: () => s.event('nest', { pet: rat }), toy: () => s.event('toy', { pet: rat }), chase: () => (q.id === 'more' ? s.event('toy', { pet: i }) : s.event('chase', { pet: rat, with: [other] })),
    pet: () => s.event('petted', { pet: i, sec: 5 }), spot: () => s.event('petted', { pet: i, sec: 5, favourite: true }), stroke: () => s.event('petted', { pet: i, sec: 5 }), favourite: () => s.event('petted', { pet: i, sec: 5, favourite: true }), snack: () => s.closeAct(i, act), rouse: () => s.closeAct(i, act), brux: () => { s.stroke(i, 1); s.brux(i); s.rise(); }, lift: () => s.event('carry', { pet: i, item: 'bed' }),
    nose: () => s.event('greet', { pet: rat, with: [other] }), lick: () => s.event('groom', { pet: rat, with: [other] }), sip: () => s.event('drink', { pet: rat }), selfie: () => s.event('selfie', { pet: rat, how: 'good' }), sign: () => { for (const k of KEYS[i]) s.event('sign', { pet: i, sign: k }); }, drinks: () => s.event('drink', { pet: rat }), eats: () => s.event('eat', { pet: rat }), digsolo: () => s.event('dig', { pet: i }), ratwheel: () => s.event('wheel', { pet: rat }), ratdig: () => s.event('dig', { pet: rat }) }[q.kind];
  if (on) on(); else if (['wave', 'peek', 'tickle', 'stand'].includes(q.kind)) s.closeAct(i, q.kind); else s.event(q.kind, { pet: i, with: q.pet === null ? [other] : [] });
}
const finish = (w, q) => { for (let k = 0; k < 40; k++) { doIt(w, q); w.t += 1000; const now = w.sim.agenda().rows.find((r) => r.id === q.id); if (!now || now.done || now.text !== q.text) return true; } return false; };

const tests = {
  '左上那枚：瓜子、能开工、还差几样、今天几件，只写最要紧的一样'() {
    const a = { seeds: 0, done: 1, total: 3, label: '今天 1/3' }, g = { title: '加盖二楼', floor: '二楼', conds: [1, 2, 3], left: 2, ready: false, building: false }, h = (x, y) => { const q = G.headline(x, y); return [q.kind, q.text]; };
    assert.deepEqual(h({ ...a, seeds: 5 }, { ...g, ready: true }), ['seeds', '收 5 颗']); assert.deepEqual(h(a, { ...g, left: 0, ready: true }), ['ready', '二楼能开工了']); assert.deepEqual(h(a, g), ['floor', '加盖二楼 1/3']); assert.deepEqual(h(a, { ...g, building: true }), ['today', '今天 1/3']); assert.deepEqual(h(a, null), ['today', '今天 1/3']);
  },
  '加盖差的每一样都说得出怎么凑、带去哪儿；凑齐的不说'() {
    for (let n = 5; n <= 12; n++) for (const seen of [1, 2]) for (const pats of [0, 0b11, 4095]) {
      const w = make(LIVE(n, seen, { pats, goals: { ok: seen, done: 1 }, steps: 0 })), s = w.sim, g = s.goal(), rats = s.residents('rats'); if (!g || g.building) continue;
      for (const c of g.conds) { if (c.done) { assert(!c.verb); continue; } assert(c.tip && c.verb && !/[{}]|undefined/.test(c.tip), c.tip); if (c.key === 'patted') assert(rats.includes(c.pet) && !((pats >> c.pet) & 1)); if (c.key === 'close') assert(rats.includes(c.pet)); if (c.key === 'rats') assert.equal(c.to, s.next().ready ? 'parcel' : 'pet'); }
    }
  },
  '还差一样只说一回；轮到说的时候楼已经在搭了，就不说'() {
    const w = make(LIVE(7, 1, { goals: { ok: 1, done: 2 } })), s = w.sim, got = []; const v = createSim({ save: s.state, now: () => w.t, random: rng(1), onNotice: (t, g, top, m) => got.push([t, m]), around: () => null, onPage() {} });
    for (let k = 0; k < 900; k++) { w.t += 2000; v.tick(2); } const one = got.filter(([t]) => /就差一样|还差一样/.test(t)); assert.equal(one.length, 1, got.map((q) => q[0]).join('|')); assert.equal(one[0][1].ok(), true); v.state.goals.done = 3; assert.equal(one[0][1].ok(), false); assert(v.startFloor()); assert.equal(one[0][1].ok(), false);
  },
  '别的房子不提加盖（有侧屋的提侧屋）；每座房子、每家摆什么，都不派做不了的事'() {
    const NEEDS = { nestplay: 1, huddle: 1, ratwheel: 1, tunnel: 1, hammock: 1, lookout: 1, peas: 1, hide: 1, chew: 1, ratdig: 1 }, types = make(LIVE(12, 3)).sim.houses().map((h) => h.type); assert.equal(types.length, 5); const met = new Set();
    for (const house of types) for (const bare of [false, true]) {
      const w = make(LIVE(12, 3), { seed: 7 }), s = w.sim; if (house !== 'wood') { assert(s.moveTo(house).ok); const g = s.goal(); assert.equal(!!g?.wing, planOf(house).wing !== null, house); assert(!g || g.wing); const a = s.agenda(); assert.equal(a.rows.length, 3); if (!g) assert.equal(G.headline(a, g).kind, 'today'); }
      if (bare) { const L = () => ['bowl', 'bottle'].map((key, k) => ({ key, x: k, z: 2, r: 0, lv: 0 })); if (house === 'wood') s.state.layouts.rats = L(); else s.state.houses[house].layout = L(); }
      for (let d = 0; d < 60; d++) { w.t += DAY; s.tick(1); for (let k = 0; k < 3; k++) { for (const q of s.today()) { met.add(q.kind); if (bare && q.home === 'rats') assert(!NEEDS[q.kind], `${house} 空窝里派了 ${q.kind}`); } for (const q of s.today()) s.swap(q.id); } for (const q of s.today()) finish(w, q); wait(w, 60); const m = s.agenda().rows.find((q) => q.id === 'more'); if (bare && m) assert(!/跑轮/.test(m.text) || PETS[m.pet].hamster, m.text); }
    }
    assert(met.size > 20 && ['tunnel', 'hammock', 'huddle'].every((k) => met.has(k))); // 摆着的时候真会派到
  },
  '做到了说得出是谁：没写名字的补一句，照料的说那一家'() {
    const w = make(LIVE(12, 3)), s = w.sim; for (let d = 0; d < 40; d++) { for (const q of s.today()) if (!q.done) finish(w, q); w.t += DAY; s.tick(1); }
    const L = w.said.filter((x) => x.kind === 'task').map((x) => x.text); assert(L.length > 60); const names = PETS.map((p) => p.name).join('|'), bad = L.filter((t) => !new RegExp(names + '|大鼠们|它').test(t.split('做到了。')[1]) && !new RegExp(names).test(t)); assert.deepEqual(bad, []); assert(L.every((t) => !/undefined|null|[{}]/.test(t)));
  },
  '加盖：条件凑齐了点开工才搭，一层一层来'() {
    const w = make(null), s = w.sim, st = s.state; let q = s.goal(); assert.equal(q.title, '加盖二楼'); assert.deepEqual(q.conds.map((c) => [c.key, c.have, c.need]), [['rats', 5, 6], ['patted', 0, 5], ['done', 0, 3]]); assert.equal(s.startFloor(), false);
    while (s.residents('rats').length < 6) { st.steps = 200; s.welcome(); } for (const i of [0, 1, 2, 3, 5]) s.touch(i); st.goals.done = 2; assert.equal(s.goal().ready, false); assert.equal(s.floors().due, false); assert.equal(s.raise(), null); st.goals.done = 3;
    assert.equal(s.goal().ready, true); assert.equal(s.floors().due, false); assert(s.startFloor()); assert.deepEqual([s.floors().due, s.floors().open, s.goal().building, s.goal().ready], [true, 2, true, false]); assert.equal(s.startFloor(), false); // 连点两下只算一回
    assert.equal(again(w).sim.floors().due, true); // 点完就关了页面，下回接着搭
    assert.equal(s.raise().to, 2); q = s.goal(); assert.deepEqual([q.title, q.lv, q.building], ['加盖三楼', 2, false]);
    while (s.next()) { st.steps = 200; s.welcome(); } assert.equal(s.residents('rats').length, 9); assert.equal(s.floors().due, false); st.pets.forEach((p) => (p.xp = 9)); st.goals.done = 8; assert(s.startFloor()); assert.equal(s.raise().to, 3); assert.equal(s.goal().title, '搭阳光房'); assert.equal(s.startFloor(), false);
    s.restart(); assert.equal(s.goal().title, '加盖二楼'); assert.equal(st.goals.done, 0);
  },
  '加盖：一直不理，十二只照样来齐，都住得下'() {
    const w = make(null), s = w.sim; while (s.next()) { s.state.steps = 500; assert(s.welcome()); } assert.equal(s.residents('rats').length, 9); assert.deepEqual([s.floors().built, s.floors().due], [1, false]); assert(s.comfort('rats')); wait(w, 120); assert.equal(s.floors().built, 1); assert.equal(s.adoption().need[0].key, 'floors');
  },
  '三种从前的存档：楼不少一层，该搭的照旧自己搭'() {
    for (const [raw, built, due, title] of [[V1, 1, true, null], [TWO, 1, true, null], [LIVE(12, 3), 3, false, '搭阳光房'], [LIVE(7, 2), 2, false, '加盖三楼'], [LIVE(7, 1), 1, true, null], [LIVE(12, 2), 2, true, null], [LIVE(12, 3, { floors: { want: 1, seen: 3 } }), 3, false, '搭阳光房'], [LIVE(5, 1), 1, false, '加盖二楼']]) {
      const w = make(raw), s = w.sim, F = s.floors(); assert.deepEqual([F.built, F.due], [built, due], JSON.stringify(raw)); if (title) assert.equal(s.goal().title, title); else assert(s.goal().building);
      if (due) { s.raise(); assert.equal(s.floors().due, false); } wait(w, 300); assert.equal(s.today().length, 3); assert(s.agenda().rows.length >= 3); const v = again(w).sim; assert.equal(v.floors().built, s.floors().built); assert.deepEqual(v.goal(), s.goal());
    }
  },
  '旧版页面写过一回：点过头的、做过的、脚印都回得来'() {
    const w = make(LIVE(7, 2)), s = w.sim; s.state.goals.done = 9; s.state.goals.pets = { 5: 12 }; s.state.goals.prints = { 5: 1 }; const kept = JSON.parse(backup(s.state)), raw = save(w); delete raw.goals; delete raw.own; const back = readSave(mend(raw, kept)); assert.deepEqual(back.goals, readSave(save(w)).goals);
    // 旧版页面里自己加了楼：不少，也不倒退
    const up = save(w); up.floors.seen = 3; up.here = first(12); up.goals.ok = 2; assert.equal(make(up).sim.floors().built, 3); assert.equal(make(up).sim.goal().wing, true);
  },
  '坏数据：逐项回落'() {
    for (const g of [null, 0, 'x', [], {}, { ok: 99 }, { ok: '2', done: -4, pets: [1, 2], prints: { a: 3, 40: 2, 5: 99 }, more: [{ kind: 'constructor' }], last: [1, '<b>'], told: 5 }, { more: [null] }, { more: [{ kind: 'pet', pet: 99, have: NaN }] }]) {
      const r = readSave({ ...LIVE(7, 2), goals: g }).goals; assert(r.ok >= 1 && r.ok <= 3); assert(r.done >= 0); assert(!JSON.stringify(r).includes('null')); for (const [k, v] of Object.entries(r.prints)) assert(+k < 12 && v <= 3); const w = make({ ...LIVE(7, 2), goals: g }); wait(w, 60); w.sim.agenda(); w.sim.prints(); w.sim.goal();
    }
  },
  '接着做：照料和陪玩做完了，歇一歇才来下一件；做完有话说，不给瓜子'() {
    const w = make(LIVE(12, 3)), s = w.sim; wait(w, 60); let a = s.agenda(); assert.equal(a.rows.length, 3); assert.equal(a.now.id, 'care'); for (const id of ['care', 'play']) assert(finish(w, s.today().find((q) => q.id === id))); a = s.agenda(); assert.match(a.label, /^收 5 颗$/); assert.equal(s.takeAll(), 5); assert.match(s.agenda().label, /今天 2\/3/);
    wait(w, 4); const q = s.agenda().rows[3]; assert(q); const had = s.state.seeds, n = w.said.length, done = s.state.goals.done; assert(finish(w, q), q.kind); assert.equal(s.state.goals.done, done + 1); assert(w.said.slice(n).some((x) => x.kind === 'more')); assert(s.state.seeds - had <= 4); assert.equal(s.agenda().rows.length, 3); wait(w, 76); assert.equal(s.agenda().rows.length, 3); wait(w, 20); assert(s.agenda().rows[3]); assert(s.swapMore());
  },
  '做到一半的小事，过了零点接着做；做完的、没动过的照旧换新的'() {
    const w = make(LIVE(12, 3)), s = w.sim; s.today(); const base = { home: 'rats', pet: null, taken: false }; s.state.daily.tasks = [{ ...base, kind: 'toy', have: 2 }, { ...base, kind: 'groom', have: 1 }, { ...base, kind: 'weigh', pet: 0, have: 0 }]; w.t += DAY; s.tick(1);
    const L = s.state.daily.tasks.map((q) => [q.kind, q.have]); assert(L.some(([k, n]) => k === 'toy' && n === 2), JSON.stringify(L)); assert(!L.some(([k, n]) => k !== 'toy' && n)); assert.equal(s.today().length, 3);
  },
  '添了新家具：说清楚是哪个家的；三层搭好提一次换房子，菜单里有那一页才提'() {
    const w = make(LIVE(12, 3)), s = w.sim; wait(w, 30); assert(!w.said.some((x) => x.kind === 'news')); s.state.pets[9].xp = 400; wait(w, 300); const L = w.said.filter((x) => x.kind === 'news').map((x) => x.text).join(); assert.match(L, /布丁家/); assert(!/汤圆家|团子家/.test(L)); assert(!w.said.some((x) => x.kind === 'house'));
    const said = [], v = createSim({ save: readSave(LIVE(12, 3)), now: () => w.t, random: rng(2), shelf: () => true, onNotice: (t, g, top, m) => m?.kind === 'house' && said.push(t) }); for (let k = 0; k < 200; k++) { w.t += 2000; v.tick(2); } assert.equal(said.length, 1); assert.match(said[0], /三层都搭好了/); assert.equal(v.state.goals.told.house, 1);
    const old = readSave({ ...LIVE(12, 3), goals: { ok: 3, told: { bond: 2, pets: 12 } } }).goals.told; assert(Object.values(old.homes).every((n) => n === -1)); assert.equal(old.house, 0);
  },
  '没有架子挂的房子：脚印只说收好了'() {
    for (const [t, re] of [['wood', /挂起来/], ['green', /收好/], ['tree', /收好/]]) { const w = make(LIVE(12, 3)), s = w.sim; s.moveTo(t); s.state.goals.pets = { 0: 3 }; w.t += 60e3; wait(w, 10); assert.equal(s.prints()[0].stage, 1, t); const L = s.state.diary.map((q) => q.text).filter((x) => /软陶/.test(x)); assert(L.length && L.every((x) => re.test(x)), t + L); }
  },
  '每一种都做得完'() {
    const seen = new Set(); for (let seed = 1; seed < 400 && seen.size < Object.keys(G.MORE).length; seed++) { const w = make(LIVE(12, 3, { snacks: { berry: 5 } }), { seed }), s = w.sim; s.state.pets.forEach((p) => (p.xp = 300)); w.around = PETS.slice(0, 12).map((_, i) => ({ i, asleep: i % 3 === 1 })); s.event('sign', { pet: 0, sign: 'vet' }); for (const id of ['care', 'play']) finish(w, s.today().find((q) => q.id === id)); wait(w, 30); const q = s.agenda().rows[3]; if (!q || seen.has(q.kind)) continue; const d = s.state.goals.done; assert(finish(w, q), q.text); assert.equal(s.state.goals.done, d + 1, q.text); seen.add(q.kind); }
    assert.deepEqual([...seen].sort(), Object.keys(G.MORE).sort());
  },
  '一万种情形：说的事这会儿都做得到'() {
    const r = rng(77), kinds = {}; let n = 0, none = 0; const w0 = [3, 5, 6, 8, 12].map((k) => LIVE(Math.max(5, k), 1));
    for (let k = 0; k < 250; k++) {
      const raw = w0[k % w0.length], w = make({ ...raw, snacks: { berry: Math.floor(r() * 2) }, floors: { want: 0, seen: 1 + Math.floor(r() * 3) } }, { seed: k + 1 }), s = w.sim, st = s.state; let signed = false; st.pets.forEach((p) => (p.xp = r() * 200));
      for (let j = 0; j < 40; j++) {
        const home = HOMES[Math.floor(r() * 4)], live = s.homes().includes(home.key) ? home.key : 'rats'; w.around = r() < 0.05 ? null : s.residents(live).map((i) => ({ i, asleep: r() < 0.4 })); if (r() < 0.05) { s.event('sign', { pet: 0, sign: 'patrol' }); signed ||= st.goals && KEYS && s.agenda && w.sim && raw && true; }
        for (const q of st.daily.tasks) { q.have = 99; q.taken = true; } st.goals.more = []; w.t += 40e3; s.tick(2); const q = st.goals.more[0]; n++; if (!q) { none++; continue; } kinds[q.kind] = (kinds[q.kind] || 0) + 1;
        const d = G.MORE[q.kind], p = q.pet >= 0 && w.around?.find((o) => o.i === q.pet), rat = q.pet >= 0 && !PETS[q.pet].hamster, text = s.agenda().rows[3].text; assert(text && !/[{}]|undefined/.test(text), text); if (q.pet >= 0) assert(s.here(q.pet), text); if (d.who === 'rat') assert(rat);
        if (d.lv) assert(s.bond(q.pet).level >= d.lv); if (d.awake && w.around) assert(p && p.asleep === (q.key === 'snooze'), text); if (d.asleep) assert(p?.asleep, text); if (/蓝莓/.test(text)) assert(st.snacks.berry > 0); if (q.kind === 'sign') assert(signed && KEYS[q.pet].includes(q.key)); if (d.who === 'rats' && w.around) assert(w.around.some((o) => !PETS[o.i].hamster && !o.asleep));
        // 它这会儿睡着了、走开了：没开始做的悄悄换掉
        if (d.awake && q.key !== 'snooze' && r() < 0.3) { w.around = s.residents('rats').map((i) => ({ i, asleep: true })); w.t += 2000; s.tick(2); const v = st.goals.more[0]; assert(!v || !(G.MORE[v.kind].awake && v.key !== 'snooze')); }
      }
    }
    assert(none < n * 0.01, none); return `${n} 回 ${JSON.stringify(kinds)}`;
  },
  '等着看的挂太久就换；做到一半睡着了留着'() {
    const w = make(LIVE(12, 3)), s = w.sim, st = s.state, up = (nap) => (w.around = s.arrived().map((i) => ({ i, asleep: nap }))); up(false); s.event('sign', { pet: 0, sign: 'vet' }); for (const q of st.daily.tasks) { q.have = 99; q.taken = true; } st.goals.more = [{ kind: 'sign', pet: 3, key: 'zoom', have: 0 }]; wait(w, 110); assert.equal(st.goals.more[0].kind, 'sign'); wait(w, 20); assert.notEqual(st.goals.more[0].key, 'zoom');
    st.goals.more = [{ kind: 'pet', pet: 3, key: '', have: 11 }]; up(true); wait(w, 60); assert.equal(st.goals.more[0].have, 11);
  },
  '小脚印：满三件自己来一枚，后两步花瓜子，不催'() {
    const w = make(LIVE(12, 3, { seeds: 25 })), s = w.sim, st = s.state, of = (i) => s.prints().find((p) => p.i === i); assert.equal(s.prints().length, 12); st.goals.pets = { 5: 3 }; w.t += 60e3; wait(w, 10); assert.equal(st.goals.prints[5], 1); assert(w.said.some((x) => x.kind === 'print')); assert(s.diary().some((q) => /可可的前爪/.test(q.text)));
    assert.equal(s.press(5).ok, false); st.goals.pets[5] = 10; assert.equal(of(5).can, false); assert.match(of(5).text, /还差 5 颗/); st.seeds = 100; assert.deepEqual([s.press(5).cost, st.seeds, st.goals.prints[5]], [30, 70, 2]); assert.equal(s.press(5).ok, false); st.goals.pets[5] = 22; assert(s.press(5).ok); assert.equal(st.seeds, 10); assert.equal(of(5).text, G.PRINT_SAY.full); assert.equal(s.press(5).ok, false); for (const j of [-1, 99, 'x', null, undefined]) assert.equal(s.press(j).ok, false);
  },
  '新花色和新家具能用了：说一声，从前就有的不补说'() {
    const w = make(LIVE(12, 3)), s = w.sim; wait(w, 60); assert(!w.said.some((x) => x.kind === 'news')); s.residents('rats').slice(0, 3).forEach((i) => (s.state.pets[i].xp = 50)); w.t += 60e3; wait(w, 10); const L = w.said.filter((x) => x.kind === 'news'); assert.equal(L.length, 1); assert.match(L[0].text, /苔草屋顶/); assert.match(L[0].text, /另外鼠鼠家有 \d+ 样新家具能买了/); assert(!/不要瓜子/.test(L[0].text)); wait(w, 60); assert.equal(w.said.filter((x) => x.kind === 'news').length, 1);
    const v = make(null); wait(v, 30); assert(!v.said.some((x) => x.kind === 'news'));
  },
  '说有新东西的那句：点“去挑”，开到说的那一格、那个家；几家一样多就并成一句'() {
    const news = (w) => w.said.filter((x) => x.kind === 'news').at(-1), up = (f, seed = 1, more = {}) => { const w = make(LIVE(12, 3, more), { seed }); wait(w, 30); f(w.sim); w.t += 60e3; wait(w, 200); return w; };
    let w = up((s) => (s.state.pets[9].xp = 400), 1, { pets: PETS.slice(0, 12).map((_, i) => ({ xp: i === 9 ? 0 : 400 })) }); const who = HOMES.find((h) => h.pets.includes(9)).key; assert.equal(news(w).at.home, who, news(w).text); assert.match(news(w).text, /^布丁家能添新家具了/); assert.equal(news(w).at.tab, 'furniture'); assert(goods.FURNITURE[news(w).at.ware]);
    const seven = make(LIVE(5, 1)); wait(seven, 30); while (seven.sim.arrived().length < 6) { seven.sim.state.steps = 200; seven.sim.welcome(); } seven.t += 60e3; wait(seven, 60); assert.match(news(seven).text, /雏菊田/); assert.deepEqual(news(seven).at, { tab: 'look' });
    w = up((s) => s.residents('rats').concat(9, 10, 11).forEach((i) => (s.state.pets[i].xp = 400))); const t = news(w).text; assert(!/一共 \d+ 样/.test(t), t); if (/各有/.test(t)) assert.match(t, /、.*各有 \d+ 样新家具能买了/); assert.equal(new Set(t.match(/有 \d+ 样/g)).size, (t.match(/有 \d+ 样/g) || []).length, t); return t;
  },
  '日记写满了，印了小脚印那句也写得上'() {
    const w = make(LIVE(12, 3)), s = w.sim; for (let k = 0; k < 14; k++) s.state.diary.push({ day: s.state.daily.day, time: '09:00', text: '平常的一句 ' + k, pets: [0], id: 'eat' }); s.state.goals.pets = { 5: 3 }; w.t += 60e3; wait(w, 10); assert(s.diary().some((q) => /可可的前爪/.test(q.text))); assert(s.diary().length <= 14);
  },
  '头一步一直不理：过几分钟就不提了，后头的话接得上；先摸过的不再教摸'() {
    const w = make(null), s = w.sim; assert.equal(s.state.guide, 0); wait(w, 170); assert.equal(s.state.guide, 0); wait(w, 20); assert.equal(s.state.guide, 1); wait(w, 190); assert.equal(s.state.guide, 2);
    const v = make(null); for (let k = 0; k < 6; k++) v.sim.stroke(5, 1); v.sim.rise(); assert.equal(v.sim.state.guide, 0); v.sim.state.homes.rats.food = 0.3; v.sim.refill('rats', 'food'); assert.equal(v.sim.state.guide, 2); v.sim.restart(); assert.equal(v.sim.state.guide, 0);
  },
  '头一件小事做完：说一声还差几样能加盖，每层只说一回'() {
    const w = make(LIVE(5, 1)), n = () => w.said.filter((x) => x.kind === 'goal' && /^还差.样，就能/.test(x.text)).length; w.sim.state.goals.done = 0; w.t += 60e3; wait(w, 10); assert.equal(n(), 0); w.sim.state.goals.done = 1; w.t += 60e3; wait(w, 10); assert(!w.sim.goal().ready); assert.equal(n(), 1); wait(w, 60); assert.equal(n(), 1);
  },
  '文案：干净，不带名字，不重样'() {
    const all = []; (function walk(v) { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })([G.GOAL_SAY, G.MORE_SAY, G.SIGN_SAY, G.DID, G.PRINT_SAY, G.NEWS, G.NEAR, copy.TASKS]);
    for (const t of all) { assert(!/治愈|温馨|陪伴|每一天|手心|守护|美好|小确幸|萌|解锁|任务|目标|奖励|完成|\p{Extended_Pictographic}/u.test(t), t); for (const p of PETS.slice(0, 12)) assert(!t.includes(p.name), t); } assert(all.filter((t) => t.includes('！')).length <= all.length * 0.1); const long = all.filter((t) => t.length > 8); assert.equal(new Set(long).size, long.length, long.find((t, i) => long.indexOf(t) !== i)); assert.deepEqual(Object.keys(G.SIGN_SAY).sort(), KEYS.flat().sort());
  },
};
module.exports = tests;

// —— 模拟 ——  看着单子做的（care）和不怎么理单子的（free）
function live(w, r, sec, keen, log) {
  const s = w.sim, day0 = w.t; let i = 5, job = null, jobAt = 0; const act = () => { const f = s.goal(); if (f?.ready) { s.startFloor(); } if (s.floors().due) { const x = s.raise(); if (x) log('搭楼', x.to); } };
  for (let t = 0; t < sec; t += 5) {
    w.t += 5000; const pets = s.arrived(), rats = s.residents('rats'), any = (a) => a[Math.floor(r() * a.length)]; if (t % 40 === 0) i = any(pets); if (t % 120 === 0) w.around = pets.map((k) => ({ i: k, asleep: r() < 0.25 }));
    const a = s.agenda(), q = a.now; if (q && q.text !== job) { job = q.text; jobAt = t; } if (a.seeds && r() < 0.3) s.takeAll();
    if (q && r() < keen && t - jobAt > 10) { if (!G.MORE[q.kind]?.watch && q.id !== 'watch') doIt(w, q); } else if (r() < 0.45) s.event('petted', { pet: i, sec: 5, favourite: r() < 0.4 }); else if (r() < 0.12) s.closeAct(i, any(['feed', 'wave', 'peek', 'stand'])); else if (r() < 0.05) s.refill('rats', any(['food', 'water']));
    if (r() < 0.6) { const p = any(rats), b = any(rats.filter((k) => k !== p)); s.event(any(['eat', 'drink', 'groom', 'play', 'chase', 'greet', 'tunnel', 'hammock', 'sleep', 'huddle', 'nest', 'wheel']), { pet: p, with: [b] }); } if (r() < 0.1) { const p = any(pets); s.event('sign', { pet: p, sign: any(KEYS[p]) }); }
    s.tick(5); if (s.next()?.ready && r() < 0.4) { const x = s.welcome(); log('到家', x.name); } if (r() < 0.3) act();
  }
}
function play() {
  for (const [who, keen] of [['看着单子玩', 0.25], ['不怎么理单子', 0.04]]) {
    const gaps = [], two = [], three = [], small = [];
    for (let seed = 1; seed <= 30; seed++) {
      const w = make(null, { seed }), r = rng(seed * 13), ev = [], log = (k, x) => ev.push([w.t, k, x]); w.sim.guide() && w.sim.passGuide(); w.sim.passGuide(); live(w, r, 2400, keen, log); for (const x of w.said) ev.push([x.t, x.kind || '提示', x.text]); ev.sort((a, b) => a[0] - b[0]);
      const at = [T0, ...ev.map((e) => e[0]), T0 + 2400e3]; gaps.push(Math.max(...at.slice(1).map((t, k) => t - at[k])) / 60e3); const f = (n) => ev.find((e) => e[1] === '搭楼' && e[2] === n); if (f(2)) two.push((f(2)[0] - T0) / 60e3); if (f(3)) three.push((f(3)[0] - T0) / 60e3); small.push(ev.length);
      if (seed === 1 && keen > 0.1) for (const [t, k, x] of ev) console.log(`${((t - T0) / 60e3).toFixed(1)} 分`, k, x);
    }
    console.log('最长的几回', gaps.map((x) => +x.toFixed(1)).sort((a, b) => b - a).slice(0, 5).join(' ')); const mid = (a) => { a.sort((x, y) => x - y); return a.length ? `${a[a.length >> 1].toFixed(1)}（${a[0].toFixed(1)}~${a.at(-1).toFixed(1)}，${a.length}/30）` : '没有'; }; console.log(`\n${who}：头 40 分钟，最长没动静 ${mid(gaps)} 分；二楼第 ${mid(two)} 分；三楼第 ${mid(three)} 分；动静 ${mid(small)} 回`);
  }
  for (const mins of [5, 15, 40]) for (const keen of [0.25, 0.04]) {
    const w = make(null, { seed: mins }), r = rng(mins * 7), s = w.sim, rows = [], day = {}; s.passGuide(); s.passGuide(); let spent = 0;
    for (let d = 0; d < 60; d++) {
      w.t = T0 + d * DAY + 11 * HOUR; s.visit(); for (const h of s.homes()) for (const k of ['food', 'water']) s.refill(h, k); const n0 = w.said.length; live(w, r, mins * 60, keen, (k, x) => { if (k === '搭楼') day[`${x}楼`] = d + 1; if (k === '到家') day.到齐 = d + 1; }); s.takeAll();
      for (const h of s.homes()) for (const it of s.shop(h)) if (it.kind === 'furniture' && it.cost && !it.count && !it.locked) { const b = s.buy(it.key, h); if (b.ok) { spent += b.cost; const now = s.layout(h) || goods.DEFAULT_KEYS[h === 'rats' ? 'rats' : 'hamster'].map((key) => ({ key, x: 0, z: 0, r: 0 })); s.setLayout(h, [...now, { key: it.key, x: 0, z: 0, r: 0 }]); } }
      for (const p of s.prints()) if (p.can) spent += s.press(p.i).cost || 0; const P = s.prints(), k = (n) => P.filter((q) => q.stage >= n).length;
      if ([1, 2, 3, 7, 14, 21, 30, 45, 60].includes(d + 1)) rows.push({ 天: d + 1, 做过: s.state.goals.done, 当天说的: w.said.length - n0, 余瓜子: s.state.seeds, 花掉: spent, '脚印 一/二/三': `${k(1)}/${k(2)}/${k(3)}`, 收藏: s.gifts().filter((g) => g.found).length, 亲密度: PETS.slice(0, 12).map((_, i) => s.bond(i).level).join('') });
    }
    console.log(`\n每天 ${mins} 分钟，${keen > 0.1 ? '看着单子玩' : '不怎么理单子'}`, day); console.table(rows);
  }
}
if (require.main === module) { if (process.argv.includes('--play')) play(); else { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { const r = f(); console.log('ok  ', n, r ? '· ' + r : ''); } catch (e) { bad++; console.log('FAIL', n, '\n', e.stack.split('\n').slice(0, 6).join('\n')); } } console.log(bad ? `${bad} 项没过` : '全部通过'); process.exitCode = bad ? 1 : 0; } }
