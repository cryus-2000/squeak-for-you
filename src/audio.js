// 动物和碰东西的声音都来自真实录音（裁切说明见 audio/CREDITS.md），这里只负责挑选、排时间和调音量。
// 短的内联在页面里；白天黑夜的环境声和背景音乐是 audio/ 下的单独文件，用到时才去取。
import { CLIPS, BOOST, LOOP, LONG } from '../audio/clips.js';
import { TUNES, baseTune, loopPoints, seam } from './tunes.js';

const boost = new Map(Object.entries(BOOST).flatMap(([k, v]) => v.map((b, i) => [CLIPS[k][i], b])));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// vol：这种声音的音量；n/gap：一次动作由几段拼成、隔多久（gap 为负表示首尾稍微叠一点）；
// max：同时最多几只在发这种声音；spread：每次的快慢出入
const KINDS = {
  squeak: { vol: 0.3, max: 3 },
  brux: { set: 'brux', vol: 0.24, max: 2, spread: 0.05 },
  rustle: { set: 'rustle', vol: 0.2, max: 2, spread: 0.1 },
  gnaw: { set: 'gnaw', vol: 0.24, n: [2, 3], gap: [0.05, 0.22], max: 2, spread: 0.07 },
  dig: { set: 'dig', vol: 0.24, n: [6, 9], gap: [-0.26, -0.12], max: 2, spread: 0.12 },
  lap: { set: 'lap', vol: 0.24, n: [2, 3], gap: [-0.08, 0.06], max: 2, spread: 0.06 },
  crunch: { set: 'crunch', tiny: 'nibble', vol: 0.26, n: [3, 4], gap: [0.02, 0.18], max: 2, spread: 0.1 },
  paper: { set: 'paper', vol: 0.26, n: [2, 3], gap: [-0.16, 0.06], max: 2, spread: 0.08 },
  page: { set: 'paper', vol: 0.12, max: 1, spread: 0.06 }, // 翻一页，只要轻轻一声
  place: { set: 'place', vol: 0.3, max: 2, spread: 0.08 },
  coin: { set: 'coin', vol: 0.32, max: 2, spread: 0.08 },
  bell: { set: 'bell', vol: 0.2, n: [1, 2], gap: [-0.2, -0.12], max: 2, spread: 0.04 },
  scale: { set: 'place', only: 1, vol: 0.2, max: 1, rate: 0.82, spread: 0.04 },
  beam: { set: 'place', only: 1, vol: 0.34, max: 2, rate: 0.62, spread: 0.05 }, // 楼板、屋顶落稳的那一下，沉一点
  pour: { set: 'pour', vol: 0.3, max: 1, spread: 0.06 },
};
const WHEEL = 0.085;
const MUSIC = 0.42;
const AMBIENCE = { day: 0.34, night: 0.17 }; // 虫鸣又高又密，要放得更轻
const URLS = { day: LONG.day, night: LONG.night }; // 要单独去取的：窗外两段，音乐的名字前头加 m-
for (const k in TUNES) URLS['m-' + k] = TUNES[k].url;
const VOICES = 12; // 同一刻最多响几段

