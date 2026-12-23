// 零食
import { Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
export const TREATS = {
  seed: { name: '瓜子', color: 0x5a4a3c, s: [0.035, 0.09, 0.05], time: 5 },
  berry: { name: '蓝莓', color: 0x4d5a94, s: [0.075, 0.075, 0.075], time: 6 },
  corn: { name: '玉米粒', color: 0xf2bf4a, s: [0.06, 0.065, 0.05], time: 5 },
  yogurt: { name: '酸奶溶豆', color: 0xfff0e4, s: [0.075, 0.055, 0.075], time: 4 },
};
const EXTRA = { pea: { color: 0x8dbb4c, s: [0.065, 0.065, 0.065] } };
const ball = new SphereGeometry(1, 14, 10), mats = {};
export function treatMesh(kind, k = 1) {
  const t = TREATS[kind] || EXTRA[kind] || TREATS.seed;
  const m = new Mesh(ball, (mats[kind] ||= new MeshStandardMaterial({ color: t.color, roughness: kind === 'berry' ? 0.45 : 0.6 })));
  m.scale.set(...t.s).multiplyScalar(k); m.castShadow = true; m.userData.shared = true;
  return m;
}
