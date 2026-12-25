// 给开车的那只一个目的地：旗子插哪儿、照哪条路开过去、停多久、什么时候回去。找路在 car-route.js，桌面在 car-ground.js，到了做什么在 driver-there.js。
// 算的事都摊在每帧里，一帧只算一小口。word 是要跟你说的一句，界面取走就清掉（ui/drive.js）
import { Flag } from './car-flag.js';
import { Ground } from './car-ground.js';
import { covers, seen, toFlag, toTrack } from './car-route.js';
import { toward } from './car-path.js';

const { min, max, abs, hypot, sqrt, sin, cos } = Math;
// stay 到了停多久没人叫就回去；play、more 一趟陪你开多久：打底多少秒，再加上各自 lead 的几倍
// call 停在仓鼠家门口多待一会儿，里头那只要跑过来、扒上来
export const STAY = 11, CALL = 17, PLAY = 70, MORE = 2;

const brisk = (rest) => max(0, min(0.9, (rest - 7) * 0.12)); // 路还长就开快一点，快到了照平常的样子

export class Trip {
  constructor(car) { this.car = car; this.flag = new Flag(car.home.scene); this.goal = null; this.clear(); }
  // mode：'' 没事；'spot' 正在挑旗子插哪儿；'wait' 旗子插好了，等找路或者等它上车；'go' 路上；'there' 到了；'home' 照着找好的路往回开
  clear() { this.mode = ''; this.goal = this.want = this.road = this.job = this.word = null; this.since = this.trips = this.sent = 0; this.tired = false; this.flag.lift(); }
  get on() { return this.mode !== '' && this.mode !== 'home'; }
  // 鼻子和眼睛冲着哪儿：旗子的布，或者那样东西
  get spot() { const g = this.goal, t = g?.thing; return g && { x: t ? t.x : g.x, y: this.car.y + (t ? (t.pen ? 1.4 : min(0.5, (t.h || 0.4) * 0.6)) : 0.6), z: t ? t.z : g.z }; }
  // 坐在车上、能听你的了吗
  get aboard() { return !!this.car.rider?.outing?.on; }
  // 点了一处 { x, z }，或者桌上一样东西 { thing }，或者一家仓鼠 { pen }。去不去得了都会有个说法
  send(want) {
    if (this.tired && !this.on) { this.word = { k: 'tired' }; return false; }
    if (this.tired) { this.word = { k: 'last' }; return false; }
    if (this.mode !== 'go') { this.mode = 'spot'; this.road = null; } this.want = want; this.sent++; this.job = this.choose(want); this.car.homeward = false; this.car.tail = null; this.car.route = null; return true;
  }
  // 不去了：旗子收起来
  drop() { if (!this.mode) return; this.mode = ''; this.goal = this.want = this.road = this.job = null; this.flag.lift(); }
  // 桌面这张图：桌上的东西挪过了才重画
  ground(force) { const { car } = this, H = car.home, key = Ground.keyOf(H, car); if (force || this.key !== key) { this.key = key; this.G = new Ground(H, car); return true; } return false; }
  *chart() { while (!this.G.work()) yield; return this.G; }
  *choose({ x, z, thing, why, pen }) {
    const { car } = this; if (!this.aboard) this.ground(); const G = yield* this.chart(), p = car.pos, { tail, dish } = car.yard, away = (u, v) => !covers(p, { x: u, z: v }, 0.24) && (this.aboard || hypot(u - tail.x, v - tail.z) > 0.95); let at = null, word = why ? { k: why } : null;
    if (pen) { const q = G.pens.find((s) => s.pen === pen); at = G.post(pen, away); if (at) { word = { k: 'by', key: pen }; thing = { key: pen, pen, x: at.x, z: q.front[2] - 0.8, h: 1.2 }; } else { x = q.x; z = q.z + q.d + 2; word = { k: 'pen', key: pen }; } }
    else if (thing) { at = yield* G.beside(thing, car.home.eye(), p, away); if (at) word = { k: 'by', key: thing.key }; else { x = thing.x; z = thing.z; } }
    if (!at) at = yield* G.nearest(x, z, away); if (!at) { this.word = { k: 'none' }; this.mode = this.road ? 'go' : ''; this.want = null; return; }
    if (!word && hypot(at.x - x, at.z - z) > 0.9) word = { k: 'near' }; this.plant(at, thing); this.word = word || { k: 'ok' }; if (this.aboard) yield* this.find();
  }
  plant(at, thing) { const H = this.car.home; this.goal = { ...at, thing }; this.flag.plant(at.x, at.z, this.car.y, H.cam?.az ?? H.view.az); H.sound?.('place', 0.16); if (this.mode !== 'go') this.mode = 'wait'; }
  // 找路。真开不到旗子边上，就开到最近的地方，旗子跟着挪过去
  *find() {
    const { car, goal: f } = this; let r = yield* toFlag(car.pos, this.G, f, f.thing?.pen ? f.thing : car.home.eye(), f.thing?.pen ? 0.95 : 0); if (this.goal !== f) return;
    if (!r || r.short) { const e = r && r.L.at(-1), q = e && [1, -1].map((s) => ({ x: e.x + s * cos(e.h) + 0.7 * sin(e.h), z: e.z - s * sin(e.h) + 0.7 * cos(e.h) })).sort((a, b) => hypot(a.x - f.x, a.z - f.z) - hypot(b.x - f.x, b.z - f.z)).find((o) => this.G.clear(o.x, o.z) > 0.18); if (!q) { this.word = { k: 'none' }; this.mode = ''; this.goal = this.want = null; this.flag.lift(); return; } if (hypot(q.x - f.x, q.z - f.z) > 0.2) { this.goal = { ...q, thing: f.thing }; this.flag.plant(q.x, q.z, car.y, this.flag.az); this.word = { k: 'near' }; } }
    this.road = { ...r, i: 0, f: this.goal }; this.mode = 'go'; this.want = null; car.led = true;
  }
  // 每帧都来一趟，有没有车手都来
  frame(dt) {
    const { car } = this, H = car.home, p = car.rider;
    if (this.job) { const t0 = performance.now(), j = this.job; for (let i = 0; i < 12 && this.job === j; i++) { if (j.next().done) { if (this.job === j) this.job = null; } else if (performance.now() - t0 > 2) break; } } // 一帧最多算两毫秒左右，剩下的下一帧接着算
    else if (this.mode === 'wait' && this.aboard) this.job = this.find();
    if (this.aboard && !this.job && (this.look = (this.look || 0) - dt) < 0) { this.look = 0.7; if (this.ground()) { this.road = null; this.job = this.again(); } } // 开着的时候桌上多了东西：重画一张，路也重新找
    let push = null; if (p && this.flag.at && !p.outing?.on) for (const v of p.shown) { const dx = this.flag.at.x - v.x, dz = this.flag.at.z - v.z, d = hypot(dx, dz); if (d < p.r + 0.12) push = [dx / (d || 1), dz / (d || 1)]; } this.flag.update(dt, H.still, push);
  }
  *again() { yield* this.chart(); if (this.goal && this.mode === 'go') yield* this.find(); }
  // 上了车：桌面先看一遍
  begin() { this.tired = false; this.trips = this.since = 0; this.ground(); if (!this.job) this.job = this.chart(); }
  // 开一步。返回 true 是这一步归它管
  drive(dt, pause) {
    const { car } = this, S = car.style, p = car.pos; if (this.mode === 'there') { this.since += dt; car.drive(dt, car.k, 0); return true; }
    if (!this.road) { if (this.on) { car.drive(dt, car.k, 0); return true; } return false; } if (pause) { car.drive(dt, car.k, 0); return true; }
    const R = this.road, L = R.L; let i = R.i, b = 1e9; for (let j = i; j < min(L.length, i + 14); j++) { const d = hypot(L[j].x - p.x, L[j].z - p.z); if (d < b - 1e-6) { b = d; R.i = j; } } i = R.i;
    if (b > 0.5) { this.road = null; this.job = this.mode === 'home' ? this.back() : this.find(); return true; } // 跑偏了，重新找
    const left = L.at(-1).s - L[i].s, q = L[min(L.length - 1, i + 6)], e = L.at(-1), aim = left < 0.6 ? { x: e.x + sin(e.h) * (0.6 - left), z: e.z + cos(e.h) * (0.6 - left) } : q, end = (e.x - p.x) * sin(p.h) + (e.z - p.z) * cos(p.h), rest = left < 0.6 ? max(0, end) : left;
    if (this.mode === 'home') { if (rest < 0.12) { this.road = null; this.mode = ''; return false; } car.drive(dt, toward(p, aim.x, aim.z), min(max(S.v, 1), 1.7) + brisk(rest)); return true; }
    const f = R.f, [a, z] = seen(p, f), hit = abs(a) < 0.8 && z > 0 && z < 1.25 + 0.17 + car.pace * car.pace * 0.13; // 眼看要压着旗子了：就停在它跟前
    car.drive(dt, toward(p, aim.x, aim.z), rest < 0.05 || hit ? 0 : min((max(S.v, 1.05) + brisk(rest)) * (b > 0.12 ? 0.6 : 1), sqrt(2.6 * rest) + 0.1)); /* 离找好的路偏了一点就慢些，跟得回来 */ car.gone = 0; car.laps = 1;
    if (car.pace < 0.02 && (rest < 0.09 || hit)) { car.pace = 0; const l = abs(a), by = (l < 1.36 && z > 0 && z < 1.65 && l > 0.76) || (l < 0.95 && z > 1.35 && z < 1.98); if (f !== this.goal) this.road = null; else if (by || (f.again = (f.again || 0) + 1) > 2) this.arrive(); else { this.road = null; this.job = this.find(); } /* 没停准，再挪一把 */ } return true;
  }
  arrive() { this.mode = 'there'; this.since = 0; this.road = null; this.trips++; this.car.led = true; }
  // 玩够了，或者等不到你再点：旗子收起来，开回去
  leave() { this.drop(); this.car.homeward = true; }
  // 离跑道远了：先找一条回得去的路
  home() { if (this.job || this.mode) return; this.mode = 'home'; this.road = null; this.job = this.back(); }
  *back() { yield* this.chart(); const r = yield* toTrack(this.car.pos, this.G, this.car.yard.T); if (this.mode !== 'home') return; if (r && r.len > 0) this.road = { ...r, i: 0 }; else this.mode = ''; }
  dispose() { this.flag.dispose(); }
}
