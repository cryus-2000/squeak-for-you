// 页面上所有的壳子。文字和按钮在这里，行为在 ui.js / homeview.js / closeview.js
import { ICONS, portrait, shade } from '../icons.js';
import { PETS, HOMES } from '../pets.js';
import { CATS, SCENE } from '../sim/styles.js';
import { LV } from '../home/levels.js';
import { OWN_SAY } from '../sim/copy.js';

// 亲密度的五格。now：正在涨的那一格
export const dots = (b) => `<span class="dots" role="img" aria-label="亲密度 ${b.level}，最高 5">${Array.from({ length: 5 }, (_, k) => `<i${k === b.level ? ' class="now"' : ''} style="--v:${k < b.level ? 1 : k === b.level ? b.progress.toFixed(3) : 0}"></i>`).join('')}</span>`;
export const face = (i) => `<span class="portrait">${portrait(PETS[i], i)}</span>`;
// 下一位的位置：没到只有个剪影和进度，到了就是一只纸箱
const slot = '<button class="pet next" data-next hidden></button>';
export const nextUp = (q) => `<span class="portrait">${q.ready ? ICONS.parcel : shade(!!PETS[q.i].hamster)}</span><span class="say"><b>${q.label}</b><small>${q.text}</small></span><i class="bar" style="--v:${q.progress.toFixed(2)}"></i>`;
// 十二只到齐以后，同一个位置换成“再接一只”
export const oneMore = (left) => `<span class="portrait">${ICONS.parcel}</span><span class="say"><b>${OWN_SAY.label}</b><small>${OWN_SAY.room.replace('{n}', left)}</small></span>`;
const round = (id, icon, label, dot) => `<button class="cream round" id="${id}" title="${label}" aria-label="${label}">${ICONS[icon]}${dot ? '<span class="dot" hidden></span>' : ''}</button>`;
const top = (id, title, balance) => `<div class="shopTop"><h2 id="${id}Title">${title}</h2>${balance ? `<div class="balance">${ICONS.seed}<strong data-seeds></strong> 颗瓜子</div>` : ''}<button class="shut" aria-label="关闭">${ICONS.close}</button></div>`;

// 特写里能一起做的事；only 限定大鼠或仓鼠
export const PLAYS = [
  { key: 'feed', name: '嗑葵花籽', icon: 'kernel' }, { key: 'apple', name: '啃苹果', icon: 'apple' }, { key: 'berry', name: '吃蓝莓', icon: 'berry' },
  { key: 'yogurt', name: '舔酸奶', icon: 'yogurt' }, { key: 'pouch', name: '塞颊囊', icon: 'pouch', only: 'hamster' }, { key: 'tickle', name: '挠痒痒', icon: 'tickle', only: 'rat' },
  { key: 'wave', name: '握手', icon: 'paw' }, { key: 'peek', name: '躲猫猫', icon: 'peek' }, { key: 'stand', name: '站起来', icon: 'stand' },
  { key: 'scale', name: '称体重', icon: 'scale' }, { key: 'wash', name: '洗脸', icon: 'wash' }, { key: 'sleep', name: '哄睡', icon: 'moon' },
  { key: 'shake', name: '抖垫子', icon: 'tidy' },
];
export const TOOLS = [
  { key: 'treat', name: '零食', label: '撒零食', icon: 'kernel', say: '点一下地面，放一颗。' },
  { key: 'toy', name: '逗逗棒', label: '拿逗逗棒陪它们玩', icon: 'wand', say: '在窝里慢慢拖，它们会追。' },
  { key: 'paper', name: '纸巾', label: '撒点纸巾', icon: 'tissue', say: '点一下地面，撒几条，看谁搬回家。' },
  { key: 'call', name: '叫叫', label: '轻轻叫一声，喊大家过来', icon: 'shout' },
];

