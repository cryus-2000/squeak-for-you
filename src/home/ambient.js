// 屋里的小动静，都从真的事情来：窗口进来一阵风，窗帘先动，小旗和灯跟着晃，光里的灰尘被带着飘，近处的鼠抬头闻一闻；
// 鼠跳上去、钻进去、啃东西，家具跟着颤一下；跑起来踢飞几片垫料，趴下时扑起一点灰。
// 平时很静。不要晃动的人（home.still）这些都不做。整份只多画一次（灰尘），别的都借原来的网格。
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { AIR } from './sway.js';
import { ease, range } from './util.js';

const { sin, cos, exp, min, max, abs, hypot, random, floor, ceil, PI } = Math, TAU = PI * 2;
const PUFFS = 48;
// 每件家具有多活：[一秒晃几下, 多快停, 最多歪多少, 最多压扁多少]。大件只是颤一下，花草最软
const GIVE = {
  millet: [1.9, 0.13, 0.12, 0], flower: [2.1, 0.14, 0.075, 0], bottle: [3.4, 0.16, 0.05, 0], lamp: [3, 0.18, 0.03, 0], chew: [4.6, 0.2, 0.045, 0.02], bowl: [5, 0.26, 0.022, 0], cart: [3.4, 0.2, 0.024, 0.012],
  box: [4.2, 0.22, 0.012, 0.02], bed: [2.9, 0.24, 0, 0.055], pocket: [3, 0.22, 0.01, 0.045], tunnel: [3.3, 0.2, 0.008, 0.035], hammock: [2.2, 0.14, 0.014, 0.008], wheel: [4.4, 0.2, 0.007, 0.006],
  house: [4.6, 0.26, 0.006, 0.008], mushroom: [4, 0.24, 0.008, 0.014], teapot: [4.8, 0.26, 0.006, 0.004], shelf: [4.4, 0.24, 0.008, 0.01], bridge: [4.2, 0.24, 0.006, 0.012],
};
const BUSY = { chew: [0.5, 0.13], nibble: [0.55, 0.3], forage: [0.6, 0.34], smell: [0.3, 0.7], drink: [0.28, 0.2], eat: [0.4, 0.5] }; // 正凑在跟前弄它：颤多大、隔多久

const VERT = `attribute vec3 vel; attribute float born; uniform vec3 uLo, uSize, uFlow, uSun; uniform vec2 uPx; uniform float uT, uNight; uniform vec4 uLamp[3]; varying float vA, vP;
void main() {
  vP = step(0., born); vec3 p = position; float a, r;
  if (born < 0.) { // 一直飘在空中的：只有飘进光柱里才看得见，翻个面闪一下
    vec3 q = fract(position + (uFlow * (.6 + .8 * vel.x) + vec3(sin(uT * (.11 + .1 * vel.y) + vel.z * 40.), sin(uT * (.17 + .1 * vel.z) + vel.x * 40.) * .7, cos(uT * .13 + vel.y * 40.)) * .34) / uSize);
    p = uLo + q * uSize; vec3 e = smoothstep(vec3(0.), vec3(.1), q) * smoothstep(vec3(0.), vec3(.1), 1. - q);
    vec2 g = p.xz - uSun.xz / uSun.y * p.y; float w = .22 * sin(uT * .12), beam = smoothstep(.1, .85, .5 + .5 * sin(g.x * .85 + g.y * .5 + w)) * (.45 + .55 * smoothstep(-.4, .6, sin(g.y * .8 - g.x * .55 - w)));
    float lamp = 0.; for (int i = 0; i < 3; i++) { vec3 d = p - uLamp[i].xyz; lamp += uLamp[i].w * exp(-dot(d, d) * .32); }
    a = e.x * e.y * e.z * (.3 + .7 * pow(abs(sin(uT * (.35 + .5 * vel.y) + vel.x * 60.)), 3.)) * mix(.62 * beam, .6 * min(1., lamp), uNight); r = .011 + .01 * vel.z;
  } else { // 扑起来的一小团
    float t = uT - born, k = t / 1.5; p += vel * (1. - exp(-2.6 * t)) / 2.6; p.y += .05 * t; a = k >= 1. || t < 0. ? 0. : smoothstep(0., .08, k) * (1. - k) * (1. - k) * mix(.3, .2, uNight); r = .1 + .26 * k;
  }
  vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; vA = a; gl_PointSize = max(uPx.y, r * projectionMatrix[1][1] * uPx.x / gl_Position.w); if (a < .01) gl_Position = vec4(9.);
}`;
const FRAG = `uniform vec3 uTint, uChaff; varying float vA, vP; void main() { float d = length(gl_PointCoord - .5) * 2., a = vA * (1. - smoothstep(mix(.2, 0., vP), 1., d)); gl_FragColor = vec4(mix(uTint, uChaff, vP), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor = vec4(gl_FragColor.rgb * a, a * vP); // 光里的灰只加亮；扑起来的灰盖一层，不发光
}`;

