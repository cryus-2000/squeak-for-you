// 货架上“换一套”里每一样的小图：用窝里同一份贴图和模型搭一小块样品。sample(部位, 键) → Group；怎么看写在 userData.view 里
import { BoxGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { Bits } from './bits.js';
import { KIT } from './looks.js';
import { gingham, plush, reseed, wood } from './textures.js';

const { PI, sin, cos, min } = Math;
const std = (o) => { const m = new MeshStandardMaterial({ roughness: 0.85, ...o }); m.userData.once = true; return m; };
const put = (g, geo, m, x = 0, y = 0, z = 0, r = [0, 0, 0]) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(...r); g.add(o); return o; };
const span = (geo, u, v, u0 = 0, v0 = 0) => { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u0 + a.getX(i) * u, v0 + a.getY(i) * v); return geo; };
const bits = (g, f) => { const b = new Bits(); f(b); g.add(...b.meshes()); };
// 一种料子：某套的贴图；原木那套现画
const skin = (kind, k, plain) => { if (k === 'oak') { reseed(31); return std({ map: plain() }); } const [id, , tint] = KIT.SKIN[kind](k); return std({ map: KIT.tex(id), color: tint || '#ffffff' }); };

const MAKE = {
  wall(g, k) {
    const m = skin('wall', k, () => wood('#dab086', '#976240', [1, 1], 3)), post = skin('post', k, () => wood('#d3a376', '#8a5636'));
    put(g, span(new PlaneGeometry(2.5, 2.1), 0.86, 0.72), m); for (const s of [-1, 1]) put(g, new BoxGeometry(0.2, 2.3, 0.2), post, s * 1.27, 0, 0.04); for (const s of [-1, 1]) put(g, new BoxGeometry(2.7, 0.18, 0.18), post, 0, s * 1.1, 0.04); return [0.22, 0.12, 1];
  },
  roof(g, k) {
    const m = skin('roof', k, () => wood('#c8745a', '#7f3423', [1, 1], 2)), post = skin('post', k, () => wood('#d3a376', '#8a5636')), P = 0.62, sl = 1.5, n = 4, w = 2.3; m.side = DoubleSide;
    for (const s of [-1, 1]) { const q = new Group(); q.rotation.set(s * P, 0, 0); g.add(q); for (let i = 0; i < n; i++) { const o = put(q, span(new BoxGeometry(w, 0.05, sl / n + 0.1), k === 'oak' ? 1 : 0.62, 1, (i % 2) * 0.0625), m, 0, 0.05, s * (i + 0.5) * (sl / n), [s * 0.1, 0, 0]), a = o.geometry.attributes.uv; if (s < 0) for (let j = 0; j < a.count; j++) a.setY(j, 1 - a.getY(j)); } }
    for (const x of [-1, 1]) for (const s of [-1, 1]) put(g, new BoxGeometry(0.12, 0.16, sl + 0.1), post, x * (w / 2 + 0.02), -sin(P) * sl * 0.5, s * cos(P) * sl * 0.5, [s * P, 0, 0]); put(g, new BoxGeometry(w + 0.16, 0.12, 0.16), post, 0, 0.1, 0);
    if (k === 'snow') { const snow = std({ color: KIT.SNOW, emissive: 0x9fb4cc, emissiveIntensity: 0.12, side: DoubleSide }); for (const s of [-1, 1]) { const q = new Group(); q.position.y = 0.1; q.rotation.y = s > 0 ? 0 : PI; g.add(q); put(q, KIT.drift(w + 0.05, 1.3, 0.12, 0.09, s), snow, 0, 0, 0, [PI / 2 + P, 0, 0]).scale.set(1, 1, -1); } }
    if (k !== 'oak') bits(g, (b) => { b.push(0, 0.16, 0, [0, 0.5, 0], 1); KIT.finial(b, k); b.pop(); }); return [0.7, 0.5, 1];
  },
  floor(g, k) {
    if (k === 'oak') { const m = std({ map: plush('#efdcc0', [2, 1.6]), color: 0xf6ece0, side: DoubleSide }); put(g, new BoxGeometry(2.6, 0.07, 2), m); return [0.35, 1, 0.8]; }
    const na = 96, nr = 5, P = [], U = [], I = []; for (let j = 0; j <= nr + 1; j++) for (let i = 0; i <= na; i++) { const a = (i / na) * PI * 2, r = min(1, j / nr) * KIT.edgeAt(KIT.RUG[k], a); P.push(cos(a) * r, j > nr ? -0.05 : 0, -sin(a) * r); U.push(0.5 + cos(a) * r * 0.488, 0.5 + sin(a) * r * 0.488); if (j <= nr && i < na) { const q = j * (na + 1) + i; I.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
    g.add(KIT.mesh(P, null, U, I, std({ map: KIT.tex('rug.' + k) }), false)); return [0.15, 1, 0.6];
  },
  curtain(g, k) {
    const m = skin('drape', k, () => gingham('#fff4e2', '#d99a80', [1, 1])), [ru, rv] = k === 'oak' ? [4, 5] : KIT.SKIN.drape(k)[1], H = 1.7; m.side = DoubleSide;
    for (const s of [-1, 1]) { const c = span(new PlaneGeometry(1, H, 40, 18), ru, rv), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, t = p.getY(i) / H + 0.5, tie = 1 - 0.5 * Math.exp(-(((t - 0.4) / 0.2) ** 2)) - 0.12 * (1 - t); p.setXYZ(i, s * (1.06 - u * tie), (t - 0.5) * H, 0.055 * sin(u * 21) * (0.4 + 0.6 * tie)); } c.computeVertexNormals(); put(g, c, m); }
    const w = skin('post', k, () => wood('#d3a376', '#8a5636')); put(g, new CylinderGeometry(0.045, 0.045, 2.5, 12), w, 0, H / 2 + 0.02, 0, [0, 0, PI / 2]); for (const s of [-1, 1]) put(g, new SphereGeometry(0.09, 14, 10), w, s * 1.27, H / 2 + 0.02, 0); return [0.12, 0.06, 1];
  },
  light(g, k) {
    const m = k === 'oak' ? std({ color: 0xffe9c4 }) : std({ map: KIT.tex('shade.' + k), side: DoubleSide }); m.emissive.set('#ffb75a'); m.emissiveIntensity = 0.42; if (k !== 'oak') { m.emissiveMap = m.map; m.emissive.set('#fff0cc'); m.emissiveIntensity = 0.3; }
    const dark = std({ color: 0x6b4a30 }), at = (t) => [(t - 0.5) * 1.5, 0.62 - 0.2 * sin(t * PI), 0.05], cols = KIT.GLOW[k];
    put(g, KIT.SHADE[k](), m, 0, -0.14, 0); put(g, new CylinderGeometry(0.012, 0.012, 0.5, 6), dark, 0, 0.34, 0); put(g, new CylinderGeometry(0.09, 0.1, 0.06, 14), std({ color: 0xb68057 }), 0, 0.13, 0);
    bits(g, (b) => b.tube(Array.from({ length: 15 }, (_, i) => at(i / 14)), 0.013, '#8a6a48', 24, 5)); for (let i = 0; i < 5; i++) { const [x, y, z] = at((i + 0.5) / 5), q = new MeshBasicMaterial({ color: new Color(cols[i % cols.length]) }); q.userData.once = true; put(g, KIT.BULB[k](), q, x, y - 0.09, z); } return [0.1, 0.08, 1];
  },
  garland(g, k) {
    const at = (t) => [(t - 0.5) * 2.6, -0.5 * sin(t * PI), 0]; if (k !== 'oak') bits(g, (b) => KIT.string(b, k, at, 2.6, 1, false));
    else { KIT.flags(g, [0xd98a72, 0xf0cf9a, 0x9db08a, 0xf3e6d2].map((color) => std({ color, side: DoubleSide })), at, 5); bits(g, (b) => b.tube(Array.from({ length: 15 }, (_, i) => at(i / 14)), 0.016, '#b08a5a', 24, 5)); } return [0.1, 0.05, 1];
  },
  table(g, k) {
    const m = k === 'oak' ? skin('', k, () => wood('#8f5f38', '#3f2110', [1, 1], 3)) : std({ map: KIT.tex('table.' + k) }), r = k === 'oak' ? 1.6 : 2.7; put(g, new CylinderGeometry(r, r, 0.12, 64), m, 0, -0.06, 0); if (k === 'oak') return [0.35, 0.8, 1]; const a = new CircleGeometry(r, 64), u = a.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.1, u.getY(i) * 1.1); put(g, a, m, 0, 0.005, 0, [-PI / 2, 0, 0]);
    bits(g, (b) => KIT.SET[k](b, false)); return [0.3, 0.42, 1];
  },
};
export function sample(part, k) { const g = new Group(); g.userData.view = MAKE[part](g, k); return g; }
export const listLooks = (THINGS, LOOK) => { for (const part in LOOK) for (const q of LOOK[part].items) THINGS[`look:${part}:${q.k}`] = () => sample(part, q.k); };
