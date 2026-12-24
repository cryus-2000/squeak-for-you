// 下面那几块：上一行（在哪儿）、下一行（做什么）、从上头铺开的那块布。
// 这里只管摆、开合、键盘和大小；点了以后做什么，由各个画面自己说
import { ICONS } from '../icons.js';
import { typing } from './keys.js';

const { abs, max, min } = Math;
// 屏幕算哪一类。整个界面只在这儿算，样式只认 #loft 上的这几个类
export const sizeOf = (w, h) => (w / h < 0.85 ? 'tall' : h < 550 ? 'low' : w >= 1280 && h >= 600 ? 'wide roomy' : 'wide');

// —— 部件 ——  都是返回一段 HTML；data-do 是点了以后报上来的名字
const pic = (q) => q.art || ICONS[q.icon] || '', dot = (on) => (on ? '<span class="dot"></span>' : ''), off = (q) => (q.off ? ' aria-disabled="true"' : '');
// 一格。meter：图标旁的三根小柱 [0-1]；on 正用着；apart 前面隔一道；bar 底下一条进度；tray 点了铺开哪块布
export const Tile = (q) => `<button class="tile${q.apart ? ' apart' : ''}${q.cls ? ` ${q.cls}` : ''}" data-do="${q.id}"${q.tray ? ` data-tray="${q.tray}" aria-expanded="false"` : ''}${q.on === undefined ? '' : ` aria-pressed="${!!q.on}"`}${off(q)} aria-label="${q.say || q.label}${q.dot ? '，有没看过的' : ''}"><span class="pic">${pic(q)}${q.meter ? `<i class="meter">${q.meter.map((v) => `<i${v < 0.3 ? ' class="few"' : ''} style="--v:${max(0.08, v).toFixed(2)}"></i>`).join('')}</i>` : ''}${dot(q.dot)}</span><b>${q.label}</b>${q.small ? `<small>${q.small}</small>` : ''}${q.bar === undefined ? '' : `<i class="gauge" style="--v:${q.bar.toFixed(2)}"></i>`}</button>`;
// 横着的一格：图标在左，两行字在右，底下一条
export const Cell = (q) => `<button class="cell${q.few ? ' few' : ''}" data-do="${q.id}" aria-label="${q.say || q.label}">${pic(q)}<span><b>${q.label}</b><small>${q.small}</small></span><i class="gauge" style="--v:${max(0.03, q.bar).toFixed(2)}"></i></button>`;
export const Cells = (list) => `<div class="cells">${list.join('')}</div>`;
// 布底下的一行话。有 id 整行能点；act 是末尾带下划线的动词，自己一个名字
export const Strap = (q) => { const t = `${pic(q)}<b>${q.label}</b><span>${q.text || ''}</span>${q.bar === undefined ? '' : `<i class="gauge" style="--v:${q.bar.toFixed(2)}"></i>`}`; return `<div class="strap">${q.id ? `<button data-do="${q.id}" aria-label="${q.say || `${q.label}，${q.text || ''}`}">${t}</button>` : `<p>${t}</p>`}${q.act ? `<button class="verb" data-do="${q.act.id}"><u>${q.act.label}</u></button>` : ''}</div>`; };
// 大按钮。short：竖屏只写这几个字；tone soft 是浅色的
export const Main = (q) => `${q.art || (q.icon ? ICONS[q.icon] : '')}<span class="full">${q.label}</span><span class="short">${q.short || q.label}</span>`;
export const Chip = (q) => `<button class="chip" data-do="${q.id}" data-tray="${q.tray}" aria-expanded="false" aria-label="${q.say || q.label}">${pic(q)}<b>${q.label}</b>${ICONS.up}</button>`;
// 货架：一排分类（只有一类就不写）、一行提示、横着划的卡片
export const Shelf = (q) => `<div class="stall">${q.tabs || q.seeds !== undefined ? `<div class="kinds" role="tablist">${(q.tabs || []).map((t) => `<button role="tab" data-do="${t.id}" aria-selected="${t.id === q.tab}">${t.label}</button>`).join('')}${q.seeds === undefined ? '' : `<span class="left">${ICONS.seed}<strong data-seeds>${q.seeds}</strong></span>`}</div>` : ''}${q.text ? `<p class="hint" role="status">${q.text}</p>` : ''}<div class="wares">${q.goods.join('')}</div></div>`;
export const Good = (q) => `<button class="ware${q.wide ? ' wide' : ''}${q.cls ? ` ${q.cls}` : ''}" data-do="${q.id}" aria-pressed="${!!q.on}"${off(q)}${q.say ? ` aria-label="${q.say}"` : ''}>${pic(q)}<b>${q.label}</b><small>${q.small || ''}</small></button>`;

