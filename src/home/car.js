// 桌上那辆木头小车：长什么样、停哪儿、怎么开。怎么走是 car-path.js 算的，鼠怎么上车、怎么握着横杆在 driver.js。
// 位置记后轮轴正中，车头朝 +z。
import { CylinderGeometry, Group, Mesh, Vector3 } from 'three';
import { Bits, ball, block, rod, turn } from './bits.js';
import { box, cyl, fuse, materials, tube } from './furniture.js';
import { TREATS, treatMesh } from './treats.js';
import { Nav, flood, rectDistance } from './nav.js';
import { SIZE, lensOf } from './pantry.js';
import { deskOf } from './plans/desk.js';
import { carOf } from './plans/car.js';
import { CAR, roll, toward, veer, yard, way } from './car-path.js';
import { houseView } from './view.js';
import { clamp, ease, wrap } from './util.js';

const { sin, cos, min, max, abs, hypot, PI, exp, atan2, random } = Math;
// 踏板多高、横杆多高多靠前、横杆多粗、前后轮多大，都从桌面量起
export const RIG = { deck: 0.25, bar: 0.98, at: 0.78, thick: 0.034, wide: 0.42, rear: 0.24, front: 0.19, dash: 0.62, ramp: [-0.6, -0.33] };
// 车上某处踩着多高：z 沿车身。后头一小块斜板搭着，从那儿上
export const tread = (z) => (z < RIG.ramp[0] ? 0 : z < RIG.ramp[1] ? 0.05 + (RIG.deck - 0.05) * ((z - RIG.ramp[0]) / (RIG.ramp[1] - RIG.ramp[0])) : RIG.deck);

function build() {
  const M = materials(), g = new Group(), hull = new Group(), wheels = [], { deck, bar, at, thick, wide, ramp } = RIG; g.add(hull);
  box(hull, 0.9, 0.06, 1.02, M.plank, 0, deck - 0.03, 0.19); box(hull, 0.5, 0.08, 1.3, M.oak, 0, deck - 0.1, 0.4);
  { const [a, b] = ramp, l = hypot(b - a, deck - 0.05); box(hull, 0.74, 0.035, l + 0.03, M.pine, 0, (deck + 0.05) / 2 - 0.018, (a + b) / 2, [-atan2(deck - 0.05, b - a), 0, 0]); for (const q of [0.3, 0.7]) box(hull, 0.66, 0.016, 0.022, M.oak, 0, 0.05 + (deck - 0.05) * q + 0.006, a + (b - a) * q); } // 防滑的两道小木条
  for (const s of [-1, 1]) { box(hull, 0.045, 0.13, 0.98, M.coral, s * 0.452, deck + 0.05, 0.19); cyl(hull, 0.03, 0.03, 0.14, M.oak, s * 0.452, deck + 0.06, -0.3); }
  // 车头：圆鼓鼓的一块，前面两盏灯
  const nose = new Group(); hull.add(nose); const b = new Bits(); b.as('glaze', () => {
    b.add(block(0.5, 0.3, 0.42, 0.1), '#d98a72', [0, deck + 0.09, 1.0]); b.add(block(0.52, 0.055, 0.3, 0.025), '#fbf0dd', [0, deck + 0.245, 1.0]);
    for (const s of [-1, 1]) { b.add(rod(18, 0.9), '#e8c98f', [s * 0.17, deck + 0.13, 1.215], [PI / 2, 0, 0], [0.075, 0.07, 0.075], 0); b.add(ball(14, 10), '#fff6dd', [s * 0.17, deck + 0.13, 1.235], [0, 0, 0], [0.058, 0.058, 0.03], 0); }
  }); for (const m of b.meshes()) nose.add(m);
  box(hull, 0.78, RIG.dash - deck, 0.05, M.pine, 0, (deck + RIG.dash) / 2, at + 0.055); box(hull, 0.82, 0.05, 0.08, M.coral, 0, RIG.dash, at + 0.055);
  for (const z of [0, 0.92]) cyl(hull, 0.026, 0.026, z ? 0.72 : 0.98, M.oak, 0, z ? RIG.front : RIG.rear, z, [0, 0, PI / 2], 12);
  fuse(hull);
  // 横杆：两根立柱托着，绕正中转一点点
  const helm = new Group(); helm.position.set(0, 0, at); for (const s of [-1, 1]) { tube(helm, [[s * 0.3, deck, 0.055], [s * 0.3, 0.7, 0.055], [s * 0.3, bar, 0]], 0.028, M.oak, 10); cyl(helm, 0.05, 0.05, 0.05, M.coral, s * wide, bar, 0, [0, 0, PI / 2], 16); } cyl(helm, thick, thick, wide * 2, M.pine, 0, bar, 0, [0, 0, PI / 2], 16); fuse(helm); g.add(helm);
  // 四只轮子，辐条看得出在转
  const wheel = (r, w) => { const b = new Bits(); b.as('glaze', () => { b.add(turn('tyre' + r, [[r * 0.72, -w / 2], [r * 0.95, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.95, w / 2], [r * 0.72, w / 2], [r * 0.72, -w / 2]], 32), '#8f5a3c', [0, 0, 0], [0, 0, PI / 2], 1, 0); b.add(rod(24), '#f3dfba', [0, 0, 0], [0, 0, PI / 2], [r * 0.74, w * 0.5, r * 0.74], 0); for (let i = 0; i < 4; i++) b.add(block(w * 0.8, r * 1.4, r * 0.17, 0.008), '#c98a56', [0, 0, 0], [(i * PI) / 4, 0, 0], 1, 0); b.add(rod(16), '#d98a72', [0, 0, 0], [0, 0, PI / 2], [r * 0.24, w * 1.08, r * 0.24], 0); }); const m = new Group(); m.add(...b.meshes()); return m; };
  for (const [x, z, r, w] of [[-0.53, 0, RIG.rear, 0.12], [0.53, 0, RIG.rear, 0.12], [-0.415, 0.92, RIG.front, 0.1], [0.415, 0.92, RIG.front, 0.1]]) { const hub = new Group(), m = wheel(r, w); hub.position.set(x, r, z); hub.add(m); g.add(hub); wheels.push({ hub, m, r, x, z }); }
  return { g, helm, wheels };
}

