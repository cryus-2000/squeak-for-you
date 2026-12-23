// 围栏、垫料、桌面和光
import {
  AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh,
  MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3,
} from 'three';
import { fuse } from './furniture.js';
import { createHouse } from './house.js';
import { bedding, reseed, rnd, wood } from './textures.js';

export function floorHeight(x, z) { return 0.018 * Math.sin(x * 2.1 + z) * Math.cos(z * 2.7 - x * 0.6); }

export function createRoom(scene, home, lite) {
  reseed(home.key.length * 991 + 7);
  const [W, D] = home.size, group = new Group(), flat = new Group(); // flat：只有一层时才有的那几面矮墙
  scene.add(group); group.add(flat);
  const std = (o) => new MeshStandardMaterial({ roughness: 0.8, ...o });
  // 桌面
  const table = new Mesh(new PlaneGeometry(139.09, 116.67), std({ map: wood('#8f5f38', '#3f2110', [17, 15], 5), roughness: 0.62 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.5; table.receiveShadow = true; group.add(table);
  // 垫料
  const g = new PlaneGeometry(W, D, Math.round(W * 6), Math.round(D * 6)); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, floorHeight(x, z) - 0.03 + 0.012 * Math.sin(x * 11) * Math.sin(z * 13)); }
  g.computeVertexNormals();
  const floorMat = std({ map: bedding([W / 4.2, D / 4.2]), roughness: 1 });
  const floor = new Mesh(g, floorMat); floor.receiveShadow = true; group.add(floor);
  // 散落的刨花
  const n = lite ? 900 : 2600, curl = new BufferGeometry(), cp = [], ci = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * 2.6 - 1.3; for (const s of [-1, 1]) cp.push(Math.sin(a) * 0.055, 0.055 - Math.cos(a) * 0.05, s * (0.03 + 0.006 * Math.cos(a * 2))); if (i < 8) ci.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  curl.setAttribute('position', new Float32BufferAttribute(cp, 3)); curl.setIndex(ci); curl.computeVertexNormals();
  const shavings = new InstancedMesh(curl, std({ side: DoubleSide, roughness: 1 }), n), m = new Matrix4(), q = new Quaternion(), o = new Object3D();
  const tones = ['#f6e6c8', '#ecd3a4', '#fdf3df', '#e0c290'].map((c) => new Color(c));
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * (W - 0.1), z = (rnd() - 0.5) * (D - 0.1), s = 0.7 + rnd() * 1.0;
    o.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6.3, (rnd() - 0.5) * 0.7); o.position.set(x, floorHeight(x, z) - 0.03, z); o.scale.set(s, s * 0.6, s); o.updateMatrix();
    shavings.setMatrixAt(i, o.matrix); shavings.setColorAt(i, tones[i % 4]);
  }
  shavings.receiveShadow = true; group.add(shavings);
  // 木框 + 两面亚克力（朝镜头的两边矮而透明）
  const frame = std({ map: wood('#d9ae76', '#8d5a2c', [4, 1], 1) }), panel = std({ map: wood('#e2bd88', '#a06c3a', [2.5, 1], 3) });
  const glass = new MeshPhysicalMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false, side: DoubleSide });
  const box = (w, h, d, mat, x, y, z, to = group) => { const b = new Mesh(new BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = !mat.transparent; b.receiveShadow = true; to.add(b); return b; };
  const T = 0.16, H = home.solo ? 2.1 : 2.8;
  box(W + 2 * T, 0.42, D + 2 * T, frame, 0, -0.3, 0);
  box(W + 2 * T, H, T, panel, 0, H / 2 - 0.1, -D / 2 - T / 2, flat); box(T, H, D, panel, -W / 2 - T / 2, H / 2 - 0.1, 0, flat);
  box(W + 2 * T, 0.14, 0.26, frame, 0, H - 0.04, -D / 2 - T / 2, flat); box(0.26, 0.14, D + 2 * T, frame, -W / 2 - T / 2, H - 0.04, 0, flat);
  for (const [w, d, x, z] of [[W + 2 * T, T, 0, D / 2 + T / 2], [T, D + 2 * T, W / 2 + T / 2, 0]]) {
    const to = w > d ? group : flat; box(w, 0.42, d, frame, x, 0.04, z, to); const s = box(Math.max(0.05, w - (w > d ? 0.2 : 0.11)), 0.85, Math.max(0.05, d - (d > w ? 0.2 : 0.11)), glass, x, 0.66, z, to); s.receiveShadow = false; s.renderOrder = 5;
    box(w, 0.07, d, frame, x, 1.1, z, to);
  }
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1]]) box(0.24, x > 0 && z > 0 ? 1.3 : H, 0.24, frame, x * (W / 2 + T / 2), (x > 0 && z > 0 ? 1.3 : H) / 2 - 0.12, z * (D / 2 + T / 2), x > 0 && z > 0 ? group : flat);
  // 墙上的小三角旗
  const flags = new Shape(); flags.moveTo(-0.2, 0); flags.lineTo(0.2, 0); flags.lineTo(0, -0.42);
  const colors = [0xd98a72, 0xf0cf9a, 0x9db08a, 0xf3e6d2], count = Math.floor(W / 0.62), cloth = colors.map((c) => std({ color: c, side: DoubleSide, roughness: 1 }));
  for (let i = 0; i < count; i++) { const f = new Mesh(new ShapeGeometry(flags), cloth[i % 4]); const t = (i + 0.5) / count; f.position.set((t - 0.5) * (W - 0.4), H - 0.32 - 0.32 * Math.sin(((t * 3) % 1) * Math.PI), -D / 2 + 0.04); flat.add(f); }

  // 光：白天从左后方窗户斜进来，带树影
  const hemi = new HemisphereLight(0xfff4e2, 0xb58a62, 1), sun = new DirectionalLight(0xffe2b8, 3), fill = new DirectionalLight(0xfff0dd, 0.5);
  sun.position.set(-7, 11, 6.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1536 : 2560);
  const R = Math.hypot(W, D) / 2 + 0.8; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 34 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018; sun.shadow.radius = 3.2;
  fill.position.set(6, 5, 9); group.add(hemi, sun, sun.target, fill);
  const branch = new Group(), leafShape = new Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.34, 0.35, 0, 1); leafShape.quadraticCurveTo(-0.34, 0.35, 0, 0);
  const leaf = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false });
  for (let i = 0; i < 42; i++) { const l = new Mesh(new ShapeGeometry(leafShape), leaf); l.position.set((rnd() - 0.5) * 7, rnd() * 1.4, (rnd() - 0.5) * 3); l.rotation.set(rnd() * 3, rnd() * 3, rnd() * 6); l.scale.setScalar(0.55 + rnd() * 0.7); l.castShadow = true; branch.add(l); }
  branch.position.set(-6.4, 9.2, 0.2); group.add(branch);
  fuse(group);
  let dim = null, house = null; const tint = new Color(1, 1, 1);
  const room = {
    group, floor, sun, fill, branch, table, flat, shavings, frame, glass, cloth,
    // 楼房（见 house.js）。只有一层的时候什么都不建
    get house() { return house; },
    floors(n, how) { if (!house && n < 2) return 0; house ||= createHouse(scene, room, lite); return house.build(n, how); },
    ready() { return !!(house ||= createHouse(scene, room, lite)); }, // 趁空先把木纹和背后的房间画好，开楼层那一下就不卡
    dispose() { house?.dispose(); },
    // 换垫料：同一张贴图，换个底色
    setBedding(b) { tint.set(b.tint).convertLinearToSRGB(); const m = Math.max(tint.r, tint.g, tint.b); tint.multiplyScalar(1 / m).lerp(new Color(1, 1, 1), b.key === 'aspen' ? 1 : 0.25); shavings.material.color.copy(tint); },
    update(t, dt, night, dirt) {
      const goal = night ? 1 : 0; dim = dim === null ? goal : MathUtils.damp(dim, goal, 3, dt);
      const d = dim;
      hemi.intensity = 0.8 - 0.33 * d; hemi.color.setRGB(1 - 0.35 * d, 0.95 - 0.3 * d, 0.87 - 0.02 * d); hemi.groundColor.setRGB(0.55 - 0.3 * d, 0.38 - 0.18 * d, 0.24 - 0.04 * d);
      sun.intensity = 2.45 - 1.6 * d; sun.color.setRGB(1 - 0.38 * d, 0.88 - 0.16 * d, 0.7 + 0.3 * d); fill.intensity = 0.3 - 0.2 * d;
      branch.rotation.z = 0.03 * Math.sin(t * 0.6); branch.rotation.x = 0.05 * Math.sin(t * 0.43); branch.visible = d < 0.6;
      floorMat.color.setRGB((1 - 0.16 * dirt) * tint.r, (1 - 0.22 * dirt) * tint.g, (1 - 0.32 * dirt) * tint.b);
      house?.update(t, dt, d);
      return d;
    },
  };
  return room;
}
