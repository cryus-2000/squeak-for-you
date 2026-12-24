// 顶上那条提示。全局只有这一条，一次说一句，排队。哪种先说、留多久都写在 KINDS 里
// 手上动作的回应（reply）不排队，马上换上，说完接着刚才那句
export const KINDS = {
  reply: { rank: 0 },
  broken: { rank: 1, stay: true, firm: true }, // 存不进去。点了才走
  parcel: { rank: 2, stay: true }, // 小纸箱。点了才走
  closer: { rank: 3, ms: 6000 }, gift: { rank: 3, ms: 6000 }, // 更亲了、小礼物
  task: { rank: 1.5, ms: 6000, soon: true, many: 3 }, more: { rank: 1.5, ms: 6000, soon: true, many: 3 }, // 小事做到了：当下就说，正说着的别的话让一让，说完再接着
  goal: { rank: 3, ms: 8000 }, print: { rank: 3, ms: 6500 }, // 又能加盖了、又多一个小脚印
  say: { rank: 3.5, many: 4 }, // 别的话，照字数长短
  // 教程排在 4：它一直挂着，不进队，见 stand
  page: { rank: 5, ms: 5000 }, // 图鉴多了一页
  pals: { rank: 6, ms: 5000 }, // 谁和谁要好
  fresh: { rank: 7, ms: 6000, once: true }, // 新东西来了：每次打开最多介绍一样
};
const READ = 2500, GLANCE = 1200, GUIDE = 4, TURN = 7000; // 点了才走的，先挂这么久；后头有别的要说就让一让，说完再回来

// 一句：{ kind, text, art 左边的小图, act 末尾带下划线的动词, go 点了做什么, ms, seen 真说出来了, when 轮到说的时候再问一遍还对不对，不对就不说了 }
// may(n)：这会儿能不能说。false 先留着；给个数，就只说这么久，剩下的留到以后
export function createQueue({ show, may = () => true, now = () => performance.now(), wait = setTimeout, stop = clearTimeout }) {
  let list = [], cur = null, until = 0, since = 0, timer, met = null, guide = false, guiding = false;
  const kind = (n) => KINDS[n.kind], rank = (n) => (n.had ? 8 : kind(n).rank), able = (n) => !(kind(n).once && met && met !== n) && may(n);
  const stale = (n) => !!n.when && !n.when();
  const best = () => (list = list.filter((n) => !stale(n))).reduce((a, n) => (able(n) && (!a || rank(n) < rank(a)) ? n : a), null);
  const long = (n) => (kind(n).stay ? TURN : n.ms || kind(n).ms || 1800 + n.text.length * 95);
  // 正说着的先收起来。才说了一闪的、点了才走的，过会儿从头再说。回应被别的话顶掉就算了，keep 是这会儿不方便说，得留着
  function park(keep) { const n = cur; if (!n) return; cur = null; stop(timer); if (!kind(n).stay && now() - since > (kind(n).soon ? GLANCE : READ)) return; /* 已经看清了的，让开以后不再说一遍 */ if ((keep || n.kind !== 'reply') && (kind(n).stay || until - now() > 250)) list.unshift(n); }
  function next() {
    stop(timer); const n = best(); cur = null;
    if (!n || (guide && rank(n) > GUIDE)) { until = 0; guiding = guide; return show(null, guiding); }
    list = list.filter((q) => q !== n); cur = n; guiding = false; if (kind(n).once) met = n;
    const some = may(n), ms = typeof some === 'number' ? some : long(n); since = now(); until = since + ms; show(n, false); n.seen?.();
    timer = wait(() => { if (cur !== n) return; if (kind(n).stay) { if (kind(n).firm) return; n.had = true; if (typeof some === 'number') n.peeked = true; else if (!best() && !guide) return; park(); } next(); }, ms);
  }
  return {
    push(n) {
      if (!n.text) return; const same = (q) => q.text === n.text;
      if (n.kind === 'reply') { list = list.filter((q) => !same(q)); if (cur && same(cur)) cur = null; if (!may(n)) return void list.push(n); park(); list.unshift(n); return next(); }
      if (list.some(same) || (cur && same(cur))) return;
      const most = kind(n).many || 1, mine = list.filter((q) => q.kind === n.kind && !q.had); if (mine.length >= most) list = list.filter((q) => q !== mine[0]); // 同一种没说的，只留最后一条
      list.push(n); if (!cur || (able(n) && (cur.had || (kind(n).soon && !kind(cur).soon && kind(n).rank < rank(cur) && cur.kind !== 'reply')))) { park(); next(); }
    },
    // 那句用不着了
    drop(text) { list = list.filter((n) => n.text !== text); if (cur?.text === text) { cur = null; next(); } },
    // 点了一下正说着的这句
    tap() { const n = cur; if (!n || (!n.go && !kind(n).stay)) return; cur = null; next(); n.go?.(); },
    // 教程：on 的时候一直挂着，前三种和回应可以先插进来
    stand(on) { if (guide === !!on) return; guide = !!on; if (!cur) next(); else if (cur.had && guide) { park(); next(); } },
    // 能不能说变了（开了面板、放完了片子）就来看一眼
    poke() { if (cur && stale(cur)) { cur = null; next(); } else if (cur && !may(cur)) { park(true); next(); } else if (!cur && best()) next(); },
    clear(k) { list = list.filter((n) => n.kind !== k); if (cur?.kind === k) { cur = null; next(); } },
    get talking() { return !!cur && until > now(); }, get guiding() { return guiding; }, get now() { return cur; }, get left() { return list.length; },
  };
}

// 接到页面上：el 是那条，paint(guiding) 去画教程
export function createNotice({ el, paint, may, lost }) {
  const queue = createQueue({
    may,
    show(n, guiding) {
      const at = el.contains(document.activeElement); el.classList.toggle('shown', !!n);
      if (n) { el.innerHTML = n.art || ''; el.append(n.text); if (n.act) { const b = document.createElement('button'), u = document.createElement('u'); u.textContent = n.act; b.append(u); el.append(b); } el.classList.toggle('pictured', !!n.art); }
      el.classList.toggle('live', !!n && !!(n.go || KINDS[n.kind].stay)); paint(guiding); if (at) lost?.(); // 焦点在那个动词上，它没了
    },
  });
  el.onclick = queue.tap; return queue;
}
