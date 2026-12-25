// 房子旁边桌上的小木牌：写着接下来能加盖哪一层，凑齐一样就画上一个勾。点它看还差什么。
// 自己找地方站：不挡粮碗、坡道、储物架、纸箱，也不压在按钮底下；哪儿都站不开就不出来
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { box, cyl, fuse, materials } from './furniture.js';

const { min, max, abs, hypot, PI, sin } = Math, W = 1.72, H = 0.98, PW = 440, PH = 250, KAI = '"Kaiti SC","STKaiti","KaiTi",serif';

export class Post {
  constructor(home) {
    this.home = home; const M = materials(), g = (this.root = new Group()), wood = new Group(); g.add(wood); g.visible = false; home.scene.add(g);
    for (const s of [-1, 1]) { box(wood, 0.13, 1.5, 0.1, M.oak, s * 0.62, 0.75, -0.06); box(wood, 0.34, 0.09, 0.4, M.oak, s * 0.62, 0.045, -0.04); } box(wood, W, H, 0.09, M.pine, 0, 0.98, 0.03); box(wood, W + 0.12, 0.08, 0.16, M.oak, 0, 0.98 + H / 2 + 0.03, 0.03);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) cyl(wood, 0.026, 0.026, 0.03, M.oak, x * (W / 2 - 0.07), 0.98 + y * (H / 2 - 0.07), 0.085, [PI / 2, 0, 0], 10); fuse(wood);
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; this.pen = cv.getContext('2d'); this.map = new CanvasTexture(cv); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8;
    this.sheet = new Mesh(new PlaneGeometry(W - 0.22, H - 0.16), new MeshStandardMaterial({ map: this.map, roughness: 0.95 })); this.sheet.position.set(0, 0.98, 0.078); this.sheet.receiveShadow = true; g.add(this.sheet); this.key = this.where = ''; this.show = 0; this.at = null; this.look = 0; this.t = 0;
  }
  write(q) {
    const key = `${q.title}|${q.ready}|${q.conds.map((c) => +c.done).join('')}`; if (key === this.key) return; if (this.key) this.nod = 1; this.key = key; const g = this.pen;
    g.fillStyle = '#fbf1dc'; g.fillRect(0, 0, PW, PH); g.strokeStyle = '#dcbf90'; g.lineWidth = 5; g.strokeRect(11, 11, PW - 22, PH - 22); g.fillStyle = '#6b3d26'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 104px ${KAI}`; g.fillText(q.title, PW / 2, 92); g.lineCap = g.lineJoin = 'round';
    q.conds.forEach((c, i) => { const x = PW / 2 + (i - (q.conds.length - 1) / 2) * 92, y = 186; g.lineWidth = 6; g.strokeStyle = c.done ? '#7f9c62' : '#c79a62'; g.fillStyle = c.done ? '#90a872' : '#fffaf0'; g.beginPath(); g.arc(x, y, 28, 0, 7); g.fill(); g.stroke(); if (c.done) { g.strokeStyle = '#fffaf0'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 13, y + 1); g.lineTo(x - 3, y + 11); g.lineTo(x + 14, y - 11); g.stroke(); } });
    this.map.needsUpdate = true;
  }
  // 牌子在画面上占的方框
  frame(x, z, k, pad = 0) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const v = new Vector3(); for (const s of [-1, 1]) for (const y of [0, 1.56]) { const [X, Y] = this.home.screen(v.set(x + s * (W / 2) * k * Math.cos(this.a), y * k - 0.5, z - s * (W / 2) * k * sin(this.a))); a = min(a, X); c = max(c, X); b = min(b, Y); d = max(d, Y); } return [a - pad, b - pad, c + pad, d + pad]; }
  // 平常那个镜头下才找，凑近了、转开了不跟着跑。taken：按钮们占的方框 [左, 上, 右, 下]
  settle(taken) {
    const h = this.home, v = h.view, out = h.box?.out && h.box, key = [innerWidth, innerHeight, h.lvs, out ? out.x + ',' + out.z : '', taken.length, h.desk?.id, h.car?.key].join(); const c = h.camera.position.toArray().map((n) => n.toFixed(2)).join(), calm = c === this.seat; this.seat = c; // 镜头还在走就先等等
    if ((key === this.where && this.at) || !calm || v.zoom !== 1 || v.follow || h.editing || h.shot || h.dolly) return;
    if (h.pantry?.root && !h.pantry.key) return; this.where = key; this.a = h.facing(); this.at = null; const [w, d] = h.size, tower = h.lvs > 1, tall = innerWidth / innerHeight < 0.85, L = [];
    const front = h.mid + d / 2; if (tower) for (const z of h.type === 'wood' ? [7.9, 8.6, 9.3] : [5.9, 6.6, 7.3]) for (const k of [1, 0.84, 0.7]) for (const x of [-1, 0.5, -2.5, 2, -4, 3.5, 5]) L.push([x, z, k]); else for (const k of [1, 0.84, 0.7]) { if (tall) for (const q of [1.5, 0, 2.6, -1.2, 3.4]) L.push([w / 2 + 0.95, h.mid + q, k]); for (const q of [-1.4, 0, 1.4, 2.8, -2.8]) L.push([q, front + 0.95, k]); } // 竖着的手机上右边窄，站不下就站到前面来
    for (const bare of [true, false]) if (!this.at) for (const [x, z, k] of L) { // 先不碰桌上那几样；实在没地方，它们让一让
      if (h.car?.keep(x, z, 0.95 * k)) continue; if (bare && h.desk?.items?.some((q) => h.desk.over(q, x, z, 0.95 * k))) continue; if (h.pantry?.near(x, z, 1.05 * k) || (out && hypot(out.x - x, out.z - z) < 2.6) || (h.box && !out && abs(h.box.x - x) < 1.4 && front - h.box.z < 1.6)) continue; const [a, b, c, e] = this.frame(x, z, k, 6); if (a < 4 || c > innerWidth - 4 || b < 4 || e > innerHeight - 4 || taken.some((q) => a < q[2] && c > q[0] && b < q[3] && e > q[1])) continue; this.at = [x, z, k]; break; }
    if (this.at) { const [x, z, k] = this.at; this.root.position.set(x, -0.5, z); this.root.rotation.y = this.a; this.k = k; }
  }
  // want：该不该在；taken() 现问按钮们在哪儿
  step(dt, want, taken) {
    if ((this.look -= dt) < 0) { this.look = 0.5; if (want) { this.write(want); this.settle(taken()); } this.home.sign = want ? this.at : null; } this.t += dt;
    const h = this.home, on = !!want && !!this.at && !h.editing && !h.view.follow && !h.filming, goal = on ? 1 : 0; this.show = h.still ? goal : this.show + max(-dt * 4, min(dt * 4, goal - this.show)); this.root.visible = this.show > 0.01; if (!this.root.visible) return;
    this.nod = max(0, (this.nod || 0) - dt * 1.4); this.root.scale.setScalar(this.k * this.show * this.show * (3 - 2 * this.show)); this.root.rotation.z = h.still ? 0 : 0.05 * sin(this.nod * PI * 4) * this.nod;
  }
  hit(x, y) { if (this.show < 0.9 || !this.at) return false; const [a, b, c, d] = this.frame(...this.at, 6); return x > a && x < c && y > b && y < d; }
  dispose() { this.map.dispose(); this.root.removeFromParent(); }
}
