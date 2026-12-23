// 由录音裁切脚本生成：每种声音的几个变体，esbuild 会把它们内联成 data URL。来源见 CREDITS.md
import c0 from './clips/squeak1.mp3';
import c1 from './clips/squeak2.mp3';
import c2 from './clips/squeak3.mp3';
import c3 from './clips/squeak4.mp3';
import c4 from './clips/squeak5.mp3';
import c5 from './clips/squeak6.mp3';
import c6 from './clips/squeak7.mp3';
import c7 from './clips/squeak8.mp3';
import c8 from './clips/squeak9.mp3';
import c9 from './clips/squeak10.mp3';
import c10 from './clips/squeak11.mp3';
import c11 from './clips/squeak12.mp3';
import c12 from './clips/squeak13.mp3';
import c13 from './clips/squeak14.mp3';
import c14 from './clips/chirp1.mp3';
import c15 from './clips/chirp2.mp3';
import c16 from './clips/chirp3.mp3';
import c17 from './clips/brux1.mp3';
import c18 from './clips/brux2.mp3';
import c19 from './clips/brux3.mp3';
import c20 from './clips/gnaw1.mp3';
import c21 from './clips/gnaw2.mp3';
import c22 from './clips/gnaw3.mp3';
import c23 from './clips/gnaw4.mp3';
import c24 from './clips/gnaw5.mp3';
import c25 from './clips/crunch1.mp3';
import c26 from './clips/crunch2.mp3';
import c27 from './clips/crunch3.mp3';
import c28 from './clips/crunch4.mp3';
import c29 from './clips/crunch5.mp3';
import c30 from './clips/crunch6.mp3';
import c31 from './clips/crunch7.mp3';
import c32 from './clips/nibble1.mp3';
import c33 from './clips/nibble2.mp3';
import c34 from './clips/nibble3.mp3';
import c35 from './clips/nibble4.mp3';
import c36 from './clips/nibble5.mp3';
import c37 from './clips/nibble6.mp3';
import c38 from './clips/lap1.mp3';
import c39 from './clips/lap2.mp3';
import c40 from './clips/lap3.mp3';
import c41 from './clips/lap4.mp3';
import c42 from './clips/rustle1.mp3';
import c43 from './clips/rustle2.mp3';
import c44 from './clips/rustle3.mp3';
import c45 from './clips/rustle4.mp3';
import c46 from './clips/fur1.mp3';
import c47 from './clips/fur2.mp3';
import c48 from './clips/fur3.mp3';
import c49 from './clips/fur4.mp3';
import c50 from './clips/fur5.mp3';
import c51 from './clips/paper1.mp3';
import c52 from './clips/paper2.mp3';
import c53 from './clips/paper3.mp3';
import c54 from './clips/paper4.mp3';
import c55 from './clips/dig1.mp3';
import c56 from './clips/dig2.mp3';
import c57 from './clips/dig3.mp3';
import c58 from './clips/dig4.mp3';
import c59 from './clips/dig5.mp3';
import c60 from './clips/dig6.mp3';
import c61 from './clips/pour1.mp3';
import c62 from './clips/pour2.mp3';
import c63 from './clips/place1.mp3';
import c64 from './clips/place2.mp3';
import c65 from './clips/coin1.mp3';
import c66 from './clips/coin2.mp3';
import c67 from './clips/bell1.mp3';
import c68 from './clips/bell2.mp3';
import c69 from './clips/wheel1.mp3';

export const CLIPS = {
  squeak: [c0, c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12, c13],
  chirp: [c14, c15, c16],
  brux: [c17, c18, c19],
  gnaw: [c20, c21, c22, c23, c24],
  crunch: [c25, c26, c27, c28, c29, c30, c31],
  nibble: [c32, c33, c34, c35, c36, c37],
  lap: [c38, c39, c40, c41],
  rustle: [c42, c43, c44, c45],
  fur: [c46, c47, c48, c49, c50],
  paper: [c51, c52, c53, c54],
  dig: [c55, c56, c57, c58, c59, c60],
  pour: [c61, c62],
  place: [c63, c64],
  coin: [c65, c66],
  bell: [c67, c68],
  wheel: [c69],
};
// 尖声多的片段峰值先到顶，响度差的这点在播放时补回来
export const BOOST = {squeak: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], chirp: [1.01, 1, 1], brux: [1.4, 1.55, 1.6], gnaw: [2, 1.88, 1.42, 2, 1.06], crunch: [1.02, 1.47, 1.3, 1.56, 1.19, 1.63, 1.05], nibble: [1.31, 1.39, 1.79, 1.88, 1.02, 1.23], lap: [1.2, 1.04, 1, 1], rustle: [1.04, 1, 1, 1.42], fur: [1, 1, 1, 1, 1], paper: [1, 1.01, 1, 1], dig: [1, 1, 1, 1, 1, 1], pour: [1.94, 1.21], place: [1, 1], coin: [1.01, 1.01], bell: [1, 1]};
// 循环录音首尾各多带了 0.25 秒，从任意 0.05～0.45 秒处起循环 loop 秒都是接得上的
export const LOOP = { wheel: 6.05, day: 50.45, night: 50.01 };
export const LONG = { day: 'audio/day.mp3', night: 'audio/night.mp3', satie: 'audio/satie.mp3' };
