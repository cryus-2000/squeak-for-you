import { clamp, ease } from './util.js';

const { hypot, abs, min, max, sin, PI } = Math;
// 翻进翻出沙盆、刨土盆，爬上圆窝、吊床、石板的时候，每只脚踩在哪儿：外头是地，中间是沿，里头是面。身子走的那条路是斜的，脚不能照着它踩在半空。
// 盆（rim）待在里头也照着踩；别的只管上去、下来那一段（climb），躺好以后照身子底下的面
export function foothold(p) {
  const f = p.link || p.hoop ? null : (p.inside || (p.busy && p.slot))?.f || p.shed, d = f?.def; if (!d || !(d.floor?.rim || (d.climb && p.mode === 'track')) || (f.lv || 0) !== p.lv) return null;
  return tread(p, f);
}
function tread(p, f) {
  const g = f.def.climb?.call ? f.def.climb : f.def.floor /* 屋子的 floor 不分里外，climb 才写着门槛到哪儿为止 */, H = p.home, lv = p.lv, cloth = f.group.userData.cloth;
  const F = (x, z) => { const [a, b] = H.local(f, x, z), y = (cloth && H.clothAt(f, a, b)) || g(a, b); return y ? H.yOf(f.lv) + (f.lift || 0) + y * H.unit : lv ? p.y0 : H.earth(x, z); }; F.round = !g.rim && !f.def.climb?.call; F.f = f; return F;
}

