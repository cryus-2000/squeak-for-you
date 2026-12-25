// 小窝：场景、家具摆放、住户、手里的东西、镜头
import {
  Box3, BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFSoftShadowMap, PerspectiveCamera, PointLight, Plane, PlaneGeometry,
  PMREMGenerator, Raycaster, RingGeometry, Scene, SphereGeometry, Vector3,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HOMES, PETS } from '../pets.js';
import { CATALOG, DEFAULTS, lidMax, makeFurniture, paperStrip } from './furniture.js';
import { temper } from './nature.js';
import { pulling } from './daily.js';
import { Critter, treatMesh } from './critter.js';
import { flood, rectDistance, toWorld } from './nav.js';
import { createRoom } from './room.js';
import { brow, drape } from './over.js';
import { clearOf, depth, near, overlap, samples } from './body.js';
import { shapeOf, slide } from './shape.js';
import { lay, settle } from './paper.js';
import { trinket } from './trinkets.js';
import { arrival } from './parcel.js';
import { hoarding } from './hoard.js';
import { Pantry } from './pantry.js';
import { Desk } from './desk.js';
import { Car } from './car.js';
import { hands } from './carry.js';
import { decks, makeLinks } from './decks.js';
import { haze } from './house.js';
import { frame, houseView } from './view.js';
import { planOf } from './plans/index.js';
import { fixed } from './fixed.js';
import { tending } from './spots.js';
import { GRADE, Grade } from './grade.js';
import { cinema } from './film.js';
import { wingHome } from './wing-acts.js';
import { bedtime } from './bedtime.js';
import { lanes } from './ways.js';
import { ease } from './util.js';
import { bedding } from './litter.js';
import { feeding } from './feed.js';
import { GIFTS } from '../sim/goods.js';
import { Traces } from './traces.js';
import { Keeps } from './keeps.js';
import { Ambient } from './ambient.js';
import { BACKLIGHT } from './rig.js';
import { mood, skyOf, under } from './sky.js';
import { Snapper } from './camera.js';
import { gladder } from '../sim/feel.js';
import { SHADE, forge, sorted, thrift } from './thrift.js';

