// 住哪种房子：每种房子各记各的布置、搭了几步、地上的渣、整套气氛。只有规则，不碰画面。
// 木屋一直用从前的老字段（layouts.rats、floors、marks.rats、look.rats），另外几种在存档的 houses 里各占一份；老鼠、柜子、瓜子、粮水大家共用
import { depthIn } from '../home/plan.js';
import { TYPES, planOf } from '../home/plans/index.js';
import { FURNITURE, fits, most } from './goods.js';
import { styleKey } from './styles.js';

const { floor, max, min } = Math;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const int = (v, a, b, or) => (Number.isFinite(v) ? floor(min(b, max(a, v))) : or), box = (t, k, n = 1) => { t.stock[k] = min(99, (t.stock[k] || 0) + n); };
export const isType = (t) => typeof t === 'string' && TYPES.includes(t);
export const NEW = TYPES.filter((t) => t !== 'wood');

// 挑房子的时候说的一句
export const ABOUT = {
  wood: '最早的那座木屋，院子最宽敞，住得越多搭得越高。', book: '小院连着一排书架，一格一格往上走。抽屉里铺满布条，钻进去就能睡。', green: '玻璃顶底下种着香草，有一床能刨的土。上面是一圈回廊，还有个摆花的台子。',
  tree: '树根底下有个洞，树台连着高台，最上头是个鸟窝。路过圆窗，常常停下来往外看。', van: '院子里停着一辆露营车，前面的座位能坐，车顶上能乘凉。',
};
// 房子自带的那几处，算舒服不舒服的时候也数上
const BUILT = { plot: { tags: ['dig', 'forage'], sleep: 0 }, herbs: { tags: ['forage'], sleep: 0 }, sunpad: { tags: ['rest'], sleep: 0 }, planter: { tags: ['forage'], sleep: 0 }, leafpad: { tags: ['rest'], sleep: 0 }, lily: { tags: ['forage'], sleep: 0 }, bedroll: { tags: ['rest'], sleep: 0 }, posy: { tags: ['forage'], sleep: 0 }, picture: { tags: ['rest'], sleep: 0 }, teacup: { tags: ['forage'], sleep: 0 }, moss: { tags: ['rest'], sleep: 0 }, acorns: { tags: ['forage'], sleep: 0 }, drawer: { tags: ['dig', 'hide'], sleep: 2 }, den: { tags: ['hide'], sleep: 2 }, nest: { tags: [], sleep: 2 } };
export const builtIn = (type, n) => planOf(type).fixturesOf(n).flatMap((q) => (BUILT[q.key] ? [BUILT[q.key]] : []));

