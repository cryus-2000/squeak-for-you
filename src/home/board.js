// 上车、下车那几步：前半身先直起来，后脚一只一只踩上小斜板、踩到踏板上；下车倒过来，一只一只退下去，前爪最后离开横杆。车是停着的。
import { tread } from './car.js';
import { clamp, ease } from './util.js';

const { min, max, abs, ceil, sin, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;

export const boarding = {
  // goal：两只后脚最后踩在车上的 z；up：到那儿站多直；beat：一步多久
  *tiptoe(goal, up, beat) {
    const r = this.outing, { car } = r, k = this.k, x = this.pet.body.hip.x * 1.12 * k, off = (this.mid - this.J[0]) * k, on = up > r.up, up0 = r.up, z0 = r.z;
    const F = [0, 1].map((i) => { const at = this.rig.feet[i].at, [a, b] = car.local(at.x, at.z); return { a, b, y: tread(b), a0: a, b0: b, to: b, t: 1 }; });
    const far = max(...F.map((f) => abs(goal - f.b))), m = max(1, ceil(far / (0.62 * k))), first = on === F[0].b > F[1].b ? 1 : 0, from = F.map((f) => f.b), n = 2 * m; // 落在后头的那只先迈
    const rise = 0.4, T = rise + n * beat, start = on ? rise * 0.7 : 0, lead = z0 - ((F[0].b + F[1].b) / 2 - 0.06 * k + off); r.treads = F; let s = 0;
    this.action.place = (leg, foot) => { const f = r.treads?.[leg]; if (!f) return 0; car.at(f.a, 0, f.b, foot.at); foot.at.y = car.y + f.y; foot.t = 1; foot.swinging = false; return 3; };
    for (let t = 0; t < T;) {
      const dt = yield; t = min(T, t + dt); const p = (t - start) / beat;
      while (s < n && p >= s) { const i = (first + s) % 2, f = F[i]; f.a0 = f.a; f.b0 = f.b; f.at = s; f.to = mix(from[i], goal, min(1, (s + 1) / max(1, n - 1))); f.ax = (i ? 1 : -1) * x; s++; }
      for (const f of F) if (f.at !== undefined) {
        const q = clamp(p - f.at, 0, 1), e = ease(q), y0 = tread(f.b0), y1 = tread(f.to), top = max(y0, y1, tread(mix(f.b0, f.to, 0.5))) - max(y0, y1); f.a = mix(f.a0, f.ax, e); f.b = mix(f.b0, f.to, e); // 踩高处先抬起来再往前，下来先往后再落
        f.y = mix(y0, y1, y1 > y0 ? ease(clamp(q * 1.6, 0, 1)) : ease(clamp(q * 1.6 - 0.6, 0, 1))) + sin(q * PI) * (0.08 * k + max(0, top)); f.base = mix(y0, y1, e);
      }
      const w = clamp((t - start) / (T - rise), 0, 1); r.z = (F[0].b + F[1].b) / 2 - 0.06 * k + off + lead * (1 - ease(w)); r.base = F.reduce((a, f) => a + (f.base ?? f.y) / 2, 0);
      r.up = on ? mix(up0, up, 0.5 * ease(clamp(t / (rise * 1.2), 0, 1)) + 0.5 * ease(w)) : mix(up0, up, 0.45 * ease(w) + 0.55 * ease(clamp((t - T + rise * 1.2) / (rise * 1.2), 0, 1)));
      this.aboard(dt);
    }
    r.treads = null; r.base = undefined; this.action.place = null;
  },
};
