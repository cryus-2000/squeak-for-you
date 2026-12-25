// 过场：在真的窝里、用真的鼠演一小段，镜头跟着走。放完或跳过，窝里就是平常的样子。
//
// 给界面用的（都在 Home 上）：
//   film(name, { onCue, i, replay, part, hold }) → { done, skip(), release(), secs, at, over }
//     name：open 开场（开始界面后面直接接着放；重看时另搭一个小台子演，真的窝一动不动） join 新朋友（i 是谁，里面自己叫 join(i)）
//           floors 加楼（先 setFloors(…grow) 再叫它） finale 都摸过（part: 'walk' 只走一遍，'end' 只看整栋亮灯；不说就两段连着）
//           finaleHamster 仓鼠家那一小段 back 回来啦
//     done → { skipped }，一定会有结果。hold：done 以后镜头和灯光先停在那儿（存照片用），等 release() 或者下一次动镜头才松开
//     onCue(cue)：{ type:'name', i, screen:[x,y], at():[x,y] 每帧问就跟着它走, secs, quick 写快些, head() 它脑袋的方框, face() 脸连耳朵的方框, near() 下一只要冒头的地方, avoid() 最好别压着的东西 } 写名字；{ type:'sound', kind, i, gain }；
//                 { type:'end', skipped } 最后一声。不用另外管 home.sound，老鼠自己弄出来的响动照旧从那儿走
//   filming：正在放。这时候点不中东西，鼠也叫不走
//   prepareFilm(name, { i }) → Promise：趁空备料。全新玩家在 showcase(true) 之后就叫 prepareFilm('open')，
//     开始界面上就已经是空窝和一只会动的大纸箱，点进去不用切
//   zoomTo(i, secs, rect?) / zoomFrom(i, secs, rect?) → Promise<{ rect }>，返回的 Promise 上直接就有 .rect。
//     rect 是脑袋在屏幕上的方框 { x, y, w, h }（左上角、像素）。传进来的 rect：希望脑袋落在哪儿、多大；不说就按特写里的位置
//   setNight(on, secs)：光慢慢变过去，灯一盏盏亮。secs 0 立刻
import { Box3, Raycaster, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { makeFurniture, CRATE } from './furniture.js';
import { rectDistance, toWorld } from './nav.js';
import { cast, shapeOf } from './shape.js';
import { EAVE, LV, RAMPS } from './levels.js'; // 木屋的：加楼那段（floors）只给木屋用，别的房子走 rises
import { haze, ridgeOf } from './house.js';
import { houseView } from './view.js';
import { ribbed } from './plans/green.js';
import { blocked } from './ray.js';
import { dense, soften } from './decks.js';
import { brew, clamp, ease, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, tan, min, max, abs, exp, log, random, PI } = Math;
const KEYS = ['az', 'el', 'd', 'x', 'y', 'z', 'sx', 'sy'], OPENING = [1, 3, 0, 2, 5]; // 出箱的次序，可可压轴
const probe = new Raycaster(), spare = new Vector3(), RAIL = 1.1; // 前面那道矮围栏多高
const upright = () => innerWidth / innerHeight < 0.85;

// —— 镜头 ——
// 从现在的位置和速度出发，secs 秒后稳稳停在 to。to 是函数就每帧重算，跟着谁走也不会顿一下
class Dolly {
  constructor(from) { this.p = { ...from }; this.v = Object.fromEntries(KEYS.map((k) => [k, 0])); this.go(from, 0); }
  go(to, secs) { this.a = { ...this.p, d: log(this.p.d) }; this.u = { ...this.v }; this.to = to; this.T = secs; this.t = 0; return this; }
  get still() { return this.t >= this.T; }
  step(dt, home) {
    this.t += dt; const s = this.T ? min(1, this.t / this.T) : 1, T = this.T, g = typeof this.to === 'function' ? this.to(home, this.t) : this.to || home;
    const e = s * s * s * (s * (6 * s - 15) + 10), h = s - s ** 3 * (6 - 8 * s + 3 * s * s), was = this.p, p = (this.p = {});
    for (const k of KEYS) { const b = k === 'd' ? log(g[k]) : g[k], o = k === 'd' ? log(was.d) : was[k], q = this.a[k] + (b - this.a[k]) * e + this.u[k] * T * h; this.v[k] = dt > 1e-4 ? (q - o) / dt : 0; p[k] = k === 'd' ? exp(q) : q; }
    return p;
  }
}

export const cinema = {
  get filming() { return !!(this.reel || this.stage); },

  // —— 放映 ——
  film(name, opts = {}) {
    this.letGo(); // 手里托着的先抱回地上
    if (this.stage) { this.stage.reel?.end(true); this.stageDone(true); } this.reel?.end(true); this.near?.done(); /* 刚从跟前回来、镜头还在退：先收掉，不然它收尾时会把这一段的镜头拿走 */ this.release(!this.mood || !name.startsWith('finale'), name.startsWith('finale'));
    if (name === 'open' && (opts.replay ?? !(this.packed || this.isFirst()))) return this.replay(opts);
    const home = this, make = reels[name], F = { key: name, opts, at: 0, over: false, secs: make?.secs?.(this) ?? 1, close: null };
    const done = new Promise((r) => (F.resolve = r));
    F.cue = (type, data = {}) => { try { opts.onCue?.({ type, ...data }); } catch (e) { console.error(e); } };
    F.name = (p, secs = 1.5, quick) => { const v = new Vector3(), at = () => home.screen(v.copy(p.rig.joint[4]).setY(p.rig.joint[4].y + 0.42 * p.k)); F.cue('name', { i: p.index, screen: at(), at, secs, quick, head: () => home.headRect(p), face: () => home.faceRect(p), near: () => F.soon && home.spotRect(F.soon), avoid: () => F.things?.() || [] }); };
    F.go = (to, secs) => (home.dolly ||= new Dolly(home.cam || home.goalView())).go(to, secs);
    F.end = (skipped) => {
      if (F.over) return; F.over = true; if (home.reel === F) home.reel = null;
      for (const f of [() => F.gen?.return(), () => F.close?.(skipped)]) try { f(); } catch (e) { console.error(e); } // 前一样出错，后一样也要收
      home.shade(0); home.expose(1); for (const p of home.pets) p.cast = false;
      if (skipped && !opts.hold) { home.dolly = null; home.cam = null; } else if (opts.hold && home.dolly) { if (skipped && F.last) home.dolly = new Dolly(F.last()); home.held = home.viewKey(); } else if (home.dolly) { if (home.dolly.to) home.dolly.go(null, 1.1); home.dolly.tail = true; }
      F.cue('end', { skipped: !!skipped }); F.resolve({ skipped: !!skipped });
    };
    const api = { done, skip: () => F.end(true), release: () => home.release(), get secs() { return F.secs; }, get at() { return F.at; }, get over() { return F.over; } };
    // 不要晃动的人、没在台上的时候：直接到结尾
    try {
      if (!make) { F.end(true); return api; }
      this.reel = F; F.gen = make.call(this, F); const ok = this.live && !this.editing && !this.still; if (ok || make.always) F.gen.next(); if (!ok) F.end(true);
    } catch (e) { console.error(e); F.end(true); }
    return api;
  },
  // 每一步；一段最多放两倍长，万一谁卡住了也会自己收场
  roll(dt) {
    const F = this.reel; if (!F) return; F.at += dt;
    try { if (F.gen.next(dt).done) F.end(false); else if (F.at > 1.6 * F.secs + 5) { this.stuck = F.key; F.end(true); } } catch (e) { console.error(e); F.end(true); }
  },
  // 停在最后那个画面的，松开；now：当场
  release(now, keep) { if (this.held === undefined && !now) return; this.held = undefined; if (this.mood && !keep) this.mix(null, now ? 0 : 1.6); if (!this.dolly) return; if (now) this.dolly = null; else { this.dolly.go(null, 1.3); this.dolly.tail = true; } },
  // 界面搭好以前（开始界面）就接着放的，才在真的窝里演；别的都是重看
  isFirst() { return !!this.shot?.scenic && this.lvs < 2 && this.pets.length === OPENING.length && this.pets.every((p) => OPENING.includes(p.index)); },
  async prepareFilm(name, { i } = {}) {
    if (!this.live) return false; this.curtain();
    if (name === 'open') { if (this.isFirst()) { const w = this.warmUp(this); if (!this.pack()) return false; await w; return true; } if (!this.understudy) { this.understudy = this.double(); await this.warmUp(this.understudy); } return true; }
    if (name === 'floors') { for (let n = 0; n < 300 && this.live && !this.reel && this.prime(this.lvs + 1); n++) await new Promise((r) => setTimeout(r, 30)); return true; } // 找楼梯口要好几回，找完才编着色器
    if (name === 'join' && !this.box && !this.joining) this.parcel(true);
    return true;
  },
  async warmUp(h) { try { if (h !== this) h.frame(1 / 60); await brew(this.renderer, h.scene, h.camera); } catch (e) { console.error(e); } },
  // 重看开场：另搭一个和头一天一样的窝，真的那个原地停着，演完接着过
  double() {
    const day = { seeds: 0, gifts: {}, next: { ready: false, progress: 0 }, tasks: [] }, tins = this.getPantry?.(this.key).snacks.map((q) => ({ key: q.key, left: q.left === Infinity ? Infinity : 0 })); // 架子、罐子也是头一天的，瓜子和收藏都还没有
    const h = new this.constructor(this.key, { renderer: this.renderer, lite: this.lite, night: this.night, still: this.still, sound: this.sound, stopSound: this.stopSound, getBond: this.getBond, getCare: () => ({ food: 1, water: 1, clean: 1 }), getLayout: () => null, getSky: this.getSky, getFloors: () => 1, residents: () => OPENING, giftFor: () => null, event() {}, save() {}, getKeeps: () => day, ...(tins && { getPantry: () => ({ snacks: tins, stock: {}, bedding: 'paper', open: '', grain: 1, keep() {}, say() {} }) }) });
    h.setBedding('paper');
    h.live = true; h.kept = { on: true, type: this.renderer.shadowMap.type, auto: this.renderer.shadowMap.autoUpdate, tone: this.renderer.toneMapping, expo: this.renderer.toneMappingExposure }; h.pack(); return h;
  },
  replay(opts) {
    if (!this.live || this.editing || this.still) return this.film('none', { onCue: opts.onCue });
    const h = this.understudy || this.double(), real = { scene: this.scene, camera: this.camera }; this.understudy = null; h.night = this.night; h.pad = this.pad; h.lite = this.lite; this.stopSound?.('wheel');
    this.stage = h; this.scrim = { t: 0, on: () => { this.shade(0); this.scene = h.scene; this.camera = h.camera; h.cam = null; h.shade(1); this.renderer.shadowMap.needsUpdate = true; } }; // 灯暗一下，换台
    const api = h.film('open', { ...opts, replay: false, onCue: (c) => c.type !== 'end' && opts.onCue?.(c) }), stop = h.reel; let out; const done = new Promise((r) => (out = r));
    const leave = (skipped) => { if (this.stage !== h) return; this.stage = this.scrim = null; Object.assign(this, real); this.shade(skipped ? 0 : 1); this.dawn = skipped ? 0 : 0.45; this.cam = null; h.live = false; h.dispose(); this.renderer.shadowMap.needsUpdate = true; try { opts.onCue?.({ type: 'end', skipped }); } catch (e) { console.error(e); } out({ skipped }); };
    this.stageDone = leave; if (stop) { const end = stop.end; stop.end = (s) => { const w = this.scrim; end(s); if (s) leave(true); else if (w) w.off = 0; }; } else leave(true);
    return { done, skip: () => (stop && !stop.over ? stop.end(true) : leave(true)), release() {}, get secs() { return api.secs; }, get at() { return api.at; }, get over() { return api.over; } };
  },
  // 重看时的每一帧：先暗下去，台上演，演完再暗一下，换回来
  staged(dt) {
    const h = this.stage, w = this.scrim; h.night = this.night; h.pad = this.pad; w.t += dt;
    if (w.on) { this.shade(ease(min(1, w.t / 0.26))); if (w.t < 0.28) return; w.on(); w.on = null; w.t = 0; }
    h.frame(dt); if (w.off === undefined) { if (w.t < 0.6) h.shade(1 - ease(min(1, w.t / 0.45))); return; }
    w.off += dt; h.shade(ease(min(1, w.off / 0.26))); if (w.off > 0.28) this.stageDone(false);
  },
  // 下场、布置、画面丢了：都收好
  strike() { if (this.stage) { this.stage.reel?.end(true); this.stageDone(true); } this.dawn = 0; this.shade(0); this.reel?.end(true); this.release(true, performance.now() < this.evening); this.near?.done(); if (this.packed) this.unpack(); if (this.understudy) { const h = this.understudy; this.understudy = null; h.live = false; h.dispose(); } },

  // —— 灯光 ——
  // 一块盖住全画面的颜色，换场的时候暗一下
  curtain() {
    if (this.veil) return this.veil; const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(.17,.095,.05,k);}' }));
    m.frustumCulled = false; m.renderOrder = 999; m.visible = false; this.scene.add(m); return (this.veil = m);
  },
  shade(k) { if (!k && !this.veil) return; const m = this.curtain(); m.material.uniforms.k.value = k; m.visible = k > 0.003; },
  expose(k) { if (this.live && (k !== 1 || this.exposed)) { this.renderer.toneMappingExposure = 1.12 * k; this.exposed = k !== 1; } },
  *dip(F, swap, out = 0.3, back = 0.5) { for (let t = 0; t < out;) { t += yield; this.shade(ease(min(1, t / out))); } swap(); this.renderer.shadowMap.needsUpdate = true; yield; yield; F.lift = (t) => this.shade(1 - ease(min(1, t / back))); for (let t = 0; t < back;) { t += yield; F.lift(t); } this.shade(0); },

  setNight(on, secs = 1.6) { this.night = on; if (!this.dark) this.mix(null, secs); },
  // 光从现在的样子变成 to（{ dim, gold }，null 就是这会儿该有的白天或夜晚）
  mix(to, secs) { this.mood = to; if (!to) this.evening = 0; const L = (this.light ||= { dim: this.night ? 1 : 0, gold: 0 }); this.sweep = secs > 0 ? { a: { ...L }, t: 0, T: secs, on: this.night } : null; if (!secs) Object.assign(L, this.wantLight()); },
  wantLight() { return this.mood || { dim: this.night ? 1 : 0, gold: 0 }; },
  lighting(dt) {
    if (this.mood && !this.reel && this.held === undefined && performance.now() > (this.evening || 0)) this.mix(null, 1.6); // 傍晚的光没人接着用，就慢慢变回来
    const L = (this.light ||= { ...this.wantLight() }), S = this.sweep, G = this.wantLight(); if (S && !this.mood && S.on !== this.night) this.sweep = null;
    if (this.sweep) { S.t += dt; const e = ease(min(1, S.t / S.T)); L.dim = S.a.dim + (G.dim - S.a.dim) * e; L.gold = S.a.gold + (G.gold - S.a.gold) * e; S.to = G.dim; if (S.t >= S.T) this.sweep = null; }
    else { const q = 1 - exp(-3 * dt); L.dim += (G.dim - L.dim) * q; L.gold += (G.gold - L.gold) * q; if (abs(G.dim - L.dim) < 1e-4) L.dim = G.dim; }
    // 第几盏灯亮到几成：一盏接一盏，u 从 0 到 1 是次序
    const M = this.sweep; this.lampAt = M ? (u) => { const s = clamp((M.t / M.T - 0.28 - 0.5 * u) / 0.22, 0, 1); return M.a.dim + (M.to - M.a.dim) * ease(s); } : () => L.dim; if (this.tuck) this.snuff(dt); return L;
  },

  // —— 取景 ——
  // 从 az、el 看过去，把这些点刚好装进画面。m：上右下左各留出画面的几成
  fit(pts, az, el, m = {}, floor = 2.4) {
    const { t = 0.14, r = 0.1, b = 0.14, l = 0.1 } = m, c = [0, 1, 2].map((k) => (min(...pts.map((p) => p[k])) + max(...pts.map((p) => p[k]))) / 2), ty = tan((this.camera.fov * PI) / 360), tx = (ty * innerWidth) / innerHeight, sa = sin(az), ca = cos(az), se = sin(el), ce = cos(el);
    const P = pts.map((p) => { const X = p[0] - c[0], Y = p[1] - c[1], Z = p[2] - c[2], f = X * sa + Z * ca; return [X * ca - Z * sa, Y * ce - f * se, Y * se + f * ce]; });
    const box = (d) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [u, v, n] of P) { const k = 1 / max(0.4, d - n), x = (u * k) / tx, y = (v * k) / ty; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return [(x1 - x0) / 2, (y1 - y0) / 2, (x1 + x0) / 2, (y1 + y0) / 2]; };
    let lo = floor, hi = 120; for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, e = box(d); if (e[0] > 1 - l - r || e[1] > 1 - t - b) lo = d; else hi = d; } const e = box(hi);
    return { az, el, d: hi, x: c[0], y: c[1], z: c[2], sx: l - r - e[2], sy: b - t - e[3] };
  },
  // 一只鼠四周的一圈点：side 左右、up 上、down 下
  around(p, side = 0.6, up = 0.75, at = p.shown[3]) { const a = this.dolly?.p.az ?? this.view.az, c = cos(a), s = sin(a), y = p.link ? p.shown[2].y : p.c.y; return [[-side, 0], [side, 0], [-side, up], [side, up]].map(([q, h]) => [at.x + q * c, y + h, at.z - q * s]); },
  goalView() { return this.framing(this.view, this.margins()); },
  eyeOf(q) { return { x: q.x + sin(q.az) * cos(q.el) * q.d, y: q.y + sin(q.el) * q.d, z: q.z + cos(q.az) * cos(q.el) * q.d }; },
  // 从这儿看得见 pts 里的几成（没被墙、楼板、家具挡着）
  // mates：这几只要是站在中间，也算挡着
  sight(q, pts, lv = 0, but, mates) {
    const e = this.eyeOf(q), [X0, X1, Z0, Z1] = this.span(0), { LV } = this.plan, u = this.unit; if ((e.x < X0 || e.z < Z0) && e.y < 3) return 0; let n = 0; const rail = lv ? this.yOf(lv) + 0.8 : this.plan.fence ?? RAIL, front = lv ? this.plan.LV[lv].front : Z1, wood = this.type === 'wood' && this.lvs > 1 && e.x > 7.3 ? this.timber() : null; // 从右边看进去，楼梯和柱子会挡在前面
    for (const [x, y, z] of pts) {
      const dx = x - e.x, dy = y - e.y, dz = z - e.z, l = hypot(dx, dy, dz), o = new Vector3(e.x, e.y, e.z), dir = new Vector3(dx / l, dy / l, dz / l); if (this.hid({ origin: o, direction: dir }, l, lv)) continue; if (wood && blocked(wood, o, dir, l - 0.15)) continue;
      if (this.type === 'green' && ribbed(this.lvs, e, [dx, dy, dz])) continue;
      const hit = this.items.some((f) => { if (f === but) return false; const Y = this.yOf(f.lv), [ax, az] = this.local(f, e.x, e.z), [bx, bz] = this.local(f, x, z), h = cast(shapeOf(f), ax, (e.y - Y) / u, az, bx - ax, (y - e.y) / u, bz - az); return h && h.t < 0.97; }); if (hit) continue;
      if (mates?.some((o) => o.circles().some((b) => { const X = b.x - e.x, Y = this.yOf(o.lv) + b.r * 0.9 - e.y, Z = b.z - e.z, k = X * dir.x + Y * dir.y + Z * dir.z; return k > 0 && k < l && hypot(X - k * dir.x, Y - k * dir.y, Z - k * dir.z) < b.r; }))) continue;
      const bar = (t) => { const up = e.y + dy * t - rail; return !(t > 0 && t < 1) || up > 0.12 ? 1 : up > -0.2 ? 0.1 : 0.5; }; n += min(bar(e.z > front ? (e.z - front) / (e.z - z) : 0), bar(!lv && e.x > X1 ? (e.x - X1) / (e.x - x) : 0)); // 正好被前面、右边那道矮围栏的横木挡住最不好，隔着玻璃看也差一点
    }
    return n / pts.length;
  },
  timber() {
    if (this.wood?.t === this.time) return this.wood.L; const L = [], root = this.room.house.root; root.updateWorldMatrix(true, true); root.traverseVisible((o) => { if (o.isMesh && !o.material.transparent) L.push(o); }); this.wood = { t: this.time, L }; return L;
  },
  // 几个方向里挑看得最清楚的；差不多的，靠前的优先
  best(list, shot, pts, lv, but, mates, k = 0.012) { let top = -9, out = list[0]; for (const [i, a] of list.entries()) { if (top >= 1 - k * i) break; /* 后面的再清楚也比不过了 */ const s = this.sight(shot(a), typeof pts === 'function' ? pts(a) : pts, lv, but, mates) - k * i - (a.cost || 0); if (s > top) { top = s; out = a; } } return out; },
  // 屋里那道楼梯前面常摆着吊床、小屋：哪个方向看过去，一路上被挡得最少
  climbView(to, frame) {
    const U = this.links.find((l) => l.to === to).up, P = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((k) => U[Math.round(k * (U.length - 1))]); let best = null, bs = -9;
    for (const [i, el] of [0.26, 0.4, 0.14, 0.54].entries()) for (const [j, a] of [0.22, 0.08, 0.38, -0.08, 0.54, -0.24, 0.7].entries()) { const az = this.legal(a), top = 1 - 0.02 * (i + j); if (top <= bs) continue; let v = top - 1; for (const q of P) v += this.sight(frame(q, az, el), [[q.x, q.y + 0.3, q.z], [q.x + 0.35, q.y + 0.55, q.z]], to - 1) / P.length; if (v > bs) { bs = v; best = { az, el }; } }
    return best;
  },
  legal(az) { return this.lvs > 1 ? clamp(az, -0.35, 1) : clamp(az, -0.3, 1.35); },

  // 头一只上了楼站在哪儿、从哪儿拍：离楼梯口不远、脸朝外、前面没有柱子、吊床、屋檐挡着
  // 一帧只想几毫秒，边跟着它上楼边想，免得镜头卡一下
  *balcony(p, lv, top, tall) {
    const [x0, x1, z0, z1] = this.span(lv), y = this.plan.LV[lv].y, w = tall ? 1.15 : 2, L = [], others = this.pets.filter((o) => o !== p && o.lv === lv), stuff = this.on(lv).map((f) => new Box3().setFromObject(f.group)); let tick = performance.now();
    const shots = (q) => [0.3, 0.46, 0.2].flatMap((el) => [0.12, 0.32, -0.12, 0.55].map((az) => this.fit([[q.x - w, y, q.z], [q.x + w, y, q.z], [q.x - w, y + 1.5, q.z], [q.x + w, y + 1.5, q.z]], az, el, { t: 0.2, b: 0.24, l: 0.04, r: 0.04 }, 5)));
    for (let x = x0 + 0.6; x < x1 - 0.5; x += 0.45) for (let z = z0 + 0.8; z < z1 - 0.4; z += 0.45) { const d = hypot(x - top[0], z - top[2]); if (d < 7 && this.navs[lv].clearance(x, z) > p.r + 0.25) L.push([d + 0.5 * abs(z - z1 + 1.1), { x, z }]); }
    L.sort((a, b) => a[0] - b[0]); let best = null, bs = -9, timber = null;
    for (const [d, at] of L.slice(0, 26)) for (const [i, shot] of shots(at).entries()) {
      if (performance.now() - tick > 3) { yield best; tick = performance.now(); }
      const c = cos(shot.az), s = sin(shot.az), f = p.front, face = [[0, 0.5], [0, 0.75], [0.3, 0.5], [-0.3, 0.5], [0, 0.2]].map(([o, h]) => [at.x + o * c + f * s, y + h, at.z - o * s + f * c]), base = 1 - 0.05 * d - 0.012 * i; if (base <= bs) continue;
      let v = this.sight(shot, face, lv, undefined, others) + base - 1; if (v <= bs) continue; const e = this.eyeOf(shot), o = new Vector3(e.x, e.y, e.z), wood = (timber ||= this.timber()); let shut = 0;
      for (const q of face) { const dir = new Vector3(q[0], q[1], q[2]).sub(o), l = dir.length(); probe.set(o, dir.divideScalar(l)); probe.far = l - 0.15; if (stuff.some((b) => probe.ray.intersectBox(b, spare)?.distanceTo(o) < probe.far) || probe.intersectObjects(wood, false).length) shut++; } v -= (0.8 * shut) / face.length; if (v > bs) { bs = v; best = { at, shot }; }
    }
    return best;
  },
  // 从屋里走过要停的几站：一层楼一站；只有一层的，左右两站。每站框住那儿的几只，最多 wide 半宽
  // 一段一段看：有几层走几层，只有一层就左右各一段。可可那一段留到最后
  parts() { const one = this.lvs < 2, of = (p) => (one ? +(p.c.x >= 0) : p.link ? -1 : p.lv), n = one ? 2 : this.lvs, L = [...Array(n).keys()].filter((l) => this.pets.some((p) => of(p) === l)), K = this.pets.find((p) => p.index === 5), k = K && !K.link ? of(K) : -1; return { of, K, L: [...L.filter((l) => l !== k), ...L.filter((l) => l === k)] }; },
  able(p) { return !p.asleep && !p.busy && !p.link && !p.queue && !p.fond && !p.inside && !p.duet && p.mode !== 'wheel' && !p.lean && !p.held && !p.denned; },
  // 这一刻画面里看不看得见谁的脑袋
  faced(lv) { const o = spare; return this.pets.some((p) => { if (p.lv !== lv || !p.rig.group.visible) return false; const h = p.rig.joint[4], [x, y] = this.screen(o.copy(h)); return x > innerWidth * 0.16 && x < innerWidth * 0.84 && y > innerHeight * 0.08 && y < innerHeight * 0.9 && this.sight(this.dolly.p, [[h.x, h.y + 0.1, h.z], [h.x, h.y - 0.15, h.z]], lv, p.slot?.f) > 0.4; }); },
  // 这一段停在哪儿、从哪个方向看：脸看得见的越多越好，别被柱子、栏杆、别的鼠挡着
  // 要看的方向多，一帧只想几毫秒，边放边想
  *halt(l, { of, K }, wide, had) {
    let tick = performance.now();
    const one = this.lvs < 2, lv = one ? 0 : l, y = this.plan.LV[lv].y, tall = upright(), w = tall ? wide * 0.55 : wide * 0.85, all = this.pets.filter((p) => of(p) === l), must = K && of(K) === l && !K.duet && !K.queue && K.mode !== 'track' ? K : null, P = tall ? { t: 0.2, b: 0.24, l: 0.04, r: 0.04 } : { t: 0.14, b: 0.18, l: 0.08, r: 0.08 }; if (!all.length) return null;
    const shot = (c, az, el) => this.fit([[-w, 0], [w, 0], [-w, 1.7], [w, 1.7]].map(([o, h]) => [c.x + o, y + h, c.z]), az, el, P, 5), near = (c) => all.filter((q) => abs(q.c.x - c.x) < w * (tall ? 0.62 : 0.8) && abs(q.c.z - c.z) < 2.2);
    const at = []; for (const p of all) for (const q of all) if (q.index >= p.index) { const c = { x: (p.c.x + q.c.x) / 2, z: (p.c.z + q.c.z) / 2 }, G = near(c); if (G.includes(p) && G.includes(q) && (!must || G.includes(must))) at.push({ c, G }); }
    let best = null, bs = -9; const wood = this.type === 'wood' && this.lvs > 1 ? this.timber() : [];
    for (const { c, G } of at.sort((a, b) => b.G.length - a.G.length).slice(0, 8)) for (const [i, [a, up]] of (one ? [[0.4], [0.15], [0.65], [-0.1], [0.4, 0.74], [0.05, 0.74], [0.8, 0.6]] : [[0.4, 0.36], [0.15, 0.36], [0.65, 0.36], [-0.1, 0.36], [0.3, 0.54], [0, 0.54], [0.55, 0.22], [0.1, 0.22]] /* 高一点、低一点，栏杆就不横在脸上 */).entries()) {
      const az = this.legal(a), el = up ?? clamp(atan2(RAIL, max(0.3, this.span(0)[3] - c.z)), 0.36, 0.58), g = shot(c, az, el), e = this.eyeOf(g), o = new Vector3(e.x, e.y, e.z); let v = -0.03 * i; if (had?.size) v -= (0.6 * G.filter((p) => had.has(p)).length) / G.length;
      for (const p of G) {
        if (performance.now() - tick > 5) { yield; tick = performance.now(); } const h = p.rig.joint[4], f = p.rig.fwd[4], dx = e.x - h.x, dz = e.z - h.z, turn = this.able(p) ? 1 : clamp((f.x * dx + f.z * dz) / hypot(dx, dz) + 0.4, 0, 1), dir = new Vector3(h.x, h.y, h.z).sub(o), d = dir.length(); probe.set(o, dir.divideScalar(d)); probe.far = d - 0.15; let post = wood.length && probe.intersectObjects(wood, false).length;
        if (wood.length && !post) { const e = this.eyeOf(shot(c, this.legal(az + 0.09), el)), f = this.eyeOf(shot(c, this.legal(az - 0.09), el)); for (const q of [e, f]) { const from = new Vector3(q.x, q.y, q.z), to = new Vector3(h.x, h.y, h.z).sub(from), l = to.length(); probe.set(from, to.divideScalar(l)); probe.far = l - 0.15; if (!post && probe.intersectObjects(wood, false).length) post = 1; } } // 镜头慢慢横移的这一路，柱子都别从脸前面过
        const seen = post ? 0.1 : this.sight(g, [[h.x, h.y + 0.1, h.z], [h.x, h.y - 0.15, h.z]], lv, p.slot?.f, G.filter((q) => q !== p)); v += seen * turn * (p.asleep ? 0.5 : this.able(p) ? 1 : p.duet || p.queue || p.mode === 'track' ? 0.45 : 0.8) /* 正跑着的一会儿就不在这儿了 */ * (p === must ? 3 : 1) * (1 - 0.4 * min(1, abs((h.x - c.x) * cos(az) - (h.z - c.z) * sin(az)) / w)); // 脸靠中间的更好：别两头各站一只、当中空着
      }
      if (v <= bs) continue; for (const [o1, h1] of [[-0.8, 0.3], [-0.4, 1.3], [0, 0.6], [0.4, 1.3], [0.8, 0.3]]) { const dir = new Vector3(c.x + o1 * w * cos(az), y + h1, c.z - o1 * w * sin(az)).sub(o), d = dir.length(); probe.set(o, dir.divideScalar(d)); probe.far = d * 0.8; if (wood.length && probe.intersectObjects(wood, false).length) v -= 0.25; } // 柱子、屋檐别占着画面
      if (v > bs) { bs = v; best = { l, lv, v, c, az, el, G, shot }; }
    }
    return best;
  },
  // 快要加楼了：先有一只溜达到楼梯脚那儿等着，占着地方的让一让。还在走就回 true，最多等几秒，到了再开始搭
  muster() {
    if (this.data.solo || !this.live || this.still) return false; const next = this.plan.links.find((l) => l.min > this.lvs), { from, line } = next || {}; if (!line || from >= this.lvs) return false; const up = line.map(([x, , z]) => ({ x, z })), S = up[0];
    if (!this.keen || this.time > this.keen.till + 25) {
      const p = this.pets.filter((q) => q.lv === from && q.k > 0.85 && this.idler(q) && !q.denned && !q.over).map((q) => [hypot(q.c.x - S.x, q.c.z - S.z) + (q.nav.path(q.c, S, q.r + 0.06) ? 0 : 5), q]).sort((a, b) => a[0] - b[0])[0]?.[1];
      // 二楼上一只都没有：先叫一只上来，不然三楼搭好了没有谁去
      // 侧屋的门在屋子另一头，底下的正忙着：等一会儿，等哪只空下来先走过去
      if (!p && next.to === this.plan.wing && this.pets.some((q) => q.lv === from && !q.asleep)) { this.hoped ??= this.time; if (this.time - this.hoped < 4) return true; } this.hoped = null;
      if (!p) { if (!from || this.pets.some((q) => q.lv === from)) return false; const L = this.mouth({ lv: from - 1, c: S }, from), g = this.pets.filter((q) => q.lv === from - 1 && q.k > 0.85 && this.idler(q) && !q.denned && !q.over).map((q) => [q.wayTo(L), q]).filter(([d]) => d < 1e3).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!g) return false; this.keen = { p: g, till: this.time + 22, there: false, below: true }; g.interrupt(g.early(up, this.keen, from), 'explore'); return true; }
      this.keen = { p, till: this.time + (next.to === this.plan.wing ? 9 : 7), there: false }; p.interrupt(p.early(up, this.keen), 'explore');
    }
    const { p, till, there, below } = this.keen; if (this.time > till || p.asleep || p.fond) return false; if (p.lv !== from) return !!below && p.doing === 'explore';
    // 楼梯脚是个死角：谁站在里头，来的那只就把它堵住了，两只都动不了。先腾空，也等楼梯上的走完，再开始搭
    const inside = this.pets.filter((o) => o !== p && o.stands(from) && !o.asleep && o.circles().some((c) => hypot(c.x - S.x, c.z - S.z) < c.r + p.r + 1.1)); for (const o of inside) o.makeWay(this, p, S);
    return !there || inside.some((o) => o.onFloor && !o.slot) || this.links.some((l) => l.riders.length);
  },
  // 楼梯脚跟前歇着的、半路上挡着的请让一让，给头一个上楼的腾出地方
  clearStairs(p, to) {
    const up = this.links.find((l) => l.to === to)?.up; if (!up) return; const S = up[0], ahead = p.mode === 'track' ? p.inFront() : [];
    for (const o of this.pets) if (o !== p && o.stands(p.lv) && !o.asleep && !o.link && (ahead.includes(o) || o.circles().some((c) => up.slice(0, 9).some((q) => hypot(c.x - q.x, c.z - q.z) < c.r + p.r + 0.35)))) o.makeWay(this, p, ahead.includes(o) ? p.shown[4] : S);
  },
  // 站在纸箱（连同箱口外面那一块）和镜头中间，会挡着画面
  // 镜头跟前竖着几样东西：水壶、跑轮、小屋这些会把半个画面占掉
  props(az, q, w = 1.5) { const u = this.unit; return this.items.filter((o) => { if (o.lv || o.key === 'bowl' || o.key === 'bed' || o.key === 'sand' || (o.high ??= new Box3().setFromObject(o.group).max.y / u) < 0.8) return false; const s = (o.x - q.x) * cos(az) - (o.z - q.z) * sin(az), a = (o.x - q.x) * sin(az) + (o.z - q.z) * cos(az); return abs(s) < w * u && a > 0.3 * u && a < 6 * u; }).length; },
  inWay(J, az, E, q, pad = 0) {
    const f = J.box, u = this.unit, side = (a, b) => (a.x - b.x) * cos(az) - (a.z - b.z) * sin(az), ahead = (a) => (q.x - a.x) * sin(az) + (q.z - a.z) * cos(az), m = side(f, E), s = side(q, E); // side：在画面里偏左还是偏右；ahead：离镜头近多少
    const l = J.lens, n = l && (q.x - l.x) * sin(az) + (q.z - l.z) * cos(az); if (l && n > 1.5 * u && n < l.d + 0.4 && abs((q.x - l.x) * cos(az) - (q.z - l.z) * sin(az)) < (l.d - n) * l.tx + 0.5 + pad) return true; // 贴着镜头的，占着一个角也不行：一个屁股能盖掉小半个画面
    return s > min(m, 0) - 1.2 * u - pad && s < max(m, 0) + 1.2 * u + pad && min(ahead(E), ahead(f)) > 0.4 * u && ahead(E) < 6 * u;
  },
  // 挡着的请到两边去
  clearView(J, az, E) {
    const f = J.box, block = J.to ? [] : this.blocking(f);
    for (const o of this.pets) {
      if (o === J.p || o.lv || o.link || o.asleep || o.busy || o.queue || o.fond || (o.doing === 'offstage' && (o.mode !== 'still' || o.lived < 1.6)) || !(block.includes(o) || o.circles().some((c) => this.inWay(J, az, E, c, c.r * 0.5)))) continue;
      const spots = []; for (let i = 0; i < 90; i++) { const a = random() * 6.28, l = range(0.8, 5), q = { x: o.c.x + sin(a) * l, z: o.c.z + cos(a) * l }; if (this.inWay(J, az, E, q, 1) || rectDistance(this.apron(f), q.x, q.z) < 1 || this.navs[0].clearance(q.x, q.z) < o.r + 0.08 || !this.clearOf(o, q.x, q.z)) continue; spots.push([l, q]); }
      spots.sort((a, b) => a[0] - b[0]); const walls = this.pets.filter((q) => q !== o && q.stands(0)).flatMap((q) => q.circles()), way = (L) => spots.slice(0, 8).find(([, q]) => this.navs[0].path(o.c, q, o.r + 0.06, L)), best = (way(walls) || way())?.[1]; // 走得到的才算
      if (best) o.interrupt(o.offStage(best, E), 'offstage');
    }
  },
  // 最后那张照片：醒着的都朝你看。portrait 另摆一个镜头，屋子放正、凑近，画一张 4:3 的，屏幕上的画面不动
  regard() { for (const p of this.pets) if (this.able(p)) p.interrupt(p.pose4(), 'gaze'); },
  portrait(W = 1600, H = 1200) {
    const r = this.renderer, c = this.camera, size = r.getSize(new Vector2()), k = r.getPixelRatio(), out = document.createElement('canvas'); out.width = W; out.height = H;
    const v = !this.flat ? { ...houseView(this.plan, this.lvs, 'house', null, W, H), az: 0.24, el: 0.24 } : { ...this.view, az: 0.3, el: 0.62, zoom: 1, x: 0, z: this.mid }, q = this.framing(v, { t: H * 0.05, r: W * 0.03, b: H * 0.13, l: W * 0.03 }, W, H);
    try {
      r.setPixelRatio(1); r.setSize(W, H, false); c.aspect = W / H; c.setViewOffset(W, H, (-q.sx * W) / 2, (q.sy * H) / 2, W, H); const e = this.eyeOf(q); c.position.set(e.x, e.y, e.z); c.lookAt(q.x, q.y, q.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); if (!this.flat) haze(this.scene, q.d); this.groom(H);
      r.render(this.scene, c); out.getContext('2d').drawImage(r.domElement, 0, 0);
    } finally { r.setPixelRatio(k); r.setSize(size.x, size.y, false); this.frameCamera(0); this.groom(); r.render(this.scene, c); }
    return out;
  },
  viewKey() { const v = this.view; return [v.az, v.el, v.zoom, v.x, v.y, v.z, v.mode, v.lv, v.follow?.index].join(); },

  // 仓鼠家那一小段要看得见它：躲在木头后面、睡在屋里的，趁还没挪过来先请到空地上
  pose1() {
    const p = this.pets[0], u = this.unit; if (!p || this.posed > this.time - 6) return; this.posed = this.time; const see = (q) => this.sight(this.fit([[q.x - 1.1 * u, 0, q.z], [q.x + 1.1 * u, 0, q.z], [q.x, 1.2 * u, q.z]], 0.4, 0.5), [-0.35, 0, 0.35].flatMap((o) => [[q.x + o * u, 0.15 * u, q.z], [q.x + o * u, 0.55 * u, q.z]]), 0);
    if (p.asleep && !p.inside && !p.busy && !p.slot && see(p.c) > 0.95) return; const [W, D] = this.size, L = [];
    for (let x = -0.36 * W; x <= 0.36 * W; x += 0.3) for (let z = -0.3 * D; z <= 0.3 * D; z += 0.3) if (this.navs[0].clearance(x, z) > 0.75 * p.k) L.push({ x, z, s: hypot(x, z - 0.05 * D) - 1.2 * min(this.navs[0].clearance(x, z), 1.6 * p.k) }); L.sort((a, b) => a.s - b.s);
    const s = L.slice(0, 60).find((q) => see(q) > 0.95) || L[0]; if (!s) return; p.evict(0); p.swap(p.onStage()); p.stand(s.x, s.z, 0.65); p.staged = this.time;
  },

  // —— 凑近、拉远 ——
  // 特写里脑袋差不多在这儿
  closeRect(p) { const w = innerWidth, h = innerHeight, s = min(0.465 * h, 0.425 * w) * (p.pet.hamster ? 0.94 : 1); return { x: w * 0.4 - s / 2, y: h * (upright() ? 0.44 : 0.47) - s / 2, w: s, h: s }; },
  headAt(p) { const f = p.inside && p.slot?.f, j = p.rig.joint[4], y = p.rig.fwd[4], k = p.k; return f?.group.userData.lid && !(f.open > 0.5) ? { x: f.x, y: this.yOf(f.lv) + 0.9 * this.unit, z: f.z, r: 0.8 * this.unit } : { x: j.x + y.x * 0.2 * k, y: j.y + 0.04 * k, z: j.z + y.z * 0.2 * k, r: 0.36 * k }; },
  headRect(p) { return this.spotRect(this.headAt(p)); },
  // 脸连耳朵在屏幕上占多大；躲在盖着的屋子里看不见，就没有
  faceRect(p) {
    const f = p.inside && p.slot?.f; if (f?.group.userData.lid && !(f.open > 0.5)) return null; const s = p.pet.body, { z, w, h } = s.ear, low = p.pet.dumbo, top = s.kind === 'rat' ? 0.68 : 0.6, X = 0.29 + (low ? 1.7 * h : 1.1 * w), Y = low ? top : top + 1.4 * h, m = s.eye.z; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of [[0, s.nose.y, s.nose.z], [0, 0.14, m], [-0.27, 0.36, m - 0.08], [0.27, 0.36, m - 0.08], [0, top + 0.02, z], [-X, Y, z], [X, Y, z]]) { const [x, y] = this.screen(p.rig.headPoint(...q, spare)); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  },
  spotRect(q) { const [x, y] = this.screen(new Vector3(q.x, q.y, q.z)), l = hypot(this.camera.position.x - q.x, this.camera.position.y - q.y, this.camera.position.z - q.z), r = (q.r / l / tan((this.camera.fov * PI) / 360)) * (innerHeight / 2); return { x: x - r, y: y - r, w: 2 * r, h: 2 * r }; },
  // 脑袋对准 rect 的镜头。k：先到几成大，剩下的交给定格去放大
  headShot(p, rect, k, { az, el }) {
    const q = this.headAt(p), ty = tan((this.camera.fov * PI) / 360), d = max(2.2, q.r / ((rect.w * k) / innerHeight) / ty), w = innerWidth, h = innerHeight, cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    return { az, el, d, x: q.x, y: q.y, z: q.z, sx: (cx / w) * 2 - 1, sy: 1 - (cy / h) * 2 };
  },
  zoomTo(i, secs = 0.36, rect) { return this.zoom(i, secs, rect, true); },
  zoomFrom(i, secs = 0.8, rect) { return this.zoom(i, secs, rect, false); },
  zoom(i, secs, rect, closer) {
    const p = this.pets.find((q) => q.index === i), out = (r) => Object.assign(Promise.resolve({ rect: r }), { rect: r }); this.near?.done(); if (!p || !this.live) return out(null);
    this.reel?.end(true); this.release(true); rect ||= this.closeRect(p); this.cam ||= this.goalView(); const now = this.cam.az, want = p.asleep || p.inside ? now : now + clamp(wrap(p.shown[4].x === p.shown[2].x ? 0 : atan2(p.shown[4].x - p.shown[2].x, p.shown[4].z - p.shown[2].z) + 0.5 - now), -0.55, 0.55);
    const q = this.headAt(p), pts = [[q.x, q.y + 0.1, q.z], [q.x - 0.16, q.y, q.z], [q.x + 0.16, q.y, q.z], [q.x, q.y - 0.1, q.z]], tilt = clamp(this.cam.el, 0.3, 0.52), A = this.best([tilt, 0.66, 0.8].flatMap((el) => [want, now, now + 0.35, now - 0.35, now + 0.7, now - 0.7].map((a) => ({ az: this.legal(a), el }))), (a) => this.headShot(p, rect, 0.72, a), pts, p.lv, p.inside ? p.slot?.f : undefined, closer ? undefined : this.pets.filter((o) => o !== p && o.lv === p.lv && o.rig.group.visible), 0.006), shot = () => this.headShot(p, rect, 0.72, A), still = this.still || !secs;
    if (closer && !p.busy && !p.asleep && !p.inside && !p.fond && !p.link && !p.lean) { p.release(); p.swap(p.noticed()); } else if (closer) p.lookAt = this.eye();
    const go = () => { const end = shot(); if (closer) { this.dolly = new Dolly(still ? end : this.cam); this.dolly.go(shot, still ? 0 : secs); } else { this.cam = end; this.dolly = new Dolly(end); this.dolly.go(null, still ? 0 : secs); } }; go();
    if (!closer) this.frameCamera(0); const first = this.headRect(p); let done; const pr = new Promise((r) => (done = r));
    this.near = { p, left: still ? 0 : secs, done: () => { if (!this.near) return; this.near = null; if (!closer) this.dolly = null; else if (still) this.frameCamera(0); done({ rect: closer ? this.headRect(p) : first }); } }; if (still) this.near.done(); pr.rect = closer ? rect : first; return pr;
  },
  // 推近之后又不进特写了

  // —— 开场用的大纸箱 ——
  crateSpot() {
    const f = { key: 'crate', def: CRATE, x: 0, z: 0, r: 0, a: 0 }, L = []; for (let x = -4; x <= 4; x += 0.25) for (let z = -2.75; z <= -0.25; z += 0.25) L.push([abs(x - 0.75) + 1.5 * abs(z + 0.75), x, z]); L.sort((a, b) => a[0] - b[0]);
    const good = []; // 先要前面整片都空的，再要正前方空的
    for (const wide of [[-1.7, -0.85, 0, 0.85, 1.7], [0]]) for (const [, x, z] of L) { f.x = x; f.z = z; if (!this.overlaps(f) && [1.6, 2.3, 3].every((d) => wide.every((o) => this.nav.clearance(x + o, z + d) > (o ? 0.42 : 0.75)))) good.push([x, z]); }
    // 看看五只各自站开以后哪处最舒展
    let best = null, bs = 1e9; for (const [n, [x, z]] of good.slice(0, 36).entries()) { f.x = x; f.z = z; f.marks = null; this.markOf(this.pets[0], f); if (f.cost + 0.04 * n < bs) { bs = f.cost + 0.04 * n; best = { ...f }; } } return best;
  },
  // 把五只都装进箱子
  pack() {
    if (this.packed) return true; if (this.box) this.dropBox(); const f = this.crateSpot(); if (!f) return false;
    f.group = makeFurniture('crate', this.unit); f.group.rotation.order = 'YXZ'; f.spots = f.def.spots; Object.assign(f, { t: 0, stir: 0, next: 1.2, drop: 0, nosy: 1e9, crate: true }); this.scene.add(f.group); this.box = f; this.sync(f); this.refresh(); this.packed = f;
    for (const p of this.pets) { p.release(); p.busy = false; p.inside = p.shed = p.cup = null; p.swap(p.boxed()); p.cast = true; p.busy = true; p.rig.group.visible = false; p.status = '在大纸箱里'; } return true;
  },
  // 箱子收走，还没出来的直接站到自己的位置上
  unpack() {
    const f = this.packed; if (!f) return; this.packed = null; if (this.box === f) this.dropBox();
    for (const p of this.pets) if (p.busy || !p.rig.group.visible) { const m = this.markOf(p, f); p.busy = false; p.swap(p.onMark()); p.cast = false; p.stand(m.x, m.z, m.h); p.script = p.live(); }
  },
  // 各自站哪儿，一次定好：可可在最前面，别的不挡着它，也不站在碗里
  markOf(p, f) {
    if (f.marks) return f.marks.get(p) || f.marks.values().next().value; f.marks = new Map(); f.cost = 0; const order = [...this.pets].sort((a, b) => OPENING.indexOf(b.index) - OPENING.indexOf(a.index)), hero = order[0]; let H, lens; // whole：可可的特写里，别的要么整只在，要么整只不在，别切一半
    for (const q of order) {
      const w = this.wish(q, f), whole = H && ((m) => { let c = 0; for (const o of [-q.rump * 0.6, 0, q.front]) { const X = m.x + sin(m.h) * o - lens.x, Z = m.z + cos(m.h) * o - lens.z, n = lens.d - (X * 0.296 + Z * 0.955) * 0.88, u = (X * 0.955 - Z * 0.296) / n / lens.tx, r = 0.55 / n / lens.tx; if (n < 0.5) { c += 6; continue; } const over = clamp((abs(u) + r - 1) / (2 * r), 0, 1); c = max(c, min(over, 1 - over)); } return 20 * c; }), ok = (x, z) => (this.navs[0].clearance(x, z) > q.r + 0.12 ? 0 : 6) + (z < f.z + 1.95 ? 9 : 0) + [...f.marks.values()].reduce((s, o) => s + 5 * max(0, 1.35 - hypot(o.x - x, o.z - z)), 0) + (H && abs(0.955 * (x - H.x) - 0.296 * (z - H.z)) < 2.1 && 0.296 * (x - H.x) + 0.955 * (z - H.z) > -0.45 ? 5 : 0); const lane = (a, b) => { const ax = f.x + a.x0, az = f.z + 2, dx = a.x - ax, dz = a.z - az, t = clamp(((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz + 1e-6), 0, 1); return max(0, 1.05 - hypot(ax + t * dx - b.x, az + t * dz - b.z)); }, late = (a, b) => OPENING.indexOf(a.index) > OPENING.indexOf(b.index); let best = w, bs = 1e9; // lane：后出来的不从先站好的身上踩过去
      for (let i = -6; i <= 6; i++) for (let j = -4; j <= 3; j++) { const x = w.x + i * 0.25, z = w.z + j * 0.25, m = { ...w, x, z }, s = ok(x, z) + 1.2 * hypot(x - w.x, z - w.z) + [...f.marks].reduce((n, [o, a]) => n + 6 * (late(q, o) ? lane(m, a) : lane(a, m)), 0) + (whole ? whole(m) : 0); if (s < bs) { bs = s; best = m; } }
      f.marks.set(q, best); f.cost += bs; if (q === hero) { H = best; const g = this.heroShot(H); lens = { x: g.x, z: g.z, d: g.d, tx: (tan((this.camera.fov * PI) / 360) * innerWidth) / innerHeight }; }
    }
    return f.marks.get(p);
  },
  // 可可站起来看你的那个镜头
  heroShot(m) { const tall = upright(), el = clamp(atan2(1.3, this.mid + this.size[1] / 2 - m.z), 0.3, 0.6); /* 抬高到矮围栏不挡脸 */ return this.fit([[m.x - 0.75, 0, m.z], [m.x + 0.75, 0, m.z], [m.x - 0.75, 1.35, m.z], [m.x + 0.75, 1.35, m.z]], 0.3, el, tall ? { t: 0.3, b: 0.3, l: 0.08, r: 0.08 } : { t: 0.17, b: 0.2 }); },
  wish(p, f) {
    const n = OPENING.indexOf(p.index), [x, z, h] = [[-2.6, 2.7, 0.35], [3.2, 2.7, -0.15], [-1.5, 2.1, 0.25], [2, 2.45, -0.1], [0.15, 3.2, 0.12]][n < 0 ? 0 : n], s = upright() ? 0.8 : 1;
    return { x: clamp(f.x + x * s, -this.size[0] / 2 + 0.9, this.size[0] / 2 - 0.9), z: min(f.z + z, this.mid + this.size[1] / 2 - 1.15), h: 0.22 + h, x0: clamp(x, -0.5, 0.5) };
  },
};

