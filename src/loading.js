// 开门前的那幅画（road/draw.js）：小鼠叼着瓜子往小木屋走，走到哪儿就是进度到哪儿。页面还在路上的时候数后面那段大脚本到了多少个字；到齐了还要搭一会儿小窝，那时候脚本动不了，
// 所以每次都把后头要走的几步、歇下来喘气闻一闻、到家进门的样子先排好，整段交给浏览器自己放（只挪 transform、opacity，页面忙着也不停）。
// 单独一小段，排在大脚本前面先跑。TOTAL 是大脚本一共多少字，打包时填。__bar(1) 到齐了，回一个“画已经摆上去了”；__bar(2) 窝画出来了：让它快些进门、画淡掉，都好了再叫 done（按钮这时候才出来，不和画叠着），回一个“会不会叫”；__bar(0) 打不开，直接收掉
import { draw, lerp, cl, part, soft, CYC, LAPS } from './road/draw.js';

const $ = (q) => document.querySelector(q), { sin, cos, min, max, round, floor, sqrt, abs, exp, PI } = Math, root = $('#road'), say = $('#startup'), gate = $('#gate'), here = document.currentScript, night = 'night' in document.documentElement.dataset;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, clock = () => performance.now(), t0 = clock(), WORD = say.textContent, theme = $('meta[name=theme-color]');

// —— 走：时刻 τ 是毫秒，c 是走了几圈。只在半圈的地方停（再多 0.13 圈：那时候四只脚离得最近，收成站好的样子） ——
const HALF = LAPS * 2, REST = 0.13, DUTY = 0.6, SWING = CYC * DUTY, UP = 4, DOWN = 3.2, RUN = [14, 9]; // 一圈里脚踩着地的占 DUTY；UP、DOWN 是起步、收步有多快（圈/秒²），RUN 是到齐以后小跑着回家用的
const FEET = { nh: [0, -29, 0], nf: [0.27, 25, 1.5], fh: [0.5, -20, 1], ff: [0.77, 34, 4] }; // 慢半拍多少圈、腿根在哪儿、停下来时悬着的那只脚收到哪儿
const stand = (h) => h / 2 + REST;
// 一趟：从 t 起，由 c0 走到 c1，速度先上去再下来。segs 一段一段 [什么时候, 走到哪儿, 多快, 加速度]
const ride = (g, t, c1, vm, UP, DOWN) => { // 接着 g 现在的样子往后排
  t = max(t, g.t);
  const [c, v] = pace(g, t), L = c1 - c; let a = UP, peak = vm; if (v > vm) a = -DOWN; else if ((vm * vm - v * v) / 2 / UP + (vm * vm) / 2 / DOWN > L) peak = sqrt((L + (v * v) / 2 / UP) / (0.5 / UP + 0.5 / DOWN));
  const ta = (peak - v) / a, ca = c + v * ta + (a * ta * ta) / 2, tb = max(0, (c1 - ca - (peak * peak) / 2 / DOWN) / peak); g.segs = g.segs.filter((s) => s[0] < t); g.segs.push([t, c, v, a], [t + ta * 1e3, ca, peak, 0], [t + (ta + tb) * 1e3, ca + peak * tb, peak, -DOWN]);
  g.c1 = c1; g.slow = t + (ta + tb) * 1e3; g.end = g.slow + (peak / DOWN) * 1e3; return g;
};
function pace(g, t) { if (t >= g.end) return [g.c1, 0]; let s = g.segs[0]; if (!s || t <= g.t) return [g.c0, 0]; for (const q of g.segs) if (q[0] <= t) s = q; const d = (t - s[0]) / 1e3; return [s[1] + s[2] * d + (s[3] * d * d) / 2, s[2] + s[3] * d]; }
const when = (g, c) => { if (c <= g.c0) return g.t; if (c >= g.c1) return g.end; let a = g.t, b = g.end; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; pace(g, m)[0] < c ? (a = m) : (b = m); } return a; };
const spot = (c0, t = 0) => ({ t, c0, c1: c0, segs: [], slow: t, end: t }), TAIL = 130; // 停下来以后，悬着的脚再用 TAIL 毫秒放到地上

