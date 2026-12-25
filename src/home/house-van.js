// 露营车：院子、车身、车厢、升起来的顶篷、车顶露台、遮阳布、灯。尺寸全从 plans/van.js 来，接口见 PLAN.md 第 3 节。
// 一块地一组，坐标从那块地面算起，布置时能一层层提走。不透明的东西每组合成一块（skin.js），玻璃另一块，灯罩一块，灯泡一块。
import {
  AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path,
  PlaneGeometry, PointLight, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { AWNING, BACK, CLOTH, FRONT, GALLEY, HUB, LID, MAT, PORCH, SEATS, SILL, WALL as T, WING } from './plans/van.js';
import { bake, createSkin, stuff } from './skin-van.js';
import { pearly, setting } from './stage.js';
import { canvas, gingham, plush, reseed, rnd, wood } from './textures.js';

const { hypot, sin, cos, atan2, sqrt, PI, max, min, abs, round, ceil, floor } = Math;
const { clamp, lerp } = MathUtils;
const LIFT = 3.2, LEAST = 2, ROOF = 4.55, F1 = 1.6; // ROOF 车顶，F1 车厢地板；侧影那几条折线按这两个高度描的，createVan 里会和 plan 对一遍

// —— 车身的侧影 ——  从车尾底下往上、过车顶、下挡风玻璃、到车头底下
const REAR = [[-5.08, 0.62], [-5.22, 1], [-5.26, 1.6], [-5.26, 3.5], [-5.2, 3.95], [-5.02, 4.28], [-4.74, 4.48], [-4.4, ROOF]];
const BROW = [[5.2, ROOF], [5.62, 4.5], [5.92, 4.38], [6.12, 4.2]];
const NOSE = [[7.06, 2.7], [7.32, 2.5], [7.5, 2.16], [7.58, 1.7], [7.55, 1.2], [7.42, 0.85], [7.2, 0.62]];
const RAD = 0.74; // 轮子
// 折线抹圆
const smooth = (P, n = 6) => { const Q = []; for (let i = 0; i < P.length - 1; i++) { const [a, b, c, d] = [P[max(0, i - 1)], P[i], P[i + 1], P[min(P.length - 1, i + 2)]]; for (let k = 0; k < n; k++) { const t = k / n; Q.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } Q.push(P[P.length - 1]); return Q; };
// 往里缩 t：路线是顺时针走的，里面在右手边
const inset = (P, t) => P.map((p, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * t, p[1] - ((b[0] - a[0]) / l) * t]; });
const between = (P, y0, y1) => { const Q = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[i + 1]; if (p[1] >= y0 - 1e-6 && p[1] <= y1 + 1e-6) Q.push(p); if (q) for (const y of p[1] < q[1] ? [y0, y1] : [y1, y0]) if ((p[1] - y) * (q[1] - y) < -1e-9) { const t = (y - p[1]) / (q[1] - p[1]); Q.push([p[0] + (q[0] - p[0]) * t, y]); } } return Q; };

// 储物架立在院子左后方的桌上（竖屏在前面）；木架靠着院子外沿的木边，平放在桌上，不挡谁；新纸箱落在院子右前方；秤在前面桌上
const same = (o) => ({ wide: o, tall: o }), ANCHORS = {
  shelf: { wide: { x: -16.6, y: -0.5, z: -6, a: 0.4, k: 1.08 }, low: { x: -0.9, y: -0.5, z: 8.3, a: 0.3, k: 0.7 }, tall: { x: -0.7, y: -0.5, z: 7.9, a: 0.36, k: 0.72 } }, wall: { wide: { x: -5, y: -0.5, z: 6.17, a: 0, k: 0.8 }, tall: { x: 3, y: -0.5, z: 6.17, a: 0, k: 0.8 } },
  parcel: same({ x: 3.6, y: 0, z: 4.6, a: 0, k: 1 }), scale: { wide: { x: -6.4, y: -0.5, z: 8.6, a: 0.25, k: 1 }, tall: { x: 4.4, y: -0.5, z: 11, a: 0.1, k: 0.9 } },
};

