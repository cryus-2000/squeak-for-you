export const svg = (i, e = 32) =>
  `<svg aria-hidden="true" viewBox="0 0 ${e} ${e}" xmlns="http://www.w3.org/2000/svg">${i}</svg>`;
export const ICONS = {
  music: svg(`<path d="M11 22V8l15-4v15M11 12l15-4" stroke-width="2.45"/>
    <ellipse cx="7.5" cy="23.3" rx="4.2" ry="3.35" transform="rotate(-18 7.5 23.3)" fill="#dc8f67"/>
    <ellipse cx="22.3" cy="20.1" rx="4.2" ry="3.35" transform="rotate(-18 22.3 20.1)" fill="#dc8f67"/>
    <path class="off" d="M4 3l24 26" stroke="#fff9eb" stroke-width="5"/><path class="off" d="M4 3l24 26" stroke-width="2.6"/>`),
  paw: svg(`<g fill="#f3ac91" stroke-width="1.65">
    <ellipse cx="11" cy="7" rx="3.2" ry="4.1"/><ellipse cx="21" cy="7" rx="3.2" ry="4.1"/>
    <ellipse cx="5" cy="15" rx="2.9" ry="3.6" transform="rotate(-17 5 15)"/>
    <ellipse cx="27" cy="15" rx="2.9" ry="3.6" transform="rotate(17 27 15)"/>
    <path d="M7 22q9-16 18 0 3 9-6 6l-3-1-3 1q-9 3-6-6Z"/></g>
    <path d="M11 22l2-2" stroke="#fff4dc"/>`),
  apple: svg(`<path d="M16 11Q3 5 4 17q3 14 12 10 8 4 12-10 1-12-12-6Z" fill="#ef8a77"/>
    <path d="M16 12q1-5-3-9M16 8q2-6 9-5-1 6-9 5Z" fill="#9ab775"/>
    <path d="M9 17q0-3 3-3" stroke="#ffe7cb"/>`),
  berry: svg(`<path d="M15 12Q5 12 5 3q9 0 10 9 2-10 12-7-2 8-12 7Z" fill="#91b575"/>
    <circle cx="21" cy="17" r="8" fill="#aaa5d5"/><circle cx="11" cy="21" r="8" fill="#8590c6"/>
    <path d="M7 20q1-3 4-3m8-4 3 3m-3 0 3-3" stroke="#e5e1fb"/>`),
  wash: svg(`<path d="M4 19q12-6 24 0-1 11-12 10T4 19Z" fill="#91becb"/>
    <path d="M4 19q4-3 8 0t8 0q4-3 8 0"/><circle cx="11" cy="10" r="5" fill="#c7e6e8"/>
    <circle cx="22" cy="6" r="3" fill="#ebfaf6"/><path d="M9 10l1-2M9 23l2 2" stroke="white"/>`),
  moon: svg(`<path d="M23 21A12 12 0 0 1 10 5a12 12 0 1 0 13 16Z" fill="#ffcf83"/>
    <path d="M17 6h7l-7 8h7m1-12h4l-3 4h4" stroke-width="1.6"/>`),
  bed: svg(`<path d="M3 20C1 7 30 7 29 20S3 33 3 20Z" fill="#f6abba"/>
    <ellipse cx="16" cy="18" rx="9.5" ry="4.2" fill="#c47478"/>
    <path d="M10 25q6 2 12 0M7 14l2-1" stroke="#ffe1d5"/>`),
  hood: svg(`<path d="M3 25Q3 6 16 6q13 0 13 19Z" fill="#abbf84"/>
    <path d="M9 25q0-12 7-12t7 12Z" fill="#637f57"/>
    <path d="M8 12q2-3 5-3M25 16l1 4" stroke="#f2f3ca"/>`),
  heart: svg(
    '<path d="M14 28C10 23 2 16 3 10 4 4 11 3 16 10 22 2 31 6 29 14 27 20 18 25 14 28Z" fill="#f09b84" stroke="#a25440"/><path d="M7 12Q7 9 10 9" stroke="#fff7e7" stroke-width="2.6"/>',
  ),
  sound: svg(
    '<path d="M4 12h5l7-6v20l-7-6H4Z" fill="#edb082"/><path d="M9 12v8" opacity=".55"/><path class="audible" d="M21 11Q26 16 21 21m4-14q9 9 0 18"/><path class="silent" d="m21 13 7 7m0-7-7 7"/>',
  ),
  light:
    svg(`<g class="dusk"><path d="M24 21A12 12 0 0 1 10 5a12 12 0 1 0 14 16Z" fill="#ffd88d"/><path d="M21 4q0 5 5 6-5 0-5 5-1-5-5-5 4-1 5-6Z" fill="#e6a163" stroke-width="1.5"/><circle cx="28" cy="17" r="1.5" fill="#be8054" stroke="none"/></g>
    <g class="dawn"><circle cx="16" cy="16" r="7.3" fill="#ffcf78"/><path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2"/></g>`),
  reset: svg('<path d="M6 14a10 10 0 1 1 1.5 8M5 7v8h8" stroke-width="2.5"/>'),
  nest: svg(
    `<path d="M11 26v14q0 3 4 3h19q4 0 4-4V26Z" fill="#efcf97"/>
    <path d="M5 28q-3-3 1-8L19 8q5-5 10-1l14 13q4 5-1 8l-5-1-14-12-14 13Z" fill="#cf8369"/>
    <path d="M16 43v-9c0-11 15-11 15 0v9Z" fill="#936851"/><path d="M21 21q-2-3 1-3l2 1q4-3 4 1l-4 4Z" fill="#e69474" stroke-width="1.4"/>
    <path d="M7 42h34M36 40q-7-7-2-9 4-1 4 7 3-9 7-6 3 4-7 10" fill="#a6b783"/>`,
    48,
  ),
  // 撒着玩的生葵花籽，黑白条；攒的瓜子是上面焦糖色那颗
  kernel: svg(
    '<path d="M7 24Q3 15 24 3q5 21-6 24-7 2-11-3Z" fill="#f3ead8"/><path d="M8 20Q9 12 21 6M11 24q3-5 11-15M16 25q5-4 7-11" stroke="#5b4c42" stroke-width="2" fill="none"/>',
  ),
  seed: svg(
    '<path d="M7 24Q3 15 24 3q5 21-6 24-7 2-11-3Z" fill="#c88b58"/><path d="M11 22q1-6 8-11M16 23q4-3 5-8" stroke="#ffdf9c"/>',
  ),
  blanket: svg(
    `<path d="M5 19q0-3 5-4L31 9l10 4q3 2 2 7v14l-23 6L7 35q-3-1-2-5Z" fill="#829c7b"/>
    <path d="M7 18q3-3 12 1l23-6M18 20v18M18 30l24-6M5 27l13 4" fill="none"/>
    <path d="m23 21 2 2 2-3m4-1 2 2 2-3m-12 14 2 2 2-3m4-1 2 2 2-3" stroke="#e6e8c3"/>
    <path d="m12 16 19-6 7 2-20 6Z" stroke="none" fill="#ccdbb4"/>`,
    48,
  ),
  cushion: svg(
    `<g transform="rotate(-9 24 24)">
    <path d="M5 10q0-5 6-3l5 2q8-3 16 0l6-2q6-2 5 4l-2 5q4 7 0 16l2 5q1 5-5 4l-5-2q-8 3-18 0l-5 2q-6 0-4-5l1-5q-3-6 0-15Z" fill="#ffe0b6"/>
    <path d="M15 11v25m17-25v25M9 17h30M9 31h30" stroke="#dd8c70" opacity=".7" stroke-width="5" stroke-linecap="butt"/>
    <circle cx="24" cy="24" r="2.2" fill="#d98166" stroke-width="1.3"/></g>`,
    48,
  ),
  lamp: svg(
    `<path d="M23 25v13m-9 4q0-5 10-5 10 0 10 5Z" fill="#c58a57"/>
    <path d="M35 25v8"/><circle cx="35" cy="34" r="1.8" fill="#f5ae64"/><circle cx="23" cy="24" r="6" fill="#ffca75"/>
    <path d="M8 25 14 8q9-4 19 0l6 17Z" fill="#ffd386"/>
    <path d="m18 10-4 11m9-11v11m5-11 4 11" stroke="#fff1bb" stroke-width="2.7"/>`,
    48,
  ),
  close: svg('<path d="m8 8 16 16M24 8 8 24" stroke-width="2.6"/>'),
  camera: svg('<path d="M4 10.5q0-2.5 2.5-2.5H10l2-3h8l2 3h3.5q2.5 0 2.5 2.5V24q0 2.5-2.5 2.5h-19Q4 26.5 4 24Z" fill="#f2d3a0"/><circle cx="16" cy="16.5" r="5.5" fill="#fffaf0"/><path d="M13.5 16q.5-2 2.5-2.3" stroke-width="1.5"/><circle cx="24" cy="12" r="1" fill="#d35232" stroke="none"/>'),
  memory: svg('<rect x="5" y="4" width="21" height="24" rx="2.5" transform="rotate(-6 16 16)" fill="#fffaf0"/><path d="m7.8 7.6 14.5-1.5 1.3 12.8-14.5 1.5Z" fill="#f3cf9d" stroke-width="1.5"/><path d="M16.3 17q-5-2.6-4.2-5.2 1.2-2 3.3.3 1.6-2.7 3.3-1.1 1.5 2.3-2.4 6Z" fill="#dc7c66" stroke-width="1.5"/>'),
  film: svg('<rect x="3" y="8" width="26" height="18" rx="3" fill="#d58b70"/><path d="M8 8v18M24 8v18M3 14h5m-5 6h5m16-6h5m-5 6h5" stroke-width="1.6"/><path d="m13.5 13 6 4-6 4Z" fill="#fffaf0" stroke-width="1.6"/>'),
  ball: svg('<circle cx="16" cy="16" r="11" fill="#f3cf9b"/><path d="M16 5q-7 11 0 22M16 5q7 11 0 22" fill="#dd8468"/><circle cx="16" cy="5.5" r="1.6" fill="#fff3dc"/>'),
  up: svg('<path d="m9 19 7-7 7 7" stroke-width="2.8"/>'),
  upstairs: svg('<path d="M4 27h6v-6h6v-6h6V9h6"/><path d="m5 13 6-7m-5 0h5v5" stroke="#c9694a"/>'),
  aside: svg('<path d="M4 28V9l10-5v24M4 28h24V17l-14-3"/><path d="M10 22h12m-4-4 4 4-4 4" stroke="#c9694a"/>'),
  downstairs: svg('<path d="M4 9h6v6h6v6h6v6h6"/><path d="m20 5 6 7m0-5v5h-5" stroke="#c9694a"/>'),
};
// 小头像：i 是 PETS 里的那一项，e 是编号。老五只的画法保持原样，后来的各有各的脸
const FACES = [
  { ear: [15, 14, 10.3], tilt: -5 },
  { ear: [12.8, 25, 12.2], tilt: 5 },
  { ear: [13, 17, 10], tilt: -2, belly: '#e8d6c6', curly: true, dim: true, eye: 4.3 },
  { ear: [13, 15, 11.2], tilt: -9, blaze: true, eye: 4.6 },
  { ear: [16, 12, 9.2], tilt: 6, mask: ['#ac7c61', 'M19 41Q32 23 45 41Q31 57 19 41', 1] },
  { ear: [14.6, 14.4, 10.6], tilt: -4, belly: '#fff6e6', inner: '#a5776a', mask: ['#7a574a', 'M21 43Q23 33 28 25Q32 20.5 36 25Q41 33 43 43Q38 54 32 54Q26 54 21 43', 0.88], pupil: '#4a1214', nose: '#a87268', whisker: '#c3a593' },
  { ear: [12.6, 24.5, 12.4], tilt: 4, belly: '#b4bac2', inner: '#d9a9a6', whisker: '#dfe3e8' },
  { ear: [14.6, 14.8, 10.4], tilt: -6, belly: '#fffdf8', pupil: '#8e2430', nose: '#f09a92' },
  { ear: [14, 14.8, 10.4], tilt: 5, belly: '#e2cfb3', ticks: '#5f4630' },
  { hamster: true, ear: [15.4, 14.6, 6.6], tilt: -4, belly: '#fff6e6', crescent: '#8a5733', brows: '#fff0d6', eye: 4.4 },
  { hamster: true, ear: [16.6, 14.4, 5.7], tilt: 4, belly: '#fffdf7', stripe: '#cdc3ba', eye: 4.9 },
  { hamster: true, ear: [16.6, 14.4, 5.8], tilt: -3, belly: '#fff8ec', stripe: '#544a45', eye: 4.8 },
];
// 自己挑的那几只：头像照着毛色、花纹、耳朵和毛型拼出来
export function faceOf(p) {
  const L = p.look, c = '#' + L.home.toString(16).padStart(6, '0'), m = L.mark, tint = '#' + (L.face || L.close[0]).toString(16).padStart(6, '0');
  return {
    ear: p.dumbo ? [12.6, 24.6, 12.2] : [14.5, 14.6, 10.5], tilt: p.dumbo ? 4 : -5, eye: 4.1, fill: m === 5 ? '#fbf3e6' : tint,
    belly: m === 1 ? '#' + (L.belly || 0xfff3da).toString(16).padStart(6, '0') : '#fff8ec', blaze: m === 6, patch: m === 5 ? c : '', wool: p.curl ? (m === 5 ? '#fbf3e6' : tint) : '', shine: p.satin, dim: m !== 1,
    pupil: L.ruby ? '#7c1c28' : L.eye ? '#45171b' : '', whisker: L.dark || m === 3 || m === 4 ? '#b79c8b' : '',
  };
}
export function portrait(i, e) {
  const f = i.look ? faceOf(i) : FACES[e] || FACES[0], [s, r, a] = f.ear, curly = !!f.curly, eye = f.eye || 3.9;
  const both = (l) => [false, true].map((c) => `<g transform="${c ? 'translate(64) scale(-1 1)' : ''}">${l()}</g>`).join('');
  // 仓鼠：头更扁更宽，腮帮子鼓出来
  const head = f.hamster
    ? 'M11 27C16 16 23 13.5 32 13.5S48 16 53 27Q56.5 33 57.5 40Q58 53 45 54.5Q38 57 32 57T19 54.5Q6 53 6.5 40Q7.5 33 11 27Z'
    : 'M12 27C17 15 22 12 32 12S47 15 52 27Q61 47 44 50C40 52 38 56 32 56S24 52 20 50Q3 47 12 27Z';
  const belly = f.hamster
    ? 'M7.5 41Q15 39 20 41.5Q26 41 28.5 36.5Q32 33.5 35.5 36.5Q38 41 44 41.5Q49 39 56.5 41Q57 52 45 53.5Q38 56 32 56T19 53.5Q7 52 7.5 41Z'
    : `M14 44C20 47 23 42 26 39${f.blaze ? ' 30 32 28 14 34 13 39 23 32 34 38 39' : ' 29 36 35 36 38 39'}Q43 45 50 44C47 50 42 48 37 53Q32 57 27 53C21 48 17 50 14 44`;
  const eyeY = f.hamster ? 32 : 31.3, eyeX = f.hamster ? 20 : 21.4;
  return svg(
    `<g transform="rotate(${f.tilt} 32 32)" stroke="#603f32" stroke-width="1.8">
    ${both(
      () => `<circle cx="${s}" cy="${r}" r="${a}" fill="${i.ear}"/>
      <circle cx="${s + 0.2}" cy="${r + 0.9}" r="${a - (f.hamster ? 2.5 : 3.1)}" fill="${f.inner || '#f6b49f'}" stroke="none"/>
      ${f.hamster ? '' : `<path d="M${s - 4} ${r}q1-4 5-4" stroke="#ffe3cf" stroke-width="2.4"/>`}`,
    )}
    <path d="${head}" fill="${f.fill || i.coat}"/>
    <path d="${belly}" fill="${f.belly || '#fff3da'}" stroke="none"/>
    ${f.stripe ? `<path d="M32 14.5Q34.2 20 32.6 26.5Q32 28 31.4 26.5Q29.8 20 32 14.5Z" fill="${f.stripe}" stroke="none"/>` : ''}
    ${f.ticks ? `<path d="M32 17v4M26.5 19l.8 3.6M37.5 19l-.8 3.6M29.2 24l.4 3M34.8 24l-.4 3M18 25l1.6 2.6M46 25l-1.6 2.6" stroke="${f.ticks}" stroke-width="1.3" opacity=".55"/>` : ''}
    ${f.patch ? `<path d="M36 27Q37 20.500 44 21.500Q51 24 50.500 32Q49 38 43 37.500Q36 35 36 27" fill="${f.patch}" stroke="none"/><path d="M20 18.500q4-3 7-1-1 4-5 3.500Z" fill="${f.patch}" stroke="none"/>` : ''}
    ${f.wool ? `<path d="M13 27Q8 20 16 18Q16 10 24 13Q30 5 36 12Q44 8 46 16Q55 14 52 24Q47 20 43 21Q38 16 33 19.500Q27 15.500 23 20.500Q17 20 13 27Z" fill="${f.wool}"/>` : ''}
    ${f.shine ? '<path d="M22 19Q30 14.500 39 17.500" stroke="#fff" stroke-width="2.6" opacity=".6"/>' : ''}
    ${curly ? '<path d="M13 27Q8 20 16 18Q16 10 24 13Q30 5 36 12Q44 8 46 16Q55 14 52 24" fill="#514547"/><path d="M29 21q3-9 7-3l-4 7Z" stroke="none" fill="#fff9ed"/>' : ''}
    ${f.blaze ? '<path d="M31 13Q36 29 43 43L22 44Q32 31 31 13" fill="#fff6df" stroke="none"/>' : ''}
    ${f.mask ? `<path d="${f.mask[1]}" fill="${f.mask[0]}" stroke="none"${f.mask[2] < 1 ? ` opacity="${f.mask[2]}"` : ''}/>` : ''}
    ${both(
      () => `${f.crescent ? `<path d="M10.5 32Q8.2 38 11.5 43.5" stroke="${f.crescent}" stroke-width="2.6" opacity=".8"/>` : ''}${f.brows ? `<ellipse cx="22.5" cy="24.8" rx="3" ry="1.9" transform="rotate(-18 22.5 24.8)" fill="${f.brows}" stroke="none"/>` : ''}
      <circle cx="${eyeX}" cy="${eyeY}" r="${eye}" fill="${f.pupil || '#34221d'}" stroke="${curly && !f.wool ? '#886f5b' : 'none'}" stroke-width=".85"/>
      <circle cx="${eyeX - 1.2}" cy="${eyeY - 1.2}" r="1.3" fill="white" stroke="none"/>
      <ellipse cx="${f.hamster ? 14.2 : 17.1}" cy="${f.hamster ? 41.5 : 38}" rx="4.1" ry="2.3" fill="#fd9e87" stroke="none" opacity="${f.dim ? 0.62 : f.hamster ? 0.75 : 0.9}"/>
      <path d="${curly ? 'M21 42Q6 32 7 39Q8 43 11 40M21 44Q5 43 9 49' : f.hamster ? 'M21 44.5 10 43m11.5 4L11 48.5' : 'M21 42 4 39m17 6L5 48'}" stroke-width="1.35" stroke="${curly ? '#f1cbb1' : f.whisker || '#855743'}"/>
      <path d="M32 45q-1 4-5 2" stroke-width="1.6"/>`,
    )}
    <path d="M28 41q4-3 8 0 0 3-4 4-4-1-4-4Z" fill="${f.nose || '#e6867c'}" stroke-width="1.55"/>
    <path d="M30 41h1" stroke="#fff0d7" stroke-width="1.4"/>
  </g>`,
    64,
  );
}

