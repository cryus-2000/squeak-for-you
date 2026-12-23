// 家具：外形、占地、能怎么用。局部坐标 +z 是正面；单位 1 = 10 厘米（仓鼠家整体按比例缩小）。
// solids: [中心x, 中心z, 半宽, 半深, 斜角]  不能走的地方
// spots:  { act, from:[x,z] 门口, seats:[[x,y,z,yaw]], ways:[{ in, out, curl }] 头走过的路线（曲线进、盘好身子、再从头那边出来）,
//          reach 站在跟前用时嘴要碰到的点 }
// floor(x,z) 上面能踩的高度；room 屋里的半宽半深（尾巴不许出墙）
import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, LatheGeometry, Mesh, MeshPhysicalMaterial, Object3D, MeshStandardMaterial, PlaneGeometry, PointLight, Shape, ExtrudeGeometry, Path,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import CLOTH from '../../assets/cloth.webp';
import { TextureLoader, RepeatWrapping, SRGBColorSpace } from 'three';
import { cork, gingham, grains, plush, rnd, tips, wood } from './textures.js';

const PI = Math.PI;
let M;
export function materials() {
  if (M) return M;
  const std = (color, roughness = 0.8, o = {}) => new MeshStandardMaterial({ color, roughness, ...o });
  const cloth = new TextureLoader().load(CLOTH);
  cloth.wrapS = cloth.wrapT = RepeatWrapping; cloth.repeat.set(2, 2); cloth.colorSpace = SRGBColorSpace;
  const pine = wood('#e3bd86', '#9a6231', [1, 1], 1), oak = wood('#b98352', '#6a3d1c'), plank = wood('#dcb27a', '#8c5629', [1, 1], 4);
  const nap = plush('#efc6b4', [7, 1.6]);
  M = {
    std, cloth,
    pine: std(0xffffff, 0.72, { map: pine }), oak: std(0xffffff, 0.68, { map: oak }), plank: std(0xffffff, 0.72, { map: plank }),
    roof: std(0xffffff, 0.8, { map: wood('#c8745a', '#7f3423', [1, 1], 5) }),
    cork: std(0xffffff, 0.95, { map: cork(), side: DoubleSide }), corkIn: std(0x9b744f, 1, { side: DoubleSide }),
    ceramic: std(0xfaf3e6, 0.25, { side: DoubleSide }), sage: std(0x9db08a, 0.35), sageMatte: std(0x93a97f, 0.6, { side: DoubleSide }), coral: std(0xd98a72, 0.4), metal: std(0xc9cdd0, 0.28, { metalness: 0.85 }),
    wool: std(0xffffff, 1, { map: nap, bumpMap: nap, bumpScale: 2.2 }), fluff: std(0xffffff, 1, { map: plush('#fbf0e0', [3, 1.2]) }), sageWool: std(0xb7c49a, 1, { map: cloth, side: DoubleSide }), cream: std(0xfff1dc, 1, { map: cloth }),
    plaid: std(0xffffff, 0.95, { map: gingham('#fff1da', '#cf7f63', [3, 2]), side: DoubleSide }),
    soil: std(0xffffff, 1, { map: grains('#6d4a30', ['#4b301d', '#8d6644', '#a27c55', '#3b2414'], [2, 2]) }),
    sand: std(0xffffff, 1, { map: grains('#ecdcb8', ['#fff4d6', '#d6bd8c', '#c9ae7e'], [2, 2]) }),
    dark: std(0x3a2519, 1), rope: std(0xcfae7c, 1), leaf: std(0x86a562, 0.8, { side: DoubleSide }), stone: std(0xb7b1a8, 0.75),
    glass: new MeshPhysicalMaterial({ color: 0xe9f6f6, roughness: 0.06, transparent: true, opacity: 0.28, depthWrite: false }),
    water: new MeshPhysicalMaterial({ color: 0x9ad0d8, roughness: 0.05, transparent: true, opacity: 0.62, depthWrite: false }),
    card: std(0xffffff, 0.95, { map: wood('#c99e6b', '#a37747') }),
  };
  return M;
}

export const add = (p, g, m, x = 0, y = 0, z = 0, r) => {
  const o = new Mesh(g, m);
  o.position.set(x, y, z); if (r) o.rotation.set(...r);
  o.castShadow = !m.transparent; o.receiveShadow = true;
  p.add(o); return o;
};
export const box = (p, w, h, d, m, x, y, z, r) => {
  const g = new BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  // 木纹沿长边走，按真实尺寸铺
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
    const a = uv.getX(i) * u * 0.35, b = uv.getY(i) * v * 0.35;
    u >= v ? uv.setXY(i, a, b) : uv.setXY(i, b, a);
  }
  return add(p, g, m, x, y, z, r);
};
export const cyl = (p, r0, r1, h, m, x, y, z, r, n = 28) => add(p, new CylinderGeometry(r0, r1, h, n), m, x, y, z, r);
const lathe = (p, pts, m, x = 0, y = 0, z = 0, n = 44) => add(p, new LatheGeometry(pts.map((q) => new Vector2(...q)), n), m, x, y, z);
export const tube = (p, pts, r, m, n = 24) => add(p, new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), n, r, 8), m);
const wallWithHole = (p, w, h, t, holes, m, x, y, z, ry = 0) => {
  const s = new Shape([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(w / 2, h), new Vector2(-w / 2, h)]);
  for (const [cx, cy, r, flat] of holes) {
    const q = new Path();
    if (flat) { q.moveTo(cx - r, 0.02); q.lineTo(cx - r, cy); q.absarc(cx, cy, r, PI, 0, true); q.lineTo(cx + r, 0.02); q.closePath(); } else q.absarc(cx, cy, r, 0, PI * 2, true);
    s.holes.push(q);
  }
  const g = new ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 24 });
  g.translate(0, 0, -t / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
  return add(p, g, m, x, y, z, [0, ry, 0]);
};
const kibble = (p, r, y, n, colors) => {
  const m = new InstancedMesh(new SphereGeometry(0.07, 8, 6), M.std(0xffffff, 0.85), n), o = new Object3D(), c = new Color();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n);
    o.position.set(Math.cos(a) * q, y + 0.05 * (1 - q / r) + rnd() * 0.03, Math.sin(a) * q);
    o.scale.set(1, 0.55 + rnd() * 0.3, 0.8 + rnd() * 0.7); o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); o.updateMatrix();
    m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colors[i % colors.length]));
  }
  m.castShadow = m.receiveShadow = true; p.add(m); m.userData.full = n;
  return m;
};

