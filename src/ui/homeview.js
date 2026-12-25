// 小窝画面：手指和鼠标怎么变成“摸、撒、逗、摆”，还有鼠鼠的小卡片、布置模式
import { Home } from '../home/home.js';
import { DEFAULTS } from '../home/furniture.js';
import { HOMES, PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { GIFTS } from '../sim/goods.js';
import { restyle } from '../home/dress.js';
import { pack as settle } from '../home/ray.js';
import { FLOORS, PARCEL } from '../sim/copy.js';
import { LV, SAY, allowed, foldAt, foldText, ways } from '../home/here.js'; // 住哪种房子就是哪种的
import { createMoving } from './moving.js';
import { createDressing } from './dressing.js';
import { NAMES } from '../home/desk.js';
import { shapeId, shapeOf } from '../home/shape.js';
import { arrange, clearDoor, fitIn, squeeze } from './arrange.js';
import { dots, face } from './markup.js';
import { createLift } from './lift.js';
import { ARROW, heldKeys, typing } from './keys.js';
import { createWants } from './wants.js';
import { KEYS, LOW, NAME, lift as raise, pack, rested, words } from '../sim/feel.js';
import { createDrive } from './drive.js';
import { createRow } from './row.js';
import { createVisit } from './visit.js';

const { abs, hypot, max, min, sin, cos } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const STATS = { food: 'kernel', water: 'drop', energy: 'moon', joy: 'glad' };
const TIPS = { bowl: '点一下添粮', bottle: '点一下换水', house: '点一下掀开屋顶', mushroom: '点一下掀开屋顶', teapot: '点一下揭开壶盖', parcel: '点一下打开' };

export function createHomeView({ renderer, canvas, lite, sim, sound, ui }) {
  const { $, all } = ui, save = sim.state, homes = new Map();
  let home = null, live = false, card = null, tool = '', snack = 'seed', editing = false, filled = 0, picked = null, was = null, kept = null;
  let deal = null; // 布置时大按钮上要付的：{ label, off, go }。没有正看着的东西就不算数
  let hover = null, keyStroke = false, cardAt = 0, captionAt = 14, captionPet = -1, clock = 0, greeting = '', arranging = 0, padAt = 0;
  let pending = null, watch = null, lastTap = null, giftAt = 0, fresh = null, boxAt = 0, owed = sim.unmet(), owedAt = 2;
  const lifter = createLift({ ui, canvas, sim, sound, toFloor: (l) => toFloor(l) }), walk = heldKeys(), wheel4 = createDrive({ ui, done: () => tool === 'car' && setTool(''), door: () => sim.homes().includes('syrian') });
  let away = null, before = null, rising = null, called = null, growAt = 3, floorsAt = 0, zoomed = null, tried = null, metAt = 0; // away：布置时点开的、收起来的那层；rising：正在搭楼；tried：上回给楼梯口找地方的结果，家具动过才会换；called：搭之前在等它回窝的那只

  save.feel = rested(save.feel, Date.now()); // 你不在的这阵子，四根小条降了一点点
  const wants = createWants({ ui, sim, canvas, act(kind, p) { if (kind === 'play') setTool('toy'); else if (kind === 'heart') ui.toClose(p.index); else tend(kind); } });
  // 存之前抄一份：每只这会儿的四根小条。抱在跟前喂的、哄高兴的，也在这儿算到它头上。去看别的房子时，自己家的停在一边，抄那边的
  function remember() {
    const { v } = save.feel, held = ui.view === 'close', got = new Set(), full = (i, n) => { const b = held ? sim.belly(i) : 0; return b > 0 ? max(n, min(1, 0.4 + b * 0.75)) : n; };
    for (const [k, h] of homes) for (const p of (k === 'rats' && mover.own ? mover.own : h).pets) { const n = p.need, i = p.index; n.joy = raise(n.joy, sim.glad(i)); n.food = full(i, n.food); v[i] = pack(n); got.add(i); }
    for (const k in v) if (!got.has(+k)) { v[k][3] = raise(v[k][3], sim.glad(+k)); v[k][0] = full(+k, v[k][0]); }
    save.feel.at = Date.now();
  }

  // —— 哪个家 ——
  function make(key, over) {
    let h = null; // away：邻居在边上看得见，自己过自己的，不出声，也不算陪着它
    const ctx = { getHouse: () => sim.house(),
      renderer, lite: lite || ui.slow, night: ui.isNight(), still: ui.calm, getFloors: () => sim.floors().shown, reopened: (r) => { if (r.moved.length) homes.get(key).save(); drawFloors(); }, residents: (k) => sim.residents(k), getFeel: (i) => save.feel.v[i],
      getCare: (k) => sim.care(k), getLayout: (k) => sim.layout(k), getLook: (k) => sim.look(k), getSky: () => ({ back: sim.scene().back, at: new Date() }), getBond: (i) => sim.bond(i).level, getMarks: (k) => sim.marks(k), getKeeps: () => ({ seeds: save.seeds, gifts: save.gifts, next: sim.next(), tasks: sim.today() }),
      getPantry: (k) => ({ snacks: sim.snacks(k), stock: save.stock, bedding: sim.bedding(k).key, open: tool === 'treat' ? snack : '', grain: save.jar, keep: (v) => { save.jar = v; ui.persist(); }, say: (t) => ui.note(t, 2400, 1) }),
      snap: (shot) => ui.photos?.take(shot), mayShoot: () => live && !ui.gated && !!ui.photos?.room(),
      getDesk: () => ({ gifts: !!ui.bar?.has.gifts, unread: !!ui.unseen?.().diary }),
      sound: (kind, i, gain) => live && !h?.away && sound.play(kind, i, gain), stopSound: (kind) => sound.stop(kind),
      getHoard: (k) => sim.hoard(k), keepHoard: () => sim.keepHoard(), haul: (k, n) => sim.haul(k, n),
      save: () => { const h = homes.get(key); if (h) sim.setLayout(key, placed(h)); },
      event: (kind, data) => { if (kind === 'floors') return; if (kind === 'beg') { ui.begged = performance.now(); return; } if (live && !ui.gated && !h?.away) sim.event(kind, data); }, // 还没进门，窝里的事先不算
      giftFor: (i) => { // 今天轮不到它送，就空着手来看看你
        if (!sim.giftDue(i)) return null;
        const mine = GIFTS.filter((g) => g.from.includes(i)), fresh = mine.filter((g) => !save.gifts[g.key]), from = fresh.length ? fresh : mine;
        return from.length ? from[(Math.random() * from.length) | 0].key : null;
      }, ...over,
    };
    h = new Home(key, ctx);
    h.setBedding(sim.bedding(key).key);
    if (key === 'rats' && !over) mover.tidy(h); return h;
  }
  // 换房子（moving.js）：正忙着就说一声；真要搬，先把布置收好、手上的事放下。peeking 是只看一眼：布置还开着，窝是别人的，什么都动不了
  const mover = createMoving({ ui, sim, canvas, renderer, homes, make, spare() { remember(); if (lite) for (const [k, h] of [...homes]) if (k !== 'rats') { h.dispose(); homes.delete(k); } }, // 手机上同时只留两个
    leave() { cancel(); if (editing) edit(false); closeCard(); setTool(''); },
    busy: () => (ui.scenes.playing || ui.moving || fresh || ui.root.querySelector('dialog[open]') ? '等手上这件事忙完，我们再换吧。' : rising || home?.joining || home?.folding || arranging ? '等它们忙完这一阵，我们再换吧。' : ''),
    use(h) { if (home && home.key !== 'rats') return; cancel(); home = h; hue(0); kept = zoomed = tried = null; padAt = 0; if (mover.peeking) h.whole(); if (editing) ui.text('#yard span', yard()); rising = null; watch = null; growAt = clock + 4; owedAt = clock + 2; h.lite = lite || ui.slow; if (live) { h.start(); title(); } drawFloors(); } });
  const row = createRow({ renderer, homes, houseType: () => sim.house(), make, pieces }), visit = createVisit({ row, homes, warm(key) { if (row.warming) row.go(); else if (homes.has(key)) row.prime(homes.get(key)); else row.start(key); } });
  function pieces(key) { const h = HOMES.find((q) => q.key === key), unit = h.solo ? (PETS[h.pets[0]].scale < 0.9 ? 0.74 : 0.9) : 1; return (sim.layout(key) || (h.solo ? DEFAULTS.hamster : [])).map((p) => [p.key, unit, p.s]); } // 这家要用的家具，和 Home 里算的一样
  const yard = () => (mover.peeking ? '先看看' : `布置${home.data.name}`);
  // 还没付瓜子的那件只是先比一比，不算进布置
  const placed = (h) => h.layout().filter((_, k) => !pending || h.items[k] !== pending.f); // 楼梯口堵着时，后面还跟着楼上收着的几件，别滤掉
  function open(key, gliding) {
    filled = 0; mover.end(); row.finish();
    if (home?.key === key) return home;
    if (editing) edit(false); if (grab?.kind === 'lift') endGrab(true);
    closeCard(); closeFresh(); setTool('');
    const on = live;
    if (on) home?.stop();
    if (!homes.has(key)) {
      const room = 4; // 四个窝都留着：木纹、背后的屋子是共用的，仓鼠家一家只多十来兆
      if (homes.size >= room) { remember(); const old = [...homes.keys()].find((k) => k !== 'rats'); // 大鼠家最费工夫，一直留着
        homes.get(old).dispose(); homes.delete(old); }
      homes.set(key, make(key));
    }
    const h = homes.get(key); h.lite = lite || ui.slow; homes.delete(key); homes.set(key, h); // 最近用的排后面
    home = h; h.away = false; if (ui.scenes.playing) home.night = ui.isNight(); else hue(0); watch = null; // 走一圈的时候傍晚的光还留着
    if (save.home !== key) { save.home = key; ui.persist(); }
    if (key !== 'rats' && !gliding) homes.get('rats')?.parcel(false); // 滑过去的时候还看得见，到了再收
    if (on) { home.start(); title(); }
    return home;
  }
  // 白天黑夜：secs 秒里慢慢变过去
  function hue(secs) { for (const h of homes.values()) if (h !== home && h.night !== ui.isNight()) h.setNight(ui.isNight(), ui.calm ? min(secs, 0.3) : secs); if (home?.setNight) home.setNight(ui.isNight(), ui.calm ? min(secs, 0.3) : secs); else if (home) home.night = ui.isNight(); }
  function title() {
    canvas.setAttribute('aria-label', `${home.data.name}。方向键转动，W A S D 挪动，加减号缩放，方括号键挑一只鼠鼠，空格摸摸它`);
    caption(greeting); captionAt = clock + (greeting ? 12 : 0.6); greeting = ''; ui.bar?.draw();
  }
  const caption = (t) => ui.text('#secret', t || '');
  // 它在干什么。“去吃饭”连着名字念像在使唤它；一只住的，也没有谁要它让
  const doing = (p) => (home.data.solo && p.status === '往旁边让让' ? '在四处走走' : p.status);
  const says = (p) => { const t = doing(p); return `${PETS[p.index].name}${t.startsWith('去') ? '正要' : '，'}${t}`; };

  // —— 小卡片 ——
  const keep = () => { const { zoom, x, z, y } = home.view; kept ||= { zoom, x, z, y }; }, far = () => tower() && home.view.mode === 'house'; // 整栋看着的时候离得远，要多凑近一点
  const closer = (z) => { keep(); home.view.zoom = z; };
  const unfollow = () => { home.view.follow = null; if (kept) { Object.assign(home.view, kept); kept = null; } };
  function openCard(p) {
    if (!p) return closeCard(); if (fresh?.shown) closeFresh(); ui.dock.close();
    if (home.view.zoom < 1.3 || (far() && home.view.zoom < 2)) closer(far() ? 2.2 : home.data.solo ? 1.25 : 1.5);
    card = p; home.view.follow = p; drawCard(true); ui.bar.draw(); ui.guide();
  }
  function drawCard(fresh) {
    if (!card) return;
    const i = card.index, p = PETS[i], b = sim.bond(i), el = $('#card'); // 脾气、喜好在图鉴它那一页；叫它、抱它在下一行
    const html = `${face(i)}<div class="who"><h2>${p.name}<small>${p.type}</small></h2><p class="now" aria-live="polite"></p><p class="bond"><b>${b.title}</b>${dots(b)}</p></div><div class="stats">${KEYS.map((k) => `<span class="stat" data-k="${k}" role="img" title="${NAME[k]}">${ICONS[STATS[k]]}<span>${NAME[k]}</span><b class="track"><i></i></b></span>`).join('')}</div><button class="shut" aria-label="关闭">${ICONS.close}</button>`;
    if (fresh || el.dataset.html !== html) {
      const at = el.contains(document.activeElement); el.innerHTML = html; if (fresh) bars = {}; for (const k in bars) paint(el, k, bars[k].v); el.dataset.html = html; if (at) el.querySelector('.shut').focus();
      el.querySelector('.shut').onclick = () => { closeCard(); canvas.focus({ preventScroll: true }); };
    }
    el.hidden = false;
    const now = el.querySelector('.now'); if (now.textContent !== doing(card)) now.textContent = doing(card);
    for (const k of KEYS) { // 四根小条。刚涨的那根亮一下
      const v = card.need[k], q = (bars[k] ||= { v, up: -1 }), say = `${NAME[k]}，${words(k, v)}`; if (v - q.v > 0.012) q.up = clock + 0.8; q.v = v;
      const s = paint(el, k, v); s.classList.toggle('up', clock < q.up); s.classList.toggle('low', v < (k === 'joy' ? 0.45 : LOW)); if (s.getAttribute('aria-label') !== say) s.setAttribute('aria-label', say);
    }
  }
  let bars = {}; const paint = (el, k, v) => { const s = el.querySelector(`[data-k=${k}]`); s.querySelector('i').style.transform = `translateX(${(-100 * (1 - max(0.04, v))).toFixed(1)}%)`; return s; };
  function call() {
    const p = card; if (!p) return;
    sound.play('squeak', p.index, 0.25);
    if (p.link) ui.note(`${PETS[p.index].name}${p.link.L.to === home.plan.wing ? home.plan.floors[home.plan.wing].talk?.pass || '正在过门' : FLOORS.climbing}，到了再叫。`, 0, 1);
    else if (p.queue || p.busy || !home.callPet(p)) ui.note(deaf(p) ? DEAF.replace('{a}', PETS[p.index].name) : `${PETS[p.index].name}正忙着呢，我们等会儿再叫。`, 0, 1);
    else ui.note('', 0, DEAF.replace('{a}', PETS[p.index].name)); // 第二声应了，刚才那句收起来
  }
  // 有一只头一声不理，第二声才来：别说成正忙着
  const DEAF = '{a}动了动耳朵，没回头。再叫一声试试。', deaf = (p) => p.calledAt === home.time;
  function closeCard() {
    if (!card) return;
    card = null; keyStroke = false; $('#card').hidden = true;
    if (home) unfollow();
    ui.bar.draw(); ui.guide();
  }

  // —— 新来的 ——
  // 纸箱打开，等它自己走出来抖完毛，再说它是谁
  function greet(r) {
    if (!r) return; if (grab?.kind === 'lift') endGrab(true); closeCard(); closeFresh(); setTool(''); ui.note('', 0, PARCEL.notice);
    if (tower() && home.view.lv) home.lookAround(); // 纸箱都放在一楼
    const h = home, me = (fresh = { r, shown: false }); caption('小纸箱开了。'); ui.refresh();
    if (h.key !== 'rats') homes.get('rats')?.parcel(false);
    // 选了简短的：直接到它站好的那一刻。放不了片子的，纸箱照旧自己打开
    ui.scenes.roll('join', { i: r.i, cut: ui.scenes.brief() }).then((ok) => ok || h.join(r.i).then(() => null)).then((ok) => { if (fresh !== me) return; if (!live || home !== h || editing) closeFresh(); else introduce(me, ok && !ok.skipped && !ui.scenes.brief() ? 750 : 0); });
  }
  // 说说它是谁：镜头跟着它，别让它在卡片上头只剩一小点
  function introduce(me, soon = 0) {
    const { r } = me, el = $('#fresh'), p = home.pets.find((q) => q.index === r.i); fresh = me; closeCard(); me.shown = true; me.p = p; sim.introduced(r.i); sound.play('bell', null, 0.3);
    if (p) { closer(max(home.view.zoom, innerWidth / innerHeight < 0.85 ? (innerHeight < 700 ? 2.7 : 2) : far() ? 2.2 : 1.4)); Object.assign(home.view, { follow: p, x: p.shown[2].x, z: p.shown[2].z }); }
    el.innerHTML = `<div class="who">${face(r.i)}<div><h2>${r.name}<small>${r.kind}</small></h2><p class="now">刚到</p></div></div><p class="trait">${r.text}</p><p class="where">${r.note}</p><div class="acts"><button class="main" data-do="hold">${PARCEL.pet}</button><button data-do="later">${PARCEL.later}</button></div>`;
    el.querySelector('[data-do="hold"]').onclick = () => { closeFresh(); ui.toClose(r.i); }; el.querySelector('[data-do="later"]').onclick = () => { closeFresh(); canvas.focus({ preventScroll: true }); };
    el.hidden = false; captionAt = clock + 1; ui.guide(); const shown = () => { el.classList.remove('soon'); if (fresh === me) el.querySelector('.main').focus({ preventScroll: true }); }; el.classList.toggle('soon', !!soon); if (soon) setTimeout(shown, soon); else shown(); // soon：地方先占好，等镜头退到位了再露出来，不盖着它的脸
  }
  // 还没来得及介绍就去了别处：先说一句是谁到了，等回到这个家、手上空了再把卡片补上
  function closeFresh(quiet) {
    const f = fresh; if (!f) return; fresh = null; boxAt = clock + 8; $('#fresh').hidden = true; captionAt = clock + 1;
    if (f.shown) { unfollow(); metAt = clock; const F = sim.floors(); if (!quiet && home.key === 'rats' && F.due && !F.want) ui.notice.push({ kind: 'say', text: FLOORS.soon, when: () => sim.floors().due }); } else { owed.push(f.r); owedAt = clock + 1.5; if (!quiet) ui.note(`${f.r.name}到啦，是只${f.r.kind}。`, 0, 0, face(f.r.i)); }
    ui.refresh();
  }
  function catchUp() {
    if (!owed.length || clock < owedAt || ui.scenes.playing || fresh || rising || card || tool || editing || grab || keyStroke || ui.gated || ui.moving || ui.dock.tray || home.joining) return; owedAt = clock + 0.5;
    owed = owed.filter((r) => !sim.patted(r.i)); // 已经抱着摸过的，用不着再介绍
    const r = owed.find((q) => q.home === home.key); if (r) { owed = owed.filter((q) => q !== r); introduce({ r }); }
  }
  // 下一位够了：纸箱摆在大鼠家里等着。手上正摸着、拖着的时候先不摆
  function knockers() {
    if (clock < boxAt) return; boxAt = clock + 0.6;
    if (home.key === 'rats' && !fresh && !rising && !editing && !grab && !keyStroke && !ui.scenes.playing && !home.wanted && !home.joining && sim.next()?.ready) home.parcel(true);
  }

  // —— 楼层 ——
  const tower = () => home?.lvs > 1, upright = () => ui.size === 'tall';
  const arranges = () => editing && !mover.peeking; // 真在布置，不是只看一眼别的房子
  // 右边那排按钮：看哪层、每层有几只。布置的时候变成“布置哪层”，收起来的也列着，点开能搭回去
  function drawFloors() {
    floorsAt = clock + 0.4; const el = $('#floors'), F = home.key === 'rats' && sim.floors(), v = home.view, editing = arranges(), on = !!F && !ui.gated && (editing ? F.built > 1 && !home.shut : tower());
    if (el.hidden === on) el.hidden = !on; if (!on) return; mover.tabs(); if (!editing) $('#fold').hidden = true; // 收起、搭回只在布置里
    for (const b of all('#floors [data-lv]')) {
      if (b.dataset.lv === 'all') { b.hidden = editing; b.setAttribute('aria-pressed', !editing && v.mode === 'house'); continue; }
      if (!LV[+b.dataset.lv]) { b.hidden = true; continue; } const l = +b.dataset.lv, folded = l >= home.lvs, n = folded ? 0 : home.pets.filter((p) => p.lv === l).length, small = folded ? '收着' : editing ? `${home.loose(l).length} 件` : `${n} 只`;
      b.hidden = l >= (editing ? F.built : home.lvs); b.classList.toggle('folded', folded); b.setAttribute('aria-pressed', editing ? l === (away ?? (deck.wide ? -1 : v.lv ?? 0)) : l === v.lv);
      if (b.lastChild.textContent !== small) b.lastChild.textContent = small; b.setAttribute('aria-label', `${editing ? '布置' : '看'}${LV[l].name}，${folded ? '收起来了' : small}`);
    }
    ui.root.classList.toggle('five', all('#floors [data-lv]').filter((b) => !b.hidden).length > 4); ui.root.classList.toggle('six', all('#floors [data-lv]').filter((b) => !b.hidden).length > 5); // 五枚以上：窄屏上旁边那枚只留头像，让出地方；六枚（四处加一间侧屋）寻常手机上也这样
  }
  function toFloor(l) {
    if (arranging || (rising && !rising.done)) return; rising = null; if (mover.peeking) { const v = home.view; if (l === 'all' || (v.mode === 'floor' && v.lv === l)) home.whole(); else home.setFloor(l); return drawFloors(); } sim.did('floors');
    if (editing) {
      if (home.selected || picked || pending) select(null); deck.drop(); deck.near(); away = l >= home.lvs ? l : null;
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
    if (home.key !== 'rats' || ui.scenes.playing || ui.gated || ui.moving || fresh || card || tool || editing || grab || keyStroke || rising || home.folding || ui.dock.tray || owed.some((r) => r.home === 'rats') || ui.root.querySelector('dialog[open]')) return;
    const F = sim.floors(), J = home.joining; if (!F.due && !home.shut) return;
    if (J) { if (J.out && clock > metAt + 3) J.bye = true; return; } // 新来的已经认识过了，纸箱早点收走，别让楼等着
    if (F.due && F.want && F.want <= F.shown) return ui.note(sim.raise().text); // 楼上是玩家自己收起来的：料备着，不搭
    const out = home.car?.recall(); if (out) { if (F.due && called !== out) ui.note(`${PETS[out.index].name}还在外头，等它回了窝就开工。`, 3000, 1); called = out; return; } called = null; // 有一只正在桌上开车、翻围栏：侧屋会搭在它身上，等它回来
    if (home.lvs < 2 && !home.seekDoor()) return; // 楼梯口怎么腾，窝里还在找
    if (home.shut && tried === home.dug) return; // 找过了，腾不开；挪过家具再说
    if (home.prime(F.open)) { growAt = clock + 1.4; return; } // 先备料，着色器在后面编，等一下再搭
    if (!ui.scenes.brief() && home.muster()) { growAt = clock + 0.2; return; } // 先有一只到楼梯脚那儿等着
    const door = home.lvs > 1 ? { ok: true, moved: [] } : clearWay();
    if (!door.ok) { home.shut = true; tried = home.dug; return ui.note(FLOORS.shut); } // 楼梯口腾得出来才算搭了，日记也才写
    if (door.moved.length) home.save(); home.shut = false;
    const r = F.due ? sim.raise() : { shown: F.shown, text: FLOORS.opened }, old = home.lvs, still = ui.scenes.brief(); if (old > 1) home.whole();
    home.glide = still ? 0 : 3; const st = home.setFloors(r.shown, { grow: true, still, land: () => live && sound.play('beam', null, 0.7) });
    if (still) { canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); sound.play('beam', null, 0.6); } // 不要飞来飞去的人：整个淡进来
    if (old > 1 && st.moved.length) { home.save(); door.moved.push(...st.moved); } if (old > 1) mover.tidy(home);
    home.whole(); rising = { until: clock + st.secs + 0.3, done: false }; caption(''); captionAt = clock + st.secs + 3;
    drawFloors(); ui.guide(); const film = !still && ui.scenes.roll('floors'); // 先开演，下面这几句就会排到放完再说
    ui.note(r.text, 4200, 1); if (door.moved.length > 3) ui.note(FLOORS.moved); else if (door.moved.length) ui.note((home.lvs > home.plan.base ? FLOORS.side.replace('{g}', home.plan.floors[home.plan.wing].name) : FLOORS.door).replace('{x}', names(door.moved)));
    if (film) film.then((ok) => { if (!ok) return; home.room.house?.skip(); home.glide = 0; rising = null; growAt = clock + 2; captionAt = clock + 1; drawFloors(); }); // 镜头跟着木料往上走；放完就是平常看的样子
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
    if (tool === 'toy' && home) home.moveToy(0, 0, false); if (tool === 'car') wheel4.stop(home);
    if (key === 'car') { const why = wheel4.start(home, card); if (why) { ui.dock.close(); return ui.note(why, 2600, 1); } watch = { p: wheel4.who, at: 0, until: clock + 150 }; } else if (tool === 'car') watch = null;
    tool = key;
    canvas.dataset.holding = key; if (key === 'toy') home?.readyToy();
    if (key) { closeCard(); if (fresh?.shown) closeFresh(); stocked(); ui.dock.open('held'); } else if (ui.dock.tray === 'held') ui.dock.close(); // 怎么用写在铺开的那块布上
    ui.bar?.draw(); ui.guide();
  }
  // 小仓鼠那两家不给甜的，换成豌豆和西兰花
  const stocked = () => { if (!sim.snacks(home.key).some((q) => q.key === snack)) snack = 'seed'; };
  const drawSnacks = () => { stocked(); ui.dock.refresh(); };
  function pickSnack(key) { if (sim.snacks(home.key).find((q) => q.key === key).left || buySnack(key)) { snack = key; drawSnacks(); } }
  function buySnack(key = snack) {
    const r = sim.buy(key, home.key), g = sim.snacks(home.key).find((q) => q.key === key); if (!r.ok) return ui.note(`${g.name}：${r.why}。`, 0, 1), false;
    sound.play('coin'); ui.seeds(); drawSnacks(); return true;
  }
  function shout() {
    closeCard();
    // 说的话只照真发生的来：几只过来、几只在睡、几只腾不开身
    home.callAll(); const L = home.pets, up = L.filter((p) => !p.asleep), who = up[(Math.random() * up.length) | 0];
    if (who) setTimeout(() => live && sound.play('squeak', who.index, 0.35), 420); // 听见的里头有一只应一声
    const { coming, asleep, busy } = home.called, one = home.data.solo && PETS[L[0].index].name;
    ui.note(one ? (coming ? `${one}听见了，正过来呢。` : asleep ? `${one}睡着了，我们小声点。` : deaf(L[0]) ? DEAF.replace('{a}', one) : `${one}正忙着，走不开。`)
      : coming ? `有 ${coming} 只听见了，正过来呢。${asleep ? `${asleep} 只还在睡。` : ''}` : asleep === L.length ? '都睡着了，我们小声点。' : asleep ? `${asleep} 只在睡，别的正忙着。` : busy ? '它们都在忙呢，等会儿再叫叫看吧。' : '这会儿没有谁过来，等会儿再叫叫看吧。', 2200, 1);
  }
  // 屏幕上点的地方；点在栏杆根、墙脚上，差几个像素的也算
  const spotAt = (x, y) => { const p = inside(home.onGround(x, y)); if (p || !tower()) return p; for (const d of [6, -8, -14]) { const q = inside(home.onGround(x, y + d)); if (q) return q; } return null; };
  const inside = (p) => { if (tower()) return home.within(p); const [W, D] = home.size; return p && abs(p.x) < W / 2 + 0.4 && abs(p.z - home.mid) < D / 2 + 0.4 ? { x: clamp(p.x, -W / 2 + 0.5, W / 2 - 0.5), z: clamp(p.z, home.mid - D / 2 + 0.5, home.mid + D / 2 - 0.5) } : null; };
  function useTool(x, y) {
    const p = spotAt(x, y);
    if (!p) return ui.note(tower() ? '撒在地面上就好，哪层都行。' : '撒在围栏里面就好。', 1800, 1);
    if (glance(p)) return;
    if (tool === 'treat') {
      if (home.treats.length >= 8) return ui.note('地上还有好几颗呢，先让它们吃完吧。', 2200, 1);
      if (!sim.useSnack(snack)) { drawSnacks(); return ui.note('这种吃完了，换一种，或者再拿一包吧。', 2600, 1); }
      home.addTreat(snack, p.x, p.z, p.lv); if (snack === 'seed') home.pantry?.seed(); sound.play('rustle', null, 0.4);
      if (snack !== 'seed') drawSnacks(); ui.bar.thrown();
    } else if (tool === 'paper') { home.scatterPaper(p.x, p.z, p.lv); sound.play('paper', null, 0.7); }
  }
  const tease = (x, y) => { const p = spotAt(x, y); if (p) home.moveToy(p.x, p.z, true, p.lv); };
  // 竖着的手机上看整栋，一层只有指头宽：点一下先凑到那层去
  const glance = (p) => upright() && far() && home.view.zoom < 1.3 && (home.setFloor(p.lv), drawFloors(), true);
  // 点了储物架上的哪一样：零食罐就拿那种来撒，粮罐添粮，垫料袋换垫料，装家具的木箱去布置
  function larder({ key, left }) {
    if (key === 'grain' || key === 'bedding') { const what = key === 'grain' ? 'food' : 'clean'; if (tool) setTool(''); if (sim.care(home.key)[what] > 0.97) home.pantry.nudge(key); return tend(what); }
    if (key === 'stock') return left ? edit(true) : ui.note('收起来的家具会放进这只木箱，现在是空的。', 2200, 1);
    if (tool === 'treat' && snack === key) return setTool('');
    if (!left) { home.pantry.nudge(key); snack = 'seed'; if (tool !== 'treat') setTool('treat'); drawSnacks(); const g = sim.shop(home.key).find((q) => q.key === key); return ui.note(g.locked ? `${g.name}以后会有。${g.why}，就能撒了。` : `${g.name}的罐子空了，${g.cost} 颗瓜子一包，点下面的“${g.name}”就能买。`, 2800, 1); }
    snack = key; if (tool !== 'treat') setTool('treat'); else drawSnacks(); sound.play('place', null, 0.25);
  }
  const jarTip = ({ key, left }) => key === 'grain' ? '粮罐，点一下添粮' : key === 'bedding' ? sim.tidy(home.key).jar : key === 'stock' ? (left ? `收着 ${left} 件家具，点一下去布置` : '放收起来的家具，现在空着') : `${sim.snacks(home.key).find((q) => q.key === key).name}，${left === Infinity ? '点一下拿来撒' : left ? `还有 ${left} 颗，点一下拿来撒` : '罐子空了'}`;
  function tend(what) {
    const key = home.key, full = sim.care(key)[what] > 0.97, f = home.items.find((q) => q.key === (what === 'food' ? 'bowl' : 'bottle'));
    const said = ui.notice.now; if (what === 'clean') sim.clean(key); else sim.refill(key, what); const told = ui.notice.now !== said && ui.notice.now?.kind === 'task'; // 正好是今天的小事：那一句里已经说了
    if (full) ui.note({ food: '碗里还满着呢。', water: '水还满着呢。', clean: sim.tidy(key).again }[what], 1800, 1);
    else {
      if (what !== 'food') sound.play(what === 'water' ? 'lap' : 'dig', null, 0.8); // 粮从罐口倒出来的那一下再响，见 feed.js
      if (what === 'food') filled = told ? 0 : clock + 0.4; // 碗里落满了再说，见 frame
      else if (!told) ui.note({ water: '换了一壶新水，满满的。', clean: home.data.solo && sim.hoarded(key) ? sim.tidy(key).kept : sim.tidy(key).done }[what], 2200, 1);
      if (what !== 'clean') home.alert(f.x, f.z, 0.6, f.lv || 0);
    }
    const more = home.renew(what); if (more) ui.note(more);
    ui.refresh();
  }

  // —— 布置 ——
  // tab：先开货架的哪一类；ware：把哪一样挪到眼前
  function edit(on, tab, ware) {
    if (editing === on) return; if (!on) mover.end(); const at = home.view.follow?.lv ?? home.view.lv ?? 0;
    if (on) { sim.did('shop'); closeCard(); closeFresh(true); setTool(''); skipBuild(); rising = null; home.glide = 0; before = { ...home.view, follow: null }; kept = null; if (!tower()) flat(); }
    drop(); const look = !on && deck.close(); editing = on; away = null; owedAt = clock + 1.2; growAt = clock + 2; arranging = 0; picked = null;
    // 收摊时地上没吃的零食要是被收走了，买来的退回罐子
    const lying = home.treats.map((t) => t);
    home.setEditing(on, at);
    for (const t of lying) if (!home.treats.includes(t)) sim.returnSnack(t.kind);
    // 出来以后还看原来那儿；只看一层的，就看刚布置的那层
    if (!on) { if (tower()) { if (before.mode === 'floor') home.setFloor(at); } else if (before.mode) home.lookAround(); else Object.assign(home.view, before); before = null; }
    $('#yard').hidden = !on; ui.root.classList.toggle('editing', on); ui.hush(); if (on) caption('');
    if (on) { ui.text('#yard span', yard()); tools(); ui.dock.open('shelf'); deck.open(tab, ware); tellYard(); padAt = 0; if (document.documentElement.dataset.keys) $('#dock .kinds button').focus({ preventScroll: true }); } else { home.setBedding(sim.bedding(home.key).key); ui.refresh(); ui.dock.tile('arrange')?.focus({ preventScroll: true }); look((p) => { watch = { p, at: clock, until: clock + 9 }; }); }
    drawFloors(); ui.guide();
  }
  const flat = () => Object.assign(home.view, innerHeight < 550 && innerWidth > innerHeight ? { zoom: 1, x: 0, z: home.mid, el: 1.22, az: 0 } : { zoom: 1, x: 0, z: home.mid, el: 1.02 });
  const commit = (quiet) => { if (mover.peeking) return; sim.setLayout(home.key, placed(home)); if (editing && quiet !== true) deck.track(); };
  // 从货架拖出来、还没付瓜子的那件：不要了就拿走
  function drop() { deal = null; if (!pending) return; const { f, old } = pending; pending = null; if (home.selected === f) home.select(null); if (home.items.includes(f)) home.remove(f); if (old) { putAll(old); commit(); } }
  function putAll(old) { for (const [q, x, z, r] of old) if (home.items.includes(q)) { Object.assign(q, { x, z, r }); home.sync(q); } home.refresh(); }
  // 粮碗水壶得留着；挂了两个水壶的，可以收起一个
  const must = (f) => !!f.def.keep && home.items.filter((q) => q.key === f.key).length < 2;
  // who：说话时旁边放谁的脸
  function tellYard(text, who) {
    if (!editing) return; const f = home.selected, F = home.key === 'rats' && sim.floors(), lv = home.view.lv ?? 0;
    // 没拿着东西的时候，楼层底下能收起、搭回这层
    const fold = $('#fold'), n = !F || f || picked || pending || home.shut || mover.on ? 0 : away !== null ? LV.length : tower() && foldAt(lv); fold.hidden = !n; if (n) { fold.textContent = foldText(n, home.lvs); fold.onclick = () => refold(n); }
    const line = text || (f ? f.def.name + (must(f) ? '，拖着换地方。这件得留着' : deck.drilling && !pending ? '，拖着换地方，也能换个样子' : '，拖着换地方') : home.shut ? FLOORS.shut : away !== null ? `${LV[away].name}收起来了。${keptText(F)}` : deck.idle());
    const el = $('#dock .hint'), pic = who === undefined ? '' : face(who); ui.text('#dock .hint span', line); if (el._pic !== pic) { el._pic = pic; el.firstChild.innerHTML = pic; } el.classList.toggle('bad', !!text && !!f && !!home.trouble); tools();
  }
  // 下一行：平时是退回、随手搭、帮我摆；选中一件就换成拿它做什么。大按钮是“好了”，看着一样没换的就是要几颗
  function tools() {
    if (!editing) return; const f = home.selected, q = picked || pending || deck.trial ? deal : null, lv = f ? f.lv || 0 : 0, L = [], ok = (go) => () => { if (!arranging && grab?.kind !== 'item') go(); }, seen = deck.trial?.house && deck.trial; // 正在腾地方、手里还拖着的时候不接
    const add = (id, label, icon, go, off, say) => L.push({ id, label, icon, off, say, go: ok(go) });
    if (seen) L.push(...seen.tiles()); // 只看一眼别的房子
    else if (f) {
      add('turn', '转一下', 'turn', turn);
      if (pending) add('drop', '放回去', 'cupboard', () => { const n = pending.g.name; select(null); tellYard(`${n}放回架子上了。`); });
      else { if (tower()) for (const [id, to, t] of ways(f.key, lv, home.lvs)) add(id, t, id, () => move2(to)); add('stow', '收起来', 'cupboard', stow, must(f)); }
    } else { add('undo', '退回', 'reset', deck.undo, !deck.stale, '退回一步'); add('mix', '随手搭', 'dice', deck.mix, false, '用已经有的随手搭一身'); add('tidy', '帮我摆', 'tidy', tidy, false, '帮我找位置摆'); }
    ui.dock.show('edit', L, q ? { ...q, pay: q, keep: true, go: ok(q.go) } : { label: '好了', icon: 'check', say: '布置好了', keep: true, go: ok(() => edit(false)) });
  }
  // 要付几颗。short：还差几颗，差着就按不动
  const price = (n, short, go) => { deal = { label: short ? `还差 ${short} 颗` : n ? `换 ${n} 颗` : '收下', say: short ? `还差 ${short} 颗瓜子` : n ? `用 ${n} 颗瓜子换` : '收下', off: !!short, go }; };
  const letGo = () => { if (!picked) return; picked = null; deal = null; home.setBedding(sim.bedding(home.key).key); };
  // 收起一层、都搭回来。家具原样留着
  const keptText = (F) => FLOORS.kept.replace('楼上', F.shown === home.plan.wing ? '里面' : '楼上').replace('{n}', F.stowed);
  function refold(n) {
    if (arranging) return; select(null); deck.near(); commit(); const old = home.lvs, to = away;
    busily(n > old ? '在搭了…' : '在收了…', () => {
      if (n > old) sim.unfold(); else sim.fold(n); const r = home.setFloors(sim.floors().shown);
      if (r.shut) { home.shutOut(); away = null; tellYard(); return drawFloors(); }
      for (const p of home.pets) p.rig.group.visible = false; away = null; if (tower()) home.setFloor(n > old ? to : n - 1); else flat();
      commit(); deck.forget(); sound.play('beam', null, 0.6); drawShelf();
      const F = sim.floors(); tellYard(n > old ? (r.moved.length ? FLOORS.door.replace('{x}', names(r.moved)) : '搭回来了，东西都在老地方。') : F.stowed ? `收好了。${keptText(F)}` : '收好了。'); drawFloors();
    });
  }
  // 选中的这件搬到别的楼层，落在最近的空处
  function move2(to) {
    const f = home.selected; if (!f || pending || arranging) return;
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
  function select(f) { if (pending?.f !== f) drop(); letGo(); home.select(f); deck.follow(f); tellYard(); drawShelf(); }
  const drawShelf = () => deck.draw();
  function fade() { const n = $('#dock .wares'); n?.classList.toggle('more', n.scrollLeft < n.scrollWidth - n.clientWidth - 8); }
  const sideways = () => ui.size === 'low'; // 横屏时货架竖在一边

  // 按住货架上的一件往窝里拖：顺着架子划是翻货架，往外拉才是拿下来
  function pull(e, g) {
    if (e.button || g.kind !== 'furniture' || arranging || mover.on) return;
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, side = sideways(); let out = false;
    const end = () => { removeEventListener('pointermove', go, true); removeEventListener('pointerup', stop, true); removeEventListener('pointercancel', stop, true); };
    const go = (m) => {
      if (m.pointerId !== id) return; const dx = m.clientX - x0, dy = m.clientY - y0;
      if (!out) {
        if ((side ? dx : dy) > -12) return; // 手指顺着架子划时浏览器自己会接过去翻货架
        const poor = g.stock || !g.cost ? 0 : max(0, g.cost - save.seeds);
        if (g.full || g.locked || poor) { end(); return tellYard(g.full || g.locked ? notYet(g) : `${g.name}要 ${g.cost} 颗瓜子，还差 ${poor} 颗。`); }
        select(null); if (deck.wide) { deck.near(); home.setFloor(0); drawFloors(); } const l = home.view.lv, f = home.place({ key: g.key, x: 0, z: 0, r: 0, s: sim.keptStyle(g.key), ...(tower() && l ? { lv: l } : {}) }); pending = { f, g }; home.select(f);
        fingers.set(id, { x: m.clientX, y: m.clientY }); grab = { id, x: m.clientX, y: m.clientY, x0, y0, at: performance.now(), moved: true, kind: 'item', f, dx: 0, dz: 0, up: m.pointerType === 'touch' ? 44 : 0, fresh: true };
        was = null; out = true; addEventListener('click', hush, true);
      }
      m.preventDefault(); move({ pointerId: id, clientX: m.clientX, clientY: m.clientY, pointerType: m.pointerType });
    };
    const hush = (c) => { if (c.target.closest?.('.wares')) { c.stopPropagation(); c.preventDefault(); } };
    const stop = (m) => { if (m.pointerId !== id) return; end(); setTimeout(() => removeEventListener('click', hush, true), 0); /* 只吞掉松手带出来的那一下点击 */ if (out && fingers.delete(id)) endGrab(m.type !== 'pointerup'); };
    addEventListener('pointermove', go, true); addEventListener('pointerup', stop, true); addEventListener('pointercancel', stop, true);
  }
  // 拖下来的放手了：摆得下，不花瓜子的直接归位，要花的等她点头
  function landed(g, cancel) {
    if (!pending) return tellYard(); // 还拖着就按了 Esc：已经放回去了
    const { f, g: item } = pending, out = cancel || !inside(home.onGround(g.x, g.y - (g.up || 0)));
    f.lift = 0; home.sync(f);
    if (out) { drop(); drawShelf(); return tellYard(`${item.name}放回架子上了。`); }
    if (!home.trouble) return settled('');
    // 松手的地方挤：先落到最近的空处，没有空处就挪挪别的
    const why = home.trouble, at = { x: f.x, z: f.z }, lv = f.lv || 0; drop();
    busily(`那儿不行，${why}。在旁边找地方…`, () => {
      const old = home.items.map((q) => [q, q.x, q.z, q.r]);
      const [n, moved] = findRoom(item.key, lv, at);
      if (!n) { drawShelf(); return tellYard(`${item.name}怎么挪都摆不下，先收起一件别的吧。`); }
      pending = { f: n, g: item, old: moved ? old : null }; home.select(n);
      const l = n.lv || 0; settled(l !== lv ? elsewhere(item.key, lv, l) : moved ? '挪了挪别的，' : '那儿有点挤，往旁边放了放，');
    });
  }
  function settled(lead) {
    const { g: item } = pending; home.refresh(); sound.play('place', null, 0.6);
    if (item.stock || !item.cost) return pay(lead);
    price(item.cost, 0, () => pay()); drawShelf(); tellYard(`${lead}${item.name}就放这儿？`);
  }
  // 给新的一件找地方：先是 lv 这层，没空处就挪挪这层别的；实在不行才去别的楼层，镜头跟过去。返回 [家具, 挪过别的没有]
  function findRoom(key, lv, near = null) {
    const began = performance.now(), left = () => max(200, 2400 - performance.now() + began); // 一层层都试过去，一共也就等两三秒
    const on = (l) => (tower() ? allowed(key, l) : !l), put = (l) => on(l) && home.autoPlace(key, l === lv ? near : null, l), push = (l) => on(l) && ((tower() && home.squeeze(key, l, min(500, left()))) || squeeze(home, key, l, min(1500, left()))), rest = LV.map((_, l) => l).filter((l) => l !== lv && l < home.lvs);
    for (const [L, way, moved] of [[[lv], put, false], [[lv], push, true], [rest, put, false], [rest, push, true]]) for (const l of L) { const f = way(l); if (f) { if (l !== lv) home.setFloor(l); return [f, moved]; } }
    return [null, false];
  }
  // 为什么没放在 lv 这层
  const elsewhere = (key, lv, to, what = '') => (allowed(key, lv) ? `${FLOORS.tight.replace('{x}', LV[lv].name)}，${what}先` : `${banned(key)}，${what}`) + `放到${LV[to].name}了，`;
  // 还不能摆的，说清楚差什么
  const notYet = (g) => (g.full ? `${g.name}：${g.why}。` : `${g.name}以后会有。${g.why}，就能${g.kind === 'furniture' ? '摆' : '铺'}了。`);
  function pay(lead = '') {
    if (!pending) return; const { f, g, old } = pending, r = sim.buy(g.key, home.key);
    if (!r.ok) { drop(); drawShelf(); return tellYard(r.why + '。'); }
    pending = deal = null; if (r.cost) sound.play('coin'); restyle(home, f, r.style || ''); commit(); deck.added(f); home.select(f); deck.follow(f); drawShelf(); tellYard(`${lead}${g.name}放好了，拖着换地方`);
  }
  function pick(g) {
    if (arranging) return;
    drop(); letGo(); home.select(null); deck.follow(null);
    if (g.kind === 'bedding') home.setBedding(g.key); // 先铺给你看看
    if (g.kind === 'furniture' && !g.full && !g.locked && (g.stock || !g.cost)) { picked = null; return buy(g); }
    if (g.kind === 'bedding' && g.owned) { picked = null; if (!g.use) return buy(g); drawShelf(); return tellYard(`${g.name}，正铺着。`); }
    const poor = max(0, g.cost - save.seeds), no = g.full || g.locked;
    picked = no ? null : g.key; if (picked) price(g.cost, poor, () => buy(g));
    drawShelf();
    tellYard(no ? notYet(g) : poor ? `${g.name}要 ${g.cost} 颗瓜子，还差 ${poor} 颗。去摸摸它们就有啦。` : `${g.name}，${g.cost} 颗瓜子。${g.kind === 'bedding' ? '买一次，哪个家都能铺。' : ''}`);
  }
  function buy(g) {
    const r = sim.buy(g.key, home.key, g.kind === 'furniture'), key = home.key;
    picked = deal = null;
    if (!r.ok) { home.setBedding(sim.bedding(home.key).key); drawShelf(); return tellYard(r.why + '。'); }
    if (r.cost) sound.play('coin');
    let line = '';
    if (g.kind === 'furniture') {
      // 找地方在手机上要算一会儿，先说一声再算
      drawShelf(); return busily(`在给${g.name}找地方…`, () => {
        const old = home.items.map((f) => [f, f.x, f.z, f.r]), at = home.view.lv ?? 0;
        const [f, moved] = findRoom(g.key, at);
        if (f) { restyle(home, f, sim.buy(g.key, key).style || ''); commit(); deck.added(f); home.select(f); deck.follow(f); sound.play('place'); line = (f.lv || 0) !== at ? `${elsewhere(g.key, at, f.lv || 0, g.name)}拖着换地方` : moved ? `挪了挪别的，${g.name}摆下了` : `${g.name}放好了，拖着换地方`; }
        else { line = `${g.name}怎么挪都摆不下，先放进木箱了。收起一件别的，再拿出来。`; }
        drawShelf(); tellYard(line); drawFloors();
      }, () => ui.note(`${g.name}先收在木箱里了，随时能拿出来。`));
    } else { home.setBedding(g.key); deck.track(); sound.play('dig', null, 0.7); line = `铺上了${g.name}。`; }
    drawShelf(); tellYard(line);
  }
  function busily(say, work, gone) { // gone：还没轮到就收摊了
    arranging = 1; tellYard(say); ui.root.classList.add('busy');
    const h = home; setTimeout(() => { arranging = 0; ui.root.classList.remove('busy'); if (editing && home === h) work(); else gone?.(); }, 60);
  }
  function stow() {
    const f = home.selected; if (!f || must(f) || pending) return;
    home.select(null); deck.follow(null); home.remove(f); sim.store(f.key, home.key, f.s); commit(); sound.play('place', null, 0.4);
    drawShelf(); tellYard(`${f.def.name}收进木箱了，随时能拿出来，不用再花瓜子。`);
  }
  function turn() {
    const f = home.selected; if (!f) return;
    const old = { x: f.x, z: f.z, r: f.r }; let why = null;
    // 转过去放不下，就在附近找个转得开的位置
    for (let k = 1; k < 4; k++) for (const [dx, dz] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      Object.assign(f, old); f.r = (old.r + k) % 4; home.dragTo(f, old.x + dx, old.z + dz);
      if (!home.trouble) { home.settle(f, old); commit(); sound.play('place', null, 0.5); return tellYard(); }
      why ||= home.trouble;
    }
    Object.assign(f, old); home.sync(f); home.mark(); home.refresh();
    tellYard(`这儿转不开，${why}。先挪到空一点的地方吧。`);
  }
  function tidy() {
    if (arranging) return;
    drop(); home.select(null); deck.follow(null); picked = null; if (deck.wide) { deck.near(); home.setFloor(home.view.lv ?? 0); drawFloors(); } if (away !== null) return tellYard();
    busily('在挪了…', () => {
      const r = arrange(home, { lv: tower() ? home.view.lv || 0 : 0 });
      if (!r) return tellYard(home.shut ? FLOORS.stuck : '这么多件摆不开，先收起一两件再试试吧。');
      for (const f of r.left) sim.store(f.key, home.key, f.s);
      commit(); sound.play('place'); drawShelf();
      const out = r.out.map((k) => sim.shop(home.key).find((g) => g.key === k)?.name).join('、'), put = out ? `${out}放不下，收进了木箱。` : '';
      if (home.shut) { const up = reopen(); drawShelf(); return tellYard((up ? `摆好了，${FLOORS.opened}` : FLOORS.stuck) + put); }
      tellYard(put ? `摆好了。${put}` : '摆好了，每个门口都走得到。再点一次换一种摆法。');
    });
  }

  // 货架和款式都在 dressing.js
  const deck = createDressing({ ui, sim, sound, host: { home: () => home, layout: () => placed(home), say: tellYard, ask, tools, letGo, busily, pick, pull, select, commit, fade, floors: drawFloors, picked: () => picked, pending: () => pending?.f, arranging: () => arranging } });
  function ask(q) { picked = deal = null; if (q?.label) deal = { label: q.label, say: q.label, go: q.go }; else if (q) price(q.n, q.short, q.go); } // label：大按钮就写这几个字，不提瓜子

  // —— 手指和鼠标 ——
  const fingers = new Map();
  let grab = null, pinch = null;
  const petAt = (x, y, slack) => { const p = home.petAt(x, y, slack); if (!p) return null; const f = p.inside && p.slot?.f; return f?.group.userData.lid && !f.lidUp ? null : p; };
  // 竖屏横着只看得见一窗：左右划就是左右挪
  const orbit = (dx, dy) => {
    const v = home.view; if (!tower()) return spin(v, dx, dy);
    if (upright() && !editing && !v.follow && v.mode !== 'house') { const W = home.plan.view.window, e = W.half / max(1, v.zoom); v.x = clamp(v.x - (dx * 2 * W.half) / innerWidth / v.zoom, W.pan[0] + e, W.pan[1] - e); } else v.az -= dx * 0.0062;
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
    if (e.button > 2 || home.filming || grab?.kind === 'lift') return; // 托着一只的时候，别的手指不算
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
      if (deck.wide || mover.on) return; // 看整栋的时候先不挪，点一件就凑到它那层
      const touch = e.pointerType === 'touch', f = home.itemAt(x, y) || (touch && smallAt(x, y));
      if (f && (touch || inside(home.onGround(x, y)))) { if (home.selected !== f) select(f); const g = home.onGround(x, y); was = { x: f.x, z: f.z, r: f.r, lv: f.lv }; Object.assign(grab, { kind: 'item', f, dx: f.x - g.x, dz: f.z - g.z, small: touch && span(f) < 70 }); }
      return;
    }
    if (tool === 'toy') { grab.kind = 'toy'; return tease(x, y); } if (tool === 'car') { grab.kind = 'drive'; return wheel4.lead(x, y); }
    const p = petAt(x, y); if (p && !['treat', 'paper'].includes(tool)) { grab.kind = 'stroke'; grab.pet = p; if (!tool) lifter.press(home, grab, e); else grab.refused = true; }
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
    if (g.kind === 'lift') { g.x = q.x; g.y = q.y; return home.moveHand(q.x, q.y); }
    const dx = q.x - g.x, dy = q.y - g.y;
    if (g.kind === 'stroke' && !g.moved) lifter.settle(g, q);
    if (!g.moved && hypot(q.x - g.x0, q.y - g.y0) < (e.pointerType === 'mouse' ? 5 : 9)) return;
    g.moved = true; if (g.peeked) unpoint(); const x0 = g.x, y0 = g.y; g.x = q.x; g.y = q.y;
    if (g.kind === 'item' && overTab(g, q.x, q.y)) return;
    if (g.kind === 'item') { if (g.small) g.up = min(40, (g.up || 0) + hypot(dx, dy) * 0.6); /* 小件浮到手指上面，看得见脚下 */ const p = home.onGround(q.x, q.y - (g.up || 0)); if (p) { g.f.lift = 0.22; home.dragTo(g.f, p.x + g.dx, p.z + g.dz); canvas.style.cursor = 'grabbing'; tellYard(home.trouble ? `${g.f.def.name}放这儿不行，${home.trouble}。` : ''); } }
    else if (g.kind === 'toy') tease(q.x, q.y); else if (g.kind === 'drive') wheel4.lead(q.x, q.y);
    else if (g.kind === 'stroke') lifter.pull(g, q.x, q.y), rub(g, q, hypot(dx, dy), dx);
    else if (g.pan) pan(x0, y0, q.x, q.y);
    else { orbit(dx, dy); canvas.style.cursor = 'grabbing'; }
  }
  function rub(g, q, length, dx) {
    const p = g.pet; if (petAt(q.x, q.y, 1.55) !== p && petAt(q.x, q.y, 1.12) !== p) return;
    // 手在它左边还是右边，它就往那边靠
    const a = home.view.az, side = clamp((dx * cos(a - p.h)) / 12, -1, 1);
    if (!home.stroke(p, side)) { if (!g.told) { g.told = true; ui.note(`${PETS[p.index].name}正忙着呢，等它停下来再摸。`, 1800, 1); } return; }
    g.stroked = true; canvas.style.cursor = 'grabbing';
    sound.rustle(clamp(length / 22, 0.15, 1));
  }
  function endGrab(cancel) {
    const g = grab; grab = null; canvas.style.cursor = ''; if (!g) return; if (g.peeked) unpoint(); if (g.tab !== undefined) all('#floors .over').forEach((q) => q.classList.remove('over'));
    if (g.fresh) return landed(g, cancel); if (g.kind === 'drive') return wheel4.let(cancel);
    if (g.kind === 'lift') return void lifter.drop(home, g, cancel);
    if (g.stroked && !cancel && !sim.guide()) lifter.teach();
    if (g.kind === 'item' && g.moved) { if (g.f.lv !== was.lv && home.trouble) return resettle(g.f); const why = home.settle(g.f, was); if (why) tellYard(`${g.f.def.name}放那儿不行，${why}，先放回原处了。`); else { commit(); sound.play('place', null, 0.6); if (pending) tellYard(`${pending.g.name}，就放这儿？`); else { deck.added(g.f); tellYard(); } } return; }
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
  const ringed = (x, y) => { const s = $('#spot'); if (s.hidden) return false; const r = s.getBoundingClientRect(); return hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) < 36; };
  // 点窝里的东西开面板：手指松开后面还跟着一下点击，正好落在刚开的面板边上，会把它又关掉，吞掉这一下
  function lead(go) { const hush = (e) => { e.stopPropagation(); e.preventDefault(); }, off = () => removeEventListener('click', hush, true); addEventListener('click', hush, { capture: true, once: true }); setTimeout(off, 400); addEventListener('pointerdown', off, { capture: true, once: true }); go(); }
  function tap(g) {
    const { x, y } = g; if (g.pan) return; if (wants.tap(x, y)) return;
    if (g.again !== null && !editing && !tool) return ui.toClose(g.again);
    if (g.refused && g.kind === 'stroke' && performance.now() - g.at > 380 && !tool) return;
    if (editing) { if (mover.on) return; if (deck.wide) { const f = home.itemAt(x, y); if (f) { home.setFloor(f.lv || 0); select(f); drawFloors(); } return; } if (g.kind !== 'item') { if (home.selected || picked || pending) select(null); } return; }
    const jar = !g.pet && home.pantry?.at(x, y); if (jar) return larder(jar);
    if (tool) return tool === 'toy' || tool === 'car' ? null : useTool(x, y);
    if (home.parcelAt(x, y)) return ui.meetNext(); if (!g.pet && ui.aim?.tip(x, y)) return lead(() => ui.aim.tap(x, y)); // 小木牌：看看加盖还差什么
    if (g.pet && ringed(x, y)) return tend('food'); // 教添粮的时候，碗上趴着一只也算点着了碗
    if (g.pet) { lastTap = { x, y, i: g.pet.index, at: performance.now() }; return card === g.pet ? closeCard() : openCard(g.pet); }
    const hoard = home.hoardAt(x, y); if (hoard) { closeCard(); return ui.note(home.hoardSay(hoard, PETS[home.data.pets[0]].name), 3600, 1); }
    if (clicker(x, y)) { closeCard(); return lead(ui.go.photos); } // 夹在围板上的小相机，挡在家具前头
    const f = home.itemAt(x, y); home.ambient.touch(f, x, y); // 点着什么，什么就动一动
    if (f?.key === 'bowl') return tend('food');
    if (f?.key === 'bottle') return tend('water');
    const keep = !f && home.keepAt(x, y); if (keep === 'gifts') return lead(ui.go.gifts); if (keep === 'card') return lead(ui.go.today); if (keep) return ui.note(`罐子里 ${save.seeds} 颗瓜子。`, 1800, 1);
    if (!f && home.car?.hit(x, y)) return home.car.rider ? (closeCard(), setTool('car')) : setTool('car'); // 桌上那辆小木车
    const real = !f && home.desk.at(x, y); if (real) { closeCard(); return lead(() => (ui.go[real] && real !== 'care' ? ui.go[real]() : ui.dock.open(real))); } // 桌上的真东西，快一步
    if (f?.group.userData.lid) { f.lidUp = !f.lidUp; sound.play('place', null, 0.35); return; }
    if (!card && upright() && far()) { const p = inside(home.onGround(x, y)); if (p && glance(p)) return; }
    closeCard();
  }
  const clicker = (x, y) => !!home.snapper?.hit(x, y) && !['bowl', 'bottle'].includes(home.itemAt(x, y)?.key); // 粮碗和水壶让着，添粮要紧
  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (grab?.id === e.pointerId) endGrab(e.type !== 'pointerup');
  }
  function cancel() { walk.clear(true); fingers.clear(); pinch = null; endGrab(true); keyStroke = false; tipOff(); }
  // 竖屏时卡片会正好升到手指底下，第二下就点在卡片上了
  new ResizeObserver(() => $('#where').style.setProperty('--dock', `${$('#dock .barline').offsetWidth}px`)).observe($('#dock .barline')); // 横着的手机，小卡片只占下一行左边空着的地方
  $('#card').addEventListener('pointerdown', (e) => { const i = again(e.clientX, e.clientY); if (i !== null) { e.preventDefault(); e.stopPropagation(); ui.toClose(i); } }, true);
  function hovering(e) {
    const x = e.clientX, y = e.clientY;
    if (e.target !== canvas) return tipOff();
    if (tool === 'toy') tease(x, y);
    hover = { x, y, at: clock };
  }
  function unpoint() { tipOff(); if (home) home.finger = null; } // 按着的手指挪开了、抬起来了：凑过来舔的别再对着空气舔
  function tipOff() { hover = null; $('#tip').classList.remove('shown'); }
  function drawHover() {
    if (grab?.kind === 'orbit' && !grab.moved && !grab.pan && !grab.peeked && performance.now() - grab.at > 450) { grab.peeked = true; hover = { x: grab.x0, y: grab.y0, at: clock }; } // 手指按住不动，也看得到名字
    if (grab?.kind === 'orbit' && grab.peeked && !grab.moved) home.touchAt(grab.x0, grab.y0); // 手指停在哪儿，旁边的会凑过来
    if (!hover || (grab && !grab.peeked) || hover.done === hover.at) return; hover.done = hover.at;
    const { x, y } = hover, p = editing || tool ? null : petAt(x, y), jar = p || editing ? null : home.pantry?.at(x, y), look = !p && !jar && !editing && !tool, cam = look && clicker(x, y), heap = look && !cam && home.hoardAt(x, y), f = p || jar || heap || cam ? null : home.itemAt(x, y), post = look && ui.aim?.tip(x, y), keep = look && !heap && !f && !cam && home.keepAt(x, y), car4 = look && !heap && !f && !cam && home.car?.hit(x, y), real = look && !heap && !f && !keep && !cam && home.desk.at(x, y), want = !editing && !tool && wants.tip(x, y), tip = $('#tip');
    const text = editing ? '' : want ? want : post ? post : p ? PETS[p.index].name + lifter.hint() : jar ? jarTip(jar) : heap ? '存粮，点一下数一数' : keep ? { jar: `攒下的瓜子，${save.seeds} 颗`, card: '今天的小事', gifts: '小收藏，点一下细看' }[keep] : cam ? '小相机，点一下看照片' : car4 ? '小木车，点一下叫一只来开' : real ? NAMES[real] || '回忆' : tool ? '' : f && TIPS[f.key] ? `${f.def.name}，${f.lidUp ? (f.key === 'teapot' ? '点一下盖上壶盖' : '点一下盖上屋顶') : TIPS[f.key]}` : '';
    canvas.style.cursor = editing ? (f && !mover.on ? 'grab' : '') : want ? 'pointer' : p ? 'grab' : text ? 'pointer' : tool ? 'crosshair' : '';
    tip.textContent = text; tip.classList.toggle('shown', !!text);
    if (text) tip.style.transform = `translate(${clamp(x + 16, 8, innerWidth - tip.offsetWidth - 8)}px,${clamp(y + 18, 8, innerHeight - tip.offsetHeight - 8)}px)`;
  }
  function wheel(e) { zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -240, 240) * 0.0014), e.clientX, e.clientY); }
  function key(e) {
    const v = home.view, k = e.key;
    if (e.type === 'keyup') { if (k === ' ') keyStroke = false; return false; }
    if (grab?.kind === 'lift' && k !== 'Escape' && !['1', '2', '3', '4', '5'].includes(k)) return !typing(e) && walk.press(e);
    if (k === 'Escape' && (mover.moving || arranging)) return true; // 正搬着、正找地方
    if (k === 'Escape') { if (grab?.kind === 'lift') endGrab(true); else if (editing) home.selected || picked || pending || deck.trial ? (deck.follow(null), select(null)) : deck.drilling ? deck.up() : edit(false); else if (card) closeCard(); else if (fresh?.shown) closeFresh(); else if (tool) setTool(''); else return false; return true; }
    const f = editing && home.selected, way = f && !typing(e) ? ARROW[e.code] : null;
    if (tool === 'car' && wheel4.key(e)) return true;
    if (!way && walk.press(e)) return true;
    if (e.target !== canvas && !way && !(['1', '2', '3', '4', '5'].includes(k) && !typing(e))) return false; // 焦点在按钮上，楼层照样换
    if (f && (way || k.startsWith('Arrow'))) { // 选中的家具用方向键挪
      const old = { x: f.x, z: f.z, r: f.r }, a = Math.round(v.az / (Math.PI / 2)) * (Math.PI / 2), [r, u] = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[way || k];
      home.dragTo(f, f.x + r * cos(a) + u * sin(a), f.z - r * sin(a) + u * cos(a)); const why = home.settle(f, old);
      if (why) tellYard(`挪不过去，${why}。`); else { commit(); tellYard(); } return true;
    }
    if (f && (k === 'r' || k === 'R')) { turn(); return true; }
    if (k === 'ArrowLeft') orbit(16, 0); else if (k === 'ArrowRight') orbit(-16, 0); else if (k === 'ArrowUp') orbit(0, 14); else if (k === 'ArrowDown') orbit(0, -14);
    else if (k === '+' || k === '=') zoom(1.12); else if (k === '-') zoom(1 / 1.12); else if (k === '0' && tower()) mover.peeking ? toFloor('all') : editing ? home.setFloor(v.lv || 0) : (closeCard(), home.lookAround()); else if (!$('#floors').hidden && ['1', '2', '3', '4', '5'].includes(k)) { if (!all(`[data-lv="${k - 1}"]`)[0].hidden) toFloor(k - 1); } else if (k === '0') Object.assign(v, { az: 0.42, el: 0.72, zoom: 1, x: 0, z: 0, follow: null });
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
    // 量的是上下两行自己，铺开的布不算，不然一开一合窝会跳
    if (tall) { t = rect('.pill').bottom + 38; b = h - rect('#where').top + 4; l = r = home.data.solo ? 6 : -w * 0.09; } // 竖屏窄，围栏两头让它出去一点，鼠鼠才看得清
    else if (!editing) b = h - (w < 780 && !small ? min(rect('.barline').top, rect('#where').top) : rect('.barline').top) + 4; // 窄的宽屏，上一行叠在下一行上头
    if (tower() && tall) l = r = 0;
    if (editing) { t = tall ? rect('#yard').bottom + 6 : small ? 60 : 40; if (small) { b = h - rect('.barline').top + 4; l = 8; r = w - rect('.cloth').left + 6; } else { b = h - rect('#dock .wares').top + 96; if (tall) l = r = 8; } } // 从卡片往上量：提示写一行还是两行，窝都不动
    else if (fresh?.shown) { const c = rect('#fresh'); if (tall) b = h - c.top + 6; else l = c.right; }
    home.pad = { t, r, b, l };
  }

  // 按着 W A S D 挪、Q E 转
  function stroll(dt) {
    if (walk.on && (ui.gated || ui.moving || document.querySelector('dialog[open]'))) walk.clear();
    const [x, y, r] = walk.frame(dt, ui.calm), v = home.view, w = innerWidth / 2, h = innerHeight / 2, s = min(innerWidth, innerHeight) * 0.4 * dt;
    if (x || y) home.pan(w, h, w + x * s, h + y * s * 0.75); if (r) v.az += r * 1.5 * dt;
  }

  // —— 每一帧 ——
  function frame(dt) {
    clock += dt;
    if (home.filming) { wants.clear(); if (clock > padAt) { padAt = clock + 0.25; measure(); } home.frame(dt); if (!home.grade.brewing) row.draw(home, dt, true); return; } // 放片子的时候别的都先搁着
    if (keyStroke && card) { if (home.stroke(card, 0)) sound.rustle(0.4); }
    if (clock > padAt && grab?.kind !== 'item') { padAt = clock + 0.25; measure(); }
    stroll(dt); if (lifter.frame(home, grab, dt, clock) && card) closeCard();
    wheel4.frame(home, dt); visit.frame(home, dt); if (tool === 'car' && watch && wheel4.who && watch.p !== wheel4.who) Object.assign(watch, { p: wheel4.who, at: 0, until: clock + 150 }); home.still = home.room.looks.calm = ui.calm; home.frame(dt); sound.car(wheel4.on && !!home.car?.rider?.outing?.on); /* 你带着开才换曲子，它自己去开的不换 */ sound.nap(home.pets.length > 0 && home.pets.every((p) => p.asleep)); if (home.grade.brewing) return; row.draw(home, dt, !!home.tuck || mover.on || !live); drawHover();
    if (card && clock > cardAt) { cardAt = clock + 0.4; drawCard(); }
    if (editing) hopTab(); else build(); if (clock > floorsAt) drawFloors();
    if (filled && clock > filled && !home.pouring) { filled = 0; if (!editing && !ui.talking) ui.note('粮添好啦。', 2200, 1); }
    tag(); bring(); knockers(); catchUp();
    wants.frame(home, dt, !(ui.gated || ui.moving || ui.scenes.on || editing || card || fresh || tool || rising || arranging || home.joining || home.folding || mover.on || ui.dock.tray || grab?.kind === 'lift' || sim.guide() || ui.root.querySelector('dialog[open]')), !!grab || keyStroke);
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
    const f = p.inside && p.slot?.f, v = (f ? f.group.position : p.rig.joint[4]).clone(); v.y = f ? { hammock: 1.7, bed: 0.9, stone: 0.7, sand: 0.9, bridge: 1.5 }[f.key] ?? 2.1 : v.y + 0.6 * p.k; /* 挂在脑袋上头，不盖脸 */ if (f) v.y = v.y * home.unit + f.group.position.y;
    const [x, y] = home.screen(v); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  }
  // 谁想送东西：等它闲下来，让它自己叼过来
  function bring() {
    if (clock < giftAt || editing || tool || grab || fresh || rising || ui.gated) return; giftAt = clock + 1.5;
    const i = sim.wanting().find((k) => PETS[k].home === home.key), p = i !== undefined && home.pets.find((q) => q.index === i);
    if (p && p.free && !p.guest && p.gift && p.doing !== 'gift') { giftAt = clock + 25; p.interrupt(p.gift(), 'gift'); }
  }

  all('[data-lv]').forEach((b) => (b.onclick = () => toFloor(b.dataset.lv === 'all' ? 'all' : +b.dataset.lv)));
  $('#dock .cloth').addEventListener('scroll', () => editing && fade(), { passive: true, capture: true });
  $('#dock .cloth').addEventListener('wheel', (e) => { const n = editing && e.target.closest('.wares'); if (n && n.scrollWidth > n.clientWidth + 2 && abs(e.deltaY) > abs(e.deltaX)) { n.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 30 : 1); e.preventDefault(); } }, { passive: false });

  return {
    remember, wants,
    mover, // 换房子：peek(type) 看一眼，end() 不看了，moveIn(type, { bring }) 搬过去或搬回来
    unfold() { edit(true); if (editing) toFloor(sim.floors().shown); }, // 楼上收着的：开到布置里那一层，点一下就搭回来
    open, openCard, closeCard, call, greet, tend, edit, setTool, shout, pickSnack, buySnack, frame, key, wheel, cancel,
    pointer: { down, move, up }, leave: tipOff,
    get home() { return home; }, get editing() { return editing; }, get tool() { return tool; }, get lead() { return wheel4.say; }, get nextDoor() { return tool === 'car' && wheel4.near; }, visit: () => wheel4.visit(), get snack() { return snack; }, get card() { return card; }, get fresh() { return !!fresh; },
    get lifting() { return grab?.kind === 'lift'; },
    get grabbing() { return grab?.kind === 'stroke' || keyStroke; },
    get busy() { return !!(home?.filming || editing || card || fresh || tool || grab || keyStroke || arranging || rising || home?.joining || ui.dock.tray); }, // 手上正忙着
    // 趁空把别的家先搭好、着色器先编好，挪过去的时候不用等。四家都留着，换过去才不会卡。返回 true：还在备
    ahead() { // 家具一帧做一件，手空着的时候搭起来，再一点一点备着色器和贴图（row.js），别挤在一下里
      if (row.warming) { const h = !home.filming && !mover.on && row.go(); if (h) this.outline(h); return true; }
      if (!live || home.filming || mover.on) return false; const key = sim.homes().find((k) => !homes.get(k)?.warm); if (!key) return false; if (homes.has(key)) row.prime(homes.get(key)); else row.start(key); return true;
    },
    // 挪到隔壁去：先把那家备好，镜头再从这儿滑过去。ready 见 ui.js 的 hop
    near: (key) => row.haste(key),
    slide(key, ms, ready) { const from = home, a = { ...home.cam }; open(key, true); ready?.(); return row.slide(from, home, a, ms).then(() => { if (home.key !== 'rats') homes.get('rats')?.parcel(false); }); },
    rush: row.rush, row, get lacking() { return live && sim.homes().some((k) => !homes.get(k)?.warm); },
    entered() { growAt = clock + 2.5; drawFloors(); },
    // 快要加楼层了，趁空先备好。返回 true：刚备了，别的下回再说
    prepare(due) { const F = sim.floors(); if (home?.key !== 'rats' || mover.on || (due && !F.due)) return false; return home.prime(due ? F.open : sim.residents('rats').length > 4 ? min(LV.length, home.lvs + 1) : 1); },
    say(t) { if (live) { caption(t); captionAt = clock + 12; } else greeting = t; },
    // 摸完放回来：窝里给它安排一段，字幕照它真在做的写
    welcome(i, sec) {
      const p = home.pets.find((q) => q.index === i); if (!p) return;
      home.afterPetting(i, sec, () => { if (live) { caption(`${PETS[i].name}回窝了，先抖了抖毛。`); captionAt = clock + 5; watch = { p, at: clock + 2.2, until: clock + 16 }; } });
      watch = { p, at: clock + 1.6, until: clock + 14 }; giftAt = clock + 9;
    },
    start() { live = true; home.start(); title(); padAt = 0; owedAt = clock + 2; growAt = clock + 4; drawFloors(); }, stop() { if (editing) edit(false); mover.end(); cancel(); closeCard(); setTool(''); $('#tag').hidden = true; wants.clear(); home.stop(); live = false; if (fresh?.shown) closeFresh(); },
    // 抱起来：镜头先凑过去
    // rect：特写里它的脑袋在哪儿、多大，照着推过去。返回推到以后脑袋真在的地方
    lean(i, secs, rect) {
      const p = home.pets.find((q) => q.index === i); if (!p) return Promise.resolve(null); if (home.zoomTo) return home.zoomTo(i, secs, rect);
      keep(); home.view.follow = p; home.view.zoom = far() ? 3.6 : 2.6; return new Promise((r) => setTimeout(r, secs * 1000, null));
    },
    // 这会儿它的脑袋在画面哪儿
    head(i) { const p = home.pets.find((q) => q.index === i); return (p && home.headRect(p)) || null; },
    // 家具的轮廓头一回用要现算，慢机器上能卡半秒。进门前后趁空一件一件算好，推镜头的时候就不用等
    outline(h = home) {
      const seen = new Set(), step = () => { const f = h.items.find((q) => !seen.has(shapeId(q))); if (!f) return grain(); if (!ui.moving && !ui.scenes.playing) { seen.add(shapeId(f)); shapeOf(f); } later(step); };
      const wood = h.type === 'wood' && h.lvs > 1 ? h.timber().map((o) => o.geometry) : [], grain = () => { const t = performance.now(); if (!ui.moving && !ui.scenes.playing) while (wood.length && performance.now() - t < 2) settle(wood.pop()); if (wood.length) later(grain); }; // 木屋的板子、楼梯也是
      const later = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 400 }) : (fn) => setTimeout(fn, 60); later(step);
    },
    // 放回来：从它身上慢慢拉远
    drift: (i, secs, rect) => home.zoomFrom(i, secs, rect)?.rect || null, hue,
    unlean() { home.view.follow = null; lastTap = null; if (kept) { Object.assign(home.view, kept); kept = null; } },
    each(fn) { homes.forEach(fn); if (mover.own) fn(mover.own); },
  };
}
