// 再接一只：挑花色、耳朵、毛、脾气，取名字。样子用特写那副身子现画，画布整个借到小窗里，一次只有一处在用。
// 挑的时候什么都不存，关掉、刷新都不花瓜子；点了最后那一下才扣，扣和到家是同一笔（sim.adopt）
import { DRAFT, NAME_MAX, TRAITS, checkName, makePet, setDraft } from '../own.js';
import { OWN_SAY as T } from '../sim/copy.js';
import { ICONS, portrait } from '../icons.js';

export function createAdopt({ renderer, canvas, sim, sound, ui, home, close, lend }) {
  const { $ } = ui, box = $('#pickBox'), slot = $('#pickBox .slot'), body = $('#pickBox .choose'), deal = $('#pickBox .deal'), input = $('#pickName'), view = $('#pickTurn');
  const first = () => Object.fromEntries(Object.entries(TRAITS).map(([k, t]) => [k, Object.keys(t)[0]]));
  const closeup = close.closeup;
  let draft = first(), names = [], on = false, sure = false, touched = false, ask = 0, still = null;

  // —— 借画布，还画布 ——
  const painted = () => new Promise((r) => { const t = setTimeout(r, 250); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
  function borrow() {
    // 小窝停在这一刻：先拍一张垫在后面
    renderer.render(home.home.scene, home.home.camera);
    still = document.createElement('canvas'); still.id = 'still'; still.width = canvas.width; still.height = canvas.height; still.setAttribute('aria-hidden', 'true');
    still.getContext('2d')?.drawImage(canvas, 0, 0);
    home.stop(); on = true; canvas.after(still); slot.append(canvas); canvas.tabIndex = -1; canvas.setAttribute('aria-label', T.look);
    // 桌上收干净：没有布置，没有瓜子罐和掉的渣，抱去特写的时候再摆回来（closeview 的 start）
    lend(true); setDraft(draft); closeup.jar.hide(true); closeup.crumbs.load(''); closeup.setPet(DRAFT); closeup.setDecor(null); light(); turn(); closeup.start(); slot.classList.add('live');
  }
  function leave() {
    ask++; sure = false; slot.classList.remove('live'); if (!on) return; on = false;
    closeup.stop(); closeup.setView(0); still.before(canvas); canvas.tabIndex = 0;
    lend(false); home.start(); renderer.render(home.home.scene, home.home.camera); still.remove(); still = null;
  }
  const fit = () => { if (on) closeup.resize(slot.clientWidth, slot.clientHeight); };
  const light = () => { if (on) closeup.setLight(ui.isNight()); };
  const turn = () => { closeup.setView(view.value / 100); view.setAttribute('aria-valuetext', view.value === '0' ? '正面' : `${view.value < 0 ? '向左' : '向右'}${Math.round((Math.abs(view.value) * 1.8) / Math.PI)} 度`); };

  async function open() {
    if (on || box.open || ui.moving || ui.view !== 'home' || home.editing || ui.scenes.on) return;
    const a = sim.adoption(); if (!a || a.full) return;
    if (home.fresh) return ui.note('我们先认识一下刚来的这只吧。', 0, 1);
    if (home.home.key !== 'rats') { await ui.visitHome('rats'); if (home.home.key !== 'rats' || box.open) return; }
    if (!names.length) names = sim.suggest(); sure = touched = false; view.value = '0'; box.scrollTop = 0;
    draw(); ui.seeds(); ui.show('#pickBox', leave);
    const me = ++ask; await painted(); if (me !== ask || !box.open || on) return; // 头一回要把身子做出来，先让小窗露面
    try { borrow(); } catch (e) { console.error(e); box.close(); leave(); }
  }

  // —— 小窗里的字和按钮 ——
  const group = (k, html) => `<h3 id="pick-${k}">${T[k]}</h3><div class="opts ${k}" role="group" aria-labelledby="pick-${k}">${html}</div>`;
  const opt = (k, v, inner) => `<button data-pick="${k}:${v}" aria-pressed="${draft[k] === v}">${inner}</button>`;
  const face = (o) => `<span class="portrait">${portrait(makePet({ name: '', ...draft, ...o }), 12)}</span>`;
  function draw() {
    const at = body.contains(document.activeElement) ? document.activeElement.dataset.pick : '';
    body.innerHTML = Object.entries(TRAITS).map(([k, t]) => group(k, Object.entries(t).map(([v, o]) => opt(k, v, k === 'mood' || k === 'fur' ? `<b>${o.name}</b><small>${o.say}</small>` : `${face({ [k]: v })}<b>${o.name}</b>`)).join(''))).join('');
    if (at) body.querySelector(`[data-pick="${at}"]`)?.focus({ preventScroll: true });
    $('#pickNames').innerHTML = names.map((n) => `<button data-name="${n}" aria-pressed="${n === input.value.trim()}">${n}</button>`).join('') + `<button data-more>${T.other}</button>`;
    drawDeal();
  }
  function drawDeal(why = '') {
    const a = sim.adoption(); if (!a || a.full) return;
    const c = checkName(input.value), shut = home.home.shut, act = { arrange: T.arrange, unfold: T.unfoldDo, home: shut ? T.arrange : T.home };
    const bad = why || (touched && !c.ok ? c.why : ''); ui.text('#pickBad', bad); input.setAttribute('aria-invalid', !!bad);
    const held = deal.contains(document.activeElement);
    deal.innerHTML = a.need.length ? `<ul class="need">${a.need.map((q) => `<li><span>${q.key === 'floors' && shut ? T.shut : q.text}</span>${q.do ? `<button data-do="${q.do === 'home' && shut ? 'arrange' : q.do}">${act[q.do]}</button>` : ''}</li>`).join('')}</ul>`
      : sure ? `<p>${T.sure}</p><div class="acts"><button data-do="back">${T.back}</button><button class="main" data-do="yes">${T.yes.replace('{a}', c.name)}</button></div>`
        : `<div class="acts"><button class="main" data-do="go">${ICONS.seed}${T.go.replace('{n}', a.price)}</button></div>`;
    if (held) deal.querySelector('.main')?.focus({ preventScroll: true });
  }
  function confirm() {
    const c = checkName(input.value); touched = true; if (!c.ok) { sure = false; drawDeal(); return; }
    const a = sim.adoption(); if (!a?.ok) { sure = false; return drawDeal(); }
    leave(); const r = ui.adopt({ ...draft, name: c.name }); // 先还画布，过场在窝里演
    if (!r.ok) { box.close(); return ui.note(r.why, 0, 1); }
    draft = first(); names = []; input.value = ''; box.close();
  }

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]'); if (!b) return; const [k, v] = b.dataset.pick.split(':'); if (draft[k] === v) return;
    draft[k] = v; sure = false; draw(); if (on) { setDraft(draft); closeup.setPet(DRAFT); }
  });
  $('#pickNames').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.name) { input.value = b.dataset.name; touched = true; } else { const was = new Set(names); names = [...sim.suggest(99).filter((n) => !was.has(n)), ...was].slice(0, 4); }
    sure = false; draw(); (b.dataset.name ? $(`#pickNames [data-name="${b.dataset.name}"]`) : $('#pickNames [data-more]'))?.focus({ preventScroll: true });
  });
  const typed = () => { sure = false; for (const b of $('#pickNames').querySelectorAll('[data-name]')) b.setAttribute('aria-pressed', b.dataset.name === input.value.trim()); drawDeal(); };
  input.addEventListener('input', (e) => { if (!e.isComposing) { touched = true; typed(); } }); input.addEventListener('compositionend', () => { touched = true; typed(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); input.blur(); } });
  view.addEventListener('input', turn);
  deal.addEventListener('click', (e) => {
    const k = e.target.closest('[data-do]')?.dataset.do; if (!k) return;
    if (k === 'go') { touched = true; const ok = checkName(input.value).ok; sure = ok; drawDeal(); if (!ok) { input.scrollIntoView({ block: 'center' }); input.focus({ preventScroll: true }); } }
    else if (k === 'back') { sure = false; drawDeal(); } else if (k === 'yes') confirm();
    else { box.close(); leave(); if (k === 'arrange') home.edit(true); else if (k === 'unfold') home.unfold(); }
  });
  input.maxLength = NAME_MAX * 4; // 真正按字数算的在 checkName，这里只防整段粘进来

  return { open, fit, light, get on() { return on; }, refresh() { if (box.open && !sure) drawDeal(); } };
}
