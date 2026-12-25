// 页面上所有的壳子。文字和按钮在这里，行为在 ui.js / homeview.js / closeview.js
import { ICONS, portrait, shade } from '../icons.js';
import { PETS } from '../pets.js';
import { LV } from '../home/levels.js';
import { OWN_SAY } from '../sim/copy.js';

// 亲密度的五格。now：正在涨的那一格
export const dots = (b) => `<span class="dots" role="img" aria-label="亲密度 ${b.level}，最高 5">${Array.from({ length: 5 }, (_, k) => `<i${k === b.level ? ' class="now"' : ''} style="--v:${k < b.level ? 1 : k === b.level ? b.progress.toFixed(3) : 0}"></i>`).join('')}</span>`;
export const face = (i) => `<span class="portrait">${portrait(PETS[i], i)}</span>`;
// 下一位的位置：没到只有个剪影和进度，到了就是一只纸箱
const slot = '<button class="pet next" data-next hidden></button>';
export const nextUp = (q) => `<span class="portrait">${q.ready ? ICONS.parcel : shade(!!PETS[q.i].hamster)}</span><span class="say"><b>${q.label}</b><small>${q.text}</small></span><i class="bar" style="--v:${q.progress.toFixed(2)}"></i>`;
const round = (id, icon, label, dot) => `<button class="cream round" id="${id}" title="${label}" aria-label="${label}">${ICONS[icon]}${dot ? '<span class="dot" hidden></span>' : ''}</button>`;
const top = (id, title, balance) => `<div class="shopTop"><h2 id="${id}Title">${title}</h2>${balance ? `<div class="balance">${ICONS.seed}<strong data-seeds></strong><span> 颗瓜子</span></div>` : ''}<button class="shut" aria-label="关闭">${ICONS.close}</button></div>`;

// 特写里能一起做的事，分三行；only 限定大鼠或仓鼠
export const ROWS = [['eat', '吃的'], ['fun', '逗它'], ['care', '照料']];
export const PLAYS = [
  { key: 'feed', name: '嗑葵花籽', icon: 'kernel', row: 'eat' }, { key: 'apple', name: '啃苹果', icon: 'apple', row: 'eat' }, { key: 'berry', name: '吃蓝莓', icon: 'berry', row: 'eat' },
  { key: 'yogurt', name: '舔酸奶', icon: 'yogurt', row: 'eat' }, { key: 'pouch', name: '塞颊囊', icon: 'pouch', only: 'hamster', row: 'eat' }, { key: 'tickle', name: '挠痒痒', icon: 'tickle', only: 'rat', row: 'fun' },
  { key: 'wave', name: '握手', icon: 'paw', row: 'fun' }, { key: 'peek', name: '躲猫猫', icon: 'peek', row: 'fun' }, { key: 'stand', name: '站起来', icon: 'stand', row: 'fun' },
  { key: 'wash', name: '洗脸', icon: 'wash', row: 'care' }, { key: 'scale', name: '称体重', icon: 'scale', row: 'care' }, { key: 'sleep', name: '哄睡', icon: 'moon', row: 'care' },
  { key: 'shake', name: '抖垫子', icon: 'tidy', row: 'care' },
];
export const TOOLS = [
  { key: 'treat', name: '零食', label: '撒零食', icon: 'kernel', say: '点一下地面，撒一颗' },
  { key: 'toy', name: '逗逗棒', label: '拿逗逗棒陪它们玩', icon: 'wand', say: '在窝里慢慢拖，它们会追' },
  { key: 'paper', name: '纸巾', label: '撒点纸巾', icon: 'tissue', say: '点一下地面，看谁搬回家' },
  { key: 'car', name: '小车', label: '叫一只来开小木车', icon: 'car' },
  { key: 'call', name: '叫叫', label: '轻轻叫一声，喊大家过来', icon: 'shout' },
];

// 特写里挑谁的那一排：大鼠（后接回来的跟着大鼠）、虚线、仓鼠。接了新的、改了名字就重画
export const petRow = () => PETS.map((p, i) => i).sort((a, b) => !!PETS[a].hamster - !!PETS[b].hamster || a - b).map((i, k, L) => `
      <button class="pet${k && PETS[i].hamster && !PETS[L[k - 1]].hamster ? ' apart' : ''}" data-pet="${i}" aria-label="${PETS[i].name}，${PETS[i].type}，喜欢${PETS[i].cue}">${face(i)}<b>${PETS[i].name}</b><span class="chosen">${ICONS.heart}</span></button>`).join('');
