// node test/toy.test.cjs [名字里的几个字]   逗逗棒：羽毛、铃铛、绳子拖到哪儿都不穿过家具、栏杆、楼板、垫料和鼠，跟得上手，扑到的那一下两只前爪真的碰着羽毛
// 量的是画出来的那几样：每根羽毛的中线、铃铛的球、绳子的每一截，和窝里真的三角面、每只鼠身子的外形比
const assert = require('assert'), T = require('./car.test.cjs'), { X, nest, dice, FLOORS } = T, { Vector3, Matrix4, Box3 } = require('three');
const { hypot, abs, min, max, sin, cos, floor, ceil } = Math, random = () => Math.random(), KINDS = Object.keys(FLOORS), SOLO = { syrian: 9, pearl: 10, striped: 11 }, CELL = 0.5, BELL = 0.06;

// —— 窝里真的三角面 ——
function world(H) {
  H.scene.updateMatrixWorld(true); const skip = new Set([...H.pets.map((p) => p.rig.group), H.toyMesh, H.lead, H.dustMesh, H.ring, H.pin, H.tile, H.arrow, H.car?.root, H.car?.group].filter(Boolean)), tris = [], cells = new Map(), v = new Vector3(), m = new Matrix4(), id = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + k + 512;
  const add = (g, M, tag) => {
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, q = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); q.push(v.x, v.y, v.z); }
    for (let i = 0; i + 2 < n; i += 3) {
      const t = [0, 1, 2].flatMap((c) => { const a = (I ? I.getX(i + c) : i + c) * 3; return [q[a], q[a + 1], q[a + 2]]; }), lo = [0, 1, 2].map((a) => floor((min(t[a], t[a + 3], t[a + 6]) - 0.08) / CELL)), hi = [0, 1, 2].map((a) => floor((max(t[a], t[a + 3], t[a + 6]) + 0.08) / CELL)); if (hi[0] - lo[0] > 60 || hi[2] - lo[2] > 60) continue; t.tag = tag;
      const nx = (t[4] - t[1]) * (t[8] - t[2]) - (t[5] - t[2]) * (t[7] - t[1]), ny = (t[5] - t[2]) * (t[6] - t[0]) - (t[3] - t[0]) * (t[8] - t[2]), nz = (t[3] - t[0]) * (t[7] - t[1]) - (t[4] - t[1]) * (t[6] - t[0]), l = hypot(nx, ny, nz); if (l < 1e-9) continue; tris.push(t);
      for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { if (abs(nx * ((a + 0.5) * CELL - t[0]) + ny * ((b + 0.5) * CELL - t[1]) + nz * ((c + 0.5) * CELL - t[2])) / l > CELL * 0.87 + 0.08) continue; const k = id(a, b, c), L = cells.get(k); if (L) L.push(t); else cells.set(k, [t]); }
    }
  };
  const go = (o, tag) => { if (!o.visible || skip.has(o)) return; const f = H.items.find((q) => q.group === o); if (f) tag = f.key; if (o.isMesh && !(o.material.opacity === 0) && !o.material.isMeshBasicMaterial) { if (o.isInstancedMesh) { if (o.count * (o.geometry.index?.count || o.geometry.attributes.position.count) < 60000 && o.count <= 400) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(o.geometry, m.premultiply(o.matrixWorld), tag + '·' + 'inst'); } } else { o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.x - b.min.x < 40) add(o.geometry, o.matrixWorld, tag); } } o.children.forEach((q, i) => go(q, f || tag.length > 24 ? tag : tag + '/' + i)); }; go(H.scene, '');
  const near = (a, b, f) => { const n = ceil(hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.2) || 1, seen = new Set(), did = new Set(); for (let i = 0; i <= n; i++) { const t = i / n, k = id(floor((a.x + (b.x - a.x) * t) / CELL), floor((a.y + (b.y - a.y) * t) / CELL), floor((a.z + (b.z - a.z) * t) / CELL)); if (did.has(k)) continue; did.add(k); for (const q of cells.get(k) || []) if (!seen.has(q)) { seen.add(q); f(q); } } };
  return {
    tris,
    // 从 a 到 b 头一回碰到面是走了几成；没碰到是 1
    cross(a, b) { let best = 1, tag, face; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; near(a, b, (t) => { const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (abs(det) < 1e-12) return; const sx = a.x - t[0], sy = a.y - t[1], sz = a.z - t[2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) return; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (dx * qx + dy * qy + dz * qz) / det; if (w < 0 || u + w > 1) return; const k = (vx * qx + vy * qy + vz * qz) / det; if (k >= 0 && k < best) { best = k; tag = t.tag; face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; } }); return { at: best, tag, face }; },
    // 离最近的面多远（只看 0.08 以内）
    gap(p) { let best = 9, tag; near(p, p, (t) => { const d = apart(p, t); if (d < best) { best = d; tag = t.tag; } }); return { d: best, tag }; },
  };
}
function apart(p, t) { // 点到三角形
  const a = t, abx = a[3] - a[0], aby = a[4] - a[1], abz = a[5] - a[2], acx = a[6] - a[0], acy = a[7] - a[1], acz = a[8] - a[2], apx = p.x - a[0], apy = p.y - a[1], apz = p.z - a[2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz, d00 = abx * abx + aby * aby + abz * abz, d01 = abx * acx + aby * acy + abz * acz, d11 = acx * acx + acy * acy + acz * acz, D = d00 * d11 - d01 * d01, v = (d11 * d1 - d01 * d2) / D, w = (d00 * d2 - d01 * d1) / D, at = (v, w) => hypot(apx - v * abx - w * acx, apy - v * aby - w * acy, apz - v * abz - w * acz);
  if (v >= 0 && w >= 0 && v + w <= 1) return at(v, w); const c = (x) => max(0, min(1, x)), k = c((d00 - d01 - d1 + d2) / (d00 + d11 - 2 * d01)); return min(at(c(d1 / d00), 0), at(0, c(d2 / d11)), at(1 - k, k));
}

// —— 这一帧画出来的：铃铛在哪，每根羽毛从根到尖，绳子一截一截 ——
function parts(H) {
  const out = { bell: null, plumes: [], string: [] }; H.toyMesh.updateMatrixWorld(true); H.lead?.updateMatrixWorld(true); const end = (o, y) => new Vector3(0, y, 0).applyMatrix4(o.matrixWorld);
  for (const r of [H.toyMesh, H.lead]) if (r?.visible) r.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry; if (g.type === 'CylinderGeometry') { const h = g.parameters.height / 2; out.string.push([end(o, -h), end(o, h)]); } else if (o.scale.y > 3 * o.scale.z) out.plumes.push([end(o, 1), end(o, -1)]); else out.bell = end(o, 0); }); return out;
}
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
// 往一本账里记：每样陷进去最深多少、陷了几帧
function ledger(M, H) {
  const W = world(H), S = {}, say = (k, d, who) => { const s = (S[k] ||= { n: 0, most: 0, who: {} }); if (d > 0.012) { s.n++; s.most = max(s.most, d); s.who[who] = (s.who[who] || 0) + 1; } }; let was = null, wasOn = null, frames = 0;
  const body = (p, k) => { let d = -9, who = ''; for (const o of H.pets) { if (!o.rig.group.visible) continue; const q = M.depth(o.rig, p.x, p.y, p.z); if (q > d) { d = q; who = o.pet.key || '鼠' + o.index; } } return [d, who]; };
  return { S, W, get frames() { return frames; }, look() {
    if (!H.toy.on) { was = null; return; } frames++; const q = parts(H), { bell } = q, best = {}, put = (k, d, who) => { if (d > (best[k]?.[0] ?? 0)) best[k] = [d, who]; };
    { const g = W.gap(bell); put('铃铛进东西', BELL - g.d, g.tag); const [d, who] = body(bell); put('铃铛进鼠', d + BELL * 0.8, who); }
    for (const [a, b] of q.plumes) { const l = a.distanceTo(b), c = W.cross(bell, b); put('羽毛进东西', (1 - c.at) * bell.distanceTo(b), c.tag); for (let i = 1; i <= 8; i++) { const [d, who] = body(mix(a, b, i / 8)); put('羽毛进鼠', d, who); } if (l > 1) throw Error('羽毛太长'); }
    for (const [a, b] of q.string) { const c = W.cross(a.y < b.y ? a : b, a.y < b.y ? b : a); put('绳子进东西', c.at < 1 ? 1 : 0, c.tag); const n = ceil(min(6, a.distanceTo(b)) / 0.05), e = a.y < b.y ? [a, b] : [b, a]; for (let i = 0; i <= n; i++) { const [d, who] = body(mix(e[0], e[1], min(1, (i * 0.05) / (a.distanceTo(b) || 1)))); put('绳子进鼠', d, who); } }
    // 一帧里走了多远：直着、先竖后横、先横后竖，有一条空着就不算穿
    if (was && wasOn === H.toy.lv) { const c = W.cross(was, bell), bend = (m) => W.cross(was, m).at < 1 || W.cross(m, bell).at < 1; put('半路穿过去', c.at < 1 && bend({ x: was.x, y: bell.y, z: was.z }) && bend({ x: bell.x, y: was.y, z: bell.z }) ? 1 : 0, c.tag); } was = bell; wasOn = H.toy.lv; for (const k in best) say(k, ...best[k]);
  } };
}
const show = (S) => Object.entries(S).filter(([, s]) => s.n).map(([k, s]) => `${k} ${s.n}帧/最深${s.most.toFixed(2)} ${JSON.stringify(Object.fromEntries(Object.entries(s.who).sort((a, b) => b[1] - a[1]).slice(0, 3)))}`).join('；');
// 拖一圈：慢慢拖、拖得飞快、点在每件家具正中和边上、贴着墙、来回换楼层
function* route(H) {
  const L = [...Array(H.lvs).keys()]; for (const lv of L) {
    const [a, b, c, d] = H.span(lv), at = (u, v) => ({ x: a + 0.5 + (b - a - 1) * u, z: c + 0.5 + (d - c - 1) * v, lv }), line = function* (p, q, v) { const n = ceil((hypot(q.x - p.x, q.z - p.z) / v) * 30); for (let i = 0; i <= n; i++) yield { ...mix({ ...p, y: 0 }, { ...q, y: 0 }, i / n), lv }; }, stay = function* (p, n) { for (let i = 0; i < n; i++) yield p; };
    const P = [at(0, 0), at(1, 0.3), at(0, 0.6), at(1, 1), at(0, 1), at(1, 0), at(0.5, 0), at(0.5, 1), at(0, 0.3), at(1, 0.6)]; for (let i = 1; i < P.length; i++) yield* line(P[i - 1], P[i], i % 3 === 0 ? 40 : i % 3 === 1 ? 6 : 14);
    for (const f of H.on(lv)) { yield* stay({ x: f.x, z: f.z, lv }, 22); yield* stay({ x: f.x + 0.9, z: f.z + 0.6, lv }, 12); }
    for (let i = 0; i < 8; i++) yield* stay(at(random(), random()), 14);
  }
  for (let i = 0; i < 2 * H.lvs; i++) { const lv = i % H.lvs, [a, b, c, d] = H.span(lv); for (let n = 0; n < 16; n++) yield { x: (a + b) / 2 + sin(n / 3 + i) * 2, z: (c + d) / 2, lv }; }
}
function sweep(M, o) { const w = nest(M, o), H = w.H; w.run(3); const B = ledger(M, H); for (const p of route(H)) { const q = H.within({ ...p }); if (!q) continue; H.moveToy(q.x, q.z, true, q.lv); H.frame(1 / 30); B.look(); } return { H, w, B }; }
// 停在一处空地上等它们来扑，隔几秒挪一下：扑中的那几下，两只前爪离最近的羽毛多远
function hunt(M, o, { secs = 40, lv = 0 } = {}) {
  const w = nest(M, o), H = w.H; w.run(3); for (let i = 0; i < 40 && !H.pets.some((p) => p.lv === lv && !p.asleep && !p.busy && p.mode !== 'wheel'); i++) w.run(1); /* 只在拿出来那一下喊鼠，得等有闲着的 */ const B = ledger(M, H), nav = H.navs[lv], [a, b, c, d] = H.span(lv), hits = [], far = [], open = () => { for (let i = 0; i < 400; i++) { const x = a + (b - a) * random(), z = c + (d - c) * random(); if (nav.clearance(x, z) > 0.9 && !H.inKeep?.(lv, x, z)) return { x, z }; } return { x: (a + b) / 2, z: (c + d) / 2 }; }; let at = open(), n = 0, held = new Map(), away = new Vector3();
  for (let i = 0; i < secs * 30; i++) {
    if (i % 210 === 209) at = open(); H.moveToy(at.x + 0.25 * sin(i / 17), at.z + 0.25 * cos(i / 23), true, lv); H.frame(1 / 30); B.look(); const q = parts(H);
    for (const p of H.pets) { const on = p.action.paw && p.status === '在追逗逗棒' && (!('grip' in H.toy) || H.toy.grip?.p === p), t = on ? (held.get(p) || 0) + 1 : 0; held.set(p, t); if (t === 1) n++; if (t < 7) continue; for (const f of [2, 3]) { const W = p.rig.feet[f].world; let e = 9; for (const [a, b] of q.plumes) for (let k = 0; k <= 10; k++) { const m = mix(a, b, k / 10); e = min(e, hypot(m.x - W.x, m.y - W.y, m.z - W.z)); } far.push(e); } }
  }
  far.sort((x, y) => x - y); return { H, B, n, far };
}