const { sin, cos, hypot, min, max, random, PI, abs, round } = Math;
const clamp = MathUtils.clamp, LANE = { hammock: 1.45, stone: 1.5, bed: 1.65, dig: 1.7, house: 1.85, box: 2 }; // 进门前要留多长一段直路，见 lane
let env;
const light = (renderer) => (env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
export const renewLight = light; // 显卡重置以后，环境光贴图要重画

export class Home {
  constructor(key, ctx) {
    this.warm = this.away = this.dead = false; this.body = null; // 备好了没有、是不是只当邻居画着、收走了没有、量看不看得见用的（ui/row.js）
    Object.assign(this, ctx); // renderer, care(key), layout(key), sound, notify, lite, getFloors() 这会儿搭着几层，getHouse(key) 住的哪种房子（不给就是木屋）
    this.key = key; const base = HOMES.find((h) => h.key === key); this.data = !base.solo && this.plan.yard ? { ...base, ...this.plan.yard } : base; // 木屋的一楼比别处深
    this.size = this.data.size; this.mid = this.data.mid || 0; // 只有一层的围栏：多大，正中在 z 几
    this.unit = this.data.solo ? (PETS[this.data.pets[0]].scale < 0.9 ? 0.74 : 0.9) : 1;
    this.scene = new Scene(); this.scene.background = new Color('#8a6442');
    env ||= light(this.renderer); this.scene.environment = env; this.scene.environmentIntensity = 0.32;
    this.camera = new PerspectiveCamera(27, 1, 0.5, 400);
    this.room = createRoom(this.scene, this.data, this.lite, this.renderer, this.type); this.room.looks.calm = !!this.still;
    this.lvs = this.data.solo ? 1 : this.plan.snap(this.getFloors?.() || 1); this.shelved = []; this.stowed = []; // 搭着几层，见 decks.js。stowed：挡着路口、替她先收起来的，界面看到了放进储物柜
    this.traces = new Traces(this); // 过日子留下的痕迹
    this.items = []; this.treats = []; this.papers = []; this.spins = []; this.pets = [];
    this.view = { az: 0.42, el: 0.72, zoom: 1, x: 0, z: this.mid, follow: null }; this.cam = null;
    this.toy = { on: false, x: 0, y: 0.3, z: 0, vx: 0, vz: 0 }; this.makeToy(); this.makeDust(); this.makeMarks();
    this.later = []; this.shows = []; this.nextNoise = 30 + random() * 40;
    this.time = 0; this.editing = false; this.selected = null; this.ray = new Raycaster();
    const fit = this.data.solo ? this.unit / 0.9 : 1;
    for (const p of this.getLayout(key) || (this.type !== 'wood' ? this.plan.kitAt(this.plan.stageAt(this.lvs)) : DEFAULTS[this.data.solo ? 'hamster' : 'rats']).map((p) => ({ ...p, x: round(p.x * fit * 4) / 4, z: round(p.z * fit * 4) / 4 }))) if ((p.lv || 0) < this.lvs) this.place(p); else this.shelved.push(p);
    this.fixtures(); this.refresh(); this.fitWheel();
    // 楼梯口被老布置挡着：楼上先不搭，东西替它记着。开场不在这儿找地方，等画面动起来了再慢慢找
    if (!this.flat) { this.refresh(); const base = this.plan.stages[0].floors > 1; if (base) this.openUp(); if (this.lvs > 1 && !base && !this.doorFree()) { for (const f of this.items.filter((q) => q.lv && !q.fixed)) { this.shelved.push(this.note(f)); this.unplace(f); } this.lvs = 1; this.shut = true; this.refresh(); } else if (this.lvs > 1 && this.plan.clears) this.openUp(1); /* clears：楼上的路口也查一遍 */ if (!this.flat) { this.room.floors(this.lvs); this.lookAround(); this.level(); } }
    this.openHoard();
    for (const i of this.folk()) this.addPet(i);
    this.untangle(); this.furnish(); this.setLook(this.getLook?.(key), { still: true }); this.traces.back(); if (this.getKeeps) this.keeps = new Keeps(this); this.grade = new Grade(this); this.ambient = new Ambient(this); // 风、灰尘、家具颤一颤
    if (this.getPantry) this.pantry = new Pantry(this); this.desk = new Desk(this); if (!this.data.solo) this.car = new Car(this); if (this.snap && !this.data.solo) this.snapper = new Snapper(this); // 桌上的储物角，和几样能点的
  }
  // 整套的样子：{ wall, roof, floor, curtain, light, garland, table }，不写的就是原木。只换画面，不存；still 立刻换好
  setLook(look, how) { this.room.looks.set(look, how); }
  // 外面的天慢慢变过去。getSky：现在几点、特写背后选的什么天。雨和雪按自己的钟走，不要晃动的人就停着
  overhead(dt) {
    if (!this.outdoors || (this.lookUp = (this.lookUp || 0) - dt) < 0) { this.lookUp = 1; this.heading = mood(this.forced || skyOf({ look: this.room.looks.now, ...this.getSky?.() })); }
    const o = (this.outdoors ||= { ...this.heading, t: 0 }); for (const k in this.heading) o[k] = MathUtils.damp(o[k], this.heading[k], 1.6, dt); if (!this.still) o.t += dt; return o;
  }
  furnish() { this.room.looks.furnish(this.items.filter((f) => !f.lv && !f.fixed).map((f) => { const a = this.footprint(f); return [f.x, f.z, a.w, a.d]; })); }
  // 住的哪种房子。一个小窝从头到尾就是一种，换房子就另开一个小窝。仓鼠家一直是原来的围栏
  get type() { return (this.kind ||= this.data?.solo ? 'wood' : this.getHouse?.(this.key) || 'wood'); }
  get plan() { return (this.sheet ||= planOf(this.type)); }
  // 地面就是一整块长方形、头顶敞着：仓鼠家，还有只有一层的木屋
  get flat() { return !!this.data?.solo || (this.plan.type === 'wood' && !(this.lvs > 1)); }
  get links() { return (this.ramps ||= makeLinks(this.plan)).filter((l) => this.lvs >= l.min); }
  get care() { return this.getCare(this.key); }
  // 已经搬进来的几只
  folk() { const L = this.residents?.(this.key); return L ? this.data.pets.filter((i) => L.includes(i)) : [...this.data.pets]; }
  emit(kind, data) { for (const i of [data.pet].concat(data.with ?? [])) { const n = this.pets.find((p) => p.index === i)?.need; if (n) n.joy = gladder(n.joy, kind); } this.traces.on(kind, data, this.pets.find((p) => p.index === data.pet)); this.event?.(kind, data); }

  // —— 上场 / 下场 ——
  // 这个画面要阴影和电影色调，特写不要；走的时候把画笔还原
  start() {
    if (this.live) return; if (!(performance.now() < this.evening)) this.mood = this.light = null; this.sweep = this.near = this.dolly = null; // evening：都摸过那一场还没走完，留着傍晚的光
    const n = !this.shut && this.getFloors?.(); this.listen(); if (n && this.plan.snap(n) !== this.lvs && this.setFloors(n, { now: true }).shut) this.shutOut(); this.live = true; const r = this.renderer;
    this.kept = { on: r.shadowMap.enabled, type: r.shadowMap.type, auto: r.shadowMap.autoUpdate, tone: r.toneMapping, expo: r.toneMappingExposure };
    r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = true; thrift(r); r.toneMapping = GRADE.tone; r.toneMappingExposure = 1.12;
    this.cam = null; if (this.shot && !this.joining) this.shot = this.scenic ? { on: true, w: 1, scenic: true } : null;
    for (const i of this.folk()) if (!this.pets.some((p) => p.index === i)) this.addPet(i); // 不在场的时候来的，直接在窝里了
  }
  stop() {
    this.dropHand(true);
    this.unlisten(); if (!this.live) return; this.strike(); if (this.folding) this.setFloors(this.folding.n, { now: true }); this.endJoin(); this.live = false; this.stopSound?.('wheel'); this.moveToy(0, 0, false);
    const r = this.renderer, k = this.kept; r.shadowMap.enabled = k.on; r.shadowMap.type = k.type; r.shadowMap.autoUpdate = k.auto; r.toneMapping = k.tone; r.toneMappingExposure = k.expo;
  }
  // 趁空把楼上的木料画好、着色器编好，加楼层那一下就不卡
  // 楼梯口要是挡着，这会儿也开始找怎么挪，没找完就一直返回 true。
  // to：要搭到第几层。阁楼带着一盏小夜灯，多一盏灯着色器就得另编一份。返回 true：这回真的备了
  prime(to) {
    if (this.data.solo || !this.live) return false; if (this.lvs < 2 && to > 1 && !this.seekDoor()) return true; if (to <= max(this.lvs, this.primed || 1)) return false; this.primed = to; this.room.ready();
    const P = this.plan, lamp = P.kits.slice(P.stageAt(this.lvs) + 1, P.stageAt(P.snap(to)) + 1).flat().some((q) => q.key === 'lantern') ? new PointLight(0xffb765, 0, 8, 1.6) : null; if (lamp) this.scene.add(lamp);
    this.room.house.prime(() => forge(this.renderer, this.scene, this.camera)); if (lamp) this.scene.remove(lamp); return true;
  }
  relight() { this.strike(); this.scene.environment = env; this.renderer.shadowMap.needsUpdate = true; thrift(this.renderer); }
  dispose() {
    this.dead = true; this.stop(); this.veil?.material.dispose(); this.grade.dispose(); this.ambient.dispose(); this.pantry?.dispose(); this.desk.dispose(); this.car?.dispose(); this.snapper?.dispose(); this.room.dispose(); const seen = new Set();
    for (const p of this.pets) { p.script.return?.(); p.rig.dispose(); }
    this.scene.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    this.room.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); if (!m.map?.userData.shared) m.map?.dispose(); m.dispose(); } });
    this.keeps?.map.dispose(); this.room.sun.dispose(); this.scene.clear(); this.pets = []; this.items = [];
  }

  // —— 家具 ——
  place(p) {
    const f = { ...p, a: (p.r || 0) * PI / 2, group: makeFurniture(p.key, this.unit, p.s), wears: p.s || '', def: CATALOG[p.key] };
    f.spots = f.def.spots.map((s) => ({ ...s, taken: (s.seats || [0]).map(() => null), door: null }));
    this.scene.add(f.group); this.items.push(f); this.sync(f);
    this.traces.dress(f);
    return f;
  }
  // 房子自带的几件：当家具放进来，走路、睡觉、尾巴都认得它；挪不动、不存、不收
  fixtures() { for (const q of fixed(this.plan, this.lvs, this.unit)) if (!this.items.some((f) => f.fixed && f.key === q.key)) { q.spots = q.def.spots.map((s) => ({ ...s, taken: (s.seats || [0]).map(() => null), door: null })); this.scene.add(q.group); this.items.push(q); this.sync(q); } }
  sync(f) { f.a = f.fixed ? f.a : f.r * PI / 2; f.group.position.set(f.x, this.yOf(f.lv) + (f.lift || 0) + (f.rose || 0), f.z); f.group.rotation.y = f.a; }
  footprint(f) { const [w, d] = f.def.size, u = this.unit, odd = f.r % 2; return { w: ((odd ? d : w) * u) / 2, d: ((odd ? w : d) * u) / 2 }; }
  solidsOf(f, list = f.def.solids) { return list.map(([x, z, w, d, a = 0]) => ({ ...toWorld(f, this.unit, x, z), a: f.a + a, w: w * this.unit, d: d * this.unit, f })); }
  refresh() { this.larder?.settle(); const heap = this.larder?.heap, all = this.box || heap ? [...this.items, this.box, heap].filter(Boolean) : this.items; if (this.box) this.box.stale = true; this.navs = Array.from({ length: this.lvs }, (_, lv) => { const L = !this.flat ? all.filter((f) => (f.lv || 0) === lv) : all, nav = this.deck(lv, !lv && this.snapper?.step ? [...L, this.snapper.step] : L); nav.walls = L.flatMap((f) => this.solidsOf(f, f.def.walls || [])); return nav; }); this.nav = this.navs[0]; this.approaches = all.flatMap((f) => f.spots.flatMap((s) => [s.from, ...(s.to ? [s.to] : [])].map((q) => ({ ...toWorld(f, this.unit, ...q), lv: f.lv || 0 })))); }
  girth() { return PETS[this.data.pets[0]].body.radius * max(...this.data.pets.map((i) => PETS[i].scale)) * 1.06 + 0.06; } // 最胖的那只要多宽的路
  // 摆得下吗：不出界、不重叠、每个门口都走得到
  // rest：别的家具都不动时，它们那份地图可以先算好传进来
  problem(f, rest) {
    const a = this.footprint(f), e = 0.01, lv = f.lv || 0, all = this.on(lv);
    if (!this.flat) { const no = this.plan.trouble(f.key, lv, [f.x - a.w, f.x + a.w, f.z - a.d, f.z + a.d], this.lvs, this.solidsOf(f)); if (no) return no; }
    else if (abs(f.x) + a.w > this.size[0] / 2 + e || abs(f.z - this.mid) + a.d > this.size[1] / 2 + e) return '超出围栏了';
    for (const o of all) if (o !== f && o.def.size[0]) { const b = this.footprint(o); if (abs(f.x - o.x) < a.w + b.w - e && abs(f.z - o.z) < a.d + b.d - e) return '和' + o.def.name + '挤在一起了'; }
    const nav = rest ? rest.plus(this.solidsOf(f)) : this.deck(lv, all, 0.25), r = this.girth();
    // 先看门口（便宜），再看路通不通（要把整个地面走一遍）
    const doors = [];
    for (const o of all) for (const s of o.spots) for (const q of [s.from, s.to]) if (q) {
      const w = toWorld(o, this.unit, ...q);
      if (nav.clearance(w.x, w.z) >= r) doors.push([o, w]); else if (o.key !== 'bowl' && o.key !== 'peas' && o.key !== 'chew') return o.def.name + '的门口被挡住了';
    }
    for (const key of ['bowl', 'peas', 'chew']) { const o = all.find((i) => i.key === key); if (o && !o.spots.some((s) => { const w = toWorld(o, this.unit, ...s.from); return nav.clearance(w.x, w.z) >= r; })) return o.def.name + '四周太挤了'; }
    if (lv) for (const o of all) if (o === f ? this.lane(o, all) < 0 : this.lane(o, all) < 0 && this.lane(o, all.filter((q) => q !== f)) >= 0) return o.def.name + '门口太窄，转不开身';
    const E = !this.flat ? [...this.ends(lv), ...(lv ? [] : [this.plan.door])] : [], seen = (doors.length || E.length) && flood(nav, doors[0]?.[1] || E[0], r);
    for (const [o, w] of doors) if (!seen(w.x, w.z)) return '去' + o.def.name + '的路不通';
    return E.some((w) => !seen(w.x, w.z)) ? '上下楼的路不通' : null;
  }
  // 楼上窄：要钻进去的，门口正前方得有差不多一个身长，身子才对得正。返回还富余多少，负的就是进不去
  lane(f, all) {
    const lv = f.lv || 0, [a, b, c, d] = this.span(lv), edge = this.flat ? null : this.plan.edgeOf(lv), L = [...(this.flat ? [] : this.posts(lv)), ...all.flatMap((o) => (o === f ? [] : this.solidsOf(o)))]; let left = 9;
    for (const s of f.spots) for (const w of s.ways || []) {
      const [p, q] = this.path2(f, w.in), l = hypot(p.x - q.x, p.z - q.z), ux = (p.x - q.x) / l, uz = (p.z - q.z) / l, need = LANE[f.key] ?? 1.8; let t = 0;
      for (; t < need; t += 0.05) { const x = p.x + ux * t, z = p.z + uz * t; if ((edge ? edge.low(x, z) < 0.3 && edge(x, z) < 0.3 : min(x - a, b - x, z - c, d - z) < 0.3) || L.some((o) => rectDistance(o, x, z) < 0.3)) break; } left = min(left, t + 0.3 - need);
    }
    return left;
  }
  path2(f, way) { return way.slice(0, 2).map(([x, , z]) => toWorld(f, this.unit, x, z)); }
  // 隧道口正对着围栏、又挨得近：钻出来得拧着身子拐弯，会蹭到筒边。自动摆的时候尽量避开，自己拖过去的不管
  tight(f, x, z) { if (f.key !== 'tunnel') return 0; const a = this.footprint(f), [x0, x1, z0, z1] = this.rect(f.lv), gap = f.r % 2 ? (x1 - x0) / 2 - a.w - abs(x - (x0 + x1) / 2) : (z1 - z0) / 2 - a.d - abs(z - (z0 + z1) / 2); return 2 * max(0, 1.7 * this.unit - gap); }
  usable(f, s) { return [s.from, s.to].every((q) => { if (!q) return true; const w = toWorld(f, this.unit, ...q); return this.navs[f.lv || 0].clearance(w.x, w.z) >= 0.3; }); }
  // 早先存下的布置里跑轮是侧着放的，占地方向变了：放不下就挪到最近的空处，实在不行再动别的
  fitWheel() {
    const f = this.items.find((o) => o.key === 'wheel'); if (!f) return;
    const lv = f.lv || 0, [x0, x1, z0, z1] = this.rect(lv), up = (v) => (this.flat ? v : Math.ceil(v * 4) / 4), ok = (rest) => { const a = this.footprint(f); return f.x - a.w >= x0 - 0.01 && f.x + a.w <= x1 + 0.01 && f.z - a.d >= z0 - 0.01 && f.z + a.d <= z1 + 0.01 && !this.overlaps(f) && !this.problem(f, rest); };
    if (ok()) return; const was = [f.x, f.z, f.r, f.a], rest = this.deck(lv, this.on(lv).filter((o) => o !== f), 0.25), c = [];
    for (let r = 0; r < 4; r++) for (let x = up(x0); x <= x1; x += 0.25) for (let z = up(z0); z <= z1; z += 0.25) c.push([hypot(x - was[0], z - was[1]) + (r === was[2] ? 0 : 0.8), x, z, r]);
    c.sort((a, b) => a[0] - b[0]); const began = performance.now();
    for (const [, x, z, r] of c) { f.x = x; f.z = z; f.r = r; f.a = (r * PI) / 2; if (ok(rest)) { this.sync(f); this.refresh(); return; } if (performance.now() - began > 400) break; }
    [f.x, f.z, f.r, f.a] = was;
  }
  // near：离这个点越近越好（从架子上拖下来、松手的地方挤的时候用）
  // lv：放哪层。布置时不说就先放正在看的那层，没地方再换一层，镜头跟过去
  autoPlace(key, near = null, lv = near?.lv, ms = 350) {
    if (!this.flat && lv === undefined) { const at = this.editing ? this.view.lv ?? 0 : 0; for (const l of [at, ...Array.from({ length: this.lvs }, (_, i) => i).filter((i) => i !== at)]) { const f = this.autoPlace(key, near, l); if (f) { if (this.editing && l !== at) this.setFloor(l); return f; } } return null; }
    if (!this.flat && !this.plan.allowed(key, lv || 0)) return null; const curved = !this.flat && !!this.plan.edgeOf(lv || 0);
    const f = this.place({ key, x: 0, z: 0, r: 0, ...(lv ? { lv } : {}) }), [x0, x1, z0, z1] = this.rect(lv), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, c = [], E = this.lvs > 1 ? this.ends(lv || 0) : [];
    for (let r = 0; r < 4; r++) { f.r = r; const a = this.footprint(f); for (let x = x0 + a.w; x <= x1 - a.w + 0.01; x += 0.5) for (let z = z0 + a.d; z <= z1 - a.d + 0.01; z += 0.5) c.push([r, x, z, near ? Math.hypot(x - near.x, z - near.z) + (r ? 0.6 : 0) : r * 0.6 + Math.hypot(x - mx, z - mz) * 0.15 + (r === 2 ? 2 : 0) + this.tight(f, x, z) + E.reduce((s, e) => s + 3 * max(0, 4 * this.girth() - hypot(max(0, abs(x - e.x) - a.w), max(0, abs(z - e.z) - a.d))), 0) /* 楼梯口跟前留够两只错身的地方，别的都满了才往那儿放 */]); }
    c.sort((a, b) => a[3] - b[3]);
    const rest = this.deck(lv || 0, this.on(lv).filter((o) => o !== f), 0.25), began = performance.now(), left = []; let n = 0, skip = 0;
    for (const L of [c, left]) for (const q of L) {
      const [r, x, z] = q; f.r = r; f.x = x; f.z = z; if (this.overlaps(f)) continue; f.a = r * PI / 2; if (curved && this.blocks(f)) continue;
      if (L === c && ++n > 24 && skip++ % 3) { left.push(q); continue; } // 前面试过一片都不行，后面跳着试；还是不行，再把跳过的补上
      if (!this.problem(f, rest)) { this.sync(f); this.refresh(); this.makeRoom(f); return f; }
      if (performance.now() - began > ms) break;
    }
    this.remove(f); return null;
  }
  // 新家具落下来的地方有鼠，先把它抱到旁边
  makeRoom(f) { if (this.editing) return; const a = this.footprint(f); for (const p of this.pets) if (!p.inside && p.lv === (f.lv || 0) && p.circles().some((c) => abs(c.x - f.x) < a.w + c.r && abs(c.z - f.z) < a.d + c.r)) p.evict(); }
  overlaps(f) { const a = this.footprint(f); return this.on(f.lv).some((o) => { if (o === f || !o.def.size[0]) return false; const b = this.footprint(o); return abs(f.x - o.x) < a.w + b.w - 0.01 && abs(f.z - o.z) < a.d + b.d - 0.01; }); }
  remove(f) {
    f.gone = true; const inUse = this.pets.filter((p) => p.slot?.f === f || p.inside?.f === f);
    this.scene.remove(f.group); f.group.traverse((o) => o.geometry?.dispose()); this.items.splice(this.items.indexOf(f), 1); this.spins = this.spins.filter((s) => s.spin !== f.group.userData.spin); this.refresh(); if (!this.editing) for (const p of inUse) p.evict(); }
  note({ key, x, z, r, nest, worn, lv, s }) { return { key, x, z, r, ...(nest ? { nest } : {}), ...(worn ? { worn } : {}), ...(lv ? { lv } : {}), ...(s ? { s } : {}) }; }
  layout() { return [...this.items.filter((f) => !f.fixed).map((f) => this.note(f)), ...(this.shut ? this.shelved : [])]; }
  addNest(f, quiet) {
    this.traces.nest(f, quiet);
  }

  // —— 住户 ——
  addPet(i) {
    const c = new Critter(this, i); this.pets.push(c); this.scene.add(c.rig.group);
    const lv = this.lvs > 1 && this.pets.length > 3 ? this.elsewhere(c) ?? 0 : 0, p = this.freeSpot(c, 0.75, lv) || this.freeSpot(c, 0.5, lv) || this.middle(lv); c.put(p.x, p.z, random() * 6, lv);
    return c;
  }
  middle(lv) { const m = this.flat ? null : this.plan.middle?.[lv]; if (m) return { x: m[0], z: m[1], lv }; const [a, b, c, d] = this.span(lv), x = (a + b) / 2, z = (c + d) / 2, nav = this.navs?.[lv], r = nav && this.girth(); if (!nav || this.flat || nav.clearance(x, z) >= r) return { x, z, lv };
    // 正中间摆着家具：挪到最近的站得下、走得出去的地方，不然会被推进家具背后的墙里
    const see = (nav.main ||= flood(nav, this.ends(lv)[0] || this.plan.door, r)); let best = null, bd = 1e9; for (let j = 0; j < nav.nz; j++) for (let i = 0; i < nav.nx; i++) { const X = nav.X(i), Z = nav.Z(j), q = hypot(X - x, Z - z); if (q < bd && nav.d[j * nav.nx + i] >= r && see(X, Z)) { bd = q; best = { x: X, z: Z, lv }; } }
    return best || { x, z, lv }; }
  freeSpot(who, space, lv = who.lv) {
    const [x0, x1, z0, z1] = this.span(lv), W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, nav = this.navs[lv], others = this.pets.filter((o) => o !== who && o.stands(lv)); if (!nav) return null; // 那层刚收走
    for (let t = 0; t < 60; t++) {
      const x = (random() - 0.5) * (W - 1.6 * who.k) + mx, z = (random() - 0.5) * (D - 1.6 * who.k) + mz, s = space * who.k * (t < 40 ? 1.25 : 1);
      if (nav.clearance(x, z) < s || this.inKeep(lv, x, z, 0.75 * who.k)) continue;
      if (!this.flat && !(nav.main ||= flood(nav, this.ends(lv)[0] || this.plan.door, this.girth()))(x, z)) continue; // 家具后面围死的角落，进去就出不来了
      if (lv && t < 45 && nav.clearance(x, z) < 0.86 * who.k) continue; // 楼上窄，别往转不开身的缝里去
      if (t < 50 && !lv && this.box && rectDistance(this.apron(this.box), x, z) < 0.9 * who.k) continue; // 纸箱口前面留空
      if (t < 52 && this.throat(lv, x, z)) continue; // 坐在这儿会把路堵上
      if (t < 45 && this.approaches.some((a) => a.lv === lv && hypot(a.x - x, a.z - z) < 1.1 * who.k)) continue;
      if (others.some((o) => o.circles().some((c) => hypot(c.x - x, c.z - z) < 1.35 * who.k))) continue;
      return { x, z, lv };
    }
    return null;
  }
  // 刚放下来：趁没人看见先互相让开
  untangle() { for (let n = 0; n < 50; n++) { for (const p of this.pets) p.pose(1 / 60); this.resolve(1 / 30); } for (const p of this.pets) { p.first = true; p.rig.tailReady = false; p.rig.feet.forEach((f) => (f.ready = false)); p.pose(1 / 60); } }
  // 编辑时先把大家抱进外出包，免得家具压到。布置完了：地方没变的原样接着做（睡着的还睡着），被占了的才放到空地上
  carry(out) {
    if (out) {
      this.stopSound?.('wheel');
      this.before = new Map(this.items.map((f) => [f, [f.x, f.z, f.r, f.lv].join()])); this.moveToy(0, 0, false);
      for (const p of this.pets) p.rig.group.visible = false; return;
    }
    const was = this.before || new Map(), same = (f) => !f.gone && was.get(f) === [f.x, f.z, f.r, f.lv].join(), changed = was.size !== this.items.length || !this.items.every(same);
    const lost = this.pets.filter((p) => {
      if (!changed) return false; const f = p.slot?.f || p.inside?.f || p.shed; if (f && !same(f)) return true; if (p.inside || p.busy) return false;
      return p.circles().some((c) => { const [x, z] = p.nav.push(c.x, c.z, c.r * 0.85, p.shed || f); return hypot(x, z) > 0.02; });
    });
    for (const p of this.pets) if (!lost.includes(p)) p.rig.group.visible = true;
    for (const p of lost) { p.evict(); p.rig.group.visible = true; }
    // 路上的家具挪过了，走到一半的重新找路
    if (changed) for (const p of this.pets) if (!lost.includes(p) && p.mode === 'track' && !p.busy && !p.duet) p.interrupt(p.startled(), 'idle');
    // 地上的零食和纸巾别压在家具底下
    for (const L of [this.treats, this.papers]) for (const t of L) { const n = this.navs[t.lv || 0].push(t.x, t.z, 0.3); t.x += n[0]; t.z += n[1]; t.mesh.position.x = t.x; t.mesh.position.z = t.z; }
    for (const t of this.papers) lay(this, t);
    this.before = null;
  }

  // —— 手里的东西 ——
  addTreat(kind, x, z, lv = 0) {
    if (this.treats.length >= 8) return false;
    const t = this.lay(kind, x, z, 1.6 + this.yOf(lv), lv); x = t.x; z = t.z; this.alert(x, z, 0.5, lv);
    const here = this.lvs > 1 && this.pets.some((p) => p.lv === lv && !p.asleep && !p.busy), near = this.pets.filter((p) => (!here || p.lv === lv) && !p.asleep && !p.busy && p.mode !== 'wheel' && !p.prop && !['treat', 'steal'].includes(p.doing)).sort((a, b) => hypot(a.c.x - x, a.c.z - z) / ((a.pet.likes.eat || 1) * (a.nature.keen || 1)) - hypot(b.c.x - x, b.c.z - z) / ((b.pet.likes.eat || 1) * (b.nature.keen || 1)))[0]; // 馋的那只离得远一点也抢在前头
    if (near) { if (hypot(near.c.x - x, near.c.z - z) > 2.4) near.mark('rush'); near.interrupt(near.treat(), 'treat'); }
    return true;
  }
  // 东西落在哪儿：不压着家具。掉进坡道底下、两件家具夹死的缝里，谁也够不着，就挪到最近的走得到的地方
  dropSpot(x, z, r, lv) {
    const nav = this.navs[lv], [a, b] = nav.push(x, z, r), g = this.girth(), see = this.flat ? null : (nav.main ||= flood(nav, this.ends(lv)[0] || this.plan.door, g)); x += a; z += b; let best = null, bd = 1e9;
    for (let j = 0; j < nav.nz; j++) for (let i = 0; i < nav.nx; i++) { const X = nav.X(i), Z = nav.Z(j), d = hypot(X - x, Z - z); if (d < bd && nav.d[j * nav.nx + i] >= g && (!see || see(X, Z))) { bd = d; best = { x: X, z: Z }; } }
    return best && (bd > 1.05 || nav.clearance(x, z) < 0.6 * r) ? best : { x, z };
  }
  lay(kind, x, z, y, lv = 0) { const base = this.yOf(lv); ({ x, z } = this.dropSpot(x, z, 0.3, lv)); const mesh = treatMesh(kind, 1.15), low = kind !== 'seed' ? 0.06 : lv ? 0.04 : 0.012 + this.earth(x, z); mesh.position.set(x, max(low + base, y), z); if (kind === 'seed') mesh.rotation.set(0, random() * 6.3, PI / 2, 'YXZ'); /* 瓜子躺着，朝哪边都有 */ this.scene.add(mesh); const t = { kind, x, z, lv, y0: base, low: base + low, at: this.time, mesh, vy: 0 }; this.treats.push(t); return t; }
  takeTreat(t) { const i = this.treats.indexOf(t); if (i < 0) return false; this.treats.splice(i, 1); this.scene.remove(t.mesh); return true; }
  dropPaper(x, z, lv = 0) {
    ({ x, z } = this.dropSpot(x, z, 0.4, lv)); if (this.papers.length >= 14) this.takePaper(this.papers[0]);
    const mesh = paperStrip(max(0.75, this.unit)); mesh.position.set(x, 0.02 + this.yOf(lv), z); mesh.rotation.y = random() * 6; this.scene.add(mesh);
    const t = { x, z, lv, at: this.time, mesh }; this.papers.push(t); lay(this, t);
  }
  takePaper(p) { const i = this.papers.indexOf(p); if (i >= 0) { this.papers.splice(i, 1); this.scene.remove(p.mesh); p.mesh.geometry.dispose(); settle(this, i); } }
  scatterPaper(x, z, lv = 0) {
    for (let i = 0; i < 4; i++) this.dropPaper(x + (random() - 0.5) * 1.3, z + (random() - 0.5) * 1.3, lv);
    const here = this.lvs > 1 && this.pets.some((p) => p.lv === lv && p.onFloor && !p.asleep), who = this.pets.filter((p) => (!here || p.lv === lv) && p.onFloor && !p.asleep).sort((a, b) => b.pet.likes.nest * random() - a.pet.likes.nest * random())[0]; if (who) who.interrupt(who.paper(), 'paper'); this.alert(x, z, 0.4, lv);
  }
  makeToy() {
    const g = new Group(), feather = new SphereGeometry(1, 12, 8);
    for (let i = 0; i < 5; i++) { const f = new Mesh(feather, new MeshStandardMaterial({ color: [0xd98a72, 0xf2cf8c, 0x9db08a, 0xf6ead6, 0xc9786a][i], roughness: 1 })); f.scale.set(0.045, 0.24, 0.02); f.position.y = -0.16; const p = new Group(); p.rotation.set(0.45 * Math.cos(i * 1.26), i, 0.45 * Math.sin(i * 1.26)); p.add(f); f.castShadow = true; g.add(p); }
    const bell = new Mesh(new SphereGeometry(0.06, 14, 10), new MeshStandardMaterial({ color: 0xe8b74e, metalness: 0.7, roughness: 0.3 })); g.add(bell);
    const string = new Mesh(new CylinderGeometry(0.008, 0.008, 6, 5), new MeshStandardMaterial({ color: 0xfff3dd })); string.position.y = 3; g.add(string); this.string = string; // 楼上楼下的绳子见 hangToy
    g.visible = false; this.toyMesh = g; this.scene.add(g);
  }
  moveToy(x, z, on = true, lv = 0) {
    lv = min(lv, this.lvs - 1); const n = this.navs[lv].push(x, z, 0.35); this.toy.tx = x + n[0]; this.toy.tz = z + n[1]; if (this.toy.lv !== lv) { this.toy.lv = lv; this.toy.x = this.toy.tx; this.toy.z = this.toy.tz; this.toy.y0 = this.yOf(lv); if (on && this.toy.on) this.toy.on = false; } // 换了楼层就当重新拿出来
    if (on && !this.toy.on) { this.toy.x = this.toy.tx; this.toy.z = this.toy.tz; const here = this.lvs > 1 && this.pets.some((p) => p.lv === lv && !p.asleep && !p.busy); this.pets.filter((p) => (!here || p.lv === lv) && !p.asleep && !p.busy && p.mode !== 'wheel').sort((a, b) => hypot(a.c.x - x, a.c.z - z) - hypot(b.c.x - x, b.c.z - z)).slice(0, 3).forEach((p) => { this.toy.on = true; p.interrupt(p.toyHunt(), 'toy'); }); this.alert(x, z, 0.4, lv); }
    this.toy.on = on; this.toyMesh.visible = on; if (!on && this.lead) this.lead.visible = false;
  }
  // 几层的时候绳子从敞着的那面垂下来，到这层跟前拐进来，不穿楼板
  hangToy(T) {
    this.string.visible = this.flat; if (this.flat) { if (this.lead) this.lead.visible = false; return; }
    if (!this.lead) { this.lead = new Group(); for (let i = 0; i < 2; i++) { const m = new Mesh(this.string.geometry, this.string.material); this.lead.add(m); } this.scene.add(this.lead); }
    const lv = T.lv || 0, { LV } = this.plan, h = this.plan.ceiling(lv, T.x, T.z, this.lvs), z = max(T.z, ...LV.slice(lv + 1, this.plan.up(this.lvs)).map((l) => l.front + 0.45), LV[lv === this.plan.wing ? lv : this.plan.up(this.lvs) - 1].front + 0.75), a = new Vector3(T.x, T.y, T.z), b = h > 50 ? a : new Vector3(T.x, max(T.y + 0.2, this.yOf(lv) + min(h, 3.2) - 0.45), z), c = new Vector3(b.x, 16, b.z);
    this.lead.visible = true; [[a, b], [b, c]].forEach(([p, q], i) => { const m = this.lead.children[i], l = p.distanceTo(q); m.visible = l > 0.01; if (!m.visible) return; m.position.lerpVectors(p, q, 0.5); m.scale.y = l / 6; m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), q.clone().sub(p).divideScalar(l)); });
  }
  catchToy(p) { this.toy.jerk = 1; if (random() < 0.4) p.say('squeak', 0.4); }

  makeDust() {
    const n = 90, mesh = new InstancedMesh(new BoxGeometry(0.07, 0.015, 0.03), new MeshStandardMaterial({ roughness: 1 }), n); mesh.frustumCulled = false;
    this.bits = Array.from({ length: n }, () => ({ life: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: random() * 6 })); this.bitI = 0; this.dustMesh = mesh; mesh.setColorAt(0, new Color()); this.scene.add(mesh); this.tmp = new Object3D(); this.col = new Color();
  }
  dust(x, y, z, dx, dz, color, k = 1) {
    for (let i = 0; i < 2; i++) { const j = this.bitI++ % this.bits.length, b = this.bits[j]; Object.assign(b, { life: 0.9, x, y, z, f: this.flat ? 0 : this.yOf(max(0, this.plan.LV.slice(0, this.plan.base).findLastIndex((l) => y > l.y && z < l.front + 0.1))), vx: dx * (0.8 + random()) * k + random() - 0.5, vz: dz * (0.8 + random()) * k + random() - 0.5, vy: 1 + random() * 1.4, k }); this.dustMesh.setColorAt(j, this.col.set(color).multiplyScalar(0.85 + random() * 0.3)); }
    this.dustMesh.instanceColor.needsUpdate = true;
  }
  coast(spin, v = 1.6) { this.spins.push({ spin, v }); }
  hush(p) { if (!p || p.doing === 'wheel') this.stopSound?.('wheel'); }

  // —— 大家一起的反应 ——
  // 有动静：醒着的耳朵先转过去，再抬头；闲着的干脆停下来听
  // lv：在哪层；别的层也听得见，就是远一点。不说就是外头的动静
  alert(x, z, strength = 1, lv) {
    for (const p of this.pets) {
      if (p.asleep) continue; const off = lv === undefined ? 0 : abs(p.lv - lv), d = hypot(p.c.x - x, p.c.z - z) + 4 * off, wait = 0.05 + d * 0.03 + random() * 0.25; p.hear(x, z, 0.8 + (off ? this.yOf(lv) - this.yOf(p.lv) : 0), wait, 1 + 0.8 * strength + random() * 0.6);
      if (strength >= 1 && !off && p.free && !p.guest && ['explore', 'loaf', 'wash', 'idle', 'rear', 'burrow', 'tag', 'greet'].includes(p.doing)) p.interrupt(p.attend({ x, z }, wait), 'attend');
    }
  }
  // 这会儿有多想闹：有两只正闹着，或者刚闹完不到半分多钟，别的就看看、干点别的
  rowdy() { return this.time - (this.romped ?? -99) < 35 || this.pets.some((p) => p.duet?.kind === 'play' || p.duet?.kind === 'chase') ? 0.15 : 3.2; }
  // 一只醒了，挨着它睡的也跟着伸懒腰
  woken(p) { for (const o of this.pets) if (o !== p && o.lv === p.lv && o.asleep && o.need.energy > 0.45 && (hypot(o.c.x - p.c.x, o.c.z - p.c.z) < 2.6) && random() < 0.6) this.later.push([this.time + 0.8 + random() * 2, () => { o.nudged = true; }]); }
  // 敲敲笼子。返回有几只会过来；called 里记着各有几只：过来的、接着睡的、走不开只抬了抬头的
  callAll() {
    const e = this.eye(), down = this.lvs > 1 ? this.pets.filter((p) => p.lv && !p.asleep).sort((a, b) => b.bond + b.pet.likes.explore * random() - a.bond - a.pet.likes.explore * random()).slice(0, 2) : []; this.alert(e.x, e.z, 0.8); let n = 0; const used = [], // 楼上最亲你的一两只跑下来，别的到栏杆边上看你
      c = (this.called = { coming: 0, asleep: 0, busy: 0 });
    for (const p of this.pets) {
      if (p.asleep) {
        const up = !p.fond && random() < 0.25 + 0.12 * p.bond, t = this.time + 0.3 + random() * 0.9; up ? (n++, c.coming++) : c.asleep++;
        this.later.push([t, () => { if (!p.asleep) return; if (up) { p.nudged = true; p.callAfter = this.time + 10; } else p.stir = true; }]); continue;
      }
      const s = p.queue || p.fond || p.mode === 'wheel' || p.busy && p.link || p.inside?.f === this.box && p.inside || p.ignores() ? null : this.frontSpot(p, used, down.includes(p) ? 0 : p.lv); if (!s) { c.busy++; continue; } used.push(s); n++; c.coming++;
      this.later.push([this.time + 0.15 + random() * (1.6 - 0.25 * p.bond), () => { if (!p.asleep && !p.queue) p.interrupt(p.answer(s.x, s.z, s.lv), 'come'); }]);
    }
    return n;
  }
  callPet(p) { if (!p.asleep && p.ignores()) return false; const s = this.frontSpot(p); if (s) { p.nudged = true; p.interrupt(p.answer(s.x, s.z, s.lv), 'come'); } return !!s; }
  // 靠近镜头那一侧、谁也没占的空地
  frontSpot(who, used = [], lv = who.lv) {
    const az = this.facing(), sx = Math.sin(az), sz = Math.cos(az); let best = null, bd = -1e9;
    const [, X1, , Z1] = this.span(0), hem = this.plan.hem ?? 2.8, hidden = (p) => lv ? 0 : 2.2 * (max(0, hem - X1 + p.x) * max(0, sx) + max(0, hem - Z1 + p.z) * max(0, sz)); // 太贴着前面的围栏，脸会被栏杆挡住
    for (let i = 0; i < 36; i++) { const p = this.freeSpot(who, 0.8, lv); if (!p || used.some((u) => u.lv === lv && hypot(u.x - p.x, u.z - p.z) < 1.5 * who.k)) continue; const q = p.x * sx + p.z * sz - 0.18 * hypot(p.x - who.c.x, p.z - who.c.z) - 0.06 * abs(p.x * sz - p.z * sx) - hidden(p); if (q > bd) { bd = q; best = p; } }
    return best;
  }
  // 一下一下地摸：每次手指动都调用。只有在跑轮上、跳起来、钻洞的那一下摸不着
  stroke(p, side = 0) {
    p.leanTo = side; if (p.queue) return p.next === 'stroked';
    if (p.busy || p.mode === 'wheel' || p.perched) return false;
    p.touched = true; if (p.doing === 'stroked') return true;
    // 睡着的、在吊床上的、正吃喝着的：就地摸，不打断
    if (p.mode === 'still' && (p.fond || p.asleep || p.inside || p.slot || p.prop || p.duet)) { if (p.asleep) p.need.energy = min(1, p.need.energy + 0.002); p.fondle(); return true; }
    if (p.inside) return false; p.interrupt(p.stroked(), 'stroked'); return true;
  }
  // 在特写里摸过它，抱回窝里：放到最前面，抖抖毛、高兴一会儿，旁边的凑过来闻它。told 在它真的开始抖毛时调用
  afterPetting(index, seconds = 0, told) {
    const p = this.pets.find((q) => q.index === index); if (!p || this.editing) return false;
    const lv = min(this.view.lv ?? 0, this.lvs - 1); p.evict(lv); p.queue = null; const s = this.frontSpot(p) || p.c, e = this.eye(); p.put(s.x, s.z, Math.atan2(e.x - s.x, e.z - s.z) + 0.35 * (random() - 0.5));
    p.rig.setPose('crouch', 9); p.rig.tailReady = false; p.rig.feet.forEach((f) => (f.ready = false)); p.pose(1 / 60); p.need.energy = max(0.45, p.need.energy); p.need.fun = 1; p.doing = 'home'; p.status = '刚回到窝里';
    p.glow = this.time + clamp(25 + seconds * 1.2 + p.bond * 6, 30, 110); p.script = p.homecoming(seconds, told);
    // 最多两只凑过来；手头没什么要紧事的才来，头一回没叫到就再试两次
    let n = 0; const idle = (q) => q !== p && q.lv === p.lv && q.onFloor && !q.busy && !q.duet && !q.slot && !q.asleep && !q.queue && !q.prop && !q.fond && !q.held && !q.seeking && q.doing !== 'stroked' && q.doing !== 'sniff', far = (q) => hypot(q.c.x - p.c.x, q.c.z - p.c.z);
    if (seconds > 3 && !this.data.solo) for (const at of [1.9, 2.8, 4.2, 6]) this.later.push([this.time + at, () => {
      if (n > 1 || p.doing !== 'home') return; const q = this.pets.filter((o) => idle(o) && far(o) < 9).sort((a, b) => far(a) - far(b))[0]; if (q) { n++; q.interrupt(q.sniffOver(p), 'sniff'); }
    }]);
    return true;
  }
  pickGift(i) { const all = GIFTS.filter((g) => g.from.includes(i)); return this.giftFor ? this.giftFor(i) : all.length ? all[Math.floor(random() * all.length)].key : null; }
  trinket(key) { return trinket(key); }
  show(mesh, x, z, k, lv = 0) { const s = mesh.scale.x * k; mesh.scale.setScalar(s); mesh.rotation.set(0, random() * 6, 0); mesh.position.set(x, 0.05 + this.yOf(lv), z); this.scene.add(mesh); this.shows.push({ mesh, s, t: 0, lv }); }

  // —— 不穿模 ——
  clearOf(who, x, z, except) { return !this.pets.some((o) => o !== who && o !== except && o.stands(who.lv) && o.rig.group.visible && o.circles().some((c) => hypot(c.x - x, c.z - z) < c.r + who.r)); }
  heft(p) { return p.link ? 0.3 : !p.onFloor ? 0 : p.asleep ? 0.06 : p.mode === 'track' ? 0.45 : p.slot ? (p.slot.s.reach ? 0.2 : 0.5) : p.duet ? 0.7 : 1; }
  resolve(dt) {
    const L = this.pets.filter((p) => p.rig.group.visible); for (const p of L) { p.touching *= 0.8; p.pts = null; }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (!near(a.rig, b.rig)) continue;
      const o = overlap(a.rig, b.rig, (a.pts ||= samples(a.rig)), (b.pts ||= samples(b.rig)), a.duet && a.duet === b.duet ? 0.012 : 0.03); if (!o) continue;
      a.touching = max(a.touching, o.d); b.touching = max(b.touching, o.d);
      const q = min(o.d * 0.75, 3.4 * dt); let ma = this.heft(a), mb = this.heft(b); if (a.plug > 7 && mb && !b.link) ma = 0; else if (b.plug > 7 && ma && !a.link) mb = 0; // 在口子上堵久了：别的让一让，它不再往后退
      const s = ma + mb; if (!s) continue;
      this.shove(a, o.x * q * ma / s, o.z * q * ma / s, o.px, o.pz); this.shove(b, -o.x * q * mb / s, -o.z * q * mb / s, o.px, o.pz);
    }
    for (const p of L) {
      if (p.inside || (p.busy && !p.low)) continue;
      if (p.shedOf !== p.shed) { p.shedOf = p.shed; p.shedMax = 9; }
      if (p.shed) { const m = this.clears(p); p.shedMax = max(0, min(p.shedMax, m) - 0.45 * dt); if (!m) p.shed = null; }
      if (p.graze) { const g = p.graze, m = g.f.gone || p.reachOut || p.backing ? 0 : this.clears(p, g.f); g.max = max(0, min(g.max, m) - 0.3 * dt); if (!m) p.graze = null; } // 刚从碗边坐起来，压着的一点点让开，不一下弹出去
      const o = this.roomFor(p);
      if (!this.flat && o.big > 0.02 && o.l < 0.01 && p.mode === 'still' && !p.turning && !p.low) p.h += clamp(o.turn * 0.8, -1.2 * dt, 1.2 * dt); // 两头都顶着：推不动就慢慢横过来
      if (o.l < 1e-4) continue;
      if (p.reachOut && o.x * Math.sin(p.h) + o.z * Math.cos(p.h) < -0.002) p.jam = p.slot ? 9 : 0.7;
      const q = min(1, min(5, (o.slow ? 1.2 : p.mode === 'still' && !p.first ? 1.6 : 5) + (p.nav.edge ? 12 * max(0, o.big - 0.12) : 0)) * dt / o.l); // 树屋的弯边：给挤出去得越深，回来得越快，不然几只堵在口上时会挤过栏杆
      p.nudge(o.x * q, o.z * q, p.turning || p.low ? 0 : clamp(o.turn * 0.6, -1.6 * dt, 1.6 * dt)); // 自己正在转身的，转多少由它自己看着家具来，这里不往回拧
    }
  }
  // 五个圆挨个推开、推到都不碰为止，一共要挪多少；两边都顶着（夹在碗和围栏中间）就停在中间
  roomFor(p) {
    const own = p.perch || ((p.reachOut || p.backing) && p.slot?.s.reach ? p.slot.f : null), loose = p.shed ? { f: p.shed, max: p.shedMax } : p.graze, o = (p.out ||= {}); let ox = 0, oz = 0, turn = 0, big = 0, l = 0, lx = 0, lz = 0;
    for (let n = 0; n < 8; n++) {
      lx = ox; lz = oz; l = 0;
      for (const c of p.circles()) {
        const f = own && (c.at > p.J[3] || p.planted || p.perch) ? own : loose?.f, X0 = c.x + ox, Z0 = c.z + oz; let [x, z] = p.nav.push(X0, Z0, f ? min(c.r, 0.2) : c.r, f); // 正在吃喝的，脑袋可以探到碗上面；刚从窝里出来、屁股还没离开的也不硬推
        // 刚离开的那件：只许越陷越浅，一点点让出来
        if (loose && f === loose.f) { const m = loose.max, [X, Z] = p.nav.push(X0, Z0, c.r), d = hypot(X - x, Z - z); if (d > m) { x += (X - x) * (1 - m / d); z += (Z - z) * (1 - m / d); } }
        const d = hypot(x, z); if (!d) continue; if (!n && d > big) { big = d; turn = x * (c.z - p.c.z) - z * (c.x - p.c.x); } ox += x; oz += z; l = max(l, d);
      }
      if (l < 0.003) break;
    }
    o.slow = false; if (l >= 0.003) { ox = (ox + lx) / 2; oz = (oz + lz) / 2; if (p.nav.edge && !own && !loose) { const q = this.widen(p); if (q) { ox = q.x; oz = q.z; o.slow = true; } } } o.x = ox; o.z = oz; o.l = hypot(ox, oz); o.turn = turn; o.big = big; return o;
  }
  // 夹在窝和弯栏杆中间，两边来回推只会顺着缝越滑越窄：就近找一处整个身子放得下的，往那儿退
  widen(p) {
    const C = p.circles().map((c) => ({ x: c.x, z: c.z, r: c.r })), score = (x, z) => C.reduce((s, c) => s + max(0, c.r - p.nav.clearance(c.x + x, c.z + z)), 0); let best = null, bs = score(0, 0) - 0.01; if (bs < 0.02) return null;
    for (const l of [0.15, 0.35, 0.7, 1.1, 1.6, 2.2]) for (let i = 0; i < 16; i++) { const a = (i * PI) / 8, x = Math.sin(a) * l, z = Math.cos(a) * l, s = score(x, z) + 0.04 * l; if (s < bs) { bs = s; best = { x, z }; } }
    return best;
  }
  // 身子还有多少压在刚离开的家具上
  clears(p, f = p.shed) {
    let m = 0;
    for (const c of p.circles()) { const [a, b] = p.nav.push(c.x, c.z, c.r, f), [x, z] = p.nav.push(c.x, c.z, c.r), l = hypot(x - a, z - b); if (l > m) m = l; }
    return m > 0.01 ? m : 0;
  }
  shove(p, x, z, px, pz) { if (x || z) p.nudge(x, z, clamp((x * (pz - p.c.z) - z * (px - p.c.x)) * 0.5, -0.02, 0.02)); }
  local(f, x, z, tilt = 0) { const c = Math.cos(f.a + tilt), s = Math.sin(f.a + tilt), u = this.unit, dx = (x - f.x) / u, dz = (z - f.z) / u; return [dx * c - dz * s, dx * s + dz * c]; }
  // 吊床布这会儿在这一点有多高
  clothAt(f, x, z) {
    const u = f.group.userData, [nx, nz] = u.grid, p = u.cloth.geometry.attributes.position, a = clamp((x / 2.9 + 0.5) * (nx - 1), 0, nx - 1.001), b = clamp((z / 1.8 + 0.5) * (nz - 1), 0, nz - 1.001); if (abs(x) > 1.47 || abs(z) > 0.92) return null;
    const i = a | 0, j = b | 0, s = a - i, t = b - j, Y = (i, j) => p.getY(j * nx + i); return (Y(i, j) * (1 - s) + Y(i + 1, j) * s) * (1 - t) + (Y(i, j + 1) * (1 - s) + Y(i + 1, j + 1) * s) * t;
  }
  // 尾巴的一节 v，从前一节 q 牵过来：先让开别的鼠和围栏，最后对着家具真实的面走一遍，碰上就贴着滑，所以穿不过去
  tailPush(p, v, r, q) {
    if (p.action.hang) return; // 被托着，悬在半空
    const u = this.unit, W = this.size[0] / 2 - r, D = this.size[1] / 2 - r, flat = this.flat;
    for (const o of this.pets) if (o !== p && o.rig.group.visible && abs(o.shown[2].x - v.x) < 1.25 * o.k && hypot(o.shown[2].x - v.x, o.shown[2].z - v.z) < 1.25 * o.k && !clearOf(o.rig, v.x, v.y, v.z, r)) { const d = depth(o.rig, v.x, v.y, v.z, this.hit ||= {}) + r; if (d > 0) { const n = this.hit; v.x += n.x * d; v.z += n.z * d; if (n.y > 0) v.y += n.y * d; } }
    if (p.outing) return p.tripTail(v, r, q); if (p.over) return this.overFence(p, v, r, q);
    const wake = p.link?.L || p.wake;
    if (flat) { v.x = clamp(v.x, -W, W); v.z = clamp(v.z, this.mid - D, this.mid + D); }
    else if (!wake) { const edge = this.plan.edgeOf(p.lv); if (edge) this.hem(edge, v, r); else { const [a, b, c, d] = this.span(p.lv); v.x = clamp(v.x, a + r, b - r); v.z = clamp(v.z, c + r, d - r); } }
    if (p.cup && p.slot) { // 跑轮：不出轮圈，不穿背板；上去、下来的那一下从敞着的那面过
      const f = p.slot.f, a = f.a + f.def.tilt, c = Math.cos(a), n = Math.sin(a), dx = v.x - f.x, dz = v.z - f.z, x0 = dx * c - dz * n, d0 = dx * n + dz * c, y0 = v.y - 1.9 * u, x = clamp(x0, -0.55 * u + r, p.perched ? max(0.55, p.cup.lid) * u - r : 9);
      const l = hypot(d0, y0), m = 1.66 * u - r - 0.004, e = x < 0.62 * u && l > m ? m / l : 1, d = d0 * e; v.x = f.x + x * c + d * n; v.z = f.z - x * n + d * c; v.y = 1.9 * u + y0 * e;
    }
    for (let i = 0, L = this.items, n = L.length + (this.box ? 1 : 0); i < n; i++) { // 每帧要问几千回：先拿占地比一比，隔得远的不细算
      const f = i < L.length ? L[i] : this.box, S = f.def.size, odd = f.r % 2; if (abs(v.x - f.x) > ((odd ? S[1] : S[0]) * u) / 2 + 0.2 || abs(v.z - f.z) > ((odd ? S[0] : S[1]) * u) / 2 + 0.2) continue;
      const Y = this.yOf(f.lv); if (!flat && abs(v.y - Y - 1) > 1.9) continue;
      const A = (this.va ||= {}), B = (this.vb ||= {}); [A.x, A.z] = this.local(f, q.x, q.z); A.y = (q.y - Y) / u; [B.x, B.z] = this.local(f, v.x, v.z); B.y = (v.y - Y) / u; const x = B.x, y = B.y, z = B.z;
      slide(shapeOf(f), A, B, r / u + 0.004);
      if (f.group.userData.cloth) { const h = this.clothAt(f, B.x, B.z), g = this.clothAt(f, A.x, A.z), e = r / u + 0.004; if (p.inside?.f === f) { B.x = clamp(B.x, -1.36, 1.36); B.z = clamp(B.z, -0.8, 0.8); B.y = max(B.y, this.clothAt(f, B.x, B.z) + e); } else if (h !== null) { if (A.y > (g ?? h) - 0.01) B.y = max(B.y, h + e); else B.y = min(B.y, h - e); } } // 布上面的留在上面，底下的留在底下
      if (f.down && abs(B.x) < 0.68 && B.z > 0.9 && B.z < 1.76) B.y = max(B.y, 0.07 + r / u); // 放倒的箱口当踏板，尾巴搁在上面
      if (B.x !== x || B.y !== y || B.z !== z) { const w = toWorld(f, u, B.x, B.z); v.x = w.x; v.z = w.z; v.y = B.y * u + Y; }
    }
    if (!flat) { slide(this.shell(), q, v, r + 0.004); if (p.wake && !p.link && v === p.rig.tailPts[p.rig.tailPts.length - 1]) p.tailIn(); } // 楼板、护栏、坡道也不穿
  }
  // 边上是弯的那块地面：离边不到 r 的一点收回来
  hem(edge, v, r) { if (edge.low?.(v.x, v.z) >= r) return false; const h = (this.brink ||= {}), d = edge(v.x, v.z, h); if (d >= r) return false; const x = v.x - h.x, z = v.z - h.z, l = hypot(x, z) || 1, s = d < 0 ? -1 : 1; v.x += (x / l) * s * (r - d); v.z += (z / l) * s * (r - d); return true; }
  // 从围栏外面蹦进来的那一下，尾巴从栏杆上面拖过去；整条都进来了才算完
  overFence(p, v, r, q) {
    const B = p.over; if (B.far) { // 纸箱离围栏远一点，自己爬进来的：尾巴从上沿搭过去，还在箱口里的那截别从两边的箱板穿出去
      const { w, F } = B, u = this.unit, at = (o) => (o.x - w.x) * sin(w.h) + (o.z - w.z) * cos(w.h), o = at(v), [x, z] = this.local(B, v.x, v.z); v.y = max(v.y, brow(F, o, r), o > 0 ? B.y + r + 0.03 * u : r); if (q) v.y = drape(F, at(q), q.y, o, v.y, r);
      if (v.y < B.y + 0.78 * u && z / u < 0.97 && abs(x / u) < 1) { const g = toWorld(B, u, clamp(x / u, -0.63 + r / u, 0.63 - r / u), max(z / u, -0.92 + r / u)); if (p.inside && !B.down) { const e = toWorld(B, u, clamp(x / u, -0.63 + r / u, 0.63 - r / u), clamp(z / u, -0.92 + r / u, 0.92 - r / u)); v.x = e.x; v.z = e.z; } else { v.x = g.x; v.z = g.z; } }
      if (!p.inside && !p.scaling && v === p.rig.tailPts[p.rig.tailPts.length - 1] && p.rig.tailPts.every((t) => at(t) < -r)) p.over = null; return;
    }
    const [, X, , Z] = this.span(0), d = max(v.x - X, v.z - Z); v.y = max(v.y, d > -r && d < 0.2 + r ? (this.plan.fence + 0.005 || 1.14) + r : d > 0 ? p.over.y + r + 0.03 * this.unit : 0);
    if (p.inside && v.y < p.over.y + 0.78 * this.unit) { const u = this.unit, [x, z] = this.local(p.over, v.x, v.z), w = toWorld(p.over, u, clamp(x, -0.63 + r / u, 0.63 - r / u), clamp(z, -0.92 + r / u, 0.92 - r / u)); v.x = w.x; v.z = w.z; } // 还在箱子里，尾巴也在箱子里
    if (!p.inside && v === p.rig.tailPts[p.rig.tailPts.length - 1] && p.rig.tailPts.every((q) => q.x < X - r && q.z < Z - r)) p.over = null;
  }
  // 吊床布跟着身子往下兜
  drape(f, dt) {
    const u = f.group.userData, on = this.pets.filter((p) => p.lies(f)); /* 说好要来、还在楼下爬坡的不算，不然布会穿过楼板追着它 */ if (!on.length && !(f.sagging > 0)) return; f.sagging = on.length ? 1 : f.sagging - dt; if (f.eased > 12) { f.idle = (f.idle || 0) + dt; if (f.idle < 0.09) return; dt = f.idle; } f.idle = 0; // 躺稳了，布几乎不动，隔几帧算一回
    const p = u.cloth.geometry.attributes.position, [nx, nz] = u.grid, U = this.unit, Y = (this.buf ||= new Float32Array(nx * nz)), low = (this.buf2 ||= new Float32Array(nx * nz)), balls = [];
    for (const o of on) { const S = o.pts || samples(o.rig); for (let i = 0; i < S.length; i += 3) { const [x, z] = this.local(f, S[i], S[i + 2]); balls.push([x, (S[i + 1] - this.yOf(f.lv)) / U, z]); } }
    const A = p.array; for (let i = 0; i < p.count; i++) { const x = A[3 * i], z = A[3 * i + 2]; let y = u.rest[i]; for (const b of balls) { const d2 = (b[0] - x) ** 2 + (b[2] - z) ** 2; if (d2 < 0.032) y = min(y, b[1] - 0.035 + d2 * 1.5); } low[i] = Y[i] = y; }
    for (let n = 0; n < 5; n++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = Y[i ? k - 1 : k], b = Y[i < nx - 1 ? k + 1 : k], c = Y[j ? k - nx : k], d = Y[j < nz - 1 ? k + nx : k]; const edge = (i === 0 || i === nx - 1) && (j === 0 || j === nz - 1); if (!edge) Y[k] = min(low[k], Y[k] * 0.4 + (a + b + c + d) * 0.15); }
    const e = 1 - Math.exp(-dt * 14); let most = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i), to = Y[i] < y ? Y[i] : y + (Y[i] - y) * e; most = max(most, abs(to - y)); p.setY(i, to); } f.eased = most < 0.002 ? (f.eased || 0) + 1 : 0; p.needsUpdate = true; if (this.live !== false && !this.quick) u.cloth.geometry.computeVertexNormals();
  }

  makeMarks() {
    this.tile = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0x7fae6a, transparent: true, opacity: 0.45, depthWrite: false })); this.tile.rotation.x = -PI / 2; this.tile.position.y = 0.06; this.tile.visible = false; this.tile.renderOrder = 3; this.scene.add(this.tile);
    this.ring = new Mesh(new RingGeometry(0.62, 0.68, 48), new MeshBasicMaterial({ color: 0xb8623c, transparent: true, opacity: 0.8, depthWrite: false })); this.ring.rotation.x = -PI / 2; this.ring.visible = false; this.ring.renderOrder = 3; this.scene.add(this.ring);
    // 选中的那只头顶有个小尖角；它在屋里就浮在屋顶上
    this.pin = new Group(); this.pin.visible = false; this.scene.add(this.pin);
    [[0x8a5a3c, 1.3, 9], [0xfff3d6, 1, 10]].forEach(([color, s, order]) => { const m = new Mesh(new ConeGeometry(0.17 * s, 0.26 * s, 4), new MeshBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false })); m.rotation.x = PI; m.renderOrder = order; this.pin.add(m); });
  }

  // —— 编辑 ——
  // lv：先布置哪层，不说就是正在看的那层
  setEditing(on, lv = this.view.follow?.lv ?? this.view.lv ?? 0) { if (on) this.strike(); if (on && this.folding) this.setFloors(this.folding.n, { now: true }); if (on) { this.letGo(); this.endJoin(); this.dropBox(); } this.editing = on; this.select(null); this.carry(on); this.view.follow = null; if (!this.flat) { if (on) this.setFloor(lv); else { this.room.house.show(null, this.still); this.lookAround(); } } if (!on) { this.save(); this.markDoor(false); if (this.shut && this.doorFree()) { this.shut = false; const r = this.setFloors(this.getFloors?.() || 1, { grow: true, land: () => this.sound?.('beam', null, 0.6) }); if (r.shut) this.shut = true; else this.reopened?.(r); } } else this.markDoor(this.shut); }
  // 楼梯口腾不出来：楼上先不搭，东西替它记着；布置的时候把该空出来的那块标出来
  shutOut() { this.shut = true; this.shelved = (this.getLayout(this.key) || []).filter((p) => p.lv >= this.lvs); this.markDoor(this.editing); }
  markDoor(on) {
    if (on && !this.hatch) { const P = this.plan, Z = P.zonesOf(0, max(2, this.lvs)), [a, b, c, d] = P.zoneBox(Z.find((q) => q.key === 'door') || Z.find((q) => !q.solid)); this.hatch = new Mesh(new PlaneGeometry(b - a, d - c), new MeshBasicMaterial({ color: 0xd4573f, transparent: true, opacity: 0.4, depthWrite: false })); this.hatch.rotation.x = -PI / 2; this.hatch.position.set((a + b) / 2, 0.055, (c + d) / 2); this.hatch.renderOrder = 3; this.scene.add(this.hatch); }
    if (this.hatch) this.hatch.visible = !!on;
  }
  // 圈不伸到楼板、围栏外面去：出了界的那几个点收回到边上
  trim(w) {
    const P = this.ring.geometry.attributes.position, { x, z } = this.ring.position, s = this.ring.scale.x, [a, b, c, d] = this.span(w.lv), edge = this.flat ? null : this.plan.edgeOf(w.lv), V = {}, was = (this.round ||= Float32Array.from(P.array)); let cut = false;
    for (let i = 0; i < P.count; i++) { const X = x + was[3 * i] * s, Z = z - was[3 * i + 1] * s, e = edge && ((V.x = X), (V.z = Z), this.hem(edge, V, 0.04), V), u = e ? e.x : clamp(X, a + 0.04, b - 0.04), v = e ? e.z : clamp(Z, c + 0.04, d - 0.04); if (u !== X || v !== Z) cut = true; P.setXY(i, (u - x) / s, (z - v) / s); }
    if (cut || this.cut) P.needsUpdate = true; this.cut = cut;
  }
  select(f) { this.selected = f; this.tile.visible = !!f; if (f) this.mark(); }
  mark() { const f = this.selected; if (!f) return; const a = this.footprint(f); this.tile.scale.set(a.w * 2, a.d * 2, 1); this.tile.position.x = f.x; this.tile.position.z = f.z; this.tile.position.y = 0.06 + this.yOf(f.lv); this.trouble = this.problem(f); this.tile.material.color.set(this.trouble ? 0xd4573f : 0x7fae6a); }
  dragTo(f, x, z) {
    const a = this.footprint(f), g = 0.25, [x0, x1, z0, z1] = this.rect(f.lv);
    f.x = clamp(round((x - a.w) / g) * g + a.w, x0 + a.w, x1 - a.w); f.z = clamp(round((z - a.d) / g) * g + a.d, z0 + a.d, z1 - a.d); f.a = f.r * PI / 2; this.sync(f); this.mark();
  }
  rotate(f) { f.r = (f.r + 1) % 4; f.a = f.r * PI / 2; this.dragTo(f, f.x, f.z); }
  settle(f, was) { // 放手：摆不下就退回原处
    f.lift = 0;
    if (this.trouble) { const why = this.trouble; Object.assign(f, was); this.sync(f); this.mark(); this.refresh(); return why; }
    this.sync(f); this.refresh(); this.save(); return null;
  }

  // —— 指向 ——
  aim(px, py) { this.ray.setFromCamera({ x: (px / innerWidth) * 2 - 1, y: 1 - (py / innerHeight) * 2 }, this.camera); return this.ray; }
  // 几层的时候返回的点带着 lv；布置的时候只认正在布置的那层
  onGround(px, py, y) { if (this.flat || y !== undefined) return this.onPlane(px, py, y || 0); if (!this.editing) return this.floorAt(px, py); const lv = this.view.lv ?? 0, p = this.onPlane(px, py, this.yOf(lv)); if (p) p.lv = lv; return p; }
  onPlane(px, py, y = 0) { const p = new Vector3(); return this.aim(px, py).ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -y), p); }
  petAt(px, py, slack = 1.12) { if (this.filming) return null; // 用身体的几个球来点，毛茸茸的边缘也算
    const ray = this.aim(px, py).ray; let best = null, bd = 1e9; const v = new Vector3();
    for (const p of this.pets) if (p.rig.group.visible) for (const [i, r] of [[0, 0.42], [2, 0.44], [4, 0.36]]) {
      v.copy(p.rig.joint[i]); if (i === 4) v.addScaledVector(p.rig.fwd[4], 0.2 * p.k);
      const d = ray.distanceToPoint(v), t = v.distanceTo(ray.origin); if (d < r * p.k * slack && t < bd && !this.hid(ray, t, p.lv)) { bd = t; best = p; }
    }
    if (!this.flat && !best) { bd = 22; for (const p of this.pets) if (p.rig.group.visible) for (const i of [0, 2, 4]) { v.copy(p.rig.joint[i]); const [x, y] = this.screen(v), d = hypot(px - x, py - y); if (d < bd && !this.hid(this.aim(x, y).ray, v.distanceTo(this.camera.position), p.lv)) { bd = d; best = p; } } } // 手指比鼠粗：22 像素以内也算
    return best;
  }
  itemAt(px, py) {
    if (this.filming) return null;
    if (this.parcelAt(px, py)) return this.box;
    const hits = this.aim(px, py).intersectObjects(this.within2().map((f) => f.group), true);
    for (const h of hits) { if (this.hid(this.ray.ray, h.distance, this.items.find((f) => f.group === this.rootOf(h.object))?.lv || 0)) continue; let o = h.object; while (o.parent !== this.scene) o = o.parent; return this.items.find((f) => f.group === o); }
    const p = this.onGround(px, py), on = p && (this.editing ? this.loose(p.lv) : this.on(p.lv)).find((f) => { const a = this.footprint(f); return abs(p.x - f.x) < a.w && abs(p.z - f.z) < a.d; }); if (on) return on;
    // 碗、水壶在手机上比指头还小：偏一点也算点中
    let best, bd = 26; for (const f of this.within2()) { const a = this.footprint(f), v = new Vector3(f.x, 0.3 + this.yOf(f.lv), f.z), [x, y] = this.screen(v), [x1] = this.screen(v.clone().setX(f.x + a.w)); if (abs(x1 - x) > 24) continue; const d = hypot(px - x, py - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  rootOf(o) { while (o.parent !== this.scene) o = o.parent; return o; }
  within2() { return !this.flat ? (this.editing ? this.loose(this.view.lv ?? 0) : this.items.filter((f) => f.group.visible)) : this.items; }
  // 纸箱：手机上也点得中，至少有一个指头肚那么大
  parcelAt(px, py) {
    const f = this.box; if (!f || f.up || f.crate || this.filming || this.joining || this.editing) return null; const u = this.unit, v = new Vector3(f.x, 0.4 * u + (f.y || 0), f.z), [x, y] = this.screen(v), c = this.camera.matrixWorld.elements, [x1, y1] = this.screen(v.addScaledVector(new Vector3(c[0], c[1], c[2]), 0.95 * u));
    return hypot(px - x, py - y) < max(26, hypot(x1 - x, y1 - y)) ? f : null;
  }
  eye() { return this.camera.position; }
  screen(v) { const p = v.clone().project(this.camera); return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]; }

  // —— 镜头 ——
  // 开始界面用的运镜：慢慢左右转、稍稍推近又拉远，上面留出放标题的地方；关掉就缓缓回到平常的位置
  showcase(on = true) { this.scenic = on; this.gone = on ? null : this.time + 1; // 装好了箱子却没接着放开场的，过一秒自己收掉
    if (on) this.shot = { on: true, w: this.cam ? 0 : 1, scenic: true }; else if (this.shot) this.shot.on = false; }
  // 看哪儿、多近、哪块地方被界面挡着 → 镜头该在哪
  framing(v, P, w = innerWidth, h = innerHeight) {
    if (!this.flat) return frame(this.plan, this.lvs, v, P, this.camera.fov, w, h);
    const c = this.camera, aspect = w / h, tall = aspect < 0.85;
    const [W, D] = this.size, az = v.az + (tall ? 0.95 : 0), el = clamp(v.el + (tall ? 0.12 : 0), 0.32, 1.3);
    // 让整个围栏刚好装进画面里没被界面挡住的那一块（pad：上右下左，像素）
    const hx = max(0.2, 1 - (P.l + P.r) / w), hy = max(0.2, 1 - (P.t + P.b) / h);
    const ty = Math.tan((c.fov * PI) / 360), tx = ty * aspect, H = this.data.solo ? 2.1 : 2.8, sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el);
    const pts = [[-1, -1, H], [1, -1, H], [-1, 1, H], [1, 1, 1.3], [-1, -1, -0.5], [1, -1, -0.5], [-1, 1, -0.5], [1, 1, -0.5]].map(([i, j, y]) => { const X = i * (W / 2 + 0.2), Z = j * (D / 2 + 0.2), Y = y - 0.5, f = X * sa + Z * ca; return [X * ca - Z * sa, Y * ce - f * se, Y * se + f * ce]; });
    const box = (d) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [r, u, n] of pts) { const k = 1 / max(0.5, d - n), x = r * k / tx, y = u * k / ty; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } return [(x1 - x0) / 2, (y1 - y0) / 2, (x1 + x0) / 2, (y1 + y0) / 2]; };
    let lo = 6, hi = 120; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, e = box(m); if (e[0] > hx || e[1] > hy) lo = m; else hi = m; }
    // 凑近看的时候，看着的地方放在空处正中
    const e0 = box(hi), whole = clamp(2.2 - v.zoom * 1.2, 0, 1), sx = (P.l - P.r) / w - e0[2] * whole, sy = (P.b - P.t) / h - e0[3] * whole;
    return { az, el, d: hi / v.zoom, x: v.x, z: v.z, y: 0.5, sx, sy };
  }
  // 被界面挡住的边。竖屏时底下那排工具会盖住围栏外面的小纸箱和小木车，整个往上让一点
  margins() { const w = innerWidth, h = innerHeight, P = this.pad || { t: h * 0.04, r: w * 0.05, b: h * 0.09, l: w * 0.05 }, up = this.editing || w / h >= 0.85 ? 0 : max(this.box?.out ? 0.08 : 0, this.car?.lift || 0); return up ? { ...P, b: P.b + h * up } : P; }
  frameCamera(dt) {
    const { view: v, camera: c } = this, [W, D] = this.size, w = innerWidth, h = innerHeight, aspect = w / h;
    if (!this.flat) this.trackView(v, dt);
    if (v.follow) { v.x += (v.follow.shown[2].x - v.x) * min(1, dt * 3); v.z += (v.follow.shown[2].z - v.z) * min(1, dt * 3); }
    if (this.flat) { v.x = clamp(v.x, -W / 2, W / 2); v.z = clamp(v.z, this.mid - D / 2, this.mid + D / 2); }
    const P = this.margins(), S = this.shot;
    const goal = this.framing(v, P);
    goal.sx += this.car?.nudge(dt) || 0;
    if (S) { // 临时的镜头叠在平常的上面，慢慢进、慢慢退；她自己动了镜头就让开
      if (S.was && S.was !== this.viewKey()) S.on = false;
      S.w = this.still ? +S.on : clamp(S.w + (S.on ? dt / 1.5 : -dt / 1.7), 0, 1); S.t = this.still ? 0 : (S.t || 0) + dt; // still：不要晃动的人，镜头直接到位
      if (S.w <= 0 && !S.on) this.shot = null;
      else {
        const t = S.t, tall = aspect < 0.85, e = S.w * S.w * (3 - 2 * S.w), o = S.scenic && !this.flat
          ? (() => { const h = houseView(this.plan, this.lvs, tall ? 'window' : 'house', null, innerWidth, innerHeight); return this.framing({ ...h, az: h.az + 0.2 * Math.sin(t * 0.09), el: h.el + 0.03 * Math.sin(t * 0.06 + 1), zoom: 1.02 + 0.04 * Math.sin(t * 0.075), x: h.x + 0.4 * Math.sin(t * 0.07) }, this.sill || (tall ? { t: innerHeight * 0.36, r: w * 0.02, b: innerHeight * 0.13, l: w * 0.02 } : { t: innerHeight * (innerHeight < 550 ? 0.04 : 0.09), r: w * 0.03, b: innerHeight * 0.05, l: w * 0.37 })); })() // 字在左上，楼站右边
          : S.scenic
          ? this.framing({ az: v.az + 0.26 * Math.sin(t * 0.09), el: 0.72 + 0.04 * Math.sin(t * 0.06 + 1), zoom: (tall ? 1.42 : 1.2) + 0.07 * Math.sin(t * 0.075), x: 0.5 * Math.sin(t * 0.07), z: this.mid + 0.4 }, this.sill || (tall ? { t: h * 0.4, r: w * 0.03, b: h * 0.14, l: w * 0.03 } : { t: h * 0.34, r: w * 0.05, b: h * 0.06, l: w * 0.05 }))
          : this.framing({ ...v, x: S.x, z: S.z, zoom: S.zoom, roam: S.car, free: S.free, ...(!this.flat ? { y: S.y ?? 0.4 } : {}) }, P);
        for (const k in goal) goal[k] += (o[k] - goal[k]) * e;
      }
    }
    if (this.held !== undefined && this.held !== this.viewKey()) this.release(); // 她动了镜头，就不再停在那儿
    let q = (this.cam ||= { ...goal }); const M = this.dolly, e = 1 - Math.exp(-dt * (this.glide || 7)); // glide：搭楼的时候镜头退得慢一点
    if (M) { q = this.cam = M.step(dt, goal); if (M.tail && M.still) this.dolly = null; } // 过场的镜头，见 film.js
    else for (const k in goal) q[k] += (goal[k] - q[k]) * e;
    if (this.near && (this.near.left -= dt) <= 0) this.near.end = true;
    if (!this.flat) haze(this.scene, q.d);
    this.point(q); if (this.near?.end) this.near.done();
  }
  // 镜头照 q 摆好
  point(q) {
    const c = this.camera, w = innerWidth, h = innerHeight; c.aspect = w / h; c.setViewOffset(w, h, (-q.sx * w) / 2, (q.sy * h) / 2, w, h);
    c.position.set(q.x + Math.sin(q.az) * Math.cos(q.el) * q.d, q.y + Math.sin(q.el) * q.d, q.z + Math.cos(q.az) * Math.cos(q.el) * q.d); c.lookAt(q.x, q.y, q.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }

  use(what, n) { this.care[what] = max(0, this.care[what] - n); }
  // 换垫料、换水的时候顺手换的
  renew(what) { return this.traces.renew(what); }
  // 点到墙上的木架：jar 瓜子罐、card 脚印卡、gifts 小收藏
  keepAt(px, py) { return this.keeps?.hit(this.aim(px, py).ray) || null; }
  step(dt) {
    this.time += dt; this.larder?.tick(dt); this.traces.step(dt); this.keeps?.step(dt);
    if (this.later.length) { const due = this.later.filter((q) => q[0] <= this.time); if (due.length) { this.later = this.later.filter((q) => q[0] > this.time); for (const q of due) q[1](); } }
    if (this.editing) this.tendHand(dt); // 刚托着就去布置：影子和亮边照样褪完
    if (!this.editing) {
      for (const p of this.pets) p.update(dt);
      for (let n = 0; n < 3; n++) this.resolve(dt);
      this.tendParcel(dt); this.tendFloors(); this.tendHand(dt); this.tendFinger(dt); this.tendRibbons(dt);
      for (const f of this.items) if (f.group.userData.cloth) this.drape(f, dt);
      for (const p of this.pets) p.prop?.userData.sway?.(dt); // 叼着的纸条
      if (this.packed && this.gone && !this.reel && this.time > this.gone) this.unpack();
      if (!this.reel && (this.nextNoise -= dt) < 0) { this.nextNoise = 50 + random() * 70; const a = random() * 6.28; this.alert(Math.cos(a) * 9, Math.sin(a) * 7, 1); }
    }
    for (const s of this.shows) { s.t += dt; s.mesh.scale.setScalar(max(1e-3, s.s * min(1, (24 - s.t) * 2))); if (s.t > 24) { this.scene.remove(s.mesh); s.mesh.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } } this.shows = this.shows.filter((s) => s.t <= 24);
    for (const t of this.treats) if (t.mesh.position.y > t.low + 0.01) { t.vy -= 14 * dt; t.mesh.position.y = max(t.low, t.mesh.position.y + t.vy * dt); if (t.mesh.position.y === t.low && t.vy < -2) { t.vy *= -0.32; t.mesh.position.y = t.low + 0.015; } t.mesh.rotation.x += dt * 4; } else if (t.kind === 'seed') t.mesh.rotation.x -= Math.sin(2 * t.mesh.rotation.x) * 0.5 * min(1, dt * 16); // 落地就放平
    for (const s of this.spins) { s.spin.rotation.x -= s.v * dt; s.v *= Math.exp(-dt * 1.1); } this.spins = this.spins.filter((s) => s.v > 0.05);
    const T = this.toy; if (T.on) { T.x += (T.tx - T.x) * min(1, dt * 9); T.z += (T.tz - T.z) * min(1, dt * 9); T.jerk = max(0, (T.jerk || 0) - dt * 3); T.y = (T.y0 || 0) + 0.42 + 0.12 * Math.sin(this.time * 5) + 0.5 * Math.sin((T.jerk || 0) * PI); this.toyMesh.position.set(T.x, T.y, T.z); this.toyMesh.rotation.set((T.tz - T.z) * 0.4, this.time * 1.5, -(T.tx - T.x) * 0.4); if (!this.flat || this.lead) this.hangToy(T); }
  }
  // 毛画多密，看这会儿镜头离它多近。换了镜头、换了画面大小另画一张的，也要叫一声。h 画面多高（像素）
  groom(h = this.renderer.domElement.height) { const c = this.camera, q = h / (2 * Math.tan((c.fov * PI) / 360)); this.ambient.scale(h); for (const p of this.pets) p.rig.detail((q * p.k) / c.position.distanceTo(p.rig.joint[2]), SHADE.fur); }
  frame(dt) { dt ||= 0.001;
    if (this.stage) return this.staged(dt); // 重看开场：台上是另一个小窝，这边原地停着
    if (this.dawn > 0) { this.dawn -= dt; this.shade(ease(clamp(this.dawn / 0.45, 0, 1))); }
    if (!this.editing && this.time - (this.rugged || 0) > 1.5) { this.rugged = this.time; const k = this.items.map((f) => f.lv || f.fixed ? '' : f.x + ',' + f.z + ',' + f.r).join(); if (k !== this.rugKey) { this.rugKey = k; this.furnish(); } } // 家具挪过，毯子也换个空一点的地方
    this.roll(dt); this.step(dt); this.pantry?.update(dt); this.car?.update(dt); this.desk.update(dt); this.snapper?.update(dt); if (this.dug && !this.dug.done && !this.editing) for (const began = performance.now(); !this.dug.done && performance.now() - began < 5;) this.dig();
    const L = this.lighting(dt), sky = under(this.overhead(dt), L.gold, (this.sky ||= {})), dim = this.room.update(this.time, dt, L.dim, clamp(1 - this.care.clean, 0, 1), sky, this.lampAt), lamps = this.items.filter((f) => f.group.userData.lamp);
    this.scene.environmentIntensity = 0.32 - 0.2 * dim; { const w = (1 - dim) * (0.95 - 0.45 * sky.grey), n = dim * 0.4; BACKLIGHT.halo.value.setRGB(w + n, w * (0.93 - 0.16 * sky.gold) + n * 0.74, w * (0.82 - 0.34 * sky.gold) + n * 0.48); }
    this.scene.background.setRGB(0.29 - 0.22 * dim, 0.15 - 0.11 * dim, 0.07 - 0.04 * dim);
    let flew = false; this.bits.forEach((b, i) => { if (b.life <= 0 && b.gone) return; b.gone = b.life <= 0; flew = true; if (b.life > 0) { b.life -= dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y = max(0.01 + (b.f || 0), b.y + b.vy * dt); b.z += b.vz * dt; if (b.y <= 0.011 + (b.f || 0)) b.vx = b.vz = 0; } const s = b.life > 0 ? min(1, b.life * 4) * (b.k || 1) : 0; this.tmp.position.set(b.x, b.y, b.z); this.tmp.rotation.set(b.r + b.y * 6, b.r * 2, b.y * 4); this.tmp.scale.setScalar(max(1e-4, s)); this.tmp.updateMatrix(); this.dustMesh.setMatrixAt(i, this.tmp.matrix); }); if (flew) this.dustMesh.instanceMatrix.needsUpdate = true; // 落了地、收掉了的屑不用再摆
    this.level(); this.tendFeed(dt); this.room.litter.update(this, clamp(1 - this.care.clean, 0, 1), dt); // 粮、水、垫料看得见的样子
    for (const f of this.items) {
      const u = f.group.userData;
      if (u.lid) { f.open = MathUtils.damp(f.open || 0, f.lidUp || this.editing ? (this.editing ? 0 : 1) : f.peek || 0, 6, dt); u.lid.rotation.x = -(!this.flat ? lidMax(f.key, this.headroom(f)) : 1.95) * f.open; }
      if (u.lamp) { const k = this.lampAt((0.4 * lamps.indexOf(f)) / lamps.length + 0.15); u.lamp.l.intensity = 7 * k * this.unit; u.lamp.m.emissiveIntensity = 0.2 + 1.5 * k; }
      if (u.peas) u.peas.forEach((p, i) => { p.position.y = 0.245 + 0.012 * Math.sin(this.time * 2 + i); });
    }
    this.ambient.update(dt, dim);
    const w = this.view.follow; this.ring.visible = !!w && !this.editing && !w.inside && !w.link; if (w) { this.ring.position.set(w.shown[2].x, max(w.link ? w.shown[2].y : w.c.y, this.earth(w.shown[2].x, w.shown[2].z)) + 0.06, w.shown[2].z); this.ring.scale.setScalar(1.5 * w.k); this.trim(w); this.ring.material.opacity = 0.62 + 0.18 * Math.sin(this.time * 3); }
    this.pinned = w && !this.dolly && !this.reel ? min(1, (this.pinned || 0) + dt * 4) : 0; // 过场的镜头退回来以后才指着它，不然凑得近，箭头大得吓人
    if ((this.pin.visible = this.pinned > 0 && !this.editing)) {
      const j = w.rig.joint[4], f = w.inside && w.slot?.f, roof = f?.group.userData.lid && !f.lidUp; if (roof) f.top ??= new Box3().setFromObject(f.group).max.y;
      this.pin.position.set(roof ? f.x : j.x, (roof ? f.top + 0.35 : j.y + 0.72 * w.k) + 0.06 * Math.sin(this.time * 3), roof ? f.z : j.z); this.pin.rotation.y = this.time * 1.2; this.pin.scale.setScalar(ease(this.pinned) * clamp(1.5 / this.view.zoom, 0.6, 1.4));
    }
    // 头一帧先小到看不见地画一次，免得第一次选中时现编着色器卡一下
    if (!this.marked) { this.marked = true; for (const m of [this.ring, this.pin]) { m.visible = true; m.scale.setScalar(1e-4); m.traverse((o) => (o.frustumCulled = false)); } }
    this.frameCamera(dt); this.groom();
    this.grade.update(dt, dim); this.snapper?.expose(); sorted(this);
  }
}
Object.assign(Home.prototype, arrival, decks, hoarding, feeding, bedding, hands, lanes, tending, temper, pulling); Object.defineProperties(Home.prototype, Object.getOwnPropertyDescriptors(cinema)); Object.defineProperties(Home.prototype, Object.getOwnPropertyDescriptors(wingHome));
Object.defineProperties(Home.prototype, Object.getOwnPropertyDescriptors(bedtime));
