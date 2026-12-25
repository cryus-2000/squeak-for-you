// 翻矮围栏：走到跟前直起身，两只前爪搭上沿，探头看一眼，后脚蹬着上来，贴着上沿过去，再头朝下、前爪先着桌，后脚一只只跟下来。回窝是同一套，从外往里。
// 整段只有一个数：身子沿着一条拱过上沿的弧走了多远（S）。背脊、四只脚每一刻在哪儿全由它定，所以怎么停、怎么快慢都连得上。
// 手脚踩哪儿先排好：每只脚从一处换到下一处，踩住了就不动，够得着、不拧着，左右错开（见 steps）。围栏的样子在 plans/over.js。
import { Vector3 } from 'three';
import { SHORT } from './fat.js';
import { clamp, ease, wrap } from './util.js';

const { sin, cos, min, max, abs, hypot, PI, atan2, sqrt, tan, floor, ceil, round, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const TAU = PI * 2, DS = 0.02; // 一格多长，乘个头
const PUFF = 0.45; // 蜷起来几成：圆圆一团爬过去，不拉长

// 从哪边看都是往前走：fence 里外掉个头。a 起步那边的地面多高，b 落脚那边的
function sideOf(F, desk, back) {
  const rows = (L, s) => L.map(([kind, ...q]) => (kind === 'wall' || kind === 'pane' ? { kind, a: [s * q[0], q[1]], b: [s * q[0], q[2]] } : kind === 'step' ? { kind, a: [s * (q[0] + q[1]) / 2, q[2]], w: q[1] - q[0] } : { kind, a: [s * q[0], q[1]] }));
  const flip = (L) => [...L].reverse().map((q) => (q.b ? { ...q, a: q.b, b: q.a } : q)), s = back ? -1 : 1;
  const T = F.ladder?.lean, lean = T ? (T[2] - T[0]) / (T[1] - T[3]) : 0; // 梯子斜多少：肚子照着它斜，不压进横档里
  return { s, lean, edge: F.edge, a: back ? desk : 0, b: back ? 0 : desk, bar: back ? [-F.bar[1], -F.bar[0]] : F.bar, top: F.top, up: back ? flip(rows(F.out, -1)) : rows(F.in, 1), down: back ? flip(rows(F.in, -1)) : rows(F.out, 1), solid: F.solid.map(([p, q, y0, y1]) => (back ? [-q, -p, y0, y1] : [p, q, y0, y1])) };
}

// 背脊走的那条线：平着走过来，拐上去，绕过上沿，拐下去，再走平。返回按长度取点的函数
function curve(W, k, body, o0, o1) {
  // 个头小、围栏显得高的，身子贴得近一点，手脚才够得着
  const spine = body.spineY * k, R = 0.45 * k + 0.025, om = (W.bar[0] + W.bar[1]) / 2, yc = W.top - 0.075 * k, high = (y) => (W.top - y) / k, tilt = (y) => mix(1.3, 1.43, clamp((high(y) - 1.1) / 0.4, 0, 1)) + (W.edge < 0.2 ? 0.07 : 0) * clamp((high(y) - 1.5) / 0.4, 0, 1), lean = W.lean ? atan2(1, W.lean + 0.05) : 9, up = min(tilt(W.a), W.s < 0 ? lean : 9), dn = min(tilt(W.b), W.s < 0 ? 9 : lean), L = [], fil = 0.42 * k;
  const leg = (y0, a, s) => { // 从弧上的切点直着到地面，和地面之间用一段圆弧接上。s：-1 左边，1 右边
    const px = om + s * R * sin(a), py = yc + R * cos(a), foot = px + (s * (py - y0)) / tan(a), t = min(fil * tan(a / 2), (py - y0) / sin(a) * 0.98), r = t / tan(a / 2), out = [];
    for (let i = 0; i <= 10; i++) { const q = (a * i) / 10; out.push([foot + s * t - s * r * sin(q), y0 + r * (1 - cos(q))]); } return { px, py, out }; // 从平地往上
  };
  const A = leg(W.a + spine, up, -1), B = leg(W.b + spine, dn, 1); L.push([o0, W.a + spine]); if (A.out[0][0] > o0) L.push(...A.out); else L.push(...A.out.filter((p) => p[0] > o0));
  for (let i = 0; i <= 16; i++) { const q = mix(-up, dn, i / 16); L.push([om + R * sin(q), yc + R * cos(q)]); }
  const T = B.out.reverse(); L.push(...T); if (o1 > T[T.length - 1][0]) L.push([o1, W.b + spine]);
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); let n = 1;
  const at = (s) => { if (s <= 0) return [L[0][0] + s, L[0][1]]; if (s >= D[D.length - 1]) return [L[L.length - 1][0] + s - D[D.length - 1], L[L.length - 1][1]]; while (n > 1 && D[n - 1] > s) n--; while (n < L.length - 1 && D[n] < s) n++; const q = (s - D[n - 1]) / (D[n] - D[n - 1] || 1); return [mix(L[n - 1][0], L[n][0], q), mix(L[n - 1][1], L[n][1], q)]; };
  return { at, len: D[D.length - 1], om };
}

