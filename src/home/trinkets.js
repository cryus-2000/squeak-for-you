// 鼠鼠会叼来的小东西：都只有指甲盖大
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
const mat = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.7, ...o });
export function trinket(key) {
  const g = new Group(), add = (geo, m, x = 0, y = 0, z = 0, r = [0, 0, 0], s) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(...r); if (s) o.scale.set(...s); o.castShadow = true; g.add(o); return o; };
  const ball = (r) => new SphereGeometry(r, 16, 12), curve = (pts, r, m) => add(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 24, r, 7), m);
  const make = {
    button() { const m = mat(0xc9705a, { roughness: 0.4 }); add(new CylinderGeometry(0.062, 0.062, 0.016, 24), m); add(new TorusGeometry(0.055, 0.01, 8, 24), m, 0, 0.008, 0, [Math.PI / 2, 0, 0]); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(new CylinderGeometry(0.008, 0.008, 0.02, 8), mat(0x5a2c22), x * 0.018, 0.001, z * 0.018); },
    yarn() { curve([[-0.1, 0, 0.02], [-0.04, 0.02, -0.04], [0.02, 0.01, 0.03], [0.05, 0.035, -0.02], [0, 0.03, -0.03], [0.11, 0, 0.03]], 0.013, mat(0xc6a583, { roughness: 1 })); },
    shell() { add(ball(0.05), mat(0x4e4236, { side: DoubleSide }), 0, 0, 0, [0, 0, 0], [0.55, 0.28, 1.25]); },
    seashell() { for (let i = -3; i < 4; i++) add(ball(0.04), mat(0xf6d3c6, { roughness: 0.35 }), i * 0.014, 0, 0.012 - 0.003 * i * i, [0, i * 0.2, 0], [0.3, 0.25, 1.15]); },
    bell() { const m = mat(0xe0ad48, { metalness: 0.75, roughness: 0.3 }); add(ball(0.052), m); add(new TorusGeometry(0.053, 0.005, 6, 24), m, 0, 0, 0, [Math.PI / 2, 0, 0]); add(new TorusGeometry(0.016, 0.005, 6, 14), m, 0, 0.062, 0); },
    cap() { const m = mat(0x4b78a8, { roughness: 0.35 }); add(new CylinderGeometry(0.026, 0.03, 0.17, 18), m, 0, 0, 0, [0, 0, Math.PI / 2]); add(new BoxGeometry(0.11, 0.008, 0.016), m, 0.02, 0.034, 0); },
    puzzle() { const m = mat(0x9ec7de); add(new BoxGeometry(0.095, 0.014, 0.095), m); add(new CylinderGeometry(0.02, 0.02, 0.014, 14), m, 0.055, 0, 0); add(new CylinderGeometry(0.02, 0.02, 0.014, 14), m, 0, 0, -0.055); },
    cone() { add(ball(0.06), mat(0x8a5a34), 0, 0, 0, [0, 0, 0], [0.7, 0.18, 1.1]); add(ball(0.02), mat(0xb88654), 0, 0.006, 0.05); },
    tissue() { for (let i = 0; i < 6; i++) add(ball(0.045), mat(0xfbf7ee, { roughness: 1 }), 0.02 * Math.sin(i * 2), 0.016 * Math.cos(i * 1.7), 0.02 * Math.cos(i * 2.6), [i, i * 2, 0], [1, 0.7, 0.85]); },
    petal() { add(ball(0.065), mat(0xcf8d93, { side: DoubleSide }), 0, 0, 0, [0.1, 0, 0.1], [0.65, 0.06, 1]); },
    peapod() { add(ball(0.05), mat(0x86ac4e), 0, 0, 0, [0, 0, 0], [0.42, 0.3, 1.9]); add(ball(0.022), mat(0x9cc760), 0, 0.012, 0.03); },
    pebble() { add(ball(0.052), mat(0x93a092, { roughness: 0.45 }), 0, 0, 0, [0, 0.4, 0], [1.15, 0.7, 0.9]); },
    coin() { const m = mat(0xc4c8ca, { metalness: 0.85, roughness: 0.32 }); add(new CylinderGeometry(0.066, 0.066, 0.012, 30), m); add(new TorusGeometry(0.06, 0.005, 6, 30), m, 0, 0.007, 0, [Math.PI / 2, 0, 0]); },
    grain() { curve([[-0.09, 0, 0], [0, 0.01, 0.01], [0.09, 0, 0]], 0.007, mat(0xb9a25a)); for (const x of [0.03, 0.07]) add(ball(0.018), mat(0xe2bd62), x, 0.014, 0); },
    ribbon() { curve([[-0.1, 0, 0], [-0.03, 0.02, 0.03], [0.03, 0.0, -0.02], [0.07, 0.045, 0.02], [0.1, 0.01, 0.045], [0.06, 0.015, 0]], 0.012, mat(0xd9808a, { roughness: 0.35 })); },
    clip() { const m = mat(0xd9b27a); add(new BoxGeometry(0.15, 0.016, 0.028), m, 0, 0.012, 0, [0, 0, 0.08]); add(new BoxGeometry(0.15, 0.016, 0.028), m, 0, -0.012, 0, [0, 0, -0.08]); add(new TorusGeometry(0.016, 0.005, 6, 12), mat(0xbfc4c6, { metalness: 0.8, roughness: 0.3 }), 0.015, 0, 0); },
    fluff() { for (let i = 0; i < 7; i++) add(ball(0.035), mat(0xe9dfcf, { roughness: 1, transparent: true, opacity: 0.85 }), 0.03 * Math.sin(i * 2.1), 0.015 * Math.cos(i), 0.03 * Math.cos(i * 1.4)); },
    corn() { add(ball(0.05), mat(0xe7b23e, { roughness: 0.4 }), 0, 0, 0, [0, 0, 0], [0.9, 0.62, 1]); add(ball(0.022), mat(0xf6ead0), 0, 0, -0.04); },
  };
  (make[key] || make.button)(); return g;
}
