// 小木车开到仓鼠家门口：把两个窝连起来。平时一个窝只管自己，这里把车停在哪儿告诉那一家，再把那只的脑袋在哪儿告诉车上的这只。
// 那一家看得见才画、才走（row.js），所以它也是进了画面才跑过来；还没搭好就趁路上搭
import { PETS } from '../pets.js';
import { close } from '../home/visitor.js';

const { sin, cos } = Math, SIDE = 2.1;
export function createVisit({ row, homes, warm }) {
  let asked = 0;
  return {
    // 每帧一次：眼前是 home（鼠鼠家），dt 秒
    frame(home, dt) {
      const car = home.car; if (!car) return; const key = car.trip.goal?.thing?.pen, p = car.rider; if (!key || !p?.outing?.on) { car.host = null; return; }
      const h = homes.get(key); if (!h?.warm) { car.host = null; if ((asked -= dt) < 0) { asked = 0.05; warm(key); } return; }
      const o = row.place(h), q = h.pets[0], g = car.trip.goal; if (!q) { car.host = null; return; } const v = q.rig.joint[4];
      car.host = { name: PETS[q.index].name, state: q.asleep ? 'asleep' : q.doing === 'host' && q.lean ? 'up' : 'coming', x: v.x + o.x, y: v.y, z: v.z + o.z };
      if (q.asleep || q.doing === 'host' || q.next === 'host' || q.held || q.queue || q.fond || q.duet || q.cast || q.acting || q.doing === 'stroked' || !q.rig.group.visible || h.time < (q.called || 0) /* 手里的事放得下就过来，和你叫它一样；没过得来，隔几秒再听一回 */ || !close(car.pos, g) || !(car.trip.road || car.trip.mode === 'there') || (car.trip.mode === 'there' && car.trip.since > 8)) return;
      const J = p.rig.joint[4], e = car.trip.road?.L.at(-1) || car.pos, a = home.cam?.az ?? home.view.az, dz = h.span(0)[3] + o.z - 0.7 - e.z - 0.7 * cos(e.h), x = e.x + 0.7 * sin(e.h) + (dz * sin(a) + (sin(e.h) < 0 ? -SIDE : SIDE)) / cos(a) - o.x; // 从你这儿看过去，它扒在车头冲着的那边，脸不给车上的挡住
      const at = () => ({ x: J.x - o.x, y: J.y, z: J.z - o.z }), here = () => car.trip.goal === g && car.rider === p && !home.dead; q.interrupt(q.host(PETS[p.index].name, x, at, here), 'host'); q.called = h.time + 3;
    },
  };
}
