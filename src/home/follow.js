// 慢半拍：身子一停一起，耳朵、肚子、尾巴晚一步跟上，再晃两下收住。只叠在骨头上，脚还踩在原地。
import { Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { clamp, ease } from './util.js';

const { sin, cos, exp, min, max, abs, ceil, random, PI } = Math, TAU = PI * 2;
const soft = (x, m) => m * Math.tanh(x / m); // 再怎么甩也有个头
// 弹簧：hz 每秒晃几下，z 多快停
const spring = (s, to, hz, z, dt) => { const w = TAU * hz; s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * dt; s.x += s.v * dt; };
let ball, dark;

export class Follow {
  constructor(rig) {
    this.rig = rig; const s = () => ({ x: 0, v: 0 }); this.rock = s(); this.belly = s(); this.ears = s(); this.tilt = s(); this.squat = s();
    this.px = this.pz = this.py = this.v = this.vy = 0; this.first = true; this.wag = 0; this.wagAt = 0; this.tip = 0; this.tipT = 0; this.next = 2 + random() * 8; this.dream = 0; this.sigh = 0; this.gape = 0;
    this.still = !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches; const p = rig.pet; this.heavy = p.dumbo ? 1 : 0; this.plump = 1 + 0.35 * (p.hamster ? 1 : 0); this.earGive = p.hamster ? 0.45 : p.dumbo ? 1.25 : 1; // 飞象耳软，甩得开；仓鼠耳朵小
  }
  // 刚合眼：长长地吸一口，再慢慢瘪下去
  settle() { this.sigh = 1; }
  // 做梦：耳朵、爪子、尾巴梢抽两下
  twitch() { this.dream = 1; this.tipT = 0.9; }
  update(dt, ground, action) {
    const r = this.rig, k = r.k, g = ground[2]; if (!(dt > 0)) return;
    // 往前、往上的加速度。挪了地方（抱起来放下）那一下不算
    const yaw = Math.atan2(ground[3].x - ground[1].x, ground[3].z - ground[1].z), dx = g.x - this.px, dz = g.z - this.pz, dy = g.y - this.py, jump = this.first || Math.hypot(dx, dz, dy) > 0.5 * k; this.px = g.x; this.pz = g.z; this.py = g.y; this.first = false;
    let a = 0, u = 0; if (!jump) { const v = r.beltPace ?? (dx * sin(yaw) + dz * cos(yaw)) / dt / k, w = dy / dt / k, q = min(1, dt * 18), v0 = this.v, w0 = this.vy; this.v += (v - v0) * q; this.vy += (w - w0) * q; a = clamp((this.v - v0) / dt, -16, 16); u = clamp((this.vy - w0) / dt, -22, 22); }
    if (a < -4 && this.v > 0.5) { this.wag = max(this.wag, min(1, -a / 9)); } // 一刹车，尾巴还往前甩
    const n = ceil(dt / 0.012), h = dt / n; for (let i = 0; i < n; i++) {
      spring(this.rock, clamp(-a * 0.0042, -0.045, 0.045), 2.7, 0.34, h); // 刹住往前冲一点，再坐回来
      spring(this.belly, clamp(u * 0.004 - abs(a) * 0.0025, -0.08, 0.07) * this.plump, 4.6 - 0.8 * (this.plump - 1), 0.2, h);
      spring(this.ears, clamp(a * 0.03 + u * 0.018, -0.42, 0.42) * this.earGive, this.heavy ? 3.1 : 4.4, 0.22, h);
      spring(this.tilt, clamp(r.turn * 0.035, -0.22, 0.22) * this.earGive, 3.6, 0.3, h);
      spring(this.squat, r.load, 4.2, r.load ? 0.75 : 0.42, h); // 起步、起跳前沉一下，松开时弹起来一点
    }
    if (this.still) { for (const s of [this.rock, this.belly, this.ears, this.tilt]) s.x = s.v = 0; this.wag = this.tipT = 0; this.next = 9; } // 不要晃动的人，这些都收掉
    this.wag *= exp(-dt * 1.5); this.wagAt += dt * 7.5; this.sigh = max(0, this.sigh - dt / 2.8); this.dream = max(0, this.dream - dt / 0.9);
    // 醒着没事的时候，尾巴梢自己勾一勾
    if ((this.next -= dt) < 0) { this.next = 5 + random() * 11; if (r.run < 0.1 && r.shut < 0.8) this.tipT = 1.2; }
    this.tipT = max(0, this.tipT - dt); this.tip = this.tipT ? sin(this.tipT * 8.2) * min(1, this.tipT * 2) : 0;
    const d = this.dream; if (d) { const q = sin(d * PI) * max(0, sin(d * 21)); action.flick = max(action.flick || 0, 0.55 * q); action.paw2 = max(action.paw2 || 0, 0.8 * q); }
    // 哈欠：嘴张圆，耳朵往后抿，眼睛挤上
    this.gape += ((action.gape || 0) - this.gape) * min(1, dt * 9); this.open();
  }
  // 叹那口气：先鼓后瘪。给呼吸那一项加的
  get breath() { const t = 1 - this.sigh; return this.sigh ? (t < 0.35 ? 2.1 * ease(t / 0.35) : 2.1 - 3.4 * ease(min(1, (t - 0.35) / 0.4)) + 1.3 * ease(max(0, (t - 0.75) / 0.25))) : 0; }
  get ear() { return soft(this.ears.x, this.heavy ? 0.4 : 0.3); }
  get lean() { return soft(this.rock.x, 0.055); }
  // 第 i 节脊柱鼓多少、瘪多少：肚子那两节最软
  jelly(i) { return soft(this.belly.x, 0.075) * [0.35, 1, 1, 0.45, 0][i]; }
  open() {
    const g = this.gape, r = this.rig; if (g < 0.02) { if (this.jaw) this.jaw.visible = false; return; }
    if (!this.jaw) { // 张开的嘴：里面深色的一团，底下托着小下巴
      ball ||= new SphereGeometry(1, 14, 10); dark ||= new MeshStandardMaterial({ color: 0x4a1a1c, roughness: 0.7 }); this.jaw = new Group(); const a = new Mesh(ball, dark), b = new Mesh(ball, new MeshStandardMaterial({ color: r.pet.skin, roughness: 0.8 })); this.jaw.add(a, b); r.headGroup.children[0].add(this.jaw);
    }
    const { nose } = r.sp, k = nose.r / 0.027, [a, b] = this.jaw.children; this.jaw.visible = true; this.jaw.position.set(0, r.mouthY, nose.z - 0.062 * k); this.jaw.rotation.x = 0.3 * g;
    a.position.set(0, (-0.018 - 0.026 * g) * k, 0.008); a.scale.set((0.026 + 0.018 * g) * k, (0.01 + 0.034 * g) * k, 0.034 * k); b.position.set(0, (-0.03 - 0.06 * g) * k, -0.004); b.scale.set((0.032 + 0.012 * g) * k, 0.017 * k, 0.042 * k);
  }
}
