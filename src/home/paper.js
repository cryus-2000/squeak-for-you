// 纸巾条怎么放都不穿进别的东西里。三种时候：铺在窝里（Nest 用 pieceOf）、散在地上（lay / tend）、叼在嘴里（dangle）。
// 面有多高都是往家具真实的三角面上量出来的（shape.js），不是估的；位置定下来就不再算，只有正在动的那条才重画。
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { depth } from './body.js';
import { floorHeight } from './room.js';
import { cast, shapeOf } from './shape.js';

const { sin, cos, min, max, abs, hypot, PI, floor, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), dice = (n) => { const q = sin(n * 127.1 + 11.7) * 43758.5453; return q - floor(q); };
// 一条是 nu 段长、nv 段宽的网格，点按 [宽][长] 排
export function grid(nu, nv, many = 1) {
  const W = nu + 1, per = W * (nv + 1), idx = []; for (let k = 0; k < many; k++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k * per + j * W + i; idx.push(a, a + W, a + 1, a + W, a + W + 1, a + 1); }
  const g = new BufferGeometry(); g.setIndex(idx); for (const n of ['position', 'normal']) g.setAttribute(n, new Float32BufferAttribute(new Float32Array(per * many * 3), 3)); return g;
}
export function shade(P, N, nu, nv, k = 0) { // 照着网格算法线，from 第 k 条
  const W = nu + 1, o = k * W * (nv + 1);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const q = (o + j * W + i) * 3, a = (o + j * W + max(0, i - 1)) * 3, b = (o + j * W + min(nu, i + 1)) * 3, c = (o + max(0, j - 1) * W + i) * 3, d = (o + min(nv, j + 1) * W + i) * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2], x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = hypot(x, y, z) || 1;
    N[q] = x / l; N[q + 1] = y / l; N[q + 2] = z / l;
  }
}
// 纸有点硬：低处架着过去，不会一折一折地贴进缝里
const bridge = (y, W, rows, slack, n = 10) => { for (let t = 0; t < n; t++) for (let j = 0; j < rows; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i, m = (y[q - 1] + y[q + 1]) / 2 - slack; if (m > y[q]) y[q] = m; } };

