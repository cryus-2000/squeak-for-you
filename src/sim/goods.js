// 纯数据：能买的东西。家具的 name / cost / only 必须和 src/home/furniture.js 的 CATALOG 一致（test/sim.test.cjs 会比对）。
// kind: furniture 家具 | treat 零食 | bedding 垫料款式 | decor 特写画面的布置
// level: 那个家的交情到几级才买得到；max: 一个家最多摆几个（rats: 大鼠家另算）；more: 大鼠家每多一层楼多放一个；sleep: 睡位；cat: 货架上归哪一类，不写就看 tags（见 styles.js）
export const GOODS = [
  { key: 'house', name: '小木屋', cost: 0, tags: ['hide', 'sleep'], sleep: 2, level: 0, max: 2, more: true },
  { key: 'bed', name: '绒布圆窝', cost: 0, tags: ['sleep'], sleep: 1, level: 0, max: 2, more: true },
  { key: 'bowl', name: '粮碗', cost: 0, tags: ['food'], level: 0, max: 1, keep: true },
  { key: 'bottle', name: '水壶', cost: 0, tags: ['water'], level: 0, max: 1, rats: 2, keep: true },
  { key: 'wheel', name: '静音跑轮', cost: 0, tags: ['run'], level: 0, max: 1 },
  { key: 'tunnel', name: '隧道', cost: 0, tags: ['hide'], level: 0, max: 2, more: true },
  { key: 'hammock', name: '吊床', cost: 0, only: 'rats', tags: ['sleep', 'climb'], sleep: 2, level: 0, max: 2, more: true },
  { key: 'sand', name: '浴沙盆', cost: 0, only: 'hamster', tags: ['bath'], level: 0, max: 1 },
  { key: 'dig', name: '挖挖盆', cost: 6, tags: ['dig'], level: 2, max: 1 },
  { key: 'shelf', name: '瞭望台', cost: 10, only: 'rats', tags: ['climb'], level: 3, max: 1 },
  { key: 'box', name: '纸箱', cost: 3, tags: ['hide', 'chew'], level: 0, max: 2, more: true },
  { key: 'pocket', name: '绒布洞窝', cost: 5, only: 'rats', tags: ['hide', 'sleep'], sleep: 1, level: 1, max: 1, more: true },
  { key: 'mushroom', name: '蘑菇小屋', cost: 8, tags: ['hide', 'sleep'], sleep: 1, level: 0, max: 1, more: true },
  { key: 'teapot', name: '茶壶屋', cost: 8, only: 'hamster', tags: ['hide', 'sleep'], sleep: 1, level: 1, max: 1 },
  { key: 'chew', name: '苹果枝', cost: 2, tags: ['chew'], level: 0, max: 2 },
  { key: 'peas', name: '捞豌豆水盆', cost: 8, only: 'rats', tags: ['forage'], level: 2, max: 1 },
  { key: 'millet', name: '谷穗盆栽', cost: 4, tags: ['forage'], level: 1, max: 2 },
  { key: 'stone', name: '乘凉石板', cost: 3, tags: ['cool'], level: 1, max: 1, more: true },
  { key: 'lantern', name: '小夜灯', cost: 5, tags: ['light'], level: 0, max: 2, more: true },
  { key: 'bridge', name: '小木桥', cost: 8, tags: ['climb'], level: 1, max: 1, more: true },
  { key: 'cart', name: '干花小推车', cost: 6, tags: ['forage'], cat: 'deco', level: 1, max: 1 },
  { key: 'rug', name: '小地毯', cost: 3, tags: ['rest'], level: 0, max: 2, more: true },
  { key: 'flower', name: '小花盆', cost: 3, tags: ['forage'], cat: 'deco', level: 0, max: 2, more: true },
].map((g) => ({ kind: 'furniture', only: undefined, sleep: 0, ...g }));

// 葵花籽随便撒，和攒来换东西的瓜子是两回事；别的零食按小包买，一包 pack 份
export const SNACKS = [
  { key: 'seed', name: '葵花籽', cost: 0, pack: Infinity, level: 0 },
  { key: 'corn', name: '玉米粒', cost: 2, pack: 10, level: 0 },
  { key: 'berry', name: '蓝莓', cost: 3, pack: 10, level: 0 },
  { key: 'yogurt', name: '酸奶溶豆', cost: 3, pack: 8, level: 1 },
].map((g) => ({ kind: 'treat', tags: ['treat'], ...g }));
// 银狐、三线这种小仓鼠容易得糖尿病，甜的不给，换成菜
export const GREENS = [
  { key: 'pea', name: '豌豆', cost: 2, pack: 10, level: 0 },
  { key: 'broccoli', name: '西兰花', cost: 2, pack: 8, level: 0 },
].map((g) => ({ kind: 'treat', tags: ['treat'], ...g }));
export const SWEET = ['berry', 'yogurt', 'apple'];

