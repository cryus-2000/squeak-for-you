// 布置小窝的货架：分类、款式、整套、随手一搭、撤回、先看后换。
// 摆放本身（拖、转、腾地方、收进木箱）还在 homeview.js；这里管“长什么样”和货架上画什么。
// 点一下就先换给你看：已经有的当场换好存下，没有的等点了“用 N 颗瓜子换”才算，走开就还原。
import { PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { catOf, itemOf, styleKey } from '../sim/styles.js';
import { restyle } from '../home/dress.js';
import { noticeNew } from '../home/notice.js';
import { houseView } from '../home/house.js';
import { cottage } from './swatch.js';

const { max, random } = Math;
export const TONE = { wood: '原木色', cream: '奶油色', sage: '豆绿色', berry: '草莓色', sky: '雾蓝色', snow: '雪天' };
// 添了东西，等在外出包里的那几只的反应。先写句子，再填名字
const PEEK = ['{a}从外出包里伸着脖子看。', '{a}扒着外出包往这边闻。', '{a}已经想进去踩踩了。', '{a}看了一眼，接着洗脸。', '{a}鼻子动个不停。'];
// 够几样是这个颜色才敢这么说，不够就不提颜色
export const called = (slots, picks, tone, least) => (slots.filter(({ type, of }, i) => { const q = itemOf(type, of, picks[i]); return (tone === 'wood' || q !== itemOf(type, of)) && q.tone.split(' ').includes(tone); }).length >= least ? `${TONE[tone]}的` : '');
export const priceOf = (c) => (c.use ? '用着' : c.owned ? '有了' : c.locked ? '还没送到' : c.cost ? `${c.cost} 颗` : '白送');

// host：homeview 借给这里用的几样。home() 当前的窝；say(文字, 谁的脸) 说一句；ask(按钮上的字, 点了做什么)；busily；pick/pull 货架上拿家具；select(家具)；commit 存布置；flat() 只有一层时的镜头
export function createDressing({ ui, sim, sound, host }) {
  const { $, all } = ui, save = sim.state;
  let first = '', tab = 'look', drill = null, trial = null, wide = false, last = '', stack = [], fresh = new Set(), was = new Map(), novel = false, shot = ''; // drill：{f} 在挑这件的款式，{part} 在挑这个部位；trial：先看看、还没换的那样
  const home = () => host.home(), look = () => sim.look(home().key), tower = () => home().lvs > 1;

  // —— 撤回 ——  每存一次布置就比一比，变了才记一步
  const note = () => JSON.stringify({ L: host.layout(), look: look(), bed: sim.bedding(home().key).key });
  function track() { const now = note(); if (last && now !== last) { stack.push(last); if (stack.length > 30) stack.shift(); } last = now; back(); }
  const back = () => { $('#undo').disabled = !stack.length; };
  function undo() {
    if (!stack.length || host.arranging()) return; drop(); host.select(null); const was = JSON.parse(stack.pop()), h = home(); was.L = was.L.filter((p) => (p.lv || 0) < h.lvs); const left = [...h.items], pairs = [];
    // 同一种里先认位置和款式都对得上的，再认剩下的
    for (const exact of [true, false]) for (const p of was.L) { if (pairs.some((q) => q[0] === p)) continue; const i = left.findIndex((f) => f.key === p.key && (!exact || (f.x === p.x && f.z === p.z && (f.lv || 0) === (p.lv || 0) && (f.s || '') === (p.s || '')))); if (i >= 0) pairs.push([p, left.splice(i, 1)[0]]); }
    for (const f of left) { h.remove(f); sim.store(f.key, h.key, f.s); fresh.delete(f); }
    for (const p of was.L) if (!pairs.some((q) => q[0] === p) && h.on && (sim.shop(h.key).find((g) => g.key === p.key)?.stock)) { sim.buy(p.key, h.key); pairs.push([p, h.place(p)]); }
    for (const [p, f] of pairs) { f.x = p.x; f.z = p.z; f.r = p.r; f.lv = p.lv; f.top = null; restyle(h, f, p.s || ''); h.sync(f); }
    h.refresh(); sim.setLook(h.key, was.look); h.setLook(look()); if (was.bed !== sim.bedding(h.key).key) sim.buy(was.bed, h.key); h.setBedding(sim.bedding(h.key).key);
    host.commit(true); last = note(); back(); sound.play('place', null, 0.5); if (drill?.f && !h.items.includes(drill.f)) drill = null; draw(); host.say(left.length ? `退回一步，${[...new Set(left.map((f) => f.def.name))].join('、')}收在木箱里。` : '退回一步。');
  }

  // —— 先看看 ——
  function drop() { $('#yard .line').classList.remove('trying'); if (!trial) return; const t = trial, h = home(); trial = null; host.ask(); if (t.f && h.items.includes(t.f)) restyle(h, t.f, t.f.s || ''); if (t.worn) for (const f of h.items) restyle(h, f, f.s || ''); if (t.look) h.setLook(look()); }
  const mark = (f) => { fresh.delete(f); fresh.add(f); }; // 最后动过的排最后，去闻的就是它
  const poor = (c) => max(0, c.cost - save.seeds);
  // 没有的：挂着给看，说清楚怎么才有
  function offer(c, what, go) {
    $('#yard .line').classList.add('trying');
    const p = poor(c); if (!c.locked && !p) host.ask(c.cost ? `用 ${c.cost} 颗瓜子换` : '收下', () => go());
    host.say(c.locked ? `${what}，${c.why}。` : p ? `${what}要 ${c.cost} 颗瓜子，还差 ${p} 颗。${c.why ? `${c.why}。` : '摸摸它们就有了。'}` : `${what}${c.text ? `。${c.text}` : '，'}${c.cost ? `${c.cost} 颗瓜子。${c.why ? `${c.why}。` : ''}` : '送给你的。'}`);
  }
  const pop = (f) => { if (ui.calm || !f) return; const g = f.group, k = g.scale.x, t0 = performance.now(); (function go() { if (f.group !== g) return; const t = (performance.now() - t0) / 340; if (t >= 1) return void g.scale.setScalar(k); g.scale.set(k * (1 + 0.06 * Math.sin(t * 6.28) * (1 - t)), k * (1 - 0.09 * Math.sin(t * 6.28) * (1 - t)), k * (1 + 0.06 * Math.sin(t * 6.28) * (1 - t))); requestAnimationFrame(go); })(); };
  // 有新鲜的：说一句，配上在旁边看着的那只的脸
  function peek(text) { const L = home().pets.filter((p) => !p.asleep), p = L[(random() * L.length) | 0]; host.say(p ? `${text}${PEEK[(random() * PEEK.length) | 0].replace('{a}', PETS[p.index].name)}` : text, p?.index); }

  function tryStyle(f, c) {
    if (trial?.f === f && trial.c.k === c.k) return; drop(); const what = `${f.def.name}换${c.name}`;
    if (c.owned) { const same = (f.s || '') === styleKey(f.key, c.k); restyle(home(), f, c.k); if (!same) { host.commit(); mark(f); pop(f); sound.play('place', null, 0.45); } draw(); return host.say(same ? `${f.def.name}，${c.name}，正用着。` : `${f.def.name}换上了${c.name}。`); }
    restyle(home(), f, c.k, false); pop(f); trial = { f, c }; draw();
    offer(c, what, () => { const r = sim.buyStyle('style', f.key, c.k); if (!r.ok) return host.say(r.why + '。'); trial = null; host.ask(); $('#yard .line').classList.remove('trying'); restyle(home(), f, c.k); if (r.cost) sound.play('coin'); host.commit(); mark(f); novel = true; pop(f); draw(); peek(`${f.def.name}换上了${c.name}。`); });
  }
  function tryPart(part, c) {
    if (trial?.part === part && trial.c.k === c.k) return; drop(); const name = c.name;
    if (c.owned) { const same = look()[part] === c.k; if (!same) { sim.setLook(home().key, { [part]: c.k }); home().setLook(look()); track(); novel = true; sound.play('place', null, 0.4); } draw(); return host.say(same ? `${name}，正用着。` : `换上了${name}。`); }
    trial = { part, c, look: true }; home().setLook({ ...look(), [part]: c.k }); draw();
    offer(c, name, () => { const r = sim.buyStyle('look', part, c.k); if (!r.ok) return host.say(r.why + '。'); trial = null; host.ask(); sim.setLook(home().key, { [part]: c.k }); home().setLook(look()); track(); novel = true; if (r.cost) sound.play('coin'); draw(); peek(`换上了${name}。`); });
  }
  // 整套带着家具一起换：只用已经有的款式；本来就是这个色系的不动
  function matching(tone) {
    return home().items.map((f) => { const L = sim.styles(f.key).filter((c) => c.owned), now = itemOf('style', f.key, f.s || ''); if (!L.length) return null; if (now?.tone?.split(' ').includes(tone)) return null; const c = L.find((q) => q.tone.split(' ').includes(tone)); return c ? [f, c.k] : null; }).filter(Boolean);
  }
  function trySet(q) {
    if (trial?.set === q.k) return; drop(); const h = home(), M = matching(q.tone), full = M.length ? `，家具也跟着换了 ${M.length} 件` : '';
    const put = () => { h.setLook(look()); for (const [f, k] of M) { restyle(h, f, k); mark(f); } host.commit(); track(); novel = true; };
    if (q.owned) { if (q.use && !M.length) return host.say(`${q.name}，正用着。`); sim.setLook(h.key, q.parts); put(); sound.play('place', null, 0.5); draw(); return host.say(`换成了“${q.name}”${full}。`); }
    trial = { set: q.k, look: true, worn: true, c: q }; h.setLook(q.parts); for (const [f, k] of M) restyle(h, f, k, false); draw();
    offer(q, `“${q.name}”`, () => { const r = sim.buySet('look', q.k, h.key); if (!r.ok) return host.say(r.why + '。'); trial = null; host.ask(); if (r.cost) sound.play('coin'); put(); draw(); peek(`换成了“${q.name}”${full}。`); });
  }
  // 随手一搭：只用已经有的，家具和气氛挑同一个色系。同一种家具穿一样的
  function mix() {
    if (host.arranging()) return; drop(); host.select(null); const h = home(), parts = sim.lookParts(h.key), kinds = [...new Set(h.items.map((f) => f.key))].filter((k) => sim.styles(k).length > 1);
    const slots = [...parts.map((p) => ({ type: 'look', of: p.part })), ...kinds.map((of) => ({ type: 'style', of }))], prev = [...parts.map((p) => p.now), ...kinds.map((k) => { const f = h.items.find((q) => q.key === k); return f.s || itemOf('style', k).k; })];
    const { tone, picks } = sim.mix(slots, prev), want = {}; slots.forEach((q, i) => { if (q.type === 'look') want[q.of] = picks[i]; });
    sim.setLook(h.key, want); h.setLook(look()); slots.forEach((q, i) => { if (q.type === 'style') for (const f of h.items) if (f.key === q.of) { const was = f.s || ''; restyle(h, f, picks[i]); if ((f.s || '') !== was) { mark(f); pop(f); } } });
    host.commit(); track(); sound.play('place', null, 0.5); draw(); host.say(`随手搭了一身${called(slots, picks, tone, 3)}。再点一次换个颜色，不喜欢就退回。`);
  }

  // —— 货架 ——
  // 看“换一套”时退远了看整栋；挑家具时回到那一层
  function far(on) { const h = home(); if (on === wide || !tower()) { wide = on && tower(); return; } wide = on; if (on) { h.room.house.show(null, h.still); Object.assign(h.view, houseView(h.lvs, 'house', null)); } else h.setFloor(h.view.lv ?? 0); host.floors(); }
  const badge = (on) => (on ? `<em class="on">${ICONS.check}</em>` : '');
  function cards() {
    const h = home(), T = ui.thumbs;
    if (drill?.f) {
      const f = drill.f, L = sim.styles(f.key), g = sim.shop(h.key).find((q) => q.key === f.key), now = itemOf('style', f.key, f.s || '')?.k;
      const out = L.map((c) => ({ id: `s:${c.k}`, cls: `style${c.locked ? ' locked' : ''}`, on: trial?.f === f ? trial.c.k === c.k : now === c.k, used: now === c.k, art: T.later('furniture', `${f.key}:${styleKey(f.key, c.k)}`), name: c.name, small: now === c.k ? '用着' : priceOf(c), go: () => tryStyle(f, c) }));
      if (g && !g.full && !f.def.keep) out.push({ id: 'more', cls: 'more', art: `<span class="plus">${ICONS.plus || '+'}</span>`, name: '再摆一个', small: g.stock ? `木箱里 ${g.stock}` : g.locked ? '还没解锁' : g.cost ? `${g.cost} 颗` : '不要瓜子', go: () => host.pick(g), g });
      return out;
    }
    if (drill?.part) { const p = sim.lookParts(h.key).find((q) => q.part === drill.part); if (p) return p.items.map((c) => ({ id: `p:${c.k}`, cls: `cloth${c.locked ? ' locked' : ''}`, on: trial?.part === p.part ? trial.c.k === c.k : p.now === c.k, used: p.now === c.k, art: T.later('look', `${p.part}:${c.k}`), name: c.name, small: p.now === c.k ? '用着' : priceOf(c), go: () => tryPart(p.part, c) })); drill = null; }
    if (tab === 'look') return [
      ...sim.sets('look', h.key).map((q) => ({ id: `t:${q.k}`, cls: 'whole', on: trial ? trial.set === q.k : q.use, used: q.use, art: cottage(q.parts, tower()), name: q.name, small: q.use ? '用着' : priceOf(q), go: () => trySet(q) })),
      ...sim.lookParts(h.key).map((p) => { const c = p.items.find((q) => q.k === p.now), n = p.items.filter((q) => q.owned).length; return { id: `d:${p.part}`, cls: 'cloth door', art: T.later('look', `${p.part}:${c.k}`), name: p.name, small: `${n}/${p.items.length} 种`, go: () => { drop(); drill = { part: p.part }; draw(true); host.say(`${p.name}，现在是${c.name}`); } }; }),
    ];
    const rank = (g) => (g.kind !== 'furniture' ? 0 : g.count ? 1 : g.stock ? 0 : g.locked ? 3 : 2);
    return sim.shop(h.key).filter((g) => !g.unfit && (tab === 'treat' || tab === 'bedding' ? g.kind === tab && !(tab === 'treat' && !g.cost) : g.kind === 'furniture' && catOf(g) === tab)).map((g, i) => [rank(g), i, g]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , g]) => {
      const here = g.kind === 'furniture' && h.items.filter((f) => f.key === g.key && f !== host.pending()), f = here?.[0], many = sim.styles(g.key).length;
      const small = g.kind === 'furniture' ? (f ? (many > 1 ? `摆着 · ${many} 款` : g.full || g.locked ? '摆着' : `摆着 · ${g.stock || !g.cost ? '再来' : `${g.cost} 颗`}`) : g.full ? '摆够了' : g.stock ? `木箱里 ${g.stock}` : g.locked ? '还没解锁' : g.cost ? `${g.cost} 颗` : '不要瓜子') : g.kind === 'treat' ? (g.locked ? '还没解锁' : `${g.cost} 颗 · 剩 ${g.count}`) : g.use ? '正铺着' : g.owned ? '有了' : g.locked ? '还没解锁' : `${g.cost} 颗`;
      return { id: g.key, cls: g.locked && !f ? 'locked' : '', on: host.picked() === g.key || (!!f && home().selected === f), used: !!f || g.use, art: g.kind === 'bedding' ? `<span class="swatch" style="--c:${g.tint}"></span>` : T.later(g.kind, f?.s ? `${g.key}:${f.s}` : g.key), name: g.name, small, g, go: () => (f && (many > 1 || g.full) ? showItem(g.key) : host.pick(g)) };
    });
  }
  // 点货架上已经摆着的一样：找到窝里那件，挑它的款式。连着点就换下一件
  function showItem(key) { const L = home().items.filter((f) => f.key === key), f = L[(L.indexOf(home().selected) + 1) % L.length]; far(false); if (tower() && (f.lv || 0) !== home().view.lv) home().setFloor(f.lv || 0); host.select(f); host.floors(); }

  function draw(top) {
    const box = $('#goods'), L = cards(), key = drill?.f ? `f${drill.f.key}` : drill?.part || tab, same = shot === key && !top; shot = key;
    all('[data-shelf]').forEach((b) => { const on = b.dataset.shelf === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $('#drill').hidden = !drill; $('#yard .tabs').hidden = !!drill; if (drill) $('#drill b').textContent = drill.f ? drill.f.def.name : sim.lookParts(home().key).find((p) => p.part === drill.part).name;
    const at = same ? box.scrollLeft : 0, down = same ? box.scrollTop : 0, focus = box.contains(document.activeElement) ? document.activeElement.dataset.good : '';
    box.innerHTML = L.map((c) => `<button data-good="${c.id}" class="${c.cls || ''}" aria-pressed="${!!c.on}">${c.art}${badge(c.used)}<b>${c.name}</b><small>${c.small}</small></button>`).join('');
    box.scrollLeft = at; box.scrollTop = down; ui.thumbs.fill(box); if (focus) box.querySelector(`[data-good="${focus}"]`)?.focus({ preventScroll: true });
    [...box.children].forEach((b, i) => { b.onclick = L[i].go; if (L[i].g?.kind === 'furniture') b.onpointerdown = (e) => host.pull(e, L[i].g); });
    if (!same) { const on = box.querySelector('[aria-pressed=true]'); if (on) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; }
    host.fade(); back(); ui.seeds();
  }
  const go = (key) => { drop(); host.select(null); home().setBedding(sim.bedding(home().key).key); tab = key; drill = null; far(key === 'look'); draw(true); host.say(key === 'look' ? '点一套，先换上看看' : ''); };

  all('[data-shelf]').forEach((b, i, L) => {
    b.onclick = () => { go(b.dataset.shelf); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); };
    b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = L[(i + d + L.length) % L.length]; n.focus(); n.click(); } };
  });
  $('#drill button').onclick = () => { drop(); if (drill?.f) host.select(null); else { drill = null; draw(true); host.say(tab === 'look' ? '点一套，先换上看看' : ''); } };
  $('#undo').onclick = undo; $('#mix').onclick = mix;

  return {
    draw, drop, track, undo, mix, forget() { stack = []; last = note(); back(); }, // forget：楼层变了，前面的步子接不上，重新记
    get trial() { return trial; }, get wide() { return wide; }, near() { wide = false; }, get drilling() { return !!drill; },
    // 选中了窝里的一件：货架换成它的款式；放开就回到分类
    follow(f) { drop(); if (f) { wide = false; const g = sim.shop(home().key).find((q) => q.key === f.key); if (g) tab = catOf(g); } drill = f && sim.styles(f.key).length > 1 ? { f } : f || drill?.f ? null : drill; },
    added(f) { mark(f); novel = true; },
    open() { was = new Map(home().items.map((f) => [f, f.s || ''])); fresh = new Set(); novel = false; stack = []; drill = trial = null; wide = false; first = last = note(); shot = ''; far(tab === 'look'); draw(true); $(`[data-shelf="${tab}"]`).scrollIntoView?.({ inline: 'nearest', block: 'nearest' }); },
    // 摆好了：把还没换的还原，返回一个函数，等大家都回到窝里再叫：went(p) 是去看新鲜的那只
    close() { drop(); wide = false; drill = null; const items = [...fresh].filter((f) => home().items.includes(f) && was.get(f) !== (f.s || '')), h = home(); fresh = new Set(); return (went) => { if (items.length || (novel && last !== first)) noticeNew(h, items, went); }; },
  };
}
