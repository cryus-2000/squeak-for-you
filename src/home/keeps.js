// 墙上的小木架：一罐瓜子、一张脚印卡、十八格小收藏。攒了多少、送过什么、下一位还差几步，都在这儿看得见。
// 架子钉在够不着的高处：一层挂左墙，几层挂二楼后墙。三层的时候坡道上头那块墙是斜的，换一只阶梯样的：罐子大一倍，整栋看过去也认得出攒了多少。哪面墙前有高家具就让开。局部坐标：贴墙是 z 0，朝屋里是 +z，底边是 y 0
import { Box3, CanvasTexture, Color, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, fuse, materials } from './furniture.js';
import { trinket } from './trinkets.js';
import { BACK, LV } from './levels.js'; // 木屋的
import { GIFTS } from '../sim/goods.js';

const { sin, cos, min, max, abs, exp, PI, floor, round, random, hypot } = Math;
const W = 4.02, H = 0.76, D = 0.4, T = 0.05, JAR = 0.72, CARD = 0.76, CELL = (W - JAR - CARD - T) / 9, FULL = 170, FLY = 14;
const X0 = -W / 2, XC = X0 + JAR, XG = XC + CARD, O = new Object3D(), C = new Color(), HIDE = new Matrix4().makeScale(0, 0, 0);
// 一颗就是一颗，一百来颗以后慢慢挤满，再多也还会再高一点点
const heap = (n) => (n <= 110 ? n : round(110 + 60 * (1 - exp(-(n - 110) / 170))));
const dice = (n) => { const q = sin(n * 91.7) * 9341.13; return q - floor(q); };
let kit, last = null; // last：上回罐子里的数。凑近摸完回来、换个家，多出来的才蹦进去
function supplies() {
  if (kit) return kit; const M = materials(), g = new SphereGeometry(1, 12, 8), c = [], p = g.attributes.position;
  // 攒的瓜子：焦糖色，和特写里、数字旁边那颗一个样。黑白条的生葵花籽在桌上的储物架，那是撒着玩的
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = z > 0 ? 1 - 0.55 * z * z : 1; C.set(sin(Math.atan2(y, x) * 5 + 0.4) > 0.55 ? 0xffe0a6 : 0xb06a30); c.push(C.r, C.g, C.b); p.setXYZ(i, x * 0.04 * k, y * 0.026 * k, z * 0.07); }
  g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  return (kit = { M, seed: g, husk: new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), solid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: 2 }), glass: new MeshPhysicalMaterial({ color: 0xeaf6f2, roughness: 0.06, transparent: true, opacity: 0.26, depthWrite: false, side: 2 }) });
}
// 把一件小东西的各个零件并成一块，颜色写进点里：十八样只画一次
function flat(root) {
  root.updateMatrixWorld(true); const L = [];
  root.traverse((o) => {
    if (!o.isMesh) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = q.attributes.position.count, a = new Float32Array(n * 3), { r, g, b } = o.material.color; for (let i = 0; i < n; i++) a.set([r, g, b], i * 3);
    q.applyMatrix4(o.matrixWorld); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); q.clearGroups(); q.setAttribute('color', new Float32BufferAttribute(a, 3)); L.push(q); o.geometry.dispose(); o.material.dispose();
  });
  const m = mergeGeometries(L); for (const q of L) q.dispose(); return m;
}
const cell = (i) => [XG + T / 2 + CELL * ((i % 9) + 0.5), i < 9 ? H / 2 + 0.018 : T / 2];
// 阶梯样的：左下角是 0。罐子占左边一整条，小收藏在右上两排，脚印卡在它底下。右边底下空着，给坡道上走的让出头顶
const SW = 3.95, SH = 1.6, SX = 1.2, SY = 0.9, SC = 2.12, SCELL = (SW - SX - T) / 9, cell3 = (i) => [SX + T / 2 + SCELL * ((i % 9) + 0.5), i < 9 ? (SY + SH) / 2 + 0.018 : SY + T / 2];

