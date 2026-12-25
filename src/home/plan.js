// 房子的平面：把一份数据（plans/*.js 的 PLAN）变成窝里用的那几个问法。纯计算，不碰 three 和 DOM，存档、规则、窝、测试共用。
// 单位：1 = 10 厘米。lv 是第几块地面，n 是这会儿开着几块（开着的总是前 n 块）。各字段见 PLAN.md 第 2 节
// 侧屋（raw.wing）：贴着房子的一间平地，永远排在最后一块，不算“楼”。base 是楼有几层，up(n) 是这会儿搭着几层楼，loft(lv) 才是要爬好久的高处
const { abs, min, max, hypot, sin, cos, atan2, ceil, PI, round } = Math;

// —— 形状 ——  [x0,x1,z0,z1] 长方形；{ poly: [[x,z]…], inset? } 多边形；{ disc: [x,z,r] } 圆。离边多远，里面为正；hit 带回边上最近的一点
export function depthIn(S, x, z, hit) {
  if (Array.isArray(S)) return min(x - S[0], S[1] - x, z - S[2], S[3] - z);
  if (S.disc) { const [a, b, r] = S.disc, l = hypot(x - a, z - b) || 1e-9; if (hit) { hit.x = a + ((x - a) / l) * r; hit.z = b + ((z - b) / l) * r; } return r - l; }
  const P = S.poly; let d = 1e9, inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, t = max(0, min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), qx = ax + ex * t, qz = az + ez * t, l = hypot(x - qx, z - qz);
    if (l < d) { d = l; if (hit) { hit.x = qx; hit.z = qz; } }
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * ex) inside = !inside;
  }
  return inside ? d : -d;
}
// 布置的时候同一条弯边要问上几万回：每 .25 记一格。挪开一步，离边最多也就差一步，隔得远的看一眼那格就知道，贴着边的才细量
const CELL = 0.25, GRIDS = new WeakMap();
const rough = (S, x, z, far = depthIn) => { let g = GRIDS.get(S); if (!g) GRIDS.set(S, (g = new Map())); const i = round(x / CELL), j = round(z / CELL), k = (i + 2048) * 4096 + j; let d = g.get(k); if (d === undefined) g.set(k, (d = far(S, i * CELL, j * CELL))); return d; };
const off = (x, z) => hypot(x - round(x / CELL) * CELL, z - round(z / CELL) * CELL) + 1e-9;
// 比 t 深吗
const deeper = (S, x, z, t) => { if (!S.poly) return depthIn(S, x, z) > t; const d = rough(S, x, z), e = off(x, z); return d - e > t || (d + e > t && depthIn(S, x, z) > t); };
const lineOff = (L, x, z) => near(L, x, z).d, beside = (L, x, z, r) => rough(L, x, z, lineOff) - off(x, z) < r && near(L, x, z).d < r; // 离这条线不到 r 吗
export const boxOf = (S) => { if (Array.isArray(S)) return S; if (S.disc) { const [x, z, r] = S.disc; return [x - r, x + r, z - r, z + r]; } const X = S.poly.map((p) => p[0]), Z = S.poly.map((p) => p[1]); return [min(...X), max(...X), min(...Z), max(...Z)]; };

// —— 画平面时用得着的 ——
export function loop(P, k = 8) { // 一圈点抹成圆滑的边
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]; for (let j = 0; j < k; j++) out.push([0, 1].map((e) => bend(a[e], b[e], c[e], d[e], j / k))); }
  return out;
}
const bend = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
export function spline(P, k = 6) { const Q = [P[0], ...P, P.at(-1)], out = []; for (let i = 1; i < Q.length - 2; i++) for (let j = 0; j < k; j++) out.push([0, 1].map((e) => bend(Q[i - 1][e], Q[i][e], Q[i + 1][e], Q[i + 2][e], j / k))); out.push(P.at(-1)); return out; }
export const climb = (P, y0, y1) => { const L = [0]; P.forEach((p, i) => i && L.push(L[i - 1] + hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]))); return P.map(([x, z], i) => [x, y0 + ((y1 - y0) * L[i]) / L.at(-1), z]); }; // 平面上的线 → 匀速上坡
export const round2 = (cx, cz, r, a) => [cx + r * cos(a), cz + r * sin(a)];
export const arc = (cx, cz, r, d0, d1, n) => Array.from({ length: n + 1 }, (_, i) => round2(cx, cz, r, ((d0 + ((d1 - d0) * i) / n) * PI) / 180));

