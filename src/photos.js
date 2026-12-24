// 相册存哪儿：浏览器的 IndexedDB，跟存档（localStorage）分开，存多少都挤不着它。
// 头一栏 meta 只记哪天、谁、拍成什么样，开窝时读这一小份；照片本身在 data 里，翻到了再取。
// 存不了（无痕、被关掉、满了、一直不回话）就先放在内存里，照常拍、照常看，关掉页面才没有。
export const LIMIT = { max: 60, bytes: 12e6, pins: 30, day: 6 };
export const HOWS = ['good', 'blur', 'ears', 'half', 'blink', 'nose'];

// 再放一张 size 这么大的，得先拿掉哪几张：最早的先走，别住的不动
export function spare(list, size, lim = LIMIT) {
  const L = [...list].sort((a, b) => a.at - b.at), out = []; let n = L.length + 1, sum = L.reduce((q, p) => q + p.size, 0) + size;
  for (const p of L) { if (n <= lim.max && sum <= lim.bytes) break; if (p.pin) continue; out.push(p.id); n--; sum -= p.size; }
  return out;
}
const fine = (q) => q && typeof q.id === 'string' && Number.isFinite(q.at) && Number.isInteger(q.pet) && q.size > 0;
const tidy = (q) => ({ id: q.id, at: q.at, pet: q.pet, name: String(q.name || '').slice(0, 12), how: HOWS.includes(q.how) ? q.how : 'good', size: q.size, type: q.type === 'image/webp' ? q.type : 'image/jpeg', pin: q.pin === true, seen: q.seen === true });

