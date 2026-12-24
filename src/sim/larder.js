// 存粮的账：谁家存了什么。只有数据和文字，不碰画面。
// 一粒一个字母，先放的在前面：{ in: 屋里那堆, out: 墙根那堆, cheek: 还在腮帮子里的 }
export const PIECES = {
  s: { key: 'seed', name: '葵花籽', unit: '颗' }, c: { key: 'corn', name: '玉米粒', unit: '粒' }, p: { key: 'pea', name: '豌豆', unit: '粒', fresh: true },
  b: { key: 'broccoli', name: '西兰花', unit: '小朵', fresh: true }, k: { key: 'kibble', name: '碗里的粮', unit: '粒' },
  e: { key: 'berry', name: '蓝莓', unit: '颗', fresh: true }, y: { key: 'yogurt', name: '酸奶溶豆', unit: '颗' },
};
export const letterOf = (food) => Object.keys(PIECES).find((l) => PIECES[l].key === food) || 's';
export const CAP = { in: 34, out: 22 }, CHEEK = 6, RAT_CAP = 6;
// 碗里一粒粮占一碗的多少；碗里剩得不多了就不搬，留着吃，所以囤粮不会把碗搬空
export const GRAIN = 1 / 110, KEEP = 0.22;

const known = (v, n) => (typeof v === 'string' ? [...v.slice(0, 400)].filter((l) => Object.prototype.hasOwnProperty.call(PIECES, l)).slice(0, n).join('') : '');
export function checkHoard(value, solo) {
  const o = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return solo ? { in: known(o.in, CAP.in), out: known(o.out, CAP.out), cheek: known(o.cheek, CHEEK) } : { in: known(o.in, RAT_CAP), out: '', cheek: '' };
}
export const total = (h) => h.in.length + h.out.length;
// 换垫料：干粮原样留着，放不住的菜和果子拿走。返回拿走了几样
export function freshen(h) { let n = 0; for (const k of ['in', 'out']) { const keep = [...h[k]].filter((l) => !PIECES[l].fresh).join(''); n += h[k].length - keep.length; h[k] = keep; } return n; }
// 碗里随手挑一粒
export const fromBowl = (random = Math.random) => { const r = random(); return r < 0.5 ? 'k' : r < 0.78 ? 's' : 'c'; };
// 你不在的时候它也在搬，搬到六成就不急了；腮帮子里的也早放下了。返回多了几粒
export function whileAway(h, hours, random = Math.random) {
  let n = 0; const put = (l) => { const k = h.out.length * CAP.in < h.in.length * CAP.out ? 'out' : 'in'; if (h[k].length < CAP[k]) { h[k] += l; n++; } };
  for (const l of h.cheek) put(l); h.cheek = '';
  for (let i = Math.min(14, Math.floor(hours * 1.5)); i-- > 0 && total(h) < (CAP.in + CAP.out) * 0.6;) put(fromBowl(random));
  return n;
}
// “6 颗葵花籽、3 粒玉米粒”
export function listOf(text) {
  const n = {}; for (const l of text) n[l] = (n[l] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a]).map((l) => (l === 'k' ? `${n[l]} 粒${PIECES[l].name}` : l === 'c' ? `${n[l]} 粒玉米` : `${n[l]} ${PIECES[l].unit}${PIECES[l].name}`)).join('、');
}
// 点粮堆说的话。where：点的是哪一堆
export function sayHoard(h, where, name, spot = '墙根') {
  const here = where === 'in' ? '屋里' : spot, a = h[where], other = where === 'in' ? h.out : h.in; if (!a) return '';
  return `${name}在${here}存了 ${a.length} 粒：${listOf(a)}。${other ? `${where === 'in' ? spot : '屋里'}还有 ${other.length} 粒。` : ''}`;
}
