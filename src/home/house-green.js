// 玻璃花房：白木框、尖拱玻璃顶、花砖地、回廊和花台。尺寸全从 plan（plans/green.js）来，接口见 houses/PLAN.md 第 3 节
// 一层一组：0 花圃（带到齐檐的框，桌上的盆盆罐罐也在里头）、1 回廊、2 花台，最后一组是拱顶。
// 一组里木头和陶一次画完，叶子一次，玻璃一次。朝你的那面玻璃几乎看不见，前面也没有横木，不挡脸
import { BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Shape, ShapeGeometry, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { add, box, cyl, materials, tube } from './furniture.js';
import { Leaves, can, coat, flowerBox, pot, varnish, vine } from './green-props.js';
import { dyed } from './looks.js';
import { BACK, OUT, WALL as T, WING, X, arch, ridgeOf, springOf } from './plans/green.js';
import { setting, weld } from './stage.js';
import { canvas, gingham, reseed, rnd } from './textures.js';

const { hypot, sin, cos, tan, atan2, PI, max, min, abs, round, ceil } = Math, { clamp, lerp } = MathUtils;
// 别的东西放哪儿：wide 电脑，tall 竖屏；a 朝向，k 大小。四面玻璃没有墙，木架先不挂。纸箱搁在右前角外头的桌上，那儿里面有落脚的空地
const same = (o) => ({ wide: o, tall: o }), ANCHORS = {
  shelf: { wide: { x: -9.7, y: -0.5, z: 3.4, a: 0.5, k: 0.9 }, tall: { x: -0.5, y: -0.5, z: 7.3, a: 0.16, k: 0.86 } }, wall: null,
  parcel: same({ x: 6.5, y: -0.5, z: 6, a: PI, k: 1 }), scale: { wide: { x: 0.6, y: -0.5, z: 7, a: 0.1, k: 1 }, tall: { x: 2.4, y: -0.5, z: 7.3, a: -0.1, k: 0.9 } },
};
const LIFT = 3.6, ZB = BACK - T / 2, ZF = 4.83, SIDE = X + T / 2, MID = 0.98, GATE = [WING.door - WING.half - 0.1, WING.door + WING.half + 0.1]; // GATE：右墙上通小花房的门洞。MID：拱顶盖到这儿，再往前只剩门脸那一道拱

export function createGreen(scene, room, { plan: P, lite = false } = {}) {
  const LV = P.floors.map((f) => ({ ...f, poly: f.area.poly })), RAMPS = P.links.map((l) => ({ ...l.ramp, w: l.w })), SLAB = P.slab, MOST = LV.length, POSTS = P.zones.filter((z) => z.key === 'post').map(({ lv, rect: [a, b, c, d] }) => [lv, (a + b) / 2, (c + d) / 2]);
  const M = materials(), root = new Group(), own = []; scene.add(root); reseed(5113);
  const std = (o) => { const m = new MeshStandardMaterial({ roughness: 0.8, ...o }); own.push(m); return m; }, keep = (m) => { own.push(m); return m; };
  // 这几种只当颜色用，搭好以后都并进同一种漆（green-props 的 varnish）
  const white = coat(std({}), '#fbf4e7', 0.62, 0.22), honey = coat(std({}), '#deb67e', 0.74, 1), string = coat(std({}), '#8c7a56', 1);
  const tile = std({ map: tiles(lite ? 512 : 1024), roughness: 0.55 }), dye = (kind, o, map) => { const m = keep(dyed({ roughness: 1 }, map, [1, 1], o)); return room.looks?.own ? room.looks.own(kind, m) : m; };
  const felt = [null, dye('felt', '#d5dbbd', sprig()), dye('loft', '#ecc9b6', gingham('#fbf3e4', '#dd9f88', [15, 6]))]; for (const l of [1, 2]) room.litter?.cloth?.(felt[l], l); // 楼上的布也会脏、会抖干净
  // 玻璃：远的那几面泛一点斜光，朝你的几乎全透。透多少写在点上，一层只画一次；先画它再画鼠，玻璃就不会蒙在鼠脸上
  const glass = keep(new MeshStandardMaterial({ color: 0xeaf6f2, map: streaks(), roughness: 0.12, transparent: true, vertexColors: true, depthWrite: false, side: DoubleSide })), FAR = 0.5, NEAR = 0.24;
  const paper = std({ color: 0xffefd2, emissive: 0xffb75a, emissiveIntensity: 0.3 }), mat = std({ map: weave(), roughness: 1 });
  const bulb = keep(new MeshBasicMaterial({ color: 0xffffff })), veil = keep(new MeshBasicMaterial({ color: 0x1c0f06, transparent: true, opacity: 0, depthWrite: false, fog: false }));

  const stage = setting(room); root.add(stage);
  // 桌上：浇水壶、几只空盆、一盆矮的
  let sided = false; // 右边接着小花房：右墙开门，桌上这几样挪到短廊两边
  const props = (g, L) => {
    if (sided) { can(g, 8.75, -0.5, 3.05, 1, -1.15); for (const [x, z, y, r] of [[8.35, -1.55, -0.5, 0.38], [8.37, -1.57, -0.32, 0.37], [9.05, -2.1, -0.5, 0.33]]) pot(g, x, y, z, r, 0.52, M.coral, M.coral); return; }
    can(g, 10.2, -0.5, 0.6, 1.25, 0.5);
    pot(g, 9.7, -0.5, -3.2, 0.78, 1.3, M.coral); cyl(g, 1.0, 0.92, 0.1, M.ceramic, 9.7, -0.45, -3.2); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46); L.leaf(9.7 + sin(a) * 0.3 * r, 0.7 + 0.5 * (1 - r), -3.2 + cos(a) * 0.3 * r, a, 0.25 + 1.0 * r, 0.85 + 0.35 * rnd() - 0.2 * r, 0.8); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.4, r = 0.25 + 0.45 * rnd(); L.flower(9.7 + sin(a) * r, 1.75 + 0.45 * rnd() - r * 0.4, -3.2 + cos(a) * r, 0.3 + (rnd() - 0.5) * 0.8, 0.5, 0.2, ['#e79a86', '#fff4e4', '#f3c9b8'][i % 3]); }
    for (const [x, z, y, r] of [[8.75, 3.9, -0.5, 0.4], [8.77, 3.88, -0.32, 0.39], [8.74, 3.91, -0.14, 0.38]]) pot(g, x, y, z, r, 0.55, M.coral, M.coral);
  };
  const lights = Array.from({ length: lite ? 1 : MOST }, () => { const p = new PointLight(0xffc98a, 0, 12, 1.5); root.add(p); return p; });
  const shade = new Mesh(new PlaneGeometry(400, 400), veil); shade.rotation.x = -PI / 2; shade.renderOrder = 6; shade.visible = false; root.add(shade);
  let dress = { shade: () => new SphereGeometry(0.26, 22, 16).scale(1, 0.84, 1), bulb: () => new SphereGeometry(0.085, lite ? 7 : 10, lite ? 5 : 8), tint: () => new Color(1, 1, 1) };
  let n = 0, parts = [], bulbs = null, spots = [], shades = [], lit = 1, glowTo = 1, plan = [], shown = null, dusk = 0;

  // —— 零件 ——
  const uvs = (e, k = 0.35) => { const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); return e; };
  // 拱：沿拱线的一条木框，w 宽 d 深。e 往里缩多少
  const rib = (g, z, w, d, { e = 0, from = -1, to = 1, m = white } = {}) => {
    const N = 48, at = (t, q) => { const x = lerp(from, to, t) * SIDE, h = 0.02, x0 = clamp(x - h, -OUT, OUT), x1 = clamp(x + h, -OUT, OUT), dx = x1 - x0, dy = arch(x1) - arch(x0), l = hypot(dx, dy); return [x - (dy / l) * q, arch(x) + (dx / l) * q]; };
    const s = new Shape(); for (let i = 0; i <= N; i++) { const [x, y] = at(i / N, w / 2 - e); i ? s.lineTo(x, y) : s.moveTo(x, y); } for (let i = N; i >= 0; i--) s.lineTo(...at(i / N, -w / 2 - e)); s.closePath();
    return add(g, uvs(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false })), m, 0, 0, z - d / 2);
  };
  // 顺着拱的一片玻璃，从 z0 到 z1
  const vault = (g, z0, z1, m) => { const N = 40, p = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const x = -SIDE + (2 * SIDE * i) / N; for (const z of [z0, z1]) { p.push(x, arch(x), z); u.push(i / N * 3, z / 5); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('uv', new Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); return film(add(g, q, glass), m); };
  const film = (o, a) => { o.castShadow = o.receiveShadow = false; const e = o.geometry, n = e.attributes.position.count, C = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) { C[i * 4 + 3] = a; if (a !== FAR) e.attributes.uv.setXY(i, 0.62, 0.99); } e.setAttribute('color', new Float32BufferAttribute(C, 4)); return o; };
  const sheet = (g, w, h, m, x, y, z, ry = 0) => { const q = new PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 5 + x * 0.13, (uv.getY(i) * h) / 5); return film(add(g, q, glass, x, y, z, [0, ry, 0]), m); };
  // 护栏：细柱子、扶手、底下一道。a、b 是两头，斜的也行。front：朝你的那段，扶手细一点，底下那道不要，不挡趴着的鼠
  const rail = (g, a, b, k, front) => {
    const L = hypot(b[0] - a[0], b[2] - a[2]), slope = atan2(b[1] - a[1], L), len = hypot(L, b[1] - a[1]), at = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t], q = new Group(), s = new Group(), m = slope ? honey : white;
    q.position.set(...at(0.5, 0)); q.rotation.y = atan2(b[0] - a[0], b[2] - a[2]); g.add(q); s.rotation.x = -slope; q.add(s);
    const bar = (w, t, up, more = 0) => box(s, w, t, len + more, m, 0, up * cos(slope), up * sin(slope)); bar(front ? 0.1 : 0.12, front ? 0.045 : 0.07, front ? 0.8125 : 0.8, 0.09); if (!front) bar(0.045, 0.045, slope ? 0.42 : 0.16); if (slope) bar(0.05, 0.12, 0.13);
    for (let i = 0; i <= k; i++) box(g, front ? 0.065 : 0.085, 0.8, front ? 0.065 : 0.085, m, ...at(i / k, 0.38), slope ? [0, q.rotation.y, 0] : [0, q.rotation.y, 0]);
  };
  const ramp = (g, r, y0) => {
    const a = [r.a[0], r.a[1] - y0, r.a[2]], b = [r.b[0], r.b[1] - y0, r.b[2]], dx = b[0] - a[0], dz = b[2] - a[2], L = hypot(dx, dz), H = b[1] - a[1], len = hypot(L, H), q = new Group(), s = new Group();
    q.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.rotation.y = atan2(dx, dz); s.rotation.x = -atan2(H, L); q.add(s); g.add(q);
    box(s, r.w + 0.16, 0.1, len + 0.06, honey, 0, 0, 0); const k = round(len / 0.42); for (let i = 0; i < k; i++) box(s, r.w - 0.04, 0.06, 0.08, M.oak, 0, 0.07, ((i + 0.5) / k - 0.5) * len);
    const o = r.w / 2 + 0.1, nx = -dz / L, nz = dx / L; for (const e of [-1, 1]) rail(g, [a[0] + nx * o * e, a[1], a[2] + nz * o * e], [b[0] + nx * o * e, b[1], b[2] + nz * o * e], 4);
  };
  const lay = (g, m, poly, y) => { // 布顺着楼板的形状铺
    const s = new Shape(); poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); const f = new ShapeGeometry(s); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 15, -p.getZ(i) / 6); const o = add(g, f, m, 0, y, 0); o.castShadow = false; return o;
  };
  const slab = (g, poly) => { const s = new Shape(); poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); const e = uvs(new ExtrudeGeometry(s, { depth: SLAB, bevelEnabled: false })); e.rotateX(-PI / 2); return add(g, e, honey, 0, -SLAB, 0); };
  // 楼板外沿的白封边和护栏，顺着 rails
  const edge = (g, lv) => { for (const { line: L, peer } of LV[lv].rails) for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], l = hypot(b[0] - a[0], b[1] - a[1]); rail(g, [a[0], 0, a[1]], [b[0], 0, b[1]], max(1, round(l / (peer ? 2.6 : 1.9))), peer); box(g, 0.13, 0.32, l + 0.1, white, (a[0] + b[0]) / 2, -0.08, (a[1] + b[1]) / 2, [0, atan2(b[0] - a[0], b[1] - a[1]), 0]); } };
  // 弯弯的斜撑：从柱子上伸出去托着
  const brace = (g, x, y, z, dx, dz, r = 0.75) => tube(g, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI / 2; return [x + dx * r * (1 - cos(a)), y - r + r * sin(a), z + dz * r * (1 - cos(a))]; }), 0.042, white, 12);
  const garland = (g, at, N, y0) => { // 一串小灯：at(t) 给出线在哪儿
    tube(g, Array.from({ length: 121 }, (_, i) => at(i / 120)), 0.012, string, 180).castShadow = false; const b = new InstancedMesh(dress.bulb(), bulb, N), m = new Matrix4(); for (let i = 0; i < N; i++) { const [x, y, z] = at((i + 0.5) / N); m.setPosition(x, y - 0.085, z); b.setMatrixAt(i, m); } g.add(b); bulbs = b;
  };
  const lamp = (g, i, x, y, z, top, y0) => { cyl(g, 0.012, 0.012, top - y, string, x, (top + y) / 2, z); const b = add(g, dress.shade(), paper, x, y - 0.14, z); b.castShadow = false; shades.push(b); cyl(g, 0.09, 0.1, 0.06, honey, x, y + 0.08, z); spots[i] = [x, y0 + y - 0.5, z + 0.3]; };
  // 这一段墙：从 y0 到 y1，后墙和左墙玻璃，底下一截白木板；右墙只有柱子
  const walls = (g, y0, y1, skirt, last) => {
    const h = y1 - y0, m = (y0 + y1) / 2;
    box(g, 2 * SIDE, skirt, 0.18, white, 0, y0 + skirt / 2, ZB); box(g, 2 * SIDE, 0.08, 0.2, white, 0, y0 + skirt, ZB + 0.02); sheet(g, 2 * SIDE, h - skirt, FAR, 0, y0 + skirt + (h - skirt) / 2, ZB);
    for (const x of [-4.55, -1.52, 1.52, 4.55]) box(g, 0.09, h, 0.09, white, x, m, ZB);
    for (const s of [-1, 1]) { for (const z of [ZB, MID]) box(g, 0.2, h, 0.2, white, s * SIDE, m, z); box(g, 0.09, h, 0.09, white, s * SIDE, m, -1.9); if (last) box(g, 0.2, 0.18, MID - ZB, white, s * SIDE, y1 - 0.06, (MID + ZB) / 2); }
    box(g, 0.18, skirt, MID - ZB, white, -SIDE, y0 + skirt / 2, (MID + ZB) / 2); box(g, 0.2, 0.08, MID - ZB, white, -SIDE + 0.02, y0 + skirt, (MID + ZB) / 2); sheet(g, MID - ZB, h - skirt, FAR, -SIDE, y0 + skirt + (h - skirt) / 2, (MID + ZB) / 2, PI / 2); if (sided && !y0) { const [a, b] = GATE, t = 1.95; sheet(g, a - ZB, h, NEAR, SIDE, m, (a + ZB) / 2, PI / 2); sheet(g, MID - b, h, NEAR, SIDE, m, (MID + b) / 2, PI / 2); sheet(g, b - a, h - t, NEAR, SIDE, (y1 + t) / 2, (a + b) / 2, PI / 2); } else sheet(g, MID - ZB, h, NEAR, SIDE, m, (MID + ZB) / 2, PI / 2);
    if (last) box(g, 2 * SIDE, 0.16, 0.16, white, 0, y1 - 0.06, ZB);
  };

  // —— 花圃 ——
  const ground = (g, h) => {
    const P = new Leaves(lite), D = ZF - ZB, zm = (ZF + ZB) / 2;
    box(g, 2 * OUT + 0.24, 0.42, D + 0.4, honey, 0, -0.29, zm); box(g, 2 * OUT + 0.04, 0.1, D + 0.2, white, 0, -0.07, zm); // 木托盘，上面一道白边
    { const f = new PlaneGeometry(2 * X, 9.5); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, -p.getZ(i) / 5); add(g, f, tile, 0, -0.012, 0).castShadow = false; }
    walls(g, 0, h, 0.86, n < 2);
    // 前面和两侧前半截：矮框加一片透明板。正前方没有横木，只有底下一道矮木边；两侧的横木细一点
    const low = (x0, z0, x1, z1, bar, up = 1.1) => { const l = hypot(x1 - x0, z1 - z0), ry = atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(g, T, 0.24, l, white, cx, 0, cz, [0, ry, 0]); if (bar) box(g, bar * 1.4, bar, l, white, cx, up, cz, [0, ry, 0]); const q = new PlaneGeometry(l - 0.1, up - 0.11); film(add(g, q, glass, cx, up / 2 + 0.07, cz, [0, ry - PI / 2, 0]), NEAR); };
    low(-SIDE, ZF, SIDE, ZF); for (const s of [-1, 1]) low(s * SIDE, MID, s * SIDE, ZF, 0.06, 0.6); // 前半截矮一点：转到侧面看，横木不挡靠边那只的脸
    if (sided) { low(SIDE, ZB, SIDE, GATE[0], 0.06); low(SIDE, GATE[1], SIDE, MID, 0.06); } else low(SIDE, ZB, SIDE, MID, 0.06);
    for (const s of [-1, 1]) { box(g, 0.2, 1.3, 0.2, white, s * SIDE, 0.53, ZF); const b = add(g, new SphereGeometry(0.13, 16, 12), white, s * SIDE, 1.29, ZF); b.scale.y = 0.9; }
    // 花箱靠在外头的台沿上，左边一只长的，右边一只短的，中间让出来看里面
    flowerBox(g, P, honey, -5.55, -0.5, 5.5, 3.6, { h: 0.5, d: 0.6, tall: 0.42 }); flowerBox(g, P, honey, 3.7, -0.5, 5.5, 2.6, { h: 0.5, d: 0.6, tall: 0.4 });
    // 藤：从左后角的盆里爬上来，绕着柱子
    pot(g, -7.0, -0.012, -4.25, 0.42, 0.62, M.coral); const up = n > 1 ? 3.3 : h - 0.1; vine(g, P, string, [[-7.05, 0.5, -4.35], [-7.3, 1.2, -4.6], [-7.32, up * 0.6, -4.55], [-7.35, up, -4.6]], { step: 0.1, out: [0.6, 0, 0.8], size: 0.24, bloom: 0.18 });
    props(g, P); if (n > 1) { ramp(g, RAMPS[0], 0); under(g); doormat(g); }
    else lamp(g, 0, 0, h + 1.0, -1.6, h + arch(0), 0);
    P.mesh(g);
  };
  // 坡道高的那头底下：叠着的空盆、一捆竹竿（那儿鼠走不进去）
  const under = (g) => {
    for (const [x, y, z, r] of [[-6.85, 0, -2.0, 0.34], [-6.85, 0.16, -2.0, 0.33], [-6.87, 0.32, -2.0, 0.32], [-6.7, 0, -1.1, 0.27], [-6.7, 0.13, -1.1, 0.26]]) pot(g, x, y, z, r, 0.46, M.coral, M.coral);
    for (const [l, x, z] of POSTS) if (!l) { box(g, 0.16, 3.2, 0.16, white, x, 1.6, z); box(g, 0.26, 0.12, 0.26, white, x, 0.06, z); }
  };
  const doormat = (g) => { const q = new PlaneGeometry(1.3, 1.05); q.rotateX(-PI / 2); add(g, q, mat, -5.5, 0.004, 4.08).castShadow = false; };
  // —— 回廊 ——
  const gallery = (g, h) => {
    const L = LV[1], P = new Leaves(lite); slab(g, L.poly); lay(g, felt[1], L.poly, L.cloth); edge(g, 1); walls(g, 0, h, 0.5, true);
    box(g, 1.4, 0.32, 0.1, white, -6.82, -0.16 - 0.06, -2.6);
    for (const [x, w] of [[-3.6, 2.2], [0.9, 1.7]]) flowerBox(g, P, white, x, -0.3, 1.02, w, { h: 0.26, d: 0.34, tall: 0.12, drop: 0.36, tone: ['#fff4e4', '#f6d9cf'] });
    vine(g, P, string, [[-7.35, -0.1, -4.6], [-7.3, 1.1, -4.55], [-7.34, 2.0, -4.6], [-7.3, h - 0.1, -4.5]], { step: 0.1, out: [0.6, 0, 0.8], bloom: 0.2 });
    vine(g, P, string, [[-7.35, h - 0.35, -4.5], [-7.36, h - 0.3, -3.0], [-7.38, h - 0.42, -1.4], [-7.4, h - 0.3, 0.2], [-7.42, h - 0.75, 0.85]], { step: 0.09, out: [0.9, -0.1, 0.4], bloom: 0.16, spread: 0.2 });
    for (const x of [1.4, -4.6]) for (const s of [-1, 1]) brace(g, x, -0.22, 0.55, s, 0); lamp(g, 0, -1.4, -0.65, 0, -0.18, L.y);
    if (n > 2) { ramp(g, RAMPS[1], L.y); box(g, 0.15, LV[2].y - SLAB - L.y, 0.15, white, -0.4, (LV[2].y - SLAB - L.y) / 2, -0.45); for (const x of [-0.9]) box(g, 0.1, 0.85, 0.1, white, x, 0.42, -3.5); }
    P.mesh(g);
  };
  // —— 花台 ——  右边两根横梁搭到墙框上
  const loft = (g) => {
    const L = LV[2], P = new Leaves(lite); slab(g, L.poly); lay(g, felt[2], L.poly, L.cloth); edge(g, 2); brace(g, -0.4, -0.2, -0.45, 1, 0, 0.6); lamp(g, 1, 1.9, -0.68, -1.2, -0.18, L.y); for (const z of [-1.9, ZB]) box(g, SIDE - 6.4, 0.16, 0.16, white, (SIDE + 6.4) / 2, -0.12, z);
    flowerBox(g, P, white, 3.6, -0.3, 0.02, 2.2, { h: 0.26, d: 0.34, tall: 0.12, drop: 0.4, tone: ['#e79a86', '#f6d9cf'] }); P.mesh(g);
  };
  // —— 拱顶 ——
  const roof = () => {
    const g = new Group(), P = new Leaves(lite), y0 = springOf(n);
    for (const z of [ZB, -1.9, MID]) rib(g, z, z === -1.9 ? 0.13 : 0.24, z === -1.9 ? 0.1 : 0.2);
    vault(g, ZB, MID, NEAR);
    { const s = new Shape(); s.moveTo(-SIDE, 0); for (let i = 0; i <= 40; i++) { const x = -SIDE + (2 * SIDE * i) / 40; s.lineTo(x, arch(x)); } s.closePath(); const q = new ShapeGeometry(s), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5 + 0.3); film(add(g, q, glass, 0, 0, ZB), FAR); }
    for (const x of [-4.55, 4.55]) for (const z of [0]) { const a = atan2(arch(x + 0.02) - arch(x - 0.02), 0.04); box(g, 0.1, 0.1, MID - ZB, white, x, arch(x), (MID + ZB) / 2, [0, 0, a]); }
    box(g, 0.24, 0.2, MID - ZB + 0.3, white, 0, arch(0) + 0.08, (MID + ZB) / 2); for (const z of [ZB, MID]) { cyl(g, 0.05, 0.09, 0.3, white, 0, arch(0) + 0.3, z, null, 14); add(g, new SphereGeometry(0.13, 16, 12), white, 0, arch(0) + 0.52, z); }
    // 后山墙：半圈扇形窗棂
    const R = 2.05, arc = []; for (let i = 0; i <= 32; i++) { const a = PI - (i / 32) * PI; arc.push([cos(a) * R, sin(a) * R, ZB]); } tube(g, arc, 0.055, white, 48); { const a2 = arc.map(([x, y, z]) => [x * 0.3, y * 0.3, z]); tube(g, a2, 0.045, white, 20); }
    for (const deg of [22, 48, 72, 90, 108, 132, 158]) { const a = (deg * PI) / 180; let r = 2; while (r < 9 && (abs(cos(a) * r) >= SIDE ? false : sin(a) * r < arch(cos(a) * r))) r += 0.02; box(g, 0.07, r - 0.6, 0.07, white, cos(a) * (r + 0.6) / 2, sin(a) * (r + 0.6) / 2, ZB, [0, 0, a - PI / 2]); }
    // 灯串：沿着前面这道拱里侧，一荡一荡
    const N = lite ? 20 : 30; garland(g, (t) => { const x = (t - 0.5) * 2 * 6.9, q = abs(sin(t * 7 * PI)); return [x * 0.985, arch(x) - 0.2 - 0.26 * q, MID + 0.14]; }, N);
    vine(g, P, string, [[-7.45, -0.4, MID + 0.05], [-7.3, 0.7, MID + 0.08], [-6.5, arch(6.5) - 0.02, MID + 0.1], [-5.2, arch(5.2) + 0.06, MID + 0.1], [-3.7, arch(3.7) + 0.05, MID + 0.08]], { step: 0.085, out: [0, 0, 1], bloom: 0.2, spread: 0.24, size: 0.25 });
    if (n > 1) lamp(g, n - 1, n > 2 ? 3.3 : -1.6, n > 2 ? 2.9 : 1.4, -1.9, arch(n > 2 ? 3.3 : 1.6), y0);
    P.mesh(g); return g;
  };
  const cold = new Color('#e9dcc0'), warm = new Color('#ffdf9e'), hot = new Color(), one = new Color(), none = new Color(1, 1, 1); let at50 = -1;
  function wire(force) { const k = round(dusk * 50); if (!bulbs || (!force && lit === glowTo && at50 === k)) return; at50 = k; hot.copy(warm).multiplyScalar(1 + 1.7 * dusk); const N = bulbs.count; for (let i = 0; i < N; i++) bulbs.setColorAt(i, one.lerpColors(cold, hot, clamp(lit * (N / 2 + 1) - abs(i + 0.5 - N / 2), 0, 1) * (0.55 + 0.45 * dusk)).multiply(dress.tint(i))); bulbs.instanceColor.needsUpdate = true; }
  // 换灯（looks.js 叫）：罩子、灯泡换个外形，各颗换个颜色
  const hangLights = (d, plain) => { dress = { ...d, tint: plain ? () => none : d.tint }; for (const o of shades) { o.geometry.dispose(); o.geometry = d.shade(); } if (bulbs) { bulbs.geometry.dispose(); bulbs.geometry = d.bulb(); wire(true); } };
  const bulbsAt = () => { const m = new Matrix4(), v = new Vector3(); return bulbs ? Array.from({ length: bulbs.count }, (_, i) => { bulbs.getMatrixAt(i, m); return v.setFromMatrixPosition(m).toArray(); }) : []; };

  // —— 搭和拆 ——  和木屋一样一层层落；一层变两层时，拱顶先升起来
  const wipe = () => { for (const p of parts) { root.remove(p.g); p.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose(); }); } parts = []; bulbs = null; spots = []; shades = []; };
  // 漆的、玻璃的各并成一块，剩下的同一种材质再焊一遍
  const tidy = (g) => {
    varnish(g); g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), L = []; g.traverse((o) => { if (o.isMesh && o.material === glass) L.push(o); });
    if (L.length) { const Q = L.map((o) => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.clearGroups(); return q.applyMatrix4(back.clone().multiply(o.matrixWorld)); }), m = new Mesh(mergeGeometries(Q), glass); m.renderOrder = 1; for (const q of Q) q.dispose(); for (const o of L) { o.parent.remove(o); o.geometry.dispose(); } g.add(m); }
    return weld(g);
  };
  const make = (k) => {
    wipe(); n = k; reseed(5113 + k); sunlight(); const S = springOf(k), one = (f, base) => { const g = new Group(); f(g); parts.push({ g: tidy(g), base, y: 0 }); };
    one((g) => ground(g, k > 1 ? LV[1].y : S), 0); if (k > 1) one((g) => gallery(g, S - LV[1].y), LV[1].y); if (k > 2) one(loft, LV[2].y); parts.push({ g: tidy(roof()), base: S, y: 0 }); for (const p of parts) { root.add(p.g); p.g.position.y = p.base; }
  };
  const sunlight = () => {
    const { sun, branch } = room, c = sun.shadow.camera, dir = new Vector3(-5.4, 9.2, 9.4).normalize(), top = ridgeOf(n), Q = sided ? 14.4 : n > 1 ? 11.4 : 10;
    sun.target.position.set(sided ? 3.4 : 0.4, top * 0.38, 0); sun.position.copy(sun.target.position).addScaledVector(dir, 24); Object.assign(c, { left: -Q, right: Q, top: Q * 0.95, bottom: -Q * 0.95, near: 1, far: 48 }); branch.position.copy(sun.target.position).addScaledVector(dir, 17).add(new Vector3(-3.5, 1.5, 0)); branch.scale.setScalar(1.3); scene.fog ||= new Fog(0x8a6442, 60, 140); c.updateProjectionMatrix();
  };
  const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t, both = (t) => t * t * (3 - 2 * t);
  const move = (p, y, dur, wait = 0, ease = both, end) => { p.g.visible = true; p.m = { a: p.y, b: y, t: -wait, dur, ease, end }; };
  const finish = () => { for (let k = 0; k < 40 && (plan.length || parts.some((p) => p.m) || lit !== glowTo); k++) api.update(0, 0.5, dusk); };
  const day = new Color('#cdb48c'), night = new Color('#2a1c13'), pday = new Color(0xeaf6f2), pnight = new Color(0x5a6a78);
  // 储物架、新纸箱、秤摆哪儿：wide 横屏，tall 竖屏。a 朝向，k 大小。没有墙，木架挂不上
  const anchors = (k) => (k > 1 ? ANCHORS : { ...ANCHORS, shelf: { ...ANCHORS.shelf, tall: { ...ANCHORS.shelf.tall, x: -0.2, k: 0.8 } } }); // 只有一层的时候手机上凑得近，往里让一点，不出画；再小一号，旁边留得下小木梯

  const api = {
    glim: lights, kit: { M, white, honey, string, tile, paper, bulb, glass, film, tidy, FAR, NEAR, dress: () => dress }, // 给侧屋用的灯和料
    side(on) { if (on === sided) return; sided = on; if (!n) return; if (api.busy) finish(); const l = lit, was = shown; make(n); lit = glowTo = l; wire(true); shown = null; if (was !== null) api.show(was, true); },
    root, lift: LIFT, get n() { return n; }, get parts() { return parts; }, get busy() { return plan.length > 0 || parts.some((p) => p.m); },
    build(k, how = {}) {
      if (api.busy) finish(); k = clamp(k, 1, MOST); shown = null; const was = n || k; if (k === n) return 0;
      if (!how.grow || how.still) { make(k); lit = glowTo = 1; wire(true); return 0; }
      const land = (l) => () => how.land?.(l), up = parts[parts.length - 1]; for (const p of parts.slice(min(k, was))) move(p, 9, 0.45, 0, inn); if (up && !up.m) move(up, 9, 0.45, 0, inn);
      plan.push([0, (e) => { if (e < 0.46) return false; make(k); lit = glowTo = 0; wire(true); let t = 0; for (let l = was; l < k; l++) { parts[l].y = 15; move(parts[l], 0, 0.9, t, out, land(l)); t += 0.45; } const top = parts[k]; top.y = 9; move(top, 0, 0.75, t + 0.2, out, () => { glowTo = 1; land(k)(); }); for (const p of parts) p.g.position.y = p.base + p.y; return true; }]);
      return 0.46 + 0.45 * max(0, k - was) + 0.95 + 0.7;
    },
    skip: finish, prime(compile) { compile(); return false; },
    mount: () => ({ n, sided, parts: parts.map((p) => p.g), string: room.wire || string, hang: n > 1 ? [[1, -7.2, n > 2 ? -2.8 : 2.8, 2.55, n > 2 ? 2 : 4]] : [], extra() {}, lights: hangLights, bulbsAt, ripple() { lit = 0; glowTo = 1; } }),
    anchors, ground: { height: () => 0.02, litter: 'paper', tray: false },
    get bulbs() { return bulbs; }, get lit() { return lit; }, get lamps() { return spots.flatMap((q, i) => (q ? [[q[0], q[1] + 0.36 + (parts[i + 1]?.y || 0), q[2] - 0.3]] : [])); },
    show(l = null, still) {
      if (l === shown) return; shown = l; if (api.busy) finish();
      parts.forEach((p, i) => { const gone = l !== null && i > l; if (gone === !!p.gone) return; p.gone = gone; if (still) { p.y = gone ? LIFT : 0; p.g.position.y = p.base + p.y; p.g.visible = !gone; } else move(p, gone ? LIFT : 0, 0.35, 0, gone ? inn : out, gone ? () => { p.g.visible = false; } : null); });
    },
    rise: (l) => parts[l]?.y || 0, seen: (l) => l < n && !!parts[l]?.g.visible, look: null,
    update(t, dt, d, sky, lamps) { const on1 = lamps || (() => d); // 灯亮到几成，见 house.js
      dusk = on1(0.7); for (const q of [...plan]) { q[0] += dt; if (q[1](q[0])) plan = plan.filter((o) => o !== q); }
      for (const p of parts) if (p.m) { const m = p.m; m.t += dt; const e = clamp(m.t / m.dur, 0, 1); p.y = lerp(m.a, m.b, m.ease(e)); p.g.position.y = p.base + p.y; if (e === 1) { p.m = null; m.end?.(); } }
      if (lit !== glowTo) { lit = glowTo > lit ? min(glowTo, lit + dt / 0.8) : glowTo; wire(true); } else wire();
      const l1 = shown ?? api.look; lights.forEach((p, i) => { const all = lights.length < 2 && l1 === null, l = lights.length > 1 ? i : min(l1 ?? 0, n - 1), q = all ? [0, 4.6, 3.6] : spots[l], y = parts[l]?.y || 0, ok = q && !(parts[l + 1]?.gone && l + 1 < parts.length); if (q) { p.position.set(q[0], q[1] + y, q[2]); p.distance = all ? 26 : 12; } const on = 0.6 + 13 * on1(lights.length > 1 ? (0.5 * i) / lights.length : 0); p.intensity = MathUtils.damp(p.intensity, ok ? on * (all ? 2.4 : 1) : 0, 9, dt); });
      const goal = shown ? 0.25 : 0; veil.opacity = MathUtils.damp(veil.opacity, goal, 10, dt); shade.visible = veil.opacity > 0.004; if (shown) shade.position.y = LV[shown].y - SLAB - 0.32;
      paper.emissiveIntensity = 0.3 + 1.2 * on1(0.1); room.fill.intensity = 0.45 - 0.2 * d; scene.fog.color.lerpColors(day, night, d); glass.color.lerpColors(pday, pnight, d);
    },
    dispose() { wipe(); scene.remove(root); stage.traverse((o) => o.geometry?.dispose()); room.table.visible = true; for (const m of own) { m.map?.dispose(); m.dispose(); } for (const p of lights) p.dispose(); },
  };
  return api;
}

