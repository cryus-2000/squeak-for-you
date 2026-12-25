// 垫料：五种各有各的样子，用久了踩实、发暗、落碎屑，换的时候新的一层从门口那角一路铺过去。
// 颜色和起伏都在着色器里算，平时只多一次绘制；铺的那两三秒里旧的一层还在，再多一次。
import { BoxGeometry, BufferGeometry, Color, DataTexture, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, LinearFilter, MeshStandardMaterial, Object3D, RGFormat, Vector2, Vector4 } from 'three';
import { BEDDING } from '../sim/goods.js';
import { planOf } from './plans/index.js';
import { cast, shapeOf } from './shape.js';
import { canvas } from './textures.js';

const { hypot, sin, cos, min, max, PI, abs, random } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// 自己的一份随机数：同一片跨过贴图边要画两回，两回得一模一样
let seed = 1; const reseed = (n) => { seed = n | 0; }, rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// —— 五种垫料 ——  tones 碎料的颜色，base 底色，draw 在贴图上画一片，bit 立着的那种碎料
const strip = (pts, w) => { const p = [], ix = []; pts.forEach(([x, y, z = 0], i) => { for (const s of [-1, 1]) p.push(x, y, z + s * w); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }); const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };

const oval = (g, l, t, tone, line) => { g.fillStyle = 'rgba(95,60,28,.26)'; g.beginPath(); g.ellipse(1.5, 2.6, l / 2, t / 2, 0, 0, 7); g.fill(); g.fillStyle = tone; g.beginPath(); g.ellipse(0, 0, l / 2, t / 2, 0, 0, 7); g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-l * 0.4, 0); g.lineTo(l * 0.4, 0); g.stroke(); } };
export const KINDS = {
  paper: { // 白纸棉：一小团一小团，软的
    base: '#cdbd9f', tones: ['#e8dac0', '#dccbad', '#efe4cd', '#d2bf9d', '#e4d4b7'], n: 5200, bits: 1,
    draw(g, tone) { const r = 9 + rnd() * 15, q = g.createRadialGradient(-r * 0.15, -r * 0.2, 0, 0, 0, r), k = tone + '00'; q.addColorStop(0, tone); q.addColorStop(0.55, tone + 'd0'); q.addColorStop(1, k); g.fillStyle = 'rgba(128,100,66,.10)'; g.beginPath(); g.ellipse(2, 4, r * 0.8, r * 0.6, 0, 0, 7); g.fill(); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.lineWidth = 1.1; for (let i = 0; i < 5; i++) { const a = rnd() * 6.3, d = r * (0.3 + 0.6 * rnd()); g.strokeStyle = i % 2 ? 'rgba(255,252,242,.55)' : 'rgba(140,110,74,.22)'; g.beginPath(); g.moveTo(cos(a) * d, sin(a) * d); g.quadraticCurveTo(rnd() * 8 - 4, rnd() * 8 - 4, cos(a + 2) * d, sin(a + 2) * d); g.stroke(); } },
    // 撕开的一小团棉絮：几条打着弯的细条缠在一起
    geo() { const p = [], ix = []; for (let k = 0; k < 3; k++) { const c = cos(k * 2.1), n = sin(k * 2.1), m = 4; for (let i = 0; i <= m; i++) { const u = i / m - 0.5, x = u * 0.17 + 0.012 * k, y = 0.012 + 0.052 * cos(u * 3) + 0.012 * sin(u * 14 + k), z = 0.035 * sin(u * 7 + k * 2); for (const s of [-1, 1]) { const Z = z + s * 0.02 * (1 - 1.6 * u * u); p.push(x * c - Z * n, y + s * 0.012 * sin(u * 9 + k), x * n + Z * c); } if (i) { const b = p.length / 3; ix.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); } } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
  },
  aspen: { // 白杨刨花：金黄的小卷
    base: '#cda874', tones: ['#ecd19c', '#dcb87a', '#f4dfb4', '#cba263', '#e6c78e'], n: 9000, bits: 1.05,
    draw(g, tone) { oval(g, 9 + rnd() * 24, 3 + rnd() * 6, tone, 'rgba(160,110,60,.25)'); }, geo: () => strip(Array.from({ length: 9 }, (_, i) => { const u = i / 8 - 0.5, a = u * 8.4; return [sin(a) * 0.036, 0.04 - cos(a) * 0.034, u * 0.13]; }), 0.017),
  },
  hemp: { // 汉麻秆：短短直直的秆芯，草灰色
    base: '#a8976c', tones: ['#d9cda0', '#c8ba88', '#e7ddb8', '#b5a674', '#d0c48f'], n: 8000, bits: 1,
    draw(g, tone) { const l = 14 + rnd() * 30, t = 3.5 + rnd() * 3.5; g.fillStyle = 'rgba(70,55,25,.34)'; g.fillRect(-l / 2 + 1.5, -t / 2 + 2.4, l, t); g.fillStyle = tone; g.fillRect(-l / 2, -t / 2, l, t); g.fillStyle = 'rgba(255,250,220,.35)'; g.fillRect(-l / 2, -t / 2, l, 1.1); },
    geo() { const g = new BoxGeometry(0.2, 0.026, 0.034).toNonIndexed(); g.deleteAttribute('uv'); g.translate(0, 0.02, 0); return g; },
  },
  birch: { // 白桦落叶刨花：大片，红褐里夹着浅的，边上翘
    base: '#8f6138', tones: ['#c98f5c', '#b97a48', '#dfb282', '#a5673a', '#d29f6c'], n: 4600, bits: 0.85,
    draw(g, tone) { const l = 20 + rnd() * 26, t = l * (0.42 + 0.2 * rnd()); g.fillStyle = 'rgba(60,28,8,.34)'; g.beginPath(); g.ellipse(2, 3.5, l / 2, t / 2, 0, 0, 7); g.fill(); g.fillStyle = tone; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(-l * 0.1, -t, l / 2, -t * 0.1); g.quadraticCurveTo(l * 0.05, t * 0.9, -l / 2, 0); g.fill(); g.strokeStyle = 'rgba(95,48,20,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l * 0.45, 0); g.quadraticCurveTo(0, -t * 0.12, l * 0.46, -t * 0.08); g.stroke(); },
    geo() { const n = 6, p = [], ix = []; for (let i = 0; i <= n; i++) { const u = i / n - 0.5, w = 0.062 * (1 - (2 * u) ** 2) ** 0.6 + 0.004; for (const s of [-1, 0, 1]) p.push(u * 0.24, 0.018 + 0.24 * u * u + 0.03 * abs(s), s * w + 0.02 * sin(u * 5)); if (i) for (const s of [0, 1]) { const a = (i - 1) * 3 + s, b = i * 3 + s; ix.push(a, a + 1, b, a + 1, b + 1, b); } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
  },
  chamomile: { // 碎纸卷：折成一节一节的长纸条，几种淡颜色混着
    base: '#cdb48e', tones: ['#f3e3c4', '#dcb67e', '#b4c193', '#e6a488', '#f6ead4', '#e6c998'], n: 3400, bits: 0.8,
    draw(g, tone) { const l = 40 + rnd() * 40, k = 8, t = 6; for (const [c, o] of [['rgba(90,60,30,.3)', 3], [tone, 0]]) { g.strokeStyle = c; g.lineWidth = t; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i <= k; i++) g.lineTo((i / k - 0.5) * l + o * 0.5, (i % 2 ? 3 : -3) + o); g.stroke(); } g.strokeStyle = 'rgba(120,85,50,.25)'; g.lineWidth = 1; for (let i = 1; i < k; i++) { const x = (i / k - 0.5) * l, y = i % 2 ? 3 : -3; g.beginPath(); g.moveTo(x, y - t / 2); g.lineTo(x, y + t / 2); g.stroke(); } },
    geo: () => strip(Array.from({ length: 9 }, (_, i) => { const u = i / 8 - 0.5; return [u * 0.42, 0.012 + (i % 2 ? 0.06 : 0), 0.06 * sin(u * 5)]; }), 0.027),
  },
};
const maps = {};
const skin = (key) => (maps[key] ||= (() => {
  const K = KINDS[key];
  return canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = K.base; g.fillRect(0, 0, w, h); const E = 46;
    for (let i = 0; i < K.n; i++) { reseed(i * 31 + key.length * 7001); const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, tone = K.tones[(rnd() * K.tones.length) | 0], at = seed; for (const ox of [0, x > w - E ? -w : x < E ? w : null]) for (const oy of [0, y > h - E ? -h : y < E ? h : null]) { if (ox === null || oy === null) continue; seed = at; g.setTransform(cos(a), sin(a), -sin(a), cos(a), x + ox, y + oy); K.draw(g, tone); } }
  });
})());

// —— 旧在哪儿、铺到哪儿 ——  几种材质共用这一段
const HEAD = `uniform vec4 uRect; uniform sampler2D uWear; uniform vec2 uFrom; uniform float uWave, uDirt, uDirt0;
float lvFront(vec2 p) { float d = distance(p, uFrom) + .42 * sin(p.x * 1.7 + p.y * .9) + .3 * sin(p.y * 2.3 - p.x * 1.1); return smoothstep(0., 1.5, uWave - d); }
float lvOpen(vec2 p) { return 1. - smoothstep(.35, .65, textureLod(uWear, (p - uRect.xy) / uRect.zw, 0.).g); } // 压在家具底板下面的是 0
float lvPatch(vec2 p, float dirt) { float w = textureLod(uWear, (p - uRect.xy) / uRect.zw, 0.).r; return smoothstep(.98 - w * .86, 1.34 - w * .86, dirt + .1); }
`;
const CLEAR = 1e3;

export function createLitter(room, home, lite) {
  const [W, D] = home.size, mid = home.mid || 0, wave = { uFrom: { value: new Vector2(W / 2 + 0.6, mid + D / 2 + 0.6) }, uDirt: { value: 0 }, uDirt0: { value: 0 } }, fronts = Array.from({ length: max(3, planOf(room.type).most) }, () => ({ value: CLEAR })), decks = [];
  const deck = (lv) => (decks[lv] ||= (() => { const nx = 96, nz = 64, t = new DataTexture(new Uint8Array(nx * nz * 2), nx, nz, RGFormat); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return { nx, nz, tex: { value: t }, rect: { value: new Vector4(-W / 2, mid - D / 2, W, D) } }; })());
  const bind = (s, lv, more = {}) => Object.assign(s.uniforms, wave, { uWave: fronts[lv], uWear: deck(lv).tex, uRect: deck(lv).rect }, more);
  const std = (o) => new MeshStandardMaterial({ roughness: 1, ...o });

  // 地面：新旧两张贴图，浪头过去就换
  const floor = std(), old = { value: null }, S = room.shavings, base = S.count, curls = S.instanceMatrix;
  floor.onBeforeCompile = (s) => {
    bind(s, 0, { uOld: old });
    s.vertexShader = 'varying vec2 vLv;\n' + HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLv = position.xz; float f0 = lvFront(vLv); transformed.y += .36 * f0 * (1. - f0) * lvOpen(vLv) - .016 * mix(lvPatch(vLv, uDirt0), lvPatch(vLv, uDirt), f0);`);
    s.fragmentShader = 'varying vec2 vLv; uniform sampler2D uOld;\n' + HEAD + s.fragmentShader.replace('#include <map_fragment>', `
      float f0 = smoothstep(.3, .62, lvFront(vLv)); vec3 c1 = texture2D(map, vMapUv).rgb, m1 = textureLod(map, vMapUv, 6.).rgb;
      if (f0 < 1.) { c1 = mix(texture2D(uOld, vMapUv).rgb, c1, f0); m1 = mix(textureLod(uOld, vMapUv, 6.).rgb, m1, f0); }
      float dt0 = mix(uDirt0, uDirt, f0), pt = lvPatch(vLv, dt0);
      diffuseColor.rgb *= mix(c1, m1, .5 * pt) * mix(vec3(1.), vec3(.64, .54, .45), pt * .85) * mix(vec3(1.), vec3(.9, .86, .78), dt0);`);
  };
  room.floor.material.map?.dispose(); room.floor.material.dispose(); room.floor.material = floor;
  { const uv = room.floor.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 4.2, uv.getY(i) * D / 4.2); }
  // 上面立着的碎料：旧地方踩扁、发暗；浪头过去时新的一片片立起来
  const chips = (gone) => { const m = std({ side: DoubleSide }), is = { value: gone ? 1 : 0 }; m.onBeforeCompile = (s) => {
    bind(s, 0, { uGone: is });
    s.vertexShader = 'uniform float uGone;\n' + HEAD + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vec2 at = instanceMatrix[3].xz; float f0 = lvFront(at), pt = lvPatch(at, mix(uDirt, uDirt0, uGone)); vColor.rgb *= mix(vec3(1.), vec3(.66, .56, .47), pt * .8);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed *= mix(smoothstep(.25, .8, f0), 1. - smoothstep(.1, .5, f0), uGone) * (1.12 - .2 * pt) * lvOpen(at); transformed.y *= 1. - .72 * pt; transformed.y += .5 * f0 * (1. - f0);`);
  }; return m; };
  const fresh = chips(false), stale = chips(true); S.material.dispose(); S.material = fresh;
  let kind = null, before = null, t = -1, span = 0, dirt = null, navs = null, crumbs = [], litterAt = -1, next = 0;

  // 楼上的绒布、格子布：落灰、压出印子；换的时候像抖开的床单，一道浪过去就干净了
  const cloth = (m, lv) => { const dyed = m.onBeforeCompile, id = m.customProgramCacheKey(); m.onBeforeCompile = (s) => {
    bind(s, lv);
    s.vertexShader = 'varying vec2 vLv; varying float vUp;\n' + HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLv = position.xz; vUp = step(position.x, 7.61) * step(uRect.x - .1, position.x); float f0 = lvFront(vLv); transformed.y += .42 * f0 * (1. - f0) * vUp;`);
    s.fragmentShader = 'varying vec2 vLv; varying float vUp;\n' + HEAD + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float f0 = lvFront(vLv), pt = lvPatch(vLv, mix(uDirt0, uDirt, f0) * .92) * vUp; diffuseColor.rgb *= mix(vec3(1.), vec3(.72, .63, .52), pt * .7) * (1. + .5 * f0 * (1. - f0) * vUp);`);
    dyed.call(m, s); // 换花样的那段（looks.js）写在上面这段的前面
  }; m.customProgramCacheKey = () => id + 'cloth'; };
  floor.customProgramCacheKey = () => 'litter'; fresh.customProgramCacheKey = stale.customProgramCacheKey = () => 'chips';

  function dress(m, key) { // 换上这一种的形状和颜色
    const K = KINDS[key], c = new Color(), a = m.instanceColor.array; m.geometry.dispose(); m.geometry = K.geo(); reseed(41); for (let i = 0; i < base; i++) { c.set(K.tones[(rnd() * K.tones.length) | 0]).toArray(a, i * 3); } m.instanceColor.needsUpdate = true; m.count = (base * K.bits) | 0;
  }
  const settle = () => { t = -1; for (const f of fronts) f.value = CLEAR; if (before) { room.group.remove(before); before.geometry.dispose(); before.dispose(); before = null; } old.value = floor.map; wave.uDirt0.value = wave.uDirt.value; litterAt = -1; };
  function roll(key, was, now) { // 从 kind 铺成 key；was 旧的有多脏
    if (before) settle();
    if (kind) { before = new InstancedMesh(KINDS[kind].geo(), stale, base); before.instanceMatrix = curls; before.instanceColor = S.instanceColor.clone(); before.count = S.count; before.receiveShadow = true; before.frustumCulled = false; room.group.add(before); }
    old.value = floor.map; lay(key); wave.uDirt0.value = was; wave.uDirt.value = now; t = 0; span = hypot(W + 0.6, D + 0.6) + 2.6;
  }
  function lay(key) { kind = key; const had = floor.map; floor.map = skin(key); old.value ||= floor.map; if (!had) floor.needsUpdate = true; dress(S, key); }

  // 有底的家具：底下的垫料压着，不能从地板里冒出来
  const SOLE = { pocket: 0.8, mushroom: 0.8, teapot: 0.8, house: 1, box: 1, bowl: 0.8, bed: 0.8, sand: 1, dig: 1, stone: 0.85, peas: 0.85 };
  // 摆着的小地毯没有占地的方块，照它真的轮廓压；边上那一圈碎料往里探，也收掉
  const rugOver = (h, lv) => { const L = h.on(lv).filter((f) => f.key === 'rug' && f.group?.children?.length); return (x, z) => L.some((f) => { const d = hypot(f.x - x, f.z - z), k = max(0, d - 0.09) / (d || 1), a = h.footprint(f); if (abs(x - f.x) > a.w + 0.2 || abs(z - f.z) > a.d + 0.2) return false; const [p, q] = h.local(f, f.x + (x - f.x) * k, f.z + (z - f.z) * k); return !!cast(shapeOf(f), p, 0.4, q, 0, -0.42, 0); }); };
  // 哪儿先旧：碗边、水壶底下、窝门口、常走的路，加一点不匀
  let worn = 0;
  function wear(h) {
    worn++;
    for (let lv = 0; lv < h.lvs; lv++) {
      const d = deck(lv), [x0, x1, z0, z1] = h.rect(lv), a = d.tex.value.image.data, rugged = lv ? () => false : rugOver(h, lv), dots = [], soles = h.on(lv).filter((f) => SOLE[f.key]).map((f) => { const [x, z, w, e] = f.def.solids[0], k = SOLE[f.key] * h.unit, c = cos(f.a), n = sin(f.a), u = h.unit; return { x: f.x + (x * c + z * n) * u, z: f.z + (z * c - x * n) * u, c, n, w: w * k, d: e * k }; }); d.rect.value.set(x0, z0, x1 - x0, z1 - z0);
      for (const f of h.on(lv)) for (const s of f.spots) for (const q of [s.from, s.to]) if (q) { const c = cos(f.a), n = sin(f.a), u = h.unit, k = f.key === 'bowl' ? [0.75, 0.9] : f.key === 'bottle' ? [0.7, 1] : [1, 0.62]; const r = k[0]; const [qx, qz] = f.key === 'bowl' || f.key === 'bottle' ? [q[0] * 0.62, q[1] * 0.62] : q; dots.push([f.x + (qx * c + qz * n) * u, f.z + (qz * c - qx * n) * u, 1 / (r * r), k[1]]); }
      for (let j = 0; j < d.nz; j++) for (let i = 0; i < d.nx; i++) {
        const x = x0 + ((i + 0.5) / d.nx) * (x1 - x0), z = z0 + ((j + 0.5) / d.nz) * (z1 - z0), e = min(x - x0, x1 - x, z - z0, z1 - z);
        let v = 0.3 + 0.17 * sin(x * 0.9 + 1.3 * sin(z * 0.8 + lv)) + 0.15 * sin(z * 1.35 + 1.1 * cos(x * 0.7)) + 0.07 * sin(x * 3.1 + z * 2.3) + 0.06 * sin(z * 4.7 - x * 3.9) - 0.12 * smooth(1 - e / 0.5); let q = 0; for (const o of dots) q = max(q, o[3] * Math.exp(-((x - o[0]) ** 2 + (z - o[1]) ** 2) * o[2])); v = max(v, q * (0.86 + 0.5 * (v - 0.3)) + 0.25 * v);
        const o = (j * d.nx + i) * 2; a[o] = clamp(v, 0, 1) * 255; a[o + 1] = (!lv && room.bare?.(x, z)) || rugged(x, z) || soles.some((s) => { const X = x - s.x, Z = z - s.z; return abs(X * s.c - Z * s.n) < s.w && abs(X * s.n + Z * s.c) < s.d; }) ? 255 : 0;
      }
      d.tex.value.needsUpdate = true;
    }
  }

  // —— 碎屑 ——  碗边的粮渣，到处的纸边；楼上是带上去的碎料。越脏越多，铺新的时候被盖住 / 抖掉。葵花籽壳是真吃剩的，归 traces.js
  const O = new Object3D(), KIND = [['#a5713f', 0.055, 0.03, 0.045], ['#c79a5e', 0.05, 0.026, 0.04], ['#efe6d4', 0.17, 0.008, 0.1], ['#d9b98a', 0.12, 0.02, 0.03]];
  function scatter(h) {
    for (const c of crumbs) { room.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh.dispose(); } crumbs = []; reseed(613); const col = new Color();
    for (let lv = 0; lv < h.lvs; lv++) {
      const n = lv ? 26 : lite ? 60 : 96, m = new InstancedMesh(new IcosahedronGeometry(0.62, 0), (room.crumbMat ||= std({ roughness: 0.95 })), n), P = [], [x0, x1, z0, z1] = h.rect(lv), bowl = !lv && h.items.find((f) => f.key === 'bowl'), beds = h.on(lv).filter((f) => f.spots.some((s) => s.act === 'sleep'));
      for (let i = 0; i < n; i++) {
        let x, z, k, hit = false; for (let q = 0; q < 12 && !hit; q++) {
          k = i % 5 < 2 ? 0 : i % 5 === 2 ? 1 : i % 5 === 3 ? 2 : 3; if (!lv && k === 3) k = 2; const a = rnd() * PI * 2;
          if (bowl && k < 2 && rnd() < 0.75) { const r = (0.6 + 0.95 * rnd() ** 1.6) * h.unit; x = bowl.x + sin(a) * r; z = bowl.z + cos(a) * r; } else if (beds.length && rnd() < 0.4) { const f = beds[(rnd() * beds.length) | 0], b = h.footprint(f), r = 0.3 + rnd() * 0.7; x = f.x + sin(a) * (b.w + r); z = f.z + cos(a) * (b.d + r); } else { x = x0 + 0.2 + rnd() * (x1 - x0 - 0.4); z = z0 + 0.2 + rnd() * (z1 - z0 - 0.4); }
          hit = x > x0 + 0.12 && x < x1 - 0.12 && z > z0 + 0.12 && z < z1 - 0.12 && h.navs[lv].clearance(x, z) > 0.06 && !(!lv && room.bare?.(x, z)) && !(h.lvs > 1 && h.inKeep(lv, x, z));
        }
        const [c, w, y, d] = KIND[k], s = (0.75 + rnd() * 0.6) * (0.5 + 0.5 * h.unit); P.push({ x, z, ok: hit, a: rnd() * 6.3, b: (rnd() - 0.5) * 0.5, w: w * s, h: y * s, d: d * s * (0.7 + rnd() * 0.6), at: 0.1 + 0.72 * ((i * 0.618) % 1) }); m.setColorAt(i, col.set(c).multiplyScalar(0.86 + rnd() * 0.26));
      }
      m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; room.group.add(m); crumbs.push({ mesh: m, P, lv });
    }
    litterAt = -1;
  }
  const front = (x, z, lv) => { const { x: X, y: Z } = wave.uFrom.value, d = hypot(x - X, z - Z) + 0.42 * sin(x * 1.7 + z * 0.9) + 0.3 * sin(z * 2.3 - x * 1.1); return smooth((fronts[lv].value - d) / 1.5); };
  function strew() {
    for (const { mesh, P, lv } of crumbs) { let any = false; P.forEach((p, i) => { const f = t < 0 ? 1 : front(p.x, p.z, lv), k = p.ok ? max(clamp((wave.uDirt.value - p.at) / 0.07, 0, 1) * smooth(f * 2 - 1), clamp((wave.uDirt0.value - p.at) / 0.07, 0, 1) * (1 - smooth(f * 2.4))) : 0; any ||= k > 0; O.position.set(p.x, (lv ? 0.012 : 0.012 - 0.02) + p.h / 2 + 0.3 * f * (1 - f), p.z); O.rotation.set(p.b, p.a, p.b * 0.6); O.scale.set(p.w * k, p.h * k, p.d * k); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); }); mesh.instanceMatrix.needsUpdate = true; mesh.userData.any = any; }
  }

  return {
    cloth, remap() { navs = null; }, get kind() { return kind; }, get busy() { return t >= 0; }, get tone() { return KINDS[kind || 'aspen'].tones[1]; },
    // 换成哪种。头一回直接摆好；h 有、还没换过垫料时不动
    set(key, still) { if (!KINDS[key]) key = 'aspen'; if (key === kind) return; if (!kind || still || dirt === null) { if (before) settle(); lay(key); old.value = floor.map; return; } roll(key, dirt, dirt); },
    // d：现在有多脏。忽然干净了就是换了垫料
    update(h, d, dt) {
      if (!kind) lay('paper'); if (h.navs !== navs) { navs = h.navs; wear(h); scatter(h); }
      if (dirt === null) { dirt = d; wave.uDirt.value = wave.uDirt0.value = d; }
      if (d < dirt - 0.05) { if (h.still) { dirt = d; settle(); wave.uDirt.value = wave.uDirt0.value = d; } else { if (t < 0 || t > 0.4) roll(kind, dirt, d); else wave.uDirt.value = d; dirt = d; h.freshened?.(); } }
      else { dirt = d; wave.uDirt.value = d; if (t < 0) wave.uDirt0.value = d; }
      if (t >= 0) {
        t += dt; const R = 1 + t * t * 1.4 + 5.2 * t; fronts.forEach((f, i) => (f.value = R - i * 3.2)); if (R > span + (h.lvs - 1) * 3.2) settle();
        next -= dt; if (t >= 0 && next < 0 && room.floor.visible) { next = 0.03; const a = PI + random() * (PI / 2), { x, y } = wave.uFrom.value, r = R - 0.7, X = x + cos(a) * r, Z = y + sin(a) * r; if (abs(X) < W / 2 - 0.2 && abs(Z - mid) < D / 2 - 0.2 && h.navs[0].clearance(X, Z) > 0.15 && !h.pets.some((p) => p.rig.group.visible && !p.lv && !(p.link && p.c.y > 0.6) && hypot(p.c.x - X, p.c.z - Z) < 1.1 * p.k)) h.dust(X, 0.08, Z, cos(a) * 0.7, sin(a) * 0.7, KINDS[kind].tones[(random() * 4) | 0], h.unit); }
      }
      if (t >= 0 || abs(litterAt - d) > 0.004) { litterAt = d; strew(); }
      for (const c of crumbs) { c.mesh.visible = c.mesh.userData.any && (!c.lv || (c.lv < h.lvs && room.house?.seen(c.lv) !== false)); c.mesh.position.y = c.lv ? h.yOf(c.lv) + (room.house?.rise(c.lv) || 0) : 0; }
    },
    // 这儿的碎料露着几成（压在家具、毯子底下的是 0）；worn 变了就是重新量过
    get worn() { return worn; }, shown(x, z) { const d = deck(0), a = d.tex.value.image.data, r = d.rect.value, u = clamp(((x - r.x) / r.z) * d.nx - 0.5, 0, d.nx - 1.001), v = clamp(((z - r.y) / r.w) * d.nz - 0.5, 0, d.nz - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, A = (m, n) => a[(n * d.nx + m) * 2 + 1], g = ((A(i, j) * (1 - p) + A(i + 1, j) * p) * (1 - q) + (A(i, j + 1) * (1 - p) + A(i + 1, j + 1) * p) * q) / 255; return 1 - smooth((g - 0.35) / 0.3); },
    front, get fronts() { return fronts; },
    dispose() { for (const d of decks) d?.tex.value.dispose(); fresh.dispose(); stale.dispose(); },
  };
}

// —— 加在小窝上 ——
export const bedding = {
  setBedding(key) { this.deep = ['hemp', 'birch', 'chamomile'].includes(key); if (BEDDING.some((q) => q.key === key)) this.room.setBedding(key, this.still || (!this.live && !this.editing)); },
  // 刚铺好：浪头经过谁，谁抬头看一眼；铺完有一两只跑去刨新垫料
  freshened() {
    if (this.editing) return; this.sound?.('rustle', null, 0.6); const L = this.room.litter;
    for (const p of this.pets) if (!p.asleep) { const d = hypot(p.c.x - this.span(0)[1], p.c.z - this.span(0)[3]); p.hear(this.span(0)[1], this.span(0)[3], 0.15, d / 7.2 * 0.6, 1.5); }
    for (let i = 0; i < (this.data.solo ? 1 : 2); i++) this.later.push([this.time + 3.1 + i * 0.9, () => { if (this.editing || L.busy) return; const p = this.pets.filter((q) => q.free && !q.lv).sort((a, b) => (b.pet.likes.dig || 0) * random() - (a.pet.likes.dig || 0) * random())[0]; if (p) p.interrupt(p.burrow(), 'burrow'); }]);
  },
};
