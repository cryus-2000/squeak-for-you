// 图鉴：一本自己缝的养鼠小册子。宽的地方摊开两页，手机上一页一页翻。字从 sim.book() 来，这里只管怎么摆、怎么翻
import { PETS } from '../pets.js';
import { OWN_SAY } from '../sim/copy.js';
import { SKETCH, shade } from '../icons.js';
import { dots, face } from './markup.js';

const { max, min, abs, floor } = Math;
const SECS = ['pets', 'habits', 'care'];
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const paras = (a) => a.map((t) => `<p>${esc(t)}</p>`).join('');

export function createAlbum({ ui, sim, sound }) {
  const { $ } = ui, box = $('#album'), L = $('#album .page.l'), R = $('#album .page.r'), spread = $('#album .spread');
  const roomy = matchMedia('(min-width:740px)');
  let book = null, sec = 'pets', at = -1, turning = 0, renaming = -1, oops = ''; // at：第几张，-1 是目录；renaming：正在给谁改名

  const opened = () => book.habits.filter((h) => h.open);
  // 这一章有几张。它们一只占一张（左右两页），别的一条一页，宽的时候两条拼一张
  const items = () => (sec === 'pets' ? book.pets.filter((p) => p.here) : sec === 'habits' ? opened() : book.care);
  const per = () => (roomy.matches && sec !== 'pets' ? 2 : 1), count = () => Math.ceil(items().length / per());

  // —— 目录 ——
  const sources = () => `<details class="from"><summary>${book.words.sources}</summary><ol>${book.sources.map((s) => `<li><span class="n">[${s.n}]</span><div><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.text)}<u>${esc(s.link)}</u></a><small>${esc(s.note)}</small></div></li>`).join('')}</ol></details>`;
  const halves = (list) => { const k = Math.ceil(list.length / 2); return [list.slice(0, k), list.slice(k)]; };
  const TOC = {
    pets() {
      // 没到的都排在后面，长一个样，看不出是谁
      const all = [...book.pets.filter((p) => p.here), ...book.pets.filter((p) => !p.here)], n = items().length;
      const slot = (p) => (p.here ? `<button class="snap" data-open="${p.i}" style="--c:${PETS[p.i].coat}">${face(p.i)}<b>${p.name}</b></button>` : `<div class="snap none"><span class="portrait">${shade(false)}</span><small>${p.text}</small></div>`);
      return [n < all.length ? `来了 ${n} 只，后面的页先空着。` : '都到齐了，一只一页。', halves(all.map(slot)), 'snaps'];
    },
    habits() {
      const all = [...book.habits.filter((h) => !h.later), ...book.habits.filter((h) => h.later)];
      const slot = (h) => (h.open ? `<button class="slip" data-open="${h.key}">${SKETCH[h.key]}<b>${h.title}</b>${h.fresh ? '<i class="new">新</i>' : ''}</button>` : `<div class="slip none">${SKETCH[h.key]}<small>${h.when}</small></div>`);
      return [book.open < book.total ? `看见它们做了什么，那一页就会上色。${book.open ? `翻开了 ${book.open} 页。` : ''}` : `${book.total} 页都翻开了。`, halves(all.map(slot)), 'slips'];
    },
    care: () => ['真要养的时候用得上。', halves(book.care.map((c, k) => `<button class="entry" data-open="${c.key}"><b>${c.title}</b><i></i><small>${k + 1}</small></button>`)), 'entries'],
  };
  function toc() {
    const [say, [a, b], name] = TOC[sec](), head = `<h3>${book.words.tabs[SECS.indexOf(sec)]}</h3><p class="lead">${say}</p>`;
    return roomy.matches ? [`${head}<div class="${name}">${a.join('')}</div>`, `<div class="${name}">${b.join('')}</div>${sources()}`] : [`${head}<div class="${name}">${a.join('')}${b.join('')}</div>${sources()}`];
  }

  // —— 一张一张 ——
  // 自己接回家的可以改名
  const naming = (p) => (!PETS[p.i].own ? '' : renaming === p.i ? `<form class="rename"><input type="text" aria-label="${OWN_SAY.name}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" maxlength="24" value="${esc(p.name)}"><button class="main">${OWN_SAY.save}</button><button type="button" data-rename="-1">${OWN_SAY.cancel}</button><small role="status">${esc(oops)}</small></form>` : `<button class="rename" data-rename="${p.i}">${OWN_SAY.rename}</button>`);
  function pet(p) {
    const known = p.likes.filter((l) => l.known), next = p.likes.find((l) => !l.known);
    const top = `<div class="me"><div class="photo" style="--c:${PETS[p.i].coat}">${face(p.i)}</div><div><h3>${p.name}<small>${p.type}</small></h3><p class="trait">${p.trait}。</p></div></div>${naming(p)}
      <div class="facts"><p><span>${p.bond.title}</span>${dots(p.bond)}</p><p><span>体重</span>${p.weight}</p></div>`;
    const likes = `<div class="fond"><h4>慢慢发现的</h4><ul class="likes">${known.map((l) => `<li>${esc(l.text)}</li>`).join('')}${next ? `<li class="dim">${next.text}</li>` : ''}</ul></div>`;
    const go = `<button class="main pat" data-pat="${p.i}">摸摸${p.name}</button>`, know = `<h4>怎么认</h4><p>${esc(p.spot)}</p><h4>翻资料看到的</h4>${paras(p.facts)}`;
    return roomy.matches ? [`${top}${likes}${go}`, `<div class="ruled">${know}</div>`] : [`${top}<div class="ruled">${know}</div>${likes}${go}`];
  }
  const day = (d) => { const [, m, n] = d.split('-'); return `${+m} 月 ${+n} 日`; };
  const habit = (h) => `<article class="habit"><div class="art">${SKETCH[h.key]}</div><h3>${h.title}</h3><p>${esc(h.text)}</p><p class="by">${face(h.pet)}<span>${h.day ? `${day(h.day)}，` : ''}在${h.by}那儿看到的</span></p></article>`;
  const care = (c) => `<article class="care"><h3>${c.title}</h3>${paras(c.text)}${c.game ? `<div class="memo"><b>${book.words.game}</b>${esc(c.game)}</div>` : ''}</article>`;
  // 右边那页空着的时候：画张铅笔稿，说说下一页什么时候能看到
  function blank() { const h = sec === 'habits' && (book.habits.find((q) => !q.open && !q.later) || book.habits.find((q) => !q.open)); return h ? `<article class="habit pencil"><div class="art">${SKETCH[h.key]}</div><h3>${book.words.shut}</h3><p>${h.when}</p></article>` : ''; }
  function pages() {
    if (at < 0) return toc();
    const n = per(), some = items().slice(at * n, at * n + n);
    if (sec === 'pets') return pet(some[0]);
    if (sec === 'habits') for (const h of some) if (sim.readPage(h.key)) h.fresh = false;
    const html = some.map(sec === 'habits' ? habit : care); return n > 1 && html.length < 2 ? [...html, blank()] : html;
  }

  function draw() {
    at = max(-1, min(count() - 1, at));
    const [l, r = ''] = pages(), held = document.activeElement, inside = spread.contains(held);
    for (const [e, html] of [[L, l], [R, r]]) { e.innerHTML = html; e.scrollTop = 0; e.classList.toggle('contents', at < 0); }
    R.hidden = !roomy.matches; box.dataset.sec = sec;
    box.querySelectorAll('[data-sec]').forEach((b) => { const on = b.dataset.sec === sec; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $('#album .prev').disabled = at < 0; $('#album .fwd').disabled = at >= count() - 1; $('#album .toc').hidden = at < 0;
    ui.text('#album .where', at < 0 ? '' : `${at + 1} / ${count()}`);
    if (inside && !spread.contains(document.activeElement)) spread.focus({ preventScroll: true });
    more();
  }
  // 底下还有字的时候，页脚淡一点
  function more() { for (const e of [L, R]) e.classList.toggle('more', e.scrollHeight - e.clientHeight - e.scrollTop > 36); }

  // —— 翻页 ——  旧的那页压在上面掀过去，底下已经是新的了
  function settle() { clearTimeout(turning); turning = 0; spread.querySelectorAll('.leaf,.under').forEach((e) => e.remove()); }
  function copy(e, cls) { const c = document.createElement('div'); c.className = `page ${cls}${e.classList.contains('contents') ? ' contents' : ''}`; c.innerHTML = e.innerHTML; c._top = e.scrollTop; return c; }
  function turn(dir, change) {
    settle(); renaming = -1; const wide = roomy.matches, old = [copy(L, ''), copy(R, '')];
    change(); draw(); sound.play('page', null, 0.6);
    if (ui.calm) return;
    const fresh = [copy(L, ''), copy(R, '')], leaf = document.createElement('div'), under = document.createElement('div');
    leaf.className = `leaf ${dir > 0 ? 'on' : 'back'}`; under.className = `under ${wide ? (dir > 0 ? 'l' : 'r') : ''}`;
    const [front, rear, still] = wide ? (dir > 0 ? [old[1], fresh[0], old[0]] : [old[0], fresh[1], old[1]]) : dir > 0 ? [old[0], null, null] : [fresh[0], null, old[0]];
    front.classList.add('front'); leaf.append(front); if (rear) { rear.classList.add('rear'); leaf.append(rear); }
    if (still) { under.append(still); spread.append(under); } spread.append(leaf);
    for (const e of [leaf, under]) { e.inert = true; e.setAttribute('aria-hidden', 'true'); }
    for (const e of [front, still]) if (e) e.scrollTop = e._top;
    turning = setTimeout(settle, wide ? 560 : 360);
  }
  const step = (d) => { const n = at + d; if (n >= -1 && n < count()) turn(d, () => { at = n; }); };
  const where = (key) => floor(items().findIndex((q) => String(q.key ?? q.i) === String(key)) / per());
  const go = (s, key) => turn(SECS.indexOf(s) < SECS.indexOf(sec) || (s === sec && key === undefined) ? -1 : 1, () => { sec = s; at = key === undefined ? -1 : where(key); });

  // 从别处翻开：哪一章，要不要直接翻到某一页
  function open(s = sec, key) {
    settle(); renaming = -1; book = sim.book(); sec = s; at = key === undefined ? -1 : max(-1, where(key));
    draw(); ui.show('#album', settle); requestAnimationFrame(more);
  }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sec) { if (b.dataset.sec !== sec || at >= 0) go(b.dataset.sec); }
    else if (b.dataset.open) go(sec, b.dataset.open);
    else if (b.dataset.rename) { renaming = +b.dataset.rename; oops = ''; const i = items()[at].i; draw(); const f = L.querySelector('.rename input') || L.querySelector(`[data-rename="${i}"]`); f?.focus({ preventScroll: true }); f?.select?.(); }
    else if (b.dataset.pat) { box.close(); ui.toClose(+b.dataset.pat); }
    else if (b.className.includes('prev')) step(-1); else if (b.className.includes('fwd')) step(1); else if (b.className.includes('toc')) go(sec);
  });
  box.addEventListener('submit', (e) => {
    e.preventDefault(); const v = e.target.querySelector('input').value, r = v.trim() === PETS[renaming].name ? { ok: true } : sim.rename(renaming, v); oops = r.ok ? '' : r.why;
    if (r.ok) { if (r.name) ui.renamed(r.name); renaming = -1; book = sim.book(); draw(); return L.querySelector('[data-rename]')?.focus({ preventScroll: true }); }
    draw(); const f = L.querySelector('.rename input'); f.value = v; f.focus({ preventScroll: true });
  });
  box.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); renaming = -1; draw(); } return; }
    const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key]; if (!d) return; e.preventDefault();
    if (e.target.dataset?.sec) { const s = SECS[(SECS.indexOf(sec) + d + 3) % 3]; go(s); box.querySelector(`[data-sec="${s}"]`).focus(); } else step(d);
  });
  // 手指横着一划也能翻
  let from = null;
  spread.addEventListener('pointerdown', (e) => { from = e.pointerType === 'mouse' || !e.isPrimary ? null : [e.clientX, e.clientY]; });
  spread.addEventListener('pointerup', (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (abs(dx) > 46 && abs(dx) > abs(dy) * 1.6) step(dx < 0 ? 1 : -1); });
  spread.addEventListener('pointercancel', () => { from = null; });
  for (const e of [L, R]) e.addEventListener('scroll', more, { passive: true });
  spread.addEventListener('toggle', (e) => { const p = e.target.closest('.page'); if (e.target.open && p) p.scrollTop += e.target.getBoundingClientRect().top - p.getBoundingClientRect().top - 14; more(); }, true);
  // 手机转个方向，留在原来那一页
  roomy.addEventListener('change', () => { if (!box.open) return; settle(); const n = roomy.matches && sec !== 'pets' ? 2 : 1, o = sec === 'pets' ? 1 : 3 - n; if (at >= 0) at = floor((at * o) / n); draw(); });

  return { open };
}
