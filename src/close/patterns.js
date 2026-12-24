// 布料花纹：全部在画布上现画。tile 开头的四边能接上（毯子、窝棚里衬），face 开头的是单独一张（靠垫正面）
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export const INK = { cream: '#f7ecd9', milk: '#fdf6e8', peach: '#eba88e', rose: '#dc9490', berry: '#cc625a', butter: '#efcf88', sage: '#a3b48e', moss: '#728a62', sky: '#aac3cf', slate: '#7c93a6', cocoa: '#7d5646', wood: '#cb9d6c', lilac: '#b9a8c4' };
const TAU = Math.PI * 2;
export function dice(seed) { let s = seed | 0 || 7; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s ^= s + Math.imul(s ^ (s >>> 7), 61 | s)), ((s ^ (s >>> 14)) >>> 0) / 4294967296); }
export function sheet(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }

// 在 (x, y) 画，靠边的多画几份，接缝就看不出来
function around(g, N, x, y, r, draw) {
  for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
    const X = x + dx, Y = y + dy; if (X < -r || Y < -r || X > N + r || Y > N + r) continue;
    g.save(); g.translate(X, Y); draw(g); g.restore();
  }
}
// —— 小图案，都以原点为中心，半径约 r ——
export function daisy(g, r, petal = INK.milk, heart = INK.butter, n = 9, line = 'rgba(120,84,60,.18)') {
  g.lineWidth = r * 0.05; g.strokeStyle = line;
  for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU + 0.2); g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.235, r * 0.4, 0, 0, TAU); g.fillStyle = petal; g.fill(); g.stroke(); g.restore(); }
  g.beginPath(); g.arc(0, 0, r * 0.27, 0, TAU); g.fillStyle = heart; g.fill();
  g.fillStyle = 'rgba(186,120,54,.35)'; g.beginPath(); g.arc(r * 0.05, r * 0.06, r * 0.19, 0, TAU); g.fill(); g.fillStyle = heart; g.beginPath(); g.arc(-r * 0.03, -r * 0.03, r * 0.19, 0, TAU); g.fill();
}
export function leaf(g, l, w, color) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * 0.3, w * 0.8, -l * 0.8, 0, -l); g.bezierCurveTo(-w * 0.8, -l * 0.8, -w, -l * 0.3, 0, 0); g.fillStyle = color; g.fill(); g.strokeStyle = 'rgba(255,255,240,.35)'; g.lineWidth = l * 0.045; g.beginPath(); g.moveTo(0, -l * 0.08); g.lineTo(0, -l * 0.82); g.stroke(); }
export function cherry(g, r, red = INK.berry) {
  g.strokeStyle = INK.moss; g.lineWidth = r * 0.1; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-r * 0.42, r * 0.3); g.quadraticCurveTo(-r * 0.3, -r * 0.5, r * 0.12, -r * 0.88); g.moveTo(r * 0.46, r * 0.42); g.quadraticCurveTo(r * 0.5, -r * 0.3, r * 0.12, -r * 0.88); g.stroke();
  g.save(); g.translate(r * 0.12, -r * 0.86); g.rotate(1.25); leaf(g, r * 0.66, r * 0.26, INK.moss); g.restore();
  for (const [x, y] of [[-0.42, 0.5], [0.46, 0.6]]) { g.fillStyle = red; g.beginPath(); g.arc(x * r, y * r, r * 0.34, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,225,.6)'; g.beginPath(); g.ellipse(x * r - r * 0.11, y * r - r * 0.12, r * 0.09, r * 0.06, -0.6, 0, TAU); g.fill(); }
}
export function cloud(g, r, color = INK.milk) { g.fillStyle = color; g.beginPath(); for (const [x, y, q] of [[-0.58, 0.12, 0.34], [-0.2, -0.16, 0.44], [0.28, -0.06, 0.38], [0.64, 0.16, 0.28]]) { g.moveTo(x * r + q * r, y * r); g.arc(x * r, y * r, q * r, 0, TAU); } g.rect(-0.58 * r, 0.1 * r, 1.22 * r, 0.345 * r); g.fill(); }
export function star(g, r, color, n = 5, k = 0.5) { g.fillStyle = g.strokeStyle = color; g.lineJoin = 'round'; g.lineWidth = r * 0.3; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI - Math.PI / 2, q = (i % 2 ? k : 1) * r * 0.85; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
export function heart(g, r, color) { g.fillStyle = color; g.beginPath(); g.moveTo(0, r * 0.82); g.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.62, -r * 1.02, 0, -r * 0.36); g.bezierCurveTo(r * 0.62, -r * 1.02, r * 1.25, -r * 0.05, 0, r * 0.82); g.fill(); }
export function paw(g, r, color) { g.fillStyle = color; g.beginPath(); g.ellipse(0, r * 0.32, r * 0.46, r * 0.38, 0, 0, TAU); g.fill(); for (const [x, y] of [[-0.62, -0.08], [-0.24, -0.5], [0.24, -0.5], [0.62, -0.08]]) { g.beginPath(); g.ellipse(x * r, y * r, r * 0.17, r * 0.23, x * 0.5, 0, TAU); g.fill(); } }
export function seed(g, r, color = '#f6e2b4') { g.fillStyle = color; g.beginPath(); g.moveTo(0, -r); g.bezierCurveTo(r * 0.75, r * 0.1, r * 0.45, r * 0.85, 0, r * 0.85); g.bezierCurveTo(-r * 0.45, r * 0.85, -r * 0.75, r * 0.1, 0, -r); g.fill(); }
function stitches(g, pts, color, dash = 9, w = 2.6) { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash([dash, dash * 0.9]); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); g.setLineDash([]); }

