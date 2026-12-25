// 去楼梯口的那段路：窄的地方别久待，挡着的请让一让，迎面碰上就有一只先退开，等的那只站在宽敞的地方等。
// lanes 加在小窝上，walker 加在鼠身上。只有一层的时候都用不着
import { range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, round } = Math;
const discs = (L) => L.flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 })));

const line = (P) => { const L = []; P?.forEach((p, i) => { const q = P[i + 1]; if (!q) return L.push(p); const n = Math.ceil(hypot(q.x - p.x, q.z - p.z) / 0.25); for (let j = 0; j < n; j++) L.push({ x: p.x + ((q.x - p.x) * j) / n, z: p.z + ((q.z - p.z) * j) / n }); }); return L; };

export const lanes = {
  // 在这儿坐下，会不会把这层的路截断：楼梯口过不去了，或者一大片地方去不了。问到哪格算哪格，记在地图上
  throat(lv, x, z) {
    const nav = this.navs[lv], r = this.girth(), E = this.lvs > 1 ? this.ends(lv) : []; if (!E.length || nav.clearance(x, z) > 0.6 + 2 * r) return false;
    const i = round(x / 0.3), j = round(z / 0.3), memo = (nav.throats ||= new Map()), key = i * 999 + j; if (memo.has(key)) return memo.get(key);
    const { nx, nz, d, cell } = nav, body = new Uint8Array(nx * nz), R = 0.55 + r, x0 = nav.X(0), z0 = nav.Z(0), X = i * 0.3 - x0, Z = j * 0.3 - z0; // 坐着的那只占着的格子
    for (let v = max(0, Math.ceil((Z - R) / cell)); v < nz && v * cell < Z + R; v++) for (let u = max(0, Math.ceil((X - R) / cell)); u < nx && u * cell < X + R; u++) if ((u * cell - X) ** 2 + (v * cell - Z) ** 2 < R * R) body[v * nx + u] = 1;
    const seen = new Uint8Array(nx * nz), st = new Int32Array(nx * nz), fill = (from, on) => { let n = 0, h = 0; const put = (k) => { if (!seen[k] && d[k] >= r && !(on && body[k])) { seen[k] = 1; st[h++] = k; } }; put(from); while (h) { const k = st[--h], u = k % nx; n++; if (u) put(k - 1); if (u < nx - 1) put(k + 1); if (k >= nx) put(k - nx); if (k < d.length - nx) put(k + nx); } return n; };
    const at = E.map((e) => nav.nearest(e.x, e.z, r)); let bad = at[0] >= 0;
    if (bad) { if (!nav.whole) { nav.whole = fill(at[0]); seen.fill(0); } bad = at.some((k) => k >= 0 && body[k]) || fill(at[0], true) < 0.72 * nav.whole || at.some((k) => k >= 0 && !seen[k]); }
    memo.set(key, bad); return bad;
  },
  // 两个楼梯口之间最顺的那条线；等着的、让路的都别站在上面
  spine(lv) { const nav = this.navs[lv], E = this.ends(lv); return (nav.spine ??= E.length > 1 ? line(nav.path(E[0], E[1], this.girth())) : []); },
  // 整个身子横在那儿，会不会挡道
  bars(p, x = p.c.x, z = p.c.z, h = p.h) { return [0, 0.55, -0.55].some((q) => this.throat(p.lv, x + sin(h) * q * p.k, z + cos(h) * q * p.k)); },
};

