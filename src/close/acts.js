// 后加的互动：舔酸奶、躲猫猫、站起来闻手、坐小秤、塞颊囊、挠痒痒。
// tick() 只给出“这一刻身体各处要偏多少”，真正摆姿势的还是 pet.js；道具都挂在鼠鼠的 root 上。
import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Euler, Group, LatheGeometry, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
} from 'three';
import { aim, CHEST_TURN, fromChest, loft } from './limbs.js';
import { bodyPoint } from './coat.js';

const { smoothstep: ss, clamp, lerp } = MathUtils;
const v3 = (...i) => new Vector3(...i);
const std = (color, roughness = 0.7, more = {}) => new MeshStandardMaterial({ color, roughness, ...more });
const BALL = new SphereGeometry(1, 28, 20);
const FACING = 0.525; // 做动作时脸朝的方向
const PLATE = 1.74; // 秤台半径
const PLATE_H = 0.25;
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

function makeSpoon() {
  const g = new Group(), wood = std(0xcf9f70, 0.62, { side: DoubleSide });
  const bowl = new Mesh(new LatheGeometry([[0, -0.1], [0.1, -0.093], [0.185, -0.052], [0.232, 0.004], [0.222, 0.016], [0.205, 0.004], [0.165, -0.036], [0.09, -0.068], [0, -0.074]].map((p) => new Vector2(...p)), 40), wood);
  bowl.scale.z = 1.28;
  const grip = std(0xffffff, 0.62, { vertexColors: true });
  grip.color.set(0xcf9f70);
  loft(g, grip, [[0.27, 0.004, 0.004, -0.012, 1], [0.28, 0.07, 0.022, -0.006, 1], [0.42, 0.05, 0.026, 0.02, 1], [0.9, 0.045, 0.027, 0.05, 1], [2.6, 0.062, 0.03, 0.1, 1], [5.2, 0.085, 0.034, 0.14, 1], [5.35, 0.06, 0.026, 0.14, 1], [5.4, 0.004, 0.004, 0.14, 1]], 14);
  const milk = new Mesh(BALL, std(0xfffbf2, 0.36));
  g.add(bowl, milk);
  return {
    root: g,
    fill(level) {
      const k = Math.sqrt(clamp(level, 0, 1));
      milk.visible = level > 0.02;
      milk.position.y = -0.028 - 0.03 * (1 - k);
      milk.scale.set(0.196 * (0.45 + 0.55 * k), 0.02 + 0.055 * k, 0.25 * (0.45 + 0.55 * k));
    },
  };
}

