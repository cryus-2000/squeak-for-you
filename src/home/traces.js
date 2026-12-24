// 过日子留下的痕迹：纸巾窝越铺越厚、树枝越啃越短、纸箱多了牙印、土盆刨得坑坑洼洼、豌豆捞一颗少一颗、谷穗吃秃、地上的瓜子壳。
// 量记在那件家具身上（nest、worn，随布置一起存），地上的记在 marks 里。画面只照着这几个数画，所以刷新以后还是老样子。
import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Path, PlaneGeometry, Quaternion, Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { materials } from './furniture.js';
import { yOf } from './decks.js';
import { batch } from './util.js';

const { sin, cos, min, max, abs, hypot, PI, floor, round, exp, sqrt, sign } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (t) => t * t * (3 - 2 * t);
// 固定的乱数：同一件、同一个编号，每回都长一个样
const dice = (n) => { const q = sin(n * 127.1 + 11.7) * 43758.5453; return q - floor(q); };
export const NEST = 36, HUSKS = 28;
// 用到头是多少下。树枝、豌豆、谷穗会换新的，纸箱的牙印一直在
export const WORN = { chew: 36, box: 20, dig: 40, sand: 40, peas: 7, millet: 14 };
const O = new Object3D(), C = new Color(), V = new Vector3(), Q = new Quaternion(), HIDE = new Matrix4().makeScale(0, 0, 0);
let kit;
function supplies() {
  if (kit) return kit; const M = materials(), std = (o) => new MeshStandardMaterial({ roughness: 1, ...o });
  // 撕下来的一条纸巾：两头卷一点，中间拱着
  const strip = new PlaneGeometry(0.78, 0.2, 12, 2); strip.rotateX(-PI / 2);
  { const p = strip.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * 0.94, 0.045 * sin(x * 10 + 0.6) + 0.05 * (x / 0.39) ** 2 + 0.03 * sin(z * 16 + x * 7), z * (1 + 0.25 * sin(x * 13)) + 0.05 * sin(x * 6)); } strip.computeVertexNormals(); }
  const husk = new SphereGeometry(1, 10, 5, 0, PI * 2, 0, PI / 2); husk.scale(0.036, 0.02, 0.078); // 半个瓜子壳
  const crumb = new SphereGeometry(1, 5, 3); crumb.scale(0.034, 0.014, 0.022);
  return (kit = { M, strip, husk, crumb, tissue: std({ side: DoubleSide }), shell: std({ side: DoubleSide }), bit: std({}), pale: std({ color: 0xd9ac74, roughness: 0.9 }) });
}
const many = (geo, mat, n) => { const m = batch(new InstancedMesh(geo, mat, n)); m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, C.set(0xffffff)); } return m; };
const putAt = (m, i, x, y, z, rx, ry, rz, s = 1) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz, 'YXZ'); O.scale.setScalar(max(1e-4, s)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
const matrix = (x, y, z, a, b, c) => { O.position.set(x, y, z); O.rotation.set(a, b, c, 'XYZ'); O.scale.setScalar(1); O.updateMatrix(); return O.matrix; };
const plain = (uv) => { for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35); }; // 木纹按真实尺寸铺

