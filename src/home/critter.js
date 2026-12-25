// 一只住在窝里的鼠：身子怎么走、怎么转、怎么贴着别人。想做什么在 acts.js，和同伴的事在 social.js，打着玩在 play.js。
// 行为全部写成生成器，一步一步往下演。
import { wingActs } from './wing-acts.js';
import { Vector3 } from 'three';
import { PETS } from '../pets.js';
import { Rig } from './rig.js';
import { rectDistance, toWorld } from './nav.js';
import { climber } from './decks.js';
import { skin } from './body.js';
import { dangle } from './paper.js';
import { sectionAt } from './species.js';
import { clamp, ease, range, wrap } from './util.js';
import { acts } from './acts.js';
import { social } from './social.js';
import { romp } from './play.js';
import { newcomer } from './parcel.js';
import { hoarder } from './hoard.js';
import { leaning } from './lean.js';
import { hosting } from './visitor.js';
import { poser } from './camera.js';
import { handled } from './carry.js';
import { idleActs } from './idle.js';
import { daily } from './daily.js';
import { player } from './film.js';
import { walker } from './ways.js';
import { spots } from './spots.js';
import { climbing, foothold, stepping } from './footing.js';
import { mounting } from './mount.js';
import { natured } from './nature.js';
import { driver } from './driver.js';
import { pawing } from './paws.js';
import { overing } from './over.js';
import { natureOf } from '../sim/nature.js';
import { JOY, fade, lift, unpack } from '../sim/feel.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs } = Math;
export { TREATS, treatMesh } from './treats.js';

const V = new Vector3();

export class Critter {
  constructor(home, index) {
    this.home = home; this.index = index; this.pet = PETS[index]; this.nature = natureOf(this.pet, index); // 性格，见 nature.js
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
    this.need.joy = 0.4 + 0.6 * this.need.fun; { const q = home.getFeel?.(index); if (q) Object.assign(this.need, unpack(q)); } // joy 心情，只给人看（sim/feel.js）；存着上回的就接着上回
    this.status = '在发呆'; this.doing = 'idle'; this.inside = null; this.slot = null; this.busy = false; this.duet = null; this.buddy = null; this.touching = 0; this.lived = 0;
    this.lv = 0; this.link = this.wake = this.bound = null; this.climbAt = home.lvs > 1 ? home.time + range(0, 40) : 0; // 在几层；正走在哪条坡道上；尾巴还没进屋的那条；要去哪层
    this.action = {
      tailFloor: (x, z, y) => this.tailFloor(x, z, y),
      tailPush: (p, r, q) => this.home.tailPush(this, p, r, q),
    };
    this.queue = null; this.tidy(); this.script = this.live();
  }
  get asleep() { return this.rig.goal.shut === 1; }
  get nav() { return this.home.navs[min(this.lv, this.home.navs.length - 1)]; }
  get y0() { return this.home.yOf(this.lv); } // 脚下这层的地面
  get onFloor() { return !this.inside && !this.busy; }
  // 真的在这件家具上：躺着、正爬上去、刚下来还没离开。slot 在动身的时候就订好了，它可能还在别的楼层、还在爬坡，那不算
  lies(f) { return !this.link && this.lv === (f.lv || 0) && ((this.slot?.f === f && (!!this.inside || this.busy)) || this.shed === f); }
  // 能被叫去一起玩的：站在地上、没在忙，也没有谁正走过来找它
  get free() { return !this.held && this.ready && !(this.fresh > this.home.time); }
  freeFor(o) { return (!this.held || this.held === o) && this.ready && (!(this.fresh > this.home.time) || o.doing === 'meet'); } // 刚来的那只先留给排着队来闻它的
  get ready() { return !this.cast && !this.acting && !this.fond && this.bound === null && this.onFloor && this.mode === 'still' && !this.slot && !this.asleep && !this.duet && !this.queue && !this.prop && this.doing !== 'stroked' && this.home.car?.coming?.p !== this && this.rig.group.visible; }
  get energy() { return this.need.energy; }
  get bond() { return this.home.getBond?.(this.index) ?? 2; }
  say(kind, gain) { this.home.sound?.(kind, this.index, gain); }
  tell(kind, data) { this.home.emit(kind, { pet: this.index, ...data }); }

  put(x, z, h, lv = this.lv) { this.lv = this.home.plan.home(lv, this.home.lvs); this.link = this.wake = this.bound = null; this.low = false; this.graze = this.over = this.lean = this.gaze = this.earsTo = this.sitting = null; this.c.set(x, this.y0, z); this.h = h; this.bend = this.bendTo = this.pitch = 0; this.mode = 'still'; this.speed = 0; this.first = true; this.off.x = this.off.z = 0; for (const b of this.balls) { const o = (b.at - this.mid) * this.k; b.x = x + sin(h) * o; b.z = z + cos(h) * o; } /* 身子还没画出来，别人找空地时就得知道它在这儿 */ }
  // 换事情做之前把手脚收好
  tidy() {
    this.acting = false; // 招牌动作演到要紧的那一下之前，别人先不来找它
    if ((this.reachOut || this.backing) && this.slot?.s.reach) this.graze = { f: this.slot.f, max: 9 }; // 脑袋还在碗上就被叫走，慢慢让开
    const a = this.action; a.perch = a.mouth = a.paw = a.hind = a.earTo = a.belt = a.surface = null; a.steep = 0; a.sniff = undefined; a.fold = a.kick = a.air = 0; a.boggle = false; this.jam = 0; this.perch = null; this.backing = this.planted = false; this.dodge = null; this.giving = this.heading = this.claim = null; this.yielding = this.trekking = false; this.gave = 0; this.seeking = null; this.unbend = 0;
    this.shutTo = undefined; this.lookAt = null; this.bendTo = 0; this.rollTo = 0; this.pitchTo = 0; this.rig.bob = 0; this.rig.tilt = 0; this.rig.load = 0; this.reachOut = this.leanOn = false; this.pillow = this.pal = this.nestle = null; this.speed = 0; this.duet = null; this.buddy = null; this.guest = null;
    if (this.rig.roll > PI) this.rig.roll -= PI * 2; if (this.rig.roll < -PI) this.rig.roll += PI * 2;
    if (this.prop) { const t = this.prop.userData.treat; if (t && !this.inside) { const m = this.rig.mouthPoint(); this.home.lay(t, m.x, m.z, max(0.1, m.y - this.y0), this.lv, true); } else if (this.prop.userData.paper) this.dropStrip(); this.drop(); }
  }

  // 身子在地上的投影：五个圆，跟着真实的骨头走
  circles() { return this.settleAt ? [...this.balls, this.settleAt] : this.morsel ? this.laden : this.balls; } // settleAt：正从围栏上翻进来，落脚的那块先占着，见 over.js；morsel：嘴前头叼着的那颗也占地方
  trace() { for (const b of this.balls) { skin(this.rig, 0, this.pet.body.spineY, b.at, V); b.x = V.x; b.z = V.z; const g = this.lean; if (g) { const o = min(0, -0.02 - (g.W.stop || 0) - b.r - this.aheadOf(g.W, V)); b.x += g.n.x * o; b.z += g.n.z * o; } } this.mouthful(); } // 探到栏杆外面的脑袋不算撞着护栏

