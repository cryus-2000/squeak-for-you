// 关灯：天先黑下来，灯一盏一盏灭，醒着的就在自己待的地方趴下。wakeUp() 再亮回来。
// 只动画面和它们这会儿在做的事，不碰存档。开始界面的“关灯”用，见 src/ui/menu.js
import { ease } from './util.js';
const { min, max } = Math, clamp = (v, a, b) => min(b, max(a, v)), OFF = 0.5;

export const bedtime = {
  // 返回要多久（秒）。brief 快一点；不要晃动的人（still）一下就暗
  tuckIn(brief) {
    if (this.dark) return 0; if (this.tuck) { const T = this.tuck; T.back = false; T.t = T.end; this.mix({ dim: 1, gold: 0 }, this.still ? 0 : 0.9); if (this.still) T.on = 1; return this.still ? 0 : 1.1; } // 灯还没亮全又要关：从这会儿的亮度接着暗下去
    const day = !((this.light?.dim ?? +this.night) > 0.9), k = brief ? 0.45 : 1, dusk = day ? 2.6 * k : 0, from = dusk + 0.25, span = 2.7 * k;
    this.evening = Infinity; this.mix({ dim: 1, gold: 0 }, this.still ? 0 : dusk);
    const T = (this.tuck = { t: 0, from, span, end: from + span + OFF, on: 1, out: 0, said: 0 }); if (this.still) T.t = T.end;
    this.pets.forEach((p, i) => {
      if (p.asleep) return; if (!p.ready || p.lean || p.link) { p.need.energy = min(p.need.energy, 0.05); return; } // 正在爬、在窝里、在忙的：忙完了自己去睡
      p.interrupt((function* () { yield* p.wait(0.3 + 0.35 * i * k); p.status = '困了，就地趴下'; if (!(yield* p.offWay())) return yield* p.idle(); p.need.energy = min(p.need.energy, 0.3); yield* p.nap(90); })(), 'sleep');
    });
    return T.end - T.t;
  },
  // 等不及了：半秒里都关好，不是啪地一下黑
  hushNow() { if (this.tuck) this.tuck.rush = true; },
  wakeUp() { const T = this.tuck; if (!T || T.back) return; T.back = true; this.mix(null, this.still ? 0 : 1.2); if (this.still) T.on = 0; },
  get dark() { return !!this.tuck && !this.tuck.back; },
  // lighting 算完这一帧的灯以后来一下：楼顶的先灭，底下的后灭，最后屋里也沉下去
  snuff(dt) {
    const T = this.tuck; if (!T) return; if (T.back) T.on = max(0, T.on - dt / 1.1); else { if (T.rush && this.sweep) this.sweep.t += 9 * dt; T.t = min(T.end, T.t + dt * (T.rush ? 10 : 1)); T.on = min(1, T.on + dt / 1.1); }
    const lit = this.lampAt, on = ease(T.on), out = (u) => ease(clamp((T.t - T.from - (1 - u) * T.span) / OFF, 0, 1)) * on; this.lampAt = (u) => lit(u) * (1 - out(u));
    T.out = out(0); this.expose(1 - 0.38 * T.out); this.room.hush(T.out);
    const B = this.room.house?.bulbs?.material; if (B?.color) { T.bulb ||= B.color.clone(); B.color.copy(T.bulb).multiplyScalar(1 - 0.93 * out(0.75)); } // 灯串上的小灯泡自己是亮的，也压下去
    if (!T.back && T.t < T.end) for (const [k, u] of [0.95, 0.5, 0.02].entries()) if (T.said === k && out(u) > 0.35) { T.said = k + 1; this.sound?.('place', null, 0.12); } // 木头开关轻轻一声
    if (!T.on) { this.tuck = null; this.expose(1); this.room.hush(0); }
  },
};
