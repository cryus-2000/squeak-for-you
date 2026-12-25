// 桌上的几样真东西，是快一步的门：红本子（日记）、摊开的本子（图鉴）、小盒子（小收藏）、小篮子（照看）。零食和粮在 pantry.js 那只架子上，这儿不再摆。
// 摆不下的就不摆，底下那几格里都有。整摊只画 2 次（东西、纸面），画影子时再加 1 次。
import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, Euler, Float32BufferAttribute, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { portrait } from '../icons.js';
import { PETS } from '../pets.js';
import { outward, scatter } from './looks.js';
import { lensOf } from './pantry.js';
import { deskOf } from './plans/desk.js';
import { laneFree } from './plans/car.js';
import { houseView } from './view.js';

const { PI, sin, cos, min, max, abs, hypot, round } = Math, HAND = "STKaiti,'Kaiti SC',KaiTi,serif";
export const NAMES = { diary: '日记', guidebook: '图鉴', gifts: '小收藏', care: '照看' };
// 点得着的那一块：[半宽, 高, 半深]
const BODY = { diary: [0.62, 0.3, 0.77], guidebook: [0.97, 0.24, 0.69], gifts: [0.74, 1.15, 0.72], care: [0.86, 1.1, 0.66] };

// —— 纸面 ——  四张画在同一张图上：封面、左页、右页、盒盖
const ATLAS = { cover: [0, 0, 420, 512], left: [420, 0, 300, 420], right: [720, 0, 300, 420], lid: [512, 512, 512, 370] };
const stitch = (g, x, y, w, h, c) => { g.strokeStyle = c; g.lineWidth = 5; g.setLineDash([16, 12]); g.strokeRect(x, y, w, h); g.setLineDash([]); };
const paw = (g, x, y, s, c) => { g.fillStyle = c; for (const [a, b, r] of [[0, 0.28, 0.42], [-0.5, -0.25, 0.2], [-0.18, -0.55, 0.21], [0.2, -0.55, 0.21], [0.52, -0.25, 0.2]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s, r * s * (r > 0.3 ? 0.82 : 1.15), 0, 0, 7); g.fill(); } };
const DRAW = {
  cover(g, w, h) { g.fillStyle = '#bd5f45'; g.fillRect(0, 0, w, h); for (let i = 0; i < h; i += 4) { g.fillStyle = `rgba(${i % 8 ? '255,245,220' : '70,30,10'},.06)`; if (i < w) g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); } stitch(g, 26, 26, w - 52, h - 52, '#f3cfae'); g.fillStyle = '#fff3dc'; g.beginPath(); g.roundRect(105, 150, 210, 130, 14); g.fill(); g.fillStyle = '#7b3b28'; g.font = `700 76px ${HAND}`; g.textAlign = 'center'; g.fillText('日记', 210, 242); },
  left(g, w, h) { g.fillStyle = '#fff8e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7dcb5'; g.beginPath(); g.ellipse(150, 155, 108, 100, 0, 0, 7); g.fill(); g.strokeStyle = '#dcc8a4'; g.lineWidth = 4; for (const y of [305, 345, 385]) { g.beginPath(); g.moveTo(40, y); g.lineTo(y > 360 ? 170 : 260, y); g.stroke(); } },
  right(g, w, h) { g.fillStyle = '#fff8e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b3d26'; g.font = `700 46px ${HAND}`; g.textAlign = 'left'; g.fillText('它的脾气', 42, 84); g.strokeStyle = '#dcc8a4'; g.lineWidth = 4; for (let y = 138; y < 390; y += 42) { g.beginPath(); g.moveTo(42, y); g.lineTo(y > 340 ? 165 : 260, y); g.stroke(); } paw(g, 238, 372, 28, '#e2a183'); },
  lid(g, w, h) { g.fillStyle = '#c3d0ad'; g.fillRect(0, 0, w, h); stitch(g, 22, 22, w - 44, h - 44, '#f6efd9'); g.fillStyle = '#d98a72'; g.beginPath(); g.moveTo(256, 280); g.bezierCurveTo(90, 180, 150, 70, 256, 145); g.bezierCurveTo(362, 70, 422, 180, 256, 280); g.fill(); },
};
// 几个家都用同一份
let K;
function stuff() {
  if (K) return K; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  for (const k in ATLAS) { const [x, y, w, h] = ATLAS[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); DRAW[k](g, w, h); g.restore(); }
  const im = new Image(); im.onload = () => { g.drawImage(im, ATLAS.left[0] + 72, 72, 156, 156); map.needsUpdate = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portrait(PETS[0], 0).replace('<svg ', '<svg width="300" height="300" fill="none" stroke="#513327" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" '));
  return (K = { solid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), paper: new MeshStandardMaterial({ map, roughness: 0.95 }), made: {} });
}

