// 树屋的模型：树干（真的掏空）、几块圆木板、绕着树上去的坡道、吊桥、鸟窝、树冠和灯。尺寸全从 plan 和 plans/tree.js 拿，这里不另写。
// 树干和树冠一直都在，板子一座座添，所以长大的时候不用拆屋顶。接口见 PLAN.md 第 3 节
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Fog, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, Shape, SphereGeometry, Vector3,
} from 'three';
import { add, box, cyl, materials, tube } from './furniture.js';
import { boxOf, near } from './plan.js';
import { CUSHION, DEN, DOORS, MAT, NEST, PORTS, POSTS, ROOM, ROOTS, TRUNK, WINDOW, deck as DECK, trunkR } from './plans/tree.js';
import { floorHeight } from './room.js';
import { pearly, setting } from './stage.js';
import { canvas, gingham, plush, reseed, rnd, wood } from './textures.js';

const { hypot, sin, cos, atan2, PI, max, min, abs, round, ceil, exp, sqrt } = Math, TAU = PI * 2;
const { clamp, lerp } = MathUtils, wrap = (a) => atan2(sin(a), cos(a)), V = (p) => new Vector3(...p);

// 树皮：一道道竖着的沟，颜色暖一点，像木头雕出来又上过蜡
const barkMap = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#93694a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { const x = rnd() * w, y = rnd() * h, l = 60 + rnd() * 190, t = 2 + rnd() * 8; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.globalAlpha = 0.1 + rnd() * 0.12; g.strokeStyle = ['#5e3c26', '#74492d', '#b3855c', '#bf9468', '#68442b'][i % 5]; g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + ox, y + oy); g.bezierCurveTo(x + ox + 12 * sin(i), y + oy + l * 0.3, x + ox - 12 * sin(i * 2), y + oy + l * 0.7, x + ox + 6 * sin(i * 3), y + oy + l); g.stroke(); } }
  g.globalAlpha = 1;
});

// —— 树干 ——  a 从 +x 往 +z 量。沟、鼓包和树根都在这一个半径里
const girth = (a, y) => { let r = trunkR(y) + 0.05 * sin(a * 7 + 1.4 * sin(y * 0.55)) + 0.028 * sin(a * 16 + y * 0.8) + 0.05 * sin(y * 1.3 + a * 2); for (const q of ROOTS) r += (0.62 + 0.12 * sin(q * 9)) * exp(-((wrap(a - q) / 0.2) ** 2)) * exp(-max(0, y + 0.1) / 0.42); return y > TRUNK.top ? r * max(0, 1 - ((y - TRUNK.top) / 1.45) ** 2) ** 0.8 : r; };
const at = (a, r, y) => [TRUNK.x + r * cos(a), y, TRUNK.z + r * sin(a)];
// 洞口：f < 0 是洞里头。rim 是洞边一圈 [a, y]
const arch = ({ a, w, h }, y0, R) => ({ f: (q, y) => { const u = wrap(q - a) * R, v = y - y0; return max(v < h - w ? abs(u) - w : hypot(u, v - h + w) - w, -v); }, rim: (n) => { const L = []; for (let i = 0; i <= n; i++) L.push([a - w / R, y0 + ((h - w) * i) / n]); for (let i = 1; i <= n * 2; i++) { const t = PI - (i / (n * 2)) * PI; L.push([a + (w * cos(t)) / R, y0 + h - w + w * sin(t)]); } for (let i = 1; i <= n; i++) L.push([a + w / R, y0 + (h - w) * (1 - i / n)]); return L; }, open: true });
const port = ({ a, y, r, sill = y - r }, y0, R) => { const e = Math.asin(clamp((sill - y) / r, -1, 1)); return { sill: sill > y - r, f: (q, v) => max(hypot(wrap(q - a) * R, v - y0 - y) - r, y0 + sill - v), rim: (n) => { const L = Array.from({ length: n * 4 + 1 }, (_, i) => { const t = e + ((PI - 2 * e) * i) / n / 4; return [a + (r * cos(t)) / R, y0 + y + r * sin(t)]; }); if (sill > y - r) for (let i = 1; i <= 6; i++) L.push([lerp(L[n * 4][0], L[0][0], i / 6), y0 + sill]); return L; } }; };
const FLOOR = 0.05;
function hollowed(y0, y1, rows, cols, R, holes, shade) { // 一圈圈的网，洞边上的点贴到洞边上，洞里的面不要
  const pos = [], uv = [], col = [], idx = [], F = [], da = TAU / cols, dy = (y1 - y0) / rows, c = new Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    let a = i * da - PI / 2, y = y0 + dy * j, f = 9; for (const h of holes) { const q = h.f(a, y); if (abs(q) < abs(f)) { const e = 0.004, gx = (h.f(a + e, y) - h.f(a - e, y)) / (2 * e), gy = (h.f(a, y + e) - h.f(a, y - e)) / (2 * e), k = q / (gx * gx / 5 + gy * gy || 1); f = q; if (abs(q) < 0.62 * max(dy, da * 2)) { a -= (k * gx) / 5; y -= k * gy; f = 0; } } }
    pos.push(...at(a, R(a, y), y)); uv.push((i / cols) * 5, y * 0.24); c.set(shade(a, y)); col.push(c.r, c.g, c.b); F.push(f);
  }
  const n = cols + 1, rowAt = []; for (let j = 0; j < rows; j++) { for (let i = 0; i < cols; i++) { const p = j * n + i; for (const t of [[p, p + n, p + 1], [p + 1, p + n, p + n + 1]]) if (t.some((q) => F[q] > 0) || (t.every((q) => F[q] === 0) && !holes.some((h) => { const q = t.map((k) => { const x = pos[k * 3] - TRUNK.x, z = pos[k * 3 + 2] - TRUNK.z; return h.f(atan2(z, x), pos[k * 3 + 1]); }); return q[0] + q[1] + q[2] < -0.02; }))) idx.push(...t); } rowAt.push(idx.length); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= rows; j++) { const p = j * n, q = p + cols, x = N.getX(p) + N.getX(q), y = N.getY(p) + N.getY(q), z = N.getZ(p) + N.getZ(q), l = hypot(x, y, z) || 1; for (const k of [p, q]) N.setXYZ(k, x / l, y / l, z / l); }
  // 切成几段：布置低处的时候上面那段不画
  g.userData.slice = (cuts) => { let a = 0; return [...cuts, y1 + 1].map((y) => { const b = rowAt[clamp(round((y - y0) / dy) - 1, 0, rows - 1)], q = new BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(idx.slice(a, b)); a = max(a, b); return q; }); };
  return g;
}
// 粗细会变的枝条。pts 走的路，r(t) 粗细
function limb(pts, r, n = 24, m = 12, bump = 0.05) {
  const c = new CatmullRomCurve3(pts.map(V)), f = c.computeFrenetFrames(n, false), pos = [], uv = [], col = [], idx = [], L = c.getLength(), P = new Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, P); const q = r(i / n); for (let j = 0; j <= m; j++) { const a = (j / m) * TAU, k = q * (1 + bump * sin(a * 3 + i * 0.5) + bump * 0.6 * sin(i * 1.7)), N = f.normals[i], B = f.binormals[i]; pos.push(P.x + k * (cos(a) * N.x + sin(a) * B.x), P.y + k * (cos(a) * N.y + sin(a) * B.y), P.z + k * (cos(a) * N.z + sin(a) * B.z)); uv.push((j / m) * max(1, round(q * 3)), (i / n) * L * 0.24); col.push(1, 1, 1); if (i < n && j < m) { const p = i * (m + 1) + j; idx.push(p, p + 1, p + m + 1, p + 1, p + m + 2, p + m + 1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// —— 一圈轮廓上的东西 ——
const normals = (P) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], x = b[0] - a[0], z = b[1] - a[1], l = hypot(x, z) || 1; return [z / l, -x / l]; }); // 往外
const sign = (P) => (P.reduce((s, [x, z], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * z; }, 0) > 0 ? 1 : -1);
const grow = (P, d) => { const s = sign(P), N = normals(P); return P.map((p, i) => [p[0] + N[i][0] * d * s, p[1] + N[i][1] * d * s]); };
function fan(P, y, rings, k, down) { // 从中间一圈圈铺到边上。k 贴图多密，y(x, z, t) 高低，t 到边是 1
  const n = P.length, c = [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n], pos = [], uv = [], idx = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i < n; i++) { const t = j / rings, x = lerp(c[0], P[i][0], t), z = lerp(c[1], P[i][1], t); pos.push(x, y(x, z, t), z); uv.push(x * k, -z * k); if (j < rings) { const a = j * n + i, b = j * n + ((i + 1) % n), s = (sign(P) > 0) !== !!down; for (const q of [[a, b, a + n], [b, b + n, a + n]]) idx.push(...(s ? q : [q[0], q[2], q[1]])); } }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function hem(P, prof, k = 0.24) { // 沿着轮廓拉一条边：prof [[往外, 高]…]
  const n = P.length, m = prof.length, s = sign(P), N = normals(P), pos = [], uv = [], col = [], idx = []; let L = 0;
  for (let i = 0; i <= n; i++) { const p = P[i % n], q = N[i % n]; if (i) L += hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); const w = 1 + 0.1 * sin(i * 1.9) + 0.08 * sin(i * 0.77); prof.forEach(([o, y], j) => { pos.push(p[0] + q[0] * o * w * s, y, p[1] + q[1] * o * w * s); uv.push(j * 0.16, L * k); col.push(1, 1, 1); if (i < n && j < m - 1) { const a = i * m + j; for (const t of [[a, a + 1, a + m], [a + 1, a + m + 1, a + m]]) idx.push(...(s > 0 ? [t[0], t[2], t[1]] : t)); } }); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const along = (L, step) => { const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2])); const T = S.at(-1), n = max(1, round(T / step)), out = []; let j = 1; for (let i = 0; i <= n; i++) { const s = (T * i) / n; while (j < L.length - 1 && S[j] < s) j++; const t = (s - S[j - 1]) / (S[j] - S[j - 1] || 1); out.push(L[j].map((v, e) => L[j - 1][e] + (v - L[j - 1][e]) * t)); } return out; };