const wait = function* (t, each) { for (let q = 0; q < t;) { const dt = yield; q += dt; each?.(q, dt); } };

const reels = {
  // —— 开场 ——
  *open(F) {
    F.secs = 12; const H = this; F.close = () => { H.unpack(); for (const p of H.pets) p.cast = false; H.lookAround(); };
    if (H.shot) H.shot = null; if (!H.packed) { yield* H.dip(F, () => { if (!H.pack()) throw new Error('no room for the crate'); }, 0.25, 0.45); } else yield;
    const f = H.box, cast = OPENING.map((i) => H.pets.find((p) => p.index === i)).filter(Boolean), marks = new Map(cast.map((p) => [p, H.markOf(p, f)])), coco = cast[cast.length - 1], tall = upright(); f.next = 1e9;
    const bowl = H.items.find((o) => o.key === 'bowl'); F.things = () => [H.spotRect({ x: f.x + 0.75, y: 0.25, z: f.z + 1, r: 0.35 }), ...(bowl ? [H.spotRect({ x: bowl.x, y: 0.2, z: bowl.z, r: 0.6 })] : [])]; // 收件单、粮碗
    const crate = [[f.x - 1.3, 0, f.z + 1], [f.x + 1.3, 0, f.z + 1], [f.x - 1.3, 1.7, f.z + 1], [f.x + 1.3, 1.7, f.z + 1]], near = H.fit(crate, 0.2, 0.36, tall ? { t: 0.3, b: 0.3, l: 0.06, r: 0.06 } : { t: 0.2, b: 0.2 });
    F.go(near, 2); yield* wait(0.45); f.stir = 0.7; F.cue('sound', { kind: 'rustle', gain: 0.5 }); yield* wait(0.6); f.stir = 0.5; F.cue('sound', { kind: 'rustle', gain: 0.4 }); yield* wait(0.3);
    F.cue('sound', { kind: 'paper', gain: 0.5 }); yield* wait(0.34, (t) => (f.open = ease(min(1, t / 0.32)))); f.open = 1;
    // 头一只先探头看够了，后面的一只接一只往外跳
    const out = (p, look) => { const n = cast[cast.indexOf(p) + 1], m = n && marks.get(n); F.soon = m && { x: f.x + m.x0, y: 1.25, z: f.z + 0.2, r: 0.45 }; p.busy = false; p.swap(p.popOut(f, marks.get(p), look, F)); p.cast = true; p.busy = true; };
    out(cast[0], 1); yield* wait(1.8);
    const all = () => H.fit([...cast.slice(0, 4).map((p) => { const m = marks.get(p); return [m.x + Math.sign(m.x - f.x) * 0.5, 0.1, m.z]; }), [f.x - 1.2, 1.5, f.z], [f.x + 1.2, 1.5, f.z], [f.x, 0, marks.get(coco).z + 0.4]], 0.24, tall ? 0.72 : 0.5, tall ? { t: 0.3, b: 0.16, l: 0.03, r: 0.03 } : { t: 0.1, b: 0.12, l: 0.06, r: 0.06 });
    F.go(all(), 2.6); for (const p of cast.slice(1, -1)) { yield* wait(p === cast[1] ? 0.25 : 0.92); out(p, 0); }
    yield* wait(0.92); out(coco, 2); const goal = marks.get(coco); yield* wait(1.1);
    // 可可走到最前面，镜头迎上去
    F.go(() => H.heroShot(goal), 2);
    yield* wait(2.95); f.up = 1e-3; F.cue('sound', { kind: 'paper', gain: 0.3 }); F.go(null, 1.5); yield* wait(1.5);
  },

  // —— 新朋友 ——
  *join(F) {
    const H = this, { i } = F.opts, solo = H.data.solo; F.secs = solo ? 7.5 : 7; let there; H.join(i).then(() => (there = true)); const J = H.joining; H.shot = null; if (!J) { yield; return; } J.quick = true;
    F.close = (skipped) => { J.wait4 = false; J.next = H.time + 0.2; if (!skipped || H.joining !== J) return; J.arrived(); };
    const { p, box: f } = J, u = H.unit, E = f.land || toWorld(f, u, 0, 1.77 + (p.rump + 0.1) / u), y = f.y || 0, tall = upright(), side = tall ? { t: 0.24, b: 0.32, l: 0.06, r: 0.06 } : { t: 0.17, b: 0.22, l: 0.12, r: 0.12 };
    const over = (o, h) => { const q = toWorld(f, u, o, 1.3); return [q.x, y + h * u, q.z]; }; // 它扒着箱沿往外探，脑袋伸到箱子外面这么远：竖着的手机上不算进来，脸就出了画面
    const pts = [over(-0.3, 1.3), over(0.3, 1.3), over(0, 0.75), [f.x - 0.85 * u, y, f.z], [f.x + 0.85 * u, y, f.z], [f.x, y + 1.75 * u, f.z], [f.x, y, f.z - 0.7 * u], [f.x, y, f.z + 0.7 * u]], lens = (q) => ({ x: q.x, z: q.z, d: q.d * cos(q.el), tx: (tan((H.camera.fov * PI) / 360) * innerWidth) / innerHeight }), face = f.out ? H.facing() : f.a + wrap(H.facing() - f.a) * 0.45, L = [0.27, 0.45, 0.62, 0.85].flatMap((el) => [face, f.a + 0.4, f.a - 0.4, H.facing(), 0.2, 0.7, -0.2, 0, 1].map((a) => ({ az: H.legal(wrap(a)), el }))), see = (q, w, h) => { const c = cos(H.facing()), s = sin(H.facing()); return [[0, 1], [0, 0.45], [w, 0.6], [-w, 0.6], [w * 0.45, 0.95], [-w * 0.45, 0.95], [0, 0.8]].map(([o, k]) => [q.x + o * c, h * k, q.z - o * s]); };
    const mates = H.pets.filter((o) => o !== p && !o.lv && !o.link); for (const a of L) J.lens = lens(H.fit(pts, a.az, a.el, side)), a.cost = (solo || tall ? 0.3 : 0.2) * (1 - cos(a.az - f.a)) + (solo && !tall && a.el < 0.4 ? 0.12 : 0) /* 仓鼠矮，太平了箱沿挡脸 */ + mates.reduce((n, o) => n + (H.inWay(J, a.az, E, o.c, 0.3) ? (o.asleep || o.busy ? 0.3 : 0.1) : 0), 0) + 0.18 * max(H.props(a.az, f), H.props(a.az, E)); // 跟前少站几只的那一边
    let A = H.best(L, (a) => H.fit(pts, a.az, a.el, side), [...see(f, 0.4 * u, y + 1.5 * u), ...see(E, 0.3 * u, 0.7 * u), over(-0.25, 1.35), over(0.25, 1.35), over(0, 1.35), over(-0.25, 1.05), over(0.25, 1.05), over(0, 1.05)], 0, undefined, mates.filter((o) => o.asleep || o.busy)); J.lens = lens(H.fit(pts, A.az, A.el, side)); J.wait4 = true; H.gather(J, (q) => !H.inWay(J, A.az, E, q, 0.5) && rectDistance(H.apron(f), q.x, q.z) > 0.6); H.clearView(J, A.az, E);
    if (solo) { H.expose(0.3); F.cue('sound', { kind: 'place', gain: 0.25 }); } const lamp = (t) => { if (solo && t < 1.25) H.expose(0.3 + 0.7 * ease(clamp((t - 0.35) / 0.8, 0, 1))); };
    // 脸朝着镜头、在画面里，才写名字
    const shown = () => { const h = p.rig.joint[4], q = p.rig.fwd[4], e = H.eyeOf(H.dolly.p), dx = e.x - h.x, dz = e.z - h.z, [x, z] = H.screen(spare.copy(h)); return p.rig.group.visible && (q.x * dx + q.z * dz) / hypot(dx, dz) > 0.25 && x > innerWidth * 0.08 && x < innerWidth * 0.92 && z > innerHeight * 0.06 && z < innerHeight * 0.94; };
    const low = H.fit(pts, A.az, A.el, side); F.go((_, t) => ({ ...low, d: low.d * (1 - 0.03 * min(3, t)) }), 1.3); let t = 0, sweep = 0, peek = 0, near = false; const spot = new Vector3(E.x, 0, E.z);
    while (!there && !J.out && F.at < (f.far ? 13.5 : 8.4)) { // 再磨蹭也就这么长，后面的它自己接着走
      const dt = yield; t += dt; lamp(t); if ((sweep -= dt) < 0) { sweep = 0.3; H.clearView(J, A.az, E); } // 路过的也别从镜头前面走 // 箱口一直留着空，别等它要出来了才让
      if (f.open === 1 && peek < 9 && (peek += dt) > 0.5 && shown()) { peek = 9; F.name(p, 2.3); } // 扒着箱沿、脸朝外的时候写名字，看得最清楚
      if (!near && (J.rest || (solo && f.down > 0))) { // 仓鼠一溜烟就出来了，箱口一放倒镜头就先过去
        const rest = J.rest || E;
        // 它要站的那儿，从哪边看没有东西挡着；转过来脸会再往前一点，也得看得见
        near = true; const M = [0.36, 0.5, 0.64, 0.78, 0.92, 1.06].flatMap((el) => [0, 0.2, -0.2, 0.4, -0.4, 0.7, -0.7, 1, -1].map((d) => { const az = H.legal(A.az + d); return { az, el, cost: 0.16 * H.props(az, rest, 2.2) }; })), frame = (q, a) => { const w = (solo ? (tall ? 1.05 : 0.8) : tall ? 1.05 : 1.7) * (solo ? u + 0.2 : 1), c = cos(a.az), s = sin(a.az); return H.fit([[q.x - w * c, 0, q.z + w * s], [q.x + w * c, 0, q.z - w * s], [q.x, 1.25 * u + 0.1, q.z], [q.x, 0, q.z + 0.5]], a.az, a.el, tall ? { t: 0.26, b: 0.36, l: 0.02, r: 0.02 } : { t: 0.2, b: 0.24, l: 0.08, r: 0.08 }); };
        A = H.best(M, (a) => frame(rest, a), (a) => { const at = { x: rest.x + p.nose * 0.85 * sin(a.az), z: rest.z + p.nose * 0.85 * cos(a.az) }; return [...see(rest, 0.4 * u, 0.7 * u), ...see(at, 0.35 * u, 0.6 * u), ...see(at, 0.2 * u, 0.4 * u)]; }, 0, undefined, mates, solo && tall ? 0.0015 : 0.005); /* 竖屏宁可抬高、绕一点，也别让前面的横木挡着脸 */ J.lens = lens(frame(rest, A)); H.clearView(J, A.az, E); let was = 0; F.go((_, t) => { spot.lerp(p.shown[2], 1 - exp((was - t) * (solo && tall ? 6 : 3))); was = t; return frame(spot, A); }, solo && tall ? 1.1 : 1.7);
      }
    }
    if (peek < 9) { F.name(p, 1.9); yield* wait(0.9); } yield* wait(0.25);
  },
  // —— 加楼 ——
  // 别的房子：先看新的那几块一块块搭起来，再跟着头一只走上去，它到处闻闻，镜头退回来
  *rises(F) {
    const H = this, house = H.room.house; F.secs = 8; if (!house || H.lvs < 2) { yield; return; } F.close = (skipped) => { if (skipped) house.skip(); if (H.opens) H.opens.at = min(H.opens.at, H.time + 0.1); H.star = null; if (p) p.cast = false; };
    let p = null; const tall = upright(), w = tall ? 1.7 : 2.6, to = H.opens?.lv ?? H.lvs - 1, S = to === H.plan.wing && H.plan.view.side; H.whole(); H.send = null; if (S) { house.delay(0.7); const { x, z, mid } = S.floor, r = S.shot || 3.4; const more = tall ? 0.4 : 3, R = x[0] > 0; /* 侧屋在右边，镜头就往左多带一点主屋 */ F.go(H.fit([[x[0] - (R ? more : 0), -0.4, z[1]], [x[1] + (R ? 0 : more), -0.4, z[1]], [x[0], r, z[0]], [x[1], r, z[0]], [mid[0], r, z[1]]], 0.34, 0.2, { t: tall ? 0.2 : 0.12, b: tall ? 0.26 : 0.14, l: 0.05, r: 0.05 }), 1); } else F.go((_, t) => { const g = H.framing(H.view, H.pad); return { ...g, d: g.d * (1.06 - 0.06 * ease(min(1, t / 4))) }; }, 1);
    while (F.at < 6 && house.busy) yield; if (H.opens) H.opens.at = min(H.opens.at, H.time + 0.2); yield* wait(0.5);
    const from = H.links.find((l) => l.to === to)?.from; p = H.climberFor(to); for (const end = F.at + 2; S && !p && F.at < end && H.pets.some((q) => q.lv === from && !q.asleep);) { yield; p = H.climberFor(to); } /* 门那头的正忙着：等哪只空下来 */ if (!p && from) p = H.climberFor(from); if (!p) { yield* wait(1.4); return; }
    const next = p.lv === from || !from || S ? to : from, /* 侧屋：从底下上来的也一路走到侧屋里 */ goal = { ...(H.freeSpot(p, 0.62, next) || H.middle(next)) }, v = H.plan.view.floors[next]; let a = p.shown[3]; p.interrupt(p.firstUp(next, goal), 'explore'); p.cast = true; H.star = { p, to: next }; H.clearStairs(p, p.lv === from ? next : from);
    if (S) { const m = H.plan.links.find((l) => l.to === to).line[0]; let near = 99, idle = 0, swaps = 0; for (const end = F.at + (p.lv === from ? 7 : 12); F.at < end && p.lv !== next && (p.lv !== from || hypot(p.c.x - m[0], p.c.z - m[2]) > (S.hold ?? 2.4));) { const dt = yield, d = hypot(p.c.x - m[0], p.c.z - m[2]) + (p.lv === from ? 0 : 20); if (p.link || d < near - 0.2) { near = d; idle = 0; } else if ((idle += dt) > 1.6 && swaps < 2) { idle = 0; const q = H.climberFor(to, p); /* 半路给挡住了：换一只近的去，原来那只让一让 */ if (q) { swaps++; near = 99; p.cast = false; p.makeWay(H, q, { x: m[0], z: m[2] }); H.star.p = p = q; a = p.shown[3]; p.interrupt(p.firstUp(to, goal), 'explore'); p.cast = true; H.clearStairs(p, to); } } } } // 还没走到门口：镜头先留在阳光房这儿等它
    const spot = new Vector3().copy(a); let was = 0, ask = F.at + 0.6; F.go((_, t) => { spot.lerp(a, 1 - exp(-4 * (t - was))); was = t; return H.fit([[spot.x - w, spot.y - 0.8, spot.z], [spot.x + w, spot.y - 0.8, spot.z], [spot.x, spot.y + 1.9, spot.z]], (S && S.near?.[0]) ?? v.az ?? H.view.az, (S && S.near?.[1]) ?? v.el ?? 0.3, { t: 0.14, b: 0.2, l: 0.06, r: 0.06 }); }, 1.4);
    for (const end = F.at + 11, late = F.at + (S ? 7 : 5); F.at < end && !p.landed;) { if (!p.link && p.lv !== next && F.at > ask) { if (F.at > late) break; ask = F.at + 0.5; H.clearStairs(p, p.lv === from ? next : from); } yield; } /* 坡道上一直有谁在下来：不干等，镜头先退回来 */ if (p.lv === next) yield* wait(1); p.cast = false; F.go(null, 1.1); yield* wait(1.1);
  },
  *floors(F) {
    if (this.type !== 'wood' || this.lvs - 1 === this.plan.wing) return yield* reels.rises.call(this, F); const H = this, n = H.lvs - 1, house = H.room.house; F.secs = 8; if (n < 1 || !house) { yield; return; } F.close = (skipped) => { if (skipped) house.skip(); if (H.opens) H.opens.at = min(H.opens.at, H.time + 0.1); H.star = null; };
    const r = RAMPS[n - 1], tall = upright(), foot = r.a, top = r.b, az = n > 1 ? 0.18 : 0.62, y = LV[n].y, room = tall ? 2.1 : 3; H.view.mode === 'floor' && H.whole();
    house.delay(0.75); if (H.opens) { H.opens.at = H.time + 0.75 + (n > 1 ? 1.9 : H.pets.length > 8 ? 1.4 : 0.9); H.send = null; }
    let p = H.climberFor(n) || (n > 1 && !H.pets.some((q) => q.lv === 1) && H.climberFor(1)), direct = false; if (!p) { p = H.pets.filter((q) => q.k > 0.85 && q.lv < n && (H.idler(q) || (q.onFloor && !q.asleep && !q.fond && !q.held && !q.lean && !q.duet && !q.prop)) && !q.denned && !q.over && (q.lv || H.heads(0) > 1)).sort((a, b) => H.idler(b) - H.idler(a) || b.lv - a.lv)[0] || null; direct = !!p; } const to = p && (direct ? n : p.lv + 1), side = to === 1; const goal = p && { ...(H.freeSpot(p, 0.62, to) || H.middle(to)) }; if (direct) H.star = { p, to }; else if (p) { p.interrupt(p.firstUp(to, goal), 'explore'); p.cast = true; H.star = { p, to }; H.clearStairs(p, to); } // star：这道楼梯先留给它。别的都仰头看，这一只不许走神。一下搭了两层的，就看它上二楼；楼梯脚谁都过不去（direct），就直接接到楼上
    const ridge = ridgeOf(H.lvs), low = n > 1 ? H.fit([[tall ? -3 : -8, foot[1] - 0.4, LV[1].front], [tall ? 4 : 8, foot[1] - 0.4, LV[1].front], [0, foot[1] + 5.4, LV[1].front]], 0.24, 0.12, { t: 0.06, b: 0.1, l: 0.04, r: 0.04 }) : H.fit([[foot[0] - room, foot[1], foot[2]], [foot[0] + room * 0.4, foot[1], foot[2]], [foot[0], foot[1] + 2.6, foot[2]]], az, 0.13, { t: 0.1, b: 0.16, l: 0.06, r: 0.06 }); F.go(low, 1); yield* wait(0.8);
    const up = H.fit([[tall ? 0.5 : -5, y - 1.6, LV[n].front], [9, y - 1.6, LV[n].front], [tall ? 4 : 0, ridge, LV[n].front], [tall ? 0.5 : -5, y + EAVE, LV[n].front]], 0.42, 0.16, { t: 0.08, b: 0.1, l: 0.04, r: 0.04 }); F.go(up, 1.9); yield* wait(0.75); if (p && !direct) H.clearStairs(p, to); yield* wait(0.8);
    // 屋顶一落稳，镜头就去找头一只上楼的：它往楼梯跑，跟着它一路上去；快到的时候镜头先绕到正面等着，它进了屋站到跟前，看看你，再退回来
    if (p && !p.asleep) {
      const w = tall ? 1.6 : 2.3, Y = LV[to].y; let a = p.shown[3], pan = 6; const spot = new Vector3().copy(a), frame = (q, az, el) => H.fit([[q.x - w, q.y - 0.6, q.z], [q.x + w, q.y - 0.6, q.z], [q.x, q.y + 1.7, q.z]], az, el, { t: 0.14, b: 0.2, l: 0.06, r: 0.06 }), way = side ? null : H.climbView(to, frame); let A = side ? 0.6 : way.az, E = side ? 0.26 : way.el, was = 0; const last = new Vector3().copy(a), run = new Vector3(), to3 = new Vector3(); let land = null; const seek = H.balcony(p, to, RAMPS[to - 1].b, tall), think = () => { if (!seek) return; const r = seek.next(); if (r.value && r.value !== land) Object.assign(goal, (land = r.value).at); };
      if (!direct) F.go((_, t) => { const dt = t - was, k = 1 - exp(-(pan += (6 - pan) * min(1, dt)) * dt); was = t; if (dt > 1e-3) { to3.subVectors(a, last).divideScalar(dt).clampLength(0, 7); run.lerp(to3, 1 - exp(-8 * dt)); last.copy(a); } spot.lerp(to3.copy(a).addScaledVector(run, 0.24), k); /* 往它要去的那头先看一点，跑起来脑袋不出画面 */ const up = clamp((a.y - 0.4) / 1.2, 0, 1); if (side) A += (0.6 + 0.6 * up - 0.6 * clamp((a.y - 0.6 * Y) / (0.4 * Y), 0, 1) - A) * (1 - exp(-3 * dt)); return frame(spot, A, E); }, 1.3);
      const S = H.links.find((l) => l.to === to).up[0], swap = (q) => { p.cast = false; p.makeWay(H, q, S); tried.push(q); H.star.p = p = q; a = p.shown[3]; pan = 1.5; p.interrupt(p.firstUp(to, goal), 'explore'); p.cast = true; H.clearStairs(p, to); }; const tried = [p]; let ask = 0, near = 99, idle = 0, swaps = 0; if (direct) while (F.at < 4) { think(); yield; }
      const seen = () => p.link || p.lv === to; while (!direct && F.at < (seen() ? 12 : swaps ? 9 : 8) && !(p.link && a.y > 0.92 * Y) && p.lv !== to) { think(); if (!p.link && F.at > ask) { ask = F.at + 0.5; H.clearStairs(p, to); }
        // 它给绊住了，一步也没近：换一只顺路的，镜头慢慢移过去
        const dt = yield, d = hypot(S.x - p.c.x, S.z - p.c.z); if (p.link || H.closed(to) || d < near - 0.2) { near = d; idle = 0; } else if ((idle += dt) > 1.6 && swaps < 2 && F.at < 7) { idle = 0; near = 99; const q = H.climberFor(to, p); if (q && !tried.includes(q)) { swaps++; swap(q); } } }
      // 还是谁都没上去：暗一下，直接接到楼上，它已经站在那儿了
      if (p.lv !== to && !(p.link && a.y > 0.92 * Y)) { const q = p; yield* H.dip(F, () => { q.cast = false; q.evict(to); H.evicted--; q.swap(q.upHere()); const e = land?.shot || H.fit([[goal.x - w, Y, goal.z], [goal.x + w, Y, goal.z], [goal.x, Y + 1.5, goal.z]], 0.2, 0.3, { t: 0.2, b: 0.24, l: 0.04, r: 0.04 }, 5); q.stand(goal.x, goal.z, e.az, to); q.cast = true; H.dolly = new Dolly(e); H.cam = null; }, 0.3, 0.45); yield* wait(1.3); }
      else {
        // 进屋这一段镜头跟着它挪，它停在哪儿就停在哪儿；屋子外头那截不跟
        const [x0, x1, z0, z1] = H.span(to), off = new Vector3(), aim = (k) => { const g = land?.at || goal; off.x += (clamp(p.shown[3].x, x0 + 0.8, x1 + (tall ? 0.3 : -0.8)) - g.x - off.x) * k; off.z += (clamp(p.shown[3].z, z0 + 0.8, z1 - 0.4) - g.z - off.z) * k; }; let was = 0;
        if (land) { aim(1); const wide = side && !tall, T = wide ? 1.7 : 1.25; /* 屏幕宽的时候从楼梯外面直着收进来，屋檐会糊满画面：先退开一点，从檐下推进去 */ F.go((_, t) => { aim(1 - exp(-5 * (t - was))); was = t; return { ...land.shot, d: land.shot.d * (wide ? 1 + 1.2 * sin(PI * min(1, t / T)) : 1), x: land.shot.x + off.x, z: land.shot.z + off.z }; }, T); } while (F.at < 14 && !p.landed) yield; if (p.landed) yield* wait(clamp(7.4 - F.at, 0.35, 0.8));
      }
    }
    F.go(null, 1); yield* wait(1);
  },
  // —— 十二只都摸过 ——
  // walk：傍晚，镜头从大鼠家慢慢走过；end：退到能看见整栋，灯都亮着
  *finale(F) {
    const H = this, { part } = F.opts, tall = upright(), whole = (_, t = 9) => { const P = { ...(H.pad || { t: innerHeight * 0.04, r: 0, l: 0 }) }; if (!tall) P.b = innerHeight * 0.27; /* 底下留出写字的地方 */ const g = H.framing(H.view, P); return { ...g, d: g.d * (1.02 + 0.03 * ease(min(1, t / 3.4))) }; }; 
    F.secs = part === 'walk' ? 7 : part === 'end' ? 4 : 11; F.last = whole;
    const night = { dim: 0.86, gold: 0.3 }; F.close = (skipped) => { if (part === 'walk') H.evening = performance.now() + 40000; else { if (skipped && F.opts.hold) H.mix(night, 0); if (!F.opts.hold) H.mix(null, 1.6); } };
    if (!H.flat) H.whole(); H.shot = null;
    if (part !== 'end') {
      H.mix({ dim: 0.6, gold: 1 }, 1.4); const N = H.parts().L.length, T = 6.6 / N, been = new Set(), had = new Set();
      // 下一站停哪儿：没去过的先来，看不清脸的不去；都不行就在去过的地方换几只看
      const next = function* (n) { const M = H.parts(), last = M.L.at(-1), rest = M.L.filter((q) => !been.has(q) && (q !== last || n >= N - 1)); let g = null; for (const l of [...(n === N - 1 ? [last] : []), ...rest, ...M.L]) { const o = yield* H.halt(l, M, 3, had); if (o && (!g || o.v > g.v + 0.2)) g = o; if (g?.v > 0.45) break; } if (g) { been.add(g.l); for (const p of g.G) had.add(p); } return g; };
      // 镜头还在路上，那儿手头没事的就转过来看你，一只接一只
      const greet = (g, wait) => { for (const [m, p] of g.G.filter((p) => H.able(p)).entries()) H.later.push([H.time + wait + 0.13 * m, () => { if (H.filming && H.able(p)) p.interrupt(p.pose5(), 'gaze'); }]); }; let g = yield* next(0); if (g) greet(g, 0.15);
      for (let n = 0; n < N; n++) {
        if (!g) break;
        const s = n % 2 ? -1 : 1; let c = { ...g.c }; const shot = (q) => { const G = g.G.filter((p) => !p.link && p.lv === g.lv); if (G.length) for (const k of ['x', 'z']) c[k] += (clamp(G.reduce((m, p) => m + p.shown[3][k], 0) / G.length, g.c[k] - 0.7, g.c[k] + 0.7) - c[k]) * 0.05; return g.shot(c, H.legal(g.az + s * 0.09 * (1 - 2 * q)), g.el); };
        F.go((_, t) => shot(min(1, t / T)), n ? T * 0.62 : 1.9); const at = F.at; let blank = 0, look = 0; while (F.at < at + T - 1.1) { const dt = yield; blank = H.faced(g.lv) ? 0 : blank + dt; if (blank < 0.35 || look > 1 || F.at > at + T - 1.7) continue; blank = 0; look++; const M = H.parts(); let m = yield* H.halt(g.l, M, 3); if (H.lvs < 2 && !(m?.v > 0.45)) for (const l of M.L) if (l !== g.l) { const o = yield* H.halt(l, M, 3); if (o && (!m || o.v > m.v + 0.2)) m = o; } if (m) { g = m; c = { ...g.c }; greet(g, 0); F.go((_, t) => shot(min(1, t / T)), 0.9); } } /* 它们跑开了、给挡住了，就近换个地方看，别对着空屋子 */ const to = n < N - 1 && (yield* next(n + 1)); if (to) greet(to, 0); while (F.at < at + T) yield; g = to;
      }
    }
    if (part !== 'walk') { H.mix(night, 2.6); F.go(whole, 3.4); yield* wait(3.7); }
  },
  // 仓鼠家那一小段：凑到它跟前看一眼
  *finaleHamster(F) {
    const H = this, p = H.pets[0]; F.secs = 2.7; H.pose1(); F.close = () => { H.evening = performance.now() + 2500; }; H.shot = null; H.mix({ dim: 0.62, gold: 0.9 }, 1.1); if (!p) { yield* wait(1); return; }
    const q = new Vector3().copy(p.shown[3]), hid = p.inside && p.slot?.f, u = H.unit, shot = ({ az, el }) => { const w = hid ? 1.5 * u : 1.15 * u; return H.fit([[q.x - w, 0, q.z], [q.x + w, 0, q.z], [q.x, (hid ? 1.9 : 1.2) * u, q.z]], az, el, upright() ? { t: 0.24, b: 0.28, l: 0.06, r: 0.06 } : { t: 0.16, b: 0.2, l: 0.1, r: 0.1 }); };
    const A = H.best([[0.34, 0.48, 0.62, 0.78], [0.48, 0.62, 0.34, 0.78], [0.38, 0.54, 0.7, 0.3]][max(0, ['syrian', 'pearl', 'striped'].indexOf(H.key))].flatMap((el) => ({ pearl: [0.02, -0.25, 0.45, 0.8], striped: [0.22, 0.1, 0.4, -0.2] }[H.key] || [0.45, 0.1, 0.8, -0.2]).map((a) => ({ az: H.legal(a), el }))) /* 三家一家一个角度 */, shot, [[q.x, q.y + 0.1, q.z], [q.x, 0.15, q.z], [q.x + 0.3 * u, 0.3, q.z], [q.x - 0.3 * u, 0.3, q.z]], 0, hid || undefined); if (!p.busy && !p.asleep && !p.inside && !p.link && !(p.staged > H.time - 9)) H.later.push([H.time + 0.9, () => { if (H.filming && !p.asleep && !p.queue) p.interrupt(p.noticed(), 'gaze'); }]);
    F.go((_, t) => { q.lerp(p.shown[3], 0.03); return shot({ az: A.az + 0.05 * t, el: A.el }); }, 1.7); yield* wait(2.7);
  },
  // —— 回来啦 ——
  *back(F) {
    const H = this; F.secs = 2.1; F.close = () => { H.scenic = false; H.shot = null; }; H.scenic = false; H.shot = null; F.go(null, 2);
    yield* wait(0.15); const e = H.eye(), used = [], far = (p) => hypot(p.c.x - e.x, p.c.z - e.z) + 3 * p.lv;
    const L = H.pets.filter((p) => !p.asleep && !p.busy && !p.link && !p.queue && !p.fond && p.mode !== 'wheel' && !p.lean && !p.duet).sort((a, b) => far(a) - 0.6 * a.bond - far(b) + 0.6 * b.bond).slice(0, 3);
    L.forEach((p, k) => { const s = H.frontSpot(p, used, p.lv); if (s) { used.push(s); p.interrupt((function* () { yield* p.wait(0.14 * k); yield* p.come(s.x, s.z, s.lv, true); })(), 'come'); } });
    H.alert(e.x, e.z, 1); yield* wait(1.9); // 别的都抬起头来
  },
};
reels.join.always = true;