// 身子走到 S 时的样子（侧面看）：J 五个关节，pitch 四节的斜度，head 头的斜度
export function spine(P, S) {
  const { C, k, J, lead } = P, puff = PUFF * soft(0, 0.5 * k, S - P.s0) * (1 - soft(P.s1 - 0.5 * k, P.s1, S)), q = P.tmp; let s = S; rise = soft(0, 0.5 * k, S - P.s0); q.puff = puff; q.J[0] = C.at(s); // rise：起步时已经站得很近了，胸口一点点抬起来，不一下就仰着
  for (let i = 0; i < 4; i++) { const l = (J[i + 1] - J[i]) * k * (1 - SHORT * puff), [x, y] = q.J[i]; let a = s, b = s + l * 1.5; for (let n = 0; n < 12; n++) { const m = (a + b) / 2, p = C.at(m); if (hypot(p[0] - x, p[1] - y) < l) a = m; else b = m; } s = (a + b) / 2; const p = C.at(s); q.pitch[i] = clamp(atan2(p[1] - y, p[0] - x), -1.44, 1.44) * rise; q.J[i + 1] = [x + l * cos(q.pitch[i]), y + l * sin(q.pitch[i])]; }
  const a = C.at(s + 0.12 * k), b = C.at(s + lead * k); q.head = clamp(atan2(b[1] - a[1], b[0] - a[0]) * 0.86 * rise, q.pitch[3] - 0.75, q.pitch[3] + 0.75); return q;
}
// 腿根在哪儿、那一截身子朝哪
function socket(P, q, front, out) {
  const L = front ? P.body.shoulder : P.body.hip, a = front ? atan2(sin(q.pitch[2]) + sin(q.pitch[3]), cos(q.pitch[2]) + cos(q.pitch[3])) : q.pitch[0], [x, y] = q.J[front ? 3 : 0], k = P.k; out.c = cos(a); out.s = sin(a);
  out.x = x + (L.z * out.c - L.y * out.s) * k; out.y = y + (L.z * out.s + L.y * out.c) * k; return out;
}
// 能踩的地方一处处排开，从起步那边到落脚那边。d 指头朝哪、n 手背朝哪，c 踩这儿有多不情愿
function holds(W, k, o0, o1) {
  const H = [], add = (kind, x, y, d, n, c = 0) => { const l = hypot(...d), m = hypot(...n); H.push({ kind, x, y, d: [d[0] / l, d[1] / l], n: [n[0] / m, n[1] / m], c, i: H.length }); }, E = [...W.up.map((q) => q.a[0] - (q.w || 0) / 2), W.bar[0]], X = [...W.down.map((q) => max(q.a[0], q.b?.[0] ?? -9)), W.bar[1]];
  const wall = min(...E) - 0.02, step = 0.045 * k; for (let x = o0 - 0.75 * k; x < wall - 0.05 * k; x += step) add('floor', x, W.a, [1, 0], [0, 1]);
  add('air', 0, 0, [1, 0], [0, 1]); for (const [L, up] of [[W.up, 1], [null], [W.down, -1]]) {
    if (!L) { const w = W.bar[1] - W.bar[0]; for (const e of w > 0.1 ? [0.35, 0.6, 0.8] : [0.5, 0.7]) add('bar', W.bar[0] + w * e, W.top, [1, -0.2], [0.2, 1]); continue; }
    for (const q of L) {
      if (q.b) { const n = max(1, ceil(abs(q.b[1] - q.a[1]) / (0.06 * k))); for (let i = 0; i <= n; i++) add(q.kind, q.a[0], mix(q.a[1], q.b[1], i / n), [0.06, up], [-up, 0.06], q.kind === 'wall' ? 0.5 : 0.8); }
      else add(q.kind, q.a[0], q.a[1], up > 0 ? [1, 0.7] : [1, -0.8], up > 0 ? [-0.7, 1] : [0.8, 1], q.kind === 'rung' ? 0 : 0.15);
    }
  }
  add('air', 0, 0, [1, 0], [0, 1]); const far = max(...X) + 0.03; for (let x = far; x < o1 + 1.0 * k; x += step) add('desk', x, W.b, [1, 0], [0, 1]); return H;
}
// 前爪暂时没处搭：蜷在胸前
function tucked(P, S, front, h) { const q = socket(P, spine(P, S), front, P.tuck ||= {}), k = P.k, dive = soft(-0.1, -0.7, P.tmp.pitch[3]), f = front ? mix(0.12, 0.25, dive) : 0.04, u = front ? mix(-0.17, -0.13, dive) : -0.2; // 头朝下的时候两只前爪往前够着，准备去接桌面
  return { ...h, x: q.x + (f * q.c - u * q.s) * k, y: q.y + (f * q.s + u * q.c) * k, d: [0.6 * q.c + 0.8 * q.s, 0.6 * q.s - 0.8 * q.c], n: [0.8 * q.c - 0.6 * q.s, 0.8 * q.s + 0.6 * q.c] }; }
