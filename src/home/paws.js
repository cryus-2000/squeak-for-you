// 前爪放到别的鼠身上：手短，够得着的只有胸口跟前那一小片，所以是身子凑过去，不是胳膊伸长。
// grasp、spar 每帧叫一次，把 action.paw 写好，返回还差多少才够得着（世界单位，0 就是搭稳了），由叫的那边把身子挪近。
import { Vector3 } from 'three';
import { onSkin } from './body.js';
import { clamp, ease } from './util.js';

const { max, min, sin, atan2, hypot } = Math;
const S = new Vector3(), P = new Vector3(), O = new Vector3(), N = new Vector3(), D = new Vector3(), A = new Vector3();
const mix = (a, b, t) => a + (b - a) * t;
const FULL = 0.96; // 胳膊伸到几成：留一点弯

export const pawing = {
  // 肩膀在哪儿，s：左 -1，右 1
  pit(s, out = new Vector3()) { const R = this.rig, b = this.pet.body.shoulder, k = this.k; return out.copy(R.joint[3]).addScaledVector(R.right[3], s * b.x * k).addScaledVector(R.up[3], b.y * k).addScaledVector(R.fwd[3], b.z * k); },
  // 掌心贴在 o 身上 (z, a) 这一点时，爪子怎么摆：写进 q（x y z、dir 指头朝哪、up 手背朝哪），返回从肩膀 S 过去有多远；那一面背着自己就是 null
  palm(o, z, a, q) {
    const k = this.k, foot = this.pet.body.shoulder.foot * 0.55 * k; onSkin(o.rig, z, a, 0.012, P); onSkin(o.rig, z, a, 0.2, O); N.subVectors(O, P).normalize(); D.subVectors(P, S); if (N.dot(D) > 0) return null;
    D.normalize(); D.y += 0.35; D.addScaledVector(N, -D.dot(N)); if (D.lengthSq() < 1e-4) return null; D.normalize(); (q.dir ||= new Vector3()).copy(D); (q.up ||= new Vector3()).copy(N);
    q.x = P.x - D.x * foot; q.y = P.y - D.y * foot; q.z = P.z - D.z * foot; return A.set(q.x, q.y, q.z).addScaledVector(N, 0.035 * k).distanceTo(S);
  },
  // 两只前爪搭在 o 身上，在 z0..z1 这一截、背脊往两边 a0..a1 里各挑离自己肩膀最近的一处。搭住了就跟着那块皮走，不在毛上滑；够不着了才抬起来换个地方。
  // tap(i)：0..1，拍的时候抬起来多少
  grasp(o, z0, z1, a0, a1, tap) {
    const now = this.home.time, k = this.k, b = this.pet.body.shoulder, arm = (b.upper + b.lower) * k * FULL, R = this.rig.right[3]; let G = this.gripped; if (!G || G.o !== o || now - G.at > 0.12) G = this.gripped = { o, q: [{}, {}] }; G.at = now; let far = 0;
    this.action.paw = G.q.map((q, i) => {
      const s = i ? 1 : -1; this.pit(s, S); const seek = () => { // 不往自己身子那边交叉
        let best = 1e9, z = 0, a = 0; for (let m = 0; m <= 6; m++) for (let n = 0; n <= 10; n++) { const Z = mix(z0, z1, m / 6), W = mix(a0, a1, n / 10), l = this.palm(o, Z, W, G.t ||= {}); if (l === null) continue; const side = ((G.t.x - S.x) * R.x + (G.t.z - S.z) * R.z) * s, c = l + 1.6 * max(0, -0.03 * k - side) + 0.6 * max(0, side - 0.08 * k); if (c < best) { best = c; z = Z; a = W; } }
        return best < 1e9 ? { z, a, c: best } : null;
      };
      let l = q.z1 === undefined ? null : this.palm(o, q.z1, q.a1, q);
      if (l === null || (l > arm * 1.02 && now - q.since > 0.3)) { const n = seek(); if (n && (l === null || n.c < l - 0.03 * k)) { const w = this.rig.feet[2 + i].world; q.from = q.z1 === undefined || !w ? null : w.clone(); q.z1 = n.z; q.a1 = n.a; q.since = now; l = this.palm(o, n.z, n.a, q); } }
      if (l === null) { far = max(far, 0.2 * k); return null; } far = max(far, l - arm); if (l > arm) { const e = arm / l; q.x = mix(S.x, q.x, e); q.y = mix(S.y, q.y, e); q.z = mix(S.z, q.z, e); }
      let up = tap ? 0.07 * k * tap(i) : 0; if (q.from) { const e = min(1, (now - q.since) / 0.2); q.x = mix(q.from.x, q.x, ease(e)); q.y = mix(q.from.y, q.y, ease(e)); q.z = mix(q.from.z, q.z, ease(e)); up += 0.04 * k * sin(e * 3.14); if (e >= 1) q.from = null; }
      if (up) { q.x += q.up.x * up; q.y += q.up.y * up; q.z += q.up.z * up; } return q;
    });
    return max(0, far);
  },
  // 站着对推：两只的掌心在中间抵着，w 走一圈是你推过来、我推过去。两边传一样的 w，差半圈由 s 管
  spar(o, w, s0 = 1) {
    const k = this.k, b = this.pet.body.shoulder, foot = b.foot * 0.55 * k, arm = (b.upper + b.lower) * k * FULL, X = (this.sparred ||= [{}, {}]); let far = 0;
    this.action.paw = X.map((q, i) => {
      const s = i ? 1 : -1; this.pit(s, S); o.pit(-s, O); D.subVectors(O, S); const e = k / (k + o.k) + 0.1 * s0 * sin(w + (s * s0 > 0 ? 0 : 1.9)); P.copy(S).addScaledVector(D, e); P.y += 0.07 * (k + o.k) / 2; D.y = 0; D.normalize(); P.addScaledVector(D, -0.008 * k);
      (q.up ||= new Vector3()).copy(D).negate(); (q.dir ||= new Vector3()).set(D.x * 0.12, 1, D.z * 0.12).normalize(); q.x = P.x - q.dir.x * foot; q.y = P.y - q.dir.y * foot; q.z = P.z - q.dir.z * foot;
      const l = A.set(q.x, q.y, q.z).addScaledVector(q.up, 0.035 * k).distanceTo(S); far = max(far, l - arm); if (l > arm) { const g = arm / l; q.x = mix(S.x, q.x, g); q.y = mix(S.y, q.y, g); q.z = mix(S.z, q.z, g); } return q;
    });
    return max(0, far);
  },
  // 拍之前先凑到够得着的地方：hold(dt) 摆爪子、返回还差多少。搭上了就走，实在挤不过去最多等 most 秒
  *closeIn(o, d, hold, most = 1.4) { for (let t = 0; t < most && d.on;) { const dt = yield; if (!d.on) break; t += dt; const far = hold(dt); this.comeUp(o, far, dt, 1.7); this.steer({ h: atan2(o.c.x - this.c.x, o.c.z - this.c.z) }, dt, 0, 3); if (far < 0.04 * this.k) break; } return d.on; },
  // 还差 far 才够得着：身子朝 o 挪过去一点，顶着了就停
  comeUp(o, far, dt, v = 1.1) {
    const dx = o.c.x - this.c.x, dz = o.c.z - this.c.z, l = hypot(dx, dz) || 1, m = this.touching > 0.022 ? 0 : clamp(far * 12, 0, v * this.k) * dt; if (m < 1e-5) return; const x = this.c.x + (dx / l) * m, z = this.c.z + (dz / l) * m; if (this.nav.clearance(x, z) > min(this.r * 0.95, this.nav.clearance(this.c.x, this.c.z) + 1e-4)) this.nudge((dx / l) * m, (dz / l) * m);
  },
};