export function createPhotos({ idb, name = 'squeak-photos', lim = LIMIT, now = Date.now, patience = 4000, rest = 20000, changed = () => {} } = {}) {
  let db = null, list = [], serial = 0, ready = null, once = false, failed = false, again = 0, tail = Promise.resolve();
  const held = new Map(), gone = new Set(); // held：没存进去的，先拿在手上；gone：说了要删、库里还没删掉的
  const late = (p) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('等太久了')), patience); p.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
  const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  // 一回写完才算数：要么都进去，要么都不动。没成的话把缘由原样带出来，满了和断了是两回事
  const write = (d, f) => late(new Promise((ok, no) => { const t = d.transaction(['meta', 'data'], 'readwrite'); let why = null; t.oncomplete = () => ok(); t.onerror = (e) => { why ||= e?.target?.error; }; t.onabort = () => no(t.error || why || new Error('没存进去')); try { f(t.objectStore('meta'), t.objectStore('data')); } catch (e) { try { t.abort(); } catch {} no(e); } }));
  const put = (m, buf, out = []) => (a, b) => { for (const id of out) { a.delete(id); b.delete(id); } a.put({ ...m }, m.id); if (buf) b.put(buf, m.id); }, wipe = (ids) => (a, b) => { for (const id of ids) { a.delete(id); b.delete(id); } };
  const full = (e) => e?.name === 'QuotaExceededError', has = (id) => list.some((p) => p.id === id);
  const turn = (f) => (tail = tail.then(f, f)); // 写的排着队来，不抢
  function cut(d) { if (db === d) db = ready = null; try { d.close(); } catch {} } // 这条线断了，下回用的时候再接
  async function link() {
    const was = once && `${list.map((p) => p.id)}${failed}`; let d = null;
    try {
      if (!idb) throw new Error('没有 IndexedDB'); const q = idb.open(name, 1); q.onupgradeneeded = () => { for (const k of ['meta', 'data']) if (!q.result.objectStoreNames.contains(k)) q.result.createObjectStore(k); };
      d = await late(ask(q)); let dead = false; d.onversionchange = d.onclose = () => { dead = true; cut(d); };
      const all = await late(ask(d.transaction('meta').objectStore('meta').getAll())); if (dead) throw new Error('刚接上又断了'); const mine = new Set(list.map((p) => p.id));
      list = [...all.filter(fine).map(tidy).filter((p) => !mine.has(p.id) && !gone.has(p.id)), ...list].sort((a, b) => a.at - b.at); db = d; failed = false;
    } catch { if (d) cut(d); failed = true; again = Date.now() + rest; }
    if (db) turn(settle); if (!was || was !== `${list.map((p) => p.id)}${failed}`) changed(); once ||= !!db; return !!db;
  }
  // 从来没开成的不再试；开成过、后来断了的，隔一会儿再接
  function open() { if (!db && failed && once && Date.now() >= again) ready = null; return (ready ||= link()); }
  // 手上还拿着的补进去，该删没删的删掉。没成就留着，等下回
  async function settle() { try { if (db && gone.size) { const ids = [...gone]; await write(db, wipe(ids)); for (const id of ids) gone.delete(id); } for (const [id, buf] of [...held]) { const m = list.find((p) => p.id === id); if (!db) return; if (m) await write(db, put(m, buf)); held.delete(id); } } catch {} }
  // 用一下库。不是因为满了才没成的，重新接上再来一回
  async function use(f) { for (let n = 0; ; n++) { if (!(await open()) || !db) throw new Error('库没开着'); const d = db; try { return await f(d); } catch (e) { if (n || full(e)) throw e; cut(d); } } }
  const keep = (m, buf, out) => use((d) => write(d, put(m, buf, out))).then(() => null, (e) => e || new Error('没存进去')); // 存好了是 null，没存好是缘由
  const fetch = (id) => use((d) => late(ask(d.transaction('data').objectStore('data').get(id)))).then((v) => v || null, () => null);
  // 浏览器说满了：让出最早的几张再试一回。让出的先拿在手上，还是存不进就原样放回去
  async function squeeze(m, buf, why) {
    const old = []; for (const p of list) if (old.length < 5 && !p.pin && p !== m && !held.has(p.id)) { const b = await fetch(p.id); if (b) old.push([p, b]); } if (!old.length) return why;
    for (const [p, b] of old) if (has(p.id)) held.set(p.id, b); const ids = old.map(([p]) => p.id); let e = null; try { await use((d) => write(d, wipe(ids))); } catch (x) { e = x; }
    e ||= await keep(m, buf); if (e) { await settle(); return e; } list = list.filter((p) => !ids.includes(p.id)); for (const id of ids) held.delete(id); return null;
  }
  async function drop(ids) { list = list.filter((p) => !ids.includes(p.id)); for (const id of ids) { held.delete(id); gone.add(id); } await turn(async () => { try { await use((d) => write(d, wipe(ids))); for (const id of ids) gone.delete(id); } catch {} }); }
  async function mark(id, v) { const m = list.find((p) => p.id === id); if (!m) return; Object.assign(m, v); await turn(async () => { if (has(id) && !held.has(id)) await keep(m); }); }
  const day = (t) => new Date(t).toDateString();
  return {
    open, get list() { return list; }, get count() { return list.length; }, get safe() { return !failed && !held.size; }, get fresh() { return list.some((p) => !p.seen); }, get pins() { return list.filter((p) => p.pin).length; },
    // 今天还拍不拍：一天几张就够，不然相册几天就轮一遍
    room() { const d = day(now()); return list.filter((p) => day(p.at) === d).length < lim.day; },
    async add({ pet, name: who, how, buf, type }) {
      if (!(buf?.byteLength > 0) || buf.byteLength > lim.bytes / 8) return null; await open();
      return turn(async () => {
        const out = spare(list, buf.byteLength, lim), at = now(), m = tidy({ id: `${at.toString(36)}-${(serial++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at, pet, name: who, how, size: buf.byteLength, type }); list = [...list, m];
        let e = await keep(m, buf, out), bye = e ? [] : out; if (full(e)) e = await squeeze(m, buf, e); // 只有真满了才动旧的
        if (e && has(m.id)) { held.set(m.id, buf); bye = spare(list.filter((p) => held.has(p.id) && p !== m), buf.byteLength, lim); } // 没存进去：库里的一张不动，手上攒太多了才让最早的
        list = list.filter((p) => !bye.includes(p.id)); for (const id of bye) held.delete(id); if (!e && held.size) await settle(); changed(); return m;
      });
    },
    // 取出一张的内容。坏了、没了就是 null
    async read(id) { return held.get(id) || (has(id) ? await fetch(id) : null) || held.get(id) || null; },
    async pin(id, on) { if (on && list.filter((p) => p.pin).length >= lim.pins) return false; await mark(id, { pin: !!on }); changed(); return true; },
    async see(ids) { for (const id of ids) if (!list.find((p) => p.id === id)?.seen) await mark(id, { seen: true }); changed(); },
    async remove(id) { await drop([id]); changed(); },
    async clear() { list = []; held.clear(); await turn(async () => { try { await use((d) => write(d, (a, b) => { a.clear(); b.clear(); })); gone.clear(); } catch {} list = []; held.clear(); }); changed(); },
  };
}
