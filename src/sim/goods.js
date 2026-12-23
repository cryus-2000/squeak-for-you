// 纯数据：能买的东西。家具的 name / cost / only 必须和 src/home/furniture.js 的 CATALOG 一致（test/sim.test.cjs 会比对）。
// kind: furniture 家具 | treat 零食 | bedding 垫料款式 | decor 特写画面的布置
// level: 那个家的交情到几级才买得到；max: 一个家最多摆几个；sleep: 睡位
export const GOODS = [
  { key: 'house', name: '小木屋', cost: 0, tags: ['hide', 'sleep'], sleep: 2, level: 0, max: 2 },
  { key: 'bed', name: '羊毛圆窝', cost: 0, tags: ['sleep'], sleep: 1, level: 0, max: 2 },
  { key: 'bowl', name: '粮碗', cost: 0, tags: ['food'], level: 0, max: 1, keep: true },
  { key: 'bottle', name: '水壶', cost: 0, tags: ['water'], level: 0, max: 1, keep: true },
  { key: 'wheel', name: '静音跑轮', cost: 0, tags: ['run'], level: 0, max: 1 },
  { key: 'tunnel', name: '软木隧道', cost: 0, tags: ['hide'], level: 0, max: 2 },
  { key: 'hammock', name: '格子吊床', cost: 0, only: 'rats', tags: ['sleep', 'climb'], sleep: 2, level: 0, max: 2 },
  { key: 'sand', name: '浴沙盆', cost: 0, only: 'hamster', tags: ['bath'], level: 0, max: 1 },
  { key: 'dig', name: '挖挖盆', cost: 6, tags: ['dig'], level: 2, max: 1 },
  { key: 'shelf', name: '瞭望台', cost: 10, tags: ['climb'], level: 3, max: 1 },
  { key: 'box', name: '快递纸箱', cost: 3, tags: ['hide', 'chew'], level: 0, max: 2 },
  { key: 'chew', name: '苹果枝', cost: 2, tags: ['chew'], level: 0, max: 2 },
  { key: 'peas', name: '捞豌豆水盆', cost: 8, only: 'rats', tags: ['forage'], level: 2, max: 1 },
  { key: 'millet', name: '谷穗盆栽', cost: 4, tags: ['forage'], level: 1, max: 2 },
  { key: 'stone', name: '乘凉石板', cost: 3, tags: ['cool'], level: 1, max: 1 },
  { key: 'lantern', name: '小夜灯', cost: 5, tags: ['light'], level: 0, max: 2 },
].map((g) => ({ kind: 'furniture', only: undefined, sleep: 0, ...g }));

// 瓜子随便撒；别的零食按小包买，一包 pack 份
export const SNACKS = [
  { key: 'seed', name: '瓜子', cost: 0, pack: Infinity, level: 0 },
  { key: 'corn', name: '玉米粒', cost: 2, pack: 10, level: 0 },
  { key: 'berry', name: '蓝莓', cost: 3, pack: 10, level: 0 },
  { key: 'yogurt', name: '酸奶溶豆', cost: 3, pack: 8, level: 1 },
].map((g) => ({ kind: 'treat', tags: ['treat'], ...g }));

// 松木、雪松这类有香味的软木对呼吸道不好，所以一款都没有。买一次，四个家都能换。
export const BEDDING = [
  { key: 'aspen', name: '白杨刨花', cost: 0, level: 0, tint: '#e6c995' },
  { key: 'paper', name: '白纸棉', cost: 20, level: 1, tint: '#efe9dd' },
  { key: 'hemp', name: '亚麻秆', cost: 45, level: 2, tint: '#cdb98d' },
  { key: 'birch', name: '白桦落叶刨花', cost: 90, level: 3, tint: '#d2a876' },
  { key: 'chamomile', name: '洋甘菊刨花', cost: 160, level: 4, tint: '#ecd58c' },
].map((g) => ({ kind: 'bedding', tags: ['bedding'], ...g }));

export const FURNITURE = Object.fromEntries(GOODS.map((g) => [g.key, g]));
// 没动过布置的家里有什么，和 furniture.js 的 DEFAULTS 一致
export const DEFAULT_KEYS = {
  rats: ['house', 'hammock', 'wheel', 'tunnel', 'bowl', 'bottle', 'bed'],
  hamster: ['house', 'wheel', 'tunnel', 'bowl', 'bottle', 'sand'],
};
export const fits = (g, solo) => !g.only || (g.only === 'hamster') === !!solo;

// 鼠鼠会叼来的小东西。from 是会送它的鼠鼠编号
export const GIFTS = [
  { key: 'button', name: '一颗纽扣', from: [5, 8, 1], text: '四个眼，边上有牙印。不知道是哪件衣服上的。' },
  { key: 'yarn', name: '一小截毛线', from: [6, 4], text: '奶茶色的，打了个死结。已经替它收好了，线头不能留在窝里。' },
  { key: 'shell', name: '半个瓜子壳', from: [1, 9, 3], text: '仁已经吃掉了，壳给你。' },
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
export const WEIGHTS = [330, 315, 545, 165, 290, 300, 505, 310, 280, 138, 42, 40];
