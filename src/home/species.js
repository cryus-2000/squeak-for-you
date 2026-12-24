// 体型和毛色。单位：1 = 10 厘米；z 朝鼻尖，y 朝上，原点在脚底。
// sections: [z, 半宽, 腹部 y, 背部 y]
export const RAT = {
  kind: 'rat',
  // 往圆里做：身子短、脸短、额头高，像还没长开的幼鼠
  sections: [
    [-0.86, 0.012, 0.35, 0.37], [-0.82, 0.15, 0.22, 0.52], [-0.7, 0.285, 0.12, 0.665], [-0.46, 0.385, 0.075, 0.765],
    [-0.16, 0.4, 0.07, 0.785], [0.1, 0.36, 0.085, 0.745], [0.3, 0.315, 0.115, 0.7], [0.44, 0.292, 0.14, 0.685],
    [0.57, 0.28, 0.155, 0.675], [0.69, 0.25, 0.17, 0.632], [0.79, 0.203, 0.19, 0.56], [0.87, 0.152, 0.21, 0.48],
    [0.935, 0.107, 0.232, 0.42], [0.98, 0.066, 0.258, 0.378], [1.005, 0.012, 0.31, 0.325],
  ],
  joints: [-0.6, -0.31, -0.02, 0.22, 0.42],
  spineY: 0.41,
  eye: { z: 0.755, a: 0.96, r: 0.062 },
  ear: { z: 0.53, a: 0.8, w: 0.135, h: 0.15 },
  nose: { y: 0.33, z: 0.995, r: 0.027 },
  hip: { x: 0.24, y: -0.14, z: 0.02, joint: 0, upper: 0.2, lower: 0.19, foot: 0.17, r: 0.135 },
  shoulder: { x: 0.18, y: -0.17, z: 0.02, joint: 3, upper: 0.155, lower: 0.155, foot: 0.1, r: 0.085 },
  tail: { length: 1.02, r: 0.043, y: 0.34 },
  fur: 0.066,
  radius: 0.4,
  stride: 0.5,
};
export const HAMSTER = {
  kind: 'hamster',
  sections: [
    [-0.75, 0.012, 0.3, 0.32], [-0.71, 0.16, 0.17, 0.48], [-0.58, 0.29, 0.085, 0.63], [-0.34, 0.375, 0.05, 0.72],
    [-0.04, 0.385, 0.05, 0.725], [0.2, 0.355, 0.065, 0.69], [0.37, 0.325, 0.085, 0.645], [0.5, 0.3, 0.11, 0.61],
    [0.6, 0.258, 0.14, 0.56], [0.69, 0.195, 0.17, 0.485], [0.755, 0.135, 0.2, 0.41], [0.795, 0.08, 0.23, 0.36],
    [0.815, 0.012, 0.285, 0.3],
  ],
  joints: [-0.52, -0.27, -0.02, 0.18, 0.36],
  spineY: 0.39,
  eye: { z: 0.645, a: 0.97, r: 0.054 },
  ear: { z: 0.43, a: 0.86, w: 0.09, h: 0.105 },
  nose: { y: 0.31, z: 0.808, r: 0.022 },
  hip: { x: 0.22, y: -0.17, z: 0.04, joint: 0, upper: 0.16, lower: 0.14, foot: 0.14, r: 0.12 },
  shoulder: { x: 0.19, y: -0.2, z: 0.03, joint: 3, upper: 0.12, lower: 0.12, foot: 0.09, r: 0.075 },
  tail: { length: 0.09, r: 0.03, y: 0.3 },
  fur: 0.078,
  radius: 0.36,
  stride: 0.36,
};

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function sectionAt(sections, z) {
  let i = 0;
  while (i < sections.length - 2 && sections[i + 1][0] < z) i++;
  const p = (k, c) => sections[clamp(k, 0, sections.length - 1)][c];
  const t = clamp((z - p(i, 0)) / (p(i + 1, 0) - p(i, 0)), 0, 1);
  return [1, 2, 3].map((c) => {
    const [a, b, d, e] = [p(i - 1, c), p(i, c), p(i + 1, c), p(i + 2, c)];
    const lo = Math.min(b, d) - 0.012, hi = Math.max(b, d) + 0.012;
    return clamp(b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))), lo, hi);
  });
}
// 身体表面上的点。a：从头顶量起的角度
export function surfaceAt(sp, z, a) {
  const [w, lo, hi] = sectionAt(sp.sections, z), c = Math.cos(a);
  return [Math.sin(a) * w * (1 - 0.1 * c), (lo + hi) / 2 + ((hi - lo) / 2) * (c < 0 ? c * (1 + 0.12 * (1 - c * c)) : c), z];
}
const hex = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const wob = (p) => 0.022 * Math.sin(p.x * 31 + p.z * 9) + 0.014 * Math.sin(p.z * 47 - p.x * 23);

// 每个毛色拿到：t 0 尾根…1 鼻尖，h 0 腹…1 背，p 原始坐标，limb 四肢（0 腿根…1 爪边）
const IVORY = hex(0xf6efe2);
const solid = (base, belly, line = 0.26) => (q) =>
  q.limb >= 0 ? mix(base, belly, 0.55 * q.limb) : mix(belly, base, smooth(line - 0.1, line + 0.1, q.h + wob(q.p)));
