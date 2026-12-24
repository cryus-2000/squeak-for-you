// 特写画面的下一行：一起玩、转一转、换个景，和放回窝里；挑哪只在上一行。手感在 src/close/closeup.js
import { createCloseup, ACT_TIME } from '../close/closeup.js';
import { NoToneMapping, SRGBColorSpace } from 'three';
import { ICONS } from '../icons.js';
import { PETS } from '../pets.js';
import { TICKLE } from '../sim/copy.js';
import { Tile } from './dock.js';
import { PLAYS, ROWS, dots, petRow } from './markup.js';
import { createScenery } from './scenery.js';
import { heldKeys } from './keys.js';

const { max, min, random, round, abs, PI } = Math;

export function createCloseView({ renderer, canvas, lite, sim, sound, ui }) {
  const { $, all, word } = ui, save = sim.state, dock = ui.dock; let angle = 0; // 转到哪儿了，-125 到 125
  let held = false, tap = null, owe = null, strokeAt = 0, bondAt = 0, cheer = false, cheerTimer = 0, sat = {};
  let touching = false, asleep = false, callAt = -1e9, nextCall = 0, act = 0, live = false, fun = null;
  let kissing = 0; // 正凑过来的那几秒

  const roomy = matchMedia('(min-width:1181px) and (min-height:760px)'); // 地方小的时候气泡和提示会叠在一起，克数就写进提示里
  const loud = () => !save.mute && ui.audible;
  function call(now, speed) {
    if (now - callAt < 700) return;
    callAt = now; nextCall = now + 1200 + random() * 1200;
    if (loud()) sound.squeak(save.which, speed);
    if (!fun && (!loud() || !$('#word').classList.contains('shown'))) word(PETS[save.which].call, 770);
  }
  const closeup = createCloseup({ renderer, canvas, lite, hooks: {
    touch() {
      if (touching || !live) return; // 挑花色的时候也用这副身子，那时候摸了不算数
      touching = true; stopAct(); clearTimeout(cheerTimer);
      if (loud() || save.music) { const first = !ui.started; if (first) { ui.started = true; setTimeout(() => { sound.unlock(); call(performance.now()); }, 0); } else { sound.unlock(); call(performance.now()); } }
      else call(performance.now());
      sim.touch(save.which); kissing = 0;
    },
    stroke(dt, speed, favourite) {
      if (!live || !touching || !Number.isFinite(dt) || dt <= 0) return;
      const now = strokeAt = performance.now();
      sat[save.which] = (sat[save.which] || 0) + dt;
      if (loud()) sound.rustle(speed);
      if (now >= nextCall) call(now, speed);
      if (sim.stroke(save.which, dt, favourite)) { closeup.jar.drop(save.seeds); ui.seeds(); bar(); hop($('.tie .purse')); if (loud()) sound.play('coin', null, 0.12); }
      if (now > bondAt) { bondAt = now + 250; tie(); }
    },
    brux() { if (!live) return; sim.brux(save.which); nextCall = max(nextCall, performance.now() + 1080); if (loud()) sound.brux(save.which); else word('咯吱…', 840); },
    release() { if (touching) { touching = false; tie(); ui.persist(); if (cheer || sim.kissDue(save.which)) cheerTimer = setTimeout(celebrate, 1350); } },
    silence() { touching = false; tie(); if (live) { sound.stop(); word(''); } },
    hint: (...a) => live && word(...a),
    crumb() { if (live) save.crumbs = closeup.crumbs.text; },
    // 挠痒痒那几秒：挠得越快 level 越高。没人挠它也会自己蹦两下，照样算一起玩过
    tickle(level) {
      const f = fun, sec = f ? (performance.now() - f.at) / 1000 : 0; if (!f) return;
      if (level === null) { settle(); if (live && sec > 6) { word(f.top < 0.15 ? TICKLE.idle : TICKLE.end, 2200); nextCall = performance.now() + 2300; } return; }
      f.top = max(f.top, level); const step = f.top > 0.72 ? 2 : f.top > 0.3 ? 1 : 0;
      if (step > f.step && sec > f.next) { f.step = step; f.next = sec + 1.5; word(step > 1 ? TICKLE.wild : TICKLE.more, 1900); }
    },
    sleep(on) { asleep = on; sound.sleep(on); dock.refresh(); },
  } });

  // 挠痒痒这一段算数了：做完，或者挠到一半去做别的
  function settle() {
    const f = fun; fun = null; if (!f) return; const idle = f.top < 0.15;
    if (!idle || performance.now() - f.at > 5500) { sim.closeAct(f.i, 'tickle', { idle }); ui.refresh(); if (live) tie(); }
  }

  // 喂到一半被打断，没吃着的那份放回罐子
  function stopAct() { clearTimeout(act); kissing = 0; if (owe) { sim.returnSnack(owe); owe = null; } }
  // 名字底下那一条：称呼、五格、瓜子。摸着的时候正在涨的那格会亮
  function tie() {
    const b = sim.bond(save.which), el = $('#bond'), html = `<b>${b.title}</b>${dots(b)}`;
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
    el.classList.toggle('growing', touching);
  }
  function hop(el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  // 熟了一级：等手停下来，它站起来凑近你
  function celebrate() {
    const i = save.which, top = sim.kissDue(i); if (!live || touching || !(cheer || top)) return;
    if (top) { if (asleep || fun || ui.moving || document.hidden || ui.root.querySelector('dialog[open]')) return void (cheerTimer = setTimeout(celebrate, 1500)); return kiss(i); }
    cheer = false; hop($('#bond')); if (asleep) return;
    const r = closeup.act('stand'); if (!r.skipped) { tick('stand', r.delay); call(performance.now(), 0.4); }
  }
  // 熟到头的那一下，每只就这一次：凑过来，拿鼻尖碰碰你。先记下再演，中途走开也算
  function kiss(i) {
    cheer = false; sim.kissed(i); hop($('#bond'));
    if (ui.scenes.brief()) return ui.note(ui.scenes.line(i), 5200, 1);
    const r = closeup.act('kiss'); if (r.skipped) return; const id = (kissing = performance.now());
    if (loud()) { sound.play('squeak', i, 0.22); sound.tick('stand', r.delay, i); }
    setTimeout(() => { if (live && kissing === id) ui.note(ui.scenes.line(i), 5200, 1); }, (r.delay + 1.3) * 1000);
    act = setTimeout(() => { kissing = 0; }, (r.delay + 3.2) * 1000);
  }
  function title() {
    const p = PETS[save.which];
    ui.text('#name', p.name); $('#name').classList.toggle('long', p.name.length > 3); ui.text('#kind', p.type); ui.text('#secret', p.hint);
    canvas.setAttribute('aria-label', `揉一揉${p.name}，也可以按住空格`);
  }
  function choose(i) {
    settle(); closeup.setPet(i); stopAct(); clearTimeout(cheerTimer); cheer = false;
    save.which = i;
    all('[data-pet]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.pet === i));
    if (live) { title(); tie(); bar(); }
    reveal();
  }
  // 名单能左右滑，选中的那只要看得见
  function reveal(smooth) {
    const b = $(`[data-pet="${save.which}"]`), box = b.parentElement; if (b.hidden) return;
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: box.scrollLeft + b.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - b.offsetWidth) / 2, behavior: smooth && !ui.calm ? 'smooth' : 'auto' });
    fade();
  }
  function fade() { const n = $('.pets'); n.classList.toggle('more-left', n.scrollLeft > 4); n.classList.toggle('more-right', n.scrollLeft < n.scrollWidth - n.clientWidth - 4); }
  $('.pets').addEventListener('scroll', fade, { passive: true });
  $('.pets').addEventListener('wheel', (e) => { if (abs(e.deltaY) > abs(e.deltaX)) { $('.pets').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  $('.pets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pet]'), i = b && +b.dataset.pet; if (!b || i === save.which) return;
    callAt = -1e9; word(''); sim.rise(); choose(i); reveal(true); ui.persist();
  });
  const redraw = () => { $('.pets').innerHTML = petRow(); all('[data-pet]').forEach((b) => { b.hidden = !sim.here(+b.dataset.pet); b.setAttribute('aria-pressed', +b.dataset.pet === save.which); }); };
  redraw(); // 外壳画出来的时候存档还没读

  function look() {
    const v = angle, el = $('#view'); closeup.setView(v / 100); if (!el) return; // 滑杆在“转一转”那块布上，没铺开就没有
    if (Number(el.value) !== v) el.value = v; el.setAttribute('aria-valuetext', v === 0 ? '正面' : `${v < 0 ? '向左' : '向右'}${round((abs(v) * 1.8) / PI)} 度`);
  }
  // A、D 按着转
  const turning = heldKeys(); let turnedAt = 0, spun = 0;
  function twirl(now) {
    const dt = min(0.05, (now - turnedAt) / 1000); turnedAt = now; if (turning.on && document.querySelector('dialog[open]')) turning.clear(); const [x] = turning.frame(dt, ui.calm); if (!x) return void (spun = 0);
    spun -= x * 85 * dt; const n = Math.trunc(spun); if (n) { spun -= n; angle = max(-125, min(125, angle + n)); look(); }
  }
  // 转好了接着就摸：点外面收布的那一下照样落在它身上
  dock.define('view', { label: '转一转', cls: 'spin', through: true, drawn: look, draw: () => `<div class="twirl"><label for="view">转一转</label><input id="view" type="range" aria-label="视角" min="-125" max="125" step="1" value="0"><button class="front" data-do="front">${ICONS.reset}回正</button></div>`, act() { angle = 0; look(); } });
  $('#dock .cloth').addEventListener('input', (e) => { if (e.target.id === 'view') { angle = Number(e.target.value); look(); } });

  // —— 换个景 ——  货架在 scenery.js
  const tick = (kind, delay) => { if (loud()) { sound.unlock(true); sound.tick(kind, delay, save.which); } };
  const scenery = createScenery({ ui, sim, sound, host: {
    apply, sound: (kind) => tick(kind), light(night) { save.auto = false; save.night = night; ui.light(); },
    notice() { if (live && !asleep && !touching && loud()) sound.squeak(save.which, 0.3); closeup.notice(); }, bar: () => bar(),
    open() { closeup.pointer.cancel(); if (save.seeds >= 3 && !save.noticed) { save.noticed = true; bar(); ui.persist(); } },
  } });
  function apply(secs) { const { decor, night } = scenery.dress(ui.isNight()); closeup.setDecor(decor); closeup.setLight(night, secs); ui.root.classList.toggle('night', night); }

  // —— 下一行 ——  看着没有的东西时，大按钮换成“换几颗”；别的时候都是放回窝里
  let paid = -1e9; // 刚换好那一下，大按钮又变回放回窝里：手快多点的一下不算
  function bar() {
    if (!live) return; const t = scenery.offer;
    dock.show('close', [
      { id: 'play', label: '一起玩', icon: 'ball', tray: 'romp' },
      { id: 'view', label: '转一转', icon: 'view', tray: 'view' },
      { id: 'scenery', label: '换个景', icon: 'blanket', tray: 'scenery', cls: save.noticed || save.seeds < 3 ? '' : 'glow' }, // 头一回攒够换点什么，亮一圈
      // 学本事接在这儿：open(sim).lesson 成了以后，末尾加一格 { id: 'lesson', label: '学本事', … }
    ], t ? { label: t.label, off: !t.go, pay: t, keep: true, go() { paid = performance.now(); t.go(); } } : { label: '放回窝里', icon: 'home', tone: 'soft', keep: true, go: () => performance.now() - paid > 700 && ui.toHome() });
    room();
  }
  // 宽屏上挑谁的那排和下一行并排，让出下一行的地方
  const room = () => { $('#where').style.setProperty('--taken', `${$('#dock .barline').offsetWidth}px`); fade(); };

  // —— 垫子 ——
  const LITTER = '垫子上攒了不少渣，点一下渣就能抖干净。';
  let told = false;
  function shake() {
    if (!closeup.shake()) return;
    save.crumbs = ''; told = true; ui.note('', 0, LITTER); if (loud()) { sound.unlock(true); sound.play('paper', null, 0.8); } word('抖干净了', 1300); ui.persist();
  }
  // —— 一起玩 ——  三行：吃的、逗它、照料。每样还剩几份，吃了多少，铺开的时候现算
  const fits = (i, p) => (!p.only || (p.only === 'hamster') === !!PETS[i].hamster) && sim.eats(i, p.key) && (p.key !== 'shake' || closeup.crumbs.count > 0);
  function plate(p) {
    const i = save.which, f = p.key === 'berry' && sim.snackFor(p.key), q = f && sim.snacks(PETS[i].home).find((g) => g.key === f); if (!q) return { small: '' };
    const it = sim.shop(PETS[i].home).find((g) => g.key === f && g.kind === 'treat'); return { small: q.left ? `${q.left} 份` : it.locked ? '以后会有' : `${q.cost} 颗一包`, cls: !q.left && it.locked ? 'yet' : '' };
  }
  dock.define('romp', { label: '一起玩', from: 'romp', cls: 'romp', draw() {
    const i = save.which, n = sim.belly(i), p = PETS[i].name, L = ROWS.map(([k, name]) => [name, PLAYS.filter((q) => q.row === k && fits(i, q))]), most = max(...L.map((q) => q[1].length)); // 三行对齐：都按最多的那行分
    return `<p class="hint" role="status">${asleep ? '轻轻摸一下就醒了。' : n > 0.92 ? `${p}肚子圆滚滚的，吃饱了。` : n > 0.4 ? `${p}吃了个半饱。` : '喂完去称一称，真的会变重哦。'}</p>` + L.map(([name, list]) => `<div class="line3" style="--n:${most}"><h3>${name}</h3>${list.map((q) => Tile({ id: q.key, icon: q.icon, label: q.key === 'sleep' && asleep ? '叫醒' : q.name, ...plate(q) })).join('')}</div>`).join('');
  }, act(k) { closeup.pointer.cancel(); play(k); } });

  function play(kind) {
    dock.close(); canvas.focus({ preventScroll: true }); // 接着按空格就能摸
    if (kind === 'shake') return shake();
    stopAct(); clearTimeout(cheerTimer);
    // 蓝莓吃的是买来的那些，和窝里撒的是同一罐。碟子里的酸奶、苹果、瓜子管够（窝里撒的酸奶溶豆是另一样东西）
    const f = sim.snackFor(kind), stock = kind === 'berry' && sim.snacks(PETS[save.which].home).find((q) => q.key === f && q.cost);
    if (stock) {
      if (!stock.left) { const b = sim.buy(f); if (!b.ok) return ui.note(`${stock.name}：${b.why}。`, 0, 1); if (loud()) sound.play('coin'); ui.seeds(); ui.note(`拿了一包${stock.name}，先喂一份。`, 2400, 1); }
      sim.useSnack(f); owe = f;
    }
    settle(); const i = save.which, w = kind === 'scale' ? sim.weigh(i) : null, stuffed = f && sim.belly(i) > 0.92, r = closeup.act(kind, w ? { grams: w.g } : { full: stuffed });
    if (r.skipped) return stopAct();
    fun = kind === 'tickle' ? { i, at: performance.now() + r.delay * 1000, top: 0, step: 0, next: 1.2 } : null; if (fun) word(TICKLE.hint, 2600);
    if (kind !== 'sleep' && asleep) { asleep = false; sound.sleep(false); }
    if (!r.waking) tick(kind, r.delay);
    if (w) act = setTimeout(() => { if (roomy.matches) { word(`${w.g} 克`, 2600); ui.note(w.text); } else ui.note(`${w.g} 克。${w.text}`, 0, 1); }, r.show * 1000);
    else if (!r.waking && !fun) act = setTimeout(() => {
      const was = sim.bond(i); owe = null; sim.closeAct(i, kind); ui.refresh(); if (!live) return; tie();
      const b = sim.bond(i); if (b.level === was.level && b.progress > was.progress) ui.gain($('.tie .purse'), '更熟了一点');
      if (stuffed && sim.belly(i) > 0.92) word(kind === 'berry' ? '饱了，剩一半' : '吃饱了', 1900);
      if (closeup.crumbs.count > 9 && !told) { told = true; ui.note(LITTER, 5200); }
    }, (r.delay + (ACT_TIME[kind] || 2.4) * 0.65) * 1000);
  }

  // —— 空格也能摸 ——
  // 按住空格，就等于在它头上来回揉，跟拿鼠标划是一回事。汤圆怕手从头顶来，揉侧脸
  const PAD = -7; // 空格算哪根手指
  const hand = (t) => { const at = closeup.probe().head, box = canvas.getBoundingClientRect(), R = Math.min(box.width, box.height) * 0.034; return { pointerId: PAD, isPrimary: true, button: 0, pointerType: 'pen', clientX: box.left + at[0] + Math.sin(t * 5.2) * R, clientY: box.top + at[1] + Math.cos(t * 5.2) * R * 0.45 }; };
  // 焦点去了别处，松开空格的那一下照样要收到，不然就一直摸下去了
  function letGo() { if (!held) return false; const h = held; held = false; if (h === 'fixed') closeup.key({ type: 'keyup', code: 'Space' }); else closeup.pointer.up(hand(0)); return true; }
  canvas.addEventListener('blur', letGo);
  function key(e) {
    if (e.type === 'keydown' && turning.press(e, ['KeyA', 'KeyD'])) return true;
    if (e.code !== 'Space') return false;
    if (e.type === 'keyup') return letGo() && e.target === canvas;
    if (e.target !== canvas) return false;
    if (held) return true; if (closeup.probe().active) return true;
    if (save.which !== 10 && !PETS[save.which].own) { closeup.pointer.down(hand(0)); held = performance.now(); } // 汤圆怕手从头顶来，直接摸侧脸；自己接回来的，直接摸它喜欢的地方
    if (!closeup.probe().active) held = closeup.key(e) && 'fixed'; // 转过身去、头看不见的时候也走这儿
    return !!held;
  }
  function frame(now) {
    twirl(now);
    if (typeof held === 'number') closeup.pointer.move(hand((performance.now() - held) / 1000));
    closeup.frame(now);
  }
  // 趁还没进来先把身子做好、着色器编好，点“摸摸”的时候不用等
  let warmed = 0;
  function warm() {
    if (live || warmed > 4) return false; // 一样一样备，免得窝里一顿一顿的
    const { toneMapping, shadowMap: { enabled }, outputColorSpace } = renderer;
    renderer.toneMapping = NoToneMapping; renderer.shadowMap.enabled = false; renderer.outputColorSpace = SRGBColorSpace;
    try { [() => closeup.setPet(save.which), () => closeup.setDecor(scenery.dress(ui.isNight()).decor), () => closeup.warm(false), () => closeup.ready(PETS[save.which].hamster ? 0 : PETS.findIndex((p) => p.hamster)), () => closeup.warm()][warmed](); } finally { renderer.toneMapping = toneMapping; renderer.shadowMap.enabled = enabled; renderer.outputColorSpace = outputColorSpace; }
    return ++warmed < 5;
  }

  return {
    closeup, redraw, choose, apply, play, probe: closeup.probe, refit: () => { if (live) { room(); reveal(); } }, // 还没进来的先不量：start 里会量，量一回就要把整个界面排一遍
    // land：从窝里推过来的，镜头再轻轻落一下
    start(i, land) { live = true; sat = {}; closeup.jar.hide(false); closeup.crumbs.load(save.crumbs); closeup.jar.set(save.seeds, true); choose(i); apply(0); look(); closeup.start(land); title(); requestAnimationFrame(() => reveal()); },
    // 脑袋在屏幕上的方框。窝里的镜头推过来之前先问好落在哪儿
    head: (i, near) => { closeup.setDecor(scenery.dress(ui.isNight()).decor); return closeup.headRect(i, near); },
    // 这趟抱着它摸了多少秒
    petted: (i) => sat[i] || 0, leveled(i) { if (live && i === save.which) { cheer = true; tie(); } },
    get kissing() { return !!kissing; }, get drowsy() { return asleep; },
    // 瓜子变了：花掉的罐子里跟着少；抚摸攒的那颗已经掉进去了
    purse(d) { if (d < 0 || !touching) closeup.jar.set(save.seeds); bar(); },
    stop() { dock.close(); stopAct(); clearTimeout(cheerTimer); cheer = false; held = false; kissing = 0; settle(); sim.rise(); scenery.drop(); word(''); live = false; closeup.stop(); sound.sleep(false); angle = 0; look(); },
    frame, warm, resize: (w, h) => closeup.resize(w, h),
    cancel: () => { held = false; closeup.pointer.cancel(); sim.rise(); }, key,
    pointer: { ...closeup.pointer, down(e) { letGo(); tap = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; closeup.pointer.down(e); if (closeup.probe().active) tap = null; },
      // 点在垫子的渣上：抖一抖。手指在鼠鼠身上的时候轮不到这儿
      up(e) { closeup.pointer.up(e); const t = tap; tap = null; if (t && performance.now() - t[2] < 350 && Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 10 && closeup.onCrumbs(e)) shake(); } },
  };
}
