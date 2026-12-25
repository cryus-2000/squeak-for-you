// 从围栏哪儿翻：正对着围栏（东西挤的时候斜一点），里头站得下一整只、前面空着，外头落得下、走得到车尾，底下不是花箱，离车近。
// 花房前面是一整片光玻璃，扒不住，挂着一架小木梯（stile），只从那儿走。围栏的剖面在 plans/over.js
import { Group } from 'three';
import { box, cyl, fuse, materials } from './furniture.js';
import { overOf } from './plans/over.js';

const { sin, cos, min, max, abs, hypot, atan2, PI } = Math;
export const LADDER = [1.7, ...Array.from({ length: 27 }, (_, i) => +(1.45 - 0.2 * i).toFixed(2)), 5.75, 5.95, 6.15, 6.35, 6.55]; // 梯子挂在 x 几：两只花箱中间，先挑靠右这头，窝里那儿摆了家具就往左挪，再不行去右边那只的外头

// 围栏上 a 这儿：基准点、朝外的方向。树屋的边是弯的，扶手顺着木板边走
export function edgeAt(car, a) {
  const H = car.home, C = car.plan, S = H.span(0), E = H.flat ? null : H.plan.edgeOf(0); if (!E) return C.side ? { x: S[1], z: a, h: PI / 2, e: S[1] } : { x: a, z: S[3], h: 0, e: S[3] };
  const rim = (x) => { let p = S[3] - 3, q = S[3] + 0.3; if (E(x, p) < 0) return null; for (let i = 0; i < 16; i++) { const m = (p + q) / 2; if (E(x, m) > 0) p = m; else q = m; } return p; }, e = rim(a), l = rim(a - 0.34), r = rim(a + 0.34); if (e === null || l === null || r === null) return null;
  return abs(l + r - 2 * e) > 0.09 ? null : { x: a, z: e, h: atan2(l - r, 0.68), e }; // 拐角的地方不翻
}
// 斜着翻：顺着走的方向量，围栏厚一点
const slant = (F, q) => { if (!q) return F; const c = hypot(1, q), m = (L) => L.map((v) => v * c), row = ([kind, ...v]) => (kind === 'step' ? [kind, v[0] * c, v[1] * c, v[2]] : [kind, v[0] * c, ...v.slice(1)]); return { ...F, bar: m(F.bar), edge: F.edge * c, solid: F.solid.map(([a, b, ...y]) => [a * c, b * c, ...y]), in: F.in.map(row), out: F.out.map(row) }; };
const spots = (car, p, w) => { // 起步（也是回来落脚）的地方和外头落脚的地方
  const F = slant(car.over, w.skew), k = p.k, d = max(p.nose + 0.09, p.rump + 0.33 * k), out = max(F.edge, car.plan.edge - car.out(w.x, w.z)) + max(p.rump + 0.3, p.nose + 0.26), n = sin(w.h), m = cos(w.h); return { d, out, x: w.x - n * d, zi: w.z - m * d, xo: w.x + n * out, zo: w.z + m * out, h: w.h, e: w.e, w, F };
};
const room = (car, p, g) => { // 从里到外整条路都空着吗
  const { w, d, out } = g, k = p.k, n = sin(w.h), m = cos(w.h), nav = car.home.navs[0], P = car.plan, at = (o) => [w.x + n * o, w.z + m * o]; for (const [o, r] of [[-d - 0.42 * k, 0.8], [-d, 1], [-d + 0.4 * k, 0.8]]) if (nav.clearance(...at(o)) < p.r * r) return false; if (nav.clearance(...at(-0.32)) < 0.28) return false;
  if (P.box.some(([x, z, a, b]) => { for (let o = 0.1; o < out; o += 0.2) { const [u, v] = at(o); if (abs(u - x) < a + p.r + 0.05 && abs(v - z) < b + 0.3) return true; } return false; })) return false; // 花箱上头不过
  return car.reach(...at(out), p.r + 0.04) && min(...[-0.45, 0.4, 0.66].map((o) => car.walk.clearance(...at(out + o * k)))) >= p.r * 0.98;
};

const free = (car, x, z) => min(car.walk.clearance(x, z), ...car.hull.map((c) => hypot(c.x - x, c.z - z) - c.r)); // 停着的车也算