// —— 铺在窝里 ——  坐标是家具自己的。cap 从多高往下量（在屋顶底下），fur 绒毛有多长，walls 四面有墙
export const NU = 12, NV = 2, PIECE = (NU + 1) * (NV + 1);
const KIND = { house: { cap: 0.62, fur: 0, walls: true }, bed: { cap: 1.4, fur: 0.03 }, pocket: { cap: 0.55, fur: 0.008, walls: true }, mushroom: { cap: 0.7, fur: 0, walls: true }, teapot: { cap: 0.7, fur: 0, walls: true } };
const CELL = 0.05, SIDE = 84, made = new Map();
class Heap { // 一种窝、一种款式算一回，以后都照着摆
  constructor(f, solo, pose, keep) { Object.assign(this, { S: shapeOf(f), K: KIND[f.key], pose, keep, L: [] }); this.pad = new Float32Array(SIDE * SIDE); } // pad：每一格上已经摞了多厚
  top(x, z) { const { cap, fur } = this.K, d = cap + 0.05, h = cast(this.S, x, cap, z, 0, -d, 0); return h ? max(0.02, cap - h.t * d) + fur : 0.02; }
  thick(x, z) { const a = clamp(x / CELL + SIDE / 2, 0, SIDE - 1.001), b = clamp(z / CELL + SIDE / 2, 0, SIDE - 1.001), i = a | 0, j = b | 0, P = this.pad, q = j * SIDE + i; return max(P[q], P[q + 1], P[q + SIDE], P[q + SIDE + 1]); }
  clear(a, b) { return !cast(this.S, a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  // 从中间往两头顺着面量过去：坡上走得慢，纸才不会被拉长
  spread(x, z, ry, s, bend) {
    const W = NU + 1, X = new Float32Array(PIECE), Z = new Float32Array(PIECE), dx = cos(ry), dz = -sin(ry), ds = (0.733 * s) / NU, mid = NU / 2, at = new Float32Array(W);
    for (const e of [-1, 1]) for (let i = 1, u = 0, h = this.top(x, z); i <= mid; i++) { const h1 = this.top(x + dx * (u + e * ds), z + dz * (u + e * ds)), k = max(0.35, ds / hypot(ds, h1 - h)); u += e * ds * k; h = this.top(x + dx * u, z + dz * u); at[mid + e * i] = u; }
    for (let i = 0; i < W; i++) { const u = (i - mid) / mid, w = 0.1 * s * (1 + 0.22 * sin(u * 5 + bend)), o = 0.035 * s * sin(u * 2.4 + bend), cx = x + dx * at[i] - dz * o, cz = z + dz * at[i] + dx * o, h = this.top(cx, cz), k = [-1, 1].map((e) => max(0.4, w / hypot(w, this.top(cx - dz * w * e, cz + dx * w * e) - h))); for (let j = 0; j <= NV; j++) { const v = (j / NV) * 2 - 1, q = j * W + i, l = v * w * (v < 0 ? k[0] : k[1]); X[q] = cx - dz * l; Z[q] = cz + dx * l; } }
    return [X, Z];
  }
  // 这么放行不行：碰墙、压着存粮的都不行；底下疙疙瘩瘩的（花、耳朵、纽扣）尽量不选
  rate(x, z, ry, s, bend, home) {
    const W = NU + 1, [X, Z] = this.spread(x, z, ry, s, bend), H = Float32Array.from(X, (_, q) => this.top(X[q], Z[q])), K = this.keep; let bad = 0;
    for (let j = 0; j <= NV; j++) for (let i = 1; i < NU; i++) { const q = j * W + i; bad = max(bad, abs(H[q - 1] + H[q + 1] - 2 * H[q])); }
    if (this.K.walls) {
      const c = NU / 2 + W, y = H[c] + 0.05, C = [X[c], y, Z[c]]; if (H[c] > 0.2 || !this.clear(home, C)) bad += 9; for (const q of [0, NU, c - NU / 2, c + NU / 2, NV * W, NV * W + NU]) if (H[q] > 0.2 || !this.clear(C, [X[q], max(y, H[q] + 0.05), Z[q]])) bad += 1;
      // 离墙留一点空，边上卷起来也不碰
      const l = 0.045; for (const q of [0, NU, NV * W, NV * W + NU]) { const ex = X[q] - X[c], ez = Z[q] - Z[c], d = hypot(ex, ez) || 1, p = [X[q], H[q] + 0.06, Z[q]]; if (!this.clear(p, [p[0] + (ex / d) * l, p[1], p[2] + (ez / d) * l])) bad += 0.5; }
    }
    if (K && z < 0.4) for (const q of [W, NU / 2 + W, NU + W]) if (hypot(X[q] - K[0], Z[q] - K[1]) < K[2] * 0.8) bad += 1;
    return { X, Z, H, bad };
  }
  piece(i) {
    while (this.L.length <= i) this.L.push(this.make(this.L.length)); return this.L[i];
  }
  make(i) {
    const P = this.pose(i), W = NU + 1; if (P.over) return this.sill(P, i);
    const { x, z, ry, s, heap = 0, home = [0, 0.35, 0.1] } = P, bend = dice(i + 61) * 6; let best = null;
    for (let n = 0; n < 18; n++) { // 先照想好的放；不合适就在旁边试，越试越往里收
      const r = n ? 0.03 * n : 0, a = n * 2.4 + i, k = P.slip ? 1 : 1 - 0.022 * n, x1 = P.slip ? x : x * k + r * cos(a) * 0.5, z1 = P.slip ? z : home[2] + (z - home[2]) * k + r * sin(a) * 0.5, turn = P.slip ? P.slip * (n % 2 ? -1 : 1) * n * 0.5 : 0, c = cos(turn), t = sin(turn);
      const q = this.rate(x1 * c - z1 * t, z1 * c + x1 * t, ry - turn + (n > 5 ? n * 1.1 : 0) * (P.slip ? 0.25 : 1), s * (n > 11 ? 0.82 : 1), bend, home); q.bad += n * 0.0012; if (!best || q.bad < best.bad) best = q; if (q.bad < 0.012) break;
    }
    const { X, Z, H } = best, y = new Float32Array(PIECE), out = new Float32Array(PIECE * 3); let low = 9;
    for (let q = 0; q < PIECE; q++) { const t = this.thick(X[q], Z[q]); low = min(low, t); y[q] = max(H[q] + (P.lift ? P.lift(X[q], Z[q]) * heap : 0), H[q] + t) + 0.008; }
    // 两点中间有鼓起来的也要盖过去（缝线、小花）
    for (let j = 0; j <= NV; j++) for (let k = 0; k < NU; k++) for (const [a, b] of j < NV ? [[j * W + k, j * W + k + 1], [j * W + k, j * W + k + W], [j * W + k, j * W + k + W + 1]] : [[j * W + k, j * W + k + 1]]) { const h = this.top((X[a] + X[b]) / 2, (Z[a] + Z[b]) / 2) + 0.006 - (y[a] + y[b]) / 2; if (h > 0) { y[a] += h; y[b] += h; } }
    bridge(y, W, NV + 1, 0.004, 16); for (let i1 = 0; i1 < W; i1++) y[W + i1] = max(y[W + i1], (y[i1] + y[2 * W + i1]) / 2 - 0.004);
    const soft = clamp(1 - low / 0.12, 0.25, 1); // 底下摞得厚了就压平一点
    for (let j = 0; j <= NV; j++) for (let k = 0; k < W; k++) { const q = j * W + k, u = (k / NU) * 2 - 1, v = (j / NV) * 2 - 1; y[q] += s * soft * (0.05 * (0.35 + 0.65 * dice(i + (u < 0 ? 3 : 5))) * abs(u) ** 2.6 + 0.012 * (1 + sin(u * 4 + bend)) + 0.007 * (1 + sin(v * 1.7 + u * 3 + bend))); out[q * 3] = X[q]; out[q * 3 + 1] = y[q]; out[q * 3 + 2] = Z[q]; }
    // 记下这儿又厚了多少，后面的摞在上头
    for (let j = 0; j < NV * 3; j++) for (let k = 0; k < NU * 3; k++) { const a = (k + 0.5) / 3, b = (j + 0.5) / 3, m = a | 0, n = b | 0, p = a - m, r = b - n, q = n * W + m, at = (A) => (A[q] * (1 - p) + A[q + 1] * p) * (1 - r) + (A[q + W] * (1 - p) + A[q + W + 1] * p) * r, gx = Math.round(at(X) / CELL + SIDE / 2), gz = Math.round(at(Z) / CELL + SIDE / 2); if (gx < 0 || gz < 0 || gx >= SIDE || gz >= SIDE) continue; const e = at(y) - at(H) + 0.004, c = gz * SIDE + gx; if (e > this.pad[c]) this.pad[c] = e; }
    return out;
  }
  // 窗台上搭着的：中间跨过窗沿，两头挨着墙垂下去。x0 里面那头的墙，x1 外面的
  sill({ over: e, z, n, s }, i) {
    const out = new Float32Array(PIECE * 3), W = NU + 1, L = 0.733 * s, top = 0.765 + 0.011 * n, a = 1.585 - 0.012 * n, b = 1.752 + 0.012 * n, flat = b - a, side = (L - flat) * (0.35 + 0.3 * dice(i + 9)), wave = dice(i) * 6;
    for (let k = 0; k < W; k++) { const u = (k / NU) * L, over = u - side - flat, x = u < side ? a : over > 0 ? b : a + u - side, d = u < side ? side - u : max(0, over), y = top - d + (d ? 0 : 0.012 * sin(((u - side) / flat) * PI)), out1 = 0.03 * (d / 0.3) ** 2 + (d ? 0.006 * (1 + sin(d * 22 + wave)) : 0); for (let j = 0; j <= NV; j++) { const q = (j * W + k) * 3, w = z + e * ((j / NV) * 2 - 1) * 0.1 * s * (1 + 0.12 * sin(u * 14 + wave)); out[q] = e * (x + (u < side ? -out1 : out1)); out[q + 1] = y + 0.25 - sqrt(max(0, 0.0625 - w * w)); /* 窗洞是圆的，两边高一点 */ out[q + 2] = w; } }
    return out;
  }
}
export function heapOf(f, solo, pose, keep) { const id = `${f.key}/${f.wears ?? f.s ?? ''}/${+solo}`; let h = made.get(id); if (!h) made.set(id, (h = new Heap(f, solo, pose, keep))); return h; }

// —— 散在地上 ——
const LEN = 0.75, WIDE = 0.13, SEG = 14;
// 垫料的碎料立着有多高：纸条搁在碎料尖上
const FLUFF = { paper: 0.042, aspen: 0.036, hemp: 0.034, birch: 0.075, chamomile: 0.055 };
const nearby = (H, f, x, z, m = 0.1) => { const a = H.footprint(f); return abs(x - f.x) < a.w + m && abs(z - f.z) < a.d + m; };
// 这一点的地面有多高（世界坐标），连同铺着的小地毯。hard：碰上别的家具就返回 null。sink：小颗的东西陷在碎料里，不像纸那样架在碎料尖上
export function ground(H, x, z, lv = 0, hard = false, sink = false) {
  const F = H.plan.floors?.[lv], u = H.unit, base = H.yOf(lv); let y;
  if (lv) y = F.soft ? F.soft(x, z) + 0.02 : base + H.soil(x, z, lv) + 0.014;
  else { const foot = H.footing(0, x, z), e = H.earth(x, z); y = sink && foot === 'bed' ? max(e + 0.008, base + H.soil(x, z, 0) + 0.014) : foot === 'bed' ? max(floorHeight(x, z) - 0.03 + (FLUFF[H.room?.litter?.kind] || 0.042) * (0.5 + 0.5 * u), base + H.soil(x, z, 0) + 0.014 /* 楼梯口的门垫 */) : H.room?.bare?.(x, z) ? e + (sink ? 0.014 : 0.036) : foot === 'cloth' ? base + H.soil(x, z, 0) + 0.014 : e + 0.014; }
  for (const f of H.on(lv)) if ((hard || f.key === 'rug') && f.group?.children?.length && nearby(H, f, x, z)) { const [a, b] = H.local(f, x, z), h = cast(shapeOf(f), a, 0.4, b, 0, -0.42, 0), t = h && 0.4 - 0.42 * h.t; if (!h) continue; if (f.key === 'rug') y = max(y, base + t * u + 0.012); else if (t > 0.01) return null; }
  return y;
}
const row = (t) => (t.k = t.mesh.scale.x), bendOf = (t, x) => t.b * sin(x * 5 + t.w); // 本来就有点弯
const spot = (t, i, v) => { const x = (i / SEG - 0.5) * LEN, z = v * WIDE * 0.5 + bendOf(t, x), k = t.k, c = cos(t.a), s = sin(t.a); return [t.x + (x * c + z * s) * k, t.z + (-x * s + z * c) * k]; };
// 已经躺着的 o 在这一点有多高
function topOf(o, x, z) {
  const c = cos(o.a), s = sin(o.a), dx = (x - o.x) / o.k, dz = (z - o.z) / o.k, lx = dx * c - dz * s, lz = dx * s + dz * c, i = (lx / LEN + 0.5) * SEG; if (i < -0.9 || i > SEG + 0.9 || abs(lz - bendOf(o, lx)) > WIDE * 0.5 + 0.045) return -9; // 边上多让一点，不然从它边上折下去就切着它
  const a = clamp(floor(i), 0, SEG - 1), t = clamp(i - a), W = SEG + 1, Y = (q) => max(o.flat[q] + o.curl[q], o.flat[q + W] + o.curl[q + W]); return Y(a) * (1 - t) + Y(a + 1) * t;
}
const ramp = (H, x, z, lv) => { const y = H.yOf(lv), h = cast(H.shell(), x, y + 0.4, z, 0, -0.33, 0); return !!h; }; // 坡道脚、栏杆底座
function fits(H, t) { // 整条底下都要空着，离边、离家具都留一点
  const nav = H.navs[t.lv || 0], foot = !t.lv && H.room?.house?.ground?.foot; let worst = 9; for (let i = 0; i <= SEG; i += 2) for (const v of [-1, 1]) { const [x, z] = spot(t, i, v), c = nav.clearance(x, z); worst = min(worst, c - 0.07); if (worst < -0.3) return worst; }
  if (worst > 0) for (let i = 0; i <= SEG; i++) for (const v of [-1, 0, 1]) { const [x, z] = spot(t, i, v); if (ground(H, x, z, t.lv, true) === null || (!H.flat && ramp(H, x, z, t.lv)) || (foot && foot(x, z))) return -0.05; } return worst;
}
// 给一条找个躺得平的地方：先转一转，再往旁边挪一点。实在挤就缩成短短一截
export function lay(H, t) {
  const s = t.mesh.userData.strip || { a: 0, b: 0 }; t.w = s.a; t.b = s.b; t.a ??= t.mesh.rotation.y; row(t); const x0 = t.x, z0 = t.z, a0 = t.a, k0 = t.k; let best = null;
  search: for (const k of [1, 0.75, 0.5]) for (const r of [0, 0.12, 0.25, 0.4, 0.6, 0.85]) for (let q = 0; q < (r ? 8 : 1); q++) for (let n = 0; n < 8; n++) {
    t.x = x0 + r * cos(q * PI / 4 + a0); t.z = z0 + r * sin(q * PI / 4 + a0); t.a = a0 + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * (PI / 8); t.k = k0 * k; const w = fits(H, t); if (!best || w > best[0]) best = [w, t.x, t.z, t.a, t.k]; if (w > 0) break search;
  }
  [, t.x, t.z, t.a, t.k] = best; t.mesh.scale.setScalar(t.k); t.mesh.rotation.y = t.a; settle(H, H.papers.indexOf(t));
}
// 世界里有一点 (x, h, z) 在纸条底下：把压着它的那一格抬到它上头。X、Z 从纸条中心算起
function over(t, y, X, h, Z) {
  const c = cos(t.a), s = sin(t.a), W = SEG + 1, dx = X / t.k, dz = Z / t.k, lx = dx * c - dz * s, i = (lx / LEN + 0.5) * SEG; if (i < -0.2 || i > SEG + 0.2) return;
  const v = (dx * s + dz * c - bendOf(t, lx)) / WIDE + 0.5; if (v < -0.1 || v > 1.1) return; const a = clamp(floor(i), 0, SEG - 1), e = clamp(i - a), w = clamp(v), d = h - (y[a] * (1 - e) + y[a + 1] * e) * (1 - w) - (y[a + W] * (1 - e) + y[a + W + 1] * e) * w; if (d > 0) { y[a] += d; y[a + 1] += d; y[a + W] += d; y[a + W + 1] += d; }
}
// 垫料里有几撮立得特别高：纸条底下真有哪几片，就从它们尖上架过去
function flakes(H, t, y) {
  const S = !t.lv && H.room?.shavings, L = H.room?.litter; if (!S?.visible || !L?.shown) return; const G = S.geometry.attributes.position, A = S.instanceMatrix.array, far = 0.5 * t.k + 0.25;
  for (let n = 0; n < S.count; n++) {
    const o = n * 16, x0 = A[o + 12], z0 = A[o + 14], X = x0 - t.x, Z = z0 - t.z; if (abs(X) > far || abs(Z) > far || !A[o + 5] || H.footing(0, x0, z0) !== 'bed') continue; const k = 1.12 * L.shown(x0, z0); if (k < 0.05) continue;
    for (let g = 0; g < G.count; g++) { const x = G.getX(g) * k, h = G.getY(g) * k, z = G.getZ(g) * k; over(t, y, X + A[o] * x + A[o + 4] * h + A[o + 8] * z, A[o + 13] + A[o + 1] * x + A[o + 5] * h + A[o + 9] * z + 0.006, Z + A[o + 2] * x + A[o + 6] * h + A[o + 10] * z); }
  }
}
const beneath = (t, o, y) => { const W = SEG + 1; for (let i = 0; i <= SEG; i += 0.5) for (const v of [-1, 0, 1]) { const [x, z] = spot(o, i, v), q = i | 0, r = Math.ceil(i), a = (o.flat[q] + o.curl[q] + o.flat[r] + o.curl[r]) / 2, b = (o.flat[q + W] + o.curl[q + W] + o.flat[r + W] + o.curl[r + W]) / 2; over(t, y, x - t.x, (v < 0 ? a : v ? b : (a + b) / 2) + 0.016, z - t.z); } }; // 底下那条的边角
// 从底下那条起，一条条照着地面和下面的几条量好
export function settle(H, from = 0) {
  const W = SEG + 1, n = W * 2; H.papers.forEach((t, m) => {
    if (m < from || t.k === undefined) return; t.flat ||= new Float32Array(n); t.low ||= new Float32Array(n); t.curl ||= new Float32Array(n); t.press ||= new Float32Array(n); const under = H.papers.slice(0, m).filter((o) => o.flat && (o.lv || 0) === (t.lv || 0) && hypot(o.x - t.x, o.z - t.z) < 0.9), y = t.flat, base = H.yOf(t.lv);
    const at = (i, v) => { const [x, z] = spot(t, clamp(i, 0, SEG), v); let h = ground(H, x, z, t.lv); for (const o of under) h = max(h, topOf(o, x, z) + 0.008); return h; };
    for (let j = 0; j < 2; j++) for (let i = 0; i < W; i++) { const v = j * 2 - 1, e = j * W + i, x = (i / SEG - 0.5) * LEN, u = abs(i / SEG - 0.5) * 2; y[e] = max(at(i, v), at(i, v * 0.4), at(i - 0.5, v), at(i + 0.5, v)); t.curl[e] = (t.k / (1 + 0.6 * under.length)) * (0.016 * (1 + sin(x * 9 + t.w)) + 0.035 * u ** 3); }
    const firm = (y) => { bridge(y, W, 2, 0.006 * t.k, 6); for (const o of under) beneath(t, o, y); for (let i = 0; i < W; i++) { const a = y[i], b = y[i + W]; y[i] = max(a, b - 0.05); y[i + W] = max(b, a - 0.05); } };
    t.low.set(y); firm(t.low); if (!under.length) for (let q = 0; q < n; q++) t.low[q] -= 0.022; flakes(H, t, y); firm(y); // low：身子压上来，连底下的碎料一起压实，能低到哪儿
    t.mesh.position.set(t.x, base, t.z); t.base = base; draw(t);
  });
}
function draw(t) {
  const g = t.mesh.geometry, P = g.attributes.position, N = g.attributes.normal; for (let q = 0; q < P.count; q++) { const w = t.press[q]; P.setY(q, (t.flat[q] - t.base + t.curl[q] * (1 - w) - (t.flat[q] - t.low[q]) * max(0, w - 0.7) / 0.3) / t.k); }
  shade(P.array, N.array, SEG, 1); P.needsUpdate = N.needsUpdate = true; g.boundingSphere = null;
}
// 有鼠走过来、躺下来：身子和尾巴底下的那截压平，走了还留着折痕
export function tend(H, dt) {
  const id = H.papers.length && [H.room?.litter?.kind, H.room?.looks?.now?.floor, H.rugKey, H.lvs, H.room?.litter?.worn].join(); if (id && id !== H.papered) { if (H.papered !== undefined) settle(H); H.papered = id; } // 换了垫料、挪了毯子，底下高低就变了
  for (const t of H.papers) {
    if (!t.flat) continue; let near = null; for (const p of H.pets) if (p.lv === (t.lv || 0) && !p.link && !p.inside && p.rig.group.visible && hypot(p.c.x - t.x, p.c.z - t.z) < 2.6 * p.k) (near ||= []).push(p); if (!near && !t.moving) continue;
    // 先挑出够得着这条的，再一点一点量
    const L = 0.5 * t.k, body = [], tail = []; for (const p of near || []) { for (const b of p.balls) if (hypot(b.x - t.x, b.z - t.z) < L + b.r + 0.16) body.push(b); for (const v of p.rig.tailPts) if (hypot(v.x - t.x, v.z - t.z) < L + 0.15) tail.push(v); } if (!body.length && !tail.length && !t.moving) continue;
    let moved = false; const W = SEG + 1; for (let i = 0; i < W; i++) for (let j = 0; j < 2; j++) {
      const [x, z] = spot(t, i, j * 2 - 1), q = j * W + i; let w = 0; for (const b of body) w = max(w, clamp((b.r + 0.16 - hypot(b.x - x, b.z - z)) / 0.12)); if (w < 1) for (const v of tail) w = max(w, 0.65 * clamp((0.15 - hypot(v.x - x, v.z - z)) / 0.07)); /* 尾巴轻，只压平，不压进垫料 */
      const was = t.press[q], go = max(w, min(was, 0.65)), next = was + (go - was) * min(1, dt * (go > was ? 22 : 3)); if (abs(next - was) > 1e-3) { t.press[q] = next; moved = true; }
    }
    t.moving = moved; if (moved) draw(t);
  }
}

// —— 叼在嘴里 ——  九个节，中间那个咬着，两边垂下来跟着晃。地面、家具、门框、自己的胸口和前脚都挡得住（家具那份和尾巴用的是同一套）
const KNOTS = 9, HALF = 4, FINE = 16;
export function dangle(p, mesh) {
  const { home: H, rig, k } = p, d = (LEN * k) / (KNOTS - 1), half = (WIDE * k) / 2, at = Array.from({ length: KNOTS }, () => ({ x: 0, y: 0, z: 0 })), old = at.map((q) => ({ ...q })), hit = {}, E = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }], M = { x: 0, y: 0, z: 0 }; let ready = false, owe = 0;
  mesh.geometry.dispose(); const g = (mesh.geometry = grid(FINE, 1)), P = g.attributes.position, N = g.attributes.normal; mesh.scale.setScalar(1); mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.frustumCulled = false; mesh.raycast = () => {};
  // 正翻进敞口的窝（圆窝、抽屉）：沿有多高
  const rim = (x, z) => { const f = p.slot?.f; if (!(f?.key === 'bed' || f?.key === 'drawer') || p.link || (f.lv || 0) !== p.lv || !nearby(H, f, x, z, 0)) return -9; const [a, b] = H.local(f, x, z), h = cast(shapeOf(f), a, 1.4, b, 0, -1.45, 0); return h ? H.yOf(f.lv) + (1.4 - 1.45 * h.t + 0.045) * H.unit : -9; };
  // 树洞、鸟窝的软垫：嘴先到、身子还在外面的时候，垫子边也要让开
  const mat = (x, z) => { const f = p.slot?.f || p.inside?.f; return f?.def?.soft && !p.link && (f.lv || 0) === p.lv && hypot(x - f.x, z - f.z) < f.def.pad ? f.def.soft(x, z) + 0.034 : -9; };
  const low = (x, z, y) => { const f = max(rim(x, z), mat(x, z), p.tailFloor(x, z, y) + 0.034); return p.link || p.inside || p.over || p.mode === 'wheel' ? f : max(f, ground(H, x, z, p.lv)); };
  const body = (v, m) => { for (let n = 0; n < 2; n++) { const q = depth(rig, v.x, v.y, v.z, hit) + m; if (!(q > 0) || q > 1) return; v.x += hit.x * q; v.y += hit.y * q; v.z += hit.z * q; } };
  const paws = (v, m) => { for (const l of [2, 3]) { const f = rig.feet[l].at, x = v.x - f.x, y = v.y - f.y, z = v.z - f.z, r = 0.085 * k + m, q = hypot(x, y, z); if (q < r && q > 1e-4) { v.x += (x / q) * (r - q); v.y += (max(0, y) / q) * (r - q); v.z += (z / q) * (r - q); } } };
  const hold = () => { const m = rig.headPoint(0, rig.mouthY - 0.012, rig.sp.nose.z + 0.05), R = rig.right[4], U = rig.up[4], F = rig.fwd[4]; M.x = m.x; M.y = max(m.y, low(m.x, m.z, m.y) + 0.004); M.z = m.z; return [R, U, F]; };
  function step(dt) {
    const [R, U, F] = hold(), C = at[HALF], jump = hypot(M.x - C.x, M.y - C.y, M.z - C.z); if (ready && jump > 0.6) ready = false;
    if (!ready) { ready = true; at.forEach((q, i) => { const e = i - HALF; q.x = M.x + R.x * e * d; q.y = M.y + (R.y * e - 0.12 * abs(e)) * d; q.z = M.z + R.z * e * d; Object.assign(old[i], q); }); }
    const drag = Math.exp(-7 * dt), fall = 6.5 * dt * dt; Object.assign(C, M);
    for (const e of [-1, 1]) {
      { const q = at[HALF + e]; q.x = M.x + (R.x * 0.93 * e - U.x * 0.33 + F.x * 0.12) * d; q.y = M.y + (R.y * 0.93 * e - U.y * 0.33 + F.y * 0.12) * d; q.z = M.z + (R.z * 0.93 * e - U.z * 0.33 + F.z * 0.12) * d; q.y = max(q.y, low(q.x, q.z, q.y)); H.tailPush(p, q, 0.02 * k, C); }
      for (let n = 2; n <= HALF; n++) {
        const i = HALF + e * n, q = at[i], o = old[i], a = at[i - e], b = at[i - 2 * e], vx = clamp((q.x - o.x) * drag, -0.12, 0.12), vy = clamp((q.y - o.y) * drag, -0.12, 0.12), vz = clamp((q.z - o.z) * drag, -0.12, 0.12); Object.assign(o, q); q.x += vx; q.y += vy - fall; q.z += vz;
        const tie = () => { // 长短不变；弯得太急就撑开一点
          let x = q.x - b.x, y = q.y - b.y, z = q.z - b.z, l = hypot(x, y, z) || 1e-4; const s = 1.82 * d; if (l < s) { const w = (0.5 * (s - l)) / l; q.x += x * w; q.y += y * w; q.z += z * w; } x = q.x - a.x; y = q.y - a.y; z = q.z - a.z; l = hypot(x, y, z) || 1e-4; const w = d / l; q.x = a.x + x * w; q.y = a.y + y * w; q.z = a.z + z * w; };
        for (let r = 0; r < 2; r++) { tie(); body(q, 0.05 * k + 0.4 * half); paws(q, 0.02 * k); q.y = max(q.y, low(q.x, q.z, q.y)); }
        H.tailPush(p, q, 0.035 * k, a); q.y = max(q.y, low(q.x, q.z, q.y));
      }
    }
  }
  const mix = (a, b, c, e, t, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t ** 3), T = { x: 0, y: 0, z: 0 }, c = { x: 0, y: 0, z: 0 };
  function redraw() {
    const F = rig.fwd[4], W = FINE + 1;
    for (const e of [-1, 1]) { let wx = F.x, wy = F.y, wz = F.z; for (let n = 0; n <= FINE / 2; n++) {
      const i = FINE / 2 + e * n, u = n / 2, a = min(HALF - 1, floor(u)), t = u - a, Q = (m) => at[HALF + e * clamp(m, 0, HALF)], q = [Q(a - 1), Q(a), Q(a + 1), Q(a + 2)]; for (const s of ['x', 'y', 'z']) { c[s] = mix(...q, t, s); T[s] = Q(a + 1)[s] - Q(a)[s]; }
      const l = hypot(T.x, T.y, T.z) || 1, r = (wx * T.x + wy * T.y + wz * T.z) / (l * l); wx -= T.x * r; wy -= T.y * r; wz -= T.z * r; let m = hypot(wx, wy, wz) || 1; wx /= m; wy /= m; wz /= m;
      const near = clamp(1 - (c.y - low(c.x, c.z, c.y)) / 0.1); if (near && n) { let hx = -T.z / l, hz = T.x / l; const g1 = hypot(hx, hz); if (g1 > 0.2) { const o = (hx * wx + hz * wz < 0 ? -1 : 1) * near * 0.5 / g1; wx += (hx * o); wz += (hz * o); m = hypot(wx, wy, wz) || 1; wx /= m; wy /= m; wz /= m; } } // 拖在地上的那截摊平
      E.forEach((v, j) => { const s = (j * 2 - 1) * half; v.x = c.x + wx * s; v.y = c.y + wy * s; v.z = c.z + wz * s; if (n > 1) { body(v, 0.035 * k); paws(v, 0.01 * k); } H.tailPush(p, v, 0.014 * k, c); v.y = max(v.y, low(v.x, v.z, v.y)); P.setXYZ(j * W + i, v.x, v.y, v.z); });
    } }
    shade(P.array, N.array, FINE, 1); P.needsUpdate = N.needsUpdate = true;
  }
  return (dt) => { owe = min(0.07, owe + dt); let n = Math.max(1, Math.round(owe * 60)); const h = owe / n; owe = 0; n = min(4, n); while (n--) step(h); redraw(); };
}
