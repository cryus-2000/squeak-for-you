// 房子自带的那几件（plan.fixtures）：当家具放进窝里，走路、睡觉、尾巴都认得它；点不动、不存、不卖。样子归房子的模型画
import { BoxGeometry, CircleGeometry, Group, Mesh, PlaneGeometry } from 'three';
import { BUILT, makeFurniture } from './furniture.js';
import { DRAWER as DR, FRONT, LEAN, heap } from './plans/book.js';
const hyp = Math.hypot;
// 看不见的一份实心样子，给尾巴碰：抽屉的底（布条面）、四边、画册
function shape(ox, oz) {
  const g = new Group(), box = (w, h, d, x, y, z, up = 0) => { const m = new Mesh(new BoxGeometry(w, h, d)); m.position.set(x - ox, y, z - oz); m.rotation.x = up; m.visible = false; g.add(m); }, [a, b] = DR.x, z1 = DR.z[1], [q0, q1, qh] = DR.notch, c = (a + b) / 2, hi = DR.brim, m = z1 / 2;
  box(b - a, DR.fill - 0.1, z1, c, DR.fill / 2 - 0.05, m); { const w = b - a - 0.22, d = z1 - 0.18, f = new PlaneGeometry(w, d, 30, 28), q = f.attributes.position; f.rotateX(-Math.PI / 2); for (let i = 0; i < q.count; i++) { const x = q.getX(i) + c, z = q.getZ(i) + d / 2 + 0.06; q.setXYZ(i, x - ox, heap(x, z) + 0.02, z - oz); } const o = new Mesh(f); o.visible = false; g.add(o); } /* 布堆的面，边上高一圈 */ for (const x of [a + 0.05, b - 0.05]) box(0.12, hi, z1 - FRONT, x, hi / 2, (z1 + FRONT) / 2); box(q0 - a, hi + 0.08, 0.15, (a + q0) / 2, (hi + 0.08) / 2, z1 + 0.02); box(b - q1, hi + 0.08, 0.15, (q1 + b) / 2, (hi + 0.08) / 2, z1 + 0.02); box(q1 - q0, qh, 0.15, (q0 + q1) / 2, qh / 2, z1 + 0.02);
  const dz = LEAN.a[2] - LEAN.b[2], H = LEAN.b[1] - LEAN.a[1]; box(LEAN.w, 0.17, hyp(dz, H), LEAN.x, (LEAN.a[1] + LEAN.b[1]) / 2 - 0.085, (LEAN.a[2] + LEAN.b[2]) / 2, Math.atan2(H, dz)); return g;
}
// 爬进爬出时脚踩的面：画册、抽屉前脸挖低的那一块、布条
const tread = (x, z) => {
  const { a, b, w } = LEAN; if (z > 3.46) return Math.abs(x - a[0]) > w / 2 + 0.02 || z > a[2] ? 0 : z < b[2] ? 0.81 : b[1] + ((b[1] - a[1]) * (b[2] - z)) / (a[2] - b[2]);
  return x > DR.x[0] && x < DR.x[1] && z > FRONT ? heap(x, z) + (z > 2.4 ? -0.05 : 0.02) : 0;
};
// 书架小屋的抽屉窝：抽屉和画册坡道是一件
const drawer = (P, q) => {
  const Z = P.zonesOf(q.lv, 99).filter((k) => ['drawer', 'lean'].includes(k.key)).map((k) => k.rect), x0 = Math.min(...Z.map((r) => r[0])), x1 = Math.max(...Z.map((r) => r[1])), z0 = FRONT, z1 = Math.max(...Z.map((r) => r[3])), x = (x0 + x1) / 2, z = (z0 + z1) / 2, to = ([a, y, b, ...r]) => [a - x, y, b - z, ...r];
  return { key: q.key, x, z, r: 0, a: 0, fixed: true, wears: '', group: shape(x, z), def: { name: q.name, size: [x1 - x0, z1 - z0], build() {}, climb: (q, u) => tread(q + x, u + z), solids: Z.map(([a, b, c, d]) => [(a + b) / 2 - x, (c + d) / 2 - z, (b - a) / 2, (d - c) / 2]), walls: [], spots: q.spots.map((s) => ({ ...s, from: [s.from[0] - x, s.from[1] - z], seats: s.seats.map(to), ways: s.ways.map((w) => ({ ...w, in: w.in.map(to), out: w.out.map(to) })) })) } };
};
// 洞里的地：看不见，托着一只指过去的时候认得出是这儿
const pad = (r) => { const g = new Group(); if (r) { const m = new Mesh(new CircleGeometry(r, 20).rotateX(-Math.PI / 2)); m.position.y = 0.01; m.visible = false; g.add(m); } return g; };
// 开着 n 块的时候有哪几件。kind：piece 是 furniture.js 里 BUILT 的一件家具，spot 是模型里能用的一处（样子归房子画）；别的（窗、座位、鸟窝）不占地，见 acts.js
export const fixed = (P, n, unit) => P.fixturesOf(n).filter((q) => q.kind === 'piece' || q.kind === 'spot').map((q) => {
  const base = { key: q.key, x: q.x, z: q.z, r: q.r || 0, a: q.a ?? ((q.r || 0) * Math.PI) / 2, fixed: true, wears: '', ...(q.lv ? { lv: q.lv } : {}) };
  if (q.kind === 'piece') return { ...base, group: makeFurniture(q.key, unit), def: BUILT[q.key] };
  return q.key === 'drawer' ? drawer(P, q) : { ...base, group: pad(q.r0), def: { name: q.name, size: [0, 0], solids: [], walls: [], soft: q.soft, pad: q.r0, spots: q.spots } };
});
