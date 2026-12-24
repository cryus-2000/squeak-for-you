import { MeshDepthMaterial, RGBADepthPacking } from 'three';
import { forge } from './thrift.js';

const { atan2, sin, cos, min, max, random, floor } = Math;
export const pick = (a) => a[floor(random() * a.length)];
// 着色器在后面编，编好了才算完。three 自带的 compileAsync 是挨个材质问的：等到一半谁换了样子、谁家收走了，那种材质就没了，
// 它去问一个不存在的着色器，报一句 isReady of undefined，而且从此不会有回音。这里只问着色器本身，收走了的就不等
export function brew(renderer, scene, camera, target) {
  forge(renderer, scene, camera, target); const since = performance.now();
  return new Promise((done) => { const look = () => (performance.now() - since > 15000 || (renderer.info.programs || []).every((p) => p.isReady()) ? done() : setTimeout(look, 10)); look(); });
}
export const wrap = (a) => atan2(sin(a), cos(a));
export const ease = (t) => t * t * (3 - 2 * t);
export const range = (a, b) => a + random() * (b - a);
export const clamp = (x, a, b) => max(a, min(b, x));
// 成批画的小东西投影子，单用一份材质。和别的家具混用一份的话，three 每帧都要来回重新认一遍着色器
// plain：没有逐个上色的那些，着色器又是另一份
const depth = [];
export const batch = (m, plain = 0) => { m.customDepthMaterial = depth[plain] ||= new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); return m; };
