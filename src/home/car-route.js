// 小木车找路：从 p 出发，只往前开，直走、缓拐、急拐一截截接起来，每一截都守着 safe（打满方向总能原地绕开），找到停得进去的那一处。
// 只算，不碰画面。都是生成器，每算一点歇一下，画面不卡。桌面的样子问 car-ground.js
import { CAR, roll, safe } from './car-path.js';

const { sin, cos, hypot, round, ceil, abs, min, max, PI, atan2 } = Math, wrap = (a) => atan2(sin(a), cos(a));
const PULL = 2.2, FINE = 0.3, TURN = 24, STEP = 0.4, BENDS = [0, 1 / 2.1, -1 / 2.1, 1 / 1.2, -1 / 1.2, 1 / CAR.tight, -1 / CAR.tight]; // 最后两样是把方向打满：再窄的地方，原地绕总是绕得出来

// 小堆：最省的先出来
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(v, f) { const a = this.a; let i = a.length; a.push(null); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= f) break; a[i] = a[p]; i = p; } a[i] = [f, v]; }
  pop() { const a = this.a, t = a[0], e = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= e[0]) break; a[i] = a[c]; i = c; } a[i] = e; } return t[1]; }
}
// 每一格绕开东西走到终点还有多远，给找路领个方向。seeds：[格子, 起头多远]
function* spread(G, seeds) {
  const { nx, nz, body } = G, D = new Float32Array(nx * nz).fill(1e9), Q = new Heap(); let c = 0; for (const [k, d] of seeds) if (d < D[k]) { D[k] = d; Q.push(k, d); }
  while (Q.size) { const k = Q.pop(), i = k % nx, j = (k / nx) | 0, d = D[k]; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const q = v * nx + u; if (!body[q]) continue; const e = d + (a && b ? 0.3536 : 0.25); if (e < D[q] - 1e-4) { D[q] = e; Q.push(q, e); } } if (++c % 700 === 0) yield; }
  return D;
}
// (x, z) 离终点还有多远：正好落在边上那一格算不出来，就问旁边的
const reader = (G, D) => (x, z) => { const k = G.at(x, z), n = G.nx; if (k < 0) return 1e9; if (D[k] < 1e8) return D[k]; let d = 1e9; for (const q of [k - 1, k + 1, k - n, k + n, k - n - 1, k - n + 1, k + n - 1, k + n + 1]) if (D[q] < d) d = D[q]; return d < 1e8 ? d + 0.35 : 40; };
// 车身占着旗子那一小块了吗；停下来以后旗子在车的哪儿才算到了：左右手边，或者正前头
export const covers = (p, f, m = 0.2) => { const [a, b] = seen(p, f); return abs(a) < CAR.half + m && b > -CAR.back - m && b < CAR.front + m; };
export const seen = (p, f) => { const c = cos(p.h), s = sin(p.h), dx = f.x - p.x, dz = f.z - p.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const beside = (p, f) => { const [a, b] = seen(p, f), l = abs(a); return (l > 0.86 && l < 1.25 && b > 0.25 && b < 1.3) || (l < 0.86 && b > 1.5 && b < 1.82); };

// 一截截往前试。done(p) 停得进去吗；last(p) 停成这样还差多少意思（朝着你最好）；left(x, z) 还有多远；flag 路上别压着它
function* search(p, G, { done, last = () => 0, left, flag, most = 9000 }) {
  const clear = (x, z) => G.clear(x, z) + 2e-4, W = ceil((G.box[1] - G.box[0]) / FINE) + 2, H = ceil((G.box[3] - G.box[2]) / FINE) + 2, best = new Float32Array(W * H * TURN).fill(1e9), key = (q) => (round((q.z - G.box[2]) / FINE) * W + round((q.x - G.box[0]) / FINE)) * TURN + (((round((q.h * TURN) / (2 * PI)) % TURN) + TURN) % TURN), Q = new Heap(); let near = null, nd = 1e9, c = 0, fin = null, stop = most;
  const add = (n) => { const id = key(n); if (best[id] <= n.g + 1e-4) return; best[id] = n.g; n.id = id; const l = left(n.x, n.z); if (l > 1e8) return; if (l < nd) { nd = l; near = n; } Q.push(n, n.g + PULL * l); };
  add({ x: p.x, z: p.z, h: p.h, k: 0, g: 0, up: null });
  while (Q.size && c < stop) {
    const q = Q.pop(); if (q.end) return { ...trace(q.up), n: c }; if (best[q.id] < q.g - 1e-3) continue; if (done(q)) { const f = q.g + last(q); if (!fin) stop = min(most, c + 2500); if (!fin || f < fin.f) fin = { f, up: q }; Q.push({ end: true, up: q }, f); } // 停得进去了：再找一小会儿有没有停得更好看的
    for (const k of BENDS) { const n = roll(q, STEP, k); if (!safe(n, clear)) continue; n.k = k; n.up = q; n.g = q.g + STEP * (1 + 0.1 * abs(k)) + 0.22 * abs(k - q.k) + (flag && covers(n, flag) ? 6 : 0); add(n); }
    if (++c % 45 === 0) yield;
  }
  if (fin) return { ...trace(fin.up), n: c };
  return near && near.up ? { ...trace(near), short: true, n: c } : null; // 真到不了：最近能开到哪儿
}
// 接成一串密密的点：s 开了多远
function trace(q) { const A = []; for (let a = q; a; a = a.up) A.unshift(a); const L = [{ x: A[0].x, z: A[0].z, h: A[0].h, s: 0 }]; for (let i = 1; i < A.length; i++) for (let j = 1; j <= 4; j++) L.push({ ...roll(A[i - 1], (STEP * j) / 4, A[i].k), s: (i - 1 + j / 4) * STEP }); return { L, len: L.at(-1).s }; }

// 去旗子旁边。eye：你在哪边看着，停下来最好脸朝着你
// face：不看你，看着 eye 那儿，车头往右边斜着多少（停在仓鼠家门口，侧过来，谁也不挡着谁）
export function* toFlag(p, G, f, eye, face = 0) {
  const S = [], R = 9; { const k0 = G.at(f.x, f.z), i0 = k0 % G.nx, j0 = (k0 / G.nx) | 0; for (let j = max(0, j0 - R); j <= min(G.nz - 1, j0 + R); j++) for (let i = max(0, i0 - R); i <= min(G.nx - 1, i0 + R); i++) { const k = j * G.nx + i, d = hypot(G.X(k) - f.x, G.Z(k) - f.z); if (G.body[k] && d > 0.7 && d < 2) S.push([k, 0]); } } if (!S.length) return null;
  const D = yield* spread(G, S), a = eye && atan2(eye.x - f.x, eye.z - f.z), hid = (q) => { const c = cos(a), s = sin(a), dx = f.x - q.x - 0.4 * sin(q.h), dz = f.z - q.z - 0.4 * cos(q.h); return dx * s + dz * c < 0 && abs(dx * c - dz * s) < 0.75; }; // 停成这样，旗子会不会被它挡在身后
  return yield* search(p, G, { flag: f, left: reader(G, D), done: (q) => beside(q, f), last: (q) => (eye ? 2.6 * (1 - cos(wrap(q.h - a) + face)) + (!face && hid(q) ? 4 : 0) : 0) });
}
// 开回跑道上：接上那个圆，朝着它转的方向
export function* toTrack(p, G, T) {
  const S = []; for (let i = 0; i < 40; i++) { const q = T.at((i / 40) * T.len), k = G.at(q.x, q.z); if (k >= 0) S.push([k, ((40 - i) / 40) * T.len * 0.35]); } // 离停车的地方近的那头接上去，少绕半圈
  const D = yield* spread(G, S); return yield* search(p, G, { left: reader(G, D), done: (q) => abs(T.off(q)) < 0.16 && abs(wrap(T.at(T.along(q)).h - q.h)) < 0.2 });
}
