// 走路用的地图：家具和围栏的距离场、寻路、拉直、圆角。at 是这张地图的中心，楼上的楼板不在正中间；进出的坐标都是窝里的坐标
const RIMS = new WeakMap();
export class Nav {
  constructor(size, solids, cell = 0.2, at = [0, 0], edge = null) { // edge：楼面不是长方形时 (x, z, hit) → 离边多远（里面为正），hit 带回最近的边上那一点
    this.edge = edge; this.size = size; this.at = at; this.cell = cell; this.solids = solids;
    this.nx = Math.floor(size[0] / cell) + 1; this.nz = Math.floor(size[1] / cell) + 1;
    this.d = new Float32Array(this.nx * this.nz); const E = edge && this.rim(edge);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i; this.d[k] = E ? Math.min(E[k], this.apart(this.X(i), this.Z(j))) : this.apart(this.X(i), this.Z(j)); }
  }
  // 每一格离弯边多远：同一层、同样大的格子只算一遍
  rim(edge) {
    const M = RIMS.get(edge) || new Map(), id = [this.cell, ...this.size, ...this.at].join(); RIMS.set(edge, M); let E = M.get(id); if (E) return E;
    M.set(id, (E = new Float64Array(this.nx * this.nz))); for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) E[j * this.nx + i] = edge(this.X(i), this.Z(j)); return E;
  }
  // 再添几件家具：只跟新来的比一遍，不用整张重算；用到整张图的时候才比
  plus(solids) {
    const n = Object.create(Nav.prototype), base = this.d; let d = null; Object.assign(n, { ...this, solids: [...this.solids, ...solids] });
    Object.defineProperty(n, 'd', { get: () => { if (d) return d; d = Float32Array.from(base); for (let j = 0; j < n.nz; j++) for (let i = 0; i < n.nx; i++) for (const s of solids) { const k = j * n.nx + i, q = rectDistance(s, n.X(i), n.Z(j)); if (q < d[k]) d[k] = q; } return d; } });
    return n;
  }
  X(i) { return this.at[0] - this.size[0] / 2 + i * this.cell; }
  Z(j) { return this.at[1] - this.size[1] / 2 + j * this.cell; }
  clearance(x, z) { const c = this.apart(x, z), E = this.edge; return E && !(E.low?.(x, z) >= c) ? Math.min(c, E(x, z)) : c; }
  // 不算弯边
  apart(x, z) {
    let c = Math.min(this.size[0] / 2 - Math.abs(x - this.at[0]), this.size[1] / 2 - Math.abs(z - this.at[1]));
    for (const s of this.solids) { const t = c + s.w + s.d + (s.r || 0) + 1e-9, dx = x - s.x, dz = z - s.z; if (t > 0 && dx * dx + dz * dz < t * t) c = Math.min(c, rectDistance(s, x, z)); } // 隔得远的不细量
    return c;
  }
  // 把圆推出家具和围栏，返回位移。skip：身子还在这件里头，整块不算，只挡它的两边墙
  push(x, z, r0, skip) {
    let r = r0, ox = 0, oz = 0;
    const n0 = this.solids.length, all = skip && this.walls ? n0 + this.walls.length : n0;
    for (let i = 0; i < all; i++) {
      const s = i < n0 ? this.solids[i] : this.walls[i - n0]; r = r0 + (s.r || 0); if (skip && (s.f === skip) === i < n0) continue;
      const dx = x + ox - s.x, dz = z + oz - s.z, far = s.w + s.d + r + 1e-9; if (dx * dx + dz * dz > far * far) continue;
      const c = Math.cos(s.a), n = Math.sin(s.a), lx = dx * c - dz * n, lz = dx * n + dz * c;
      const qx = Math.max(-s.w, Math.min(s.w, lx)), qz = Math.max(-s.d, Math.min(s.d, lz));
      let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), m;
      if (d >= r) continue;
      if (d > 1e-5) { m = (r - d) / d; ex *= m; ez *= m; }
      else if (s.w - Math.abs(lx) < s.d - Math.abs(lz)) { ex = Math.sign(lx || 1) * (s.w - Math.abs(lx) + r); ez = 0; }
      else { ez = Math.sign(lz || 1) * (s.d - Math.abs(lz) + r); ex = 0; }
      ox += ex * c + ez * n; oz += -ex * n + ez * c;
    }
    r = r0;
    if (this.edge && !(this.edge.low?.(x + ox, z + oz) >= r)) for (let n = 0, h = {}; n < 3; n++) { const d = this.edge(x + ox, z + oz, h); if (d >= r - 1e-4) break; const ex = x + ox - h.x, ez = z + oz - h.z, l = Math.hypot(ex, ez) || 1, s = d < 0 ? -1 : 1, m = r - d; ox += (ex / l) * s * m; oz += (ez / l) * s * m; }
    const hx = this.size[0] / 2 - r, hz = this.size[1] / 2 - r, [ax, az] = this.at;
    ox += Math.max(ax - hx, Math.min(ax + hx, x + ox)) - x - ox; oz += Math.max(az - hz, Math.min(az + hz, z + oz)) - z - oz;
    return [ox, oz];
  }
  nearest(x, z, r, others = []) {
    // 最近的那一格多半就行，不用整张找
    const i0 = Math.max(0, Math.min(this.nx - 1, Math.round((x - this.X(0)) / this.cell))), j0 = Math.max(0, Math.min(this.nz - 1, Math.round((z - this.Z(0)) / this.cell))); if (!others.length && this.d[j0 * this.nx + i0] >= r) return j0 * this.nx + i0;
    let best = -1, bd = 1e9;
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const k = j * this.nx + i; if (this.d[k] < r) continue;
      const q = (this.X(i) - x) ** 2 + (this.Z(j) - z) ** 2;
      if (q < bd && !others.some((o) => Math.hypot(o.x - this.X(i), o.z - this.Z(j)) < o.r + r)) { bd = q; best = k; }
    }
    return best;
  }
  path(from, to, r, others = []) {
    const { nx, nz } = this, a = this.nearest(from.x, from.z, r), b = this.nearest(to.x, to.z, r);
    if (a < 0 || b < 0) return null;
    const free = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (this.d[k] < r) continue;
      const x = this.X(i), z = this.Z(j);
      free[k] = others.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2 && (o.x - from.x) ** 2 + (o.z - from.z) ** 2 > (o.r + r) ** 2 * 0.8) ? 0 : 1;
    }
    free[a] = 1; if (!free[b]) return null;
    const g = new Float32Array(nx * nz).fill(1e9), prev = new Int32Array(nx * nz).fill(-1), heap = [];
    const h = (k) => Math.hypot((k % nx) - (b % nx), Math.floor(k / nx) - Math.floor(b / nx));
    const put = (k, f) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; heap[i] = [f, k]; } };
    const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return t[1]; };
    g[a] = 0; put(a, h(a));
    while (heap.length) {
      const k = pop(); if (k === b) break;
      const i = k % nx, j = (k - i) / nx;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) {
        if (!di && !dj) continue;
        const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        const q = z * nx + x; if (!free[q] || (di && dj && (!free[j * nx + x] || !free[z * nx + i]))) continue;
        const c = g[k] + Math.hypot(di, dj) * (1 + 0.5 * Math.max(0, 1 - (this.d[q] - r) / 0.5));
        if (c < g[q] - 1e-4) { g[q] = c; prev[q] = k; put(q, c + h(q)); }
      }
    }
    if (prev[b] < 0 && a !== b) return null;
    const pts = []; for (let k = b; k >= 0; k = prev[k]) pts.push({ x: this.X(k % nx), z: this.Z(Math.floor(k / nx)) });
    pts.reverse();
    pts[0] = { x: from.x, z: from.z };
    if (this.clearance(to.x, to.z) >= r - 0.1) pts.push({ x: to.x, z: to.z });
    const clear = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.1); for (let i = 1; i < n; i++) { const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n; if (this.clearance(x, z) < r - 0.02 || others.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2 * 0.96)) return false; } return true; };
    const out = [pts[0]]; let i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    return round(round(out));
  }
}
export function round(p) {
  if (p.length < 3) return p;
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    for (const [o, s] of [[p[i - 1], 1], [p[i + 1], 1]]) {
      const l = Math.hypot(o.x - p[i].x, o.z - p[i].z), t = Math.min(0.3, 0.45 / (l || 1)) * s;
      out.push({ x: p[i].x + (o.x - p[i].x) * t, z: p[i].z + (o.z - p[i].z) * t });
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
export function rectDistance(s, x, z) {
  const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dz = z - s.z;
  const lx = Math.abs(dx * c - dz * n) - s.w, lz = Math.abs(dx * n + dz * c) - s.d;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(0, Math.max(lx, lz)) - (s.r || 0); // r：圆柱子，半宽半深都是 0 再胖一圈
}
// 局部 → 世界（绕 y 转 a）
export const toWorld = (f, u, x, z) => { const c = Math.cos(f.a), s = Math.sin(f.a); return { x: f.x + (x * c + z * s) * u, z: f.z + (-x * s + z * c) * u }; };
// 从一点出发，圆走得到哪些地方
export function flood(nav, from, r) {
  const { nx, nz, d, cell, size } = nav, seen = new Uint8Array(nx * nz), st = [nav.nearest(from.x, from.z, r)];
  if (st[0] < 0) return () => false; seen[st[0]] = 1;
  while (st.length) { const k = st.pop(), i = k % nx, j = (k - i) / nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, q = z * nx + x; if (x >= 0 && z >= 0 && x < nx && z < nz && !seen[q] && d[q] >= r) { seen[q] = 1; st.push(q); } } }
  return (x, z) => { const k = nav.nearest(x, z, r); return k >= 0 && !!seen[k]; };
}