// 布纹：经纬线加一点深浅不匀，印花才像印在布上
export function weave(g, w, h, seed = 5, k = 1, pitch = 4) {
  const im = g.getImageData(0, 0, w, h), d = im.data, r = dice(seed), noise = new Float32Array(64 * 64); for (let i = 0; i < 4096; i++) noise[i] = r();
  const row = Array.from({ length: h }, () => r()), col = Array.from({ length: w }, () => r()), q = TAU / pitch;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const over = ((Math.floor(x / pitch) + Math.floor(y / pitch)) & 1) === 0, t = over ? Math.sin(((y % pitch) + 0.5) * q * 0.5) : Math.sin(((x % pitch) + 0.5) * q * 0.5);
    const m = 1 + k * (0.075 * (t - 0.62) + 0.035 * ((over ? row[y] : col[x]) - 0.5) + 0.05 * (noise[((y >> 1) & 63) * 64 + ((x >> 1) & 63)] - 0.5)), i = (y * w + x) * 4;
    d[i] *= m; d[i + 1] *= m; d[i + 2] *= m;
  }
  g.putImageData(im, 0, 0);
}
function tex(c, repeat = true) { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; return t; }

const N = 512;
const TILES = {
  // —— 毯子 ——
  green(g) {
    g.fillStyle = '#a7ba97'; g.fillRect(0, 0, N, N);
    const r = dice(3); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + 0.5 + (j % 2) * 0.5) * 128, y = (j + 0.5) * 128, turn = r() * TAU; around(g, N, x, y, 60, (q) => { q.rotate(turn); for (const a of [-0.55, 0.55, 0]) { q.save(); q.rotate(a); leaf(q, a ? 30 : 40, a ? 9 : 11, a ? '#869d78' : '#7a926d'); q.restore(); } }); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) around(g, N, (i + 0.5 + ((j + 1) % 2) * 0.5) * 128, (j + 0.5) * 128, 12, (q) => { q.fillStyle = '#e9e7c8'; q.beginPath(); q.arc(0, 0, 5.5, 0, TAU); q.fill(); });
  },
  daisy(g) {
    g.fillStyle = '#a9bfc9'; g.fillRect(0, 0, N, N);
    const r = dice(12), put = [[70, 84, 44], [232, 40, 30], [382, 104, 46], [150, 214, 32], [300, 226, 44], [462, 256, 30], [52, 330, 42], [204, 372, 46], [372, 382, 34], [470, 442, 40], [104, 468, 28], [292, 482, 30]];
    for (const [x, y, q] of put) { const t = r() * TAU; around(g, N, x, y, q + 26, (c) => { c.rotate(t); if (q > 36) for (const a of [0.7, 1.5]) { c.save(); c.rotate(a); c.translate(0, -q * 0.7); leaf(c, q * 0.62, q * 0.2, '#87a08a'); c.restore(); } daisy(c, q, '#fbf5e9', '#ecc477'); }); }
    for (let i = 0; i < 26; i++) { const x = r() * N, y = r() * N; if (put.some(([a, b, q]) => Math.hypot(a - x, b - y) < q + 14)) continue; around(g, N, x, y, 6, (c) => { c.fillStyle = '#dbe6e6'; c.beginPath(); c.arc(0, 0, 3.6, 0, TAU); c.fill(); }); }
  },
  check(g) {
    g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, N, N); g.fillStyle = 'rgba(214,122,112,.42)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 64, N); g.fillRect(0, i * 128, N, 64); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) around(g, N, i * 128 + 96, j * 128 + 96, 40, (q) => { q.rotate((i - j) * 0.12); cherry(q, 25); });
  },
  cloud(g) {
    g.fillStyle = '#b9c6d8'; g.fillRect(0, 0, N, N);
    const r = dice(9), at = [[96, 88, 62], [330, 60, 46], [212, 214, 58], [442, 232, 56], [70, 338, 50], [320, 372, 64], [168, 466, 44], [478, 446, 42]];
    for (const [x, y, q] of at) around(g, N, x, y, q + 8, (c) => { c.save(); c.translate(0, 5); cloud(c, q, 'rgba(120,138,164,.28)'); c.restore(); cloud(c, q, '#fbf6ec'); });
    for (let i = 0; i < 40; i++) { const x = r() * N, y = r() * N, s = 5 + r() * 5, t = r(); if (at.some(([a, b, q]) => Math.hypot(a - x, b - y) < q + 16)) continue; around(g, N, x, y, 14, (c) => { c.rotate(t); star(c, s, i % 3 ? '#f3e2ad' : '#dfe6ef'); }); }
  },
  patch(g) {
    const q = N / 4, base = ['#e3a591', '#f3e5c8', '#a9b996', '#e9cd8e', '#aec3cb', '#d9908b', '#f0ddc5', '#c3b2c4', '#8fa7b2'], r = dice(21);
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 6, 2, 8, 0, 3, 7, 1, 5];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const c = order[j * 4 + i], x = i * q, y = j * q, light = c === 1 || c === 6 || c === 3; g.save(); g.beginPath(); g.rect(x, y, q, q); g.clip(); g.translate(x, y); g.fillStyle = base[c]; g.fillRect(0, 0, q, q);
      const kind = (i * 3 + j * 5) % 6, dot = light ? '#dd9a83' : '#fbf1df';
      if (kind === 0) for (let a = 0; a < 25; a++) { g.fillStyle = dot; g.beginPath(); g.arc((a % 5) * 26 + 12 + ((a / 5) & 1) * 13, ((a / 5) | 0) * 26 + 12, 4.2, 0, TAU); g.fill(); }
      if (kind === 1) { g.translate(q / 2, q / 2); g.rotate(r() - 0.5); daisy(g, 42, light ? '#fffaf0' : '#fbf5e9', INK.butter); }
      if (kind === 2) { g.fillStyle = light ? 'rgba(203,120,104,.3)' : 'rgba(255,248,230,.32)'; for (let a = 0; a < 5; a++) { g.fillRect(a * 26, 0, 13, q); g.fillRect(0, a * 26, q, 13); } }
      if (kind === 3) { g.translate(q / 2, q / 2 + 3); g.rotate(0.12); heart(g, 34, light ? '#d5867d' : '#fbeed9'); }
      if (kind === 4) { g.fillStyle = light ? 'rgba(134,157,118,.5)' : 'rgba(255,248,230,.4)'; for (let a = -5; a < 10; a++) { g.save(); g.translate(a * 26, 0); g.transform(1, 0, 0.6, 1, 0, 0); g.fillRect(0, 0, 9, q); g.restore(); } }
      if (kind === 5) { g.translate(q / 2, q / 2); g.rotate(-0.2); paw(g, 34, light ? '#c98d74' : '#fbf1df'); }
      g.restore();
      g.strokeStyle = 'rgba(92,60,46,.3)'; g.lineWidth = 3; g.strokeRect(x, y, q, q);
    }
    for (let k = 0; k < 4; k++) for (const s of [9, q - 9]) { stitches(g, [[0, k * q + s], [N, k * q + s]], '#fff8e8', 8.42, 2.4); stitches(g, [[k * q + s, 0], [k * q + s, N]], '#fff8e8', 8.42, 2.4); }
  },
  // —— 窝棚面料、里衬 ——
  knit(g) { // 粗毛线的小辫子，配合顶点颜色用
    g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); const w = 32, h = 32;
    for (let y = -1; y <= N / h; y++) for (let x = 0; x < N / w; x++) for (const s of [-1, 1]) {
      g.save(); g.translate((x + 0.5) * w + s * w * 0.235, (y + 0.5) * h); g.rotate(s * -0.44); const q = g.createRadialGradient(-3, -4, 2, 0, 0, 22); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, '#f1ece6'); q.addColorStop(1, '#b9aca2'); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, w * 0.235, h * 0.66, 0, 0, TAU); g.fill(); g.restore();
    }
  },
  linen(g) { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); weave(g, N, N, 4, 1.6, 4); },
  dots(g) { g.fillStyle = '#f8ead7'; g.fillRect(0, 0, N, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) around(g, N, (i + (j % 2) * 0.5) * 64, j * 64, 10, (q) => { q.fillStyle = (i + j) % 3 ? '#e2ab93' : '#b9c4a2'; q.beginPath(); q.arc(0, 0, 7, 0, TAU); q.fill(); }); },
  gingham(g) { g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, N, N); g.fillStyle = 'rgba(126,152,120,.42)'; for (let i = 0; i < 8; i++) { g.fillRect(i * 64, 0, 32, N); g.fillRect(0, i * 64, N, 32); } },
  seeds(g) { g.fillStyle = '#cf6961'; g.fillRect(0, 0, N, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) around(g, N, (i + (j % 2) * 0.5) * (N / 6), (j + 0.5) * 64, 16, (q) => { q.rotate(((i * 7 + j * 3) % 5) * 0.09 - 0.18); q.save(); q.translate(1.5, 2.5); seed(q, 12, 'rgba(120,38,38,.4)'); q.restore(); seed(q, 11.5); }); },
  blossom(g) { g.fillStyle = '#f9efdd'; g.fillRect(0, 0, N, N); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) around(g, N, (i + (j % 2) * 0.5) * (N / 6), (j + 0.5) * (N / 6), 22, (q) => { q.rotate(i + j * 2); daisy(q, 17, (i + j) % 2 ? '#e8b0a6' : '#f2d597', '#fffaf0', 5); }); },
  stripe(g) { g.fillStyle = '#f9efdd'; g.fillRect(0, 0, N, N); for (let i = 0; i < 8; i++) { g.fillStyle = '#9fb6c3'; g.fillRect(i * 64, 0, 26, N); g.fillStyle = 'rgba(159,182,195,.6)'; g.fillRect(i * 64 + 38, 0, 4, N); } },
  spots(g) { g.fillStyle = '#c9705f'; g.fillRect(0, 0, N, N); const r = dice(31); for (const [x, y, q] of [[80, 90, 46], [250, 60, 30], [400, 130, 50], [180, 230, 40], [330, 290, 34], [480, 330, 40], [70, 380, 36], [230, 420, 50], [400, 450, 28]]) around(g, N, x, y, q + 6, (c) => { c.scale(1, 0.92 + r() * 0.05); c.fillStyle = 'rgba(110,44,36,.25)'; c.beginPath(); c.arc(1, 5, q, 0, TAU); c.fill(); c.fillStyle = '#fbf0dc'; c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fill(); }); },
  wicker(g) {
    g.fillStyle = '#7d5533'; g.fillRect(0, 0, N, N); const p = 64, h = 32;
    for (let j = 0; j < N / h; j++) for (let i = -1; i <= N / p; i++) { const x = i * p + (j % 2) * p * 0.5, y = j * h, q = g.createLinearGradient(0, y, 0, y + h), t = ((i * 5 + j * 3 + 64) % 7) / 7; q.addColorStop(0, `hsl(33,42%,${50 + t * 6}%)`); q.addColorStop(0.35, `hsl(36,50%,${66 + t * 6}%)`); q.addColorStop(1, `hsl(30,42%,${40 + t * 5}%)`); g.fillStyle = q; g.beginPath(); g.roundRect ? g.roundRect(x + 2, y + 2, p - 4, h - 4, 14) : g.rect(x + 2, y + 2, p - 4, h - 4); g.fill(); g.strokeStyle = 'rgba(96,60,32,.28)'; g.lineWidth = 1.5; for (const k of [0.36, 0.66]) { g.beginPath(); g.moveTo(x + 8, y + h * k); g.lineTo(x + p - 8, y + h * k); g.stroke(); } }
  },
  card(g) { g.fillStyle = '#d6ab7b'; g.fillRect(0, 0, N, N); const r = dice(17); for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,238,208,.13)' : 'rgba(122,78,44,.09)'; g.fillRect(r() * N, r() * N, 4 + r() * 22, 1.4); } for (let i = 0; i < 32; i++) { g.fillStyle = 'rgba(120,76,40,.05)'; g.fillRect(i * 16, 0, 6, N); } },
  wood(g) {
    const r = dice(8), W = N / 4; for (let i = 0; i < 4; i++) { const l = 62 + ((i * 7) % 4) * 2.4; g.fillStyle = `hsl(31,47%,${l}%)`; g.fillRect(i * W, 0, W, N); g.save(); g.beginPath(); g.rect(i * W, 0, W, N); g.clip(); for (let k = 0; k < 46; k++) { const x = i * W + r() * W, a = 3 + r() * 6, f = 1 + ((r() * 2) | 0), ph = r() * TAU; g.strokeStyle = r() < 0.5 ? 'rgba(126,78,40,.13)' : 'rgba(255,232,190,.14)'; g.lineWidth = 0.8 + r() * 2.4; g.beginPath(); for (let y = 0; y <= N; y += 16) g[y ? 'lineTo' : 'moveTo'](x + Math.sin((y / N) * TAU * f + ph) * a, y); g.stroke(); } g.restore(); g.fillStyle = 'rgba(92,54,28,.5)'; g.fillRect(i * W, 0, 2.5, N); }
  },
  grass(g) {
    g.fillStyle = '#86a05e'; g.fillRect(0, 0, N, N); const r = dice(5);
    for (let i = 0; i < 2600; i++) { const x = r() * N, y = r() * N, a = r() * TAU, l = 14 + r() * 22; around(g, N, x, y, 36, (q) => { q.strokeStyle = `hsl(${78 + ((x * 7) % 22)},${32 + ((y * 3) % 16)}%,${34 + ((x + y) % 26)}%)`; q.lineWidth = 2.6; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a) * l * 0.5 + 4, Math.sin(a) * l * 0.5, Math.cos(a) * l, Math.sin(a) * l); q.stroke(); }); }
    for (let i = 0; i < 13; i++) { const x = r() * N, y = r() * N, s = 11 + r() * 7; around(g, N, x, y, 22, (q) => { q.rotate(i); daisy(q, s); }); }
  },
};
const RAW = new Set(['knit', 'wicker', 'wood', 'grass', 'linen', 'card']);
const tiles = {};
export function tile(key) {
  if (!tiles[key]) { const [c, g] = sheet(N); TILES[key](g); if (!RAW.has(key)) weave(g, N, N, 6, 1, 4); tiles[key] = tex(c); }
  return tiles[key];
}