  // —— 每帧 ——
  update(dt) {
    const n = this.need, rig = this.rig, hard = this.pace > 1.8 * this.k ? 1 : 0;
    n.energy = this.asleep ? min(1, n.energy + dt / 70) : max(0, n.energy - dt * (hard ? 1 / 100 : 1 / 280));
    const far = this.home.lvs > 1 ? 0.6 : 1; n.food = max(0, n.food - (far * dt) / 300); n.water = max(0, n.water - (far * dt) / 260); /* 粮和水都在一楼，楼高了就耐一点，不然老在路上跑 */ n.fun = max(0, n.fun - dt / 150);
    n.joy = (this.fond ? this.fond.idle < 1.1 : this.doing === 'stroked') ? lift(n.joy, JOY.rub * dt) : fade(n.joy, dt); // 正被你摸着就涨
    const a = this.action; a.boggle = false; a.lean = a.sink = a.deep = a.paw2 = a.flick = a.shake = a.meek = a.poise = a.trail = a.lick = a.lickUp = a.plump = 0; this.dt = dt; this.lived += dt;
    const slow = this.queue && this.mode === 'wheel' && this.speed > 0.3 * this.k; if (slow) this.speed = max(0, this.speed - 5.5 * this.k * dt); // 在跑轮上被叫：先收住脚，轮子慢下来再走
    if (this.queue && !this.busy && !slow) this.swap(this.queue);
    if (!slow && this.script.next(dt).done) { this.halt(); this.tidy(); this.script = this.live(); }
    if (this.leanOn && this.rest2) { // 够得着了先搭一只，另一只慢一点跟上
      const r = this.rest2; r.first ??= random() < 0.5 ? 0 : 1; this.paws(...r); const p = this.action.paw; if (p[r.first] || r.t) r.t = (r.t || 0) + dt; if (!(r.t > 0.17)) p[1 - r.first] = null;
    }
    if (this.pillow && (this.pillow.lv !== this.lv || hypot(this.pillow.c.x - this.c.x, this.pillow.c.z - this.c.z) > 2.4)) { this.pillow = null; this.action.mouth = null; this.reachOut = false; } // 枕着的那只醒来走远了，不追着它挪
    if (this.pillow?.asleep) { this.action.mouth = this.chinOn(this.pillow, 0.13); this.reachOut = true; }
    if (this.lean && this.lean.dir !== -1) a.poise = this.lean.w;
    a.grounded = !!a.mouth && !a.paw && !this.slot && !this.lean && /^(ground|reach)$/.test(this.rig.goal.hands); // 鼻子凑到别人身上去的时候，前爪还撑在地上
    this.action.shut = this.shutTo; this.melt(dt);
    this.pose(dt);
  }
  // 就地被摸：睡着、躺在吊床上、正吃着……都不打断，只在姿势上叠一层
  fondle() { (this.fond ||= { t: 0, idle: 0, w: 0, lean: 0, was: this.status, said: null }).idle = 0; }
  melt(dt) {
    const a = this.action, q = this.fond, rig = this.rig;
    if (this.twitch > 0) { this.twitch -= dt; a.flick = min(1, this.twitch * 3); }
    if (!q) return;
    const on = (q.idle += dt) < 1.1, z = this.asleep; if (on) q.t += dt;
    q.w += ((on ? 1 : 0) - q.w) * min(1, dt * (on ? 3 : 2.2)); q.lean += ((on ? this.leanTo || 0 : 0) - q.lean) * min(1, dt * 3);
    a.lean = q.lean * q.w; a.sink = q.w * (z ? 0.5 : 1); a.deep = q.w; a.meek = (z ? 0.35 : 0.55) * q.w;
    const purr = on && q.t > 2.2 && q.t % (z ? 6.5 : 4.6) < (z ? 0.8 : 1);
    if (z) { a.paw2 = q.w * max(0, sin(q.t * 1.1 - 0.6)); if (q.t < 0.9) a.flick = 1 - q.t / 0.9; } else a.shut = purr && !this.pet.hamster ? 0.45 : max(a.shut ?? rig.goal.shut ?? 0, 0.78 * q.w);
    if (purr) { a.boggle = !this.pet.hamster; /* 磨牙时半眯着眼一鼓一鼓，大鼠才这样 */ rig.lookPitch += 0.009 * sin(rig.time * 46); }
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
      this.follow(dt); const g = this.ground; this.c.x = g[2].x; this.c.z = g[2].z; if (this.link || this.hoop) this.c.y = g[2].y; this.h = atan2(g[3].x - g[1].x, g[3].z - g[1].z);
    }
    else this.onWheel(dt);
    const rv = (this.rolling || 7.5) * dt, d = clamp(this.rollTo - rig.roll, -rv, rv); rig.roll += d; if (this.rolling && !this.rollTo && abs(rig.roll) < 0.01) this.rolling = 0; // rolling：侧躺的，翻回来慢一点
    this.blend = min(1, this.blend + dt / 0.34);
    const e = this.first ? 1 : ease(this.blend), was = this.was;
    for (let i = 0; i < 5; i++) this.shown[i].lerpVectors(this.first ? this.ground[i] : this.old[i], this.ground[i], e);
    const a = this.shown[4], b = this.shown[3], g = this.shown, l = hypot(a.x - b.x, a.z - b.z) || 1;
    this.fwd = { x: (a.x - b.x) / l, z: (a.z - b.z) / l };
    const h = atan2(g[3].x - g[1].x, g[3].z - g[1].z);
    if (this.first) { was.x = g[2].x; was.z = g[2].z; was.h = h; }
    // 脚步按身子真正挪动的快慢来迈，推着走、转身也一样
    const go = this.scaling || this.riding && this.outing?.up > 0.5 ? 0 : this.mode === 'wheel' || this.hoop?.on ? this.speed : min(6 * k, hypot(g[2].x - was.x, g[2].z - was.z) / dt), turn = this.riding || this.scaling ? 0 : clamp(wrap(h - was.h) / dt, -9, 9);
    was.x = g[2].x; was.z = g[2].z; was.h = h;
    this.pace += (go - this.pace) * min(1, dt * 12);
    rig.turn += (turn - rig.turn) * min(1, dt * 10);
    let step = max(this.pace, abs(rig.turn) * 0.42 * k); if (step < 0.09 * k || this.action.air > 0.3) step = 0;
    const fast = clamp((step / k - 1.2) / 1.6, 0, 1), cycle = this.pet.body.stride * k * (1.12 + 0.62 * fast) * (this.gait && fast < 0.6 ? this.gait.step : 1);
    rig.swing = 0.42 + 0.13 * fast; rig.rate = step / cycle; rig.gait += dt * rig.rate; rig.pace = this.pace;
    rig.run += (min(1, step / (1.5 * k)) - rig.run) * min(1, dt * 10);
    const push = rig.load ? -0.04 : clamp((go - this.pace) / k * 0.05, -0.05, 0.05); rig.shift += (push - rig.shift) * min(1, dt * 10);
    this.look(dt); this.action.foothold = foothold(this); if (!this.hoop && !this.scaling && !this.outing?.treads) this.action.place = stepping(this);
    rig.update(dt, this.shown, this.action); this.tongue();
    this.trace(); this.first = false;
  }
  shift() { this.old = this.shown.map((v) => v.clone()); this.blend = 0; }
  // 从路上停下来，保持现在这个姿势
  halt() {
    if (this.mode !== 'still') {
      const g = this.shown, m = this.mode; this.mode = 'still';
      if (m === 'track') this.rest(g); else { this.action.belt = this.action.surface = null; const b = 0.12 * this.k; this.c.x -= sin(this.h) * b; this.c.z -= cos(this.h) * b; } // 跑着的时候身子比轴心靠后一点，停下来也就在那儿
      if (m === 'track' && !this.link && !this.inside && !this.hoop && !this.over && (!this.busy || abs(this.c.y - this.y0) < 0.06)) this.c.y = this.y0; // 正从窝里跳下来就被叫走：落到地上，别停在半空
      this.shift(); this.home.hush?.(this);
    }
    this.speed = 0; this.rig.load = 0;
  }
  rest(g) {
    this.c.copy(g[2]); this.off.x = this.off.z = 0; if (this.hopped) { this.hopped = false; this.action.air = 0; if (!this.link) this.c.y = this.y0; }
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
      if (this.cup?.w) g[i].y += this.cup.R - Math.sqrt(max(0.01, this.cup.R ** 2 - (o - 0.12 * k) ** 2)); // 站在跑轮里，脚下是弯的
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
    if (this.hoop) this.hoop.move(dt); else { const f = Math.exp(-dt * 1.6); this.off.x *= f; this.off.z *= f; }
    for (let i = 4; i >= 0; i--) { this.ground[i].set(...this.at(this.s - (this.J[4] - this.J[i]) * this.k)); this.ground[i].x += this.off.x; this.ground[i].z += this.off.z; if (this.hoop) this.ground[i].y = this.hoop.lift(this.ground[i].x, this.ground[i].z); }
    if (this.skip && !this.hoop) this.hopAlong();
  }
  onWheel(dt) {
    const w = this.wheeling, R = w.R * this.home.unit;
    for (let i = 0; i < 5; i++) {
      const o = ((this.J[i] - this.mid - 0.12) * this.k) / R;
      this.ground[i].set(this.c.x + sin(this.h) * sin(o) * R, this.c.y + R * (1 - cos(o)), this.c.z + cos(this.h) * sin(o) * R);
    }
    w.spin.rotation.x -= (dt * this.speed) / R; if (this.cup) this.cup.lid = max(0, this.cup.lid - dt); // 尾巴慢慢收进圈里来
  }
  // 往目标上凑：前后挪、稍微转头，凑到了就停；挨着同伴就不再往前
  lunge(dt) {
    const m = this.action.mouth, p = this.rig.mouthPoint(V), k = this.k, sx = sin(this.h), sz = cos(this.h);
    let f = (m.x - p.x) * sx + (m.z - p.z) * sz; const side = (m.x - p.x) * sz - (m.z - p.z) * sx;
    if (this.jam > 0 && !this.slot) this.jam -= dt;
    if ((this.touching > 0.004 || this.jam > 0) && f > 0) f = 0; // 顶到东西了就不再往前拱，剩下的靠伸脖子
    // 碗、水盆有沿：先抬头越过去，到了里面再低头
    const rim = this.slot?.s.rim; this.action.over = rim ? 0.21 * this.home.unit * clamp((hypot(m.x - p.x, m.z - p.z) - 0.06) / 0.16, 0, 1) : 0;
    if (rim && f > 0.05 && f < 0.5 && p.y < (this.reachAt?.y ?? m.y) + this.action.over - 0.1) f = 0;
    if (this.planted) { // 在碗边坐稳了接着挑：脚和身子都不动，只低头，嘴落在碗里哪儿就挑哪儿的
      const B = this.slot?.f, l = hypot(p.x - m.x, p.z - m.z), d = min(1, 1.6 * dt / (l || 1)), x = m.x + (p.x - m.x) * d, z = m.z + (p.z - m.z) * d; if (B && hypot(x - B.x, z - B.z) < 0.34 * this.home.unit) { m.x = x; m.z = z; } return;
    }
    if (abs(f) > 0.012) { const v = clamp(f * 5, -0.9 * k, 0.9 * k) * dt; this.c.x += sx * v; this.c.z += sz * v; }
    if (abs(side) > 0.015) this.h += clamp((side / this.nose) * 3, -1, 1) * dt;
  }
  // 被挤开：在路上就整条路平移一点，站着就挪身子并顺势转一转
  nudge(x, z, turn = 0) {
    if (this.link) { const a = this.shown[4], b = this.shown[2], l = hypot(a.x - b.x, a.z - b.z) || 1, f = min(0, (x * (a.x - b.x) + z * (a.z - b.z)) / l); this.s = max(this.len[5] - 0.6 * this.k, this.s + f); return; } // 在坡道上只能顺着路退一点，不往护栏上挤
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
    if (hear) t = this.reachOut && this.action.mouth && this.slot?.s.rim ? null : hear; // 嘴正在碗里：只转耳朵，头不离开碗
    if (this.asleep) { if (this.fond) { y = this.fond.lean * 0.3 * this.fond.w; p = 0.13 * this.fond.w; } }
    else if (this.turning) y = clamp(this.turning, -0.8, 0.8); // 先转头，身子再跟
    else if (this.mode === 'track' && !this.sitting) { const a = this.at(min(this.len[this.len.length - 1], this.s + 0.55 * this.k)); this.at(this.s); y = clamp(wrap(atan2(a[0] + this.off.x - this.shown[4].x, a[2] + this.off.z - this.shown[4].z) - rig.yaw), -0.5, 0.5); if (hypot(a[0] + this.off.x - this.shown[4].x, a[2] + this.off.z - this.shown[4].z) < 0.2 * this.k) y = 0; p = this.hoop?.nod || 0; }
    else if (t) { y = wrap(atan2(t.x - g.x, t.z - g.z) - rig.yaw); if (abs(y) > 2.3) y = 0; y = clamp(y, -0.85, 0.85); p = this.gaze ? clamp(atan2((t.y ?? this.y0 + 0.4) - g.y, hypot(t.x - g.x, t.z - g.z)), this.lean ? (this.lean.kind === 'rail' ? -0.4 : this.lean.kind === 'tiptoe' ? -0.16 : 0.3) : -0.95, this.lean ? (this.lean.kind === 'glass' ? 1.05 : 0.3) : 0.85) - rig.pose.head : clamp(((t.y ?? this.y0 + 0.4) - g.y) * 0.35, -0.35, 0.5); }
    else if (this.mode === 'still' && this.pace < 0.2 && rig.goal.hands !== 'mouth' && !this.action.mouth) y = sin(rig.time * 0.7) * 0.25;
    if (this.action.hang) { p = min(p, 0.06); y = clamp(y, -0.5, 0.5); } // 仰得太厉害，耳朵会压进布里
    if (rig.goal.hands === 'mouth') { y *= 0.3; p = clamp(p, -0.2, 0.06); } // 两只爪子正捧着吃：听见动静只转耳朵、稍微偏偏头，嘴不离开爪子
    if (this.prop && rig.food !== this.prop && !this.action.mouth && !this.prop.userData.strip) p = clamp(p, -0.05, 0.3) + 0.2; // 嘴里叼着一颗：头抬起来一点，不拖着地走
    const up = max(rig.handW.face || 0, rig.handW.mouth || 0); y *= 1 - 0.55 * up; if (p > 0) p *= 1 - 0.75 * up; // 爪子捧在脸上、嘴边的时候只斜着瞄一眼，不把脸扭开，爪子才还在脸上
    rig.lookYaw += (y - rig.lookYaw) * min(1, dt * (this.turning ? 11 : 5)); rig.lookPitch += (p - rig.lookPitch) * min(1, dt * 5);
    this.action.earTo = hear || this.earsTo || null;
  }
  hear(x, z, y = 0.8, delay = 0, hold = 1.6) { this.heard = { x, y: y + this.y0, z, on: hold, t: hold + delay }; }

  tailFloor(x, z, y) {
    if (this.action.hang) return this.home.under(x, z, y + 0.3) + 0.02; if (this.outing) return this.tripFloor(x, z);
    if (this.hoop) return this.hoop.floor(x, z);
    const w = this.mode === 'wheel' || this.perched ? this.cup : null;
    if (w) { const R = w.R, d = (x - w.x) * sin(this.h) + (z - w.z) * cos(this.h); return this.c.y + R - Math.sqrt(max(0.01, R * R - d * d)); }
    const H = this.home, [, X1, , Z1] = H.span(0); if (this.over && max(x - X1, z - Z1) > 0) return this.over.y; // 还在围栏外面
    const G = this.inside?.f || this.shed || this.slot?.f, pad = G?.def?.soft && (this.inside || ((G.lv || 0) === this.lv && !this.link && hypot(x - G.x, z - G.z) < G.def.pad - 0.2)) ? G.def.soft : null; // 树洞的软垫：正进去、刚出来，尾巴还拖在上面的也算
    const soft = pad || (!H.flat && !this.link && H.plan.floors[this.lv].soft); if (soft) return soft(x, z); // 树洞、鸟窝：软垫的面
    const deep = this.home.deep && !this.lv && !this.link && !this.wake ? 0.026 : 0; // 高一点的垫料里，尾巴搁在面上，别陷进去
    if (!H.flat) { const L = this.link?.L || this.wake; return L ? H.underfoot(L.i, x, z, y, 'tail') : H.tailBed(min(x, X1), z, this.lv) + deep; }
    return H.earth(x, z) - 0.03 + deep; // 家具的面在 home.tailPush 里挡
  }

  // —— 基本动作 ——
  *wait(t, each) { for (let q = 0; q < t;) { const dt = yield; q += dt; each?.(q, dt); } }
  *face(h, quick = 1, until) {
    this.halt(); yield* this.stepOut();
    let d = wrap(h - this.h);
    if (abs(d) > 0.12) this.rig.setPose('stand', 9);
    try {
      let stuck = 0, flips = 0;
      for (let t = 0; abs(d) > 0.1 && t < 3.2;) {
        if (until?.()) break; this.turning = d; const dt = yield; t += dt; this.bendTo = null;
        const v = clamp(d * 3, -3.6, 3.6) * quick * min(1, 0.25 + t * 4 * quick), dh = abs(v * dt) > abs(d) ? d : v * dt, db = (clamp(d, -1, 1) * 0.95 - this.bend) * min(1, dt * (abs(this.bend) > 1 ? 3.5 : 8));
        // 边上有家具：先看转过去会不会扫到，会就一边转一边往外挪，挪不及就转慢点，转不动就从另一头转
        const q = this.swing(dh, db, dt); d -= q * dh;
        if (q > 0.12) stuck = max(0, stuck - dt); else if ((stuck += dt) > 0.22) { if (flips++) break; stuck = 0; d -= Math.sign(d) * PI * 2; }
      }
    } finally { this.turning = 0; this.bendTo = 0; }
    for (let t = 0; abs(this.bend) > 0.12 && t < 0.5;) { const dt = yield; t += dt; this.bend *= 1 - min(1, dt * 7); }
  }
  // 屁股还在洞里、门里：先往前走两步出来，再转身
  *stepOut() {
    for (let t = 0; this.shed && !this.inside && !this.busy && t < 3;) {
      const d = this.front + 0.45 * this.k, x = this.c.x + sin(this.h) * d, z = this.c.z + cos(this.h) * d; if (this.nav.clearance(x, z) < this.r * 0.8) return;
      const dt = yield; t += dt; if (!this.home.clearOf(this, x, z)) continue; // 外面有鼠挡着，等它让开
      this.c.x += sin(this.h) * 1.1 * this.k * dt; this.c.z += cos(this.h) * 1.1 * this.k * dt;
    }
  }
  // 身子摆成这个朝向和弯度时，要挪多少才不碰家具。用的是五个圆，和推挤时同一套
  fit(x, z, h, bend) {
    const { k, mid, nav, c } = this, at = (o, h, bend) => { const q = (bend * o) / k, R = k / bend; return abs(bend) < 1e-3 ? [sin(h) * o, cos(h) * o] : [R * (cos(h) - cos(h + q)), R * (sin(h + q) - sin(h))]; };
    // 头还会往前探着看：现在的圆和算出来的差多少，一并带上
    const L = this.balls.map((b) => { const o = (b.at - mid) * k, [x0, z0] = at(o, this.h, this.bend), [x1, z1] = at(o, h, bend); return [x + x1 + clamp(b.x - c.x - x0, -0.3, 0.3), z + z1 + clamp(b.z - c.z - z0, -0.3, 0.3), b.r]; }), own = this.shed || (this.slot?.s.reach && (this.reachOut || this.backing) ? this.slot.f : null); let ox = 0, oz = 0, l = 0;
    for (let n = 0; n < 5; n++) {
      l = 0;
      for (const b of L) { const p = nav.push(b[0] + ox, b[1] + oz, b[2], own); ox += p[0]; oz += p[1]; l = max(l, abs(p[0]) + abs(p[1])); }
      if (l < 0.004) break;
    }
    return { x: ox, z: oz, l: hypot(ox, oz), left: l };
  }
  // 转成这个朝向、弯成这样，会压到旁边的鼠多少
  crowd(h = this.h, bend = this.bend) {
    const { k, c } = this, near = this.home.pets.filter((o) => o !== this && o !== this.pal && o.pal !== this && !(o.duet && o.duet === this.duet) && o.stands(this.lv) && o.rig.group.visible && hypot(o.c.x - c.x, o.c.z - c.z) < 1.1 * (k + o.k)); if (!near.length) return 0;
    let m = 0; for (const b of this.balls) { const o = (b.at - this.mid) * k, q = (bend * o) / k, R = k / bend, x = c.x + (abs(bend) < 1e-3 ? sin(h) * o : R * (cos(h) - cos(h + q))), z = c.z + (abs(bend) < 1e-3 ? cos(h) * o : R * (sin(h + q) - sin(h))); for (const p of near) for (const e of p.balls) m = max(m, b.r + e.r - 0.08 - hypot(x - e.x, z - e.z)); }
    return m;
  }
  // 转 dh、弯 db，同时让开家具；返回转成了几成
  swing(dh, db, dt) {
    if (this.inside || this.busy) { this.h += dh; this.bend += db; return 1; }
    const c = this.c, now = this.fit(c.x, c.z, this.h, this.bend), step = 2.2 * this.k * dt; let tight;
    for (const q of [1, 0.5, 0.2, 0]) {
      const p = q ? this.fit(c.x, c.z, this.h + dh * q, this.bend + db * q) : now; if (q && (p.l > step || p.left > max(0.02, now.left + 0.002) || (tight ??= this.crowd()) >= 0 && this.crowd(this.h + dh * q, this.bend + db * q) > max(0.06, tight + 0.002))) continue;
      const m = min(1, step / (p.l || 1)); c.x += p.x * m; c.z += p.z * m; this.h += dh * q; this.bend += db * q; return q;
    }
  }
  *faceTo(p, quick) { yield* this.face(atan2(p.x - this.c.x, p.z - this.c.z), quick); }
  begin(points, tall) { // tall：路有高有低，按真正走的长度算
    const g = this.ground; this.lineUp();
    const back = { x: 2 * g[0].x - g[1].x, y: g[0].y, z: 2 * g[0].z - g[1].z };
    this.track = [back, ...g.map((v) => ({ x: v.x, y: v.y, z: v.z })), ...points];
    this.len = [0]; for (let i = 1; i < this.track.length; i++) { const a = this.track[i - 1], b = this.track[i]; this.len.push(this.len[i - 1] + hypot(b.x - a.x, b.z - a.z, tall ? b.y - a.y : 0)); }
    this.s = this.len[5]; this.seg = 5; this.mode = 'track'; this.off.x = this.off.z = 0; this.lost = false;
  }
  // 沿折线走到头。前面有同伴就停下让一让
  *run(points, speed, { yieldTo = true, until } = {}) {
    const give = typeof yieldTo === 'function' ? yieldTo : () => yieldTo;
    if (this.pace < 0.1) { this.rig.load = 1; yield* this.wait(0.09); this.rig.load = 0; } // 先往后坐一下再起步
    this.begin(points);
    const end = this.len[this.len.length - 1]; let stuck = 0, mark = this.s, idle = 0;
    while (this.s < end - 0.01) {
      const dt = yield; let v = (typeof speed === 'function' ? speed() : speed) * min(1, max(0.22, (end - this.s) / (0.5 * this.k)));
      if (give() && this.blocked()) { v = 0; stuck += dt; if (stuck > (this.cast ? 0.4 : 0.9 + this.index * 0.13)) { this.halt(); return false; } } else stuck = max(0, stuck - dt);
      this.speed += (v - this.speed) * min(1, dt * (v ? 6 : 16));
      this.s = min(end, this.s + this.speed * dt);
      if (until?.()) { this.halt(); return true; }
      // 走了一阵其实没挪地方（被挤在墙角、对方睡着了不让路）：算了，重新想办法
      if (this.s > mark + 0.05) { mark = this.s; idle = 0; } else if ((idle += dt) > 1.5 && give()) { this.halt(); return false; } else if (idle > 4) break; // 不许让路的那几段（穿隧道、出窝）也不能一直顶着：就当走到了
      if (this.lost && give()) { this.halt(); return false; }
    }
    this.follow(); this.rest(this.ground); this.mode = 'still'; this.speed = 0; this.shift();
    return true;
  }
  blocked() {
    const f = this.r * 0.75, k = this.k, L = this.len[this.len.length - 1], g = this.shown[4], o0 = this.off;
    const look = [0.38, 0.75].map((d) => this.at(min(L, this.s + d * k))); this.at(this.s);
    const hit = (q) => look.some((a) => { const x = a[0] + o0.x, z = a[2] + o0.z, d = hypot(x - q.x, z - q.z); return d < q.r + f && d < hypot(g.x - q.x, g.z - q.z); });
    return this.home.pets.some((o) => o !== this && o !== this.guest && (this.link ? o.around(g.y) : o.stands(this.lv)) && o.rig.group.visible && hypot(o.shown[2].x - g.x, o.shown[2].z - g.z) < 2.6 && o.circles().some(hit));
  }
  // lv：要去的楼层，不说就是这一层
  *goTo(x, z, { speed = 1.25, until, near = 0, tries = 6, rush = false, lv = this.lv } = {}) {
    if (lv !== this.lv && !(yield* this.travel(lv, { speed, until }, { x, z }))) return false;
    const was = this.heading; this.heading = { x, z }; try { return yield* this.wend(x, z, { speed, until, near, tries, rush }); } finally { this.heading = was; this.claim = null; } // heading：正往哪儿去，迎面的要看
  }
  *wend(x, z, { speed, until, near, tries, rush }) {
    let holds = 0;
    const easy = speed < 1.9 && !rush && !this.cast && !this.duet && this.gait; speed *= this.k * (this.pet.tempo || 1) * (this.hurry || 1) * (easy ? easy.v : 1);
    for (let n = 0; n < tries; n++) {
      if (hypot(x - this.c.x, z - this.c.z) < 0.25 + near) return true; if (this.giving && !this.trekking) yield* this.giveTo(until);
      const others = this.home.pets.filter((o) => o !== this && o !== this.guest && o.stands(this.lv) && (n || rush || o.mode === 'still')).flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 })));
      let p = this.nav.path(this.c, { x, z }, this.r + 0.06, others);
      if (!p && n > (rush ? 0 : 1)) p = this.nav.path(this.c, { x, z }, this.r + 0.06);
      if (p && this.home.lvs > 1 && !rush && !this.cast) { const g = this.gorge(p), o = g && this.oncoming(g); if (o && holds++ < 3) { yield* this.holdBack(g, o, speed, until); n--; if (until?.()) return true; continue; } this.claim = g; } // 前面是只容一只过的窄道，对面有来的：先在外头等
      if (!p || p.length < 2) { yield* this.wait(rush ? 0.12 : range(0.4, 1.1)); if (until?.()) return true; continue; }
      const { h, rest } = this.ahead(p);
      this.rig.setPose(easy ? easy.pose : 'stand', 8);
      if (abs(wrap(h - this.h)) > 0.35 || rest.length < 2) yield* this.face(h, rush ? 1.7 : 1, until);
      if (until?.()) return true; // 转身的工夫已经不用去了
      // 夹在窄缝里转不过来：不拧着身子走，先顺着缝走到宽敞点的地方
      if (n < 4 && abs(wrap(h - this.h)) > 0.9) { yield* this.edge(h); continue; }
      if (this.home.lvs > 1 && abs(wrap(h - this.h)) > 1.2) return false; // 怎么都转不过来，不去了
      // 起头的点要是落在脑袋后面，丢掉它：不然身子会对折着走
      const hx = this.c.x + sin(this.h) * this.front, hz = this.c.z + cos(this.h) * this.front, off = (q) => abs(wrap(atan2(q.x - hx, q.z - hz) - this.h)); while (rest.length > 1 && off(rest[0]) > 1.2) rest.shift();
      if (!rest.length || (off(rest[0]) > 1.6 && hypot(rest[0].x - hx, rest[0].z - hz) < 0.6 * this.k)) return true;
      if (easy) this.rig.setPose(easy.pose, 7); const ok = yield* this.run(rest, speed, { until: () => this.giving || until?.() }); if (this.giving && !this.trekking && !until?.()) { if (this.gave < 4) n--; continue; } if (ok) return true; // 有谁请我让一让：让完了接着走
      yield* this.wait(rush ? 0.05 : range(0.1, 0.6));
    }
    return false;
  }
  // 往前或往后蹭几步，到能转成 h 这个方向的地方
  *edge(h) {
    const sx = sin(this.h), sz = cos(this.h), k = this.k; let to = 0;
    for (let d = 0.2; d < 3.4 && !to; d += 0.2) for (const s of [d, -d]) { const x = this.c.x + sx * s * k, z = this.c.z + sz * s * k; if ([0, 0.5, 1].every((q) => { const o = this.fit(x, z, this.h + wrap(h - this.h) * q, 0); return o.left < 0.02 && o.l < 0.3; })) { to = s * k; break; } }
    if (!to) return yield* this.wait(0.4);
    const lead = to > 0 ? this.front + 0.4 * k : -this.rump - 0.3 * k;
    for (let t = 0, v = 0; abs(to) > 0.02 && t < (this.cast ? 1.5 : 5);) {
      const dt = yield; t += dt; v = this.home.clearOf(this, this.c.x + sx * lead, this.c.z + sz * lead) ? min(v + 3 * dt, (to > 0 ? 1.1 : 0.75) * k) : 0;
      const m = Math.sign(to) * min(abs(to), v * dt); to -= m; this.c.x += sx * m; this.c.z += sz * m;
    }
  }
  ahead(p) { // 头应该先对准路径上离身体一个头长的地方
    let i = 1; while (i < p.length - 1 && hypot(p[i].x - this.c.x, p[i].z - this.c.z) < this.front * 1.15) i++;
    const q = p[i]; return { h: atan2(q.x - this.c.x, q.z - this.c.z), rest: p.slice(i).filter((v) => hypot(v.x - this.c.x, v.z - this.c.z) > this.front * 1.05).map((v) => ({ x: v.x, y: this.y0, z: v.z })) };
  }
  *hop(x, y, z, h, height) {
    this.busy = true; this.low = y === this.y0 && abs(this.c.y - y) < 0.03 && !this.inside;
    const a = this.c.clone(), h0 = this.h, dh = wrap(h - h0), d = hypot(x - a.x, z - a.z), T = max(0.4, d / (3 * this.k ** 0.5));
    if (height > 0.12) { this.rig.setPose('crouch', 14); this.rig.load = 1; yield* this.wait(0.17); this.rig.load = 0; }
    this.rig.setPose('stand', 10);
    let X = 0, Z = 0, H = 0;
    for (let t = 0; t < 1;) {
      const dt = yield; t = min(1, t + dt / T); const e = t < 0.5 ? t * (0.6 + 0.8 * t) : 1 - (1 - t) * (0.6 + 0.8 * (1 - t));
      const y0 = this.c.y; const x1 = (x - a.x) * e, z1 = (z - a.z) * e; this.c.set(this.c.x + x1 - X, a.y + (y - a.y) * min(1, e * (y > a.y ? 1.35 : 1)) + 4 * e * (1 - e) * height, this.c.z + z1 - Z); X = x1; Z = z1;
      this.pitchTo = t > 0.92 ? 0 : clamp(((this.c.y - y0) / dt) * 0.16, -0.38, 0.55); this.action.air = height > 0.12 ? min(1, sin(t * PI) * 1.8) : 0;
      this.h += dh * (ease(t) - H); H = ease(t);
    }
    this.pitchTo = 0; this.action.air = 0; this.busy = this.low = false;
  }
  // 叼着的那颗这会儿在哪儿、多大；捧着吃的、纸条不算
  mouthful() {
    const m = this.prop; if (!m || m === this.rig.food || m.userData.strip) { this.morsel = null; return; }
    const b = (this.held1 ||= { at: this.nose, x: 0, y: 0, z: 0, r: 0 }), q = this.rig.headPoint(m.position.x, m.position.y, m.position.z, V); b.x = q.x; b.y = q.y; b.z = q.z; b.r = 0.02 + (m.userData.kind === 'broccoli' ? 0.1 : 0.07); this.laden ||= [...this.balls, b]; this.morsel = b;
  }
  drop() { this.rig.food = null; this.morsel = null; if (this.prop) { this.prop.removeFromParent(); this.prop = null; } }
  // 东西叼在嘴里 / 捧在两只前爪中间
  hold(mesh, mouth, size = 0.05) {
    this.drop(); const s = this.pet.body.nose; this.prop = mesh; if (mouth && mesh.userData.strip) { mesh.userData.sway = dangle(this, mesh); this.rig.group.add(mesh); mesh.userData.sway(0); return; } // 纸条是软的，垂着晃，见 paper.js
    mesh.scale.divideScalar(this.k);
    const q = this.rig.bite(size / this.k), kind = mouth && mesh.userData.kind, r = size / this.k; if (mouth) mesh.position.set(0, s.y - 0.05 - r * 0.3, s.z + (kind === 'broccoli' ? 0.09 / this.k - 0.015 : r * 0.85)); else mesh.position.set(0, q.y, q.z); mesh.rotation.set(kind === 'broccoli' ? PI / 2 : 0, 0, !mouth ? 0.6 : kind === 'seed' ? PI / 2 : 0); /* 叼在门牙尖上，不塞进下巴里：瓜子横着衔，西兰花咬着梗、花球朝前 */ this.rig.headGroup.children[0].add(mesh); if (!mouth) this.rig.food = mesh; // 前爪照着它的大小捧，见 rig.js 的 grip
  }
  // 从 s 这边的肩膀朝 p 伸，最多伸出胳膊的几成
  armTo(p, s, q) {
    const R = this.rig, b = this.pet.body.shoulder, k = this.k, S = R.joint[3].clone().addScaledVector(R.right[3], s * b.x * k).addScaledVector(R.up[3], b.y * k).addScaledVector(R.fwd[3], b.z * k), d = new Vector3(p.x, p.y, p.z).sub(S), l = d.length() || 1;
    return S.addScaledVector(d, min(1, ((b.upper + b.lower) * k * q) / l));
  }
  // 前爪搭上去：够得着才搭。far：够不着就朝那边伸到胳膊的长短为止，两只爪往外分一点，不穿过自己的下巴
  paws(l, r, far) {
    const reach = (this.pet.body.shoulder.upper + this.pet.body.shoulder.lower) * this.k * 1.12, j = this.rig.joint[3];
    const ok = (p, s) => (!p ? null : hypot(p.x - j.x, p.y - j.y, p.z - j.z) < reach + 0.17 * this.k ? p : far ? this.armTo(this.rig.right[3].clone().multiplyScalar(s * 0.2 * this.k).add(p), s, 0.95) : null);
    this.action.paw = [ok(l, -1), ok(r, 1)];
  }

  // —— 用家具 ——
  find(act, filter) {
    const L = this.spots(act, filter); if (this.home.lvs < 2) return L; // 几层的时候多半就近；这层没有，或者想换个地方了，才去别的层
    const here = L.filter((q) => (q.f.lv || 0) === this.lv && !this.home.closed(this.lv)), must = ['eat', 'drink', 'sleep'].includes(act), far = L.filter((q) => (q.f.lv || 0) !== this.lv && !this.home.closed(q.f.lv || 0) && (must || this.home.mayGo(this, q.f.lv || 0)));
    return here.length && (this.home.time < this.climbAt || random() < 0.6) ? here : [...here, ...far];
  }
  spots(act, filter) {
    return (this.only ? [this.only] : this.home.items).flatMap((f) => f.spots.filter((s) => (s.act === act || s.also === act) && (!filter || filter(f))).flatMap((s) => (s.seats || [[0, 0, 0, 0]]).map((seat, i) => ({ f, s, seat, i }))))
      .filter(({ f, s, i }) => !s.taken[i] && this.home.usable(f, s) && !(s.act === 'sleep' && s.inside && this.home.data.solo && i > 0));
  }
  path(f, list) { const u = this.home.unit, b = this.home.yOf(f.lv); return list.map(([x, y, z]) => ({ ...toWorld(f, u, x, z), y: y * u + b })); }
  *enter(slot, speed) {
    const { f, s, seat, i } = slot, u = this.home.unit, lv = f.lv || 0, sy = seat[1] * u + this.home.yOf(lv);
    s.taken[i] = this; this.slot = slot;
    const way = s.ways ? s.ways[i] : null, step = s.wheel ? this.wheelIn(f) : null, from = step ? this.standFor(step.pts, toWorld(f, u, ...s.from), this.home.navs[lv]) : way ? this.standFor(this.path(f, way.in), toWorld(f, u, ...s.from), this.home.navs[lv]) : toWorld(f, u, ...s.from);
    if (!(yield* this.goTo(from.x, from.z, { speed, lv })) || f.gone) { this.release(); return false; }
    for (let t = 0; s.door && s.door !== this;) { t += yield; if (t > 9) { this.release(); return false; } } // 门口一次过一只
    s.door = this;
    const P = toWorld(f, u, seat[0], seat[2]);
    if (step) {
      if (!(yield* this.mount(slot, step))) { this.release(); return false; }
    } else if (way) {
      const pts = this.path(f, way.in); this.rig.mirror = way.curl || this.rig.mirror; this.rig.setPose('stand', 8);
      if (!(yield* this.line(pts)) || !(yield* this.clearAhead([pts[0], { x: (pts[0].x + pts[1].x) / 2, z: (pts[0].z + pts[1].z) / 2 }], 3, pts[0]))) { this.release(); return false; } this.busy = true;
      yield* this.run(pts, climbing(this, (way.leap ? 1.7 : 1.05) * this.k), { yieldTo: false });
      this.action.air = 0;
      this.inside = slot; this.rig.setPose('crouch', 6);
      // 坐稳：身子挪到位子正中；差得远就多挪两步，不一下子滑过去
      const x0 = this.c.x, y0 = this.c.y, z0 = this.c.z, h0 = this.h, dh = wrap(f.a + seat[3] - h0), bend = this.bend, T = clamp(hypot(P.x - x0, P.z - z0) / (0.35 * this.k) + abs(dh) * 0.3, 0.6, 1.4); this.bendTo = null;
      yield* this.wait(T, (t) => { const e = ease(min(1, t / T)); this.c.set(x0 + (P.x - x0) * e, y0 + (sy - y0) * e, z0 + (P.z - z0) * e); this.h = h0 + dh * e; this.bend = bend + ((way.curl || 0) * 2.6 - bend) * e; });
      this.bendTo = this.bend; this.busy = false;
    } else if (s.reach !== undefined) {
      // 站在跟前用的（碗、水壶、树枝）：按自己的个头决定站多远
      yield* this.faceTo(P);
    } else {
      yield* this.face(atan2(P.x - this.c.x, P.z - this.c.z));
      this.inside = slot; yield* this.hop(P.x, sy, P.z, this.h, (s.hop || 0) * u);
    }
    s.door = null;
    return !f.gone;
  }
  // 要过去的那几处有鼠就等一等，老不走就请它让让。返回到底空出来没有
  *clearAhead(list, T, at) {
    const L = () => this.home.pets.filter((o) => o !== this && o !== this.guest && o.stands(this.lv) && o.circles().some((c) => list.some((p) => hypot(c.x - p.x, c.z - p.z) < c.r + this.r - 0.04)));
    for (let t = 0, ask = 0.5, q; (q = L()).length;) { if (t > T) return false; if (t > ask) { ask = t + 2; for (const o of q) if (!o.duet && !o.asleep && !o.slot) o.makeWay(this.home, this, at); } t += yield; } return true;
  }
  // 进门前先站到正对门口、离门一个身位的地方；放不下就站门口
  standFor(pts, door, nav = this.nav) { const a = pts[0], b = pts[1], l = hypot(b.x - a.x, b.z - a.z) || 1; for (const d of [this.nose + 0.1, this.nose - 0.25]) { const p = { x: a.x - ((b.x - a.x) / l) * d, z: a.z - ((b.z - a.z) / l) * d }; if (nav.clearance(p.x, p.z) > this.r + 0.05) return p; } return door; }
  // 退到正对门口的地方，身子和通道对齐再进
  *line(pts, again = true) {
    const a = pts[0], b = pts[1] || pts[0], l = hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    yield* this.face(atan2(ux, uz));
    const back = this.nose + 0.1, x = a.x - ux * back, z = a.z - uz * back; let v = 0;
    for (let t = 0; t < 2.2;) { const d = hypot(x - this.c.x, z - this.c.z); if (d < 0.05) break; const dt = yield; t += dt; v = min(v + 4 * dt, 1.1 * this.k, d * 5 + 0.1); const m = min(1, (v * dt) / d); this.c.x += (x - this.c.x) * m; this.c.z += (z - this.c.z) * m; }
    yield* this.face(atan2(b.x - this.c.x, b.z - this.c.z));
    // 没对正（被别的鼠挤歪了、旁边转不开）就不硬往里钻
    const dx = this.c.x - a.x, dz = this.c.z - a.z; if (abs(dx * uz - dz * ux) < 0.1 && dx * ux + dz * uz < 0.75 - back && abs(wrap(atan2(ux, uz) - this.h)) < 0.25) return true;
    return again && !!(yield* this.line(pts, false));
  }
  release() { if (this.slot) { const { s, i } = this.slot; if (s.taken[i] === this) s.taken[i] = null; if (s.door === this) s.door = null; this.slot = null; } this.perched = this.planted = false; }
  *leave() {
    this.halt();
    const slot = this.inside;
    if (!slot) { this.release(); this.bendTo = 0; return; }
    const { f, s, i } = slot, u = this.home.unit, gate = s.to || s.from, from = toWorld(f, u, ...gate); // 小桥从另一头下
    for (let t = 0; s.door && s.door !== this && t < 9;) t += yield;
    s.door = this; this.bendTo = this.bend;
    // 门口、再往前半个身子有人挡着就等一下，老不走就请它让让
    const a0 = toWorld(f, u, gate[0] * 1.35, gate[1] * 1.35), room = [from, { x: from.x + clamp(a0.x - from.x, -0.6, 0.6) * this.k, z: from.z + clamp(a0.z - from.z, -0.6, 0.6) * this.k }]; yield* this.clearAhead(room, 5, from);
    this.rig.setPose('stand', 6); this.busy = true;
    const way = s.ways?.[i];
    if (s.wheel) yield* this.dismount(slot);
    else if (way) {
      const pts = this.path(f, way.out).filter((p) => hypot(p.x - this.c.x, p.z - this.c.z) > this.front * 0.7), n = pts.length; let out = false;
      // 头出来以后接着往外走，直到整个身子都离开家具；头一出来就算在地上了，会给别人让路
      pts.push(...this.clearOut(f, pts[n - 1], pts[n - 2] || this.c));
      yield* this.run(pts, (way.leap ? 1.9 : 1.2) * this.k, { yieldTo: () => out, until: () => {
        if (!out && this.s >= this.len[5 + n] - 0.02) { out = true; this.busy = false; this.inside = null; this.shed = f; }
        return false;
      } });
      this.c.y = this.y0; this.action.air = 0; this.shed = f;
    } else { this.perched = false; const h = this.h + clamp(wrap(atan2(from.x - this.c.x, from.z - this.c.z) - this.h), -0.5, 0.5); yield* this.hop(from.x, this.y0, from.z, h, (s.hop || 0) * u); }
    this.bendTo = 0; this.busy = false; this.inside = this.cup = null; this.release();
  }

  // 从 E 点（刚出门口的地方）再走多远，尾巴根才离开家具；挑一个空的方向拐
  clearOut(f, E, from) {
    const l = hypot(E.x - from.x, E.z - from.z) || 1, h = atan2((E.x - from.x) / l, (E.z - from.z) / l), nav = this.nav;
    const solid = nav.solids.filter((s) => s.f === f); if (f.key === 'parcel') solid.push(this.home.apron(f)); // 小纸箱放倒的箱口也算
    const more = this.front + this.rump + (f.def?.clear ?? 0.1) - min(...solid.map((s) => rectDistance(s, E.x, E.z))); if (!(more > 0.05)) return [];
    let best = [], top = -1; const n = 4;
    for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, ...(this.home.lvs > 1 ? [2, -2, 2.5, -2.5] : [])]) { // 楼上地方窄，一出门就得拐
      const list = []; let x = E.x, z = E.z;
      for (let i = 1; i <= n; i++) { const q = h + a * min(1, i / 2); x += (sin(q) * more) / n; z += (cos(q) * more) / n; if (nav.clearance(x, z) < this.r + 0.02 || !this.home.clearOf(this, x, z)) break; list.push({ x, y: this.y0, z }); }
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
  interrupt(gen, name) { if (this.cast) return; const self = this; this.next = name; this.queue = (function* () { if (name) self.doing = name; if (self.lean) yield* self.climbOff(); if (self.asleep) yield* self.rouse(); if (self.inside) yield* self.leave(); else { yield* self.offBowl(); self.release(); } yield* gen; })(); }
  // 脑袋还探在碗里就被叫走：先抬起头、退开，再走
  *offBowl() { if (!this.graze || this.graze.f !== this.slot?.f || !this.slot.s.rim) return; const { x, y, z } = this.rig.mouthPoint(); this.graze = null; this.action.mouth = { x, y, z }; this.reachOut = true; yield* this.sitBack(); }
  // 家具被搬走了：抱到空地上
  evict(lv = this.lv) {
    this.home.evicted = (this.home.evicted || 0) + 1; this.lv = this.home.plan.home(lv, this.home.lvs);
    this.unfond(); this.busy = false; this.script.return(); this.release(); this.inside = null; this.shed = null; this.action.surface = this.action.belt = null; this.mode = 'still'; this.wheeling = this.cup = null; this.tidy(); this.queue = null; this.rig.roll = 0; this.action.air = 0;
    const q = this.home.freeSpot(this, 0.75) || this.home.freeSpot(this, 0.5) || this.home.middle(this.lv);
    this.put(q.x, q.z, random() * 6); this.rig.tailReady = false; this.rig.feet.forEach((f) => (f.ready = false)); this.pose(1 / 60); this.script = this.setDown();
  }
}
Object.assign(Critter.prototype, acts, social, romp, newcomer, hoarder, leaning, hosting, poser, idleActs, daily, player, spots, natured, mounting, driver, overing, pawing, wingActs); Object.defineProperties(Critter.prototype, Object.getOwnPropertyDescriptors(walker));
for (const k in climber) Critter.prototype[k] = climber[k];
Object.defineProperties(Critter.prototype, Object.getOwnPropertyDescriptors(handled));