// 各有各的开法。v 多快，laps 自己开几圈，lead 肯让你带多久（秒），lean 转弯身子歪多少，
// flop 开两步趴一会儿，sway 停下来晃晃头，wash 先洗把脸，check 先绕着闻，eye 边开边看你，greedy 眼睛只盯着零食
const STYLE = [
  { v: 1.25, laps: 1, check: 1 }, { v: 1.55, laps: 1, lead: 14, greedy: 1 }, { v: 1.05, laps: 1, lead: 24, flop: 1 }, { v: 2.35, laps: 3, lean: 1.35 }, { v: 1.15, laps: 1, wash: 1 },
  { v: 1.2, laps: 1, eye: 1 }, { v: 1.05, laps: 1 }, { v: 0.8, laps: 1, sway: 1, lean: 0.6 }, { v: 1.9, laps: 2, lean: 1.4, bold: 1 },
];
const MOOD = { play: { v: 2, laps: 2, lean: 1.2 }, cuddle: { v: 1.15, laps: 1, eye: 1 }, tidy: { v: 1.05, laps: 1, wash: 1 }, dig: { v: 1.7, laps: 2, bold: 1 }, slow: { v: 0.95, laps: 1, flop: 1, lean: 0.7 } };
// 有空的时候自己想去开的劲头
const KEEN = [0.6, 1, 0.35, 2.2, 0.6, 0.8, 0.6, 0.4, 2.4], MOODY = { play: 1.8, cuddle: 0.7, tidy: 0.5, dig: 1.6, slow: 0.4 };
export const styleOf = (pet, i) => ({ lead: 40, lean: 1, ...((pet.own && MOOD[pet.mood]) || STYLE[i] || { v: 1.2, laps: 1 }) });

