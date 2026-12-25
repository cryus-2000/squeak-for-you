// 逗逗棒。羽毛跟着手走，绳子从上面吊着：碰上家具就提起来越过去，太高、顶着天花板的就绕过去；
// 碰着鼠，铃铛和绳子让开，羽毛一根根顺着毛弯过去；扑中的那一下，两根羽毛真的落在它两只前爪底下。
// 混进 Home.prototype。哪儿有东西用的是一张“格子图”：把窝里画出来的面都撒进一格格里（Field），家具、楼层没变就一直用同一张。
import { CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { clearOf, depth } from './body.js';
import { lidMax } from './furniture.js';
import { clamp } from './util.js';

const { sin, cos, hypot, min, max, random, PI, abs, floor, ceil, sqrt, round, exp } = Math;
const C = 0.1, LONG = 0.4, BELL = 0.06, LOW = 0.2, REST = 0.42; // 一格多大；羽毛从铃铛往下多长；铃铛多大；铃铛离底下的面最少多高、平常多高
const V = new Vector3(), U = new Vector3(), M = new Matrix4(), TURN = new Matrix4(), DOWN = new Vector3(0, -1, 0), UP = new Vector3(0, 1, 0), HIT = {};
const BEND = 6, STRAIGHT = [1, 0, 3.1, 0]; // 绳子拐弯的地方分几小截；最顺的那条绳子：从铃铛上头斜着拉到外头
const LINE = [], RING = []; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 10) RING.push([i, j]);