let S, legs = [spot(REST)], ends = 1e15, from = clock(), live = [], until = 0, at = 0, had = 0, moved = t0, slow = false, near = false, gone = false, cut = false, rate = 1, cost = 0; // cost：上回排一遍花了多久
const now = () => (clock() - from) * rate, last = () => legs[legs.length - 1], frac = (x) => x - floor(x);

// 一只脚在时刻 t：离腿根多远、抬多高、歪多少。踩着的时候脚跟着地面往后退，一格也不滑；抬起来的往前迈，正好落在下一处。
// 迈到哪儿看走了几圈，不看钟：半路接到新的一段、快慢变了，悬着的脚也不会跳一下。只有最后收住的那一步，身子停了脚还在放，才看钟
function foot(n, g, t, c) {
  const [o, , home] = FEET[n], k = floor(c + o), ph = c + o - k; if (ph >= DUTY && g.c0 === g.c1) return [home, 0, 0]; if (ph < DUTY) return [SWING / 2 - ph * CYC, 0, 0];
  const lift = k - o + DUTY, land = k - o + 1, early = lift < g.c0, rest = land > g.c1, a = rest ? (early ? g.t : when(g, lift)) : 0; if (early && t <= g.t) return [home, 0, 0];
  const u = cl(rest ? (t - a) / max(1, g.end + TAIL - a) : early ? sqrt(max(0, c - g.c0) / (land - g.c0)) : (c - lift) / (1 - DUTY)), x = lerp(early ? g.c0 * CYC + home : lift * CYC - SWING / 2, rest ? g.c1 * CYC + home : land * CYC + SWING / 2, soft(u)) - c * CYC, high = early || rest ? 7 : 11; return [x, -sin(u * PI) * high, sin(u * 2 * PI) * -1.4 * high];
}
const bump = (r, a, b, c, d) => soft(part(r, a, b)) * (1 - soft(part(r, c, d)));
// 到家：开门、蹲一下、蹦进去、从小圆窗里露脸，烟囱里冒一颗心
const OPEN = [0, 230], CROUCH = [110, 330], HOP = [280, 810], POP = [790, 1000], LOVE = [950, 1350];

// 每个零件的样子是一个矩阵 [a,b,c,d,x,y]（x、y 是像素），直接算好数：一串 translate、rotate 写成字，浏览器读起来慢好几倍
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]], on = (...L) => L.reduce(mul);
const size = (x, y = x) => [x, 0, 0, y, 0, 0], text = (v) => (v.length ? `matrix(${v.map((n, i) => +n.toFixed(i > 3 ? 3 : 5))})` : +(+v).toFixed(3));