// 踩在 h 上，脚踝在哪儿
const ankle = (h, foot, k) => [h.x - h.d[0] * (0.55 * foot + 0.012) * k + h.n[0] * 0.035 * k, h.y - h.d[1] * (0.55 * foot + 0.012) * k + h.n[1] * 0.035 * k];

// 斜着翻的时候，左右脚碰到围栏的先后差一点
const shift = (P, leg) => (P.skew || 0) * (leg % 2 ? 1 : -1) * (leg > 1 ? P.body.shoulder : P.body.hip).x * 1.14 * P.k;
// 一只脚从头到尾换哪几处：一格格往前推，哪儿都够得着、换得最少、姿势最顺的那一串。others 是已经排好的几只，尽量不和它们同时抬着
function steps(P, leg, holds, others, from) {
  const dx0 = shift(P, leg), H = dx0 ? holds.map((h) => (h.kind === 'floor' || h.kind === 'desk' ? h : { ...h, x: h.x + dx0 })) : holds;
  const { k, N, s0 } = P, front = leg > 1, L = front ? P.body.shoulder : P.body.hip, most = (L.upper + L.lower) * k, nh = H.length, cost = new Float32Array(N * nh).fill(1e9), prev = new Int32Array(N * nh).fill(-1), A = H.map((h) => ankle(h, L.foot, k)), side = L.x * 0.14 * k;
  const busy = new Float32Array(N + 1); for (let i = 0; i < N; i++) { let c = 0; for (const o of others) if (o.busy[i]) c += (o.leg > 1) === front ? 2.2 : 0.35; busy[i + 1] = busy[i] + c + (P.quiet.includes(i) ? 80 : 0) + (others.length === 3 && others.every((o) => o.hang[i] || o.busy[i]) ? 7 : 0); } // 别的都没踩着，自己就别抬
  const full = others.length === 3 ? 1 : 0, load = new Float32Array(N); for (let i = 0; i < N; i++) load[i] = others.reduce((s, o) => s + (o.hang[i] || o.busy[i] ? 0 : o.leg > 1 ? 0.55 : 1), 0); // 别的脚这会儿撑住几成：撑不住的时候自己不能也悬着
  const fit = new Float32Array(N * nh), q = {}; for (let i = 0; i < N; i++) {
    socket(P, spine(P, s0 + i * P.ds), front, q); for (let j = 0; j < nh; j++) {
      const rest = P.quiet[front ? 0 : 1] === i && H[j].kind !== 'bar' ? 40 : 0; if (H[j].kind === 'air') { fit[i * nh + j] = rest + (front ? 0.12 + 5 * max(0, 1 - load[i]) * full : 1.3 + 6 * max(0, 1 - load[i])) * (P.ds / (0.1 * k)); continue; } const dx = A[j][0] - q.x, dy = A[j][1] - q.y, d = hypot(dx, dy, side), f = (dx * q.c + dy * q.s) / k, u = (-dx * q.s + dy * q.c) / k; // f 往前多少，u 往下是负的
      fit[i * nh + j] = rest + (d > most * 0.965 || d < most * 0.3 || u > (front ? 0.06 : -0.02) || f < (front ? -0.26 : -0.38) || f > 0.3 ? 1e9 : 0.35 * (((f - 0.02) / 0.22) ** 2 + max(0, d / most - 0.88) * 6 + max(0, 0.45 - d / most) * 4) * (P.ds / (0.1 * k)));
    }
  }
  const start = from; for (let j = 0; j < nh; j++) if (H[j].kind === 'floor') cost[j] = 30 * (abs(H[j].x - start) / k); // 从脚这会儿站着的地方起步
  const gap = (d) => clamp(round((0.13 * k + 0.16 * d) / P.ds), 4, 16);
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < nh; j++) {
    const c = cost[i * nh + j]; if (c > 1e8) continue; const c1 = c + (i < 2 ? 0 : fit[(i + 1) * nh + j]); if (c1 < cost[(i + 1) * nh + j]) { cost[(i + 1) * nh + j] = c1; prev[(i + 1) * nh + j] = i * nh + j; }
    for (let m = j + 1; m < nh; m++) { const d = H[m].kind === 'air' || H[j].kind === 'air' ? 0.3 * k : hypot(H[m].x - H[j].x, H[m].y - H[j].y); if (d < 0.1 * k || d > 1.05 * k) continue; const g = gap(d), e = i + g; if (e >= N || fit[e * nh + m] > 1e8) continue; const v = c + 0.34 + H[m].c + 0.25 * (busy[e] - busy[i]) + 0.5 * max(0, d / k - 0.5) + (e === P.quiet[front ? 0 : 1] && H[m].kind !== 'bar' ? 40 : 0); if (v < cost[e * nh + m]) { cost[e * nh + m] = v; prev[e * nh + m] = i * nh + j; } }
  }
  // 落地站好：和平常站着差不多
  spine(P, P.s1); const end = socket(P, P.tmp, front, q).x + (front ? 0.03 : 0.05) * k + 0.55 * L.foot * k * 0; let at = -1, b = 1e9; for (let j = 0; j < nh; j++) { const c = cost[(N - 1) * nh + j] + (H[j].kind === 'desk' ? 8 * (abs(H[j].x - 0.55 * L.foot * k - end) / k) : 999); if (c < b) { b = c; at = (N - 1) * nh + j; } }
  if (b > 900) { if (globalThis.OVERDBG) { let mi = 0; for (let v = 0; v < N * nh; v++) if (cost[v] < 1e8) mi = floor(v / nh); const js = []; for (let j = 0; j < nh; j++) if (cost[mi * nh + j] < 1e8) js.push(H[j].kind + H[j].x.toFixed(2) + ',' + H[j].y.toFixed(2)); console.log('leg', leg, 'reached', mi, '/', N, js.join(' '), JSON.stringify(spine(P, s0 + mi * P.ds)), 'b', b); } return null; } const R = [], out = new Uint8Array(N); for (let v = at; v >= 0; v = prev[v]) { const i = floor(v / nh), j = v % nh, last = R[0]; if (last && last.h === H[j]) last.i0 = i; else { if (last) for (let n = i; n < last.i0; n++) out[n] = 1; R.unshift({ h: H[j], i0: i, i1: i }); } }
  const hang = new Uint8Array(N); for (const q of R) if (q.h.kind === 'air') for (let i = q.i0; i <= q.i1; i++) hang[i] = 1; return { leg, L: R, busy: out, hang, cost: b };
}

