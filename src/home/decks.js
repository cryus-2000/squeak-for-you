// 几块地面怎么走：每块一张地图，之间一条路。路上一次只走一个方向，另一头的在口子外面等。
// decks 加在小窝上，climber 加在鼠身上。木屋只有一层、还有仓鼠家（home.flat），这里什么都不管。尺寸都问 home.plan（plan.js）
import { Nav, flood, toWorld } from './nav.js';
import { depthIn, near } from './plan.js';
import { EAVE, OUT, PITCH } from './plans/wood.js';
import { clampView, houseView, reachOf } from './view.js';
import { floorHeight } from './room.js';
import { solid } from './shape.js';
import { clamp, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, tan, min, max, random, round, PI, abs } = Math;
const far3 = (a, b) => hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const measure = (P) => { let u = 0; P.forEach((p, k) => { u += k ? far3(P[k - 1], p) : 0; p.u = u; }); return P; };
export function dense(P, step = 0.12) { const D = []; for (let k = 0; k < P.length - 1; k++) { const n = Math.ceil(far3(P[k], P[k + 1]) / step); for (let j = 0; j < n; j++) { const t = j / n, a = P[k], b = P[k + 1]; D.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); } } D.push({ ...P[P.length - 1] }); return D; }
// 每种房子算一遍就够的：每条路上去、下来的中线，尾巴碰的板。按房子分开记，搬了家不会踩到上一家的坡道
const kept = new WeakMap(), of = (P) => { let q = kept.get(P); if (!q) kept.set(P, (q = { shells: [], lines: P.links.map((l) => { const up = measure(P.centre(l.i).map((p) => ({ ...p }))); return { up, down: measure([...up].reverse().map((p) => ({ ...p }))) }; }) })); return q; };
export const makeLinks = (P) => P.links.map((l) => ({ ...l, ...of(P).lines[l.i], riders: [], wait: [], aside: null })); // aside：停在半路、让开了道的那只

// —— 尾巴撞得到的楼房 ——  墙、护栏、坡道、楼板，都当成一块块立着的板：从 a 到 b，高 h0..h1，厚 t
function panels(L) {
  const T = [], P = (a, b, h0, h1, t) => {
    const l = hypot(b[0] - a[0], b[2] - a[2]), nx = (-(b[2] - a[2]) / l) * t / 2, nz = ((b[0] - a[0]) / l) * t / 2, v = []; for (const p of [a, b]) for (const h of [h0, h1]) for (const s of [-1, 1]) v.push([p[0] + nx * s, p[1] + h, p[2] + nz * s]);
    for (const [i, j, k, m] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6]]) for (const q of [i, j, k, i, k, m]) T.push(...v[q]);
  };
  for (const q of L) P(...q);
  return solid(T);
}
// 柱子（zones 里的 post）每种房子都一样挡，不用各自再列一遍
const posts = (P, n) => P.zones.filter((q) => q.key === 'post' && n >= (q.min || 1)).map(({ lv, disc, rect }) => { const [a, b, z, t] = rect ? [rect[0], rect[1], (rect[2] + rect[3]) / 2, rect[3] - rect[2]] : [disc[0] - disc[2], disc[0] + disc[2], disc[1], disc[2] * 2], y = P.floors[lv].y; return [[a, y, z], [b, y, z], -0.1, (lv + 1 < P.base ? P.floors[lv + 1].y : y + 3) - y - 0.1, t]; });
export const shell = (P, n) => (of(P).shells[n] ||= panels([...P.panels(n), ...posts(P, n)]));

const ROOM = { bowl: 3, bottle: 1, bed: 2, rug: 2, hammock: 2 }; // 边上常有两只挨着过的，要有几面宽敞
const FLAT = { az: 0.42, el: 0.72, zoom: 1, x: 0, z: 0, y: null, mode: null, lv: null, follow: null };
// 扒着往外看的那道横木：离栏杆线多远、多高、多厚。房子没写就照木屋的
export const RAIL = { in: 0.06, top: 0.835, thick: 0.12, glass: 0.045 };
// 点的地方被什么挡着：[在 lv 层的东西, 光走到 t] 之前有没有碰上。木屋：楼板、屋顶、左边的墙
const HID = {
  wood(H, o, d, t, lv, at) {
    const { LV } = H.plan, BACK = LV[0].rect[2], n = H.plan.up(H.lvs), e = t - 0.02, top = LV[n - 1], zf = top.front + 0.55, eave = top.y + EAVE;
    for (let l = lv + 1; l < n; l++) { const L = LV[l]; let k = (L.y - 0.1 - o.y) / d.y; if (k > 0 && k < e) { const [x, , z] = at(k); if (x > L.rect[0] - 0.16 && x < OUT && z < L.front + 0.14 && z > BACK) return true; } k = (L.front + 0.14 - o.z) / d.z; if (k > 0 && k < e) { const [x, y] = at(k); if (x > L.rect[0] - 0.16 && x < OUT && y > L.y - 0.25 && y < L.y + 0.11) return true; } }
    if (H.editing) return false;
    let k = (zf - o.z) / d.z; if (k > 0 && k < e) { const [x, y] = at(k); if (abs(x) < OUT + 0.5 && y > eave + (OUT - abs(x)) * tan(PITCH) - 0.16) return true; }
    k = (OUT - o.x) / d.x; if (k > 0 && k < e) { const [, y, z] = at(k); if (z < zf && z > BACK && y > eave) return true; }
    k = (-7.58 - o.x) / d.x; if (k > 0 && k < e && lv !== H.plan.wing /* 侧屋在这面墙外头，看它不隔着墙 */) { const [, y, z] = at(k); let l = 0; while (l + 1 < n && y > LV[l + 1].y - 0.2) l++; if (y > 0 && y < eave && z > BACK && z < (l + 1 < n ? LV[l + 1].front : LV[l].front)) return true; }
    return false;
  },
  // 书架：搁板和两边的侧板
  book(H, o, d, t, lv, at) {
    const { LV } = H.plan, n = H.plan.up(H.lvs), e = t - 0.02, F = LV[2].front, [, X, B] = LV[2].rect, seen = H.editing ? (H.view.lv ?? 0) + 1 : n;
    for (let l = lv + 1; l < seen; l++) { const L = LV[l]; let k = (L.y - 0.1 - o.y) / d.y; if (k > 0 && k < e) { const [x, , z] = at(k); if (x > L.rect[0] - 0.16 && x < X + 0.2 && z < F + 0.14 && z > B) return true; } k = (F + 0.14 - o.z) / d.z; if (k > 0 && k < e) { const [x, y] = at(k); if (x > L.rect[0] - 0.16 && x < X + 0.2 && y > L.y - 0.25 && y < L.y + 0.05) return true; } }
    if (H.editing) return false; for (const s of [-1, 1]) { const k = (s * (X + 0.1) - o.x) / d.x; if (k > 0 && k < e) { const [, y, z] = at(k); if (z > B && z < F && y > LV[1].y && y < LV[n - 1].y + 3 && !(s < 0 && lv === H.plan.wing)) return true; } } return false;
  },
  // 自己列了挡人的平板的（plan.screens）
  screens(H, o, d, t, lv) {
    const v = H.view.lv ?? 9; for (const [below, x0, x1, z0, z1, y0, y1] of H.plan.screens(H.lvs)) { if (lv > below || (H.editing && below >= v)) continue; const m = (y1 - y0) / (x1 - x0), k = (y0 + m * (o.x - x0) - o.y) / (d.y - m * d.x), x = o.x + d.x * k, z = o.z + d.z * k; if (k > 0 && k < t - 0.02 && x > x0 && x < x1 && z > z0 && z < z1) return true; } return false;
  },
  // 别的：只有头顶上那几块地面挡得住
  floors(H, o, d, t, lv, at) { const F = H.plan.floors; for (let l = lv + 1; l < H.plan.up(H.lvs); l++) { const k = (F[l].y - 0.1 - o.y) / d.y; if (k > 0 && k < t - 0.02) { const [x, , z] = at(k); if (depthIn(F[l].area, x, z) > -0.15) return true; } } return false; },
};

