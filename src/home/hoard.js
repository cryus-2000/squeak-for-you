// 仓鼠囤粮：碗边塞颊囊 → 跑回家 → 用前爪一粒粒推出来 → 堆成一堆，过后自己去吃一点、理一理。
// 一堆在小木屋里（掀开屋顶看得见，搬粮的时候屋顶自己掀一半），一堆在屋外墙根。大鼠没有颊囊，偶尔叼一颗零食藏进窝里。
// 账在 sim/larder.js：一粒一个字母，外加它搁在哪儿。落下了就待在那儿：新的往上搁，拿走的只挑没被压着的，刷新以后还是原来的样子。
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector2, Vector3, Euler } from 'three';
import { CAP, CHEEK, GRAIN, KEEP, PIECES, RAT_CAP, SPOTS, checkHoard, fromBowl, letterOf, pluck, readAt, sayHoard, total, writeAt } from '../sim/larder.js';
import { PETS } from '../pets.js';
import { flood, toWorld } from './nav.js';
import { feedReach } from './feed.js';
import { clamp, ease, pick, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, sqrt } = Math;
const hash = (i, k = 0) => { const x = sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

// —— 一粒粒的样子 —— 顶点上色，全堆合成一块，只画一次
const tint = (g, paint) => {
  if (g.index === null) { const n = g.attributes.position.count; g.setIndex(Array.from({ length: n }, (_, i) => i)); }
  g.computeVertexNormals(); const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new Color();
  for (let i = 0; i < p.count; i++) { k.set(paint(p.getX(i), p.getY(i), p.getZ(i), i)); c.set([k.r, k.g, k.b], i * 3); }
  return { pos: p.array, nor: g.attributes.normal.array, col: c, idx: Array.from(g.index.array) };
};
const join = (L) => { const o = { pos: [], nor: [], col: [], idx: [] }; for (const q of L) { const n = o.pos.length / 3; for (const k of ['pos', 'nor', 'col']) for (const v of q[k]) o[k].push(v); for (const i of q.idx) o.idx.push(i + n); } return o; };
const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); return g; };
// 每种：外形、平放时的半径和半高
const SHAPES = {
  // 瓜子：一头尖一头圆，黑白相间的竖条
  s: { r: 0.068, h: 0.036, make: () => tint(bend(new SphereGeometry(1, 16, 9).rotateX(PI / 2), (x, y, z) => { const t = (z + 1) / 2, w = 1.06 - 0.62 * t ** 2.2; return [x * 0.056 * w, y * 0.036 * (0.75 + 0.25 * w), z * 0.1]; }), (x, y, z) => { const a = atan2(y * 1.5, x), q = abs(((a / PI) * 6 + 16) % 2 - 1); return abs(z) > 0.094 ? '#d9c6a4' : q < 0.5 ? '#ecdfc4' : '#57483d'; }) },
  // 玉米粒：上宽下窄，底下发白，顶上凹一点
  c: { r: 0.058, h: 0.042, make: () => tint(bend(new SphereGeometry(1, 12, 9), (x, y, z) => { const w = 0.72 + 0.28 * (z * 0.5 + 0.5) ** 0.6, d = z > 0.75 ? (z - 0.75) * 0.35 : 0; return [Math.sign(x) * abs(x) ** 0.8 * 0.06 * w, Math.sign(y) * abs(y) ** 0.85 * 0.042 * w, (z - d) * 0.068]; }), (x, y, z) => (z < -0.042 ? '#f8ecc4' : z < -0.018 ? '#f4cf6c' : z > 0.045 ? '#e9ad33' : '#f3bd45')) },
  p: { r: 0.062, h: 0.062, make: () => tint(bend(new SphereGeometry(0.066, 14, 10), (x, y, z) => { const k = 1 - 0.05 * max(0, sin(x * 60) * cos(z * 55 + y * 30)); return [x * k, y * k, z * k]; }), (x, y, z) => (z > 0.061 ? '#5f8433' : y > 0.02 ? '#9ac556' : '#86b346')) },
  b: { r: 0.088, h: 0.08, make: () => {
    const L = [tint(new CylinderGeometry(0.024, 0.034, 0.1, 9).translate(0, -0.045, 0), (x, y) => (y < -0.09 ? '#e3ebc3' : '#b9cf85'))];
    for (let i = 0; i < 7; i++) { const a = i * 1.047, o = i < 6; L.push(tint(bend(new SphereGeometry(o ? 0.038 : 0.05, 9, 7), (x, y, z) => { const k = 1 + 0.1 * sin(x * 190 + i) * cos(z * 170) + 0.06 * sin(y * 210); return [x * k + (o ? 0.05 * cos(a) : 0), y * k + (o ? 0.018 + 0.008 * (i % 2) : 0.04), z * k + (o ? 0.05 * sin(a) : 0)]; }), (x, y, z, n) => (n % 5 === 0 ? '#7f9d63' : i % 2 ? '#66854c' : '#597844'))); }
    return join(L);
  } },
  // 碗里的粮：压成小饼干，几种颜色
  k: { r: 0.06, h: 0.036, make: () => tint(new LatheGeometry([[0.0001, 0.034], [0.03, 0.034], [0.05, 0.026], [0.058, 0.008], [0.056, -0.014], [0.046, -0.03], [0.0001, -0.032]].map((q) => new Vector2(...q)).reverse(), 14), (x, y, z) => (hypot(x, z) < 0.034 && y > 0 ? '#ffffff' : '#ece0d2')), tones: ['#d2a064', '#b98046', '#e6c78b', '#9aae66', '#d98f5f', '#8a6a4c'] },
  e: { r: 0.07, h: 0.066, make: () => tint(bend(new SphereGeometry(0.072, 14, 10), (x, y, z) => [x, y > 0.058 ? 0.052 : y * 0.94, z]), (x, y, z) => (y > 0.05 ? (hypot(x, z) < 0.018 ? '#2f3760' : '#7480b4') : '#56639c')) },
  y: { r: 0.07, h: 0.045, make: () => tint(bend(new SphereGeometry(0.072, 14, 9), (x, y, z) => [x * (1 + 0.02 * sin(atan2(z, x) * 5)), y > 0 ? y * 0.95 : y * 0.35, z]), (x, y) => (y > 0.05 ? '#fffaf2' : '#fbeadb')) },
};
const proto = (l) => { const s = SHAPES[l]; return (s.g ||= s.make()); };
let mat; const material = () => (mat ||= new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: DoubleSide }));
const WHITE = new Color(1, 1, 1), toneOf = (l, i) => { const t = SHAPES[l].tones; return t ? new Color(t[Math.floor(hash(i, 5) * t.length)]) : WHITE; };
// 单独一粒：捧在爪子里、叼在嘴里的
const singles = {};
export function pieceMesh(l, k = 1, i = 0) {
  const t = SHAPES[l].tones ? Math.floor(hash(i, 5) * SHAPES[l].tones.length) : 0;
  const g = (singles[l + t] ||= (() => { const q = proto(l), c = toneOf(l, i), n = new BufferGeometry(); n.setAttribute('position', new BufferAttribute(Float32Array.from(q.pos), 3)); n.setAttribute('normal', new BufferAttribute(Float32Array.from(q.nor), 3)); n.setAttribute('color', new BufferAttribute(Float32Array.from(q.col, (v, j) => v * [c.r, c.g, c.b][j % 3]), 3)); n.setIndex(q.idx); return n; })());
  const m = new Mesh(g, material()); m.scale.setScalar(k); m.castShadow = true; m.userData.shared = true; return m;
}