export const markup = () => `
  <header>
    <div class="title">
      <div class="pill cream"><button id="today" aria-haspopup="dialog"></button><i></i><button id="purse" aria-label="瓜子">${ICONS.seed}<b data-seeds></b><span class="sr">颗瓜子</span></button></div>
      <h1><span id="name"></span><span id="kind"></span></h1>
      <div class="tie"><span id="bond" class="cream"></span><span class="cream purse" title="瓜子">${ICONS.seed}<b data-seeds></b><span class="sr">颗瓜子</span></span></div>
      <span id="secret" aria-live="polite"></span>
    </div>
    <div class="switches">
      <button class="cream round" id="camera" title="拍照" aria-label="拍照" hidden>${ICONS.camera}</button>${round('settings', 'gear', '设置')}
    </div>
  </header>
  <div id="word" role="status"></div>
  <div id="note" class="cream" role="status"></div>
  <div id="guide" class="paper" hidden><span></span><button data-g="ok">知道了</button><button data-g="skip" class="quiet">不用教了</button></div>
  <div id="tip" aria-hidden="true"></div>
  <span id="spot" aria-hidden="true" hidden></span>
  <span id="tag" aria-hidden="true" hidden></span>

  <div id="wants"><button class="want" hidden></button><button class="want" hidden></button></div>

  <section id="fresh" class="paper" aria-label="新来的" hidden></section>

  <div id="where">
    <div id="place"></div>
    <nav id="floors" aria-label="看哪层" hidden><button data-lv="all"><b>整栋</b></button>${[...LV, { name: '' }, { name: '' }].map((l, i) => `<button data-lv="${i}"><b>${l.name}</b><small></small></button>`).reverse().join('')}<button id="fold" hidden></button></nav>
    <section id="card" class="paper" aria-label="这只鼠鼠" hidden></section>
    <nav class="row12" aria-label="选一只鼠鼠"><div class="pets">${petRow()}</div>${slot}</nav>
  </div>
  <div id="dock">
    <section class="cloth" hidden><div></div></section>
    <div class="barline"><div class="board" role="toolbar" aria-label="做什么"></div><button class="prime main"></button></div>
  </div>

  <h2 id="yard" hidden><span></span></h2>

  <dialog id="careBox" class="sheet" aria-labelledby="careBoxTitle">${top('careBox', '照看一下')}<div class="body"></div></dialog>
  <dialog id="todayBox" class="sheet" aria-labelledby="todayBoxTitle">${top('todayBox', '今天的小事', 1)}<div class="body"></div></dialog>
  <dialog id="diaryBox" class="sheet wide" aria-labelledby="diaryBoxTitle">${top('diaryBox', '日记')}<div class="body"></div></dialog>
  <dialog id="giftsBox" class="sheet wide" aria-labelledby="giftsBoxTitle">${top('giftsBox', '小收藏')}<div class="body"></div></dialog>
  <dialog id="photosBox" class="sheet wide" aria-labelledby="photosBoxTitle">${top('photosBox', '相册')}<div class="body"></div></dialog>
  <dialog id="album" aria-label="图鉴">
    <div class="marks" role="tablist" aria-label="图鉴">${[['pets', '它们'], ['habits', '小知识'], ['care', '怎么养']].map(([k, t]) => `<button role="tab" data-sec="${k}">${t}</button>`).join('')}</div>
    <button class="shut cream round" aria-label="关闭">${ICONS.close}</button>
    <div class="spread" tabindex="-1" role="tabpanel" aria-label="图鉴里的一页"><div class="page l"></div><div class="page r"></div></div>
    <div class="turns"><button class="prev cream" aria-label="上一页">${ICONS.prev}</button><button class="toc cream">目录</button><span class="where" role="status"></span><button class="fwd cream" aria-label="下一页">${ICONS.next}</button></div>
  </dialog>
  <dialog id="pickBox" class="sheet" aria-labelledby="pickBoxTitle">${top('pickBox', OWN_SAY.ask, 1)}
    <div class="look"><div class="slot"><p>${OWN_SAY.wait}</p></div><input id="pickTurn" type="range" aria-label="${OWN_SAY.turn}" min="-125" max="125" step="1" value="0"></div>
    <div class="side"><div class="choose"></div>
      <h3><label for="pickName">${OWN_SAY.name}</label></h3><div class="naming"><input id="pickName" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="1 到 6 个字" aria-describedby="pickBad"><div id="pickNames"></div></div><p id="pickBad" role="status"></p></div>
    <div class="deal"></div>
  </dialog>
  <dialog id="filmsBox" class="sheet" aria-labelledby="filmsBoxTitle">${top('filmsBox', '小剧场')}<div class="body"></div></dialog>
  <dialog id="settingsBox" class="sheet" aria-labelledby="settingsBoxTitle">${top('settingsBox', '设置')}<div class="body"></div></dialog>`;