// —— 贴图 ——
// 花砖：奶油色八角砖，角上嵌小方砖；每块深浅差一点，边角磨圆。一张 5 x 5 块
function tiles(px) {
  return canvas(px, px, (g, w) => {
    const N = 6, s = w / N, k = 0.24, c = s * k; g.fillStyle = '#ecd8bd'; g.fillRect(0, 0, w, w); const base = ['#dba883', '#d49d77', '#e1b38f', '#cf9670', '#d9a57f'];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = i * s, y = j * s, m = px / 292; g.fillStyle = base[(rnd() * 5) | 0]; g.beginPath(); for (const [n, [a, b]] of [[c, m], [s - c, m], [s - m, c], [s - m, s - c], [s - c, s - m], [c, s - m], [m, s - c], [m, c]].entries()) n ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b); g.closePath(); g.fill(); const q = g.createLinearGradient(x, y, x + s, y + s); q.addColorStop(0, 'rgba(255,246,230,.3)'); q.addColorStop(1, 'rgba(150,95,60,.12)'); g.fillStyle = q; g.fill(); }
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { g.save(); g.translate(i * s, j * s); g.rotate(PI / 4); g.fillStyle = ['#f3e3c9', '#a9b48e'][(i % N + j % N) % 2]; const r = c * 0.62; g.fillRect(-r, -r, 2 * r, 2 * r); g.fillStyle = 'rgba(255,240,220,.16)'; g.fillRect(-r, -r, 2 * r, r * 0.5); g.restore(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 3 ? 'rgba(120,75,45,.10)' : 'rgba(255,250,240,.18)'; g.fillRect(rnd() * w, rnd() * w, 1 + rnd() * 3, 1 + rnd() * 2); }
  });
}
// 回廊的布：燕麦色，印着小枝小叶
function sprig() {
  return canvas(1024, 512, (g, w, h) => {
    g.fillStyle = '#f1e4cb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(150,110,70,.07)' : 'rgba(255,252,244,.2)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 3); }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) { g.save(); g.translate((i + (j % 2 ? 0.5 : 0) + 0.25) * w / 14, (j + 0.5) * h / 7); g.rotate((rnd() - 0.5) * 1.2); g.strokeStyle = g.fillStyle = i % 3 ? '#9db083' : '#d9977f'; g.globalAlpha = 0.75; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 13); g.lineTo(0, -8); g.stroke(); for (const [x, y, a] of [[-5, 5, -0.9], [5, 1, 0.9], [-4, -4, -0.7], [0, -12, 0]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 3, 6.5, 0, 0, 7); g.fill(); g.restore(); } g.restore(); }
  }, [1, 1]);
}
// 玻璃上斜斜的几道反光；别处几乎全透明
function streaks() {
  const t = canvas(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(225,242,236,.16)'; g.fillRect(0, 0, w, h); g.save(); g.transform(1, 0, -0.55, 1, 0, 0); for (const [x, b, a] of [[90, 60, 0.34], [170, 16, 0.26], [430, 34, 0.24], [640, 80, 0.3], [740, 14, 0.24]]) { const q = g.createLinearGradient(x, 0, x + b, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.25, `rgba(255,255,255,${a})`); q.addColorStop(0.75, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x, 0, b, h); } g.restore(); });
  return t;
}
function weave() {
  return canvas(260, 210, (g, w, h) => { g.fillStyle = '#7d5733'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 14) { const o = (y / 10) % 2 ? 7 : 0, e = min(x, w - 14 - x); g.fillStyle = e > 20 && e < 50 ? '#efe0c2' : ['#b98650', '#a87440', '#c4925c'][(x / 14 + y / 10) % 3]; g.beginPath(); g.ellipse(x + o + 3, y + 5, 7.2, 4.3, 0, 0, 7); g.fill(); } });
}
