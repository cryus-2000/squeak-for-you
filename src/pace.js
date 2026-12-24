// 画质跟着机器走：跑不稳就先收看不出来的，很稳就一档一档往好里试。只有算账，不碰画面，测试见 test/pace.test.cjs
// 目标是稳稳 60。屏幕本来就慢的（省电时锁 30、有的屏 50）照它自己的来，不会一直往下掉；120 的屏跑到 60 也不降，跑得满才往上试
const { min, max, abs } = Math;

// 从好到差。从 BASE 那档开始。ratio 清晰度最多几倍、mp 最多多少像素（百万）、over 屏幕像素不够密时多画几成；k 在这上面再打折
// every 影子隔几帧画一次，map 影子图多大，fur 窝里的毛多密，near 特写多清楚。越靠后越看得出来，毛和脸最后才动
export const LADDER = {
  desk: [
    { ratio: 2.25, mp: 8.3, over: 1.5, k: 1, every: 1, map: 3072, fur: 1.35, near: 1.3 },
    { ratio: 2, mp: 5.8, over: 1.25, k: 1, every: 1, map: 3072, fur: 1.2, near: 1.15 },
    { ratio: 1.75, mp: 3.6, over: 1, k: 1, every: 1, map: 2560, fur: 1, near: 1 },
    { ratio: 1.75, mp: 3.6, over: 1, k: 0.92, every: 2, map: 2560, fur: 1, near: 1 },
    { ratio: 1.75, mp: 3.6, over: 1, k: 0.82, every: 2, map: 2560, fur: 1, near: 1 },
    { ratio: 1.75, mp: 3.6, over: 1, k: 0.7, every: 3, map: 2560, fur: 0.85, near: 1 },
    { ratio: 1.75, mp: 3.6, over: 1, k: 0.58, every: 3, map: 1536, fur: 0.75, near: 1 },
  ],
  hand: [
    { ratio: 3, mp: 3, over: 1, k: 1, every: 1, map: 2048, fur: 1, near: 1.15 },
    { ratio: 2.4, mp: 2.6, over: 1, k: 1, every: 1, map: 1536, fur: 1, near: 1.1 },
    { ratio: 2, mp: 2.2, over: 1, k: 1, every: 2, map: 1536, fur: 1, near: 1 },
    { ratio: 2, mp: 2.2, over: 1, k: 0.92, every: 2, map: 1536, fur: 1, near: 1 },
    { ratio: 2, mp: 2.2, over: 1, k: 0.82, every: 2, map: 1536, fur: 1, near: 1 },
    { ratio: 2, mp: 2.2, over: 1, k: 0.7, every: 3, map: 1536, fur: 0.85, near: 1 },
    { ratio: 2, mp: 2.2, over: 1, k: 0.58, every: 3, map: 1024, fur: 0.75, near: 1 },
  ],
};
export const BASE = 2;
export const ratioOf = (q, w, h, dpr) => min(q.ratio, dpr * q.over, Math.sqrt((q.mp * 1e6) / (w * h))) * q.k;

const GOAL = 1000 / 60, FEW = 24, LOOK = 1300; // 一回看多久（毫秒）
const AGAIN = 180000; // 记着“这屏就这么慢”的，隔多久再试一回
// 还有几成余力：都拿稳 60 要的那 16.7 毫秒来比。屏幕再快也一样，快屏上掉没掉帧另外有数
export const roomOf = (cost, gpu = 0) => 1 - max(cost, gpu) / GOAL;
const at = (S, p) => S[min(S.length - 1, Math.floor(S.length * p))];

