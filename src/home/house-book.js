// 书架小屋：一座刷了旧漆的老书架，一格就是一间屋。尺子当坡道，画册码成书台，拉出来的抽屉里装满绒布条，顶上倒扣一本打开的大书当屋顶。
// 接口见 PLAN.md 第 3 节。楼面、坡道、抽屉、隔板的尺寸都从 plans/book.js 拿。四组：小院和一格、二格、三格、顶；坐标直接用窝里的，不减楼面高度
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Fog, Group, InstancedMesh, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Path, PlaneGeometry, PointLight, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3,
} from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { BACK, DRAWER as DR, FRONT, LEAN, heap, MIDDLE, NESTS, NOOK, OUT, SIDE, TERRACE as TE, TOP, UPPER, WALL as T, X, YARD, topOf } from './plans/book.js';
import { floorHeight } from './room.js';
import { bake, createSkin, join, stuff } from './skin.js';
import { setting } from './stage.js';
import { canvas, gingham, plush, reseed, rnd, wood } from './textures.js';

const { hypot, sin, cos, atan2, sqrt, PI, max, min, abs, round, ceil, floor, sign } = Math, { lerp, clamp } = MathUtils, LIFT = 3.6;
const CLOTHS = ['#b5553f', '#d9a441', '#6f8f84', '#f0e0c2', '#8c5a48', '#5e7688', '#c98a72', '#93a071']; // 书皮
const RAGS = ['#fbeedb', '#e8a898', '#b9c9a4', '#f0cd86', '#a9c2c8', '#fff8ec', '#dd8f7e', '#f3d5c4']; // 绒布条
const INK = ['#d9a441', '#6f8f84', '#b5553f'];

