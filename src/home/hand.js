// 伸进窝里的那只手：掌心朝上，平放在垫料上。用光滑并集的距离场捏出来，再取面。
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry } from 'three';
import { samples } from './body.js';
import { clamp } from './util.js';

const { hypot, sin, cos, min, max, abs, atan2, PI, exp } = Math;
// [x,y,z, 半径] 一串；-z 是指尖。右手，掌心朝上，拇指在 +x
const CHAINS = [
  [[0.28, 0.17, 0.42, 0.17], [0.3, 0.17, -0.32, 0.135], [0.35, 0.16, -0.68, 0.108], [0.375, 0.17, -0.95, 0.098], [0.385, 0.215, -1.16, 0.084]],
  [[0.1, 0.16, 0.45, 0.17], [0.1, 0.155, -0.38, 0.14], [0.115, 0.145, -0.78, 0.112], [0.12, 0.155, -1.08, 0.1], [0.12, 0.205, -1.31, 0.086]],
  [[-0.08, 0.16, 0.45, 0.17], [-0.105, 0.155, -0.34, 0.135], [-0.13, 0.15, -0.72, 0.106], [-0.145, 0.165, -1.0, 0.096], [-0.15, 0.22, -1.21, 0.082]],
  [[-0.24, 0.17, 0.42, 0.165], [-0.3, 0.165, -0.24, 0.125], [-0.37, 0.165, -0.54, 0.092], [-0.405, 0.185, -0.75, 0.084], [-0.425, 0.235, -0.92, 0.072]],
  [[0.2, 0.19, 0.4, 0.19], [0.42, 0.22, 0.08, 0.175], [0.62, 0.24, -0.2, 0.118], [0.72, 0.285, -0.44, 0.098]],
  [[0, 0.17, 0.4, 0.2], [0, 0.19, 0.75, 0.225], [0, 0.2, 1.05, 0.235]],
];
const cap = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t, p[2] - a[2] - dz * t) - a[3] - (b[3] - a[3]) * t; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export function field(x, y, z) {
  const p = [x, y, z]; let d = 9;
  CHAINS.forEach((c, n) => { let q = 9; for (let i = 0; i < c.length - 1; i++) q = min(q, cap(p, c[i], c[i + 1])); d = smin(d, q, n > 3 ? 0.13 : z < -0.36 ? 0.035 : 0.035 + 0.1 * min(1, (z + 0.36) / 0.3)); });
  d += 0.055 * exp(-(((x - 0.02) / 0.2) ** 2) - ((z - 0.02) / 0.24) ** 2) * (y > 0.17 ? 1 : 0); // 掌心微微凹下去
  return max(d, 0.02 - y);
}
function nets() { // surface nets
  const h = 0.036, x0 = -0.62, y0 = -0.06, z0 = -1.46, nx = 41, ny = 17, nz = 70, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = field(x0 + i * h, y0 + j * h, z0 + k * h);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = Array.from({ length: 8 }, (_, c) => F[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]); if (v.every((q) => q > 0) || v.every((q) => q <= 0)) continue;
    let n = 0, sx = 0, sy = 0, sz = 0; for (const [a, b] of E) if (v[a] > 0 !== v[b] > 0) { const t = v[a] / (v[a] - v[b]); n++; sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; }
    id[at(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[at(i, j, k)] > 0;
    if (f !== F[at(i + 1, j, k)] > 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], f);
    if (f !== F[at(i, j + 1, k)] > 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], !f);
    if (f !== F[at(i, j, k + 1)] > 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], f);
  }
  const nor = [], col = [], e = 0.012;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = hypot(...g) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l);
    // 指尖、掌根偏粉；指节和掌心有几道浅浅的纹
    let pink = 0, line = 0; CHAINS.forEach((c, n) => { if (n > 4) return; const t = c[c.length - 1]; pink = max(pink, exp(-((x - t[0]) ** 2 + (z - t[2]) ** 2) / 0.022)); for (let q = 1; q < c.length - 1; q++) { const o = c[q]; if (abs(x - o[0]) < 0.13) line = max(line, exp(-(((z - o[2] - 0.02 * sin(x * 30)) / 0.012) ** 2)) * (q > 1 || n === 4 ? 1 : 0.6)); } });
    const up = max(0, nor[i + 1]); line = max(line, 0.9 * exp(-(((z + 0.1 - 0.35 * x * x - 0.1 * x) / 0.013) ** 2)) * (abs(x) < 0.33 ? 1 : 0), 0.8 * exp(-(((x - 0.2 + 0.5 * (z - 0.1) ** 2) / 0.014) ** 2)) * (z > -0.15 && z < 0.4 ? 1 : 0)) * up; pink = min(1, pink * 0.8 + 0.35 * exp(-((x - 0.42) ** 2 + (z - 0.12) ** 2) / 0.04) * up);
    col.push(1 - 0.12 * line, 1 - 0.1 * pink - 0.26 * line, 1 - 0.1 * pink - 0.3 * line);
  }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); return g;
}

