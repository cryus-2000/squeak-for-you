// 新成员上门：一只会动的小纸箱，里头那位探头、走出来、抖抖毛，大家挨个来闻，纸箱收走。
// arrival 加在小窝上，newcomer 加在鼠身上。
import { Critter } from './critter.js';
import { flood, rectDistance, toWorld } from './nav.js';
import { makeFurniture, PARCEL } from './furniture.js';
import { lay } from './paper.js';
import { edgeAt } from './gate.js';
import { overOf } from './plans/over.js';
import { clamp, ease, range, wrap } from './util.js';

const { hypot, sin, cos, min, max, abs, random, PI } = Math;

export const arrival = {
  // 门口的小纸箱：开着就一直在那儿动，点它用 itemAt。找不到放得下的地方就先不放，隔几秒再看
  parcel(on = true) {
    this.wanted = on; if (this.joining) return !!this.box;
    if (on) return !!(this.box || this.setBox()); this.dropBox(); return true;
  },
  // i 从纸箱里出来。它自己走出来、抖完毛就算完；后面同伴来闻、纸箱收走，不用等
  join(i) {
    if (this.joining) this.endJoin();
    const old = this.pets.find((p) => p.index === i);
    return new Promise((done) => {
      const box = !this.editing && this.live !== false && (this.box || this.setBox(true)); this.wanted = false;
      const p = old || new Critter(this, i); if (!old) { this.pets.push(p); this.scene.add(p.rig.group); }
      // 实在没地方放纸箱（或正在布置）：直接抱到空地上
      if (!box) {
        p.evict(0); if (this.editing) p.rig.group.visible = false;
        else { const s = this.frontSpot(p) || p.c, e = this.eye(); p.put(s.x, s.z, Math.atan2(e.x - s.x, e.z - s.z)); p.rig.tailReady = false; p.rig.feet.forEach((f) => (f.ready = false)); p.pose(1 / 60); }
        return done(i);
      }
      p.unfond(); p.script.return(); p.queue = null; p.release(); p.busy = false; p.inside = p.shed = p.cup = null; p.tidy(); p.rig.group.visible = false;
      const c = toWorld(box, this.unit, 0, -0.06); p.put(c.x, c.z, box.a, 0); p.c.y = 0.03 * this.unit + (box.y || 0); p.over = box.out ? box : null;
      p.inside = { f: box, s: box.def.spots[0], i: 0 }; p.busy = true;
      const J = this.joining = { p, box, done: () => { if (done) done(i); done = null; }, out: false, seen: [], met: 0, next: 0, end: 0 };
      p.doing = 'arrive'; p.script = p.arrive(this.joining); p.lived = 0; box.stir = 0.9; this.blocking(box).forEach((o) => o.giveWay(box)); if (!this.reel) this.gather(J); // 过场里等镜头定了再叫
      J.arrived = () => { if (J.out) return; const e = box.land || toWorld(box, this.unit, 0, 1.77 + (p.rump + 0.1) / this.unit), at = this.eye(); p.busy = false; p.swap(p.linger()); p.stand(e.x, e.z, Math.atan2(at.x - e.x, at.z - e.z)); p.shed = box.out ? null : box; box.open = 1; box.down = box.out ? 0 : 1; if (!J.out) { J.out = true; J.next = this.time + 0.2; p.fresh = this.data.solo ? 0 : this.time + 24; J.done(); } }; // 跳过：已经站在箱子外面了
      this.shot = { on: true, w: 0, x: c.x * 0.8, z: c.z * 0.8, zoom: max(1.55, this.view.zoom), was: this.viewKey() };
    });
  },
  // 纸箱一响，附近几只围过来等着：站在它走出来以后的位置四周，不挡箱口
  // ok：过场里哪些地方站得，别挡着镜头
  gather({ p, box }, ok) {
    const u = this.unit, E = box.land || toWorld(box, u, 0, 1.77 + (p.rump + 0.1) / u), used = [], list = this.pets.filter((o) => o !== p && !o.lv && !o.pet.hamster && !o.busy && !o.queue && !o.fond && o.mode !== 'wheel' && !o.prop && o.doing !== 'stroked');
    const far = (o) => hypot(o.c.x - E.x, o.c.z - E.z) + (o.asleep ? 9 : 0) + (o.inside || o.slot ? 3 : 0); list.sort((a, b) => far(a) - far(b)); let n = 0;
    for (const o of list) {
      if (n > 2 || (o.asleep && n > 1)) break; const R = o.nose + p.nose + 0.3; let best = null, bd = 1e9;
      for (const a of [0, 0.9, -0.9, 1.6, -1.6]) {
        const x = E.x + sin(box.a + a) * R, z = E.z + cos(box.a + a) * R, d = hypot(o.c.x - x, o.c.z - z); if (d > bd || (ok && !ok({ x, z })) || this.nav.clearance(x, z) < o.r + 0.06 || used.some((q) => hypot(q.x - x, q.z - z) < 1.25) || !this.nav.path(o.c, { x, z }, o.r + 0.06)) continue;
        bd = d; best = { x, z };
      }
      if (best) { used.push(best); n++; o.interrupt(o.watch(best, E, this.joining), 'watch'); }
    }
  },
  // 箱口放倒以后占的那一块
  apron(f) { if (f.crate) return { x: f.x, z: f.z, a: 0, w: 1.3, d: 1 }; return { ...toWorld(f, this.unit, 0, 1.34), a: f.a, w: 0.7 * this.unit, d: 0.44 * this.unit }; },
  // 谁的身子、尾巴还在那一块上
  blocking(f, tails) {
    if (f.out) return [];
    const s = this.apron(f), y = 0.8 * this.unit;
    return this.pets.filter((p) => p.rig.group.visible && !p.lv && !p.link && p.inside?.f !== f && (p.circles().some((c) => rectDistance(s, c.x, c.z) < c.r) || (tails && p.rig.tailPts.some((q) => q.y < y && rectDistance(s, q.x, q.z) < 0.1))));
  },
  // 半路被打断（去布置、切走）：直接站好，纸箱拿走
  endJoin() {
    const J = this.joining; if (!J) return; this.joining = null; if (this.shot) this.shot.on = false;
    if (!J.out) { this.dropBox(); J.p.evict(); if (this.editing) J.p.rig.group.visible = false; } else this.dropBox();
    J.done();
  },

  setBox(now) {
    if (this.editing) return null; const f = this.nook(now); if (!f) return null;
    f.group = makeFurniture('parcel', this.unit); f.group.rotation.order = 'YXZ'; f.spots = f.def.spots; f.t = 0; f.stir = 0; f.next = 0.8; f.drop = 1; f.nosy = this.time + range(3, 6);
    this.scene.add(f.group); this.box = f; this.sync(f); this.refresh();
    for (const p of this.pets) if (!p.lv && !p.inside && !p.busy && p.circles().some((c) => hypot(...this.nav.push(c.x, c.z, c.r * 0.8)) > 0.3)) p.evict();
    for (const L of [this.treats, this.papers]) for (const t of L) if (!t.lv) { const n = this.nav.push(t.x, t.z, 0.3); t.mesh.position.x = t.x += n[0]; t.mesh.position.z = t.z += n[1]; t.low = undefined; } for (const t of this.papers) if (!t.lv) lay(this, t);
    return f;
  },
  dropBox() {
    const f = this.box; if (!f) return; this.box = null; f.gone = true; this.scene.remove(f.group); f.group.traverse((o) => o.geometry?.dispose()); this.refresh();
    for (const p of this.pets) if (p.shed === f) p.shed = null;
  },
  // 纸箱放哪儿：不压家具、不堵任何门口和路、箱口前面有空地，尽量背靠围栏、口朝着你。
  // 家具多了找不到这么好的地方，就放宽一次：门前短一点也行，临时挡着谁也没在用的门口也行（见 spare）
  nook(now) { return this.scan(now, 0) || this.scan(now, 1) || (!this.joining && this.car?.rider && this.car.stile?.a != null && this.wanted ? null : this.outside()); }, // 花房的梯子正有鼠要用：过一会儿再摆
  // 窝里实在没空地：纸箱搁在矮围栏外面的桌上，箱口对着围栏，中间留一截走路的地方，到时候走出来，自己爬过围栏（over.js）。
  // 里头正对着一小块落脚的地方；花房只从小木梯那儿爬。桌上连这一截也腾不出来，才紧挨着围栏放，见 outside
  berth() {
    const F = overOf(this.type, this.flat), u = this.unit; if (!F || (F.ladder && (this.car?.stile.a == null || this.car.rider)) /* 有谁还在外面开车，梯子得给它留着 */) return null; const [x0, x1, z0, z1] = this.span(0), tall = innerWidth / innerHeight < 0.85, y = this.room.looks.now.table === 'oak' ? -0.5 : -0.47, big = this.pets.reduce((m, p) => (p.k > (m?.k || 0) ? p : m), null);
    const k = this.data.solo ? big?.k || 1 : max(1, big?.k || 1), r = this.data.solo ? big?.r || 0.34 : max(0.36, big?.r || 0), d = 1.18 * k, gap = F.edge + 0.12 + 1.71 * u, lip = F.edge + 0.12 + 0.4 * u, C = this.car, P = C?.plan?.box || [], seen = !this.flat && tall ? this.plan.view?.window : null /* 手机竖着只看得见房子的一截，尽量摆在那一截前头 */; let best = null, bd = 1e9;
    for (const side of this.lvs > 1 || !this.flat ? [0] : [0, 1]) {
      const [a0, a1] = side ? [z0, z1] : [x0, x1], mid = (a0 + a1) / 2, want = mid + (side ? 0.12 : -0.12) * (a1 - a0), L = []; if (F.ladder) L.push(C.stile.a); else for (let a = a0 + 1.1 * u; a <= a1 - 1.1 * u; a += 0.25) L.push(a);
      for (const a of L) {
        const q = 0.35 * abs(a - want) + (side === +tall ? 0 : 4) + (seen ? 3 * max(0, abs(a - seen.x) - seen.half + 1.1) : 0); if (q >= bd) continue; const w = edgeAt({ home: this, plan: { side } }, a); if (!w || abs(wrap(w.h - (side ? PI / 2 : 0))) > 0.05) continue; const at = (o, s = 0) => ({ x: w.x + sin(w.h) * o + cos(w.h) * s, z: w.z + cos(w.h) * o - sin(w.h) * s });
        if (![[-d - 0.78 * k, 0.26 * k], [-d - 0.42 * k, r * 0.8], [-d, r], [-d + 0.4 * k, r * 0.8], [-0.32, 0.28]].every(([o, c]) => { const p = at(o); return this.nav.clearance(p.x, p.z) >= c; })) continue;
        // 梯子只有那一处，纸箱就往旁边、往后挪一点，躲开花箱
        const free = (g, s) => { const box = at(g, s), mouth = at(g - gap + lip, s), m = at(g - 0.38 * u, s), [hw, hd] = side ? [1.38 * u, 0.74 * u] : [0.74 * u, 1.38 * u]; return ![[box, 1.05 * u], [mouth, 0.8 * u]].some(([p, c]) => this.pantry?.near(p.x, p.z, c) || C?.keepOff(p.x, p.z, c) || this.snapper?.near(p.x, p.z, c + 0.5) || (this.sign && hypot(this.sign[0] - p.x, this.sign[1] - p.z) < 0.95 * this.sign[2] + c)) && !P.some(([x, z, b, h]) => abs(x - m.x) < b + hw && abs(z - m.z) < h + hd) && { box, mouth, g }; };
        let B = null; for (const g of F.ladder ? [0, 0.3, 0.6] : [0]) for (const s of F.ladder ? [0, -0.15, 0.15, -0.3, 0.3, -0.45, 0.45] : [0]) if (!B) B = free(gap + g, s); if (!B) continue;
        bd = q; best = { key: 'parcel', ...B.box, r: side ? 3 : 2, a: 0, y, def: PARCEL, out: true, far: true, land: at(-d), mouth: B.mouth, gap: B.g, w, F };
      }
    } return best;
  },
  outside() {
    const far = this.berth(); if (far) return far;
    const u = this.unit, [x0, x1, z0, z1] = this.span(0), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tall = innerWidth / innerHeight < 0.85, r = this.pets.reduce((m, p) => max(m, p.r), 0.3 * u) + 0.1, gap = 0.16 + (PARCEL.size[1] / 2 + 0.12) * u; let best = null, bd = 1e9;
    for (const side of this.lvs > 1 ? [0] : [0, 1]) { // 有楼的时候右边是坡道
      const L = (side ? D : W) / 2 - 1.1 * u, H = (side ? W : D) / 2, at = (s, d) => (side ? { x: cx + H + d, z: cz + s } : { x: cx + s, z: cz + H + d }), want = side ? 0.12 * D : -0.12 * W;
      for (let s = -L; s <= L; s += 0.25) for (let d = 1.3 * u; d < 3.4 * u; d += 0.25) {
        if (this.pantry?.near(at(s, gap).x, at(s, gap).z, 1.1 * u) || this.car?.keep(at(s, gap).x, at(s, gap).z, 1.1 * u) || this.snapper?.near(at(s, gap).x, at(s, gap).z, 1.2 * u)) continue; // 别压着桌上的储物架，也别顶着小相机
        const q = 0.35 * abs(s - want) + 1.2 * d + (side === +tall ? 0 : 4); if (q >= bd || ![[0, r], [0.5, r * 0.8], [-0.6, r * 0.8]].every(([o, c]) => { const p = at(s, -d + o * u); return this.nav.clearance(p.x, p.z) >= c; })) continue;
        bd = q; best = { key: 'parcel', ...at(s, gap), r: side ? 3 : 2, a: 0, y: -0.5, def: PARCEL, out: true, land: at(s, -d) };
      }
    }
    return best;
  },
  scan(now, loose) {
    const f = { key: 'parcel', x: 0, z: 0, r: 0, a: 0, def: PARCEL, loose }, u = this.unit, [x0, x1, z0, z1] = this.span(0), c = [], rest = this.deck(0, this.on(0), 0.25);
    const az = this.facing(), sx = sin(az), sz = cos(az), deep = PARCEL.size[1] / 2, lane = loose ? [0.35, 0.9] : [0.35, 0.9, 1.5], win = this.type !== 'wood' && !this.flat && innerWidth / innerHeight < 0.85 && this.plan.view.window; // 手机上只看得见房子的一截：尽量摆在一进来就看得见的那截
    for (let r = 0; r < 4; r++) {
      f.r = r; f.a = (r * PI) / 2; const a = this.footprint(f), face = sin(f.a) * sx + cos(f.a) * sz;
      for (let x = x0 + a.w; x <= x1 - a.w + 0.01; x += 0.25) for (let z = z0 + a.d; z <= z1 - a.d + 0.01; z += 0.25) {
        f.x = x; f.z = z; if (rest.clearance(x, z) < min(a.w, a.d) * 0.8 || this.overlaps(f)) continue;
        if (!lane.every((d) => { const q = toWorld(f, u, 0, deep + d); return rest.clearance(q.x, q.z) >= 0.52 * u; })) continue;
        const wall = min(x - a.w - x0, x1 - a.w - x, z - a.d - z0, z1 - a.d - z), front = max(0, 1.6 * u - (x1 - a.w - x)) * max(0, sx) + max(0, 1.6 * u - (z1 - a.d - z)) * max(0, sz); // 贴着前面的围栏会被挡住
        if (!this.flat && [0, deep + 0.5].some((d) => { const q = toWorld(f, u, 0, d); return this.inKeep(0, q.x, q.z, 0.8 * u); })) continue; // 别堵着楼梯口
        // 它走出来以后，四周有几个能站鼠的位置、门前宽不宽
        const E = toWorld(f, u, 0, deep + 0.9), room = this.data.solo ? 0 : [0, 0.9, -0.9, 1.6, -1.6].filter((d) => rest.clearance(E.x + sin(f.a + d) * 2 * u, E.z + cos(f.a + d) * 2 * u) >= 0.55 * u).length + 2 * min(1.4, rest.clearance(E.x, E.z));
        // 别挨着人家吃饭喝水、进门的位置
        const busy = this.approaches.filter((q) => !q.lv && hypot(q.x - E.x, q.z - E.z) < 1.7 * u).length, blind = this.props(az, E, 2.2); // 门前朝你这边别竖着水壶、跑轮，走出来看不见脸
        c.push([1.2 * blind + 0.9 * busy - 0.7 * room - 1.5 * face - 0.1 * (x * sx + z * sz) + 0.3 * wall + 1.5 * front + (win ? 1.2 * max(0, abs(x - win.x) - win.half + 1.3) : 0), x, z, r]);
      }
    }
    c.sort((p, q) => p[0] - q[0]); const began = performance.now();
    for (const [, x, z, r] of c) {
      f.x = x; f.z = z; f.r = r; f.a = (r * PI) / 2; const a = this.footprint(f);
      if (!now && this.pets.some((p) => !p.lv && !p.inside && p.circles().some((q) => abs(q.x - x) < a.w + q.r && abs(q.z - z) < a.d + q.r))) continue;
      if (this.fitsBox(f, rest)) return f; if (performance.now() - began > 60) break;
    }
    return null;
  },
  fitsBox(f, rest) { return f.out ? this.nav.clearance(f.land.x, f.land.z) > 0.3 : f.loose ? this.spare(f, rest) : !this.problem(f, rest); },
  // 放宽的那一次：吃饭喝水的地方至少留一个，有谁在里头的门口不能堵，剩下还能进的门、地上的鼠、箱口前面，互相都要走得通
  spare(f, rest) {
    const u = this.unit, nav = rest.plus(this.solidsOf(f)), r = this.pets.reduce((m, p) => max(m, p.r), 0.3 * u) + 0.06, doors = [toWorld(f, u, 0, PARCEL.size[1] / 2 + 0.9)];
    if (this.lvs > 1) doors.push(...this.ends(0));
    for (const o of this.on(0)) {
      let had = 0, left = 0;
      for (const s of o.spots) for (const q of [s.from, s.to]) if (q) { const w = toWorld(o, u, ...q); if (rest.clearance(w.x, w.z) < r) continue; had++; if (nav.clearance(w.x, w.z) >= r) { left++; doors.push(w); } }
      if (left < had && (!left && ['bowl', 'bottle'].includes(o.key) || this.pets.some((p) => p.slot?.f === o || p.inside?.f === o))) return false;
    }
    for (const p of this.pets) if (p.stands(0) && !p.link && nav.clearance(p.c.x, p.c.z) >= r) doors.push(p.c);
    const seen = flood(nav, doors[0], r); return doors.every((w) => seen(w.x, w.z));
  },
  // 每一步：纸箱自己动，同伴挨个去闻，最后提走
  tendParcel(dt) {
    const J = this.joining; let f = this.box;
    if (f?.crate) f.stale = false; if (f?.stale && !J) { f.stale = false; const rest = this.deck(0, this.on(0), 0.25); if ((!f.out && this.overlaps(f)) || !this.fitsBox(f, rest)) { this.dropBox(); f = null; } }
    if (!f) { if (this.wanted && !J && this.time > (this.retry || 0)) { this.retry = this.time + 3; this.setBox(); } if (J) this.endJoin(); return; }
    const g = f.group, u = g.userData; f.t += dt;
    if (f.drop > 0) f.drop = max(0, f.drop - dt / 0.4);
    if (!J && (f.next -= dt) < 0) { f.next = range(1.5, 3.2); f.stir = range(0.45, 0.9); if (random() < 0.45) this.sound?.('rustle', null, 0.22); }
    f.stir = max(0, f.stir - dt); const e = min(1, f.stir * 5);
    g.rotation.z = 0.045 * e * sin(f.t * 34); g.rotation.x = 0.02 * e * sin(f.t * 27); g.position.y = (f.y || 0) + this.unit * (0.05 * e * abs(sin(f.t * 17)) + 1.1 * f.drop * f.drop + 7 * (f.up || 0) ** 2);
    const o = f.open || 0, j = 0.16 * e * abs(sin(f.t * 21)); u.flaps[0].rotation.z = j + 4.5 * o; u.flaps[1].rotation.z = -j * 0.7 - 4.52 * o; u.flaps[2].rotation.x = -0.1 * j - 4.48 * o; u.front.rotation.x = 1.57 * (f.down || 0);
    // 等着没人开的时候，偶尔有一只好奇过去闻闻
    if (f.crate) { if (f.up) { f.up = min(1, f.up + dt / 0.9); if (f.up >= 1) { this.packed = null; this.dropBox(); } } return; }
    if (!J) { if (this.time > f.nosy) { f.nosy = this.time + range(14, 26); const q = this.pets.filter((p) => p.free && !p.lv && !p.pet.hamster && p.need.energy > 0.2).sort((a, b) => hypot(a.c.x - f.x, a.c.z - f.z) - hypot(b.c.x - f.x, b.c.z - f.z))[0]; if (q) q.interrupt(q.nosy(f), 'nosy'); } return; }
    if (!J.out) return;
    if (!J.end) J.end = this.time + (this.data.solo ? 2.5 : 28);
    // 一只闻完，下一只再来；最多三只
    const p = J.p, q = J.now; if (q && (q.doing !== 'meet' || this.time > J.since + 15)) J.now = null;
    if (!J.now && !J.wait4 /* 片子里它正看着你，等看完了再围上来 */ && !this.data.solo && this.time > J.next && J.met < 3 && J.seen.length < 5 && p.ready && !p.held) {
      const far = (o) => hypot(o.c.x - p.c.x, o.c.z - p.c.z), n = this.pets.filter((o) => o !== p && o.lv === p.lv && o.free && !J.seen.includes(o)).sort((a, b) => far(a) - far(b))[0];
      if (n) { J.seen.push(n); J.now = n; J.since = this.time; J.next = this.time + 0.5; n.interrupt(n.meet(p), 'meet'); }
    }
    if (J.met > 1 && !J.now && p.fresh) p.fresh = min(p.fresh, this.time + 3);
    if (this.time > J.end || (J.met > 2 && !J.now) || (J.met && !J.now && this.time > J.end - 16)) J.bye = true;
    // 收走之前先把箱口竖回去：板子上还有谁就请它让一让，等空了再竖；一直不走就把箱子原地收小
    if (f.up) f.up = min(1, f.up + dt / 0.9);
    else if (f.shrink) { f.shrink = min(1, f.shrink + dt / 0.4); g.scale.setScalar(max(1e-3, this.unit * (1 - ease(f.shrink)))); }
    else if (J.bye) {
      const L = this.blocking(f, true); J.wait = (J.wait || 0) + dt; f.down = clamp((f.down || 0) + (L.length ? dt : -dt) / 0.45, 0, 1);
      if (L.length && this.time > (J.ask || 0)) { J.ask = this.time + 2.4; L.forEach((o) => o.giveWay(f)); }
      if (!f.down) f.up = 1e-3; else if (L.length && J.wait > (this.blocking(f).length ? 8 : 5)) f.shrink = 1e-3;
    }
    if (this.shot?.on && (J.met || J.bye)) this.shot.on = false;
    if (f.up >= 1 || f.shrink >= 1) { this.joining = null; this.dropBox(); }
  },
};

