// 纯数据：款式、小窝的整套气氛、特写的布置。画面怎么变不在这儿：家具在 src/home/pieces-*.js，小窝在 src/home/looks.js，特写在 src/close/props.js、backs.js。
//
// 每一项：
//   k     存档里的短英文键（2~12 个小写字母），定了就别改；名字随便改
//   name  中文名
//   cost  几颗瓜子，不写就是白送
//   gift  { pets: 8 } 到了八只就送；{ bond: 2 } 有一家跟你到了第 2 级就送。和 cost 一起写：可以买，也可以等着送
//   sw    [主色, 花色, 点缀] 给色卡和小插画，从模型上取的
//   pat   色卡上的花纹，见 src/home/fabric.js 的 PATS
//   tone  搭配用的色系，几个用空格隔开（见 TONES）。“随手一搭”会挑同一色系的
// 每个列表的第一项就是本来的样子：不写进存档，永远免费。列表里的先后就是货架上的先后。

import { SCENE, SCENE_SETS } from '../close/scene.js';

export const TONES = ['wood', 'cream', 'sage', 'berry', 'sky', 'snow'];

// —— 家具的款式 ——  键是 goods.js 里的家具键。没列在这儿的家具就只有一种样子
export const STYLES = {
  house: [
    { k: 'oak', name: '原木小屋', sw: ['#c9796a', '#a9594a', '#dfb58b'], pat: 'shingle', tone: 'wood berry' },
    { k: 'moss', name: '苔草屋顶', cost: 3, gift: { bond: 2 }, sw: ['#93a873', '#f3c9bf', '#efe2ca'], pat: 'daisy', tone: 'sage' },
    { k: 'berry', name: '草莓屋顶', cost: 3, sw: ['#cf6a5e', '#f6dcae', '#f7ead6'], pat: 'seed', tone: 'berry' },
    { k: 'cheese', name: '奶酪屋顶', cost: 4, sw: ['#eac267', '#c98f42', '#e6c08a'], pat: 'dot', tone: 'cream wood' },
    { k: 'sky', name: '蓝瓦白墙', cost: 3, sw: ['#86a1b5', '#647f94', '#f6efe2'], pat: 'shingle', tone: 'sky snow' },
  ],
  bed: [
    { k: 'rose', name: '豆沙粉', sw: ['#dba49a', '#fff1e2'], pat: 'plain', tone: 'berry' },
    { k: 'bear', name: '小熊窝', cost: 3, sw: ['#c99f72', '#f5e6cb'], pat: 'plain', tone: 'wood snow' },
    { k: 'donut', name: '草莓甜甜圈', cost: 3, sw: ['#e8a9a4', '#f5dfae'], pat: 'seed', tone: 'berry cream' },
    { k: 'daisy', name: '雏菊窝', cost: 2, sw: ['#f3d27c', '#fffaf0', '#d9a040'], pat: 'daisy', tone: 'cream sage' },
    { k: 'cloud', name: '云朵窝', cost: 3, gift: { pets: 7 }, sw: ['#a9c0d4', '#fffaf0'], pat: 'cloud', tone: 'sky' },
  ],
  hammock: [
    { k: 'plaid', name: '红格子布', sw: ['#fff1da', '#cf7f63'], pat: 'gingham', tone: 'wood snow' },
    { k: 'berry', name: '草莓印花', cost: 2, sw: ['#fbe9d6', '#cf6a5e', '#8fa577'], pat: 'berry', tone: 'berry' },
    { k: 'cloud', name: '蓝天白云', cost: 3, gift: { pets: 8 }, sw: ['#a9c3d6', '#fffaf0'], pat: 'cloud', tone: 'sky' },
    { k: 'sun', name: '向日葵', cost: 3, sw: ['#f0cf86', '#fff6da', '#8a5a34'], pat: 'daisy', tone: 'cream sage' },
  ],
  box: [
    { k: 'post', name: '快递箱', sw: ['#cfa674', '#a37747'], pat: 'plain', tone: 'wood snow' },
    { k: 'bus', name: '小巴士', cost: 2, sw: ['#d9a24c', '#6b4a30'], pat: 'stripe', tone: 'cream' },
    { k: 'castle', name: '蜡笔城堡', cost: 2, sw: ['#c9a27a', '#8a7f86'], pat: 'wood', tone: 'sky' },
    { k: 'shop', name: '瓜子铺', cost: 2, sw: ['#cfa674', '#c66b58'], pat: 'stripe', tone: 'berry sage' },
  ],
  tunnel: [
    { k: 'cork', name: '软木', sw: ['#8a6442', '#86a562'], pat: 'wood', tone: 'wood sage' },
    { k: 'birch', name: '白桦木', cost: 2, gift: { bond: 2 }, sw: ['#e6ddcc', '#7d6a57'], pat: 'birch', tone: 'cream sky snow' },
    { k: 'patch', name: '拼布', cost: 2, sw: ['#d9a68c', '#f4e4c6'], pat: 'gingham', tone: 'berry' },
    { k: 'worm', name: '毛毛虫', cost: 3, sw: ['#a3bb7c', '#f0d58e'], pat: 'stripe', tone: 'sage' },
  ],
  pocket: [
    { k: 'bunny', name: '垂耳兔', sw: ['#e9d3c2', '#dba49a'], pat: 'plain', tone: 'cream berry' },
    { k: 'frog', name: '青蛙', cost: 2, sw: ['#9db97c', '#f6f0dc'], pat: 'plain', tone: 'sage' },
    { k: 'shark', name: '鲨鱼', cost: 3, sw: ['#8fa9bc', '#fbf6ec'], pat: 'plain', tone: 'sky snow' },
    { k: 'toast', name: '吐司', cost: 2, sw: ['#d9a868', '#f8e6c0'], pat: 'plain', tone: 'wood' },
  ],
  mushroom: [
    { k: 'cocoa', name: '可可蘑菇', sw: ['#a5704a', '#f8ead2'], pat: 'dot', tone: 'wood' },
    { k: 'pink', name: '粉伞蘑菇', cost: 2, sw: ['#dd9a94', '#fff4e6'], pat: 'dot', tone: 'berry snow' },
    { k: 'berry', name: '大草莓', cost: 4, sw: ['#cf5f58', '#f6dcae'], pat: 'seed', tone: 'berry' },
    { k: 'acorn', name: '橡果', cost: 3, sw: ['#b57c48', '#7a5232'], pat: 'plain', tone: 'wood sage' },
  ],
  teapot: [
    { k: 'daisy', name: '雏菊白瓷', sw: ['#fbf4e6', '#fffdf6', '#e3ab45'], pat: 'daisy', tone: 'cream sage' },
    { k: 'blue', name: '蓝花瓷', cost: 2, sw: ['#f4f3ec', '#7f9fbc'], pat: 'dot', tone: 'sky snow' },
    { k: 'berry', name: '草莓奶油', cost: 3, sw: ['#fbe9dc', '#cf6a5e'], pat: 'berry', tone: 'berry' },
    { k: 'clay', name: '粗陶', cost: 2, sw: ['#c98d68', '#8f5a3c'], pat: 'plain', tone: 'wood' },
  ],
  wheel: [
    { k: 'ears', name: '圆耳朵', sw: ['#9db08a', '#d98a72', '#f6e6cd'], pat: 'dot', tone: 'sage wood' },
    { k: 'sunflower', name: '向日葵', cost: 4, sw: ['#edbf55', '#8a5a34'], pat: 'daisy', tone: 'cream' },
    { k: 'orange', name: '橘子瓣', cost: 3, sw: ['#e9a45c', '#fbe9c8'], pat: 'stripe', tone: 'wood cream' },
    { k: 'moon', name: '月亮云', cost: 3, gift: { bond: 3 }, sw: ['#8ea6bd', '#f4e3ae'], pat: 'cloud', tone: 'sky snow' },
    { k: 'berry', name: '草莓格子', cost: 4, sw: ['#fbeadb', '#cf8073'], pat: 'gingham', tone: 'berry' },
  ],
  shelf: [
    { k: 'flags', name: '小彩旗', sw: ['#d8aa7e', '#d98a72', '#9db08a'], pat: 'wood', tone: 'wood' },
    { k: 'boat', name: '小帆船', cost: 4, sw: ['#8fa9bc', '#fbf4e6'], pat: 'stripe', tone: 'sky snow' },
    { k: 'mushroom', name: '蘑菇桩', cost: 3, sw: ['#c4705c', '#fbf0dc'], pat: 'dot', tone: 'berry' },
    { k: 'tree', name: '苹果树', cost: 4, gift: { bond: 4 }, sw: ['#93ab74', '#cf6a5e'], pat: 'dot', tone: 'sage cream' },
  ],
  dig: [
    { k: 'garden', name: '小菜园', sw: ['#e0b78b', '#8fa86c'], pat: 'wood', tone: 'wood sage' },
    { k: 'bones', name: '考古坑', cost: 3, sw: ['#d9bb8c', '#f8efdc'], pat: 'plain', tone: 'cream' },
    { k: 'leaves', name: '落叶堆', cost: 3, sw: ['#c98a4c', '#a85a36'], pat: 'plain', tone: 'wood' },
    { k: 'flowers', name: '野花圃', cost: 2, gift: { bond: 3 }, sw: ['#a8b98a', '#eab2a8'], pat: 'daisy', tone: 'berry sage' },
  ],
  sand: [
    { k: 'face', name: '小胖脸', sw: ['#faf3e6', '#e7b3a4'], pat: 'plain', tone: 'cream wood' },
    { k: 'shell', name: '贝壳', cost: 3, sw: ['#f0c5b6', '#fff4ea'], pat: 'stripe', tone: 'berry' },
    { k: 'cloud', name: '云朵', cost: 2, sw: ['#b4c9d6', '#fffaf0'], pat: 'cloud', tone: 'sky snow' },
    { k: 'honey', name: '蜂蜜罐', cost: 3, gift: { pets: 9 }, sw: ['#e3ae52', '#f8e6b8'], pat: 'plain', tone: 'wood sage' },
  ],
  peas: [
    { k: 'pond', name: '小池塘', sw: ['#9dba9a', '#9ad0d8'], pat: 'plain', tone: 'sage wood' },
    { k: 'duck', name: '木头鸭', cost: 3, sw: ['#f3d27c', '#9ad0d8'], pat: 'plain', tone: 'cream' },
    { k: 'fish', name: '蓝边鱼盆', cost: 2, sw: ['#f8f4e8', '#7f9fbc'], pat: 'stripe', tone: 'sky snow' },
    { k: 'melon', name: '西瓜盆', cost: 3, gift: { bond: 4 }, sw: ['#d9716a', '#7f9c62'], pat: 'seed', tone: 'berry' },
  ],
  millet: [
    { k: 'clay', name: '小爪印陶盆', sw: ['#d08a6a', '#f8ead2'], pat: 'paw', tone: 'wood' },
    { k: 'face', name: '小鼠脸', cost: 3, sw: ['#f3e8d4', '#dba49a'], pat: 'plain', tone: 'cream berry' },
    { k: 'cup', name: '雏菊茶杯', cost: 2, sw: ['#a9c0ce', '#fffdf6', '#e3ab45'], pat: 'daisy', tone: 'sky snow' },
    { k: 'sack', name: '麻布袋', cost: 2, gift: { bond: 2 }, sw: ['#d9c3a0', '#a8875a'], pat: 'plain', tone: 'wood sage' },
  ],
  stone: [
    { k: 'moss', name: '青苔石', sw: ['#b3b0a6', '#8fa577'], pat: 'plain', tone: 'sage wood' },
    { k: 'cookie', name: '饼干石', cost: 2, sw: ['#d9ab70', '#7a4c30'], pat: 'dot', tone: 'wood cream' },
    { k: 'tile', name: '碎花瓷砖', cost: 3, sw: ['#f4f1e6', '#8ea9bb'], pat: 'daisy', tone: 'sky snow' },
    { k: 'melon', name: '画了西瓜的石头', cost: 2, gift: { bond: 2 }, sw: ['#d9716a', '#7f9c62'], pat: 'seed', tone: 'berry' },
  ],
  lantern: [
    { k: 'paper', name: '小提灯', sw: ['#ffe0a6', '#b68057'], pat: 'bulb', tone: 'wood snow' },
    { k: 'mushroom', name: '蘑菇灯', cost: 3, sw: ['#e08a72', '#ffe9c8'], pat: 'dot', tone: 'berry' },
    { k: 'moon', name: '月亮灯', cost: 3, sw: ['#fbe6a8', '#8ea6bd'], pat: 'bulb', tone: 'sky' },
    { k: 'cabin', name: '小房子灯', cost: 4, sw: ['#d9a868', '#c9796a'], pat: 'shingle', tone: 'wood cream' },
    { k: 'tulip', name: '郁金香灯', cost: 3, gift: { pets: 6 }, sw: ['#eab09c', '#9db37c'], pat: 'bulb', tone: 'sage berry' },
  ],
  chew: [
    { k: 'apple', name: '挂着小苹果', sw: ['#a87a50', '#cf6a5e'], pat: 'plain', tone: 'wood snow' },
    { k: 'blossom', name: '开着花', cost: 2, sw: ['#f3c9c0', '#a87a50'], pat: 'daisy', tone: 'berry' },
    { k: 'bundle', name: '扎成一捆', cost: 1, sw: ['#b98a5c', '#f0e0c0'], pat: 'stripe', tone: 'cream sky' },
    { k: 'wreath', name: '编成花环', cost: 2, gift: { bond: 2 }, sw: ['#93ab74', '#f6d98f'], pat: 'daisy', tone: 'sage' },
  ],
  bowl: [
    { k: 'paw', name: '小爪印', sw: ['#93a97f', '#faf3e6'], pat: 'paw', tone: 'sage wood' },
    { k: 'daisy', name: '小雏菊', cost: 2, sw: ['#a3b4ba', '#fffdf6', '#e3b955'], pat: 'daisy', tone: 'sky snow' },
    { k: 'berry', name: '草莓', cost: 2, sw: ['#fbe9dc', '#cf6a5e'], pat: 'berry', tone: 'berry snow' },
    { k: 'gingham', name: '蓝格子', cost: 2, sw: ['#faf6ec', '#8ea9bb'], pat: 'gingham', tone: 'sky' },
    { k: 'seeds', name: '葵花籽', cost: 2, gift: { bond: 1 }, sw: ['#c98d68', '#f3e3c4'], pat: 'seed', tone: 'wood' },
  ],
  bottle: [
    { k: 'ears', name: '圆耳朵', sw: ['#d98a72', '#b68057'], pat: 'plain', tone: 'berry wood' },
    { k: 'acorn', name: '橡果', cost: 2, sw: ['#b57c48', '#7a5232'], pat: 'plain', tone: 'wood sage' },
    { k: 'berry', name: '草莓帽', cost: 2, sw: ['#cf5f58', '#f6dcae'], pat: 'seed', tone: 'berry snow' },
    { k: 'cloud', name: '云朵', cost: 2, gift: { bond: 1 }, sw: ['#a9c0d4', '#fffaf0'], pat: 'cloud', tone: 'sky cream' },
  ],
  bridge: [
    { k: 'birch', name: '白桦枝', sw: ['#e6ddcc', '#7d6a57'], pat: 'birch', tone: 'cream wood sky' },
    { k: 'bunting', name: '彩色木片', cost: 2, sw: ['#d98a72', '#9db08a', '#f0cf9a'], pat: 'stripe', tone: 'cream berry' },
    { k: 'vine', name: '爬了藤的', cost: 3, sw: ['#b98a5c', '#8fa577'], pat: 'wood', tone: 'sage' },
    { k: 'snow', name: '蘑菇小桥', cost: 3, gift: { bond: 3 }, sw: ['#b98a5c', '#cf6a5e'], pat: 'dot', tone: 'berry snow' },
  ],
  cart: [
    { k: 'sage', name: '绿轮子', sw: ['#9db08a', '#d8aa7e'], pat: 'plain', tone: 'sage wood' },
    { k: 'coral', name: '红轮子', cost: 2, sw: ['#cf8073', '#d8aa7e'], pat: 'plain', tone: 'berry snow' },
    { k: 'sky', name: '蓝轮子', cost: 2, gift: { bond: 3 }, sw: ['#8ea9bb', '#d8aa7e'], pat: 'plain', tone: 'sky cream' },
  ],
  rug: [
    { k: 'daisy', name: '雏菊花', sw: ['#f0b8a2', '#f3c061'], pat: 'daisy', tone: 'berry cream' },
    { k: 'paw', name: '大爪印', cost: 2, sw: ['#e5957e', '#f6d9c4'], pat: 'paw', tone: 'berry wood' },
    { k: 'berry', name: '草莓', cost: 2, sw: ['#d97a6c', '#fbe3a8'], pat: 'seed', tone: 'berry' },
    { k: 'patch', name: '碎布拼的', cost: 3, sw: ['#a9bccb', '#f4e4c6'], pat: 'gingham', tone: 'sky' },
    { k: 'round', name: '麻绳盘的', cost: 1, gift: { bond: 2 }, sw: ['#d9b98c', '#8fa577'], pat: 'stripe', tone: 'wood sage snow' },
  ],
  flower: [
    { k: 'daisy', name: '雏菊', sw: ['#a9b9c2', '#fffdf6', '#e3ab45'], pat: 'daisy', tone: 'sky cream snow' },
    { k: 'cornflower', name: '矢车菊', cost: 2, sw: ['#f4f1e6', '#7f97c0'], pat: 'daisy', tone: 'sky' },
    { k: 'marigold', name: '金盏花', cost: 2, sw: ['#a3b08a', '#e9a548'], pat: 'daisy', tone: 'sage wood' },
    { k: 'berry', name: '草莓苗', cost: 3, gift: { bond: 3 }, sw: ['#c98672', '#cf5f58'], pat: 'berry', tone: 'berry' },
  ],
};

