// 托鼠用的小布兜：一条格子布从肚子底下兜过去，两头收到一只木圈上。四条腿、尾巴都露在外面。
// 布是贴着身体真实的外形算的（见 body.js 的 onSkin），身子弯、喘气、扭的时候布跟着走，不穿。
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { onSkin } from './body.js';
import { gingham } from './textures.js';
import { clamp, ease } from './util.js';

const { PI, sin, cos, abs, max, min } = Math;
const ROWS = 49, HEM = [0, 0, 0.05, 0.28, 0.5, 0.72, 0.95, 1, 1], COLS = HEM.length, CORD = 0.27; // HEM：两边各卷一道边，布才有厚度
let mats;
const skins = () => (mats ||= { cloth: new MeshStandardMaterial({ map: gingham('#f8ecd6', '#d98f74', [1, 1]), roughness: 0.96, side: DoubleSide }), wood: new MeshStandardMaterial({ color: 0xc08a52, roughness: 0.62 }), felt: new MeshStandardMaterial({ color: 0xb9654a, roughness: 1 }) });

export class Sling {
  constructor(pet) {
    const { body, scale: k } = pet, S = body.joints, m = skins(); this.k = k;
    // 前腿后面到大腿前面这一段
    this.z0 = S[body.hip.joint] + body.hip.z + body.hip.r * 1.15; this.z1 = S[body.shoulder.joint] + body.shoulder.z - body.shoulder.r * 1.25;
    this.group = new Group(); const g = new BufferGeometry(), uv = [], idx = [], n = ROWS * COLS;
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { uv.push((HEM[j] * (this.z1 - this.z0)) / 0.17, (i / (ROWS - 1)) * 14); if (i && j) { const a = (i - 1) * COLS + j - 1; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); } }
    g.setIndex(idx); this.pos = new Float32BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.pos); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(n * 3), 3));
    this.cloth = new Mesh(g, m.cloth); this.cloth.castShadow = this.cloth.receiveShadow = true; this.cloth.frustumCulled = false;
    this.ring = new Mesh(new TorusGeometry(0.1 * k + 0.012, 0.021 * k + 0.004, 10, 30), m.wood); this.ring.castShadow = true;
    this.knot = new Mesh(new SphereGeometry(0.052 * k, 14, 10), m.felt); this.knot.scale.y = 0.8;
    this.group.add(this.cloth, this.ring, this.knot); this.p = {}; this.q = {}; this.a = {}; this.b = {}; this.at = new Vector3();
  }
  // at：木圈在哪；w：布兜好了几成（0 还没有，1 兜好）。没兜好的时候布是从一边往另一边抽的，不会从身子里穿过去
  // 布绷直了从身子上哪儿离开：从木圈往这一截身子看过去，最靠边的那一点
  leave(rig, z, side, knot, j) {
    const q = this.q, m = onSkin(rig, z, 0, 0, this.a), n = onSkin(rig, z, PI, 0, this.b), cx = (m.x + n.x) / 2 - knot.x, cy = (m.y + n.y) / 2 - knot.y, cz = (m.z + n.z) / 2 - knot.z, cl = Math.hypot(cx, cy, cz) || 1; let best = 9, k = 0; const S = [];
    for (let i = 0; i <= 12; i++) { onSkin(rig, z, side * (0.25 + i * 0.13), 0.05, q); const x = q.x - knot.x, y = q.y - knot.y, d = q.z - knot.z, c = (x * cx + y * cy + d * cz) / (cl * (Math.hypot(x, y, d) || 1)); S.push(c); if (c < best) { best = c; k = i; } }
    const p = S[k - 1] ?? best, r = S[k + 1] ?? best, e = p + r - 2 * best > 1e-7 ? clamp((p - r) / (2 * (p + r - 2 * best)), -0.5, 0.5) : 0, a = 0.25 + (k + e) * 0.13, L = (this.lv ||= {}); return (L[j] = L[j] === undefined ? a : L[j] + (a - L[j]) * 0.5);
  }
  update(rig, at, w, yaw) {
    const k = this.k, P = this.pos.array, e = ease(clamp(w, 0, 1)), q = this.p, knot = this.at.set(at.x, at.y - 0.1 * k - 0.03, at.z);
    this.group.visible = e > 0.01; if (e <= 0.01) return;
    const from = HEM.map((h, j) => this.leave(rig, this.z0 + (this.z1 - this.z0) * h, 1, knot, j)), to = HEM.map((h, j) => this.leave(rig, this.z0 + (this.z1 - this.z0) * h, -1, knot, j + 20));
    for (let i = 0; i < ROWS; i++) {
      const s = 1 - e + (i / (ROWS - 1)) * e, up = s < CORD ? s / CORD : s > 1 - CORD ? (1 - s) / CORD : 1, g = clamp((s - CORD) / (1 - 2 * CORD), 0, 1);
      for (let j = 0; j < COLS; j++) {
        const h = HEM[j], tuck = j === 0 || j === COLS - 1, edge = abs(h - 0.5) * 2, z = this.z0 + (this.z1 - this.z0) * h, o = (i * COLS + j) * 3, a = from[j] + (2 * PI - to[j] - from[j]) * g;
        // 离开身子的一段：往木圈上收，中间打几道褶
        onSkin(rig, z, a, tuck ? 0.02 : 0.062 - 0.006 * edge + (edge > 0.8 ? 0.012 : 0), q);
        if (up < 1) { const t = up ** 0.92, pleat = 0.02 * k * sin(h * 19 + 1) * sin(up * PI) * (tuck ? 0.4 : 1), side = s < 0.5 ? -1 : 1; q.x = knot.x + (q.x - knot.x) * t + cos(yaw) * pleat * side; q.y = knot.y + (q.y - knot.y) * up; q.z = knot.z + (q.z - knot.z) * t - sin(yaw) * pleat * side; }
        P[o] = q.x; P[o + 1] = q.y; P[o + 2] = q.z;
      }
    }
    this.pos.needsUpdate = true; this.cloth.geometry.computeVertexNormals();
    const s = min(1, e * 1.6); this.ring.position.copy(at); this.ring.rotation.y = yaw + PI / 2; this.ring.scale.setScalar(s); this.knot.position.copy(knot); this.knot.scale.set(s, 0.8 * s, s);
  }
  dispose() { this.group.removeFromParent(); this.cloth.geometry.dispose(); this.ring.geometry.dispose(); this.knot.geometry.dispose(); }
}
// 木圈比脚底高多少
export const reachOf = (pet) => (max(...pet.body.sections.map((s) => s[3])) + 0.52) * pet.scale;
