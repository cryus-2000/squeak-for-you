// 款式、气氛、特写布置：谁有了、怎么来的、换上什么。只有规则，不碰画面；数据在 styles.js
import { LOOK, SCENE, SETS, STYLES, TABLES, TONES, itemOf, styleKey } from './styles.js';

const { max, min, floor } = Math;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

// —— 存档 ——  逐项检查，认不出的当缺省。t 是理到一半的新存档（owned / equipped / homes 已经理好），e 是原来的
// t.look[家][部位]    只写和本来不一样的
// t.scene[部位]       六样都写；缺了就从旧的 equipped 推
// t.wear.got[类][哪件] 花瓜子换来的款式；t.wear.kept[家具] 收进木箱的那几件各是什么款式（空的是本来的样子）
// 一家的整套气氛：只留认得的、和本来不一样的
export function readLook(v) { const L = obj(v), out = {}; for (const part in LOOK) { const q = itemOf('look', part, own(L, part)); if (q && own(L, part) && q !== LOOK[part].items[0]) out[part] = q.k; } return out; }
export function readStyles(t, e) {
  const look = obj(e.look), scene = obj(e.scene), wear = obj(e.wear), got = obj(wear.got), kept = obj(wear.kept);
  t.look = {}; for (const home of Object.keys(t.homes)) t.look[home] = readLook(own(look, home));
  t.scene = {}; for (const slot in SCENE) t.scene[slot] = (own(scene, slot) && itemOf('scene', slot, own(scene, slot))?.k) || fromOld(slot, t.equipped);
  t.wear = { got: { style: {}, look: {}, scene: {} }, kept: {} };
  for (const type in TABLES) for (const of in TABLES[type]) { const L = [...new Set(list(own(obj(own(got, type)), of)))].filter((k) => typeof k === 'string' && k && itemOf(type, of, k)); if (L.length) t.wear.got[type][of] = L; }
  for (const key in STYLES) { const L = list(own(kept, key)).slice(0, t.stock?.[key] || 0).map((k) => styleKey(key, k)); if (L.some(Boolean)) t.wear.kept[key] = L; }
  // 身上穿着、名下却没有的：补上，不收走
  const have = (type, of, k) => { const q = itemOf(type, of, k), L = t.wear.got[type][of] || []; if (k && q?.cost && !(q.old && t.owned[q.old]) && !L.includes(q.k)) t.wear.got[type][of] = [...L, q.k]; };
  for (const home in t.look) for (const part in t.look[home]) have('look', part, t.look[home][part]);
  for (const slot in SCENE) have('scene', slot, t.scene[slot]);
  for (const home in t.layouts) for (const p of t.layouts[home] || []) if (p.s) have('style', p.key, p.s);
  for (const q of Object.values(obj(t.houses)).map(obj)) { for (const part in obj(q.look)) if (own(LOOK, part)) have('look', part, q.look[part]); for (const p of list(q.layout).map(obj)) if (p.s && own(STYLES, p.key)) have('style', p.key, p.s); }
  sync(t); return t;
}
// 旧的开关 → 新的键
function fromOld(slot, eq) {
  const L = SCENE[slot].items, hit = L.find((q) => q.old && eq[q.old]); if (hit) return hit.k;
  const on = ['nest', 'hood'].filter((k) => eq[k]).join(); return (on && L.find((q) => q.shows?.join() === on)?.k) || L[0].k;
}
// 新的键 → 旧的开关。旧字段含义不变：只有真是绿绒毯、格子靠垫、床头灯、桃子窝、小帐篷才算用着
function sync(t) {
  for (const slot in SCENE) for (const q of SCENE[slot].items) { const on = t.scene[slot] === q.k; if (q.old) t.equipped[q.old] = on && t.owned[q.old] === true; }
  const shows = itemOf('scene', 'shelter', t.scene.shelter)?.shows || []; for (const k of ['nest', 'hood']) t.equipped[k] = shows.includes(k);
}

