// 外面什么天：纯数据，不碰 three。窗外、屋里的光、照着窝的太阳都看它
// kind：clear 晴 cloud 阴 rain 雨 snow 雪；gold 0~1，早晨和傍晚的斜阳有多浓
const { max, min } = Math, smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 哪天什么天气是定好的：同一天里不变，十天里大约六七天晴、两天阴、一天雨
export function forecast(date) { let h = (date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate()) >>> 0; h = Math.imul(h ^ (h >>> 7), 2654435761) >>> 0; h = Math.imul(h ^ (h >>> 13), 1597334677) >>> 0; const r = (h >>> 8) / 16777216; return r < 0.67 ? 'clear' : r < 0.88 ? 'cloud' : 'rain'; }
// look 这个窝的样子，back 特写背后选的是什么（雨天、雪天、傍晚，两边对得上），at 几点
export function skyOf({ look = {}, back = 'room', at = null } = {}) {
  const snowy = look.roof === 'snow' || look.table === 'snow', kind = snowy || back === 'snow' ? 'snow' : back === 'rain' ? 'rain' : back === 'dusk' || !at ? 'clear' : forecast(at);
  const h = at ? at.getHours() + at.getMinutes() / 60 : 12, day = h >= 6 && h < 19; // 夜里还开着白天的，当正午
  return { kind, gold: back === 'dusk' ? 1 : !day ? 0 : max(smooth(16.4, 18.4, h), 0.5 * (1 - smooth(6.6, 8.6, h))) };
}
// 拆成几个会慢慢变的数：grey 云有多厚，snow 雪，rain 雨，gold 斜阳（云厚了就淡）
export const mood = ({ kind, gold }) => { const grey = { clear: 0, cloud: 0.8, rain: 1, snow: 0.55 }[kind] ?? 0; return { grey, snow: +(kind === 'snow'), rain: +(kind === 'rain'), gold: gold * (1 - 0.6 * grey) }; };
// 片子里的傍晚也走这一个太阳：天色本来有多金，和片子要的 gold 取大的；low 是片子要的那一份，太阳挨着地平线，光浓得多。云厚一样淡下去
export const under = (m, gold = 0, out = {}) => { const low = gold * (1 - 0.6 * m.grey); return Object.assign(out, m, { gold: max(m.gold, low), low }); };
