// 家具：外形、占地、能怎么用。局部坐标 +z 是正面；单位 1 = 10 厘米（仓鼠家整体按比例缩小）。
// solids: [中心x, 中心z, 半宽, 半深, 斜角]  不能走的地方
// spots:  { act, from:[x,z] 门口, seats:[[x,y,z,yaw]], ways:[{ in, out, curl }] 头走过的路线（曲线进、盘好身子、再从头那边出来）,
//          reach 站在跟前用时嘴要碰到的点 }
// floor(x,z) 上面能踩的高度；room 屋里的半宽半深（尾巴不许出墙）
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Shape, ExtrudeGeometry, Path, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import CLOTH from '../../assets/cloth.webp';
import { TextureLoader, RepeatWrapping, SRGBColorSpace } from 'three';
import { buildFeed, buildWater } from './feed.js';
import { SLEEP_LIDS, SLEEP_LOOKS, SLEEP_NEW } from './pieces-sleep.js';
import { canvas, cork, gingham, grains, plush, rnd, wood } from './textures.js';
import { herbs, plot } from './green-props.js';
import { planter, sunpad } from './wing-props.js';
import { bedroll, leafpad, lily, posy } from './wing-props-gv.js';
import { picture, teacup } from './nook-props.js';
import { acorns, moss } from './grove-props.js';
import { PLAY, bridgeY } from './pieces-play.js';

