// 扒上去：先四只脚走到跟前，鼻子凑上去闻，再一只爪、另一只爪地攀，后脚往前倒两步踩稳了把身子撑起来，脑袋最后才探过去。
// 下来照着倒回去。楼上的栏杆、一楼前面的围板都用这一套。
// 面前那道边：W = { x, z 里侧面上的一点, h 面朝它的方向, top 横木上沿的高度, thick 横木多厚, glass 透明板比横木缩进去多少, wall 横木底下的墙比横木往里鼓出来多少, step 脚底下垫着的小木块 }
import { sectionAt } from './species.js';
import { skin } from './body.js';
import { Vector3 } from 'three';
import { clamp, ease, range, wrap } from './util.js';

const { sin, cos, min, max, abs, random, PI, hypot } = Math;
const P = new Vector3(), LOW = 0.56, UP = 5; // 一共五步，见 STEPS
const mix = (a, b, t) => a + (b - a) * t;

// 撑到最后的样子：rail 胸口搭在横木上；tiptoe 踮脚，下巴刚够着；glass 太高了，只扒着透明板往外看
const TOP = {
  rail: { hip: 0.95, pitch: [0.8, 0.92, 0.85, 0.5], head: -0.35, back: 0.23, wide: 0.205 },
  tiptoe: { hip: 1.02, pitch: [1.2, 1.35, 1.35, 1.15], head: -0.2, back: 0.4, wide: 0.17 },
  glass: { hip: 0.98, pitch: [1.12, 1.28, 1.38, 1.36], head: 0.95, back: 0.22, wide: 0.17 },
};
// 每一步的样子。0 四脚着地，1 鼻子顺着板子往上闻，2 胸口离地，一只爪扶上去，3 两只爪都够到了，4 蹬直后腿，5 探过去
const STEPS = (T) => {
  const by = (t, hip, neck, head) => ({ hip, pitch: [0, 1, 2].map((i) => mix([0.2, 0.36, 0.55][i], T.pitch[i], t)).concat(neck), head });
  return [
    { hip: 1, pitch: [0, 0, 0.02, 0.05], head: 0 }, { hip: 0.95, pitch: [0.02, 0.06, 0.16, 0.36], head: 0.5 },
    by(0, 0.86, 0.86, 0.86), by(0.5, 0.82, max(0.9, T.pitch[3]), T === TOP.rail ? 0.7 : 1.0), by(0.92, mix(0.9, T.hip, 0.5), max(0.8, T.pitch[3]), T.head > 0 ? T.head : 0.25), T,
  ];
};
export const kindOf = (pet, h) => { const r = h / pet.scale; return r < 0.95 ? 'rail' : r < (pet.hamster ? 1.2 : 1.25) ? 'tiptoe' : 'glass'; };