export function createBookHouse(scene, room, { plan: P, lite = false }) {
  const F = P.floors, SLAB = P.slab, root = new Group(), own = []; root.visible = false; scene.add(root);
  const keep = (m) => { own.push(m); return m; }, at = [0, 0, 1, 2]; // at：第几块地在哪一组里
  // —— 料 ——  全都叠在一张贴图数组里，整栋不透明的东西只有一种材质（见 skin.js）。画布一张张慢慢画（prime），急着用就一口气画完
  const PAINTS = [() => oldPaint(), () => wood('#cf9b63', '#7d4c25', [1, 1], 2), () => wallpaper('#e6cfa4', '#a9b184', '#f8ecd2', 1), () => wallpaper('#d9a78f', '#f2d3bd', '#fbe9d8', 2), () => wallpaper('#dcbd78', '#f6e6bb', '#fff6dc', 3),
    () => plush('#c9a987'), () => gingham('#f0e6d2', '#9fb2a4'), () => plush('#b7bd9a'), () => plush('#efe7db'), () => ruler(), () => pictures(), () => cover()];
  const skin = createSkin(PAINTS.length + 1); let made = 0; const paintOne = () => { if (made >= PAINTS.length) return false; reseed(7741 + made * 31); skin.set(made + 1, PAINTS[made]()); made++; return made < PAINTS.length; };
  const paint = stuff(1, 0.7), board = stuff(2, 0.72), paper = [null, stuff(3, 0.95), stuff(4, 0.95), stuff(5, 0.95)], felt = [null, stuff(6, 1, '#ffffff', { rep: [9, 3.6] }), stuff(7, 1, '#eee6da', { rep: [15, 6] }), stuff(8, 1, '#ffffff', { rep: [8, 3.6] })];
  const dyed = stuff(0, 0.86), fleece = stuff(9, 1), rule = stuff(10, 0.55), prints = stuff(11, 0.9), art = stuff(12, 0.62), brass = stuff(0, 0.42, '#c79a4c'), dark = stuff(0, 1, '#4a2f1e'), cord = stuff(0, 1, '#b98f63'), tassel = stuff(0, 1, '#e0a63f'), shade = stuff(0, 0.9, '#e9c48c', { glow: 0.3 }), bulbStuff = stuff(0, 1, '#ffffff', { glow: 1 });
  const glass = keep(skin.rising(new MeshStandardMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.06, depthWrite: false, side: DoubleSide }), 'skin-glass')), fairy = keep(new MeshBasicMaterial({ color: 0xffffff })), string = keep(new MeshStandardMaterial({ color: 0xb98f63, roughness: 1 })), veilMat = keep(new MeshBasicMaterial({ color: 0x2a1c13, transparent: true, opacity: 0, depthWrite: false }));
  const lights = Array.from({ length: lite ? 1 : 4 }, () => { const p = new PointLight(0xffc98a, 0, 10, 1.5); root.add(p); return p; });
  const stage = setting(room); root.add(stage);
  const veil = new Mesh(new PlaneGeometry(60, 40), veilMat); veil.rotation.x = -PI / 2; veil.visible = false; veil.renderOrder = 6; root.add(veil);

  // —— 上了颜色的零件 ——  书、铅笔、布条的颜色写在顶点上
  const C = new Color(), stain = (g, c, k = 0, flat = true) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), uv = g.attributes.uv; C.set(c); if (k) C.offsetHSL(0, 0, k); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; if (uv && flat) uv.setXY(i, 0, 0); } g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g; };
  const block = (p, w, h, d, c, x, y, z, r, m = dyed) => { const o = box(p, w, h, d, m, x, y, z, r); stain(o.geometry, c); return o; };
  const cell = (uv, i) => { for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, ((i < 2 ? 1 : 0) + uv.getY(k)) / 2); }; // 四张小画两行两列
  // 书脊那边圆一点的一块：平面图是 w 宽 d 深，书脊朝 +z，往上长 h
  const spined = (w, d, h, bulge = 0.09) => { const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, d - bulge); s.quadraticCurveTo(0, d + bulge, -w / 2, d - bulge); s.closePath(); const g = new ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }); g.rotateX(PI / 2); g.translate(0, h, 0); return g; };
  // 立着的书：书脊朝前，z 是书脊那面
  const stand = (g, x, y, z, w, h, d, c, look = 0) => {
    const q = new Group(); q.position.set(x, y, z); g.add(q); const k = min(0.09, w * 0.3), gold = c === '#f0e0c2' || c === '#d9a441' ? '#8c5a48' : '#e9c987'; add(q, stain(spined(w, d, h, k), c), dyed, 0, 0, -d); block(q, w - 0.07, 0.012, d - 0.12, '#f4e8cc', 0, h + 0.004, -d / 2 - 0.03);
    const band = (t, hh, col = gold) => add(q, stain(spined(w + 0.012, 0.2, hh, k), col), dyed, 0, h * t, -0.194);
    if (look === 0) { band(0.12, 0.05); band(0.84, 0.05); } else if (look === 1) { band(0.62, h * 0.2, '#f4e8cc'); band(0.1, 0.035); } else { band(0.16, 0.035); band(0.2, 0.035); band(0.8, 0.035); band(0.76, 0.035); }
  };
  // 躺着的书：书脊朝 +z。上下两块书皮，中间书页缩进去一点
  const lie = (g, x, y, z, w, d, h, c, ry = 0) => {
    const q = new Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); const t = min(0.05, h * 0.18); block(q, w, t, d, c, 0, t / 2, 0); block(q, w, t, d, c, 0, h - t / 2, 0); block(q, w - 0.14, h - 2 * t, d - 0.14, '#efe2c4', 0, h / 2, -0.02);
    const s = new Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.12, h / 2, 0, h); s.lineTo(-0.06, h); s.lineTo(-0.06, 0); s.closePath(); const e = new ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }); e.rotateY(-PI / 2); e.translate(w / 2, 0, 0); add(q, stain(e, c, -0.02), dyed, 0, 0, d / 2);
    const gold = c === '#f0e0c2' || c === '#d9a441' ? '#8c5a48' : '#e9c987'; for (const u of [-0.36, 0.36]) block(q, 0.06, h * 0.86, 0.02, gold, u * w, h / 2, d / 2 + 0.058); block(q, w * 0.34, h * 0.32, 0.02, '#f4e8cc', 0, h / 2, d / 2 + 0.062);
    for (let i = 1; i < 4; i++) for (const e of [-1, 1]) block(q, 0.004, 0.012, d - 0.16, '#cdb88f', e * (w / 2 - 0.068), t + ((h - 2 * t) * i) / 4, -0.02); // 翻口那头露出一线线书页
  };
  // 铅笔当栏杆柱：橡皮头朝上，不扎着谁
  const pencil = (g, x, y, z, h, c) => { const o = (r, a, b, col) => add(g, stain(new CylinderGeometry(r, r, b - a, col === c ? 6 : 10), col), dyed, x, y + (a + b) / 2, z); o(0.052, 0, h - 0.13, c); o(0.055, h - 0.13, h - 0.06, '#d0b272'); o(0.05, h - 0.06, h + 0.02, '#e59a8c'); };

  // —— 木作 ——
  const uvs = (e) => { const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35); return e; };
  // 开了拱门洞的板，立在 x 处，沿 z 铺。hole: [z0, z1, 高]
  const panel = (g, m, x, z0, z1, y0, y1, hole, t = T) => {
    const s = new Shape(); if (hole) { const [a, b, h] = hole, r = (b - a) / 2, up = h - r * 0.75; s.moveTo(z0, y0); s.lineTo(a, y0); s.lineTo(a, y0 + up); s.absellipse((a + b) / 2, y0 + up, r, r * 0.75, PI, 0, true); s.lineTo(b, y0); s.lineTo(z1, y0); } else { s.moveTo(z0, y0); s.lineTo(z1, y0); }
    s.lineTo(z1, y1); s.lineTo(z0, y1); s.closePath(); const e = uvs(new ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 18 })); e.rotateY(-PI / 2); e.translate(x + t / 2, 0, 0); add(g, e, m);
    if (hole) { const [a, b, h] = hole, r = (b - a) / 2, up = h - r * 0.75, L = [[x, y0 + 0.02, a], [x, y0 + up * 0.6, a]]; for (let i = 0; i <= 12; i++) { const q = PI - (i / 12) * PI; L.push([x, y0 + up + sin(q) * r * 0.75, (a + b) / 2 + cos(q) * r]); } L.push([x, y0 + up * 0.6, b], [x, y0 + 0.02, b]); add(g, new TubeStrip(L, t / 2 + 0.05, 0.055), board); } // 门洞一圈木边，走过去不刮毛
  };
  const lay = (g, m, [x0, x1, z0, z1], y, wave = 1) => {
    const w = x1 - x0, d = z1 - z0, f = new PlaneGeometry(w, d, ceil(w * 2), ceil(d * 2)); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2, e = min(x - x0, x1 - x, z - z0, z1 - z); uv.setXY(i, x / 15, -z / 6); p.setXYZ(i, x, y + wave * (0.006 * sin(x * 2.3 + z) * cos(z * 3 - x) - (e < 0.1 ? 0.016 : 0)), z); } f.computeVertexNormals(); add(g, f, m);
  };
  // 护栏：一块透明板，上沿一根细圆棍，隔开老远一根细柱；ink 是铅笔柱。棍子只有 .05 粗，不挡脸。foot 是板子从多高开始
  const RAIL = 0.8, rail = (g, a, b, k, { ink, foot = 0.06, low } = {}) => {
    const L = hypot(b[0] - a[0], b[2] - a[2]), len = hypot(L, b[1] - a[1]), q = new Group(), s = new Group(), up = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
    q.position.set(...up(0.5, 0)); q.rotation.y = atan2(b[0] - a[0], b[2] - a[2]); g.add(q); const slope = atan2(b[1] - a[1], L); s.rotation.x = -slope; q.add(s); const rod = new CylinderGeometry(0.026, 0.026, len + 0.06, 8); rod.rotateX(PI / 2); add(s, rod, board, 0, RAIL * cos(slope), RAIL * sin(slope));
    if (slope) box(s, 0.05, 0.1, len + 0.04, board, 0, 0.12 * cos(slope), 0.12 * sin(slope)); else { const p = box(s, 0.02, RAIL - 0.05 - foot, len - 0.04, glass, 0, (RAIL - 0.05 + foot) / 2, 0); p.renderOrder = 5; if (low) box(s, 0.07, low, len, board, 0, low / 2, 0); }
    for (let i = 0; i <= k; i++) { const [x, y, z] = up(k ? i / k : 0, 0); if (ink) pencil(g, x, y - 0.04, z, 0.88, INK[i % 3]); else cyl(g, 0.03, 0.036, RAIL, board, x, y + RAIL / 2, z, null, 8); }
  };
  // 尺子坡道：一面刻度，防滑条和 plan 的踩面对得上（rungs）。one 只有外侧一道栏
  const ramp = (g, l, one) => {
    const { a, b } = l.ramp, dx = b[0] - a[0], dz = b[2] - a[2], L = hypot(dx, dz), H = b[1] - a[1], len = hypot(L, H), q = new Group(), s = new Group(); q.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.rotation.y = atan2(dx, dz); s.rotation.x = -atan2(H, L); q.add(s); g.add(q);
    const w = l.w + 0.18, m = ceil(len / 2.25), seg = (len + 0.06) / m; box(s, w, 0.09, len + 0.06, board, 0, -0.004, 0);
    for (let i = 0; i < m; i++) { const f = new PlaneGeometry(w, seg), uv = f.attributes.uv; f.rotateX(-PI / 2); for (let k = 0; k < 4; k++) { const u = uv.getX(k), v = uv.getY(k); uv.setXY(k, 1 - v, 1 - ((i % 4) + 0.02 + 0.96 * (1 - u)) / 4); } add(s, f, rule, 0, 0.046, -len / 2 - 0.03 + (i + 0.5) * seg); }
    const k = round(len / l.rungs); for (let i = 0; i < k; i++) box(s, l.w - 0.4, 0.05, 0.075, board, -0.15, 0.068, ((i + 0.5) / k - 0.5) * len); const o = l.w / 2 + 0.1, n = max(2, round(len / 2.2)), nx = (-dz / L) * o, nz = (dx / L) * o;
    for (const e of one ? [sign(nz)] : [-1, 1]) rail(g, [a[0] + nx * e, a[1], a[2] + nz * e], [b[0] + nx * e, b[1], b[2] + nz * e], n, { ink: 1 });
  };
  // 搁板前沿垂下来的一条布花边。两面都看得见
  const lace = (g, x0, x1, y, z) => { const k = round((x1 - x0) / 0.42), w = (x1 - x0) / k, s = new Shape(); s.moveTo(x0, y); for (let i = 0; i < k; i++) { s.lineTo(x0 + i * w, y - 0.1); s.quadraticCurveTo(x0 + (i + 0.5) * w, y - 0.3, x0 + (i + 1) * w, y - 0.1); } s.lineTo(x1, y); s.closePath(); for (let i = 0; i < k; i++) { const h = new Path(); h.absarc(x0 + (i + 0.5) * w, y - 0.125, 0.03, 0, PI * 2, true); s.holes.push(h); } add(g, both(stain(new ShapeGeometry(s, 5), '#f7ecd6')), dyed, 0, 0, z); };
  const frame = (g, i, x, y, w, h, tilt = 0) => { const q = new Group(); q.position.set(x, y, BACK + 0.05); q.rotation.z = tilt; g.add(q); box(q, w + 0.16, h + 0.16, 0.07, board, 0, 0, 0); const f = new PlaneGeometry(w, h); cell(f.attributes.uv, i); add(q, f, prints, 0, 0, 0.048); };
  // 一格的壳：后墙、两边侧板、前沿的框。side：右侧板上的拱门
  const left = (g, y0, y1, hole) => { panel(g, paint, -X - T / 2, BACK - 0.2, FRONT, y0, y1, hole); if (!hole) trim(g, -1, y0, y1); }; // 一格的左侧板单独做两份：实的、开了门洞的，见 side
  const trim = (g, s, y0, y1) => { const e = s * (OUT + 0.025), a = BACK + 0.35, b = FRONT - 0.45, c = y0 + 0.4, d = y1 - 0.4; for (const y of [c, d]) box(g, 0.05, 0.08, b - a, paint, e, y, (a + b) / 2); for (const z of [a, b]) box(g, 0.05, d - c + 0.08, 0.08, paint, e, (c + d) / 2, z); }; // 侧板外面一圈凸起的线条
  const shell = (g, l, y0, y1, side) => {
    const h = y1 - y0, w = box(g, 2 * X, h, 0.12, paper[l], 0, (y0 + y1) / 2, BACK - 0.06); for (let i = 0, uv = w.geometry.attributes.uv, p = w.geometry.attributes.position; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getY(i) / 2.4);
    box(g, 2 * OUT, h, 0.1, paint, 0, (y0 + y1) / 2, BACK - 0.17); for (const s of [-1, 1]) {
      const x = s * (X + T / 2), own = l === 1 && s < 0; if (!own) panel(g, paint, x, BACK - 0.2, FRONT, y0, y1, s > 0 && side); box(g, 0.24, h, 0.1, paint, s * (OUT - 0.1), (y0 + y1) / 2, FRONT + 0.05);
      if (!own && !(s > 0 && side)) trim(g, s, y0, y1);
    }
    box(g, 2 * X, 0.16, 0.05, board, 0, y0 + 0.08, BACK + 0.025); // 踢脚线
  };
  const shelf = (g, l, x0 = -OUT) => { const y = F[l].y, a = x0 > -OUT ? x0 : x0 - 0.03, b = OUT + 0.03; box(g, b - a, SLAB, FRONT - BACK + 0.1, board, (a + b) / 2, y - SLAB / 2, (FRONT + BACK) / 2); box(g, OUT - x0 + 0.06, 0.24, 0.12, board, (OUT + x0) / 2, y - 0.11, FRONT + 0.1); lay(g, felt[l], [max(-X, x0) + 0.01, X - 0.01, BACK + 0.01, FRONT - 0.02], y + F[l].cloth); };

  // —— 灯 ——  罩子挂在后墙上、贴着天花板，不垂到鼠前面来；照亮屋子的点光另外放在靠前的空处。换灯（looks）只重做这几件
  let lamps = [], dress = { shade: null, bulb: null, tint: null };
  const hood = () => { const L = [[0.07, 0], [0.13, -0.03], [0.32, -0.27], [0.3, -0.28], [0.1, -0.05]]; return new LatheGeometry(L.reverse().map((q) => new Vector2(...q)), 22); };
  const sconce = (g, x, y) => { const z = BACK + 0.52; cyl(g, 0.12, 0.12, 0.05, brass, x, y, BACK + 0.03, [PI / 2, 0, 0], 16); tube(g, [[x, y, BACK + 0.04], [x, y + 0.13, BACK + 0.2], [x, y + 0.16, BACK + 0.42], [x, y + 0.02, z]], 0.024, brass, 14); g.userData.lamp = { p: [x, y, z] }; };
  const lampOf = (g) => { const { p, r = [0, 0, 0] } = g.userData.lamp, q = new Group(), k = dress.shade ? 0.95 : 1; q.position.set(...p); q.rotation.set(...r); const s = add(q, dress.shade ? dress.shade() : hood(), shade, 0, dress.shade ? -0.14 : 0, 0); s.scale.setScalar(k); if (!s.geometry.attributes.uv) s.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(s.geometry.attributes.position.count * 2), 2)); if (!dress.shade) add(q, new SphereGeometry(0.09, 12, 10), bulbStuff, 0, -0.18, 0); const w = new Group(); w.add(q); bake(w, skin); for (const m of w.children) m.castShadow = false; return w; };

  // —— 最底下：小院、抽屉柜、书台、一格 ——
  const [l0, l1, l2] = P.links;
  // 小院的地：垫料、刨花借窝里的那份（换垫料、变脏都照旧），剪成小院的样子，家具柜和垫书台底下不散刨花
  const flatGeo = room.floor.geometry, yard = () => { const [a, b, , d] = YARD, f = new PlaneGeometry(b - a, d - FRONT, lite ? 45 : 90, lite ? 20 : 40); f.rotateX(-PI / 2); f.translate((a + b) / 2, 0, (d + FRONT) / 2); const p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, floorHeight(x, z) - 0.03); uv.setXY(i, x / 4.2, -z / 4.2); } f.computeVertexNormals(); return f; }; let soil = null;
  const ground = (n) => {
    const g = new Group(), [a, b, , d] = YARD, y1 = F[1].y, zf = FRONT, roof = topOf(2);
    // 小院：一只浅木盘，前沿矮矮一道木边，上头是透明板
    const w = b - a + 0.32, cx = (a + b) / 2; box(g, w, 0.4, d - zf + 0.2, board, cx, -0.31, (d + zf) / 2); box(g, w, 0.36, 0.16, board, cx, 0.01, d + 0.08); for (const x of [a - 0.08, b + 0.08]) box(g, 0.16, 0.36, d - zf + 0.1, board, x, 0.01, (d + zf) / 2);
    rail(g, [a - 0.08, 0, d + 0.08], [b + 0.08, 0, d + 0.08], 6, { ink: 1, foot: 0.19 }); rail(g, [a - 0.08, 0, zf + 0.2], [a - 0.08, 0, d + 0.08], 2, { ink: 1, foot: 0.19 }); rail(g, [b + 0.08, 0, TE[3] + 0.1], [b + 0.08, 0, d + 0.08], 1, { ink: 1, foot: 0.19 });
    // 抽屉柜：两头是实的，中间那只拉出来，留个黑洞
    const [d0, d1] = DR.x, by = y1 - SLAB, face = (x0, x1, knobs) => { box(g, x1 - x0, by - 0.36, 0.1, paint, (x0 + x1) / 2, by / 2 + 0.06, zf + 0.04); for (const y of [0.32, by - 0.2]) box(g, x1 - x0 - 0.3, 0.05, 0.04, paint, (x0 + x1) / 2, y, zf + 0.1); for (const u of knobs) knob(g, x0 + (x1 - x0) * u, by / 2 + 0.06, zf + 0.09); };
    for (const [x0, x1] of [[-OUT, d0 - 0.06], [d1 + 0.06, OUT]]) box(g, x1 - x0, by + 0.5, zf - BACK + 0.2, paint, (x0 + x1) / 2, (by - 0.5) / 2, (zf + BACK) / 2 - 0.1); box(g, d1 - d0 + 0.1, by + 0.46, 0.2, dark, (d0 + d1) / 2, (by - 0.5) / 2, -1.6); box(g, d1 - d0 + 0.1, 0.1, 2.2, dark, (d0 + d1) / 2, -0.03, -0.45);
    face(-OUT + 0.15, d0 - 0.2, [0.5]); face(d1 + 0.25, 2.85, [0.28, 0.72]); face(3.05, OUT - 0.15, [0.28, 0.72]); drawer(g); leaning(g);
    // 书台：后一摞、前一摞，最上面的大一圈
    const pile = (z, dep, H, k) => { let y = 0; for (let i = 0; i < H.length; i++) { const top = i === H.length - 1, x0 = top ? TE[0] : 5.55 + rnd() * 0.05, x1 = top ? TE[1] - 0.02 : 8.24 - rnd() * 0.1; lie(g, (x0 + x1) / 2, y, z, x1 - x0, top ? dep : dep - 0.06 - rnd() * 0.08, H[i], CLOTHS[(i * 3 + k) % 8], top ? 0 : (rnd() - 0.5) * 0.035); y += H[i]; } };
    pile(1.78, 1.94, [0.42, 0.3, 0.4, 0.26, 0.32], 2); pile(3.77, 1.94, [0.36, 0.44, 0.28, 0.36, 0.26], 0); lay(g, felt[1], [TE[0] + 0.14, TE[1] - 0.12, FRONT + 0.02, TE[3] - 0.12], y1 + 0.03, 0.5);
    rail(g, [TE[1] - 0.06, y1, 0.92], [TE[1] - 0.06, y1, TE[3] - 0.06], 2, { ink: 1 }); rail(g, [TE[0] + 0.06, y1, TE[3] - 0.06], [TE[1] - 0.06, y1, TE[3] - 0.06], 2, { ink: 1 }); rail(g, [TE[0] + 0.06, y1, FRONT + 0.2], [TE[0] + 0.06, y1, TE[3] - 0.06], 2, { ink: 1 }); ramp(g, l0);
    // 一格
    shell(g, 1, y1, roof); shelf(g, 1); panel(g, board, MIDDLE.x, BACK, FRONT, y1, roof, [...MIDDLE.hole, MIDDLE.high]); rail(g, [-5.28, y1, FRONT + 0.04], [MIDDLE.x, y1, FRONT + 0.04], 2); rail(g, [MIDDLE.x, y1, FRONT + 0.04], [TE[0] + 0.02, y1, FRONT + 0.04], 3);
    sconce(g, 1.75, roof - 1.75); lamps[0] = [1.7, roof - 1.3, -1.6, 9]; frame(g, 1, 3.1, y1 + 2.3, 0.7, 0.8, -0.03); return g;
  };
  const knob = (g, x, y, z) => { cyl(g, 0.035, 0.045, 0.08, brass, x, y, z + 0.04, [PI / 2, 0, 0], 12); add(g, new SphereGeometry(0.085, 14, 10), brass, x, y, z + 0.12); };

  // —— 拉出来的抽屉 ——  前脸当中挖低一块，画册斜靠在那儿；里头是一条压一条的绒布
  const drawer = (g) => {
    const [a, b] = DR.x, z1 = DR.z[1], c = (a + b) / 2, w = b - a, h = DR.brim - 0.06, [q0, q1, qh] = DR.notch, top = DR.brim + 0.08;
    for (const x of [a + 0.05, b - 0.05]) box(g, 0.1, h, z1 + 1.4, board, x, 0.06 + h / 2, (z1 - 1.4) / 2); box(g, w, 0.08, z1 + 1.4, board, c, 0.09, (z1 - 1.4) / 2);
    { const s = new Shape(), r = 0.2; s.moveTo(a - 0.08, 0.05); s.lineTo(b + 0.08, 0.05); s.lineTo(b + 0.08, top); s.lineTo(q1 + r, top); s.quadraticCurveTo(q1, top, q1, top - r); s.lineTo(q1, qh + 0.06); s.quadraticCurveTo(q1, qh - 0.06, q1 - 0.12, qh - 0.06); s.lineTo(q0 + 0.12, qh - 0.06); s.quadraticCurveTo(q0, qh - 0.06, q0, qh + 0.06); s.lineTo(q0, top - r); s.quadraticCurveTo(q0, top, q0 - r, top); s.lineTo(a - 0.08, top); s.closePath(); add(g, uvs(new ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 8 })), paint, 0, 0, z1 - 0.035); }
    for (const [x0, x1] of [[a + 0.1, q0 - 0.16], [q1 + 0.16, b - 0.1]]) { const m = (x0 + x1) / 2; for (const y of [0.24, top - 0.16]) box(g, x1 - x0, 0.05, 0.05, paint, m, y, z1 + 0.11); for (const x of [x0, x1]) box(g, 0.05, top - 0.35, 0.05, paint, x, (top + 0.08) / 2, z1 + 0.11); knob(g, m, 0.66, z1 + 0.09); }
    strips(g);
    // 夹在左边板上的弯脖子小灯：矮矮的，从后面照着窝，挡不着一格也挡不着窝里的
    const L = [a + 0.02, DR.brim + 0.02, 1.0]; box(g, 0.2, 0.2, 0.22, brass, L[0], L[1] - 0.04, L[2]); tube(g, [L, [L[0] - 0.12, L[1] + 0.3, L[2] - 0.02], [L[0] - 0.02, L[1] + 0.6, L[2] - 0.05], [L[0] + 0.24, L[1] + 0.6, L[2]]], 0.026, brass, 18); g.userData.lamp0 = { p: [L[0] + 0.28, L[1] + 0.58, L[2] + 0.02], r: [0.3, 0, 0.5] }; lamps[3] = [c - 0.4, 2.05, 1.9, 4.5];
  };
  // 斜靠着的画册：封面朝上，走上去就进抽屉
  const leaning = (g) => {
    const { a, b, w } = LEAN, dz = a[2] - b[2], H = b[1] - a[1], len = hypot(dz, H), q = new Group(); q.position.set(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.rotation.x = atan2(H, dz); g.add(q);
    block(q, w, 0.05, len, '#5e7688', 0, -0.026, 0); block(q, w - 0.1, 0.09, len - 0.12, '#f1e5c9', 0, -0.09, 0); block(q, w, 0.05, len, '#5e7688', 0, -0.155, 0); const f = new PlaneGeometry(w - 0.02, len - 0.02); f.rotateX(-PI / 2); add(q, f, art, 0, 0.002, 0);
    for (let i = 0; i < 4; i++) tubeStrip(q, [[-w / 2 + 0.1, 0.012, i * 0.34 - 0.38], [0, 0.014, i * 0.34 - 0.36], [w / 2 - 0.1, 0.012, i * 0.34 - 0.38]], 0.065, 0.026, RAGS[[1, 3, 2, 4][i]], 8); // 几条布当防滑
  };
  // 绒布条：两层布缝在一起那么厚，边是圆的，头也是圆的。path 是中线，w 半宽，t 半厚
  const tubeStrip = (g, path, w, t, c, n = 18, roll = 0, side = null) => {
    const K = lite ? 6 : 10, L0 = resample(path, n), cap = [0, 0.05, 0.2, 0.45, 0.75], R1 = w * 0.95, at = [...cap.map((c) => c * R1), ...Array.from({ length: n - 1 }, (_, i) => R1 + ((L0.len - 2 * R1) * i) / (n - 2)), ...cap.map((c) => L0.len - c * R1).reverse()], L = at.map((d) => { const q = clamp(d / L0.len, 0, 1) * n, i = min(n - 1, floor(q)), f = q - i; return [0, 1, 2].map((e) => lerp(L0[i][e], L0[i + 1][e], f)); }), pos = [], uv = [], id = []; const len = L0.len; n = L.length - 1; let u = 0; const F0 = new Vector3(), R = new Vector3(), U = new Vector3();
    for (let i = 0; i <= n; i++) {
      const p = L[i], a = L[max(0, i - 1)], b = L[min(n, i + 1)], e = min(at[i], len - at[i]) / R1, round1 = max(0.02, sqrt(max(0, 1 - (1 - min(1, e)) ** 2))); if (i) u += hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1], p[2] - L[i - 1][2]);
      F0.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); side ? R.set(...side) : R.set(F0.z, 0, -F0.x).normalize(); U.crossVectors(F0, R); if (!side && U.y < 0) U.negate(); const q = roll * sin(i * 0.5 + roll * 9), cr = cos(q), sr = sin(q);
      for (let k = 0; k <= K; k++) { const h = (k / K) * 2 * PI, cc = cos(h), ss = sin(h), x = sign(cc) * abs(cc) ** 0.7 * w * round1, y = sign(ss) * abs(ss) ** 0.85 * t * round1 ** 0.6, xx = x * cr - y * sr, yy = x * sr + y * cr; pos.push(p[0] + R.x * xx + U.x * yy, p[1] + U.y * yy, p[2] + R.z * xx + U.z * yy); uv.push(u * 0.75, (k / K) * w * 3); if (i < n && k < K) { const A = i * (K + 1) + k, B = A + K + 1; id.push(A, A + 1, B, A + 1, B + 1, B); } }
    }
    const b = new BufferGeometry(); b.setAttribute('position', new Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new Float32BufferAttribute(uv, 2)); b.setIndex(id); b.computeVertexNormals(); const N = b.attributes.normal, V = new Vector3(), W = new Vector3(); for (let i = 0; i <= n; i++) { const A = i * (K + 1), B = A + K; V.fromBufferAttribute(N, A).add(W.fromBufferAttribute(N, B)).normalize(); N.setXYZ(A, V.x, V.y, V.z); N.setXYZ(B, V.x, V.y, V.z); }
    return add(g, stain(b, c, (rnd() - 0.5) * 0.05, false), fleece);
  };
  // 铺：记着每个地方堆到多高，后来的搭在先来的上面，中间悬空的地方抹平；窝心和进出的路压到 fill，边上堆高
  const strips = (g) => {
    const [a, b] = DR.x, x0 = a + 0.12, x1 = b - 0.12, z0 = 0.3, z1 = DR.z[1] - 0.12, S = 0.06, nx = ceil((x1 - x0) / S), nz = ceil((z1 - z0) / S), G = new Float32Array((nx + 1) * (nz + 1)), xm = (a + b) / 2;
    const cap = (x, z) => heap(x, z) + 0.015;
    const under = (x, z) => cap(x, z) - 0.17; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) G[j * (nx + 1) + i] = under(x0 + i * S, z0 + j * S);
    const read = (x, z) => G[clamp(round((z - z0) / S), 0, nz) * (nx + 1) + clamp(round((x - x0) / S), 0, nx)];
    { const m = new PlaneGeometry(x1 - x0 + 0.1, z1 - z0 + 0.2, 26, 26); m.rotateX(-PI / 2); const p = m.attributes.position, uv = m.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + xm, z = p.getZ(i) + (z0 + z1) / 2; p.setXYZ(i, x, under(x, z) + 0.02, z); uv.setXY(i, x * 0.6, z * 0.6); } m.computeVertexNormals(); add(g, stain(m, '#e2b7a2', 0, false), fleece); }
    const N = lite ? 44 : 84;
    for (let i = 0; i < N; i++) {
      const late = i > N * 0.62, w = 0.125 + rnd() * 0.05, t = 0.052 + rnd() * 0.016, len = 1.0 + rnd() * 0.9, n = lite ? 12 : 18; let L, best = 1e9;
      for (let q = 0; q < 7; q++) { // 挑堆得最低的地方放；后面那些沿着窝边绕
        const l = [], turn = (rnd() - 0.5) * 2.6, f = rnd() * 6, near = NESTS[i % 2], r0 = 0.66 + rnd() * 0.3, h0 = rnd() * 6.3; let x = lerp(x0 + 0.2, x1 - 0.2, rnd()), z = lerp(z0 + 0.2, z1 - 0.2, rnd()), h = h0;
        for (let k = 0; k <= n; k++) { if (late) { const e = h0 + ((k / n - 0.5) * len) / r0; x = near[0] + cos(e) * r0 + 0.05 * sin(k * 0.7 + f); z = near[1] + sin(e) * r0 * 0.98 + 0.05 * cos(k * 0.6 + f); } l.push([clamp(x, x0 + w, x1 - w), 0, clamp(z, z0 + w, z1 - w)]); if (!late) { h += (turn + 1.1 * sin(k * 0.45 + f)) / n; x += (sin(h) * len) / n; z += (cos(h) * len) / n; } }
        const s = l.reduce((m, p) => m + read(p[0], p[2]) - under(p[0], p[2]), 0) / n + (late ? 0.3 * rnd() : 0.02 * rnd()); if (s < best) { best = s; L = l; }
      }
      const base = L.map((p, k) => { const e = L[min(n, k + 1)], s = L[max(0, k - 1)], l = hypot(e[0] - s[0], e[2] - s[2]) || 1, ox = ((e[2] - s[2]) / l) * w * 0.7, oz = (-(e[0] - s[0]) / l) * w * 0.7; return min(cap(p[0], p[2]) - 1.9 * t - 0.055 + (0.085 * i) / N, max(read(p[0], p[2]), read(p[0] + ox, p[2] + oz), read(p[0] - ox, p[2] - oz))); }); let y = [...base];
      for (let q = 0; q < 10; q++) y = y.map((v, k) => max(base[k], ((y[k - 1] ?? v) + 2 * v + (y[k + 1] ?? v)) / 4)); L.forEach((p, k) => { p[1] = y[k] + t * 0.8; });
      tubeStrip(g, L, w, t, RAGS[(i * 3 + (i >> 3)) % 8], n, 0.12 * rnd());
      for (let k = 0; k < n * 3; k++) { const e = k / 3, i0 = floor(e), q = e - i0, A = L[i0], B = L[i0 + 1], x = lerp(A[0], B[0], q), z = lerp(A[2], B[2], q), Y = lerp(A[1], B[1], q) + t; for (let p = -2; p <= 2; p++) for (let o = -2; o <= 2; o++) { const xx = x + p * S, zz = z + o * S, d = hypot(p, o) * S; if (d > w) continue; const I = clamp(round((zz - z0) / S), 0, nz) * (nx + 1) + clamp(round((xx - x0) / S), 0, nx); G[I] = max(G[I], Y - 0.4 * t * (d / w) ** 2); } }
    }
    // 搭在边沿上、垂到外面的几条
    const top = DR.brim + 0.1, over = (x, z, sx, sz, down, c, w = 0.1) => { const s = 0.075, P0 = [[-0.25, -0.3], [-0.235, -0.14], [-0.17, 0.02], [-0.03, s], [0.12, 0.03], [0.19, -0.1], [0.17, -down * 0.6], [0.19, -down]]; tubeStrip(g, P0.map(([d, y], i) => [x + sx * d + (sx ? 0 : 0.03 * sin(i * 1.3 + x * 5)), y + top, z + sz * d + (sz ? 0 : 0.03 * sin(i * 1.3))]), w * 1.25, 0.05, c, lite ? 12 : 18, 0, [sz, 0, -sx]); };
    for (const [x, c, l] of [[a + 0.3, 1, 0.6], [a + 0.58, 3, 0.42], [b - 0.32, 2, 0.64], [b - 0.62, 0, 0.36]]) over(x, z1 + 0.13, 0, 1, l, RAGS[c]); over(b - 0.05, 3.02, 1, 0, 0.55, RAGS[4]); over(b - 0.05, 0.98, 1, 0, 0.3, RAGS[6], 0.09);
  };

  // —— 二格 ——  右边侧板上一道拱门，外面是坡道二的小平台
  const second = () => {
    const g = new Group(), y = F[2].y, y1 = F[3].y; shell(g, 2, y, y1, [...SIDE.z, SIDE.high]); shelf(g, 2); lace(g, -OUT, OUT, y - 0.22, FRONT + 0.17); rail(g, [-X, y, FRONT + 0.04], [X, y, FRONT + 0.04], 5); ramp(g, l1);
    const c = (OUT + 8.25) / 2, w = 8.25 - OUT; box(g, w, 0.16, 1.4, board, c, y - 0.08, -4.13); lay(g, felt[1], [OUT, 8.18, -4.78, -3.5], y + 0.04, 0.4); rail(g, [8.2, y, -3.5], [8.2, y, -4.8], 1, { ink: 1 }); rail(g, [OUT + 0.1, y, -4.8], [8.2, y, -4.8], 1, { ink: 1 });
    const { a, b } = l1.ramp, hold = (z, py, len) => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, -0.14); s.quadraticCurveTo(0.2, -0.3, 0.12, -1.1); s.lineTo(0, -1.1); s.closePath(); const e = uvs(new ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 10 })); add(g, e, board, OUT, py, z - 0.07); }; // 托着坡道和平台的木托架，钉在侧板上
    hold(-3.7, y - 0.16, 1.3); hold(-4.6, y - 0.16, 1.3); for (const z of [-1.7, 0.45]) hold(z, a[1] + ((a[2] - z) / (a[2] - b[2])) * (b[1] - a[1]) - 0.1, 1.35);
    frame(g, 0, 5.1, y + 1.6, 0.85, 0.75, 0.02); sconce(g, 0.75, y1 - 1.6); lamps[1] = [0.9, y1 - 1.1, -1.8, 9]; return g;
  };
  // —— 三格 ——  只有右半间有搁板，左边一直通到顶；坡道三底下塞满了书
  const third = () => {
    const g = new Group(), y = F[3].y, y0 = F[2].y, { a, b } = l2.ramp; shell(g, 3, y, TOP); shelf(g, 3, UPPER.x - 0.1); lace(g, UPPER.x - 0.1, OUT, y - 0.22, FRONT + 0.17); rail(g, [UPPER.x, y, FRONT + 0.04], [X, y, FRONT + 0.04], 3); rail(g, [UPPER.x, y, FRONT + 0.04], [UPPER.x, y, -3.42], 2);
    panel(g, board, UPPER.x, -3.45, FRONT, y0, y - SLAB, [...UPPER.hole, UPPER.high]); box(g, T, y - 0.36 - y0, -3.45 - BACK, board, UPPER.x, (y0 + y - 0.36) / 2, (BACK - 3.45) / 2); ramp(g, l2, true);
    for (let x = a[0] + 1.25, i = 0; x < UPPER.x - 0.2; i++) { const w = min(0.24 + rnd() * 0.2, UPPER.x - 0.12 - x), h = ((x - a[0]) * (y - y0)) / (b[0] - a[0]) - 0.1 - [0.04, 0.3, 0.12, 0.2][i % 4]; if (w < 0.15) break; stand(g, x + w / 2, y0 + 0.02, -3.56 - (i % 3) * 0.05, w - 0.015, min(h, 2.55), 1.1, CLOTHS[(i * 3 + 1) % 8], i % 3); x += w; }
    frame(g, 2, -4.6, 8.85, 1.05, 1.0, 0.02); frame(g, 3, -2.85, 9.75, 0.75, 0.75, -0.03); { let x = 1.75; for (const [i, [w, h]] of [[0.34, 1.05], [0.26, 0.85], [0.36, 0.95], [0.24, 0.8], [0.3, 0.9]].entries()) { stand(g, x + w / 2, y + 0.02, -3.92, w - 0.015, h, 0.8, CLOTHS[(i * 5 + 2) % 8], i % 3); x += w; } } sconce(g, 2.5, TOP - 1); lamps[2] = [2.6, TOP - 0.8, -1.6, 9]; return g;
  };
  // —— 顶 ——  线脚、一串小灯，上面倒扣一本打开的大书。从顶板算起
  // 倒扣着的打开的书：书脊在 cx，两边各铺开 W，高 H，从 z0 往前 D 深。cover 书皮和书脊的颜色
  const tome = (g, cx, y, z0, W, H, D, [skinCol, spine]) => {
    const u = H / 2.3; for (const s of [-1, 1]) {
      const layer = (t0, t1, w, inset, c) => { const q = new Shape(), pt = (k, t) => { const u = k * w; return [s * (u + 0.05), max(0.0, (H - t) * (1 - u / W) + (0.3 + 0.1 * t) * sin((u / W) * PI) * 0.62 * (H / 2.3) - t * 0.15 * (u / W))]; }; const N = 16; for (let i = 0; i <= N; i++) { const [px, py] = pt(i / N, t0); i ? q.lineTo(px, py) : q.moveTo(px, py); } for (let i = N; i >= 0; i--) { const [px, py] = pt(i / N, t1); q.lineTo(px, max(0, py)); } q.closePath(); add(g, stain(new ExtrudeGeometry(q, { depth: D - inset * 2, bevelEnabled: false }), c), dyed, cx, y, z0 + inset); };
      layer(0, 0.15 * u, W, 0, skinCol); for (let i = 0; i < 5; i++) layer((0.15 + i * 0.1) * u, (0.25 + i * 0.1) * u, W - (0.16 + i * 0.03) * u, (0.12 + (i % 2) * 0.02) * u, i % 2 ? '#e2d0a8' : '#f6ebd0');
    }
    { const r = 0.42 * u, e = new CylinderGeometry(r, r, D + 0.02, 20, 1, false, -PI / 2, PI); e.rotateX(PI / 2); e.scale(1, 0.42, 1); e.computeVertexNormals(); add(g, stain(e, spine), dyed, cx, y + H - 0.1 * u, z0 + D / 2); }
  };
  let bulbs = null, dusk = 0, lit = 1, glowTo = 1;
  const crown = () => {
    const g = new Group(), dep = FRONT - BACK + 0.2, zc = (FRONT + BACK) / 2 - 0.05; box(g, 2 * OUT + 0.06, 0.42, dep + 0.08, paint, 0, 0.21, zc); box(g, 2 * OUT + 0.26, 0.1, dep + 0.28, paint, 0, 0.46, zc + 0.02); box(g, 2 * OUT + 0.5, 0.1, dep + 0.52, board, 0, 0.56, zc + 0.04);
    box(g, 1.5, 0.3, 0.03, brass, 0, 0.23, FRONT + 0.16); block(g, 1.36, 0.19, 0.012, '#f7ecd6', 0, 0.23, FRONT + 0.182); lie(g, -5.85, 0.61, -0.9, 1.7, 1.25, 0.26, '#d9a441', 0.12); lie(g, -5.8, 0.87, -0.95, 1.45, 1.1, 0.2, '#5e7688', -0.1); lie(g, 5.95, 0.61, -1.1, 1.5, 1.2, 0.3, '#f0e0c2', -0.15); lace(g, -OUT - 0.05, OUT + 0.05, 0.02, FRONT + 0.17);
    const y = 0.61, W = 4.7, H = 2.3, z0 = -4.3, D = 4.95; // 大书
    tome(g, 0, y, z0, W, H, D, ['#a94e3b', '#974433']);
    // 丝带书签从书脊里垂下来
    { const Q = [], I = [], L = [[H - 0.75, -0.1], [H - 0.85, 0.02], [H - 1.2, 0.1], [0.4, 0.45], [0.03, 0.62], [0.0, 0.74], [-0.2, 0.82], [-1.0, 0.84]], w = 0.13; L.forEach(([p, z], i) => { for (const s of [-1, 1]) Q.push(1.3 + s * w + 0.05 * sin(i), y + p - (i === L.length - 1 && s > 0 ? 0.16 : 0), z0 + D - 0.35 + z); if (i < L.length - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }); const b = new BufferGeometry(); b.setAttribute('position', new Float32BufferAttribute(Q, 3)); b.setAttribute('uv', new Float32BufferAttribute(new Float32Array((Q.length / 3) * 2), 2)); b.setIndex(I); b.computeVertexNormals(); add(g, both(b), tassel); }
    const N = 26, on = (t) => [(t - 0.5) * 2 * (OUT + 0.1), 0.44 - 0.17 * abs(sin(t * 7 * PI)), FRONT + 0.36], m = new Matrix4(); tube(g, Array.from({ length: 99 }, (_, i) => on(i / 98)), 0.012, cord, 120); bulbs = new InstancedMesh(dress.bulb ? dress.bulb() : new SphereGeometry(0.075, 10, 8), fairy, N); for (let i = 0; i < N; i++) { const [x, yy, z] = on((i + 0.5) / N); bulbs.setMatrixAt(i, m.makeTranslation(x, yy - 0.075, z)); } g.add(bulbs); wire(true); return g;
  };
  // 灯串：从中间往两边一颗颗亮
  const cold = new Color('#cdbb98'), warm = new Color('#fff3d6'), hot = new Color(), one = new Color(), none = new Color(1, 1, 1);
  function wire(force) { if (!bulbs || (!force && lit === glowTo && wire.at === round(dusk * 50))) return; wire.at = round(dusk * 50); const N = bulbs.count; hot.copy(warm).multiplyScalar(1 + 1.6 * dusk); for (let i = 0; i < N; i++) bulbs.setColorAt(i, one.lerpColors(cold, hot, clamp(lit * (N / 2 + 1) - abs(i + 0.5 - N / 2), 0, 1) * (0.55 + 0.45 * dusk)).multiply(dress.tint ? dress.tint(i) : none)); bulbs.instanceColor.needsUpdate = true; }

  // —— 搭和拆 ——
  let n = 0, parts = [], plan = [], shown = null, whole = [];
  const put = (g, base) => { const L = [g.userData.lamp, g.userData.lamp0].filter(Boolean); bake(g, skin); g.userData.lamps = L; return { g, base, y: 0, m: null, gone: false }; };
  const relamp = () => { for (const p of parts) { for (const w of p.g.children.filter((o) => o.userData.lamp)) { p.g.remove(w); w.traverse((o) => o.geometry?.dispose()); } if (dress.shade) for (const q of p.g.userData.lamps) { const w = lampOf({ userData: { lamp: q } }); w.userData.lamp = q; for (const o of [...w.children]) { const one = join([[o, 0, 7]], skin); w.add(one); } p.g.add(w); } } if (bulbs) { bulbs.geometry.dispose(); bulbs.geometry = dress.bulb ? dress.bulb() : new SphereGeometry(0.075, 10, 8); wire(true); } };
  // 四组接成两大块：不透明的一块、透明板一块。每组升多高告诉着色器，提走的那组沉到看不见的地方
  const weld = () => { const S = [], G = [], keepShade = dress.shade; dress.shade = null; parts.forEach((p, i) => { for (const m of [...p.g.children]) if (m.isMesh && !m.isInstancedMesh) (m.material === skin.mat ? S : G).push([m, p.base, i]); for (const q of p.g.userData.lamps) { const w = lampOf({ userData: { lamp: q } }); for (const m of [...w.children]) S.push([m, p.base, 4 + min(i, 2)]); } }); dress.shade = keepShade; S[0][0].castShadow = true; whole = [join(S, skin), join(G, skin)]; root.add(...whole); if (dress.shade) relamp(); };
  const settle = () => { const R = skin.u.uRise.value; for (let i = 0; i < 7; i++) { const p = parts[i > 3 ? i - 4 : i]; R[i] = !p || !p.g.visible || (i > 3 && dress.shade) ? -900 : p.y; } R[7] = 0; };
  // 一格左边的侧板：平时是实的，旁边靠了小书架就换成开了门洞的那块
  let doors = [], wide = false; const door = (k) => { const [y0, y1] = [F[1].y, topOf(k > 2 ? 2 : k)]; doors = [null, [NOOK.door - NOOK.half, NOOK.door + NOOK.half, NOOK.high]].map((hole) => { const g = new Group(); left(g, y0, y1, hole); bake(g, skin); const m = join([[g.children[0], 0, 7]], skin); root.add(m); return m; }); hang(); }, hang = () => { if (doors.length) { doors[0].visible = !wide; doors[1].visible = wide; } };
  // 给侧屋用的料和小零件，见 porch-book.js。weld：把一组接成一块（第 7 格永远不升不降），墙上的灯一起接进去
  const kit = { skin, paint, board, paper, felt, dyed, brass, rule, cord, glass, string, fairy, cloths: CLOTHS, stain, block, lie, stand, panel, lay, rail, lace, frame, sconce, knob, tome, dress: () => dress, weld(g) { const L = g.userData.lamp; bake(g, skin); if (L) for (const m of [...lampOf({ userData: { lamp: L } }).children]) g.add(m); const S = g.children.filter((m) => m.material === skin.mat), G = g.children.filter((m) => m.material === glass); S.sort((a, b) => b.castShadow - a.castShadow); for (const L of [S, G]) if (L.length) g.add(join(L.map((m) => [m, 0, 7]), skin)); return g; } };
  const clear = () => { for (const m of doors) { root.remove(m); m.geometry.dispose(); } doors = []; for (const p of parts) { root.remove(p.g); p.g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } for (const m of whole) { root.remove(m); m.geometry.dispose(); } whole = []; parts = []; bulbs = null; lamps = []; };
  const make = (k) => {
    while (paintOne()); clear(); n = k; root.visible = true; reseed(7741); parts.push(put(ground(k), 0)); if (k > 2) parts.push(put(second(), 0)); if (k > 3) parts.push(put(third(), 0)); parts.push(put(crown(), topOf(k)));
    for (const p of parts) { root.add(p.g); p.g.position.y = p.base; } weld(); door(k); settle(); room.table.visible = room.flat.visible = false; sunlight();
    if (!soil) { const S = P.solidsOf(0, 2); room.floor.geometry = soil = yard(); room.door = (x, z) => S.some((s) => abs(x - s.x) < s.w + 0.06 && abs(z - s.z) < s.d + 0.06); room.sweep(); }
  };
  // 太阳低一点、正一点，照得进格子里；拆掉时放回原样
  const { sun, branch } = room, cam = sun.shadow.camera, kept = { sun: sun.position.clone(), aim: sun.target.position.clone(), cam: { ...cam }, branch: branch.position.clone(), fog: scene.fog };
  const sunlight = () => { const c = topOf(n) + 1, dir = new Vector3(-6.2, 8, 11).normalize(), S = wide ? 15.4 : n > 3 ? 12.8 : 11.4; sun.target.position.set(wide ? -2 : 0.6, c * 0.42, 0.5); sun.position.copy(sun.target.position).addScaledVector(dir, 26); Object.assign(cam, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 52 }); cam.updateProjectionMatrix(); branch.position.copy(sun.target.position).addScaledVector(dir, 18).add(new Vector3(-3, 1.4, 0)); branch.scale.setScalar(1.5); scene.fog ||= new Fog(0x8a6442, 60, 140); };
  const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t, both2 = (t) => t * t * (3 - 2 * t), move = (p, y, dur, wait = 0, ease = both2, end) => { p.g.visible = true; p.m = { a: p.y, b: y, t: -wait, dur, ease, end }; };
  const finish = () => { for (let k = 0; k < 40 && (plan.length || parts.some((p) => p.m) || lit !== glowTo); k++) api.update(0, 0.5, dusk); }, partOf = (lv) => parts[at[lv]];
  const fogDay = new Color('#b98a5c'), fogNight = new Color('#2a1c13');

  const api = {
    root, lift: LIFT, glim: lights, kit, side(on) { if (on === wide) return; wide = on; hang(); if (n) sunlight(); },
    look: null, get n() { return n; }, get parts() { return parts; }, get busy() { return plan.length > 0 || parts.some((p) => !!p.m); }, get bulbs() { return bulbs; }, get lit() { return lit; },
    get lamps() { return parts.flatMap((p) => (p.g.visible ? p.g.userData.lamps.map(({ p: [x, y, z] }) => { return [x, y - 0.18 + p.y, z]; }) : [])); }, // 给 grade.js：灯在哪儿
    // 搭到 k 块地（2、3、4）。grow：上面的先提起来，新的一格落下来，再盖上顶；land(l) 落稳一块叫一次，顶是 k。返回要几秒
    build(k, how = {}) {
      if (api.busy) finish(); k = clamp(k, 2, F.length); shown = null; if (k === n) return 0; const was = n;
      if (!how.grow || how.still || !was) { make(k); lit = glowTo = 1; wire(true); if (how.grow && !how.still) { const top = parts.at(-1); let t = 0.1; lit = glowTo = 0; wire(true); for (let i = 1; i < parts.length; i++) { const p = parts[i], l = i === parts.length - 1 ? k : i + 1; p.y = 15; p.g.position.y = p.base + p.y; move(p, 0, 0.85, t, out, () => { if (p === top) glowTo = 1; how.land?.(l); }); t += 0.45; } return t + 1.2; } return 0; }
      const swap = () => { make(k); lit = glowTo = 0; wire(true); let t = 0; for (let l = was; l < k; l++) { const p = partOf(l); p.y = 15; move(p, 0, 0.9, t, out, () => how.land?.(l)); t += 0.45; } const top = parts.at(-1); top.y = k < was ? 15 : 9; move(top, 0, 0.75, t + 0.2, out, () => { glowTo = 1; how.land?.(k); }); for (const p of parts) p.g.position.y = p.base + p.y; };
      for (let i = min(at[min(k, was) - 1] + 1, parts.length - 1); i < parts.length; i++) move(parts[i], 9, 0.45, 0, inn); plan.push([0, (e) => { if (e < 0.46) return false; swap(); return true; }]); return 0.46 + 0.45 * max(0, k - was) + 0.95 + 0.7;
    },
    skip: finish,
    // 先备料：一回画一张贴图，都好了再编着色器
    prime(compile) { if (made < PAINTS.length) { paintOne(); return true; } const was = root.visible, old = scene.fog; root.visible = true; scene.fog ||= new Fog(0x8a6442, 60, 140); let tmp = null; if (!n) { tmp = new Group(); box(tmp, 1, 1, 1, paint, 0, 0, 0); box(tmp, 1, 1, 1, glass, 0, 0, 0); bake(tmp, skin); const L = [...tmp.children].map((m) => join([[m, 0, 0]], skin)); tmp.add(...L); root.add(tmp); } try { compile?.(); } finally { if (tmp) { root.remove(tmp); tmp.traverse((o) => o.geometry?.dispose()); } root.visible = was; scene.fog = old; } return false; },
    // 布置哪一块就把上面的提走；null 放回来。小院和一格在同一组里
    show(l = null, still) { if (l === shown) return; shown = l; if (api.busy) finish(); parts.forEach((p, i) => { const gone = l !== null && i > at[l]; if (gone === p.gone) return; p.gone = gone; if (still) { p.y = gone ? LIFT : 0; p.g.position.y = p.base + p.y; p.g.visible = !gone; } else move(p, gone ? LIFT : 0, 0.35, 0, gone ? inn : out, gone ? () => { p.g.visible = false; } : null); }); },
    rise: (l) => partOf(l)?.y || 0, seen: (l) => l < n && !!partOf(l)?.g.visible,
    update(t, dt, d, sky, litTo) { const on1 = litTo || (() => d); // 灯亮到几成，见 house.js
      dusk = on1(0.7); if (!n) return; for (const q of [...plan]) { q[0] += dt; if (q[1](q[0])) plan = plan.filter((o) => o !== q); }
      for (const p of parts) if (p.m) { const m = p.m; m.t += dt; const e = clamp(m.t / m.dur, 0, 1); p.y = lerp(m.a, m.b, m.ease(e)); p.g.position.y = p.base + p.y; if (e === 1) { p.m = null; m.end?.(); } }
      settle(); if (lit !== glowTo) { lit = glowTo > lit ? min(glowTo, lit + dt / 0.8) : glowTo; wire(true); } else wire();
      const l = shown ?? api.look; lights.forEach((p, i) => {
        const solo = lights.length < 2, all = solo && l === null, k = solo ? [3, 0, 1, 2][min(l ?? 0, n - 1)] : i, q = all ? [0.5, topOf(n) * 0.55, 4.6, 26] : lamps[k], g = parts[k === 3 ? 0 : k], ok = q && (all || (g && !g.gone)); if (q) { p.position.set(q[0], q[1] + (all ? 0 : g?.y || 0), q[2]); p.distance = q[3]; }
        const on = 1.5 + 10.5 * on1(lights.length > 1 ? (0.5 * i) / lights.length : 0); p.intensity = MathUtils.damp(p.intensity, ok ? on * (all ? 2.4 : k === 3 ? 0.34 : 0.9) : 0, 9, dt); });
      skin.u.uGlow.value.set('#ffb75a').multiplyScalar(0.35 + 1.0 * on1(0.1)); skin.u.uBulb.value.set('#ffe6b8').multiplyScalar(0.6 + 1.6 * on1(0.1)); room.fill.intensity = 0.5 - 0.34 * d; if (scene.fog) scene.fog.color.lerpColors(fogDay, fogNight, d);
      veilMat.opacity = MathUtils.damp(veilMat.opacity, shown > 1 ? 0.25 : 0, 10, dt); veil.visible = veilMat.opacity > 0.004; if (shown > 1) veil.position.y = F[shown].y - SLAB - 0.32;
    },
    // 给 looks.js 挂东西：parts 按第几块地排，原点在那块地的楼面上；hang 是 [第几块, 从 x, 到 x, 高, 垂几下]
    mount(k = n) { const hooks = F.slice(0, k).map((f, l) => { const p = partOf(l).g; let h = p.children.find((o) => o.userData.hook === l); if (!h) { h = new Group(); h.userData.hook = l; h.position.y = f.y; p.add(h); } return h; }); return { n: k, parts: [...hooks, parts.at(-1).g], string, hang: k > 2 ? [[2, -X + 0.2, X - 0.2, 2.6, 4]] : [[1, MIDDLE.x + 0.2, X - 0.2, 3.3, 3]], extra() {}, lights(d, plain) { dress = plain ? { shade: null, bulb: null, tint: null } : { ...d }; relamp(); }, bulbsAt() { const m = new Matrix4(), v = new Vector3(); return Array.from({ length: bulbs.count }, (_, i) => { bulbs.getMatrixAt(i, m); return v.setFromMatrixPosition(m).toArray(); }); }, ripple() { lit = 0; glowTo = 1; } }; },
    // 别的东西放哪儿：wide 电脑，tall 竖屏。a 朝向，k 大小
    anchors(k = n) {
      const same = (o) => ({ wide: o, tall: o }); return { shelf: { wide: { x: -9.6, y: -0.5, z: 5.6, a: 0.5, k: 1 }, tall: { x: -4.1, y: -0.5, z: 9.1, a: 0.24, k: 0.86 } }, wall: same({ x: 0.05, y: F[1].y + 1.5, z: BACK, a: 0, k: 0.8 }), // 一格当中的后墙，隔板和跑轮之间空着的那段
        parcel: { wide: { x: 1.2, y: 0, z: YARD[3] - 1.6, a: 0, k: 1 }, tall: { x: 0.4, y: 0, z: YARD[3] - 1.6, a: 0, k: 1 } }, scale: { wide: { x: 9.9, y: -0.5, z: 6.4, a: -0.3, k: 1 }, tall: { x: 3.2, y: -0.5, z: 9.7, a: -0.1, k: 0.9 } } };
    },
    ground: { height: (x, z) => floorHeight(x, z) - 0.03, litter: false, tray: false },
    dispose() { clear(); if (soil) { room.floor.geometry = flatGeo; soil.dispose(); } scene.remove(root); stage.traverse((o) => o.geometry?.dispose()); veil.geometry.dispose(); skin.dispose(); for (const m of own) m.dispose(); for (const p of lights) p.dispose(); room.table.visible = room.flat.visible = true; sun.position.copy(kept.sun); sun.target.position.copy(kept.aim); for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) cam[k] = kept.cam[k]; cam.updateProjectionMatrix(); branch.position.copy(kept.branch); branch.scale.setScalar(1); scene.fog = kept.fog; },
  };
  return api;
}

