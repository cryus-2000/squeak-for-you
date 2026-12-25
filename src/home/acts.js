// 一只鼠自己会做的事
import { Vector3 } from 'three';
import { playActs, wants } from './acts-play.js';
import { depth } from './body.js';
import { placeOf } from './scraps.js';
import { TREATS, treatMesh } from './treats.js';
import { letterOf } from '../sim/larder.js';
import { toWorld } from './nav.js';
import { feedReach } from './feed.js';
import { clamp, ease, pick, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs } = Math;
const PLAY = 1.35;

export const acts = {
  *live() {
    while (this.fond) yield; // 还在被摸，先不走
    if (this.inside) yield* this.leave(); else this.release();
    this.rig.cheekGoal = this.cheeks(); this.lived = 0; this.setGait();
    const E = this.errand; this.errand = null; if (E && E.till > this.home.time && !E.f.gone && (E.f.lv || 0) === this.lv) { yield* this.sent(E.f, E.act, E.H); return void (this.inside ? yield* this.leave() : this.release()); } // 排队时让了一下路，接着排
    const act = this.callAfter > this.home.time ? 'visit' : this.signing() || this.choose(); this.callAfter = 0;
    this.doing = act; this.acting = act.startsWith('sign_');
    const began = this.home.time; yield* this[act](); this.acting = false; if (act.startsWith('sign_') && !((this.signed?.[act.slice(5)] ?? -1) >= began)) this.signAt = this.home.time + range(12, 30); // 没演成，过一会儿换一个再来
    while (this.fond) yield;
    if (this.inside) yield* this.leave(); else this.release();
  },
  choose() {
    if (this.fresh > this.home.time) return 'linger'; if (this.home.reel && !this.home.reel.key.startsWith('finale')) return pick(['wash', 'loaf', 'loaf', 'rear']); // 正在放过场，别抢镜
    if (this.balk > this.home.time) return this.mostly(['wash', 'loaf', 'explore', 'rear']);
    if (this.home.lvs > 1 && this.home.time > this.climbAt && !(this.glow > this.home.time) && random() < this.home.restless(this) && this.home.elsewhere(this) !== null) { this.peekIn = !!this.home.plan.window && random() < 0.4; return 'upstairs'; } this.peekIn = false;
    const chore = this.dailyNext(); if (chore) return chore;
    const { need: n, pet, home } = this, L = pet.likes, ham = pet.hamster, night = home.night, bond = this.bond;
    const pals = ham ? 0 : this.mates((q) => q.need.energy > 0.2 && hypot(q.c.x - this.c.x, q.c.z - this.c.z) < 8).length, rowdy = pals ? home.rowdy() : 0; // 跟前有空着的同伴才想打闹、想追；窝里刚闹过一场就先歇歇，不一场接一场
    const w = {
      sleep: (1.15 - n.energy) ** 3 * (night ? 1.2 : 3.2) * (L.sleep || 1) * (n.energy < 0.12 ? 12 : 1) * (home.time - (this.woke ?? -99) < 25 ? 0.1 : 1),
      eat: (1 - n.food) ** 2 * 4 * (L.eat || 1), drink: (1 - n.water) ** 2 * 3.4,
      explore: 0.8 * L.explore, wash: 0.5 * (L.wash || 1), loaf: 0.35, rear: 0.25 * L.explore,
      wheel: (night ? 0.9 : 0.3) * L.wheel * n.energy, tunnel: 0.45 * L.explore, lookout: 0.55 * (L.climb || 0.4), hide: 0.35,
      dig: 0.4 * L.dig, burrow: 0.16 * L.dig, bath: 0.4 * (L.bath || 0), chew: 0.35, fish: 0.5, nibble: 0.25, cool: night ? 0.05 : 0.3, hammock: (1.05 - n.energy) * (night ? 0.7 : 1.4), strips: 0.35 * L.dig + (1.05 - n.energy) * (night ? 0.8 : 1.2),
      paper: home.papers.some((p) => !p.by) ? 1.1 * L.nest : 0, treat: home.treats.some((t) => !t.by) ? 6 : 0,
      greet: ham ? 0 : 0.5, buddyGroom: ham ? 0 : 0.75 * L.groomOther, play: ham ? 0 : PLAY * (night ? 0.8 : 1) * L.play * (0.4 + 0.6 * n.energy) * rowdy, tag: ham ? 0 : 0.4 * L.play * n.energy * rowdy, peer: home.lvs > 1 && this.lv ? (this.lv === home.plan.wing ? 1.3 : 1) * (night ? 0.6 : 1.1) * (0.5 + 0.6 * L.explore) : 0, driveSeat: this.lv && this.seat() ? (night ? 0.4 : 0.9) * (0.4 + 0.6 * L.explore) : 0, window: home.plan.loft(this.lv) && home.windowFree() && home.time > (this.windowAt || 0) ? 1.6 * L.explore : 0, popcorn: (pals || ham ? 0.1 : 0.3) * n.energy, ...this.sunWants(), ...this.hoardWants(),
      visit: 0.05 + 0.07 * bond + (home.care.food < 0.05 || home.care.water < 0.05 ? 0.8 : 0), gift: bond >= 3 && home.time - (home.giftAt ?? -40) > 90 ? 0.05 * bond : 0,
    };
    Object.assign(w, wants({ L, n, night }), this.dailyWants(), this.snapWants()); // 小桥、小推车、地毯、花盆
    // 刚从你手里回来：爱在前面待着，老往你这边看
    if (this.glow > home.time) { w.visit += 0.9; w.loaf += 0.9; w.wash += 0.4; w.sleep *= 0.4; w.gift *= 2; }
    if (home.plan.loft(this.lv)) w.hide *= 2.5; if (home.plan.loft(this.lv)) for (const [k, q] of [['eat', n.food], ['drink', n.water]]) if (q > 0.12) w[k] *= 0.12; // 还不算饿、不算渴，就不为一口粮爬两层楼
    if (home.car) w.drive = home.car.wish(this); // 桌上那辆小木车
    const has = (a) => home.items.some((f) => (home.lvs < 2 || (f.lv || 0) === this.lv || ['eat', 'drink'].includes(a) || (home.time > this.climbAt && home.mayGo(this, f.lv || 0))) && f.spots.some((s) => s.act === a || s.also === a));
    for (const [k, a] of [['wheel', 'wheel'], ['tunnel', 'tunnel'], ['lookout', 'lookout'], ['hide', 'hide'], ['dig', 'dig'], ['bath', 'bath'], ['chew', 'chew'], ['fish', 'fish'], ['nibble', 'nibble'], ['cool', 'cool'], ['hammock', 'hammock'], ['strips', 'strips'], ['cross', 'cross'], ['forage', 'forage'], ['smell', 'smell'], ['lounge', 'lounge'], ['bask', 'bask'], ['eat', 'eat'], ['drink', 'drink']]) if (!has(a)) w[k] = 0;
    for (const k in this.nature.want) if (w[k]) w[k] *= this.nature.want[k]; // 各有各的爱好，见 sim/nature.js
    for (const [k, q] of [['eat', n.food], ['drink', n.water]]) if (q < 0.3) w[k] *= 1 + 14 * (0.3 - q); // 真饿了、真渴了，先顾这个，爱好往后放
    if (this.doing in w && this.doing !== 'explore') w[this.doing] *= 0.12;
    let r = random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) if ((r -= w[k]) < 0) return k;
    return 'explore';
  },
  *idle() { this.status = '在发呆'; this.rig.setPose('crouch', 4); yield* this.wait(range(1, 3)); },
  spot(space = 0.62) { return (this.glow > this.home.time && random() < 0.7 && this.home.frontSpot(this)) || this.haunt(space); },
  *stroll(speed = 1.25) { if (this.gait?.wall && random() < 0.6) { const was = this.status, ok = yield* this.alongWall(); this.status = was; if (ok) return true; } speed *= this.nature.pace || 1; if (this.nature.sways && random() < 0.3) yield* this.swayHere(1.5); const p = this.spot(), ok = p && (yield* this.goTo(p.x, p.z, { speed, tries: 3 })); if (!ok) yield* this.offWay(); return ok; },

  *explore() {
    this.status = '在四处闻闻';
    for (let n = 1 + Math.floor(random() * 3); n--;) {
      yield* this.stroll(range(0.9, 1.7));
      this.rig.setPose('sniff', 5); this.action.sniff = 1; if (random() < 0.4) this.say('rustle', 0.4);
      // 鼻子贴着地面左右扫
      const s = this.shown[4], a = random() * 6; if (random() < 0.6) { this.rig.setPose('crouch', 4); this.action.mouth = { x: s.x, y: this.y0 + 0.17 * this.k, z: s.z }; }
      yield* this.wait(range(0.9, 2.4) * (this.nature.dwell || 1), (t) => { this.rig.lookYaw += 0.022 * sin(t * 3.2 + a); });
      this.action.mouth = null; this.action.sniff = undefined;
      if (random() < 0.3) yield* this.standUp(range(1.2, 2.6));
    }
  },
  *standUp(t) { this.echoStand(); this.action.sniff = 1; this.rig.setPose('rear', 5); yield* this.wait(t, (q) => { this.rig.lookYaw += 0.012 * sin(q * 1.9 + this.index); }); this.action.sniff = undefined; this.rig.setPose('stand', 6); yield* this.wait(0.35); },
  *rear() { this.status = '站起来张望'; yield* this.stroll(); yield* this.standUp(range(1.5, 3.5)); },
  *wash() {
    this.status = '在洗脸'; yield* this.stroll();
    this.rig.setPose('groom', 5); yield* this.wait(range(4, 8), (t) => { this.rig.lookPitch += 0.01 * sin(t * 9); });
    if (random() < 0.6) { this.status = '扭头舔身上的毛'; this.rig.mirror = random() < 0.5 ? 1 : -1; this.rig.setPose('flank', 3.5); yield* this.wait(range(2.5, 4), (t) => { this.rig.lookPitch += 0.02 * sin(t * 15); }); this.status = '在洗脸'; this.rig.setPose('groom', 5); yield* this.wait(range(1.5, 3)); }
    this.rig.setPose('stand', 6); yield* this.wait(0.3);
  },
  *loaf() { this.status = '趴着休息'; yield* this.stroll(0.9); this.rig.setPose(random() < 0.6 ? 'flop' : 'crouch', 2.5); this.shutTo = 0.45; yield* this.wait(range(5, 12) * (this.nature.dwell || 1)); this.shutTo = undefined; if (random() < 0.5) yield* this.stretch(); },
  *stretch() { // 伸懒腰：前半身压低，屁股翘起来，再把一条背拉直
    this.rig.setPose('stretch', 3.2); this.shutTo = 0.8; yield* this.wait(1.1); this.shutTo = 0.2; this.rig.setPose('stand', 3); yield* this.wait(0.5); this.shutTo = undefined;
  },
  *popcorn() { // 开心时原地蹦一下
    this.status = '高兴得蹦起来'; yield* this.stroll(1.6); this.say('squeak', 0.5);
    for (let i = 0; i < 2 + random() * 2; i++) { const p = this.landing(0.7); yield* this.hop(p.x, this.y0, p.z, p.h, 0.4 * this.k); this.rig.setPose('crouch', 9); yield* this.wait(0.2); }
    this.need.fun = 1;
  },
  *burrow() { this.status = '找地方刨一刨'; yield* this.stroll(); this.status = { bed: '在刨垫料', cloth: '在扒拉垫子', bare: '在地上刨来刨去' }[this.tread()]; this.rig.setPose('dig', 6); this.say('dig', 0.6); yield* this.wait(range(2.5, 5), this.fling(this.bits())); this.tell('dig'); this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(1); },
  // 脚下是什么；刨起来扬起什么颜色的碎料，没有垫料就不扬
  tread() { return this.home.footing(this.lv, this.c.x, this.c.z); },
  bits() { return this.tread() === 'bed' ? this.home.room.litter.tone : null; },
  fling(color) { let a = 0; return (t, dt) => { this.rig.bob = 0.012 * this.k * sin(t * 19); if (color !== null && (a += dt) > 0.07) { a = 0; const f = this.fwd; this.home.dust(this.shown[1].x - f.x * 0.2, this.c.y + 0.1, this.shown[1].z - f.z * 0.2, -f.x, -f.z, color, this.k); } }; },

  *sleep() {
    this.status = '找地方睡觉';
    if (this.home.plan.floors[this.lv].bare) return yield* this.nest();
    const heap = !this.pet.hamster && random() < 0.9 && this.heap(); if (heap && (yield* this.pileIn(heap))) return; this.tidy(); this.status = '找地方睡觉';
    const pal = !this.pet.hamster && random() < 0.6 && this.sleeper();
    // 正在阁楼上的，多半就地在格子布上睡，不特意爬下去找窝
    if (this.home.plan.loft(this.lv) && random() < 0.8) { if (pal && pal.lv === this.lv && (yield* this.snuggle(pal))) return; this.tidy(); yield* this.stroll(); if (!(yield* this.offWay())) return yield* this.idle(); return yield* this.nap(range(22, 60)); }
    // 大鼠喜欢挤着睡：优先选已经有同伴的窝
    const slots = this.find('sleep').sort((a, b) => this.cosy(b) - this.cosy(a));
    if (slots.length && random() < (pal ? 0.55 : 0.94) && (yield* this.enter(slots[0]))) { /* 进窝了 */ } else if (pal && (yield* this.snuggle(pal))) return; else { this.release(); this.tidy(); yield* this.stroll(); if (!(yield* this.offWay())) return yield* this.idle(); }
    yield* this.nap(range(22, 60));
  },
  cosy({ s, f }) { return random() + this.bedLike(f) + (this.home.lvs > 1 ? (this.home.night && f.lv && f.lv !== this.home.plan.wing ? 1.2 + 0.4 * (f.lv - 1) : 0) - ((f.lv || 0) === this.lv ? 0 : this.home.night && this.home.mayGo(this, f.lv || 0) ? 0.35 : 0.9) : 0) + (this.pet.hamster ? (s.inside ? 2 : 0) : s.taken.filter(Boolean).length * 1.4); },
  *nap(t, pose) {
    const w = this.inside?.s.ways?.[this.inside.i];
    const how = pose || this.restPose(); this.status = { sidle: '侧躺着睡着了', splatted: '摊成一张饼睡着了', tucked: this.pet.hamster ? '团成一个球睡着了' : '鼻子埋在尾巴里睡着了' }[pose ? '' : how] || '睡着了';
    if (!pose && how === 'sidle') yield* this.tipOver(this.lying, how); else if (!pose && how !== 'splatted') { this.rig.setPose(how || 'curl', 2); if (!w?.curl) this.rig.mirror = random() < 0.5 ? 1 : -1; this.bendTo = this.rig.mirror * 2.9; } else this.rig.setPose(how, 2.4);
    this.rig.soft.settle(); this.nudged = false; this.tell('sleep'); let told = false;
    for (let q = 0; (q < t || this.need.energy < 0.7 || this.fond) && !this.nudged;) { const dt = yield; q += dt; if (q > 120 && !this.fond) break; if (this.stir) { this.stir = false; yield* this.turnOver(how || undefined); } if (!told && q > 4) told = this.huddled(); }
    this.status = '刚睡醒'; if (this.rollTo) yield* this.getUp(1); this.rig.setPose('crouch', 2); this.woke = this.home.time; this.tell('wake'); this.home.woken(this); this.afterNap();
    if (!w?.curl) this.bendTo = 0;
    yield* this.wait(0.5); if (random() < 0.6) yield* this.yawn(); else yield* this.wait(0.4); if (!this.inside) yield* this.stretch(); else yield* this.wait(0.7);
  },
  // 听见动静又懒得起：抖抖耳朵、睁一下眼；睡在地上的翻个身，换一边蜷
  *turnOver(pose = 'curl') {
    this.twitch = 0.9; this.shutTo = 0.5; yield* this.wait(0.7); this.shutTo = undefined;
    const pals = this.pal || this.home.pets.some((o) => o.pal === this);
    if (this.inside || pals || !this.bendTo) { const y = this.bendTo; if (y) this.bendTo = y * 0.86; this.rig.setPose(pose, 2); yield* this.wait(0.8, (t) => { this.action.paw2 = sin(min(1, t / 0.8) * PI); this.action.sink = -0.8 * sin(min(1, t / 0.8) * PI); }); if (y) this.bendTo = y; return; }
    const s = -this.rig.mirror; this.unbend = 1.9; this.bendTo = 0.001; yield* this.wait(0.9, (t) => { this.action.sink = -sin(min(1, t / 0.9) * PI); });
    this.rig.mirror = s; this.rig.setPose(pose, 1.8); this.bendTo = s * 2.9; yield* this.wait(1.6); this.unbend = 0;
  },
  // 从头到尾抖一遍毛
  *shakeOff(T = 0.8) { yield* this.wait(T, (t) => { const e = min(1, t * 7) * min(1, (T - t) * 5); this.action.shake = max(0, e); this.action.sink = 0.6 * e; this.shutTo = 0.6; }); this.shutTo = undefined; },
  // 被抱回来放下：先落地，再愣一下
  *setDown() { this.status = '刚回到窝里'; this.busy = true; this.rig.setPose('stand', 8); yield* this.wait(0.5, (t) => { const e = max(0, 1 - t / 0.46); this.c.y = this.y0 + 0.55 * e * e; this.action.air = 0.8 * min(1, e * 2); }); this.c.y = this.y0; this.action.air = 0; this.busy = false; this.rig.setPose('crouch', 9); yield* this.wait(0.25); yield* this.startled(); },
  // 刚被你抱着摸过：放回最前面，抖抖毛，看看你，再接着高兴一会儿
  *homecoming(sec, told) {
    const e = this.home.eye(); this.status = '刚回到窝里'; this.rig.setPose('crouch', 7); yield* this.wait(0.45);
    this.status = '抖了抖毛'; told?.(); this.rig.setPose('stand', 8); yield* this.shakeOff(1.05);
    this.status = '回头看你'; this.lookAt = e; this.rig.setPose('sniff', 5); if (this.bond >= 1) this.say('squeak', 0.35); yield* this.wait(1.3);
    if (this.bond >= 3 && this.home.giftFor?.(this.index)) { this.lookAt = null; return yield* this.gift(); }
    if (sec < 6) { this.rig.setPose('rear', 5); yield* this.wait(1.8); this.rig.setPose('stand', 6); yield* this.wait(0.3); return; }
    if (sec > 18 || (this.pet.likes.play || 0) < 0.9) { // 摸舒服了：就地摊开，眯着眼磨牙
      this.lookAt = null; this.status = '摸舒服了，摊在那儿磨牙'; this.rig.setPose('petted', 3); yield* this.wait(0.7); this.rig.setPose('flop', 1.8);
      yield* this.wait(min(12, 5 + sec * 0.15), (t) => { const b = t % 3.4 < 1; this.action.boggle = b && t > 0.8 && !this.pet.hamster; this.shutTo = this.action.boggle ? 0.45 : 0.75; this.action.sink = 0.4; });
      this.shutTo = undefined; yield* this.stretch();
    } else { this.lookAt = null; this.status = '高兴得蹦起来'; yield* this.popHere(); yield* this.popHere(); }
    this.status = '把被你摸乱的毛舔顺'; this.rig.setPose('groom', 5); yield* this.wait(range(3, 5), (t) => { this.rig.lookPitch += 0.01 * sin(t * 9); });
    this.rig.mirror = random() < 0.5 ? 1 : -1; this.rig.setPose('flank', 3.5); yield* this.wait(2.4, (t) => { this.rig.lookPitch += 0.02 * sin(t * 15); }); this.rig.setPose('stand', 6); yield* this.wait(0.3);
  },
  *hammock() {
    const all = this.find('hammock'); if (!all.length) return yield* this.loaf();
    const s = all.sort((a, b) => this.home.pets.filter((p) => p.slot?.f === b.f).length - this.home.pets.filter((p) => p.slot?.f === a.f).length + random() - 0.5)[0];
    this.status = '爬上吊床'; if (!(yield* this.enter(s, 1.4))) return;
    this.status = '在吊床上摊着'; const T = range(14, 36);
    const mate = () => this.home.pets.some((o) => o !== this && o.lies(s.f)); if (random() < 0.6 && !mate()) { this.rig.setPose('flop', 2.2); this.bendTo = this.bend * 0.62; } else this.rig.setPose('curl', 2);
    this.nudged = false; let q = 0; while ((q < T || this.fond) && !this.nudged) { q += yield; if (this.stir) { this.stir = false; if (this.asleep) yield* this.turnOver(); } if (mate()) { this.bendTo = 2.9 * s.s.ways[0].curl; if (this.rig.goalName === 'flop') this.rig.setPose('curl', 2); } }
    this.bendTo = 2.6 * (s.s.ways[0].curl); this.rig.setPose('crouch', 3); yield* this.wait(0.6); this.tell('hammock', { item: 'hammock' });
  },
  *eat() {
    const s = pick(this.find('eat')); if (!s) return yield* this.idle();
    this.status = '去吃饭'; if (!(yield* this.enter(s, 1.6))) return;
    if (this.home.care.food < 0.04) { this.status = '看着空碗发呆'; this.reach(s); this.rig.setPose('sniff', 5); yield* this.wait(2.2); this.action.mouth = null; this.lookAt = this.home.eye(); yield* this.wait(1.5); this.need.food = 0.35; this.tell('hungry', { item: 'bowl' }); return; }
    for (let n = 2 + Math.floor(random() * 2); n--;) {
      // 低头在碗里挑一颗，前爪搭着碗沿；挑好了坐起来捧着吃
      while (this.home.pouring) { this.status = '等着开饭'; this.rig.setPose('sniff', 5); yield; } // 粮还在往下倒
      this.status = '在吃饭'; this.action.sniff = 1; yield* this.dip(s, feedReach(s.f, s.s.reach) * this.home.unit); yield* this.wait(range(1.1, 1.8), (t) => { if (this.reachAt) { this.action.mouth.y = this.reachAt.y + 0.02 * sin(t * 7); } });
      this.home.use('food', 0.012 * this.k); this.action.sniff = undefined; yield* this.sitBack();
      this.hold(treatMesh('corn', 0.8 * this.k)); this.rig.setPose('sit', 6); this.say('gnaw', 0.55); const m = this.prop, s0 = m.scale.clone(), T = range(2.6, 4.2);
      yield* this.wait(T, (t) => m.scale.copy(s0).multiplyScalar(max(0.25, 1 - t / T))); this.drop();
      this.need.food = min(1, this.need.food + 0.28);
    }
    this.messy = s.f; this.tell('eat', { item: 'bowl' });
  },
  // 站到跟前，嘴凑上去，前爪搭好
  reach({ f, s }, ext) {
    this.jam = 0;
    const u = this.home.unit, b = this.home.yOf(f.lv), p = toWorld(f, u, s.reach[0], s.reach[2]); this.reachAt = { x: p.x, y: b + s.reach[1] * u + (ext || 0), z: p.z };
    this.action.mouth = { ...this.reachAt }; this.reachOut = true;
    if (s.paws) { const q = toWorld(f, u, s.paws[0], s.paws[2]), a = f.a + s.seats[0][3], w = 0.15 * this.k; this.rest2 = [-1, 1].map((d) => ({ x: q.x + cos(a) * w * d, y: b + s.paws[1] * u, z: q.z - sin(a) * w * d })); this.leanOn = true; }
    this.paws(null, null);
  },
  // 头先抬过碗沿、嘴真的够到了，再低下去。旁边挤着够不到的，到点也算
  *dip(s, ext) {
    this.rig.setPose('sniff', 6); this.reach(s, ext); const m = this.action.mouth, near = () => { const p = this.rig.mouthPoint(); return hypot(p.x - m.x, p.z - m.z) < (this.planted ? 0.05 : 0.14) * this.home.unit; };
    for (let t = 0; t < 1.8 && !near();) {
      const dt = yield; t += dt; if (!(this.jam > 0) || this.planted) continue;
      // 肩膀宽，胸口先抵住了碗：不硬挤，改挑靠自己这边的，最近到碗沿里侧
      const p = this.rig.mouthPoint(), l = hypot(p.x - m.x, p.z - m.z) || 1, d = min(l, 0.9 * dt), x = m.x + ((p.x - m.x) / l) * d, z = m.z + ((p.z - m.z) / l) * d;
      if (hypot(x - s.f.x, z - s.f.z) < 0.42 * this.home.unit) { m.x = x; m.z = z; }
    }
    this.rig.setPose('bowl', 3.5);
  },
  *sitBack() {
    if (this.leanOn && this.action.paw) { const p = this.rest2, i = random() < 0.5 ? 0 : 1; this.leanOn = false; this.paws(i ? p[0] : null, i ? null : p[1]); yield* this.wait(0.13); } // 两只爪一先一后收回来
    this.jam = 0; const over = this.slot?.s.rim && this.action.mouth; if (over) { over.y += 0.24 * this.home.unit; this.rig.setPose('crouch', 7); yield* this.wait(0.3); }
    this.action.over = 0; if (!over) this.action.mouth = null; this.action.paw = null; this.leanOn = false; this.reachOut = false; this.backing = true;
    // 先看好要退多远，脑袋才整个离开碗，一口气退过去；剩下的零头由 graze 慢慢让
    const f = this.slot?.f, d = this.backOff(f), sx = sin(this.h), sz = cos(this.h), T = 0.3 + 0.5 * max(0, d / this.k - 0.22); let e0 = 0;
    yield* this.wait(T, (t) => { const e = ease(min(1, t / T)); this.c.x -= sx * d * (e - e0); this.c.z -= sz * d * (e - e0); e0 = e; });
    this.action.mouth = null; this.backing = this.planted = false; if (f) this.graze = { f, max: 9 };
  },
  // 往后退多远，脑袋才不压着面前这件；后面有东西顶着就退到那儿为止
  backOff(f) {
    const nav = this.nav, k = this.k, sx = sin(this.h), sz = cos(this.h); let to = 0.22 * k; if (!f) return to;
    for (let d = to; d < 0.62 * k; d += 0.02 * k) {
      let on = 0, hit = 0;
      for (const b of this.circles()) { const x = b.x - sx * d, z = b.z - sz * d, p = nav.push(x, z, b.r, f), q = nav.push(x, z, b.r); hit = max(hit, hypot(...p)); on = max(on, hypot(q[0] - p[0], q[1] - p[1])); }
      if (hit > 0.02) break; to = d; if (on < 0.01) break;
    }
    return to;
  },
  *drink() {
    let s = this.find('drink')[0];
    if (!s) { if (!(yield* this.queueUp('drink'))) return yield* this.explore(); s = this.find('drink')[0]; if (!s) return; }
    this.status = '去喝水'; if (!(yield* this.enter(s, 1.4))) return;
    this.reach(s); this.rig.setPose((this.action.mouth.y - this.y0) / this.k > (this.pet.hamster ? 0.52 : 0.7) ? 'perch' : 'drink', 5); /* 个子小的趴着够不着壶嘴：坐到后腿上，前爪收在胸口 */
    if (this.home.care.water < 0.04) { this.status = '水壶空了，舔了两下'; yield* this.wait(1.8); this.action.mouth = null; this.lookAt = this.home.eye(); this.rig.setPose('sniff', 5); yield* this.wait(1.5); this.need.water = 0.35; return; }
    this.status = '在喝水'; yield* this.wait(0.6); this.say('lap', 0.5);
    yield* this.wait(range(3, 5.5), (t) => { this.rig.lookPitch += 0.01 * sin(t * 38); }); this.home.use('water', 0.015 * this.k); this.need.water = 1; this.tell('drink', { item: 'bottle' });
    yield* this.sitBack(); if (random() < 0.4) { this.rig.setPose('groom', 6); yield* this.wait(1.4); }
  },
  *wheel() {
    const s = this.find('wheel')[0]; if (!s) return yield* this.explore();
    this.status = '去跑轮'; if (!(yield* this.enter(s, 1.7))) return;
    const u = this.home.unit, w = (this.wheeling = { R: s.s.wheel, spin: s.f.group.userData.spin });
    const R = w.R * u, ox = this.c.x, oy = this.c.y + R, oz = this.c.z, hx = sin(this.h), hz = cos(this.h);
    // 脚踩在轮子里面：落点贴着弧面，着地后跟着轮子往后走
    const surface = (this.action.surface = (x, z) => { const d = clamp((x - ox) * hx + (z - oz) * hz, -R * 0.95, R * 0.95); return oy - Math.sqrt(R * R - d * d); });
    this.action.belt = (p, dt) => { const d = (this.speed * dt) / 1; const a = Math.asin(clamp(((p.x - ox) * hx + (p.z - oz) * hz) / R, -0.95, 0.95)) - d / R, q = sin(a) * R, side = (p.x - ox) * hz - (p.z - oz) * hx; p.x = ox + hx * q + hz * side; p.z = oz + hz * q - hx * side; p.y = surface(p.x, p.z); };
    this.status = '在跑轮上飞奔'; this.mode = 'wheel'; this.perched = true; this.shift();
    const top = range(2.2, 3.4) * this.k, T = this.stint || range(8, 22); this.say('wheel', 0.7); this.rig.setPose('stand', 6);
    yield* this.wait(T, (t, dt) => { const v = t > T - 1.6 ? 0.35 : top * (this.gusty ? this.gust(t) : 0.8 + 0.2 * sin(t * 0.9)); this.speed += (v - this.speed) * min(1, dt * 1.8); });
    this.home.hush(this); this.need.fun = 1; this.tell('wheel', { item: 'wheel', sec: Math.round(T) });
    yield* this.wait(0.7, (t, dt) => { this.speed = max(0, this.speed - 0.9 * this.k * dt); }); this.halt(); // 轮子停稳了才下来
  },
  *tunnel() {
    const all = this.find('tunnel'); if (!all.length) return yield* this.explore();
    const q = pick(all); this.status = '钻隧道';
    // 两头都能进，挑近的
    const u = this.home.unit, a = toWorld(q.f, u, ...q.s.from), b = toWorld(q.f, u, ...q.s.to), flip = hypot(b.x - this.c.x, b.z - this.c.z) < hypot(a.x - this.c.x, a.z - this.c.z);
    const rail = flip ? [...q.s.rail].reverse() : q.s.rail; q.s.taken[0] = this; this.slot = q;
    const lv = q.f.lv || 0, from = this.standFor(this.path(q.f, rail), flip ? b : a, this.home.navs[lv]), to = flip ? a : b;
    if (this.home.pets.some((o) => o !== this && o.asleep && o.stands(lv) && o.circles().some((c) => hypot(c.x - to.x, c.z - to.z) < c.r + this.r))) { this.release(); return yield* this.explore(); } // 那头正睡着一只，不从它身上钻出去
    const pal = random() < 0.65 && lv === this.lv ? this.waiter(to) : null; // 有同伴在附近就绕到另一头等着
    if (yield* this.goTo(from.x, from.z, { speed: 1.5, lv })) {
      const door = flip ? b : a, dx = to.x - door.x, dz = to.z - door.z, l = hypot(dx, dz), pts = [...this.path(q.f, rail), { x: to.x, y: this.y0, z: to.z }];
      this.guest = pal; if (!(yield* this.line(pts))) { this.guest = null; this.release(); return; } this.busy = true;
      yield* this.run(pts.slice(0, 3), 1.6 * this.k, { yieldTo: false });
      // 出口探头，外面有人等着就先碰碰鼻子
      const waiting = pal && pal.guest === this && hypot(pal.c.x - to.x, pal.c.z - to.z) < 2.2;
      if (waiting || random() < 0.45) { this.status = '从隧道里探头'; this.rig.setPose('sniff', 5); this.action.sniff = 1; if (waiting) { this.lookAt = pal.shown[4]; pal.lookAt = this.shown[4]; } yield* this.wait(waiting ? 1.4 : range(1.2, 3)); this.action.sniff = undefined; this.lookAt = null; }
      // 一直走到屁股也出了洞，再往空的那边拐
      yield* this.run([pts[3], ...this.clearOut(q.f, pts[3], pts[2])], 1.4 * this.k, { yieldTo: false });
      this.c.y = this.y0; this.busy = false; this.shed = q.f; this.tell('tunnel', { item: 'tunnel', ...(waiting ? { with: [pal.index] } : {}) });
      this.release();
      if (waiting && pal.guest === this) { pal.guest = null; this.guest = null; if (pal.free) yield* this.greetWith(pal); }
    }
    this.guest = null; this.release();
  },
  *use(act, going, doing, pose, T, each, speed) {
    const s = pick(this.find(act)); if (!s) return yield* this.explore();
    this.status = s.s.going || going; if (!(yield* this.enter(s, speed))) return false;
    this.status = s.s.doing || doing; this.rig.setPose(s.s.pose || pose, 5); if (s.s.reach) this.reach(s); yield* this.wait(range(...T), each); this.need.fun = min(1, this.need.fun + 0.4); this.usedSpot = s; return true;
  },
  *lookout() {
    if (!(yield* this.use('lookout', '爬上瞭望台', '在高处看风景', 'sniff', [3, 6], (t) => { this.rig.lookYaw += 0.012 * sin(t * 1.3); }))) return;
    yield* this.standUp(2); this.rig.setPose('groom', 5); yield* this.wait(range(2, 6)); this.tell('lookout', { item: 'shelf' });
  },
  *hide() {
    if (!(yield* this.use('hide', '找地方躲一躲', '躲在里面往外看', 'crouch', [4, 8]))) return;
    if (this.usedSpot.f.key === 'box' && random() < 0.7) { this.status = '在箱子里啃纸边'; this.say('gnaw', 0.45); yield* this.wait(range(1.6, 2.6), (t) => { this.rig.lookPitch += 0.014 * sin(t * 24); }); }
    this.tell('hide', { item: this.usedSpot.f.key });
  },
  *dig() { const fl = this.fling(0x7a5537); if (yield* this.use('dig', '跳进挖挖盆', '在挖土', 'dig', [5, 11], (t, dt) => { if (t < 0.04) this.say('dig', 0.8); fl(t, dt); this.bendTo = 0.6 * sin(t * 0.8); }, 1.6)) { this.bendTo = 0; this.rig.setPose('stand', 6); yield* this.wait(0.4); this.tell('dig', { item: 'dig' }); } },
  *bath() {
    const fl = this.fling(0xf3e6c8); if (!(yield* this.use('bath', '去洗沙浴', '在沙子里打滚', 'dig', [1.2, 2], (t, dt) => fl(t, dt)))) return;
    for (let n = this.rolls || 2, d = random() < 0.5 ? 1 : -1; n--; d = -d) {
      this.rig.setPose('bath', 8); this.say('dig', 0.5); this.action.kick = 1; yield* this.wait(0.25);
      this.rollTo = PI * d; yield* this.wait(1.3, (t, dt) => { fl(t, dt); this.rollTo = (PI + 0.35 * sin(t * 6)) * d; }); // 肚皮朝天蹭两下
      this.rollTo = PI * 2 * d; yield* this.wait(0.7, (t, dt) => fl(t, dt)); this.rig.roll -= PI * 2 * d; this.rollTo = 0; this.action.kick = 0; yield* this.wait(0.35);
    }
    this.rig.setPose('groom', 5); yield* this.wait(3); this.rig.setPose('stand', 6); yield* this.wait(0.3); yield* this.shakeOff(); this.tell('bath', { item: 'sand' });
  },
  *chew() { if (yield* this.use('chew', '去磨牙', '在啃树枝磨牙', 'bowl', [5, 10], (t, dt) => { if (t < dt * 1.5) this.say('gnaw', 0.6); this.rig.lookPitch += 0.014 * sin(t * 24); if (this.action.mouth) this.action.mouth.x = this.reachAt.x + 0.05 * sin(t * 0.9); })) { yield* this.sitBack(); this.tell('chew', { item: 'chew' }); } },
  *nibble() {
    const s = pick(this.find('nibble')); if (!s) return yield* this.explore(); this.status = '闻到谷穗香'; if (!(yield* this.enter(s))) return;
    this.status = '站着够谷穗'; yield* this.pluck(s, range(2.4, 4)); this.need.fun = min(1, this.need.fun + 0.4); this.usedSpot = s;
    yield* this.sitBack(); this.hold(treatMesh('seed', 0.8 * this.k)); this.rig.setPose('sit', 6); this.say('gnaw', 0.5); yield* this.wait(3); this.need.food = min(1, this.need.food + 0.1); this.drop(); this.tell('eat', { item: 'millet' });
  },
  *cool() { if (yield* this.use('cool', '去石板上凉快', '贴着石板凉快', 'flop', [8, 20])) this.tell('cool', { item: 'stone' }); },
  *fish() {
    const s = pick(this.find('fish')); if (!s) return yield* this.explore();
    this.status = '去捞豌豆'; if (!(yield* this.enter(s))) return;
    // 前半身撑起来，胸口探过盆沿，两只前爪搭在沿上，再轮着伸进水里捞。离盆多远这会儿自己管（busy：家具不来推）
    const { f } = s, { home, rig, k } = this, u = home.unit, b = home.yOf(f.lv), h = atan2(f.x - this.c.x, f.z - this.c.z), nx = sin(h), nz = cos(h), T = 0.9 * 2 * Math.round(range(1.6, 2.4)), a = this.action, tiny = k < 0.85 * u; let n = 0, got = 0;
    const to = (r, side, y) => ({ x: f.x - nx * r * u + nz * side * k, y: b + y * u, z: f.z - nz * r * u - nx * side * k }), dir = new Vector3(nx, -0.35, nz).normalize(), up = new Vector3(nx * 0.35, 1, nz * 0.35).normalize();
    const lean = (dt, r) => { const j = rig.joint[3], g = (f.x - j.x) * nx + (f.z - j.z) * nz - r * u, v = g > 0 && (j.y < b + 0.345 * u + 0.24 * k || rig.mouthPoint().y < b + 0.4 * u) && g < 0.6 * u ? 0 : clamp(g * 6, -1.1 * k, 1.1 * k) * dt; /* 下巴、胸口没抬过盆沿就先别往里探 */ this.c.x += nx * v; this.c.z += nz * v; this.h += clamp(wrap(h - this.h), -2 * dt, 2 * dt); return abs(g); };
    const paw = (e, w, t) => { const p = to(0.97 - 0.2 * w * min(1, k / u), e * (0.14 + 0.02 * w) + 0.03 * w * sin(t * 11), 0.345 - 0.12 * w + 0.13 * sin(PI * w) + 0.025 * w * sin(t * 8)); p.dir = dir; p.up = up; p.over = w < 0.1; return p; };
    this.busy = true; this.status = '伸爪捞豌豆'; rig.setPose(tiny ? 'press' : 'herb', 6); let on = false;
    for (let t = 0; t < 2.4 && !on;) { const dt = yield; t += dt; const g = lean(dt, 1); if (g < 0.12 * u && !on && !a.paw) { rig.setPose(tiny ? 'fishUp' : 'fish', 5); this.lookAt = to(0.6, 0, 0.24); } a.paw = g < 0.12 * u ? [paw(-1, 0, 0), t > 0.45 ? paw(1, 0, 0) : null] : null; on = g < 0.07 * u && t > 0.7; }
    if (on) yield* this.wait(T, (t, dt) => {
      lean(dt, 1); const i = Math.floor(t / 0.9), q = (t / 0.9 - i) * 0.9, w = ease(clamp(min(q / 0.2, (0.9 - q) / 0.2), 0, 1)), e = i % 2 ? 1 : -1;
      a.paw = [-1, 1].map((d) => paw(d, d === e ? w : 0, t)); if (w > 0.8 && n === i) { n++; const p = to(0.77, e * 0.16, 0.26); home.dust(p.x, p.y, p.z, 0, 0, 0xdff3f4, 0.5); if (!got++) this.say('lap', 0.4); }
    });
    // 爪子一先一后收回来，身子退到盆外头再放下去
    if (on) { a.paw = [paw(-1, 0, 0), null]; yield* this.wait(0.12, (t, dt) => lean(dt, 1)); } a.paw = null; this.lookAt = null; rig.setPose(tiny ? 'press' : 'herb', 6); for (let t = 0; t < 0.8;) { const dt = yield; t += dt; if (lean(dt, 1.36) < 0.03 * u) break; } this.busy = false; this.need.fun = min(1, this.need.fun + 0.4); this.usedSpot = s; if (!on) return void (yield* this.sitBack());
    this.say('lap', 0.5); this.lookAt = null; yield* this.sitBack(); this.hold(treatMesh('pea', 1)); this.status = '捞到一颗豌豆'; this.rig.setPose('sit', 6); const m = this.prop, s0 = m.scale.clone(); yield* this.wait(3.6, (t) => m.scale.copy(s0).multiplyScalar(max(0.25, 1 - t / 3.6))); this.drop(); this.need.food = min(1, this.need.food + 0.1); this.tell('peas', { item: 'peas' });
  },
  *paper() { // 叼纸条回去铺窝
    const free = this.home.papers.filter((q) => !q.by), near = free.filter((q) => q.lv === this.lv), p = pick(near.length ? near : free); if (!p) return;
    p.by = this; this.status = '发现了纸巾';
    try {
      const ok = yield* this.goTo(p.x, p.z, { speed: 1.6, near: 0.95 * this.k, lv: p.lv });
      if (!ok || !this.home.papers.includes(p)) return;
      yield* this.faceTo(p); this.rig.setPose('bowl', 8); this.action.mouth = { x: p.x, y: this.y0 + 0.09, z: p.z }; this.reachOut = true; yield* this.wait(0.7); this.action.mouth = null; this.reachOut = false;
    } finally { p.by = null; }
    if (!this.home.papers.includes(p)) return;
    this.say('rustle', 0.6); this.home.takePaper(p); this.holdStrip(true); this.status = '叼着纸巾回窝';
    const s = this.home.traces.where(this) || this.find('sleep')[0], ok = s && (yield* this.enter(s, 1.5)); this.drop();
    if (ok) { this.home.addNest(s.f); this.status = '在铺窝'; this.rig.setPose('dig', 5); this.say('rustle', 0.8); yield* this.wait(range(2, 4)); this.tell('nest', { item: s.f.key }); } else { const m = this.rig.mouthPoint(); this.home.dropPaper(m.x, m.z, this.lv); }
  },
  *treat() {
    const off = (q) => hypot(q.x - this.c.x, q.z - this.c.z) + 14 * abs(q.lv - this.lv), t = this.home.treats.filter((q) => !q.by).sort((a, b) => off(a) - off(b))[0]; if (!t) return;
    t.by = this; this.status = '闻到好吃的';
    try {
      if (!(yield* this.goTo(t.x, t.z, { speed: 2.4, near: 0.95 * this.k, lv: t.lv, until: () => !this.home.treats.includes(t) }))) return;
      if (!this.home.treats.includes(t)) return;
      yield* this.faceTo(t); if (this.nature.react.taste === 'check') yield* this.sniffAt(t, 0.7); this.rig.setPose('bowl', 9); this.action.sniff = 1; t.bite = this; this.reachOut = true;
      const c = t.mesh.position; for (let q = 0; q < 1.4;) { this.action.mouth = { x: c.x, y: c.y + 0.3 * t.r, z: c.z }; q += yield; if (depth(this.rig, c.x, c.y, c.z) > -0.75 * t.r) break; } // 嘴一挨着就衔起来
    } finally { t.by = t.bite = null; this.action.mouth = null; this.reachOut = false; this.action.sniff = undefined; }
    if (!this.home.takeTreat(t)) return;
    yield* this.enjoy(t.kind, false, placeOf(t.mesh));
  },
  // 拿到零食以后：仓鼠塞颊囊，大鼠叼着跑到一边啃，多半会有人来抢
  *enjoy(kind, mine, from) { // from：刚才躺在哪儿、叼在别人嘴里的哪儿，从那儿起
    const T = TREATS[kind] || TREATS.seed, m = treatMesh(kind, 1), size = T.s[2]; m.userData.treat = kind; this.need.fun = 1;
    if (this.pet.hamster) {
      this.status = '往嘴里塞' + T.name; this.hold(m, false, size); const up = this.lifted(from); this.rig.setPose('sit', 9); yield* this.wait(0.26, up); const s0 = m.scale.clone(), p0 = m.position.clone();
      yield* this.wait(1.4, (t) => { const e = ease(min(1, t / 1.3)); m.scale.copy(s0).multiplyScalar(1 - 0.85 * e); m.position.z = p0.z - 0.04 * e; }); this.drop();
      this.pack(letterOf(kind)); this.need.food = min(1, this.need.food + 0.25); this.tell('treat', { food: kind }); this.rig.setPose('groom', 6); yield* this.wait(1); return;
    }
    this.hold(m, true, size); this.status = '叼着' + T.name + '跑开'; yield* this.wait(0.2, this.lifted(from, 0.18)); if (!this.prop) return;
    if (!mine && this.mayHide(kind) && (yield* this.tuck(kind))) return; if (!this.prop) return;
    const thief = mine ? null : this.thief(); if (thief) { thief.interrupt(thief.snatch(this), 'steal'); }
    this.mark('snatch'); const shy = this.nature.signs.includes('corner'), p = (shy && this.backNook()) || this.spot(); if (p && this.home.pets.length > 1) yield* this.goTo(p.x, p.z, { speed: 2.2, tries: 3 });
    if (!this.prop) return; if (p?.q) { yield* this.faceTo(p.q); if (!this.prop) return; this.mark('corner'); }
    this.status = '抱着' + T.name + '啃'; this.hold(m, false, size); m.scale.set(...T.s).divideScalar(this.k); this.rig.setPose('sit', 7); this.say('gnaw', 0.7);
    // 边啃边防着来抢的：谁凑近了就慢慢把背转给它
    const s0 = m.scale.clone(); yield* this.wait(T.time, (q, dt) => {
      m.scale.copy(s0).multiplyScalar(max(0.15, 1 - q / T.time)); const o = this.dodge; if (!o) return;
      const d = hypot(o.c.x - this.c.x, o.c.z - this.c.z), a = wrap(atan2(o.c.x - this.c.x, o.c.z - this.c.z) - this.h); if (d > 2.2 * this.k || o.doing !== 'steal') { this.action.earTo = null; return; }
      this.rig.tilt += (clamp(a, -1, 1) * 0.12 - this.rig.tilt) * min(1, dt * 4); if (abs(a) < 2.1) this.h -= (a < 0 ? -1 : 1) * min(1.25 * dt, 2.1 - abs(a));
    }); this.dodge = null; this.rig.tilt = 0;
    this.need.food = min(1, this.need.food + 0.25); this.drop(); this.tell('treat', { food: kind }); this.rig.setPose('groom', 6); yield* this.wait(this.nature.react.taste === 'neat' ? 3.2 : 1.2);
  },
  // 走到最前面看看你；碗空了就来找你要
  *visit() {
    const e = this.home.eye(), care = this.home.care, p = this.home.frontSpot(this); if (!p) return yield* this.explore();
    const say = care.food < 0.05 ? '碗空了，来找你要' : care.water < 0.05 ? '水喝完了，来看看你' : null; if (!this.lv && random() < (say ? 0.8 : 0.6)) { this.status = say || '跑到前面来看你'; if (yield* this.boardUp({ status: say || undefined, going: this.status })) return; }
    this.status = care.food < 0.05 ? '碗空了，来找你要' : care.water < 0.05 ? '水喝完了，来看看你' : '跑到前面来看你'; yield* this.goTo(p.x, p.z, { speed: 1.7 }); yield* this.faceTo(e); this.lookAt = e; this.tell('beg'); yield* this.standUp(range(2, 3.5));
  },
  *gift() { // 叼来一样小东西放在你面前
    const g = this.home.pickGift?.(this.index); if (g === null) return yield* this.visit();
    this.home.giftAt = this.home.time; const p = this.home.frontSpot(this); if (!p) return yield* this.explore();
    this.hold(this.home.trinket(g), true, 0.05); this.status = '叼着个小东西来找你'; const ok = yield* this.goTo(p.x, p.z, { speed: 1.4 }); if (!this.prop) return;
    if (ok) { yield* this.faceTo(this.home.eye()); this.rig.setPose('bowl', 6); const n = this.nose, q = { x: this.c.x + sin(this.h) * n, y: this.y0 + 0.1, z: this.c.z + cos(this.h) * n }; this.action.mouth = q; yield* this.wait(0.7); const mesh = this.prop, m = placeOf(mesh); this.drop(); this.home.show(mesh, m.x, m.z, this.k, this.lv, m.y); this.action.mouth = null; this.tell('gift', { gift: g }); this.lookAt = this.home.eye(); this.status = '把小东西放下，看着你'; this.rig.setPose('sniff', 5); yield* this.wait(3); } else this.drop();
  },
  // 有动静：先竖起耳朵转过去，胆大的站起来看
  *attend(at, wait) { yield* this.wait(wait); if (yield* this.heed(at)) return; if (this.lv && random() < 0.6 && (yield* this.peer({ at: { x: at.x, y: 0.8, z: at.z }, T: range(2, 3.5), status: '听见动静，扒着栏杆看' }))) return; this.status = '抬头听动静'; this.hear(at.x, at.z, 0.9, 0, 2.6); this.rig.setPose(random() < 0.45 ? 'rear' : 'sniff', 7); this.action.sniff = 0.1; yield* this.wait(range(1.6, 2.4)); this.action.sniff = 1; yield* this.wait(range(0.4, 1.2)); this.rig.setPose('stand', 6); yield* this.wait(0.3); },
  *startled() { this.status = '愣了一下'; this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(1.2); },

  // —— 和人互动 ——
  *come(x, z, lv, quiet) { // quiet：自己听见动静跑来的，不是叫来的
    if (this.lv) { // 在楼上的先扒着栏杆看看你，最想你的再跑下来
      const down = lv < this.lv; if (!down) this.say('squeak', 0.4); if ((yield* this.peer({ at: this.home.eye(), T: down ? 1 : range(4, 6.5), status: quiet ? '听见你回来，扒着栏杆看你' : '听见你叫它，扒着栏杆看你', calm: true })) && !down) return;
    }
    if (!lv && !this.lv && random() < 0.5) { this.status = quiet ? '听见你回来，跑过来了' : '听见你叫它，跑过来了'; if (yield* this.boardUp({ T: 3.2, status: '在看你', going: this.status, speed: quiet ? 3.2 : 2.1, until: (() => { let q = 0; return (t) => { if (!q && t > 0.2) { q = 1; this.say('squeak', 0.5); } }; })() })) { this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.wait(0.8); return; } }
    this.status = quiet ? '听见你回来，跑过来了' : '听见你叫它，跑过来了'; yield* this.goTo(x, z, { speed: quiet ? 3.2 : 2.1, near: 0.3, lv }); const e = this.home.eye(); yield* this.faceTo(e); this.status = '在看你'; this.lookAt = e; this.rig.setPose('rear', 5); this.say('squeak', 0.5); yield* this.wait(3); this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.wait(2); },
  *stroked() { // 被摸：趴低、眯眼、耳朵往后抿，身子往手那边靠；摸够了会咯咯磨牙，眼睛一鼓一鼓。再摸下去就摊开、歪倒，露出半边肚皮；手停了还会来要，见 daily.js
    let t = 0, from = 0, idle = 0, flat = false, side = 0, w = 0; const told = () => { const sec = t - from - idle; if (sec > 0.5) this.tell('petted', { sec: +sec.toFixed(1) }); from = t; }; // 手停下以后等的那一会儿不算
    try {
      do {
        this.status = '被摸得眯起眼睛'; this.rig.setPose('petted', 5); idle = 0; let n = 0;
        while (idle < (side ? 2.6 : 1.1)) { const dt = yield; t += dt; n += dt; idle += dt; if (this.touched) { idle = 0; this.touched = false; } this.shutTo = min(0.75, n * 0.6); this.action.fold = min(0.5, n * 0.4); this.rig.tilt += ((this.leanTo || 0) * 0.2 - this.rig.tilt) * min(1, dt * 4); this.rig.bob = (-0.02 * this.k * min(1, n) + 0.006 * this.k * sin(t * 5)) * (1 - w); if (n > 2.2 && t % 5 < 0.9 && !this.pet.hamster) { this.action.boggle = true; this.shutTo = 0.45; }
          this.action.lean = (this.leanTo || 0) * 0.7 * min(1, n) * (1 - w); this.action.deep = min(1, n * 0.4);
          if (t > 6 && !flat) { flat = true; this.status = '舒服得摊成一张饼'; this.rig.setPose(this.sprawl() ? 'splat' : 'flop', 1.8); }
          if (t > 10.5 && flat && !side && idle < 0.3 && (side = this.bellySide())) { this.status = '歪倒了，露出半边肚皮'; this.rolling = 3; this.rig.setPose('side', 2.2); }
          if (side) { w = min(1, w + dt / 1.4); this.rollTo = side * 1.16 * ease(w); this.action.kick = 0.35 * max(0, sin(t * 0.9)); } }
        told(); if (side) { yield* this.getUp(0.9); side = w = 0; } flat = false; this.shutTo = undefined; this.action.fold = this.action.kick = 0; this.rig.bob = this.rig.tilt = 0;
      } while (yield* this.askMore());
    } finally { told(); }
  },
  // 追逗逗棒：跑到跟前压低身子晃两下，扑出去，两只前爪抱住羽毛扯两下，羽毛再弹走。够不着的（停在家具顶上）就立起来看着
  *toyHunt() {
    const { home, k } = this, T = home.toy; let hit = 0; const away = () => max(0, hypot(T.x - this.c.x, T.z - this.c.z) - this.nose - 0.14);
    for (let t = 0; T.on && t < 40;) {
      this.status = '在追逗逗棒'; this.lookAt = T; if ((T.lv || 0) !== this.lv) { if (!(yield* this.goTo(T.x, T.z, { speed: 2.1, tries: 2, near: 2, lv: T.lv || 0, until: () => !T.on }))) return; continue; }
      const a0 = { x: T.x, z: T.z }, high = T.y - this.y0 > 0.95;
      if (away() < 0.55 * k && !high) {
        yield* this.faceTo(T); this.rig.setPose(T.y - this.y0 > 0.7 ? 'rear' : 'bow', 12); yield* this.wait(0.35, (q) => { this.rig.bob = 0.012 * k * sin(q * 30); }); this.rig.bob = 0; // 压低身子晃两下再扑
        t += 1; if (!T.on) break; if (T.grip) { yield* this.wait(0.3); continue; } // 别的那只正按着：等它松开
        const n = min(0.5 * k, away()), h = atan2(T.x - this.c.x, T.z - this.c.z), x = this.c.x + sin(h) * n, z = this.c.z + cos(h) * n;
        if (n > 0.04 && this.nav.clearance(x, z) > this.r && home.clearOf(this, x, z)) yield* this.hop(x, this.y0, z, this.h + clamp(wrap(h - this.h), -0.5, 0.5), 0.22 * k);
        if (!T.on || away() > 0.45 * k || T.y - this.y0 > 1.1 || abs(wrap(atan2(T.x - this.c.x, T.z - this.c.z) - this.h)) > 1 || !home.catchToy(this)) { yield* this.wait(0.25); continue; } // 扑空了
        hit++; this.rig.setPose('box', 11); const L = [new Vector3(), new Vector3()]; while (T.on && T.grip?.p === this) { home.plumeAt(0, L[0]); home.plumeAt(1, L[1]); this.action.paw = L; yield; } this.action.paw = null; this.rig.setPose('stand', 7); yield* this.wait(0.2);
      } else {
        const near = away() < 0.9 * k; if (near) { yield* this.faceTo(T); this.rig.setPose('rear', 6); yield* this.wait(0.9); t += 0.9; this.rig.setPose('stand', 7); yield; continue; } // 够不着
        yield* this.goTo(T.x, T.z, { speed: 2.3, tries: 1, near: this.nose, until: () => !T.on || away() < 0.3 * k || hypot(T.x - a0.x, T.z - a0.z) > 0.7 }); t += 0.5; yield; }
    }
    this.need.fun = 1; if (hit) this.tell('toy', { hits: hit });
  },
  ...playActs,
};
