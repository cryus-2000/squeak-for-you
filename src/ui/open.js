// 哪些入口现在该有。都在这儿判断，界面只照着摆，不自己猜；没有的就不出现，不画灰的
const least = (sim) => sim.sets('look', 'rats').some((q) => !q.owned && sim.state.seeds >= q.cost);
const dressed = (s) => Object.values(s.wear.got).some((t) => Object.keys(t).length > 0);

export function open(sim) {
  const s = sim.state, next = !!sim.next(), a = next ? null : sim.adoption();
  return {
    care: true, play: true, arrange: true, memory: true, diary: true, guidebook: true, films: true,
    gifts: Object.keys(s.gifts).length > 0,
    floors: sim.floors().built > 1,
    next, adopt: !!a && !a.full, // 还有没到的；都到齐了，还能自己接
    dress: s.told.dress || dressed(s) || least(sim), // 第一次攒够换一套；来了就不走，玩过的老存档一直有（见 store.js 的 told）
    album: sim.photos?.() > 0, // 它们拍了第一张就来（张数在 ui/photos.js）
    // 这几样还没做。做好了把条件写在这儿，入口自己会出来
    photo: false, lesson: false, outing: false,
    houses: sim.houses().some((h) => !h.here && h.ok), // 木屋三层都搭好了，或者已经住过别的
  };
}

// 刚来的入口亮一圈，一辈子只亮一次。头一回算的时候就有的，都当见过了。返回这回刚来的
export function arrivals(sim, now = open(sim)) {
  const told = sim.state.told, ids = Object.keys(now).filter((k) => now[k]), fresh = told.seen.length ? ids.filter((k) => !told.seen.includes(k)) : [];
  if (now.dress) told.dress = true;
  if (!told.seen.length) told.seen = ids; else if (fresh.length) told.seen = [...told.seen, ...fresh];
  return fresh;
}
