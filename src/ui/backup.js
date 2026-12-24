// 设置里的“存档”那一行：存一份、读回来、换回去。收成一段字和认一段字在 ../backup.js，换上去在 store.js 的 swapSave
import { BACKUP as T } from '../sim/lines-backup.js';
import { MAX, about, pack, unpack } from '../backup.js';
import { UNDO_KEY, swapSave } from '../store.js';

const two = (n) => String(n).padStart(2, '0');
const when = (t) => { const d = new Date(t), y = d.getFullYear(); return `${y === new Date().getFullYear() ? '' : `${y} 年 `}${d.getMonth() + 1} 月 ${d.getDate()} 日 ${two(d.getHours())}:${two(d.getMinutes())} `; };
const DONE = UNDO_KEY + 'ne'; // 换好了要重新打开页面，那句话留到进门再说

// gather 存之前把窝里的抄进来；redraw 重画设置；seal 换好以后这一页不许再存；stale 别的页面更新
export function createBackup({ ui, save, esc, gather, redraw, seal, stale }) {
  const coarse = () => matchMedia('(pointer:coarse)').matches, chat = () => /MicroMessenger|QQ\/|Weibo|DingTalk|AliApp/i.test(navigator.userAgent); // 这些里头下载不了
  let step = '', text = '', pasted = '', got = null, line = '', bad = '', undo, busy = false, input = null;
  const photos = () => ui.photos?.count || 0, mine = () => { gather(); return pack(save, { photos: photos() }); };
  const kept = () => { if (undo === undefined) { let t = null; try { t = localStorage.getItem(UNDO_KEY); } catch {} const q = t ? unpack(t) : null; undo = q?.ok ? q : null; } return undo; };
  const say = (t, v) => t.replace(/\{\w+\}/, () => v), box = () => ui.$('#settingsBox .body');
  const go = (to, focus) => { step = to; redraw(); const f = focus && box().querySelector(`[data-k="${focus}"]`); f?.focus({ preventScroll: true }); (box().querySelector('.keep') || f)?.scrollIntoView({ block: 'nearest' }); };
  const reset = () => { step = text = pasted = line = bad = ''; got = null; };

  const part = (name, i) => `<p><b>${name}</b><span>${say(T.rats, i.rats)}${i.own.length ? say(T.own, esc(i.own.join('、'))) : ''}<br>${say(T.seeds, i.seeds)}${i.at ? `，${say(T.at, when(i.at))}` : ''}</span></p>`;
  function html() {
    const old = kept(), row = `<div class="row"><b>${T.label}</b><div class="two"><button data-k="keep-save" aria-expanded="${step === 'saved'}">${T.save}</button><button data-k="keep-load" aria-expanded="${step === 'load' || step === 'ask'}">${T.load}</button></div></div>`;
    const shut = `<button data-k="keep-shut">${T.close}</button>`;
    if (step === 'saved') return `${row}<div class="keep" role="group" aria-label="${T.save}"><p role="status">${line}</p>${photos() ? `<p>${say(T.photos, photos())}</p>` : ''}<textarea readonly rows="3" data-k="keep-text" aria-label="${T.copy}">${text}</textarea><p class="dim">${T.keep}</p><div class="acts">${shut}<button class="main" data-k="keep-copy">${T.copy}</button></div></div>`;
    if (step === 'load') return `${row}<div class="keep" role="group" aria-label="${T.load}"><p id="keepOr">${T.or}</p><textarea rows="3" data-k="keep-paste" placeholder="${T.here}" aria-labelledby="keepOr" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea><p class="bad" role="alert">${bad}</p><div class="acts">${shut}<button data-k="keep-look">${T.look}</button><button class="main" data-k="keep-pick">${T.pick}</button></div></div>`;
    if (step === 'ask' || step === 'back') {
      const b = step === 'back', i = got.info, more = b ? T.again : T.kept + (old ? T.over : '');
      return `${row}<div class="keep" role="group" aria-label="${b ? T.askBack : T.ask}"><h3>${b ? T.askBack : T.ask}</h3><div class="pair">${part(b ? T.thatBack : T.that, i)}${part(T.now, about(save))}</div><p>${more}</p>${!b && i.photos ? `<p>${say(T.lost, i.photos)}</p>` : ''}${photos() ? `<p>${T.album}</p>` : ''}<p class="bad" role="alert">${bad}</p><div class="acts"><button data-k="keep-no">${T.no}</button><button class="main" data-k="keep-yes">${b ? T.back : T.yes}</button></div></div>`;
    }
    return row + (old ? `<div class="row undo"><span>${T.undo}<small>${say(T.gone, when(old.info.at))}</small></span><button data-k="keep-back">${T.back}</button></div>` : '');
  }

  // 手机上走系统的分享（能存进“文件”），电脑上直接下载；聊天软件里两样都不行，就只给那段字
  async function store() {
    const at = Date.now(), d = new Date(at), body = `${say(T.head, when(at))}\r\n\r\n`, name = say(T.name, `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}`);
    const tell = (t) => { line = t; if (step === 'saved') redraw(); }, saved = () => tell(T.file + T.spare);
    text = mine(); line = T.chat; let file = null; if (!chat()) try { file = new File([body, text, '\r\n'], name, { type: 'text/plain' }); } catch {}
    const share = file && coarse() && navigator.canShare?.({ files: [file] }); if (share) line = T.sharing; go('saved', 'keep-copy'); // 先把那段字摆出来，分享那边不回话也不耽误
    if (!file) return; if (!share) { down(file, name); return saved(); }
    try { await navigator.share({ files: [file] }); tell(T.shared + T.spare); } catch (e) { if (e.name === 'AbortError') tell(T.quit); else { down(file, name); saved(); } }
  }
  function down(file, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  async function copy(b) {
    const area = box().querySelector('[data-k="keep-text"]'); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { area.focus({ preventScroll: true }); area.setSelectionRange(0, text.length); try { ok = document.execCommand('copy'); } catch {} }
    b.textContent = ok ? T.copied : T.hold;
  }
  // 认一认。不认得只说一声，什么都不动
  function look(t) { const q = unpack(t); if (q.ok) { got = q; bad = ''; return go('ask', 'keep-no'); } fail(q.why); }
  const fail = (why) => { bad = T.why[why] + (why === 'empty' || why === 'full' ? '' : T.same); go(step, step === 'load' ? 'keep-pick' : 'keep-no'); };
  function pick() {
    if (!input) { input = document.createElement('input'); input.type = 'file'; input.hidden = true; input.tabIndex = -1; ui.$('#settingsBox').append(input); // 不限定类型：有的手机会把存下来的 txt 认成别的，限定了就点不动
      input.addEventListener('change', async () => { const f = input.files[0]; if (!f) return; let t = null; const big = f.size > MAX * 1.1; try { t = big ? '' : await f.text(); } catch {} input.value = ''; if (step !== 'load') return; if (big) fail('big'); else if (t === null) fail('broken'); else look(t || '?'); }); }
    input.click();
  }
  function swap() {
    if (busy) return; if (stale()) return; const next = got.save, ok = swapSave(next, mine());
    if (ok !== true) return ok === 'stale' ? void stale() : fail('full');
    busy = true; seal(); try { sessionStorage.setItem(DONE, step); } catch {} location.reload();
  }

  function wire(el) {
    const on = (k, f) => { const b = el.querySelector(`[data-k="${k}"]`); if (b) b.onclick = () => f(b); };
    on('keep-save', () => (step === 'saved' ? (reset(), go('', 'keep-save')) : (reset(), store()))); on('keep-load', () => (step === 'load' ? (reset(), go('', 'keep-load')) : (reset(), go('load', 'keep-pick'))));
    on('keep-shut', () => { const k = step === 'saved' ? 'keep-save' : 'keep-load'; reset(); go('', k); }); on('keep-copy', copy); on('keep-pick', pick); on('keep-look', () => look(pasted)); on('keep-yes', swap);
    on('keep-no', () => { const b = step === 'back'; got = null; bad = ''; go(b ? '' : 'load', b ? 'keep-back' : 'keep-pick'); }); on('keep-back', () => { got = kept(); bad = ''; go('back', 'keep-no'); });
    const a = el.querySelector('[data-k="keep-paste"]'); if (a) a.oninput = () => { pasted = a.value.slice(0, MAX + 1); }; const t = el.querySelector('[data-k="keep-text"]'); if (t) t.onclick = () => t.setSelectionRange(0, t.value.length);
  }
  // 进门时说一声：刚读回来的；苹果手机从桌面打开的是另一份存储，头一回来的告诉她怎么搬
  function hello(first) { let d = null; try { d = sessionStorage.getItem(DONE); sessionStorage.removeItem(DONE); } catch {} return d ? (d === 'back' ? T.undone : T.done) : first && navigator.standalone === true ? T.fresh : ''; }
  return { html, wire, reset, hello };
}
