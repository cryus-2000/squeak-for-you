// 布置完了，添了新东西：一两只先凑过去闻闻，别的抬头看看；都睡着、都在忙就算了
import { toWorld } from './nav.js';
const { hypot, sin, cos, random, PI } = Math;

function* nosey(f, at, lv, name) {
  this.status = `去看新的${name}`;
  if (!(yield* this.goTo(at.x, at.z, { speed: 1.7, near: 0.12, tries: 3, lv }))) return;
  yield* this.faceTo({ x: f.x, z: f.z }); this.status = `在闻新的${name}`; this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(1.3 + random() * 0.8);
  if (random() < 0.6) { this.rig.setPose('rear', 5); this.action.sniff = 1; yield* this.wait(1.2); }
  this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.wait(1); this.status = '闻完了，回头看你'; this.lookAt = this.home.eye(); yield* this.wait(1.2); this.lookAt = null; this.rig.setPose('stand', 5);
}
// 手上没要紧事的才去：睡着的、在打闹的、在窝里的、正吃着喝着的都不打扰；还在半路上的可以改主意
const idle = (p) => !p.held && !p.busy && !p.asleep && !p.fond && !p.inside && !p.link && !p.duet && !p.prop && !p.queue && !p.guest && p.bound === null && p.onFloor && p.rig.group.visible && !(p.slot && p.mode === 'still') && !(p.fresh > p.home.time);

// items：刚摆下的、换了样子的，最后动过的排最后。刚回到窝里都要抖抖毛，等一会儿再挑；那一层没有闲着的，过一会儿再看一次，最后就算了。went(p)：谁去了
export function noticeNew(home, items, went = () => {}) {
  const f = [...items].reverse().find((q) => home.items.includes(q)); if (!f) { const e = home.eye(); home.later.push([home.time + 1, () => home.alert(e.x, e.z, 0.5)]); return; }
  const lv = f.lv || 0, group = f.group; let sent = 0, turn = 0; const used = [], began = home.time;
  function look() {
    if (home.vetting && home.vetting.doing === 'nosey' && home.time - began < 40) { home.later.push([home.time + 0.8, look]); return; } // 有一只专管验收的，等它闻完别的才过来
    if (home.editing || !home.items.includes(f) || f.group !== group) return;
    if (!sent && turn < 4 && home.pets.some((q) => q.nature.react.new === 'vet' && q.lv === lv && !q.asleep && q.doing !== 'nosey' && !idle(q))) { turn++; home.later.push([home.time + 1.1, look]); return; } // 它手头还有事，稍微等等它
    const nav = home.navs[lv], a = home.footprint(f), spots = f.spots.flatMap((s) => [s.from, s.to]).filter(Boolean).map((q) => toWorld(f, home.unit, ...q));
    for (let k = 0; k < 12; k++) { const t = (k / 12) * 2 * PI; spots.push({ x: f.x + sin(t) * (a.w + 0.75 * home.unit), z: f.z + cos(t) * (a.d + 0.75 * home.unit) }); }
    const far = (p) => hypot(p.c.x - f.x, p.c.z - f.z) - 3 * (p.pet.likes?.explore || 0) * random() + (p.eager() || 0);
    for (const p of home.pets.filter((q) => q.lv === lv && idle(q) && q.doing !== 'nosey' && q.eager() !== null).map((q) => [far(q), q]).sort((x, y) => x[0] - y[0]).map((q) => q[1])) {
      const at = spots.find((s) => nav.clearance(s.x, s.z) > p.r + 0.05 && home.clearOf(p, s.x, s.z) && !used.some((u) => hypot(u.x - s.x, u.z - s.z) < 1.5 * p.k)); if (!at) continue;
      used.push(at); p.interrupt(p.newcomerTo(f, at, nosey.call(p, f, at, lv, f.def.name)), 'nosey'); if (!sent++) { went(p); home.alert(f.x, f.z, 0.5, lv); } if (sent > 1) return; break;
    }
    if (++turn < 8) home.later.push([home.time + 1.1, look]);
  }
  home.later.push([home.time + 1.3, look]);
}
