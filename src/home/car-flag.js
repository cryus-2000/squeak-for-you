// 你点在桌上的那面小布旗：木头底座、一根细杆、一块缝了边的布，有一点点风。固定这么大，比开车的鼠矮
import { Group } from 'three';
import { Bits, ball, block, puff, rod, turn } from './bits.js';

const { sin, cos, min, max, exp } = Math, TALL = 1.02, W = 0.46;
export class Flag {
  constructor(scene) {
    const g = (this.root = new Group()), w = new Bits(), c = new Bits(); g.name = 'flag'; g.visible = false; g.rotation.order = 'YXZ'; scene.add(g);
    w.as('glaze', () => { w.add(turn('flagfoot', [[0, 0], [0.16, 0], [0.175, 0.02], [0.165, 0.055], [0.07, 0.075], [0.04, 0.1], [0, 0.1]], 26), '#c98a56'); w.add(rod(12), '#e8c79a', [0, TALL / 2, 0], [0, 0, 0], [0.021, TALL, 0.021], 0.05); w.add(ball(14, 10), '#d98a72', [0, TALL + 0.02, 0], [0, 0, 0], 0.043); });
    // 布：左边包着杆子，右边剪一个小豁口；白边和一颗小爱心
    const cut = (k, i) => puff(k, (s) => { s.moveTo(i, -0.17 + i); for (let q = 1; q <= 9; q++) s.lineTo(i + ((W - 2 * i) * q) / 9, -0.17 + i); s.lineTo(W - 0.11 - i, 0); s.lineTo(W - i, 0.17 - i); for (let q = 8; q >= 0; q--) s.lineTo(i + ((W - 2 * i) * q) / 9, 0.17 - i); s.closePath(); }, 0.006, 0.004, 1);
    c.add(cut('flag', 0), '#fbf0dd', [0, 0, 0], [0, 0, 0], 1, 0.04); c.add(cut('flag2', 0.026), '#d98a72', [0, 0, 0], [0, 0, 0], [1, 1, 1.9], 0.06);
    c.add(puff('flagheart', (s) => { s.moveTo(0, -1); s.bezierCurveTo(-1.5, 0.1, -0.8, 1.15, 0, 0.45); s.bezierCurveTo(0.8, 1.15, 1.5, 0.1, 0, -1); }, 0.1, 0.05, 8), '#fff6e6', [0.17, 0.005, 0], [0, 0, 0], [0.068, 0.068, 0.16], 0);
    for (const y of [-0.12, 0.12]) c.add(block(0.07, 0.045, 0.06, 0.012), '#fbf0dd', [0, y, 0], [0, 0, 0], 1, 0);
    g.add(...w.meshes()); this.cloth = c.meshes(); const f = (this.sway = new Group()); f.position.y = TALL - 0.2; f.add(...this.cloth); g.add(f); this.rest = this.cloth.map((m) => [m.geometry.attributes.position.array.slice(), m.geometry.attributes.normal.array.slice()]);
    g.traverse((o) => { o.moves = true; o.raycast = () => {}; }); this.show = 0; this.on = false; this.t = 0; this.lean = 0;
  }
  // 插在这儿；已经插着的，拔起来换过去
  plant(x, z, y, az) { this.at = { x, z }; this.y = y; this.az = az; this.on = true; this.show = 0; this.fall = 1; }
  lift() { this.on = false; }
  // push：谁挨着它了 [往哪边歪 x, z]
  update(dt, still, push) {
    const g = this.root; if (!this.at) return; if (this.on) { this.show = still ? 1 : min(1, this.show + dt / 0.42); } else this.show = still ? 0 : max(0, this.show - dt / 0.24); g.visible = this.show > 0; if (!g.visible) { this.at = null; return; }
    // 落下来，墩一下，晃两晃
    const t = this.show, drop = this.on ? (t < 0.5 ? 0.9 * (1 - (t / 0.5) ** 2) : 0) : 0.5 * (1 - t) ** 2, sq = this.on && t > 0.5 ? 0.12 * sin((t - 0.5) * 12.6) * (1 - t) * 2 : 0; g.position.set(this.at.x, this.y + drop, this.at.z); g.rotation.y = this.az + 0.25; g.scale.set((1 + sq * 0.5) * (this.on ? 1 : t), (1 - sq) * (this.on ? 1 : t), (1 + sq * 0.5) * (this.on ? 1 : t));
    const e = 1 - exp(-dt * 9), to = push ? 0.7 : 0; this.lean += (to - this.lean) * e; if (push) this.way = push; if (this.way && this.lean > 1e-3) { const c = cos(g.rotation.y), s = sin(g.rotation.y), [a, b] = this.way; g.rotation.x = (a * s + b * c) * this.lean; g.rotation.z = -(a * c - b * s) * this.lean; } else g.rotation.x = g.rotation.z = 0;
    if (still && this.stiff) return; this.stiff = still; this.t += dt; this.cloth.forEach((m, i) => { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, [p, n] = this.rest[i], a = P.array, b = N.array; for (let j = 0; j < a.length; j += 3) { const u = p[j] / W, w = 7 * u - this.t * 3.6, h = 0.05 * u; a[j + 2] = p[j + 2] + h * sin(w); const k = (0.05 * sin(w) + 7 * h * cos(w)) / W, l = 1 / Math.hypot(1, k); b[j] = (n[j] - k * n[j + 2]) * l; b[j + 2] = (n[j + 2] + k * n[j]) * l; } P.needsUpdate = N.needsUpdate = true; });
  }
  dispose() { this.root.traverse((o) => o.geometry?.dispose()); this.root.removeFromParent(); }
}