// —— 小窝的气氛 ——  六套，每样也能单换。flat：没有楼、没有屋顶和窗的家里，这一样叫什么。模型和贴图在 src/home/looks.js，键要对得上
export const LOOK = {
  wall: { name: '墙', items: [
    { k: 'oak', name: '松木板', sw: ['#dab086', '#976240'], pat: 'wood', tone: 'wood' },
    { k: 'snow', name: '雪花木板', sw: ['#f8ead2', '#b9554b'], pat: 'flake', tone: 'snow' },
    { k: 'daisy', name: '雏菊木板', cost: 2, gift: { pets: 6 }, sw: ['#f5d88e', '#fffdf6'], pat: 'daisy', tone: 'cream sage' },
    { k: 'berry', name: '草莓木板', cost: 2, sw: ['#ffe6d2', '#c9595a'], pat: 'berry', tone: 'berry' },
    { k: 'cloud', name: '云朵木板', cost: 2, sw: ['#b3cbe0', '#fffefa'], pat: 'cloud', tone: 'sky' },
    { k: 'acorn', name: '落叶木板', cost: 2, gift: { pets: 12 }, sw: ['#ebd3a2', '#c1713e'], pat: 'leaf', tone: 'wood' },
  ] },
  roof: { name: '屋顶', flat: '墙头', items: [
    { k: 'oak', name: '红木瓦', sw: ['#c8745a', '#7f3423'], pat: 'shingle', tone: 'wood' },
    { k: 'snow', name: '积雪红瓦', sw: ['#fbf8f2', '#a8483f'], pat: 'shingle', tone: 'snow' },
    { k: 'daisy', name: '豆绿瓦', cost: 2, gift: { pets: 6 }, sw: ['#90a67d', '#5f7352'], pat: 'shingle', tone: 'cream sage' },
    { k: 'berry', name: '莓粉瓦', cost: 2, sw: ['#d77f82', '#9c4a50'], pat: 'shingle', tone: 'berry' },
    { k: 'cloud', name: '夜蓝瓦', cost: 2, sw: ['#6f8bab', '#41587a'], pat: 'shingle', tone: 'sky' },
    { k: 'acorn', name: '栗色瓦', cost: 2, gift: { pets: 12 }, sw: ['#94583a', '#57301f'], pat: 'shingle', tone: 'wood' },
  ] },
  floor: { name: '地毯', items: [
    { k: 'oak', name: '米色绒毯', sw: ['#efdcc0', '#fffaf0'], pat: 'plain', tone: 'wood' },
    { k: 'snow', name: '雪花圆毯', sw: ['#f0e6d6', '#b04a43'], pat: 'flake', tone: 'snow' },
    { k: 'daisy', name: '雏菊圆毯', cost: 2, gift: { pets: 6 }, sw: ['#fdf8e9', '#a7b98d'], pat: 'dot', tone: 'cream sage' },
    { k: 'berry', name: '草莓毯', cost: 2, sw: ['#d5686a', '#fbeee0'], pat: 'seed', tone: 'berry' },
    { k: 'cloud', name: '云朵毯', cost: 2, sw: ['#fffefa', '#a3bad0'], pat: 'cloud', tone: 'sky' },
    { k: 'acorn', name: '秋色编织毯', cost: 2, gift: { pets: 12 }, sw: ['#c9823f', '#7a4527'], pat: 'stripe', tone: 'wood' },
  ] },
  curtain: { name: '窗帘', flat: '帘子', items: [
    { k: 'oak', name: '格子短帘', sw: ['#fff4e2', '#d99a80'], pat: 'gingham', tone: 'wood' },
    { k: 'snow', name: '红布白点', sw: ['#b04a43', '#fdf4e6'], pat: 'dot', tone: 'snow' },
    { k: 'daisy', name: '雏菊布', cost: 2, gift: { pets: 6 }, sw: ['#e9bf5f', '#fffdf6'], pat: 'daisy', tone: 'cream sage' },
    { k: 'berry', name: '红格子布', cost: 2, sw: ['#fff6ec', '#cf5d5f'], pat: 'gingham', tone: 'berry' },
    { k: 'cloud', name: '星星纱', cost: 2, sw: ['#6f8db2', '#f7f1df'], pat: 'star', tone: 'sky' },
    { k: 'acorn', name: '秋天格子', cost: 2, gift: { pets: 12 }, sw: ['#cf8e4e', '#7d4226'], pat: 'gingham', tone: 'wood' },
  ] },
  light: { name: '灯', items: [
    { k: 'oak', name: '纸灯笼', sw: ['#ffe9c4', '#ffb75a'], pat: 'bulb', tone: 'wood' },
    { k: 'snow', name: '彩色灯泡', sw: ['#ffd98a', '#e8604e', '#8cc480'], pat: 'bulb', tone: 'snow' },
    { k: 'daisy', name: '花朵灯', cost: 2, gift: { pets: 6 }, sw: ['#ffe49a', '#fff2cc'], pat: 'bulb', tone: 'cream sage' },
    { k: 'berry', name: '格子灯罩', cost: 2, sw: ['#ffe3bd', '#ffb0a0'], pat: 'bulb', tone: 'berry' },
    { k: 'cloud', name: '星星灯', cost: 2, sw: ['#ffe9ad', '#dbe8ff'], pat: 'bulb', tone: 'sky' },
    { k: 'acorn', name: '橡果灯', cost: 2, gift: { pets: 12 }, sw: ['#f6b765', '#ff9a4e'], pat: 'bulb', tone: 'wood' },
  ] },
  garland: { name: '挂饰', items: [
    { k: 'oak', name: '三角小旗', sw: ['#d98a72', '#f0cf9a', '#9db08a'], pat: 'flags', tone: 'wood' },
    { k: 'snow', name: '松枝和小袜子', sw: ['#58755f', '#b8403a', '#d9b463'], pat: 'flags', tone: 'snow' },
    { k: 'daisy', name: '雏菊花环', cost: 2, gift: { pets: 6 }, sw: ['#fffaf0', '#8ea377', '#f6dc84'], pat: 'flags', tone: 'cream sage' },
    { k: 'berry', name: '毛毡草莓', cost: 2, sw: ['#d26062', '#fff8ef', '#c44c4e'], pat: 'flags', tone: 'berry' },
    { k: 'cloud', name: '云和月亮', cost: 2, sw: ['#fffefa', '#f0d28a', '#9db6d0'], pat: 'flags', tone: 'sky' },
    { k: 'acorn', name: '落叶和橡果', cost: 2, gift: { pets: 12 }, sw: ['#c1713e', '#d39c48', '#92914e'], pat: 'flags', tone: 'wood' },
  ] },
  table: { name: '桌上', items: [
    { k: 'oak', name: '光桌面', sw: ['#8f5f38', '#3f2110'], pat: 'wood', tone: 'wood' },
    { k: 'snow', name: '圣诞树', sw: ['#4c6853', '#f4ecdc'], pat: 'flake', tone: 'snow' },
    { k: 'daisy', name: '一壶雏菊', cost: 2, gift: { pets: 6 }, sw: ['#eff0d8', '#7f9c62'], pat: 'gingham', tone: 'cream sage' },
    { k: 'berry', name: '一篮草莓', cost: 2, sw: ['#f6e6cf', '#cf5a5c'], pat: 'berry', tone: 'berry' },
    { k: 'cloud', name: '月亮灯和书', cost: 2, sw: ['#5d7694', '#f1e4bd'], pat: 'star', tone: 'sky' },
    { k: 'acorn', name: '南瓜和松果', cost: 2, gift: { pets: 12 }, sw: ['#a9623a', '#68703f'], pat: 'gingham', tone: 'wood' },
  ] },
};
// 整套换。tone 相同的家具款式（已经有的）也跟着换。text：换上时说的一句
const whole = (k) => Object.fromEntries(Object.keys(LOOK).map((p) => [p, k]));
export const LOOK_SETS = [
  { k: 'oak', name: '原木', tone: 'wood', text: '刚搬来时的样子，松木板，彩色小旗。', parts: whole('oak') },
  { k: 'snow', name: '下雪天', tone: 'snow', text: '屋顶积了雪，松枝上挂着小红果，旁边有棵小圣诞树。', parts: whole('snow') },
  { k: 'daisy', name: '雏菊田', cost: 8, gift: { pets: 6 }, tone: 'cream', text: '奶油色的墙，印着小雏菊。桌上插了一壶。', parts: whole('daisy') },
  { k: 'berry', name: '草莓酱', cost: 8, tone: 'berry', text: '草莓从墙上一直挂到屋檐，篮子里还有。', parts: whole('berry') },
  { k: 'cloud', name: '云朵被', cost: 10, tone: 'sky', text: '淡蓝的墙飘着云。晚上关了灯最好看。', parts: whole('cloud') },
  { k: 'acorn', name: '松果林', cost: 10, gift: { pets: 12 }, tone: 'wood', text: '橡果、蘑菇和落叶，都是从林子里捡的。', parts: whole('acorn') },
];
// 一份样子补成七样都有的；缺的、认不出的是本来的样子
export const fullLook = (v) => Object.fromEntries(Object.keys(LOOK).map((p) => [p, itemOf('look', p, v?.[p])?.k || LOOK[p].items[0].k]));