// 窝里每一格有没有东西。值是这一格里最高的那点有多高（1..255），0 是空的
class Field {
  constructor(home) {
    const { plan, lvs } = home, L = home.flat ? [home.rect(0)] : plan.LV.slice(0, lvs).map((l) => l.rect), top = home.flat ? 5 : max(...plan.LV.slice(0, lvs).map((l) => l.y)) + 4.6;
    this.home = home; this.x0 = min(...L.map((r) => r[0])) - 0.6; this.z0 = min(...L.map((r) => r[2])) - 0.5; this.y0 = -0.3;
    this.nx = ceil((max(...L.map((r) => r[1])) + 0.6 - this.x0) / C); this.nz = ceil((max(...L.map((r) => r[3])) + 1.6 - this.z0) / C); this.ny = ceil((top - this.y0) / C);
    this.a = new Uint8Array(this.nx * this.nz * this.ny); this.last = new Int32Array(this.nx * this.nz).fill(-1); this.cuts = []; /* 每一列从下往上穿过哪些面：[多高，朝上是正、朝下是负，这一列的上一条] 接着放 */ this.decks = []; this.tops = []; /* 每层的家具：这一列最高到哪 */ this.done = false; this.work = this.fill();
  }
  // 趁空填，填到 ms 毫秒就先歇着；不给就一口气填完
  run(ms = Infinity) { const t = performance.now(); while (!this.done && performance.now() - t < ms) this.done = !!this.work.next().done; return this.done; }
  *fill() {
    const { home } = this, skip = new Set([...home.pets.map((p) => p.rig.group), home.toyMesh, home.lead, home.dustMesh, home.ring, home.pin, home.tile, home.pantry?.root, home.car?.root, ...[home.treats, home.papers, home.shows].flatMap((L) => L.map((t) => t.mesh))].filter(Boolean)), list = [], spins = new Map(home.items.flatMap((f) => f.spots.map((s) => s.wheel?.spin).filter(Boolean)).map((o) => [o, Array.from({ length: 10 }, (_, i) => (i / 10) * PI * 2)]));
    for (const f of home.items) { const o = f.group.userData.lid; if (o) spins.set(o, [-o.rotation.x, -o.rotation.x - (home.flat ? 1.95 : lidMax(f.key, home.headroom(f)))]); } // 会动的：跑轮转一圈、屋顶盖着和掀开，扫到的都算，动起来就不用重画
    const own = new Map(home.items.map((f) => [f.group, f.lv || 0])), go = (o, spin, lv) => { if (!o.visible || skip.has(o)) return; if (spins.has(o)) spin = o; if (own.has(o)) lv = own.get(o); if (o.isMesh && !o.material.isMeshBasicMaterial && !(o.isInstancedMesh && o.count > 1000)) list.push([o, spin && [spins.get(spin), spin.matrixWorld.clone(), spin.matrixWorld.clone().invert().multiply(o.matrixWorld)], lv]); for (const q of o.children) go(q, spin, lv); };
    home.scene.updateMatrixWorld(true); go(home.scene, null);
    for (const [o, spin, lv] of list) {
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.isEmpty() || b.max.x - b.min.x > 40) continue; // 屋子外头的大背景不算
      const [turns, at, rel] = spin || [], n = o.isInstancedMesh ? o.count : turns ? turns.length : 1;
      for (let i = 0; i < n; i++) { if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); } else if (turns) { M.copy(rel).premultiply(TURN.makeRotationX(turns[i])).premultiply(at); } else M.copy(o.matrixWorld); yield* this.shed(g, M.clone(), o.material.side === 0, lv === undefined ? null : (this.tops[lv] ||= new Float32Array(this.nx * this.nz).fill(-99))); }
    }
    for (let l = 0; l < home.lvs; l++) yield* this.scan(l);
  }
  // 把一个模型的面撒进格子
  *shed(g, m, one, top) {
    const P = g.attributes.position, I = g.index, r = g.drawRange, n = min(I ? I.count : P.count, r.start + r.count), e = m.elements, flip = m.determinant() < 0 ? -1 : 1, { a, last, cuts, nx, ny, nz, x0, y0, z0 } = this, W = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); W[i * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12] - x0) / C; W[i * 3 + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13] - y0) / C; W[i * 3 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14] - z0) / C; }
    for (let i = r.start, k = 0; i + 2 < n; i += 3) {
      const p = 3 * (I ? I.getX(i) : i), q = 3 * (I ? I.getX(i + 1) : i + 1), s = 3 * (I ? I.getX(i + 2) : i + 2), ax = W[p], ay = W[p + 1], az = W[p + 2], bx = W[q] - ax, by = W[q + 1] - ay, bz = W[q + 2] - az, cx = W[s] - ax, cy = W[s + 1] - ay, cz = W[s + 2] - az;
      if (max(ax, ax + bx, ax + cx) < 0 || min(ax, ax + bx, ax + cx) >= nx || max(ay, ay + by, ay + cy) < 0 || min(ay, ay + by, ay + cy) >= ny || max(az, az + bz, az + cz) < 0 || min(az, az + bz, az + cz) >= nz) continue;
      const h = bz * cx - bx * cz, l = max(hypot(bx, by, bz), hypot(cx, cy, cz)), u = ceil(l / 0.7) || 1; if ((k += u * u) > 6000) { k = 0; yield; }
      if (one && abs(h) > 1e-6) { // 正好盖住哪几列的正中：朝下的面是进去，朝上的面是出来
        const X0 = max(0, ceil(min(ax, ax + bx, ax + cx) - 0.5)), X1 = min(nx - 1, floor(max(ax, ax + bx, ax + cx) - 0.5)), Z0 = max(0, ceil(min(az, az + bz, az + cz) - 0.5)), Z1 = min(nz - 1, floor(max(az, az + bz, az + cz) - 0.5)), up = h * flip > 0 ? 1 : -1;
        for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { const px = x + 0.5031 - ax, pz = z + 0.5017 - az, q = (pz * cx - px * cz) / h, r = (bz * px - bx * pz) / h; if (q < 0 || r < 0 || q + r > 1) continue; const w = z * nx + x; cuts.push(ay + by * q + cy * r, up, last[w]); last[w] = cuts.length - 3; }
      }
      for (let c = 0; c <= u; c++) for (let d = 0; d <= u - c; d++) { const x = ax + (bx * c + cx * d) / u, y = ay + (by * c + cy * d) / u, z = az + (bz * c + cz * d) / u; if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue; const j = floor(y), v = (z | 0) * nx + (x | 0), w = v * ny + j, t = 1 + (((y - j) * 254) | 0); if (a[w] < t) a[w] = t; if (top && top[v] < y) top[v] = y; }
    }
    yield;
  }
  full(x, y, z) { const i = floor((x - this.x0) / C), j = floor((y - this.y0) / C), k = floor((z - this.z0) / C); return i >= 0 && j >= 0 && k >= 0 && i < this.nx && j < this.ny && k < this.nz && this.a[(k * this.nx + i) * this.ny + j] > 0; }
  // 从 (x,y,z) 拉一条细线到 (X,Y,Z)，一路是不是都空着；skip：头上这一小段不看
  open(x, y, z, X, Y, Z, skip = 0) {
    const l = hypot(X - x, Y - y, Z - z), n = ceil(l / 0.07) || 1, r = 0.035; for (let i = 0; i <= n; i++) { if ((l * i) / n < skip) continue; const t = i / n, a = x + (X - x) * t, b = y + (Y - y) * t, c = z + (Z - z) * t; if (b > this.y0 + this.ny * C) { if (Y >= y) return true; continue; } if (this.full(a - r, b - r, c - r) || this.full(a + r, b - r, c + r) || this.full(a - r, b + r, c + r) || this.full(a + r, b + r, c - r)) return false; } return true;
  }
  // 一层里每一列：家具上头、横梁和楼板底下那段空档的底（lo）和顶（hi）；LO、HI 是放宽了羽毛那么大一圈的
  deck(lv) { return this.decks[lv]; }
  *scan(lv) {
    const { home, nx, ny, nz, a } = this, N = nx * nz, lo = new Float32Array(N), hi = new Float32Array(N), LO = new Float32Array(N), HI = new Float32Array(N), P = home.plan, y0 = home.yOf(lv), base = P.LV[lv].y, [x0, x1, z0, z1] = home.span(lv), tops = this.tops[lv], edge = home.flat ? null : P.edgeOf(lv);
    for (let k = 0; k < nz; k++, yield) for (let i = 0; i < nx; i++) {
      const w = k * nx + i, x = this.x0 + (i + 0.5) * C, z = this.z0 + (k + 0.5) * C; if (x < x0 - 0.3 || x > x1 + 0.3 || z < z0 - 0.3 || z > z1 + 0.3) { lo[w] = 99; hi[w] = -99; continue; }
      const h = home.flat ? 99 : P.ceiling(lv, x, z, home.lvs), top = min(ny - 1, floor((base + min(h, 4.4) - 0.02 - this.y0) / C)), low = max(0, floor((y0 - 0.12 - this.y0) / C)), from = min(top, max(floor((y0 + 1 - this.y0) / C), tops ? floor(tops[w]) + 1 : 0)); let j = from, t;
      while (j <= top && a[w * ny + j]) j++; if (j > top) { j = from; while (j > low && a[w * ny + j]) j--; t = j; } else { j = this.outside(w, low, j, top); if (j > top) { lo[w] = 99; hi[w] = -99; continue; } t = j; while (t < top && !a[w * ny + t + 1]) t++; } // 正好碰着东西：先往上找空处，上头没有就往下
      hi[w] = h > 50 && t === top ? 99 : this.y0 + (t + 1) * C; while (j >= low && !a[w * ny + j]) j--; lo[w] = max(y0, j >= low ? this.y0 + (j + a[w * ny + j] / 255) * C : y0);
    }
    for (let k = 0; k < nz; k++, yield) for (let i = 0; i < nx; i++) { const w = k * nx + i, x = this.x0 + (i + 0.5) * C, z = this.z0 + (k + 0.5) * C; if (x < x0 || x > x1 || z < z0 || z > z1 || (edge && this.brink(edge, x, z, w, i, k) < 0.05)) { LO[w] = 99; HI[w] = -99; continue; } let l = -99, h = 99; for (const [p, q] of RING) { const X = i + p, Z = k + q; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const u = Z * nx + X; if (lo[u] < 98) l = max(l, lo[u]); if (p * p + q * q < 3) h = min(h, hi[u]); } LO[w] = l; HI[w] = h; }
    this.decks[lv] = { lo, hi, LO, HI, y0 };
  }
  // 这一列从 j 往上第一处真正的空处。实心的柜子、书只有表面，里头看着也是空的：从下往上数，穿过朝下的面是进去，朝上的面是出来
  outside(w, low, j, top) {
    const { a, ny, last, cuts } = this; LINE.length = 0; for (let e = last[w], i; e >= 0; e = cuts[e + 2]) { const y = cuts[e]; if (y < low - 2 || y > top + 1) continue; for (i = LINE.length; i > 0 && (LINE[i - 1][0] > y + 0.04 || (LINE[i - 1][0] > y - 0.04 && LINE[i - 1][1] < cuts[e + 1])); i--); LINE.splice(i, 0, [y, cuts[e + 1]]); } // 一样高的先算出来的，再算进去的
    let d = 0, from = 0; for (const [y, up] of LINE) { if (up < 0) { if (!d++) from = y; } else if (d && !--d && from < j + 0.5 && y > j + 0.5) { j = floor(y) + 1; while (j <= top && a[w * ny + j]) j++; if (j > top) return j; } } return j; // 往上一直没出来的，是没封口的面，不算
  }
  brink(edge, x, z, w, i, k) { const E = (this.rims ||= new Map()), L = E.get(edge) || new Float32Array(this.nx * this.nz).fill(NaN); E.set(edge, L); const m = (k - (k & 1)) * this.nx + i - (i & 1); if (Number.isNaN(L[m])) L[m] = edge(x, z); return L[m]; } // 弯边算起来慢，四格算一回
  at(x, z) { const i = floor((x - this.x0) / C), k = floor((z - this.z0) / C); return i < 0 || k < 0 || i >= this.nx || k >= this.nz ? -1 : k * this.nx + i; }
  // 铃铛能不能吊在这一列
  fits(D, w) { return w >= 0 && D.HI[w] - D.LO[w] > 0.9; }
  // 这一列的底和顶。被抱到紧挨着东西的地方、放宽了就塞不下的，只看脚下这一格，不照旁边那件东西的高矮抬
  bed(D, w) { return this.fits(D, w) ? D.LO[w] : D.lo[w] < 90 ? D.lo[w] : D.y0; }
  roof(D, w) { return this.fits(D, w) ? D.HI[w] : D.hi[w]; }
  // 就铃铛那么大一圈，底下最高到哪
  under(D, x, z) { let y = -99; for (const p of [-0.08, 0.08]) for (const q of [-0.08, 0.08]) { const w = this.at(x + p, z + q); y = max(y, w < 0 ? 99 : D.lo[w]); } return y; }
  // 从这一列挪到那一列，中间接不接得上：一边在台阶上头、一边在台阶底下的不算
  joins(D, w, m) { return min(D.HI[w], D.HI[m]) - max(D.LO[w], D.LO[m]) > LOW + 0.16; }
  // 她指着的地方羽毛停哪儿：矮的就停在它上头，高的、塞不下的停在旁边最近的空处
  rest(lv, x, z) {
    const D = this.deck(lv), cost = (w) => (this.fits(D, w) ? max(0, D.LO[w] - D.y0 - 0.1) * 1.1 : 99); let c = cost(this.at(x, z)), X = x, Z = z; if (c <= 0) return [x, z];
    for (let r = 0.15; r < min(c, 6); r += 0.15) { const n = round(8 + r * 14); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, p = x + sin(a) * r, q = z + cos(a) * r, e = r + cost(this.at(p, q)); if (e < c - 0.01) { c = e; X = p; Z = q; } } } return [X, Z];
  }
  // 直着过去行不行：都塞得下，也不用提得太高
  straight(D, x, z, X, Z) { const n = ceil(hypot(X - x, Z - z) / 0.08) || 1, cap = max(D.LO[this.at(x, z)] ?? 0, D.LO[this.at(X, Z)] ?? 0, D.y0 + 1) + 0.15; for (let i = 0, o = -1; i <= n; i++) { const w = this.at(x + ((X - x) * i) / n, z + ((Z - z) * i) / n); if (!this.fits(D, w) || D.LO[w] > cap || (o >= 0 && !this.joins(D, o, w))) return false; o = w; } return true; }
  // 绕着走的路。过不去就走到离那儿最近的地方
  path(lv, x, z, X, Z) {
    const D = this.deck(lv); if (this.straight(D, x, z, X, Z)) return [[X, Z]];
    const S = 2, nx = floor(this.nx / S), nz = floor(this.nz / S), N = nx * nz, G = (this.G ||= new Float32Array(N)).fill(1e9), from = (this.F ||= new Int32Array(N)).fill(-1), w = (k) => (((k / nx) | 0) * S + 1) * this.nx + (k % nx) * S + 1, id = (x, z) => clamp(floor((z - this.z0) / C / S), 0, nz - 1) * nx + clamp(floor((x - this.x0) / C / S), 0, nx - 1), a = id(x, z), b = id(X, Z), h = (k) => hypot((k % nx) - (b % nx), ((k / nx) | 0) - ((b / nx) | 0)) * C * S, heap = [];
    const put = (f, k) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; heap[p] = [f, k]; i = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return t; };
    G[a] = 0; put(h(a), a); let best = a, bh = h(a);
    while (heap.length) {
      const [f, k] = pop(), g = G[k]; if (f > g + h(k) + 1e-4) continue; if (h(k) < bh) { bh = h(k); best = k; } if (k === b) break; const i = k % nx, j = (k / nx) | 0, L = D.LO[w(k)];
      for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { if ((!p && !q) || i + p < 0 || j + q < 0 || i + p >= nx || j + q >= nz) continue; const n = (j + q) * nx + i + p, m = w(n); if (!this.fits(D, m) || !this.joins(D, w(k), m) || (p && q && (!this.fits(D, w(j * nx + i + p)) || !this.fits(D, w((j + q) * nx + i))))) continue; const c = g + hypot(p, q) * C * S * (1 + max(0, D.LO[m] - D.y0 - 0.2)) + (k === a ? 0 : abs(D.LO[m] - L) * 0.8); if (c < G[n] - 1e-4) { G[n] = c; from[n] = k; put(c + h(n), n); } }
    }
    const L = []; for (let k = best; k >= 0 && k !== a; k = from[k]) L.push([this.x0 + ((k % nx) * S + 1.5) * C, this.z0 + (((k / nx) | 0) * S + 1.5) * C]); L.reverse(); if (best === b && this.fits(D, this.at(X, Z))) L.push([X, Z]);
    const out = []; let px = x, pz = z; for (let i = 0; i < L.length;) { let j = min(L.length - 1, i + 40); while (j > i && !this.straight(D, px, pz, ...L[j])) j--; out.push(L[j]); [px, pz] = L[j]; i = j + 1; } return out;
  }
}