// 鼠这边：过场里要演的
export const player = {
  // 直接站到某处，脚和尾巴都摆好
  stand(x, z, h, lv = 0) { this.put(x, z, h, lv); this.inside = this.shed = this.cup = null; this.rig.group.visible = true; this.rig.roll = 0; this.rig.tailReady = false; this.rig.feet.forEach((f) => (f.ready = false)); for (let n = 0; n < 12; n++) this.pose(1 / 20); },
  *noticed() { this.status = '抬头看你'; this.rig.setPose('sniff', 9); this.lookAt = this.home.eye(); this.action.sniff = 1; yield* this.wait(1.6); },
  // 仓鼠家那一小段：洗把脸，抬头看看你
  *onStage() { this.status = '在洗脸'; this.rig.setPose('groom', 6); yield* this.wait(1.5); yield* this.noticed(); this.lookAt = this.home.eye(); for (let t = 0; t < 4 && this.home.reel;) t += yield; },
  // 镜头走到跟前了：转过来看看你
  *pose5() { const e = this.home.eye(); this.status = '抬头看你'; this.lookAt = e; this.action.sniff = 1; if (abs(wrap(atan2(e.x - this.c.x, e.z - this.c.z) - this.h)) > 0.7) yield* this.faceTo(e, 1.2); this.rig.setPose('sniff', 6); yield* this.wait(2.8); this.lookAt = null; },
  // 照相：朝着你站好，看着镜头
  *pose4() { const e = this.home.eye(); this.status = '抬头看你'; this.lookAt = e; this.rig.setPose('sniff', 6); this.action.sniff = 1; if (abs(wrap(atan2(e.x - this.c.x, e.z - this.c.z) - this.h)) > 0.5) yield* this.faceTo(e, 1.8); this.rig.setPose('sniff', 6); for (let t = 0; t < 14 && this.home.held !== undefined;) t += yield; },
  // 挡着镜头了，往两边挪一挪，在旁边看着
  *offStage(s, E) { this.status = '让到旁边看着'; yield* this.goTo(s.x, s.z, { speed: 2.8, tries: 4, rush: true }); yield* this.faceTo(E); this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = { x: E.x, y: 0.5, z: E.z }; for (let t = 0; t < 8 && this.home.reel;) t += yield; },
  *boxed() { for (;;) yield; },
  // 从大纸箱里冒出来，越过箱沿跳到地上，走到自己的位置。look：0 冒头就跳，1 扒着箱沿看一圈，2 慢慢探头
  *popOut(f, m, look, F) {
    const H = this.home, k = this.k, a = this.action, x = f.x + m.x0, z = f.z - 0.02, drop = 0.75, rim = (s) => ({ x: x + s * 0.17, y: CRATE.rim[0], z: f.z + CRATE.rim[1] });
    this.put(x, z, 0, 0); this.busy = true; this.inside = { f, s: f.def.spots[0], i: 0 }; this.c.y = -drop; this.rig.setPose('rear', 20); this.first = true; this.rig.tailReady = false; this.rig.feet.forEach((q) => (q.ready = false)); this.pose(1 / 30); this.rig.group.visible = true;
    this.status = '从大纸箱里探出头'; f.stir = 0.3; const T = look ? 0.75 : 0.36; a.sniff = 1; if (!look) F.name(this, 1.9, true); // 一冒头就写，跳下去了名字还跟着
    yield* this.wait(T, (t) => { const e = ease(min(1, t / T)); this.c.y = -drop * (1 - e); }); this.c.y = 0;
    if (look) {
      this.rest2 = [rim(-1), rim(1)]; this.leanOn = true; const see = (s) => ({ x: x + sin(s) * 3, y: 0.6, z: z + cos(s) * 3 }), q = look > 1 ? 0.22 : 0.42; yield* this.wait(0.12); F.name(this, look > 1 ? 2.8 : 1.9);
      this.lookAt = see(0.9); yield* this.wait(q); this.lookAt = see(-0.8); yield* this.wait(q); this.lookAt = H.eye(); if (look < 2) this.say('squeak', 0.35); yield* this.wait(q + 0.08); this.leanOn = false; a.paw = null;
    }
    this.lookAt = null; const to = { x: x + clamp(m.x - x, -0.7, 0.7) * 0.6, z: f.z + 2.05 }, off = this.nav.push(to.x, to.z, this.r + 0.08); to.x += off[0]; to.z = max(f.z + 1.95, to.z + off[1]); const near = m.z - f.z < 2.7 && abs(m.x - x) < 1.4; if (near) { to.x = m.x; to.z = m.z; } // 就在箱子跟前的，一步跳到
    const h = near ? m.h : atan2(m.x - to.x, m.z - to.z);
    yield* this.hop(to.x, 0, to.z, clamp(h, -0.7, 0.7), 1.22 * max(1, 0.9 / k)); this.inside = null; this.busy = true; this.say('place', 0.12); this.rig.setPose('stand', 9);
    // 顺着刚才的方向弯过去，到了再转过来看你；路上有碗就绕开
    const p0 = { x: this.c.x + sin(this.h) * this.front, z: this.c.z + cos(this.h) * this.front }, e = { x: m.x + sin(m.h) * this.front, z: m.z + cos(m.h) * this.front }, l = hypot(e.x - p0.x, e.z - p0.z), c1 = { x: p0.x + sin(this.h) * l * 0.35, z: p0.z + cos(this.h) * l * 0.35 }, c2 = { x: e.x - sin(m.h) * l * 0.4, z: e.z - cos(m.h) * l * 0.4 }, pts = [];
    for (let i = 1; i <= 14; i++) { const t = i / 14, s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; pts.push({ x: w[0] * p0.x + w[1] * c1.x + w[2] * c2.x + w[3] * e.x, y: 0, z: w[0] * p0.z + w[1] * c1.z + w[2] * c2.z + w[3] * e.z }); }
    if (near) pts.length = 0; else if (pts.some((q) => this.nav.clearance(q.x, q.z) < this.r)) { let way = this.nav.path(p0, m, this.r + 0.05); if (way?.length > 1) { const q = way[way.length - 2], a = atan2(m.x - q.x, m.z - q.z); way = this.nav.path(p0, { x: m.x + sin(a) * this.front, z: m.z + cos(a) * this.front }, this.r + 0.05) || way; /* 绕着来的，到了再转身：让身子停在位置上，不是鼻尖 */ } if (way?.length > 1) { const L = soften(dense(way.map((q) => ({ x: q.x, y: 0, z: q.z }))), this.nav, this.r); pts.length = 0; pts.push(...L.slice(1)); } }
    if (l > 0.3 && !near) yield* this.run(pts, (look > 1 ? 2 : 2.4) * k ** 0.5, { yieldTo: false }); this.c.y = 0; this.busy = false;
    yield* look > 1 ? this.hello() : this.onMark();
  },
  // 可可：站起来闻一闻，看着你
  *hello() { const e = this.home.eye(); this.status = '站起来看着你'; this.lookAt = e; this.rig.setPose('rear', 4.5); this.action.sniff = 1; yield* this.wait(0.7); this.say('squeak', 0.5); yield* this.wait(1.9, (t) => { this.rig.tilt = 0.13 * sin(t * 1.7); }); this.rig.tilt = 0; this.rig.setPose('sniff', 4); yield* this.wait(1.2); },
  // 站到位置上以后各有各的小动作，过场放完就自己过日子
  *onMark() {
    const e = this.home.eye(), on = () => this.home.reel; this.status = '头一回到这儿，到处闻闻'; this.lookAt = e; this.rig.setPose('sniff', 6); this.action.sniff = 1; if (abs(wrap(atan2(e.x - this.c.x, e.z - this.c.z) - this.h)) > 0.7) yield* this.faceTo(e, 1.6); else yield* this.wait(0.6); // 别背对着你
    if ((this.pet.likes.sleep || 0) > 1) { this.lookAt = null; this.rig.setPose('flop', 2.4); this.shutTo = 0.35; this.status = '出来就趴下了'; }
    else if ((this.pet.likes.play || 0) > 1.5) { yield* this.popHere(); this.rig.setPose('sniff', 6); this.action.sniff = 1; } else if ((this.pet.likes.eat || 0) > 1) { this.lookAt = null; this.rig.setPose('crouch', 4); this.action.mouth = { x: this.shown[4].x, y: 0.1, z: this.shown[4].z + 0.3 }; } else { this.rig.setPose('groom', 5); }
    for (let t = 0; on() && t < 12;) t += yield; this.action.mouth = null; this.shutTo = undefined;
  },
  // 离楼梯脚还远着
  standsOff(lv) { const S = this.home.links.find((l) => l.to === lv)?.up[0]; return !S || hypot(S.x - this.c.x, S.z - this.c.z) > 3; },
  // 听见要搭楼了，先过来等着
  *early(up, me, lv = this.lv) {
    this.status = '闻到新木头的味道，过来看看'; if (lv !== this.lv && !(yield* this.travel(lv, { speed: 1.9 }, up[0]))) return void (me.till = 0); const w = this.runway({ up }); if (w && !(yield* this.goTo(w.x, w.z, { speed: 2.2, tries: 4 }))) return; yield* this.faceTo(up[2] || up[1]); me.there = true;
    this.rig.setPose('sniff', 6); this.action.sniff = 1; this.lookAt = { x: up[0].x, y: this.y0 + 1.6, z: up[0].z }; yield* this.wait(3); this.lookAt = null;
  },
  // 上楼前等在哪儿：退开楼梯脚一点，正对着坡道，四周转得开身。贴着楼梯脚等，楼搭好了身子反倒拧不过去
  runway(L) { // 还没搭的坡道只有几个点，第五个没有就看第二个
    const H = this.home, [S, near, , , T = near] = L.up, h = atan2(T.x - S.x, T.z - S.z); let best = null, bd = 1e9;
    for (let i = 0; i < 90; i++) { const a = h + PI + range(-1.2, 1.2), l = range(1.2, 2.35), x = S.x + sin(a) * l, z = S.z + cos(a) * l, q = 0.45 * hypot(x - this.c.x, z - this.c.z) + 0.5 * l + 1.6 * abs(wrap(a - h - PI)) + 3 * max(0, this.front + 0.2 - this.nav.clearance(x, z)); if (q >= bd || this.nav.clearance(x, z) < this.r + 0.08 || !H.clearOf(this, x, z)) continue; const p = this.nav.path({ x, z }, S, this.r + 0.06); if (p?.length > 1 && p.reduce((s, o, k) => (k ? s + hypot(o.x - p[k - 1].x, o.z - p[k - 1].z) : 0), 0) < l * 1.3) { bd = q; best = { x, z }; } }
    return best;
  },
  // 接到楼上那一刻：已经站在那儿了，闻闻，抬头看你
  *upHere() { const { home } = this; this.doing = 'explore'; this.status = '头一回上楼，到处闻闻'; this.lookAt = home.eye(); this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.wait(2.6); this.lookAt = null; yield* this.scout(this.lv, 2); },
  // 楼还在搭就跑到楼梯脚下等着，落稳了第一个上去
  *firstUp(lv, goal) {
    const H = this.home, L = H.links.find((l) => l.to === lv), S = L.up[0], side = lv === H.plan.wing; this.status = side ? '看着新地方搭起来' : '看着楼一层层搭起来'; if (side && this.lv !== L.from && !(yield* this.travel(L.from, { speed: 5 * this.k, until: () => false }, S))) return; const w = (H.keen?.p === this && !this.standsOff(lv) && this.c) || this.runway(L) || this.standby(S) || S; yield* this.goTo(w.x, w.z, { speed: 3.8, tries: 4, rush: true, until: () => !H.closed(lv) && hypot(S.x - this.c.x, S.z - this.c.z) < 2.4 }); // 一口气跑到：半路停下来重新找路，反倒赶不上
    if (H.closed(lv)) { yield* this.faceTo(L.up[4] || S); this.rig.setPose('sniff', 6); this.gaze = true; this.lookAt = { x: S.x, y: H.plan.LV[lv].y + 1, z: S.z - 2 }; for (let t = 0; H.closed(lv) && t < 6;) t += yield; this.gaze = false; this.lookAt = null; } this.landed = false;
    // 头一下没转过身来，就退开两步再来
    let ok = false; for (let n = 0; n < 3 && !ok; n++) { if (n) { const q = this.runway(L); if (q) yield* this.goTo(q.x, q.z, { speed: 3, tries: 2, rush: true }); } ok = yield* this.travel(lv, { speed: 5.4 * this.k, until: () => false }, goal); }
    if (ok) { yield* this.goTo(goal.x, goal.z, { speed: 4, rush: true }); // 走不到那一处（新搭的那层窄，谁先占了）也就在这儿转过来，别拿屁股对着你
      // goal 半路上镜头会来定
      this.status = side ? H.plan.wordsFor(L.from, lv).first : '头一回上楼，到处闻闻'; this.lookAt = H.eye(); this.rig.setPose('sniff', 6); this.action.sniff = 1; yield* this.faceTo(H.eye(), 2.2); this.landed = true; yield* this.wait(1.4); this.landed = false; this.lookAt = null; }
    yield* this.scout(lv, 2);
  },
};
