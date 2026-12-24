// 房顶真的冒到屏幕哪儿：开始界面上字在窝上头，窝得让开字。五种房子、搭到哪一步高矮都不一样，所以看模型本身，不记死数
import { Vector3, Matrix4 } from 'three';
import { project } from './view.js';
const { abs, floor, max } = Math, V = new Vector3(), M = new Matrix4(), MOST = 500;

// 顶上的轮廓：从左到右每半格取最高的一点。一座房子搭好以后只用数一次
export function outline(root) {
  const best = new Map(); root.updateWorldMatrix(true, true);
  const put = () => { if (V.y < 1 || V.y > 18 || abs(V.x) > 10.5 || abs(V.z) > 7) return; const k = floor(V.x * 2), b = best.get(k); if (!b || V.y > b[1]) best.set(k, [V.x, V.y, V.z]); };
  (function walk(o) {
    if (!o.visible) return; const P = o.isMesh && o.geometry?.attributes.position;
    if (P) { const n = o.isInstancedMesh ? o.count : 1, step = max(1, floor((P.count * n) / MOST / (n > 1 ? 2 : 1))); for (let i = 0; i < P.count * n; i += step) { if (n > 1 || o.isInstancedMesh) { o.getMatrixAt(floor(i / P.count), M); V.fromBufferAttribute(P, i % P.count).applyMatrix4(M); } else V.fromBufferAttribute(P, i); put(V.applyMatrix4(o.matrixWorld)); } }
    for (const c of o.children) walk(c);
  })(root);
  return [...best.values()];
}

// 窝往下让多少才不顶着字。shots：镜头晃来晃去的几个样子；framing(shot, pad) 同 home.framing；words：[右边, 底边] 一块一块的字；返回新的 pad
export function clear(line, shots, framing, pad, words, fov, w, h) {
  const hits = (p) => shots.some((v) => { const c = framing(v, p); return line.some((q) => { const [x, y] = project(c, q, fov, w, h); return x > 0 && words.some(([right, foot]) => x < right && y < foot); }); });
  const p = { ...pad }; for (let i = 0; i < 40 && p.t < h * 0.62 && hits(p); i++) p.t += h * 0.012; return p;
}