// —— 纸巾窝 ——  第 i 条放哪儿：[x, y, z, 前倾, 朝向, 侧倾, 大小, 贴着圈沿往外翻多少]。先铺底，再往四边堆，多了从门口、窗洞、窝边溢出来
const LAY = {
  house(i) {
    const a = dice(i), b = dice(i + 50), c = dice(i + 90), k = i % 4, n = floor(i / 4);
    if (k === 1 && n < 8) return [(a - 0.5) * 0.86, 0.075 + 0.012 * n, 1.02 + 0.09 * n - 0.36 * (n > 4) + 0.1 * b, 0, a * 6, 0, 0.72]; // 门槛上露出来的
    if (k === 3 && n < 7) { const s = n % 2 ? -1 : 1; return [s * (1.63 + 0.02 * n), 0.74 + 0.035 * (n >> 1), (a - 0.5) * 0.24, 0.35 * (b - 0.5), 0.35 * (c - 0.5), s * -(0.55 + 0.25 * b), 0.62]; } // 窗洞里搭出来的
    const e = i * 2.4, r = 0.2 + 0.75 * a, x = sin(e) * 1.32 * r, z = cos(e) * 0.95 * r - 0.16, up = max(0, max(abs(x) / 1.4, abs(z) / 1.1) - 0.6);
    return [x, 0.085 + 0.006 * i + up * (0.1 + 0.005 * i), z, up * -1.4 * sign(z), a * 6, up * 1.2 * sign(x), 0.85];
  },
  bed(i) {
    // 正面是进出的地方，留一个口子不堆
    const a = dice(i + 7), b = dice(i + 31), t = ((i * 0.618) % 1) * 2 - 1, g = PI + t * (PI - 0.75), k = i % 3;
    if (k < 2) { const f = (k ? 1.9 : 1.35) + 0.35 * a + 0.1 * sin(i), r = 1.14 + 0.305 * cos(f), y = 0.24 + 0.305 * sin(f) - 0.012; return [sin(g) * r, y, cos(g) * r, 0, g + 0.5 * (b - 0.5), 0, 0.78, f - PI / 2]; } // 搭在圈沿上
    const r = 0.62 + 0.26 * a; return [sin(g) * r, 0.17 + 0.004 * i, cos(g) * r, 0, a * 6, 0, 0.7]; // 窝里垫着的
  },
};
const WHITE = [0xffffff, 0xfdf9f1, 0xf6f0e4, 0xffffff];
LAY.pocket = LAY.mushroom = LAY.teapot = (i) => { const a = i * 2.4, r = 0.18 + 0.56 * ((i * 0.37) % 1), up = max(0, r - 0.5); return [cos(a) * r, 0.065 + 0.004 * i + up * 0.2, sin(a) * r * 0.8, up * -1.2 * sin(a), a * 1.7, up * 1.2 * cos(a), 0.72]; }; // 小的窝：只在里面垫一圈
class Nest {
  constructor(f, solo) { this.f = f; this.keep = f.key !== 'house' ? null : solo ? [0.62, -0.74, 0.62] : [0, -1.12, 0.34]; this.m = many(supplies().strip, kit.tissue, NEST); this.m.castShadow = true; f.group.add(this.m); this.pop = []; this.n = 0; }
  one(i, e = 1) { // e：刚搁下的那条，从高一点的地方落稳
    let [x, y, z, rx, ry, rz, s, lean = 0] = LAY[this.f.key](i); const h = 0.35 * (1 - e), k = s * (0.5 + 0.5 * e);
    if (this.keep && z < 0.4) { const [a, b, r] = this.keep, d = hypot(x - a, z - b); if (d < r) { const t = d > 0.02 ? Math.atan2(z - b, x - a) : 2; x = clamp(a + cos(t) * r, -1.25, 1.25); z = clamp(b + sin(t) * r, -1.05, 1); if (hypot(x - a, z - b) < r * 0.9) { x = a - r; z = b + 0.35 * dice(i); } } } // 存粮的那个角不铺，不然粮就埋住了
    if (lean) { O.position.set(x, y + h, z); O.quaternion.setFromAxisAngle(V.set(0, 1, 0), ry); O.quaternion.multiply(Q.setFromAxisAngle(V.set(1, 0, 0), -lean)); O.scale.setScalar(k); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); } else putAt(this.m, i, x, y + h, z, rx, ry, rz, k);
    this.m.setColorAt(i, C.set(WHITE[i % 4]));
  }
  set(n) { this.n = clamp(n, 0, NEST); for (let i = 0; i < this.n; i++) this.one(i); this.done(); return this; }
  add() { const i = this.n < NEST ? this.n++ : floor(Math.random() * NEST); this.pop.push([i, 0]); this.one(i, 0); this.done(); } // 满了就把旧的翻一翻
  done() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  step(dt) { if (!this.pop.length) return; for (const p of this.pop) { p[1] = min(1, p[1] + dt * 1.8); this.one(p[0], 1 - (1 - p[1]) ** 2); } this.pop = this.pop.filter((p) => p[1] < 1); this.done(); }
}