// 吊床没人时的垂度
const sag = (x, z) => 0.7 + 0.6 * Math.min(1.1, Math.abs(x) / 1.45) ** 2.6 * (0.5 + 0.5 * (z / 0.9) ** 2) + 0.06 * (z / 0.9) ** 2;
// 方盆：从右前角翻进去，在里面打个弯，再从左前角翻出来
const trayFloor = (h, y) => (x, z) => { const a = Math.abs(x), b = Math.abs(z); return a > 1.36 || b > 1.11 ? 0 : a > 1.25 || b > 1.0 ? h + 0.01 : y; };
const trayWay = (h, y) => ({ from: [0.6, 1.85], seats: [[0, y, 0, -PI / 2]], ways: [{
  curl: 0, in: [[0.6, 0, 1.75], [0.6, 0.26, 1.42], [0.6, h + 0.05, 1.14], [0.6, h + 0.05, 0.95], [0.54, y + 0.06, 0.55], [0.32, y, 0.18], [-0.05, y, 0], [-0.44, y, 0]],
  out: [[-0.7, y, 0.06], [-0.84, y, 0.32], [-0.82, y + 0.14, 0.66], [-0.74, h + 0.05, 0.98], [-0.68, h + 0.05, 1.16], [-0.62, 0.24, 1.45], [-0.6, 0, 1.8]],
}] });

