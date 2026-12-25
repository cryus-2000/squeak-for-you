// 前面围板上夹着的小相机：谁想拍就自己过来，闻一闻，伸爪按那颗红按钮，闪一下，把凑在镜头前的脸拍下来。
// 相机支在围板外头，不占地方，谁家的家具都不用挪。照片是真画面：在镜头那儿另画一小张，像素慢慢取，不等它。存照片的事在 ui/photos.js。
// 位置跟着“扒围板”的站位走（lean.js 的 boardSpot、decks.js 的 railSpot）：占一个站位，两边的照样能扒。
import { AdditiveBlending, CanvasTexture, Group, PerspectiveCamera, SRGBColorSpace, Sprite, SpriteMaterial, Vector3, WebGLRenderTarget } from 'three';
import { Bits, ball, block, ring, rod } from './bits.js';
import { RAIL } from './decks.js';
import { kindOf } from './lean.js';
import { PETS } from '../pets.js';
import { clamp, ease, range, wrap } from './util.js';

const { PI, sin, cos, min, max, abs, random, hypot, tan } = Math;
// 围板高的那两家，按钮底下贴着围板垫一小块木头：半宽、多深、多高。栗子个子最小，踩上去刚好够得着
export const STEP = { w: 0.5, d: 1.06, h: 0.24 };
export const SHOT = 768, PATIENCE = 15; // 照片边长；走过来最多花几秒，不然一直占着
const NEED = 0.424 + 0.06, OUT = 1.12, UPON = 0.42, BTN = 0.44, BY = 0.05; // 站得下要多宽；镜头离围板多远、比横木高多少；按钮偏右多少（再近就戳进它胸口、胳肢窝里了）
// 每种房子夹在哪儿：横着的位置，头一个站不下再看后一个
const PLACE = { wood: [3.1, 0.6, -1.9], book: [1.4, -5], green: [1.8, -4.4], tree: [1.8, 0.4, 3.1], van: [2.4, -1.4] };

// —— 谁爱拍、拍成什么样 ——  good 好好的 / blur 糊了 / ears 只有耳朵 / half 半张脸 / blink 闭着眼 / nose 一个大鼻子
const EVEN = { good: 6, blur: 1, ears: 1, half: 0.8, blink: 1, nose: 0.8 };
const LOVE = { 0: 1, 1: 1, 2: 0.45, 3: 1.2, 4: 0.9, 5: 2.8, 6: 0.7, 7: 0.7, 8: 1.6 };
const LUCK = {
  0: { good: 8, nose: 1 }, 1: { good: 4, nose: 4, blur: 1 }, 2: { half: 8, good: 1, blink: 1 }, 3: { blur: 4, good: 4, ears: 1 }, 4: { good: 7, blink: 2 },
  5: { good: 9, nose: 1, blink: 1 }, 6: { good: 5, half: 1, ears: 2 }, 7: { good: 4, ears: 2, nose: 3 }, 8: { good: 4, ears: 2, nose: 2, blur: 1 },
};
export const luck = (i, r = random()) => { const m = LUCK[i] || EVEN; r *= Object.values(m).reduce((a, b) => a + b, 0); for (const k in m) if ((r -= m[k]) < 0) return k; return 'good'; };

