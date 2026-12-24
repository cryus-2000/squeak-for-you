// 垫子上的渣：瓜子壳、苹果渣、蓝莓皮、酸奶点子。吃一口掉一点，留着，抖一抖垫子才干净。
// 坐标是鼠鼠自己的（乘过个头），所以跟着垫子一起转
import { CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MathUtils, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lipTop } from './bedding.js';

const { clamp, smoothstep: ss } = MathUtils;
export const MOST = 36;
const FACE = 0.525; // 脸朝的方向
// s 瓜子壳 a 苹果 b 蓝莓 c 酸奶 o 吃剩的一颗蓝莓
const LOOK = {
  a: [[0xf6e3b0, 1], [0xc9503c, 0.8], [0xf3dca4, 0.75]], b: [[0x4a3f73, 0.75], [0x8a5f86, 0.62]], c: [[0xfffaf0, 0.8], [0xfffaf0, 0.55]], o: [[0x5666a6, 1]],
};
let shared = null;
export function blob() {
  if (shared) return shared;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  r.addColorStop(0, 'rgba(82,50,38,.8)'); r.addColorStop(0.5, 'rgba(82,50,38,.42)'); r.addColorStop(1, 'rgba(82,50,38,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (shared = new CanvasTexture(c));
}
// 半个葵花籽壳：外面黑白条（罐子里攒的瓜子是焦糖色，别弄混），里面是白的，口朝上
function huskShape() {
  const make = (k, inside) => {
    const g = new SphereGeometry(1, 28, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), q = new Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = 1 - 0.42 * Math.max(0, z) ** 1.6;
      q.set(inside ? 0xf3e4c8 : Math.floor(Math.abs(Math.atan2(x, -y)) / 0.3) % 2 ? 0x4b423b : 0xf0e6d2); c.set([q.r, q.g, q.b], i * 3);
      p.setXYZ(i, x * 0.056 * t * k, y * 0.034 * t * k + 0.034, z * 0.105 * k);
    }
    g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  };
  return mergeGeometries([make(1, false), make(0.86, true)]);
}