// 两只前爪（或两只后脚）一起搭在上沿最顺的是哪一格
function rests(P, H, pair) {
  const { k, N } = P, q = {}, front = pair[0] > 1, L = front ? P.body.shoulder : P.body.hip, most = (L.upper + L.lower) * k; let at = -1, b = 1e8;
  for (let i = 1; i < N - 1; i++) {
    socket(P, spine(P, P.s0 + i * P.ds), front, q); let c = 0; for (const leg of pair) { const sx = shift(P, leg); let e = 1e9; for (const h of H) if (h.kind === 'bar') { const A = ankle({ ...h, x: h.x + sx }, L.foot, k), dx = A[0] - q.x, dy = A[1] - q.y, d = hypot(dx, dy, L.x * 0.14 * k), f = (dx * q.c + dy * q.s) / k, u = (-dx * q.s + dy * q.c) / k; if (d < most * 0.95 && d > most * 0.32 && u < (front ? 0.04 : -0.04) && f > (front ? -0.22 : -0.34) && f < 0.28) e = min(e, ((f - 0.06) / 0.22) ** 2 + max(0, d / most - 0.88) * 6 + max(0, 0.45 - d / most) * 4); } c += e; }
    if (c < b) { b = c; at = i; }
  } return at;
}
// 从 o0 走到 o1（身子中点）。feet：四只脚这会儿在哪儿。要算一会儿，所以一只脚一只脚地算，排完一只歇一帧
export function* planning(pet, F, desk, back, o0, o1, feet, skew = 0) {
  const body = pet.body, k = pet.scale, W = sideOf(F, desk, back), J = body.joints, half = (J[2] - J[0]) * k, C = curve(W, k, body, o0 - half, o1 - half), P = { k, body, skew, J, W, C, lead: 0.5, s0: 0, s1: C.len, ds: DS * k, tmp: { J: [], pitch: [0, 0, 0, 0], head: 0 } };
  P.N = ceil((P.s1 - P.s0) / P.ds) + 1; P.ds = (P.s1 - P.s0) / (P.N - 1); const H = holds(W, k, o0, o1); P.H = H; P.legs = [null, null, null, null]; P.quiet = [rests(P, H, [2, 3]), rests(P, H, [0, 1])]; // quiet：要停一停的两格，趴在上沿往外看、翻上来站稳，这时候谁也别抬脚
 
  for (const leg of [2, 3, 0, 1, 2, 3, 0, 1, 2, 3]) { yield; P.legs[leg] = null; const q = steps(P, leg, H, P.legs.filter(Boolean), feet[leg]); if (!q) return null; P.legs[leg] = q; }
  // 哪几格四只脚都踩着：要停只停在这些地方
  const still = (i, n) => P.legs.reduce((s, l) => s + l.busy[i], 0) <= n, kind = (leg, i) => P.legs[leg].L.find((q) => i >= q.i0 && i <= q.i1)?.h.kind, find = (a, b) => { // 两只都搭在上沿最好；不然一只搭着、另一只也撑着；再不然一只搭着；实在没有就提着一只后脚
    for (const most of [0, 1]) for (const ok of [(p, q) => p === 'bar' && q === 'bar', (p, q) => p !== 'air' && q !== 'air', () => true]) { const L = []; for (let i = 1; i < P.N - 1; i++) { const p = kind(a, i), q = kind(b, i); if (still(i, most) && (p === 'bar' || q === 'bar') && ok(p, q)) L.push(i); } if (L.length) return L; } return []; };
  const L = find(2, 3), U = find(0, 1); P.look = L.includes(P.quiet[0]) ? P.quiet[0] : L[min(L.length - 1, 1)] ?? -1; const mid = (P.N * 0.5) | 0; P.top = U.filter((i) => i > P.look + 8).sort((p, q) => abs(p - mid) - abs(q - mid))[0] ?? -1; return P;
}
export function planOver(...a) { const g = planning(...a); for (;;) { const q = g.next(); if (q.done) return q.value; } }
// 一只脚走到 S 时在哪儿。踩着就是那一处；换的时候贴着围栏外头绕过去，不从横木里穿
function footAt(P, leg, S, out) {
  const { L } = P.legs[leg], i = (S - P.s0) / P.ds; let n = 0; while (n < L.length - 1 && L[n + 1].i0 <= i) n++; const live = (q) => (q?.h.kind === 'air' ? { ...q, h: tucked(P, S, leg > 1, q.h) } : q), a = live(L[n]), b = live(L[n + 1]); if (!b || i <= a.i1) return Object.assign(out, { x: a.h.x, y: a.h.y, d: a.h.d, n: a.h.n, up: 0, a, b: null });
  const t = clamp((i - a.i1) / (b.i0 - a.i1), 0, 1), e = ease(t), k = P.k, Q = path(P, a.h, b.h, leg), l = Q.D[Q.D.length - 1] * e; let m = 1; while (m < Q.D.length - 1 && Q.D[m] < l) m++; const q = (l - Q.D[m - 1]) / (Q.D[m] - Q.D[m - 1] || 1), A = Q.L[m - 1], B = Q.L[m], h = (0.035 + 0.05 * min(1, Q.D[Q.D.length - 1] / (0.4 * k))) * k * sin(PI * t), N = [mix(a.h.n[0], b.h.n[0], e), mix(a.h.n[1], b.h.n[1], e)], ln = hypot(...N) || 1, D = [mix(a.h.d[0], b.h.d[0], e), mix(a.h.d[1], b.h.d[1], e)], ld = hypot(...D) || 1;
  return Object.assign(out, { x: mix(A[0], B[0], q) + (N[0] / ln) * h, y: mix(A[1], B[1], q) + (N[1] / ln) * h, d: [D[0] / ld, D[1] / ld], n: [N[0] / ln, N[1] / ln], up: sin(PI * t), a, b, t });
}
// 两处之间绷紧一根线，绕过围栏的角
function path(P, a, b, leg) {
  if (a.kind === 'air' || b.kind === 'air') return { L: [[a.x, a.y], [b.x, b.y]], D: [0, hypot(b.x - a.x, b.y - a.y)] }; const memo = (P.memo ||= new Map()), id = (a.i * 999 + b.i) * 4 + leg, sx = shift(P, leg); let r = memo.get(id); if (r) return r; const e = 0.02 * P.k, C = []; for (const [p, q, , y] of P.W.solid) for (const x of [p - e + sx, q + e + sx]) if (x > min(a.x, b.x) && x < max(a.x, b.x)) C.push([x, y + e]);
  C.sort((p, q) => p[0] - q[0]); const L = [[a.x, a.y]]; for (const p of [...C, [b.x, b.y]]) { while (L.length > 1) { const [x0, y0] = L[L.length - 2], [x1, y1] = L[L.length - 1]; if ((x1 - x0) * (p[1] - y0) - (y1 - y0) * (p[0] - x0) >= 0) L.pop(); else break; } L.push(p); }
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); r = { L, D }; memo.set(id, r); return r;
}

