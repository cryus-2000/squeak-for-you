// 存一份、读回来：把整份存档收成一段字，再从一段字里认出来。只算账，不碰页面，也不碰浏览器里的存档。
// 样子是 squeak1.内容.校验：内容先压一遍（LZW），再写成字母数字。文件里装的就是这一段，前面多一行给人看的话。
// 数字 1 是写法的版本，写法变了才加；存档里多了东西（新字段、新家具）、上一版读了会丢的，EDITION 加一。
import { readSave } from './store.js';

export const FORMAT = 1, EDITION = 4; // 2：木屋一楼加深以后，摆在前面那一截的家具；3：阳光房和里头的家具；4：别的房子的侧屋
export const MAX = 1e6, ROOM = 3e6; // 一段字最多这么长，摊开最多这么大。养得最满的一份也只有它的几分之一
// 照片以后要放进来：在 pack 的 photos 里除了 n 再加一个 list（相册的 store.read 取、store.add 放），MAX 和 ROOM 跟着调大。
// 旧页面只认得 n，会照样读回窝，并且说一声照片没进来，所以 EDITION 不用动

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', FULL = 65536;
const wide = (k) => 32 - Math.clz32(Math.min(255 + k, FULL - 1)); // 第 k 个编号写几位，两头都算得出
export function squash(bytes) {
  const book = new Map(); let out = '', hold = 0, have = 0, k = 0, was = -1;
  const put = (code) => { const w = wide(k++); hold = hold * 2 ** w + code; have += w; while (have >= 6) { have -= 6; const p = 2 ** have; out += AZ[Math.floor(hold / p)]; hold %= p; } };
  for (const b of bytes) {
    if (was < 0) { was = b; continue; }
    const key = was * 256 + b, got = book.get(key); if (got !== undefined) { was = got; continue; }
    put(was); if (255 + k < FULL) book.set(key, 255 + k); was = b;
  }
  if (was >= 0) put(was); if (have) out += AZ[hold * 2 ** (6 - have)];
  return out;
}
// 认不出、摊开太大，都是 null
export function unfold(text, room = ROOM) {
  const from = new Int32Array(FULL), last = new Uint8Array(FULL), size = new Int32Array(FULL); for (let i = 0; i < 256; i++) { last[i] = i; size[i] = 1; from[i] = -1; }
  let out = new Uint8Array(Math.min(room, 65536)), n = 0, hold = 0, have = 0, k = 0, was = -1;
  for (const c of text) {
    const v = AZ.indexOf(c); if (v < 0) return null; hold = hold * 64 + v; have += 6; const w = wide(k); if (have < w) continue;
    have -= w; const p = 2 ** have, code = Math.floor(hold / p); hold %= p;
    const next = 255 + k; k++; const fresh = was >= 0 && next < FULL; if (code > next || (code === next && !fresh) || (was < 0 && code > 255) || (code > 255 && !size[code] && code !== next)) return null;
    const len = code === next && fresh ? size[was] + 1 : size[code]; if (n + len > room) return null;
    if (n + len > out.length) { const more = new Uint8Array(Math.min(room, Math.max(n + len, out.length * 2))); more.set(out); out = more; }
    if (fresh) { from[next] = was; size[next] = size[was] + 1; let q = code === next ? was : code; while (q > 255) q = from[q]; last[next] = q; }
    for (let q = code, i = n + len - 1; q >= 0; q = from[q]) out[i--] = last[q];
    n += len; was = code;
  }
  return out.subarray(0, n);
}
const sum = (bytes) => { let h = 0x811c9dc5; for (const b of bytes) h = Math.imul(h ^ b, 0x01000193); return (h >>> 0).toString(36).padStart(7, '0'); };

// photos：这会儿相册里有几张。照片不在这份里，只记个数，读的时候好说清楚
export function pack(save, { at = Date.now(), photos = 0 } = {}) {
  const bytes = new TextEncoder().encode(JSON.stringify({ edition: EDITION, at, photos: { n: photos }, save }));
  return `squeak${FORMAT}.${squash(bytes)}.${sum(bytes)}`;
}

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v), KNOWN = readSave(null);
const count = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
export const about = (save, at = null, photos = 0) => ({ rats: count(save.here) + save.own.length, own: save.own.map((o) => o.name), seeds: save.seeds, at, photos });
// 认一段字。前后带着别的话、中间断了行都行。认得就给 { ok, save, info }，save 已经照平常开窝那样逐项检查过；
// 不认得给 why：empty 空的，big 太大，foreign 不是我们的，broken 缺了坏了，newer 更新的版本存的
export function unpack(text) {
  const no = (why) => ({ ok: false, why });
  if (typeof text !== 'string' || !text.trim()) return no('empty'); if (text.length > MAX) return no('big');
  const t = text.replace(/[\s\u200b-\u200f\u2028-\u202e\u2060\ufeff]+/g, ''), head = /squeak(\d{1,6})\./.exec(t); if (!head) return no('foreign');
  if (+head[1] > FORMAT) return no('newer'); const m = /squeak1\.([\w-]+)\.([0-9a-z]{7})/.exec(t); if (!m) return no('broken');
  let q; try { const bytes = unfold(m[1]); if (!bytes || sum(bytes) !== m[2]) return no('broken'); q = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { return no('broken'); }
  const s = plain(q) && q.save; if (!plain(s) || !Number.isInteger(q.edition) || !Number.isFinite(q.at) || q.at <= 0 || q.at > 8.64e15 || !Array.isArray(s.pets) || !Number.isFinite(s.steps)) return no('broken');
  // 忘了加 EDITION 也拦得住：有不认识的字段、不认识的家具，读了就会丢
  if (q.edition > EDITION || s.version > KNOWN.version || Object.keys(s).some((k) => !own(KNOWN, k)) || Object.keys(plain(s.stock) ? s.stock : {}).some((k) => !own(KNOWN.stock, k))) return no('newer');
  try { const save = readSave(s), n = plain(q.photos) && Number.isInteger(q.photos.n) ? Math.min(9999, Math.max(0, q.photos.n)) : 0; return { ok: true, save, info: about(save, q.at, n) }; } catch { return no('broken'); }
}