function build(bz) { // bz：按钮在横木里外的哪儿
  // 原点在横木里侧面的上沿，+z 朝外，镜头朝里
  const g = new Group(), rig = new Group(), b = new Bits(), h = new Bits(), k = new Bits(), cream = '#f6ead2', coral = '#d9805f', wood = '#c99a63', dark = '#4a3428', brass = '#d2ab63';
  // 夹子：骑在横木上，外头一只小木钳
  b.add(block(0.27, 0.05, 0.33 - bz, 0.02), wood, [BTN, 0.02, 0.045 + bz / 2]); b.add(block(0.2, 0.2, 0.05, 0.015), wood, [BTN, -0.07, 0.215]); b.as('glaze', () => { b.add(rod(14), brass, [BTN, -0.1, 0.27], [PI / 2, 0, 0], [0.035, 0.08, 0.035]); b.add(ball(12, 8), brass, [BTN, -0.1, 0.32], [0, 0, 0], 0.045); b.add(ring(0.16, 8, 24), brass, [BTN, 0.047, bz], [PI / 2, 0, 0], 0.1);
    b.tube([[BTN, 0, 0.23], [BTN + 0.02, -0.03, 0.42], [BTN - 0.06, -0.02, 0.78], [0.16, 0.04, OUT + 0.02], [0.02, 0.14, OUT + 0.05], [0, 0.27, OUT + 0.03]], 0.021, brass, 36, 8); });
  k.as('glaze', () => { k.add(rod(20, 0.9), '#c8523c', [0, 0.022, 0], [0, 0, 0], [0.087, 0.045, 0.087], 0.2); k.add(ball(18, 8), '#d4604a', [0, 0.046, 0], [0, 0, 0], [0.078, 0.016, 0.078], 0.1); });
  // 机身：奶白的，中间一道珊瑚色，顶上两只圆耳朵
  h.as('glaze', () => {
    h.add(block(0.5, 0.33, 0.2, 0.035), cream, [0, 0, 0]); h.add(block(0.505, 0.1, 0.206, 0.02), coral, [0, -0.035, 0]);
    h.add(rod(28), '#e9d8b6', [0, -0.01, -0.13], [PI / 2, 0, 0], [0.128, 0.09, 0.128]); h.add(ring(0.12, 8, 28), brass, [0, -0.01, -0.175], [0, 0, 0], 0.11); h.add(rod(24), dark, [0, -0.01, -0.14], [PI / 2, 0, 0], [0.1, 0.085, 0.1]); h.add(ball(18, 10), '#2b2a33', [0, -0.01, -0.175], [0, 0, 0], [0.085, 0.085, 0.03], 0.5); h.add(ball(8, 6), '#ffffff', [0.03, 0.03, -0.203], [0, 0, 0], 0.013);
    h.add(block(0.11, 0.07, 0.03, 0.01), '#fffaf0', [-0.175, 0.105, -0.1]); h.add(rod(12), '#8a6a4b', [0.19, 0.11, -0.1], [PI / 2, 0, 0], [0.024, 0.03, 0.024]);
    for (const s of [-1, 1]) { h.add(ball(16, 10), cream, [s * 0.165, 0.2, 0], [0, 0, 0], [0.085, 0.085, 0.045]); h.add(ball(14, 8), '#eeb0a0', [s * 0.165, 0.2, 0.026], [0, 0, 0], [0.056, 0.056, 0.026]); h.add(ball(14, 8), '#eeb0a0', [s * 0.165, 0.2, -0.026], [0, 0, 0], [0.056, 0.056, 0.026]); }
    // 背面朝着你：一块小屏，旁边印只爪印
    h.add(block(0.25, 0.2, 0.02, 0.008), dark, [-0.07, 0.005, 0.1]); h.add(block(0.215, 0.165, 0.02, 0.006), '#a9c2b4', [-0.07, 0.005, 0.104], [0, 0, 0], 1, 0.3);
    h.add(ball(12, 8), '#fbf3e2', [0.155, -0.045, 0.1], [0, 0, 0], [0.03, 0.025, 0.012]); for (const [x, y] of [[-0.034, 0.03], [-0.012, 0.045], [0.012, 0.045], [0.034, 0.03]]) h.add(ball(8, 6), '#fbf3e2', [0.155 + x, -0.045 + y, 0.1], [0, 0, 0], [0.011, 0.013, 0.01]);
  });
  h.as('lit', () => h.add(ball(8, 6), '#f1845f', [0.215, 0.115, 0.1], [0, 0, 0], 0.012));
  const btn = new Group(); btn.position.set(BTN, BY, bz); btn.add(...k.meshes()); rig.position.set(0, UPON, OUT); rig.add(...h.meshes()); g.add(...b.meshes(), btn, rig); for (const q of [btn, rig]) q.traverse((o) => { o.moves = true; }); /* 按钮会按下去、机身会点头，影子不烤进底图（thrift.js） */ return { g, rig, btn };
}
// 小木垫：三条木板钉在两根横档上，边磨圆了，面上刻一只爪印
function plank() {
  const g = new Group(), b = new Bits(), { w, d, h } = STEP, n = 3, a = (2 * w) / n; for (let i = 0; i < n; i++) b.add(block(a - 0.012, 0.07, d, 0.02), ['#d9b17a', '#d3a76d', '#dcb682'][i], [a * (i + 0.5) - w, h - 0.035, 0]);
  for (const s of [-1, 1]) b.add(block(2 * w - 0.08, h - 0.06, 0.13, 0.02), '#b98a55', [0, (h - 0.06) / 2, s * (d / 2 - 0.13)]);
  b.add(ball(14, 6), '#b07f4b', [0, h - 0.002, 0.09], [0, 0, 0], [0.085, 0.006, 0.07]); for (const [x, z] of [[-0.1, -0.02], [-0.036, -0.066], [0.036, -0.066], [0.1, -0.02]]) b.add(ball(10, 6), '#b07f4b', [x, h - 0.002, z], [0, 0, 0], [0.03, 0.006, 0.036]);
  g.add(...b.meshes()); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return g;
}
let halo; const glowMap = () => { if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,248,230,1)'); q.addColorStop(0.3, 'rgba(255,240,212,.5)'); q.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); halo = new CanvasTexture(c); halo.colorSpace = SRGBColorSpace; return halo; };

