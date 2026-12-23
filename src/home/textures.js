// 全部贴图在画布上现画，不额外加载文件
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

let seed = 5;
export const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
export const reseed = (n) => { seed = n >>> 0; };

export function canvas(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}

export function wood(base, line, repeat = [1, 1], planks = 1) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let p = 0; p < planks; p++) {
      const y0 = (p * h) / planks, ph = h / planks;
      g.save(); g.beginPath(); g.rect(0, y0, w, ph); g.clip();
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,240,215' : '90,50,20'},${0.03 + rnd() * 0.07})`; g.fillRect(0, y0, w, ph);
      const phase = rnd() * 9;
      for (let i = 0; i < 70 / Math.sqrt(planks); i++) {
        const y = y0 + rnd() * ph;
        g.strokeStyle = line; g.globalAlpha = 0.05 + rnd() * 0.16; g.lineWidth = 0.6 + rnd() * 2.2;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 + phase) * 5 + Math.sin((x / w) * Math.PI * 4 + y * 0.05) * 3);
        g.stroke();
      }
      g.globalAlpha = 1;
      if (planks > 1) { g.fillStyle = 'rgba(70,35,12,.42)'; g.fillRect(0, y0, w, 2.5); g.fillStyle = 'rgba(255,240,215,.25)'; g.fillRect(0, y0 + 2.5, w, 1.5); }
      g.restore();
    }
  }, repeat);
}

// 木屑/纸屑垫料
export function bedding(repeat, tones = ['#f4e3c1', '#ead2a5', '#fbf0d9', '#dcbf8d', '#f0dab2']) {
  return canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d5b888'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * w, y = rnd() * h, l = 9 + rnd() * 24, t = 3 + rnd() * 6, a = rnd() * 6.3;
      for (const ox of [0, x > w - 40 ? -w : x < 40 ? w : null]) for (const oy of [0, y > h - 40 ? -h : y < 40 ? h : null]) {
        if (ox === null || oy === null) continue;
        g.save(); g.translate(x + ox, y + oy); g.rotate(a);
        g.fillStyle = 'rgba(110,70,30,.28)'; g.beginPath(); g.ellipse(1.5, 2.5, l / 2, t / 2, 0, 0, 7); g.fill();
        g.fillStyle = tones[i % tones.length]; g.beginPath(); g.ellipse(0, 0, l / 2, t / 2, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(160,110,60,.25)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-l * 0.4, 0); g.lineTo(l * 0.4, 0); g.stroke();
        g.restore();
      }
    }
  }, repeat);
}

// 绒布：短短一层绒，摸过的地方深浅不一，没有线圈
export function plush(base, repeat = [2, 2]) {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const wrap = (x, y, r, f) => { for (const ox of [0, x > w - r ? -w : x < r ? w : null]) for (const oy of [0, y > h - r ? -h : y < r ? h : null]) if (ox !== null && oy !== null) f(x + ox, y + oy); };
    for (let i = 0; i < 46; i++) { const r = 34 + rnd() * 60, c = i % 2 ? '255,248,238' : '150,92,70'; wrap(rnd() * w, rnd() * h, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},.10)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
    g.lineWidth = 1.1; for (let i = 0; i < 15000; i++) { const x = rnd() * w, y = rnd() * h, a = 0.9 + rnd() * 1.3, l = 2 + rnd() * 3.5; g.strokeStyle = i % 5 < 2 ? 'rgba(130,78,58,.2)' : 'rgba(255,251,244,.34)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }, repeat);
}

// 绒尖：一粒一粒，中间实边上虚。配合 alphaTest 用
export function tips(color = '243,208,192') {
  return canvas(256, 256, (g, w) => {
    g.fillStyle = `rgba(${color},.02)`; g.fillRect(0, 0, w, w);
    for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) { const x = ((i + rnd() * 0.9) / 30) * w, y = ((j + rnd() * 0.9) / 30) * w, r = 5 + rnd() * 2.5; for (const ox of [0, x > w - r ? -w : x < r ? w : null]) for (const oy of [0, y > w - r ? -w : y < r ? w : null]) { if (ox === null || oy === null) continue; const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${color},1)`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
  });
}

export function grains(base, spots, repeat = [1, 1]) {
  return canvas(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.25 + rnd() * 0.5; g.fillStyle = spots[i % spots.length]; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 2.4); }
  }, repeat);
}

export function gingham(a, b, repeat = [4, 4]) {
  return canvas(128, 128, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    g.fillStyle = b; g.globalAlpha = 0.45; g.fillRect(0, 0, 64, 128); g.fillRect(0, 0, 128, 64);
    g.globalAlpha = 0.09; g.fillStyle = '#4b2a18';
    for (let i = 0; i < 128; i += 4) { g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); }
  }, repeat);
}

export function cork(repeat = [2, 1]) {
  return canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#7a5637'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = rnd() * w, y = rnd() * h, l = 20 + rnd() * 90;
      g.globalAlpha = 0.2 + rnd() * 0.35; g.strokeStyle = ['#4a311e', '#a27a52', '#5f4229', '#8d6844'][i % 4]; g.lineWidth = 1.5 + rnd() * 6;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + rnd() * 9 - 4, x + l * 0.6, y + rnd() * 9 - 4, x + l, y + rnd() * 6 - 3); g.stroke();
    }
  }, repeat);
}
