// 玩家自己接回家的大鼠：编号 12 13 14，资料都从存档里的 own 来。
// 登记（enroll）就是把它们接在 PETS 和各张“一只一份”的表后面，别处照样按编号查。
import { CORE, HOMES, PETS } from './pets.js';
import { LOOKS } from './looks.js';
import { ARRIVE, CLOSE, LIKES, OWN, SCALE } from './sim/copy.js';
import { FAVOURITE, GIFTS, WEIGHTS } from './sim/goods.js';
import { FACTS } from './sim/guide.js';

export const OWN_MAX = 3, PRICE = [60, 90, 120], NAME_MAX = 6;
// 下面几张表里的 key 都进存档，只能加，不能改。@ 换成它的名字
// —— 花色 ——  画法在 looks.js。spot 图鉴里“怎么认”，text 资料（出处在 guide.js 的 SOURCES）
export const COATS = {
  chocHood: { spot: '巧克力色的头巾一直盖到肩膀，背上再拖一条细带子，其余是白的。', text: ['头巾这种花纹，是头、脖子、肩膀连成一整片颜色，再沿着背脊拖一条到尾巴，身子两边留白。'] },
  blackVari: { spot: '头是黑的，身上散着大大小小的黑花，肚皮白。', text: ['碎花跟头巾有点像，只是背上没有那条带子，换成一块一块的花斑，每只都不一样。'] },
  chocDots: { spot: '一身白底，到处是巧克力色的斑点。', text: ['斑点鼠的花斑边缘毛毛糙糙的，撒得满身都是，跟斑点狗有点像。'] },
  mink: { spot: '一身灰棕，肚皮浅一点，黑眼睛。', text: ['水貂色是不深不浅的灰棕，好的会泛一点蓝光。', '它跟丁香灰看着很像，不过管颜色的是两个不同的基因。'] },
  champagne: { spot: '很浅的暖米色，肚皮奶白，眼睛是深红的。', text: ['香槟色的底子是黑鼠。有个基因让眼睛变红，也让毛色淡成这样，所以它天生红眼睛。'] },
  husky: { spot: '灰毛里掺着白，脸中间一道宽宽的白。', text: ['这种花色小时候颜色很实，资料上说每换一回毛就浅一点，老了能白掉大半。', '它是怎么遗传的，鼠友会自己的几页资料说法都不一样，先不下结论。'] },
  lilac: { spot: '鸽子灰里带一点粉棕，肚皮和爪子是白的。', text: ['丁香灰是鸽子灰掺一点棕，眼睛可以是黑的，也可以是深红的。'] },
  beigeCap: { spot: '只有头上一顶米褐色的小帽子，脖子往后全是白的。', text: ['帽子鼠只有头上有颜色，到耳朵后面就停了，不会盖到肩膀。', '米褐色可以看成是深红眼睛的黑鼠，颜色淡了一大截。'] },
};
for (const k in COATS) COATS[k].name = LOOKS[k].name;
export const EARS = {
  top: { name: '立耳', spot: '耳朵立在头顶。', text: '立耳就是大鼠最常见的耳朵，长在头顶两边。', shape: { ears: [0.53, 1.21, 1.075, 0.36, 1.07, 1.05], back: [1, 0.985, 1], dumbo: false } },
  dumbo: { name: '飞象耳', spot: '耳朵又大又圆，长在脸两边。', text: '飞象耳长得低，又大又圆，从头顶往下看，脑袋像个三角形。爸妈都带着这个基因才生得出来。', shape: { ears: [0.635, 1.045, 1.115, 1.03, 1.4, 1.16], back: [1.05, 0.985, 0.975], dumbo: true } },
};
export const FURS = {
  plain: { name: '短毛', say: '短，贴身，有光', spot: '毛短短的，贴着身子。', text: '短毛最好打理，它天天自己梳，不用给它洗澡。' },
  rex: { name: '卷毛', say: '小卷，胡子也弯', spot: '毛打着小卷，胡子也是弯的。', text: '卷毛的胡子天生是弯的，不是烧着了。卷里容易挂木屑，不碍事。' },
  satin: { name: '缎毛', say: '更长更顺，带一点光', spot: '毛长一点，灯下带点光。', text: '缎毛比普通毛细，所以看着又长又薄，还反光。胡子常带一点波浪。' },
};
// —— 脾气 ——  likes 是在窝里真的会多做什么（和 pets.js 一个意思）
export const MOODS = {
  play: {
    name: '贪玩', say: '爱找伙伴打闹，也爱跑轮', trait: '一刻也闲不住，见谁都想扑一下', call: '吱吱！', tempo: 1, food: 'corn', gives: ['bell', 'puzzle', 'coin'],
    likes: { explore: 1.2, wheel: 1.3, nest: 0.4, groomOther: 0.4, climb: 1.1, dig: 0.8, play: 2.2, sleep: 0.8 },
    arrive: '纸箱一开就冲出来了，先绕着跑轮转了两圈。', scale: '跳上去又跳下来，第三回才称上。',
    know: { food: '玉米粒先叼着跑，跑累了才吃', habit: ['wheel', 3, '上了跑轮就不想下来'], lv: ['追到一半会回头，看看你在不在看它', '打闹打输了，会跑到你跟前歇着'] },
    own: { play: [['pounceMe', '@冲着{b}就扑上去了，一刻都等不了。'], ['pinIt', '@被{b}按倒了，脚还在蹬。没输没输，再来一回！']], wheel: ['@在跑轮上越跑越快，我们喊它慢点，它没空听。'], toy: ['@咬住逗逗棒不松口，我们一拉，整只跟着滑过来了。'], petted: ['你才摸了一会儿，@的屁股就坐不住了。'], treat: ['@叼着{food}跑了半圈，才想起来这是吃的。'] },
    close: ['@玩到一半，跑过来让你摸两下，又回去接着玩。', '@把逗逗棒上掉的一小根毛叼来给你，退后两步，等你陪它玩。', '@难得在你跟前趴着不动，就剩尾巴尖还在晃。'],
  },
  cuddle: {
    name: '黏伙伴', say: '爱给别的鼠理毛，爱凑在一起', trait: '看见谁的毛乱了，就要过去舔两口', call: '吱～', tempo: 1, food: 'yogurt', gives: ['ribbon', 'petal', 'fluff'],
    likes: { explore: 0.7, wheel: 0.3, nest: 0.9, groomOther: 2.4, climb: 0.6, dig: 0.3, play: 0.5, wash: 1.6 },
    arrive: '出了纸箱先跟大家挨个闻一遍，闻完就挨着坐下了。', scale: '坐在秤上还扭着头，在找它的伙伴。',
    know: { food: '酸奶溶豆吃完，爪子缝也要舔干净', habit: ['groom', 3, '从早到晚都在给伙伴舔耳朵'], lv: ['你摸它，它会反过来舔你的手指', '要理毛的伙伴里，你也算一个'] },
    own: { groom: ['@给{b}从耳朵舔到后脖子，{b}转到哪边，它跟到哪边。', '{b}的毛被@理好啦，我们看看，还挺整齐。'], huddle: ['{list}挤成一堆，@的下巴搁在别人背上。我们小声点，让它们睡。'], greet: ['@跟{b}碰了碰鼻子，顺便帮它擦了把脸。'], petted: ['你摸着@，它扭过头来舔了舔你的手指。'], sleep: ['@睡觉也要贴着伙伴，有条缝就挤进去。'] },
    close: ['@认认真真舔了你的指尖，跟舔{伙伴}的时候一个样。', '你摸着@，它闭上眼睛，嘴还在一下一下地舔空气。', '你摸完了，@还不走，趴在旁边，一只爪子搭着你的手指。'],
  },
  tidy: {
    name: '爱收拾窝', say: '爱叼纸条垫窝，爱刨垫料', trait: '窝里哪条纸巾歪了，它都要去摆正', call: '吱', tempo: 1, food: 'seed', gives: ['tissue', 'yarn', 'button'],
    likes: { explore: 0.8, wheel: 0.4, nest: 2.4, groomOther: 0.9, climb: 0.6, dig: 2, play: 0.6 },
    arrive: '到家先看了看睡的地方，叼起一条纸就铺上了。', scale: '称完顺手把秤盘上的一根木屑捡走了。',
    know: { food: '吃完葵花籽，壳会推到一边放好', habit: ['nest', 3, '叼纸条垫窝，来来回回跑好多趟'], lv: ['铺好的窝被踩乱了，它就重新铺一遍', '正在铺的窝肯让你看，不拿背挡着了'] },
    own: { nest: ['@叼着的纸条半路掉了，它又回去捡。不着急，我们等它。', '@把纸条塞进窝里，退后两步看看，又往里推了推。'], dig: ['@刨了个坑，还把坑边拍得平平的。'], treat: ['@吃完{food}，掉的渣也收拾干净了，我们都不用扫。'], sleep: ['@躺下又爬起来，还有一条纸没摆正呢。'], petted: ['你摸着@，它嘴里还叼着半条纸，等会儿还要接着铺。'] },
    close: ['@叼着纸条路过，看见是你，活先放一放，让你摸。', '@把一小条纸推到你手边，给你这儿也垫一垫。', '@铺好窝先来找你，让你摸够了才回去睡。'],
  },
  dig: {
    name: '爱钻爱刨', say: '爱钻木洞，爱刨垫料，到处转', trait: '见洞就钻，没有洞就自己刨一个', call: '吱？', tempo: 1, food: 'berry', gives: ['pebble', 'cone', 'grain'],
    likes: { explore: 2, wheel: 0.8, nest: 0.5, groomOther: 0.5, climb: 2, dig: 1.2, play: 1 },
    arrive: '纸箱才开一条缝就挤出来了，直奔隧道。', scale: '它把秤底下也闻了一遍，看看有没有洞。',
    know: { food: '蓝莓要先滚两下才下嘴', habit: ['tunnel', 3, '隧道一天要钻上好几回'], lv: ['身上老沾着木屑，你帮它摘，它不躲', '从洞里钻出来，先看看你在哪儿'] },
    own: { tunnel: ['@钻隧道钻上瘾了，刚出来又进去了。我们猜它从哪头出来。', '@在隧道里转不过身，最后是屁股先出来的。'], dig: ['@埋头刨垫料，我们只看得见它的屁股。', '@这儿刨到底了，拍拍爪子，换个地方再来。'], hide: ['@钻进{where}就没影了，过一会儿才探出头来。'], petted: ['@一背的木屑，你摸一下就掉一把。'], treat: ['@带着{food}找地方躲起来吃，我们不跟过去。'] },
    close: ['@从洞里探出半个头，一看是你，整只都钻出来了。', '@钻到你手底下拱了拱，把这儿也当成洞了。', '@今天没去钻洞，在你跟前趴了挺久。'],
  },
  slow: {
    name: '慢性子', say: '走得慢，常在窝边待着', trait: '干什么都不急，先坐一会儿再说', call: '吱…', tempo: 0.85, food: 'berry', gives: ['clip', 'seashell', 'cap'],
    likes: { explore: 0.45, wheel: 0.1, nest: 1.2, groomOther: 0.9, climb: 0.4, dig: 0.3, play: 0.35, sleep: 2 },
    arrive: '纸箱开了好一会儿，它才慢慢迈出一只脚。', scale: '它坐上去就不动了，称起来真省事。',
    know: { food: '一颗蓝莓，它能吃上半天', habit: ['eat', 5, '往粮碗边一坐，就是好久'], lv: ['叫它要等一等，它会来，就是慢', '走得那么慢，每一步都是朝你来的'] },
    own: { eat: ['@坐在碗边慢慢嚼，别人都吃完了，它还是第一颗。我们不催它。'], play: ['@陪{b}闹了一小会儿，已经很给面子了。'], treat: ['{food}滚到哪儿算哪儿，@等它停稳了才过去捡。'], wake: ['@醒了，先坐一会儿。我们也陪它坐一会儿。'], petted: ['你摸着@，它慢慢往下趴，趴到底花了好半天。'], greet: ['@跟{b}碰了碰鼻子，碰上就忘了挪开。'] },
    close: ['@慢慢走到你跟前，坐下，歇了口气。', '你摸着@，它的头一点一点低下去，最后搁在你手上。', '@看见你来就站起来了。对它来说，这已经算跑了。'],
  },
};
// —— 最喜欢被摸哪儿 ——  到家那天定下来。在身上的哪一块写在 close/closeup.js 的 SPOTS 里
export const SPOTS = {
  ear: { cue: '揉耳后', hint: '揉揉耳朵后面', like: '揉它耳朵后面，头会慢慢歪过来' },
  back: { cue: '顺背脊', hint: '顺着背脊摸', like: '顺着背脊摸，它会把背拱起来等下一下' },
  rump: { cue: '挠屁股', hint: '挠挠屁股上面', like: '挠屁股上面那块，它会踮起后脚' },
  pit: { cue: '挠腋下', hint: '挠挠前腿后面', like: '挠前腿后面，它会把胳膊抬高一点' },
  whisker: { cue: '揉胡须根', hint: '揉揉胡子根', like: '揉胡子根，它的脸会鼓起来' },
  eye: { cue: '摸眼角', hint: '轻轻摸摸眼角', like: '轻轻摸眼角，它马上就眯起眼睛' },
};
export const NAMES = ['豆沙', '米粒', '芝麻', '桂花', '小满', '南瓜', '阿福', '蛋挞', '山楂', '拿铁', '松子', '棉花', '花卷', '苹果', '饼干', '冬瓜'];
export const TRAITS = { coat: COATS, ear: EARS, fur: FURS, mood: MOODS };
const FIRST = { coat: 'chocHood', ear: 'top', fur: 'plain', mood: 'play' };

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const same = (t) => t.normalize('NFKC').toLowerCase();
export const known = (table, k) => own(table, k);
// 只留字、数字和中间的空格、间隔号。<>&"'{}$、控制字符、零宽和反向排版的都进不来
export function cleanName(v) {
  if (typeof v !== 'string') return '';
  const t = [...v.slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ·]/gu, '').replace(/ +/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : '';
}
export const nameTaken = (t, but = -1) => PETS.some((p, i) => i !== but && same(p.name) === same(t));
export function checkName(v, but) {
  const raw = typeof v === 'string' ? v.trim() : '', name = cleanName(raw);
  if (!raw) return { ok: false, name, why: '还没取名字' };
  if (!name || name !== raw.normalize('NFC').replace(/ +/g, ' ')) return { ok: false, name, why: [...raw].length > NAME_MAX ? `最多 ${NAME_MAX} 个字` : '有的字写不上去，只能用字和数字' };
  if (nameTaken(name, but)) return { ok: false, name, why: `家里已经有一只${name}了` };
  return { ok: true, name, why: '' };
}
// 存档里的一只，逐项回落。付过瓜子的不能没了，所以坏字段补默认的，不丢整只
export function readOwn(value) {
  const plain = (q) => !!q && typeof q === 'object' && !Array.isArray(q);
  const list = Array.isArray(value) ? value.slice(0, OWN_MAX) : [];
  while (list.length && !plain(list[list.length - 1])) list.pop(); // 尾巴上认不出的不算
  const used = new Set(PETS.slice(0, CORE).map((p) => same(p.name))), rows = list.map((q) => (plain(q) ? q : {}));
  // 先把好名字、好地方都占上，再给坏掉的补，不然补的会撞上后面那只的
  const names = rows.map((o) => { const n = cleanName(own(o, 'name') ? o.name : ''); if (!n || used.has(same(n))) return ''; used.add(same(n)); return n; }), spots = new Set(rows.map((o) => o.spot));
  return rows.map((o, k) => {
    let name = names[k]; if (!name) { name = NAMES.find((n) => !used.has(same(n))); used.add(same(name)); }
    let { spot } = o; if (!own(SPOTS, spot)) { spot = Object.keys(SPOTS).find((s) => !spots.has(s)); spots.add(spot); }
    return { name, ...Object.fromEntries(Object.entries(TRAITS).map(([f, t]) => [f, own(t, o[f]) ? o[f] : FIRST[f]])), spot, day: typeof o.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.day) ? o.day : '' };
  });
}
// 写法跟 pets.js 里的一只一样，多一个 look（花色）和 own（自己接的）
export function makePet(o) {
  const L = LOOKS[o.coat], m = MOODS[o.mood], s = SPOTS[o.spot] || SPOTS.ear;
  return {
    name: o.name, type: L.name, look: L, coat: L.coat, ear: L.ear, sleeve: L.sleeve, eye: L.eye || undefined, eyeRim: L.rim, cue: s.cue, hint: s.hint, spot: o.spot || 'ear', call: m.call,
    size: 0.99, scale: 0.98, tempo: m.tempo, eyes: 1.03, jaw: 0xe9dccd, skin: '#e0a498', body: PETS[0].body, home: 'rats', own: true, mood: o.mood, ...EARS[o.ear].shape, curl: o.fur === 'rex', satin: o.fur === 'satin',
    trait: m.trait, likes: { ...m.likes },
  };
}
// 挑的时候给特写看的那只。不占编号：不算住户，不进存档，摸了也不算数
export const DRAFT = 'draft';
export const setDraft = (o) => { PETS[DRAFT] = makePet({ name: '', spot: 'ear', ...o }); };

