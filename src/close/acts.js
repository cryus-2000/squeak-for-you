// 后加的互动：舔酸奶、躲猫猫、站起来、坐小秤、塞颊囊、挠痒痒。
// tick() 只给出“这一刻身体各处要偏多少”，真正摆姿势的还是 pet.js；道具都挂在鼠鼠的 root 上。
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, ExtrudeGeometry, Euler, Group, LatheGeometry, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { aim, CHEST_TURN, fromChest } from './limbs.js';
import { lipTop } from './bedding.js';

const { smoothstep: ss, clamp, damp, lerp } = MathUtils;
const v3 = (...i) => new Vector3(...i);
const std = (color, roughness = 0.7, more = {}) => new MeshStandardMaterial({ color, roughness, ...more });
const BALL = new SphereGeometry(1, 28, 20);
const FACING = 0.525; // 做动作时脸朝的方向
const PLATE = 1.74; // 秤台半径
const PLATE_H = 0.25;
const DISH = 0.44; // 小碟半径
const DISH_H = 0.153;
export const TICKLE = 7.4; // 挠痒痒这一小段多长
// a→b 起来，c→d 落下
const win = (t, a, b, c, d) => ss(t, a, b) * (1 - ss(t, c, d));
// 从 from 跳到 to 的抛物线
const hop = (t, at, long, height, from = 0, to = 0) => {
  const u = clamp((t - at) / long, 0, 1);
  return from + (to - from) * u + 4 * height * u * (1 - u);
};
// 跳的时候身体先抬头后低头，两端都是 0，屁股不会戳进地里
const arch = (t, at, long) => Math.sin(clamp((t - at) / long, 0, 1) * Math.PI * 2);
// 弹一下再停住
const spring = (t, at, speed = 11, damping = 5) => (t < at ? 0 : 1 - Math.exp(-(t - at) * damping) * Math.cos((t - at) * speed));

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 63);
  r.addColorStop(0, 'rgba(82,50,38,.85)');
  r.addColorStop(0.55, 'rgba(82,50,38,.5)');
  r.addColorStop(1, 'rgba(82,50,38,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

// 浅口小碟，底在原点
function makeDish() {
  const g = new Group(), clay = std(0xd08f6e, 0.45, { side: DoubleSide, transparent: true }), glaze = std(0xeec9a8, 0.36, { side: DoubleSide, transparent: true });
  const turn = (p, m) => g.add(new Mesh(new LatheGeometry(p.map((q) => new Vector2(...q)), 56), m));
  turn([[0, 0.004], [0.26, 0.004], [0.285, 0.012], [0.3, 0.03], [0.385, 0.075], [0.432, 0.125], [DISH, 0.142], [0.434, DISH_H]], clay);
  turn([[0.434, DISH_H], [0.422, 0.15], [0.4, 0.118], [0.35, 0.078], [0.28, 0.052], [0, 0.044]], glaze);
  const milk = new Mesh(BALL, std(0xfffbf2, 0.36, { transparent: true }));
  g.add(milk);
  return {
    root: g,
    // 剩多少；返回奶面有多高
    fill(level, alpha) {
      const k = clamp(level, 0, 1), y = 0.05 + 0.065 * k;
      milk.visible = k > 0.02;
      milk.position.y = y - 0.012;
      milk.scale.set(0.2 + 0.19 * Math.sqrt(k), 0.012 + 0.008 * k, 0.2 + 0.19 * Math.sqrt(k));
      clay.opacity = glaze.opacity = milk.material.opacity = alpha;
      return y;
    },
  };
}

function makeCard() {
  // 三折的纸板：中间一面，两边各有一截往看的人这边折，自己就立得住
  const g = new Group(), w = 0.86, r = 0.1, s = new Shape(), side = new Shape();
  s.moveTo(-w, 0);
  s.lineTo(-w, 1);
  s.lineTo(w, 1);
  s.lineTo(w, 0);
  side.moveTo(0, 0);
  side.lineTo(0, 1);
  side.lineTo(0.36 - r, 0.95);
  side.quadraticCurveTo(0.36, 0.94, 0.36, 0.94 - r);
  side.lineTo(0.36, 0);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 262;
  const q = c.getContext('2d');
  q.fillStyle = '#d9ad7d';
  q.fillRect(0, 0, 512, 262);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    q.fillStyle = rnd() < 0.5 ? 'rgba(255,238,208,.16)' : 'rgba(122,78,44,.12)';
    q.fillRect(rnd() * 512, rnd() * 262, 3 + rnd() * 16, 1);
  }
  // 纸板上的小爪印
  q.fillStyle = 'rgba(150,88,56,.62)';
  for (const [x, y, k, a] of [[196, 150, 1, -0.24], [312, 118, 1, 0.2]]) {
    q.save();
    q.translate(x, y);
    q.rotate(a);
    q.scale(k, k);
    q.beginPath();
    q.ellipse(0, 12, 19, 15, 0, 0, 7);
    for (const [dx, dy] of [[-21, -8], [-8, -18], [8, -18], [21, -8]]) {
      q.moveTo(dx + 7, dy);
      q.ellipse(dx, dy, 6.4, 9, 0, 0, 7);
    }
    q.fill();
    q.restore();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  map.repeat.set(0.5 / w, 1);
  map.offset.set(0.5, 0);
  const thick = { depth: 0.04, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 8 }, faces = [std(0xffffff, 0.92, { map, transparent: true }), std(0xc6925f, 0.95, { transparent: true })];
  g.add(new Mesh(new ExtrudeGeometry(s, thick), faces));
  for (const i of [-1, 1]) {
    const m = new Mesh(new ExtrudeGeometry(side, thick), faces);
    m.position.set(i * (w - 0.005), 0, i < 0 ? 0.045 : 0);
    m.rotation.y = i < 0 ? Math.PI + 0.95 : -0.95;
    g.add(m);
  }
  g.fade = (k) => faces.forEach((m) => (m.opacity = k));
  return g;
}

function makeScale(blob) {
  const g = new Group(), body = std(0xf3dcc0, 0.5), top = std(0xfff4e2, 0.42), brass = std(0xd9996a, 0.5);
  const side = [[0, 0.02], [1.62, 0.02], [1.66, 0.05], [1.68, 0.12], [1.66, 0.17]].map((p) => new Vector2(...p));
  const plate = [[1.6, 0.17], [1.7, 0.18], [1.74, 0.205], [1.735, 0.235], [1.7, 0.25], [1.62, 0.246], [0, 0.243]].map((p) => new Vector2(...p));
  g.add(new Mesh(new LatheGeometry(side, 72), body), new Mesh(new LatheGeometry(plate, 72), top));
  const ring = new Mesh(new CylinderGeometry(1.672, 1.672, 0.018, 72, 1, true), brass);
  ring.position.y = 0.165;
  g.add(ring);
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 84;
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const panel = new Group(), frame = new Mesh(new BoxGeometry(1.0, 0.205, 0.1), body), lcd = new Mesh(new PlaneGeometry(0.9, 0.163), new MeshBasicMaterial({ map, transparent: true }));
  for (const m of [body, top, brass]) m.transparent = true;
  frame.position.set(0, 0.113, 1.665);
  lcd.position.set(0, 0.113, 1.7165);
  panel.add(frame, lcd);
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.256;
  g.add(panel, shadow);
  let shown = null;
  return {
    root: g,
    panel,
    shadow,
    fade(k) {
      for (const m of [body, top, brass, lcd.material]) m.opacity = k;
    },
    print(text) {
      if (text === shown) return;
      shown = text;
      const q = c.getContext('2d');
      q.fillStyle = '#e4ecc8';
      q.fillRect(0, 0, 384, 84);
      q.fillStyle = 'rgba(70,84,48,.12)';
      q.fillRect(0, 0, 384, 7);
      q.fillStyle = '#4a4a2c';
      q.textBaseline = 'middle';
      q.textAlign = 'right';
      q.font = '700 70px ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif';
      q.fillText(text, 276, 47);
      q.font = '700 46px ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif';
      q.fillText('g', 330, 50);
      map.needsUpdate = true;
    },
  };
}

export function createActs({ root, spine, front, head, muzzle, hamster, noseZ }) {
  const faceZ = noseZ - 2.069; // 仓鼠脸短多少
  const tall = hamster ? 0.6 : 0.72; // 站直了前半身抬起多少弧度；仓鼠脖子短，再高后背要起褶
  const blob = blobTexture();
  let props = null; // 第一次用到再做
  let size = 1;
  const tongue = new Group(), lick = new Mesh(BALL, std(0xee8a8c, 0.45));
  lick.scale.set(0.058, 0.016, 0.135);
  lick.position.set(0, 0, 0.07);
  tongue.add(lick);
  tongue.position.set(0, 0.478, noseZ - 0.005);
  tongue.visible = false;
  head.add(tongue);

  function build() {
    if (props) return props;
    const dab = new Group(), cream = std(0xfffbf2, 0.4);
    for (const [x, y, z, r] of [[0.016, 0.043, 0.1, 0.05], [0.046, 0.026, 0.104, 0.036], [-0.09, -0.115, 0.075, 0.034]]) {
      const b = new Mesh(BALL, cream);
      b.position.set(x, y, z);
      b.scale.set(r, r * 0.72, r * 0.42);
      dab.add(b);
    }
    muzzle.nose.add(dab);
    const shade = () => {
      const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.014;
      m.renderOrder = -40;
      root.add(m);
      return m;
    };
    const dish = makeDish(), card = makeCard(), scale = makeScale(blob);
    const shell = std(0x5b4f46, 0.55), stripe = std(0xf6e6cd, 0.6), seeds = [];
    for (let i = 0; i < 6; i++) {
      const s = new Group(), a = new Mesh(BALL, shell), b = new Mesh(BALL, stripe);
      a.scale.set(0.06, 0.036, 0.115);
      b.scale.set(0.02, 0.0375, 0.1);
      s.add(a, b);
      seeds.push(s);
    }
    root.add(dish.root, card, scale.root, ...seeds.slice(1));
    front.add(seeds[0]);
    props = { dish, card, scale, seeds, dab, dishShade: shade(), cardShade: shade(), plateShade: shade() };
    hide();
    return props;
  }
  function hide() {
    if (!props) return;
    for (const o of [props.dish.root, props.card, props.scale.root, props.dab, props.dishShade, props.cardShade, props.plateShade, ...props.seeds]) o.visible = false;
  }

  const REST = {
    hold: 0, yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, z: 0, rear: 0, lift: 0, squash: 0, tilt: 0, pitchBody: 0, turn: 0, sniff: 0, jaw: 0,
    squint: 0, wide: 0, look: 0, ears: 0, whiskers: 0, wash: 0, drop: 0, floor: 0, outX: 0, outZ: 0, tongue: 0,
  };
  const out = { ...REST, edge: PLATE, washTime: 0, hands: null };
  const S = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), M = new Matrix4();

  // 镜头在鼠鼠自己坐标里的方位角，夹在脸的左右各 limit 以内
  const viewer = (shift = 0, limit = 0.95) => FACING + clamp(-root.rotation.y - FACING + shift, -limit, limit);
  const heading = (yaw, y) => v3(Math.sin(yaw), y, Math.cos(yaw)).normalize();
  // 摆好姿势以后，脸上某一点会在哪儿（root 坐标）；道具按这个停，不会因为头在动而戳进去
  function settled(p, { pitch = 0, y = 0, z = 0, rear = 0, lift = 0 }) {
    S.makeRotationFromEuler(E.set(pitch, FACING, 0)).setPosition(0, 0.81 + 0.043 + y, 0.54 + z);
    const q = p.clone().sub(v3(0, 0.81, 0.54)).applyMatrix4(S);
    const c = Math.cos(rear), s = Math.sin(rear), a = q.y - 0.25, b = q.z + 0.95;
    return v3(q.x, 0.25 + a * c + b * s + lift, -0.95 + b * c - a * s);
  }
  // root 坐标 → 前半身坐标，给两只手当目标
  function toFront(p) {
    spine.updateMatrix();
    front.updateMatrix();
    M.multiplyMatrices(spine.matrix, front.matrix).invert();
    return p.applyMatrix4(M);
  }
  const MOUTH = v3(0, 0.49, noseZ + 0.02);

  // 手自然垂在胸前（站起来时）
  const tucked = (i, reach, sway = 0) => ({
    goal: fromChest(i * 0.19, -0.2 + sway, 1.36 + faceZ * 0.5), turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.14, -0.5, 0.86), v3(i * 0.1, 0.86, 0.5))), reach, bend: 0.42, fan: 0.08, arc: 0.03,
  });

  const HOP = 0.4;
  const fresh = () => ({ level: 0, phase: 0, side: 1, quiet: 0, want: 0, at: -9, high: 0, way: 1, hops: 0, alone: 0, back: 0 });
  let giggle = fresh();

  const play = {
    // 低头闻闻小碟 → 爪子扶住碟沿 → 一下一下舔 → 抬头咂咂嘴 → 接着舔 → 抹抹嘴。碟子从头到尾不动
    yogurt(t, a, n, ae) {
      const { dish, dishShade, dab } = build();
      const low = win(t, 0.35, 0.85, 3.7, 4.1), pause = win(t, 2.45, 2.68, 2.92, 3.15), sip = win(t, 1.05, 1.2, 2.38, 2.5) + win(t, 3.1, 3.22, 3.57, 3.7);
      const beat = 0.5 - 0.5 * Math.cos((t - 1.05) * Math.PI * 2 * 3.7), down = low * (1 - 0.62 * pause);
      // 碟子放在鼻子底下；窝垫铺着时大个子的碟子搁在垫沿上
      const at = fromChest(0, 0, 2.35 + faceZ * 0.92), base = ae.nest ? lipTop(at.x * size, at.z * size, DISH * 0.9 * size) / size : 0;
      const level = 1 - 0.55 * ss(t, 1.05, 2.5) - 0.4 * ss(t, 3.1, 3.7), alpha = win(t, 0.02, 0.32, 4.95, 5.35) * a;
      at.y = base + 0.008;
      dish.root.visible = dishShade.visible = alpha > 0.01;
      dish.root.position.copy(at);
      const milk = at.y + dish.fill(level, alpha);
      dishShade.position.set(at.x, base + 0.014, at.z);
      dishShade.scale.set(1.25, 1.25, 1);
      dishShade.material.opacity = 0.8 * alpha;
      n.hold = win(t, 0.05, 0.4, 4.9, 5.4);
      n.sniff = win(t, 0.25, 0.45, 0.95, 1.1) + 0.6 * win(t, 4.0, 4.1, 4.2, 4.3);
      // 前半身撑起一点再低头，下巴才不会磕在碟沿上；嘴停在奶面上方一舌头远
      const P = 0.38, R = 0.13, touch = settled(MOUTH, { pitch: P, rear: R }).y;
      n.rear = R * down;
      n.pitch = P * down + 0.045 * sip * beat - 0.06 * pause;
      n.y = (milk + 0.135 - touch) * down - 0.012 * sip * beat;
      n.tongue = sip * Math.max(0, beat * 1.25 - 0.2);
      n.jaw = 0.8 * sip * beat + 0.8 * pause * Math.max(0, Math.sin(t * 30));
      n.squint = 0.42 * down * (1 - pause) + 0.08 * beat * sip;
      n.ears = 0.14 * down - 0.16 * n.sniff;
      n.look = 0.3 * pause;
      const grab = win(t, 0.4, 0.85, 3.78, 4.09);
      n.floor = -0.5 * grab;
      n.hands = [-1, 1].map((i) => ({
        goal: toFront(fromChest(i * 0.4, 0, 2.13 + faceZ * 0.92).setY(at.y + 0.17)),
        turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.3, -0.3, 0.9), v3(i * 0.3, 0.9, 0.3))), reach: grab, bend: 0.5, fan: 0.09, arc: 0.03, low: 0.55 * (1 - 0.5 * pause),
      }));
      n.washTime = 0.3 + (t - 4.1) * 0.82;
      n.wash = win(t, 4.1, 4.4, 4.78, 5.15);
      dab.visible = t > 1.3 && t < 4.9 && a > 0.4;
      dab.scale.setScalar(ss(t, 1.3, 1.9) * (1 - ss(t, 4.5, 4.88)));
    },

    // 纸板推过来 → 一缩，只剩两只耳朵 → 露出眼睛左右看看 → 又缩回去 → 嘿，出来了
    peek(t, a, n, ae) {
      const { card, cardShade } = build();
      const hold = win(t, 0.05, 0.4, 3.45, 3.9), first = ss(t, 0.62, 0.84), half = win(t, 1.62, 1.84, 2.2, 2.32), out1 = ss(t, 2.72, 2.92);
      const down = first * (1 - 0.56 * half) * (1 - out1), pop = out1 * (1 - ss(t, 3.3, 3.75)), bounce = Math.exp(-Math.max(0, t - 2.92) * 5) * Math.sin(Math.max(0, t - 2.92) * 17);
      n.hold = hold;
      n.y = -0.36 * down + 0.05 * pop - 0.03 * win(t, 0.45, 0.6, 0.62, 0.7);
      n.z = -0.13 * down - 0.05 * hold + 0.1 * pop;
      n.pitch = 0.1 * down - 0.1 * pop + 0.03 * bounce;
      n.squash = 0.1 * down - 0.05 * pop + 0.05 * bounce + 0.04 * win(t, 2.6, 2.7, 2.72, 2.8);
      n.rear = 0.19 * pop + 0.05 * bounce * pop;
      n.floor = -0.3 * pop;
      n.yaw = 0.16 * half * Math.sin((t - 1.72) * 9.5);
      n.look = 1.4 * half * Math.sin((t - 1.72) * 9.5);
      n.ears = 0.55 * first * (1 - half) * (1 - out1) * (0.75 + 0.25 * Math.sin(t * 19)) - 0.3 * pop;
      n.squint = 0.62 * down * (1 - half) + 0.1;
      n.wide = 0.8 * pop + 0.5 * half;
      n.whiskers = 0.85 * down;
      n.sniff = 0.7 * win(t, 0.12, 0.3, 0.6, 0.7) + pop;
      n.jaw = pop * Math.max(0, Math.sin((t - 2.8) * 15)) * (1 - ss(t, 3.1, 3.3));
      // 窝垫铺着的时候，大个子的纸板立在垫圈外面，小个子的整块都在垫圈里
      const d = Math.max(2.52 + faceZ, ae.nest && size > 0.8 ? 2.66 / size : 0), tall = 0.93, slide = (1 - ss(t, 0, 0.44)) * 3.6 + ss(t, 3.4, 3.88) * 3.8, alpha = a * (1 - ss(slide, 2.2, 3.5));
      const p = fromChest(0, 0, d), dir = heading(ae.nest ? 0.805 : viewer(0, 0.8), 0);
      card.visible = cardShade.visible = alpha > 0.02;
      card.fade(alpha);
      card.position.copy(p).addScaledVector(dir, slide);
      if (ae.nest) card.position.y = Math.max(...[0, 0.3].map((q) => lipTop((card.position.x + dir.x * q) * size, (card.position.z + dir.z * q) * size, 0.12 * size))) / size;
      card.quaternion.copy(CHEST_TURN);
      card.scale.set(1, tall, 1);
      cardShade.position.set(card.position.x, 0.014, card.position.z);
      cardShade.rotation.set(-Math.PI / 2, 0, FACING);
      cardShade.scale.set(2.5, 0.62, 1);
      cardShade.material.opacity = 0.75 * alpha;
      // 爪子扒在纸板上沿。从侧面看，缩着的时候纸板挡不住胳膊，就先收着，等头抬起来了再搭
      const side = ss(Math.abs(viewer(0, 3) - FACING), 0.4, 0.8), grab = win(t, 0.4, 0.68, 3.16, 3.42) * lerp(1, ss(t, 2.85, 3.02), side);
      n.hands = [-1, 1].map((i) => ({
        goal: toFront(fromChest(i * 0.44, tall + 0.075 + card.position.y, d - 0.075)), turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.05, -0.1, 0.99), v3(0, 0.99, 0.1))), reach: grab, bend: 0.98, fan: 0.09, arc: 0.12, low: 1 - pop,
      }));
    },

    // 熟到头了：先闻闻你 → 撑起一点凑近 → 鼻尖轻轻碰一下 → 眯着眼待一会儿 → 坐回去
    kiss(t, a, n) {
      const near = win(t, 0.55, 1.15, 2.2, 2.85), touch = win(t, 1.12, 1.32, 1.4, 1.7), bliss = win(t, 1.15, 1.4, 2.25, 2.6);
      const far = viewer(0, 3) - FACING, you = clamp(far, -0.42, hamster ? 0.1 : 0.28) * (1 - ss(far, 0.4, 1.1));
      n.hold = win(t, 0.05, 0.45, 2.7, 3.2);
      n.rear = 0.2 * near + 0.035 * touch;
      n.floor = -0.35 * near;
      n.pitch = 0.05 * near - 0.12 * touch;
      n.z = 0.09 * near + 0.05 * touch;
      n.yaw = you * near;
      n.roll = 0.07 * bliss;
      n.sniff = win(t, 0.15, 0.35, 0.95, 1.15) + 0.4 * win(t, 1.7, 1.8, 2.0, 2.2);
      n.squint = 0.9 * bliss;
      n.wide = 0.5 * win(t, 0.3, 0.5, 0.95, 1.1);
      n.ears = 0.12 * bliss - 0.2 * win(t, 0.3, 0.55, 1.0, 1.2);
      n.jaw = 0.5 * win(t, 1.7, 1.78, 1.86, 1.96);
      n.hands = [-1, 1].map((i) => tucked(i, 0.8 * near));
    },

    // 蹲一下 → 站起来，前爪收在胸前 → 朝看的人闻 → 左边看看、右边看看 → 落回来
    stand(t, a, n) {
      const up = ss(t, 0.32, 0.82) * (1 - ss(t, 3.62, 4.06)), over = up * Math.exp(-Math.max(0, t - 0.76) * 5) * Math.sin(Math.max(0, t - 0.76) * 10);
      const smell = win(t, 0.6, 0.9, 1.85, 2.1) + win(t, 3.1, 3.3, 3.5, 3.65), left = win(t, 1.95, 2.25, 2.45, 2.75), right = win(t, 2.5, 2.8, 3.0, 3.25), land = win(t, 4.0, 4.1, 4.12, 4.45);
      // 脸往你这边转。脸本来就偏右，再往右拧肩膀后面要起褶：从背后那边看的时候就不拧了
      const far = viewer(0, 3) - FACING, ease = 1 - ss(far, 0.4, 1.1), you = clamp(far, -0.42, hamster ? 0.1 : 0.28) * ease;
      n.hold = win(t, 0.05, 0.4, 4.1, 4.6);
      n.rear = tall * up + 0.09 * over;
      n.floor = -0.7 * up;
      n.squash = 0.075 * win(t, 0.08, 0.28, 0.32, 0.5) - 0.03 * up + 0.085 * land;
      n.pitch = 0.5 * tall * up - 0.05 * smell * (0.6 + 0.4 * Math.sin(t * 5)) + 0.04 * (left + right);
      n.z = 0.04 * smell;
      n.yaw = up * (you * (1 - 0.8 * Math.max(left, right)) + (hamster ? 0.12 : 0.24) * ease * right - 0.3 * left + 0.02 * Math.sin(t * 3.1));
      n.roll = 0.05 * (left - right);
      n.look = 0.7 * (right - left);
      n.sniff = Math.min(1, smell + 0.35 * up);
      n.ears = -0.28 * up;
      n.wide = 0.5 * up;
      n.hands = [-1, 1].map((i) => tucked(i, up, 0.012 * Math.sin(t * 6 + i)));
    },

    // 蹲 → 蹦起来，秤贴着垫子滑到脚下 → 落稳，数字晃两下定住 → 低头看看，再看看你 → 蹦下来
    scale(t, a, n, ae) {
      const { scale, plateShade } = build();
      const H = PLATE_H, on = 0.36, off = 3.95, long = 0.56;
      const lift = t < off ? hop(t, on, long, 0.6, 0, H) : hop(t, off, long, 0.6, H, 0);
      const air = win(t, on, on + 0.08, on + long - 0.06, on + long) + win(t, off, off + 0.08, off + long - 0.06, off + long);
      const thump = (at) => (t < at ? 0 : Math.exp(-(t - at) * 7) * Math.cos((t - at) * 15) * ss(t, at, at + 0.05));
      n.hold = win(t, 0.05, 0.35, 4.4, 4.8);
      n.lift = lift;
      // 头上有棚子：大个子往外蹦一点，后背才不会顶穿棚顶；最大的那几只蹦得更开，坐着时也往前挪一点
      const big = size > 1, up1 = clamp((t - on) / long, 0, 1), up2 = clamp((t - off) / long, 0, 1);
      const far = (u) => Math.sin(Math.PI * u) ** (big ? 0.7 : 1);
      const out = ae.hood && size > 0.8 ? (big ? 0.6 : 0.5) * (far(up1) + far(up2)) + (big ? 0.2 : 0) * ss(up1, 0, 1) * (1 - ss(up2, 0, 1)) : 0, front = heading(viewer(0, 9), 0);
      n.outX = front.x * out;
      n.outZ = front.z * out;
      n.squash = 0.1 * win(t, 0.08, 0.28, 0.34, 0.44) + 0.1 * win(t, 3.66, 3.86, 3.93, 4.03) - 0.045 * air + 0.11 * (thump(on + long) + thump(off + long));
      n.pitchBody = 0.09 * (arch(t, on, long) + arch(t, off, long));
      n.pitch = -0.1 * air + (hamster ? 0.05 : 0.09) * win(t, 1.2, 1.5, 2.2, 2.45) - 0.08 * win(t, 2.4, 2.7, 3.4, 3.7);
      n.y = (hamster ? 0 : -0.05) * win(t, 1.2, 1.5, 2.2, 2.45);
      n.yaw = 0.05 * Math.sin((t - 1.3) * 5) * win(t, 1.2, 1.5, 2.1, 2.4);
      n.roll = 0.1 * win(t, 2.45, 2.7, 3.3, 3.6);
      n.ears = 0.4 * air - 0.2 * win(t, 2.3, 2.6, 3.4, 3.7);
      n.wide = 0.6 * Math.max(air, win(t, 1.0, 1.1, 2.0, 2.3));
      n.sniff = win(t, 1.15, 1.4, 2.1, 2.4);
      n.look = 0.3 * Math.sin(t * 4) * win(t, 1.2, 1.5, 2.1, 2.4);
      n.edge = PLATE;
      n.drop = t > on + long * 0.5 && t < off + long * 0.5 ? H * 0.85 * (1 - air) * a : 0; // 坐稳了，悬在秤外的尾巴垂到垫子上
      // 身子腾空时它才进到脚下、离开脚下；没铺窝垫从看的人这边来，铺着就走窝垫最矮的那个口子
      const slide = 7.4 * (t < 2 ? (1 - clamp((t - 0.06) / 0.8, 0, 1)) ** 1.1 : clamp((t - off - 0.09) / 0.74, 0, 1) ** 1.1), dir = heading(ae.nest ? 0.805 : viewer(0, 9), 0);
      const inside = slide < 7.3, sink = Math.min(1, Math.max(0, lift * a + 0.002) / H);
      scale.root.visible = plateShade.visible = inside && a > 0.03;
      scale.root.position.copy(dir).multiplyScalar(slide);
      plateShade.position.set(scale.root.position.x, 0.014, scale.root.position.z);
      // 过窝垫矮沿时抬一下
      if (ae.nest) scale.root.position.y = (0.17 / size) * ss(slide + PLATE, 1.95 / size, 2.15 / size) * (1 - ss(slide - PLATE, 2.5 / size, 2.7 / size));
      scale.root.scale.set(1, a < 1 ? Math.max(0.01, sink) : 1, 1); // 半路被打断：台面跟着脚一起落下去、淡掉
      // 转到侧面时，窝垫那个口子正对着棚子的柱子：秤滑过柱子那一段先淡掉
      const seen = ae.nest && ae.hood ? 1 - ss(slide, 0.35, 0.85) * ss(Math.abs(root.rotation.y + 0.805), 0.45, 0.75) : 1;
      if (seen < 0.01) scale.root.visible = plateShade.visible = false;
      scale.fade(a * seen);
      scale.panel.rotation.y = -root.rotation.y;
      scale.shadow.scale.set(2.5, 3.1, 1);
      scale.shadow.position.set(-scale.root.position.x, 0.256, -scale.root.position.z);
      scale.shadow.visible = slide < 0.3;
      scale.shadow.material.opacity = 0.8 * a * (1 - 0.75 * ss(lift - H, 0.02, 0.5)) * (1 - ss(slide, 0.02, 0.28));
      plateShade.scale.set(4.3, 4.3, 1);
      plateShade.material.opacity = 0.85 * a * seen;
      const at = on + long, g = ae.grams;
      const wobble = t < at ? 0 : 1 + 0.32 * Math.exp(-(t - at) * 4.2) * Math.cos((t - at) * 16);
      scale.print(g == null ? '- -' : String(t < at || t > off ? 0 : t > 2.05 ? g : Math.max(0, Math.round(g * wobble * ss(t, at, at + 0.12)))));
    },

    // 一颗一颗往颊囊里塞，两边轮着鼓，最后用爪子往后捋一捋
    pouch(t, a, n, ae, dt) {
      const { seeds } = build();
      const start = 0.45, T = 0.78, N = 5, k = (t - start) / T, i = Math.floor(k), u = k - i, busy = k >= 0 && k < N, pat = win(t, 4.45, 4.75, 5.5, 5.95);
      const work = win(t, 0.3, 0.55, 4.2, 4.45), push = busy ? win(u, 0.5, 0.66, 0.8, 0.94) : 0, pickUp = k < 0 ? 1 : busy ? 1 - ss(u, 0.2, 0.52) + (i < N - 1 ? ss(u, 0.84, 1) : 0) : 0;
      n.hold = win(t, 0.05, 0.4, 5.7, 6.2);
      n.pitch = work * (0.17 * pickUp - 0.06 * push) - 0.06 * pat;
      n.y = work * (-0.045 * pickUp + 0.02 * push);
      n.z = 0.03 * work;
      n.jaw = work * push * (0.6 + 0.6 * Math.sin(t * 40)) + 0.3 * pat * Math.max(0, Math.sin(t * 12));
      n.yaw = work * push * (i % 2 ? 0.07 : -0.07);
      n.roll = work * push * (i % 2 ? -0.06 : 0.06) + 0.06 * win(t, 5.45, 5.65, 5.9, 6.15);
      n.squint = 0.3 * push + 0.45 * pat;
      n.sniff = win(t, 0.05, 0.25, 0.5, 0.65) + win(t, 5.4, 5.6, 5.9, 6.1);
      n.wide = 0.5 * win(t, 5.4, 5.6, 5.9, 6.1);
      n.ears = 0.12 * push;
      // 真的装进去了多少（左右轮着）：只涨不跌，消下去归 closeup 管
      if (a === 1)
        for (const s of [0, 1]) {
          let full = 0;
          for (let j = s; j < N; j += 2) full += 0.4 * ss(k, j + 0.6, j + 0.86);
          full = Math.min(1, full + (s && k > N ? 0.2 : 0));
          ae.pouch[s] = Math.max(ae.pouch[s], full - 0.07 * pat * Math.max(0, Math.sin((t - 4.6) * 11)));
        }
      const heap = (j) => fromChest([0, 0.13, -0.14, 0.05, -0.06][j], 0.04, 2.16 + faceZ + [0, 0.07, 0.05, -0.12, 0.17][j]);
      const mouth = settled(v3(0, 0.476, noseZ + 0.07), { z: 0.03, y: 0.0 });
      for (let j = 0; j < N; j++) {
        const s = seeds[j + 1];
        s.visible = a > 0.3 && t < 4.4 && (j > i || k < 0 || (j === i && u < 0.24));
        s.position.copy(heap(j)).add(v3(0, 0.2 * (1 - ss(t, 0.02 + j * 0.04, 0.2 + j * 0.04)) ** 2, 0));
        s.rotation.set(0.1 * j, j * 1.9 + 0.4, 0);
        s.scale.setScalar(ss(t, 0, 0.12) * a);
      }
      const from = heap(clamp(i, 0, N - 1)), rise = busy ? ss(u, 0.24, 0.52) * (1 - ss(u, 0.86, 1)) : 0, c = from.clone().lerp(mouth, rise);
      if (busy && u > 0.86) c.lerpVectors(mouth, heap(clamp(i + 1, 0, N - 1)), ss(u, 0.86, 1));
      if (k >= N) c.copy(mouth).add(v3(0, -0.1, 0));
      const bite = seeds[0], inside = ss(u, 0.6, 0.78);
      bite.visible = busy && u >= 0.24 && inside < 0.98 && a > 0.3;
      bite.position.copy(toFront(c.clone().addScaledVector(heading(FACING, 0), -0.13 * inside)));
      bite.quaternion.copy(CHEST_TURN).multiply(Q.setFromEuler(new Euler(-0.5 * rise, 0.6 * (1 - rise), 0)));
      bite.scale.setScalar(a * (1 - 0.35 * inside));
      n.wash = pat;
      n.washTime = 0.98 + (t - 4.45) * 0.95;
      n.hands = [-1, 1].map((s) => {
        const w = {
          goal: toFront(c.clone().add(v3(s * (0.115 + 0.02 * push), -0.03 + 0.01 * s, -0.09).applyAxisAngle(v3(0, 1, 0), FACING))),
          turn: CHEST_TURN.clone().multiply(aim(v3(-s * 0.5, -0.1 + 0.3 * rise, 0.82), v3(s * 0.8, 0.35, 0.45))), reach: work, bend: 0.32, fan: 0.05, arc: 0.05,
        };
        w.goal.y = Math.max(0.1, w.goal.y);
        return w;
      });
    },

    // 玩家自己来挠。挠得越快越扭、越缩、越爱蹦；没人挠就自己蹦两下，回头看你
    tickle(t, a, n, ae, dt) {
      const k = giggle, on = win(t, 0.1, 0.4, TICKLE - 0.7, TICKLE - 0.05), raw = clamp(ae.scratch || 0, 0, 1);
      if (a === 1) {
        k.level = damp(k.level, raw, raw > k.level ? 7 : 3.2, dt);
        k.phase += dt * (11 + 13 * k.level);
        k.side = damp(k.side, ae.side, 8, dt);
        if (raw > 0.15) k.quiet = 0;
        else k.quiet += dt;
        const done = t - k.at > HOP + 0.12;
        if (k.quiet > 1.5) k.want += dt * 0.95 * (k.alone < 2); // 没人理：自己蹦两下就算了
        else k.want += dt * k.level * 1.25;
        if (done && k.want > 1 && t > 0.6 && t < TICKLE - 1.35) {
          k.want = 0;
          k.at = t + 0.14;
          k.high = 0.17 + 0.17 * k.level;
          k.way = -k.way;
          k.hops++;
          if (k.quiet > 1.5) k.alone++;
        }
        k.back = damp(k.back, k.quiet > 0.9 && t > 1.2 && t - k.at > HOP ? 1 : 0, 5, dt);
      }
      const L = k.level * on, wig = Math.sin(k.phase), quick = Math.sin(k.phase * 1.7 + 1), s = k.side, u = t - k.at;
      const air = win(u, 0, 0.06, HOP - 0.05, HOP), crouch = win(u, -0.14, -0.03, 0, 0.07), thump = u < HOP ? 0 : Math.exp(-(u - HOP) * 9) * Math.cos((u - HOP) * 15) * ss(u, HOP, HOP + 0.04);
      // 回头看你也一样：从背后那边看的时候不再往右拧，不然肩膀后面起褶
      const far = viewer(0, 3) - FACING, you = clamp(far, -0.45, 0.3) * (1 - ss(far, 0.4, 1.1)) * k.back * on;
      n.hold = 0.75 * on;
      n.lift = Math.max(0, hop(t, k.at, HOP, k.high)) * (u > 0 ? 1 : 0);
      n.pitchBody = 0.06 * arch(t, k.at, HOP);
      // 往手的另一边躲，屁股来回扭
      n.turn = L * (0.075 * wig + 0.05 * s) + 0.06 * k.way * Math.sin(Math.PI * clamp(u / HOP, 0, 1));
      n.tilt = L * s * (0.022 + 0.01 * quick);
      n.x = -L * s * 0.05;
      n.squash = L * (0.05 + 0.014 * quick) + 0.08 * crouch - 0.04 * air + 0.07 * thump;
      n.y = -0.05 * L;
      n.yaw = L * s * (0.2 + 0.07 * wig) + you - n.turn * 0.5;
      n.roll = -L * s * (0.13 + 0.05 * wig);
      n.pitch = 0.06 * L + 0.02 * L * quick - 0.1 * air - 0.05 * k.back * on;
      n.jaw = Math.max(0, Math.sin(k.phase * 2)) * Math.max(0.8 * L, 0.7 * air);
      n.squint = 0.62 * L;
      n.wide = Math.max(0.7 * k.back * on * (1 - L), 0.6 * air);
      n.ears = 0.45 * L + 0.3 * air - 0.18 * k.back * on;
      n.sniff = 0.8 * k.back * on;
      n.look = you;
    },
  };

  // 刚抱到跟前：耳朵抖两下，鼻子动一动。手一放上来就收
  function hello(k, t) {
    out.sniff = Math.max(out.sniff, k * win(t, 0.12, 0.3, 0.85, 1.25));
    out.ears += k * 0.34 * Math.sin(t * 27) * win(t, 0.18, 0.26, 0.4, 0.58);
    out.wide = Math.max(out.wide, 0.35 * k * win(t, 0.1, 0.25, 0.8, 1.2));
  }

  return {
    setPet(p) {
      size = p.size;
      giggle = fresh();
    },
    // 新的一段挠痒痒开始
    begin() {
      giggle = fresh();
    },
    get tickle() {
      return giggle;
    },
    tick(ae, dt) {
      Object.assign(out, REST);
      out.hands = null;
      out.washTime = 0;
      const a = ae.act || 0;
      hide();
      if (ae.hello > 0) hello(ae.hello, ae.helloTime);
      if (!(a > 0) || !play[ae.actKind]) return out;
      play[ae.actKind](ae.actTime, a, out, ae, dt);
      if (a < 1) {
        for (const k in REST) out[k] *= a;
        if (out.hands) for (const w of out.hands) w.reach *= a * a; // 被打断时手先撒开，再轮到身子回位
      }
      return out;
    },
    after() {
      const k = out.tongue;
      tongue.visible = k > 0.03;
      tongue.scale.set(0.8 + 0.2 * k, 1, Math.max(0.05, k));
      tongue.rotation.x = 0.62 - 0.3 * k;
    },
    build,
    get props() {
      return props;
    },
  };
}
