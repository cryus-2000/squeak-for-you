// 界面的公共部分：提示、面板、设置、声音开关，还有小窝和特写之间怎么走
import { createSim } from '../sim/sim.js';
import { createSound } from '../audio.js';
import { WHO_KEY, dropUndo, isStale, loadSave, writeSave } from '../store.js';
import { HOMES, PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { OWN_SAY, PARCEL, TALL, TIN } from '../sim/copy.js';
import { THINGS, createThumbs } from './thumbs.js';
import { listThings } from '../close/props.js';
import { createHomeView } from './homeview.js';
import { createCloseView } from './closeview.js';
import { createAlbum } from './album.js';
import { createPhotoAlbum } from './photos.js';
import { createBackup } from './backup.js';
import { createCut } from './cut.js';
import { createScenes } from './scenes.js';
import { createAdopt } from './adopt.js';
import { face, markup, nextUp } from './markup.js';
import { gain, purse } from './gain.js';
import { createMenu } from './menu.js';
import { createDock, sizeOf } from './dock.js';
import { levels, amount, comfy, createHomeBar } from './homebar.js';
import { createNotice } from './notice.js';
import { GO, typing } from './keys.js';
import { createGoalsUI } from './goals.js';
import { CHEEK } from '../sim/larder.js';
import { MENU } from '../sim/lines-menu.js';

listThings(THINGS); // 特写那几样的小图

const { max, min, round } = Math;
const CREDITS = [
  ['大鼠的叫声', 'Zabuhailo，CC0', 'Zabuhailo/sounds/143125'], ['大鼠的叫声', 'Reitanna，CC0', 'Reitanna/sounds/217767'], ['大鼠啃东西、磨牙', 'Zabuhailo，CC0', 'Zabuhailo/sounds/143250'],
  ['仓鼠的叫声', 'lusania，CC0', 'lusania/sounds/815243'], ['仓鼠嚼东西', 'karinalarasart，CC0', 'karinalarasart/sounds/541222'], ['跑轮', 'ondrosik，CC0', 'ondrosik/sounds/122112'],
  ['舔水', 'Valerie-Vivegnis，CC0', 'Valerie-Vivegnis/sounds/865411'], ['摸毛、扯纸巾', 'IENBA，CC0', 'IENBA/sounds/850704'],
  ['白天的窗外', 'DeppStudios1977，CC0', 'DeppStudios1977/sounds/790707'], ['夜里的窗外', 'Nox_Sound，CC0', 'Nox_Sound/sounds/637083'],
];

export function createUI({ renderer, canvas, lite, gate, onView }) {
  const root = document.createElement('div');
  root.id = 'loft'; root.innerHTML = markup(); root.append(gate);
  document.body.append(root);
  const $ = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)];
  const touchy = matchMedia('(pointer:coarse)').matches; // 没有键盘的，说明里就不提
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const save = loadSave(), known = Object.keys(save.gifts).length;
  let hurry = null; // 正往它那儿推的时候又点了一下：不等了，直接到
  let view = 'home', moving = false, wordTimer, had = save.seeds, warned = false, newGift = false, newDiary = false, newPage = false, ready = false, stale = false, hushed = 0, gated = true, wipe = 0, landed = 0, landing = false, size = sizeOf(innerWidth, innerHeight), eaten = new Set();
  // 换画面、换大小都从这儿改 #loft 上的类；白天黑夜由 light 补
  const stage = () => { root.className = `${view} ${size}`; }; stage();

  const text = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
  function word(t, ms = 1650) { clearTimeout(wordTimer); text('#word', t); $('#word').classList.toggle('shown', !!t); if (t) wordTimer = setTimeout(() => $('#word').classList.remove('shown'), ms); }
  let filming = () => false; // 存档存不进去的时候，界面还没搭好就要说话，那会儿问不到 scenes
  // 这会儿能不能说。手上动作的回应随时能；别的等面板关了、卡片收了、布置完了。横着拿的手机布置时提示条是收起来的，都留着
  // 正抱着摸的时候，点了才走的那种只露一面，回到窝里再接着挂
  const may = (n) => {
    if (filming() || moving || (gated && ready)) return false; const edits = home.editing; if (n.kind === 'reply') return !(edits && innerHeight < 550);
    if (edits || home.card || home.fresh || root.querySelector('dialog[open]') || landing) return false; // landing：标题还没淡完，别压上去
    if (view === 'close' && size === 'low' && dock.tray) return false; // 横着的手机，铺开的布会压着这条
    return view !== 'close' || (n.kind === 'parcel' ? !n.peeked && 7000 : n.kind === 'broken' || !n.go);
  };
  const notice = createNotice({ el: $('#note'), may, lost: () => canvas.focus({ preventScroll: true }), paint: (on) => { $('#guide').hidden = !on; } });
  // 一句话。quick 是对手上动作的回应，马上换上；then：这句话点得动，点了做什么，act 是末尾那个动词。要分先后的用 notice.push，见 notice.js
  function note(t, ms = 0, quick, picture = '', then = null, act = '看看') {
    if (!t) return void (quick && notice.drop(quick)); // 用不着的那句收起来
    notice.push({ kind: quick ? 'reply' : 'say', text: t, ms, art: picture, go: then, act: then ? act : '' });
  }
  const shelve = () => notice.poke(), hush = shelve; // 片子要开始了、开始布置了、摆好了，各看一眼：不能说的收起来，能说的接着说

  // 小窝在另一个页面里也开着，而且那边更新：这边不再存，回到这页时重新打开
  function outdated() { if (!stale) { stale = true; notice.push({ kind: 'broken', text: '小窝在另一个页面也开着，点“接上”换到最新的。', act: '接上', go: () => location.reload() }); } }
  const rejoin = () => { if (stale) location.reload(); };
  addEventListener('storage', (e) => { if ((e.key === WHO_KEY || e.key === null) && isStale()) outdated(); });
  addEventListener('focus', rejoin); document.addEventListener('pointerdown', rejoin, true);

  let gather = () => {}; // 存之前，窝里把每只的四根小条抄进存档
  let sealed = false; // 读回来的已经放好了，就等重新打开，这一页手上的不能再写
  const persist = () => { if (sealed) return true; gather(); const ok = writeSave(save); if (ok === 'stale') return outdated(), false; if (!ok && !warned) { warned = true; const t = '这台浏览器存不了东西，关掉页面，这次的进度就没了。'; if (ready) broken(t); else early.push(() => broken(t)); } return !!ok; };
  const broken = (text) => notice.push({ kind: 'broken', text, act: '知道了', go: () => {} });
  let aim = null; // 盼头那一套：今天的单子、木牌、小脚印、做到了的提示，见 goals.js
  const early = []; // sim 一造出来就可能说话，这时候界面还没好
  const sim = createSim({
    save, stale: isStale, onChange: () => { persist(); if (ready) later(); },
    around: () => aim?.around() ?? null,
    onNotice: (t, gift, top, m) => {
      if (top !== null && top !== undefined && ready && view === 'close') return; // 熟到头的那句，等它凑过来的时候说
      const n = (ready && aim?.tell(t, gift, m)) || (t === PARCEL.notice ? { kind: 'parcel', art: ICONS.parcel, act: '打开', go: meetNext } : t === OWN_SAY.notice ? { kind: 'parcel', art: ICONS.parcel, act: '去挑', go: async () => { if (view === 'close') await toHome(); adopt.open(); } }
        : gift ? { kind: 'gift', art: ready && ui.thumbs.img('gift', gift.key), act: '看看', go: () => view === 'home' && go.gifts() } : top !== undefined ? { kind: 'closer' } : /做到了/.test(t) ? { kind: 'task', act: '收下', go: () => view === 'home' && go.today() } : { kind: 'say' });
      if (n.hush) return; if (view === 'close' && n.kind !== 'parcel') n.go = n.act = null; // 抱着的时候不把它放下
      if (ready) notice.push({ ...n, text: t }); else early.push(() => notice.push({ ...n, text: t }));
    },
    onDiary: () => { if (ready) { newDiary = true; badges(); } },
    onGift: (g) => { newGift ||= g.first; if (ready) { sound.play('bell', null, 0.5); badges(); } },
    onLevel: (i) => { if (ready) close.leveled(i); },
    onPage: (p) => ready && turned(p),
  });
  // 图鉴翻开了新的一页：手上空着、窝在眼前的时候才说。说不成就回 false，它过会儿再来
  function turned(p) {
    if (view !== 'home' || moving || scenes.playing || home.busy || notice.talking || root.querySelector('dialog[open]')) return false;
    newPage = true; badges(); sound.play('page', null, 0.4); notice.push({ kind: 'page', text: p.text, art: ICONS.album, act: '看看', go: () => readUp(p.count > 1 ? undefined : p.key) });
  }
  const readUp = (key) => { newPage = false; badges(); album.open('habits', key); };
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; ui.refresh(); }); } };

  const hours = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };
  const isNight = () => (save.auto ? hours() : save.night);

  const sound = createSound({
    settings: { get mute() { return save.mute; }, get music() { return save.music; }, get tune() { return save.tune; }, get night() { return isNight(); } }, pet: (i) => PETS[i],
    onBlocked() { ui.audible = false; switches(); note('浏览器还没让出声，去设置里点一下“叫声和响动”试试。'); }, onChirp() {},
  });

  // 底下的大按钮摸谁：开着谁的卡片就是谁；大鼠家是上回摸的那只大鼠（没有就是最熟的），仓鼠家就是它自己
  let rat = -1; const mine = () => {
    const h = home.home?.data; if (PETS[home.card?.index]) return home.card.index; if (h?.solo) return h.pets[0]; const L = home.home?.pets.map((p) => p.index) || [];
    if (PETS[save.which].home === 'rats') rat = save.which; else if (!L.includes(rat) && L.length) rat = L.reduce((a, b) => (save.pets[b].xp > save.pets[a].xp ? b : a)); return rat < 0 ? save.which : rat;
  };
  const ui = {
    root, $, all, text, word, note, notice, hush, shelve, persist, sim, sound, isNight, audible: true, started: false, thumbs: createThumbs(renderer),
    get calm() { return motion.matches; }, get talking() { return notice.talking; }, caught: () => notice.poke(), get size() { return size; }, get dock() { return dock; }, get bar() { return bar; }, get go() { return go; }, get view() { return view; }, get moving() { return moving; }, get gated() { return gated; }, slow: false, touchedAt: 0,
    gain: (el, t, less) => gain(root, el, t, less),
    seeds() {
      const hush = filming(), d = hush ? 0 : save.seeds - had; if (!hush) had = save.seeds; /* 正放着片子，放完了再浮出来 */ if (d && ready) { gain(root, purse(root), d > 0 ? `+${d}` : `−${-d}`, d < 0); if (view === 'close') close.purse(d); }
      all('[data-seeds]').forEach((e) => { if (e.textContent !== String(save.seeds)) e.textContent = save.seeds; });
    },
    guide() {
      const g = view === 'home' && !scenes.on && performance.now() > hushed && !gated && !home.editing && !home.card && !home.fresh && !home.tool && !home.lifting && sim.guide(mine()), el = $('#guide');
      if (g) text('#guide span', g.text); el.classList.toggle('soon', performance.now() < landed); notice.stand(!!g); notice.poke();
      all('.nudge').forEach((e) => e.classList.remove('nudge')); // 教到哪一步，圈住该点的那个：零食在“一起玩”里头，布铺开了就圈里头那格
      const at = g && { close: () => dock.big, treat: () => (dock.tray === 'play' && dock.item('treat')) || dock.tile('play'), task: () => $('#today'), shop: () => dock.tile('arrange'), floors: () => $('#floors') }[g.id]; if (at) at()?.classList.add('nudge');
    },
    refresh() { ui.seeds(); who(); bar.draw(); ui.guide(); if ($('#careBox').open) drawCare(); if ($('#todayBox').open) drawToday(); },
    show, light, toClose, toHome, meetNext, hop,
    // 选好了：先存再放纸箱过场，中途关了页面它也已经在窝里
    adopt(spec) { const r = sim.adopt(spec); if (r.ok) { sound.play('coin'); close.redraw(); ui.refresh(); home.greet(r); } return r; },
    renamed(t) { close.redraw(); ui.refresh(); note(OWN_SAY.renamed.replace('{a}', t), 0, 1); },
    visitHome(key) { if (!moving && !scenes.on) return hop(key); },
  };
  const dock = createDock({ root, stage: canvas, changed: () => ui.guide() });
  const home = createHomeView({ renderer, canvas, lite, sim, sound, ui });
  gather = home.remember; const close = createCloseView({ renderer, canvas, lite, sim, sound, ui });
  const cut = createCut({ canvas, lite }), scenes = createScenes({ ui, sim, sound, cut, canvas, home }); ui.scenes = scenes; ui.cut = cut; filming = () => scenes.on;
  aim = createGoalsUI({ ui, sim, sound, home: () => home.home, arrange: async ({ tab = 'furniture', ware, home: key } = {}) => { if (view === 'close') await toHome(); if (key && key !== home.home?.key) await hop(key); if (view === 'home' && !moving && (!key || home.home.key === key)) home.edit(true, tab, ware); }, gifts: () => go.gifts(), open: (at) => { go.today(); if (at) $(`#todayBox ${at}`)?.scrollIntoView({ block: 'center' }); } }); ui.aim = aim;
  const album = createAlbum({ ui, sim, sound }); ui.album = album;
  const photos = createPhotoAlbum({ ui, sound, esc: (t) => esc(t), dayName: (d) => dayName(d) }); ui.photos = photos;
  const adopt = createAdopt({ renderer, canvas, sim, sound, ui, home, close, lend(on) { view = on ? 'pick' : 'home'; onView(view); } });
  // 各个面板怎么开。布上的格子、桌上的东西、提示里的动词都叫这几个
  const go = {
    care() { drawCare(); show('#careBox'); }, today() { drawToday(); ui.seeds(); show('#todayBox'); }, films() { drawFilms(); show('#filmsBox'); }, settings: () => openSettings(),
    diary() { newDiary = false; badges(); drawDiary(); show('#diaryBox'); }, gifts() { newGift = false; badges(); drawGifts(); show('#giftsBox'); },
    guidebook() { const s = newPage ? 'habits' : undefined; newPage = false; badges(); album.open(s); },
    photos: () => photos.show(),
    next: () => (!sim.next() ? adopt.open() : sim.next().ready ? meetNext() : note(`${PARCEL.label}${PARCEL.wait}。摸摸、添粮、玩一会儿都算。`, 3000, 1)),
  };
  const bar = createHomeBar({ ui, sim, home, dock, go, mine, unseen: (ui.unseen = () => ({ diary: newDiary, guidebook: newPage, gifts: newGift, photos: photos.fresh })) });
  const badges = () => { bar.draw(); if (gated && menu.on) menu.draw(); };
  ui.refreshBar = () => (ready || ui.menu?.on) && badges(); // 相册那边认完照片说一声，封面上的纸签也马上挂出来
  const menu = createMenu({ ui, gate, sim, sound, home, mine, act: { enter: (then) => enter(then), setQuiet: () => setQuiet(), settings: () => openSettings(), save: () => persist(), brief: () => scenes.brief() } }); ui.menu = menu; // 开始界面。别处做好了一样能去的，ui.menu.add 登记一条

  // 到了几只、开了几间、下一位是谁
  function who() {
    const q = sim.next(), busy = home.fresh; // 小窝里的在 homebar.js，这儿只管特写里挑谁那排
    all('[data-pet]').forEach((b) => (b.hidden = !sim.here(+b.dataset.pet)));
    all('[data-next]').forEach((b) => {
      b.hidden = !q;
      if (!q) return; const html = nextUp(q); if (b._html !== html) { b._html = html; b.innerHTML = html; }
      b.classList.toggle('ready', q.ready && !busy); b.title = q.text; b.setAttribute('aria-label', `${q.label}，${q.text}${q.ready ? '' : `，进度 ${round(q.progress * 100)}%`}`);
    });
  }
  all('[data-next]').forEach((b) => (b.onclick = go.next));

  // —— 白天黑夜和声音 ——
  let lastNight = null;
  // secs：天色用多久变过去
  function light(secs) {
    const n = isNight(), turned = n !== lastNight; if (turned) root.style.setProperty('--dusk', `${ui.calm ? 0.3 : secs || 0.35}s`);
    root.classList.toggle('night', n); document.documentElement.toggleAttribute('data-night', n);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', n ? '#4b2c1d' : '#f2dbc1');
    if (view === 'close') close.apply(ui.calm && secs ? 0.3 : secs); else if (turned) home.hue(secs || 0); adopt.light();
    if (turned) { lastNight = n; sound.sync(); }
    switches();
  }
  function switches() {
    const set = (id, on, label) => { const b = $(id); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', label); b.title = label; };
    if (gated && $('#hush')) set('#hush', quiet(), quiet() ? '打开声音' : '关掉声音');
    if ($('#settingsBox').open) drawSettings();
  }
  // 开始界面只放一个总开关：音效和音乐一起关，再点一下恢复原来的样子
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
  const setLight = (mode) => { save.auto = mode === 'auto'; save.night = mode === 'auto' ? isNight() : mode === 'night'; light(scenes.brief() ? 0.8 : 1.6); persist(); };
  // 浏览器要等人点过一下才许出声
  const wake = (e) => { if ((save.mute && !save.music) || !ui.audible || e.target.closest?.('#hush,[data-set]')) return; ui.started = true; sound.unlock(true); sound.retry(); };
  for (const k of ['pointerup', 'touchend']) document.addEventListener(k, wake, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => { if (['Enter', ' '].includes(e.key)) wake(e); });

  // 用鼠标点完按钮，焦点回到画面，空格就还是“摸”；用键盘的人焦点不动
  function toStage() { if (gated) return void (root.querySelector('dialog[open]') || (document.documentElement.dataset.keys && gate.contains(document.activeElement)) || $('#enter')?.focus({ preventScroll: true })); // 用键盘的留在刚才那一枚上
    if (!document.documentElement.dataset.keys && !root.querySelector('dialog[open]')) canvas.focus({ preventScroll: true }); }
  root.addEventListener('click', (e) => { if (!e.composedPath().some((n) => ['dock', 'where', 'note', 'guide'].includes(n.id))) dock.shut(); /* 点的那格可能已经重画了，照点下去那会儿的位置算 */ if (e.target.closest('button')) toStage(); });

  // —— 面板 ——
  function show(id, onClose) {
    const d = $(id); if (d.open) return;
    home.cancel(); dock.close(); d._after = onClose; d.showModal(); d.scrollTop = 0; d.querySelector('.shut').focus({ preventScroll: true });
  }
  all('dialog').forEach((d) => {
    d.addEventListener('close', () => { d._after?.(); d._after = null; badges(); ui.guide(); toStage(); });
    d.querySelector('.shut').onclick = () => d.close();
    d.addEventListener('click', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); });
  });
  function keepFocus(box, draw) { const a = document.activeElement, k = box.contains(a) ? a.dataset.k : ''; draw(); if (k) box.querySelector(`[data-k="${k}"]:not(:disabled)`)?.focus({ preventScroll: true }) ?? box.closest('dialog').querySelector('.shut').focus({ preventScroll: true }); }

  function drawCare() {
    const key = home.home.key, h = home.home.data, c = sim.care(key), f = sim.comfort(key), box = $('#careBox .body');
    text('#careBoxTitle', h.name);
    keepFocus(box, () => {
      const tidy = sim.tidy(home.home.key); box.innerHTML = `<div class="levels">${Object.entries(levels(tidy)).map(([k, l]) => `<div>${ICONS[l[1]]}<span><b>${l[0]}</b><small>${amount(k, c[k], tidy)}</small><i class="bar" style="--v:${c[k].toFixed(2)}"></i></span><button data-k="${k}">${l[2]}</button></div>`).join('')}</div>
        <p class="score"><b>${comfy(f.score)}</b><small>舒适度 ${f.score}</small></p><ul class="notes">${f.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
        <p class="sub">住在这儿的</p><div class="folk">${sim.residents(key).map((i) => `<button data-k="p${i}" aria-label="看看${PETS[i].name}">${face(i)}<b>${PETS[i].name}</b></button>`).join('')}</div>`;
      box.querySelectorAll('.levels button').forEach((b) => (b.onclick = () => { const was = sim.care(key)[b.dataset.k]; home.tend(b.dataset.k); if (was < 0.95) return $('#careBox').close(); drawCare(); })); // 真动了就合上，让她看着倒进去、铺开
      box.querySelectorAll('.folk button').forEach((b) => (b.onclick = () => { $('#careBox').close(); home.setTool(''); home.openCard(home.home.pets.find((p) => 'p' + p.index === b.dataset.k)); canvas.focus({ preventScroll: true }); }));
    });
  }

  function drawToday() {
    const box = $('#todayBox .body'); keepFocus(box, () => aim.draw(box));
  }
  $('#today').onclick = () => aim.press(); $('#purse').onclick = () => note(`罐子里 ${save.seeds} 颗瓜子。摸摸它们、做完今天的小事，都会攒下来。`, 0, 1);

  const dayName = (d) => { const a = new Date(), b = new Date(`${d}T12:00:00`), n = round((new Date(a.getFullYear(), a.getMonth(), a.getDate(), 12) - b) / 864e5); return n === 0 ? '今天' : n === 1 ? '昨天' : `${b.getMonth() + 1} 月 ${b.getDate()} 日`; };
  function drawDiary() {
    const by = new Map(); for (const q of sim.diary()) by.set(q.day, [...(by.get(q.day) || []), q]);
    $('#diaryBox .body').innerHTML = by.size ? [...by].reverse().map(([d, list]) => `<section class="day"><h3>${dayName(d)}</h3>${list.map((q) => `<p><time>${q.time}</time><span>${esc(q.text)}</span><i>${q.pets.slice(0, 2).map(face).join('')}</i></p>`).join('')}</section>`).join('') : '<p class="empty">还没写呢。待一会儿，它们干了什么都会记在这儿。</p>';
  }
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function drawGifts(sel) {
    const list = sim.gifts(), found = list.filter((g) => g.found), cur = list.find((g) => g.key === sel) || null, box = $('#giftsBox .body');
    const line = cur ? (cur.found ? `<b>${cur.name}</b>${cur.count > 1 ? `，攒了 ${cur.count} 份` : ''}。${cur.text}<small>头一回是${PETS[cur.pet].name}送的，${dayName(cur.day)}</small>` : '还没见过呢。跟它们再熟一点，会有谁叼来的。') : found.length ? '点一样，看看是谁送的。' : '还空着呢。熟了以后，它们会叼东西来给你。';
    keepFocus(box, () => {
      box.innerHTML = `<p class="told" role="status">${line}</p><div class="tray">${list.map((g) => `<button data-k="${g.key}" aria-pressed="${g.key === sel}" aria-label="${g.name}">${g.found ? ui.thumbs.img('gift', g.key) : '<span class="blank">?</span>'}${g.count > 1 ? `<small>${g.count}</small>` : ''}</button>`).join('')}</div><p class="playHelp">${found.length} / ${list.length}<br>${TIN}</p>`;
      box.querySelectorAll('.tray button').forEach((b) => (b.onclick = () => drawGifts(b.dataset.k)));
    });
  }
  // 小剧场：放过的片子，想看就再放一遍
  function drawFilms() {
    const box = $('#filmsBox .body'), list = scenes.list();
    box.innerHTML = list.length ? `<ul class="reel">${list.map((k) => `<li>${ICONS.film}<b>${scenes.REPLAY[k]}</b><button data-again="${k}">放一遍</button></li>`).join('')}</ul>` : '<p class="empty">这会儿放不了，过一会儿再来。</p>';
    box.querySelectorAll('button').forEach((b) => (b.onclick = () => { $('#filmsBox').close(); scenes.again(b.dataset.again); }));
  }

  const backup = createBackup({ ui, save, esc, gather: () => gather(), redraw: () => drawSettings(), seal: () => { sealed = true; }, stale: () => { if (isStale()) outdated(); return stale; } });
  function drawSettings() {
    const box = $('#settingsBox .body'), mode = save.auto ? 'auto' : save.night ? 'night' : 'day', music = save.music && ui.audible, on = !save.mute && ui.audible;
    const open = box.querySelectorAll('details'), was = [...open].map((d) => d.open);
    keepFocus(box, () => {
      box.innerHTML = `<div class="row"><b>外面</b><div class="seg" role="group" aria-label="白天还是夜晚">${[['auto', '跟着时间'], ['day', '白天'], ['night', '晚上']].map(([k, t]) => `<button data-set data-k="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div></div>
        <div class="row"><b>音乐</b><button data-set class="switch" data-k="music" role="switch" aria-checked="${music}" aria-label="音乐"></button></div>${music ? `
        <div class="row"><b>放哪首</b><div class="seg" role="group" aria-label="放哪首">${[['new', '小窝的曲子'], ['satie', '萨蒂钢琴']].map(([k, t]) => `<button data-tune data-k="tune-${k}" aria-pressed="${save.tune === k}">${t}</button>`).join('')}</div></div>` : ''}
        <div class="row"><b>叫声和响动</b><button data-set class="switch" data-k="mute" role="switch" aria-checked="${on}" aria-label="叫声和响动"></button></div>
        <div class="row"><b>过场动画</b><div class="seg" role="group" aria-label="过场动画">${[['full', '完整'], ['brief', '简短']].map(([k, t]) => `<button data-film data-k="film-${k}" aria-pressed="${save.film.mode === k}">${t}</button>`).join('')}</div></div>
        ${backup.html()}
        <details><summary>怎么玩</summary><div class="howto">
          <p><b>摸</b>按住一只来回划。想抱过来慢慢摸，点右下角的“摸摸”，或者双击任意一只。</p><p><b>托起来</b>按住一只不动，等小圈画满，它就进了小布兜。拖到亮着的家具那儿松手，它自己会去用；放在空地上，它就接着玩。</p><p><b>叫过来</b>点一下某一只，底下就能叫它过来。点“它那页”，能看它的脾气、喜好，还有跟你熟不熟。</p><p><b>看</b>空地上拖着转，两指捏合或滚轮拉近，两指一起拖或右键拖着平移。</p>
          ${sim.floors().built > 1 ? '<p><b>楼层</b>点下面的楼层按钮看哪一层，再点一下看回整栋。在“布置”里，把家具拖到楼层按钮上就能搬上搬下，也能收起一层。</p>' : ''}${sim.adoption() || save.own.length ? '<p><b>再接一只</b>点下面那个家的名字，里头有只小纸箱。自己挑花色、耳朵、毛和脾气，给它取个名字，最多接三只。名字在图鉴里能改。</p>' : ''}<p><b>照看</b>点粮碗添粮，点水壶换水。也可以点“照看”，换垫料也在那儿。</p><p><b>小木车</b>点桌上那辆车，或者在“一起玩”里点“小车”，叫一只大鼠来开。点一下桌面，它自己开过去；按住桌面，它跟着你走。</p><p><b>小相机</b>夹在围板上，大鼠想拍了会自己去按。照片在“回忆”的相册里，喜欢的可以用小别针别上，也能存下来。</p><p><b>图鉴</b>在“回忆”里，日记也在。看见它们做了什么，对应的一页就会翻开。桌上要是摆着本子、盒子和小篮子，点它们也行。</p><p><b>新来的</b>摸摸、添粮、陪着玩，都会让下一位早点到。门口的小纸箱动了，点一下打开。</p>${touchy ? '' : `<p><b>键盘</b>W A S D 挪着看，按住 Shift 快一点，Q、E 和方向键转，加减号缩放，0 回正，方括号键换一只，${sim.floors().built > 1 ? `${Array.from({ length: sim.floors().built }, (_, i) => i + 1).join('、')} 看哪一层，` : ''}空格摸，回车抱到跟前，Z X C V 是下面那几格，H 去谁家，T 今天的小事，Esc 放下手里的东西。布置时选中一件，W A S D 或方向键挪它，R 转一转。抱到跟前以后，A、D 转着看它。</p>`}<button data-k="guide">再看一遍引导</button></div></details>
        <details><summary>声音是哪儿来的</summary><div class="credits"><p>叫声和响动全是真实录音，裁短、调过响度。</p>
          <p>小窝的曲子有三首，白天、夜里和开小木车时各放一首，都是用 <a href="https://suno.com/" target="_blank" rel="noopener">Suno</a> 做的，也就是人写要求、AI 生成的音乐：Sunny Nest Afternoon、Hushed Little Lullaby、Tiny Wooden Car。</p>
          <p>“<a href="https://freesound.org/people/Sabacky/sounds/824747/" target="_blank" rel="noopener">Wood Shavings Crackling and Handling</a>”，Sabacky，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>：钻垫料、刨垫料、倒粮、扯纸巾。有裁切。</p>
          <p>“<a href="https://freesound.org/people/youandbiscuitme/sounds/258249/" target="_blank" rel="noopener">wooden object set on table 6</a>”，youandbiscuitme，<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>：放家具、小秤、瓜子入账。有裁切和变速。</p>
          <p>萨蒂《裸体歌舞》第一首，Robin Alciatore 演奏，Musopen，公有领域：萨蒂钢琴和铃铛。</p>
          ${CREDITS.map(([a, b, c]) => `<p>${a}：<a href="https://freesound.org/people/${c}/" target="_blank" rel="noopener">${b}</a></p>`).join('')}</div></details>${gated ? '' : `<div class="leave"><button data-k="cover">${ICONS.home}${MENU.cover}</button><button data-k="lights">${ICONS.moon}${MENU.lights}</button></div>`}${again()}`;
      box.querySelectorAll('.seg [data-set]').forEach((b) => (b.onclick = () => setLight(b.dataset.k)));
      box.querySelectorAll('[data-tune]').forEach((b) => (b.onclick = () => { save.tune = b.dataset.k.slice(5); sound.sync(); persist(); drawSettings(); }));
      box.querySelectorAll('[data-film]').forEach((b) => (b.onclick = () => { save.film.mode = b.dataset.k.slice(5); persist(); drawSettings(); }));
      box.querySelector('[data-k="music"]').onclick = setMusic; box.querySelector('[data-k="mute"]').onclick = setMute;
      box.querySelector('[data-k="guide"]').onclick = () => { hushed = 0; sim.restartGuide(); $('#settingsBox').close(); };
      box.querySelectorAll('details').forEach((d, i) => (d.open = !!was[i]));
      backup.wire(box); const step = (n) => () => { wipe = n; drawSettings(); const f = box.querySelector(n ? '.wipe [data-k="no"]' : '[data-k="again"]'); f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); };
      const on2 = (k, f) => { const b = box.querySelector(`[data-k="${k}"]`); if (b) b.onclick = f; };
      on2('cover', () => { $('#settingsBox').close(); toMenu(); }); on2('lights', () => { $('#settingsBox').close(); toMenu(true); });
      on2('again', step(1)); on2('no', step(0)); on2('next', step(2));
      on2('yes', async () => { gather = () => {}; await photos.clear(); sim.restart(); dropUndo(); location.reload(); });
    });
  }
  // 从头开始：先说清楚会没了什么，再问一遍
  function again() {
    const t = sim.restartText(); if (!wipe) return `<button class="again" data-k="again">${t.label}</button>`;
    return `<div class="wipe" role="group" aria-label="${t.label}">${wipe === 1 ? `<b>${t.ask}</b><p>${t.lose}</p><p>${t.keep}</p>` : `<b>${t.sure}</b>`}<div class="acts"><button data-k="no">${t.no}</button><button class="main" data-k="${wipe === 1 ? 'next' : 'yes'}">${wipe === 1 ? t.next : t.yes}</button></div></div>`;
  }
  const openSettings = () => { wipe = 0; backup.reset(); drawSettings(); show('#settingsBox', () => { wipe = 0; backup.reset(); }); };
  $('#settings').onclick = openSettings;

  // —— 两个画面之间 ——
  // 换画面都在同一帧里做完：抄下刚画好的这一帧，换过去，画出新的，再让旧的散开。底下一露出来手就能放上去
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a, b, c) => (ui.calm ? c : scenes.brief() ? b : a);
  const paint = () => (view === 'home' ? home.frame(1 / 60) : close.frame(performance.now()));
  const around = (r, k) => r && { x: r.x + (r.w * (1 - k)) / 2, y: r.y + (r.h * (1 - k)) / 2, w: r.w * k, h: r.h * k };
  // go() 换画面，返回怎么接：(ms 自己定) => cut.xxx
  function swap(go) {
    return new Promise((done) => cut.after((drawn) => {
      let join = null;
      try { const ok = drawn && cut.grab(); join = go(); paint(); if (!ok) cut.clear(); else if (ui.calm || !join) cut.fade(pick(320, 220, 160)); else join(); } catch (e) { console.error(e); cut.clear(); note('没抱稳，再试一次。'); }
      moving = false; hurry = null; ui.refresh(); done();
    }));
  }
  const fresh = () => { root.classList.remove('arrive'); void root.offsetWidth; root.classList.add('arrive'); }; // 按钮跟着换一套，轻轻浮上来
  // 抱到跟前：镜头朝它推过去，它抬头看你，接上特写里的它
  async function toClose(i) {
    if (view !== 'home' || moving || scenes.on) return;
    if (home.lifting) home.cancel(); scenes.skip(); moving = true; cut.clear(); home.closeCard(); home.setTool('');
    const to = close.head(i), secs = pick(0.29, 0.18, 0); let from = null;
    try { if (secs) from = await Promise.race([home.lean(i, secs, around(to, 0.86)), new Promise((r) => { hurry = r; }), wait(secs * 1000 + 40).then(() => ({ rect: home.head(i) }))]); } catch (e) { console.error(e); } // 慢机器上没推到位也照样换，不让手等着
    return swap(() => {
      const got = from?.rect; home.unlean(); home.stop(); dock.close(); view = 'close'; stage(); larder(1); sound.scene('closeup');
      onView('close'); close.start(i, !ui.calm); light(); persist(); notice.clear('say'); notice.clear('reply'); notice.poke(); canvas.focus({ preventScroll: true }); fresh();
      return () => cut.dive(got || null, got ? to : null, pick(520, 300));
    });
  }
  // 颊囊里的存货、吃没吃饱，两个画面要对得上
  function larder(out) {
    if (!out) home.remember();
    home.each((h) => h.pets.forEach((p) => {
      const i = p.index, b = sim.belly(i); if (PETS[i].hamster) { const L = sim.hoard(PETS[i].home), n = L.cheek.length; if (out) close.closeup.pouch(i, min(1, n / CHEEK)); else { L.cheek += 's'.repeat(max(0, round(close.closeup.pouch(i) * CHEEK) - n)); p.load = L.cheek; p.rig.cheekGoal = p.cheeks(); } }
      if (!out && b > 0) p.need.food = max(p.need.food, min(1, 0.4 + b * 0.75));
    }));
  }
  function backHome(key) { close.stop(); view = 'home'; stage(); notice.clear('say'); notice.clear('reply'); notice.poke(); sound.scene('home'); home.open(key); larder(); onView('home'); home.start(); home.hue(0); fresh(); }
  function toHome() {
    if (view === 'home' || moving) return;
    const i = save.which, sec = close.petted(i), drowsy = close.drowsy; moving = true; cut.clear();
    return swap(() => {
      const from = close.head(i); home.say(`${PETS[i].name}回窝了。`); backHome(PETS[i].home); home.welcome(i, sec); if (drowsy) home.home.pets.find((p) => p.index === i).need.energy = 0.05; /* 哄睡着了抱回来的，抖抖毛就接着去睡 */ light(); canvas.focus({ preventScroll: true });
      const to = ui.calm ? null : home.drift(i, pick(0.85, 0.5), from); return () => cut.dive(from, around(to, 0.84), pick(460, 280), true);
    });
  }
  // 去另一个家。四个家照顺序摆在一张长桌上，往那边挪过去。dir 不说就按顺序
  // ready：那个家刚打开、还没露出来的时候做的事
  // 动画收着的时候直接切过去；从暗里亮出来的（fade）照旧淡
  function hop(key, ms, dir = 0, ready) {
    if (key === home.home?.key || moving) return Promise.resolve();
    moving = true; cut.clear(); if (dir === 'fade' || ui.calm || scenes.brief() || !home.home.cam) return swap(() => { home.open(key); home.home.room.share(); ready?.(); return () => (dir === 'fade' ? cut.fade(ms || pick(700, 420)) : cut.clear()); });
    return (async () => {
      try { await home.near(key); hurry = home.rush; await home.slide(key, ms, ready); } catch (e) { console.error(e); if (home.home.key !== key) home.open(key); }
      moving = false; hurry = null; ui.refresh();
    })();
  }
  // 点开纸箱。在大鼠家等的是大鼠，就地打开；别的情况先过去再打开
  function meetNext() {
    const q = sim.next(); if (!q?.ready || moving || home.editing || scenes.playing) return;
    if (home.fresh) return note('先认识一下刚来的这位。', 0, 1);
    const key = PETS[q.i].home;
    if (view === 'home' && home.home.key === key) return home.greet(sim.welcome());
    const r = sim.welcome(); if (view === 'home') return hop(r.home).then(() => home.greet(r)); // 先记下它到了，再过去
    moving = true; cut.clear(); return swap(() => { backHome(r.home); light(); canvas.focus({ preventScroll: true }); }).then(() => home.greet(r));
  }
  // “知道了”只收起这一句，过一会儿再说下一句
  $('[data-g="ok"]').onclick = () => { if (sim.tip()) sim.tipDone(); else { hushed = performance.now() + 6e3; sim.passGuide(); setTimeout(ui.guide, 6050); } ui.guide(); };
  $('[data-g="skip"]').onclick = () => { sim.skipGuide(); ui.guide(); };

  // —— 用到再说的几句 ——
  // 在窝里、手上空着的时候看看有没有该说的，一回只说一条；没人理的话二十秒自己收起来
  let tipFrom = 0, idleIn = 0;
  function cues() {
    const now = performance.now(), tip = sim.tip(); if (view !== 'home' || gated || moving || scenes.playing || document.hidden) { idleIn = 0; return; }
    if (tip) { if (!$('#guide').hidden) tipFrom ||= now; if (tipFrom && now - tipFrom > 20e3) { sim.tipDone(); ui.guide(); } return; }
    tipFrom = 0; if (home.grabbing) idleIn = now; idleIn ||= now;
    if (sim.guide() || home.busy || notice.talking || root.querySelector('dialog[open]')) return;
    for (const [id, ok] of [['task', 1], ['treat', now - (ui.begged || -1e9) < 7000], ['shop', 1], ['floors', !$('#floors').hidden], ['touch', now - idleIn > 40e3]]) if (ok && sim.cue(id)) return ui.guide();
  }

  // —— 开张 ——
  // 开门总是大鼠家：开始界面那句话、进门那句话、等着的小纸箱，说的都是这儿
  function begin() {
    root.classList.add('gate'); sound.scene('home'); home.open('rats'); home.home.showcase(true); onView('home'); home.start(); light(); ui.refresh(); home.outline();
    if (scenes.opening()) scenes.prepare('open'); // 头一回来：开始界面上就是空窝和一只大纸箱
  }
  // 开始界面：窝照常过日子，标题底下说一句这会儿的事
  function opened() {
    menu.open(); switches();
  }
  // 回到开始界面：从哪儿来都先回大鼠家，手上的放下。night：接着把灯关了
  async function toMenu(night) {
    if (gated || moving || scenes.on) return; if (view === 'close') await toHome(); if (home.home.key !== 'rats') await hop('rats', pick(480, 300), 'fade');
    if (gated || moving || scenes.on || view !== 'home') return; scenes.skip(); if (home.editing) home.edit(false); home.closeCard(); home.setTool(''); home.cancel(); dock.close();
    gated = true; root.classList.add('gate'); home.home.whole(); home.home.showcase(true); persist(); notice.poke(); ui.guide(); switches(); menu.up(true); if (night) menu.night(true);
  }
  // then：进门以后马上做的（直接去摸、去开车），就不等它们跑过来打招呼了
  function enter(then) {
    if (!gated || !$('#enter') || menu.bye) return;
    gated = false; ready = true; ui.touchedAt = performance.now(); root.classList.remove('gate'); menu.down(); landing = true; setTimeout(() => { landing = false; shelve(); }, 1350);
    const hi = sim.visit(), first = scenes.opening(), film = first ? scenes.open() : (home.home.showcase(false), scenes.seen('open'), then ? Promise.resolve(then()) : scenes.back()); if (first && then) film.then(then); home.say(hi); early.splice(0).forEach((f) => f());
    if (!save.told.moved && !then) notice.push({ kind: 'fresh', text: '日记和图鉴都收进“回忆”里了。', act: '打开', go: () => dock.open('memory'), seen: () => { save.told.moved = true; persist(); } });
    film.then(() => { home.say(hi); home.entered(); landed = performance.now() + (first ? 500 : 0); ui.guide(); setTimeout(ui.guide, 550); }); ui.refresh();
    const moved = backup.hello(first); if (moved) note(moved, 6500);
    if (save.owe) { save.owe = false; note(TALL, 6500); }
    if (Object.keys(save.gifts).length > known) { newGift = true; badges(); }
    landed = performance.now() + 2600; ui.guide(); setTimeout(ui.guide, 2650); // 镜头落稳了再教，不然那一条正好压在碗上
    persist(); canvas.focus({ preventScroll: true }); // 用键盘进来的，方括号、空格马上就能用
  }
  let beat = 0, left = 0, wide = 0, high = 0;
  return Object.assign(ui, {
    begin, opened, enter, home, close,
    warm: () => (scenes.playing ? 'later' : cut.warm() || home.prepare(true) || close.warm() || home.prepare() || (gated ? 'later' : home.ahead())), // 特写备好了，再备楼上的木料、别的几个家
    frame(now, dt) {
      if (view === 'home') { aim.frame(dt); home.frame(dt); } else close.frame(now);
      cut.flush(true); scenes.tick(dt);
      if ((beat += dt) > 2) { beat = 0; sim.tick(2, gated); if (save.auto && isNight() !== lastNight) light(scenes.brief() ? 1.2 : 4); cues(); adopt.refresh(); if (view === 'home') { bar.draw(); ui.guide(); } if (gated) menu.beat(); }
    },
    resize(w, h) { if (w !== wide || h !== high) { wide = w; high = h; cut.clear(); }
      const was = size; size = sizeOf(w, h); if (was !== size) root.classList.remove(...was.split(' ')); root.classList.add(...size.split(' ')); if (home.home) { who(); bar.draw(); dock.fit(); if (gated) menu.measure(); }
      if (view === 'pick') return adopt.fit(); close.resize(w, h); if (view === 'close') close.refit(); },
    pointer(type, e) {
      ui.touchedAt = performance.now();
      if (moving) { if (type === 'down') hurry?.(); return; }
      if (scenes.on) return;
      if (type === 'down' ? dock.shut() && eaten.add(e.pointerId) : eaten.has(e.pointerId)) { if (type === 'up' || type === 'cancel') eaten.delete(e.pointerId); return; } // 布铺着的时候点窝里，只收布
      if (gated) { const at = menu.on && menu.point(type, e); if (at === 'enter') enter(); else if (at === 'book') go.guidebook(); return; } // 点一下窝也算进门
      if (view === 'home') { home.pointer[type === 'cancel' ? 'up' : type]?.(e); return; }
      close.pointer[type]?.(e);
    },
    key(e) {
      if (e.type === 'keyup') return view === 'home' ? home.key(e) : close.key(e); // 松手永远要收到
      if (scenes.card && e.key === 'Escape') { scenes.closeCard(); return true; }
      if (moving) hurry?.();
      if (moving || scenes.on || root.querySelector('dialog[open]')) return false;
      if (menu.bye) { if (e.repeat || !['Enter', ' ', 'Escape'].includes(e.key) || (['Enter', ' '].includes(e.key) && e.target.closest?.('#bye button'))) return false; menu.wake(); return true; }
      if (gated) { if (!['Enter', ' '].includes(e.key) || e.repeat || e.target.closest?.('button')) return false; enter(); return true; }
      if (dock.key(e)) return true;
      if (view === 'home' && !home.editing && e.type === 'keydown' && !e.repeat && !typing(e)) { const to = GO[e.code]; if (to === 'today') { go.today(); return true; } if (to === 'camera' && !$('#camera').hidden) { $('#camera').click(); return true; } if (to === 'place') { if (home.fresh) return true; home.closeCard(); document.documentElement.dataset.keys = 1; if (size.includes('roomy')) $('#place [aria-pressed=true]')?.focus(); else dock.toggle('place', true); return true; } }
      if (view === 'close' && e.type === 'keydown' && e.key === 'Escape') { toHome(); return true; }
      return view === 'home' ? home.key(e) : close.key(e);
    },
    wheel(e) { if (view === 'home' && !moving && !gated && !scenes.on) home.wheel(e); },
    // 切走了：手松开，声音停下；隔久了回来再打个招呼
    away() { left = Date.now(); if (view === 'home') { home.cancel(); sound.stop(); } else close.cancel(); persist(); },
    back() { if (stale || isStale()) return location.reload(); close.closeup.resetFps?.(); sim.tick(0, gated); if (left && !gated && Date.now() - left > 6e5) { const t = sim.visit(); if (view === 'home') home.say(t); } left = 0; light(); ui.refresh(); },
    lost() { scenes.skip(); cut.clear(); home.row.cold(); },
  });
}
