// 带它开小木车：点一下桌面，那儿落下一面小旗，它自己看路开过去；按住桌面，车就跟着往那边开；方向键和 W A S D 按画面上的方向走。松开了它自己开。
// 点和按住怎么分：手指没怎么挪（TAP.slop 以内）、很快就抬起来的算点。手指轻轻抖一下也算点
// 镜头先跟着来开车的那只，等它上了车再跟着车
import { PETS } from '../pets.js';
import { ARROW, typing } from './keys.js';
import { PLACE } from '../home/driver-there.js';
import { pick } from './drive-pick.js';

const { sin, cos, hypot, min, max, exp } = Math, WAY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, name = (p) => PETS[p.index].name;
const PENS = { syrian: 1, pearl: 1, striped: 1 }, NEXT = 'syrian'; // NEXT 小车一趟开得到的那家
const TAP = { hold: 0.24, long: 0.42, slop: 15 }; // 按着不动多少秒开始带路；多少秒以内抬手还算点；挪开多少像素就不算点了

// door：隔壁那家（布丁家）搬来了没有，没搬来就不提去串门
export function createDrive({ ui, done, door = () => true }) {
  // was 说的是哪一只，rode 它上过桌了，next 上一只还没回窝、排着的下一趟，said 底下那行字现在写的什么
  const down = new Set(); let press = null, view = null, car = null, spot = null, was = null, rode = false, next = null, said = '', knows = false; // knows 说过隔壁能去了
  addEventListener('keyup', (e) => down.delete(ARROW[e.code] || e.code), true); addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
  const loose = () => { down.clear(); spot = press = null; if (car) car.hand = null; }, tell = (t) => ui.note(t, 2400, 1), tall = () => innerWidth / innerHeight < 0.85;
  const guide = () => (ui.size.includes('roomy') || matchMedia('(hover:hover) and (pointer:fine)').matches ? '点桌上哪儿，它就开到哪儿；按住能带着走' : '点一下桌面，它就开过去');
  const hint = () => { const p = car?.rider, g = car?.trip; return p?.outing?.on && g.mode === 'go' && g.goal ? `${name(p)}往${where(g.goal.thing?.key)}开着呢` : p?.outing?.on && g.mode === 'there' ? '到啦。再点一处，它接着开' : g?.goal && !p?.outing?.spent && !next && was && !p?.outing?.on ? `${name(was)}一上车，就去${where(g.goal.thing?.key)}` :  !car || p?.outing?.on ? guide() : next ? `等${name(was)}回窝，下一只就来` : p?.outing?.spent ? `${name(p)}开完了，吃口零食就回窝` : was?.lv ? `${name(was)}在${was.lv === was.home.plan.wing ? `${was.home.plan.floors[was.lv].name}里，正过来` : '楼上，正下来'}` : `${name(was)}正过来，等它上车`; };
  const where = (k) => (PENS[k] ? PLACE[k] : PLACE[k] ? PLACE[k] + '那儿' : '小旗子那儿');
  // 点了一下以后说什么。k：ok 就去；by 停在一样东西旁边；near 挤不过去，挪近了一点；nest 点着窝了；pen 后面那两家仓鼠，太远了；far 桌子外头；none 哪儿也停不了；last 这趟是最后一趟；tired 已经往回开；enough 开够了
  const answer = ({ k, key }, p, on) => {
    const n = p ? name(p) : '它', then = on ? '' : '等它上了车就去'; return {
      ok: on ? '' : `记下啦，${n}一上车就去。`, by: on ? `好，去${PENS[key] ? '' : '看看'}${PLACE[key] || '那儿'}。` : `记下啦，${then}${PENS[key] ? '' : '看看'}${PLACE[key] || '那儿'}。`, near: `那儿车开不过去，插在最近的地方啦。${then && then + '。'}`, nest: `车进不了窝，停在外头也看得见大家。${then && then + '。'}`, pen: `${PLACE[key]}在桌子那头，一趟开不到，先停在这儿望一望。${then && then + '。'}`, far: '那儿太远啦，在桌上挑个近点的地方吧。', none: '那儿挤不过去，换个宽敞点的地方吧。', last: `${n}惦记着零食呢，开完这趟就回去。`, tired: `${n}想吃零食了，正往回开。下回再带它去。`, enough: `${n}开了好一阵，想回去吃零食了。`,
    }[k];
  };
  // 底下那行要不要放“去布丁家”：正往那儿去、已经到了、玩够了要回窝，都不放
  const near = () => { const p = car?.rider, g = car?.trip; return !!car && !next && !p?.outing?.spent && !g.tired && g.want?.pen !== NEXT && g.goal?.thing?.pen !== NEXT && door(); };
  const line = () => hint() + (near() ? '+' : ''), send = (home, to) => { if (car.trip.send(to) && !(home.shot?.car && home.shot.on)) look(home, was); }; // 她自己挪过镜头，又点了一处：重新跟上
  function tap(x, y) {
    const home = view, p = car?.rider; if (!car || !home) return; if (next || p?.outing?.spent) return tell(next ? `等${name(was)}回了窝，下一只上了车再点。` : `${name(p)}开完了，正惦记那颗玉米粒呢。`);
    const to = pick(home, x, y); if (!to) return tell(answer({ k: 'far' })); send(home, to);
  }
  const why = (home, c) => { const L = home.pets.filter((q) => !q.pet.hamster); return L.every((q) => q.asleep) ? '都睡着呢，等它们醒了再开车。' : !c.ready ? '车还没停好，等一下再叫吧。' : !L.some((q) => c.gate(q)) ? home.box?.far && c.stile?.a != null ? '小纸箱正搁在木梯前头，先点开它，让新来的进屋。' : '围栏边上摆满了，挪出一块空地，它才翻得出来。' : '都在忙呢，过一会儿再叫吧。'; };
  // 叫来了：说一声是谁
  const meet = (c, p, first) => { was = p; rode = !!c.rider; if (p.outing?.on) p.outing.told = true; tell(first && first !== p ? `${name(first)}正忙着，换${name(p)}来开。` : c.rider ? (p.outing?.on ? `${name(p)}正开着，你来带路吧。` : `${name(p)}正好要去开，我们等它上车。`) : p.lv ? `${name(p)}在楼上，我们等它下来。` : `${name(p)}来啦，我们等它翻出来。`); };
  // 镜头该看着哪儿：没上车的时候看来的那只，把车也带进来一点；开起来看车，往前头让一点。它在看不见的那层，就先看着车
  function aim(home, p) {
    const T = car.yard.T.c, up = tall(), c = car.pos, y = home.flat ? undefined : 0.4; if (p?.outing?.on) { // 离停车的地方越远跟得越紧；有旗子就往旗子那头让一点，两样都看得见
      const off = hypot(c.x - T.x, c.z - T.z), low = innerHeight < 500, f = up || low ? 1 : max(0.45, 1 - 1.7 / (off || 1)), a = up ? 0.3 * car.pace : 0, g = car.trip.on && car.trip.goal, d = g ? hypot(g.x - c.x, g.z - c.z) : 0, m = g ? min(0.45, (up || low ? 1.1 : 3) / (d || 1)) : 0, wide = 1 - min(0.3, max(0, d - 3) * 0.035);
      return { x: T.x + (c.x - T.x) * f + sin(c.h) * a + (g ? (g.x - c.x) * m : 0), z: T.z + (c.z - T.z) * f + cos(c.h) * a + (g ? (g.z - c.z) * m : 0) + (low ? 0.9 : 0) /* 矮屏底下一排按钮占地方，把车往上让 */, y: g?.thing?.pen && d < 6 ? 0.7 : y, zoom: (up ? (home.flat ? 1.9 : 2.7) : home.flat ? 1.5 : low ? 1.75 : 2.1) * wide * (g?.thing?.pen && d < 6 ? (up ? 1 : 1.25) : 1), rate: up || low ? 4.5 : 1.8 + (off > 4 ? 1.4 : 0), free: min(1, max(0, off - 2) / 3.5) }; }
    const v = home.view; if (!p || (!home.flat && v.mode === 'floor' && p.lv !== (v.lv || 0) && !p.outing)) return { x: T.x, z: T.z, y, zoom: up ? 2 : 1.5, rate: 1.8 };
    const q = p.shown[2], X = c.x + 0.5 * sin(c.h), Z = c.z + 0.5 * cos(c.h), d = hypot(X - q.x, Z - q.z), f = min(0.5, (up ? 1 : 2.6) / (d || 1)); return { x: q.x + (X - q.x) * f, z: q.z + (Z - q.z) * f + (innerHeight < 500 && p.outing ? 0.8 : 0) /* 横着的手机：别让右下那张小卡片挡着它 */, y: home.flat ? undefined : 0.4 + (p.link ? q.y : p.outing ? 0 : p.y0) * (1 - f), zoom: up ? (home.flat ? 1.7 : 2.2) : home.flat ? 1.35 : 1.7, rate: 2.6 };
  }
  // 镜头跟上。was 先空着：刚叫车那一下小卡片正在收，等它收好了再记（见 frame），不然镜头以为是她自己挪的，就不跟了
  const look = (home, p) => { const a = aim(home, p), S = home.shot; home.shot = { on: true, w: S?.w || 0, x: a.x, z: a.z, y: a.y, zoom: a.zoom, was: null, car: true }; };
  return {
    get on() { return !!car; }, get say() { said = line(); return hint(); }, get near() { return near(); },
    // 点了“去布丁家”。布重画了，按钮就没了，方向键还得归车
    visit() { if (view && near()) { document.activeElement?.blur?.(); send(view, { pen: NEXT }); } },
    // 叫一只来开。没有谁能来，就说为什么。上一只刚开完、还没回窝：记着，它一进窝就叫下一只
    start(home, first) {
      const c = home.car; if (!c?.spot) return '桌上这会儿没有空地方，车先收着。'; const late = c.rider && !c.going, p = late ? c.rider : c.call(first); if (!p) return why(home, c);
      car = c; next = null; document.documentElement.dataset.drive = 1; loose(); if (late) { next = { first, but: p, left: 40 }; was = p; rode = true; tell(`${name(p)}刚开完，等它回了窝，下一只就来。`); } else meet(c, p, first); document.activeElement?.blur?.();
      look(home, p); return null;
    },
    // 按下、挪动、抬手。按下先等一等，看是点还是按住
    lead(x, y) { if (!press) press = { x0: x, y0: y, at: performance.now(), t: 0, far: false }; press.x = x; press.y = y; if (hypot(x - press.x0, y - press.y0) > TAP.slop) press.far = true; if (press.far || press.t > TAP.hold) spot = [x, y]; },
    let(cancel) { const q = press; press = spot = null; if (q && !cancel && !q.far && max(q.t, (performance.now() - q.at) / 1000) < TAP.long) tap(q.x0, q.y0); },
    key(e) { const k = ARROW[e.code] || e.code; if (!car || !WAY[k] || typing(e)) return false; down.add(k); return true; },
    stop(home) { loose(); if (car && !car.rider?.outing?.on) car.trip.clear(); car = next = null; delete document.documentElement.dataset.drive; if (home?.shot?.car) home.shot.on = false; },
    frame(home, dt) {
      view = home; if (!car) return; if (press && (press.t += dt) > TAP.hold) spot = [press.x, press.y]; if (home.car !== car || home.editing || home.filming) return done();
      if (next && !car.rider) { if (car.ready) { const { first, but } = next, q = car.call(first, but) || car.call(first); if (!q) { tell(why(home, car)); return done(); } next = null; meet(car, q, first); } else if ((next.left -= dt) < 0) return done(); }
      const p = car.rider, q = p || car.coming?.p, S = home.shot;
      if (!q && !next) { if (!rode && was) tell(`${name(was)}没挤到围栏边上，等会儿再叫吧。`); return done(); }
      if (q && q !== was) { if (was && !rode) tell(`${name(was)}走开了，换${name(q)}来开。`); was = q; } if (p) rode = true;
      if (p?.outing?.on && !p.outing.told) { p.outing.told = true; if (!car.trip.sent && !press) tell(`${name(p)}坐好啦。在桌上点一处，它就开过去。`); } // 刚坐稳：说一声这会儿能点哪儿，每趟只说一回
      if (!knows && p?.outing?.on && car.trip.mode === 'there' && car.trip.since > 2.4) { knows = true; if (near()) tell('布丁家就在右边，点底下的“去布丁家”，能去串个门。'); }
      const w = car.trip.word; if (w) { car.trip.word = null; const t = answer(w, q || was, !!p?.outing?.on); if (t) tell(t); }
      if (S?.car && S.on) { S.was ||= home.viewKey(); const a = aim(home, q), e = home.still ? 1 : 1 - exp(-dt * a.rate), g = home.still ? 1 : 1 - exp(-dt * 1.8); S.x += (a.x - S.x) * e; S.z += (a.z - S.z) * e; if (a.y !== undefined) S.y += (a.y - S.y) * e; S.zoom += (a.zoom - S.zoom) * g; S.free = (S.free || 0) + ((a.free || 0) - (S.free || 0)) * e; }
      if (said && line() !== said) { ui.dock.refresh(); said = line(); }
      if (!p?.outing?.on) { car.hand = null; return; }
      if (down.size) { let a = 0, b = 0; for (const k of down) { a += WAY[k][0]; b += WAY[k][1]; } const az = home.cam?.az ?? home.view.az, c = cos(az), s = sin(az), l = hypot(a, b); car.hand = l ? { x: car.pos.x + ((a * c + b * s) / l) * 3, z: car.pos.z + ((b * c - a * s) / l) * 3, fast: 0.4 } : null; }
      else if (spot) { const g = home.onPlane(...spot, car.y); car.hand = g ? { x: g.x, z: g.z, fast: min(1, hypot(g.x - car.pos.x, g.z - car.pos.z) / 5) } : null; } else car.hand = null;
    },
    get who() { return was; },
  };
}
