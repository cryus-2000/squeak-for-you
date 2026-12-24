// 花布小样：一小块能四方连续的花纹，界面的色卡和（还没有正式模型时的）家具都用它。只用画布，不碰 three
// tile(sw, pat, size) → canvas；swatchUrl(sw, pat) → dataURL。加花纹：往 PATS 里加一个 (g, n, [a, b, c]) => void，在 n×n 里画，边上要接得住
const { PI, sin, cos } = Math, TAU = PI * 2;
const dot = (g, x, y, r, c, q = 1, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * q, a, 0, TAU); g.fill(); };
// 错开放两个，四角接得上
const pair = (n, f) => { f(n * 0.25, n * 0.27, 0); f(n * 0.75, n * 0.77, 1); };
const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
let seed = 7; const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

export const PATS = {
  plain() {}, none() {},
  gingham(g, n, [, b]) { g.fillStyle = b; g.globalAlpha = 0.5; const h = n / 2; for (let i = 0; i < 2; i++) { g.fillRect(i * h, 0, h / 2, n); g.fillRect(0, i * h, n, h / 2); } g.globalAlpha = 1; },
  stripe(g, n, [, b]) { g.fillStyle = b; g.globalAlpha = 0.72; for (let i = 0; i < 3; i++) g.fillRect((i * n) / 3 + n * 0.05, 0, n * 0.11, n); g.globalAlpha = 0.45; for (let i = 0; i < 3; i++) g.fillRect((i * n) / 3 + n * 0.23, 0, n * 0.025, n); g.globalAlpha = 1; },
  dot(g, n, [, b]) { for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.75], [0, 0.75], [1, 0.75]]) dot(g, x * n, y * n, n * 0.075, b); },
  daisy(g, n, [, b, c = '#d9a94f']) { pair(n, (x, y, i) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + i * 0.3; dot(g, x + cos(a) * n * 0.095, y + sin(a) * n * 0.095, n * 0.062, b, 0.52, a); } dot(g, x, y, n * 0.045, c); }); g.globalAlpha = 0.6; for (const [x, y] of [[0.75, 0.22], [0.25, 0.75]]) { dot(g, x * n, y * n, n * 0.02, b); dot(g, (x + 0.06) * n, (y + 0.05) * n, n * 0.014, b); } g.globalAlpha = 1; },
  seed(g, n, [, b]) { for (const [x, y, a] of [[0.2, 0.2, 0.5], [0.7, 0.12, -0.4], [0.45, 0.5, 0.1], [0.92, 0.55, 0.7], [0.15, 0.78, -0.5], [0.68, 0.84, 0.3]]) { g.save(); g.translate(x * n, y * n); g.rotate(a); g.fillStyle = b; g.beginPath(); g.moveTo(0, -n * 0.055); g.quadraticCurveTo(n * 0.045, n * 0.02, 0, n * 0.045); g.quadraticCurveTo(-n * 0.045, n * 0.02, 0, -n * 0.055); g.fill(); g.restore(); } },
  berry(g, n, [, b, c = '#8fa577']) { pair(n, (x, y, i) => { g.save(); g.translate(x, y); g.rotate(i ? 0.35 : -0.25); g.fillStyle = b; g.beginPath(); g.moveTo(0, n * 0.14); g.bezierCurveTo(-n * 0.17, n * 0.03, -n * 0.13, -n * 0.1, 0, -n * 0.07); g.bezierCurveTo(n * 0.13, -n * 0.1, n * 0.17, n * 0.03, 0, n * 0.14); g.fill(); for (const [p, q] of [[-0.045, -0.015], [0.045, -0.015], [0, 0.04]]) dot(g, p * n, q * n, n * 0.011, '#fff3dc', 1.4); for (const a of [-0.9, 0, 0.9]) { g.save(); g.translate(0, -n * 0.075); g.rotate(a); dot(g, 0, -n * 0.022, n * 0.02, c, 1.9); g.restore(); } g.restore(); }); },
  paw(g, n, [, b]) { pair(n, (x, y, i) => { g.save(); g.translate(x, y); g.rotate(i ? 0.4 : -0.3); dot(g, 0, n * 0.035, n * 0.07, b, 0.82); for (const [p, q] of [[-0.085, -0.03], [-0.032, -0.08], [0.032, -0.08], [0.085, -0.03]]) dot(g, p * n, q * n, n * 0.027, b, 1.25); g.restore(); }); },
  cloud(g, n, [, b]) { pair(n, (x, y) => { for (const [p, q, r] of [[-0.09, 0.02, 0.055], [-0.02, -0.02, 0.08], [0.07, 0.01, 0.06]]) dot(g, x + p * n, y + q * n, r * n, b); g.fillStyle = b; g.fillRect(x - n * 0.1, y + n * 0.01, n * 0.18, n * 0.062); }); },
  wood(g, n, [, b]) { g.globalAlpha = 0.28; for (let k = 0; k < 4; k++) { const y0 = (k * n) / 4; line(g, b, n * 0.018, [0, y0], [n, y0]); for (let i = 1; i < 4; i++) { g.globalAlpha = 0.13; const p = []; for (let x = 0; x <= 12; x++) p.push([(x / 12) * n, y0 + (i * n) / 16 + sin((x / 12) * TAU + k * 2) * n * 0.012]); line(g, b, n * 0.012, ...p); } g.globalAlpha = 0.28; } g.globalAlpha = 1; },
  birch(g, n, [, b]) { seed = 11; for (let i = 0; i < 16; i++) { const x = rnd() * n, y = ((i + 0.5) / 16) * n, l = (0.06 + rnd() * 0.16) * n; g.globalAlpha = 0.35 + rnd() * 0.5; for (const o of [0, -n]) line(g, b, n * (0.012 + rnd() * 0.02), [x + o, y], [x + o + l, y + n * 0.006]); } g.globalAlpha = 1; },
  shingle(g, n, [a, b]) { for (let r = 0; r < 4; r++) for (let k = -1; k < 4; k++) { const w = n / 3, x = (k + (r % 2) / 2) * w, y = (r * n) / 4; g.save(); g.beginPath(); g.rect(x, y, w, n / 4 + 1); g.clip(); g.fillStyle = (r * 2 + k + 4) % 3 ? '#ffffff14' : '#00000010'; g.fillRect(x, y, w, n / 4); g.restore(); g.globalAlpha = 0.5; line(g, b, n * 0.016, [x, y], [x, y + n * 0.2]); g.globalAlpha = 0.6; g.strokeStyle = b; g.lineWidth = n * 0.02; g.beginPath(); g.moveTo(x, y + n * 0.2); g.quadraticCurveTo(x + w / 2, y + n * 0.29, x + w, y + n * 0.2); g.stroke(); g.globalAlpha = 1; } },
  straw(g, n, [, b]) { for (let i = 0; i < 26; i++) { const x = ((i + 0.5) / 26) * n; g.globalAlpha = i % 3 ? 0.3 : 0.55; line(g, i % 4 ? b : '#fff3cf', n * 0.014, [x, 0], [x, n]); } g.globalAlpha = 0.6; line(g, b, n * 0.03, [0, n * 0.5], [n, n * 0.5]); g.globalAlpha = 1; },
  flake(g, n, [, b]) { pair(n, (x, y, i) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + i * 0.3, r = n * 0.15, at = (q, w) => [x + cos(a + w) * r * q, y + sin(a + w) * r * q]; line(g, b, n * 0.022, [x, y], at(1, 0)); line(g, b, n * 0.018, at(1, 0.38), at(0.62, 0), at(1, -0.38)); } }); },
  star(g, n, [, b]) { pair(n, (x, y, i) => { g.fillStyle = b; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + i * 0.4, r = n * (k % 2 ? 0.055 : 0.115); g.lineTo(x + cos(a) * r, y + sin(a) * r); } g.fill(); }); dot(g, n * 0.75, n * 0.25, n * 0.018, b); dot(g, n * 0.27, n * 0.74, n * 0.018, b); },
  leaf(g, n, [, b]) { pair(n, (x, y, i) => { g.save(); g.translate(x, y); g.rotate(i ? 0.7 : -0.5); g.fillStyle = b; g.beginPath(); g.moveTo(0, -n * 0.15); g.quadraticCurveTo(n * 0.13, -n * 0.02, 0, n * 0.12); g.quadraticCurveTo(-n * 0.13, -n * 0.02, 0, -n * 0.15); g.fill(); line(g, b, n * 0.02, [0, n * 0.1], [0, n * 0.18]); g.globalAlpha = 0.5; line(g, '#fff3d6', n * 0.014, [0, -n * 0.1], [0, n * 0.1]); g.globalAlpha = 1; g.restore(); }); },
  // 下面几样只当色卡用
  flags(g, n, sw) { line(g, '#a5784c', n * 0.02, [0, n * 0.3], [n, n * 0.3]); for (let i = 0; i < 3; i++) { const x = (i / 3) * n, w = n / 3; g.fillStyle = sw[i % sw.length]; g.beginPath(); g.moveTo(x + w * 0.1, n * 0.3); g.lineTo(x + w * 0.9, n * 0.3); g.lineTo(x + w * 0.5, n * 0.72); g.fill(); } },
  bulb(g, n, [, b]) { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.5); q.addColorStop(0, '#fffdf2'); q.addColorStop(0.3, b); q.addColorStop(1, b + '00'); g.fillStyle = q; g.fillRect(0, 0, n, n); },
  sun(g, n, [, b]) { dot(g, n / 2, n / 2, n * 0.17, b); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(g, b, n * 0.045, [n / 2 + cos(a) * n * 0.25, n / 2 + sin(a) * n * 0.25], [n / 2 + cos(a) * n * 0.33, n / 2 + sin(a) * n * 0.33]); } },
};
const WOVEN = ['plain', 'gingham', 'stripe', 'dot', 'daisy', 'seed', 'berry', 'paw', 'cloud', 'flake', 'star'];
const FLAGS = '#f6ead2'; // 挂旗的底是墙
export function tile(sw, pat = 'plain', size = 128) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size;
  g.fillStyle = pat === 'flags' ? FLAGS : sw[0]; g.fillRect(0, 0, size, size); (PATS[pat] || PATS.plain)(g, size, sw);
  if (WOVEN.includes(pat)) { g.globalAlpha = 0.07; g.fillStyle = '#4b2a18'; for (let i = 0; i < size; i += 4) { g.fillRect(i, 0, 1, size); g.fillRect(0, i, size, 1); } g.globalAlpha = 1; }
  return c;
}
const urls = new Map();
export function swatchUrl(sw, pat) { const k = sw.join() + pat; if (!urls.has(k)) urls.set(k, tile(sw, pat, 96).toDataURL()); return urls.get(k); }
