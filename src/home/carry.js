// 托起来：按住一只不动，小布兜把它托起来，跟着手指走；在亮着的家具跟前放下，它自己从门口进去用，放在空地上就抖抖毛接着玩。
// hands 加在小窝上（托着谁、手在哪、放哪儿），handled 加在鼠身上（托着的时候什么样、放下以后做什么）。
import { AdditiveBlending, Box3, CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { POSES } from './rig.js';
import { depthIn } from './plan.js';
import { toWorld } from './nav.js';
import { cast } from './shape.js';
import { Sling, reachOf } from './sling.js';
import { clamp, ease, range, wrap } from './util.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs, exp, sign } = Math;
// 每样家具亮起来时写的字；没列到的新家具，按它能做的事给一个
export const WORDS = { sleep: '睡一觉', hammock: '躺吊床', eat: '吃一口', drink: '喝水', wheel: '跑一跑', tunnel: '钻过去', lookout: '上去看看', hide: '躲进去', dig: '刨一刨', bath: '洗个沙浴', chew: '磨磨牙', nibble: '尝谷穗', fish: '捞豌豆', cool: '凉快凉快', cross: '过小桥', forage: '翻干花', smell: '闻闻花', lounge: '摊一会儿', bask: '晒晒太阳' };
const SPOKES = [[1.02, 0, 0], [-0.85, 0, -0.1], [0, 0.45, 0], [0, -0.45, 0], [0.8, 0.28, 0], [0.8, -0.28, 0], [-0.55, 0.42, 0], [-0.55, -0.42, 0], [0, 0, -0.42], [0.7, 0, -0.35], [-0.5, 0, -0.4], [0.35, 0.27, -0.36], [0.35, -0.27, -0.36], [-0.35, 0.27, -0.38], [-0.35, -0.27, -0.38]]; // 身子有多长多宽：往前、往侧、往上
const HOVER = 1, V = new Vector3(), B = new Box3();
// 兜着肚子，屁股和脑袋两头都往下坠一点
POSES.held = { hip: 1, pitch: [0.3, 0.14, -0.05, -0.02], yaw: [0, 0, 0, 0], head: 0.02, hands: 'ground' };
POSES.heldShy = { ...POSES.held, pitch: [0.36, 0.2, 0.04, 0.06], head: 0.1 };

let shade, glowBase;
const blob = () => (shade ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c); })());
// 家具自己发一层暖光：边上亮，正面淡
const glowMat = () => { glowBase ||= new ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying vec3 n,v;void main(){float r=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.6,.26)*(.1+.8*r*r)*k,1.);}', transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); const m = glowBase.clone(); m.uniforms = { k: { value: 0 } }; return m; };