const points = (body, dark, back) => (q) => {
  if (q.limb >= 0) return mix(body, dark, smooth(0.25, 0.95, q.limb) * 0.92);
  const face = smooth(0.855, 0.97, q.t + 0.05 * (0.5 - Math.abs(q.p.x) * 3) + wob(q.p) * 0.5);
  const rump = smooth(0.13, 0.0, q.t);
  const warm = mix(body, back, smooth(0.4, 0.95, q.h) * 0.6);
  return mix(warm, dark, Math.min(1, face * 0.95 + rump * 0.8));
};
const speckle = (base, tip, belly) => (q) => {
  const n = Math.sin(q.p.x * 913 + q.p.y * 477 + q.p.z * 1291) * 0.5 + 0.5;
  const c = mix(base, tip, n * 0.62);
  return q.limb >= 0 ? mix(c, belly, q.limb * 0.4) : mix(belly, c, smooth(0.16, 0.36, q.h + wob(q.p)));
};

export const COATS = {
  hooded: (q) => {
    if (q.limb >= 0) return q.front ? mix(hex(0x6d686f), IVORY, smooth(0.2, 0.7, q.limb)) : IVORY;
    const hood = smooth(0.5, 0.56, q.t + wob(q.p) + 0.05 * (q.h - 0.5));
    const stripe = smooth(0.13, 0.09, Math.abs(q.p.x) + wob(q.p)) * smooth(0.6, 0.8, q.h) * smooth(0.08, 0.16, q.t);
    return mix(IVORY, hex(0x6d686f), Math.max(hood, stripe) * smooth(0.12, 0.3, q.h + 0.4 * smooth(0.8, 0.9, q.t)));
  },
  fawn: solid(hex(0xdcae80), IVORY, 0.3),
  black: (q) => {
    if (q.limb >= 0) return mix(hex(0x3a3233), IVORY, smooth(0.6, 0.9, q.limb));
    const c = solid(hex(0x3a3233), IVORY, 0.18)(q);
    const star = Math.hypot(q.p.x / 0.035, (q.t - 0.845) / 0.028);
    return mix(IVORY, c, smooth(0.7, 1.15, star + (q.h < 0.6 ? 5 : 0)));
  },
  blaze: (q) => {
    if (q.limb >= 0) return mix(hex(0xb06d43), IVORY, smooth(0.35, 0.8, q.limb));
    const c = solid(hex(0xb06d43), IVORY, 0.36)(q);
    const w = 0.02 + 0.07 * smooth(0.8, 0.97, q.t);
    return mix(c, IVORY, smooth(0.74, 0.78, q.t) * smooth(w + 0.012, w - 0.012, Math.abs(q.p.x)) * smooth(0.35, 0.5, q.h));
  },
  cream: points(hex(0xf7e7cb), hex(0xb18a6c), hex(0xefd6b0)),
  siamese: points(hex(0xeedcc2), hex(0x4b342b), hex(0xcfae8c)),
  blue: solid(hex(0x717a88), hex(0x9aa1ab), 0.2),
  albino: solid(hex(0xfbf8f1), hex(0xfffdf8)),
  agouti: speckle(hex(0x5b4430), hex(0xb98d57), hex(0xb9a78f)),
  golden: (q) => {
    const gold = hex(0xd08a45);
    if (q.limb >= 0) return mix(gold, IVORY, smooth(0.1, 0.6, q.limb));
    const c = mix(IVORY, gold, smooth(0.34, 0.47, q.h + wob(q.p)));
    // 颊边的深色月牙和白颊
    const crescent = Math.exp(-(((q.t - 0.715 - 0.05 * q.h) / 0.022) ** 2)) * smooth(0.2, 0.36, q.h) * smooth(0.78, 0.56, q.h);
    const cheek = smooth(0.73, 0.77, q.t) * smooth(0.52, 0.42, q.h);
    return mix(mix(c, IVORY, cheek), hex(0x6b4128), crescent * 0.75);
  },
  pearl: (q) => {
    const c = q.limb >= 0 ? IVORY : hex(0xfbf7ef);
    if (q.limb >= 0) return c;
    const line = smooth(0.05, 0.015, Math.abs(q.p.x) + wob(q.p) * 0.6) * smooth(0.6, 0.8, q.h) * smooth(0.9, 0.78, q.t);
    return mix(c, hex(0x9d958f), line * 0.7 + 0.12 * smooth(0.6, 1, q.h));
  },
  striped: (q) => {
    if (q.limb >= 0) return mix(hex(0x8b7f78), IVORY, smooth(0, 0.35, q.limb));
    const edge = 0.36 + 0.09 * Math.sin(q.t * 15.5 + 0.6);
    const c = mix(IVORY, hex(0x8b7f78), smooth(edge - 0.04, edge + 0.05, q.h));
    const line = smooth(0.055, 0.025, Math.abs(q.p.x) + wob(q.p) * 0.5) * smooth(0.6, 0.8, q.h) * smooth(0.9, 0.8, q.t);
    return mix(c, hex(0x3d3431), line * 0.9);
  },
};
