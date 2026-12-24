// 货架里“房子”那一类：五张卡片，点一张先看一眼，下一行换成“不看了、带上家具”和“搬过去”。换房子本身在 moving.js
import { bought } from '../sim/houses.js';
import wood from './pic/house-wood.webp';
import book from './pic/house-book.webp';
import green from './pic/house-green.webp';
import tree from './pic/house-tree.webp';
import van from './pic/house-van.webp';

// 小图是拿游戏里的房子拍好存着的：现搭一座要小半秒，五座一起手机吃不消。房子的样子改了，要重拍
const PIC = { wood, book, green, tree, van };
export const TOLD = 'houses:told'; // “还有别的房子”说过了，记在 told.seen 里

// 搬了以后家具怎么办，一句说清楚
export const lineOf = (from, n, bring) => (bring ? `买来的 ${n} 件收进木箱带走，送的留在${from}。` : `${from}的家具留在原处，木箱里的跟着走。`);

// trial 正挑着的那样（dressing.js 的），hold(t) 记下来，drop 放回去（正看着房子的就换回自己家），host 见 dressing.js
export function houseCards({ ui, sim, host, trial, drop, draw, hold }) {
  const { mover } = ui.home, seen = sim.state.told.seen; if (!seen.includes(TOLD)) { seen.push(TOLD); ui.persist(); }
  const list = sim.houses(), from = list.find((q) => q.here).name;
  function look(q) {
    const n = bought(sim.state).go.length, t = { house: q.type, bring: false, line: () => (ui.size.includes('wide') ? `${q.name}${q.been ? '，还是走时的样子' : ''}。${q.text}` : '') + lineOf(from, n, t.bring) }; // 手机上只写得下一句
    const off = (why) => { if (t.gone) return; drop(); draw(); host.say(why); };
    // 看的时候下一行只有这两样，别的都收着
    t.tiles = () => [{ id: 'leave', label: '不看了', icon: 'prev', say: `不看了，回${from}`, go: () => off() }, ...(n ? [{ id: 'bring', label: '带上家具', icon: 'cupboard', on: t.bring, say: `买来的 ${n} 件家具收进木箱带走`, go() { t.bring = !t.bring; host.say(); } }] : [])];
    hold(t); host.ask({ label: '搬过去', go: () => mover.moveIn(q.type, { bring: t.bring }).then((r) => r.ok || !r.why || ui.note(r.why, 0, 1)) });
    draw(); host.say(); mover.peek(q.type).then((r) => r.ok || !r.why || off(r.why));
  }
  return list.map((q) => ({
    id: `h:${q.type}`, cls: 'home', on: trial?.house ? trial.house === q.type : q.here, used: q.here, art: `<img class="shot" src="${PIC[q.type]}" alt="" draggable="false">`, name: q.name, small: q.state, say: `${q.name}，${q.state}。${q.text}`,
    go() {
      if (host.arranging() || trial?.house === q.type) return; if (!trial?.house || q.here) drop(); // 从一座看到另一座，中间不回自己家
      if (q.here) { draw(); return host.say(`${q.name}，正住着。`); } look(q);
    },
  }));
}