// 特写底下那一排：大鼠（后接回来的跟着大鼠）、虚线、仓鼠。接了新的、改了名字就重画
export const petRow = () => PETS.map((p, i) => i).sort((a, b) => !!PETS[a].hamster - !!PETS[b].hamster || a - b).map((i, k, L) => `
      <button class="pet${k && PETS[i].hamster && !PETS[L[k - 1]].hamster ? ' apart' : ''}" data-pet="${i}" aria-label="${PETS[i].name}，${PETS[i].type}，喜欢${PETS[i].cue}">${face(i)}<b>${PETS[i].name}</b><span class="chosen">${ICONS.heart}</span></button>`).join('');
export const markup = () => `
  <header>
    <button class="cream" id="back" aria-label="放回窝里">${ICONS.home}<b>放回窝里</b></button>
    <div class="title">
      <h1><span id="name"></span><span id="kind"></span></h1>
      <div class="pills">
        <button id="care" class="cream" aria-haspopup="dialog"></button>
        <span class="cream purse" title="瓜子">${ICONS.seed}<b data-seeds></b><span class="sr">颗瓜子</span></span>
      </div>
      <div class="tie at-close"><span id="bond" class="cream"></span><span class="cream purse" title="瓜子">${ICONS.seed}<b data-seeds></b><span class="sr">颗瓜子</span></span></div>
      <span id="secret" aria-live="polite"></span>
    </div>
    <div class="switches at-home">
      ${round('today', 'note', '今天的小事', 1)}${round('diary', 'book', '日记', 1)}${round('guidebook', 'album', '图鉴', 1)}${round('gifts', 'tin', '小收藏', 1)}${round('settings', 'gear', '设置')}
    </div>
    <div class="switches at-close">
      ${round('lamp', 'light', '切换到夜晚')}${round('music', 'music', '关闭音乐')}${round('mute', 'sound', '关闭音效')}
    </div>
  </header>
  <div id="word" role="status"></div>
  <div id="note" class="cream" role="status"></div>
  <div id="tip" aria-hidden="true"></div>
  <span id="spot" aria-hidden="true" hidden></span>
  <span id="tag" aria-hidden="true" hidden></span>

  <section id="card" class="paper" aria-label="这只鼠鼠" hidden></section>
  <section id="fresh" class="paper" aria-label="新来的" hidden></section>

  <nav id="floors" aria-label="看哪层" hidden><button data-lv="all"><b>整栋</b></button>${LV.map((l, i) => `<button data-lv="${i}"><b>${l.name}</b><small></small></button>`).reverse().join('')}</nav>

  <footer id="homeBar">
    <nav class="homes" aria-label="去谁家看看">${HOMES.map((h) => `
      <button class="pet" data-home="${h.key}" aria-label="${h.name}">${face(h.solo ? h.pets[0] : 5)}<b>${h.solo ? PETS[h.pets[0]].name : h.name}</b></button>`).join('')}${slot}
    </nav>
    <div class="middle">
      <div id="guide" class="paper" hidden><span></span><button data-g="ok">知道了</button><button data-g="skip" class="quiet">不用教了</button></div>
      <div id="snacks" class="cream" role="group" aria-label="撒哪种" hidden></div>
      <nav class="tools" aria-label="手里拿着">${TOOLS.map((t) => `
        <button class="pet" data-tool="${t.key}" ${t.key === 'call' ? '' : 'aria-pressed="false" '}title="${t.label}" aria-label="${t.label}">${ICONS[t.icon]}<b>${t.name}</b></button>`).join('')}
      </nav>
    </div>
    <div class="extras"><button id="arrange" class="cream big" aria-label="布置小窝">${ICONS.nest}<span>布置</span></button><button id="pet" class="big main"></button></div>
  </footer>

  <section id="yard" aria-label="布置小窝" hidden>
    <div class="line paper"><i id="yardFace" aria-hidden="true"></i><span id="yardSay" role="status"></span>
      <button id="buy" hidden></button>
      <button id="fold" hidden></button>
      <button id="turn" hidden>${ICONS.turn}转一下</button>
      <button id="lift" hidden></button><button id="lower" hidden></button>
      <button id="stow" hidden>${ICONS.cupboard}收起来</button>
    </div>
    <div class="shelf paper">
      <div class="shelfTop">
        <div class="tabs" role="tablist" aria-label="货架">${CATS.map((c) => `<button role="tab" data-shelf="${c.key}">${c.name}</button>`).join('')}</div>
        <div id="drill" hidden><button aria-label="回到货架">${ICONS.prev}<b></b></button></div>
        <span class="balance">${ICONS.seed}<strong data-seeds></strong></span>
        <button id="undo" disabled aria-label="退回一步" title="退回一步">${ICONS.reset}<span>退回</span></button>
        <button id="mix" title="用已经有的随手搭一身">${ICONS.dice}<span>随手一搭</span></button>
        <button id="tidy" title="帮我找位置摆">${ICONS.tidy}<span>帮我摆</span></button>
        <button id="done">${ICONS.check}摆好了</button>
      </div>
      <div id="goods" role="tabpanel" aria-label="能摆的东西"></div>
    </div>
  </section>

  <footer id="closeBar">
    <div class="cream viewpoint">
      <label for="view">转一转</label>
      <input id="view" type="range" aria-label="视角" min="-125" max="125" step="1" value="0">
      <button id="resetView" title="视角回正" aria-label="视角回正">${ICONS.reset}</button>
    </div>
    <nav class="row12" aria-label="选一只鼠鼠"><div class="pets">${petRow()}</div>${slot}
    </nav>
    <div class="extras">
      <button id="play" class="cream big" aria-haspopup="dialog">${ICONS.paw}陪它玩</button>
      <button id="nest" class="cream big" aria-haspopup="dialog">${ICONS.nest}布置<span class="dot" hidden></span></button>
    </div>
  </footer>

  <dialog id="playBox" class="sheet" aria-labelledby="playBoxTitle">
    ${top('playBox', '陪它玩')}
    <div class="goods games">${PLAYS.map((p) => `<button data-action="${p.key}">${ICONS[p.icon]}<b>${p.name}</b><small hidden></small></button>`).join('')}</div>
    <div class="playHelp"></div>
  </dialog>
  <dialog id="shop" class="sheet deck" aria-labelledby="shopTitle">
    ${top('shop', '布置特写', 1)}
    <div class="tabs" role="tablist" aria-label="布置哪样"><button role="tab" data-slot="set">换一套</button>${Object.entries(SCENE).map(([k, v]) => `<button role="tab" data-slot="${k}">${v.name}</button>`).join('')}</div>
    <div class="goods rack"></div>
    <div class="shopBottom"><div class="shopHelp" role="status"></div><button id="sceneUndo" disabled aria-label="退回一步" title="退回一步">${ICONS.reset}</button><button id="sceneMix">${ICONS.dice}随手一搭</button><button id="confirm" hidden></button></div>
  </dialog>
  <dialog id="careBox" class="sheet" aria-labelledby="careBoxTitle">${top('careBox', '照看一下')}<div class="body"></div></dialog>
  <dialog id="todayBox" class="sheet" aria-labelledby="todayBoxTitle">${top('todayBox', '今天的小事', 1)}<div class="body"></div></dialog>
  <dialog id="diaryBox" class="sheet wide" aria-labelledby="diaryBoxTitle">${top('diaryBox', '日记')}<div class="body"></div></dialog>
  <dialog id="giftsBox" class="sheet wide" aria-labelledby="giftsBoxTitle">${top('giftsBox', '小收藏')}<div class="body"></div></dialog>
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
  <dialog id="settingsBox" class="sheet" aria-labelledby="settingsBoxTitle">${top('settingsBox', '设置')}<div class="body"></div></dialog>`;
