// 过场的总管：谁先放、什么时候放、怎么跳过；名字、收窄的画边、最后那张能存下来的画面。镜头和鼠在 src/home/film.js
import title from '../title.cjs';
import { HOMES, PETS } from '../pets.js';
import { FINALE, FINIS, LEVELS, REPLAY } from '../sim/copy.js';
import { write } from './brush.js';

const { max, min, round, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const FILE = '莉莉的小老鼠.png';

export function createScenes({ ui, sim, sound, cut, canvas, home }) {
  const { root, $ } = ui, save = sim.state, stage = document.createElement('div'); stage.id = 'film'; stage.setAttribute('aria-hidden', 'true');
  stage.innerHTML = '<i class="mat"></i><small>点一下跳过</small>'; root.append(stage);
  let now = null, names = [], swallow = 0, look = 0, held = null, ended = -1e9;

  const brief = () => ui.calm || save.film.mode === 'brief';
  const able = () => !!home.home?.film;
  const reel = () => home.home; // 这会儿在放片子的那个家

  // —— 名字 ——
  function name(cue) {
    const p = PETS[cue.i], w = write(p.name, { secs: cue.quick ? 0.36 : 0.62 }), el = document.createElement('div'); el.className = 'name'; el.innerHTML = w.html; stage.append(el);
    const n = { el, cue, w: el.offsetWidth, h: el.offsetHeight, born: performance.now(), look: 0, till: performance.now() + max(1.5, cue.secs || 2.1) * 1000 }; if (!names.length) sense(0); names.push(n);
    place(n); // 前一个没碍着就让它写完、看清；叠上了再请它走，见 tidy
  }
  const LEAST = 1050; // 从动笔算起，至少留这么久
  function tidy() { for (const [k, n] of names.entries()) if (!n.gone) for (const o of names.slice(k + 1)) if (!o.gone && over(n, o, 4) && performance.now() - n.born > LEAST) leave(n, 160); }
  // 写在哪儿：绕着它的脸（连耳朵）转，跟脸总隔着一点，换边的时候从头顶上绕过去，不从脸上划过。
  // 角度：0 正右，-1.57 头顶，-3.14 正左。先右上、左上，再两侧、头顶，实在没地方才到底下。横过来的手机上头太矮，先两侧：它往上一跳也不会顶到字
  const HIGH = [-0.5, -2.64, -0.1, -3.04, -1.57, 0.7, -3.84], LOW = [-0.12, -3.02, -0.45, -2.69, 0.6, -3.74, -1.57], over = (a, b, m = 0) => max(0, min(a.x + a.w, b.x + b.w) - max(a.x, b.x) + m) * max(0, min(a.y + a.h, b.y + b.h) - max(a.y, b.y) + m);
  const faceOf = (n) => { const f = n.cue.face?.(); if (f && Number.isFinite(f.x + f.y + f.w + f.h)) return f; const [x, y] = n.cue.at?.() || n.cue.screen || [innerWidth / 2, innerHeight / 2]; return Number.isFinite(x + y) ? { x: x - 30, y: y - 10, w: 60, h: 60 } : null; };
  // 转到 th 那个角度时，这行字占的方框。f：脸的中心和半宽半高
  function spot(n, th, f) {
    const small = min(innerWidth, innerHeight) < 600, c = Math.cos(th), s = Math.sin(th), A = f.hw + n.w / 2 + (small ? 3 : 9), B = f.hh + n.h * 0.45 + (small ? 1 : 4), t = min(A / max(1e-3, Math.abs(c)), B / max(1e-3, Math.abs(s))), x = f.cx + c * t - n.w / 2, y = f.cy + s * t - n.h / 2;
    const Y = clamp(y, 24, innerHeight - n.h - 24), low = clamp((min(Y + n.h, f.cy + f.hh) - max(Y, f.cy - f.hh)) / (0.5 * n.h), 0, 1); let X = x; // 头顶上没地方了（它往上一跳），字就往旁边让，不压在脸上
    if (Y !== y && low) { const side = f.cx + clamp(4 * c, -1, 1) * A - n.w / 2; X += (side - X) * low; } X = clamp(X, 18, innerWidth - n.w - 18); return { x: X, y: Y, w: n.w, h: n.h, off: hypot(X - x, Y - y) };
  }
  // 画面里的脸都在哪儿，正往哪儿去（每秒多少像素）。每帧量一回
  let faces = new Map();
  function sense(dt) {
    const h = reel()?.stage || reel(), now = new Map(); if (h?.faceRect) for (const p of h.pets) {
      const r = p.rig.group.visible && h.faceRect(p); if (!r) continue; const g = faces.get(p); r.i = p.index; r.vx = r.vy = 0; if (g && dt) { const e = 1 - Math.exp(-6 * dt); r.vx = g.vx + ((r.x - g.x) / dt - g.vx) * e; r.vy = g.vy + ((r.y - g.y) / dt - g.vy) * e; } now.set(p, r);
    }
    faces = now;
  }
  const others = (n) => [...faces.values()].filter((o) => o.i !== n.cue.i);
  function pick(n, f, own) {
    const near = others(n), soon = n.cue.near?.(), things = n.cue.avoid?.() || []; if (soon) near.push({ ...soon, vx: 0, vy: 0 }); // 马上要冒头的那只也算
    const cost = (th, k) => {
      const r = spot(n, th, f), cx = r.x + r.w / 2, cy = r.y + r.h / 2, me = hypot(cx - f.cx, cy - f.cy); let q = 8 * k + r.off * 0.8 + (over(r, own, -2) / n.h) * 9 + (n.a === undefined ? 0 : (th === n.a ? 0 : 22) + 12 * Math.abs(th - n.th));
      for (const o of near) { const later = (s) => ({ x: o.x + (o.vx - f.vx) * s, y: o.y + (o.vy - f.vy) * s, w: o.w, h: o.h }), v = max(over(r, o, 6), 0.8 * over(r, later(0.25), 6), 0.6 * over(r, later(0.55), 6)); /* 往后半秒会撞上的也算 */ if (v) q += 40 + (5 * v) / n.h; if (hypot(cx - o.x - o.w / 2, cy - o.y - o.h / 2) < me * 1.05) q += 26; } // 离别的脸更近，会看成是它的名字
      for (const o of names) if (o !== n && !o.gone && o.x !== undefined) { const v = over(r, o, 6); if (v) q += 30 + (5 * v) / n.h; }
      for (const o of things) q += (0.15 * over(r, o)) / n.h; // 箱子上的收件单、粮碗：能让就让
      return q;
    };
    return (innerHeight < 500 ? LOW : HIGH).map((th, k) => [cost(th, k), th]).sort((p, q) => p[0] - q[0])[0][1];
  }
  function place(n, dt = 0) {
    const t = performance.now(), own = faceOf(n); if (!own) return; const cx = own.x + own.w / 2, cy = own.y + own.h / 2, f = (n.f ||= { cx, cy, hw: own.w / 2, hh: own.h / 2, vx: 0, vy: 0, lx: cx, ly: cy });
    // 跟着脸走：走路一颠一颠的抖动滤掉，跑起来、跳起来又不落在后头
    if (dt) { const q = 1 - Math.exp(-9 * dt), e = 1 - Math.exp(-7 * dt); f.vx += ((cx - f.lx) / dt - f.vx) * e; f.vy += ((cy - f.ly) / dt - f.vy) * e; f.cx += (cx - f.cx) * q + f.vx * dt * (1 - q); f.cy += (cy - f.cy) * q + f.vy * dt * (1 - q); f.hw += (own.w / 2 - f.hw) * q; f.hh += (own.h / 2 - f.hh) * q; } f.lx = cx; f.ly = cy;
    if (t > n.look) { n.look = t + 200; const a = pick(n, f, own); if (n.a === undefined) { n.th = a; n.w1 = 0; } if (a !== n.a) { n.a = a; n.look = t + 420; } }
    n.w1 += ((n.a - n.th) * 42 - n.w1 * 13) * dt; n.th += n.w1 * dt; Object.assign(n, (({ x, y }) => ({ x, y }))(spot(n, n.th, f)));
    // 躲不开的那一会儿，字淡下去，脸露出来
    const soon = (o, s = 0.12) => ({ ...o, x: o.x + o.vx * s, y: o.y + o.vy * s }), hit = [own, soon({ ...own, vx: f.vx, vy: f.vy }), ...others(n).flatMap((o) => [o, soon(o)])].some((o) => over(n, o, -n.h * 0.12) > 0.05 * o.w * o.h); if (hit !== !!n.dim) { n.dim = hit; const s = n.el.firstElementChild.style; s.transitionDuration = hit ? '.08s' : '.22s'; s.opacity = hit ? 0.12 : 1; }
    n.el.style.transform = `translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px)`;
  }
  function leave(n, ms = 320) { n.gone = true; n.el.style.transitionDuration = ms + 'ms'; n.el.classList.add('gone'); setTimeout(() => { n.el.remove(); names = names.filter((q) => q !== n); }, ms); }

  function cue(c) {
    if (!now || !c) return;
    if (c.type === 'name') { if (!now.skipped) name(c); } else if (c.type === 'sound') { if (!now.skipped) sound.play(c.kind, c.i ?? null, c.gain ?? 0.5); }
  }

  // —— 放一段 ——
  // soft：不收窄画面、不藏按钮（回来的那两秒）。返回 { skipped }；这个家放不了就回 null
  async function roll(key, { soft = false, cut: short = false, ...opts } = {}) {
    const h = reel(); if (!h?.film) return null;
    const me = now || begin(key, soft || short); let r = null;
    try {
      const f = (me.f = h.film(key, { ...opts, onCue: cue })); if (!f) return null;
      if (me.skipped || short) f.skip();
      r = await Promise.race([f.done, me.cutoff]) || {};
      if (opts.hold) held = f;
    } catch (e) { console.error(e); }
    me.f = null; if (!me.keep) finish(me);
    return { ...r, skipped: !!(me.skipped || r?.skipped) };
  }
  function begin(key, soft) {
    const me = (now = { key, soft, at: performance.now(), skipped: false, f: null, keep: false, till: 0 }); me.cutoff = new Promise((done) => { me.kill = done; });
    if (!soft) { home.cancel(); ui.shelve(); root.classList.add('filming'); stage.classList.remove('tip'); clearTimeout(look); look = setTimeout(() => now === me && stage.classList.add('tip'), 1400); if (document.activeElement?.closest?.('#loft')) canvas.focus({ preventScroll: true }); }
    return me;
  }
  function finish(me) {
    if (now !== me) return; now = null; ended = performance.now(); clearTimeout(look); for (const n of names) if (!n.gone) leave(n, 200);
    root.classList.remove('filming'); stage.classList.remove('tip'); ui.caught(); ui.refresh();
  }
  // 点一下、按一下键：立刻到结尾
  function skip() {
    if (!now || now.skipped) return false; const me = now; me.skipped = true; for (const n of names) leave(n, 120);
    try { me.f?.skip(); } catch (e) { console.error(e); me.kill?.({ skipped: true }); }
    setTimeout(() => me.kill?.({ skipped: true }), 400); // 万一它没收住，界面不能跟着卡住
    if (me.key !== 'finale') finish(me); return true;
  }
  let down = ''; // 跳过的那个键还按着：它连着发的都不算
  const eat = (e) => { e.preventDefault(); e.stopPropagation(); };
  for (const k of ['pointerdown', 'keydown']) document.addEventListener(k, (e) => {
    if (k === 'keydown') { if (!e.repeat) down = ''; else if (down === e.key || (now && !now.skipped)) { down = e.key; return eat(e); } }
    if (!now) { if (k === 'pointerdown' && cut.on && !ui.moving) cut.clear(); return; }
    if (k === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
    const { soft } = now, early = !soft && !now.skipped && performance.now() - now.at < 500; // 双击进来的第二下，不是要跳过
    if (!early && (!skip() || soft)) return; // 回来那两秒不拦手：点哪儿照样算
    eat(e); swallow = performance.now() + 700; if (k === 'keydown') down = e.key;
  }, true);
  // 跳过的那一下只管跳过，不再点中底下的东西
  for (const k of ['pointerup', 'click', 'keyup']) document.addEventListener(k, (e) => { const held = k === 'keyup' && down && e.key === down; if (held) down = ''; if (held || performance.now() < swallow) { eat(e); if (k !== 'pointerup') swallow = 0; } }, true);

  // —— 开场、回来 ——
  const seen = (key) => { if (!save.film.seen[key]) { save.film.seen[key] = true; ui.persist(); } };
  const opening = () => !save.film.seen.open && able() && !brief();
  async function open() { seen('open'); return roll('open'); } // 先记下看过了：中途刷新也不会再来一遍
  async function back() { return brief() ? null : roll('back', { soft: true }); }

  // —— 十二只都摸过 ——
  // 傍晚从大鼠家走过，再到三只仓鼠那儿各看一眼，最后回来看整栋亮着灯
  let running = false;
  async function finale(replay) { if (running) return; running = true; try { await parade(replay); } catch (e) { console.error(e); told(); if (now?.key === 'finale') finish(now); } running = false; } // 半路出了岔子也得把界面还回来
  const told = () => { sim.finaleSeen(); seen('finale'); };
  async function parade(replay) {
    const was = home.home.key;
    if (brief() || !able()) { told(); if (was !== 'rats') await ui.hop('rats', 200); home.home.whole(); return card(was, replay); }
    if (was !== 'rats') await ui.hop('rats');
    const me = begin('finale', false); me.keep = true;
    await roll('finale', { part: 'walk', replay }); told(); // 看过前一半才算：刚开头就断了的，下回接着放
    for (const h of HOMES.filter((q) => q.solo && sim.homes().includes(q.key))) { if (me.skipped) break; await ui.hop(h.key, 620, 1, () => home.home.pose1()); if (me.skipped) break; await roll('finaleHamster', { replay }); }
    if (home.home.key !== 'rats') await ui.hop('rats', me.skipped ? 200 : 700, 1);
    const cut2 = me.skipped; me.skipped = false; me.cutoff = new Promise((done) => { me.kill = done; });
    const hour = roll('finale', { part: 'end', hold: true, replay }); if (cut2) { me.skipped = true; me.f?.skip(); }
    await hour; card(was, replay, me);
  }
  // 最后停在那儿：一句话，能存成一张照片
  function card(was, replay, me = begin('finale', false)) {
    me.card = true; me.skipped = true; clearTimeout(look); root.classList.add('finis'); stage.classList.remove('tip');
    const el = document.createElement('section'); el.id = 'finis'; el.tabIndex = -1; el.setAttribute('aria-label', FINALE);
    el.innerHTML = `<div class="said">${FINALE.split('，').map((t, k, L) => write(t + (k < L.length - 1 ? '，' : ''), { secs: ui.calm ? 0.01 : 1.1, wait: ui.calm ? 0 : 0.25 + k * 1.15 }).html).join('')}</div><div class="acts"><button class="main" data-do="keep">${FINIS.keep}</button><button class="cream" data-do="home">${FINIS.back}</button></div>`;
    root.append(el); sound.play('bell', null, 0.4);
    const close = () => { if (!el.isConnected) return; el.remove(); root.classList.remove('finis'); held?.release?.(); held = null; finish(me); if (was !== home.home.key) ui.hop(was); else home.home.lookAround?.(); canvas.focus({ preventScroll: true }); };
    me.close = close; el.querySelector('[data-do="home"]').onclick = close; el.querySelector('[data-do="keep"]').onclick = keep; el.focus({ preventScroll: true }); home.home.regard();
  }
  // 显卡歇过一下，停着的镜头也没了：再摆回去
  function rehold() { if (!now?.card || !able()) return; held = home.home.film('finale', { part: 'end', hold: true }); held.skip(); home.home.regard(); }
  // 照片上只有画面和游戏名
  async function keep() {
    const b = $('#finis [data-do="keep"]'); if (b.disabled) return; b.disabled = true;
    try {
      const photo = home.home.portrait(), c = document.createElement('canvas'), g = c.getContext('2d'), W = (c.width = photo.width), H = (c.height = photo.height), tall = H > W, h = tall ? W * 0.115 : H * 0.085, pad = min(W, H) * 0.045; g.drawImage(photo, 0, 0);
      const shade = g.createLinearGradient(0, H - h * 3.2, 0, H); shade.addColorStop(0, 'rgba(45,22,10,0)'); shade.addColorStop(1, 'rgba(45,22,10,.5)'); g.fillStyle = shade; g.fillRect(0, H - h * 3.2, W, h * 3.2);
      let x = pad;
      for (const m of title.match(/<svg[\s\S]*?<\/svg>/g)) {
        const [, w, t] = m.match(/viewBox="0 0 (\d+) (\d+)"/), img = new Image(), k = h / t;
        img.src = 'data:image/svg+xml,' + encodeURIComponent(m.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${round(w * k)}" height="${round(h)}" color="#fff1d6"`)); await img.decode(); g.drawImage(img, x, H - pad - h, w * k, h); x += w * k + h * 0.08;
      }
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/png')), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = FILE; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      $('#finis .print')?.remove(); const print = new Image(); print.className = 'print'; print.alt = FINIS.kept; print.src = a.href; $('#finis')?.prepend(print); setTimeout(() => print.classList.add('gone'), 3600); setTimeout(() => print.remove(), 4100); // 洗出来给她看一眼
      b.textContent = FINIS.kept; setTimeout(() => { b.textContent = FINIS.keep; b.disabled = false; }, 4200);
    } catch (e) { console.error(e); b.disabled = false; ui.note(FINIS.fail, 0, 1); }
  }

  // —— 什么时候放 ——
  let wait = 0;
  // 手停下、窝在眼前、没有别的话要说，才轮到它
  const idle = () => !now && !ui.gated && !ui.moving && ui.view === 'home' && !document.hidden && !home.busy && !home.home.filming && !ui.talking && !cut.on && performance.now() - ui.touchedAt > 1800 && performance.now() - ended > 2500 && !root.querySelector('dialog[open]');
  function tick(dt) {
    if (names.length) sense(dt); else if (faces.size) faces.clear();
    for (const n of names) if (!n.gone) { if (performance.now() > n.till) leave(n); else place(n, dt); }
    if (names.length > 1) tidy();
    if ((wait += dt) < 0.5) return; wait = 0;
    if (sim.finale() && idle()) finale();
  }
  // 设置里再看一遍
  const list = () => Object.keys(REPLAY).filter((k) => able() && !ui.gated && ui.view === 'home' && (k === 'open' || save.film.seen[k]) && (k !== 'finale' || sim.homes().length === HOMES.length));
  async function again(key) {
    if (now || ui.moving || home.busy) return; const was = home.home.key; home.closeCard(); home.setTool('');
    if (key === 'finale') return finale(true);
    if (was !== 'rats') await ui.hop('rats', 520, 'fade'); await home.home.prepareFilm(key); if (now || ui.moving || ui.view !== 'home' || home.home.key !== 'rats') return; /* 备料的工夫她走开了 */ await roll(key, { replay: true }); if (was !== 'rats' && ui.view === 'home') await ui.hop(was, 520, 'fade'); // 片尾是暗下去的，从暗里直接亮在原来那个家
  }

  return {
    roll, open, back, rehold, opening, brief, skip, tick, again, list, REPLAY, seen,
    get on() { return !!now && !now.soft; }, get playing() { return now?.key || ''; }, get card() { return !!now?.card; }, closeCard() { now?.close?.(); },
    full: () => able() && !brief(),
    prepare: (key, o) => able() && !brief() && home.home.prepareFilm(key, o),
    line: (i) => LEVELS[5].replace('{a}', PETS[i].name),
  };
}