// —— 靠垫正面：512 见方，铺在外形的外接方框里 ——
const FACES = {
  plaid(g) {
    g.fillStyle = '#f6e6cb'; g.fillRect(0, 0, N, N);
    for (const [x, w, c] of [[40, 96, 'rgba(201,104,84,.52)'], [168, 14, 'rgba(120,138,98,.7)'], [300, 96, 'rgba(201,104,84,.52)'], [428, 14, 'rgba(120,138,98,.7)'], [210, 60, 'rgba(238,196,122,.4)'], [470, 60, 'rgba(238,196,122,.4)']]) { g.fillStyle = c; g.fillRect(x, 0, w, N); g.fillRect(0, x, N, w); }
  },
  cloud(g) { const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#fffaf0'); q.addColorStop(0.6, '#f3ecea'); q.addColorStop(1, '#d9dbe6'); g.fillStyle = q; g.fillRect(0, 0, N, N); g.lineCap = 'round'; g.strokeStyle = '#8a7480'; g.lineWidth = 7; for (const x of [196, 316]) { g.beginPath(); g.arc(x, 282, 19, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } g.beginPath(); g.arc(256, 306, 10, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); g.fillStyle = 'rgba(232,150,140,.42)'; for (const x of [160, 352]) { g.beginPath(); g.ellipse(x, 322, 25, 16, 0, 0, TAU); g.fill(); } },
  daisy(g) {
    g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, N, N); g.save(); g.translate(256, 256);
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(((i + 0.5) / 8) * TAU); const q = g.createLinearGradient(-60, 0, 60, 0); q.addColorStop(0, 'rgba(190,140,112,0)'); q.addColorStop(0.5, 'rgba(190,140,112,.5)'); q.addColorStop(1, 'rgba(190,140,112,0)'); g.fillStyle = q; g.fillRect(-60, -256, 120, 200); g.restore(); }
    const q = g.createRadialGradient(-20, -24, 10, 0, 0, 100); q.addColorStop(0, '#f6da97'); q.addColorStop(0.8, '#e6b766'); q.addColorStop(1, '#c8934a'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 98, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(158,104,48,.45)'; g.lineWidth = 4; for (let k = -3; k <= 3; k++) { g.save(); g.beginPath(); g.arc(0, 0, 90, 0, TAU); g.clip(); g.rotate(0.78); g.beginPath(); g.moveTo(k * 28, -100); g.lineTo(k * 28, 100); g.moveTo(-100, k * 28); g.lineTo(100, k * 28); g.stroke(); g.restore(); }
    g.restore();
  },
  berry(g) {
    const q = g.createRadialGradient(200, 190, 40, 256, 270, 300); q.addColorStop(0, '#dd8079'); q.addColorStop(0.7, '#cb5f59'); q.addColorStop(1, '#a9474a'); g.fillStyle = q; g.fillRect(0, 0, N, N);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { g.save(); g.translate((i + (j % 2) * 0.5) * 76 + 14, j * 66 + 100); g.save(); g.translate(2, 3); seed(g, 13, 'rgba(110,34,36,.45)'); g.restore(); seed(g, 12); g.restore(); }
  },
  cheese(g) {
    const q = g.createLinearGradient(0, 0, N, N); q.addColorStop(0, '#f7d98e'); q.addColorStop(1, '#e5b45c'); g.fillStyle = q; g.fillRect(0, 0, N, N);
    for (const [x, y, a, b] of [[176, 318, 46, 40], [300, 262, 34, 30], [342, 372, 48, 40], [246, 402, 22, 18], [404, 292, 25, 24], [120, 398, 24, 20], [290, 168, 22, 20]]) { g.fillStyle = '#c98f42'; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); g.fillStyle = '#dba653'; g.beginPath(); g.ellipse(x + 2, y + b * 0.2, a * 0.9, b * 0.8, 0, 0, TAU); g.fill(); }
  },
};
const faces = {};
export function face(key) { if (!faces[key]) { const [c, g] = sheet(N); FACES[key](g); weave(g, N, N, 11, 1.1, 4); faces[key] = tex(c, false); } return faces[key]; }
// 画一张小图案贴在小东西上（积木）
export function decal(w, h, draw) { const [c, g] = sheet(w, h); draw(g, w, h); return tex(c, false); }