// —— 线 ——
export function near(L, x, z) { // 离折线多近：d 距离，y 那儿多高，u 走了多长，i 第几段
  let b = { d: 1e9 }, u = 0;
  for (let i = 1; i < L.length; i++) { const [ax, ay, az] = L[i - 1], [bx, by, bz] = L[i], ex = bx - ax, ez = bz - az, q = ex * ex + ez * ez, t = max(0, min(1, ((x - ax) * ex + (z - az) * ez) / (q || 1))), d = hypot(x - ax - ex * t, z - az - ez * t), l = hypot(ex, by - ay, ez); if (d < b.d) b = { d, y: ay + (by - ay) * t, u: u + l * t, i: i - 1 + t, up: l / (sqrtOf(q) || l || 1) }; u += l; }
  b.len = u; return b;
}
const sqrtOf = Math.sqrt;
const far3 = (a, b) => hypot(b.x - a.x, b.y - a.y, b.z - a.z);
export function dense(P, step = 0.12) { const D = []; for (let k = 0; k < P.length - 1; k++) { const n = ceil(far3(P[k], P[k + 1]) / step); for (let j = 0; j < n; j++) { const t = j / n, a = P[k], b = P[k + 1]; D.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); } } D.push({ ...P[P.length - 1] }); return D; }

const hitBox = (a, b) => min(a[1], b[1]) - max(a[0], b[0]) > 0.01 && min(a[3], b[3]) - max(a[2], b[2]) > 0.01;
// 一块地方（长方形或圆，转过角度的也行）的边和里头取点
export function rimOf(s) {
  const L = [], c = cos(s.a || 0), n = sin(s.a || 0), at = (x, z) => L.push([s.x + x * c + z * n, s.z - x * n + z * c]);
  if (s.r) { for (const q of [1, 0.5]) for (let i = 0; i < 20; i++) at(s.r * q * cos((i / 20) * 2 * PI), s.r * q * sin((i / 20) * 2 * PI)); at(0, 0); return L; }
  const nx = max(1, ceil(s.w / 0.2)), nz = max(1, ceil(s.d / 0.2)); for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) at((s.w * i) / nx, (s.d * j) / nz); return L;
}
// 一条线两边各 r：接成一段段圆头的条，nav 里就是半深为 0 的长方形再胖一圈
const strips = (L, r) => L.slice(1).map((b, i) => { const a = L[i], dx = b[0] - a[0], dz = b[2] - a[2]; return { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, w: hypot(dx, dz) / 2, d: 0, a: atan2(-dz, dx), r }; });

// 上下楼时头顶那句话怎么说。各家不一样的写在自己的 words 里
const WORDS = { up: '上楼去', down: '下楼去', on: '正在爬楼梯', wait: '在楼梯口等着', scout: '去楼上看看', first: '头一回上楼，到处闻闻', higher: '想上楼看看', lower: '想下楼看看', smell: '闻到楼下有好吃的', over: '到对面去', crossing: '正往对面走', waitOver: '等着过去' };
// 去侧屋、从侧屋回来：是平地，不说上楼下楼。各家要换说法写在 wing.talk：to、back，pass 正走在门口，rail 去栏杆边、趴在那儿
const BESIDE = { to: { scout: '去新屋子看看', first: '头一回进来，到处闻闻', higher: '想过去看看', lower: '想过去看看', find: '过去找' }, back: { down: '回屋里去', higher: '想回屋里看看', lower: '想回屋里看看', smell: '闻到屋里有好吃的', find: '过去找' } };