// 一种房子的布置逐件检查，规则同 store.js 的 checkLayout：认不出的、摆到外面的不要，花钱买的进 saved（连同款式），回头收进柜子。自带的家具不在布置里，混不进来
export function checkHouse(type, value) {
  const P = planOf(type), keep = [], saved = [], count = {}; if (!Array.isArray(value)) return { layout: null, saved };
  for (const p of value.slice(0, 60)) {
    const o = obj(p), g = typeof o.key === 'string' && own(FURNITURE, o.key); if (!g) continue;
    const lv = o.lv === undefined ? 0 : o.lv, s = styleKey(g.key, o.s), ok = Number.isInteger(lv) && lv >= 0 && lv < P.most && P.allowed(g.key, lv) && Number.isFinite(o.x) && Number.isFinite(o.z) && depthIn(P.floors[lv].area, o.x, o.z) >= 0;
    if (!ok || !fits(g, false) || (count[g.key] || 0) >= most(g, false, P.stages.filter((q) => !q.wing).length)) { if (g.cost) saved.push({ key: g.key, s }); continue; }
    count[g.key] = (count[g.key] || 0) + 1; const nest = int(o.nest, 0, 36, 0), worn = int(o.worn, 0, 99, 0);
    keep.push({ key: g.key, x: o.x, z: o.z, r: Number.isInteger(o.r) ? ((o.r % 4) + 4) % 4 : 0, ...(lv ? { lv } : {}), ...(nest ? { nest } : {}), ...(worn ? { worn } : {}), ...(s ? { s } : {}) });
  }
  return count.bowl && count.bottle ? { layout: keep, saved } : { layout: null, saved: [...saved, ...keep.filter((p) => FURNITURE[p.key].cost).map(({ key, s }) => ({ key, s }))] };
}
// 木屋以外的房子，挂饰只挂在直的栏杆上，另外能换的是灯和桌布；木屋样样能换（null）
export const wearsIn = (type) => (type === 'wood' ? null : [...(planOf(type).floors.some((f, l) => l && f.rails?.some(({ line: L, peer }) => peer && L.length === 2 && L[0][1] === L[1][1])) ? ['garland'] : []), 'light', 'table']);
// 从 from 步长到 to 步，补上路过的每一步送的那几件。每种房子每一步只送一回，由 floors.seen 记着
export function gifts(type, list, from, to) {
  const P = planOf(type), out = list.map((p) => ({ ...p })); for (let i = from + 1; i <= to; i++) for (const p of P.kits[i] || []) if (out.filter((q) => q.key === p.key).length < most(FURNITURE[p.key], false, to + 1)) out.push({ ...p }); return out;
}
// 照出厂的样子重摆：白送的都在，买得着的从柜子里拿，来回重摆也不会多出来
export function afresh(t, type, stage) {
  return planOf(type).kits.slice(0, stage + 1).flat().flatMap((p) => { if (!FURNITURE[p.key].cost) return [{ ...p }]; if (!(t.stock[p.key] > 0)) return []; t.stock[p.key]--; return [{ ...p }]; });
}
// 存档里的房子。t 是理到一半的那份（老字段一个都不改），e 是原来的；marks、look 怎么查由 store.js、style.js 给
export function readHouses(t, e, { marks = obj, look = obj } = {}) {
  const H = obj(e.houses); t.house = isType(e.house) ? e.house : 'wood'; t.houses = {};
  for (const type of NEW) {
    const q = own(H, type); if (!q || typeof q !== 'object' || Array.isArray(q)) continue;
    const P = planOf(type), { layout, saved } = checkHouse(type, q.layout), f = obj(q.floors), ns = P.stages.map((s) => s.floors), seen = ns.includes(f.seen) ? f.seen : ns[0];
    for (const { key } of saved) box(t, key);
    t.houses[type] = { layout: layout || afresh(t, type, P.stageAt(seen)), floors: { want: ns.includes(f.want) ? f.want : 0, seen }, marks: marks(q.marks, P), look: Object.fromEntries(Object.entries(look(q.look)).filter(([k]) => wearsIn(type).includes(k))) }; // 这座换不了的那几样（墙、屋顶）混进来会搭不起来，不要
  }
  // 这一版不认识的房子原样留着，免得新版旧版来回开的时候丢了
  for (const [k, v] of Object.entries(H).filter(([k, v]) => !TYPES.includes(k) && /^[a-z]{2,12}$/.test(k) && v && typeof v === 'object').slice(0, 8)) t.houses[k] = v;
  if (t.house !== 'wood' && !t.houses[t.house]) t.house = 'wood'; // 住在哪儿都没有数据，就回木屋
}
// 这会儿住的那座：读写都落在它自己那份上
export function denOf(s) {
  if (s.house !== 'wood' && s.houses[s.house]) return s.houses[s.house];
  return { get layout() { return s.layouts.rats; }, set layout(v) { s.layouts.rats = v; }, get floors() { return s.floors; }, get marks() { return s.marks.rats; }, get look() { return s.look.rats; }, set look(v) { s.look.rats = v; } };
}
// 头一回去看：按现在几只，一次收拾好
export const firstTime = (type, rats) => { const P = planOf(type), i = P.stageOf(rats); return { layout: gifts(type, [], -1, i), floors: { want: 0, seen: P.stages[i].floors }, marks: { husks: [], papers: [], treats: [] }, look: {} }; };
// 这会儿住的这座里，哪几件是买来的（go）、哪几件是跟着房子送的（stay）
export function bought(s) {
  const den = denOf(s), P = planOf(s.house), kit = P.kits.slice(0, P.stageAt(den.floors.seen) + 1).flat().map((p) => p.key), stay = [], go = [];
  for (const p of den.layout || []) { const i = kit.indexOf(p.key); if (i >= 0 || !FURNITURE[p.key].cost) { if (i >= 0) kit.splice(i, 1); stay.push(p); } else go.push(p); }
  return { stay, go };
}
// 买来的收进柜子带走，送的那套留在原处
export function packUp(s, keep) { const den = denOf(s), { stay, go } = bought(s); for (const p of go) { box(s, p.key); keep(p.key, p.s); } if (den.layout) den.layout = stay; }