export const decks = {
  yOf(lv) { return this.plan.yOf(lv || 0); }, // 这层脚下有多高
  // 第 0 块的地面有多高；铺着布、垫子的地方（plan.mats）是平的。soil 从那块地面算起，尾巴搁在这上面
  earth(x, z) { return (this.room?.ground || floorHeight)(x, z); },
  soil(x, z, lv = 0) { const m = this.plan.mats?.find(({ lv: l = 0, rect: [a, b, c, d] }) => l === lv && x > a && x < b && z > c && z < d); return m ? m.y : lv ? this.plan.floors[lv].cloth + 0.008 : this.earth(x, z) - 0.03; },
  underfoot(i, x, z, y, how) { return this.plan.underfoot(i, x, z, y, how, (this.dirt ||= (a, b) => this.soil(a, b))); },
  // 脚下是什么：bed 垫料、cloth 布、bare 都不是（草地、石子）。没铺垫料的地方不说刨垫料，也扬不起来
  footing(lv, x, z) { return lv ? 'cloth' : this.data.solo || this.plan.bed ? (this.room?.bare?.(x, z) ? 'cloth' : 'bed') : this.plan.mats?.some(({ lv: l = 0, rect: [a, b, c, d] }) => !l && x > a && x < b && z > c && z < d) ? 'cloth' : 'bare'; },
  shell(n = this.lvs) { return shell(this.plan, n); },
  // 这层能摆东西、能走的长方形 [x0, x1, z0, z1]
  rect(lv = 0) { const [W, D] = this.size; return !this.flat ? this.plan.LV[lv].rect : [-W / 2, W / 2, this.mid - D / 2, this.mid + D / 2]; },
  span(lv = 0) { const [W, D] = this.size; return !this.flat ? this.plan.LV[lv].walk : [-W / 2, W / 2, this.mid - D / 2, this.mid + D / 2]; },
  on(lv = 0) { return !this.flat ? this.items.filter((f) => (f.lv || 0) === lv) : this.items; },
  loose(lv) { return this.on(lv).filter((f) => !f.fixed); }, // 能挪能收的，房子自带的不算
  // 一层的地图。L 是这层的家具
  deck(lv, L, cell) {
    const s = L.flatMap((f) => this.solidsOf(f)); if (this.flat) return new Nav(this.size, s, cell, [0, this.mid]);
    const P = this.plan, [a, b, c, d] = P.LV[lv].walk; return new Nav([b - a, d - c], [...this.posts(lv), ...s], cell, [(a + b) / 2, (c + d) / 2], P.edgeOf(lv));
  },
  // 房子自己的柱子、隔板。围着自带的窝的那一圈、自带那件自己的实心处（抽屉和画册）都算它的：刚从里头出来的不硬推
  posts(lv) { const D = this.items?.filter((f) => f.fixed && (f.lv || 0) === lv) || [], own = (q) => D.find((f) => (f.def.soft && hypot(q.x - f.x, q.z - f.z) < 0.01) || (!f.a && f.def.solids.some(([x, z]) => hypot(q.x - f.x - x, q.z - f.z - z) < 0.01))); return this.plan.solidsOf(lv, this.lvs).map((q) => { const f = own(q); return f ? { ...q, f } : q; }); },
  // 尾巴搁在哪么高的面上（自己这块地面）
  tailBed(x, z, lv) { const { mats, LV } = this.plan, m = mats?.find(({ lv: l = 0, rect: [a, b, c, d] }) => l === lv && x > a && x < b && z > c && z < d); return m ? LV[lv].y + m.y : lv ? this.yOf(lv) + 0.008 : this.earth(x, z) - 0.03; },
  // 桌上、墙上的东西在这种房子里摆哪儿（shelf 储物架，wall 小木架，parcel 纸箱，scale 秤）：{ x, y, z, a, k }。low 横着的手机，snug 方一点的屏幕（平板）。木屋自己算，是 null
  anchor(name) { const A = this.flat ? null : this.room.house?.anchors?.(this.lvs), k = innerWidth / innerHeight < 0.85 ? 'tall' : 'wide', q = A && (A[name] ?? A[k]?.[name]); return (q && ((innerHeight < 500 && q.low) || (k === 'wide' && innerWidth / innerHeight < 1.5 && q.snug) || q[k] || q)) || null; },
  // 路口留着走路的地方，别在那儿待着
  inKeep(lv, x, z, m = 0) { return !this.flat && this.plan.keeping(lv, this.lvs, x, z, m); },
  ends(lv) { return this.links.flatMap((l) => [l.from === lv && l.up[0], l.to === lv && l.down[0]].filter(Boolean)); },
  // 头顶还有多高，给屋顶掀多大用
  headroom(f) { const a = this.footprint(f), y = this.plan.LV[f.lv || 0].cloth; let h = 99; if (!this.flat) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) h = min(h, this.plan.ceiling(f.lv || 0, f.x + i * a.w, f.z + j * a.d, this.lvs)); return h - y; },
  // 去那层还有没有地方；一楼总要留一只
  mayGo(p, lv) { return lv === p.lv || (this.through(p, lv) && !(this.star && lv >= this.star.to && p !== this.star.p) && !this.closed(lv) && this.heads(lv) < this.berths(lv) && !this.jammed(p, lv) && !(p.lv === 0 && this.pets.length > 1 && this.heads(0) < 2)); },
  // 路过的那几层没有挤满：满了就先不走，不然堵在半路
  through(p, lv) { const R = this.plan.route(p.lv, lv, this.lvs); return !R || R.slice(0, -1).every(({ link: L, up }) => { const l = up ? L.to : L.from; return this.pets.filter((q) => q !== p && q.lv === l).length <= this.berths(l) && !this.jammed(p, l); }); },
  // 弯边的树台小：等着下楼的也占地方，连正上来的一起数，超过一只就先别来，不然口子上堵成一团
  jammed(p, l) { const { plan } = this; if (!l || l === plan.wing || this.flat || !plan.edgeOf(l) || plan.floors[l].bare) return false; return this.pets.filter((q) => q !== p && (q.lv === l || q.bound === l)).length > this.berths(l); },
  // 阁楼小，摆满了家具就只剩窄窄几块：数数躺得下几只、互相又不堵着路
  berths(lv) {
    const f = this.plan.floors[lv], ROOM = f.room; if ((!this.plan.loft(lv) && lv !== this.plan.wing) || f.bare) return ROOM; const nav = this.navs[lv]; if (nav.berths) return nav.berths;
    const [a, b, c, d] = this.span(lv), L = []; for (let x = a; x <= b; x += 0.25) for (let z = c; z <= d; z += 0.25) if (nav.clearance(x, z) > 0.6 && !L.some((q) => hypot(q[0] - x, q[1] - z) < 2.6)) L.push([x, z]);
    return (nav.berths = clamp(L.length, 1, ROOM));
  },
  share() { const P = this.plan; return P.stages[P.stageAt(this.lvs)].want; }, // 每层大概待几成
  heads(lv) { return this.pets.filter((p) => (p.bound ?? p.lv) === lv).length; },
  // 想换个楼层待待：挑一层，挤的少去；阁楼上一只都没有，就多半往那儿去，不过得先吃饱喝足
  // plan.steer 的房子真的照 want 分：short 是这层还差几只（多了是负的），人多的层坐不住，少的层多待。总有几只在坡道上、在楼上等着下来，都算在楼上，所以底下多要一点
  short(l) { const n = this.lvs - 1, k = 0.05 * (n - 1) * this.pets.length; return this.share()[l] * this.pets.length - this.heads(l) + (l ? -k / n : k); },
  stayFor(p, to) { const { steer, floors } = this.plan, k = steer ? clamp(1.8 + 0.6 * this.short(to), 0.6, 3) : 1; return this.time + k * (this.plan.loft(to) && !steer && !floors[to].bare ? range(80, 160) : range(40, 90)); }, // 爬到阁楼不容易，多待一会儿
  // 高处一只都没有、最该有一只的那层
  lonely(p) { const W = this.share(); let best = null, bd = 0; for (let l = 2; l < this.lvs; l++) { const d = W[l] * this.pets.length - this.heads(l); if (l !== p?.lv && !this.heads(l) && !this.closed(l) && d > bd) { bd = d; best = l; } } return best; },
  // 这只爱待高处还是低处（nature.floor 写的是低、中、高三档，四层的房子按比例折过去）
  taste(p, l) { if (l === this.plan.wing) return p.nature.outing ?? 1; const F = p.nature.floor; if (!F) return 1; const t = (l * 2) / max(2, this.plan.base - 1), i = Math.floor(t); return F[i] + ((F[i + 1] ?? F[i]) - F[i]) * (t - i); },
  elsewhere(p) {
    const W = this.share(), N = this.pets.length, L = this.plan.steer ? W.map((w, l) => (l === p.lv || !this.mayGo(p, l) ? 0 : this.taste(p, l) * max(0.05, this.short(l) + 0.4) ** 1.5 * (l && min(p.need.food, p.need.water) < 0.3 ? 0.3 : 1))) : W.map((w, l) => (l === p.lv || !this.mayGo(p, l) ? 0 : this.taste(p, l) * max(0.08, w * N - this.heads(l) + 0.5) * (this.plan.loft(l) ? (min(p.need.food, p.need.water) < 0.3 ? 0.3 : this.heads(l) ? 1 : 3) : l === this.plan.wing ? this.draw(p) : 1))); let r = random() * L.reduce((a, b) => a + b, 0);
    for (let l = 0; l < L.length; l++) if (L[l] && (r -= L[l]) <= 0) return l; return null;
  },
  restless(p) { if (this.plan.steer) return (p.nature.roam ?? 1) * clamp(0.12 - 0.35 * this.short(p.lv) + (p.lv ? 0.15 * max(0, this.short(0)) : 0), 0.02, 0.8); return (p.nature.roam ?? 1) * (this.lonely(p) ? 0.6 : 0.28) * clamp(1 + 0.8 * (this.heads(p.lv) - this.share()[p.lv] * this.pets.length), 0.3, 3); },

  // —— 搭几层 ——
  // how：grow 一层层落下来，still 不要动画，land(l) 落稳一层叫一次。家具从 getLayout 里拿，所以先 sim.raise() / fold() 再叫它。
  // 返回 { n, secs, moved, shut, wait }：moved 给楼梯口让了地方的家具，shut 楼梯口腾不出来、没搭成，
  // wait 是要收的那层还有鼠，等它们自己走下来（最多 40 秒）再收，收好了 emit('floors')；now 就是不等，直接抱下来
  setFloors(n, { grow = false, still = this.still, land, now = false } = {}) {
    const { LV } = this.plan; n = this.data.solo ? 1 : this.plan.snap(n); const was = this.lvs, folding = this.folding; this.folding = null; if (n === was) return { n, secs: 0, moved: [] };
    if (n < was && !now && this.live && !this.editing) {
      const up = this.pets.filter((p) => p.lv >= n || p.link?.L.to >= n || p.bound >= n);
      if (up.length) { this.folding = { n, till: folding?.n === n ? folding.till : this.time + 60 }; for (const p of up) p.interrupt(p.comeDown(this.plan.home(p.lv, n)), 'down'); return { n, secs: 0, moved: [], wait: true }; }
    }
    let door = { moved: [] }; if (was < 2) { door = this.freeDoor(); if (!door.ok) return { n: was, secs: 0, moved: [], shut: true }; }
    if (this.joining) this.endJoin(); this.dropBox();
    if (n < was) {
      if ((this.toy.lv || 0) >= n) this.moveToy(0, 0, false); for (const t of this.treats.filter((q) => q.lv >= n)) this.takeTreat(t); for (const p of this.papers.filter((q) => q.lv >= n)) this.takePaper(p);
      for (const s of this.shows) if (s.lv >= n) s.t = 99; const gone = this.items.filter((f) => f.lv >= n), move = this.pets.filter((p) => p.lv >= n || p.link?.L.to >= n || p.bound >= n);
      for (const f of gone) this.unplace(f); this.lvs = n; this.refresh(); for (const p of move) p.evict(this.plan.home(p.lv, n));
    } else { this.lvs = n; for (const q of this.getLayout(this.key) || []) if (q.lv >= was && q.lv < n) this.place(q); this.fixtures(); this.refresh(); this.shelved = []; door.moved.push(...this.makeWayFor(was)); }
    const secs = this.room.floors(n, grow && !still ? { grow, still, land } : undefined);
    this.opens = n > was ? { lv: was, at: this.time + secs + 0.3 } : null; this.lookAround(); if (this.editing) this.setFloor(min(this.view.lv ?? 0, n - 1)); this.level();
    // 正在搭的时候，底下的抬头看
    if (n > was && grow && !still && !this.editing) for (const at of [0.35, 0.8]) this.later.push([this.time + at, () => { const p = this.pets.filter((q) => q.free && q.c.z > LV[was].front).sort(() => random() - 0.5)[0]; if (p) p.interrupt(p.gazeUp({ x: p.c.x + range(-1, 1), y: LV[was].y + 1, z: LV[was].front }, secs), 'gaze'); }]);
    // 刚搭好的那层，让最新来的或者胆子最大的先上去看看
    if (n > was && !this.editing) this.send = { lv: n - 1, n, at: this.time + secs + 0.4, till: this.time + secs + 90 };
    return { n, secs, moved: door.moved };
  },
  // 新搭的路落在底下哪件家具上了：挪开，挪不开就收起来（stowed，见 openUp）。站在那儿的抱到旁边
  makeWayFor(was) {
    const moved = []; for (const f of this.items.filter((q) => (q.lv || 0) < was && this.blocks(q))) { if (this.budge(f, () => true)) { moved.push(f); this.refresh(); this.makeRoom(f); } else if (!f.def.keep) { (this.stowed ||= []).push(this.note(f)); this.unplace(f); this.refresh(); } }
    if (was === this.plan.wing && this.plan.floors[was].from) { const at = new Map(this.items.map((f) => [f, [f.x, f.z, f.r].join()])); this.openUp(this.plan.floors[was].from); for (const f of this.items) if (at.get(f) !== [f.x, f.z, f.r].join()) { moved.push(f); this.makeRoom(f); } } // 侧屋的门开在楼上：门口也得走得通
    for (const p of this.pets) if (p.lv < was && !p.inside && !p.link && !p.busy && !p.slot && this.navs[p.lv].clearance(p.c.x, p.c.z) < p.r * 0.7) p.evict(); return moved;
  },
  // 从这层去 lv，头一条路的口子在哪儿
  mouth(p, lv) { const q = this.plan.route(p.lv, lv, this.lvs)?.[0]; if (!q) return p.c; const L = this.links.find((l) => l.i === q.link.i); return (q.up ? L.up : L.down)[0]; },
  // 隔一会儿看一眼，直到有谁在往那层去：先叫底下一层的，路近；头几秒挑手上没事的，再等不到，吃饭喝水的也放下碗跟着去
  scouting() {
    const S = this.send; if (!S || this.time < S.at) return; const { lv } = S, late = this.time > (S.from ??= this.time) + 3; if (this.lvs !== S.n || this.folding || this.time > S.till || this.pets.some((p) => p.lv === lv)) { this.send = null; return; } S.at = this.time + 1;
    if (this.time < (S.sent || 0) + (this.pets.some((p) => p.bound === lv) ? 15 : 4)) return; // 半路耽搁了十几秒的，再叫一只
    const L = this.pets.filter((p) => this.idler(p) || (late && !p.busy && !p.link && !p.asleep && !p.fond && !p.duet && !p.queue && !p.prop && p.mode !== 'wheel' && p.doing !== 'stroked')), bold = (p) => (p === this.pets[this.pets.length - 1] ? 0.5 : 0) + 0.5 * p.pet.likes.explore + 3 * p.lv - 0.12 * (({ x, z }) => hypot(p.c.x - x, p.c.z - z))(this.mouth(p, lv)); const p = L.sort((a, b) => bold(b) - bold(a))[0]; if (p) { S.sent = this.time; p.interrupt(p.scout(lv), 'explore'); }
  },
  // 这层在收、或者还没落稳：先别上去
  closed(lv) { return !!(this.folding && lv >= this.folding.n) || !!(this.opens && lv >= this.opens.lv && this.time < this.opens.at); },
  // 栏杆边上能站的地方，隔 1.2 一处；挑离 x 近、过去也不远的。没有就是 null
  railSpot(p, x = p.c.x) {
    const lv = p.lv, R = ((this.rails ||= {})[lv] ||= this.railings(lv)), W = { ...RAIL, ...this.plan.rail }, y = this.plan.LV[lv].y; let best = null, bd = 1e9;
    R.s.seats.forEach(([qx, , qz, h], i) => {
      if (R.s.taken[i] || R.s.taken[i - 1]?.k + p.k > 1.7 || R.s.taken[i + 1]?.k + p.k > 1.7) return; const s = sin(h), c = cos(h), o = p.nose + 0.06, x1 = h ? qx - s * (o + 0.08) : qx, z1 = h ? qz - c * (o + 0.08) : qz - 0.08 - p.nose - 0.06;
      if ([0, 0.5].some((e) => this.navs[lv].clearance(x1 - s * e, z1 - c * e) < p.r + (e ? 0 : h ? 0.02 : 0.06)) || this.inKeep(lv, x1, z1, h ? 0.2 : 0) || !this.clearOf(p, x1, z1)) return;
      const l = abs(qx - x) + 0.4 * hypot(qx - p.c.x, z1 - p.c.z) + random() + (this.throat(lv, x1, z1) ? 3 : 0); if (l < bd) { bd = l; best = { ...R, i, x: x1, z: z1, h, wall: { ...W, x: qx - s * W.in, z: qz - c * W.in, h, top: y + W.top } }; }
    });
    return best;
  },
  // 这层朝前、扒得着的栏杆（plan.floors[].rails 里标了 peer 的），一段段匀着排开。弯的那几段各朝各的方向
  railings(lv) {
    const F = this.plan.floors[lv], S = []; for (const { line: L, peer } of F.rails || []) if (peer) {
      const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const len = D[D.length - 1], n = Math.floor((len - 1.3) / 1.2) + 1;
      for (let k = 0; k < n; k++) {
        const u = 0.65 + ((len - 1.3) * k) / max(1, n - 1); let i = 1; while (i < L.length - 1 && D[i] < u) i++; const [ax, az] = L[i - 1], [bx, bz] = L[i], l = D[i] - D[i - 1], t = (u - D[i - 1]) / l; let nx = -(bz - az) / l, nz = (bx - ax) / l; const x = L.length > 2 || bz !== az ? ax + (bx - ax) * t : ax + 0.65 + ((bx - ax - 1.3) * k) / max(1, n - 1), z = az + (bz - az) * t;
        if (depthIn(F.area, x + nx * 0.1, z + nz * 0.1) > depthIn(F.area, x, z)) { nx = -nx; nz = -nz; } S.push([x, 0, z, bz === az && nz > 0 ? 0 : atan2(nx, nz)]);
      }
    }
    return { f: { key: 'rail', lv, x: 0, z: 0, a: 0 }, s: { act: 'peek', reach: [0, 0.8, 0], seats: S, taken: S.map(() => null) } };
  },
  // 从 p 那儿往下看得见的一只：醒着的、近的、在动的先看
  below(p) {
    if (p.lv === this.plan.wing) return null; const lv = p.lv, z = this.plan.LV[lv].front, { area } = this.plan.floors[lv], out = (q) => (Array.isArray(area) ? q.z > z + 0.1 : depthIn(area, q.x, q.z) < -0.1), d = (o) => abs(o.c.x - p.c.x) + 0.5 * abs(o.c.z - z - 1.5) + (o.asleep ? 6 : 0) + (o.free ? 0 : 4) + 3 * (lv - o.lv - 1);
    return this.pets.filter((o) => o.lv < lv && !o.link && !o.inside && o.rig.group.visible && out(o.c) && abs(o.c.x - p.c.x) < 6).sort((a, b) => d(a) - d(b))[0] || null;
  },
  // o 察觉到楼上的 p 在看它：闲着就抬头看回去，忙着的只竖竖耳朵，换旁边闲着的一只来看
  glance(o, p, T) { if (o.asleep) return; if (o.free && !this.editing) o.interrupt(o.gazeUp(p, min(T, 4)), 'gaze'); else { const j = p.rig.joint[4]; o.hear(j.x, j.z, j.y - o.y0, 0, 1.8); const q = this.pets.filter((q) => q.free && q.lv === o.lv && q.c.z > this.plan.LV[p.lv].front && abs(q.c.x - p.c.x) < 5)[0]; if (q && !this.editing) q.interrupt(q.gazeUp(p, min(T, 4)), 'gaze'); } },
  // 有谁走到这层来了：醒着的都看它一眼，闲着的也许过来碰碰鼻子
  arrived(p, lv) {
    const L = this.pets.filter((o) => o !== p && o.lv === lv && !o.asleep && !o.link && o.rig.group.visible); for (const o of L) o.hear(p.c.x, p.c.z, 0.5, random() * 0.4, 1.4);
    const o = L.filter((q) => q.free && !q.lean && hypot(q.c.x - p.c.x, q.c.z - p.c.z) < 7)[0]; if (o && !p.duet && p.doing !== 'come' && p.doing !== 'treat' && random() < 0.4) o.interrupt(o.greetTop(p), 'greet');
  },
  tendFloors() {
    if (this.lvs > 1) for (const t of this.treats) if (!t.told) { // 楼下撒了零食，楼上的扒着栏杆看；嘴馋的看两眼就下来
      t.told = true; const P = { x: t.x, y: t.y0 + 0.1, z: t.z }; if (t.z > this.plan.LV[1].front - 0.5) this.pets.filter((p) => p.lv > t.lv && p.free).sort((a, b) => abs(a.c.x - t.x) - abs(b.c.x - t.x)).slice(0, 2).forEach((p, i) => this.later.push([this.time + 0.35 + 0.5 * i, () => { if (p.free) p.interrupt(p.covet(t, P), 'peer'); }]));
    }
    this.fold(); this.scouting(); this.tempt(); this.tendWindow();
  },
  // 过场里头一个上楼的：离楼梯脚近、腿不短的
  // 片子里头一个上楼的：走得过去的里头挑最省事的；一个都过不去就不拍谁上楼
  climberFor(n, but) { const L = this.links.find((l) => l.to === n), S = L?.up[0], from = L ? L.from : n - 1, k = this.keen?.p; if (k && k !== but && this.time < this.keen.till + 6 && k.lv === from && k.onFloor && !k.asleep && !k.fond && !k.held && !k.standsOff(n)) { const d = (p) => hypot(p.c.x - S.x, p.c.z - S.z); if (d(k) < 1.4 || !this.pets.some((p) => p !== k && p !== but && p.lv === from && p.k > 0.85 && p.onFloor && !p.asleep && !p.queue && d(p) < 1.4)) return k; } /* 早就在楼梯脚等着的；可要是有谁站得更靠里，就让里头那只先上 */ return S && this.pets.filter((p) => p !== but && p.lv === from && p.k > 0.85 && !p.lean && !p.held && !p.denned && !p.over && (this.idler(p) || (p.onFloor && !p.asleep && !p.fond && !p.queue && p.mode !== 'wheel' && !p.link))).map((p) => [p, p.wayTo(S)]).filter(([, d]) => d < 1e3).sort((a, b) => a[1] - b[1])[0]?.[0] || null; },
  // 手头没什么要紧事，能叫去别处的：没在睡、没在吃、没在跟谁玩，也没被摸着
  idler(q) { return !q.busy && !q.link && !q.inside && !q.slot && !q.asleep && !q.fond && !q.duet && !q.queue && !q.prop && !q.lean && !q.held && q.bound === null && !(q.fresh > this.time) && !(q.glow > this.time) && (q.mode === 'still' || q.mode === 'track') && ['explore', 'loaf', 'wash', 'rear', 'idle', 'burrow', 'visit', 'gaze'].includes(q.doing); },
  // 阁楼空了一会儿：闲着的、吃饱喝足的里头挑一只，让它想起来上去看看
  tempt() {
    const top = this.lonely(); if (top === null || this.send || this.folding) { this.vacant = this.time + range(3, 9); return; } if (this.time < (this.vacant ?? 0)) return; this.vacant = this.time + range(2, 5);
    const p = this.pets.filter((q) => this.idler(q) && min(q.need.food, q.need.water) > 0.2 && q.need.energy > 0.2 && this.mayGo(q, top)).sort((a, b) => b.lv - a.lv + (b.pet.likes.explore - a.pet.likes.explore) * random())[0]; if (p) p.interrupt(p.upstairs(top), 'upstairs');
  },
  // 两条路的口子挨着（树屋的高台上：坡道顶和桥头）：那条路上有谁正要从这儿出来，或者要同时到同一个口子，先等等
  crossing(L, me) {
    if (this.links.length < 2 || !this.plan.busy) return false; const A = me.up ? L.up : L.down, s = A[0], e = A[A.length - 1], len = e.u, at = (p, q) => hypot(p.x - q.x, p.z - q.z) < 1.4 && abs(p.y - q.y) < 0.6;
    return this.links.some((K) => K !== L && K.riders.some((r) => { const B = r.up ? K.up : K.down, d = B[B.length - 1], left = d.u - r.u; return (at(d, s) && left < 3.6 && !(r.held > 5) /* 它就堵在口子上，等的正是我：我先走，口子才空得出来 */) || (at(d, e) && abs(left - len) < 3); }));
  },
  // 另一条路上的也要在同一个地方下来，它更近：我在后头等一等，免得两只在坡口脸对脸顶住
  merging(L, me) {
    if (this.links.length < 2) return false; const A = me.up ? L.up : L.down, e = A[A.length - 1], mine = e.u - me.u; if (mine < 1.6 || mine > 3.4) return false;
    return this.links.some((K) => K !== L && K.riders.some((r) => { const B = r.up ? K.up : K.down, d = B[B.length - 1]; return r.p.link && d.u - r.u < mine && hypot(d.x - e.x, d.z - e.z) < 2.2 && abs(d.y - e.y) < 0.6; }));
  },
  // 要收起来的那几层上还有谁：都叫下来。时候到了还有正走在路上的，再等一会儿
  fold() { const F = this.folding; if (!F) return; for (const p of this.pets) if (!p.link && !p.busy && !p.queue && ((p.bound >= F.n && p.bound > p.lv) || (p.lv >= F.n && p.doing !== 'down' && p.doing !== 'aside'))) p.interrupt(p.comeDown(this.plan.home(p.lv, F.n)), 'down'); if (this.time > F.till + (this.pets.some((p) => p.link?.L.to >= F.n) ? 20 : 0) || !this.pets.some((p) => p.lv >= F.n || p.link?.L.to >= F.n || p.bound >= F.n)) { this.setFloors(F.n, { now: true }); this.emit('floors', { n: F.n }); } },
  unplace(f) { f.gone = true; this.scene.remove(f.group); f.group.traverse((o) => o.geometry?.dispose()); this.items.splice(this.items.indexOf(f), 1); this.spins = this.spins.filter((s) => s.spin !== f.group.userData.spin); },
  // 家具、零食跟着自己那层楼走：楼层落下来、被提走的时候也一样
  level() {
    if (this.flat && !this.wasUp) return; this.wasUp = !this.flat; const h = this.room.house, up = (l) => (!this.flat ? h.rise(l) : 0), seen = (l) => (!this.flat ? h.seen(l) : !l);
    for (const f of this.items) { const l = f.lv || 0; f.group.visible = seen(l); if (up(l) || f.rose) { f.rose = up(l); f.group.position.y = this.yOf(l) + (f.lift || 0) + f.rose; } }
    for (const L of [this.treats, this.papers, this.shows]) for (const t of L) t.mesh.visible = seen(t.lv || 0);
  },

  // —— 楼梯口 ——  老布置可能把它挡住了
  doorFree() {
    const L = this.on(0); if (L.some((f) => this.blocks(f, max(2, this.lvs)))) return false;
    const nav = this.deck(0, L, 0.25), r = this.girth(), see = flood(nav, this.plan.door, r); return L.every((f) => f.spots.every((s) => [s.from, s.to].every((q) => { if (!q) return true; const w = toWorld(f, this.unit, ...q); return nav.clearance(w.x, w.z) < r || see(w.x, w.z); })));
  },
  // 一开始就有几层的（书架、露营车）：路口被老布置挡着就一件件挪，挪不开的先收起来（stowed），上下总走得通。返回收起来的那几件
  shutAt(lv) { if (!lv) return !this.doorFree(); const E = this.ends(lv); if (!E.length) return false; const nav = this.deck(lv, this.on(lv), 0.25), r = this.girth(), see = flood(nav, E[0], r); return E.some((q) => nav.clearance(q.x, q.z) < r || !see(q.x, q.z)); },
  openUp(from = 0) {
    this.stowed ||= []; const { door } = this.plan;
    for (let lv = from; lv < this.lvs; lv++) {
      if (!this.shutAt(lv)) continue; if (!lv) { const D = this.digging(); for (let n = 0; n < 160 && !D.done; n++) this.dig(); if (D.done && D.L) { this.freeDoor(); if (!this.shutAt(0)) continue; } }
      const E = lv ? this.ends(lv) : [door, ...this.ends(0)], far = (f) => min(...E.map((q) => this.gapTo(f, q))), L = this.loose(lv).filter((f) => !f.def.keep).sort((a, b) => far(a) - far(b)), out = [];
      while (L.length && this.shutAt(lv)) { const f = L.shift(); out.push(f); this.items.splice(this.items.indexOf(f), 1); }
      if (this.shutAt(lv)) for (const f of this.loose(lv)) { const q = this.plan.kitAt(0).find((o) => o.key === f.key); if (q) { Object.assign(f, { x: q.x, z: q.z, r: q.r }); f.top = null; this.sync(f); } } // 剩下吃喝的那两件：回到起步时的位置
      for (const f of out.reverse()) { this.items.push(f); if (!this.shutAt(lv) || this.budge(f, () => !this.shutAt(lv))) continue; this.stowed.push(this.note(f)); this.unplace(f); } // 其实不碍事的放回去，碍事的先试着挪一挪
    }
    this.dug = null; this.refresh(); return this.stowed;
  },
  // 这层挤不挤：楼梯口、粮碗、水壶、软垫、吊床、圆窝边上，都要留得下两只对面走过去的宽度，而且从那儿一路通到宽敞的地方。
  // 返回还差几处 [哪一件（路口是 null）, 差几面]。粮碗要三面都站得开，圆窝、软垫、吊床两面，水壶有一面
  cramped(lv = 0) {
    const nav = this.deck(lv, this.on(lv), 0.25), r = 2 * this.girth() - 0.08, N = nav.d.length, seen = new Uint8Array(N), nx = nav.nx; let best = [];
    for (let k = 0; k < N; k++) if (!seen[k] && nav.d[k] >= r) { const L = [k]; seen[k] = 1; for (let i = 0; i < L.length; i++) { const q = L[i], x = q % nx; for (const j of [x > 0 && q - 1, x < nx - 1 && q + 1, q - nx, q + nx]) if (j !== false && j >= 0 && j < N && !seen[j] && nav.d[j] >= r) { seen[j] = 1; L.push(j); } } if (L.length > best.length) best = L; }
    const P = best.map((k) => [nav.X(k % nx), nav.Z((k / nx) | 0)]), near = (x, z, m) => P.some(([a, b]) => hypot(a - x, b - z) < m), out = [];
    if (this.lvs > 1) for (const q of this.ends(lv)) if (!near(q.x, q.z, r + 0.35)) out.push([null, 2]);
    for (const f of this.on(lv)) { const want = ROOM[f.key]; if (!want) continue; const a = this.footprint(f), n = [[a.w + r, 0], [-a.w - r, 0], [0, a.d + r], [0, -a.d - r]].filter(([x, z]) => near(f.x + x, f.z + z, 0.4)).length; if (n < want) out.push([f, want - n]); }
    return out;
  },
  // 占着路口、树干这些不让摆的地方
  blocks(f, n = this.lvs) { if (f.fixed) return false; const a = this.footprint(f); return !!this.plan.trouble(f.key, f.lv || 0, [f.x - a.w, f.x + a.w, f.z - a.d, f.z + a.d], n, this.solidsOf(f)); },
  // 挪最近的一件，不行再多挪几件。返回 { ok, moved }，挪不开就一切照旧。趁空先找过（seekDoor）的直接用
  freeDoor() {
    const D = this.digging(); while (!D.done) this.dig(); if (!D.L) return { ok: false, moved: [] };
    const moved = D.L.filter(([f, x, z, r]) => f.x !== x || f.z !== z || f.r !== r).map(([f, x, z, r]) => { Object.assign(f, { x, z, r }); f.top = null; this.sync(f); return f; }); if (moved.length) this.refresh(); return { ok: true, moved };
  },
  // 在后面慢慢找，一帧一小段（见 home.frame）。返回找完了没有
  seekDoor() { return !!this.digging().done; },
  digging() { const now = this.loose(0).map((f) => [f.key, f.x, f.z, f.r]).join(); return this.dug?.now === now ? this.dug : (this.dug = { now, run: this.clearings(), done: false, L: null }); },
  dig() { const { value, done } = this.dug.run.next(); if (done) { this.dug.done = true; this.dug.L = value; } },
  // 全在影子上试，真的家具不动。按试过几处算，不看钟：机器慢，找到的也一样
  *clearings() {
    const H = Object.create(this); H.lvs = max(2, this.lvs); H.box = null; H.items = this.items.map((f) => ({ ...f, of: f })); if (H.doorFree()) return [];
    const all = H.loose(0), far = H.items.filter((f) => !all.includes(f)), DOOR = this.plan.door, area = (f) => { const a = H.footprint(f); return a.w * a.d; }, near = [...all].sort((a, b) => H.gapTo(a, DOOR) - H.gapTo(b, DOOR));
    const must = near.filter((f) => H.blocks(f)), more = near.filter((f) => !must.includes(f));
    const sets = []; if (must.length) sets.push(must); for (const f of more.slice(0, 6)) sets.push([...must, f]); for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (more[j]) sets.push([...must, more[i], more[j]]);
    for (let n = 3; n <= more.length; n++) for (let t = 0; t < 3; t++) sets.push([...must, ...(t ? more.slice(0, n + 2).sort(() => random() - 0.5) : more).slice(0, n)]); // 越挪越多，最后整层重摆
    for (let t = 0; t < 12; t++) sets.push([...all]);
    let left = 9000; const old = new Map(all.map((f) => [f, [f.x, f.z, f.r]]));
    for (const [n, S] of sets.entries()) {
      for (const f of all) [f.x, f.z, f.r] = old.get(f), (f.a = (f.r * PI) / 2);
      const stay = all.filter((f) => !S.includes(f)); H.items = [...far, ...stay]; if (left < 0) return null; yield; if (!H.doorFree()) continue; // 不挪它们的话，剩下的自己就挡着
      let ok = true; for (const f of [...S].sort((a, b) => area(b) - area(a) + (n > 21 ? 4 * (random() - 0.5) : 0))) {
        const rest = H.deck(0, H.on(0), 0.25); H.items.push(f); ok = false; let tried = 0;
        for (const [, x, z, r] of H.places(f, 0, old.get(f), n > 21 ? 2 : 0)) { f.x = x; f.z = z; f.r = r; f.a = (r * PI) / 2; if (H.overlaps(f)) continue; if (++tried > 60 && tried % 4) continue; left--; if (!H.problem(f, rest)) { ok = true; break; } if (tried > (S.length > 1 ? 400 : 1500)) break; yield; }
        if (!ok) break;
      }
      if (ok && H.doorFree()) return all.map((f) => [f.of, f.x, f.z, f.r]);
    }
    return null;
  },
  // 这层能放 f 的格子，离 from 近的在前。wild：打乱一点
  places(f, lv, [x1, z1, r1], wild = 0) {
    const P = this.plan, F = P.floors[lv || 0], [a, b, c, d] = this.rect(lv), k = !this.flat ? P.zonesOf(lv, this.lvs).map((q) => ({ rect: P.zoneBox(q) })) : [], L = [], was = f.r; if (!this.flat && F.bare) return L;
    if (!this.flat && !Array.isArray(F.area)) { // 边是弯的：对着 .25 的格子一处处问
      const old = [f.x, f.z, f.a]; for (let r = 0; r < 4; r++) { f.r = r; f.a = (r * PI) / 2; const { w, d: e } = this.footprint(f); for (let x = round((a + w) * 4) / 4; x <= b - w + 0.3; x += 0.25) for (let z = round((c + e) * 4) / 4; z <= d - e + 0.3; z += 0.25) { f.x = x; f.z = z; if (!this.blocks(f)) L.push([hypot(x - x1, z - z1) + (r === r1 ? 0 : 0.8) + wild * random(), x, z, r]); } }
      [f.x, f.z, f.a] = old; f.r = was; return L.sort((p, q) => p[0] - q[0]);
    }
    for (let r = 0; r < 4; r++) { f.r = r; const { w, d: e } = this.footprint(f); for (let x = a + w; x <= b - w + 0.01; x += 0.25) for (let z = c + e; z <= d - e + 0.01; z += 0.25) if (!k.some(({ rect: q }) => min(x + w, q[1]) - max(x - w, q[0]) > 0.01 && min(z + e, q[3]) - max(z - e, q[2]) > 0.01)) L.push([hypot(x - x1, z - z1) + (r === r1 ? 0 : 0.8) + wild * random(), x, z, r]); }
    f.r = was; return L.sort((p, q) => p[0] - q[0]);
  },
  gapTo(f, p) { const a = this.footprint(f); return hypot(max(0, abs(f.x - p.x) - a.w), max(0, abs(f.z - p.z) - a.d)); },
  // 挪到最近一处摆得下、又过得了 ok 的地方
  budge(f, ok, lv = f.lv || 0, ms = 350) {
    const old = [f.x, f.z, f.r], c = this.places(f, lv, old), rest = this.deck(lv, this.on(lv).filter((o) => o !== f), 0.25), began = performance.now();
    for (const [, x, z, r] of c) { f.x = x; f.z = z; f.r = r; f.a = (r * PI) / 2; if (!this.overlaps(f) && !this.problem(f, rest) && ok()) { this.sync(f); return true; } if (performance.now() - began > ms) break; }
    [f.x, f.z, f.r] = old; this.sync(f); return false;
  },
  // 没地方放新的一件：挪开这层的一件试试。lv 不说就一层层试。成了返回新的那件，不成一切照旧
  squeeze(key, lv, budget = 1100) {
    if (!this.flat && lv === undefined) { const at = this.view.lv ?? 0; for (const l of [at, ...this.plan.LV.map((_, i) => i).filter((i) => i !== at && i < this.lvs)]) { const f = this.squeeze(key, l, budget / this.lvs); if (f) return f; } return null; }
    const began = performance.now(), left = () => clamp(budget - performance.now() + began, 40, 350), area = (f) => { const a = this.footprint(f); return a.w * a.d; };
    for (const q of this.loose(lv).sort((a, b) => area(a) - area(b))) {
      if (performance.now() - began > budget) break; const old = [q.x, q.z, q.r], i = this.items.indexOf(q); this.items.splice(i, 1); const f = this.autoPlace(key, null, lv || 0, left()); this.items.splice(i, 0, q); if (!f) continue;
      if (this.budge(q, () => true, undefined, left())) { this.refresh(); this.makeRoom(q); return f; } [q.x, q.z, q.r] = old; this.sync(q); this.unplace(f); this.refresh();
    }
    return null;
  },
  // 搬到别的楼层：最近的摆得下的地方。返回 null 或者为什么不行
  carryTo(f, lv) {
    const was = f.lv; if (lv === (was || 0)) return null; const P = this.plan, { say } = P; if (lv >= this.lvs) return say.shut; const no = P.banned(f.key, lv), why = P.floors[lv].bare ? say.shut : no && (say[no] || no); if (why) return why;
    f.lv = lv || undefined; f.top = null; if (this.budge(f, () => true, lv)) { this.refresh(); return null; } f.lv = was; this.sync(f); return `${P.LV[lv].name}得先挪一挪才放得下`;
  },

  // —— 看哪儿 ——
  // 回到平常的镜头：一层是从前那样；几层时电脑看整栋，竖屏看一窗，矮屏看一楼
  lookAround() { Object.assign(this.view, this.flat ? FLAT : this.scene1()); return this.view; },
  // 整栋
  scene1(mode, lv) { return houseView(this.plan, this.lvs, mode, lv, innerWidth, innerHeight); },
  whole() { if (!this.flat) Object.assign(this.view, this.scene1('house', null)); else this.lookAround(); return this.view; },
  // 只看一层；布置的时候把上面的提走
  setFloor(lv, still = this.still) {
    if (this.flat) return this.lookAround(); lv = clamp(lv, 0, this.lvs - 1); Object.assign(this.view, this.scene1(this.editing ? 'edit' : 'floor', lv));
    if (this.editing) { if (this.selected && (this.selected.lv || 0) !== lv) this.select(null); this.room.house.show(lv, still); } return this.view;
  },
  // 手指划过的那一段，按正在看的地方那么高的平面挪镜头
  pan(x0, y0, x1, y1) {
    const { LV } = this.plan, v = this.view, y = !this.flat ? v.y ?? (v.lv !== null ? LV[v.lv].y : 3) : 0, a = this.onPlane(x0, y0, y), b = this.onPlane(x1, y1, y); if (!a || !b) return; const k = 8 / max(8, hypot(a.x - b.x, a.z - b.z)); v.follow = null; v.x += (a.x - b.x) * k; v.z += (a.z - b.z) * k;
    if (!this.flat && v.lv === null) v.y = clamp(y + ((y1 - y0) / innerHeight) * 2 * (this.cam?.d || 40) * tan((this.camera.fov * PI) / 360), 0, LV[this.plan.up(this.lvs) - 1].y); // 整栋的时候往上划就看高一点的地方，不往屋里钻
  },
  facing() { return this.view.az + (this.flat && innerWidth / innerHeight < 0.85 ? 0.95 : 0); },
  // 光线走到 t 那么远之前，有没有被楼板、屋顶、左边的墙挡住
  hid({ origin: o, direction: d }, t, lv) {
    if (this.flat) return false; const P = this.plan; return (P.screens ? HID.screens : HID[P.type] || HID.floors)(this, o, d, t, lv, (k) => [o.x + d.x * k, o.y + d.y * k, o.z + d.z * k]);
  },
  // 点到哪层的地面上：从上往下找，第一层点得着的就是
  floorAt(px, py) {
    const ray = this.aim(px, py).ray;
    for (let lv = this.lvs - 1; lv >= 0; lv--) { const p = this.onPlane(px, py, this.yOf(lv)), [a, b, c, d] = this.span(lv), { area } = this.plan.floors[lv]; if (!p) continue; if (Array.isArray(area) ? p.x > a - 0.4 && p.x < b + 0.4 && p.z > c && p.z < d + (lv ? 0.08 : 0.4) : depthIn(area, p.x, p.z) > (lv ? -0.08 : -0.4)) { if (this.hid(ray, p.distanceTo(ray.origin), lv)) { if (!lv) return null; continue; } p.lv = lv; return p; } if (!lv) { p.lv = 0; return p; } }
    return null;
  },
  // 点的地方在不在窝里；在就收进能放东西的范围，带上楼层
  within(p) {
    if (!p) return null; const lv = p.lv || 0, [a, b, c, d] = this.span(lv), e = 0.4, edge = this.flat ? null : this.plan.edgeOf(lv);
    if (edge) { if (edge(p.x, p.z) < -e) return null; const h = {}; let { x, z } = p; for (let i = 0; i < 4; i++) { const q = edge(x, z, h); if (q > 0.5) break; const ex = x - h.x, ez = z - h.z, l = hypot(ex, ez) || 1, s = q < 0 ? -1 : 1; x += (ex / l) * s * (0.52 - q); z += (ez / l) * s * (0.52 - q); } return { x, z, lv }; }
    if (p.x < a - e || p.x > b + e || p.z < c - e || p.z > d + e) return null;
    return { x: clamp(p.x, a + 0.5, b - 0.5), z: clamp(p.z, c + 0.5, d - 0.5), lv };
  },
  // 每帧：跟着谁看，就连它的高度一起跟
  trackView(v, dt) {
    const P = this.plan; clampView(P, v); v.x = clamp(v.x, ...reachOf(P, this.lvs)); v.z = clamp(v.z, ...P.view.pan.z); const f = v.follow, h = this.room.house;
    if (f) { const y = f.link ? f.shown[2].y : f.y0; v.y = v.y === null || v.y === undefined ? y : v.y + (y - v.y) * min(1, dt * 3); } else if (v.zoom < 1.1) v.y = null;
    h.look = f ? f.lv : v.lv;
  },
};

