// 特写里的瓜子罐：揉出来的瓜子真的掉进去，花掉就浅下去。罐子站在垫子上，不跟着鼠鼠转
import { CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Color } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blob } from './crumbs.js';

const { damp, clamp } = MathUtils;
const MOST = 104, R = 0.225, PER = 8; // 罐里最多画多少颗；瓜子能躺到离中心多远；一层几颗
const LAYER = 0.052;
// 前二十四颗一颗是一颗，后面越满涨得越慢，罐子永远不会溢出来
export const shown = (n) => Math.min(MOST - 2, n <= 24 ? Math.max(0, n) : 24 + Math.round((MOST - 26) * (1 - Math.exp(-(n - 24) / 110))));

const paint = (g, f) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new Color();
  for (let i = 0; i < p.count; i++) { q.set(f(p.getX(i), p.getY(i), p.getZ(i))); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new Float32BufferAttribute(c, 3)); return g;
};
// 一头尖一头圆，中间一道浅条纹
export function seedShape(w = 18, h = 10) {
  const g = new SphereGeometry(1, w, h); g.rotateX(Math.PI / 2);
  paint(g, (x, y) => { const a = Math.abs(Math.atan2(x, Math.abs(y))); return a < 0.2 ? 0xffe9b8 : a > 1.38 ? 0xc89255 : 0x8a4f25; });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 - 0.42 * Math.max(0, z) ** 1.6; p.setXYZ(i, p.getX(i) * 0.052 * k, p.getY(i) * 0.032 * k, z * 0.1); }
  g.computeVertexNormals(); return g;
}

