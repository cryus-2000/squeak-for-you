// 木屋的平面，照从前的叫法给出来。数字都在 plans/wood.js；要问的房子不一定是木屋的，去问 home.plan（见 plan.js）
import { planOf } from './plans/index.js';
export { BACK, EAVE, FORE, PITCH, SLAB, WALL, X } from './plans/wood.js';

const P = planOf('wood');
export const LV = P.LV.slice(0, P.base), LINKS = P.links.filter((l) => !l.wing); // 只有楼；左边的阳光房（侧屋）去问 plan
export const { door: DOOR, base: MOST, openFloors, linksOf, solidsOf, allowed, ceiling, trouble, zonesOf: keepOf } = P;
export const RAMPS = LINKS.map(({ from, to, w, ramp }) => ({ from, to, w, ...ramp })), SAY = { ...P.say, out: P.floors.map((f) => f.out) }, KITS = P.LV.map((_, l) => (l ? P.kits[l] : []));
export const rectOf = (lv) => LV[lv]?.rect || null, walkOf = (lv) => LV[lv]?.walk || null;
