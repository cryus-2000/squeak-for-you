// 身体的真实外形：给碰撞、贴身和点选用。用的就是蒙皮时那几节骨头，所以看见的和算出来的是一回事。
import { smooth, surfaceAt } from './species.js';

const { sin, cos, max, min, PI, hypot, abs } = Math;
const cache = new Map();
function table(sp) {
  let t = cache.get(sp); if (t) return t;
  const S = sp.sections, z0 = S[0][0], z1 = S[S.length - 1][0], n = 72, rows = [];
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n, side = surfaceAt(sp, z, PI / 2), top = surfaceAt(sp, z, 0), low = surfaceAt(sp, z, PI);
    rows.push([side[0], (top[1] + low[1]) / 2, (top[1] - low[1]) / 2]);
  }
  const pts = [];
  // 采样点：沿身体 11 圈，每圈 8 个
  for (let i = 0; i < 11; i++) {
    const z = z0 + 0.05 + (z1 - z0 - 0.075) * (i / 10); let j = 0; while (j < 3 && z > sp.joints[j + 1]) j++;
    const w = z > sp.joints[4] ? 1 : smooth(0.08, 0.92, (z - sp.joints[j]) / (sp.joints[j + 1] - sp.joints[j]));
    for (let a = 0; a < 8; a++) { const p = surfaceAt(sp, z, ((a + (i % 2) * 0.5) / 8) * PI * 2); pts.push([p[0], p[1], p[2], j, w]); }
  }
  t = { rows, z0, z1, n, pts }; cache.set(sp, t); return t;
}

// 绑定坐标的一点 → 世界
export function skin(rig, x, y, z, out = {}) {
  const J = rig.sp.joints; let j = 0; while (j < 3 && z > J[j + 1]) j++;
  const w = z > J[4] ? 1 : smooth(0.08, 0.92, (z - J[j]) / (J[j + 1] - J[j]));
  return blend(rig, x, y, z, j, w, out);
}
function blend(rig, x, y, z, j, w, out) {
  const a = rig.bones[j].elements, b = rig.bones[j + 1].elements, v = 1 - w;
  out.x = v * (a[0] * x + a[4] * y + a[8] * z + a[12]) + w * (b[0] * x + b[4] * y + b[8] * z + b[12]);
  out.y = v * (a[1] * x + a[5] * y + a[9] * z + a[13]) + w * (b[1] * x + b[5] * y + b[9] * z + b[13]);
  out.z = v * (a[2] * x + a[6] * y + a[10] * z + a[14]) + w * (b[2] * x + b[6] * y + b[10] * z + b[14]);
  return out;
}
// 身体表面上的一点（z 沿身长，a 从背脊量起的角度），抬高 lift
export function onSkin(rig, z, a, lift = 0, out = {}) {
  const p = surfaceAt(rig.sp, z, a), m = table(rig.sp), row = m.rows[Math.round(((z - m.z0) / (m.z1 - m.z0)) * m.n)];
  const dx = p[0], dy = p[1] - row[1], l = hypot(dx, dy) || 1;
  return skin(rig, dx + (dx / l) * lift, p[1] + (dy / l) * lift, z, out);
}
const L = [0, 0, 0], Q = [0, 0, 0];
const inv = (e, x, y, z, k2, o, f = 1) => { // f：胖出来的那一点，见 rig.js 的 girth
  const q = k2 * f * f; x -= e[12]; y -= e[13]; z -= e[14]; o[0] = (x * e[0] + y * e[1] + z * e[2]) / q; o[1] = (x * e[4] + y * e[5] + z * e[6]) / q; o[2] = (x * e[8] + y * e[9] + z * e[10]) / k2; };

