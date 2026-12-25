// 盼头：左上那枚的前一半（今天 1/3、收 5 颗），今天那张单子里的加盖、小事、小脚印，窝旁边的木牌，还有做到了的那一下。
// 规则在 sim/goals.js。这里不管单子放在哪个面板里：谁要画就叫 draw(格子)，新菜单照样能用
import { ICONS } from '../icons.js';
import { GOAL_SAY, PRINT_SAY, headline } from '../sim/goals.js';
import { PETS } from '../pets.js';
import { Post } from '../home/post.js';
import { Prints, paint } from '../home/prints.js';
import { face } from './markup.js';

const TICK = '<svg class="did" aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><path d="m10 16.5 4.4 4.4L22.5 12" pathLength="1"/></svg>';

// 单子上的一件，点了带去哪儿做。care 铺开照看；toy / treat / paper 拿上那样；close 抱到跟前，romp 是跟前再铺开一起玩；lift、call、watch 去它那个家
const DAY = { food: ['care', '去添粮'], water: ['care', '去换水'], clean: ['care', '去换垫料'], toy: ['toy', '拿上逗逗棒'], treat: ['treat', '拿上零食'], nestplay: ['paper', '拿上纸巾'], drive: ['car', '去叫一只'], stroke: ['close', '抱过来'], favourite: ['close', '抱过来'], weigh: ['romp', '抱过来'], treatsolo: ['romp', '抱过来'], tickle: ['romp', '抱过来'], wave: ['romp', '抱过来'], peek: ['romp', '抱过来'], stand: ['romp', '抱过来'] };
const EXTRA = { ...DAY, treat: null, toy: null, pet: ['close', '抱过来'], spot: ['close', '抱过来'], brux: ['close', '抱过来'], snack: ['romp', '抱过来'], rouse: ['romp', '抱过来'], chase: ['toy', '拿上逗逗棒'], lift: ['lift', '去窝里'], slowcall: ['call', '去叫叫'] };
export const wayOf = (q) => (q.id === 'more' ? EXTRA[q.key] || EXTRA[q.kind] : DAY[q.kind]) || ['watch', '去看看'];
const LIFT = '按住它不动，等小圈画满，就能轻轻托起来啦。', WATCH = '它们想来的时候就会来，我们陪着看看吧。';

