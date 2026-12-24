// 一个画笔、一个循环。小窝和特写轮流用，谁在台上谁才动
import { WebGLRenderer } from 'three';
import { createUI } from './ui/ui.js';
import { renewLight } from './home/home.js';
import { GRADE } from './home/grade.js';

if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) throw Object.assign(new Error('old browser'), { old: true }); // iOS 15.4 以前
const canvas = document.querySelector('#stage'), gate = document.querySelector('#gate');
const lite = matchMedia('(pointer:coarse)').matches || innerWidth < 750;
const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x8a6442, 1);

let view = 'home', lost = false, last = 0, shown = 0, seen = 0, seenAt = 0, step = 0, settled = 0, slow = 0, quick = 0, best = 0;
// 跑不动就一档一档降清晰度，再不行影子隔一帧画一次
let due = 0, quickTried = -1, chill = performance.now() + 2500; // 开场忙完了，再趁空把特写备好
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 50));
const STEPS = [1, 0.84, 0.7, 0.58];

function fit() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  if (view === 'home') {
    renderer.setPixelRatio(Math.min(lite ? 2 : 1.75, devicePixelRatio || 1, Math.sqrt((lite ? 2.2e6 : 3.6e6) / (w * h))) * STEPS[step]);
    renderer.setSize(w, h, false);
  }
  ui.resize(w, h);
  settled = performance.now() + 1500; seen = 0; seenAt = 0;
}
const ui = createUI({ renderer, canvas, lite, gate, onView(v) { view = v; canvas.dataset.view = v; last = 0; fit(); } });

// 影子隔一帧画一次。后来才打开的家也要跟着
function easy(on) { ui.slow = on; ui.home.each((h) => { h.lite = lite || on; if (h.live) { renderer.shadowMap.autoUpdate = !h.lite; renderer.shadowMap.needsUpdate = true; } }); }
// 改画布大小会把画面清空，所以先记着，下一帧动笔之前再改
function turn() { step += due; due = slow = quick = 0; easy(step > 1); GRADE.tier = step > 2 ? 0 : 2; fit(); }

function loop(now) {
  requestAnimationFrame(loop);
  // 切走的那段时间不能算成“跑得慢”
  if (lost || document.hidden || (last && now - last > 1000)) { last = document.hidden || lost ? 0 : now; seen = seenAt = 0; slow = 0; settled = Math.max(settled, now + 1500); if (lost || document.hidden) return; }
  const dt = last ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 1 / 60;
  last = now; if (due) turn();
  ui.frame(now, dt);
  if (!ui.home.home?.grade.brewing) shown++;
  if (shown === 4) ui.opened(); // 窝画出来了，开始界面的按钮这时候才亮
  if (chill && view === 'home' && now > chill && now - ui.touchedAt > 700) { chill = 0; idle(() => { const more = view === 'home' && !lost && ui.warm(); if (more) chill = performance.now() + (more === 'later' ? 2000 : 600); if (more !== 'later') last = seen = seenAt = 0; }); } // later：还没进门，进了门再备
  if (view !== 'home' || now < settled) return;
  seenAt ||= now; seen++;
  if (now - seenAt < 2500) return;
  const fps = (seen * 1000) / (now - seenAt); seen = 0; seenAt = 0;
  // 连着两回都慢才降；降过以后一直很顺（二十秒），就试着升回来，升上去又慢的那档不再试
  if (fps < 32) { quick = 0; if (++slow > 1 && step < STEPS.length - 1) { best = Math.max(best, quickTried === step ? step + 1 : 0); due = 1; } }
  else { slow = 0; if (fps > 54 && step > best && ++quick > 7) { quickTried = step - 1; due = -1; } }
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
  lost = false; last = 0;
  renewLight(renderer); ui.home.each((h) => h.relight()); ui.thumbs.dispose();
  if (view === 'home') { ui.home.home.stop(); ui.home.home.start(); }
  fit(); ui.scenes.rehold(); if (!ui.scenes.on) ui.note('好了，接着玩。', 1800, 1);
});

ui.begin();
requestAnimationFrame(loop);
window.__loft = { ui, renderer, grade: GRADE, get fps() { return seenAt ? (seen * 1000) / Math.max(1, performance.now() - seenAt) : 0; }, get step() { return step; } };
