// 开车的时候点了一下，点的是桌上哪儿：桌上的东西、房子，还是空桌面。桌上都有什么问 home/car-ground.js
import { Vector3 } from 'three';

const { sin, cos, min, max, hypot } = Math, o = new Vector3(), d = new Vector3();
// 光线多远碰到这块方方正正的东西，碰不到是无穷远
function reach(ray, s, y0, grow = 0) {
  const c = cos(s.a), n = sin(s.a), dx = ray.origin.x - s.x, dz = ray.origin.z - s.z; o.set(dx * c - dz * n, ray.origin.y - y0, dx * n + dz * c); d.set(ray.direction.x * c - ray.direction.z * n, ray.direction.y, ray.direction.x * n + ray.direction.z * c);
  let lo = 0, hi = 1e9; const w = s.w + s.r + grow, l = s.d + s.r + grow, y1 = s.top ?? s.h; for (const [k, a, b] of [['x', -w, w], ['y', s.low || 0, y1], ['z', -l, l]]) { const p = (a - o[k]) / (d[k] || 1e-9), q = (b - o[k]) / (d[k] || 1e-9); lo = max(lo, min(p, q)); hi = min(hi, max(p, q)); } return lo < hi ? lo : 1e9;
}
// 返回给 Trip.send 的：{ thing }、{ pen } 哪家仓鼠，或者 { x, z, why }；点到桌子外头、天上去了是 null
export function pick(home, x, y) {
  const car = home.car, G = car.trip.ground() || car.trip.G ? car.trip.G : null, ray = home.aim(x, y).ray; let t = 1e9, hit = null;
  for (const s of G.things) { if (!s.key || !s.h || s.key === 'dish') continue; const q = reach(ray, s, car.y); if (q < t) { t = q; hit = { thing: s }; } }
  for (const s of G.pens) { const q = reach(ray, s, car.y); if (q < t) { t = q; hit = { pen: s.pen }; } }
  // 房子一层一层认：围栏里头、楼上、侧屋
  const yard = G.house.find((s) => s.key === 'house'), P = home.plan, tops = home.flat || !P ? [] : P.LV.slice(0, home.lvs).map((f) => { const [a, b, c, e] = f.rect; return { x: (a + b) / 2, z: (c + e) / 2, a: 0, w: (b - a) / 2, d: (e - c) / 2, r: 0, low: 0, top: f.y + 2.6 }; });
  let q = reach(ray, { ...yard, h: 1.5 }, car.y); if (tops.length) tops[0].top = 1.5; for (const s of tops) q = min(q, reach(ray, s, car.y)); if (q < t) { const p = ray.at(q, new Vector3()); return { x: p.x, z: p.z, why: 'nest' }; }
  if (hit) return hit;
  // 小东西手指点不准，离得近也算
  const p = home.onPlane(x, y, car.y); if (!p) return null; const [a, b, c, e] = G.box; if (p.x < a - 4 || p.x > b + 4 || p.z < c - 4 || p.z > e + 4) return null;
  let best = null, bd = 26; for (const s of G.things) { if (!s.key || s.key === 'dish') continue; const [X, Y] = home.screen(new Vector3(s.x, car.y + (s.h || 0.4) * 0.5, s.z)), l = hypot(X - x, Y - y); if (l < bd) { bd = l; best = s; } }
  return best ? { thing: best } : { x: p.x, z: p.z };
}