export function createSound({ onBlocked, onChirp, settings, pet = () => null } = {}) {
  let ctx, sfx, music, mood, tone, duck, air;
  let waiting = false, waitTimer, pendingSqueak = null;
  let scene = 'closeup', asleep = false, nap = false, dozing = false, dozeTimer = 0, driving = false, furAt = 0, away;
  let wheel = null, wheelWant = null;
  const voices = new Set(), decoded = new Map(), last = new Map(), busy = new Map();

  // ---------- 录音的解码 ----------
  const decode = (c, bytes) => new Promise((ok, no) => {
    const p = c.decodeAudioData(bytes, ok, no); // 老 Safari 只认回调
    p?.catch?.(no);
  });
  function clip(url) {
    let e = decoded.get(url);
    if (e) return e;
    e = { buffer: null, at: 0 };
    const bin = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    e.ready = decode(ctx, bytes.buffer).then((b) => {
      // mp3 开头那一小段空白各家浏览器留得不一样，跳过去才不会慢半拍
      const x = b.getChannelData(0), end = b.sampleRate * 0.12;
      let i = 0;
      while (i < end && Math.abs(x[i]) < 0.002) i++;
      e.at = i < end ? Math.max(0, i / b.sampleRate - 0.002) : 0;
      e.buffer = b;
      return e;
    }).catch(() => e);
    decoded.set(url, e);
    return e;
  }
  async function warm() {
    for (const kind of ['squeak', 'chirp', 'fur', 'brux', ...Object.keys(CLIPS)])
      for (const url of CLIPS[kind]) await clip(url).ready;
  }

  const long = {}; // 名字 → { buffer, loading, fails }
  function fetchLong(name) {
    const e = (long[name] ??= { fails: 0 });
    if (e.buffer || e.loading || e.fails > 2) return;
    e.loading = true;
    fetch(new URL(URLS[name], document.baseURI))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((bytes) => {
        let c = ctx;
        // 24 kHz 足够放音乐和虫鸣，手机上能省一半内存
        try { c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 24000); } catch {}
        return decode(c, bytes);
      })
      .then((b) => {
        const m = TUNES[name.slice(2)];
        if (m?.loop) { e.loop = loopPoints(b.getChannelData(0), b.sampleRate, m.loop); for (let i = 0; i < b.numberOfChannels; i++) seam(b.getChannelData(i), b.sampleRate, e.loop); }
        e.buffer = b; e.loading = false; apply();
      })
      .catch(() => {
        e.loading = false;
        if (++e.fails < 3) setTimeout(() => ctx && apply(), 15000 * e.fails);
      });
  }

  // ---------- 开声音 ----------
  const running = () => ctx?.state === 'running';
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // 只在好几只一起出声时压一下，平时不起作用
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 5; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2;
    limit.connect(ctx.destination);
    sfx = gain(0.85, limit);
    duck = gain(1, ctx.destination);
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 9000; tone.Q.value = -3; tone.connect(duck);
    mood = gain(MUSIC, tone);
    air = gain(1, ctx.destination);
    ctx.onstatechange = () => { if (running() && waiting) started(); };
    warm().catch(() => {});
  }
  function blocked() { silence(); onBlocked?.(); }
  function started() {
    if (!waiting || !running()) return;
    clearTimeout(waitTimer); waiting = false;
    apply();
    const p = pendingSqueak; pendingSqueak = null;
    if (p) { squeak(...p); onChirp?.(); }
  }
  function resume(gesture) {
    waiting = true;
    if (gesture) {
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => (running() ? started() : blocked()), 850);
    }
    try { ctx.resume().then(started, () => {}); } catch {}
  }
  function unlock(gesture = navigator.userActivation?.isActive) {
    try {
      if (!ctx) build();
      clearTimeout(away);
      if (running()) { if (waiting) started(); else apply(); } else resume(gesture);
      return true;
    } catch {
      blocked();
      return false;
    }
  }
  function retry() { if (waiting) running() ? started() : resume(true); }
  function silence() {
    clearTimeout(waitTimer); waiting = false; pendingSqueak = null;
    for (const v of voices) fade(v, 0.02);
    busy.clear(); furAt = 0;
    dropWheel(0.05);
    if (!settings.mute) wheelWant = null; // 只是静音的话记着，开声音时接着转
  }

  // ---------- 放一段 ----------
  function fade(v, sec) {
    const t = ctx.currentTime;
    voices.delete(v);
    try { v.g.gain.setTargetAtTime(0, t, sec); v.src.stop(t + sec * 6); } catch {}
  }
  function pick(set, who) {
    const list = CLIPS[set], n = list.length;
    // 每只大鼠只用其中几声，听久了能认出是谁
    const mine = set === 'squeak' && who != null ? [0, 1, 3, 6].map((k) => (who + k) % n) : list.map((_, i) => i);
    const seen = last.get(set) || [], fresh = mine.filter((i) => !seen.includes(i));
    const pool = fresh.length ? fresh : mine, i = pool[(Math.random() * pool.length) | 0];
    last.set(set, [i, ...seen].slice(0, Math.min(3, n - 1)));
    return list[i];
  }
  // wait：从现在起多少秒后响。返回这段的长度（秒），还没解码完时按 0.3 估
  function voice(kind, url, { vol, rate = 1, wait = 0, pan = 0, cut = 0 }) {
    const e = clip(url);
    if (!e.buffer) {
      const asked = ctx.currentTime, wall = performance.now();
      e.ready.then(() => {
        const late = Math.max(ctx.currentTime - asked, (performance.now() - wall) / 1000);
        if (e.buffer && running() && !settings.mute && late < wait + 0.5) voice(kind, url, { vol, rate, pan, cut, wait: Math.max(0, wait - late) });
      });
      return 0.3;
    }
    const t = ctx.currentTime + 0.005 + wait, len = (e.buffer.duration - e.at) / rate;
    let same = 0;
    for (const v of voices) if (v.from < t + len && v.to > t) same++;
    if (same >= VOICES) return len;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = e.buffer; src.playbackRate.value = rate; g.gain.value = vol * (boost.get(url) ?? 1);
    let out = src;
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; out = out.connect(f); }
    out.connect(g);
    const p = pan && ctx.createStereoPanner?.();
    if (p) { p.pan.value = pan; g.connect(p).connect(sfx); } else g.connect(sfx);
    const v = { kind, src, g, from: t, to: t + len };
    voices.add(v);
    src.onended = () => { voices.delete(v); try { g.disconnect(); p && p.disconnect(); } catch {} };
    src.start(t, e.at);
    if (tune && tune.name !== 'satie') soften(wait + len * 0.8, 0.5); // 新曲子一直响着，真声音出来就让得多一点
    return len;
  }
  const who = (i) => (i && typeof i === 'object' ? i.index : i);
  const level = (g, d = 0.5) => (Number.isFinite(g) ? clamp(g, 0, 1) : d);
  // 小个子的牙和爪子也小，声音稍快稍尖
  const small = (p) => (p ? 1 + clamp(1 - (p.size ?? 1), -0.05, 0.5) * 0.38 : 1);
  const near = () => (scene === 'closeup' ? 0.75 : 1) * (asleep ? 0.7 : 1);

  let duckEnd = 0, duckTo = 1;
  function soften(sec, to = 0.72) { // 音乐轻轻让一让，再慢慢回来；几声叠着的时候按最长、最轻的算
    const t = ctx.currentTime;
    if (t > duckEnd) duckTo = 1;
    duckTo = Math.min(duckTo, to); duckEnd = Math.max(duckEnd, t + sec);
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(duckTo, t, 0.18);
    duck.gain.setTargetAtTime(1, duckEnd, 0.8);
  }

  function squeak(i, gain = 0.5, wait = 0) {
    i = who(i);
    if (!ctx || settings.mute) return;
    if (!running()) { if (waiting && !pendingSqueak) pendingSqueak = [i, gain]; return; }
    const p = pet(i), g = level(gain), tiny = !!p?.hamster;
    let same = 0;
    for (const v of voices) if (v.kind === 'squeak' && v.to > ctx.currentTime) same++;
    if (same >= KINDS.squeak.max) return;
    soften(0.5);
    // “吱吱”就叫两声，“吱吱吱”三声
    const calls = clamp((p?.call?.match(/[吱叽]/g) || [1]).length, 1, 3), n = Math.random() < 0.7 ? calls : 1;
    const own = (((i ?? 0) * 5) % 9 - 4) * 0.011, size = p?.size ?? 1;
    const rate = tiny ? 0.95 + (0.74 - size) * 0.6 + own : 0.93 + clamp(1 - size, 0, 0.3) * 0.75 + own;
    for (let k = 0; k < n; k++) {
      const r = rate * rand(0.97, 1.03) * (k ? 1.02 : 1);
      wait += voice('squeak', pick(tiny ? 'chirp' : 'squeak', i), {
        vol: KINDS.squeak.vol * (0.35 + 0.65 * g) * near() * (tiny ? 0.55 : 1) * (k ? 0.78 : 1), rate: r, wait,
      }) + rand(0.02, 0.06);
    }
  }

  function play(kind, i = null, gain = 0.6) {
    i = who(i);
    if (kind === 'squeak') return squeak(i ?? 0, gain);
    if (kind === 'wheel') { wheelWant = { i, g: level(gain, 0.6) }; return turnWheel(); }
    const k = KINDS[kind];
    if (!k || !running() || settings.mute) return;
    const now = ctx.currentTime, key = kind + ':' + (i ?? '-');
    let same = 0;
    for (const [q, until] of busy) if (until <= now) busy.delete(q); else if (q.startsWith(kind + ':')) same++;
    if (busy.has(key) || same >= k.max) return;
    if (kind === 'brux') soften(1.6);
    const p = i == null ? null : pet(i), n = k.n ? Math.round(rand(...k.n)) : 1, pan = i == null ? 0 : rand(-0.2, 0.2);
    let wait = 0;
    for (let q = 0; q < n; q++) {
      const len = voice(kind, k.only != null ? CLIPS[k.set][k.only] : pick(p?.hamster && k.tiny ? k.tiny : k.set), {
        vol: k.vol * (0.25 + 0.75 * level(gain, 0.6)) * near() * rand(0.85, 1.1) * (same ? 0.7 : 1),
        rate: (k.rate ?? 1) * small(p) * (1 + rand(-1, 1) * (k.spread ?? 0)), wait, pan,
      });
      wait += Math.max(0.09, len + (k.gap ? rand(...k.gap) : 0));
    }
    busy.set(key, now + Math.max(0.12, wait * 0.9));
  }
  function stop(kind) {
    if (kind === 'wheel') { wheelWant = null; return dropWheel(0.12); }
    if (!ctx) return;
    for (const v of voices) if (!kind || v.kind === kind) fade(v, 0.04);
    for (const q of [...busy.keys()]) if (!kind || q.startsWith(kind + ':')) busy.delete(q);
    if (!kind) { wheelWant = null; dropWheel(0.12); }
  }

  // ---------- 跑轮 ----------
  function turnWheel() {
    if (!wheelWant || !running() || settings.mute) return;
    const e = clip(CLIPS.wheel[0]);
    if (!e.buffer) { e.ready.then(() => e.buffer && turnWheel()); return; }
    const t = ctx.currentTime, p = wheelWant.i == null ? null : pet(wheelWant.i);
    const vol = WHEEL * (0.3 + 0.7 * wheelWant.g), rate = small(p) * 0.98;
    if (!wheel) {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = e.buffer; src.loop = true; src.loopStart = 0.15; src.loopEnd = 0.15 + LOOP.wheel;
      src.playbackRate.value = rate * 0.7; g.gain.value = 0;
      src.connect(g).connect(sfx); src.start(t, 0.15 + Math.random() * (LOOP.wheel - 0.2));
      src.onended = () => { try { g.disconnect(); } catch {} };
      wheel = { src, g };
    }
    // 轮子是慢慢转起来的
    wheel.src.playbackRate.setTargetAtTime(rate, t, 0.45);
    wheel.g.gain.setTargetAtTime(vol, t, 0.3);
  }
  function dropWheel(sec) {
    if (!wheel) return;
    const t = ctx.currentTime, { src, g } = wheel;
    wheel = null;
    try {
      src.playbackRate.setTargetAtTime(0.6, t, sec * 3); g.gain.setTargetAtTime(0, t, sec * 1.5); src.stop(t + sec * 10);
    } catch {}
  }

  // ---------- 特写里的声音 ----------
  function rustle(speed = 0.5) {
    if (!running() || settings.mute || ctx.currentTime < furAt) return;
    const s = level(speed);
    const len = voice('fur', pick('fur'), { vol: (0.05 + 0.075 * s) * (asleep ? 0.7 : 1), rate: 0.86 + 0.24 * s + rand(-0.05, 0.05), cut: 3200 + 2600 * s });
    furAt = ctx.currentTime + len * rand(0.5, 0.68);
  }
  // 时间点跟特写里嘴和手的动作对着，别单独改
  const BITES = [0.804, 1.167, 1.531, 1.895];
  function tick(kind, delay = 0, i = null) {
    if (!running() || settings.mute) return;
    const q = near() / 0.75, base = delay + 0.004, chew = pet(who(i))?.hamster ? 'nibble' : 'crunch';
    const at = (set, t, vol, o = {}) => voice('act', o.url || pick(set), { vol: vol * q, rate: rand(0.94, 1.06), wait: base + t, ...o });
    const fur = (list, vol, o) => list.forEach((t) => at('fur', t, vol * rand(0.85, 1.1), o));
    if (['feed', 'apple', 'berry', 'pouch'].includes(kind)) {
      soften(delay + 1.6);
      fur([0.31], 0.07);
      BITES.forEach((t, k) => {
        const v = 1 - k * 0.11;
        if (kind === 'berry') { at(chew, t, 0.09 * v, { rate: rand(0.66, 0.76), cut: 1800 }); at('lap', t + 0.03, 0.1 * v); }
        else if (kind === 'apple') { at(chew, t, 0.2 * v, { rate: rand(0.82, 0.92) }); at(chew, t + 0.06, 0.1 * v); }
        else at(chew, t, (kind === 'pouch' ? 0.1 : 0.17) * v, { rate: rand(1.05, 1.2) });
      });
    } else if (kind === 'yogurt') { soften(delay + 1.6); at('lap', 1.1, 0.18); at('lap', 1.8, 0.16); at('lap', 3.15, 0.14); }
    else if (kind === 'wash') { soften(delay + 1.6); fur([0.32, 0.61, 0.97, 1.23, 1.54, 1.83], 0.085, { rate: rand(1.15, 1.3) }); }
    else if (kind === 'sleep') { at('fur', 0.25, 0.08, { rate: 0.8, cut: 2600 }); at('fur', 1.17, 0.055, { rate: 0.75, cut: 2400 }); }
    else if (kind === 'wave' || kind === 'stand' || kind === 'peek') fur([0.21], 0.085);
    else if (kind === 'tickle') fur([0.2], 0.08, { rate: rand(1.1, 1.25) }); // 挠的声音跟着手走，这里只管它自己动一下
    else if (kind === 'scale') at('place', 0.15, 0.13, { url: CLIPS.place[1], rate: 0.82 });
    else { at('fur', 0, 0.07); at('place', 0.06, 0.14, { url: CLIPS.place[1], rate: rand(0.9, 1.02) }); }
  }

  // ---------- 音乐和窗外 ----------
  let tune = null, nextTimer = 0, resting = false;
  const spots = {}; // 哪首放到哪儿了，下次从差不多的地方接着
  function endTune(out) {
    if (!tune) return;
    const { name, src, g, from, len } = tune, t = ctx.currentTime, at = Math.max(0, t - from - 1);
    spots[name] = len ? at % len : at;
    tune = null; src.onended = null;
    try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, out); src.stop(t + out * 7); } catch {}
    src.onended = () => { try { g.disconnect(); } catch {} };
  }
  const got = (name) => long['m-' + name]?.buffer;
  // base：窝里平常该放的那首，null 是不放。小车那首没取到之前，窝里的接着放
  function musicOn(base) {
    let name = base && driving ? 'car' : base;
    if (name === 'car' && !got('car')) { fetchLong('m-car'); name = base; }
    // 用不着的不占内存；开小车时留着窝里那首，回来就能接上
    for (const k in TUNES) if (k !== name && k !== base && got(k)) delete long['m-' + k];
    if (base !== 'satie' || name === 'car') { clearTimeout(nextTimer); nextTimer = 0; resting = false; }
    if (!name) return endTune(0.3);
    if (tune?.name === name) return;
    if (name === 'satie' && resting) return endTune(0.5);
    const e = long['m-' + name], b = got(name), m = TUNES[name];
    if (!b) { fetchLong('m-' + name); if (tune?.name === 'car' || e?.fails > 2) endTune(0.5); return; } // 还没取到就先放着手上这首
    const t = ctx.currentTime, lp = e.loop, src = ctx.createBufferSource(), g = ctx.createGain(), back = tune?.name === 'car';
    let at = name === 'car' ? 0 : spots[name] || 0;
    if (!lp && at > b.duration - 8) at = 0;
    const on = t + (tune ? (back ? 0.8 : m.gap) : 0.05);
    endTune(back ? 0.5 : m.out);
    src.buffer = b;
    if (lp) { src.loop = true; src.loopStart = lp.start; src.loopEnd = lp.end; }
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(m.vol, on, (at ? Math.max(3, m.rise) : m.rise) / 3); // 用逼近不用直线：升到一半要退，也能从当时的响度接着退
    src.connect(g).connect(mood); src.start(on, (lp?.start ?? 0) + at);
    tune = { name, src, g, from: on - at, len: lp && lp.end - lp.start };
    if (!lp) src.onended = () => { // 弹完安静一两分钟再来
      tune = null; spots[name] = 0; resting = true;
      nextTimer = setTimeout(() => { resting = false; apply(); }, rand(55, 120) * 1000);
    };
  }
  // 睡着、醒了都等它稳当几秒再换曲子，碰一下就醒的时候不会来回换
  function doze() {
    clearTimeout(dozeTimer);
    if (dozing !== (asleep || nap)) dozeTimer = setTimeout(() => { dozing = asleep || nap; apply(); }, 5000);
  }
  let sky = null;
  function skyOn(name) {
    if (sky && sky.name !== name) {
      const { src, g } = sky, t = ctx.currentTime;
      g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.9); src.stop(t + 6);
      if (name) delete long[sky.name]; // 另一段环境声不占着内存
      sky = null;
    }
    if (!name || sky) return;
    const b = long[name]?.buffer;
    if (!b) return fetchLong(name);
    const t = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.loop = true; src.loopStart = 0.15; src.loopEnd = 0.15 + LOOP[name];
    g.gain.value = 0; g.gain.setTargetAtTime(AMBIENCE[name], t, 1.6);
    src.connect(g).connect(air); src.start(t, 0.15 + Math.random() * (LOOP[name] - 1));
    sky = { name, src, g };
  }
  // ---------- 直接双击打开的页面 ----------
  // file:// 取不到 mp3 的数据，只能让 <audio> 自己放；它进不了混音，淡入淡出就调它自己的音量
  const tapes = location.protocol === 'file:' ? {} : null;
  let reel = 0, tapeRest = 0;
  function tape(name, want) {
    let q = tapes[name];
    if (!q) {
      if (!want) return;
      const el = new Audio(new URL(URLS[name], document.baseURI).href);
      el.preload = 'auto'; el.volume = 0; el.loop = name !== 'm-satie';
      q = tapes[name] = { el, now: 0, want: 0 };
      if (!el.loop) el.onended = () => { tapeRest = performance.now() + rand(55, 120) * 1000; q.now = 0; };
      el.onerror = () => { q.dead = true; apply(); };
    }
    q.want = want;
    reel ||= setInterval(turnTapes, 60);
  }
  function turnTapes() {
    let on = 0;
    for (const [name, q] of Object.entries(tapes)) {
      const want = document.hidden || !running() || q.dead || (name === 'm-satie' && performance.now() < tapeRest) ? 0 : q.want, { el } = q;
      const slow = name[1] === '-' && settings.music ? 0.003 : 0; // 两首之间慢慢换
      q.now += clamp(want - q.now, document.hidden ? -0.1 : -(slow || 0.02), slow || 0.012);
      if (want && el.paused && !q.asked) { q.asked = true; el.play().then(() => { q.asked = false; }, () => setTimeout(() => { q.asked = false; }, 3000)); }
      if (!q.now && !want && !el.paused) el.pause();
      // 循环的接口处轻轻落一下，听不出断
      const edge = el.loop && el.duration ? clamp(Math.min(el.currentTime, el.duration - el.currentTime) / 0.8, 0, 1) : 1;
      el.volume = clamp(q.now * edge, 0, 1);
      if (want || q.now) on++;
    }
    if (!on && !Object.values(tapes).some((q) => q.want)) { clearInterval(reel); reel = 0; }
  }

  function apply() {
    if (!running() || document.hidden) return;
    const t = ctx.currentTime, night = !!settings.night, base = baseTune({ music: settings.music, tune: settings.tune, night, dozing }), old = settings.tune === 'satie', rest = asleep || nap;
    tone.frequency.setTargetAtTime(old && !driving && rest ? 1500 : old && !driving && night ? 2600 : 9000, t, 0.8); // 新的夜曲本来就暗，不用再压
    mood.gain.setTargetAtTime(MUSIC * (driving ? 1 : rest ? (old ? 0.55 : 0.7) : night ? (old ? 0.75 : 0.85) : 1), t, 0.8);
    air.gain.setTargetAtTime((scene === 'home' ? 1 : 0.55) * (asleep ? 0.7 : 1), t, 0.8);
    if (tapes) {
      const far = (scene === 'home' ? 1 : 0.55) * (asleep ? 0.7 : 1);
      const now = base && driving && !tapes['m-car']?.dead ? 'car' : base;
      for (const k in TUNES) tape('m-' + k, k === now ? MUSIC * TUNES[k].vol * (k === 'car' ? 1 : rest ? 0.45 : night ? 0.6 : 1) : 0);
      for (const k of ['day', 'night']) tape(k, !settings.mute && (k === 'night') === night ? AMBIENCE[k] * far : 0);
    } else {
      musicOn(base);
      skyOn(settings.mute ? null : night ? 'night' : 'day');
    }
    if (settings.mute) dropWheel(0.05); else turnWheel();
  }

  // 切走就安静下来，回来接着放；不在后台耗电
  function visibility() {
    if (!ctx) return;
    clearTimeout(away);
    if (document.hidden) {
      const t = ctx.currentTime;
      for (const g of [mood, air]) g.gain.setTargetAtTime(0, t, 0.08);
      for (const v of voices) fade(v, 0.05);
      dropWheel(0.05); busy.clear();
      if (running()) away = setTimeout(() => { if (document.hidden) ctx.suspend().catch(() => {}); }, 450);
    } else if (running()) apply();
    else ctx.resume().then(apply, () => {}); // 不让就等下一次点击
  }
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', () => { if (ctx) { clearTimeout(away); ctx.suspend().catch(() => {}); } });
  window.addEventListener('pageshow', () => { if (ctx && !document.hidden) visibility(); });

  return {
    unlock, retry, silence, rustle, tick, play, stop,
    squeak: (i, gain) => squeak(i, gain),
    brux: (i = null) => play('brux', i, 0.7),
    sync: apply,
    sleep(on) { on = !!on; if (asleep !== on) { asleep = on; doze(); apply(); } },
    nap(on) { on = !!on; if (nap !== on) { nap = on; doze(); apply(); } }, // 窝里的是不是全睡着了，每帧说一声也行
    car(on) { on = !!on; if (driving !== on) { driving = on; apply(); } }, // 小木车开起来、停下来各说一声，每帧说也行；换了画面自己停
    scene(name) { if (scene === name) return; scene = name; nap = driving = false; doze(); stop(); apply(); },
    frame() {}, // 时间都交给音频时钟了，留着只为接口不变
    probe: () => ({ state: ctx?.state ?? 'none', voices: voices.size, wheel: !!wheel, music: !!tune || Object.keys(tapes || {}).some((k) => k[1] === '-' && !tapes[k].el.paused), tune: tune?.name ?? null, held: Object.keys(long).filter((k) => long[k].buffer), resting, sky: sky?.name ?? (tapes && ['day', 'night'].find((k) => tapes[k] && !tapes[k].el.paused)) ?? null, scene, decoded: [...decoded.values()].filter((e) => e.buffer).length }),
  };
}
