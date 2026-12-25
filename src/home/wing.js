// 侧屋的模型（plan.wing）：包在一座房子外头，哪种房子都能用。房子自己只管楼；侧屋什么样由 look 给，见 porch-wood.js
// look({ room, kit, plan }) 返回 { base, frame, top, lamp: [x, y, z], tick?(天多黑) }：台基和地板、框子和玻璃、屋顶，各是一个 Group，搭的时候照这个顺序落下来。
// 房子要给的：side(on) 在墙上开门（没有也行），kit 材料，glim 屋里那几盏灯（手机上只有一盏，借来用）
import { MathUtils, PointLight } from 'three';
const { damp, clamp, lerp } = MathUtils, HIGH = 8, LIFT = 3.2;
const out = (t) => 1 - (1 - t) ** 3, both = (t) => t * t * (3 - 2 * t);

export function withWing(inner, { room, plan, lite, look }) {
  if (plan.wing === null || !look) return inner;
  const w = plan.wing, G = { on: false, parts: [], lamp: null }; let shown = null, seat = null, late = 0, glow = 0;
  const lamp = lite ? null : new PointLight(0xffc98a, 0, 10, 1.5); if (lamp) inner.root.add(lamp); // 灯的盏数一直不变，免得搭起来那一下重编着色器
  const clear = () => { for (const p of G.parts) { inner.root.remove(p.g); p.g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } G.parts = []; };
  const set = (p) => { p.g.position.y = p.y; };
  const make = () => { clear(); const q = look({ room, kit: inner.kit, plan, lite }); G.lamp = q.lamp; G.tick = q.tick; G.parts = [q.base, q.frame, q.top].map((g) => ({ g, y: 0 })); for (const p of G.parts) inner.root.add(p.g); room.sweep(); };
  const move = (p, to, dur, wait, end, ease = out) => { p.m = { a: p.y, b: to, t: -wait, dur, end, ease }; }, moving = () => G.parts.some((p) => p.m);
  const run = (dt) => { for (const p of G.parts) if (p.m) { const m = p.m; m.t += dt; const e = clamp(m.t / m.dur, 0, 1); p.g.visible = m.t >= 0 || p.y < HIGH - 0.01; p.y = lerp(m.a, m.b, m.ease(e)); set(p); if (e === 1) { p.m = null; m.end?.(); } } };
  const finish = () => { for (let k = 0; k < 20 && moving(); k++) run(1); };
  const own = {
    build(k, how = {}) {
      if (moving()) finish(); const on = k > w, was = G.on, grow = on && !was && how.grow && !how.still && inner.n === plan.up(k); shown = null;
      if (!grow) { inner.side?.(on); const secs = inner.build(plan.up(k), how); if (on && !was) make(); if (!on) clear(); G.on = on; glow = 0; if (on !== was) room.sweep(); return secs; }
      make(); G.on = true; glow = 0; late = 0; if (plan.floors[w].ahead) inner.side?.(true); for (const p of G.parts) { p.y = HIGH; set(p); p.g.visible = false; }
      // 先放台基、墙上开门，再立框子和玻璃，盖上顶，灯才亮
      const [base, frame, top] = G.parts; move(base, 0, 0.8, 0.1, () => { inner.side?.(true); how.land?.(0); }); move(frame, 0, 0.9, 0.95, () => how.land?.(1)); move(top, 0, 0.85, 1.9, () => { how.land?.(2); }); return 3;
    },
    skip() { late = 0; inner.skip(); finish(); }, delay(s) { if (moving()) late = s; else inner.delay(s); },
    show(l = null, still) {
      if (l === shown) return; shown = l; if (moving()) finish(); const mine = l === w; inner.show(mine ? null : l, still); const top = G.parts[2]; if (!top) return;
      if (mine === !!top.gone) return; top.gone = mine; const end = mine ? () => { top.g.visible = false; } : null; if (still) { top.y = mine ? LIFT : 0; set(top); top.g.visible = !mine; } else { top.g.visible = true; move(top, mine ? LIFT : 0, 0.35, 0, end, mine ? (t) => t * t : both); }
    },
    rise: (l) => (l === w ? G.parts[0]?.y || 0 : inner.rise(l)), seen: (l) => (l === w ? G.on && !!G.parts[0]?.g.visible : inner.seen(l)),
    update(t, dt, d, sky, by) {
      inner.update(t, dt, d, sky, by); if (!G.on) { if (lamp) lamp.intensity = 0; return; }
      if (late > 0) { late -= dt; dt = Math.max(0, -late); } run(dt); G.tick?.(d);
      const up = moving() ? 0 : 1, to = up * (1.1 + 8.5 * (by ? by(0.12) : d)); glow = damp(glow, to, 7, dt); // 关灯、天黑都跟着 by 走
      if (lamp) { lamp.position.set(...G.lamp); lamp.intensity = glow; } else if ((shown ?? seat) === w && inner.glim?.[0]) { const p = inner.glim[0]; p.position.set(...G.lamp); p.distance = 11; p.intensity = glow * 1.3; }
    },
    dispose() { clear(); lamp?.dispose(); inner.dispose(); },
  };
  const api = Object.create(inner), get = (k, f, set) => Object.defineProperty(api, k, { get: f, set });
  for (const k in own) api[k] = own[k];
  get('n', () => (G.on ? w + 1 : inner.n)); get('busy', () => moving() || inner.busy); get('wing', () => (G.on ? G : null));
  get('look', () => seat, (l) => { seat = l; inner.look = l === w ? 0 : l; }); // 正在看哪一块，手机上那盏灯照那块
  get('lamps', () => [...(inner.lamps || []), ...(G.on && G.lamp && !moving() ? [[G.lamp[0], G.lamp[1] + 0.3, G.lamp[2], 0]] : [])]);
  return api;
}