// 时刻 t 整幅画的样子：每个零件一个矩阵（或者一个 opacity）
function pose(t) {
  let i = legs.length - 1; while (i && legs[i].t > t) i--; const g = legs[i], prev = legs[max(0, i - 1)], [c, v] = pace(g, t), { k, U, G, SB, MS, mxA, mxB, hxB } = S, mx = mxA + (c - REST) * CYC * MS, O = {}, e = t - ends, px = (x, y = 0, m = k) => [1, 0, 0, 1, x * m, y * m];
  const spin = (x, y, d, m) => { const r = (d * PI) / 180, a = cos(r), b = sin(r); return [a, b, -b, a, (x - a * x + b * y) * m, (y - b * x - a * y) * m]; };
  const hop = part(e, ...HOP), crouch = sin(part(e, ...CROUCH) * PI), go = soft(min(1, v / 0.9)) * (hop ? 0 : 1);
  // 歇着：从停稳那一刻数起，一轮 7 秒多：喘气、眨眼、低头闻闻、抬头看看。又要走了，就一边走一边收回来；进了屋就不用再动了
  const idle = t >= g.end, r = max(0, t - (idle ? g.end : prev.end)), hold = (idle ? 1 : 1 - soft(part(t, g.t, g.t + 320))) * (1 - part(hop, 0, 0.3)), u = r % LOOP, act = t > ends ? 0 : hold, nod = bump(u, ...NOD) * act, look = bump(u, ...LOOK) * act, puff = sin(r / 390) * hold, sniff = nod * sin(r / 62);
  const hu = k * SB, open = soft(part(e, ...OPEN)), pop = part(e, ...POP), love = part(e, ...LOVE), back = 1 + 1.9 * (pop - 1) ** 3 + 0.9 * (pop - 1) ** 2, thin = 1 - open * 0.87;
  O.leaf = [thin, 0, 0, 1, -84 * (1 - thin) * hu, 0]; O.cross$ = 1 - part(e, POP[0] - 90, POP[0]); O.face = on(px(0, (1 - (pop && back)) * 70, hu), spin(0, 0, sin(max(0, e - POP[0]) / 420) * 3.5 * pop, 1));
  O.love$ = min(1, love * 3); O.love = on(px(68 + sin(max(0, min(e, LOVE[1])) / 640) * 4, -254 - 30 * (1 - (1 - love) ** 2), hu), size(0.4 + 0.6 * love));
  // 小鼠。往门里蹦的时候耳朵往后抿、早早缩小一点，才不会顶到门框上头
  const m1 = 0.76 * SB, HD = hxB - 10 * SB + 106 * m1 + 2 - mxB, air = part(hop, 0, 0.44), up = sin(air ** 0.6 * PI), hopY = -up * 20 * MS, duck = soft(part(air, 0.1, 0.5)), ms = lerp(MS, m1, soft(part(air, 0, 0.7))) / MS, W = c * 2 * PI, b2 = sin(W * 2 + 0.6), by = -(1.8 + 2.6 * b2) * go + crouch * 3.5 + puff * -0.3, sq = 1 - crouch * 0.13 - up * -0.032 + 0.018 * b2 * go + puff * 0.011;
  O.rat = on(px(mx + hop * HD, G + 2 - soft(air) * 2 + hopY), size(ms)); O.shade$ = hop ? 0 : 0.25;
  O.body = on(px(0, by, U), spin(0, -40, sin(W + 0.4) * 1.2 * go - 5 * up + nod * 1.6 - look * 1.2, U), size(1 / sq, sq));
  O.head = on(px(sin(W * 2) * 0.9 * go + nod * 3 - look * 2, by + (1 - sq) * 62 + sin(W * 2 - 0.5) * 1.6 * go + nod * 7 - look * 1.5 + sniff * 0.6 + duck * 9, U), spin(24, -56, sin(W * 2 - 0.9) * 2 * go + nod * 13 - look * 12 + sniff * 1.1 + duck * 5, U));
  const flap = -sin(W * 2 - 1.7) * 4.5 * go + (sin(r / 480) * 1.5 + look * 5 * sin(r / 130)) * hold, ear = (x, y, d) => on(O.head, px(x, y, U), spin(0, 0, d - duck * 38, 1), size(1 - duck * 0.12, 1 - duck * 0.3), px(-x, -y, U)); O.earN = ear(22, -88, flap); O.earF = ear(50, -96, flap * 0.8);
  const wink = hop ? 0 : max(crouch > 0.2 ? 1 : 0, 1 - cl((abs(((t + 1500) % BLINK) - 60) - 25) / 45)), lid = 1 - wink * 0.88; O.eye = on(O.head, [1, 0, 0, lid, 0, -76 * (1 - lid) * U]);
  O.tail = on(px(0, by, U), spin(-50, -30, sin(W - 0.6) * 5 * go + sin(r / 590) * 5 * hold + crouch * 6, U)); const sway = Math.tan(((sin(W - 1.8) * 6 * go + sin(r / 590 - 0.9) * 4 * hold * min(1, r / 500)) * PI) / 180); O.tail = on(O.tail, [1, 0, sway, 1, 30 * sway * U, 0]);
  // 蹦起来以后腿收一收，落进门里再小跑几步
  const ran = (max(0, hop - 0.44) * HD) / (CYC * ms * MS), kick = part(hop, 0, 0.3);
  for (const n in FEET) {
    let [fx, fy, d] = foot(n, g, t, c); const [o, hip] = FEET[n], big = n[1] === 'h'; if (hop) { const ph = frac(c + o + ran), q = (ph - DUTY) / (1 - DUTY), w = ph < DUTY ? [SWING / 2 - ph * CYC, 0] : [SWING * (soft(q) - 0.5), -sin(q * PI) * 11]; fx = lerp(fx, w[0], kick); fy = lerp(fy, w[1], kick) - (air < 1 ? 3 * sin(air * PI) : 0); d = lerp(d, 0, kick); }
    const x = hip + fx, x0 = n[0] === 'f' ? hip - 4 : hip, y0 = -27 + by, X = x - 1 - x0, Y = fy - (big ? 9.5 : 8) - y0; O[n] = on(px(x0, y0, U), spin(0, 0, (Math.atan2(-X, Y) * 180) / PI, 1), size(1, sqrt(X * X + Y * Y) / 20)); O['p' + n] = on(px(x + 2, fy, U), spin(0, 0, d, 1), size(big ? 1.18 : 1, 1));
  }
  return O;
}
const BLINK = 3300, LOOP = 7400, NOD = [700, 1150, 2300, 2750], LOOK = [3900, 4400, 5700, 6250];