// —— 怎么堆 ——  每一粒只记自己的号和落脚点，多高、朝哪边歪都由底下先落的那几粒定。
// 所以：上头没压着东西的拿走，别的一动不动；从中间拿走一粒，只有靠它撑着的几粒往下落一点
const under = (L, l, x, z, k) => { const { r, h } = SHAPES[l]; let y = h * k, on = null; for (const q of L) { const e = hypot(q.x - x, q.z - z) / ((q.r + r) * k * 0.94); if (e >= 1) continue; const t = q.y + (q.h + h) * k * 0.96 * sqrt(1 - e * e); if (t > y) { y = t; on = q; } } return { y, on }; };
const spotOf = (l, s, n, R, k) => { const d = (R - SHAPES[l].r * k) * sqrt((n + 0.3) / SPOTS), a = hash(s) * PI * 2 + n * 2.39996; return { x: cos(a) * d, z: sin(a) * d, d }; };
// 在圈里挑个低的、靠里的地方。near：爪子够得着的地方 { x, z, off: 离原来那儿至少多远 }
function choose(L, l, s, R, k, near) {
  let best = 0, cost = 1e9; for (let n = 0; n < SPOTS; n++) { const { x, z, d } = spotOf(l, s, n, R, k); let c = under(L, l, x, z, k).y + 0.62 * d + 0.012 * hash(s * 31 + n, 2); if (near) { const e = hypot(x - near.x, z - near.z); c += 1.5 * max(0, e - 0.24) + (e < near.off ? 9 : 0); } if (c < cost) { cost = c; best = n; } } return best;
}
// 搁在 L 那几粒上面。搭在别粒身上的，朝外斜着；躺在地上的大致放平
function lay(L, l, s, n, R, k) {
  const { r, h } = SHAPES[l], { x, z } = spotOf(l, s, n, R, k), { y, on } = under(L, l, x, z, k), lean = on ? 0.42 : 0.1, away = on ? atan2(x - on.x, z - on.z) : hash(s, 3) * 6.28;
  return { l, seed: s, n, r, h, x, y, z, on, q: new Quaternion().setFromEuler(new Euler(cos(away) * lean, 0, -sin(away) * lean)).multiply(new Quaternion().setFromEuler(new Euler(0, hash(s, 1) * PI * 2, l === 'b' ? 1.1 * (hash(s, 4) - 0.5) : 0))) };
}
// L：[{ src, l, seed?, n? }]，先落的在前。没有号的给个没人用的，没有落脚点的现挑一个
export function heapUp(L, R, k = 1) {
  const used = new Set(L.map((p) => p.seed)), out = []; let free = 0;
  for (const p of L) { let s = p.seed; if (s === undefined) { while (used.has(free)) free++; used.add((s = free)); } out.push(Object.assign(lay(out, p.l, s, p.n ?? choose(out, p.l, s, R, k), R, k), { src: p.src })); }
  return out;
}

