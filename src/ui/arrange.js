// “帮我摆”：给家里现有的家具找一套摆得下、路都通、看着也顺眼的位置
import { DEFAULTS } from '../home/furniture.js';
import { KITS } from '../home/levels.js';
import { presetOf } from '../home/here.js';

const { abs, max, min, random, round, PI, hypot } = Math;
// 高的靠后墙和左墙，不挡视线；矮的放前面和中间
const TALL = { house: 1, wheel: 1, hammock: 1, shelf: 1.2, box: 0.7, mushroom: 0.9, teapot: 0.8, pocket: 0.5, tunnel: 0.35, millet: 0.4, bridge: 0.5, cart: 0.4 };
const ORDER = ['house', 'shelf', 'wheel', 'hammock', 'mushroom', 'teapot', 'box', 'pocket', 'dig', 'peas', 'sand', 'bridge', 'tunnel', 'bed', 'rug', 'bowl', 'bottle', 'stone', 'cart', 'chew', 'millet', 'flower', 'lantern'];

// 默认的镜头从哪边看过来（竖屏时转过去一些）。跑轮的开口要冲着看的人，不然只看得见轮子背面
const facing = (home) => (home.lvs > 1 ? 0.34 : 0.42 + (innerWidth / innerHeight < 0.85 ? 0.95 : 0));

// 新买的一件在 lv 层没地方放：挪挪这层别的。成了返回那件家具，不成一切照旧
export function squeeze(home, key, lv = 0, most) {
  const f = home.place({ key, x: 0, z: 0, r: 0, ...(lv ? { lv } : {}) });
  if (fitIn(home, f, lv, most)) return f;
  home.remove(f); return null;
}
// 给 f 在 lv 层腾个地方：先试着只挪一件，不行这层整个重摆。成了返回 true，不成一切照旧。most：最多找这么久（毫秒），她在等着
export function fitIn(home, f, lv = 0, most = 1500) {
  const from = { x: f.x, z: f.z, r: f.r, lv: f.lv }, began = performance.now(), until = began + most; f.lv = lv || undefined; f.top = null;
  const old = home.loose(lv).filter((q) => q !== f).map((q) => [q, q.x, q.z, q.r]), area = (q) => { const a = home.footprint(q); return a.w * a.d; };
  const back = () => { for (const [q, x, z, r] of old) { Object.assign(q, { x, z, r }); home.sync(q); } };
  for (const [q] of [...old].sort((a, b) => area(a[0]) - area(b[0]))) {
    if (performance.now() - began > most * 0.6) break;
    if (arrange(home, { lv, stay: old.filter((o) => o[0] !== q).map((o) => o[0]), budget: 160, all: true, until })) return true;
    back();
  }
  if (arrange(home, { lv, budget: most * 0.6, all: true, until })) return true;
  back(); Object.assign(f, from); home.sync(f); home.refresh(); return false;
}

// 楼梯口挡着，一层楼整个重摆来腾，一件都不收。成了返回 true，不成一切照旧
export function clearDoor(home, budget = 900) {
  const old = home.items.filter((f) => !f.fixed).map((f) => [f, f.x, f.z, f.r]), shut = home.shut; home.shut = true;
  try { if (arrange(home, { all: true, budget })) return true; } finally { home.shut = shut; }
  for (const [f, x, z, r] of old) { Object.assign(f, { x, z, r }); home.sync(f); } home.refresh(); return false;
}

