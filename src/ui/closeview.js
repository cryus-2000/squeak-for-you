// 特写画面的按钮：转一转、挑鼠鼠、布置、陪它玩。手感在 src/close/closeup.js
import { createCloseup, ACT_TIME } from '../close/closeup.js';
import { NoToneMapping, SRGBColorSpace } from 'three';
import { PETS } from '../pets.js';
import { DECOR, SHELTERS } from '../store.js';
import { TICKLE } from '../sim/copy.js';
import { PLAYS, dots } from './markup.js';

const { max, random, round, abs, PI } = Math;

export function createCloseView({ renderer, canvas, lite, sim, sound, ui }) {
  const { $, all, word } = ui, save = sim.state, view = $('#view'), confirm = $('#confirm');
  let held = false, strokeAt = 0, bondAt = 0, cheer = false, cheerTimer = 0, sat = {};
  let touching = false, asleep = false, trying = null, callAt = -1e9, nextCall = 0, act = 0, live = false, fun = null;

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
      if (touching) return;
      touching = true; clearTimeout(act); clearTimeout(cheerTimer);
      if (loud() || save.music) { const first = !ui.started; if (first) { ui.started = true; setTimeout(() => { sound.unlock(); call(performance.now()); }, 0); } else { sound.unlock(); call(performance.now()); } }
      else call(performance.now());
      sim.touch(save.which);
      if (sim.finale()) { ui.text('#secret', sim.finale()); sim.finaleSeen(); }
    },
    stroke(dt, speed, favourite) {
      if (!touching || !Number.isFinite(dt) || dt <= 0) return;
      const now = strokeAt = performance.now();
      sat[save.which] = (sat[save.which] || 0) + dt;
      if (loud()) sound.rustle(speed);
      if (now >= nextCall) call(now, speed);
      if (sim.stroke(save.which, dt, favourite)) { ui.seeds(); dot(); hop($('.tie .purse')); if (loud()) sound.play('coin', null, 0.12); }
      if (now > bondAt) { bondAt = now + 250; tie(); }
    },
    brux() { sim.brux(save.which); nextCall = max(nextCall, performance.now() + 1080); if (loud()) sound.brux(save.which); else word('咯吱…', 840); },
    release() { if (touching) { touching = false; tie(); ui.persist(); if (cheer) cheerTimer = setTimeout(celebrate, 1350); } },
    silence() { touching = false; tie(); if (live) { sound.stop(); word(''); } },
    hint: word,
    // 挠痒痒那几秒：挠得越快 level 越高。没人挠它也会自己蹦两下，照样算陪它玩过
    tickle(level) {
      const f = fun, sec = f ? (performance.now() - f.at) / 1000 : 0; if (!f) return;
      if (level === null) { settle(); if (live && sec > 6) { word(f.top < 0.15 ? TICKLE.idle : TICKLE.end, 2200); nextCall = performance.now() + 2300; } return; }
      f.top = max(f.top, level); const step = f.top > 0.72 ? 2 : f.top > 0.3 ? 1 : 0;
      if (step > f.step && sec > f.next) { f.step = step; f.next = sec + 1.5; word(step > 1 ? TICKLE.wild : TICKLE.more, 1900); }
    },
    sleep(on) { asleep = on; sound.sleep(on); $('[data-action="sleep"] b').textContent = on ? '叫醒' : '哄睡'; },
  } });

  // 挠痒痒这一段算数了：做完，或者挠到一半去做别的
  function settle() {
    const f = fun; fun = null; if (!f) return; const idle = f.top < 0.15;
    if (!idle || performance.now() - f.at > 5500) { sim.closeAct(f.i, 'tickle', { idle }); ui.refresh(); if (live) tie(); }
  }

  // 名字底下那一条：称呼、五格、瓜子。摸着的时候正在涨的那格会亮
  function tie() {
    const b = sim.bond(save.which), el = $('#bond'), html = `<b>${b.title}</b>${dots(b)}`;
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
    el.classList.toggle('growing', touching);
  }
  function hop(el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  // 熟了一级：等手停下来，它站起来凑近你
  function celebrate() {
    if (!live || touching || !cheer) return;
    cheer = false; hop($('#bond')); if (asleep) return;
    const r = closeup.act('stand'); if (!r.skipped) { tick('stand', r.delay); call(performance.now(), 0.4); }
  }
  const dot = () => { $('#nest .dot').hidden = save.noticed || save.seeds < 3; };
  function title() {
    const p = PETS[save.which];
    ui.text('#name', p.name); ui.text('#kind', p.type); ui.text('#secret', p.hint);
    canvas.setAttribute('aria-label', `揉一揉${p.name}，也可以按住空格`);
  }
  function choose(i) {
    settle(); closeup.setPet(i); clearTimeout(act); clearTimeout(cheerTimer); cheer = false;
    save.which = i;
    all('[data-pet]').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    all('[data-action]').forEach((b) => { const o = PLAYS.find((p) => p.key === b.dataset.action).only; b.hidden = (!!o && (o === 'hamster') !== !!PETS[i].hamster) || !sim.eats(i, b.dataset.action); });
    if (live) { title(); tie(); }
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
  all('[data-pet]').forEach((b, i) => (b.onclick = () => {
    if (i === save.which) return;
    callAt = -1e9; word(''); sim.rise(); choose(i); reveal(true); ui.persist();
  }));

  function look() {
    const v = Number(view.value); closeup.setView(v / 100);
    view.setAttribute('aria-valuetext', v === 0 ? '正面' : `${v < 0 ? '向左' : '向右'}${round((abs(v) * 1.8) / PI)} 度`);
  }
  view.oninput = look;
  $('#resetView').onclick = () => { view.value = '0'; look(); };

  // —— 布置特写 ——
  function dress() {
    const d = { ...save.equipped };
    if (trying) d[trying.key] = !d[trying.key];
    return { decor: d, night: trying?.key === 'lamp' ? d.lamp : ui.isNight() };
  }
  function apply() { const { decor, night } = dress(); closeup.setDecor(decor); closeup.setLight(night); ui.root.classList.toggle('night', night); }
  function drawShop() {
    ui.seeds();
    for (const { key } of SHELTERS) { const b = $(`[data-item="${key}"]`); b.setAttribute('aria-pressed', save.equipped[key]); b.querySelector('small').textContent = save.equipped[key] ? '收起来' : '搭起来'; }
    for (const d of DECOR) { const b = $(`[data-item="${d.key}"]`); b.setAttribute('aria-pressed', trying === d); b.querySelector('small').textContent = save.equipped[d.key] ? '使用中' : save.owned[d.key] ? '已拥有' : `${d.cost} 颗瓜子`; }
    $('#feed').hidden = !!trying; confirm.hidden = !trying; confirm.disabled = true;
    if (!trying) return;
    const { key, cost, name, original } = trying, owned = save.owned[key], poor = owned ? 0 : max(0, cost - save.seeds);
    confirm.disabled = poor > 0;
    confirm.textContent = poor ? `还差 ${poor} 颗瓜子` : owned ? (save.equipped[key] ? `换回${original}` : `换上${name}`) : `用 ${cost} 颗瓜子换`;
  }
  const tick = (kind, delay) => { if (loud()) { sound.unlock(true); sound.tick(kind, delay, save.which); } };
  $('#nest').onclick = () => {
    closeup.pointer.cancel();
    if (save.seeds >= 3) { save.noticed = true; dot(); ui.persist(); }
    drawShop(); ui.show('#shop', () => { if (trying) { trying = null; apply(); } });
  };
  for (const { key } of SHELTERS) $(`[data-item="${key}"]`).onclick = () => { trying = null; save.equipped[key] = !save.equipped[key]; apply(); drawShop(); ui.persist(); tick(key); };
  for (const d of DECOR) $(`[data-item="${d.key}"]`).onclick = () => { trying = trying === d ? null : d; apply(); drawShop(); };
  confirm.onclick = () => {
    if (!trying || confirm.disabled) return;
    const d = trying, { decor, night } = dress(), owned = save.owned[d.key];
    if (!owned && !sim.buy(d.key).ok) return drawShop();
    trying = null; confirm.disabled = true;
    save.equipped = decor;
    if (d.key === 'lamp') { save.auto = false; save.night = night; }
    ui.persist(); ui.light(); $('#shop').close(); tick(owned ? d.key : 'place'); if (!owned) sound.play('coin');
    word(decor[d.key] ? `换上了${d.name}` : `换回了${d.original}`);
  };

  // —— 陪它玩 ——
  function play(kind) {
    all('dialog[open]').forEach((d) => d.close()); canvas.focus({ preventScroll: true }); // 接着按空格就能摸
    clearTimeout(act); clearTimeout(cheerTimer);
    settle(); const i = save.which, w = kind === 'scale' ? sim.weigh(i) : null, r = closeup.act(kind, w ? { grams: w.g } : {});
    if (r.skipped) return;
    fun = kind === 'tickle' ? { i, at: performance.now() + r.delay * 1000, top: 0, step: 0, next: 1.2 } : null; if (fun) word(TICKLE.hint, 2600);
    if (kind !== 'sleep' && asleep) { asleep = false; sound.sleep(false); }
    if (!r.waking) tick(kind, r.delay);
    if (w) act = setTimeout(() => { if (roomy.matches) { word(`${w.g} 克`, 2600); ui.note(w.text); } else ui.note(`${w.g} 克。${w.text}`, 0, 1); }, r.show * 1000);
    else if (!r.waking && !fun) act = setTimeout(() => { sim.closeAct(i, kind); ui.refresh(); if (live) tie(); }, (r.delay + (ACT_TIME[kind] || 2.4) * 0.65) * 1000);
  }
  $('#play').onclick = () => {
    closeup.pointer.cancel();
    $('#playBoxTitle').textContent = `陪${PETS[save.which].name}玩`;
    $('.playHelp').textContent = asleep ? '轻轻摸一下就醒了。' : '零食管够，不花攒下的瓜子。';
    ui.show('#playBox');
  };
  all('[data-action]').forEach((b) => (b.onclick = () => play(b.dataset.action)));
  $('#feed').onclick = () => play('feed');

  // —— 空格也能摸 ——
  // 按住空格，就等于在它头上来回揉，跟拿鼠标划是一回事。汤圆怕手从头顶来，揉侧脸
  const PAD = -7; // 空格算哪根手指
  const hand = (t) => { const at = closeup.probe().head, box = canvas.getBoundingClientRect(), R = Math.min(box.width, box.height) * 0.034; return { pointerId: PAD, isPrimary: true, button: 0, pointerType: 'pen', clientX: box.left + at[0] + Math.sin(t * 5.2) * R, clientY: box.top + at[1] + Math.cos(t * 5.2) * R * 0.45 }; };
  // 焦点去了别处，松开空格的那一下照样要收到，不然就一直摸下去了
  function letGo() { if (!held) return false; const h = held; held = false; if (h === 'fixed') closeup.key({ type: 'keyup', code: 'Space' }); else closeup.pointer.up(hand(0)); return true; }
  canvas.addEventListener('blur', letGo);
  function key(e) {
    if (e.code !== 'Space') return false;
    if (e.type === 'keyup') return letGo() && e.target === canvas;
    if (e.target !== canvas) return false;
    if (held) return true; if (closeup.probe().active) return true;
    if (save.which !== 10) { closeup.pointer.down(hand(0)); held = performance.now(); } // 汤圆怕手从头顶来，直接摸侧脸
    if (!closeup.probe().active) held = closeup.key(e) && 'fixed'; // 转过身去、头看不见的时候也走这儿
    return !!held;
  }
  function frame(now) {
    if (typeof held === 'number') closeup.pointer.move(hand((performance.now() - held) / 1000));
    closeup.frame(now);
  }
  // 趁还没进来先把身子做好、着色器编好，点“摸摸”的时候不用等
  let warmed = 0;
  function warm() {
    if (live || warmed > 1) return false;
    const { toneMapping, shadowMap: { enabled }, outputColorSpace } = renderer;
    renderer.toneMapping = NoToneMapping; renderer.shadowMap.enabled = false; renderer.outputColorSpace = SRGBColorSpace;
    try { if (!warmed) closeup.setPet(save.which); closeup.warm(warmed > 0); } finally { renderer.toneMapping = toneMapping; renderer.shadowMap.enabled = enabled; renderer.outputColorSpace = outputColorSpace; }
    return ++warmed < 2;
  }

  return {
    closeup, choose, apply, play, probe: closeup.probe, refit: () => reveal(),
    start(i) { live = true; sat = {}; choose(i); dot(); apply(); look(); closeup.start(); title(); requestAnimationFrame(() => reveal()); },
    // 这趟抱着它摸了多少秒
    petted: (i) => sat[i] || 0, leveled(i) { if (live && i === save.which) { cheer = true; tie(); } },
    stop() { clearTimeout(act); clearTimeout(cheerTimer); cheer = false; held = false; settle(); sim.rise(); trying = null; word(''); live = false; closeup.stop(); sound.sleep(false); view.value = '0'; look(); },
    frame, warm, resize: (w, h) => closeup.resize(w, h),
    cancel: () => { held = false; closeup.pointer.cancel(); sim.rise(); }, key,
    pointer: { ...closeup.pointer, down(e) { letGo(); closeup.pointer.down(e); } },
  };
}
