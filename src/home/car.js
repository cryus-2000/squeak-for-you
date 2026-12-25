// 桌上那辆木头小车：长什么样、停哪儿、怎么开。怎么走是 car-path.js 算的，鼠怎么上车、怎么握着横杆在 driver.js。
// 位置记后轮轴正中，车头朝 +z。
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bits, ball, block, rod, turn } from './bits.js';
import { box, cyl, fuse, materials, tube } from './furniture.js';
import { TREATS, treatMesh } from './treats.js';
import { Nav, flood, rectDistance } from './nav.js';
import { SIZE, lensOf } from './pantry.js';
import { deskOf } from './plans/desk.js';
import { carOf } from './plans/car.js';
import { gateOf, Stile } from './gate.js';
import { CAR, roll, safe, toward, veer, yard } from './car-path.js';
import { solidsOf } from './car-ground.js';
import { Trip } from './car-goto.js';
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

// 开到太阳的影子够不着的地方（每个窝的影子只算自己那一片，见 room.js），车底下垫一块淡淡的影子，不然看着是飘着的
function under() {
  const N = 6, P = [], C = [], I = []; for (let r = 0; r <= N; r++) for (let i = 0; i <= 32; i++) { const a = (i / 32) * PI * 2, q = r / N; P.push(q * cos(a), 0, q * sin(a)); C.push(1, 1, 1, 0.5 * (1 - q * q) ** 2); }
  for (let r = 0; r < N; r++) for (let i = 0; i < 32; i++) { const a = r * 33 + i, b = a + 33; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const o = new BufferGeometry(); o.setIndex(I); o.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); o.setAttribute('color', new BufferAttribute(new Float32Array(C), 4)); o.computeBoundingSphere();
  const m = new Mesh(o, new MeshBasicMaterial({ color: 0x3d2110, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.scale.set(1.05, 1, 1.35); m.visible = false; m.moves = true; m.renderOrder = -1; m.userData.soft = 1; return m;
}
// 停着的车看不看得全，量这几个角
const CORNERS = [-0.58, 0.58].flatMap((x) => [[x, 0, -0.55], [x, 0.45, -0.3], [x * 0.75, 1.08, 0.78], [x, 0, 0.92], [x * 0.5, 0.45, 1.25]]);

export class Car {
  constructor(home) {
    this.home = home; const { g, helm, wheels } = build(); Object.assign(this, { root: g, helm, wheels }); g.name = 'car'; g.visible = false; g.traverse((o) => { o.moves = true; }); /* 影子跟着走，不烤进底图，见 thrift.js */ g.rotation.order = 'YXZ'; home.scene.add(g);
    const plate = (this.plate = new Group()), b = new Bits(); b.as('glaze', () => b.add(turn('plate', [[0, 0.02], [0.15, 0.02], [0.2, 0.06], [0.235, 0.075], [0.24, 0.05], [0.17, 0], [0, 0]], 26), '#faf1e0')); plate.add(...b.meshes()); plate.visible = false; home.scene.add(plate);
    home.scene.add((this.shade = under())); this.show = 0; this.spin = this.turned = this.pace = 0; this.next = home.time + 75; this.wait = 0; this.rider = null; this.hand = null; this.spot = null; this.stock = 0; this.lift = 0; this.stile = new Stile(home); this.trip = new Trip(this); // 你给它指的地方，见 car-goto.js
  }
  get y() { return -0.5 + (this.home.room.looks.now.table === 'oak' ? 0 : 0.03); }
  get kind() { const w = innerWidth, h = innerHeight; return w / h < 0.85 ? 'tall' : h < 500 ? 'low' : 'wide'; }
  // 往围栏外头是哪个方向：多半是朝着你的那边（z）；竖着的手机看单层小窝，镜头从右边看过来，就从右边出去（x）
  out(x, z) { return this.plan.side ? x : z; }
  // 停在哪儿：几个去处里挑头一个空着的，竖屏还要一打开就整辆看得见。正开着就先不挪
  settle() {
    const H = this.home, C = carOf(H.type, H.flat, this.kind), P = H.pantry; if (!C) return null; this.plan = C;
    const bad = (x, z, r) => P?.root && P.key && P.near(x, z, r) || (H.flat ? [] : deskOf(H.type, H.annex).busy).some(([a, b, c]) => hypot(a - x, b - z) < c + r) || this.out(x, z) - r < C.edge || C.box.some(([a, b, w, d]) => rectDistance({ x: a, z: b, a: 0, w, d }, x, z) < r);
    const L = C.spots.filter((s) => { const Y = yard(s); return !bad(...Y.field) && !bad(Y.tail.x, Y.tail.z, 0.55) && !bad(Y.dish.x, Y.dish.z, 0.3); }); if (!L.length) return null;
    const size = [innerWidth, innerHeight, H.lvs].join(), b = H.pad?.b; if (this.of !== size) { this.of = size; this.low = 0; } if (b > 0 && b < innerHeight * 0.45) this.low = this.low ? min(this.low, b) : b; // 底下按钮占多高，同一种屏幕只算最矮的：小卡片升上来，车不跟着躲
    if (this.kind !== 'tall' || !this.low) { this.lift = 0; return L[0]; } const id = [size, this.low | 0, L].join(); if (id !== this.seen) { this.seen = id; const Q = L.map((s) => [this.need(s), s]), n = min(...Q.map((q) => q[0])); [this.lift, this.best] = Q.find((q) => q[0] < max(0.061, n + 1e-6)) || Q[0]; } return this.best;
  }
  // 竖屏一打开，窝要往上让多少（占屏高几成），停在 s 的车才整辆露在按钮上头。最多让一成二，还不够的排在最后。让得不到百分之六的都算好，先挑写在前面的
  need(s) {
    const H = this.home, w = innerWidth, h = innerHeight, p = yard(s).p, c = cos(p.h), n = sin(p.h), view = H.flat ? { az: 0.42, el: 0.72, zoom: 1, x: 0, z: H.mid } : houseView(H.plan, H.lvs, null, null, w, h), top = H.pad.t;
    for (let q = 0; q <= 0.121; q += 0.02) { const eye = lensOf(H, view, { ...H.pad, b: this.low + q * h }); if (CORNERS.every(([x, y, z]) => { const [X, Y] = eye(p.x + x * c + z * n, this.y + y, p.z - x * n + z * c); return X > 6 && X < w - 6 && Y > top && Y < h - this.low - 2; })) return q; } return 1;
  }
  // 竖着的手机，它自己去开、在画面边上翻围栏：镜头轻轻让过去一点，整只都看得见。你叫来的、你挪过镜头看别处的不归这儿管
  nudge(dt) {
    const H = this.home, p = this.rider, o = p?.outing; let to = 0; if (o && !o.on && this.kind === 'tall' && !H.flat && !H.shot?.on && !H.still && !H.filming && H.view.zoom < 1.15) { const X = p.shown.map((v) => H.screen(v)[0]), a = this.aside || 0, l = 52 - (min(...X) - a), r = max(...X) - a - (innerWidth - 52); if (l > 0 && l < 100) to = l; else if (r > 0 && r < 100) to = -r; }
    this.aside = (this.aside || 0) + clamp((to - (this.aside || 0)) * (1 - exp(-dt * 2)), -60 * dt, 60 * dt); if (abs(this.aside) < 0.05) this.aside = 0; return (2 * this.aside) / innerWidth;
  }
  // 别的东西摆的时候要让开的几个圆 [x, z, r]
  get lanes() { if (!this.spot) return []; const { field, tail, dish } = this.yard, p = this.rider && this.pos, f = this.trip.goal; return [...(p ? [[p.x, p.z, 3.3]] : []), ...(f ? [[f.x, f.z, 2.2]] : []), field, [tail.x, tail.z, 1.02], [dish.x, dish.z, 0.42], ...this.stile.lane()]; }
  // 临时搁一下的（门口的纸箱）：停车的那一圈、车尾、小碟别压着；梯子那条道可以用，正是要从那儿爬
  keepOff(x, z, r) { if (!this.spot) return false; const { field, tail, dish } = this.yard, p = this.rider && this.pos, L = [...(p ? [[p.x, p.z, 1.2]] : []), field, [tail.x, tail.z, 0.6], [dish.x, dish.z, 0.42]]; return L.some(([a, b, c]) => hypot(a - x, b - z) < c + r); }
  keep(x, z, r) { return this.lanes.some(([a, b, c]) => hypot(a - x, b - z) < c + r); }
  park(spot) {
    this.spot = spot; if (!spot) return; this.yard = yard(spot); this.pos = { ...this.yard.p }; this.k = this.turned = this.pace = 0; const { dish } = this.yard; this.plate.position.set(dish.x, this.y, dish.z); this.home.renderer.shadowMap.needsUpdate = true; this.place();
  }
  // 桌面这一圈的地图：house 前面到桌沿。车和鼠都照它走
  map() {
    const H = this.home, C = this.plan, { T } = this.yard, S = solidsOf(H, this); // 桌上有什么都在 car-ground.js
    const t = C.side ? 'z' : 'x', o = C.side ? 'x' : 'z', a0 = min(-7, T.c[t] - 5.5), a1 = max(7, T.c[t] + 5.5), b1 = max(T.c[o] + 4.2, C.edge + 4.5), size = [a1 - a0, b1 - C.edge], at = [(a0 + a1) / 2, (C.edge + b1) / 2]; if (C.side) { size.reverse(); at.reverse(); } this.walk = new Nav(size, S, 0.2, at); this.ways = {}; // ways：多胖的鼠从哪儿走得到车尾
    if (!this.trip.G) this.trip.ground(); this.free = (x, z) => this.trip.G.clear(x, z) + 1e-4; // 车开得比鼠走得远，另有一张大的图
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
  begin(style) { this.style = style; this.laps = style.laps; this.gone = 0; this.tail = null; this.clock = this.ledFor = this.seek = 0; this.led = false; this.hand = null; this.trip.begin(); }
  // 一步。返回 true 就是停回原处了
  step(dt, pause) {
    const Y = this.yard, T = Y.T, p = this.pos, S = this.style, lead = this.hand && this.ledFor < S.lead && !this.homeward; this.clock += dt;
    if (this.tail) { // 最后一小段：偏掉的一点点慢慢收回来
      const q = this.tail; this.pace += clamp((pause ? 0 : max(0.3, min(S.v, 1.6 * (T.len - q.s) + 0.25))) - this.pace, -4.5 * dt, 2.6 * dt); const s = min(T.len, q.s + this.pace * dt), e = ease(clamp((s - q.from) / (T.len - q.from), 0, 1)), a = T.at(s); this.rolled(s - q.s, -1 / T.R); q.s = s; this.steerTo(s < T.len - 0.3 ? -1 / T.R : 0, dt);
      this.pos = { x: a.x + q.dx * (1 - e), z: a.z + q.dz * (1 - e), h: a.h + q.dh * (1 - e) }; if (s >= T.len - 1e-4) { this.pos = { ...Y.p }; this.pace = 0; this.k = 0; } this.place(); return s >= T.len - 1e-4;
    }
    if (lead) this.trip.drop(); // 你按住了，就听你手上的
    if (this.trip.drive(dt, pause)) return false;
    if (pause) { this.drive(dt, this.k, 0); return false; }
    if (lead) {
      this.led = true; this.ledFor += dt; const { x, z, fast = 0 } = this.hand, d = hypot(x - p.x, z - p.z), near = d < 0.95; this.drive(dt, near ? this.k * 0.6 : toward(p, x, z), near ? 0 : S.v * (1 + 0.35 * fast) * clamp(d / 1.6, 0.55, 1)); this.gone = 0; this.laps = 1; return false;
    }
    const s = T.along(p), a = T.at(s + 0.85), off = T.off(p), ahead = T.len - s, on = abs(off) < 0.09 && abs(wrap(T.at(s).h - p.h)) < 0.16;
    // 离跑道远：先找一条开得回去的路，照着它走
    if (!on && this.clock >= this.seek && (abs(off) > 0.3 || abs(wrap(T.at(s).h - p.h)) > 0.5)) { this.seek = this.clock + 0.5; this.trip.home(); }
    const k = toward(p, a.x, a.z); this.gone += this.drive(dt, k, S.v);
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
  // 桌上要搭东西了：还在外头的那只收了旗子往回开。返回它，没有谁在外头就是 null
  recall() { const p = this.rider; if (p?.outing?.on && !this.homeward && !this.hand) this.trip.leave(); return p || this.coming?.p || null; }
  gate(p) { return gateOf(this, p); } // 从围栏哪儿翻出去，见 gate.js

  // —— 每帧 ——
  update(dt) {
    this.gather(dt); this.trip.frame(dt); const H = this.home; if (this.rider && H.editing) this.rider.evict(0);
    // 开到一半桌上变了样（屏幕转了、多了东西），正好压在车上：挪不动就收场，不在那儿干等（还停在原处的，它自己会下来，见 driver.js）
    this.jam = this.rider?.outing?.on && this.trip.G?.ready && !this.tail && hypot(this.pos.x - this.yard.p.x, this.pos.z - this.yard.p.z) > 0.05 && !safe(this.pos, this.free) ? (this.jam || 0) + dt : 0; if (this.jam > 1.5) { this.jam = 0; this.rider.evict(0); }
    if (this.rider && this.rider.outing?.car !== this) this.free0();
    // 你叫的那只半路让路、走岔了：有空了接着来；一直走不开（被抱走了、睡着了）就换一只
    const N = this.coming; if (N) {
      const p = N.p, off = p.doing !== 'drive' && !(p.queue && p.next === 'drive'); N.lost = off ? N.lost + dt : 0; if (!N.spot || hypot(p.c.x - N.spot.x, p.c.z - N.spot.z) > 0.3) { N.spot = { x: p.c.x, z: p.c.z }; N.idle = 0; } else N.idle += dt; const slow = H.time - N.since > 9 && (N.idle > 3.5 || H.time - N.since > 22); /* 路远、还在往这边走的，等它来，别走到跟前又换一只 */ if (this.rider || H.time - N.at > 120 || N.n > 9) this.coming = null;
      // 没说非要谁：它在楼上还没下来，或者半路走岔了、堵住了，一楼有闲着的就换那只来
      else if (!N.own && !p.outing && (N.lost > 0.6 || p.lv || slow) && (N.look -= dt) < 0) { N.look = 1; const q = this.quick((o) => o !== p && (N.lost > 0.6 || (!o.lv && o.free))); if (q) { if (!off) p.interrupt((function* () {})()); if (this.call(null, p)) Object.assign(this.coming, { at: N.at, n: N.n + 1 }); else this.coming = N; } else if (N.lost > 0.6 && this.can(p, true)) { N.n++; N.lost = 0; p.interrupt(p.drive(true), 'drive'); } }
      else if (N.lost > 0.6 && N.own && N.same < 2 && this.can(p, true)) { N.n++; N.same++; N.lost = 0; p.interrupt(p.drive(true), 'drive'); }
      else if (N.lost > (N.same < 2 ? 6 : 1.5)) { this.coming = null; if (this.call(null, p)) Object.assign(this.coming, { at: N.at, n: N.n + 1 }); else if (H.time - N.at < 60) { N.lost = N.same = 0; N.n++; this.coming = N; } }
    }
    if ((this.wait -= dt) < 0 && !this.rider && !H.filming && !H.editing) {
      this.wait = 0.4; const s = this.settle(), key = s && [s, H.type, this.y].join(); if (key !== this.key) { if (this.show > 0 && this.spot && !H.still) this.leave = true; else { this.leave = false; this.key = key; this.park(s); } }
      this.walk = null; // 桌上的东西会挪，用的时候再画
    }
    this.stile.update(this); this.dim(); const on = !!this.spot && !this.leave && !H.editing, was = this.show; this.show = H.still ? +on : clamp(was + (on ? dt : -dt) / 0.3, 0, 1); this.root.visible = this.plate.visible = this.show > 0.01;
    if (this.show !== was) { const s = max(1e-3, ease(this.show)); this.root.scale.setScalar(s); this.plate.scale.setScalar(s); H.renderer.shadowMap.needsUpdate = true; }
    if (!this.rider && abs(this.turned) > 1e-3) { this.steerTo(0, dt); this.place(); }
    // 小碟里总有一颗
    if (!this.treat && this.spot && !this.rider && H.time > this.stock) { this.treat = treatMesh('corn', 1); this.treat.position.y = 0.02 + TREATS.corn.s[1]; this.plate.add(this.treat); this.pop = 0; }
    if (this.treat && this.pop < 1) { this.pop = min(1, this.pop + dt / 0.35); this.treat.scale.setScalar(max(1e-3, ease(this.pop))).multiply(new Vector3(...TREATS.corn.s)); }
  }
  // 吃掉了
  take() { if (!this.treat) return null; this.treat.removeFromParent(); this.treat = null; this.stock = this.home.time + 14; return 'corn'; }
  // 车底下那块淡影子：太阳的影子照得到的地方不要它，快出去了慢慢接上
  dim() {
    const S = this.shade, { sun } = this.home.room, p = this.pos; if (!p || !this.root.visible) { S.visible = false; return; } this.at(0.12, 0.012, 0.35, S.position); const v = (this.sv ||= new Vector3()).copy(S.position).project(sun.shadow.camera), w = clamp((max(abs(v.x), abs(v.y)) - 0.86) / 0.12, 0, 1);
    S.visible = w > 0.01; S.material.opacity = w; S.rotation.y = p.h;
  }
  // 半路收场：车回原处
  free0() { this.rider = null; this.stock = max(this.stock, this.home.time + 4); this.hand = null; this.homeward = false; this.tail = null; this.trip.clear(); this.next = this.home.time + 90 + random() * 90; if (this.spot) this.park(this.spot); }
  // 点着了吗：不到 44 的放大到 44
  hit(px, py) {
    const H = this.home; if (!this.spot || this.show < 0.9 || H.editing || H.filming) return false; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const x of [-0.6, 0.6]) for (const y of [0, 1]) for (const z of [-0.5, 1.2]) { const [X, Y] = H.screen(this.at(x, y, z)); a = min(a, X); c = max(c, X); b = min(b, Y); d = max(d, Y); }
    const mx = max(0, 44 - c + a) / 2, my = max(0, 44 - d + b) / 2; return px > a - mx && px < c + mx && py > b - my && py < d + my;
  }
  // 轮子和横杆都不转的时候，十二件零件照材质合成几件画，样子一点不变；一转就换回分开的
  gather(dt) {
    let k = this.helm.rotation.y; for (const w of this.wheels) k = k * 1.7 + w.m.rotation.x + w.hub.rotation.y * 3.1;
    if (k !== this.turnedAt) { this.turnedAt = k; this.calm = 0; if (this.packed) this.unpack(); return; } if (this.packed || !this.root.visible || (this.calm += dt) < 0.6) return;
    const parts = [], kinds = new Map(); this.root.updateMatrixWorld(true); const back = this.root.matrixWorld.clone().invert(); this.root.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const o of parts) { const g = o.geometry.clone().applyMatrix4(back.clone().multiply(o.matrixWorld)), id = [o.material.uuid, !!g.index, o.castShadow, o.receiveShadow, o.renderOrder, o.customDepthMaterial?.uuid, ...Object.keys(g.attributes).sort()].join(); if (!kinds.has(id)) kinds.set(id, [o, []]); kinds.get(id)[1].push(g); }
    this.packed = new Group(); for (const [o, L] of kinds.values()) { const m = new Mesh(L.length > 1 ? mergeGeometries(L) : L[0], o.material); if (L.length > 1) L.forEach((g) => g.dispose()); Object.assign(m, { castShadow: o.castShadow, receiveShadow: o.receiveShadow, renderOrder: o.renderOrder, customDepthMaterial: o.customDepthMaterial, moves: true }); this.packed.add(m); }
    this.loose = this.root.children.slice(); for (const o of this.loose) o.visible = false; this.root.add(this.packed);
  }
  unpack() { this.packed.traverse((o) => o.geometry?.dispose()); this.packed.removeFromParent(); this.packed = null; for (const o of this.loose) o.visible = true; }
  dispose() { this.trip.dispose(); this.shade.material.dispose(); for (const g of [this.root, this.plate, this.shade, this.stile.root]) if (g) { g.traverse((o) => o.geometry?.dispose()); g.removeFromParent(); } }
}
