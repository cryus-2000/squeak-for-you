// node test/plans.test.cjs   五种房子的平面对不对：坡、弯、头顶、路口、走得到、摆设、尾巴、镜头，再故意弄坏几处看查不查得出来
//   node test/plans.test.cjs tree      只查一种，--map 画出每层能走的地方。加新房子、改平面以后都跑一遍。FAIL 是不合格，warn 是要人看一眼的
const path = require('path'), Module = require('module'), cp = require('child_process'), here = path.join(__dirname, '../src/home'), args = process.argv.slice(2), TYPES = ['wood', 'book', 'green', 'tree', 'van'];
const opt = (k, d) => { const a = args.find((q) => q.startsWith('--' + k)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; }, only = args.filter((a) => TYPES.includes(a));
function load(contents) {
  const r = require('esbuild').buildSync({ stdin: { contents, resolveDir: here, loader: 'js' }, bundle: true, format: 'cjs', platform: 'node', write: false, charset: 'utf8', logLevel: 'error', loader: { '.webp': 'empty', '.css': 'empty' } });
  const m = new Module('check'); m.paths = [path.join(__dirname, '../node_modules')]; m._compile(r.outputFiles[0].text, path.join(here, 'check.bundle.cjs')); return m.exports;
}
const { abs, min, max, hypot, atan2, sin, cos, PI, ceil } = Math, f2 = (v) => (v > 90 ? '敞着' : v.toFixed(2));
let G; const game = () => (G ||= load(`export { CATALOG, BUILT as GREEN } from './furniture.js'; export { PETS } from '../pets.js'; export { FURNITURE, most } from '../sim/goods.js'; export { Nav, flood, rectDistance } from './nav.js'; export * as S from './plan.js'; export * as V from './view.js'; export { PLAN as WOOD } from './plans/wood.js';`));

// —— 查一份 ——
function check(raw, { map = false, room = true } = {}) {
  const { CATALOG: CAT0, GREEN, PETS, FURNITURE, most, Nav, flood, rectDistance, S, V, WOOD } = game(), bad = [], warn = [], info = {}, F = (k, t) => bad.push([k, t]), W = (k, t) => warn.push([k, t]);
  const rats = PETS.filter((p) => !p.hamster), K = max(...rats.map((p) => p.scale)), BODY = rats[0].body.radius * K * 1.06, R = BODY + 0.06, WALK = 0.94, REAR = 1.49, SLOPE = 30.2, SAG = 15;
  const CATALOG = { ...GREEN, ...CAT0 }; // 房子自带的几件（furniture.js 的 BUILT）也认得
  // 1 格式
  const num = Number.isFinite, pt = (p, n) => Array.isArray(p) && p.length === n && p.every(num), rect = (r) => pt(r, 4) && r[0] < r[1] && r[2] < r[3], shape = (s) => rect(s) || (s && Array.isArray(s.poly) && s.poly.length > 2 && s.poly.every((p) => pt(p, 2))) || (s && pt(s.disc, 3) && s.disc[2] > 0), must = (ok, t) => { if (!ok) F('格式', t); return ok; }, word = (s) => typeof s === 'string' && s.trim() && !/[\p{Extended_Pictographic}]/u.test(s);
  must(raw.v === 1, 'v 要写 1'); must(/^[a-z]{2,12}$/.test(raw.type || ''), 'type 是 2~12 个小写字母'); must(word(raw.name), 'name 要有'); must(word(raw.ground), 'ground 要有（吃的喝的在哪儿）');
  if (!must(Array.isArray(raw.floors) && raw.floors.length, 'floors 要有') || !must(Array.isArray(raw.links), 'links 要有') || !must(Array.isArray(raw.stages) && raw.stages.length === 3, 'stages 要有 5、6、9 只三步')) return { bad, warn, info };
  const N = raw.floors.length; raw.floors.forEach((f, i) => { must(word(f.name), `floors[${i}].name`); must(num(f.y) && num(f.cloth), `floors[${i}] 的 y、cloth`); must(shape(f.area), `floors[${i}].area 不是长方形、多边形或圆`); must(!f.walk || shape(f.walk), `floors[${i}].walk`); must(num(f.room), `floors[${i}].room`); must(word(f.out), `floors[${i}].out`); must((f.rails || []).every((r) => r.line?.length > 1 && r.line.every((p) => pt(p, 2))), `floors[${i}].rails`); });
  must(raw.floors[0].y === 0, '第 0 块地面的 y 要是 0');
  raw.links.forEach((l, i) => { must(Number.isInteger(l.from) && Number.isInteger(l.to) && l.from >= 0 && l.to > 0 && l.from < N && l.to < N && l.from !== l.to, `links[${i}] 的 from、to`); must(Array.isArray(l.line) && l.line.length > 1 && l.line.every((p) => pt(p, 3)), `links[${i}].line`); must(num(l.w) && l.w > 0, `links[${i}].w`); must(l.cap === 1 || l.cap === 2, `links[${i}].cap 是 1 或 2`); must(['ramp', 'curve', 'level'].includes(l.kind), `links[${i}].kind`); must(l.kind === 'level' ? !l.ramp : l.ramp && (l.ramp.path ? l.ramp.path.every((p) => pt(p, 3)) : pt(l.ramp.a, 3) && pt(l.ramp.b, 3)), `links[${i}].ramp`); });
  must(raw.stages.every((s, i) => s.rats === [0, 6, 9][i] && s.floors >= 1 && s.floors <= N && (!i || s.floors > raw.stages[i - 1].floors)), 'stages 要按 0、6、9 只，一步比一步多'); must(raw.stages.at(-1).floors === N, '最后一步要全开');
  must(raw.stages.every((s) => s.want?.length === s.floors && abs(s.want.reduce((a, b) => a + b, 0) - 1) < 0.011), 'stages[].want 每块一个数，加起来是 1'); must(pt([raw.door?.x, raw.door?.z], 2), 'door');
  const says = new Set(['keep', 'low', 'shut']); for (const z of raw.zones || []) { if (z.say) says.add(z.say); must(num(z.lv) && z.lv < N && [z.rect && rect(z.rect), z.disc && pt(z.disc, 3), z.path && num(z.path.link) && num(z.path.r)].filter(Boolean).length === 1, `zones ${z.key} 的形状`); } for (const o of [raw.ban, ...raw.floors.map((f) => f.ban)]) for (const v of Object.values(o || {})) if (typeof v === 'object') for (const s of Object.values(v)) says.add(s); for (const s of says) must(word(raw.say?.[s]), `say.${s} 没写`);
  must(Array.isArray(raw.kits) && raw.kits.length === 3, 'kits 要三套'); (raw.kits || []).forEach((k, s) => k.forEach((p) => { must(CATALOG[p.key] && FURNITURE[p.key], `kits[${s}] 不认识 ${p.key}`); must(num(p.x) && num(p.z) && [0, 1, 2, 3].includes(p.r) && (p.lv || 0) < raw.stages[s].floors, `kits[${s}] ${p.key} 的位置`); }));
  for (const q of raw.fixtures || []) must(['piece', 'spot', 'stop', 'seat', 'floor'].includes(q.kind) && q.key, 'fixtures 的 kind'); const vw = raw.view; must(vw && ['house', 'window', 'orbit', 'edit', 'pan'].every((k) => vw[k]) && vw.floors?.length === N, 'view 要有 house、window、orbit、edit、pan，floors 每块一份');
  if (bad.length) return { bad, warn, info };
  const P = S.makePlan(raw), Q0 = S.makePlan({ ...raw, floors: raw.floors.map(({ over, ...f }) => f) }), ns = raw.stages.map((s) => s.floors), fold = [...new Set(ns)];
  // 家具：真的占地
  const ROUND = { bed: 1.42, bowl: 0.52, peas: 1.03, lantern: 0.36 }, spin = (p, x, z) => { const a = p.a ?? ((p.r || 0) * PI) / 2; return { x: p.x + x * cos(a) + z * sin(a), z: p.z - x * sin(a) + z * cos(a), a }; };
  const solids = (p) => (ROUND[p.key] && P.floors[p.lv || 0].fit === 'solids' ? [{ x: p.x, z: p.z, w: 0, d: 0, a: 0, r: ROUND[p.key] }] : CATALOG[p.key].solids.map(([x, z, w, d, a = 0]) => { const q = spin(p, x, z); return { x: q.x, z: q.z, a: q.a + a, w, d }; }));
  const plain = (p) => CATALOG[p.key].solids.map(([x, z, w, d, a = 0]) => { const q = spin(p, x, z); return { x: q.x, z: q.z, a: q.a + a, w, d }; }); // 摆不摆得下，游戏里（home.js 的 problem）照这个量，不照圆的
  const foot = (p) => { const [w, d] = CATALOG[p.key].size, o = p.r % 2; return { w: (o ? d : w) / 2, d: (o ? w : d) / 2 }; }, box = (p) => { const a = foot(p); return [p.x - a.w, p.x + a.w, p.z - a.d, p.z + a.d]; };
  const fixed = (lv, n) => P.fixturesOf(n).filter((q) => q.lv === lv), pieces = (lv, n) => fixed(lv, n).filter((q) => q.kind === 'piece');
  const deck = (lv, n, L, cell = 0.2) => { const [a, b, c, d] = S.boxOf(P.walkOf(lv)); return new Nav([b - a, d - c], [...P.solidsOf(lv, n), ...L.flatMap(solids)], cell, [(a + b) / 2, (c + d) / 2], P.edgeOf(lv)); };
  const doors = (p) => CATALOG[p.key].spots.flatMap((s) => [s.from, s.to].filter(Boolean).map((q) => spin(p, ...q)));
  const LOOSE = ['bowl', 'peas', 'chew'], LANE = { hammock: 1.45, stone: 1.5, bed: 1.65, dig: 1.7, house: 1.85, box: 2 };
  const overlap = (p, o) => { if (P.floors[p.lv || 0].fit !== 'solids') { const a = foot(p), b = foot(o); return abs(p.x - o.x) < a.w + b.w - 0.01 && abs(p.z - o.z) < a.d + b.d - 0.01; } return solids(p).some((s) => S.rimOf(s).some(([x, z]) => solids(o).some((q) => rectDistance(q, x, z) < 0))) || solids(o).some((s) => S.rimOf(s).some(([x, z]) => solids(p).some((q) => rectDistance(q, x, z) < 0))); };
  const starts = (lv, n) => [...P.ends(lv, n), ...(lv || P.linksOf(n).length === 0 ? [] : [P.door])];
  const lane = (p, n, all) => { const lv = p.lv || 0, L = [...P.solidsOf(lv, n), ...all.filter((o) => o !== p).flatMap(solids)], W0 = P.walkOf(lv), e0 = W0.inset || 0; let left = 9; for (const s of CATALOG[p.key].spots) for (const w of s.ways || []) { const [a, b] = w.in.slice(0, 2).map(([x, , z]) => spin(p, x, z)), l = hypot(a.x - b.x, a.z - b.z), ux = (a.x - b.x) / l, uz = (a.z - b.z) / l, need = LANE[p.key] ?? 1.8; let t = 0; for (; t < need; t += 0.05) { const x = a.x + ux * t, z = a.z + uz * t; if (min(S.depthIn(W0, x, z) - e0, ...L.map((o) => rectDistance(o, x, z))) < 0.3) break; } left = min(left, t + 0.3 - need); } return left; };
  // 和 home.js 的 problem() 同样的几条
  const why = (p, L, n, nav0) => {
    const lv = p.lv || 0, no = P.trouble(p.key, lv, box(p), n, solids(p)) || P.trouble(p.key, lv, box(p), n, plain(p)); if (no) return no; const all = [...pieces(lv, n), ...L.filter((o) => (o.lv || 0) === lv), p]; for (const o of all) if (o !== p && overlap(p, o)) return '和' + CATALOG[o.key].name + '挤在一起';
    const nav = nav0 ? nav0.plus(solids(p)) : deck(lv, n, all, 0.25), D = []; for (const o of all) { const d = doors(o), ok = d.filter((q) => nav.clearance(q.x, q.z) >= R); if (LOOSE.includes(o.key) || o.key === 'herbs' || o.key === 'plot' ? !ok.length : ok.length < d.length) return CATALOG[o.key].name + '的门口被挡住了'; D.push(...ok.map((q) => [o, q])); }
    for (const q of fixed(lv, n).filter((q) => q.kind === 'spot')) for (const s of q.spots) { const w = spin(q, ...s.from); if (nav.clearance(w.x, w.z) < R) return q.name + '的门口被挡住了'; D.push([{ key: q.key, name: q.name }, w]); }
    if (lv) for (const o of all) { const before = o === p ? 0 : lane(o, n, all.filter((q) => q !== p)); if (before >= 0 && lane(o, n, all) < 0) return CATALOG[o.key].name + '门口太窄，转不开身'; }
    const E = starts(lv, n), a = E[0] || D[0]?.[1]; if (!a) return null; const see = flood(nav, a, R); for (const [o, q] of D) if (!see(q.x, q.z)) return '去' + (o.name || CATALOG[o.key].name) + '的路不通'; return E.some((q) => !see(q.x, q.z)) ? '上下的路不通' : null;
  };
  // 2 每条路：坡、弯、宽、头顶、两头
  info.路 = [];
  P.links.forEach((l, i) => {
    const name = `${P.floors[l.from].name}→${P.floors[l.to].name}`, T = l.ramp ? l.ramp.path || [l.ramp.a, l.ramp.b] : l.line, C = P.centre(i); let steep = 0, tight = 99, lowest = 99, where;
    for (let k = 1; k < T.length; k++) steep = max(steep, (atan2(abs(T[k][1] - T[k - 1][1]), hypot(T[k][0] - T[k - 1][0], T[k][2] - T[k - 1][2])) * 180) / PI);
    if (l.kind === 'curve') for (let k = 1; k < T.length - 1; k++) { const a = [T[k][0] - T[k - 1][0], T[k][2] - T[k - 1][2]], b = [T[k + 1][0] - T[k][0], T[k + 1][2] - T[k][2]], t = abs(atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])), s = (hypot(...a) + hypot(...b)) / 2; if (t > 1e-3 && s > 0.05) tight = min(tight, s / t); }
    for (const n of fold.filter((n) => n >= l.min)) for (const q of C) { const y = P.underfoot(i, q.x, q.z, q.y); const h = Q0.ceiling(l.from, q.x, q.z, n, y - 0.07); if (h < lowest) { lowest = h; where = q; } }
    if (steep > (l.kind === 'level' ? SAG : SLOPE)) F('坡', `${name} ${steep.toFixed(1)}°，最多 ${l.kind === 'level' ? SAG : SLOPE}°`); if (tight < 1) F('弯', `${name} 最急的弯半径 ${tight.toFixed(2)}，要 1 以上`); if (l.w / 2 < BODY) F('宽', `${name} 两边各 ${(l.w / 2).toFixed(2)}，最胖的一只要 ${BODY.toFixed(2)}`);
    if (lowest < WALK) F('头顶', `${name} 最低的地方只有 ${lowest.toFixed(2)}，走过去要 ${WALK}（x ${where.x.toFixed(1)} z ${where.z.toFixed(1)}）`);
    const gap = max(...C.slice(1).map((q, k) => abs(q.y - C[k].y))); if (gap > 0.13) F('脚下', `${name} 中线一步跳了 ${gap.toFixed(2)} 高`); // 0.12 一步，坡再陡也不到这么多
    for (const [lv, q] of [[l.from, C[0]], [l.to, C.at(-1)]]) { if (abs(q.y - P.yOf(lv)) > 0.12) F('路口', `${name} 在${P.floors[lv].name}那头高 ${q.y.toFixed(2)}，地面是 ${P.yOf(lv).toFixed(2)}`); if (!P.floors[lv].bare && S.depthIn(P.floors[lv].area, q.x, q.z) > -0.3 && !P.zonesOf(lv, l.wing ? P.most : N).some((k) => !k.solid && P.inZone(k, q.x, q.z, 0.01))) F('路口', `${name} 在${P.floors[lv].name}那头没有划出不许摆东西的地方`); }
    info.路.push(`${name} ${steep.toFixed(1)}°${l.kind === 'curve' ? ` 弯 ${tight.toFixed(2)}` : ''} 头顶 ${f2(lowest)} 长 ${S.near(C.map((q) => [q.x, q.y, q.z]), 0, 0).len.toFixed(1)}${l.cap === 1 ? ' 一次一只' : ''}`);
  });
  for (const n of fold) for (let lv = 1; lv < n; lv++) if (!P.route(0, lv, n)) F('路', `开 ${n} 块的时候去不了${P.floors[lv].name}`);
  if (P.linksOf(N).length) { const q = P.links[0].line[0]; if (P.links[0].from !== 0 || hypot(q[0] - P.door.x, q[2] - P.door.z) > 0.6) F('路口', 'door 离第一条路的脚下太远'); }
  // 3 每一步：送的东西、走得到哪些地方
  info.地面 = []; const put = [];
  raw.stages.forEach((st, s) => {
    const n = st.floors; for (const p of raw.kits[s]) { const no = why(p, put, n); if (no) F('摆设', `${[5, 6, 9][s]} 只 ${P.floors[p.lv || 0].name} ${CATALOG[p.key].name}：${no}`); put.push(p); }
    const count = {}; for (const p of put) count[p.key] = (count[p.key] || 0) + 1; for (const [k, c] of Object.entries(count)) if (FURNITURE[k] && c > most(FURNITURE[k], false, s + 1)) F('摆设', `${[5, 6, 9][s]} 只时${CATALOG[k].name}有 ${c} 件，最多 ${most(FURNITURE[k], false, s + 1)}`);
    for (const p of put) { const no = why(p, put.filter((q) => q !== p), n); if (no) F('摆设', `长到 ${n} 块以后 ${P.floors[p.lv || 0].name} ${CATALOG[p.key].name}：${no}`); } // 后来长出来的不能把先前摆好的挤坏
    for (let lv = 0; lv < n; lv++) {
      const L = [...pieces(lv, n), ...put.filter((p) => (p.lv || 0) === lv)], nav = deck(lv, n, L), E = starts(lv, n), see = flood(nav, E[0] || doors(L[0])[0], R), [a, b, c, d] = S.boxOf(P.walkOf(lv)), who = `${[5, 6, 9][s]} 只 ${P.floors[lv].name}`; let all = 0, ok = 0, crouch = 0, stoop = 0, free = 0; const rows = [];
      for (let z = c + 0.1; z < d; z += 0.2) { let row = ''; for (let x = a + 0.1; x < b; x += 0.2) { const g = nav.clearance(x, z), on = g >= R, y = on && see(x, z); if (on) { all++; if (y) { ok++; const h = P.ceiling(lv, x, z, n); if (h < WALK) stoop++; if (h < REAR + 0.06) crouch++; if (!P.keeping(lv, n, x, z)) free++; } } row += on ? (y ? '.' : 'X') : g > 0 ? '-' : S.depthIn(P.walkOf(lv), x, z) < 0 ? ' ' : '#'; } rows.push(row); }
      if (map) console.log(who + '\n' + rows.join('\n')); const part = ok / max(1, all); if (part < 0.88) F('走得到', `${who} 只有 ${(part * 100).toFixed(0)}% 连得上`); if (stoop) F('头顶', `${who} 有 ${(stoop * 0.04).toFixed(1)} 走得到、可头顶不到 ${WALK}`); if (crouch / max(1, ok) > 0.3) W('头顶', `${who} ${((crouch / ok) * 100).toFixed(0)}% 的地方站不起来`);
      for (const q of E) if (nav.clearance(q.x, q.z) < 0.25 || !see(q.x, q.z)) F('走得到', `${who} 的路口 (${q.x.toFixed(1)}, ${q.z.toFixed(1)}) 走不到，空 ${nav.clearance(q.x, q.z).toFixed(2)}`);
      for (const q of fixed(lv, n)) { const A = q.kind === 'spot' ? q.spots.map((t) => spin(q, ...t.from)) : q.kind === 'piece' ? doors(q) : q.kind === 'seat' ? [{ x: q.at[0], z: q.at[1] }] : []; A.forEach((w, i) => { const g = nav.clearance(w.x, w.z); if (g < (q.kind === 'seat' ? 0.3 : R) || !see(w.x, w.z)) F('走得到', `${who} 的${q.name || CATALOG[q.key].name}${A.length > 1 ? '第 ' + (i + 1) + ' 处' : ''}走不到（空 ${g.toFixed(2)}，要 ${(q.kind === 'seat' ? 0.3 : R).toFixed(2)}）`); }); if (q.kind === 'spot') for (const t of q.spots) for (const w of t.ways || []) if (!w.in || !w.out) F('格式', `${q.name} 少了${w.in ? '出来' : '进去'}的走法`); }
      const cap = (free * 0.04) / (PI * 0.5 * 1); info.地面.push(`${who} 能待 ${(free * 0.04).toFixed(0)}（约 ${cap.toFixed(0)} 只），连通 ${(part * 100).toFixed(0)}%，站不直 ${((crouch / max(1, ok)) * 100).toFixed(0)}%`);
      if (lv && free * 0.04 < P.floors[lv].room * 1.2 && !P.floors[lv].bare) W('挤', `${who} 能待的只有 ${(free * 0.04).toFixed(1)}，写着最多 ${P.floors[lv].room} 只`);
    }
  });
  for (const q of raw.fixtures || []) if (q.kind === 'stop') { const l = P.links[q.link]; if (!l || S.near(l.line, ...q.at).d > 1.6) F('走得到', `${q.name} 离那条路太远`); }
  if (!raw.panels) W('尾巴', '没写 panels：现在只按栏杆和坡道凑，墙、柱子、隔板挡不住尾巴');
  // 4 每样买得到的，空屋子里有没有地方摆；摆一件大的会不会把路堵死
  if (room) {
    const none = [], few = []; let legal = 0, cut = 0; const n = N, bare = Array.from({ length: N }, (_, lv) => (P.floors[lv].bare ? null : deck(lv, n, pieces(lv, n), 0.25)));
    for (const key of Object.keys(CATALOG)) { const g = FURNITURE[key]; if (!g || g.only === 'hamster') continue; let good = 0; for (let lv = 0; lv < N; lv++) if (bare[lv] && P.allowed(key, lv)) { const [a, b, c, d] = S.boxOf(P.floors[lv].area); for (let r = 0; r < 4; r++) for (let x = ceil(a); x < b; x += 0.75) for (let z = ceil(c); z < d; z += 0.75) { const p = { key, x, z, r, lv }, no = why(p, [], n, bare[lv]); if (!no) { good++; legal++; } else if (/路不通/.test(no)) { legal++; cut++; } } } if (!good) none.push(CATALOG[key].name); else if (good < 4) few.push(CATALOG[key].name + good); }
    if (none.length) F('摆得下', '哪儿都摆不下：' + none.join('、')); if (few.length) W('摆得下', '地方很少：' + few.join('、')); info.空屋 = `合规的摆法 ${legal}，其中 ${cut} 种会断路（游戏里会拦下）`;
  }
  // 5 镜头
  const pad = (w, h) => (w / h < 0.85 ? { t: h * 0.2, r: 0, b: h * 0.25, l: 0 } : { t: h * 0.06, r: w * 0.04, b: h * 0.1, l: w * 0.04 }), W0 = S.makePlan(WOOD), FOV = 27; info.镜头 = [];
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844], [360, 640], [844, 390]]) raw.stages.forEach((st, s) => {
    const n = st.floors, one = (Q, m, mode, lv) => { const v = V.houseView(Q, m, mode, lv, w, h); return [v, V.frame(Q, m, v, pad(w, h), FOV, w, h)]; }, tag = `${w}x${h} ${[5, 6, 9][s]} 只`, [v, c] = one(P, n), U = pad(w, h), far = (Q, m) => { const [, q] = one(Q, m), A = S.boxOf(Q.floors[0].area); return V.project(q, [q.x, 0, (A[2] + A[3]) / 2], FOV, w, h)[2]; };
    if (![c.az, c.el, c.d, c.x, c.y, c.z, c.sx, c.sy].every(num)) return F('镜头', tag + ' 算出来不是数'); if (c.d > 160) F('镜头', tag + ' 退到了头还装不下');
    if (V.clampView(P, { ...v }).az !== v.az || V.clampView(P, { ...v }).el !== v.el) F('镜头', `${tag} 一开始的角度就在能转的范围外`);
    const size = far(P, n), was = far(W0, max(2, WOOD.stages[s].floors)), k = size / was; if (s === 2) info.镜头.push(`${w}x${h} 一只约 ${(size * 1.96).toFixed(0)}px，是木屋的 ${(k * 100).toFixed(0)}%`); if (k < 0.8) F('镜头', `${tag} 老鼠只有木屋里的 ${(k * 100).toFixed(0)}% 大`); else if (k < 0.9) W('镜头', `${tag} 老鼠是木屋里的 ${(k * 100).toFixed(0)}% 大`);
    const seen = (cam, lv) => { const A = P.floors[lv].area, [a, b, , d] = S.boxOf(A), y = P.yOf(lv); return (A.poly || [[a, d], [b, d]]).flatMap(([x, z]) => [[x, y, z], [x, y + 1.4, z]]).map((p) => V.project(cam, p, FOV, w, h)); };
    if (v.mode === 'house') for (let lv = 0; lv < n; lv++) for (const [x, y] of seen(c, lv)) if (x < U.l - 3 || x > w - U.r + 3 || y < U.t - 3 || y > h - U.b + 3) { F('镜头', `${tag} 整栋的时候${P.floors[lv].name}有一角出了画面 (${x.toFixed(0)}, ${y.toFixed(0)})`); break; }
    if (v.mode === 'window') for (let lv = 0; lv < n; lv++) { const A = S.boxOf(P.floors[lv].area), left = V.frame(P, n, { ...v, x: -99 }, U, FOV, w, h), right = V.frame(P, n, { ...v, x: 99 }, U, FOV, w, h), y = P.yOf(lv); if (V.project(left, [A[0] + 0.3, y, A[3]], FOV, w, h)[0] < 0) F('镜头', `${tag} 划到最左还看不全${P.floors[lv].name}`); if (V.project(right, [A[1] - 0.3, y, A[3]], FOV, w, h)[0] > w) F('镜头', `${tag} 划到最右还看不全${P.floors[lv].name}`); for (const [, yy] of seen(c, lv)) if (yy < U.t - 3 || yy > h - U.b + 3) { F('镜头', `${tag} 竖屏上${P.floors[lv].name}被上下的界面挡住（${yy.toFixed(0)}）`); break; } }
    if (s === 2) for (let lv = 0; lv < n; lv++) for (const mode of ['floor', 'edit']) { const [, q] = one(P, n, mode, lv); if (q.d > 120 || !num(q.d)) F('镜头', `${tag} ${mode} ${P.floors[lv].name} 距离 ${q.d}`); if (mode === 'edit' || w > h) for (const [x, y] of seen(q, lv)) if (mode === 'edit' && (x < 0 || x > w)) { F('镜头', `${tag} 布置${P.floors[lv].name}时左右出了画面`); break; } }
  });
  return { bad, warn, info, P, why };
}


