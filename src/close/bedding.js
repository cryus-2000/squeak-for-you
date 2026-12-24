// 窝圈和小帐篷的外形。面料和花边在 props.js；这里的尺寸小碟、纸板、秤都要照着走，不能随便改
import { MathUtils, Vector3 } from 'three';

const ss = MathUtils.smoothstep;
// 窝垫前沿在这一点有多高（鼠鼠坐标乘过个头以后的 x、z），reach 以内都算；没碰到就是 0
export function lipTop(x, z, reach = 0) {
  const a = Math.atan2(x, z) - 0.805, S = Math.cos(a);
  const P = 0.35 - 0.112 * ss(S, 0.23, 1), v = 0.336 - 0.235 * S - 0.05 * ss(S, 0.31, 0.92) + 0.009, mid = 2.17 + (0.335 * ss(S, 0.06, 0.92) - 0.19) * S * S;
  const d = Math.max(0, Math.abs(Math.hypot(x, z) - mid) - reach) / P;
  return d >= 1 ? 0 : Math.max(0, v - 0.037 + (v + 0.045) * Math.sqrt(1 - d * d) + 0.02);
}
// 窝圈表面上的一点：T 绕一圈，M 绕截面一圈，wave 是面料的起伏（只会比 lipTop 低）
export function ringAt(T, M, wave = 1) {
  const a = T * Math.PI * 2, e = M * Math.PI * 2, S = Math.cos(a);
  const P = 0.35 - 0.112 * ss(S, 0.23, 1) + wave * (0.014 * Math.sin(19 * a) + 0.012 * Math.sin(32 * a + e * 0.4));
  const v = 0.336 - 0.235 * S + 0.009 * wave * Math.cos(a * 22) - 0.05 * ss(S, 0.31, 0.92), b = 2.17 + P * Math.cos(e);
  return new Vector3(Math.sin(a) * b, v - 0.037 + (v + 0.045) * Math.sin(e), S * (b - 0.19 + 0.335 * ss(S, 0.06, 0.92)));
}
// 小帐篷：T 从左脚到右脚，M 从前沿到后墙
export function hoodAt(T, M) {
  const t = Math.PI * (0.02 + 0.96 * T), e = M * Math.PI * 0.5, S = Math.sin(t), C = Math.cos(t);
  const P = 1 + 0.013 * Math.sin(t * 19) * Math.sin(e * 2) + 0.006 * Math.cos(25 * t + 6 * M);
  return new Vector3(2.19 * C * Math.cos(e) * P, 2.434 * Math.pow(S, 0.85) * Math.cos(e) * P - 0.058, -0.372 + S * 0.294 - 2.34 * Math.sin(e));
}