export class Snapper {
  constructor(home) {
    this.home = home; const P = home.plan, top = P.edgeOf?.(0) ? { ...RAIL, ...P.rail }.top : P.front?.top ?? 1.135; this.low = top < 0.86; this.bz = 0.045; // 按钮正在横木上头，不往里伸：矮栏杆那几家它是趴在上头的，伸进来就全在它胸口里
    const { g, rig, btn } = build(this.bz); this.root = g; this.head = rig; this.btn = btn; g.visible = false; home.scene.add(g);
    this.high = kindOf(PETS[3], top) === 'glass'; this.step = null; if (this.high) { this.box = plank(); this.box.visible = false; home.scene.add(this.box); this.box.name = 'step'; }
    this.glow = new Sprite(new SpriteMaterial({ map: glowMap(), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); this.glow.position.set(-0.175, 0.105, -0.16); this.glow.scale.setScalar(0.62); this.glow.visible = false; rig.add(this.glow);
    this.mark = { k: 0.6, inert: true }; this.at = this.by = this.due = null; this.press = this.pressTo = this.nod = this.flash = 0; this.look = 0; this.next = range(35, 70); this.lens = new Vector3(); this.pt = new Vector3(); this.cam = new PerspectiveCamera(40, 1, 0.05, 200);
  }
  // 前面那一排站位
  row() {
    const H = this.home; if (H.plan.edgeOf?.(0)) return ((H.rails ||= {})[0] ||= H.railings(0)); if (!H.boards?.[0]) H.pets[0]?.boardSpot(false); return H.boards?.[0];
  }
  // 站位、朝向和那道横木
  stand(i, p, step = this.step) {
    const H = this.home, L = this.row(), [x, , z, h] = L.s.seats[i], nose = p?.nose ?? 1.02;
    if (H.plan.edgeOf?.(0)) { const W = { ...RAIL, ...H.plan.rail }, s = sin(h), c = cos(h), o = nose + 0.14; return { x: x - s * o, z: z - c * o, h, wall: { ...W, x: x - s * W.in, z: z - c * W.in, h, top: H.plan.LV[0].y + W.top } }; }
    const W = { x, z: H.span(0)[3], h: 0, top: 1.135, thick: 0.16, glass: 0.055, ...H.plan.front }; return { x, z: L.s.seats[i][2] - (step ? STEP.d + 0.1 : 0.06) - nose, h: 0, wall: { ...W, x, ...(step && { step }) } };
  }
  // step：垫了小木块的，得站到它后头去，身后还留得出别的鼠过路的地方
  roomy(i, step) { const q = this.stand(i, null, step), n = this.home.navs?.[0] || this.home.nav, s = sin(q.h), c = cos(q.h); return [0, 0.5, 0.9].every((d) => n.clearance(q.x - s * d, q.z - c * d) >= NEED - (d ? 0.04 : 0)) && (!step || ([-0.55, 0, 0.55].every((s) => n.clearance(q.x + s, q.wall.z - STEP.d / 2) > 0.1) && !this.inLane(q.wall.x, q.wall.z - STEP.d / 2))); }
  // 小木块不能垫在上下坡的路上
  inLane(x, z) { const H = this.home, r = H.girth(); return (H.links || []).some((l) => l.from === 0 && l.up.some((p) => p.y < 0.6 && hypot(max(0, abs(p.x - x) - STEP.w), max(0, abs(p.z - z) - STEP.d / 2)) < r)); }
  // 夹在 i 那儿的话，镜头在外头哪儿
  front(i) { const { wall: W } = this.stand(i); return [W.x + sin(W.h) * (OUT - 0.2), W.z + cos(W.h) * (OUT - 0.2)]; }
  // 从 a 跳到 b（都是平面上的点）会不会撞上支在外头的相机，r 是跳的那只有多宽
  bars(a, b, r) { if (this.at === null) return false; const L = this.lens, R = this.root.position; for (let t = 0; t <= 1.001; t += 0.1) for (const u of [0, 0.35, 0.7, 1]) if (hypot(a.x + (b.x - a.x) * t - R.x - (L.x - R.x) * u, a.z + (b.z - a.z) * t - R.z - (L.z - R.z) * u) < r + 0.3) return true; return false; }
  // 家具挪过、楼加过，再看看原来那处还站不站得下
  settle() {
    const L = this.row(), S = L?.s.seats; if (!S?.length) return; const spots = [...new Set((PLACE[this.home.plan.type] || PLACE.wood).map((x) => S.reduce((b, q, i) => (abs(q[0] - x) < abs(S[b][0] - x) ? i : b), 0)))], off = (k) => !this.home.car?.keep(...this.front(k), 0.3) && !this.home.car?.stile.bay(this.front(k)[0]) && !this.home.pantry?.near(...this.front(k), 0.12), x0 = S[spots[0]][0];
    // 不能支在小木车的车道里：车一步也开不出去；也别扎进储物架上那一排罐子里。平常那几处不是摆了家具就是挡着车，就在正面另找一处最近的；都不行，相机先收着
    // 垫得下小木块的地方先挑，哪儿都垫不下才光支一台相机
    const find = (step) => spots.filter((k) => this.roomy(k, step)).find(off) ?? S.map((q, k) => k).filter((k) => abs(S[k][3]) < 0.6 && off(k) && this.roomy(k, step)).sort((a, b) => abs(S[a][0] - x0) - abs(S[b][0] - x0))[0];
    const was = !!this.step; if (was) { this.step = null; this.home.refresh(); } /* 量地方的时候先当没垫，不然自己挡着自己，相机来回换地方 */ const up = this.high ? find(true) : undefined, i = up ?? find(false); this.put(up);
    if (i === this.at && was === !!this.step) return; if (this.at !== null && L.s.taken[this.at] === this.mark) L.s.taken[this.at] = null; this.at = i ?? null; this.root.visible = this.at !== null; if (this.at === null) return;
    const { wall: W } = this.stand(i); this.root.position.set(W.x, W.top, W.z); this.root.rotation.y = W.h; this.root.updateMatrixWorld(true); this.head.localToWorld(this.lens.set(0, -0.01, -0.2)); this.home.renderer.shadowMap.needsUpdate = true;
  }
  // 小木块跟着相机走，是一件挪不动的摆设：别的鼠从旁边绕
  put(i) {
    const H = this.home, { w, d, h } = STEP, x = i === undefined ? null : this.row().s.seats[i][0], z = i === undefined ? null : this.stand(i).wall.z - d / 2 - 0.01; if (!this.box || (x === null && !this.box.visible)) return;
    this.box.visible = x !== null; this.step = x === null ? null : { key: 'step', x, z, a: 0, r: 0, h, w, d: d / 2, spots: [], def: { name: '小木垫', size: [0, 0], solids: [[0, 0, w, d / 2]], spots: [] } }; if (x !== null) this.box.position.set(x, 0, z); H.refresh(); H.renderer.shadowMap.needsUpdate = true;
  }
  near(x, z, r) { return this.at !== null && hypot(this.lens.x - x, this.lens.z - z) < r + 0.3; }
  // p 这会儿能过来拍吗
  // 踮起来爪子搭得上横木的才来：家具摆满了、小木块垫不下的时候，栗子够不着，不叫它白跑一趟
  reach(p) { return kindOf(p.pet, this.stand(this.at, p).wall.top - p.y0 - (this.step?.h || 0)) !== 'glass'; }
  open(p) { const H = this.home; return this.at !== null && !this.by && !p.lv && !p.pet.hamster && this.reach(p) && H.time > this.next && !H.filming && !H.editing && !H.reel && !this.row().s.taken.some((q, i) => q && q !== this.mark && abs(i - this.at) < 2 && q.k + p.k > (i === this.at ? 0 : 1.7)) && H.mayShoot?.() !== false; }
  hold(p) { const L = this.row(), i = this.at, q = this.stand(i, p); this.by = p; L.s.taken[i] = p; p.slot = { f: L.f, s: L.s, seat: L.s.seats[i], i }; return q; }
  // 按钮在世界里哪儿（按靠自己这边一点），down 按下去多深
  button(down = 0) { return this.root.localToWorld(this.pt.set(BTN - 0.05, BY + 0.062 - 0.024 * down, this.bz - 0.01)); }
  shoot(p, how) { this.due = { p, how }; this.nod = 1; if (!this.home.still) this.flash = 1; }

  update(dt) {
    const H = this.home; if ((this.look -= dt) < 0 && !H.editing && !H.folding) { this.look = 0.7; const k = H.items.map((f) => (f.lv ? '' : `${f.key}${f.x},${f.z},${f.r}`)).join() + H.lvs + (H.car?.key || '') + (H.pantry?.key || ''); if (k !== this.key && !this.by) { this.key = k; this.settle(); } }
    if (this.at === null) return; const T = this.row().s.taken; if (this.by && (T[this.at] !== this.by || !H.pets.includes(this.by))) this.by = null; if (!this.by) { T[this.at] ||= this.mark; this.pressTo = 0; }
    if (!this.root.visible) this.root.visible = true;
    this.press += (this.pressTo - this.press) * min(1, dt * 26); this.btn.position.y = BY - 0.024 * this.press;
    if (this.nod > 0 || this.head.rotation.x) { this.nod = max(0, this.nod - dt * 1.6); this.head.rotation.x = H.still ? 0 : 0.07 * sin(this.nod * PI * 3) * this.nod; }
    this.flash = max(0, this.flash - dt / 0.38); this.glow.visible = this.flash > 0; this.glow.material.opacity = 0.7 * ease(this.flash);
  }

  // —— 拍 ——  这一帧都摆好了才画（Home.frame 最后叫）。借用屏幕那一套着色器，不用另编
  expose() {
    const d = this.due; if (!d || !this.home.live) return; this.due = null; const H = this.home, R = H.renderer, c = this.cam, p = d.p, k = p.k, rig = p.rig;
    if (!this.target) { this.target = new WebGLRenderTarget(SHOT, SHOT, { samples: 4, colorSpace: SRGBColorSpace }); this.target.isXRRenderTarget = true; this.target.texture.internalFormat = 'RGBA8'; } // 有这个记号，three 就照着往屏幕上画的样子调色
    aim(c, rig, k, this.lens, d.how); const eyes = bare(rig), all = eyes?.drawRange.count, M = R.shadowMap, was = [M.autoUpdate, M.needsUpdate, H.ring?.visible, R.toneMappingExposure, R.getRenderTarget()], hair = rig.hair?.geometry.instanceCount, thick = rig.uniforms?.thick?.value;
    try {
      rig.detail(900); eyes?.setDrawRange(0, eyes.userData.bare); this.root.visible = false; if (H.ring) H.ring.visible = false; M.autoUpdate = M.needsUpdate = false; R.toneMappingExposure *= 1.06; R.setRenderTarget(this.target); R.render(H.scene, c);
    } catch (e) { console.error(e); return; } finally {
      R.setRenderTarget(was[4]); this.root.visible = true; if (H.ring) H.ring.visible = was[2]; M.autoUpdate = was[0]; M.needsUpdate = was[1]; R.toneMappingExposure = was[3]; if (hair !== undefined) { rig.hair.geometry.instanceCount = hair; rig.uniforms.thick.value = thick; } eyes?.setDrawRange(0, all);
    }
    const px = (this.px ||= new Uint8Array(SHOT * SHOT * 4)); this.took = d.how; const pixels = R.readRenderTargetPixelsAsync(this.target, 0, 0, SHOT, SHOT, px), gl = R.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // three 要等取完才松开这块缓冲，不先松开，这中间画小图的（ui/thumbs.js）就读不出来
    const done = H.snap?.({ pet: p.index, how: d.how, size: SHOT, house: H.plan.type, pixels }); done?.catch?.((e) => console.error(e));
  }
  // 点着了相机吗
  hit(x, y) {
    if (this.at === null || !this.root.visible || this.home.editing || this.home.filming) return false; const v = this.pt, H = this.home, [a, b] = H.screen(this.head.getWorldPosition(v)), [c, d] = H.screen(v.setY(v.y + 0.28)); return hypot(x - a, y - b) < clamp(hypot(c - a, d - b) * 1.15, 16, 60);
  }
  dispose() { this.target?.dispose(); this.glow.material.dispose(); }
}

// 眼睛外头那圈边和那颗白点是给远处看的，凑到镜头前就成了盖在眼睛上的一片褐色、飘在外头的一颗白球。拍照时不画这两样，眼珠自己会反光。
// 头上的小零件并在一份里（rig.js 的 rivets）：1、2 是两只眼睛，里头只有眼珠带清漆。把这两样挪到最后，拍照时少画一截就行
export function bare(rig) {
  const g = rig.headGroup?.children[0]?.children.find((o) => o.geometry?.attributes.hard)?.geometry; if (!g || g.userData.bare) return g; const { part, hard } = g.attributes, I = g.index, on = [], off = [];
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), p = part.getX(a); ((p === 1 || p === 2) && !hard.getY(a) ? off : on).push(a, I.getX(i + 1), I.getX(i + 2)); }
  I.array.set([...on, ...off]); I.needsUpdate = true; g.userData.bare = on.length; return g;
}

