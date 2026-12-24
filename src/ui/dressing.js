// 布置小窝的货架：分类、款式、整套、随手一搭、撤回、先看后换。
// 摆放本身（拖、转、腾地方、收进木箱）还在 homeview.js；这里管“长什么样”和货架上画什么。
// 点一下就先换给你看：已经有的当场换好存下，没有的等点了大按钮“换 N 颗”才算，走开就还原。
import { PETS } from '../pets.js';
import { ICONS } from '../icons.js';
import { CATS, KINDS, itemOf, kindOf, styleKey } from '../sim/styles.js';
import { restyle } from '../home/dress.js';
import { noticeNew } from '../home/notice.js';
import { houseView } from '../home/here.js';
import { cottage } from './swatch.js';
import { Good, Shelf } from './dock.js';
import { open as entries } from './open.js';
import { houseCards } from './houses.js';

const { max, random } = Math;
export const TONE = { wood: '原木色', cream: '奶油色', sage: '豆绿色', berry: '草莓色', sky: '雾蓝色', snow: '雪天' };
// 添了东西，等在外出包里的那几只的反应。先写句子，再填名字
const PEEK = ['{a}从外出包里伸着脖子看。', '{a}扒着外出包往这边闻。', '{a}已经想进去踩踩了。', '{a}看了一眼，接着洗脸。', '{a}鼻子动个不停。'];
// 够几样是这个颜色才敢这么说，不够就不提颜色
export const called = (slots, picks, tone, least) => (slots.filter(({ type, of }, i) => { const q = itemOf(type, of, picks[i]); return (tone === 'wood' || q !== itemOf(type, of)) && q.tone.split(' ').includes(tone); }).length >= least ? `${TONE[tone]}的` : '');
export const priceOf = (c) => (c.use ? '用着' : c.owned ? '有了' : c.locked ? '还没送到' : c.cost ? `${c.cost} 颗` : '白送');

// 货架开着时每一类底下那句话
const IDLE = { furniture: '点一件，或者拖进窝里摆下；摆着的能换样子', bedding: '换着铺，原来的也还在', look: '点一套，先换上看看', house: '点一座先看看，每座的布置各记各的' };