// —— 故意弄坏，查得出来吗 ——
function broken() {
  const { RAW } = load(`export { RAW } from './plans/index.js';`), bad = [], copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, copy(q)])) : v), T = [
    ['坡', 'wood', (p) => { p.links[0].ramp.b[1] = 4.6; }], ['坡', 'tree', (p) => { p.links[1].ramp.path.forEach((q) => { q[1] = 4 + (q[1] - 4) * 1.4; }); }], ['弯', 'tree', (p) => { const [x, y, z] = p.links[1].ramp.path[10]; p.links[1].ramp.path[10] = [x + 0.4, y, z]; }], ['宽', 'green', (p) => { p.links[1].w = 0.8; }],
    ['头顶', 'green', (p) => { p.floors[2].area = { poly: [[-3, -4.75], [6.5, -4.75], [6.5, -0.25], [-3, -0.25]] }; }], ['头顶', 'van', (p) => { p.roofs[1].y = 2.4; }], ['走得到', 'wood', (p) => { p.zones.push({ key: 'x', lv: 1, solid: true, rect: [-0.1, 0.1, -4.75, 0.67] }); }], ['走得到', 'van', (p) => { p.zones.push({ key: 'x', lv: 1, solid: true, rect: [4.4, 4.6, -3.4, 0.7] }); }],
    ['路口', 'wood', (p) => { p.zones = p.zones.filter((z) => z.key !== 'landing'); }], ['路口', 'tree', (p) => { p.links[2].line.at(-1)[1] = 7.6; }], ['摆设', 'book', (p) => { p.kits[0].find((q) => q.key === 'wheel').lv = 0; }], ['摆设', 'green', (p) => { p.kits[1][1].x = -3.5; }], ['摆设', 'van', (p) => { p.kits[2].push({ key: 'bowl', x: 4, z: 4, r: 0, lv: 0 }, { key: 'bowl', x: 6, z: 4, r: 0, lv: 0 }, { key: 'bowl', x: 7, z: 2, r: 0, lv: 0 }); }],
    ['路', 'tree', (p) => { p.links[1].min = 5; }], ['镜头', 'book', (p) => { p.view.house.pts = () => [[-3, 0, 0], [3, 3, 0]]; }], ['镜头', 'green', (p) => { p.view.window.pan = [-3, 7.8]; }], ['镜头', 'tree', (p) => { p.view.window.half = 9; }], ['格式', 'wood', (p) => { p.floors[1].area = [3, -3, 0, 1]; }], ['格式', 'van', (p) => { delete p.say.cab; }], ['格式', 'book', (p) => { p.stages[1].want = [1]; }], ['格式', 'green', (p) => { p.kits[2][0].key = 'sofa'; }], ['格式', 'book', (p) => { delete p.fixtures[0].spots[0].ways[1].out; }],
  ]; const base = {}; let n = 0;
  for (const [k, t, hurt] of T) { base[t] ||= new Set(check(copy(RAW[t]), { room: false }).bad.map((q) => q.join())); const p = copy(RAW[t]); hurt(p); let r; try { r = check(p, { room: false }); } catch (e) { bad.push(['自查', `${t} 弄坏「${k}」时检查自己报错：${e.message}`]); continue; } n++; if (!r.bad.some((q) => q[0] === k && !base[t].has(q.join()))) bad.push(['自查', `${t} 弄坏「${k}」没查出来`]); } return { bad, warn: [], info: { 弄坏: `${T.length} 处，查出 ${T.length - bad.length}` } };
}