// 镜头对着哪儿、取多大一块
const A = new Vector3(), B = new Vector3();
export function aim(c, rig, k, lens, how) {
  const head = rig.joint[4]; rig.mouthPoint(B); A.copy(head).lerp(B, 0.45); A.y += 0.07 * k; c.position.copy(lens); const d = A.distanceTo(lens), px = (lens.z - A.z) / d, pz = -(lens.x - A.x) / d; // 画面的横向
  let tall = 0.98 * k, side = range(-0.03, 0.03), up = range(-0.01, 0.03), roll = range(-0.07, 0.07);
  if (how === 'ears') { up = 0.67 * k; roll = range(-0.12, 0.12); } else if (how === 'half') { side = (random() < 0.5 ? -1 : 1) * 0.42 * k; } else if (how === 'nose') { A.copy(B); tall = 0.5 * k; up = 0.05 * k; } else if (how === 'blur') roll = range(-0.16, 0.16);
  A.x += px * side; A.z += pz * side; A.y += up; c.fov = clamp((2 * Math.atan(tall / 2 / d) * 180) / PI, 18, 78); c.up.set(sin(roll) * px, cos(roll), sin(roll) * pz); c.lookAt(A); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
}

export const poser = {
  snapWants() { const S = this.home.snapper; return S?.open(this) ? { selfie: 0.7 * (LOVE[this.index] ?? 1) } : {}; },
  *selfie(how = luck(this.index)) {
    const S = this.home.snapper; if (!S?.open(this)) return void (yield* this.rear()); const { x, z, h, wall } = S.hold(this), lens = S.lens, still = this.home.still; S.took = null; this.status = '去看看那台小相机'; this.gait = null;
    try {
      let there = false; const by = this.home.time + PATIENCE, late = () => this.home.time > by; for (let n = 0; n < 2 && !there && !late(); n++) { there = (yield* this.goTo(x, z, { speed: 1.5, near: 0.05, tries: 4, until: late })) && (!late() || hypot(x - this.c.x, z - this.c.z) < 0.3); if (!there && !n && !late()) yield* this.wait(range(0.5, 1.2), () => { this.lookAt = lens; }); this.lookAt = null; } if (!there) return; // 路上挤着别的鼠，等一等再走；太久还没到就算了，让给别的
      yield* this.face(h); if (abs(wrap(h - this.h)) > 0.3) return;
      const up = this.climbOn(wall, { sniff: range(0.5, 0.8), wide: 0.155 }); let on = up.next(); this.lean.x0 = 0; this.lean.first = 1; /* 正对着镜头站，右爪先搭上来 */ while (!on.done) on = up.next(yield); const g = this.lean; this.gaze = true;
      const hold = (T, each) => this.wait(T, (t, dt) => { this.lookAt = lens; this.heard = null; /* 拍着照呢，外头有响动也不扭头 */ each?.(t, dt); this.cling(dt); });
      this.status = '凑到小相机跟前闻'; yield* hold(range(0.9, 1.4), (t) => { this.action.sniff = 1; this.rig.lookPitch += 0.012 * sin(t * 6); });
      let q = null; const paw = function* () { for (let t = 0, ok = 0; t < 1.6 && ok < 0.12;) { const dt = yield; t += dt; this.lookAt = lens; this.cling(dt); q = g.hands[1]; ok = q?.on === 'bar' && q.t >= 1 ? ok + dt : 0; } return q?.on === 'bar' && q.t >= 1; }.bind(this); // 右爪搭稳了没有
      if (!(yield* paw())) return void (yield* this.climbOff());
      // 够按钮的时候，身子往那边歪过去一点，胸口也低下来
      let bent = 0; const T0 = g.T; const reach = clamp(0.13 * this.k + 0.5 * max(0, 0.9 - this.k) - this.sideOf(wall, this.c), 0, 0.26); /* 胳膊短的多歪过去一点 */ const lean = (to) => (_, dt) => { const d = (to - bent) * min(1, dt * 10); bent += d; this.c.x += cos(h) * d * reach; this.c.z -= sin(h) * d * reach; g.low += (to - g.low) * min(1, dt * 7); if (S.low) g.T = { ...T0, back: T0.back - 0.13 * bent }; };
      // 伸爪：先搭到按钮上，再按下去；爪子和按钮一起往下走
      this.status = '伸爪去按按钮'; this.action.sniff = 0.5; let hit = false; const back = q.at.clone(), go = (v) => { q.from.copy(q.now); q.at.copy(v); q.t = 1e-3; };
      for (let n = this.index === 8 || random() < 0.2 ? 2 : 1; n--;) { // 有的一下不够，再按一下
        go(S.button()); yield* hold(0.34, lean(1)); if (g.hands[1] !== q) { if (!(yield* paw())) break; back.copy(q.at); go(S.button()); yield* hold(0.3, lean(1)); if (g.hands[1] !== q) break; } // 中间滑脱了，搭好再够一回
        this.say('scale', 0.5); S.pressTo = 1; hit = true; yield* hold(0.18, (t, dt) => { lean(1)(t, dt); q.at.copy(S.button(S.press)); }); S.pressTo = 0; yield* hold(0.12, () => q.at.copy(S.button(S.press))); if (g.hands[1] !== q) break;
      }
      go(back); if (!hit) return void (yield* this.climbOff()); this.status = how === 'half' ? '按完就想走' : '对着镜头看';
      const n = { x: cos(h), z: -sin(h) }, off = new Vector3().copy(lens); yield* hold(how === 'half' ? 0.35 : range(0.6, 0.9), lean(0));
      if (how === 'half') { const e = random() < 0.5 ? -1 : 1; off.x += n.x * e; off.z += n.z * e; yield* hold(0.3, () => { this.lookAt = off; }); }
      if (how === 'blink') { this.shutTo = 1; yield* hold(0.45); } if (how === 'blur') yield* hold(0.2, (t) => { if (!still) this.rig.lookYaw += 0.03 * sin(t * 30); });
      S.shoot(this, how); this.say('coin', 0.18); yield* hold(0.06, () => { if (how === 'half') this.lookAt = off; });
      this.shutTo = 0.85; yield* hold(0.16); this.shutTo = undefined; // 闪得眨一下眼
      if (how !== 'half') { this.status = '看看拍好了没有'; const a = range(0, 6); this.action.sniff = 1; yield* hold(range(1, 2), (t, dt) => { g.tilt = this.rig.tilt += (0.16 * sin(t * 1.6 + a) * min(1, t) - this.rig.tilt) * min(1, dt * 3); }); }
      this.action.sniff = undefined; yield* this.climbOff(); if (S.took) this.tell('selfie', { how });
    } finally { this.shutTo = undefined; if (S.by === this) { S.by = null; S.pressTo = 0; S.next = this.home.time + (S.took ? range(150, 260) : 40); } this.release(); }
  },
};
