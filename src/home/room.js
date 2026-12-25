// 围栏、垫料、桌面和光
import {
  BoxGeometry, BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh,
  MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3,
} from 'three';
import { fuse, materials } from './furniture.js';
import { createHouse } from './house.js';
import { createBookHouse } from './house-book.js';
import { createGreen } from './house-green.js';
import { createTree } from './house-tree.js';
import { createVan } from './house-van.js';
import { withWing } from './wing.js';
import { porchBook } from './porch-book.js';
import { porchGreen } from './porch-green.js';
import { porchTree } from './porch-tree.js';
import { porchVan } from './porch-van.js';
import { porchWood } from './porch-wood.js';
import { createLitter } from './litter.js';
import { createLooks, dyed } from './looks.js';
import { airy } from './sway.js';
import { createParlour } from './parlour.js';
import { planOf } from './plans/index.js';
import { TABLE } from './where.js';
import { canvas, gingham, reseed, rnd, wood } from './textures.js';

const { max } = Math, CLEAR = { grey: 0, snow: 0, rain: 0, gold: 0, low: 0 };
export function floorHeight(x, z) { return 0.018 * Math.sin(x * 2.1 + z) * Math.cos(z * 2.7 - x * 0.6); }

const SIDE = { wood: porchWood, book: porchBook, green: porchGreen, tree: porchTree, van: porchVan }; // 各座房子的侧屋长什么样，见 wing.js
// 桌面的木纹只有一张：四个窝摆在同一张桌子上
let oak = null; const plank = () => { if (!oak) { reseed(3971); oak = wood('#8f5f38', '#3f2110', [17, 15], 5); oak.userData.shared = true; } return oak; };
const MAKE = { book: createBookHouse, green: createGreen, tree: createTree, van: createVan };
// type：哪种房子。木屋搭起来以前就是这个围栏；别的房子有自己的地和桌子，围栏整套不进画面
export function createRoom(scene, home, lite, renderer, type = 'wood') {
  const map = plank(); reseed(home.key.length * 991 + 7); for (let i = 0; i < 495; i++) rnd(); // 从前这儿每家各画一张桌面，用掉这么多个数；跳过去，后面的垫料、木板还是原来的样子
  const [W, D] = home.size, mid = home.mid || 0, group = new Group(), flat = new Group(), own = MAKE[type], pen = own ? flat : new Group(); // flat：只有一层时才有的那几面矮墙；pen：一直都在的。两组的零点都在围栏正中（z 是 mid）
  scene.add(group); if (!own) group.add(flat, pen); flat.position.z = pen.position.z = mid;
  const std = (o) => new MeshStandardMaterial({ roughness: 0.8, ...o });
  // 桌面
  const parlour = createParlour(), table = parlour.desk(std({ map, roughness: 0.62 }), TABLE), patch = parlour.patch(table.material, TABLE); if (!own) group.add(table); group.add(patch); // 桌子后沿露一点出来，再往后是屋里的地板
  // 垫料
  const g = new PlaneGeometry(W, D, Math.round(W * 6), Math.round(D * 6)); g.rotateX(-Math.PI / 2); g.translate(0, 0, mid);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, floorHeight(x, z) - 0.03 + 0.012 * Math.sin(x * 11) * Math.sin(z * 13)); }
  g.computeVertexNormals();
  const floorMat = std({ roughness: 1 }); // 贴图和碎料的样子归 litter.js
  const floor = new Mesh(g, floorMat); floor.receiveShadow = true; group.add(floor);
  // 散落的刨花
  const Y = planOf(type).floors[0].area, [x0, x1, z0, z1] = type === 'book' ? Y : [-W / 2, W / 2, mid - D / 2, mid + D / 2]; // 书架小屋的地在柜子前面，刨花撒在那儿
  const n = lite ? 900 : 2600, curl = new BufferGeometry(), cp = [], ci = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * 2.6 - 1.3; for (const s of [-1, 1]) cp.push(Math.sin(a) * 0.055, 0.055 - Math.cos(a) * 0.05, s * (0.03 + 0.006 * Math.cos(a * 2))); if (i < 8) ci.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  curl.setAttribute('position', new Float32BufferAttribute(cp, 3)); curl.setIndex(ci); curl.computeVertexNormals();
  const shavings = new InstancedMesh(curl, std({ side: DoubleSide, roughness: 1 }), n), m = new Matrix4(), q = new Quaternion(), o = new Object3D();
  const tones = ['#f6e6c8', '#ecd3a4', '#fdf3df', '#e0c290'].map((c) => new Color(c));
  for (let i = 0; i < n; i++) {
    const x = (x0 + x1) / 2 + (rnd() - 0.5) * (x1 - x0 - 0.1), z = (z0 + z1) / 2 + (rnd() - 0.5) * (z1 - z0 - 0.1), s = 0.7 + rnd() * 1.0;
    o.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6.3, (rnd() - 0.5) * 0.7); o.position.set(x, floorHeight(x, z) - 0.03, z); o.scale.set(s, s * 0.6, s); o.updateMatrix();
    shavings.setMatrixAt(i, o.matrix); shavings.setColorAt(i, tones[i % 4]);
  }
  shavings.receiveShadow = true; group.add(shavings);
  // 木框 + 两面亚克力（朝镜头的两边矮而透明）
  const frame = dyed({}, wood('#d3a376', '#8a5636', [1, 1], 1), [4, 1]), panel = dyed({}, wood('#ddb48a', '#9b6745', [1, 1], 3), [0.466, home.solo ? 1.36 : 1.02]);
  const glass = new MeshPhysicalMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false, forceSinglePass: true, side: DoubleSide });
  const box = (w, h, d, mat, x, y, z, to = group) => { const b = new Mesh(new BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = !mat.transparent; b.receiveShadow = true; to.add(b); return b; };
  const T = 0.16, H = home.solo ? 2.1 : 2.8;
  box(W + 2 * T, 0.42, D + 2 * T, frame, 0, -0.3, 0, pen);
  for (const b of [box(W + 2 * T, H, T, panel, 0, H / 2 - 0.1, -D / 2 - T / 2, flat), box(T, H, D, panel, -W / 2 - T / 2, H / 2 - 0.1, 0, flat)]) { const { width: w, depth: d } = b.geometry.parameters, uv = b.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * max(w, d) * 0.35, uv.getY(i) * H * 0.35); } // 按真实尺寸铺，墙上的图案才不会拉长
  box(W + 2 * T, 0.14, 0.26, frame, 0, H - 0.04, -D / 2 - T / 2, flat); box(0.26, 0.14, D + 2 * T, frame, -W / 2 - T / 2, H - 0.04, 0, flat);
  for (const [w, d, x, z] of [[W + 2 * T, T, 0, D / 2 + T / 2], [T, D + 2 * T, W / 2 + T / 2, 0]]) {
    const to = w > d ? pen : flat; box(w, 0.42, d, frame, x, 0.04, z, to); const s = box(Math.max(0.05, w - (w > d ? 0.2 : 0.11)), 0.85, Math.max(0.05, d - (d > w ? 0.2 : 0.11)), glass, x, 0.66, z, to); s.receiveShadow = false; s.renderOrder = 5;
    box(w, 0.07, d, frame, x, 1.1, z, to);
  }
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1]]) box(0.24, x > 0 && z > 0 ? 1.3 : H, 0.24, frame, x * (W / 2 + T / 2), (x > 0 && z > 0 ? 1.3 : H) / 2 - 0.12, z * (D / 2 + T / 2), x > 0 && z > 0 ? pen : flat);
  // 小三角旗的布（挂在哪儿见 looks.js）
  const colors = [0xd98a72, 0xf0cf9a, 0x9db08a, 0xf3e6d2], cloth = colors.map((c) => std({ color: c, side: DoubleSide, roughness: 1 }));

  // 光：白天从左后方窗户斜进来，带树影
  const hemi = new HemisphereLight(0xfff4e2, 0xb58a62, 1), sun = new DirectionalLight(0xffe2b8, 3), fill = new DirectionalLight(0xfff0dd, 0.5);
  sun.position.set(-7, 11, 6.5 + mid); sun.target.position.z = mid; sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1536 : 2560);
  const R = Math.hypot(W, D) / 2 + 0.8; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 34 + mid });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018; sun.shadow.radius = 3.2;
  fill.position.set(6, 5, 9); group.add(hemi, sun, sun.target, fill);
  const branch = new Group(), leafShape = new Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.34, 0.35, 0, 1); leafShape.quadraticCurveTo(-0.34, 0.35, 0, 0);
  // 叶影淡掉不是一下子没：叶子上的小孔越来越大（alphaTest）。一直大于 0，着色器只有一份
  const holes = canvas(32, 32, (g) => { for (let i = 0; i < 1024; i++) { const v = 20 + rnd() * 235; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i % 32, i >> 5, 1, 1); } }), leaf = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false, alphaMap: holes, alphaTest: 0.01 });
  for (let i = 0; i < 42; i++) { const l = new Mesh(new ShapeGeometry(leafShape), leaf); l.position.set((rnd() - 0.5) * 7, rnd() * 1.4, (rnd() - 0.5) * 3); l.rotation.set(rnd() * 3, rnd() * 3, rnd() * 6); l.scale.setScalar(0.55 + rnd() * 0.7); l.castShadow = true; branch.add(l); }
  branch.position.set(-6.4, 9.2, 0.2); group.add(branch);
  fuse(group);
  const curls = shavings.instanceMatrix.array.slice(), roofMat = dyed({}, materials().roof.map), drapeMat = dyed({ side: DoubleSide, roughness: 1 }, gingham('#fff4e2', '#d99a80'), [5, 5]);
  let house = null, made = null; const plain = () => (house ||= withWing(own ? own(scene, room, { plan: planOf(type), lite }) : createHouse(scene, room, lite), { room, plan: planOf(type), lite, look: SIDE[type] })), amber = new Color(1, 0.43, 0.16), rose = new Color(1, 0.62, 0.45);
  const room = {
    group, type, span: [W, D], floor, sun, fill, branch, table, patch, parlour, flat, shavings, frame, glass, cloth, roofMat, drapeMat, wire: std({ color: 0xb08a5a, roughness: 1 }), looks: null,
    // 刨花收一收：垫子（door）和毯子（bare）底下的，免得戳出来
    door: null, bare: null, air: 0, // air：这会儿风多大，见 ambient.js
    sweep() { const v = new Vector3(), a = shavings.instanceMatrix.array; a.set(curls); if (room.door || room.bare) for (let i = 0; i < shavings.count; i++) { shavings.getMatrixAt(i, m); v.setFromMatrixPosition(m); if (room.door?.(v.x, v.z) || room.bare?.(v.x, v.z)) shavings.setMatrixAt(i, m.makeScale(0, 0, 0)); } shavings.instanceMatrix.needsUpdate = true; room.litter?.remap(); },
    // 楼房（见 house.js）。只有一层的时候什么都不建
    get house() { return house; },
    floors(n, how) { if (!own && !house && n < 2) return 0; const secs = plain().build(n, how); dress(); return secs; },
    // 第 0 块的地面有多高：木屋是垫料，别的房子自己说
    get ground() { return house?.ground?.height || floorHeight; },
    // 摆在长桌上的哪儿；和邻居一起画的时候各画哪几样：desk 整张桌子，back 背后的屋子，reach 自己身边那片桌面伸多远（没有就不画），见 ui/row.js
    seat(x, z) { if (x === room.at?.x && z === room.at?.z) return; room.at = { x, z }; parlour.seat(x, z); },
    share({ desk = true, back = true, reach = 0, soft = 6 } = {}) { table.material.visible = desk; parlour.back(back); patch.visible = reach > 0; patch.reach.uReach.value.set(reach, soft); },
    around(b) { patch.reach.uBox.value.set(...b); },
    hush(k) { parlour.hush(k); }, // 关灯：背后那间屋子也暗下去
    ready() { return !!plain(); }, // 趁空先把木纹和背后的房间画好，开楼层那一下就不卡
    dispose() { room.looks.dispose(); house?.dispose(); if (own) for (const g of [flat, table]) g.traverse((o) => { o.geometry?.dispose(); if (o.material !== glass) { if (o.material?.map && !o.material.map.userData.shared) o.material.map.dispose(); o.material?.dispose?.(); } }); parlour.dispose(); room.litter.dispose(); for (const q of [holes, roofMat, drapeMat, room.wire]) q.dispose(); },
    setBedding(key, still) { room.litter.set(key, still); },
    // d 0 白天 1 夜里，由窝里慢慢变；sky 见 sky.js：云、雪、雨、斜阳；lamps(u)：排在第几的灯亮到几成
    update(t, dt, d, dirt, sky = CLEAR, lamps) {
      hemi.intensity = 0.8 - 0.33 * d; hemi.color.setRGB(1 - 0.35 * d, 0.95 - 0.3 * d, 0.87 - 0.02 * d); hemi.groundColor.setRGB(0.55 - 0.3 * d, 0.38 - 0.18 * d, 0.24 - 0.04 * d);
      sun.intensity = 2.45 - 1.6 * d; sun.color.setRGB(1 - 0.38 * d, 0.88 - 0.16 * d, 0.7 + 0.3 * d); fill.intensity = 0.3 - 0.2 * d;
      const g = sky.grey * (1 - d), e = sky.low, w = sky.gold * (1 - d) * (1 - e); sun.intensity *= 1 - 0.36 * g; sun.color.r *= 1 - 0.1 * g; sun.color.b *= 1 + 0.2 * g - 0.3 * w; sun.color.g *= 1 - 0.09 * w; hemi.intensity *= 1 + 0.1 * g; hemi.color.r *= 1 - 0.05 * g; hemi.color.b *= 1 + 0.05 * g; // 阴天影子淡、光冷一点；傍晚黄一点。鼠一直看得清
      if (e) { sun.intensity += 0.9 * e; sun.color.lerp(amber, 0.95 * e); hemi.intensity *= 1 - 0.45 * e; hemi.color.lerp(rose, 0.8 * e); } // 片子里的傍晚：太阳快挨着地平线了，光是橘的。平时那一点斜阳就让给它，不染两遍
      { const a = room.air; branch.rotation.z = (0.03 + 0.3 * a) * Math.sin(t * 0.6); branch.rotation.x = (0.05 + 0.4 * a) * Math.sin(t * 0.43); } { const k = (1 - MathUtils.smoothstep(d, 0.35, 0.6)) * (1 - MathUtils.smoothstep(sky.grey, 0.15, 0.5)); branch.visible = k > 0.01; leaf.alphaTest = 0.01 + 0.99 * (1 - k); }
      parlour.update(sky, d, sky.t || 0); house?.update(t, dt, d, sky, lamps); dress(); room.looks.update(t, dt, d, lamps ? lamps(0.3) : d);
      return d;
    },
  };
  // 别的房子：拆了重搭（parts 换了一批）就把整套样子再挂上去
  const dress = () => { if (!own || !house || made === house.parts) return; made = house.parts; room.looks.mount(house.mount()); };
  if (own && !planOf(type).bed) floor.visible = shavings.visible = false; // 铺垫料的几种房子（plan.bed）地就是这一层，剪成各自的样子
  room.litter = createLitter(room, home, lite);
  for (const q of [...cloth, drapeMat, room.wire]) airy(q); // 挂着的会随风动
  room.looks = createLooks({ scene, plan: planOf(type), room, home, lite, renderer, ground: floorHeight }); for (const [k, q] of [['wall', panel], ['frame', frame], ['roof', roofMat], ['drape', drapeMat]]) room.looks.own(k, q); room.looks.mount(null);
  return room;
}
