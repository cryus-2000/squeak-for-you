// 相册：它们自己按的照片。拍好的像素在这儿变成小图、收进浏览器（photos.js），再给她看、放大、存到手机、删掉
import { ICONS } from '../icons.js';
import { PETS } from '../pets.js';
import { createPhotos, LIMIT } from '../photos.js';
import { PHOTO } from '../sim/lines-photo.js';

const { min, max, round, random, PI } = Math;
const KAI = '"Kaiti SC","STKaiti","KaiTi",serif', soon = (f) => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 600 }) : setTimeout(f, 30));
const rest = () => new Promise((ok) => soon(ok));
const coarse = () => matchMedia('(pointer:coarse)').matches;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const blobOf = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));

export function createPhotoAlbum({ ui, sound, esc, dayName }) {
  const { $ } = ui, box = () => $('#photosBox .body'), urls = new Map(); let idb = null; try { idb = globalThis.indexedDB; } catch {}
  let open = null, sure = false, busy = false, seen = new Set(), was = 0;
  const store = createPhotos({ idb, changed: () => { ui.sim.photos = () => store.count; ui.refreshBar?.(); if ($('#photosBox')?.open && !busy) draw(); } });
  const who = (p) => PETS[p.pet]?.name || p.name || '它', when = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return `${dayName(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`)} ${two(d.getHours())}:${two(d.getMinutes())}`; };

  // —— 洗照片 ——  分几步做，每步之间让一让，画面不停
  async function take({ pet, how, size: N, pixels }) {
    const px = await pixels; if (!px) return; const data = new ImageData(new Uint8ClampedArray(px), N, N); await rest(); const raw = canvas(N, N); raw.getContext('2d').putImageData(data, 0, 0); await rest();
    const c = canvas(N, N), g = c.getContext('2d'); g.translate(0, N); g.scale(1, -1); g.drawImage(raw, 0, 0); // 显卡里是倒着的
    if (how === 'blur') { const a = random() * PI, l = N * 0.045; for (let i = 1; i < 25; i++) { const t = ((i * 7) % 25) / 12 - 1; if (i % 8 === 0) await rest(); g.globalAlpha = 1 / (i + 1); g.drawImage(raw, Math.cos(a) * l * t, Math.sin(a) * l * t * 0.6); } g.globalAlpha = 1; } // 手一晃：同一张错开叠几层
    const v = g.createRadialGradient(N / 2, N / 2, N * 0.42, N / 2, N / 2, N * 0.76); v.addColorStop(0, 'rgba(70,35,15,0)'); v.addColorStop(1, 'rgba(70,35,15,.26)'); g.fillStyle = v; g.fillRect(0, 0, N, N); await rest();
    const blob = await blobOf(c, 'image/jpeg', 0.88); raw.width = 0; c.width = 0; if (!blob) return; const m = await store.add({ pet, name: PETS[pet].name, how, buf: await blob.arrayBuffer(), type: 'image/jpeg' });
    if (m) ui.notice.push({ kind: 'page', text: PHOTO.took[how].replace('{a}', who(m)), art: ICONS.camera, act: '看看', go: () => ui.view === 'home' && show(m.id), when: () => ui.view === 'home' && store.list.some((p) => p.id === m.id && !p.seen) }); return m;
  }
  async function url(p) { if (urls.has(p.id)) return urls.get(p.id); const buf = await store.read(p.id); if (!buf) return null; if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(new Blob([buf], { type: p.type }))); return urls.get(p.id); }
  function forget() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); }

  // —— 相册 ——
  const newest = () => [...store.list].reverse(), label = (p) => `${who(p)}，${when(p.at)}${PHOTO.how[p.how] ? `，${PHOTO.how[p.how]}` : ''}`;
  function fill() { // 翻到哪张才取哪张
    const root = $('#photosBox'), load = async (img) => { const p = store.list.find((q) => q.id === img.dataset.photo); if (!p) return; const u = await url(p); if (u) img.src = u; else { img.closest('.photo')?.classList.add('lost'); img.remove(); } };
    const L = root.querySelectorAll('img[data-photo]:not([src])'); if (!globalThis.IntersectionObserver) return L.forEach(load); const eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { eye.unobserve(e.target); load(e.target); } }), { rootMargin: '200px' }); L.forEach((i) => eye.observe(i));
  }
  function draw() {
    const el = box(), all = newest(), i = open ? all.findIndex((p) => p.id === open) : -1, p = all[i], a = document.activeElement, k = el.contains(a) ? a.dataset.k : ''; if (!p) open = null;
    $('#photosBox').classList.toggle('one', !!p);
    if (p) {
      const how = PHOTO.how[p.how], turn = (j, k, t, ic) => `<button class="cream round" data-k="${k}" aria-label="${t}"${all[j] ? '' : ' disabled'}>${ICONS[ic]}</button>`;
      el.innerHTML = `<div class="photo big${p.how === 'good' ? '' : ' odd'}"><img data-photo="${p.id}" alt="${esc(label(p))}"><p><b>${esc(who(p))}</b><span>${when(p.at)}</span>${how ? `<small>${how}</small>` : ''}</p></div>
        <div class="flip">${turn(i - 1, 'prev', '上一张', 'prev')}<button data-k="all" class="cream">看全部</button>${turn(i + 1, 'next', '下一张', 'next')}</div>`
        + (sure ? `<div class="acts" role="group" aria-label="${PHOTO.sure}"><b>${PHOTO.sure}</b><button data-k="no">不删了</button><button class="main" data-k="yes">删掉</button></div>` : `<div class="acts"><button class="main" data-k="save">${coarse() ? '存到手机' : '存到电脑'}</button><button data-k="pin" aria-pressed="${p.pin}">${p.pin ? '取下别针' : '别上'}</button><button data-k="del">删掉</button></div>`) + `<p class="playHelp" role="status">${store.safe ? (p.pin && !sure ? PHOTO.pinned : '') : PHOTO.unsafe}</p>`;
      if (!p.seen) store.see([p.id]);
    } else el.innerHTML = all.length ? `<div class="wall">${all.map((q, n) => `<button class="photo${seen.has(q.id) ? ' new' : ''}" data-k="${q.id}" data-id="${q.id}" style="--r:${((n * 37) % 7 - 3) * 0.45}deg" aria-label="${esc(label(q))}${q.pin ? '，别着别针' : ''}"><img data-photo="${q.id}" alt="" draggable="false"><p>${esc(who(q))}</p>${q.pin ? '<i class="pin"></i>' : ''}${seen.has(q.id) ? '<i class="dot"></i>' : ''}</button>`).join('')}</div><p class="playHelp">${all.length} / ${LIMIT.max}<br>${store.safe ? PHOTO.full : PHOTO.unsafe}</p>` : `<p class="empty">${PHOTO.empty}</p>`;
    if (k) (el.querySelector(`[data-k="${k}"]:not(:disabled)`) || el.querySelector('[data-k="all"]') || $('#photosBox .shut')).focus({ preventScroll: true }); fill();
  }
  const go = (id) => { const el = $('#photosBox'); if (!open && id) was = el.scrollTop; const last = open; open = id; sure = false; draw(); el.scrollTop = id ? 0 : was; (id ? box().querySelector('[data-k="all"]') : box().querySelector(`[data-id="${last}"]`))?.focus({ preventScroll: true }); };
  const step = (d) => { const L = newest(), q = L[L.findIndex((p) => p.id === open) + d]; if (q) { open = q.id; sure = false; draw(); sound.play('page', null, 0.3); } };

  // 存到手机：裱上白边，写上名字和哪天。手机上走系统的分享（能存进相册），别的就直接下载
  async function save(p) {
    const buf = await store.read(p.id); if (!buf) return ui.note(PHOTO.bad, 0, 1); let blob = new Blob([buf], { type: p.type });
    try {
      const u = await url(p), img = new Image(); img.src = u; await img.decode(); const N = img.naturalWidth, m = round(N * 0.055), foot = round(N * 0.17), c = canvas(N + m * 2, N + m + foot), g = c.getContext('2d'), d = new Date(p.at); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, m, m); g.fillStyle = '#6b3d26'; g.textBaseline = 'middle';
      g.font = `700 ${round(N * 0.07)}px ${KAI}`; g.fillText(who(p), m, m + N + foot * 0.5); g.textAlign = 'right'; g.font = `500 ${round(N * 0.042)}px ${KAI}`; g.fillText(`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, m + N, m + N + foot * 0.5); blob = (await blobOf(c, 'image/jpeg', 0.92)) || blob;
    } catch (e) { console.error(e); }
    const d = new Date(p.at), name = `${who(p)}-${d.getMonth() + 1}月${d.getDate()}日-${p.id.slice(0, 8)}.jpg`; let file = null; try { file = new File([blob], name, { type: 'image/jpeg' }); } catch {}
    if (file && coarse() && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); say(PHOTO.saved);
  }
  const say = (t) => { const s = box().querySelector('.playHelp'); if (s) s.textContent = t; };
  function wire() {
    const el = box(); el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b || busy) return; if (b.dataset.id) { sound.play('page', null, 0.3); return go(b.dataset.id); }
      const p = store.list.find((q) => q.id === open), k = b.dataset.k; if (k === 'all') return go(null); if (k === 'prev') return step(-1); if (k === 'next') return step(1); if (!p) return;
      if (k === 'save') { b.disabled = true; try { await save(p); } finally { b.disabled = false; } } else if (k === 'del' || k === 'no') { sure = k === 'del'; draw(); el.querySelector(sure ? '[data-k="no"]' : '[data-k="del"]')?.focus({ preventScroll: true }); }
      else if (k === 'pin') { if (!(await store.pin(p.id, !p.pin))) say(PHOTO.pins.replace('{n}', LIMIT.pins)); }
      else if (k === 'yes') { const L = newest(), i = L.indexOf(p), next = L[i + 1] || L[i - 1]; busy = true; await store.remove(p.id); busy = false; const u = urls.get(p.id); if (u) { URL.revokeObjectURL(u); urls.delete(p.id); } open = null; go(next?.id || null); sound.play('paper', null, 0.3); }
    });
    $('#photosBox').addEventListener('keydown', (e) => { if (!open) return; if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); } else if (e.key === 'ArrowRight') { step(1); e.preventDefault(); } });
    $('#photosBox').addEventListener('cancel', (e) => { if (open) { e.preventDefault(); go(null); } }); // 按返回先回到那一墙
  }
  let wired = false;
  function show(id = null) {
    if (!wired) { wired = true; wire(); } seen = new Set(store.list.filter((p) => !p.seen).map((p) => p.id)); open = id; sure = false; was = 0; draw(); ui.show('#photosBox', () => { open = null; forget(); box().innerHTML = ''; }); if (!id) store.see([...seen]); else box().querySelector('[data-k="all"]')?.focus({ preventScroll: true });
  }
  soon(() => store.open());
  return { store, take: (s) => take(s).catch((e) => console.error(e)), show, room: () => store.room(), get fresh() { return store.fresh; }, get count() { return store.count; }, clear: () => Promise.race([store.clear(), new Promise((ok) => setTimeout(ok, 1500))]) };
}