export const walker = {
  // 开口请得动的：醒着、手上没要紧事。扒着栏杆看的也算
  get polite() { return this.onFloor && !this.link && !this.cast && !this.asleep && !this.fond && !this.held && !this.duet && !this.queue && !this.lean?.dir && !(this.fresh > this.home.time) && this.doing !== 'stroked' && (!this.slot || this.slot.f.key === 'rail' || this.heading || this.bound !== null); },
  // 去 S 的直路，不管路上有谁；还有挡在这条路上的，近的在前
  laneTo(S) {
    const P = this.nav.path(this.c, S, this.r + 0.06), L = []; if (!P) return null; const lane = line(P);
    for (const o of this.home.pets) if (o !== this && o.stands(this.lv)) { const at = lane.findIndex((p, i) => i > 1 && o.circles().some((c) => hypot(c.x - p.x, c.z - p.z) < c.r + this.r - 0.03)); if (at >= 0) L.push({ o, at }); }
    return { lane, blockers: L.sort((a, b) => a.at - b.at) };
  },
  roundTo(S) { return this.nav.path(this.c, S, this.r + 0.06, discs(this.home.pets.filter((o) => o !== this && o.stands(this.lv) && o.mode === 'still'))); },
  // 出发前先看一眼：路上睡着、玩着的把道堵死了，就先不去
  mayPass(S, lv) {
    const { home } = this, stuck = (l) => discs(home.pets.filter((o) => o !== this && o.stands(l) && o.mode === 'still' && !o.polite));
    for (let l = this.lv, up = lv > l; up ? l + 1 < lv : l - 1 > lv; ) { l += up ? 1 : -1; const E = home.ends(l); if (E.length > 1 && !home.navs[l].path(E[0], E[1], this.r + 0.06, stuck(l))) return false; }
    return hypot(S.x - this.c.x, S.z - this.c.z) < 1.5 || !!this.nav.path(this.c, S, this.r + 0.06, stuck(this.lv));
  },
  // 走到楼梯口跟前。前头有谁就先站住，请它让让，让开了再走；迎面来的，先出门的先过
  *trek(S, near, speed, until) {
    const { home } = this; let idle = 0, turns = 0; this.heading = S; this.trekking = true;
    try { for (;;) {
      if (near()) return true; if (until?.() || idle > 16 || turns > 14) return false;
      if (this.giving) { yield* this.giveTo(until); continue; }
      const t0 = home.time, x = this.c.x, z = this.c.z; let ok = false;
      if (this.roundTo(S)) ok = yield* this.goTo(S.x, S.z, { speed, tries: 1, until: () => near() || until?.() || this.giving }); else ok = yield* this.askWay(S, speed, until);
      if (ok && near()) return true; if (home.time === t0) yield; const went = hypot(this.c.x - x, this.c.z - z); if (went < 0.5) { idle += home.time - t0; turns++; if (!ok && !this.giving) { this.greetAhead(S); if (!this.giving) yield* this.wait(range(0.3, 0.7)); } }
    } } finally { this.trekking = false; this.heading = null; }
  },
  greetAhead(S) { const W = this.laneTo(S); for (const b of W?.blockers.slice(0, 2) || []) if (hypot(b.o.c.x - this.c.x, b.o.c.z - this.c.z) < 3.6) this.plead(b.o, S, W.lane); },
  // 请挡着路的让一让，等它们让开。返回空出来没有
  *askWay(S, speed, until) {
    const { home } = this, W = this.laneTo(S); if (!W) { yield* this.wait(0.5); return false; } const first = W.blockers[0]; if (!first) return true;
    const { o } = first; this.asking = home.time; const was = this.status;
    // 走到它跟前隔一点的宽敞地方再等，不挤在窄道里
    let k = -1; W.lane.forEach((p, i) => { if (i < first.at && hypot(p.x - o.c.x, p.z - o.c.z) > 2.6 && !home.throat(this.lv, p.x, p.z)) k = i; });
    for (const b of W.blockers.slice(0, 3)) this.plead(b.o, S, W.lane);
    if (this.giving) return false;
    if (k > 5) yield* this.goTo(W.lane[k].x, W.lane[k].z, { speed, tries: 1, until: () => this.giving || until?.() || !!this.clearNow(S) });
    if (this.giving || until?.()) return false; if (this.roundTo(S)) return true;
    this.lookAt = this.earsTo = o.rig.joint[4]; this.status = `等${o.pet.name}让一让`; this.rig.setPose('sniff', 5);
    try { for (let t = 0, look = 0.3, again = 2.2; t < 6;) { const dt = yield; t += dt; if (this.giving || until?.()) return false; if ((look -= dt) < 0) { look = 0.3; if (this.roundTo(S)) return true; } if (t > again) { again += 2.2; for (const b of this.laneTo(S)?.blockers.slice(0, 3) || []) this.plead(b.o, S, W.lane, true); } } return false; }
    finally { this.lookAt = this.earsTo = null; if (this.status[0] === '等') this.status = was; }
  },
  clearNow(S) { if (this.home.time < (this.peekAt || 0)) return false; this.peekAt = this.home.time + 0.3; return this.roundTo(S); },
  // 对 o 开口。也在赶路的，看谁先出门：晚出门的让早出门的
  plead(o, S, lane, insist) {
    if (!o.polite || (o.doing === 'aside' && o.lived < 5)) return;
    if (!o.heading && o.bound === null) return o.interrupt(o.stepAside(lane, this), 'aside');
    if (o.bound !== null && o.bound === this.bound && hypot(o.c.x - S.x, o.c.z - S.z) < hypot(this.c.x - S.x, this.c.z - S.z)) return; // 去同一处、排在我前头的，不催它：它让开了我也过不去，反倒两只都堵在口子上
    if (o.giving || o.yielding || this.giving) return; if (!o.heading) { if (o.gave < 6) o.giving = { who: this, lane }; return; } // 在楼梯口等着的那只：挪一挪再接着等
    const to = o.heading && o.laneTo(o.heading); if (!to?.blockers.some((b) => b.o === this)) { if (insist && o.mode === 'still' && o.gave < 6) o.giving = { who: this, lane }; return; } // 同一个方向的，等它走远
    const mine = this.bound !== null ? this.setOut : 1e9, his = o.bound !== null ? o.setOut : 1e9, me = his < mine; let [a, b, L] = me ? [this, o, to.lane] : [o, this, lane]; if (!a.refuge(L, b) && (me ? o.refuge(lane, this) : this.refuge(to.lane, o))) [a, b, L] = me ? [o, this, lane] : [this, o, to.lane]; a.giving = { who: b, lane: L };
  },
  // 路上头一段只容一只过的窄道：一串点，从进口到出口。已经在里头的，从脚下算起
  gorge(P) {
    const { nav } = this, one = (x, z) => ![[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([a, b]) => nav.clearance(x + a, z + b) > 0.98); let L = [], way = 0;
    for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], n = Math.ceil(hypot(q.x - p.x, q.z - p.z) / 0.3); for (let j = 0; j < n; j++) { const x = p.x + ((q.x - p.x) * j) / n, z = p.z + ((q.z - p.z) * j) / n; if (one(x, z)) { L.push({ x, z }); L.from ??= way; } else if (L.length > 3) return L; else if (L.length) L = []; way += 0.3; } }
    return L.length > 3 ? L : null;
  },
  // 对面有没有正从这段窄道过来的，或者抢先占了的。我自己已经走进去了就不算
  oncoming(g) {
    if (g.from < 0.4) return null; const at = (p) => { let k = -1, d = 0.75; g.forEach((q, i) => { const l = hypot(q.x - p.x, q.z - p.z); if (l < d) { d = l; k = i; } }); return k; };
    return this.home.pets.find((o) => { if (o === this || !o.stands(this.lv) || !(o.claim || o.heading)) return false; const c = o.claim; if (c) { const a = at(c[0]), b = at(c[c.length - 1]); if ((a >= 0 || b >= 0) && (a < 0 ? g.length : a) > (b < 0 ? (a >= 0 ? a : 0) - 1 : b)) return hypot(o.c.x - g[0].x, o.c.z - g[0].z) > 0.7 || at(o.c) >= 0; } const k = at(o.c); return k >= 0 && o.mode === 'track' && (() => { const q = g[min(k + 1, g.length - 1)], p = g[max(0, k - 1)]; return (q.x - p.x) * sin(o.h) + (q.z - p.z) * cos(o.h) < 0; })(); });
  },
  *holdBack(g, o, speed, until) {
    const was = this.status, d = hypot(g[0].x - this.c.x, g[0].z - this.c.z), lane = o.heading && o.laneTo(o.heading)?.lane, clash = lane && lane.some((p) => hypot(p.x - this.c.x, p.z - this.c.z) < this.r + o.r + 0.15), q = (d > 3.2 || clash) && this.refuge([...g, ...(lane || [])], o, g[0]); this.status = `等${o.pet.name}先过来`;
    if (q) yield* this.run2(q, speed, until); this.lookAt = this.earsTo = o.rig.joint[4]; this.rig.setPose('sniff', 5);
    try { for (let t = 0; t < 9 && !until?.() && !this.giving && this.oncoming(g); t += yield); yield* this.wait(range(0.1, 0.35)); } finally { this.lookAt = this.earsTo = null; this.status = was; }
  },
  // 只走这一小段，不再看窄道
  *run2(q, speed, until) {
    const near = this.home.pets.filter((o) => o !== this && o.stands(this.lv)), p = this.nav.path(this.c, q, this.r + 0.06, discs(near)); if (!p || p.length < 2) return; const { h, rest } = this.ahead(p); if (abs(wrap(h - this.h)) > 0.35) yield* this.face(h); if (abs(wrap(h - this.h)) > 0.9 || !rest.length || until?.()) return; yield* this.run(rest, speed, { until: () => this.giving || until?.() });
  },
  *giveTo(until) { const g = this.giving; this.giving = null; if (g) { this.gave++; this.yielding = true; const was = this.status; try { yield* this.stepAside(g.lane, g.who, until); } finally { this.yielding = false; this.status = was; } } },
  // 能躲开的地方：不在人家要走的线上，不在窄处，走过去也不用从它身上过
  // 坐下、躺下之前：这儿要是过道，先挪到宽敞地方。返回挪开了没有
  *offWay() {
    const { home } = this; for (let n = 0; n < 3 && home.lvs > 1 && !this.inside && home.bars(this); n++) { const p = home.freeSpot(this, 0.62); if (p) yield* this.goTo(p.x, p.z, { speed: 1.4, tries: 3 }); else yield* this.wait(0.5); }
    return home.lvs < 2 || !!this.inside || !home.bars(this);
  },
  refuge(lane, who, by = this.c, loose = false) { // loose：讲究的地方一处都没有，窄一点、在口子边上也行，先错开再说
    const { home, nav, lv, r } = this, L = [], [a, b, c, d] = home.span(lv), near = home.pets.filter((o) => o !== this && o.stands(lv)), gap = r + who.r + (loose ? 0 : 0.12), clear = (x, z) => lane.every((p) => hypot(p.x - x, p.z - z) > gap), off = (x, z) => { const h = atan2(x - this.c.x, z - this.c.z), l = min(0.55 * this.k, hypot(x - this.c.x, z - this.c.z)); return clear(x, z) && clear(x - sin(h) * l, z - cos(h) * l); }, spine = home.spine(lv);
    for (let i = 0; i < 90 && L.length < 14; i++) {
      const s = random() * PI * 2, l = range(0.4, 4), far = i > 50, x = far ? range(a + 0.6, b - 0.6) : by.x + sin(s) * l, z = far ? range(c + 0.6, d - 0.6) : by.z + cos(s) * l;
      if (nav.clearance(x, z) < r + (loose ? 0.03 : 0.08) || !off(x, z) || !home.clearOf(this, x, z) || (!loose && (home.inKeep(lv, x, z, 0.5 * this.k) || home.throat(lv, x, z)))) continue; L.push([hypot(x - this.c.x, z - this.c.z) + (by === this.c ? 0 : 0.7 * hypot(x - by.x, z - by.z)) + 0.4 * abs(wrap(atan2(x - this.c.x, z - this.c.z) - this.h)) - 0.8 * min(1, nav.clearance(x, z) - r) + (spine.some((p) => hypot(p.x - x, p.z - z) < 0.9) ? 1.5 : 0), x, z]);
    }
    L.sort((p, q) => p[0] - q[0]); const body = discs([who, ...near.filter((o) => o.mode === 'still' && o !== who)]); for (const [, x, z] of L.filter((q, i) => i < 2 || i % 7 === 6).slice(0, 4)) if (nav.path(this.c, { x, z }, r + 0.06, body)) return { x, z }; return null;
  },
  // 让一让：走到边上，转过来看着它过去，它过去了再接着做自己的事
  *stepAside(lane, who, until) {
    const { home } = this, passed = () => who.lv !== this.lv || who.link || who.bound === null || who.gone; let q = this.refuge(lane, who); this.status = `给${who.pet.name}让路`; for (let n = 0; !q && n < 4; n++) { if (n && passed()) return true; // 往哪边都躲不开：请它先往后退一退，我才出得去
      if (n < 2 && who.polite && (who.heading || who.bound !== null) && !who.giving && !who.yielding && who.gave < 5) who.giving = { who: this, lane }; this.lookAt = who.rig.joint[4]; yield* this.wait(1.3); this.lookAt = null; q = this.refuge(lane, who) || (n ? this.refuge(lane, who, this.c, true) : null);
    }
    if (!q) return false;
    yield* this.goTo(q.x, q.z, { speed: 1.6, tries: 3 }); const d = () => hypot(who.c.x - this.c.x, who.c.z - this.c.z); if (passed()) return true;
    this.lookAt = this.earsTo = who.rig.joint[4]; this.rig.setPose('sniff', 5); let best = d(); try { for (let t = 0; t < 7 && !passed() && !until?.(); t += yield) { best = min(best, d()); if (best < 2.4 && d() > best + 0.9) break; } } finally { this.lookAt = this.earsTo = null; } return true;
  },
};