// 松木、雪松、带香味的对呼吸道不好，所以一款都没有；最省心的纸垫料一开始就有。买一次，四个家都能换。
// key 是存档里的，改名字不改 key（hemp 早先叫亚麻秆，chamomile 早先叫洋甘菊刨花）
export const BEDDING = [
  { key: 'paper', name: '白纸棉', cost: 0, level: 0, tint: '#efe9dd' },
  { key: 'aspen', name: '白杨刨花', cost: 0, level: 0, tint: '#e6c995' },
  { key: 'hemp', name: '汉麻秆', cost: 45, level: 2, tint: '#cdb98d' },
  { key: 'birch', name: '白桦落叶刨花', cost: 90, level: 3, tint: '#d2a876' },
  { key: 'chamomile', name: '碎纸卷', cost: 160, level: 4, tint: '#ead9bd' },
].map((g) => ({ kind: 'bedding', tags: ['bedding'], ...g }));

export const FURNITURE = Object.fromEntries(GOODS.map((g) => [g.key, g]));
// 没动过布置的家里有什么，和 furniture.js 的 DEFAULTS 一致
export const DEFAULT_KEYS = {
  rats: ['house', 'hammock', 'wheel', 'tunnel', 'bowl', 'bottle', 'bed'],
  hamster: ['house', 'wheel', 'tunnel', 'bowl', 'bottle', 'sand'],
};
// 大鼠家出厂的摆法，和 furniture.js 的 DEFAULTS.rats 一模一样。加了楼层以后要把它和楼上的写在一起
export const GROUND = [
  { key: 'house', x: -5.25, z: -2.75, r: 0 }, { key: 'hammock', x: 0, z: -3.25, r: 0 }, { key: 'wheel', x: 4.5, z: -3.5, r: 0 },
  { key: 'tunnel', x: -1.75, z: 0.75, r: 1 }, { key: 'bowl', x: 3, z: 1.5, r: 0 }, { key: 'bottle', x: 6.75, z: 1.75, r: 3 }, { key: 'bed', x: -5.5, z: 2.75, r: 1 },
];
export const fits = (g, solo) => !g.only || (g.only === 'hamster') === !!solo;
// 一个家最多放几个
export const most = (g, solo, floors = 1) => (solo ? g.max : (g.rats || g.max) + (g.more ? floors - 1 : 0));

// 鼠鼠会叼来的小东西。from 是会送它的鼠鼠编号
export const GIFTS = [
  { key: 'button', name: '一颗纽扣', from: [5, 8, 1], text: '四个眼，边上有牙印。不知道是哪件衣服上的。' },
  { key: 'yarn', name: '一小截毛线', from: [6, 4], text: '奶茶色的，打了个死结。已经替它收好了，线头不能留在窝里。' },
  { key: 'shell', name: '半个葵花籽壳', from: [1, 9, 3], text: '仁已经吃掉了，壳给你。' },
  { key: 'seashell', name: '一片贝壳', from: [10, 7, 9], text: '薄薄一片，对着灯看是粉的。' },
  { key: 'bell', name: '小铃铛', from: [3, 8], text: '不响了，里面的珠子早就掉了。' },
  { key: 'cap', name: '一个笔帽', from: [0, 8, 2], text: '蓝色圆珠笔的。笔你可能找了很久。' },
  { key: 'puzzle', name: '一块拼图', from: [7, 0], text: '一角蓝天，边缘啃圆了一点。' },
  { key: 'cone', name: '一片松果鳞', from: [8, 11], text: '硬硬的，闻着有点太阳味。' },
  { key: 'tissue', name: '揉成球的纸巾', from: [6, 5], text: '揉得很圆，比它铺窝还用心。' },
  { key: 'petal', name: '一片干花瓣', from: [5, 4, 10], text: '压得平平的，大概在它肚子底下睡过一觉。' },
  { key: 'peapod', name: '一瓣豌豆壳', from: [1, 7], text: '里面还剩一颗小的，看来是忘了。' },
  { key: 'pebble', name: '一颗圆石子', from: [11, 9, 2], text: '挖出来的，擦干净是灰绿色。' },
  { key: 'coin', name: '一毛钱硬币', from: [0, 3], text: '跑过来往你手边一丢，好像是付账。' },
  { key: 'grain', name: '一小段谷穗', from: [10, 11, 6], text: '上面的小米被剥得只剩两粒。' },
  { key: 'ribbon', name: '一截丝带', from: [4, 5], text: '礼物盒上拆下来的，它把打卷的那头留着了。' },
  { key: 'clip', name: '迷你木夹子', from: [2, 3, 7], text: '夹照片的那种，弹簧还能用。' },
  { key: 'fluff', name: '一撮自己的毛', from: [2, 10, 4], text: '换毛的时候攒的，软得几乎没有分量。' },
  { key: 'corn', name: '一粒干玉米', from: [9, 11, 1], text: '在颊囊还是在角落里放了多久，不好说。总之是舍得给你了。' },
];

// 常见体重（克）。大鼠里黑豆、芋圆是绝育过的公鼠，其余是母鼠，栗子是迷你鼠
// 最馋哪样
export const FAVOURITE = ['berry', 'yogurt', 'yogurt', 'seed', 'berry', 'yogurt', 'corn', 'berry', 'corn', 'seed', 'seed', 'seed'];
export const WEIGHTS = [330, 315, 545, 165, 290, 300, 505, 310, 280, 138, 42, 40];