// —— 掉在旁边的碎屑 ——  w、d 是那件东西的半宽半深，撒在它外面一圈
class Bits {
  constructor(f, colors, w, d, n) {
    this.m = many(supplies().crumb, kit.bit, n); f.group.add(this.m); this.full = n; this.m.count = 0;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + dice(i), r = 1.0 + 0.3 * dice(i + 3) ** 1.5, c = cos(a), s = sin(a), q = (abs(c) ** 5 + abs(s) ** 5) ** -0.2; putAt(this.m, i, c * q * w * r, 0.016, s * q * d * r, 0.3 * dice(i + 5), dice(i + 9) * 6, 0, 0.8 + 0.9 * dice(i + 13)); this.m.setColorAt(i, C.set(colors[i % colors.length])); }
  }
  show(k) { this.m.count = round(this.full * clamp(k)); }
}

// —— 苹果枝 ——  皮是皮，芯是芯：啃过的地方皮没了，露出浅色的木头，中间越来越细，一头也慢慢短下去。每款有哪几根见 pieces-play.js 的 sticks
function rod(pts, R, w, seed, bark) { // 右头挂着果子花叶，只从中间和左头啃
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), N = 46, S = 12, t0 = 0.06 * w, t1 = 1, pos = [], uv = [], idx = [], p = new Vector3(), t = new Vector3(), a = new Vector3(), b = new Vector3();
  for (let j = 0; j <= N; j++) {
    const e = j / N, u = t0 + (t1 - t0) * e; curve.getPoint(u, p); curve.getTangent(u, t); a.set(0, 1, 0).cross(t).normalize(); b.crossVectors(t, a);
    const near = exp(-(((p.x - 0.14 + 0.2 * (seed % 5)) / (0.14 + 0.24 * w)) ** 2)) * (0.8 + 0.2 * sin(p.x * 13 + seed)), end = exp(-e * 13) * min(1, w * 2.2), cap = j === 0 || j === N ? 0 : 1;
    for (let i = 0; i <= S; i++) {
      const g = (i / S) * PI * 2, bite = 0.5 + 0.5 * sin(p.x * 41 + g * 3 + seed) * cos(g * 2 - p.x * 23), thin = clamp(near * (0.25 + 0.75 * w) * 0.9 + end * 0.45);
      const core = R * (0.95 - 0.42 * thin * smooth(min(1, w * 1.6)) - 0.07 * bite * thin), skin = R * (1.02 - 1.25 * clamp((near * 1.25 + end * 0.6) * min(1, w * 5) - 0.42 + 0.26 * bite * min(1, w * 5), 0, 0.8)), r = cap * (bark ? skin : core);
      pos.push(p.x + (a.x * cos(g) + b.x * sin(g)) * r, p.y + (a.y * cos(g) + b.y * sin(g)) * r, p.z + (a.z * cos(g) + b.z * sin(g)) * r); uv.push(u * 1.6, i / S);
      if (j < N && i < S) { const k = j * (S + 1) + i; idx.push(k, k + 1, k + S + 1, k + 1, k + S + 2, k + S + 1); }
    }
  }
  const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return q;
}
class Branch {
  constructor(f) {
    supplies(); const g = f.group, { sticks, twigs } = g.userData; this.sticks = sticks.list; this.twigs = twigs;
    [this.bark, this.core] = [sticks.bark, kit.pale].map((m) => { const o = new Mesh(new BufferGeometry(), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; });
    this.bits = new Bits(f, [0xf3dcae, 0xe6c28a, 0x9a7048, 0xf7e6c4], 0.8, 0.32, 34); this.draw(f.worn || 0);
  }
  draw(n) {
    const k = Math.ceil(n / 3) * 3; this.bits.show(n / WORN.chew); if (k === this.at) return; this.at = k; const w = k / WORN.chew;
    for (const m of this.twigs) m.visible = !k; this.bark.visible = this.core.visible = !!k; if (!k) return;
    for (const [m, bark] of [[this.bark, true], [this.core, false]]) { m.geometry.dispose(); m.geometry = mergeGeometries(this.sticks.map(([p, r], i) => rod(p, r, w * (i ? 0.92 : 1), i * 2, bark))); }
  }
}

// —— 纸箱 ——  门洞、窗洞、上沿被一口一口啃出缺口
class Carton {
  constructor(f) { this.f = f; this.bits = new Bits(f, [0xd9b27f, 0xc99e6b, 0xe6c899], 1.28, 1.08, 30); this.draw(f.worn || 0); }
  draw(n) {
    this.bits.show(n / WORN.box); const k = Math.ceil(n / 2) * 2; if (k === (this.at || 0)) return; this.at = k;
    const g = this.f.group, { M, F, S, onto } = g.userData.card, w = 2.5, d = 2.1, h = 1.3, L = []; for (const o of [...g.children]) if (o.isMesh && o.material === M) { g.remove(o); o.geometry.dispose(); }
    // 沿着一条边走，挨着缺口的地方往里让。bites: [位置, 半宽, 深]
    const bitten = (B, s) => { let v = 0; for (const [c, r, deep] of B) { const q = abs(s - c) / r; if (q < 1) v = max(v, deep * sqrt(1 - q * q) * (1 - 0.16 * abs(sin(s * 42)))); } return v; };
    const door = [], some = (seed, m, [a, b], big = 1) => Array.from({ length: m }, (_, i) => [a + (b - a) * dice(seed + i * 3), 0.09 + 0.06 * dice(seed + i * 5), big * (0.05 + 0.07 * dice(seed + i * 7))]);
    const wall = (W, hole, top, x, z, ry) => {
      const s = new Shape(), N = 70; s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); for (let i = 0; i <= N; i++) { const u = W / 2 - (W * i) / N; s.lineTo(u, h - (abs(u) > W / 2 - 0.02 ? 0 : bitten(top, u))); } s.closePath(); if (hole) s.holes.push(new Path(hole));
      const e = new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); e.translate(0, 0, -0.025); onto({ geometry: e }, W, h, hole === door ? F : S); e.applyMatrix4(matrix(x, 0, z, 0, ry, 0)); e.clearGroups(); L.push(e);
    };
    // 门：两条直边加一道拱，s 是沿边走过的长度
    const r = 0.52, y0 = 0.55, up = y0 - 0.02, len = 2 * up + PI * r, B = some(1, round(k * 0.55), [0.12, len - 0.1], 1.15);
    for (let i = 0; i <= 90; i++) { const s = (i / 90) * len, v = bitten(B, s), a = PI - (s - up) / r; door.push(s < up ? new Vector2(-r - v, 0.02 + s) : s < up + PI * r ? new Vector2(cos(a) * (r + v), y0 + sin(a) * (r + v)) : new Vector2(r + v, max(0.02, y0 - (s - up - PI * r)))); }
    wall(w, door, some(40, round(k * 0.2), [-1, 1]), 0, d / 2, 0); wall(w, null, [], 0, -d / 2, 0);
    for (const e of [-1, 1]) { const q = [], b = some(60 + e, round(k * 0.22), [0, 5.6]); for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2, R = 0.26 + bitten(b, a * 0.9); q.push(new Vector2(0.2 * e + cos(a) * R, 0.85 + sin(a) * R)); } wall(d, q, some(80 + e, round(k * 0.12), [-0.8, 0.8]), (e * w) / 2, 0, PI / 2); }
    { const q = new ExtrudeGeometry(new Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new Vector2((x * w) / 2, (y * d) / 2))), { depth: 0.03, bevelEnabled: false }); q.rotateX(-PI / 2); q.clearGroups(); const v = q.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, 0.45 + v.getX(i) * 0.016, 0.02); L.push(q); }
    const m = new Mesh(mergeGeometries(L), M); m.castShadow = m.receiveShadow = true; g.add(m); for (const q of L) q.dispose();
  }
}

