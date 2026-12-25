// 鼠开小车：翻出围栏，绕到车后头，从小斜板上去，两只前爪扶着横杆站起来，开完倒着下来，吃掉碟子里那颗，再翻回窝里。
// 从翻出去到翻回来都算 busy，别的鼠不会来挤，也不能抱它。车在 car.js。
import { Vector3 } from 'three';
import { RIG, styleOf, tread } from './car.js';
import { SHORT } from './fat.js';
import { depth } from './body.js';
import { brow, drape } from './over.js';
import { boarding } from './board.js';
import { TREATS, treatMesh } from './treats.js';
import { CALL, PLAY, MORE, STAY } from './car-goto.js';
import { PLACE, there } from './driver-there.js';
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
  ...boarding,
  // asked：你叫它来的
  *drive(asked) {
    this.gait = null; // 去开车就好好走，不磨蹭
    const home = this.home, car = home.car; if (!car?.ready || (asked ? this.lv && !(yield* this.goDown()) : this.lv)) return; car.map(); let g = car.gate(this); if (!g) return;
    const S = styleOf(this.pet, this.index), k = this.k, Y = car.yard; this.status = '去开小木车';
    let by = 0; const beside = () => (by = hypot(g.x - this.c.x, g.zi - this.c.z) < 0.5 ? by + this.dt : 0) > 1.6; // 就差小半步，鼻子先顶着旁边的家具了：不原地干蹭，转过身来挪那一点
    for (let n = 0; ; n++) { // 要翻的地方有谁趴着：换一处，或者请它让让
      if (yield* this.goTo(g.x, g.zi, { speed: 1.6, near: 0.04, tries: asked ? 3 : 4, until: beside })) break; if (!car.ready || !asked || n > 3) return;
      for (const o of home.pets) if (o !== this && o.stands(0) && o.circles().some((c) => hypot(c.x - g.x, c.z - g.zi) < c.r + this.r)) o.giveWay({ out: true, land: { x: g.x, z: g.zi } }); yield* this.wait(0.8); g = car.gate(this); if (!g) return;
    }
    if (!car.ready) return;
    yield* this.face(g.h); if (abs(wrap(this.h - g.h)) > 0.35 || !car.ready) return; yield* this.square(g.x, g.zi, g.h); for (let t = 0, ask = 0; t < 5; t += yield) if (t >= ask) { ask = t + 0.8; if (!this.shoo({ x: g.x, z: g.zi })) break; }
    this.rig.setPose('sniff', 6); this.action.sniff = 1; this.lookAt = car.at(0, 0.8, 0.3); this.status = '隔着围栏看小木车'; yield* this.wait(S.bold ? 0.35 : 0.9); this.action.sniff = undefined; if (!car.ready) return; car.map(); if (car.walk.clearance(g.xo, g.zo) < this.r) return;
    car.rider = this; car.begin(S); const ride = (this.outing = { car, crossing: true, edge: g.e, over: g, in: 0, prev: null }); let done = false;
    try {
      // 翻出去
      this.busy = true; this.status = '翻过围栏'; this.lookAt = null; if (!(yield* this.crossRail(g.w, g.F, g.out, false, { bold: S.bold }))) return;
      this.status = '往小木车那边走'; const h = Y.p.h; if (S.check && !asked) { const q = car.at(-0.84 - this.nose, 0, 0.2); if (car.reach(q.x, q.z, this.r + 0.1)) { yield* this.deskWalk(q.x, q.z, 1.2); yield* this.face(h + PI / 2); this.status = '先绕着小木车闻一遍'; this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = car.at(0, 0.3, 0.3); yield* this.wait(1.5); this.lookAt = null; this.action.sniff = undefined; } }
      const B = car.at(0, 0, -2.05); yield* this.deskWalk(B.x, B.z, S.bold ? 1.9 : 1.5); ride.crossing = false; if (S.wash) { this.status = '开车之前先洗把脸'; this.rig.setPose('groom', 6); yield* this.wait(1.6); this.rig.setPose('stand', 7); }
      yield* this.face(h); yield* this.square(Y.tail.x, Y.tail.z, h); if (S.check && asked) { this.status = '上车之前先闻一闻'; this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(0.9); this.action.sniff = undefined; this.rig.setPose('stand', 8); }
      // 上车：四只脚走上踏板，脑袋到横杆跟前，再站起来
      this.status = '爬上小木车'; const P = (ride.pose = stance(this.pet)), off = (this.mid - this.J[0]) * k, end = P.j0 + off, near = min(end, RIG.at - 0.1 - this.nose); ride.z = -1.7; ride.up = 0; ride.lean = ride.nod = ride.slump = 0; this.action.surface = (x, z) => this.deckAt(x, z); this.riding = true;
      yield* this.glide(near, 0, (near + 1.7) / (1.15 * k * (S.bold ? 1.4 : 1)), 0.4); this.say('place', 0.16); if (!S.bold) yield* this.wait(0.25, (t, dt) => this.aboard(dt)); yield* this.tiptoe(P.j0 + 0.06 * k, 1, S.bold ? 0.21 : 0.27); ride.z = end; yield* this.wait(0.3, (t, dt) => this.aboard(dt));
      // 开
      this.status = '开着小木车'; ride.on = true; const go = car.trip, most = PLAY + MORE * S.lead, side = (a) => car.at(3 * a, 0.7, 1.6, ride.aside ||= new Vector3()); let stop = 0, spent = 0, last = 0, naps = 0, look = 0, still = 0, until = 55; for (let t = 0; t < most + 150;) {
        const dt = yield; t += dt; if (stop > 0) { stop -= dt; if (stop <= 0) this.status = '开着小木车'; } if (car.hand && car.homeward && go.sent && !go.tired && car.ledFor < S.lead) { car.homeward = false; until = max(until, t + 12); } const lead = !!car.hand && !car.homeward;
        // 你给了地方：去的路上不掉头回家；到了停一会儿，等不到你再点就回去。陪你开得久了，把手上这趟开完才说想回去
        const at = go.mode === 'there' ? there(S, go.since, { at: go.spot, eye: home.eye(), side, dish: { x: Y.dish.x, y: car.y + 0.1, z: Y.dish.z }, thing: go.goal.thing?.key, pen: go.goal.thing?.pen, host: car.host }) : null; if (go.on) { until = max(until, t + 1); if (t > most) go.tired = true; if (at && go.since > (go.goal.thing?.pen ? CALL : go.tired ? 6.5 : STAY)) { if (go.tired) go.word = { k: 'enough' }; go.leave(); } } else if (t > until || car.ledFor >= S.lead) car.homeward = true;
        spent += car.pace * dt; if (!lead && !go.on && !car.tail && stop <= 0) {
          if (S.flop && naps < 2 && spent - last > 2.6) { last = spent; naps++; stop = range(2.6, 3.6); this.status = '开了两步，趴在横杆上歇着'; } if (S.sway && spent - last > 2.7) { last = spent; stop = 1.5; this.status = '停下来晃晃头，看看路'; }
        } else if (lead || go.on) stop = min(stop, S.flop ? (stop > 0.6 ? 0.95 : 0) : 0); // 趴着的听见你叫，一会儿就起来
        const flop = S.flop && stop > 0; ride.slump += ((at ? at.slump : flop ? 1 : 0) - ride.slump) * (1 - exp(-dt * 3)); this.shutTo = at ? at.shut : flop ? 0.7 : undefined; this.action.sniff = at?.sniff; ride.nod = at ? ride.nod + (at.nod - ride.nod) * (1 - exp(-dt * 6)) : S.sway && stop > 0 ? sin(stop * 7) * min(1, stop * 3) : ride.nod * exp(-dt * 6);
        if (at) this.status = at.status; else if (go.on && !flop) this.status = go.mode === 'go' ? (go.goal.thing && PLACE[go.goal.thing.key] ? `往${PLACE[go.goal.thing.key]}${go.goal.thing.pen ? '' : '那边'}开` : '往小旗子那边开') : '听见你说的了，看看往哪儿走'; else if (lead && !flop) this.status = '跟着你指的方向开'; else if (car.homeward && go.sent && stop <= 0) this.status = go.tired ? '惦记着小碟子里的零食，往回开' : '往停车的地方开'; else if (!lead && stop <= 0 && this.status[0] === '跟') this.status = '开着小木车';
        const end = car.step(dt, stop > 0), v = car.pace, ahead = car.at(car.turned * 1.8, 0.5, 3.2, ride.see ||= new Vector3()); look += dt;
        this.lookAt = at ? at.look : go.mode === 'go' ? (hypot(go.goal.x - car.pos.x, go.goal.z - car.pos.z) < 4 ? go.spot : ahead) : S.greedy ? { x: Y.dish.x, y: car.y + 0.1, z: Y.dish.z } : S.eye && look % 5 > 3.2 ? home.eye() : ahead; const lean = clamp(car.turned * v * v * 0.62, -1, 1) * S.lean; ride.lean += (lean - ride.lean) * (1 - exp(-dt * 6)); this.aboard(dt); if (end) break;
        still = go.on || stop > 0 || v > 0.02 || hypot(car.pos.x - Y.p.x, car.pos.z - Y.p.z) > 0.05 ? 0 : still + dt; if (still > 4) break; // 还停在原处，一步也开不出去：不在车上干站着，下来吃零食
      }
      // 下车：四只脚着地，倒着退下来
      ride.on = false; ride.spent = true; go.drop(); this.action.sniff = undefined; this.lookAt = null; this.shutTo = undefined; car.steerTo(0, 1); this.status = '倒着下车'; for (let t = 0; t < 0.35;) { const dt = yield; t += dt; ride.lean *= exp(-dt * 9); ride.slump *= exp(-dt * 9); car.steerTo(0, dt); car.place(); this.aboard(dt); }
      yield* this.tiptoe(near - off + 0.06 * k, 0, 0.25); yield* this.glide(-1.7, 0, (near + 1.7) / (0.95 * k), 0.4); this.riding = false; this.action.paw = this.action.hind = this.action.belt = this.action.surface = null; this.pitch = this.pitchTo = 0; this.c.y = car.y; this.rig.setPose('stand', 8); done = true;
      // 碟子里那颗
      this.status = '去吃碟子里那颗'; const D = Y.dish; yield* this.face(atan2(D.x - this.c.x, D.z - this.c.z)); this.rig.setPose('bowl', 8); this.action.sniff = 1; this.action.mouth = { x: D.x, y: car.y + 0.09, z: D.z }; this.reachOut = true;
      for (let t = 0; t < 2;) { t += yield; const m = this.rig.mouthPoint(); if (hypot(m.x - D.x, m.z - D.z) < 0.14 * k && m.y - car.y < 0.24 * k) break; } this.action.mouth = null; this.reachOut = false; this.action.sniff = undefined;
      const kind = car.take(); if (kind) { const T = TREATS[kind]; this.hold(treatMesh(kind, 1), true, T.s[2]); this.rig.setPose('stand', 7); yield* this.wait(0.35); this.prop?.scale.set(...T.s).divideScalar(k); this.hold(this.prop, false, T.s[2] * k); this.prop.scale.set(...T.s).divideScalar(k); this.status = '抱着' + T.name + '啃'; this.rig.setPose('sit', 7); this.say('gnaw', 0.6); const m = this.prop, s0 = m.scale.clone(); yield* this.wait(3.2, (t) => m.scale.copy(s0).multiplyScalar(max(0.25, 1 - t / 3.4))); this.drop(); this.need.food = min(1, this.need.food + 0.08); }
      this.need.fun = 1; this.need.energy = max(0, this.need.energy - 0.06); this.tell('drive', { led: car.led, how: go.trips ? ['flag'] : [] }); this.rig.setPose('stand', 7);
      yield* this.homeward(g);
    } finally { if (!done) car.pace = 0; this.riding = false; this.outing = null; this.lookAt = null; this.shutTo = undefined; const a = this.action; a.paw = a.hind = a.belt = a.surface = a.mouth = null; a.bank = 0; this.reachOut = false; this.pitchTo = 0; this.busy = false; this.rig.goal = this.rig.goalName === 'helm' ? (this.rig.setPose('stand', 8), this.rig.goal) : this.rig.goal; if (car.rider === this) car.free0(); }
    if (home.pets.length > 1 && random() < 0.6) { this.status = '抖了抖毛'; yield* this.shakeOff(0.7); }
  },
  // 楼上的先下楼
  *goDown() { const s = this.home.middle(0); this.status = '下楼去开小木车'; return yield* this.goTo(s.x, s.z, { speed: 1.7, near: 0.8, lv: 0, tries: 4 }); },
  // 桌面上走到一处：绕开桌上的东西和停着的车
  *deskWalk(x, z, speed) {
    const { car } = this.outing, v = speed * this.k * (this.pet.tempo || 1);
    for (let n = 0; n < 4 && hypot(x - this.c.x, z - this.c.z) > (n ? 0.2 : 0.42); n++) { // 本来就差一两步的不特意转过去走，后面 square 挪正
      const way = car.path(this.c, { x, z }, this.r), L = way?.length > 1 ? way : [this.c, { x, z }]; const { h, rest } = this.ahead(L); for (const q of rest) q.y = car.y; // 走不通的落脚处 gate 早就不要了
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
    const r = this.outing, { car, up } = r, P = r.pose, k = this.k, a = this.action, rig = this.rig, J = this.J, w = r.slump || 0, V = (r.v ||= new Vector3()), p = car.pos; if (r.spent) a.trail = 1; /* 倒着退下来，尾巴往后捋着，不压到肚子底下 */
    // 胸口快贴上横杆了就往后让一点，站直了再凑回来
    let hit = -1; if (up > 0.3) for (const x of [0, 0.16, -0.16]) { car.at(x, RIG.bar, RIG.at, V); hit = max(hit, depth(rig, V.x, V.y, V.z) + RIG.thick + (0.07 * k - 0.018 + (r.treads ? 0.13 * max(0, k - 0.85) : 0)) * (1 - 0.7 * w)); } r.back = clamp((r.back || 0) + (hit > 0 ? min(hit * 34, 4) : hit < -0.03 ? -0.35 : 0) * dt, 0, 0.34);
    const zc = r.z - r.back; car.at(0, 0, zc, V); const z0 = zc - (this.mid - J[0]) * k, z4 = zc + (J[4] - this.mid) * k, y0 = r.base ?? tread(z0), y4 = tread(min(z4, 0.6)), t = (y4 - y0) / (z4 - z0); this.pitch = this.pitchTo = Math.asin(clamp(t, -0.6, 0.6)) * (1 - up); this.c.set(V.x, car.y + mix(y0 + sin(this.pitch) * (this.mid - J[0]) * k, y0, up), V.z); this.h = p.h; this.bend = 0; this.bendTo = 0;
    // 身子
    const q = (r.goal ||= { yaw: [0, 0, 0, 0], pitch: [0, 0, 0, 0], shut: undefined }), e = r.lean * up; q.hip = mix(1, P.hip - 0.09 * w, up); q.head = mix(0.05, 0.08 - 0.3 * w, up); for (let i = 0; i < 4; i++) q.pitch[i] = mix([0, 0, 0.02, 0.05][i], P.pitch[i] - (i === 3 ? 0.1 * w : 0), up); q.yaw[1] = (0.2 * e) / (rig.mirror || 1); q.yaw[2] = (0.05 * e) / (rig.mirror || 1); q.hands = up > 0.25 ? 'chest' : 'ground'; rig.goal = q; rig.goalName = 'helm'; rig.poseSpeed = 16; a.steep = 1.2; a.poise = r.spent ? 0 : up; a.plump = up; a.bank = -0.05 * e; rig.tilt += (-0.22 * e + 0.3 * (r.nod || 0) - rig.tilt) * (1 - exp(-dt * 10));
    // 后脚踩定在踏板上，车走它也跟着走
    const was = r.prev; r.prev = { ...p }; const c = cos(p.h - (was?.h ?? p.h)), s = sin(p.h - (was?.h ?? p.h)); a.belt = was && (was.x !== p.x || was.z !== p.z || was.h !== p.h) ? (at) => { const dx = at.x - was.x, dz = at.z - was.z; at.x = p.x + dx * c + dz * s; at.z = p.z - dx * s + dz * c; } : null;
    if (up > 0.85 && !r.treads) { const x = this.pet.body.hip.x * 1.12 * k, L = (r.feet ||= [new Vector3(), new Vector3()]); for (const i of [0, 1]) car.at((i ? 1 : -1) * x, RIG.deck, P.j0 + 0.06 * k, L[i]); a.hind = L; } else a.hind = null;
    // 前爪：够得着了就搭上去，指头扣过横杆
    if (up > 0.55 && r.z > P.j0 + (this.mid - J[0]) * k - 0.42 * k) { const L = (r.hands ||= [0, 1].map(() => ({ dir: new Vector3(), up: new Vector3() }))), n = sin(p.h + car.swing), m = cos(p.h + car.swing), sw = car.swing; L.forEach((o, i) => { const g = (i ? 1 : -1) * P.grip; car.at(g * cos(sw), RIG.bar + RIG.thick + 0.004 - 0.012 * k, RIG.at - g * sin(sw), V); o.x = V.x; o.y = V.y; o.z = V.z; o.dir.set(n, -0.38, m).normalize(); o.up.set(n * 0.36, 1, m * 0.36).normalize(); }); a.paw = L; } else a.paw = null;
  },
  // 吃完了回窝：走到围栏外头，等里头落脚的地方空了，再翻回去
  *homeward(g) {
    const { home, outing: ride } = this, { car } = ride; this.status = '往窝里走'; yield* this.deskWalk(g.xo, g.zo, 1.5); yield* this.face(g.h + PI);
    let to = null; this.rig.setPose('sniff', 6); this.lookAt = { x: g.x, y: 0.3, z: g.zi };
    const taken = (to) => home.navs[0].clearance(to.x, to.zi) <= this.r * 0.7 || !home.clearOf(this, to.x, to.zi), shoo = (to) => this.shoo({ x: to.x, z: to.zi });
    for (let t = 0, ask = 0; t < 9;) { if (!taken(g)) { to = g; break; } if (t >= ask) { ask = t + 2.2; shoo(g); } t += yield; }
    if (!to) { const q = car.gate(this); to = q && home.clearOf(this, q.x, q.zi) ? q : g; if (to !== g) { this.lookAt = null; yield* this.deskWalk(to.xo, to.zo, 1.5); yield* this.face(to.h + PI); } }
    this.lookAt = null; this.status = '翻回窝里'; yield* this.square(to.xo, to.zo, to.h + PI); ride.edge = to.e; ride.over = to; ride.crossing = true; this.busy = true; let ask = 0;
    if (!(yield* this.crossRail(to.w, to.F, to.d, true, { bold: styleOf(this.pet, this.index).bold, clear: (t) => { const wait = taken(to); if (wait && t >= ask) { ask = t + 2.2; shoo(to); } return !wait; } }))) this.put(to.x, to.zi, to.h + PI);
    this.c.y = this.y0; this.outing = null; this.over = { y: car.y, x: to.x, z: to.zo }; this.say('rustle', 0.35); yield* this.wait(0.2);
  },
  // 尾巴：在车上搭着踏板，在外头拖在桌上，翻围栏的时候从上沿过
  tripFloor(x, z) { const { car, edge, crossing } = this.outing, H = this.home, y0 = H.plan?.edgeOf?.(0); return car.out(x, z) > (H.flat || !y0 ? edge : edge - 0.05) ? car.y : crossing ? 0 : car.y; },
  tripTail(v, r, q) {
    const { car, edge, crossing, over: { w, F } } = this.outing, d = car.out(v.x, v.z) - edge; if (crossing) { const at = (p) => (p.x - w.x) * sin(w.h) + (p.z - w.z) * cos(w.h), o = at(v); v.y = max(v.y, brow(F, o, r)); if (q) v.y = drape(F, at(q), q.y, o, v.y, r); } else if (d < 0.26 + r) v[car.plan.side ? 'x' : 'z'] = edge + 0.26 + r;
    const [x, z] = car.local(v.x, v.z); if (abs(x) < CARW + r && z > RIG.ramp[0] - r && z < 1.28 + r) { const top = (abs(x) > 0.42 ? (z > -0.27 && z < 0.27 && abs(x) > 0.46 ? 0.48 : 0.36) : tread(max(z, RIG.ramp[0] + 0.01))) + r + 0.01; v.y = max(v.y, car.y + top); }
    v.y = max(v.y, d > 0 || !crossing ? car.y + r : r);
  },
};
const CARW = 0.6;