// 带侧屋的再查一遍：把侧屋当成最后一块普通的地面，上面那些检查一样不少
function sided(type) {
  const { planOf } = load(`export { planOf } from './plans/index.js';`), P = planOf(type), w = P.wing; if (w === null) return null; const free = ({ wing, ...o }) => ({ ...o, min: w + 1, ...(o.say && !P.say[o.say] ? { say: 'keep' } : {}) }), S = P.stages.at(-1), V = P.view, solo = (o) => { const q = { ...o }; delete q.wing; return q; };
  return { ...P, wing: undefined, floors: P.floors.map(solo), links: P.links.map((l, i) => { const { i: _, side, pads, rungs, ...o } = l; return { ...o, side: l.side, pads: l.pads, rungs: l.rungs, ...(l.wing ? { wing: undefined, min: w + 1 } : {}) }; }), zones: P.zones.map((z) => (z.wing ? free(z) : z)), roofs: (P.roofs || []).map((r) => (r.wing ? free(r) : r.max && r.max >= w ? { ...r, max: 99 } : r.lv ? r : { ...r, lv: P.floors.map((_, l) => l).filter((l) => l !== w) })), fixtures: (P.fixtures || []).map((q) => (q.wing ? free(q) : q)),
    stages: [P.stages[0], P.stages[1], { ...P.stages[2], floors: S.floors, want: S.want }], kits: [P.kits[0], P.kits[1], [...P.kits[2], ...P.kits[3]]], panels: P.panels, view: { ...V, window: { ...V.window, pan: V.side.pan || V.window.pan } } };
}

