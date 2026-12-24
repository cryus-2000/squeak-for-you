// 小脚印：一只一枚，软陶按的爪印，系着它毛色的带子，一串挂在木架底下。第二步绕一圈麻绳，第三步压几朵干花。
// 跟着木架走（keeps.js）：架子换了墙、换了层，它也过去。全部并成一个网格、一张贴图，角上几个小方块留着涂边和带子的颜色
import { BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PETS } from '../pets.js';

const { PI, sin, cos, max, floor } = Math, ACROSS = 5, DOWN = 3, TILE = 192;
const DRIED = [['#d9a0a0', '#8f7a45'], ['#e6c56e', '#a8703a'], ['#b7a3c9', '#8a7440']];

// 平面的样子：窝里贴在圆片上，单子里就画在小图上。cx cy 圆心，r 半径
export function paint(g, cx, cy, r, i, stage) {
  const p = PETS[i], small = !!p?.hamster; g.save(); g.translate(cx, cy); g.scale(r, r);
  const clay = g.createRadialGradient(-0.25, -0.35, 0.1, 0, 0, 1); clay.addColorStop(0, '#fbf0de'); clay.addColorStop(0.72, '#efdcc1'); clay.addColorStop(1, '#d9bf9c'); g.fillStyle = clay; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
  // 前爪：四个趾头张开，掌心几粒小肉垫
  const k = small ? 0.78 : 1, bits = [[-0.4, -0.14, 0.1, 0.19, -0.75], [-0.16, -0.42, 0.1, 0.22, -0.22], [0.16, -0.42, 0.1, 0.22, 0.22], [0.4, -0.14, 0.1, 0.19, 0.75], [-0.17, 0.07, 0.13, 0.11, -0.3], [0.17, 0.07, 0.13, 0.11, 0.3], [0, -0.05, 0.11, 0.1, 0], [-0.15, 0.32, 0.13, 0.15, 0.2], [0.15, 0.32, 0.13, 0.15, -0.2]];
  const print = (dx, dy, c, grow) => { g.fillStyle = c; for (const [x, y, a, b, t] of bits) { g.save(); g.translate((x * k) + dx, (y + 0.05) * k + dy); g.rotate(t); g.beginPath(); g.ellipse(0, 0, a * k * grow, b * k * grow, 0, 0, 7); g.fill(); g.restore(); } };
  print(0.028, 0.034, '#fff8ea', 1.1); print(-0.02, -0.024, '#b8976f', 1.06); print(0.008, 0.01, '#d3b68f', 0.94); // 压进去的：左上暗、右下亮
  if (stage > 2) for (const [n, a, s] of [[0, 2.5, 1], [1, 3.0, 0.8], [2, 2.02, 0.85], [2, 0.62, 0.7], [0, 0.25, 0.62]]) {
    g.save(); g.translate(cos(a) * 0.72, sin(a) * 0.72); g.scale(s, s); g.rotate(a); g.fillStyle = '#8c9668'; for (const t of [-0.8, 0.9]) { g.beginPath(); g.ellipse(cos(t) * 0.2, sin(t) * 0.2, 0.13, 0.05, t, 0, 7); g.fill(); }
    for (let q = 0; q < 5; q++) { const t = (q / 5) * PI * 2; g.fillStyle = DRIED[n][0]; g.beginPath(); g.ellipse(cos(t) * 0.09, sin(t) * 0.09, 0.085, 0.06, t, 0, 7); g.fill(); } g.fillStyle = DRIED[n][1]; g.beginPath(); g.arc(0, 0, 0.045, 0, 7); g.fill(); g.restore();
  }
  if (stage > 1) { g.lineWidth = 0.13; g.strokeStyle = '#b98f58'; g.beginPath(); g.arc(0, 0, 0.94, 0, 7); g.stroke(); g.lineWidth = 0.04; g.strokeStyle = '#e8cd9c'; for (let q = 0; q < 34; q++) { const t = (q / 34) * PI * 2; g.beginPath(); g.moveTo(cos(t) * 0.89, sin(t) * 0.89); g.lineTo(cos(t + 0.1) * 0.99, sin(t + 0.1) * 0.99); g.stroke(); } }
  g.restore();
}
const SWATCH = { clay: '#dcc4a2', rope: '#c09660' };
const at = (n, u, v) => [((n % ACROSS) + u) / ACROSS, 1 - (floor(n / ACROSS) + v) / DOWN]; // 第 n 格里的一点 → 贴图坐标，v 从上往下
function dye(q, n, corner) { const [u, v] = at(n, corner === 'ribbon' ? 0.95 : 0.05, corner === 'rope' ? 0.95 : 0.05), a = q.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u, v); return q.index ? q.toNonIndexed() : q; }

