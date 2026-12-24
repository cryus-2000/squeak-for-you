// 特写里的“换个景”：换整套，或者一样一样挑。点一下就在它身边换好；没有的先摆给你看，大按钮点了“换几颗”才算
import { ICONS } from '../icons.js';
import { SCENE, itemOf } from '../sim/styles.js';
import { decorOf } from '../close/scene.js';
import { Good, Shelf } from './dock.js';
import { called, priceOf } from './dressing.js';
import { nook, prop } from './swatch.js';

const { max } = Math, HELP = '每揉 5 秒，攒 1 颗瓜子';
// 四类。一类里有两样的，货架上隔一个小标题
const TABS = [['set', '整套', []], ['soft', '毯子靠垫', ['blanket', 'cushion']], ['warm', '灯和窝', ['light', 'shelter']], ['bits', '摆件', ['toy', 'back']]];
// host：apply() 重画布置；light(要不要晚上) 灯开了关了；notice() 它看一眼；bar() 大按钮跟着变；open() 刚铺开
export function createScenery({ ui, sim, sound, host }) {
  const { $ } = ui, dock = ui.dock, save = sim.state; let tab = 'set', trial = null, stack = [], line = '', laid = false, goods = {};
  const lit = (sc) => sc.light !== SCENE.light.items[0].k, now = () => ({ ...sim.scene(), ...trial?.parts });
  const say = (t) => { line = t || HELP; };
  const drop = () => { if (!trial) return; trial = null; host.apply(); };
  const draw = () => { host.bar(); dock.refresh(); };
  // 换好了存下。原来的规矩：点上灯就是晚上，收了灯就是白天；灯换灯不动
  function wear(parts, quiet, was = sim.scene()) {
    const r = sim.setScene(parts); if (!r.ok) return say(r.why + '。');
    if (JSON.stringify(was) === JSON.stringify(sim.scene())) return; if (!quiet) { stack.push(was); if (stack.length > 30) stack.shift(); }
    if (lit(was) !== lit(sim.scene())) host.light(lit(sim.scene())); host.apply(); ui.persist(); host.sound('place'); if (!quiet) host.notice();
  }
  function choose(id, c, parts, what, buy) {
    if (trial?.id === id) return; drop(); const same = Object.entries(parts).every(([p, k]) => sim.scene()[p] === k);
    if (c.owned) { wear(parts); say(same ? `${what}，正用着。` : `换上了${what}。`); return draw(); }
    const poor = max(0, c.cost - save.seeds); trial = { id, parts, label: c.locked ? '' : poor ? `还差 ${poor} 颗` : c.cost ? `换 ${c.cost} 颗` : '收下', go: c.locked || poor ? null : () => {
      const was = sim.scene(), r = buy(); if (!r.ok) { say(r.why + '。'); return draw(); } trial = null; if (r.cost) sound.play('coin'); wear(parts, false, was); ui.seeds(); say(`换上了${what}。`); draw();
    } };
    host.apply(); say(c.locked ? `${what}，先看看样子。${c.why}。` : c.why ? `${what}，${c.why}。` : `${what}，先摆上看看。`); draw();
  }
  const good = (id, c, cls, on, used, art, go) => { goods[id] = go; return Good({ id, wide: cls === 'whole', on, art: c.locked ? `<span class="yet">${art}</span>` : art, label: c.name, small: used ? '用着' : priceOf(c) }); };
  function wares() {
    goods = {}; const sc = now();
    if (tab === 'set') return sim.sets('scene').map((q) => good(`set:${q.k}`, q, 'whole', trial ? trial.id === `set:${q.k}` : q.use, q.use, nook(q, ui.thumbs), () => choose(`set:${q.k}`, q, q.parts, q.name, () => sim.buySet('scene', q.k))));
    const S = sim.sceneSlots(); return TABS.find((t) => t[0] === tab)[2].flatMap((p) => { const s = S.find((q) => q.part === p); return [`<span class="sort">${s.name}</span>`, ...s.items.map((c) => good(`${p}:${c.k}`, c, '', sc[p] === c.k, s.now === c.k, prop(p, itemOf('scene', p, c.k), ui.thumbs), () => choose(`${p}:${c.k}`, c, { [p]: c.k }, c.name, () => sim.buyStyle('scene', p, c.k))))]; });
  }
  const undo = () => { const was = stack.pop(); if (!was) return; drop(); wear(was, true); say('退回一步。'); draw(); };
  function mix() {
    drop(); const S = sim.sceneSlots(), slots = S.map((q) => ({ type: 'scene', of: q.part })), { tone, picks } = sim.mix(slots, S.map((q) => q.now)), parts = Object.fromEntries(S.map((q, i) => [q.part, q.part === 'light' ? q.now : picks[i]])); // 灯牵着白天黑夜，随手搭的时候不动它
    wear(parts); say(`搭了一身${called(slots, picks, tone, 2)}，再点换一种。`); draw();
  }
  // 换一类：从正用着的那样开始看
  function turn(k) { drop(); tab = k; say(); draw(); $('#dock .wares [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  dock.define('scenery', {
    label: '换个景', cls: 'scenery',
    draw: () => Shelf({ tabs: TABS.map(([id, label]) => ({ id: `tab:${id}`, label })), tab: `tab:${tab}`, seeds: save.seeds, goods: wares(),
      text: `<span>${line}</span><button data-do="undo"${stack.length ? '' : ' aria-disabled="true"'} aria-label="退回一步">${ICONS.reset}退回</button><button data-do="mix">${ICONS.dice}随手搭</button>` }),
    drawn(el) { ui.thumbs.fill(el); if (!laid) { laid = true; host.open(); } },
    act(k) { if (k === 'undo') undo(); else if (k === 'mix') mix(); else if (k.startsWith('tab:')) turn(k.slice(4)); else goods[k]?.(); },
    gone() { laid = false; stack = []; drop(); say(); host.bar(); },
  });
  say();
  return {
    // 这会儿该摆成什么样：带着先看看的那样。night：灯要是刚点上/收掉，天色也先变给你看
    dress(night) { const sc = now(); return { decor: decorOf(sc), night: trial && lit(sc) !== lit(sim.scene()) ? lit(sc) : night }; },
    get offer() { return trial?.label ? trial : null; },
    drop,
  };
}