export const hands = {
  // 这会儿托不托得起来；托不了就说为什么
  noLift(p) {
    if (!p || this.editing || this.hand || !p.rig.group.visible) return '这会儿还托不了';
    if (p.outing) return '开小车去了，等它回来'; // 见 driver.js
    if (this.joining || p.over) return '先等新来的站稳了';
    if (p.link) return p.link.L.to === this.plan.wing ? `${this.plan.floors[this.plan.wing].talk?.pass || '正在过门'}，${this.plan.floors[this.plan.wing].talk ? '过去' : '进去'}了再抱` : '正在爬楼梯，到了再抱';
    const f = p.inside && p.slot?.f; if (f?.group.userData.lid && !f.lidUp) return '在屋里呢，先掀开屋顶';
    if (p.denned) return '脑袋还在屋里呢，等它出来';
    if (p.slot?.s.act === 'tunnel' && p.busy) return '在隧道里，等它钻出来';
    return null;
  },
  // 手指在 (px, py)。touch：手指粗，鼠要悬在手指上面才看得见
  lift(p, px, py, touch) {
    if (this.noLift(p)) return false;
    const H = (this.hand = { p, px, py, touch, slip: { x: 0, y: 0 }, lv: p.lv, ring: new Vector3(), bob: { x: 0, z: 0, vx: 0, vz: 0 }, w: 0, reach: reachOf(p.pet), item: null, spot: null, drop: null, at: this.time, lead: 0, look: 0, targets: [], held: false, sleepy: p.asleep });
    const slot = p.slot, inside = p.inside; H.from = inside && slot; p.pickUp(p.aloft(H)); this.view.follow = null;
    for (const f of this.items) { B.setFromObject(f.group); f.tall = B.max.y - this.yOf(f.lv); }
    H.targets = this.items.map((f) => ({ f, act: this.actOf(p, f) })).filter((t) => t.act).map((t) => ({ ...t, word: WORDS[t.act] || '去看看' }));
    for (const t of H.targets) this.kindle(t.f);
    H.sling = new Sling(p.pet); H.sling.group.visible = false; this.scene.add(H.sling.group); this.slings = [...(this.slings || []), H.sling];
    for (const q of this.pets) if (q !== p && !q.asleep && q.lv === p.lv && hypot(q.c.x - p.c.x, q.c.z - p.c.z) < 5) q.hear(p.c.x, p.c.z, 1.2, random() * 0.4, 2);
    return true;
  },
  moveHand(px, py) { const H = this.hand; if (!H || H.drop) return; const d = hypot(px - H.px, py - H.py); H.px = px; H.py = py; H.travel = (H.travel || 0) + d; const q = exp(-d / 80), y = H.touch ? -H.lead : 0; H.slip.x *= q; H.slip.y = y + (H.slip.y - y) * q; },
  // 松手。cancel：只是放下，不去用家具
  dropHand(cancel = false) { const H = this.hand; if (!H || H.drop) return null; H.drop = cancel ? 'cancel' : 'here'; const t = !cancel && H.item && H.targets.find((q) => q.f === H.item); return t || null; },
  // 马上收手：要布置了、换画面了。鼠还在半空就直接抱到空地上
  letGo() { const H = this.hand; if (!H) return; const { p } = H; p.evict(H.lv); this.hand = null; },
  // 这只能拿这件家具做什么
  actOf(p, f) {
    if (f.gone || (f.lv || 0) >= this.lvs || this.closed?.(f.lv || 0)) return null;
    const s = f.spots.find((q) => WORDS[q.act] && typeof p[q.act] === 'function' && this.usable(f, q)) || f.spots.find((q) => typeof p[q.act] === 'function' && this.usable(f, q)); return s?.act || null;
  },

  // —— 手在哪儿，鼠就悬在哪儿 ——
  // 屏幕上的一点只定得了一条线，还差一个远近：对着家具就跟家具一样远，对着空地就悬在那块地上面；要撞上什么，就顺着这条线往外面挪
  aloftAt(H, dt) {
    const { p } = H, k = p.k, cam = this.camera.position, u = this.unit;
    H.lead = H.touch ? min(150, (H.reach * innerHeight) / (2 * Math.tan((this.camera.fov * PI) / 360) * max(8, H.t || 30)) + 30) : 0;
    if ((H.travel || 0) > 14) { const q = exp(-dt * 5), y = H.touch ? -H.lead : 0; H.slip.x *= q; H.slip.y = y + (H.slip.y - y) * q; }
    const dx = H.px + H.slip.x - H.sx, dy = H.py + H.slip.y - H.sy, e = min(1 - exp(-dt * 17), (2200 * dt) / (hypot(dx, dy) || 1)); H.sx += dx * e; H.sy += dy * e; // 手甩得再快，它也只是快快地跟过去，不会一下子闪到那儿
    if ((H.look -= dt) < 0) { H.look = 0.07; this.overWhat(H); }
    const dir = V.copy(this.aim(H.sx, H.sy).ray.direction), along = (x, y, z) => (x - cam.x) * dir.x + (y - cam.y) * dir.y + (z - cam.z) * dir.z; let t, best = 1e9, lv = H.lv;
    if (H.item) { const f = H.item, b = this.yOf(f.lv); lv = f.lv || 0; t = along(f.x, b + min(f.tall, 1.4) * 0.6 + H.reach * 0.5, f.z); }
    else for (let l = this.lvs - 1; l >= 0; l--) {
      if (this.onlyFloor(l)) continue; const [a, b, c, d] = this.span(l), y = this.yOf(l) + HOVER * u + H.reach, q = dir.y < -0.02 ? (y - cam.y) / dir.y : 200, x = clamp(cam.x + dir.x * q, a + 0.55 * k, b - 0.55 * k), under = this.plan.floors[l].under, z = clamp(cam.z + dir.z * q, (under && x > under[0] ? under[1] : c) + 0.55 * k, d - 0.55 * k), s = along(x, y, z); // under：压在车底下的那片地不算
      const off = hypot(cam.x + dir.x * s - x, cam.y + dir.y * s - y, cam.z + dir.z * s - z) + (l === H.lv ? 0 : 0.25); if (off < best) { best = off; t = s; lv = l; H.want = { x, z }; }
    }
    H.lv = lv;
    const at = (s, o) => { const [a, b, c] = this.span(0); o.x = clamp(cam.x + dir.x * s, a + 0.45 * k, b - 0.45 * k); o.z = max(cam.z + dir.z * s, c + 0.5 * k); o.y = cam.y + dir.y * s; const low = this.under(o.x, o.z, o.y - H.reach + 0.4) + (H.item ? 0.5 : 0.8) * u + H.reach; o.y = max(o.y, low); return o; };
    // 先按胖一圈算，提前让；真要碰上了，一步都不能少
    const R = H.ring, clear = (s, m) => { const hit = (q) => this.bump(p, at(q, R), H.reach, m) || this.hid({ origin: cam, direction: dir }, q, lv); /* 楼板挡在前面就看不见它了，也往外让 */ if (!hit(s)) return s; for (let n = 0; n < 45 && hit((s -= 0.22)); n++); let a = s, b = s + 0.22; for (let n = 0; n < 4; n++) { const q = (a + b) / 2; if (hit(q)) b = q; else a = q; } return a; };
    H.t += (clear(t, 0.5) - H.t) * (1 - exp(-dt * 7)); const gap = H.t - clear(H.t, 0.02); H.t -= gap > 0.3 ? gap * (1 - exp(-dt * 60)) : gap; const jump = (H.t0 ?? H.t) - H.t; H.t0 = H.t; at(H.t, R); if (jump > 0.06) { H.bob.x -= dir.x * jump; H.bob.z -= dir.z * jump; } // 顺着视线让开的那一下，屏幕上看不出来，别把它晃着
  },
  // 只看着一层的时候，就只在那层里放
  onlyFloor(l) { const v = this.view; return this.lvs > 1 && v.mode === 'floor' && v.lv !== l; },
  // 指着哪件家具：鼠压着的先算，再算指头底下的
  overWhat(H) {
    const j = H.p.rig.joint[2], ok = (f) => f && H.targets.some((t) => t.f === f) && !this.onlyFloor(f.lv || 0), pts = [this.screen(j), [H.px, H.py]]; let hit = null;
    for (const [x, y] of pts) { const f = this.itemAt(x, y); if (f === H.item && ok(f)) { hit = f; break; } if (!hit && ok(f)) hit = f; }
    H.item = (H.travel || 0) > 14 ? hit : null; // 还没挪手，就只是托着看看
  },
  // (x, z) 这儿，y 往下数第一层地面有多高；栏杆也算
  under(x, z, y) {
    if (this.lvs < 2) return 0; let h = 0; const { LV, floors: F } = this.plan;
    for (let l = 1; l < this.lvs; l++) { const L = LV[l]; if (L.y > y || x < L.rect[0] - 0.1 || x > L.rect[1] + 0.1) continue; const d = Array.isArray(F[l].area) ? L.front - z : depthIn(F[l].area, x, z); if (abs(d) < 0.14) h = L.y + 0.87; else if (d > 0) h = this.yOf(l); } return h;
  },
  // 悬在这儿会不会碰到什么。m：多留多少
  bump(p, R, reach, m) {
    const k = p.k, y0 = R.y - reach, r = 0.4 * k + m, hx = sin(p.h) * 0.55 * k, hz = cos(p.h) * 0.55 * k, lo = y0 - 0.06 - m * 0.3, hi = y0 + 0.8 * k + m * 0.3;
    const box = (x, z, a, w, d, b, t, top = hi) => { if (t < lo || b > top) return false; const c = cos(a), n = sin(a); for (const s of top > hi ? [0] : [-1, 0, 1]) { const dx = R.x + hx * s - x, dz = R.z + hz * s - z, q = top > hi ? 0.14 * k + m * 0.3 : r; if (hypot(max(0, abs(dx * c - dz * n) - w), max(0, abs(dx * n + dz * c) - d)) < q) return true; } return false; };
    for (const f of this.items) { const b = this.yOf(f.lv), t = b + (f.tall ??= 1.5); if (t < lo || b > R.y + 0.2) continue; for (const [x, z, w, d, a = 0] of f.def.solids) { const q = toWorld(f, this.unit, x, z); if (box(q.x, q.z, f.a + a, w * this.unit, d * this.unit, b, t)) return true; } }
    if (this.lvs < 2) return false;
    const P = this.plan, top = P.up(this.lvs) - 1, { LV } = P;
    for (let l = 1; l <= top; l++) {
      const L = LV[l], x0 = L.rect[0] - 0.16, x1 = L.rect[1] + 0.16, z1 = L.front + 0.14, BACK = L.rect[2], { area } = P.floors[l]; // 楼板连着前沿的栏杆
      if (!Array.isArray(area)) { // 边是弯的：身子前中后三处，离板子的边有多远
        const slab = L.y - 0.24 < hi && L.y + 0.04 > lo, rail = L.y < hi && L.y + 0.84 > lo; if (slab || rail) for (const s of [-1, 0, 1]) { const d = depthIn(area, R.x + hx * s, R.z + hz * s); if ((slab && d > -r - 0.16) || (rail && abs(d) < r + 0.1)) return true; } continue;
      }
      if (box((x0 + x1) / 2, (BACK + z1) / 2, 0, (x1 - x0) / 2, (z1 - BACK) / 2, L.y - 0.24, L.y + 0.04, R.y + 0.12)) return true; if (box((x0 + x1) / 2, L.front, 0, (x1 - x0) / 2, 0.1, L.y, L.y + 0.84)) return true;
    }
    for (let l = 0; l <= top; l++) for (const q of P.zonesOf(l, this.lvs)) if (q.solid) { const { y } = LV[l]; if (q.rect) { const [a, b, c, d] = q.rect; if (box((a + b) / 2, (c + d) / 2, 0, (b - a) / 2, (d - c) / 2, y, y + 4)) return true; } else if (q.disc && y < hi && y + 4 > lo && [-1, 0, 1].some((s) => hypot(R.x + hx * s - q.disc[0], R.z + hz * s - q.disc[1]) < q.disc[2] + r)) return true; }
    if (this.lvs > P.base) { const [a, b, c, d] = LV[P.wing].rect, y = LV[P.wing].y, x = min(b, max(a, R.x)), z = min(d, max(c, R.z)); if (hypot(R.x - x, R.z - z) < r && y0 < y + P.ceiling(P.wing, x, z, this.lvs) + 0.3) return true; } // 侧屋有顶，从外头绕，不从玻璃里穿
    if (R.z < LV[top].front + 0.55 + r) for (let l = top; l >= 0; l--) if (R.y > LV[l].y) return R.y + 0.12 + m * 0.3 > LV[l].y + P.ceiling(l, R.x, R.z - r, this.lvs) && R.y < LV[l].y + 9;
    return this.grazes(R, y0, k, sin(p.h), cos(p.h), m);
  },
  // 坡道、柱子、楼梯扶手这些没有写成方块的：从身子正中往前后左右、往木圈那儿看过去，真的有面挡着才算
  grazes(R, y0, k, s, c, m) {
    const S = this.shell(), y = y0 + 0.55 * k, e = 0.25 * m; for (const [f, l, u] of SPOKES) { const a = f * k + sign(f) * e, b = l * k + sign(l) * e; if (cast(S, R.x, y, R.z, s * a + c * b, u * k + sign(u) * e, c * a - s * b)) return true; }
    return !!cast(S, R.x, y, R.z, 0, R.y + 0.1 - y, 0);
  },

  // —— 放哪儿 ——
  fitsAt(p, x, z, h, lv, near = 0) { const nav = this.navs[lv]; return [p.front * 0.95, 0, -p.rump * 0.6].every((o) => nav.clearance(x + sin(h) * o, z + cos(h) * o) > p.r * 0.96 + near) && !this.pets.some((o) => o !== p && o.stands(lv) && o.circles().some((c) => [p.front, 0, -p.rump * 0.6].some((q) => hypot(c.x - x - sin(h) * q, c.z - z - cos(h) * q) < c.r + p.r))); },
  // 空地：离 (x, z) 最近的、整个身子都放得下的一处
  floorSpot(p, x, z, lv, h = p.h) {
    for (let r = 0; r < 4.2; r += 0.28) for (let i = 0, n = r ? 6 + Math.round(r * 5) : 1; i < n; i++) {
      const a = (i / n) * PI * 2 + r, X = x + sin(a) * r, Z = z + cos(a) * r; if (this.inKeep(lv, X, Z, 0.2)) continue;
      for (const d of [0, 0.7, -0.7, 1.5, -1.5]) if (this.fitsAt(p, X, Z, h + d, lv)) return { x: X, z: Z, h: h + d, lv };
    }
    const q = this.freeSpot(p, 0.6, lv) || this.middle(lv); return { ...q, h, lv };
  },
  // 家具门口：正对着门、差一个身位，放下来走两步就进去
  doorSpot(p, f, act, from) {
    const u = this.unit, lv = f.lv || 0, doors = f.spots.filter((s) => s.act === act && this.usable(f, s)).flatMap((s) => [[s.from, s], ...(s.to ? [[s.to, s, 1]] : [])]).map(([q, s, back]) => {
      const w = toWorld(f, u, ...q), way = s.ways?.find((_, i) => !s.taken[i]) || s.ways?.[0], line = way ? way.in : s.rail && (back ? [...s.rail].reverse() : s.rail); let a, ux, uz;
      if (line) { const [m, n] = line.map(([x, , z]) => toWorld(f, u, x, z)); const l = hypot(m.x - n.x, m.z - n.z) || 1; a = m; ux = (m.x - n.x) / l; uz = (m.z - n.z) / l; } else { const l = hypot(w.x - f.x, w.z - f.z) || 1; ux = (w.x - f.x) / l; uz = (w.z - f.z) / l; a = { x: w.x - ux * p.nose * 0.7, z: w.z - uz * p.nose * 0.7 }; }
      return { a, ux, uz, w, d: hypot(w.x - from.x, w.z - from.z) + (s.taken.every(Boolean) ? 5 : 0) };
    }).sort((a, b) => a.d - b.d);
    for (const { a, ux, uz } of doors) { const h = atan2(-ux, -uz); for (const d of [0.12, 0.35, 0.6, 0, 0.9]) for (const s of [0, 0.3, -0.3, 0.7, -0.7, 1.1, -1.1]) { const o = p.nose + d, x = a.x + ux * o - uz * s, z = a.z + uz * o + ux * s, q = h + clamp(s * 0.5, -0.5, 0.5); if (this.fitsAt(p, x, z, q, lv, 0.02)) return { x, z, h: q, lv }; } }
    const w = doors[0]?.w || f; return this.floorSpot(p, w.x, w.z, lv, atan2(f.x - w.x, f.z - w.z));
  },
  spotFor(H) {
    const { p, item: f } = H, t = f && H.drop !== 'cancel' && H.targets.find((q) => q.f === f); if (t && !f.gone) return { ...this.doorSpot(p, f, t.act, H.ring), f, act: t.act };
    const [a, b, c, d] = this.span(H.lv), g = H.item ? H.ring : H.want || H.ring; return this.floorSpot(p, clamp(g.x, a + 0.5, b - 0.5), clamp(g.z, c + 0.5, d - 0.5), H.lv);
  },

  // —— 亮起来的家具、脚下的影子 ——
  kindle(f) {
    if (f.halo) { f.halo.on = true; return; } const m = glowMat(), list = []; f.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.normal && !o.material.transparent && !o.material.alphaTest && o.visible) list.push(o); });
    f.halo = { m, on: true, w: 0, hot: 0, L: list.map((o) => { const g = new Mesh(o.geometry, m); g.renderOrder = 2; g.raycast = () => {}; o.add(g); return g; }) };
  },
  tendHand(dt) {
    const H = this.hand;
    for (const f of this.items) if (f.halo) {
      const h = f.halo, on = !!H && !H.drop && H.targets.some((t) => t.f === f), hot = !!H && H.item === f && H.drop !== 'cancel' && !H.done && H.w > 0.6; h.w += ((on || hot ? 1 : 0) - h.w) * (1 - exp(-dt * 6)); h.hot += ((hot ? 1 : 0) - h.hot) * (1 - exp(-dt * 11));
      h.m.uniforms.k.value = h.w * (0.3 + (this.still ? 0 : 0.09 * sin(this.time * 2.6 + f.x)) + 0.42 * h.hot) * (this.night ? 0.62 : 1); if (!on && !hot && h.w < 0.02) { for (const g of h.L) g.removeFromParent(); h.m.dispose(); f.halo = null; }
    }
    if (H) H.sling.update(H.p.rig, H.ring, H.w, H.p.h);
    if (!this.pool) { if (!H) return; const m = (this.pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: blob(), color: 0x3b1c0c, transparent: true, opacity: 0, depthWrite: false }))); m.rotation.x = -PI / 2; m.renderOrder = 2; this.scene.add(m); }
    const m = this.pool, s = H?.spot, k = H?.p.k || 1; let want = 0;
    if (H && s) {
      if (!H.pooled) { H.pooled = true; m.position.set(s.x, 0, s.z); } const e = 1 - exp(-dt * 16), up = clamp((H.p.c.y - this.yOf(s.lv)) / (HOVER * this.unit), 0, 1.5);
      m.position.x += (s.x - m.position.x) * e; m.position.z += (s.z - m.position.z) * e; m.position.y = this.yOf(s.lv) + 0.05; const h = H.p.h, w = (1.15 + 0.35 * up) * k; m.rotation.z = h; m.scale.set(w * 0.95, w * 1.55, 1); want = H.done ? 0 : (0.62 - 0.2 * up) * min(1, H.w * 1.4);
    }
    m.material.opacity += (want - m.material.opacity) * (1 - exp(-dt * 12)); m.visible = m.material.opacity > 0.01;
    // 用完的布兜抽走
    for (const g of this.slings || []) if (g.gone) { g.dispose(); this.slings = this.slings.filter((q) => q !== g); }
  },
  // 给界面用：每件亮着的家具在屏幕哪儿、写什么字、是不是正指着
  handSigns() { const H = this.hand; if (!H || H.drop || !H.held) return []; return H.targets.filter((t) => t.f.group.visible && !this.onlyFloor(t.f.lv || 0)).map((t) => { const { f } = t, [x, y] = this.screen(V.set(f.x, this.yOf(f.lv) + min(f.tall, 2.2) + 0.12, f.z)); return { x, y, key: this.items.indexOf(f), word: t.word, hot: H.item === f, full: this.fullUp(H.p, t) }; }); },
  fullUp(p, { f, act }) { const L = f.spots.filter((s) => s.act === act && this.usable(f, s)); return !!L.length && L.every((s) => (s.seats || [0]).every((_, i) => s.taken[i] && s.taken[i] !== p)); },
};