// —— 特写的布置 ——  数据在 src/close/scene.js
export { SCENE, SCENE_SETS };

// 布置的货架，从左到右。装扮、房子什么时候在，听 ui/open.js 的。零食不在这儿，在“一起玩”里
export const CATS = [
  { key: 'furniture', name: '家具' },
  { key: 'bedding', name: '垫料' },
  { key: 'look', name: '装扮', when: 'dress' },
  { key: 'house', name: '房子', when: 'houses' },
];
// 家具里的小标题。按 tags 归，goods.js 里写了 cat 的听它的；哪样都不沾的是“小摆件”
export const KINDS = [
  { key: 'sleep', name: '睡觉', tags: ['sleep'] },
  { key: 'play', name: '玩', tags: ['run', 'climb', 'dig', 'chew', 'hide', 'bath'] },
  { key: 'eat', name: '吃喝', tags: ['food', 'water', 'forage'] },
  { key: 'deco', name: '小摆件' },
];
export const kindOf = (g) => (g.cat && KINDS.some((c) => c.key === g.cat) ? g.cat : KINDS.find((c) => c.tags?.some((t) => g.tags.includes(t)))?.key || 'deco');

// —— 查 ——
const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
export const TABLES = { style: STYLES, look: Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, v.items])), scene: Object.fromEntries(Object.entries(SCENE).map(([k, v]) => [k, v.items])) };
export const SETS = { look: LOOK_SETS, scene: SCENE_SETS };
// 找一项。type: 'style' | 'look' | 'scene'，of 是家具键或部位；认不出就是 undefined。k 空着是第一项
export const itemOf = (type, of, k) => { const L = own(TABLES[type], of); return k ? L?.find((q) => q.k === k) : L?.[0]; };
// 存档里该写什么：第一款、认不出的都写成空
export const styleKey = (key, k) => { const q = k && itemOf('style', key, k); return q && q !== STYLES[key][0] ? q.k : ''; };
