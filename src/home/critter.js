// 一只住在窝里的鼠：身子怎么走、怎么转、怎么贴着别人。想做什么在 acts.js，和同伴的事在 social.js。
// 行为全部写成生成器，一步一步往下演。
import { Vector3 } from 'three';
import { PETS } from '../pets.js';
import { Rig } from './rig.js';
import { rectDistance, toWorld } from './nav.js';
import { skin } from './body.js';
import { sectionAt } from './species.js';
import { clamp, ease, range, wrap } from './util.js';
import { acts } from './acts.js';
import { social } from './social.js';
import { handy } from './hand.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs } = Math;
export { TREATS, treatMesh } from './treats.js';

const V = new Vector3();

export class Critter {
  constructor(home, index) {
    this.home = home; this.index = index; this.pet = PETS[index];
    this.rig = new Rig(this.pet, home.lite);
    const { body } = this.pet, S = body.sections;
    this.k = this.pet.scale; this.J = body.joints; this.mid = this.J[2];
    this.front = (this.J[4] - this.mid) * this.k; // 身子中点到头关节
    this.nose = (body.nose.z - this.mid) * this.k; this.rump = (this.mid - S[0][0]) * this.k;
    this.r = body.radius * this.k * 1.06;
    const z0 = S[0][0], len = S[S.length - 1][0] - z0;
    this.balls = [0.16, 0.36, 0.53, 0.69, 0.87].map((t) => ({ at: z0 + len * t, x: 0, z: 0, r: sectionAt(S, z0 + len * t)[0] * this.k + 0.03 }));
    if (this.pet.dumbo) this.balls[3].r += 0.12;
    this.c = new Vector3(); this.h = random() * PI * 2; this.bend = 0; this.pitch = 0;
    this.ground = this.J.map(() => new Vector3()); this.shown = this.J.map(() => new Vector3()); this.old = this.shown.map((v) => v.clone());
    this.off = { x: 0, z: 0 }; this.was = { x: 0, z: 0, h: 0 };
    this.mode = 'still'; this.speed = 0; this.blend = 1; this.first = true; this.pace = 0;
    this.need = { energy: range(0.35, 0.95), food: range(0.4, 0.9), water: range(0.4, 0.9), fun: range(0.3, 0.8) };
    this.status = '在发呆'; this.doing = 'idle'; this.inside = null; this.slot = null; this.busy = false; this.duet = null; this.buddy = null; this.touching = 0; this.lived = 0;
    this.action = {
      tailFloor: (x, z, y) => this.tailFloor(x, z, y),
      tailPush: (p, r) => this.home.tailPush(this, p, r),
    };
    this.queue = null; this.tidy(); this.script = this.live();
  }
  get asleep() { return this.rig.goal.shut === 1; }
  get onFloor() { return !this.inside && !this.busy; }
  // 能被叫去一起玩的：站在地上、没在忙，也没有谁正走过来找它
  get free() { return !this.held && this.ready; }
  freeFor(o) { return (!this.held || this.held === o) && this.ready; }
  get ready() { return !this.fond && this.onFloor && this.mode === 'still' && !this.slot && !this.asleep && !this.duet && !this.queue && !this.prop && this.doing !== 'stroked' && this.doing !== 'hand' && this.rig.group.visible; }
  get energy() { return this.need.energy; }
  get hunger() { return 1 - this.need.food; }
  get thirst() { return 1 - this.need.water; }
  get bond() { return this.home.getBond?.(this.index) ?? 2; }
  say(kind, gain) { this.home.sound?.(kind, this.index, gain); }
  tell(kind, data) { this.home.emit(kind, { pet: this.index, ...data }); }

  put(x, z, h) { this.c.set(x, 0, z); this.h = h; this.bend = this.bendTo = this.pitch = 0; this.mode = 'still'; this.speed = 0; this.first = true; this.off.x = this.off.z = 0; }
  // 换事情做之前把手脚收好
  tidy() {
    const a = this.action; a.mouth = a.paw = a.earTo = a.belt = a.surface = null; a.sniff = undefined; a.fold = a.kick = a.air = 0; a.boggle = false; this.jam = 0; this.backing = false; this.dodge = null; this.seeking = null; this.unbend = 0;
    this.shutTo = undefined; this.lookAt = null; this.bendTo = 0; this.rollTo = 0; this.pitchTo = 0; this.rig.bob = 0; this.rig.tilt = 0; this.rig.load = 0; this.reachOut = this.leanOn = false; this.pillow = this.pal = this.nestle = null; this.speed = 0; this.duet = null; this.buddy = null; this.guest = null;
    if (this.rig.roll > PI) this.rig.roll -= PI * 2; if (this.rig.roll < -PI) this.rig.roll += PI * 2;
    if (this.prop) { const t = this.prop.userData.treat; if (t && !this.inside) { const m = this.rig.mouthPoint(); this.home.lay(t, m.x, m.z, m.y); } this.drop(); }
  }

