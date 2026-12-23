// 多层小楼：楼板、墙、坡道、护栏、屋顶、灯、背后虚掉的房间，外加整栋楼的取景。尺寸都在 levels.js
// 一层一组，坐标从那层楼面算起，布置时能一层层提走。只有一层的家和仓鼠家不经过这里
import {
  Color, CylinderGeometry, BackSide, DoubleSide, ExtrudeGeometry, Fog, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Path,
  PlaneGeometry, PointLight, Shape, ShaderMaterial, ShapeGeometry, SphereGeometry, Vector3,
} from 'three';
import { add, box, cyl, fuse, materials, tube } from './furniture.js';
import { BACK, EAVE, LV, PITCH, RAMPS, SLAB, WALL as T, X } from './levels.js';
import { canvas, gingham, plush, reseed, rnd, wood } from './textures.js';

const { hypot, sin, cos, tan, atan2, PI, max, min, abs, round, ceil } = Math;
const { clamp, lerp } = MathUtils;
const LIFT = 3.2, OUT = X + T, RAIL = 9.03, FAR = 60; // OUT 外墙皮，RAIL 门廊外侧的栏杆，FAR 背后那面墙多远
export const ridgeOf = (n) => LV[n - 1].y + EAVE + OUT * tan(PITCH);

// —— 背后的房间 ——  画一张，抹糊了贴在远处的弧面上。横竖都按窝里的单位画；s 往右，正后方是 0
const S0 = -129, S1 = 90, Y0 = -45, Y1 = 45;
function parlour(night) {
  return canvas(1024, 420, (g, w, h) => {
    const k = w / (S1 - S0), ky = h / (Y1 - Y0), c = (d, n) => (night ? n : d);
    g.setTransform(k, 0, 0, -ky, -S0 * k, Y1 * ky);
    const R = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); }, disc = (x, y, r, f, q = 1) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, r * q, 0, 0, 7); g.fill(); };
    const glow = (x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.5, `rgba(${col},${a * 0.35})`); q.addColorStop(1, `rgba(${col},0)`); R(x - r, y - r, r * 2, r * 2, q); };
    const wall = g.createLinearGradient(0, -9, 0, 40); wall.addColorStop(0, c('#c4a27a', '#3a2a20')); wall.addColorStop(1, c('#b28e67', '#241a16')); R(S0, Y0, S1 - S0, Y1 - Y0, wall);
    glow(-54, 10, 52, c('255,238,200', '70,92,140'), c(0.55, 0.3));
    // 窗光斜斜地落在墙上
    if (!night) { g.fillStyle = 'rgba(255,240,205,.34)'; for (const x of [-31, -21.5]) for (const y of [7, 15.5]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y - 2.6); g.lineTo(x + 8, y + 4.6); g.lineTo(x, y + 7.2); g.fill(); } }
    // 地板和踢脚线
    R(S0, Y0, S1 - S0, 36, c('#7d5436', '#241811')); R(S0, -9, S1 - S0, 1.7, c('#e6d2b2', '#4a382c'));
    glow(-34, -24, 46, '255,214,160', c(0.4, 0.05)); disc(-6, -33, 34, c('rgba(236,214,180,.55)', 'rgba(110,80,60,.3)'), 0.42); disc(-6, -33, 28, c('rgba(190,120,92,.4)', 'rgba(90,50,40,.3)'), 0.4);
    // 两扇窗，窗外有树
    for (const x of [-68, 62]) {
      R(x - 1.2, -0.4, 22.4, 21, c('#f4e7cf', '#54443a')); const sky = g.createLinearGradient(0, 1, 0, 20); sky.addColorStop(0, c('#cfe0b4', '#1d2a44')); sky.addColorStop(0.45, c('#f6f4da', '#2b3d61')); sky.addColorStop(1, c('#fffdf0', '#3a4f7a')); R(x, 0.8, 20, 18.6, sky);
      for (let i = 0; i < 16; i++) disc(x + 1.5 + rnd() * 17, 1.8 + rnd() ** 2 * 9, 1 + rnd() * 1.6, c(['#a9c385', '#c3d39b', '#8fae72'][i % 3], ['#1b2a34', '#22333c'][i % 2]));
      if (night) disc(x + 14, 15, 1.3, '#f4ecd0'); R(x + 9.4, 0.8, 1.2, 18.6, c('#f4e7cf', '#54443a')); R(x, 10.5, 20, 1, c('#f4e7cf', '#54443a')); R(x - 2.2, -1.6, 24.4, 1.4, c('#efdfc2', '#5a493c'));
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) R(x + 10 + s * (9.5 + i * 1.15) - 0.6, -5, 1.25, 27.5, i % 2 ? c('#e9cdb0', '#58402f') : c('#f3dcc2', '#694c38'));
      R(x - 7, 22, 34, 0.7, c('#8a5c38', '#3b281b'));
    }
    // 墙上两幅小画
    for (const [x, y, a, b, f] of [[-92, 6, 8, 10, '#a9b98f'], [-81, 9, 6, 6, '#d99a80'], [44, 9, 7, 9, '#d8b56c']]) { R(x - 0.7, y - 0.7, a + 1.4, b + 1.4, c('#8d6240', '#2c1d14')); R(x, y, a, b, c('#f5ead4', '#6d5a48')); g.globalAlpha = c(1, 0.45); disc(x + a / 2, y + b / 2, a * 0.28, f, 1.2); g.globalAlpha = 1; }
    // 书架：书、罐子、一盆垂下来的绿萝、一盏灯
    R(8, -9, 27, 22.6, c('#95653f', '#38261b')); for (const y of [-8, -1, 6]) R(9, y, 25, 5.9, c('#6b452b', '#20150f'));
    for (const y of [-8, -1, 6]) { let x = 9.8 + rnd() * 3; while (x < 31) { const q = 0.9 + rnd() * 1.2; if (rnd() < 0.2) { disc(x + 1.6, y + 1.7, 1.6, c('#ecdcc0', '#7b6550')); x += 4.2; continue; } g.globalAlpha = c(1, 0.5); R(x, y, q, 3.3 + rnd() * 1.7, ['#c9785c', '#e8cf9f', '#8fa07a', '#f0e2c6', '#7c93a0', '#b98a55'][Math.floor(rnd() * 6)]); g.globalAlpha = 1; x += q + 0.12; } }
    R(27.6, 13.6, 4, 3, c('#d98a72', '#6b4032')); for (let i = 0; i < 26; i++) disc(29.6 + (rnd() - 0.5) * 9, 17.5 - rnd() ** 1.6 * 13 * (i % 2) + rnd() * 2.4, 0.9 + rnd() * 0.8, c(['#6f9156', '#88a86b', '#5d7d49'][i % 3], ['#2f3d28', '#3b4a30'][i % 2]), 0.8);
    R(14.6, 13.6, 0.8, 3, c('#8a5c38', '#4a3222')); g.fillStyle = c('#fbeccb', '#ffdf9e'); g.beginPath(); g.moveTo(11.6, 16.4); g.lineTo(18.4, 16.4); g.lineTo(17, 21); g.lineTo(13, 21); g.fill(); if (night) { glow(15, 17.5, 30, '255,178,92', 0.62); glow(15, 17, 9, '255,220,150', 0.8); }
    // 地上一盆大叶子
    R(-42.5, -9, 5, 5.4, c('#ede0c8', '#58483b')); for (let i = 0; i < 22; i++) { const a = rnd() * PI, r = 2 + rnd() * 5.6; disc(-40 + cos(a) * r * 0.8, -3 + sin(a) * r, 1.5 + rnd() * 1.1, c(['#8a9a6e', '#9dac80', '#7a8c62'][i % 3], ['#26291f', '#2e3227'][i % 2]), 0.8); }
    // 抹糊：来回三遍均值。Safari 没有 ctx.filter，自己来
    g.setTransform(1, 0, 0, 1, 0, 0); const im = g.getImageData(0, 0, w, h), a = Float32Array.from(im.data), b = new Float32Array(a.length), r = 3;
    const pass = (src, dst, n, m, sn, sm) => { for (let j = 0; j < m; j++) for (let q = 0; q < 3; q++) { let v = 0; const at = (i) => src[(clamp(i, 0, n - 1) * sn + j * sm) * 4 + q]; for (let i = -r; i <= r; i++) v += at(i); for (let i = 0; i < n; i++) { dst[(i * sn + j * sm) * 4 + q] = v / (2 * r + 1); v += at(i + r + 1) - at(i - r); } } };
    for (let i = 0; i < 3; i++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1); }
    for (let i = 0; i < a.length; i++) if (i % 4 < 3) im.data[i] = a[i]; g.putImageData(im, 0, 0);
  });
}
function backdrop() {
  const day = parlour(false), night = parlour(true); for (const t of [day, night]) { t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = 1006; }
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false, dithering: true, uniforms: { day: { value: day }, night: { value: night }, k: { value: 0 } },
    vertexShader: 'varying vec2 u; void main() { u = vec2(1. - uv.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: '#include <common>\n#include <dithering_pars_fragment>\nuniform sampler2D day, night; uniform float k; varying vec2 u; void main() { gl_FragColor = vec4(mix(texture2D(day, u).rgb, texture2D(night, u).rgb, k), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <dithering_fragment>\n}',
  });
  const m = new Mesh(new CylinderGeometry(FAR, FAR, Y1 - Y0, 72, 1, true, PI - S1 / FAR, (S1 - S0) / FAR), mat); m.position.y = (Y0 + Y1) / 2; m.renderOrder = -1; return m;
}