// 反面也看得见：再来一份翻过来的
function both(g) { const p = g.attributes, n = p.position.count, x = g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i), out = new BufferGeometry(); for (const k of Object.keys(p)) { const { array: a, itemSize: s } = p[k], b = new Float32Array(a.length * 2); b.set(a); b.set(k === 'normal' ? a.map((v) => -v) : a, a.length); out.setAttribute(k, new BufferAttribute(b, s)); } const y = []; for (let i = 0; i < x.length; i += 3) y.push(x[i] + n, x[i + 2] + n, x[i + 1] + n); out.setIndex([...x, ...y]); return out; }
// 折线按长度均匀取 n+1 点，拐角顺过去
function resample(P, n) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const len = L.at(-1), out = []; let k = 0; for (let i = 0; i <= n; i++) { const u = (i / n) * len; while (k < P.length - 2 && L[k + 1] < u) k++; const t = clamp((u - L[k]) / (L[k + 1] - L[k] || 1), 0, 1), a = P[max(0, k - 1)], b = P[k], c = P[k + 1], d = P[min(P.length - 1, k + 2)]; out.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3))); } out.len = len; return out; }
// 沿一条线铺的扁木条（门洞的边）：half 沿 x 的半宽，r 厚
class TubeStrip extends BufferGeometry {
  constructor(P, half, r) {
    super(); const pos = [], uv = [], id = []; let u = 0;
    P.forEach(([x, y, z], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[1] - a[1], b[2] - a[2]) || 1, ny = -(b[2] - a[2]) / l, nz = (b[1] - a[1]) / l; if (i) u += hypot(y - P[i - 1][1], z - P[i - 1][2]); for (const [s, k] of [[-1, 0.2], [-1, -1], [1, -1], [1, 0.2]]) { pos.push(x + s * half, y + ny * r * k, z + nz * r * k); uv.push(u * 0.35, s * 0.05); } if (i < P.length - 1) for (let q = 0; q < 4; q++) { const e = i * 4 + q, f = i * 4 + ((q + 1) % 4); id.push(e, e + 4, f, f, e + 4, f + 4); } });
    this.setAttribute('position', new Float32BufferAttribute(pos, 3)); this.setAttribute('uv', new Float32BufferAttribute(uv, 2)); this.setIndex(id); this.computeVertexNormals();
  }
}