// 房子只填自己的 wing，这里把它拆成一块地面、一道平门、两边门口留的空、一套家具、一步“搭起来”
function annex(raw) {
  const w = raw.wing; if (!w) return raw; const i = raw.floors.length, from = w.from ?? 0, y = w.y ?? raw.floors[from].y, last = raw.stages.at(-1), D = w.door, say = raw.say.keep;
  const heavy = Object.fromEntries(['bowl', 'bottle', 'peas', 'wheel'].flatMap((k) => { const v = Object.values(raw.ban?.[k] || {})[0]; return v ? [[k, v]] : []; })); // 吃喝、跑轮和楼上一样，留在一楼
  const own = (o) => ({ wing: true, ...o, lv: o.lv ?? i }), V = raw.view, G = w.view || {}, only = (f) => (typeof f === 'function' ? (...a) => { const n = a.at(-1); return f(...a.slice(0, -1), min(n, i)); } : f), plus = (f, g) => (n) => [...(typeof f === 'function' ? f(min(n, i)) : f || []), ...(n > i ? g || [] : [])];
  const H = V.house, N = V.window;
  return {
    ...raw, stages: [...raw.stages, { rats: last.rats, floors: i + 1, want: w.want, wing: true }],
    floors: [...raw.floors, { cloth: 0.03, rails: [], room: 6, ...w, y, wing: true, ban: { ...heavy, ...w.ban } }],
    links: [...raw.links, { from, to: i, kind: 'level', cap: 2, w: D.w, line: D.line, ...(D.shade ? { shade: D.shade } : {}), wing: true }],
    zones: [...raw.zones, { key: 'wingdoor', lv: from, rect: D.out, wing: true, say }, { key: 'wingin', lv: i, rect: D.in, wing: true, say }, ...(w.zones || []).map(own)],
    roofs: [...(raw.roofs || []).map((r) => (typeof r.y === 'function' ? { ...r, y: (x, z, n) => r.y(x, z, min(n, i)) } : r)), ...(w.roof ? [{ wing: true, lv: [i], y: w.roof }] : [])],
    fixtures: [...(raw.fixtures || []), ...(w.fixtures || []).map(own)], kits: [...raw.kits, w.kit.map((q) => ({ ...q, lv: i }))],
    panels: raw.panels && ((n) => [...raw.panels(min(n, i), n > i), ...(n > i ? w.panels : [])]), screens: raw.screens && ((n) => raw.screens(min(n, i))),
    view: { ...V, house: { ...H, at: (n) => (n > i && G.at) || (typeof H.at === 'function' ? H.at(min(n, i)) : H.at), pts: plus(H.pts, G.pts) }, window: { ...N, rows: only(N.rows), peaks: only(N.peaks) }, floors: [...V.floors, G.floor], side: { ...G, lv: i } },
  };
}