export class Hand {
  constructor(home) {
    this.home = home; this.on = false; this.x = 0; this.z = 0; this.y = 5; this.yaw = 0; this.goal = { x: 0, z: 0 }; this.group = new Group(); this.group.visible = false; this.lift = 0; this.rider = null; this.refused = null; this.seats = [null, null, null]; this.t = 0;
    home.scene.add(this.group); this.list = [];
  }
  build() {
    this.group.add(new Mesh(nets(), new MeshPhysicalMaterial({ color: 0xf1c3a8, vertexColors: true, roughness: 0.58, sheen: 0.35, sheenRoughness: 0.6, sheenColor: 0xff9f86 })));
    const arm = (this.arm = new Group()); arm.position.set(0, 0.2, 0.86); this.group.add(arm);
    const knit = new MeshStandardMaterial({ color: 0xe9d9bf, roughness: 1 }), rib = new MeshStandardMaterial({ color: 0xdcc8a8, roughness: 1 });
    const sleeve = new Mesh(new CylinderGeometry(0.74, 0.36, 24, 36, 1, true), knit); sleeve.rotation.x = PI / 2; sleeve.position.z = 12.22; arm.add(sleeve);
    for (let i = 0; i < 5; i++) { const t = new Mesh(new TorusGeometry(0.305 + 0.008 * i, 0.058, 10, 36), i % 2 ? rib : knit); t.position.z = 0.03 + i * 0.075; arm.add(t); }
    for (const m of [this.group.children[0], ...arm.children]) { m.castShadow = m.receiveShadow = true; }
  }
  get ready() { return this.on && this.y < 0.04 && !this.moving; }
  get solid() { return this.group.visible && this.y < 0.75; }
  world(x, z, out = {}) { const c = cos(this.yaw), s = sin(this.yaw), k = this.k; out.x = this.x + (x * c + z * s) * k; out.z = this.z + (-x * s + z * c) * k; return out; }
  get k() { return this.home.unit < 0.8 ? 0.85 : 1; }
  circles() {
    if (!this.solid) return [];
    for (const [i, x, z, r] of [[0, 0.1, 0.45, 0.42], [1, 0.08, -0.1, 0.5], [2, 0.02, -0.62, 0.45], [3, 0.05, -1.0, 0.34], [4, 0, 1.0, 0.36]]) { const q = this.world(x, z, (this.list[i] ||= {})); q.r = r * this.k; }
    return this.list;
  }
  // 某处手面有多高（局部坐标），量不到就是地面
  top(x, z) { for (let y = 0.5; y > 0.03; y -= 0.012) if (field(x, y, z) < 0) return y; return 0; }
  floor(X, Z) { const c = cos(this.yaw), s = sin(this.yaw), k = this.k, dx = (X - this.x) / k, dz = (Z - this.z) / k; const y = this.top(dx * c - dz * s, dx * s + dz * c); return y ? y * k + this.y : 0; }
  depthOf(p) { // 身体陷进手里多深（测试用）
    if (!this.group.visible) return 0; const S = samples(p.rig), c = cos(this.yaw), s = sin(this.yaw), k = this.k; let m = 0;
    for (let i = 0; i < S.length; i += 3) { const dx = (S[i] - this.x) / k, dz = (S[i + 2] - this.z) / k; m = max(m, -field(dx * c - dz * s, (S[i + 1] - this.y) / k, dx * s + dz * c) * k); } return m;
  }
  offer(on, x, z) {
    if (on && !this.group.children.length) this.build();
    if (on) {
      const n = this.home, v = n.view, tall = innerWidth / innerHeight < 0.85, fresh = !this.on && this.y > 1.5;
      this.refused = this.on ? this.rider : null; // 手上坐着一只，这会儿不能挪
      if (!this.rider) { const base = v.az + (tall ? 0.95 : 0); this.goal = this.aim(x, z, base); if (fresh) this.yaw = this.yawTo; if (fresh) { this.x = this.goal.x; this.z = this.goal.z; this.y = 2.6; } }
      if (!this.on) { this.t = 0; this.seats.fill(null); }
    }
    const was = this.on; this.on = on; if (on) this.group.visible = true; return on && !was;
  }
  // 胳膊从镜头右下方伸进来，不挡住掌心；这边放不下就换个角度
  aim(x, z, base) {
    let best = null; const all = [], nav = this.home.nav;
    for (let far = 0; far < 4 && (!best || best.cost > 1.3); far++) for (const [dx, dz] of far ? [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] : [[0, 0]]) for (const [n, a] of [0.85, 1.15, 0.5, 1.4, -0.85, 0.15].entries()) {
      this.yawTo = base + a; const p = this.fit(x + dx * far * 1.1, z + dz * far * 1.1), s = sin(this.yawTo), c = cos(this.yawTo), k = this.k, at = (d, w = 0) => nav.clearance(p.x + (s * d + c * w) * k, p.z + (c * d - s * w) * k);
      const cost = hypot(p.x - x, p.z - z) + 2.5 * max(0, 0.5 - at(-2.1)) + 1.5 * max(0, 0.42 - at(-0.6, -1.5)) + 1.5 * max(0, 0.42 - at(-0.6, 1.6)) + (p.ok ? 0 : 4) + 3 * max(0, this.slope(p.x, p.z, this.yawTo, 0) - 0.72) + 1.2 * [2, 2.8, 3.6].filter((d) => nav.clearance(p.x + s * d * k, p.z + c * d * k) < 0.3 && nav.clearance(p.x + s * d * k, p.z + c * d * k) > -9 && abs(p.x + s * d * k) < this.home.size[0] / 2 && abs(p.z + c * d * k) < this.home.size[1] / 2).length + n * 0.12 - (this.yawNow === a && this.on ? 0.3 : 0);
      all.push({ ...p, cost, yaw: this.yawTo, a }); if (!best || cost < best.cost) best = all[all.length - 1];
    }
    // 还得有路走到手边：从最合适的开始，挑第一个走得到的
    const pet = this.home.pets.find((q) => q.free) || this.home.pets[0];
    if (pet && !(this.on && hypot(best.x - this.goal.x, best.z - this.goal.z) < 0.4)) best = all.sort((p, q) => p.cost - q.cost).slice(0, 10).find((p) => this.reachable(p, pet)) || best;
    this.yawTo = best.yaw; this.yawNow = best.a; return best;
  }
  // 袖子要从围栏上面过来：离围栏越近抬得越陡
  slope(x, z, yaw, y) {
    const [W, D] = this.home.size, s = sin(yaw), c = cos(yaw), tx = (W / 2 * Math.sign(s) - x) / (s || 1e-6), tz = (D / 2 * Math.sign(c) - z) / (c || 1e-6), t = min(abs(tx), abs(tz)), tall = (abs(tx) < abs(tz) ? s < 0 : c < 0), H = (tall ? (this.home.data.solo ? 2.3 : 3) : 1.25) + 0.62;
    return clamp(atan2(H - y - 0.2, max(0.35, t - 0.9)), 0.42, 1.25);
  }
  reachable(p, pet) {
    const now = [this.x, this.z, this.yaw, this.y]; [this.x, this.z, this.yaw, this.y] = [p.x, p.z, p.yaw, 0]; const seen = this.group.visible; this.group.visible = true;
    const ok = SEATS.some(([sx, sz]) => { const q = this.world(sx, sz); return this.home.nav.clearance(q.x, q.z) > pet.r + 0.06 && this.home.nav.path(pet.onFloor ? pet.c : pet.shown[2], q, pet.r + 0.06, this.circles()); });
    [this.x, this.z, this.yaw, this.y] = now; this.group.visible = seen; return !!ok;
  }
  // 手放得下的地方：手腕、掌心和指尖都不压到家具和围栏
  fit(x, z) {
    const nav = this.home.nav, c = cos(this.yawTo), s = sin(this.yawTo), k = this.k; let ok = false;
    for (let n = 0; n < 18; n++) { let mx = 0, mz = 0; for (const [d, r] of [[1.15, 0.42], [0.3, 0.72], [-0.35, 0.7], [-1.0, 0.5]]) { const [a, b] = nav.push(x + s * d * k, z + c * d * k, r * k); if (abs(a) > abs(mx)) mx = a; if (abs(b) > abs(mz)) mz = b; } if (hypot(mx, mz) < 0.03) { ok = true; break; } x += mx; z += mz; }
    return { x, z, ok };
  }
  update(dt) {
    if (!this.group.visible) return;
    this.t += dt; const e = 1 - exp(-dt * 5), g = this.goal, d = hypot(g.x - this.x, g.z - this.z);
    if (!this.rider) { const v = min(d * e, 3.2 * dt) / (d || 1); this.x += (g.x - this.x) * v; this.z += (g.z - this.z) * v; this.yaw += clamp(atan2(sin((this.yawTo ?? 0) - this.yaw), cos((this.yawTo ?? 0) - this.yaw)), -1.5 * dt, 1.5 * dt); }
    this.moving = d > 0.12;
    const up = this.on || this.rider ? (this.on ? this.lift : 0) : 3.4; this.y += clamp((up - this.y) * 4, -2.4, 2.6) * dt; if (abs(up - this.y) < 0.004) this.y = up;
    if (!this.on && !this.rider && this.y > 3) this.group.visible = false;
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.yaw; this.group.scale.setScalar(this.k);
    const want = this.slope(this.x, this.z, this.yaw, this.y); this.arm.rotation.x += (-want - this.arm.rotation.x) * min(1, dt * 6);
  }
  dispose() { this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.home.scene.remove(this.group); }
}