// open()：打开今天的单子；home()：眼前的小窝；arrange()：去布置
export function createGoalsUI({ ui, sim, sound, open, home, arrange, gifts }) {
  const { $ } = ui, posts = new Map(), shelf = new Map(), pics = new Map(); let picked = -1, naps = null, nextAt = 0, shown = 0, joy = null, looked = 0, likedAt = -1e9, toldAt = -1e9;

  function picture(i, stage) { const key = `${i}.${stage}`; if (!pics.has(key)) { const c = document.createElement('canvas'); c.width = c.height = 120; paint(c.getContext('2d'), 60, 60, 56, i, stage); pics.set(key, `<img class="print" alt="" src="${c.toDataURL()}">`); } return pics.get(key); }
  const aimed = () => (sim.state.guide < 2 ? null : sim.goal()); // 头两步还在教，先不提加盖

  // —— 左上那枚的前一半 ——  只写这会儿最要紧的一样，见 sim/goals.js 的 headline。写着收几颗的，点了直接收；别的点开单子
  function pill(b) {
    const q = headline(sim.agenda(), aimed()), first = b._t === undefined;
    if (b._t !== q.text) { b._t = q.text; b.innerHTML = `${q.kind === 'floor' || q.kind === 'ready' ? ICONS.nest : ICONS.note}<span>${q.text}</span>`; if (!first && !ui.gated) bump(); }
    b.classList.toggle('due', q.kind === 'seeds'); b.classList.toggle('ready', q.kind === 'ready'); if (b._say !== q.say) b.setAttribute('aria-label', (b._say = q.say));
  }
  const press = () => (sim.agenda().seeds ? collect() : open());
  const collect = () => { if (sim.takeAll()) sound.play('coin'); ui.seeds(); ui.refresh(); };
  function bump() { const b = $('#today'); b.classList.remove('bump'); void b.offsetWidth; if (!ui.calm) b.classList.add('bump'); }

  // —— 说话 ——  每一句带张小图，看得出是谁、为什么；点得动的写上动词。返回提示条里的一条（见 notice.js），不归这儿说的返回 null。响声、蹦一下，等真说出来再来，一句只来一回
  const badge = (i) => (i >= 0 && PETS[i] ? `<span class="who">${face(i)}${TICK}</span>` : TICK);
  function tell(t, gift, m) {
    if (!m) return null; const now = performance.now(); if (m.kind === 'like') { if (now - likedAt < 6e4 || now - toldAt < 8e3) return { hush: true }; likedAt = now; } toldAt = now; /* 记下一条喜好是小事：一分钟最多说一回，刚说过别的也不说，它自己那页上有 */ let rung = false; const born = performance.now(), ring = (k, v, i, all) => ({ when: () => (!m.ok || m.ok()) && (!['task', 'more'].includes(m.kind) || performance.now() - born < 20e3), /* 做到了的，过一阵才轮到说就不说了 */ seen() { if (rung) return; rung = true; sound.play(k, null, v); if (i >= 0) joy = { i, all, till: performance.now() + 5000 }; } });
    if (m.kind === 'task') return { kind: 'task', art: badge(m.pet), act: '收下', go: collect, ...ring('place', 0.3, m.pet, m.id === 'care') };
    if (m.kind === 'more') return { kind: 'more', art: badge(m.pet), ...ring('bell', 0.22, m.pet) };
    if (m.kind === 'gift') return { kind: 'gift', art: ui.thumbs.img('gift', gift.key), act: '看看', go: gifts };
    if (m.kind === 'print') return { kind: 'print', art: picture(m.pet, 1), act: '看看', go: () => { picked = m.pet; open('.prints'); }, ...ring('bell', 0.3, m.pet) };
    if (m.kind === 'goal') { if (m.hint && looked) return { hush: true }; /* 还差几样，刚才在单子上都看过了 */ const was = looked; return { kind: 'goal', art: ICONS.nest, act: '看看', go: () => open(), ...ring('bell', 0.35), when: () => looked === was && (!m.ok || m.ok()) }; } // 单子已经打开看过，就不用再提
    if (m.kind === 'news') return { kind: 'say', art: ICONS.nest, ...(m.at ? { act: '去挑', go: () => arrange(m.at) } : {}), ms: 7000, seen: () => sim.did('shop') }; // 说过去布置里挑了，“点布置看看”那句就不用再教
    if (m.kind === 'near') return { kind: 'say', art: ICONS.note, when: () => ui.view === 'home' && (!m.ok || m.ok()) }; // 只是提一句，不出声；已经抱到跟前在做了，就不提
    if (m.kind === 'bond') return { kind: 'closer', art: face(m.pet), ...(ui.view === 'home' ? ring('bell', 0.2) : {}) };
    return { kind: 'say', art: face(m.pet) };
  }
  // 做到了的那只，在窝里高兴得蹦两下。手还摸着它、它正忙着、睡着，就算了。添粮换水是大家的事，谁闲着谁蹦
  const idle = (h, p) => !!p && h.able(p) && p.free && !p.slot && !p.prop && p.doing !== 'stroked';
  function cheer(h) {
    if (!joy) return; if (performance.now() > joy.till) return void (joy = null); const L = h.pets.filter((q) => q.index === joy.i), p = L.find((q) => idle(h, q)) || (joy.all && L.length && h.pets.find((q) => idle(h, q))); if (!p || h.still || ui.home.grabbing || ui.home.lifting || ui.home.editing || h.filming || h.joining) return;
    joy = null; p.interrupt(p.popcorn(), 'popcorn');
  }

  // —— 带着去 ——
  const best = () => { const L = sim.residents('rats'), w = sim.state.which; return L.includes(w) ? w : L.reduce((a, b) => (sim.state.pets[b].xp > sim.state.pets[a].xp ? b : a)); };
  async function lead(to, key, pet = -1) {
    $('#todayBox').close(); let k = 0; do await new Promise((r) => setTimeout(r, k ? 50 : 0)); while (ui.moving && ++k < 40); /* 先让这一下点击走完，不然它一冒上去，刚铺开的布又被当成点了别处收走；刚放回窝里，镜头还在退，也等它停稳 */ if (to === 'parcel') return ui.meetNext(); if (to === 'arrange') return arrange();
    if (key !== home()?.key) await ui.visitHome(key); if (ui.view !== 'home' || home()?.key !== key) return;
    if (to === 'care' || to === 'call') return ui.dock.open(to === 'care' ? 'care' : 'play'); if (['toy', 'treat', 'paper', 'car'].includes(to)) return void (ui.home.tool !== to && ui.home.setTool(to));
    if (to === 'lift' || to === 'watch') return ui.note(to === 'lift' ? LIFT : WATCH, 0, 1);
    await ui.toClose(pet >= 0 ? pet : best()); if (to === 'romp' && ui.view === 'close') ui.dock.open('romp');
  }

  // —— 单子 ——  从上到下：加盖哪一层、今天的三件、接着来的一件、小脚印。住在不用加盖的房子里，从三件写起
  function draw(box) {
    looked++;
    const a = sim.agenda(), g = sim.goal(), P = sim.prints(), have = P.filter((p) => p.stage || p.n), cur = P.find((p) => p.i === picked && (p.stage || p.n)), shut = g?.building && home()?.shut, extra = a.rows.find((q) => q.id === 'more');
    const cond = (c) => `<li class="${c.done ? 'done' : ''}"><div><span>${c.text}</span>${c.done ? '<span class="sr">，齐了</span>' : `<small>${c.have} / ${c.need}</small><i class="bar" style="--v:${(c.have / c.need).toFixed(2)}"></i><p>${c.tip}</p>`}</div>${c.done ? ICONS.check : `<button data-k="how-${c.key}" aria-label="${c.text}，${c.verb}">${c.verb}</button>`}</li>`;
    const plan = !g ? '' : `<section class="plan${g.ready ? ' ready' : ''}" aria-label="${g.title}"><h3>${g.title}${g.building ? '' : `<small>${g.ready ? GOAL_SAY.full : GOAL_SAY.left.replace('{n}', ['', '一', '两', '三'][g.left])}</small>`}</h3>${g.building ? '' : `<p class="gets">${g.gets}</p><ul>${g.conds.map(cond).join('')}</ul>`}${g.ready || g.building ? `<div><p>${shut ? GOAL_SAY.shut : g.text}</p>${g.ready ? `<button class="main" data-k="build">${g.go}</button>` : shut ? '<button class="main" data-k="fix">去布置</button>' : ''}</div>` : ''}</section>`;
    const row = (q) => { const way = q.kind === 'clean' && !sim.beds(q.home) ? ['care', '去打扫'] : wayOf(q), state = q.note || (q.taken ? '收好了' : q.done ? '做到了' : q.need > 1 ? `${q.have} / ${q.need}${q.unit}` : '还没做'); return `<li class="${q.taken ? 'taken' : q.done ? 'ready' : ''}">${q.done ? `<span><b>${q.text}</b><small>${state}</small></span>` : `<button class="way" data-k="way-${q.id}" aria-label="${q.text}，${state}，${way[1]}"><b>${q.text}</b><small>${state}<u>${way[1]}</u></small>${q.need > 1 ? `<i class="bar" style="--v:${(q.have / q.need).toFixed(2)}"></i>` : ''}</button>`}${q.taken ? `<em>${ICONS.check}</em>` : q.done ? `<button class="main" data-k="take-${q.id}">收 ${q.reward} 颗</button>` : `<button data-k="swap-${q.id}" aria-label="换掉“${q.text}”">换一件</button>`}</li>`; };
    const act = cur && cur.stage && cur.make ? `<button data-k="make" ${cur.can ? 'class="main"' : 'disabled'}>${cur.make}，${cur.cost} 颗</button>` : '';
    box.innerHTML = `${plan}<h3 class="part">今天的三件</h3><ul class="tasks">${a.rows.filter((q) => q !== extra).map(row).join('')}</ul>
      <h3 class="part">再来一件</h3>${extra ? `<ul class="tasks">${row(extra)}</ul>` : `<p class="soon">${a.next}</p>`}
      <section class="prints"><h3>${PRINT_SAY.title}</h3>${have.length ? `<div>${have.map((p) => `<button data-k="print${p.i}" aria-pressed="${p === cur}" aria-label="${p.name}${p.stage ? '' : `，${p.text}`}">${p.stage ? picture(p.i, p.stage) : `<span class="blank">${face(p.i)}<small>${p.n}/${p.need}</small></span>`}<em>${PETS[p.i].name}</em></button>`).join('')}</div>` : `<p>${PRINT_SAY.none}</p>`}${cur ? `<p class="told" role="status"><span><b>${cur.name}</b>${cur.text ? `<small>${cur.stage ? cur.text : `${cur.text}就印`}${cur.note ? `。${cur.note}` : ''}</small>` : ''}</span>${act}</p>` : ''}</section>`;
    const sheet = box.closest('dialog') || box, again = () => { const k = document.activeElement?.dataset?.k, top = sheet.scrollTop; draw(box); sheet.scrollTop = top; if (k) box.querySelector(`[data-k="${k}"]:not(:disabled)`)?.focus({ preventScroll: true }); };
    box.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const k = b.dataset.k, [what, id] = k.split('-');
      if (k === 'build') return start(); if (k === 'fix') return lead('arrange');
      if (what === 'how') { const c = g.conds.find((q) => q.key === id); return c.to === 'tasks' ? point(box) : lead(c.to, 'rats', c.pet); }
      if (what === 'way') { const q = a.rows.find((o) => o.id === id); return lead(wayOf(q)[0], q.home, q.pet ?? -1); }
      if (k === 'make') { const r = sim.press(picked); if (r.ok) sound.play('coin'); ui.seeds(); return again(); }
      if (k.startsWith('print')) { const i = +k.slice(5); picked = picked === i ? -1 : i; again(); return box.querySelector('.told')?.scrollIntoView({ block: 'nearest', behavior: ui.calm ? 'auto' : 'smooth' }); } // 底下那句别藏在面板外头
      if (what === 'take') { if (sim.take(id)) sound.play('coin'); } else if (id === 'more') sim.swapMore(); else sim.swap(id); ui.seeds(); ui.refresh(); again();
    }));
  }
  // “看看”：底下那几件里头一件没做的，挪到眼前亮一下
  function point(box) { const li = [...box.querySelectorAll('.tasks li')].find((q) => q.querySelector('.way')) || box.querySelector('.tasks li'); if (!li) return; li.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); li.classList.remove('here'); void li.offsetWidth; li.classList.add('here'); (li.querySelector('.way') || li.querySelector('button'))?.focus({ preventScroll: true }); }
  // 开工：合上单子，回到大鼠家；手上一空，原来那段搭楼的片子就开始。搭好了，“木料搬来了”就不再说
  async function start() { const F = sim.floors(), folded = F.shown < F.built; /* 收着楼的时候不当场搭，就不说木料搬来了 */ if (!sim.startFloor()) return; sound.play('place', null, 0.6); $('#todayBox').close(); ui.root.querySelector('#fresh:not([hidden]) button:not(.main)')?.click(); /* 新来的那张名片还开着就先收起，不然一直等着 */ if (home()?.key !== 'rats') await ui.visitHome('rats'); if (!folded) ui.notice.push({ kind: 'reply', text: sim.goal()?.text || GOAL_SAY.building, ms: 3200, art: ICONS.nest, when: () => !!sim.goal()?.building }); ui.refresh(); }

  // —— 窝里 ——
  const taken = () => ['#dock .barline > *', '#dock .cloth', '#where > *', '.pill', '#secret', '.switches button'].flatMap((q) => ui.all(q)).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => [r.left, r.top, r.right, r.bottom]);
  function frame(dt) {
    const h = home(); if (!h) return; if ((nextAt -= dt) < 0) { nextAt = 0.5; shown = 0; naps = h.pets.map((p) => ({ i: p.index, asleep: !!p.asleep })); }
    if (h.key === 'rats' && (h.type === 'wood' || sim.goal())) { let p = posts.get(h); if (!p) posts.set(h, p = new Post(h)); const g = ui.gated || sim.state.guide < 2 ? null : sim.goal(); p.step(dt, g?.building ? null : g, taken); }
    cheer(h); if (!h.keeps) return; let s = shelf.get(h); if (!s) shelf.set(h, s = new Prints(h)); if (!shown) { shown = 1; s.set(sim.prints()); } s.step(dt);
    for (const M of [posts, shelf]) for (const [k, v] of M) if (k !== h && !k.scene.children.length) { v.dispose(); M.delete(k); } // 那个家收走了
  }
  const tap = (x, y) => { const p = posts.get(home()); if (!p?.hit(x, y)) return false; sound.play('place', null, 0.25); open(); return true; };
  $('#todayBox').addEventListener('close', () => looked++); // 开着的时候才来的那句，合上也不用再说
  return { pill, press, tell, draw, frame, tap, tip: (x, y) => (posts.get(home())?.hit(x, y) ? GOAL_SAY.look : ''), around: () => naps, picture };
}
