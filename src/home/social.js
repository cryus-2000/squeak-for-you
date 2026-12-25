// 两只（或更多）鼠之间的事。一只牵头，另一只跟着演；谁先被打断，这一段就到此为止。
import { placeOf } from './scraps.js';
import { onSkin } from './body.js';
import { toWorld } from './nav.js';
import { clamp, ease, pick, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, sign } = Math;
const dist = (a, b) => hypot(a.c.x - b.c.x, a.c.z - b.c.z);

export const social = {
  mates(filter) { return this.home.pets.filter((o) => o !== this && o.lv === this.lv && o.free && (!filter || filter(o))); },
  // 牵头的一方：叫上 o，两边都就位了再开始
  *together(o, kind, play) {
    if (!o.freeFor(this)) { this.seeking = null; return false; }
    const d = { kind, on: true, a: this, b: o };
    o.interrupt(o.accompany(d), 'with'); this.seeking = null; let done = false;
    try {
      for (let t = 0; o.duet !== d && t < 0.4;) t += yield;
      if (o.duet !== d) return false;
      this.duet = d; this.buddy = o; done = (yield* play.call(this, o, d)) !== false && d.on; return done;
    } finally { d.on = false; if (this.duet === d) { this.duet = null; this.buddy = null; if (kind === 'play' || kind === 'chase') this.home.romped = this.home.time; } }
  },
  *accompany(d) {
    this.duet = d; this.buddy = d.a;
    try { while (d.on) { if (d.task) { const g = d.task; d.task = null; yield* g; } else yield; } } finally { d.on = false; }
    if (d.next) { const g = d.next; d.next = null; this.duet = null; this.buddy = null; yield* g(); } // 顺顺当当演完了，还有后半段：接着演（这时候它还不算“有空”，别人叫不动，得它自己来）
  },
  *beat(t, d, each) { for (let q = 0; q < t && d.on;) { const dt = yield; if (!d.on) break; q += dt; each?.(q, dt); } return d.on; }, // 对方这一帧刚被叫走、已经收好了，就别再动它
  // 有同伴正走过来找：停下手里的事看着它过来；它不来了就算了。turn：整个身子也转过去迎
  *awaiting(who, turn) {
    this.held = who; const was = this.status;
    try {
      if (this.dreamy) { yield* this.absorbed(who); return; }
      this.halt(); yield* this.wait(range(0.1, 0.3)); this.status = '看着' + who.pet.name + '过来'; this.lookAt = who.rig.joint[4]; this.hear(who.c.x, who.c.z, 0.5); this.rig.setPose('sniff', 5);
      // 转过去之前看看转得开不，旁边挤着别的鼠就只扭头
      const roomy = (h) => [this.front, this.front + 0.3].every((d) => this.home.clearOf(this, this.c.x + sin(h) * d, this.c.z + cos(h) * d, who) && this.nav.clearance(this.c.x + sin(h) * d, this.c.z + cos(h) * d) > this.r);
      for (let t = 0, n = 0; t < 12 && who.seeking === this;) { t += yield; const h = atan2(who.c.x - this.c.x, who.c.z - this.c.z); if (turn && n < 2 && dist(this, who) < 3.2 && abs(wrap(h - this.h)) > 0.5 && this.touching < 0.01 && roomy(h)) { n++; yield* this.faceTo(who.c); this.rig.setPose('sniff', 5); } }
    } finally { if (this.held === who) this.held = null; this.lookAt = null; if (this.status !== was) this.status = '在发呆'; }
  },
  // 有同伴从后头溜过来，它只顾洗脸，没留神
  *absorbed(who) { this.halt(); this.status = '在洗脸'; this.rig.setPose('groom', 5); for (let t = 0; t < 14 && who.seeking === this;) { t += yield; this.rig.lookPitch += 0.01 * sin(t * 9); } this.rig.setPose('crouch', 5); },
  // 走到 o 跟前：站在它附近、有空地的一侧
  *approach(o, gap, speed = 1.3, dirs, tries = 2) {
    const u = atan2(this.c.x - o.c.x, this.c.z - o.c.z), nav = this.nav;
    const sides = (R) => (dirs || [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6].map((a) => u + a)).map((a) => ({ a, x: o.c.x + sin(a) * R, z: o.c.z + cos(a) * R })).filter((p) => nav.clearance(p.x, p.z) > this.r + 0.04 && nav.clearance((p.x + o.c.x) / 2, (p.z + o.c.z) / 2) > 0.15 && this.home.clearOf(this, p.x, p.z, o));
    let list = sides(gap); if (!list.length) list = sides(gap + 0.5); if (!list.length) list = sides(gap - 0.25); // 靠着墙或者边上有别的鼠，就站远一点、近一点
    if (!list.length) return null;
    const at = { x: o.c.x, z: o.c.z }; let good = null; this.guest = o; this.seeking = o; o.interrupt(o.awaiting(this, !dirs), 'hold');
    try {
      for (let t = 0; o.queue && t < 0.3;) t += yield; // 等它停下手里的事；本来就挨着的，不等这一下会以为它没空
      for (const p of [list[0], list[list.length >> 1]]) {
        if (yield* this.goTo(p.x, p.z, { speed, near: 0.12, tries, until: () => !o.freeFor(this) || hypot(o.c.x - at.x, o.c.z - at.z) > 0.8 })) { good = o.freeFor(this) && dist(this, o) < gap + 0.9 ? p : null; break; }
        if (!o.freeFor(this)) break;
      }
    } finally { this.guest = null; if (!good) this.seeking = null; }
    return good;
  },

  // —— 碰鼻子 ——
  *greet() {
    const o = this.nearest(this.mates((q) => dist(q, this) < 7)); if (!o) return yield* this.explore();
    this.status = '去找' + o.pet.name; if (!(yield* this.approach(o, this.nose + o.nose + 0.3))) return;
    yield* this.greetWith(o);
  },
  nearest(list) { return list.sort((a, b) => dist(a, this) - dist(b, this) + 2.4 * (this.fondOf(b) - this.fondOf(a)) + (random() - 0.5) * 2)[0]; }, // 要好的近着找
  *greetWith(o) {
    return yield* this.together(o, 'greet', function* (o, d) {
      this.status = '和' + o.pet.name + '碰鼻子'; o.status = '和' + this.pet.name + '碰鼻子'; d.task = o.faceTo(this.c);
      yield* this.faceTo(o.c);
      if (!(yield* this.beat(0.35, d))) return false;
      this.rig.setPose('sniff', 5); o.rig.setPose('sniff', 5);
      yield* this.beat(range(2, 3.2), d, (t) => { this.noseTo(o, t); });
      if (!d.on) return false; this.endNose(o); this.tell('greet', { with: [o.index] }); this.need.fun = min(1, this.need.fun + 0.2);
      const more = random(); // 碰完了，再凑到脖子边上闻一闻，或者蹭蹭脸
      if (more < 0.35) {
        const s = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1, at = (w = 0) => onSkin(o.rig, o.J[4] + 0.04 + w, s * 1.25, 0.015); this.status = '蹭' + o.pet.name + '的脸'; o.status = '歪着头让' + this.pet.name + '蹭';
        yield* this.beat(range(1.8, 2.8), d, (t, dt) => { const p = at(), u = o.h + s * 0.95, r = this.nose * 0.95; this.steer({ x: p.x + sin(u) * r, z: p.z + cos(u) * r, h: u + PI }, dt, 1.1, 3); if (t < 0.4) return; this.action.mouth = at(0.09 * sin(t * 4.5)); this.rig.tilt = 0.2 * sin(t * 4.5 + 1); o.rig.tilt += (-s * 0.24 - o.rig.tilt) * min(1, dt * 5); o.shutTo = 0.8; this.shutTo = 0.5; });
        this.endNose(); this.rig.tilt = o.rig.tilt = 0; this.shutTo = o.shutTo = undefined;
      } else if (more < 0.65) {
        const s = random() < 0.5 ? 1 : -1; this.rig.setPose('sniff', 5); this.reachOut = false; yield* this.beat(1.2, d, (t) => { this.action.sniff = 1; this.lookAt = onSkin(o.rig, o.J[4], s * 1.2, 0); o.rig.tilt += (s * 0.16 - o.rig.tilt) * 0.08; });
      }
      return true;
    });
  },
  // 两只鼻尖往中间凑，留一线缝；高度取中间，个头差得多时大的低头、小的仰头
  noseTo(o, t) {
    const a = this.rig.mouthPoint(), b = o.rig.mouthPoint(), dx = b.x - a.x, dz = b.z - a.z, l = hypot(dx, dz) || 1, y = this.y0 + (0.32 * this.k + 0.32 * o.k) / 2 + 0.02 * sin(t * 5), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, g = 0.045;
    const ux = sin(this.h), uz = cos(this.h);
    this.action.mouth = { x: mx - ux * g, y, z: mz - uz * g }; o.action.mouth = { x: mx + ux * g, y, z: mz + uz * g };
    this.reachOut = o.reachOut = l < 1.6; this.lookAt = o.rig.joint[4]; o.lookAt = this.rig.joint[4]; this.action.sniff = o.action.sniff = 1;
  },
  endNose(...all) { for (const p of [this, ...all]) { p.action.mouth = null; p.reachOut = false; p.action.sniff = undefined; p.lookAt = null; } },

  // —— 互相舔毛 ——
  *buddyGroom() {
    const o = this.nearest(this.mates((q) => dist(q, this) < 9)); if (!o) return yield* this.wash();
    this.status = '去找' + o.pet.name;
    const side = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1, R = this.nose + o.r + 0.12;
    if (!(yield* this.approach(o, R, 1.2, [side, -side].flatMap((s) => [1.25, 1.6, 0.95].map((a) => o.h + s * a))))) return;
    const back = random() < 0.45; // 礼尚往来
    if (!(yield* this.groomTurn(o, back && (() => o.giveBack(this))))) return;
    if (back) { this.status = '等着' + o.pet.name + '回礼'; this.rig.setPose('crouch', 4); this.doing = 'groom'; for (let t = 0; t < 2.5 && (t < 0.3 || o.doing === 'groom');) t += yield; }
  },
  *giveBack(o) {
    for (let t = 0; !o.free && t < 0.4;) t += yield; if (!o.free || dist(this, o) > this.nose + o.nose + 1.2) return; this.doing = 'groom'; this.status = '要给' + o.pet.name + '舔回去';
    const side = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1; if (yield* this.approach(o, this.nose + o.r + 0.12, 1.2, [1.3, 1.7, 0.9].map((a) => o.h + side * a))) return yield* this.groomTurn(o);
  },
  *groomTurn(o, next) {
    return yield* this.together(o, 'groom', function* (o, d) {
      const s = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1, J = o.J;
      this.status = '在给' + o.pet.name + '舔毛'; o.status = '被' + this.pet.name + '舔得眯起眼睛';
      yield* this.faceTo(onSkin(o.rig, J[3], s * 0.9)); this.rig.setPose('sniff', 5); o.rig.setPose('petted', 2.5); o.shutTo = 0.9; const T = range(5, 9);
      yield* this.beat(T, d, (t) => {
        // 从耳后一路舔到肩膀，手短，前爪就撑在地上；被舔的趴平、眯眼、耳朵抿下去、脑袋歪过来
        const z = J[3] + 0.17 + 0.13 * sin(t * 0.8), a = s * (0.72 + 0.2 * sin(t * 0.55)), p = onSkin(o.rig, z, a, 0.035 + 0.02 * sin(t * 16));
        this.action.mouth = p; this.reachOut = true; this.lookAt = o.rig.joint[4]; o.action.fold = 0.75; o.rig.tilt += (-s * 0.22 - o.rig.tilt) * 0.05; o.rig.bob += (-0.03 * o.k - o.rig.bob) * 0.05;
      });
      if (!d.on) return false; this.endNose(); this.action.paw = null; o.action.fold = 0; o.rig.tilt = 0; o.rig.bob = 0; o.shutTo = undefined;
      this.tell('groom', { with: [o.index] }); this.need.fun = min(1, this.need.fun + 0.3); o.need.fun = min(1, o.need.fun + 0.3); if (next) d.next = next; return true;
    });
  },

  // —— 蹦 ——  打闹那一套在 play.js
  *popHere() { this.say('squeak', 0.3); const p = this.landing(0.4); yield* this.hop(p.x, this.y0, p.z, p.h, 0.34 * this.k); },
  // 蹦起来落在哪、转多少：从头到屁股都要落得下，不然就原地跳
  landing(turn) {
    for (let i = 0; i < 12; i++) {
      const h = this.h + range(-turn, turn), x = this.c.x + range(-0.2, 0.2), z = this.c.z + range(-0.2, 0.2);
      if ([this.front + 0.12, this.front / 2, 0, -this.rump * 0.55].every((d) => this.nav.clearance(x + sin(h) * d, z + cos(h) * d) > this.r && this.home.clearOf(this, x + sin(h) * d, z + cos(h) * d))) return { x, z, h };
    }
    return { x: this.c.x, z: this.c.z, h: this.h };
  },
  // —— 你追我赶 ——
  *tag() {
    const o = this.nearest(this.mates((q) => q.need.energy > 0.25 && dist(q, this) < 7)); if (!o) return yield* this.popcorn();
    this.status = '找' + o.pet.name + '玩'; if (!(yield* this.approach(o, this.nose + o.nose + 0.4, 1.9))) return; yield* this.tagWith(o);
  },
  *tagWith(o) {
    return yield* this.together(o, 'chase', function* (o, d) {
      this.say('squeak', 0.3); this.guest = null; d.legs = 0; d.ran = () => { if (d.legs++) return; this.tell('chase', { with: [o.index] }); }; // 头一段跑出去了就算追过一回：后头跟丢了、被别的事岔开了，你看见的也是一场追
      d.task = o.tail(this, d); yield* this.flee(o, d);
      // 追上了：扑过去拍一下，换它跑
      if (d.on && !d.lost && d.legs && dist(this, o) < 3) {
        o.rig.setPose('bow', 10); yield* this.popHere(); yield* this.beat(0.25, d);
        d.task = o.flee(this, d); d.run = o; d.trail = o.shown.map((v) => ({ x: v.x, z: v.z })); yield* this.tail(o, d);
      }
      if (!d.on || !d.legs) return false; this.need.fun = o.need.fun = 1; return true;
    });
  },
  // 跑的那只：一段一段往远处窜，追近了马上再跑，追远了停下来等等它
  *flee(o, d) {
    d.run = this; d.trail = this.shown.map((v) => ({ x: v.x, z: v.z })); this.status = '被' + o.pet.name + '追着跑';
    try {
      for (let n = 0; n < 4 && d.on; n++) {
        // 偶尔一路窜到楼上（楼下）去，追的那只跟在后面
        const to = n >= 1 && n < 3 && this.home.lvs > 1 && !d.climbed && random() < 0.35 ? pick(this.home.plan.beside(this.lv).filter((l) => l < this.home.lvs && this.home.mayGo(this, l))) : undefined, up = to !== undefined && this.home.freeSpot(this, 0.62, to);
        if (up) { if (!(yield* this.goTo(up.x, up.z, { lv: to, speed: 2, tries: 2, until: () => !d.on }))) { d.lost = true; break; } d.ran(); d.climbed = true; for (let t = 0; t < 16 && d.on && (o.lv !== this.lv || o.link);) t += yield; if (o.lv !== this.lv) { d.lost = true; break; } for (let t = 0; t < 4 && d.on && dist(this, o) > 2.6;) t += yield; /* 到了新的一层，等它跟上来再跑 */ }
        const p = this.farSpot(o); if (p && (yield* this.goTo(p.x, p.z, { speed: 2.2, tries: 2, rush: true, until: () => !d.on || dist(this, o) > 3.8 }))) d.ran();
        this.rig.setPose('crouch', 9); this.lookAt = o.rig.joint[4]; const near = this.rump + o.nose + 0.75;
        yield* this.beat(0.12, d); const was = this.status; this.status = '停下来等' + o.pet.name; for (let t = 0; t < 2.6 && d.on && dist(this, o) > near;) t += yield; this.status = was; this.lookAt = null;
        if (dist(this, o) > 4.6) { d.lost = true; break; }
      }
    } finally { d.run = null; this.lookAt = null; }
  },
  // 追的那只：踩着前面那只跑过的路一直跟，不停下来重新找路
  *tail(o, d) {
    this.status = '追着' + o.pet.name + '跑'; this.guest = o; this.rig.setPose('bow', 9); yield* this.beat(0.28, d, (t) => { this.rig.bob = 0.012 * this.k * sin(t * 30); }); this.rig.bob = 0;
    const on = () => d.on && d.run === o && (o.bound ?? o.lv) === this.lv, mark = () => { const T = d.trail, a = T[T.length - 1], p = o.shown[4]; if (hypot(p.x - a.x, p.z - a.z) > 0.14) T.push({ x: p.x, z: p.z }); };
    const sees = (p) => { const l = hypot(p.x - this.c.x, p.z - this.c.z), n = Math.ceil(l / 0.15), r = min(this.r, this.nav.clearance(this.c.x, this.c.z)) - 0.03; for (let i = 1; i <= n; i++) if (this.nav.clearance(this.c.x + ((p.x - this.c.x) * i) / n, this.c.z + ((p.z - this.c.z) * i) / n) < r) return false; return true; };
    const keep = o.front + o.rump + 0.28, close = () => dist(this, o) < this.nose + o.rump + 0.3;
    let since = this.home.time, px = this.c.x, pz = this.c.z;
    try {
      while (d.on && d.run === o) {
        if (!on()) { // 它上楼（下楼）了：跟上去，到了再接着追
          const lv = o.bound ?? o.lv, p = this.home.freeSpot(this, 0.62, lv); if (!p || !(yield* this.goTo(p.x, p.z, { lv, speed: 2, tries: 1, near: 2, until: () => !d.on }))) { d.on = false; break; }
          d.trail = o.shown.map((v) => ({ x: v.x, z: v.z })); since = this.home.time; yield; continue;
        }
        // 怎么都追不过去（别的鼠堵在路上）就不玩了，不在那儿干站着
        if (close() || hypot(this.c.x - px, this.c.z - pz) > 0.5) { since = this.home.time; px = this.c.x; pz = this.c.z; } else if (this.home.time - since > 2.6) { d.on = false; break; }
        mark(); this.lookAt = o.rig.joint[2]; if (close()) { yield; continue; }
        const T = d.trail; let i = T.length - 1; while (i > 0 && !sees(T[i])) i--;
        if (!sees(T[i]) || hypot(T[i].x - this.c.x, T[i].z - this.c.z) < this.front * 1.15) { if (!(yield* this.goTo(o.shown[0].x, o.shown[0].z, { speed: 2.2, tries: 1, near: this.front, rush: true, until: () => { mark(); return !on() || close(); } }))) yield; yield; continue; }
        const p = T[i], h = atan2(p.x - this.c.x, p.z - this.c.z); this.rig.setPose('stand', 9); if (abs(wrap(h - this.h)) > 0.4) { yield* this.face(h, 1.7); mark(); }
        yield* this.trailing(o, d, i, on, mark, keep, close);
      }
    } finally { this.guest = null; this.lookAt = null; }
  },
  *trailing(o, d, from, on, mark, keep, close) {
    const T = d.trail, far = (p) => hypot(p.x - this.c.x, p.z - this.c.z) > this.front * 1.15, list = T.slice(from).filter((p, i, a) => i > 0 && i === a.length - 1 || far(p)); if (!list.some(far)) { yield; return; }
    let used = T.length, stuck = 0, sharp = false; const own = 2.2 * this.k * (this.pet.tempo || 1); this.begin([]);
    // 一点一点接到路上：落在脑袋后面的、短短一截里就要掉头的不接，不然身子会对折着走。急弯先走到跟前停下，转过身再追
    const add = (p, first) => {
      const t = this.track, L = this.len, a = t[t.length - 1], end = L[L.length - 1], dx = p.x - a.x, dz = p.z - a.z, l = hypot(dx, dz); if (l < 0.02) return true;
      let i = t.length - 1; while (i > 1 && end - L[i - 1] < 0.75 * this.k) i--;
      const to = atan2(dx, dz), off = abs(wrap(to - atan2(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z))), now = abs(wrap(to - atan2(a.x - t[t.length - 2].x, a.z - t[t.length - 2].z)));
      if (off > 1.5 || now > 1.2) return first && l < this.front; // 刚起步时，贴着脑袋的点跳过去就行
      t.push({ x: p.x, y: this.y0, z: p.z }); L.push(end + l); return true;
    };
    for (const p of list) if (!add(p, true)) { sharp = true; break; }
    if (this.track.length < 7) { this.halt(); const p = list.find((q) => hypot(q.x - this.c.x, q.z - this.c.z) > this.front * 1.6) || list[list.length - 1]; if (abs(wrap(atan2(p.x - this.c.x, p.z - this.c.z) - this.h)) > 0.15) yield* this.faceTo(p); yield; return; }
    while (on()) {
      const dt = yield; mark();
      for (; used < T.length && !sharp; used++) { const p = T[used], [x, z] = this.nav.push(p.x, p.z, this.r + 0.02); if (!add({ x: p.x + x, z: p.z + z })) sharp = true; }
      const left = this.len[this.len.length - 1] - this.s - (sharp && !close() ? 0.05 : keep); let v = clamp(left / 0.55, 0, 1) * clamp(max(own, o.speed * 1.12), 0, 3.6 * this.k);
      if (this.blocked()) { v = 0; stuck += dt; } else stuck = max(0, stuck - dt);
      this.speed += (v - this.speed) * min(1, dt * (v > this.speed ? 6 : 11)); this.s = min(this.len[this.len.length - 1] - 0.02, this.s + this.speed * dt);
      if (this.lost || stuck > 0.8 || (left < 0.06 && this.speed < 0.12)) break;
    }
    this.halt();
  },
  // 离追的那只远、又不用掉头的地方
  farSpot(o) { let best = null, bd = -99; for (let i = 0; i < 9; i++) { const p = this.home.freeSpot(this, 0.62); if (!p) continue; const l = hypot(p.x - this.c.x, p.z - this.c.z), q = min(4, hypot(p.x - o.c.x, p.z - o.c.z)) + 0.35 * min(l, 5) - 1.1 * abs(wrap(atan2(p.x - this.c.x, p.z - this.c.z) - atan2(this.c.x - o.c.x, this.c.z - o.c.z))) - (l < 2 ? 3 : 0); if (q > bd) { bd = q; best = p; } } return best; },

  // —— 抢零食 ——
  thief() { const list = this.mates((o) => dist(o, this) < 4.5 && random() < 0.55 * (o.pet.likes.eat || 1)); return list.length ? this.nearest(list) : null; },
  *snatch(o) {
    this.status = '盯上了' + o.pet.name + '的零食'; const has = () => o.prop?.userData.treat && !o.inside && o.lv === this.lv && !o.link;
    // 绕到嘴边去：正前方、左前、右前，哪边空走哪边
    const side = () => { const m = o.rig.mouthPoint(), R = this.nose + 0.14; return [0.75, -0.75, 0, 1.3, -1.3].map((a) => ({ x: m.x + sin(o.h + a) * R, z: m.z + cos(o.h + a) * R })).filter((p) => this.nav.clearance(p.x, p.z) > this.r + 0.03 && this.home.clearOf(this, p.x, p.z)).sort((p, q) => hypot(p.x - this.c.x, p.z - this.c.z) - hypot(q.x - this.c.x, q.z - this.c.z))[0]; };
    const reach = () => { const m = o.rig.mouthPoint(); return hypot(m.x - this.c.x, m.z - this.c.z) < this.nose + 0.42 && abs(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h)) < 1.75; };
    for (const t0 = this.home.time; has() && this.home.time - t0 < 13;) {
      if (reach()) {
        o.dodge = this; yield* this.faceTo(o.rig.mouthPoint()); if (!has()) break; this.rig.setPose('sniff', 9); this.reachOut = true; let got = false;
        for (let q = 0; q < 0.8 && has() && !got;) { q += yield; const m = o.rig.mouthPoint(); this.action.mouth = m; const p = this.rig.mouthPoint(); got = hypot(p.x - m.x, p.z - m.z) < 0.3 * this.k; }
        this.action.mouth = null; this.reachOut = false;
        if (got && has() && random() < 0.6) {
          const from = placeOf(o.prop), kind = o.prop.userData.treat; o.drop(); this.tell('steal', { with: [o.index], food: kind }); o.interrupt(o.robbed(this), 'steal'); this.status = '抢到了' + o.pet.name + '的零食'; return yield* this.enjoy(kind, true, from);
        }
        this.rig.setPose('crouch', 8); yield* this.wait(0.3);
      } else {
        const p = side(), a = o.shown[2].clone(); this.lookAt = o.rig.joint[4]; if (!p) { yield* this.wait(0.35); continue; }
        if (!(yield* this.goTo(p.x, p.z, { speed: 2.4, tries: 1, near: 0.05, until: () => !has() || hypot(o.shown[2].x - a.x, o.shown[2].z - a.z) > 0.9 || reach() }))) yield; this.lookAt = null; if (!reach()) { yield* this.faceTo(o.rig.mouthPoint()); yield; }
      }
    }
    if (has()) { this.status = '没抢着，蹲在旁边看'; if (dist(this, o) < 3) yield* this.faceTo(o.c); this.rig.setPose('sit', 5); this.rig.handW.mouth = 0; this.lookAt = o.rig.joint[4]; this.rig.setPose('crouch', 5); for (let t = 0; t < 4 && has();) t += yield; this.lookAt = null; }
  },
  *robbed(by) { this.status = '零食被' + by.pet.name + '抢走了'; this.rig.setPose('sniff', 8); this.lookAt = by.rig.joint[4]; yield* this.wait(1.1); if (random() < 0.5 && by.prop && by.lv === this.lv) { yield* this.goTo(by.c.x, by.c.z, { speed: 2.2, tries: 1, near: 1.7 }); } this.lookAt = null; this.rig.setPose('crouch', 5); this.action.sniff = 1; yield* this.wait(1.4); },

  // 刚被你摸过的回来了，身上有你的味道：凑过去闻一圈
  *sniffOver(o) {
    const s = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1, R = this.nose + o.r + 0.1, near = () => dist(this, o) < R + 0.7; this.status = '闻到' + o.pet.name + '身上有你的味道';
    const p = [s, -s].flatMap((q) => [1.4, 0.9, 1.9].map((a) => o.h + q * a)).map((a) => ({ x: o.c.x + sin(a) * R, z: o.c.z + cos(a) * R })).find((q) => this.nav.clearance(q.x, q.z) > this.r + 0.04 && this.home.clearOf(this, q.x, q.z, o)); if (!p) return;
    const at = o.c.clone(), stay = () => hypot(o.c.x - at.x, o.c.z - at.z) < 0.7; this.guest = o;
    try { if (!(yield* this.goTo(p.x, p.z, { speed: 1.7, near: 0.1, tries: 2, until: () => !stay() })) || !stay() || !near()) return; } finally { this.guest = null; }
    this.status = '凑着闻' + o.pet.name; const b = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1; yield* this.faceTo(onSkin(o.rig, o.J[3], b * 1.1)); this.rig.setPose('sniff', 5); this.action.sniff = 1; this.reachOut = true;
    for (let t = 0, T = range(2.6, 4); t < T && stay() && near();) { t += yield; this.action.mouth = onSkin(o.rig, clamp(o.J[2] + 0.3 * sin(t * 1.3), -0.5, 0.45), b * (1 + 0.25 * sin(t * 2.1)), 0.05); }
    this.endNose(); this.lookAt = this.home.eye(); this.status = '抬头找你'; yield* this.wait(1.2); this.lookAt = null;
  },

  // —— 排队等水壶 ——
  *queueUp(act) {
    const u = this.home.unit, all = this.home.items.flatMap((f) => f.spots.filter((s) => s.act === act).map((s) => ({ f, s }))).filter(({ f }, _, a) => (f.lv || 0) === this.lv || !a.some((q) => (q.f.lv || 0) === this.lv)); if (!all.length || this.pet.hamster) return false;
    const { f, s } = pick(all), line = (f.line ||= []); if (line.length >= 3) return false;
    line.push(this); this.status = '排队等水壶'; let place = -1;
    try {
      if ((f.lv || 0) !== this.lv && !(yield* this.travel(f.lv || 0, { speed: 1.3 }, toWorld(f, u, ...s.from)))) return false; this.status = '排队等水壶';
      for (let t = 0; t < 26 && !f.gone;) {
        const n = line.indexOf(this); if (n === 0 && !s.taken[0]) return true;
        if (n !== place) {
          place = n; const a = toWorld(f, u, ...s.from);
          const spot = [[0.95, 1.9], [-0.95, 1.9], [0, 2.6], [1.3, 3], [-1.3, 3], [0, 3.6]].map(([x, z]) => toWorld(f, u, x, s.from[1] - 1.62 + z + n * 0.5)).find((p) => this.nav.clearance(p.x, p.z) > this.r + 0.05 && this.home.clearOf(this, p.x, p.z) && hypot(p.x - a.x, p.z - a.z) > 0.8 * u);
          if (!spot) return false; if (!(yield* this.goTo(spot.x, spot.z, { speed: 1.3, tries: 2 }))) return false; yield* this.faceTo(f); this.rig.setPose('crouch', 5);
        }
        const who = s.taken[0]; this.lookAt = who ? who.rig.joint[4] : f; const dt = yield; t += dt;
        if (t % 5 < dt) { this.rig.setPose(random() < 0.4 ? 'groom' : 'crouch', 5); }
      }
      return false;
    } finally { const i = line.indexOf(this); if (i >= 0) line.splice(i, 1); this.lookAt = null; }
  },

  // —— 隧道那头等着 ——
  waiter(end) {
    const o = this.mates((q) => hypot(q.c.x - end.x, q.c.z - end.z) < 5).sort((a, b) => hypot(a.c.x - end.x, a.c.z - end.z) - hypot(b.c.x - end.x, b.c.z - end.z))[0]; if (!o) return null;
    o.interrupt(o.awaitExit(this, end), 'wait'); return o;
  },
  *awaitExit(who, end) {
    this.status = '在隧道口等' + who.pet.name; const dx = end.x - who.slot?.f.x, dz = end.z - who.slot?.f.z, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    const p = [0.95, -0.95, 0.75, -0.75].map((s) => ({ x: end.x + ux * 0.95 - uz * s * 1.25, z: end.z + uz * 0.95 + ux * s * 1.25 })).find((q) => this.nav.clearance(q.x, q.z) > this.r && this.home.clearOf(this, q.x, q.z)); if (!p) return;
    if (!(yield* this.goTo(p.x, p.z, { speed: 1.9, tries: 2 }))) return; yield* this.faceTo({ x: end.x - ux * 0.3, z: end.z - uz * 0.3 });
    this.guest = who; this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = { x: end.x - ux, y: this.y0 + 0.3, z: end.z - uz };
    try { for (let t = 0; t < 9 && this.guest === who && who.guest === this;) t += yield; } finally { this.guest = null; this.lookAt = null; }
    yield* this.wait(0.5);
  },

  // —— 挤着睡 ——
  sleeper() { return this.home.pets.filter((o) => o !== this && o.lv === this.lv && o.asleep && o.onFloor && !o.slot && this.home.pets.filter((q) => q.pal === o && q.asleep).length < 2).sort((a, b) => dist(a, this) - dist(b, this))[0] || null; },
  *snuggle(o) {
    const h = o.rig.yawAt(2), nav = this.nav, R = this.nose + 0.75 * o.k; this.status = '去找' + o.pet.name + '挤着睡';
    const ways = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, PI].map((a) => atan2(this.c.x - o.c.x, this.c.z - o.c.z) + a).map((a) => ({ a, x: o.c.x + sin(a) * R, z: o.c.z + cos(a) * R })).filter((p) => nav.clearance(p.x, p.z) > this.r + 0.05 && this.home.clearOf(this, p.x, p.z, o)); void h;
    if (!ways.length) return false; this.guest = o; let ok = false; for (const w of [ways[0], ways[ways.length >> 1]]) if (!ok && o.asleep) ok = yield* this.goTo(w.x, w.z, { speed: 1.1, tries: 2, near: 0.1, until: () => !o.asleep }); if (!ok || !o.asleep) { this.guest = null; return false; }
    this.pal = o; this.buddy = o; yield* this.faceTo(o.rig.joint[2]);
    const pile = random() < 0.55; this.rig.setPose(pile ? 'sniff' : 'crouch', 4); this.touching = 0;
    if (pile) { // 下巴搁到同伴背上，再慢慢趴下去
      for (let t = 0; t < 2.4 && o.asleep;) { t += yield; this.action.mouth = this.chinOn(o, 0.16); this.reachOut = true; }
      this.pillow = o; yield* this.nap(range(24, 55), 'doze'); this.pillow = null; this.action.mouth = null; this.reachOut = false;
    } else { // 侧着贴过去，蜷成一团
      const s = random() < 0.5 ? 1 : -1; yield* this.face(this.h + s * 1.45); const goal = () => { const l = dist(this, o); return { x: (o.rig.joint[2].x - this.rig.joint[2].x) / l, z: (o.rig.joint[2].z - this.rig.joint[2].z) / l }; };
      this.rig.mirror = -s; this.bendTo = -s * 2.9; this.rig.setPose('curl', 2.2); this.nestle = goal; yield* this.wait(3, (t, dt) => { if (this.touching < 0.002 && o.asleep) { const g = goal(); this.nudge(g.x * 0.35 * dt, g.z * 0.35 * dt); } }); this.nestle = null;
      yield* this.nap(range(24, 55), 'curl');
    }
    this.guest = null; this.pal = null; this.buddy = null; return true;
  },
  // 离自己最近的那段背：下巴搁上去的位置
  chinOn(o, lift = 0.1) {
    let best = null, bd = 9; const m = this.rig.joint[4];
    for (const z of [-0.45, -0.2, 0.05]) for (const a of [-0.45, 0, 0.45]) { const p = onSkin(o.rig, z, a, lift); const q = hypot(p.x - m.x, p.z - m.z); if (q < bd) { bd = q; best = p; } }
    return best;
  },
  huddled() { // 身边（同一个窝里、或贴着的）还有睡着的，就算挤在一起
    const list = this.home.pets.filter((o) => o !== this && o.asleep && ((this.inside && o.inside?.f === this.inside.f) || o === this.pal || o.pal === this)); if (!list.length) return false;
    this.tell('huddle', { with: list.map((o) => o.index), item: this.inside?.f.key }); return true;
  },
};
