// 带它开小木车：按住桌面，车就往那边开；方向键和 W A S D 按画面上的方向走。松开了它自己开。
// 镜头先跟着来开车的那只，等它上了车再跟着车
import { PETS } from '../pets.js';
import { ARROW, typing } from './keys.js';

const { sin, cos, hypot, min, exp } = Math, WAY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, name = (p) => PETS[p.index].name;

export function createDrive({ ui, done }) {
  // was 说的是哪一只，rode 它上过桌了，next 上一只还没回窝、排着的下一趟，said 底下那行字现在写的什么
  const down = new Set(); let car = null, spot = null, was = null, rode = false, next = null, said = '';
  addEventListener('keyup', (e) => down.delete(ARROW[e.code] || e.code), true); addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
  const loose = () => { down.clear(); spot = null; if (car) car.hand = null; }, tell = (t) => ui.note(t, 2400, 1), tall = () => innerWidth / innerHeight < 0.85;
  const guide = () => (ui.size.includes('roomy') || matchMedia('(hover:hover) and (pointer:fine)').matches ? '按住桌面或用方向键，给它带路' : '按住桌面，它往那边开');
  const hint = () => { const p = car?.rider; return !car || p?.outing?.on ? guide() : next ? `等${name(was)}回窝，下一只就来` : p?.outing?.spent ? `${name(p)}开完了，吃口零食就回窝` : was?.lv ? `${name(was)}在楼上，正下来` : `${name(was)}正过来，等它上车`; };
  const why = (home, c) => { const L = home.pets.filter((q) => !q.pet.hamster); return L.every((q) => q.asleep) ? '都睡着呢，等它们醒了再开车。' : !c.ready ? '车还没停好，等一下再叫。' : !L.some((q) => c.gate(q)) ? '围栏边上摆满了，挪出一块空地，它才翻得出来。' : '都在忙，过一会儿再叫。'; };
  // 叫来了：说一声是谁
  const meet = (c, p, first) => { was = p; rode = !!c.rider; tell(first && first !== p ? `${name(first)}正忙着，换${name(p)}来开。` : c.rider ? (p.outing?.on ? `${name(p)}正开着，你来带路吧。` : `${name(p)}正好要去开，我们等它上车。`) : p.lv ? `${name(p)}在楼上，我们等它下来。` : `${name(p)}来啦，我们等它翻出来。`); };
  // 镜头该看着哪儿：没上车的时候看来的那只，把车也带进来一点；开起来看车，往前头让一点。它在看不见的那层，就先看着车
  function aim(home, p) {
    const T = car.yard.T.c, up = tall(), c = car.pos, y = home.flat ? undefined : 0.4; if (p?.outing?.on) { const f = up ? 1 : 0.45, a = up ? 0.3 * car.pace : 0; return { x: T.x + (c.x - T.x) * f + sin(c.h) * a, z: T.z + (c.z - T.z) * f + cos(c.h) * a, y, zoom: up ? (home.flat ? 1.9 : 2.7) : home.flat ? 1.5 : 2.1, rate: up ? 4.5 : 1.8 }; }
    const v = home.view; if (!p || (!home.flat && v.mode === 'floor' && p.lv !== (v.lv || 0) && !p.outing)) return { x: T.x, z: T.z, y, zoom: up ? 2 : 1.5, rate: 1.8 };
    const q = p.shown[2], X = c.x + 0.5 * sin(c.h), Z = c.z + 0.5 * cos(c.h), d = hypot(X - q.x, Z - q.z), f = min(0.5, (up ? 1 : 2.6) / (d || 1)); return { x: q.x + (X - q.x) * f, z: q.z + (Z - q.z) * f, y: home.flat ? undefined : 0.4 + (p.link ? q.y : p.outing ? 0 : p.y0) * (1 - f), zoom: up ? (home.flat ? 1.7 : 2.2) : home.flat ? 1.35 : 1.7, rate: 2.6 };
  }
  return {
    get on() { return !!car; }, get say() { return (said = hint()); },
    // 叫一只来开。没有谁能来，就说为什么。上一只刚开完、还没回窝：记着，它一进窝就叫下一只
    start(home, first) {
      const c = home.car; if (!c?.spot) return '桌上这会儿没有空地方，车先收着。'; const late = c.rider && !c.going, p = late ? c.rider : c.call(first); if (!p) return why(home, c);
      car = c; next = null; document.documentElement.dataset.drive = 1; loose(); if (late) { next = { first, but: p, left: 40 }; was = p; rode = true; tell(`${name(p)}刚开完，等它回了窝，下一只就来。`); } else meet(c, p, first); document.activeElement?.blur?.();
      const a = aim(home, p); home.shot = { on: true, w: home.shot?.w || 0, x: a.x, z: a.z, y: a.y, zoom: a.zoom, was: home.viewKey(), car: true }; return null;
    },
    lead(x, y) { spot = [x, y]; }, let() { spot = null; },
    key(e) { const k = ARROW[e.code] || e.code; if (!car || !WAY[k] || typing(e)) return false; down.add(k); return true; },
    stop(home) { loose(); car = next = null; delete document.documentElement.dataset.drive; if (home?.shot?.car) home.shot.on = false; },
    frame(home, dt) {
      if (!car) return; if (home.car !== car || home.editing || home.filming) return done();
      if (next && !car.rider) { if (car.ready) { const { first, but } = next, q = car.call(first, but) || car.call(first); if (!q) { tell(why(home, car)); return done(); } next = null; meet(car, q, first); } else if ((next.left -= dt) < 0) return done(); }
      const p = car.rider, q = p || car.coming?.p, S = home.shot;
      if (!q && !next) { if (!rode && was) tell(`${name(was)}没挤到围栏边上，等会儿再叫。`); return done(); }
      if (q && q !== was) { if (was && !rode) tell(`${name(was)}走开了，换${name(q)}来开。`); was = q; } if (p) rode = true;
      if (S?.car && S.on) { const a = aim(home, q), e = home.still ? 1 : 1 - exp(-dt * a.rate), g = home.still ? 1 : 1 - exp(-dt * 1.8); S.x += (a.x - S.x) * e; S.z += (a.z - S.z) * e; if (a.y !== undefined) S.y += (a.y - S.y) * e; S.zoom += (a.zoom - S.zoom) * g; }
      if (said && hint() !== said) { ui.dock.refresh(); said = hint(); }
      if (!p?.outing?.on) { car.hand = null; return; }
      if (down.size) { let a = 0, b = 0; for (const k of down) { a += WAY[k][0]; b += WAY[k][1]; } const az = home.cam?.az ?? home.view.az, c = cos(az), s = sin(az), l = hypot(a, b); car.hand = l ? { x: car.pos.x + ((a * c + b * s) / l) * 3, z: car.pos.z + ((b * c - a * s) / l) * 3, fast: 0.4 } : null; }
      else if (spot) { const g = home.onPlane(...spot, car.y); car.hand = g ? { x: g.x, z: g.z, fast: min(1, hypot(g.x - car.pos.x, g.z - car.pos.z) / 5) } : null; } else car.hand = null;
    },
    get who() { return was; },
  };
}
