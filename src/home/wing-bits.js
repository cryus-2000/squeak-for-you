// 小花房和小帐篷都用的：一串会跟着天色亮起来的小灯
import { Color, InstancedMesh, Matrix4 } from 'three';
import { tube } from './furniture.js';

const cold = new Color('#e4d6b8'), warm = new Color('#ffdf9e');
// at(t) 线在哪儿，n 几颗，geo 灯泡的形状，drop 灯泡挂低多少。返回 tick(天多黑)
export function strand(g, { at, n, geo, bulb, cord, drop = 0.08, bright = 1.7 }) {
  const steps = n * 4, wire = tube(g, Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), 0.012, cord, steps); wire.castShadow = false;
  const Q = new InstancedMesh(geo, bulb, n), m = new Matrix4(), c = new Color(), hot = new Color(); for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); Q.setMatrixAt(i, m.makeTranslation(x, y - drop, z)); Q.setColorAt(i, cold); } g.add(Q); let was = -1;
  return (d) => { const k = Math.round(d * 40); if (k === was) return; was = k; c.lerpColors(cold, hot.copy(warm).multiplyScalar(1 + bright * d), 0.35 + 0.65 * d); for (let i = 0; i < n; i++) Q.setColorAt(i, c); Q.instanceColor.needsUpdate = true; };
}
