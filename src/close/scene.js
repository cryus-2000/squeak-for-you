// 特写里能换的布置：毯子、靠垫、灯、窝棚、背后、小摆件。这里只有数据，不碰 three.js，sim / store / 测试都能直接用。
// 造型在 props.js，花纹在 patterns.js，背景在 backs.js。
// 每一项：k 存档里的短英文键；cost 几颗瓜子，不写就是白送；gift { pets } 到了几只就送、{ bond } 熟到第几级就送；
// old 对应旧存档里的哪个开关；shows 当窝（nest，前沿有矮口子）还是当棚（hood，头顶有东西）；tall 棚子高，镜头多退一点；
// sw / pat / tone 给色卡和“随手一搭”用。每格第一项就是本来的样子，永远免费。
export const SCENE = {
  blanket: { name: '毯子', items: [
    { k: 'white', name: '白毯子', sw: ['#f3ead9', '#fffaf0'], pat: 'plain', tone: 'wood cream' },
    { k: 'daisy', name: '雏菊毯', sw: ['#a9bfc9', '#fbf5e9', '#ecc477'], pat: 'daisy', tone: 'sky cream' },
    { k: 'green', name: '绿绒毯', cost: 3, old: 'blanket', sw: ['#a7ba97', '#7a926d'], pat: 'plain', tone: 'sage' },
    { k: 'check', name: '樱桃格子布', cost: 4, sw: ['#fbf3e4', '#dc9088'], pat: 'gingham', tone: 'berry' },
    { k: 'cloud', name: '云朵毯', cost: 4, sw: ['#b9c6d8', '#fbf6ec'], pat: 'cloud', tone: 'sky' },
    { k: 'patch', name: '百家被', cost: 4, gift: { bond: 3 }, sw: ['#e9cd8e', '#d9908b', '#a9b996'], pat: 'gingham', tone: 'wood cream berry' },
  ] },
  cushion: { name: '靠垫', items: [
    { k: 'linen', name: '亚麻靠垫', sw: ['#d8c4a0', '#c4ab80'], pat: 'plain', tone: 'wood cream' },
    { k: 'cloud', name: '云朵枕', sw: ['#eeeaf0', '#fffaf0'], pat: 'cloud', tone: 'sky cream' },
    { k: 'plaid', name: '格子靠垫', cost: 5, old: 'cushion', sw: ['#fff4dc', '#cf7f63'], pat: 'gingham', tone: 'berry wood' },
    { k: 'daisy', name: '花瓣靠垫', cost: 4, sw: ['#fbf3e4', '#e6b766'], pat: 'daisy', tone: 'cream sage' },
    { k: 'berry', name: '草莓抱枕', cost: 4, sw: ['#cb5f59', '#f6e2b4'], pat: 'seed', tone: 'berry' },
    { k: 'cheese', name: '奶酪抱枕', cost: 4, gift: { bond: 2 }, sw: ['#f0c97a', '#c98f42'], pat: 'dot', tone: 'wood sage' },
  ] },
  light: { name: '灯', items: [
    { k: 'none', name: '日光', sw: ['#fbeecb', '#ffcf78'], pat: 'sun', tone: 'wood cream sage berry sky' },
    { k: 'string', name: '小串灯', cost: 4, sw: ['#ffe2a0', '#7a6148'], pat: 'bulb', tone: 'cream berry sky' },
    { k: 'lamp', name: '床头灯', cost: 8, old: 'lamp', sw: ['#ffd386', '#94613c'], pat: 'bulb', tone: 'wood berry cream sage sky' },
    { k: 'mush', name: '蘑菇灯', cost: 4, sw: ['#e8835f', '#ffdf9e'], pat: 'bulb', tone: 'berry sage' },
    { k: 'jar', name: '玻璃罐灯', cost: 4, sw: ['#ffe9a8', '#d9ad7c'], pat: 'bulb', tone: 'wood sage' },
    { k: 'moon', name: '月亮灯', cost: 4, gift: { bond: 4 }, sw: ['#fff2cb', '#e2b679'], pat: 'bulb', tone: 'sky cream' },
  ] },
  shelter: { name: '小窝', items: [
    { k: 'none', name: '不搭', sw: ['#f0e4cd', '#d9c39c'], pat: 'none', tone: 'wood cream sky' },
    { k: 'nest', name: '桃子窝', sw: ['#ee9f88', '#c47478'], pat: 'plain', shows: ['nest'], tone: 'berry' },
    { k: 'hood', name: '小帐篷', sw: ['#a3b78f', '#637f57'], pat: 'plain', shows: ['hood'], tone: 'sage' },
    { k: 'both', name: '帐篷里放窝', sw: ['#a3b78f', '#ee9f88'], pat: 'gingham', shows: ['nest', 'hood'], tone: 'berry sage' },
    { k: 'box', name: '纸箱小屋', cost: 3, gift: { pets: 7 }, sw: ['#d6ab7b', '#b07f50'], pat: 'plain', shows: ['hood'], tall: true, tone: 'wood' },
    { k: 'basket', name: '野餐篮', cost: 4, sw: ['#c89a62', '#7d5533'], pat: 'straw', shows: ['nest', 'hood'], tall: true, tone: 'wood sage' },
    { k: 'tipi', name: '条纹布帐', cost: 4, sw: ['#f9efdd', '#9fb6c3'], pat: 'stripe', shows: ['hood'], tall: true, tone: 'sky cream' },
    { k: 'berry', name: '草莓窝', cost: 4, sw: ['#cf6961', '#f6e2b4'], pat: 'seed', shows: ['nest', 'hood'], tall: true, tone: 'berry' },
    { k: 'cap', name: '蘑菇屋', cost: 4, sw: ['#c9705f', '#fbf0dc'], pat: 'dot', shows: ['hood'], tall: true, tone: 'berry cream' },
  ] },
  back: { name: '背后', items: [
    { k: 'room', name: '晒太阳的窗边', sw: ['#d7b588', '#8f6a45'], pat: 'plain', tone: 'wood cream berry sage sky' },
    { k: 'rain', name: '下雨天', sw: ['#a8bab6', '#c4a37c'], pat: 'stripe', tone: 'sky sage' },
    { k: 'dusk', name: '傍晚', cost: 4, sw: ['#f0a98d', '#8f8fb4'], pat: 'plain', tone: 'berry wood' },
    { k: 'snow', name: '下雪天', cost: 4, sw: ['#d3dfe6', '#d98d80'], pat: 'dot', tone: 'sky cream' },
    { k: 'garden', name: '小花园', cost: 4, sw: ['#86a05e', '#fffdf2'], pat: 'daisy', tone: 'sage berry' },
    { k: 'desk', name: '书桌上', cost: 4, gift: { pets: 9 }, sw: ['#cdd3bc', '#c99c69'], pat: 'wood', tone: 'wood sage' },
  ] },
  toy: { name: '小摆件', items: [
    { k: 'none', name: '不放', sw: ['#f0e4cd', '#d9c39c'], pat: 'none', tone: 'wood cream' },
    { k: 'yarn', name: '毛线球', sw: ['#e39f8d', '#e9ce94'], pat: 'straw', tone: 'berry wood' },
    { k: 'plant', name: '小盆栽', cost: 3, sw: ['#8aa677', '#d49273'], pat: 'plain', tone: 'sage' },
    { k: 'blocks', name: '木头积木', cost: 3, sw: ['#dcb27a', '#cc7a68'], pat: 'wood', tone: 'wood cream' },
    { k: 'mouse', name: '布老鼠', cost: 4, sw: ['#f9efdd', '#e8b0a6'], pat: 'daisy', tone: 'cream berry sky' },
    { k: 'tulip', name: '一瓶郁金香', cost: 4, sw: ['#e6a09a', '#8ba276'], pat: 'plain', tone: 'berry sage' },
  ] },
};
// 搭好的几套：没写的部位用本来的样子
export const SCENE_SETS = [
  { k: 'plain', name: '清清爽爽', tone: 'cream', parts: {} },
  { k: 'peach', name: '蜜桃午睡', cost: 5, tone: 'berry', parts: { blanket: 'daisy', cushion: 'plaid', shelter: 'nest', toy: 'yarn' } },
  { k: 'rainy', name: '雨天不出门', cost: 9, tone: 'sky', parts: { blanket: 'cloud', cushion: 'cloud', light: 'lamp', shelter: 'both', back: 'rain', toy: 'yarn' } },
  { k: 'picnic', name: '花园野餐', cost: 12, tone: 'sage', parts: { blanket: 'check', cushion: 'daisy', shelter: 'basket', back: 'garden', toy: 'tulip' } },
  { k: 'camp', name: '傍晚露营', cost: 12, tone: 'wood', parts: { blanket: 'patch', cushion: 'cheese', light: 'string', shelter: 'tipi', back: 'dusk', toy: 'mouse' } },
  { k: 'snowy', name: '下雪的晚上', cost: 12, tone: 'berry', parts: { blanket: 'daisy', cushion: 'berry', light: 'moon', shelter: 'berry', back: 'snow', toy: 'mouse' } },
  { k: 'study', name: '书桌一角', cost: 12, tone: 'sage', parts: { blanket: 'green', cushion: 'cheese', light: 'mush', shelter: 'cap', back: 'desk', toy: 'blocks' } },
];