export function createVan(scene, room, { plan: P, lite = false } = {}) {
  const F = P.floors, RAMPS = P.links.map((l) => ({ ...l.ramp, w: l.w })), YARD = F[0].area, root = new Group(), own = []; root.visible = false; scene.add(root);
  if (abs(F[1].y - F1) + abs(F[2].y - ROOF) > 1e-6) throw new Error('露营车的侧影和 plan 的楼面高度对不上');
  const keep = (m) => { own.push(m); return m; };
  // —— 料 ——  花纹叠成一摞，整辆车不透明的东西只有一种材质。画布一张张慢慢画（prime），急着用就一口气画完
  const PAINTS = [() => wood('#e2bf8c', '#a06c3a', [1, 1], 4), () => wood('#d6aa72', '#8d5a2c'), () => wood('#6f978b', '#4c6e62'), () => wood('#f1e0c0', '#d0b385'), stripes, () => plush('#8fa35f'), tiles, patch, () => gingham('#fff4e2', '#d99a80', [1, 1]), weave, view, sign, () => wood('#b98352', '#6a3d1c'), () => wood('#d9ae76', '#8d5a2c'), duckcloth];
  const skin = createSkin(PAINTS.length + 1, lite ? 256 : 512); let made = 0; const paintOne = () => { if (made >= PAINTS.length) return false; reseed(7120 + made * 31); skin.set(made + 1, PAINTS[made]()); made++; return made < PAINTS.length; };
  const M = { oak: stuff(13, 0.68), ceramic: stuff(0, 0.25, '#faf3e6'), sageMatte: stuff(0, 0.6, '#93a97f'), coral: stuff(0, 0.4, '#d98a72'), cream: stuff(0, 1, '#fff1dc'), dark: stuff(0, 1, '#3a2519'), leaf: stuff(0, 0.8, '#86a562', { both: true }), petal: stuff(0, 0.4, '#faf3e6', { both: true }) };
  const wall = stuff(1, 0.82), post = stuff(2, 0.75), sage = stuff(3, 0.5), cream = stuff(4, 0.5), sail = stuff(5, 1, '#ffffff', { both: true }), lawn = stuff(6, 1, '#ffffff', { rep: [9, 5] }), lino = stuff(7, 0.9), quilt = stuff(8, 1), check = stuff(9, 1), drapes = stuff(9, 1, '#ffffff', { both: true }), mat = stuff(10, 1);
  const pane = stuff(11, 1, '#ffffff', { glow: 0.7 }), plate = stuff(12, 0.4), frame = stuff(14, 0.8), duck = stuff(15, 1, '#ffffff', { both: true }), sheet = stuff(15, 1, '#d3dbbd'), yolk = stuff(0, 0.8, '#e2b04a'), cord = stuff(0, 1, '#b08a5a'), paper = stuff(0, 0.8, '#ffe9c4', { glow: 0.3 }), beam = stuff(0, 0.3, '#fff3da', { glow: 0.5 });
  const glass = keep(new MeshPhysicalMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide, forceSinglePass: true }));
  const string = keep(new MeshStandardMaterial({ color: 0xb08a5a, roughness: 1 })), bulb = pearly(keep(new MeshBasicMaterial({ color: 0xffffff }))), veil = keep(new ShaderMaterial({ uniforms: { a: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float a; void main() { gl_FragColor = vec4(0.11, 0.06, 0.024, a); }', blending: CustomBlending, blendEquation: AddEquation, depthTest: false, depthWrite: false }));

  // 桌子和背后的房间，五种房子是同一间
  const stage = setting(room); root.add(stage);

  const lights = Array.from({ length: lite ? 1 : 3 }, () => { const p = new PointLight(0xffc98a, 0, 11, 1.5); root.add(p); return p; });
  const shade = new Mesh(new PlaneGeometry(2, 2), veil); shade.frustumCulled = false; shade.raycast = () => {}; shade.renderOrder = 1; shade.visible = false; root.add(shade); // 不透明的那一批里画：底下几块是 0，它是 1，看着的那块是 2
  let sided = false; // 左边支着小帐篷
  let n = 0, parts = [], bulbs = null, spots = [], lit = 1, glowTo = 1, plan = [], shown = null, dusk = 0, dress = { shade: null, bulb: null, tint: null };
  const shadeOf = () => { if (dress.shade) return dress.shade(); const g = new SphereGeometry(0.25, 22, 16); g.scale(1, 0.84, 1); return g; }, pearl = () => (dress.bulb ? dress.bulb() : new SphereGeometry(0.08, 10, 8));

  // —— 零件 ——
  const scaleUv = (e, k = 0.35) => { const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); return e; };
  // 一条弯板：沿侧影走，厚 t，从 z0 铺到 z1
  const shell = (g, P, t, m, z0, z1, from = 0) => { const a = from ? inset(P, from) : P, b = inset(P, from + t), s = new Shape(); a.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); [...b].reverse().forEach(([x, y]) => s.lineTo(x, y)); s.closePath(); const e = new ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }); e.translate(0, 0, z0); const p = e.attributes.position, uv = e.attributes.uv, q = e.attributes.normal; for (let i = 0; i < p.count; i++) abs(q.getZ(i)) > 0.5 ? uv.setXY(i, p.getX(i) * 0.35, p.getY(i) * 0.35) : uv.setXY(i, p.getZ(i) * 0.35, (abs(q.getX(i)) > 0.6 ? p.getY(i) : p.getX(i)) * 0.35); return add(g, e, m); };
  const flatShape = (g, s, d, m, z) => { const e = scaleUv(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 })); e.translate(0, 0, z); return add(g, e, m); };
  const rounded = (x0, x1, y0, y1, r, S = Shape) => { const s = new S(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -PI / 2, 0); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, PI / 2); s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, PI / 2, PI); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, PI, PI * 1.5); return s; };
  const lay = (g, m, [x0, x1, z0, z1], y, k = 1, flat) => { const w = x1 - x0, d = z1 - z0, f = new PlaneGeometry(w, d, ceil(w * 3), ceil(d * 3)); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2, e = min(x - x0, x1 - x, z - z0, z1 - z); uv.setXY(i, x * k, -z * k); p.setXYZ(i, x, y + (flat ? 0 : 0.008 * sin(x * 2.3 + z) * cos(z * 3 - x) - (e < 0.1 ? 0.016 : 0)), z); } f.computeVertexNormals(); const o = add(g, f, m); o.castShadow = false; return o; };
  const rail = (g, a, b, k, { panel = true, top = 0.81, m = post } = {}) => {
    const L = hypot(b[0] - a[0], b[2] - a[2]), slope = atan2(b[1] - a[1], L), len = hypot(L, b[1] - a[1]), at = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t], q = new Group(), s = new Group(); q.position.set(...at(0.5, 0)); q.rotation.y = atan2(b[0] - a[0], b[2] - a[2]); g.add(q); s.rotation.x = -slope; q.add(s);
    const bar = (w, t, up, more = 0) => box(s, w, t, len + more, m, 0, up * cos(slope), up * sin(slope)); bar(0.1, 0.05, top, 0.1); if (slope) { bar(0.04, 0.045, top * 0.53); bar(0.05, 0.12, 0.13); } else if (panel) { const p = box(s, 0.03, top - 0.14, len - 0.1, glass, 0, top * 0.55, 0); p.receiveShadow = false; p.renderOrder = 5; }
    for (let i = 0; i <= k; i++) box(g, 0.085, top, 0.085, m, ...at(i / k, top / 2 - 0.02));
  };
  const ramp = (g, r, y0, sides, top) => {
    const a = [r.a[0], r.a[1] - y0, r.a[2]], b = [r.b[0], r.b[1] - y0, r.b[2]], dx = b[0] - a[0], dz = b[2] - a[2], L = hypot(dx, dz), H = b[1] - a[1], len = hypot(L, H), q = new Group(), s = new Group(); q.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.rotation.y = atan2(dx, dz); s.rotation.x = -atan2(H, L); q.add(s); g.add(q);
    box(s, r.w + 0.16, 0.1, len + 0.06, wall, 0, 0, 0); const k = round(len / 0.42); for (let i = 0; i < k; i++) box(s, r.w - 0.04, 0.06, 0.08, M.oak, 0, 0.07, ((i + 0.5) / k - 0.5) * len);
    const o = r.w / 2 + 0.1, ux = dz / L, uz = -dx / L; for (const e of sides) rail(g, [a[0] + e * o * ux, a[1], a[2] + e * o * uz], [b[0] + e * o * ux, b[1], b[2] + e * o * uz], max(1, round(len / 1.5)), { top });
  };
  const lamp = (g, i, x, z, roof, drop, y0) => { const y = roof - drop; cyl(g, 0.012, 0.012, drop + 0.04, M.oak, x, (roof + y) / 2, z); (g.userData.lamps ||= []).push([x, y - 0.12, z]); cyl(g, 0.09, 0.1, 0.06, M.oak, x, y + 0.08, z); spots[i] = [x, y0 + y - 0.45, z + 0.3]; };
  // 灯罩单独一块，换灯的时候只重做它
  const lampOf = (at) => { const w = new Group(); for (const p of at) { const s = add(w, shadeOf(), paper, ...p); if (!s.geometry.attributes.uv) s.geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(s.geometry.attributes.position.count * 2), 2)); } bake(w, skin); for (const m of w.children) m.castShadow = false; w.userData.lamp = at; return w; };
  const done = (g) => { bake(g, skin); if (g.userData.lamps) g.add(lampOf(g.userData.lamps)); return g; };
  const flat = (o) => { o.castShadow = false; return o; };

  // —— 院子 ——
  const grass = (x, z) => 0.018 * sin(x * 2.1 + z) * cos(z * 2.7 - x * 0.6) - 0.03;
  const yard = () => {
    const g = new Group(), [x0, x1, z0, z1] = YARD, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, clear = glass;
    // 底盘一圈木框，里面铺一整块绿绒布
    box(g, w + 0.32, 0.44, d + 0.32, M.oak, cx, -0.29, cz); const f = new PlaneGeometry(w, d, lite ? 50 : 100, lite ? 28 : 56); f.rotateX(-PI / 2); f.translate(cx, 0, cz); const p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, grass(p.getX(i), p.getZ(i))); f.computeVertexNormals(); flat(add(g, f, lawn));
    // 前面和右前面是透明的矮板，左边和后面是小木栅栏
    const wallOf = (a, b) => { const L = hypot(b[0] - a[0], b[1] - a[1]), q = new Group(); q.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); q.rotation.y = atan2(b[0] - a[0], b[1] - a[1]) - PI / 2; g.add(q); box(q, L, 0.24, 0.14, frame, 0, 0.02, 0); const c = box(q, L - 0.1, 0.7, 0.04, clear, 0, 0.49, 0); c.receiveShadow = false; c.renderOrder = 5; box(q, L, 0.05, 0.1, frame, 0, P.fence - 0.025, 0); };
    wallOf([x0, z1 + 0.08], [x1, z1 + 0.08]); wallOf([x1 + 0.08, SILL], [x1 + 0.08, z1]); for (const [x, z] of [[x0 - 0.08, z1 + 0.08], [x1 + 0.08, z1 + 0.08], [x1 + 0.08, SILL]]) { box(g, 0.24, 1.14, 0.24, frame, x, 0.42, z); flat(add(g, new SphereGeometry(0.13, 14, 10), cream, x, 1.05, z)); }
    const picket = (a, b) => { const L = hypot(b[0] - a[0], b[1] - a[1]), k = round(L / 0.42), ry = atan2(b[0] - a[0], b[1] - a[1]) - PI / 2, s = new Shape(); s.moveTo(-0.12, -0.05); s.lineTo(0.12, -0.05); s.lineTo(0.12, 1.02); s.absarc(0, 1.02, 0.12, 0, PI); s.closePath(); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, e = scaleUv(new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 6 })); add(g, e, cream, a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t, [0, ry, 0]); } for (const y of [0.3, 0.78]) box(g, L, 0.1, 0.06, cream, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, [0, ry, 0]); };
    if (!sided) picket([x0 - 0.08, z0], [x0 - 0.08, z1]); else for (const s of [-1, 1]) { const z = WING.door + s * (WING.half + 0.12); picket([x0 - 0.08, s < 0 ? z0 : z], [x0 - 0.08, s < 0 ? z : z1]); box(g, 0.17, 1.3, 0.17, cream, x0 - 0.08, 0.55, z); add(g, new SphereGeometry(0.12, 14, 10), M.coral, x0 - 0.08, 1.24, z); } // 左边支着小帐篷就开个口，两根矮柱
    picket([x0, z0 - 0.08], [-6.8, z0 - 0.08]);
    // 上车的门垫、野餐布
    const q = new PlaneGeometry(MAT[3] - MAT[2], MAT[1] - MAT[0]); q.rotateX(-PI / 2); q.rotateY(PI / 2); flat(add(g, q, mat, (MAT[0] + MAT[1]) / 2, 0.012, (MAT[2] + MAT[3]) / 2)); lay(g, check, CLOTH, 0.02, 0.8);
    // 车轮边上几丛小雏菊：布做的，贴着车和栅栏脚
    const spotsOf = []; for (let i = 0; i < 46; i++) { const a = rnd(); let x, z; if (i < 12) { x = -4.6 + a * 0.9; z = 1.0 + rnd() * 0.12; } else if (i < 26) { x = -1.6 + a * 4.6; z = 0.98 + rnd() * 0.13; } else if (i < 36) { x = -10.62 + rnd() * 0.12; z = 3 + a * 2.2; } else { x = 6.3 + a * 1.5; z = 1.0 + rnd() * 0.12; } spotsOf.push([x, z, 0.8 + rnd() * 0.5]); }
    const petals = new Shape(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * PI * 2, r = 0.075 + 0.028 * cos(a * 6); i ? petals.lineTo(cos(a) * r, sin(a) * r) : petals.moveTo(cos(a) * r, sin(a) * r); } const pg = new ShapeGeometry(petals, 1); pg.rotateX(-PI / 2 + 0.5); for (const [geo, m, up] of [[pg, M.petal, 0.13], [new SphereGeometry(0.032, 8, 6), yolk, 0.138], [new CylinderGeometry(0.008, 0.012, 0.16, 5), M.leaf, 0.05]]) spotsOf.forEach(([x, z, k], i) => add(g, geo, m, x, up * k - 0.02, z, [0, sin(i) * 0.5, 0]).scale.setScalar(k));
    skirt(g); porch(g); return done(g);
  };
  // 车身的下半截：剖面这一侧的裙板、轮子、底盘
  const skirt = (g) => {
    const s = new Shape(), y0 = 0.62, y1 = F1 - 0.02, arch = (c) => { const r = RAD + 0.1, h = y0 - RAD, w = sqrt(r * r - h * h); s.lineTo(c - w, y0); s.absarc(c, RAD, r, PI - atan2(h, w) * -1, atan2(h, w), true); s.lineTo(c + w, y0); };
    s.moveTo(-5.08, y0); for (const c of HUB) arch(c); s.lineTo(7.2, y0); for (const [x, y] of [...smooth(NOSE)].reverse()) if (y < y1 && y > y0) s.lineTo(x, y); s.lineTo(7.575, y1); s.lineTo(-5.26, y1); for (const [x, y] of [...smooth(REAR)].reverse()) if (y < y1 && y > y0) s.lineTo(x, y); s.closePath(); flatShape(g, s, 0.14, sage, FRONT);
    for (const c of HUB) { // 轮眉、轮胎、瓷盖
      const P = []; for (let i = 0; i <= 20; i++) { const a = PI * (1.1 - (i / 20) * 1.2); P.push([c + cos(a) * (RAD + 0.1), RAD + sin(a) * (RAD + 0.1), FRONT + 0.16]); } tube(g, P, 0.055, cream, 40);
      for (const z of [0.78, -4.5]) { const t = add(g, new TorusGeometry(RAD - 0.2, 0.2, 14, 40), M.dark, c, RAD - 0.02, z); t.scale.z = 1.05; }
      cyl(g, RAD - 0.25, RAD - 0.25, 0.3, M.coral, c, RAD - 0.02, 0.78, [PI / 2, 0, 0], 36); const h = add(g, new SphereGeometry(0.39, 28, 14, 0, PI * 2, 0, PI / 2), M.ceramic, c, RAD - 0.02, 0.92, [PI / 2, 0, 0]); h.scale.y = 0.35; }
    box(g, 12.2, 0.12, 5.3, M.dark, 1, 0.66, -2.05); { const K = 24, w = 12.34 / K; for (let i = 0; i < K; i++) box(g, w - 0.04, 0.06, FRONT - BACK - 0.06, wall, -5.06 + (i + 0.5) * w, 1.462, (FRONT + BACK) / 2); for (const z of [-3.9, -0.1]) box(g, 12.3, 0.06, 0.2, M.oak, 1.1, 1.405, z); } shell(g, between(smooth(REAR), 0.62, F1), 0.14, sage, BACK, FRONT); shell(g, between(smooth(NOSE), 0.62, F1), 0.14, sage, BACK, FRONT);
    // 保险杠，包过车头的角
    tube(g, [[7.5, 0.8, 0.92], [7.6, 0.8, 0.5], [7.63, 0.8, -2], [7.6, 0.8, -4.5], [7.5, 0.8, -4.92]], 0.13, cream, 50); for (const z of [0.92, -4.92]) add(g, new SphereGeometry(0.13, 14, 10), cream, 7.5, 0.8, z); const pl = new PlaneGeometry(1.1, 0.36); add(g, pl, plate, 7.775, 0.84, -2, [0, PI / 2, 0]).castShadow = false;
  };
  // 荷叶边：一条纹一个圆角。e(t) 给出边在哪儿
  const hem = (g, e, len, from, m = sail) => { const n = round(len / 0.5) * (lite ? 6 : 10), pos = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, q = e(t), s = (t * len) / 0.5, drop = 0.16 + 0.15 * sqrt(max(0, 1 - (2 * (s % 1 || (i === n ? 0 : 0)) - 1) ** 2)); pos.push(q[0], q[1] + 0.01, q[2], q[0], q[1] - drop, q[2]); u.push((from + t * len) * 0.5, 0, (from + t * len) * 0.5, 0.2); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const h = new BufferGeometry(); h.setIndex(ix); h.setAttribute('position', new Float32BufferAttribute(pos, 3)); h.setAttribute('uv', new Float32BufferAttribute(u, 2)); h.computeVertexNormals(); add(g, h, m); };
  // 车尾的遮阳布：两头挂在车上，外面两根木杆撑着
  const awning = (g) => {
    const { x: [x0, x1], z: [z0, z1], y: [y0, y1] } = AWNING, N = 30, K = 14, at = (u, v) => { const x = lerp(x0, x1, u), z = lerp(z0, z1, v); return [x, lerp(y0, y1, u) - 0.16 * sin(u * PI) * (0.5 + 0.5 * sin(v * PI)) + 0.02 * sin(u * 21), z]; };
    const f = new PlaneGeometry(1, 1, N, K), p = f.attributes.position, uv = f.attributes.uv; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i, q = at(i / N, j / K); p.setXYZ(k, ...q); uv.setXY(k, q[0] * 0.5, q[2] * 0.5); } f.computeVertexNormals(); add(g, f, sail);
    hem(g, (t) => at(t, 1), x1 - x0, x0); hem(g, (t) => at(0, t), z1 - z0, z0);
    for (const z of [z0 + 0.06, z1]) { const c = z === z1 ? [x0, z1] : [x0, z0 + 0.06]; cyl(g, 0.07, 0.085, y0 + 0.55, M.oak, c[0], y0 / 2 - 0.2, c[1]); add(g, new SphereGeometry(0.11, 14, 10), cream, c[0], y0 + 0.12, c[1]); }
    cyl(g, 0.045, 0.045, z1 - z0, M.oak, x1 + 0.03, y1 + 0.02, (z0 + z1) / 2, [PI / 2, 0, 0]);
    lamp(g, 2, -8.2, -1.7, 4.08, 0.34, 0);
  };
  const porch = (g) => {
    const { x: [x0, x1], z: [z0, z1], y } = PORCH, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(g, x1 - x0, 0.14, z1 - z0, wall, cx, y - 0.07, cz); for (const [a, b] of [[x0, z0], [x0, z1]]) box(g, 0.14, y + 0.03, 0.14, post, a + 0.07, y / 2 - 0.03, b + (b === z0 ? 0.07 : -0.07)); box(g, 0.1, 0.24, z1 - z0 + 0.04, post, x0, y - 0.1, cz); box(g, x1 - x0, 0.24, 0.1, post, cx, y - 0.1, z0);
    ramp(g, RAMPS[0], 0, [-1, 1]); rail(g, [x0 + 0.04, y, z1], [x0 + 0.04, y, z0 + 0.04], 1); rail(g, [x0 + 0.04, y, z0 + 0.04], [x1 - 0.1, y, z0 + 0.04], 1);
  };

  // —— 车厢 ——  坐标从车厢地板算起
  const cabin = () => {
    const g = new Group(), up = new Group(); up.position.y = -F1; g.add(up); const H = 4.35, belt = 2.62, rear = smooth(REAR), nose = smooth(NOSE);
    // 地板、后墙。窗子圆角，外头有树影
    box(up, 12.6, 0.2, FRONT - BACK, wall, 1.05, F1 - 0.1, (FRONT + BACK) / 2); lay(up, lino, [-4.98, 6.5, BACK + 0.01, FRONT - 0.01], F1 + F[1].cloth, 0.5);
    const s = new Shape(); inset(rear, T).forEach(([x, y], i) => (y >= F1 - 0.1 && y < H ? (s.curves.length || s.started ? s.lineTo(x, y) : (s.moveTo(x, y), (s.started = 1))) : 0)); s.lineTo(-4.8, H); s.lineTo(5.9, H); s.lineTo(6.0, 4.15); s.lineTo(6.92, 2.65); for (const [x, y] of inset(nose, T)) if (y >= F1 - 0.1) s.lineTo(x, y); s.closePath();
    const wins = [[-4.45, -3.35, 2.75, 3.85], [1.75, 3.55, 2.95, 4.0], [4.35, 5.75, 2.75, 3.95]]; for (const [a, b, c, d] of wins) s.holes.push(rounded(a, b, c, d, 0.28, Path)); flatShape(up, s, T, wall, BACK - T);
    for (const [a, b, c, d] of wins) { const v = new PlaneGeometry(b - a + 0.2, d - c + 0.2); const o = add(up, v, pane, (a + b) / 2, (c + d) / 2, BACK - 0.12); o.castShadow = o.receiveShadow = false; const P = rounded(a, b, c, d, 0.28).getPoints(8).map((q) => [q.x, q.y, BACK + 0.02]); tube(up, [...P, P[0]], 0.05, cream, 70); box(up, 0.05, d - c, 0.05, cream, (a + b) / 2, (c + d) / 2, BACK - 0.02);
      const W = b - a + 0.3; cyl(up, 0.022, 0.022, W, M.oak, (a + b) / 2, d + 0.12, BACK + 0.14, [0, 0, PI / 2]); for (const e of [-1, 1]) { const w = 0.36, c1 = new PlaneGeometry(w, d - c + 0.16, 14, 6), q = c1.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.035 * sin(q.getX(i) * 44)); c1.computeVertexNormals(); flat(add(up, c1, drapes, (a + b) / 2 + e * (W / 2 - w / 2), (c + d) / 2 + 0.03, BACK + 0.14)); } }
    // 车尾：中间留着门；车头：下半截圆鼓鼓，挡风玻璃一整块（中间原来有根柱子，正好挡住开车那只的脸）
    const [d0, d1] = PORCH.gap, door = F1 + 1.75, low = between(rear, F1, belt), high = between(rear, belt, H); for (const [P, m] of [[low, sage], [high, cream]]) { for (const [a, b] of [[BACK, d0], [d1, FRONT]]) { shell(up, P, 0.1, m, a, b); shell(up, P, 0.06, wall, a, b, 0.1); } } { const P = between(rear, door, H); shell(up, P, 0.1, cream, d0, d1); shell(up, P, 0.06, wall, d0, d1, 0.1); }
    for (const z of [d0, d1]) box(up, 0.24, 1.8, 0.09, cream, -5.16, F1 + 0.9, z); box(up, 0.24, 0.09, d1 - d0 + 0.09, cream, -5.16, door, (d0 + d1) / 2);
    shell(up, between(nose, F1, 2.7), 0.1, sage, BACK, FRONT); shell(up, between(nose, F1, 2.7), 0.06, wall, BACK, FRONT, 0.1);
    const A = [6.12, 4.2], B = [7.06, 2.7], zc = -2, pil = [B, A].reverse(); for (const [a, b] of [[BACK - 0.02, BACK + 0.16], [FRONT - 0.16, FRONT]]) shell(up, pil, 0.14, cream, a, b); shell(up, [[7.0, 2.8], B, [7.2, 2.6]], 0.16, cream, BACK, FRONT);
    for (const [a, b] of [[BACK + 0.16, FRONT - 0.16]]) { const h = new BufferGeometry(); h.setAttribute('position', new Float32BufferAttribute([A[0], A[1], a, A[0], A[1], b, B[0], B[1], a, B[0], B[1], b], 3)); h.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); h.setIndex([0, 1, 2, 1, 3, 2]); h.computeVertexNormals(); const o = add(up, h, glass, -0.05, 0, 0); o.receiveShadow = false; o.renderOrder = 5; }
    for (const [x, y] of [A, B]) tube(up, [[x, y, BACK - 0.05], [x, y, -2], [x, y, FRONT + 0.12]], 0.075, cream, 4);
    // 车头的脸：奶油色的 V、两只大灯、中间一枚爪印
    const len = [0]; const face = between(nose, 0.9, 2.62); for (let i = 1; i < face.length; i++) len.push(len[i - 1] + hypot(face[i][0] - face[i - 1][0], face[i][1] - face[i - 1][1])); const on = (t) => { let i = 1; while (i < len.length - 1 && len[i] < t) i++; const k = clamp((t - len[i - 1]) / (len[i] - len[i - 1]), 0, 1); return [lerp(face[i - 1][0], face[i][0], k), lerp(face[i - 1][1], face[i][1], k)]; };
    { const NZ = 40, NV = 14, pos = [], uv = [], ix = []; for (let j = 0; j <= NZ; j++) { const z = lerp(BACK, FRONT, j / NZ), w = 1 - abs(z - zc) / 2.75, deep = 0.06 + 1.25 * w ** 1.35; for (let i = 0; i <= NV; i++) { const [x, y] = on((i / NV) * deep); pos.push(x + 0.014, y + 0.004, z); uv.push(z * 0.35, y * 0.35); if (i < NV && j < NZ) { const k = j * (NV + 1) + i; ix.push(k, k + NV + 1, k + 1, k + 1, k + NV + 1, k + NV + 2); } } } const v = new BufferGeometry(); v.setIndex(ix); v.setAttribute('position', new Float32BufferAttribute(pos, 3)); v.setAttribute('uv', new Float32BufferAttribute(uv, 2)); v.computeVertexNormals(); flat(add(up, v, cream)); }
    for (const z of [-3.85, -0.15]) { cyl(up, 0.4, 0.42, 0.14, M.ceramic, 7.6, 1.78, z, [0, 0, -PI / 2]); const o = add(up, new SphereGeometry(0.33, 24, 12, 0, PI * 2, 0, PI / 2), beam, 7.66, 1.78, z, [0, 0, -PI / 2]); o.scale.y = 0.34; o.castShadow = false; }
    { const q = new Group(); q.position.set(7.6, 2.02, zc); q.rotation.set(0, PI / 2, 0); up.add(q); cyl(q, 0.34, 0.36, 0.08, M.ceramic, 0, 0, 0, [PI / 2, 0, 0]); const dot = (x, y, r) => { add(q, new SphereGeometry(r, 12, 8), M.coral, x, y, 0.045).scale.z = 0.3; }; dot(0, -0.08, 0.12); for (const [x, y] of [[-0.16, 0.05], [-0.06, 0.14], [0.06, 0.14], [0.16, 0.05]]) dot(x, y, 0.05); }
    // 剖面这一圈的包边，侧影就靠它
    for (const P of [between(rear, F1, H + 0.02), [[6.02, 4.32], A, ...nose.filter((q) => q[1] >= F1)]]) shell(up, inset(P, -0.03), 0.24, cream, FRONT, FRONT + 0.12); box(up, 12.82, 0.13, 0.17, cream, 1.15, F1 - 0.005, FRONT + 0.09);
    rail(g, [-5.06, 0, FRONT + 0.04], [6.75, 0, FRONT + 0.04], 6); helm(up); galley(up); lamp(g, 0, 0.6, 0.1, 2.75, 0.32, F1); return done(g);
  };
  // 仪表台和方向盘：老巴士那种，盘子几乎是平的
  const helm = (g) => {
    const y = F1 + 0.87; box(g, 0.62, 0.1, 5.2, M.oak, 6.78, y - 0.05, -2.05); cyl(g, 0.05, 0.05, 5.2, M.oak, 6.47, y - 0.05, -2.05, [PI / 2, 0, 0]); box(g, 0.08, 0.8, 5.3, wall, 6.56, F1 + 0.4, -2.05);
    cyl(g, 0.2, 0.2, 0.05, M.ceramic, 6.5, F1 + 0.52, -0.9, [0, 0, PI / 2]); box(g, 0.05, 0.34, 0.9, cream, 6.51, F1 + 0.5, -2.7); for (const z of [-2.98, -2.42]) cyl(g, 0.05, 0.05, 0.06, M.coral, 6.48, F1 + 0.5, z, [0, 0, PI / 2]);
    const q = new Group(); q.position.set(6.22, F1 + 0.95, -0.9); q.rotation.z = 0.47; g.add(q); add(q, new TorusGeometry(0.46, 0.045, 12, 48), M.oak, 0, 0, 0, [PI / 2, 0, 0]); add(q, new SphereGeometry(0.1, 16, 10), M.coral, 0, 0, 0).scale.y = 0.6; for (const a of [0.5, 2.64, 4.71]) box(q, 0.4, 0.035, 0.06, M.oak, cos(a) * 0.24, -0.01, sin(a) * 0.24, [0, -a, 0]); cyl(q, 0.04, 0.05, 0.5, M.oak, 0, -0.27, 0);
    // 驾驶座、副驾驶座：两块圆绒垫，贴着地
    for (const [x, z, m] of [[...SEATS[0], M.coral], [...SEATS[1], M.sageMatte]]) { cyl(g, 0.58, 0.6, 0.02, m, x, F1 + 0.035, z, null, 40); flat(add(g, new TorusGeometry(0.5, 0.012, 6, 48), M.cream, x, F1 + 0.046, z, [PI / 2, 0, 0])); }
    // 后视镜下面挂一颗布草莓
    box(g, 0.06, 0.18, 0.5, cream, 6.0, 4.12, -2); tube(g, [[5.98, 4.05, -2], [5.97, 3.9, -2], [5.97, 3.76, -2]], 0.01, M.oak, 4); const b = add(g, new SphereGeometry(0.12, 14, 12), M.coral, 5.97, 3.64, -2); b.scale.set(0.9, 1.15, 0.9); const l = add(g, new SphereGeometry(0.09, 10, 6), M.leaf, 5.97, 3.76, -2); l.scale.y = 0.3;
  };
  // 坡道底下的灶台
  const galley = (g) => {
    const [x0, x1] = GALLEY, z = -3.62, d = z - BACK, w = x1 - x0, cx = (x0 + x1) / 2, h = 1.12; box(g, w, h - 0.12, d - 0.1, sage, cx, F1 + 0.12 + (h - 0.12) / 2, (BACK + z) / 2 - 0.03); box(g, w - 0.1, 0.12, d - 0.24, M.dark, cx, F1 + 0.06, (BACK + z) / 2 - 0.06); box(g, w + 0.08, 0.09, d + 0.05, M.oak, cx, F1 + h + 0.045, (BACK + z) / 2 + 0.02);
    for (let i = 0; i < 3; i++) { const x = x0 + (w * (i + 0.5)) / 3; flatShape(g, rounded(x - w / 6 + 0.06, x + w / 6 - 0.06, F1 + 0.2, F1 + h - 0.08, 0.07), 0.04, cream, z - 0.09); add(g, new SphereGeometry(0.045, 12, 8), M.coral, x + (i % 2 ? -0.32 : 0.32), F1 + 0.72, z - 0.03); }
    const y = F1 + h + 0.09; // 灶上一只锅、一把壶，边上叠两只碗
    cyl(g, 0.3, 0.27, 0.3, M.coral, -0.52, y + 0.15, -4.15); cyl(g, 0.31, 0.31, 0.04, M.ceramic, -0.52, y + 0.32, -4.15); add(g, new SphereGeometry(0.05, 10, 8), M.oak, -0.52, y + 0.38, -4.15); for (const s of [-1, 1]) add(g, new TorusGeometry(0.07, 0.02, 6, 14), M.coral, -0.52 + s * 0.31, y + 0.2, -4.15);
    const pot = new Group(); pot.position.x = 0.86; g.add(pot); const k = add(pot, new SphereGeometry(0.27, 24, 16), M.ceramic, -2.35, y + 0.24, -4.15); k.scale.y = 0.92; tube(pot, [[-2.12, y + 0.22, -4.12], [-1.98, y + 0.3, -4.1], [-1.9, y + 0.42, -4.09]], 0.045, M.ceramic, 8); tube(pot, [[-2.56, y + 0.38, -4.15], [-2.5, y + 0.66, -4.15], [-2.2, y + 0.66, -4.15], [-2.14, y + 0.38, -4.15]], 0.025, M.oak, 16); add(pot, new SphereGeometry(0.045, 10, 8), M.coral, -2.35, y + 0.52, -4.15);
    for (let i = 0; i < 3; i++) cyl(g, 0.2 - i * 0.012, 0.13, 0.08, [M.ceramic, M.sageMatte, M.ceramic][i], 0.15, y + 0.05 + i * 0.06, -4.1); box(g, 0.56, 0.05, 0.42, wall, 0.82, y + 0.025, -4.1);
  };

  // —— 车顶 ——  连着车厢的天花板。开了顶篷就给坡道留个口
  const roofPlate = (g, open) => {
    const mid = (x0, x1, z0, z1) => { box(g, x1 - x0, 0.1, z1 - z0, cream, (x0 + x1) / 2, -0.05, (z0 + z1) / 2); box(g, x1 - x0, 0.1, z1 - z0, wall, (x0 + x1) / 2, -0.15, (z0 + z1) / 2); }, z = -3.45;
    if (open) { mid(-4.4, 5.2, z, FRONT); mid(-4.4, -1.3, BACK - T, z); mid(1.5, 5.2, BACK - T, z); for (const x of [-1.33, 1.5]) box(g, 0.08, 0.26, z - BACK, post, x, -0.1, (z + BACK) / 2); box(g, 2.9, 0.26, 0.08, post, 0.1, -0.1, z + 0.03); } else mid(-4.4, 5.2, BACK - T, FRONT);
    const up = new Group(); up.position.y = -ROOF; g.add(up); const r = between(smooth(REAR), 4.35, ROOF), b = smooth(BROW); shell(up, r, 0.16, cream, BACK - T, FRONT); shell(up, b, 0.16, cream, BACK - T, FRONT); shell(up, inset([...r, ...b], -0.03), 0.26, cream, FRONT, FRONT + 0.12); tube(up, [[-5.05, 4.3, FRONT + 0.14], [-4.7, 4.47, FRONT + 0.14], [-4.3, 4.5, FRONT + 0.14], [0, 4.5, FRONT + 0.14], [5.1, 4.5, FRONT + 0.14], [5.7, 4.4, FRONT + 0.14], [6.05, 4.2, FRONT + 0.14]], 0.05, M.coral, 60);
  };
  // 还没铺露台的时候，车顶架子上捆着行李
  const luggage = (g) => {
    for (const x of [2.1, 5.0]) for (const z of [-4.2, 0.2]) box(g, 0.1, 0.24, 0.1, M.oak, x, 0.12, z); for (const z of [-4.2, 0.2]) box(g, 3.2, 0.08, 0.1, M.oak, 3.55, 0.26, z); for (let i = 0; i < 6; i++) box(g, 0.1, 0.06, 4.7, post, 2.2 + i * 0.54, 0.31, -2);
    box(g, 1.7, 0.62, 1.3, M.coral, 3.1, 0.66, -0.7); for (const x of [2.7, 3.5]) box(g, 0.12, 0.65, 1.33, M.oak, x, 0.66, -0.7); tube(g, [[2.85, 0.7, -0.04], [2.9, 0.82, 0.04], [3.3, 0.82, 0.04], [3.35, 0.7, -0.04]], 0.035, M.oak, 12); cyl(g, 0.34, 0.34, 1.6, check, 4.6, 0.68, -1, [PI / 2, 0, 0]); for (const z of [-1.5, -0.5]) add(g, new TorusGeometry(0.345, 0.03, 6, 28), M.oak, 4.6, 0.68, z); box(g, 1.9, 0.42, 1.2, wall, 3.3, 0.56, -2.9);
  };

  // —— 顶篷 ——  盖子底下一圈条纹布，前面敞开
  const under = (x) => lerp(LID.y[0], LID.y[1], (x - LID.x[0]) / (LID.x[1] - LID.x[0])) - ROOF;
  const tent = () => {
    const g = new Group(), [x0, x1] = F[2].area, X0 = x0 - 0.06, X1 = x1 + 0.06, open = n > 3; roofPlate(g, true); if (!open) luggage(g);
    box(g, x1 - x0 + 0.3, 0.16, 0.14, post, (x0 + x1) / 2, 0.02, FRONT + 0.06); lay(g, quilt, [x0, x1, -3.44, FRONT - 0.01], F[2].cloth, 0.5); lay(g, quilt, [x0, -1.31, BACK + 0.01, -3.44], F[2].cloth, 0.5);
    // 布墙：横着打褶，像手风琴
    const drape = (a, b, ha, hb, hole) => { const L = hypot(b[0] - a[0], b[1] - a[1]), N = ceil(L * (lite ? 4 : 8)), K = 30, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, pos = [], uv = [], ix = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const t = i / N, v = j / K, y = v * lerp(ha, hb, t), o = 0.05 * abs(((v * 7) % 1) * 2 - 1) - 0.025; pos.push(lerp(a[0], b[0], t) + nx * o, y, lerp(a[1], b[1], t) + nz * o); uv.push(t * L * 0.5, y * 0.5); if (i < N && j < K) { const s = (t + 0.5 / N) * L; if (hole && s > hole[0] && s < hole[1] && y < hole[2] - 0.05) continue; const k = j * (N + 1) + i; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } } const h = new BufferGeometry(); h.setIndex(ix); h.setAttribute('position', new Float32BufferAttribute(pos, 3)); h.setAttribute('uv', new Float32BufferAttribute(uv, 2)); h.computeVertexNormals(); add(g, h, sail); };
    const hl = under(X0), hr = under(X1), zb = BACK - 0.06, zf = FRONT - 0.1; drape([X0, zb], [X1, zb], hl, hr); drape([X0, zf], [X0, zb], hl, hl); const dz = [-3.12, -1.88]; drape([X1, zb], [X1, zf], hr, hr, open && [dz[0] - zb, dz[1] - zb, 1.95]);
    if (open) { for (const z of dz) box(g, 0.1, 2, 0.08, post, X1, 1, z); box(g, 0.1, 0.09, dz[1] - dz[0] + 0.08, post, X1, 1.96, (dz[0] + dz[1]) / 2); ramp(g, RAMPS[2], ROOF, []); }
    for (const [x, h] of [[X0, hl], [X1, hr]]) for (const z of [zf + 0.05, zb]) cyl(g, 0.055, 0.055, h, M.oak, x, h / 2, z);
    rail(g, [X0, 0, FRONT + 0.04], [X1, 0, FRONT + 0.04], 3); rail(g, [-1.36, 0, -3.42], [X1, 0, -3.42], 2); ramp(g, RAMPS[1], ROOF, [-1], 0.62); lamp(g, 1, -0.4, -0.5, under(-0.4) - 0.04, 0.3, ROOF);
    return done(g);
  };
  // —— 露台 ——
  const terrace = () => {
    const g = new Group(), [x0, x1, z0, z1] = F[3].area, w = x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = 11, d = (z1 - z0) / k; for (let i = 0; i < k; i++) box(g, w, 0.12, d - 0.03, wall, cx, -0.06, z0 + (i + 0.5) * d); for (const x of [x0 + 0.3, 4, x1 - 0.5]) box(g, 0.14, 0.1, z1 - z0, M.oak, x, -0.17, cz); for (const x of [x0 + 0.3, 4]) for (const z of [z0 + 0.5, z1 - 0.1]) box(g, 0.14, 0.16, 0.14, M.oak, x, -0.27, z); for (const z of [z0 + 0.5, z1 - 0.1]) box(g, 0.14, 0.52, 0.14, M.oak, 5.75, -0.42, z);
    box(g, w + 0.1, 0.2, 0.12, post, cx, -0.06, z1 + 0.06); box(g, 0.12, 0.2, z1 - z0 + 0.1, post, x1 + 0.06, -0.06, cz);
    rail(g, [x0 + 0.02, 0, z1 + 0.05], [x1 + 0.05, 0, z1 + 0.05], 3); rail(g, [x1 + 0.05, 0, z1], [x1 + 0.05, 0, z0 + 0.05], 3); rail(g, [x0 + 0.02, 0, z0], [x1 + 0.05, 0, z0], 3);
    cyl(g, 0.055, 0.07, 3.2, M.oak, x1 + 0.12, 1.5, z1 + 0.12); add(g, new SphereGeometry(0.1, 14, 10), cream, x1 + 0.12, 3.14, z1 + 0.12);
    // 后栏杆上挂一条花箱
    box(g, 2.6, 0.3, 0.34, sage, 3.6, 0.62, z0 - 0.22); for (let i = 0; i < 15; i++) { const x = 2.45 + i * 0.165, l = add(g, new SphereGeometry(0.17, 8, 6), M.leaf, x, 0.86 + 0.05 * sin(i * 3), z0 - 0.22 + 0.06 * cos(i * 5)); l.scale.set(1, 0.75, 0.9); if (i % 2) add(g, new SphereGeometry(0.08, 10, 8), i % 4 === 1 ? M.coral : cream, x, 1.0 + 0.04 * sin(i * 3), z0 - 0.1); }
    return done(g);
  };
  // —— 盖子 ——  没升起来就趴在车顶上
  const lid = () => {
    const g = new Group(), low = new Group(); low.position.y = -ROOF; g.add(low); awning(low); g.userData.lamps = low.userData.lamps.map(([x, y, z]) => [x, y - ROOF, z]); // 遮阳布跟着盖子走，布置哪一块都不挡
    const shut = n <= LEAST, [x0, x1] = LID.x, [z0, z1] = LID.z, L = x1 - x0, tilt = shut ? 0 : atan2(LID.y[1] - LID.y[0], L), q = new Group(); if (shut) { roofPlate(g, false); luggage(g); } q.position.set(shut ? -4.6 : x0, shut ? 0.02 : LID.y[0] - ROOF, 0); q.rotation.z = tilt; g.add(q); const len = shut ? 5.9 : L / cos(tilt);
    const s = rounded(-0.02, len, 0, 0.3, 0.14), e = scaleUv(new ExtrudeGeometry(s, { depth: z1 - z0 - 0.2, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 8 })); e.translate(0, 0, z0 + 0.1); add(q, e, cream); box(q, len - 0.5, 0.05, z1 - z0 - 0.7, sage, len / 2, 0.4, (z0 + z1) / 2); if (!shut) box(q, len - 0.3, 0.03, z1 - z0 - 0.3, wall, len / 2, -0.105, (z0 + z1) / 2); for (const z of [-3.6, -2, -0.4]) box(q, len - 1, 0.06, 0.12, cream, len / 2, 0.44, z);
    if (shut) { strand(g, [[-5.1, -0.35, 0.95], [-2, -0.42, 0.98], [0.5, -0.32, 0.98], [3, -0.42, 0.98], [5.6, -0.3, 0.95]], 22); return done(g); }
    // 灯串：盖子前沿，一头垂到遮阳布的杆子，一头拉到露台的杆子
    const e0 = [x0 + 0.1, LID.y[0] - ROOF - 0.12, z1 + 0.06], e1 = [x1 - 0.06, LID.y[1] - ROOF - 0.12, z1 + 0.06], P = []; if (n > 3) P.push([[AWNING.x[0], AWNING.y[0] + 0.16 - ROOF, AWNING.z[1]], e0, 0.9, 13]); P.push([e0, e1, 0.22, 16]); if (n > 3) P.push([e1, [F[3].area[1] + 0.12, F[3].y + 3.1 - ROOF, FRONT + 0.12], 0.7, 12]);
    const pts = []; for (const [a, b, sag, k] of P) for (let i = 0; i < k; i++) { const t = i / k; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } pts.push(P[P.length - 1][1]); strand(g, pts, pts.length - 1); return done(g);
  };
  const strand = (g, pts, N) => { const C = tube(g, pts, 0.012, cord, pts.length * 5), curve = C.geometry.parameters.path, m = new Matrix4(), v = new Vector3(); C.castShadow = false; bulbs = new InstancedMesh(pearl(), bulb, N); for (let i = 0; i < N; i++) { curve.getPoint((i + 0.5) / N, v); m.setPosition(v.x, v.y - 0.09, v.z); bulbs.setMatrixAt(i, m); } g.add(bulbs); wire(true); };
  const cold = new Color('#cdbb98'), warm = new Color('#ffe2ad'), hot = new Color(), one = new Color(), none = new Color(1, 1, 1);
  function wire(force) { if (!bulbs || (!force && lit === glowTo && wire.at === round(dusk * 50))) return; wire.at = round(dusk * 50); const N = bulbs.count; hot.copy(warm).multiplyScalar(1 + 0.7 * dusk); for (let i = 0; i < N; i++) bulbs.setColorAt(i, one.lerpColors(cold, hot, clamp(lit * (N / 2 + 1) - abs(i + 0.5 - N / 2), 0, 1) * (0.55 + 0.45 * dusk)).multiply(dress.tint ? dress.tint(i) : none)); bulbs.instanceColor.needsUpdate = true; }

  // —— 搭和拆 ——  parts：0 院子、1 车厢、2 车顶（或顶篷）、3 露台、最后是盖子
  const clear = () => { split(); for (const p of parts) { root.remove(p.g); p.g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } parts = []; bulbs = null; spots = []; };
  const relamp = () => { split(); for (const p of parts) for (const w of p.g.children.filter((o) => o.userData.lamp)) { const m = lampOf(w.userData.lamp); p.g.remove(w); w.traverse((o) => o.geometry?.dispose()); p.g.add(m); } if (bulbs) { bulbs.geometry.dispose(); bulbs.geometry = pearl(); wire(true); } };
  // 平时几块地不分开动，把它们再接成一整块画（少十几次）；一抬、一落、一收就换回一块块的
  let whole = null; const split = () => { if (!whole) return; root.remove(whole); for (const o of whole.children) o.geometry.dispose(); whole = null; for (const p of parts) for (const o of p.g.children) if (o.userData.joined) { o.visible = true; o.userData.joined = false; } };
  const unite = () => {
    const bins = new Map(); for (const p of parts) for (const o of p.g.children) for (const m of o.userData.lamp ? o.children : [o]) if (m.isMesh && !m.isInstancedMesh && m.geometry.index && (m.material === skin.mat || m.material === glass)) bins.has(m.material) ? bins.get(m.material).push([m, p.base]) : bins.set(m.material, [[m, p.base]]);
    whole = new Group(); for (const [mt, L] of bins) {
      const g = new BufferGeometry(), nv = L.reduce((a, [m]) => a + m.geometry.attributes.position.count, 0), ni = L.reduce((a, [m]) => a + m.geometry.index.count, 0);
      for (const [key, { array: { constructor: A }, itemSize: z, normalized: q }] of Object.entries(L[0][0].geometry.attributes)) { const a = new A(nv * z); let at = 0; for (const [m, y] of L) { a.set(m.geometry.attributes[key].array, at); if (key === 'position') for (let i = at + 1; i < at + m.geometry.attributes.position.array.length; i += 3) a[i] += y; at += m.geometry.attributes[key].array.length; } g.setAttribute(key, new BufferAttribute(a, z, q)); }
      const ix = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, i = 0; for (const [m] of L) { for (const e of m.geometry.index.array) ix[i++] = e + v; v += m.geometry.attributes.position.count; } g.setIndex(new BufferAttribute(ix, 1));
      const o = new Mesh(g, mt); o.castShadow = o.receiveShadow = mt === skin.mat; o.renderOrder = L[0][0].renderOrder; whole.add(o);
    }
    for (const p of parts) for (const o of p.g.children) if (o.userData.lamp || o.material === skin.mat || o.material === glass) { o.visible = false; o.userData.joined = true; } root.add(whole);
  };
  // 露营车有自己的院子，窝里原来的围栏、垫料、桌面整套收起来，拆掉时放回去
  let tray = null; const stow = (on) => { if (on && !tray) tray = room.group.children.filter((o) => (o.isMesh || o === room.flat || o === room.table) && o.visible); for (const o of tray || []) o.visible = !on; if (!on) tray = null; };
  const make = (k) => {
    while (paintOne()); clear(); n = k; root.visible = true; stow(true); sunlight(); reseed(7120);
    const list = [yard, cabin, tent, terrace].slice(0, n); list.forEach((f, l) => parts.push({ g: f(), base: F[l].y, y: 0, m: null, gone: false })); parts.push({ g: lid(), base: ROOF, y: 0, m: null, gone: false }); for (const p of parts) { root.add(p.g); p.g.position.y = p.base; }
  };
  const kept = { sun: room.sun.position.clone(), aim: room.sun.target.position.clone(), cam: { ...room.sun.shadow.camera }, branch: room.branch.position.clone(), fog: scene.fog };
  const sunlight = (off) => {
    const { sun, branch } = room, c = sun.shadow.camera, dir = new Vector3(-4.6, 7.6, 10).normalize();
    if (off) { sun.position.copy(kept.sun); sun.target.position.copy(kept.aim); for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) c[k] = kept.cam[k]; branch.position.copy(kept.branch); branch.scale.setScalar(1); scene.fog = kept.fog; }
    else { sun.target.position.set(sided ? -4.3 : -1.2, 1.6, 0); sun.position.copy(sun.target.position).addScaledVector(dir, 24); Object.assign(c, { left: sided ? -14.8 : -11.6, right: sided ? 14.8 : 11.6, top: sided ? 10.4 : 9, bottom: sided ? -8.8 : -7.4, near: 1, far: 48 }); branch.position.copy(sun.target.position).addScaledVector(dir, 17).add(new Vector3(-2, 1, 0)); branch.scale.setScalar(1.5); scene.fog ||= new Fog(0x8a6442, 60, 140); } c.updateProjectionMatrix();
  };
  const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t, both = (t) => t * t * (3 - 2 * t);
  const move = (p, y, dur, wait = 0, ease = both, end) => { split(); p.g.visible = true; p.m = { a: p.y, b: y, t: -wait, dur, ease, end }; };
  const finish = () => { for (let k = 0; k < 40 && (plan.length || parts.some((p) => p.m) || lit !== glowTo); k++) api.update(0, 0.5, dusk); };
  const night = new Color('#3d4c74'), white = new Color(1, 1, 1), fogDay = new Color('#b98a5c'), fogNight = new Color('#2a1c13');
  const api = {
    glim: lights, kit: { M, wall, post, cream, sail, duck, check, sheet, mat, pane, frame, string, bulb, rail, hem, lay, done, pearl }, // 给侧屋用的灯和料
    side(on) { if (on === sided) return; sided = on; if (!n) return; if (api.busy) finish(); const l = lit, was = shown; make(n); lit = glowTo = l; wire(true); shown = null; if (was !== null) api.show(was, true); },
    root, lift: LIFT, get n() { return n; }, get parts() { return parts; }, get busy() { return plan.length > 0 || parts.some((p) => p.m); },
    // 搭到 k 块地（2、3、4）。grow：盖子先抬起来，新的一块落下去，盖子再合上；land(l) 落稳一块叫一次，盖子是 k。返回要几秒
    build(k, how = {}) {
      if (api.busy) finish(); k = clamp(k, LEAST, F.length); shown = null; const was = n; if (k === was) return 0;
      if (!how.grow || how.still) { make(k); lit = glowTo = 1; wire(true); return 0; }
      const land = (l) => () => how.land?.(l), drop = (from, wait) => { lit = glowTo = 0; wire(true); let t = wait; for (let l = from; l < k; l++) { parts[l].y = 12; move(parts[l], 0, 0.9, t, out, land(l)); t += 0.45; } const top = parts[k]; top.y = from > 1 || !was ? 12 : 9; move(top, 0, 0.75, t + 0.2, out, () => { glowTo = 1; land(k)(); }); for (const p of parts) p.g.position.y = p.base + p.y; return t + 0.95 + 0.8; };
      if (!was) { make(k); return drop(1, 0.1); } // 头一回搬来：院子和底盘先在，车厢落上去
      for (let l = min(k, was); l < parts.length; l++) move(parts[l], 9, 0.45, 0, inn); plan.push([0, (e) => { if (e < 0.46) return false; make(k); drop(was, 0); return true; }]); return 0.46 + 0.45 * max(0, k - was) + 0.95 + 0.8;
    },
    skip: finish,
    // 先备料：一回画一张贴图，都好了再编着色器
    prime(compile) { if (made < PAINTS.length) { paintOne(); return true; } if (n) { compile?.(); return false; } const old = scene.fog, tmp = new Group(), one = new Group(); box(one, 1, 1, 1, wall, 0, 0, 0); box(one, 1, 1, 1, glass, 0, 0, 0); done(one); tmp.add(one); const im = new InstancedMesh(pearl(), bulb, 1); im.setColorAt(0, white); tmp.add(im); root.add(tmp); root.visible = true; scene.fog ||= new Fog(0x8a6442, 60, 140); try { compile?.(); } finally { root.remove(tmp); tmp.traverse((o) => o.geometry?.dispose()); im.dispose(); root.visible = false; scene.fog = old; } return false; },
    show(l = null, still) { if (l === shown) return; shown = l; if (!n) return; if (api.busy) finish(); split(); parts.forEach((p, i) => { p.g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.renderOrder = l !== null && i === l ? 2 : 0; }); const gone = l !== null && i > l; if (gone === p.gone) return; p.gone = gone; if (still) { split(); p.y = gone ? LIFT : 0; p.g.position.y = p.base + p.y; p.g.visible = !gone; } else move(p, gone ? LIFT : 0, 0.35, 0, gone ? inn : out, gone ? () => { p.g.visible = false; } : null); }); },
    rise: (l) => (l < n && parts[l]?.y) || 0, seen: (l) => l < n && !!parts[l]?.g.visible, look: null, get bulbs() { return bulbs; }, get lit() { return lit; },
    get lamps() { return parts.flatMap((p) => (p.g.visible ? p.g.children.filter((o) => o.userData.lamp).flatMap((o) => o.userData.lamp.map(([x, y, z]) => [x, y + p.base + p.y, z])) : [])); }, // 灯罩在哪儿，给 grade.js
    update(t, dt, d, sky, lamps) { const on1 = lamps || (() => d); // 灯亮到几成，见 house.js
      dusk = on1(0.7); bulb.userData.day.value = 1 - d; if (!n) return; for (const q of [...plan]) { q[0] += dt; if (q[1](q[0])) plan = plan.filter((o) => o !== q); }
      for (const p of parts) if (p.m) { const m = p.m; m.t += dt; const e = clamp(m.t / m.dur, 0, 1); p.y = lerp(m.a, m.b, m.ease(e)); p.g.position.y = p.base + p.y; if (e === 1) { p.m = null; m.end?.(); } }
      if (!whole && !plan.length && !parts.some((p) => p.m || p.gone || p.y)) unite();
      if (lit !== glowTo) { lit = glowTo > lit ? min(glowTo, lit + dt / 0.8) : glowTo; wire(true); } else wire();
      lights.forEach((p, i) => { const on = 0.6 + 12 * on1(lights.length > 1 ? (0.5 * i) / lights.length : 0), all = lights.length < 2, q = all ? [0, 4.4, 4.2] : spots[i]; if (q) p.position.set(...q); p.distance = all ? 26 : 11; p.intensity = MathUtils.damp(p.intensity, q && (all || !parts[[1, 2, parts.length - 1][i]]?.gone) ? on * (all ? 2.4 : 1) : 0, 9, dt); });
      const u = veil.uniforms.a; u.value = MathUtils.damp(u.value, shown ? 0.32 : 0, 10, dt); shade.visible = u.value > 0.004;
      const { uGlow, uBeam, uPane } = skin.u; uGlow.value.set('#ffb75a').multiplyScalar(0.35 + 1.15 * on1(0.1)); uBeam.value.set('#ffd48a').multiplyScalar(0.08 + 1.5 * on1(0.1)); uPane.value.lerpColors(white, night, d); room.fill.intensity = 0.42 - 0.2 * d; if (scene.fog) scene.fog.color.lerpColors(fogDay, fogNight, d);
    },
    // 给 looks.js 挂东西：parts 按第几块地排，原点在那块地的楼面上，最后是盖子。hang 是 [第几块, 从 x, 到 x, 高, 垂几下]，贴着车厢后墙、压在窗帘杆上头
    mount(k = n) { return { n: k, sided, parts: parts.map((p) => p.g), string, hang: [[1, -4.7, 5.6, 2.68, 5]], extra() {}, lights(d, plain) { dress = plain ? { shade: null, bulb: null, tint: null } : { ...d }; relamp(); }, bulbsAt() { const m = new Matrix4(), v = new Vector3(); return Array.from({ length: bulbs.count }, (_, i) => { bulbs.getMatrixAt(i, m); return v.setFromMatrixPosition(m).toArray(); }); }, ripple() { lit = 0; glowTo = 1; } }; },
    // 别的东西放哪儿：wide 电脑，tall 竖屏。a 朝向，k 大小，y 是底
    anchors() { return sided ? { ...ANCHORS, shelf: { ...ANCHORS.shelf, wide: { x: 11.6, y: -0.5, z: 2.9, a: -0.1, k: 0.98 } } } : ANCHORS; }, // 左边支了帐篷，储物架挪到右边
    ground: { height: grass, litter: false, tray: false },
    dispose() { clear(); n = 0; stow(false); sunlight(true); scene.remove(root); stage.traverse((o) => o.geometry?.dispose()); shade.geometry.dispose(); skin.dispose(); for (const m of own) m.dispose(); for (const p of lights) p.dispose(); },
  };
  return api;
}
// 小帐篷的厚帆布：米色，看得出经纬，隔一段一道双线的缝
function duckcloth() { return canvas(256, 256, (g, w, h) => { g.fillStyle = '#efdfc0'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { g.fillStyle = i % 2 ? 'rgba(130,95,55,.07)' : 'rgba(255,252,242,.16)'; g.fillRect(i, 0, 1.4, h); g.fillRect(0, i, w, 1.4); } for (let i = 0; i < 1600; i++) { g.fillStyle = i % 2 ? 'rgba(140,100,60,.09)' : 'rgba(255,253,246,.2)'; g.fillRect(rnd() * w, rnd() * h, 2, 5); } g.strokeStyle = 'rgba(176,120,80,.6)'; g.setLineDash([7, 5]); g.lineWidth = 1.6; for (const x of [6, 15]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.setLineDash([]); g.fillStyle = 'rgba(120,80,45,.12)'; g.fillRect(9, 0, 3, h); }); }
// 奶油色和珊瑚色的宽条纹布
function stripes() { return canvas(256, 256, (g, w, h) => { g.fillStyle = '#fbf1de'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9907a'; g.fillRect(0, 0, w / 2, h); g.globalAlpha = 0.07; g.fillStyle = '#5a3018'; for (let i = 0; i < w; i += 4) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } g.globalAlpha = 0.5; g.strokeStyle = '#fff8ea'; g.setLineDash([7, 6]); g.lineWidth = 1.6; for (const x of [6, w / 2 - 6]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }); }
// 车厢地上的格子绒布，颜色很淡，鼠在上面看得清
function tiles() { return canvas(256, 256, (g, w, h) => { g.fillStyle = '#e9d4ae'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6b888'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? 'rgba(255,252,244,.22)' : 'rgba(140,95,50,.10)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 3); } }); }
// 顶篷里的拼布褥子
function patch() { return canvas(512, 512, (g, w) => { const C = ['#b3c096', '#ecdab6', '#dda88c', '#e6c98f'], s = w / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = C[(i + j * 2) % 4]; g.fillRect(i * s, j * s, s, s); g.fillStyle = 'rgba(255,255,255,.35)'; if ((i + j) % 2) for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(i * s + ((k % 3) + 0.5) * (s / 3), j * s + (floor(k / 3) + 0.5) * (s / 3), 6, 0, 7); g.fill(); } } g.strokeStyle = 'rgba(120,75,45,.45)'; g.setLineDash([9, 7]); g.lineWidth = 2; for (let i = 0; i < 4; i++) for (const o of [6, s - 6]) { g.beginPath(); g.moveTo(i * s + o, 0); g.lineTo(i * s + o, w); g.moveTo(0, i * s + o); g.lineTo(w, i * s + o); g.stroke(); } for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,252,244,.2)' : 'rgba(120,80,50,.09)'; g.fillRect(rnd() * w, rnd() * w, 1.5, 3); } }); }
// 车牌
function sign() { return canvas(240, 80, (q, w, h) => { q.fillStyle = '#faf3e6'; q.fillRect(0, 0, w, h); q.strokeStyle = '#7f9f92'; q.lineWidth = 7; q.strokeRect(6, 6, w - 12, h - 12); q.fillStyle = '#4d6277'; q.font = '700 46px "Microsoft YaHei", "PingFang SC", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('吱 0009', w / 2, h / 2 + 3); }); }
// 门垫：草编的
function weave() {
  return canvas(280, 220, (g, w, h) => {
    g.fillStyle = '#7d5733'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 14) { const o = (y / 10) % 2 ? 7 : 0, e = min(x, w - 14 - x), band = (e > 20 && e < 50) || (e > 62 && e < 70); g.fillStyle = band ? ['#efe0c2', '#e6d3b0'][(x / 14) % 2] : ['#b98650', '#a87440', '#c4925c'][(x / 14 + y / 10) % 3]; g.beginPath(); g.ellipse(x + o + 3, y + 5, 7.2, 4.3, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,245,225,.25)'; g.fillRect(x + o - 1, y + 2.4, 8, 1.4); }
  });
}
// 车窗外：天和一点树影
function view() {
  return canvas(96, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f8f3dd'); s.addColorStop(0.6, '#eef0d2'); s.addColorStop(1, '#cbdba8'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = rnd() * w, y = h - rnd() ** 1.8 * h * 0.6, r = 8 + rnd() * 14, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, ['rgba(150,180,112,.5)', 'rgba(190,206,146,.5)', 'rgba(126,160,96,.4)'][i % 3]); q.addColorStop(1, 'rgba(160,185,120,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  });
}