export const leaning = {
  // 这层朝前那道边。x：站在哪儿
  railWall(x) { return { x, z: this.home.span(0)[3], h: 0, top: 1.135, thick: 0.16, glass: 0.055, ...this.home.plan.front }; }, // 楼上的见 decks.js 的 railSpot。plan.front：这家第 0 块前面那道板不一样高
  // 一楼的围板。side：右边那面，不说就是前面那面
  board(side) { return side ? { x: this.home.span(0)[1], z: this.c.z, h: PI / 2, top: 1.135, thick: 0.16, glass: 0.055 } : this.railWall(this.c.x); },
  // 围板跟前空着的一处，挑近的；near：挑离前沿上这一点近的。同一面上两只之间留出身位
  boardSpot(side, near) {
    const { home, nav, k } = this, [a, b, c, d] = home.span(0), [t0, t1, e] = side ? [c, d, b] : [a, b, d], n = Math.floor((t1 - t0 - 1.3) / 1.2) + 1, L = ((home.boards ||= [])[side ? 1 : 0] ||= { f: { key: 'rail', lv: 0, x: side ? e : 0, z: side ? 0 : e, a: 0 }, s: { act: 'peek', reach: [0, 1.1, 0], seats: Array.from({ length: n }, (_, i) => [t0 + 0.65 + ((t1 - t0 - 1.3) * i) / (n - 1), 0, e, 0]), taken: Array(n).fill(null) } }), at = e - this.nose - 0.06; let best = null, bd = 1e9;
    L.s.seats.forEach(([q], i) => {
      const T = L.s.taken; if (T[i] || T[i - 1]?.k + k > 1.7 || T[i + 1]?.k + k > 1.7) return; const [x, z] = side ? [at, q] : [q, at], [bx, bz] = side ? [0.5, 0] : [0, 0.5];
      if (nav.clearance(x, z) < this.r + 0.06 || nav.clearance(x - bx, z - bz) < this.r || home.inKeep(0, x, z, 0.3) || !home.clearOf(this, x, z)) return; const l = near === undefined ? hypot(x - this.c.x, z - this.c.z) + random() : abs(q - near); if (l < bd) { bd = l; best = { ...L, i, x, z }; }
    });
    return best;
  },
  // 走到围板跟前，扒上去看着你。没地方就返回 false
  *boardUp({ T = range(3, 4.5), status = '扒着围板看你', speed = 1.7, at = () => this.home.eye(), until, going = '到围板边上去' } = {}) {
    if (this.lv) return false; const { home } = this, side = home.flat && home.facing() > 0.9 && random() < 0.75, round = !home.flat && home.plan.edgeOf(0), spot = round ? home.railSpot(this) : this.boardSpot(side); if (!spot) return false; const { f, s, i } = spot, h = round ? spot.h : side ? PI / 2 : 0; this.status = going; s.taken[i] = this; this.slot = { f, s, seat: s.seats[i], i };
    if (!(yield* this.goTo(spot.x, spot.z, { speed, near: 0.05, tries: 3 }))) { this.release(); return false; } yield* this.face(h); if (abs(wrap(h - this.h)) > 0.3) { this.release(); return false; }
    yield* this.climbOn(spot.wall || this.board(side)); this.status = status; yield* this.watchOut(T, at, until); yield* this.climbOff(); this.release(); return true;
  },
  // 扒稳了以后往外看，身子轻轻换着重心，偶尔歪歪头
  *watchOut(T, at, until) {
    const g = this.lean, a = range(0, 6); let low = 0, dip = range(0.8, 1.6); this.gaze = true;
    yield* this.wait(T, (t, dt) => { if (t > dip) { dip = t + range(1.6, 2.6); low = low || g.chin ? 0 : 1; } g.low += (low - g.low) * min(1, dt * 3); this.lookAt = at(t); g.tilt = this.rig.tilt += (0.16 * sin(t * 0.9 + a) * min(1, t) - this.rig.tilt) * min(1, dt * 2.5); this.action.sniff = 0.65 + 0.35 * sin(t * 1.4); this.cling(dt); until?.(t); });
  },
  // 走上前，闻一闻，扒上去。做完站在那儿扒着，之后每帧要叫 cling
  *climbOn(W, { sniff = range(0.45, 0.9), brisk = 1, wide, tall } = {}) { // brisk：短片里动作利索一点。wide 两只手分开多宽，tall 矮的也踮起来（握方向盘、趴车窗）
    const k = this.k, low = kindOf(this.pet, W.top - this.c.y - (W.step?.h || 0)), kind = tall && low === 'rail' ? 'tiptoe' : low, first = random() < 0.5 ? 0 : 1, tempo = (this.pet.tempo || 1) ** 0.5, n = { x: sin(W.h), z: cos(W.h) };
    const g = (this.lean = { W, n, kind, up: kind, T: wide ? { ...TOP[kind], wide } : TOP[kind], keys: STEPS(TOP[kind]), u: 0, w: 0, v: 0, side: 0, base: this.c.y + (W.step?.h || 0), y0: this.c.y, x0: clamp(this.sideOf(W, this.c), -0.12, 0.12), first, hands: [null, null], low: 0, lift: 0 });
    { const T = g.T, b = this.pet.body, J = this.J; g.high = b.spineY * T.hip + [0, 1, 2].reduce((l, i) => l + (J[i + 1] - J[i]) * sin(T.pitch[i]), 0) + b.shoulder.y * cos(T.pitch[2]) + 0.05; } // 撑起来以后肩膀那么高
    if (W.step) { const { x, z, w, d, h } = W.step, y = this.c.y; g.top = (a, b) => (abs(a - x) < w && abs(b - z) < d ? y + h : y); } // 小木块比四只脚站着的身子短：先是前爪搭上来，扒稳了后脚再一只一只跟上来
    // 四只脚走到跟前，鼻子差一点碰上
    this.rig.setPose('stand', 8); this.action.sniff = 0.6;
    for (let t = 0; t < (W.step ? 3.5 : 2.5) * brisk ** 2; ) { const dt = yield; t += dt; this.cling(dt); if (abs(g.err) < 0.02 && abs(g.v) < 0.12) break; }
    // 先低头闻闻脚边，再顺着板子往上闻
    this.action.sniff = 1; const T = sniff / tempo, a = range(-1, 1);
    yield* this.wait(T, (t, dt) => { g.u = 0.95 * ease(clamp((t / T - 0.25) / 0.75, 0, 1)); this.rig.lookYaw += 0.014 * sin(t * 5 + a); this.cling(dt); });
    // 往下坐一点，攒了劲再起
    yield* this.wait(0.1, (t, dt) => { this.rig.load = t / 0.1; this.cling(dt); });
    this.rig.load = 0; yield* this.shinny(UP, (1.45 * brisk) / tempo);
  },
  // 从现在这一步慢慢到第 to 步
  *shinny(to, T) {
    const g = this.lean, a = g.u, d = to - a; g.dir = d < 0 ? -1 : 1; T *= abs(d) / UP + 0.1;
    yield* this.wait(T, (t, dt) => { const e = min(1, t / T); g.u = a + d * (e < 1 ? mix(e, ease(e), 0.55) : 1); this.cling(dt); }); g.u = to;
  },
  sideOf(W, p) { return (p.x - W.x) * cos(W.h) - (p.z - W.z) * sin(W.h); },
  aheadOf(W, p) { return (p.x - W.x) * sin(W.h) + (p.z - W.z) * cos(W.h); },
  // 每帧：按走到第几步摆身子，身子前后挪到脑袋贴着又不扎进去，手脚各归各位
  cling(dt) {
    const g = this.lean, { W, n, T, keys, u, dir = 1 } = g, rig = this.rig, k = this.k, a = this.action, sp = this.pet.body, i = min(UP - 1, Math.floor(u)), t = u - i, A = keys[i], B = keys[i + 1];
    const q = (g.goal ||= { yaw: [0, 0, 0, 0], pitch: [0, 0, 0, 0], shut: undefined }); q.hip = mix(A.hip, B.hip, t); q.head = mix(A.head, B.head, t) + (g.chin || 0) * g.w; /* chin：前头是方向盘，下巴抬着点，也不往下趴 */ for (let j = 0; j < 4; j++) q.pitch[j] = mix(A.pitch[j], B.pitch[j], t); q.hands = u > 2.6 ? 'chest' : 'ground'; if (W.step) this.onStep(g, q, u); q.round = (g.kind === 'rail' ? 0.75 : 0.9) * ease(clamp((u - 1.6) / 2.4, 0, 1)); q.tall = 1;
    rig.goal = q; rig.goalName = g.kind; rig.poseSpeed = 16; g.w = ease(clamp((u - 2.5) / 2, 0, 1)); a.steep = 1.28;
    // 脑袋和胸口上比横木低的那些点，最靠前的离板子还有多远
    const nz = sp.nose.z, z0 = this.J[4], S = sp.sections; let room = 9;
    const low = u < 4.3 || g.kind === 'glass'; if (low) for (const f of [0.3, 0.5, 0.7, 0.86, 0.95, 1]) { const z = z0 + (nz - z0) * f, [, lo, hi] = sectionAt(S, z); for (const y of f === 1 ? [sp.nose.y] : [lo, hi]) { rig.headPoint(0, y, z, P); if (P.y < W.top + 0.03) room = min(room, -0.035 - (W.wall || 0) - this.aheadOf(W, P)); } }
    if (low) for (const z of [mix(this.J[3], z0, 0.35), mix(this.J[3], z0, 0.75), z0 + 0.06]) { skin(rig, 0, sectionAt(S, z)[1], z, P); if (P.y < W.top + 0.02) room = min(room, -0.03 - (W.wall || 0) - this.aheadOf(W, P)); } // 喉咙和胸口
    const near = -this.aheadOf(W, rig.joint[3]) - T.back * k - (W.wall ? 0.06 : 0) + g.low * 0.05 * g.w; g.err = min(room, near); g.room = room; if (u >= UP - 0.7 && g.kind !== 'glass') g.err = mix(g.err, near, clamp((u - UP + 0.7) / 0.4, 0, 1));
    const v = clamp(g.err * (g.err < 0 ? 15 : 9), -2.4 * k, (u ? 1.5 : 1.1) * k); g.v += (v - g.v) * min(1, dt * (u ? 22 : 9)); if (g.err < 0 && g.v > 0) g.v *= 0.5;
    const f = g.v * dt, x = this.sideOf(W, this.c), s = u < 1 ? clamp(g.x0 - x, -0.35 * k * dt, 0.35 * k * dt) : 0; this.c.x += n.x * f + cos(W.h) * s; this.c.z += n.z * f - sin(W.h) * s; this.h += clamp(wrap(W.h - this.h), -1.6 * dt, 1.6 * dt);
    // 下巴别压进横木里：不够高就再踮一踮
    const lift = u > 3.6 && g.kind !== 'glass' ? clamp(W.top + (g.kind === 'rail' ? 0.36 : 0.32) * k - (rig.joint[4].y - rig.bob) + 0.012 * sin(rig.time * 2.1), 0, 0.16) : 0; g.lift += (max(-0.05 * k, min(lift, g.lift + this.legRoom())) - g.lift) * min(1, dt * 7); rig.bob = g.lift;
    if (dir < 0) a.trail = clamp((UP - 0.6 - u) * 2, 0, 1); this.grip(dt); this.plant(u, dir);
  },
  // 前爪上了小木块、后脚还在地上：身子前头抬着一点；后脚跟上来，整个身子才升高
  onStep(g, q, u) {
    const { z, d, h } = g.W.step, k = this.k, over = clamp((this.rig.joint[3].z + 0.12 * k - (z - d)) / (0.35 * k), 0, 1), on = clamp((this.rig.joint[0].z + 0.02 * k - (z - d)) / (0.3 * k), 0, 1) /* 个子小的，后脚自己就走上来了 */, up = max(ease(on), ease(clamp((u - 2.1) / 1.3, 0, 1))), l = over * (1 - up) * (1 - ease(clamp(u - 1.2, 0, 1))) * min(1, h / (0.55 * k));
    this.perch = g.W.step; this.action.perch = this.action.surface = g.top; this.c.y = g.y0 + h * up; [0.5, 0.42, 0.3, 0.12].forEach((v, i) => { q.pitch[i] += v * l; }); q.head -= 0.1 * l;
  },
  // 两只前爪各自在哪：地上、板子上、横木上。换地方时抬起来、画个小弧再搭下去
  grip(dt) {
    const g = this.lean, { W, n, u, T, first } = g, k = this.k, up = g.dir !== -1, spot = [null, null], glass = g.kind === 'glass';
    // 上：栏杆够得着的，一只搭上横木，另一只跟上；够不着的，两只一前一后扶着板子往上倒。下：反过来
    const bar = glass ? 'high' : g.kind === 'tiptoe' && this.pet.hamster ? 'edge' : 'bar'; /* edge：仓鼠肩膀比横木还矮，爪子从里侧扒住，只有指头露在上头 */ if (!glass) { spot[first] = u > (up ? (g.kind === 'rail' ? 1.75 : 2.1) : 2.3) ? bar : null; spot[1 - first] = u > (up ? 3.1 : 3.2) ? bar : null; }
    else { spot[first] = u > (up ? 3.05 : 3.5) ? bar : u > (up ? 1.8 : 1.7) ? 'low' : null; spot[1 - first] = u > (up ? 2.5 : 2.5) ? bar : null; }
    const out = [null, null];
    for (const i of [0, 1]) {
      let q = g.hands[i]; const to = this.canHold(i, q, spot[i], up && i === first && !glass ? 0.06 * k : 0) /* 头一只稍微早一点伸过去够，手到了身子也就跟上来了，不悬在半空里等 */ ? spot[i] : null, e = i ? 1 : -1, foot = this.rig.feet[2 + i];
      if (!q && !to) continue; if (!q) q = g.hands[i] = { on: null, t: 1, now: (foot.world || foot.at).clone(), from: new Vector3(), dir: new Vector3(n.x, 0, n.z), up: new Vector3(0, 1, 0) };
      if (!to) { g.hands[i] = null; continue; }
      if (q.on !== to) { q.on = to; q.t = 0; q.from.copy(q.now); q.span = to === 'low' ? 0.2 : 0.24; }
      const side = (to === 'low' ? 0.15 : to === 'edge' ? 0.305 : T.wide) * k * e + this.sideOf(W, this.c), on = to === 'bar', s = on ? 0.05 : to === 'edge' ? -0.006 : W.glass - 0.008, y = on ? W.top + 0.004 : to === 'edge' ? W.top - 0.045 * k : g.base + (to === 'low' ? LOW * g.high : g.high + (e * (first ? 1 : -1) > 0 ? 0.04 : -0.04)) * k;
      if (!q.at || q.t === 0) q.at = new Vector3(W.x + n.x * s + cos(W.h) * side, y, W.z + n.z * s - sin(W.h) * side);
      q.t = min(1, q.t + dt / q.span); const z = ease(q.t), arc = sin(q.t * PI); q.now.lerpVectors(q.from, q.at, z); q.now.x -= n.x * 0.07 * k * arc; q.now.z -= n.z * 0.07 * k * arc; q.now.y += 0.06 * k * arc;
      // 搭在横木上：指头扣过去，微微朝下；扶着板子：掌心贴着，指头朝上
      const r = min(1, dt * 14); P.set(n.x, on ? -0.3 : 0.1, n.z); if (!on) P.set(n.x * 0.12, 1, n.z * 0.12); q.dir.lerp(P, r).normalize(); P.set(on ? n.x * 0.3 : -n.x, on ? 1 : 0.12, on ? n.z * 0.3 : -n.z); q.up.lerp(P, r).normalize(); out[i] = q;
    }
    this.action.paw = out[0] || out[1] ? out.map((q) => q && { x: q.now.x, y: q.now.y - 0.012 * k, z: q.now.z, dir: q.dir, up: q.up, over: q.on === 'bar' }) : null;
  },
  // 这只爪子够不够得着；已经搭上的，稍微远一点也不松
  canHold(i, q, to, early = 0) {
    if (!to) return false; const g = this.lean, { W, n } = g, k = this.k, b = this.pet.body.shoulder, R = this.rig, e = i ? 1 : -1; P.copy(R.joint[3]).addScaledVector(R.right[3], e * b.x * k).addScaledVector(R.up[3], b.y * k).addScaledVector(R.fwd[3], b.z * k);
    const y = to === 'bar' ? W.top : to === 'edge' ? W.top - 0.045 * k : g.base + (to === 'low' ? LOW * g.high : g.high) * k, s = to === 'bar' ? 0.05 : to === 'edge' ? 0 : W.glass, far = hypot(this.aheadOf(W, P) - s, y - P.y); return far < (b.upper + b.lower) * k * (q?.on === to ? 1.05 : 1.0) + 0.03 * k + early;
  },
  // 屁股还能再往上顶多少：两条后腿蹬直为止，再高脚就离地了
  legRoom() {
    const { hip: L } = this.pet.body, k = this.k, R = (L.upper + L.lower) * 0.975 * k;
    return min(...[0, 1].map((i) => { const h = this.rig.bones[5 + i * 3].elements, f = this.rig.feet[i].at; return f.y + 0.047 * k + Math.sqrt(max(0, R * R - (h[12] - f.x) ** 2 - (h[14] - f.z) ** 2)) - h[13]; }));
  },
  // 后脚：扶上去以后往前倒一步，踩在最后要站的地方就不动了，身子靠它蹬起来
  plant(u, dir) {
    const g = this.lean, a = this.action; if (u < 2) { a.hind = null; g.feet = null; return; }
    if (!g.feet) { const { W, n, T } = g, k = this.k, J = this.J, run = [0, 1, 2].reduce((l, i) => l + (J[i + 1] - J[i]) * cos(T.pitch[i]), 0), s = -(T.back + run - 0.05) * k, x = this.sideOf(W, this.c); g.feet = [-1, 1].map((e) => { const o = x + e * this.pet.body.hip.x * 1.12 * k, q = s + e * (g.first ? -1 : 1) * 0.03 * k; return new Vector3(W.x + n.x * q + cos(W.h) * o, g.base, W.z + n.z * q - sin(W.h) * o); }); }
    // 屁股还离得远就先照常倒步，够得着了才踩上去；往下退的时候也一样，拉远了就松
    const h = this.rig.joint[0], far = (f) => hypot(f.x - h.x - g.n.x * 0.05 * this.k, f.z - h.z - g.n.z * 0.05 * this.k) > 0.36 * this.k; a.hind = g.feet.map((f) => (far(f) ? null : f));
  },
  // 下来：脑袋先缩回来，爪子一只一只松，后脚往后倒，四只脚都着了地才算完
  *climbOff(brisk = 1) {
    const g = this.lean; if (!g) return; const { W, n } = g; this.gaze = false; this.lookAt = this.earsTo = null; if (g.tilt) this.rig.tilt = g.tilt;
    const calm = (dt) => { this.rig.tilt *= 1 - min(1, dt * 7); g.low *= 1 - min(1, dt * 4); this.cling(dt); };
    // 身后正有谁走过，等它过去再下来
    const back = () => this.home.pets.some((o) => o !== this && o.stands(this.lv) && o.circles().some((c) => [0.5, 1, 1.5].some((d) => hypot(c.x - this.c.x + n.x * (d * (this.nose + this.rump) * 0.7 - 0.5 * this.k), c.z - this.c.z + n.z * (d * (this.nose + this.rump) * 0.7 - 0.5 * this.k)) < c.r + this.r)));
    calm(1e-3); for (let t = 0; t < 2.5 * brisk ** 2 && g.u > 3 && back();) { const dt = yield; t += dt; calm(dt); }
    const a = g.u, T = (0.25 + (0.95 * a) / UP / (this.pet.tempo || 1) ** 0.5) * brisk; g.dir = -1;
    for (let e = 0, t = 0; e < 1 && t < 4;) { const dt = yield; t += dt; e = min(1, e + (dt / T) * clamp(1 + (g.room ?? 0) / 0.05, 0.12, 1)); /* 脑袋还贴着板子，就等身子退开一点再往下放 */ g.u = a * (1 - (e < 1 ? mix(e, ease(e), 0.5) : 1)); calm(dt); } g.u = 0;
    for (let t = 0; t < 0.6 && (t < 0.22 || abs(g.v) > 0.1 || g.err < -0.03);) { const dt = yield; t += dt; calm(dt); }
    if (W.step) { // 退着走下小木块，前爪也落了地才算完
      const { z, d } = W.step, k = this.k; let v = 0; for (let t = 0; t < 3 && this.rig.feet.some((f) => f.at.z > z - d - 0.05 * k);) { const dt = yield; t += dt; v = min(v + 3 * dt, 0.85 * k); this.c.x -= n.x * v * dt; this.c.z -= n.z * v * dt; [0, 0, 0.02, 0.05].forEach((q, i) => { g.goal.pitch[i] = q; }); g.goal.head = 0; this.onStep(g, g.goal, 0); this.rig.poseSpeed = 12; }
    }
    this.ground4(); this.action.sniff = undefined; yield* this.wait(0.12);
  },
  // 够高处垂下来的东西（谷穗）：先走到正底下，鼻子往上闻，再后腿一蹬撑起来，把脑袋递到穗子上啃，前爪收在胸口（手短，够不到穗子）
  *pluck({ f, s }, T) {
    this.reach({ f, s }); this.leanOn = false; const k = this.k, rig = this.rig, a = this.action, M = this.reachAt, y0 = this.y0, low = y0 + 0.3 * k, m = a.mouth, tempo = (this.pet.tempo || 1) ** 0.5, q = { yaw: [0, 0, 0, 0], pitch: [0, 0, 0, 0], hip: 1, head: 0, hands: 'ground' }; let w = 0;
    const off = () => { const p = rig.mouthPoint(P); return (M.x - p.x) * sin(this.h) + (M.z - p.z) * cos(this.h); };
    const body = () => { this.jam = 0; q.hip = mix(1, 0.98, w); q.head = mix(0.1, 0.12, w); [1.02, 1.32, 1.4, 1.0].forEach((v, i) => (q.pitch[i] = mix([0, 0, 0.02, 0.05][i], v, w))); q.hands = w > 0.35 ? 'chest' : 'ground'; rig.goal = q; rig.goalName = 'pluck'; rig.poseSpeed = 14; a.poise = w; };
    a.sniff = 1; m.y = low; for (let t = 0; t < 2.2 && (t < 0.2 || abs(off()) > 0.05);) { t += yield; body(); }
    yield* this.wait(0.55 / tempo, (t) => { m.y = low + ease(min(1, t / 0.5)) * 0.24 * k; body(); }); // 抬头闻
    yield* this.wait(0.1, (t) => { rig.load = t / 0.1; body(); }); rig.load = 0;
    // 撑到嘴够得着为止
    const top = M.y - 0.09 * k, R = 0.85 / tempo, y1 = m.y;
    for (let t = 0; t < R + 0.5;) { const dt = yield; t += dt; const e = ease(min(1, t / R)); m.y = mix(y1, M.y, e); w = clamp(w + clamp((mix(y0 + 0.42 * k, top, e) - rig.joint[3].y) * 4, -1.6, 1.9) * dt, 0, 1); body(); }
    a.sniff = undefined; yield* this.wait(T, (t, dt) => { w = clamp(w + (top - rig.joint[3].y) * 2 * dt, 0, 1); m.y = M.y + 0.025 * sin(t * 7); body(); });
    // 下来：身子往后让，落回四只脚
    const w1 = w, D = 0.9 / tempo; yield* this.wait(D, (t) => { const e = min(1, t / D); w = w1 * (1 - ease(e)); m.y = mix(M.y, low, ease(e)); body(); }); w = 0;
    rig.setPose('stand', 8); yield* this.wait(0.1);
  },
  ground4() { const a = this.action; this.lean = null; a.paw = a.hind = null; if (a.perch) a.perch = a.surface = this.perch = null; a.steep = 0; this.rig.bob = this.rig.tilt = 0; this.rig.setPose('stand', 9); },
};
