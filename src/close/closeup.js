import { MathUtils, NoToneMapping, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, Vector3, Vector4 } from 'three';
import { createBackdrop } from './backdrop.js';
import { createPet } from './pet.js';
import { TICKLE } from './acts.js';
import { createJar } from './jar.js';
import { createCrumbs } from './crumbs.js';
import { PETS } from '../pets.js';
import { partOf, sceneOf } from './scene.js';

const { damp, clamp, smoothstep } = MathUtils;
const v3 = (...i) => new Vector3(...i);
const DISTANCE = 10.7;
const LAND = 0.12; // 接过来的那一下，比平常近多少
const FAR = -1e5;
const HOOKS = ['touch', 'stroke', 'brux', 'release', 'silence', 'hint', 'sleep', 'act', 'tickle', 'crumb'];
const SNACK_KINDS = ['feed', 'apple', 'berry'];
// 吃到第几秒掉一点渣，掉的是什么（见 crumbs.js）
const CRUMBS = { feed: [[1.02, 's'], [1.7, 's']], apple: [[1.0, 'a'], [1.4, 'a'], [1.75, 'a']], berry: [[1.4, 'b'], [1.75, 'b']], yogurt: [[1.9, 'c'], [3.4, 'c']] };

// 每只鼠鼠最喜欢被摸的地方，跟 pets.js 里的 cue 一一对应。点是在鼠鼠自己的坐标里：y 向上，z 朝前。
// 脸平时是转向人的（约 0.57 弧度），要分左右时先转回来。
const across = (i) => i.x * 0.842 - (i.z - 0.54) * 0.54, ahead = (i) => i.x * 0.54 + (i.z - 0.54) * 0.842;
export const FAVOURITE = [
  (i) => i.y > 1.03 && i.z > 0.6, // 糯米 耳根
  (i) => i.z < 0.71, // 花生 背
  (i) => i.z > 1.08, // 黑豆 脸颊
  (i) => i.y < 0.86 && i.z > 1.27, // 栗子 下巴
  (i) => i.y > 1.02 && i.z > 1, // 椰奶 额头
  (i) => i.y > 0.6 && i.z > 1.2 && Math.abs(across(i)) < 0.36, // 可可 鼻梁
  (i) => i.y > 0.7 && i.z > -0.35 && i.z < 0.95, // 芋圆 肩膀后面
  (i) => i.y > 1.05 && i.z > 0.1 && i.z < 1.15, // 年糕 后颈
  (i) => i.y < 1.35 && i.z < 0.35, // 麻薯 腰窝
  (i) => i.y > 0.75 && i.z < 0.75, // 布丁 后背
  (i) => i.y > 0.4 && i.y < 1.16 && ahead(i) > 0.72 && Math.abs(across(i) - 0.3) > 0.27, // 汤圆 侧脸，耳朵往前、鼻子两边
  (i) => i.y < 1.15 && i.z > 1.0, // 团子 脸蛋
];

// 自己接回家的，喜欢哪儿见 own.js 的 SPOTS。at 是不是那一块，key 按空格时摸的点（在毛面上，来回划也不出这一块）
export const SPOTS = {
  ear: { at: (i) => i.y > 1 && i.z > 0.35 && i.z < 1, key: [0.48, 1.56, 0.65] },
  back: { at: (i) => i.y > 1.3 && i.z < 0.45, key: [0.25, 1.73, -0.32] },
  rump: { at: (i) => i.z < -0.55 && i.y > 0.35, key: [0.88, 1.35, -1.18] },
  pit: { at: (i) => i.y < 0.95 && i.z > -0.35 && i.z < 0.75, key: [0.95, 0.63, 0.3] },
  whisker: { at: (i) => ahead(i) > 0.98 && i.y > 0.35 && i.y < 0.98 && Math.abs(across(i)) > 0.1, key: [1, 0.63, 1.46] },
  eye: { at: (i) => i.y > 0.82 && i.y < 1.3 && i.z > 0.95 && Math.abs(across(i)) > 0.2, key: [1, 1.11, 1.3] },
};

// 新动作的总时长（秒）
export const ACT_TIME = { yogurt: 5.4, peek: 3.9, stand: 4.6, scale: 4.8, pouch: 6.2, kiss: 3.2, tickle: TICKLE };