// 还没到的那位：只看得出个头和耳朵，认不出是谁
export const shade = (hamster) => svg(`<g stroke="none" fill="currentColor"><circle cx="${hamster ? 16.5 : 15}" cy="15" r="${hamster ? 6.5 : 11}"/><circle cx="${hamster ? 47.5 : 49}" cy="15" r="${hamster ? 6.5 : 11}"/><path d="${hamster ? 'M11 27C16 16 23 13.5 32 13.5S48 16 53 27Q56.5 33 57.5 40Q58 53 45 54.5Q38 57 32 57T19 54.5Q6 53 6.5 40Q7.5 33 11 27Z' : 'M12 27C17 15 22 12 32 12S47 15 52 27Q61 47 44 50C40 52 38 56 32 56S24 52 20 50Q3 47 12 27Z'}"/></g>`, 64);

// 小窝里的工具、面板和特写新动作的图标
Object.assign(ICONS, {
  car: svg('<path d="M3.5 21v-5h11v-3h2v3h6q6 0 6 5Z" fill="#e39a7c"/><path d="M11 8.5h9M18.5 8.5 16.5 16" stroke-width="2"/><circle cx="9" cy="22.5" r="4.2" fill="#f3cf8f"/><circle cx="23" cy="23" r="3.7" fill="#f3cf8f"/><circle cx="9" cy="22.5" r=".9" fill="currentColor"/><circle cx="23" cy="23" r=".9" fill="currentColor"/>'),
  wand: svg('<path d="M4 29 21 7" stroke-width="2.6"/><path d="M21 7q7 1 6 8" stroke-width="1.7"/><path d="M27 15q-5 3-3 9 5-2 3-9Z" fill="#e39a7c"/><path d="M27 15q-1 6 4 8 1-6-4-8Z" fill="#f3cf8f"/><path d="M27 15q-3 5 1 11 3-6-1-11Z" fill="#a5b985"/><circle cx="27" cy="14.5" r="2" fill="#f0bb54" stroke-width="1.5"/>'),
  feather: svg('<path d="M7 27Q5 13 25 4q4 14-7 20-6 3-11 3Z" fill="#f0b98f"/><path d="M4 30 20 11" stroke-width="1.9"/><path d="m12 21 1-6m3 3 6-1" stroke-width="1.5"/>'),
  glad: svg('<circle cx="7.5" cy="9" r="5" fill="#e3b083"/><circle cx="24.500" cy="9" r="5" fill="#e3b083"/><path d="M16 6q12 0 12 12 0 10-12 10T4 18Q4 6 16 6Z" fill="#f1cf9f"/><path d="M8.500 17q2.200-3 4.400 0m6.200 0q2.200-3 4.400 0"/><path d="M11.500 21.500q4.500 4.500 9 0"/><path d="M16 19.500v1.500" stroke-width="2.600"/>'),
  tissue: svg('<path d="M10 15Q8 6 13 3q3 3 6 0 5 4 3 12Z" fill="#fffaf0"/><path d="M14 13q-1-4 1-6m4 6q1-3 0-6" stroke-width="1.4"/><path d="M3 15h26v12q0 2-2 2H5q-2 0-2-2Z" fill="#e6a28a"/><path d="M8 15h16" stroke="#8f4f3c" stroke-width="3"/><path d="M8 22h4m4 0h4m4 0h1" stroke="#fff0da"/>'),
  note: svg('<path d="M6 4h20v21l-5 4H6Z" fill="#ffe9ad"/><path d="M26 25h-5v4" fill="#f0c978"/><path d="m10 11 2 2 3-4m3 2h4M10 19l2 2 3-4m3 2h4" stroke-width="1.9"/>'),
  book: svg('<path d="M7 3h17q2 0 2 2v22q0 2-2 2H7q-2 0-2-2V5q0-2 2-2Z" fill="#dc8f73"/><path d="M10 3v26" stroke-width="1.7"/><path d="M14 9h8v6h-8Z" fill="#fff3dc" stroke-width="1.6"/><path d="M21 29v-7l-2 1.500-2-1.500v7" fill="#a8b883" stroke-width="1.5"/>'),
  tin: svg('<path d="M4 13h24v13q0 3-3 3H7q-3 0-3-3Z" fill="#a9bd8a"/><path d="M3 9q0-3 3-3h20q3 0 3 3v4H3Z" fill="#c7d3a4"/><path d="M16 26q-7-4-5-8 3-3 5 1 2-4 5-1 2 4-5 8Z" fill="#ee9d86" stroke-width="1.5"/><path d="M8 9.500h6" stroke="#f3f6df"/>'),
  gear: svg('<path d="M4 9h24M4 16h24M4 23h24" stroke-width="2.2"/><circle cx="11" cy="9" r="3.5" fill="#f0bd74"/><circle cx="21" cy="16" r="3.5" fill="#e6957a"/><circle cx="13" cy="23" r="3.5" fill="#a9bd8a"/>'),
  home: svg('<path d="M5 14v13q0 2 2 2h18q2 0 2-2V14" fill="#f2d3a0"/><path d="M2 16 16 3l14 13Z" fill="#d58b70"/><path d="M12 29v-6q0-4 4-4t4 4v6Z" fill="#8f6550"/>'),
  bowl: svg('<path d="M6 16q2-6 6-4 3-5 7-1 5-3 7 5Z" fill="#dda364"/><path d="M3 16h26q-1 11-9 12h-8Q4 27 3 16Z" fill="#c9d3ab"/><path d="M8 21q7 3 16 0" stroke="#f7f8e6"/>'),
  drop: svg('<path d="M16 3q10 12 10 17a10 9.500 0 0 1-20 0Q6 15 16 3Z" fill="#9cc7d2"/><path d="M11 20q0 4 4 5" stroke="#eefafa"/>'),
  bedding: svg('<path d="M3 25q3-11 13-11t13 11q-2 4-13 4T3 25Z" fill="#ecd09a"/><path d="M8 23q3-4 5-1m2-4q4-2 5 1m-2 6q4-3 6 0" stroke-width="1.7"/><path d="M12 9q0-5 4-5t3 4-4 2" stroke-width="1.7"/>'),
  view: svg('<ellipse cx="16" cy="17" rx="12.5" ry="6" fill="#f2d3a0"/><circle cx="16" cy="13" r="5" fill="#e3b083"/><path d="m8 25-4-2.500 1-4.500"/>'),
  turn: svg('<path d="M25 11A11 11 0 1 0 27 17M26 4v8h-8" stroke-width="2.5"/>'),
  cupboard: svg('<path d="M5 4h22v22H5Z" fill="#e2b27a"/><path d="M16 4v22M5 26v3m22-3v3M13 15v2m6-2v2"/>'),
  dice: svg('<rect x="4" y="7" width="17" height="17" rx="4.5" transform="rotate(-12 12 15)" fill="#f6d9a8"/><path d="M9 13.500h.1M15 18.500h.1M12.200 16h.1" stroke-width="3"/><path d="M23 4q0 4 4 4.600-4 .6-4 4.600-.6-4-4.500-4.600Q22.400 8 23 4Z" fill="#ee9d86" stroke-width="1.500"/>'),
  plus: svg('<path d="M16 7v18M7 16h18" stroke-width="2.600"/>'),
  tidy: svg('<path d="M5 28 17 16" stroke-width="3"/><path d="M22 3q0 6 6 7-6 1-6 7-1-6-7-7 6-1 7-7Z" fill="#f5c465" stroke-width="1.7"/><path d="M8 4q0 4 4 4-4 1-4 5-1-4-5-5 4 0 5-4Z" fill="#ee9d86" stroke-width="1.5"/>'),
  parcel: svg('<path d="M5 13h22v15H5Z" fill="#dcae78"/><path d="M5 13 1 8l11-1 4 6m11 0 4-5-11-1-4 6" fill="#edc794"/><g fill="#8f5a3c" stroke="none"><circle cx="12.4" cy="20.6" r="1.3"/><circle cx="16" cy="18.900" r="1.4"/><circle cx="19.600" cy="20.6" r="1.3"/><path d="M12.800 24.600q3.200-4.400 6.400 0-.6 1.700-3.200 1t-3.200-1Z"/></g>'),
  check: svg('<path d="m5 17 8 8L27 7" stroke-width="3"/>'),
  lock: svg('<path d="M7 14h18v14H7Z" fill="#e8c792"/><path d="M11 14V9q0-5 5-5t5 5v5M16 19v4"/>'),
  call: svg('<path d="M4 6h24v16H15l-7 6v-6H4Z" fill="#ffe7c0"/><path d="M10 12h12m-12 5h7"/>'),
  yogurt: svg('<path d="M5 15h17l-2 12q0 2-2 2H9q-2 0-2-2Z" fill="#fff6e8"/><path d="M4 15q0-5 5-4 3-5 8-2 6-1 6 6Z" fill="#fffdf7"/><path d="m18 11 9-8m-1-1q4 0 3 4" stroke-width="2.2"/><path d="M8 21q6 3 12 0" stroke="#e39a8c"/>'),
  peek: svg('<path d="M7 19V9q0-5 4-5 3 0 3 4h4q0-4 3-4 4 0 4 5v10Z" fill="#e3b083"/><circle cx="12.5" cy="13.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="19.5" cy="13.5" r="1.4" fill="currentColor" stroke="none"/><path d="M3 18h26v11H3Z" fill="#d8ab74"/><path d="M8 18q0 4 2.500 4t2.500-4m6 0q0 4 2.500 4t2.500-4" fill="#f4b8a4" stroke-width="1.6"/>'),
  stand: svg('<path d="M9 29q-2-12 3-15h8q5 3 3 15Z" fill="#e3b083"/><path d="M13 28q-1-9 3-11 4 2 3 11Z" fill="#fff0d9" stroke="none"/><path d="M10 8Q6 6 8 3q3-2 5 0h6q2-2 5 0 2 3-2 5 0 7-6 7t-6-7Z" fill="#e3b083"/><path d="M12 19l-3-2m11 2 3-2"/><circle cx="13.5" cy="8.500" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.5" cy="8.500" r="1.2" fill="currentColor" stroke="none"/>'),
  scale: svg('<path d="M10 11q0-7 6-7t6 7Z" fill="#e3b083"/><path d="M4 12q12 3 24 0" stroke-width="2.6"/><path d="M16 14v4"/><path d="M8 18h16q4 0 4 4v4q0 3-3 3H7q-3 0-3-3v-4q0-4 4-4Z" fill="#cfe0dc"/><path d="M10 21.500h12v4H10Z" fill="#fff8e6" stroke-width="1.6"/>'),
  pouch: svg('<path d="M4 18Q5 6 16 6t12 12q3 9-6 9-3 2-6 2t-6-2q-9 0-6-9Z" fill="#e8b277"/><path d="M4 19q5-3 9 2-1 6-5 6-5-1-4-8Zm24 0q-5-3-9 2 1 6 5 6 5-1 4-8Z" fill="#fff0d9" stroke-width="1.5"/><circle cx="11.5" cy="14" r="1.6" fill="currentColor" stroke="none"/><circle cx="20.5" cy="14" r="1.6" fill="currentColor" stroke="none"/><path d="M14.500 19h3l-1.500 2Z" fill="#e58a7d" stroke-width="1.3"/>'),
  tickle: svg('<path d="M3 24Q3 13 13 13q8 0 8 11Z" fill="#e3b083"/><path d="M17 15q-1-4 2-4t3 4q6 3 6 7 0 3-6 2h-5" fill="#e3b083"/><path d="M4 24q-4 5 4 5" stroke-width="1.8"/><path d="m22 18 2 1.200" stroke-width="2.2"/><path d="M5 10q1.500-3 3 0t3-1M7 5q1.500-3 3 0t3-1" stroke="#c9694a" stroke-width="2.2"/>'),
});

