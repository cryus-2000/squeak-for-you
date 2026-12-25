// 性格怎么演出来：两个招牌动作、同一件事各有各的反应、快慢和爱待的地方。数据在 sim/nature.js，这里只管动作。
// natured 混进 Critter.prototype，temper 混进 Home.prototype。招牌动作的名字都是 sign_ 加键，免得和 acts.js 里的重名。
import { paperStrip } from './furniture.js';
import { feedReach } from './feed.js';
import { round, toWorld } from './nav.js';
import { treatMesh } from './treats.js';
import { clamp, pick, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, sign } = Math;
const EVERY = [50, 90]; // 隔多久来一回招牌动作（秒）
const LIKE = { sandroll: 'bath', sprint: 'wheel', pouch: 'gather', inspect: 'arrange', haul: 'paper', primp: 'wash', redo: 'wash', come: 'visit', summit: 'lookout', snooze: 'sleep', flop: 'loaf' }; // 刚做过差不多的，就换另一个，别连着来两回
const off = (a, b) => hypot(a.x - b.x, a.z - b.z);

export const natured = {
  // —— 什么时候演 ——  饿极了、渴极了先去吃喝；拖得太久也别老等着
  signing() {
    const { home, need: n } = this, L = this.nature.signs; if (!L.length || this.fresh > home.time || home.reel || home.joining || home.folding) return null;
    this.signAt ??= home.time + range(8, 70); const late = home.time - this.signAt; if (late < 0 || (late < 90 && min(n.food, n.water) < 0.15) || (n.energy < 0.06 && !L.includes('snooze'))) return null;
    const want = this.wantSign; this.wantSign = null; this.signAt = home.time + range(...EVERY);
    let next = want || (random() < 0.8 ? L.find((k) => k !== this.lastSign) : pick(L)); if (!want && LIKE[next] === this.doing) next = L.find((k) => k !== next) || next; this.lastSign = next; return 'sign_' + next;
  },
  // 招牌动作里最认得出来的那一下。别的事里顺带做到了也算；key 不是它的就不理
  mark(key) {
    this.acting = false; if (!this.nature.signs.includes(key) || this.home.time - (this.signed?.[key] ?? -99) < 20) return;
    (this.signed ||= {})[key] = this.home.time; this.tell('sign', { sign: key });
  },
  soon(key, wait = 0) { if (!this.nature.signs.includes(key)) return; this.wantSign = key; this.signAt = this.home.time + wait; },
  afterNap() { if (random() < 0.6) this.soon(this.nature.react.woke, 1); }, // 睡醒头一件事
  // 一边演别人的那一套，一边看着：到了那一步就记一笔
  *during(gen, test, key) {
    let done = false; try { for (let r = gen.next(0); !r.done;) { if (!done && test()) { done = true; this.mark(key); } r = gen.next(yield); } } finally { gen.return(); } return done;
  },

  // —— 找地方 ——
  best(score, n = 12, space = 0.62) { let b = null, v = -1e9; for (let i = 0; i < n; i++) { const p = this.home.freeSpot(this, space); if (!p) continue; const s = score(p); if (s > v) { v = s; b = p; } } return b; },
  corner(i) { const [a, b, c, d] = this.home.span(this.lv); return { x: i & 1 ? b : a, z: i & 2 ? d : c }; },
  nook(i) { const q = this.corner(i), p = this.best((s) => -off(s, q), 18); return p && { ...p, q }; },
  // 最近的那个角
  backNook() { const { sx, sz } = this.frontDir(), far = (i) => { const q = this.corner(i); return q.x * sx + q.z * sz; }, L = [0, 1, 2, 3].sort((a, b) => far(a) - far(b)).slice(0, 2); return this.nook(off(this.corner(L[0]), this.c) < off(this.corner(L[1]), this.c) ? L[0] : L[1]); }, // 靠里的角：在外头看，正好是个背影
  nearNook() { const i = [0, 1, 2, 3].sort((a, b) => off(this.corner(a), this.c) - off(this.corner(b), this.c))[random() < 0.75 ? 0 : 1]; return this.nook(i); },
  frontDir() { const a = this.home.facing(); return { sx: sin(a), sz: cos(a) }; },
  // 靠前面、偏左偏右多少（-1..1）的一块空地
  frontAt(t) { const { sx, sz } = this.frontDir(), W = this.home.size[0] * 0.36; return this.best((p) => p.x * sx + p.z * sz - 1.2 * abs(p.x * sz - p.z * sx - t * W), 16); },
  // 爱待在哪：多看几处，挑合心意的。只是偏爱，不是每回都去
  haunt(space) {
    const { home } = this, kind = this.nature.spot, [a, b, c, d] = home.span(this.lv), mx = (a + b) / 2, mz = (c + d) / 2, edge = (p) => min(p.x - a, b - p.x, p.z - c, d - p.z); if (!kind || random() < 0.35) return home.freeSpot(this, space);
    const near = (act) => { const f = home.items.find((q) => (q.lv || 0) === this.lv && q.spots.some((s) => s.act === act)); return (p) => (f ? -off(p, f) : 0); }, { sx, sz } = this.frontDir();
    const like = { middle: (p) => -hypot(p.x - mx, p.z - mz), edge: (p) => -edge(p), corner: (p) => -min(...[0, 1, 2, 3].map((i) => off(p, this.corner(i)))), front: (p) => p.x * sx + p.z * sz, bowl: near('eat'), nest: near('sleep') }[kind];
    return this.best((p) => like(p) - 0.15 * off(p, this.c), 4, space);
  },
  mostly(L) { const w = L.map((k) => clamp(this.nature.want?.[k] ?? 1, 0.15, 3)); let r = random() * w.reduce((a, b) => a + b, 0); return L.find((k, i) => (r -= w[i]) < 0) || L[0]; }, // 随便挑一样，也按爱好来
  bedLike(f) { return this.nature.bed?.includes(f.key) ? 0.9 : 0; },
  hasHere(act) { return this.spots(act, (f) => (f.lv || 0) === this.lv); },

  // —— 小零件 ——
  *sniffAt(p, T = 1) { if (p) yield* this.faceTo(p); this.rig.setPose('sniff', 5); this.action.sniff = 1; const s = random() * 6; yield* this.wait(T, (t) => { this.rig.lookYaw += 0.022 * sin(t * 4 + s); this.rig.lookPitch -= 0.012; }); this.action.sniff = undefined; },
  // 停下来，头和身子大幅度地左右晃，好估远近
  *swayHere(T = 2.8) {
    this.halt(); this.rig.setPose('sniff', 4); this.action.sniff = 0.6; const h = this.h, x = this.c.x, z = this.c.z, s = random() < 0.5 ? 1 : -1;
    yield* this.wait(T, (t) => { const e = min(1, t * 2, (T - t) * 2), q = s * sin(t * 3.1) * e; this.lookAt = { x: this.c.x + 3 * sin(h + 0.75 * q), y: this.y0 + 0.5, z: this.c.z + 3 * cos(h + 0.75 * q) }; this.bendTo = 0.62 * q; this.rig.tilt = 0.1 * q; });
    this.lookAt = null; this.bendTo = 0; this.rig.tilt = 0; this.action.sniff = undefined;
  },
  tread0() { const b = this.pet.body.shoulder; return 0.56 * this.front + 0.45 * (b.upper + b.lower) * this.k; }, // 前爪落脚的地方：肩膀前面一点，胳膊够得着
  *stamp(n = 4) { // 两只前爪一下一下地踩。分开一点、抬在下巴两边，不往胸口里缩
    this.rig.setPose('crouch', 6); const w = 0.21 * this.k, at = (d, y) => { const f = this.tread0(); return { x: this.c.x + sin(this.h) * f + cos(this.h) * w * d, y: this.c.y + y, z: this.c.z + cos(this.h) * f - sin(this.h) * w * d }; }, T = n * 0.32; this.say('rustle', 0.4);
    yield* this.wait(T, (t) => { const q = sin((t / 0.32) * PI), up = (v) => max(0, v) * 0.13 * this.k + 0.02; this.paws(at(-1, up(q)), at(1, up(-q))); this.rig.bob = 0.03 * this.k * abs(q); this.rig.tilt = 0.09 * q; });
    this.action.paw = null; this.rig.bob = this.rig.tilt = 0;
  },
  // 一口气跑过这几处，拐弯的地方都抹圆了，中间不停。绕着站着的鼠走；还是被挡住了，就请它让让，接着往下一处跑。
  // 真的跑出去一段了才算数（key），返回一共跑了多远
  *lap(pts, speed, key, need = 3, till = Infinity) { // till：跑到这会儿还没到就算了
    pts = pts.filter(Boolean); let ran = 0;
    for (let n = 0; n < 5 && pts.length && this.home.time < till; n++) {
      const busy = this.home.pets.filter((o) => o !== this && o.stands(this.lv) && o.mode === 'still').flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 }))); let a = this.c, L = [];
      for (const q of pts) { const p = this.nav.path(a, q, this.r + 0.06, busy); if (!p || p.length < 2) continue; L.push(...(L.length ? p.slice(1) : p)); a = q; } if (L.length < 2) { pts.shift(); yield; continue; } L = round(L);
      let i = 1; while (i < L.length - 1 && off(L[i], this.c) < this.front * 1.15) i++; const h = atan2(L[i].x - this.c.x, L[i].z - this.c.z); this.rig.setPose('stand', 8); if (abs(wrap(h - this.h)) > 0.35) yield* this.face(h, 1.7);
      const hx = this.c.x + sin(this.h) * this.front, hz = this.c.z + cos(this.h) * this.front, R = L.slice(i).map((p) => ({ x: p.x, y: this.y0, z: p.z })); while (R.length > 1 && abs(wrap(atan2(R[0].x - hx, R[0].z - hz) - this.h)) > 1.1) R.shift(); if (off(R[0], { x: hx, z: hz }) < 0.1 && R.length < 2) break;
      let far = 0, still = this.home.time, jam = false; // 顶着谁跑不动了，就别原地蹬腿
      const ok = yield* this.run(R, speed * this.k * (this.pet.tempo || 1), { until: () => { const s = this.s - this.len[5], t = this.home.time; if (s > far + 0.08) { far = s; still = t; } if (key && ran + s > need) this.mark(key); return (jam = t - still > 0.4) || t > till; } }); ran += far; if (ok && !jam) break;
      for (const o of this.home.pets) if (o !== this && o.free && o.lv === this.lv && off(o.c, this.c) < 2.4) o.makeWay(this.home, this, pts[0]); while (pts.length > 1 && off(pts[0], this.c) < 2.2) pts.shift(); if (n > 1) pts.shift(); yield* this.wait(0.1);
    }
    return ran;
  },
  circle(n, dir = 1) { const [a, b, c, d] = this.home.span(this.lv), mx = (a + b) / 2, mz = (c + d) / 2, t0 = atan2(this.c.x - mx, this.c.z - mz); return Array.from({ length: n }, (_, i) => { const t = t0 + dir * (i + 1) * ((PI * 2) / n); return this.best((p) => -hypot(p.x - mx - sin(t) * (b - a) * 0.4, p.z - mz - cos(t) * (d - c) * 0.36), 8, 0.55); }).filter(Boolean); },
  // 跟在 o 后面
  *tagAfter(o, T, say, speed = 1.7) {
    const { home } = this, till = home.time + T; this.status = say;
    while (home.time < till && o.lv === this.lv && !o.asleep) { const x = o.c.x, z = o.c.z; this.lookAt = null; if (off(o.c, this.c) > 2.2) yield* this.goTo(x, z, { speed, near: 1.7, tries: 1, until: () => off(o.c, { x, z }) > 1.3 || home.time > till }); else { this.lookAt = o.rig.joint[4]; } yield; }
    this.lookAt = null;
  },
  bring(n, T, say, speed) { const L = this.mates((o) => off(o.c, this.c) < 7 && this.home.idler(o)).sort((a, b) => off(a.c, this.c) - off(b.c, this.c) - 3 * (this.fondOf(a) - this.fondOf(b))); for (const o of L.slice(0, n)) o.interrupt(o.tagAfter(this, T, say, speed), 'follow'); return L.length; },
  fondOf(o) { return this.nature.pals?.includes(o.index) ? 1 : 0; },
  // 去碗里叼一颗出来。返回叼到没有
  *bite(speed) {
    const s = !this.lv && this.home.care.food > 0.05 && !this.home.pouring && pick(this.hasHere('eat')); if (!s) return false; if (!(yield* this.enter(s, speed))) return false;
    this.action.sniff = 1; yield* this.dip(s, feedReach(s.f, s.s.reach) * this.home.unit); yield* this.wait(range(0.5, 0.8), (t) => { if (this.action.mouth) this.action.mouth.y = this.reachAt.y + 0.02 * sin(t * 9); });
    this.home.use('food', 0.012 * this.k); this.action.sniff = undefined; yield* this.sitBack(); this.hold(treatMesh('corn', 0.8 * this.k), true); this.rig.setPose('stand', 7); this.release(); return true;
  },
  *scrape(T, say = { bed: '在垫料里翻找', cloth: '掀起垫子找了找', bare: '在地上翻找' }[this.tread()]) { this.status = say; this.rig.setPose('dig', 6); this.say('dig', 0.5); yield* this.wait(T, this.fling(this.bits())); },
  *munch(T, food = 0.2) { this.say('gnaw', 0.55); const m = this.prop; if (!m) return; const s0 = m.scale.clone(); yield* this.wait(T, (t) => m.scale.copy(s0).multiplyScalar(max(0.25, 1 - t / T))); this.drop(); this.need.food = min(1, this.need.food + food); },
  // 绕着一件东西挑几处能站的
  circuit(f, n = 3, gap = 0.7) {
    const { home } = this, a = home.footprint(f), t0 = atan2(this.c.x - f.x, this.c.z - f.z), L = [];
    for (let i = 0; i < 10; i++) { const t = t0 + (i / 10) * PI * 2, p = { x: f.x + sin(t) * (a.w + gap * home.unit), z: f.z + cos(t) * (a.d + gap * home.unit) }, h = atan2(p.x - f.x, p.z - f.z), q = this.rump; /* 脸朝着它站，身后得放得下屁股：围栏边上的窄缝挤进去就转不过身了 */ if (this.nav.clearance(p.x + sin(h) * q, p.z + cos(h) * q) > this.r && this.nav.clearance(p.x, p.z) > this.r + 0.05 && home.clearOf(this, p.x, p.z) && !home.inKeep(this.lv, p.x, p.z, 0.75 * this.k)) L.push(p); }
    return Array.from({ length: min(n, L.length) }, (_, i) => L[Math.floor((i * L.length) / min(n, L.length))]);
  },

  // —— 大鼠的招牌动作 ——
  *sign_patrol() {
    this.status = '在窝里巡一圈'; const i0 = [0, 1, 2, 3].sort((a, b) => off(this.corner(a), this.c) - off(this.corner(b), this.c))[0], ring = [0, 1, 3, 2], s = ring.indexOf(i0), dir = random() < 0.5 ? 1 : 3; let n = 0; if (random() < 0.7) this.bring(1, 22, `跟着${this.pet.name}走一圈`, 1.5);
    for (let k = 0; k < (this.lv ? 3 : 4); k++) { const p = this.nook(ring[(s + k * dir) % 4]); if (!p || !(yield* this.goTo(p.x, p.z, { speed: 1.75, near: 0.2, tries: 2 }))) continue; this.status = '挨个角落闻闻'; yield* this.sniffAt(p.q, range(0.8, 1.2)); if (++n === 2) this.mark('patrol'); }
    if (n) { this.status = '走完一圈，站起来看看大家'; yield* this.standUp(1.8); }
  },
  *sign_vet(f, fresh) {
    f ||= pick(this.home.items.filter((q) => (q.lv || 0) === this.lv).slice(-6)); const L = f ? this.circuit(f, 4) : []; if (L.length < 2) return yield* this.explore(); const n = f.def.name; let k = 0;
    for (const p of L) { this.status = fresh ? `先去闻闻新的${n}` : `又去看了看${n}`; if (!(yield* this.goTo(p.x, p.z, { speed: fresh ? 1.7 : 1.3, near: 0.12, tries: 2 })) || f.gone) continue; this.status = `绕着${n}闻一圈`; yield* this.sniffAt(f, range(0.9, 1.4)); if (++k === 2) this.mark('vet'); }
    this.status = `闻过${n}，放心了`; yield* this.standUp(1.4);
  },
  *sign_rush() {
    this.status = '竖起耳朵'; this.halt(); this.rig.setPose('sniff', 10); this.twitch = 0.6; yield* this.wait(0.45); const s = !this.lv && pick(this.hasHere('eat'));
    if (!s) { this.status = '闻到吃的了'; yield* this.lap([this.nearNook()], 2.7, 'rush', 2); yield* this.scrape(1.6); return; }
    const p = toWorld(s.f, this.home.unit, ...s.s.from), far = off(p, this.c); if (far < 2.6) { this.status = '先退开几步'; yield* this.lap([this.best((q) => off(q, p), 8)], 2.4); } // 本来就在碗边，助跑一下
    this.status = '往粮碗那边冲'; yield* this.lap([p], 2.8, 'rush', 2, this.home.time + 6); this.status = '往碗里凑'; if (!(yield* this.bite(1.9))) return;
    this.status = '先吃一口再说'; this.hold(treatMesh('corn', 0.8 * this.k)); this.rig.setPose('sit', 7); yield* this.munch(range(2.2, 3), 0.28); this.tell('eat', { item: 'bowl' });
  },
  *sign_corner() {
    this.status = '去叼一颗吃的'; let kind = 'corn'; if (!(yield* this.bite(1.8))) { yield* this.stroll(1.4); yield* this.scrape(1.5); kind = 'seed'; this.hold(treatMesh(kind, 0.8 * this.k), true); }
    const p = this.backNook(); if (!p) { this.drop(); return; } this.status = '叼着吃的往墙角跑'; yield* this.goTo(p.x, p.z, { speed: 2.1, near: 0.15, tries: 2 }); if (!this.prop) return; yield* this.faceTo(p.q);
    this.status = '背对着大家吃'; this.hold(treatMesh(kind, 0.8 * this.k)); this.rig.setPose('sit', 6); this.mark('corner'); yield* this.munch(range(5, 7)); this.rig.setPose('groom', 6); yield* this.wait(1.1);
  },
  *sign_flop() {
    for (let n = 2; n--;) {
      this.status = '走两步'; const p = this.best((q) => -abs(off(q, this.c) - 1.7 * this.k), 10, 0.7); if (p) yield* this.goTo(p.x, p.z, { speed: 0.8, near: 0.1, tries: 1 });
      this.status = '走累了，摊成一摊'; this.rig.setPose('stretch', 2.4); yield* this.wait(0.55); this.rig.setPose('flop', 1.5); this.shutTo = 0.6; this.mark('flop'); const s = random() < 0.5 ? 1 : -1;
      yield* this.wait(range(5, 7.5), (t) => { const e = min(1, t / 1.2); this.action.sink = 1.4 * e; this.action.deep = 1.2; this.rollTo = 0.6 * s * e; this.bendTo = 0.5 * s * e; }); this.shutTo = undefined; this.rollTo = 0; this.bendTo = 0; yield* this.wait(0.35);
    }
    if (random() < 0.5) yield* this.yawn();
  },
  *sign_snooze() {
    this.status = '找块软的趴下'; yield* this.stroll(0.8); this.status = '睡得正香'; this.rig.setPose('curl', 2); this.rig.mirror = random() < 0.5 ? 1 : -1; this.bendTo = this.rig.mirror * 2.9; this.nudged = false; this.stir = false;
    const doze = function* (T) { for (let q = 0; q < T && !this.nudged && !this.stir;) q += yield; }; yield* doze.call(this, range(4, 6)); this.status = '翻个身接着睡'; this.stir = false; yield* this.turnOver(); this.mark('snooze'); this.status = '睡得正香'; yield* doze.call(this, range(6, 10));
    if (this.stir) { this.stir = false; yield* this.turnOver(); } this.rig.setPose('crouch', 2); this.bendTo = 0; yield* this.wait(0.8); yield* this.stretch();
  },
  *sign_zoom() {
    this.status = '忽然撒开腿跑'; this.halt(); this.rig.setPose('bow', 11); yield* this.wait(0.3, (t) => { this.rig.bob = 0.012 * this.k * sin(t * 30); }); this.rig.bob = 0; const dir = random() < 0.5 ? 1 : -1;
    const ran = yield* this.lap(this.circle(5, dir), 3.1, 'zoom'); if (ran < 1.2) { this.status = '跑不开，原地蹦了两下'; yield* this.popHere(); yield* this.popHere(); return; } this.status = '猛地停住'; this.halt(); this.rig.setPose('crouch', 12); this.twitch = 0.6; yield* this.wait(range(0.7, 1.1)); if (random() < 0.55) yield* this.lap(this.circle(3, -dir), 3, 'zoom'); yield* this.popHere();
  },
  *sign_snatch() {
    this.status = '瞄准了一颗'; const t = this.home.treats.some((q) => !q.by && q.lv === this.lv); if (t) return yield* this.treat();
    if (!(yield* this.bite(2.4))) { yield* this.scrape(1.2); this.hold(treatMesh('seed', 0.8 * this.k), true); } this.status = '叼起来就跑'; this.bring(2, 7, `去追${this.pet.name}嘴里那颗`, 2);
    yield* this.lap(this.circle(4, random() < 0.5 ? 1 : -1).slice(0, 3), 2.7, 'snatch', 2); if (!this.prop) return; this.status = '跑远了才开始啃'; this.hold(treatMesh('seed', 0.8 * this.k)); this.rig.setPose('sit', 8); yield* this.munch(range(2, 3));
  },
  *sign_primp() {
    this.status = '准备好好洗一遍'; const p = random() < 0.4 && this.best((q) => -abs(off(q, this.c) - 2), 8); if (p) yield* this.goTo(p.x, p.z, { speed: 1.2, near: 0.3, tries: 1 }); yield* this.faceTo(this.home.eye()); this.status = '先舔爪子'; this.rig.setPose(this.pet.hamster ? 'nibble' : 'lap', 5); yield* this.wait(1.9, (t) => { this.cupped(min(1, t * 2), sin(t * 1.7)); if (t < 0.4) return; this.action.lick = max(0, sin(t * 13)); this.rig.lookPitch += 0.012 * sin(t * 13); }); this.action.paw = null; /* 爪子真的捧到嘴边，见 daily.js 的 cupped */
    this.status = '再洗脸'; this.rig.setPose('groom', 5); yield* this.wait(range(2.6, 3.6), (t) => { this.rig.lookPitch += 0.012 * sin(t * 9); this.rig.tilt = 0.12 * sin(t * 2.4); }); this.rig.tilt = 0; const s = random() < 0.5 ? 1 : -1;
    for (const [m, say] of [[s, '洗完这边'], [-s, '还有那边']]) { this.status = say; this.rig.setPose('crouch', 6); yield* this.wait(0.3); this.rig.mirror = m; this.rig.setPose('flank', 4); yield* this.wait(range(2, 2.8), (t) => { this.rig.lookPitch += 0.02 * sin(t * 15); }); }
    this.mark('primp'); this.status = '抖一抖，好了'; this.rig.setPose('stand', 6); yield* this.shakeOff(0.8);
  },
  *sign_redo() {
    this.status = '这块毛没理好'; const m = (this.rig.mirror = random() < 0.5 ? 1 : -1); this.halt();
    for (let n = 3; n--;) { this.rig.mirror = m; this.rig.setPose('flank', 4.5); yield* this.wait(range(1.3, 2), (t) => { this.rig.lookPitch += 0.022 * sin(t * 16); }); if (n === 1) this.mark('redo'); if (n) { this.status = '看一眼，再理一遍'; this.rig.setPose('crouch', 5); yield* this.wait(0.55); } }
    this.rig.setPose('stand', 6); yield* this.wait(0.3); if (!this.pet.hamster && this.mates((q) => off(q.c, this.c) < 5).length) yield* this.buddyGroom();
  },
  *sign_come() {
    const e = this.home.eye(); if (this.lv) return void (yield* this.during(this.peer({ at: e, T: range(6, 8), status: '扒着栏杆等你', calm: true }), () => this.lean?.w > 0.8, 'come'));
    this.status = '到前面来等你'; if (random() < 0.5) return void (yield* this.during(this.boardUp({ T: range(5, 7), status: '扒着围板等你' }), () => this.lean?.w > 0.8, 'come'));
    const p = this.home.frontSpot(this); if (!p || !(yield* this.goTo(p.x, p.z, { speed: 1.8, tries: 3 }))) return; yield* this.faceTo(e); this.lookAt = e; this.status = '坐在前面等你'; this.mark('come'); yield* this.standUp(1.6); this.rig.setPose('crouch', 4); this.lookAt = e; yield* this.wait(range(4, 6), (t) => { this.rig.tilt = 0.14 * sin(t * 0.9); }); this.rig.tilt = 0;
  },
  // 你的手指（或者逗逗棒）往哪边，它就沿着前面跟到哪边；没有手指，就在前面来回走着找你
  *['sign_tag-along'](T = range(9, 13)) {
    const { home } = this, till = home.time + T; let n = 0, side = random() < 0.5 ? 1 : -1;
    while (home.time < till && n < 6) {
      const q = home.pointed(this.lv), p = q ? this.best((s) => -off(s, q), 12) : this.frontAt(side * range(0.4, 0.9)); side = -side; if (n === 1) this.mark('tag-along'); this.status = q ? '跟着你的手指走' : '在前面走来走去找你'; if (!p) break;
      if (off(p, this.c) > 0.7) yield* this.goTo(p.x, p.z, { speed: 1.7, near: 0.4, tries: 1, until: () => q && off(home.pointed(this.lv) || q, q) > 1.6 }); n++;
      const e = home.eye(); yield* this.faceTo(q && off(q, this.c) > 0.6 ? q : e); this.lookAt = home.pointed(this.lv) || e; this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(range(0.7, 1.4)); this.action.sniff = undefined; this.lookAt = null;
    }
    this.lookAt = home.eye(); yield* this.standUp(1.4); this.lookAt = null;
  },
  bedHere() { const L = this.spots('sleep', (f) => (f.lv || 0) === this.lv).filter(({ f }) => !this.home.closed?.(f.lv || 0)); return L.sort((a, b) => off(a.f, this.c) - this.bedLike(a.f) * 2 - off(b.f, this.c) + this.bedLike(b.f) * 2)[0]; },
  *sign_haul() {
    for (let n = 0; n < 2; n++) {
      if (n === 1) this.mark('haul'); if (this.home.papers.some((p) => !p.by && p.lv === this.lv)) { yield* this.paper(); if (this.inside) yield* this.leave(); this.release(); continue; }
      const p = this.best((q) => -abs(off(q, this.c) - 2.6), 8); this.status = '去找纸条'; if (p) yield* this.goTo(p.x, p.z, { speed: 1.5, tries: 2 }); yield* this.scrape(1.1, { bed: '从垫料里抽纸条', cloth: '从垫子底下抽纸条', bare: '扒出一根纸条' }[this.tread()]); this.say('rustle', 0.6); this.hold(paperStrip(this.k), true); this.rig.setPose('stand', 6); this.status = n ? '又叼来一条' : '叼着纸条回窝'; yield* this.wait(0.3);
      const s = this.bedHere(), ok = s && (yield* this.enter(s, 1.5)); if (!this.prop) return; const m = this.rig.mouthPoint(); this.drop(); if (!ok) { if (this.home.papers.length < 3) this.home.dropPaper(m.x, m.z, this.lv); continue; }
      if (random() < 0.3) this.home.addNest(s.f); this.status = '把纸条塞进窝里'; this.rig.setPose('dig', 5); this.say('rustle', 0.7); yield* this.wait(range(1.2, 2)); if (!n) yield* this.leave();
    }
  },
  *sign_tuck() {
    const s = this.bedHere(), f = s?.f, L = f ? this.circuit(f, 3, 0.5) : []; let n = 0;
    for (const p of L) {
      this.status = '看看窝边平不平'; if (!(yield* this.goTo(p.x, p.z, { speed: 1.4, near: 0.1, tries: 2 })) || f.gone) continue; yield* this.faceTo(f); this.status = '把窝边压平'; if (++n === 2) this.mark('tuck'); yield* this.pat(1.7);
    }
    if (n < 2) { yield* this.stroll(1.2); this.status = { bed: '把垫料压平', cloth: '把垫子拍平', bare: '把脚底下拍平' }[this.tread()]; yield* this.pat(2); this.mark('tuck'); yield* this.pat(1.2); }
  },
  *pat(T) { this.rig.setPose('bowl', 6); this.say('rustle', 0.45); const w = 0.2 * this.k, at = (d, y) => { const f = this.tread0(); return { x: this.c.x + sin(this.h) * f + cos(this.h) * w * d, y: this.c.y + y, z: this.c.z + cos(this.h) * f - sin(this.h) * w * d }; }; yield* this.wait(T, (t) => { const q = sin(t * 9); this.paws(at(-1, 0.03 + 0.11 * this.k * max(0, q)), at(1, 0.03 + 0.11 * this.k * max(0, -q))); this.rig.lookPitch -= 0.01; this.rig.bob = -0.012 * this.k * abs(q); }); this.action.paw = null; this.rig.bob = 0; },
  *sign_sway() {
    this.status = '晃着头看远近'; this.mark('sway'); yield* this.swayHere(3.2); const p = this.best((q) => -abs(off(q, this.c) - 2.4), 8); this.status = '看准了，慢慢走过去'; if (p) yield* this.goTo(p.x, p.z, { speed: 0.95, tries: 2 }); this.status = '再晃一晃'; yield* this.swayHere(2.2); yield* this.sniffAt(null, 1);
  },
  *sign_sniffyou(x, z) {
    const p = x === undefined ? this.home.frontSpot(this) : { x, z }; if (!p) return yield* this.sign_sway(); const e = this.home.eye(), x0 = this.c.x, z0 = this.c.z, mid = this.best((q) => -hypot(q.x - (x0 + p.x) / 2, q.z - (z0 + p.z) / 2), 10);
    for (const q of [mid, p]) { if (!q) continue; this.status = '慢慢往前来'; yield* this.goTo(q.x, q.z, { speed: 1.05, near: 0.25, tries: 2 }); yield* this.faceTo(e); this.lookAt = e; this.status = '先闻两下'; this.rig.setPose('sniff', 5); for (let n = 2; n--;) { this.action.sniff = 1; yield* this.wait(0.7, (t) => { this.rig.lookPitch += 0.05 * sin((t / 0.7) * PI); this.action.sink = -0.7 * sin((t / 0.7) * PI); }); this.action.sniff = 0; yield* this.wait(0.35); } if (q === p) this.mark('sniffyou'); this.lookAt = null; }
    this.status = '认出是你了'; this.lookAt = e; yield* this.standUp(1.8); this.lookAt = null;
  },
  *sign_stomp(f) {
    const acts = ['cool', 'lounge', 'lookout', 'dig'], L = acts.flatMap((a) => this.hasHere(a)).filter((q) => !f || q.f === f), s = pick(L);
    if (!s || s.s.act === 'lounge') { this.status = '上去踩踩看'; if (s) yield* this.goTo(s.f.x, s.f.z, { speed: 1.8, tries: 2 }); else yield* this.stroll(1.7); this.mark('stomp'); yield* this.stamp(6); yield* this.standUp(1.6); return; }
    const n = s.f.def.name; this.status = `上${n}去踩两脚`; if (!(yield* this.enter(s, 1.8))) return; this.status = `在${n}上踩了踩`; this.mark('stomp'); yield* this.stamp(6); yield* this.standUp(2); if (random() < 0.5) yield* this.stamp(3);
  },
  *sign_summit() {
    const { home } = this, seen = () => this.lean?.w > 0.8, top = max(...home.plan.floors.slice(0, home.lvs).map((f) => f.y)); if (this.lv && home.yOf(this.lv) > top - 0.1) { if ((yield* this.during(this.peer({ T: range(5, 7), status: '从最高的地方往下看' }), seen, 'summit'))) return; }
    const s = pick(this.hasHere('lookout')); if (s) { this.status = '去最高的地方'; if (!(yield* this.enter(s, 1.8))) return; this.status = '在最高的地方看风景'; this.mark('summit'); yield* this.standUp(2.4); this.rig.setPose('sniff', 5); yield* this.wait(range(3, 5), (t) => { this.rig.lookYaw += 0.016 * sin(t * 1.3); }); return; }
    if (this.lv && (yield* this.during(this.peer({ T: range(5, 7), status: '从高处往下看' }), seen, 'summit'))) return;
    const q = pick([...this.hasHere('cross'), ...this.hasHere('cool')]); this.status = '找个高点的地方'; if (q && !(yield* this.enter(q, 1.7))) return; if (!q) yield* this.stroll(1.6); this.mark('summit'); yield* this.standUp(3.2);
  },

  // —— 仓鼠的招牌动作 ——
  *sign_pouch() { const w = this.hoardWants(); if (this.load) return yield* this.stash(); if (!w.gather || !this.hasHere('eat').length) return yield* this.sign_inspect(); yield* this.during(this.gather(), () => (this.load?.length || 0) > 1, 'pouch'); },
  *sign_inspect() {
    const L = this.home.larder; if (this.load) return yield* this.stash(); if (L?.has().length) { yield* this.during(this.arrange(), () => this.reachOut || (this.action.mouth && this.status === '在理存粮'), 'inspect'); if (this.inside) yield* this.leave(); this.release(); this.status = '都在，放心了'; yield* this.standUp(1.6); return; }
    const s = this.bedHere(), P = s ? this.circuit(s.f, 2, 0.5) : []; this.status = '看看存粮的地方'; for (const p of P) { yield* this.goTo(p.x, p.z, { speed: 1.4, near: 0.1, tries: 2 }); yield* this.sniffAt(s.f, 1.4); } this.mark('inspect');
  },
  *sign_sprint() { if (!this.hasHere('wheel').length) return yield* this.lap(this.circle(4), 2.8); this.gusty = true; try { yield* this.during(this.wheel(), () => this.mode === 'wheel' && this.speed > 1.6 * this.k, 'sprint'); } finally { this.gusty = false; } },
  gust(t) { return t % 4.4 < 2.7 ? 1.3 : 0.3; }, // 猛跑一阵，缓一缓
  *sign_sandroll() { if (!this.hasHere('bath').length) return yield* this.explore(); this.rolls = 4; try { yield* this.during(this.bath(), () => abs(this.rollTo) > 1, 'sandroll'); } finally { this.rolls = 0; } },
  *sign_tunnel() {
    this.status = '找个地方刨坑'; yield* this.stroll(1.5); yield* this.scrape(range(2, 3.2), '埋头往里刨'); const T = this.hasHere('tunnel').length, H = this.hasHere('hide').length; this.status = '刨着刨着钻进去了';
    if (T) return void (yield* this.during(this.tunnel(), () => this.busy, 'tunnel')); if (H) return void (yield* this.during(this.hide(), () => !!this.inside, 'tunnel')); this.mark('tunnel'); yield* this.scrape(3, '接着往下刨');
  },
  *sign_slowcall() { // 没人叫的时候：背对着外头，耳朵先动，过一会儿才慢慢回头
    this.status = '耳朵动了动，没回头'; this.halt(); this.rig.setPose('crouch', 4); this.twitch = 0.9; yield* this.wait(range(1.6, 2.4)); this.twitch = 0.9; yield* this.wait(0.8); const e = this.home.eye(); this.status = '这才慢慢转过来'; yield* this.face(atan2(e.x - this.c.x, e.z - this.c.z), 0.6); this.lookAt = e; this.mark('slowcall'); this.rig.setPose('sniff', 3); this.action.sniff = 1; yield* this.wait(range(2.4, 3.4)); this.lookAt = null; this.action.sniff = undefined;
  },

  // —— 同一件事，各有各的反应 ——
  // 你叫它
  *answer(x, z, lv) {
    const how = this.nature.react.call;
    if (how === 'after') { this.status = '等一下，还没洗完'; this.rig.setPose('groom', 6); yield* this.wait(range(1.2, 1.8)); }
    else if (how === 'lazy') { this.status = '听见了，不着急'; this.lookAt = this.home.eye(); yield* this.wait(range(0.9, 1.5)); yield* this.stretch(); this.lookAt = null; }
    else if (how === 'sniffyou' && lv === this.lv && !this.lv) return yield* this.sign_sniffyou(x, z);
    this.hurry = { dash: 1.35, first: 1.3, bold: 1.15, lazy: 0.7 }[how] || 1; if (how === 'first') this.mark('come'); this.skip = this.glad() > 0.6 && how !== 'lazy'; try { yield* this.come(x, z, lv); } finally { this.hurry = 1; this.skip = false; }
  },
  // 头一声不理。返回 true 就是这回不过来
  ignores() { const t = this.home.time; if (this.nature.react.call !== 'slowcall') return false; if (t - (this.calledAt ?? -99) < 40) { this.calledAt = -99; this.mark('slowcall'); return false; } this.calledAt = t; this.twitch = 1.2; return true; },
  // 外头有动静。返回 true 就是自己那一套演完了
  *heed(at) {
    const how = this.nature.react.noise, e = this.home.eye();
    if (how === 'lazy' || how === 'slowcall') { this.status = '听见了，懒得动'; this.twitch = 0.9; this.shutTo = 0.4; yield* this.wait(range(1.8, 2.6)); this.shutTo = undefined; return true; }
    if (how === 'bolt') { const p = this.best((q) => off(q, at), 8); this.status = '嗖地跑开了'; if (p) yield* this.lap([p], 3); this.hear(at.x, at.z, 0.9, 0, 2); yield* this.faceTo(at); this.rig.setPose('rear', 7); yield* this.wait(1.6); return true; }
    if (how === 'home') { const s = this.bedHere(), p = s && this.circuit(s.f, 1)[0]; if (!p) return false; this.status = '先回窝边再说'; yield* this.goTo(p.x, p.z, { speed: 2, near: 0.2, tries: 2 }); yield* this.sniffAt(at, 1.8); return true; }
    if (how === 'freeze') { this.status = '一动不动地听'; this.halt(); this.rig.setPose('crouch', 9); this.action.sniff = 0; yield* this.wait(range(2.4, 3.4)); this.action.sniff = undefined; return true; }
    if (how === 'sway') { yield* this.faceTo(at); this.status = '晃着头找声音'; yield* this.swayHere(2.6); return true; }
    if (how === 'guard') { const p = this.best((q) => -off(q, at) - 0.6 * abs(off(q, this.c) - 2), 8); this.status = '过去看看是什么动静'; if (p) yield* this.goTo(p.x, p.z, { speed: 1.9, tries: 2 }); yield* this.faceTo(at); yield* this.standUp(2.2); return true; }
    if (how === 'you') { this.status = '听见动静，回头找你'; yield* this.sniffAt(at, 0.9); yield* this.faceTo(e); this.lookAt = e; yield* this.standUp(1.8); this.lookAt = null; return true; }
    return false;
  },
  // 手指到了跟前
  *fingered(at) {
    const how = this.nature.react.near, e = this.home.eye(); if (how === 'tag') { yield* this['sign_tag-along'](7); return yield* this.kiss(); }
    if (how === 'lazy') { this.status = '睁开一只眼看看'; this.shutTo = 0.3; this.lookAt = at; yield* this.wait(1.8); this.shutTo = undefined; this.rig.setPose('flop', 2); yield* this.wait(3); }
    else if (how === 'dart') { this.status = '凑近看一眼就跑'; yield* this.sniffAt(at, 0.6); yield* this.lap([this.best((q) => off(q, at), 8)], 3); yield* this.faceTo(e); this.lookAt = e; yield* this.wait(1); }
    else if (how === 'shy') { this.status = '往旁边让了让'; const p = this.best((q) => -abs(off(q, at) - 2.6), 8); if (p) yield* this.goTo(p.x, p.z, { speed: 1.4, tries: 1 }); this.rig.setPose('groom', 5); yield* this.wait(2.2); }
    else if (how === 'sniffyou') { yield* this.swayHere(1.6); this.status = '凑过去闻你的手指'; yield* this.sniffAt(at, 1.6); }
    else { this.status = how === 'beg' ? '以为你带了吃的' : '看着你的手指'; if (off(at, this.c) > this.nose + 0.5) yield* this.goTo(at.x, at.z, { speed: 1.5, near: this.nose + 0.3, tries: 1 }); yield* this.sniffAt(at, 0.9); if (how !== 'look' && random() < 0.5) { this.lookAt = e; yield* this.standUp(2); } }
    this.lookAt = null; if (!['lazy', 'dart', 'shy'].includes(how) || (this.bond >= 2 && random() < 0.5)) yield* this.kiss(); // 熟了的，躲开又回来
  },
  // 添了新东西：谁先去。越小越先，null 就是只抬头看看
  eager() { return { vet: -30, stomp: -9, dart: -3, paper: 0, food: 0, sway: 2, you: 3, late: 4, far: 6, lazy: null }[this.nature.react.new]; },
  *newcomerTo(f, at, plain) {
    const how = this.nature.react.new, n = f.def.name; if (how === 'vet') { this.home.vetting = this; try { yield* this.sign_vet(f, true); } finally { this.home.vetting = null; } this.lookAt = this.home.eye(); yield* this.wait(1); this.lookAt = null; return; }
    if (how === 'stomp') { this.status = `去试试新的${n}`; if (yield* this.goTo(at.x, at.z, { speed: 2, near: 0.12, tries: 3 })) { yield* this.faceTo(f); if (['cool', 'lounge', 'lookout', 'dig'].some((a) => this.spots(a, (q) => q === f).length)) yield* this.sign_stomp(f); else { this.mark('stomp'); yield* this.stamp(5); yield* this.standUp(1.8); } } return; }
    if (how === 'sway') { this.status = `晃着头看新的${n}`; yield* this.swayHere(2.4); } if (how === 'far') { this.status = `离远点看新的${n}`; yield* this.faceTo(f); yield* this.standUp(2); }
    yield* plain; if (how === 'dart') yield* this.lap(this.circle(3), 2.9);
  },
};

