// 零食
import { Color, CylinderGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const TREATS = {
  seed: { name: '瓜子', color: 0x5a4a3c, s: [0.035, 0.09, 0.05], time: 5 },
  berry: { name: '蓝莓', color: 0x4d5a94, s: [0.075, 0.075, 0.075], time: 6 },
  corn: { name: '玉米粒', color: 0xf2bf4a, s: [0.06, 0.065, 0.05], time: 5 },
  yogurt: { name: '酸奶溶豆', color: 0xfff0e4, s: [0.075, 0.055, 0.075], time: 4 },
  pea: { name: '豌豆', color: 0x8dbb4c, s: [0.065, 0.065, 0.065], time: 4 },
  broccoli: { name: '西兰花', color: 0xffffff, s: [0.105, 0.105, 0.105], time: 7 },
};
const ball = new SphereGeometry(1, 14, 10), mats = {}; let tree;
// 一小朵西兰花：浅色的梗，上面几团深绿的花球
function floret() {
  const dye = (g, c) => { const k = new Color(c), n = g.attributes.position.count, a = []; for (let i = 0; i < n; i++) a.push(k.r, k.g, k.b); g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g; };
  const L = [dye(new CylinderGeometry(0.24, 0.32, 1, 9).translate(0, -0.45, 0), 0xb9cf85), dye(new SphereGeometry(0.5, 10, 8).translate(0, 0.42, 0), 0x4d7d33)];
  for (let i = 0; i < 6; i++) L.push(dye(new SphereGeometry(0.36, 9, 7).translate(0.5 * Math.cos(i * 1.047), 0.2 + 0.08 * (i % 2), 0.5 * Math.sin(i * 1.047)), i % 2 ? 0x578a39 : 0x44732e));
  return mergeGeometries(L);
}
export function treatMesh(kind, k = 1) {
  const t = TREATS[kind] || TREATS.seed;
  const m = new Mesh(kind === 'broccoli' ? (tree ||= floret()) : ball, (mats[kind] ||= new MeshStandardMaterial({ color: t.color, vertexColors: kind === 'broccoli', roughness: kind === 'berry' ? 0.45 : 0.6 })));
  m.scale.set(...t.s).multiplyScalar(k); m.castShadow = true; m.userData.shared = true;
  return m;
}
