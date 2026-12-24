// 每种房子自带的那几处好地方：书架小屋的抽屉窝，树屋的圆窗和鸟窝，露营车的驾驶座。在哪儿都写在平面（plan.fixtures）里，没有的房子这里什么都不做。
// spots 加在鼠身上，tending 加在小窝上
import { clamp, ease, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, abs } = Math;
const far = (a, b) => hypot(a[0] - b.x, a[a.length - 1] - b.z);

export const spots = {
  // 抽屉窝：沿画册走上去，先刨一刨、拱一拱，再盘好睡
  *strips() {
    const all = this.find('strips'); if (!all.length) return yield* this.loaf(); const s = all.sort((a, b) => this.cosy(b) - this.cosy(a))[0]; this.status = '往抽屉里爬'; if (!(yield* this.enter(s, 1.3))) return;
    this.status = '在布条堆里拱来拱去'; this.say('rustle', 0.4); this.rig.setPose('dig', 5); yield* this.wait(range(1.6, 3.2), (t) => { this.rig.bob = 0.012 * this.k * sin(t * 17); this.rig.lookYaw += 0.02 * sin(t * 3); }); this.tell('dig'); yield* this.nap(range(18, 45));
  },
  // 这一层整层就是一张窝：踩一踩，挨着同伴睡
  *nest() {
    const { home } = this, F = home.plan.fixtures.find((q) => q.kind === 'floor' && q.lv === this.lv), s = F?.seats.filter(([x, , z]) => home.clearOf(this, x, z)).sort((a, b) => far(a, this.c) - far(b, this.c))[0], pal = home.pets.find((o) => o !== this && o.lv === this.lv && o.asleep); this.status = `在${F?.name || '窝'}里踩来踩去`;
    if (s && (yield* this.goTo(s[0], s[2], { speed: 0.9, near: 0.1, tries: 3 }))) { this.rig.setPose('dig', 5); yield* this.wait(0.9); return yield* this.nap(range(22, 60)); }
    if (pal && (yield* this.snuggle(pal))) return; yield* this.nap(range(22, 60));
  },
  // 哪个座位空着、近不近：没有就是 null。占着的记在 home.sat
  seat() { const { home } = this, sat = (home.sat ||= new Map()); return home.plan.fixturesOf(home.lvs).filter((q) => q.kind === 'seat' && q.lv === this.lv && !(sat.get(q.key) && sat.get(q.key) !== this) && home.clearOf(this, ...q.at)).sort((a, b) => far(a.at, this.c) - far(b.at, this.c))[0] || null; },
  *driveSeat() { const q = this.seat(); if (!q) return yield* this.explore(); const { sat } = this.home; sat.set(q.key, this); this.seatAt = this.home.time + range(80, 150); try { yield* this.sitUp(q, range(15, 32)); } finally { if (sat.get(q.key) === this) sat.delete(q.key); } },
  // 坐到前面往外看。手搭在 bar 那么高的地方，握着方向盘的左右晃一晃
  *sitUp(seat, T = 8) {
    const { home } = this, { at: [x, z], yaw, edge, bar, paws, look, status } = seat, L = { x: look[0], y: look[1], z: look[2] }; this.status = `爬上${seat.name}`;
    if (!(yield* this.goTo(x, z, { lv: seat.lv, speed: 1.3, near: 0.1 }))) return false; yield* this.face(yaw); if (abs(wrap(this.h - yaw)) > 0.3) return false;
    yield* this.climbOn({ x: edge, z, h: yaw, top: home.yOf(seat.lv) + bar + 0.04, thick: 0.1, glass: 0.03, stop: seat.stop }, { wide: paws, tall: seat.tall }); this.status = status; const wheel = seat.key === 'driver'; if (wheel) this.lean.chin = 0.2; const from = this.lean.hands.map((q) => q?.at?.x);
    yield* this.watchOut(T, (t) => (t % 6 > 4.4 ? home.eye() : L), (t) => { if (wheel) this.lean.hands.forEach((q, i) => { if (q?.on === 'bar' && from[i] !== undefined) q.at.x = from[i] + (i ? 1 : -1) * 0.05 * sin(t * 1.3); }); });
    yield* this.climbOff(); return true;
  },
  // 专门去圆窗看一眼：路过的时候停下来
  *window() {
    const { home } = this, L = home.links.find((l) => l.i === home.plan.window?.link); if (!L || L.aside) return yield* this.explore(); this.status = '想去圆窗看看';
    if (this.lv < L.from && !(home.mayGo(this, L.from) && (yield* this.travel(L.from, { speed: 1.5 }, L.up[0])))) return;
    this.peekIn = this.trip = true; try { yield* this.climb(L, this.lv === L.from, 1.3, () => !!L.aside && L.aside !== this, null); } finally { this.peekIn = this.trip = false; }
  },
  // 走到一半停在窗边：退出过道、趴上窗台，让后面的先过；看够了再接回原来那条线。返回接下去走哪条线、从哪儿算起
  *atWindow(L, me, line, W) {
    const { home, k } = this, c = this.c, n = [sin(W.yaw), cos(W.yaw)], slip = function* (self, x, z, T) { const a = c.x, b = c.z; T = clamp(hypot(x - a, z - b) / (0.35 * k), T, 1.3); yield* self.wait(T, (t) => { const e = ease(min(1, t / T)); c.x = a + (x - a) * e; c.z = b + (z - b) * e; }); };
    const y = c.y; this.follow(); this.rest(this.ground); this.mode = 'still'; this.speed = 0; this.shift(); c.y = y; const from = this.status; L.aside = this; this.status = '到圆窗边上去'; this.rig.setPose('stand', 8);
    try {
      yield* this.face(W.yaw); const back = max(0, this.nose + 0.23 - W.edge); yield* slip(this, W.at[0] - n[0] * back, W.at[1] - n[1] * back, 0.45); yield* this.face(W.yaw);
      const P0 = [W.at[0] + n[0] * W.edge, W.at[1] + n[1] * W.edge]; yield* this.climbOn({ x: P0[0], z: P0[1], h: W.yaw, top: home.yOf(L.from) + W.bar, thick: 0.12, glass: 0, wall: 0.13 });
      this.status = '扒着圆窗往外看'; L.riders = L.riders.filter((q) => q !== me); const o = home.pets.filter((q) => q !== this && !q.lv && !q.inside && q.c.z > 0).sort((a, b) => abs(a.c.x - 1) - abs(b.c.x - 1))[0];
      const till = home.time + range(24, 46); while ((home.time < till || (home.time < till + 35 && !home.windowNext(this))) && !home.folding) yield* this.watchOut(range(5, 8), (t) => (t > 1.4 && t < 3.6 ? home.eye() : o && !o.inside && o.c.z > 0 ? { x: o.c.x, y: o.c.y + 0.4, z: o.c.z } : { x: P0[0] + n[0] * 6 + 1, y: 2.5, z: P0[1] + n[1] * 6 }));
      this.tell('rail', { with: [], item: 'window' });
      if (this.trip) { // 专门来看的：看完去鸟窝，或者原路回去，哪边有地方去哪边
        const room = (l) => home.pets.filter((q) => q !== this && (q.bound ?? q.lv) === l).length < home.berths(l), up = home.heads(L.to) - (this.bound === L.to ? 1 : 0), dest = !home.folding && room(L.to) && (!room(L.from) || random() < (up ? 0.35 : 0.85)) ? L.to : L.from;
        if (dest !== (me.up ? L.to : L.from)) { me.up = !me.up; line = me.up ? L.up : L.down; } this.bound = dest;
      }
      me.since = home.time; L.wait.push(me); this.status = '等着接着走'; while (L.riders.length || L.wait.some((q) => q !== me && q.since < me.since && q.up !== me.up)) { this.cling(yield); if (home.time - me.since > 25 && !L.riders.length) break; }
      L.wait = L.wait.filter((q) => q !== me); L.riders.push(me); yield* this.climbOff(); this.status = from;
      const i = line.reduce((b, q, j) => (far(W.at, q) < far(W.at, line[b]) ? j : b), 0), p = line[i], q = line[min(line.length - 1, i + 6)]; yield* slip(this, p.x + n[0] * 0.12, p.z + n[1] * 0.12, 0.5); yield* this.face(atan2(q.x - p.x, q.z - p.z));
      const u0 = p.u + this.front + 0.12, rest = line.filter((v) => v.u > u0); c.y = p.y; this.begin(rest, true); const g = this.track.findIndex((v) => v.u !== undefined); return { off: this.len[g] - this.track[g].u, line };
    } finally { if (L.aside === this) L.aside = null; L.wait = L.wait.filter((q) => q !== me); }
  },
};