// —— 土盆、沙盆 ——  刨几回就有几个坑，土翻到边上、撒到外面；换垫料的时候顺手耙平
class Tray {
  constructor(f) {
    const dirt = f.key === 'dig'; this.f = f; this.mesh = f.group.userData.bed; this.p0 = this.mesh.geometry.attributes.position.array.slice();
    this.bits = new Bits(f, dirt ? [0x6d4a30, 0x8d6644, 0x4b301d] : [0xf3e6c8, 0xe2cfa2, 0xfff4dc], 1.4, 1.15, 60); this.at = this.now = f.worn || 0; this.shape();
  }
  draw(n) { this.at = n; }
  shape() {
    const n = this.now, p = this.mesh.geometry.attributes.position, A = this.p0; this.bits.show(n / WORN[this.f.key]);
    for (let i = 0; i < p.count; i++) {
      const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2]; let v = 0;
      for (let k = 0; k < 14 && k < n; k++) { const w = min(1, n - k), q = hypot(x - (dice(k + 2) - 0.5) * 1.9, z - (dice(k + 22) - 0.5) * 1.35) / (0.2 + 0.16 * dice(k + 42)); v += w * (q < 1 ? -0.085 * (1 - q * q) : q < 1.8 ? 0.05 * sin(((q - 1) / 0.8) * PI) : 0); }
      const edge = max(abs(x) / 1.28, abs(z) / 1.03); p.setY(i, y + clamp(v, -0.1, 0.06) + min(1, n / 26) * 0.17 * smooth(clamp((edge - 0.7) / 0.3)) * (0.55 + 0.45 * sin(x * 3.1 + 1) * cos(z * 2.7)) * (z < -0.55 ? 0.3 : 1)); // 后排摆着东西，别埋了
    }
    p.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
  step(dt) { if (this.now === this.at) return; const d = this.at - this.now; this.now = abs(d) < 0.01 ? this.at : this.now + sign(d) * min(abs(d), dt * (d > 0 ? 0.8 : 45)); this.shape(); }
}