// host：homeview 借给这里用的几样。home() 当前的窝；say(文字, 谁的脸) 说一句；ask({ n 几颗, short 还差几颗, go }) 大按钮改成要付的，不给就收回；tools() 重画下一行；busily；pick/pull 货架上拿家具；picked() 点了还没付的；letGo() 不要它了；select(家具)；commit 存布置
export function createDressing({ ui, sim, sound, host }) {
  const { $, all } = ui, save = sim.state;
  let first = '', tab = 'furniture', has = {}, shown = [], lit = '', spots = {}, drill = null, trial = null, wide = false, last = '', stack = [], fresh = new Set(), was = new Map(), novel = false, shot = ''; // drill：{f} 在挑这件的款式，{part} 在挑这个部位；trial：先看看、还没换的那样
  const loose = (h) => h.items.filter((f) => !f.fixed); // 房子自带的不动、不换样子
  const home = () => host.home(), look = () => sim.look(home().key), tower = () => home().lvs > 1;

  // —— 撤回 ——  每存一次布置就比一比，变了才记一步
  const note = () => JSON.stringify({ L: host.layout(), look: look(), bed: sim.bedding(home().key).key });
  function track() { const now = note(); if (last && now !== last) { stack.push(last); if (stack.length > 30) stack.shift(); } last = now; back(); }
  const back = () => host.tools();
  function undo() {
    if (host.arranging()) return; if (trial || host.picked()) { drop(); host.letGo(); draw(); return host.say(); } // 正看着一样没换的：只把它放回去
    if (!stack.length) return; host.select(null); const was = JSON.parse(stack.pop()), h = home(); was.L = was.L.filter((p) => (p.lv || 0) < h.lvs); const left = loose(h), pairs = [];
    // 同一种里先认位置和款式都对得上的，再认剩下的
    for (const exact of [true, false]) for (const p of was.L) { if (pairs.some((q) => q[0] === p)) continue; const i = left.findIndex((f) => f.key === p.key && (!exact || (f.x === p.x && f.z === p.z && (f.lv || 0) === (p.lv || 0) && (f.s || '') === (p.s || '')))); if (i >= 0) pairs.push([p, left.splice(i, 1)[0]]); }
    for (const f of left) { h.remove(f); sim.store(f.key, h.key, f.s); fresh.delete(f); }
    for (const p of was.L) if (!pairs.some((q) => q[0] === p) && h.on && (sim.shop(h.key).find((g) => g.key === p.key)?.stock)) { sim.buy(p.key, h.key); pairs.push([p, h.place(p)]); }
    for (const [p, f] of pairs) { f.x = p.x; f.z = p.z; f.r = p.r; f.lv = p.lv; f.top = null; restyle(h, f, p.s || ''); h.sync(f); }
    h.refresh(); sim.setLook(h.key, was.look); h.setLook(look()); if (was.bed !== sim.bedding(h.key).key) sim.buy(was.bed, h.key); h.setBedding(sim.bedding(h.key).key);
    host.commit(true); last = note(); back(); sound.play('place', null, 0.5); if (drill?.f && !h.items.includes(drill.f)) drill = null; draw(); host.say(left.length ? `退回一步，${[...new Set(left.map((f) => f.def.name))].join('、')}收在木箱里。` : '退回一步。');
  }

  // —— 先看看 ——
  function drop() { if (!trial) return; const t = trial; trial = null; host.ask(); if (t.house) { t.gone = true; return ui.home.mover.end(); } const h = home(); if (t.f && h.items.includes(t.f)) restyle(h, t.f, t.f.s || ''); if (t.worn) for (const f of loose(h)) restyle(h, f, f.s || ''); if (t.look) h.setLook(look()); }
  const mark = (f) => { fresh.delete(f); fresh.add(f); }; // 最后动过的排最后，去闻的就是它
  const poor = (c) => max(0, c.cost - save.seeds);
  // 没有的：挂着给看，说清楚怎么才有
  function offer(c, what, go) {
    const p = poor(c); host.ask(c.locked ? null : { n: c.cost, short: p, go });
    host.say(c.locked ? `${what}，${c.why}。` : p ? `${what}要 ${c.cost} 颗瓜子，还差 ${p} 颗。${c.why ? `${c.why}。` : '去摸摸它们就有啦。'}` : `${what}${c.text ? `。${c.text}` : '，'}${c.cost ? `${c.cost} 颗瓜子。${c.why ? `${c.why}。` : ''}` : '送给你的。'}`);
  }
  const pop = (f) => { if (ui.calm || !f) return; const g = f.group, k = g.scale.x, t0 = performance.now(); (function go() { if (f.group !== g) return; const t = (performance.now() - t0) / 340; if (t >= 1) return void g.scale.setScalar(k); g.scale.set(k * (1 + 0.06 * Math.sin(t * 6.28) * (1 - t)), k * (1 - 0.09 * Math.sin(t * 6.28) * (1 - t)), k * (1 + 0.06 * Math.sin(t * 6.28) * (1 - t))); requestAnimationFrame(go); })(); };
  // 有新鲜的：说一句，配上在旁边看着的那只的脸
  function peek(text) { const L = home().pets.filter((p) => !p.asleep), p = L[(random() * L.length) | 0]; host.say(p ? `${text}${PEEK[(random() * PEEK.length) | 0].replace('{a}', PETS[p.index].name)}` : text, p?.index); }

  function tryStyle(f, c) {
    if (trial?.f === f && trial.c.k === c.k) return; drop(); const what = `${f.def.name}换${c.name}`;
    if (c.owned) { const same = (f.s || '') === styleKey(f.key, c.k); restyle(home(), f, c.k); if (!same) { host.commit(); mark(f); pop(f); sound.play('place', null, 0.45); } draw(); return host.say(same ? `${f.def.name}，${c.name}，正用着。` : `${f.def.name}换上了${c.name}。`); }
    restyle(home(), f, c.k, false); pop(f); trial = { f, c }; draw();
    offer(c, what, () => { const r = sim.buyStyle('style', f.key, c.k); if (!r.ok) return host.say(r.why + '。'); trial = null; host.ask(); restyle(home(), f, c.k); if (r.cost) sound.play('coin'); host.commit(); mark(f); novel = true; pop(f); draw(); peek(`${f.def.name}换上了${c.name}。`); });
  }
  function tryPart(part, c) {
    if (trial?.part === part && trial.c.k === c.k) return; drop(); const name = c.name;
    if (c.owned) { const same = look()[part] === c.k; if (!same) { sim.setLook(home().key, { [part]: c.k }); home().setLook(look()); track(); novel = true; sound.play('place', null, 0.4); } draw(); return host.say(same ? `${name}，正用着。` : `换上了${name}。`); }
    trial = { part, c, look: true }; home().setLook({ ...look(), [part]: c.k }); draw();
    offer(c, name, () => { const r = sim.buyStyle('look', part, c.k); if (!r.ok) return host.say(r.why + '。'); trial = null; host.ask(); sim.setLook(home().key, { [part]: c.k }); home().setLook(look()); track(); novel = true; if (r.cost) sound.play('coin'); draw(); peek(`换上了${name}。`); });
  }
  // 整套带着家具一起换：只用已经有的款式；本来就是这个色系的不动
  function matching(tone) {
    return loose(home()).map((f) => { const L = sim.styles(f.key).filter((c) => c.owned), now = itemOf('style', f.key, f.s || ''); if (!L.length) return null; if (now?.tone?.split(' ').includes(tone)) return null; const c = L.find((q) => q.tone.split(' ').includes(tone)); return c ? [f, c.k] : null; }).filter(Boolean);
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
    if (host.arranging()) return; drop(); host.select(null); const h = home(), parts = sim.lookParts(h.key), kinds = [...new Set(loose(h).map((f) => f.key))].filter((k) => sim.styles(k).length > 1);
    const slots = [...parts.map((p) => ({ type: 'look', of: p.part })), ...kinds.map((of) => ({ type: 'style', of }))], prev = [...parts.map((p) => p.now), ...kinds.map((k) => { const f = loose(h).find((q) => q.key === k); return f.s || itemOf('style', k).k; })];
    const { tone, picks } = sim.mix(slots, prev), want = {}; slots.forEach((q, i) => { if (q.type === 'look') want[q.of] = picks[i]; });
    sim.setLook(h.key, want); h.setLook(look()); slots.forEach((q, i) => { if (q.type === 'style') for (const f of loose(h)) if (f.key === q.of) { const was = f.s || ''; restyle(h, f, picks[i]); if ((f.s || '') !== was) { mark(f); pop(f); } } });
    host.commit(); track(); sound.play('place', null, 0.5); draw(); host.say(`随手搭了一身${called(slots, picks, tone, 3)}。再点一次换个颜色，不喜欢就退回。`);
  }

  // —— 货架 ——
  // 看“装扮”时退远了看整栋；挑家具时回到那一层
  function far(on) { const h = home(); if (on === wide || !tower()) { wide = on && tower(); return; } wide = on; if (on) { h.room.house.show(null, h.still); Object.assign(h.view, houseView(h.lvs, 'house', null)); } else h.setFloor(h.view.lv ?? 0); host.floors(); }
  const badge = (on) => (on ? `<em class="on">${ICONS.check}</em>` : '');
  function cards() {
    const h = home(), T = ui.thumbs;
    if (drill?.f) {
      const f = drill.f, L = sim.styles(f.key), g = sim.shop(h.key).find((q) => q.key === f.key), now = itemOf('style', f.key, f.s || '')?.k;
      const out = L.map((c) => ({ id: `s:${c.k}`, cls: c.locked ? 'locked' : '', on: trial?.f === f ? trial.c.k === c.k : now === c.k, used: now === c.k, art: T.later('furniture', `${f.key}:${styleKey(f.key, c.k)}`), name: c.name, small: now === c.k ? '用着' : priceOf(c), go: () => tryStyle(f, c) }));
      if (g && !g.full && !f.def.keep) out.push({ id: 'more', cls: 'more', art: `<span class="plus">${ICONS.plus || '+'}</span>`, name: '再摆一个', small: g.stock ? `木箱里 ${g.stock}` : g.locked ? '以后会有' : g.cost ? `${g.cost} 颗` : '不要瓜子', go: () => host.pick(g), g });
      return out;
    }
    if (drill?.part) { const p = sim.lookParts(h.key).find((q) => q.part === drill.part); if (p) return p.items.map((c) => ({ id: `p:${c.k}`, cls: c.locked ? 'locked' : '', on: trial?.part === p.part ? trial.c.k === c.k : p.now === c.k, used: p.now === c.k, art: T.later('look', `${p.part}:${c.k}`), name: c.name, small: p.now === c.k ? '用着' : priceOf(c), go: () => tryPart(p.part, c) })); drill = null; }
    if (tab === 'look') return [
      ...sim.sets('look', h.key).map((q) => ({ id: `t:${q.k}`, lot: '整套', wide: true, cls: q.locked ? 'locked' : '', on: trial ? trial.set === q.k : q.use, used: q.use, art: cottage(q.parts, tower()), name: q.name, small: q.use ? '用着' : priceOf(q), go: () => trySet(q) })),
      ...sim.lookParts(h.key).map((p) => { const c = p.items.find((q) => q.k === p.now), n = p.items.filter((q) => q.owned).length; return { id: `d:${p.part}`, lot: '一样样换', art: T.later('look', `${p.part}:${c.k}`), name: p.name, small: `${n}/${p.items.length} 种`, go: () => { drop(); drill = { part: p.part }; draw(true); host.say(); } }; }),
    ];
    if (tab === 'house') return houseCards({ ui, sim, host, trial, drop, draw, hold(t) { if (trial) trial.gone = true; trial = t; } });
    const rank = (g) => (g.kind !== 'furniture' ? 0 : g.count ? 1 : g.stock ? 0 : g.locked ? 3 : 2);
    const group = (g) => (g.kind === 'furniture' ? KINDS.findIndex((k) => k.key === kindOf(g)) : 0);
    return sim.shop(h.key).filter((g) => g.kind === tab).map((g, i) => [group(g), rank(g), i, g]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map(([k, , , g]) => {
      const here = g.kind === 'furniture' && h.items.filter((f) => f.key === g.key && f !== host.pending()), f = here?.[0], many = sim.styles(g.key).length;
      const small = g.kind === 'furniture' ? (f ? (many > 1 ? `摆着 · ${many} 款` : g.full || g.locked ? '摆着' : `摆着 · ${g.stock || !g.cost ? '再来' : `${g.cost} 颗`}`) : g.full ? '摆够了' : g.stock ? `木箱里 ${g.stock}` : g.locked ? '以后会有' : g.cost ? `${g.cost} 颗` : '不要瓜子') : g.use ? '正铺着' : g.owned ? '有了' : g.locked ? '以后会有' : `${g.cost} 颗`;
      return { id: g.key, lot: tab === 'furniture' && KINDS[k].name, cls: g.locked && !f ? 'locked' : '', on: host.picked() === g.key || host.pending()?.key === g.key || (!!f && home().selected === f), used: !!f || g.use, art: g.kind === 'bedding' ? `<span class="swatch" style="--c:${g.tint}"></span>` : T.later(g.kind, f?.s ? `${g.key}:${f.s}` : g.key), name: g.name, small, g, go: () => (f && (many > 1 || g.full) ? showItem(g.key) : host.pick(g)) };
    });
  }
  // 点货架上已经摆着的一样：找到窝里那件，挑它的款式。连着点就换下一件
  function showItem(key) { const L = home().items.filter((f) => f.key === key), f = L[(L.indexOf(home().selected) + 1) % L.length]; if (!f) return; far(false); if (tower() && (f.lv || 0) !== home().view.lv) home().setFloor(f.lv || 0); host.select(f); host.floors(); }
  // 没别的要说的时候，提示那行写什么
  function idle() { if (trial?.house) return trial.line(); const p = drill?.part && sim.lookParts(home().key).find((q) => q.part === drill.part); return p ? `${p.name}，现在是${p.items.find((q) => q.k === p.now).name}` : tab === 'look' && !sim.sets('look', home().key).length ? '点一样，看看有哪些' : IDLE[tab]; }

  // 布本身不重画，只换里头的三块：分类（挑款式时是“回去”）、提示、卡片。这样划到哪儿、焦点在哪儿都不丢
  ui.dock.define('shelf', { label: '货架', hold: true, cls: 'full', draw: () => Shelf({ tabs: [], seeds: '', text: '<i></i><span></span>', goods: [] }), act(k) { if (k === 'back') up(); else if (k.startsWith('tab:')) go(k.slice(4)); else shown.find((c) => c.id === k)?.go(); } });
  $('#dock .cloth').addEventListener('pointerdown', (e) => { const b = ui.dock.tray === 'shelf' && e.target.closest('.ware'), g = b && shown.find((c) => c.id === b.dataset.do)?.g; if (g?.kind === 'furniture') host.pull(e, g); });
  const lots = (L) => L.reduce((A, c) => { if (!A.length || A[A.length - 1].name !== c.lot) A.push({ name: c.lot, list: [] }); A[A.length - 1].list.push(c); return A; }, []);
  function draw(top) {
    const box = $('#dock .wares'), kinds = $('#dock .kinds'); if (ui.dock.tray !== 'shelf') return; const bare = !sim.beds(home().key); if (bare && tab === 'bedding') tab = 'look'; // 花房和露营车不铺垫料，没有这一格
    const L = cards(), key = drill?.f ? `f${drill.f.key}` : drill?.part || tab, same = shot === key && !top, a = document.activeElement, had = $('#dock .stall').contains(a), k = a?.dataset?.do; if (shot) spots[shot] = [box.scrollLeft, box.scrollTop]; const at = top ? [0, 0] : spots[key] || [0, 0]; shot = key; shown = L;
    const html = drill ? `<button class="back" data-do="back" aria-label="回到货架">${ICONS.prev}<b>${drill.f ? drill.f.def.name : sim.lookParts(home().key).find((p) => p.part === drill.part).name}</b></button>` : CATS.filter((c) => (!c.when || has[c.when]) && !(bare && c.key === 'bedding')).map((c) => `<button role="tab" data-do="tab:${c.key}" aria-selected="${c.key === tab}">${c.name}</button>`).join('');
    if (kinds._html !== html) { kinds._html = html; kinds.setAttribute('role', drill ? 'group' : 'tablist'); for (const b of kinds.querySelectorAll('button')) b.remove(); kinds.insertAdjacentHTML('afterbegin', html); }
    box.innerHTML = lots(L).map((q) => `<div class="lot">${q.name ? `<h3>${q.name}</h3>` : ''}${q.list.map((c) => Good({ ...c, art: c.art + badge(c.used), label: c.name })).join('')}</div>`).join('');
    [box.scrollLeft, box.scrollTop] = at; ui.thumbs.fill(box);
    if (had) ([...$('#dock .stall').querySelectorAll('[data-do]')].find((b) => b.dataset.do === k) || kinds.querySelector('[aria-selected=true],button'))?.focus({ preventScroll: true });
    // 选中的那张在外头就挪到中间；没换别的就不动，免得划着划着跳回去
    const on = box.querySelector('[aria-pressed=true]'), now = on?.dataset.do || ''; if (on && !(same && now === lit)) { const r = on.getBoundingClientRect(), q = box.getBoundingClientRect(); if (r.left < q.left + 24 || r.right > q.right) box.scrollLeft += r.left + r.width / 2 - q.left - q.width / 2; if (r.top < q.top + 24 || r.bottom > q.bottom) box.scrollTop += r.top + r.height / 2 - q.top - q.height / 2; } lit = now;
    host.fade(); back(); ui.seeds();
  }
  const go = (key) => { drop(); host.select(null); home().setBedding(sim.bedding(home().key).key); tab = key; drill = null; far(key === 'look' || key === 'house'); draw(true); host.say(); };
  const up = () => { drop(); if (drill?.f) host.select(null); else { drill = null; draw(); host.say(); } }; // 从款式回到货架

  return {
    draw, drop, track, undo, mix, up, idle, get stale() { return !!stack.length || !!trial || !!host.picked(); }, forget() { stack = []; last = note(); back(); }, // forget：楼层变了，前面的步子接不上，重新记
    get trial() { return trial; }, get wide() { return wide; }, near() { wide = false; }, get drilling() { return !!drill; },
    // 选中了窝里的一件：货架换成它的款式；放开就回到分类
    follow(f) { drop(); if (f) { wide = false; tab = 'furniture'; } drill = f && sim.styles(f.key).length > 1 ? { f } : f || drill?.f ? null : drill; },
    added(f) { mark(f); novel = true; },
    // at：先开哪一类；ware：把哪一样挪到眼前
    open(at, ware) { has = entries(sim); if (home().data.solo) has.houses = false; /* 仓鼠家一直是原来的围栏 */ const c = CATS.find((q) => q.key === at); tab = c && (!c.when || has[c.when]) ? at : 'furniture'; spots = {}; lit = ''; was = new Map(home().items.map((f) => [f, f.s || ''])); fresh = new Set(); novel = false; stack = []; drill = trial = null; wide = false; first = last = note(); shot = ''; far(tab === 'look' || tab === 'house'); draw(true); if (ware) { const b = ui.dock.item(ware); b?.scrollIntoView({ inline: 'center', block: 'nearest' }); b?.classList.add('glow'); } },
    // 摆好了：把还没换的还原，返回一个函数，等大家都回到窝里再叫：went(p) 是去看新鲜的那只
    close() { drop(); wide = false; drill = null; const items = [...fresh].filter((f) => home().items.includes(f) && was.get(f) !== (f.s || '')), h = home(); fresh = new Set(); return (went) => { if (items.length || (novel && last !== first)) noticeNew(h, items, went); }; },
  };
}