// 找一项；k 空着是第一项，认不出是 undefined
export const partOf = (slot, k) => { const L = SCENE[slot].items; return k ? L.find((q) => q.k === k) : L[0]; };
// 1.x / 2.0 的五个开关 → 现在的六格
export const fromOld = (d = {}) => ({
  blanket: d.blanket ? 'green' : 'white', cushion: d.cushion ? 'plaid' : 'linen', light: d.lamp ? 'lamp' : 'none',
  shelter: d.nest && d.hood ? 'both' : d.nest ? 'nest' : d.hood ? 'hood' : 'none', back: 'room', toy: 'none',
});
// 任何来路的布置理成六格都有的。认：{ blanket: 'daisy', … }、旧的五个 true / false、{ …旧的, scene: { 六格 } }
export function sceneOf(d) {
  const o = d && typeof d === 'object' ? d : {}, src = o.scene && typeof o.scene === 'object' ? o.scene : o, on = (k) => o[k] === true;
  const base = fromOld({ blanket: on('blanket'), cushion: on('cushion'), lamp: on('lamp'), nest: on('nest'), hood: on('hood') });
  return Object.fromEntries(Object.keys(SCENE).map((k) => [k, typeof src[k] === 'string' && partOf(k, src[k]) ? src[k] || base[k] : base[k]]));
}
// 六格 → 连同旧的五个开关一起交给 closeup.setDecor
export function decorOf(scene) {
  const s = sceneOf(scene), sh = partOf('shelter', s.shelter).shows || [];
  return { blanket: s.blanket !== 'white', cushion: s.cushion !== 'linen', lamp: s.light !== 'none', nest: sh.includes('nest'), hood: sh.includes('hood'), scene: s };
}
