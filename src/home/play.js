// 打着玩。一场由开头、中间一到三样、收尾拼成，每回抽得不一样；谁先动手、下手多重、爱用哪几样，看两只的脾气（pets.js 的 likes，sim/nature.js）。
// 照真的来：抢的是后脖子，够到了拿鼻子拱；被抢的躲开、半翻、整个翻过来，再换它抢回去。只是玩：不怕、不疼，打完还是好朋友。
// romp 混进 Critter.prototype；together、beat 那一套在 social.js。一场叫 d：a 牵头，b 陪着，now 正演哪一样，how 演过哪几样，roles 哪样是谁动的手。
import { onSkin } from './body.js';
import { clamp, ease, pick, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, sign, sqrt } = Math;
const dist = (a, b) => hypot(a.c.x - b.c.x, a.c.z - b.c.z), toward = (a, b) => atan2(b.c.x - a.c.x, b.c.z - a.c.z);
// q 在 p 的哪一边：右 1，左 -1
const sideOf = (p, q) => sign(sin(wrap(toward(p, q) - p.h))) || 1;
// p 身上的一点：往前 f，往右 r
const by = (p, f, r) => ({ x: p.c.x + sin(p.h) * f + cos(p.h) * r, z: p.c.z + cos(p.h) * f - sin(p.h) * r });
// 按份量抽一个
const draw = (w) => { let r = random() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) < 0 && w[k]) return k; return null; };
const STALK = { v: 0.62, step: 0.86, pose: 'creep' };

// 中间那几样：need 从正中间量，四周要空出多少；w 两只的脾气凑在一起有多想这么玩（A 动手，B 接招）
export const FORMS = {
  nape: { need: 1.05, w: (a, b) => 1.3 * (a.quick ? 1.4 : 1) * (a.lead ? 1.5 : 1) * (a.lazy ? 0.5 : 1) },
  box: { need: 0.7, w: (a, b) => (a.neat || b.neat ? 1.5 : 1) * (a.lazy || b.lazy ? 0.25 : 1) },
  pin: { need: 1.15, w: (a, b) => 1.1 * (a.lead || a.bold ? 1.7 : 1) * (b.lazy ? 1.8 : 1) * (b.neat ? 0.5 : 1) },
  half: { need: 1.05, w: (a, b) => (b.lazy ? 2.4 : 1) * (b.shy || b.lead ? 1.5 : 1) },
  wrestle: { need: 1.2, w: (a, b) => 1.1 * sqrt(a.zest * b.zest + 0.1) * (a.neat || b.neat ? 0.25 : 1) * (a.lazy || b.lazy ? 0.4 : 1) },
  shove: { need: 1.15, w: (a, b) => (a.bold || b.bold ? 1.8 : 1) * (a.cling || a.greedy ? 1.5 : 1) },
  circle: { need: 1.2, w: (a, b) => 0.9 * (a.quick || b.quick ? 2 : 1) * (a.lazy || b.lazy ? 0.05 : 1) * (a.shy || b.shy ? 0.5 : 1) },
  rump: { need: 1.05, w: (a, b) => 0.8 * (a.greedy ? 2 : 1) * (a.quick || a.shy ? 1.4 : 1) },
  leap: { need: 1.2, w: (a, b) => (a.quick ? 2.4 : a.bold ? 1.8 : 0.8) * (a.lazy || a.shy || a.neat ? 0 : 1) },
  spring: { need: 1.05, w: (a, b) => 0.9 * (a.quick || b.quick ? 1.6 : 1) * (a.lazy || b.lazy ? 0.15 : 1) },
  let: { need: 1.15, w: (a, b) => (a.k < 0.86 * b.k ? 2.6 : 0) },
};

