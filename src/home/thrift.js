// 省着画：看不出差别的活不重复做。只管窝里，特写不经过这里。
//  1 影子：不动的家具烤一张底，每帧拷过来，再把会动的画上去；什么都没动就不画
//  2 先后：用同一份着色器的挨着画，桌面和背后的屋子最后画，被楼挡住的那片就不用算
//  3 灯：没亮的、照不到的那盏，着色器里跳过去
import { BackSide, DoubleSide, FrontSide, MeshDepthMaterial, NearestFilter, PCFSoftShadowMap, RGBADepthPacking, ShaderChunk, WebGLRenderTarget } from 'three';

const { abs, max } = Math;
// 用到的字样在新版 three 里要是变了，就当没这回事，画面照旧
{ const at = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', T = ShaderChunk.lights_fragment_begin, i = T.indexOf('getPointLightInfo( pointLight'), j = T.indexOf(at, i); if (i > 0 && j > 0) ShaderChunk.lights_fragment_begin = T.slice(0, j) + 'if ( directLight.visible ) ' + T.slice(j); }

// every 影子最密隔几帧画一次，map 影子图多大（0 照原来的），fur 毛的密度乘几：都归画质那边（pace.js）改。bake 关掉就是老办法。lead：一帧里画几个窝的时候，底图归谁；别家的影子就不烤，隔几帧画一回。hold：先别动影子
export const SHADE = { every: 1, map: 0, fur: 1, bake: true, lead: null, hold: false, drawn: 0, baked: 0, skipped: 0 };
const CALM = 45, FEW = 8, NEAR = 1e-3, TINY = 3e-3; // 静下来多少回才算不会动；少于几件不值得烤；挪多少算动了（影子图一格大约 .007）
const suns = new Map(), recs = new WeakMap();
let sheet = null, owner = null; // 底图只有一张，谁在台上归谁

const casters = (o, L) => { if (!o.visible) return L; if (o.castShadow && o.isMesh) L.push(o); for (const c of o.children) casters(c, L); return L; };
// 跟上回画影子时比，动了没有。动了就记下新的样子
function moved(o) {
  const e = o.matrixWorld.elements, g = o.geometry, p = g.attributes.position?.version || 0, n = o.isInstancedMesh ? o.instanceMatrix.version : 0, k = o.isInstancedMesh ? o.count : 0, a = o.material.alphaTest || 0; let r = recs.get(o), go = false;
  if (!r) { recs.set(o, (r = { m: new Float64Array(16), g: 0, p: 0, n: 0, k: 0, a: 0, calm: 0 })); go = true; }
  if (r.g !== g.id || r.p !== p || r.n !== n || r.k !== k || abs(r.a - a) > 0.01) go = true;
  else for (let i = 0; i < 16; i++) if (abs(e[i] - r.m[i]) > NEAR) { go = true; break; }
  if (go) { r.m.set(e); r.g = g.id; r.p = p; r.n = n; r.k = k; r.a = a; r.calm = 0; } else r.calm++; return go;
}
// 会动的东西：mesh.moves = true 的不进底图，动了照样重画（小车这样的用它）；鼠鼠的脑袋和尾巴是 limb，跟着身子一起问，不单独算
// 一只鼠：每根骨头、尾巴每一节
function stirred(rig) {
  const B = rig.bones, T = rig.tailPts, n = B.length * 12 + T.length * 3, m = (rig.cast ||= new Float32Array(n).fill(1e6)); let go = false, q = 0;
  for (const b of B) { const e = b.elements; for (let i = 0; i < 16; i++) if (i % 4 < 3 && abs(e[i] - m[q++]) > TINY) { go = true; break; } if (go) break; }
  if (!go) for (const t of T) { if (abs(t.x - m[q]) + abs(t.y - m[q + 1]) + abs(t.z - m[q + 2]) > TINY * 2) { go = true; break; } q += 3; }
  if (go) { q = 0; for (const b of B) { const e = b.elements; for (let i = 0; i < 16; i++) if (i % 4 < 3) m[q++] = e[i]; } for (const t of T) { m[q++] = t.x; m[q++] = t.y; m[q++] = t.z; } } return go;
}
const pose = (sun) => { const c = sun.shadow.camera, p = sun.matrixWorld.elements, t = sun.target.matrixWorld.elements; return [c.left, c.right, c.top, c.bottom, c.near, c.far, p[12], p[13], p[14], t[12], t[13], t[14], sun.shadow.mapSize.x].join(); };

export function thrift(renderer) {
  const map = renderer.shadowMap; if (!map.render || map.thrifty) return; map.thrifty = true; const was = map.render, P = renderer.properties, frame = (t) => P.get(t).__webglFramebuffer;
  renderer.setOpaqueSort(inOrder);
  const copy = (from, to, back) => { const gl = renderer.getContext(), w = sheet.width, h = sheet.height; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame(from)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame(to)); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, frame(back)); };
  // 照 three 原来的走一遍，只是 off 里的不画，清空那一下换成 clear
  const pass = (args, off, clear) => {
    const own = renderer.clear; for (const o of off) o.castShadow = false; if (clear) renderer.clear = clear; map.needsUpdate = true;
    try { was.apply(map, args); } finally { renderer.clear = own; for (const o of off) o.castShadow = true; }
  };
  map.render = function (lights, scene, camera) {
    if (SHADE.hold) return;
    if (!map.enabled || !lights.length || (!map.autoUpdate && !map.needsUpdate)) return was.call(map, lights, scene, camera);
    const sun = lights[0]; if (!SHADE.bake || lights.length > 1 || !sun.isDirectionalLight || map.type !== PCFSoftShadowMap || !scene.isScene) return was.call(map, lights, scene, camera);
    let S = suns.get(sun); if (!S) suns.set(sun, (S = { baked: new Set(), who: 0, turn: 0, wait: 0, key: '', at: 0 })); if (SHADE.map && sun.shadow.mapSize.x !== SHADE.map) { sun.shadow.mapSize.setScalar(SHADE.map); sun.shadow.map?.dispose(); sun.shadow.map = null; } const now = performance.now(), force = map.needsUpdate || !sun.shadow.map; S.at = now;
    for (const [q, o] of suns) if (now - o.at > 3000) { q.shadow.map?.dispose(); q.shadow.map = null; suns.delete(q); if (owner === q) owner = null; } // 下了台的家，影子图不留着，回来头一帧再画
    const guest = SHADE.lead && SHADE.lead !== sun; if (!force && ++S.turn < (guest ? max(3, SHADE.every) : SHADE.every)) return; S.turn = 0; if (guest) { S.baked.clear(); S.key = ''; return pass([lights, scene, camera], []); }
    const L = casters(scene, []), key = pose(sun), args = [lights, scene, camera]; let go = force || key !== S.key, stale = go || owner !== sun || !sheet || frame(sheet) === undefined, held = 0, ripe = 0, who = L.length; S.wait++;
    for (const o of L) {
      who = (who * 31 + o.id) | 0; if (o.limb) continue; if (o.rig) { if (stirred(o.rig)) go = true; continue; }
      const m = moved(o); if (m) go = true; if (o.moves) continue; if (S.baked.has(o)) { held++; if (m) stale = true; } else if (recs.get(o).calm > CALM) ripe++;
    }
    if (held !== S.baked.size) go = stale = true; if (who !== S.who) go = true; S.who = who; if (!go) { SHADE.skipped++; return; } S.key = key; SHADE.drawn++;
    if (ripe && S.wait > CALM) stale = true;
    if (stale) {
      S.wait = 0; S.baked = new Set(L.filter((o) => !o.rig && !o.limb && !o.moves && recs.get(o).calm > CALM)); if (S.baked.size < FEW || !sun.shadow.map) { S.baked.clear(); return pass(args, []); }
      const { width: w, height: h } = sun.shadow.map; if (!sheet || sheet.width !== w || sheet.height !== h) { sheet?.dispose(); sheet = new WebGLRenderTarget(w, h, { minFilter: NearestFilter, magFilter: NearestFilter }); }
      const to = renderer.getRenderTarget(); if (frame(sheet) === undefined) { renderer.initRenderTarget(sheet); renderer.setRenderTarget(to); } owner = sun; SHADE.baked++;
      pass(args, L.filter((o) => !S.baked.has(o))); pass(args, S.baked, () => copy(sun.shadow.map, sheet, sun.shadow.map)); return;
    }
    if (!S.baked.size) return pass(args, []); pass(args, S.baked, () => copy(sheet, sun.shadow.map, sun.shadow.map));
  };
}

