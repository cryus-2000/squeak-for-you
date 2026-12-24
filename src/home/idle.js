// 没事的时候的小动作：打哈欠（会传给旁边的）、抬后腿挠痒。混进 Critter.prototype，和 acts.js 里的一样是生成器
import { ease, range } from './util.js';

const { sin, cos, min, max, random, hypot } = Math;
export const idleWants = ({ L, n }) => ({ yawner: 0.08 + 0.4 * max(0, 0.7 - n.energy), itch: 0.2 + 0.08 * (L.wash || 1) });
export const idleActs = {
  // 什么姿势都能打：头慢慢仰起来，嘴张圆，眼睛挤成一条缝，收的时候咂一下嘴
  *yawn(T = 1.7) {
    const was = this.shutTo; yield* this.wait(T, (t) => {
      const q = t / T, e = ease(min(1, q / 0.42)) * (1 - ease(max(0, min(1, (q - 0.62) / 0.3)))); this.action.gape = e; this.action.fold = 0.2 * e; this.shutTo = 0.95 * e; this.rig.lookPitch = max(this.rig.lookPitch, 0.5 * e); this.action.deep = 1.4 * e;
    });
    this.action.fold = 0; this.shutTo = was; yield* this.wait(0.3, (t) => { this.action.gape = 0.22 * max(0, sin(t * 21)); }); this.passYawn();
  },
  // 哈欠会传：旁边闲着的那只，过一会儿也来一个
  passYawn() {
    const H = this.home; if (H.time < (H.yawned || 0)) return; H.yawned = H.time + 14; const q = H.pets.filter((o) => o !== this && o.free && o.lv === this.lv && hypot(o.c.x - this.c.x, o.c.z - this.c.z) < 3.6)[0];
    if (q && random() < 0.7) H.later.push([H.time + range(0.8, 1.8), () => { if (q.free) q.interrupt(q.yawner(), 'yawner'); }]);
  },
  *yawner() { this.status = '打了个哈欠'; this.rig.setPose('crouch', 4); yield* this.wait(0.3); yield* this.yawn(); if (random() < 0.45) yield* this.stretch(); },
  // 歪过身子，一条后腿飞快地挠几下，停一停，闻闻脚，再挠
  *itch(side) {
    this.status = '抬后腿挠痒'; if (random() < 0.4) yield* this.stroll(); this.status = '抬后腿挠痒'; if (!side) { const e = this.home.eye(), q = (e.x - this.c.x) * cos(this.h) - (e.z - this.c.z) * sin(this.h); side = q > 0 ? 1 : -1; } /* 朝你这边弯，抬起来的脚才看得见 */ const s = (this.rig.mirror = side), leg = s > 0 ? 1 : 0;
    this.rig.setPose('scratch', 5); this.bendTo = s * 0.9; yield* this.wait(0.4);
    for (let n = 2 + (random() < 0.4 ? 1 : 0); n--;) {
      const T = range(0.8, 1.4); this.say('rustle', 0.22); yield* this.wait(T, (t) => { const w = min(1, t * 7) * min(1, (T - t) * 7); this.action.itch = { leg, w: max(0, w), t }; this.shutTo = 0.55 * w; this.rig.tilt = s * 0.14 * w; this.rig.lookPitch += 0.012 * w * sin(t * 55); this.rig.bob = 0.004 * this.k * w * sin(t * 55); });
      this.rig.bob = 0; yield* this.wait(range(0.25, 0.5));
    }
    this.shutTo = undefined; this.rig.tilt = 0; this.bendTo = 0; this.rig.setPose('stand', 5); yield* this.wait(0.35); if (random() < 0.5) yield* this.shakeOff(0.6);
  },
};
