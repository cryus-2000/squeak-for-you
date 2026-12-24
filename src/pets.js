import { RAT, HAMSTER } from './home/species.js';

// 顺序就是存档里的编号，只能往后加，不能插队。
// 前半是特写用的参数（back/ears/sleeve…），后半是小窝里那套骨架用的。
export const PETS = [
  {
    name: '糯米', type: '立耳短毛', coat: '#968e91', ear: '#a19797', cue: '揉耳根', hint: '揉揉耳根', call: '吱～',
    size: 1, back: [1, 1, 1], tempo: 1, ears: [0.54, 1.21, 1.085, 0.33, 1.05, 1.03], eyes: 1, sleeve: 0xeadac7, jaw: 0xb39384,
    home: 'rats', scale: 1, coatId: 'hooded', trait: '家里的老大，每只都看过才放心',
    likes: { explore: 1.3, wheel: 0.5, nest: 1, groomOther: 1.5, climb: 1, dig: 0.7, play: 0.8 },
  },
  {
    name: '花生', type: '小飞象耳', coat: '#eab072', ear: '#dda574', cue: '顺背毛', hint: '顺着背毛摸一摸', call: '吱吱',
    size: 0.965, back: [1.068, 0.96, 0.966], tempo: 1.17, ears: [0.64, 1.038, 1.12, 1.07, 1.43, 1.18], eyes: 1.04, sleeve: 0xedbd89, jaw: 0xd5ac89,
    home: 'rats', scale: 0.98, coatId: 'fawn', dumbo: true, trait: '有吃的，它永远第一个到',
    likes: { explore: 1, wheel: 0.6, nest: 0.7, groomOther: 0.8, climb: 0.7, dig: 1.2, play: 1.3, eat: 1.6 },
  },
  {
    name: '黑豆', type: '卷毛', coat: '#514547', ear: '#635354', cue: '摸脸颊', hint: '蹭蹭脸颊', call: '吱…',
    size: 1.015, back: [1.02, 1.045, 0.99], tempo: 0.8, ears: [0.544, 1.175, 1.051, 0.59, 1.03, 0.97], eyes: 0.97, sleeve: 0xd6c6b9, jaw: 0x65514a,
    home: 'rats', scale: 1.05, coatId: 'black', curl: true, trait: '能躺着，就不坐着',
    likes: { explore: 0.6, wheel: 0.1, nest: 1.2, groomOther: 1, climb: 0.6, dig: 0.4, play: 0.4, sleep: 1.5 },
  },
  {
    name: '栗子', type: '迷你鼠', coat: '#bd7955', ear: '#b57757', cue: '挠下巴', hint: '挠挠小下巴', call: '吱！',
    size: 0.737, back: [0.905, 0.913, 0.91], tempo: 1.45, ears: [0.508, 1.221, 1.075, 0.5, 1.23, 1.068], eyes: 1.14, sleeve: 0xf6debf, jaw: 0xf0d6b8,
    home: 'rats', scale: 0.74, coatId: 'blaze', eyes2: 1.12, trait: '个头最小，跑得最快',
    likes: { explore: 1.4, wheel: 1.6, nest: 0.5, groomOther: 0.5, climb: 1.5, dig: 0.8, play: 1.7 },
  },
  {
    name: '椰奶', type: '缎毛', coat: '#f7e8cb', ear: '#b78d79', cue: '摸额头', hint: '摸摸额头', call: '吱呜',
    size: 0.985, back: [0.896, 0.945, 1.05], tempo: 0.926, ears: [0.503, 1.216, 1.022, 0.275, 0.951, 1.145], eyes: 1.02, sleeve: 0xd5b698, jaw: 0xa07d68,
    home: 'rats', scale: 0.95, coatId: 'cream', satin: true, eye: 0x2a0d0b, trait: '一天要洗八遍脸，谁也别弄乱',
    likes: { explore: 0.8, wheel: 0.4, nest: 1, groomOther: 1.3, climb: 1, dig: 0.3, play: 0.6, wash: 2 },
  },
  {
    name: '可可', type: '暹罗', coat: '#eedcc2', ear: '#5b4238', cue: '摸鼻梁', hint: '顺着鼻梁往上摸', call: '吱咿',
    size: 0.98, back: [0.94, 0.965, 1.02], tempo: 1.04, ears: [0.522, 1.214, 1.06, 0.36, 1.06, 1.08], eyes: 1.03, sleeve: 0x6d5143, jaw: 0x5a4036,
    home: 'rats', scale: 0.97, coatId: 'siamese', eye: 0x33090a, nose: 0x7d5750, skin: '#a98377', earIn: '#a87568', tail: '#8d6a5d', trait: '黏人，你一出声它就靠过来',
    likes: { explore: 1, wheel: 0.6, nest: 1.1, groomOther: 1.4, climb: 1.2, dig: 0.6, play: 1.1 },
  },
  {
    name: '芋圆', type: '俄罗斯蓝', coat: '#78828f', ear: '#8a8f99', cue: '揉肩膀', hint: '揉揉肩膀后面', call: '吱。',
    size: 1.01, back: [1.06, 1.0, 0.98], tempo: 0.9, ears: [0.63, 1.05, 1.11, 1.0, 1.36, 1.14], eyes: 1.02, sleeve: 0x99a0aa, jaw: 0x8b8f97,
    home: 'rats', scale: 1.02, coatId: 'blue', dumbo: true, trait: '见了纸巾，就一条条往家搬',
    likes: { explore: 0.9, wheel: 0.3, nest: 2.2, groomOther: 1, climb: 0.7, dig: 1, play: 0.7 },
  },
  {
    name: '年糕', type: '白化', coat: '#fbf6ec', ear: '#f0c5b6', cue: '摸后颈', hint: '轻轻摸后颈', call: '吱～',
    size: 0.99, back: [0.99, 0.97, 1.0], tempo: 0.95, ears: [0.535, 1.205, 1.07, 0.38, 1.08, 1.07], eyes: 0.98, sleeve: 0xf6ece0, jaw: 0xf0dccc,
    home: 'rats', scale: 0.98, coatId: 'albino', eye: 0x8e1420, eyeRim: 0xd9a092, trait: '眼神不太好，走两步就晃晃头看路',
    likes: { explore: 0.8, wheel: 0.5, nest: 1.1, groomOther: 1.2, climb: 0.5, dig: 0.7, play: 0.9 },
  },
  {
    name: '麻薯', type: '野鼠色', coat: '#8a6b49', ear: '#9b7b62', cue: '挠腰窝', hint: '挠挠腰窝', call: '吱吱吱',
    size: 0.96, back: [0.95, 0.95, 1.02], tempo: 1.25, ears: [0.53, 1.215, 1.07, 0.4, 1.12, 1.08], eyes: 1.06, sleeve: 0xb5a083, jaw: 0xa8947c,
    home: 'rats', scale: 0.94, coatId: 'agouti', trait: '胆子大，什么都要上去踩一脚',
    likes: { explore: 1.6, wheel: 0.9, nest: 0.6, groomOther: 0.6, climb: 1.8, dig: 1.4, play: 1.2 },
  },
  {
    name: '布丁', type: '金丝熊', coat: '#dfa05a', ear: '#8d6a58', cue: '摸后背', hint: '从侧面慢慢摸后背', call: '吱',
    hamster: true, size: 0.74, back: [1, 1, 1], tempo: 1.1, ears: [0.62, 1.31, 0.93, 0.62, 0.76, 0.72], eyes: 1.06, sleeve: 0xefcfa0, jaw: 0xf5e7d3,
    home: 'syrian', scale: 1, coatId: 'golden', earIn: '#b98a7a', trait: '颊囊里永远有存货',
    likes: { explore: 1, wheel: 1.8, nest: 1.2, dig: 1.3, hoard: 1.8, bath: 0.8 },
  },
  {
    name: '汤圆', type: '银狐', coat: '#f8f3e8', ear: '#b9aaa1', cue: '摸侧脸', hint: '从旁边伸手，摸摸侧脸', call: '叽',
    hamster: true, size: 0.6, back: [1.04, 1.0, 0.94], tempo: 1.35, ears: [0.59, 1.32, 0.93, 0.6, 0.66, 0.62], eyes: 1.16, sleeve: 0xf7efe2, jaw: 0xf8f0e4,
    home: 'pearl', scale: 0.7, coatId: 'pearl', eyes2: 1.18, trait: '圆滚滚的，跟刚出锅一样',
    likes: { explore: 1.1, wheel: 2, nest: 1, dig: 1, hoard: 1.2, bath: 1.8 },
  },
  {
    name: '团子', type: '三线', coat: '#a0948c', ear: '#7f736c', cue: '摸脸蛋', hint: '摸摸鼓鼓的脸蛋', call: '叽叽',
    hamster: true, size: 0.61, back: [1.02, 1.0, 0.96], tempo: 1.3, ears: [0.59, 1.32, 0.93, 0.6, 0.68, 0.64], eyes: 1.14, sleeve: 0xefe6da, jaw: 0xf0e6da,
    home: 'striped', scale: 0.7, coatId: 'striped', eyes2: 1.16, trait: '挖洞比睡觉还认真',
    likes: { explore: 1.1, wheel: 1.6, nest: 1.3, dig: 2, hoard: 1.4, bath: 1.4 },
  },
];
for (const p of PETS) {
  p.body = p.hamster ? HAMSTER : RAT;
  p.skin ||= '#e0a498';
}

// 大鼠要群居，仓鼠要独居，所以分开住
export const HOMES = [
  { key: 'rats', name: '鼠鼠家', size: [15, 9.5], pets: PETS.map((p, i) => (p.home === 'rats' ? i : -1)).filter((i) => i >= 0) },
  ...PETS.map((p, i) => ({ p, i })).filter(({ p }) => p.hamster).map(({ p, i }) => ({ key: p.home, name: p.name + '家', size: p.scale < 0.9 ? [10, 6.25] : [12, 7.5], pets: [i], solo: true })),
];
export const CORE = 12; // 原来的十二只。12 往后是玩家自己接回家的，见 own.js
export const ALL_PETS = (1 << CORE) - 1;