export const tending = {
  // 圆窗空着、路也通
  windowFree() { const W = this.plan.window, L = W && this.links.find((l) => l.i === W.link); return !!L && !L.aside && !this.folding && !this.send && !this.star && !this.editing && !this.reel && !this.closed(L.to) && !this.pets.some((p) => p.doing === 'window' && p.peekIn); },
  // 圆窗边上常常有一只
  tendWindow() {
    const W = this.plan.window; if (!W) return this.tendSeat(); if (this.lvs < W.min) return; if (!this.windowFree()) { this.windowGap = this.time + range(1.5, 6); return; } if (this.time < (this.windowGap ??= this.time + range(1.5, 6))) return; this.windowGap = this.time + range(1.5, 3);
    const p = this.windowNext(); if (p) p.interrupt(p.window(), 'window');
  },
  // 车头那两个座位也一样：空一阵子，就有一只在车厢里闲着的想起来去坐坐
  tendSeat() {
    if (!this.plan.fixtures?.some((q) => q.kind === 'seat')) return; if (this.sat?.size || this.folding || this.send || this.star || this.editing || this.reel) { this.seatGap = this.time + range(6, 16); return; } if (this.time < (this.seatGap ??= this.time + range(4, 10))) return; this.seatGap = this.time + range(2, 4);
    const p = this.pets.filter((q) => q.lv && this.idler(q) && this.time > (q.seatAt || 0) && q.need.energy > 0.2 && min(q.need.food, q.need.water) > 0.2 && q.seat()).map((q) => [q, random() * (0.5 + q.pet.likes.explore)]).sort((a, b) => b[1] - a[1])[0]?.[0]; if (p) p.interrupt(p.driveSeat(), 'driveSeat');
  },
  windowNext(but) { const { from } = this.links.find((l) => l.i === this.plan.window.link); return this.pets.filter((q) => q !== but && this.idler(q) && this.time > (q.windowAt || 0) && q.need.energy > 0.2 && min(q.need.food, q.need.water) > 0.2 && (q.lv >= from || this.mayGo(q, from))).map((q) => [q, min(q.lv, 3) + random() * q.pet.likes.explore]).sort((a, b) => b[1] - a[1])[0]?.[0]; },
};
