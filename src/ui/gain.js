const { max } = Math;
// 得了什么、花了什么：在数字旁边浮一下就走。面板开着的时候要挂在面板里，不然会被压在底下
export function gain(root, el, text, less = false) {
  if (!el) return;
  const r = el.getBoundingClientRect(); if (!r.width) return;
  const box = el.closest('dialog') || root, s = document.createElement('span');
  s.className = `gain${less ? ' less' : ''}`; s.textContent = text; s.setAttribute('aria-hidden', 'true');
  for (const o of box.querySelectorAll(':scope > .gain')) o.remove(); // 连着来的不叠在一起
  s.style.left = `${Math.min(innerWidth - 46, r.left + r.width / 2)}px`; s.style.top = `${r.bottom + 3}px`;
  // 小窝里数字底下是字幕，特写里是它的叫声，都改放在右边
  if (box === root && r.right + max(58, 34 + text.length * 14) < innerWidth) { s.classList.add('side'); s.style.left = `${r.right + 7}px`; s.style.top = `${r.top + r.height / 2}px`; }
  box.append(s); setTimeout(() => s.remove(), 1500);
}
// 现在看得见的那个瓜子数：开着面板就是面板里的
export const purse = (root) => [...(root.querySelector('dialog[open]') || root).querySelectorAll('[data-seeds]')].find((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden')?.parentElement;