// 停着的车看不看得全，量这几个角
const CORNERS = [-0.58, 0.58].flatMap((x) => [[x, 0, -0.55], [x, 0.45, -0.3], [x * 0.75, 1.08, 0.78], [x, 0, 0.92], [x * 0.5, 0.45, 1.25]]);

export class Car {
  constructor(home) {
    this.home = home; const { g, helm, wheels } = build(); Object.assign(this, { root: g, helm, wheels }); g.name = 'car'; g.visible = false; g.traverse((o) => { o.moves = true; }); /* 影子跟着走，不烤进底图，见 thrift.js */ g.rotation.order = 'YXZ'; home.scene.add(g);
    const plate = (this.plate = new Group()), b = new Bits(); b.as('glaze', () => b.add(turn('plate', [[0, 0.02], [0.15, 0.02], [0.2, 0.06], [0.235, 0.075], [0.24, 0.05], [0.17, 0], [0, 0]], 26), '#faf1e0')); plate.add(...b.meshes()); plate.visible = false; home.scene.add(plate);
    this.show = 0; this.spin = this.turned = this.pace = 0; this.next = home.time + 75; this.wait = 0; this.rider = null; this.hand = null; this.spot = null; this.stock = 0; this.lift = 0;
  }
  get y() { return -0.5 + (this.home.room.looks.now.table === 'oak' ? 0 : 0.03); }
  get kind() { const w = innerWidth, h = innerHeight; return w / h < 0.85 ? 'tall' : h < 500 ? 'low' : 'wide'; }
  // 往围栏外头是哪个方向：多半是朝着你的那边（z）；竖着的手机看单层小窝，镜头从右边看过来，就从右边出去（x）
  out(x, z) { return this.plan.side ? x : z; }
  // 停在哪儿：几个去处里挑头一个空着的，竖屏还要一打开就整辆看得见。正开着就先不挪
  settle() {
    const H = this.home, C = carOf(H.type, H.flat, this.kind), P = H.pantry; if (!C) return null; this.plan = C;
    const bad = (x, z, r) => P?.root && P.key && P.near(x, z, r) || (H.flat ? [] : deskOf(H.type).busy).some(([a, b, c]) => hypot(a - x, b - z) < c + r) || this.out(x, z) - r < C.edge || C.box.some(([a, b, w, d]) => rectDistance({ x: a, z: b, a: 0, w, d }, x, z) < r);
    const L = C.spots.filter((s) => { const Y = yard(s); return !bad(...Y.field) && !bad(Y.tail.x, Y.tail.z, 0.55) && !bad(Y.dish.x, Y.dish.z, 0.3); }); if (!L.length) return null;
    const size = [innerWidth, innerHeight, H.lvs].join(), b = H.pad?.b; if (this.of !== size) { this.of = size; this.low = 0; } if (b > 0 && b < innerHeight * 0.45) this.low = this.low ? min(this.low, b) : b; // 底下按钮占多高，同一种屏幕只算最矮的：小卡片升上来，车不跟着躲
    if (this.kind !== 'tall' || !this.low) { this.lift = 0; return L[0]; } const id = [size, this.low | 0, L].join(); if (id !== this.seen) { this.seen = id; const Q = L.map((s) => [this.need(s), s]), n = min(...Q.map((q) => q[0])); [this.lift, this.best] = Q.find((q) => q[0] < max(0.061, n + 1e-6)) || Q[0]; } return this.best;
  }
  // 竖屏一打开，窝要往上让多少（占屏高几成），停在 s 的车才整辆露在按钮上头。最多让一成二，还不够的排在最后。让得不到百分之六的都算好，先挑写在前面的
  need(s) {
    const H = this.home, w = innerWidth, h = innerHeight, p = yard(s).p, c = cos(p.h), n = sin(p.h), view = H.flat ? { az: 0.42, el: 0.72, zoom: 1, x: 0, z: 0 } : houseView(H.plan, H.lvs, null, null, w, h), top = H.pad.t;
    for (let q = 0; q <= 0.121; q += 0.02) { const eye = lensOf(H, view, { ...H.pad, b: this.low + q * h }); if (CORNERS.every(([x, y, z]) => { const [X, Y] = eye(p.x + x * c + z * n, this.y + y, p.z - x * n + z * c); return X > 6 && X < w - 6 && Y > top && Y < h - this.low - 2; })) return q; } return 1;
  }
  // 别的东西摆的时候要让开的几个圆 [x, z, r]
  get lanes() { if (!this.spot) return []; const { field, tail, dish } = this.yard; return [field, [tail.x, tail.z, 1.02], [dish.x, dish.z, 0.42]]; }
  keep(x, z, r) { return this.lanes.some(([a, b, c]) => hypot(a - x, b - z) < c + r); }
  park(spot) {
    this.spot = spot; if (!spot) return; this.yard = yard(spot); this.pos = { ...this.yard.p }; this.k = this.turned = this.pace = 0; const { dish } = this.yard; this.plate.position.set(dish.x, this.y, dish.z); this.home.renderer.shadowMap.needsUpdate = true; this.place();
  }
  // 桌面这一圈的地图：house 前面到桌沿。车和鼠都照它走
  map() {
    const H = this.home, C = this.plan, S = [], P = H.pantry, c = (x, z, r) => S.push({ x, z, a: 0, w: 0, d: 0, r }), rect = (x, z, a, w, d) => S.push({ x, z, a, w, d, r: 0 }), { T, dish } = this.yard;
    if (P?.root && P.key) rect(P.root.position.x, P.root.position.z, P.root.rotation.y, (SIZE[0] / 2) * P.k, (SIZE[2] / 2) * P.k);
    for (const q of H.desk?.items || []) rect(q.x, q.z, q.r, q.size[0] * q.s, q.size[2] * q.s); if (H.sign) c(H.sign[0], H.sign[1], 0.95 * H.sign[2]); if (H.box?.out) c(H.box.x, H.box.z, 1.1); if (H.snapper?.at != null) c(H.snapper.lens.x, H.snapper.lens.z, 0.32); // 小相机支在围栏外头，车和鼠都从旁边过
    for (const [x, z, r] of H.desk?.taken(true) || []) if (!C.box.some(([a, b, w, d]) => abs(a - x) < w && abs(b - z) < d)) c(x, z, r); // 花箱按真的大小算
    for (const [x, z, w, d] of C.box) rect(x, z, 0, w, d); c(dish.x, dish.z, 0.26);
    const t = C.side ? 'z' : 'x', o = C.side ? 'x' : 'z', a0 = min(-7, T.c[t] - 5.5), a1 = max(7, T.c[t] + 5.5), b1 = max(T.c[o] + 4.2, C.edge + 4.5), size = [a1 - a0, b1 - C.edge], at = [(a0 + a1) / 2, (C.edge + b1) / 2]; if (C.side) { size.reverse(); at.reverse(); } this.walk = new Nav(size, S, 0.2, at); this.ways = {}; // ways：多胖的鼠从哪儿走得到车尾
    const s = this.walk; this.free = (x, z) => min(s.clearance(x, z), (C.side ? 4.1 : 5.4) - abs(x - T.c.x), (C.side ? 5.4 : 4.1) - abs(z - T.c.z)); // 开得再远也别出这一片
  }