export class Keeps {
  constructor(home) {
    const { M } = supplies(), g = (this.root = new Group()); this.home = home; home.scene.add(g); g.visible = false;
    // 玻璃罐，口上系一圈绳。敞着口，瓜子直接蹦进去
    this.jar = new Group(); g.add(this.jar);
    const glass = new Mesh(new LatheGeometry([[0, 0.012], [0.23, 0.012], [0.265, 0.05], [0.265, 0.5], [0.22, 0.56], [0.22, 0.6], [0.24, 0.615]].map((q) => new Vector2(...q)), 32), kit.glass); glass.renderOrder = 4; this.jar.add(glass);
    const rope = new Mesh(new TorusGeometry(0.228, 0.014, 6, 32), M.rope); rope.rotation.x = PI / 2; rope.position.y = 0.575; this.jar.add(rope);
    this.seeds = new InstancedMesh(kit.seed, kit.husk, FULL); this.seeds.frustumCulled = false; this.jar.add(this.seeds); this.seeds.count = 0;
    for (let i = 0; i < FULL; i++) { const l = floor(i / 11), k = i % 11, a = k * 2.4 + l * 1.1, r = k > 3 ? 0.195 : 0.045 + 0.033 * k; O.position.set(cos(a) * r, 0.04 + 0.0305 * l + 0.012 * dice(i), sin(a) * r); O.rotation.set((dice(i + 9) - 0.5) * 0.9, a + PI / 2 + (dice(i + 5) - 0.5) * 1.2, dice(i + 3) * 6); O.scale.setScalar(1); O.updateMatrix(); this.seeds.setMatrixAt(i, O.matrix); }
    this.gifts = new Mesh(undefined, kit.solid); this.gifts.visible = false; this.gifts.castShadow = true; g.add(this.gifts); this.key = null;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; this.pen = cv.getContext('2d'); this.map = new CanvasTexture(cv); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8;
    this.card = new Mesh(new PlaneGeometry(CARD - 0.11, H - 0.11), new MeshStandardMaterial({ map: this.map, roughness: 0.95, emissive: 0x3d2f1c, emissiveMap: this.map })); this.card.rotation.x = -0.2; this.card.receiveShadow = true; g.add(this.card);
    this.fly = new InstancedMesh(kit.seed, kit.husk, FLY); this.fly.frustumCulled = false; this.fly.visible = false; this.fly.castShadow = true; home.scene.add(this.fly); this.air = []; // 路上的瓜子
    this.shape(false); this.n = last; if (last !== null) this.seeds.count = heap(last); this.look = this.pop = 0;
  }
  // 木头那一部分，和罐子、卡片摆在哪格
  shape(step) {
    if (this.stepped === step) return; this.stepped = step; const { M } = supplies(), wood = new Group(), g = this.root; if (this.wood) { g.remove(this.wood); this.wood.traverse((o) => o.geometry?.dispose()); } this.wood = wood; g.add(wood);
    if (!step) {
      box(wood, W, H, 0.03, M.pine, 0, H / 2, 0.02); for (const y of [0, H]) box(wood, W + 0.12, T, D + 0.04, M.oak, 0, y, D / 2 + 0.02);
      for (const x of [X0 + T / 2, XC, XG, X0 + W - T / 2]) box(wood, T, H, D, M.oak, x, H / 2, D / 2);
      box(wood, W - JAR - CARD, 0.03, D - 0.02, M.oak, (XG + W / 2) / 2, H / 2, D / 2 - 0.01); for (let i = 1; i < 9; i++) box(wood, 0.022, H, D - 0.02, M.oak, XG + T / 2 + CELL * i, H / 2, D / 2 - 0.01);
      for (const x of [X0 + 0.45, W / 2 - 0.45]) box(wood, 0.07, 0.17, D * 0.75, M.oak, x, -0.1, D * 0.38); // 底下两个托
      this.jar.position.set((X0 + XC) / 2 + T / 4, T / 2, D / 2 + 0.03); this.jar.scale.setScalar(1); this.card.position.set(XC + CARD / 2, H / 2 + 0.005, 0.34); this.card.scale.setScalar(1);
    } else {
      const J = 0.56; box(wood, SX, SH, 0.03, M.pine, SX / 2, SH / 2, 0.02); box(wood, SC - SX, SY, 0.03, M.pine, (SX + SC) / 2, SY / 2, 0.02); box(wood, SW - SX, SH - SY, 0.03, M.pine, (SX + SW) / 2, (SH + SY) / 2, 0.02);
      for (const y of [0, SH]) box(wood, SX + 0.08, T, J, M.oak, SX / 2, y, J / 2); for (const x of [T / 2, SX]) box(wood, T, SH, J, M.oak, x, SH / 2, J / 2); // 罐子那一格，深一点
      box(wood, SW - SX, T, D, M.oak, (SX + SW) / 2, SH, D / 2); box(wood, SW - SX + 0.04, T, D, M.oak, (SX + SW) / 2 + 0.02, SY, D / 2); box(wood, SC - SX, T, D, M.oak, (SX + SC) / 2, 0, D / 2); box(wood, T, SY, D, M.oak, SC, SY / 2, D / 2); box(wood, T, SH - SY, D, M.oak, SW - T / 2, (SH + SY) / 2, D / 2);
      box(wood, SW - SX, 0.03, D - 0.02, M.oak, (SX + SW) / 2, (SH + SY) / 2, D / 2 - 0.01); for (let i = 1; i < 9; i++) box(wood, 0.022, SH - SY, D - 0.02, M.oak, SX + T / 2 + SCELL * i, (SH + SY) / 2, D / 2 - 0.01);
      this.jar.position.set(SX / 2 + T / 4, T / 2, 0.31); this.jar.scale.set(1.95, 2.25, 0.92); this.card.position.set((SX + SC) / 2 + 0.01, SY / 2 + 0.01, 0.3); this.card.scale.setScalar(1.25); // 扁扁的大肚罐，不伸出去太多
    }
    fuse(wood); if (this.key !== null) this.key = undefined; // 小收藏跟着换格子
  }
  // —— 挂哪儿 ——  没有空墙就先收起来
  hang() {
    const h = this.home, u = h.unit, n = h.lvs, TALL = { wheel: 3.7, shelf: 2.8, house: 1.95, hammock: 1.8, millet: 2.1 }, tall = (lv, y) => h.items.filter((f) => (f.lv || 0) === lv && (TALL[f.key] || 0) * u > y).map((f) => [f, h.footprint(f)]);
    const range = (a, b, want) => { const L = []; for (let v = a; v <= b + 1e-6; v += 0.25) L.push(v); return L.sort((p, q) => abs(p - want) - abs(q - want)); }; let p = null;
    if (h.type !== 'wood') { const q = h.anchor('wall'); if (q) p = [q.x, q.y, q.z, q.a, q.k, max(0, h.plan.LV.slice(0, h.plan.base).findLastIndex((l) => l.y <= q.y + 0.6))]; } // 新房子挂哪儿看 anchors，没有墙的就不挂
    else if (n < 2) {
      const [w, d] = h.size, y = h.data.solo ? 1.4 : 1.8, L = tall(0, y);
      for (const s of h.data.solo ? [0.98, 0.82, 0.68] : [1.3, 1]) { // 大的放不下就挂小一号的
        const half = (s * (W + 0.12)) / 2, z = range(half - d / 2 + 0.15 + h.mid, d / 2 - half - 0.15 + h.mid, 0.13 * d + h.mid).find((q) => L.every(([f, a]) => f.x - a.w > 0.75 * u - w / 2 || f.z + a.d < q - half || f.z - a.d > q + half)); if (z !== undefined) { p = [-w / 2, y, z, PI / 2, s, 0]; break; }
        const x = range(half + 0.2 - w / 2, w / 2 - half - 0.2, 0).find((q) => L.every(([f, a]) => f.z - a.d > 0.75 * u - d / 2 + h.mid || f.x + a.w < q - half || f.x - a.w > q + half)); if (x !== undefined) { p = [x, y, 0.05 - d / 2 + h.mid, 0, s, 0]; break; }
      }
    } else if (n > 2) p = [-7.36, LV[1].y + 1.56, BACK, 0, 1, 1, 1]; // 二楼坡道上头、窗台底下，那一块本来就不许摆东西
    else { const L = tall(1, 1.1); for (const s of [1.15, 0.94]) { const e = 2.18 * s, x = range(e - 7.4, 1.9 - e, -4.2).find((q) => L.every(([f, a]) => f.z - a.d > BACK + 0.8 * s || f.x + a.w < q - e || f.x - a.w > q + e)); if (x !== undefined) { p = [x, LV[1].y + (s > 1 ? 1.2 : 1.31), BACK, 0, s, 1]; break; } } } // 大的放得下就挂大的
    const key = p ? p.join() : 'no'; if (key === this.where) return; this.where = key; this.at = p; const g = this.root; g.visible = !!p; if (p) this.shape(!!p[6]); if (p) { g.position.set(p[0], p[1], p[2]); g.rotation.y = p[3]; g.scale.setScalar(p[4]); g.updateMatrixWorld(true); }
  }
  // —— 小收藏 ——
  fill(found) {
    const key = Object.keys(found).join(); if (key === this.key) return; const old = this.key === null || this.key === undefined ? null : this.key.split(','); this.key = key; const L = []; let n = 0; this.fresh = null; // 新来的那件蹦一下，别的都不动
    GIFTS.forEach((q, i) => {
      if (!found[q.key]) return; const m = trinket(q.key), b = new Box3().setFromObject(m), s = b.getSize(new Vector3()), c = b.getCenter(new Vector3()), long = max(s.x, s.z), k = min(0.235 / long, 0.27 / max(s.y, 0.01), 2.6), up = s.y < long * 0.45, [x, y] = (this.stepped ? cell3 : cell)(i); // 扁的靠在格子里斜立着，看得见正面
      const g = new Group(), t = new Group(); t.add(m); m.position.set(-c.x, -b.min.y, -c.z); t.scale.setScalar(k); if (up) t.rotation.x = 0.85; g.add(t); g.position.set(x, y + (up ? (s.z * k * 0.75) / 2 + 0.008 : 0.005), D * 0.68); const o = flat(g), m2 = o.attributes.position.count; if (old && !old.includes(q.key)) { (this.fresh ||= []).push([n, m2]); this.pop = 1; } n += m2; L.push(o);
    });
    this.gifts.geometry.dispose(); this.gifts.visible = L.length > 0; if (L.length) { this.gifts.geometry = mergeGeometries(L); for (const q of L) q.dispose(); } this.hopY = 0; if (this.home.still) this.pop = 0;
  }
  hop(y) { const P = this.gifts.geometry.attributes.position; if (!P || !this.fresh) return; for (const [a, n] of this.fresh) for (let i = a; i < a + n; i++) P.setY(i, P.getY(i) + y - this.hopY); this.hopY = y; P.needsUpdate = true; }
  // —— 脚印卡 ——  一串脚印走到小纸箱跟前；底下三个圈是今天的三件小事
  draw({ next, tasks }) {
    const full = next && !next.ready ? min(8, floor(next.progress * 9)) : 9, key = [full, !!next, !!next?.ready, tasks.map((t) => +t.done + +t.taken).join('')].join('|'); if (key === this.told) return; this.told = key;
    const g = this.pen, ink = '#c4694c', paw = (x, y, a, c, k = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = c; g.beginPath(); g.ellipse(0, 3, 8.5, 7, 0, 0, 7); g.fill(); for (const [i, j] of [[-10, -5], [-3.8, -10.5], [3.8, -10.5], [10, -5]]) { g.beginPath(); g.ellipse(i, j, 3.2, 4.2, i * 0.04, 0, 7); g.fill(); } g.restore(); };
    g.fillStyle = '#fbf1dc'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#dcbf90'; g.lineWidth = 5; g.strokeRect(9, 9, 238, 238); g.setLineDash([7, 7]); g.lineWidth = 2; g.beginPath(); g.moveTo(24, 184); g.lineTo(232, 184); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 9; i++) { const t = i / 8; paw(34 + 136 * t, 138 - 58 * sin(t * 2.5) + (i % 2 ? 15 : -15), 1.1 - 1.2 * t, i < full ? ink : 'rgba(150,110,75,.24)', 1); }
    if (next) { const on = next.ready; g.save(); g.translate(208, 104); g.fillStyle = on ? '#d9a566' : '#e8cfa4'; g.fillRect(-25, -14, 50, 38); g.fillStyle = on ? '#b98048' : '#d8ba8a'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 25, -14); g.lineTo(s * 36, -28); g.lineTo(s * 12, -26); g.lineTo(0, -14); g.fill(); } paw(0, 8, 0, on ? '#8a5a3c' : 'rgba(138,90,60,.35)', 0.95); g.restore(); }
    else { g.fillStyle = ink; g.beginPath(); g.moveTo(208, 122); g.bezierCurveTo(160, 90, 188, 62, 208, 84); g.bezierCurveTo(228, 62, 256, 90, 208, 122); g.fill(); }
    tasks.slice(0, 3).forEach((t, i) => { const x = 68 + i * 60, y = 214; g.lineWidth = 4; g.strokeStyle = t.done ? '#8fa877' : '#d9c29a'; g.fillStyle = t.taken ? '#8fa877' : t.done ? '#dbe5c6' : '#fffaf0'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.stroke(); if (t.done) { g.strokeStyle = t.taken ? '#fffaf0' : '#6f8a58'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 8, y + 1); g.lineTo(x - 2, y + 7); g.lineTo(x + 9, y - 7); g.stroke(); } });
    this.map.needsUpdate = true;
  }
  // —— 瓜子 ——  攒到的从正在被摸的那只身边蹦过来，别处得的从架子前沿跳进去；花掉的从罐口蹦出来
  from(v) { const p = this.home.pets.find((q) => (q.doing === 'stroked' || q.fond) && q.rig.group.visible); return p ? v.copy(p.shown[2]).setY(p.shown[2].y + 0.45 * p.k) : this.jar.localToWorld(v.set(0.1, 0.05, 0.34)); }
  toss(a, b, n, into) { for (let i = 0; i < n && this.air.length < FLY; i++) { const j = (v, k) => v.clone().add(new Vector3((random() - 0.5) * k, 0, (random() - 0.5) * k)); this.air.push({ a: j(a, 0.25), b: j(b, into ? 0.12 : 0.5), t: -i * 0.11, up: 1 + random() * 0.4, r: random() * 6, into }); } }
  level(n, now) {
    if (this.n === null || now) { this.n = n; this.seeds.count = heap(n); return; } if (n === this.n) return;
    const d = n - this.n, a = new Vector3(), b = new Vector3(), mouth = (v) => this.jar.localToWorld(v.set(0, 0.62, 0)); this.n = n;
    if (d > 0) this.toss(this.from(a), mouth(b), min(d, 8), true); else { this.toss(mouth(a), this.jar.localToWorld(b.set(0.05, -0.5, 1.6)), min(-d, 8), false); this.seeds.count = heap(n); }
  }
  step(dt) {
    last = this.n;
    if ((this.look -= dt) < 0) { this.look = 0.4; this.hang(); const k = this.home.getKeeps(); if (this.root.visible) { this.level(k.seeds, !this.home.live); if (!this.home.shows.length || this.key == null) this.fill(k.gifts); this.draw(k); } } // 刚叼来的那件还在地上：等收起来了再上架
    if (this.at?.[5]) { const h = this.home.room.house, l = this.at[5]; this.root.visible = this.home.lvs > l && h.seen(l); this.root.position.y = this.at[1] + h.rise(l); }
    if (this.pop > 0) { this.pop = max(0, this.pop - dt * 2.2); this.hop(0.07 * abs(sin(this.pop * PI * 2)) * this.pop); }
    if (!this.air.length) return; let i = 0; this.fly.visible = this.root.visible; const s = this.at?.[4] || 1;
    for (const q of this.air) {
      q.t += dt / 0.85; if (q.t < 0) { this.fly.setMatrixAt(i++, HIDE); continue; } const t = min(1, q.t), h = 0.35 * q.up + 0.12 * hypot(q.b.x - q.a.x, q.b.z - q.a.z);
      O.position.lerpVectors(q.a, q.b, t); O.position.y += 4 * h * t * (1 - t); O.rotation.set(q.r + t * 9, q.r * 2, t * 7); O.scale.setScalar(s * min(1, t * 9) * (q.into ? 1 : min(1, (1 - t) * 4)) + 1e-4); O.updateMatrix(); this.fly.setMatrixAt(i++, O.matrix);
      if (q.t >= 1) { q.done = true; if (q.into) { this.seeds.count = min(heap(this.n), this.seeds.count + 1); if (this.home.time - (this.rang ?? -9) > 0.5) { this.rang = this.home.time; this.home.sound?.('coin', null, 0.12); } } }
    }
    this.air = this.air.filter((q) => !q.done); this.fly.count = i; this.fly.instanceMatrix.needsUpdate = true; if (!this.air.length) { this.fly.visible = false; this.seeds.count = heap(this.n); }
  }
  // 点到了哪一格：jar、card、gifts
  hit(ray) {
    if (!this.root.visible) return null; if (this.stepped) { const v = ray.clone().applyMatrix4(new Matrix4().copy(this.root.matrixWorld).invert()).intersectBox(new Box3(new Vector3(0, 0, 0), new Vector3(SW, SH, D + 0.05)), new Vector3()); return v && (v.x < SX ? 'jar' : v.y > SY ? 'gifts' : v.x < SC ? 'card' : null); }
    const v = ray.clone().applyMatrix4(new Matrix4().copy(this.root.matrixWorld).invert()).intersectBox(new Box3(new Vector3(-W / 2, 0, 0), new Vector3(W / 2, H, D + 0.05)), new Vector3());
    return v && (v.x < XC ? 'jar' : v.x < XG ? 'card' : 'gifts');
  }
}
