// 日常的小动作：侧躺、摊饼、把鼻子埋进尾巴睡，打喷嚏、舔鼻子、歪头听、吃完舔爪；凑过来舔你的手指，手停了还要；
// 拿同伴当枕头、挤进鼠堆、两只拽一条纸巾、一只站起来旁边的也跟着站；走路跟着心情走。
// daily 混进 Critter.prototype，together 那一套在 social.js；tending 混进 Home.prototype。姿势在 rig.js 的 POSES 里。
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { onSkin } from './body.js';
import { paperStrip } from './furniture.js';
import { clamp, ease, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, sign } = Math;
const off = (a, b) => hypot(a.x - b.x, a.z - b.z), LIE = 1.24, P = new Vector3(), Q = new Vector3();
let ball, pink;
// 走路的样子：v 快慢，step 步子大小，pose 走着时的姿势，wall 贴着边走
const GAITS = { drowsy: { v: 0.66, step: 1.12, pose: 'drowsy' }, shy: { v: 0.85, step: 0.9, pose: 'creep', wall: true }, happy: { v: 1.06, step: 0.74, pose: 'trot' } };

export const daily = {
  // 这会儿有多高兴，0..1。need.joy 是心情，没有的时候按平常算
  glad() { const n = this.need; return clamp(0.55 * (n.joy ?? 0.6) + 0.25 * n.fun + 0.2 * min(1, n.energy, n.food * 2), 0, 1); },
  // 平常随便挑一样来做时，各样想不想做
  dailyWants() {
    const { pet, need: n } = this, L = pet.likes, ham = pet.hamster, idle = 1.15 - n.energy, g = this.glad(), room = [this.front, 0.3 * this.front, -0.5 * this.rump, -this.rump].every((d, i) => this.nav.clearance(this.c.x + sin(this.h) * d, this.c.z + cos(this.h) * d) > this.r * (i % 3 ? 1 : 0.7)) ? 1 : 0; // 刚从隧道口出来，先走开再说
    return { sneeze: 0.17 * room, lickNose: 0.4 * room, cock: 0.38 * room, sideRest: (0.15 + 0.5 * idle) * (0.4 + g), pancake: (0.12 + 0.45 * idle) * (this.home.night ? 0.6 : 1),
      cushion: ham ? 0 : 0.5 * (0.4 + idle) * (L.groomOther || 1), tug: ham ? 0 : 0.5 * L.play * (0.4 + g) * min(1, 0.3 + n.energy), ...this.palWants() };
  },
  // 有件小事还没做完，先做它
  dailyNext() { if (!this.messy) return null; this.ate = this.messy; this.messy = null; return random() < 0.75 ? 'lickPaws' : null; },
  muzzy() { return this.need.energy < 0.06 || this.home.time - (this.woke ?? -99) < 8; }, // 还没醒透
  // 出门时的走法：刚醒的慢，怕生的贴着边，高兴的碎步快走
  setGait() {
    const { react, signs } = this.nature, shy = react.near === 'shy' || react.near === 'sniffyou' || signs.includes('sway'), sleepy = this.muzzy();
    const k = sleepy ? 'drowsy' : shy && random() < 0.6 ? 'shy' : this.glad() > 0.6 ? 'happy' : null; this.gait = k && GAITS[k];
  },
  // 贴着边走一段
  *alongWall() {
    const [a, b, c, d] = this.home.span(this.lv), edge = (p) => min(p.x - a, b - p.x, p.z - c, d - p.z), at = this.c, p = this.best((q) => -2 * edge(q) - off(q, at), 8), to = p && this.best((q) => -2 * edge(q) - abs(off(q, p) - 3), 8); if (!to) return false;
    this.status = '贴着边慢慢走'; if (off(p, at) > 0.8 && !(yield* this.goTo(p.x, p.z, { speed: 1.2, near: 0.3, tries: 2 }))) return false; return yield* this.goTo(to.x, to.z, { speed: 1.2, tries: 2 });
  },
  // 一路小跳：follow 里每帧叫。按走过的路算到了哪一跳，前半身先起来，后半身跟上
  hopAlong() {
    const k = this.k, H = 0.2 * k * clamp((this.speed / k - 0.7) / 0.9, 0, 1); if (this.link || H < 1e-4) { this.action.air = 0; return; }
    const at = (o) => { const q = ((((this.s - this.len[5]) / (0.85 * k) - o) % 1) + 1) % 1 / 0.68; return q < 1 ? 4 * q * (1 - q) : 0; };
    this.ground.forEach((g, i) => { g.y += H * at((4 - i) * 0.03); }); this.hopped = true; this.action.air = min(1, at(0.06) * 1.7) * min(1, H / (0.1 * k));
  },

  // —— 躺 ——
  // 往哪边倒：肚皮朝你这边。那边没地方搁脚就换一边，都不行返回 0
  bellySide() {
    const e = this.home.eye(), rx = cos(this.h), rz = -sin(this.h), s0 = (e.x - this.c.x) * rx + (e.z - this.c.z) * rz > 0 ? 1 : -1, w = 0.24 * this.k;
    return [s0, -s0].find((s) => [0.45 * this.front, 0, -0.5 * this.rump].every((d) => { const x = this.c.x + sin(this.h) * d + rx * s * w, z = this.c.z + cos(this.h) * d + rz * s * w; return this.nav.clearance(x, z) > this.r * 0.95 && this.home.clearOf(this, x, z); })) || 0;
  },
  // 摊开来后面要伸得下两只脚
  sprawl() { return [this.front, -this.rump - 0.22 * this.k].every((d) => { const x = this.c.x + sin(this.h) * d, z = this.c.z + cos(this.h) * d; return this.nav.clearance(x, z) > 0.2 * this.k && this.home.clearOf(this, x, z); }); },
  *tipOver(s, pose, T = 1.3) { this.bendTo = 0; this.rolling = 3; this.rollTo = s * 1e-3; /* 当场就算在翻，不然慢慢翻这回事头一帧就被收掉了 */ this.rig.setPose(pose, 2.6); yield* this.wait(T, (t) => { this.rollTo = s * LIE * ease(min(1, t / T)); }); },
  *getUp(T = 0.8) { const a = this.rollTo; this.rig.setPose('crouch', 3.4); yield* this.wait(T, (t) => { this.rollTo = a * (1 - ease(min(1, t / T))); }); this.rollTo = 0; },
  // 睡觉挑个样子。不说就是蜷成一团
  restPose() {
    if (this.pal || this.perched || this.link) return null; const q = random(); if (this.inside) return q < 0.5 ? 'tucked' : null;
    if (q < 0.32 && (this.lying = this.bellySide())) return 'sidle'; if (q < 0.52 && this.sprawl()) return 'splatted'; return q < 0.82 ? 'tucked' : null;
  },
  *sideRest() {
    this.status = '找块地方躺躺'; yield* this.stroll(0.9); const s = this.bellySide(); if (!s) return yield* this.pancakeHere(); this.status = '侧躺着歇一会儿'; yield* this.tipOver(s, 'side');
    const T = range(7, 15); let next = range(1.5, 4); yield* this.wait(T, (t) => { if (t > next) next = t + range(3, 6); const q = max(0, 1 - abs(next - 0.6 - t) / 0.6); this.action.kick = 0.5 * q; this.shutTo = 0.75 - 0.45 * q; }); // 偶尔蹬一下脚，睁一下眼
    this.shutTo = undefined; yield* this.getUp(); if (random() < 0.5) yield* this.stretch();
  },
  *pancake() { this.status = '找块地方摊开'; yield* this.stroll(0.9); yield* this.pancakeHere(); },
  *pancakeHere() {
    const ok = this.sprawl(); this.status = ok ? '摊成一张饼' : '趴着休息'; this.rig.setPose('stretch', 2.6); yield* this.wait(0.5); this.rig.setPose(ok ? 'splat' : 'crouch', 1.9); this.shutTo = 0.55;
    yield* this.wait(range(7, 14), (t) => { this.shutTo = 0.6 + 0.3 * sin(t * 0.5); this.action.deep = 0.6; }); this.shutTo = undefined; this.rig.setPose('crouch', 3); yield* this.wait(0.5); if (random() < 0.5) yield* this.stretch();
  },

  // —— 零碎 ——
  // 舌头：action.lick 伸出来多少，action.lickUp 往鼻头上卷多少。每帧给才有
  tongue() {
    if (this.gait === GAITS.drowsy && !this.muzzy()) { this.gait = null; if (this.rig.goalName === 'drowsy') this.rig.setPose('stand', 3); } const a = this.action, w = a.lick || 0; if (!w) { if (this.tip) this.tip.visible = false; return; }
    if (!this.tip) { ball ||= new SphereGeometry(1, 12, 8); pink ||= new MeshStandardMaterial({ color: 0xe58d8d, roughness: 0.45 }); this.tip = new Mesh(ball, pink); this.tip.raycast = () => {}; this.rig.headGroup.children[0].add(this.tip); }
    const { nose } = this.pet.body, k = nose.r / 0.027, u = a.lickUp || 0; this.tip.visible = true; this.tip.position.set(0, nose.y + (-0.058 + 0.02 * u) * k, nose.z + (-0.045 + 0.05 * w) * k); this.tip.rotation.x = 0.35 - 1.25 * u; this.tip.scale.set(0.019 * k, 0.007 * k, 0.04 * k);
  },
  *lickNose() { this.status = '舔了舔鼻子'; this.rig.setPose('sniff', 5); yield* this.wait(range(0.3, 0.6)); const n = 2 + (random() < 0.5 ? 1 : 0); yield* this.wait(n * 0.42, (t) => { const q = max(0, sin((t / 0.42) * PI * 2 - 0.6)); this.action.lick = q; this.action.lickUp = q; this.shutTo = 0.35 * q; }); this.shutTo = undefined; yield* this.wait(range(0.5, 1.2)); },
  // 先吸两口气，头一仰，再猛地往下一点，打完揉揉鼻子
  *sneeze() {
    this.status = '鼻子有点痒'; this.halt(); this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(range(0.5, 0.9), (t) => { this.rig.lookPitch += 0.01 * sin(t * 22); });
    for (let n = 1 + Math.floor(random() * 2.6); n--;) {
      yield* this.wait(0.42, (t) => { const e = ease(min(1, t / 0.36)); this.rig.lookPitch = max(this.rig.lookPitch, 0.32 * e); this.shutTo = 0.9 * e; this.action.gape = 0.28 * e; });
      this.status = '打了个小喷嚏'; yield* this.wait(0.36, (t) => { const e = t < 0.08 ? t / 0.08 : max(0, 1 - (t - 0.08) / 0.28); this.rig.lookPitch = 0.32 - 0.72 * e; this.action.sink = 0.9 * e; this.action.fold = 0.8 * e; this.action.gape = 0.2 * e; this.shutTo = 1; });
      this.action.fold = 0; this.shutTo = 0.2; yield* this.wait(0.2);
    }
    this.shutTo = undefined; this.action.sniff = undefined; this.status = '揉了揉鼻子'; this.rig.setPose('groom', 6); yield* this.wait(range(0.9, 1.6)); this.rig.setPose('stand', 6); yield* this.wait(0.35);
  },
  // 歪着头听，听完一边换另一边
  *cock() {
    this.halt(); this.status = '歪着头听'; const a = this.h + range(-0.9, 0.9), p = { x: this.c.x + 3 * sin(a), y: this.y0 + 0.5, z: this.c.z + 3 * cos(a) }; let s = random() < 0.5 ? 1 : -1; this.rig.setPose('sniff', 5); this.earsTo = this.lookAt = p; this.action.sniff = 0.15;
    for (let n = 2 + (random() < 0.4 ? 1 : 0); n--; s = -s) { const from = this.rig.tilt; yield* this.wait(range(1, 1.7), (t) => { this.rig.tilt = from + (0.4 * s - from) * ease(min(1, t / 0.4)); }); }
    const from = this.rig.tilt; yield* this.wait(0.4, (t) => { this.rig.tilt = from * (1 - ease(min(1, t / 0.36))); }); this.rig.tilt = 0; this.earsTo = this.lookAt = null; this.action.sniff = undefined;
  },
  // 两只前爪捧到嘴边：够得着就搭在嘴上，够不着就伸到最前面
  cupped(w = 1, d = 0) {
    const k = this.k, { joint: J, right: R, up: U } = this.rig, m = this.rig.mouthPoint(P), X = ['x', 'y', 'z']; this.action.paw = [-1, 1].map((s) => { const h = X.map((q) => J[3][q] + R[3][q] * s * 0.17 * k - U[3][q] * 0.17 * k), t = X.map((q) => m[q] + R[4][q] * s * (0.075 + 0.02 * d * s) * k - U[4][q] * 0.035 * k), l = hypot(...t.map((v, i) => v - h[i])) || 1, g = min(1, (0.335 * k) / l) * w; const [x, y, z] = h.map((v, i) => v + (t[i] - v) * g); return { x, y, z, dir: { x: (t[0] - h[0]) / l, y: (t[1] - h[1]) / l, z: (t[2] - h[2]) / l } }; });
  },
  *lickPaws() {
    const tight = this.ate && hypot(...this.nav.push(this.c.x, this.c.z, this.rump + 0.2 * this.k, this.ate)) > 0, p = !tight && this.best((q) => -abs(off(q, this.c) - 1.6), 8); // 夹在碗和别的家具中间：就地舔，不在缝里转身
    if (p) { this.status = '吃完了找个地方'; yield* this.goTo(p.x, p.z, { speed: 1.1, near: 0.2, tries: 1 }); } this.status = '把爪子舔干净'; this.rig.setPose(this.pet.hamster ? 'nibble' : 'lap', 5);
    yield* this.wait(range(2.6, 4.2), (t) => { this.cupped(min(1, t * 2), sin(t * 1.7)); if (t < 0.4) return; this.action.lick = max(0, sin(t * 13)); this.rig.lookPitch += 0.012 * sin(t * 13); this.shutTo = 0.3; }); this.action.paw = null;
    this.shutTo = undefined; if (random() < 0.6) { this.status = '顺手洗了把脸'; this.rig.setPose('groom', 5); yield* this.wait(range(1.4, 2.4)); } this.rig.setPose('stand', 6); yield* this.wait(0.35);
  },

  // —— 跟你 ——
  // 手指停在旁边：鼻子凑上来闻，再轻轻舔几下
  *kiss() {
    const here = () => this.home.pointed(this.lv, true), k = this.k, near = (d) => { const q = here(); return q && off(q, this.c) < this.nose + d; }; let p = here(); if (!p || this.inside) return;
    if (!near(0.45)) yield* this.goTo(p.x, p.z, { speed: 1.25, near: this.nose + 0.2, tries: 1, until: () => !here() }); if (!near(1)) return; p = here(); if (off(p, this.c) > 0.4 * k) yield* this.faceTo(p);
    const linger = function* (T, each) { for (let t = 0; t < T;) { t += yield; if (!near(1.3)) return false; each(t); } return true; }; // 手指抬起来、挪远了就不接着舔
    const to = (lift) => { const q = here(), l = off(q, this.c) || 1, g = max(0, l - 0.07) / l; this.action.mouth = { x: this.c.x + (q.x - this.c.x) * g, y: this.y0 + lift * k, z: this.c.z + (q.z - this.c.z) * g }; this.reachOut = l < this.nose + 0.9 && l > 0.5 * k; };
    try {
      this.status = '凑过来闻你的手指'; this.rig.setPose('sniff', 5); this.action.sniff = 1; if (!(yield* linger(range(1.2, 1.8), (t) => to(0.36 + 0.03 * sin(t * 6))))) return;
      this.status = '轻轻舔你的手指'; yield* linger(range(1.6, 2.6), (t) => { to(0.35 + 0.02 * sin(t * 12)); this.action.lick = max(0, sin(t * 12)); this.action.lickUp = 0.3; this.shutTo = 0.4; });
    } finally { this.action.mouth = null; this.reachOut = false; this.action.sniff = undefined; this.shutTo = undefined; } yield* this.wait(0.3);
  },
  *idleFor(T, each) { for (let t = 0; t < T;) { const dt = yield; t += dt; if (this.touched) return true; each?.(t, dt); } return false; }, // 等着，又摸上了就返回 true
  // 摸到一半手停了：拿头顶两下，或者搭一只爪过来。又摸上了返回 true，接着享受
  *askMore() {
    const e = this.home.eye(), k = this.k; this.status = '还想让你摸摸'; this.lookAt = e; this.rig.setPose('sniff', 4); if (yield* this.idleFor(0.6)) return true;
    if (this.glad() < 0.4 && this.bond < 2) return yield* this.idleFor(0.9); let again;
    if (this.pet.hamster || random() < 0.5) { // 仓鼠胳膊短，伸出来也埋在肚皮的毛里，只拿头顶
      this.status = '拿头顶你的手'; this.lookAt = null; this.rig.setPose('crouch', 6);
      again = yield* this.idleFor(1.9, (t) => { const q = max(0, sin((t / 0.95) * PI * 2 - 0.5)); this.rig.lookPitch = -0.34 * ease(min(1, t * 3)) + 0.42 * q; this.rig.bob = 0.03 * k * q; this.rig.tilt = 0.14 * sin(t * 3.3); this.shutTo = 0.5; });
      this.rig.bob = this.rig.tilt = 0;
    } else {
      this.status = '搭一只爪过来'; this.rig.setPose('beg', 5); const i = random() < 0.5 ? 0 : 1, s = i ? 1 : -1;
      again = yield* this.idleFor(2.1, (t) => { if (t < 0.3) return; const w = ease(min(1, (t - 0.3) / 0.35)), p = [null, null], q = this.pit(s); q.x += sin(this.h) * k; q.y += (0.05 + 0.16 * sin(t * 6)) * k; q.z += cos(this.h) * k; p[i] = this.armTo(q, s, 0.55 + 0.4 * w); p[i].dir = { x: sin(this.h), y: 0.2, z: cos(this.h) }; this.paws(...p); }); // 往前平平地伸出来，伸到自己胳膊那么长
      this.action.paw = null;
    }
    this.shutTo = undefined; if (again) return true; this.status = '还想让你摸摸'; this.lookAt = e; this.rig.setPose('sniff', 4); return yield* this.idleFor(0.7);
  },

  // —— 跟同伴 ——
  // 站起来看的时候，旁边闲着的也跟着站
  echoStand() {
    const H = this.home; if (H.time < (H.echoed || 0) || H.reel || this.cast) return; H.echoed = H.time + 9; let n = 0;
    for (const o of this.mates((q) => off(q.c, this.c) < 3.4)) if (n < 2 && random() < 0.6) { n++; H.later.push([H.time + range(0.35, 0.8) * n, () => { if (o.free && !H.editing) o.interrupt(o.standToo(this), 'standToo'); }]); }
  },
  *standToo(o) {
    const h = o.h + clamp(wrap(atan2(o.c.x - this.c.x, o.c.z - this.c.z) - o.h), -0.3, 0.3), at = { x: this.c.x + 5 * sin(h), y: this.y0 + 0.7, z: this.c.z + 5 * cos(h) }; this.status = '也跟着站起来看'; if (abs(wrap(h - this.h)) > 1) yield* this.face(this.h + wrap(h - this.h) * 0.6);
    this.lookAt = at; this.action.sniff = 1; this.rig.setPose('rear', 5); yield* this.wait(range(1.4, 2.6)); this.action.sniff = undefined; this.lookAt = null; this.rig.setPose('stand', 6); yield* this.wait(0.35);
  },
  // 下巴搁在同伴背上歇着
  *cushion() {
    const o = this.nearest(this.mates((q) => off(q.c, this.c) < 7)); if (!o) return yield* this.pancake(); this.status = '去找' + o.pet.name;
    const side = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1; if (!(yield* this.approach(o, this.nose + o.r + 0.1, 1.1, [side, -side].flatMap((s) => [1.6, 1.3, 1.95].map((a) => o.h + s * a))))) return;
    yield* this.together(o, 'pillow', function* (o, d) {
      const s = sign(sin(wrap(atan2(this.c.x - o.c.x, this.c.z - o.c.z) - o.h))) || 1, z = -0.1; this.status = '拿' + o.pet.name + '当枕头'; o.status = '给' + this.pet.name + '当枕头'; o.rig.setPose('petted', 2.4); o.shutTo = 0.5; yield* this.faceTo(onSkin(o.rig, z, s * 0.6)); this.rig.setPose('sniff', 4);
      const lay = (lift) => { this.action.mouth = onSkin(o.rig, z, s * 0.35, lift); this.reachOut = true; };
      if (!(yield* this.beat(1.6, d, () => lay(0.17)))) return false; this.rig.setPose('flop', 2.2); this.shutTo = 0.85; o.rig.setPose('flop', 2);
      yield* this.beat(range(8, 15), d, (t) => { lay(0.13); o.shutTo = 0.8; this.action.deep = 0.5; }); this.endNose(); this.shutTo = o.shutTo = undefined; if (!d.on) return false; o.rig.setPose('crouch', 3); this.rig.setPose('crouch', 4); yield* this.beat(0.5, d); return d.on;
    });
    this.shutTo = undefined; if (random() < 0.5) yield* this.yawn();
  },
  // 地上睡成一堆的（两只以上挨着）：返回挨得最近的两只
  heap() {
    const L = this.home.pets.filter((o) => o !== this && o.lv === this.lv && o.asleep && o.onFloor && !o.slot && this.home.pets.filter((q) => q.pal === o && q.asleep).length < 2).sort((a, b) => off(a.c, this.c) - off(b.c, this.c));
    for (const a of L) for (const b of L) if (a !== b && off(a.c, b.c) < 1.7) return [a, b]; return null;
  },
  // 往两只中间拱，拱进去了再蜷下来
  *pileIn([a, b]) {
    const m = { x: (a.c.x + b.c.x) / 2, z: (a.c.z + b.c.z) / 2 }, u = atan2(b.c.x - a.c.x, b.c.z - a.c.z) + PI / 2, on = () => a.asleep && b.asleep, R = this.nose + 0.45; this.status = '去鼠堆那边';
    const p = [u, u + PI, u + 0.5, u - 0.5, u + PI + 0.5, u + PI - 0.5].map((q) => ({ x: m.x + sin(q) * R, z: m.z + cos(q) * R })).filter((q) => this.nav.clearance(q.x, q.z) > this.r + 0.04 && this.home.clearOf(this, q.x, q.z)).sort((q, r) => off(q, this.c) - off(r, this.c))[0]; if (!p) return false;
    if (!(yield* this.goTo(p.x, p.z, { speed: 1.1, near: 0.12, tries: 2, until: () => !on() })) || !on()) return false; this.pal = a; this.buddy = a; yield* this.faceTo(m); this.status = '往鼠堆里挤'; this.rig.setPose('crouch', 5); const h = this.h;
    yield* this.wait(2.4, (t, dt) => { const l = off(m, this.c) || 1; this.rig.bob = 0.012 * this.k * sin(t * 15); this.h = h + 0.16 * sin(t * 6) * min(1, t * 2, (2.4 - t) * 2); if (this.touching < 0.02 && l > 0.3) this.nudge(((m.x - this.c.x) / l) * 0.45 * dt, ((m.z - this.c.z) / l) * 0.45 * dt); }); this.rig.bob = 0;
    this.rig.mirror = random() < 0.5 ? 1 : -1; this.bendTo = this.rig.mirror * 2.6; yield* this.nap(range(24, 55), 'tucked'); this.pal = null; this.buddy = null; return true;
  },
  // 叼上一条纸。real：是从地上叼的（你给的），半路被叫走要还回地上，见 critter.js 的 tidy
  holdStrip(real) { this.hold(paperStrip(this.k), true); this.prop.userData.paper = !!real; },
  dropStrip() { const p = this.rig.mouthPoint(), s = this.inside; this.prop.userData.paper = false; if (s?.s.act === 'sleep') this.home.addNest(s.f); else this.home.dropPaper(p.x, p.z, this.lv); },
  // 弄一条纸来：地上有就叼，没有就从垫料里抽。返回叼到没有
  *fetchStrip() {
    const p = this.home.papers.filter((q) => !q.by && q.lv === this.lv && off(q, this.c) < 5).sort((a, b) => off(a, this.c) - off(b, this.c))[0];
    if (!p) { if (this.tread() === 'bare') return false; yield* this.scrape(1.1, this.tread() === 'bed' ? '从垫料里抽出一条纸' : '从垫子底下拽出一条纸'); }
    else {
      p.by = this; this.status = '去叼那条纸巾'; try { if (!(yield* this.goTo(p.x, p.z, { speed: 1.5, near: 0.95 * this.k, tries: 2 })) || !this.home.papers.includes(p)) return false; yield* this.faceTo(p); this.rig.setPose('bowl', 8); this.action.mouth = { x: p.x, y: this.y0 + 0.09, z: p.z }; this.reachOut = true; yield* this.wait(0.6); } finally { p.by = null; this.action.mouth = null; this.reachOut = false; }
      if (!this.home.papers.includes(p)) return false; this.home.takePaper(p);
    }
    this.say('rustle', 0.5); this.holdStrip(!!p); this.rig.setPose('stand', 7); this.real = !!p; return true;
  },
  // 两只叼着同一条纸，你拽过去，我拽回来
  *tug() {
    let o = this.nearest(this.mates((q) => q.need.energy > 0.2 && off(q.c, this.c) < 8)); if (!o) return yield* this.explore(); if (!(yield* this.fetchStrip())) return yield* this.explore(); const real = this.real;
    if (!o.freeFor(this)) o = this.nearest(this.mates((q) => q.need.energy > 0.2 && off(q.c, this.c) < 8)); this.status = '叼着纸条去找' + (o?.pet.name || '同伴'); let win = null;
    if (o && (yield* this.approach(o, this.nose + o.nose + 0.4 * (this.k + o.k) * 0.7, 1.4)) && this.prop) yield* this.together(o, 'tug', function* (o, d) {
      d.task = o.faceTo(this.c); yield* this.faceTo(o.c); if (!(yield* this.beat(0.35, d))) return false; const D = 0.4 * (this.k + o.k); // 两张嘴之间留多远
      this.drop(); const strip = this.home.ribbon(this, o, d, real), l = off(o.c, this.c) || 1, u = { x: (o.c.x - this.c.x) / l, z: (o.c.z - this.c.z) / l }, a = random() * 6, T = range(4, 6.5); let x = 0, said = 0;
      this.status = '跟' + o.pet.name + '拽一条纸巾'; o.status = '跟' + this.pet.name + '拽一条纸巾'; for (const p of [this, o]) p.rig.setPose('tug', 7); const room = (p, s) => this.nav.clearance(p.c.x + u.x * s * 0.1, p.c.z + u.z * s * 0.1) > p.r * 0.95 && p.home.clearOf(p, p.c.x + u.x * s * 0.1, p.c.z + u.z * s * 0.1, p === this ? o : this);
      const pull = (t, dt) => { // 谁使劲，两只一起往谁那边挪
        const to = 0.2 * sin(t * 1.9 + a) * min(1, t) + 0.05 * sin(t * 7.3), v = clamp((to - x) * 9, -0.9, 0.9) * dt, back = v < 0 ? this : o; if (abs(v) > 1e-5 && room(back, sign(v))) { x += v; for (const p of [this, o]) { p.c.x += u.x * v; p.c.z += u.z * v; } }
        const m = off(this.rig.mouthPoint(P), o.rig.mouthPoint(Q)), g = clamp((D - m) * 2, -0.4, 0.4) * dt * 0.5; if (room(this, -sign(g)) || g < 0) { this.c.x -= u.x * g; this.c.z -= u.z * g; } if (room(o, sign(g)) || g < 0) { o.c.x += u.x * g; o.c.z += u.z * g; }
        for (const [p, q, s] of [[this, o, 1], [o, this, -1]]) { const e = max(0, s * -sin(t * 1.9 + a)); p.lookAt = q.rig.joint[4]; p.h += clamp(wrap(atan2(q.c.x - p.c.x, q.c.z - p.c.z) - p.h), -1.5 * dt, 1.5 * dt); p.rig.lookYaw += 0.03 * e * sin(t * 17); p.action.sink = 0.8 * e; p.action.fold = 0.3 * e; p.rig.tilt += (0.12 * e * sin(t * 5) - p.rig.tilt) * min(1, dt * 6); }
        if (t > said) { said = t + range(1.4, 2.2); this.say('rustle', 0.35); }
      };
      if (!(yield* this.beat(T, d, pull))) return false;
      const w = random() * (this.k + o.k) < this.k ? this : o, z = w === this ? o : this; strip.keep = false; strip.done = true; for (const p of [this, o]) { p.lookAt = null; p.rig.tilt = 0; p.action.fold = 0; }
      w.holdStrip(real); w.status = '把纸巾拽过来了'; z.status = '没拽过' + w.pet.name; w.rig.setPose('trot', 7); z.rig.setPose('sit', 5); z.rig.handW.mouth = 0; z.rig.setPose('crouch', 6); z.lookAt = w.rig.joint[4]; yield* this.beat(0.7, d); z.lookAt = null; w.need.fun = min(1, w.need.fun + 0.5); z.need.fun = min(1, z.need.fun + 0.3);
      if (w === o) { const m = o.prop; d.next = () => o.carryOff(m, real); } win = w; return true;
    });
    if (win === this || (!win && this.prop)) yield* this.carryOff(this.prop, real);
  },
  // 拽赢的叼着纸回窝铺上；没有窝就跑到一边放下
  *carryOff(m, real) {
    if (!this.prop) { if (!m) return; this.holdStrip(real); } this.status = '叼着纸巾回窝'; this.rig.setPose('trot', 6); const s = this.bedHere(), ok = s && (yield* this.enter(s, 1.6)); if (!this.prop) return; const p = this.rig.mouthPoint(); this.drop();
    if (!ok) { if (real || this.home.papers.length < 3) this.home.dropPaper(p.x, p.z, this.lv); return; } if (real || random() < 0.3) this.home.addNest(s.f); this.status = '在铺窝'; this.rig.setPose('dig', 5); this.say('rustle', 0.7); yield* this.wait(range(1.6, 3)); this.tell('nest', { item: s.f.key });
  },
};