const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
export const handled = {
  // 手里的事一下子放下，换成被托着。和 evict 一样收拾干净，只是身子留在原地
  pickUp(gen) {
    if (this.mode === 'wheel' && this.speed > 0.1) this.home.coast(this.wheeling.spin, this.speed / this.cup.R); // 跑着就被托走了，轮子自己再转一会儿
    this.unfond(); this.busy = false; this.queue = null; this.script.return(); this.halt(); this.release(); this.inside = null; this.shed = this.graze = null; this.wheeling = this.cup = null; this.link = this.wake = this.bound = this.lean = this.gaze = this.earsTo = null; this.denned = false; this.held = this.errand = null; this.tidy(); this.action.air = 0;
    this.script = gen; this.doing = 'held'; this.status = '被你托起来了'; this.lived = 0; this.busy = true;
  },
  // 有多自在：0 认生，1 放心
  get ease() { return clamp((this.bond - 0.5) / 3, 0, 1); },
  *aloft(H) {
    const { home, rig, action: a, k } = this, u = home.unit, calm = this.ease, sleepy = H.sleepy, R = H.ring, b = H.bob, L = H.reach - 0.4 * k; let landed = false, burst = range(1, 2.4), kick = 0, t0 = 0;
    R.set(this.c.x, this.c.y + H.reach, this.c.z); b.x = R.x; b.z = R.z; this.bendTo = 0;
    const hang = (a.hang = { w: 0, kick: 0, sway: { x: 0, z: 0 }, leg: (...q) => this.dangle(...q) }); a.floor = 0;
    // 身子挂在木圈底下：圈一动，身子慢半拍跟上，再晃两下停住
    const swing = (dt, hold = 1) => {
      const q = H.last ||= { x: R.x, z: R.z, vx: 0, vz: 0 }, w = min(1, dt * 14), v = hypot(R.x - q.x, R.z - q.z) / dt, g = v > 12 ? 12 / v : 1; q.vx += (((R.x - q.x) / dt) * g - q.vx) * w; q.vz += (((R.z - q.z) / dt) * g - q.vz) * w; q.x = R.x; q.z = R.z;
      for (let n = max(1, Math.ceil(dt / 0.012)), d = dt / n, i = 0; i < n; i++) { b.vx += (-95 * (b.x - R.x) - 7 * (b.vx - 0.62 * q.vx)) * d; b.vz += (-95 * (b.z - R.z) - 7 * (b.vz - 0.62 * q.vz)) * d; b.x += b.vx * d; b.z += b.vz * d; }
      const m = 0.42 * L, l = hypot(b.x - R.x, b.z - R.z); if (l > m) { b.x = R.x + ((b.x - R.x) * m) / l; b.z = R.z + ((b.z - R.z) * m) / l; }
      const ox = (b.x - R.x) * hold, oz = (b.z - R.z) * hold, s = sin(this.h), c = cos(this.h), f = (ox * s + oz * c) / L, r = (ox * c - oz * s) / L;
      this.c.set(R.x + ox, R.y - H.reach + (L - Math.sqrt(max(0.01, L * L - ox * ox - oz * oz))), R.z + oz); this.pitch = this.pitchTo = clamp(f, -0.45, 0.45); a.bank = clamp(r, -0.45, 0.45); hang.sway.x = -clamp(b.vx, -4, 4) * 0.035; hang.sway.z = -clamp(b.vz, -4, 4) * 0.035;
    };
    const turnTo = (h, dt, q = 3) => { const d = wrap(h - this.h); this.h += clamp(d * q, -2.6, 2.6) * dt; };
    const mood = (dt) => {
      t0 += dt; burst -= dt; const need = max(1 - calm, t0 > 25 ? 0.5 : 0);
      if (burst < 0 && !sleepy) { burst = kick > 0 ? 9 : range(2.2, 4.5) / (0.4 + need); kick = range(0.7, 1.2); if (need > 0.6 && random() < 0.35) this.say('squeak', 0.22); }
      if (kick > 0) kick -= dt; const q = kick > 0 ? (0.22 + 0.78 * need) * min(1, kick * 5) : 0; hang.kick += (q - hang.kick) * min(1, dt * 9); this.bendTo = 0.34 * hang.kick * sin(t0 * 8.5); this.unbend = 8;
      a.sniff = kick > 0 ? 1 : 0.5; a.fold = 0.42 * need * (kick > 0 ? 1 : 0.5); rig.lookYaw += (0.02 * need + 0.006) * sin(t0 * 2.3) * dt * 60 * 0.4;
      this.shutTo = sleepy ? 0.86 : calm > 0.6 && !H.item ? 0.3 + 0.25 * smooth(1.5, 4, t0) * (0.6 + 0.4 * sin(t0 * 0.7)) : 0; if (calm > 0.6 && !sleepy && t0 > 3 && t0 % 5.5 < 1) { a.boggle = true; this.shutTo = 0.1; }
      this.lookAt = H.item ? { x: H.item.x, y: home.yOf(H.item.lv) + 0.5, z: H.item.z } : kick > 0 ? null : t0 % 7 < 3.2 ? home.eye() : null;
      this.status = H.item ? (sleepy ? '迷迷糊糊地被你托着' : '伸着鼻子闻那边') : sleepy ? '还没睡醒，就被你托着了' : need > 0.6 ? '有点认生，在布兜里扭来扭去' : calm > 0.6 ? '趴在布兜里，脚丫都垂下来了' : '被你托着，四处张望';
    };
    try {
      rig.setPose(calm < 0.34 && !sleepy ? 'heldShy' : 'held', 7); this.say('rustle', 0.35); this.twitch = 0.4;
      // 布先从肚子底下抽过去兜好，再往上提；脚能多踩一会儿就多踩一会儿
      const from = H.from, wheel = from?.s.wheel && toWorld(from.f, u, ...from.s.from), y = this.c.y, x = this.c.x, z = this.c.z, base = home.under(x, z, y + 0.3), y1 = max(base + HOVER * u, from ? home.yOf(from.f.lv) + (wheel ? 0 : min(from.f.tall, 1.75 * u)) + 0.14 : 0), T = 0.5 + 0.16 * max(0, y1 - y - 1);
      for (let t = 0; t < T + 0.12;) {
        const dt = yield; t += dt; H.w = min(1, t / 0.24); const e = ease(clamp((t - 0.1) / T, 0, 1)), g = wheel ? ease(clamp((t - 0.05) / (T * 0.6), 0, 1)) : 0, q = wheel ? ease(clamp((t - T * 0.45) / (T * 0.6), 0, 1)) : e;
        R.set(x + (wheel ? wheel.x - x : 0) * g, y + H.reach + (wheel ? 0.12 * g : 0) + (y1 - y) * q + 0.06 * k * sin(q * PI), z + (wheel ? wheel.z - z : 0) * g); swing(dt); hang.w = smooth(0.1, 0.45, (this.c.y - y) / k); a.air = smooth(0.09, 0.3, (this.c.y - y) / k); a.floor = a.air < 1 ? y - this.c.y : 0;
      }
      a.floor = 0; a.air = 1; hang.w = 1; H.w = 1; H.held = true; const [sx, sy] = home.screen(R); H.sx = sx; H.sy = sy; H.slip.x = sx - H.px; H.slip.y = sy - H.py; const cam = home.camera.position; H.t = R.distanceTo(cam);
      // 跟着手走
      while (!H.drop) {
        const dt = yield; home.aloftAt(H, dt); if (this.lv !== H.lv) this.lv = H.lv;
        mood(dt); if (kick > 0.05 && !home.still) { b.vx += cos(this.h) * sin(t0 * 17) * hang.kick * 9 * dt; b.vz -= sin(this.h) * sin(t0 * 17) * hang.kick * 9 * dt; }
        const near = !home.flat && hypot(b.x - R.x, b.z - R.z) > 0.04 && home.grazes(V.set(b.x, R.y, b.z), R.y - H.reach, k, sin(this.h), cos(this.h), 0.2); H.tight = (H.tight || 0) + ((near ? 1 : 0) - (H.tight || 0)) * (1 - exp(-dt * (near ? 22 : 4))); swing(dt, 1 - 0.85 * H.tight); /* 旁边就是坡道、柱子，晃得小一点，别荡进去 */ const az = home.cam?.az ?? 0, g = [az + 0.85, az - 0.85].sort((p, q) => abs(wrap(p - this.h)) - abs(wrap(q - this.h)))[0]; turnTo(g + 0.09 * sin(t0 * 0.8), dt, 2.4); H.spot = home.spotFor(H);
      }
      // 放下：直着飘到落脚的地方上头。底下有家具、有栏杆就提前抬高，过了再放；太高抬不过去的（跑轮），绕着走
      const s = (H.spot = home.spotFor(H)); H.lv = this.lv = s.lv; const Y = this.y0, h1 = s.h, yh = R.y - H.reach, over = Y + HOVER * u, rx = R.x, ry = R.y, rz = R.z; kick = 0; hang.kick = 0; this.lookAt = null; this.shutTo = sleepy ? 0.7 : undefined; a.fold = 0; this.bendTo = 0;
      const plan = (P) => {
        const N = [0]; for (let i = 1; i < P.length; i++) N.push(N[i - 1] + hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); const len = N[N.length - 1], n = Math.ceil(len / 0.2), need = []; let stuck = 0;
        const put = (q) => { let i = 1; while (i < P.length - 1 && N[i] < q) i++; const e = clamp((q - N[i - 1]) / (N[i] - N[i - 1] || 1), 0, 1); R.x = P[i - 1].x + (P[i].x - P[i - 1].x) * e; R.z = P[i - 1].z + (P[i].z - P[i - 1].z) * e; };
        for (let i = 0; i <= n; i++) { put((len * i) / max(1, n)); let y = over; while (y < over + 1.4 && home.bump(this, V.set(R.x, H.reach + y, R.z), H.reach, 0.03)) y += 0.1; if (y >= over + 1.4) { stuck++; y = Y + max(HOVER * u, 0.96); } need.push(y); } R.set(rx, ry, rz); return { len, n, need, put, stuck, entry: N[1] || 0.01 };
      };
      let way = plan([{ x: rx, z: rz }, { x: s.x, z: s.z }]);
      if (way.stuck) { const [x0, x1, z0, z1] = home.span(s.lv), p = this.nav.path({ x: clamp(rx, x0 + 0.5, x1 - 0.5), z: clamp(rz, z0 + 0.5, z1 - 0.5) }, s, this.r + 0.04); if (p) { const q = plan([{ x: rx, z: rz }, ...p.filter((o, i) => i || hypot(o.x - rx, o.z - rz) > 0.1), { x: s.x, z: s.z }]); if (q.stuck < way.stuck) way = q; } }
      const { len, n, need, put, entry } = way, T1 = clamp(len / 4, 0.12, 1.8);
      const wide = need.map((_, i) => max(...need.slice(max(0, i - 5), i + 6))), high = wide.map((_, i) => { const w = wide.slice(max(0, i - 3), i + 4); return w.reduce((p, q) => p + q, 0) / w.length; }), tall = (q) => { const i = (q / (len || 1)) * n, j = min(n, Math.floor(i)), k = min(n, j + 1); return high[j] + (high[k] - high[j]) * (i - j); };
      const up = high[0] - yh, first = home.lvs > 1 && abs(up) > 0.2 && len > 0.05; H.spot = s; if (first) for (let t = 0, T = 0.16 + 0.1 * abs(up); t < T;) { const dt = yield; t += dt; R.y = ry + up * ease(min(1, t / T)); swing(dt); } // 几层楼：先在外头对准这层的高低，再往里送，不从楼板中间穿
      for (let t = 0; t < T1 && len > 0.05;) { const dt = yield; t += dt; const q = len * ease(min(1, t / T1)); put(q); R.y = H.reach + (first ? tall(q) : max(yh + (tall(q) - yh) * ease(clamp(q / max(0.3, min(entry, len)), 0, 1)), min(yh, tall(q)))); swing(dt); turnTo(h1, dt, 5); }
      put(len); const y2 = R.y - H.reach, drop = 0.11 * k, T2 = 0.24 + 0.2 * (y2 - Y);
      for (let t = 0; t < T2 || (abs(wrap(h1 - this.h)) > 0.12 && t < 1.4);) { const dt = yield; t += dt; R.y = H.reach + y2 + (Y + drop - y2) * ease(min(1, t / T2)); swing(dt, 1 - 0.75 * min(1, t / T2)); turnTo(h1, dt, 7); }
      // 脚先碰到地，身子再沉一下
      this.say('rustle', 0.3); landed = true; rig.setPose('stand', 10); const cx = this.c.x, cz = this.c.z, yd = this.c.y, p0 = this.pitch, r0 = a.bank;
      for (let t = 0; t < 0.4;) { const dt = yield; t += dt; const e = ease(min(1, t / 0.2)); this.c.set(cx, yd + (Y - yd) * e, cz); this.pitch = this.pitchTo = p0 * (1 - e); a.bank = r0 * (1 - e); a.floor = Y - this.c.y; a.air = 1 - smooth(0, 0.11, t); hang.w = 1 - e; rig.load = sin(clamp((t - 0.12) / 0.26, 0, 1) * PI) * 0.9; H.w = 1 - smooth(0.1, 0.4, t); R.y += dt * 1.1; }
      this.c.set(cx, Y, cz); H.done = true;
    } finally {
      a.hang = null; a.bank = a.floor = a.air = 0; this.pitch = this.pitchTo = 0; rig.load = 0; this.unbend = 0; this.shutTo = undefined; this.lookAt = null; this.busy = false; H.sling.gone = true; H.sling.group.visible = false; if (home.hand === H) home.hand = null; if (!landed) this.c.y = this.y0;
    }
    this.climbAt = home.time + range(40, 80); 
    const s = H.spot; if (s.act && !s.f.gone) yield* this.sent(s.f, s.act, H); else yield* this.putDown(H);
  },
  // 放在空地上：抖抖毛，看你一眼，接着做自己的事
  *putDown(H) {
    this.doing = 'home'; this.status = '抖了抖毛'; if (H.sleepy) { this.rig.setPose('crouch', 4); this.shutTo = 0.5; yield* this.wait(0.8); this.shutTo = undefined; return yield* this.stretch(); }
    yield* this.wait(0.18); yield* this.shakeOff(0.75); this.tell('carry', {}); this.rig.setPose('sniff', 5); this.action.sniff = 1; if (this.bond >= 2) { this.status = '回头看你'; this.lookAt = this.home.eye(); } else this.status = '闻闻这是哪儿'; yield* this.wait(range(0.9, 1.6)); this.lookAt = null; this.action.sniff = undefined; this.rig.setPose('stand', 6); yield* this.wait(0.25); this.soon(this.nature.react.put); // 放下以后头一件事，各有各的
  },
  // 送到家具跟前：从门口自己进去。只认这一件
  *sent(f, act, H) {
    const { home } = this; this.only = f; this.held = this; this.doing = act; this.status = '闻了闻，准备过去';
    try {
      home.gawk(this, f); this.rig.setPose('sniff', 7); this.action.sniff = 1; yield* this.wait(H.sleepy ? 0.15 : 0.45); this.action.sniff = undefined; this.rig.setPose('stand', 7);
      this.errand = { f, act, H, till: home.time + 14 }; const ok = yield* this.waitTurn(f, act); this.errand = null; if (!ok) return; this.tell('carry', { item: f.key });
      const n = this.need, L = this.pet.likes;
      if (act === 'sleep') return yield* this.tuckIn(f, H.sleepy);
      if (act === 'eat' && n.food > 0.82 && home.care.food > 0.04) return yield* this.onlySniff(act, '肚子还饱着，闻了闻就走开了');
      if (act === 'drink' && n.water > 0.86 && home.care.water > 0.04) return yield* this.onlySniff(act, '不渴，碰了碰壶嘴');
      if (act === 'wheel') { const love = L.wheel || 0.5; this.stint = love < 0.25 ? 3.4 : n.energy < 0.2 ? 5 : love >= 1.5 ? range(26, 36) : love < 0.55 ? range(7, 11) : range(12, 20); }
      yield* this[act](); if (act === 'wheel' && this.stint < 4) { this.status = '走了几步，不想跑了'; this.rig.setPose('crouch', 4); yield* this.wait(1.6); }
    } finally { this.only = null; this.stint = 0; if (this.held === this) this.held = null; }
  },
  // 里头满了：在旁边等一会儿，轮到了就进去；等太久就算了
  *waitTurn(f, act) {
    const free = () => this.spots(act).length; if (free()) return true; const who = f.spots.flatMap((s) => s.taken).find((o) => o && o !== this); if (!who) return false;
    this.status = `等${who.pet.name}让出来`; yield* this.faceTo(f); let fuss = 0;
    for (let t = 0; t < 16 && !f.gone;) { if (free()) { this.lookAt = null; this.status = '轮到它了'; return true; } this.lookAt = who.rig.joint[4]; if ((fuss -= yield) < 0) { fuss = range(2, 3.5); this.rig.setPose(random() < 0.35 ? 'groom' : random() < 0.5 ? 'crouch' : 'sniff', 5); } t += this.dt; }
    this.lookAt = null; this.status = '等不及，先去别处转转'; this.rig.setPose('stand', 6); yield* this.wait(0.6); return false;
  },
  // 困了就真睡；不困，躺下转一圈又坐起来
  *tuckIn(f, sleepy) {
    const s = this.find('sleep').sort((a, b) => this.cosy(b) - this.cosy(a))[0], pal = f.spots.flatMap((q) => q.taken).find((o) => o && o !== this); if (!s) return;
    this.status = pal ? `挤到${pal.pet.name}旁边去` : f.group.userData.lid ? '钻进去躺躺' : '爬上去躺躺'; if (!(yield* this.enter(s))) return;
    if (sleepy || this.need.energy < 0.68 || (this.home.night && this.need.energy < 0.8 && !this.pet.hamster)) { if (sleepy) this.need.energy = min(this.need.energy, 0.6); return yield* this.nap(range(24, 50)); }
    this.status = '躺下试了试'; this.rig.setPose('curl', 2.4); this.shutTo = 0.35; yield* this.wait(range(2.4, 3.4)); this.status = '不困，又坐起来了'; this.shutTo = 0; this.rig.setPose('crouch', 3.4); yield* this.wait(0.7); this.rig.setPose('sniff', 4); this.lookAt = this.home.eye(); yield* this.wait(1.3); this.lookAt = null; this.shutTo = undefined; this.need.fun = min(1, this.need.fun + 0.15);
  },
  // 不饿不渴：凑过去闻一闻就算了
  *onlySniff(act, say) {
    const s = this.find(act)[0]; if (!s) return; this.status = '凑过去闻闻'; if (!(yield* this.enter(s, 1.3))) return; this.action.sniff = 1; this.rig.setPose(act === 'eat' ? 'bowl' : 'drink', 5); this.reach(s, act === 'eat' ? 0.05 : 0); yield* this.wait(1.7); this.action.sniff = undefined; this.status = say; yield* this.sitBack(); this.rig.setPose('groom', 5); yield* this.wait(range(1.6, 2.6)); this.rig.setPose('stand', 6); yield* this.wait(0.3);
  },
  // 看热闹：走近几步，伸着鼻子看它在干什么
  *comeSee(p, f) {
    const { home } = this, a0 = atan2(this.c.x - f.x, this.c.z - f.z), size = max(...f.def.size) * home.unit * 0.5; let q = null; for (const r of [0.9, 1.4, 2]) for (const d of [0, 0.5, -0.5, 1, -1]) { if (q) break; const x = f.x + sin(a0 + d) * (size + r), z = f.z + cos(a0 + d) * (size + r); if (this.nav.clearance(x, z) > this.r + 0.08 && home.clearOf(this, x, z) && !home.approaches.some((o) => o.lv === this.lv && hypot(o.x - x, o.z - z) < 0.9)) q = { x, z }; }
    this.status = `去看${p.pet.name}在干什么`; if (q && !(yield* this.goTo(q.x, q.z, { speed: 1.7, tries: 2 }))) return; yield* this.faceTo(f); this.status = `伸着脖子看${p.pet.name}`; this.lookAt = p.rig.joint[4]; this.rig.setPose(random() < 0.45 ? 'rear' : 'sniff', 5); this.action.sniff = 1; yield* this.wait(range(2, 3.4)); this.lookAt = null; this.action.sniff = undefined; this.rig.setPose('stand', 6); yield* this.wait(0.3);
  },
  // 悬空的四条腿：顺着往下垂，跟着晃；扭的时候轮着蹬
  dangle(out, foot, hip, leg, len, front) {
    const h = this.action.hang, T = this.rig.time, q = T * 11 + [0, PI, PI * 0.9, PI * 1.9][leg], k = this.k, j = h.kick, idle = 0.03 * sin(T * 1.3 + leg * 1.7), l = len * (front ? 0.86 : 0.9) * (1 - 0.2 * j * (0.5 + 0.5 * sin(q))), fx = sin(this.h), fz = cos(this.h), s = (front ? 0.07 : 0.03) * k + (idle + 0.13 * j * cos(q)) * k;
    out.set(hip.x + fx * s + h.sway.x * k, hip.y - l, hip.z + fz * s + h.sway.z * k); foot.set(fx * 0.75, -0.66, fz * 0.75); return out;
  },
};
hands.gawk = function (p, f) { if (this.data.solo) return; const far = (o) => hypot(o.c.x - f.x, o.c.z - f.z), L = this.pets.filter((o) => o !== p && o.lv === p.lv && !o.asleep).sort((a, b) => far(a) - far(b)); for (const o of L.slice(0, 4)) if (far(o) < 6) o.hear(f.x, f.z, 0.5, 0.3 + random() * 0.6, 2.2); const n = random() < 0.35 ? 2 : 1; L.filter((o) => this.idler(o) && far(o) < 7).slice(0, n).forEach((o, i) => this.later.push([this.time + 1 + i * 0.9 + random(), () => { if (this.idler(o) && !this.editing) o.interrupt(o.comeSee(p, f), 'attend'); }])); };