const V = new Vector3(), Q = new Quaternion(), E = new Euler(), M = new Matrix4(), S = new Vector3();
export class Pile {
  // R 最多铺多大一圈，k 一粒粒的大小；nook：墙根那堆外面有一圈扒拉开的刨花
  constructor(scene, R, k, nook) {
    this.R = R; this.k = k; this.list = []; this.gone = []; this.group = new Group(); this.mesh = null; this.moving = false; scene.add(this.group);
    if (nook) this.group.add(nookMesh(R));
  }
  // 照账摆好。原来就有、底下没动的，连同它正在做的动作都原样留着；still：不演，直接到位；fade：没了的那几粒缩一下再不见
  set(want, still, fade) {
    const old = this.list, L = heapUp(want, this.R, this.k); let late = 0;
    this.list = L.map((p) => {
      const o = old.find((q) => q.seed === p.seed && q.l === p.l); if (!o) return Object.assign(p, { tone: toneOf(p.l, p.seed) }, still ? {} : { from: { x: p.x, y: p.y + 0.02, z: p.z, q: p.q, s: 0.3 }, t: 0, T: 0.35, hop: 0 });
      o.src = p.src; o.on = p.on; const same = o.x === p.x && o.y === p.y && o.z === p.z && o.q.equals(p.q); if (same) return o;
      const from = still ? null : this.now(o); return Object.assign(o, p, { from: o.held ? null : from, wob: null, t: still ? 0 : -(fade ? 0.18 : 0) - 0.03 * min(8, late++), T: 0.4, hop: 0 }); // 撑着它的那粒没了：轻轻落下去一点。正捧在爪子里的还捧着
    });
    for (const p of this.list) if (p.on) p.on = this.list[L.indexOf(p.on)] || p.on;
    if (fade && !still) for (const o of old) if (!this.list.includes(o)) this.gone.push(Object.assign(o, { wob: null, held: null, from: this.now(o), out: true, t: 0, T: 0.24 }));
    this.build(); this.moving = true;
  }
  // 这会儿在哪儿：半路上 / 躺着，再加上被拱的那一晃。捧在爪子里的由爪子那边画，这儿不露
  now(p) {
    if (p.held) return { x: p.x, y: p.y, z: p.z, q: p.q.clone(), s: 1e-3 };
    const o = { x: p.x, y: p.y, z: p.z, q: p.q.clone(), s: 1 }, a = p.from; if (a) { const e = ease(clamp(p.t / p.T, 0, 1)); if (p.out) return { x: a.x, y: a.y, z: a.z, q: a.q, s: a.s * max(1e-3, 1 - e) }; o.x = a.x + (p.x - a.x) * e; o.y = a.y + (p.y - a.y) * e + 4 * p.hop * e * (1 - e); o.z = a.z + (p.z - a.z) * e; o.q.copy(a.q).slerp(p.q, e); o.s = a.s + (1 - a.s) * e; }
    const w = p.wob; if (w) { const e = sin(PI * min(1, w.t / w.T)) ** 2, s = sin(w.t * w.v); o.y += 0.006 * this.k * e; o.q.multiply(Q.setFromEuler(E.set(w.a * e * s, 0.6 * w.b * e * s, w.b * e * s))); } return o;
  }
  local(at) { this.group.updateMatrixWorld(); return this.group.worldToLocal(new Vector3().copy(at)); }
  world(p) { this.group.updateMatrixWorld(); return Object.assign(this.group.localToWorld(new Vector3(p.x, p.y, p.z)), { q: this.group.getWorldQuaternion(new Quaternion()).multiply(p.q || Q.identity()) }); }
  // 最后落下的那粒从 at（世界坐标，嘴边）滚下来
  fall(at) {
    const p = this.list[this.list.length - 1]; if (!p || this.group.scale.x < 0.9) return; const v = this.local(at);
    Object.assign(p, { from: { x: v.x, y: max(p.h * this.k, v.y), z: v.z, q: new Quaternion().setFromEuler(new Euler(1.2, p.seed, 0.5)), s: 0.75 }, t: 0, T: 0.42, hop: max(0.03, p.y - v.y * 0.5) * 0.7 }); this.moving = true; this.write();
  }
  // 上头一粒都没压着的，离 at 近的排前头。最后落下的那粒总在里面
  loose(at) {
    const v = at && this.local(at), far = (p) => (v ? hypot(p.x - v.x, p.z - v.z) - 0.3 * p.y : -p.y), L = this.list;
    return L.filter((p, i) => { for (let j = i + 1; j < L.length; j++) if (L[j].on === p || hypot(L[j].x - p.x, L[j].z - p.z) < (L[j].r + p.r) * this.k * 0.72) return false; return true; }).sort((a, b) => far(a) - far(b));
  }
  // 鼻子拱一下：嘴边上那几粒原地轻轻晃一晃，从躺着的样子开始，也回到躺着的样子
  jostle(n, at) { for (const p of this.loose(at).slice(0, n)) if (!p.from && !p.wob && !p.held) { p.wob = { t: 0, T: range(0.45, 0.7), v: range(9, 13), a: range(0.07, 0.13) * (random() < 0.5 ? 1 : -1), b: range(0.05, 0.1) }; this.moving = true; } }
  build() {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } const all = [...this.list, ...this.gone]; if (!all.length) return;
    let n = 0, m = 0; for (const p of all) { const q = proto(p.l); p.at = n; n += q.pos.length / 3; m += q.idx.length; }
    const g = new BufferGeometry(), col = new Float32Array(n * 3), idx = new Uint16Array(m); let w = 0;
    for (const p of all) { const q = proto(p.l), c = p.tone, t = [c.r, c.g, c.b]; for (let i = 0; i < q.col.length; i++) col[p.at * 3 + i] = q.col[i] * t[i % 3]; for (const i of q.idx) idx[w++] = i + p.at; }
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(g, material()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.group.add(this.mesh); this.write(true);
  }
  write(all) {
    if (!this.mesh) return; const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal;
    for (const p of this.gone.length ? [...this.list, ...this.gone] : this.list) {
      if (!all && !p.from && !p.wob && !p.held) continue; const q = proto(p.l), s = this.now(p); M.compose(V.set(s.x, s.y, s.z), s.q, S.setScalar(s.s * this.k)); const e = M.elements, A = P.array, B = N.array, f = 1 / (s.s * this.k);
      for (let i = 0, o = p.at * 3; i < q.pos.length; i += 3, o += 3) { const x = q.pos[i], y = q.pos[i + 1], z = q.pos[i + 2], a = q.nor[i] * f, b = q.nor[i + 1] * f, c = q.nor[i + 2] * f; for (let j = 0; j < 3; j++) { A[o + j] = e[j] * x + e[4 + j] * y + e[8 + j] * z + e[12 + j]; B[o + j] = e[j] * a + e[4 + j] * b + e[8 + j] * c; } }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  tick(dt) {
    if (!this.moving) return; let on = false; const end = [];
    for (const p of [...this.list, ...this.gone]) { if (p.from) { p.t += dt; on = true; if (p.t >= p.T) end.push([p, 'from']); } if (p.wob) { p.wob.t += dt; on = true; if (p.wob.t >= p.wob.T) end.push([p, 'wob']); } if (p.held) on = true; }
    for (const [p, k] of end) if (!p.out) { p[k] = null; if (!p.from && !p.wob && !p.held) p.last = true; } this.write();
    const L = end.filter(([p]) => p.last); if (L.length) { for (const [p] of L) p.last = false; this.write(true); } // 收尾：正好落回躺着的样子
    if (this.gone.some((p) => p.t >= p.T)) { this.gone = this.gone.filter((p) => p.t < p.T); this.build(); } this.moving = on;
  }
  get top() { return this.list.reduce((m, p) => max(m, p.y + p.h * this.k), 0); }
}
// 墙根的小坑：刨花往外拨了一圈
function nookMesh(R) {
  const L = [], tones = ['#f6e6c8', '#ecd3a4', '#fdf3df', '#e0c290'];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, d = R * (0.98 + 0.3 * hash(i, 6)), y = 0.012 + 0.05 * hash(i, 7) * (1 - abs(d / R - 1.12) * 4), w = 0.028 + 0.014 * hash(i, 8), c = 0.05 + 0.025 * hash(i, 9), g = new BufferGeometry(), pos = [], idx = [];
    for (let j = 0; j <= 6; j++) { const t = (j / 6 - 0.5) * 2.5; for (const s of [-1, 1]) pos.push(sin(t) * c, c - cos(t) * c, s * w * (1 - 0.35 * (t / 1.25) ** 2)); if (j < 6) idx.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); }
    g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setIndex(idx); g.rotateX((hash(i, 10) - 0.5) * 0.8); g.rotateY(-a + PI / 2 + (hash(i, 11) - 0.5) * 1.1); g.translate(cos(a) * d, y, sin(a) * d); L.push(tint(g, () => tones[i % 4]));
  }
  const q = join(L), g = new BufferGeometry(); for (const [n, k] of [['position', 'pos'], ['normal', 'nor'], ['color', 'col']]) g.setAttribute(n, new BufferAttribute(Float32Array.from(q[k]), 3)); g.setIndex(q.idx);
  const m = new Mesh(g, material()); m.receiveShadow = true; return m;
}

// 镜头从哪边看过来（竖屏多转一点，和 home.js 里一样）
const lookAt = (H) => H.view.az + (innerWidth / innerHeight < 0.85 ? 0.95 : 0);

