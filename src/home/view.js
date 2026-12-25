// 取景：每种房子的镜头数据（plan.view）→ 镜头该在哪
// mode：house 整栋，window 竖屏一窗（横着划），floor 看一块地面，edit 布置一块
const { sin, cos, tan, min, max, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, tallOf = (w, h) => w / h < 0.85;
const of = (v, ...a) => (typeof v === 'function' ? v(...a) : v);
// 横着能划到哪儿、能挪到哪儿：搭了侧屋就把那头也算上
export const panOf = (P, n) => (n > P.base && P.view.side.pan) || P.view.window.pan, reachOf = (P, n) => { const [a, b] = P.view.pan.x, s = n > P.base && P.view.side.pan; return s ? [min(a, s[0]), max(b, s[1])] : [a, b]; };
export const homeMode = (w, h) => (tallOf(w, h) ? ['window', null] : h < 500 ? ['floor', 0] : ['house', null]);
export function houseView(P, n, mode, lv, w, h) {
  if (!mode) [mode, lv] = homeMode(w, h); const V = P.view, l = lv ?? 0, f = V.floors[min(l, n - 1)], q = mode === 'edit' ? V.edit : mode === 'floor' ? f : tallOf(w, h) ? V.window : V.house, one = mode === 'floor' || mode === 'edit';
  return { mode, lv: one ? l : null, az: q.az, el: q.el, az0: q.az, el0: q.el, zoom: 1, x: one ? f.mid[0] : V[mode].x, z: one ? f.mid[1] : 0, y: null, follow: null };
}
export function clampView(P, v) {
  if (v.mode === 'edit') { v.az = clamp(v.az, v.az0 - 0.6, v.az0 + 1); v.el = clamp(v.el, 0.7, 1.3); return v; }
  const o = P.view.orbit, whole = v.mode === 'house' || v.mode === 'window'; v.az = whole ? clamp(v.az, ...o.az) : clamp(v.az, v.az0 - 0.35, v.az0 + 0.35); v.el = whole ? clamp(v.el, ...o.el) : clamp(v.el, max(0.16, v.el0 - 0.35), min(0.75, v.el0 + 0.35)); return v;
}
export function frame(P, n, v, pad, fov, w, h) {
  const V = P.view, aspect = w / h, tall = tallOf(w, h), { mode, az, el } = v, l = min(v.lv ?? 0, n - 1), L = P.floors[l], q = V.floors[l], sa = sin(az), ca = cos(az), se = sin(el), ce = cos(el);
  const hx = max(0.2, 1 - (pad.l + pad.r) / w), hy = max(0.2, 1 - (pad.t + pad.b) / h), ty = tan((fov * PI) / 360), tx = ty * aspect, half = V.window.half; let [x, y, z] = of(V.house.at, n), pts;
  if (mode === 'house') pts = of(V.house.pts, n);
  else if (mode === 'window') { const e = half / max(1, v.zoom); const W = panOf(P, n); x = v.roam ? v.x : clamp(v.x, W[0] + e, W[1] - e); /* roam：跟着小木车，开出这一窗也跟得上 */ pts = []; for (const s of [-half, half]) for (const [a, b] of of(V.window.rows, n)) pts.push([x + s, a, b]); for (const [c, a, b] of of(V.window.peaks || [], n)) pts.push([c === null ? x : clamp(c, x - half, x + half), a, b]); }
  else {
    y = L.y; z = q.mid[1]; const [a, b] = q.x, r0 = tall ? max(q.tall[0], clamp(v.x, q.tall[0] + half, max(q.tall[0] + half, q.tall[1] - half)) - half) : a, r1 = tall ? r0 + 2 * half : b; x = (r0 + r1) / 2; pts = [];
    if (mode === 'edit') { pts = q.edit; x = q.editX ?? q.mid[0]; } else for (const s of [r0, r1]) pts.push([s, L.y - 0.3, q.z[1]], [s, L.y + 1, q.z[1]], [s, L.y + 2.6, q.z[0]]);
  }
  const cam = pts.map(([a, b, c]) => { const X0 = a - x, Z = c - z, Y = b - y, f = X0 * sa + Z * ca; return [X0 * ca - Z * sa, Y * ce - f * se, Y * se + f * ce]; });
  const fit = (d) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [r, u, k0] of cam) { const k = 1 / max(0.5, d - k0), a = (r * k) / tx, b = (u * k) / ty; x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); } return [(x1 - x0) / 2, (y1 - y0) / 2, (x1 + x0) / 2, (y1 + y0) / 2]; };
  let lo = mode === 'edit' ? 21 : mode === 'floor' ? 16 : 6, hi = 170; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2, e = fit(m); if (e[0] > hx || e[1] > hy) lo = m; else hi = m; }
  const e0 = fit(hi), k = clamp(2.2 - v.zoom * 1.2, 0, 1) * (1 - (v.free || 0)) /* free：小木车开远了，镜头不再惦记着房子，只看它那儿 */, far = 1 - k, vy = v.y ?? y;
  return { az, el, d: hi / v.zoom, x: mode === 'window' ? x : lerp(x, v.x, far), z: lerp(z, v.z, far), y: lerp(y, vy, far), sx: (pad.l - pad.r) / w - e0[2] * k, sy: (pad.b - pad.t) / h - e0[3] * k };
}
// 世界里一点落在屏幕哪儿（测试用）：[px, py, 每单位多少像素]
export function project(c, [x, y, z], fov, w, h) {
  const sa = sin(c.az), ca = cos(c.az), se = sin(c.el), ce = cos(c.el), X = x - c.x, Y = y - c.y, Z = z - c.z, f = X * sa + Z * ca, r = X * ca - Z * sa, u = Y * ce - f * se, k = 1 / (c.d - (Y * se + f * ce)), ty = tan((fov * PI) / 360), tx = (ty * w) / h;
  return [w / 2 * (1 + (r * k) / tx + c.sx), h / 2 * (1 - (u * k) / ty - c.sy), (k * h) / 2 / ty];
}