export class Ambient {
  constructor(home) {
    this.home = home; this.t = 0; this.gust = 0; this.next = range(5, 9); this.span = 0; this.knock = 0; this.kt = 0; this.near = 0; this.mem = new Map(); this.ruffled = []; this.j = 0; this.called = null; this.flow = new Vector3();
    const n = (this.n = home.lite ? 34 : 84), N = n + PUFFS, P = new Float32Array(N * 3), V = new Float32Array(N * 3), B = new Float32Array(N).fill(-1); for (let i = 0; i < N * 3; i++) { P[i] = random(); V[i] = random(); } for (let i = n; i < N; i++) B[i] = 0;
    const g = new BufferGeometry(); this.pos = new BufferAttribute(P, 3); this.vel = new BufferAttribute(V, 3); this.born = new BufferAttribute(B, 1); g.setAttribute('position', this.pos); g.setAttribute('vel', this.vel); g.setAttribute('born', this.born);
    this.u = { uLo: { value: new Vector3() }, uSize: { value: new Vector3(1, 1, 1) }, uFlow: { value: this.flow }, uSun: { value: new Vector3(0, 1, 0) }, uPx: { value: new Vector2(900, 1.5) }, uT: { value: 10 }, uNight: { value: 0 }, uLamp: { value: [0, 1, 2].map(() => new Vector4(0, -99, 0, 0)) }, uTint: { value: new Color() }, uChaff: { value: new Color() } };
    this.t = 10; this.day = new Color('#fff0cc'); this.dusk = new Color('#ffc684');
    this.dots = new Points(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.dots.frustumCulled = false; this.dots.renderOrder = 6; this.dots.raycast = () => {}; this.dots.visible = !home.still; home.scene.add(this.dots);
  }
  scale(h) { this.u.uPx.value.set(h, max(2.1, h / 430)); } // 画面多高，灰尘的点就多大
  dispose() { this.dots.material.dispose(); this.dots.geometry.dispose(); }

  // —— 风 ——
  breathe(dt) {
    const H = this.home; if ((this.next -= dt) < 0) { this.next = H.night ? range(18, 38) : range(11, 26); this.span = this.len = range(3, 5); this.peak = range(0.3, 0.5) * (H.night ? 0.75 : 1); this.stirred(); }
    let to = 0.035; if (this.span > 0) { this.span = max(0, this.span - dt); const q = 1 - this.span / this.len; to += this.peak * (q < 0.3 ? ease(q / 0.3) : (1 - ease((q - 0.3) / 0.7)) * (1 + 0.2 * sin(q * 17))); } // 来得快，去得慢
    this.gust += (to - this.gust) * min(1, dt * 4); const g = this.gust;
    AIR.value.x = (AIR.value.x + dt * (0.8 + 2.6 * g)) % (TAU * 1000); AIR.value.y = g; this.kt += dt; this.knock *= exp(-dt * 0.9); if (this.knock < 0.002) this.knock = 0; AIR.value.z = this.knock * sin(this.kt * 4.3);
    this.flow.x += dt * (0.05 + 1.2 * max(0, g - 0.035)); this.flow.y -= dt * (0.022 - 0.5 * max(0, g - 0.05)); this.flow.z += dt * 0.7 * max(0, g - 0.03); H.room.air = max(0, g - 0.035) * 0.6;
  }
  // 风进来了：挨着窗口、闲着的一两只抬头闻
  stirred() {
    const H = this.home; if (H.editing || H.reel) return; /* 正放着片子：各有各的戏，不扭头 */ const x = -H.size[0] / 2 - 2, z = -2; let n = 0;
    for (const p of [...H.pets].sort((a, b) => a.c.x - b.c.x)) if (n < 2 && !p.asleep && !p.busy && !p.fond && !p.held && p.rig.group.visible && random() < 0.7) { n++; p.hear(x, z, 1.5, 0.5 + n * 0.5 + random() * 0.4, 1.5 + random()); p.rig.sniff = 1; }
  }
  // 楼晃了一下：吊灯荡一荡。i：只碰着第几盏
  shiver(k = 0.06, i = -1) { if (this.home.still) return; if (this.knock < k) { this.knock = k; this.kt = 0; } AIR.value.w = i; }

  // —— 灰 ——
  puff(x, y, z, n = 4, k = 1) {
    if (this.home.still) return;
    for (let i = 0; i < n; i++) { const j = this.n + (this.j++ % PUFFS), a = random() * TAU, r = range(0.25, 0.8) * k; this.pos.setXYZ(j, x + cos(a) * 0.14 * k, y + 0.05, z + sin(a) * 0.14 * k); this.vel.setXYZ(j, cos(a) * r, range(0.1, 0.5) * k, sin(a) * r); this.born.setX(j, this.t); }
    this.pos.needsUpdate = this.vel.needsUpdate = this.born.needsUpdate = true;
  }
  // 踢起几片垫料。只在铺着垫料的一楼
  scuff(p, dir, k = 1) {
    const H = this.home, R = H.room, u = p.rig.joint[0], x = u.x, z = u.z; if (p.link || H.footing(p.lv, x, z) !== 'bed' || R.door?.(x, z)) return; const s = random() < 0.5 ? 1 : -1, f = p.fwd || { x: 0, z: 1 };
    H.dust(x + f.z * 0.17 * s * p.k, 0.05, z - f.x * 0.17 * s * p.k, f.x * dir, f.z * dir, R.litter.tone, 0.62 * p.k * k);
  }

  // —— 家具 ——  kick：颤一下。dx、dz 往哪边推，tilt、squash 是各自那档的几成
  kick(f, tilt = 1, squash = tilt, dx = 0, dz = 0) {
    if (this.home.still || !f?.group || this.home.editing) return; const q = GIVE[f.key]; if (!q) return;
    let g = f.give; if (!g || g.group !== f.group) { g = f.give = { group: f.group, x: 0, z: 0, s: 0, vx: 0, vz: 0, vs: 0, k: f.group.scale.y }; f.group.rotation.order = 'YXZ'; }
    if (!dx && !dz) { const a = random() * TAU; dx = cos(a); dz = sin(a); } const l = hypot(dx, dz) || 1, c = cos(f.a), n = sin(f.a), X = (dx * c - dz * n) / l, Z = (dx * n + dz * c) / l, w = TAU * q[0];
    g.vx += Z * tilt * q[2] * w; g.vz -= X * tilt * q[2] * w; g.vs -= squash * q[3] * w; g.on = true;
  }
  rest(f) { const g = f.give; if (g.group === f.group) { f.group.rotation.x = f.group.rotation.z = 0; f.group.scale.setScalar(g.k); } g.on = false; g.x = g.z = g.s = g.vx = g.vz = g.vs = 0; }
  spring(f, dt) {
    const g = f.give; if (!g?.on) return; const q = GIVE[f.key], G = f.group, wind = (f.key === 'millet' || f.key === 'flower') && this.gust > 0.06; if (g.group !== G || this.home.editing) return this.rest(f);
    const w = TAU * q[0], n = ceil(dt / 0.012), h = dt / n; for (let i = 0; i < n; i++) for (const [a, v] of [['x', 'vx'], ['z', 'vz'], ['s', 'vs']]) { g[v] += (-w * w * g[a] - 2 * q[1] * w * g[v]) * h; g[a] += g[v] * h; }
    const m = q[2] * 1.3, s = q[3] * 1.3; g.x = max(-m, min(m, g.x)); g.z = max(-m, min(m, g.z)); g.s = max(-s, min(s * 0.6, g.s));
    if (!wind && abs(g.x) + abs(g.z) + abs(g.s) < 4e-4 && abs(g.vx) + abs(g.vz) + abs(g.vs) < 4e-3) { g.on = false; g.x = g.z = g.s = g.vx = g.vz = g.vs = 0; }
    G.rotation.x = g.x; G.rotation.z = g.z; G.scale.set(g.k * (1 - 0.45 * g.s), g.k * (1 + g.s), g.k * (1 - 0.45 * g.s));
  }
  // 窝里铺的纸巾被拱得动几条
  ruffle(f, n = 4) { if (this.home.still || !f?.pile?.n) return; for (let q = 0; q < n; q++) { const i = floor(random() * f.pile.n); if (!this.ruffled.some((r) => r.f === f && r.i === i) && !f.pile.pop.some((p) => p[0] === i)) this.ruffled.push({ f, i, t: -0.12 * q, m: f.pile }); } }
  rustle(dt) {
    if (!this.ruffled.length) return; const hit = new Set(); for (const r of this.ruffled) { r.t = min(1, r.t + dt * 1.7); if (r.t <= 0) continue; if (r.f.pile !== r.m || r.f.gone || r.i >= r.m.n) { r.t = 1; continue; } r.m.one(r.i, 1 - 0.2 * sin(r.t * PI)); hit.add(r.m); }
    for (const m of hit) m.done(); this.ruffled = this.ruffled.filter((r) => r.t < 1);
  }

  // —— 看着每只鼠 ——  它做了什么，周围就有什么反应
  watch(p, dt) {
    let m = this.mem.get(p); if (!m) this.mem.set(p, (m = { f: null, air: 0, zz: p.asleep, slow: 0, foot: 0, cool: 0, shake: 0, dream: range(4, 14), turn: false }));
    if (!p.rig.group.visible) return; const a = p.action, f = p.inside?.f || null, held = !!a.hang, c = p.shown[2], y = p.link ? p.c.y : p.y0; // 爬坡的脚下是坡道，不是这层的地面
    if (f !== m.f) { // 进去、出来
      const g = f || m.f; if (!g.gone && m.f !== undefined) { this.kick(g, 0.9, f ? 1 : 0.6, c.x - g.x, c.z - g.z); this.ruffle(g, f ? 5 : 3); if (f && g.def?.spots.some((s) => s.act === 'sleep')) this.puff(c.x, c.y + 0.1, c.z, 3, 0.8); } m.f = f;
    }
    const air = held ? 0 : a.air; if (m.air > 0.45 && air < 0.2 && !held) { if (f) this.kick(f, 0.6, 1.1); else { this.puff(c.x, y, c.z, 5, p.k); this.scuff(p, 0.8); this.scuff(p, -0.8); } m.air = 0; } else m.air = held ? 0 : max(air, m.air - dt * 3);
    if (p.asleep !== m.zz) { m.zz = p.asleep; if (f) { this.kick(f, 0.4, 0.7); this.ruffle(f, 2); } m.dream = range(9, 22); }
    if (p.asleep && !p.fond && (m.dream -= dt) < 0) { m.dream = range(9, 26); random() < 0.35 ? p.rig.soft.settle() : p.rig.soft.twitch(); if (f && random() < 0.5) this.ruffle(f, 1); }
    // 跑起来、急停、起步，后脚踢起垫料
    const v = held || p.inside || p.mode === 'wheel' ? 0 : p.pace / p.k, d = v - m.slow; m.slow += d * min(1, dt * 3.4); m.cool -= dt;
    if (m.cool < 0 && v + m.slow > 1) { if (d > 0.8) { this.scuff(p, -1); m.cool = 0.5; } else if (d < -0.75) { this.scuff(p, 1); this.puff(c.x, y, c.z, 2, 0.6 * p.k); m.cool = 0.6; } }
    if (v > 1.75 && (m.foot += p.rig.rate * dt) > 1) { m.foot = -random() * 1.6; this.scuff(p, -0.7, 0.85); }
    // 正凑在跟前啃、喝、翻
    if ((m.shake -= dt) < 0) {
      m.shake = 0.15; const s = p.slot?.f; if (s && p.reachOut && a.mouth && BUSY[p.doing]) { const [k, gap] = BUSY[p.doing]; this.kick(s, k * range(0.5, 1), 0.3, s.x - c.x + range(-0.3, 0.3), s.z - c.z + range(-0.3, 0.3)); m.shake = gap * range(0.7, 1.4); }
      else if (p.mode === 'wheel' && s && p.speed > p.k) { this.kick(s, 0.3 * min(1, p.speed / 3), 0.25); m.shake = 0.24; } else if (f && !p.asleep && p.rig.goalName === 'dig') { this.kick(f, 0.4, 0.4); this.ruffle(f, 1); m.shake = 0.3; }
      else if (v > 0.7 && !p.inside) for (const q of this.soft) if (!p.link && (q.lv || 0) === p.lv && hypot(q.x - p.shown[4].x, q.z - p.shown[4].z) < 0.75 * this.home.unit + 0.3 * p.k) { this.kick(q, 0.35 * min(1.4, v), 0, p.fwd.x, p.fwd.z); m.shake = 0.35; } // 从花草旁边蹭过去
    }
  }

  // —— 你点了一下 ——
  touch(f, px, py) {
    const H = this.home; if (H.editing) return; const e = H.eye(), lamps = H.room.house?.lamps || [];
    for (const [x0, y0, z0, l] of lamps) { const [x, y] = H.screen(new Vector3(x0, y0, z0)); if (hypot(x - px, y - py) < 30) { this.shiver(0.2, l); return; } }
    if (f) { this.kick(f, 1, 1, f.x - e.x, f.z - e.z); this.ruffle(f, 2); H.alert(f.x, f.z, 0.3, f.lv || 0); return; }
    const p = H.onGround(px, py); if (!p) return; const lv = p.lv || 0, [a, b, c, d] = H.span(lv); if (p.x < a || p.x > b || p.z < c || p.z > d) return;
    H.alert(p.x, p.z, 0.4, lv); H.sound?.('rustle', null, 0.22); if (H.still) return; this.puff(p.x, H.yOf(lv), p.z, 5, 0.8); // 拍拍垫料：几片跳起来，近处的转头看
    if (H.footing(lv, p.x, p.z) === 'bed' && H.navs[0].clearance(p.x, p.z) > 0.05) for (let i = 0; i < 3; i++) { const q = i * 2.1 + random(); H.dust(p.x, 0.04, p.z, cos(q) * 0.7, sin(q) * 0.7, H.room.litter.tone, 0.65); }
  }

  update(dt, dim) {
    const H = this.home; this.dots.visible = !H.still; if (H.still) { AIR.value.y = AIR.value.z = 0; for (const f of H.items) if (f.give?.on) this.rest(f); return; } // 玩到一半改成不要晃动：正歪着的摆正
    this.t += dt; this.breathe(dt); this.soft = H.items.filter((f) => f.key === 'millet' || f.key === 'flower');
    if (H.called !== this.called) { this.called = H.called; this.shiver(0.05); } // 敲笼子，灯也跟着晃
    if (!H.editing) for (const p of H.pets) this.watch(p, dt); this.rustle(dt);
    if (this.gust > 0.06) for (const f of this.soft) this.kick(f, this.gust * 2.2 * dt * (1 + sin(this.t * 2.3 + f.x)), 0, 1, 0.3); // 花草被风带着弯
    for (const f of H.items) this.spring(f, dt);
    const u = this.u, [W, D] = H.size, s = H.room.sun; if (!H.flat) { const { LV } = H.plan, wood = H.type === 'wood', a = min(...LV.map((l) => l.rect[0])), b = max(...LV.map((l) => l.rect[1])); if (wood) { const l = H.annex ? 5.5 : 0; u.uLo.value.set(-9 - l, 0, -1.5); u.uSize.value.set(18.5 + l, 8.6, 10.6); } else { u.uLo.value.set(a - 1.5, 0, -1.5); u.uSize.value.set(b - a + 3, max(5, LV[H.plan.up(H.lvs) - 1].y + 1.8), max(5, LV[0].front + 2.5)); } } else { u.uLo.value.set(-W / 2 - 1, 0, H.mid - D / 2 - 0.4); u.uSize.value.set(W + 2.4, 4.6, D + 2.4); }
    u.uSun.value.copy(s.position).sub(s.target.position); u.uT.value = this.t; u.uNight.value = dim; u.uTint.value.lerpColors(this.day, this.dusk, dim); u.uChaff.value.set(0xd9c7a4).multiplyScalar(1 - 0.62 * dim); this.scale(H.renderer.domElement.height);
    if ((this.near -= dt) < 0) { this.near = 1; const L = [...(H.room.house?.lamps || []).map((q, i) => (!H.flat ? q : null)), ...H.items.filter((f) => f.group.userData.lamp).map((f) => [f.x, H.yOf(f.lv) + 0.9, f.z])].filter(Boolean); u.uLamp.value.forEach((v, i) => (L[i] ? v.set(L[i][0], L[i][1], L[i][2], 1) : v.set(0, -99, 0, 0))); }
  }
}