const N = 15;
export const pulling = {
  // 两张嘴之间绷着的那条纸
  ribbon(a, b, d, keep) {
    const g = new BufferGeometry(), idx = []; g.setAttribute('position', new Float32BufferAttribute(new Float32Array(N * 6), 3)); for (let i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); g.setIndex(idx);
    const mesh = new Mesh(g, paperStrip.mats[0]); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.moves = true; mesh.raycast = () => {}; this.scene.add(mesh); const r = { mesh, a, b, d, keep, done: false, t: 0 }; (this.ribbons ||= []).push(r); this.drawRibbon(r); return r;
  },
  drawRibbon({ mesh, a, b, t }) {
    const p = a.rig.mouthPoint(P), q = b.rig.mouthPoint(Q), l = hypot(q.x - p.x, q.z - p.z) || 1, sx = (q.z - p.z) / l, sz = -(q.x - p.x) / l, k = (a.k + b.k) / 2, w = 0.055 * k, slack = max(0, 0.62 * k - l), y0 = a.y0 + 0.02, A = mesh.geometry.attributes.position;
    for (let i = 0; i < N; i++) { const e = i / (N - 1), h = 4 * e * (1 - e), x = p.x + (q.x - p.x) * e, z = p.z + (q.z - p.z) * e, y = max(y0, p.y + (q.y - p.y) * e - (0.02 + 0.55 * slack) * h + 0.012 * h * sin(t * 26 + i * 0.9)), r = 0.35 * sin(e * PI * 2 + 0.6), W = w * (0.45 + 0.55 * h); A.setXYZ(2 * i, x + sx * W, y + r * W, z + sz * W); A.setXYZ(2 * i + 1, x - sx * W, y - r * W, z - sz * W); }
    A.needsUpdate = true; mesh.geometry.computeVertexNormals();
  },
  tendRibbons(dt) {
    if (!this.ribbons?.length) return;
    this.ribbons = this.ribbons.filter((r) => { r.t += dt; if (r.d.on && !r.done) { this.drawRibbon(r); return true; } this.scene.remove(r.mesh); r.mesh.geometry.dispose(); if (r.keep && !this.editing) { const p = r.a.rig.mouthPoint(P); this.dropPaper(p.x, p.z, r.a.lv); } return false; }); // 半路被叫走了，纸掉在地上
  },
  // 手指按在空地上不动，也算停在那儿
  touchAt(px, py) { this.finger = { px, py, at: this.time }; },
};