  // —— 开 ——  往前 dt 秒：want 弯多急，v 想多快。返回真往前走了多少
  drive(dt, want, v) {
    this.pace += clamp(v - this.pace, -4.5 * dt, 2.6 * dt); const d = this.pace * dt; if (d < 1e-6) { this.steerTo(want, dt); return 0; }
    const k = this.k + clamp(want - this.k, -3.2 * dt, 3.2 * dt), real = veer(this.pos, k, d, this.free); if (real === null) { this.pace = 0; return 0; }
    this.k = real; this.pos = roll(this.pos, d, real); this.rolled(d, real); this.steerTo(real, dt); this.place(); return d;
  }
  rolled(d, k) { for (const w of this.wheels) { const s = w.z ? hypot(1 - k * w.x, k * w.z) : 1 - k * w.x; w.m.rotation.x += (d * s) / w.r; } }
  steerTo(k, dt) { this.turned += (k - this.turned) * (1 - exp(-dt * 10)); }
  place() {
    const p = this.pos; if (!p) return; this.root.position.set(p.x, this.y, p.z); this.root.rotation.y = p.h; this.helm.rotation.y = this.swing;
    for (const w of this.wheels) if (w.z) w.hub.rotation.y = atan2(CAR.base * this.turned, 1 - this.turned * w.x);
  }
  // 横杆转过来多少
  get swing() { return clamp(this.turned * 0.14, -0.13, 0.13); }
  // 车上一点 → 窝里的坐标；反过来
  at(x, y, z, out = new Vector3()) { const { x: a, z: b, h } = this.pos, c = cos(h), s = sin(h); return out.set(a + x * c + z * s, this.y + y, b - x * s + z * c); }
  local(x, z) { const p = this.pos, c = cos(p.h), s = sin(p.h), dx = x - p.x, dz = z - p.z; return [dx * c - dz * s, dx * s + dz * c]; }
  // 自己开：贴着跑道，快到头了慢慢对准停车的地方
  begin(style) { this.style = style; this.laps = style.laps; this.gone = 0; this.tail = null; this.clock = this.ledFor = this.seek = 0; this.led = false; this.hand = this.route = null; }
  // 一步。返回 true 就是停回原处了
  step(dt, pause) {
    const Y = this.yard, T = Y.T, p = this.pos, S = this.style, lead = this.hand && this.ledFor < S.lead && !this.homeward; this.clock += dt;
    if (this.tail) { // 最后一小段：偏掉的一点点慢慢收回来
      const q = this.tail; this.pace += clamp((pause ? 0 : max(0.3, min(S.v, 1.6 * (T.len - q.s) + 0.25))) - this.pace, -4.5 * dt, 2.6 * dt); const s = min(T.len, q.s + this.pace * dt), e = ease(clamp((s - q.from) / (T.len - q.from), 0, 1)), a = T.at(s); this.rolled(s - q.s, -1 / T.R); q.s = s; this.steerTo(s < T.len - 0.3 ? -1 / T.R : 0, dt);
      this.pos = { x: a.x + q.dx * (1 - e), z: a.z + q.dz * (1 - e), h: a.h + q.dh * (1 - e) }; if (s >= T.len - 1e-4) { this.pos = { ...Y.p }; this.pace = 0; this.k = 0; } this.place(); return s >= T.len - 1e-4;
    }
    if (pause) { this.drive(dt, this.k, 0); return false; }
    if (lead) {
      this.led = true; this.ledFor += dt; const { x, z, fast = 0 } = this.hand, d = hypot(x - p.x, z - p.z), near = d < 0.95; this.drive(dt, near ? this.k * 0.6 : toward(p, x, z), near ? 0 : S.v * (1 + 0.35 * fast) * clamp(d / 1.6, 0.55, 1)); this.gone = 0; this.laps = 1; this.route = null; return false;
    }
    const s = T.along(p), a = T.at(s + 0.85), off = T.off(p), ahead = T.len - s, on = abs(off) < 0.09 && abs(wrap(T.at(s).h - p.h)) < 0.16; if (on) this.route = null;
    // 离跑道远：先找一条开得回去的路，照着它走
    if (!on && !this.route && this.clock >= this.seek && (abs(off) > 0.3 || abs(wrap(T.at(s).h - p.h)) > 0.5)) { const L = way(p, T, this.free); this.seek = this.clock + 0.5; if (L) this.route = { L, i: 0 }; }
    let aim = a; const W = this.route; if (W) { while (W.i < W.L.length - 1 && hypot(W.L[W.i].x - p.x, W.L[W.i].z - p.z) < 0.8) W.i++; if (W.i >= W.L.length - 1) this.route = null; else { aim = W.L[W.i]; if (sin(p.h) * (aim.x - p.x) + cos(p.h) * (aim.z - p.z) < 0) this.route = null; } } // 跑偏了，下一步重新找
    const k = toward(p, aim.x, aim.z); this.gone += this.drive(dt, k, this.route ? min(S.v, 1.5) : S.v);
    if (on && this.gone > 1.5 && ahead < 1.9 && this.gone > (this.laps - 1) * T.len + (this.led ? 0 : T.len * 0.6)) { const q = T.at(s); this.tail = { s, from: s, dx: this.pos.x - q.x, dz: this.pos.z - q.z, dh: wrap(this.pos.h - q.h) }; }
    return false;
  }