// 拆掉里面的小组，全并到这一层名下，少画几十次
const weld = (g) => { const all = []; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isMesh && o.parent !== g) all.push(o); }); for (const o of all) g.attach(o); for (const o of [...g.children]) if (o.isGroup) g.remove(o); return fuse(g); };

export function createHouse(scene, room, lite) {
  const M = materials(), root = new Group(), own = []; root.visible = false; scene.add(root); reseed(4207);
  const std = (o) => { const m = new MeshStandardMaterial({ roughness: 0.8, ...o }); own.push(m); return m; }, keep = (m) => { own.push(m); return m; };
  const wall = std({ map: wood('#dfb983', '#9b6533', [1, 1], 3), roughness: 0.82 }), post = std({ map: wood('#d9ae76', '#8d5a2c'), roughness: 0.75 });
  const glass = keep(new MeshPhysicalMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false, side: DoubleSide }));
  const felt = [null, std({ map: plush('#efdcc0', [9, 3.6]), color: 0xf6ece0, roughness: 1 }), std({ map: gingham('#f3efdf', '#a9b98f', [15, 6]), color: 0xf4f1e6, roughness: 1 })];
  const curtain = std({ map: gingham('#fff4e2', '#d99a80', [5, 5]), side: DoubleSide, roughness: 1 }), mat = std({ map: weave(), roughness: 1 }), string = std({ color: 0xb08a5a, roughness: 1 });
  const paper = std({ color: 0xffe9c4, emissive: 0xffb75a, emissiveIntensity: 0.3 }), leaf = std({ color: 0x86a068, side: DoubleSide });
  const pane = keep(new MeshBasicMaterial({ map: view() })), bulb = keep(new MeshBasicMaterial({ color: 0xffffff })), veil = keep(new MeshBasicMaterial({ color: 0x1c0f06, transparent: true, opacity: 0, depthWrite: false, fog: false }));

  // 桌子有了边，后面才是房间。木纹和平时那张桌面对得上
  const stage = new Group(); root.add(stage);
  { const s = new Shape(), L = -46, R = 170, B = 23, F = -190, q = 4; s.moveTo(L, F); s.lineTo(R, F); s.lineTo(R, B - q); s.absarc(R - q, B - q, q, 0, PI / 2); s.lineTo(L + q, B); s.absarc(L + q, B - q, q, PI / 2, PI); s.closePath();
    const g = new ExtrudeGeometry(s, { depth: 1.1, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 4, curveSegments: 10 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 139.09 + 0.5, p.getY(i) / 116.67 + 0.5 + p.getZ(i) * 0.008);
    g.rotateX(-PI / 2); g.translate(0, -1.9, 0); const t = new Mesh(g, room.table.material); t.receiveShadow = true; stage.add(t); stage.add(backdrop()); }
  { // 楼梯旁边一盆花
    const g = new Group(); g.position.set(11, -0.5, -2.9); stage.add(g); const pot = [[0.62, 0.78, 1.2, 0.6], [0.84, 0.84, 0.24, 1.26]]; for (const [b, t, h, y] of pot) cyl(g, t, b, h, M.coral, 0, y, 0); cyl(g, 0.74, 0.74, 0.04, M.soil, 0, 1.37, 0); cyl(g, 0.98, 0.9, 0.1, M.ceramic, 0, 0.05, 0);
    const s = new Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.3, 0.2, 0.32, 0.75, 0, 1.15); s.bezierCurveTo(-0.32, 0.75, -0.3, 0.2, 0, 0); const q = new ShapeGeometry(s, 8), v = q.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, 0.5 * v.getX(i) ** 2 * 3 - 0.16 * v.getY(i) ** 2); q.computeVertexNormals();
    const N = 30, m = new InstancedMesh(q, leaf, N), o = new Object3D(), tone = new Color(); o.rotation.order = 'YXZ'; for (let i = 0; i < N; i++) { const a = i * 2.4, r = i / N, h = 1.5 + 1.75 * (1 - r) + rnd() * 0.2, d = 0.12 + 0.5 * r; o.position.set(sin(a) * d, h, cos(a) * d); o.rotation.set(0.25 + 0.95 * r, a, 0); o.scale.setScalar(0.8 + rnd() * 0.35); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, tone.setHSL(0.24 + rnd() * 0.04, 0.3, 0.78 + rnd() * 0.2)); if (i % 2) tube(g, [[0, 1.3, 0], [sin(a) * d * 0.5, h * 0.7 + 0.4, cos(a) * d * 0.5], [sin(a) * d, h + 0.02, cos(a) * d]], 0.022, M.leaf, 8); }
    m.castShadow = m.receiveShadow = true; g.add(m); weld(g); }

  // 灯的盏数一直不变，免得开一层就重编一次着色器。手机上只有一盏，跟着看的那层走
  const lights = Array.from({ length: lite ? 1 : LV.length }, () => { const p = new PointLight(0xffc98a, 0, 11, 1.5); root.add(p); return p; });
  const shade = new Mesh(new PlaneGeometry(400, 400), veil); shade.rotation.x = -PI / 2; shade.renderOrder = 6; shade.visible = false; root.add(shade);

  let n = 0, parts = [], bulbs = null, spots = [], lit = 1, glowTo = 1, plan = [], shown = null, dusk = 0;

  // —— 零件 ——
  // 开了拱窗的墙，沿 x 铺开。holes: [中心, 窗台高, 半宽, 直边高]
  const wallOf = (p, w, h, holes, x, y, z, ry = 0) => {
    const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    for (const [c, b, r, v] of holes) { const q = new Path(); q.moveTo(c - r, b); q.lineTo(c - r, b + v); q.absarc(c, b + v, r, PI, 0, true); q.lineTo(c + r, b); q.closePath(); s.holes.push(q); }
    return planks(p, s, x, y, z, ry);
  };
  const planks = (p, s, x, y, z, ry = 0) => { const e = new ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 18 }), uv = e.attributes.uv; e.translate(0, 0, -T / 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35); return add(p, e, wall, x, y, z, [0, ry, 0]); };
  const sheet = (g, w, h) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h); return g; };
  const windowAt = (g, x, y, z, r, v, { ry = 0, open = false, drape = false } = {}) => {
    const q = new Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q);
    if (!open) { const s = new Shape(); s.moveTo(-r, 0); s.lineTo(-r, v); s.absarc(0, v, r, PI, 0, true); s.lineTo(r, 0); s.closePath(); const p = add(q, sheet(new ShapeGeometry(s, 18), 2 * r, v + r), pane, 0, 0, -0.05); p.castShadow = p.receiveShadow = false; }
    box(q, 2 * r + 0.3, 0.1, 0.28, post, 0, -0.05, 0.05); box(q, 0.06, v + r, 0.06, post, 0, (v + r) / 2, 0); box(q, 2 * r, 0.06, 0.05, post, 0, v, 0);
    const arc = []; for (let i = 0; i <= 14; i++) { const a = PI - (i / 14) * PI; arc.push([cos(a) * (r + 0.03), v + sin(a) * (r + 0.03), 0.09]); }
    tube(q, [[-r - 0.03, 0, 0.09], [-r - 0.03, v * 0.6, 0.09], ...arc, [r + 0.03, v * 0.6, 0.09], [r + 0.03, 0, 0.09]], 0.055, post, 40);
    if (drape) { // 两片小窗帘，中间用绳子一束
      const H = v + r + 0.2, W = r * 0.95; cyl(q, 0.025, 0.025, 2 * r + 0.62, M.oak, 0, H, 0.19, [0, 0, PI / 2]); for (const s of [-1, 1]) { add(q, new SphereGeometry(0.05, 10, 8), M.oak, s * (r + 0.33), H, 0.19).castShadow = false;
        const c = new PlaneGeometry(1, H - 0.06, 18, 16), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, t = p.getY(i) / (H - 0.06) + 0.5, tie = 1 - 0.52 * Math.exp(-(((t - 0.42) / 0.2) ** 2)) - 0.18 * (1 - t); p.setXYZ(i, s * (r + 0.24 - u * W * tie), 0.05 + t * (H - 0.06), 0.185 + 0.032 * sin(u * 19) * (0.4 + 0.6 * tie)); }
        c.computeVertexNormals(); add(q, c, curtain).castShadow = false; } }
  };
  // 布：铺在 [x0,x1,z0,z1]，边上往下压一点
  const lay = (g, m, [x0, x1, z0, z1], y, flat) => {
    const w = x1 - x0, d = z1 - z0, f = new PlaneGeometry(w, d, ceil(w * 3), ceil(d * 3)); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2, e = min(x - x0, x1 - x, z - z0, z1 - z); uv.setXY(i, x / 15, -z / 6); p.setXYZ(i, x, y + (flat ? 0 : 0.008 * sin(x * 2.3 + z) * cos(z * 3 - x) - (e < 0.1 ? 0.018 : 0)), z); }
    f.computeVertexNormals(); const o = add(g, f, m); o.castShadow = false; return o;
  };
  // 护栏：两点之间，k 段。斜的是坡道两边，平的夹一块透明板
  const rail = (g, a, b, k) => {
    const L = hypot(b[0] - a[0], b[2] - a[2]), slope = atan2(b[1] - a[1], L), len = hypot(L, b[1] - a[1]), at = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
    const q = new Group(), s = new Group(); q.position.set(...at(0.5, 0)); q.rotation.y = atan2(b[0] - a[0], b[2] - a[2]); g.add(q); s.rotation.x = -slope; q.add(s);
    const bar = (w, t, up, more = 0) => box(s, w, t, len + more, post, 0, up * cos(slope), up * sin(slope)); bar(0.12, 0.07, 0.8, 0.1); if (slope) { bar(0.04, 0.045, 0.42); bar(0.05, 0.12, 0.13); }
    else { const p = box(s, 0.03, 0.66, len - 0.1, glass, 0, 0.44, 0); p.receiveShadow = false; p.renderOrder = 5; }
    for (let i = 0; i <= k; i++) box(g, 0.1, 0.8, 0.1, post, ...at(i / k, 0.38));
  };
  const ramp = (g, r, y0) => {
    const a = [r.a[0], r.a[1] - y0, r.a[2]], b = [r.b[0], r.b[1] - y0, r.b[2]], dx = b[0] - a[0], dz = b[2] - a[2], L = hypot(dx, dz), H = b[1] - a[1], len = hypot(L, H), q = new Group(), s = new Group();
    q.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); q.rotation.y = atan2(dx, dz); s.rotation.x = -atan2(H, L); q.add(s); g.add(q);
    box(s, r.w + 0.16, 0.1, len + 0.06, wall, 0, 0, 0); const k = round(len / 0.42); for (let i = 0; i < k; i++) box(s, r.w - 0.04, 0.06, 0.08, M.oak, 0, 0.07, ((i + 0.5) / k - 0.5) * len);
    const o = r.w / 2 + 0.1; if (r.from) rail(g, [a[0], a[1], a[2] + o], [b[0], b[1], b[2] + o], 4); else for (const e of [-1, 1]) rail(g, [a[0] + e * o, a[1], a[2]], [b[0] + e * o, b[1], b[2]], 4);
  };
  const bunting = (g, x0, x1, y, waves) => { // 三角旗，串在一根线上
    const f = new Shape(); f.moveTo(-0.2, 0); f.lineTo(0.2, 0); f.lineTo(0, -0.42); const k = round((x1 - x0) / 0.62), at = (t) => [x0 + t * (x1 - x0), y - 0.24 * abs(sin(t * waves * PI)), BACK + 0.05];
    for (let i = 0; i < k; i++) add(g, new ShapeGeometry(f), room.cloth[i % 4], ...at((i + 0.5) / k)).castShadow = false; tube(g, Array.from({ length: 41 }, (_, i) => at(i / 40)), 0.012, string, 80).castShadow = false;
  };
  // 第 l 层的灯挂在头顶的楼板或屋顶上，头顶提走时跟着走。g 的零点在 y0
  const lamp = (g, l, y0) => {
    const last = l === n - 1, me = LV[l], x = [0.9, 2.2, 3][l] * (last ? 0.8 : 1), z = (last ? me.front : LV[l + 1].front) - 0.75, roof = (last ? me.y + EAVE + (OUT - x) * tan(PITCH) : LV[l + 1].y - SLAB) - y0, y = roof - (l ? 0.42 : 0.5);
    cyl(g, 0.012, 0.012, roof - y + 0.04, M.dark, x, (roof + y) / 2, z); const b = add(g, new SphereGeometry(0.27, 22, 16), paper, x, y - 0.14, z); b.scale.y = 0.84; b.castShadow = false; cyl(g, 0.09, 0.1, 0.06, M.oak, x, y + 0.08, z); spots[l] = [x, y0 + y - 0.5, z + 0.3];
  };

  // —— 一层 ——
  const storey = (l) => {
    const g = new Group(), me = LV[l], last = l === n - 1, up = LV[l + 1], h = last ? EAVE : up.y - me.y, zf = me.front, zu = last ? zf : up.front, base = l ? 0 : -0.1, d = zu - BACK;
    // 后墙、左墙、四根柱子。顶层要伸进屋顶板里一点，不露缝
    const win = l === 0 ? [] : l === 1 ? [[2.6, 0.95, 0.55, 0.7], [5.4, 0.95, 0.55, 0.7]] : [[-4.2, 0.1, 0.5, 0.6], [2.6, 0.8, 0.5, 0.65], [5.4, 0.8, 0.5, 0.65]];
    wallOf(g, 2 * OUT, h - base, win.map(([c, b, ...q]) => [c, b - base, ...q]), 0, base, BACK - T / 2); for (const [c, b, r, v] of win) windowAt(g, c, b, BACK - T / 2, r, v, { drape: l === 1 });
    const [wy, wr, wv] = l ? [0.95, 0.5, 0.6] : [1.4, 0.6, 0.7]; wallOf(g, d, h - base + (last ? 0.05 : 0), [[0, wy - base, wr, wv]], -X - T / 2, base, (zu + BACK) / 2, PI / 2); windowAt(g, -X - T / 2, wy, (zu + BACK) / 2, wr, wv, { ry: PI / 2, open: true });
    for (const s of [-1, 1]) for (const z of [BACK - T / 2, zu - 0.09]) { const top = h + (last ? 0.08 : 0); box(g, 0.26, top - base, 0.26, post, s * (X + T / 2), (top + base) / 2, z); }
    if (last) box(g, 0.2, 0.2, d - 0.2, post, X + T / 2, h - 0.08, (zu + BACK) / 2 - 0.05);
    if (!l) ground(g, zu);
    else {
      const x0 = l === 2 ? me.rect[0] : -X, lx = l === 2 ? x0 : -OUT, y0 = -SLAB; box(g, OUT - x0, SLAB, zf - BACK, wall, (OUT + x0) / 2, y0 / 2, (zf + BACK) / 2); lay(g, felt[l], [x0 + 0.02, 7.6, BACK + 0.01, zf - 0.01], me.cloth);
      box(g, OUT - lx + 0.16, 0.36, 0.14, post, (OUT + lx) / 2, -0.07, zf + 0.07); // 前沿封边，两头包住侧面的
      for (const s of [-1, 1]) { const z0 = s > 0 && l === 1 ? -3.45 : BACK - (l === 1 ? 0.22 : 0); box(g, 0.1, 0.26, zf - z0, post, s < 0 ? lx - 0.03 : OUT + 0.03, -0.11, (zf + z0) / 2); }
      rail(g, [l === 2 ? lx : -X - 0.06, 0, zf], [X + 0.06, 0, zf], l === 2 ? 4 : 7); rail(g, [X + 0.06, 0, zf - 0.1], [X + 0.06, 0, l === 1 ? -3.45 : BACK + 0.12], 2);
      if (l === 2) { rail(g, [lx, 0, zf - 0.1], [lx, 0, -3.45], 2); box(g, 0.24, me.y - SLAB - LV[1].y - 0.01, 0.24, post, -0.4, -SLAB - (me.y - SLAB - LV[1].y) / 2, -0.85); }
      if (l === 1 && !last) rail(g, [-X - 0.06, 0, zf - 0.1], [-X - 0.06, 0, zu + 0.04], 1);
      ramp(g, RAMPS[l - 1], me.y); if (l === 1) landing(g); else box(g, 0.12, 1.75, 0.12, post, -2.9, LV[1].y - me.y + 0.875, -3.52);
    }
    if (l === 1 && last) bunting(g, -5.4, 5.4, h + 0.42, 3); if (l === 2) bunting(g, -X + 0.1, -0.75, h - 0.1, 2);
    if (l) lamp(g, l - 1, me.y);
    return weld(g);
  };
  // 一楼右边开一道门，外面是门廊，里面铺一块编的垫子
  const ground = (g, zu) => {
    const { frame, glass: clear } = room, x = X + T / 2; box(g, T, 2.3, 4.75 - zu, wall, -x, 1.05, (4.75 + zu) / 2); box(g, 0.26, 0.14, 4.95 - zu, post, -x, 2.24, (4.95 + zu) / 2); box(g, 0.25, 2.3, 0.25, post, -x, 1.05, 4.83);
    const z0 = -4.75, z1 = 3.4, L = z1 - z0, c = (z0 + z1) / 2; box(g, T, 0.42, L, frame, x, 0.04, c); const p = box(g, 0.05, 0.85, L - 0.04, clear, x, 0.66, c); p.receiveShadow = false; p.renderOrder = 5; box(g, T, 0.07, L, frame, x, 1.1, c); box(g, 0.18, 1.28, 0.16, frame, x, 0.53, 3.42);
    box(g, 1.5, 0.5, 1.9, post, OUT + 0.75, -0.26, 4.25); box(g, 0.18, 0.12, 1.24, post, X + 0.07, -0.055, 4.1); lay(g, felt[1], [OUT + 0.01, RAIL - 0.04, 3.36, 5.08], 0.02, true);
    rail(g, [RAIL, 0, 5.12], [RAIL, 0, 3.62], 1); rail(g, [OUT + 0.1, 0, 5.12], [RAIL, 0, 5.12], 1);
    const q = new PlaneGeometry(1.4, 1.1, 14, 11); q.rotateX(-PI / 2); add(g, q, mat, 6.74, 0.012, 4.1).castShadow = false; for (const s of [-1, 1]) for (let i = 0; i < 19; i++) { const f = box(g, 0.075, 0.006, 0.02, room.cloth[3], 6.74 + s * 0.735, 0.01, 3.58 + i * 0.0578, [0, sin(i * 5) * 0.3, 0]); f.castShadow = false; }
  };
  // 二楼门外的小平台，底下几根腿站在桌上；门牌钉在封边上
  const landing = (g) => {
    const w = 9.06 - OUT, c = (9.06 + OUT) / 2, foot = -LV[1].y - 0.5; box(g, w, SLAB, 1.35, wall, c, -SLAB / 2, -4.13); lay(g, felt[1], [7.4, 9.0, -4.78, -3.48], 0.042, true); box(g, 0.1, 0.32, 1.47, post, 9.09, -0.09, -4.13); box(g, w + 0.06, 0.32, 0.1, post, c, -0.09, -4.85);
    rail(g, [RAIL, 0, -3.5], [RAIL, 0, -4.78], 1); rail(g, [OUT + 0.1, 0, -4.78], [RAIL - 0.1, 0, -4.78], 1); for (const z of [-3.58, -4.74]) box(g, 0.2, -foot - SLAB, 0.2, post, 8.94, (foot - SLAB) / 2, z);
    const y = 1.93 - LV[1].y; for (const x of [7.84, 8.88]) box(g, 0.16, y - foot, 0.16, post, x, (y + foot) / 2, 0); box(g, 1.2, 0.12, 0.1, post, 8.36, foot + 0.9, 0);
    const s = new Shape(); s.absellipse(0, 0, 0.31, 0.14, 0, PI * 2); const e = new ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.02, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 20 }); add(g, e, M.ceramic, 6.7, -0.07, LV[1].front + 0.14);
    const f = sheet(new PlaneGeometry(0.4, 0.24), 0.4, 0.24), uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + 0.5); const o = add(g, f, numeral, 6.7, -0.07, LV[1].front + 0.18); o.castShadow = false;
  };
  const numeral = std({ map: canvas(160, 96, (q, w, h) => { q.fillStyle = '#faf3e6'; q.fillRect(0, 0, w, h); q.fillStyle = '#4d6277'; q.font = '700 92px Georgia, "Times New Roman", serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('9', w / 2, h / 2 + 4); }), roughness: 0.3 });

  // —— 屋顶 ——  正面是山墙，两坡木瓦，檐下一串小灯
  const roof = () => {
    const g = new Group(), zf = LV[n - 1].front + 0.55, zb = BACK - 0.35, H = OUT * tan(PITCH), mid = (zf + zb) / 2, dep = zf - zb, sl = (OUT + 0.55) / cos(PITCH), rows = 13;
    for (const s of [-1, 1]) {
      const q = new Group(); q.position.set(0, H + 0.06, mid); q.rotation.z = -s * PITCH; g.add(q); box(q, sl, 0.08, dep - 0.16, wall, (s * sl) / 2, 0, 0);
      for (let i = 0; i < rows; i++) { const w = sl / rows; box(q, w + 0.12, 0.07, dep, M.roof, s * (i + 0.5) * w, 0.1, 0, [0, 0, -s * 0.09]); }
      box(q, sl + 0.05, 0.34, 0.12, post, (s * sl) / 2, -0.05, dep / 2 - 0.05);
    }
    box(g, 0.3, 0.16, dep + 0.14, post, 0, H + 0.2, mid);
    const s = new Shape(), o = new Path(), up = 0.05; s.moveTo(-OUT, 0); s.lineTo(OUT, 0); s.lineTo(OUT, up); s.lineTo(0, H + up); s.lineTo(-OUT, up); s.closePath(); o.absarc(0, 1.35, 0.62, 0, PI * 2, true); s.holes.push(o); planks(g, s, 0, 0, BACK - T / 2);
    const p = add(g, new PlaneGeometry(1.4, 1.4), pane, 0, 1.35, BACK - T / 2 - 0.05); p.castShadow = p.receiveShadow = false; box(g, 1.3, 0.06, 0.06, post, 0, 1.35, BACK - 0.07); box(g, 0.06, 1.3, 0.05, post, 0, 1.35, BACK - 0.07);
    { const ring = []; for (let i = 0; i <= 32; i++) ring.push([cos(i * PI / 16) * 0.65, 1.35 + sin(i * PI / 16) * 0.65, BACK + 0.01]); tube(g, ring, 0.055, post, 64); }
    const yb = LV[n - 1].front - 0.09, h = H * 0.52, w = (2 * (H - h)) / tan(PITCH); box(g, w, 0.2, 0.18, post, 0, h, yb); box(g, 0.2, H - h, 0.17, post, 0, (H + h) / 2, yb);
    // 灯串：隔几颗在檐板上钉一下，两头也钉住，中间垂下来
    const N = 34, at = (t) => { const x = (t - 0.5) * 2 * (X + 0.3); return [x, H - abs(x) * tan(PITCH) - 0.2 - 0.13 * abs(sin(t * 8 * PI)), zf + 0.03]; }, m = new Matrix4(); tube(g, Array.from({ length: 137 }, (_, i) => at(i / 136)), 0.012, string, 200).castShadow = false;
    bulbs = new InstancedMesh(new SphereGeometry(0.075, 10, 8), bulb, N); for (let i = 0; i < N; i++) { const [x, y, z] = at((i + 0.5) / N); m.setPosition(x, y - 0.075, z); bulbs.setMatrixAt(i, m); } g.add(bulbs); wire(true); lamp(g, n - 1, LV[n - 1].y + EAVE);
    return weld(g);
  };
  const cold = new Color('#cdbb98'), warm = new Color('#fff3d6'), hot = new Color(), one = new Color();
  // 灯串亮到第几颗，从中间往两边
  function wire(force) { if (!bulbs || (!force && lit === glowTo && wire.at === round(dusk * 50))) return; wire.at = round(dusk * 50); const N = bulbs.count; hot.copy(warm).multiplyScalar(1 + 1.6 * dusk); for (let i = 0; i < N; i++) bulbs.setColorAt(i, one.lerpColors(cold, hot, clamp(lit * (N / 2 + 1) - abs(i + 0.5 - N / 2), 0, 1) * (0.55 + 0.45 * dusk))); bulbs.instanceColor.needsUpdate = true; }

  // —— 搭和拆 ——
  const clear = () => { for (const p of parts) { root.remove(p.g); p.g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } parts = []; bulbs = null; spots = []; };
  const make = (k) => {
    clear(); n = k; root.visible = n > 1; room.flat.visible = room.table.visible = n < 2; tidy(n > 1); sunlight(); if (n < 2) return;
    for (let l = 0; l < n; l++) parts.push({ g: storey(l), base: LV[l].y, y: 0 }); parts.push({ g: roof(), base: LV[n - 1].y + EAVE, y: 0 }); for (const p of parts) { root.add(p.g); p.g.position.y = p.base; }
  };
  // 垫子底下的刨花先收起来，免得戳出来
  const tidy = (on) => { const s = room.shavings, m = new Matrix4(), v = new Vector3(); room.curls ||= s.instanceMatrix.array.slice(); s.instanceMatrix.array.set(room.curls); if (on) for (let i = 0; i < s.count; i++) { s.getMatrixAt(i, m); v.setFromMatrixPosition(m); if (v.x > 5.92 && v.z > 3.45) s.setMatrixAt(i, m.makeScale(0, 0, 0)); } s.instanceMatrix.needsUpdate = true; };
  // 太阳低一点、正一点，照得进楼板底下；只有一层时放回原样
  const kept = { sun: room.sun.position.clone(), aim: room.sun.target.position.clone(), cam: { ...room.sun.shadow.camera }, branch: room.branch.position.clone() };
  const sunlight = () => {
    const { sun, branch } = room, c = sun.shadow.camera, dir = new Vector3(-6.2, 8.6, 10).normalize();
    if (n < 2) { sun.position.copy(kept.sun); sun.target.position.copy(kept.aim); for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) c[k] = kept.cam[k]; branch.position.copy(kept.branch); branch.scale.setScalar(1); scene.fog = null; }
    else { const cy = LV[n - 1].y + EAVE + (OUT * tan(PITCH)) / 2 - 1, R = n > 2 ? 12.2 : 11; sun.target.position.set(0.6, cy * 0.4, 0); sun.position.copy(sun.target.position).addScaledVector(dir, 24); Object.assign(c, { left: -R, right: R, top: R * 0.95, bottom: -R * 0.95, near: 1, far: 48 }); branch.position.copy(sun.target.position).addScaledVector(dir, 17).add(new Vector3(-2, 1, 0)); branch.scale.setScalar(1.5); scene.fog ||= new Fog(0x8a6442, 60, 140); }
    c.updateProjectionMatrix();
  };

  const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t, both = (t) => t * t * (3 - 2 * t);
  const move = (p, y, dur, wait = 0, ease = both, end) => { p.g.visible = true; p.m = { a: p.y, b: y, t: -wait, dur, ease, end }; };
  const finish = () => { for (let k = 0; k < 40 && (plan.length || parts.some((p) => p.m) || lit !== glowTo); k++) api.update(0, 0.5, dusk); };
  const day = new Color(1, 1, 1), night = new Color('#3d4c74'), fogDay = new Color('#b98a5c'), fogNight = new Color('#2a1c13');

  const api = {
    root, lift: LIFT,
    get n() { return n; }, get parts() { return parts; }, get busy() { return plan.length > 0 || parts.some((p) => p.m); },
    // 搭成 k 层。how 缺省：直接换好。{ grow: true, land(l) }：新楼层从上面落下来，落稳一层叫一次 land（屋顶是 k）。返回要多少秒
    build(k, how = {}) {
      if (api.busy) finish(); k = clamp(k, 1, LV.length); shown = null; const was = n || 1; if (k === n) return 0;
      if (!how.grow || how.still) { make(k); lit = glowTo = 1; wire(true); return 0; }
      const land = (l) => () => how.land?.(l), swap = () => {
        make(k); if (k < 2) return; lit = glowTo = 0; wire(true); let t = 0;
        if (was < 2) { const g = parts[0].g; g.scale.y = 0.72; plan.push([0, (e) => { g.scale.y = lerp(0.72, 1, out(min(1, e / 0.35))); return e > 0.35; }]); }
        for (let l = was; l < k; l++) { parts[l].y = 15; move(parts[l], 0, 0.9, t, out, land(l)); t += 0.45; }
        const top = parts[k]; top.y = was < 2 || k < was ? 15 : 9; move(top, 0, 0.75, t + 0.2, out, () => { glowTo = 1; land(k)(); }); for (const p of parts) p.g.position.y = p.base + p.y;
      };
      if (was < 2) { swap(); return 0.9 + 0.45 * (k - was) + 0.95; }
      for (let l = min(k, was); l < parts.length; l++) move(parts[l], 9, 0.45, 0, inn); plan.push([0, (e) => { if (e < 0.46) return false; swap(); return true; }]);
      return 0.46 + 0.45 * max(0, k - was) + 0.95 + 0.7;
    },
    skip: finish,
    // 还没搭的时候先按多几盏灯、有雾的样子把着色器编好（compile 由外面给），画面不变
    prime(compile) { if (n > 1) return compile(); const old = scene.fog; root.visible = true; scene.fog = new Fog(0x8a6442, 60, 140); try { compile(); } finally { root.visible = false; scene.fog = old; } },
    // 布置哪一层就把上面的提走；null 放回来
    show(l = null, still) {
      if (l === shown) return; shown = l; if (n < 2) return; if (api.busy) finish();
      parts.forEach((p, i) => { const gone = l !== null && i > l; if (gone === !!p.gone) return; p.gone = gone; if (still) { p.y = gone ? LIFT : 0; p.g.position.y = p.base + p.y; p.g.visible = !gone; } else move(p, gone ? LIFT : 0, 0.35, 0, gone ? inn : out, gone ? () => { p.g.visible = false; } : null); });
    },
    // 那一层现在被抬高多少、看不看得见：上面的家具和鼠跟着走
    rise: (l) => parts[l]?.y || 0, seen: (l) => (n < 2 ? !l : l < n && !!parts[l]?.g.visible),
    // look：正在看哪层。手机上只有一盏灯，就照那层；null 时放在楼前面，几层都照着一点
    look: null,
    update(t, dt, d) {
      dusk = d; if (n < 2 && !plan.length) return;
      for (const q of [...plan]) { q[0] += dt; if (q[1](q[0])) plan = plan.filter((o) => o !== q); }
      if (n < 2) return;
      for (const p of parts) if (p.m) { const m = p.m; m.t += dt; const e = clamp(m.t / m.dur, 0, 1); p.y = lerp(m.a, m.b, m.ease(e)); p.g.position.y = p.base + p.y; if (e === 1) { p.m = null; m.end?.(); } }
      if (lit !== glowTo) { lit = glowTo > lit ? min(glowTo, lit + dt / 0.8) : glowTo; wire(true); } else wire();
      const on = 1.2 + 13 * d, l1 = shown ?? api.look; lights.forEach((p, i) => { const all = lights.length < 2 && l1 === null, l = lights.length > 1 ? i : min(l1 ?? 1, n - 1), q = all ? [1.4, LV[1].y + 1.4, 3.4] : spots[l], y = parts[l]?.y || 0, ok = q && !parts[l]?.gone; if (q) { p.position.set(q[0], q[1] + y, q[2]); p.distance = all ? 26 : 11; } p.intensity = MathUtils.damp(p.intensity, ok ? on * (all ? 2.4 : 1) : 0, 9, dt); });
      const goal = shown ? 0.25 : 0; veil.opacity = MathUtils.damp(veil.opacity, goal, 10, dt); shade.visible = veil.opacity > 0.004; if (shown) shade.position.y = LV[shown].y - SLAB - 0.32;
      paper.emissiveIntensity = 0.35 + 1.15 * d; pane.color.lerpColors(day, night, d); stage.children[1].material.uniforms.k.value = d; room.fill.intensity = 0.45 - 0.2 * d; scene.fog.color.lerpColors(fogDay, fogNight, d);
    },
    dispose() { clear(); for (const m of own) { m.map?.dispose(); m.dispose(); } const b = stage.children[1].material; b.uniforms.day.value.dispose(); b.uniforms.night.value.dispose(); b.dispose(); for (const p of lights) p.dispose(); },
  };
  return api;
}
// 编的门垫：一股股，两头米色条
function weave() {
  return canvas(280, 220, (g, w, h) => {
    g.fillStyle = '#7d5733'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 14) { const o = (y / 10) % 2 ? 7 : 0, e = min(x, w - 14 - x), band = (e > 20 && e < 50) || (e > 62 && e < 70); g.fillStyle = band ? ['#efe0c2', '#e6d3b0'][(x / 14) % 2] : ['#b98650', '#a87440', '#c4925c'][(x / 14 + y / 10) % 3]; g.beginPath(); g.ellipse(x + o + 3, y + 5, 7.2, 4.3, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,245,225,.25)'; g.fillRect(x + o - 1, y + 2.4, 8, 1.4); }
  });
}
// 窗外：天和一点树影
function view() {
  return canvas(96, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f8f3dd'); s.addColorStop(0.6, '#eef0d2'); s.addColorStop(1, '#cbdba8'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = rnd() * w, y = h - rnd() ** 1.8 * h * 0.6, r = 8 + rnd() * 14, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, ['rgba(150,180,112,.5)', 'rgba(190,206,146,.5)', 'rgba(126,160,96,.4)'][i % 3]); q.addColorStop(1, 'rgba(160,185,120,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  });
}

// —— 取景 ——  mode：house 整栋，window 竖屏的 9.8 宽一窗（几层都在），floor 看一层，edit 布置一层
const tallOf = (w, h) => w / h < 0.85;
export const homeMode = (w = innerWidth, h = innerHeight) => (tallOf(w, h) ? ['window', null] : h < 500 ? ['floor', 0] : ['house', null]);
export function houseView(n, mode = homeMode()[0], lv = homeMode()[1], w = innerWidth, h = innerHeight) {
  const tall = tallOf(w, h), l = lv ?? 0, L = LV[min(l, n - 1)];
  const [az, el] = mode === 'edit' ? [0.42, 1] : mode === 'floor' ? [0.3, [0.48, 0.28, 0.2][l]] : tall ? [0.24, 0.34] : [0.34, 0.3];
  return { mode, lv: mode === 'floor' || mode === 'edit' ? l : null, az, el, az0: az, el0: el, zoom: 1, x: mode === 'window' ? -0.6 : mode === 'house' ? 0.7 : (L.rect[0] + L.rect[1]) / 2, z: mode === 'floor' || mode === 'edit' ? (L.front + BACK) / 2 : 0, y: null, follow: null };
}
// 转到头就停：看得见的都是正面和右边，转不到后面去
export function clampView(v) {
  const whole = v.mode === 'house' || v.mode === 'window'; if (v.mode === 'edit') { v.az = clamp(v.az, v.az0 - 0.6, v.az0 + 1); v.el = clamp(v.el, 0.7, 1.3); return v; }
  v.az = whole ? clamp(v.az, -0.35, 1) : clamp(v.az, v.az0 - 0.35, v.az0 + 0.35); v.el = whole ? clamp(v.el, 0.2, 0.62) : clamp(v.el, max(0.16, v.el0 - 0.35), min(0.75, v.el0 + 0.35)); return v;
}
// 和 home.framing 同样的结果：{ az, el, d, x, z, y, sx, sy }。P 是被界面挡住的边（像素）。v.y：跟着谁看的时候它那层的高度
export function frameHouse(n, v, P, fov = 27, w = innerWidth, h = innerHeight) {
  const aspect = w / h, tall = tallOf(w, h), { mode } = v, l = v.lv ?? 0, L = LV[min(l, n - 1)], az = v.az, el = v.el, sa = sin(az), ca = cos(az), se = sin(el), ce = cos(el), top = LV[n - 1], ridge = ridgeOf(n) + 0.3, zt = top.front + 0.5;
  const hx = max(0.2, 1 - (P.l + P.r) / w), hy = max(0.2, 1 - (P.t + P.b) / h), ty = tan((fov * PI) / 360), tx = ty * aspect, half = 4.9;
  let x = 0.7, y = ridge / 2 - 0.6, z = 0, pts;
  if (mode === 'house') pts = [[-7.7, -0.5, 4.9], [7.7, -0.5, 4.9], [9.1, -0.5, 5.2], [9.1, 4.8, -4.8], [-7.7, 2.3, 4.9], [0, ridge, zt], [0, ridge, BACK - 0.35], [-8.2, top.y + 2, zt], [8.2, top.y + 2, zt], [-8.2, top.y + 2, BACK - 0.35], [8.2, top.y + 2, BACK - 0.35]];
  else if (mode === 'window') { const e = half / max(1, v.zoom); x = clamp(v.x, -7.7 + e, 9.1 - e); pts = []; for (const s of [-half, half]) pts.push([x + s, -0.5, 4.9], [x + s, top.y + 2, 0]); pts.push([clamp(0, x - half, x + half), ridge, zt]); }
  else {
    const [a, b] = L.rect, r0 = tall ? max(a - 0.2, clamp(v.x, a - 0.2 + half, max(a - 0.2 + half, 9.1 - half)) - half) : a - (mode === 'floor' && l === 2 ? 0.7 : 0.2), r1 = tall ? r0 + 2 * half : l === 2 ? b + 0.3 : 9.1, edit = mode === 'edit'; x = (r0 + r1) / 2; y = L.y; z = (L.front + BACK) / 2; pts = [];
    if (edit) { pts = [[a - 0.2, L.y, BACK], [l ? b + 0.2 : 9.1, L.y, l ? BACK : 4.9], [a - 0.2, L.y, L.front], [b + 0.2, L.y, L.front], [b + 0.2, L.y, BACK], [a - 0.2, L.y + 2.6, BACK], [b + 0.2, L.y + 2.6, BACK]]; x = (a + b) / 2 + (l ? 0 : 0.7); }
    else for (const q of [r0, r1]) pts.push([q, L.y - 0.3, L.front], [q, L.y + 1, L.front], [q, L.y + 2.6, BACK]);
  }
  const cam = pts.map(([a, b, c]) => { const X0 = a - x, Z = c - z, Y = b - y, f = X0 * sa + Z * ca; return [X0 * ca - Z * sa, Y * ce - f * se, Y * se + f * ce]; });
  const fit = (d) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [r, u, k0] of cam) { const k = 1 / max(0.5, d - k0), a = (r * k) / tx, b = (u * k) / ty; x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); } return [(x1 - x0) / 2, (y1 - y0) / 2, (x1 + x0) / 2, (y1 + y0) / 2]; };
  let lo = mode === 'edit' ? 21 : mode === 'floor' ? 16 : 6, hi = 170; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2, e = fit(m); if (e[0] > hx || e[1] > hy) lo = m; else hi = m; }
  // 拉近以后，看着的地方慢慢挪到空处正中；没有说看哪层，就看整栋的中间
  const e0 = fit(hi), k = clamp(2.2 - v.zoom * 1.2, 0, 1), far = 1 - k, vy = v.y ?? y;
  return { az, el, d: hi / v.zoom, x: mode === 'window' ? x : lerp(x, v.x, far), z: lerp(z, v.z, far), y: lerp(y, vy, far), sx: (P.l - P.r) / w - e0[2] * k, sy: (P.b - P.t) / h - e0[3] * k };
}
// 雾从楼后面才开始，近处不蒙
export const haze = (scene, d) => { if (scene.fog) { scene.fog.near = d + 14; scene.fog.far = d + 95; } };