export const romp = {
  // 玩起来是什么脾气。都是从 likes 和性格里看出来的，不另外写一份
  temper() {
    const { pet, nature: n } = this, S = n.signs, near = n.react.near, has = (...k) => k.some((q) => S.includes(q));
    return (this.vim ||= { k: this.k, zest: (pet.likes.play || 1) * sqrt(n.want.play ?? 1), lazy: has('flop'), quick: has('zoom'), bold: near === 'bold' && !has('zoom'), neat: has('primp', 'redo'), shy: near === 'shy' || !!n.sways, lead: has('patrol'), cling: near === 'tag', greedy: has('rush') });
  },
  // 这个点四周空出多少：家具、围栏，还有别的鼠
  openness(x, z, o) { let c = this.nav.clearance(x, z); for (const q of this.home.pets) if (q !== this && q !== o && q.stands(this.lv)) c = min(c, hypot(q.c.x - x, q.c.z - z) - 0.7 * q.k); return c; },
  middleOf(o) { return { x: (this.c.x + o.c.x) / 2, z: (this.c.z + o.c.z) / 2 }; },

  *play() {
    const o = this.nearest(this.mates((q) => q.need.energy > 0.15 && dist(q, this) < 9)); if (!o) return yield* this.popcorn();
    let how = this.opener(o); this.status = '找' + o.pet.name + '玩';
    if (!(yield* this.comeAt(o, how))) { if (['bow', 'charge', 'hops'].includes(how) || !o.freeFor(this)) return; how = 'bow'; this.status = '找' + o.pet.name + '玩'; if (!(yield* this.comeAt(o, how))) return; } // 那一侧站不下，就正面过去
    let end = null; const watchers = [];
    const ok = yield* this.together(o, 'play', function* (o, d) {
      Object.assign(d, { how: [], roles: new Set(), no: new Set(), open: how, now: 'open' }); let done = 0; this.need.energy -= 0.04; o.need.energy -= 0.04;
      try {
        if (how !== 'sneak') { this.status = '和' + o.pet.name + '打闹'; o.status = '和' + this.pet.name + '打闹'; } else { o.status = '忙着洗脸'; o.rig.setPose('groom', 7); }
        const room = yield* this.arena(o, d, how === 'sneak' || how === 'coy' || how === 'poke'); if (!d.on || !(yield* this['open_' + how](o, d))) return false; this.unhand(o); // 打招呼时搭着的爪子先收回来
        this.onlookers(o, d, watchers); let [A, B] = d.turn || [this, o];
        for (let n = this.rounds(o), miss = 0; n > 0 && d.on;) {
          const key = this.nextForm(A, B, d, room); if (!key) break;
          d.now = key; const r = yield* this['form_' + key](A, B, d); if (!d.on) return false; this.unhand(o); if (r) { done++; n--; } else { d.no.add(key); if (++miss > 3) break; continue; } // 这儿施展不开，换一样
          if (d.turn) { [A, B] = d.turn; d.turn = null; } else if (random() < 0.55) [A, B] = [B, A]; // 换它来
        }
        if (!done) return false; this.need.fun = o.need.fun = 1; end = this.ending(o, room); d.now = 'end';
        if (end !== 'chase' && !(yield* this['end_' + end](A, B, d))) return false; d.end = end; if (end === 'chase') d.next = () => o.poised(this); return true;
      } finally { if (done || d.how.length) this.tell('play', { with: [o.index], how: [...d.how, ...d.roles, done && d.end, d.watched && 'watch'].filter(Boolean) }); } // 半路被叫走了，你看见的也算一场
    });
    if (!ok) return; if (end !== 'chase') { this.rig.setPose('stand', 6); return void (end === 'hop' ? yield* this.popAway(o) : yield* this.shakeOff(0.5)); }
    for (let t = 0; !o.free && t < 0.4;) t += yield; if (o.free) yield* this.tagWith(o);
  },
  // 记一笔：这一样真的演到看得出来了。who 动手的那只：牵头的记成 pinMe，陪着的记成 pinIt，日记照着写
  did(d, key, who) { if (!d.how.includes(key)) d.how.push(key); const q = who && key + (who === d.a ? 'Me' : 'It'); if (q) d.roles.add(q); d.cheer = (d.cheer || 0) + 1; const L = (this.home.romps ||= []); if (L[L.length - 1] !== key) { L.push(key); if (L.length > 5) L.shift(); } },
  // 一样演完，手脚收好再演下一样
  unhand(o) { for (const p of [this, o]) { p.endNose(); p.action.paw = null; p.action.fold = p.action.kick = 0; p.shutTo = undefined; p.bendTo = 0; p.unbend = 0; p.rig.bob = p.rig.tilt = 0; if (!p.rollTo && abs(p.rig.roll) < 0.02) p.rolling = 0; } },
  rounds(o) { const z = this.temper().zest + o.temper().zest; return 1 + (random() < 0.4 + 0.25 * z) + (random() < 0.12 * z); },
  nextForm(A, B, d, room) {
    const a = A.temper(), b = B.temper(), w = {}, last = d.how[d.how.length - 1], seen = this.home.romps || [];
    for (const k in FORMS) if (k !== last && !d.no.has(k) && FORMS[k].need <= room) w[k] = FORMS[k].w(a, b) * (d.how.includes(k) ? 0.15 : 1) * (seen.includes(k) ? 0.4 : 1);
    if (w.leap) d.over = this.overAt(A, B); if (!d.over) delete w.leap; return draw(w);
  },
  ending(o, room) {
    const a = this.temper(), b = o.temper(), w = { chase: 3.2 * (a.quick || b.quick ? 1.6 : 1) * (a.lazy || b.lazy ? 0.2 : 1), flop: 0.8 * (a.lazy || b.lazy ? 3 : 1), wash: 0.8 * (a.neat || b.neat ? 3 : 1), lick: 0.7 * (a.lead || a.cling || b.lead ? 2 : 1), nose: 0.7 * (a.shy || b.shy ? 1.6 : 1), hop: 0.6 * (a.quick || a.bold ? 1.8 : 1) * (a.lazy ? 0 : 1) };
    if (this.lastEnd) w[this.lastEnd] *= 0.3; return (this.lastEnd = draw(w));
  },

  // —— 挪身子 ——
  // 往 q（x、z、h，少哪个就不管哪个）挪一帧。前面是家具、围栏就不往里走
  steer(q, dt, v = 1.8, w = 6) {
    if (q.x !== undefined) {
      const dx = q.x - this.c.x, dz = q.z - this.c.z, l = hypot(dx, dz), m = min(l, v * this.k * dt, l * 9 * dt + 0.002);
      if (l > 1e-3) { const x = (dx / l) * m, z = (dz / l) * m, c = this.nav.clearance(this.c.x + x, this.c.z + z); if (c > this.r * 0.95 || c >= this.nav.clearance(this.c.x, this.c.z)) this.nudge(x, z); }
    }
    if (q.h !== undefined) { const d = clamp(wrap(q.h - this.h) * min(1, dt * 11), -w * dt, w * dt); if (abs(d) > 1e-4) this.swing(d, 0, dt); } // 旁边有家具就让着点转
  },
  // 凑近（退开）到两只相隔 D
  closeTo(o, D, dt, v = 2) { const l = dist(this, o) || 1, g = l - D; if (abs(g) > 0.01) this.steer({ x: this.c.x + ((o.c.x - this.c.x) / l) * g, z: this.c.z + ((o.c.z - this.c.z) / l) * g }, dt, v); },
  // 站着的两只先各退一点，前半身再落下来，不然脑袋会叠在一起
  *partWays(A, B, d, T = 0.26) { const F = 0.94 * (A.nose + B.nose); for (const p of [A, B]) p.action.paw = null; return yield* this.beat(T, d, (t, dt) => { const l = dist(A, B) || 1, g = max(0, F - l) / 2; for (const [p, o] of [[A, B], [B, A]]) p.steer({ x: p.c.x + ((p.c.x - o.c.x) / l) * g, z: p.c.z + ((p.c.z - o.c.z) / l) * g }, dt, 2.2); }); },
  *whirl(T, d, stop, each) { for (let q = 0; q < T && d.on && !stop();) { const dt = yield; if (!d.on) break; q += dt; each(q, dt); } return d.on; },
  *slide(T, d, each) { return yield* this.beat(T, d, (t, dt) => each(ease(min(1, t / T)), dt, t)); },
  // 自己蹦的那一下自己演；对方蹦的交给它演，这边等着。半空里被叫走也落得了地
  *leapt(d, p, gen) {
    if (p === this) { yield* gen; return d.on; } let over = false; d.task = (function* () { try { yield* gen; } finally { over = true; } })(); for (let t = 0; !over && d.on && t < 3;) t += yield; return d.on;
  },
  // 蹦到 (x,z)：落不下就蹦近一点，再不行原地蹦
  *bounce(x, z, h, height = 0.17, o) {
    const at = (e) => ({ x: this.c.x + (x - this.c.x) * e, z: this.c.z + (z - this.c.z) * e }), fit = (e) => { const p = at(e); return [this.front, 0, -0.6 * this.rump].every((s) => this.nav.clearance(p.x + sin(h) * s, p.z + cos(h) * s) > this.r * 0.9 && this.home.clearOf(this, p.x + sin(h) * s, p.z + cos(h) * s, o)); }, e = [1, 0.7, 0.4].find(fit) || 0, p = at(e);
    yield* this.hop(p.x, this.y0, p.z, e || fit(0) ? h : this.h, height * this.k);
  },
  // 两只并排，身子横着对方：u 是 A 在 B 的哪个方向。返回一起朝哪边
  abreast(A, B) { const u = toward(B, A), one = (s) => abs(wrap(u + (s * PI) / 2 - A.h)) + abs(wrap(u + (s * PI) / 2 - B.h)), s = one(1) < one(-1) ? 1 : -1; return { u, h: u + (s * PI) / 2 }; },
  *lineUpWith(A, B, d, gap, T = 0.75) {
    const { u, h } = this.abreast(A, B), m = { x: (A.c.x + B.c.x) / 2, z: (A.c.z + B.c.z) / 2 }, l0 = dist(A, B); for (const p of [A, B]) p.rig.setPose('stand', 8);
    yield* this.slide(T, d, (e, dt, t) => { const q = t / T, g = (l0 + (gap - l0) * ease(clamp((q - 0.35) / 0.65, 0, 1)) + max(0, 0.86 * (A.nose + B.nose) - l0) * sin(PI * min(1, q * 1.3)) ** 2) / 2; A.steer({ x: m.x + sin(u) * g, z: m.z + cos(u) * g, h }, dt, 2.6, 5.5); B.steer({ x: m.x - sin(u) * g, z: m.z - cos(u) * g, h }, dt, 2.6, 5.5); });
    return d.on ? { u, h, m } : null;
  },

  // —— 开头 ——
  // 屁股朝着它的，多半从后头摸上去；胆小的先在旁边碰一下；懒的直接凑过来
  opener(o) {
    const a = this.temper(), b = o.temper(), behind = abs(wrap(toward(o, this) - o.h)) > 1.5;
    return draw({ bow: 1.1, sneak: 1 * (behind ? 1.8 : 0.6) * (a.shy || a.lazy ? 0.4 : 1) * (a.quick || a.bold ? 1.4 : 1), charge: 0.9 * (a.quick || a.bold || a.lead ? 1.7 : 1) * (a.lazy || a.shy ? 0.15 : 1), hops: 0.8 * (a.quick ? 1.8 : 1) * (a.lazy ? 0 : 1), poke: 0.7 * (a.greedy || a.shy || a.cling ? 1.7 : 1), coy: 0.5 * (b.neat || b.lazy ? 3 : 1) });
  },
  *comeAt(o, how) {
    const gap = this.nose + o.nose + 0.45, s = sideOf(o, this), ring = (...L) => L.map((a) => o.h + s * a);
    if (how === 'sneak') { // 压低身子，从后头一点点蹭过去；它正忙着，没留神
      this.status = '压低身子溜到' + o.pet.name + '后头'; const was = this.gait; this.gait = STALK; o.dreamy = true; try { return yield* this.approach(o, this.nose + o.rump + 0.5, 1.5, ring(2.7, 2.2, PI, -2.7, -2.2)); } finally { this.gait = was; o.dreamy = false; }
    }
    if (how === 'poke') return yield* this.approach(o, this.nose + o.r + 0.2, 1.7, ring(1.9, 2.3, 1.5, -1.9, -2.3)); if (how === 'coy') return yield* this.approach(o, this.nose + o.r + 0.25, 1.5, ring(1.3, 0.9, 1.7, -1.3));
    return yield* this.approach(o, how === 'charge' ? gap + 0.35 : gap, how === 'charge' ? 2.3 : 2);
  },
  *open_bow(o, d) {
    d.task = o.faceTo(this.c); yield* this.faceTo(o.c); if (!(yield* this.beat(0.3, d))) return false; this.status = '压低身子邀' + o.pet.name + '玩'; o.status = '看着' + this.pet.name;
    this.rig.setPose('bow', 9); yield* this.beat(0.75, d, (t) => { this.rig.bob = 0.012 * this.k * sin(t * 28); o.lookAt = this.rig.joint[4]; }); this.rig.bob = 0; return d.on;
  },
  // 溜到后头了：屁股扭两下，一下扑上去
  *open_sneak(o, d) {
    o.status = '忙着洗脸'; o.rig.setPose('groom', 7); yield* this.faceTo(onSkin(o.rig, -0.3, 0)); if (!d.on) return false; this.rig.setPose('bow', 8); this.lookAt = o.rig.joint[3]; const seen = random() < 0.35;
    if (!(yield* this.beat(range(0.7, 1.1), d, (t) => { this.rig.bob = 0.014 * this.k * sin(t * 26); if (seen && t > 0.5) o.hear(this.c.x, this.c.z, 0.4); }))) return false; this.rig.bob = 0; if (seen) { o.rig.setPose('crouch', 8); if (!(yield* this.beat(0.3, d))) return false; }
    const l = dist(this, o) || 1, g = max(0, l - (this.nose + 0.35 * o.k)), h = toward(this, o); if (!(yield* this.leapt(d, this, this.bounce(this.c.x + sin(h) * g, this.c.z + cos(h) * g, h, 0.26, o)))) return false;
    this.status = '扑到' + o.pet.name + '身上'; o.status = '被' + this.pet.name + '扑了一下'; this.did(d, 'pounce', this); this.rig.setPose('perch', 11); o.rig.setPose('crouch', 12);
    return yield* this.beat(1.1, d, (t, dt) => { this.comeUp(o, this.grasp(o, -0.75, 0.1, -1.6, 1.6), dt, 1.9); this.steer({ h: toward(this, o) }, dt, 0, 3); this.action.mouth = onSkin(o.rig, -0.05, 0, 0.05 + 0.03 * sin(t * 15)); o.action.fold = 0.8; o.rig.bob = -0.03 * o.k * max(0, 1 - t * 2); });
  },
  // 隔着老远就冲过来，拿肩膀一撞
  *open_charge(o, d) {
    d.task = o.faceTo(this.c, 1.6); yield* this.faceTo(o.c, 1.6); if (!d.on) return false; const h = toward(this, o), g = max(0, dist(this, o) - this.nose - o.nose * 0.72);
    if (!(yield* this.leapt(d, this, this.bounce(this.c.x + sin(h) * g, this.c.z + cos(h) * g, h, 0.2, o)))) return false; this.status = '冲过来就扑' + o.pet.name; this.did(d, 'pounce', this); if (random() < 0.4) this.say('squeak', 0.3);
    const x = o.c.x, z = o.c.z, b = 0.12 * o.k; o.rig.setPose('crouch', 10); this.rig.setPose('press', 9);
    if (!(yield* this.slide(0.8, d, (e, dt) => { o.steer({ x: x + sin(h) * b * e, z: z + cos(h) * b * e }, dt, 2); o.action.fold = 0.7; this.bearOn(o, dt); }))) return false; return yield* this.partWays(this, o, d);
  },
  // 一路小蹦着绕过来，蹦一下看它一眼
  *open_hops(o, d) {
    d.task = o.faceTo(this.c); yield* this.faceTo(o.c); if (!d.on) return false; this.status = '在' + o.pet.name + '跟前蹦来蹦去'; o.status = '看着' + this.pet.name + '蹦'; let s = random() < 0.5 ? 1 : -1; const u0 = toward(o, this), R = dist(this, o);
    for (let n = 2 + (random() < 0.5); n--; s = -s) { const u = u0 + s * 0.42, x = o.c.x + sin(u) * R, z = o.c.z + cos(u) * R; o.lookAt = this.rig.joint[4]; if (!(yield* this.leapt(d, this, this.bounce(x, z, atan2(o.c.x - x, o.c.z - z) - s * 0.35, 0.3, o))) || !(yield* this.beat(0.16, d))) return false; }
    yield* this.faceTo(o.c); return d.on;
  },
  *open_poke(o, d) { yield* this.faceTo(o.c); if (!d.on) return false; const ok = yield* this.form_rump(this, o, d); this.unhand(o); d.turn = random() < 0.6 ? [o, this] : null; return ok !== false && d.on; },
  // 叫它玩，它只顾洗脸：左边拍一下，右边拍一下，冷不防它自己扑过来了
  *open_coy(o, d) {
    o.status = '只顾洗脸，不理' + this.pet.name; o.rig.setPose('groom', 6); this.status = '围着' + o.pet.name + '转，要它陪着玩'; const T = o.temper(), n = 2 + (random() < 0.4);
    for (let i = 0; i < n; i++) {
      const s = sideOf(o, this); yield* this.faceTo(onSkin(o.rig, 0, s * 0.8)); if (!d.on) return false; this.rig.mirror = s; this.rig.setPose('pat', 8); this.did(d, 'coy');
      const lay = (tap) => { const q = wrap(toward(o, this) - o.h), c = clamp(sign(q) * (PI - abs(q)), -1.9, 1.9); this.lookAt = null; return this.grasp(o, -0.6, 0.15, c - 0.9, c + 0.9, tap); }; /* 它坐着转过去，朝着自己的是哪面就搭哪面 */ const turn = (dt) => { if (abs(wrap(toward(o, this) - o.h)) < 2.3) o.h -= s * 0.85 * dt; }; if (!(yield* this.closeIn(o, d, (dt) => { turn(dt); return lay(); }))) return false; // 先凑过去，两只前爪搭稳了再拍
      if (!(yield* this.beat(range(1, 1.4), d, (t, dt) => { // 拍两下；它把背转过去接着洗
        const i = floor2(t); this.comeUp(o, lay((j) => (j === i ? max(0, sin(t * 13)) : 0)), dt, 1.7); this.steer({ h: toward(this, o) }, dt, 0, 3); turn(dt); o.rig.tilt = -s * 0.1;
      }))) return false; this.action.paw = null; o.rig.tilt = 0; if (i === n - 1) break;
      const k = -s, R = this.nose + o.r + 0.12; this.rig.setPose('stand', 9); // 从前面绕到另一边
      for (const a of [0.55 * s, 0.1 * s, 0.6 * k, 1.25 * k, 1.8 * k]) if (!(yield* this.beat(0.3, d, (t, dt) => { const u = o.h + a, x = o.c.x + sin(u) * R, z = o.c.z + cos(u) * R; this.steer({ x, z, h: toward(this, o) }, dt, 2.4, 5); }))) return false;
    }
    if (T.lazy) { d.turn = [this, o]; return d.on; } // 懒的那只就这么歪着让你闹
    o.status = '忽然回头扑' + this.pet.name; this.status = '没防着' + o.pet.name + '这一下'; o.rig.setPose('crouch', 12); if (!(yield* this.beat(0.7, d, (t, dt) => { o.steer({ h: toward(o, this) }, dt, 1, 8); if (dist(this, o) < 0.9 * (this.nose + o.nose)) this.closeTo(o, 0.9 * (this.nose + o.nose), dt, 2); }))) return false;
    this.rig.setPose('crouch', 11); const h = toward(o, this), g = max(0, dist(this, o) - o.nose - 0.62 * this.nose); if (!(yield* this.leapt(d, o, o.bounce(o.c.x + sin(h) * g, o.c.z + cos(h) * g, h, 0.18, this)))) return false; this.did(d, 'pounce', o); d.turn = [o, this]; return yield* this.partWays(o, this, d);
  },

  // 翻来滚去要地方：这儿太挤就一起挪到旁边的空地。返回四周空出多少，按这个挑玩法
  *arena(o, d, stay) {
    const nav = this.nav, gap = (this.nose + o.nose + 0.45) / 2, m = this.middleOf(o), open = (p) => this.openness(p.x, p.z, o), here = open(m); if (here > 1.1 || (stay && here > 0.75)) return here;
    let best = null, bv = here + 0.12 * 3; for (let i = 0; i < 60; i++) { const a = random() * 6.28, r = 0.6 + 3 * random(), p = { x: m.x + sin(a) * r, z: m.z + cos(a) * r }, v = 3 * min(1.3, open(p)) - 0.25 * r; if (v > max(bv, 3 * here + 0.1)) { bv = v; best = p; } }
    if (best) { // 一前一后过去，领头的站远的那头
      const a = atan2(best.x - m.x, best.z - m.z), P = (s) => ({ x: best.x + sin(a) * gap * s, z: best.z + cos(a) * gap * s }), [A, B] = dist(this, { c: best }) < dist(o, { c: best }) ? [this, o] : [o, this], p = P(1), q = P(-1); let there = 0, late = false;
      const go = function* (x, y, wait) { if (wait) yield* x.beat(wait, d); yield* x.goTo(y.x, y.z, { speed: 1.9, tries: 1, near: 0.15, until: () => !d.on || late }); there++; }, far = go(A, p, 0), back = go(B, q, 0.35); if (A === this) { d.task = back; yield* far; } else { d.task = far; yield* back; }
      for (let t = 0; there < 2 && d.on && t < 1.6;) t += yield; late = true; for (let t = 0; there < 2 && d.on && t < 2;) t += yield;
    }
    const now = open(this.middleOf(o)); if (now < 0.7) d.on = false; return now; // 连站起来推两下都转不开身，不打了
  },

  // —— 中间 ——
  // 抢后脖子：扑过来拱一下，那只缩着脖子往外一闪，或者拧过身来拿爪子推
  *form_nape(A, B, d) {
    for (let n = 2 + (random() < 0.5); n--;) {
      const s = sideOf(B, A), top = (w = 0) => onSkin(B.rig, B.J[3] + 0.12 + w, s * 0.55, 0.012); A.status = '去拱' + B.pet.name + '的后脖子'; B.status = '缩着脖子躲' + A.pet.name; A.rig.setPose('crouch', 9); if (!(yield* this.beat(0.2, d, (t, dt) => A.steer({ h: toward(A, B) }, dt)))) return false;
      const go = (dt, v) => { const p = top(), u = B.h + s * 1.2, r = A.nose * 0.93; A.steer({ x: p.x + sin(u) * r, z: p.z + cos(u) * r, h: u + PI }, dt, v, 7); A.lookAt = B.rig.joint[3]; }; A.rig.setPose('stand', 10);
      if (!(yield* this.beat(0.5, d, (t, dt) => { go(dt, 2.8); B.lookAt = A.rig.joint[4]; if (t > 0.25) A.action.mouth = top(); }))) return false;
      B.lookAt = null; this.did(d, 'nape', A); B.rig.setPose('crouch', 9); A.rig.setPose('sniff', 8); if (random() < 0.3) B.say('squeak', 0.25); // 够着了，拿鼻子拱
      if (!(yield* this.beat(range(0.7, 1.15), d, (t, dt) => { go(dt, 1.4); A.action.mouth = top(0.07 * sin(t * 15)); A.rig.tilt = 0.12 * sin(t * 13); B.action.fold = 0.85; B.shutTo = 0.55; B.rig.lookPitch = min(B.rig.lookPitch, -0.2); B.rig.tilt += (-s * 0.3 - B.rig.tilt) * min(1, dt * 9); B.rig.bob = -0.025 * B.k; B.h += 0.5 * sin(t * 12) * dt; }))) return false;
      A.endNose(); A.rig.tilt = B.rig.tilt = B.rig.bob = 0; B.shutTo = undefined; B.action.fold = 0;
      if (random() < 0.5) { const u = toward(A, B) + s * 0.7, p = { x: B.c.x + sin(u) * 0.65 * B.k, z: B.c.z + cos(u) * 0.65 * B.k }; if (!(yield* this.leapt(d, B, B.bounce(p.x, p.z, B.h - s * 0.5, 0.15, A)))) return false; if (!(yield* this.beat(0.3, d, (t, dt) => { B.steer({ h: toward(B, A) }, dt, 1, 6); A.steer({ h: toward(A, B) }, dt); }))) return false; }
      else { B.rig.setPose('press', 9); A.rig.setPose('crouch', 9); if (!(yield* this.beat(0.95, d, (t, dt) => { B.steer({ h: toward(B, A) }, dt, 1, 7); if (abs(wrap(toward(B, A) - B.h)) < 0.7) B.bearOn(A, dt); const l = dist(A, B) || 1; A.steer({ x: A.c.x + ((A.c.x - B.c.x) / l) * 0.3, z: A.c.z + ((A.c.z - B.c.z) / l) * 0.3, h: toward(A, B) }, dt, t > 0.55 || l < 0.6 * (A.k + B.k) ? 0.35 : 0, 2); A.action.fold = 0.5; }))) return false; B.action.paw = null; A.action.fold = 0; B.rig.setPose('crouch', 8); }
      if (random() < 0.5) [A, B] = [B, A];
    }
    return true;
  },
  // 立在 o 跟前，两只前爪按在它脑门上；它低着头，鼻子在自己下巴底下
  bearOn(o, dt, tap) { this.lookAt = null; const far = this.grasp(o, 0.4, 0.75, -0.62, 0.62, tap); if (this.rig.fwd[2].y > 0.42) this.comeUp(o, far, dt, 3); /* 先立起来再凑过去，鼻子不从它脸上穿过去 */ },
  // 面对面站起来，前爪互相推
  *form_box(A, B, d) {
    const [p, q] = [A, B], D = 0.62 * (p.k + q.k); if (dist(p, q) < 0.85 * (p.nose + q.nose) && !(yield* this.partWays(p, q, d, 0.3))) return false; /* 挨得太近的先退开再站 */ for (const [x, y] of [[p, q], [q, p]]) x.status = '和' + y.pet.name + '站起来推来推去'; p.rig.setPose('perch', 8); q.rig.setPose('perch', 8); if (!(yield* this.beat(0.65, d, (t, dt) => { const l = dist(p, q) || 1, g = (l < D ? l - D : t < 0.15 ? 0 : max(0, l - 0.86 * (p.nose + q.nose))) / 2; /* 站直了再贴上去 */ for (const [x, y] of [[p, q], [q, p]]) x.steer({ x: x.c.x + ((y.c.x - x.c.x) / l) * g, z: x.c.z + ((y.c.z - x.c.z) / l) * g, h: toward(x, y) }, dt, 1.2); }))) return false;
    yield* this.box(q === this ? p : q, d); if (!d.on) return false; this.did(d, 'box'); return yield* this.partWays(A, B, d);
  },
  *box(o, d) {
    for (const p of [this, o]) { p.rig.mirror = this.rig.mirror; p.rig.setPose('spar', 6); p.lookAt = null; } if (random() < 0.5) this.say('squeak', 0.35); const a = random() * 6;
    yield* this.beat(range(1.8, 3), d, (t, dt) => {
      const both = [[this, o], [o, this]], sway = 0.32 * sin(t * 2.3 + a) * dt, u = toward(this, o); // 你推过来，我推过去
      for (const [p, q] of both) {
        p.h += clamp(wrap(toward(p, q) - p.h), -2 * dt, 2 * dt); const far = p.spar(q, t * 5 + a, p === this ? 1 : -1); if (t > 0.2) p.comeUp(q, far + 0.02, dt, 1.3); p.rig.lookPitch += 0.01 * sin(t * 9 + p.index);
        const x = p.c.x + sin(u) * sway, z = p.c.z + cos(u) * sway; if (p.nav.clearance(x, z) > p.r) p.nudge(sin(u) * sway, cos(u) * sway);
      }
    });
    for (const p of [this, o]) { p.action.paw = null; p.lookAt = null; }
  },
  // B 横过来，肚皮朝着 A 倒。返回往哪边滚，倒不下就是 0
  tipSide(A, B) { const u = toward(B, A), ok = (s) => { const q = B.fit(B.c.x, B.c.z, u + (s * PI) / 2, 0); return q.left < 0.02 && q.l < 0.3; }, s = abs(wrap(u + PI / 2 - B.h)) < abs(wrap(u - PI / 2 - B.h)) ? 1 : -1; return ok(s) ? s : ok(-s) ? -s : 0; },
  // 翻个肚皮朝天，被按住。soft：大的自己躺倒，让着小的
  *form_pin(A, B, d, soft) {
    // B 顺势倒下：一边转成横的一边翻身，A 退半步再压上去
    const u = toward(B, A), h0 = B.h, s = this.tipSide(A, B); if (!s) return; // 这儿横着躺不下，不翻了
    const dh = wrap(u + (s * PI) / 2 - h0), D0 = dist(A, B), D1 = (A.nose + B.r) * 1.02, T = soft ? 0.95 : 0.6; if (soft) { B.status = '自己躺倒让着' + A.pet.name; B.rolling = 4; }
    A.rig.setPose('crouch', 8); B.rig.setPose('belly', 8); B.rollTo = -s * PI; B.action.kick = 1; A.lookAt = B.rig.joint[3];
    if (!(yield* this.beat(T + 0.02, d, (t, dt) => { const e = ease(min(1, t / T)); B.swing(wrap(h0 + dh * e - B.h), 0, dt); const l = dist(A, B), g = clamp(D0 + (D1 - D0) * e - l, -2 * dt, 2 * dt); A.nudge(((A.c.x - B.c.x) / l) * g, ((A.c.z - B.c.z) / l) * g); A.steer({ h: toward(A, B) }, dt, 0, 3); }))) return false;
    this.did(d, soft ? 'let' : 'pin', A); A.status = soft ? '踩着' + B.pet.name + '的肚皮，很得意' : '把' + B.pet.name + '按住了'; if (!soft) B.status = '翻过来露着肚皮'; A.rig.setPose('pin', 7); if (random() < 0.4) (soft ? A : B).say('squeak', 0.3);
    const z0 = 0.06, z1 = random() < 0.5 ? 0.22 : 0.4, e = sign(hypot(A.c.x - onSkin(B.rig, z0, PI + 0.6).x, A.c.z - onSkin(B.rig, z0, PI + 0.6).z) - hypot(A.c.x - onSkin(B.rig, z0, PI - 0.6).x, A.c.z - onSkin(B.rig, z0, PI - 0.6).z)) || 1; // 拱肚皮，或者拱胸口。鼻子越过正中，落在肚皮那一头，胸口才贴得上来
    if (!(yield* this.beat(range(1.7, 2.9), d, (t, dt) => {
      // 前爪按在肚皮上，鼻子拱一拱；躺着的四只脚乱蹬，扭来扭去
      A.action.mouth = onSkin(B.rig, z0 + z1 + 0.06 * sin(t * 2.3), PI + 0.45 * e, 0.12 + 0.03 * sin(t * 9)); A.comeUp(B, A.grasp(B, z0 - 0.2, z0 + 0.25, PI - 1.5, PI + 1.5), dt); B.rollTo = -s * (PI + 0.16 * sin(t * 5)); B.lookAt = null; B.rig.bob = 0; B.action.kick = 0.7 + 0.3 * sin(t * 2.6); A.steer({ h: toward(A, B) }, dt, 0, 1.5);
    }))) return false;
    // 松开：A 往后跳一小步，B 翻回来，或者干脆顺着再滚半圈站起来
    A.endNose(); A.action.paw = null; B.action.kick = 0.3; A.rig.setPose('perch', 9); const over = random() < 0.4, nav = this.nav; let up = 0; B.rolling = 0;
    if (!(yield* this.beat(over ? 0.95 : 0.75, d, (t, dt) => { if (!up && t > 0.22) { up = 1; B.rollTo = over ? -s * PI * 2 : 0; B.rig.setPose('crouch', 6); } if (up === 1 && t > 0.5) { up = 2; A.rig.setPose('stand', 7); } const l = dist(A, B), v = l < D1 + 0.3 ? min(1.7, t * 14) * dt : 0, x = ((A.c.x - B.c.x) / l) * v, z = ((A.c.z - B.c.z) / l) * v; if (nav.clearance(A.c.x + x, A.c.z + z) > A.r) A.nudge(x, z); /* 先抬头退开，底下那只再翻身 */ }))) return false;
    if (over) { B.rig.roll += s * PI * 2; B.rollTo = 0; }
    B.action.kick = 0; if (!(yield* this.beat(0.35, d, (t) => { B.rig.tilt = 0.12 * sin(t * 40) * (1 - t / 0.35); }))) return false; B.rig.tilt = 0; A.status = '和' + B.pet.name + '打闹'; B.status = '和' + A.pet.name + '打闹'; return true;
  },
  *form_let(A, B, d) { return yield* this.form_pin(A, B, d, true); },
  // 只翻一半：后脚还踩着地，侧过身来拿前爪挡，抽空一脚把它蹬开
  *form_half(A, B, d) {
    const s = this.tipSide(A, B); if (!s) return; const u = toward(B, A), h = u + (s * PI) / 2, x = B.c.x, z = B.c.z, D = A.nose + 0.3 * B.k, over = range(1.05, 1.35);
    A.rig.setPose('crouch', 8); B.rig.setPose('side', 7); B.rolling = 5; B.rollTo = -s * over; A.status = '凑过去闹' + B.pet.name; B.status = '侧过身拿爪子挡着' + A.pet.name;
    const spot = () => by(B, 0.3 * B.k, 0), hold = (dt, v) => { const p = spot(); A.steer({ x: p.x + sin(u) * D, z: p.z + cos(u) * D, h: atan2(p.x - A.c.x, p.z - A.c.z) }, dt, v, 5); };
    if (!(yield* this.beat(0.55, d, (t, dt) => { B.steer({ x, z, h }, dt, 1, 5); hold(dt, 1.6); }))) return false; this.did(d, 'half', A); A.rig.setPose('sniff', 7); const a = random() * 6;
    if (!(yield* this.beat(range(1.6, 2.6), d, (t, dt) => {
      const w = sin(t * 2.6 + a); hold(dt, 1.1); A.action.mouth = onSkin(B.rig, 0.42 + 0.08 * w, -s * (1.75 + 0.3 * w), 0.05 + 0.03 * sin(t * 11)); A.rig.tilt = 0.14 * sin(t * 6); A.shutTo = 0.25; B.lookAt = A.rig.joint[4]; B.shutTo = 0; B.rollTo = -s * (over + 0.18 * sin(t * 4.2)); B.action.kick = 0.6 + 0.4 * sin(t * 3); // 你拱我一下，我推你一把
      B.grasp(A, 0.5, 0.95, -PI, PI, (i) => max(0, sin(t * 7 + i * 2.4)));
    }))) return false; A.endNose(); A.shutTo = undefined; A.rig.tilt = 0; B.action.paw = null;
    A.action.fold = 0.8; const p = { x: A.c.x + sin(u) * 0.42 * A.k, z: A.c.z + cos(u) * 0.42 * A.k }; A.rig.setPose('crouch', 10); if (!(yield* this.beat(0.35, d, (t, dt) => { B.action.kick = 1; A.steer(p, dt, 2.2); }))) return false; // 蹬开了
    A.action.fold = 0; B.action.kick = 0; B.rollTo = 0; B.rolling = 0; B.shutTo = undefined; B.lookAt = null; B.rig.setPose('crouch', 6); if (!(yield* this.beat(0.4, d))) return false; d.turn = [B, A]; return true;
  },
  // 抱着滚：两只并排侧过来，肚皮贴肚皮，一会儿它在上头一会儿你在上头，后脚一起蹬
  *form_wrestle(A, B, d) {
    const L = yield* this.lineUpWith(A, B, d, 0.42 * (A.k + B.k) + 0.12); if (!L) return false; const { u } = L, sa = sideOf(A, B), sb = -sa, a = random() < 0.5 ? 0 : PI, W = range(2.3, 3), T = range(2.6, 4.2);
    A.status = '和' + B.pet.name + '抱着滚来滚去'; B.status = '和' + A.pet.name + '抱着滚来滚去'; for (const p of [A, B]) { p.rig.setPose('side', 7); p.rolling = 5; } if (random() < 0.4) pick([A, B]).say('squeak', 0.3); let was = 0, told = false;
    if (!(yield* this.beat(T, d, (t, dt) => {
      const g = min(1, t / 0.45), q = sin(t * W + a), m = 1.3 * g, w = 0.72 * g * min(1, t); A.rollTo = sa * (m + w * q); B.rollTo = sb * (m - w * q); if (t > 0.6 && !told) { told = true; this.did(d, 'wrestle'); }
      const x = 0.24 * (A.k + B.k) * 0.5 * (cos(a) - cos(t * W + a)) * 0.5, v = x - was; was = x; for (const p of [A, B]) { const X = -sin(u) * v, Z = -cos(u) * v; if (p.nav.clearance(p.c.x + X, p.c.z + Z) > p.r) p.nudge(X, Z); p.action.kick = 0.9; p.shutTo = 0.15; p.h += 0.35 * sin(t * 1.7 + a) * dt; }
      for (const [p, o] of [[A, B], [B, A]]) { p.grasp(o, -0.1, 0.4, PI - 1.7, PI + 1.7); p.lookAt = o.rig.joint[4]; if (max(A.touching, B.touching) < 0.003 && t > 0.3) { const l = dist(p, o), e = 0.5 * dt; p.nudge(((o.c.x - p.c.x) / l) * e, ((o.c.z - p.c.z) / l) * e); } }
    }))) return false;
    for (const p of [A, B]) { p.action.paw = null; p.action.kick = 0.2; p.lookAt = null; p.shutTo = undefined; p.rollTo = 0; p.rolling = 0; p.rig.setPose('crouch', 6); } const gap = 0.45 * (A.k + B.k) + 0.2; // 松开，各自翻起来
    if (!(yield* this.beat(0.55, d, (t, dt) => { const l = dist(A, B) || 1; if (l < gap) for (const [p, o] of [[A, B], [B, A]]) p.steer({ x: p.c.x + ((p.c.x - o.c.x) / l) * 0.2, z: p.c.z + ((p.c.z - o.c.z) / l) * 0.2 }, dt, 1); }))) return false; return true;
  },
  // 肩膀顶肩膀：并排站着使劲，挪过来，挪过去，抽空拿屁股撞一下
  *form_shove(A, B, d) {
    const W = 0.4 * (A.k + B.k) + 0.03, L = yield* this.lineUpWith(A, B, d, W + 0.06); if (!L) return false; const { u, h } = L, sa = sideOf(A, B); A.status = '和' + B.pet.name + '肩膀顶着肩膀'; B.status = '和' + A.pet.name + '肩膀顶着肩膀'; for (const p of [A, B]) p.rig.setPose('tug', 7);
    let P = A, Q = B; const lean = (p, s, k) => { p.rolling = 9; p.rollTo = -s * k; };
    for (let n = 2 + (random() < 0.6); n--; [P, Q] = [Q, P]) {
      const v0 = range(0.8, 1.15), dir = P === A ? -1 : 1, s = P === A ? sa : -sa; // P 使劲，两只一起往 Q 那边挪
      if (!(yield* this.beat(range(0.8, 1.2), d, (t, dt) => { const v = v0 * min(1, t * 3) * dt, x = sin(u) * dir * v, z = cos(u) * dir * v, free = Q.nav.clearance(Q.c.x + x * 6, Q.c.z + z * 6) > Q.r + 0.03 && this.home.clearOf(Q, Q.c.x + x * 6, Q.c.z + z * 6, P); if (free) for (const p of [P, Q]) p.nudge(x, z);
        lean(P, s, 0.38); lean(Q, -s, -0.06); P.rig.bob = 0.01 * P.k * sin(t * 20); Q.action.fold = 0.35; P.action.sink = 0.5; for (const p of [P, Q]) { p.steer({ h }, dt, 0, 2); p.lookAt = (p === P ? Q : P).rig.joint[4]; } if (P.touching < 0.002) P.nudge(sin(u) * dir * 0.3 * dt, cos(u) * dir * 0.3 * dt); }))) return false; P.rig.bob = 0; this.did(d, 'shove');
      const back = 0.27 * P.k; if (!(yield* this.beat(0.24, d, (t, dt) => { lean(P, s, -0.12); P.nudge((-sin(u) * dir * back * dt) / 0.24, (-cos(u) * dir * back * dt) / 0.24); }))) return false; // 让开一点，再撞回来
      const kick = 0.62 * Q.k; let hit = 0; if (!(yield* this.beat(0.62, d, (t, dt) => { if (t < 0.14) { lean(P, s, 0.3); P.nudge((sin(u) * dir * back * dt) / 0.12, (cos(u) * dir * back * dt) / 0.12); return; } lean(P, s, 0.1); hit += dt; const v = kick * 7 * Math.exp(-hit * 7) * dt, x = sin(u) * dir * v, z = cos(u) * dir * v; if (Q.nav.clearance(Q.c.x + x, Q.c.z + z) > Q.r) Q.nudge(x, z); lean(Q, -s, -0.45 * Math.exp(-hit * 5)); Q.h -= dir * sign(sin(u - h)) * 0.5 * Math.exp(-hit * 6) * dt; }))) return false; // 被撞的晃两步
      if (!(yield* this.beat(0.3, d, (t, dt) => { const l = dist(P, Q), g = max(0, l - W); P.steer({ x: P.c.x + ((Q.c.x - P.c.x) / l) * g, z: P.c.z + ((Q.c.z - P.c.z) / l) * g, h }, dt, 1.6, 3); }))) return false;
    }
    for (const p of [A, B]) { p.rollTo = 0; p.lookAt = null; p.action.fold = 0; } if (!(yield* this.beat(0.25, d))) return false; return true;
  },
  // 转圈：鼻子追着对方的尾巴根，两只首尾相接地转
  *form_circle(A, B, d) {
    const m = { x: (A.c.x + B.c.x) / 2, z: (A.c.z + B.c.z) / 2 }, R = 0.345 * (A.k + B.k) + 0.01, th = toward(B, A), turn = (s) => abs(wrap(th + (s * PI) / 2 - A.h)) + abs(wrap(th - (s * PI) / 2 - B.h)), s = turn(1) < turn(-1) ? 1 : -1;
    A.status = '追着' + B.pet.name + '的屁股转圈'; B.status = '追着' + A.pet.name + '的屁股转圈'; for (const p of [A, B]) { p.rig.setPose('trot', 8); p.unbend = 5; } const l0 = dist(A, B) / 2; let a = th;
    const off = () => max(hypot(A.c.x - m.x - sin(a) * R, A.c.z - m.z - cos(a) * R) / A.k, hypot(B.c.x - m.x + sin(a) * R, B.c.z - m.z + cos(a) * R) / B.k); let jam = 0;
    const put = (dt, r, v) => { for (const [p, o, q] of [[A, B, a], [B, A, a + PI]]) { p.bendTo = (s * p.k) / R; p.steer({ x: m.x + sin(q) * r, z: m.z + cos(q) * r, h: q + (s * PI) / 2 }, dt, v, 9); p.lookAt = o.rig.joint[0]; } };
    if (!(yield* this.slide(0.6, d, (e, dt) => put(dt, l0 + (R - l0) * e, 2.4)))) return false; const T = range(3, 4.4); let w = 0, told = false;
    if (!(yield* this.whirl(T, d, () => jam > 0.12, (t, dt) => { w += (min(1, (T - t) * 2.5) * 3.3 - w) * min(1, dt * 3); a += s * w * dt; put(dt, R, 4.5); jam = off() > 0.45 ? jam + dt : 0; /* 跑起来本来就落后一截（约 0.25，跟帧率有点关系），再多就是有一只被挡住了：不转了 */ if (t > 1.4 && !told) { told = true; this.did(d, 'circle'); } }))) return false;
    for (const p of [A, B]) { p.bendTo = 0; p.lookAt = null; p.rig.setPose('stand', 7); } const F = 0.62 * (A.k + B.k); // 转晕了，松开，面对面站定晃晃脑袋
    if (!(yield* this.beat(0.7, d, (t, dt) => { const l = dist(A, B) || 1; for (const [p, o] of [[A, B], [B, A]]) { const g = max(0, F - l) / 2; p.steer({ x: p.c.x + ((p.c.x - o.c.x) / l) * g, z: p.c.z + ((p.c.z - o.c.z) / l) * g, h: toward(p, o) }, dt, 1.6, 5); p.rig.tilt = 0.16 * sin(t * 11 + p.index) * (1 - t / 0.7); } }))) return false; return told || undefined;
  },
  // 拿鼻子顶屁股：顶一下，那只往前一蹿；再顶，它就拧过身来了
  *form_rump(A, B, d) {
    A.status = '拿鼻子顶' + B.pet.name + '的屁股'; const n = 2;
    if (abs(wrap(toward(B, A) - B.h)) < 1.9) { // 面对面的，那只先扭过身去，屁股就露出来了
      const s = sideOf(B, A); A.status = '绕到' + B.pet.name + '身后去'; B.status = '扭过身，不看' + A.pet.name; A.rig.setPose('stand', 8); const h = toward(B, A) + PI - s * 0.5, f = B.fit(B.c.x, B.c.z, h, 0); if (f.left > 0.02 || f.l > 0.3) return; // 转不开身
      if (!(yield* this.beat(0.85, d, (t, dt) => { B.steer({ h }, dt, 1, 5); A.steer({ h: toward(A, B) }, dt); A.closeTo(B, A.nose + B.r + 0.32, dt, 1.4); }))) return false; A.status = '拿鼻子顶' + B.pet.name + '的屁股';
    }
    for (let i = 0; i < n; i++) {
      const s = sideOf(B, A), at = () => onSkin(B.rig, -0.66, s * 0.85, 0.01); A.rig.setPose('stand', 9); B.status = i ? '回头看' + A.pet.name : '没留神身后的' + A.pet.name;
      const go = (dt, v, push = 0) => { const p = at(), u = B.h + PI - s * 0.75, r = A.nose * 0.97 - push; A.steer({ x: p.x + sin(u) * r, z: p.z + cos(u) * r, h: atan2(p.x - A.c.x, p.z - A.c.z) }, dt, v, 6); };
      const R = A.nose + B.r + 0.1; for (let q = 0; q < 12 && abs(wrap(toward(B, A) - B.h)) < 2.3; q++) if (!(yield* this.beat(0.16, d, (t, dt) => { const u = toward(B, A) + s * 0.8, x = B.c.x + sin(u) * R, z = B.c.z + cos(u) * R; A.steer({ x, z, h: toward(A, B) + s * 0.5 }, dt, 3.2, 6); }))) return false; // 先绕到后头
      if (!(yield* this.beat(0.55, d, (t, dt) => { go(dt, 2.2); A.action.mouth = at(); }))) return false; this.did(d, 'rump', A); B.action.fold = 0.4;
      if (!(yield* this.beat(0.55, d, (t, dt) => { const q = max(0, sin(t * 17)); go(dt, 1.6, 0.05 * A.k * q); A.action.mouth = at(); A.rig.lookPitch += 0.05 * q; B.rig.bob = 0.03 * B.k * q; if (t > 0.3) B.lookAt = A.rig.joint[4]; }))) return false; A.endNose(); B.rig.bob = 0; B.action.fold = 0; B.lookAt = null;
      const last = i === n - 1, p = by(B, (last ? 0.25 : 0.55) * B.k, -s * 0.1); if (!(yield* this.leapt(d, B, B.bounce(p.x, p.z, last ? B.h + wrap(toward(B, A) - B.h) * 0.85 : B.h, 0.2, A)))) return false;
      if (!(yield* this.beat(last ? 0.35 : 0.2, d, (t, dt) => { if (last) B.steer({ h: toward(B, A) }, dt, 1, 7); }))) return false;
    }
    d.turn = random() < 0.65 ? [B, A] : null; return true;
  },
  // 从背上跳过去要有起跳和落地的地方
  overAt(A, B) {
    const u0 = toward(B, A), nav = this.nav, X = A.nose + 0.42 * B.k, Y = A.rump + 0.5 * B.k, free = (P, x, z, h) => [P.front, 0, -0.7 * P.rump].every((s) => nav.clearance(x + sin(h) * s, z + cos(h) * s) > P.r * 0.95 && this.home.clearOf(P, x + sin(h) * s, z + cos(h) * s, P === A ? B : A));
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) { const u = u0 + a, h = u + PI, s = abs(wrap(u + PI / 2 - B.h)) < PI / 2 ? 1 : -1, at = (l) => ({ x: B.c.x + sin(u) * l, z: B.c.z + cos(u) * l, h }), p = at(X), q = at(-Y), b = u + (s * PI) / 2; if (free(A, p.x, p.z, h) && free(A, q.x, q.z, h) && free(B, B.c.x, B.c.z, b)) return { p, q, b }; } return null;
  },
  // 一只趴低，另一只从它背上跳过去
  *form_leap(A, B, d) {
    const O = d.over || this.overAt(A, B); d.over = null; if (!O) return; const { p } = O; B.status = '趴低了身子等着' + A.pet.name; A.status = '往后退一步，要从' + B.pet.name + '背上跳'; A.rig.setPose('stand', 8); B.rig.setPose('petted', 7); B.lookAt = A.rig.joint[4]; const R = A.nose + 0.45 * B.k;
    for (let t = 0; t < 1.6 && (hypot(p.x - A.c.x, p.z - A.c.z) > 0.12 || abs(wrap(p.h - A.h)) > 0.12);) { const dt = yield; t += dt; if (!d.on) return false; const u = toward(B, A), w = wrap(p.h + PI - u), v = u + clamp(w, -0.5, 0.5), far = abs(w) > 0.25; A.steer(far ? { x: B.c.x + sin(v) * R, z: B.c.z + cos(v) * R, h: toward(A, B) } : p, dt, 2.4, 6); B.steer({ h: O.b }, dt, 0, 5); }
    const q = O.q; if (hypot(p.x - A.c.x, p.z - A.c.z) > 0.3 || abs(wrap(p.h - A.h)) > 0.3 || !this.home.clearOf(A, q.x, q.z, B)) return; A.rig.setPose('bow', 9); if (!(yield* this.beat(0.35, d, (t) => { A.rig.bob = 0.012 * A.k * sin(t * 28); }))) return false; A.rig.bob = 0; B.shutTo = 0.5; B.action.fold = 1; A.status = '从' + B.pet.name + '背上跳过去';
    B.lookAt = null; B.rig.setPose('splat', 12); if (!(yield* this.beat(0.12, d))) return false; if (!(yield* this.leapt(d, A, A.hop(q.x, A.y0, q.z, q.h, 0.62 * B.k + 0.34 * A.k)))) return false; this.did(d, 'leap', A); B.shutTo = undefined; B.action.fold = 0; B.rig.setPose('crouch', 7);
    if (!(yield* this.beat(0.6, d, (t, dt) => { B.lookAt = A.rig.joint[4]; if (t > 0.1) A.steer({ h: toward(A, B) }, dt, 1, 6); }))) return false; B.lookAt = null; return true;
  },
  // 你来我往：蹦上来拍一下就跳开，那只跟着蹦上来还一下
  *form_spring(A, B, d) {
    A.status = '和' + B.pet.name + '扑来扑去'; B.status = '和' + A.pet.name + '扑来扑去'; const far = A.nose + B.nose + 0.35; for (const p of [A, B]) p.rig.setPose('bow', 8);
    if (!(yield* this.beat(0.5, d, (t, dt) => { const l = dist(A, B) || 1, g = clamp(far - l, -0.4, 0.4) / 2; for (const [p, o] of [[A, B], [B, A]]) p.steer({ x: p.c.x + ((p.c.x - o.c.x) / l) * g, z: p.c.z + ((p.c.z - o.c.z) / l) * g, h: toward(p, o) }, dt, 1.4); }))) return false; let P = A, Q = B;
    for (let n = 3 + (random() < 0.5); n--; [P, Q] = [Q, P]) {
      let h = toward(P, Q); const g = max(0.1, dist(P, Q) - 0.96 * (P.nose + Q.nose)); if (!(yield* this.leapt(d, P, P.bounce(P.c.x + sin(h) * g, P.c.z + cos(h) * g, h, 0.24, Q)))) return false; this.did(d, 'spring'); P.rig.setPose('press', 11); Q.rig.setPose('crouch', 9); const x = Q.c.x, z = Q.c.z;
      if (!(yield* this.beat(0.95, d, (t, dt) => { if (t > 0.08) P.bearOn(Q, dt, (i) => max(0, sin(t * 15 + i * PI))); Q.action.fold = 0.8; Q.shutTo = 0.5; Q.steer({ x: x + sin(h) * 0.05, z: z + cos(h) * 0.05 }, dt, 1); Q.rig.bob = -0.03 * Q.k; }))) return false;
      P.action.paw = null; if (!(yield* this.beat(0.2, d, (t, dt) => P.closeTo(Q, P.nose + 0.7 * Q.nose, dt, 2.2)))) return false; /* 先退开，前半身才落下来 */ P.lookAt = null; Q.action.fold = 0; Q.shutTo = undefined; Q.rig.bob = 0; const s = random() < 0.5 ? 0.35 : -0.35; h = toward(Q, P) + s; const R = far + 0.1; Q.rig.setPose('bow', 8); if (!(yield* this.leapt(d, P, P.bounce(Q.c.x + sin(h) * R, Q.c.z + cos(h) * R, h + PI, 0.115, Q)))) return false; P.rig.setPose('bow', 9);
      if (!(yield* this.beat(0.22, d, (t, dt) => Q.steer({ h: toward(Q, P) }, dt, 1, 6)))) return false;
    }
    return true;
  },

  // —— 收尾 ——  不管闹成什么样，最后都是好好的
  *end_flop(A, B, d) { if (!(yield* this.lineUpWith(A, B, d, 0.46 * (A.k + B.k) + 0.06, 0.9))) return false; for (const [p, o] of [[A, B], [B, A]]) { p.status = '玩累了，跟' + o.pet.name + '一块儿趴着喘气'; p.rig.setPose('flop', 3); } return yield* this.beat(range(3, 4.8), d, (t) => { for (const p of [A, B]) { p.action.deep = 1; p.shutTo = min(0.6, 0.3 * t); } }); },
  *end_wash(A, B, d) { for (const p of [A, B]) { p.status = '闹完了，把毛舔顺'; p.rig.setPose('groom', p === A ? 5 : 3.5); } return yield* this.beat(range(2.6, 4), d, (t) => { for (const p of [A, B]) p.rig.lookPitch += 0.01 * sin(t * 9 + p.index); }); },
  // 刚才按过它的，回头给它舔两口
  *end_lick(A, B, d) {
    const s = sideOf(B, A), top = (w) => onSkin(B.rig, B.J[3] + 0.18 + w, s * 0.75, 0.03); A.status = '闹完了，给' + B.pet.name + '舔两口'; B.status = '闹完了，让' + A.pet.name + '舔两口'; A.rig.setPose('sniff', 6); B.rig.setPose('petted', 3);
    return yield* this.beat(range(2.6, 3.8), d, (t, dt) => { const p = top(0), u = B.h + s * 1.25, r = A.nose * 0.95; A.steer({ x: p.x + sin(u) * r, z: p.z + cos(u) * r, h: u + PI }, dt, 1.4, 4); if (t < 0.6) return; A.action.mouth = top(0.1 * sin(t * 1.4)); A.action.lick = max(0, sin(t * 12)); B.shutTo = 0.85; B.action.fold = 0.6; B.rig.tilt += (-s * 0.2 - B.rig.tilt) * min(1, dt * 4); });
  },
  *end_nose(A, B, d) {
    const [a, b] = [A, B], D = a.nose + b.nose + 0.08; for (const [p, o] of [[a, b], [b, a]]) { p.status = '闹完了，和' + o.pet.name + '碰碰鼻子'; p.rig.setPose('sniff', 5); } if (!(yield* this.beat(0.8, d, (t, dt) => { const l = dist(a, b) || 1, g = (D - l) / 2; for (const [p, o] of [[a, b], [b, a]]) p.steer({ x: p.c.x + ((p.c.x - o.c.x) / l) * g, z: p.c.z + ((p.c.z - o.c.z) / l) * g, h: toward(p, o) }, dt, 1.4, 5); }))) return false;
    yield* this.beat(range(1.2, 2), d, (t) => a.noseTo(b, t)); a.endNose(b); return d.on;
  },
  *end_hop(A, B, d) {
    const o = d.b, F = A.nose + B.nose + 0.14; this.status = o.status = '高兴得蹦起来'; for (const p of [A, B]) p.rig.setPose('stand', 9);
    if (!(yield* this.beat(0.5, d, (t, dt) => { for (const [p, q] of [[A, B], [B, A]]) { const l = dist(p, q) || 1, g = max(0, F - l) / 2; p.steer({ x: p.c.x + ((p.c.x - q.c.x) / l) * g, z: p.c.z + ((p.c.z - q.c.z) / l) * g, h: toward(p, q) }, dt, 2); } }))) return false;
    d.next = () => o.popAway(this); return d.on;
  },
  // 两只一块儿蹦的，各往后蹦一点，半空里才不会撞上
  *popAway(o) { this.say('squeak', 0.3); const u = toward(o, this), l = range(0.18, 0.34); yield* this.bounce(this.c.x + sin(u) * l, this.c.z + cos(u) * l, this.h + range(-0.35, 0.35), 0.34); },
  // 打完还没过瘾：压低身子盯着对方，等它先动
  *poised(o) { this.rig.setPose('bow', 8); this.lookAt = o.rig.joint[4]; this.status = '还想接着玩'; yield* this.wait(0.8); this.lookAt = null; },

  // —— 第三只 ——
  // 旁边闲着的，有的会停下来看，看着看着还跟着一起追
  onlookers(o, d, L) {
    const m = this.middleOf(o), far = (q) => hypot(q.c.x - m.x, q.c.z - m.z), T = (q) => q.temper(); let n = 1 + (random() < 0.3);
    for (const q of this.mates((q) => q !== o && far(q) < 5).sort((a, b) => far(a) - far(b))) if (n && random() < (T(q).lazy ? 0.4 : 0.65)) { n--; L.push(q); q.interrupt(q.lookOn(this, o, d, m), 'watch'); }
  },
  *lookOn(a, b, d, m) {
    const far = () => hypot(this.c.x - m.x, this.c.z - m.z), T = this.temper(), R = 2.35; this.status = '听见' + a.pet.name + '那边有动静';
    if (far() > R + 0.8) { const u = atan2(this.c.x - m.x, this.c.z - m.z), p = [0, 0.4, -0.4, 0.8, -0.8].map((q) => ({ x: m.x + sin(u + q) * R, z: m.z + cos(u + q) * R })).find((q) => this.nav.clearance(q.x, q.z) > this.r + 0.1 && this.home.clearOf(this, q.x, q.z)); if (p) yield* this.goTo(p.x, p.z, { speed: 1.4, tries: 1, near: 0.2, until: () => !d.on || far() < R }); }
    if (!d.on || far() > 4) return; yield* this.faceTo(m); if (!d.on) return; d.watched = true; this.status = `在旁边看${a.pet.name}和${b.pet.name}打闹`; this.rig.setPose(T.lazy ? 'flop' : 'sniff', 4); let seen = d.cheer || 0, up = 0;
    while (d.on) { const dt = yield; this.lookAt = (random() < 0.02 || !this.lookAt ? pick([a, b]).rig.joint[4] : this.lookAt); if (d.cheer > seen) { seen = d.cheer; if (!T.lazy && random() < 0.55) { up = range(1, 1.8); this.rig.setPose('rear', 6); } } if (up && (up -= dt) <= 0) { up = 0; this.rig.setPose('sniff', 5); } }
    this.lookAt = null; if (d.end !== 'chase' || T.lazy || T.shy || random() > 0.4 + 0.3 * T.zest) { yield* this.wait(0.6); return; }
    this.rig.setPose('bow', 7); this.status = '也想跟着追'; this.acting = true; for (let t = 0; t < 2.2 && !(a.duet?.kind === 'chase' && a.duet.on && a.duet.run);) t += yield; const D = a.duet; if (D?.kind === 'chase' && D.on && D.run === a) yield* this.tagAlong(b, D);
  },
  // 跟在追的那只后头一起跑，它俩换了个儿就停下来看
  *tagAlong(x, D) {
    const run = D.run, me = { off: false, trail: x.shown.map((v) => ({ x: v.x, z: v.z })), get on() { return D.on && !this.off; }, set on(v) { this.off = !v; }, get run() { return D.on && D.run === run ? x : null; } }, T = this.home.time; yield* this.wait(0.35);
    yield* this.tail(x, me); if (D.on && this.home.time - T > 1.5) { D.three = true; } this.halt(); this.rig.setPose('crouch', 6); this.status = '跟着跑累了，歇一会儿'; yield* this.wait(range(1, 2), () => { this.action.deep = 1; });
  },

  // —— 不打架的时候 ——  并排走一段，从趴着的朋友背上翻过去，跟着朋友去吃饭喝水。仓鼠独居，没有这些
  palWants() {
    if (this.pet.hamster) return { amble: 0, clamber: 0, sameMeal: 0 }; const L = this.pet.likes, n = this.need, T = this.temper();
    return { amble: 0.16 * (0.5 + 0.5 * L.explore) * (T.cling ? 1.6 : 1), clamber: this.lounger() ? 0.5 * (T.bold || T.greedy || T.quick ? 1.6 : 0.8) * (T.shy ? 0.3 : 1) : 0, sameMeal: this.diner() ? (T.cling || T.greedy ? 1.3 : 0.6) * (n.food < 0.9 || n.water < 0.9 ? 1 : 0.4) : 0 };
  },
  lounger() { return this.home.pets.find((o) => o !== this && o.lv === this.lv && ['loaf', 'pancake', 'sideRest'].includes(o.doing) && ['flop', 'splat'].includes(o.rig.goalName) && o.mode === 'still' && o.free && !o.rollTo && dist(o, this) < 6); },
  diner() { return this.home.pets.find((o) => o !== this && o.lv === this.lv && !o.held && ['eat', 'drink'].includes(o.doing) && o.status === { eat: '去吃饭', drink: '去喝水' }[o.doing] && dist(o, this) < 6 && this.find(o.doing).length > 0); },
  *sameMeal() {
    const o = this.diner(); if (!o) return yield* this.explore(); const what = o.doing; this.status = '跟着' + o.pet.name + { eat: '去吃饭', drink: '去喝水' }[what]; this.lookAt = o.rig.joint[0]; yield* this.wait(range(0.3, 0.7)); this.lookAt = null; yield* this[what]();
  },
  // 肩并肩走一段
  *amble() {
    const o = this.nearest(this.mates((q) => dist(q, this) < 7)); if (!o) return yield* this.explore(); this.status = '去找' + o.pet.name; const s = sideOf(o, this); if (!(yield* this.approach(o, this.r + o.r + 0.3, 1.2, [s, -s].flatMap((q) => [1.57, 1.9, 1.25].map((a) => o.h + q * a))))) return;
    yield* this.together(o, 'amble', function* (o, d) {
      const s = sideOf(o, this), W = 0.52 * (this.k + o.k), nav = this.nav, m = this.middleOf(o); let best = null; // 找一条两只并排都走得开的直路
      for (let a = 0; a < 6.28; a += 0.26) for (const L of [3.4, 2.4, 1.6]) { const at = (l, w) => ({ x: m.x + sin(a) * l - cos(a) * w * s, z: m.z + cos(a) * l + sin(a) * w * s }), ok = [0.5, 1, 1.5, 2, 2.6, 3.2, 3.8].every((l) => l > L + 0.6 || [W / 2, -W / 2].every((w) => { const p = at(l, w); return nav.clearance(p.x, p.z) > this.r + 0.06 && this.home.clearOf(this, p.x, p.z, o); })), v = L - 0.7 * abs(wrap(a - o.h)); if (ok && (!best || v > best.v)) best = { v, me: at(L, -W / 2), it: at(L, W / 2) }; }
      if (!best) return false; this.status = '和' + o.pet.name + '肩并肩散步'; o.status = '和' + this.pet.name + '肩并肩散步'; let there = 0; const walk = function* (p, q) { yield* p.goTo(q.x, q.z, { speed: 0.95, tries: 1, near: 0.12, until: () => !d.on }); there++; }; d.task = walk(o, best.it); yield* walk(this, best.me);
      for (let t = 0; there < 2 && d.on && t < 3;) t += yield; for (const p of [this, o]) p.rig.setPose('sniff', 5); yield* this.beat(range(0.8, 1.6), d, () => { this.lookAt = o.rig.joint[4]; }); this.lookAt = null; return d.on;
    });
  },
  // 朋友趴在路当中：前爪先搭上去，翻过去，在那边落地
  *clamber() {
    const o = this.lounger(); if (!o) return yield* this.explore(); this.status = '去找' + o.pet.name; const s = sideOf(o, this), X = this.nose + 0.4 * o.k; this.guest = o; let at = null;
    for (const q of [s, -s]) { const u = o.h + (q * PI) / 2, p = { x: o.c.x + sin(u) * X, z: o.c.z + cos(u) * X, h: u + PI }, e = { x: o.c.x - sin(u) * (this.rump + 0.5 * o.k), z: o.c.z - cos(u) * (this.rump + 0.5 * o.k) }; if ([p, e].every((v) => [this.front, 0, -0.7 * this.rump].every((l) => this.nav.clearance(v.x + sin(p.h) * l, v.z + cos(p.h) * l) > this.r && this.home.clearOf(this, v.x + sin(p.h) * l, v.z + cos(p.h) * l, o)))) { at = { p, e }; break; } }
    try { if (!at || !(yield* this.goTo(at.p.x, at.p.z, { speed: 1.3, near: 0.12, tries: 2, until: () => !this.lolling(o) }))) return; } finally { this.guest = null; } if (!this.lolling(o)) return;
    const was = o.status, pose = o.rig.goalName; yield* this.together(o, 'clamber', function* (o, d) {
      o.rig.setPose(pose, 4); o.shutTo = 0.4; o.status = was; yield* this.faceTo(o.c); if (!d.on) return false; this.status = '从' + o.pet.name + '背上翻过去'; o.status = '趴着没动，让' + this.pet.name + '从背上过去'; this.rig.setPose('press', 7);
      if (!(yield* this.beat(0.95, d, (t, dt) => { this.steer({ h: at.p.h }, dt, 0, 4); this.comeUp(o, this.grasp(o, -0.35, 0.3, -1.3, 1.3), dt, 2.2); this.lookAt = o.rig.joint[2]; }))) return false; this.action.paw = null; this.lookAt = null;
      const top = onSkin(o.rig, 0, 0).y - 0.02 * this.k, h = at.p.h, y0 = this.y0; o.action.sink = 0.5;
      yield* this.hop(o.c.x - sin(h) * 0.12 * this.k, top, o.c.z - cos(h) * 0.12 * this.k, h, 0.1 * this.k); this.busy = true; this.rig.setPose('crouch', 9); try { yield* this.wait(0.45, (t) => { o.shutTo = 0.75; o.rig.bob = -0.02 * o.k * sin(min(1, t / 0.45) * PI); }); } finally { this.busy = false; }
      yield* this.hop(at.e.x, y0, at.e.z, h, 0.1 * this.k); o.rig.bob = 0; if (!d.on) return false; o.lookAt = this.rig.joint[4]; o.shutTo = undefined; yield* this.beat(0.8, d); o.lookAt = null; d.next = () => o.lieOn(pose, was); return true;
    });
  },
  lolling(o) { return o.free && ['flop', 'splat'].includes(o.rig.goalName) && o.mode === 'still'; },
  *lieOn(pose, was) { this.status = was; this.rig.setPose(pose, 3); yield* this.wait(range(3, 6)); },
};
const floor2 = (t) => (t % 0.96 < 0.48 ? 0 : 1);