// denOf：大鼠这会儿住的那座房子（sim/houses.js），气氛和布置都记在它那份里
export function createStyling({ s, den = () => null, wears = () => null, change, random, pets, bond, tower, lockText }) {
  const any = (a) => a[floor(random() * a.length)];
  const homeOk = (home) => !!own(s.look, home), mine = (home) => (home === 'rats' && den()) || { look: s.look[home], layout: s.layouts[home] };
  const flat = (home) => home !== 'rats' || !tower(); // 只有一层：屋顶是墙头的瓦檐，窗帘是墙边的短帘
  const parts = (home) => Object.keys(LOOK).filter((p) => home !== 'rats' || !wears() || wears().includes(p)) /* 别的房子墙和屋顶是它自己的，只换得了几样 */, called = (home, p) => (flat(home) && LOOK[p].flat) || LOOK[p].name;
  const opened = (g) => !!g && ((g.pets && pets() >= g.pets) || (g.bond && bond() >= g.bond) || false);
  const base = (type, of) => TABLES[type][of][0];
  const owns = (type, of, k) => { const q = itemOf(type, of, k); return !!q && (q === base(type, of) || (!q.cost && !q.gift) || opened(q.gift) || !!(q.old && s.owned[q.old]) || !!s.wear.got[type][of]?.includes(q.k)); };
  const wait = (g) => (g.pets ? `等到了 ${g.pets} 只就送` : `${lockText(g.bond)}就送`);
  // 界面拿去画的一项。cost：现在要花几颗；why：怎么才有
  function card(type, of, q) {
    const has = owns(type, of, q.k), locked = !has && !q.cost;
    return { type, of, k: q.k, name: q.name, sw: q.sw, pat: q.pat, tone: q.tone || '', owned: has, locked, cost: has || locked ? 0 : q.cost, gift: !!q.gift, why: has ? '' : q.gift ? wait(q.gift) : '' };
  }
  function take(type, of, k) { const q = itemOf(type, of, k); if (q.old) s.owned[q.old] = true; if (!owns(type, of, k)) (s.wear.got[type][of] ||= []).push(q.k); }
  const no = (why) => ({ ok: false, why, cost: 0 });

  // —— 有哪些 ——
  const styles = (key) => (own(STYLES, key) || []).map((q) => card('style', key, q));
  const fullLook = (L) => Object.fromEntries(Object.keys(LOOK).map((p) => [p, L?.[p] || LOOK[p].items[0].k])), look = (home) => fullLook(mine(home).look);
  const scene = () => ({ ...s.scene });
  const lookParts = (home) => parts(home).map((p) => ({ part: p, name: called(home, p), now: look(home)[p], items: LOOK[p].items.map((q) => card('look', p, q)) }));
  const sceneSlots = () => Object.keys(SCENE).map((p) => ({ part: p, name: SCENE[p].name, now: s.scene[p], items: SCENE[p].items.map((q) => card('scene', p, q)) }));
  // 整套：没写到的部位是本来的样子。价钱不会比缺的那几样加起来还贵
  function sets(type, home) {
    if (type === 'look' && home === 'rats' && wears()) return []; // 整套是照木屋配的
    const keys = type === 'look' ? parts(home) : Object.keys(SCENE), now = type === 'look' ? look(home) : s.scene;
    return SETS[type].map((q) => {
      const full = Object.fromEntries(keys.map((p) => [p, itemOf(type, p, q.parts[p])?.k || base(type, p).k])), miss = keys.filter((p) => !owns(type, p, full[p])), sum = miss.reduce((n, p) => n + (itemOf(type, p, full[p]).cost || 2), 0), free = opened(q.gift);
      return { type, set: true, k: q.k, name: q.name, text: q.text || '', tone: q.tone, parts: full, owned: !miss.length, locked: false, gift: !!q.gift && miss.length > 0, cost: free ? 0 : min(q.cost ?? sum, sum), why: miss.length && q.gift && !free ? wait(q.gift) : '', use: keys.every((p) => now[p] === full[p]) };
    });
  }

  // —— 换上 ——  没有的不给换；返回 {ok, why}
  function setLook(home, patch) {
    if (!homeOk(home)) return no('先挑一个家'); const next = { ...mine(home).look };
    for (const [p, k] of Object.entries(obj(patch))) { const q = own(LOOK, p) && itemOf('look', p, k); if (!q) return no('没有这一样'); if (!owns('look', p, q.k)) return no(`${q.name}还没有`); if (q === base('look', p)) delete next[p]; else next[p] = q.k; }
    if (home === 'rats' && den()) den().look = next; else s.look[home] = next; change(); return { ok: true, why: '', cost: 0 };
  }
  function setScene(patch) {
    const next = { ...s.scene };
    for (const [p, k] of Object.entries(obj(patch))) { const q = own(SCENE, p) && itemOf('scene', p, k); if (!q) return no('没有这一样'); if (!owns('scene', p, q.k)) return no(`${q.name}还没有`); next[p] = q.k; }
    s.scene = next; sync(s); change(); return { ok: true, why: '', cost: 0 };
  }
  // 布置里第 n 件是什么款式；改第 n 件。界面摆家具时直接把 s 写进布置，用不着这个
  const styleOf = (home, n) => mine(home).layout?.[n]?.s || '';
  function setStyle(home, n, k) {
    const p = mine(home).layout?.[n]; if (!p) return no('没有这一件'); const q = itemOf('style', p.key, k); if (!q) return no('没有这个款式'); if (!owns('style', p.key, q.k)) return no(`${q.name}还没有`);
    const v = styleKey(p.key, q.k); if (v) p.s = v; else delete p.s; change(); return { ok: true, why: '', cost: 0 };
  }
  // 花瓜子换一款：type 'style' | 'look' | 'scene'，of 是家具或部位，k 是哪款。换来以后各个家都能用。只记名下，穿不穿另说
  function buyStyle(type, of, k) {
    const q = own(TABLES, type) && own(TABLES[type], of) && itemOf(type, of, k); if (!q || !k) return no('没有这一样'); const c = card(type, of, q);
    if (c.owned) return { ok: true, why: '', cost: 0 }; if (c.locked) return no(c.why); if (s.seeds < c.cost) return no(`还差 ${c.cost - s.seeds} 颗瓜子`);
    s.seeds -= c.cost; take(type, of, k); change(); return { ok: true, why: '', cost: c.cost };
  }
  // 整套换来，并且换上
  function buySet(type, k, home) {
    const q = own(SETS, type) && (type === 'scene' || homeOk(home)) && sets(type, home).find((r) => r.k === k); if (!q) return no('没有这一套');
    if (!q.owned && s.seeds < q.cost) return no(`还差 ${q.cost - s.seeds} 颗瓜子`);
    const cost = q.owned ? 0 : q.cost; s.seeds -= cost; for (const p in q.parts) take(type, p, q.parts[p]);
    const r = type === 'look' ? setLook(home, q.parts) : setScene(q.parts); return { ...r, cost };
  }

  // —— 随手一搭 ——  只用已经有的，挑一个色系搭；prev 是现在的样子，不会搭出一模一样的
  let last = ''; // 上回搭的色系，这回换一个
  function mix(slots, prev) {
    const usable = slots.map(({ type, of }) => [type, of, TABLES[type][of].filter((q) => owns(type, of, q.k))]), hits = (t) => usable.filter((u) => u[2].some((q) => q.tone?.split(' ').includes(t))).length;
    let out = null, tone = '';
    for (let n = 0; n < 12; n++) {
      const pool = TONES.flatMap((t) => Array(floor(hits(t) * (t === last ? 0.2 : 1) * 10)).fill(t)), near = { wood: 'cream', cream: 'wood', sage: 'cream', berry: 'cream', sky: 'cream', snow: 'wood' }, of = (q, t) => q.tone?.split(' ').includes(t); tone = pool.length ? any(pool) : TONES[0];
      // 小窝那几样认准一整套，只混进一两样别的，不拼得花里胡哨；家具和特写一样样挑
      const whole = (t) => usable.filter((u) => u[0] === 'look').flatMap((u) => u[2].filter((q) => of(q, t)).map((q) => q.k)), W = whole(tone), base = W.length ? any(W) : (whole(near[tone])[0] || '');
      out = usable.map(([type, , L]) => { const a = L.filter((q) => of(q, tone)), b = L.filter((q) => of(q, near[tone])), main = type === 'look' && random() < 0.8 && L.find((q) => q.k === base); return (main || (a.length ? any(a) : b.length ? any(b) : L[0])).k; });
      if (out.filter((k, i) => k !== prev[i]).length * 3 >= out.length || (n > 8 && out.some((k, i) => k !== prev[i]))) break; // 换得太少看不出来，再挑
    }
    last = tone; return { tone, picks: out };
  }

  // —— 收进木箱的那件是什么款式 ——  最后收的先拿出来
  const keep = (key, k) => { const n = max(0, (s.stock[key] || 0) - 1), L = [...(s.wear.kept[key] || [])]; while (L.length < n) L.unshift(''); L.length = n; L.push(styleKey(key, k)); if (L.some(Boolean)) s.wear.kept[key] = L; else delete s.wear.kept[key]; };
  const unkeep = (key) => { const L = s.wear.kept[key]; if (!L) return ''; const k = L.length > (s.stock[key] || 0) ? L.pop() : ''; if (!L.some(Boolean)) delete s.wear.kept[key]; return k || ''; };
  const keptStyle = (key) => { const L = s.wear.kept[key]; return (L && L.length >= (s.stock[key] || 0) && L[L.length - 1]) || ''; };
  // 特写那几样走老路子买的（buy('blanket')），新的也跟上
  const wearOld = (key) => { for (const slot in SCENE) { const q = SCENE[slot].items.find((r) => r.old === key); if (q) s.scene[slot] = q.k; } sync(s); };

  return { keep, unkeep, wearOld, fullLook, api: { styles, styleOf, setStyle, buyStyle, buySet, look, setLook, lookParts, scene, setScene, sceneSlots, sets, owns, mix, keptStyle } };
}