const beside = (L, o, up = 0) => L.map((p, i) => { const a = L[max(0, i - 1)], b = L[min(L.length - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = hypot(x, z) || 1; return [p[0] - (z / l) * o, p[1] + up, p[2] + (x / l) * o]; });

// 同一种材质的全并成一块。每件东西的 userData.to = [真正的材质, 染的颜色]，颜色写进顶点；cut 是第几段（布置时只画前几段）
function weld(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), bins = new Map(), keep = [];
  g.traverse((o) => { if (!o.isMesh) return; if (o.isInstancedMesh) return void keep.push(o); const [m, tint] = o.material.userData.to || [o.material, null]; if (!bins.has(m)) bins.set(m, []); bins.get(m).push([o, tint]); });
  for (const o of keep) o.removeFromParent();
  const out = []; for (const [m, L] of bins) {
    L.sort((a, b) => (a[0].userData.cut || 0) - (b[0].userData.cut || 0)); const pos = [], nor = [], uv = [], col = [], idx = [], ends = [0, 0, 0, 0], v = new Vector3(), mx = new Matrix4(), c = new Color(); let base = 0;
    for (const [o, tint] of L) {
      const q = o.geometry, P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv, C = q.attributes.color, used = q.index ? q.index.array : null; mx.multiplyMatrices(inv, o.matrixWorld); c.set(tint || '#ffffff');
      const nm = mx.clone().setPosition(0, 0, 0), map = new Int32Array(P.count).fill(-1); let k = 0; const take = (i) => { if (map[i] >= 0) return map[i]; v.fromBufferAttribute(P, i).applyMatrix4(mx); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix4(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); col.push((C ? C.getX(i) : 1) * c.r, (C ? C.getY(i) : 1) * c.g, (C ? C.getZ(i) : 1) * c.b); return (map[i] = base + k++); };
      for (let i = 0, n = used ? used.length : P.count; i < n; i++) idx.push(take(used ? used[i] : i)); base += k; const e = o.userData.cut || 0; for (let j = e; j < 4; j++) ends[j] = idx.length;
    }
    const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); if (m.vertexColors) q.setAttribute('color', new Float32BufferAttribute(col, 3)); q.setIndex(idx); q.userData.ends = ends;
    const o = new Mesh(q, m), flat = m.userData.flat; o.castShadow = !m.transparent && !flat; o.receiveShadow = !m.transparent; if (m.transparent) o.renderOrder = 5; out.push(o);
  }
  g.traverse((o) => o.geometry?.dispose()); g.clear(); for (const o of [...out, ...keep]) g.add(o); return g;
}