// 图鉴小知识的插图，一页一幅。没翻开的那页，同一幅只留铅笔线
const ART = { r: '#e3b083', b: '#a9a3a8', c: '#fbeed8', d: '#8f7463' };
// 正脸一只：x y 是脸中间，k 大小，a 歪多少度，eyes 眼睛画成什么样
const mug = (x, y, k, fill, a = 0, eyes = 'dot') => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><circle cx="-9" cy="-10" r="6.500" fill="${fill}"/><circle cx="9" cy="-10" r="6.500" fill="${fill}"/><circle cx="-9" cy="-9.500" r="3" fill="#f6b49f" stroke="none"/><circle cx="9" cy="-9.500" r="3" fill="#f6b49f" stroke="none"/><path d="M-12-3Q-9-13 0-13T12-3Q15 9 5 10.500 2 13 0 13t-5-2.500Q-15 9-12-3Z" fill="${fill}"/>${{
  dot: '<circle class="ink" cx="-5.500" cy="-1" r="1.700"/><circle class="ink" cx="5.500" cy="-1" r="1.700"/>',
  nap: '<path d="M-8-1q2.500 2.500 5 0m6 0q2.500 2.500 5 0"/>',
  big: '<circle cx="-6" cy="-1.500" r="4.600" fill="#fff9ed"/><circle cx="6" cy="-1.500" r="4.600" fill="#fff9ed"/><circle class="ink" cx="-6" cy="-1.500" r="2.600"/><circle class="ink" cx="6" cy="-1.500" r="2.600"/>',
}[eyes]}<path d="M-10 3.500-16 2m6 4-6 1.500M10 3.500 16 2m-6 4 6 1.500" stroke-width="1"/><ellipse cx="0" cy="4" rx="2" ry="1.500" fill="#e6867c" stroke-width="1.200"/><path d="M0 5.500V7m-2.500.500q1.500 1.500 2.500-.500 1 2 2.500.500" stroke-width="1.200"/><g stroke="none" fill="#fd9e87"><ellipse class="blush" cx="-8.500" cy="4" rx="2" ry="1.300"/><ellipse class="blush" cx="8.500" cy="4" rx="2" ry="1.300"/></g></g>`;
// 侧着身子一只，脸朝右；k 取负就朝左
const run = (x, y, k, fill, more = '') => `<g transform="translate(${x} ${y}) scale(${k} ${Math.abs(k)})"><path d="M-13 5Q-24 9-27 0"/><path d="M-14 7Q-17-8-2-9q5 0 8 2 8 0 12 7 1 4-5 5l-4 2Z" fill="${fill}"/><circle cx="4.500" cy="-8" r="4.200" fill="${fill}"/><circle class="ink" cx="10.500" cy="-2" r="1.500"/><path d="M-9 7v3m5-3v3M6 7v3m4-4 1 3"/>${more}</g>`;
const kernel = (x, y, a = 0, k = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0-7Q6 0 0 6-6 0 0-7Z" fill="#c88b58"/>`;
const ground = '<path d="M6 53q26-4 52 0"/>';
const art = (s) => svg(s, 64);
export const SKETCH = {
  brux: art(`${mug(32, 34, 1.5, ART.r, -5, 'nap')}<path d="M28.500 46.500v6h3.500v-6m0 0v6h3.500v-6" fill="#ffd98f" stroke-width="1.700"/><path d="M5 24q3-4 0-8m5 10q4-6 0-12M59 24q-3-4 0-8m-5 10q-4-6 0-12" stroke="#c9694a"/>`),
  boggle: art(`${mug(32, 36, 1.6, ART.b, 4, 'big')}<path d="M14 25l-6-3m7-3-4-5m39 11 6-3m-7-3 4-5" stroke="#c9694a"/>`),
  tickle: art(`${run(29, 40, 1.35, ART.r)}${ground}<path d="M18 17q3-6 6 0t6-2m-9-8q3-6 6 0t6-2" stroke="#c9694a"/>`),
  wash: art(`${mug(32, 31, 1.45, ART.c, -4, 'nap')}<path d="M17 47q-3-9 5-11 5 3 2 10m23 1q3-9-5-11-5 3-2 10" fill="#f6b49f"/><circle cx="53" cy="17" r="4" fill="#c7e6e8"/><circle cx="10" cy="22" r="3" fill="#c7e6e8"/><circle cx="57" cy="27" r="2" fill="#c7e6e8"/>`),
  groom: art(`${mug(22, 41, 1.12, ART.c, 8, 'nap')}${mug(43, 33, 1.12, ART.b, -20)}<path d="M20 19q-6-4-4-7 3-3 5 1 2-4 5-1 2 4-6 7Z" fill="#ee9d86"/>`),
  play: art(`${mug(33, 20, 1.05, ART.d, -8)}${mug(31, 45, 1.05, ART.c, 172)}<path d="M9 34q-4-5 0-10m46 22q4-5 0-10" stroke="#c9694a"/>`),
  chase: art(`${run(46, 28, 0.82, ART.r)}${run(24, 42, 0.95, ART.d)}<path d="M4 30h10M6 24h6m18 30h26" />`),
  greet: art(`${run(18, 40, 0.98, ART.r)}${run(47, 40, -0.98, ART.b)}<path d="M4 51q28-4 56 0"/><path d="M29 24q-1-4 2-6m4 6q1-4-1-7" stroke="#c9694a"/>`),
  huddle: art(`${mug(32, 21, 0.92, ART.c, 4, 'nap')}${mug(18, 38, 0.98, ART.b, -12, 'nap')}${mug(45, 39, 0.98, ART.r, 11, 'nap')}<path d="M4 48q28 16 56 0-2 11-28 11T4 48Z" fill="#f6abba"/>`),
  steal: art(`${mug(17, 38, 1.1, ART.r, -14)}${mug(48, 38, 1.1, ART.d, 14)}${kernel(32, 41, 90, 1.3)}<path d="M26 21l-5-5m17 5 5-5M32 19v-7" stroke="#c9694a"/>`),
  carry: art(`${run(26, 40, 1.2, ART.d)}${kernel(49, 40, 80, 1.3)}${ground}<path d="M5 26h8m-6-6h5"/>`),
  peek: art(`<g>${mug(32, 26, 1.35, ART.r)}</g><path d="M8 34h48v21H8Z" fill="#d8ab74"/><path d="M18 34q0 6 4 6t4-6m12 0q0 6 4 6t4-6" fill="#f4b8a4"/>`),
  learn: art(`<path d="M10 49q-8 0-6-9"/><path d="M13 50q-3-21 4-27h16q8 6 5 27Z" fill="${ART.r}"/><path d="M19 49q-2-15 6-18 7 3 6 18Z" fill="${ART.c}" stroke="none"/><path d="M18 32l4 5"/>${mug(25, 18, 1, ART.r)}<path d="M35 31q7 1 10-5m0 0 1-3.500m-1 3.500 3-2m-3 2 3.500.500" stroke-width="1.700"/><path d="M5 50q21 4 42 0" stroke-width="2.600"/><path d="M10 53h32v6H10Z" fill="#cfe0dc"/><path d="M20 56h12" stroke-width="1.500"/><path d="m49 41 4 4 8-10" stroke="#7d9360" stroke-width="3.200"/>`),
  stand: art(`<path d="M46 53q12 3 13-9"/><path d="M20 56q-2-26 4-31h15q7 6 6 31Z" fill="${ART.r}"/><path d="M26 54q-2-18 6-21 8 3 6 21Z" fill="${ART.c}" stroke="none"/><path d="M23 34l5 6m14-6-5 6"/>${mug(32, 19, 1.05, ART.r)}${ground}`),
  whisker: art(`${mug(32, 34, 1.55, ART.b)}<path d="M21 42 3 35m18 10L4 49m18-1L8 58M43 42l18-7m-18 10 17 4m-18-1 14 10" stroke-width="1.500"/>`),
  dig: art(`${run(33, 34, 1.15, ART.r)}<path d="M4 47q12-9 24 2 14 5 32-1v9H4Z" fill="#a9825c"/><circle cx="11" cy="30" r="2" fill="#a9825c"/><circle cx="6" cy="37" r="1.500" fill="#a9825c"/><circle cx="17" cy="23" r="1.500" fill="#a9825c"/>`),
  gnaw: art(`<path d="M5 47 48 22q6-2 8 2t-3 7L10 56q-5 1-7-3t2-6Z" fill="#b98352"/><path d="M39 27l-1-14m1 0q-9-1-9-8 9 0 9 8Zm0 0q1-8 9-9 1 8-9 9Z" fill="#a6b783"/><path d="M24 37q4 0 3 5 5-1 5 4" fill="#f3dcb4"/><path d="M12 46l5 3"/>`),
  nest: art(`<path d="M6 36q26 14 52 0-1 20-26 20T6 36Z" fill="#ecd09a"/><path d="M14 38q-3-16 8-14 3-10 11-3 9-6 11 4 10 0 6 13-18 9-36 0Z" fill="#fffaf0"/><path d="M22 26q1 6 6 7m5-11q0 6-3 9m13-6q-1 6-7 8" stroke-width="1.500"/>`),
  hide: art(`<path d="M9 28h46v28H9Z" fill="#dcae78"/><path d="M9 28 3 18l22-3 7 13 7-13 22 3-6 10" fill="#edc794"/><path d="M20 56V46q0-10 12-10t12 10v10Z" fill="#6d4a35"/><circle cx="27" cy="46" r="2.600" fill="#fff6e0" stroke="none"/><circle cx="37" cy="46" r="2.600" fill="#fff6e0" stroke="none"/>`),
  sleep: art(`<path d="M52 46q8-6 6-15"/><path d="M8 50q-3-24 22-25 24 1 23 25Z" fill="${ART.b}"/>${mug(21, 42, 0.98, ART.b, -16, 'nap')}<path d="M4 52h56"/><path d="M34 14h8l-8 8h8m7-17h6l-6 6h6" stroke="#c9694a"/>`),
  pouch: art(`<circle cx="18" cy="17" r="6" fill="${ART.r}"/><circle cx="46" cy="17" r="6" fill="${ART.r}"/><path d="M14 27Q18 11 32 11t18 16q12 8 9 18-3 12-16 9-5 4-11 4t-11-4Q8 57 5 45 2 35 14 27Z" fill="${ART.r}"/><path d="M6 43q7-9 17-2 1 12-7 13-10-1-10-11Zm52 0q-7-9-17-2-1 12 7 13 10-1 10-11Z" fill="${ART.c}"/><circle class="ink" cx="24" cy="29" r="2.600"/><circle class="ink" cx="40" cy="29" r="2.600"/><ellipse cx="32" cy="37" rx="3" ry="2.200" fill="#e6867c"/><path d="M32 39v3m-4 .500q3 2 4-.500 1 2.500 4 .500"/>`),
  hoard: art(`<path d="M5 54q7-24 27-26 20 2 27 26Z" fill="#ecd09a"/>${kernel(21, 47, 30, 1.2)}${kernel(33, 49, -20, 1.2)}${kernel(44, 47, 60, 1.2)}${kernel(27, 38, -50, 1.2)}${kernel(38, 37, 25, 1.2)}${kernel(32, 26, 80, 1.2)}<path d="M4 55h56"/>`),
  bath: art(`<path d="M4 40h56l-5 16H9Z" fill="#cfe0dc"/><path d="M8 41q24-10 48 0Z" fill="#ecdcb8"/>${mug(32, 27, 1.1, ART.c, 168, 'nap')}<path d="M4 40h56"/><circle cx="12" cy="25" r="1.500" fill="#d6bd8c"/><circle cx="17" cy="15" r="1.500" fill="#d6bd8c"/><circle cx="51" cy="19" r="1.500" fill="#d6bd8c"/><circle cx="55" cy="29" r="1.500" fill="#d6bd8c"/>`),
  wheel: art(`<path d="M32 32 18 59h28Z" fill="#d8ab74"/><circle cx="32" cy="29" r="25" fill="#fffaf0"/><circle cx="32" cy="29" r="20.500" stroke-width="1.500"/>${run(33, 38, 0.95, ART.r)}`),
};
Object.assign(ICONS, {
  prev: svg('<path d="M20 6 10 16l10 10" stroke-width="2.8"/>'), next: svg('<path d="m12 6 10 10-10 10" stroke-width="2.8"/>'),
  album: svg('<path d="M16 7Q10 3 3 5v21q7-2 13 2 6-4 13-2V5q-7-2-13 2Z" fill="#fff3dc"/><path d="M16 7v21"/><path d="M3 5q7-2 13 2v21q-6-4-13-2Z" fill="#a9bd8a"/><path d="M20.500 17.500q2.500-4 5 0 .600 2.500-2.500 2-3.100.500-2.500-2Z" fill="#dc8f67" stroke-width="1.300"/><g class="ink"><circle cx="20.500" cy="13.500" r="1.200"/><circle cx="23" cy="12" r="1.200"/><circle cx="25.500" cy="13.500" r="1.200"/></g><path d="M6.500 11h6m-6 5h4" stroke="#f6f8e6"/>'),
  shout: svg('<circle cx="8" cy="10" r="4" fill="#e3b083"/><circle cx="19" cy="10" r="4" fill="#e3b083"/><path d="M5 17Q7 9 13.500 9T22 17q2 8-5 9-3.500 2-7 0-7-1-5-9Z" fill="#e3b083"/><g class="ink"><circle cx="10" cy="17" r="1.200"/><circle cx="17" cy="17" r="1.200"/></g><path d="M12 21h3l-1.500 2Z" fill="#e6867c" stroke-width="1.300"/><path d="M25 8q2-1 3-4m-2 9h5m-5 5q3 0 4 3" stroke="#c9694a" stroke-width="2.200"/>'),
});
