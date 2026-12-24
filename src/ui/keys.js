// 电脑上按着走的键：W A S D 挪，Q E 转，Shift 快一点。按键盘上的位置认，换了输入法、键盘布局也一样。
const { exp, abs, hypot } = Math;
const HELD = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [1, 0, 0], KeyD: [-1, 0, 0], KeyQ: [0, 0, -1], KeyE: [0, 0, 1] };
export const ARROW = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };
// 小窝里一下就到的：去谁家、今天的小事、拍照（右上角有那台相机的时候）
export const GO = { KeyH: 'place', KeyT: 'today', KeyP: 'camera' };
// 正在打字就不管
export const typing = (e) => e.isComposing || !!e.target?.closest?.('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable=""],[contenteditable=true]');

export function heldKeys() {
  const down = new Set(), v = [0, 0, 0]; let fast = false;
  const clear = (now) => { down.clear(); fast = false; if (now === true) v.fill(0); }; // now：滑着的那一点也收住
  // 按下时可能松在别处：松手自己听
  addEventListener('keyup', (e) => { down.delete(e.code); if (e.key === 'Shift') fast = false; }, true); addEventListener('keydown', (e) => { if (e.key === 'Shift') fast = true; else if (e.ctrlKey || e.metaKey || e.altKey) clear(); }, true); addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
  return {
    clear, get on() { return down.size > 0; },
    press(e, only) { if (!HELD[e.code] || typing(e) || (only && !only.includes(e.code))) return false; if (e.shiftKey) fast = true; down.add(e.code); return true; },
    // 每帧：[左右, 前后, 转]，起步和停下都带一点缓。still：不要缓
    frame(dt, still) {
      const w = [0, 0, 0]; for (const k of down) for (let i = 0; i < 3; i++) w[i] += HELD[k][i]; const l = hypot(w[0], w[1]); if (l > 1) { w[0] /= l; w[1] /= l; }
      const e = still ? 1 : 1 - exp(-dt * 11); for (let i = 0; i < 3; i++) { v[i] += (w[i] * (fast ? 2.2 : 1) - v[i]) * e; if (!w[i] && abs(v[i]) < 0.01) v[i] = 0; } return v;
    },
  };
}
