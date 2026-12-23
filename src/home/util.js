const { atan2, sin, cos, min, max, random, floor } = Math;
export const pick = (a) => a[floor(random() * a.length)];
export const wrap = (a) => atan2(sin(a), cos(a));
export const ease = (t) => t * t * (3 - 2 * t);
export const range = (a, b) => a + random() * (b - a);
export const clamp = (x, a, b) => max(a, min(b, x));