const { sin, cos } = Math;
const WHEEL = 0.38; // 跑轮朝向，从正前方往右量
export const CATALOG = {
  house: {
    name: '小木屋', cost: 0, size: [3.5, 3], tip: '点一下掀开屋顶',
    solids: [[0, 0, 1.75, 1.46]], room: [1.58, 1.27, 0.46], floor: () => 0.07,
    spots: [{ act: 'sleep', from: [0, 2.15], inside: true, seats: [[-0.79, 0.07, -0.7, PI / 2], [0.79, 0.07, -0.7, -PI / 2]], ways: [-1, 1].map((s) => ({
      curl: s, in: [[0, 0, 1.55], [s * 0.05, 0.07, 1.1], [s * 0.4, 0.07, 0.7], [s * 0.9, 0.07, 0.35], [s * 1.12, 0.07, -0.1], [s * 1.1, 0.07, -0.45], [s * 0.77, 0.07, -0.72], [s * 0.46, 0.07, -0.58], [s * 0.39, 0.07, -0.25]],
      out: [[s * 0.33, 0.07, 0.25], [s * 0.1, 0.07, 0.85], [0, 0.07, 1.3], [0, 0, 1.6], [0, 0, 2.15]],
    })) }],
    build(g) {
      const w = 3.4, d = 2.8, h = 1.5;
      box(g, w + 0.1, 0.06, d + 0.1, M.oak, 0, 0.03, 0);
      wallWithHole(g, w, h, 0.1, [[0, 0.62, 0.52, true]], M.plank, 0, 0.05, d / 2 - 0.05);
      box(g, w, h, 0.1, M.plank, 0, 0.05 + h / 2, -d / 2 + 0.05);
      for (const s of [-1, 1]) wallWithHole(g, d - 0.2, h, 0.1, [[0, 0.95, 0.28]], M.plank, s * (w / 2 - 0.05), 0.05, 0, PI / 2);
      const lid = new Group(); lid.position.set(0, h + 0.06, -d / 2); g.add(lid);
      box(lid, w + 0.26, 0.1, d + 0.36, M.roof, 0, 0.05, d / 2);
      box(lid, w * 0.6, 0.12, 0.1, M.oak, 0, 0.14, d / 2 + 0.9);
      const nest = new Group(); nest.position.y = 0.07; g.add(nest);
      g.userData.lid = lid; g.userData.nest = nest; g.userData.nestR = 1.15;
    },
  },
  bed: {
    name: '绒布圆窝', cost: 0, size: [3, 3], solids: [[0, 0, 1.4, 1.4]],
    floor: (x, z) => { const q = Math.hypot(x, z); return q < 0.88 ? 0.17 : q < 1.42 ? 0.24 + Math.sqrt(Math.max(0, 0.0784 - (q - 1.14) ** 2)) : 0; },
    spots: [{ act: 'sleep', from: [0, 2.0], seats: [[0, 0.17, -0.4, -PI / 2]], ways: [{
      // 圈沿是圆鼓鼓的，要整个肚子都翻得过去
      curl: 1, in: [[0, 0, 2.0], [0.02, 0.4, 1.62], [0.08, 0.62, 1.36], [0.2, 0.64, 0.98], [0.33, 0.42, 0.66], [0.4, 0.19, 0.25], [0.38, 0.17, 0], [0.3, 0.17, -0.28], [0, 0.17, -0.41], [-0.3, 0.17, -0.28], [-0.4, 0.17, 0.02]],
      out: [[-0.4, 0.19, 0.25], [-0.36, 0.42, 0.62], [-0.26, 0.64, 0.98], [-0.12, 0.62, 1.34], [-0.03, 0.38, 1.62], [0, 0, 2.02], [0, 0, 2.2]],
    }] }],
    build(g) {
      // 一瓣一瓣鼓起来，缝线陷在瓣和瓣中间
      const t = add(g, new TorusGeometry(1.14, 0.28, 16, 96), M.wool, 0, 0.24, 0, [PI / 2, 0, 0]), q = t.geometry.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(y, x), d = Math.hypot(x, y) || 1, k = 1 - 0.11 * (1 - Math.abs(Math.sin(a * 6))) ** 3; const r = 1.14 + (d - 1.14) * k; q.setXYZ(i, (x / d) * r, (y / d) * r, z * k); }
      t.geometry.computeVertexNormals();
      lathe(g, [[0, 0.13], [0.7, 0.13], [0.95, 0.2], [1.05, 0.1], [1.05, 0]], M.fluff);
      add(g, fuzz(t.geometry), M.fuzz ||= M.std(0xffffff, 1, { map: tips(), vertexColors: true, alphaTest: 0.5 }), 0, 0.24, 0, [PI / 2, 0, 0]).castShadow = false;
      // 一圈缝线，把圆边分成一瓣一瓣
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = add(g, new TorusGeometry(0.251, 0.006, 6, 40), M.cream, Math.cos(a) * 1.14, 0.24, Math.sin(a) * 1.14, [0, -a, 0]); q.castShadow = false; }
    },
  },
  bowl: {
    name: '粮碗', cost: 0, size: [1.5, 1.5], solids: [[0, 0, 0.52, 0.52]], keep: true, tip: '点一下添粮',
    spots: [0, 1, 2, 3].map((i) => { const a = i * PI / 2, s = Math.sin(a), c = Math.cos(a); return { act: 'eat', from: [s * 1.5, c * 1.5], seats: [[0, 0, 0, a + PI]], reach: [s * 0.2, 0.285, c * 0.2], paws: [s * 0.49, 0.31, c * 0.49], rim: true }; }),
    build(g) {
      lathe(g, [[0, 0.05], [0.3, 0.055], [0.37, 0.09], [0.43, 0.25], [0.46, 0.285]], M.ceramic); lathe(g, [[0.46, 0.285], [0.485, 0.296], [0.51, 0.285], [0.518, 0.262]], M.ceramic); lathe(g, [[0.518, 0.262], [0.512, 0.15], [0.47, 0.06], [0.43, 0.035]], M.sageMatte); lathe(g, [[0.43, 0.035], [0.43, 0], [0, 0]], M.sageMatte);
      add(g, new TorusGeometry(0.514, 0.007, 6, 60), M.ceramic, 0, 0.17, 0, [PI / 2, 0, 0]);
      g.userData.grain = kibble(g, 0.34, 0.12, 34, [0xc79255, 0xa8743f, 0xe2be7c, 0x8fa35b, 0xd98d5b, 0x5d4632]);
    },
  },
  bottle: {
    name: '水壶', cost: 0, size: [1, 1.5], solids: [[0, -0.19, 0.41, 0.38]], keep: true, tip: '点一下加水',
    spots: [{ act: 'drink', from: [0, 1.62], seats: [[0, 0, 0, PI]], reach: [0, 0.565, 0.205] }],
    build(g) {
      box(g, 0.8, 0.1, 0.7, M.oak, 0, 0.05, -0.2); box(g, 0.12, 2.3, 0.12, M.oak, 0, 1.15, -0.42);
      box(g, 0.5, 0.1, 0.1, M.oak, 0, 1.45, -0.3);
      const b = new Group(); b.position.set(0, 1.55, -0.12); g.add(b);
      lathe(b, [[0.09, -0.52], [0.26, -0.4], [0.28, 0.5], [0.22, 0.62], [0, 0.64]], M.glass);
      const w = lathe(b, [[0.07, -0.5], [0.24, -0.38], [0.25, 0.44], [0, 0.44]], M.water); g.userData.water = w;
      cyl(b, 0.12, 0.14, 0.16, M.coral, 0, -0.55, 0);
      tube(b, [[0, -0.6, 0], [0, -0.75, 0.05], [0, -0.92, 0.25]], 0.04, M.metal, 12);
      add(b, new SphereGeometry(0.034, 12, 8), M.metal, 0, -0.935, 0.265);
    },
  },
  wheel: {
    // 敞着的那面朝前，再往右前方斜一点：横屏竖屏都看得见里面在跑
    name: '静音跑轮', cost: 0, size: [4, 2.5], tilt: WHEEL - PI / 2, solids: [[-0.15 * sin(WHEEL), -0.15 * cos(WHEEL), 0.83, 1.75, WHEEL - PI / 2]],
    spots: [{ act: 'wheel', from: [1.76 * sin(WHEEL), 1.76 * cos(WHEEL)], seats: [[0, 0.24, 0, WHEEL - PI / 2]], hop: 0.55, wheel: 1.66 }],
    build(root) {
      const g = new Group(); g.rotation.y = WHEEL - PI / 2; root.add(g);
      const R = 1.7, W = 1.15, spin = new Group(); spin.position.set(0, R + 0.2, 0); g.add(spin);
      const track = new CylinderGeometry(R, R, W, 64, 1, true); track.rotateZ(PI / 2);
      add(spin, track, (M.track ||= M.std(0xffffff, 0.85, { map: wood('#e3bd86', '#9a6231', [8, 1]), side: DoubleSide })), 0, 0, 0);
      const back = add(spin, new CircleGeometry(R, 56), M.std(0xf6e6cd, 0.8, { side: DoubleSide }), -W / 2, 0, 0, [0, PI / 2, 0]); back.castShadow = false;
      for (const s of [-1, 1]) add(spin, new TorusGeometry(R, 0.055, 10, 64), M.sage, (s * W) / 2, 0, 0, [0, PI / 2, 0]);
      for (let i = 0; i < 44; i++) { const a = (i / 44) * PI * 2; const b = box(spin, W - 0.08, 0.025, 0.05, M.oak, 0, Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02), [a, 0, 0]); b.castShadow = false; }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; add(spin, new CircleGeometry(0.13, 18), M.coral, -W / 2 + 0.012, Math.cos(a) * 1.05, Math.sin(a) * 1.05, [0, PI / 2, 0]); }
      cyl(g, 0.09, 0.09, 0.3, M.metal, -W / 2 - 0.12, R + 0.2, 0, [0, 0, PI / 2]);
      for (const s of [-1, 1]) box(g, 0.14, R + 0.55, 0.16, M.oak, -W / 2 - 0.2, (R + 0.2) / 2, s * 0.55, [-s * 0.3, 0, 0]);
      box(g, 0.36, 0.12, 2.4, M.oak, -W / 2 - 0.2, 0.06, 0);
      root.userData.spin = spin;
    },
  },
  tunnel: {
    name: '软木隧道', cost: 0, size: [2, 3.5], solids: [[0, 0, 0.8, 1.66]],
    room: [0.6, 9, 0.6], walls: [[-0.73, 0, 0.07, 1.66], [0.73, 0, 0.07, 1.66]], spots: [{ act: 'tunnel', from: [0, 2.2], to: [0, -2.2], rail: [[0, 0, 1.62], [0, 0.02, 0], [0, 0, -1.62]] }],
    build(g) {
      const arc = PI * 1.44, L = 3.2, n = 40, rows = 14;
      for (const [r, m, flip] of [[0.76, M.cork, 0], [0.66, M.corkIn, 1]]) {
        const pos = [], uv = [], idx = [];
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
          const a = (i / n - 0.5) * arc, z = (j / rows - 0.5) * L * (1 + 0.03 * Math.sin(a * 5 + (j < 7 ? 1 : 3)));
          const q = r * (1 + (flip ? 0 : 0.045 * Math.sin(a * 9 + z * 2) * Math.cos(z * 3.1 + a)));
          pos.push(Math.sin(a) * q, 0.52 + Math.cos(a) * q, z); uv.push(j / rows * 1.6, i / n * 1.5);
          if (i < n && j < rows) { const k = j * (n + 1) + i; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
        }
        const q = new BufferGeometry(); q.setIndex(idx); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.computeVertexNormals();
        add(g, q, m);
      }
      for (const s of [-1, 1]) add(g, new TorusGeometry(0.71, 0.055, 8, 40, arc), M.cork, 0, 0.52, (s * L) / 2, [0, 0, PI / 2 - arc / 2]);
      for (let i = 0; i < 7; i++) { const l = add(g, new SphereGeometry(0.14, 10, 6), M.leaf, 0.3 * Math.sin(i * 3), 1.28 + 0.03 * Math.sin(i), -1.1 + i * 0.2); l.scale.set(1.2, 0.3, 0.8); l.rotation.set(i, i * 2, 0.2); }
    },
  },
  hammock: {
    name: '格子吊床', cost: 0, size: [3.5, 2.5], only: 'rats', solids: [[0, 0, 1.65, 1.05]],
    floor: (x, z) => (Math.abs(x) < 1.5 && Math.abs(z) < 0.92 ? sag(x, z) : 0),
    spots: [-1, 1].map((s) => ({ act: 'hammock', from: [s * 0.8, 1.8], seats: [[s * 0.77, 0.8, -0.4, -s * PI / 2]], ways: [{
      curl: s, leap: true, in: [[s * 0.8, 0, 1.72], [s * 0.8, 0.42, 1.36], [s * 0.82, 0.88, 1.06], [s * 0.9, 1.04, 0.82], [s * 1.05, 0.95, 0.48], [s * 1.14, 0.82, 0.05], [s * 1.03, 0.8, -0.28], [s * 0.77, 0.8, -0.41], [s * 0.5, 0.8, -0.28], [s * 0.39, 0.8, 0]],
      out: [[s * 0.33, 0.86, 0.35], [s * 0.4, 1.02, 0.72], [s * 0.46, 1.04, 0.95], [s * 0.54, 0.72, 1.28], [s * 0.6, 0.2, 1.66], [s * 0.6, 0, 1.9]],
    }] })),
    build(g) {
      for (const x of [-1.55, 1.55]) { for (const z of [-0.95, 0.95]) cyl(g, 0.07, 0.08, 1.75, M.oak, x, 0.87, z); cyl(g, 0.055, 0.055, 1.9, M.oak, x, 1.7, 0, [PI / 2, 0, 0]); }
      for (const z of [-0.95, 0.95]) cyl(g, 0.045, 0.045, 3.1, M.oak, 0, 0.12, z, [0, 0, PI / 2]);
      const sheet = new PlaneGeometry(2.9, 1.8, 36, 20); sheet.rotateX(-PI / 2);
      const p = sheet.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / 1.45, Math.abs(z) / 0.9), corner = Math.min(Math.abs(x) / 1.45, Math.abs(z) / 0.9);
        const X = x * (1 - 0.05 * (1 - corner)), Z = z * (1 - 0.06 * (1 - corner) * e); p.setXYZ(i, X, sag(X, Z), Z);
      }
      sheet.computeVertexNormals(); const cloth = add(g, sheet, M.plaid);
      for (const x of [-1, 1]) for (const z of [-1, 1]) tube(g, [[x * 1.43, 1.34, z * 0.88], [x * 1.5, 1.52, z * 0.92], [x * 1.55, 1.68, z * 0.95]], 0.025, M.rope, 8);
      cloth.userData.soft = true; g.userData.cloth = cloth; g.userData.rest = Float32Array.from({ length: p.count }, (_, i) => p.getY(i)); g.userData.grid = [37, 21];
    },
  },
  sand: {
    name: '浴沙盆', cost: 0, size: [3, 2.5], only: 'hamster', solids: [[0, 0, 1.4, 1.15]],
    floor: trayFloor(0.42, 0.18), spots: [{ act: 'bath', ...trayWay(0.42, 0.18) }],
    build(g) { tray(g, 2.7, 2.2, 0.42, M.ceramic, M.sand, 0.16); },
  },
  dig: {
    name: '挖挖盆', cost: 6, size: [3, 2.5], solids: [[0, 0, 1.4, 1.15]],
    floor: trayFloor(0.46, 0.22), spots: [{ act: 'dig', ...trayWay(0.46, 0.22) }],
    build(g) {
      tray(g, 2.7, 2.2, 0.46, M.pine, M.soil, 0.2);
      for (let i = 0; i < 9; i++) { const q = add(g, new SphereGeometry(0.1 + rnd() * 0.09, 10, 7), M.soil, (rnd() - 0.5) * 2.2, 0.2, -0.7 - rnd() * 0.2); q.scale.y = 0.6; }
    },
  },
  shelf: {
    name: '瞭望台', cost: 10, size: [4.5, 2.5], only: 'rats', solids: [[0, 0, 2.15, 1.1]],
    floor: (x, z) => (Math.abs(z) > 1.04 || x < -2.12 || x > 2.2 ? 0 : x < 0.2 ? 1.25 : Math.abs(z - 0.45) < 0.5 ? 1.29 - 0.58 * (x - 0.17) : 0),
    spots: [{ act: 'lookout', from: [2.85, 0.45], seats: [[-0.68, 1.25, -0.05, 0.25]], ways: [{
      curl: 0, in: [[2.42, 0, 0.45], [2.1, 0.17, 0.45], [0.2, 1.28, 0.45], [-0.5, 1.25, 0.45], [-1.1, 1.25, 0.4], [-1.48, 1.25, 0.1], [-1.4, 1.25, -0.3], [-1.05, 1.25, -0.48], [-0.72, 1.25, -0.3], [-0.6, 1.25, 0.1], [-0.55, 1.25, 0.36]],
      out: [[-0.42, 1.25, 0.6], [-0.15, 1.25, 0.6], [0.2, 1.28, 0.47], [2.1, 0.17, 0.45], [2.42, 0, 0.45], [2.85, 0, 0.45]],
    }] }],
    build(g) {
      box(g, 2.3, 0.1, 2.05, M.plank, -0.95, 1.19, 0);
      for (const x of [-1.98, 0.08]) for (const z of [-0.9, 0.9]) cyl(g, 0.075, 0.085, 1.16, M.oak, x, 0.58, z);
      const len = Math.hypot(2.0, 1.16), a = Math.atan2(1.16, 2.0);
      box(g, len, 0.07, 0.95, M.pine, 1.17, 0.61, 0.45, [0, 0, -a]);
      for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8; box(g, 0.06, 0.05, 0.85, M.oak, 0.17 + 2.0 * t, 1.24 - 1.16 * t, 0.45, [0, 0, -a]); }
      for (const x of [-2.02, -1.3, -0.6, 0.1]) cyl(g, 0.04, 0.04, 0.42, M.oak, x, 1.44, -0.97);
      cyl(g, 0.04, 0.04, 2.2, M.oak, -0.96, 1.64, -0.97, [0, 0, PI / 2]);
    },
  },
  box: {
    name: '快递纸箱', cost: 3, size: [3, 2.5], solids: [[0, 0, 1.3, 1.1]],
    room: [1.2, 1.0, 0.46], floor: () => 0.03,
    spots: [{ act: 'hide', from: [0, 1.85], inside: true, seats: [[0, 0.03, -0.47, -PI / 2]], ways: [{
      curl: 1, in: [[0, 0, 1.25], [0.04, 0.03, 0.85], [0.3, 0.03, 0.4], [0.4, 0.03, -0.05], [0.28, 0.03, -0.37], [0, 0.03, -0.48], [-0.29, 0.03, -0.36], [-0.4, 0.03, -0.06]],
      out: [[-0.33, 0.03, 0.35], [-0.08, 0.03, 0.8], [0, 0, 1.25], [0, 0, 1.9]],
    }] }],
    build(g) {
      const w = 2.5, d = 2.1, h = 1.3;
      box(g, w, 0.03, d, M.card, 0, 0.015, 0);
      wallWithHole(g, w, h, 0.05, [[0, 0.55, 0.52, true]], M.card, 0, 0, d / 2);
      box(g, w, h, 0.05, M.card, 0, h / 2, -d / 2);
      for (const s of [-1, 1]) wallWithHole(g, d, h, 0.05, [[0.2 * s, 0.85, 0.26]], M.card, (s * w) / 2, 0, 0, PI / 2);
      const lid = new Group(); lid.position.set(0, h, -d / 2); g.add(lid);
      box(lid, w, 0.035, d, M.card, 0, 0.02, d / 2); box(lid, 0.22, 0.01, d + 0.02, M.std(0xe6cf9f, 0.4), 0, 0.045, d / 2);
      g.userData.lid = lid;
    },
  },
  chew: {
    name: '苹果枝', cost: 2, size: [2, 1], solids: [[0, 0, 0.8, 0.28]],
    spots: [{ act: 'chew', from: [0, 1.35], seats: [[0, 0, 0, PI]], reach: [0, 0.3, 0.13], paws: [0, 0.3, 0.06] }, { act: 'chew', from: [0, -1.35], seats: [[0, 0, 0, 0]], reach: [0, 0.27, -0.16], paws: [0, 0.27, -0.09] }],
    build(g) {
      tube(g, [[-0.7, 0.14, 0.08], [-0.2, 0.17, -0.05], [0.36, 0.14, 0.06], [0.68, 0.22, -0.06]], 0.12, M.cork);
      tube(g, [[-0.6, 0.1, -0.2], [0, 0.32, 0.03], [0.55, 0.38, 0.12]], 0.075, M.cork);
      for (const [x, y, z] of [[0.6, 0.45, 0.14], [0.64, 0.38, -0.1], [-0.2, 0.36, 0.02]]) { const l = add(g, new SphereGeometry(0.12, 10, 6), M.leaf, x, y, z); l.scale.set(1.3, 0.16, 0.7); l.rotation.set(0.4, x * 3, 0.5); }
    },
  },
  peas: {
    name: '捞豌豆水盆', cost: 8, size: [2.5, 2.5], only: 'rats', solids: [[0, 0, 1.03, 1.03]],
    spots: [0, 1, 2].map((i) => { const a = i * PI * 0.5 - PI / 2, s = Math.sin(a), c = Math.cos(a); return { act: 'fish', from: [s * 1.95, c * 1.95], seats: [[0, 0, 0, a + PI]], reach: [s * 0.62, 0.42, c * 0.62], paws: [s * 0.96, 0.33, c * 0.96], dip: [s * 0.62, 0.2, c * 0.62], rim: true }; }),
    build(g) {
      lathe(g, [[0, 0.04], [0.82, 0.05], [0.93, 0.28], [0.98, 0.32], [1.03, 0.28], [0.95, 0], [0, 0]], M.ceramic);
      const w = add(g, new CircleGeometry(0.9, 48), M.water, 0, 0.24, 0, [-PI / 2, 0, 0]); w.receiveShadow = false;
      g.userData.peas = Array.from({ length: 9 }, (_, i) => add(g, new SphereGeometry(0.065, 14, 10), M.std(0x8dbb4c, 0.45), Math.cos(i * 2.4) * 0.22 * Math.sqrt(i), 0.24, Math.sin(i * 2.4) * 0.22 * Math.sqrt(i)));
    },
  },
  millet: {
    name: '谷穗盆栽', cost: 4, size: [1, 1], solids: [[0, 0, 0.38, 0.38]],
    spots: [{ act: 'nibble', from: [0, 1.4], seats: [[0, 0, 0, PI]], reach: [0, 1.1, 0.57], paws: [0, 0.98, 0.5] }],
    build(g) {
      lathe(g, [[0, 0], [0.28, 0], [0.36, 0.42], [0.32, 0.44], [0.29, 0.36], [0, 0.36]], M.coral);
      const ear = M.std(0xdcb35f, 0.95);
      // 正面垂下来的一穗，站起来正好够着
      tube(g, [[0, 0.36, 0.06], [0.02, 0.9, 0.16], [0, 1.3, 0.34], [0, 1.27, 0.46]], 0.014, M.leaf, 14);
      const low = add(g, new SphereGeometry(0.075, 10, 9), ear, 0, 1.12, 0.47); low.scale.y = 2.6; low.rotation.x = 0.12;
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + 0.5, r = 0.12 + 0.35 * ((i % 4) / 4), h = 1.3 + 0.5 * rnd();
        tube(g, [[Math.cos(a) * 0.1, 0.36, Math.sin(a) * 0.1], [Math.cos(a) * r * 0.7, h * 0.7, Math.sin(a) * r * 0.7], [Math.cos(a) * r * 1.5, h, Math.sin(a) * r * 1.5]], 0.014, M.leaf, 10);
        const e = add(g, new SphereGeometry(0.075, 9, 8), ear, Math.cos(a) * r * 1.5, h, Math.sin(a) * r * 1.5); e.scale.y = 3; e.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      }
    },
  },
  stone: {
    name: '乘凉石板', cost: 3, size: [2.5, 2], solids: [[0, 0, 1.15, 0.9]],
    floor: (x, z) => ((x / 1.12) ** 2 + (z / 0.86) ** 2 < 1 ? 0.17 : 0),
    spots: [{ act: 'cool', from: [0.45, 1.6], seats: [[0, 0.17, 0, -PI / 2]], ways: [{
      curl: 0, in: [[0.45, 0, 1.4], [0.45, 0.1, 1.05], [0.44, 0.18, 0.75], [0.32, 0.17, 0.3], [0, 0.17, 0.05], [-0.45, 0.17, 0]],
      out: [[-0.72, 0.17, 0.1], [-0.82, 0.18, 0.45], [-0.7, 0.16, 0.85], [-0.62, 0.05, 1.15], [-0.6, 0, 1.6]],
    }] }],
    build(g) {
      const q = add(g, new SphereGeometry(1, 40, 20), M.stone, 0, 0.06, 0); const p = q.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.035 * Math.sin(a * 3) + 0.025 * Math.cos(a * 5); p.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.75 * 1.15 * k, Math.max(-0.5, Math.min(0.32, y)) * 0.32, Math.sign(z) * Math.abs(z) ** 0.75 * 0.88 * k); }
      q.geometry.computeVertexNormals();
    },
  },
  lantern: {
    name: '小夜灯', cost: 5, size: [1, 1], solids: [[0, 0, 0.36, 0.36]], spots: [],
    build(g) {
      cyl(g, 0.3, 0.34, 0.1, M.oak, 0, 0.05, 0); cyl(g, 0.3, 0.26, 0.08, M.oak, 0, 1.02, 0);
      const m = M.std(0xffe0a6, 0.6, { emissive: 0xffb24d, emissiveIntensity: 0.25 }); lathe(g, [[0.2, 0.1], [0.32, 0.35], [0.33, 0.7], [0.22, 0.98]], m, 0, 0, 0, 30);
      tube(g, [[-0.22, 1.05, 0], [0, 1.4, 0], [0.22, 1.05, 0]], 0.022, M.rope, 14);
      const l = new PointLight(0xffb765, 0, 8, 1.6); l.position.set(0, 0.9, 0); g.add(l);
      g.userData.lamp = { m, l };
    },
  },
};
// 绒毛：照着底下的形状往外套五层，越往外越稀
function fuzz(base) {
  const P = base.attributes.position, N = base.attributes.normal, U = base.attributes.uv, n = P.count, pos = [], nor = [], uv = [], col = [], idx = [];
  for (let k = 0; k < 5; k++) { const h = 0.007 * (k + 1), a = 1 - 0.105 * k, c = 0.86 + 0.045 * k; for (let i = 0; i < n; i++) { pos.push(P.getX(i) + N.getX(i) * h, P.getY(i) + N.getY(i) * h, P.getZ(i) + N.getZ(i) * h); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i) * 9 + k * 0.006, U.getY(i) * 2 + k * 0.004); col.push(c, c, c, a); } for (const i of base.index.array) idx.push(i + k * n); }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 4)); return g;
}
function tray(g, w, d, h, wall, fill, level) {
  for (const s of [-1, 1]) { box(g, w, h, 0.09, wall, 0, h / 2, s * (d / 2 - 0.045)); box(g, 0.09, h, d - 0.18, wall, s * (w / 2 - 0.045), h / 2, 0); }
  const q = new PlaneGeometry(w - 0.14, d - 0.14, 30, 24); q.rotateX(-PI / 2); const p = q.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, level + 0.035 * Math.sin(p.getX(i) * 4 + 1) * Math.cos(p.getZ(i) * 5) + (Math.max(0, Math.abs(p.getX(i)) / (w / 2) - 0.75) * 0.3));
  q.computeVertexNormals(); add(g, q, fill);
}

