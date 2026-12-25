// 换房子这一下：先看一眼、搬过去、搬回来。画面淡出去，把旧的换下、新的搭好，再淡进来。卡片和按钮在 houses.js，这里只管换。
// homes 是小窝画面里存着的那几个家，make(key, over) 按存档搭一个（over 盖掉几样），use(h) 换成它；这几样由 homeview.js 给
// 看一眼的时候，自己的家原样停在一边（own），一样都没拆：不看了马上换回来，它们待在哪儿、在做什么都没变
import { settle } from '../home/here.js';
import { forge } from '../home/thrift.js';
import { planOf } from '../home/plans/index.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// busy() 这会儿不能换的原因，leave() 收起布置、放下手上的东西，spare() 腾点内存
export function createMoving({ ui, sim, canvas, renderer, homes, make, use, busy, leave, spare }) {
  const { $ } = ui; let looking = null, own = null, turn = 0, dark = null, moving = false, inside = false, queued = false; // queued：等着它们忙完再换； turn：换到第几回，后来的一回把前面还没换成的顶掉；dark：正黑着
  // 楼层按钮：几层、叫什么跟着房子走
  function tabs() { const L = planOf(looking || sim.house()).floors; for (const b of ui.all('#floors [data-lv]')) { const l = b.dataset.lv !== 'all' && L[+b.dataset.lv], t = b.firstChild; if (l && t.textContent !== l.name) t.textContent = l.name; } }
  const fade = (out) => canvas.animate([{ opacity: out ? 1 : 0 }, { opacity: out ? 0 : 1 }], { duration: ui.calm ? 1 : out ? 250 : 450, fill: out ? 'forwards' : 'none' });
  const light = () => { if (!dark) return; const d = dark; dark = null; fade(false); d.cancel(); };
  // 堵着上楼的路、只好收起来的：进木箱，说一声
  function tidy(h) {
    if (!h.stowed?.length || looking) return; const L = h.stowed; h.stowed = []; sim.setLayout(h.key, h.layout()); for (const q of L) sim.store(q.key, h.key, q.s);
    ui.note(`有 ${L.length} 件家具挡着${h.lvs > h.plan.base ? '门口' : '上楼'}的路，先收进木箱了。`);
  }
  // 停下眼前的，搭新的。搭不成就当没换过。饿不饿、困不困跟着老鼠走；它们各自待在哪层，新家自己安排
  function build(type, ctx) {
    const old = homes.get('rats'), was = new Map(old?.pets.map((p) => [p.index, { ...p.need }])); old?.stop(); settle(type);
    let h; try { h = make('rats', ctx); } catch (e) { settle(old?.type || 'wood'); old?.start(); throw e; }
    for (const p of h.pets) if (was.has(p.index)) Object.assign(p.need, was.get(p.index)); return h;
  }
  const put = (h) => { homes.delete('rats'); homes.set('rats', h); };
  const warm = (h) => { try { forge(renderer, h.scene, h.camera); } catch (e) { console.error(e); } };
  // 天黑下来再换。等的时候又挑了别的、又不看了，这一回就算了（why 是空的，不用说）
  async function change(fn) {
    const me = ++turn; let why = busy(); queued = true; for (let k = 0; why && k < 12 && me === turn; k++) { await wait(250); why = busy(); } if (me !== turn) return { ok: false, why: '' }; queued = false; if (why) return { ok: false, why }; // 有鼠正往上爬这种一会儿就完的，等一等；三秒还没完就说一声
    const d = (dark ||= fade(true)); await d.finished.catch(() => {}); if (me !== turn) return { ok: false, why: '' };
    let r; try { const no = busy(); r = no ? { ok: false, why: no } : fn(); } catch (e) { console.error(e); r = { ok: false, why: '这回没换成，还住在原来那儿。' }; } moving = false; tabs();
    for (let n = 0; n < 40 && me === turn && homes.get('rats')?.grade?.brewing; n++) await wait(40); // 新的那座还没画出来，先别亮
    if (me === turn) requestAnimationFrame(() => me === turn && light()); return r;
  }
  const none = () => {};
  // 只看一眼：什么都不存。看完要么 moveIn 搬过去，要么 end 不看了
  function peek(type) {
    if (moving) return Promise.resolve({ ok: false, why: '' }); if (type === sim.house()) { end(); return Promise.resolve({ ok: true }); }
    const q = sim.peekHouse(type); if (!q) return Promise.resolve({ ok: false, why: '没有这座房子。' });
    return change(() => {
      const care = { ...sim.care('rats') }, old = homes.get('rats'); spare();
      const h = build(type, { getHouse: () => type, getLayout: () => q.layout, getFloors: () => q.floors, getLook: () => q.look, getMarks: () => ({ husks: [], papers: [], treats: [] }), getCare: () => care, getHoard: () => ({ in: '', out: '', cheek: '' }), getPantry: (k) => ({ snacks: sim.snacks(k), stock: { ...sim.state.stock }, bedding: sim.bedding(k).key, open: '', grain: sim.state.jar, keep: none, say: none }), save: none, event: none, haul: none, keepHoard: none, giftFor: () => null, reopened: none });
      if (looking) old.dispose(); else own = old; looking = type; put(h); use(h); warm(h); return { ok: true };
    });
  }
  // 不看了：当场换回自己的家。不管从哪儿离开都走这里，叫几回都行
  function end() {
    if (inside || !(looking || dark || moving || queued)) return; turn++; moving = queued = false; if (looking) { const h = homes.get('rats'), mine = own; looking = own = null; h.stop(); settle(mine.type); put(mine); use(mine); h.dispose(); tabs(); if (!dark) fade(false); } light();
  }
  // 搬过去，搬回来也是它。bring：花钱买的家具收进木箱带走
  async function moveIn(type, { bring = false } = {}) {
    if (moving) return { ok: false, why: '' }; if (type === sim.house()) { end(); return { ok: true }; }
    const can = sim.houses().find((h) => h.type === type); if (!can) return { ok: false, why: '没有这座房子。' }; if (!can.ok) return sim.moveTo(type); moving = true;
    const r = await change(() => {
      if (looking) { const h = homes.get('rats'), mine = own; looking = own = null; h.stop(); settle(mine.type); put(mine); use(mine); h.dispose(); } // 先回到自己家，照平常那样收起布置、存好，再搬
      inside = true; try { leave(); } finally { inside = false; } const old = homes.get('rats'), from = sim.house(); if (old) sim.setLayout('rats', old.layout());
      const r = sim.moveTo(type, { bring }); if (!r.ok) return r;
      let h; try { h = build(type); } catch (e) { sim.moveTo(from); throw e; } put(h); use(h); old?.dispose(); warm(h); tidy(h); return r;
    });
    moving = false; if (r.ok) ui.note(r.text, 4200, 1); return r;
  }
  settle(sim.house()); tabs();
  return { peek, end, back: end, moveIn, tidy, tabs, get peeking() { return looking; }, get on() { return !!looking || !!dark || moving; }, get moving() { return moving; }, get own() { return own; } };
}