// —— 贴图 ——
// 刷了好多年的漆：底下的木头从边边角角透出来一点
function oldPaint() {
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#7b998d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const y = rnd() * h; g.strokeStyle = i % 2 ? 'rgba(255,255,245,.07)' : 'rgba(40,70,64,.07)'; g.lineWidth = 1 + rnd() * 3; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + sin(x / 82 + i) * 2); g.stroke(); }
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, l = 4 + rnd() * 18; g.fillStyle = `rgba(190,140,92,${0.18 + rnd() * 0.3})`; g.beginPath(); g.ellipse(x, y, l, 0.8 + rnd() * 1.6, 0, 0, 7); g.fill(); }
  });
}
// 墙纸：小枝条、小圆点、小星星
function wallpaper(base, a, b, kind) {
  return canvas(256, 256, (g, w) => {
    g.fillStyle = base; g.fillRect(0, 0, w, w); const at = [[32, 32], [96, 96], [160, 32], [224, 96], [32, 160], [96, 224], [160, 160], [224, 224]];
    for (const [i, [x, y]] of at.entries()) { g.save(); g.translate(x, y); g.rotate(kind === 1 ? (i % 2 ? 0.5 : -0.5) : i); g.globalAlpha = 0.75;
      if (kind === 1) { g.strokeStyle = a; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 15); g.quadraticCurveTo(3, 0, 0, -10); g.stroke(); g.fillStyle = a; for (const [q, r] of [[-1, 6], [1, 0], [-1, -5]]) { g.beginPath(); g.ellipse(q * 6, r, 6, 2.8, q * 0.6, 0, 7); g.fill(); } g.fillStyle = b; g.beginPath(); g.arc(0, -13, 4.6, 0, 7); g.fill(); }
      else if (kind === 2) { g.fillStyle = i % 2 ? a : b; for (let k = 0; k < 5; k++) { const q = (k / 5) * 6.283; g.beginPath(); g.ellipse(cos(q) * 6, sin(q) * 6, 4.6, 3.4, q, 0, 7); g.fill(); } g.fillStyle = base; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill(); }
      else { g.fillStyle = b; g.beginPath(); for (let k = 0; k < 10; k++) { const q = (k / 10) * 6.283, r = k % 2 ? 4 : 9.5; g.lineTo(cos(q) * r, sin(q) * r); } g.closePath(); g.fill(); }
      g.restore(); }
  });
}
// 木直尺：一边刻度，每 10 厘米一个数。一张四行，每行 22.5 厘米，接着往下数
function ruler() {
  return canvas(512, 512, (g, w) => {
    const H = 128, px = w / 22.5; for (let r = 0; r < 4; r++) { const y0 = r * H; g.save(); g.beginPath(); g.rect(0, y0, w, H); g.clip(); g.fillStyle = '#ecc98a'; g.fillRect(0, y0, w, H); for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(150,95,45,.13)'; g.lineWidth = 1 + rnd() * 1.4; const y = y0 + rnd() * H; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = '#5a3a22'; g.font = '700 23px Georgia, serif'; g.textAlign = 'center'; for (let c = Math.floor(r * 22.5); c <= (r + 1) * 22.5; c++) { const x = (c - r * 22.5) * px, l = c % 10 ? (c % 5 ? 13 : 20) : 28; g.fillRect(x - 0.9, y0 + H - l, 1.8, l); if (c && c % 10 === 0) g.fillText(c, x + 19, y0 + H - 9); } g.restore(); }
  });
}
const E = (g) => (x, y, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
// 四张小画，两行两列：瓜子、小雏菊、月亮下的老鼠、一块奶酪
function pictures() {
  return canvas(512, 512, (g) => {
    const e = E(g), tile = (i, bg, f) => { g.save(); g.translate((i % 2) * 256, (i >> 1) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = '#fbf3e2'; g.fillRect(0, 0, 256, 256); g.fillStyle = bg; g.fillRect(26, 26, 204, 204); g.translate(128, 128); f(); g.restore(); };
    tile(0, '#dfe3c8', () => { g.rotate(0.35); g.fillStyle = '#4d4038'; g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(62, 20, 0, 66); g.quadraticCurveTo(-62, 20, 0, -70); g.fill(); g.strokeStyle = '#f3e8d2'; g.lineWidth = 7; for (const x of [-15, 0, 15]) { g.beginPath(); g.moveTo(x * 0.3, -44); g.quadraticCurveTo(x * 1.4, 10, x * 0.6, 48); g.stroke(); } });
    tile(1, '#e9c4ac', () => { g.strokeStyle = '#7f9468'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-10, 50, 4, 100); g.stroke(); for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283; e(cos(a) * 36, -18 + sin(a) * 36, 24, 12, a, '#fffaf0'); } e(0, -18, 19, 19, 0, '#e0a63f'); });
    tile(2, '#5e7688', () => { e(40, -48, 26, 26, 0, '#f8e7b4'); e(50, -54, 24, 24, 0, '#5e7688'); e(0, 90, 150, 50, 0, '#46596a'); e(-14, 36, 42, 30, 0, '#efe2cc'); e(28, 18, 24, 20, 0.3, '#efe2cc'); e(16, -4, 13, 13, 0, '#e0b7a4'); e(38, 16, 3.5, 3.5, 0, '#30241d'); e(52, 25, 4, 4, 0, '#d98f86'); g.strokeStyle = '#e0b7a4'; g.lineWidth = 6; g.beginPath(); g.moveTo(-54, 44); g.quadraticCurveTo(-92, 40, -84, 4); g.stroke(); });
    tile(3, '#cfdad0', () => { g.fillStyle = '#e8b851'; g.beginPath(); g.moveTo(-72, 14); g.lineTo(58, -42); g.quadraticCurveTo(76, -20, 72, 14); g.closePath(); g.fill(); g.fillStyle = '#f3cf78'; g.fillRect(-72, 14, 144, 44); for (const [x, y, r] of [[-34, 38, 10], [18, 32, 13], [50, 44, 7], [20, -8, 8]]) e(x, y, r, r * 0.85, 0, '#cf983a'); });
  });
}
// 画册的封面：草地上一只圆滚滚的老鼠抱着瓜子。画布横着被压窄了，画的时候先摆正
function cover() {
  return canvas(512, 512, (g) => {
    g.fillStyle = '#5e7688'; g.fillRect(0, 0, 512, 512); g.scale(1, 0.59); const H = 868, e = E(g); g.strokeStyle = '#e9c987'; g.lineWidth = 7; g.strokeRect(26, 26, 460, H - 52); g.fillStyle = '#f7ecd6'; g.fillRect(54, 60, 404, 170); g.fillStyle = '#8c5a48'; g.font = '700 74px "Kaiti SC", KaiTi, STKaiti, serif'; g.textAlign = 'center'; g.fillText('一粒瓜子', 256, 170);
    g.save(); g.beginPath(); g.rect(54, 262, 404, H - 330); g.clip(); g.fillStyle = '#e9d6a8'; g.fillRect(54, 262, 404, 620); e(380, 350, 46, 46, 0, '#f6c66a'); e(256, 850, 330, 190, 0, '#8fa577'); e(256, 640, 118, 130, 0, '#b98f6d'); e(256, 676, 78, 88, 0, '#f3e4cc'); e(256, 500, 88, 78, 0, '#b98f6d'); for (const s of [-1, 1]) { e(256 + s * 72, 436, 40, 42, 0, '#b98f6d'); e(256 + s * 72, 440, 26, 28, 0, '#e7b5a5'); e(256 + s * 34, 496, 10, 12, 0, '#2f231d'); e(256 + s * 60, 752, 40, 18, 0, '#e7b5a5'); e(256 + s * 40, 630, 20, 16, s * 0.5, '#e7b5a5'); } e(256, 526, 11, 8, 0, '#d98f86'); g.fillStyle = '#4d4038'; g.beginPath(); g.moveTo(256, 580); g.quadraticCurveTo(300, 650, 256, 690); g.quadraticCurveTo(212, 650, 256, 580); g.fill(); g.restore();
  });
}