export const climber = {
  // 走到 S 有多费劲：路长、转身，被别的鼠挡着、起步转不开身的另加一截；中间过不去的算走不到
  wayTo(S) {
    if (hypot(S.x - this.c.x, S.z - this.c.z) < 1.3) return 0; const near = this.home.pets.filter((o) => o !== this && o.stands(this.lv) && o.mode === 'still').flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 }))), clear = this.nav.path(this.c, S, this.r + 0.06, near), p = clear || this.nav.path(this.c, S, this.r + 0.06); if (!p || p.length < 2) return Infinity;
    const d = wrap(this.ahead(p).h - this.h), room = [1, -1].some((s) => { const D = s > 0 ? d : d - (Math.sign(d) || 1) * PI * 2; return [0.25, 0.5, 0.75, 1].every((q) => { const o = this.fit(this.c.x, this.c.z, this.h + D * q, 0); return o.left < 0.02 && o.l < 0.3; }); });
    return p.reduce((l, q, i) => (i ? l + hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), abs(d)) + (clear ? 0 : 5) + (room ? 0 : 6);
  },
  // 楼上楼下不算邻居。在坡道上的，快到哪层就算哪层的
  stands(lv) { if (this.settleAt) return lv === 0; /* 正翻着围栏：占着一楼围栏边那一小块 */ return this.home.flat ? this.onFloor : this.link ? abs(this.c.y - this.home.yOf(lv)) < 1.3 : this.onFloor && this.lv === lv; },
  // 一层一层走过去。goal 是到了以后还要去的地方
  *travel(lv, { speed = 1.25, until } = {}, goal) {
    this.setOut = this.home.time; for (let n = 0; this.lv !== lv && n < 6; n++) {
      const { home } = this, R = home.plan.route(this.lv, lv, home.lvs), link = (q) => home.links.find((l) => l.i === q.link.i); if (!R) return false; const { up } = R[0], L = link(R[0]);
      const S = (up ? L.up : L.down)[0]; if (!n && !this.cast && (L.wait.length > 1 || this.home.pets.filter((o) => o !== this && o.bound !== null && !home.links.some((l) => l.aside === o)).length > 2 || !this.mayPass(S, lv))) { this.balk = this.home.time + 6; return false; } // 路上堵死了，不白跑一趟
      const next = R.length < 2 ? goal : (R[1].up ? link(R[1]).up : link(R[1]).down)[0];
      if (!(yield* this.climb(L, up, speed, until, next))) { this.balk = this.home.time + 9; return false; } // 上不去就先做点别的
    }
    return this.lv === lv;
  },
  // 走到口子跟前，对面没有来的就上。等太久就算了，去做别的
  *climb(L, up, speed, until, goal) {
    const { home } = this, line = up ? L.up : L.down, S = line[0], me = { p: this, up, u: -9, was: this.status }, W = home.plan.words, level = L.kind === 'level', going = level ? (L.to === home.plan.wing && home.plan.floors[L.to].talk?.pass) || W.over : up ? W.up : W.down, near = () => hypot(S.x - this.c.x, S.z - this.c.z) < 2.5; this.bound = up ? L.to : L.from;
    try {
      if (!(this.cast ? near() || (yield* this.goTo(S.x, S.z, { speed, tries: 4, until: () => near() || until?.() })) : yield* this.trek(S, near, speed, until))) return false;
      me.since = home.time; L.wait.push(me); const from = home.time; let stood = false, fuss = 2;
      for (let n = 0; n < 40; n++) { // 四十几秒还上不去才算了
        while (!this.clearWay(L, me)) {
          if (until?.() || home.time - from > 30) return false; if (this.giving) { yield* this.giveTo(until); stood = false; }
          if (!stood) { // 别堵着口子，站到旁边去
            stood = true; const w = this.standby(S), was = this.status; if (w) yield* this.goTo(w.x, w.z, { speed, tries: 2, until: () => this.clearWay(L, me) || until?.() || this.giving }); this.status = was; if (this.clearWay(L, me)) break; yield* this.faceTo(S); this.rig.setPose('sniff', 5);
          }
          const o = L.riders[0]?.p || L.wait.find((q) => q.up !== up)?.p; this.status = o ? `等${o.pet.name}先${level ? '过来' : up ? '下来' : '上来'}` : level ? W.waitOver : W.wait; this.lookAt = this.earsTo = o ? o.rig.joint[4] : S; if ((fuss -= yield) < 0) { fuss = range(2, 4); this.rig.setPose(random() < 0.4 ? 'groom' : random() < 0.5 ? 'crouch' : 'sniff', 5); }
        }
        this.lookAt = this.earsTo = null; L.riders.push(me); L.wait = L.wait.filter((q) => q !== me); if (stood) this.status = going; let ok = false;
        try { ok = yield* this.ride(L, me, line, speed, goal); } finally { L.riders = L.riders.filter((q) => q !== me); }
        if (ok) return true; if (until?.() || home.time - from > 45) return false; L.wait.push(me); stood = false; if (this.giving) yield* this.giveTo(until); else if (!this.cast && !this.roundTo(S)) yield* this.askWay(S, speed, until); yield* this.wait(range(0.3, 0.8));
      }
      return false;
    } finally { this.bound = this.giving = null; this.lookAt = this.earsTo = null; L.wait = L.wait.filter((q) => q !== me); }
  },
  // 能不能上：空着，或者前面那只和我同方向、已经走开一段。对面等久了就让它先来
  clearWay(L, me) {
    const star = this.home.star; if (star?.to === L.to) return star.p === this && !L.riders.length; // 正拍头一只上楼：别的先等等
    const other = L.wait.find((q) => q.up !== me.up), R = L.riders; if ((R.length && L.cap < 2) || this.home.crossing(L, me)) return false; if (R.length) { const a = R[R.length - 1]; return R.length < 2 && a.up === me.up && a.u - a.p.front - a.p.rump > 2.6 && !(other && this.home.time - other.since > 3); }
    return !other || !me.since || me.since <= other.since;
  },
  // 口子旁边等着的地方：不在进出要走的那一块上
  standby(S) {
    const { home, nav, lv } = this; let best = null, bd = 1e9;
    for (let i = 0; i < 60; i++) { const a = random() * PI * 2, l = range(1.2, 3.8), x = S.x + sin(a) * l, z = S.z + cos(a) * l; if (nav.clearance(x, z) < this.r + 0.08 || home.inKeep(lv, x, z, this.front + 0.15) || !home.clearOf(this, x, z)) continue; const q = hypot(x - this.c.x, z - this.c.z) + 0.6 * l + (home.throat(lv, x, z) ? 4 : 0) + (home.spine(lv).some((p) => hypot(p.x - x, p.z - z) < 0.9) ? 3 : 0); if (q < bd) { bd = q; best = { x, z }; } }
    return best;
  },
  // 从站的地方走到口子、上坡、到顶再走进屋，一口气
  *ride(L, me, line, speed, goal) {
    const { home, k } = this, P = home.plan, onWay = L.kind === 'level' ? P.words.crossing : P.words.on, v0 = speed * k * (this.pet.tempo || 1), r = this.r + 0.06, a = this.action; let to = me.up ? L.to : L.from, U = line[line.length - 1].u, tight = P.floors[to].bare; // tight：那头就是一张窝，走到线的尽头就算到了
    // 从中线的哪一点接上：少绕、少拐
    const near = home.pets.filter((o) => o !== this && o.stands(this.lv)).flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 }))); let best = null, bd = 1e9;
    for (const crowd of this.cast ? [near, []] : [near] /* 片子里头一个上楼的：被挡着也先走过去，边走边请它们让开 */) if (!best) for (let i = 0; i < (P.floors[this.lv].bare ? 26 : 9) && (!i || this.nav.clearance(line[i].x, line[i].z) >= r); i += 2) {
      const p = this.nav.path(this.c, line[i], r, crowd); if (!p || p.length < 2) continue; let l = 0; for (let q = 1; q < p.length; q++) l += hypot(p[q].x - p[q - 1].x, p[q].z - p[q - 1].z);
      const e = p[p.length - 1], q = p[p.length - 2], n = line[i + 1], turn = abs(wrap(atan2(e.x - q.x, e.z - q.z) - atan2(n.x - line[i].x, n.z - line[i].z))), c = l + 1.1 * turn - 0.5 * line[i].u; if (c < bd) { bd = c; best = [p, i]; }
    }
    if (!best) return false; const [way, i0] = best, y0 = this.y0, join = soften([...dense(way.map((p) => ({ x: p.x, y: y0, z: p.z }))).slice(0, -1), ...line.slice(i0)], way.length ? this.nav : null, r);
    const { h, rest: R } = this.ahead(join), rest = join.slice(join.length - R.length); this.rig.setPose('stand', 8); if (!rest.length) return false; if (abs(wrap(h - this.h)) > 0.35) yield* this.face(h); if (abs(wrap(h - this.h)) > 0.9) { yield* this.edge(h); return false; } // 这儿窄，转不过身：顺着身子挪到宽敞点的地方再来
    const hx = this.c.x + sin(this.h) * this.front, hz = this.c.z + cos(this.h) * this.front, off = (q) => abs(wrap(atan2(q.x - hx, q.z - hz) - this.h)); while (rest.length > 3 && rest[1].u === undefined && off(rest[0]) > 1.2) rest.shift(); if (off(rest[0]) > 1.4) { yield* this.faceTo(rest[0]); return false; } // 身子还背着口子：转过来再走，不抄近路
    if (this.pace < 0.1) { this.rig.load = 1; yield* this.wait(0.09); this.rig.load = 0; }
    this.begin(rest, true); let T = this.track, N = this.len; const g = T.findIndex((p) => p.u !== undefined), gate = N[g] - 0.55 /* 再往前脑袋就顶到这层的边了 */, climbing = this.cast ? 1.1 : me.up ? 0.75 : 0.85, W = this.peekIn && !this.cast && P.window?.link === L.i && !L.aside ? P.window : null, uW = W ? line.reduce((m, q) => { const e = hypot(q.x - W.at[0], q.z - W.at[1]); return e < m[0] ? [e, q.u] : m; }, [9, 0])[1] : 0; let s0 = N[g] - T[g].u, peeked = !W, rest0 = P.type === 'wood' && !L.i && speed < 1.7 && random() < 0.3 ? range(2.5, 5) : 0, stuck = 0, out = false, ask = 0, look = 0, redo = 0, idle = 0, mark = this.s, done = false;
    try {
      while (!done || this.s < N[N.length - 1] - 0.01) {
        const dt = yield, end = N[N.length - 1]; me.u = this.s - s0;
        if (!this.link && !done && this.s >= gate) { this.link = { L, up: me.up }; this.busy = true; this.status = onWay; this.wake = L; a.surface = (x, z) => home.underfoot(L.i, x, z, this.c.y, 'foot'); }
        if (!peeked && this.link && me.u - this.front >= uW) { peeked = true; this.peekIn = false; this.windowAt = home.time + range(70, 120); const q = yield* this.atWindow(L, me, line, W); T = this.track; N = this.len; s0 = q.off; if (q.line !== line) { line = q.line; to = me.up ? L.to : L.from; U = line[line.length - 1].u; tight = P.floors[to].bare; goal = null; this.link.up = me.up; } mark = this.s; idle = 0; continue; } // 顺路在圆窗边上停一停
        if (this.link && me.u > U / 2) this.lv = to;
        if (!out && tight && this.link && end - this.s < 0.04) out = true;
        if (!out && !tight && this.link && me.u > U - 1.3 && (look -= dt) < 0) { look = 0.35; const e = this.offRamp(T, to, goal) || (me.u > U - 0.6 && this.offRamp(T, to, goal, 0.25)); /* 快到头了还找不着宽敞的去处：挤一点也先出去，不杵在坡顶上 */ if (e) { out = true; for (const p of e) { const q = T[T.length - 1], l = far3(q, p); if (l > 0.01) { T.push(p); N.push(N[N.length - 1] + l); } } } }
        // 出口外头有谁缩在角落里让不开：不顶着它等，换个方向绕出去
        me.held = this.plug = this.link && P.busy ? idle : 0; if (out && !tight && this.link && idle > 5 && P.busy && home.time > redo) { redo = home.time + 2; if (this.offAgain(max(this.s, s0 + U), to, goal, 0.25 - max(0, me.u - U))) { T = this.track; N = this.len; } }
        let v = v0 * (this.link && me.u > 0.6 && me.u < U ? climbing : 1) * min(1, max(0.22, (N[N.length - 1] - this.s) / (0.5 * k))); if (!out && end - this.s < 0.04) v = 0;
        const lead = L.riders[L.riders.indexOf(me) - 1]; if (lead) v *= clamp((lead.u - lead.p.front - lead.p.rump - me.u - (this.nose - this.front) - 1) / 0.7, 0, 1);
        if (this.link && home.merging(L, me)) { v = 0; idle = 0; }
        // 楼梯顶上那块平台：没人等着就趴下歇一会儿，看看外面；有谁要过就接着走
        if (rest0 && this.link && this.c.z < -3.75 && this.c.x > 7.8 && this.shown[0].z < -3.6 && this.shown[3].z < -3.7 /* 四只脚都在平台上，不踩着坡沿 */) { if (L.wait.length || L.riders.length > 1 || (rest0 -= dt) <= 0) { rest0 = 0; if (this.sitting) { this.sitting = false; this.lookAt = null; this.status = onWay; this.rig.setPose('stand', 6); } } else { if (!this.sitting) { this.sitting = true; this.status = '在楼梯平台上歇歇'; this.rig.setPose('sniff', 4); this.lookAt = home.eye(); } v = 0; idle = 0; } }
        if (this.giving && !this.link && !done) { this.halt(); return false; }
        if (this.blocked()) { // 前面有谁：先请它让让，实在不动就慢慢挤过去
          stuck += dt; if (stuck > 0.8 && home.time > ask) { ask = home.time + 2.4; for (const o of this.inFront()) o.makeWay(home, this); } if (!this.link && !done && stuck > 4) { this.halt(); return false; } v = this.link && stuck > 7 ? 0.35 * k : this.cast && stuck > 1 ? 0.6 * k : 0; if (done && stuck > 2) { this.halt(); return true; }
        } else stuck = max(0, stuck - 2 * dt);
        this.speed += (v - this.speed) * min(1, dt * (v ? 6 : 16)); this.s = min(N[N.length - 1], this.s + this.speed * dt);
        if (this.s > mark + 0.05 || (!this.link && !done && lead && v < 0.05)) { mark = this.s; idle = 0; } else if ((idle += dt) > 3 && !this.link && !done) { this.halt(); return false; /* 还没踏上坡道就顶在墙角、桌腿上不动了：退下来重新找路，别占着楼梯 */ } else if (idle > 25 && this.link) { idle = 0; home.jams = (home.jams || 0) + 1; home.later.push([home.time, () => this.link && this.evict()]); } if (done && idle > 1.5) { this.halt(); return true; } // 进了屋又被家具顶住：重新找路
        if (this.lost && !this.link) { this.halt(); return done; }
        // 整个身子都进屋了：又是地面上的一只，会给别人让路，也能被叫走
        if (this.link && out && abs(this.shown[0].y - home.yOf(to)) < 0.03 && abs(this.shown[4].y - home.yOf(to)) < 0.03 && this.balls.every((b) => home.navs[to].clearance(b.x, b.z) > b.r + 0.01)) { this.link = null; this.busy = false; done = true; this.status = me.was; a.surface = null; this.lv = to; this.c.y = this.y0; this.climbAt = home.stayFor(this, to); L.riders = L.riders.filter((q) => q !== me); home.arrived?.(this, to); }
      }
      this.follow(); this.rest(this.ground); this.c.y = this.y0; this.mode = 'still'; this.speed = 0; this.shift(); return true;
    } finally { this.sitting = false; this.plug = 0; if (this.link) { this.link = null; this.busy = false; a.surface = null; } }
  },
  // 到头以后往屋里走哪几步：整个身子都要离开口子。先看要去的地方顺不顺路，不顺就找块空地
  offRamp(T, to, goal, spare = 0.5, round = false) { // round：只要绕得开大家的路
    const { home } = this, nav = home.navs[to], y = home.yOf(to), E = T[T.length - 1], q = T[T.length - 4], h = atan2(E.x - q.x, E.z - q.z), need = this.front + this.rump + spare, r = this.r + 0.06, others = home.pets.filter((o) => o !== this && o.stands(to)).flatMap((o) => o.circles().map((c) => ({ x: c.x, z: c.z, r: c.r * 0.95 })));
    let best = null, bd = 1e9; const spots = goal ? [goal] : []; for (let i = 0; i < 40; i++) { const s = h + range(-1.3, 1.3) * (i < 16 ? 1 : 1.4) /* 正前方摆着窝：往两边直角拐出去 */, l = range(need, need + 1.8), x = E.x + sin(s) * l, z = E.z + cos(s) * l; if (nav.clearance(x, z) > r && !home.inKeep(to, x, z)) spots.push({ x, z }); if (spots.length > 7) break; }
    for (const [crowd, bend] of round ? [[others, 1.1], [others, 9]] : [[others, 1.1], [[], 1.1], [others, 9], [[], 9]]) { // 拐得太急身子会对折，先挑顺着走的
      for (const s of spots) {
        const p = nav.path(E, s, r, crowd); if (!p || p.length < 2) continue; const D = dense(p.map((v) => ({ x: v.x, y, z: v.z }))); while (D.length > 4 && hypot(D[1].x - E.x, D[1].z - E.z) < 0.35 && (D[1].x - E.x) * sin(h) + (D[1].z - E.z) * cos(h) < 0.6 * hypot(D[1].x - E.x, D[1].z - E.z)) D.splice(1, 1); /* 不往回折 */ measure(D); if (D[D.length - 1].u < need) continue; let i = D.findIndex((v) => v.u >= need); const m = D[min(i, 7)], turn = abs(wrap(atan2(m.x - E.x, m.z - E.z) - h)), e = D[i]; if (turn > bend) continue; while (i < D.length - 1 && home.inKeep(to, D[i].x, D[i].z) && D[i].u < need + 1.2) i++;
        const c = turn + (home.throat(to, e.x, e.z) ? 0.6 : 0) + (s === goal ? 0 : 0.5) + (goal ? 0.12 * hypot(goal.x - e.x, goal.z - e.z) : 0); if (c < bd) { bd = c; best = D.slice(0, i + 1); }
      }
      if (best) break;
    }
    if (!best) return null; return soften([...T.slice(-7), ...best.slice(1)], nav, r, 2).slice(7).map(({ x, z }) => ({ x, y, z }));
  },
  // 从路上 s 那一点起，后半截重新找
  offAgain(s, to, goal, spare) {
    const N = this.len, a = this.at(s), i = N.findIndex((l) => l > s - 0.02); this.at(this.s); if (i < 7) return false; const T = [...this.track.slice(0, i), { x: a[0], y: a[1], z: a[2] }], e = this.offRamp(T, to, goal, spare, true); if (!e) return false;
    const L = [...N.slice(0, i), s]; for (const p of e) { const q = T[T.length - 1], l = far3(q, p); if (l > 0.01) { T.push(p); L.push(L[L.length - 1] + l); } } this.track = T; this.len = L; this.seg = min(this.seg, T.length - 1); this.at(this.s); return true;
  },
  onward() { return this.mode === 'track' ? this.track.slice(this.seg).filter((p, i) => i < 30).map(({ x, z }) => ({ x, z })) : [this.c]; },
  inFront() { const f = this.r * 0.75, g = this.shown[4], P = [0.38, 0.75, 1.1].map((d) => this.at(min(this.len[this.len.length - 1], this.s + d * this.k))); this.at(this.s); return this.home.pets.filter((o) => o !== this && o.around(g.y) && o.circles().some((q) => P.some((a) => hypot(a[0] - q.x, a[2] - q.z) < q.r + f))); },
  around(y) { return this.onFloor || !!this.link ? abs(this.c.y - y) < 1.3 : false; },
  // 挡着上下楼的了：走开一点
  makeWay(home, who, at) {
    if (this.busy || this.fond || this.doing === 'stroked' || (this.doing === 'aside' && this.lived < 4) || (this.next === 'aside' && this.queue)) return;
    if (this.bound !== null && !this.link && !this.cast) return void (this.yielding || (this.giving ||= { who, lane: at ? [at] : who.onward() })); // 自己也在赶路：让开以后接着走
    if (at) return this.interrupt(this.aside({ rect: { x: at.x, z: at.z, a: 0, w: 0.5, d: 0.5 } }), 'aside');
    const g = who.shown[4], P = home.plan, q = P.zonesOf(this.lv, home.lvs).find((z) => !z.solid && z.key !== 'tip' && P.inZone(z, g.x, g.z, 1.5)), k = q && { rect: P.zoneBox(q) };
    this.interrupt(this.aside({ rect: k ? { x: (k.rect[0] + k.rect[1]) / 2, z: (k.rect[2] + k.rect[3]) / 2, a: 0, w: (k.rect[1] - k.rect[0]) / 2, d: (k.rect[3] - k.rect[2]) / 2 } : { x: g.x + sin(who.h) * 0.6, z: g.z + cos(who.h) * 0.6, a: 0, w: 0.4, d: 0.4 } }), 'aside');
  },
  // 去那层看看：刚搭好的时候
  *scout(lv, speed = 2) {
    const W = this.home.plan.wordsFor(this.lv, lv); this.status = W.scout; const p = this.home.freeSpot(this, 0.62, lv); if (!p || !(yield* this.goTo(p.x, p.z, { lv, speed }))) return; this.status = W.first; this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.wait(1.4); this.home.first = { lv, p: this }; if (!(yield* this.peer({ T: 5.5 }))) { yield* this.standUp(2.4); this.lookAt = this.home.eye(); yield* this.wait(1.6); this.lookAt = null; }
    const o = this.home.pets.filter((q) => q !== this && q.lv < lv && q.free && this.home.mayGo(q, lv)).sort((a, b) => b.pet.likes.explore - a.pet.likes.explore)[0]; if (o) o.interrupt(o.upstairs(lv, this), 'upstairs'); this.status = W.first; yield* this.explore();
  },
  // 换个楼层待待
  *upstairs(to, pal) {
    const { home } = this, lv = to ?? home.elsewhere(this), W = home.plan.wordsFor(this.lv, lv ?? this.lv), p = lv !== null && home.freeSpot(this, 0.62, lv); if (!p) this.climbAt = home.time + range(40, 90); if (!p) return yield* this.explore();
    this.status = pal ? (W.find || '上去找') + pal.pet.name : lv > this.lv ? W.higher : W.lower; if (!(yield* this.goTo(p.x, p.z, { lv, speed: range(1.1, 1.6), tries: 3 }))) return; this.status = '在四处闻闻'; this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.wait(range(1, 2.4)); if (lv && random() < 0.5) yield* this.peer(); else if (random() < 0.5) yield* this.standUp(range(1.2, 2.4));
  },
  // 楼上要收起来了，下来
  *comeDown(lv) { while (this.lv > lv && this.home.folding) { this.status = this.home.plan.wordsFor(this.lv, lv).down; const p = this.home.freeSpot(this, 0.62, lv) || this.home.middle(lv); if (!(yield* this.goTo(p.x, p.z, { lv, speed: 1.9, tries: 2 }))) yield* this.wait(0.3); } },

  // —— 扒着栏杆看 ——
  // at：看哪儿（能跟着动的一点，或者一只鼠），不说就在底下找一只。sure：一定要去
  *peer({ at, T = range(3.5, 6), status, calm } = {}) {
    const { home, lv } = this, talk = home.plan.floors[lv]?.talk?.rail; if (!lv || home.flat) return false; const o = at ? (at.rig ? at : null) : home.below(this), dot = at && !at.rig ? at : null, spot = home.railSpot(this, (o ? o.c : dot)?.x); if (!spot) return false;
    const { f, s, i, x, h } = spot, { LV } = home.plan; s.taken[i] = this; this.slot = { f, s, seat: s.seats[i], i };
    this.status = status || (lv === home.plan.wing ? talk?.[0] || '到窗边去' : '到栏杆边上去'); if (!(yield* this.goTo(x, spot.z, { speed: 1.35, near: 0.05, tries: 3 }))) { this.release(); return false; }
    yield* this.face(h); if (abs(wrap(this.h - h)) > 0.3) { this.release(); return false; }
    // 走到跟前闻一闻，再一只爪一只爪地扒上去（见 lean.js）
    const out = lv === home.plan.wing, ease0 = range(0, 6), under = !out && LV[lv - 1].front > LV[lv].front ? lv - 1 : 0, look = () => out && !dot ? { x: x + 1.6 * sin(home.time * 0.35 + ease0), y: 0.5, z: spot.z + 6 } : (o ? (o.lean ? o.rig.joint[4] : { x: o.shown[4].x, y: o.y0 + 0.4 * o.k, z: o.shown[4].z }) : dot || (h ? { x: x + sin(h) * 2.4 + 0.4, y: 0, z: spot.z + cos(h) * 2.4 } : { x: x + 0.6, y: home.yOf(under), z: LV[under].front - 0.6 }));
    yield* this.climbOn(spot.wall); this.gaze = true; this.lookAt = look(); this.earsTo = this.lookAt; this.status = o ? '扒着栏杆看' + o.pet.name : status || (out ? talk?.[1] || '趴在窗边看外面' : '扒着栏杆往下看');
    let seen = !o, wink = calm ? 9 : range(1.6, 2.6), dip = range(0.8, 1.6), low = 0, on = o ? this.index : 0;
    yield* this.wait(T, (t, dt) => {
      if (o && (o.lv === lv || o.gone)) return this.cling(dt); if (!(t > wink && t < wink + 1.3)) { this.lookAt = look(); this.earsTo = this.lookAt; } else this.lookAt = this.earsTo = home.eye(); // 中间抬头看你一眼
      if (!seen && t > 0.7) { seen = true; home.glance(o, this, T + 0.6); }
      // 身子一起一伏地往外够，看得起劲就歪歪头
      if (t > dip) { dip = t + range(1.6, 2.6); low = low ? 0 : 1; } const g = this.lean; g.low += (low - g.low) * min(1, dt * 3); this.cling(dt); g.tilt = this.rig.tilt += (0.2 * sin(t * 0.9 + on) * (t > 1 ? 1 : 0) - this.rig.tilt) * min(1, dt * 2.5); this.action.sniff = 0.65 + 0.35 * sin(t * 1.4);
    });
    this.tell('rail', { with: o ? [o.index] : [], item: 'rail' }); yield* this.climbOff(); this.release(); return true;
  },
  // 上头有谁在看：抬头看回去，有时也站起来够一够
  *gazeUp(o, T = 3) {
    const at = o.rig ? () => o.rig.joint[4] : () => o; this.status = o.pet ? '抬头看' + o.pet.name : '抬头往上看'; const p = at(); this.lookAt = p; this.earsTo = p; this.gaze = true; this.rig.setPose('sniff', 6); this.action.sniff = 1;
    try {
      yield* this.wait(range(0.25, 0.5)); if (hypot(p.x - this.c.x, p.z - this.c.z) > 0.8 && abs(wrap(atan2(p.x - this.c.x, p.z - this.c.z) - this.h)) > 0.5) { yield* this.faceTo(p); this.lookAt = at(); }
      const tall = random() < 0.5; this.rig.setPose(tall ? 'rear' : 'sniff', 4.5); yield* this.wait(T, (t) => { this.lookAt = this.earsTo = at(); this.rig.tilt = 0.12 * sin(t * 1.2) * min(1, t); }); this.rig.tilt = 0; this.rig.setPose('stand', 5); this.gaze = false; yield* this.wait(0.35);
    } finally { this.gaze = false; this.earsTo = this.lookAt = null; }
    if (o.pet && o.lv > this.lv && random() < 0.35 && this.home.mayGo(this, o.lv)) yield* this.upstairs(o.lv, o); // 看着看着就想上去
  },
  // 有同伴刚上来：过去碰碰鼻子
  *greetTop(o) {
    this.status = '去迎' + o.pet.name; this.lookAt = o.rig.joint[4]; for (let t = 0; t < 3.5 && !(o.free && o.lv === this.lv); ) t += yield; this.lookAt = null;
    if (o.free && o.lv === this.lv && hypot(o.c.x - this.c.x, o.c.z - this.c.z) < 7 && (yield* this.approach(o, this.nose + o.nose + 0.3))) yield* this.greetWith(o);
  },

  *covet(t, at) { yield* this.peer({ at, T: range(1.8, 3), status: this.home.plan.wordsFor(this.lv, 0).smell, calm: true }); if (this.home.treats.includes(t) && !t.by && random() < 0.55 * (this.pet.likes.eat || 1)) yield* this.treat(); },
  // 尾巴还拖在坡道上，都进屋了才算完
  tailIn() {
    const { home, lv } = this, P = home.plan, [a, b, c, d] = home.span(lv), edge = P.edgeOf(lv), e = 0.03;
    if (this.rig.tailPts.every((q) => abs(q.y - this.y0) < 1.2 && (edge ? edge(q.x, q.z) > e : q.x > a + e && q.x < b - e && q.z > c + e && q.z < d - e) && !home.links.some((L) => (L.from === lv || L.to === lv) && P.onSlope(L.i, q.x, q.z) && (L.ramp.path || abs(home.underfoot(L.i, q.x, q.z, q.y) - q.y) < 0.6)))) this.wake = null;
  },
};
// 接头的地方抹圆。前 keep 个点不动；地图里面的点抹完也要离家具够远，外面的（门洞、坡道）照原样
export function soften(P, nav, r, keep = 1) {
  const Q = P.map((p) => ({ ...p })), can = P.map((p, i) => i >= keep && i < P.length - 1 && nav.clearance(p.x, p.z) > 0.2);
  for (let n = 0; n < 24; n++) for (let i = 1; i < Q.length - 1; i++) { if (!can[i]) continue; const a = Q[i - 1], b = Q[i + 1], q = Q[i], x = (a.x + 2 * q.x + b.x) / 4, z = (a.z + 2 * q.z + b.z) / 4; if (nav.clearance(x, z) >= min(r - 0.02, nav.clearance(q.x, q.z))) { q.x = x; q.z = z; } }
  return Q;
}
