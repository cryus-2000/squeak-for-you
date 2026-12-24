// 每只鼠的性格。纯数据，不碰 three，也不碰画面：窝里照着演（home/nature.js），日记和图鉴照着写（sim.js）。
// signs 两个招牌动作（键是定死的，别处按键认，只能加不能改）；want 平时各种事乘几倍，饿了渴了不算；pace 溜达多快；dwell 每停一处待多久；
// spot 爱待在哪：middle 当中 / edge 贴边 / corner 角落 / front 前面 / bowl 碗边 / nest 窝边；bed 爱睡哪种窝；floor 三层楼各去几成；roam 多爱楼上楼下走动；pals 跟谁好（编号）；
// keen 听见有吃的，抢在多前头；react 碰上同一件事，各有各的反应：new 添了新东西 / call 你叫它 / near 手指到了跟前 / noise 外头有动静 / put 托起来又放下 / woke 睡醒 / taste 吃之前。
export const NATURE = [
  { // 0 糯米：老大，先闻一圈才放心
    signs: ['patrol', 'vet'], pace: 1.1, dwell: 1, spot: 'middle', bed: ['house', 'mushroom'], floor: [1.1, 1, 0.9], roam: 1, pals: [7, 2], keen: 1,
    want: { explore: 2, greet: 3.5, rear: 3.5, buddyGroom: 1.3, play: 0.4, tag: 0.3, loaf: 0.4, wash: 0.6, hammock: 0.3, wheel: 0.4, dig: 0.4, burrow: 0.4, paper: 0.3 },
    react: { new: 'vet', call: 'steady', near: 'look', noise: 'guard', put: 'patrol', woke: 'patrol', taste: 'check' },
  },
  { // 1 花生：有吃的就跑第一
    signs: ['rush', 'corner'], pace: 1.15, dwell: 0.9, spot: 'bowl', bed: ['bed'], floor: [1.6, 0.8, 0.5], roam: 0.9, pals: [8, 6], keen: 5,
    want: { eat: 1.8, forage: 5, nibble: 6, fish: 5, burrow: 4, wash: 0.3, greet: 0.8, rear: 0.6, loaf: 0.5, cool: 0.4, wheel: 0.6, hammock: 0.4, play: 0.7, paper: 0.3 },
    react: { new: 'food', call: 'dash', near: 'beg', noise: 'food', put: 'rush', woke: 'rush' },
  },
  { // 2 黑豆：能躺着绝不坐着
    signs: ['flop', 'snooze'], pace: 0.8, dwell: 1.5, spot: 'nest', bed: ['hammock', 'bed'], floor: [1, 1.2, 0.8], roam: 0.55, pals: [0, 5], keen: 0.4,
    want: { loaf: 7, sleep: 1.5, hammock: 3, cool: 3, lounge: 4, yawner: 4, explore: 0.3, rear: 0.2, play: 0.25, tag: 0.1, wheel: 0.1, popcorn: 0.1, tunnel: 0.3, burrow: 0.2, wash: 0.4, cross: 0.3, dig: 0.3, paper: 0.2 },
    react: { new: 'lazy', call: 'lazy', near: 'lazy', noise: 'lazy', put: 'flop', woke: 'snooze' },
  },
  { // 3 栗子：个头最小，跑得最快
    signs: ['zoom', 'snatch'], pace: 1.35, dwell: 0.45, spot: 'edge', bed: ['pocket', 'box'], floor: [1, 1, 1.2], roam: 1.15, pals: [8, 1], keen: 2.2,
    want: { wheel: 3.5, tag: 5, play: 2, popcorn: 9, tunnel: 2, cross: 2, loaf: 0.1, sleep: 0.6, wash: 0.25, cool: 0.2, lounge: 0.2, hammock: 0.3, yawner: 0.3, buddyGroom: 0.4, smell: 0.4, rear: 0.7, paper: 0.2 },
    react: { new: 'dart', call: 'dash', near: 'dart', noise: 'bolt', put: 'zoom', woke: 'zoom' },
  },
  { // 4 椰奶：一天要洗八遍脸
    signs: ['primp', 'redo'], pace: 0.9, dwell: 1.1, spot: 'front', bed: ['bed', 'mushroom'], floor: [0.9, 1.2, 1], roam: 0.8, pals: [5, 6], keen: 0.6,
    want: { wash: 6, itch: 4, buddyGroom: 1.4, smell: 3, loaf: 0.5, dig: 0.1, burrow: 0.05, play: 0.35, tag: 0.3, explore: 0.5, fish: 0.3, hide: 0.4, tunnel: 0.4, wheel: 0.5, hammock: 0.6, paper: 0.3, rear: 0.5 },
    react: { new: 'far', call: 'after', near: 'shy', noise: 'look', put: 'redo', woke: 'primp', taste: 'neat' },
  },
  { // 5 可可：黏人，你一出声它就靠过来
    signs: ['come', 'tag-along'], pace: 1.1, dwell: 1, spot: 'front', bed: ['bed', 'hammock'], floor: [1.3, 0.9, 0.8], roam: 0.85, pals: [4, 2], keen: 1,
    want: { visit: 14, peer: 3, gift: 1.5, explore: 0.5, greet: 1.2, rear: 0.8, play: 0.6, tunnel: 0.4, hide: 0.2, burrow: 0.3, dig: 0.3, loaf: 0.4, wash: 0.4, hammock: 0.6, paper: 0.3 },
    react: { new: 'you', call: 'first', near: 'tag', noise: 'you', put: 'come', woke: 'come' },
  },
  { // 6 芋圆：喜欢把纸巾一条条搬回家
    signs: ['haul', 'tuck'], pace: 0.95, dwell: 1, spot: 'nest', bed: ['house', 'mushroom', 'bed'], floor: [1.1, 1, 0.8], roam: 0.7, pals: [4, 1], keen: 0.8,
    want: { paper: 4, hide: 6, chew: 6, burrow: 7, loaf: 0.4, wash: 0.5, play: 0.35, tag: 0.3, wheel: 0.3, lookout: 0.4, popcorn: 0.3, rear: 0.3, greet: 0.7, explore: 0.7, hammock: 0.5 },
    react: { new: 'paper', call: 'steady', near: 'look', noise: 'home', put: 'tuck', woke: 'tuck' },
  },
  { // 7 年糕：眼神不好，走两步要晃晃头
    signs: ['sway', 'sniffyou'], pace: 0.75, dwell: 1.35, spot: 'edge', bed: ['mushroom', 'house', 'pocket'], floor: [1.3, 0.9, 0.5], roam: 0.55, pals: [0, 4], keen: 0.7,
    want: { tunnel: 6, hide: 2.4, greet: 2, loaf: 1.2, yawner: 4, smell: 4, rear: 0.2, play: 0.35, tag: 0.15, cross: 0.2, lookout: 0.3, popcorn: 0.3, wheel: 0.5, visit: 1.5, hammock: 0.3, wash: 0.7, paper: 0.3 },
    react: { new: 'sway', call: 'sniffyou', near: 'sniffyou', noise: 'sway', put: 'sway', woke: 'sway', taste: 'check' }, sways: true,
  },
  { // 8 麻薯：胆子大，什么都要上去踩一脚
    signs: ['stomp', 'summit'], pace: 1.2, dwell: 0.75, spot: 'middle', bed: ['box', 'hammock'], floor: [0.6, 1, 1.8], roam: 1.2, pals: [3, 1], keen: 1.3,
    want: { lookout: 7, cross: 6, rear: 5, dig: 3.5, peer: 3.5, hammock: 0.7, chew: 1.6, cool: 1.4, loaf: 0.2, wash: 0.25, hide: 0.4, buddyGroom: 0.5, yawner: 0.4, sleep: 0.8, lounge: 0.5, paper: 0.3 },
    react: { new: 'stomp', call: 'bold', near: 'bold', noise: 'guard', put: 'stomp', woke: 'summit' },
  },
  { // 9 布丁：颊囊里永远有存货
    signs: ['pouch', 'inspect'], pace: 1, dwell: 1, spot: 'corner', bed: ['house', 'teapot'],
    want: { gather: 1.3, arrange: 3, raid: 1.4, loaf: 1.3, rear: 0.8 }, react: { new: 'food', call: 'steady', near: 'look', noise: 'home', put: 'inspect', woke: 'inspect' },
  },
  { // 10 汤圆：圆得像刚下锅
    signs: ['sprint', 'sandroll'], pace: 1.2, dwell: 0.7, spot: 'front', bed: ['teapot', 'house'],
    want: { wheel: 1.7, bath: 2.4, burrow: 0.6, loaf: 1.2, popcorn: 2 }, react: { new: 'dart', call: 'dash', near: 'look', noise: 'freeze', put: 'sandroll', woke: 'sprint' },
  },
  { // 11 团子：挖洞比睡觉认真
    signs: ['tunnel', 'slowcall'], pace: 1, dwell: 1, spot: 'edge', bed: ['house', 'box'],
    want: { burrow: 7, dig: 2.6, tunnel: 3, hide: 1.6, rear: 0.6, loaf: 0.6 }, react: { new: 'food', call: 'slowcall', near: 'look', noise: 'slowcall', put: 'tunnel', woke: 'tunnel' },
  },
];
// 自己接回家的，照脾气来
export const MOOD_NATURE = {
  play: { signs: ['zoom', 'snatch'], pace: 1.2, dwell: 0.6, spot: 'middle', bed: ['hammock'], floor: [1, 1, 1], pals: [3, 8], keen: 1.4, want: { play: 1.8, tag: 3, wheel: 1.8, popcorn: 5, loaf: 0.3, wash: 0.5, cool: 0.4 }, react: { new: 'dart', call: 'dash', near: 'bold', noise: 'look', put: 'zoom', woke: 'zoom' } },
  cuddle: { signs: ['redo', 'come'], pace: 1, dwell: 1, spot: 'front', bed: ['bed'], floor: [1, 1.1, 0.9], pals: [0, 5], keen: 0.9, want: { buddyGroom: 3, greet: 2.5, wash: 1.6, visit: 3, hide: 0.4, burrow: 0.4 }, react: { new: 'far', call: 'first', near: 'tag', noise: 'you', put: 'redo', woke: 'redo' } },
  tidy: { signs: ['haul', 'tuck'], pace: 1, dwell: 1, spot: 'nest', bed: ['mushroom', 'house', 'bed'], floor: [1, 1, 1], pals: [6, 4], keen: 0.9, want: { paper: 3, burrow: 3, chew: 2, hide: 2, play: 0.5, rear: 0.6 }, react: { new: 'paper', call: 'steady', near: 'look', noise: 'home', put: 'tuck', woke: 'tuck' } },
  dig: { signs: ['tunnel', 'stomp'], pace: 1.15, dwell: 0.8, spot: 'edge', bed: ['pocket', 'box'], floor: [1.2, 1, 0.9], pals: [8, 3], keen: 1.1, want: { tunnel: 4, burrow: 6, dig: 3, hide: 3, cross: 1.6, loaf: 0.4 }, react: { new: 'stomp', call: 'dash', near: 'bold', noise: 'guard', put: 'tunnel', woke: 'tunnel' } },
  slow: { signs: ['flop', 'vet'], pace: 0.75, dwell: 1.6, spot: 'nest', bed: ['bed', 'house'], floor: [1.2, 1, 0.7], pals: [2, 7], keen: 0.4, want: { loaf: 4, lounge: 3, sleep: 1.3, yawner: 3, cool: 2, play: 0.25, tag: 0.1, popcorn: 0.1, rear: 0.5 }, react: { new: 'late', call: 'steady', near: 'lazy', noise: 'lazy', put: 'flop', woke: 'flop' } },
};
const PLAIN = { signs: [], want: {}, react: {} };
// pet 是 PETS 里的一只；自己接的那几只带着 mood
export const natureOf = (pet, i) => (pet?.own ? MOOD_NATURE[pet.mood] : NATURE[i]) || PLAIN;
export const signsOf = (pet, i) => natureOf(pet, i).signs;

