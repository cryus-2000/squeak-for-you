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
  chocHood: { spot: '巧克力色的头巾一直盖到肩膀，背上拖一条细带子，其余是白的。', text: ['头巾这种花纹，头、脖子、肩膀连成一整片颜色，再沿着背脊拖一条到尾巴，身子两边是白的。'] },
  blackVari: { spot: '头是黑的，身上散着大大小小的黑花，肚皮白。', text: ['碎花跟头巾有点像，只是背上没有那条带子，换成一块一块的花斑，每只都不一样。'] },
  chocDots: { spot: '一身白底，到处是巧克力色的斑点。', text: ['斑点鼠的花斑边上毛毛糙糙的，撒得满身都是，跟斑点狗一个意思。'] },
  mink: { spot: '一身灰棕，肚皮浅一点，黑眼睛。', text: ['水貂色是不深不浅的灰棕，好的会泛一点蓝光。', '它跟丁香灰看着很像，管颜色的却不是同一个基因。'] },
  champagne: { spot: '很浅的暖米色，肚皮奶白，眼睛是深红的。', text: ['香槟色是黑鼠的底子，因为一个让眼睛变红的基因，颜色才淡成这样，所以它天生红眼睛。'] },
  husky: { spot: '灰毛里掺着白，脸中间一道宽宽的白。', text: ['这种花色小时候颜色实，资料上说每换一回毛就浅一点，老了能白掉大半。', '它怎么遗传的，鼠友会自己的几页资料说法也不一样，先不下结论。'] },
  lilac: { spot: '鸽子灰里带一点粉棕，肚皮和爪子是白的。', text: ['丁香灰是鸽子灰掺一点棕，眼睛可以是黑的，也可以是深红的。'] },
  beigeCap: { spot: '只有头上一顶米褐色的小帽子，脖子往后全是白的。', text: ['帽子鼠只有头上有颜色，到耳朵后面就停，不往肩膀走。', '米褐色可以看成是深红眼睛的黑鼠，颜色淡了一大截。'] },
};
for (const k in COATS) COATS[k].name = LOOKS[k].name;
export const EARS = {
  top: { name: '立耳', spot: '耳朵立在头顶。', text: '立耳就是大鼠最常见的耳朵，长在头顶两边。', shape: { ears: [0.53, 1.21, 1.075, 0.36, 1.07, 1.05], back: [1, 0.985, 1], dumbo: false } },
  dumbo: { name: '飞象耳', spot: '耳朵又大又圆，长在脸两边。', text: '飞象耳长得低，又大又圆，从头顶往下看，脑袋像个三角形。爸妈都带着才生得出来。', shape: { ears: [0.635, 1.045, 1.115, 1.03, 1.4, 1.16], back: [1.05, 0.985, 0.975], dumbo: true } },
};
export const FURS = {
  plain: { name: '短毛', say: '短，贴身，有光', spot: '毛短短的，贴着身子。', text: '短毛最好打理，它自己天天梳，不用给它洗澡。' },
  rex: { name: '卷毛', say: '小卷，胡子也弯', spot: '毛打着小卷，胡子也是弯的。', text: '卷毛的胡子天生是弯的，不是烧着了。卷里容易挂木屑，不碍事。' },
  satin: { name: '缎毛', say: '更长更顺，带一点光', spot: '毛长一点，灯下带点光。', text: '缎毛比普通毛细，所以看着又长又薄，还反光。胡子常带一点波浪。' },
};
// —— 脾气 ——  likes 是在窝里真的会多做什么（和 pets.js 一个意思）
export const MOODS = {
  play: {
    name: '贪玩', say: '爱找伙伴打闹，也爱跑轮', trait: '一刻也不想闲着，见谁都想扑一下', call: '吱吱！', tempo: 1, food: 'corn', gives: ['bell', 'puzzle', 'coin'],
    likes: { explore: 1.2, wheel: 1.3, nest: 0.4, groomOther: 0.4, climb: 1.1, dig: 0.8, play: 2.2, sleep: 0.8 },
    arrive: '纸箱一开就冲出来了，绕着跑轮转了两圈。', scale: '它跳上去又跳下来，第三回才称上。',
    know: { food: '玉米粒叼着跑，跑累了才吃', habit: ['wheel', 3, '跑轮转起来就不想停'], lv: ['追到一半会回头，看你有没有在看', '打闹打输了会跑到你跟前来歇着'] },
    own: { play: ['@绕到{b}背后，扑上去就跑，等着{b}来追。', '@被{b}按倒了，脚还在蹬，看得出还想再来一回。'], wheel: ['@跑轮子跑得垫料都飞起来了。'], toy: ['@叼住逗逗棒不放，被拖着滑了一小段。'], petted: ['@让你摸了一会儿，屁股先坐不住了。'], treat: ['@叼着{food}先跑了半圈，才想起来要吃。'] },
    close: ['@玩到一半跑过来让你摸两下，又跑回去接着玩。', '@叼着逗逗棒上掉的一小根毛来找你，放下，退后两步等着。', '@在你跟前趴下了，难得一动不动，尾巴尖还在晃。'],
  },
  cuddle: {
    name: '黏伙伴', say: '爱给别的鼠理毛，爱凑在一起', trait: '看见谁毛乱了就要去舔两口', call: '吱～', tempo: 1, food: 'yogurt', gives: ['ribbon', 'petal', 'fluff'],
    likes: { explore: 0.7, wheel: 0.3, nest: 0.9, groomOther: 2.4, climb: 0.6, dig: 0.3, play: 0.5, wash: 1.6 },
    arrive: '出了纸箱先挨个闻一遍，闻完就挨着坐下了。', scale: '它坐在秤上，还在找刚才那只伙伴。',
    know: { food: '酸奶溶豆舔得干干净净，爪子缝也不放过', habit: ['groom', 3, '一天到晚给别的鼠舔耳朵'], lv: ['摸它的时候，它会反过来舔你的手指', '把你也算进要理毛的那一群里了'] },
    own: { groom: ['@给{b}从耳朵舔到后脖子，{b}换了个方向，它也跟着换。', '@今天又给{b}理毛，舔完退后一步看了看。'], huddle: ['{list}挤成一堆，@把下巴搁在别人背上。'], greet: ['@跟{b}碰了碰鼻子，顺便给它舔了一下脸。'], petted: ['摸着@，它扭过头舔了舔你的手指。'], sleep: ['@等别的鼠都躺下了，才找了条缝挤进去。'] },
    close: ['@舔了你的指尖，舔得很认真，跟舔{伙伴}一个样。', '@让你摸着，自己把眼睛闭上了，嘴还在一下一下地舔空气。', '@摸完不走，趴在你手边，一只爪子搭在你手指上。'],
  },
  tidy: {
    name: '爱收拾窝', say: '爱叼纸条垫窝，爱刨垫料', trait: '窝里哪条纸巾歪了它都要管', call: '吱', tempo: 1, food: 'seed', gives: ['tissue', 'yarn', 'button'],
    likes: { explore: 0.8, wheel: 0.4, nest: 2.4, groomOther: 0.9, climb: 0.6, dig: 2, play: 0.6 },
    arrive: '到家先看了看睡的地方，叼起一条纸就开始铺。', scale: '它把秤盘上的一根木屑捡走了。',
    know: { food: '葵花籽壳吃完会推到一边', habit: ['nest', 3, '叼纸条垫窝，一趟接一趟'], lv: ['铺好的窝谁踩乱了，它会重新铺一遍', '肯让你看它正在铺的窝，不拿背挡着了'] },
    own: { nest: ['@叼着一条纸从头走到尾，路上掉了，又回去捡。', '@把纸条塞进窝里，倒退两步，又往里推了推。'], dig: ['@把垫料刨成一个坑，再把坑边拍平。'], treat: ['@吃完{food}，把掉下来的渣也收拾了。'], sleep: ['@躺下之前，把窝边的纸条又理了一遍。'], petted: ['摸@的时候，它嘴里还叼着半条纸。'] },
    close: ['@叼着纸条路过，看见你，放下，先让你摸。', '@把一小条纸推到你手边，大概觉得你这儿也该垫一垫。', '@铺好窝没躺进去，先过来找你，摸够了才回去睡。'],
  },
  dig: {
    name: '爱钻爱刨', say: '爱钻木洞，爱刨垫料，到处转', trait: '有洞必钻，没洞就自己刨一个', call: '吱？', tempo: 1, food: 'berry', gives: ['pebble', 'cone', 'grain'],
    likes: { explore: 2, wheel: 0.8, nest: 0.5, groomOther: 0.5, climb: 2, dig: 1.2, play: 1 },
    arrive: '纸箱没等全开就从缝里挤出来，直奔隧道去了。', scale: '它把秤底下也闻了一遍，想知道有没有洞。',
    know: { food: '蓝莓要滚两下才下嘴', habit: ['tunnel', 3, '隧道一天要钻好几回'], lv: ['身上总沾着木屑，你帮它摘，它不躲', '钻出来第一眼先找你在哪儿'] },
    own: { tunnel: ['@从隧道这头进，那头出，绕回来又进了一遍。', '@在隧道里转不过身，倒着退出来的。'], dig: ['@刨垫料刨得只看得见屁股。', '@刨到底了，拍拍爪子，换个地方接着刨。'], hide: ['@钻进纸箱就不见了，过一会儿从另一边探出头。'], petted: ['@背上全是木屑，摸一下掉一把。'], treat: ['@带着{food}钻进洞里吃去了。'] },
    close: ['@从洞里探出半个头，看见是你，整只都出来了。', '@钻到你手底下，拱了拱，把这儿也当成一个洞。', '@今天哪儿都没钻，就在你跟前趴着，趴了挺久。'],
  },
  slow: {
    name: '慢性子', say: '走得慢，常在窝边待着', trait: '做什么都不急，先坐一会儿再说', call: '吱…', tempo: 0.85, food: 'berry', gives: ['clip', 'seashell', 'cap'],
    likes: { explore: 0.45, wheel: 0.1, nest: 1.2, groomOther: 0.9, climb: 0.4, dig: 0.3, play: 0.35, sleep: 2 },
    arrive: '纸箱开了好一会儿，才慢慢迈出一只脚。', scale: '它坐上去就不动了，是称得最顺的一回。',
    know: { food: '一颗蓝莓能吃上半天', habit: ['eat', 5, '在粮碗边一坐就是好久'], lv: ['叫它要等一等，它会来的，只是慢', '走得那么慢，是一路朝着你走的'] },
    own: { eat: ['@坐在碗边慢慢嚼，别的鼠来了又走，它还是第一颗。'], play: ['{b}来扑@，@坐着没动，{b}自己走开了。'], treat: ['@等{food}停稳了，才走过去捡。'], wake: ['@醒了，坐了一会儿，又坐了一会儿。'], petted: ['摸着@，它慢慢往下趴，趴到底花了好半天。'], greet: ['@跟{b}碰鼻子，碰上就忘了挪开。'] },
    close: ['@慢慢走过来，走到你跟前坐下，歇了口气。', '@让你摸着，头一点一点低下去，最后搁在你手上。', '@看见你来，站起来了。对它来说，这已经算跑过来了。'],
  },
};
// —— 最喜欢被摸哪儿 ——  到家那天定下来。在身上的哪一块写在 close/closeup.js 的 SPOTS 里
export const SPOTS = {
  ear: { cue: '揉耳后', hint: '揉揉耳朵后面', like: '揉它耳朵后面，头会一点点歪过来' },
  back: { cue: '顺背脊', hint: '顺着背脊摸', like: '顺着背脊摸，它会把背拱起来等下一下' },
  rump: { cue: '挠屁股', hint: '挠挠屁股上面', like: '挠屁股上面那块，它会踮起后脚' },
  pit: { cue: '挠腋下', hint: '挠挠前腿后面', like: '挠前腿后面，它会把胳膊抬起来一点' },
  whisker: { cue: '揉胡须根', hint: '揉揉胡子根', like: '揉胡子根，它的脸会鼓起来' },
  eye: { cue: '摸眼角', hint: '轻轻摸摸眼角', like: '轻轻摸眼角，它马上就眯上眼睛' },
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
    OWN[i] = Object.fromEntries(Object.entries(m.own).map(([q, a]) => [q, a.map(say)]));
    CLOSE[i] = m.close.map((t, q) => [q + 3, say(t)]);
    LIKES[i] = [['fav', 25, SPOTS[o.spot].like], [m.food, 3, m.know.food], m.know.habit, ['lv', 3, m.know.lv[0]], ['lv', 5, m.know.lv[1]]];
    FACTS[i] = { spot: `${c.spot}${e.spot}${f.spot}`, text: [...c.text, e.text, f.text, '花色、耳朵、毛型是分开遗传的，所以能凑在一只身上。脾气跟这些没关系，一只一个样。'] };
    WEIGHTS[i] = [305, 290, 320][k]; FAVOURITE[i] = m.food; SCALE.own[i] = m.scale; ARRIVE[i] = [`${p.type}大鼠`, m.arrive];
    for (const g of GIFTS) if (m.gives.includes(g.key)) g.from.push(i);
  });
}