// —— 豌豆 ——  捞走一颗少一颗。剩两颗的时候再捞，过一会儿从盆底又浮上来一颗
class Peas {
  constructor(f) { this.L = f.group.userData.peas.slice(0, 3); this.wait = 0; this.n = f.worn || 0; this.step(0); } // 三颗并成一块，一颗颗收
  draw(n) { if (n === this.n && n >= WORN.peas) this.wait = 9; this.n = n; }
  step(dt) { this.wait = max(0, this.wait - dt); const left = 9 - this.n - (this.wait ? 1 : 0); if (left === this.left) return; this.left = left; this.L.forEach((m, i) => { const n = clamp(Math.ceil((left - i) / 3), 0, 3); m.geometry.setDrawRange(0, (n * m.geometry.index.count) / 3); m.visible = n > 0; }); }
}

// —— 谷穗 ——  一穗啃两回，啃完剩光杆；浇了水又慢慢长回来
class Ears {
  constructor(f) {
    const m = (this.mesh = f.group.userData.ears), p = m.geometry.attributes.position, each = p.count / 9; this.p0 = p.array.slice(); this.c0 = m.geometry.attributes.color.array.slice();
    // 九穗并在一块，点数一样多：头一个是正面垂下来的那穗
    this.L = Array.from({ length: 9 }, (_, i) => [i * each, each]).map(([s, n]) => { const c = new Vector3(), v = new Vector3(), ax = new Vector3(); for (let i = s; i < s + n; i++) c.add(v.fromArray(this.p0, i * 3)); c.divideScalar(n); let far = 0; for (let i = s; i < s + n; i++) { v.fromArray(this.p0, i * 3).sub(c); if (v.length() > far) { far = v.length(); ax.copy(v); } } return { s, n, c, ax: ax.normalize() }; });
    this.bits = new Bits(f, [0xe9c678, 0xcaa04e, 0xf4dfa8], 0.42, 0.42, 26); this.at = this.now = f.worn || 0; this.shape();
  }
  draw(n) { this.at = n; }
  shape() {
    const p = this.mesh.geometry.attributes.position, a = this.mesh.geometry.attributes.color, c0 = this.c0, v = new Vector3(), q = new Vector3(); this.bits.show(this.now / WORN.millet);
    this.L.forEach(({ s, n, c, ax }, k) => { const e = clamp((this.now - k * 2) / 2); for (let i = s; i < s + n; i++) { v.fromArray(this.p0, i * 3).sub(c); const l = v.dot(ax), thin = 1 - 0.8 * smooth(clamp(e * 1.7 - 0.35 * (1 - l / 0.2) * (1 - e))); q.copy(ax).multiplyScalar(l); v.sub(q).multiplyScalar(thin).add(q).add(c); p.setXYZ(i, v.x, v.y, v.z); a.setXYZ(i, c0[i * 3] * (1 - 0.3 * e), c0[i * 3 + 1] * (1 - 0.36 * e), c0[i * 3 + 2] * (1 - 0.3 * e)); } });
    p.needsUpdate = a.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
  step(dt) { if (this.now === this.at) return; const d = this.at - this.now; this.now = abs(d) < 0.01 ? this.at : this.now + sign(d) * min(abs(d), dt * (d > 0 ? 1.2 : 5)); this.shape(); }
}

const KIND = { chew: Branch, box: Carton, dig: Tray, sand: Tray, peas: Peas, millet: Ears };
const FROM = { chew: 'chew', hide: 'box', dig: 'dig', bath: 'sand', peas: 'peas', eat: 'millet' }; // 哪种事磨损哪件

export class Traces {
  constructor(home) { this.home = home; this.look = 0; const s = supplies(); this.husks = many(s.husk, s.shell, HUSKS); this.husks.count = 0; home.scene.add(this.husks); }
  // 家具刚摆出来、换了款式：照存的数画上
  dress(f) { f.pile = f.trace = null; if (LAY[f.key] && f.nest) f.pile = new Nest(f, !!this.home.data.solo).set(f.nest); if (KIND[f.key]) f.trace = new KIND[f.key](f); }
  // 又叼来一条
  nest(f) { if (!LAY[f.key]) return; f.pile ||= new Nest(f, !!this.home.data.solo).set(f.nest || 0); f.nest = min(NEST, (f.nest || 0) + 1); f.pile.add(); this.home.save(); }
  // 哪个窝最该铺：近的、还没铺厚的，先屋里后圆窝
  where(p) { const off = ({ f }) => hypot(f.x - p.c.x, f.z - p.c.z) + 9 * abs((f.lv || 0) - p.lv) + 0.35 * (f.nest || 0) - (f.key === 'house' ? 2 : 0); return p.spots('sleep', (f) => !!LAY[f.key]).filter(({ f }) => !this.home.closed?.(f.lv || 0)).sort((a, b) => off(a) - off(b))[0]; }
  // 窝里真的发生了一件事（home.emit 都从这儿过）
  on(kind, d, p) {
    const f = p?.slot?.f || p?.inside?.f; let hit = false;
    if (f?.trace && FROM[kind] === f.key) { f.worn = min(WORN[f.key], (f.worn || 0) + 1); f.trace.draw(f.worn); hit = true; }
    if (kind === 'treat' && d.food === 'seed' && p && !p.pet.hamster && p.onFloor) { const u = p.nose * 0.7; for (const s of [-1, 1]) this.drop(p.c.x + sin(p.h) * u + cos(p.h) * 0.16 * s, p.c.z + cos(p.h) * u - sin(p.h) * 0.16 * s, p.lv); } // 仁吃了，剩两瓣壳
    if (hit) this.home.save();
  }
  get marks() { return this.home.getMarks?.(this.home.key); }
  drop(x, z, lv = 0) { const L = this.marks?.husks; if (!L) return; L.push([round(x * 100) / 100, round(z * 100) / 100, lv]); if (L.length > HUSKS) L.shift(); this.dirty = true; this.note(); }
  // 上回没吃完的零食、没叼走的纸巾，还在老地方
  back() { const m = this.marks, H = this.home; if (!m) return; for (const [k, x, z, lv] of m.treats) if (lv < H.lvs) H.lay(k, x, z, 0, lv); for (const [x, z, lv] of m.papers) if (lv < H.lvs) H.dropPaper(x, z, lv); this.dirty = true; }
  note() { const m = this.marks, H = this.home, r = (v) => round(v * 100) / 100; if (!m || H.editing || !H.live) return; m.treats = H.treats.slice(0, 8).map((t) => [t.kind, r(t.x), r(t.z), t.lv || 0]); m.papers = H.papers.slice(0, 14).map((t) => [r(t.x), r(t.z), t.lv || 0]); }
  // 换垫料：壳扫掉，土耙平，啃短的树枝换根新的。换水：谷穗浇透，豌豆补上。返回顺手做了什么，给界面说一句
  renew(what) {
    const out = [], m = this.marks; let hit = false;
    const fresh = (key, some, say) => { for (const f of this.home.items) if (f.key === key && f.worn) { if (f.worn >= some && !out.includes(say)) out.push(say); f.worn = 0; f.trace?.draw(0); hit = true; } };
    if (what === 'clean') { fresh('chew', 20, '啃短的苹果枝换了根新的'); fresh('dig', 6, '土耙平了'); fresh('sand', 6, '沙子耙平了'); if (m?.husks.length) { if (m.husks.length > 5) out.push('葵花籽壳扫掉了'); m.husks = []; this.dirty = true; } }
    if (what === 'water') { fresh('millet', 4, '谷穗也浇了水'); fresh('peas', 3, '豌豆补上了'); }
    if (hit) this.home.save(); return out.length ? `${out.join('，')}。` : '';
  }
  step(dt) {
    for (const f of this.home.items) { f.pile?.step(dt); f.trace?.step?.(dt); }
    if ((this.look -= dt) < 0) { this.look = 2; this.note(); this.dirty = true; } // 家具会挪，隔两秒重新看一眼压没压着
    if (this.dirty || (this.home.lvs > 1 && this.home.room.house?.busy)) this.sweep();
  }
  sweep() {
    this.dirty = false; const H = this.home, up = H.lvs > 1 && H.room.house, m = this.husks; let n = 0;
    for (const [x, z, lv] of this.marks?.husks || []) { if (lv >= H.lvs || (up && !up.seen(lv)) || H.navs[lv].clearance(x, z) < 0.06) continue; const over = dice(z * 9) < 0.5; putAt(m, n, x, yOf(lv) + (up ? up.rise(lv) : 0) + (!lv && H.room.bare?.(x, z) ? 0.04 : 0) + (over ? 0.03 : 0.012), z, over ? PI : 0, dice(x * 7 + z) * 6, 0.2, max(0.75, H.unit)); m.setColorAt(n++, C.set(over ? 0xe9dcc4 : 0x51463b)); }
    m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
}
