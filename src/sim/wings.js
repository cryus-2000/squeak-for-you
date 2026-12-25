// 侧屋（plan.wing）的账：什么时候能搭，存档里怎么放。只有规则，不碰画面。
// 窝里照平常算：侧屋是最后一块地面，家具的 lv、floors.seen 都接着楼往下数。上一版页面不认得这一块，见了会把层数当成坏的、把家具扔出去，
// 所以写进存档的时候拆开（apart）：老地方只写到楼为止，侧屋的另放一格 wings；读的时候再合上（joined）。s.wings[房子] = { from 从第几件小事开始数, ok 点过开工, said 提过没有 }
import { TYPES, planOf } from '../home/plans/index.js';

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), list = (v) => (Array.isArray(v) ? v : []), whole = (v, hi) => (Number.isInteger(v) && v > 0 ? Math.min(v, hi) : 0);
const SIDED = TYPES.filter((t) => planOf(t).wing !== null), LISTS = ['husks', 'papers', 'treats'];
const lvOf = (q) => (Array.isArray(q) ? q[q.length - 1] : q?.lv || 0); // 壳、纸巾、零食记成一串，末一个是第几块
// 一座房子的那几格在存档的哪儿：木屋是从前的老字段，别的在 houses 里
const at = (s, type) => (type === 'wood' ? { layout: obj(s.layouts).rats, floors: s.floors, marks: obj(s.marks).rats } : (({ layout, floors, marks }) => ({ layout, floors, marks }))(obj(obj(s.houses)[type])));
const put = (s, type, q) => (type === 'wood' ? { ...s, layouts: { ...obj(s.layouts), rats: q.layout }, floors: q.floors, ...(q.marks ? { marks: { ...obj(s.marks), rats: q.marks } } : {}) } : { ...s, houses: { ...s.houses, [type]: { ...s.houses[type], ...q } } });

export function apart(s) {
  if (!s || !SIDED.length) return s; const wings = {}; let out = s;
  for (const [type, w] of Object.entries(obj(s.wings))) wings[type] = w;
  for (const type of SIDED) {
    const w = planOf(type).wing, q = at(s, type); if (!q.floors) continue; const on = (p) => lvOf(p) >= w, seen = q.floors.seen > w, items = list(q.layout).filter(on), marks = Object.fromEntries(LISTS.map((k) => [k, list(obj(q.marks)[k]).filter(on)]));
    if (!seen && !items.length) continue; wings[type] = { ...wings[type], seen, items, marks };
    out = put(out, type, { layout: q.layout && q.layout.filter((p) => !on(p)), floors: { ...q.floors, seen: Math.min(w, q.floors.seen) }, marks: q.marks && { ...q.marks, ...Object.fromEntries(LISTS.map((k) => [k, list(q.marks[k]).filter((p) => !on(p))])) } });
  }
  return { ...out, wings };
}
// 楼还没搭满的时候侧屋先不算开着，里头的东西留着
export function joined(e) {
  const W = obj(e.wings); let out = e;
  for (const type of SIDED) {
    const k = obj(W[type]), w = planOf(type).wing, q = at(out, type); if (!k.items && !k.seen) continue; if (type !== 'wood' && !q.floors) continue;
    const f = obj(q.floors), rest = list(q.layout).filter((p) => lvOf(p) < w), m = obj(q.marks);
    out = put(out, type, { layout: q.layout ? [...rest, ...list(k.items)] : q.layout, floors: { ...f, seen: k.seen && f.seen >= w ? w + 1 : f.seen }, marks: { ...m, ...Object.fromEntries(LISTS.map((n) => [n, [...list(m[n]).filter((p) => lvOf(p) < w), ...list(obj(k.marks)[n])]])) } });
  }
  return out;
}
// 这一版不认识的房子原样留着
export const readWings = (e) => Object.fromEntries(Object.entries(obj(e.wings)).filter(([k, v]) => /^[a-z]{2,12}$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)).slice(0, 12).map(([k, v]) => [k, SIDED.includes(k) ? { from: whole(v.from, 1e9), ok: v.ok === true, said: whole(v.said, 2) } : v]));