// 已经在用的那个对象原地改，窝里的鼠拿着的也跟着变
export function enroll(list) {
  const L = [PETS, OWN, CLOSE, LIKES, FACTS, WEIGHTS, FAVOURITE, SCALE.own], n = CORE + list.length;
  for (const a of L) if (a.length > n) a.length = n;
  HOMES[0].pets = HOMES[0].pets.filter((i) => i < CORE); for (const g of GIFTS) g.from = g.from.filter((i) => i < CORE); for (const k of Object.keys(ARRIVE)) if (+k >= CORE) delete ARRIVE[k];
  list.forEach((o, k) => {
    const i = CORE + k, p = makePet(o), m = MOODS[o.mood], c = COATS[o.coat], e = EARS[o.ear], f = FURS[o.fur], say = (t) => t.replaceAll('@', o.name).replaceAll('{伙伴}', PETS[k].name);
    PETS[i] = PETS[i] ? Object.assign(PETS[i], p) : p; HOMES[0].pets.push(i);
    OWN[i] = Object.fromEntries(Object.entries(m.own).map(([q, a]) => [q, a.map((t) => (Array.isArray(t) ? [t[0], say(t[1])] : say(t)))]));
    CLOSE[i] = m.close.map((t, q) => [q + 3, say(t)]);
    LIKES[i] = [['fav', 25, SPOTS[o.spot].like], [m.food, 3, m.know.food], m.know.habit, ['lv', 3, m.know.lv[0]], ['lv', 5, m.know.lv[1]]];
    FACTS[i] = { spot: `${c.spot}${e.spot}${f.spot}`, text: [...c.text, e.text, f.text, '花色、耳朵、毛型是分开遗传的，所以能凑在一只身上。脾气跟这些没关系，一只一个样。'] };
    WEIGHTS[i] = [305, 290, 320][k]; FAVOURITE[i] = m.food; SCALE.own[i] = m.scale; ARRIVE[i] = [`${p.type}大鼠`, m.arrive];
    for (const g of GIFTS) if (m.gives.includes(g.key)) g.from.push(i);
  });
}
