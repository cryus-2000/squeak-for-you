// 五种房子。第一种是默认的，存档里认不出来的都回到它
import { makePlan } from '../plan.js';
import { PLAN as wood } from './wood.js';
import { PLAN as book } from './book.js';
import { PLAN as green } from './green.js';
import { PLAN as tree } from './tree.js';
import { PLAN as van } from './van.js';
export const TYPES = ['wood', 'book', 'green', 'tree', 'van'], RAW = { wood, book, green, tree, van };
const made = {}; export const planOf = (type) => { const t = Object.hasOwn(RAW, type) ? type : 'wood'; return (made[t] ||= makePlan(RAW[t])); };