// 头一回看见时日记写什么（say），记在它那一页的一句（page）。{a} 是名字
export const SIGNS = {
  patrol: { say: '{a}带着头在窝里走了一圈，每个角都停下来闻了闻。', page: '隔一阵要巡一圈，每个角都闻到' },
  vet: { say: '{a}绕着一样东西前前后后闻了个遍，闻完才走开。', page: '窝里的东西，它要自己绕着闻过才放心' },
  rush: { say: '{a}耳朵一竖就往粮碗那边冲，跑得最快。', page: '一想起吃的，就往粮碗那边冲' },
  corner: { say: '{a}叼着吃的去了墙角，背对着大家啃。', page: '好吃的要叼到墙角，背过身去吃' },
  flop: { say: '{a}走了两步，原地趴成一摊。', page: '走几步就要趴一会儿' },
  snooze: { say: '别的都醒着，{a}翻了个身接着睡。', page: '旁边再热闹，它也只是翻个身' },
  zoom: { say: '{a}忽然撒开腿跑了一大圈，停下来像什么都没发生。', page: '说跑就跑，一口气能绕一大圈' },
  snatch: { say: '{a}叼起一颗就跑，还回头看有没有谁追。', page: '叼了吃的一定要跑一段' },
  primp: { say: '{a}从爪子洗到脸，又洗到身上两边，一处没落。', page: '洗一回脸，连身上两边都要洗到' },
  redo: { say: '{a}看哪儿毛乱了，就把那一块从头理了一遍。', page: '哪块毛乱了，马上重新理好' },
  come: { say: '{a}自己到前面来等着，朝外头看了好一会儿。', page: '没事就到前面来等你' },
  'tag-along': { say: '{a}在前面走来走去，一直朝着你这边。', page: '你往哪边，它就沿着前面跟到哪边' },
  haul: { say: '{a}叼着纸条回窝，放下又出去找下一条。', page: '搬纸条从来不止搬一趟' },
  tuck: { say: '{a}拿鼻子和爪子把窝边一点点压平了。', page: '窝边翘起来一点，它都要去压平' },
  sway: { say: '{a}停下来，头左一下右一下地晃，晃完才往前走。', page: '往前走之前，先停下来晃晃头' },
  sniffyou: { say: '{a}过来的路上停下闻了两下，才接着走。', page: '过来找你，要先停下闻两下' },
  stomp: { say: '{a}踩上去跺了两脚，又站直了看看四周。', page: '什么都要上去踩两脚' },
  summit: { say: '{a}找了个最高的地方，在上头看了半天。', page: '哪儿高往哪儿去' },
  pouch: { say: '{a}腮帮子塞得鼓鼓的，急着往家搬。', page: '两边腮帮子塞满了，才肯往家搬' },
  inspect: { say: '{a}去看了看存粮，这边闻闻，那边闻闻。', page: '存粮隔一阵就要去看一回' },
  sprint: { say: '{a}在跑轮上猛跑一阵，缓一缓，又猛跑一阵。', page: '跑轮子是一阵一阵猛跑的' },
  sandroll: { say: '{a}在沙盆里连着滚了好几个滚。', page: '进了沙盆，滚一个不够' },
  tunnel: { say: '{a}埋头刨了一阵，一转眼就钻进洞里不见了。', page: '刨着刨着就钻进洞里去了' },
  slowcall: { say: '{a}耳朵动了动没回头，过了一会儿才慢慢转过来。', page: '叫第一声不理，叫第二声才来' },
};