  // 身子在地上的投影：五个圆，跟着真实的骨头走
  circles() { return this.balls; }
  trace() { for (const b of this.balls) { skin(this.rig, 0, this.pet.body.spineY, b.at, V); b.x = V.x; b.z = V.z; } }

  // —— 每帧 ——
  update(dt) {
    const n = this.need, rig = this.rig, hard = this.pace > 1.8 * this.k ? 1 : 0;
    n.energy = this.asleep ? min(1, n.energy + dt / 70) : max(0, n.energy - dt * (hard ? 1 / 100 : 1 / 280));
    n.food = max(0, n.food - dt / 300); n.water = max(0, n.water - dt / 260); n.fun = max(0, n.fun - dt / 150);
    const a = this.action; a.boggle = false; a.lean = a.sink = a.deep = a.paw2 = a.flick = a.shake = a.meek = 0; this.dt = dt; this.lived += dt;
    if (this.queue && !this.busy) this.swap(this.queue);
    if (this.script.next(dt).done) { this.halt(); this.tidy(); this.script = this.live(); }
    if (this.leanOn && this.rest2) this.paws(...this.rest2);
    if (this.pillow?.asleep) { this.action.mouth = this.chinOn(this.pillow, 0.13); this.reachOut = true; }
    this.action.shut = this.shutTo; this.melt(dt);
    this.pose(dt);
  }
  // 就地被摸：睡着、躺在吊床上、坐在你手心里、正吃着……都不打断，只在姿势上叠一层
  fondle() { (this.fond ||= { t: 0, idle: 0, w: 0, lean: 0, was: this.status, said: null }).idle = 0; }
  melt(dt) {
    const a = this.action, q = this.fond, rig = this.rig;
    if (this.twitch > 0) { this.twitch -= dt; a.flick = min(1, this.twitch * 3); }
    if (!q) return;
    const on = (q.idle += dt) < 1.1, z = this.asleep; if (on) q.t += dt;
    q.w += ((on ? 1 : 0) - q.w) * min(1, dt * (on ? 3 : 2.2)); q.lean += ((on ? this.leanTo || 0 : 0) - q.lean) * min(1, dt * 3);
    a.lean = q.lean * q.w; a.sink = q.w * (z ? 0.5 : 1); a.deep = q.w; a.meek = (z ? 0.35 : 0.55) * q.w;
    const purr = on && q.t > 2.2 && q.t % (z ? 6.5 : 4.6) < (z ? 0.8 : 1);
    if (z) { a.paw2 = q.w * max(0, sin(q.t * 1.1 - 0.6)); if (q.t < 0.9) a.flick = 1 - q.t / 0.9; } else a.shut = purr ? 0 : max(a.shut ?? rig.goal.shut ?? 0, 0.78 * q.w);
    if (purr) { a.boggle = true; rig.lookPitch += 0.009 * sin(rig.time * 46); }
    if (on && q.t > 0.4 && (!q.said || this.status !== q.said)) { if (q.said) q.was = this.status; this.status = q.said = z ? '睡着觉往你手边靠' : '眯着眼让你摸'; }
    if (!on && q.w < 0.06) this.unfond();
  }
  unfond() { const q = this.fond; if (!q) return; this.fond = null; if (this.status === q.said) this.status = q.was; if (q.t > 1.6) this.tell('petted', { sec: +q.t.toFixed(1) }); }
  swap(next) { this.queue = null; this.unfond(); this.script.return(); this.halt(); this.tidy(); this.script = next; this.lived = 0; }

