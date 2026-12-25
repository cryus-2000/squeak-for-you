// 侧屋里的事：什么时候想过去、在软垫上晒太阳。混进 Home.prototype 和 Critter.prototype。侧屋是什么见 plan.js
import { range } from './util.js';
const { min, sqrt, sin, random } = Math;

export const wingHome = {
  // 侧屋搭着就给它的取景和桌面那几处，没搭是 null
  get annex() { return this.plan.wing !== null && this.lvs > this.plan.base ? this.plan.view.side : null; },
  // 屋里有太阳晒：白天、没下雨下雪
  get sunny() { const s = this.sky; return !this.night && !((s?.rain || 0) > 0.3 || (s?.snow || 0) > 0.3); },
  // 有多想去侧屋：白天爱去，空着就更想；夜里没太阳，去得少
  draw(p) { const { wing } = this.plan; if (this.night) return 0.8; return (this.pets.some((o) => o !== p && (o.lv === wing || o.bound === wing)) ? 1.4 : 2.4) * (this.sunny ? 1 : 0.8); },
};
// 趴着的时候怎么说；别的垫子写在自己的 lie 里（furniture.js 的 BUILT）
const LIE = { go: '去晒太阳', rest: '去软垫上趴会儿', sun: '摊在软垫上晒太阳', night: '趴在软垫上看窗外', rain: '趴在软垫上听雨', snow: '趴在软垫上看雪', done: '晒够了，伸个懒腰' };
export const wingActs = {
  sunWants() { const H = this.home, { wing } = H.plan; if (wing === null || H.lvs <= wing) return {}; const want = this.nature?.want?.lounge ?? 1; return { bask: (H.sunny ? 0.8 + 0.5 * (1 - this.need.energy) : 0.15) * sqrt(want) }; },
  // 爬上软垫摊平，眼睛慢慢眯起来
  *bask() {
    const H = this.home, sun = H.sunny, a = range(0, 6), W = { ...LIE, ...H.items.find((f) => f.def.lie)?.def.lie }, doing = sun ? W.sun : H.night ? W.night : H.sky?.rain > 0.3 ? W.rain : W.snow;
    if (!(yield* this.use('bask', sun ? W.go : W.rest || W.go, doing, 'flop', sun ? [10, 24] : [6, 12], (t) => { this.shutTo = sun ? min(0.8, 0.12 * t) : 0.25; this.rig.lookYaw += 0.004 * sin(0.5 * t + a); }))) { this.shutTo = undefined; return; }
    this.shutTo = undefined; this.need.energy = min(1, this.need.energy + 0.12); if (random() < 0.55) { this.status = W.done; yield* this.stretch(); } else this.status = '歇够了，起来走走'; this.tell('bask', { item: this.usedSpot.f.key, sun });
  },
};
