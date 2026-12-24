// 小插画：一座小屋、一处特写的角落。颜色花纹都从 styles.js 来，加新的一项不用动这里
import { swatchUrl } from '../home/fabric.js';
import { itemOf } from '../sim/styles.js';

let n = 0;
const INK = '#6b4431';
// 图案填充：id 每次都新，免得几张图互相抢
function fills(list) { const ids = list.map(() => `w${++n}`); return [ids.map((d) => `url(#${d})`), `<defs>${list.map(([q, size = 14, turn = 0], i) => `<pattern id="${ids[i]}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"${turn ? ` patternTransform="rotate(${turn})"` : ''}><image href="${swatchUrl(q.sw, q.pat)}" width="${size}" height="${size}" preserveAspectRatio="none"/></pattern>`).join('')}</defs>`]; }
const draw = (w, h, body, cls = '') => `<svg class="art" viewBox="0 0 ${w} ${h}"${cls ? ` preserveAspectRatio="${cls}"` : ''} aria-hidden="true" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</svg>`;

const flags = (q, x0, x1, y, dip, k) => Array.from({ length: k }, (_, i) => { const t = (i + 0.5) / k, x = x0 + (x1 - x0) * t, w = (x1 - x0) / k / 2.3, a = y + dip * 4 * t * (1 - t); return `<path d="M${(x - w).toFixed(1)} ${a.toFixed(1)}h${(2 * w).toFixed(1)}l${-w.toFixed(1)} ${(w * 2.1).toFixed(1)}Z" fill="${q.sw[i % q.sw.length]}" stroke="none"/>`; }).join('') + `<path d="M${x0} ${y}Q${(x0 + x1) / 2} ${y + dip * 2} ${x1} ${y}" stroke="#9a6d49" stroke-width="1"/>`;
// 整套气氛：一座小屋，墙、屋顶、地、窗帘、灯、旗、桌面都是那一套的。没有楼的家（tower=false）画成矮围栏
export function cottage(parts, tower = true) {
  const at = (p) => itemOf('look', p, parts[p]), g = at('garland');
  const [[wall, roof, floor, drape, table], defs] = fills([[at('wall'), 22], [at('roof'), 17], [at('floor'), 13], [at('curtain'), 7], [at('table'), 26]]), lamp = at('light').sw[1];
  const desk = `<rect x="-40" y="70" width="192" height="18" fill="${table}" stroke="none"/><path d="M-40 70h192" stroke="#6b443140" stroke-width="1"/>`;
  if (!tower) return draw(112, 88, `${defs}${desk}<path d="M12 72V31q0-3 3-3h82q3 0 3 3v41Z" fill="${wall}"/>${flags(g, 17, 95, 33, 4, 8)}<path d="M30 72V56l13-10 13 10v16Z" fill="#ecd0a0"/><path d="m27 57 16-13 16 13" stroke-width="3" stroke="#bb6b52"/><path d="M38 72v-6q5-7 10 0v6" fill="#7a5038"/><circle cx="78" cy="61" r="10.5" fill="#fbeedb" stroke="#9db08a" stroke-width="3"/><path d="M8 74h96v5q0 2-2 2H10q-2 0-2-2Z" fill="#d8aa7e"/>`);
  const win = (x, y) => `<path d="M${x} ${y + 15}V${y + 5}q6-9 12 0v10Z" fill="${lamp}" fill-opacity=".65"/><path d="M${x - 1.6} ${y + 1}q5 2 4 13h-4ZM${x + 13.6} ${y + 1}q-5 2-4 13h4Z" fill="${drape}" stroke-width=".9"/>`;
  return draw(112, 88, `${defs}${desk}<path d="M20 75V34h72v41Z" fill="${wall}"/><path d="M56 6 12 33q-3 3 1 5h86q4-2 1-5Z" fill="${roof}"/><circle cx="56" cy="25" r="5" fill="${lamp}" fill-opacity=".75"/>
    ${flags(g, 24, 88, 40, 3.5, 9)}${win(28, 48)}${win(72, 48)}<path d="M49 73V60q7-10 14 0v13" fill="#8a5b40"/><path d="M16 73h80v4H16Z" fill="${floor}" stroke-width="1.2"/><circle cx="60" cy="67" r=".9" fill="#ffe1a8" stroke="none"/>`);
}
// 特写里的一样东西
export function prop(slot, q, thumbs) {
  if (thumbs?.has(`scene:${slot}:${q.k}`)) return thumbs.later('scene', `${slot}:${q.k}`);
  if (q.pat === 'none') return draw(64, 64, '<circle cx="32" cy="32" r="17" fill="#fff8ea" stroke="#c7a883" stroke-dasharray="4 5"/><path d="M24 40 40 24" stroke="#c7a883" stroke-width="2.4"/>');
  const [[f, f2], defs] = fills([[q, slot === 'toy' ? 12 : 22], [{ sw: [q.sw[1] || q.sw[0]], pat: 'plain' }]]), c = q.sw;
  const body = {
    blanket: `<path d="M8 24q0-5 7-6l31-7q9-1 10 5v26q0 5-5 7l-33 7q-9 1-10-6Z" fill="${f}"/><path d="M8 25q2 6 11 4l37-9M9 38q3 6 11 4l36-9" stroke-width="1.3"/><path d="M12 29.500q4 2 8 1l33-8" stroke="#fffaf0" stroke-width="1.200" stroke-dasharray="3 3"/>`,
    cushion: `<path d="M10 14q-1-6 6-4 16 4 32 0 7-2 6 4-4 18 0 36 1 6-6 4-16-4-32 0-7 2-6-4 4-18 0-36Z" fill="${f}"/><path d="M15 17q17 4 34 0M15 47q17-4 34 0" stroke="#fffaf0" stroke-width="1.200" stroke-dasharray="3 3"/>`,
    light: q.pat === 'sun' ? `<rect x="11" y="9" width="42" height="46" rx="5" fill="#cfe3ea"/><circle cx="40" cy="23" r="7" fill="${c[1]}" stroke="none"/><path d="M12 46q9-10 19-3t21-5v12q0 4-4 4H16q-4 0-4-4Z" fill="#b5c79a" stroke="none"/><path d="M32 9v46M11 32h42"/>` : `<path d="M31 33v18m-9 4q0-5 10-5t10 5Z" fill="${c[1]}"/><path d="M15 34 21 12q11-4 23 0l6 22q-17 4-35 0Z" fill="${c[0]}"/><path d="M27 12l-3 22m14-22 3 22" stroke="#fffaf0" stroke-width="1.600"/>`,
    shelter: { nest: `<path d="M6 36C3 17 61 17 58 36S9 55 6 36Z" fill="${f}"/><ellipse cx="32" cy="32" rx="17" ry="7" fill="${c[1]}"/>`, hood: `<path d="M7 50Q7 13 32 13t25 37Z" fill="${f}"/><path d="M20 50q0-23 12-23t12 23Z" fill="${c[1]}"/>` }[q.shows?.join()] || `<path d="M7 47Q7 10 32 10t25 37Z" fill="#abbf84"/><path d="M18 47q0-24 14-24t14 24Z" fill="#637f57"/><path d="M10 47c-1-9 45-9 44 0s-43 10-44 0Z" fill="${c[1]}"/>`,
    back: `<rect x="9" y="10" width="46" height="44" rx="6" fill="${f}"/><path d="M9 41h46v7q0 6-6 6H15q-6 0-6-6Z" fill="${f2}" fill-opacity=".7"/><path d="M17 41V27q7-9 14 0v14M40 41V30h8v11" fill="#fff3da"/>`,
    toy: `<circle cx="32" cy="34" r="18" fill="${f}"/><path d="M15 30q17 9 34 0M19 45q13-9 26 0M32 16q-9 17 0 36" stroke-opacity=".55"/>`,
  }[slot];
  return draw(64, 64, `${defs}${body}`);
}
// 特写的整套：真东西的小图，摆在那一套的墙和地前面
export function nook({ k, parts }, thumbs) { const [a, b] = itemOf('scene', 'back', parts.back).sw; return `<span class="art" style="--a:${a};--b:${b}">${thumbs.later('scene', `set:${k}`)}</span>`; }
