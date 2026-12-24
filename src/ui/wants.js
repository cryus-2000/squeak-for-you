// 头顶的小气泡：饿了冒瓜子、渴了冒水滴、想玩冒羽毛、想你了冒爱心。挑谁、多久冒一回在 sim/feel.js，这里只管画在哪儿、点了算谁的。
// 气泡自己不接手指：按下去照样是摸它、转画面，松手没挪动才算点了气泡（见 homeview.js 的 tap）。键盘和读屏把它当普通按钮用
import { ICONS } from '../icons.js';
import { PETS } from '../pets.js';
import { WANT, pickWant, playful, stands } from '../sim/feel.js';

const { abs, hypot } = Math;
const LOOK = { food: ['kernel', '饿了，点一下添粮'], water: ['drop', '渴了，点一下换水'], play: ['feather', '想玩，点一下拿逗逗棒'], heart: ['heart', '想你了，点一下抱来摸摸'] };
const SIZE = 46, TALL = 54; // 多宽、连尖角多高
// 这些地方不盖
const KEEP = '.pill, .switches, #note.shown, #guide:not([hidden]), #floors, .barline, #where .chip, #where .board, .cloth:not([hidden])';

export function createWants({ ui, sim, canvas, act }) {
  const slots = ui.all('.want').map((el) => ({ el, p: null, kind: '', off: false, x: 0, y: 0, till: 0, lost: 0 })), seen = {}; let now = 0, next = 0, hush = 8, taken = [];
  const say = (s) => PETS[s.p.index].name + LOOK[s.kind][1], used = () => slots.filter((s) => s.p);
  const state = (p) => ({ i: p.index, food: p.need.food, water: p.need.water, joy: p.need.joy, awake: !p.asleep, out: !p.inside && !p.busy && !p.held && !p.cast && p.rig.group.visible, idle: p.free, playful: playful(p.nature), bond: sim.bond(p.index).level });
  function close(s) {
    if (!s.p) return; seen[s.p.index] = seen[s.kind] = seen.any = now; const at = s.el === document.activeElement; s.p = null; s.el.hidden = true; if (at) canvas.focus({ preventScroll: true });
  }
  function put(s, home) { const v = s.p.rig.joint[4].clone(); v.y += 0.55 * s.p.k; [s.x, s.y] = home.screen(v); s.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; }
  // 出了画面、盖着按钮、两个叠在一起，或者脑袋被楼板、屋顶、家具挡着：先藏起来
  function covered(s, home) {
    const { x, y } = s, l = x - SIZE / 2, r = x + SIZE / 2, t = y - TALL; if (l < 4 || r > innerWidth - 4 || t < 4 || y > innerHeight - 4) return true;
    if (taken.some((q) => r > q.left - 4 && l < q.right + 4 && y > q.top - 4 && t < q.bottom + 4)) return true;
    if (used().some((o) => o !== s && !o.off && abs(o.x - x) < SIZE + 4 && abs(o.y - y) < TALL)) return true;
    const j = s.p.rig.joint[4], [a, b] = home.screen(j), R = home.aim(a, b), d = j.distanceTo(R.ray.origin); if (home.hid(R.ray, d, s.p.lv)) return true;
    return R.intersectObjects(home.within2().map((f) => f.group), true).some((h) => h.distance < d - 0.45 * s.p.k);
  }
  const hide = (s, on) => { s.off = on; s.el.classList.toggle('off', on); };
  function show(home, q) {
    const s = slots.find((o) => !o.p), p = home.pets.find((o) => o.index === q.i); if (!s || !p) return; Object.assign(s, { p, kind: q.kind, till: now + WANT.stay, lost: 0 }); put(s, home);
    if (covered(s, home)) { s.p = null; return; } // 这会儿看不见的就不冒，过一阵再说
    seen[q.i] = seen[q.kind] = seen.any = now; hide(s, false); s.el.dataset.want = q.kind; s.el.innerHTML = ICONS[LOOK[q.kind][0]]; s.el.setAttribute('aria-label', say(s)); s.el.hidden = false;
  }
  function fire(s) { const { kind, p } = s; close(s); act(kind, p); }
  slots.forEach((s) => (s.el.onclick = () => s.p && fire(s)));
  const at = (x, y) => used().find((s) => !s.off && hypot(x - s.x, y - (s.y - TALL + SIZE / 2)) < SIZE / 2 + 3);
  return {
    // may：这会儿能不能冒；busy：手上正摸着，冒着的留着，新的先不添
    frame(home, dt, may, busy) {
      now += dt; if (!may) { hush = now + 6; for (const s of slots) close(s); return; }
      for (const s of slots) if (s.p) put(s, home);
      if (now < next) return; next = now + 0.4;
      const L = used(); if (!L.length && (busy || now < hush)) return;
      taken = ui.all(KEEP).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height); const care = sim.care(home.key);
      for (const s of L) {
        hide(s, covered(s, home)); s.lost = s.off ? s.lost + 0.4 : 0; if (s.el === document.activeElement) s.till = Math.max(s.till, now + 4); // 键盘正停在上面，等一等
        if (now > s.till || s.lost > 3 || !home.pets.includes(s.p) || !stands(s.kind, state(s.p), care)) close(s);
      }
      if (busy || now < hush) return;
      const q = pickWant(home.pets.map(state), { care, now, shown: used().map((s) => ({ i: s.p.index, kind: s.kind })), seen }); if (q) show(home, q);
    },
    clear() { for (const s of slots) close(s); },
    tap(x, y) { const s = at(x, y); if (!s) return false; fire(s); return true; },
    tip(x, y) { const s = at(x, y); return s ? say(s) : ''; },
    list: () => used().map((s) => ({ i: s.p.index, kind: s.kind, x: s.x, y: s.y, off: s.off })), seen,
  };
}
