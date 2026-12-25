// 小窝这个画面：左上那枚、上一行、下一行，和照看、一起玩、回忆、去谁家四块布上各放什么
import { ICONS, shade } from '../icons.js';
import { HOMES, PETS } from '../pets.js';
import { LACK, OWN_SAY } from '../sim/copy.js';
import { Cell, Cells, Chip, Strap, Tile } from './dock.js';
import { TOOLS, face } from './markup.js';
import { arrivals, open } from './open.js';
import { TOLD } from './houses.js';
import diary from './pic/diary.webp';
import guide from './pic/guide.webp';
import show from './pic/show.webp';
import gifts from './pic/gifts.webp';
import photos from './pic/photos.webp';

const { ceil } = Math;
const obj = (src) => `<img class="obj" src="${src}" alt="">`;
// 收拾那一栏的字跟着地面走，花房和露营车不铺垫料，就说打扫（t 是 sim.tidy）
export const levels = (t) => ({ food: ['粮', 'bowl', '添粮'], water: ['水', 'drop', '换水'], clean: [t.name, 'bedding', t.act] });
export const amount = (k, v, t) => (k === 'clean' ? (v > 0.8 ? '很干净' : v > 0.5 ? '还干净' : v > 0.3 ? '有点味道' : t.low) : v > 0.85 ? '满着' : v > 0.6 ? '还不少' : v > 0.3 ? '还剩一半' : '快没了');
export const comfy = (n) => (n >= 92 ? '住得很舒服' : n >= 75 ? '住得挺舒服' : n >= 55 ? '还能更舒服点' : '还有点空');
const step = (v) => ceil(v * 20) / 20; // 小柱一格一格地短，不跟着每一秒重画