export function createDock({ root, stage, changed = () => {} }) {
  const $ = (q) => root.querySelector(q), dock = $('#dock'), where = $('#where'), place = $('#place'), bar = $('#dock .board'), big = $('#dock .prime'), cloth = $('#dock .cloth'), inner = $('#dock .cloth > div');
  const trays = {}; let scene = '', items = [], main = null, up = null, now = '', pull = null, hushed = 0, paying = null, back = '', hit = null;

  // 变了才重画，重画了焦点还在原来那一样上
  function put(el, html) {
    if (el._html === html) return; const a = document.activeElement, k = el.contains(a) && a.dataset?.do; el._html = html; el.innerHTML = html;
    if (k) (find(el, k) || el.querySelector('button'))?.focus({ preventScroll: true });
  }
  const find = (el, k) => [...el.querySelectorAll('[data-do]')].find((b) => b.dataset.do === k);
  // 一格一格地换，别的格子不动：正按着的那一下不会丢
  function row(list) {
    const html = list.map(Tile); if (bar.children?.length !== html.length || !bar._list) { put(bar, html.join('')); bar._list = html; return; }
    html.forEach((t, k) => { if (bar._list[k] === t) return; const old = bar.children[k], had = old === document.activeElement; old.outerHTML = t; if (had) bar.children[k].focus({ preventScroll: true }); }); bar._list = html; bar._html = null;
  }

  // 手快连点两下：头一下换了画面、铺开了布，第二下正好落在刚冒出来的别的按钮上。半秒里、同一处、已经不是刚才那个了，就不算
  const which = (e) => { const b = e.target.closest?.('button,summary,a'); return !b ? e.target.id || '' : b === big ? `${scene} ${main?.label}` : [dock.contains(b) || where.contains(b) ? scene + (cloth.contains(b) ? now : '') : '', b.id || b.dataset.do || b.dataset.k || b.dataset.lv || b.dataset.pet || b.className, b.dataset.do || b.dataset.k ? '' : b.textContent].join(' '); };
  addEventListener('click', (e) => {
    if (!e.detail || !root.contains(e.target)) return; const t = e.timeStamp, id = which(e); // detail 是 0：键盘按的
    if (hit && t - hit.at < 500 && id !== hit.id && abs(e.clientX - hit.x) < 24 && abs(e.clientY - hit.y) < 24) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    hit = { at: t, id, x: e.clientX, y: e.clientY };
  }, true);

  // 摆上这个画面的下一行。items 最多四格：{ id, label, icon, tray 或 go, dot, meter, on }；q 是大按钮：{ label, short, art, tone, off, go, keep 按了不收布, pay 要付瓜子的那一样 }
  function show(name, list, q) {
    if (list.length > 4) throw new Error('下一行最多四格');
    if (scene !== name) { close(); scene = name; root.dataset.dock = name; }
    items = list; main = q; row(list); big.hidden = !q;
    if (q) { put(big, Main(q)); big.classList.toggle('soft', q.tone === 'soft'); big.setAttribute('aria-disabled', !!q.off); big.setAttribute('aria-label', q.say || q.label); }
    mark(); if (now) draw(); settle(q);
  }
  // 用键盘挑了要付的：焦点送到大按钮上，付完、不要了，再回到刚才那张卡片
  function settle(q) {
    const pay = q?.pay || null, a = document.activeElement; if (pay === paying) return; paying = pay;
    if (pay) { if (!q.off && document.documentElement.dataset.keys && inner.contains(a)) { back = a.dataset.do || ''; big.focus({ preventScroll: true }); } }
    else if (back) { const k = back; back = ''; if (a === big && now) (find(inner, k) || inner.querySelector('button'))?.focus({ preventScroll: true }); }
  }
  // 上一行左边那块。act(名字, 按钮)；swipe(±1) 左右划
  function top(html, act, swipe) { put(place, html); up = { act, swipe }; mark(); }

  // —— 布 ——  define(名字, { label, draw() 返回 HTML, act(名字, 按钮), hold 手里拿着东西时一直铺着, cls, from, leave 换成别的布之前做什么, gone 收起来或者换掉以后做什么, drawn(el) 每回画好以后, through 点外面收布的那一下照样算数 })
  const define = (id, t) => { trays[id] = t; };
  const from = () => trays[now]?.from || now; // from：布是从哪一格铺开的，不写就是同名的那格
  const anchor = () => [...root.querySelectorAll('#dock .board [data-tray], #where [data-tray]')].find((b) => b.dataset.tray === from());
  function mark() { for (const b of root.querySelectorAll('#dock .board [data-tray], #where [data-tray]')) b.setAttribute('aria-expanded', !!now && b.dataset.tray === from()); }
  // 重画的时候，货架划到哪儿还在哪儿
  function draw() { const w = inner.querySelector('.wares'), at = w && [w.scrollLeft, w.scrollTop]; put(inner, trays[now].draw()); const n = inner.querySelector('.wares'); if (at && n && n !== w) { n.scrollLeft = at[0]; n.scrollTop = at[1]; } trays[now].drawn?.(inner); }
  // 布比下一行窄，够不着最左边那格的时候，铺到和下一行一样宽
  function notch() { const a = anchor(); cloth.style.minWidth = ''; if (a && bar.contains(a)) { const c = cloth.getBoundingClientRect(), q = a.getBoundingClientRect(); if (q.left + q.width / 2 < c.left + 24) cloth.style.minWidth = `${bar.parentElement.offsetWidth}px`; }
    const r = cloth.getBoundingClientRect(), q = a?.getBoundingClientRect(); cloth.classList.toggle('notched', !!q && q.top >= r.bottom - 2); if (q) cloth.style.setProperty('--n', `${max(24, min(r.width - 24, q.left + q.width / 2 - r.left))}px`); }
  // keys：是用键盘打开的，焦点跟进去
  function open(id, keys) {
    const t = trays[id], was = trays[now]; if (!t) return; if (was && now !== id) { now = ''; was.leave?.(); was.gone?.(); } now = id; cloth.hidden = false; cloth.className = `cloth ${t.cls || ''}${t.hold ? ' hold' : ''}`; cloth.setAttribute('aria-label', t.label); root.classList.add('laid');
    inner._html = null; draw(); mark(); notch(); inner.querySelector('.wares [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (keys || document.documentElement.dataset.keys) { document.documentElement.dataset.keys = 1; inner.querySelector('button')?.focus({ preventScroll: true }); }
    changed();
  }
  function close() {
    if (!now) return false; const inside = cloth.contains(document.activeElement), a = anchor(), was = trays[now]; now = ''; cloth.hidden = true; root.classList.remove('laid'); mark();
    if (inside && document.documentElement.dataset.keys) { a?.focus({ preventScroll: true }); if (document.activeElement !== a) stage?.focus({ preventScroll: true }); } was.gone?.(); changed(); return true;
  }
  const toggle = (id, keys) => (now === id ? close() : open(id, keys));

  function press(id, keys) { const q = items.find((t) => t.id === id); if (!q || q.off) return; if (q.tray) toggle(q.tray, keys); else { if (keys) document.documentElement.dataset.keys = 1; if (!trays[now]?.hold) close(); q.go(); } }
  dock.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    if (b === big) { if (!main.keep) close(); return main.go(); } // keep：布自己接着用，别收
    if (bar.contains(b)) press(b.dataset.do); else if (b.dataset.do && now) trays[now].act?.(b.dataset.do, b);
  });
  place.addEventListener('click', (e) => { if (performance.now() < hushed) return; const b = e.target.closest('[data-do]'); if (!b || !up) return; if (b.dataset.tray) toggle(b.dataset.tray); else { close(); up.act(b.dataset.do, b); } });
  place.addEventListener('pointerdown', (e) => { pull = up?.swipe && e.target.closest('.chip') ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
  addEventListener('pointerup', (e) => { const p = pull; if (!p || p.id !== e.pointerId) return; pull = null; const dx = e.clientX - p.x; if (abs(dx) < 34 || abs(dx) < abs(e.clientY - p.y) * 1.5) return; hushed = performance.now() + 60; close(); up.swipe(dx < 0 ? 1 : -1); });

  // —— 键盘 ——  Z X C V 是下一行从左到右；方向键在一块里挪；Esc 先收布
  const there = () => getComputedStyle(dock).display !== 'none';
  function key(e) {
    if (e.type !== 'keydown' || typing(e)) return false;
    if (e.key === 'Escape') return now && !trays[now].hold ? close() : false;
    const k = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(e.code); if (k >= 0) { if (!there() || e.repeat) return false; if (items[k]) press(items[k].id, true); return !!items[k]; }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key], box = step && e.target.closest?.('.cloth,.barline,#where'); if (!box || e.target.type === 'range') return false;
    const L = [...box.querySelectorAll('button')].filter((b) => b.offsetParent), at = L.indexOf(e.target); if (at < 0) return false; L[(at + step + L.length) % L.length].focus({ preventScroll: false }); return true;
  }
  return {
    show, top, define, open, close, toggle, key, press,
    // 窝里点了一下：布开着就先收布，这一下到此为止
    shut: () => { const t = trays[now]; return !!t && !t.hold && close() && !t.through; },
    refresh() { if (now) draw(); }, fit() { if (now) notch(); },
    tile: (id) => find(bar, id), item: (id) => (now ? find(inner, id) : null), get big() { return big; }, get tray() { return now; }, get scene() { return scene; },
  };
}