export function createCloseup({ renderer, canvas, lite = false, hooks = {} }) {
  const on = Object.fromEntries(HOOKS.map((k) => [k, (...a) => hooks[k]?.(...a)]));
  const camera = new PerspectiveCamera(30, 1, 0.1, 52);
  const scene = new Scene();
  const raycaster = new Raycaster();
  const backdrop = createBackdrop(scene);
  const jar = createJar(scene), crumbs = createCrumbs(scene);
  let near = 0, crumbed = 9, full = false; // 这一口掉到第几点渣了；吃饱了就剩一颗
  const bodies = [null, null]; // 大鼠一副身子，仓鼠一副身子，用到才做
  let pet = null;
  let active = false;
  let W = Math.max(1, canvas.clientWidth || innerWidth);
  let H = Math.max(1, canvas.clientHeight || innerHeight);

  const state = {
    hover: v3(), hit: v3(), slide: v3(), depth: 0, side: 1, rub: 0, chin: 0, nuzzle: 0, brux: 0,
    peep: 0, feed: 0, wave: 0, wash: 0, sleep: 0, chirp: 0, grip: 0, food: 0, returnAmount: 1,
    act: 0, actKind: '', actTime: 0, grams: null, pouch: [0, 0], scratch: 0, hello: 0, helloTime: 0,
  };
  let aspect = W / H, turn = 0, angle = -0.805, character = 0, pointer = null, pose = {};
  let bruxAt = FAR, chirpAt = FAR, releasedAt = FAR, eatAt = FAR, waveAt = FAR, washAt = FAR, gripAt = FAR, actAt = FAR;
  let scratch = 0, telling = false; // 挠痒痒那一小段里手划得多快
  let actKind = '', nuzzlePower = 0, bruxCount = 0;
  let strokeTime = 0, strokeLength = 0, strokeSpeed = 0, lastPoint = v3(), onFur = false, onChin = false;
  let pressSpeed = 0, pressGoal = 0, touchAt = 0, moveAt = 0, hoverAt = 0, latency = 0;
  const pouches = {};
  const slideGoal = v3(), hoverGoal = v3(), hitGoal = v3();
  let quality = 1, downgrades = 0, slow = 0, fast = 0, floor = 0, raised = false, hasHood = false, hasNest = false, tall = false, zoomOut = 0;
  let landing = 0, landAt = FAR; // 刚接过来：镜头从近一点的地方落定，还剩多少
  let snack = 0, asleep = false, blend = null, nextWash = performance.now() + 9300;
  let startedAt = performance.now(), lastFrame = startedAt, fpsAt = startedAt, frames = 0, fpsFrames = 0, fps = 0;

  function thin(body) {
    body.h.share = [1, 0.72, 0.48][downgrades];
    body.h.belly(false);
  }
  function body(i) {
    const k = PETS[i].hamster ? 1 : 0;
    if (!bodies[k]) {
      bodies[k] = createPet(lite, !!k);
      bodies[k].root.visible = false;
      scene.add(bodies[k].root);
      thin(bodies[k]);
    }
    return bodies[k];
  }

  // 新动作打断旧动作时，先用 0.24 秒把手和道具收回来
  function startBlend() {
    const now = performance.now();
    nextWash = now + 10800;
    if (blend && now < blend.end) return blend.end;
    const { feed, wave, wash, act, food, eatTime, waveTime, cleanTime, grip, actKind: kind, actTime } = state;
    if (!(feed > 0.01 || wash > 0.01 || wave > 0.01 || act > 0.01)) return now;
    blend = { start: now, end: now + 241, state: { feed, wave, wash, act, food, eatTime, waveTime, cleanTime, grip, actKind: kind, actTime } };
    return blend.end;
  }
  const viewHeight = () => Math.max(H < 550 ? 4.17 : 3.92, (lite ? 4.52 : 4.81) / aspect) * (1 + zoomOut) * (1 - landing);
  function lens() {
    camera.fov = (2 * Math.atan(viewHeight() / 2 / DISTANCE) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }
  const shelve = () => jar.layout((viewHeight() / (1 + zoomOut) / (1 - landing) / 2) * aspect, 1 + near);
  function layout() {
    aspect = W / H;
    camera.aspect = aspect;
    const shift = (W < 856 && H >= 550) || W < 470 ? Math.min(59, H * 0.066) : Math.min(30, H * 0.042);
    camera.setViewOffset(W, H, 0, shift, W, H);
    camera.position.set(0, 0.873 + DISTANCE * 0.195, DISTANCE * 0.9808);
    camera.lookAt(0, 0.873, 0);
    lens();
    camera.updateMatrixWorld();
    shelve();
    if (!active) return;
    renderer.setPixelRatio(Math.min((lite ? 2 : 1.55) * (renderer.near || 1), devicePixelRatio, Math.sqrt((235e4 * (renderer.near || 1) ** 2) / (W * H))) * quality);
    renderer.setSize(W, H, false);
  }

  function endTouch(cancel = false) {
    if (pointer !== null) {
      on.release();
      if (cancel) on.silence();
      else {
        releasedAt = performance.now();
        nuzzlePower = state.rub * 0.68 + 0.31;
      }
    }
    pointer = null;
    pressGoal = 0;
    slideGoal.setScalar(0);
    onFur = false;
    strokeTime = 0;
    if (!cancel) return;
    startBlend();
    waveAt = washAt = eatAt = chirpAt = bruxAt = releasedAt = actAt = FAR;
    scratch = 0;
    hoverGoal.setScalar(0);
    state.rub = state.chin = pressSpeed = state.depth = 0;
    on.silence();
  }

  function pick(e) {
    const box = canvas.getBoundingClientRect();
    const x = (2 * (e.clientX - box.left)) / W - 1, y = 1 - (2 * (e.clientY - box.top)) / H;
    hoverGoal.set(clamp(x * 1.8, -1, 1), clamp(-y * 2, -1, 1), 0);
    hoverAt = performance.now();
    raycaster.setFromCamera({ x, y }, camera);
    pet.refit();
    const hit = raycaster.intersectObjects(pet.pick, false)[0];
    if (hit) return pet.spine.worldToLocal(hit.point);
  }
  const isFavourite = (p) => (SPOTS[PETS[character].spot]?.at || FAVOURITE[character])(p);

  // 正在挠痒痒：手放上去不打断它，照样算摸
  function tickling(now = performance.now()) {
    return actKind === 'tickle' && now >= actAt && now < actAt + ACT_TIME.tickle * 1e3;
  }
  function beginTouch(id, p) {
    if (!p || pointer !== null) return;
    const keep = tickling();
    if (!keep) startBlend();
    asleep = false;
    on.sleep(false);
    waveAt = washAt = eatAt = FAR;
    if (!keep) actAt = FAR;
    pointer = id;
    chirpAt = touchAt = moveAt = performance.now();
    onFur = true;
    strokeTime = strokeLength = strokeSpeed = latency = 0;
    if (!keep) crumbed = 9; // 吃到一半被摸，就不掉了
    state.depth = Math.max(state.depth, 0.11);
    state.rub = Math.max(state.rub, 0.14);
    pressGoal = 0.84;
    lastPoint = p.clone();
    hitGoal.copy(p);
    state.hit.copy(p);
    state.side = p.x < 0 ? -1 : 1;
    onChin = p.y < 0.67 && p.z > 1.32;
    canvas.style.cursor = 'grabbing';
    on.touch();
  }
  const toScreen = (object, point) => {
    const p = object.localToWorld(point).project(camera);
    return [((p.x + 1) * W) / 2, ((1 - p.y) * H) / 2];
  };
  const pawOnScreen = () => toScreen(pet.arms.limbs[1].wrist, v3(0, 0, 0.111));

  function down(e) {
    if (!active || !e.isPrimary || e.button !== 0) return;
    if (pointer === -1) endTouch(); // 真的手来了，就不用空格代替了
    if (pointer !== null) return;
    if (state.wave > 0.45 && state.waveTime < 2.145 && !blend) {
      const [x, y] = pawOnScreen(), box = canvas.getBoundingClientRect(), now = performance.now();
      if (Math.hypot(e.clientX - box.left - x, e.clientY - box.top - y) < Math.max(26, Math.min(W, H) * 0.061)) {
        if (now - gripAt > 480) {
          gripAt = now;
          waveAt = Math.max(waveAt, now - 1350);
          on.touch();
          on.release();
          on.hint('拉钩', 870);
        }
        return;
      }
    }
    beginTouch(e.pointerId, pick(e));
    if (pointer === e.pointerId) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    }
  }
  function move(e) {
    if (!active || !e.isPrimary) return;
    if (pointer === null) {
      if (e.pointerType === 'mouse') canvas.style.cursor = pick(e) ? 'grab' : 'default';
      return;
    }
    if (pointer !== e.pointerId) return;
    const now = performance.now(), p = pick(e);
    if (!p) {
      pressGoal = 0;
      onFur = false;
      return;
    }
    if (!onFur) {
      moveAt = now;
      onFur = true;
      lastPoint = p.clone();
      hitGoal.copy(p);
      pressGoal = 0.77;
      return;
    }
    rubAt(p, now);
  }
  function rubAt(p, now) {
    const d = p.clone().sub(lastPoint), length = d.length();
    if (length < 0.011) return;
    const dt = Math.min(0.12, (now - moveAt) / 1e3), favourite = isFavourite(p);
    // 空格代替的手划得慢，按正常挠的速度算
    if (tickling(now)) scratch = Math.max(scratch, pointer < 0 ? 0.75 : smoothstep(length / Math.max(0.008, dt), 0.5, 6));
    strokeLength += Math.min(length, 0.43);
    if (dt > 0) strokeTime += dt;
    strokeSpeed = clamp(length / Math.max(0.012, dt) / 6.5, 0, 1);
    if (dt > 0) on.stroke(dt, strokeSpeed, favourite);
    moveAt = now;
    pressGoal = 0.96 + strokeSpeed * 0.2;
    lastPoint.copy(p);
    hitGoal.copy(p);
    slideGoal.copy(d).normalize().multiplyScalar(0.3 + strokeSpeed * 0.75);
    onChin = p.y < 0.67 && p.z > 1.32;
    if (strokeLength > 0.42 && strokeTime > (favourite ? 0.53 : 0.87) && now - bruxAt > 3250 && !tickling(now)) {
      bruxAt = now;
      bruxCount++;
      on.brux();
    }
  }
  function up(e) {
    if (pointer === null || pointer !== e.pointerId) return;
    canvas.style.cursor = 'grab';
    endTouch();
  }
  function cancel(e) {
    // 不带事件调用＝窗口失焦、切后台，手直接松开
    if (!e || e.pointerId === undefined || pointer === e.pointerId) endTouch(true);
  }
  // 汤圆怕手从头顶来，空格也改成摸它侧脸
  const keySpot = () => SPOTS[PETS[character].spot]?.key || (character === 10 ? [1.2, 0.9, 0.95] : [0.21, 1.21, 1.22]);
  // 空格＝摸一下耳根，按住算一直摸着。处理了就返回 true
  function key(e) {
    if (!active || e.code !== 'Space') return false;
    if (e.type === 'keyup') {
      if (pointer !== -1) return false;
      endTouch();
      return true;
    }
    if (e.repeat) return pointer === -1;
    e.preventDefault?.();
    beginTouch(-1, v3(...keySpot()));
    return true;
  }

  function act(kind, data = {}) {
    const wasAsleep = asleep;
    const species = PETS[character].hamster ? 'tickle' : 'pouch'; // 这只做不了的动作
    if (kind === species || !(kind in ACT_TIME || SNACK_KINDS.includes(kind) || ['wave', 'wash', 'sleep'].includes(kind)))
      return { delay: 0, waking: false, skipped: true };
    endTouch(true);
    asleep = false;
    crumbed = 0;
    full = !!data.full;
    const at = Math.max(performance.now(), blend?.end || 0);
    if (SNACK_KINDS.includes(kind)) {
      eatAt = at;
      snack = SNACK_KINDS.indexOf(kind);
    } else if (kind === 'wave') {
      waveAt = at;
      gripAt = FAR;
      on.hint('碰一下小爪子', 2090);
    } else if (kind === 'wash') washAt = at;
    else if (kind === 'sleep') {
      asleep = !wasAsleep;
      on.sleep(asleep);
      if (asleep) on.hint('晚安', 1580);
    } else {
      actAt = at;
      actKind = kind;
      scratch = 0;
      if (kind === 'tickle') {
        pet.acts.begin();
        on.hint('挠挠它身侧', 2600);
      }
      state.grams = data.grams ?? null;
      nextWash = at + ACT_TIME[kind] * 1e3 + 7000;
    }
    on.act(kind);
    const delay = Math.max(0, at - performance.now()) / 1e3;
    return { delay, waking: wasAsleep && !asleep && kind === 'sleep', show: delay + (kind === 'scale' ? 2.1 : 0), length: ACT_TIME[kind] };
  }

  const pulse = (t, a, b, c) => smoothstep(t, 0, a) * (1 - smoothstep(t, b, c));
  function advance(now) {
    const dt = clamp((now - lastFrame) * 0.001, 0.001, 0.072);
    lastFrame = now;
    const n = state, stroking = pointer !== null && onFur;
    angle = damp(angle, -0.805 + turn, 9, dt);
    pet.root.rotation.y = angle;
    if (!stroking || now - moveAt > 95) slideGoal.multiplyScalar(Math.exp(-dt * 14));
    n.slide.lerp(slideGoal, 1 - Math.exp(-dt * 20));
    n.hit.lerp(hitGoal, 1 - Math.exp(-dt * 34));
    for (let left = dt; left > 0; left -= 0.006) {
      const f = Math.min(0.006, left);
      pressSpeed += (630 * (pressGoal - n.depth) - 37 * pressSpeed) * f;
      n.depth += f * pressSpeed;
    }
    // 空格按着不放：手在耳根慢慢打圈，跟真的摸一样算数
    if (pointer === -1 && now - moveAt > 90) {
      const t = (now - touchAt) / 1e3 * 4.6;
      const [x, y, z] = keySpot(); rubAt(v3(x + 0.13 * Math.sin(t), y + 0.03 * Math.cos(t), z - 0.05 + 0.09 * Math.cos(t)), now);
    }
    if (stroking && !latency && n.depth > 0.025) latency = Math.max(1, Math.round(performance.now() - touchAt));
    if (now - hoverAt > 2600) hoverGoal.multiplyScalar(Math.exp(-dt * 3));
    n.hover.lerp(hoverGoal, 1 - Math.exp(-dt * 3.8));
    const lean = stroking ? Math.min(1, 0.36 + strokeTime * 1.03 + (isFavourite(hitGoal) ? 0.18 : 0)) : 0;
    n.rub = damp(n.rub, lean, stroking ? 6 : 3.4, dt);
    n.chin = damp(n.chin, stroking && onChin ? 1 : 0, 6, dt);
    const since = (now - releasedAt) * 0.001;
    n.nuzzle = since >= 0 && since < 1.23 ? nuzzlePower * Math.sin((Math.PI * since) / 1.23) ** 1.6 : 0;
    // 手停着不动：过一会儿它自己拿头往手心里拱，催你接着摸
    const still = stroking ? (now - moveAt) / 1e3 - 1.6 : 0;
    if (still > 0) n.nuzzle = 0.55 * smoothstep(still, 0, 0.8) * Math.max(0, Math.sin((still * Math.PI) / 1.5)) ** 1.6 * (still % 6 < 3 ? 1 : 0);
    const l = now - bruxAt;
    n.brux = Math.max(0, ...[0, 181, 368, 602, 803].map((d) => {
      const f = (l - d) / 157;
      return f > 0 && f < 1 ? Math.sin(f * Math.PI) ** 1.45 : 0;
    }));
    n.peep = smoothstep(l, 0, 380) * (1 - smoothstep(l, 880, 1600)); // 磨牙时眯着的眼睛慢慢睁开一点，再慢慢眯回去
    n.chirp = Math.max(0, now < chirpAt ? 0 : 1 - (now - chirpAt) / 198);
    n.eatTime = (now - eatAt) / 1e3;
    n.waveTime = (now - waveAt) / 1e3;
    n.feed = pulse(n.eatTime, 0.272, 2.14, 2.58);
    n.wave = pulse(n.waveTime, 0.382, 2.19, 2.71);
    n.sleep = damp(n.sleep || 0, asleep ? 1 : 0, asleep ? 3.4 : 9, dt);
    n.cleanTime = (now - washAt) / 1e3;
    n.wash = pulse(n.cleanTime, 0.344, 2.02, 2.436);
    n.food = snack;
    n.returnAmount = 1;
    n.nest = hasNest;
    n.hood = hasHood;
    n.grip = pulse((now - gripAt) / 1e3, 0.104, 0.29, 0.613);
    n.actTime = (now - actAt) / 1e3;
    n.actKind = actKind;
    n.act = n.actTime >= 0 && n.actTime < (ACT_TIME[actKind] || 0) ? 1 : 0;
    // 手停了，痒劲很快就过去
    scratch *= Math.exp(-dt * (stroking ? 4.5 : 9));
    n.scratch = scratch;
    n.helloTime = (now - landAt) / 1e3;
    n.hello = landAt === FAR || n.helloTime > 1.4 ? 0 : 1 - Math.min(1, n.rub * 2.4 + (stroking ? 0.5 : 0));
    if (tickling(now)) {
      telling = true;
      on.tickle(pet.acts.tickle.level);
    } else if (telling) {
      telling = false;
      if (stroking) {
        // 收尾时手还没停：从头攒起，过两秒再磨牙，先让收尾那句话说完
        strokeTime = strokeLength = 0;
        bruxAt = now - 1200;
      }
      on.tickle(null);
    }
    if (stroking || asleep) nextWash = now + 9350;
    if (now > nextWash + 2436) nextWash = now + 15964;
    if (now >= nextWash && !asleep && !stroking && !n.act) {
      n.cleanTime = (now - nextWash) / 1e3;
      n.wash = pulse(n.cleanTime, 0.344, 2.02, 2.436);
    }
    if (blend && now >= blend.end) blend = null;
    if (blend) {
      Object.assign(n, blend.state);
      const d = 1 - smoothstep(now, blend.start, blend.end);
      n.returnAmount = d;
      n.wave *= d;
      n.wash *= d;
      n.feed *= d;
      n.act *= d;
    }
    // 个子小的凑近一点看
    const size = PETS[character].size, wide = restZoom(character);
    if (Math.abs(near - wide) > 1e-3) { near = wide; shelve(); }
    // 站起来、蹦起来时镜头稍微退一点，耳朵别出画
    const roomy = n.act === 1 && now < actAt + ACT_TIME[actKind] * 780 && (size > 0.8 || PETS[character].hamster) ? { stand: 0.26, kiss: -0.15, scale: 0.1, tickle: 0.07, peek: 0.05 }[actKind] || 0 : 0;
    // 颊囊里的存货过一会儿慢慢消下去
    const pack = (n.pouch = pouches[character] ||= [0, 0]);
    if (!(n.act && actKind === 'pouch')) for (const k of [0, 1]) pack[k] = Math.max(0, pack[k] - dt / 1200); // 存货一直鼓着，回了家才掏出来
    const step = landAt === FAR ? 0 : LAND * (1 - clamp((now - landAt) / 620, 0, 1)) ** 3, moved = step !== landing;
    landing = step;
    if (Math.abs(zoomOut - wide - roomy) > 5e-4) {
      zoomOut = damp(zoomOut, wide + roomy, roomy ? 4 : 5.5, dt);
      lens();
    } else if (moved) lens();
    backdrop.busy(n.act ? actKind : '');
    backdrop.width((viewHeight() / (1 - landing) / 2) * aspect); // 落定的那一下，身边的东西不跟着挪
    pet.h.uniforms.night.value = backdrop.update(angle, aspect, dt, pet.root.scale.x, pose.air, PETS[character].hamster ? 0 : 1, pose.rear);
    pose = pet.tick((now - startedAt) * 0.001, n, dt);
    litter(n, dt);
  }
  // 嘴边掉渣、罐子、碟子底下的渣让开。只看，不碰鼠鼠
  function litter(n, dt) {
    const eating = n.act === 1 ? actKind : n.feed > 0 ? SNACK_KINDS[snack] : '', due = CRUMBS[eating], t = n.act === 1 ? n.actTime : n.eatTime, size = pet.root.scale.x, face = PETS[character].hamster ? 1.9 : 2.069;
    if (due && !blend && crumbed < due.length && t >= due[crumbed][0]) {
      const last = crumbed === due.length - 1, k = full && last && eating === 'berry' ? 'o' : due[crumbed][1], r = (face - 0.05) * size; crumbed++;
      crumbs.add(k, { x: Math.sin(0.525) * r, y: 0.42 * size, z: Math.cos(0.525) * r });
      on.crumb(k);
    }
    const dish = eating === 'yogurt', d = (2.35 + (face - 2.069) * 0.92) * size;
    crumbs.plate(dish ? { x: Math.sin(0.525) * d, z: Math.cos(0.525) * d, r: 0.52 * size } : null);
    crumbs.tick(dt, angle);
    backdrop.ripple(crumbs.wave);
    // 秤、碟子、纸板要用地方的时候，罐子往边上挪一挪
    jar.tick(dt, n.act === 1 && (actKind === 'scale' ? !jar.wide || turn < -0.2 : (['yogurt', 'peek'].includes(actKind) && !jar.wide) || (['yogurt', 'peek', 'pouch'].includes(actKind) && turn < -0.1)));
  }
  function frame(now = performance.now()) {
    if (!active || !pet) return;
    if (now - lastFrame > 250) { fpsAt = now; fpsFrames = frames; slow = 0; } // 切走过、卡了一下，都不算跑得慢
    advance(now);
    renderer.render(scene, camera);
    frames++;
    if (now - fpsAt <= 2260) return;
    fps = ((frames - fpsFrames) * 1e3) / (now - fpsAt);
    if (now - startedAt > 2500) {
      if (fps < 23) {
        fast = 0;
        if (++slow > 1 && downgrades < 2) step(1); // 连着两回都慢才降
      } else {
        slow = 0;
        // 降过以后一直很顺，就升回去试试；升上去又慢的那档不再试
        if (fps > 50 && downgrades > floor && ++fast > 6) step(-1);
      }
    }
    fpsFrames = frames;
    fpsAt = now;
  }

  function step(d) {
    if (d > 0 && raised) floor = downgrades + 1;
    raised = d < 0;
    downgrades += d;
    quality = 0.85 ** downgrades;
    slow = fast = 0;
    for (const b of bodies) if (b) thin(b);
    layout();
  }

  function setPet(i) {
    if (!PETS[i]) return;
    endTouch(true);
    if (asleep) on.sleep(false);
    asleep = false;
    character = i;
    blend = null;
    const next = body(i);
    if (next !== pet) {
      if (pet) pet.root.visible = false;
      pet = next;
      pet.root.visible = true;
      backdrop.track(pet.arms.shadows, pet.arms.snackShadow);
    }
    pet.setPet(i);
    pet.root.rotation.y = angle;
    crumbs.fit((PETS[i].hamster ? 1.78 : 1.95) * PETS[i].size, hasNest);
  }

  // 编好的着色器和毛的数据要到头一回真画出来才送进显卡，全挤在进门那一下会顿。
  // 趁空闲一件一件先画到画布角上一个像素里，小窝下一帧就盖掉了
  const primed = new WeakSet();
  let priming = 0;
  function prime() {
    if (active || !pet) return;
    const all = [], lit = bodies.map((b) => b?.root.visible);
    scene.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) all.push([o, o.visible]); });
    const next = all.find(([o]) => !primed.has(o) && o.visible);
    if (!next) return;
    const r = renderer, was = [r.toneMapping, r.toneMappingExposure, r.outputColorSpace, r.shadowMap.enabled, r.getScissorTest(), r.getRenderTarget(), r.shadowMap.type], box = r.getScissor(new Vector4());
    r.toneMapping = NoToneMapping; r.toneMappingExposure = 1; r.outputColorSpace = SRGBColorSpace; r.shadowMap.enabled = false; r.shadowMap.type = PCFShadowMap;
    r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, 1, 1);
    for (const b of bodies) if (b) b.root.visible = true;
    const began = performance.now(), cull = [];
    for (const [o] of all) { cull.push(o.frustumCulled); o.frustumCulled = false; o.visible = false; }
    try {
      for (const [o, seen] of all) {
        if (!seen || primed.has(o)) continue;
        o.visible = true; r.render(scene, camera); o.visible = false; primed.add(o);
        if (performance.now() - began > 12) break;
      }
    } finally {
      all.forEach(([o, seen], i) => { o.visible = seen; o.frustumCulled = cull[i]; });
      bodies.forEach((b, i) => b && (b.root.visible = lit[i]));
      [r.toneMapping, r.toneMappingExposure, r.outputColorSpace, r.shadowMap.enabled] = was;
      r.setScissor(box); r.setScissorTest(was[4]); r.setRenderTarget(was[5]); r.shadowMap.type = was[6];
    }
    priming = setTimeout(prime, 120);
  }

  // 平常看它的时候镜头退多少：棚子、窝垫要多留点地方，个子小的凑近一点看
  function restZoom(i) {
    return (tall ? 0.36 : hasHood ? 0.31 : hasNest ? 0.213 : 0) + (PETS[i].hamster ? (PETS[i].size - 1) * 0.5 : 0);
  }
  // 第 i 只坐好以后，脑袋（连耳朵）在屏幕上的方框，窝里的镜头照着它推过来。还没换成它也问得到
  const eye = new PerspectiveCamera(30, 1, 0.1, 52);
  function headRect(i = character, near = 0) {
    eye.copy(camera, false);
    eye.fov = (2 * Math.atan(((viewHeight() / ((1 + zoomOut) * (1 - landing))) * (1 + restZoom(i)) * (1 - near)) / 2 / DISTANCE) * 180) / Math.PI;
    eye.updateProjectionMatrix();
    const { size, hamster } = PETS[i], p = v3(0, 0.27, hamster ? 0.5 : 0.62).applyAxisAngle(v3(0, 1, 0), 0.59).add(v3(0, 0.853, 0.54)).multiplyScalar(size).applyAxisAngle(v3(0, 1, 0), -0.805 + turn);
    const r = 0.74 * size, side = v3(r, 0, 0).applyQuaternion(eye.quaternion).add(p).project(eye), q = p.project(eye);
    const w = Math.abs(side.x - q.x) * W, x = ((q.x + 1) * W) / 2, y = ((1 - q.y) * H) / 2;
    return { x: x - w / 2, y: y - w / 2, w, h: w };
  }

  const saved = {};
  // land：从窝里推过来的，镜头再往后落一点点站稳
  function start(land = false) {
    if (active) return;
    clearTimeout(priming);
    active = true;
    Object.assign(saved, {
      toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure,
      space: renderer.outputColorSpace, shadow: renderer.shadowMap.enabled, shadowType: renderer.shadowMap.type, autoClear: renderer.autoClear,
    });
    renderer.toneMapping = NoToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.autoClear = true;
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    const now = performance.now();
    lastFrame = fpsAt = startedAt = now;
    fpsFrames = frames;
    nextWash = now + 9300;
    landAt = land ? now : FAR;
    landing = land ? LAND : 0;
    if (!pet) setPet(character);
    layout();
  }
  function stop() {
    if (!active) return;
    endTouch(true);
    if (asleep) on.sleep(false);
    asleep = false;
    blend = null;
    state.sleep = 0;
    active = false;
    landing = 0;
    landAt = FAR;
    if (telling) on.tickle(null);
    telling = false;
    canvas.style.cursor = '';
    renderer.toneMapping = saved.toneMapping;
    renderer.toneMappingExposure = saved.exposure;
    renderer.outputColorSpace = saved.space;
    renderer.shadowMap.enabled = saved.shadow;
    renderer.shadowMap.type = saved.shadowType;
    renderer.autoClear = saved.autoClear;
  }
  layout();

  return {
    setPet,
    setView(a) {
      turn = a;
    },
    setDecor(d) {
      const g = partOf('shelter', sceneOf(d).shelter); // d：新的六格，或者旧的五个开关
      backdrop.aspect(aspect);
      backdrop.decor(d);
      hasNest = !!g.shows?.includes('nest');
      hasHood = !!g.shows?.includes('hood');
      tall = !!g.tall;
      crumbs.fit((PETS[character].hamster ? 1.78 : 1.95) * PETS[character].size, hasNest);
    },
    // 身边的布置换了：鼻子嘴巴动一下
    notice() {
      if (!asleep && pointer === null) chirpAt = performance.now() + 120;
    },
    // secs：多久变过去；0 立刻；不说就是平常那样快快地过去
    setLight(night, secs) {
      backdrop.light(night, secs);
    },
    headRect,
    act,
    jar,
    crumbs,
    // 抖一抖垫子，渣就滚下去了。鼠鼠跟着一激灵
    shake() {
      if (!crumbs.shake()) return false;
      if (pointer === null) chirpAt = performance.now() + 180;
      return true;
    },
    // 点的是不是垫子上的渣
    onCrumbs(e, reach = 30) {
      const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      let near = Infinity;
      crumbs.each((a, b, c) => { const p = toScreen(crumbs.root, v3(a, b, c)); near = Math.min(near, Math.hypot(p[0] - x, p[1] - y)); });
      return near < reach && !pick(e);
    },
    // 颊囊里有多少（0..1）；给了 v 就改成 v
    pouch(i, v) {
      if (v !== undefined) pouches[i] = [v, v];
      return pouches[i] ? (pouches[i][0] + pouches[i][1]) / 2 : 0;
    },
    start,
    stop,
    frame,
    resize(w, h) {
      if (pointer !== null) endTouch(true);
      W = Math.max(1, w);
      H = Math.max(1, h);
      layout();
    },
    pointer: { down, move, up, cancel },
    key,
    ready: (i) => { body(i); }, // 只把身子做好，着色器另外编
    // 空闲时提前把两副身子做好、着色器编译好，之后切换不卡
    warm(both = true) {
      if (!pet) setPet(character);
      if (both) for (const i of [0, PETS.findIndex((p) => p.hamster)]) body(i);
      const seen = bodies.map((b) => b?.root.visible), type = renderer.shadowMap.type;
      renderer.shadowMap.type = PCFShadowMap; // 影子的种类也算在着色器里，要跟进场以后一样
      for (const b of bodies) if (b) b.root.visible = true;
      try {
        renderer.compile(scene, camera);
      } catch {}
      renderer.shadowMap.type = type;
      bodies.forEach((b, i) => b && (b.root.visible = seen[i]));
      clearTimeout(priming);
      priming = setTimeout(prime, 150);
    },
    get active() {
      return active;
    },
    probe() {
      const i = (o, p) => toScreen(o, p).map(Math.round);
      return {
        triangles: renderer.info.render.triangles, fps: Math.round(fps), frames, angle, character,
        paw: pawOnScreen(), grip: state.grip, depth: state.depth, active: pointer !== null, latency,
        belly: i(pet.spine, v3(0.78, 1.1, -0.21)), nose: i(pet.face.nose, v3(0, 0, 0.06)),
        ear: i(pet.ears[1].pivot, v3(0, 0.24, 0.061)), head: i(pet.head, v3(0.14, 1.12, 1.37)),
        sleep: state.sleep, feed: state.feed, food: snack, wash: state.wash, wave: state.wave,
        act: state.act, actKind: state.actKind, actTime: state.actTime,
        tickle: tickling() ? { level: pet.acts.tickle.level, hops: pet.acts.tickle.hops, left: ACT_TIME.tickle - state.actTime } : null, bed: hasNest, cover: hasHood,
        brux: bruxCount, pulse: state.brux, lean: state.rub, nuzzle: state.nuzzle, ...pose,
      };
    },
    debug: { state, scene, camera, bodies, backdrop },
  };
}
