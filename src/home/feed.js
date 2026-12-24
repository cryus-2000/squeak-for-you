// 粮碗和水壶：看得见多少。粮是一粒粒真的摞在碗里的，添的时候从粮罐口倒下来、滚到自己的位置；水面会降、会晃、会冒泡。
// 谁都不用通知它：每帧看一眼 care，少了就慢慢少，忽然多了就演一遍添粮 / 换水。
import { BufferGeometry, CapsuleGeometry, Color, Float32BufferAttribute, InstancedMesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { add, materials } from './furniture.js';
import { toWorld } from './nav.js';
import { batch } from './util.js';

const { hypot, sin, cos, min, max, PI, abs, random, round, sqrt } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// —— 粮堆 ——
const B = 0.05, N = 236, FLAT = 160, SPILL = 7, MOUTH = 1.9; // 一粒多大、一碗多少粒、铺到第几粒就往中间堆尖、会蹦出去几粒、罐口离地多高
const DISH = [[0, 0.05], [0.3, 0.055], [0.37, 0.09], [0.43, 0.25], [0.46, 0.285], [0.5, 0.29]];
let pack; // 每一粒的位置：按先后一粒粒找最低的坑放下，所以拿走后来的，剩下的照样摞得住
function heap() {
  if (pack) return pack;
  let seed = 9; const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const n = 41, R = 0.4, X = (i) => ((i / (n - 1)) * 2 - 1) * R, H = new Float32Array(n * n), wall = [];
  for (let k = 0; k < DISH.length - 1; k++) for (let t = 0; t < 1; t += 0.05) wall.push([DISH[k][0] + (DISH[k + 1][0] - DISH[k][0]) * t, DISH[k][1] + (DISH[k + 1][1] - DISH[k][1]) * t]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = hypot(X(i), X(j)); let y = r > R ? 9 : 0; for (const [a, b] of wall) { const d = abs(a - r); if (d < B) y = max(y, b + sqrt(B * B - d * d)); } H[j * n + i] = y; }
  const L = []; let top = 0;
  for (let q = 0; q < N; q++) {
    let best = 0, bd = 9; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = H[j * n + i], c = y + (q < FLAT ? 0.54 : 0.95) * hypot(X(i), X(j)) + 0.012 * rnd(); if (c < bd) { bd = c; best = j * n + i; } }
    const x = X(best % n), z = X((best / n) | 0), y = H[best], D = B * 1.78, a = rnd() * 6.3, seedy = q % 4 === 3;
    top = max(top, y); L.push({ x, y, z, top, seedy, q: new Quaternion().setFromAxisAngle(new Vector3(cos(a), 0.4 * (rnd() - 0.5), sin(a)).normalize(), PI / 2 + (rnd() - 0.5) * 1.3), s: 0.88 + rnd() * 0.26, tone: rnd() });
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = hypot(X(i) - x, X(j) - z); if (d < D) H[j * n + i] = max(H[j * n + i], y + sqrt(D * D - d * d)); }
  }
  return (pack = L);
}
const KIBBLE = ['#b9824a', '#a06a38', '#c89558', '#8a5a31', '#b98a55', '#93a05c', '#c97f54'], SEEDS = ['#e8b84a', '#5b4a3e', '#d9c7a4', '#6a574a', '#efc868'];
export function buildFeed(g) {
  const L = heap(), M = materials(), mat = (M.kibble ||= M.std(0xffffff, 0.86)), c = new Color(), u = g.userData;
  const a = L.filter((p) => !p.seedy).length, pellet = new CapsuleGeometry(0.036, 0.034, 1, 7), seed = new SphereGeometry(1, 6, 4); seed.scale(0.034, 0.05, 0.021);
  const P = new InstancedMesh(pellet, mat, a + SPILL), S = new InstancedMesh(seed, mat, N - a); let i = 0, j = 0;
  for (const p of L) { c.set(p.seedy ? SEEDS[(p.tone * SEEDS.length) | 0] : KIBBLE[(p.tone * KIBBLE.length) | 0]).multiplyScalar(0.9 + 0.2 * ((p.tone * 7) % 1)); p.seedy ? S.setColorAt(j++, c) : P.setColorAt(i++, c); }
  for (let k = 0; k < SPILL; k++) P.setColorAt(a + k, c.set(KIBBLE[k % 4]));
  for (const m of [P, S]) { batch(m).castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  u.feed = { P, S, a, slot: [], n: 0, pour: null, going: [], spilt: [], first: true, stir: 0 }; i = j = 0; for (const p of L) u.feed.slot.push(p.seedy ? [S, j++] : [P, i++]);
  for (let k = 0; k < SPILL; k++) put(P, a + k, null); level(u.feed, 150);
}
const O = new Object3D(), Q = new Quaternion(), AX = new Vector3();
function put(m, i, p, s = 1, x = p?.x, y = p?.y, z = p?.z, q = p?.q) { if (!p || s <= 0) { O.position.set(0, 0.06, 0); O.scale.setScalar(0); } else { O.position.set(x, y, z); O.quaternion.copy(q); O.scale.setScalar(p.s * s); } O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.instanceMatrix.needsUpdate = true; }
const level = (F, n) => { F.n = n; const L = heap(); for (let i = 0; i < N; i++) put(...F.slot[i], i < n ? L[i] : null); };
// 几成粮是几粒。快空的时候碗底还剩两三粒碎的
export const grains = (food) => (food < 0.04 ? 3 : clamp(round(4 + (N - 4) * food), 4, N));
// 嘴要凑到多高：粮少就探深一点，冒尖了就抬一点。加在原来那个高度上
export function feedReach(f, [x, , z]) { const F = f.group.userData.feed; if (!F) return 0; let y = 0.12; const L = heap(); for (let i = 0; i < F.n; i++) if (hypot(L[i].x - x, L[i].z - z) < 0.09) y = max(y, L[i].y); return clamp(y + 0.045 - 0.285, -0.035, 0.09); }


// —— 水 ——
const LOW = -0.5, HIGH = 0.44, ROWS = 12, SEG = 28, BUB = 18;
const wide = (y) => (y < -0.38 ? 0.07 + (0.17 * (y + 0.5)) / 0.12 : 0.24 + (0.01 * (y + 0.38)) / 0.82);
export function buildWater(b) {
  const M = materials(), g = new BufferGeometry(), n = (ROWS + 2) * (SEG + 1) + 1, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(1), idx = [];
  for (let k = 0; k < ROWS + 2; k++) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * PI * 2, v = (k * (SEG + 1) + i) * 3, cap = k === ROWS + 1; nor.set(cap ? [0, 1, 0] : [sin(a), 0, cos(a)], v); if (!cap) { const s = 0.72 + 0.28 * (k / ROWS); col.set([s, s, s], v); } if (k < ROWS && i < SEG) { const p = k * (SEG + 1) + i, q = p + SEG + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); } if (cap && i < SEG) idx.push(p0(i), p0(i + 1), n - 1); }
  function p0(i) { return (ROWS + 1) * (SEG + 1) + i; }
  nor.set([0, 1, 0], (n - 1) * 3); col.fill(1.55, (ROWS + 1) * (SEG + 1) * 3); g.setIndex(idx); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new Float32BufferAttribute(v, 3));
  M.fill ||= new MeshPhysicalMaterial({ color: 0x67b4cb, roughness: 0.08, transparent: true, opacity: 0.74, depthWrite: false, vertexColors: true }); M.fizz ||= new MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe4ec, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.85, depthWrite: false });
  const w = add(b, g, M.fill); w.renderOrder = 1; w.frustumCulled = false; w.receiveShadow = false;
  for (const t of [0.25, 0.5, 0.75]) add(b, new TorusGeometry(wide(LOW + (HIGH - LOW) * t) + 0.033, 0.0055, 5, 40), M.ceramic, 0, LOW + (HIGH - LOW) * t, 0, [PI / 2, 0, 0]).castShadow = false; // 瓶身上三圈刻度
  const f = new InstancedMesh(new SphereGeometry(1, 10, 8), M.fizz, BUB); f.frustumCulled = false; f.visible = false; f.renderOrder = 1; b.add(f);
  const W = { mesh: w, fizz: f, b, v: 0.8, set: -1, first: true, fill: null, wob: 0, ph: 0, next: 0, list: [] }; surface(W, 0.8); return W;
}
function surface(W, v, tilt = 0) {
  const h = LOW + (HIGH - LOW) * clamp(v, 0, 1), P = W.mesh.geometry.attributes.position; W.mesh.visible = v > 0.015; W.set = v; let i = 0;
  for (let k = 0; k < ROWS + 2; k++) { const e = min(1, k / ROWS); for (let s = 0; s <= SEG; s++) { const a = (s / SEG) * PI * 2, y0 = LOW + (h - LOW) * e, y = y0 + tilt * sin(a) * e * e * min(1, (h - LOW) * 4), r = wide(y0); P.setXYZ(i++, sin(a) * r, y, cos(a) * r); } }
  P.setXYZ(i, 0, h, 0); P.needsUpdate = true;
}