// —— 跑 ——  一种一个进程，同时跑
const one = opt('one');
if (one) { let r; try { const side = one.endsWith('+'), raw = side && sided(one.slice(0, -1)); r = one === 'broken' ? broken() : side ? (raw ? check(raw, { map: !!opt('map') }) : { bad: [], warn: [], info: {} }) : check(load(`export { PLAN } from './plans/${one}.js';`).PLAN, { map: !!opt('map') }); } catch (e) { r = { bad: [['报错', e.stack.slice(0, 500)]], warn: [], info: {} }; } console.log('\n@@' + JSON.stringify({ bad: r.bad, warn: r.warn, info: r.info, map: r.map })); }
else Promise.all((only.length ? only : [...TYPES, 'broken']).flatMap((j) => (TYPES.includes(j) ? [j, j + '+'] : [j])).map((j) => new Promise((done) => { const c = cp.spawn(process.execPath, [__filename, '--one=' + j, ...(opt('map') ? ['--map'] : [])]); let o = '', e = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (e += d)); c.on('close', () => { const i = o.lastIndexOf('\n@@'); done([j, i < 0 ? { bad: [['报错', e.slice(0, 500)]], warn: [], info: {} } : JSON.parse(o.slice(i + 3)), o.slice(0, max(0, i))]); }); }))).then((R) => {
  let bad = 0; for (const [j, r, map] of R) { bad += r.bad.length; console.log(`${r.bad.length ? 'FAIL' : 'ok  '} ${j === 'broken' ? '故意弄坏' : j.replace('+', '，带侧屋')}`); if (map) console.log(map); for (const [k, t] of r.bad) console.log(`  FAIL ${k}：${t}`); for (const [k, t] of r.warn) console.log(`  warn ${k}：${t}`); }
  console.log(bad ? `${bad} 处不合格` : '全部通过'); process.exitCode = bad ? 1 : 0;
});
