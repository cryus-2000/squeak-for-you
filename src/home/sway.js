// 挂着的东西跟着风动：小旗、灯串、窗帘、吊灯。位移在顶点着色器里算，每帧只改一个数，不多画一次。
// 几何体上带 sway 属性的才动；同一种材质用在别处、没有这个属性的，读到的是 0，纹丝不动。
import { BufferAttribute, InstancedBufferAttribute, Matrix4, Vector3, Vector4 } from 'three';

// x 风的相位，y 风有多大（弧度），z 吊灯被碰了以后荡多少，w 碰的是第几盏（-1 都算）。同一时刻只有一个窝在台上，大家共用
export const AIR = { value: new Vector4(0, 0, 0, -1) };
const { min, max } = Math, done = new WeakSet(), FREE = 100;
const HEAD = `attribute vec3 sway; uniform vec4 uAir;
vec3 breeze() {
  float own = step(${FREE - 1}., sway.y), ph = sway.y - ${FREE}. * own, slow = sin(uAir.x * 1.1 - ph * .55), quick = sin(uAir.x * 2.7 - ph * 1.6);
  float push = uAir.y * (.6 + .3 * slow + .16 * quick), hit = uAir.w < 0. || abs(uAir.w * 10. - ph) < .5 ? uAir.z : 0.;
  float side = uAir.y * (.62 * sin(uAir.x * 1.35 - ph * .75) + .22 * quick); // 顺着绳子左右摆的那一份，从正面看得见
  return vec3(sway.x, 0., sway.z) * mix(push, uAir.y * .3 * slow + hit, own) + vec3(sway.z, 0., -sway.x) * side * (1. - own);
}
`;
// 让这种材质会动。染色那段（looks.js）也改着色器，接在它后面
export function airy(m) {
  if (done.has(m)) return m; done.add(m); const was = m.onBeforeCompile, id = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uAir = AIR; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += breeze();'); };
  m.customProgramCacheKey = () => id + 'air'; return m;
}
// f(x, y, z) → [往哪边吹开 x, 相位, z]，长度是垂下来多少。相位加 100 的是自由吊着的，两边都荡
export function hang(mesh, f) {
  const p = mesh.geometry.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  mesh.geometry.setAttribute('sway', new BufferAttribute(a, 3)); return mesh;
}
export function hangEach(mesh, f) {
  const a = new Float32Array(mesh.count * 3), m = new Matrix4(), v = new Vector3(); for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); v.setFromMatrixPosition(m); a.set(f(v.x, v.y, v.z), i * 3); }
  mesh.geometry.setAttribute('sway', new InstancedBufferAttribute(a, 3)); return mesh;
}
// 吊灯：第 i 盏，从 top 那一点垂下来，整个一起荡
export const lampSway = (i, top) => (x, y) => { const d = max(0, top - y); return [d, FREE + i * 10, d * 0.5]; };
// 沿墙拉的一串：离最高点越远荡得越开，钉住的两头几乎不动。贴着墙，所以只往外掀
export function hangString(obj, k = 1) {
  obj.traverse((o) => {
    if (!o.isMesh || !done.has(o.material)) return;
    if (o.isInstancedMesh) { let top = -1e9; const m = new Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); top = max(top, m.elements[13]); } return void hangEach(o, (x, y, z) => [0, x + z, k * min(0.7, top - y + 0.07)]); }
    o.geometry.computeBoundingBox(); const { min: a, max: b } = o.geometry.boundingBox, side = b.x - a.x < b.z - a.z;
    hang(o, (x, y, z) => { const d = k * min(0.7, max(0, b.y - y - 0.03)); return side ? [d, x + z, 0] : [0, x + z, d]; });
  });
}
// 窗帘：中间束着，下半截最活。u 从边上到中间 0..1，t 从下到上 0..1，H 多高，ry 这扇窗朝哪边
export const drapeSway = (H, ry, ph) => (u, t) => { const d = H * (0.16 * (1 - t) + 0.9 * max(0, 0.42 - t)) * (0.35 + 0.65 * u); return [Math.sin(ry) * d, ph + u * 1.4 - t, Math.cos(ry) * d]; };
