// 背后那间虚掉的屋子：一面弧墙、一块地板，一张烘好的图（assets/parlour/ 里有模型和烘法），天色、天气、灯在着色器里配。
// 图是按平方根存的四行：天光、照进来的太阳、夜里的落地灯；第四行是玻璃在哪儿、窗外的样子、从上往下看的地板
import { BackSide, CanvasTexture, CircleGeometry, CylinderGeometry, DataTexture, FrontSide, LinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, TextureLoader, Vector2, Vector4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FX0, FX1, FZ0, FZ1, X0, X1, Y0, Y1 } from '../../assets/parlour/size.js';
import PICTURE from '../../assets/parlour.webp';

const FAR = 60, FLOOR = -9, TOP = -0.5, SWING = 0.4 / FAR, { PI } = Math, f = (x) => x.toFixed(3);
// 几个家共用一张，一直留着
let shared = null; const picture = () => { if (!shared) { shared = { ready: { value: 0 }, map: { value: new DataTexture(new Uint8Array(4), 1, 1) } }; shared.map.value.needsUpdate = true; const t = new TextureLoader().load(PICTURE, () => { shared.map.value = t; shared.ready.value = 1; }); t.generateMipmaps = false; t.minFilter = LinearFilter; } return shared; };

const HEAD = /* glsl */ `
#include <common>
#include <dithering_pars_fragment>
uniform sampler2D map; uniform float dusk, dark, t, ready; uniform vec4 sky; // sky：云 雪 雨 斜阳
varying vec2 at; vec2 u;
vec3 take(vec2 p) { vec3 c = texture2D(map, p).rgb; return c * c; }
// 白天：天光的颜色跟着云走，太阳只在晴天照进来。夜里：一盏落地灯
vec3 byDay(vec3 S, vec3 sun) { return S * .42 * mix(mix(vec3(1.92, 1.86, 1.78), vec3(1.5, 1.6, 1.68), sky.x), vec3(1.72, 1.3, .94), sky.w) + sun * .7 * (1. - min(1., sky.x * 1.7)) * mix(vec3(.62, .54, .42), vec3(1., .54, .22), sky.w); }
vec3 byNight(vec3 S, vec3 lamp) { return lamp * .8 * (1. - .93 * dark) + S * .42 * vec3(.066, .06, .07) * (1. + .7 * sky.y); }
`;
const TAIL = /* glsl */ `
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
}`;
const WALL = HEAD + /* glsl */ `
vec3 row(float n) { return take(vec2(u.x, 1. - (n + clamp(1. - u.y, .0015, .9985)) * .25)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// 一层往下落的：格子里一颗，风一吹歪一点
float falling(vec2 p, vec2 n, vec2 v, vec2 k, float seed) { p = p * n + v * t; p.x += .3 * sin(p.y * .7 + seed); vec2 c = floor(p); float h = hash(c + seed); vec2 d = (fract(p) - .5 - (vec2(h, fract(h * 7.3)) - .5) * .6) * k; return smoothstep(.2, .02, length(d)) * step(.4, h); }
// 雨丝：比窗外的景还虚一点，每一列错开着落
float streak(vec2 p, vec2 n, vec2 v, float seed) { p = p * n + v * t; p.y += 9. * hash(vec2(floor(p.x), seed)); float h = hash(floor(p) + seed); vec2 f = fract(p) - .5; return (1. - smoothstep(0., 1., abs(f.x - (h - .7) * .5) / .32)) * (1. - smoothstep(.08, .5, abs(f.y))) * step(.4, h); }
void main() {
  vec3 c; u = vec2(1. - abs(1. - mod(at.x, 2.)), at.y); // 图外面的翻个面接着铺
  if (ready < .5) c = mix(vec3(.5, .42, .32), vec3(.03, .02, .016), dusk);
  else {
    vec3 S = row(0.), g = take(vec2(u.x * .5, .25 - clamp(1. - u.y, .003, .997) * .125)); float glass = g.r, glow = g.g;
    // 窗外：两扇窗看出去是同一片
    vec2 s = vec2(${f(X0)} + u.x * ${f(X1 - X0)}, ${f(Y0)} + u.y * ${f(Y1 - Y0)}), q = clamp(vec2(s.x > 0. ? (s.x - 38.) / 26. : (s.x + 63.) / 30., (s.y + 3.) / 25.), .01, .99) * .125;
    vec3 o = mix(take(q), take(q + vec2(.125, 0.)), sky.y); float l = dot(o, vec3(.3, .55, .15));
    vec3 out1 = o * mix(vec3(1.5, 1.45, 1.32), vec3(1.7, 1.06, .56), sky.w); out1 = mix(out1, mix(o, vec3(l), .45) * mix(vec3(.86, .93, .95), vec3(1.2, 1.24, 1.3), sky.y), sky.x);
    vec3 out2 = mix(vec3(.016, .028, .07), vec3(.10, .135, .24), l * l * (.45 + .75 * sky.y));
    if (glass > .02) {
      out2 *= 1. - .3 * sky.x * (1. - sky.y); // 阴天、下雨的夜里天更沉
      if (sky.z > .01) { float r = sky.z * (streak(s, vec2(.8, .16), vec2(.12, 3.2), 1.) + .7 * streak(s, vec2(1.2, .22), vec2(.16, 4.2), 4.)); out1 += r * vec3(.15, .165, .175); out2 += r * vec3(.042, .052, .07); }
      if (sky.y > .01) { float f = sky.y * min(1., falling(s, vec2(.42), vec2(.1, .5), vec2(1.), 1.) + .7 * falling(s, vec2(.7), vec2(-.08, .62), vec2(1.), 5.)); out1 = mix(out1, vec3(1.35), f * .8); out2 += f * vec3(.10, .12, .17); }
    }
    vec3 day = byDay(S, row(1.)) + out1 * glass + mix(vec3(.2, .185, .15), vec3(.3, .16, .06), sky.w) * (1. - .55 * sky.x) * glow, night = byNight(S, row(2.)) + out2 * glass + vec3(.006, .01, .024) * glow;
    c = mix(day, night, dusk);
  }` + TAIL;