export function gateOf(car, p) {
  if (!car.walk) car.map(); const H = car.home, C = car.plan, S = H.span(0), [a0, a1] = C.side ? S.slice(2) : S, { tail } = car.yard, along = (q) => (C.side ? q.z : q.x), mates = H.pets.filter((o) => o !== p && o.stands(0)); car.over = overOf(H.type, H.flat); let L = [];
  if (car.over.ladder) { if (car.stile.a === null) car.stile.settle(car); if (car.stile.a !== null) L = [car.stile.a]; } else for (let a = a0 + 0.6; a <= a1 - 0.6; a += 0.2) L.push(a);
  const seen = !C.side && !H.flat && innerWidth / innerHeight < 0.85 ? H.plan.view?.window : null; // 手机竖着一打开看得见的那一段先挑，别在画面外头翻
  let best = null, bd = 1e9; for (const a of L) {
    const base = abs(a - along(tail)) + 0.35 * abs(a - along(p.c)) + (seen ? 2.5 * max(0, abs(a - seen.x) - 0.68 * seen.half) : 0); if (base >= bd) continue; const w0 = edgeAt(car, a); if (w0) for (const t of car.over.ladder ? [0] : [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]) { if (base + 1.6 * abs(t) >= bd) break; const w = { ...w0, h: w0.h + t, skew: Math.tan(t) }, g = spots(car, p, w); if (!room(car, p, g) || H.snapper?.bars({ x: g.x, z: g.zi }, { x: g.xo, z: g.zo }, p.r)) continue; // 别从小相机上头翻；落地时从头到尾都不挨着储物架，车边上也留得出转身的地方
    const q = base + 1.6 * abs(t) + (mates.some((o) => o.circles().some((c) => hypot(c.x - g.x, c.z - g.zi) < c.r + p.r)) ? 1.6 : 0) + 6 * max(0, 0.36 - min(...[-0.5, 0, 0.62].map((o) => free(car, g.w.x + sin(g.h) * (g.out + o * p.k), g.w.z + cos(g.h) * (g.out + o * p.k)) - p.r))) + 4 * max(0, p.rump + 0.05 - min(...car.hull.map((c) => hypot(c.x - g.xo, c.z - g.zo) - c.r))) + (H.inKeep?.(0, g.x, g.zi, 0.4) ? 1.6 : 0); if (q < bd) { bd = q; best = g; } } // 有谁站在那儿就先看看别处
  } return best;
}

// 花房的小木梯：里头三档贴着玻璃，顶上一块小木板骑过玻璃边，外头斜着搭到桌上
export class Stile {
  constructor(home) { this.home = home; this.a = null; this.root = null; this.seen = null; }
  build(F) {
    const M = materials(), g = (this.root = new Group()), { w, y, z, down, lean: [a, b, c, d], r, at } = F.ladder, W = w + 0.05, l = hypot(c - a, b - d), t = atan2(c - a, b - d); g.name = 'stile';
    box(g, 2 * W + 0.1, 0.045, F.bar[1] - F.bar[0], M.pine, 0, F.top - 0.0225, (F.bar[0] + F.bar[1]) / 2);
    for (const s of [-1, 1]) { box(g, 0.055, F.top - 0.16, 0.04, M.oak, s * W, (F.top - 0.045 + 0.115) / 2, z - 0.012); box(g, 0.055, l, 0.045, M.oak, s * W, (b + d) / 2, (a + c) / 2 + 0.01, [-t, 0, 0]); }
    for (const h of y) cyl(g, r, r, 2 * W, M.pine, 0, h, z, [0, 0, PI / 2], 12); for (const h of down) cyl(g, r, r, 2 * W, M.pine, 0, h, at(h) + 0.01, [0, 0, PI / 2], 12); fuse(g); this.home.scene.add(g);
  }
  // 挂在哪儿：窝里前面空着、外头不挡车道和桌上的东西
  settle(car) {
    const F = (car.over = overOf(this.home.type, this.home.flat)), was = this.a; this.a = null; if (!F?.ladder || !car.spot) return; if (!car.walk) car.map(); const big = this.home.pets.filter((p) => !p.pet.hamster).sort((p, q) => q.k - p.k)[0]; if (!big) return;
    for (const a of LADDER) { const w = edgeAt(car, a); if (w && room(car, big, spots(car, big, w))) { this.a = a; break; } } if (this.a !== was) this.home.renderer.shadowMap.needsUpdate = true;
  }
  // 书架屋手机竖着，画面里只有这一处翻得过去，小相机别夹在这儿，翻的时候身子也别蹭着它
  bay(x) { const H = this.home; return H.type === 'book' && !H.flat && innerWidth / innerHeight < 0.85 && abs(x - 1.35) < 1.6; }
  // 桌上的东西给梯子脚让开
  lane() { const H = this.home; if (!overOf(H.type, H.flat)?.ladder) return []; const x = this.a ?? LADDER[0], z = H.span(0)[3]; return [[x, z + 0.5, 0.45], [x, z + 1.7, 0.5]]; }
  // 家具挪了、车换了地方：看看还挂在这儿行不行。有谁正开着车就先不动
  update(car) {
    const H = this.home, F = overOf(H.type, H.flat); if (!F?.ladder) return; const id = [car.spot, H.desk?.items?.length, H.size, H.lvs].join(), nav = H.navs[0]; if (!car.rider && !H.editing && !(H.box?.far && this.a !== null) /* 小纸箱正等在梯子前头，梯子别收 */ && car.spot && (this.seen !== id || this.nav !== nav)) { this.seen = id; this.nav = nav; this.settle(car); }
    if (!this.root) this.build(F); this.root.visible = this.a !== null && !!car.spot; if (this.a === null) return; const w = edgeAt(car, this.a); this.root.position.set(w.x, 0, w.z); this.root.rotation.y = w.h;
  }
}