  // —— 谁来开 ——
  get ready() { const H = this.home; return !!this.spot && this.show > 0.95 && !this.rider && !H.editing && !H.filming && !H.joining && !H.folding && !H.dawn; }
  can(p, asked) { return this.ready && !p.pet.hamster && !p.link && (asked ? !p.asleep && !p.busy && !p.queue && !p.held && !p.duet && !p.fond && !p.cast : p.free) && p.need.energy > 0.12 && !!this.gate(p); }
  wish(p) { return !this.ready || p.lv || p.need.energy < 0.35 || this.home.time < this.next ? 0 : (p.pet.own ? MOODY[p.pet.mood] : KEEN[p.index]) || 0.6; }
  // 正往车那边去、正开着的那只；开完下了车的不算，它要回窝了
  get going() { return this.rider && !this.rider.outing?.spent ? this.rider : null; }
  // 你叫的：正看着的那只先来；没说要谁，就挑来得最快的：在一楼、闲着、离围栏近，差不多近的里头爱开的先来。返回来的那只
  call(first, but) {
    if (this.rider) return this.going; if (!this.ready) return null; const own = first && this.can(first, true), p = own ? first : this.quick((q) => q !== but); if (!p) return null;
    p.interrupt(p.drive(true), 'drive'); this.coming = { p, own, at: this.home.time, since: this.home.time, look: 1, lost: 0, n: 0, same: 0 }; return p;
  }
  // 来得最快的那只，大概还要几秒
  quick(ok) {
    let best = null, bd = 1e9; for (const p of this.home.pets) { if (p.pet.hamster || !ok(p) || !this.can(p, true)) continue; const g = this.gate(p), d = 14 * p.lv + (p.free ? 0 : 4) + hypot(p.c.x - g.x, p.c.z - g.zi) / 1.5 + (random() * 2.5) / (KEEN[p.index] || 1); if (d < bd) { bd = d; best = p; } } return best;
  }
  // 停着的车占的几个圆，走路要绕开
  get hull() { const p = this.pos; return [-0.2, 0.35, 0.9].map((o) => ({ x: p.x + sin(p.h) * o, z: p.z + cos(p.h) * o, r: 0.76 })); }
  // 半径 r 的一只，从车尾走得到 (x, z) 吗：不擦着桌上的东西，也不擦着车
  reach(x, z, r) {
    const id = r.toFixed(2), { tail } = this.yard; if (!this.ways[id]) { const nav = this.walk.plus(this.hull.map((c) => ({ x: c.x, z: c.z, a: 0, w: 0, d: 0, r: c.r }))); this.ways[id] = [nav, flood(nav, tail, r)]; }
    const [nav, ok] = this.ways[id]; return nav.clearance(x, z) >= r && ok(x, z);
  }
  // 桌面上从 a 走到 b：先离东西远一点，太窄了才挨近些。真走不通是 null
  path(a, b, r) { const nav = this.walk.plus(this.hull.map((c) => ({ x: c.x, z: c.z, a: 0, w: 0, d: 0, r: c.r }))); for (const m of [0.18, 0.1, 0.04, -0.04]) { const L = nav.path(a, b, r + m); if (L) return L; } return null; }
  // 从围栏哪儿翻出去：里头 (x, zi) 有空地起跳，中间没有家具挡着，外头 (xo, zo) 落得下、走得到车尾，离车近。可以斜着跳一点
  // a 是沿着围栏的那个方向，o 是往外的方向
  gate(p) {
    if (!this.walk) this.map(); const H = this.home, nav = H.navs[0], C = this.plan, { tail } = this.yard, S = H.span(0), [a0, a1] = C.side ? S.slice(2) : S, o1 = C.side ? S[1] : S[3], at = (a, o) => (C.side ? [o, a] : [a, o]), along = (q) => (C.side ? q.z : q.x), E = H.flat ? null : H.plan.edgeOf(0), k = max(0.85, p.k); let best = null, bd = 1e9;
    const rim = (x) => { if (!E) return o1; let a = o1 - 3, b = o1 + 0.3; if (E(x, a) < 0) return null; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (E(x, m) > 0) a = m; else b = m; } return a; }, mates = H.pets.filter((o) => o !== p && o.stands(0));
    for (let ao = a0 + 0.6; ao <= a1 - 0.6; ao += 0.2) {
      const e = rim(ao); if (e === null) continue; const box = C.box.find(([a, , w]) => abs(a - ao) < w + p.r + 0.1), oo = (box ? box[1] + box[3] : max(e + 0.2, C.edge)) + p.rump + 0.32, far = box ? 2 : 0; if (!this.reach(...at(ao, oo), p.r + 0.12) || this.walk.clearance(...at(ao, oo + 0.6 * k)) < p.r + 0.06) continue; // 底下是花箱就跳远一点，从上头过去
      for (const da of [0, 0.5, -0.5, 1, -1]) for (const d of [1.3, 1.15, 1.7, 2.2, 2.7]) {
        const a = ao + da, oi = e - d * k, q = abs(ao - along(tail)) + 0.35 * abs(a - along(p.c)) + 0.6 * (d - 1.3) + 0.5 * abs(da) + far; if (q >= bd) continue; const l = hypot(da, oo - oi), ua = -da / l, uo = (oo - oi) / l, [x, zi] = at(a, oi);
        if (![0, 0.45, -0.45].every((g) => nav.clearance(...at(a + ua * g * k, oi + uo * g * k)) >= p.r * (g ? 0.8 : 1))) continue; let ok = true; for (let t = 0.6; t < l && ok; t += 0.2) { const o = oi + uo * t; if (o < e - 0.3) ok = nav.clearance(...at(a + ua * t, o)) > 0.28; } if (!ok) continue; const w = q + (mates.some((o) => o.circles().some((c) => hypot(c.x - x, c.z - zi) < c.r + p.r)) ? 1.6 : 0) + (H.inKeep?.(0, x, zi, 0.4) ? 1.6 : 0) + ([-0.5, 0, 0.62].some((g) => this.walk.clearance(...at(ao - ua * g * k, oo + uo * g * k)) < p.r + (g < 0 ? 0 : 0.2)) ? 2.4 : 0); if (w >= bd) continue; // 有谁站在那儿就先看看别处；落地时从头到尾都不挨着储物架
        const [xo, zo] = at(ao, oo); if (H.snapper?.bars({ x, z: zi }, { x: xo, z: zo }, p.r)) continue; bd = w; best = { x, zi, xo, zo, e, h: atan2(xo - x, zo - zi) }; // 别从小相机上头翻
      }
    }
    return best;
  }

  // —— 每帧 ——
  update(dt) {
    const H = this.home; if (this.rider && H.editing) this.rider.evict(0); if (this.rider && this.rider.outing?.car !== this) this.free0();
    // 你叫的那只半路让路、走岔了：有空了接着来；一直走不开（被抱走了、睡着了）就换一只
    const N = this.coming; if (N) {
      const p = N.p, off = p.doing !== 'drive' && !(p.queue && p.next === 'drive'); N.lost = off ? N.lost + dt : 0; if (this.rider || H.time - N.at > 120 || N.n > 9) this.coming = null;
      // 没说非要谁：它在楼上还没下来，或者半路走岔了、堵住了，一楼有闲着的就换那只来
      else if (!N.own && !p.outing && (N.lost > 0.6 || p.lv || H.time - N.since > 9) && (N.look -= dt) < 0) { N.look = 1; const q = this.quick((o) => o !== p && (N.lost > 0.6 || (!o.lv && o.free))); if (q) { if (!off) p.interrupt((function* () {})()); if (this.call(null, p)) Object.assign(this.coming, { at: N.at, n: N.n + 1 }); else this.coming = N; } else if (N.lost > 0.6 && this.can(p, true)) { N.n++; N.lost = 0; p.interrupt(p.drive(true), 'drive'); } }
      else if (N.lost > 0.6 && N.own && N.same < 2 && this.can(p, true)) { N.n++; N.same++; N.lost = 0; p.interrupt(p.drive(true), 'drive'); }
      else if (N.lost > (N.same < 2 ? 6 : 1.5)) { this.coming = null; if (this.call(null, p)) Object.assign(this.coming, { at: N.at, n: N.n + 1 }); else if (H.time - N.at < 60) { N.lost = N.same = 0; N.n++; this.coming = N; } }
    }
    if ((this.wait -= dt) < 0 && !this.rider && !H.filming && !H.editing) {
      this.wait = 0.4; const s = this.settle(), key = s && [s, H.type, this.y].join(); if (key !== this.key) { if (this.show > 0 && this.spot && !H.still) this.leave = true; else { this.leave = false; this.key = key; this.park(s); } }
      this.walk = null; // 桌上的东西会挪，用的时候再画
    }
    const on = !!this.spot && !this.leave && !H.editing, was = this.show; this.show = H.still ? +on : clamp(was + (on ? dt : -dt) / 0.3, 0, 1); this.root.visible = this.plate.visible = this.show > 0.01;
    if (this.show !== was) { const s = max(1e-3, ease(this.show)); this.root.scale.setScalar(s); this.plate.scale.setScalar(s); H.renderer.shadowMap.needsUpdate = true; }
    if (!this.rider && abs(this.turned) > 1e-3) { this.steerTo(0, dt); this.place(); }
    // 小碟里总有一颗
    if (!this.treat && this.spot && !this.rider && H.time > this.stock) { this.treat = treatMesh('corn', 1); this.treat.position.y = 0.02 + TREATS.corn.s[1]; this.plate.add(this.treat); this.pop = 0; }
    if (this.treat && this.pop < 1) { this.pop = min(1, this.pop + dt / 0.35); this.treat.scale.setScalar(max(1e-3, ease(this.pop))).multiply(new Vector3(...TREATS.corn.s)); }
  }
  // 吃掉了
  take() { if (!this.treat) return null; this.treat.removeFromParent(); this.treat = null; this.stock = this.home.time + 14; return 'corn'; }
  // 半路收场：车回原处
  free0() { this.rider = null; this.hand = null; this.homeward = false; this.tail = null; this.next = this.home.time + 90 + random() * 90; if (this.spot) this.park(this.spot); }
  // 点着了吗：不到 44 的放大到 44
  hit(px, py) {
    const H = this.home; if (!this.spot || this.show < 0.9 || H.editing || H.filming) return false; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const x of [-0.6, 0.6]) for (const y of [0, 1]) for (const z of [-0.5, 1.2]) { const [X, Y] = H.screen(this.at(x, y, z)); a = min(a, X); c = max(c, X); b = min(b, Y); d = max(d, Y); }
    const mx = max(0, 44 - c + a) / 2, my = max(0, 44 - d + b) / 2; return px > a - mx && px < c + mx && py > b - my && py < d + my;
  }
  dispose() { for (const g of [this.root, this.plate]) { g.traverse((o) => o.geometry?.dispose()); g.removeFromParent(); } }
}