// 从时刻 t 排到 end：挑要紧的时刻取样，中间匀着走。每只脚抬起、落下的那一下都取到，地和脚用同一串时刻，才踩得住
function times(t, end) {
  const T = new Set([t, end]), put = (x) => x > t && x < end && T.add(x), home = ends + LOVE[1]; for (const g of legs) if (g.c1 > g.c0) { for (let i = floor(g.c0); i <= g.c1; i++) for (const q of [0, 0.05, 0.1, 0.165, 0.23, 0.28, 0.33, 0.415, 0.5, 0.55, 0.6, 0.665, 0.73, 0.78, 0.83, 0.915]) if (i + q > g.c0 && i + q < g.c1) put(when(g, i + q)); put(g.t); put(g.end); for (let i = 1; i < 6; i++) { put(g.t + i * 40); put(g.end - i * 40); put(g.end + (i * TAIL) / 5); } }
  // 歇着的时候：低头闻、抬头看密一点，光喘气就稀一点；进了屋只剩窗里那张脸在晃
  legs.forEach((g, i) => { for (let x = max(t, g.end), to = min(end, home, legs[i + 1] ? legs[i + 1].t + 330 : end); x < to; ) { const u = (x - g.end) % LOOP; x += u > 640 && u < 2750 ? 80 : u > 3800 && u < 6250 ? 120 : 190; put(x); } }); for (let x = home; x < end; x += 190) put(x);
  for (let i = floor((t + 1500) / BLINK); i * BLINK - 1500 < min(end, home); i++) for (const d of [-10, 35, 85, 130]) put(i * BLINK - 1500 + d);
  if (ends < end) { for (let x = 0; x < LOVE[1]; x += 24) put(ends + x); for (let x = HOP[0]; x < HOP[1]; x += 8) put(ends + x); } return [...T].sort((a, b) => a - b);
}
// 一串样子里，前后连成直线就能带过去的不要：差不到五十分之一个像素。关键帧少一多半，浏览器收得快，慢手机上不耽误搭窝
function sift(T, V) {
  const out = [0], n = V[0].length || 1, at = (i, j) => (V[i].length ? V[i][j] : V[i]); let a = 0, lo = Array(n).fill(-1e9), hi = Array(n).fill(1e9);
  for (let i = 1; i < T.length; i++) {
    let ok = true; for (let j = 0; j < n; j++) { const m = (at(i, j) - at(a, j)) / (T[i] - T[a]); if (m < lo[j] || m > hi[j]) { ok = false; break; } }
    if (!ok) { out.push((a = i - 1)); lo.fill(-1e9); hi.fill(1e9); }
    for (let j = 0; j < n; j++) { const e = n < 2 ? 0.004 : j > 3 ? 0.02 : 0.0004, d = at(i, j) - at(a, j), w = T[i] - T[a]; lo[j] = max(lo[j], (d - e) / w); hi[j] = min(hi[j], (d + e) / w); }
  }
  out.push(T.length - 1); return out;
}
function play() {
  const was = clock(), t = now(), old = live, home = ends < 1e14, end = home ? max(ends + LOVE[1], t) + 20000 : max(last().end, t) + 8000; until = end; live = [];
  if (still) { const O = pose(home ? ends + LOVE[1] : last().end + TAIL); for (const n in O) for (const e of S.E[n.replace('$', '')]) e.style[n.endsWith('$') ? 'opacity' : 'transform'] = text(O[n]); return; }
  const T = times(t, end), P = T.map(pose), when0 = from + t / rate;
  for (const n in P[0]) {
    const V = P.map((O) => O[n]), key = n.endsWith('$') ? 'opacity' : 'transform', K = sift(T, V).map((i) => ({ offset: (T[i] - t) / (end - t), [key]: text(V[i]) })); let first;
    // 一起动的几块（描边和填色）用同一份，不叫浏览器再读一遍
    for (const e of S.E[n.replace('$', '')]) { let f; if (first) { f = new KeyframeEffect(first); f.target = e; } else f = first = new KeyframeEffect(e, K, { duration: end - t, fill: 'both' }); live.push(new Animation(f, document.timeline)); }
  }
  // 所有零件得是同一刻起步：各记各的，差一点点脚就跟地面错开。这一刻是进来时的钟，不是排完以后的：排的工夫里旧的还在往前走，用晚了画面会往回跳
  for (const a of live) { a.playbackRate = rate; a.play(); a.startTime = when0; }
  for (const a of old) a.cancel(); cost = min(200, clock() - was + 10);
}
// 往前走到第 half 个半圈，回一个“要不要重排”。正走着就顺着接下去；已经迈到最后那一步了，等它站稳再起步。新的一段从稍后一点开始，等排好了正好赶上
function walk(half, vm, up = UP, down = DOWN) {
  const t = now() + cost, g = last(), c1 = stand(half); if (c1 - g.c1 < 0.1) return false; if (t < g.end && pace(g, t)[0] < g.c1 - 0.31) ride(g, t, c1, vm, up, down);
  else { const s = spot(g.c1, max(t, g.end + (g.segs.length ? TAIL + 10 : 0))); s.end = 1e15; legs = legs.slice(-1); legs.push(ride(s, s.t, c1, vm, up, down)); } return true;
}