// —— 搭 ——  脚底在 0，正面朝 +z
const M4 = (x, y, z, r = [0, 0, 0], s = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));
const bare = (g, keep) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!keep.includes(k)) q.deleteAttribute(k); q.clearGroups(); return q; };
class Bits {
  constructor() { this.solid = []; this.paper = []; }
  add(g, color, x, y, z, r) { const q = bare(g, ['position', 'normal']).applyMatrix4(M4(x, y, z, r)), n = q.attributes.position.count, c = new Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new Float32BufferAttribute(a, 3)); this.solid.push(q); return this; }
  face(g, part, x, y, z, r) { const q = bare(g, ['position', 'normal', 'uv']).applyMatrix4(M4(x, y, z, r)), uv = q.attributes.uv, [a, b, w, h] = ATLAS[part]; for (let i = 0; i < uv.count; i++) uv.setXY(i, (a + 1 + uv.getX(i) * (w - 2)) / 1024, 1 - (b + 1 + (1 - uv.getY(i)) * (h - 2)) / 1024); this.paper.push(q); return this; }
  done() { return { solid: mergeGeometries(this.solid), paper: this.paper.length ? mergeGeometries(this.paper) : null }; }
}
const slab = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, r > 0.02 ? 2 : 1, min(r, h / 2.1)), rod = (a, b, h, n = 16) => new CylinderGeometry(a, b, h, n), ring = (r, t, n = 24, m = 7) => new TorusGeometry(r, t, m, n), ball = (r) => new SphereGeometry(r, 14, 10);
const BUILD = {
  // unread：有没看过的，书签露出来一截
  diary(b, unread) {
    const red = 0xb9563d; for (const y of [0.025, 0.235]) b.add(slab(1.2, 0.05, 1.5, 0.024), red, 0, y, 0); b.add(slab(0.07, 0.26, 1.5, 0.034), red, -0.57, 0.13, 0);
    b.add(slab(1.1, 0.17, 1.41, 0.005), 0xfff3dc, 0, 0.13, 0); for (let i = 1; i < 4; i++) b.add(slab(1.106, 0.006, 1.416, 0.002), 0xdcc39a, 0, 0.045 + 0.0425 * i, 0);
    b.face(new PlaneGeometry(1.15, 1.45), 'cover', 0.012, 0.262, 0, [-PI / 2, 0, 0]); b.add(slab(0.1, 0.29, 1.52, 0.02), 0x8a3b28, 0.4, 0.145, 0); b.add(rod(0.045, 0.045, 0.03), 0xe9c583, 0.4, 0.3, 0);
    if (unread) b.add(slab(0.13, 0.014, 0.5, 0.005), 0xe7b26f, -0.2, 0.075, 0.93, [0.2, 0, 0]).add(ball(0.055), 0xe7b26f, -0.2, 0.06, 1.2); else b.add(slab(0.09, 0.012, 0.14, 0.005), 0xe7b26f, -0.2, 0.1, 0.76);
  },
  guidebook(b) {
    for (const s of [-1, 1]) {
      b.add(slab(0.95, 0.05, 1.35, 0.02), 0x93a97f, s * 0.48, 0.03, 0); b.add(slab(0.88, 0.05, 1.24, 0.01), 0xf0dfbd, s * 0.45, 0.075, 0);
      const g = new PlaneGeometry(0.88, 1.24, 14, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const u = (a.getX(i) * s + 0.44) / 0.88; a.setZ(i, 0.02 + 0.17 * sin(min(1, u * 1.5 + 0.12) * PI * 0.55) * (1 - u * 0.45)); } g.computeVertexNormals(); b.face(g, s < 0 ? 'left' : 'right', s * 0.45, 0.085, 0, [-PI / 2, 0, 0]);
    }
  },
  gifts(b) { // 铁皮盒，盖子斜靠着，里头是它们叼来的
    const tin = 0xb9c7a2, rim = 0xe8ddbf; b.add(slab(1.4, 0.08, 1.05), tin, 0, 0.04, 0); for (const s of [-1, 1]) b.add(slab(1.4, 0.44, 0.06), tin, 0, 0.24, s * 0.5).add(slab(0.06, 0.44, 1.05), tin, s * 0.68, 0.24, 0).add(slab(1.44, 0.05, 0.08, 0.02), rim, 0, 0.45, s * 0.5).add(slab(0.08, 0.05, 1.08, 0.02), rim, s * 0.68, 0.45, 0);
    b.add(slab(1.3, 0.1, 0.95), 0xfff1dc, 0, 0.17, 0); const c = cos(1.22), n = sin(1.22); b.add(slab(1.46, 0.08, 1.1), tin, 0, 0.55, -0.72, [1.22, 0, 0]); b.face(new PlaneGeometry(1.25, 0.9), 'lid', 0, 0.55 + 0.045 * c, -0.72 + 0.045 * n, [1.22 - PI / 2, 0, 0]);
    for (const [x, z, q, r] of [[-0.42, 0.15, 0xd98a72, 0.15], [-0.12, -0.2, 0x8fb0bd, 0.12], [0.44, -0.18, 0xe9c583, 0.13]]) { b.add(rod(r, r, 0.05, 18), q, x, 0.3, z, [0.35, 0, 0.1]); for (const k of [-1, 1]) b.add(ball(0.018), 0x4a2f20, x + k * 0.04, 0.33, z); }
    b.add(ball(0.15), 0xe5b64f, 0.12, 0.36, 0.17).add(ring(0.15, 0.015, 22, 6), 0xc9973a, 0.12, 0.36, 0.17, [PI / 2, 0, 0]); for (let i = 0; i < 5; i++) b.add(ring(0.13, 0.034, 18, 6), 0xc98aa0, 0.45, 0.36, 0.2, [i * 0.6, i * 0.9, 0]);
  },
  care(b) { // 藤编的小篮子：叠好的布、小水壶
    const oval = (g) => g.scale(1, 1, 0.74); for (let i = 0; i < 7; i++) b.add(oval(ring(0.68 + 0.02 * i, 0.055, 34, 6).rotateX(PI / 2)), i % 2 ? 0xd2a468 : 0xbd8b52, 0, 0.06 + i * 0.09, 0); b.add(oval(rod(0.66, 0.64, 0.05, 28)), 0xa87a46, 0, 0.05, 0);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * PI * 2; b.add(rod(0.026, 0.026, 0.62, 5), 0xb0803f, cos(a) * 0.8, 0.33, sin(a) * 0.6, [sin(a) * 0.12, 0, -cos(a) * 0.14]); } b.add(oval(ring(0.82, 0.07, 36, 8).rotateX(PI / 2)), 0xc49557, 0, 0.66, 0);
    for (const z of [-0.045, 0.045]) b.add(new TorusGeometry(0.76, 0.04, 7, 26, PI).scale(1, 0.72, 1), z > 0 ? 0xd2a468 : 0xbd8b52, 0, 0.66, z);
    for (const [y, q, w] of [[0.5, 0xf3e6d0, 0.66], [0.6, 0x9db08a, 0.64], [0.7, 0xf7eddb, 0.6]]) b.add(slab(w, 0.1, 0.62, 0.045), q, -0.32, y, 0.02, [0, 0.12, 0]); // 布
    const L = [[0, 0], [0.2, 0], [0.24, 0.05], [0.25, 0.3], [0.17, 0.46], [0.15, 0.54], [0.19, 0.6], [0.16, 0.59], [0.12, 0.5], [0, 0.48]].map((q) => new Vector2(...q)); b.add(new LatheGeometry(L, 24), 0xcfe0e2, 0.33, 0.44, 0.12).add(ring(0.185, 0.02, 22, 6).rotateX(PI / 2), 0x6f97a5, 0.33, 1.04, 0.12).add(ring(0.13, 0.03, 18, 6), 0x6f97a5, 0.57, 0.76, 0.12); // 水壶
  },
};
const made = (k, unread) => { const { made: L } = stuff(), id = k + (unread ? 1 : ''); if (!L[id]) { const b = new Bits(); BUILD[k](b, unread); L[id] = b.done(); } return L[id]; };

