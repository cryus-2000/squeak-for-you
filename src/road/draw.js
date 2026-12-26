// 开门前的那幅小画：一条小路，小鼠叼着瓜子往小木屋走。底是纯色的，别的都不画。这里只管画和摆，怎么走在 loading.js。
// 每个会动的零件是单独一块 div，里头各放自己的一小张 svg：浏览器只会替 div 单独合成，svg 里面的东西要靠脚本那条线，页面一忙就停。
// 尺寸有两种格：小路和木屋的一格是 k 像素（木屋再乘 SB）；小鼠的一格是 k × MS。都按最大的样子画，不放大
const { min, max, round } = Math;
export const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => min(b, max(a, v)), part = (v, a, b) => cl((v - a) / (b - a)), soft = (t) => t * t * (3 - 2 * t);
export const CYC = 58, LAPS = 6; // 迈一圈走多远（小鼠的格）、一共走几圈
const f = (n) => +n.toFixed(1), L = 'stroke="#80503a" stroke-linecap="round" stroke-linejoin="round"', N = L + ' fill="none"';
const COAT = '#e8b078', DARK = '#cf9462', PINK = '#f3a9a0';

// —— 木屋：原点在门前地上。大写的颜色是灯光，夜里不跟着暗 ——
const ARCH = 'V-66C-84,-94 -70,-108 -47,-108C-24,-108 -10,-94 -10,-66V';
const HOUSE = `<g ${L} stroke-width="4"><path fill="#cf9a78" d="M52,-186V-240H82V-150Z"/><path fill="#f0cb98" d="M-104,0C-106,-40 -105,-90 -103,-132H103C106,-90 105,-40 104,0Z"/>
<path fill="#d98a72" d="M-128,-118C-104,-140 -62,-196 -40,-216C-20,-227 22,-227 40,-216C62,-196 104,-140 128,-118C131,-111 124,-108 116,-110C60,-117 -60,-117 -116,-110C-124,-108 -131,-111 -128,-118Z"/>
<path fill="#FFD27A" d="M-84,0${ARCH}0Z"/><circle cx="50" cy="-66" r="35" fill="#FFDF94"/></g>`;
const LEAF = `<g ${L} stroke-width="4"><path fill="#c98f5e" d="M-84,0${ARCH}0Z"/><circle cx="-24" cy="-50" r="3.500" fill="#80503a" stroke="none"/></g>`;
const FACE = `<g ${L} stroke-width="2.4" transform="translate(-4 -3) scale(1.08)"><circle cx="35" cy="-86" r="10" fill="${COAT}"/><circle cx="65" cy="-86" r="10" fill="${COAT}"/><g stroke="none" fill="${PINK}"><circle cx="35" cy="-86" r="5.6"/><circle cx="65" cy="-86" r="5.6"/></g><path fill="${COAT}" d="M29,-64C29,-80 39,-85 50,-85C61,-85 71,-80 71,-64C72,-48 62,-40 50,-40C38,-40 28,-48 29,-64Z"/><ellipse cx="50" cy="-55" rx="13" ry="10" fill="#fff1da" stroke="none"/><path fill="none" d="M37,-66Q41,-70.5 45,-66M55,-66Q59,-70.5 63,-66M46,-54Q48,-51.5 50,-54Q52,-51.5 54,-54"/><ellipse cx="50" cy="-59.5" rx="3.4" ry="2.5" fill="#e58d86" stroke="none"/><g fill="#ee9c8b" opacity=".6" stroke="none"><circle cx="36" cy="-58" r="4"/><circle cx="64" cy="-58" r="4"/></g><path fill="#fbe9c6" d="M50,-55C45,-52 41,-46 42,-38H58C59,-46 55,-52 50,-55Z"/><path fill="none" stroke-width="2" stroke="#6f4a3a" d="M50,-49V-40M46,-46L45.500,-40M54,-46L54.500,-40"/><g fill="${PINK}"><ellipse cx="40.5" cy="-45" rx="5" ry="4"/><ellipse cx="59.5" cy="-45" rx="5" ry="4"/></g></g>`;