// —— 一个家的存粮 ——
const ROOMS = { house: { ham: [0.62, -0.74], rat: [0, -1.12] } }; // 哪种窝里堆得下，堆在哪（家具自己的坐标）
const OUT = 0.42; // 墙根那堆占多大一圈
export class Larder {
  constructor(home) {
    this.home = home; this.solo = !!home.data.solo; this.data = home.getHoard?.(home.key) || checkHoard(null, this.solo);
    const k = this.solo ? (home.unit < 0.85 ? 0.92 : 1.12) : 1; this.k = k; this.host = null; this.heap = null; this.keen = 0; this.fed = home.care?.food ?? 1;
    this.piles = { in: new Pile(home.scene, this.solo ? 0.43 * (home.unit / 0.9) : 0.2, k) }; if (this.solo) this.piles.out = new Pile(home.scene, OUT * (home.unit / 0.9), k, true);
    this.settle(); this.tick(0);
  }
  save() { this.home.keepHoard?.(this.home.key); }
  // 屋里那堆这会儿搁在哪儿：没有小木屋的时候，跟墙根的并在一起
  get homeless() { return this.solo && !this.host; }
  // 账上的每一粒落在哪一堆、第几个落下的。at 里没有的是后来添的，搁在上头
  sorted() {
    const d = this.data, o = { in: [], out: [] }, left = { in: 0, out: 0 }, at = d.at && { in: readAt(d.at.in), out: readAt(d.at.out) }, loose = this.homeless, next = (src) => d[src][left[src]++], moved = [];
    if (at?.in && at.out) for (const w of ['in', 'out']) for (const p of at[w]) { const l = next(p.src); if (!l) continue; const to = p.src === 'in' && !loose ? 'in' : 'out'; if (to === w) o[w].push({ ...p, l }); else moved.push({ src: p.src, l, to }); } // 木屋收走了，或者又摆回来了
    for (const p of moved) o[p.to].push({ src: p.src, l: p.l }); for (const src of ['in', 'out']) for (let l; (l = next(src));) o[src === 'in' && !loose ? 'in' : 'out'].push({ src, l });
    return o;
  }
  // 账变了才动，动完记下每一粒的位置。别处改的账（换垫料、你不在的时候）也从这儿看见
  sync(fade = true) {
    const d = this.data, sig = () => [d.in, d.out, d.at?.in, d.at?.out, this.homeless].join('|'); if (this.sig === sig()) return; const L = this.sorted(), first = this.sig === undefined;
    for (const [w, p] of Object.entries(this.piles)) p.set(L[w], first || this.home.still, fade);
    d.at = { in: writeAt(this.piles.in.list), out: this.piles.out ? writeAt(this.piles.out.list) : '' }; if (!d.at.in && !d.at.out) delete d.at; this.sig = sig();
  }
  // 这一粒是它那本账里的第几粒
  index(p) { let i = 0; for (const w of ['in', 'out']) for (const q of this.piles[w]?.list || []) { if (q === p) return i; if (q.src === p.src) i++; } return -1; }
  text(where) { const d = this.data; return where === 'in' ? (this.host ? d.in : '') : (this.host ? '' : d.in) + d.out; }
  left(where) { if (where === 'in') return this.host ? (this.solo ? CAP.in : RAT_CAP) - this.data.in.length : 0; return this.heap ? CAP.out - this.data.out.length : 0; }
  get room() { return max(0, this.left('in')) + (this.solo ? max(0, this.left('out')) : 0); }
  get count() { return total(this.data); }
  // 放哪儿：两堆差不多一起长
  pick() { const a = this.left('in'), b = this.solo ? this.left('out') : 0; if (a <= 0 && b <= 0) return null; if (b <= 0) return 'in'; if (a <= 0) return 'out'; return a / CAP.in + 0.25 * (random() - 0.5) > b / CAP.out ? 'in' : 'out'; }
  has() { return ['in', 'out'].filter((w) => this.piles[w] && this.text(w).length); }
  put(where, l, at) { if (this.left(where) <= 0) return false; this.sync(); this.data[where] += l; this.sync(); if (at) this.piles[where].fall(at); this.save(); return true; }
  // 拿走嘴边一粒没被压着的，别的都不动。返回 { l, seed, from }，seed 定颜色，from 是它原来躺的地方
  take(where, at) { this.sync(); const p = this.piles[where].loose(at)[0]; if (!p) return null; pluck(this.data, p.src, this.index(p)); const from = this.piles[where].world(p); this.sync(false); this.save(); return { l: p.l, seed: p.seed, from }; }
  // 嘴边最好拿的那粒在哪儿（世界坐标）
  handy(where, at) { const p = this.piles[where].loose(at)[0]; return p ? this.piles[where].world(p) : null; }
  // 理粮：挑嘴边一粒没被压着的，给它找个新地方。返回 { p, to, a, b }，a b 是两头的世界坐标；堆太小、没处挪就算了
  plan(where, at) {
    this.sync(); const P = this.piles[where], v = P.local(at); if (P.list.length < 3) return null;
    for (const p of P.loose(at).slice(0, 4)) { if (p.from || p.held || p.wob || hypot(p.x - v.x, p.z - v.z) > 0.42 * this.k) continue; const L = P.list.filter((q) => q !== p), n = choose(L, p.l, p.seed, P.R, this.k, { x: p.x, z: p.z, off: 0.1 * this.k }), to = lay(L, p.l, p.seed, n, P.R, this.k); if (hypot(to.x - v.x, to.z - v.z) < 0.46 * this.k) return { p, where, to, a: P.world(p), b: P.world(to) }; }
    return null;
  }
  holds(m) { return this.piles[m.where].list.includes(m.p); }
  // 捧起来了：堆里先不画它，账还在，半路被叫走也不会丢
  raise({ p, where }) { p.from = p.wob = null; p.held = true; this.piles[where].moving = true; }
  // 从 o（捧着的那个网格）那儿落到新地方。账上挪到最后，因为它现在搁在最上头
  settleDown(m, o) { const { p, to, where } = m, d = this.data, w = d.at && this.holds(m) ? this.index(p) : -1; if (w >= 0) { const mark = writeAt([{ ...p, n: to.n }]); pluck(d, p.src, w); d[p.src] += p.l; d.at[where] += mark; this.sync(false); this.save(); } p.held = true; this.letGo(m, o); }
  // 松开爪子，它落回账上写的那儿
  letGo({ p, where }, o) {
    if (!p.held) return; const P = this.piles[where]; p.held = p.wob = null; P.moving = true; if (this.home.still || !o || P.group.scale.x < 0.9) { p.from = null; P.write(true); return; } P.group.updateMatrixWorld(); o.updateWorldMatrix(true, false);
    const v = P.local(o.getWorldPosition(new Vector3())), q = P.group.getWorldQuaternion(new Quaternion()).invert().multiply(o.getWorldQuaternion(new Quaternion())); Object.assign(p, { from: { x: v.x, y: v.y, z: v.z, q, s: 1 }, t: 0, T: 0.34, hop: 0.025 });
  }