// —— 数 ——
const put = (v) => { if (v <= at) return; at = v; root.setAttribute('aria-valuenow', round(v * 100)); };
const got = () => { const s = document.scripts[document.scripts.length - 1]; let n = 0; if (s !== here) for (const c of s.childNodes) n += c.length; return n; };
function tick() {
  const n = got(), t = clock(); if (n > had) { had = n; moved = t; if (slow) { slow = cut = false; say.textContent = WORD; } } else if (!slow && t - moved > 8000) { slow = true; say.textContent = '网有点慢，陪它歇一小会儿…'; }
  // 下到一半断了，浏览器多半不吭声，就一直停在那儿：很久没动静，或者页面收了尾脚本却没跑，就请莉莉点一下重开
  if (slow && !cut && (t - moved > (had ? 25000 : 60000) || document.readyState !== 'loading')) { cut = true; say.textContent = '网好像断了，点点屏幕再试一下…'; }
  put(had ? 0.04 + 0.78 * min(1, had / TOTAL) : 0.16 * (1 - exp((t0 - t) / 6000))); // 有的浏览器要等到齐了才肯说到了多少，就先慢慢挪一点
  const to = floor(at * HALF), g = last(), left = to - round((g.c1 - REST) * 2), T = now(), idle = T - g.end; // 走着的时候有新的就接着走；歇下了就歇够一会儿，攒够一整圈再走
  if ((left > 0 && (idle < 0 || (left > 1 && idle > (left > 3 ? 200 : 500)) || idle > 2600) && walk(to, max(1, min(left > 6 ? 4.2 : 2.6, (stand(to) - pace(g, T)[0]) / 1.1)), left > 6 ? 8 : UP)) || T > until - 3500) play();
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));

