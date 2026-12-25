// 一个画笔、一个循环。小窝和特写轮流用，谁在台上谁才动
import { WebGLRenderer } from 'three';
import { createUI } from './ui/ui.js';
import { renewLight } from './home/home.js';
import { GRADE } from './home/grade.js';
import { SHADE } from './home/thrift.js';
import { BASE, LADDER, createGauge, createPace, createRest, ratioOf, roomOf } from './pace.js';

if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) throw Object.assign(new Error('old browser'), { old: true }); // iOS 15.4 以前
const canvas = document.querySelector('#stage'), gate = document.querySelector('#gate');
const lite = matchMedia('(pointer:coarse)').matches || innerWidth < 750;
const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x8a6442, 1);

let view = 'home', lost = false, last = 0, shown = 0, cost = 0;
let due = false, chill = performance.now() + 2500; // 开场忙完了，再趁空把特写备好
// 画质走到哪一档，账在 pace.js。上次在这台机器上走到哪档记着，下次直接从那儿开始
const STEPS = lite ? LADDER.hand : LADDER.desk, KEY = 'squeak-pace', dots = () => devicePixelRatio || 1, screenKey = () => [lite ? 1 : 0, dots(), screen.width, screen.height].join();
const learnt = (() => { try { const k = JSON.parse(localStorage.getItem(KEY)); if (k?.on === screenKey() && STEPS[k.level]) return k; } catch {} return {}; })();
const pace = createPace({ n: STEPS.length, at0: learnt.level ?? BASE, cap: learnt.cap || 0 }), rest = createRest(), gauge = createGauge(renderer.getContext());
let level = pace.level, touched = 0, pressed = 0, noted = '';
for (const k of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup']) addEventListener(k, () => { touched = performance.now(); }, { capture: true, passive: true });
for (const k of ['pointerdown', 'pointerup', 'keydown']) addEventListener(k, () => { pressed = performance.now(); }, { capture: true, passive: true });
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 50));

function fit() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  if (view === 'home') {
    renderer.setPixelRatio(ratioOf(STEPS[level], w, h, dots()));
    renderer.setSize(w, h, false);
  }
  ui.resize(w, h);
  pace.settle(1500);
}
const ui = createUI({ renderer, canvas, lite, gate, onView(v) { view = v; canvas.dataset.view = v; last = 0; fit(); } });

// 一档里除了清晰度，别的都在这儿换。后来才打开的家也跟着
function dress() { const q = STEPS[level]; SHADE.map = q.map; SHADE.fur = q.fur; renderer.near = q.near; ui.slow = level > BASE + 1; ui.home.each((h) => { h.lite = lite || ui.slow; }); GRADE.tier = level > BASE + 2 ? 0 : 2; }
// 改画布大小会把画面清空，所以先记着，下一帧动笔之前再改
function turn() { due = false; level = pace.level; dress(); fit(); }
// 走到哪档、屏幕多快，变了就记
function note() { const s = pace.keep + '/' + Math.round(pace.cap); if (s === noted) return; noted = s; try { localStorage.setItem(KEY, JSON.stringify({ on: screenKey(), level: pace.keep, cap: pace.cap })); } catch {} }
// 这会儿能不能备东西：刚按过什么、镜头正推着的时候不备，一备就是一百毫秒，正好顿在抱起来的半路上
const spare = () => !ui.moving && !ui.scenes.playing && performance.now() - Math.max(ui.touchedAt || 0, pressed) > 700;
// 几秒没人碰就少画几帧；全睡着了再少些。放片子、搬家、拿着东西的时候不省
function want(now) { if (view !== 'home' || now - Math.max(touched, ui.touchedAt || 0) < 5000 || ui.gated || ui.moving || ui.scenes.on || ui.scenes.playing) return 0; const h = ui.home.home; if (!h || h.filming || h.dolly || h.editing) return 0; return h.pets.length && h.pets.every((p) => p.asleep) ? 30 : 60; }

function loop(now) {
  requestAnimationFrame(loop);
  // 切走的那段时间不能算成“跑得慢”
  if (lost || document.hidden || (last && now - last > 1000)) { last = document.hidden || lost ? 0 : now; pace.settle(1500); if (lost || document.hidden) return; }
  if (!rest(now, pace.hz, want(now))) return;
  const gap = last ? now - last : 1000 / 60, dt = Math.min(0.05, Math.max(0.001, gap / 1000)), began = performance.now();
  last = now; if (due) turn(); SHADE.every = Math.max(STEPS[level].every, Math.round(Math.min(pace.hz, 1000 / gap) / 72) || 1); // 很快的屏，影子一秒七十来次就够了
  const count = view === 'home'; if (count) gauge.open();
  ui.frame(now, dt); if (count) gauge.shut();
  cost += (performance.now() - began - cost) * 0.05;
  if (!ui.home.home?.grade.brewing) shown++;
  if (shown === 4) ui.opened(); // 窝画出来了，开始界面的按钮这时候才亮
  if (!chill && view === 'home' && ui.home.lacking) chill = now + 3000; // 换房子的时候手机上收走过几家，新来了一只小仓鼠：趁空再备上
  if (chill && view === 'home' && now > chill && spare()) { chill = 0; idle(() => { if (view !== 'home' || lost || !spare()) return void (chill = performance.now() + 400); const more = ui.warm(); if (more) chill = performance.now() + (more === 'later' ? 2000 : 600); if (more !== 'later') { last = 0; pace.settle(600); } }); } // later：还没进门，进了门再备
  if (view !== 'home' || rest.thin || ui.moving || ui.home.row.warming || !last) return;
  if (pace.tick(gap, roomOf(cost, gauge.ms))) due = true; note();
}

const send = (type) => (e) => ui.pointer(type, e);
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.focus({ preventScroll: true }); ui.pointer('down', e); });
canvas.addEventListener('pointermove', send('move'));
canvas.addEventListener('pointerup', send('up'));
canvas.addEventListener('pointercancel', send('cancel'));
canvas.addEventListener('lostpointercapture', send('cancel'));
canvas.addEventListener('pointerleave', () => ui.home.leave());
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); ui.wheel(e); }, { passive: false });
for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, (e) => e.preventDefault()); // Safari 整页缩放
for (const k of ['keydown', 'keyup']) document.addEventListener(k, (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && ui.key(e)) e.preventDefault(); });
// 只有用键盘在按钮间走动时才画焦点框；按空格摸、按 Esc 返回不算
document.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.dataset.keys = 1; }, true);
document.addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);
addEventListener('resize', fit);
addEventListener('blur', () => ui.away());
addEventListener('pagehide', () => ui.away());
document.addEventListener('visibilitychange', () => (document.hidden ? ui.away() : ui.back()));

canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; ui.lost(); ui.away(); if (!ui.scenes.on) ui.note('画面歇了一下，马上回来。', 60000, 1); }); // 正放着片子就不说了，排到放完已经是旧话
canvas.addEventListener('webglcontextrestored', () => {
  lost = false; last = 0; gauge.reset();
  renewLight(renderer); ui.home.each((h) => h.relight()); ui.thumbs.dispose();
  if (view === 'home') { ui.home.home.stop(); ui.home.home.start(); }
  fit(); ui.scenes.rehold(); if (!ui.scenes.on) ui.note('好了，接着玩。', 1800, 1);
});

dress();
ui.begin();
requestAnimationFrame(loop);
window.__loft = { ui, renderer, grade: GRADE, pace, shade: SHADE, get fps() { return pace.hz; }, get step() { return Math.max(0, level - BASE); }, get level() { return level; }, get cost() { return [cost, gauge.ms]; } };
