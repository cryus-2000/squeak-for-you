import { MathUtils, NoToneMapping, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, SRGBColorSpace, Vector3, Vector4 } from 'three';
import { createBackdrop } from './backdrop.js';
import { createPet } from './pet.js';
import { TICKLE } from './acts.js';
import { PETS } from '../pets.js';

const { damp, clamp, smoothstep } = MathUtils;
const v3 = (...i) => new Vector3(...i);
const DISTANCE = 10.7;
const FAR = -1e5;
const HOOKS = ['touch', 'stroke', 'brux', 'release', 'silence', 'hint', 'sleep', 'act', 'tickle'];
const SNACK_KINDS = ['feed', 'apple', 'berry'];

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

// 新动作的总时长（秒）
export const ACT_TIME = { yogurt: 5.4, peek: 3.9, stand: 4.6, scale: 4.8, pouch: 6.2, tickle: TICKLE };

export function createCloseup({ renderer, canvas, lite = false, hooks = {} }) {
  const on = Object.fromEntries(HOOKS.map((k) => [k, (...a) => hooks[k]?.(...a)]));
  const camera = new PerspectiveCamera(30, 1, 0.1, 52);
  const scene = new Scene();
  const raycaster = new Raycaster();
  const backdrop = createBackdrop(scene);
  const bodies = [null, null]; // 大鼠一副身子，仓鼠一副身子，用到才做
  let pet = null;
  let active = false;
  let W = Math.max(1, canvas.clientWidth || innerWidth);
  let H = Math.max(1, canvas.clientHeight || innerHeight);

  const state = {
    hover: v3(), hit: v3(), slide: v3(), depth: 0, side: 1, rub: 0, chin: 0, nuzzle: 0, brux: 0,
    boggling: 0, feed: 0, wave: 0, wash: 0, sleep: 0, chirp: 0, grip: 0, food: 0, returnAmount: 1,
    act: 0, actKind: '', actTime: 0, grams: null, pouch: [0, 0], scratch: 0,
  };
  let aspect = W / H, turn = 0, angle = -0.805, character = 0, pointer = null, pose = {};
  let bruxAt = FAR, chirpAt = FAR, releasedAt = FAR, eatAt = FAR, waveAt = FAR, washAt = FAR, gripAt = FAR, actAt = FAR;
  let scratch = 0, telling = false; // 挠痒痒那一小段里手划得多快
  let actKind = '', nuzzlePower = 0, bruxCount = 0;
  let strokeTime = 0, strokeLength = 0, strokeSpeed = 0, lastPoint = v3(), onFur = false, onChin = false;
  let pressSpeed = 0, pressGoal = 0, touchAt = 0, moveAt = 0, hoverAt = 0, latency = 0;
  const pouches = {};
  const slideGoal = v3(), hoverGoal = v3(), hitGoal = v3();
  let quality = 1, downgrades = 0, slow = 0, fast = 0, floor = 0, raised = false, hasHood = false, hasNest = false, zoomOut = 0;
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
  const viewHeight = () => Math.max(H < 550 ? 4.17 : 3.92, (lite ? 4.52 : 4.81) / aspect) * (1 + zoomOut);
  function lens() {
    camera.fov = (2 * Math.atan(viewHeight() / 2 / DISTANCE) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }
  function layout() {
    aspect = W / H;
    camera.aspect = aspect;
    const shift = (W < 856 && H >= 550) || W < 470 ? Math.min(59, H * 0.066) : Math.min(30, H * 0.042);
    camera.setViewOffset(W, H, 0, shift, W, H);
    camera.position.set(0, 0.873 + DISTANCE * 0.195, DISTANCE * 0.9808);
    camera.lookAt(0, 0.873, 0);
    lens();
    camera.updateMatrixWorld();
    if (!active) return;
    renderer.setPixelRatio(Math.min(lite ? 2 : 1.55, devicePixelRatio, Math.sqrt(235e4 / (W * H))) * quality);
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
  const isFavourite = (p) => FAVOURITE[character](p);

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
  const keySpot = () => (character === 10 ? [1.2, 0.9, 0.95] : [0.21, 1.21, 1.22]);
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
    n.boggling = smoothstep(l, -12, 58) * (1 - smoothstep(l, 929, 1200));
    n.chirp = Math.max(0, 1 - (now - chirpAt) / 198);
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
    const size = PETS[character].size, close = PETS[character].hamster ? (size - 1) * 0.5 : 0;
    const wide = (hasHood ? 0.31 : hasNest ? 0.213 : 0) + close;
    // 站起来、蹦起来时镜头稍微退一点，耳朵别出画
    const roomy = n.act === 1 && now < actAt + ACT_TIME[actKind] * 780 && (size > 0.8 || PETS[character].hamster) ? { stand: 0.26, scale: 0.1, tickle: 0.07, peek: 0.05 }[actKind] || 0 : 0;
    // 颊囊里的存货过一会儿慢慢消下去
    const pack = (n.pouch = pouches[character] ||= [0, 0]);
    if (!(n.act && actKind === 'pouch')) for (const k of [0, 1]) pack[k] = Math.max(0, pack[k] - dt / 32);
    if (Math.abs(zoomOut - wide - roomy) > 5e-4) {
      zoomOut = damp(zoomOut, wide + roomy, roomy ? 4 : 5.5, dt);
      lens();
    }
    pet.h.uniforms.night.value = backdrop.update(angle, aspect, dt, pet.root.scale.x, pose.air, PETS[character].hamster ? 0 : 1, pose.rear);
    pose = pet.tick((now - startedAt) * 0.001, n, dt);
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

  const saved = {};
  function start() {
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
      backdrop.decor(d);
      hasNest = !!d.nest;
      hasHood = !!d.hood;
    },
    setLight(night) {
      backdrop.light(night);
    },
    act,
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
