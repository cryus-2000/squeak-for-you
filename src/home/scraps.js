// 掉在地上的小东西：零食、它们送来的小玩意儿。躺在真的地面上，不叠在一处、不压在谁身子底下；被身子、脚、尾巴碰着就骨碌开，不从里头穿过去
import { Euler, Quaternion, Vector3 } from 'three';
import { clearOf, depth } from './body.js';
import { ground } from './paper.js';
import { cast, shapeOf } from './shape.js';

const { sin, cos, min, max, abs, hypot, PI, exp } = Math, V = new Vector3(), Q = new Quaternion(), E = new Euler(), hit = {}, sizes = new Map();
const REST = { seed: PI / 2, broccoli: PI / 2 }; // 瓜子、西兰花横躺着，别的随便
// 这样躺着的时候：low 中心离地多高，r 横着多胖
export function sizeOf(kind, mesh) {
  let s = sizes.get(kind); if (s) return s; const p = mesh.geometry.attributes.position; let low = 0, r = 0, n = 0; Q.setFromEuler(E.set(0, 0, REST[kind] || 0));
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).multiply(mesh.scale).applyQuaternion(Q); low = min(low, V.y); const d = hypot(V.x, V.z); r = max(r, d); n += d; }
  sizes.set(kind, (s = { low: -low, r: kind === 'seed' ? r * 0.65 : r })); return s;
}
export const roll = (kind) => REST[kind] || 0;
// 地面在这儿有多高，连同毯子；垫料是松的，陷进去一点点
export const floorAt = (H, x, z, lv) => (ground(H, x, z, lv, false, true) ?? H.yOf(lv)) - 0.012;
// 从一点朝一个方向看过去，碰上房子、家具就返回走了几成，没碰上是 1
function probe(H, lv, x, y, z, dx, dy, dz) {
  let t = 1; if (!H.flat) t = cast(H.shell(), x, y, z, dx, dy, dz)?.t ?? 1; const u = H.unit, y0 = H.yOf(lv);
  for (const f of H.on(lv)) { if (!f.group?.children?.length || f.key === 'rug') continue; const a = H.footprint(f); if (abs(x - f.x) > a.w + abs(dx) + 0.1 || abs(z - f.z) > a.d + abs(dz) + 0.1) continue; const [p, q] = H.local(f, x, z), [r, s] = H.local(f, x + dx, z + dz), h = cast(shapeOf(f), p, (y - y0) / u, q, r - p, dy / u, s - q); if (h) t = min(t, h.t); }
  return t;
}
const open = (H, lv, x, z, r) => { const y0 = floorAt(H, x, z, lv); for (const y of [y0 + 0.03, y0 + r, y0 + 2 * r]) for (let i = 0; i < 8; i++) if (probe(H, lv, x, y, z, cos(i * PI / 4) * (r + 0.02), 0, sin(i * PI / 4) * (r + 0.02)) < 1) return false; return true; };
// 落在哪儿：先照原来说好的地方，那儿已经有一颗、正趴着谁、挨着墙，就在旁边找
export function placeFor(H, x, z, r, lv, slip) {
  if (slip && H.navs[lv].clearance(x, z) > r + 0.04 && open(H, lv, x, z, r)) return { x, z };
  const at = H.dropSpot(x, z, 0.3, lv), nav = H.navs[lv], base = H.yOf(lv);
  const near = H.pets.filter((p) => p.rig.group.visible && !p.inside && p.around(base + 0.2) && hypot(p.c.x - at.x, p.c.z - at.z) < 3);
  const bad = (x, z) => { let m = 0; for (const o of H.treats) if (o.lv === lv) m = max(m, r + o.r + 0.02 - hypot(o.x - x, o.z - z)); for (const p of near) for (const c of p.circles()) m = max(m, c.r + r + 0.02 - hypot(c.x - x, c.z - z)); return m + (open(H, lv, x, z, r) ? 0 : 0.3); };
  let best = at, low = bad(at.x, at.z); for (const d of [0.16, 0.32, 0.5, 0.7, 0.95, 1.25]) { if (low <= 0) break; for (let i = 0; i < 12; i++) { const a = i * PI / 6 + d * 3, X = at.x + d * cos(a), Z = at.z + d * sin(a); if (nav.clearance(X, Z) < 0.3 || nav.clearance((X + at.x) / 2, (Z + at.z) / 2) < 0.2) continue; const m = bad(X, Z); if (m < low) { low = m; best = { x: X, z: Z }; if (m <= 0) break; } } }
  return best;
}
// 从多高落下来：头上有坡道、横梁就从它底下
export function dropFrom(H, x, z, y, r, lv, high) { let t = 1; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]]) t = min(t, probe(H, lv, x + a, y + 0.02, z + b, 0, high, 0)); return t < 1 ? max(y, y + high * t - r - 0.04) : y + high; }