export const wand = {
  makeToy() {
    const g = new Group(), feather = new SphereGeometry(1, 12, 8);
    this.plumes = [0xd98a72, 0xf2cf8c, 0x9db08a, 0xf6ead6, 0xc9786a].map((color, i) => { const f = new Mesh(feather, new MeshStandardMaterial({ color, roughness: 1 })); f.scale.set(0.045, 0.24, 0.02); f.position.y = -0.16; const p = new Group(); p.add(f); f.castShadow = true; g.add(p); return { p, i, u: new Vector3(0, -1, 0) }; }); // u：这根羽毛这会儿朝哪边垂
    const bell = new Mesh(new SphereGeometry(BELL, 14, 10), new MeshStandardMaterial({ color: 0xe8b74e, metalness: 0.7, roughness: 0.3 })); g.add(bell);
    const string = new Mesh(new CylinderGeometry(0.008, 0.008, 6, 5), new MeshStandardMaterial({ color: 0xfff3dd })); string.position.y = 8; string.scale.y = 16 / 6; g.add(string); this.string = string; // 楼上楼下的绳子见 hangToy
    g.visible = false; this.toyMesh = g; this.scene.add(g);
  },
  // 家具、楼层、样子有没有变过
  toyKey() { return [this.lvs, ...this.items.map((f) => [f.key, f.x, f.z, f.r, f.lv || 0].join())].join('|') + JSON.stringify(this.room.looks.now || ''); },
  // 拿起逗逗棒：趁手指还没点下去，先把格子图备好，每帧填一点
  // calm：没拿逗逗棒，趁空闲慢慢画
  readyToy(calm = false) { const key = this.toyKey(); if (this.field?.key === key) { this.sketch = null; return; } if (this.sketch?.key !== key) this.sketch = Object.assign(new Field(this), { key, calm }); if (!calm) this.sketch.calm = false; },
  // 她指着这一层的 (x, z)
  moveToy(x, z, on = true, lv = 0) {
    const T = this.toy; T.wait = null; if (!on) { T.on = this.toyMesh.visible = false; T.grip = null; if (this.lead) this.lead.visible = false; return; }
    lv = min(lv, this.lvs - 1); if (!T.on) this.readyToy(); if (this.sketch && !T.on) { if (!this.sketch.run(6)) { T.wait = [x, z, lv]; return; } this.field = this.sketch; this.sketch = null; } // 图还没备好：一帧填一点，不卡住画面，好了马上拿出来
    const F = this.field, D = F.deck(lv); [T.tx, T.tz] = F.rest(lv, x, z); if (T.lv !== lv) { T.lv = lv; T.y0 = this.yOf(lv); T.on = false; } // 换了楼层就当重新拿出来
    if (!T.on) {
      T.x = T.tx; T.z = T.tz; T.y = (D.LO[F.at(T.x, T.z)] ?? T.y0) + REST; if (!(T.y < 90)) T.y = T.y0 + REST; T.vx = T.vz = 0; T.way = null; T.grip = null; T.size = 0.2; T.rope = T.cord = null; T.jerk = 0; for (const q of this.plumes) q.u.copy(DOWN);
      const here = this.lvs > 1 && this.pets.some((p) => p.lv === lv && !p.asleep && !p.busy); this.pets.filter((p) => (!here || p.lv === lv) && !p.asleep && !p.busy && p.mode !== 'wheel').sort((a, b) => hypot(a.c.x - x, a.c.z - z) - hypot(b.c.x - x, b.c.z - z)).slice(0, 3).forEach((p) => { T.on = true; p.interrupt(p.toyHunt(), 'toy'); }); this.alert(x, z, 0.4, lv);
      T.on = true; this.tendToy(1e-3);
    }
    T.on = this.toyMesh.visible = true;
  },
  // 每帧：朝她指的地方去，碰上东西提起来、绕过去
  tendToy(dt) {
    const T = this.toy; if (T.wait) { if (!this.sketch || this.sketch.run(clamp(dt * 500, 24, 60))) { const [x, z, lv] = T.wait; this.moveToy(x, z, true, lv); } return; } if (this.sketch?.run(T.on ? 4 : this.sketch.calm ? clamp(dt * 120, 2, 12) : 10)) { this.field = this.sketch; this.sketch = null; T.way = null; }
    if (!T.on) { if ((T.idle = (T.idle ?? 1) - dt) < 0) { T.idle = 2; if (!this.editing && !this.reel) this.readyToy(true); } return; } // 没拿的时候也备着：搬过家具就重画一张
    if ((T.look = (T.look || 0) - dt) < 0) { T.look = 0.5; this.readyToy(); }
    const F = this.field, D = F.deck(T.lv);
    const x0 = T.x, z0 = T.z, G = T.grip; T.jerk = max(0, (T.jerk || 0) - dt * 3); T.size = min(1, (T.size || 0) + dt * 7);
    if (G) { G.t += dt; if (G.t > G.T || G.p.lv !== T.lv || hypot(T.tx - G.p.c.x, T.tz - G.p.c.z) > G.p.nose + 1.3) { T.grip = null; T.jerk = 1; T.way = null; } }
    if (!T.way || abs(T.wx - T.tx) + abs(T.wz - T.tz) > 0.02) { T.way = F.path(T.lv, T.x, T.z, T.tx, T.tz); T.wx = T.tx; T.wz = T.tz; }
    if (!T.grip && T.pace < 0.4 && hypot(T.tx - T.x, T.tz - T.z) > 0.45) { if ((T.stuck = (T.stuck || 0) + dt) > 0.3) this.swingToy(T, F, D); } else T.stuck = 0;
    if (T.grip) this.gripToy(dt, G, D);
    else {
      // 还剩多远就走多快，一小步一小步挪：前面高就先提起来，提不及就等一下
      while (T.way.length > 1 && hypot(T.way[0][0] - T.x, T.way[0][1] - T.z) < 0.12) T.way.shift();
      let left = hypot((T.way[0]?.[0] ?? T.x) - T.x, (T.way[0]?.[1] ?? T.z) - T.z); for (let i = 1; i < T.way.length; i++) left += hypot(T.way[i][0] - T.way[i - 1][0], T.way[i][1] - T.way[i - 1][1]);
      let go = left * min(1, dt * 9), high = F.bed(D, F.at(T.x, T.z));
      { let px = T.x, pz = T.z, see = min(left, 0.25 + go * 5); for (const [X, Z] of T.way) { const l = hypot(X - px, Z - pz), n = ceil(min(l, see) / 0.1); for (let i = 1; i <= n; i++) { const t = min(1, (i * 0.1) / (l || 1)), w = F.at(px + (X - px) * t, pz + (Z - pz) * t); if (F.fits(D, w)) high = max(high, D.LO[w]); } if ((see -= l) <= 0) break; px = X; pz = Z; } if (left > 0.3) high = max(high, this.overPets(T, left)); }
      const lid = F.roof(D, F.at(T.x, T.z)) - 0.12, want = high + REST + 0.12 * sin(this.time * 5) + 0.5 * sin(T.jerk * PI), y = T.y + (want - T.y) * min(1, dt * (want > T.y ? 16 : 9)); T.y = lid > -50 ? max(min(y, lid), min(F.bed(D, F.at(T.x, T.z)) + LOW, T.y + dt * 6)) : y;
      for (let n = 0; go > 1e-4 && n < 90 && T.way.length; n++) {
        const [X, Z] = T.way[0], l = hypot(X - T.x, Z - T.z); if (l < 1e-3) { if (T.way.length < 2) break; T.way.shift(); continue; } const s = min(go, l, 0.07), x = T.x + ((X - T.x) / l) * s, z = T.z + ((Z - T.z) / l) * s, w = F.at(x, z); if (!F.fits(D, w) && F.fits(D, F.at(T.x, T.z))) break;
        if (F.fits(D, F.at(T.x, T.z)) && !F.joins(D, F.at(T.x, T.z), w)) break; const need = F.bed(D, w) + LOW; if (need < 90 && T.y < need) { const up = need - T.y, give = 0.9 * go + dt * 4; if (up > give) break; T.y = need; go -= up * 0.5; } const top = F.roof(D, w) - 0.12; if (top > -50 && T.y > top) { if (T.y - top > 0.9 * go + dt * 4) break; go -= (T.y - top) * 0.5; T.y = top; } T.x = x; T.z = z; go -= s; this.offPets(T, D, F, 1);
      }
    }
    this.offPets(T, D, F, 9);
    if (dt > 1e-4) { T.pace = hypot(T.x - x0, T.z - z0) / dt; const f = min(1, dt * 12); T.vx += ((T.x - x0) / dt - T.vx) * f; T.vz += ((T.z - z0) / dt - T.vz) * f; }
    this.toyMesh.position.set(T.x, T.y, T.z); this.toyMesh.scale.setScalar(T.size); this.string.visible = this.flat; this.dressToy(dt, D, F); if (!this.flat || this.lead) this.hangToy(T, F, D, dt);
  },
  // 中间隔死了、挤住了：逗逗棒提出去，从那边再垂下来
  swingToy(T, F, D) { const w = F.at(T.tx, T.tz); T.stuck = 0; if (!F.fits(D, w)) return; T.x = T.tx; T.z = T.tz; T.y = min(D.LO[w] + REST, D.HI[w] - 0.12); T.vx = T.vz = 0; T.size = 0.2; T.way = [[T.x, T.z]]; T.rope = T.tries = T.cord = null; },
  // 前面要从谁身上过去：提到它背上面
  overPets(T, left) {
    const [X, Z] = T.way[0], l = hypot(X - T.x, Z - T.z) || 1, s = min(l, 1.6), dx = (X - T.x) / l, dz = (Z - T.z) / l; let y = -99;
    for (const p of this.pets) { if (!p.rig.group.visible || abs(p.c.y - T.y0) > 2.6 || hypot(p.c.x - T.x, p.c.z - T.z) > 3) continue; for (const b of p.balls) { const t = clamp((b.x - T.x) * dx + (b.z - T.z) * dz, 0, s); if (hypot(T.x + dx * t - b.x, T.z + dz * t - b.z) < b.r + 0.12) { for (const j of p.rig.joint) y = max(y, j.y + 0.12 * p.k); break; } } } return y;
  },
  // 铃铛和它上头那截绳子让开每只鼠。绳子一律往它身前让，不在脑袋两边来回跳
  offPets(T, D, F, times) {
    const cap = (w) => (F.roof(D, w) > -50 ? max(F.roof(D, w) - 0.12, F.bed(D, w) + BELL) : 1e9); // 楼上那只不算，也不顶过天花板
    for (let n = 0; n < times; n++) { let moved = false;
      for (const { rig, h: face } of this.pets) {
        if (!rig.group.visible || clearOf(rig, T.x, T.y + 0.5, T.z, 0.7)) continue;
        const lid = cap(F.at(T.x, T.z)); let d = 0.003, i = -1, x, h, z; for (let j = 0; j < 12; j++) { const y = T.y + j * 0.1, pad = j ? 0.025 : BELL + 0.015; if (j && y > lid) break; if (clearOf(rig, T.x, y, T.z, pad)) continue; const q = depth(rig, T.x, y, T.z, HIT) + pad; if (q > d) { d = q; i = j; ({ x, y: h, z } = HIT); } } if (i < 0) continue; moved = true; // 先让陷得最深的那一处
        if (n > 3) { x = sin(face); z = cos(face); h = 0; } // 卡在下巴和胸口中间，两头推来推去：照直往它脸前头送
        else if (i || h < 0) { h = 0; const j = rig.joint[i ? 3 : 2]; let l = hypot(x, z); if (i || l < 0.3) { x = T.x - j.x + rig.fwd[2].x * 0.1; z = T.z - j.z + rig.fwd[2].z * 0.1; l = hypot(x, z) || 1; } x /= l; z /= l; }
        const e = min(d * 1.05, 0.25); let went = false;
        for (let k = 0; k < 3 && !went; k++) { const X = T.x + (k ? (k > 1 ? z : -z) : x) * e, Z = T.z + (k ? (k > 1 ? -x : x) : z) * e, w = F.at(X, Z); if (F.fits(D, w) && D.LO[w] + LOW < T.y + 0.02 + h * e) { T.x = X; T.z = Z; T.y = min(T.y + h * e, max(T.y, cap(w))); went = true; } } // 前头顶着墙就从两边滑出去
        if (!went) T.y = min(T.y + e, max(T.y, D.HI[F.at(T.x, T.z)] - 0.12));
      } if (!moved) break; }
  },
  // 每根羽毛垂着、往后飘一点；挨着地面、家具就摊开，挨着鼠就顺着弯过去
  dressToy(dt, D, F) {
    const T = this.toy, G = T.grip, a = this.time * 1.5, k = min(1, dt * 14);
    for (const { p, i, u } of this.plumes) {
      const q = a + i * 1.2566, vx = clamp(-T.vx * 0.09, -1, 1), vz = clamp(-T.vz * 0.09, -1, 1), aim = G?.aim[i]; if (aim) U.copy(aim).sub(this.toyMesh.position).normalize(); else U.set(0.42 * cos(q) + vx, -1, 0.42 * sin(q) + vz).normalize();
      u.lerp(U, aim ? min(1, dt * 30) : k); if (u.lengthSq() < 1e-3) u.copy(DOWN); u.normalize();
      for (let n = 0; n < 4; n++) { let ok = true;
        for (const s of [LONG, 0.29, 0.18]) {
          const x = T.x + u.x * s, y = T.y + u.y * s, z = T.z + u.z * s, w = F.at(x, z), lo = w < 0 ? -99 : D.lo[w];
          if (lo < 90 && lo > T.y + 0.25) { u.x *= 0.4; u.z *= 0.4; u.y = -1; u.normalize(); ok = false; } // 旁边是高的：收拢了往下垂，不横着扎进去
          else if (lo < 90 && y < lo + 0.02) { const h = clamp((lo + 0.022 - T.y) / s, -1, 0.5), l = hypot(u.x, u.z), r = sqrt(1 - h * h); if (l < 0.02) u.set(r * cos(q), h, r * sin(q)); else u.set((u.x / l) * r, h, (u.z / l) * r); ok = false; }
        }
        for (const { rig } of this.pets) { if (!rig.group.visible || clearOf(rig, T.x, T.y, T.z, LONG + 0.05)) continue; for (const s of [LONG, 0.32, 0.24, 0.16, 0.09]) { const x = T.x + u.x * s, y = T.y + u.y * s, z = T.z + u.z * s, d = depth(rig, x, y, z, HIT) + 0.02; if (d > 0) { ok = false; u.set(x + HIT.x * d - T.x, y + HIT.y * d - T.y, z + HIT.z * d - T.z).normalize(); } } } if (ok) break; }
      p.quaternion.setFromUnitVectors(DOWN, u);
    }
  },
  // 扑中了：铃铛被带到它鼻子前头，头两根羽毛落在两只前爪里
  catchToy(p) {
    const T = this.toy; if (!T.on || p.lv !== T.lv || (T.grip && T.grip.p !== p)) return false; /* 隔着楼板抱不着 */ T.grip = { p, t: 0, T: 0.5 + random() * 0.2, aim: [new Vector3(), new Vector3()] }; if (random() < 0.4) p.say('squeak', 0.4); return true;
  },
  gripToy(dt, G, D) {
    const T = this.toy, { p } = G, { rig, k } = p, sx = sin(p.h), sz = cos(p.h), F = this.field, n = rig.mouthPoint(V), on = (n.x - p.c.x) * sx + (n.z - p.c.z) * sz + 0.11, arm = p.pet.body.shoulder; let y = 0; // on：鼻子前头一点，铃铛不碰着脸
    for (const s of [-1, 1]) { const q = p.pit(s, G.aim[(s + 1) / 2]), l = (arm.upper + arm.lower) * 0.9 * k; q.x += (sx * 0.93 - sz * s * 0.12) * l; q.z += (sz * 0.93 + sx * s * 0.12) * l; q.y = max(p.y0 + 0.05, q.y - 0.3 * l); y += q.y / 2; } // 两只爪子伸到胸口前面，稍微往中间拢
    const e = 1 - exp(-dt * 22), pull = 0.018 * sin(G.t * 21), x = T.x + (p.c.x + sx * (on + pull) - T.x) * e, z = T.z + (p.c.z + sz * (on + pull) - T.z) * e, low = F.under(D, x, z) + 0.1;
    if (low > y + 0.15 * k + 0.1) { T.grip = null; T.way = null; return; } T.x = x; T.z = z; T.y = min(max(T.y + (y + 0.1 * k - T.y) * e, low), this.lidOf(F, D, low)); // 底下有家具顶着，抱不过来：松开
  },
  // 这儿头顶多高
  lidOf(F, D, low) { const w = F.at(this.toy.x, this.toy.z); return F.roof(D, w) > -50 ? max(F.roof(D, w) - 0.12, low) : 1e9; },
  // 爪子该搭在哪：那根羽毛上离爪子最近的一点
  plumeAt(i, out = new Vector3()) { const { u } = this.plumes[i], b = this.toyMesh.position, a = this.toy.grip?.aim[i]; return out.copy(u).multiplyScalar(a ? clamp((a.x - b.x) * u.x + (a.y - b.y) * u.y + (a.z - b.z) * u.z, 0.15, LONG * 0.96) : LONG).add(b); },
  // 横着拉出去的那截绳子碰不碰得着谁的脑袋
  strung(x, y, z, X, Y, Z) { const l = hypot(X - x, Y - y, Z - z) || 1, n = min(40, ceil(l / 0.1)); for (const { rig } of this.pets) { if (!rig.group.visible) continue; for (let i = 0; i <= n; i++) { const t = min(1, (i * 0.1) / l), a = x + (X - x) * t, b = y + (Y - y) * t, c = z + (Z - z) * t; if (!clearOf(rig, a, b, c, 0.03) && depth(rig, a, b, c) > -0.03) return true; } } return false; },
  // 几层的时候绳子从敞着的那面出去：先往上一小截，斜着拉到外头，再往上，拐弯的地方是圆的。前面挡着就先升高一点，再不行往旁边找一条空的
  hangToy(T, F, D, dt) {
    if (this.flat) { if (this.lead) this.lead.visible = false; return; }
    if (!this.lead) { this.lead = new Group(); for (let i = 0; i < 3 + 2 * BEND; i++) this.lead.add(new Mesh(this.string.geometry, this.string.material)); this.scene.add(this.lead); }
    const { LV, wing } = this.plan, lv = T.lv, up = this.plan.up(this.lvs), near = max(T.z, ...LV.slice(lv + 1, up).map((l) => l.front + 0.45), LV[lv === wing ? lv : up - 1].front + 0.75), front = max(near, LV[lv === wing ? lv : 0].front + 0.7), w = F.at(T.x, T.z), lid = min(F.roof(D, w) > -50 ? F.roof(D, w) - 0.12 : T.y + 1, T.y0 + 3.2);
    const clear = (y, X, Y, out) => F.open(T.x, T.y, T.z, T.x, y, T.z, 0.1) && F.open(T.x, y, T.z, X, Y, out) && !this.strung(T.x, y, T.z, X, Y, out) && F.open(X, Y, out, X, 16, out);
    const ok = (b, dx, c, far) => { const y = max(T.y + 0.1, min(lid, T.y0 + b)), r = [y, T.x + dx, max(y, T.y0 + c), near + (front - near) * far]; return clear(...r) && r; };
    // 一条路顺不顺：离现在这条近、拐得少，最要紧的是往外拉的那截在画面里别往下折，折了看着像个 N
    const e = this.camera.matrixWorld.elements, sag = ([b, dx, c, far]) => { const y = max(T.y + 0.1, min(lid, T.y0 + b)); return max(0, -(dx * e[4] + (max(y, T.y0 + c) - y) * e[5] + (near + (front - near) * far - T.z) * e[6])); };
    const cost = (r) => abs(r[1]) * 0.3 + (r[0] - 1) * 0.5 + (3.1 - r[2]) * 0.6 + r[3] * 0.8 + sag(r) * 3, seek = (R) => { const L = []; for (const far of front > near ? [0, 0.2, 0.4, 0.7, 1] : [0]) for (const b of [1, 1.4, 1.8, 2.2, 2.6, 3.1]) for (const c of [3.1, 2.6, 2.2, 1.8, 1.4]) for (const dx of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) { const r = [b, dx, c, far]; L.push([cost(r) + (R ? abs(dx - R[1]) + abs(far - R[3]) * 0.6 : 0), r]); } return L.sort((a, b) => a[0] - b[0]); };
    let R = T.rope, got = R && ok(...R); if (got && R !== STRAIGHT && T.pace > 1.5) { const q = ok(...STRAIGHT); if (q) { got = q; T.rope = STRAIGHT; } } // 绕过来的，动着的时候顺手换回最顺的那条
    if (!got) { // 从最顺、离现在这条又近的试起，每帧只试一百来条，找不着下一帧接着找
      if (!T.tries) { T.tries = seek(R); T.tried = 0; }
      for (let n = 0; n < 140 && !got; n++) { const r = T.tries[T.tried++ % T.tries.length][1]; if ((got = ok(...r))) T.rope = r; }
    } if (got) T.tries = null;
    if (got && sag(T.rope) > 0.12 && (T.neat = (T.neat || 0) - dt) < 0) { // 这条是折着的：趁空找条顺的换过去，每帧试几条，没有更好的就过会儿再看
      T.smooth ||= seek(null).slice(0, 400); const c0 = cost(T.rope) - 0.3; let n = 0; for (; n < 30 && T.smooth.length; n++) { const [, r] = T.smooth.shift(); if (cost(r) > c0) { T.smooth = []; break; } const q = ok(...r); if (q) { got = q; T.rope = r; T.smooth = []; } } if (!T.smooth.length) { T.smooth = null; T.neat = 0.4; }
    } else if (!got) T.smooth = null;
    if (got && T.cord) { const k = min(1, dt * 14), [y, dx, Y, out] = T.cord, q = [y + (got[0] - y) * k, T.x + dx + (got[1] - T.x - dx) * k, Y + (got[2] - Y) * k, out + (got[3] - out) * k]; if (q[0] > T.y && q[0] < lid + 0.01 && clear(...q)) got = q; } // 换了条路：滑过去，不一下子跳过去
    T.lost = !got; T.cord = got && [got[0], got[1] - T.x, got[2], got[3]]; T.bend = min(0.9, (T.bend || 0) + dt * 2);
    const [y, X, Y, out] = got || [lid], P = got ? [[T.x, T.y, T.z], [T.x, y, T.z], [X, Y, out], [X, 16, out]] : [[T.x, T.y, T.z], [T.x, y, T.z]], L = got ? this.round(P, T, F) : P;
    this.lead.visible = true; this.lead.children.forEach((m, i) => { const a = L[i], b = L[i + 1]; if (!(m.visible = !!b)) return; U.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = U.length(); if (!(m.visible = l > 1e-3)) return; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.y = l / 6; m.quaternion.setFromUnitVectors(UP, U.divideScalar(l)); });
  },
  // 把两个拐角磨圆。圆了会碰着东西就收紧一点
  round(P, T, F) {
    for (; ; T.bend *= 0.6) {
      const L = [P[0]]; let fine = true; if (T.bend < 0.06) return P;
      for (const i of [1, 2]) {
        const [p, q, s] = [P[i - 1], P[i], P[i + 1]], a = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, b = hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) || 1, u = min(T.bend, a * 0.48) / a, v = min(T.bend, b * 0.48) / b;
        for (let n = 0; n <= BEND && fine; n++) { const t = n / BEND, e = (1 - t) * (1 - t) * u, g = t * t * v, o = [0, 1, 2].map((c) => q[c] + (p[c] - q[c]) * e + (s[c] - q[c]) * g), z = L[L.length - 1]; if (n) fine = F.open(...z, ...o) && !this.strung(...z, ...o); L.push(o); }
      } if (fine) { L.push(P[3]); return L; }
    }
  },
};