// —— 小鼠：原点在肚子底下的地上，脸朝右 ——
const BODY = 'M-58,-42C-63,-78 -36,-100 -7,-98C24,-96 46,-76 46,-45C46,-20 27,-11 0,-10C-31,-9 -55,-15 -58,-42Z', HEAD = 'M0,-64C-1,-93 22,-110 46,-108C66,-106 77,-92 81,-76C88,-71 91,-63 87,-55C82,-46 68,-40 52,-37C36,-34 20,-36 11,-43C3,-49 0,-56 0,-64Z';
const TAIL = 'M-50,-30C-70,-17 -84,-24 -89,-40S-86,-68 -101,-72';
const leg = (c, w, b) => `<path stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none" d="M0,0Q${b},11 0,20"/>`, rim = '#80503a';
const paw = (c) => `<path ${L} fill="${c}" stroke-width="2.8" d="M-9,-1C-10,-7 -4,-9 1,-8C6,-8 12,-6 12,-1.5C12,1.5 8,1.5 5,1.3C0,2 -8,2 -9,-1ZM4,-3.5L7.5,-3"/>`;
// 名字、框（左、上、宽、高）、画。照着前后排：描边在后、填色在前，身子和头同一个颜色叠着，连着的地方就没有缝；近处的腿也是描边压在身子底下、填色盖在身子上头
const LEG = [-15, -14, 30, 48], PAW = [-13, -12, 28, 17], B = [-64, -102, 114, 97], H = [-5, -113, 98, 84];
const MOUSE = [
  ['shade', [-60, -4, 136, 16], '<ellipse cx="8" cy="4" rx="66" ry="7" fill="#8a5a34"/>'],
  ['tail', [-112, -80, 70, 60], `<path ${N} stroke-width="10" d="${TAIL}"/><path stroke-linecap="round" fill="none" stroke="${PINK}" stroke-width="4.8" d="${TAIL}"/>`],
  ['fh', LEG, leg(rim, 20, -4) + leg(DARK, 14.5, -4)], ['ff', LEG, leg(rim, 18, 4) + leg(DARK, 12.5, 4)], ['pfh', PAW, paw('#e2968c')], ['pff', PAW, paw('#e2968c')],
  ['earF', [35, -131, 40, 40], `<circle cx="55" cy="-111" r="18" fill="${DARK}" ${L} stroke-width="2.8"/><circle cx="56" cy="-110" r="11.5" fill="#e2968c"/>`],
  ['bodyO', B, `<path ${N} stroke-width="5.6" d="${BODY}"/>`], ['headO', H, `<path ${N} stroke-width="5.6" d="${HEAD}"/>`], ['nhO', LEG, leg(rim, 21, -4)], ['nfO', LEG, leg(rim, 18.5, 4)],
  ['body', B, `<path fill="${COAT}" d="${BODY}"/><g clip-path="url(#r-cB)"><ellipse cx="4" cy="-8" rx="52" ry="21" fill="#fff1da"/><path fill="#f6cf9d" opacity=".75" d="M-44,-66C-34,-86 -10,-90 8,-86C-6,-80 -30,-78 -44,-66Z"/></g>`],
  ['nh', LEG, leg(COAT, 15.5, -4)], ['nf', LEG, leg(COAT, 13, 4)], ['pnh', PAW, paw(PINK)], ['pnf', PAW, paw(PINK)],
  ['thigh', [-44, -58, 34, 28], `<path ${N} stroke-width="2.6" opacity=".55" d="M-41,-50C-29,-60 -12,-52 -13,-34"/>`],
  ['head', [-1, -111, 112, 85], `<path fill="${COAT}" d="${HEAD}"/><g clip-path="url(#r-cH)"><path fill="#fff1da" d="M98,-70C82,-72 70,-66 64,-56C56,-46 40,-43 16,-44L26,-26H100Z"/><ellipse cx="43" cy="-58" rx="11" ry="7.5" fill="#ee8877" opacity=".5"/></g>
<g transform="translate(77 -49) rotate(20)"><path fill="#fbe9c6" ${L} stroke-width="2.6" d="M-8,0C0,-7 12,-14 23,-11C33,-8 33,8 23,11C12,14 0,7 -8,0Z"/><path fill="#6f4a3a" d="M4,-4.5C12,-9.5 20,-10 25,-7.5C19,-6.5 11,-5 4,-4.5ZM3,0C12,-2.6 22,-2.6 29,0C22,2.6 12,2.6 3,0ZM4,4.5C12,9.5 20,10 25,7.5C19,6.5 11,5 4,4.5Z"/></g>
<path fill="#fff1da" d="M64,-60C70,-67 84,-68 87,-62C89,-56 85,-51 79,-50C71,-48 64,-52 64,-60Z"/><path ${N} stroke-width="2.6" d="M88.5,-62C88,-55 84,-51 78,-50.5C71,-49.5 65,-52 62,-58"/><ellipse cx="85.5" cy="-69" rx="6" ry="5" fill="#e58d86" ${L} stroke-width="2.4"/><path ${N} stroke-width="1.5" opacity=".55" d="M69,-59C61,-60 52,-58 46,-54M70,-55C63,-53 56,-49 52,-44"/>`],
  ['eye', [50, -87, 20, 21], '<ellipse cx="60" cy="-76" rx="7.8" ry="9" fill="#4a2d25"/><circle cx="63" cy="-79.5" r="3.1" fill="#fff"/><circle cx="57.5" cy="-72" r="1.6" fill="#fff" opacity=".85"/>'],
  ['earN', [-4, -132, 50, 54], `<circle cx="21" cy="-107" r="23" fill="${COAT}" ${L} stroke-width="2.8"/><circle cx="22.5" cy="-105.5" r="15" fill="${PINK}"/><path fill="${COAT}" d="M3,-92C13,-85 29,-84 40,-92C36,-78 9,-78 3,-92Z"/>`],
];

