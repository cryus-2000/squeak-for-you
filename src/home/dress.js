// 窝里已经摆着的一件换个款式。每款长什么样在 pieces-sleep.js、pieces-play.js：build(g, s) 收到款式键，空的就是第一款
import { styleKey } from '../sim/styles.js';
import { makeFurniture } from './furniture.js';

// 整件重做，位置、掀开的盖子、窝里铺的纸巾都接着。keep=false 只是给看看（f.s 不动，f.wears 是现在穿着的）
export function restyle(home, f, s, keep = true) {
  const k = styleKey(f.key, s); if (keep) { if (k) f.s = k; else delete f.s; } if ((f.wears ?? '') === k) return f;
  const old = f.group, lid = old.userData.lid?.rotation.x, spin = old.userData.spin?.rotation.x, seen = old.visible;
  home.scene.remove(old); old.traverse((o) => o.geometry?.dispose()); home.spins = home.spins.filter((q) => q.spin !== old.userData.spin);
  f.group = makeFurniture(f.key, home.unit, k); f.wears = k; f.top = null; home.scene.add(f.group); home.sync(f); f.group.visible = seen;
  if (lid !== undefined && f.group.userData.lid) f.group.userData.lid.rotation.x = lid; if (spin !== undefined && f.group.userData.spin) f.group.userData.spin.rotation.x = spin;
  home.traces.dress(f); // 铺的纸巾、啃过刨过的样子也跟过来
  home.renderer.shadowMap.needsUpdate = true; return f;
}
