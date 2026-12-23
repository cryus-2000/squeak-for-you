// 小窝画面：手指和鼠标怎么变成“摸、撒、逗、摆”，还有鼠鼠的小卡片、布置模式
import { Home } from '../home/home.js';
import { HOMES, PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { GIFTS } from '../sim/goods.js';
import { FLOORS, PARCEL } from '../sim/copy.js';
import { LV, SAY, allowed } from '../home/levels.js';
import { arrange, clearDoor, fitIn, squeeze } from './arrange.js';
import { TOOLS, dots, face } from './markup.js';

const { abs, hypot, max, min, sin, cos } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const TIPS = { bowl: '点一下添粮', bottle: '点一下换水', house: '点一下掀开屋顶', parcel: '点一下打开' };

export function createHomeView({ renderer, canvas, lite, sim, sound, ui }) {
  const { $, all } = ui, save = sim.state, homes = new Map();
  let home = null, live = false, card = null, tool = '', snack = 'seed', editing = false, shelf = 'furniture', picked = null, was = null, kept = null;
  let hover = null, keyStroke = false, cardAt = 0, captionAt = 14, captionPet = -1, clock = 0, greeting = '', arranging = 0, padAt = 0;
  let pending = null, undo = null, watch = null, lastTap = null, giftAt = 0, fresh = null, boxAt = 0, owed = sim.unmet(), owedAt = 2;
  let away = null, before = null, rising = null, growAt = 3, floorsAt = 0, raised = 0, zoomed = null, tried = null, metAt = 0; // away：布置时点开的、收起来的那层；rising：正在搭楼；tried：上回给楼梯口找地方的结果，家具动过才会换

  // —— 哪个家 ——
  function make(key) {
    const ctx = {
      renderer, lite: lite || ui.slow, night: ui.isNight(), still: ui.calm, getFloors: () => sim.floors().shown, reopened: (r) => { if (r.moved.length) homes.get(key).save(); drawFloors(); }, residents: (k) => sim.residents(k),
      getCare: (k) => sim.care(k), getLayout: (k) => sim.layout(k), getBond: (i) => sim.bond(i).level,
      sound: (kind, i, gain) => live && sound.play(kind, i, gain), stopSound: (kind) => sound.stop(kind),
      save: () => { const h = homes.get(key); if (h) sim.setLayout(key, placed(h)); },
      event: (kind, data) => { if (kind === 'floors') return; if (live && !ui.gated) { sim.event(kind, data); ui.happened(); } }, // 还没进门，窝里的事先不算
      giftFor: (i) => { // 今天轮不到它送，就空着手来看看你
        if (!sim.giftDue(i)) return null;
        const mine = GIFTS.filter((g) => g.from.includes(i)), fresh = mine.filter((g) => !save.gifts[g.key]), from = fresh.length ? fresh : mine;
        return from.length ? from[(Math.random() * from.length) | 0].key : null;
      },
    };
    const h = new Home(key, ctx);
    h.setBedding(sim.bedding(key).key);
    return h;
  }
  // 还没付瓜子的那件只是先比一比，不算进布置
  const placed = (h) => h.layout().filter((_, k) => !pending || h.items[k] !== pending.f); // 楼梯口堵着时，后面还跟着楼上收着的几件，别滤掉
  function open(key) {
    if (home?.key === key) return home;
    if (editing) edit(false);
    closeCard(); closeFresh(); setTool('');
    const on = live;
    if (on) home?.stop();
    if (!homes.has(key)) {
      const room = lite ? 2 : 4; // 手机上最多留两个家在内存里
      if (homes.size >= room) { const [old] = homes.keys(); homes.get(old).dispose(); homes.delete(old); }
      homes.set(key, make(key));
    }
    const h = homes.get(key); h.lite = lite || ui.slow; homes.delete(key); homes.set(key, h); // 最近用的排后面
    home = h; home.night = ui.isNight(); watch = null;
    if (save.home !== key) { save.home = key; ui.persist(); }
    if (key !== 'rats') homes.get('rats')?.parcel(false);
    if (on) { home.start(); title(); }
    return home;
  }
  function title() {
    const h = home.data;
    ui.text('#name', h.name); count();
    all('[data-home]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.home === home.key));
    canvas.setAttribute('aria-label', `${h.name}。方向键转动，加减号缩放，方括号键挑一只鼠鼠，空格摸摸它`);
    caption(greeting); captionAt = clock + (greeting ? 12 : 0.6); greeting = '';
  }
  const count = () => { if (home && live) ui.text('#kind', sim.headcount(home.key)); };
  const caption = (t) => ui.text('#secret', t || '');
  // 它在干什么。“去吃饭”连着名字念像在使唤它；一只住的，也没有谁要它让
  const doing = (p) => (home.data.solo && p.status === '往旁边让让' ? '在四处走走' : p.status);
  const says = (p) => { const t = doing(p); return `${PETS[p.index].name}${t.startsWith('去') ? '正要' : '，'}${t}`; };

  // —— 小卡片 ——
  const keep = () => { const { zoom, x, z, y } = home.view; kept ||= { zoom, x, z, y }; }, far = () => tower() && home.view.mode === 'house'; // 整栋看着的时候离得远，要多凑近一点
  const closer = (z) => { keep(); home.view.zoom = z; };
  const unfollow = () => { home.view.follow = null; if (kept) { Object.assign(home.view, kept); kept = null; } };
  function openCard(p) {
    if (!p) return closeCard(); if (fresh?.shown) closeFresh();
    if (home.view.zoom < 1.3 || (far() && home.view.zoom < 2)) closer(far() ? 2.2 : home.data.solo ? 1.25 : 1.5);
    card = p; home.view.follow = p; drawCard(true); ui.guide();
  }
  function drawCard(fresh) {
    if (!card) return;
    const i = card.index, p = PETS[i], b = sim.bond(i), likes = sim.likes(i), known = likes.filter((l) => l.known), next = likes.find((l) => !l.known), el = $('#card');
    const html = `<div class="who">${face(i)}<div><h2>${p.name}<small>${p.type}</small></h2><p class="now" aria-live="polite"></p></div><button class="shut" aria-label="关闭">${ICONS.close}</button></div>
      <p class="trait">${p.trait}</p>
      <div class="bond"><b>${b.title}</b>${dots(b)}</div>
      <ul class="likes">${known.map((l) => `<li>${l.text}</li>`).join('')}${next ? `<li class="dim">${known.length ? '' : '喜好：'}${next.text}</li>` : ''}</ul>
      <div class="acts"><button class="main" data-do="hold">摸摸它</button><button data-do="call">叫过来</button><button data-do="read" class="read" aria-label="在图鉴里看${p.name}">${ICONS.album}图鉴</button></div>`;
    if (fresh || el.dataset.html !== html) {
      const at = el.contains(document.activeElement) ? document.activeElement.dataset.do || (document.activeElement.className === 'shut' ? 'shut' : '') : '';
      el.innerHTML = html; el.dataset.html = html;
      if (at) el.querySelector(at === 'shut' ? '.shut' : `[data-do="${at}"]`)?.focus();
      el.querySelector('.shut').onclick = () => { closeCard(); canvas.focus({ preventScroll: true }); };
      el.querySelector('[data-do="hold"]').onclick = () => ui.toClose(i);
      el.querySelector('[data-do="call"]').onclick = () => call();
      el.querySelector('[data-do="read"]').onclick = () => ui.album.open('pets', i);
    }
    el.hidden = false;
    const now = el.querySelector('.now'); if (now.textContent !== doing(card)) now.textContent = doing(card);
  }
  function call() {
    const p = card; if (!p) return;
    sound.play('squeak', p.index, 0.25);
    if (p.link) ui.note(`${PETS[p.index].name}${FLOORS.climbing}，到了再叫。`, 0, 1);
    else if (p.queue || p.busy || !home.callPet(p)) ui.note(`${PETS[p.index].name}正忙着呢，等会儿再叫。`);
  }
  function closeCard() {
    if (!card) return;
    card = null; keyStroke = false; $('#card').hidden = true;
    if (home) unfollow();
    ui.guide();
  }

  // —— 新来的 ——
  // 纸箱打开，等它自己走出来抖完毛，再说它是谁
  function greet(r) {
    if (!r) return; closeCard(); closeFresh(); setTool(''); ui.note('', 0, PARCEL.notice);
    if (tower() && home.view.lv) home.lookAround(); // 纸箱都放在一楼
    const h = home, me = (fresh = { r, shown: false }); caption('小纸箱开了。'); ui.refresh();
    if (h.key !== 'rats') homes.get('rats')?.parcel(false);
    h.join(r.i).then(() => { if (fresh !== me) return; if (!live || home !== h || editing) closeFresh(); else introduce(me); });
  }
  // 说说它是谁：镜头跟着它，别让它在卡片上头只剩一小点
  function introduce(me) {
    const { r } = me, el = $('#fresh'), p = home.pets.find((q) => q.index === r.i); fresh = me; closeCard(); me.shown = true; me.p = p; sim.introduced(r.i); sound.play('bell', null, 0.3);
    if (p) { closer(max(home.view.zoom, innerWidth / innerHeight < 0.85 ? (innerHeight < 700 ? 2.7 : 2) : far() ? 2.2 : 1.4)); Object.assign(home.view, { follow: p, x: p.shown[2].x, z: p.shown[2].z }); }
    el.innerHTML = `<div class="who">${face(r.i)}<div><h2>${r.name}<small>${r.kind}</small></h2><p class="now">刚到</p></div></div><p class="trait">${r.text}</p><p class="where">${r.note}</p><div class="acts"><button class="main" data-do="hold">${PARCEL.pet}</button><button data-do="later">${PARCEL.later}</button></div>`;
    el.querySelector('[data-do="hold"]').onclick = () => { closeFresh(); ui.toClose(r.i); }; el.querySelector('[data-do="later"]').onclick = () => { closeFresh(); canvas.focus({ preventScroll: true }); };
    el.hidden = false; captionAt = clock + 1; ui.guide(); el.querySelector('.main').focus({ preventScroll: true });
  }
  // 还没来得及介绍就去了别处：先说一句是谁到了，等回到这个家、手上空了再把卡片补上
  function closeFresh(quiet) {
    const f = fresh; if (!f) return; fresh = null; boxAt = clock + 8; $('#fresh').hidden = true; captionAt = clock + 1;
    if (f.shown) { unfollow(); metAt = clock; const F = sim.floors(); if (!quiet && home.key === 'rats' && F.due && !F.want) ui.note(FLOORS.soon); } else { owed.push(f.r); owedAt = clock + 1.5; if (!quiet) ui.note(`${f.r.name}到了，是只${f.r.kind}。`, 0, 0, face(f.r.i)); }
    ui.refresh();
  }
  function catchUp() {
    if (!owed.length || clock < owedAt || fresh || rising || card || tool || editing || grab || keyStroke || ui.gated || ui.moving || home.joining) return; owedAt = clock + 0.5;
    owed = owed.filter((r) => !((save.pats >> r.i) & 1)); // 已经抱着摸过的，用不着再介绍
    const r = owed.find((q) => q.home === home.key); if (r) { owed = owed.filter((q) => q !== r); introduce({ r }); }
  }
  // 下一位够了：纸箱摆在大鼠家里等着。手上正摸着、拖着的时候先不摆
  function knockers() {
    if (clock < boxAt) return; boxAt = clock + 0.6;
    if (home.key === 'rats' && !fresh && !rising && !editing && !grab && !keyStroke && !home.wanted && !home.joining && sim.next()?.ready) home.parcel(true);
  }

  // —— 楼层 ——
  const tower = () => home?.lvs > 1, upright = () => innerWidth / innerHeight < 0.85;
  // 右边那排按钮：看哪层、每层有几只。布置的时候变成“布置哪层”，收起来的也列着，点开能搭回去
  function drawFloors() {
    floorsAt = clock + 0.4; const el = $('#floors'), F = home.key === 'rats' && sim.floors(), v = home.view, on = !!F && !ui.gated && (editing ? F.built > 1 && !home.shut : tower());
    if (el.hidden === on) el.hidden = !on; if (!on) return;
    // 竖屏时这一条站在工具上面：撒零食、教新手的条子出来了，就再往上让一让
    const up = upright() && !editing ? max(0, $('.tools').getBoundingClientRect().top - $('#homeBar .middle').getBoundingClientRect().top) : 0; if (up !== raised) el.style.translate = `0 ${-(raised = up)}px`;
    for (const b of el.children) {
      if (b.dataset.lv === 'all') { b.hidden = editing; b.setAttribute('aria-pressed', !editing && v.mode === 'house'); continue; }
      const l = +b.dataset.lv, folded = l >= home.lvs, n = folded ? 0 : home.pets.filter((p) => p.lv === l).length, small = folded ? '收着' : editing ? `${home.on(l).length} 件` : `${n} 只`;
      b.hidden = l >= (editing ? F.built : home.lvs); b.classList.toggle('folded', folded); b.setAttribute('aria-pressed', editing ? l === (away ?? v.lv ?? 0) : l === v.lv);
      if (b.lastChild.textContent !== small) b.lastChild.textContent = small; b.setAttribute('aria-label', `${editing ? '布置' : '看'}${LV[l].name}，${folded ? '收起来了' : small}`);
    }
  }
  function toFloor(l) {
    if (arranging || (rising && !rising.done)) return; rising = null;
    if (editing) {
      if (home.selected || picked || pending) select(null); undo = null; away = l >= home.lvs ? l : null;
      if (away === null && tower()) home.setFloor(l); tellYard(); return drawFloors();
    }
    const v = home.view; closeCard(); if (fresh?.shown) closeFresh();
    if (l === 'all' ? v.mode === 'house' : v.mode === 'floor' && v.lv === l) home.lookAround(); else if (l === 'all') home.whole(); else home.setFloor(l); // 再点一下就回到平常看的样子
    drawFloors();
  }
  // 该加一层了：等手上空着、窝在眼前、新来的都认识过了再搭
  function build() {
    if (rising) { if (clock > rising.until) { home.glide = 0; if (!rising.done) { rising.done = true; rising.until = clock + 6; } else { rising = null; if (home.view.mode === 'house' && home.view.zoom === 1) home.lookAround(); drawFloors(); } } if (!rising?.done) return; }
    if (clock < growAt) return; growAt = clock + 0.6;
    if (home.key !== 'rats' || ui.gated || ui.moving || fresh || card || tool || editing || grab || keyStroke || rising || home.folding || owed.some((r) => r.home === 'rats') || ui.root.querySelector('dialog[open]')) return;
    const F = sim.floors(), J = home.joining; if (!F.due && !home.shut) return;
    if (J) { if (J.out && clock > metAt + 3) J.bye = true; return; } // 新来的已经认识过了，纸箱早点收走，别让楼等着
    if (F.due && F.want && F.want <= F.shown) return ui.note(sim.raise().text); // 楼上是玩家自己收起来的：料备着，不搭
    if (home.lvs < 2 && !home.seekDoor()) return; // 楼梯口怎么腾，窝里还在找
    if (home.shut && tried === home.dug) return; // 找过了，腾不开；挪过家具再说
    if (home.prime(F.open)) { growAt = clock + 1.4; return; } // 先备料，着色器在后面编，等一下再搭
    const door = home.lvs > 1 ? { ok: true, moved: [] } : clearWay();
    if (!door.ok) { home.shut = true; tried = home.dug; return ui.note(FLOORS.shut); } // 楼梯口腾得出来才算搭了，日记也才写
    if (door.moved.length) home.save(); home.shut = false;
    const r = F.due ? sim.raise() : { shown: F.shown, text: FLOORS.opened }, old = home.lvs, still = ui.calm; if (old > 1) home.whole();
    home.glide = still ? 0 : 3; const st = home.setFloors(r.shown, { grow: true, still, land: () => live && sound.play('beam', null, 0.7) });
    if (still) { canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); sound.play('beam', null, 0.6); } // 不要飞来飞去的人：整个淡进来
    home.whole(); rising = { until: clock + st.secs + 0.3, done: false }; ui.note(r.text, 4200, 1); caption(''); captionAt = clock + st.secs + 3;
    if (door.moved.length > 3) ui.note(FLOORS.moved); else if (door.moved.length) ui.note(FLOORS.door.replace('{x}', names(door.moved)));
    drawFloors(); ui.guide();
  }
  const names = (L) => [...new Set(L.map((f) => f.def.name))].join('和');
  // 给楼梯口腾地方：挪哪几件是窝里趁空找好的，没找着就整层重摆。有谁正待在要挪的那件里，挪完得抱出来
  function clearWay() { home.carry(true); try { const r = home.freeDoor(); return r.ok || !clearDoor(home) ? r : { ok: true, moved: [...home.on(0)] }; } finally { home.carry(false); } }
  // 布置的时候楼梯口空出来了：楼上马上搭回去
  function reopen() {
    if (!home.freeDoor().ok && !clearDoor(home)) return false; commit(); if (sim.floors().due) sim.raise();
    home.shut = false; home.markDoor(false); const r = home.setFloors(sim.floors().shown); if (r.shut) { home.shutOut(); return false; }
    for (const p of home.pets) p.rig.group.visible = false; if (tower()) home.setFloor(0); commit(); sound.play('beam', null, 0.6); drawFloors(); return true;
  }
  const skipBuild = () => { if (!rising || rising.done) return false; home.room.house?.skip(); rising.until = clock; return true; };

  // —— 手里拿的东西 ——
  function setTool(key) {
    if (tool === key && key) key = '';
    if (tool && !key) ui.note('', 0, TOOLS.find((q) => q.key === tool).say);
    if (tool === 'toy' && home) home.moveToy(0, 0, false);
    tool = key;
    all('[data-tool][aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === key));
    floorsAt = 0; $('#snacks').hidden = key !== 'treat';
    canvas.dataset.holding = key;
    if (key) { closeCard(); if (fresh?.shown) closeFresh(); const t = TOOLS.find((q) => q.key === key); ui.note(t.say, 3200, 1); }
    if (key === 'treat') drawSnacks();
    ui.guide();
  }
  function drawSnacks() {
    // 小仓鼠那两家不给甜的，换成豌豆和西兰花
    const el = $('#snacks'), stock = sim.snacks(home.key), shop = sim.shop(home.key); if (!stock.some((q) => q.key === snack)) snack = 'seed';
    el.innerHTML = stock.map(({ key, name, cost, left }) => {
      const it = shop.find((q) => q.key === key && q.kind === 'treat');
      const small = left === Infinity ? '随便撒' : left ? `还有 ${left}` : it.locked ? '还没解锁' : `${cost} 颗瓜子一包`;
      return `<button data-snack="${key}" aria-pressed="${snack === key}"${!left && it.locked ? ' aria-disabled="true"' : ''}>${ui.thumbs.img('treat', key)}<span><b>${name}</b><small>${small}</small></span></button>`;
    }).join('');
    el.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const key = b.dataset.snack, { left, name } = sim.snacks(home.key).find((q) => q.key === key);
      if (!left) {
        const r = sim.buy(key, home.key);
        if (!r.ok) return ui.note(`${name}：${r.why}。`, 0, 1);
        sound.play('coin'); ui.seeds();
      }
      snack = key; drawSnacks(); el.querySelector(`[data-snack="${key}"]`).focus({ preventScroll: true });
    }));
  }
  function shout() {
    closeCard();
    // 说的话只照真发生的来：几只过来、几只在睡、几只腾不开身
    home.callAll(); const L = home.pets, up = L.filter((p) => !p.asleep), who = up[(Math.random() * up.length) | 0];
    if (who) setTimeout(() => live && sound.play('squeak', who.index, 0.35), 420); // 听见的里头有一只应一声
    const { coming, asleep, busy } = home.called, one = home.data.solo && PETS[L[0].index].name;
    ui.note(one ? (coming ? `${one}听见了，正过来。` : asleep ? `${one}睡着呢。` : `${one}正忙着，走不开。`)
      : coming ? `有 ${coming} 只听见了，正过来。${asleep ? `${asleep} 只还在睡。` : ''}` : asleep === L.length ? '都睡着呢。' : asleep ? `${asleep} 只在睡，别的正忙着。` : busy ? '都在忙，走不开。' : '没有谁过来。', 2200, 1);
  }
  // 屏幕上点的地方；点在栏杆根、墙脚上，差几个像素的也算
  const spotAt = (x, y) => { const p = inside(home.onGround(x, y)); if (p || !tower()) return p; for (const d of [6, -8, -14]) { const q = inside(home.onGround(x, y + d)); if (q) return q; } return null; };
  const inside = (p) => { if (tower()) return home.within(p); const [W, D] = home.size; return p && abs(p.x) < W / 2 + 0.4 && abs(p.z) < D / 2 + 0.4 ? { x: clamp(p.x, -W / 2 + 0.5, W / 2 - 0.5), z: clamp(p.z, -D / 2 + 0.5, D / 2 - 0.5) } : null; };
  function useTool(x, y) {
    const p = spotAt(x, y);
    if (!p) return ui.note(tower() ? '要放在地面上，哪层都行。' : '要放在围栏里面。', 1800, 1);
    if (glance(p)) return;
    if (tool === 'treat') {
      if (home.treats.length >= 8) return ui.note('地上还有好几颗，先让它们吃完。', 2200, 1);
      if (!sim.useSnack(snack)) { drawSnacks(); return ui.note('这种吃完了，换一种，或者再买一包。', 2600, 1); }
      home.addTreat(snack, p.x, p.z, p.lv); sound.play('rustle', null, 0.4);
      if (snack !== 'seed') drawSnacks();
    } else if (tool === 'paper') { home.scatterPaper(p.x, p.z, p.lv); sound.play('paper', null, 0.7); }
  }
  const tease = (x, y) => { const p = spotAt(x, y); if (p) home.moveToy(p.x, p.z, true, p.lv); };
  // 竖着的手机上看整栋，一层只有指头宽：点一下先凑到那层去
  const glance = (p) => upright() && far() && home.view.zoom < 1.3 && (home.setFloor(p.lv), drawFloors(), true);
  function tend(what) {
    const key = home.key, full = sim.care(key)[what] > 0.97, f = home.items.find((q) => q.key === (what === 'food' ? 'bowl' : 'bottle'));
    if (what === 'clean') sim.clean(key); else sim.refill(key, what);
    if (full) ui.note({ food: '碗已经满了。', water: '水还是满的。', clean: '垫料刚换过。' }[what], 1800, 1);
    else {
      sound.play(what === 'food' ? 'pour' : what === 'water' ? 'lap' : 'dig', null, 0.8);
      ui.note({ food: '粮添好了。', water: '换了一壶新水。', clean: '垫料换好了，留了一把旧的混在里面。' }[what], 2200, 1);
      if (what !== 'clean') home.alert(f.x, f.z, 0.6, f.lv || 0);
    }
    ui.refresh();
  }

  // —— 布置 ——
  function edit(on) {
    if (editing === on) return; const at = home.view.follow?.lv ?? home.view.lv ?? 0;
    if (on) { closeCard(); closeFresh(true); setTool(''); skipBuild(); rising = null; home.glide = 0; before = { ...home.view, follow: null }; kept = null; if (!tower()) flat(); shelf = 'furniture'; }
    drop(); undo = null; editing = on; away = null; owedAt = clock + 1.2; growAt = clock + 2; arranging = 0; picked = null;
    // 收摊时地上没吃的零食要是被收走了，买来的退回罐子
    const lying = home.treats.map((t) => t);
    home.setEditing(on, at);
    for (const t of lying) if (!home.treats.includes(t)) sim.returnSnack(t.kind);
    // 出来以后还看原来那儿；只看一层的，就看刚布置的那层
    if (!on) { if (tower()) { if (before.mode === 'floor') home.setFloor(at); } else if (before.mode) home.lookAround(); else Object.assign(home.view, before); before = null; }
    $('#yard').hidden = !on; ui.root.classList.toggle('editing', on);
    if (on) { drawShelf(); tellYard(); $('#done').focus({ preventScroll: true }); } else { home.setBedding(sim.bedding(home.key).key); ui.refresh(); $('#arrange').focus({ preventScroll: true }); }
    drawFloors(); ui.guide();
  }
  const flat = () => Object.assign(home.view, innerHeight < 550 && innerWidth > innerHeight ? { zoom: 1, x: 0, z: 0, el: 1.22, az: 0 } : { zoom: 1, x: 0, z: 0, el: 1.02 });
  const commit = () => sim.setLayout(home.key, placed(home));
  // 从货架拖出来、还没付瓜子的那件：不要了就拿走
  function drop() { if (!pending) return; const { f, old } = pending; pending = null; if (home.selected === f) home.select(null); if (home.items.includes(f)) home.remove(f); if (old) { putAll(old); commit(); } }
  function putAll(old) { for (const [q, x, z, r] of old) if (home.items.includes(q)) { Object.assign(q, { x, z, r }); home.sync(q); } home.refresh(); }
  // 粮碗水壶得留着；挂了两个水壶的，可以收起一个
  const must = (f) => !!f.def.keep && home.items.filter((q) => q.key === f.key).length < 2;
  function tellYard(text) {
    const f = home.selected, F = home.key === 'rats' && sim.floors(), lv = f ? f.lv || 0 : home.view.lv ?? 0, up = !!f && !pending && tower();
    // 没拿着东西的时候，这一条上能收起、搭回楼层；拿着的能搬上搬下
    const fold = $('#fold'), n = !F || f || picked || pending || home.shut ? 0 : away !== null ? LV.length : tower() && lv; fold.hidden = !n; if (n) { fold.textContent = away !== null ? FLOORS.all : FLOORS.fold[n]; fold.onclick = () => refold(n); }
    for (const [id, to, t] of [['#lift', lv + 1, FLOORS.up], ['#lower', lv - 1, FLOORS.down]]) { const b = $(id); b.hidden = !up || to < 0 || to >= home.lvs || !allowed(f.key, to); b.textContent = t; b.onclick = () => move2(to); }
    $('#turn').hidden = !f; $('#stow').hidden = !f || must(f) || !!pending; $('#buy').hidden = !picked && !pending; $('#undo').hidden = !undo;
    const line = text || (f ? f.def.name + (must(f) ? '，拖着换地方。这件得留着' : '，拖着换地方') : home.shut ? FLOORS.shut : away !== null ? `${LV[away].name}收起来了。${FLOORS.kept.replace('{n}', F.stowed)}` : '拖一件家具换地方，也能从架子上拖下来');
    $('#yardSay').textContent = line;
    $('#yard .line').classList.toggle('bad', !!text && !!f && !!home.trouble);
  }
  // 收起一层、都搭回来。家具原样留着
  function refold(n) {
    if (arranging) return; select(null); commit(); const old = home.lvs, to = away;
    busily(n > old ? '在搭了…' : '在收了…', () => {
      sim.fold(n); const r = home.setFloors(sim.floors().shown);
      if (r.shut) { home.shutOut(); away = null; tellYard(); return drawFloors(); }
      for (const p of home.pets) p.rig.group.visible = false; away = null; if (tower()) home.setFloor(n > old ? to : n - 1); else flat();
      commit(); sound.play('beam', null, 0.6); drawShelf();
      const F = sim.floors(); tellYard(n > old ? (r.moved.length ? FLOORS.door.replace('{x}', names(r.moved)) : '搭回来了，东西都在老地方。') : F.stowed ? `收好了。${FLOORS.kept.replace('{n}', F.stowed)}` : '收好了。'); drawFloors();
    });
  }
  // 选中的这件搬到别的楼层，落在最近的空处
  function move2(to) {
    const f = home.selected; if (!f || pending || arranging) return; undo = null;
    carry(f, to, (why, moved) => { if (why) return tellYard(`搬不过去，${why}。`); home.setFloor(to); home.mark(); commit(); sound.play('place', null, 0.6); drawFloors(); tellYard(`${moved ? '挪了挪别的，' : ''}${f.def.name}搬到${LV[to].name}了，拖着换地方`); });
  }
  // 搬过去：有空处就放那儿，没有就挪挪那层别的。then(为什么不行, 挪过别的没有)
  function carry(f, to, then) {
    const why = home.carryTo(f, to); if (!why || Object.values(SAY).includes(why)) return then(why);
    busily(`在${LV[to].name}腾地方…`, () => (fitIn(home, f, to) ? then(null, true) : then(FLOORS.tight.replace('{x}', LV[to].name))));
  }
  const banned = (key) => (key === 'wheel' ? SAY.wheel : key === 'shelf' ? SAY.low : SAY.food);
  // 拖着一件停在楼层按钮上：半秒以后换到那层，接着拖
  function overTab(g, x, y) {
    const b = !$('#floors').hidden && all('#floors [data-lv]').find((q) => { if (q.hidden || q.dataset.lv === 'all') return false; const r = q.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }), l = b ? +b.dataset.lv : null, go = l !== null && l < home.lvs && l !== (home.view.lv ?? 0) ? l : null;
    if (g.tab === go) return go !== null; all('#floors .over').forEach((q) => q.classList.remove('over')); g.tab = go; g.tabAt = clock; if (go !== null) { b.classList.add('over'); if (!allowed(g.f.key, go)) { g.tabAt = 1e9; tellYard(`${g.f.def.name}：${banned(g.f.key)}。`); } } return go !== null;
  }
  function hopTab() { const g = grab; if (!g || !Number.isInteger(g.tab) || clock - g.tabAt < 0.5) return; const { f } = g; f.lv = g.tab || undefined; f.top = null; g.tab = null; g.dx = g.dz = 0; all('#floors .over').forEach((q) => q.classList.remove('over')); home.setFloor(f.lv || 0); home.refresh(); home.dragTo(f, f.x, f.z); tellYard(); drawFloors(); }
  function select(f) { if (pending?.f !== f) drop(); undo = null; picked = null; home.select(f); tellYard(); drawShelf(); }
  function drawShelf() {
    all('[data-shelf]').forEach((b) => { b.setAttribute('aria-selected', b.dataset.shelf === shelf); b.tabIndex = b.dataset.shelf === shelf ? 0 : -1; });
    // 拿来就能摆的排前面，家里已经有的靠后，没解锁的和摆够了的最后
    const rank = (g) => (g.kind !== 'furniture' ? 0 : g.full ? 4 : g.locked ? 3 : g.stock ? 0 : g.count ? 2 : 1);
    const box = $('#goods'), list = sim.shop(home.key).filter((g) => g.kind === shelf && !(shelf === 'furniture' && g.full && home.items.some((f) => f.key === g.key && f.def.keep)) && !(shelf === 'treat' && !g.cost) && !g.unfit).map((g, k) => [rank(g), k, g]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((q) => q[2]);
    const small = (g) => g.kind === 'furniture' ? (g.full ? '摆够了' : g.stock ? `柜子里 ${g.stock}` : g.locked ? '还没解锁' : g.cost ? `${g.cost} 颗` : '不要瓜子')
      : g.kind === 'treat' ? (g.locked ? '还没解锁' : `${g.cost} 颗 · 剩 ${g.count}`) : g.use ? '正铺着' : g.owned ? '有了' : g.locked ? '还没解锁' : `${g.cost} 颗`;
    const at = box.scrollLeft, down = box.scrollTop, focus = box.contains(document.activeElement) ? document.activeElement.dataset.good : '';
    box.innerHTML = list.map((g) => `<button data-good="${g.key}" class="${g.locked ? 'locked' : ''}" aria-pressed="${picked === g.key}">${g.kind === 'bedding' ? `<span class="swatch" style="--c:${g.tint}"></span>` : ui.thumbs.img(g.kind, g.key)}<b>${g.name}</b><small>${small(g)}</small></button>`).join('');
    box.scrollLeft = at; box.scrollTop = down; fade();
    if (focus) box.querySelector(`[data-good="${focus}"]`)?.focus({ preventScroll: true });
    box.querySelectorAll('button').forEach((b) => { const g = list.find((q) => q.key === b.dataset.good); b.onclick = () => pick(g); b.onpointerdown = (e) => pull(e, g); });
    ui.seeds();
  }
  function fade() { const n = $('#goods'); n.classList.toggle('more-left', n.scrollLeft > 4); n.classList.toggle('more-right', n.scrollLeft < n.scrollWidth - n.clientWidth - 4); }
  const sideways = () => { const n = $('#goods'); return getComputedStyle(n).overflowY === 'auto' && n.scrollWidth <= n.clientWidth + 2; }; // 横屏时货架竖在一边

  // 按住货架上的一件往窝里拖：顺着架子划是翻货架，往外拉才是拿下来
  function pull(e, g) {
    if (e.button || g.kind !== 'furniture' || arranging) return;
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, side = sideways(); let out = false;
    const end = () => { removeEventListener('pointermove', go, true); removeEventListener('pointerup', stop, true); removeEventListener('pointercancel', stop, true); };
    const go = (m) => {
      if (m.pointerId !== id) return; const dx = m.clientX - x0, dy = m.clientY - y0;
      if (!out) {
        if ((side ? dx : dy) > -12) return; // 手指顺着架子划时浏览器自己会接过去翻货架
        const poor = g.stock || !g.cost ? 0 : max(0, g.cost - save.seeds);
        if (g.full || g.locked || poor) { end(); return tellYard(g.full || g.locked ? notYet(g) : `${g.name}要 ${g.cost} 颗瓜子，还差 ${poor} 颗。`); }
        select(null); const l = home.view.lv, f = home.place({ key: g.key, x: 0, z: 0, r: 0, ...(tower() && l ? { lv: l } : {}) }); pending = { f, g }; home.select(f);
        fingers.set(id, { x: m.clientX, y: m.clientY }); grab = { id, x: m.clientX, y: m.clientY, x0, y0, at: performance.now(), moved: true, kind: 'item', f, dx: 0, dz: 0, up: m.pointerType === 'touch' ? 44 : 0, fresh: true };
        was = null; out = true; addEventListener('click', hush, true);
      }
      m.preventDefault(); move({ pointerId: id, clientX: m.clientX, clientY: m.clientY, pointerType: m.pointerType });
    };
    const hush = (c) => { if (c.target.closest?.('#goods')) { c.stopPropagation(); c.preventDefault(); } };
    const stop = (m) => { if (m.pointerId !== id) return; end(); setTimeout(() => removeEventListener('click', hush, true), 0); /* 只吞掉松手带出来的那一下点击 */ if (out && fingers.delete(id)) endGrab(m.type !== 'pointerup'); };
    addEventListener('pointermove', go, true); addEventListener('pointerup', stop, true); addEventListener('pointercancel', stop, true);
  }
  // 拖下来的放手了：摆得下，不花瓜子的直接归位，要花的等她点头
  function landed(g, cancel) {
    const { f, g: item } = pending, out = cancel || !inside(home.onGround(g.x, g.y - (g.up || 0)));
    f.lift = 0; home.sync(f);
    if (out) { drop(); drawShelf(); return tellYard(`${item.name}放回架子上了。`); }
    if (!home.trouble) return settled('');
    // 松手的地方挤：先落到最近的空处，没有空处就挪挪别的
    const why = home.trouble, at = { x: f.x, z: f.z }, lv = f.lv || 0; drop();
    busily(`那儿不行，${why}。在旁边找地方…`, () => {
      const old = home.items.map((q) => [q, q.x, q.z, q.r]);
      const [n, moved] = findRoom(item.key, lv, at);
      if (!n) { drawShelf(); return tellYard(`${item.name}怎么挪都摆不下，先收起一件别的。`); }
      pending = { f: n, g: item, old: moved ? old : null }; home.select(n);
      const l = n.lv || 0; settled(l !== lv ? elsewhere(item.key, lv, l) : moved ? '挪了挪别的，' : '那儿有点挤，往旁边放了放，');
    });
  }
  function settled(lead) {
    const { g: item } = pending; home.refresh(); sound.play('place', null, 0.6);
    if (item.stock || !item.cost) return pay(lead);
    $('#buy').textContent = `用 ${item.cost} 颗瓜子换`; $('#buy').onclick = () => pay(); drawShelf(); tellYard(`${lead}${item.name}就放这儿？`);
  }
  // 给新的一件找地方：先是 lv 这层，没空处就挪挪这层别的；实在不行才去别的楼层，镜头跟过去。返回 [家具, 挪过别的没有]
  function findRoom(key, lv, near = null) {
    const on = (l) => (tower() ? allowed(key, l) : !l), put = (l) => on(l) && home.autoPlace(key, l === lv ? near : null, l), push = (l) => on(l) && ((tower() && home.squeeze(key, l, 500)) || squeeze(home, key, l)), rest = LV.map((_, l) => l).filter((l) => l !== lv && l < home.lvs);
    for (const [L, way, moved] of [[[lv], put, false], [[lv], push, true], [rest, put, false], [rest, push, true]]) for (const l of L) { const f = way(l); if (f) { if (l !== lv) home.setFloor(l); return [f, moved]; } }
    return [null, false];
  }
  // 为什么没放在 lv 这层
  const elsewhere = (key, lv, to, what = '') => (allowed(key, lv) ? `${FLOORS.tight.replace('{x}', LV[lv].name)}，${what}先` : `${banned(key)}，${what}`) + `放到${LV[to].name}了，`;
  // 还不能摆的，说清楚差什么
  const notYet = (g) => (g.full ? `${g.name}：${g.why}。` : `${g.name}还没解锁。${g.why}，就能${g.kind === 'furniture' ? '摆' : g.kind === 'treat' ? '撒' : '铺'}了。`);
  function pay(lead = '') {
    if (!pending) return; const { f, g, old } = pending, r = sim.buy(g.key, home.key);
    if (!r.ok) { drop(); drawShelf(); return tellYard(r.why + '。'); }
    pending = null; if (r.cost) sound.play('coin'); commit(); home.select(f); undo = old ? { old, f, g } : null; drawShelf(); tellYard(`${lead}${g.name}放好了，拖着换地方`);
  }
  function pick(g) {
    if (arranging) return;
    drop(); undo = null; home.select(null);
    if (shelf === 'bedding') home.setBedding(g.key); // 先铺给你看看
    if (g.kind === 'furniture' && !g.full && !g.locked && (g.stock || !g.cost)) { picked = null; return buy(g); }
    if (g.kind === 'bedding' && g.owned) { picked = null; if (!g.use) return buy(g); drawShelf(); return tellYard(`${g.name}，正铺着。`); }
    const poor = max(0, g.cost - save.seeds), no = g.full || g.locked;
    picked = no || poor ? null : g.key;
    drawShelf();
    tellYard(no ? notYet(g) : poor ? `${g.name}要 ${g.cost} 颗瓜子，还差 ${poor} 颗。摸摸它们就有了。` : g.kind === 'treat' ? `${g.name}，${g.cost} 颗瓜子一包，${g.pack} 份。` : `${g.name}，${g.cost} 颗瓜子。${g.kind === 'bedding' ? '买一次，哪个家都能铺。' : ''}`);
    if (picked) { $('#buy').textContent = `用 ${g.cost} 颗瓜子换`; $('#buy').onclick = () => buy(g); }
  }
  function buy(g) {
    const r = sim.buy(g.key, home.key);
    picked = null;
    if (!r.ok) { drawShelf(); return tellYard(r.why + '。'); }
    if (r.cost) sound.play('coin');
    let line = '';
    if (g.kind === 'furniture') {
      // 找地方在手机上要算一会儿，先说一声再算
      drawShelf(); return busily(`在给${g.name}找地方…`, () => {
        const old = home.items.map((f) => [f, f.x, f.z, f.r]), at = home.view.lv ?? 0;
        const [f, moved] = findRoom(g.key, at);
        if (f) { commit(); home.select(f); sound.play('place'); undo = moved ? { old, f, g } : null; line = (f.lv || 0) !== at ? `${elsewhere(g.key, at, f.lv || 0, g.name)}拖着换地方` : moved ? `挪了挪别的，${g.name}摆下了` : `${g.name}放好了，拖着换地方`; }
        else { sim.store(g.key, home.key); line = `挪来挪去也摆不下${g.name}，先收在柜子里。收起一件别的再拿出来。`; }
        drawShelf(); tellYard(line); drawFloors();
      });
    } else if (g.kind === 'bedding') { home.setBedding(g.key); sound.play('dig', null, 0.7); line = `铺上了${g.name}。`; }
    else line = `${g.name}放进零食罐了，回去点“零食”就能撒。`;
    drawShelf(); tellYard(line);
  }
  function busily(say, work) {
    arranging = 1; tellYard(say); $('#yard').classList.add('busy');
    const h = home; setTimeout(() => { arranging = 0; $('#yard').classList.remove('busy'); if (editing && home === h) work(); }, 60);
  }
  function putBack() {
    if (!undo) return; const { old, f, g } = undo; undo = null;
    home.select(null); if (home.items.includes(f)) { home.remove(f); sim.store(g.key, home.key); }
    putAll(old); commit(); sound.play('place', null, 0.5); drawShelf(); tellYard(`都挪回去了，${g.name}收在柜子里。`);
  }
  function stow() {
    const f = home.selected; if (!f || must(f) || pending) return;
    undo = null; home.select(null); home.remove(f); sim.store(f.key, home.key); commit(); sound.play('place', null, 0.4);
    drawShelf(); tellYard(`${f.def.name}收进柜子了，随时能拿出来，不用再花瓜子。`);
  }
  function turn() {
    const f = home.selected; if (!f) return; undo = null;
    const old = { x: f.x, z: f.z, r: f.r }; let why = null;
    // 转过去放不下，就在附近找个转得开的位置
    for (let k = 1; k < 4; k++) for (const [dx, dz] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      Object.assign(f, old); f.r = (old.r + k) % 4; home.dragTo(f, old.x + dx, old.z + dz);
      if (!home.trouble) { home.settle(f, old); commit(); sound.play('place', null, 0.5); return tellYard(); }
      why ||= home.trouble;
    }
    Object.assign(f, old); home.sync(f); home.mark(); home.refresh();
    tellYard(`这儿转不开，${why}。先挪到空一点的地方。`);
  }
  function tidy() {
    if (arranging) return;
    drop(); undo = null; home.select(null); picked = null; if (away !== null) return tellYard();
    busily('在挪了…', () => {
      const r = arrange(home, { lv: tower() ? home.view.lv || 0 : 0 });
      if (!r) return tellYard(home.shut ? FLOORS.stuck : '这么多件摆不开，先收起一两件再试。');
      for (const k of r.out) sim.store(k, home.key);
      commit(); sound.play('place'); drawShelf();
      const out = r.out.map((k) => sim.shop(home.key).find((g) => g.key === k)?.name).join('、'), put = out ? `${out}放不下，收进了柜子。` : '';
      if (home.shut) { const up = reopen(); drawShelf(); return tellYard((up ? `摆好了，${FLOORS.opened}` : FLOORS.stuck) + put); }
      tellYard(put ? `摆好了。${put}` : '摆好了，每个门口都走得到。再点一次换一种摆法。');
    });
  }

  // —— 手指和鼠标 ——
  const fingers = new Map();
  let grab = null, pinch = null;
  const petAt = (x, y, slack) => { const p = home.petAt(x, y, slack); if (!p) return null; const f = p.inside && p.slot?.f; return f?.group.userData.lid && !f.lidUp ? null : p; };
  // 竖屏横着只看得见一窗：左右划就是左右挪
  const orbit = (dx, dy) => {
    const v = home.view; if (!tower()) return spin(v, dx, dy);
    if (upright() && !editing && !v.follow && v.mode !== 'house') { const e = 4.9 / max(1, v.zoom); v.x = clamp(v.x - (dx * 9.8) / innerWidth / v.zoom, -7.7 + e, 9.1 - e); } else v.az -= dx * 0.0062;
    v.el += dy * 0.005;
  };
  const spin = (v, dx, dy) => { v.az -= dx * 0.0062; v.el = clamp(v.el + dy * 0.005, 0.34, 1.28); };
  const pan = (...a) => home.pan(...a);
  // x、y：手指或鼠标在哪儿，几层的时候往那儿凑
  function zoom(k, x, y) {
    const v = home.view; if (!tower() || editing) { v.zoom = clamp(v.zoom * k, 0.85, 3.4); return; }
    if (k > 1 && !v.follow && x !== undefined) { if (!zoomed || clock > zoomed.till) { let p = null; for (let d = 0; d < 200 && !p; d += 40) p = inside(home.onGround(x, y + d)); /* 指着墙就找墙脚下 */ zoomed = p && v.zoom < 1.7 ? { x: p.x, z: p.z, y: LV[p.lv || 0].y } : {}; } zoomed.till = clock + 0.4; if (zoomed.x !== undefined && v.mode !== 'floor') { v.x = zoomed.x; v.z = zoomed.z; v.y = zoomed.y; } }
    v.zoom = clamp(v.zoom * k, 0.85, 4.2); if (v.follow) return;
    if (k < 1 && v.zoom < 0.9 && v.mode !== 'house') { home.whole(); drawFloors(); } // 一直往外捏，就看整栋
    else if (k > 1 && upright() && v.mode === 'house' && v.zoom > 1.7) { const { x, y: h } = v; home.lookAround(); Object.assign(v, { x, y: h }); drawFloors(); }
  }
  function down(e) {
    if (e.button > 2) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    tipOff();
    if (fingers.size === 2) { // 第二根手指落下：改成缩放和平移
      endGrab(true); pinch = both(); return;
    }
    if (fingers.size > 2 || arranging || skipBuild()) return;
    const x = e.clientX, y = e.clientY; grab = { id: e.pointerId, x, y, x0: x, y0: y, at: performance.now(), moved: false, kind: 'orbit', pan: e.button > 0 || e.shiftKey, again: again(x, y) };
    if (grab.pan) return;
    if (editing) {
      const touch = e.pointerType === 'touch', f = home.itemAt(x, y) || (touch && smallAt(x, y));
      if (f && (touch || inside(home.onGround(x, y)))) { if (home.selected !== f) select(f); const g = home.onGround(x, y); was = { x: f.x, z: f.z, r: f.r, lv: f.lv }; Object.assign(grab, { kind: 'item', f, dx: f.x - g.x, dz: f.z - g.z, small: touch && span(f) < 70 }); }
      return;
    }
    if (tool === 'toy') { grab.kind = 'toy'; return tease(x, y); }
    const p = petAt(x, y); if (p && !['treat', 'paper'].includes(tool)) { grab.kind = 'stroke'; grab.pet = p; }
  }
  // 紧接着又点了一下同一处：镜头这时已经凑近了，按屏幕上的位置认
  const again = (x, y) => { const t = lastTap; lastTap = null; return t && performance.now() - t.at < 420 && hypot(x - t.x, y - t.y) < 34 ? t.i : null; };
  // 家具在屏幕上有多大；手指比小碗粗，碰到旁边也算
  function span(f) { const a = home.footprint(f), p = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => { const v = f.group.position.clone(); v.x += i * a.w; v.z += j * a.d; return home.screen(v); }); return max(...p.map((q) => q[0])) - min(...p.map((q) => q[0])); }
  function smallAt(x, y) { let best = null, bd = 30; for (const f of home.within2()) { const [a, b] = home.screen(f.group.position), d = hypot(a - x, b - y); if (d < bd) { bd = d; best = f; } } return best; }
  const both = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: max(20, hypot(a.x - b.x, a.y - b.y)) }; };
  function move(e) {
    const q = fingers.get(e.pointerId);
    if (!q) return e.pointerType === 'mouse' && hovering(e);
    q.x = e.clientX; q.y = e.clientY;
    if (pinch && fingers.size === 2) { const n = both(); pan(pinch.x, pinch.y, n.x, n.y); zoom(n.d / pinch.d, n.x, n.y); pinch = n; return; }
    const g = grab; if (!g || g.id !== e.pointerId) return;
    const dx = q.x - g.x, dy = q.y - g.y;
    if (!g.moved && hypot(q.x - g.x0, q.y - g.y0) < (e.pointerType === 'mouse' ? 5 : 9)) return;
    g.moved = true; const x0 = g.x, y0 = g.y; g.x = q.x; g.y = q.y;
    if (g.kind === 'item' && overTab(g, q.x, q.y)) return;
    if (g.kind === 'item') { if (g.small) g.up = min(40, (g.up || 0) + hypot(dx, dy) * 0.6); /* 小件浮到手指上面，看得见脚下 */ const p = home.onGround(q.x, q.y - (g.up || 0)); if (p) { g.f.lift = 0.22; home.dragTo(g.f, p.x + g.dx, p.z + g.dz); canvas.style.cursor = 'grabbing'; $('#buy').hidden = true; tellYard(home.trouble ? `${g.f.def.name}放这儿不行，${home.trouble}。` : ''); if (g.fresh) $('#buy').hidden = $('#turn').hidden = true; } }
    else if (g.kind === 'toy') tease(q.x, q.y);
    else if (g.kind === 'stroke') rub(g, q, hypot(dx, dy), dx);
    else if (g.pan) pan(x0, y0, q.x, q.y);
    else { orbit(dx, dy); canvas.style.cursor = 'grabbing'; }
  }
  function rub(g, q, length, dx) {
    const p = g.pet; if (petAt(q.x, q.y, 1.55) !== p && petAt(q.x, q.y, 1.12) !== p) return;
    // 手在它左边还是右边，它就往那边靠
    const a = home.view.az, side = clamp((dx * cos(a - p.h)) / 12, -1, 1);
    if (!home.stroke(p, side)) { if (!g.told) { g.told = true; ui.note(`${PETS[p.index].name}正忙着，等它停下来再摸。`, 1800, 1); } return; }
    g.stroked = true; canvas.style.cursor = 'grabbing';
    sound.rustle(clamp(length / 22, 0.15, 1));
  }
  function endGrab(cancel) {
    const g = grab; grab = null; canvas.style.cursor = ''; if (!g) return; if (g.tab !== undefined) all('#floors .over').forEach((q) => q.classList.remove('over'));
    if (g.fresh) return landed(g, cancel);
    if (g.kind === 'item' && g.moved) { undo = null; if (g.f.lv !== was.lv && home.trouble) return resettle(g.f); const why = home.settle(g.f, was); if (why) tellYard(`${g.f.def.name}放那儿不行，${why}，先放回原处了。`); else { commit(); sound.play('place', null, 0.6); if (pending) tellYard(`${pending.g.name}，就放这儿？`); else tellYard(); } return; }
    if (cancel || g.moved) return;
    tap(g);
  }
  // 拖到别的楼层、松手的地方却放不下：就近找个空处，再不行回原来那层
  function resettle(f) {
    const to = f.lv || 0, old = was; f.lift = 0; f.lv = old.lv;
    carry(f, to, (why, moved) => {
      if (why) { Object.assign(f, old); home.sync(f); home.refresh(); home.setFloor(old.lv || 0); home.select(f); tellYard(`${f.def.name}搬不过去，${why}，放回原处了。`); }
      else { home.select(f); commit(); sound.play('place', null, 0.6); tellYard(moved ? `挪了挪别的，${f.def.name}摆下了` : `那儿有点挤，${f.def.name}往旁边放了放`); }
      drawFloors();
    });
  }
  function tap(g) {
    const { x, y } = g; if (g.pan) return;
    if (g.again !== null && !editing && !tool) return ui.toClose(g.again);
    if (editing) { if (g.kind !== 'item') { if (home.selected || picked || pending) select(null); } return; }
    if (tool) return tool === 'toy' ? null : useTool(x, y);
    if (home.parcelAt(x, y)) return ui.meetNext();
    if (g.pet) { lastTap = { x, y, i: g.pet.index, at: performance.now() }; return card === g.pet ? closeCard() : openCard(g.pet); }
    const f = home.itemAt(x, y);
    if (f?.key === 'bowl') return tend('food');
    if (f?.key === 'bottle') return tend('water');
    if (f?.group.userData.lid) { f.lidUp = !f.lidUp; sound.play('place', null, 0.35); return; }
    if (!card && upright() && far()) { const p = inside(home.onGround(x, y)); if (p && glance(p)) return; }
    closeCard();
  }
  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (grab?.id === e.pointerId) endGrab(e.type !== 'pointerup');
  }
  function cancel() { fingers.clear(); pinch = null; endGrab(true); keyStroke = false; tipOff(); }
  // 竖屏时卡片会正好升到手指底下，第二下就点在卡片上了
  $('#card').addEventListener('pointerdown', (e) => { const i = again(e.clientX, e.clientY); if (i !== null) { e.preventDefault(); e.stopPropagation(); ui.toClose(i); } }, true);
  function hovering(e) {
    const x = e.clientX, y = e.clientY;
    if (e.target !== canvas) return tipOff();
    if (tool === 'toy') tease(x, y);
    hover = { x, y, at: clock };
  }
  function tipOff() { hover = null; $('#tip').classList.remove('shown'); }
  function drawHover() {
    if (!hover || grab || hover.done === hover.at) return; hover.done = hover.at;
    const { x, y } = hover, p = editing || tool ? null : petAt(x, y), f = p ? null : home.itemAt(x, y), tip = $('#tip');
    const text = editing ? '' : p ? PETS[p.index].name : tool ? '' : f && TIPS[f.key] ? `${f.def.name}，${f.lidUp ? '点一下盖上屋顶' : TIPS[f.key]}` : '';
    canvas.style.cursor = editing ? (f ? 'grab' : '') : p ? 'grab' : text ? 'pointer' : tool ? 'crosshair' : '';
    tip.textContent = text; tip.classList.toggle('shown', !!text);
    if (text) tip.style.transform = `translate(${clamp(x + 16, 8, innerWidth - tip.offsetWidth - 8)}px,${clamp(y + 18, 8, innerHeight - tip.offsetHeight - 8)}px)`;
  }
  function wheel(e) { zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -240, 240) * 0.0014), e.clientX, e.clientY); }
  function key(e) {
    const v = home.view, k = e.key;
    if (e.type === 'keyup') { if (k === ' ') keyStroke = false; return false; }
    if (k === 'Escape') { if (editing) home.selected || picked || pending ? select(null) : edit(false); else if (card) closeCard(); else if (fresh?.shown) closeFresh(); else if (tool) setTool(''); else return false; return true; }
    if (e.target !== canvas) return false;
    const f = editing && home.selected;
    if (f && k.startsWith('Arrow')) { // 选中的家具用方向键挪
      const old = { x: f.x, z: f.z, r: f.r }, a = Math.round(v.az / (Math.PI / 2)) * (Math.PI / 2), [r, u] = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[k];
      home.dragTo(f, f.x + r * cos(a) + u * sin(a), f.z - r * sin(a) + u * cos(a)); const why = home.settle(f, old);
      undo = null; if (why) tellYard(`挪不过去，${why}。`); else { commit(); tellYard(); } return true;
    }
    if (f && (k === 'r' || k === 'R')) { turn(); return true; }
    if (k === 'ArrowLeft') orbit(16, 0); else if (k === 'ArrowRight') orbit(-16, 0); else if (k === 'ArrowUp') orbit(0, 14); else if (k === 'ArrowDown') orbit(0, -14);
    else if (k === '+' || k === '=') zoom(1.12); else if (k === '-') zoom(1 / 1.12); else if (k === '0' && tower()) editing ? home.setFloor(v.lv || 0) : (closeCard(), home.lookAround()); else if (!$('#floors').hidden && ['1', '2', '3'].includes(k)) { if (!all(`[data-lv="${k - 1}"]`)[0].hidden) toFloor(k - 1); } else if (k === '0') Object.assign(v, { az: 0.42, el: 0.72, zoom: 1, x: 0, z: 0, follow: null });
    else if (!editing && (k === '[' || k === ']')) { const n = home.pets.length, i = card ? home.pets.indexOf(card) : k === ']' ? -1 : 0; openCard(home.pets[(i + (k === ']' ? 1 : -1) + n) % n]); }
    else if (k === ' ' && card) keyStroke = true; else if (k === 'Enter' && card) ui.toClose(card.index);
    else return false;
    return true;
  }

  // 界面占掉了哪几边，围栏就躲开哪几边
  function measure() {
    if (!live || !home) return;
    const w = innerWidth, h = innerHeight, tall = w / h < 0.85, rect = (q) => $(q).getBoundingClientRect(), small = h < 550;
    let t = h * (small ? 0.05 : 0.04), b = h * (small ? 0.1 : 0.09), l = w * 0.04, r = l;
    if (tall) { t = rect('header').bottom + 8; b = h - rect('#homeBar').top + 4; l = r = home.data.solo ? 6 : -w * 0.09; } // 竖屏窄，围栏两头让它出去一点，鼠鼠才看得清
    if (tower()) { if (tall) { l = r = 0; b = h - rect('#floors').top - raised + 2; } else if (small) r = 62; }
    if (editing) { t = tall ? rect('header').bottom : small ? 56 : 40; if (small && !tall) { t = 60; b = 8; l = 8; r = w - rect('.shelf').left + 6; } else { b = h - rect('.shelf').top + 74; if (tall) l = r = 8; } if (!$('#floors').hidden && small && !tall) r += 54; } // 不跟着提示文字的长短变，不然一松手整个窝会跳
    else if (card || fresh?.shown) { const c = rect(card ? '#card' : '#fresh'); if (tall) b = h - c.top + 6; else l = c.right; }
    home.pad = { t, r, b, l };
  }

  // —— 每一帧 ——
  function frame(dt) {
    clock += dt; home.night = ui.isNight();
    if (keyStroke && card) { if (home.stroke(card, 0)) sound.rustle(0.4); }
    if (clock > padAt && grab?.kind !== 'item') { padAt = clock + 0.25; measure(); }
    home.frame(dt); renderer.render(home.scene, home.camera); drawHover();
    if (card && clock > cardAt) { cardAt = clock + 0.4; drawCard(); }
    if (editing) hopTab(); else build(); if (clock > floorsAt) drawFloors();
    tag(); bring(); knockers(); catchUp();
    if (watch && !editing) { // 刚摸过放回来的那只，先说它
      if (clock > watch.until) { watch = null; captionAt = clock + 5; } else if (clock > watch.at) { watch.at = clock + 0.4; captionAt = clock + 5; caption(says(watch.p)); }
    }
    if (clock > captionAt && !editing && (!fresh || fresh.shown)) { // 这会儿谁在干什么
      captionAt = clock + 7;
      const L = home.pets.filter((p) => p.index !== captionPet || home.pets.length === 1), busy = L.filter((p) => !/发呆|四处|意犹未尽|愣/.test(doing(p))), p = (busy.length ? busy : L)[(Math.random() * (busy.length || L.length)) | 0];
      captionPet = p.index; caption(says(p));
    }
    const g = !ui.gated && !editing && !card && !fresh && !tool && sim.guide(), spot = $('#spot'), b = g?.id === 'refill' && !home.view.lv && home.items.find((f) => f.key === 'bowl');
    if (spot.hidden === !!b) spot.hidden = !b;
    if (b) { const [x, y] = home.screen(b.group.position); spot.style.transform = `translate(${x}px,${y}px)`; }
  }

  // 小卡片说的是哪一只：名字挂在它头顶，在屋里就挂在屋顶上。竖屏地方窄，新来的名字卡片上有，就不挂了
  function tag() {
    const el = $('#tag'), p = card || (fresh?.shown && innerWidth / innerHeight >= 0.85 && fresh.p); if (el.hidden === !!p) el.hidden = !p; if (!p) return;
    ui.text('#tag', PETS[p.index].name);
    const f = p.inside && p.slot?.f, v = (f ? f.group.position : p.shown[3]).clone(); v.y = f ? { hammock: 1.7, bed: 0.9, stone: 0.7, sand: 0.9 }[f.key] ?? 2.1 : v.y + 0.75 * p.k; if (f) v.y = v.y * home.unit + f.group.position.y;
    const [x, y] = home.screen(v); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  }
  // 谁想送东西：等它闲下来，让它自己叼过来
  function bring() {
    if (clock < giftAt || editing || tool || grab || fresh || rising || ui.gated) return; giftAt = clock + 1.5;
    const i = sim.wanting().find((k) => PETS[k].home === home.key), p = i !== undefined && home.pets.find((q) => q.index === i);
    if (p && p.free && !p.guest && p.gift && p.doing !== 'gift') { giftAt = clock + 25; p.interrupt(p.gift(), 'gift'); }
  }

  all('[data-home]').forEach((b) => (b.onclick = () => ui.visitHome(b.dataset.home)));
  all('[data-tool]').forEach((b) => (b.onclick = () => (b.dataset.tool === 'call' ? shout() : setTool(b.dataset.tool))));
  all('[data-shelf]').forEach((b, i, L) => {
    b.onclick = () => { shelf = b.dataset.shelf; picked = null; home.setBedding(sim.bedding(home.key).key); $('#goods').scrollLeft = 0; drawShelf(); tellYard(); };
    b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = L[(i + d + L.length) % L.length]; n.focus(); n.click(); } };
  });
  all('[data-lv]').forEach((b) => (b.onclick = () => toFloor(b.dataset.lv === 'all' ? 'all' : +b.dataset.lv)));
  $('#arrange').onclick = () => edit(true); $('#done').onclick = () => edit(false);
  $('#turn').onclick = turn; $('#stow').onclick = stow; $('#tidy').onclick = tidy; $('#undo').onclick = putBack;
  $('#goods').addEventListener('scroll', fade, { passive: true });
  $('#goods').addEventListener('wheel', (e) => { const n = $('#goods'); if (n.scrollWidth > n.clientWidth + 2 && abs(e.deltaY) > abs(e.deltaX)) { n.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 30 : 1); e.preventDefault(); } }, { passive: false });

  return {
    open, openCard, closeCard, greet, count, tend, edit, setTool, frame, key, wheel, cancel,
    pointer: { down, move, up }, leave: tipOff,
    get home() { return home; }, get editing() { return editing; }, get tool() { return tool; }, get card() { return card; }, get fresh() { return !!fresh; },
    get busy() { return !!(editing || card || fresh || tool || grab || keyStroke || arranging || rising || home?.joining); }, // 手上正忙着
    entered() { growAt = clock + 2.5; drawFloors(); },
    // 快要加楼层了，趁空先备好。返回 true：刚备了，别的下回再说
    prepare(due) { const F = sim.floors(); if (home?.key !== 'rats' || (due && !F.due)) return false; return home.prime(due ? F.open : sim.residents('rats').length > 4 ? min(LV.length, home.lvs + 1) : 1); },
    say(t) { if (live) { caption(t); captionAt = clock + 12; } else greeting = t; },
    // 摸完放回来：窝里给它安排一段，字幕照它真在做的写
    welcome(i, sec) {
      const p = home.pets.find((q) => q.index === i); if (!p) return;
      home.afterPetting(i, sec, () => { if (live) { caption(`${PETS[i].name}回窝了，先抖了抖毛。`); captionAt = clock + 5; watch = { p, at: clock + 2.2, until: clock + 16 }; } });
      watch = { p, at: clock + 1.6, until: clock + 14 }; giftAt = clock + 9;
    },
    start() { live = true; home.start(); title(); padAt = 0; owedAt = clock + 2; growAt = clock + 4; drawFloors(); }, stop() { cancel(); closeCard(); setTool(''); home.stop(); live = false; if (fresh?.shown) closeFresh(); },
    // 抱起来：镜头先凑过去
    lean(i) { const p = home.pets.find((q) => q.index === i); if (p) { keep(); home.view.follow = p; home.view.zoom = far() ? 3.6 : 2.6; } },
    unlean() { home.view.follow = null; lastTap = null; if (kept) { Object.assign(home.view, kept); kept = null; } },
    each(fn) { homes.forEach(fn); },
  };
}
