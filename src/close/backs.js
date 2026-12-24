// 特写的背景。“晒太阳的窗边”还是原来那张照片，其余五张在画布上现画：先画远的、糊掉，再画近的、少糊一点，看着就像镜头虚化。
// 按当时屏幕的宽窄来排版，手机竖屏也看得到窗户。下半截的毛线毯仍然取自照片（花园和书桌用自己的地面）。
import { CanvasTexture, SRGBColorSpace } from 'three';
import { daisy, dice, sheet } from './patterns.js';

const TAU = Math.PI * 2;
export const HORIZON = 0.56; // 从上往下数，毯子从这儿开始

// 三遍方框模糊，手机上的老浏览器没有 ctx.filter
function blur(g, w, h, r) {
  r = Math.round(r); if (r < 1) return;
  const im = g.getImageData(0, 0, w, h), a = im.data, b = new Uint8ClampedArray(a.length);
  const pass = (src, dst, n, m, sn, sm) => {
    for (let j = 0; j < m; j++) for (let c = 0; c < 3; c++) {
      const o = j * sm + c; let sum = src[o] * (r + 1); for (let i = 0; i < r; i++) sum += src[o + Math.min(n - 1, i) * sn];
      for (let i = 0; i < n; i++) { sum += src[o + Math.min(n - 1, i + r) * sn] - (i ? src[o + Math.max(0, i - r - 1) * sn] : src[o]); dst[o + i * sn] = sum / (2 * r + 1); }
    }
  };
  for (let k = 0; k < 2; k++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
  for (let i = 3; i < a.length; i += 4) a[i] = 255;
  g.putImageData(im, 0, 0);
}
const fall = (g, x0, y0, x1, y1, ...stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q; };
const glow = (g, x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const disc = (g, x, y, r, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; };
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
// 一丛叶子
function bush(g, r, x, y, R, tones, n = 60) { for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * R; disc(g, x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q * 0.8, R * (0.12 + r() * 0.16), tones[(r() * tones.length) | 0], 0.75); } }

// 窗户：窗外交给 out 画；木框、窗台、纱帘照着同一套画，季节只管换颜色
function room(g, m, W, H, o) {
  const tall = W < H, r = dice(o.seed), u = Math.min(W, H * 1.2);
  const wx = tall ? W * 0.1 : W * 0.085, ww = tall ? W * 0.8 : W * 0.6, wy = tall ? H * 0.08 : -H * 0.06, wb = tall ? H * 0.405 : H * 0.44, wh = wb - wy, f = u * 0.03;
  g.fillStyle = fall(g, 0, 0, W, H * 0.6, ...o.wall); g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); o.out(g, r, wx, wy, ww, wh, u); g.restore();
  blur(g, W, H, u * 0.016);
  o.near?.(g, r, wx, wy, ww, wh, u);
  // 遮罩：哪儿是玻璃。天黑时只有玻璃外面变蓝，雨雪也只下在玻璃外面
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.fillStyle = '#fff'; m.fillRect(wx, wy, ww, wh);
  const bars = [], n = tall ? 2 : 3; for (let i = 1; i < n; i++) bars.push([wx + (ww * i) / n - f * 0.4, wy, f * 0.8, wh]); bars.push([wx, wy + wh * (tall ? 0.42 : 0.5), ww, f * 0.7]);
  const wood = o.wood;
  for (const [x, y, w, h] of bars) { const v = h > w; g.fillStyle = v ? fall(g, x, 0, x + w, 0, wood[0], wood[1], wood[2]) : fall(g, 0, y, 0, y + h, wood[0], wood[1], wood[2]); g.fillRect(x, y, w, h); m.fillStyle = '#000'; m.fillRect(x, y, w, h); }
  g.fillStyle = fall(g, wx - f, 0, wx + f * 0.3, 0, wood[0], wood[1], wood[2]); g.fillRect(wx - f, wy - f, f * 1.3, wh + f); g.fillStyle = fall(g, wx + ww - f * 0.3, 0, wx + ww + f, 0, wood[0], wood[1], wood[2]); g.fillRect(wx + ww - f * 0.3, wy - f, f * 1.3, wh + f);
  g.fillStyle = fall(g, 0, wy - f, 0, wy + f * 0.3, wood[0], wood[1], wood[2]); g.fillRect(wx - f, wy - f, ww + f * 2, f * 1.3);
  // 窗台
  const sx = wx - f * 2.4, sw = ww + f * 4.8, sy = wb - f * 0.2; g.fillStyle = fall(g, 0, sy, 0, sy + f * 1.9, wood[0], wood[1], wood[2]); g.fillRect(sx, sy, sw, f * 1.9); g.fillStyle = 'rgba(70,40,26,.28)'; g.fillRect(sx + f, sy + f * 1.9, sw - f * 2, f * 0.9);
  // 窗台上的东西
  o.sill?.(g, r, { x: wx, y: sy + f * 0.35, w: ww, u, tall });
  // 纱帘
  for (const s of [0, 1]) {
    const cw = tall ? W * 0.2 : W * 0.15, x0 = s ? wx + ww - cw * 0.42 : wx - cw * 0.58, bottom = tall ? H * 0.47 : H * 0.6; g.save(); g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + cw, 0); g.quadraticCurveTo(x0 + cw * (s ? 0.98 : 1.04), bottom * 0.5, x0 + cw * (s ? 1.05 : 0.86), bottom); g.lineTo(x0 + cw * (s ? 0.14 : -0.05), bottom); g.quadraticCurveTo(x0 + cw * (s ? -0.04 : 0.02), bottom * 0.5, x0, 0); g.clip();
    g.globalAlpha = 0.9; g.fillStyle = o.curtain[0]; g.fillRect(x0 - cw, 0, cw * 3, bottom);
    for (let i = 0; i < 9; i++) { const x = x0 - cw * 0.05 + (i / 8) * cw, w = cw * (0.05 + r() * 0.05); g.fillStyle = fall(g, x, 0, x + w * 2, 0, o.curtain[1] + '00', o.curtain[1], o.curtain[1] + '00'); g.fillRect(x, 0, w * 2, bottom); }
    g.restore(); g.globalAlpha = 1; m.fillStyle = 'rgba(0,0,0,.85)'; m.fillRect(x0, 0, cw, bottom);
  }
  o.after?.(g, r, W, H, u, tall, { wx, wy, ww, wh });
  blur(g, W, H, u * 0.0048); blur(m, W, H, u * 0.006);
}
function pot(g, r, x, y, s, clay, tones) { bush(g, r, x, y - s * 1.75, s * 0.95, tones, 46); g.fillStyle = clay; g.beginPath(); g.moveTo(x - s * 0.6, y - s * 0.95); g.lineTo(x + s * 0.6, y - s * 0.95); g.lineTo(x + s * 0.44, y); g.lineTo(x - s * 0.44, y); g.fill(); box(g, x - s * 0.68, y - s * 1.1, s * 1.36, s * 0.26, s * 0.08, clay); g.fillStyle = 'rgba(255,240,220,.22)'; g.fillRect(x - s * 0.4, y - s * 0.84, s * 0.2, s * 0.78); }
function mug(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = s * 0.16; g.beginPath(); g.arc(x + s * 0.5, y - s * 0.48, s * 0.27, 0, TAU); g.stroke(); box(g, x - s * 0.5, y - s, s, s, s * 0.14, c); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - s * 0.36, y - s * 0.86, s * 0.15, s * 0.7); }
function books(g, x, y, s, list) { let h = 0; for (const [w, t, c] of list) { box(g, x - (w * s) / 2, y - h - t * s, w * s, t * s, s * 0.04, c); g.fillStyle = 'rgba(255,246,226,.55)'; g.fillRect(x - (w * s) / 2 + w * s * 0.12, y - h - t * s, w * s * 0.05, t * s); g.fillRect(x + (w * s) / 2 - w * s * 0.18, y - h - t * s, w * s * 0.05, t * s); h += t * s; } }