  // 家具动过：木屋还在不在，墙根那堆挪到哪
  settle() {
    const H = this.home; this.host = H.items.filter((f) => ROOMS[f.key]).sort((a, b) => (a.lv || 0) - (b.lv || 0))[0] || null; if (!this.solo) return;
    const near = this.host || H.items.find((f) => f.spots.some((s) => s.act === 'sleep')), spot = this.findNook(near); this.near = near;
    if (!spot) { this.heap = null; return; }
    if (this.heap && spot.x === this.heap.x && spot.z === this.heap.z) { this.heap.spots = spot.spots; return; }
    if (this.heap) this.heap.gone = true; const w = this.piles.out.R / H.unit;
    this.heap = { key: 'hoard', x: spot.x, z: spot.z, r: 0, a: 0, spots: spot.spots, group: this.piles.out.group, def: { name: '存粮', size: [2 * w, 2 * w], solids: [[0, 0, w * 0.8, w * 0.8]], spots: spot.spots } };
  }
  // 挑个角落：挨着木屋的墙根最好，在镜头这一面、离门近，不挡任何一个门口
  findNook(near) {
    const H = this.home, u = H.unit, k = PETS[H.data.pets[0]].scale, r = this.piles.out.R, girth = H.girth(), [W, D] = H.size, items = H.box ? [...H.items, H.box] : H.items, nav = H.deck(0, items, 0.25), c = [];
    const doors = items.flatMap((f) => f.spots.flatMap((s) => [s.from, s.to].filter(Boolean).map((q) => toWorld(f, u, ...q)))), old = nav && doors.map((d) => nav.clearance(d.x, d.z)), az = lookAt(H), home = near && toWorld(near, u, ...near.spots[0].from);
    if (H.box) { const a = H.apron(H.box); nav.solids.push(a); }
    const put = (x, z, bias) => c.push([x, z, bias - 0.22 * (x * sin(az) + z * cos(az)) + (home ? 0.35 * hypot(x - home.x, z - home.z) : 0)]);
    if (near) { const a = H.footprint(near), s = near.def.solids[0], w = (near.r % 2 ? s[3] : s[2]) * u + r + 0.02, d = (near.r % 2 ? s[2] : s[3]) * u + r + 0.02, e = girth + 0.05 - r; for (let t = -1; t <= 1.001; t += 0.125) { put(near.x + t * a.w, near.z + d, 0.12); if (e > 0) put(near.x + t * a.w, near.z + d + e, 0); put(near.x + t * a.w, near.z - d, 2); put(near.x + w, near.z + t * a.d, 0.3); put(near.x - w, near.z + t * a.d, 1); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const e of [0, 0.5, 1]) put(i * (W / 2 - r - 0.05 - e), j * (D / 2 - r - 0.05), 2.5);
    c.sort((a, b) => a[2] - b[2]); if (this.heap && (!home || hypot(this.heap.x - home.x, this.heap.z - home.z) < 2.3 * u / 0.9 + 0.3)) c.unshift([this.heap.x, this.heap.z]);
    const reach = r + 0.95 * k; let tried = 0, best = null, bd = 1e9;
    for (const [x, z, cost = -99] of c) {
      if (cost - 1.2 > bd) break;
      if (nav.clearance(x, z) < r * 0.92 || doors.some((d) => hypot(d.x - x, d.z - z) < r + girth + 0.08)) continue; if (++tried > 60) break;
      const at = { x, z, a: 0, w: r * 0.8, d: r * 0.8 }, full = nav.plus([at]), spots = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = { x: x + sin(a) * reach, z: z + cos(a) * reach }; if (full.clearance(q.x, q.z) < girth + 0.02 || full.clearance(x + sin(a) * (r + 0.42 * k), z + cos(a) * (r + 0.42 * k)) < girth * 0.8) continue; const f = r / u; spots.push({ act: 'hoard', from: [(q.x - x) / u, (q.z - z) / u], seats: [[0, 0, 0, a + PI]], reach: [sin(a) * f * 0.96, 0.13, cos(a) * f * 0.96], taken: [null], door: null, a, side: abs(sin(a - az)) }); }
      if (!spots.length) continue; const see = flood(full, spots[0].from ? { x: x + spots[0].from[0] * u, z: z + spots[0].from[1] * u } : doors[0], girth);
      if (doors.some((d, i) => old[i] >= girth && (full.clearance(d.x, d.z) < girth || !see(d.x, d.z)))) continue;
      const L = spots.filter((s) => see(x + s.from[0] * u, z + s.from[1] * u)).sort((a, b) => b.side - a.side); if (!L.length) continue;
      const v = cost + 1.2 * (1 - L[0].side); if (v < bd) { bd = v; best = { x, z, spots: L }; } // 蹲在旁边、不挡着粮堆的地方最好
    }
    return best;
  }
  tick(dt) {
    const H = this.home, u = H.unit, f = this.host, d = H.getHoard?.(H.key); if (d && d !== this.data) this.data = d; // “从头开始”会换一本账
    this.sync(); for (const p of Object.values(this.piles)) p.tick(dt);
    if (f) { const [x, z] = ROOMS[f.key][this.solo ? 'ham' : 'rat'], q = toWorld(f, u, x, z), g = this.piles.in.group; g.position.set(q.x, f.group.position.y + 0.075 * u, q.z); g.rotation.y = f.a; g.visible = f.group.visible; } else this.piles.in.group.visible = false;
    if (this.solo) { const g = this.piles.out.group, h = this.heap; g.visible = !!h; if (h) { // 家具动了，墙根那堆得换个地方：整堆在原地收起来，再在新地方摆出来，一粒粒的样子不变
      const at = (this.shown ||= { x: h.x, z: h.z, k: 1 }), away = at.x !== h.x || at.z !== h.z; if (away && (H.still || !this.piles.out.list.length || at.k <= 0)) { at.x = h.x; at.z = h.z; if (H.still) at.k = 1; } else at.k = clamp(at.k + (away ? -dt : dt) / 0.2, 0, 1);
      g.scale.setScalar(max(1e-3, ease(at.k))); g.position.set(at.x, H.earth(at.x, at.z) - 0.005, at.z); } }
    const food = H.care.food; if (food > this.fed + 0.12) this.keen = H.time + 70; this.fed = food; // 刚添了粮：赶紧搬
  }
  // 点中了哪一堆。屋里那堆要掀开屋顶才算
  at(px, py) {
    const H = this.home; let best = null, bd = 1e9; if (H.editing) return null;
    for (const [w, p] of Object.entries(this.piles)) { if (!p.group.visible || (w === 'in' && (!p.list.length || !(this.host.open > 0.5)))) continue; const v = p.group.position.clone(); v.y += p.top * 0.5; const [x, y] = H.screen(v), c = H.camera.matrixWorld.elements, [x1, y1] = H.screen(v.addScaledVector(new Vector3(c[0], c[1], c[2]), p.R)), d = hypot(px - x, py - y); if (d < max(w === 'in' ? 16 : 22, hypot(x1 - x, y1 - y) * 1.1) && d < bd) { bd = d; best = w; } }
    return best;
  }
  say(where, name) {
    const spot = this.near ? '墙根' : '角落', t = where && this.text(where);
    if (!this.solo) return t ? `谁藏在窝里的：${sayHoard({ in: this.data.in, out: '' }, 'in', '它们').split('：')[1]}` : '';
    if (!t) return `这儿是${name}存粮的地方，现在空着。碗里有粮，它自己会来搬。`;
    return sayHoard(this.host ? this.data : { in: '', out: this.data.in + this.data.out }, where, name, spot);
  }
}

// —— 给 Home 用的 ——
export const hoarding = {
  openHoard() { this.larder = new Larder(this); this.refresh(); },
  hoardAt(px, py) { return this.larder?.at(px, py) || null; },
  // 掀开屋顶时顺便说一句；换垫料时知道有没有给它留着
  hoardSay(where, name) { return this.larder?.say(where, name) || ''; },
};