export const newcomer = {
  // 纸箱里：窸窸窣窣一阵，顶开盖子，扒着箱沿左看右看，箱口放倒，走出来抖抖毛
  *arrive(J) {
    const { box: f } = J, home = this.home, u = home.unit, a = this.action, q = J.quick ? 0.46 : 1, brisk = J.quick ? 0.5 : 1, rim = (s) => { const w = toWorld(f, u, s * 0.17, PARCEL.rim[1]); return { x: w.x, y: PARCEL.rim[0] * u + (f.y || 0), z: w.z }; };
    try {
      this.status = '在小纸箱里'; this.say('rustle', 0.5); yield* this.wait(J.quick ? 0.65 : 0.55); f.stir = 0.6; yield* this.wait(J.quick ? 0.35 : 0.5);
      this.rig.setPose('crouch', 20); this.rig.tailReady = false; this.rig.feet.forEach((q) => (q.ready = false)); this.first = true;
      yield* this.wait(0.32, (t) => { f.open = ease(min(1, t / 0.32)); if (t > 0.1) this.rig.group.visible = true; });
      this.status = '从纸箱里探出头'; a.sniff = 1; const R = rim(0), hang = (t, dt) => this.cling(dt); yield* this.climbOn({ x: R.x, z: R.z, h: f.a, top: R.y, thick: 0.05, glass: 0 }, { sniff: J.quick ? 0.12 : 0.4, brisk }); this.gaze = true;
      const see = (s, d = 2.5) => { const h = f.a + s; return { x: this.c.x + sin(h) * d, y: 0.5, z: this.c.z + cos(h) * d }; };
      this.lookAt = see(0.9); yield* this.wait(0.8 * q, hang); if (!J.quick) { this.lookAt = see(-0.9); yield* this.wait(0.8 * q, hang); } this.lookAt = home.eye(); if (random() < 0.7) this.say('squeak', 0.35); yield* this.wait(0.8 * q, hang);
      yield* this.climbOff(brisk);
      if (f.out) { J.to = J.rest = f.land; if (!f.far || !(yield* this.climbIn(f, J.quick))) yield* this.leapIn(f, J.quick); return; }
      // 箱口要放倒的那一块有谁趴着，先叫它让开
      for (let t = 0, ask = 0; t < (J.quick ? 3 : 14); ) { const L = home.blocking(f); if (!L.length) break; if (t >= ask) { ask = t + 2.4; f.stir = 0.4; L.forEach((o) => o.giveWay(f)); } t += yield; }
      yield* this.wait(0.36, (t) => { f.down = min(1, t / 0.34) ** 2; }); f.down = 1; this.say('place', 0.25);
      this.status = '从纸箱里走出来'; a.sniff = undefined;
      const path = this.path(f, [[0, 0.03, 1], [0, 0.03, 1.66], [0, 0, 2.15]]), pts = path.filter((q) => (q.x - this.c.x) * sin(this.h) + (q.z - this.c.z) * cos(this.h) > this.front + 0.05), n = pts.length;
      pts.push(...this.clearOut(f, pts[n - 1], pts[n - 2] || this.c));
      const to = (J.to = pts[pts.length - 1]), by = pts[pts.length - 2] || this.c, d = this.front / (hypot(to.x - by.x, to.z - by.z) || 1); J.rest = { x: to.x - (to.x - by.x) * d, z: to.z - (to.z - by.z) * d }; /* 站定以后身子中间在哪儿 */ yield* this.run(pts, (J.quick ? 2.7 : 1.15) * this.k, { yieldTo: false });
      this.c.y = 0; this.busy = false; this.inside = null; this.shed = f;
      this.status = '抖了抖毛'; this.rig.setPose('stand', 8); if (J.quick && home.data.solo) yield* this.twirl(); else yield* this.shakeOff(J.quick ? 0.6 : 0.9);
      if (J.quick) yield* this.faceTo(home.eye(), 2);
      this.status = '新来的，正到处看'; this.rig.setPose('sniff', 5); a.sniff = 1; this.lookAt = home.eye(); yield* this.wait(J.quick ? 0.2 : 0.7);
    } finally {
      this.rig.group.visible = !home.editing; this.leanOn = false; if (!J.out) { J.out = true; J.next = home.time + 0.2; this.fresh = home.data.solo ? 0 : home.time + 24; J.done(); }
    }
  },
  // 自己的家自己转一圈：绕着站的地方小跑一圈回来
  *twirl() {
    const k = this.k, R = 0.95 * k, s = [1, -1].find((s) => { for (let i = 0; i < 8; i++) { const a = this.h + s * (i / 8) * PI * 2, x = this.c.x + sin(this.h + (s * PI) / 2) * R - sin(a + (s * PI) / 2) * R, z = this.c.z + cos(this.h + (s * PI) / 2) * R - cos(a + (s * PI) / 2) * R; if (this.nav.clearance(x, z) < this.r) return false; } return true; });
    if (!s) { this.status = '在自己家里转了一圈'; const h = this.h; for (const a of [2.1, 4.2]) yield* this.face(h + a, 3); return; } // 地方窄，就在原地转
    const x0 = this.c.x + sin(this.h) * this.front, z0 = this.c.z + cos(this.h) * this.front, h = this.h + (s * PI) / 2, cx = x0 + sin(h) * R, cz = z0 + cos(h) * R, pts = []; for (let i = 1; i <= 22; i++) { const a = h + (s * i * PI * 1.85) / 22; pts.push({ x: cx - sin(a) * R, y: 0, z: cz - cos(a) * R }); }
    this.status = '在自己家里转了一圈'; yield* this.run(pts, 3 * k, { yieldTo: false });
  },
  // 纸箱在围栏外面：箱口放倒，走到围栏跟前，和去开小车回来的一样爬进窝里。返回 false：爬不了，照老样子
  *climbIn(f, quick) {
    const { home, k, action: a } = this, { w, F, gap, land } = f, u = home.unit, y = f.y + 0.03 * u, h = w.h + PI, at = (o) => ({ x: w.x + sin(w.h) * o, y, z: w.z + cos(w.h) * o }), o = min(gap - 0.1, F.edge + max(this.rump + 0.3, this.nose + 0.26)), d = max(this.nose + 0.09, this.rump + 0.33 * k), L = at(-d), taken = () => home.navs[0].clearance(L.x, L.z) <= this.r * 0.7 || !home.clearOf(this, L.x, L.z); Object.assign(land, { x: L.x, z: L.z });
    yield* this.wait(0.36, (t) => { f.down = min(1, t / 0.34) ** 2; }); f.down = 1; this.say('place', 0.25); this.status = '从纸箱里走到围栏边上'; a.sniff = undefined; this.lookAt = { x: L.x, y: 0.4, z: L.z };
    const e = at(o - this.front), go = (this.c.x - w.x) * sin(w.h) + (this.c.z - w.z) * cos(w.h) - o; if (go > 0.06) yield* this.run([e], (quick ? 2 : 1.1) * k, { yieldTo: false }); this.c.y = y; const p = at(o); yield* this.square(p.x, p.z, h);
    for (let t = 0, ask = 0; t < 8 && taken(); t += yield) if (t >= ask) { ask = t + 2.2; this.shoo(L); }
    this.lookAt = null; this.inside = null; this.busy = true; this.status = '扒着围栏往窝里爬'; let ask = 0; if (!(yield* this.crossRail(w, F, d, true, { desk: y, bold: quick, look: quick ? 0.35 : undefined, clear: (t) => { const no = taken(); if (no && t >= ask) { ask = t + 2.2; this.shoo(L); } return !no; } }))) { this.inside = { f, s: f.def.spots[0], i: 0 }; return false; }
    this.c.y = this.y0; this.busy = false; this.say('rustle', 0.4); yield* this.freshIn(quick); return true;
  },
  *freshIn(quick) {
    this.status = '抖了抖毛'; this.rig.setPose('stand', 8); yield* this.shakeOff(quick ? 0.6 : 0.9);
    this.status = '新来的，正到处看'; this.rig.setPose('sniff', 5); this.action.sniff = 1; yield* this.faceTo(this.home.eye()); this.lookAt = this.home.eye(); yield* this.wait(0.7);
  },
  // 桌上摆得太满，纸箱只能紧挨着围栏：蹲一下，从箱子里直接蹦过矮围栏
  *leapIn(f, quick) {
    const home = this.home, L = f.land, a = this.action, u = home.unit; this.status = '扒着箱沿往窝里看'; this.lookAt = { x: L.x, y: 0, z: L.z }; this.rig.setPose('sniff', 6);
    for (let t = 0, ask = 0; t < 8 && !home.clearOf(this, L.x, L.z); t += yield) if (t >= ask) { ask = t + 2.4; for (const o of home.pets) if (o !== this && o.stands(this.lv) && o.circles().some((c) => hypot(c.x - L.x, c.z - L.z) < c.r + this.r)) o.giveWay(f); }
    this.lookAt = null; a.sniff = undefined; this.status = '一下蹦进窝里'; yield* this.wait(0.3);
    yield* this.hop(L.x, 0, L.z, f.a, 2.25 * u ** 0.5); this.c.y = 0; this.busy = false; this.inside = null; this.say('rustle', 0.4); this.rig.setPose('crouch', 12); yield* this.wait(quick ? 0.2 : 0.35); yield* this.freshIn(quick);
  },
  // 挡着箱口了：走开一点。正被摸着的不催
  giveWay(f) { if (this.busy || this.fond || this.doing === 'stroked' || (this.doing === 'offstage' && this.home.reel) || (this.doing === 'aside' && this.lived < 5) || this.next === 'aside' && this.queue) return; this.interrupt(this.aside(f), 'aside'); },
  *aside(f) {
    const home = this.home, s = f.rect || (f.out ? { ...f.land, a: 0, w: 0.3, d: 0.3 } : home.apron(f)), k = this.k, was = this.status; let best = null, bd = 1e9;
    for (let i = 0; i < 70; i++) {
      const a = random() * PI * 2, l = range(0.5, 3.6), x = this.c.x + sin(a) * l, z = this.c.z + cos(a) * l, d = rectDistance(s, x, z); if (d < 0.75 * k || this.nav.clearance(x, z) < this.r + 0.08 || !home.clearOf(this, x, z)) continue;
      const q = l + 2.2 * max(0, 2.3 * k - d) + 0.5 * abs(wrap(a - this.h)); if (q < bd) { bd = q; best = { x, z }; } // 走远一点，尾巴也得离开
    }
    this.status = this.fresh ? '往外挪一挪' : '往旁边让让'; if (best) yield* this.goTo(best.x, best.z, { speed: 1.6, tries: 3 }); else yield* this.stroll(1.6);
    this.rig.setPose('sniff', 5); yield* this.wait(0.8); if (this.fresh) this.status = was;
  },
  // 刚来，不走远，等着大家来认识
  *linger() { this.status = '新来的，正到处看'; this.rig.setPose(random() < 0.7 ? 'sniff' : 'crouch', 4); this.action.sniff = 1; yield* this.wait(range(1.2, 2.4)); if (random() < 0.3) yield* this.standUp(1.4); },
  *watch(at, E, J) {
    this.status = '去看看那只小纸箱'; if (!(yield* this.goTo(at.x, at.z, { speed: 1.9, near: 0.1, tries: 4 }))) return;
    yield* this.faceTo(E); this.status = '围着小纸箱等'; this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = J.p.rig.joint[4];
    for (let t = 0; t < 26 && this.home.joining === J && !J.seen.includes(this);) t += yield;
  },
  *meet(o) {
    this.status = '去闻闻新来的' + o.pet.name;
    const gap = this.nose + o.nose + 0.3; if (hypot(o.c.x - this.c.x, o.c.z - this.c.z) < gap + 0.45 || (yield* this.approach(o, gap, 1.5, undefined, 4))) { const J = this.home.joining; if ((yield* this.greetWith(o)) !== false && J?.p === o) J.met++; }
  },
  *nosy(f) {
    this.status = '去看看那只小纸箱';
    if (f.out) { if (!(yield* this.goTo(f.land.x, f.land.z, { speed: 1.2, tries: 2 })) || f.gone) return; const side = f.r === 3; yield* this.face(side ? PI / 2 : 0); if (abs(wrap(this.h - (side ? PI / 2 : 0))) > 0.3) return; this.status = '扒着围栏看小纸箱'; yield* this.climbOn(this.board(side)); let q = 0; const T = range(3, 4); yield* this.watchOut(T, () => ({ x: f.x, y: 0.3, z: f.z }), (t) => { if (!q && t > T - 1) { q = 1; f.stir = 0.5; } }); yield* this.climbOff(); return; }
    const u = this.home.unit, s = random() < 0.5 ? 1 : -1, side = PARCEL.size[0] / 2;
    for (const [x, z, h] of [[0, PARCEL.size[1] / 2, 0], [s * side, 0.3, s], [-s * side, 0.3, -s]]) {
      const d = this.nose + 0.12, p = h ? toWorld(f, u, x + (h * d) / u, z) : toWorld(f, u, x, z + d / u); if (f.gone || this.nav.clearance(p.x, p.z) < this.r) continue;
      if (!(yield* this.goTo(p.x, p.z, { speed: 1.2, tries: 2 })) || f.gone) return; const q = toWorld(f, u, h ? x : 0, z); yield* this.faceTo(q); if (f.gone) return;
      this.status = '凑过去闻小纸箱'; this.rig.setPose('sniff', 5); this.action.sniff = 1; this.lookAt = { x: q.x, y: 0.4 * u, z: q.z }; yield* this.wait(range(2, 3.4)); f.stir = 0.5; yield* this.wait(0.25);
      if (random() < 0.5) this.say('squeak', 0.3); yield* this.wait(1); return;
    }
  },
};