// 指尖、小指那边、拇指那边
const SEATS = [[0.1, -2.3], [-1.55, -0.72], [1.65, -0.62]];

// 鼠鼠见到手的反应（混进 Critter）
export const handy = {
  *meetHand() {
    const H = this.home.hand, b = this.bond; this.doing = 'hand'; this.lookAt = H;
    yield* this.wait(0.2 + (5 - b) * 0.25 + 0.4 * Math.random(), () => { this.action.sniff = 1; });
    if (b < 1) { this.status = '有点怕，先在远处看着'; this.rig.setPose('crouch', 5); yield* this.faceTo(H); this.rig.setPose('crouch', 5); this.lookAt = H; for (let t = 0; H.on && t < 6;) t += yield; return; }
    let seat = -1;
    try {
      for (let tries = 0; H.on && tries < 4; tries++) {
        // 指尖、小指那边、拇指那边，各站一只
        if (seat < 0) { const free = [0, 1, 2].filter((i) => !H.seats[i]); if (!free.length) { this.status = '在后面排着，也想闻一闻'; yield* this.faceTo(H); this.rig.setPose('sniff', 5); this.lookAt = H; this.action.sniff = 1; yield* this.wait(2.5); continue; } const P = free.map((i) => ({ i, ...H.world(...SEATS[i]) })).filter((p) => this.home.nav.clearance(p.x, p.z) > this.r + 0.06 && this.home.nav.path(this.c, p, this.r + 0.06, H.circles())).sort((a, c) => hypot(a.x - this.c.x, a.z - this.c.z) - hypot(c.x - this.c.x, c.z - this.c.z)); if (!P.length) return; seat = P[0].i; H.seats[seat] = this; }
        const tip = [[0.12, 0.17, -1.36], [-0.46, 0.17, -0.74], [0.5, 0.17, -0.86]][seat], dir = [[0, -1], [-1, -0.05], [1, -0.1]][seat], q = H.world(tip[0], tip[2]), far = (this.nose + (b < 3 ? 0.5 : 0.18)) / H.k, p = H.world(tip[0] + dir[0] * far, tip[2] + dir[1] * far);
        this.status = b < 3 ? '慢慢凑过来' : '过来闻你的手'; this.action.sniff = undefined; const at = { x: H.goal.x, z: H.goal.z };
        if (!(yield* this.goTo(p.x, p.z, { speed: b < 3 ? 0.9 : 1.6, near: 0.1, tries: 3, until: () => !H.on || hypot(H.goal.x - at.x, H.goal.z - at.z) > 0.5 }))) return;
        if (!H.on) return; if (H.moving || hypot(H.goal.x - at.x, H.goal.z - at.z) > 0.5) continue;
        yield* this.faceTo(q); this.rig.setPose('sniff', 5); this.action.sniff = 1; this.reachOut = true; const y = tip[1] * H.k;
        if (b < 3) { // 伸长脖子闻一下，缩回去，再闻一下
          for (let n = 0; n < 1 + b && H.on; n++) { yield* this.wait(1.2, () => { this.action.mouth = { x: q.x, y, z: q.z }; }); this.action.mouth = null; this.reachOut = false; this.status = '闻了一下又缩回去'; const x0 = this.c.x, z0 = this.c.z; yield* this.wait(0.8, (t) => { const e = min(1, t / 0.4) * 0.3 * this.k; this.c.x = x0 - sin(this.h) * e; this.c.z = z0 - cos(this.h) * e; }); this.status = '又凑上去闻'; this.reachOut = true; }
          return;
        }
        yield* this.wait(1.4, () => { this.action.mouth = { x: q.x, y, z: q.z }; }); if (!H.on) return;
        this.status = '在舔你的手指'; this.say('lap', 0.35); yield* this.wait(1.6 + Math.random() * 2, (t) => { this.action.mouth = { x: q.x, y: y + 0.03 * sin(t * 16), z: q.z }; this.shutTo = 0.35; }); this.shutTo = undefined; this.action.mouth = null; this.reachOut = false;
        if (H.on && !H.rider && !H.moving && Math.random() < (b >= 4 ? 0.95 : 0.6)) { if (yield* this.climbHand(seat)) return; }
        this.action.sniff = undefined; this.rig.setPose('crouch', 4); this.lookAt = this.home.eye(); yield* this.wait(1.5);
        return;
      }
    } finally { if (seat >= 0 && H.seats[seat] === this) H.seats[seat] = null; if (H.rider === this) { H.rider = null; H.lift = 0; this.aboard = false; this.action.surface = null; this.busy = false; } }
  },
  // 顺着手指走上掌心，在手里坐一会儿，再自己跳下来
  *climbHand() {
    const H = this.home.hand, off = () => !H.on || H.moving || (H.rider && H.rider !== this); this.status = '想爬上来'; this.action.sniff = undefined;
    // 指尖那头最好走；前面没空地就从小指、拇指那侧斜着上
    const ways = [{ from: [0.1, -2.35], path: [[0.1, -1.62], [0.1, -1.3], [0.1, -1.0], [0.07, -0.7], [0.04, -0.4]] }, ...[-1, 1].map((s) => ({ from: [s * 1.8, -1.45], path: [[s * 1.15, -1.25], [s * 0.85, -1.1], [s * 0.55, -0.9], [s * 0.28, -0.65], [s * 0.09, -0.38]] }))];
    const way = ways.map((w) => ({ ...w, ...H.world(...w.from) })).filter((w) => this.home.nav.clearance(w.x, w.z) > this.r + 0.02 && this.home.clearOf(this, w.x, w.z) && w.path.slice(0, 3).every(([x, z]) => { const q = H.world(x, z); return this.home.nav.clearance(q.x, q.z) > this.r * 0.9; })).sort((a, b) => hypot(a.x - this.c.x, a.z - this.c.z) - hypot(b.x - this.c.x, b.z - this.c.z))[0];
    this.guest = null; if (!way || !(yield* this.goTo(way.x, way.z, { speed: 1.3, near: 0.15, tries: 3, until: off })) || off()) return !H.on;
    const pts = [...way.path, [0.01, -0.1], [0, 0.18], [0, 0.42]].map(([x, z]) => { const y = max(H.top(x, z), H.top(x - 0.13, z), H.top(x + 0.13, z)); return { ...H.world(x, z), y: y * H.k }; });
    yield* this.face(atan2(pts[1].x - this.c.x, pts[1].z - this.c.z)); if (off()) return !H.on; // 手在它踩上来之前抽走了，就不上了
    H.rider = this; this.aboard = true; this.busy = true; this.action.surface = (x, z) => H.floor(x, z);
    yield* this.run(pts, 0.95 * this.k, { yieldTo: false }); this.inside = { f: { spots: [] }, s: { from: [0, 0], taken: [], palm: true }, i: 0 }; this.busy = false;
    this.status = '爬到你手心里了'; this.rig.setPose('crouch', 4); this.pitchTo = 0; const y0 = this.c.y; H.lift = 0.3; const self = this;
    // 坐着的这会儿手一要走，马上就下来；正被摸着就多待一会儿
    const ride = function* (T, stay) { for (let t = 0; H.on && (t < T || (stay && self.fond));) { t += yield; self.c.y = y0 + H.y; } };
    yield* ride(0.8); this.tell('hand'); this.rig.setPose('perch', 4); this.lookAt = this.home.eye(); this.action.sniff = 1; yield* ride(2.4, true); this.action.sniff = undefined; this.lookAt = null;
    if (H.on) { this.status = '在你手心里洗脸'; this.rig.setPose('groom', 4); yield* ride(3 + Math.random() * 3, true); }
    if (H.on) { this.status = '在你手心里待着'; this.rig.setPose('petted', 3); yield* ride(5, true); }
    H.lift = 0; this.rig.setPose('crouch', 5); for (let t = 0; t < 2 && H.y > 0.01;) { t += yield; this.c.y = y0 + H.y; }
    yield* this.offHand(); return true;
  },
  *offHand() { // 从手边跳下来
    const H = this.home.hand, ring = [1.7, 2.1, 2.6].flatMap((r) => [-1.6, 1.6, -2.1, 2.1, -1.1, 1.1, 2.7, -2.7, PI].map((a) => [sin(a) * r, cos(a) * r - 0.3])), list = [[-1.5, -0.4], [1.75, -0.4], [-1.5, 0.2], [1.75, 0.2], [0.1, -2.4], ...ring].map(([x, z]) => H.world(x, z)).filter((p) => this.home.nav.clearance(p.x, p.z) > this.r + 0.05 && this.home.clearOf(this, p.x, p.z)), 
      over = (p) => { let m = 9; for (let i = 1; i < 9; i++) m = min(m, this.home.nav.clearance(this.c.x + (p.x - this.c.x) * i / 8, this.c.z + (p.z - this.c.z) * i / 8)); return m > this.r * 0.9; }, p = list.find(over) || list[0] || this.home.freeSpot(this, 0.6) || H.world(-1.5, 0); // 跳下去的那一路底下别有家具
    this.action.surface = null; const h = this.h; yield* this.hop(p.x, 0, p.z, h, 0.42 * this.k, true); this.inside = null; this.aboard = false; H.rider = null; H.lift = 0; this.rig.setPose('stand', 6); yield* this.wait(0.4);
  },
};