const PI = Math.PI;
let M;
export function materials() {
  if (M) return M;
  const std = (color, roughness = 0.8, o = {}) => new MeshStandardMaterial({ color, roughness, ...o });
  const cloth = new TextureLoader().load(CLOTH);
  cloth.wrapS = cloth.wrapT = RepeatWrapping; cloth.repeat.set(2, 2); cloth.colorSpace = SRGBColorSpace;
  const pine = wood('#e0b78b', '#966040', [1, 1], 1), oak = wood('#b68057', '#6a3d1c'), plank = wood('#d8aa7e', '#895338', [1, 1], 4);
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
export const wallWithHole = (p, w, h, t, holes, m, x, y, z, ry = 0) => {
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
// 吊床没人时的垂度
const sag = (x, z) => 0.7 + 0.6 * Math.min(1.1, Math.abs(x) / 1.45) ** 2.6 * (0.5 + 0.5 * (z / 0.9) ** 2) + 0.06 * (z / 0.9) ** 2;
// 方盆：从右前角翻进去，在里面打个弯，再从左前角翻出来
const trayFloor = (h, y) => Object.assign((x, z) => { const a = Math.abs(x), b = Math.abs(z); return a > 1.36 || b > 1.11 ? 0 : a > 1.25 || b > 1.0 ? h + 0.01 : y; }, { rim: true }); // rim：有沿，翻过去时脚要踩在沿上，见 footing.js
const trayWay = (h, y) => ({ from: [0.6, 1.85], seats: [[0, y, 0, -PI / 2]], ways: [{
  curl: 0, in: [[0.6, 0, 1.75], [0.6, 0.26, 1.42], [0.6, h + 0.05, 1.14], [0.6, h + 0.05, 0.95], [0.54, y + 0.06, 0.55], [0.32, y, 0.18], [-0.05, y, 0], [-0.44, y, 0]],
  out: [[-0.7, y, 0.06], [-0.84, y, 0.32], [-0.82, y + 0.14, 0.66], [-0.74, h + 0.05, 0.98], [-0.68, h + 0.05, 1.16], [-0.62, 0.24, 1.45], [-0.6, 0, 1.8]],
}] });

const { sin, cos, abs } = Math;
const WHEEL = 0.38; // 跑轮朝向，从正前方往右量
// 玩的、用的那几件长什么样，都在 pieces-play.js 里。s 是款式
const PARTS = { get M() { return M; }, box, tilt: WHEEL - PI / 2 }, play = (key) => (g, s) => PLAY[key](g, s, PARTS);
export const CATALOG = {
  house: {
    name: '小木屋', cost: 0, size: [3.5, 3], tip: '点一下掀开屋顶',
    solids: [[0, 0, 1.75, 1.46]], room: [1.58, 1.27, 0.46], floor: () => 0.07, climb: (x, z) => (z < 1.46 ? 0.07 : 0),
    spots: [{ act: 'sleep', from: [0, 2.15], inside: true, seats: [[-0.79, 0.07, -0.7, PI / 2], [0.79, 0.07, -0.7, -PI / 2]], ways: [-1, 1].map((s) => ({
      curl: s, in: [[0, 0, 1.55], [s * 0.05, 0.07, 1.1], [s * 0.4, 0.07, 0.7], [s * 0.9, 0.07, 0.35], [s * 1.12, 0.07, -0.1], [s * 1.1, 0.07, -0.45], [s * 0.77, 0.07, -0.72], [s * 0.46, 0.07, -0.58], [s * 0.39, 0.07, -0.25]],
      out: [[s * 0.33, 0.07, 0.25], [s * 0.1, 0.07, 0.85], [0, 0.07, 1.3], [0, 0, 1.6], [0, 0, 2.15]],
    })) }],
    build: SLEEP_LOOKS.house,
  },
  bed: {
    name: '绒布圆窝', cost: 0, size: [3, 3], climb: true, solids: [[0, 0, 1.4, 1.4]],
    floor: (x, z) => { const q = Math.hypot(x, z); return q < 0.88 ? 0.17 : q < 1.42 ? 0.24 + Math.sqrt(Math.max(0, 0.0784 - (q - 1.14) ** 2)) : 0; },
    spots: [{ act: 'sleep', from: [0, 2.0], seats: [[0, 0.17, -0.4, -PI / 2]], ways: [{
      // 圈沿是圆鼓鼓的，要整个肚子都翻得过去
      curl: 1, in: [[0, 0, 2.0], [0.02, 0.4, 1.62], [0.08, 0.62, 1.36], [0.2, 0.64, 0.98], [0.33, 0.42, 0.66], [0.4, 0.19, 0.25], [0.38, 0.17, 0], [0.3, 0.17, -0.28], [0, 0.17, -0.41], [-0.3, 0.17, -0.28], [-0.4, 0.17, 0.02]],
      out: [[-0.4, 0.19, 0.25], [-0.36, 0.42, 0.62], [-0.26, 0.64, 0.98], [-0.12, 0.62, 1.34], [-0.03, 0.38, 1.62], [0, 0, 2.02], [0, 0, 2.2]],
    }] }],
    build: SLEEP_LOOKS.bed,
  },
  bowl: {
    name: '粮碗', cost: 0, size: [1.5, 1.5], solids: [[0, 0, 0.52, 0.52]], keep: true, tip: '点一下添粮',
    spots: [0, 1, 2, 3].map((i) => { const a = i * PI / 2, s = Math.sin(a), c = Math.cos(a); return { act: 'eat', from: [s * 1.5, c * 1.5], seats: [[0, 0, 0, a + PI]], reach: [s * 0.2, 0.285, c * 0.2], paws: [s * 0.49, 0.31, c * 0.49], rim: true }; }),
    build(g, s) {
      PLAY.bowl(g, s, PARTS);
      buildFeed(g); // 一粒粒摞起来的粮，见 feed.js
    },
  },
  bottle: {
    name: '水壶', cost: 0, size: [1, 1.5], solids: [[0, -0.19, 0.41, 0.38]], keep: true, tip: '点一下加水',
    spots: [{ act: 'drink', from: [0, 1.62], seats: [[0, 0, 0, PI]], reach: [0, 0.565, 0.205] }],
    build(g, s) {
      PLAY.bottle(g, s, PARTS);
      const b = new Group(); b.position.set(0, 1.55, -0.12); g.add(b);
      lathe(b, [[0.09, -0.52], [0.26, -0.4], [0.28, 0.5], [0.22, 0.62], [0, 0.64]], M.glass);
      b.children[0].renderOrder = 2; const W = (g.userData.tank = buildWater(b)); g.userData.loose = [W.mesh, W.fizz];
      cyl(b, 0.12, 0.14, 0.16, M.coral, 0, -0.55, 0);
      tube(b, [[0, -0.6, 0], [0, -0.75, 0.05], [0, -0.92, 0.25]], 0.04, M.metal, 12);
      add(b, new SphereGeometry(0.034, 12, 8), M.metal, 0, -0.935, 0.265);
    },
  },
  wheel: {
    // 敞着的那面朝前，再往右前方斜一点：横屏竖屏都看得见里面在跑
    name: '静音跑轮', cost: 0, size: [4, 2.5], tilt: WHEEL - PI / 2, solids: [[-0.15 * sin(WHEEL), -0.15 * cos(WHEEL), 0.83, 1.75, WHEEL - PI / 2]],
    spots: [{ act: 'wheel', from: [1.76 * sin(WHEEL), 1.76 * cos(WHEEL)], seats: [[0, 0.24, 0, WHEEL - PI / 2]], hop: 0.55, wheel: 1.66 }],
    build: play('wheel'),
  },
  tunnel: {
    name: '隧道', cost: 0, size: [2, 3.5], solids: [[0, 0, 0.8, 1.66]],
    room: [0.6, 9, 0.6], walls: [[-0.73, 0, 0.07, 1.66], [0.73, 0, 0.07, 1.66]], spots: [{ act: 'tunnel', from: [0, 2.2], to: [0, -2.2], rail: [[0, 0, 1.62], [0, 0.02, 0], [0, 0, -1.62]] }],
    build: SLEEP_LOOKS.tunnel,
  },
  hammock: {
    name: '吊床', cost: 0, climb: true, size: [3.5, 2.5], only: 'rats', solids: [[0, 0, 1.65, 1.05]],
    floor: (x, z) => (Math.abs(x) < 1.5 && Math.abs(z) < 0.92 ? sag(x, z) : 0),
    spots: [-1, 1].map((s) => ({ act: 'hammock', from: [s * 0.6, 1.8], seats: [[s * 0.77, 0.8, -0.4, -s * PI / 2]], ways: [{
      curl: s, leap: true, in: [[s * 0.6, 0, 1.72], [s * 0.6, 0.42, 1.36], [s * 0.62, 0.86, 1.06], [s * 0.7, 1.0, 0.82], [s * 0.9, 0.92, 0.46], [s * 1.06, 0.82, 0.05], [s * 1.0, 0.8, -0.28], [s * 0.77, 0.8, -0.41], [s * 0.5, 0.8, -0.28], [s * 0.39, 0.8, 0]],
      out: [[s * 0.33, 0.86, 0.35], [s * 0.4, 1.02, 0.72], [s * 0.46, 1.04, 0.95], [s * 0.54, 0.72, 1.28], [s * 0.6, 0.2, 1.66], [s * 0.6, 0, 1.9]],
    }] })),
    build: SLEEP_LOOKS.hammock,
  },
  sand: {
    name: '浴沙盆', cost: 0, climb: true, size: [3, 2.5], only: 'hamster', solids: [[0, 0, 1.4, 1.15]],
    floor: trayFloor(0.42, 0.18), spots: [{ act: 'bath', ...trayWay(0.42, 0.18) }],
    build: play('sand'),
  },
  dig: {
    name: '挖挖盆', cost: 6, climb: true, size: [3, 2.5], solids: [[0, 0, 1.4, 1.15]],
    floor: trayFloor(0.46, 0.22), spots: [{ act: 'dig', ...trayWay(0.46, 0.22) }],
    build: play('dig'),
  },
  shelf: {
    name: '瞭望台', cost: 10, climb: true, size: [4.5, 2.5], only: 'rats', solids: [[0, 0, 2.15, 1.1]],
    floor: (x, z) => (Math.abs(z) > 1.04 || x < -2.12 || x > 2.2 ? 0 : x < 0.2 ? 1.25 : Math.abs(z - 0.45) < 0.5 ? 1.29 - 0.58 * (x - 0.17) : 0),
    spots: [{ act: 'lookout', from: [2.85, 0.45], seats: [[-0.68, 1.25, -0.05, 0.25]], ways: [{
      curl: 0, in: [[2.42, 0, 0.45], [2.1, 0.17, 0.45], [0.2, 1.28, 0.45], [-0.5, 1.25, 0.45], [-1.1, 1.25, 0.4], [-1.48, 1.25, 0.1], [-1.4, 1.25, -0.3], [-1.05, 1.25, -0.48], [-0.72, 1.25, -0.3], [-0.6, 1.25, 0.1], [-0.55, 1.25, 0.36]],
      out: [[-0.42, 1.25, 0.6], [-0.15, 1.25, 0.6], [0.2, 1.28, 0.47], [2.1, 0.17, 0.45], [2.42, 0, 0.45], [2.85, 0, 0.45]],
    }] }],
    build: play('shelf'),
  },
  box: {
    name: '纸箱', cost: 3, size: [3, 2.5], solids: [[0, 0, 1.3, 1.1]],
    room: [1.2, 1.0, 0.46], floor: () => 0.03,
    spots: [{ act: 'hide', from: [0, 1.85], inside: true, seats: [[0, 0.03, -0.47, -PI / 2]], ways: [{
      curl: 1, in: [[0, 0, 1.25], [0.04, 0.03, 0.85], [0.3, 0.03, 0.4], [0.4, 0.03, -0.05], [0.28, 0.03, -0.37], [0, 0.03, -0.48], [-0.29, 0.03, -0.36], [-0.4, 0.03, -0.06]],
      out: [[-0.33, 0.03, 0.35], [-0.08, 0.03, 0.8], [0, 0, 1.25], [0, 0, 1.9]],
    }] }],
    build: SLEEP_LOOKS.box,
  },
  chew: {
    name: '苹果枝', cost: 2, size: [2, 1], solids: [[0, 0, 0.8, 0.28]],
    spots: [{ act: 'chew', from: [0, 1.35], seats: [[0, 0, 0, PI]], reach: [0, 0.3, 0.13], paws: [0, 0.3, 0.06] }, { act: 'chew', from: [0, -1.35], seats: [[0, 0, 0, 0]], reach: [0, 0.27, -0.16], paws: [0, 0.27, -0.09] }],
    build: play('chew'),
  },
  peas: {
    name: '捞豌豆水盆', cost: 8, size: [2.5, 2.5], only: 'rats', solids: [[0, 0, 1.03, 1.03]],
    spots: [0, 1, 2].map((i) => { const a = i * PI * 0.5 - PI / 2, s = Math.sin(a), c = Math.cos(a); return { act: 'fish', from: [s * 1.95, c * 1.95], seats: [[0, 0, 0, a + PI]], reach: [s * 0.62, 0.42, c * 0.62], paws: [s * 0.96, 0.33, c * 0.96], dip: [s * 0.62, 0.2, c * 0.62], rim: true }; }),
    build: play('peas'),
  },
  millet: {
    name: '谷穗盆栽', cost: 4, size: [1, 1], solids: [[0, 0, 0.38, 0.38]],
    spots: [{ act: 'nibble', from: [0, 1.4], seats: [[0, 0, 0, PI]], reach: [0, 1.13, 0.53], paws: [0, 0.98, 0.5] }],
    build: play('millet'),
  },
  stone: {
    name: '乘凉石板', cost: 3, climb: true, size: [2.5, 2], solids: [[0, 0, 1.15, 0.9]],
    floor: (x, z) => ((x / 1.12) ** 2 + (z / 0.86) ** 2 < 1 ? 0.17 : 0),
    spots: [{ act: 'cool', from: [0.45, 1.6], seats: [[0, 0.17, 0, -PI / 2]], ways: [{
      curl: 0, in: [[0.45, 0, 1.4], [0.45, 0.1, 1.05], [0.44, 0.18, 0.75], [0.32, 0.17, 0.3], [0, 0.17, 0.05], [-0.45, 0.17, 0]],
      out: [[-0.72, 0.17, 0.1], [-0.82, 0.18, 0.45], [-0.7, 0.16, 0.85], [-0.62, 0.05, 1.15], [-0.6, 0, 1.6]],
    }] }],
    build: play('stone'),
  },
  lantern: {
    name: '小夜灯', cost: 5, size: [1, 1], solids: [[0, 0, 0.36, 0.36]], spots: [],
    build: play('lantern'),
  },
  bridge: {
    name: '小木桥', cost: 8, climb: true, size: [4.5, 1.5], solids: [[0, 0, 1.86, 0.7]],
    floor: (x, z) => (abs(x) < 1.84 && abs(z) < 0.6 ? bridgeY(x) : 0),
    // 从一头上去，在顶上站一会儿，从另一头下来。to 是下桥的那头
    spots: [1, -1].map((s) => ({ act: 'cross', from: [s * 2.6, 0], to: [-s * 2.6, 0], seats: [[0, bridgeY(0), 0, (-s * PI) / 2]], ways: [{
      curl: 0, in: [2.14, 1.86, 1.55, 1.2, 0.85, 0.5, 0.1, -0.42].map((x) => [s * x, x > 1.9 ? 0 : bridgeY(x), 0]),
      out: [-0.6, -0.85, -1.2, -1.55, -1.86, -2.14, -2.6].map((x) => [s * x, x < -1.9 ? 0 : bridgeY(x), 0]),
    }] })),
    build: play('bridge'),
  },
  cart: {
    name: '干花小推车', cost: 6, size: [2.5, 1.5], solids: [[0.02, 0, 0.98, 0.58]],
    spots: [{ act: 'forage', from: [-0.08, 1.65], seats: [[-0.08, 0, 0, PI]], reach: [-0.08, 0.9, 0.36], paws: [-0.08, 0.77, 0.5] }],
    build: play('cart'),
  },
  rug: {
    name: '小地毯', cost: 3, size: [3, 2.5], solids: [],
    spots: [{ act: 'lounge', from: [0, 0], seats: [[0, 0, 0, 0]] }],
    build: play('rug'),
  },
  flower: {
    name: '小花盆', cost: 3, size: [1, 1], solids: [[0, 0, 0.4, 0.4]],
    spots: [{ act: 'smell', from: [0, 1.4], seats: [[0, 0, 0, PI]], reach: [0, 0.75, 0.36], paws: [0, 0.47, 0.4] }],
    build: play('flower'),
  },
};
Object.assign(CATALOG, SLEEP_NEW);

// 绒毛：照着底下的形状往外套五层，越往外越稀
function fuzz(base) {
  const P = base.attributes.position, N = base.attributes.normal, U = base.attributes.uv, n = P.count, pos = [], nor = [], uv = [], col = [], idx = [];
  for (let k = 0; k < 5; k++) { const h = 0.007 * (k + 1), a = 1 - 0.105 * k, c = 0.86 + 0.045 * k; for (let i = 0; i < n; i++) { pos.push(P.getX(i) + N.getX(i) * h, P.getY(i) + N.getY(i) * h, P.getZ(i) + N.getZ(i) * h); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i) * 9 + k * 0.006, U.getY(i) * 2 + k * 0.004); col.push(c, c, c, a); } for (const i of base.index.array) idx.push(i + k * n); }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 4)); return g;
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
// 开场那只大纸箱：五只一起装着来的。四面不倒，从上头跳出来。只在 film.js 里用
export const CRATE = {
  name: '大纸箱', size: [2.7, 2.2], rim: [0.8, 0.95], solids: [[0, 0, 1.27, 1.02]], walls: [], spots: [{ act: 'parcel', from: [0, 2.1], taken: [], seats: [[0, 0, 0, 0]] }],
  build(g) {
    const w = 2.5, d = 1.96, h = 0.8, t = 0.04, tape = M.std(0xe6cf9f, 0.4), ink = M.std(0x8a5a3c, 0.9), flap = (x, y, z) => { const q = new Group(); q.position.set(x, y, z); g.add(q); return q; };
    box(g, w, 0.025, d, M.card, 0, 0.0125, 0); box(g, w, h, t, M.card, 0, h / 2, -d / 2);
    for (const s of [-1, 1]) wallWithHole(g, d, h, t, [[-0.55, 0.5, 0.07], [-0.18, 0.5, 0.07], [0.18, 0.5, 0.07], [0.55, 0.5, 0.07], [-0.36, 0.32, 0.07], [0, 0.32, 0.07], [0.36, 0.32, 0.07]], M.card, (s * w) / 2, 0, 0, PI / 2);
    // 正面两边各打一排气孔，中间印着脚印，右下角贴了张收件单
    wallWithHole(g, w, h, t, [-1, 1].flatMap((s) => [[s * 1.0, 0.56, 0.07], [s * 0.74, 0.56, 0.07], [s * 0.48, 0.56, 0.07]]), M.card, 0, 0, d / 2, 0);
    const dot = (x, y, r) => { const o = add(g, new CylinderGeometry(r, r, 0.006, 20), ink, x, y, d / 2 + t / 2 + 0.017, [PI / 2, 0, 0]); o.castShadow = false; };
    dot(0, 0.3, 0.13); for (const [x, y] of [[-0.18, 0.45], [-0.065, 0.54], [0.065, 0.54], [0.18, 0.45]]) dot(x, y, 0.052);
    const note = new PlaneGeometry(0.62, 0.3), slip = add(g, note, (CRATE.slip ||= M.std(0xffffff, 0.9, { map: label() })), 0.72, 0.24, d / 2 + t / 2 + 0.02, [0, 0, -0.05]); slip.castShadow = false;
    const L = flap(-w / 2, h, 0), R = flap(w / 2, h, 0), B = flap(0, h + 0.03, -d / 2);
    box(L, w / 2, 0.025, d, M.card, w / 4, 0.012, 0); box(R, w / 2, 0.025, d, M.card, -w / 4, 0.012, 0); box(L, 0.16, 0.008, d + 0.01, tape, w / 2 - 0.08, 0.029, 0);
    box(B, w - 0.06, 0.02, 0.4, M.card, 0, 0.01, 0.2);
    g.userData.flaps = [L, R, B]; g.userData.front = new Group();
  },
};
// 收件单，手写的
const label = () => canvas(310, 150, (g, w, h) => {
  g.fillStyle = '#fbf4e4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c98a6a'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#5b3a26'; g.textBaseline = 'middle';
  g.font = '34px "Kaiti SC","STKaiti","KaiTi",serif'; g.fillText('收件人', 24, 48); g.font = '56px "Kaiti SC","STKaiti","KaiTi",serif'; g.fillText('莉莉', 156, 52); g.font = '30px "Kaiti SC","STKaiti","KaiTi",serif'; g.fillText('五只，轻拿轻放', 24, 110);
});
// 要搭一个家之前，趁空一件一件先做出来放着（premake），搭的时候直接拿走，不用一口气全做
const made = new Map(), tagOf = (key, unit, s) => [key, unit, s].join();
export function premake(key, unit, s = '') { const id = tagOf(key, unit, s); if (!made.has(id)) { const g = makeFurniture(key, unit, s); made.set(id, g); } }
export function unmade() { for (const g of made.values()) g.traverse((o) => o.geometry?.dispose()); made.clear(); } // 做了没用上的
export function makeFurniture(key, unit, s = '') { // s：款式键，见 sim/styles.js；空的是第一款
  materials(); const id = tagOf(key, unit, s), got = made.get(id); if (got) { made.delete(id); return got; }
  const g = new Group();
  const def = { parcel: PARCEL, crate: CRATE }[key] || CATALOG[key] || BUILT[key]; def.build(g, s); fuse(g);
  g.scale.setScalar(unit);
  return g;
}
// 有盖子的在矮屋顶底下最多掀多大：clear 是那儿的净高，盖子前沿离顶留一点空
const LIDS = { house: [1.88, 3.2], box: [1.5, 2.15], ...SLEEP_LIDS };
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
  const m = new Mesh(q, paperStrip.mats[Math.floor(rnd() * 3)]); m.scale.setScalar(unit); m.castShadow = m.receiveShadow = true; m.userData.strip = { a, b }; // 躺在哪儿、叼着怎么垂，见 paper.js
  return m;
}
paperStrip.mats = [0xffffff, 0xfbf8f2, 0xf7f3ec].map((c) => new MeshStandardMaterial({ color: new Color(c), roughness: 0.95, side: DoubleSide }));