// 尾巴拖过围栏：横着在 o 这儿，最低能垂到多高
export function brow(F, o, r) {
  const [a, b] = [min(...F.solid.map((q) => q[0])), max(...F.solid.map((q) => q[1]))], L = F.ladder; if (o > a - r && o < b + r) return F.top + r; if (o <= a - r) return r;
  const g = 0.055 + r; return L && o < L.lean[2] + g ? min(F.top + r, L.lean[1] - ((o - g - L.lean[0]) / (L.lean[2] - L.lean[0])) * (L.lean[1] - L.lean[3])) : -9; // 梯子是斜着的，离横档要横着留出一点
}
// 尾巴一节一节是直的：前一节 (o0, y0) 在这头、这一节 (o, y) 在那头，中间别从横木的角上切过去。返回这一节该多高
export function drape(F, o0, y0, o, y, r) {
  for (const c of [min(...F.solid.map((q) => q[0])) - r * 0.5, max(...F.solid.map((q) => q[1])) + r * 0.5]) { const t = (c - o0) / (o - o0 || 1e-9); if (t <= 0.06 || t > 1) continue; const low = F.top + r - (y0 + (y - y0) * t); if (low > 0) y += min(low / t, 0.22); } return y;
}

const V = new Vector3();
export const overing = {
  // 挡着 land 这一块的都请到旁边去；返回还有谁在
  shoo(land) { const L = this.home.pets.filter((o) => o !== this && o.stands(0) && o.circles().some((c) => hypot(c.x - land.x, c.z - land.z) < c.r + this.r + 0.05)); for (const o of L) o.giveWay({ out: true, land }); return L.length; },
  // clear：落脚的地方空着吗，有谁在就在上头等一等
  // 站在围栏跟前、正对着它，翻过去，身子中点落在离它 to 的地方。w = { x, z, h, skew }：围栏边上一点和往外的方向，skew 斜着翻的话偏多少，左右脚照着错开；back 从外往里；desk 外头脚底下多高
  *crossRail(w, F, to, back, { bold, look, clear, desk = this.home.car?.y ?? -0.5 } = {}) {
    const { k, rig, action: a } = this, sgn = back ? -1 : 1, n = { x: sin(w.h) * sgn, z: cos(w.h) * sgn }, o = (p) => (p.x - w.x) * n.x + (p.z - w.z) * n.z, lat = (p) => (p.x - w.x) * n.z - (p.z - w.z) * n.x, h = back ? w.h + PI : w.h;
    const foot = (i) => (i > 1 ? this.pet.body.shoulder : this.pet.body.hip).foot, P = yield* planning(this.pet, F, desk, back, o(this.c), to, rig.feet.map((f, i) => o(f.at) + 0.55 * foot(i) * k), w.skew); if (!P) return false;
    const s0 = lat(this.c), at0 = rig.feet.map((f) => lat(f.at)), base = this.c.y, land = back ? this.y0 : desk, tempo = (this.pet.tempo || 1) ** 0.6 * (bold ? 1.15 : 1), h0 = this.h; let S = P.s0, v = 0;
    this.settleAt = back ? { x: w.x + n.x * to, z: w.z + n.z * to, r: this.r } : { x: this.c.x, z: this.c.z, r: this.r }; // 窝里这一小块先占着，别的绕开走
    const X = (this.scaling = { P, w, n, S, back, F, feet: [0, 1, 2, 3].map(() => ({})), sway: 0, at: (x, y, l, out) => out.set(w.x + n.x * x + n.z * l, y, w.z + n.z * x - n.x * l) }); this.busy = true; this.halt(); this.bend = this.bendTo = this.pitch = this.pitchTo = 0; this.blend = 1;
    const q = (X.goal = { yaw: [0, 0, 0, 0], pitch: [0, 0, 0, 0], hip: 1, head: 0, hands: 'ground' });
    // 每帧：身子、手脚都照 S 摆好
    const pose = (dt) => {
      if (this.settleAt && (X.ask = (X.ask ?? 0) - dt) < 0) { X.ask = 1.3; this.shoo(this.settleAt); } // 谁凑过来了，请它让开一点
      X.S = S; const p = spine(P, S), t = clamp((S - P.s0) / (0.35 * k), 0, 1); this.h = h0 + wrap(h - h0) * ease(t); const lead = (this.mid - this.J[0]) * k; X.at(p.J[0][0], 0, s0, V); this.c.set(V.x + sin(this.h) * lead, p.J[0][1] - this.pet.body.spineY * k, V.z + cos(this.h) * lead);
      let sway = 0; for (let i = 0; i < 4; i++) { const f = footAt(P, i, S, X.feet[i]); if (f.up > 0) sway += (i % 2 ? -1 : 1) * f.up * (i > 1 ? 0.6 : 1); } X.sway += (sway - X.sway) * (1 - exp(-dt * 9)); const on = 1 - soft(P.s1 - 0.4 * k, P.s1, S);
      q.head = p.head + (X.peek || 0); for (let i = 0; i < 4; i++) { q.pitch[i] = p.pitch[i]; q.yaw[i] = [0, 0.07, 0.05, -0.06][i] * X.sway * on; } a.plump = p.puff; a.bank = 0.05 * X.sway * on; a.steep = 1.28; a.poise = 0; rig.goal = q; rig.goalName = 'over'; rig.poseSpeed = 26; rig.mirror = 1; rig.pose.hip = 1; for (let i = 0; i < 4; i++) rig.pose.pitch[i] = p.pitch[i];
    };
    a.place = (leg, f) => { const p = X.feet[leg], b = leg > 1 ? this.pet.body.shoulder : this.pet.body.hip, l = s0 + (leg % 2 ? 1 : -1) * b.x * 1.14 * k, first = P.legs[leg].L[0], e = p.a.h !== first.h ? 1 : p.b ? ease(p.t) : 0, on = (h) => +(leg > 1 && h.kind === 'bar'), t = p.b ? ease(p.t) : 0, low = 0.021 * k * (on(p.a.h) * (1 - t) + (p.b ? on(p.b.h) * t : 0)); // 头一步之前脚原来踩在哪儿就在哪儿。low：指头往下搭着的时候手腕会翘起来，前爪往下落这么多，掌心才真的挨着上沿
      X.at(p.x - p.d[0] * 0.55 * b.foot * k, p.y - p.d[1] * 0.55 * b.foot * k - 0.012 * k - low, mix(at0[leg], l, e), f.at); f.at.x += n.x * p.n[0] * 0.012 * k; f.at.z += n.z * p.n[0] * 0.012 * k; f.at.y += p.n[1] * 0.012 * k; f.t = 1; f.swinging = false; f.yaw = this.h; return p.b ? 1 : 2; };
    a.sole = (leg, fwd, up) => { const p = X.feet[leg]; fwd.set(n.x * p.d[0], p.d[1], n.z * p.d[0]); up.set(n.x * p.n[0], p.n[1], n.z * p.n[0]).addScaledVector(fwd, -(p.n[0] * p.d[0] + p.n[1] * p.d[1])).normalize(); };
    pose(0); const hold = function* (T, each) { for (let t = 0; t < T;) { const dt = yield; t += dt; each?.(t, dt); pose(dt); } }, goal = (i) => P.s0 + i * P.ds, airy = (i) => P.legs.every((l) => l.busy[i] || l.hang[i]);
    const go = function* (end) { // 走到 end：抬脚的时候别太快，快到了慢慢收
      while (S < end - 1e-4) {
        const dt = yield, i = clamp(floor((S - P.s0) / P.ds), 0, P.N - 1), p = P.tmp, up = p.pitch[1]; let m = (up > 0.35 ? 0.78 : up < -0.35 ? 0.95 : 1.05) * k * tempo; for (const l of P.legs) if (l.busy[i]) { const f = l.L.find((q, j) => l.L[j + 1] && q.i1 <= i && l.L[j + 1].i0 > i), g = l.L[l.L.indexOf(f) + 1]; m = min(m, ((g.i0 - f.i1) * P.ds) / (0.17 / min(1.25, tempo))); }
        const loose = airy(i) || airy(min(P.N - 1, i + 2)); if (loose) m = 2 * k; // 小个子够不着的那一截：蹬一下就扒住，不慢慢飘上去
        m = min(m, 0.12 * k + (end - S) * 5); v += (m - v) * min(1, dt * (loose ? 18 : 7)); S = min(end, S + v * dt); pose(dt);
      } v *= 0.3;
    };
    try {
      if (P.look >= 0) { yield* go(goal(P.look)); const T = look ?? (bold ? 0.45 : 1.1); this.action.sniff = 1; yield* hold(T, (t) => { X.peek = 0.12 * sin(min(1, t / T) * PI); rig.lookYaw = 0.5 * sin(min(1, t / T) * TAU); }); X.peek = rig.lookYaw = 0; this.action.sniff = undefined; }
      if (P.top > P.look) { yield* go(goal(P.top)); this.say('place', 0.1); yield* hold(bold ? 0.12 : 0.32); if (clear) { const was = this.status; for (let t = 0; t < 12 && !clear(t);) { this.status = '趴在围栏上，等下面让一让'; const dt = yield; t += dt; pose(dt); } this.status = was; } if (!back) this.settleAt = null; }
      yield* go(P.s1); this.c.y = land; return true;
    } finally { a.place = a.sole = null; a.plump = a.bank = a.steep = 0; this.scaling = this.settleAt = null; rig.setPose('stand', 9); if (abs(this.c.y - land) > 0.02) this.c.y = base; }
  },
};