export function createJar(scene) {
  const root = new Group(), dummy = new Object3D();
  const seeds = new InstancedMesh(seedShape(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), MOST);
  seeds.frustumCulled = false;
  // 木底、罐口的麻绳和木圈合成一件
  const at = (g, y) => g.translate(0, y, 0), flat = (g, c) => paint(g.index ? g.toNonIndexed() : g, () => c);
  const parts = [flat(at(new CylinderGeometry(0.335, 0.35, 0.05, 40), 0.025), 0xc98f58), flat(at(new TorusGeometry(0.268, 0.022, 8, 48).rotateX(Math.PI / 2), 0.735), 0xd9a469)];
  for (let i = 0; i < 3; i++) parts.push(flat(at(new TorusGeometry(0.262, 0.0135, 6, 44).rotateX(Math.PI / 2), 0.655 - i * 0.025), 0xcdb183));
  const wood = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }));
  const side = [[0, 0.055], [0.27, 0.055], [0.305, 0.075], [0.318, 0.12], [0.318, 0.5], [0.3, 0.57], [0.26, 0.615], [0.25, 0.64], [0.25, 0.7], [0.268, 0.735]];
  const glass = new Mesh(new LatheGeometry(side.map((q) => new Vector2(...q)), 48), new MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false }));
  glass.renderOrder = 3;
  // 玻璃光靠透明看不清：边上厚、中间薄，左边一道窗户的亮
  glass.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.4);
      float pane=smoothstep(.055,.0,abs(normal.x+.52))*smoothstep(.75,.2,abs(normal.y));
      diffuseColor.a=.1+.62*rim+.5*pane; outgoingLight=mix(outgoingLight*vec3(.98,.95,.88),outgoingLight*vec3(.66,.6,.5),clamp(rim*1.5-pane,0.,1.));
      #include <opaque_fragment>`);
  };
  const shade = new Mesh(new PlaneGeometry(1.15, 1.0), new MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, opacity: 0.75 }));
  shade.rotation.x = -Math.PI / 2; shade.position.set(0.05, 0.012, 0.0); shade.renderOrder = -41;
  root.add(shade, seeds, wood, glass); scene.add(root);

  // 每颗躺在哪儿：一层层铺，稍微乱一点。固定的，涨和退都从最上面那颗算
  const rest = Array.from({ length: MOST }, (_, k) => {
    const h = (n) => { const v = Math.sin((k + 1) * n) * 43758.5453; return v - Math.floor(v); };
    const layer = Math.floor(k / PER), i = k % PER, a = i * ((Math.PI * 2) / (PER - 1)) + layer * 1.13 + h(12.9) * 0.5, r = i === PER - 1 ? R * 0.18 : R * (0.74 + 0.26 * h(78.2));
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0.1 + layer * LAYER * 0.78 + h(37.7) * 0.022, a: a + 1.2 + h(9.1) * 0.9, p: (h(5.3) - 0.5) * 0.9, s: 0.86 + 0.2 * h(3.3) };
  });
  const size = new Float32Array(MOST), falls = [];
  let want = 0, dirty = true, spot = null, now = { x: 0, z: 0, k: 1 }, aside = 0, hidden = false;

  // half 画面半宽，near 镜头凑近了多少（小个子凑得近），罐子在屏幕上的位置和大小就不变
  function layout(half, near) {
    // 横的画面放在左前方；竖的画面鼠鼠下面空着，放到跟前去
    const wide = half > 2.6, z = wide ? 1.75 : 3.4, w = (half * (10.7 - z * 0.98)) / 10.7;
    const first = !spot; spot = { x: -Math.min(2.55, w - (wide ? 0.62 : 0.48)) * near, z: z * near, k: (wide ? 1 : 0.86) * near, wide }; if (first) now = { ...spot };
  }
  function set(n, quiet) { // quiet：刚进门，不用一颗颗长出来
    want = shown(n); if (quiet) { falls.length = 0; size.fill(0); size.fill(1, 0, want); } else for (let i = falls.length; i--;) if (falls[i].at >= want) { size[falls[i].k] = 0; falls.splice(i, 1); } /* 正掉着就花掉了 */ dirty = true;
  }
  // 掉一颗进去，原来躺着的都不动。快满的时候看得见的颗数不一定涨：照样掉一颗，落到最上面那颗的位子上就算混进去了
  function drop(n) {
    const k = shown(n), more = k > want; want = k; dirty = true; if (!k) return;
    if (more) { size[k - 1] = 0; falls.push({ k: k - 1, at: k - 1, t: 0, spin: 5 + falls.length }); return; }
    for (const g of [MOST - 1, MOST - 2]) if (!falls.some((f) => f.k === g)) { falls.push({ k: g, at: k - 1, t: 0, spin: 5 + falls.length }); return; } // 罐里最多躺 MOST - 2 颗，末尾两个空位给半路上的用
  }
  function tick(dt, away) {
    aside = damp(aside, away ? 1 : 0, 7, dt); for (const q of ['x', 'z', 'k']) now[q] = damp(now[q], spot[q], 5.5, dt); root.scale.setScalar(now.k); root.position.set(now.x - aside * 2.2, 0, now.z); root.visible = !hidden && aside < 0.96;
    if (!dirty && !falls.length) return;
    dirty = false;
    const top = 0.1 + Math.floor(want / PER) * LAYER * 0.78;
    for (let i = falls.length; i--;) { falls[i].t += dt; if (falls[i].t > 0.62) { const { k, at } = falls[i]; size[k] = k === at ? 1 : 0; dirty = true; falls.splice(i, 1); } }
    for (let k = 0; k < MOST; k++) {
      const f = falls.find((o) => o.k === k), q = rest[f ? f.at : k], to = k < want ? 1 : 0;
      if (!f) { if (Math.abs(size[k] - to) > 0.01) { size[k] = damp(size[k], to, 9, dt); dirty = true; } else size[k] = to; }
      dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(q.p, q.a, q.p * 0.6); dummy.scale.setScalar(q.s * size[k]);
      if (f) {
        // 从罐口上面落下来，碰到面弹一小下
        const u = f.t, land = 0.4, y0 = 1.02, from = Math.max(q.y, top);
        const y = u < land ? y0 - (y0 - from) * (u / land) ** 2 : from + 0.07 * Math.sin((Math.PI * (u - land)) / 0.22) * (from < 0.55 ? 1 : 0.5), w = clamp(u / land, 0, 1);
        dummy.position.set(q.x * w, y, q.z * w); dummy.rotation.set(q.p + (1 - w) * f.spin, q.a, (1 - w) * 2); dummy.scale.setScalar(clamp(u / 0.09, 0, 1));
      }
      dummy.updateMatrix(); seeds.setMatrixAt(k, dummy.matrix);
    }
    seeds.instanceMatrix.needsUpdate = true;
  }
  return { root, hide(on) { hidden = on; root.visible = !on; }, layout, set, drop, tick, get wide() { return spot.wide; }, get count() { return want; } };
}