// stay：这几件不动；all：有一件摆不下就算没成（不往柜子里收）；lv：只摆这一层，别的层不碰。楼还没搭上、楼梯口挡着的（home.shut），按有楼的规矩摆，楼梯口就空出来了
export function arrange(home, how = {}) {
  const was = home.lvs; if (home.shut) home.lvs = max(2, was);
  try { return lay(home, how); } finally { if (home.lvs !== was) { home.lvs = was; home.refresh(); } }
}
// 只有她点“帮我摆”才讲究挤不挤：楼梯口、粮碗、水壶、软垫、吊床、圆窝边上，尽量留出两只错身的宽度
const HUB = ['bowl', 'bottle', 'rug', 'hammock', 'bed'];
function lay(home, { fresh = true, budget = 650, stay = null, all: every = false, lv = 0, until = Infinity }) { // until：到这一刻怎么都得停
  const all = home.loose(lv), others = home.items.filter((f) => !all.includes(f)), was = all.map((f) => [f.x, f.z, f.r]);
  const [x0, x1, z0, z1] = home.rect(lv), W = x1 - x0, D = z1 - z0, mz = (z0 + z1) / 2, began = performance.now();
  const size = (f) => home.footprint(f), az = facing(home), easy = !every, two = 4 * home.girth(), near = (g) => (g > 0.3 && g < two ? (two - g) * 0.7 : 0), E = easy && home.lvs > 1 ? home.ends(lv) : [];
  let best = null;

  const spots = (f, wild) => {
    const out = [], down = home.on(lv).map((o) => [o, size(o)]), tall = TALL[f.key] || 0, mouth = f.key === 'wheel' && f.def.spots[0].from; // 跑轮敞着的那面要让人看得见
    for (let r = 0; r < 4; r++) {
      f.r = r;
      const a = size(f);
      for (let x = x0 + a.w; x <= x1 - a.w + 0.01; x += 0.5) for (let z = z0 + a.d; z <= z1 - a.d + 0.01; z += 0.5) {
        const back = z - a.d - z0, left = x - a.w - x0, right = x1 - x - a.w, front = z1 - z - a.d;
        // 背朝着哪面墙，就看离那面墙多远
        const behind = [back, left, front, right][r], edge = min(back, left, right, front);
        let c = tall ? tall * (min(back, left) * 0.9 + behind * 0.6 + (mouth ? 22 * (1 - Math.cos(az - Math.atan2(...mouth) - (r * PI) / 2)) : r > 1 ? 4 : 0)) : 0;
        if (!tall) c += 0.35 * max(0, mz - z) + (f.key === 'bottle' ? behind * 3 + (r === 3 ? 0 : 0.8) : f.key === 'bowl' ? 0.25 * hypot(x - W * 0.15, z - mz - D * 0.12) + (edge < 0.5 ? 1 : 0) : edge * 0.45 + (r > 1 ? 0.5 : 0));
        c += home.tight(f, x, z);
        for (const [o, b] of down) { const gap = max(abs(x - o.x) - a.w - b.w, abs(z - o.z) - a.d - b.d); if (gap < -0.01) { c = 1e9; break; } c += gap < 1.2 ? (1.2 - gap) * 0.9 : 0; if (easy && (HUB.includes(f.key) || HUB.includes(o.key))) c += near(gap); }
        if (easy && HUB.includes(f.key)) c += near(back) + near(left) + near(right) + near(front);
        for (const q of E) c += max(0, two - hypot(max(0, abs(x - q.x) - a.w), max(0, abs(z - q.z) - a.d))) * 2;
        if (c < 1e8) out.push([c + random() * wild, r, x, z]);
      }
    }
    return out.sort((p, q) => p[0] - q[0]);
  };
  const late = () => { const t = performance.now(); return t > until || t - began > budget * (stay || best ? 2 : 5); }; // 机器慢、一种都还没摆成的时候多等一会儿，不然会说摆不下
  const put = (f, r, x, z) => { f.r = r; f.x = x; f.z = z; f.a = (r * PI) / 2; };
  const attempt = (wild, preset) => {
    home.items = [...others, ...(stay || [])];
    let cost = 0;
    const left = all.filter((f) => !stay?.includes(f)).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key) + (wild ? (random() - 0.5) * 3 : 0));
    const list = preset ? preset.map((p) => ({ ...p })) : [];
    // 先把出厂那套摆上，多出来的再找空位
    for (const p of list) {
      const k = left.findIndex((f) => f.key === p.key);
      if (k < 0) continue;
      const [f] = left.splice(k, 1);
      put(f, p.r, p.x, p.z); home.items.push(f);
    }
    const out = [];
    for (const f of left) {
      const c = spots(f, wild), rest = home.deck(lv, home.on(lv), 0.25); // 先摆下的那些不动，它们那份地图只画一回
      home.items.push(f);
      let ok = false;
      for (let n = 0, step = 1; n < c.length && n < 160; n += step) {
        const [q, r, x, z] = c[n];
        put(f, r, x, z);
        if (!home.problem(f, rest)) { cost += q; ok = true; break; }
        if (late()) return null;
        if (n > 20) step = 5;
      }
      if (!ok) { home.items.pop(); out.push(f); if (f.def.keep || every) return null; }
    }
    if (easy) cost += 5 * home.cramped(lv).reduce((n, q) => n + q[1], 0);
    return { cost: cost + out.length * 100, out, places: home.loose(lv).map((f) => [f, f.x, f.z, f.r]) };
  };

  const fit = home.data.solo ? home.unit / 0.9 : 1;
  const preset = presetOf(home, lv) || (lv ? KITS[lv] : DEFAULTS[home.data.solo ? 'hamster' : 'rats'].map((p) => ({ ...p, x: round(p.x * fit * 4) / 4, z: round(p.z * fit * 4) / 4 })));
  if (!fresh) best = attempt(0, preset);
  for (let n = 0; n < 40 && performance.now() < until && performance.now() - began < budget * (stay || best || n > 5 ? 1 : 4); n++) {
    const t = attempt(1.2 + n * 0.25);
    if (t && (!best || t.cost < best.cost || (t.out.length < best.out.length))) best = t;
    if (best && !best.out.length && (n >= (easy ? 9 : 5) || stay)) break;
    if (stay && n > 1) break;
  }
  // 出厂那套只兜底：它不用算分，拿来比总会赢，那样每次点都是同一种摆法
  if (!stay && (!best || best.out.length)) { const t = attempt(0, preset); if (t && (!best || t.out.length < best.out.length)) best = t; }
  if (!best) { // 实在摆不出来就保持原样
    home.items = [...others, ...all];
    all.forEach((f, k) => put(f, was[k][2], was[k][0], was[k][1]));
    home.refresh();
    return null;
  }
  home.items = [...others, ...best.places.map((p) => p[0]), ...best.out];
  for (const [f, x, z, r] of best.places) { put(f, r, x, z); home.sync(f); }
  for (const f of best.out) home.remove(f);
  home.refresh();
  home.mark();
  return { out: best.out.map((f) => f.key), left: best.out, ms: performance.now() - began };
}
