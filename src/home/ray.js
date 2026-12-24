// 一条线碰不碰得到这些模型。结果和 three 的 intersectObjects(…).length > 0 一样，只是不挨个三角量：
// 挨着的三十来片先装一个盒子，线不过盒子就整堆跳过去；碰到一片就够了，不用全找出来排先后。测试见 test/thrift.test.cjs
import { BackSide, DoubleSide, Matrix4, Raycaster, Vector3 } from 'three';

const { min, max, abs } = Math, CHUNK = 32, cache = new WeakMap(), slow = new Raycaster(), o = new Vector3(), d = new Vector3();

export function pack(g) {
  const P = g.attributes.position, I = g.index, had = cache.get(g); if (had && had.P === P && had.at === P.version && had.I === I) return had;
  const n = Math.floor((I ? I.count : P.count) / 3), A = P.isInterleavedBufferAttribute || P.normalized ? null : P.array, J = I?.array, T = new Float32Array(n * 9), B = new Float32Array(Math.ceil(n / CHUNK) * 6);
  for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) { const v = J ? J[t * 3 + c] : t * 3 + c, k = t * 9 + c * 3; if (A) { T[k] = A[v * 3]; T[k + 1] = A[v * 3 + 1]; T[k + 2] = A[v * 3 + 2]; } else { T[k] = P.getX(v); T[k + 1] = P.getY(v); T[k + 2] = P.getZ(v); } }
  for (let b = 0; b * CHUNK < n; b++) { const q = b * 6; B[q] = B[q + 1] = B[q + 2] = Infinity; B[q + 3] = B[q + 4] = B[q + 5] = -Infinity; for (let i = b * CHUNK * 9, e = min(n, (b + 1) * CHUNK) * 9; i < e; i++) { const a = q + (i % 3); B[a] = min(B[a], T[i]); B[a + 3] = max(B[a + 3], T[i]); } }
  const r = { P, I, at: P.version, T, B, n }; cache.set(g, r); return r;
}
// 线过不过第 q 个盒子。盒子放宽一点点，贴着边的不漏
function through(B, q, far) {
  let a = 0, b = far;
  for (let k = 0; k < 3; k++) {
    const p = k ? (k > 1 ? o.z : o.y) : o.x, v = k ? (k > 1 ? d.z : d.y) : d.x, lo = B[q + k] - 1e-4, hi = B[q + 3 + k] + 1e-4;
    if (abs(v) < 1e-12) { if (p < lo || p > hi) return false; continue; } const s = (lo - p) / v, e = (hi - p) / v; a = max(a, min(s, e)); b = min(b, max(s, e)); if (a > b) return false;
  } return true;
}
// L 哪些模型（矩阵都已经算好），from 起点，dir 方向（单位长），far 看多远
export function blocked(L, from, dir, far) {
  const inv = (L.inv ||= new Map());
  for (const m of L) {
    const g = m.geometry, side = m.material.side; if (side === undefined || m.isInstancedMesh || m.isSkinnedMesh || g.morphAttributes.position || g.drawRange.start || g.drawRange.count !== Infinity) { slow.set(from, dir); slow.far = far; if (slow.intersectObject(m, false).length) return true; continue; }
    let M = inv.get(m); if (!M) inv.set(m, (M = new Matrix4().copy(m.matrixWorld).invert())); const e = M.elements;
    o.copy(from).applyMatrix4(M); d.set(e[0] * dir.x + e[4] * dir.y + e[8] * dir.z, e[1] * dir.x + e[5] * dir.y + e[9] * dir.z, e[2] * dir.x + e[6] * dir.y + e[10] * dir.z); // 方向不归一，算出来的远近就还是世界里的
    if (!g.boundingSphere) g.computeBoundingSphere(); const { center: c, radius: R } = g.boundingSphere, cx = c.x - o.x, cy = c.y - o.y, cz = c.z - o.z, dd = d.dot(d), along = cx * d.x + cy * d.y + cz * d.z; if (cx * cx + cy * cy + cz * cz - (along * along) / dd > R * R * 1.0001 + 1e-6) continue; // 离得远的整件跳过
    const { T, B, n } = pack(g);
    for (let b = 0; b * CHUNK < n; b++) {
      if (!through(B, b * 6, far)) continue;
      for (let i = b * CHUNK * 9, end = min(n, (b + 1) * CHUNK) * 9; i < end; i += 9) {
        const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az;
        const px = d.y * vz - d.z * vy, py = d.z * vx - d.x * vz, pz = d.x * vy - d.y * vx, det = ux * px + uy * py + uz * pz; if (!det || (side === BackSide ? det > 0 : side !== DoubleSide && det < 0)) continue; // 背面的不算
        const sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / det; if (t >= 0 && t <= far) return true;
      }
    }
  } return false;
}
