// 上下跑轮：从敞着的那面走进去、走出来。先凑到圈边往里看一眼，前爪搭上圈沿，半个身子进去的时候顺势拐向要跑的方向，后脚再一只一只迈过来；
// 轮子让它踩得慢慢转起来，身子就留在最底下。下来是倒过来的一套，头先出来。
// 算账都用轮子自己的坐标：x 是轴（敞着的一面在 +x），z 是跑的方向，单位跟着家具走。
import { toWorld as put } from './nav.js';
import { clamp, ease, range, wrap } from './util.js';

const { sin, cos, min, max, abs, hypot, sqrt, PI } = Math;
const RIM = 0.575, TUBE = 0.062, MID = 1.9, IN = 1.66, LIP = 1.7; // 圈在哪儿、多粗；轴多高，里面多大，圈沿多大
const BACK = 0.12; // 跑起来时身子中点比轴心靠后一点，见 critter.js 的 onWheel
const tread = (z) => MID - sqrt(max(0.05, IN * IN - z * z)), brim = (z) => MID - sqrt(max(0.05, LIP * LIP - z * z)) + TUBE;
const toWorld = (f, u, x, z) => put({ x: f.x, z: f.z, a: f.a + f.def.tilt }, u, x, z);
const soft = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));

export const mounting = {
  // 沿一段弧接一段直线：a 是和跑的方向差多少度，r 拐弯的半径，(0, z) 是弧贴上中线的地方。返回从外往里的点
  bow(a, r, z, far) {
    const L = [], n = 12; for (let i = 0; i <= n; i++) { const q = (a * i) / n; L.push([r * (1 - cos(q)), z - r * sin(q)]); }
    const [x, w] = L[n], l = max(0.05, (far - x) / sin(a)); for (let i = 1; i <= 6; i++) L.push([x + (sin(a) * l * i) / 6, w - (cos(a) * l * i) / 6]); return L.reverse();
  },
  // 从哪个方向上去：正着差不多垂直最好，那边站不下就换一边
  gangway(f, list, make) {
    const u = this.home.unit, nav = this.home.navs[f.lv || 0], at = (q) => toWorld(f, u, q[0], q[1]); let best = null, top = -9;
    for (const a of list) { const way = make(a), room = min(this.r + 0.06, ...way.stand.map((q) => { const w = at(q); return nav.clearance(w.x, w.z); })) - 0.05 * abs(a - list[0]); if (room > top + 0.02) { top = room; best = way; } }
    best.pts = best.line.map((q) => ({ ...at(q), y: 0 })); return best;
  },
  wheelIn(f) {
    const u = this.home.unit, k = this.k / u, J = this.J, half = (this.mid - J[0]) * k;
    return this.gangway(f, [1.4, 1.1, 1.72, 0.85, 1.95], (a) => {
      // 后脚迈进来以后轮子才跟着转，所以路要往前多画一截，正好让轮子退回来
      const r = 0.55, z = 0.03 + 0.08 * (1 - k), line = this.bow(a, r, z, RIM + 0.17), [x0, z0] = line[0], back = this.nose / u + 0.1, stand = [back, back + 0.5 * k].map((d) => [x0 + sin(a) * d, z0 - cos(a) * d]);
      return { stand, line: [...line, [0, z + 0.4], [0, z + 0.05 + 2 * half + 1.2]], bend: z, slip: z + 0.05 + half + BACK * k };
    });
  },
  wheelOut(f) {
    const u = this.home.unit, k = this.k / u, z = (this.J[4] - this.mid - BACK) * k, r = 0.5, slip = 0.5;
    return this.gangway(f, [1.5, 1.2, 1.8, 0.95], (a) => {
      const L = []; for (let i = 1; i <= 10; i++) { const q = (a * i) / 10; L.push([r * (1 - cos(q)), z + r * sin(q)]); }
      const [x, w] = L[9], l = (1.25 - x) / sin(a), to = (d) => [x + sin(a) * d, w + cos(a) * d]; for (let i = 1; i <= 4; i++) L.push(to((l * i) / 4));
      return { stand: [0.3, 0.8].map((d) => { const q = to(l + d * k); return [q[0], q[1] - slip]; }), line: L, slip };
    });
  },
  // 身子和四只脚怎么踩：slide(s) 走到这儿时轮子一共转过去多少
  astride(f, slide) {
    const { home } = this, u = home.unit, k = this.k / u, a = f.a + f.def.tilt, S = sin(a), C = cos(a), base = home.yOf(f.lv), spin = f.group.userData.spin, feet = [], swinging = (i) => feet[i] && feet[i].t < 1;
    const h = (this.hoop = {
      f, slid: 0, v: 0, on: true,
      local: (x, z) => home.local(f, x, z, f.def.tilt),
      floor: (x, z) => { const [X, Z] = h.local(x, z); return base + u * (abs(X - RIM) < 0.09 ? brim(clamp(Z, -1.4, 1.4)) : X < RIM ? tread(clamp(Z, -1.6, 1.6)) : 0); },
      // 身子底下的高低：离圈还有半个身位就开始抬，过了圈就是轮子里的弧面
      lift: (x, z) => { const [X, Z] = h.local(x, z); return base + u * tread(clamp(Z, -1.2, 1.2)) * (1 - soft(RIM + 0.03, RIM + 0.03 + 0.5 * k, X)) + 0.09 * u * max(0, 1 - ((X - RIM) / 0.4) ** 2); }, // 正跨着圈的那一截再拱高一点
      move: (dt) => { // 轮子转过去多少，身子就跟着退回来多少
        const s = h.on ? slide(this) * u : h.slid, d = s - h.slid; h.slid = s; h.v = dt > 0 ? d / dt : 0; h.step = d / u; if (!d) return;
        this.off.x -= S * d; this.off.z -= C * d; spin.rotation.x -= h.step / IN;
      },
      // 一只脚：踩住不动，身子走过去了才抬起来往前迈。跨圈的时候先踩在圈上，再迈过去
      foot: (i, foot, home, dt) => {
        const [X, Z] = h.local(home.x, home.z); let q = feet[i];
        if (!q) { const [x, z] = h.local(foot.at.x, foot.at.z); q = feet[i] = { x, z, y: (foot.at.y - base) / u, X, Z, vx: 0, vz: 0, t: 1, on: x < RIM ? 'in' : 'out' }; }
        const w = min(1, dt * 12), wheel = q.on !== 'out'; if (dt > 0) { q.vx += ((X - q.X) / dt - q.vx) * w; q.vz += ((Z - q.Z) / dt - q.vz) * w; } q.X = X; q.Z = Z;
        if (q.t >= 1) {
          if (wheel) q.z -= h.step || 0; q.y = q.on === 'in' ? tread(q.z) : q.on === 'rim' ? brim(q.z) : 0;
          const rx = q.vx, rz = q.vz + (wheel ? h.v / u : 0), v = hypot(rx, rz) || 1, dx = rx / v, dz = rz / v, on = (X - q.x) * dx + (Z - q.z) * dz, reach = 0.12 * k, taut = foot.world && foot.at.distanceTo(foot.world) > 0.07 * this.k /* 腿伸直了还够不着，该换脚了 */, high = q.on === 'out' && dx < 0 && X < RIM + TUBE + 0.3 * k && (home.y - base) / u > 0.13 * k; // 身子已经抬起来了，脚也该上圈了
          if ((v > 0.05 && on > reach * 0.8 || hypot(X - q.x, Z - q.z) > 0.24 * k || high || taut) && !swinging(i ^ 1) && [0, 1, 2, 3].filter(swinging).length < (taut ? 3 : 2)) {
            q.T = (taut ? 0.11 : 0.15) + 0.03 * k; let x = X + q.vx * q.T * 0.9 + dx * reach, z = Z + q.vz * q.T * 0.9 + dz * reach, to = q.on; const go = q.on === 'rim' ? (dx < 0 ? 'in' : 'out') : high || x < RIM + TUBE + 0.1 * k && x > RIM - TUBE - 0.05 || (q.on === 'out') !== (x > RIM) ? 'rim' : q.on;
            if (go === 'rim') x = RIM; else if (go === 'in') x = min(x, RIM - TUBE - 0.08); else x = max(x, RIM + TUBE + 0.12 * k); to = go;
            Object.assign(q, { x0: q.x, y0: q.y, z0: q.z, x1: x, z1: z, t: 0, hop: to === q.on ? 0.06 * k : 0.09 * k, on: to });
          }
        }
        if (q.t < 1) {
          q.t = min(1, q.t + dt / q.T); const t = q.t, e = ease(t); q.y1 = q.on === 'in' ? tread(q.z1) : q.on === 'rim' ? brim(q.z1) : 0;
          q.x = q.x0 + (q.x1 - q.x0) * e; q.z = q.z0 + (q.z1 - q.z0) * e; q.y = q.y0 + (q.y1 - q.y0) * (q.y1 > q.y0 ? soft(0, 0.65, t) : soft(0.35, 1, t)) + sin(t * PI) * q.hop;
        }
        const p = toWorld(f, u, q.x, q.z); foot.at.set(p.x, base + q.y * u, p.z); foot.t = 1; foot.swinging = false; return q.t < 1 ? 1 : 2;
      },
      steps: feet,
    });
    this.action.place = h.foot; return h;
  },
  alight() { this.hoop = null; this.action.place = null; },
  // 站到圈前面了，进去
  *mount(slot, way) {
    const { f } = slot, u = this.home.unit, k = this.k, tempo = (this.pet.tempo || 1) ** 0.5 * clamp(this.nature.pace || 1, 0.85, 1.2) ** 0.5, span = (this.J[4] - this.J[0]) * k, P = toWorld(f, u, 0, 0);
    const pts = way.pts; this.rig.setPose('stand', 8);
    if (!(yield* this.line(pts)) || !(yield* this.clearAhead([pts[0]], 3, pts[0])) || f.gone) return false;
    // 往里看一眼，闻闻
    this.lookAt = { x: P.x, y: this.home.yOf(f.lv) + 0.5 * u, z: P.z }; this.rig.setPose('sniff', 8); this.action.sniff = 1; yield* this.wait(range(0.28, 0.5) / tempo); this.action.sniff = undefined; this.lookAt = null; if (f.gone) return false;
    this.busy = true; this.inside = slot; this.cup = { R: IN * u, w: 0, x: P.x, z: P.z, lid: 9 }; let end = 0, from = 0, v = 0; const L = (way.slip / 0.7) * u;
    try {
      this.astride(f, () => {
        if (!end) { const i = this.track.length - 2; end = this.len[i] - (0.4 - 0.05) * u + span; from = end - L; }
        const q = clamp((this.s - from) / L, 0, 1), t = min(1, q / 0.6); return (way.slip / 0.7) * (0.6 * (t ** 3 - t ** 4 / 2) + max(0, q - 0.6));
      });
      yield* this.run(pts.slice(1), 1.35 * k * min(tempo, 1.12), { yieldTo: false, until: () => { v = this.speed; const up = this.home.local(f, this.ground[4].x, this.ground[4].z, f.def.tilt)[0] > RIM; this.hoop.nod = up ? clamp((0.36 * u - 0.33 * k) / (0.57 * k), 0, 0.5) : 0; if (!up && this.rig.goalName === 'sniff') this.rig.setPose('stand', 6); /* 头先抬着越过圈沿，个子小的抬得高些 */ return end && this.s >= end; } });
    } finally { this.alight(); this.busy = false; }
    // 正好在最底下，接着就跑
    this.c.set(P.x, this.home.yOf(f.lv) + (MID - IN) * u, P.z); this.h = f.a + f.def.tilt; this.bend = this.bendTo = this.pitch = 0; this.speed = v; this.cup.w = 1;
    this.cup.lid = max(0.55, ...this.rig.tailPts.map((p) => this.home.local(f, p.x, p.z, f.def.tilt)[0])); return true;
  },
  // 出来：头先转向外面，前爪搭着圈下地，整个身子跟着走出来
  *dismount(slot) {
    const { f } = slot, u = this.home.unit, k = this.k, tempo = (this.pet.tempo || 1) ** 0.5, way = this.wheelOut(f), { pts } = way, n = pts.length, E = pts[n - 1], a = f.a + f.def.tilt, sx = sin(a) * way.slip * u, sz = cos(a) * way.slip * u;
    this.perched = false; this.bend = this.bendTo = 0; this.lookAt = { x: E.x, y: this.y0 + 0.3, z: E.z }; yield* this.wait(range(0.25, 0.4) / tempo); this.lookAt = null; if (f.gone) return;
    const lead = pts.map((p) => ({ x: p.x - sx, z: p.z - sz })), rest = this.clearOut(f, lead[n - 1], lead[n - 2]).map((p) => ({ x: p.x + sx, y: p.y, z: p.z + sz })); let out = false, s0 = null;
    try {
      const h = this.astride(f, () => { s0 ??= this.s; return way.slip * ease(clamp((this.s - s0) / (0.85 * u), 0, 1)); });
      yield* this.run([...pts, ...rest], 1.3 * k * min(tempo, 1.12), { yieldTo: () => out, until: () => {
        if (!out && h.steps.length && h.steps.every((q) => q.on === 'out' && q.t >= 1) && h.local(this.ground[0].x, this.ground[0].z)[0] > RIM + 0.15 && !this.home.clears(this, f)) { // 四只脚都着了地、身子也离开了圈，往后就和平常走路一样；早了会被轮子往外弹一下
          for (const p of this.track) { p.x += this.off.x; p.z += this.off.z; } this.off.x = this.off.z = 0; h.on = false; this.action.place = null; out = true; this.busy = false; this.inside = this.cup = null; this.shed = f;
        } return false;
      } });
      this.c.y = this.y0; this.shed = f;
    } finally { this.alight(); }
  },
};
