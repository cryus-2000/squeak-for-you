// 托起来的手势：按住一只不动，小圈画满就托起来；或者一口气往上提。托着的时候，能去的家具上挂着字，手挨着边就挪画面，停在楼层按钮上就换层。
import { PETS } from '../pets.js';

const { abs, hypot, max, min, exp } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
// 摸在前面：手刚按下去、还没想好往哪划的那一停不算；这几秒里正摸着的那只，停得再久一点才算是要托
const HOLD = 0.55, AGAIN = 1, FRESH = 6000, RIM = 52, HOP = 0.45, HINT = '按住不动，能托起来';

export function createLift({ ui, canvas, sim, sound, toFloor }) {
  const { $, all } = ui, svg = 'http://www.w3.org/2000/svg';
  const signs = document.createElement('div'); signs.id = 'signs'; signs.setAttribute('aria-hidden', 'true'); signs.hidden = true;
  const grip = document.createElementNS(svg, 'svg'); grip.id = 'grip'; grip.setAttribute('viewBox', '0 0 100 100'); grip.setAttribute('aria-hidden', 'true'); grip.innerHTML = '<circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100"/>';
  const tag = $('#tag'); tag.before(signs, grip); const fill = grip.lastChild, chips = new Map(); let said = 0, tab = null, tabAt = 0; const petted = { p: null, at: 0 };
  const times = () => PETS.reduce((n, _, i) => n + (sim.state.pets[i]?.counts.carry || 0), 0);

  function show(q) { const on = q > 0; grip.classList.toggle('on', on); if (on) fill.style.strokeDashoffset = 100 - 100 * q; }
  // 一口气往上提：从身上往正上方拉出去，中间没有回头，停一停就算
  function pulled(g, x, y, now) {
    const q = (g.pull ||= { top: g.y0, bad: false, out: 0 }); if (q.bad) return false;
    if (y > q.top + 7 || abs(x - g.x0) > 14 + 0.35 * max(0, g.y0 - y) || now - g.at > 750) { if (!q.out) q.bad = true; else if (y > q.top + 7) q.bad = true; }
    q.top = min(q.top, y); if (!q.bad && !q.out && g.y0 - y > g.tall) q.out = now; return false;
  }
  function start(home, g, touch) {
    const why = home.noLift(g.pet); if (why) { if (!g.refused) { g.refused = true; ui.note(`${why}。`, 1800, 1); } return false; }
    if (!home.lift(g.pet, g.x, g.y, touch)) return false; g.kind = 'lift'; g.moved = true; sim.did('carry'); ui.guide(); tab = null; canvas.style.cursor = 'grabbing'; navigator.vibrate?.(12);
    if (!times() && said < 2) { said++; ui.note('拖到亮着的家具那儿松手，它自己会去用。', 5000, 1); } return true;
  }
  function draw(home) {
    const L = home.handSigns(), seen = new Set(), put = [], H = home.hand; signs.hidden = !L.length;
    let top = 0; if (L.length) { const [x, y] = home.screen(H.ring), low = home.screen(H.p.c)[1], w = (low - y) * 1.15; top = y - 14; put.push({ x, y: low, w, h: low - top }); } // 字不压在它身上
    if (L.length) for (const q of all('#note, header .pills, header h1, .at-home button')) { const r = q.getBoundingClientRect(); if (r.height && r.top < innerHeight * 0.4 && !q.hidden) put.push({ x: (r.left + r.right) / 2, y: r.bottom, w: r.width, h: r.height }); } // 也不压在顶上的提示和按钮上
    for (const s of L.sort((a, b) => b.hot - a.hot || a.y - b.y)) {
      seen.add(s.key); let el = chips.get(s.key); if (!el) { el = document.createElement('span'); signs.append(el); chips.set(s.key, el); }
      const text = s.hot && s.full ? `${s.word}，得排队` : s.word; if (el.textContent !== text) { el.textContent = text; el.w = 0; } if (el.className !== (s.hot ? 'hot' : '')) { el.className = s.hot ? 'hot' : ''; el.w = 0; }
      const w = (el.w ||= el.offsetWidth), h = s.hot ? 40 : 30, x = clamp(s.x, w / 2 + 6, innerWidth - w / 2 - 6), body = put[0], y0 = s.hot && abs(s.x - body.x) < (body.w + w) / 2 && s.y > top && s.y - h < body.y ? (top - h > 8 ? top : body.y + h + 10) : s.y, hits = (Y, q) => abs(q.x - x) < (q.w + w) / 2 + 4 && Y > q.y - q.h - 3 && Y - h < q.y + 3, over = s.hot && put.slice(1).find((q) => hits(y0, q)), y = over ? [over.y + h + 7, body.y + h + 10].find((Y) => !put.some((q) => hits(Y, q))) ?? y0 : y0 /* 亮着的那块也别盖住上头的按钮和提示 */, off = s.x < -20 || s.x > innerWidth + 20 || y < 24 || y > innerHeight - 20;
      const hide = off || !s.hot && put.some((q) => hits(y, q)); el.style.visibility = hide ? 'hidden' : ''; if (!hide) put.push({ x, y, w, h }); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    }
    for (const [k, el] of chips) if (!seen.has(k)) { el.remove(); chips.delete(k); }
  }
  // 手挨着画面边上：画面往那边挪
  function rim(home, g, dt) {
    const v = home.view, P = home.pad || { t: 0, b: 0 }, far = hypot(g.x - g.x0, g.y - g.y0) > 30; let x = 0, y = 0;
    if (far && tab === null && (v.zoom > 1.08 || (home.lvs > 1 && v.mode !== 'house'))) { const t = min(P.t, 90) + 24, b = innerHeight - min(P.b, 130) - 24; x = g.x < RIM ? (RIM - g.x) / RIM : g.x > innerWidth - RIM ? (innerWidth - RIM - g.x) / RIM : 0; y = g.y < t ? (t - g.y) / 60 : g.y > b ? (b - g.y) / 60 : 0; }
    const e = 1 - exp(-dt * 6), s = min(innerWidth, innerHeight) * 0.75; g.rx = (g.rx || 0) + (clamp(x, -1, 1) - (g.rx || 0)) * e; g.ry = (g.ry || 0) + (clamp(y, -1, 1) - (g.ry || 0)) * e;
    if (abs(g.rx) + abs(g.ry) > 0.02) { const cx = innerWidth / 2, cy = innerHeight / 2; home.pan(cx, cy, cx + g.rx * s * dt, cy + g.ry * s * dt); }
  }
  function hop(home, g, clock) {
    const b = !$('#floors').hidden && all('#floors [data-lv]').find((q) => { if (q.hidden || q.dataset.lv === 'all') return false; const r = q.getBoundingClientRect(); return g.x > r.left && g.x < r.right && g.y > r.top && g.y < r.bottom; }), l = b ? +b.dataset.lv : null, on = l !== null && l < home.lvs && !(home.view.mode === 'floor' && home.view.lv === l) ? l : null;
    if (on !== tab) { all('#floors .over').forEach((q) => q.classList.remove('over')); tab = on; tabAt = clock; if (on !== null) b.classList.add('over'); }
    if (tab !== null && clock - tabAt > HOP) { all('#floors .over').forEach((q) => q.classList.remove('over')); toFloor(tab); tab = null; }
  }
  return {
    // 手指刚按在一只身上
    press(home, g, e) { g.hold = petted.p === g.pet && performance.now() - petted.at < FRESH ? AGAIN : HOLD; g.touch = e.pointerType === 'touch'; const [, y] = home.screen(g.pet.shown[3].clone().setY(g.pet.shown[3].y + 0.6 * g.pet.k)); g.tall = clamp(g.y0 - y, 0, 160) + 46; },
    // 手指还在慢慢挪，就不算按住不动，重新数
    settle(g, q) { if (hypot(q.x - (g.sx ?? g.x0), q.y - (g.sy ?? g.y0)) > (g.touch ? 5 : 3)) { g.sx = q.x; g.sy = q.y; g.since = performance.now(); } },
    // 划着的时候：是不是在往上提
    pull: (g, x, y) => pulled(g, x, y, performance.now()),
    // 返回 true：手里托着一只
    frame(home, g, dt, clock) {
      if (g?.kind === 'lift') { show(0); if (!home.hand) { draw(home); return true; } hop(home, g, clock); rim(home, g, dt); draw(home); return true; }
      if (chips.size) draw(home);
      if (g?.kind !== 'stroke' || g.pan) { show(0); return false; }
      const now = performance.now(), t = (now - (g.since || g.at)) / 1000;
      if (g.moved) { show(0); if (g.stroked) { petted.p = g.pet; petted.at = now; } if (g.pull?.out && !g.pull.bad && now - g.pull.out > 320) { g.pull.bad = true; return start(home, g, g.touch); } return false; }
      if (g.refused) return show(0), false; grip.style.transform = `translate(${g.x0}px,${g.y0}px) scale(${g.touch ? 1.55 : 1})`; show(clamp((t / g.hold - 0.4) / 0.6, 0, 1)); if (t >= g.hold) return start(home, g, g.touch); return false;
    },
    drop(home, g, cancel) {
      show(0); all('#floors .over').forEach((q) => q.classList.remove('over')); tab = null; const p = home.hand?.p, t = home.dropHand(cancel); draw(home); if (t && p) sound.play('place', null, 0.25); return t;
    },
    hint: () => (times() || sim.guide() ? '' : `，${HINT}`),
    // 摸过一回、还不知道能托：说一声，只说一次。引导还在的跟别的提示排在一处（sim.cue），一回只有一句
    teach() { if (said || times() || sim.guide()) return; if (sim.cue('carry')) return said++, void ui.guide(); if (sim.state.guide >= 99 && !sim.state.tips.carry) { said++; setTimeout(() => ui.note(`${HINT}，再拖到家具那儿。`, 5000), 900); } },
  };
}