// —— 加在小窝上 ——
export const feeding = {
  // 每帧。sudden 不演：刚进门、刚摆好、布置的时候
  tendFeed(dt) {
    const c = this.care; this.pouring = false;
    for (const f of this.items) { const u = f.group.userData; if (u.feed) this.tendBowl(f, u.feed, grains(c.food), dt); if (u.tank) this.tendTank(f, u.tank, c.water, dt); }
  },
  tendBowl(f, F, goal, dt) {
    const L = heap(), sudden = F.first || this.editing;
    if (sudden) { if (F.pour) this.endPour(F); F.first = false; F.going = []; if (F.n !== goal) level(F, goal); return; }
    if (!F.pour && goal > F.n + 2) { if (this.still) { this.pantry?.lend((goal - F.n) / N); this.pantry?.back(); level(F, goal); this.sound?.('pour', null, 0.8); this.supper(f); } else this.pour(f, F, goal); }
    if (F.pour) return this.pourOn(f, F, dt);
    // 少了：最上头的一粒缩进嘴里
    F.wait = (F.wait || 0) - dt; if (goal < F.n && F.wait < 0) { F.n--; F.going.push([F.n, 0]); F.wait = F.n - goal > 12 ? 0.02 : 0.16; }
    this.eaten(F, dt);
    this.stirBowl(f, F, dt);
    // 蹦到外面的几粒，谁路过谁捡走
    for (const s of F.spilt) if (s.eat === undefined) { for (const p of this.pets) if (p.onFloor && !p.asleep && p.lv === (f.lv || 0)) { const j = p.rig.joint[4], [x, z] = this.local(f, j.x + p.fwd.x * 0.25 * p.k, j.z + p.fwd.z * 0.25 * p.k); if (hypot(x - s.x, z - s.z) < 0.3) s.eat = 0; } } else { s.eat += dt / 0.35; put(F.P, F.a + s.i, s, 1 - s.eat); }
    F.spilt = F.spilt.filter((s) => !(s.eat >= 1));
  },
  // 刚吃掉的那几粒缩没。接着就倒粮的话，也让它们先缩完
  eaten(F, dt) { if (!F.going.length) return; for (const q of F.going) { q[1] += dt / 0.3; const p = heap()[q[0]]; put(...F.slot[q[0]], p, 1 - q[1], p.x, p.y - 0.02 * q[1], p.z, p.q); } F.going = F.going.filter((q) => q[1] < 1); },
  // 有谁的嘴正埋在里面拱：最上面那几粒跟着动。嘴拿开了、开始倒粮了，慢慢停下来
  stirBowl(f, F, dt) {
    const L = heap(); const who = !F.pour && this.pets.find((p) => p.slot?.f === f && p.reachOut && p.action.mouth), low = max(0, F.n - 26); F.stir += ((who ? 1 : 0) - F.stir) * min(1, dt * 6);
    if (F.stir > 0.02 || F.shook) {
      const to = who ? this.local(f, who.action.mouth.x, who.action.mouth.z) : F.at || [0, 0], [ax, az] = F.at || to, near = min(1, dt * 8), mx = ax + (to[0] - ax) * near, mz = az + (to[1] - az) * near; F.at = [mx, mz]; F.shook = F.stir > 0.02;
      for (let i = low; i < F.n; i++) { const p = L[i], k = F.stir * min(1, (i - low) / 8) * max(0, 1 - hypot(p.x - mx, p.z - mz) / 0.22), t = this.time * 13 + i * 2; put(...F.slot[i], p, 1, p.x + 0.009 * k * sin(t), p.y + 0.012 * k * max(0, sin(t * 0.8 + 1)), p.z + 0.009 * k * cos(t * 1.1), Q.setFromAxisAngle(AX.set(1, 0, 0), 0.25 * k * sin(t * 0.7)).multiply(p.q)); }
    }
  },
  pour(f, F, goal) {
    const L = heap(), from = F.n, n = goal - from, span = clamp(n / 62, 0.35, 2), list = [];
    for (let i = from; i < goal; i++) { const p = L[i], k = 0.32 + 0.2 * random(); list.push({ i, p, slot: F.slot[i], at: 0.78 + (span * (i - from + random() * 0.9)) / n, hx: p.x * k + (random() - 0.5) * 0.05, hz: p.z * k + (random() - 0.5) * 0.05, hy: max(p.y, (L[i - 1]?.top ?? 0.1) + 0.02), spin: (random() - 0.5) * 9, roll: 0.24 + 0.14 * random() }); }
    if (n > 40) for (let i = 0; i < SPILL; i++) if (!F.spilt.some((s) => s.i === i)) { // 有几粒蹦出碗外
      const a = random() * PI * 2, r = 0.64 + random() * 0.34, s = { i, x: sin(a) * r, y: 0.034, z: cos(a) * r, s: 1, q: new Quaternion().setFromAxisAngle(new Vector3(cos(a), 0, sin(a)), PI / 2) }, w = toWorld(f, this.unit, s.x, s.z); if (this.navs[f.lv || 0].clearance(w.x, w.z) < 0.05) continue;
      list.push({ out: s, p: s, slot: [F.P, F.a + i], at: 0.78 + span * (0.35 + 0.6 * random()), hx: sin(a) * 0.2, hz: cos(a) * 0.2, hy: 0.3, spin: 14, roll: 0.62 });
    }
    // 罐子歪向空的那边：横着对镜头，不挡碗；旁边有高东西就换一头
    const az = this.facing?.() ?? 0.4, tall = (s) => { const x = f.x + cos(az) * 0.7 * s, z = f.z - sin(az) * 0.7 * s; return this.items.some((o) => { if (o === f || (o.lv || 0) !== (f.lv || 0)) return false; const a = this.footprint(o); return abs(o.x - x) < a.w + 0.4 && abs(o.z - z) < a.d + 0.4; }) || x < this.span(0)[0] + 0.3 || x > this.span(0)[1] - 0.3; }, side = tall(1) && !tall(-1) ? -1 : 1;
    const J = (this.jar = this.pantry?.lend(n / N) || null); if (J) J.rotation.y = az + (side < 0 ? PI : 0); // 就是桌上储物架里那只粮罐，倒完放回去
    F.pour = { t: J ? -0.3 : 0, n: goal, list, end: 0.78 + span, done: 0 };
    // 正埋头吃着的先退开一步，等倒完再凑上来
    for (const p of this.pets) if (p.slot?.f === f && !p.busy && p.bound === null) p.interrupt(p.eat(), 'eat');
    this.supper(f); this.lookIn(f, F.pour.end + 1.7);
  },
  pourOn(f, F, dt) {
    this.eaten(F, dt); this.stirBowl(f, F, dt); const J = F.pour, t = (J.t += dt), y0 = this.yOf(f.lv), u = this.unit; this.pouring = true;
    if (!J.rang && t > 0.62) { J.rang = true; this.sound?.('pour', null, 0.85); }
    const show = smooth(t / 0.3) * (1 - smooth((t - J.end - 0.42) / 0.3)), tip = smooth((t - 0.28) / 0.55) * (1 - smooth((t - J.end) / 0.45)), up = 0.55 * (1 - show), j = this.jar;
    if (j) { j.visible = show > 0.01; j.position.set(f.x, y0 + (MOUTH + up) * u, f.z); j.scale.setScalar(max(0.001, u * j.userData.size * (0.35 + 0.65 * show))); const a = 1.98 * tip + (tip > 0.98 ? 0.05 * sin(t * 21) : 0); j.userData.turn.rotation.z = a; j.userData.level(smooth((t - 0.5) / 0.35) * tip, clamp((t - 0.78) / (J.end - 0.78), 0, 1)); }
    for (const q of J.list) {
      if (q.done) continue; const e = t - q.at; if (e < 0) continue; const [m, k] = q.slot, p = q.p, H = MOUTH - 0.04 - q.hy, T = sqrt((2 * H) / 15);
      if (e < T) { const a = e / T, r = q.spin * (e - T); put(m, k, p, min(1, 0.4 + e * 9), q.hx * a, MOUTH - 0.04 - H * a * a, q.hz * a, Q.setFromAxisAngle(AX.set(0.6, 0.2, 0.77), r).multiply(p.q)); continue; }
      const s = min(1, (e - T) / q.roll), w = 1 - (1 - s) ** 2, hop = q.out ? 0.2 * 4 * min(s / 0.62, 1) * (1 - min(s / 0.62, 1)) + (s > 0.62 ? 0.03 * sin(((s - 0.62) / 0.38) * PI) : 0) : 0.05 * 4 * s * (1 - s) * (1 - 0.5 * s), g = q.out ? s : w;
      const y = q.out ? q.hy + (p.y - q.hy) * min(1, (s / 0.62) ** 2) + hop : q.hy + (p.y - q.hy) * w * w + hop;
      put(m, k, p, 1, q.hx + (p.x - q.hx) * g, max(y, p.y), q.hz + (p.z - q.hz) * g, Q.setFromAxisAngle(AX.set(p.z, 0, -p.x).normalize(), -(1 - w) * 2.6).multiply(p.q)); if (s === 1) { q.done = true; J.done++; if (q.out) F.spilt.push(q.out); }
    }
    if (t > J.end - 0.1 && J.done > J.list.length * 0.9) this.pouring = false; // 差不多落完了，可以开饭
    if (J.done === J.list.length && t > J.end + 0.75) this.endPour(F);
  },
  endPour(F) { const J = F.pour; F.pour = null; for (const q of J.list) { put(...q.slot, q.p); if (q.out && !q.done) F.spilt.push(q.out); } F.n = J.n; if (this.jar) { this.jar.visible = false; this.jar = null; this.pantry?.back(); } this.pouring = false; },
  // 听见倒粮的声音：近的先竖耳朵，再小跑过来。独居的就它自己
  supper(f) {
    const d = (p) => hypot(p.c.x - f.x, p.c.z - f.z) + 5 * abs(p.lv - (f.lv || 0)), idle = (p) => !p.asleep && !p.busy && !p.link && !p.duet && !p.fond && !p.queue && !p.prop && !p.held && p.mode !== 'wheel' && p.doing !== 'stroked' && !p.inside;
    let left = this.data.solo ? 1 : 3; // 这会儿走不开的，过几秒再叫一回
    for (const p of this.pets) if (!p.asleep) p.hear(f.x, f.z, 0.5, 0.35 + 0.04 * d(p), 2); else if (d(p) < 5) this.later.push([this.time + 1, () => { p.stir = p.asleep; }]);
    for (const at of [1.1, 1.8, 2.6, 4.2, 6.5, 9]) this.later.push([this.time + at, () => {
      if (!left || this.editing || f.gone) return; const p = this.pets.filter((q) => idle(q) && !q.slot && d(q) < 16).sort((x, y) => d(x) / (x.pet.likes.eat || 1) - d(y) / (y.pet.likes.eat || 1))[0];
      if (p) { left--; p.need.food = min(p.need.food, 0.35); p.interrupt(p.eat(), 'eat'); }
    }]);
  },
  // 镜头往那儿凑一点，看完自己退回来；她自己动了镜头就让开
  lookIn(f, secs) {
    if (this.still || this.shot || this.joining || this.view.follow || this.scenic || !this.viewKey) return; const near = innerWidth / innerHeight < 0.85 ? 1.9 : 1.45; if (this.view.zoom >= near) return;
    const s = (this.shot = { on: true, w: 0, x: f.x * 0.92, z: f.z * 0.92, zoom: near, was: this.viewKey() }); this.later.push([this.time + secs, () => { s.on = false; }]);
  },

  tendTank(f, W, v, dt) {
    if (W.first || this.editing) { W.first = false; W.fill = null; W.list = []; W.fizz.visible = false; W.wob = 0; if (W.v !== v || W.set !== v) surface(W, (W.v = v)); return; }
    const drinker = this.pets.find((p) => p.doing === 'drink' && p.slot?.f === f && p.reachOut && p.status === '在喝水');
    if (!W.fill && v > W.v + 0.04) { if (this.still) W.v = v; else { W.fill = { t: 0, from: W.v }; this.lookIn(f, 3); } this.sip(f); }
    if (W.fill) { const q = W.fill; q.t += dt; const e = smooth((q.t - 0.25) / 2); W.v = q.from + (v - q.from) * e; W.wob = max(W.wob, 0.035 * min(1, q.t * 3) * (1 - smooth((q.t - 1.9) / 0.4))); if (q.t > 2.3) W.fill = null; }
    else W.v += (v - W.v) * min(1, dt * 1.6);
    if (drinker) W.wob = max(W.wob, 0.007);
    W.wob *= Math.exp(-dt * 1.7); W.ph += dt * 9; if (abs(W.v - W.set) > 5e-4 || W.wob > 6e-4 || W.moved) { surface(W, W.v, W.wob * sin(W.ph)); W.moved = W.wob > 6e-4; }
    // 气泡：换水时一串，喝水时隔一会儿咕噜一个
    const top = LOW + (HIGH - LOW) * W.v; W.next -= dt; const full = W.fill && W.fill.t > 0.3 && W.fill.t < 2.1;
    if ((full || drinker) && W.next < 0 && W.v > 0.05 && W.list.length < BUB - 1) { W.next = full ? 0.07 + random() * 0.09 : 0.35 + random() * 0.6; const a = random() * 6.3; W.list.push({ y: full ? LOW + random() * 0.2 : LOW + 0.03, x: sin(a) * (full ? 0.13 * random() : 0.02), z: cos(a) * (full ? 0.13 * random() : 0.02), r: full ? 0.014 + 0.018 * random() : 0.026 + 0.012 * random(), v: 0.2, p: random() * 6 }); }
    const live = W.list.length || W.fill; if (!live && !W.fizz.visible) return; W.fizz.visible = !!live;
    for (let i = 0; i < BUB; i++) { const q = W.list[i]; O.quaternion.identity(); if (i === BUB - 1 && full) { const l = (0.5 - top) / 2; O.position.set(0.02, top + l, 0); O.scale.set(0.02 + 0.004 * sin(W.ph * 3), max(0.01, l), 0.02); } else if (q) { q.v = min(0.75, q.v + dt * 1.6); q.y += q.v * dt; const s = 0.012 * sin(q.y * 26 + q.p), k = min(1, (top - q.y) / 0.02 + 1), lim = wide(q.y) - q.r - 0.01, l = hypot(q.x, q.z), m = l > lim ? max(0, lim) / l : 1; O.position.set(q.x * m + s, min(q.y, top), q.z * m); O.scale.set(q.r * (2 - k * 1), q.r * max(0.05, k), q.r * (2 - k * 1)); if (q.y > top + 0.02) q.gone = true; } else O.scale.setScalar(0); O.updateMatrix(); W.fizz.setMatrixAt(i, O.matrix); }
    W.list = W.list.filter((q) => !q.gone); W.fizz.instanceMatrix.needsUpdate = true;
  },
  // 新水：渴了的来喝两口
  sip(f) { const p = this.pets.filter((q) => q.free && !q.asleep && q.need.water < 0.75 && q.lv === (f.lv || 0)).sort((a, b) => a.need.water - b.need.water)[0]; if (p) this.later.push([this.time + 1.8, () => { if (p.free && !this.editing) p.interrupt(p.drink(), 'drink'); }]); },
};
