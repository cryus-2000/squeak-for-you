// 玻璃花房的第二间：一道圆拱的玻璃短廊，通到一间小一号的尖拱玻璃房。木框、花砖、玻璃都是大房子那几样，拱也是同一个弧度。尺寸在 plans/green.js 的 WING
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry } from 'three';
import { add, box, cyl, tube } from './furniture.js';
import { Leaves, flowerBox, pot, vine } from './green-props.js';
import { OUT, WALL as T, WING, X, bow } from './plans/green.js';
import { reseed } from './textures.js';
import { strand } from './wing-bits.js';

const { atan2, hypot, sin, cos, PI, abs, round } = Math;
export function porchGreen({ kit, lite }) {
  const { M, white, honey, string, tile, paper, bulb, glass, film, tidy, dress, FAR, NEAR } = kit, { x: [x0, x1], z: [z0, z1], door: dz, half, hall: [h0, h1], spring: S } = WING;
  const L = x0 - 0.08, R = x1 + 0.08, B = z0 - 0.08, F = z1 + 0.04, cx = (x0 + x1) / 2, cz = (B + F) / 2, w = R - L, D = F - B, H = half + 0.12, SK = 0.5, DOOR = 1.15; reseed(4402); // DOOR：门洞和短廊的圆拱从多高起
  const sheet = (g, W, Hh, m, x, y, z, ry = 0) => { const q = new PlaneGeometry(W, Hh), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * W) / 5 + x * 0.13, (uv.getY(i) * Hh) / 5); return film(add(g, q, glass, x, y, z, [0, ry, 0]), m); };
  const floor = (g, a, b, c, d) => { const f = new PlaneGeometry(b - a, d - c); f.rotateX(-PI / 2); const p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (a + b) / 2) / 5, -(p.getZ(i) + (c + d) / 2) / 5); add(g, f, tile, (a + b) / 2, 0.028, (c + d) / 2).castShadow = false; };
  const hoop = (r, x, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - (i / n) * PI; return [x, DOOR + sin(a) * r, dz + cos(a) * r]; });

  // —— 台基 ——  木托盘、一道白边、花砖
  const base = new Group(), P0 = new Leaves(lite);
  box(base, w + 0.34, 0.42, D + 0.34, honey, cx, -0.29, cz); box(base, w + 0.14, 0.12, D + 0.14, white, cx, -0.045, cz); floor(base, x0, x1, z0, z1);
  box(base, h1 - OUT, 0.4, 2 * H + 0.2, honey, (OUT + h1) / 2 - 0.02, -0.3, dz); box(base, h1 - OUT, 0.12, 2 * H + 0.1, white, (OUT + h1) / 2, -0.045, dz); floor(base, OUT, x0, dz - half - 0.06, dz + half + 0.06);
  box(base, 0.26, 0.05, 2 * half + 0.1, white, X + T / 2, 0.011, dz); // 门槛，平的
  flowerBox(base, P0, honey, 13.35, -0.5, F + 0.62, 2.7, { h: 0.5, d: 0.56, tall: 0.36 }); flowerBox(base, P0, honey, 8.66, -0.5, dz + H + 0.42, 1.5, { h: 0.5, d: 0.44, tall: 0.3, tone: ['#fff4e4', '#f6d9cf'] }); P0.mesh(base);

  // —— 框子和玻璃 ——
  const frame = new Group(), P1 = new Leaves(lite), col = (x, z, s, h = S) => box(frame, s, h, s, white, x, h / 2, z);
  for (const x of [L, R]) for (const z of [B, F]) col(x, z, 0.18); for (const x of [x0 + (x1 - x0) / 3, x0 + ((x1 - x0) * 2) / 3]) col(x, B, 0.08); for (const z of [B + D / 3, B + (2 * D) / 3]) col(R, z, 0.08); col(L, (dz + H + F) / 2, 0.08); col(L, (B + dz - H) / 2, 0.08);
  box(frame, w, SK, 0.14, white, cx, SK / 2, B); box(frame, w, 0.07, 0.18, white, cx, SK, B + 0.01); box(frame, 0.14, SK, D, white, R, SK / 2, cz); box(frame, 0.18, 0.07, D, white, R - 0.01, SK, cz);
  sheet(frame, w, S - SK, FAR, cx, (S + SK) / 2, B); sheet(frame, D, S - SK, FAR, R, (S + SK) / 2, cz, PI / 2);
  for (const [a, b] of [[B, dz - H], [dz + H, F]]) { box(frame, 0.12, 0.26, b - a, white, L, 0.1, (a + b) / 2); sheet(frame, b - a, S - 0.24, NEAR, L, (S + 0.24) / 2, (a + b) / 2, PI / 2); }
  { const s = new Shape(), r = H; s.moveTo(-r, S); s.lineTo(-r, DOOR); s.absarc(0, DOOR, r, PI, 0, true); s.lineTo(r, S); s.closePath(); film(add(frame, new ShapeGeometry(s, 16), glass, L, 0, dz, [0, PI / 2, 0]), NEAR); } // 门洞上头那一块
  for (const x of [L, R]) box(frame, 0.17, 0.15, D + 0.1, white, x, S - 0.05, cz); box(frame, w, 0.14, 0.14, white, cx, S - 0.05, B);
  // 前面的窗台：高矮和回廊的护栏一样，前爪才搭得准
  box(frame, w - 0.1, 0.2, 0.12, white, cx, 0.05, z1); box(frame, w - 0.1, 0.045, 0.1, white, cx, 0.8125, z1); for (let i = 1; i < 4; i++) box(frame, 0.065, 0.7, 0.065, white, L + (w * i) / 4, 0.45, z1); { const q = new PlaneGeometry(w - 0.2, 0.62); film(add(frame, q, glass, cx, 0.46, z1), NEAR); }
  // 短廊：两边矮木边、玻璃、圆拱的顶，四道细木圈
  for (const s of [-1, 1]) { const z = dz + s * H, lx = h1 - OUT; box(frame, lx, 0.24, 0.1, white, (OUT + h1) / 2, 0.09, z); box(frame, lx, 0.07, 0.08, white, (OUT + h1) / 2, DOOR, z); sheet(frame, lx, DOOR - 0.2, NEAR, (OUT + h1) / 2, (DOOR + 0.2) / 2, z); }
  { const N = 20, p = [], u = [], ix = [], q = new BufferGeometry(); for (let i = 0; i <= N; i++) { const a = PI - (i / N) * PI; for (const x of [OUT, h1]) { p.push(x, DOOR + sin(a) * H, dz + cos(a) * H); u.push(x / 5, i / N); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('uv', new Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); film(add(frame, q, glass), NEAR); }
  for (const [x, r] of [[OUT - 0.06, 0.07], [8.32, 0.042], [8.98, 0.042], [h1, 0.065]]) tube(frame, [[x, 0, dz - H], [x, DOOR * 0.55, dz - H], ...hoop(H, x), [x, DOOR * 0.55, dz + H], [x, 0, dz + H]], r, white, 60);
  box(frame, h1 - OUT, 0.07, 0.07, white, (OUT + h1) / 2, DOOR + H, dz);
  vine(frame, P1, string, [[h1 - 0.02, 0.03, dz + H + 0.06], [h1 - 0.04, DOOR, dz + H + 0.07], [h1 - 0.1, DOOR + H * 0.75, dz + H * 0.72], [h1 - 0.5, DOOR + H + 0.06, dz + 0.1], [8.75, DOOR + H + 0.05, dz + 0.05]], { step: 0.1, out: [-0.3, 0.2, 0.9], size: 0.17, spread: 0.13, bloom: 0.22, r: 0.02 }); P1.mesh(frame);

  // —— 拱顶 ——  三道尖拱、玻璃、屋脊，后山墙一把小扇子；前面一串灯，中间一盏吊灯
  const top = new Group(), P2 = new Leaves(lite), y = (x) => S + bow(x), clampX = (x) => Math.max(L, Math.min(R, x));
  const rib = (z, W, d) => { const N = 40, s = new Shape(), at = (t, q) => { const x = L + t * w, a = clampX(x - 0.02), b = clampX(x + 0.02), dx = b - a, dy = bow(b) - bow(a), l = hypot(dx, dy); return [x - (dy / l) * q, bow(x) + (dx / l) * q]; }; for (let i = 0; i <= N; i++) { const p = at(i / N, W / 2); i ? s.lineTo(...p) : s.moveTo(...p); } for (let i = N; i >= 0; i--) s.lineTo(...at(i / N, -W / 2)); s.closePath(); add(top, new ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), white, 0, S, z - d / 2); };
  rib(B, 0.17, 0.16); rib(B + D * 0.36, 0.09, 0.08); rib(B + D * 0.69, 0.09, 0.08); rib(F, 0.18, 0.18);
  { const N = 36, p = [], u = [], ix = [], q = new BufferGeometry(); for (let i = 0; i <= N; i++) { const x = L + (w * i) / N; for (const z of [B, F]) { p.push(x, y(x), z); u.push((i / N) * 1.6, z / 5); } if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } q.setAttribute('position', new Float32BufferAttribute(p, 3)); q.setAttribute('uv', new Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); film(add(top, q, glass), NEAR); }
  { const s = new Shape(); s.moveTo(L, 0); for (let i = 0; i <= 32; i++) { const x = L + (w * i) / 32; s.lineTo(x, bow(x)); } s.closePath(); const q = new ShapeGeometry(s), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5 + 0.3); film(add(top, q, glass, 0, S, B), FAR); }
  for (const x of [cx - w * 0.28, cx + w * 0.28]) box(top, 0.08, 0.08, D, white, x, y(x), cz, [0, 0, atan2(bow(x + 0.02) - bow(x - 0.02), 0.04)]); box(top, 0.17, 0.15, D + 0.24, white, cx, y(cx) + 0.06, cz); for (const z of [B, F]) { cyl(top, 0.04, 0.07, 0.24, white, cx, y(cx) + 0.23, z, null, 14); add(top, new SphereGeometry(0.1, 16, 12), white, cx, y(cx) + 0.4, z); }
  { const r = 0.85, arc = Array.from({ length: 25 }, (_, i) => { const a = PI - (i / 24) * PI; return [cx + cos(a) * r, S + sin(a) * r, B]; }); tube(top, arc, 0.036, white, 40); for (const deg of [25, 58, 90, 122, 155]) { const a = (deg * PI) / 180; let q = r; while (q < 4 && abs(cos(a) * q) < w / 2 && sin(a) * q < bow(cx + cos(a) * q)) q += 0.02; box(top, 0.045, q - 0.3, 0.045, white, cx + (cos(a) * (q + 0.3)) / 2, S + (sin(a) * (q + 0.3)) / 2, B, [0, 0, a - PI / 2]); } }
  const lz = 0.7, ly = y(cx) - 0.95; cyl(top, 0.012, 0.012, 0.9, string, cx, ly + 0.55, lz); add(top, dress().shade(), paper, cx, ly, lz).castShadow = false; cyl(top, 0.09, 0.1, 0.06, honey, cx, ly + 0.22, lz);
  const tick = strand(top, { n: lite ? 12 : 17, bulb, cord: string, geo: dress().bulb(), at: (t) => { const x = cx + (t - 0.5) * (w - 0.5); return [x, y(x) - 0.17 - 0.16 * abs(sin(t * 4 * PI)), F + 0.13]; } });
  vine(top, P2, string, [[R - 0.04, 0.06, F + 0.13], [R, S * 0.35, F + 0.12], [R - 0.06, S * 0.7, F + 0.13], [R - 0.03, S, F + 0.12], [R - 0.5, y(R - 0.5) + 0.02, F + 0.11], [R - 1.3, y(R - 1.3) + 0.03, F + 0.1], [cx + 0.5, y(cx + 0.5) + 0.02, F + 0.09]], { step: 0.085, out: [0, 0, 1], bloom: 0.2, spread: 0.2, size: 0.21, r: 0.018 });
  // 后面横梁上垂两盆绿
  for (const [x, k, m] of [[cx - 1.35, 0.9, M.coral], [cx + 1.35, 1, M.ceramic]]) { const z = B + 0.42, py = 1.95; for (const s of [-1, 1]) tube(top, [[x + s * 0.19, py + 0.18, z], [x + s * 0.08, (py + y(x)) / 2 + 0.1, z], [x, y(x), z]], 0.01, string, 10); pot(top, x, py - 0.1, z, 0.22 * k, 0.3, m); for (let i = 0; i < 18; i++) { const u = i * 2.4, r = 0.16 * k; P2.leaf(x + sin(u) * r, py + 0.16, z + cos(u) * r, u, 0.9 + 1.4 * ((i % 5) / 5), 0.3 + 0.1 * (i % 3), 0.5, ['#8fb06a', '#a7c37e', '#7da25a'][i % 3]); } }
  P2.mesh(top);
  return { base: tidy(base), frame: tidy(frame), top: tidy(top), lamp: [cx, ly - 0.3, lz], tick };
}