// 这一点肯定碰不着这只吗：身子最外头那一圈框，往外再放宽 pad。框跟着姿势走，动过才重算（rig.boxed）
const reach = (sp) => (sp.girthy ||= Math.max(...table(sp).rows.map((r) => max(r[0], abs(r[1]) + r[2] - sp.spineY, r[2])), sp.joints[0] - table(sp).z0, table(sp).z1 - sp.joints[4]) * 1.2 + 0.05);
export function clearOf(rig, x, y, z, pad) {
  const B = (rig.hull ||= new Float64Array(6)); if (!rig.boxed) { rig.boxed = true; const e = reach(rig.sp) * rig.k; B[0] = B[1] = B[2] = 1e9; B[3] = B[4] = B[5] = -1e9; for (const j of rig.joint) { B[0] = min(B[0], j.x - e); B[1] = min(B[1], j.y - e); B[2] = min(B[2], j.z - e); B[3] = max(B[3], j.x + e); B[4] = max(B[4], j.y + e); B[5] = max(B[5], j.z + e); } }
  return x < B[0] - pad || x > B[3] + pad || z < B[2] - pad || z > B[5] + pad || y < B[1] - pad || y > B[4] + pad;
}
// 点陷进身体多深（世界单位，负数 = 在外面）；hit 里带回向外的方向
export function depth(rig, x, y, z, hit) {
  const { sp, bones } = rig, J = sp.joints, k2 = rig.k * rig.k, t = table(sp); let best = -9;
  for (let j = 0; j < 4; j++) {
    const a = bones[j].elements, X = x - a[12], Y = y - a[13], Z = z - a[14], fat = rig.girth[j], k3 = k2 * fat * fat; L[2] = (X * a[8] + Y * a[9] + Z * a[10]) / k2; // 先看落在哪一节，不在这一节的不往下算
    if (j > 0 && L[2] < J[j] - 0.12) continue; if (j < 3 && L[2] > J[j + 1] + 0.12) continue;
    L[0] = (X * a[0] + Y * a[1] + Z * a[2]) / k3; L[1] = (X * a[4] + Y * a[5] + Z * a[6]) / k3;
    const w = smooth(0.08, 0.92, (L[2] - J[j]) / (J[j + 1] - J[j]));
    inv(bones[j + 1].elements, x, y, z, k2, Q, rig.girth[j + 1]);
    const lx = L[0] * (1 - w) + Q[0] * w, ly = L[1] * (1 - w) + Q[1] * w, lz = L[2] * (1 - w) + Q[2] * w;
    if (lz < t.z0 || lz > t.z1 || (j > 0 && lz < J[j] - 0.02) || (j < 3 && lz > J[j + 1] + 0.02)) continue;
    const r = t.rows[Math.round(((lz - t.z0) / (t.z1 - t.z0)) * t.n)], ex = lx / (r[0] + 1e-4), ey = (ly - r[1]) / (r[2] + 1e-4), q = hypot(ex, ey), d = (1 - q) * min(r[0], r[2]) * rig.k;
    if (d > best) {
      best = d;
      if (hit) { const e = bones[w > 0.5 ? j + 1 : j].elements, nx = ex / (r[0] + 0.05), ny = ey / (r[2] + 0.05), l = (hypot(nx, ny) || 1) * rig.k; hit.x = (nx * e[0] + ny * e[4]) / l; hit.y = (nx * e[1] + ny * e[5]) / l; hit.z = (nx * e[2] + ny * e[6]) / l; }
    }
  }
  return best;
}
export function samples(rig) {
  const pts = table(rig.sp).pts, out = (rig.samples ||= new Float32Array(pts.length * 3)); const o = {};
  for (let i = 0; i < pts.length; i++) { const p = pts[i]; blend(rig, p[0], p[1], p[2], p[3], p[4], o); out[i * 3] = o.x; out[i * 3 + 1] = o.y; out[i * 3 + 2] = o.z; }
  return out;
}
// 两只之间最深的一处重叠；方向是把 a 推开的水平方向
const H = {};
export function overlap(a, b, pa, pb, margin = 0) {
  let d = 0, x = 0, z = 0, px = 0, pz = 0;
  for (const [p, other, s] of [[pa, b, 1], [pb, a, -1]]) for (let i = 0; i < p.length; i += 3) {
    if (clearOf(other, p[i], p[i + 1], p[i + 2], margin)) continue; const q = depth(other, p[i], p[i + 1], p[i + 2], H) + margin;
    if (q > d) { d = q; x = H.x * s; z = H.z * s; px = p[i]; pz = p[i + 2]; }
  }
  if (!d) return null;
  const l = hypot(x, z);
  let cx = a.joint[2].x - b.joint[2].x, cz = a.joint[2].z - b.joint[2].z; const m = hypot(cx, cz) || 1; cx /= m; cz /= m;
  if (l < 0.35) { x = cx; z = cz; } else { x = x / l + cx * 0.35; z = z / l + cz * 0.35; const n = hypot(x, z) || 1; x /= n; z /= n; }
  return { d, x, z, px, pz };
}
export const near = (a, b) => { const r = 1.02 * (a.k + b.k), p = a.joint[2], q = b.joint[2]; return abs(p.x - q.x) < r && abs(p.z - q.z) < r && abs(p.y - q.y) < 2.6 && hypot(p.x - q.x, p.z - q.z) < r; };
