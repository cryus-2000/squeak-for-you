// 界面要问的那几样：这会儿住的房子有哪几层、哪件能放哪层、为什么不能。都是活的导出，搬了家 settle 一下，用的地方不用改
import { houseView as viewOf } from './view.js';
import { planOf } from './plans/index.js';
import { FLOORS } from '../sim/copy.js';

const { max } = Math, WOOD = planOf('wood');
export let P = WOOD, LV = WOOD.LV, SAY = WOOD.say, allowed = WOOD.allowed;
export function settle(type) { P = planOf(type); LV = P.floors.map((f, i) => ({ ...P.LV[i], name: f.name })); SAY = { ...WOOD.say, ...P.say }; allowed = P.allowed; }
export const houseView = (n, mode, lv, w = innerWidth, h = innerHeight) => viewOf(P, n, mode, lv, w, h);
// 选着这一层，点“收起”以后剩几层：一起搭的收一起，一开始就有的收不了（0）
export const foldAt = (lv) => P.stages.reduce((n, s) => (s.floors <= lv ? s.floors : n), 0);
export const foldText = (n, built = LV.length) => (n >= LV.length ? FLOORS.all : P.type === 'wood' && n < P.base && built <= P.base ? FLOORS.fold[n] : '收起' + LV.slice(n, max(built, P.stages.find((s) => s.floors > n).floors)).map((l) => l.name).join('和')); // 侧屋跟着楼一起收
// 选中的这件还能搬去哪儿：[按钮, 哪层, 字]。lvs 是搭着几层。侧屋在一楼旁边；一行只有四格，还要留给“转一下”“收起来”，三处都能去就不放“搬楼下”，拖到楼层按钮上照样搬
export function ways(key, lv, lvs) {
  const { wing, base } = P, by = wing === null ? -1 : P.beside(wing)[0];
  const L = (lv === wing ? [['downstairs', by, `搬回${LV[by].name}`]] : [['upstairs', lv + 1 < base ? lv + 1 : -1, FLOORS.up], ['downstairs', lv - 1, FLOORS.down], ...(lv === by ? [['aside', wing, `搬去${LV[wing].name}`]] : [])]).filter(([, to]) => to >= 0 && to < lvs && allowed(key, to));
  return L.length > 2 ? L.filter(([id]) => id !== 'downstairs') : L;
}
// 每层出厂摆什么，“帮我摆”照着来；木屋的还用原来那份，给 null
export const presetOf = (home, lv) => (home.type === 'wood' ? null : home.plan.kitAt(home.plan.stageAt(home.lvs)).filter((p) => (p.lv || 0) === lv).map((p) => ({ ...p })));
