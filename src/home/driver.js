// 鼠开小车：翻出围栏，绕到车后头，从小斜板上去，两只前爪扶着横杆站起来，开完倒着下来，吃掉碟子里那颗，再翻回窝里。
// 从翻出去到翻回来都算 busy，别的鼠不会来挤，也不能抱它。车在 car.js。
import { Vector3 } from 'three';
import { RIG, styleOf, tread } from './car.js';
import { SHORT } from './fat.js';
import { depth } from './body.js';
import { TREATS, treatMesh } from './treats.js';
import { clamp, ease, range, wrap } from './util.js';

const { sin, cos, min, max, abs, hypot, PI, atan2, random, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const LOW = [0.5, 0.82, 0.68, 0.34], HIGH = [1.2, 1.44, 1.4, 1.08]; // 屁股坐低、背拱起来、肩膀往前收：圆圆一团，别拉成长条。个头大的趴得低，小的直一点

// 站稳了是什么样：肩膀比横杆高一点点，两只手往前一伸正好握住。up 站得多直，j0 屁股那个关节在车上的 z
export function stance(pet) {
  const k = pet.scale, b = pet.body, J = b.joints, S = b.shoulder, want = RIG.bar - RIG.deck + 0.18 * k; let best = null;
  for (let up = 0; up <= 1.0001; up += 0.02) {
    const pitch = LOW.map((p, i) => mix(p, HIGH[i], up)), hip = mix(0.76, 1.06, up); let y = b.spineY * hip, z = 0; for (let i = 0; i < 3; i++) { const l = (J[i + 1] - J[i]) * (1 - SHORT); y += l * sin(pitch[i]); z += l * cos(pitch[i]); }
    const a = (pitch[2] + pitch[3]) / 2; y += S.y * cos(a) + S.z * sin(a); z += -S.y * sin(a) + S.z * cos(a); const e = abs(y * k - want); if (!best || e < best.e) best = { e, up, pitch, hip, y: y * k, z: z * k };
  }
  const reach = (S.upper + S.lower) * k * 0.9, dy = best.y - (RIG.bar - RIG.deck), dz = Math.sqrt(max(0.0004, reach * reach - dy * dy)); return { ...best, k, dz, grip: min(RIG.wide - 0.06, S.x * k * 1.15), j0: RIG.at - dz - best.z };
}

export const driver = {
  // asked：你叫它来的
  *drive(asked) {
    this.gait = null; // 去开车就好好走，不磨蹭
    const home = this.home, car = home.car; if (!car?.ready || (asked ? this.lv && !(yield* this.goDown()) : this.lv)) return; car.map(); let g = car.gate(this); if (!g) return;
    const S = styleOf(this.pet, this.index), k = this.k, Y = car.yard; this.status = '去开小木车';
    for (let n = 0; ; n++) { // 要起跳的地方有谁趴着：换一处，或者请它让让
      if (yield* this.goTo(g.x, g.zi, { speed: 1.6, near: 0.04, tries: asked ? 3 : 4 })) break; if (!car.ready || !asked || n > 3) return;
      for (const o of home.pets) if (o !== this && o.stands(0) && o.circles().some((c) => hypot(c.x - g.x, c.z - g.zi) < c.r + this.r)) o.giveWay({ out: true, land: { x: g.x, z: g.zi } }); yield* this.wait(0.8); g = car.gate(this); if (!g) return;
    }
    if (!car.ready) return; g.h = atan2(g.xo - this.c.x, g.zo - this.c.z);
    yield* this.face(g.h); if (abs(wrap(this.h - g.h)) > 0.35 || !car.ready) return;
    this.rig.setPose('sniff', 6); this.action.sniff = 1; this.lookAt = car.at(0, 0.8, 0.3); this.status = '隔着围栏看小木车'; yield* this.wait(S.bold ? 0.35 : 0.9); this.action.sniff = undefined; if (!car.ready) return; car.map(); if (car.walk.clearance(g.xo, g.zo) < this.r) return;
    car.rider = this; car.begin(S); const ride = (this.outing = { car, crossing: true, edge: g.e, in: 0, prev: null }); let done = false;
    try {
      // 翻出去
      this.busy = true; this.status = '翻过围栏'; this.lookAt = null; yield* this.wait(0.12); yield* this.vault(g.xo, car.y, g.zo); this.busy = true; this.rig.setPose('crouch', 12); yield* this.wait(0.2); this.rig.setPose('stand', 8);
      this.status = '往小木车那边走'; const h = Y.p.h; if (S.check && !asked) { const q = car.at(-0.84 - this.nose, 0, 0.2); if (car.reach(q.x, q.z, this.r + 0.1)) { yield* this.deskWalk(q.x, q.z, 1.2); yield* this.face(h + PI / 2); this.status = '先绕着小木车闻一遍'; this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = car.at(0, 0.3, 0.3); yield* this.wait(1.5); this.lookAt = null; this.action.sniff = undefined; } }
      const B = car.at(0, 0, -2.05); yield* this.deskWalk(B.x, B.z, S.bold ? 1.9 : 1.5); ride.crossing = false; if (S.wash) { this.status = '开车之前先洗把脸'; this.rig.setPose('groom', 6); yield* this.wait(1.6); this.rig.setPose('stand', 7); }
      yield* this.face(h); yield* this.square(Y.tail.x, Y.tail.z, h); if (S.check && asked) { this.status = '上车之前先闻一闻'; this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(0.9); this.action.sniff = undefined; this.rig.setPose('stand', 8); }
      // 上车：四只脚走上踏板，脑袋到横杆跟前，再站起来
      this.status = '爬上小木车'; const P = (ride.pose = stance(this.pet)), off = (this.mid - this.J[0]) * k, end = P.j0 + off, near = min(end, RIG.at - 0.1 - this.nose); ride.z = -1.7; ride.up = 0; ride.lean = ride.nod = ride.slump = 0; this.action.surface = (x, z) => this.deckAt(x, z); this.riding = true;
      yield* this.glide(near, 0, (near + 1.7) / (1.15 * k * (S.bold ? 1.4 : 1)), 0.4); this.say('place', 0.16); if (!S.bold) yield* this.wait(0.25, (t, dt) => this.aboard(dt)); yield* this.glide(end, 1, S.bold ? 0.8 : 1.1); yield* this.wait(0.3, (t, dt) => this.aboard(dt));
      // 开
      this.status = '开着小木车'; ride.on = true; let stop = 0, spent = 0, last = 0, naps = 0, look = 0, still = 0; for (let t = 0; t < 110;) {
        const dt = yield; t += dt; if (stop > 0) { stop -= dt; if (stop <= 0) this.status = '开着小木车'; } const lead = !!car.hand && !car.homeward; if (t > 55 || car.ledFor >= S.lead) car.homeward = true;
        spent += car.pace * dt; if (!lead && !car.tail && stop <= 0) {
          if (S.flop && naps < 2 && spent - last > 2.6) { last = spent; naps++; stop = range(2.6, 3.6); this.status = '开了两步，趴在横杆上歇着'; } if (S.sway && spent - last > 2.7) { last = spent; stop = 1.5; this.status = '停下来晃晃头，看看路'; }
        } else if (lead) stop = min(stop, S.flop ? (stop > 0.6 ? 0.95 : 0) : 0); // 趴着的听见你叫，一会儿就起来
        const flop = S.flop && stop > 0; ride.slump += ((flop ? 1 : 0) - ride.slump) * (1 - exp(-dt * 3)); this.shutTo = flop ? 0.7 : undefined; ride.nod = S.sway && stop > 0 ? sin(stop * 7) * min(1, stop * 3) : ride.nod * exp(-dt * 6);
        if (lead && !flop) this.status = '跟着你指的方向开'; else if (!lead && stop <= 0 && this.status[0] === '跟') this.status = '开着小木车';
        const end = car.step(dt, stop > 0), v = car.pace, ahead = car.at(car.turned * 1.8, 0.5, 3.2, ride.see ||= new Vector3()); look += dt;
        this.lookAt = S.greedy ? { x: Y.dish.x, y: car.y + 0.1, z: Y.dish.z } : S.eye && look % 5 > 3.2 ? home.eye() : ahead; const lean = clamp(car.turned * v * v * 0.62, -1, 1) * S.lean; ride.lean += (lean - ride.lean) * (1 - exp(-dt * 6)); this.aboard(dt); if (end) break;
        still = stop > 0 || v > 0.02 || hypot(car.pos.x - Y.p.x, car.pos.z - Y.p.z) > 0.05 ? 0 : still + dt; if (still > 4) break; // 还停在原处，一步也开不出去：不在车上干站着，下来吃零食
      }
      // 下车：四只脚着地，倒着退下来
      ride.on = false; ride.spent = true; this.lookAt = null; this.shutTo = undefined; car.steerTo(0, 1); this.status = '倒着下车'; for (let t = 0; t < 0.35;) { const dt = yield; t += dt; ride.lean *= exp(-dt * 9); ride.slump *= exp(-dt * 9); car.steerTo(0, dt); car.place(); this.aboard(dt); }
      yield* this.glide(near, 0, 0.8); yield* this.glide(-1.7, 0, (near + 1.7) / (0.95 * k), 0.4); this.riding = false; this.action.paw = this.action.hind = this.action.belt = this.action.surface = null; this.pitch = this.pitchTo = 0; this.c.y = car.y; this.rig.setPose('stand', 8); done = true;
      // 碟子里那颗
      this.status = '去吃碟子里那颗'; const D = Y.dish; yield* this.face(atan2(D.x - this.c.x, D.z - this.c.z)); this.rig.setPose('bowl', 8); this.action.sniff = 1; this.action.mouth = { x: D.x, y: car.y + 0.09, z: D.z }; this.reachOut = true;
      for (let t = 0; t < 2;) { t += yield; const m = this.rig.mouthPoint(); if (hypot(m.x - D.x, m.z - D.z) < 0.14 * k && m.y - car.y < 0.24 * k) break; } this.action.mouth = null; this.reachOut = false; this.action.sniff = undefined;
      const kind = car.take(); if (kind) { const T = TREATS[kind]; this.hold(treatMesh(kind, 1), true, T.s[2]); this.rig.setPose('stand', 7); yield* this.wait(0.35); this.prop?.scale.set(...T.s).divideScalar(k); this.hold(this.prop, false, T.s[2] * k); this.prop.scale.set(...T.s).divideScalar(k); this.status = '抱着' + T.name + '啃'; this.rig.setPose('sit', 7); this.say('gnaw', 0.6); const m = this.prop, s0 = m.scale.clone(); yield* this.wait(3.2, (t) => m.scale.copy(s0).multiplyScalar(max(0.25, 1 - t / 3.4))); this.drop(); this.need.food = min(1, this.need.food + 0.08); }
      this.need.fun = 1; this.need.energy = max(0, this.need.energy - 0.06); this.tell('drive', { led: car.led }); this.rig.setPose('stand', 7);
      yield* this.homeward(g);
    } finally { if (!done) car.pace = 0; this.riding = false; this.outing = null; this.lookAt = null; this.shutTo = undefined; const a = this.action; a.paw = a.hind = a.belt = a.surface = a.mouth = null; a.bank = 0; this.reachOut = false; this.pitchTo = 0; this.busy = false; this.rig.goal = this.rig.goalName === 'helm' ? (this.rig.setPose('stand', 8), this.rig.goal) : this.rig.goal; if (car.rider === this) car.free0(); }
    if (home.pets.length > 1 && random() < 0.6) { this.status = '抖了抖毛'; yield* this.shakeOff(0.7); }
  },
  // 翻围栏：先往上蹿，前半截抬着头过去，落的时候头朝下
  *vault(x, y, z) {
    const a = this.c.clone(), d = hypot(x - a.x, z - a.z), T = 0.6 + 0.14 * d; this.rig.setPose('crouch', 14); this.rig.load = 1; yield* this.wait(0.2); this.rig.load = 0; this.rig.setPose('stand', 10);
    for (let t = 0; t < 1;) { t = min(1, t + (yield) / T); const e = ease(clamp((t - 0.1) / 0.8, 0, 1)), up = 4 * t * (1 - t); this.c.set(a.x + (x - a.x) * e, a.y + (y - a.y) * e + 1.95 * up, a.z + (z - a.z) * e); this.pitchTo = t > 0.95 ? 0 : 0.85 * cos(PI * t) * min(1, t * 7) * min(1, (1 - t) * 6); this.action.air = min(1, sin(PI * t) * 1.8); }
    this.pitchTo = 0; this.action.air = 0; this.c.set(x, y, z);
  },
  // 楼上的先下楼
  *goDown() { const s = this.home.middle(0); this.status = '下楼去开小木车'; return yield* this.goTo(s.x, s.z, { speed: 1.7, near: 0.8, lv: 0, tries: 4 }); },
  // 桌面上走到一处：绕开桌上的东西和停着的车
  *deskWalk(x, z, speed) {
    const { car } = this.outing, v = speed * this.k * (this.pet.tempo || 1);
    for (let n = 0; n < 4 && hypot(x - this.c.x, z - this.c.z) > 0.2; n++) {
      const L = car.path(this.c, { x, z }, this.r) || [this.c, { x, z }]; const { h, rest } = this.ahead(L); for (const q of rest) q.y = car.y; // 走不通的落脚处 gate 早就不要了
      this.rig.setPose('stand', 8); if (abs(wrap(h - this.h)) > 0.3 || rest.length < 1) yield* this.face(h, 1.2); if (!rest.length) break;
      yield* this.run(rest, v, { yieldTo: false }); this.c.y = car.y;
    }
  },
  // 最后差的一点点：小步挪正
  *square(x, z, h) { for (let t = 0; t < 1.6;) { const dx = x - this.c.x, dz = z - this.c.z, d = hypot(dx, dz), a = wrap(h - this.h); if (d < 0.01 && abs(a) < 0.01) break; const dt = yield; t += dt; const m = min(1, (1.1 * this.k * dt) / (d || 1)); this.c.x += dx * m; this.c.z += dz * m; this.h += clamp(a, -1.8 * dt, 1.8 * dt); } this.c.x = x; this.c.z = z; this.h = h; },
  // 沿车身从现在的地方挪到 z，同时站起来或趴下
  *glide(z, up, T, soft = 1) { const r = this.outing, a = r.z, b = r.up; T = max(0.2, T); yield* this.wait(T, (t, dt) => { const q = min(1, t / T), e = mix(q, ease(q), soft); r.z = mix(a, z, up === b ? e : up > b ? ease(clamp(q * 1.7 - 0.7, 0, 1)) : ease(clamp(q * 1.6, 0, 1))); r.up = mix(b, up, up > b ? ease(clamp(q * 1.4, 0, 1)) : ease(clamp(q * 1.4 - 0.4, 0, 1))); this.aboard(dt); }); },
  // 踩的地方多高
  deckAt(x, z) { const { car } = this.outing || {}; if (!car) return this.c.y; const [a, b] = car.local(x, z); return car.y + (abs(a) < 0.47 && b < 0.76 ? tread(b) : 0); },
  // 每帧：人在车上哪儿、站得多直，手脚各归各位
  aboard(dt) {
    const r = this.outing, { car, up } = r, P = r.pose, k = this.k, a = this.action, rig = this.rig, J = this.J, w = r.slump || 0, V = (r.v ||= new Vector3()), p = car.pos;
    // 胸口快贴上横杆了就往后让一点，站直了再凑回来
    let hit = -1; if (up > 0.3) for (const x of [0, 0.16, -0.16]) { car.at(x, RIG.bar, RIG.at, V); hit = max(hit, depth(rig, V.x, V.y, V.z) + RIG.thick + (0.07 * k - 0.018) * (1 - 0.7 * w)); } r.back = clamp((r.back || 0) + (hit > 0 ? min(hit * 34, 4) : hit < -0.03 ? -0.35 : 0) * dt, 0, 0.34);
    const zc = r.z - r.back; car.at(0, 0, zc, V); const z0 = zc - (this.mid - J[0]) * k, z4 = zc + (J[4] - this.mid) * k, y0 = tread(z0), y4 = tread(min(z4, 0.6)), t = (y4 - y0) / (z4 - z0); this.pitch = this.pitchTo = Math.asin(clamp(t, -0.6, 0.6)) * (1 - up); this.c.set(V.x, car.y + mix(y0 + sin(this.pitch) * (this.mid - J[0]) * k, y0, up), V.z); this.h = p.h; this.bend = 0; this.bendTo = 0;
    // 身子
    const q = (r.goal ||= { yaw: [0, 0, 0, 0], pitch: [0, 0, 0, 0], shut: undefined }), e = r.lean * up; q.hip = mix(1, P.hip - 0.09 * w, up); q.head = mix(0.05, 0.08 - 0.3 * w, up); for (let i = 0; i < 4; i++) q.pitch[i] = mix([0, 0, 0.02, 0.05][i], P.pitch[i] - (i === 3 ? 0.1 * w : 0), up); q.yaw[1] = (0.2 * e) / (rig.mirror || 1); q.yaw[2] = (0.05 * e) / (rig.mirror || 1); q.hands = up > 0.25 ? 'chest' : 'ground'; rig.goal = q; rig.goalName = 'helm'; rig.poseSpeed = 16; a.steep = 1.2; a.poise = up; a.plump = up; a.bank = -0.05 * e; rig.tilt += (-0.22 * e + 0.3 * (r.nod || 0) - rig.tilt) * (1 - exp(-dt * 10));
    // 后脚踩定在踏板上，车走它也跟着走
    const was = r.prev; r.prev = { ...p }; const c = cos(p.h - (was?.h ?? p.h)), s = sin(p.h - (was?.h ?? p.h)); a.belt = was && (was.x !== p.x || was.z !== p.z || was.h !== p.h) ? (at) => { const dx = at.x - was.x, dz = at.z - was.z; at.x = p.x + dx * c + dz * s; at.z = p.z - dx * s + dz * c; } : null;
    if (up > 0.85) { const x = this.pet.body.hip.x * 1.12 * k, L = (r.feet ||= [new Vector3(), new Vector3()]); for (const i of [0, 1]) car.at((i ? 1 : -1) * x, RIG.deck, P.j0 + 0.06 * k, L[i]); a.hind = L; } else a.hind = null;
    // 前爪：够得着了就搭上去，指头扣过横杆
    if (up > 0.55) { const L = (r.hands ||= [0, 1].map(() => ({ dir: new Vector3(), up: new Vector3() }))), n = sin(p.h + car.swing), m = cos(p.h + car.swing), sw = car.swing; L.forEach((o, i) => { const g = (i ? 1 : -1) * P.grip; car.at(g * cos(sw), RIG.bar + RIG.thick + 0.004 - 0.012 * k, RIG.at - g * sin(sw), V); o.x = V.x; o.y = V.y; o.z = V.z; o.dir.set(n, -0.38, m).normalize(); o.up.set(n * 0.36, 1, m * 0.36).normalize(); }); a.paw = L; } else a.paw = null;
  },
  // 吃完了回窝：走到围栏外头，等里头落脚的地方空了，跳回去
  *homeward(g) {
    const { home, outing: ride } = this, { car } = ride; this.status = '往窝里走'; yield* this.deskWalk(g.xo, g.zo, 1.5); yield* this.face(atan2(g.x - this.c.x, g.zi - this.c.z)); ride.crossing = true;
    let to = null; const f = { out: true, land: { x: g.x, z: g.zi } }; this.rig.setPose('sniff', 6); this.lookAt = { x: g.x, y: 0.3, z: g.zi };
    for (let t = 0, ask = 0; t < 9;) { if (home.navs[0].clearance(g.x, g.zi) > this.r * 0.7 && home.clearOf(this, g.x, g.zi)) { to = g; break; } if (t >= ask) { ask = t + 2.2; for (const o of home.pets) if (o !== this && o.circles().some((c) => hypot(c.x - g.x, c.z - g.zi) < c.r + this.r)) o.giveWay(f); } t += yield; }
    if (!to) { const q = car.gate(this); to = q && home.clearOf(this, q.x, q.zi) ? q : g; if (to !== g) { this.lookAt = null; yield* this.deskWalk(to.xo, to.zo, 1.5); yield* this.face(atan2(to.x - this.c.x, to.zi - this.c.z)); } }
    this.lookAt = null; this.status = '跳回窝里'; this.busy = true; yield* this.vault(to.x, this.y0, to.zi); this.c.y = this.y0; this.outing = null; this.over = { y: car.y, x: to.x, z: to.zo }; this.say('rustle', 0.35); this.rig.setPose('crouch', 12); yield* this.wait(0.3); this.rig.setPose('stand', 8);
  },
  // 尾巴：在车上搭着踏板，在外头拖在桌上，翻围栏的时候从上沿过
  tripFloor(x, z) { const { car, edge, crossing } = this.outing, H = this.home, y0 = H.plan?.edgeOf?.(0); return car.out(x, z) > (H.flat || !y0 ? edge : edge - 0.05) ? car.y : crossing ? 0 : car.y; },
  tripTail(v, r) {
    const { car, edge, crossing } = this.outing, d = car.out(v.x, v.z) - edge; if (crossing) { if (d > -r && d < 0.24 + r) v.y = max(v.y, (this.home.plan?.fence || 1.135) + 0.005 + r); else if (d <= -r) v.y = max(v.y, r); } else if (d < 0.26 + r) v[car.plan.side ? 'x' : 'z'] = edge + 0.26 + r;
    const [x, z] = car.local(v.x, v.z); if (abs(x) < CARW + r && z > RIG.ramp[0] - r && z < 1.28 + r) { const top = (abs(x) > 0.42 ? (z > -0.27 && z < 0.27 && abs(x) > 0.46 ? 0.48 : 0.36) : tread(max(z, RIG.ramp[0] + 0.01))) + r + 0.01; v.y = max(v.y, car.y + top); }
    v.y = max(v.y, d > 0 || !crossing ? car.y + r : r);
  },
};
const CARW = 0.6;