const SHARE = { 铃铛进东西: 0.004, 羽毛进东西: 0.012, 绳子进东西: 0.004, 半路穿过去: 0.004, 铃铛进鼠: 0.006, 羽毛进鼠: 0.012, 绳子进鼠: 0.012 }; // 每样最多占几成帧：擦到一两帧看不出来，再多就看得出来了
const clean = (B, id) => { for (const k in SHARE) assert.ok((B.S[k]?.n || 0) <= max(3, SHARE[k] * B.frames), id + ' ' + B.frames + '帧里 ' + show(B.S)); };
const homes = [...KINDS, ...Object.keys(SOLO)].map((k) => [k, SOLO[k] === undefined ? { type: k, seed: 3 } : { type: 'flat', key: k, folk: [SOLO[k]] }]);
const tests = {};
for (const [k, o] of homes) tests[k + '：拖一圈（慢的、飞快的、点在家具上、贴着墙、来回换楼层），羽毛、铃铛、绳子不穿家具、楼板，也不穿鼠'] = async () => { const { H, B } = sweep(await X, o); clean(B, k); assert.ok(B.frames > 400); H.dispose(); };
for (const [k, o] of homes) tests[k + '：扑到的那一下两只前爪真的碰着羽毛，追的时候也不穿鼠'] = async () => {
  const M = await X; for (const lv of k === 'flat' || SOLO[k] !== undefined ? [0] : [0, 1]) {
    const id = k + ' ' + lv + '层', seen = []; // 逗的地方偏，一局里可能只来一回：头一局少于两回就再量两局，三局加起来得有十二回
    for (let g = 0; g < (seen[0] < 2 ? 3 : 1); g++) { const { H, B, n, far } = hunt(M, g ? { ...o, seed: 20 + g } : o, { lv }); seen.push(n); if (!n) { H.dispose(); continue; } assert.ok(far[floor(far.length / 2)] < 0.06 && far[floor(far.length * 0.9)] < 0.12, id + ' 前爪离羽毛 ' + [0.5, 0.9, 0.999].map((q) => far[floor(far.length * q)].toFixed(2))); clean(B, id); H.dispose(); }
    assert.ok(seen[0] >= 2 || seen.reduce((a, b) => a + b) >= 12, id + ' 每局四十秒，只扑中 ' + seen + ' 回');
  }
};
tests['手一挪马上就跟过去，不变迟钝'] = async () => {
  const M = await X; for (const [k, o] of homes) { const { H, run } = nest(M, o), took = []; run(2); let late = 0; for (let lv = 0; lv < H.lvs; lv++) { const [a, b, c, d] = H.span(lv); for (let i = 0; i < 24; i++) { const q = H.within({ x: a + 0.5 + (b - a - 1) * random(), z: c + 0.5 + (d - c - 1) * random(), lv }); if (!q) continue; H.moveToy(q.x, q.z, true, lv); let t = 0; for (; t < 60; t++) { H.frame(1 / 60); if (hypot(H.toy.x - H.toy.tx, H.toy.z - H.toy.tz) < 0.35) break; } if (H.toy.grip) continue; /* 正被抱着，本来就不跟手 */ took.push(t / 60); if (t === 60) late++; } } took.sort((x, y) => x - y); assert.ok(took[floor(took.length / 2)] < 0.36 && took[floor(took.length * 0.9)] < 0.5 && late <= took.length * 0.03, k + ' ' + took.slice(-6)); H.dispose(); }
};
tests['点在家具上：停在它顶上或者紧挨着，不往里钻，也不躲得老远'] = async () => {
  const M = await X; for (const [k, o] of homes) { const { H, run } = nest(M, o); run(2); const W = world(H); for (let lv = 0; lv < H.lvs; lv++) for (const f of H.on(lv)) { const q = H.within({ x: f.x, z: f.z, lv }); if (!q) continue; H.moveToy(q.x, q.z, true, lv); run(1.5); const { bell, plumes } = parts(H), id = k + ' ' + lv + ' ' + f.key; const box = new Box3().setFromObject(f.group), off = hypot(max(box.min.x - bell.x, 0, bell.x - box.max.x), max(box.min.z - bell.z, 0, bell.z - box.max.z)); assert.ok(off < 0.8, id + ' 离这件家具 ' + off.toFixed(2)); for (const [, b] of plumes) assert.ok((1 - W.cross(bell, b).at) * bell.distanceTo(b) < 0.06, id + ' 羽毛扎进 ' + W.cross(bell, b).tag); } H.dispose(); }
};
tests['楼上有鼠的时候：铃铛贴着天花板也不顶穿楼板，楼上那只隔着楼板抱不着'] = async () => {
  const M = await X; for (const k of KINDS.filter((k) => FLOORS[k] > 1)) {
    const { H, run } = nest(M, { type: k, seed: 5 }); let n = 0; run(4); for (let i = 0; i < 400 && n < 60; i++) {
      run(0.2); const p = H.pets.find((p) => p.lv && !p.inside && p.rig.group.visible && H.within({ x: p.c.x, z: p.c.z, lv: p.lv - 1 })); if (!p) continue; const { x, z } = p.c, lv = p.lv - 1, T = H.toy; H.moveToy(x, z, true, lv); if (!T.on) continue; const D = H.field.deck(lv), w = H.field.at(x, z); if (D.LO[w] > 90 || D.HI[w] - D.LO[w] < 1) continue;
      Object.assign(T, { x, z, y: D.HI[w] - 0.13, tx: x, tz: z, grip: null, way: null }); assert.equal(H.catchToy(p), false, k + ' 楼上的' + p.pet.name + '抱住了楼下的'); H.offPets(T, D, H.field, 9); assert.ok(T.y < D.HI[H.field.at(T.x, T.z)], `${k} ${lv} 层的铃铛顶到 ${T.y.toFixed(2)}，天花板才 ${D.HI[w].toFixed(2)}`); n++;
    } assert.ok(n > 8, k + ' 只试了 ' + n + ' 回'); H.dispose();
  }
};
tests['几层的房子里绳子是顺的：拐弯是圆的，看上去不往下折'] = async () => {
  const M = await X; for (const k of KINDS.filter((k) => FLOORS[k] > 1)) {
    const { H, run } = nest(M, { type: k, seed: 9 }), cam = (v) => v.clone().project(H.camera).y * innerHeight * 0.5; let n = 0, sharp = 0, down = 0, at; run(2);
    for (let i = 0; i < 1500; i++) {
      if (i % 60 === 0) { const lv = floor(random() * H.lvs), [a, b, c, d] = H.span(lv); at = H.within({ x: a + 0.4 + (b - a - 0.8) * random(), z: c + 0.4 + (d - c - 0.8) * random(), lv }) || at; } if (!at) continue; H.moveToy(at.x + 0.3 * sin(i / 20), at.z, true, at.lv); H.frame(1 / 30); if (!H.toy.on) continue;
      n++; const S = parts(H).string; let turn = 0, fall = 0; S.forEach(([a, b], j) => { fall += max(0, cam(a) - cam(b)); if (j) turn = max(turn, b.clone().sub(a).angleTo(S[j - 1][1].clone().sub(S[j - 1][0]))); }); if (turn > 0.8) sharp++; if (fall > 10) down++;
    } assert.ok(sharp < 0.12 * n && down < 0.25 * n, `${k} ${n} 帧里拐角尖的 ${sharp}，往下折的 ${down}`); H.dispose();
  }
};
tests['拿起来马上就有：进窝以后趁空先备好；盖子开了合了也不用重等，搬过家具会自己重画'] = async () => {
  const M = await X; for (const [k, o] of homes) {
    const { H } = nest(M, o), tick = (n) => { const was = performance.now; let t = 0; performance.now = () => (t += 0.4); try { for (let i = 0; i < n; i++) H.frame(1 / 30); } finally { performance.now = was; } }, [a, b, c, d] = H.span(0), at = H.within({ x: (a + b) / 2, z: (c + d) / 2, lv: 0 }); // 假的钟：每看一次过 0.4 毫秒，慢手机差不多这样
    for (let i = 0; i < 40 && !(H.field && !H.sketch); i++) tick(30); assert.ok(H.field && !H.sketch, k + ' 四十秒还没备好'); H.moveToy(at.x, at.z, true, 0); assert.ok(H.toyMesh.visible, k + ' 点下去没马上出来'); H.moveToy(0, 0, false);
    const f = H.items[0]; f.open = 1; H.moveToy(at.x, at.z, true, 0); assert.ok(H.toyMesh.visible, k + ' 盖子一开就得重等'); H.moveToy(0, 0, false); f.open = 0; const was = H.field; f.x += 0.01; for (let i = 0; i < 40 && (H.field === was || H.sketch); i++) tick(30); assert.ok(H.field !== was, k + ' 搬过家具没重画'); H.dispose();
  }
};
tests['指着靠墙的柜子、摆着的书：停在外头或者顶上，不钻进里头去'] = async () => { // 实心的只有表面，从里头往外看先碰到的都是背面
  const M = await X; let n = 0; for (const k of KINDS.filter((k) => FLOORS[k] > 1)) {
    const { H, run } = nest(M, { type: k, seed: 4 }); run(2); const W = world(H), side = (p, d) => { const q = { x: p.x + d[0] * 3.5, y: p.y + d[1] * 3.5, z: p.z + d[2] * 3.5 }, c = W.cross(p, q); if (c.at === 1) return 0; const t = c.face; return (t[0] * d[0] + t[1] * d[1] + t[2] * d[2]) > 0 ? 1 : -1; };
    for (let lv = 0; lv < H.lvs; lv++) { const [a, b, c, d] = H.span(lv); for (let x = a + 0.5; x < b; x += 0.35) for (const z of [c + 0.45, c + 0.7, c + 0.95, (c + d) / 2]) { const q = H.within({ x, z, lv }); if (!q) continue; H.moveToy(0, 0, false); H.moveToy(q.x, q.z, true, lv); run(0.1); if (!H.toy.on) continue; n++; const { bell } = parts(H), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => side(bell, v)); assert.ok(D.filter((v) => v > 0).length < 6, `${k} ${lv} 层 ${x.toFixed(1)},${z.toFixed(1)} 钻进实心的东西里了`); } } H.dispose();
  } assert.ok(n > 300, '只试了 ' + n);
};
module.exports = { hunt, world, parts, ledger, show, route, sweep, mix, apart, KINDS, SOLO };
// 路线图是按时间一点点备的，机器忙的时候备到哪儿说不准。测试里用固定的钟，每回结果都一样；真机上多久拿得出来，在浏览器里量
if (require.main === module) { let t = 0; performance.now = () => (t += 0.01); }
if (require.main === module) (async () => { let bad = 0; const only = process.argv[2]; for (const [n, f] of Object.entries(tests)) { if (only && !n.includes(only)) continue; dice(1); const t = Date.now(); try { await f(); console.log('ok   ' + n + ' ' + ((Date.now() - t) / 1000).toFixed(0) + 's'); } catch (e) { bad++; console.log('FAIL ' + n, '\n', String(e.stack).slice(0, 700)); } } if (bad) process.exit(1); console.log('全部通过'); process.exit(); })();
