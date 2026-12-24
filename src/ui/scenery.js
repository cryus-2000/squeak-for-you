// 特写里的布置面板：换一套，或者一样一样挑。点一下就在它身边换好；没有的先摆给你看，点“用 N 颗瓜子换”才算
import { ICONS } from '../icons.js';
import { SCENE, itemOf } from '../sim/styles.js';
import { decorOf } from '../close/scene.js';
import { called, priceOf } from './dressing.js';
import { nook, prop } from './swatch.js';

const { max } = Math, HELP = '每揉 5 秒，攒 1 颗瓜子';
// host：apply() 重画布置；light(要不要晚上) 灯开了关了；notice() 它看一眼
export function createScenery({ ui, sim, sound, host }) {
  const { $, all } = ui, save = sim.state; let tab = 'set', trial = null, stack = [], shot = '';
  const lit = (sc) => sc.light !== SCENE.light.items[0].k, now = () => ({ ...sim.scene(), ...trial?.parts });
  const say = (t) => { $('#shop .shopHelp').textContent = t || HELP; };
  const drop = () => { if (!trial) return; trial = null; host.apply(); };
  // 换好了存下。原来的规矩：点上灯就是晚上，收了灯就是白天；灯换灯不动
  function wear(parts, quiet, was = sim.scene()) {
    const r = sim.setScene(parts); if (!r.ok) return say(r.why + '。');
    if (JSON.stringify(was) === JSON.stringify(sim.scene())) return; if (!quiet) { stack.push(was); if (stack.length > 30) stack.shift(); }
    if (lit(was) !== lit(sim.scene())) host.light(lit(sim.scene())); host.apply(); ui.persist(); host.sound('place'); if (!quiet) host.notice();
  }
  function choose(c, parts, what, buy) {
    if (trial?.id === c.k) return; drop(); const same = Object.entries(parts).every(([p, k]) => sim.scene()[p] === k);
    if (c.owned) { wear(parts); draw(); return say(same ? `${what}，正用着。` : `换上了${what}。`); }
    const poor = max(0, c.cost - save.seeds); trial = { id: c.k, parts, go: c.locked || poor ? null : () => { const was = sim.scene(), r = buy(); if (!r.ok) return say(r.why + '。'); trial = null; if (r.cost) sound.play('coin'); wear(parts, false, was); draw(); say(`换上了${what}。`); }, label: c.locked ? c.why : poor ? `还差 ${poor} 颗瓜子` : c.cost ? `用 ${c.cost} 颗瓜子换` : '收下' };
    host.apply(); draw(); say(c.locked ? `${what}，先看看样子。` : c.why ? `${what}，${c.why}。` : `${what}，先摆上看看。`);
  }
  function draw(top) {
    ui.seeds(); const box = $('#shop .rack'), sc = now(), slot = sim.sceneSlots().find((q) => q.part === tab), same = shot === tab && !top; shot = tab;
    all('[data-slot]').forEach((b) => { const on = b.dataset.slot === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    const L = tab === 'set' ? sim.sets('scene').map((q) => ({ id: q.k, cls: 'whole', on: trial ? trial.id === q.k : q.use, used: q.use, art: nook(q, ui.thumbs), name: q.name, small: q.use ? '用着' : priceOf(q), go: () => choose(q, q.parts, q.name, () => sim.buySet('scene', q.k)) }))
      : slot.items.map((c) => ({ id: c.k, cls: c.locked ? 'locked' : '', on: sc[tab] === c.k, used: slot.now === c.k, art: prop(tab, itemOf('scene', tab, c.k), ui.thumbs), name: c.name, small: slot.now === c.k ? '用着' : priceOf(c), go: () => choose(c, { [tab]: c.k }, c.name, () => sim.buyStyle('scene', slot.part, c.k)) }));
    const at = same ? box.scrollLeft : 0, focus = box.contains(document.activeElement) ? document.activeElement.dataset.item : '';
    box.innerHTML = L.map((c) => `<button data-item="${c.id}" class="${c.cls}" aria-pressed="${!!c.on}">${c.art}${c.used ? `<em class="on">${ICONS.check}</em>` : ''}<b>${c.name}</b><small>${c.small}</small></button>`).join('');
    box.scrollLeft = at; [...box.children].forEach((b, i) => (b.onclick = L[i].go)); ui.thumbs.fill(box); if (focus) box.querySelector(`[data-item="${focus}"]`)?.focus({ preventScroll: true });
    if (!same) { const on = box.querySelector('[aria-pressed=true]'); if (on) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; }
    const b = $('#confirm'); b.hidden = !trial; b.disabled = !trial?.go; b.textContent = trial?.label || ''; b.onclick = () => trial?.go?.(); $('#sceneMix').hidden = $('#sceneUndo').hidden = !!trial; $('#sceneUndo').disabled = !stack.length;
  }
  all('[data-slot]').forEach((b, i, L) => {
    b.onclick = () => { drop(); tab = b.dataset.slot; draw(true); say(); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); };
    b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = L[(i + d + L.length) % L.length]; n.focus(); n.click(); } };
  });
  $('#sceneUndo').onclick = () => { const was = stack.pop(); if (!was) return; drop(); wear(was, true); draw(); say('退回一步。'); };
  $('#sceneMix').onclick = () => {
    drop(); const S = sim.sceneSlots(), slots = S.map((q) => ({ type: 'scene', of: q.part })), { tone, picks } = sim.mix(slots, S.map((q) => q.now)), parts = Object.fromEntries(S.map((q, i) => [q.part, q.part === 'light' ? q.now : picks[i]])); // 灯牵着白天黑夜，随手搭的时候不动它
    wear(parts); draw(); say(`搭了一身${called(slots, picks, tone, 2)}，再点换一种。`);
  };
  return {
    // 这会儿该摆成什么样：带着先看看的那样。night：灯要是刚点上/收掉，天色也先变给你看
    dress(night) { const sc = now(); return { decor: decorOf(sc), night: trial && lit(sc) !== lit(sim.scene()) ? lit(sc) : night }; },
    open() { stack = []; trial = null; say(); draw(true); ui.show('#shop', drop); },
    drop,
  };
}
