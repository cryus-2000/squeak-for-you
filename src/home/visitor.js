// 鼠鼠开着小车停到仓鼠家门口：住在里头的那只听见动静，跑过来扒着上沿，隔着围栏和它互相看看、闻闻。
// 谁来了、停在哪儿是 ui/visit.js 递过来的；来的那只坐在车上做什么见 driver-there.js
const { abs, hypot } = Math;

export const hosting = {
  // who 来的叫什么；x 它停在哪一段前面；at() 它的脑袋在哪儿；here() 还在不在
  *host(who, x, at, here) {
    if (this.lv) return; this.status = `听见小木车的声音，去看看是谁`; const spot = this.boardSpot(false, x); if (!spot) { this.status = `竖着耳朵听${who}的动静`; for (let t = 0; t < 14 && here();) { this.lookAt = at(); t += yield; } return; }
    const { f, s, i } = spot; s.taken[i] = this; this.slot = { f, s, seat: s.seats[i], i }; if (!(yield* this.goTo(spot.x, spot.z, { speed: 2.1, near: 0.05, tries: 3 })) || !here()) return void this.release();
    yield* this.face(0); if (abs(this.h) > 0.3) return void this.release(); this.status = `隔着围栏和${who}互相闻闻`; yield* this.climbOn(this.board(false), { sniff: 0.35 });
    for (let t = 0; t < 40 && here(); t += 1.2) yield* this.watchOut(1.2, at);
    if (!here()) { this.status = `看着${who}开远了`; yield* this.watchOut(1.6, at); } yield* this.climbOff(); this.release();
  },
};
// 停在那儿的车离围栏边上这一点近不近
export const close = (a, b, r = 9) => hypot(a.x - b.x, a.z - b.z) < r;
