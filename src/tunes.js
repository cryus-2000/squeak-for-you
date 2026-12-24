// 背景音乐：有哪几首、这会儿该放哪首、从哪儿循环。只算账，出声在 audio.js。来历见 audio/CREDITS.md
// loop：一圈多少秒，按 44.1 kHz 的采样数算准。vol：新曲子录得比萨蒂响七分贝，还一直不歇，在这儿压到比摸毛的沙沙声轻。out、gap、rise：换到它的时候，上一首多快退下去、隔多久进来、几秒升到平常那么响
export const TUNES = {
  day: { url: 'audio/music-day.mp3', loop: 2708014 / 44100, vol: 0.3, out: 1.1, gap: 1.6, rise: 4 },
  night: { url: 'audio/music-night.mp3', loop: 2690982 / 44100, vol: 0.29, out: 1.3, gap: 2, rise: 5 },
  car: { url: 'audio/music-car.mp3', loop: 3579860 / 44100, vol: 0.3, out: 0.4, gap: 0.5, rise: 1.2 },
  satie: { url: 'audio/satie.mp3', vol: 1, out: 1, gap: 1.2, rise: 1.6 },
};

// 窝里平常该放哪首。小车那首另算，它没取到时还接着放这首
export const baseTune = ({ music, tune, night, dozing }) => (!music ? null : tune === 'satie' ? 'satie' : night || dozing ? 'night' : 'day');

// mp3 前后各垫了一点空白。有的浏览器解码时已经裁掉，有的留着，留多少只有这几种；挑离真正开头最近的那种
const PADS = [0, 576, 1105, 1152, 1728, 2257].map((n) => n / 44100);
export function loopPoints(x, rate, loop) {
  const long = x.length / rate, extra = long - loop;
  if (extra < 0.004) return { start: 0, end: Math.min(loop, long) };
  let i = 0; const most = Math.min(x.length, Math.round(extra * rate));
  while (i < most && Math.abs(x[i]) < 0.004) i++;
  const fit = PADS.filter((p) => p <= extra + 0.001), start = Math.min(extra, fit.reduce((a, b) => (Math.abs(b - i / rate) < Math.abs(a - i / rate) ? b : a)));
  return { start, end: start + loop };
}

// 尾巴接回开头时差的那一小步，摊到两边各几毫秒里抹平
export function seam(x, rate, { start, end }) {
  const a = Math.round(start * rate), b = Math.min(x.length, Math.round(end * rate)), n = Math.round(rate * 0.004); if (b - a < n * 4) return;
  const step = (x[a] - (x[a + 1] - x[a]) / 2 - (x[b - 1] + (x[b - 1] - x[b - 2]) / 2)) / 2;
  for (let i = 0; i < n; i++) { const w = (1 + Math.cos((Math.PI * (i + 0.5)) / n)) / 2; x[a + i] -= step * w; x[b - 1 - i] += step * w; }
}