const SCENES = {
  rain: (g, m, W, H) => room(g, m, W, H, {
    seed: 41, wall: ['#d6cdbd', '#cfc0a9', '#c5ad8e'], wood: ['#c4a37c', '#a9835c', '#86613f'], curtain: ['#e6dfd1', '#b7ab99'],
    out(g, r, x, y, w, h, u) {
      g.fillStyle = fall(g, 0, y, 0, y + h, '#b9c6c8', '#a8bab6', '#8fa598'); g.fillRect(x, y, w, h);
      for (let i = 0; i < 9; i++) bush(g, r, x + w * r(), y + h * (0.45 + r() * 0.5), u * (0.1 + r() * 0.08), ['#7f9a80', '#92aa8c', '#6c8a76', '#a3b79c'], 40);
      for (let i = 0; i < 12; i++) disc(g, x + w * r(), y + h * (0.3 + r() * 0.6), u * (0.012 + r() * 0.022), ['#f4d59c', '#f0bd8c', '#eef0dc'][i % 3], 0.55);
    },
    // 玻璃上的水珠，离得近，糊得少
    near(g, r, x, y, w, h, u) { for (let i = 0; i < 150; i++) { const X = x + r() * w, Y = y + r() * h, q = u * (0.0025 + r() * r() * 0.009); disc(g, X, Y + q * 0.3, q * 1.12, '#5f7674', 0.35); disc(g, X, Y, q, '#dfe9e6', 0.6); disc(g, X - q * 0.3, Y - q * 0.35, q * 0.36, '#ffffff', 0.9); if (i % 7 === 0) { g.strokeStyle = 'rgba(224,235,232,.35)'; g.lineWidth = q; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + q * 0.6, Y - u * (0.03 + r() * 0.07)); g.stroke(); } } },
    sill(g, r, s) { pot(g, r, s.x + s.w * (s.tall ? 0.79 : 0.9), s.y, s.u * 0.06, '#c98566', ['#7d9a6c', '#93ab7a', '#65845c']); mug(g, s.x + s.w * (s.tall ? 0.3 : 0.75), s.y, s.u * 0.062, '#e8b795'); books(g, s.x + s.w * (s.tall ? 0.53 : 0.2), s.y, s.u * 0.19, [[0.86, 0.13, '#a9604f'], [0.78, 0.11, '#d9ba7c'], [0.7, 0.1, '#7f9588']]); },
    after(g, r, W, H, u) { glow(g, W * 0.94, H * 0.24, u * 0.6, 'rgba(255,205,140,.5)'); },
  }),
  dusk: (g, m, W, H) => room(g, m, W, H, {
    seed: 77, wall: ['#e2b48f', '#dba583', '#c98d72'], wood: ['#c98f62', '#a66b47', '#7f4c36'], curtain: ['#f3cdb0', '#c98a72'],
    out(g, r, x, y, w, h, u) {
      g.fillStyle = fall(g, 0, y, 0, y + h, '#8f8fb4', '#c99bb0', '#f0a98d', '#fbd08f'); g.fillRect(x, y, w, h);
      for (let i = 0; i < 6; i++) { g.save(); g.translate(x + w * r(), y + h * (0.2 + r() * 0.35)); g.scale(1, 0.24); disc(g, 0, 0, u * (0.1 + r() * 0.12), i % 2 ? '#f7bfa4' : '#dba2b2', 0.55); g.restore(); }
      glow(g, x + w * 0.4, y + h * 0.72, u * 0.34, 'rgba(255,240,190,1)'); disc(g, x + w * 0.4, y + h * 0.7, u * 0.05, '#fff6d8');
      for (let i = 0, X = x - u * 0.02; X < x + w; i++) { const bw = u * (0.06 + r() * 0.08), bh = h * (0.13 + r() * 0.2); g.fillStyle = i % 2 ? '#8d6a80' : '#7a5c76'; g.fillRect(X, y + h - bh, bw, bh); g.beginPath(); g.moveTo(X - u * 0.008, y + h - bh); g.lineTo(X + bw / 2, y + h - bh - u * 0.03); g.lineTo(X + bw + u * 0.008, y + h - bh); g.fill(); for (let k = 0; k < 4; k++) if (r() < 0.75) disc(g, X + bw * (0.25 + 0.5 * (k % 2)), y + h - bh * (0.7 - 0.36 * (k >> 1)), u * 0.009, '#ffdf9a'); X += bw + u * 0.006; }
    },
    sill(g, r, s) { pot(g, r, s.x + s.w * (s.tall ? 0.22 : 0.16), s.y, s.u * 0.058, '#b8705a', ['#7b7c58', '#94905f', '#66694e']); books(g, s.x + s.w * (s.tall ? 0.74 : 0.84), s.y, s.u * 0.18, [[0.9, 0.12, '#8d5d6e'], [0.76, 0.12, '#e0a878'], [0.82, 0.09, '#6f7f86']]); },
    after(g, r, W, H, u, tall, w) { g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = fall(g, w.wx, 0, W, H * 0.7, 'rgba(255,210,140,.75)', 'rgba(255,170,120,.35)', 'rgba(120,60,90,.4)'); g.fillRect(0, 0, W, H); g.restore(); if (!tall) { g.save(); g.globalAlpha = 0.34; g.transform(1, 0.12, -0.3, 1, W * 0.17, 0); g.fillStyle = '#ffe0a6'; for (const [x, y] of [[0.76, 0.02], [0.86, 0.02], [0.76, 0.2], [0.86, 0.2]]) g.fillRect(W * x, H * y, W * 0.085, H * 0.155); g.restore(); } },
  }),
  snow: (g, m, W, H) => room(g, m, W, H, {
    seed: 23, wall: ['#e9d9c4', '#e2c8a9', '#d5b08c'], wood: ['#f3e6d2', '#ddc7aa', '#b2937a'], curtain: ['#d98d80', '#a85e58'],
    out(g, r, x, y, w, h, u) {
      g.fillStyle = fall(g, 0, y, 0, y + h, '#b8cad9', '#d3dfe6', '#eef2f1'); g.fillRect(x, y, w, h);
      const pine = (X, Y, s, c) => { for (let k = 0; k < 4; k++) { const t = Y - s * (0.45 + k * 0.42), q = s * (0.62 - k * 0.12); g.fillStyle = c; g.beginPath(); g.moveTo(X - q, t + s * 0.5); g.lineTo(X, t - s * 0.16); g.lineTo(X + q, t + s * 0.5); g.fill(); g.fillStyle = '#f7faf9'; g.beginPath(); g.moveTo(X - q * 0.8, t + s * 0.36); g.quadraticCurveTo(X - q * 0.2, t + s * 0.2, X, t - s * 0.2); g.quadraticCurveTo(X + q * 0.2, t + s * 0.1, X + q * 0.5, t + s * 0.2); g.quadraticCurveTo(X, t + s * 0.24, X - q * 0.8, t + s * 0.36); g.fill(); } };
      for (let i = 0; i < 9; i++) pine(x + w * ((i + 0.3 + r() * 0.4) / 9), y + h * 0.92, u * (0.1 + r() * 0.05), '#8aa5a4'); for (let i = 0; i < 5; i++) pine(x + w * ((i + 0.2 + r() * 0.6) / 5), y + h * 1.0, u * (0.14 + r() * 0.07), i % 2 ? '#5f8177' : '#6d8e81');
      g.fillStyle = '#f8fafa'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.88); g.quadraticCurveTo(x + w * 0.3, y + h * 0.78, x + w * 0.6, y + h * 0.9); g.quadraticCurveTo(x + w * 0.8, y + h * 0.96, x + w, y + h * 0.86); g.lineTo(x + w, y + h); g.fill();
      for (let i = 0; i < 9; i++) disc(g, x + w * r(), y + h * (0.55 + r() * 0.3), u * (0.008 + r() * 0.01), '#ffd792', 0.85);
    },
    near(g, r, x, y, w, h, u) { for (let i = 0; i < 90; i++) disc(g, x + r() * w, y + r() * h, u * (0.003 + r() * 0.006), '#ffffff', 0.55 + r() * 0.4); g.fillStyle = '#fbfcfb'; const n = 3; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(x + (w * i) / n, y + h); g.quadraticCurveTo(x + (w * (i + 0.2)) / n, y + h * 0.9, x + (w * (i + 0.5)) / n, y + h * 0.965); g.quadraticCurveTo(x + (w * (i + 0.85)) / n, y + h * 0.95, x + (w * (i + 1)) / n, y + h * (i % 2 ? 0.92 : 0.96)); g.lineTo(x + (w * (i + 1)) / n, y + h); g.fill(); } },
    sill(g, r, s) { mug(g, s.x + s.w * (s.tall ? 0.72 : 0.79), s.y, s.u * 0.068, '#b95f56'); const X = s.x + s.w * (s.tall ? 0.28 : 0.2), q = s.u * 0.055; box(g, X - q * 0.7, s.y - q * 0.8, q * 1.4, q * 0.8, q * 0.12, '#caa27a'); bush(g, r, X, s.y - q * 1.5, q * 0.9, ['#5c7d63', '#6f8f6c', '#4d6c58'], 40); for (let i = 0; i < 8; i++) disc(g, X + (r() - 0.5) * q * 1.9, s.y - q * (1 + r() * 1.1), q * 0.13, '#cd5f57'); disc(g, s.x + s.w * (s.tall ? 0.5 : 0.9), s.y - q * 0.4, q * 0.42, '#e59b52'); disc(g, s.x + s.w * (s.tall ? 0.585 : 0.935), s.y - q * 0.36, q * 0.38, '#dd8c44'); },
    after(g, r, W, H, u, tall, w) { for (let i = 0; i < 15; i++) { const t = i / 14, x = w.wx - u * 0.02 + (w.ww + u * 0.04) * t, y = Math.max(u * 0.02, w.wy) + u * (0.04 + 0.05 * Math.sin(t * Math.PI * 3) ** 2); glow(g, x, y, u * 0.045, 'rgba(255,214,130,.9)'); disc(g, x, y, u * 0.009, '#fff3cf'); } glow(g, W * 0.95, H * 0.3, u * 0.55, 'rgba(255,190,120,.45)'); },
  }),
  garden(g, m, W, H) {
    const r = dice(19), tall = W < H, u = Math.min(W, H * 1.2), hz = H * HORIZON;
    g.fillStyle = fall(g, 0, 0, 0, hz, '#cfe0dc', '#e9efcf', '#dbe5ad'); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) bush(g, r, W * ((i + 0.5) / 16 + (r() - 0.5) * 0.05), hz * (0.28 + 0.3 * r()), u * (0.13 + r() * 0.1), ['#8fae70', '#a9c37f', '#c8d794', '#7c9d66'], 46);
    for (let i = 0; i < 26; i++) disc(g, W * r(), hz * r() * 0.6, u * (0.012 + r() * 0.034), i % 3 ? '#fdfbdc' : '#e8f2bb', 0.5);
    glow(g, W * 0.16, 0, u * 0.7, 'rgba(255,246,200,.95)');
    m.fillStyle = '#fff'; m.fillRect(0, 0, W, hz * 0.8); m.fillStyle = '#aaa'; m.fillRect(0, hz * 0.8, W, H);
    blur(g, W, H, u * 0.018);
    // 白篱笆
    const fw = u * 0.062, gap = u * 0.026, top = hz - u * 0.2; g.fillStyle = '#e4e0cf'; for (const y of [0.075, 0.145]) g.fillRect(0, hz - u * y, W, u * 0.022);
    for (let x = -fw * 0.4; x < W; x += fw + gap) { g.fillStyle = fall(g, x, 0, x + fw, 0, '#fffdf2', '#f3eedd', '#cfcab6'); g.beginPath(); g.moveTo(x, hz + 4); g.lineTo(x, top + fw * 0.4); g.quadraticCurveTo(x + fw / 2, top - fw * 0.34, x + fw, top + fw * 0.4); g.lineTo(x + fw, hz + 4); g.fill(); }
    g.fillStyle = fall(g, 0, hz - u * 0.02, 0, H, '#93ab62', '#86a05e', '#7c9756'); g.fillRect(0, hz - u * 0.02, W, H);
    // 花丛
    for (let i = 0; i < 13; i++) { const x = W * ((i + 0.5) / 13) + (r() - 0.5) * u * 0.07, s = u * (0.055 + r() * 0.045), y = hz - s * 0.45; bush(g, r, x, y, s, ['#6f8f52', '#86a560', '#5f8049'], 34); for (let k = 0; k < 8; k++) { g.save(); g.translate(x + (r() - 0.5) * s * 2.3, y - r() * s * 0.9 + s * 0.15); if (i % 3 === 0) daisy(g, u * 0.019); else for (let q = 0; q < 5; q++) disc(g, Math.cos(q * 1.26) * u * 0.0085, Math.sin(q * 1.26) * u * 0.0085, u * 0.0085, i % 3 === 1 ? '#e6a3a0' : '#cdb2d6'); g.restore(); } }
    if (!tall) glow(g, W * 0.3, hz * 0.2, u * 0.5, 'rgba(255,248,205,.35)');
    blur(g, W, H, u * 0.0056); blur(m, W, H, u * 0.03);
  },
  desk(g, m, W, H) {
    const r = dice(63), tall = W < H, u = Math.min(W, H * 1.2), hz = H * HORIZON;
    g.fillStyle = fall(g, 0, 0, W, hz, '#d9ddc9', '#cdd3bc', '#bcc2a6'); g.fillRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
    // 软木板：便签、照片、线
    const bx = tall ? W * 0.12 : W * 0.3, bw = tall ? W * 0.76 : W * 0.42, by = tall ? H * 0.13 : -H * 0.03, bh = tall ? H * 0.2 : H * 0.33; box(g, bx - u * 0.016, by - u * 0.016, bw + u * 0.032, bh + u * 0.032, u * 0.01, '#a87b50'); box(g, bx, by, bw, bh, u * 0.004, '#d8ae7c'); for (let i = 0; i < 260; i++) disc(g, bx + r() * bw, by + r() * bh, u * 0.003, r() < 0.5 ? '#c2935f' : '#e6c394', 0.6);
    [['#f8efdc', 0], ['#e9b5a4', 0], ['#fdf7ea', 1], ['#c5d3b4', 0], ['#fdf7ea', 2], ['#f0d592', 0]].forEach(([c, pic], i) => { const s = u * 0.092, x = bx + bw * (0.12 + 0.152 * i), y = by + bh * (i % 2 ? 0.66 : 0.4); g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.24); box(g, -s / 2 + s * 0.04, -s / 2 + s * 0.06, s, s * (pic ? 1.2 : 1), 2, 'rgba(90,60,34,.3)'); box(g, -s / 2, -s / 2, s, s * (pic ? 1.2 : 1), 2, c); if (pic) { g.fillStyle = pic > 1 ? '#a8c0c6' : '#e2b38c'; g.fillRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.74); disc(g, 0, s * 0.1, s * 0.22, pic > 1 ? '#f7efe2' : '#8c6250'); disc(g, -s * 0.18, -s * 0.12, s * 0.1, pic > 1 ? '#f7efe2' : '#8c6250'); disc(g, s * 0.18, -s * 0.12, s * 0.1, pic > 1 ? '#f7efe2' : '#8c6250'); } else { g.fillStyle = 'rgba(110,80,60,.35)'; for (let k = 0; k < 3; k++) g.fillRect(-s * 0.34, -s * 0.2 + k * s * 0.2, s * (0.68 - k * 0.14), s * 0.045); } disc(g, 0, -s * 0.44, s * 0.075, i % 2 ? '#c4635a' : '#7f9a80'); g.restore(); });
    blur(g, W, H, u * 0.007);
    g.fillStyle = fall(g, 0, hz - u * 0.02, 0, H, '#c99c69', '#c8996a', '#bd8b5b'); g.fillRect(0, hz - u * 0.02, W, H);
    // 桌上：书、笔筒、小花盆
    const L = tall ? W * 0.2 : W * 0.13, R = tall ? W * 0.8 : W * 0.86, y0 = hz + u * 0.006;
    const up = [['#a65f52', 0.3, 0.058], ['#e4c48c', 0.27, 0.046], ['#7d9789', 0.33, 0.052], ['#c98f79', 0.28, 0.04], ['#5f7486', 0.31, 0.056], ['#ead9ba', 0.25, 0.04], ['#b5838d', 0.3, 0.05]]; let x = L - u * (tall ? 0.14 : 0.19); up.slice(0, tall ? 5 : 7).forEach(([c, h, w]) => { const hh = h * u * (tall ? 0.8 : 1), ww = w * u; g.fillStyle = fall(g, x, 0, x + ww, 0, 'rgba(60,34,24,.3)', 'rgba(255,240,220,.18)', 'rgba(60,34,24,.35)'); const sh = g.fillStyle; box(g, x, y0 - hh, ww - 1, hh, u * 0.006, c); g.fillStyle = 'rgba(255,244,222,.65)'; g.fillRect(x + ww * 0.14, y0 - hh * 0.86, ww * 0.7, u * 0.008); g.fillRect(x + ww * 0.14, y0 - hh * 0.8, ww * 0.7, u * 0.004); box(g, x, y0 - hh, ww - 1, hh, u * 0.006, sh); x += ww; });
    const cx = tall ? R - u * 0.05 : R - u * 0.05, s = u * 0.11; ['#d58f5f', '#7f9a80', '#c4635a', '#efcf88', '#6f8aa0'].forEach((c, i) => { g.save(); g.translate(cx + (i - 2) * s * 0.15, y0 - s * 0.7); g.rotate((i - 2) * 0.12); box(g, -s * 0.06, -s * (0.95 + (i % 2) * 0.22), s * 0.12, s * 1.2, 2, c); g.fillStyle = '#efd9b5'; g.beginPath(); g.moveTo(-s * 0.06, -s * (0.95 + (i % 2) * 0.22)); g.lineTo(0, -s * (1.15 + (i % 2) * 0.22)); g.lineTo(s * 0.06, -s * (0.95 + (i % 2) * 0.22)); g.fill(); g.restore(); });
    box(g, cx - s * 0.42, y0 - s, s * 0.84, s, s * 0.1, '#f1e4cd'); g.fillStyle = 'rgba(201,112,95,.7)'; g.fillRect(cx - s * 0.42, y0 - s * 0.62, s * 0.84, s * 0.12); g.fillStyle = fall(g, cx - s * 0.42, 0, cx + s * 0.42, 0, 'rgba(120,80,50,0)', 'rgba(120,80,50,.3)'); g.fillRect(cx - s * 0.42, y0 - s, s * 0.84, s);
    pot(g, r, R + u * (tall ? 0.1 : 0.12), y0, u * 0.075, '#cf8a68', ['#7d9a6c', '#93ab7a', '#65845c', '#b1c391']);
    g.save(); g.globalCompositeOperation = 'soft-light'; glow(g, W * 0.12, 0, u * 0.95, 'rgba(255,238,190,1)'); glow(g, W, H * 0.4, u * 0.6, 'rgba(110,70,60,.5)'); g.restore();
    blur(g, W, H, u * 0.0052);
  },
};
// 每一款的地面、雨雪、天黑以后窗外的颜色。ground: '' 用照片里的毛线毯
export const BACKS = { room: {}, rain: { tint: [0.93, 0.97, 1], fx: 1 }, dusk: { tint: [1, 0.9, 0.86] }, snow: { tint: [0.98, 0.99, 1.02], fx: 2 }, garden: { ground: 'grass', fx: 3 }, desk: { ground: 'wood' } };

// 画一张。aspect 是屏幕宽 / 高；size 是短边多少像素。返回两张贴图：画、玻璃在哪儿
export function paintBack(key, aspect, size = 512) {
  const A = Math.min(2.4, Math.max(0.42, aspect)), W = Math.round(A >= 1 ? size * Math.min(A, 1.9) : size * Math.max(A, 0.6)), H = Math.round(W / A), [c, g] = sheet(W, H), [k, m] = sheet(W, H);
  SCENES[key](g, m, W, H);
  const [s, q] = sheet(Math.max(64, W >> 3), Math.max(64, H >> 3)); q.drawImage(k, 0, 0, s.width, s.height); // 遮罩糊的，小小一张就够
  return { canvas: c, mask: s, aspect: A };
}
export function toTexture(canvas, color = true) { const t = new CanvasTexture(canvas); if (color) t.colorSpace = SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter; return t; }
