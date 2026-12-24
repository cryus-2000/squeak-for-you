// 木屋的平面，照从前的叫法给出来。数字都在 plans/wood.js；要问的房子不一定是木屋的，去问 home.plan（见 plan.js）
import { planOf } from './plans/index.js';
export { BACK, EAVE, PITCH, SLAB, WALL, X } from './plans/wood.js';

const P = planOf('wood');
export const { LV, links: LINKS, door: DOOR, most: MOST, openFloors, linksOf, solidsOf, allowed, ceiling, trouble, zonesOf: keepOf } = P;
export const RAMPS = LINKS.map(({ from, to, w, ramp }) => ({ from, to, w, ...ramp })), SAY = { ...P.say, out: P.floors.map((f) => f.out) }, KITS = LV.map((_, l) => (l ? P.kits[l] : []));
export const rectOf = (lv) => LV[lv]?.rect || null, walkOf = (lv) => LV[lv]?.walk || null;