// 新成员上门用的小纸箱。不是家具：不卖、不能摆，只在 parcel.js 里用。口朝 +z
export const PARCEL = {
  name: '小纸箱', size: [1.7, 2.24], rim: [0.76, 0.93], solids: [[0, -0.04, 0.8, 1.03]], walls: [[-0.66, 0, 0.04, 0.97], [0.66, 0, 0.04, 0.97], [0, -0.95, 0.66, 0.04]], spots: [{ act: 'parcel', from: [0, 2.1], taken: [], seats: [[0, 0, 0, 0]] }],
  build(g) {
    const w = 1.32, d = 1.9, h = 0.76, t = 0.035, tape = M.std(0xe6cf9f, 0.4), ink = M.std(0x8a5a3c, 0.9), flap = (x, y, z) => { const q = new Group(); q.position.set(x, y, z); g.add(q); return q; };
    box(g, w, 0.025, d, M.card, 0, 0.0125, 0); box(g, w, h, t, M.card, 0, h / 2, -d / 2);
    for (const s of [-1, 1]) wallWithHole(g, d, h, t, [[-0.42, 0.44, 0.075], [0, 0.44, 0.075], [0.42, 0.44, 0.075]], M.card, (s * w) / 2, 0, 0, PI / 2);
    const front = flap(0, 0.02, d / 2); box(front, w - 0.04, h - 0.02, t, M.card, 0, h / 2, 0);
    // 箱口印了个小脚印
    const dot = (x, y, r) => { const o = add(front, new CylinderGeometry(r, r, 0.006, 18), ink, x, y, t / 2 + 0.003, [PI / 2, 0, 0]); o.castShadow = false; };
    dot(0, 0.32, 0.105); for (const [x, y] of [[-0.14, 0.44], [-0.05, 0.51], [0.05, 0.51], [0.14, 0.44]]) dot(x, y, 0.042);
    const L = flap(-w / 2, h, 0), R = flap(w / 2, h, 0), B = flap(0, h + 0.03, -d / 2);
    box(L, w / 2, 0.025, d, M.card, w / 4, 0.012, 0); box(R, w / 2, 0.025, d, M.card, -w / 4, 0.012, 0); box(L, 0.12, 0.008, d + 0.01, tape, w / 2 - 0.06, 0.029, 0);
    box(B, w - 0.06, 0.02, 0.4, M.card, 0, 0.01, 0.2);
    g.userData.flaps = [L, R, B]; g.userData.front = front;
  },
};
export function makeFurniture(key, unit) {
  materials();
  const g = new Group();
  (key === 'parcel' ? PARCEL : CATALOG[key]).build(g); fuse(g);
  g.scale.setScalar(unit);
  return g;
}
// 有盖子的在矮屋顶底下最多掀多大：clear 是那儿的净高，盖子前沿离顶留一点空
const LIDS = { house: [1.66, 3.2], box: [1.35, 2.15] };
export function lidMax(key, clear = 9) { const [y, l] = LIDS[key] || [0, 0]; return Math.min(1.95, clear >= y + l + 0.12 ? 1.95 : Math.asin(Math.max(0.1, (clear - 0.12 - y) / l))); }
// 同一个父级下、同一种材质、不会单独动的零件并成一块，少画很多次
export function fuse(root) {
  const loose = new Set(Object.values(root.userData).flat()), groups = [];
  root.traverse((o) => { if (o.isGroup || o === root) groups.push(o); });
  for (const p of groups) {
    const bins = new Map();
    for (const o of p.children) {
      if (!o.isMesh || o.isInstancedMesh || loose.has(o) || o.userData.soft || o.children.length || !o.visible || Array.isArray(o.material)) continue;
      const a = o.geometry.attributes, k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(a).sort().join()].join();
      bins.has(k) ? bins.get(k).push(o) : bins.set(k, [o]);
    }
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const flat = list.some((o) => !o.geometry.index), parts = list.map((o) => { o.updateMatrix(); const g = flat && o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.clearGroups(); return g.applyMatrix4(o.matrix); });
      const all = mergeGeometries(parts); if (!all) continue;
      const [a] = list, m = new Mesh(all, a.material); m.name = a.geometry.type; m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder;
      for (const o of list) { p.remove(o); o.geometry.dispose(); } for (const g of parts) g.dispose();
      p.add(m);
    }
  }
  return root;
}
export function paperStrip(unit = 1) {
  materials();
  const q = new PlaneGeometry(0.75, 0.13, 14, 1); q.rotateX(-PI / 2); const p = q.attributes.position, a = rnd() * 6, b = rnd() * 0.12;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, 0.03 + 0.05 * Math.sin(x * 9 + a) + 0.03); p.setZ(i, p.getZ(i) + b * Math.sin(x * 5 + a)); }
  q.computeVertexNormals();
  const m = new Mesh(q, paperStrip.mats[Math.floor(rnd() * 3)]); m.scale.setScalar(unit); m.castShadow = m.receiveShadow = true;
  return m;
}
paperStrip.mats = [0xffffff, 0xfbf8f2, 0xf7f3ec].map((c) => new MeshStandardMaterial({ color: new Color(c), roughness: 0.95, side: DoubleSide }));

// 默认布置，坐标是格子中心，r 是 90° 的倍数
export const DEFAULTS = {
  rats: [
    { key: 'house', x: -5.25, z: -2.75, r: 0 }, { key: 'hammock', x: 0, z: -3.25, r: 0 }, { key: 'wheel', x: 4.5, z: -3.5, r: 0 },
    { key: 'tunnel', x: -1.75, z: 0.75, r: 1 }, { key: 'bowl', x: 3, z: 1.5, r: 0 }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }, { key: 'bed', x: -5.5, z: 2.75, r: 1 },
  ],
  // 按金丝熊家的尺寸摆的，侏儒仓鼠家会等比缩小
  hamster: [
    { key: 'house', x: -4, z: -2.25, r: 0 }, { key: 'wheel', x: 3.75, z: -2.5, r: 0 }, { key: 'tunnel', x: 0.25, z: -0.25, r: 0 },
    { key: 'bowl', x: 1.75, z: 2, r: 0 }, { key: 'bottle', x: 4.75, z: 1.75, r: 3 }, { key: 'sand', x: -2, z: 0.75, r: 0 },
  ],
};