// 一只脚一只脚地翻过去：踩住的脚不动，身子走过去了才抬。前爪先够到沿上搭住，身子跟上来，后脚蹬到腿伸直了再收上来，也踩一下沿，再迈下去。
// 落在哪儿：往前一步以内挑，和身子那条路的高低差得最少、伸得到、脚掌不插进沿里的那一处
export function stepping(p) {
  const S = p.action.foothold, y0 = p.y0, st = p.steps, on = S?.f?.def.climb && p.mode === 'track'; if (p.link || p.action.hang || p.action.air > 0.01 || p.lv !== (st?.lv ?? p.lv)) return (p.steps = null);
  if (!on) { // 走到了、停下了：还悬着的那只脚先踩实，再照平常站
    if (!st) return null; if (!st.end) st.end = p.home.time; if (p.home.time - st.end > 0.6 || st.feet.every((q) => q && q.t >= 1 && !q.up)) return (p.steps = null);
    return st.place;
  }
  const low = p.ground.every((g) => g.y < y0 + 0.02); if (low && !st && !(p.at(p.s + 0.45 * p.k)[1] > y0 + 0.02)) { p.at(p.s); return null; }
  if (low && st && st.feet.length > 3 && st.feet.every((q) => q.t >= 1 && q.y < y0 + 0.06) && !(p.at(p.s + 0.45 * p.k)[1] > y0 + 0.02)) { p.at(p.s); return (p.steps = null); } // 四只脚都着了地，往后照平常走
  p.at(p.s); if (st) { st.S = S; st.end = 0; return st.place; }
  p.steps = { feet: [], S, lv: p.lv, end: 0, place: (leg, foot, home, dt) => place(p, leg, foot, home, dt) }; return p.steps.place;
}
// 爬上去的快慢：两只前爪在沿上搭稳之前慢慢来，搭稳了后腿再一蹬
export const climbing = (p, v) => () => {
  const F = p.steps?.feet, y = p.y0 + 0.06 * p.k; if (!F || p.ground[4].y < y + 0.1 * p.k || p.ground[0].y > y) return v;
  return [2, 3].every((i) => F[i] && F[i].t >= 1 && F[i].y > y) ? v : v * 0.55;
};
const REACH = 0.12;
function place(p, leg, foot, home, dt) {
  const { rig, k } = p, { S, feet: L } = p.steps, front = leg > 1, B = front ? rig.sp.shoulder : rig.sp.hip, swinging = (i) => L[i] && L[i].t < 1, long = (B.upper + B.lower) * k;
  let q = L[leg]; if (!q) q = L[leg] = { x: foot.at.x, y: foot.at.y, z: foot.at.z, X: home.x, Z: home.z, vx: foot.vel.x, vz: foot.vel.z, t: 1, up: foot.at.y > S(foot.at.x, foot.at.z) + 0.03 * k };
  const w = min(1, dt * 12); if (dt > 0) { q.vx += ((home.x - q.X) / dt - q.vx) * w; q.vz += ((home.z - q.Z) / dt - q.vz) * w; } q.X = home.x; q.Z = home.z;
  const track = p.mode === 'track', s = p.s - (p.J[4] - p.J[B.joint]) * k, short = foot.short || 0; let dx = sin(p.h), dz = Math.cos(p.h);
  if (track) { const a = p.at(s - 0.02), b = p.at(s + 0.12 * k), l = hypot(b[0] - a[0], b[2] - a[2]) || 1; dx = (b[0] - a[0]) / l; dz = (b[2] - a[2]) / l; p.at(p.s); } // 往前就是沿着路往前，两只爪子不会迈到一处去
  const v = max(0, q.vx * dx + q.vz * dz);
  // 挑下一处落脚的地方。wait：前爪往高处够的时候，算上身子还要跟上来的那一小会儿
  const pick = (T) => {
    const way = (o) => (track ? p.at(s + o)[1] : home.y), now = way(0), go = v * T * 0.9, rise = way(go + 0.35 * k) - now > 0.08 * k, wait = rise ? v * (front ? 0.2 : 0.06) : 0, E = rig.bones[5 + leg * 3].elements, ex = E[12] + dx * (go + wait), ez = E[14] + dz * (go + wait), hip = E[13] + way(go + wait) - now, toe = B.foot * 1.05 * k; let best = null, low = 1e9;
    for (let d = front || way(go) > now - 0.02 * k ? -0.08 : -0.26 /* 下来的时候后脚先留在沿上 */; d < (front && rise ? 0.8 : 0.5); d += 0.03) {
      const x = home.x + dx * (go + d * k), z = home.z + dz * (go + d * k), y = S(x, z), reach = hypot(x - ex, z - ez, y + 0.04 * k - hip);
      const over = max(0, S(x + dx * toe, z + dz * toe) - y - 0.03 * k, S(x + dx * toe * 0.5, z + dz * toe * 0.5) - y - 0.03 * k, S(x - dx * 0.05 * k, z - dz * 0.05 * k) - y - 0.05 * k), hang = max(0, y - S(x + dx * toe * 0.45, z + dz * toe * 0.45) - 0.03 * k);
      const c = abs(d - REACH) + (1.1 * abs(y - way(go + d * k))) / k + (6 * max(0, reach - long * 0.96)) / k + (1.5 * max(0, y + 0.1 * k - hip)) / k + (3 * over + 1.2 * hang) / k; if (c < low) { low = c; best = { x, y, z }; }
    }
    if (track) p.at(p.s); return best;
  };
  const swing = (T) => { const b = pick(T); let top = 0; for (const t of [0.2, 0.4, 0.6, 0.8]) top = max(top, S(q.x + (b.x - q.x) * t, q.z + (b.z - q.z) * t) - max(q.y, b.y)); Object.assign(q, { x0: q.x, y0: q.y, z0: q.z, x1: b.x, y1: b.y, z1: b.z, t: 0, T, up: false, hop: (q.y > S(q.x, q.z) + 0.05 * k ? 0.02 : 0.05) * k + top, late: 0, gap: 9 }); };
  if (q.t >= 1) {
    if (!q.up) q.y += (S(q.x, q.z) - q.y) * min(1, dt * 20);
    const on = (home.x - q.x) * dx + (home.z - q.z) * dz, taut = !q.up && short > 0.04 * k, far = hypot(home.x - q.x, home.z - q.z) > 0.26 * k;
    if ((q.up || taut || far || (v > 0.05 && on > REACH * 0.8 * k)) && (!swinging(leg ^ 1) || (taut && (!front || L[leg ^ 1].t > 0.5))) && [0, 1, 2, 3].filter(swinging).length < (taut ? 4 : 2)) swing((front ? 0.15 : 0.18) * clamp(1.5 - v / (2.4 * k), 0.75, 1.25) + 0.02 * k);
  }
  if (q.t < 1) {
    // 还差一点够不着：伸着等身子跟上来；越离越远了，就换个地方落
    if (q.t > 0.8 && short > 0.03 * k && q.late < 0.6) { const worse = short > q.gap - 0.0005 && q.late > 0.04; q.gap = short; q.late += dt; if (worse) swing(0.13); } else q.t = min(1, q.t + dt / q.T);
    const t = q.t, e = ease(t), r = q.y1 > q.y0 ? ease(clamp(t / 0.65, 0, 1)) : ease(clamp((t - 0.35) / 0.65, 0, 1));
    q.x = q.x0 + (q.x1 - q.x0) * e; q.z = q.z0 + (q.z1 - q.z0) * e; q.y = q.y0 + (q.y1 - q.y0) * r + sin(t * PI) * q.hop;
  }
  foot.at.set(q.x, q.y, q.z); foot.t = 1; foot.swinging = false; return q.t < 1 ? 1 : 2;
}
