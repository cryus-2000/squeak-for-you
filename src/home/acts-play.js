// 小桥、干花车、地毯、花盆怎么用。混进 Critter.prototype，和 acts.js 里的一样是生成器
import { treatMesh } from './treats.js';
import { idleWants } from './idle.js';
import { pick, range } from './util.js';

const { sin, min, max, random } = Math;
// 有这件东西时想不想去用：acts.js 的 choose 拿来和别的事一起抽。night 夜里，L 是这只的脾气，n 是它这会儿的需要
export const wants = ({ L, n, night }) => ({ cross: 0.4 * (L.climb || 0.6) + 0.25 * L.explore, forage: 0.3 + 0.35 * (1 - n.food), smell: 0.22 * L.explore, lounge: (night ? 0.2 : 0.4) + 0.4 * (1 - n.energy), ...idleWants({ L, n }) });
export const playActs = {
  // 从一头上桥，在顶上站一会儿，从另一头下来。桥上一次只走一只
  *cross() {
    const all = this.find('cross', (f) => f.spots.every((s) => !s.taken[0])), d = (q) => { const [x, z] = this.home.local(q.f, this.c.x, this.c.z); return Math.hypot(x - q.s.from[0], z - q.s.from[1]); };
    const s = all.sort((a, b) => d(a) - d(b))[0]; if (!s) return yield* this.explore();
    this.status = '走上小木桥'; const other = s.f.spots.find((q) => q !== s.s); other.taken[0] = this; // 那头先占着，免得对面也上来一只
    try {
      if (!(yield* this.enter(s, 1.5))) return;
      this.status = '站在桥顶上看看'; this.rig.setPose('sniff', 5); this.action.sniff = 1; const a = random() * 6;
      yield* this.wait(range(1.4, 3.6), (t) => { this.rig.lookYaw += 0.014 * sin(t * 1.6 + a); }); this.action.sniff = undefined;
      this.need.fun = min(1, this.need.fun + 0.3); this.status = '从桥那头下来'; yield* this.leave(); this.tell('cross', { item: 'bridge' });
    } finally { if (other.taken[0] === this) other.taken[0] = null; }
  },
  // 扒着车板翻一翻，挑一朵坐下来吃
  *forage() {
    if (!(yield* this.use('forage', '去翻干花车', '扒着车板挑干花', 'perch', [2.6, 4.6], (t, dt) => { if (t < dt * 1.5) this.say('rustle', 0.5); this.rig.lookPitch += 0.012 * sin(t * 9); if (this.action.mouth) this.action.mouth.x = this.reachAt.x + 0.05 * sin(t * 1.7); }))) return;
    yield* this.sitBack(); this.hold(treatMesh('seed', 0.8 * this.k)); this.status = '抱着花籽在啃'; this.rig.setPose('sit', 6); this.say('gnaw', 0.4); yield* this.wait(range(2.4, 3.6)); this.drop(); this.need.food = min(1, this.need.food + 0.06); this.tell('forage', { item: 'cart' });
  },
  *smell() {
    if (!(yield* this.use('smell', '去闻闻花', '踮着脚闻花', 'perch', [2.2, 4.2], (t) => { this.action.sniff = 1; this.rig.lookPitch += 0.006 * sin(t * 5); }))) return;
    this.action.sniff = undefined; yield* this.sitBack(); if (random() < 0.5) { this.status = '闻完洗把脸'; this.rig.setPose('groom', 6); yield* this.wait(range(1.4, 2.6)); } this.tell('smell', { item: this.usedSpot.f.key });
  },
  // 地毯是平的，走过去就趴下，不占门口也不用爬
  *lounge() {
    const s = pick(this.find('lounge')); if (!s) return yield* this.explore();
    s.s.taken[s.i] = this; this.slot = s; this.status = '往地毯那边走'; const u = this.home.unit, f = s.f;
    if (!(yield* this.goTo(f.x, f.z, { speed: 1.3, lv: f.lv || 0 })) || f.gone) { this.release(); return; }
    this.perched = false; this.status = '踩踩地毯'; this.rig.setPose('dig', 5); yield* this.wait(range(0.7, 1.3));
    this.status = '摊在地毯上'; this.rig.setPose('flop', 2.5); this.shutTo = 0.5; yield* this.wait(range(6, 14)); this.shutTo = undefined; this.need.energy = min(1, this.need.energy + 0.05);
    if (random() < 0.6) yield* this.stretch(); this.tell('lounge', { item: 'rug' }); this.release();
  },
};
