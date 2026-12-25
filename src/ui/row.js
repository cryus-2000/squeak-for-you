// 四个窝摆在一张长桌上（各在哪儿见 home/where.js）。每个窝还是自己的一套场景、灯和影子，画的时候把镜头按它在桌上的位置挪一挪，
// 几个窝先后画进同一帧，前后遮挡用的是同一份深度，看着就是一张桌子。看不见的窝不画、不走、也不动影子
//  · 平时只画眼前这个；转开了看得见邻居，邻居才画，动静也接着走
//  · 去隔壁：镜头从这家挪到那家，路上看得见的都画
// 桌子整张归先画的那家，后画的只在自己身边盖一片（parlour.js 的 patch），一路伸开，到了就换成它的桌子，灯光不会跳
import { Box3, Frustum, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { premake, unmade } from '../home/furniture.js';
import { SHADE, forge } from '../home/thrift.js';
import { boxAt, placesOf } from '../home/where.js';

const { min, max, exp, log, hypot, sin, PI } = Math, mix = (a, b, t) => a + (b - a) * t, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const smooth = (t) => { t = min(1, max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); };
const NEAR = 3, ALL = 200; // 身边那片桌面：平时伸出去多远；伸到多远就等于整张
// 两头的镜头之间走到第几成。都是世界里的坐标；半路往后让一点，两个窝都看得全
export function between(a, b, e, tall) {
  const far = hypot(b.x - a.x, b.z - a.z), q = {}; for (const k of ['x', 'y', 'z', 'el', 'sx', 'sy']) q[k] = mix(a[k], b[k], e);
  q.az = a.az + wrap(b.az - a.az) * e; q.d = exp(mix(log(a.d), log(b.d), e)) * (1 + (tall ? min(0.95, far * 0.036) : min(0.32, far * 0.009)) * sin(PI * e) ** 2); return q;
}
export const lasts = (a, b) => 940 + min(300, 5 * hypot(b.x - a.x, b.z - a.z)); // 毫秒。隔壁一秒出头，最远的那家再多一点

export function createRow({ renderer, homes, houseType, make, pieces }) {
  const view = new Frustum(), M = new Matrix4(), box = new Box3(), V = new Vector3(); let still = '', near = [], trip = null, warming = null, wait = 0, eager = false, shown = [];
  const type = () => homes.get('rats')?.type || houseType(), at = (h) => placesOf(type())[h.key];
  const local = (q, h) => { const p = at(h); return { ...q, x: q.x - p.x, z: q.z - p.z }; }, world = (h, q = h.cam) => { const p = at(h); return { ...q, x: q.x + p.x, z: q.z + p.z }; };
  // 照它的镜头，看得见它吗。先拿占地那只大盒子粗看，盒子进了画面再一件一件量，免得只露个空角也当成看得见
  function seen(h) {
    const c = h.camera, [a, b, d, e] = boxAt(h.key, h.type); view.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); box.min.set(a, -0.6, d); box.max.set(b, h.flat ? 3.4 : 24, e); if (!view.intersectsBox(box)) return false;
    if (!h.body || h.body.at !== h.time) { const L = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh && !o.userData.soft && o.material !== h.room.table.material && o.castShadow && o.frustumCulled) L.push(o); o.children.forEach(walk); }; walk(h.scene); L.at = h.time; h.body = L; }
    return h.body.some((o) => { if (!view.intersectsObject(o)) return false; const g = o.geometry, q = (o.isInstancedMesh ? o : g).boundingBox || (o.isInstancedMesh ? (o.computeBoundingBox(), o.boundingBox) : (g.computeBoundingBox(), g.boundingBox)); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let i = 0; i < 8; i++) { V.set(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).applyMatrix4(o.matrixWorld).applyMatrix4(c.matrixWorldInverse); if (V.z > -c.near) return true; V.applyMatrix4(c.projectionMatrix); x0 = min(x0, V.x); x1 = max(x1, V.x); y0 = min(y0, V.y); y1 = max(y1, V.y); }
      return x0 < 1 && x1 > -1 && y0 < 1 && y1 > -1; });
  }
  const haze = (h, d) => { const f = h.scene.fog; if (f) { f.near = d + 14; f.far = d + 95; } };
  // 往同一帧里再添一家
  function add(h) { const s = h.scene, bg = s.background, auto = renderer.autoClear; s.background = null; renderer.autoClear = false; try { renderer.render(s, h.camera); } finally { s.background = bg; renderer.autoClear = auto; } }
  const plain = (h) => h.room.share();
  // 先画的那家要是有小车开到了隔壁门口，车底下那块淡影子得等隔壁的桌面盖上来以后再画，不然不是被盖掉，就是在桌面上留一道硬边
  function under(h, then) { const s = h.car?.shade, on = s?.visible; if (on) s.visible = false; try { renderer.render(h.scene, h.camera); then(); } finally { if (on) s.visible = true; } if (!on) return; const auto = renderer.autoClear; renderer.autoClear = false; try { renderer.render(s, h.camera); } finally { renderer.autoClear = auto; } }

  // 在 home 这儿照 q 看过去，还看得见谁
  const sees = (home, q = world(home), but) => [...homes.values()].filter((h) => h !== home && h !== but && h.warm && !h.dead && (h.point(local(q, h)), seen(h)));
  // 每帧一次，眼前这家已经走过了。quiet：放片子、关灯的时候，只画它自己
  function draw(home, dt, quiet) {
    for (const h of homes.values()) { const p = at(h); h.room.seat(p.x, p.z); }
    if (warming && !trip && (wait -= dt) <= 0) { step(eager ? 2 : 1); wait = eager ? 0 : 0.05; }
    if (trip) return ride(home, dt); let rest = [];
    if (!quiet && home.cam) { const c = home.cam, k = [home.key, homes.size, warming ? 1 : 0, innerWidth, innerHeight, c.x, c.y, c.z, c.az, c.el, c.d, c.sx, c.sy].join(); if (k !== still || near.length) { near = sees(home); still = k; } rest = near.filter((h) => !h.dead); if (rest.length) follow(rest, dt, world(home)); }
    home.warm = true; shown = rest.map((h) => h.key); SHADE.lead = rest.length ? home.room.sun : null; rest.length ? under(home, () => rest.forEach(add)) : renderer.render(home.scene, home.camera); rest.forEach(plain);
  }
  function follow(L, dt, q) { for (const h of L) { h.away = true; h.frame(dt); h.point(local(q, h)); haze(h, q.d); h.groom(); h.room.around(boxAt(h.key, h.type)); h.room.share({ desk: false, back: false, reach: NEAR }); } }

  function ride(home, dt) {
    const T = trip, { from: A } = T; if (home !== T.to) return finish(); T.t += (dt * 1000 * T.pace) / T.ms; const e = smooth(T.t), q = between(T.a, world(home), e, innerWidth / innerHeight < 0.85), pa = at(A), pb = at(home), fx = mix(pa.x, pb.x, e), fz = mix(pa.z, pb.z, e);
    // 背后的屋子跟着人走：两家用同一面墙，墙在眼前这一点的后面。楼房那面墙和平时的位置一样，所以有楼的就归楼房画
    const owner = !home.flat ? home : A; for (const h of [A, home]) { const p = at(h); h.room.parlour.pan(fx - p.x, fz - p.z, fx); }
    A.point(local(q, A)); if (seen(A)) { A.away = true; A.frame(dt); A.point(local(q, A)); A.groom(); } haze(A, q.d); A.room.share({ back: owner === A });
    home.point(local(q, home)); home.groom(); haze(home, q.d); home.room.around(boxAt(home.key, home.type)); home.room.share({ desk: false, back: owner === home, reach: NEAR + ALL * smooth((e - 0.2) / 0.75) ** 2 });
    const rest = sees(home, q, A); follow(rest, dt, q);
    SHADE.lead = (A.data.solo ? home : A).room.sun; under(A, () => { if (seen(home) || owner === home || e > 0.2) add(home); rest.forEach(add); }); rest.forEach(plain);
    if (T.t >= 1) finish();
  }
  function finish() { if (!trip) return; const T = trip; trip = null; clearTimeout(T.timer); for (const h of [T.from, T.to]) if (!h.dead) { plain(h); const p = at(h); h.room.parlour.pan(0, 0, p.x); } SHADE.lead = null; T.done(); }
  // 从 from 滑到 to。from 的镜头在 a（出发那一刻的）；to 已经上场了
  function slide(from, to, a, ms) { finish(); return new Promise((done) => { trip = { from, to, a: world(from, a), t: 0, pace: 1, ms: ms || lasts(at(from), at(to)), done }; trip.timer = setTimeout(finish, trip.ms + 4000); }); }

  // —— 提前备好 ——  着色器一起发出去编，编好了再一张一张送贴图、一小把一小把送形状，一帧只做一点
  function* ready(h) {
    const p = at(h); h.room.seat(p.x, p.z); const once = new Set(), all = []; h.scene.traverse((o) => { const m = o.material; if (!m) return; const id = [[].concat(m)[0].uuid, o.isInstancedMesh, !!o.instanceColor, o.castShadow, o.receiveShadow].join(); if (!once.has(id)) { once.add(id); all.push(o); } });
    for (let i = 0; i < all.length && !h.dead; i += 8) { forge(renderer, h.scene, h.camera, null, all.slice(i, i + 8)); yield; } const since = performance.now(); while (performance.now() - since < 8000 && !(renderer.info.programs || []).every((q) => q.isReady())) yield 'wait';
    const L = [], T = new Set(), lamps = []; h.scene.traverse((o) => { if (o.isLight) lamps.push(o); if (!o.geometry || !o.material) return; L.push(o); for (const m of [].concat(o.material)) for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'bumpMap']) if (m[k]?.image) T.add(m[k]); });
    for (const t of T) { if (renderer.properties.get(t).__webglTexture) continue; renderer.initTexture(t); yield; }
    const c = new PerspectiveCamera(60, 1, 0.1, 400); c.position.set(0, 26, 30); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.layers.set(30); const n = 24;
    for (let i = 0; i < L.length && !h.dead; i += n) { const part = L.slice(i, i + n), was = part.map((o) => o.frustumCulled); for (const o of part) { o.layers.enable(30); o.frustumCulled = false; } for (const o of lamps) o.layers.enable(30); speck(h, c); part.forEach((o, k) => { o.layers.disable(30); o.frustumCulled = was[k]; }); for (const o of lamps) o.layers.disable(30); yield; }
  }
  // 画在角上一个点那么大的地方，马上就被这一帧真正的画面盖掉；影子先不管
  function speck(h, c) { const g = renderer, on = SHADE.hold, patch = h.room.patch, seen = patch.visible; SHADE.hold = true; patch.visible = true; g.setScissorTest(true); g.setScissor(0, 0, 1, 1); try { g.render(h.scene, c); } finally { g.setScissorTest(false); SHADE.hold = on; patch.visible = seen; } }
  // 从头搭一家：家具一件一件先做好，停下来等手空着（hold），再把家搭起来
  function* build(W) {
    for (const [key, unit, s] of pieces(W.key)) { premake(key, unit, s); yield; } W.hold = true; yield; const h = (W.h = make(W.key)); unmade(); homes.set(W.key, h); yield; yield* ready(h);
  }
  function step(n) { const W = warming; if (!W || W.hold) return; if (W.h ? W.h.dead || homes.get(W.key) !== W.h : homes.has(W.key)) { warming = null; return; } for (; n > 0 && warming; n--) { let r; try { r = W.go.next(); } catch (e) { console.error(e); r = { done: true }; } if (r.done) { if (W.h) W.h.warm = true; warming = null; } else if (r.value === 'wait') return; } }
  const prime = (h) => { if (h.warm || warming?.h === h) return; warming = { h, key: h.key, go: ready(h) }; wait = 0; };
  function start(key) { warming = { key, h: null }; warming.go = build(warming); wait = 0; }
  return {
    draw, slide, finish, prime, start, // start：趁空从头搭一家；go：这会儿手空着，该搭的那一下搭了吧。返回刚搭好的
    go() { const W = warming; if (!W?.hold) return null; W.hold = false; step(1); return W.h; }, sees, place: (h) => at(h), get on() { return !!trip; }, get shown() { return shown; }, get warming() { return !!warming; },
    cold() { finish(); warming = null; for (const h of homes.values()) h.warm = false; }, // 显卡歇过一下，送过去的都没了，重新备
    rush() { if (trip) trip.pace = 3; }, // 等不及了：剩下的快点走完
    // 马上要过去，还没备好：眼前的照常动，一帧多做几样，最多等这么久
    async haste(key, most = 900) { if (!homes.has(key)) { warming = null; homes.set(key, make(key)); unmade(); } const h = homes.get(key); if (h.warm) return; prime(h); eager = true; const since = performance.now(); while (!h.warm && !h.dead && performance.now() - since < most) { await new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); } eager = false; },
  };
}