export const temper = {
  // 鼠标在窝里指着哪儿。只看鼠标：手指按在屏幕上是在挪镜头
  listen() {
    if (this.pointing || typeof window === 'undefined') return; const box = this.renderer.domElement;
    this.pointing = (e) => { if (e.pointerType !== 'mouse' || e.buttons || e.target !== box) { this.finger = null; return; } this.finger = { px: e.clientX, py: e.clientY, at: this.time }; }; window.addEventListener('pointermove', this.pointing, { passive: true });
    this.leaving = (e) => { if (!e.relatedTarget) this.finger = null; }; window.addEventListener('pointerout', this.leaving, { passive: true }); // 鼠标出了页面
  },
  unlisten() { if (this.pointing) { window.removeEventListener('pointermove', this.pointing); window.removeEventListener('pointerout', this.leaving); } this.pointing = this.finger = null; },
  // rest：鼠标停着不动也算，正凑过来舔的时候用；平常过了 6 秒就当你没在指
  pointed(lv, rest) {
    if (this.toy.on && (this.toy.lv || 0) === lv) return { x: this.toy.x, y: this.toy.y, z: this.toy.z }; const f = this.finger; if (!f || (!rest && this.time - f.at > 6)) return null;
    if (f.done !== this.time) { f.done = this.time; const p = this.onGround(f.px, f.py), [a, b, c, d] = p ? this.span(p.lv || 0) : []; f.p = p && p.x > a && p.x < b && p.z > c && p.z < d ? { x: p.x, z: p.z, lv: p.lv || 0, y: this.yOf(p.lv || 0) + 0.3 } : null; }
    return f.p && f.p.lv === lv ? f.p : null;
  },
  // 手指停在谁旁边，谁就理你一下；隔一阵才有下一回
  tendFinger(dt) {
    if (!this.finger || this.hand || this.toy.on || this.reel || (this.fingerT = (this.fingerT || 0) - dt) > 0) return; this.fingerT = 0.3; if (this.time - this.finger.at > 1.5) return;
    let who = null, bd = 2.5; for (const p of this.pets) { if (!this.idler(p) || this.time < (p.fingeredAt || 0)) continue; const q = this.pointed(p.lv), d = q ? off(q, p.c) : 9; if (d < bd) { bd = d; who = p; } }
    if (who) { this.fingerT = 9; who.fingeredAt = this.time + 26; who.interrupt(who.fingered(this.pointed(who.lv)), 'fingered'); }
  },
};