const GROUND = HEAD + /* glsl */ `
void main() {
  vec3 c; u = 1. - abs(1. - mod(at, 2.)); vec2 q = clamp(u, vec2(.003, .006), vec2(.997, .994)) * vec2(.25, .125);
  if (ready < .5) c = mix(vec3(.2, .13, .08), vec3(.012, .008, .006), dusk);
  else c = mix(mix(byDay(take(q + vec2(.5, .125)), take(q + vec2(.75, .125))) * vec3(.74, .76, .8), vec3(.31, .19, .11), .5) /* 白天往暖里提一点，一层的小窝斜上方不是一块黑角 */, byNight(take(q + vec2(.5, .125)), take(q + vec2(.5, 0.)) * 2.6), dusk); // 比桌面暗一截，才分得出高低` + TAIL;

export function createParlour() {
  const P = picture(), own = [], u = { map: P.map, ready: P.ready, sky: { value: new Vector4() }, dusk: { value: 0 }, dark: { value: 0 }, t: { value: 0 } };
  // 墙总画在最深处：桌子很长，伸到墙那么远也不会被墙切掉
  const paint = (fragmentShader, side) => { const m = new ShaderMaterial({ side, depthWrite: side === FrontSide, dithering: true, uniforms: u, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);' + (side === BackSide ? ' gl_Position.z = gl_Position.w * .99999; }' : ' }'), fragmentShader }); own.push(m); return m; };
  const still = (g, m, order) => { const o = new Mesh(g, m); o.renderOrder = order; o.raycast = () => {}; o.userData.soft = 1; return o; }; // 后画，被窝挡住的地方不用算
  const around = paint(WALL, BackSide), arc = (a, k) => { const g = new CylinderGeometry(FAR, FAR, Y1 - Y0, 96, 1, true, ...a), v = g.attributes.uv; for (let i = 0; i < v.count; i++) v.setX(i, 1 - v.getX(i) * k); g.translate(0, (Y0 + Y1) / 2, 0); return g; };
  const wall = still(arc([PI - X1 / FAR, (X1 - X0) / FAR], 1), around, 1);
  let soft = null, patch = null, floor = null, ring = null, desk = null; const far = [around]; // far：桌子以外的那几样，两个窝一起画的时候只画一家的
  // 桌子的后沿也在焦点外：接着桌面往后再铺一截，一路淡掉。木纹和光都接得上
  // around：四边都铺（只有一层的桌子，能转到背后看）；不写就只有后沿。front 是前沿的 z
  const edge = (mat, x0, x1, z, long = 5, front = null) => {
    if (!soft) { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); for (let i = 0; i <= 8; i++) { const k = i / 8, v = Math.round(255 * k * k * (3 - 2 * k)); q.addColorStop(k, `rgb(${v},${v},${v})`); } g.fillStyle = q; g.fillRect(0, 0, 4, 64); own.push((soft = new CanvasTexture(c))); soft.channel = 1; }
    const side = (w, turn, x, y) => { const g = new PlaneGeometry(w, long, 40, 1); g.setAttribute('uv1', g.attributes.uv.clone()); g.rotateX(-PI / 2); g.translate(0, 0, -long / 2); g.rotateY(turn); g.translate(x, TOP, y); return g; }, mx = (x0 + x1) / 2, L = [side(x1 - x0, 0, mx, z)];
    if (front !== null) { const mz = (z + front) / 2, d = front - z; L.push(side(x1 - x0, PI, mx, front), side(d, PI / 2, x0, mz), side(d, -PI / 2, x1, mz)); } const g = L.length > 1 ? mergeGeometries(L) : L[0]; grainUV(g);
    const m = new MeshStandardMaterial({ map: mat.map, alphaMap: soft, roughness: mat.roughness, transparent: true, depthWrite: false }); own.push(m); far.push(m); const o = still(g, m, -1); o.receiveShadow = true; return o;
  };
  // 从世界里的一处看过去，墙上的画跟着转过一点：沿着桌子走，背后的屋子也慢慢往后退
  const pan = (x, z, at) => { for (const w of [wall, ring]) if (w) w.rotation.y = at * SWING; wall.position.set(x, 0, z); if (desk) for (const w of [ring, floor]) w.position.set(x - desk.position.x, 0, z - desk.position.z); };
  return {
    wall, edge,
    // 只有一层的窝：同一张桌子，往后往下是这间屋子的地板，四面是墙。转到哪边看都有东西。形状照世界里的摆（where.js 的 TABLE），seat 再挪到这个窝底下
    desk(mat, [x0, x1, z0, z1]) {
      const g = slab([x0, x1, z0, z1]), t = new Mesh(g, mat); t.receiveShadow = true;
      const fl = new CircleGeometry(FAR, 72); fl.rotateX(-PI / 2); fl.translate(0, FLOOR, 0); const p = fl.attributes.position, v = fl.attributes.uv; for (let i = 0; i < p.count; i++) v.setXY(i, (p.getX(i) - FX0) / (FX1 - FX0), (-p.getZ(i) - (FAR - FZ1)) / (FZ1 - FZ0));
      const under = paint(GROUND, FrontSide); far.push(under); floor = still(fl, under, 1); ring = still(arc([PI - X1 / FAR, 2 * PI], (2 * PI * FAR) / (X1 - X0)), around, 1);
      t.add(edge(mat, x0, x1, z0, 5, z1)); t.add(floor, ring); return (desk = t);
    },
    // 两个窝一起画的时候：桌子整张只画一家的，另一家只在自己身边盖一片，边上淡掉，影子和灯光才落得下来。reach 往外盖多远，一路伸开就换成了它的桌子
    patch(mat, box) {
      const u = { uBox: { value: new Vector4() }, uReach: { value: new Vector2() } }, m = new MeshStandardMaterial({ map: mat.map, roughness: mat.roughness, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); own.push(m);
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDesk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDesk = (modelMatrix * vec4(position, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDesk; uniform vec4 uBox; uniform vec2 uReach;').replace('#include <alphatest_fragment>', '{ vec2 q = max(max(uBox.xz - vDesk, vDesk - uBox.yw), 0.); diffuseColor.a *= 1. - smoothstep(uReach.x, uReach.x + uReach.y, length(q)); if (diffuseColor.a < .004) discard; }\n#include <alphatest_fragment>'); };
      m.customProgramCacheKey = () => 'desk-patch'; patch = still(slab(box), m, -2); patch.receiveShadow = true; patch.visible = false; patch.reach = u; return patch;
    },
    // 这个窝摆在世界里的 (x, z)：桌子往回挪，窝自己的原点不动
    seat(x, z) { for (const t of [desk, patch]) if (t) { t.position.set(-x, 0, -z); t.updateMatrix(); } pan(0, 0, x); },
    back(on) { for (const m of far) m.visible = on; }, pan,
    // m 见 sky.js 的 mood，d 天黑了多少，t 雨雪走到哪儿
    update(m, d, t) { u.sky.value.set(m.grey, m.snow, m.rain, m.gold); u.dusk.value = d; u.t.value = t % 1000; },
    hush(k) { u.dark.value = k; }, // 屋里那盏灯关掉几成
    dispose() { for (const m of own) m.dispose(); },
  };
}
const slab = ([x0, x1, z0, z1]) => { const g = new PlaneGeometry(x1 - x0, z1 - z0, 8, 8); g.rotateX(-PI / 2); g.translate((x0 + x1) / 2, TOP, (z0 + z1) / 2); grainUV(g); return g; };
// 桌面的木纹：按桌子的尺寸铺，哪一块都对得上
function grainUV(g) { const p = g.attributes.position, v = g.attributes.uv; for (let i = 0; i < p.count; i++) v.setXY(i, p.getX(i) / 139.09 + 0.5, -p.getZ(i) / 116.67 + 0.5); }
