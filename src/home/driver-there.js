// 开到旗子边上，停好了做什么：先看看你，再按自己的脾气做一件小事，然后左右看着等你再点。
// 人一直站在车上，前爪没离开横杆，动的是头、鼻子和背：nod 歪头，slump 趴低，sniff 闻，look 看哪儿
const { sin, cos, min, max } = Math, soft = (t, a, b) => { const q = max(0, min(1, (t - a) / 0.35)) * max(0, min(1, (b - t) / 0.35)); return q * q * (3 - 2 * q); };
export const PLACE = { diary: '日记本', guidebook: '图鉴', gifts: '小礼盒', care: '小篮子', pantry: '储物架', sign: '小木牌', box: '小纸箱', snapper: '小相机', dish: '小碟子', syrian: '布丁家', pearl: '汤圆家', striped: '团子家' };
const HOW = (S) => (S.flop ? 'rest' : S.sway ? 'sway' : S.eye ? 'tilt' : S.greedy ? 'greedy' : S.check || S.wash ? 'sniff' : 'around');
const SAY = { rest: '停好了，趴在横杆上歇一会儿', sway: '停好了，晃晃头认认地方', tilt: '停好了，歪着头看你', greedy: '停好了，闻闻有没有吃的', sniff: '停好了，凑过去闻闻', around: '停好了，直着脖子四处看' };
// 停在仓鼠家门口。host：里头那只叫什么、在干什么（ui/visit.js），eye 你在哪儿
function call(t, host, eye) {
  const o = { look: host || null, nod: 0, slump: 0, sniff: undefined, shut: undefined, status: '停在仓鼠家门口，往里头看' }; if (!host) return o; const { name, state } = host, q = (t - 1.2) % 6.2;
  if (state === 'asleep') { o.sniff = t > 1.2 && q < 3 ? 1 : undefined; o.nod = -0.35 * soft(q, 0.4, 3.4); o.status = `${name}睡着呢，隔着围栏轻轻闻一闻`; if (q > 4.4) o.look = eye; return o; }
  if (state !== 'up') { o.status = `到${name}家门口了，等它过来`; o.nod = 0.4 * soft(t, 0.6, 2.4); return o; }
  if (q < 3) { o.sniff = 1; o.slump = 0.25 * soft(q, 0, 3); o.status = `隔着围栏和${name}互相闻闻`; } else { o.nod = 0.7 * soft(q, 3, 5) * (q % 1.4 < 0.8 ? 1 : -1); o.status = `和${name}你看我、我看你`; if (q > 5.2) o.look = eye; } return o;
}
// t 停下来多久；at 旗子或者那样东西；eye 你在哪儿；side(a) 它左右手边远处的一点
export function there(S, t, { at, eye, side, dish, thing, pen, host }) {
  if (pen) return call(t, host, eye);
  const how = HOW(S), end = how === 'rest' ? 6.4 : 5.2, o = { look: eye, nod: 0, slump: 0, sniff: undefined, shut: undefined, status: SAY[how] };
  if (t < 1.5) { o.status = '到了，抬头看看你'; return o; }
  if (t < end) {
    const w = soft(t, 1.5, end); if (how === 'rest') { o.slump = w; o.shut = 0.6; o.look = null; } else if (how === 'sway') { o.nod = w * sin((t - 1.5) * 6); o.look = at; } else if (how === 'tilt') o.nod = 0.75 * w * (t % 3.4 < 1.9 ? 1 : -1);
    else if (how === 'greedy') { o.look = t < 3.6 ? at : dish; o.sniff = 1; } else if (how === 'sniff') { o.look = at; o.sniff = 1; o.slump = 0.25 * w; } else o.look = side(t < 2.7 ? 1 : t < 3.9 ? -1 : 0.4); return o;
  }
  const q = (t - end) % 5.4; o.status = thing && PLACE[thing] ? `停在${PLACE[thing]}旁边，等你再点一处` : '停在小旗子边上，等你再点一处'; o.look = q < 2 ? eye : q < 3.6 ? at : side(cos(t) > 0 ? 0.8 : -0.8); return o;
}