  pose(dt) {
    const rig = this.rig, k = this.k;
    if (this.mode === 'still') {
      if (this.bendTo !== null) this.bend += (this.bendTo - this.bend) * min(1, dt * (this.unbend || (this.bendTo ? 2.6 : 1.7)));
      this.pitch += (this.pitchTo - this.pitch) * min(1, dt * 14);
      if (this.action.mouth && this.reachOut) this.lunge(dt);
      this.lineUp();
    } else if (this.mode === 'track') { // 走着的时候位置和朝向也随时更新，别的鼠要靠它判断离得多远
      this.follow(dt); const g = this.ground; this.c.x = g[2].x; this.c.z = g[2].z; this.h = atan2(g[3].x - g[1].x, g[3].z - g[1].z);
    }
    else this.onWheel(dt);
    const d = clamp(this.rollTo - rig.roll, -7.5 * dt, 7.5 * dt); rig.roll += d;
    this.blend = min(1, this.blend + dt / 0.34);
    const e = this.first ? 1 : ease(this.blend), was = this.was;
    for (let i = 0; i < 5; i++) this.shown[i].lerpVectors(this.first ? this.ground[i] : this.old[i], this.ground[i], e);
    const a = this.shown[4], b = this.shown[3], g = this.shown, l = hypot(a.x - b.x, a.z - b.z) || 1;
    this.fwd = { x: (a.x - b.x) / l, z: (a.z - b.z) / l };
    const h = atan2(g[3].x - g[1].x, g[3].z - g[1].z);
    if (this.first) { was.x = g[2].x; was.z = g[2].z; was.h = h; }
    // 脚步按身子真正挪动的快慢来迈，推着走、转身也一样
    const go = this.mode === 'wheel' ? this.speed : min(6 * k, hypot(g[2].x - was.x, g[2].z - was.z) / dt), turn = clamp(wrap(h - was.h) / dt, -9, 9);
    was.x = g[2].x; was.z = g[2].z; was.h = h;
    this.pace += (go - this.pace) * min(1, dt * 12);
    rig.turn += (turn - rig.turn) * min(1, dt * 10);
    let step = max(this.pace, abs(rig.turn) * 0.42 * k); if (step < 0.09 * k || this.action.air > 0.3) step = 0;
    const fast = clamp((step / k - 1.2) / 1.6, 0, 1), cycle = this.pet.body.stride * k * (1.12 + 0.62 * fast);
    rig.swing = 0.42 + 0.13 * fast; rig.rate = step / cycle; rig.gait += dt * rig.rate; rig.pace = this.pace;
    rig.run += (min(1, step / (1.5 * k)) - rig.run) * min(1, dt * 10);
    const push = rig.load ? -0.04 : clamp((go - this.pace) / k * 0.05, -0.05, 0.05); rig.shift += (push - rig.shift) * min(1, dt * 10);
    this.look(dt);
    rig.update(dt, this.shown, this.action);
    this.trace(); this.first = false;
  }
  shift() { this.old = this.shown.map((v) => v.clone()); this.blend = 0; }
  // 从路上停下来，保持现在这个姿势
  halt() {
    if (this.mode !== 'still') {
      const g = this.shown, m = this.mode; this.mode = 'still';
      if (m === 'track') this.rest(g); else this.action.belt = this.action.surface = null;
      this.shift(); this.home.hush?.(this);
    }
    this.speed = 0; this.rig.load = 0;
  }
  rest(g) {
    this.c.copy(g[2]); this.off.x = this.off.z = 0;
    const a = atan2(g[1].x - g[0].x, g[1].z - g[0].z), b = atan2(g[4].x - g[3].x, g[4].z - g[3].z);
    this.h = atan2(g[3].x - g[1].x, g[3].z - g[1].z); this.bend = clamp(wrap(b - a) / 0.85, -3.4, 3.4); this.pitch = 0;
  }
  lineUp() {
    const { ground: g, J, k, c, h, bend } = this, tilt = sin(this.pitch);
    for (let i = 0; i < 5; i++) {
      const o = (J[i] - this.mid) * k;
      // 转身、蜷起来时身子弯成一段弧
      if (abs(bend) < 1e-3) g[i].set(c.x + sin(h) * o, c.y, c.z + cos(h) * o);
      else { const q = (bend * o) / k, R = k / bend; g[i].set(c.x + R * (cos(h) - cos(h + q)), c.y, c.z + R * (sin(h + q) - sin(h))); }
      g[i].y += tilt * o;
    }
  }
  at(s) {
    const t = this.track, L = this.len;
    if (s <= 0) { const a = t[0], b = t[1], l = L[1] || 1; return [a.x + ((b.x - a.x) * s) / l, a.y, a.z + ((b.z - a.z) * s) / l]; }
    let i = min(this.seg || 1, t.length - 1);
    while (i > 1 && L[i - 1] > s) i--;
    while (i < t.length - 1 && L[i] < s) i++;
    this.seg = i;
    const a = t[i - 1], b = t[i], q = min(1, (s - L[i - 1]) / (L[i] - L[i - 1] || 1));
    return [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, a.z + (b.z - a.z) * q];
  }
  follow(dt = 0) {
    const f = Math.exp(-dt * 1.6); this.off.x *= f; this.off.z *= f;
    for (let i = 4; i >= 0; i--) { this.ground[i].set(...this.at(this.s - (this.J[4] - this.J[i]) * this.k)); this.ground[i].x += this.off.x; this.ground[i].z += this.off.z; }
  }
  onWheel(dt) {
    const w = this.wheeling, R = w.R * this.home.unit;
    for (let i = 0; i < 5; i++) {
      const o = ((this.J[i] - this.mid - 0.12) * this.k) / R;
      this.ground[i].set(this.c.x + sin(this.h) * sin(o) * R, this.c.y + R * (1 - cos(o)), this.c.z + cos(this.h) * sin(o) * R);
    }
    w.spin.rotation.x -= (dt * this.speed) / R;
  }
  // 往目标上凑：前后挪、稍微转头，凑到了就停；挨着同伴就不再往前
  lunge(dt) {
    const m = this.action.mouth, p = this.rig.mouthPoint(V), k = this.k, sx = sin(this.h), sz = cos(this.h);
    let f = (m.x - p.x) * sx + (m.z - p.z) * sz; const side = (m.x - p.x) * sz - (m.z - p.z) * sx;
    if (this.jam > 0 && !this.slot) this.jam -= dt;
    if ((this.touching > 0.004 || this.jam > 0) && f > 0) f = 0; // 顶到东西了就不再往前拱，剩下的靠伸脖子
    // 碗、水盆有沿：先抬头越过去，到了里面再低头
    const rim = this.slot?.s.rim; this.action.over = rim ? 0.17 * this.home.unit * clamp((hypot(m.x - p.x, m.z - p.z) - 0.06) / 0.16, 0, 1) : 0;
    if (rim && f > 0.05 && f < 0.5 && p.y < m.y + this.action.over - 0.05) f = 0;
    if (abs(f) > 0.012) { const v = clamp(f * 5, -0.9 * k, 0.9 * k) * dt; this.c.x += sx * v; this.c.z += sz * v; }
    if (abs(side) > 0.015) this.h += clamp((side / this.nose) * 3, -1, 1) * dt;
  }
  // 被挤开：在路上就整条路平移一点，站着就挪身子并顺势转一转
  nudge(x, z, turn = 0) {
    if (this.mode === 'track') {
      // 顺着路的那部分算作退一步，横着的才是偏移；偏太远就算迷路，重新找路
      const a = this.shown[4], b = this.shown[2], l = hypot(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l, f = min(0, x * ux + z * uz); this.s = max(this.len[5] - 0.6 * this.k, this.s + f); this.off.x += x - ux * f; this.off.z += z - uz * f;
      if (hypot(this.off.x, this.off.z) > 0.42 * this.k) this.lost = true;
    } else if (this.mode === 'still') { this.c.x += x; this.c.z += z; this.h += turn; }
    if (this.blend < 1) for (const v of this.old) { v.x += x; v.z += z; }
    if (this.mode !== 'wheel') { this.rig.slide(x, z); for (const v of this.shown) { v.x += x; v.z += z; } for (const b of this.balls) { b.x += x; b.z += z; } this.pts = null; }
  }
  look(dt) {
    const rig = this.rig; let t = this.lookAt, y = 0, p = 0;
    const g = this.rig.joint[4];
    if (this.heard && (this.heard.t -= dt) <= 0) this.heard = null;
    const hear = this.heard && this.heard.t < this.heard.on ? this.heard : null;
    if (hear) t = hear;
    if (this.asleep) { if (this.fond) { y = this.fond.lean * 0.3 * this.fond.w; p = 0.13 * this.fond.w; } }
    else if (this.turning) y = clamp(this.turning, -0.8, 0.8); // 先转头，身子再跟
    else if (this.mode === 'track') { const a = this.at(min(this.len[this.len.length - 1], this.s + 0.55 * this.k)); this.at(this.s); y = clamp(wrap(atan2(a[0] + this.off.x - this.shown[4].x, a[2] + this.off.z - this.shown[4].z) - rig.yaw), -0.5, 0.5); if (hypot(a[0] + this.off.x - this.shown[4].x, a[2] + this.off.z - this.shown[4].z) < 0.2 * this.k) y = 0; }
    else if (t) { y = wrap(atan2(t.x - g.x, t.z - g.z) - rig.yaw); if (abs(y) > 2.3) y = 0; y = clamp(y, -0.85, 0.85); p = clamp(((t.y ?? 0.4) - g.y) * 0.35, -0.35, 0.5); }
    else if (this.mode === 'still' && this.pace < 0.2 && rig.goal.hands !== 'mouth' && !this.action.mouth) y = sin(rig.time * 0.7) * 0.25;
    rig.lookYaw += (y - rig.lookYaw) * min(1, dt * (this.turning ? 11 : 5)); rig.lookPitch += (p - rig.lookPitch) * min(1, dt * 5);
    this.action.earTo = hear || this.earsTo || null;
  }
  hear(x, z, y = 0.8, delay = 0, hold = 1.6) { this.heard = { x, y, z, on: hold, t: hold + delay }; }

  tailFloor(x, z, y) {
    const w = this.mode === 'wheel' || this.perched ? this.wheeling : null;
    if (w) { const R = w.R * this.home.unit, d = (x - this.c.x) * sin(this.h) + (z - this.c.z) * cos(this.h); return this.c.y + R - Math.sqrt(max(0.01, R * R - d * d)); }
    return this.home.floorUnder(this, x, z, y);
  }

  // —— 基本动作 ——
  *wait(t, each) { for (let q = 0; q < t;) { const dt = yield; q += dt; each?.(q, dt); } }
  *face(h, quick = 1) {
    this.halt();
    let d = wrap(h - this.h);
    if (abs(d) > 0.12) this.rig.setPose('stand', 9);
    try {
      for (let t = 0; abs(d) > 0.1 && t < 2.6;) {
        this.turning = d; const dt = yield; t += dt;
        const v = clamp(d * 3, -3.6, 3.6) * quick * min(1, 0.25 + t * 4 * quick); this.h += abs(v * dt) > abs(d) ? d : v * dt;
        this.bendTo = null; this.bend += (clamp(d, -1, 1) * 0.95 - this.bend) * min(1, dt * (abs(this.bend) > 1 ? 3.5 : 8));
        d = wrap(h - this.h);
      }
    } finally { this.turning = 0; this.bendTo = 0; }
    for (let t = 0; abs(this.bend) > 0.12 && t < 0.5;) { const dt = yield; t += dt; this.bend *= 1 - min(1, dt * 7); }
  }
  *faceTo(p) { yield* this.face(atan2(p.x - this.c.x, p.z - this.c.z)); }
  begin(points) {
    const g = this.ground; this.lineUp();
    const back = { x: 2 * g[0].x - g[1].x, y: g[0].y, z: 2 * g[0].z - g[1].z };
    this.track = [back, ...g.map((v) => ({ x: v.x, y: v.y, z: v.z })), ...points];
    this.len = [0]; for (let i = 1; i < this.track.length; i++) { const a = this.track[i - 1], b = this.track[i]; this.len.push(this.len[i - 1] + hypot(b.x - a.x, b.z - a.z)); }
    this.s = this.len[5]; this.seg = 5; this.mode = 'track'; this.off.x = this.off.z = 0; this.lost = false;
  }
  // 沿折线走到头。前面有同伴就停下让一让
  *run(points, speed, { yieldTo = true, until } = {}) {
    const give = typeof yieldTo === 'function' ? yieldTo : () => yieldTo;
    if (this.pace < 0.1) { this.rig.load = 1; yield* this.wait(0.09); this.rig.load = 0; } // 先往后坐一下再起步
    this.begin(points);
    const end = this.len[this.len.length - 1]; let stuck = 0, mark = this.s, idle = 0;
    while (this.s < end - 0.01) {
      const dt = yield; let v = speed * min(1, max(0.22, (end - this.s) / (0.5 * this.k)));
      if (give() && this.blocked()) { v = 0; stuck += dt; if (stuck > 0.9 + this.index * 0.13) { this.halt(); return false; } } else stuck = max(0, stuck - dt);
      this.speed += (v - this.speed) * min(1, dt * (v ? 6 : 16));
      this.s = min(end, this.s + this.speed * dt);
      if (until?.()) { this.halt(); return true; }
      // 走了一阵其实没挪地方（被挤在墙角、对方睡着了不让路）：算了，重新想办法
      if (this.s > mark + 0.05) { mark = this.s; idle = 0; } else if ((idle += dt) > 1.5 && give()) { this.halt(); return false; }
      if (this.lost && give()) { this.halt(); return false; }
    }
    this.follow(); this.rest(this.ground); this.mode = 'still'; this.speed = 0; this.shift();
    return true;
  }
  blocked() {
    const f = this.r * 0.75, k = this.k, L = this.len[this.len.length - 1], g = this.shown[4], o0 = this.off;
    const look = [0.38, 0.75].map((d) => this.at(min(L, this.s + d * k))); this.at(this.s);
    const hit = (q) => look.some((a) => { const x = a[0] + o0.x, z = a[2] + o0.z, d = hypot(x - q.x, z - q.z); return d < q.r + f && d < hypot(g.x - q.x, g.z - q.z); });
    return this.home.hand.circles().some(hit) || this.home.pets.some((o) => o !== this && o !== this.guest && o.onFloor && o.rig.group.visible && hypot(o.shown[2].x - g.x, o.shown[2].z - g.z) < 2.6 && o.circles().some(hit));
  }
  *goTo(x, z, { speed = 1.25, until, near = 0, tries = 6, rush = false } = {}) {
    speed *= this.k * (this.pet.tempo || 1);
    for (let n = 0; n < tries; n++) {
      if (hypot(x - this.c.x, z - this.c.z) < 0.25 + near) return true;
      const others = this.home.pets.filter((o) => o !== this && o !== this.guest && o.onFloor && (n || rush || o.mode === 'still')).flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 }))).concat(this.home.hand.circles());
      let p = this.home.nav.path(this.c, { x, z }, this.r + 0.06, others);
      if (!p && n > (rush ? 0 : 1)) p = this.home.nav.path(this.c, { x, z }, this.r + 0.06);
      if (!p || p.length < 2) { yield* this.wait(rush ? 0.12 : range(0.4, 1.1)); if (until?.()) return true; continue; }
      const { h, rest } = this.ahead(p);
      this.rig.setPose('stand', 8);
      if (abs(wrap(h - this.h)) > 0.35 || rest.length < 2) yield* this.face(h, rush ? 1.7 : 1);
      if (!rest.length) return true;
      if (yield* this.run(rest, speed, { until })) return true;
      yield* this.wait(rush ? 0.05 : range(0.1, 0.6));
    }
    return false;
  }
  ahead(p) { // 头应该先对准路径上离身体一个头长的地方
    let i = 1; while (i < p.length - 1 && hypot(p[i].x - this.c.x, p[i].z - this.c.z) < this.front * 1.15) i++;
    const q = p[i]; return { h: atan2(q.x - this.c.x, q.z - this.c.z), rest: p.slice(i).filter((v) => hypot(v.x - this.c.x, v.z - this.c.z) > this.front * 1.05).map((v) => ({ x: v.x, y: 0, z: v.z })) };
  }
  *hop(x, y, z, h, height, back = false) {
    this.busy = true;
    const a = this.c.clone(), h0 = this.h, dh = wrap(h - h0), d = hypot(x - a.x, z - a.z), T = max(0.4, d / (3 * this.k ** 0.5));
    if (height > 0.12) { this.rig.setPose('crouch', 14); this.rig.load = 1; yield* this.wait(0.17); this.rig.load = 0; }
    this.rig.setPose('stand', 10);
    for (let t = 0; t < 1;) {
      const dt = yield; t = min(1, t + dt / T); const e = t < 0.5 ? t * (0.6 + 0.8 * t) : 1 - (1 - t) * (0.6 + 0.8 * (1 - t));
      const y0 = this.c.y; this.c.set(a.x + (x - a.x) * e, a.y + (y - a.y) * min(1, e * (y > a.y ? 1.35 : 1)) + 4 * e * (1 - e) * height, a.z + (z - a.z) * e);
      this.pitchTo = back || t > 0.92 ? 0 : clamp(((this.c.y - y0) / dt) * 0.16, -0.38, 0.55); this.action.air = height > 0.12 ? min(1, sin(t * PI) * 1.8) : 0;
      this.h = h0 + dh * ease(t);
    }
    this.pitchTo = 0; this.action.air = 0; this.busy = false;
  }
  drop() { if (this.prop) { this.prop.removeFromParent(); this.prop = null; } }
  // 东西叼在嘴里 / 捧在两只前爪中间
  hold(mesh, mouth, size = 0.05) {
    this.drop(); const s = this.pet.body.nose; this.prop = mesh; mesh.scale.divideScalar(this.k);
    mesh.position.set(0, s.y - (mouth ? 0.07 : 0.075) - size * 0.35 / this.k, s.z + (mouth ? 0.02 : 0.005) + size * 0.4 / this.k); mesh.rotation.set(0, 0, mouth ? 0 : 0.6); this.rig.headGroup.children[0].add(mesh);
  }
  // 前爪搭上去：够得着才搭
  paws(l, r) {
    const reach = (this.pet.body.shoulder.upper + this.pet.body.shoulder.lower) * this.k * 1.12, j = this.rig.joint[3];
    const ok = (p) => (p && hypot(p.x - j.x, p.y - j.y, p.z - j.z) < reach + 0.17 * this.k ? p : null);
    this.action.paw = [ok(l), ok(r)];
  }

  // —— 用家具 ——
  find(act, filter) {
    return this.home.items.flatMap((f) => f.spots.filter((s) => s.act === act && (!filter || filter(f))).flatMap((s) => (s.seats || [[0, 0, 0, 0]]).map((seat, i) => ({ f, s, seat, i }))))
      .filter(({ f, s, i }) => !s.taken[i] && this.home.usable(f, s) && !(s.act === 'sleep' && s.inside && this.home.data.solo && i > 0));
  }
  path(f, list) { const u = this.home.unit; return list.map(([x, y, z]) => ({ ...toWorld(f, u, x, z), y: y * u })); }
  *enter(slot, speed) {
    const { f, s, seat, i } = slot, u = this.home.unit;
    s.taken[i] = this; this.slot = slot;
    const way = s.ways ? s.ways[i] : null, from = way ? this.standFor(this.path(f, way.in), toWorld(f, u, ...s.from)) : toWorld(f, u, ...s.from);
    if (!(yield* this.goTo(from.x, from.z, { speed })) || f.gone) { this.release(); return false; }
    for (let t = 0; s.door && s.door !== this;) { t += yield; if (t > 9) { this.release(); return false; } } // 门口一次过一只
    s.door = this;
    const P = toWorld(f, u, seat[0], seat[2]);
    if (way) {
      const pts = this.path(f, way.in); this.rig.mirror = way.curl || this.rig.mirror; this.rig.setPose('stand', 8);
      yield* this.line(pts); this.busy = true;
      yield* this.run(pts, (way.leap ? 2.1 : 1.05) * this.k, { yieldTo: false, until: way.leap && (() => this.leaping()) });
      this.action.air = 0;
      this.inside = slot; this.rig.setPose('crouch', 6);
      // 坐稳：身子挪到位子正中
      const x0 = this.c.x, y0 = this.c.y, z0 = this.c.z, h0 = this.h, dh = wrap(f.a + seat[3] - h0), bend = this.bend; this.bendTo = null;
      yield* this.wait(0.6, (t) => { const e = ease(min(1, t / 0.6)); this.c.set(x0 + (P.x - x0) * e, y0 + (seat[1] * u - y0) * e, z0 + (P.z - z0) * e); this.h = h0 + dh * e; this.bend = bend + ((way.curl || 0) * 2.6 - bend) * e; });
      this.bendTo = this.bend; this.busy = false;
    } else if (s.reach !== undefined) {
      // 站在跟前用的（碗、水壶、树枝）：按自己的个头决定站多远
      yield* this.faceTo(P);
    } else {
      const h = f.a + seat[3], d = wrap(atan2(P.x - this.c.x, P.z - this.c.z) - h); yield* this.face(s.wheel ? h + clamp(d, -0.35, 0.35) : atan2(P.x - this.c.x, P.z - this.c.z));
      this.inside = slot; yield* this.hop(P.x, seat[1] * u, P.z, s.wheel ? h : this.h, (s.hop || 0) * u, s.wheel);
    }
    s.door = null;
    return !f.gone;
  }
  // 进门前先站到正对门口、离门一个身位的地方；放不下就站门口
  standFor(pts, door) { const a = pts[0], b = pts[1], l = hypot(b.x - a.x, b.z - a.z) || 1; for (const d of [this.nose + 0.1, this.nose - 0.25]) { const p = { x: a.x - ((b.x - a.x) / l) * d, z: a.z - ((b.z - a.z) / l) * d }; if (this.home.nav.clearance(p.x, p.z) > this.r + 0.05) return p; } return door; }
  // 退到正对门口的地方，身子和通道对齐再进
  *line(pts) {
    const a = pts[0], b = pts[1] || pts[0], l = hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    yield* this.face(atan2(ux, uz));
    const back = this.nose + 0.1, x = a.x - ux * back, z = a.z - uz * back; let v = 0;
    for (let t = 0; t < 2.2;) { const d = hypot(x - this.c.x, z - this.c.z); if (d < 0.05) break; const dt = yield; t += dt; v = min(v + 4 * dt, 1.1 * this.k, d * 5 + 0.1); const m = min(1, (v * dt) / d); this.c.x += (x - this.c.x) * m; this.c.z += (z - this.c.z) * m; }
    yield* this.face(atan2(b.x - this.c.x, b.z - this.c.z));
  }
  leaping() { const g = this.ground; this.action.air = g[4].y > 0.25 && g[1].y < 0.72 || g[1].y > 0.25 && g[4].y < 0.6 ? 1 : 0; return false; } // 跳上吊床那一下四脚离地
  release() { if (this.slot) { const { s, i } = this.slot; if (s.taken[i] === this) s.taken[i] = null; if (s.door === this) s.door = null; this.slot = null; } this.perched = false; }
  *leave() {
    this.halt();
    const slot = this.inside;
    if (!slot) { this.release(); this.bendTo = 0; return; }
    const { f, s, i } = slot, u = this.home.unit, from = toWorld(f, u, ...s.from);
    for (let t = 0; s.door && s.door !== this && t < 9;) t += yield;
    s.door = this; this.bendTo = this.bend;
    // 门口有人挡着就等一下
    for (let t = 0; t < 4 && this.home.pets.some((o) => o !== this && o.onFloor && o.circles().some((c) => hypot(c.x - from.x, c.z - from.z) < c.r + this.r));) t += yield;
    this.rig.setPose('stand', 6); this.busy = true;
    const way = s.ways?.[i];
    if (way) {
      const pts = this.path(f, way.out).filter((p) => hypot(p.x - this.c.x, p.z - this.c.z) > this.front * 0.7), n = pts.length; let out = false;
      // 头出来以后接着往外走，直到整个身子都离开家具；头一出来就算在地上了，会给别人让路
      pts.push(...this.clearOut(f, pts[n - 1], pts[n - 2] || this.c));
      yield* this.run(pts, (way.leap ? 1.9 : 1.2) * this.k, { yieldTo: () => out, until: () => {
        if (way.leap) this.leaping();
        if (!out && this.s >= this.len[5 + n] - 0.02) { out = true; this.busy = false; this.inside = null; this.shed = f; }
        return false;
      } });
      this.c.y = 0; this.action.air = 0; this.shed = f;
    } else { this.perched = false; const h = this.h + clamp(wrap(atan2(from.x - this.c.x, from.z - this.c.z) - this.h), -0.5, 0.5); yield* this.hop(from.x, 0, from.z, h, (s.hop || 0) * u, true); }
    this.bendTo = 0; this.busy = false; this.inside = null; this.release();
  }

  // 从 E 点（刚出门口的地方）再走多远，尾巴根才离开家具；挑一个空的方向拐
  clearOut(f, E, from) {
    const l = hypot(E.x - from.x, E.z - from.z) || 1, h = atan2((E.x - from.x) / l, (E.z - from.z) / l), nav = this.home.nav;
    const more = this.front + this.rump + 0.1 - min(...nav.solids.filter((s) => s.f === f).map((s) => rectDistance(s, E.x, E.z))); if (!(more > 0.05)) return [];
    let best = [], top = -1; const n = 4;
    for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
      const list = []; let x = E.x, z = E.z;
      for (let i = 1; i <= n; i++) { const q = h + a * min(1, i / 2); x += (sin(q) * more) / n; z += (cos(q) * more) / n; if (nav.clearance(x, z) < this.r + 0.02 || !this.home.clearOf(this, x, z)) break; list.push({ x, y: 0, z }); }
      const score = list.length - abs(a) * 0.4; if (list.length && score > top) { top = score; best = list; }
    }
    return best;
  }

  // 睡着时被叫：先睁眼、竖耳朵、把身子舒展开，再去做别的
  *rouse() {
    const w = this.inside?.s.ways?.[this.inside.i]?.curl; if (w) this.bendTo = this.bend; else this.unbend = 3.4;
    this.status = '刚睡醒'; this.woke = this.home.time; this.shutTo = 0.75; this.twitch = 0.5; this.rig.setPose('crouch', 2.8);
    yield* this.wait(0.85, (t) => { this.shutTo = max(0, 0.75 - t); }); this.unbend = 0; this.shutTo = undefined; this.tell('wake'); this.home.woken(this);
    if (!this.inside && random() < 0.5) { this.rig.setPose('stretch', 4.5); this.shutTo = 0.7; yield* this.wait(0.7); this.shutTo = undefined; this.rig.setPose('stand', 5); yield* this.wait(0.25); }
  }
  // 打断手里的事，先从窝里出来再说
  interrupt(gen, name) { const self = this; this.next = name; this.queue = (function* () { if (name) self.doing = name; if (self.asleep) yield* self.rouse(); if (self.inside) yield* self.leave(); else self.release(); yield* gen; })(); }
  // 家具被搬走了：抱到空地上
  evict() {
    this.unfond(); this.busy = false; this.script.return(); this.release(); this.inside = null; this.shed = null; this.aboard = false; this.action.surface = this.action.belt = null; this.mode = 'still'; this.wheeling = null; this.tidy(); this.queue = null; this.rig.roll = 0; this.action.air = 0;
    const q = this.home.freeSpot(this, 0.75) || this.home.freeSpot(this, 0.5) || { x: 0, z: 0 };
    this.put(q.x, q.z, random() * 6); this.rig.tailReady = false; this.rig.feet.forEach((f) => (f.ready = false)); this.pose(1 / 60); this.script = this.setDown();
  }
}
Object.assign(Critter.prototype, acts, social, handy);