// —— 给 Critter 用的 ——
export const hoarder = {
  // 腮帮子里有几粒就鼓多大。塞满了头和肩膀宽出一大圈，再大就进不了门
  cheeks() { const n = this.load?.length || 0; return n ? min(0.95, 0.32 + 0.63 * (n / 5)) : 0; },
  pack(l) { this.load = (this.load || '') + l; this.mind(); },
  mind() { const L = this.home.larder; if (L && this.pet.hamster) { L.data.cheek = this.load; L.save(); } this.rig.cheekGoal = this.cheeks(); },
  // 这会儿想不想搬、想不想吃存粮
  hoardWants() {
    const L = this.home.larder, { food } = this.need; if (!L || this.balked > this.home.time) return {};
    if (!this.pet.hamster) return { raid: L.data.in.length && food < 0.55 && this.den() ? 0.1 : 0 };
    if (this.load !== L.data.cheek) { this.load = L.data.cheek; this.rig.cheekGoal = this.cheeks(); } const n = this.load.length, fill = L.count / (CAP.in + CAP.out), more = this.home.treats.some((t) => !t.by), can = this.home.care.food > KEEP && L.room > 1 && this.home.items.some((f) => f.key === 'bowl');
    return {
      stash: n ? (n >= 4 || !more ? 9 : 2) : 0,
      gather: !n && can ? 0.42 * (this.pet.likes.hoard || 1) * (this.home.night ? 1.25 : 0.9) * (L.keen > this.home.time ? 7 : L.count < 8 ? 2.6 : max(0.15, 1.1 - 1.2 * fill)) : 0,
      raid: !n && L.count > 3 ? 2.4 * (1 - food) ** 2 : 0,
      arrange: !n && L.count > 5 ? 0.2 : 0,
    };
  },
  // 碗边：低头挑一粒，坐起来塞进颊囊，脸一点点鼓起来
  *gather() {
    const L = this.home.larder, all = this.find('eat'), s = pick(all.filter((q) => this.roomy(q))) || pick(all); if (!s || !L) return yield* this.idle(); // 先挑整个身子摆得直的那边：碗和围栏中间窄的地方，得斜着蹭进去
    this.load ??= ''; this.status = '去碗边装粮'; if (!(yield* this.enter(s, 1.7))) return;
    while (this.home.pouring) { this.status = '等着开饭'; this.rig.setPose('sniff', 5); yield; }
    for (let n = min(L.room, CHEEK, 4 + Math.floor(random() * 3)) - this.load.length; n-- > 0 && this.home.care.food > KEEP;) {
      this.status = '在碗里挑粮'; this.action.sniff = 1; yield* this.dip(s, feedReach(s.f, s.s.reach) * this.home.unit); yield* this.wait(range(0.5, 0.8), (t) => { if (this.action.mouth) this.action.mouth.y = this.reachAt.y + 0.02 * sin(t * 9); });
      this.home.haul ? this.home.haul(this.home.key, GRAIN) : this.home.use('food', GRAIN); this.action.sniff = undefined; yield* this.sitByBowl(); yield* this.stuff(fromBowl(), '往腮帮子里塞粮');
    }
    if (!this.load) { this.release(); return; }
    this.status = '拍了拍鼓鼓的脸'; this.rig.setPose('groom', 7); yield* this.wait(0.7); yield* this.sitBack(); this.release(); this.rig.setPose('stand', 7); yield* this.stash(); // 脸还在碗上面就松手，身子会被碗一下弹开：先退一小步
  },
  // 站在这一格、脸对着碗，身后的屁股放得下吗
  roomy({ f, s }) { const u = this.home.unit, P = toWorld(f, u, 0, 0), q = toWorld(f, u, ...s.from), l = hypot(q.x - P.x, q.z - P.z) || 1, d = 1.15 * u + this.front + 0.1 * this.k; return this.nav.clearance(P.x + ((q.x - P.x) / l) * d, P.z + ((q.z - P.z) / l) * d) > 0.7 * this.r; },
  // 守在碗边坐起来：脚不挪，头先抬过碗沿，上半身再立起来。塞完一粒低头就能接着挑
  *sitByBowl() {
    const m = this.action.mouth; this.jam = 0; this.leanOn = false; this.action.paw = null;
    if (m) { m.y += 0.24 * this.home.unit; yield* this.wait(0.16); }
    this.action.over = 0; this.action.mouth = null; this.reachOut = false; this.backing = this.planted = true; // backing：身子还挨着自己这只碗，别把它往外推；planted：往后每挑一粒，身子都不再往前拱、也不转
    this.rig.setPose('sit', 9); yield* this.wait(0.14);
  },
  // 两只前爪捧着往嘴里一推，粒子往腮边一滑就没了
  *stuff(l, say, T = 0.85, i = Math.floor(random() * 99), from = null) {
    if (this.load === undefined) this.load = ''; const k = this.home.larder?.k || 1, m = pieceMesh(l, k, i), size = SHAPES[l].h * k; if (say) this.status = say;
    this.hold(m, false, size); if (from) yield* this.scoop(from); this.rig.setPose('sit', 9); const s0 = m.scale.x, p0 = m.position.clone(), side = random() < 0.5 ? 1 : -1; let in2 = false; this.say('rustle', 0.22);
    yield* this.wait(T, (t) => { const e = ease(clamp((t - 0.32) / (T - 0.36), 0, 1)); m.scale.setScalar(s0 * (1 - 0.8 * e)); m.position.set(side * 0.035 * e, p0.y + 0.015 * e, p0.z - 0.075 * e); this.rig.lookPitch += 0.006 * sin(t * 26); if (e > 0.5 && !in2) { in2 = true; this.pack(l); } });
    if (!in2) this.pack(l); this.drop();
  },
  // 嘴凑到要拿的那一粒跟前
  *sniffOut(w, to) { const L = this.home.larder, m = this.action.mouth, v = m && (to || L.handy(w, this.rig.mouthPoint())); if (!v) return; const { x, z } = m, far = () => { const p = this.rig.mouthPoint(); return hypot(p.x - v.x, p.z - v.z); }; for (let t = 0; t < 0.3 || (this.reachOut && t < 0.9 && far() > 0.07 * L.k);) { t += yield; const e = ease(min(1, t / 0.3)); m.x = x + (v.x - x) * e; m.z = z + (v.z - z) * e; } },
  // 头还低着，先把那一粒拨到爪子里，再坐起来
  *scoop(from) { const lift = this.lifted(from); yield* this.wait(0.26, lift); this.action.mouth = null; this.reachOut = false; this.backing = true; }, // backing：身子还挨着粮堆，坐起来的时候别被它一下弹开
  // 刚拿起来的那一粒，从原来躺的地方起，跟着爪子到嘴边
  lifted(from) {
    const m = this.prop, T = 0.24; if (!from || !m) return () => {}; const p0 = m.position.clone(), q0 = m.quaternion.clone(), v = new Vector3(), q = new Quaternion(); m.parent.updateWorldMatrix(true, false); const go = (t) => { const e = ease(min(1, t / T)); if (e < 1) { m.position.copy(m.parent.worldToLocal(v.copy(from))).lerp(p0, e); if (from.q) m.quaternion.copy(m.parent.getWorldQuaternion(q).invert().multiply(from.q)).slerp(q0, e); } else if (t < T + 0.1) { m.position.copy(p0); m.quaternion.copy(q0); } }; go(0); return go;
  },
  // 鼓着脸回家，吐出来码好
  *stash() {
    const L = this.home.larder; if (!L || !this.load) { this.rig.cheekGoal = this.cheeks(); return; } let w = L.pick();
    if (!w) { this.status = '存粮放不下了，先自己吃'; this.rig.setPose('sit', 5); this.say('gnaw', 0.4); yield* this.wait(2.4); this.load = this.load.slice(1); this.mind(); this.need.food = min(1, this.need.food + 0.15); return; }
    this.status = '鼓着腮帮子往家搬粮'; this.mark('pouch'); const n = this.load.length;
    let ok = yield* this.toHoard(w, 1.7); if (!ok) { const o = w === 'in' ? 'out' : 'in'; if (L.left(o) > 0) ok = yield* this.toHoard((w = o), 1.6); } if (!ok) { this.balked = this.home.time + 25; return yield* this.idle(); } // 家具挡着过不去，过会儿再说
    try {
      const u = this.home.unit; this.status = w === 'in' ? '在屋里把粮推出来' : '在墙根把粮推出来'; const at = this.action.mouth && { ...this.action.mouth }; this.action.mouth = null; this.reachOut = false; this.backing = true; this.rig.setPose('empty', 7); yield* this.wait(0.4); // 半坐起来，两只前爪才够得着腮帮子
      while (this.load && L.left(w) > 0) {
        let out = false; const T = range(0.5, 0.66), mw = this.load[0];
        // 前爪从腮后往前推，推到嘴边掉出来一粒
        yield* this.wait(T, (t) => {
          const e = ease(min(1, t / (T * 0.6))), back = t > T * 0.7 ? ease((t - T * 0.7) / (T * 0.3)) : 0, q = e * (1 - back), rig = this.rig;
          this.action.paw = [-1, 1].map((d) => { const p = rig.cheekAt(d, 0.45 * q), dir = rig.fwd[4].clone().multiplyScalar(0.8).add(rig.up[4]); dir.addScaledVector(p.up, -dir.dot(p.up)).normalize(); return Object.assign(p.addScaledVector(dir, -0.05 * this.k), { dir, cheek: true }); }); this.rig.lookPitch += 0.01 * sin(t * 18); this.shutTo = 0.35;
          if (!out && t > T * 0.55) { out = true; this.load = this.load.slice(1); L.put(w, mw, this.rig.mouthPoint()); this.mind(); this.say('rustle', 0.26); }
        });
        if (!out) { this.load = this.load.slice(1); L.put(w, mw, this.rig.mouthPoint()); this.mind(); }
      }
      this.action.paw = null; this.shutTo = undefined; this.action.mouth = at; this.reachOut = w === 'out' && !!at; this.rig.setPose('bowl', 6); yield* this.wait(0.35); this.status = '把存粮拱整齐'; this.action.sniff = 1; const m = this.action.mouth, x = m?.x, z = m?.z, cx = cos(this.h), cz = -sin(this.h);
      yield* this.wait(1.5, (t, dt) => { if (m) { const o = 0.09 * u * sin(t * 4.4); m.x = x + cx * o; m.z = z + cz * o; } if (t % 0.5 < dt && !this.home.still) L.piles[w].jostle(2, this.rig.mouthPoint()); });
      this.tell('hoard', { item: w === 'in' ? L.host?.key : 'hoard', n });
    } finally { this.action.paw = null; this.shutTo = undefined; this.action.sniff = undefined; if (L.host) L.host.peek = 0; }
    yield* this.fromHoard(w);
  },
  // 走到存粮跟前，嘴凑到堆边。屋里：从睡的位子把身子伸直、脸朝着粮
  *toHoard(w, speed = 1.4) {
    const L = this.home.larder, u = this.home.unit; if (w === 'out') {
      if (!L.heap) return false; const az = lookAt(this.home), side = (s) => abs(sin(s.a - az)) - (cos(s.a - az) > 0.8 ? 0.3 : 0), s = L.heap.spots.filter((s) => !s.taken[0] && this.home.usable(L.heap, s)).sort((a, b) => side(b) - side(a))[0]; if (!s) return false; const q = { f: L.heap, s, seat: s.seats[0], i: 0 };
      if (!(yield* this.enter(q, speed))) return false; this.reach(q); this.rig.setPose('bowl', 7); yield* this.wait(0.9); return true;
    }
    const f = L.host, q = f && this.find('sleep', (o) => o === f)[0]; if (!q || !(yield* this.enter(q, speed))) return false; if (f !== L.host) return false;
    f.peek = 0.88; const [x, z] = ROOMS[f.key].ham, R = L.piles.in.R, at = toWorld(f, u, x - (R * 0.92) / u, z), h = f.a + PI / 2, d = this.nose + 0.02;
    yield* this.shuffle(at.x - sin(h) * d, at.z - cos(h) * d, h, 0); this.action.mouth = { x: at.x, y: f.group.position.y + 0.13 * u, z: at.z }; return true;
  },
  *fromHoard(w) {
    const L = this.home.larder; if (w === 'out') { yield* this.sitBack(); this.release(); return; }
    this.action.mouth = null; const q = this.inside; if (!q) return; const u = this.home.unit, P = toWorld(q.f, u, q.seat[0], q.seat[2]), c = q.s.ways?.[q.i]?.curl || 0; if (L.host) L.host.peek = 0;
    this.rig.setPose('crouch', 5); yield* this.shuffle(P.x, P.z, q.f.a + q.seat[3], c * 2.6);
  },
  // 在屋里挪一挪：身子一边走一边伸直（或者盘回去）
  *shuffle(x, z, h, bend, T = 0.85) {
    this.rig.setPose('crouch', 7); const x0 = this.c.x, z0 = this.c.z, h0 = this.h, dh = wrap(h - h0), b0 = this.bend; this.bendTo = null;
    yield* this.wait(T, (t) => { const e = ease(min(1, t / T)); this.c.x = x0 + (x - x0) * e; this.c.z = z0 + (z - z0) * e; this.h = h0 + dh * e; this.bend = b0 + (bend - b0) * e; }); this.bendTo = this.bend;
  },
  // 自己去吃一点存粮
  *raid() {
    const L = this.home.larder; if (!this.pet.hamster) return yield* this.ratRaid(); const w = L && pick(L.has()); if (!w) return yield* this.idle();
    this.status = '去翻存粮'; if (!(yield* this.toHoard(w))) { this.balked = this.home.time + 25; return yield* this.idle(); }
    try {
      for (let n = 1 + (random() < 0.5); n-- && L.text(w);) {
        const at = this.action.mouth && { ...this.action.mouth }; this.status = '在存粮里挑一粒'; this.action.sniff = 1; yield* this.wait(range(0.7, 1.2), (t, dt) => { if (t % 0.45 < dt && !this.home.still) L.piles[w].jostle(1, this.rig.mouthPoint()); });
        yield* this.sniffOut(w); const g = L.take(w, this.rig.mouthPoint()); if (!g) break; const { l } = g; this.action.sniff = undefined; this.status = `抱着存下的${PIECES[l].key === 'kibble' ? '粮' : PIECES[l].name}吃`;
        this.hold(pieceMesh(l, L.k, g.seed), false, SHAPES[l].h * L.k); yield* this.scoop(g.from); this.rig.setPose('sit', 7); this.say('gnaw', 0.5); const m = this.prop, s0 = m.scale.x, T = range(3, 4.6); yield* this.wait(T, (t) => m.scale.setScalar(s0 * max(0.25, 1 - t / T))); this.drop();
        this.need.food = min(1, this.need.food + 0.28); if (n) { this.action.mouth = at; this.reachOut = w === 'out'; this.rig.setPose('bowl', 6); }
      }
      this.tell('eat', { item: 'hoard' });
    } finally { if (L.host) L.host.peek = 0; }
    yield* this.fromHoard(w);
  },
  // 过一阵理一理：拱拱匀，或者从墙根往屋里倒腾几粒
  *arrange() {
    const L = this.home.larder, w = L && pick(L.has()); if (!w) return yield* this.idle(); const move = w === 'out' && L.data.out.length > 7 && L.left('in') > 3 && random() < 0.6;
    this.status = '去看看存粮'; if (!(yield* this.toHoard(w))) { this.balked = this.home.time + 25; return yield* this.idle(); }
    if (move) {
      this.status = '把墙根的粮往屋里搬'; this.load ??= ''; const at = { ...this.action.mouth };
      for (let n = 3; n-- && L.data.out;) { this.action.mouth = { ...at }; this.rig.setPose('bowl', 8); yield* this.wait(0.55); yield* this.sniffOut('out'); const g = L.take('out', this.rig.mouthPoint()); if (g) yield* this.stuff(g.l, null, 0.75, g.seed, g.from); this.action.mouth = null; }
      yield* this.sitBack(); this.release(); return yield* this.stash();
    }
    try {
      this.status = '在理存粮'; const { x, z } = this.action.mouth, cx = cos(this.h), cz = -sin(this.h);
      for (let n = 2 + (random() < 0.5); n--;) { // 闻一圈，挑一粒挪一挪
        const m = this.action.mouth; this.action.sniff = 1; yield* this.wait(range(0.9, 1.4), (t, dt) => { const o = 0.07 * this.home.unit * sin(t * 3.6) * min(1, 2 * t); m.x = x + cx * o; m.z = z + cz * o; if (t % 0.7 < dt && t > 0.2 && !this.home.still) L.piles[w].jostle(1, this.rig.mouthPoint()); }); this.action.sniff = undefined; yield* this.tidyOne(w);
      }
    } finally { this.action.sniff = undefined; this.action.paw = null; if (L.host) L.host.peek = 0; }
    yield* this.fromHoard(w);
  },
  // 两只前爪捧起一粒，坐起来闻闻，再低头放到旁边。别的粮一粒都不动
  *tidyOne(w) {
    const L = this.home.larder, at = { ...this.action.mouth }, g = L.plan(w, this.rig.mouthPoint()); if (!g) return; let o = null;
    try {
      yield* this.sniffOut(w, g.a); if (!L.holds(g)) return; this.hold(pieceMesh(g.p.l, L.k, g.p.seed), false, SHAPES[g.p.l].h * L.k); o = this.prop; L.raise(g); this.say('rustle', 0.16); yield* this.scoop(g.a); this.rig.setPose('sit', 7);
      yield* this.wait(range(0.9, 1.3), (t) => { this.rig.lookPitch += 0.008 * sin(t * 20); }); this.action.mouth = { ...at, x: at.x + 0.5 * (g.b.x - at.x), z: at.z + 0.5 * (g.b.z - at.z) }; this.reachOut = w === 'out'; this.rig.setPose('bowl', 6); const P = L.piles[w], v = new Vector3(), low = SHAPES[g.p.l].h * L.k + 0.05; for (let t = 0; t < 0.5 && (t < 0.1 || P.local(o.getWorldPosition(v)).y > low);) t += yield; // 快挨着地就松开
      L.settleDown(g, o); this.drop(); this.say('rustle', 0.16); yield* this.wait(0.45);
    } finally { if (g.p.held) L.letGo(g, o); if (this.prop === o) this.drop(); this.action.mouth = at; this.reachOut = w === 'out'; }
  },

  // —— 大鼠 —— 叼着藏进窝里，一共也就几颗。窝里得没有别的鼠，才转得开身
  den() { const L = this.home.larder, f = L?.host; if (!f || (f.lv || 0) !== this.lv) return null; const s = f.spots[0]; return s.taken.some(Boolean) || !this.home.usable(f, s) ? null : { f, s, seat: s.seats[0], i: 0 }; },
  mayHide(kind) { const L = this.home.larder; return !!L && !this.pet.hamster && ['seed', 'corn', 'pea'].includes(kind) && L.data.in.length < RAT_CAP && random() < 0.22 && !!this.den(); },
  // 返回藏好了没有；没进成就还叼着，接着啃
  *tuck(kind) {
    const L = this.home.larder; let ok = false; this.status = '叼着零食往窝里藏';
    yield* this.poke(2, function* () { if (!this.prop) return; this.drop(); L.put('in', letterOf(kind), this.rig.mouthPoint()); ok = true; this.say('rustle', 0.4); this.status = '把零食藏进窝角'; yield* this.wait(1.3, (t) => { this.rig.lookPitch += 0.012 * sin(t * 14); }); this.tell('stash', { item: L.host?.key, food: kind }); });
    return ok;
  },
  *ratRaid() {
    const L = this.home.larder; let l = '', seed = 0; this.status = '想起窝里藏着吃的';
    yield* this.poke(1.5, function* () { this.action.sniff = 1; yield* this.wait(0.8); this.action.sniff = undefined; const g = L.take('in', this.rig.mouthPoint()); if (g) { ({ l, seed } = g); this.hold(pieceMesh(l, 1, seed), true, SHAPES[l].h); } });
    if (!l || !this.prop) return; this.drop(); // 退到外面再坐起来吃
    this.status = '翻出藏着的零食吃'; this.hold(pieceMesh(l, 1, seed), false, SHAPES[l].h); this.rig.setPose('sit', 6); this.say('gnaw', 0.5); const m = this.prop, s0 = m.scale.x; yield* this.wait(4, (t) => m.scale.setScalar(s0 * max(0.25, 1 - t / 4))); this.drop(); this.need.food = min(1, this.need.food + 0.2); this.tell('eat', { item: 'hoard' });
  },
  // 大鼠身子长，在窝里转不开：从门口把上半身探进去，够到最里头，再倒着退出来
  *poke(speed, act) {
    const q = this.den(); if (!q) return; const { f, s } = q, u = this.home.unit, door = toWorld(f, u, ...s.from), hole = toWorld(f, u, 0, 1.4), end = toWorld(f, u, ...ROOMS[f.key].rat), pts = [hole, end];
    const stand = this.standFor(pts, door, this.home.navs[f.lv || 0]); if (!(yield* this.goTo(stand.x, stand.z, { speed, lv: f.lv || 0 })) || f.gone || s.door || s.taken.some(Boolean)) return;
    s.taken.fill(this); s.door = this; const y0 = this.c.y;
    try {
      this.rig.setPose('stand', 8); if (!(yield* this.line(pts)) || f.gone) return; this.busy = this.denned = true; f.peek = 0.88;
      const x = this.c.x, z = this.c.z, d = hypot(end.x - x, end.z - z), ux = (end.x - x) / d, uz = (end.z - z) / d, go = max(0, d - this.nose - 0.14), T = go / (0.95 * this.k), at = (k) => { this.c.x = x + ux * go * k; this.c.z = z + uz * go * k; this.c.y = y0 + 0.07 * u * min(1, 2 * k); };
      yield* this.wait(T, (t) => at(ease(min(1, t / T)))); this.action.mouth = { x: end.x, y: f.group.position.y + 0.14 * u, z: end.z }; this.rig.setPose('bowl', 7); yield* this.wait(0.5);
      yield* act.call(this); this.action.mouth = null; this.rig.setPose('stand', 7); yield* this.wait(1.2 * T, (t) => at(1 - ease(min(1, t / (1.2 * T))))); this.c.y = y0;
    } finally { this.busy = this.denned = false; this.c.y = y0; this.action.mouth = null; f.peek = 0; for (let i = 0; i < s.taken.length; i++) if (s.taken[i] === this) s.taken[i] = null; if (s.door === this) s.door = null; }
  },
};