// go：各个面板怎么开。unseen()：回忆里有没看过的吗。mine()：大按钮摸谁
export function createHomeBar({ ui, sim, home, dock, go, unseen, mine }) {
  const { $ } = ui, save = sim.state, here = () => home.home.key, wide = () => ui.size.includes('roomy');
  const nameOf = (h) => (h.solo ? PETS[h.pets[0]].name : h.name), faceOf = (h) => face(h.solo ? h.pets[0] : 5), homes = () => { const L = sim.homes(); return HOMES.filter((h) => L.includes(h.key)); };
  let has = open(sim), glow = [];

  // 左上那枚前一半写什么由 goals.js 定
  const pill = () => ui.aim?.pill($('#today'));

  // —— 上一行 ——
  // 还没到的那位、再接一只：放在几个家的最后
  function coming() {
    const q = has.next && sim.next(); if (q) return { id: 'next', cls: q.ready ? 'ready' : '', art: q.ready ? ICONS.parcel : shade(!!PETS[q.i].hamster), label: q.label, text: q.text, bar: q.ready ? undefined : q.progress, act: q.ready ? { id: 'next', label: '打开' } : null };
    const a = has.adopt && sim.adoption(); return a ? { id: 'next', icon: 'parcel', label: OWN_SAY.label, text: OWN_SAY.room.replace('{n}', a.left), act: { id: 'next', label: '挑一只' } } : null;
  }
  const tiles = () => homes().map((h) => Tile({ id: h.key, art: faceOf(h), label: nameOf(h), on: h.key === here(), say: `去${h.name}` }));
  const goHome = (k) => (k === 'next' ? go.next() : ui.visitHome(k));
  function where() {
    const h = home.home.data, more = coming();
    if (wide()) return dock.top(`<div class="board homes" role="group" aria-label="去谁家">${tiles().join('')}${more ? Tile({ ...more, apart: true, say: `${more.label}，${more.text}` }) : ''}</div>`, goHome);
    dock.top(Chip({ id: 'place', tray: 'place', art: faceOf(h), label: nameOf(h), say: `${h.name}，去谁家看看` }), goHome, (d) => { const L = homes(), k = L.findIndex((q) => q.key === here()) + d; if (L[k]) ui.visitHome(L[k].key); });
  }
  dock.define('place', { label: '去谁家', cls: 'start', draw() { const more = coming(); return Cells(homes().map((h) => Tile({ id: h.key, art: faceOf(h), label: nameOf(h), small: h.solo ? '' : sim.headcount(h.key).replace(/大鼠$/, ''), on: h.key === here(), say: `去${h.name}，${sim.headcount(h.key)}` }))) + (more ? Strap({ ...more, art: more.art && `<span class="shade">${more.art}</span>` }) : ''); }, act(k) { dock.close(); goHome(k); } });

  // —— 照看 ——
  dock.define('care', { label: '照看', draw() {
    const c = sim.care(here()), f = sim.comfort(here()), t = sim.tidy(here());
    return Cells(Object.entries(levels(t)).map(([k, l]) => Cell({ id: k, icon: l[1], label: l[2], small: amount(k, c[k], t), bar: step(c[k]), few: c[k] < 0.3, say: `${l[2]}，${amount(k, c[k], t)}` })))
      + Strap({ id: 'more', label: comfy(f.score), text: LACK[f.lack], say: `${comfy(f.score)}，${LACK[f.lack]}。细看`, act: f.lack === 'nest' || f.fix ? { id: f.lack === 'nest' ? 'paper' : 'arrange', label: f.lack === 'nest' ? '去撒' : '去摆' } : null });
  }, act(k) {
    if (k === 'more') { dock.close(); return go.care(); } if (k === 'arrange') return home.edit(true, 'furniture', sim.comfort(here()).fix); if (k === 'paper') return home.setTool('paper');
    const was = sim.care(here())[k]; home.tend(k); if (was < 0.95) dock.close(); // 真动了就合上，让她看着倒进去、铺开
  } });

  // —— 一起玩 ——
  dock.define('play', { label: '一起玩', draw: () => Cells(TOOLS.filter((t) => t.key !== 'car' || home.home.car).map((t) => Tile({ id: t.key, icon: t.icon, label: t.name, say: t.label }))), act(k) { if (k === 'call') { dock.close(); home.shout(); } else home.setTool(k); } });
  // 手里拿着东西：布一直铺着，撒多少下都不用再点开
  const shut = `<button class="shut" data-do="drop" aria-label="放下">${ICONS.close}</button>`;
  // 矮的屏幕上，撒过一颗就收成一行，给地面让出地方；要换别的再点开
  let thin = false; const cramped = () => innerHeight < 700, only = (cur) => `<div class="hand"><span>${ui.thumbs.img('treat', cur.key)}${cur.name}　${cur.left === Infinity ? '随便撒' : `还有 ${cur.left}`}</span><button data-do="other">换一种</button>${shut}</div>`;
  dock.define('held', { label: '手里拿着', from: 'play', hold: true, leave: () => home.setTool(''), gone() { thin = false; }, draw() {
    const t = TOOLS.find((q) => q.key === home.tool); if (!t) return ''; if (t.key !== 'treat') return `<div class="hand"><span>${ICONS[t.icon]}${t.say || home.lead}</span>${home.nextDoor ? '<button data-do="visit">去布丁家</button>' : ''}${shut}</div>`;
    const shop = sim.shop(here()), L = sim.snacks(here()), cur = L.find((q) => q.key === home.snack);
    if (thin && cramped() && cur?.left) return only(cur);
    const small = (q) => (q.left === Infinity ? '随便撒' : q.left ? `还有 ${q.left}` : shop.find((g) => g.key === q.key && g.kind === 'treat').locked ? '以后会有' : `${q.cost} 颗一包`);
    return `<div class="hand"><span>${t.say}</span>${shut}</div>${Cells([...L.map((q) => Tile({ id: q.key, art: ui.thumbs.img('treat', q.key), label: q.name, small: small(q), on: q.key === home.snack })), ...(cur?.cost && cur.left ? [Tile({ id: 'more', icon: 'seed', label: '再拿一包', small: `${cur.cost} 颗`, apart: true, say: `再拿一包${cur.name}，${cur.cost} 颗瓜子` })] : [])])}`;
  }, act(k) { if (k === 'drop') home.setTool(''); else if (k === 'visit') home.visit(); else if (k === 'other') { thin = false; dock.refresh(); } else if (k === 'more') home.buySnack(); else home.pickSnack(k); } });

  // —— 回忆 ——
  dock.define('memory', { label: '回忆', draw() { const n = unseen(); return Cells([Tile({ id: 'diary', art: obj(diary), label: '日记', dot: n.diary }), Tile({ id: 'guidebook', art: obj(guide), label: '图鉴', dot: n.guidebook }), Tile({ id: 'films', art: obj(show), label: '小剧场' }), ...(has.gifts ? [Tile({ id: 'gifts', art: obj(gifts), label: '小收藏', dot: n.gifts, cls: glow.includes('gifts') ? 'glow' : '' })] : []), ...(has.album ? [Tile({ id: 'photos', art: obj(photos), label: '相册', dot: n.photos, cls: glow.includes('album') ? 'glow' : '' })] : [])]); }, act(k) { dock.close(); go[k](); } });

  // —— 下一行 ——
  function bar() {
    const p = home.card, i = mine(), c = sim.care(here()), n = unseen(), t = sim.tidy(here());
    if (p) return dock.show('home', [
      { id: 'call', label: '叫过来', icon: 'shout', go: home.call }, { id: 'read', label: '它那页', icon: 'album', say: `在图鉴里看${PETS[p.index].name}`, go: () => ui.album.open('pets', p.index) },
    ], { label: '摸摸它', art: face(p.index), say: `把${PETS[p.index].name}抱到跟前摸摸`, go: () => ui.toClose(p.index) });
    dock.show('home', [
      { id: 'care', label: '照看', icon: 'bowl', tray: 'care', meter: Object.keys(levels(t)).map((k) => step(c[k])), say: `照看：${Object.entries(levels(t)).map(([k, l]) => l[0] + amount(k, c[k], t)).join('，')}` },
      { id: 'play', label: '一起玩', icon: 'ball', tray: 'play' },
      { id: 'arrange', label: '布置', icon: 'nest', say: '布置小窝', cls: glow.includes('dress') || glow.includes('houses') ? 'glow' : '', go: () => home.edit(true) },
      { id: 'memory', label: '回忆', icon: 'memory', tray: 'memory', dot: n.diary || n.guidebook || n.gifts || n.photos, cls: glow.includes('gifts') || glow.includes('album') ? 'glow' : '' },
    ], { label: `摸摸${PETS[i].name}`, short: '摸摸', art: face(i), say: `把${PETS[i].name}抱到跟前摸摸`, go: () => ui.toClose(mine()) });
  }
  // 头一回有别的房子能住：说一句，说出来了才算。老玩家更新后先说“收进回忆”，这句留到下回打开
  let asked = false;
  function moved() {
    if (asked || ui.gated || home.editing || !has.houses || !save.told.moved || save.told.seen.includes(TOLD)) return; asked = true;
    ui.notice.push({ kind: 'fresh', text: '三层都搭好啦，还有四座别的房子可以住。', act: '去看看', seen() { save.told.seen.push(TOLD); ui.persist(); }, async go() { if (here() !== 'rats') await ui.hop('rats'); home.edit(true, 'house'); } });
  }
  function draw() {
    if (ui.view !== 'home' || !home.home) return; has = open(sim);
    if (!ui.gated && !home.editing) { const L = arrivals(sim, has); if (L.length) { glow = L; ui.persist(); $('#floors').classList.toggle('glow', L.includes('floors')); if (L.includes('dress')) ui.notice.push({ kind: 'fresh', text: '瓜子攒够了，可以给小窝换套样子啦。', act: '去看看', go: () => home.edit(true, 'look'), seen: () => sim.did('shop') }); setTimeout(() => { glow = []; $('#floors').classList.remove('glow'); draw(); }, 1000); } }
    moved(); pill(); where(); if (!home.editing) bar(); dock.refresh();
  }
  return { draw, thrown() { if (!thin) { thin = true; dock.refresh(); } }, get has() { return has; } };
}