// 让开 (nx, nz) 这个方向 d 那么远
function shift(t, nx, nz, d) { const l = hypot(nx, nz) || 1; t.dx += (nx / l) * d; t.dz += (nz / l) * d; }
function bumped(H, t, y) {
  let any = false; const r = t.r;
  for (const p of H.pets) {
    if (!p.rig.group.visible || t.bite === p || p.rig.joint[2].y > y + 2) continue; const R = p.rig, x = t.x + t.dx, z = t.z + t.dz; if (abs(R.joint[2].x - x) > 2.6 * p.k || abs(R.joint[2].z - z) > 2.6 * p.k) continue;
    if (!clearOf(R, x, y, z, r + 0.08)) {
      const d = depth(R, x, y, z, hit) + r * 0.9; if (d > 0) { any = true; if (hypot(hit.x, hit.z) > 0.35) shift(t, hit.x, hit.z, d); else { let q = R.joint[0], m = 9; for (const j of R.joint) { const e = hypot(j.x - x, j.z - z); if (e < m) { m = e; q = j; } } const s = (x - q.x) * cos(p.h) - (z - q.z) * sin(p.h) < 0 ? -1 : 1; shift(t, s * cos(p.h), -s * sin(p.h), d + 0.02); } } // 正趴在它肚子底下：往近的那一侧出来
      for (const f of R.feet) { const ex = x - f.at.x, ey = y - f.at.y - 0.02, ez = z - f.at.z, e = r + 0.05 * p.k - hypot(ex, ey, ez); if (e > 0) { any = true; shift(t, ex, ez, e); } }
    }
    const T = R.tailPts; for (let i = 0; i < T.length; i++) { const v = T[i], ex = x - v.x, ez = z - v.z; if (abs(ex) > 0.2 || abs(ez) > 0.2) continue; const e = r + 0.024 - hypot(ex, y - v.y, ez); if (e > 0) { any = true; shift(t, ex, ez, e); } }
  }
  return any;
}
export function tendScraps(H, dt) {
  for (const L of [H.treats, H.shows]) for (const t of L) {
    if (t.lv >= H.lvs || !t.r) continue; const m = t.mesh, v = m.position;
    if (v.x !== t.x || v.z !== t.z || t.low === undefined) { t.x = v.x; t.z = v.z; t.low = floorAt(H, t.x, t.z, t.lv) + t.rest; } // 摆家具的时候被挪过
    t.dx = t.dz = 0; let any = false; for (let n = 0; n < 3; n++) { const b = bumped(H, t, v.y); any ||= b; for (const o of L) if (o !== t && o.lv === t.lv) { const x = t.x + t.dx - o.x, z = t.z + t.dz - o.z, d = hypot(x, z), e = t.r + o.r - d; if (e > 0 && abs(o.mesh.position.y - v.y) < 0.4) { any = true; shift(t, d > 1e-3 ? x : cos(t.at || 0), d > 1e-3 ? z : sin(t.at || 0), n ? e : e * 0.6); } } if (!b) break; }
    if (any) { const d = hypot(t.dx, t.dz), k = min(1, (5 * dt) / (d || 1)); t.vx = (t.dx * k / dt) * 0.4; t.vz = (t.dz * k / dt) * 0.4; t.dx *= k; t.dz *= k; } // 碰一下就骨碌出去，慢慢停
    else if (t.vx || t.vz) { const e = exp(-5 * dt); t.vx *= e; t.vz *= e; if (hypot(t.vx, t.vz) < 0.04) t.vx = t.vz = 0; t.dx = t.vx * dt; t.dz = t.vz * dt; }
    const go = hypot(t.dx, t.dz); if (go > 1e-4) {
      let x = t.x + t.dx, z = t.z + t.dz; const nav = H.navs[t.lv], [a, b] = nav.push(x, z, t.r + 0.04); x += a; z += b; const l = hypot(x - t.x, z - t.z);
      if (l > 1e-4) { const f = (l + t.r) / l, w = probe(H, t.lv, t.x, t.low + 0.03, t.z, (x - t.x) * f, 0, (z - t.z) * f); if (w < 1) { const e = max(0, w * f - t.r / l); x = t.x + (x - t.x) * e; z = t.z + (z - t.z) * e; t.vx = t.vz = 0; } if (a || b) { t.vx *= 0.5; t.vz *= 0.5; } }
      const s = hypot(x - t.x, z - t.z); if (s > 1e-5) { if (!REST[t.kind] && t.kind) m.rotation.x += s / t.r; else m.rotation.y += (s / t.r) * 0.35 * (t.vx > 0 ? 1 : -1); t.x = v.x = x; t.z = v.z = z; t.low = floorAt(H, x, z, t.lv) + t.rest; }
    }
    if (!t.kind) { v.y += (t.low - v.y) * min(1, dt * 14); continue; }
    if (v.y > t.low + 0.01 && (t.vy || v.y > t.low + 0.12)) { t.vy -= 14 * dt; v.y = max(t.low, v.y + t.vy * dt); if (v.y === t.low) { t.vy = t.vy < -2 ? t.vy * -0.32 : 0; if (t.vy) v.y = t.low + 0.015; } m.rotation.x += dt * 4; }
    else { t.vy = 0; v.y += (t.low - v.y) * min(1, dt * 18); if (go < 1e-4) m.rotation.x -= (t.kind === 'broccoli' ? sin(m.rotation.x) : sin(2 * m.rotation.x)) * 0.5 * min(1, dt * 16); } // 落地就放平
  }
}
// 这会儿在世界里的哪儿、朝哪边
export const placeOf = (mesh) => Object.assign(mesh.getWorldPosition(new Vector3()), { q: mesh.getWorldQuaternion(new Quaternion()) });