export function createTree(scene, room, { plan, lite } = {}) {
  const FL = plan.floors, LK = plan.links, [, Y1, Y2] = FL.map((f) => f.y), SLAB = plan.slab, HOLES = [arch({ ...DEN, h: DEN.h + 0.12 }, FLOOR - 0.12, 2.3), ...PORTS.map((p) => port(p, 0, 2.0)), ...DOORS.map((d) => arch(d, Y2 + 0.02, 1.66)), port(WINDOW, Y2, 1.74)], LOW = 3; // 前 LOW 个是树根那间的
  const M = materials(), root = new Group(), own = []; scene.add(root); reseed(9241);
  const std = (o) => { const m = new MeshStandardMaterial({ roughness: 0.8, ...o }); own.push(m); return m; }, keep = (m) => { own.push(m); return m; }, flat = (m) => { m.userData.flat = true; return m; };
  const bark = std({ map: barkMap(), vertexColors: true, roughness: 0.9 }), core = flat(std({ map: wood('#e9c798', '#a8713c', [1, 1], 2), color: 0xe6cba4, side: DoubleSide, roughness: 0.85, emissive: 0xff9a45, emissiveIntensity: 0 }));
  // 木头件、麻绳、小木球都用这一种木料，各染各的颜色
  const timber = std({ map: wood('#f6e8d2', '#c39b6c', [1, 1], 6), vertexColors: true, roughness: 0.8, side: DoubleSide }), dye = (c) => { const m = new MeshBasicMaterial(); m.userData.to = [timber, c]; own.push(m); return m; };
  const deck = dye('#eacb9b'), post = dye('#d8ab74'), rope = dye('#f0dcb4'), thatch = dye('#cda26c'), oak = dye('#b98a58'), dark = dye('#a47848'), coral = dye('#ef9f84'), cream = dye('#fff8ea'), moss = dye('#4a6230');
  const rugs = [null, flat(std({ map: plush('#efdcc0', [1.4, 1.4]), color: 0xf6ece0, roughness: 1 })), flat(std({ map: gingham('#f3efdf', '#a9b98f', [2.1, 2.1]), color: 0xf4f1e6, roughness: 1 }))];
  const glass = keep(new MeshPhysicalMaterial({ color: 0xf2fbfa, roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false, side: DoubleSide }));
  const leaf = std({ side: DoubleSide, roughness: 0.85 }), paper = std({ color: 0xffe9c4, emissive: 0xffb75a, emissiveIntensity: 0.3 }), bulb = pearly(keep(new MeshBasicMaterial({ color: 0xffffff }))), veil = keep(new MeshBasicMaterial({ color: 0x1c0f06, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const rings = keep(new MeshStandardMaterial({ map: canvas(256, 256, (g) => { g.fillStyle = '#ecd0a2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(150,98,52,.35)'; for (let r = 8; r < 180; r += 9) { g.lineWidth = 1.5 + 2 * rnd(); g.beginPath(); g.arc(128, 128, r + rnd() * 3, 0, TAU); g.stroke(); } }), roughness: 0.85 }));
  const o = new Object3D(), tone = new Color();

  // —— 零件 ——
  const cutAt = (m, k) => { m.userData.cut = k; return m; };
  const line = (g, pts, r, m, step = 5) => tube(g, pts, r, m, max(4, round(pts.length * step * (lite ? 0.6 : 1))));
  const stick = (g, a, b, r0, r1, m = post) => { const p = V(a), q = V(b), d = q.clone().sub(p), c = cyl(g, r1, r0, d.length(), m, 0, 0, 0, null, 8); c.position.copy(p).add(q).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()); return c; };
  const pane = (g, L, y0, y1) => { const pos = [], idx = []; L.forEach((p, i) => { pos.push(p[0], p[1] + y0, p[2], p[0], p[1] + y1, p[2]); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }); const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(g, q, glass); };
  // 护栏：树枝扶手、一根麻绳，中间夹透明板
  const rail = (g, L, { gap = 1.15, clear = true, h = 0.8 } = {}) => { const P = along(L, gap); P.forEach((p, i) => { const e = 0.02 * sin(i * 2.7); stick(g, [p[0], p[1] - 0.12, p[2]], [p[0] + e, p[1] + h + 0.03, p[2]], 0.062, 0.052); }); const S = along(L, 0.5); line(g, S.map((p, i) => [p[0], p[1] + h + 0.012 * sin(i * 1.3), p[2]]), 0.052, post, 3); line(g, S.map((p) => [p[0], p[1] + 0.42, p[2]]), 0.022, rope, 3); if (clear) pane(g, along(L, 0.25), 0.05, h - 0.05); };
  // 这层的护栏照 plan 的 rails。还没搭的那条路，口子先用一截护栏拦着，不留缺口
  const fences = (g, lv, n, opt, gate) => { // gate：绳桥那个口子上的一截另外放，桥搭起来就拿掉（side）
    const R = []; for (const { line: L } of FL[lv].rails) { const last = R.at(-1), a = last?.at(-1); if (a && hypot(a[0] - L[0][0], a[1] - L[0][1]) < 0.01) last.push(...L.slice(1)); else R.push([...L]); }
    if (R.length > 1 && hypot(R[0][0][0] - R.at(-1).at(-1)[0], R[0][0][1] - R.at(-1).at(-1)[1]) < 0.01) R[0] = [...R.pop(), ...R[0].slice(1)];
    const E = grow(FL[lv].area.poly, 0.05), up = (L) => L.map((q) => { const [x, z] = E[FL[lv].area.poly.indexOf(q)] || q; return [x, opt?.y || 0, z]; }); /* 柱子立在板边上，不占脚下的地方 */ for (const L of R) rail(g, up(L), opt);
    const P = FL[lv].area.poly, m = P.length, clearOf = ([x, z]) => hypot(x - TRUNK.x, z - TRUNK.z) > trunkR(FL[lv].y + 0.4) + 0.16; let cur = [];
    const shutNow = P.map((p) => clearOf(p) && !R.some((L) => L.some((q) => hypot(q[0] - p[0], q[1] - p[1]) < 0.02)) && !LK.some((l) => n >= l.min && (l.from === lv || l.to === lv) && near(l.line, ...p).d < 0.72)), k = shutNow.indexOf(false);
    for (let i = 0; i <= m; i++) { const j = (k + i) % m; if (shutNow[j]) cur.push(P[j]); else { if (cur.length) { const a = P[(j + m - cur.length - 1) % m]; rail(gate && cur.some((p) => near(LK[plan.wing - 1].line, ...p).d < 0.72) ? gate : g, up([a, ...cur, P[j]]), opt); } cur = []; } }
  };
  // 一块块横着的木板，沿 L 铺。w 多宽，s 每块多长
  const treads = (g, L, w, s, m, th = 0.075) => { const P = along(L, s); for (let i = 0; i < P.length - 1; i++) { const a = V(P[i]), b = V(P[i + 1]), d = b.clone().sub(a), c = box(g, w + 0.06 * sin(i * 2.3), th, d.length() - 0.035, m, 0, 0, 0); c.position.copy(a).add(b).multiplyScalar(0.5); c.rotation.set(-atan2(d.y, hypot(d.x, d.z)), atan2(d.x, d.z), 0, 'YXZ'); c.position.y -= th / 2; } };
  // 纸灯：罩子另外画（换灯时整个换形状），其余的归木头
  const ball = () => { const g = new SphereGeometry(0.27, 18, 12); g.scale(1, 0.88, 1); return g; }; let dress = null; const shadeOf = () => dress?.shade() || ball();
  const lamps = (g, L) => { const m = new InstancedMesh(shadeOf(), paper, L.length), q = new Matrix4(); m.castShadow = false; m.receiveShadow = true; L.forEach(([x, top, y, z, r], i) => { const k = r / 0.27; cyl(g, 0.011, 0.011, top - y, rope, x, (top + y) / 2, z, null, 5); m.setMatrixAt(i, q.makeScale(k, k, k).setPosition(x, y - r * 0.8, z)); cyl(g, r * 0.34, r * 0.38, 0.06, post, x, y - 0.01, z, null, 12); cyl(g, r * 0.3, r * 0.26, 0.05, post, x, y - r * 1.66, z, null, 12); }); m.userData.shade = true; g.add(m); return m; };

  // —— 树 ——  零点在桌面上。cut 0 / 1 / 2：布置树下 / 树台 / 高台时还看得见的，3 只有平常才画
  const CUTS = [3.02, Y1 + 1.15, Y2 + 1.55];
  const tree = () => {
    const g = new Group(), d = lite ? 0.6 : 1, dim = '#8a6a52', shade = (a, y) => tone.set('#ffffff').lerp(new Color(dim), 0.55 * exp(-max(0, y) / 0.5) + 0.12 * (0.5 + 0.5 * sin(a * 7 + 1.4 * sin(y * 0.55) + PI)));
    const skin = hollowed(-0.12, TRUNK.top + 1.4, round(190 * d), round(180 * d), girth, HOLES, shade); skin.userData.slice(CUTS).forEach((q, i) => cutAt(add(g, q, bark), i));
    const inside = [[FLOOR - 0.12, 3.02, (y) => (trunkR(y) - 0.3) * sqrt(max(0, 1 - (max(0, y - 1.75) / 1.28) ** 2))], [Y2 + 0.02, ROOM.top, (y) => ROOM.r(min(y, Y2 + 2.05)) * sqrt(max(0, 1 - (max(0, y - Y2 - 2) / 0.79) ** 2))]]; // 两间空屋的里壁：[从, 到, 半径(y)]
    inside.forEach(([a, b, r], i) => { const w = hollowed(a, b, round((i ? 56 : 62) * d), round(150 * d), (_, y) => max(0.001, r(min(y, b))), i ? HOLES.slice(LOW) : HOLES.slice(0, LOW), () => tone.set('#ffffff')); (i ? w.userData.slice([CUTS[2]]) : [w]).forEach((q, j) => cutAt(add(g, q, core), i ? 2 + j : 0)); });
    // 洞口的厚边：从外皮折进里壁，外面再包一圈圆圆的木边
    HOLES.forEach((h, k) => { const R = h.rim(14), hi = k >= LOW, wall = inside[hi ? 1 : 0][2], pos = [], uv = [], idx = [], tag = hi ? 3 : 0; R.forEach(([a, y], i) => { pos.push(...at(a, girth(a, y) + 0.01, y), ...at(a, wall(y) - 0.01, y)); uv.push(i * 0.05, 0, i * 0.05, 0.12); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }); const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); cutAt(add(g, q, core), tag);
      const r = [0.15, 0.1, 0.1, 0.085, 0.085, 0.09][k]; const L = (h.sill ? R.slice(0, -6) : R).map(([a, y]) => at(a, girth(a, y) + r * 0.15, y)); if (h.open) { L[0][1] -= 0.06; L.at(-1)[1] -= 0.06; } cutAt(add(g, limb(L, (t) => r * (1 + 0.1 * sin(t * 40)), round(72 * d), 10, 0.04), post), tag); });
    // 两间屋的地面。树洞里铺一张厚垫子，中间压下去一点；高处的屋铺木板
    const [d0, d1] = [inside[0][2](0.4), inside[1][2](Y2 + 0.2)]; const lie = (r, y, m, k, soft, c) => cutAt(add(g, fan(Array.from({ length: 48 }, (_, i) => [TRUNK.x + r * cos((i / 48) * TAU), TRUNK.z + r * sin((i / 48) * TAU)]), (x, z, t) => (soft ? MAT.y(t > 0.99 ? 0 : t * MAT.r) : y), 8, k), m), c);
    lie(d0 + 0.1, FLOOR + 0.005, core, 0.3, false, 0); lie(MAT.r, 0, rugs[2], 0.62, true, 0); lie(d1 + 0.01, Y2 + 0.03, core, 0.3, false, 2);
    // 圆窗的窗台：一块圆角的厚木板，里头也伸进来一点，爪子搭在上面
    { const a = WINDOW.a, y = Y2 + WINDOW.sill - 0.035, r0 = ROOM.r(Y2 + WINDOW.sill) - 0.05, r1 = girth(a, y) + 0.2, m = (r0 + r1) / 2; for (const [w, z0] of [[1.34, r1 - 0.13], [0.98, m]]) { const s = cutAt(box(g, w, 0.07, z0 === m ? r1 - r0 : 0.26, post, ...at(a, z0, y)), 2); s.rotation.y = PI / 2 - a; }
      const R = trunkR(y); for (const e of [-0.42, 0.42]) { const q = at(a, R + 0.02, y - 0.34), t = [-sin(a) * e, cos(a) * e]; cutAt(stick(g, [q[0] + t[0], q[1], q[2] + t[1]], [q[0] + t[0] + cos(a) * 0.16, y, q[2] + t[1] + sin(a) * 0.16], 0.04, 0.05), 2); } }
    for (const [P, r] of CROWN) cutAt(add(g, limb(P, (t) => lerp(r, 0.09, t ** 0.62), 26, 12), bark), 3); // 树冠的大枝
    // 几朵层层叠叠的小蘑菇，长在树根上
    for (const [a, y, r] of [[2.82, 1.95, 0.24], [2.76, 2.2, 0.18], [2.88, 0.62, 0.3], [3.05, 1.1, 0.26], [3.14, 1.42, 0.18]]) { const q = cutAt(add(g, new SphereGeometry(r, 16, 8, 0, TAU, 0, PI / 2), coral, ...at(a, girth(a, y) + 0.02, y)), 0); q.scale.y = 0.42; const c = cutAt(add(g, new SphereGeometry(r * 0.93, 14, 6, 0, TAU, PI / 2, PI / 2), cream, ...at(a, girth(a, y) + 0.02, y)), 0); c.scale.y = 0.24; }
    const h = new Group(); lamps(h, [[2.7, 9.2, 8.35, -2.75, 0.27], [-4.6, 9.5, 8.85, -1.98, 0.3], [6.4, 9.8, 8.6, -2.7, 0.24], [-6.8, 10, 8.75, -1.72, 0.22], [TRUNK.x, 3, 2.62, TRUNK.z + 0.2, 0.16]]); h.traverse((m) => cutAt(m, 3)); g.add(h);
    for (const [x, y, z, r, w] of TUFTS) { const c = new IcosahedronGeometry(1, lite ? 2 : 3), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = 1 + 0.07 * sin(p.getX(i) * 5 + x) * cos(p.getZ(i) * 5) + 0.05 * sin(p.getY(i) * 7); p.setXYZ(i, p.getX(i) * r * 0.8 * a, p.getY(i) * w * 0.76 * a, p.getZ(i) * r * 0.74 * a); } c.computeVertexNormals(); cutAt(add(g, c, moss, x, y, z), 3); }
    cutAt(line(g, Array.from({ length: 81 }, (_, i) => wire(i / 80)), 0.012, rope, 2), 3);
    return weld(g);
  };
  const CROWN = [
    [[[-1.7, 8.05, -2.45], [-2.6, 8.95, -2.3], [-4.4, 9.65, -2.0], [-7.0, 10.1, -1.7]], 0.62], [[[0.75, 8.05, -2.8], [1.7, 8.95, -2.9], [3.7, 9.6, -2.7], [6.6, 10.0, -2.7]], 0.62],
    [[[-0.5, 9.3, -2.8], [-0.5, 10.0, -2.9], [0.0, 10.9, -3.0], [0.4, 11.7, -2.9]], 0.95], [[[-1.2, 8.7, -3.5], [-2.2, 9.9, -3.8], [-3.5, 11.1, -4.1]], 0.5], [[[0.3, 8.7, -3.6], [1.6, 9.9, -3.9], [3.4, 11.0, -4.2]], 0.5], [[[0.0, 9.0, -2.1], [0.6, 9.8, -1.5], [1.4, 10.5, -0.9]], 0.42],
    [[[-4.2, 9.55, -2], [-4.7, 10.2, -1.4], [-4.7, 10.8, -1.2]], 0.2], [[[4, 9.65, -2.7], [4.5, 10.3, -1.9], [4.4, 10.9, -1.5]], 0.2],
  ];
  // 一团团叶子：中间一个深色的芯，外面叶片一层压一层。团和团之间透着气
  const TUFTS = [[-7.3, 10.2, -1.7, 1.15, 0.76], [-5.1, 10.75, -1.5, 1.85, 1.0], [-3.2, 11.5, -4.0, 1.9, 1.02], [-1.8, 11.05, -1.9, 1.05, 0.68], [0.3, 11.75, -3.0, 2.3, 1.16], [1.55, 10.65, -0.9, 1.05, 0.66], [3.6, 11.35, -4.0, 1.7, 1.0], [4.6, 10.75, -1.8, 1.9, 1.0], [7.0, 10.2, -2.8, 1.2, 0.76]];
  const crown = () => foliage(new Group(), TUFTS, lite ? 60 : 118);
  const foliage = (g, TUFTS, per0) => {
    const s = new Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.3, 0.12, 0.3, 0.58, 0, 0.86); s.bezierCurveTo(-0.3, 0.58, -0.3, 0.12, 0, 0);
    const pos = [], idx = []; for (let j = 0; j <= 6; j++) { const t = j / 6, w = 0.27 * sin(PI * t ** 0.8) ** 0.75; for (const e of [-1, -0.5, 0, 0.5, 1]) pos.push(e * w, t * 0.86, 0.32 * abs(e * w) - 0.3 * t * t); if (j < 6) for (let i = 0; i < 4; i++) { const a = j * 5 + i; idx.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
    const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals();
    const many = TUFTS.map((t) => round(per0 * (t[3] / 1.6) ** 1.6)), m = new InstancedMesh(q, leaf, many.reduce((a, b) => a + b, 0)), up = new Vector3(0, 1, 0), n = new Vector3(), d = new Vector3(), mx = new Matrix4(), side = new Vector3(); let k = 0;
    for (const [t, [x, y, z, r, h]] of TUFTS.entries()) { const per = many[t];
      for (let i = 0; i < per; i++) { // 叶尖朝外、朝下，像瓦一样一片盖一片
        const v = 1 - (2 * (i + 0.5)) / per, a = i * 2.39996 + x, w = sqrt(1 - v * v), j = 0.84 + rnd() * 0.3; n.set(cos(a) * w, v, sin(a) * w); o.position.set(x + n.x * r * j, y + n.y * h * j, z + n.z * r * 0.93 * j);
        d.copy(up).multiplyScalar(-1).addScaledVector(n, 0.55 + 0.7 * rnd()).add(side.set(rnd() - 0.5, 0.3 * (rnd() - 0.5), rnd() - 0.5).multiplyScalar(1.5)); if (v > 0.75) d.add(side.set(cos(a), 0.4, sin(a))); d.addScaledVector(n, -0.55 * d.dot(n)).normalize(); side.crossVectors(d, n).normalize(); const f = new Vector3().crossVectors(side, d).normalize();
        mx.makeBasis(side, d, f); o.quaternion.setFromRotationMatrix(mx); o.position.addScaledVector(d, -0.35); o.scale.setScalar(0.56 + rnd() * 0.44); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k++, (rnd() < 0.07 ? tone.setHSL(0.135, 0.5, 0.42) : tone.setHSL(0.2 + 0.07 * rnd() - 0.025 * v, 0.34 + 0.12 * rnd(), 0.2 + 0.09 * v + 0.1 * rnd())));
      } }
    m.castShadow = m.receiveShadow = true; g.add(m); return g;
  };
  // 灯串：从左边的枝头，绕过前面，搭到右边
  const N = 30, K = [[-7.3, 9.65, -1.2], [-4.0, 9.3, -1.5], [-0.4, 9.1, -0.7], [3.1, 9.2, -2.0], [6.9, 9.55, -2.2]], wire = (t) => { const q = t * (K.length - 1), i = min(K.length - 2, Math.floor(q)), e = q - i; return K[i].map((v, j) => lerp(v, K[i + 1][j], e) - (j === 1 ? 0.5 * 4 * e * (1 - e) : 0)); };
  let bulbs = null, lit = 1, glowTo = 1, wide = false; const seat = Array.from({ length: N }, (_, i) => { const p = wire((i + 0.5) / N); return [p[0], p[1] - 0.08, p[2]]; });
  const string = () => { bulbs = new InstancedMesh(new SphereGeometry(0.075, 10, 8), bulb, N); const m = new Matrix4(); seat.forEach((p, i) => bulbs.setMatrixAt(i, m.setPosition(...p))); bulbs.castShadow = false; return bulbs; };

  // —— 树下 ——  垫料、刨花借窝里的那份（换垫料、变脏都照旧），只把形状换成这块木板的
  const B0 = boxOf(FL[0].area), bed = () => { const [W, D] = room.span || [15, 9.5], g = fan(FL[0].area.poly, (x, z) => floorHeight(x, z) - 0.03 + 0.012 * sin(x * 11) * sin(z * 13), lite ? 26 : 44, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, 0.5 - p.getZ(i) / D); return g; };
  const ground = (n) => {
    const g = new Group(), P = FL[0].area.poly; add(g, hem(P, [[-0.06, -0.06], [-0.05, 0.02], [0.03, 0.08], [0.14, 0.08], [0.24, 0], [0.27, -0.12], [0.22, -0.28], [0.26, -0.42], [0.24, -0.52]]), bark);
    fences(g, 0, n, { gap: 1.55 }); return weld(g);
  };

  // —— 一座板子 ——  零点在这层的高度
  const platform = (lv, n) => {
    const g = new Group(), P = FL[lv].area.poly, y0 = FL[lv].y, local = (L) => L.map(([x, y, z]) => [x, y - y0, z]);
    add(g, fan(P, () => 0, 6, 0.28), deck); add(g, fan(P, () => -SLAB, 2, 0.28, true), deck); add(g, hem(P, [[-0.02, 0], [0.07, -0.01], [0.13, -0.08], [0.12, -0.17], [0.03, -0.25], [-0.02, -SLAB]]), bark);
    { const R = grow(P, -0.34); add(g, fan(R, (x, z, t) => (t > 0.99 ? 0.004 : FL[lv].cloth + 0.006 * sin(x * 2.3 + z) * cos(z * 3 - x)), lite ? 16 : 34, 0.36), rugs[lv]); line(g, [...R, R[0], R[1]].filter((_, i) => i % 2 === 0).map(([x, z]) => [x, 0.022, z]), 0.026, rope, 2); }
    const gate = new Group(); fences(g, lv, n, undefined, lv === 1 && plan.wing ? gate : null);
    for (const b of plan.beams) if (b.min === LK[lv - 1].min) { const L = local(b.line), top = L.at(-1); if (top[1] > -0.6) add(g, limb(L.filter((_, i) => i % 4 === 0), (t) => lerp(b.line[0][3], b.line.at(-1)[3], t), 20, 12), bark); }
    if (lv === 1) for (const [x, z, r] of POSTS) { add(g, limb([[x, -y0 - 0.06, z], [x + 0.07, -2.3, z + 0.04], [x - 0.05, -1.1, z], [x, -SLAB, z]], (t) => r * (1.25 - 0.35 * t), 18, 10), bark); for (const e of [-1, 1]) add(g, limb([[x, -1.15, z], [x + e * 0.35, -0.6, z - e * 0.2], [x + e * 0.62, -SLAB, z - e * 0.3]], (t) => 0.1 - 0.03 * t, 10, 8), bark); }
    // 通到这层来的坡道跟着这层一起
    const l = LK[lv - 1], S = local(l.ramp.path), h = l.w / 2 + 0.07; treads(g, S.map((p) => [p[0], p[1] + 0.02, p[2]]), l.w + 0.1, 0.36, deck);
    for (const e of [-1, 1]) line(g, beside(along(S, 0.4), e * (l.w / 2 - 0.06), -0.13), 0.075, post, 3);
    const T = along(S, 0.35), cut = (L, a, b) => L.slice(round(L.length * a), ceil(L.length * b));
    if (lv === 1) { for (const [e, a, b] of [[-1, 0.13, 0.82], [1, 0.03, 0.97]]) rail(g, beside(cut(T, a, b), e * h, 0), { clear: false, gap: 1.1 });
      for (const t of [0.42, 0.68, 0.9]) { const i = round((T.length - 1) * t), p = T[i], q = [p[0] + 0.12, -y0 - 0.5, p[2]]; add(g, limb([q, [q[0] + 0.05, (q[1] + p[1]) / 2, q[2]], [p[0], p[1] - 0.7, p[2]]], (u) => 0.17 - 0.05 * u, 14, 10), bark); for (const w of [beside(T, 0.5, -0.16)[i], beside(T, -0.5, -0.16)[i]]) add(g, limb([[p[0], p[1] - 0.8, p[2]], [(p[0] + w[0]) / 2, p[1] - 0.52, (p[2] + w[2]) / 2], w], () => 0.075, 8, 8), bark); }
    } else { rail(g, beside(cut(T, 0.05, 0.93), -h, 0), { clear: false, gap: 1.05 }); { const I = beside(cut(T, 0.09, 0.93), h, 0); line(g, I.map(([x, y, z]) => [x, y + 0.1, z]), 0.045, post, 3); line(g, I.map(([x, y, z]) => [x, y + 0.45, z]), 0.026, rope, 3); for (const p of along(I, 1.25)) { stick(g, [p[0], p[1] - 0.12, p[2]], [p[0], p[1] + 0.5, p[2]], 0.055, 0.045); add(g, new SphereGeometry(0.055, 10, 8), post, p[0], p[1] + 0.5, p[2]); } } // 靠树干这边：矮柱子、一根麻绳，两头都拴在柱子上
      for (const t of [0.36, 0.6, 0.84]) { const p = S[round((S.length - 1) * t)], a = atan2(p[2] - TRUNK.z, p[0] - TRUNK.x), y = p[1] - 0.18; add(g, limb([at(a, trunkR(y + y0) - 0.35, y - 0.3), at(a, 2.3, y - 0.17), at(a, 3.08, y)], (u) => (0.13 - 0.05 * u) * sqrt(max(0.02, 1 - max(0, (u - 0.85) / 0.15) ** 2)), 28, 10), bark); } }
    if (lv === 1 && n > 3) lamps(g, [[5.3, Y2 - Y1 - 0.62, 1.86, -3.75, 0.2]]); if (lv === 2) { lamps(g, [[-5.5, -SLAB, -0.95, -1.0, 0.25]]); nest(g); }
    weld(g); for (const m of [...weld(gate).children]) { m.userData.gate = true; m.visible = !wide; g.add(m); } return g;
  };

  // —— 吊桥和鸟窝 ——  和高台一起搭起来，零点在高台的高度
  const nest = (g) => {
    const y0 = Y2, L = DECK.map(([x, y, z]) => [x, y - y0, z]), B = [[L[0][0] - 0.3, 0.03, L[0][2]], ...L.slice(1)];
    treads(g, B, 1.04, 0.24, deck, 0.055); for (const e of [-1, 1]) { line(g, beside(B, e * 0.44, -0.075), 0.032, rope, 3); line(g, beside(B, e * 0.57, 0.02), 0.03, rope, 3); const T = B.map(([x, y, z], i) => [x, y + 0.82 - 0.1 * sin((i / (B.length - 1)) * PI), z]); T[0][1] = 0.86; const top = beside(T, e * 0.6); line(g, top, 0.036, rope, 3); line(g, beside(T, e * 0.59, -0.4), 0.02, rope, 3); const a = along(top, 0.42), b = along(beside(B, e * 0.57, 0.02), 0.42); for (let i = 1; i < min(a.length, b.length); i++) stick(g, b[i], a[i], 0.014, 0.014, rope); }
    for (const e of [-1, 1]) { const p = beside(B, e * 0.62).at(-1); stick(g, [p[0] + 0.05, -0.35, p[2]], [p[0] + 0.05, 1.0, p[2]], 0.085, 0.065); add(g, new SphereGeometry(0.09, 10, 8), coral, p[0] + 0.05, 1.05, p[2]); }
    // 鸟窝：细枝一圈圈绕出来，靠桥的那边低下去一个口。窝沿前面 rim、背后 back 高：站着到肩膀以上，趴着睡的又露得出来
    const { x: X, z: Z, r: R0, bowl: C } = NEST, dip = (a) => 1 - 0.98 * exp(-((wrap(a - PI) / 0.36) ** 4)), tall = (a) => lerp(NEST.rim, NEST.back, 0.5 - 0.5 * sin(a)), twig = [oak, post, thatch, dark];
    { const pos = [], idx = [], uv = [], m = 72, prof = [[C - 0.1, 0.05], [C, 0.3], [C + 0.1, 0.9], [C + 0.22, 0.96], [R0 - 0.06, 0.45], [R0 - 0.05, -0.06], [R0 - 0.3, -0.34], [1.2, -0.52], [0.4, -0.6], [0, -0.61]]; for (let i = 0; i <= m; i++) { const a = (i / m) * TAU; prof.forEach(([r, y], j) => { pos.push(X + r * cos(a), j && j < 5 ? 0.05 + (y * tall(a) - 0.05) * dip(a) : y, Z + r * sin(a)); uv.push(i * 0.22, j * 0.2); if (i < m && j < prof.length - 1) { const p = i * prof.length + j; idx.push(p, p + prof.length, p + 1, p + 1, p + prof.length, p + prof.length + 1); } }); } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); add(g, q, thatch); }
    for (let i = 0; i < (lite ? 60 : 104); i++) { const a0 = rnd() * TAU, span = 0.8 + rnd() * 1.2, t0 = rnd() ** 0.8, P = [], up = (rnd() - 0.5) * 0.16; for (let j = 0; j <= 7; j++) { const a = a0 + (span * j) / 7, h = lerp(-0.42, tall(a), t0) + up * (j / 7 - 0.5) + 0.03 * sin(j * 2 + i), u = max(0, h / tall(a)), r = R0 + 0.01 - 0.42 * max(0, -h) ** 1.3 - 0.24 * u ** 2 + (j === 0 || j === 7 ? 0.08 : 0) + 0.03 * sin(i); P.push([X + r * cos(a), h > 0 ? h * dip(a) : h, Z + r * sin(a)]); } tube(g, P, 0.026 + rnd() * 0.026, twig[i % 4], lite ? 10 : 16); }
    { const R = Array.from({ length: 48 }, (_, i) => [X + (C + 0.02) * cos((i / 48) * TAU), Z + (C + 0.02) * sin((i / 48) * TAU)]); add(g, fan(R, (x, z, t) => CUSHION(0) + (CUSHION(t * (C + 0.02)) - CUSHION(0)) * dip(atan2(z - Z, x - X)) + 0.012 * sin(x * 6) * cos(z * 7), 12, 0.42), rugs[1]); }
    for (const e of [-1, 1]) add(g, limb([[3.6, -0.98, -4.42], [4.9, -0.86, -3.9 + e * 0.8], [5.9, -0.42, -3.35 + e * 1.25]], (t) => 0.16 - 0.06 * t, 12, 10), bark);
  };

  // 高处还没搭到的时候：两个门、一扇圆窗都用木板盖着，不留悬空的门洞
  const shut = () => { const g = new Group(); for (const h of HOLES.slice(LOW)) { const R = h.rim(12), m = R.length, a0 = R.reduce((q, e) => q + e[0], 0) / m, y0 = R.reduce((q, e) => q + e[1], 0) / m, pos = [], uv = [], idx = []; for (let j = 0; j <= 4; j++) for (const [a, y] of [...R, R[0]]) { const A = lerp(a0, a, j / 4), Y = lerp(y0, y, j / 4); pos.push(...at(A, trunkR(Y) - 0.02, Y)); uv.push((Y - y0) * 0.5, (A - a0) * 0.9); } for (let j = 0; j < 4; j++) for (let i = 0; i < m; i++) { const p = j * (m + 1) + i; idx.push(p, p + m + 1, p + 1, p + 1, p + m + 1, p + m + 2); } const q = new BufferGeometry(); q.setAttribute('position', new Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); add(g, q, thatch); add(g, new SphereGeometry(0.07, 12, 8), coral, ...at(a0 + 0.16, trunkR(y0) + 0.05, y0)); } return weld(g); };

  // 都落稳了、也没在布置：整棵树同一种材质的再并成一块画（原来那些只是不画，还在），少画二十来次。一动就拆开
  let whole = null; const merged = () => {
    if (whole) return; whole = new Group(); const bins = new Map(), shadesOf = [], v = new Vector3(), m4 = new Matrix4();
    for (const [g, y] of [[trunk, 0], ...parts.map((p) => [p.g, p.base])]) for (const c of g.children) { if (c.userData.shade) shadesOf.push([c, y]); else if (c.isMesh && !c.isInstancedMesh && c.visible) { if (!bins.has(c.material)) bins.set(c.material, []); bins.get(c.material).push([c, y]); } }
    for (const [mat, L] of bins) {
      const nv = L.reduce((s, [c]) => s + c.geometry.attributes.position.count, 0), ni = L.reduce((s, [c]) => s + c.geometry.index.count, 0), q = new BufferGeometry(), ix = new Uint32Array(ni), names = Object.keys(L[0][0].geometry.attributes); let iv = 0, ii = 0; const arr = Object.fromEntries(names.map((k) => [k, new Float32Array(nv * L[0][0].geometry.attributes[k].itemSize)]));
      for (const [c, y] of L) { const A = c.geometry.attributes, I = c.geometry.index.array; for (const k of names) arr[k].set(A[k].array, iv * A[k].itemSize); if (y) for (let i = iv; i < iv + A.position.count; i++) arr.position[i * 3 + 1] += y; for (let i = 0; i < I.length; i++) ix[ii + i] = I[i] + iv; iv += A.position.count; ii += I.length; c.visible = false; }
      for (const k of names) q.setAttribute(k, new Float32BufferAttribute(arr[k], arr[k].length / nv)); q.setIndex(new BufferAttribute(ix, 1)); const o = new Mesh(q, mat); o.castShadow = L.some(([c]) => c.castShadow); o.receiveShadow = L[0][0].receiveShadow; o.renderOrder = L[0][0].renderOrder; whole.add(o);
    }
    const count = shadesOf.reduce((s, [c]) => s + c.count, 0), lamp = new InstancedMesh(shadeOf(), paper, count); let k = 0; for (const [c, y] of shadesOf) { for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, m4); m4.elements[13] += y; lamp.setMatrixAt(k++, m4); } c.visible = false; } lamp.userData.shade = true; lamp.receiveShadow = true; whole.add(lamp); void v; root.add(whole);
  }, apart = () => { if (!whole) return; root.remove(whole); whole.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); whole = null; for (const g of [trunk, ...parts.map((p) => p.g)]) for (const c of g.children) c.visible = !(c.userData.gate && wide); };

  // —— 搭和拆 ——
  const lights = Array.from({ length: lite ? 1 : 3 }, () => { const p = new PointLight(0xffc07a, 0, 9, 1.5); root.add(p); return p; }), LAMP = [[TRUNK.x, 1.95, TRUNK.z + 0.75, 6], [3.7, Y1 + 1.75, -1.1, 11], [-4.6, Y2 + 1.7, -0.9, 11]];
  const shade = new Mesh(new PlaneGeometry(400, 400), veil); shade.rotation.x = -PI / 2; shade.renderOrder = 6; shade.visible = false; root.add(shade);
  const still = new Group(), trunk = tree(), leaves = crown(); still.add(trunk, leaves, string()); const stage = setting(room); root.add(still, stage);
  // 布置的时候树干从这儿锯开，看得见年轮
  const caps = [0, 1].map((i) => { const y = CUTS[i] - 0.02, g = fan(Array.from({ length: 60 }, (_, k) => { const a = (k / 60) * TAU; return [TRUNK.x + girth(a, y) * cos(a), TRUNK.z + girth(a, y) * sin(a)]; }), () => y, 5, 0.3), p = g.attributes.position, m = new Mesh(g, rings); for (let k = 0; k < p.count; k++) g.attributes.uv.setXY(k, 0.5 + (p.getX(k) - TRUNK.x) / 4.6, 0.5 + (p.getZ(k) - TRUNK.z) / 4.6); m.visible = false; m.receiveShadow = true; still.add(m); return m; });
  let n = 0, parts = [], plank = null, dusk = 0, shown = null, plans = []; const flatGeo = room.floor?.geometry; let bedGeo = null;
  const clear = () => { apart(); for (const p of [...parts, ...(plank ? [plank] : [])]) { root.remove(p.g); p.g.traverse((q) => { q.geometry?.dispose(); if (q.isInstancedMesh) q.dispose(); }); } parts = []; plank = null; };
  const shades = () => { const L = []; root.traverse((q) => { if (q.userData.shade) L.push(q); }); return L; };
  const make = (k) => {
    clear(); n = k; const P = FL[0].area; parts.push({ g: ground(n), base: 0, y: 0 }); for (const lv of [1, 2]) if (n > lv) parts.push({ g: platform(lv, n), base: FL[lv].y, y: 0 }); if (n < 4) plank = { g: shut() };
    for (const p of parts) { p.g.position.y = p.base; root.add(p.g); } if (plank) root.add(plank.g);
    if (room.floor) { room.floor.geometry = bedGeo ||= bed(); room.door = (x, z) => !inPoly(P.poly, x, z) || hypot(x - TRUNK.x, z - TRUNK.z) < 1.95; room.sweep?.(); } sunlight();
  };
  const inPoly = (Q, x, z) => { let s = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, b] = Q[i], [c, d] = Q[j]; if (b > z !== d > z && x < a + ((z - b) / (d - b)) * (c - a)) s = !s; } return s; };
  // 太阳跟木屋搭了楼以后一样低一点、正一点，影子的范围刚好装下整棵树
  const old = room.sun && { sun: room.sun.position.clone(), aim: room.sun.target.position.clone(), cam: { ...room.sun.shadow.camera }, fog: scene.fog }, sunlight = () => { const { sun, branch } = room; if (!sun) return; const c = sun.shadow.camera, dir = new Vector3(-6.2, 8.6, 10).normalize(); sun.target.position.set(wide ? 3.6 : 0.4, 4.9, -1); sun.position.copy(sun.target.position).addScaledVector(dir, 24); const S = wide ? 15 : 12; Object.assign(c, { left: -S, right: S, top: 10.6, bottom: -10.6, near: 1, far: 46 }); c.updateProjectionMatrix(); if (branch) { branch.position.copy(sun.target.position).addScaledVector(dir, 17).add(new Vector3(-2, 1, 0)); branch.scale.setScalar(1.5); } scene.fog ||= new Fog(0x8a6442, 60, 140); };
  // 灯串亮到第几颗，从中间往两边
  const cold = new Color('#cdbb98'), warm = new Color('#fff3d6'), hot = new Color(), one = new Color(), none = new Color(1, 1, 1); let wired = '';
  const glow = (force) => { const id = round(dusk * 50) + '/' + lit; if (!force && id === wired) return; wired = id; hot.copy(warm).multiplyScalar(1 + 1.6 * dusk); for (let i = 0; i < N; i++) bulbs.setColorAt(i, one.lerpColors(cold, hot, clamp(lit * (N / 2 + 1) - abs(i + 0.5 - N / 2), 0, 1) * (0.55 + 0.45 * dusk)).multiply(dress?.tint?.(i) || none)); bulbs.instanceColor.needsUpdate = true; };
  const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t, spring = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, pose = (p) => { p.g.position.y = p.base + p.y; const s = p.s ?? 1; p.g.scale.setScalar(max(0.001, s)); p.g.position.x = TRUNK.x * (1 - s); p.g.position.z = TRUNK.z * (1 - s); };
  const move = (p, y, s, dur, wait, ease, end) => { p.g.visible = true; p.m = { a: p.y, b: y, c: p.s ?? 1, d: s, t: -wait, dur, ease, end }; };
  const finish = () => { for (let k = 0; k < 40 && (plans.length || parts.some((p) => p.m) || lit !== glowTo); k++) api.update(0, 0.5, dusk); };
  // 布置哪层：上面的板子收起来，树冠不画，树干锯到只剩一截
  const saw = (l) => { apart(); leaves.visible = bulbs.visible = l === null; for (const m of trunk.children) { const e = m.geometry.userData.ends; if (e) { m.geometry.setDrawRange(0, l === null ? Infinity : e[min(l, 2)]); m.visible = l === null || e[min(l, 2)] > 0; } else m.visible = l === null; } caps.forEach((c, i) => (c.visible = l === i)); if (plank) plank.g.visible = l === null; };
  const partOf = (lv) => parts[min(lv, 2)];

  const api = {
    root, lift: 3, glim: lights,
    // 给侧屋用的料和零件，见 porch-tree.js。side：绳桥搭起来了，树台上那个口子的护栏拿掉
    kit: { M, bark, deck, post, rope, coral, cream, moss, rugs, bulb, limb, fan, hem, grow, along, beside, treads, line, stick, lamps, fences, foliage, weld, dress: () => dress },
    side(on) { if (on === wide) return; apart(); wide = on; for (const p of parts) for (const c of p.g.children) if (c.userData.gate) c.visible = !on; if (n) sunlight(); },
    look: null, get n() { return n; }, get parts() { return parts; }, get busy() { return plans.length > 0 || parts.some((p) => p.m); }, get bulbs() { return bulbs; }, get lit() { return lit; },
    get lamps() { return LAMP.slice(1).filter((_, i) => parts[i + 1]?.g.visible).map((q, i) => [q[0], q[1] + parts[i + 1].y, q[2]]); },
    // 搭到 n 块。grow：新板子从树干里长出来，从里往外舒展开再落稳，每块叫一次 land；still 直接换好。返回要几秒
    build(k, how = {}) {
      if (api.busy) finish(); k = clamp(k, 1, 4); if (k === 3) k = 4; if (k === n) return 0; const was = n; if (shown !== null) { shown = null; saw(null); } make(k);
      if (!how.grow || how.still || !was || k < was) { lit = glowTo = 1; glow(true); return 0; }
      let t = 0.15; lit = glowTo = 0; glow(true); for (let l = 1; l < parts.length; l++) { if (FL[l].y && l < (was > 1 ? 2 : 1)) continue; const p = parts[l], land = l === 2 ? [2, 3] : [l]; p.y = 0.7; p.s = 0.001; pose(p); p.g.visible = false; move(p, 0, 1, 0.95, t, spring, () => land.forEach((q) => how.land?.(q))); t += 0.6; }
      plans.push([0, (e) => { if (e < t + 0.25) return false; glowTo = 1; return true; }]); return t + 0.25 + 0.8;
    },
    skip: finish, prime(compile) { compile(); return false; },
    show(l = null, quick) {
      if (l === shown) return; shown = l; if (api.busy) finish(); saw(l);
      parts.forEach((p, i) => { const gone = l !== null && i > l; if (gone === !!p.gone) return; p.gone = gone; if (quick) { p.y = gone ? api.lift : 0; pose(p); p.g.visible = !gone; } else move(p, gone ? api.lift : 0, 1, 0.35, 0, gone ? inn : out, gone ? () => { p.g.visible = false; } : null); });
    },
    rise: (lv) => partOf(lv)?.y || 0, seen: (lv) => lv < n && !!partOf(lv)?.g.visible && (partOf(lv).s ?? 1) > 0.9,
    update(t, dt, d, sky, lamps) { const on1 = lamps || (() => d); // 灯亮到几成，见 house.js
      dusk = on1(0.7); bulb.userData.day.value = 1 - d; if (shown !== null && room.branch) room.branch.visible = false; // 布置的时候地上不留窗外那枝叶子的影子
      for (const q of [...plans]) { q[0] += dt; if (q[1](q[0])) plans = plans.filter((e) => e !== q); }
      for (const p of parts) if (p.m) { const m = p.m; m.t += dt; if (m.t < 0) { p.g.visible = m.c > 0.01; continue; } p.g.visible = true; const e = clamp(m.t / m.dur, 0, 1), q = m.ease(e); p.y = lerp(m.a, m.b, min(1, q)); p.s = lerp(m.c, m.d, q); if (e === 1) { p.y = m.b; p.s = m.d; p.m = null; m.end?.(); } pose(p); }
      if (!whole && shown === null && n && !api.busy && !parts.some((p) => p.gone)) merged();
      if (lit !== glowTo) lit = glowTo > lit ? min(glowTo, lit + dt / 0.8) : glowTo; glow();
      // 手机上只有一盏，跟着看的那块走；整棵树的时候挂在前面照着一片
      const l1 = shown ?? api.look; lights.forEach((p, i) => { const solo = lights.length < 2, l = solo ? min(l1 ?? 9, 2) : i, q = solo && l1 === null ? [1.2, Y1 + 1.6, 2.6, 24] : LAMP[l], on = !partOf(l) || (partOf(l).g.visible && l < n) || !l; p.position.set(q[0], q[1] + (l ? partOf(l)?.y || 0 : 0), q[2]); p.distance = q[3]; p.intensity = MathUtils.damp(p.intensity, on ? (0.8 + (l ? 15 : 7) * on1(solo ? 0 : (0.5 * i) / lights.length)) * (solo && l1 === null ? 2.2 : 1) : 0, 9, dt || 1); });
      veil.opacity = MathUtils.damp(veil.opacity, shown ? 0.25 : 0, 10, dt); shade.visible = veil.opacity > 0.004; if (shown) shade.position.y = FL[shown].y - SLAB - 0.3;
      paper.emissiveIntensity = 0.35 + 1.2 * on1(0.1); core.emissiveIntensity = 0.03 + 0.3 * on1(0.1); bulbs.rotation.z = 0.006 * sin(t * 0.7); if (scene.fog) scene.fog.color.lerpColors(fogDay, fogNight, d); if (room.fill) room.fill.intensity = 0.45 - 0.2 * d;
    },
    // 树屋没有墙：小旗、窗帘不挂。换灯（罩子、灯泡的形状和颜色）照样能换
    mount: (k = n) => ({ n: k, parts: Object.assign(parts.map((p) => p.g), { [k]: root }), string: null, hang: [], extra() {}, lights(d, plain) { dress = { ...d, tint: plain ? null : d.tint }; for (const m of shades()) { m.geometry.dispose(); m.geometry = shadeOf(); } bulbs.geometry.dispose(); bulbs.geometry = d.bulb(); glow(true); }, bulbsAt: () => seat.map((p) => [...p]), ripple() { lit = 0; glowTo = 1; } }),
    // 树还矮的时候镜头凑得近，储物架往里挪一点，不出画
    anchors: (lvs) => { const A = ANCHORS[innerWidth / innerHeight < 0.85 ? 'tall' : 'wide'], x = A.shelf.near?.[lvs]; return x ? { ...A, shelf: { ...A.shelf, x, ...(A.shelf.snug ? { snug: { ...SNUG, x: A.shelf.tight[lvs], k: 0.75 } } : {}) } } : A; },
    ground: { height: floorHeight, litter: 'bed', tray: false, foot: (x, z) => hypot(x - TRUNK.x, z - TRUNK.z) < girth(atan2(z - TRUNK.z, x - TRUNK.x), 0) + 0.08 /* 树根伸到这儿了：纸条不往上放 */ },
    dispose() { clear(); if (room.floor && flatGeo) { room.floor.geometry = flatGeo; bedGeo?.dispose(); room.door = null; room.sweep?.(); } if (old) { room.sun.position.copy(old.sun); room.sun.target.position.copy(old.aim); for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) room.sun.shadow.camera[k] = old.cam[k]; room.sun.shadow.camera.updateProjectionMatrix(); scene.fog = old.fog; } for (const g of [still, stage]) g.traverse((q) => { q.geometry?.dispose(); if (q.isInstancedMesh) q.dispose(); }); shade.geometry.dispose(); for (const m of own) { m.map?.dispose(); m.dispose(); } for (const p of lights) p.dispose(); scene.remove(root); if (room.branch) room.branch.visible = true; },
  };
  const fogDay = new Color('#b98a5c'), fogNight = new Color('#2a1c13');
  return api;
}
// 桌上的东西摆哪儿：{ x, y, z, a 朝向, k 多大 }，y 是桌面
const SNUG = { x: -9, y: -0.5, z: 3.8, a: 0.5, k: 0.85 };
export const ANCHORS = {
  wide: { shelf: { x: -10.9, y: -0.5, z: 4.2, a: 0.5, k: 1, near: { 1: -9.55, 2: -9.9 }, tight: { 1: -8.15, 2: -8.3 }, low: SNUG, snug: SNUG }, wall: null, parcel: { x: 1.2, y: -0.5, z: 6.35, a: 0, k: 1 }, scale: { x: 9.6, y: -0.5, z: 4.9, a: -0.35, k: 1 } },
  tall: { shelf: { x: -0.95, y: -0.5, z: 5.95, a: 0.24, k: 0.62, near: { 1: -0.45 } }, wall: null, parcel: { x: 2.5, y: -0.5, z: 6.35, a: 0, k: 1 }, scale: { x: 4.6, y: -0.5, z: 6.4, a: -0.2, k: 0.9 } },
};