// 一只右手，食指伸在前面。指尖在原点，手臂在 +z 那头，一直伸到画面外
function makeFinger() {
  const g = new Group(), skin = std(0xf3c3a4, 0.68, { vertexColors: true }), plain = std(0xe6b496, 0.7), shift = 0.4;
  loft(g, skin, [
    [0, 0.004, 0.004, 0, 0.97], [0.012, 0.058, 0.05, 0, 0.98], [0.05, 0.106, 0.09, 0.004, 1], [0.12, 0.139, 0.121, 0.01, 1], [0.24, 0.155, 0.137, 0.018, 1], [0.42, 0.157, 0.142, 0.03, 1],
    [0.56, 0.158, 0.147, 0.046, 0.93], [0.62, 0.163, 0.153, 0.054, 0.88], [0.7, 0.161, 0.15, 0.06, 0.97], [1.0, 0.164, 0.152, 0.08, 1], [1.12, 0.172, 0.163, 0.086, 0.93], [1.19, 0.178, 0.169, 0.088, 0.87],
    [1.28, 0.176, 0.168, 0.086, 0.97], [1.6, 0.185, 0.172, 0.072, 1], [2.0, 0.17, 0.13, 0.112, 1], [2.5, 0.12, 0.07, 0.15, 1], [2.9, 0.02, 0.01, 0.17, 1],
  ], 26);
  const palm = loft(g, skin, [
    [1.5, 0.01, 0.01, 0, 0.9], [1.54, 0.4, 0.15, 0, 0.93], [1.66, 0.52, 0.215, 0, 0.98], [2.0, 0.575, 0.25, -0.01, 1], [2.5, 0.55, 0.25, -0.02, 1], [3.0, 0.44, 0.235, -0.03, 1], [3.4, 0.39, 0.23, -0.04, 0.96], [4.2, 0.4, 0.25, -0.06, 0.9],
  ], 30);
  palm.position.x = shift;
  const roll = (points, r) => {
    const m = new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => v3(...p))), 28, r, 16), plain);
    m.add(...[points[0], points[points.length - 1]].map((p) => {
      const b = new Mesh(BALL, plain);
      b.position.set(...p);
      b.scale.setScalar(r);
      return b;
    }));
    g.add(m);
  };
  // 另外三根指头蜷着，拇指搭在旁边
  [[0.3, 0.158, 0], [0.585, 0.15, 0.05], [0.84, 0.13, 0.13]].forEach(([x, r, z]) =>
    roll([[x, 0.045, 1.72 + z], [x, 0.035, 1.4 + z], [x - 0.01, -0.13, 1.2 + z], [x - 0.02, -0.32, 1.34 + z], [x - 0.03, -0.3, 1.62 + z]], r));
  roll([[0.2, -0.07, 2.85], [-0.09, -0.11, 2.25], [-0.2, -0.18, 1.82], [-0.13, -0.25, 1.45]], 0.152);
  const cuff = loft(g, std(0xf0dcc2, 0.95, { vertexColors: true }), [
    [3.42, 0.41, 0.27, -0.05, 0.75], [3.4, 0.47, 0.33, -0.05, 0.92], [3.46, 0.52, 0.38, -0.05, 1], [3.62, 0.53, 0.39, -0.05, 0.93], [3.66, 0.55, 0.41, -0.05, 1], [3.86, 0.55, 0.41, -0.06, 0.93], [3.9, 0.57, 0.43, -0.06, 1], [5, 0.62, 0.46, -0.1, 1], [10, 0.95, 0.7, -0.3, 1],
  ], 30);
  cuff.position.x = shift;
  const nail = new Mesh(BALL, std(0xf9d3c4, 0.34)), rim = new Mesh(BALL, std(0xfff1e6, 0.4));
  nail.scale.set(0.096, 0.03, 0.125);
  nail.position.set(0, 0.131, 0.205);
  nail.rotation.x = -0.14;
  rim.scale.set(0.074, 0.016, 0.05);
  rim.position.set(0, 0.121, 0.1);
  rim.rotation.x = -0.42;
  g.add(nail, rim);
  return g;
}

function makeCard() {
  const g = new Group(), w = 0.98, r = 0.13, s = new Shape();
  s.moveTo(-w, 0);
  s.lineTo(-w, 1 - r);
  s.quadraticCurveTo(-w, 1, -w + r, 1);
  s.lineTo(w - r, 1);
  s.quadraticCurveTo(w, 1, w, 1 - r);
  s.lineTo(w, 0);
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
  const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }), [std(0xffffff, 0.92, { map }), std(0xc6925f, 0.95)]);
  g.add(m);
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
  const panel = new Group(), frame = new Mesh(new BoxGeometry(1.0, 0.205, 0.1), body), lcd = new Mesh(new PlaneGeometry(0.9, 0.163), new MeshBasicMaterial({ map }));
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