// —— 先后 ——  rank 记在材质上：最后画的那几样排后面，其余按着色器分堆
const inOrder = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material.rank || 0) - (b.material.rank || 0) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
export function sorted(home) {
  const r = home.renderer, n = r.info.programs?.length; if (!n || !r.properties) return; const late = new Set([home.room.table.material]), T = home.time;
  if (home.ranked && home.ranked[0] === n && T - home.ranked[1] < 4) return; home.ranked = [n, T];
  home.scene.traverse((o) => { for (const m of [].concat(o.material || [])) m.rank = (m.transparent ? 0 : late.has(m) ? 1e6 : m.isShaderMaterial ? 2e6 : 0) + (r.properties.get(m).currentProgram?.id ?? 0); });
}

// —— 先编好 ——  renderer.compile 只编画面用的，影子用的那几份要到头一回画才编，一份几十毫秒，全挤在一帧里。这里照着投影子的东西一起发出去编
const FLIP = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide }, plain = new Map(); let dot = null;
// only：只编这几样，一大批可以分几回发
export function forge(renderer, scene, camera, target = null, only = null) {
  const nil = () => {}, some = only && { traverse: (f) => only.forEach(f), traverseVisible: nil }; renderer.compile(some || scene, camera, some ? scene : target); const map = renderer.shadowMap; if (!map?.enabled) return;
  const list = [], seen = new Set();
  (some || scene).traverse((o) => {
    if (!o.isMesh || !o.castShadow) return; for (const m of [].concat(o.material)) {
      const side = m.shadowSide ?? FLIP[m.side], own = o.customDepthMaterial, cut = m.alphaTest > 0, key = [side, m.map ? 1 : 0, cut ? m.uuid : 0, own ? own.customProgramCacheKey() + own.defines : 0].join();
      let d = plain.get(key); if (!d) { plain.set(key, (d = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side }))); if (own) { d.onBeforeCompile = own.onBeforeCompile; d.customProgramCacheKey = own.customProgramCacheKey; if (own.defines) d.defines = { ...own.defines }; } } // 用替身去编：好几个家共用的那份不能动，不然这边的影子得等那边编完
      d.map = m.map; d.alphaMap = m.alphaMap; d.alphaTest = m.alphaTest;
      const id = d.uuid + (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0) + Object.keys(o.geometry.attributes); if (seen.has(id)) continue; seen.add(id); list.push(Object.create(o, { material: { value: d } }));
    }
  });
  if (!list.length) return; const was = renderer.getRenderTarget(), T = target || scene, fog = T.fog; T.fog = null; dot ||= new WebGLRenderTarget(1, 1);
  try { renderer.setRenderTarget(dot); renderer.compile({ traverse: (f) => list.forEach(f), traverseVisible: nil }, camera, T); } catch (e) { console.error(e); } finally { T.fog = fog; renderer.setRenderTarget(was); for (const d of plain.values()) d.map = d.alphaMap = null; }
}