export function createCrumbs(scene) {
  const root = new Group(), dummy = new Object3D(), tint = new Color();
  const husks = new InstancedMesh(huskShape(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide }), MOST);
  const bit = new SphereGeometry(0.042, 14, 10), p = bit.attributes.position, hue = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.05 * Math.sin(p.getX(i) * 90 + p.getZ(i) * 71) ; hue.fill(p.getY(i) > 0.038 ? 0.45 : 1, i * 3, i * 3 + 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } // 顶上一小圈深的，是蓝莓的脐
  bit.setAttribute('color', new Float32BufferAttribute(hue, 3));
  bit.computeVertexNormals();
  const bits = new InstancedMesh(bit, new MeshStandardMaterial({ roughness: 0.55, vertexColors: true }), MOST);
  const shades = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, opacity: 0.6 }), MOST);
  shades.renderOrder = -39;
  for (let i = 0; i < MOST; i++) bits.setColorAt(i, tint.set(0xffffff));
  for (const m of [husks, bits, shades]) { m.frustumCulled = false; root.add(m); }
  scene.add(root);

  let list = [], serial = 0, dirty = true, nest = false, inner = 1.95, wave = -9, plate = null;
  const rnd = (n, k) => { const v = Math.sin((n + 1) * k) * 43758.5453; return v - Math.floor(v); };
  // 落在脸前面一圈。小个子离得近，换了大个子来，近处的往外让
  function place(q) {
    let r = Math.max(q.r, inner + 0.08 + 0.5 * q.j), a = q.a; r = Math.max(inner, Math.min(r, 2.12 / Math.max(0.2, Math.cos(a - 0.805)))); // 太靠前会被底下的按钮挡住
    if (plate) { // 小碟子放下来，底下的先拨到两边
      const x = Math.sin(a) * r - plate.x, z = Math.cos(a) * r - plate.z, d = Math.hypot(x, z) || 0.01;
      if (d < plate.r) { const X = plate.x + ((x / d) || 1) * plate.r, Z = plate.z + (z / d) * plate.r; r = Math.hypot(X, Z); a = Math.atan2(X, Z); }
    }
    q.tr = r; q.ta = a;
  }
  function add(kind, from) { // 满了：最早的那粒让出位置，后来的正好落在那儿，别的都不动，下回打开也还是这样
    const full = list.length >= MOST, slot = serial++ % MOST, n = full ? list[slot].n : list.length, q = { kind, n, j: rnd(n, 12.9), a: FACE + (rnd(n, 78.2) - 0.5) * 1.9, r: 0, h: rnd(n, 37.7), spin: rnd(n, 5.3) * 6.28, look: LOOK[kind]?.[n % LOOK[kind].length], t: from ? 0 : 9, from, out: -1 };
    place(q); q.cr = q.tr; q.ca = q.ta; if (full) list[slot] = q; else list.push(q); dirty = true;
  }
  return {
    root, add,
    load(text) { list = []; serial = 0; wave = -9; for (const k of text) add(k); },
    get text() { return list.filter((q) => q.out < 0).map((q) => q.kind).join(''); },
    get count() { return wave > -9 ? 0 : list.length; },
    // 换了一只，或者铺了窝垫
    fit(reach, hasNest) { inner = reach; nest = hasNest; for (const q of list) place(q); dirty = true; },
    plate(v) { if (!!v === !!plate) return; plate = v; for (const q of list) place(q); dirty = true; },
    // 一道浪从中间往外走，走到哪儿哪儿的渣就蹦起来滚下去
    shake() { if (!list.length || wave > -9) return false; wave = 0; return true; },
    get wave() { return wave; },
    // 屏幕上离这一点最近的渣有多远
    each(fn) { for (const q of list) fn(Math.sin(q.ca) * q.cr, 0.03, Math.cos(q.ca) * q.cr); },
    tick(dt, angle) {
      root.rotation.y = angle;
      if (wave > -9) { wave += dt * 4.6; for (const q of list) if (q.out < 0 && wave > q.cr) q.out = 0; dirty = true; if (wave > 8) { wave = -9; list = list.filter((q) => q.out < 0); } }
      if (!dirty) return;
      dirty = false; let a = 0, b = 0, c = 0;
      for (const q of list) {
        if (q.t < 1) { q.t += dt; dirty = true; }
        const k = 1 - Math.exp(-dt * 9); if (Math.abs(q.cr - q.tr) + Math.abs(q.ca - q.ta) > 0.002) { q.cr += (q.tr - q.cr) * k; q.ca += (q.ta - q.ca) * k; dirty = true; }
        let r = q.cr, y = 0, s = 1, roll = 0, x = Math.sin(q.ca) * r, z = Math.cos(q.ca) * r;
        if (q.out >= 0) { q.out += dt; const u = q.out, far = 1.5 * Math.min(1, u / 0.75) * (0.7 + 0.5 * q.h); r += far; x = Math.sin(q.ca) * r; z = Math.cos(q.ca) * r; y = Math.abs(Math.sin(u * 8.2)) * 0.34 * Math.exp(-u * 1.9) * (0.7 + 0.6 * q.h); roll = u * 11; s = 1 - ss(u, 0.48, 0.8); if (s <= 0) continue; }
        const ground = 0.016 + (nest ? lipTop(x, z) : 0);
        if (q.t < 1 && q.from) {
          // 从嘴边掉下来，落地轻轻弹一下
          const u = clamp(q.t / 0.34, 0, 1), v = q.t > 0.34 ? (q.t - 0.34) / 0.2 : 0;
          x = q.from.x + (x - q.from.x) * u; z = q.from.z + (z - q.from.z) * u; y += u < 1 ? (q.from.y - ground) * (1 - u * u) : v < 1 ? 0.045 * Math.sin(Math.PI * v) : 0; roll = (1 - u) * 5;
        }
        dummy.position.set(x, ground + y, z);
        if (q.kind === 's') {
          // 有的口朝上，有的扣着
          const over = q.h > 0.62; dummy.rotation.set(roll + (over ? Math.PI : 0) + (q.j - 0.5) * 0.3, q.spin, (q.h - 0.5) * 0.4, 'YXZ'); if (over) dummy.position.y += 0.036;
          dummy.scale.setScalar(s * (0.92 + 0.2 * q.j)); dummy.updateMatrix(); husks.setMatrixAt(a++, dummy.matrix);
        } else {
          const drip = q.kind === 'c', whole = q.kind === 'o', big = (whole ? 2.1 : 0.8 + 0.6 * q.j) * q.look[1] * s;
          dummy.rotation.set(roll + (whole ? 0.75 : 0), whole ? 0.6 : q.spin, roll * 0.4, 'YXZ'); dummy.scale.set(big * (drip ? 1.3 : 1), big * (drip ? 0.32 : whole ? 0.92 : 0.7), big); dummy.position.y += drip ? 0 : 0.026 * big;
          dummy.updateMatrix(); bits.setMatrixAt(b, dummy.matrix); bits.setColorAt(b++, tint.set(q.look[0]));
        }
        const w = (q.kind === 's' ? 0.27 : q.kind === 'o' ? 0.34 : 0.17) * s * (1 - clamp(y * 3, 0, 0.8));
        dummy.position.set(x + 0.012, ground - 0.004, z); dummy.rotation.set(0, q.spin, 0); dummy.scale.set(w * 0.8, 1, w); dummy.updateMatrix(); shades.setMatrixAt(c++, dummy.matrix);
      }
      husks.count = a; bits.count = b; shades.count = c;
      for (const m of [husks, bits, shades]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } bits.instanceColor.needsUpdate = true;
    },
  };
}
