// 几种房子共用的：有边的桌子和背后那间屋子（屋子是 parlour.js 的，跟着天色变），把一层的零件焊成一块
import { ExtrudeGeometry, Group, Mesh, Shape } from 'three';
import { fuse } from './furniture.js';

const { PI } = Math, L = -54, R = 170, B = 23, F = -190, q = 4;
// 拆掉里面的小组，全并到这一层名下，少画几十次
export const weld = (g) => { const all = []; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isMesh && o.parent !== g) all.push(o); }); for (const o of all) g.attach(o); for (const o of [...g.children]) if (o.isGroup) g.remove(o); return fuse(g); };

// 桌子有边，后面才是房间。木纹和平时那张桌面对得上。料和屋子都是 room 的，由它收
export function setting(room) { const g = new Group(); g.add(tableTop(room.table.material), room.parlour.edge(room.table.material, L + q, R, -B), room.parlour.wall); return g; }
function tableTop(material) {
  const s = new Shape(); s.moveTo(L, F); s.lineTo(R, F); s.lineTo(R, B - q); s.absarc(R - q, B - q, q, 0, PI / 2); s.lineTo(L + q, B); s.absarc(L + q, B - q, q, PI / 2, PI); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: 1.1, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 4, curveSegments: 10 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 139.09 + 0.5, p.getY(i) / 116.67 + 0.5 + p.getZ(i) * 0.008);
  g.rotateX(-PI / 2); g.translate(0, -1.9, 0); const t = new Mesh(g, material); t.receiveShadow = true; return t;
}
// 小灯泡只有一个颜色，凑近了像贴的圆片：朝下的那边压暗一点，看着才是圆的。userData.day：白天 1、夜里 0，夜里亮着就几乎不压
export function pearly(m) {
  const u = { value: 1 }; m.onBeforeCompile = (s) => {
    s.uniforms.uDay = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRound;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRound = normalize(normalMatrix * normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRound; uniform float uDay;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 q = normalize(vRound); float k = clamp(0.5 + 0.42 * q.y - 0.2 * q.x + 0.14 * q.z, 0., 1.); diffuseColor.rgb *= mix(1., mix(0.5, 1.3, k), 0.25 + 0.75 * uDay); }');
  };
  m.customProgramCacheKey = () => 'pearly'; m.userData.day = u; return m;
}