// —— 摆在哪儿 ——  有楼的在 plans/desk.js，每种房子一份
// 一层的：都在矮围栏前面，架子右手边。数字是架子那么大时的，小仓鼠家跟着缩：x 从左墙量，z 从前沿量
const FLAT = { care: [[5.45, 1.95, 0.4, 1.1], [5.65, 1.7, 0.4, 0.95], [-0.6, 5.9, 0.35, 1]], guidebook: [[8.1, 1.95, 0.35, 1.15], [8, 2.3, 0.35, 1.1], [7.9, 1.9, 0.35, 1], [1.8, 4.7, 0.35, 1]], diary: [[4.8, 4, 0.45, 1.05], [4.9, 3.85, 0.45, 0.95], [5.4, 3.75, 0.45, 1.05], [5.5, 3.6, 0.45, 0.95], [12.4, 1.6, 0.45, 0.95]], gifts: [[10.7, 1.75, 0.3, 1.05], [10.6, 1.7, 0.3, 0.9], [-1.2, 4.2, 0.4, 1.05]] };
const ORDER = ['guidebook', 'diary', 'care', 'gifts'];

export class Desk {
  // getDesk() → { gifts: 有小礼物了, unread: 有没看过的日记 }
  constructor(home) {
    this.home = home; if (!home.getDesk) return; const { solid, paper } = stuff(); this.items = []; this.show = 0; this.key = '';
    this.root = new Group(); this.root.name = 'desk'; this.root.visible = false; this.a = new Mesh(new BufferGeometry(), solid); this.b = new Mesh(new BufferGeometry(), paper); this.a.castShadow = this.a.receiveShadow = this.b.receiveShadow = true; for (const q of [this.a, this.b]) { q.frustumCulled = false; this.root.add(q); } home.scene.add(this.root);
  }
  // 桌上已经有的：[x, z, 多大一圈]
  // bare：只要桌上本来就散着的，不算小木车的跑道
  taken(bare) {
    const H = this.home, L = H.flat ? [] : [...deskOf(H.type, H.annex).busy];
    if (H.room.looks.now.table !== 'oak') for (const [x, z] of scatter(H.flat, ...H.size, outward(H.plan).shift, H.mid, H.annex && H.plan.LV[H.plan.wing].rect).filter(laneFree(H.type, H.flat, H.data.solo))) L.push([x, z, 0.3]); if (!bare) L.push(...(H.car?.lanes || [])); return L;
  }
  // b：底下那两行占了多高
  plan(b) {
    const H = this.home, w = innerWidth, h = innerHeight, tall = w / h < 0.85, low = h < 500, tower = !H.flat, [W, D] = H.size, out = []; if (!tower && tall) return out; // 竖屏的单层小窝没有空桌面
    const u = H.data.solo ? (H.unit < 0.8 ? 0.72 : 0.84) : 1, P = { ...(H.pad || { t: h * 0.04, r: w * 0.04, l: w * 0.04 }), b: b + (H.car?.lift || 0) * h }, eye = lensOf(H, tower ? houseView(H.plan, H.lvs, null, null, w, h) : { az: 0.42, el: 0.72, zoom: 1, x: 0, z: H.mid }, P), busy = this.taken(), has = H.getDesk();
    for (const k of ORDER) {
      if (k === 'gifts' && !has.gifts) continue; const list = tower ? deskOf(H.type, H.annex)[tall ? 'tall' : low ? 'low' : 'wide'][k] : FLAT[k].map(([x, z, r, s]) => [-W / 2 + x * u, H.mid + D / 2 + z * u, r, s * u]);
      for (const [x, z, r, s] of list) {
        const q = { key: k, x, z, r, s, size: BODY[k] };
        if (!tower && z - BODY[k][2] * s * 1.05 < H.mid + D / 2 + 0.2) continue;
        if (this.ring(q).some((p) => H.pantry?.near(...p, 0.08)) || busy.some(([a, c, e]) => this.over(q, a, c, e)) || out.some((o) => this.ring(q).some((p) => this.over(o, ...p, 0.14)) || this.ring(o).some((p) => this.over(q, ...p, 0.14)))) continue;
        const e = this.box(q, eye); if (e[0] < 4 || e[2] > w - 4 || e[3] > h - b + 2) continue; // 出了画面、被底下那两行盖住的不要
        out.push(q); break;
      }
    }
    return out;
  }
  // 圆 (x, z, r) 压着它了吗
  over(q, x, z, r) { const dx = x - q.x, dz = z - q.z, u = abs(dx * cos(q.r) - dz * sin(q.r)), v = abs(dx * sin(q.r) + dz * cos(q.r)); return hypot(max(0, u - q.size[0] * q.s), max(0, v - q.size[2] * q.s)) < r; }
  // 四角、四边和正中，九个点
  ring(q) { const L = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const [x, , z] = this.corner(q, i, 0, j); L.push([x, z]); } return L; }
  corner(q, i, j, k) { const x = i * q.size[0] * q.s, z = k * q.size[2] * q.s; return [q.x + x * cos(q.r) + z * sin(q.r), -0.5 + j * q.size[1] * q.s, q.z + z * cos(q.r) - x * sin(q.r)]; }
  // 在屏幕上占哪一块：[左, 上, 右, 下]
  box(q, eye) { const L = []; for (const i of [-1, 1]) for (const j of [0, 1]) for (const k of [-1, 1]) L.push(eye(...this.corner(q, i, j, k))); return [min(...L.map((p) => p[0])), min(...L.map((p) => p[1])), max(...L.map((p) => p[0])), max(...L.map((p) => p[1]))]; }

  // 拼成一块，记住每样占哪一段。pop 是它自己冒出来到几成
  lay(list) {
    for (const [m, part] of [[this.a, 'solid'], [this.b, 'paper']]) {
      const L = []; let n = 0; for (const q of list) { const g = made(q.key, q.unread)[part]; q[part] = null; if (!g) continue; q[part] = [n, g]; n += g.attributes.position.count; L.push(g.clone().applyMatrix4(M4(q.x, this.y, q.z, [0, q.r, 0], q.s))); }
      m.geometry.dispose(); m.geometry = L.length ? mergeGeometries(L) : new BufferGeometry(); m.visible = !!L.length; for (const g of L) g.dispose();
    }
    this.items = list; for (const q of list) if (q.pop < 1) this.grow(q);
  }
  grow(q) {
    const s = max(1e-3, q.pop * (1 + 0.12 * sin(PI * q.pop))), m = M4(q.x, this.y, q.z, [0, q.r, 0], q.s * s), v = new Vector3();
    for (const [mesh, part] of [[this.a, 'solid'], [this.b, 'paper']]) { if (!q[part]) continue; const P = mesh.geometry.attributes.position, [n, g] = q[part], a = g.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); P.setXYZ(n + i, v.x, v.y, v.z); } P.needsUpdate = true; }
  }

  update(dt) {
    if (!this.root) return; const H = this.home, still = H.still, h = innerHeight, away = H.editing;
    // 底下那两行占多高，量到过的最矮的算：新来的小卡片升上来，桌上的东西不跟着躲
    const size = [innerWidth, h].join(); if (this.of !== size) { this.of = size; this.low = 0; } const b = H.pad?.b; this.calm = away ? 0 : (this.calm || 0) + dt; if (this.calm > 0.5 && b > 0 && b < h * 0.45) this.low = this.low ? min(this.low, round(b)) : round(b);
    if (!away && !H.filming && !H.folding && this.low && (this.wait = (this.wait || 0) - dt) < 0) {
      this.wait = 0.4; const has = H.getDesk(), key = [size, this.low, H.type, H.lvs, H.room.looks.now.table, H.pantry?.key, H.car?.key, H.car?.lift, has.gifts].join();
      const box = H.box?.out ? H.box : null, sign = H.sign; // 门口的小纸箱搁在外面了：给它让地方
      if (key !== this.key) { this.key = key; this.want = this.plan(this.low); }
      const list = this.want.filter((q) => (!box || !this.over(q, box.x, box.z, 1.2 * H.unit) && !(box.mouth && this.over(q, box.mouth.x, box.mouth.z, 0.95 * H.unit))) && (!sign || !this.over(q, sign[0], sign[1], 0.9 * sign[2]))), id = list.map((q) => [q.key, q.x, q.z, q.key === 'diary' && has.unread].join()).join('|');
      if (id !== this.id) {
        const moved = this.id !== undefined && this.items.some((q) => !list.some((o) => o.key === q.key && o.x === q.x && o.z === q.z)); // 挪地方：先收起来再摆
        if (moved && !still && this.root.visible && this.show > 0) { this.leave = true; this.wait = 0; } else { this.leave = false; const was = this.items; this.id = id; this.y = -0.5 + (H.room.looks.now.table === 'oak' ? 0 : 0.03); this.lay(list.map((q) => ({ ...q, unread: q.key === 'diary' && has.unread, pop: still || !was.length || was.some((o) => o.key === q.key && this.show) ? 1 : 0 }))); H.renderer.shadowMap.needsUpdate = true; }
      }
    }
    // 过场里侧屋就搭在它们脚下：先收起来，演完了再摆到新地方
    if (H.filming && H.annex && !this.leave) { const [x0, x1, z0, z1] = H.plan.LV[H.plan.wing].rect; if (this.items.some((q) => this.ring(q).some(([x, z]) => x > x0 - 0.4 && x < x1 + 0.4 && z > z0 - 0.4 && z < z1 + 0.7))) this.leave = true; }
    const here = !away && !this.leave && this.items.length > 0, was = this.show; this.show = still ? +here : min(1, max(0, was + (here ? dt : -dt) / 0.28)); this.root.visible = this.show > 0.01;
    if (this.show !== was) { const s = max(1e-3, this.show); this.root.scale.y = s; this.root.position.y = -0.5 * (1 - s); } // 从桌面上长出来
    for (const q of this.items) if (q.pop < 1) { q.pop = min(1, q.pop + dt / 0.4); this.grow(q); }
  }

  // —— 点它 ——  真点着的算它；手指偏一点，不到 44 的放大到 44。两块叠在一起分不清的，打开它们共同的那块布
  at(px, py) {
    const H = this.home; if (!this.root?.visible || this.show < 0.9 || H.editing || H.filming) return null; const ray = H.aim(px, py).ray, o = new Vector3(), d = new Vector3(), up = new Vector3(0, 1, 0), eye = (x, y, z) => H.screen(new Vector3(x, y, z)), L = [];
    let best = null, bd = 1e9; for (const q of this.items) {
      const e = this.box(q, eye), small = e[2] - e[0] < 44 || e[3] - e[1] < 44, mx = max(0, 44 - e[2] + e[0]) / 2, my = max(0, 44 - e[3] + e[1]) / 2; if (px < e[0] - mx || px > e[2] + mx || py < e[1] - my || py > e[3] + my) continue; L.push({ q, small, d: hypot(px - (e[0] + e[2]) / 2, py - (e[1] + e[3]) / 2) });
      o.copy(ray.origin).sub(d.set(q.x, this.y, q.z)).applyAxisAngle(up, -q.r).divideScalar(q.s); d.copy(ray.direction).applyAxisAngle(up, -q.r); let lo = 0, hi = 1e9; const [w, t, l] = q.size; for (const [k, a, b] of [['x', -w, w], ['y', 0, t], ['z', -l, l]]) { const p = (a - o[k]) / d[k], r = (b - o[k]) / d[k]; lo = max(lo, min(p, r)); hi = min(hi, max(p, r)); }
      if (lo < hi && lo * q.s < bd) { bd = lo * q.s; best = { key: q.key, small }; }
    }
    if (!L.length) return null; const two = L.length > 1 && L.every((p) => p.q.key !== 'care') && L.some((p) => p.small); if (two) return 'memory';
    return best?.key || (L[0].small ? L.sort((a, b) => a.d - b.d)[0].q.key : null);
  }
  dispose() { this.a?.geometry.dispose(); this.b?.geometry.dispose(); }
}