export function makePlan(given) {
  const raw = annex(given), base = given.floors.length, wing = given.wing ? base : null, up = (n) => min(n, base);
  const { floors: F, links: K, stages: G, zones: Z = [], roofs = [], beams = [] } = raw, slab = raw.slab ?? 0.2;
  const live = (o, n) => (o.wing ? n > base : up(n) >= (o.min ?? 1) && up(n) <= (o.max ?? 99)), links = K.map((l, i) => ({ i, cap: 2, side: l.w / 2 + 0.12, pads: [], rungs: 0.42, ...l, min: l.min ?? max(l.from, l.to) + 1 }));
  // 坡面：直的给 a、b，弯的给 path；平的（桥、门洞）没有 ramp，脚下就是那条线
  const slope = links.map((l) => { const r = l.ramp; if (!r) return null; if (r.path) return { path: r.path, len: near(r.path, 0, 0).len }; const { a, b } = r, dx = b[0] - a[0], dz = b[2] - a[2], L = hypot(dx, dz), H = b[1] - a[1], len = hypot(L, H); return { a, dx, dz, L, H, len, up: len / L, k: round(len / l.rungs), path: [a, b] }; });
  const yOf = (lv) => (lv ? F[lv].y + F[lv].cloth : 0), walkOf = (lv) => F[lv].walk || F[lv].area;
  const lines = new Map(), lineIn = (z) => { let L = lines.get(z); if (!L) { const [y0, y1] = z.path.y || [-99, 99]; lines.set(z, (L = slope[z.path.link].path.filter((p) => p[1] >= y0 && p[1] <= y1))); } return L; };
  const zonesOf = (lv, n) => Z.filter((k) => k.lv === lv && live(k, n));
  const solidsOf = (lv, n) => zonesOf(lv, n).filter((k) => k.solid).flatMap((k) => (k.rect ? [{ x: (k.rect[0] + k.rect[1]) / 2, z: (k.rect[2] + k.rect[3]) / 2, w: (k.rect[1] - k.rect[0]) / 2, d: (k.rect[3] - k.rect[2]) / 2, a: 0 }] : k.disc ? [{ x: k.disc[0], z: k.disc[1], w: 0, d: 0, a: 0, r: k.disc[2] }] : strips(lineIn(k), k.path.r)));
  // 点在不在这块地方里（m 往外放宽多少）
  const inZone = (k, x, z, m = 0) => (k.rect ? x > k.rect[0] - m && x < k.rect[1] + m && z > k.rect[2] - m && z < k.rect[3] + m : k.disc ? hypot(x - k.disc[0], z - k.disc[1]) < k.disc[2] + m : beside(lineIn(k), x, z, k.path.r + m));
  const boxIn = (k, b) => { if (k.rect) return hitBox(k.rect, b); if (k.disc) return hypot(max(b[0] - k.disc[0], 0, k.disc[0] - b[1]), max(b[2] - k.disc[1], 0, k.disc[1] - b[3])) < k.disc[2] - 0.01; return rimOf({ x: (b[0] + b[1]) / 2, z: (b[2] + b[3]) / 2, w: (b[1] - b[0]) / 2, d: (b[3] - b[2]) / 2 }).some(([x, z]) => inZone(k, x, z)); };
  // 头顶还有多高（从 y0 算起，不说就是楼面）。敞着的地方是 Infinity
  function ceiling(lv, x, z, n, y0 = F[lv].y) {
    let h = Infinity; const under = (y) => { if (y > y0 + 0.3) h = min(h, y - y0); };
    for (let l = 0; l < n && l < F.length; l++) if (l !== lv && F[l].y > y0 + 0.3 && deeper(F[l].over || F[l].area, x, z, F[l].over ? 0 : -0.1) && !(F[l].holes || []).some((q) => depthIn(q, x, z) >= 0)) under(F[l].y - (F[l].slab ?? slab));
    for (const r of roofs) if (live(r, n) && (r.lv ? r.lv.includes(lv) : lv !== wing) && (!r.shape || depthIn(r.shape, x, z) > -1e-9)) under(typeof r.y === 'function' ? r.y(x, z, n) : r.y);
    for (const b of beams) if (live(b, n)) for (const [a, y, c, r] of b.line) if (hypot(a - x, c - z) < r) under(y - r);
    for (const l of links) if (l.shade && n >= l.min) { const L = l.shade.line || slope[l.i]?.path || l.line; if (!beside(L, x, z, l.w / 2 + 0.12)) continue; const q = near(L, x, z); under(q.y - (l.shade.t ?? 0.16)); }
    return h;
  }
  // 头顶不到 need 高吗。先把够高的都挑出去，剩下没几样
  const lows = new Map();
  function tooLow(lv, x, z, n, need) {
    const id = `${lv},${n},${need}`, y0 = F[lv].y, bad = (y) => y > y0 + 0.3 && y - y0 < need; let L = lows.get(id);
    if (!L) lows.set(id, (L = { floors: F.slice(0, n).filter((f, l) => l !== lv && f.y > y0 + 0.3 && bad(f.y - (f.slab ?? slab))), roofs: roofs.filter((r) => live(r, n) && (r.lv ? r.lv.includes(lv) : lv !== wing) && (typeof r.y === 'function' || bad(r.y))), beams: beams.filter((b) => live(b, n)).flatMap((b) => b.line.filter(([, y, , r]) => bad(y - r))), links: links.filter((l) => l.shade && n >= l.min).map((l) => [l, l.shade.line || slope[l.i]?.path || l.line]) }));
    return L.floors.some((f) => deeper(f.over || f.area, x, z, f.over ? 0 : -0.1) && !(f.holes || []).some((q) => depthIn(q, x, z) >= 0)) || L.roofs.some((r) => (!r.shape || depthIn(r.shape, x, z) > -1e-9) && bad(typeof r.y === 'function' ? r.y(x, z, n) : r.y))
      || L.beams.some(([a, , c, r]) => hypot(a - x, c - z) < r) || L.links.some(([l, K]) => beside(K, x, z, l.w / 2 + 0.12) && bad(near(K, x, z).y - (l.shade.t ?? 0.16)));
  }
  // 长方形整个落在板上：四角在里面，板的角也没有戳进来
  const holds = (S, [a, b, c, d]) => (Array.isArray(S) ? a >= S[0] - 0.01 && b <= S[1] + 0.01 && c >= S[2] - 0.01 && d <= S[3] + 0.01 : [[a, c], [b, c], [a, d], [b, d], [(a + b) / 2, c], [(a + b) / 2, d], [a, (c + d) / 2], [b, (c + d) / 2]].every(([x, z]) => deeper(S, x, z, (S.inset ?? 0) - 0.012)) && !(S.poly || []).some(([x, z]) => x > a + 0.02 && x < b - 0.02 && z > c + 0.02 && z < d - 0.02));
  const banned = (key, lv) => F[lv]?.ban?.[key] ?? raw.ban?.[key]?.[lv];
  // 这件东西摆在这块地面行不行：box 是占的方格 [x0,x1,z0,z1]，solids 是真的占地（fit: 'solids' 的地面按它量）。不行就返回原因
  function trouble(key, lv, box, n, solids) {
    const f = F[lv], say = raw.say, K2 = zonesOf(lv, n), need = raw.need?.[key] ?? raw.need?.['*'];
    if (!f || lv >= n || f.bare) return say.shut; const no = banned(key, lv); if (no) return say[no] || no;
    let P;
    if (f.fit === 'solids' && solids) {
      P = solids.flatMap((s) => rimOf(s.r ? { ...s, r: s.r + 0.04 } : { ...s, w: s.w + 0.04, d: s.d + 0.04 }));
      if (P.some(([x, z]) => !deeper(f.area, x, z, f.area.inset ?? 0))) return f.out; const k = K2.find((q) => P.some(([x, z]) => inZone(q, x, z))); if (k) return say[k.say] || say.keep;
    } else {
      if (!holds(f.area, box)) return f.out; const k = K2.find((q) => boxIn(q, box)); if (k) return say[k.say] || say.keep;
      const e = raw.needIn ?? 0, [a, b, c, d] = [box[0] + e, box[1] - e, box[2] + e, box[3] - e]; P = []; if (need) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) P.push([a + ((b - a) * i) / 4, c + ((d - c) * j) / 4]);
    }
    return need && P.some(([x, z]) => tooLow(lv, x, z, n, need)) ? say.low : null;
  }
  // 走在第 i 条路附近，(x, z) 脚下的面有多高。how：mid 坡面，foot 踩在防滑条上高一点，tail 尾巴搁在防滑条上。soil(x, z) 是铺垫料那层的高低
  function underfoot(i, x, z, y, how = 'mid', soil = () => 0) {
    const l = links[i], r = slope[i], tail = how === 'tail', low = (lv) => (lv ? yOf(lv) + (tail ? 0.008 : 0) : tail ? soil(x, z) : 0), high = y > (F[l.from].y + F[l.to].y) / 2, side = () => low(high && depthIn(walkOf(l.to), x, z) > -0.1 ? l.to : l.from);
    for (const p of l.pads) if (depthIn(p.rect, x, z) >= 0) return p.y;
    if (!r) { const q = near(l.line, x, z); return q.d > l.side ? (F[l.from].y === F[l.to].y ? low(hypot(x - l.line[0][0], z - l.line[0][2]) < hypot(x - l.line.at(-1)[0], z - l.line.at(-1)[2]) ? l.from : l.to) : side()) : q.y + (tail ? 0.008 : 0); }
    let t, off, base, up, k; if (r.a) { const u = x - r.a[0], v = z - r.a[2]; t = (u * r.dx + v * r.dz) / r.L / r.L; off = abs(u * r.dz - v * r.dx) / r.L; base = r.a[1] + t * r.H; up = r.up; k = r.k; } else { const q = near(r.path, x, z); t = q.u / q.len; off = q.d; base = q.y; up = q.up; k = round(q.len / l.rungs); if (q.d > 0.02 && (t < 1e-6 || t > 1 - 1e-6)) t = t < 0.5 ? -1 : 2; }
    if (l.whose) { const q = l.whose(x, z, y); if (q !== null) return low(q); t = max(0, min(1, t)); base = r.a[1] + t * r.H; } // 木屋自己写了坡道外头算哪层，照它的
    else { if (t < 0) return tail && r.a && t * r.L > -0.12 && off <= l.side ? max(low(l.from), r.a[1] + 0.1 * r.up) : low(l.from); if (t > 1) return low(high ? l.to : l.from); if (off > l.side) return side(); }
    if (how === 'mid') return base + 0.07; if (tail) return base + 0.1 * up;
    if (l.tread) return base + l.tread; // 一块块顺着坡铺的木板，没有防滑条
    const q = (t * k) % 1; return base + (abs((q - 0.5) * (r.len / k) + (r.a ? 0.07 * r.H / r.L : 0)) < 0.06 /* 横条垂直着坡面立起来，顶上往坡下偏一点 */ ? 0.1 : 0.05) * up;
  }
  // 中线：每 .12 一点，xz 抹平 4 遍，y 抹平 14 遍，不低于踩的面
  const centres = []; function centre(i) {
    if (centres[i]) return centres[i]; let D = dense(links[i].line.map(([x, y, z]) => ({ x, y, z })));
    for (let t = 0; t < 4; t++) D = D.map((d, k) => (k && k < D.length - 1 ? { x: (D[k - 1].x + 2 * d.x + D[k + 1].x) / 4, y: d.y, z: (D[k - 1].z + 2 * d.z + D[k + 1].z) / 4 } : d));
    const base = D.map((d) => underfoot(i, d.x, d.z, d.y)); let Y = [...base]; for (let t = 0; t < 14; t++) Y = Y.map((y, k) => max(base[k], ((Y[k - 1] ?? y) + 2 * y + (Y[k + 1] ?? y)) / 4));
    return (centres[i] = D.map((d, k) => ({ ...d, y: Y[k] })));
  }
  const linksOf = (n) => links.filter((l) => n >= l.min);
  // 开几块：不少于起步那几块，也只停在某一步上（树屋 3 块没有这一步，就算 4 块）
  const snap = (n) => G.find((g) => g.floors >= n)?.floors ?? F.length;
  // 一块留空的地方，外框多大
  const zoneBox = (k) => { if (k.rect) return k.rect; if (k.disc) return boxOf(k); const L = lineIn(k), X = L.map((p) => p[0]), Z2 = L.map((p) => p[2]), r = k.path.r; return [min(...X) - r, max(...X) + r, min(...Z2) - r, max(...Z2) + r]; };
  // (x, z) 在不在第 i 条坡面上（尾巴还搭着坡道没有）。平的桥不算
  const onSlope = (i, x, z) => { const l = links[i], r = slope[i]; if (!r) return false; if (r.a) { const u = x - r.a[0], v = z - r.a[2], t = (u * r.dx + v * r.dz) / r.L / r.L; return t > -0.05 && t < 1.05 && abs(u * r.dz - v * r.dx) / r.L < l.w / 2 + 0.1; } const q = near(r.path, x, z); return q.d < l.side && q.i > 0.01; };
  // 从 a 层到 b 层依次走哪几条路：[{ link, up }]。最少条数；去不了是 null
  function route(a, b, n) {
    const L = linksOf(n), seen = new Map([[a, []]]), Q = [a]; while (Q.length) { const l = Q.shift(); if (l === b) return seen.get(l); for (const k of L) for (const [p, q, up] of [[k.from, k.to, true], [k.to, k.from, false]]) if (p === l && !seen.has(q)) { seen.set(q, [...seen.get(l), { link: k, up }]); Q.push(q); } } return null;
  }
  // 尾巴撞得到的板：自己写了就用自己的；没写就按栏杆和坡道凑一份（墙、柱子、隔板还是得自己写）
  const panels = (n) => (raw.panels ? raw.panels(n) : [
    ...F.slice(0, n).flatMap((f) => (f.rails || []).flatMap(({ line: L }) => L.slice(1).map((b, i) => [[L[i][0], f.y, L[i][1]], [b[0], f.y, b[1]], -0.2, 0.84, 0.12]))),
    ...links.filter((l) => n >= l.min && l.ramp).flatMap((l) => { const P = slope[l.i].path, o = l.w / 2 + 0.1; return P.slice(1).flatMap((b, i) => { const a = P[i], L = hypot(b[0] - a[0], b[2] - a[2]), nx = (-(b[2] - a[2]) / L) * o, nz = ((b[0] - a[0]) / L) * o; return [...[-1, 1].map((e) => [[a[0] + nx * e, a[1], a[2] + nz * e], [b[0] + nx * e, b[1], b[2] + nz * e], -0.06, 0.84, 0.12]), [a, b, -0.058, 0.058, l.w + 0.16]]; }); }), ...(n > base ? raw.wing.panels : []),
  ]);
  // 一块块地面的长方形外框：y 楼面，front 前沿，rect 摆家具的，walk 走路的，cloth 布面高出多少。边上是弯的，准数另问 depthIn / edgeOf
  const LV = F.map((f, l) => { const rect = boxOf(f.area), S = walkOf(l), [a, b, c, d] = boxOf(S), e = S.inset ?? 0; return { name: f.name, y: f.y, cloth: f.cloth, front: rect[3], rect, walk: [a + e, b - e, c + e, d - e] }; });
  const edges = [];
  const stageOf = (rats) => G.reduce((s, g, i) => (!g.wing && rats >= g.rats ? i : s), 0); // 侧屋不看住了几只，另有条件（wing.goal）
  return {
    ...raw, words: { ...WORDS, ...raw.words }, wordsFor(from, to) { const { wing } = this; return wing === null || from === to || (from !== wing && to !== wing) ? this.words : { ...this.words, ...BESIDE[to === wing ? 'to' : 'back'], ...F[wing].talk?.[to === wing ? 'to' : 'back'] }; }, LV, links, slab, snap, zoneBox, onSlope, yOf, walkOf, zonesOf, solidsOf, inZone, panels, ceiling, trouble, underfoot, centre, linksOf, route, banned, stageOf,
    base, wing, up, beside: (lv) => (lv === wing ? [links.at(-1).from] : [lv - 1, lv + 1].filter((l) => l >= 0 && l < base)), loft: (lv) => lv > 1 && lv !== wing, home: (lv, n) => (lv < n ? lv : lv === wing ? links.at(-1).from : min(up(n), lv) - 1), // home：n 块里没有 lv 了，在那儿的回哪一块。beside：追着玩的时候顺着跑去哪儿，侧屋的门窄，只出不进
    allowed: (key, lv) => !!F[lv] && !F[lv].bare && !banned(key, lv), most: F.length,
    openFloors: (rats) => G[stageOf(rats)].floors, floorsAt: (stage) => G[min(stage, G.length - 1)].floors, stageAt: (n) => G.reduce((s, g, i) => (n >= g.floors ? i : s), 0),
    keeping: (lv, n, x, z, m = 0) => zonesOf(lv, n).some((k) => !k.linger && inZone(k, x, z, m)),
    ends: (lv, n) => linksOf(n).flatMap((l) => [l.from === lv && l.line[0], l.to === lv && l.line.at(-1)].filter(Boolean)).map(([x, y, z]) => ({ x, y, z })),
    edgeOf(lv) { if (edges[lv] !== undefined) return edges[lv]; const S = walkOf(lv); if (Array.isArray(S)) return (edges[lv] = null); const e = S.inset ?? 0, f = (x, z, hit) => depthIn(S, x, z, hit) - e; f.low = (x, z) => (S.poly ? rough(S, x, z) - off(x, z) - e : -1e9); return (edges[lv] = f); }, // 给 Nav 的第五个参数；长方形不用。low：至少有多远，便宜
    kitAt: (stage) => raw.kits.slice(0, stage + 1).flat(), fixturesOf: (n) => (raw.fixtures || []).filter((q) => live(q, n)), window: (raw.fixtures || []).find((q) => q.kind === 'stop') || null, // window：走到半路能停下来往外看的地方
  };
}