// 夜里：同一幅画换一遍颜色，木屋和小鼠都只暗一点点；大写的颜色不动
const dim = (r, g, b, p, q, s) => (html) => html.replace(/#[0-9a-f]{6}(?![\w-])/g, (c) => '#' + [[r, p], [g, q], [b, s]].map(([m, n], i) => round(min(255, parseInt(c.substr(1 + i * 2, 2), 16) * m + n)).toString(16).padStart(2, '0')).join('').toUpperCase());
const NIGHT = { home: dim(0.68, 0.6, 0.62, 12, 8, 24), rat: dim(0.9, 0.86, 0.88, 0, 0, 12) }, DAY = { home: String, rat: String };

// 一起动的几块，归到一个名字底下
const SAME = { bodyO: 'body', thigh: 'body', headO: 'head', nhO: 'nh', nfO: 'nf' };

// 整幅小画 WIDE 格宽，摆在那句话（底边在 words）底下的空当里，哪种屏幕都是同一幅。写进 root，回尺寸和每个零件
const WIDE = 372, SB = 0.55, MS = 0.42;
export function draw(root, w, h, night, words) {
  const C = night ? NIGHT : DAY, k = min(w / WIDE, (h - words - 16) / 190, 1.7), U = k * MS, hu = k * SB, G = min(words / k + (h - words) / k / 2 + 66, h / k - 20), x0 = (w / k - WIDE) / 2;
  const hxB = x0 + 288, mxB = hxB - 84 * SB - 94 * MS + 3, S = { k, U, G, SB, MS, hxB, mxA: mxB - CYC * LAPS * MS, mxB };
  const el = (n, [x, y, a, b], s, u = k, more = '') => `<div class="r-p" data-n="${n}" style="left:${f(x * u)}px;top:${f(y * u)}px;width:${f(a * u)}px;height:${f(b * u)}px;transform-origin:${f(-x * u)}px ${f(-y * u)}px"><svg viewBox="${f(x)} ${f(y)} ${f(a)} ${f(b)}">${s}</svg>${more}</div>`;
  const tuft = (x) => `<path d="M${x - 7},0Q${x - 7},-6 ${x - 10},-9M${x},0V-12M${x + 7},0Q${x + 7},-5 ${x + 11},-8"/>`;
  const road = `<div class="r-o" style="left:${f(x0 * k)}px;top:${f(G * k)}px">${el('road', [0, -16, WIDE, 24], `<g fill="none" stroke="${night ? '#8d82a0' : '#c39a70'}" stroke-width="2.4" stroke-linecap="round"><path d="M8,0C70,-1.500 130,1.200 190,0S310,-1 364,0"/>${tuft(86)}${tuft(172)}</g>`)}</div>`;
  // 小圆窗：脸从窗台底下冒上来，用圆框裁住
  const win = `<div class="r-win" style="left:${f((50 - 33) * hu)}px;top:${f(-99 * hu)}px;width:${f(66 * hu)}px;height:${f(66 * hu)}px"><div class="r-p" data-n="face" style="left:0;top:0;width:100%;height:100%;transform-origin:50% 100%"><svg viewBox="9 -108 82 82">${C.rat(FACE)}</svg></div></div>`;
  const house = `<div class="r-o" style="left:${f(hxB * k)}px;top:${f(G * k)}px">${C.home(el('house', [-134, -246, 268, 250], HOUSE, hu) + el('leaf', [-90, -112, 84, 118], LEAF, hu) + el('cross', [12, -104, 76, 76], `<path ${N} stroke-width="4" d="M50,-100V-32M16,-66H84"/>`, hu))}${win}${el('love', [-17, -17, 34, 30], `<path ${L} stroke-width="3" fill="#e59a88" d="M0,10C-9,2 -14,-2 -14,-8C-14,-15 -4,-16 0,-9C4,-16 14,-15 14,-8C14,-2 9,2 0,10Z"/>`, hu)}</div>`;
  root.innerHTML = `<svg width="0" height="0"><defs><clipPath id="r-cB"><path d="${BODY}"/></clipPath><clipPath id="r-cH"><path d="${HEAD}"/></clipPath></defs></svg>${house}${road}<div class="r-in" data-n="in"><div class="r-o" data-n="rat">${C.rat(MOUSE.map(([n, b, s]) => el(n, b, s, U)).join(''))}</div></div>`;
  const E = {}; for (const e of root.querySelectorAll('[data-n]')) for (const n of new Set([e.dataset.n, SAME[e.dataset.n] || e.dataset.n])) (E[n] ||= []).push(e);
  // 门洞：小鼠往里钻的时候，靠右那半边只露门洞里头那一块，身子是一点一点被门框挡住的；左边和门顶上放开，耳朵还在墙外头呢
  const pt = (x, y) => `${f((hxB + x * SB) * k)}px ${f((G + y * SB) * k)}px`, mx = f((hxB - 28 * SB) * k); S.door = `polygon(0 0,${mx}px 0,${pt(-28, -103)},${pt(-20, -96)},${pt(-12.5, -82)},${pt(-10, -66)},${f((hxB - 10 * SB) * k)}px 100%,0 100%)`;
  S.E = E; return S;
}
