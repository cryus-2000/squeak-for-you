// 家具的真实外形：把看得见的三角面收成一棵盒子树，尾巴拿它来探路。坐标是家具自己的（没缩放、没转过）。
import { Matrix4, Vector3 } from 'three';

const { abs, min, max } = Math, cache = new Map(), V = new Vector3(), out = { t: 1, x: 0, y: 0, z: 0 };

// 会动的、透明的、软的不算；它们各有各的办法。跑轮的圈和背板转起来还是那个样子，照算，只把一根根踏条略过
export const shapeId = (f) => f.key + '/' + (f.wears ?? f.s ?? ''); // 同一种家具换了样子，外形也另算
export function shapeOf(f) {
  const id = shapeId(f); let s = cache.get(id); if (s) return s;
  const u = f.group.userData, skip = new Set([u.nest, u.cloth, ...(u.peas || []), ...(u.flaps || []), u.front]), pos = [], up = new Matrix4();
  const walk = (o, m) => {
    if (skip.has(o) || (o.parent && o.parent === u.spin && /Box/.test(o.name || o.geometry.type))) return;
    if (o.isMesh && o.geometry.attributes.position && !o.isInstancedMesh && !o.material.transparent && !o.material.userData.thin) { const p = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) { V.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); pos.push(V.x, V.y, V.z); } }
    for (const c of o.children) { c.updateMatrix(); walk(c, new Matrix4().multiplyMatrices(m, c.matrix)); }
  };
  walk(f.group, up); s = solid(pos); cache.set(id, s); return s;
}
// 一串三角形（每个 9 个数）→ 盒子树
export function solid(pos) {
  const T = Float32Array.from(pos), mid = (i, a) => T[i * 9 + a] + T[i * 9 + 3 + a] + T[i * 9 + 6 + a];
  const make = (id) => {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const i of id) for (let q = 0; q < 9; q++) { const w = T[i * 9 + q], a = q % 3; if (w < b[a]) b[a] = w; if (w > b[a + 3]) b[a + 3] = w; }
    if (id.length <= 8) return { b, id }; let a = 0; for (let q = 1; q < 3; q++) if (b[q + 3] - b[q] > b[a + 3] - b[a]) a = q;
    id.sort((p, q) => mid(p, a) - mid(q, a)); const h = id.length >> 1; return { b, l: make(id.slice(0, h)), r: make(id.slice(h)) };
  };
  if (!T.length) return { T, N: 0 };
  // 树摊平成几个数组，走起来不用追着对象跑：box 六个数一盒；kid 是左边那支（右边在 more），叶子 kid 为 -1，三角从 from 数到 to
  const box = [], kid = [], more = [], from = [], to = [], tri = [];
  const lay = (n) => { const i = kid.length; box.push(...n.b); kid.push(-1); more.push(0); from.push(0); to.push(0); if (n.l) { kid[i] = lay(n.l); more[i] = lay(n.r); } else { from[i] = tri.length; tri.push(...n.id); to[i] = tri.length; } return i; };
  lay(make(Array.from({ length: T.length / 9 }, (_, i) => i)));
  return { T, N: kid.length, box: Float32Array.from(box), kid: Int32Array.from(kid), more: Int32Array.from(more), from: Int32Array.from(from), to: Int32Array.from(to), tri: Int32Array.from(tri) };
}
// 从 o 往 d 走一段（d 的长度就是要走的路），先碰到哪个面；带回走了几成和朝向自己的法线
const stack = new Int32Array(256);
export function cast({ T, N, box, kid, more, from, to, tri }, ox, oy, oz, dx, dy, dz) {
  if (!N) return null; let best = 1, hit = -1, top = 1; stack[0] = 0;
  const fx0 = abs(dx) < 1e-9, fy0 = abs(dy) < 1e-9, fz0 = abs(dz) < 1e-9;
  while (top) {
    const n = stack[--top], b = n * 6; let lo = 0, hi = best, x, y;
    if (fx0) { if (ox < box[b] || ox > box[b + 3]) continue; } else { x = (box[b] - ox) / dx; y = (box[b + 3] - ox) / dx; if (x > y) { const t = x; x = y; y = t; } if (x > lo) lo = x; if (y < hi) hi = y; if (lo > hi) continue; }
    if (fy0) { if (oy < box[b + 1] || oy > box[b + 4]) continue; } else { x = (box[b + 1] - oy) / dy; y = (box[b + 4] - oy) / dy; if (x > y) { const t = x; x = y; y = t; } if (x > lo) lo = x; if (y < hi) hi = y; if (lo > hi) continue; }
    if (fz0) { if (oz < box[b + 2] || oz > box[b + 5]) continue; } else { x = (box[b + 2] - oz) / dz; y = (box[b + 5] - oz) / dz; if (x > y) { const t = x; x = y; y = t; } if (x > lo) lo = x; if (y < hi) hi = y; if (lo > hi) continue; }
    if (kid[n] >= 0) { stack[top++] = kid[n]; stack[top++] = more[n]; continue; }
    for (let j = from[n], e = to[n]; j < e; j++) {
      const q = tri[j] * 9, ax = T[q], ay = T[q + 1], az = T[q + 2], ex = T[q + 3] - ax, ey = T[q + 4] - ay, ez = T[q + 5] - az, fx = T[q + 6] - ax, fy = T[q + 7] - ay, fz = T[q + 8] - az;
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (abs(det) < 1e-14) continue;
      const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det; if (t >= 0 && t < best) { best = t; hit = q; }
    }
  }
  if (hit < 0) return null;
  const ex = T[hit + 3] - T[hit], ey = T[hit + 4] - T[hit + 1], ez = T[hit + 5] - T[hit + 2], fx = T[hit + 6] - T[hit], fy = T[hit + 7] - T[hit + 1], fz = T[hit + 8] - T[hit + 2];
  let x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx, l = Math.hypot(x, y, z) || 1; if (x * dx + y * dy + z * dz > 0) l = -l;
  out.t = best; out.x = x / l; out.y = y / l; out.z = z / l; return out;
}
// 点 p 从 q 牵过来，离面至少 r：撞上了就贴着面滑过去，滑不开就停在面前
export function slide(s, q, p, r) {
  for (let n = 0; n < 4; n++) {
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, l = Math.hypot(dx, dy, dz); if (l < 1e-6) return;
    const k = 1 + r / l, h = cast(s, q.x, q.y, q.z, dx * k, dy * k, dz * k); if (!h) return;
    const w = h.t * k;
    if (n === 3) { const e = max(0, min(1, w - r / l)); p.x = q.x + dx * e; p.y = q.y + dy * e; p.z = q.z + dz * e; return; }
    const m = (w - 1) * (dx * h.x + dy * h.y + dz * h.z) + r; if (m <= 1e-5) return; p.x += h.x * m; p.y += h.y * m; p.z += h.z * m;
  }
}
