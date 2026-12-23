// 界面的公共部分：提示、面板、设置、声音开关，还有小窝和特写之间怎么走
import { createSim } from '../sim/sim.js';
import { createSound } from '../audio.js';
import { WHO_KEY, isStale, loadSave, writeSave } from '../store.js';
import { HOMES, PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { PARCEL, TALL, TIN } from '../sim/copy.js';
import { createThumbs } from './thumbs.js';
import { createHomeView } from './homeview.js';
import { createCloseView } from './closeview.js';
import { createAlbum } from './album.js';
import { face, markup, nextUp } from './markup.js';

const { max, min, round } = Math;
const CREDITS = [
  ['大鼠的叫声', 'Zabuhailo，CC0', 'Zabuhailo/sounds/143125'], ['大鼠的叫声', 'Reitanna，CC0', 'Reitanna/sounds/217767'], ['大鼠啃东西、磨牙', 'Zabuhailo，CC0', 'Zabuhailo/sounds/143250'],
  ['仓鼠的叫声', 'lusania，CC0', 'lusania/sounds/815243'], ['仓鼠嚼东西', 'karinalarasart，CC0', 'karinalarasart/sounds/541222'], ['跑轮', 'ondrosik，CC0', 'ondrosik/sounds/122112'],
  ['舔水', 'Valerie-Vivegnis，CC0', 'Valerie-Vivegnis/sounds/865411'], ['摸毛、扯纸巾', 'IENBA，CC0', 'IENBA/sounds/850704'],
  ['白天的窗外', 'DeppStudios1977，CC0', 'DeppStudios1977/sounds/790707'], ['夜里的窗外', 'Nox_Sound，CC0', 'Nox_Sound/sounds/637083'],
];

export function createUI({ renderer, canvas, lite, gate, onView }) {
  const root = document.createElement('div');
  root.id = 'loft'; root.className = 'home'; root.innerHTML = markup(); root.append(gate);
  document.body.append(root);
  const $ = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)];
  const touchy = matchMedia('(pointer:coarse)').matches; // 没有键盘的，说明里就不提
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const save = loadSave(), known = Object.keys(save.gifts).length;
  let view = 'home', moving = false, wordTimer, noteTimer, notes = [], noteUntil = 0, warned = false, newGift = false, newDiary = false, newPage = false, ready = false, stale = false, hushed = 0, gated = true, line = '', wipe = 0, landed = 0;

  const text = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
  function word(t, ms = 1650) { clearTimeout(wordTimer); text('#word', t); $('#word').classList.toggle('shown', !!t); $('#word').classList.toggle('long', t.length > 7); if (t) wordTimer = setTimeout(() => $('#word').classList.remove('shown'), ms); }
  // 一句一句说；quick 是对手上动作的回应，马上换上
  // then：这句话点得动，点了做什么
  function note(t, ms = 0, quick, picture = '', then = null) {
    if (!t) { if (quick && $('#note').textContent === quick) next(); return; } // 工具放下了，它的提示也收起

    ms ||= 1800 + t.length * 95;
    if (quick) { clearTimeout(noteTimer); noteUntil = 0; notes = notes.filter((n) => n[0] !== t); notes.unshift([t, ms, picture, then]); return next(); }
    if (notes.some((n) => n[0] === t) || ($('#note').textContent === t && noteUntil > performance.now())) return;
    notes.push([t, ms, picture, then]); if (notes.length > 4) notes.splice(0, notes.length - 4);
    if (noteUntil < performance.now()) next();
  }
  function next() {
    const n = notes.shift(), el = $('#note'); clearTimeout(noteTimer);
    if (!n) { el.classList.remove('shown', 'live'); noteUntil = 0; return; }
    el.innerHTML = n[2]; el.append(n[0]); el.classList.toggle('pictured', !!n[2]); el.classList.toggle('live', !!n[3]); el.onclick = n[3] ? () => { next(); n[3](); } : null; el.classList.add('shown'); noteUntil = performance.now() + n[1];
    noteTimer = setTimeout(next, n[1]);
  }

  // 小窝在另一个页面里也开着，而且那边更新：这边不再存，回到这页时重新打开
  function outdated() { if (!stale) { stale = true; note('小窝在另一个页面里开着，那边更新。点一下这里就接上。', 36e5, 1); } }
  const rejoin = () => { if (stale) location.reload(); };
  addEventListener('storage', (e) => { if ((e.key === WHO_KEY || e.key === null) && isStale()) outdated(); });
  addEventListener('focus', rejoin); document.addEventListener('pointerdown', rejoin, true);

  const persist = () => { const ok = writeSave(save); if (ok === 'stale') return outdated(); if (!ok && !warned) { warned = true; note('这台浏览器存不了东西，这次的进度只能留到关掉页面。', 5200); } };
  const early = []; // sim 一造出来就可能说话，这时候界面还没好
  const sim = createSim({
    save, onChange: () => { persist(); if (ready) later(); },
    onNotice: (t, gift) => (!ready ? early.push(t) : t === PARCEL.notice ? note(t, 7000, 0, ICONS.parcel, meetNext) : note(t, 0, 0, gift && ui.thumbs.img('gift', gift.key))),
    onDiary: () => { if (ready) { newDiary = true; badges(); } },
    onGift: (g) => { newGift ||= g.first; if (ready) { sound.play('bell', null, 0.5); badges(); } },
    onLevel: (i) => { if (ready) close.leveled(i); },
    onPage: (p) => ready && turned(p),
  });
  // 图鉴翻开了新的一页：手上空着、窝在眼前的时候才说。说不成就回 false，它过会儿再来
  function turned(p) {
    if (view !== 'home' || moving || home.busy || noteUntil > performance.now() || root.querySelector('dialog[open]')) return false;
    newPage = true; badges(); sound.play('page', null, 0.4); note(p.text, 7000, 0, `<span class="leafed">${ICONS.album}</span>`, () => readUp(p.count > 1 ? undefined : p.key));
  }
  const readUp = (key) => { newPage = false; badges(); album.open('habits', key); };
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; ui.refresh(); }); } };

  const hours = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };
  const isNight = () => (save.auto ? hours() : save.night);

  const sound = createSound({
    settings: { get mute() { return save.mute; }, get music() { return save.music; }, get night() { return isNight(); } }, pet: (i) => PETS[i],
    onBlocked() { ui.audible = false; switches(); if (view === 'close') word('点一下喇叭试试', 2600); else note('浏览器没让出声，去设置里点一下音效试试。'); }, onChirp() {},
  });

  // 底下的大按钮摸谁：大鼠家是上回摸的那只，仓鼠家就是它自己
  const mine = () => { const h = home.home?.data; return h?.solo ? h.pets[0] : save.which; };
  const ui = {
    root, $, all, text, word, note, persist, sim, sound, isNight, audible: true, started: false, thumbs: createThumbs(renderer),
    get calm() { return motion.matches; }, get view() { return view; }, get moving() { return moving; }, get gated() { return gated; }, slow: false, touchedAt: 0,
    seeds() { all('[data-seeds]').forEach((e) => { if (e.textContent !== String(save.seeds)) e.textContent = save.seeds; }); },
    guide() {
      const g = view === 'home' && performance.now() > hushed && !gated && !home.editing && !home.card && !home.fresh && !home.tool && sim.guide(mine()), el = $('#guide');
      el.hidden = !g; el.classList.toggle('soon', performance.now() < landed); if (g) text('#guide span', g.text);
      all('.nudge').forEach((e) => e.classList.remove('nudge'));
      const at = g && { close: '#pet', treat: '[data-tool="treat"]', task: '#today' }[g.id]; if (at) $(at).classList.add('nudge');
    },
    last() { const b = $('#pet'), i = mine(); if (b._i === i) return; b._i = i; b.innerHTML = `${face(i)}<span>摸摸${PETS[i].name}</span>`; b.setAttribute('aria-label', `把${PETS[i].name}抱到跟前摸摸`); },
    refresh() { ui.seeds(); ui.last(); who(); pill(); badges(); ui.guide(); if ($('#careBox').open) drawCare(); if ($('#todayBox').open) drawToday(); },
    show, light, toClose, toHome, meetNext,
    visitHome(key) { if (key === home.home?.key || moving) return; veil(() => home.open(key), face(HOMES.find((h) => h.key === key).pets[0])); },
    // 窝里真的发生了一件事
    happened() { if (sim.finale()) { home.say(sim.finale()); sim.finaleSeen(); } },
  };
  const home = createHomeView({ renderer, canvas, lite, sim, sound, ui });
  const close = createCloseView({ renderer, canvas, lite, sim, sound, ui });
  const album = createAlbum({ ui, sim, sound }); ui.album = album;
  $('#guidebook').onclick = () => { const s = newPage ? 'habits' : undefined; newPage = false; badges(); album.open(s); };

  // 到了几只、开了几间、下一位是谁
  function who() {
    const open = sim.homes(), q = sim.next(), busy = home.fresh; home.count();
    all('[data-home]').forEach((b) => (b.hidden = !open.includes(b.dataset.home))); all('[data-pet]').forEach((b) => (b.hidden = !sim.here(+b.dataset.pet)));
    all('[data-next]').forEach((b) => {
      b.hidden = !q; if (!q) return; const html = nextUp(q); if (b._html !== html) { b._html = html; b.innerHTML = html; }
      b.classList.toggle('ready', q.ready && !busy); b.classList.toggle('wide', open.length < 2 || (open.length < 3 && innerWidth > 800) || (innerWidth > 1280 && innerHeight > 670)); b.title = q.text; b.setAttribute('aria-label', `${q.label}，${q.text}${q.ready ? '' : `，进度 ${round(q.progress * 100)}%`}`);
    });
  }
  all('[data-next]').forEach((b) => (b.onclick = () => (sim.next()?.ready ? meetNext() : note(`${PARCEL.label}${PARCEL.wait}。摸摸、添粮、玩一会儿都算。`, 3000, 1))));

  // —— 白天黑夜和声音 ——
  let lastNight = null;
  function light() {
    const n = isNight();
    root.classList.toggle('night', n); document.documentElement.toggleAttribute('data-night', n);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', n ? '#4b2c1d' : '#f2dbc1');
    if (view === 'close') close.apply();
    if (n !== lastNight) { lastNight = n; sound.sync(); }
    switches();
  }
  function switches() {
    const set = (id, on, label) => { const b = $(id); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', label); b.title = label; };
    const music = save.music && ui.audible, mute = save.mute || !ui.audible;
    set('#lamp', isNight(), isNight() ? '切换到白天' : '切换到夜晚'); set('#music', music, music ? '关闭音乐' : '打开音乐'); set('#mute', mute, mute ? '打开音效' : '关闭音效');
    if (gated && $('#hush')) set('#hush', quiet(), quiet() ? '打开声音' : '关掉声音');
    if ($('#settingsBox').open) drawSettings();
  }
  // 开始界面只放一个总开关：音效和钢琴一起关，再点一下恢复原来的样子
  let loudness = null;
  const quiet = () => (save.mute && !save.music) || !ui.audible;
  const setQuiet = () => {
    if (quiet()) { Object.assign(save, save.mute && !save.music ? loudness || { mute: false, music: true } : {}); ui.audible = ui.started = true; sound.unlock(true); }
    else { loudness = { mute: save.mute, music: save.music }; save.mute = true; save.music = false; sound.silence(); }
    sound.sync(); switches(); persist();
  };
  const setMusic = () => { save.music = !save.music || !ui.audible; ui.audible = true; if (save.music) sound.unlock(true); sound.sync(); switches(); persist(); };
  const setMute = () => {
    save.mute = !save.mute && ui.audible; ui.audible = true;
    if (save.mute) { sound.silence(); if (save.music) sound.unlock(true); } else if (sound.unlock(true)) sound.squeak(view === 'close' ? save.which : home.home.data.pets[0], 0.4);
    sound.sync(); switches(); persist();
  };
  const setLight = (mode) => { save.auto = mode === 'auto'; save.night = mode === 'auto' ? isNight() : mode === 'night'; light(); persist(); };
  $('#lamp').onclick = () => setLight(isNight() ? 'day' : 'night'); $('#music').onclick = setMusic; $('#mute').onclick = setMute;
  // 浏览器要等人点过一下才许出声
  const wake = (e) => { if ((save.mute && !save.music) || !ui.audible || e.target.closest?.('#music,#mute,#hush,[data-set]')) return; ui.started = true; sound.unlock(true); sound.retry(); };
  for (const k of ['pointerup', 'touchend']) document.addEventListener(k, wake, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => { if (['Enter', ' '].includes(e.key)) wake(e); });

  // 用鼠标点完按钮，焦点回到画面，空格就还是“摸”；用键盘的人焦点不动
  function toStage() { if (gated) return void (root.querySelector('dialog[open]') || $('#enter')?.focus({ preventScroll: true })); if (!document.documentElement.dataset.keys && !root.querySelector('dialog[open]')) canvas.focus({ preventScroll: true }); }
  root.addEventListener('click', (e) => { if (e.target.closest('button')) toStage(); });

  // —— 面板 ——
  function show(id, onClose) {
    const d = $(id); if (d.open) return;
    home.cancel(); d._after = onClose; d.showModal(); d.scrollTop = 0; d.querySelector('.shut').focus({ preventScroll: true });
  }
  all('dialog').forEach((d) => {
    d.addEventListener('close', () => { d._after?.(); d._after = null; ui.guide(); toStage(); });
    d.querySelector('.shut').onclick = () => d.close();
    d.addEventListener('click', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); });
  });
  const LEVEL = { food: ['粮', 'bowl', '添粮'], water: ['水', 'drop', '换水'], clean: ['垫料', 'bedding', '换垫料'] };
  const amount = (k, v) => (k === 'clean' ? (v > 0.8 ? '很干净' : v > 0.5 ? '还干净' : v > 0.3 ? '有点味道' : '该换了') : v > 0.85 ? '满满的' : v > 0.5 ? '还多' : v > 0.2 ? '剩小半' : '快见底了');
  function pill() {
    if (view !== 'home' || !home.home) return;
    const c = sim.care(home.home.key), html = Object.entries(LEVEL).map(([k, l]) => `<span class="${c[k] < (k === 'clean' ? 0.3 : 0.2) ? 'low' : ''}">${ICONS[l[1]]}<i style="--v:${max(0.04, c[k]).toFixed(2)}"></i></span>`).join('');
    const b = $('#care'); if (b._html === html) return; b._html = html; b.innerHTML = html;
    b.setAttribute('aria-label', `照看${home.home.data.name}：${Object.entries(LEVEL).map(([k, l]) => l[0] + amount(k, c[k])).join('，')}`); b.title = '照看一下';
  }
  function badges() {
    $('#today .dot').hidden = !sim.today().some((q) => q.done && !q.taken); $('#gifts .dot').hidden = !newGift; $('#diary .dot').hidden = !newDiary; $('#guidebook .dot').hidden = !newPage;
  }
  function keepFocus(box, draw) { const a = document.activeElement, k = box.contains(a) ? a.dataset.k : ''; draw(); if (k) box.querySelector(`[data-k="${k}"]:not(:disabled)`)?.focus({ preventScroll: true }) ?? box.closest('dialog').querySelector('.shut').focus({ preventScroll: true }); }

  function drawCare() {
    const key = home.home.key, h = home.home.data, c = sim.care(key), f = sim.comfort(key), box = $('#careBox .body');
    text('#careBoxTitle', h.name);
    const say = f.score >= 92 ? '住得很舒服' : f.score >= 75 ? '住得挺舒服' : f.score >= 55 ? '还能更舒服点' : '有几样得补上';
    keepFocus(box, () => {
      box.innerHTML = `<div class="levels">${Object.entries(LEVEL).map(([k, l]) => `<div>${ICONS[l[1]]}<span><b>${l[0]}</b><small>${amount(k, c[k])}</small><i class="bar" style="--v:${c[k].toFixed(2)}"></i></span><button data-k="${k}">${l[2]}</button></div>`).join('')}</div>
        <p class="score"><b>${say}</b><small>舒适度 ${f.score}</small></p><ul class="notes">${f.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
        <p class="sub">住在这儿的</p><div class="folk">${sim.residents(key).map((i) => `<button data-k="p${i}" aria-label="看看${PETS[i].name}">${face(i)}<b>${PETS[i].name}</b></button>`).join('')}</div>`;
      box.querySelectorAll('.levels button').forEach((b) => (b.onclick = () => { home.tend(b.dataset.k); drawCare(); }));
      box.querySelectorAll('.folk button').forEach((b) => (b.onclick = () => { $('#careBox').close(); home.setTool(''); home.openCard(home.home.pets.find((p) => 'p' + p.index === b.dataset.k)); canvas.focus({ preventScroll: true }); }));
    });
  }
  $('#care').onclick = () => { drawCare(); show('#careBox'); };

  function drawToday() {
    const box = $('#todayBox .body');
    keepFocus(box, () => {
      box.innerHTML = `<ul class="tasks">${sim.today().map((q) => `<li class="${q.taken ? 'taken' : q.done ? 'ready' : ''}"><span><b>${q.text}</b><small>${q.taken ? '收好了' : q.done ? '做到了' : q.need > 1 ? `${q.have} / ${q.need}${['stroke', 'favourite'].includes(q.kind) ? ' 秒' : ''}` : '还没做'}</small></span>${q.taken ? `<em>${ICONS.check}</em>` : q.done ? `<button class="main" data-k="${q.id}">收 ${q.reward} 颗</button>` : `<button data-k="${q.id}" aria-label="换掉“${q.text}”">换一件</button>`}</li>`).join('')}</ul>
        <p class="playHelp">做不做都行，明天会换新的。做完忘了收，第二天自动进罐子。</p>`;
      box.querySelectorAll('button').forEach((b) => (b.onclick = () => {
        const id = b.dataset.k; if (b.className) { if (sim.take(id)) sound.play('coin'); } else sim.swap(id);
        ui.seeds(); badges(); drawToday();
      }));
    });
  }
  $('#today').onclick = () => { drawToday(); ui.seeds(); show('#todayBox'); };

  const dayName = (d) => { const a = new Date(), b = new Date(`${d}T12:00:00`), n = round((new Date(a.getFullYear(), a.getMonth(), a.getDate(), 12) - b) / 864e5); return n === 0 ? '今天' : n === 1 ? '昨天' : `${b.getMonth() + 1} 月 ${b.getDate()} 日`; };
  function drawDiary() {
    const by = new Map(); for (const q of sim.diary()) by.set(q.day, [...(by.get(q.day) || []), q]);
    $('#diaryBox .body').innerHTML = by.size ? [...by].reverse().map(([d, list]) => `<section class="day"><h3>${dayName(d)}</h3>${list.map((q) => `<p><time>${q.time}</time><span>${esc(q.text)}</span><i>${q.pets.slice(0, 2).map(face).join('')}</i></p>`).join('')}</section>`).join('') : '<p class="empty">还没写。待一会儿，它们干了什么会记在这儿。</p>';
  }
  $('#diary').onclick = () => { newDiary = false; badges(); drawDiary(); show('#diaryBox'); };
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function drawGifts(sel) {
    const list = sim.gifts(), found = list.filter((g) => g.found), cur = list.find((g) => g.key === sel) || null, box = $('#giftsBox .body');
    const line = cur ? (cur.found ? `<b>${cur.name}</b>${cur.count > 1 ? `，攒了 ${cur.count} 份` : ''}。${cur.text}<small>头一回是${PETS[cur.pet].name}送的，${dayName(cur.day)}</small>` : '还没见过。跟它们再熟一点，会有谁叼来的。') : found.length ? '点一样看看是谁送的。' : '还是空的。熟了以后，它们会叼东西来给你。';
    keepFocus(box, () => {
      box.innerHTML = `<p class="told" role="status">${line}</p><div class="tray">${list.map((g) => `<button data-k="${g.key}" aria-pressed="${g.key === sel}" aria-label="${g.name}">${g.found ? ui.thumbs.img('gift', g.key) : '<span class="blank">?</span>'}${g.count > 1 ? `<small>${g.count}</small>` : ''}</button>`).join('')}</div><p class="playHelp">${found.length} / ${list.length}<br>${TIN}</p>`;
      box.querySelectorAll('.tray button').forEach((b) => (b.onclick = () => drawGifts(b.dataset.k)));
    });
  }
  $('#gifts').onclick = () => { newGift = false; badges(); drawGifts(); show('#giftsBox'); };

  function drawSettings() {
    const box = $('#settingsBox .body'), mode = save.auto ? 'auto' : save.night ? 'night' : 'day', music = save.music && ui.audible, on = !save.mute && ui.audible;
    const open = box.querySelectorAll('details'), was = [...open].map((d) => d.open);
    keepFocus(box, () => {
      box.innerHTML = `<div class="row"><b>外面</b><div class="seg" role="group" aria-label="白天还是夜晚">${[['day', '白天'], ['night', '夜晚'], ['auto', '跟随时间']].map(([k, t]) => `<button data-set data-k="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div></div>
        <div class="row"><b>钢琴</b><button data-set class="switch" data-k="music" role="switch" aria-checked="${music}" aria-label="钢琴"></button></div>
        <div class="row"><b>音效</b><button data-set class="switch" data-k="mute" role="switch" aria-checked="${on}" aria-label="音效"></button></div>
        <details><summary>怎么玩</summary><div class="howto">
          <p><b>摸</b>按住一只来回划。想摸得细，点底下的“摸摸${PETS[mine()].name}”，或者双击任意一只，抱到跟前来。</p><p><b>卡片</b>点一下某一只，看它的脾气、喜好和跟你熟不熟。</p><p><b>看</b>空地上拖着转，两指捏合或滚轮拉近，两指一起拖或右键拖着平移。</p>
          ${sim.floors().built > 1 ? '<p><b>楼层</b>点楼层按钮看哪一层，再点一下看回整栋。布置里能把家具拖到楼层按钮上搬上搬下，也能收起一层。</p>' : ''}<p><b>照看</b>点粮碗添粮，点水壶换水。换垫料点左上角那一排小图标。</p><p><b>图鉴</b>右上角那本小册子。看见它们做了什么，对应的一页就会翻开。</p><p><b>新来的</b>摸摸、添粮、陪着玩，都会让下一位早点到。门口的小纸箱动了，点一下打开。</p>${touchy ? '' : `<p><b>键盘</b>方向键转，加减号缩放，0 回正，方括号键换一只，${sim.floors().built > 1 ? '1、2、3 看哪一层，' : ''}空格摸，回车抱到跟前，Esc 放下手里的东西。</p>`}<button data-k="guide">再看一遍引导</button></div></details>
        <details><summary>声音是哪儿来的</summary><div class="credits"><p>全是真实录音，裁短、调过响度。</p>
          <p>“<a href="https://freesound.org/people/Sabacky/sounds/824747/" target="_blank" rel="noopener">Wood Shavings Crackling and Handling</a>”，Sabacky，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>：钻垫料、刨垫料、倒粮、扯纸巾。有裁切。</p>
          <p>“<a href="https://freesound.org/people/youandbiscuitme/sounds/258249/" target="_blank" rel="noopener">wooden object set on table 6</a>”，youandbiscuitme，<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>：放家具、小秤、瓜子入账。有裁切和变速。</p>
          <p>萨蒂《裸体歌舞》第一首，Robin Alciatore 演奏，Musopen，公有领域：钢琴和铃铛。</p>
          ${CREDITS.map(([a, b, c]) => `<p>${a}：<a href="https://freesound.org/people/${c}/" target="_blank" rel="noopener">${b}</a></p>`).join('')}</div></details>${again()}`;
      box.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => setLight(b.dataset.k)));
      box.querySelector('[data-k="music"]').onclick = setMusic; box.querySelector('[data-k="mute"]').onclick = setMute;
      box.querySelector('[data-k="guide"]').onclick = () => { hushed = 0; sim.restartGuide(); $('#settingsBox').close(); };
      box.querySelectorAll('details').forEach((d, i) => (d.open = !!was[i]));
      const step = (n) => () => { wipe = n; drawSettings(); const f = box.querySelector(n ? '.wipe [data-k="no"]' : '[data-k="again"]'); f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); };
      const on2 = (k, f) => { const b = box.querySelector(`[data-k="${k}"]`); if (b) b.onclick = f; };
      on2('again', step(1)); on2('no', step(0)); on2('next', step(2));
      on2('yes', () => { sim.restart(); location.reload(); });
    });
  }
  // 从头开始：先说清楚会没了什么，再问一遍
  function again() {
    const t = sim.restartText(); if (!wipe) return `<button class="again" data-k="again">${t.label}</button>`;
    return `<div class="wipe" role="group" aria-label="${t.label}">${wipe === 1 ? `<b>${t.ask}</b><p>${t.lose}</p><p>${t.keep}</p>` : `<b>${t.sure}</b>`}<div class="acts"><button data-k="no">${t.no}</button><button class="main" data-k="${wipe === 1 ? 'next' : 'yes'}">${wipe === 1 ? t.next : t.yes}</button></div></div>`;
  }
  const openSettings = () => { wipe = 0; drawSettings(); show('#settingsBox', () => { wipe = 0; }); };
  $('#settings').onclick = openSettings;

  // —— 两个画面之间 ——
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const painted = () => new Promise((r) => { const t = setTimeout(r, 200); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
  async function veil(swap, picture) {
    if (moving) return; moving = true;
    const v = $('#veil'), t = ui.calm ? 60 : 340;
    try {
      v.firstElementChild.innerHTML = picture || ''; v.classList.add('on');
      await wait(t); await painted();
      swap(); await painted(); await painted();
    } catch (e) { console.error(e); note('没抱稳，再试一次。'); } finally { v.classList.remove('on'); moving = false; ui.refresh(); }
  }
  function toClose(i) {
    if (view === 'close' || moving) return;
    home.closeCard(); home.setTool('');
    if (!ui.calm) home.lean(i);
    return veil(() => {
      home.unlean(); home.stop(); view = 'close'; root.className = 'close'; sound.scene('closeup');
      onView('close'); close.start(i); light(); persist(); notes = []; next(); canvas.focus({ preventScroll: true });
    }, face(i));
  }
  function backHome(key) { close.stop(); view = 'home'; notes = []; next(); root.className = 'home'; sound.scene('home'); home.open(key); onView('home'); home.start(); }
  function toHome() {
    if (view === 'home' || moving) return;
    const i = save.which, sec = close.petted(i);
    return veil(() => { home.say(`${PETS[i].name}回窝了。`); backHome(PETS[i].home); home.welcome(i, sec); light(); canvas.focus({ preventScroll: true }); }, face(i));
  }
  // 点开纸箱。在大鼠家等的是大鼠，就地打开；别的情况先过去再打开
  function meetNext() {
    const q = sim.next(); if (!q?.ready || moving || home.editing) return;
    if (home.fresh) return note('先认识一下刚来的这位。', 0, 1);
    const key = PETS[q.i].home;
    if (view === 'home' && home.home.key === key) return home.greet(sim.welcome());
    return veil(() => { const r = sim.welcome(); if (view === 'close') backHome(r.home); else home.open(r.home); home.greet(r); light(); canvas.focus({ preventScroll: true }); }, ICONS.parcel);
  }
  $('#back').onclick = toHome;
  $('#pet').onclick = () => toClose(mine());
  // “知道了”只收起这一句，过一会儿再说下一句
  $('[data-g="ok"]').onclick = () => { hushed = performance.now() + 45e3; sim.passGuide(); ui.guide(); };
  $('[data-g="skip"]').onclick = () => { sim.skipGuide(); ui.guide(); };

  // —— 开张 ——
  // 开门总是大鼠家：开始界面那句话、进门那句话、等着的小纸箱，说的都是这儿
  function begin() {
    root.classList.add('gate'); sound.scene('home'); home.open('rats'); home.home.showcase(true); onView('home'); home.start(); light(); ui.refresh();
  }
  // 开始界面：窝照常过日子，标题底下说一句这会儿的事
  let hold = null;
  function opened() {
    const q = sim.hello(home.home.pets), el = document.createElement('div'); el.className = 'go';
    el.innerHTML = `<button id="enter" class="main">${q.button}</button><button id="hush" class="cream round">${ICONS.sound}</button><button id="prefs" class="cream round" title="设置" aria-label="设置">${ICONS.gear}</button>`;
    gate.append(el); $('#startup').removeAttribute('role'); tell(q.line); gate.classList.add('ready'); switches();
    $('#enter').onclick = enter; $('#hush').onclick = setQuiet; $('#prefs').onclick = openSettings; $('#enter').focus({ preventScroll: true });
  }
  function tell(t) { if (line === t) return; line = t; text('#startup', t); }
  function enter() {
    if (!gated || !$('#enter')) return;
    gated = false; ready = true; ui.touchedAt = performance.now(); root.classList.remove('gate'); gate.classList.add('gone'); gate.inert = true; setTimeout(() => gate.remove(), 700);
    home.say(sim.visit()); home.home.showcase(false); home.entered(); ui.refresh(); early.forEach((t) => note(t));
    if (save.owe) { save.owe = false; note(TALL, 6500); }
    if (Object.keys(save.gifts).length > known) { newGift = true; badges(); }
    landed = performance.now() + 2600; ui.guide(); setTimeout(ui.guide, 2650); // 镜头落稳了再教，不然那一条正好压在碗上
    persist(); canvas.focus({ preventScroll: true }); // 用键盘进来的，方括号、空格马上就能用
  }
  let beat = 0, left = 0, said = 0;
  return Object.assign(ui, {
    begin, opened, enter, home, close,
    warm: () => home.prepare(true) || close.warm() || home.prepare(), // 特写备好了，再备楼上的木料
    frame(now, dt) {
      if (view === 'home') home.frame(dt); else close.frame(now);
      if ((beat += dt) > 2) { beat = 0; sim.tick(2, gated); if (save.auto && isNight() !== lastNight) light(); if (view === 'home') { pill(); ui.guide(); } if (gated && $('#enter') && (said += 2) > 8) { said = 0; tell(sim.hello(home.home.pets).line); } }
    },
    resize(w, h) { if (home.home) who(); close.resize(w, h); if (view === 'close') close.refit(); },
    pointer(type, e) {
      ui.touchedAt = performance.now();
      if (moving) return;
      if (gated) { if (type === 'down') hold = [e.clientX, e.clientY]; else if (type === 'up' && hold && Math.hypot(e.clientX - hold[0], e.clientY - hold[1]) < 12) enter(); return; } // 点一下窝也算进门
      if (view === 'home') { home.pointer[type === 'cancel' ? 'up' : type]?.(e); return; }
      close.pointer[type]?.(e);
    },
    key(e) {
      if (e.type === 'keyup') return view === 'home' ? home.key(e) : close.key(e); // 松手永远要收到
      if (moving || root.querySelector('dialog[open]')) return false;
      if (gated) { if (!['Enter', ' '].includes(e.key) || e.repeat || e.target.closest?.('button')) return false; enter(); return true; }
      if (view === 'close' && e.type === 'keydown' && e.key === 'Escape') { toHome(); return true; }
      return view === 'home' ? home.key(e) : close.key(e);
    },
    wheel(e) { if (view === 'home' && !moving && !gated) home.wheel(e); },
    // 切走了：手松开，声音停下；隔久了回来再打个招呼
    away() { left = Date.now(); if (view === 'home') { home.cancel(); sound.stop(); } else close.cancel(); persist(); },
    back() { if (stale || isStale()) return location.reload(); close.closeup.resetFps?.(); sim.tick(0, gated); if (left && !gated && Date.now() - left > 6e5) { const t = sim.visit(); if (view === 'home') home.say(t); } left = 0; light(); ui.refresh(); },
  });
}