export function createActs({ root, spine, front, head, muzzle, hamster, noseZ, table, place }) {
  const faceZ = noseZ - 2.069; // 仓鼠脸短多少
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
    const spoon = makeSpoon(), card = makeCard(), scale = makeScale(blob), finger = makeFinger();
    const shell = std(0x8d6a4e, 0.55), stripe = std(0xf6e6cd, 0.6), seeds = [];
    for (let i = 0; i < 6; i++) {
      const s = new Group(), a = new Mesh(BALL, shell), b = new Mesh(BALL, stripe);
      a.scale.set(0.06, 0.036, 0.115);
      b.scale.set(0.02, 0.0375, 0.1);
      s.add(a, b);
      seeds.push(s);
    }
    root.add(spoon.root, card, scale.root, finger, ...seeds.slice(1));
    front.add(seeds[0]);
    props = { spoon, card, scale, finger, seeds, dab, cardShade: shade(), plateShade: shade() };
    hide();
    return props;
  }
  function hide() {
    if (!props) return;
    for (const o of [props.spoon.root, props.card, props.scale.root, props.finger, props.dab, props.cardShade, props.plateShade, ...props.seeds]) o.visible = false;
  }

  const REST = {
    hold: 0, yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, z: 0, rear: 0, lift: 0, squash: 0, tilt: 0, pitchBody: 0, turn: 0, sniff: 0, jaw: 0,
    squint: 0, wide: 0, look: 0, ears: 0, whiskers: 0, wash: 0, drop: 0, press: 0, tongue: 0,
  };
  const out = { ...REST, edge: PLATE, washTime: 0, hands: null, contact: v3(), slide: v3() };
  const S = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), M = new Matrix4();

  // 镜头在鼠鼠自己坐标里的方位角，夹在脸的左右各 limit 以内：手永远从看的人这边伸进来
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
  const NOSE = v3(0, 0.62, noseZ + 0.1), MOUTH = v3(0, 0.5, noseZ + 0.02);

  function setFinger(p, dir, roll = 0) {
    const { finger } = props;
    finger.visible = true;
    finger.scale.setScalar(0.82 / size);
    finger.position.copy(p);
    finger.quaternion.copy(aim(dir, v3(0, 1, 0))).multiply(Q.setFromAxisAngle(v3(0, 0, 1), roll));
  }

  // 手自然垂在胸前（站起来时）
  const tucked = (i, reach, sway = 0) => ({
    goal: fromChest(i * 0.2, -0.13 + sway, 1.6 + faceZ * 0.8), turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.14, -0.5, 0.86), v3(i * 0.1, 0.86, 0.5))), reach, bend: 0.42, fan: 0.08, arc: 0.03,
  });

  const play = {
    // 闻一闻勺子 → 两只爪子扶住 → 一下一下舔 → 抬头咂咂嘴 → 接着舔 → 勺子拿走，抹抹嘴
    yogurt(t, a, n) {
      const { spoon, dab } = build();
      const hold = win(t, 0.1, 0.55, 4.9, 5.4), near = win(t, 0.62, 1.0, 3.55, 3.9), sip = win(t, 1.02, 1.2, 2.32, 2.45) + win(t, 2.86, 2.98, 3.5, 3.62);
      const beat = 0.5 - 0.5 * Math.cos((t - 1.02) * Math.PI * 2 * 3.7), pause = win(t, 2.4, 2.55, 2.75, 2.9);
      n.hold = hold;
      n.sniff = win(t, 0.12, 0.3, 0.9, 1.05);
      n.pitch = 0.05 * near + 0.075 * sip * beat - 0.2 * pause - 0.07 * n.sniff;
      n.y = -0.03 * sip * beat + 0.03 * pause;
      n.z = 0.11 * near * (1 - pause);
      n.tongue = sip * Math.max(0, beat * 1.25 - 0.2);
      n.jaw = 0.9 * sip * beat + 0.8 * pause * Math.max(0, Math.sin(t * 30));
      n.squint = 0.52 * near * (1 - pause * 0.6) + 0.1 * beat * sip;
      n.ears = 0.16 * near - 0.2 * n.sniff;
      n.look = 0.3 * pause;
      const level = 1 - 0.52 * ss(t, 1.05, 2.4) - 0.48 * ss(t, 2.9, 3.6);
      // 勺沿贴着下唇，勺底不碰下巴
      const k = 1 / Math.sqrt(size), dir = heading(viewer(0.34, 0.9), 0.13), mouth = settled(MOUTH, { pitch: 0.05, z: 0.11 });
      const at = mouth.addScaledVector(heading(FACING, 0), 0.15 + 0.235 * k);
      at.y -= 0.125;
      const away = (1 - ss(t, 0.12, 0.78)) * 3.4 + ss(t, 3.72, 4.3) * 3.6 + (1 - a) * 2.4;
      spoon.root.visible = away < 3.3;
      spoon.root.scale.setScalar(k);
      spoon.root.quaternion.copy(aim(dir, v3(0, 1, 0)));
      spoon.root.position.copy(at).addScaledVector(dir, away);
      spoon.root.position.y += 0.05 * away;
      spoon.fill(level);
      const grab = win(t, 0.74, 1.04, 3.42, 3.75);
      n.hands = [-1, 1].map((i) => ({
        goal: toFront(at.clone().add(v3(i * 0.29 * k, -0.075, -0.13 * k).applyAxisAngle(v3(0, 1, 0), FACING))),
        turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.42, 0.16, 0.86), v3(i * 0.86, 0.3, 0.4))), reach: grab, bend: 0.4, fan: 0.06, arc: 0.05,
      }));
      n.washTime = 0.3 + (t - 3.95) * 0.82;
      n.wash = win(t, 3.95, 4.3, 4.72, 5.12);
      dab.visible = t > 1.3 && t < 4.75 && a > 0.4;
      dab.scale.setScalar(ss(t, 1.3, 1.9) * (1 - ss(t, 4.35, 4.72)));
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
      n.yaw = 0.16 * half * Math.sin((t - 1.72) * 9.5);
      n.look = 1.4 * half * Math.sin((t - 1.72) * 9.5);
      n.ears = 0.55 * first * (1 - half) * (1 - out1) * (0.75 + 0.25 * Math.sin(t * 19)) - 0.3 * pop;
      n.squint = 0.62 * down * (1 - half) + 0.1;
      n.wide = 0.8 * pop + 0.5 * half;
      n.whiskers = 0.85 * down;
      n.sniff = 0.7 * win(t, 0.12, 0.3, 0.6, 0.7) + pop;
      n.jaw = pop * Math.max(0, Math.sin((t - 2.8) * 15)) * (1 - ss(t, 3.1, 3.3));
      // 窝垫铺着的时候，大个子的纸板立在垫圈外面，小个子的整块都在垫圈里
      const d = Math.max(2.52 + faceZ, ae.nest && size > 0.8 ? 2.66 / size : 0), tall = 0.93, slide = (1 - ss(t, 0.05, 0.55)) * 3.6 + ss(t, 3.4, 3.88) * 3.8 + (1 - a) * 2.4;
      const p = fromChest(0, 0, d), dir = heading(viewer(0, 0.8), 0);
      card.visible = cardShade.visible = slide < 3.55;
      card.position.copy(p).addScaledVector(dir, slide);
      if (ae.nest) card.position.y += (0.6 / size) * ss(slide, 0.02, 0.55) * (1 - ss(slide, 1.6, 3));
      card.quaternion.copy(CHEST_TURN);
      card.scale.set(1, tall, 1);
      cardShade.position.set(card.position.x, 0.014, card.position.z);
      cardShade.rotation.set(-Math.PI / 2, 0, FACING);
      cardShade.scale.set(2.5, 0.62, 1);
      cardShade.material.opacity = 0.75;
      // 爪子扒在纸板上沿
      const grab = win(t, 0.6, 0.84, 3.16, 3.42);
      n.hands = [-1, 1].map((i) => ({
        goal: toFront(fromChest(i * 0.44, tall + 0.075, d - 0.075)), turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.05, -0.1, 0.99), v3(0, 0.99, 0.1))), reach: grab, bend: 0.98, fan: 0.09, arc: 0.12, low: 1 - pop,
      }));
    },

    // 蹲一下 → 站起来 → 凑近闻指尖 → 抱住舔两口 → 落回来
    stand(t, a, n) {
      build();
      const hold = win(t, 0.05, 0.4, 3.75, 4.3), up = ss(t, 0.32, 0.8) * (1 - ss(t, 3.3, 3.72)), over = up * Math.exp(-Math.max(0, t - 0.74) * 5) * Math.sin(Math.max(0, t - 0.74) * 10);
      const hug = win(t, 1.72, 2.05, 2.95, 3.2), sip = win(t, 2.08, 2.2, 2.86, 2.98), beat = 0.5 - 0.5 * Math.cos((t - 2.08) * Math.PI * 2 * 3.4);
      const land = win(t, 3.66, 3.76, 3.78, 4.1);
      n.hold = hold;
      n.rear = 0.47 * up + 0.07 * over;
      n.squash = 0.075 * win(t, 0.08, 0.28, 0.32, 0.5) - 0.03 * up + 0.085 * land;
      n.pitch = 0.17 * up + 0.05 * sip * beat - 0.05 * win(t, 1.0, 1.2, 1.6, 1.8);
      n.z = 0.07 * win(t, 0.95, 1.25, 2.95, 3.2) + 0.02 * Math.sin(t * 9) * win(t, 1.0, 1.2, 1.7, 1.9);
      n.yaw = 0.05 * Math.sin(t * 3.1) * up;
      n.sniff = win(t, 0.5, 0.8, 2.0, 2.2) + 0.5 * win(t, 2.95, 3.1, 3.3, 3.5);
      n.ears = -0.28 * up;
      n.wide = 0.5 * up * (1 - hug);
      n.squint = 0.4 * hug;
      n.tongue = sip * Math.max(0, beat * 1.2 - 0.2);
      n.jaw = 0.7 * sip * beat;
      const dir = heading(viewer(0.42, 0.8), -0.3), nose = settled(NOSE, { pitch: 0.17, z: 0.07, rear: 0.47 });
      const p = nose.addScaledVector(heading(FACING, 0), 0.13 + 0.1 * (1 - hug));
      p.y -= 0.1 + 0.05 * hug;
      const away = (1 - ss(t, 0.45, 1.05)) * 3 + ss(t, 3.15, 3.65) * 3.2 + (1 - a) * 2.4;
      if (away < 2.95) setFinger(p.clone().addScaledVector(dir, away), dir, 0.03 * Math.sin(t * 4));
      else props.finger.visible = false;
      const f = 0.82 / size, grab = CHEST_TURN.clone();
      n.hands = [-1, 1].map((i) => {
        const w = tucked(i, up, 0.014 * Math.sin(t * 6 + i));
        if (hug <= 0) return w;
        const side = v3(i, 0, 0).applyAxisAngle(v3(0, 1, 0), Math.atan2(dir.x, dir.z));
        const g = toFront(p.clone().addScaledVector(dir, 0.3).addScaledVector(side, 0.15 * f + 0.06).add(v3(0, -0.1, -0.06)));
        w.goal.lerp(g, hug);
        w.turn.slerp(grab.clone().multiply(aim(v3(-i * 0.36, 0.42, 0.83), v3(i * 0.88, 0.25, 0.4))), hug);
        w.bend = lerp(w.bend, 0.34, hug);
        return w;
      });
    },

    // 蹲 → 蹦起来，秤从脚下冒出来 → 落稳，数字晃两下定住 → 低头看看，再看看你 → 蹦下来
    scale(t, a, n, ae) {
      const { scale, plateShade } = build();
      const H = PLATE_H, on = 0.36, off = 3.95, long = 0.56;
      const lift = t < off ? hop(t, on, long, 0.52, 0, H) : hop(t, off, long, 0.4, H, 0);
      const air = win(t, on, on + 0.08, on + long - 0.06, on + long) + win(t, off, off + 0.08, off + long - 0.06, off + long);
      const thump = (at) => (t < at ? 0 : Math.exp(-(t - at) * 7) * Math.cos((t - at) * 15) * ss(t, at, at + 0.05));
      n.hold = win(t, 0.05, 0.35, 4.4, 4.8);
      n.lift = lift;
      n.squash = 0.1 * win(t, 0.08, 0.28, 0.34, 0.44) + 0.1 * win(t, 3.66, 3.86, 3.93, 4.03) - 0.045 * air + 0.11 * (thump(on + long) + thump(off + long));
      n.pitchBody = 0.09 * (arch(t, on, long) + arch(t, off, long));
      n.pitch = -0.1 * air + 0.09 * win(t, 1.2, 1.5, 2.2, 2.45) - 0.08 * win(t, 2.4, 2.7, 3.4, 3.7);
      n.y = -0.05 * win(t, 1.2, 1.5, 2.2, 2.45);
      n.yaw = 0.05 * Math.sin((t - 1.3) * 5) * win(t, 1.2, 1.5, 2.1, 2.4);
      n.roll = 0.1 * win(t, 2.45, 2.7, 3.3, 3.6);
      n.ears = 0.4 * air - 0.2 * win(t, 2.3, 2.6, 3.4, 3.7);
      n.wide = 0.6 * Math.max(air, win(t, 1.0, 1.1, 2.0, 2.3));
      n.sniff = win(t, 1.15, 1.4, 2.1, 2.4);
      n.look = 0.3 * Math.sin(t * 4) * win(t, 1.2, 1.5, 2.1, 2.4);
      n.edge = PLATE;
      // 尾巴搭在秤边上：身子到了台面高度就全垂下去，跳得更高时跟着身子走
      n.drop = Math.min(lift, H) * (1 - air * 0.4) * 0.62;
      const grow = Math.min(ss(t, on + 0.1, on + 0.2) * (0.35 + 0.65 * spring(t, on + 0.1, 20, 11)), 1) * (1 - ss(t, off + 0.2, off + 0.36)) * a;
      scale.root.visible = plateShade.visible = grow > 0.01;
      // 台面高度不能超过脚底
      scale.root.scale.set(Math.max(0.01, grow), Math.max(0.01, Math.min(grow, (Math.max(0, lift * a) + 0.002) / 0.25)), Math.max(0.01, grow));
      scale.panel.rotation.y = -root.rotation.y;
      scale.shadow.scale.set(2.5, 3.1, 1);
      scale.shadow.material.opacity = 0.8 * (1 - 0.75 * ss(lift - H, 0.02, 0.5));
      plateShade.scale.set(4.3 * grow, 4.3 * grow, 1);
      plateShade.material.opacity = 0.85;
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

    // 挠肚子边 → 笑得缩成一团 → 手指跑到前面，它转头追，蹦一下、再蹦一下 → 一把按住
    tickle(t, a, n) {
      build();
      const cam = -root.rotation.y, s = Math.sin(cam) >= 0 ? 1 : -1; // 挠朝着人的那一边
      const rub = win(t, 0.42, 0.6, 1.42, 1.56), shake = Math.sin(t * 34), wig = Math.sin(t * 27);
      const hopA = 1.98, hopB = 2.72, long = 0.42;
      const airA = win(t, hopA, hopA + 0.07, hopA + long - 0.05, hopA + long), airB = win(t, hopB, hopB + 0.07, hopB + long - 0.05, hopB + long);
      const thump = (at) => (t < at ? 0 : Math.exp(-(t - at) * 9) * Math.cos((t - at) * 15) * ss(t, at, at + 0.04));
      const right = ss(t, 1.5, 1.84) * (1 - ss(t, 2.14, 2.34)), left = ss(t, 2.14, 2.34) * (1 - ss(t, 2.88, 3.08)), mid = ss(t, 2.88, 3.08) * (1 - ss(t, 3.95, 4.2));
      n.hold = win(t, 0.3, 0.5, 4.15, 4.6);
      n.lift = Math.max(0, hop(t, hopA, long, 0.34)) * (t < hopA + long ? 1 : 0) + Math.max(0, hop(t, hopB, long, 0.42)) * (t > hopB ? 1 : 0);
      n.pitchBody = 0.07 * (arch(t, hopA, long) + arch(t, hopB, long));
      n.turn = 0.16 * (ss(t, hopA, hopA + long) - ss(t, hopB, hopB + long)) - 0.15 * (ss(t, hopB, hopB + long) - ss(t, 3.35, 3.9));
      n.squash = rub * (0.05 + 0.02 * shake) + 0.085 * (win(t, 1.8, 1.93, 1.96, 2.04) + win(t, 2.54, 2.67, 2.7, 2.78)) - 0.04 * (airA + airB) + 0.08 * (thump(hopA + long) + thump(hopB + long));
      n.tilt = rub * s * (0.03 + 0.012 * shake);
      n.x = rub * -s * 0.05;
      n.yaw = 0.27 * right - 0.3 * left - n.turn * 0.6 + rub * s * (0.2 + 0.03 * shake);
      n.roll = rub * -s * 0.16 + 0.07 * left - 0.07 * right;
      n.pitch = 0.05 * rub - 0.13 * (airA + airB) + 0.03 * mid;
      n.y = -0.05 * rub;
      n.jaw = Math.max(0, Math.sin(t * 36)) * Math.max(rub, airA, airB);
      n.squint = 0.8 * rub;
      n.wide = 0.9 * Math.max(right, left) * (1 - rub);
      n.ears = 0.5 * rub + 0.35 * (airA + airB) - 0.2 * mid;
      n.sniff = 0.6 * win(t, 1.6, 1.8, 3.9, 4.1);
      n.look = 0.8 * right - 0.8 * left;
      // 手指：先在身侧，再到面前左右躲
      const base = bodyPoint(0.375, (s * Math.PI) / 2 + s * 0.12, table), spot = place(base);
      n.contact.copy(spot).add(v3(0, 0.02 * wig, 0.09 * wig));
      n.slide.set(0, 0.2 * wig, 0.7 * wig);
      n.press = 0.72 * rub * (0.8 + 0.2 * wig);
      const flank = n.contact.clone();
      flank.x += s * (0.045 - 0.12 * n.press);
      flank.applyMatrix4(spine.matrix);
      const sideDir = v3(Math.sin(cam), 0.16, Math.cos(cam)).normalize().multiplyScalar(0.8).add(v3(s * 0.75, 0, 0.25)).normalize();
      const y = 0.62, far = 2.72, dir = heading(viewer(0.42, 0.8), -0.28);
      const target = flank.clone();
      target.lerp(fromChest(0.72, y + 0.1, far + 0.12), right + (left + mid > 0 || t > 2.2 ? 1 - right : 0));
      target.lerp(fromChest(-0.74, y + 0.16, far + 0.1), Math.max(left, t > 2.36 ? 1 : 0));
      target.lerp(fromChest(0.02, y - 0.08, far - 0.24), t > 2.88 ? ss(t, 2.88, 3.12) : 0);
      const go = ss(t, 1.5, 1.84), aimAt = sideDir.clone().lerp(dir, go).normalize();
      // 从身侧到面前绕开肩膀走
      const swing = Math.sin(Math.PI * go) * 0.55;
      target.addScaledVector(v3(s, 0, 0.6).normalize(), swing);
      const away = (1 - ss(t, 0.05, 0.42)) * 3 + ss(t, 3.95, 4.35) * 3.2 + (1 - a) * 2.4;
      if (away < 2.95) setFinger(target.addScaledVector(aimAt, away).add(v3(0, 0.03 * wig * (right + left) - 0.06 * away, 0)), aimAt, 0.12 * wig * Math.max(rub, 0.4 * (right + left)));
      else props.finger.visible = false;
      // 两只爪子按住手指
      const grab = win(t, 3.22, 3.42, 3.78, 4.02), tip = fromChest(0.02, y - 0.08, far - 0.24);
      n.hands = [-1, 1].map((i) => ({
        goal: toFront(tip.clone().addScaledVector(dir, 0.1).add(v3(i * (0.125 / size + 0.05), 0.06, -0.06).applyAxisAngle(v3(0, 1, 0), FACING))),
        turn: CHEST_TURN.clone().multiply(aim(v3(-i * 0.4, 0.02, 0.9), v3(i * 0.7, 0.7, 0.1))), reach: grab, bend: 0.4, fan: 0.08, arc: 0.16,
      }));
      n.squint += 0.35 * grab;
      n.tongue = 0;
    },
  };

  return {
    setPet(p) {
      size = p.size;
    },
    tick(ae, dt) {
      Object.assign(out, REST);
      out.hands = null;
      out.washTime = 0;
      const a = ae.act || 0;
      hide();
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
