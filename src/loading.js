// 开门前的那幅画（road.cjs）：小鼠叼着瓜子往窝里走，走到哪儿就是进度到哪儿。页面还在路上的时候数后面那段大脚本到了多少个字；到齐了还要搭一会儿小窝，那时候脚本动不了，
// 所以每次都把后头要走的几步、歇下来闻一闻的样子先排好，整段交给浏览器自己放（只挪 transform、opacity，页面忙着也不停）。
// 单独一小段，排在大脚本前面先跑。TOTAL 是大脚本一共多少字，打包时填。__bar(1) 到齐了，回一个“画已经摆上去了”；__bar(2) 窝画出来了：让它快走几步进门、画淡掉，都好了再叫 done（按钮这时候才出来，不和画叠着），回一个“会不会叫”；__bar(0) 打不开，直接收掉
(() => {
  const $ = (q) => document.querySelector(q), { min, max, round, floor, exp } = Math, root = $('#road'), say = $('#startup'), here = document.currentScript, rat = $('#road .r-rat'), body = $('#road .r-body'), legs = $('#road .r-legs'), gate = $('#gate'), trail = $('#road .r-trail'), prints = trail.firstChild;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, clock = () => performance.now(), t0 = clock(), WORD = say.textContent;
  // 上半身 7 张：0 走路，1 低头闻，2 抬头望，3 眨眼，4 5 转身，6 背过去进门。腿 22 张：0 到 11 走一圈（23.81 格），12 到 17 进门那一圈，18 到 21 是低头、抬头时候的（下巴跟腿在一张图上）。
  // LEAN 是换到第几张腿的时候上半身歪多少（矩阵，照着整只的图对出来的）。一圈里第 1、7 张最像站着，只在这两处停
  const STEP = 23.81 / 12, NOSE = 46, SIDE = 4.64, UP = 0.72, REST = [[0, 380], [1, 130], [0, 110], [1, 130], [0, 110], [1, 140], [0, 520], [2, 760], [0, 260], [3, 120], [0, 760]],
    LEAN = [[1.0088,.0044,.0117,.9966,-.07,-1.58],[1.0112,.0005,-.0008,1.0022,.45,-.99],[1.0138,-.0063,-.0167,1.0113,.77,-.88],[1.0117,-.0088,-.0249,1.0155,1.18,-.94],[1.0104,-.011,-.0284,1.0183,1.05,-.68],[1.0081,-.0096,-.0253,1.0164,.7,-.42],[1.0023,-.0033,-.0136,1.0066,.55,-.37],[1,0,0,1,0,0],[1.0032,-.0014,.0099,.999,-.91,-.16],[1.0056,-.0037,.0195,1.001,-1.45,-.3],[1.0044,.0031,.0249,.9919,-1.05,-1.21],[1.0075,.0037,.0209,.9948,-.76,-1.48],[1,0,0,1,0,0],[1.002,-.0044,-.0047,1.0054,-.96,.48],[1.0147,-.0061,-.0089,1.0033,-2.41,.57],[1.0268,-.0039,-.0143,.9991,-2.97,1.06],[1.0252,-.0006,-.017,.9973,-1.93,.64],[1.0125,-.0006,-.0084,.9979,-.59,-.04]];
  let u = 1, wide = 0, x0 = 0, door = 0, all = 1, list = [{ t: 0, n: 0, h: 0 }], from = clock(), goal = 0, live = [], lights = [], ends = 0, at = 0, had = 0, moved = t0, slow = false, near = false, gone = false, cut = false;

  // —— 摆：屏幕多大，一格就多大；脚踩哪条线、屋子放哪儿、从哪儿起步 ——
  function lay() {
    const w = innerWidth, h = innerHeight, tall = w / h < 0.85, low = h < 550, words = say.getBoundingClientRect().bottom; u = round(60 * (tall ? min(w / 225, h / 410) : low ? min(w / 470, h / 236) : min(w / 520, h / 330))) / 60; wide = w / u;
    // 竖屏放不下整座木屋：正脸、门、墙角都露着，侧墙从屏幕边上出去
    const g = h * (tall ? 0.805 : low ? 0.81 : 0.8), hx = wide < 380 ? wide - 154 : min(wide - 296, wide * 0.6), roof = g - 163 * u, s = tall ? min(1.75, w / 424, h / 700) : low ? min(w / 780, h / 425) : min(w / 930, h / 560); // s 是绳子的一格，不跟着小鼠一起大
    door = hx + 26.5; all = max(5, min(23, floor((door - 12) / STEP / 6))); all -= 1 - (all % 2); x0 = door - all * 6 * STEP; // 单数：到门口正好迈着第 7 张，接得上转身
    const rope = low ? max(words - 8 * s, 0) : words + max(12 * s, min(60 * s, (roof - words - 62 * s) * (tall ? 0.5 : 0.4))), put = (k, v) => root.style.setProperty(k, v); put('--u', u + 'px'); put('--g', g.toFixed(1) + 'px'); put('--hx', (hx * u).toFixed(1) + 'px'); put('--jx', ((wide < 380 ? 3 : max(20, x0 - 20)) * u).toFixed(1) + 'px'); put('--rope', rope.toFixed(1) + 'px');
    root.classList.toggle('slim', wide < 380);
    // 绳子一段接一段挂过去，灯泡在哪儿就在哪儿放一团光
    const box = $('#road .r-string'), one = box.querySelector('.r-flags'), W = w / s; for (const e of [box, $('#road .r-sun')]) e.style.setProperty('--u', s + 'px'); box.querySelectorAll('.r-flags ~ *').forEach((e) => e.remove()); lights = [[door + NOSE, [...root.querySelectorAll('.r-lamp')]]];
    for (let k = 0, off = low ? W - 472 * Math.ceil(W / 472) : W < 473 ? (W - 472) / 2 : 0; off < W; k++, off += 472) { const peg = document.createElement('i'); peg.className = 'r-peg'; peg.style.left = off * s + 'px'; box.append(peg); let e = one; if (k) box.append((e = one.cloneNode())); e.style.left = off * s + 'px'; for (const [x, y] of [[52, 24.5], [152.8, 39.2], [253.5, 42.9], [354.4, 35.5]]) { const b = document.createElement('i'); b.className = 'r-bulb'; b.style.left = (off + x) * s + 'px'; b.style.top = y * s + 'px'; box.append(b); lights.push([min(((off + x) * s) / u, door + NOSE), [b]]); } }
  }
  const X = (n) => x0 + min(n, all * 6) * STEP;
  // 走了 n 步、头是第 h 张，这时候在哪儿、用哪几张图。过了门口那一步是转身，再往后是背过去往里走，斜着往里头去一点
  const look = ({ n, h }) => { const k = n - all * 6; const p = (n + 1) % 12; if (k < 1) return [X(n), 0, h, h % 3 ? (p === 7 ? 19 : 17) + h : p, p]; const m = max(0, k - 2); return [door + [0, 2.7, 8.2][min(k, 2)] + m * SIDE, -m * UP, k < 3 ? 3 + k : 6, k < 3 ? -1 : 12 + ((k - 3) % 6), k < 3 ? 7 : 12 + ((k - 3) % 6)]; };

  const trod = (s) => min(look(s)[0], door + 14) - 24; // 脚印印到哪儿：它拐进门去了，外头就不再往前印（正好停在两个脚印中间，不切半个）

  // —— 走：list 是排好的样子，一条一条 { t 什么时候, n 走了几步, h 头是哪张 } ——
  const now = () => { const t = clock() - from; let q = list[0]; for (const s of list) { if (s.t > t) break; q = s; } return { t, q }; };
  // 走到第 half 个落脚处，一圈 pace 毫秒；到了就歇着闻
  function walk(half, pace, rest = 14) {
    const { t, q } = now(), stop = half * 6, start = q.n, next = list[list.indexOf(q) + 1], going = next && next.n > q.n; let due = t, n = start; goal = half; list = [q]; // going：正迈着步子呢，接着迈，不停一下
    if (stop > n) { due = going ? max(t, q.t + pace / 12) : t + 20; while (n < stop) { n++; list.push({ t: due, n, h: 0 }); const edge = min(n - start + (going ? 4 : 0), stop - n); due += (pace / 12) * (edge < 3 ? 1.45 - edge * 0.15 : 1); } } ends = due;
    for (let k = 0; k < rest; k++) for (const [h, d] of REST) { list.push({ t: due, n, h }); due += d; }
    play(t, due);
  }
  // 位置和步子一格一格同时换，脚才踩得住；两个点差得要够小，不然偶尔有一屏正好落在中间，露出两个半只。不用 steps()：苹果的浏览器碰上它就要靠脚本那条线，页面一忙会停；写成挨着的两个点，哪家都能自己放
  function play(t, end) {
    const old = live, px = (x, y = 0) => `translate(${(x * u).toFixed(2)}px,${(y * u).toFixed(2)}px)`, looks = [[rat, (s) => { const [x, y] = look(s); return px(x, y); }],
      [body, (s) => { const [, , c, , l] = look(s), [a, b, e, d, x, y] = LEAN[l], X = (c % 2) * 167.39, Y = (c >> 1) * 68.86; return `matrix(${a},${b},${e},${d},${((x - a * X - e * Y) * u).toFixed(2)},${((y - b * X - d * Y) * u).toFixed(2)})`; }],
      [legs, (s) => { const l = look(s)[3]; return px(l < 0 ? 99 : (l % 3) * -87.27, floor(l / 3) * -29.66); }], [trail, (s) => px(trod(s) - wide)], [prints, (s) => px(wide - trod(s))]];
    from = clock() - t; if (still) list = [{ ...list.find((s) => !s.h) || list[0], t: 0 }];
    live = looks.map(([e, f]) => { e.style.transform = f(list[list.length - 1]); if (still) return null; const K = []; let was = '';
      for (const s of list) { const v = f(s), o = max(0, (s.t - t) / (end - t)); if (v === was) continue; if (K.length) K.push({ offset: max(K[K.length - 1].offset, o - 1e-10), transform: was }); K.push({ offset: o, transform: v }); was = v; } K.push({ offset: 1, transform: was });
      return e.animate(K, { duration: end - t, fill: 'both' }); }).filter(Boolean); const begun = clock(); for (const a of live) a.startTime = begun; // 五层得是同一刻起步：各记各的，差上不到一毫秒，也会有一屏身子挪了、脚还没换
    for (const a of old) a.cancel();
    for (const L of lights) { if (L.on <= t) continue; const s = list.find((s) => X(s.n) + NOSE >= L[0] - 1); if (L.run) for (const a of L.run) a.cancel(); L.run = null; L.on = undefined; if (s) shine(L, max(t, s.t), t); }
  }
  function shine(L, on, t) { L.on = on; L.run = L[1].map((e) => e.animate({ opacity: [0, 1] }, { delay: on - t, duration: still ? 1 : 700, easing: 'ease-out', fill: 'both' })); }

  // —— 数 ——
  const put = (v) => { if (v <= at) return; at = v; root.setAttribute('aria-valuenow', round(v * 100)); };
  function tick() {
    const s = document.scripts[document.scripts.length - 1]; let n = 0; if (s !== here) for (const c of s.childNodes) n += c.length;
    const t = clock(); if (n > had) { had = n; moved = t; if (slow) { slow = cut = false; say.textContent = WORD; } } else if (!slow && t - moved > 8000) { slow = true; say.textContent = '网有点慢，陪它歇一小会儿…'; }
    // 下到一半断了，浏览器多半不吭声，就一直停在那儿：很久没动静，或者页面收了尾脚本却没跑，就请莉莉点一下重开
    if (slow && !cut && (t - moved > (had ? 25000 : 60000) || document.readyState !== 'loading')) { cut = true; say.textContent = '网好像断了，点点屏幕再试一下…'; }
    put(had ? 0.04 + 0.78 * min(1, had / TOTAL) : 0.16 * (1 - exp((t0 - t) / 6000))); // 有的浏览器要等到齐了才肯说到了多少，就先慢慢挪一点
    const to = floor(at * all), left = to - goal, idle = clock() - from - ends; // 走着的时候有新的就接着走；歇下了就歇够一会儿，攒够一整圈再走
    if (left > 0 && (idle < 0 || (left > 1 && idle > (left > 3 ? 200 : 500)))) walk(to, left > 4 ? 400 : left > 2 ? 460 : 580); else if (idle > 20000) walk(goal, 600);
  }
  const ready = (() => { const L = [...root.querySelectorAll('img')], F = [...root.querySelectorAll('.r-far [style*=url]')].map((e) => { const i = new Image(); i.src = /url\("?([^")]+)/.exec(e.style.backgroundImage)[1]; return i; }); return Promise.all([...L, ...F].map((i) => i.decode?.().catch(() => {}))); })();
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));

  // —— 开始 ——
  { // 门口往右的墙、窗里的光要盖在小鼠前头，另放一份
    const front = document.createElement('div'), lamp = $('#road .r-lamp'), top = document.createElement('i'); front.className = 'r-front'; front.append($('#road .r-house').cloneNode()); front.insertAdjacentHTML('beforeend', '<i class="r-lamp"><i class="r-halo"></i></i>'); top.className = 'r-lamp'; lamp.innerHTML = '<i class="r-halo"></i><i class="r-door"></i>'; top.innerHTML = '<i class="r-pane"></i><i class="r-pane"></i><i class="r-pane"></i>'; root.append(front, top);
    // 脚印：近的一行一后一前，远的一行也是，和长图里脚落的地方对得上
    const paw = (x, y, k) => `<g transform='translate(${x} ${y}) scale(${k})'><ellipse rx='1.7' ry='.95'/><circle cx='2.3' cy='-.85' r='.5'/><circle cx='2.8' cy='-.1' r='.5'/><circle cx='2.4' cy='.7' r='.5'/></g>`;
    prints.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 23.81 17' fill='#fff3dc'>${paw(8.6, 13.6, 1.5)}${paw(14.4, 12.1, 1.05)}${paw(19.4, 3.6, 1.35)}${paw(14, 4.9, 0.95)}</svg>`)}")`;
  }
  const settle = () => { lay(); prints.style.backgroundPositionX = X(-1) * u + 'px'; };
  settle(); root.classList.add('on'); const rise = root.animate({ opacity: [0, 1] }, { duration: 300, delay: 60, easing: 'ease-out', fill: 'backwards' }); /* 不写在样式里：#gate 后来要挪个地方，样式里的动画会从头再淡一遍 */ walk(0, 600);
  const timer = setInterval(tick, 120), turn = () => { if (gone) return; const k = list[list.length - 1].n / 6 / all, stop = goal / all; settle(); list = [{ t: 0, n: min(all, round((near ? stop : min(k, stop)) * all)) * 6, h: 0 }]; from = clock(); for (const L of lights) L.on = undefined; walk(list[0].n / 6, 600); }; addEventListener('resize', turn); addEventListener('pointerup', () => { if (cut && !near) location.reload(); });
  const off = () => { if (gone) return; gone = true; clearInterval(timer); removeEventListener('resize', turn); for (const a of live) a.cancel(); root.remove(); };
  window.__bar = (k, done) => {
    clearInterval(timer); if (slow) { slow = false; say.textContent = WORD; } if (gone) return; if (k === 0) return off();
    if (k === 1) { // 到齐了：剩下的路排好，到门口歇着等。一下子就到齐的（本机、有缓存），小跑着回，搭好窝之前差不多能到门口
      near = true; put(0.95);
      const left = all - now().q.n / 6; walk(all, max(205, min(500, 3300 / left)), 40); return Promise.race([ready.then(frame), wait(600)]);
    }
    put(1); removeEventListener('resize', turn); if (+getComputedStyle(root).opacity < 0.5) return off(), false; // 画还没露全就好了，别闪
    // 真窝头几帧显卡要忙一阵，屏幕是不动的：等画面顺了再走，不然进门这几步谁也看不见。等掉的（卡住不动的不算）从进门的工夫里扣，加起来不超过 0.8 秒；一下子就打开的再快一点，别叫人天天等
    let was = clock(), calm = 0, lost = 0, begun = false; const begin = () => { if (!begun) { begun = true; setTimeout(done, home(max(400, (clock() - t0 < 5000 ? 540 : 700) - lost))); } }, beat = () => { const t = clock(); calm = t - was < 40 ? calm + 1 : 0; lost += min(60, t - was); was = t; if (calm > 3 || lost > 290) begin(); else requestAnimationFrame(beat); };
    requestAnimationFrame(beat); setTimeout(begin, 1000); return true;
  };
  // 进门收场，回一个“还要多少毫秒”
  function home(ms) {
    const { t, q } = now(), last = all * 6, left = max(0, last - q.n), IN = 26, fade = (delay, ms) => { rise.cancel(); gate.classList.add('in'); root.animate({ opacity: [1, 0] }, { delay, duration: ms, easing: 'ease-in-out', fill: 'both' }); setTimeout(off, delay + ms + 60); };
    for (const L of lights) if (!(L.on <= t)) { if (L.run) for (const a of L.run) a.cancel(); shine(L, t, t); L.on = -1; }
    if (still || (left + IN) * 13 > ms) return fade(0, 320), 260; // 一下就打开了，它还在半路：不拖着人等
    // 剩下的路快走，转个身钻进门，尾巴也收进去；画等它身子进去一大半才开始淡
    const pace = min(26, ms / (left + IN)); list = [q]; let due = t; for (let n = q.n + 1; n <= last + IN + 9; n++) { list.push({ t: due, n, h: 0 }); due += pace; } play(t, due + 400);
    const inside = (left + IN) * pace; fade(inside - 230, 340); // 别顺手把整幅画放大：显卡要把所有的图重画一遍，正好卡在进门那几步
    return inside + 75;
  }
})();