// —— 开始 ——
const lay = () => { S = draw(root, innerWidth, innerHeight, night, say.getBoundingClientRect().bottom); };
lay(); root.classList.add('on'); play(); const quick = clock() - t0 < 45; // 摆得快的机器，窝也搭得快
// 浏览器顶上那条的颜色：另插一个排在前头，浏览器认第一个。名字大写，游戏里换白天黑夜找的还是原来那个；画开始淡了就拿掉。不然搭窝的时候顶上就先变色了
const tint = document.createElement('meta'); tint.name = 'Theme-Color'; tint.content = night ? '#34314f' : '#fbe9c9'; theme?.before(tint);
// 画先透明着摆好，等显卡把各层都画完、缓过来了再淡进来，免得停在淡了一半的样子。看着马上就要到齐的，再等一小会儿，好从半路走起
let shown = false, rise; const show = (ms) => { if (shown || gone) return; shown = true; root.style.opacity = 1; if (ms) { rise = root.animate({ opacity: [0, 1] }, { duration: ms, easing: 'ease-out' }); rise.startTime = clock(); } }; /* 起步的时刻当场定下：不定的话脚本一忙它就一直算“还没开始”，忙完了又从头淡一遍 */
const peek = () => { const t = clock() - t0; if (t < 100 || (t < 450 && got() > TOTAL * 0.4)) setTimeout(peek, 30); else show(260); }; frame().then(peek);
const timer = setInterval(tick, 120);
// 到齐了：剩下的路和进门都排好，小跑着回。搭窝的时候脚本动不了，它自己走到家、进屋、趴在窗口等着。门在它收步的时候就开了
const homeward = () => { if (quick) { const t = now(); rate = 1.45; from = clock() - t / rate; } // 窝搭得快的，脚步也快一点，不然赶不上进门
  const left = LAPS - (pace(last(), now())[0] - REST); walk(HALF, max(3, min(6.5, left / 0.7)), ...RUN); ends = last().end - 100; S.E.in[0].style.clipPath = S.door; play(); };
const turn = () => { if (gone) return; const T = now(), done = T > ends, c = pace(last(), T)[0]; lay(); if (done) { S.E.in[0].style.clipPath = S.door; return play(); } legs = [spot(stand(floor((c - REST) * 2)))]; ends = 1e15; from = clock(); near ? homeward() : play(); };
addEventListener('resize', turn); addEventListener('pointerup', () => { if (cut && !near) location.reload(); });
const off = () => { if (gone) return; gone = true; clearInterval(timer); removeEventListener('resize', turn); for (const a of live) a.cancel(); root.remove(); };
window.__bar = (k, done) => {
  clearInterval(timer); if (slow) { slow = false; say.textContent = WORD; } if (gone) return; if (k === 0) return off(); // 打不开就停在 #gate 的底色上，跟这幅画的底色一样
  if (k === 1) { // 一下子就到齐的（本机、有缓存），画还没露出来，就从半路走起，搭好窝之前差不多能到家；也不慢慢淡进来了，直接摆上
    near = true; put(0.95); if (!shown) { legs = [spot(stand(HALF - 3))]; from = clock(); }
    homeward(); show(0); return Promise.race([frame(), wait(600)]);
  }
  put(1); removeEventListener('resize', turn); if (+getComputedStyle(root).opacity < 0.5) return tint.remove(), off(), false; // 画还没露全就好了，别闪
  // 真窝头几帧显卡要忙一阵，屏幕是不动的：等画面顺了再走，不然进门这几步谁也看不见。等掉的（卡住不动的不算）从进门的工夫里扣，加起来不超过 0.7 秒，别叫人天天等
  let was = clock(), calm = 0, lost = 0, begun = false; const begin = () => { if (!begun) { begun = true; setTimeout(done, home(max(400, 540 - lost))); } }, beat = () => { const t = clock(); calm = t - was < 40 ? calm + 1 : 0; lost += min(60, t - was); was = t; if (calm > 3 || lost > 290) begin(); else requestAnimationFrame(beat); };
  requestAnimationFrame(beat); setTimeout(begin, 1000); return true;
};
// 收场，回一个“还要多少毫秒”
function home(ms) {
  const SEE = 70, t = now(), left = ends + POP[1] - t, room = ms - 85 - SEE, fade = (delay, ms) => { rise?.cancel(); gate.classList.add('in'); root.animate({ opacity: [1, 0] }, { delay, duration: ms, easing: 'ease-in-out', fill: 'both' }); setTimeout(() => tint.remove(), delay); setTimeout(off, delay + ms + 60); };
  if (still || left < -SEE || left > room * 2.8) return fade(0, 320), 260; // 已经在窗口趴着了，直接淡；还在半路，也不拖着人等
  rate = max(rate, left / room); from = clock() - t / rate; for (const a of live) a.playbackRate = rate; // 剩下的几步快些演完：开门、蹦进去，脸露全了再停 SEE 这么一小会儿，叫人看清
  const wait = max(0, left / rate) + min(SEE, SEE + left); fade(wait, 220); return wait + 160;
}
