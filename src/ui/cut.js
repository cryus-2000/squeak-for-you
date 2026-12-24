// 两个画面之间怎么接：把上一刻的画面定格盖在上面，底下已经换好了，定格放大、虚掉、散开。
// 盖着的这层不挡手，底下一露出来就能摸。
const { min, max, round, sqrt, hypot } = Math;
const OUT = 'cubic-bezier(.22,.7,.25,1)', SLIDE = 'cubic-bezier(.6,.02,.2,1)';

export function createCut({ canvas, lite }) {
  const box = document.createElement('div'); box.id = 'cut'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<canvas class="soft"></canvas><canvas class="still"></canvas>'; canvas.after(box);
  const [soft, still] = box.children, a = still.getContext('2d', { alpha: false }), b = soft.getContext('2d', { alpha: false });
  let runs = [], due = null, dueTimer = 0, warmed = false;

  // 画布画完、还没交出去的那一刻才抄得到。所以都排到这一帧画完以后
  function after(fn) { flush(false); due = fn; dueTimer = setTimeout(() => flush(false), 900); } // 切到后台没有下一帧了，也得接着走完
  function flush(drawn) { if (!due) return; const f = due; due = null; clearTimeout(dueTimer); f(drawn); }
  function grab() {
    clear(); const W = canvas.width, H = canvas.height, k = min(1, sqrt((lite ? 0.9e6 : 1.8e6) / (W * H))), w = max(1, round(W * k)), h = max(1, round(H * k));
    if (still.width !== w || still.height !== h) { still.width = w; still.height = h; soft.width = max(1, round(w / 9)); soft.height = max(1, round(h / 9)); }
    try { a.drawImage(canvas, 0, 0, w, h); b.imageSmoothingQuality = 'high'; b.drawImage(still, 0, 0, soft.width, soft.height); } catch { return false; }
    box.className = ''; box.hidden = false; return true;
  }
  function clear() { for (const r of runs) { r.onfinish = null; r.cancel(); } runs = []; box.hidden = true; }
  const go = (el, frames, duration, easing = 'linear', delay = 0) => { const r = el.animate(frames, { duration, easing, delay, fill: 'both' }); runs.push(r); return r; };
  const ends = (r) => { r.onfinish = clear; };

  // 从一只鼠的脑袋接到另一个画面里它的脑袋。from、to：{ x, y, w, h }
  function dive(from, to, ms, back) {
    if (box.hidden) return;
    const s = from && to ? min(1.7, max(back ? 0.8 : 1, hypot(to.w, to.h) / hypot(from.w, from.h))) : back ? 0.94 : 1.08, cx = from ? from.x + from.w / 2 : innerWidth / 2, cy = from ? from.y + from.h / 2 : innerHeight / 2, tx = to ? to.x + to.w / 2 : cx, ty = to ? to.y + to.h / 2 : cy;
    if (back) box.className = 'edgeless'; // 缩小的时候不能露出四条边
    go(box, [{ transform: 'none' }, { transform: `translate(${(tx - s * cx).toFixed(1)}px,${(ty - s * cy).toFixed(1)}px) scale(${s.toFixed(3)})` }], ms, OUT);
    go(still, [{ opacity: 1 }, { opacity: 0 }], ms * 0.42, 'ease-out');
    ends(go(soft, [{ opacity: 1 }, { opacity: 0.86, offset: 0.25 }, { opacity: 0 }], ms * 0.86, 'ease-out'));
  }
  // 几个家摆在同一张长桌上：旧的往一边走，新的从另一边跟着进来。dir 1 是往右边那家去
  function slide(dir, ms) {
    if (box.hidden) return; box.className = dir > 0 ? 'right' : 'left'; soft.style.opacity = 0;
    go(canvas, [{ transform: `translateX(${dir * 84}%)` }, { transform: 'none' }], ms, SLIDE);
    go(box, [{ transform: 'none' }, { transform: `translateX(${-dir * 84}%)` }], ms, SLIDE); // 两张叠着一截，一起走，接缝才看不出来
    const r = go(still, [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], ms); r.onfinish = () => { clear(); soft.style.opacity = ''; };
  }
  function fade(ms) { if (!box.hidden) { soft.style.opacity = 0; go(still, [{ opacity: 1 }, { opacity: 0 }], ms, 'ease-in-out').onfinish = () => { clear(); soft.style.opacity = ''; }; } }

  return {
    grab, after, flush, dive, slide, fade, clear() { flush(false); clear(); soft.style.opacity = ''; }, // 还排着的不能丢：窗口一变大小、显卡歇一下，也照样换过去，只是不接画面。丢了界面就一直当自己还在路上
    get on() { return !box.hidden; }, get busy() { return !!due; },
    // 先抄一回，头一次抄要现开缓冲，会顿
    warm() { if (warmed || !box.hidden || due) return; warmed = true; after((ok) => { if (ok && grab()) { box.hidden = true; } }); },
  };
}
