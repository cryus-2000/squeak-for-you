// 自己挑的那几只：毛色和花纹。两套画面（特写的着色器、小窝的顶点色）都从这一张表里取，保证是同一只鼠。
// 颜色都是屏幕上的 sRGB。close 特写用（没有色调映射，直接就是看见的颜色），home 小窝用（要过一遍电影色调，压深一点）
// mark: 1 纯色/白肚 2 头巾 3 帽子 4 碎花 5 斑点 6 哈士奇 7 重点色 8 渐变
const { cos, sin, min, max, PI } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const wob = (p) => 0.022 * sin(p.x * 31 + p.z * 9) + 0.014 * sin(p.z * 47 - p.x * 23);
// 花斑：[沿身长 0 尾根…1 鼻尖, 从背脊量起的角度, 半径（特写的尺寸）]，左右故意不对称
const FLECKS = [[0.09, 0.35, 0.2], [0.2, -0.75, 0.26], [0.24, 1.15, 0.22], [0.31, 0.1, 0.2], [0.36, -1.45, 0.2], [0.41, 0.85, 0.27], [0.46, -0.5, 0.25], [0.52, 1.5, 0.19], [0.56, 0.3, 0.2], [0.6, -1.05, 0.23], [0.14, -1.35, 0.17], [0.15, 1.6, 0.15]];
const DOTS = [[0.07, -0.3, 0.15], [0.13, 0.75, 0.19], [0.17, -0.95, 0.17], [0.23, 0.1, 0.17], [0.25, 1.45, 0.16], [0.3, -0.55, 0.2], [0.34, 0.7, 0.17], [0.35, -1.4, 0.17], [0.42, 0.05, 0.17], [0.45, 1.15, 0.19], [0.48, -0.8, 0.17], [0.54, 0.5, 0.16], [0.56, -1.4, 0.15], [0.59, -0.25, 0.15], [0.64, 1.1, 0.14], [0.86, 0.95, 0.25], [0.735, -0.66, 0.2]];
export const LOOKS = {
  chocHood: { name: '巧克力头巾', mark: 2, close: [0x74503f, 0x6a4637], home: 0x5f4032, coat: '#7d5743', ear: '#8a6552', sleeve: 0xeadac7, eye: 0 },
  blackVari: { name: '黑白碎花', mark: 4, spots: FLECKS, close: [0x4a4142, 0x453c3d], home: 0x3a3233, coat: '#4d4344', ear: '#665757', sleeve: 0xf3e9da, eye: 0 },
  mink: { name: '水貂色', mark: 1, belly: 0xc9b8aa, close: [0xa88d7d, 0x8f7466], home: 0x80685b, coat: '#9d8272', ear: '#a68b7c', sleeve: 0xa68c7c, eye: 0 },
  champagne: { name: '香槟色', mark: 1, belly: 0xfff4e6, close: [0xf6dcc6, 0xecc6a9], home: 0xe2bd9e, coat: '#eecbb0', ear: '#e6b7a2', sleeve: 0xf0d3bd, eye: 0x4c0c13, ruby: 1, rim: 0xc9907f },
  husky: { name: '哈士奇花', mark: 6, close: [0x6d686d, 0x565055], home: 0x57525a, coat: '#847d82', ear: '#8f8586', sleeve: 0xe9e2d8, eye: 0 },
  lilac: { name: '丁香灰', mark: 1, belly: 0xfcf5ea, white: 1, close: [0xbfb0b2, 0xa89a9f], home: 0x9d8f95, coat: '#b3a4a8', ear: '#c2a7a6', sleeve: 0xefe4dc, eye: 0x2c0c10 },
  beigeCap: { name: '米褐帽子', mark: 3, close: [0xcfa98a, 0xc29a7b], home: 0xb48d72, coat: '#cda88b', ear: '#d3a794', sleeve: 0xf6ebdc, eye: 0x3a0c12 },
  chocDots: { name: '巧克力斑点', mark: 5, spots: DOTS, close: [0x74503f, 0x6a4637], home: 0x5f4032, coat: '#f3e8d8', ear: '#9a7461', sleeve: 0xf5ebdd, eye: 0 },
};
const IVORY = hex(0xf6efe2);
const spin = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
// 小窝：每个顶点问一次颜色。q 见 species.js
export function homeCoat(L) {
  const base = hex(L.home), lit = mix(base, [1, 1, 1], 0.08), belly = L.belly ? hex(L.belly) : IVORY, dark = hex(L.homeDark || L.home), tip = hex(L.tip || L.home);
  const Z = (t) => t * 1.865 - 0.86;
  return (q) => {
    const { t, h, p, limb } = q, w = wob(p), m = L.mark;
    if (limb >= 0) {
      if (m === 7) return mix(base, dark, 0.9 * smooth(0.2, 0.9, limb));
      if (L.tick) return mix(mix(base, tip, 0.3), belly, 0.45 * limb);
      if (m === 6) return mix(mix(base, IVORY, 0.42), IVORY, smooth(0.1, 0.5, limb));
      if (m === 1 && !L.white) return mix(base, belly, 0.45 * limb);
      if (m === 1 || m === 8 || m === 6) return mix(base, IVORY, smooth(0.15, 0.6, limb));
      if (m === 2 && q.front) return mix(base, IVORY, smooth(0.2, 0.7, limb));
      return IVORY;
    }
    let c = mix(base, lit, 1 - h), k = 1;
    if (L.tick) c = mix(base, tip, 0.6 * spin(p.x, p.y, p.z));
    if (m === 1) { const line = L.white ? 0.3 : 0.22; return mix(belly, c, smooth(line - 0.1, line + 0.1, h + w)); }
    const chin = smooth(0.12, 0.3, h + 0.4 * smooth(0.8, 0.9, t)), cap = smooth(0.655, 0.7, t + w * 0.6 + 0.04 * (h - 0.5)) * smooth(0.2, 0.36, h + 0.25 * smooth(0.8, 0.92, t));
    if (m === 2) { const hood = smooth(0.5, 0.56, t + w + 0.05 * (h - 0.5)), stripe = smooth(0.13, 0.09, Math.abs(p.x) + w) * smooth(0.6, 0.8, h) * smooth(0.08, 0.16, t); k = max(hood, stripe) * chin; }
    if (m === 3) k = cap;
    if (m === 4 || m === 5) { k = m === 4 ? cap : 0; for (const [st, a, r] of L.spots) { const R = r * 0.455, f = q.at(st, a), d = Math.hypot(p.x - f[0], p.y - f[1], p.z - f[2]) + w * 0.7; k = max(k, 1 - smooth(R * 0.78, R * 1.12, d)); } }
    if (m === 6) { const s = spin(p.x, p.y, p.z), roan = smooth(0.25, 0.95, h) * 0.75 + 0.12, b = 0.03 + 0.1 * smooth(0.79, 0.95, t), blaze = smooth(0.76, 0.81, t) * smooth(b + 0.015, b - 0.015, Math.abs(p.x)); k = min(1, roan + (s - 0.5) * 0.5) * smooth(0.18, 0.4, h + w) * (1 - blaze); }
    if (m === 7) return mix(c, dark, min(1, 0.95 * smooth(0.82, 0.96, t + w * 0.5) + 0.75 * smooth(0.14, 0, t)));
    if (m === 8) { const star = Math.hypot(p.x / 0.04, (t - 0.845) / 0.03) + (h < 0.6 ? 5 : 0); k = smooth(0.12, 0.78, h + w) * smooth(0.7, 1.15, star); }
    return mix(IVORY, c, k);
  };
}