// 默认布置，坐标是格子中心，r 是 90° 的倍数
export const DEFAULTS = {
  rats: [
    { key: 'house', x: -5.5, z: -2.75, r: 0 }, { key: 'hammock', x: 0.25, z: -3.25, r: 0 }, { key: 'wheel', x: 5.25, z: -3.5, r: 0 }, { key: 'tunnel', x: -0.5, z: 5.75, r: 1 },
    { key: 'bowl', x: 2.5, z: 1.75, r: 0 }, { key: 'bottle', x: 6.75, z: 1.25, r: 3 }, { key: 'bed', x: -5.75, z: 5, r: 1 }, { key: 'bottle', x: -6.75, z: 1, r: 1 },
  ],
  // 按金丝熊家的尺寸摆的，侏儒仓鼠家会等比缩小
  hamster: [
    { key: 'house', x: -4, z: -2.25, r: 0 }, { key: 'wheel', x: 3.75, z: -2.5, r: 0 }, { key: 'tunnel', x: 0.25, z: -0.25, r: 0 },
    { key: 'bowl', x: 1.75, z: 2, r: 0 }, { key: 'bottle', x: 4.75, z: 1.75, r: 3 }, { key: 'sand', x: -2, z: 0.75, r: 0 },
  ],
};

// 房子自带的，不卖、不收、不进存档（见 fixed.js）
// 平平一块、一边走上来、趴两只的：软垫、大绘本、苔藓都是它
const flatbed = () => ({ cost: 0, climb: true, size: [4.5, 2], only: 'rats', fixed: true, solids: [[0, 0, PAD.w / 2, PAD.d / 2]], floor: (x, z) => (abs(x) < PAD.w / 2 - 0.02 && abs(z) < PAD.d / 2 - 0.02 ? PAD.h : 0), spots: [-1.08, 1.08].map((o) => ({ act: 'bask', from: [o + 0.45, 1.65], seats: [[o, 0.17, 0, -PI / 2]], ways: [{
  curl: 0, in: [[0.45, 0, 1.5], [0.45, 0.1, 1.08], [0.44, 0.19, 0.76], [0.32, 0.17, 0.3], [0, 0.17, 0.05], [-0.45, 0.17, 0]].map(([x, y, z]) => [x + o, y, z]),
  out: [[-0.72, 0.17, 0.1], [-0.82, 0.18, 0.45], [-0.7, 0.19, 0.8], [-0.62, 0.08, 1.12], [-0.6, 0, 1.65]].map(([x, y, z]) => [x + o, y, z]),
}] })) });
export const PAD = { w: 4.3, d: 1.86, h: 0.17 }; // 阳光房的软垫
export const BUILT = {
  // —— 阳光房自带的两件 ——
  planter: {
    name: '花台', cost: 0, size: [3.5, 1], only: 'rats', fixed: true, solids: [[0, -0.1, 1.7, 0.42]],
    spots: [-1.15, 0, 1.15].map((x) => ({ act: 'smell', pose: 'herb', going: '闻到花香了', doing: '在闻花', from: [x, 1.75], seats: [[x, 0, 0, PI]], reach: [x, 0.76, 0.3], paws: [x, 0.5, 0.12] })),
    build(g) { planter(g); },
  },
  sunpad: {
    name: '晒太阳的软垫', cost: 0, climb: true, size: [4.5, 2], only: 'rats', fixed: true, solids: [[0, 0, PAD.w / 2, PAD.d / 2]],
    floor: (x, z) => (abs(x) < PAD.w / 2 - 0.02 && abs(z) < PAD.d / 2 - 0.02 ? PAD.h : 0),
    spots: [-1.08, 1.08].map((o) => ({ act: 'bask', from: [o + 0.45, 1.65], seats: [[o, 0.17, 0, -PI / 2]], ways: [{
      curl: 0, in: [[0.45, 0, 1.5], [0.45, 0.1, 1.08], [0.44, 0.19, 0.76], [0.32, 0.17, 0.3], [0, 0.17, 0.05], [-0.45, 0.17, 0]].map(([x, y, z]) => [x + o, y, z]),
      out: [[-0.72, 0.17, 0.1], [-0.82, 0.18, 0.45], [-0.7, 0.19, 0.8], [-0.62, 0.08, 1.12], [-0.6, 0, 1.65]].map(([x, y, z]) => [x + o, y, z]),
    }] })),
    build(g) { sunpad(g); },
  },
  // —— 小书架自带的两件 ——  lie：趴在上面时怎么说，见 wing-acts.js
  picture: { name: '摊开的大绘本', ...flatbed(), lie: { go: '去翻翻大绘本', sun: '趴在书页上晒太阳', night: '趴在书页上看图', rain: '趴在书页上听雨', snow: '趴在书页上看雪', done: '看完这一页，伸个懒腰' }, build(g) { picture(g); } },
  teacup: {
    name: '插花的茶杯', cost: 0, size: [1, 1], only: 'rats', fixed: true, solids: [[0, 0, 0.44, 0.44]],
    spots: [{ act: 'smell', pose: 'herb', going: '闻到小雏菊的香味', doing: '凑到茶杯边闻小雏菊', from: [0, 1.8], seats: [[0, 0, 0, PI]], reach: [0, 0.78, 0.4], paws: [0, 0.52, 0.37] }],
    build(g) { teacup(g); },
  },
  // —— 矮树台自带的两件 ——
  moss: { name: '苔藓垫', ...flatbed(), lie: { go: '去苔藓上趴会儿', sun: '摊在苔藓上晒太阳', night: '趴在苔藓上看小灯', rain: '趴在苔藓上听雨', snow: '趴在苔藓上看雪', done: '趴够了，伸个懒腰' }, build(g) { moss(g); } },
  acorns: {
    name: '藏橡果的树洞', cost: 0, size: [1.5, 0.5], only: 'rats', fixed: true, solids: [[0, -0.1, 0.4, 0.2]],
    spots: [{ act: 'smell', pose: 'herb', going: '想看看树洞里藏了什么', doing: '站起来闻树洞里的橡果', from: [0, 1.7], seats: [[0, 0, 0, PI]], reach: [0, 0.8, 0.2], paws: [0, 0.54, 0.1] }],
    build(g) { acorns(g); },
  },
  // —— 花房自带的两件 ——
  herbs: {
    name: '香草台', cost: 0, size: [4.5, 1.5], only: 'rats', fixed: true, solids: [[0, -0.12, 2.15, 0.5]],
    spots: [-1.65, -0.55, 0.55, 1.65].map((x) => ({ act: 'smell', pose: 'herb', going: '闻到香草味', doing: '在闻香草', from: [x, 1.75], seats: [[x, 0, 0, PI]], reach: [x, 0.78, 0.34], paws: [x, 0.55, 0.27] })),
    build(g) { herbs(g); },
  },
  plot: {
    name: '翻土床', cost: 0, climb: true, size: [5, 2.5], only: 'rats', fixed: true, solids: [[0, 0, 2.4, 1.15]],
    floor: (x, z) => { const a = Math.abs(x), b = Math.abs(z); return a > 2.41 || b > 1.11 ? 0 : a > 2.28 || b > 1.0 ? 0.47 : 0.22; },
    clear: 0.32, // 离开时多走这一截，屁股才不蹭着木板
    spots: [-1.1, 1.1].map((o) => { const w = trayWay(0.46, 0.22), m = (L) => L.map(([x, y, z]) => [x + o, Math.abs(z) > 0.9 && y > 0.4 ? y + 0.09 : Math.abs(z) > 1.4 && y > 0.2 ? y + 0.1 : y, z]); /* 木板厚，翻过去时抬高一点，肚子不碰沿 */ return { act: 'dig', going: '翻进土床里', doing: '在刨土', from: [w.from[0] + o, w.from[1]], seats: [[o, 0.22, 0, -PI / 2]], ways: [{ curl: 0, in: m(w.ways[0].in), out: m(w.ways[0].out) }] }; }),
    build(g) { plot(g); },
  },
};
// 小花房、小帐篷自带的：站哪儿、怎么爬和阳光房那两件一样，样子和说法不同
Object.assign(BUILT, {
  lily: { ...BUILT.planter, name: '睡莲缸', spots: BUILT.planter.spots.map((s) => ({ ...s, going: '去看睡莲', doing: '在闻睡莲' })), build(g) { lily(g); } },
  leafpad: { ...BUILT.sunpad, name: '印花软垫', build(g) { leafpad(g); } },
  posy: { ...BUILT.planter, name: '插野花的木箱', spots: BUILT.planter.spots.map((s) => ({ ...s, going: '闻到野花香了', doing: '在闻野花' })), build(g) { posy(g); } },
  bedroll: { ...BUILT.sunpad, name: '拼布铺盖', lie: { go: '去铺盖上晒太阳', rest: '去铺盖上趴会儿', sun: '摊在铺盖上晒太阳', night: '趴在铺盖上看星星', rain: '趴在铺盖上听雨', snow: '趴在铺盖上看雪', done: '把铺盖踩踩平，伸个懒腰' }, build(g) { bedroll(g); } },
});