// at0 从哪档开始，cap 上次记下的屏幕节奏（0 没有）。n 一共几档
// cap 不能全信：上回可能是省电、发烫，或者正忙。每次打开先降到底看一眼（一秒多），真快起来了就把它忘掉；没用就还原，过几分钟再看，越隔越久
export function createPace({ n = LADDER.desk.length, at0 = BASE, cap = 0 } = {}) {
  let level = min(n - 1, max(0, at0)), F = [], sum = 0, best = 0, wait = 0, good = 0, bad = 0, probe = null, risen = -1, since = 0, trial = null, dim = 0, gap = AGAIN, retry = 0, short = 0;
  const fails = new Array(n).fill(0), blocked = new Array(n).fill(0); let clock = 0;
  const move = (to) => { to = max(0, min(n - 1, to)); if (to === level) return false; level = to; F = []; sum = 0; wait = 500; good = bad = dim = short = 0; since = 0; return true; };
  // 升上去又跑不稳的那档，歇一阵再试，歇得越来越久
  const burn = (i) => { fails[i]++; blocked[i] = clock + (fails[i] > 2 ? Infinity : 45000 * 4 ** (fails[i] - 1)); };
  const api = {
    get level() { return level; }, get cap() { return cap; }, get goal() { return max(GOAL, cap); }, get hz() { return best ? 1000 / best : 0; }, get steady() { return since; },
    get keep() { return trial ? trial.from : level; }, // 记到存档里的那档：正试着看一眼的不算
    jump: (to) => move(to), // 检查画面时直接指一档
    // 换画面、改窗口大小、备东西的时候：过一会儿再看
    settle(ms = 1500) { F = []; sum = 0; wait = max(wait, ms); },
    // 每帧叫一次。dt 离上一帧多少毫秒；room 还有没有余力（0..1，量不出来就不给）。换了档返回 true
    tick(dt, room = 1) {
      clock += dt; since += dt; if (wait > 0) { wait -= dt; return false; } if (dt > 250) return false; // 偶尔顿一下，不算跑得慢
      F.push(dt); sum += dt; if (sum < LOOK || F.length < FEW) return false;
      const S = F.sort((a, b) => a - b), m = S.length, cut = max(1, m >> 5); let mean = 0; for (let i = 0; i < m - cut; i++) mean += S[i]; mean /= m - cut; // 最慢的一两帧不算
      const p50 = at(S, 0.5), p90 = at(S, 0.9), low = at(S, 0.2); F = []; sum = 0;
      if (cap && p50 < cap * 0.8) cap = 0; if (p50 < best * 1.08 || !best) best = best ? best + (min(best, low) - best) * 0.5 : low; if (low < best) best = low;
      if (trial) { // 降到底看的这一眼：快起来了，说明不是屏幕慢
        const { from, mean: was } = trial; trial = null;
        if (mean < was * 0.85) { cap = 0; gap = AGAIN; probe = mean > GOAL * 1.13 ? { from, mean: was, locked: false } : null; return false; } // 往后照平常那样一档一档升回来
        retry = clock + gap; gap *= 3; return move(from);
      }
      const goal = api.goal, slow = mean > goal * 1.13 || p90 > goal * 1.6, even = p90 - low < p50 * 0.18, locked = even && p50 > goal * 1.13;
      const beats = p50 / best; if (even && beats > 1.2 && abs(beats - Math.round(beats)) > 0.08) best = p50; // 很匀，又不是原来那块屏的整数倍：窗口拖到另一块屏上了
      if (slow) {
        good = 0; bad++; if (risen === level && (since < 9000 || (bad > 1 && since < 60000))) { burn(level); risen = -1; probe = null; return move(level + 1); } // 刚升上来就不稳：退回去
        if (bad < 2) return false; bad = 0;
        if (!probe) probe = { from: level, mean, locked }; if (!locked) probe.locked = false;
        if (level < n - 1) return move(level + (mean > goal * 1.45 ? 2 : 1));
        // 降到底也没快起来：不是画得慢，是这块屏就这么快，或者慢在别处。画质还回去，以后照它的节奏来
        if (mean > probe.mean * 0.92) { const to = probe.from; cap = probe.locked ? p50 : max(p50, mean); retry = clock + gap; gap *= 3; probe = null; return move(to); }
        return false;
      }
      bad = 0; if (probe && mean < goal * 1.1) probe = null;
      // 锁着 30 的不往原来以上试，那是在省电。屏幕更快的，要跑满了才往上试；升完掉下一截也退回来
      if (cap && mean > GOAL * 1.13 && level < n - 1 && ++dim > 1 && clock >= retry) { trial = { from: level, mean }; return move(n - 1); }
      const full = mean < max(best, cap) * 1.12; short = full ? 0 : short + 1; if (!full && ((risen === level && since < 9000) || (level < BASE && short > 2))) { burn(level); risen = -1; return move(level + 1); }
      good = full && p90 < goal * 1.3 && room > (level > BASE ? 0.25 : 0.45) ? good + 1 : 0;
      const up = level - 1; if (up >= 0 && (up >= BASE || goal < GOAL * 1.2) && clock >= blocked[up] && good * LOOK > (up >= BASE ? 6500 : 9000)) { risen = up; return move(up); }
      return false;
    },
  };
  return api;
}

// 没人动它的时候少画几帧，省电、少发热。返回这一下要不要画。now 这会儿几毫秒，hz 屏幕一秒几下；want 想要几帧（0 就是有多少画多少）
export function createRest() {
  let at = 0, k = 1, late = 0, off = 0;
  const f = (now, hz, want) => {
    const to = want && hz && now > off ? max(1, Math.floor((hz + 2) / want)) : 1; if (to !== k) { k = to; late = 0; }
    const gone = now - at, v = 1000 / hz; if (k > 1 && gone < (k - 0.5) * v) return false;
    if (k > 1 && gone < 250) { late = gone > (k + 0.6) * v ? late + 1 : max(0, late - 0.2); if (late > 5) { off = now + 20000; late = 0; } } // 本来就跑得吃力，就别再省了，让上面那本账看清楚
    at = now; return true;
  };
  Object.defineProperty(f, 'thin', { get: () => k > 1 }); return f;
}

// 显卡画一帧花多少毫秒，三十帧量一回。量不了的（大多数手机）一直是 0
export function createGauge(gl) {
  let X = gl.getExtension?.('EXT_disjoint_timer_query_webgl2'); let q = null, on = false, n = 0, ms = 0;
  return {
    get ms() { return ms; }, reset() { q = null; on = false; X = gl.getExtension?.('EXT_disjoint_timer_query_webgl2'); },
    open() { if (!X || q || ++n % 30) return; q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); on = true; },
    shut() { if (on) { gl.endQuery(X.TIME_ELAPSED_EXT); on = false; return; } if (!q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(X.GPU_DISJOINT_EXT)) { const t = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; ms = ms ? ms + (t - ms) * 0.3 : t; } gl.deleteQuery(q); q = null; },
  };
}