export class Prints {
  constructor(home) {
    this.home = home; const cv = document.createElement('canvas'); cv.width = ACROSS * TILE; cv.height = DOWN * TILE; this.pen = cv.getContext('2d'); this.map = new CanvasTexture(cv); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8;
    this.mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: this.map, roughness: 0.92 })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; home.keeps.root.add(this.mesh); this.key = ''; this.pop = 0;
  }
  // 挂在架子的哪儿：平常是架子底下错开的一串；阶梯样的架子，右边底下空着的那块墙；架子贴着桌面的（露营车的院墙），挂在架子右边那段木板上
  get low() { return (this.home.keeps.at?.[1] ?? 9) < 0; }
  spot(n) { return this.low ? [2.62 + 0.27 * n, n % 2 ? 0.22 : 0.46, 0.15, 0.06] : this.home.keeps.stepped ? [2.42 + 0.34 * (n % 5), 0.7 - 0.31 * floor(n / 5), 0.13, 0.055] : [-1.86 + 0.265 * n, n % 2 ? -0.52 : -0.26, 0.165, 0.16]; }
  set(list) {
    const L = list.filter((q) => q.stage).slice(0, ACROSS * DOWN), key = `${+!!this.home.keeps.stepped}${+this.low}|` + L.map((q) => `${q.i}.${q.stage}`).join(); if (key === this.key) return; if (this.key && L.length) this.pop = 1; this.key = key; this.mesh.visible = L.length > 0; if (!L.length) return;
    const g = this.pen, parts = [];
    L.forEach((q, n) => {
      const x0 = (n % ACROSS) * TILE, y0 = floor(n / ACROSS) * TILE, c = TILE * 0.12; g.fillStyle = SWATCH.clay; g.fillRect(x0, y0, TILE, TILE); g.fillStyle = PETS[q.i].coat; g.fillRect(x0 + TILE - c, y0, c, c); g.fillStyle = SWATCH.rope; g.fillRect(x0, y0 + TILE - c, c, c); paint(g, x0 + TILE / 2, y0 + TILE / 2, TILE * 0.46, q.i, q.stage);
      const [x, y, r, up] = this.spot(n), put = (o) => parts.push(o.translate(x, y, 0.05)), tilt = (n % 3 - 1) * 0.06;
      const face = new CircleGeometry(r, 32), a = face.attributes.uv; for (let i = 0; i < a.count; i++) { const [u, v] = at(n, 0.5 + (a.getX(i) - 0.5) * 0.92, 0.5 - (a.getY(i) - 0.5) * 0.92); a.setXY(i, u, v); } put(face.toNonIndexed().rotateZ(tilt).translate(0, 0, 0.0285));
      put(dye(new CylinderGeometry(r, r, 0.056, 32, 1).rotateX(PI / 2), n, 'clay')); if (q.stage > 1) put(dye(new TorusGeometry(r * 0.995, 0.017, 6, 36), n, 'rope'));
      const top = -y - 0.03 - r, long = this.home.keeps.stepped || this.low ? up : max(0.03, top); // 带子一直系到架子底板上
      put(dye(new CylinderGeometry(0.011, 0.011, long, 6).translate(0, r + long / 2, 0), n, 'ribbon')); for (const s of [-1, 1]) put(dye(new TorusGeometry(0.026, 0.009, 5, 12).scale(1.25, 0.8, 1).rotateZ(s * 0.5).translate(s * 0.03, r + 0.008, 0.026), n, 'ribbon')); // 打一个小结
    });
    this.map.needsUpdate = true; this.mesh.geometry.dispose(); const m = mergeGeometries(parts); for (const q of parts) q.dispose(); this.mesh.geometry = m;
  }
  step(dt) { if (this.pop > 0) { this.pop = max(0, this.pop - dt * 1.6); this.mesh.rotation.z = this.home.still ? 0 : 0.05 * sin(this.pop * PI * 3) * this.pop; } }
  dispose() { this.map.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}
