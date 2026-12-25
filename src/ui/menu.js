// 开始界面：窝就是背景，窝前头挂几张小纸签。去哪儿都写在一张单子上，谁做好了谁自己来登记一条，没有的不出现。
// 还管关灯那一段（灯怎么灭在 home/bedtime.js）。进门、换画面还是 ui.js 的事
import { ICONS } from '../icons.js';
import { PETS } from '../pets.js';
import { BYE, MENU } from '../sim/lines-menu.js';
import { write } from './brush.js';
import { face } from './markup.js';
import { clear, outline } from '../home/skyline.js';
import { houseView } from '../home/view.js';

const { hypot, max } = Math;

// act：{ enter(做完再干什么), setQuiet(), settings(), save() 存好了吗, brief() }
export function createMenu({ ui, gate, sim, sound, home, mine, act }) {
  const { root } = ui, $ = (q) => root.querySelector(q), list = []; let el = null, line = '', shown = '', said = 0, bye = null, hold = null, seen = new Map(), at = 0, roof = { key: '', line: [] };

  // —— 单子 ——
  // id 名字；order 小的在前；when() 这会儿有没有；label() 纸签上的字；art() 上头的小图；say() 念给读屏的；go() 点了以后；dot() 有没看过的；fresh 新来的人也看得到
  function add(q) { const i = list.findIndex((o) => o.id === q.id); if (i >= 0) list.splice(i, 1, q); else list.push(q); list.sort((a, b) => a.order - b.order); if (el) draw(); }
  const name = () => PETS[mine()].name, has = () => ui.bar?.has || {};
  // 名字长的只写名字，头像在上头，念出来的还是整句
  add({ id: 'pet', order: 10, when: () => sim.state.pats > 0, label: () => (name().length > 2 ? name() : MENU.pet.replace('{a}', name())), say: () => MENU.petSay.replace('{a}', name()), art: () => face(mine()), go: () => act.enter(() => ui.toClose(mine())) });
  add({ id: 'guidebook', order: 20, when: () => has().guidebook, label: () => MENU.book, art: () => ICONS.album, dot: () => ui.unseen?.().guidebook, go: () => ui.go.guidebook() });
  add({ id: 'photos', order: 30, when: () => has().album && !!ui.go.photos, label: () => MENU.photos, art: () => ICONS.camera, dot: () => ui.unseen?.().photos, go: () => ui.go.photos() });
  add({ id: 'car', order: 40, when: () => !!home.home?.car, label: () => MENU.car, say: () => MENU.carSay, art: () => ICONS.car || ICONS.ball, go: () => act.enter(() => home.setTool('car')) });
  add({ id: 'night', order: 90, when: () => true, label: () => MENU.night, say: () => MENU.nightSay, art: () => ICONS.moon, go: () => night() });
  const here = (hello) => list.filter((q) => (!hello.fresh || q.fresh) && q.when());

  // —— 摆出来 ——
  function draw() {
    const hello = sim.hello(home.home.pets), L = here(hello), html = L.map((q, i) => `<button class="slip" data-m="${q.id}" style="--i:${i}" aria-label="${q.say?.() || q.label()}${q.dot?.() ? '，有没看过的' : ''}"><span class="pic">${q.art()}</span><b>${q.label()}</b>${q.dot?.() ? '<i class="dot"></i>' : ''}</button>`).join('');
    if (html === shown) return; shown = html; const box = $('#gate .slips'), k = document.activeElement?.dataset?.m; box.innerHTML = html; box.hidden = !L.length; box.style.setProperty('--n', L.length);
    for (const b of box.querySelectorAll('button')) b.onclick = () => { sound.play('page', null, 0.4); list.find((q) => q.id === b.dataset.m)?.go(); };
    if (k) box.querySelector(`[data-m="${k}"]`)?.focus({ preventScroll: true }); measure();
  }
  // 窝已经画出来了：字写上，纸签挂上。按钮不等字写完，一出来就能点
  function open() {
    const hello = sim.hello(home.home.pets); el = document.createElement('div'); el.className = 'go';
    el.innerHTML = `<button id="enter" class="main">${hello.button}</button><nav class="slips" aria-label="${MENU.label}" hidden></nav><div class="tools"><button id="hush" class="cream round">${ICONS.sound}</button><button id="prefs" class="cream round" title="设置" aria-label="设置">${ICONS.gear}</button></div>`;
    const show = () => { if (!gate.classList.contains('gone')) up(sim.state.steps > 0 || act.brief()); }, late = globalThis.__bar?.(2, show); gate.append(el); $('#startup').removeAttribute('role'); $('#enter').onclick = () => { sound.play('place', null, 0.3); act.enter(); }; $('#hush').onclick = act.setQuiet; $('#prefs').onclick = act.settings; el.onkeydown = steer;
    if (home.home.ambient) home.home.ambient.next = 1.4; // 过一会儿吹进来一阵风，灯和布跟着晃一晃
    if (late) { draw(); measure(); } else show(); // 小鼠还差几步进门：等它进去、画淡完了，字和按钮再出来，不叠在一起
  }
  // 从设置里回来，或者刚打开
  function up(quick) {
    gate.hidden = false; gate.inert = false; tell(sim.hello(home.home.pets).line); $('#enter').textContent = sim.hello(home.home.pets).button; draw();
    gate.classList.remove('gone', 'ready'); void gate.offsetWidth; gate.classList.add('ready'); ink(quick ? 0.55 : 1.3); measure(); $('#enter').focus({ preventScroll: true });
  }
  // 标题：先是铅笔印，再一笔一笔描上去
  let drying = 0;
  function ink(secs) {
    clearTimeout(drying); const h = gate.querySelector('h1'); h.querySelectorAll('.wet').forEach((e) => e.remove()); h.classList.remove('dry');
    const dry = () => { h.classList.add('dry'); h.querySelectorAll('.wet').forEach((e) => e.remove()); }; if (ui.calm) return dry();
    const parts = [...h.querySelectorAll('svg > g')], n = h.querySelectorAll('path').length; let k = 0;
    for (const w of parts) { const c = w.cloneNode(true); c.classList.add('wet'); for (const p of c.querySelectorAll('path')) { p.setAttribute('pathLength', 1); p.style.animationDelay = `${((k++ / n) * secs).toFixed(3)}s`; p.style.animationDuration = `${max(0.09, (secs / n) * 2.2).toFixed(3)}s`; } w.parentNode.append(c); }
    drying = setTimeout(dry, secs * 1000 + 260);
  }
  function tell(t) { if (line === t) return; line = t; ui.text('#startup', t); if (el) measure(); }
  function down() { root.classList.add('landing'); setTimeout(() => root.classList.remove('landing'), 1300); gate.classList.add('gone'); gate.inert = true; clearTimeout(drying); setTimeout(() => { if (gate.classList.contains('gone')) gate.hidden = true; }, 700); }
  // 字和纸签占了哪几边，窝就摆在剩下的地方
  function measure() {
    if (!el || !home.home || gate.hidden) return; const w = innerWidth, h = innerHeight, tall = w / h < 0.85, a = $('#startup').getBoundingClientRect(), b = el.getBoundingClientRect(), t = gate.querySelector('h1').getBoundingClientRect(); if (!b.width) return;
    const H = home.home, { flat } = H, pad = tall ? { t: flat ? max(a.bottom + h * 0.11, h * 0.4) : a.bottom + h * 0.012, r: w * 0.02, b: h - b.top + h * (flat ? 0.012 : 0.04), l: w * 0.02 } : { t: flat ? t.bottom + h * (h < 550 ? 0 : 0.09) : h * (h < 550 ? 0.04 : 0.09), r: w * 0.03, b: h * 0.05, l: max(b.right + w * 0.02, w * (flat ? 0.2 : 0.35)) };
    H.sill = flat || !H.room?.house?.root ? pad : below(H, pad, a, w, h, tall);
  }
  // 房顶、树冠别钻到字底下：镜头来回晃的几个样子都照一遍，碰着了就再往下让一点
  function below(H, pad, a, w, h, tall) {
    const key = `${H.type}${H.lvs}`; if (roof.key !== key || roof.root !== H.room.house.root) roof = { key, root: H.room.house.root, line: outline(H.room.house.root) };
    const v = houseView(H.plan, H.lvs, tall ? 'window' : 'house', null, w, h), shots = [-0.2, 0, 0.2].map((d) => ({ ...v, az: v.az + d, el: v.el + 0.03, zoom: 1.06 }));
    const words = tall ? [[w, a.bottom + 5]] : [...[...gate.querySelectorAll('h1 svg')].map((e) => { const r = e.getBoundingClientRect(); return [r.right + 14, r.bottom + 6]; }), [a.right + 10, a.bottom + 5], [w, 5]];
    return clear(roof.line, shots, (q, p) => H.framing(q, p, w, h), pad, words, H.camera.fov, w, h);
  }
  // 方向键在几个按钮之间走
  function steer(e) {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const L = [...el.querySelectorAll('button')], i = L.indexOf(document.activeElement); L[(i + d + L.length) % L.length]?.focus({ preventScroll: true }); e.preventDefault(); e.stopPropagation();
  }

  // —— 手指过去，挨着的那只抬头看看 ——
  function near(x, y) {
    const H = home.home, t = performance.now(); if (t < at) return; at = t + 120; let best = null, bd = 90;
    for (const p of H.pets) { if (!p.rig.group.visible || p.inside || p.asleep) continue; const r = H.headRect(p), d = r && hypot(r.x + r.w / 2 - x, r.y + r.h / 2 - y); if (d < bd && t > (seen.get(p) || 0)) { bd = d; best = p; } }
    if (!best) return; seen.set(best, t + 2600); const e = H.eye(); best.hear(e.x, e.z, e.y - best.y0, 0.04, 1.7); best.rig.sniff = 1;
  }
  // 返回 'enter'：点了一下窝，进门；'book'：点的是桌上摊开的那本
  function point(type, e) {
    const { clientX: x, clientY: y } = e; if (bye) { if (type === 'down') wake(); return; }
    if (type === 'move' || type === 'down') near(x, y);
    if (type === 'down') { hold = [x, y]; home.home.ambient?.touch(null, x, y); } else if (type === 'up' && hold) { const d = hypot(x - hold[0], y - hold[1]); hold = null; if (d < 12) return home.home.desk?.at?.(x, y) === 'guidebook' && !sim.hello().fresh ? 'book' : 'enter'; } else if (type === 'cancel') hold = null;
  }

  // —— 关灯 ——
  // direct：从设置里直接来的，标题和按钮就不露一面了
  function night(direct) {
    if (bye) return; gate.classList.toggle('mute', !!direct); const ok = act.save(), n = document.createElement('section'); n.id = 'bye'; n.tabIndex = -1; n.setAttribute('role', 'status');
    const secs = home.home.tuckIn(act.brief()), W = write(BYE.word, { secs: ui.calm ? 0.01 : 0.9 }); root.classList.add('bye'); gate.inert = true; root.append(n);
    sound.sleep(true); bye = { n, at: 0, timer: setTimeout(told, ui.calm ? 0 : max(0, secs - 0.5) * 1000), told: false }; n.focus({ preventScroll: true });
    function told() { if (!bye || bye.told) return; bye.told = true; bye.at = performance.now(); clearTimeout(bye.timer); n.innerHTML = `<div class="word">${W.html}</div><p>${ok ? BYE.saved : BYE.lost}</p><button class="cream">${BYE.stay}</button>`; const b = n.querySelector('button'); b.onclick = wake; if (document.documentElement.dataset.keys) b.focus({ preventScroll: true }); }
    bye.say = told;
  }
  // 头一下：灯快快关好；再一下：灯亮回来。字刚写上那一秒里连着点的不算，不然晚安还没看见就亮了
  function wake() {
    if (!bye) return; if (!bye.told) { home.home.hushNow(); bye.say(); return; }
    if (performance.now() - bye.at < 1100) return;
    const { n } = bye; bye = null; sound.sleep(false); home.home.wakeUp(); root.classList.remove('bye'); gate.classList.remove('mute'); gate.inert = false; n.classList.add('off'); setTimeout(() => n.remove(), 400); shown = ''; draw(); $('#enter').focus({ preventScroll: true });
  }

  return {
    add, open, up, down, point, night, wake, measure, draw, get on() { return !!el; }, get bye() { return !!bye; },
    // 每两秒看一眼：那句话换一换，新有的纸签挂上
    beat() { if (!el || bye) return; if ((said += 2) > 8) { said = 0; tell(sim.hello(home.home.pets).line); } draw(); },
  };
}
