// 会走路的身体：一张蒙皮网格 + 一层实例化毛丝，关节矩阵直接放在世界坐标里。
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  LineBasicMaterial, LineSegments, MathUtils, Matrix4, Mesh, MeshDepthMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion,
  RGBADepthPacking, Sphere, SphereGeometry, Vector3,
} from 'three';
import { homeCoat } from '../looks.js';
import { COATS, sectionAt, smooth, surfaceAt } from './species.js';
import { FAT, PEAR, SHORT } from './fat.js';

const TAU = Math.PI * 2;
const { clamp, lerp } = MathUtils;
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const spots = new Map();
import { Follow } from './follow.js';
import { onSkin } from './body.js';
// 窗边来的逆光，只落在毛上（浅色的少一点，免得和垫料糊在一起）：back 从哪边来（世界里的方向），halo 颜色乘强弱。小窝每帧写，别处（头像、小图）不写就没有
export const BACKLIGHT = { back: { value: new Vector3(-0.52, 0.5, -0.69).normalize() }, halo: { value: new Color(0, 0, 0) } };
const STRANDS = 26000;
export const BONES = 17; // 0-4 躯干和头，之后每条腿 3 节：大腿、小腿、脚

export const angleLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

// 踩上、踩下小木块：上的时候先抬够高再往前送，下的时候先挪出边外再放下
const climbOnto = (foot, to, t, top) => { const d = to - foot.from.y; if (Math.abs(d) > 0.04) foot.at.y += d * ((d > 0 ? smooth(0, 0.45, t) : smooth(0.55, 1, t)) - smooth(0, 1, t)); foot.at.y = Math.max(foot.at.y, top(foot.at.x, foot.at.z)); };
export const surface = (sp, z, a) => v(...surfaceAt(sp, z, a));

function buildParts(sp, coat, skin, lite) {
  const pos = [], col = [], bone = [], fur = [], idx = [];
  const color = new Color();
  const push = (p, c, b, f) => {
    pos.push(p.x, p.y, p.z);
    color.setRGB(c[0], c[1], c[2], 'srgb');
    col.push(color.r, color.g, color.b);
    bone.push(...b);
    fur.push(f);
  };
  const grid = (start, rows, cols, flip) => {
    for (let r = 0; r < rows - 1; r++)
      for (let k = 0; k < cols; k++) {
        const a = start + r * cols + k, b = start + r * cols + ((k + 1) % cols);
        if (flip) idx.push(a, a + cols, b, b, a + cols, b + cols);
        else idx.push(a, b, a + cols, b, b + cols, a + cols);
      }
  };
  const S = sp.sections, z0 = S[0][0], z1 = S[S.length - 1][0];
  const rows = lite ? 44 : 66, cols = lite ? 24 : 34;
  const skinPink = [skin.r, skin.g, skin.b];
  for (let r = 0; r < rows; r++) {
    // 两端加密，头部轮廓才圆
    const u = r / (rows - 1), e = u - (0.55 * Math.sin(u * TAU)) / TAU;
    const z = lerp(z0, z1, e);
    let j = 0;
    while (j < 3 && z > sp.joints[j + 1]) j++;
    const f = smooth(0.08, 0.92, (z - sp.joints[j]) / (sp.joints[j + 1] - sp.joints[j]));
    const w = z > sp.joints[4] ? 1 : f;
    for (let k = 0; k < cols; k++) {
      const a = (k / cols) * TAU, p = surface(sp, z, a);
      const [, lo, hi] = sectionAt(S, z);
      const q = { t: (z - z0) / (z1 - z0), h: clamp((p.y - lo) / Math.max(0.02, hi - lo), 0, 1), p, limb: -1 };
      const nose = smooth(sp.nose.z - 0.02, sp.nose.z, z) * 0.7;
      if (!spots.has(sp)) spots.set(sp, (t, a) => surfaceAt(sp, z0 + t * (z1 - z0), a)); q.at = spots.get(sp);
      push(p, coat(q).map((c, i) => lerp(c, skinPink[i], nose)), [j, j + 1, w], (1 - 0.72 * smooth(0.8, 1, q.t)) * (1 - nose));
    }
  }
  grid(0, rows, cols, true);
  // 四肢：骨头局部坐标里 -y 是骨头方向，长度归一
  for (let leg = 0; leg < 4; leg++) {
    const front = leg > 1, L = front ? sp.shoulder : sp.hip, base = 5 + leg * 3;
    // 腿根的颜色就是它长出来那一块身上的颜色，往爪子去才慢慢换成四肢自己的
    const sleeve = (l, p, y, own) => {
      const z = sp.joints[L.joint] + L.z + p.z, [w, lo, hi] = sectionAt(S, z), a = Math.atan2((leg % 2 ? 1 : -1) * L.x + p.x, (sp.spineY + L.y + Math.max(0, y) * L.upper - (lo + hi) / 2) * (w / ((hi - lo) / 2))), at = surface(sp, z, a);
      const c = coat({ t: (z - z0) / (z1 - z0), h: clamp((at.y - lo) / (hi - lo), 0, 1), p: at, limb: -1, at: spots.get(sp) }), q = smooth(0.2, 0.8, l); return c.map((v, i) => lerp(v, own[i], q));
    };
    const seg = (rings, b, limb0, limb1, bare) => {
      const start = pos.length / 3;
      for (const [y, rx, rz, z] of rings)
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU, p = v(Math.sin(a) * rx, y, Math.cos(a) * rz + z);
          const l = lerp(limb0, limb1, clamp(-y, 0, 1));
          push(p, bare ? skinPink : sleeve(l, p, y, coat({ limb: l, front, p, t: 0, h: 0 })), [b, b, 0], bare ? 0 : (front ? 0.62 : lerp(0.95, 0.62, smooth(0.1, 0.45, l))) * (1 - 0.6 * l));
        }
      grid(start, rings.length, 12, true);
    };
    const r = L.r, big = front ? 1 : 1.25;
    seg([[0.42, 0.01, 0.01, 0], [0.34, r * 0.6, r * 0.75, 0], [0, r * 0.95, r * big, 0], [-0.45, r * 0.8, r * 0.95, 0], [-0.9, r * (front ? 0.6 : 0.5), r * (front ? 0.64 : 0.56), 0], [-1.12, 0.008, 0.008, 0]], base, 0, 0.45);
    seg([[0.12, 0.008, 0.008, 0], [0.03, r * (front ? 0.6 : 0.5), r * (front ? 0.63 : 0.55), 0], [-0.4, r * (front ? 0.52 : 0.4), r * (front ? 0.55 : 0.44), 0], [-0.88, 0.032, 0.036, 0], [-1.02, 0.024, 0.026, 0], [-1.05, 0.004, 0.004, 0]], base + 1, 0.45, 1);
    // 脚掌和脚趾
    const F = L.foot, b = base + 2;
    const pad = (cx, cz, rx, ry, rz) => {
      const start = pos.length / 3;
      for (let i = 0; i <= 6; i++)
        for (let k = 0; k < 8; k++) {
          const a = (i / 6) * Math.PI, c = (k / 8) * TAU;
          push(v(cx + Math.sin(a) * Math.cos(c) * rx, Math.max(-0.006, 0.02 + Math.sin(a) * Math.sin(c) * ry), cz - Math.cos(a) * rz), skinPink, [b, b, 0], 0);
        }
      grid(start, 7, 8);
    };
    pad(0, F * 0.32, 0.036, 0.028, F * 0.5);
    const toes = front ? 4 : 5;
    for (let k = 0; k < toes; k++) {
      const s = (k / (toes - 1)) * 2 - 1;
      pad(s * 0.036, F * (0.86 - 0.12 * s * s), 0.0105, 0.013, F * 0.26);
    }
  }
  const g = new BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('bone', new Float32BufferAttribute(bone, 3));
  g.setAttribute('fur', new Float32BufferAttribute(fur, 1));
  g.computeVertexNormals();
  return g;
}

function buildStrands(g, count) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, B = g.attributes.bone, F = g.attributes.fur;
  const ix = g.index.array, area = [];
  const a = v(), b = v(), c = v();
  let sum = 0;
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]); c.fromBufferAttribute(P, ix[i + 2]);
    // 四肢的 y 是归一长度，面积打个折
    const bone = B.getX(ix[i]), k = bone > 4 ? (bone === 5 || bone === 8 ? 0.75 : 0.2) : 1; // 大腿坐下来露一大片，毛要跟身上一样密，不然是一块光的
    sum += F.getX(ix[i]) > 0.02 ? b.sub(a).cross(c.sub(a)).length() * k : 0;
    area.push(sum);
  }
  let s = 77;
  const rnd = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  const out = { iPos: [], iNor: [], iCol: [], iBone: [], iSeed: [] };
  for (let n = 0; n < count; n++) {
    const pick = rnd() * sum;
    let lo = 0, hi = area.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; area[m] < pick ? (lo = m + 1) : (hi = m); }
    let x = rnd(), y = rnd();
    if (x + y > 1) { x = 1 - x; y = 1 - y; }
    const w = [x, y, 1 - x - y], id = [ix[lo * 3], ix[lo * 3 + 1], ix[lo * 3 + 2]];
    const get = (at, k) => id.reduce((t, i, m) => t + at.array[i * at.itemSize + k] * w[m], 0);
    const near = id[w.indexOf(Math.max(...w))];
    for (let k = 0; k < 3; k++) { out.iPos.push(get(P, k)); out.iNor.push(get(N, k)); out.iCol.push(get(C, k)); }
    out.iBone.push(B.getX(near), B.getY(near), B.getX(id[0]) === B.getX(id[1]) && B.getX(id[1]) === B.getX(id[2]) ? get(B, 2) : B.getZ(near));
    out.iSeed.push(rnd(), rnd(), get(F, 0));
  }
  const h = new InstancedBufferGeometry();
  h.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.55, 0, 0.32, 0.55, 0, 0, 1, 0], 3));
  h.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  for (const [k, d] of Object.entries(out)) h.setAttribute(k, new InstancedBufferAttribute(new Float32Array(d), 3));
  h.instanceCount = count;
  return h;
}

const DEFORM = `
 uniform mat4 bones[${BONES}];
 uniform vec4 cheek; // xyz: 右颊囊中心（绑定坐标），w: 鼓起的量
 uniform float breath;
 vec3 puff(vec3 p,float b){
   if(b>4.5)return p;
   vec3 d=(vec3(abs(p.x),p.y,p.z)-cheek.xyz)/vec3(.2,.19,.21);
   float k=cheek.w*exp(-dot(d,d));
   p.x+=sign(p.x)*k*.17; p.y-=k*.03;
   float bz=(p.z+.16)/.34,belly=exp(-bz*bz);
   p.x*=1.+breath*(.008+.026*belly); p.y+=breath*.014*belly*smoothstep(.25,.6,p.y);
   return p;
 }
 vec3 place(vec3 p,vec3 b){vec4 q=vec4(puff(p,b.x),1.);return mix((bones[int(b.x+.5)]*q).xyz,(bones[int(b.y+.5)]*q).xyz,b.z);}
 vec3 turn(vec3 n,vec3 b){return normalize(mix(mat3(bones[int(b.x+.5)])*n,mat3(bones[int(b.y+.5)])*n,b.z));}
`;

function hook(material, uniforms, vertex, extra = '') {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = vertex(s.vertexShader.replace('#include <common>', '#include <common>\n' + DEFORM + extra));
  };
  return material;
}

const earGeometry = (sp, low) => {
  const pos = [], col = [], idx = [], n = 20, rings = 8;
  for (const back of [0, 1])
    for (let r = 0; r <= rings; r++)
      for (let k = 0; k < n; k++) {
        const g = r / rings, a = (k / n) * TAU, x = g * Math.sin(a), y = g * Math.cos(a);
        const cup = 0.4 * g * g + 0.07 * Math.exp(-((g - 0.9) ** 2) / 0.006) - 0.1 * g ** 12 - back * 0.05 * (1 - g ** 4);
        pos.push(x * sp.ear.w * (1 + 0.12 * y), y * sp.ear.h + sp.ear.h * 0.82, cup * sp.ear.w);
        const sh = back ? 1 : 0.7 + 0.3 * g;
        col.push(sh, sh, sh);
      }
  for (const back of [0, 1])
    for (let r = 0; r < rings; r++)
      for (let k = 0; k < n; k++) {
        const o = back * (rings + 1) * n, a = o + r * n + k, b = o + r * n + ((k + 1) % n);
        back ? idx.push(a, a + n, b, b, a + n, b + n) : idx.push(a, b, a + n, b, b + n, a + n);
      }
  const g = new BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.scale(low ? 1.16 : 1, low ? 1.12 : 1, 1);
  return g;
};

// 头上的零件（眼睛、鼻头、耳朵）并成一个网格，一次画完。每个顶点带着自己属于哪一件、多粗糙、上不上光、自己亮多少；
// 各件怎么动写在 parts 里，就是那几个小组自己的矩阵。影子只有耳朵投
const PARTS = `
 uniform mat4 parts[6]; attribute float part;
 vec3 sit(vec3 p){return (parts[int(part+.5)]*vec4(p,1.)).xyz;}
 vec3 lean(vec3 n){mat3 m=mat3(parts[int(part+.5)]);return normalize(m[0]*(n.x/dot(m[0],m[0]))+m[1]*(n.y/dot(m[1],m[1]))+m[2]*(n.z/dot(m[2],m[2])));}
`;
const still = new Matrix4(); still.q = new Quaternion();
function rivet(material, key, parts, vertex, fragment) {
  material.onBeforeCompile = (s) => { s.uniforms.parts = parts; s.vertexShader = vertex(s.vertexShader); if (fragment) s.fragmentShader = fragment(s.fragmentShader); };
  material.customProgramCacheKey = () => key; return material;
}
const HEAD_V = (s) => s.replace('#include <common>', '#include <common>' + PARTS + 'attribute vec2 hard; attribute vec3 glow; varying vec2 vHard; varying vec3 vGlow;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=lean(normal);').replace('#include <begin_vertex>', 'vec3 transformed=sit(position); vHard=hard; vGlow=glow;');
const HEAD_F = (s) => s.replace('#include <common>', '#include <common>\nvarying vec2 vHard; varying vec3 vGlow;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vHard.x;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=vHard.y;');
const HEAD_S = (s) => s.replace('#include <common>', '#include <common>' + PARTS).replace('#include <begin_vertex>', 'vec3 transformed=part>2.5&&part<4.5?sit(position):vec3(0.);');
// list：[几何体, 第几件, 颜色, 粗糙, 上光, 自己亮]。颜色和几何体自带的明暗相乘
function rivets(list) {
  const pos = [], nor = [], col = [], part = [], hard = [], glow = [], idx = [];
  for (const [g, p, c, r, coat = 0, e = null] of list) {
    const o = pos.length / 3, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    for (let i = 0; i < P.count; i++) { const k = C ? C.getX(i) : 1; pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r * k, c.g * k, c.b * k); part.push(p); hard.push(r, coat); glow.push(...(e || [0, 0, 0])); }
    for (const i of g.index.array) idx.push(o + i);
  }
  const g = new BufferGeometry(); g.setIndex(idx); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['part', part, 1], ['hard', hard, 2], ['glow', glow, 3]]) g.setAttribute(k, new Float32BufferAttribute(a, n)); return g;
}
const BALL = [new SphereGeometry(1, 20, 14), new SphereGeometry(1, 16, 10), new SphereGeometry(1, 8, 6)];
const bead = (n, sx, sy, sz, x = 0, y = 0, z = 0) => BALL[n].clone().scale(sx, sy, sz).translate(x, y, z); // scale 会把法线一起改对

const LOW = -0.15; // 肩膀比胳膊伸直时低多少（身子的倍数）
// 姿势：每节脊柱的俯仰/偏航（弧度），hip 是尾根关节离地高度的系数。round 坐圆了多少：身子缩短、往外鼓，底下最沉，大腿鼓出来，见 HAUNCH 和 fat.js；tall 只胖不缩短（踮脚扒着高处的时候，短了就够不着了）
export const POSES = {
  stand: { hip: 1, pitch: [0, 0, -0.03, 0], yaw: [0, 0, 0, 0], head: -0.12, hands: 'ground' },
  crouch: { hip: 0.9, pitch: [0.03, 0, -0.06, -0.03], yaw: [0, 0, 0, 0], head: -0.08, hands: 'ground' },
  sit: { hip: 0.83, pitch: [0.48, 1.02, 0.82, 1.08], yaw: [0, 0, 0, 0], head: -0.52, round: 1.2, hands: 'mouth' }, // 手短，够不到嘴：坐直了把头和胸口蜷下来凑到爪子上
  perch: { hip: 0.81, pitch: [0.3, 0.52, 0.32, 0.14], yaw: [0, 0, 0, 0], head: -0.1, round: 0.6, hands: 'chest' },
  herb: { hip: 0.85, pitch: [0.36, 0.58, 0.42, 0.16], yaw: [0, 0, 0, 0], head: -0.2, round: 0.6, hands: 'chest' }, // 扶着盆沿闻香草
  groom: { hip: 0.83, pitch: [0.48, 1.02, 0.82, 1], yaw: [0, 0, 0, 0], head: -0.62, round: 1.2, hands: 'face' },
  fish: { hip: 0.84, pitch: [0.42, 0.62, 0.4, 0.06], yaw: [0, 0, 0, 0], head: -0.33, round: 0.5, hands: 'chest' }, // 趴在盆沿上捞豌豆：胸口在沿上头，低着头看水里
  fishUp: { hip: 0.86, pitch: [0.5, 0.86, 0.66, 0.12], yaw: [0, 0, 0, 0], head: -0.4, round: 0.5, hands: 'chest' }, // 个子小的：踮得更直才够得过盆沿
  empty: { hip: 0.8, pitch: [0.4, 0.88, 0.52, 0.34], yaw: [0, 0, 0, 0], head: -0.74, round: 0.9, hands: 'face' }, // 把腮帮子里的粮往外推：半坐着，低头对着粮堆
  flank: { hip: 0.82, pitch: [0.12, 0.17, 0.1, -0.08], yaw: [0.1, 0.4, 0.6, 0.6], head: -0.42, headYaw: 0.7, hands: 'ground', shut: 0.35 }, // 前爪撑在地上：手收起来的话前半身就悬空了
  spar: { hip: 0.81, pitch: [0.58, 1.26, 1.18, 0.9], yaw: [0, 0, 0, 0], head: 0.36, round: 1, headYaw: 0.5, hands: 'chest' }, // 面对面站着推：身子立直了，脸往边上一偏，两只的鼻子才错得开
  press: { hip: 0.83, pitch: [0.44, 0.98, 0.84, 0.5], yaw: [0, 0, 0, 0], head: 0.16, round: 0.7, hands: 'chest' }, // 立在对方跟前，两只前爪按下去
  pat: { hip: 0.83, pitch: [0.36, 0.88, 0.78, 0.45], yaw: [0, 0, 0, 0], head: 0.12, round: 0.6, headYaw: 0.95, hands: 'chest' }, // 扶着对方的背拍两下，脸偏到一边
  pin: { hip: 0.86, pitch: [0.42, 0.86, 0.68, 0.3], yaw: [0, 0, 0, 0], head: -0.5, round: 0.5, hands: 'chest' },
  rear: { hip: 0.86, pitch: [0.6, 1.32, 1.3, 0.96], yaw: [0, 0, 0, 0], head: 0.26, round: 1.15, hands: 'chest' },
  box: { hip: 0.84, pitch: [0.5, 1.16, 1.04, 0.62], yaw: [0, 0, 0, 0], head: 0.02, round: 0.8, hands: 'chest' },
  scratch: { hip: 0.84, pitch: [0.12, 0.2, 0.14, -0.04], yaw: [0.08, 0.26, 0.34, 0.34], head: -0.3, headYaw: 0.42, hands: 'ground' },
  belly: { hip: 1, pitch: [0, 0.02, 0.05, 0.16], yaw: [0, 0, 0, 0], head: 0.42, hands: 'ground' },
  bow: { hip: 1.1, pitch: [-0.1, -0.2, -0.16, 0.02], yaw: [0, 0, 0, 0], head: 0.12, hands: 'reach' },
  stretch: { hip: 1.13, pitch: [-0.12, -0.24, -0.16, 0.08], yaw: [0, 0, 0, 0], head: 0.36, hands: 'reach', shut: 0.75 },
  curl: { hip: 0.86, pitch: [0, 0, -0.03, -0.05], yaw: [0, 0, 0, 0], head: -0.2, headYaw: 0.75, hands: 'tuck', shut: 1 },
  flop: { hip: 0.84, pitch: [0, 0, -0.02, -0.02], yaw: [0.12, 0.1, -0.08, -0.12], head: -0.06, hands: 'reach', shut: 0.85 },
  doze: { hip: 0.84, pitch: [0, 0, -0.02, -0.02], yaw: [0.12, 0.1, -0.08, -0.12], head: -0.06, hands: 'reach', shut: 1 }, // 摊着睡着了：样子和 flop 一样，眼睛闭严，算真的睡着
  drink: { hip: 0.94, pitch: [0.05, 0.14, 0.16, 0.12], yaw: [0, 0, 0, 0], head: 0.4, hands: 'ground' },
  bowl: { hip: 1, pitch: [0, -0.01, -0.05, -0.04], yaw: [0, 0, 0, 0], head: -0.45, hands: 'ground' },
  dig: { hip: 1.08, pitch: [-0.04, -0.09, -0.14, -0.06], yaw: [0, 0, 0, 0], head: -0.36, hands: 'dig' },
  sniff: { hip: 1, pitch: [0, 0, 0.02, 0.05], yaw: [0, 0, 0, 0], head: 0.12, hands: 'ground' },
  petted: { hip: 0.84, pitch: [0.01, 0, -0.01, -0.01], yaw: [0, 0, 0, 0], head: -0.1, hands: 'ground', shut: 0.62 },
  bath: { hip: 0.95, pitch: [0, 0, 0, 0], yaw: [0.1, 0.12, 0.12, 0.1], head: 0, hands: 'chest', shut: 0.5 },
  // 日常的几样，见 daily.js。flat 压扁多少，low 侧过来时再往下落多少
  side: { hip: 0.95, pitch: [0, 0, 0, -0.02], yaw: [0.06, 0.08, 0.08, 0.06], head: -0.06, hands: 'ground', low: 0.075, shut: 0.7 },
  splat: { hip: 0.86, pitch: [0, 0, -0.03, -0.03], yaw: [0, 0, 0, 0], head: -0.08, hands: 'splat', flat: 1, shut: 0.8 },
  tucked: { hip: 0.86, pitch: [0, 0, -0.03, -0.09], yaw: [0, 0, 0, 0], head: -0.46, headYaw: 0.95, hands: 'tuck', wrap: 1, shut: 1 }, // 鼻子埋进尾巴。wrap 尾巴绕到鼻子前面来
  drowsy: { hip: 0.95, pitch: [0.02, 0, -0.05, -0.05], yaw: [0, 0, 0, 0], head: -0.22, hands: 'ground', shut: 0.42 },
  creep: { hip: 0.9, pitch: [0.03, 0, -0.05, -0.02], yaw: [0, 0, 0, 0], head: -0.06, hands: 'ground' },
  trot: { hip: 1.02, pitch: [0, 0.01, 0.02, 0.05], yaw: [0, 0, 0, 0], head: -0.02, hands: 'ground' },
  lap: { hip: 0.83, pitch: [0.48, 1.25, 0.95, 0.62], yaw: [0, 0, 0, 0], head: -1.05, round: 1.1, hands: 'chest' },
  nibble: { hip: 0.8, pitch: [0.44, 0.98, 0.62, 0.3], yaw: [0, 0, 0, 0], head: -0.72, round: 1, hands: 'chest' }, // 仓鼠舔爪：脖子短，头低得浅一点才圆
  beg: { hip: 0.82, pitch: [0.44, 0.9, 0.68, 0.3], yaw: [0, 0, 0, 0], head: -0.05, round: 0.8, hands: 'chest' }, // 坐起来一点，好搭一只爪
  tug: { hip: 0.9, pitch: [0.04, 0.02, -0.02, 0.03], yaw: [0, 0, 0, 0], head: 0, hands: 'ground' },
  float: { hip: 0.95, pitch: [0, 0, 0, 0], yaw: [0, 0, 0, 0], head: 0.1, hands: 'ground' },
};
POSES.sidle = { ...POSES.side, shut: 1 }; POSES.splatted = { ...POSES.splat, shut: 1 }; // 同样的样子，真睡着了
export const HAUNCH = { rat: { out: 0.11, up: 0.06, fore: 0.12, ahead: 0.2, wide: 0.18, fat: 0.55 }, hamster: { out: 0.07, up: 0.01, fore: 0.1, ahead: 0.2, wide: 0.16, fat: 0.5 } }; // 坐着时后腿那一团：往外、往上、往前，脚往前、分开，鼓多少。仓鼠的矮一点，留在白肚皮那一截
const FLAT = [0.8, 1, 1, 0.8, 0], REACH = [0.05, 0.3, 0.45, 0.48];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const tmpA = v(), tmpB = v(), tmpC = v();
function basis(m, right, up, fwd, at, sx = 1, sy = 1, sz = 1) {
  const e = m.elements;
  e[0] = right.x * sx; e[1] = right.y * sx; e[2] = right.z * sx; e[3] = 0;
  e[4] = up.x * sy; e[5] = up.y * sy; e[6] = up.z * sy; e[7] = 0;
  e[8] = fwd.x * sz; e[9] = fwd.y * sz; e[10] = fwd.z * sz; e[11] = 0;
  e[12] = at.x; e[13] = at.y; e[14] = at.z; e[15] = 1;
  return m;
}

// 坡道上有一道道横条：落脚点往前或往后让一点，脚掌、小臂都不插进横条里。返回往前挪多少
function offRung(level, p, hx, hz, k, front) {
  const at = (o) => level(p.x + hx * o * k, p.z + hz * o * k), L = []; for (let i = -9; i <= 9; i++) L.push(at(i * 0.05)); const slope = (L[18] - L[0]) / 18; let best = 0, low = 1e9;
  for (const o of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) { const y = (i) => L[9 + o + i] - L[9 + o] - slope * i, c = (front ? Math.max(0, y(-1), y(-2), y(-3), y(-4) - 0.02 * k, y(1), y(2), -y(1)) : Math.max(Math.abs(y(1)), Math.abs(y(2)), Math.abs(y(3)), y(4), y(-1), 0)) / k + Math.abs(o) * 0.004; if (c < low - 1e-6) { low = c; best = o; } }
  return best * 0.05 * k;
}
export class Rig {
  constructor(pet, lite) {
    const sp = pet.body;
    this.pet = pet; this.sp = sp; this.k = pet.scale;
    this.group = new Group();
    const skin = new Color(pet.skin), srgb = skin.clone().convertLinearToSRGB();
    const coat = pet.look ? homeCoat(pet.look) : COATS[pet.coatId];
    const g = buildParts(sp, coat, srgb, lite);
    this.bones = Array.from({ length: BONES }, () => new Matrix4());
    this.bind = sp.joints.map((z) => v(0, sp.spineY, z));
    this.uniforms = {
      bones: { value: this.bones }, breath: { value: 0 },
      cheek: { value: { x: 0.25, y: 0.25, z: sp.joints[4] + 0.12, w: 0 } },
      furLen: { value: sp.fur * (pet.furScale || 1) }, curl: { value: pet.curl ? 1 : 0 }, sheen: { value: pet.satin ? 1 : 0 }, thick: { value: 1 },
    };
    const bodyVert = (s) => s
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=turn(normal,bone);')
      .replace('#include <begin_vertex>', 'vec3 transformed=place(position,bone);');
    const attr = '\nattribute vec3 bone;\n';
    const body = new Mesh(g, hook(new MeshStandardMaterial({ vertexColors: true, roughness: pet.bald ? 0.55 : 0.92, shadowSide: DoubleSide }), this.uniforms, bodyVert, attr));
    body.customDepthMaterial = hook(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), this.uniforms, bodyVert, attr);
    body.castShadow = body.receiveShadow = true;
    this.body = body; body.rig = this; // 影子问它动了没有，见 thrift.js
    const hairMat = hook(
      new MeshStandardMaterial({ vertexColors: false, roughness: pet.satin ? 0.42 : 0.86, side: DoubleSide }), this.uniforms,
      (s) => s
        .replace('#include <beginnormal_vertex>', `
          vec3 hp=place(iPos,iBone),hn=turn(iNor,iBone);
          vec3 back=turn(iBone.x>4.5?vec3(0.,-1.,-.25):vec3(iPos.x*.35,-.42+.3*iPos.y,-1.),iBone);
          vec3 lay=normalize(back-hn*dot(back,hn)+1e-4);
          vec3 across=cross(hn,lay);
          float wave=curl*sin(iPos.z*52.+iPos.x*41.+2.*sin(iPos.y*37.));
          lay=normalize(lay+across*((iSeed.x-.5)*.62+wave*.95));
          vec3 shaft=normalize(lay+hn*(.42+.5*iSeed.y+curl*.35));
          vec3 objectNormal=normalize(hn+lay*.12*(position.y-.4));`)
        .replace('#include <begin_vertex>', `
          float len=furLen*(.55+.75*iSeed.y)*iSeed.z;
          vec3 eye=normalize(cameraPosition-hp);
          vec3 side=normalize(cross(eye,shaft)+1e-5);
          vec3 transformed=hp-hn*.004+shaft*len*position.y-hn*len*.3*position.y*position.y+side*position.x*(.0115+.007*iSeed.x)*thick;
          vHair=iCol*(.74+.36*position.y+(iSeed.x-.5)*.3+curl*wave*.14);`),
      '\nattribute vec3 iPos,iNor,iCol,iBone,iSeed;uniform float furLen,curl,thick;varying vec3 vHair;\n',
    );
    const pre = hairMat.onBeforeCompile;
    hairMat.onBeforeCompile = (s) => {
      pre(s); Object.assign(s.uniforms, BACKLIGHT);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHair;uniform float sheen;uniform vec3 back,halo;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb*=vHair;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        // 逆光时毛尖透亮
        .replace('#include <opaque_fragment>', 'float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);outgoingLight+=vHair*rim*(.2+.25*sheen)*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*1.6;\n#ifndef GRADE_PET\n{ vec3 e=normalize(vViewPosition),b=(viewMatrix*vec4(back,0.)).xyz; float k=1.-abs(dot(normal,e)); outgoingLight+=halo*(1.-.65*dot(vHair,vec3(.33)))*mix(vHair,vec3(1.),.3)*k*k*k*k*smoothstep(-.05,.8,dot(normal,b))*smoothstep(-.1,.5,-dot(e,b)); }\n#endif\n#include <opaque_fragment>');
    };
    if (!pet.bald) {
      this.hair = new Mesh(buildStrands(g, Math.round((lite ? 9000 : STRANDS) * (sp.kind === 'rat' ? 1 : 0.95))), hairMat);
      this.hair.receiveShadow = true;
    }
    // 骨头都在世界坐标里：在不在画面里，看身子中点这个球
    this.ball = new Sphere(v(), ((sp.sections[sp.sections.length - 1][0] - sp.sections[0][0]) * 0.75 + 0.35) * this.k); this.strands = this.hair?.geometry.instanceCount || 0;
    for (const m of [body, this.hair]) if (m) { m.boundingSphere = this.ball; this.group.add(m); }

    this.headGroup = new Group();
    this.headGroup.matrixAutoUpdate = false;
    this.group.add(this.headGroup);
    const head = new Group();
    head.position.set(0, -sp.spineY, -sp.joints[4]);
    this.headGroup.add(head);
    const eyeC = new Color(pet.eye || 0x0d0808), rimC = new Color(pet.eyeRim || 0x2a1a16), white = new Color(1, 1, 1), list = [];
    this.eyes = []; this.ears = []; this.whiskers = [];
    const wp = [], wc = [], wn = []; // 胡须两边并成一份，也是各跟各的矩阵
    const outer = new Color(pet.ear), inner = new Color(pet.earIn || '#d99185'), warm = [inner.r * 0.1, inner.g * 0.1, inner.b * 0.1];
    const earGeo = earGeometry(sp, pet.dumbo), half = earGeo.index.count / 2, side = (a) => { const g = earGeo.clone(); g.setIndex([...earGeo.index.array.slice(a * half, (a + 1) * half)]); return g; }, lobes = [side(0), side(1)];
    const eyeR = sp.eye.r * (pet.eyes || 1);
    for (const s of [-1, 1]) {
      const p = surface(sp, sp.eye.z, s * sp.eye.a), n = v(p.x * 1.25, (p.y - 0.36) * 1.1, 0.075).normalize();
      const eye = new Group();
      eye.position.copy(p).addScaledVector(n, -eyeR * 0.28);
      eye.quaternion.setFromUnitVectors(v(0, 0, 1), n);
      const me = s < 0 ? 0 : 1; list.push([bead(1, eyeR * 1.14, eyeR * 1.05, eyeR * 0.86), 1 + me, rimC, 0.7], [bead(0, eyeR, eyeR, eyeR, 0, 0, eyeR * 0.1), 1 + me, eyeC, 0.08, 1], [bead(2, eyeR * 0.17, eyeR * 0.17, eyeR * 0.17, -0.25 * eyeR * 1.2, eyeR * 0.5, eyeR * 0.93), 1 + me, white, 1, 0, [0.9, 0.9, 0.9]]);
      head.add(eye);
      this.eyes.push(eye);
      const ear = new Group(), ea = pet.dumbo ? sp.ear.a + 0.42 : sp.ear.a;
      const at = surface(sp, sp.ear.z, s * ea);
      ear.position.set(at.x * 0.9, at.y - 0.03, at.z);
      ear.rotation.set(-0.2, s * (pet.dumbo ? 0.5 : 0.62), -s * (pet.dumbo ? 1.12 : 0.5), 'YXZ');
      ear.scale.setScalar(pet.earScale || 1); list.push([lobes[0], 3 + me, inner, 0.66, 0, warm], [lobes[1], 3 + me, outer, 0.85]);
      ear.userData.z = ear.rotation.z; ear.userData.x = ear.rotation.x; ear.userData.y = ear.rotation.y;
      head.add(ear); this.ears.push(ear);
      const dark = pet.coatId === 'albino' ? 0.8 : 0.93;
      for (let i = 0; i < 12; i++) {
        const row = Math.floor(i / 4), c = i % 4, len = (sp.kind === 'rat' ? 0.34 : 0.24) * (0.6 + 0.4 * ((i * 7) % 5) / 4);
        for (let q = 0; q < 6; q++) for (const e of [q / 6, (q + 1) / 6]) {
          wn.push(me); wp.push(s * e * len, (row - 1) * 0.02 + e * len * (0.25 - row * 0.28) - 0.1 * e * e * len, -c * 0.022 - e * len * (0.12 + c * 0.13));
          wc.push(dark, dark * 0.97, dark * 0.92, 0.75 * (1 - e * 0.85));
        }
      }
      const wh = new Group();
      const wpz = sp.nose.z - 0.1;
      wh.position.copy(surface(sp, wpz, s * 1.75)); wh.position.x *= 0.9;
      head.add(wh); this.whiskers.push(wh);
    }
    const wg = new BufferGeometry(); wg.setAttribute('position', new Float32BufferAttribute(wp, 3)); wg.setAttribute('color', new Float32BufferAttribute(wc, 4)); wg.setAttribute('part', new Float32BufferAttribute(wn, 1));
    const hairs = new LineSegments(wg, rivet(new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 'whisk', { value: [...this.whiskers.map((o) => o.matrix), still, still, still, still] }, (s) => s.replace('#include <common>', '#include <common>' + PARTS).replace('#include <begin_vertex>', 'vec3 transformed=sit(position);')));
    const nose = new Group(); list.push([bead(1, sp.nose.r * 1.15, sp.nose.r * 0.82, sp.nose.r * 0.8), 5, new Color(pet.nose || 0xe39a90), 0.45]);
    nose.position.set(0, sp.nose.y, sp.nose.z - 0.008);
    head.add(nose);
    const parts = { value: [still, ...this.eyes, ...this.ears, nose].map((o) => o.matrix || o) }, bits = new Mesh(rivets(list), rivet(new MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.04 }), 'head', parts, HEAD_V, HEAD_F));
    bits.material.userData.pet = 1; bits.customDepthMaterial = rivet(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), 'headDepth', parts, HEAD_S); bits.castShadow = bits.limb = true; for (const l of [earGeo, ...lobes, ...list.map((q) => q[0])]) l.dispose();
    for (const m of [bits, hairs]) { m.boundingSphere = new Sphere(v(0, sp.spineY, sp.joints[4]), 0.95); m.raycast = () => {}; head.add(m); }
    this.nose = nose;
    // 尾巴
    this.tailN = sp.kind === 'rat' ? 16 : 3;
    const tn = this.tailN, tp = new Float32Array(tn * 8 * 3), ti = [];
    for (let r = 0; r < tn - 1; r++) for (let k = 0; k < 8; k++) { const a = r * 8 + k, b = r * 8 + ((k + 1) % 8); ti.push(a, a + 8, b, b, a + 8, b + 8); }
    const tg = new BufferGeometry();
    tg.setIndex(ti); tg.setAttribute('position', new Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new Float32BufferAttribute(tp.slice(), 3));
    this.tail = new Mesh(tg, new MeshStandardMaterial({ color: pet.tail || pet.skin, roughness: 0.7 }));
    this.tail.castShadow = this.tail.receiveShadow = this.tail.limb = true; this.tail.boundingSphere = new Sphere(v(), ((sp.tail.length * (pet.tailScale || 1)) * 0.7 + 0.1) * this.k);
    this.group.add(this.tail);
    this.tailPts = Array.from({ length: tn }, () => v());
    this.tailReady = false;
    // 运行状态
    this.joint = sp.joints.map(() => v());
    this.fwd = sp.joints.map(() => v()); this.right = sp.joints.map(() => v()); this.up = sp.joints.map(() => v());
    this.pose = { ...POSES.stand, pitch: [...POSES.stand.pitch], yaw: [...POSES.stand.yaw] }; this.goal = POSES.stand; this.handW = { ground: 1 };
    this.feet = Array.from({ length: 4 }, () => ({ at: v(), from: v(), to: v(), last: v(), vel: v(), hold: v(), w: 0, t: 1, t0: 0, yaw: 0, ready: false }));
    this.lookYaw = 0; this.lookPitch = 0; this.blink = 0; this.nextBlink = 2; this.time = Math.random() * 50;
    this.girth = [1, 1, 1, 1, 1]; this.roll = 0; this.bob = 0; this.mirror = Math.random() < 0.5 ? 1 : -1; this.cheekGoal = 0; this.shut = 0; this.run = 0; this.gait = 0;
    this.rate = 0; this.swing = 0.42; this.pace = 0; this.turn = 0; this.lean = 0; this.tilt = 0; this.shift = 0; this.load = 0; this.reach = 0; this.breathe = Math.random() * 6;
    this.earTurn = 0; this.perk = 0; this.fold = 0; this.sniff = 0.4; this.headYaw = 0; this.yaw = 0; this.soft = new Follow(this);
  }
  segment(i) { return (this.sp.joints[i + 1] - this.sp.joints[i]) * this.k * (1 - SHORT * (this.squash || 0)); }
  get length() { return (this.sp.joints[4] - this.sp.joints[0]) * this.k; }
  get mouthY() { return this.sp.nose.y - 0.045; }

  setPose(name, speed = 6) { this.goalName = name; this.goal = POSES[name]; this.poseSpeed = speed; }

  // ground: 5 个关节脚下的地面点（世界坐标），由轨迹给出；root 用第 0 个
  // lean 往手那边靠、sink 往下趴一点、deep 喘得深一点、paw2 前爪往前伸一伸、flick 抖耳朵、shake 从头到尾抖毛（都是叠加在姿势上的）
  // action 里可以给：mouth 嘴要碰到的点、paw [左,右] 前爪要搭的点（dir、up 掌心怎么贴）、hind [左,右] 后脚踩定的地方、steep 头最多能仰多高、earTo 耳朵朝向的声音、sniff 0..1、fold 耳朵后抿、kick 蹬腿、air 腾空、belt 脚下在动的面
  update(dt, ground, action = {}) {
    const { sp, k, pose, goal } = this, e = 1 - Math.exp(-dt * (this.poseSpeed || 6));
    this.time += dt; this.boxed = false; pose.round = lerp(pose.round || 0, goal.round || 0, e); pose.tall = lerp(pose.tall || 0, goal.tall || 0, e); this.plump = action.plump || 0; this.squash = Math.max(this.plump, pose.round * (1 - pose.tall)); for (let i = 0; i < 4; i++) this.girth[i] = 1 + Math.max(FAT[i] * this.plump, PEAR[i] * pose.round);
    const T = this.time * (this.pet.tempo || 1), soft = this.soft; soft.update(dt, ground, action); // 慢半拍跟上来的那些
    pose.hip = lerp(pose.hip, goal.hip, e); pose.head = lerp(pose.head, goal.head, e);
    pose.flat = lerp(pose.flat || 0, goal.flat || 0, e); pose.low = lerp(pose.low || 0, goal.low || 0, e); pose.wrap = lerp(pose.wrap || 0, goal.wrap || 0, e);
    pose.headYaw = lerp(pose.headYaw || 0, (goal.headYaw || 0) * this.mirror, e);
    for (let i = 0; i < 4; i++) { pose.pitch[i] = lerp(pose.pitch[i], goal.pitch[i], e); pose.yaw[i] = lerp(pose.yaw[i], goal.yaw[i] * this.mirror, e); }
    for (const h of new Set([...Object.keys(this.handW), goal.hands])) this.handW[h] = lerp(this.handW[h] || 0, h === goal.hands ? 1 : 0, e);
    const calm = goal.shut === 1 ? 1 : 0;
    this.breathe += dt * TAU * (calm ? 0.42 : 1 + 0.9 * clamp(this.run, 0, 1)); // 肚子一起一伏，跑完喘得快
    this.uniforms.breath.value = Math.sin(this.breathe) * (calm ? 1.5 : 0.8) * (1 + 0.55 * (action.deep || 0)) + soft.breath;
    // 嘴往目标上凑：整条脖子和胸一起抬或低，不是只点头
    if (action.mouth) {
      this.headPoint(0, this.mouthY, sp.nose.z - 0.01, tmpA);
      let q = clamp((action.mouth.y + (action.over || 0) - tmpA.y) / k, -0.22, 0.22); const h = action.grounded && this.feet[2].ready ? (this.joint[3].y + this.up[3].y * sp.shoulder.y * k - ground[3].y) / k - sp.shoulder.upper - sp.shoulder.lower + 0.035 : -1; // grounded：胸口只抬到前爪还踩得着地，剩下的仰头去够，不让两只爪子吊着
      if (h > -0.02) { this.crane = clamp((this.crane || 0) + q * dt * 7, -0.1, 0.5); if (q > 0) q = 0; } if (h > 0) q = Math.min(q, -h * 3); if (h > -1 && h < LOW) { this.crane = clamp((this.crane || 0) + Math.min(0, q) * dt * 7, -0.45, 0.5); q = Math.max(q, (LOW - h) * 2); } // 往低处够也一样：胸口不压到自己的爪子上，低头去够
      this.reach = clamp(this.reach + q * dt * 9, -0.8, 1.25);
    } else this.reach *= Math.exp(-dt * 6);
    if (!action.grounded && this.crane) this.crane *= Math.exp(-dt * 6);
    { // 两只前爪要凑到嘴边、脸上：还差一点够不着，就把头和胸口再蜷下来一点，不伸长胳膊
      const w = Math.max(this.handW.mouth || 0, this.handW.face || 0, action.paw?.[0]?.cheek ? this.feet[2].w : 0), q = w > 0.6 ? Math.max(this.feet[2].short || 0, this.feet[3].short || 0) / k : 0;
      const h = this.hunch || 0, up = pose.round > 0.7; // 坐圆了以后手和嘴本来就近，差一点就把头抬一抬；没坐圆的才往下蜷
      this.hunch = q <= 0.004 ? h + clamp(-h, -0.35 * dt, 0.35 * dt) : up ? Math.max(h - q * 16 * dt, -0.25 * w) : Math.min(h + q * 16 * dt, 0.45 * w);
    }
    const R0 = this.reach, over = Math.min(1, Math.abs(Math.sin(this.roll / 2)) * 1.6), side = Math.abs(Math.sin(this.roll));

    // 脊柱
    const J = this.joint, moving = clamp(this.run, 0, 1), beat = Math.sin(this.gait * TAU);
    J[0].copy(ground[0]);
    J[0].y += sp.spineY * k * lerp(pose.hip, 1, over) + Math.abs(beat) * 0.018 * k * moving + this.bob - (action.sink || 0) * 0.03 * k + side * 0.035 * k + over * 0.03 * k - soft.squat.x * 0.042 * k - (pose.flat * 0.075 + pose.low * side + 0.06 * Math.sqrt(Math.max(0, -Math.cos(this.roll)))) * k; // 仰面躺着：背要挨着地
    let yaw = 0;
    for (let i = 0; i < 4; i++) {
      tmpA.subVectors(ground[i + 1], ground[i]);
      const flat = Math.hypot(tmpA.x, tmpA.z);
      const gy = flat > 1e-4 ? Math.atan2(tmpA.x, tmpA.z) : yaw, gp = Math.atan2(tmpA.y, Math.max(flat, 1e-4));
      if (!i) { // 重心：抬哪边的脚就先往另一边移，起步前往后坐一点
        const s = beat * 0.022 * k * moving;
        J[0].x += Math.cos(gy) * s + Math.sin(gy) * (this.shift + soft.lean) * k; J[0].z += -Math.sin(gy) * s + Math.cos(gy) * (this.shift + soft.lean) * k;
      }
      let acc = 0;
      for (let q = 0; q <= i; q++) acc += pose.yaw[q];
      yaw = gy + acc - pose.yaw[0] * 2.2 + Math.sin(this.gait * TAU + i * 0.9) * 0.05 * moving + this.lookYaw * [0, 0, 0.08, 0.2][i];
      const pitch = clamp(gp + pose.pitch[i] + R0 * REACH[i], -1.35, 1.45);
      const cp = Math.cos(pitch);
      this.fwd[i].set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
      this.right[i].set(Math.cos(yaw), 0, -Math.sin(yaw));
      J[i + 1].copy(J[i]).addScaledVector(this.fwd[i], this.segment(i));
    }
    this.yaw = yaw;
    // 关节朝向取相邻两节平均
    const hp = clamp(pose.head + this.lookPitch - this.hunch + (this.crane || 0) + R0 * 0.22 + Math.atan2(ground[4].y - ground[3].y, 0.3 * k) * 0.6, -1.2, action.steep || 0.95), hy = yaw + pose.headYaw + this.lookYaw;
    this.headYaw = hy;
    this.fwd[4].set(Math.sin(hy) * Math.cos(hp), Math.sin(hp), Math.cos(hy) * Math.cos(hp));
    this.right[4].set(Math.cos(hy), 0, -Math.sin(hy));
    const F = this.fwd.map((f) => f.clone()), R = this.right.map((r) => r.clone());
    const lean = action.lean || 0, shake = action.shake || 0;
    this.lean = lerp(this.lean, clamp(this.turn * 0.028, -0.12, 0.12) * moving, Math.min(1, dt * 8));
    for (let i = 0; i < 5; i++) {
      const f = this.fwd[i], r = this.right[i];
      if (i > 0 && i < 4) { f.copy(F[i - 1]).add(F[i]).normalize(); r.copy(R[i - 1]).add(R[i]).normalize(); }
      this.up[i].crossVectors(f, r).normalize();
      r.crossVectors(this.up[i], f).normalize();
      const rl = this.roll * (i === 4 ? 1 - 0.22 * side : 1) + (beat * 0.045 * moving + this.lean) * (i < 4 ? 1 : 0.2) + (i === 4 ? this.tilt : 0)
        + lean * (i === 4 ? 0.26 : i > 1 ? 0.09 : 0.03) + shake * Math.sin(T * 38 - (4 - i) * 0.75) * (i === 4 ? 0.3 : 0.2) + (action.bank || 0);
      if (rl) { const c = Math.cos(rl), s = Math.sin(rl); tmpB.copy(r); r.multiplyScalar(c).addScaledVector(this.up[i], s); this.up[i].multiplyScalar(c).addScaledVector(tmpB, -s); }
      // 关节矩阵 = 世界框架 * 绑定原点的逆平移
      const b = this.bind[i], q = soft.jelly(i) - 0.2 * pose.flat * FLAT[i], fat = this.girth[i], ky = k * fat * (1 + q); // 肚子坠一下、弹一下：上下拉长多少，左右就收多少
      tmpC.copy(J[i]).addScaledVector(this.up[i], -b.y * ky).addScaledVector(f, -b.z * k);
      basis(this.bones[i], r, this.up[i], f, tmpC, k * fat * (1 - 0.6 * q), ky, k);
    }
    basis(this.headGroup.matrix, this.right[4], this.up[4], this.fwd[4], J[4], k, k, k);
    this.headGroup.matrixWorldNeedsUpdate = true;
    this.legs(dt, ground, action, T);
    this.face(dt, T, action);
    this.moveTail(dt, ground, action, T); action.gape = 0; action.itch = null; // 这两样要一直给才算数
  }

  headPoint(x, y, z, out = v()) { // 绑定坐标里的头部点 → 世界
    return out.set(x, y, z).applyMatrix4(this.bones[4]);
  }
  mouthPoint(out = v()) { return this.headPoint(0, this.mouthY, this.sp.nose.z - 0.01, out); }

  legs(dt, ground, action, T) {
    const { sp, k, handW, pose } = this, H = HAUNCH[sp.kind], over = Math.min(1, Math.abs(Math.sin(this.roll / 2)) * 3), air = action.air || 0;
    const level = action.surface || action.foothold, swing = this.swing, stepping = this.rate > 0.02, stance = stepping ? (1 - swing) / this.rate : 0;
    for (let leg = 0; leg < 4; leg++) {
      const front = leg > 1, s = leg % 2 ? 1 : -1, L = front ? sp.shoulder : sp.hip, ji = L.joint;
      const foot = this.feet[leg], yaw = this.yawAt(ji), sat = front ? 0 : pose.round * (1 - pose.tall); // sat：坐着的时候大腿往外鼓、往前收，后脚从肚子底下露出来
      const f = this.fwd[ji], r = this.right[ji], u = this.up[ji];
      const up = front ? Math.max((handW.mouth || 0) * (1 - foot.w), (handW.face || 0) * (1 - foot.w), action.paw?.[leg - 2]?.cheek ? foot.w : 0) : 0; // 两只前爪往嘴边合的时候，肩膀也跟着往前、往中间收一点
      const hip = tmpA.copy(this.joint[ji]).addScaledVector(r, s * (L.x - 0.03 * up + H.out * sat) * k).addScaledVector(u, (L.y - (this.pet.hamster ? 0 : 0.025) * up + H.up * sat) * k).addScaledVector(f, (L.z + H.fore * sat + (this.pet.hamster ? 0.055 : 0.1) * up) * k).clone();
      // 站位
      const hx = Math.sin(yaw), hz = Math.cos(yaw), ahead = front ? 0.05 : 0.07 + H.ahead * sat, wide = 1.12 + H.wide * sat;
      const home = v(this.joint[ji].x + hz * s * L.x * wide * k + hx * ahead * k, 0, this.joint[ji].z - hx * s * L.x * wide * k + hz * ahead * k);
      home.y = ground[ji].y + (action.floor || 0);
      if (front) { const low = clamp((sp.kind === 'rat' ? 0.17 : 0.13) - (hip.y - home.y) / k, 0, 0.12) * k; home.x += hz * s * low + hx * low * 0.6; home.z += -hx * s * low + hz * low * 0.6; } // 胸口压低了，前爪往外让开一点，不压在肚子里
      const set = !front && action.hind?.[leg]; if (set) home.copy(set); // 后脚踩定了地方，身子怎么晃都不挪
      foot.aloft = air > 0.5 || (foot.aloft && air > 0.01); if (!foot.ready || foot.aloft) { foot.at.copy(home); foot.ready = true; foot.yaw = yaw; foot.t = 1; foot.swinging = false; foot.last.copy(home); foot.vel.set(0, 0, 0); foot.drop = foot.aloft; }
      // 这只脚的站位自己在往哪走（转身、横移也一样），脚就提前落到那边
      if (dt > 1e-5) { tmpB.subVectors(home, foot.last).divideScalar(dt); foot.last.copy(home); if (tmpB.length() < 12 * k) foot.vel.lerp(tmpB, Math.min(1, dt * 14)); }
      if (action.belt && !foot.swinging && foot.t >= 1) action.belt(foot.at, dt);
      const vel = tmpB.copy(foot.vel); if (action.belt) vel.set(hx * this.pace, 0, hz * this.pace);
      const ph = (((this.gait + ORDER[leg]) % 1) + 1) % 1, stray = foot.at.distanceTo(home);
      if (stray > 0.9 * k) foot.at.copy(home);
      const laid = action.place?.(leg, foot, home, dt); // 上下跑轮：每只脚自己挑地方踩，见 mount.js
      if (laid) { /* 已经放好了 */ } else if (stepping && !set) {
        foot.t = 1;
        if (ph < swing) {
          if (!foot.swinging) { foot.swinging = true; foot.from.copy(foot.at); foot.t0 = ph; }
          const t = clamp((ph - foot.t0) / Math.max(0.05, swing - foot.t0), 0, 1), lead = stance * 0.5 + (action.belt ? 0 : ((1 - t) * (swing - foot.t0)) / this.rate);
          const far = vel.length() * lead; if (far > 0.34 * k) vel.multiplyScalar((0.34 * k) / far);
          foot.to.copy(home).addScaledVector(vel, lead); foot.to.y = home.y; if (action.surface && !action.foothold) { foot.nudge = lerp(foot.nudge || 0, offRung(level, foot.to, hx, hz, k, front), Math.min(1, dt * 30)); foot.to.x += hx * foot.nudge; foot.to.z += hz * foot.nudge; } else foot.nudge = 0;
          if (level) foot.to.y = level(foot.to.x, foot.to.z);
          foot.at.lerpVectors(foot.from, foot.to, smooth(0, 1, t));
          const over = action.foothold ? Math.max(0, ...[0.25, 0.5, 0.75].map((q) => level(lerp(foot.from.x, foot.to.x, q), lerp(foot.from.z, foot.to.z, q)))) - Math.max(foot.from.y, foot.to.y) : 0; // 中间隔着一道沿，抬高了迈过去
          foot.at.y += Math.sin(t * Math.PI) ** (over > 0.02 ? 0.5 : 1) * (0.075 * k + Math.max(0, over)); if (action.perch) climbOnto(foot, foot.to.y, t, action.perch);
        } else if (foot.swinging) { foot.swinging = false; foot.at.y = level ? level(foot.at.x, foot.at.z) : home.y; }
      } else {
        if (foot.swinging) { foot.swinging = false; foot.t = 0; foot.from.copy(foot.at); }
        if (level) home.y = level(home.x, home.z);
        if (foot.t < 1) {
          foot.t = Math.min(1, foot.t + dt * 6);
          foot.at.lerpVectors(foot.from, home, smooth(0, 1, foot.t));
          foot.at.y += Math.sin(foot.t * Math.PI) * 0.05 * k; if (action.perch) climbOnto(foot, home.y, foot.t, action.perch);
        } else if (stray > 0.1 * k && !this.feet.some((o) => o.t < 1)) { foot.t = 0; foot.from.copy(foot.at); }
        else if (stray <= 0.1 * k) foot.at.y = lerp(foot.at.y, home.y, Math.min(1, dt * 12));
      }
      if (foot.drop && !foot.aloft && !laid) { const g = level ? level(foot.at.x, foot.at.z) : home.y; foot.at.y = lerp(foot.at.y, g, Math.min(1, dt * 24)); foot.from.y = Math.min(foot.from.y, foot.at.y); if (foot.at.y - g < 0.004 * k) foot.drop = false; } // 刚蹦完：脚先伸下去踩着地，不停在半空等下一步
      foot.yaw = foot.swinging || foot.t < 1 || !stepping || laid === 1 ? angleLerp(foot.yaw, yaw, Math.min(1, dt * 14)) : foot.yaw;
      const target = foot.at.clone();
      if (front) { foot.side = lerp(foot.side || 0, laid === 1 ? clamp(0.24 - (hip.y - foot.at.y) / k, 0, 0.17) * k : 0, Math.min(1, dt * 26)); target.x += hz * s * foot.side; target.z -= hx * s * foot.side; } // 翻沿的时候爪子抬到了胸口底下，从旁边绕过去，不从肚子里穿
      const footF = v(Math.sin(foot.yaw), 0, Math.cos(foot.yaw)), footU = v(0, 1, 0);
      const slope = action.perch ? null : action.surface || (laid === 2 && action.foothold?.round ? action.foothold : null); if (slope && !foot.swinging && air < 0.01) { const q = 0.09 * k, y = (o) => slope(foot.at.x + footF.x * o, foot.at.z + footF.z * o), e = clamp((y(q) - y(-q)) / (2 * q), -1, 1); foot.pitch = lerp(foot.pitch || 0, e, Math.min(1, dt * 14)); } else foot.pitch = lerp(foot.pitch || 0, 0, Math.min(1, dt * 14)); // 楼梯、跑轮里：脚掌顺着坡踩平
      if (Math.abs(foot.pitch) > 0.01) { footU.set(-footF.x * foot.pitch, 1, -footF.z * foot.pitch).normalize(); footF.y = foot.pitch; footF.normalize(); }
      action.sole?.(leg, footF, footU); // 翻围栏：蹬在竖着的板上、踩在横档上，脚掌照那一面贴，见 over.js
      const nz = sp.nose.z;
      if (front) {
        const hf = this.fwd[4], hu = this.up[4], hr = this.right[4];
        // 掌心贴上去：p 是贴着的那一点（世界坐标），pf 指头朝哪边，pu 手背朝哪边
        const lay = (w, p, pf, pu) => { pu.normalize(); pf.addScaledVector(pu, -pf.dot(pu)).normalize(); target.lerp(tmpC.copy(p).addScaledVector(pf, -L.foot * 0.55 * k), w); footF.lerp(pf, w).normalize(); footU.lerp(pu, w).normalize(); };
        const hold = handW.mouth || 0, wash = handW.face || 0, tall = (hip.y - foot.at.y) / k - L.upper - L.lower, chest = Math.max(handW.chest || 0, (action.place ? 0 : handW.ground || 0) * smooth(0, 0.07, tall) * (1 - air)); // 胸口抬高了，前爪够不着地：收在胸前，不直挺挺地吊着
        if (hold > 0.002) { // 从两边捧住嘴边那一粒，啃小了手就跟着收拢
          const g = this.grip(), chew = Math.sin(T * 17) * 0.005;
          const p = this.headPoint(g.x + s * g.r, g.y + chew, g.z, v()); lay(hold, p, p.clone().sub(hip).normalize().addScaledVector(hu, 0.45), hr.clone().multiplyScalar(s).addScaledVector(hu, -0.35));
        }
        if (wash > 0.002) { // 洗脸：掌心贴着脸，从嘴边捋到腮后，再从前面绕回来
          const c = T * 9 + (s > 0 ? 0.35 : 0), p = this.cheekAt(s, 0.5 + 0.5 * Math.cos(c), 0.03 * Math.max(0, -Math.sin(c)));
          lay(wash, p, p.clone().sub(hip).normalize().addScaledVector(hu, 0.5), p.up);
        }
        if (chest > 0.002) { // 站着的时候垂在胸口，手背朝外
          const z = sp.joints[3] + 0.13 - 0.11 * clamp(this.fwd[3].y, 0, 1) + 0.08 * (action.paw2 || 0), a = Math.PI - s * 0.5, p = onSkin(this, z, a, 0.075, v()), n = v().copy(onSkin(this, z, a, 0.25, tmpC)).sub(p).normalize(); p.y = Math.max(p.y, ground[3].y + 0.02 * k);
          lay(chest, p, v(0, -1, 0).addScaledVector(this.fwd[3], -0.2).addScaledVector(n, 0.3).addScaledVector(this.right[3], -s * 0.2), n.setY(n.y + 0.55));
        }
        for (const [name, dy, dz] of [['tuck', -0.24, 0.05], ['reach', -0.26, 0.24]]) {
          const w = handW[name] || 0;
          if (w > 0.002) {
            tmpC.copy(this.joint[3]).addScaledVector(this.right[3], s * (name === 'reach' ? 0.17 : 0.085) * k).addScaledVector(this.up[3], dy * k).addScaledVector(this.fwd[3], (dz + 0.13 * (action.paw2 || 0)) * k);
            tmpC.y = name === 'reach' && action.grounded ? ground[3].y + 0.012 : Math.max(tmpC.y, ground[3].y + 0.012);
            target.lerp(tmpC, w);
            footF.lerp(this.fwd[3], w).normalize();
          }
        }
        const sw = handW.splat || 0; if (sw > 0.002) { target.lerp(tmpC.copy(home).addScaledVector(tmpB.set(hx, 0, hz), 0.17 * k).addScaledVector(r, s * 0.09 * k).setY(home.y), sw); footF.lerp(tmpB.set(hx + r.x * s * 0.4, 0, hz + r.z * s * 0.4), sw).normalize(); }
        const dw = handW.dig || 0;
        if (dw > 0.002) {
          const p = T * 19 + (s > 0 ? Math.PI : 0);
          tmpC.copy(home).addScaledVector(tmpB.set(hx, 0, hz), (0.13 + 0.12 * Math.cos(p)) * k);
          tmpC.y = home.y + Math.max(0, Math.sin(p)) * 0.09 * k;
          target.lerp(tmpC, dw);
        }
        // 前爪搭到碗沿、同伴身上
        const i = leg - 2, P = action.paw?.[i];
        foot.w = lerp(foot.w, P ? 1 : 0, 1 - Math.exp(-dt * 11));
        if (P) foot.hold.copy(P); foot.over = lerp(foot.over || 0, P?.over ? 1 : 0, 1 - Math.exp(-dt * 9)); // over：胳膊搁在横木上，肘往外张，不往横木里垂
        if (foot.w > 0.01) { target.lerp(foot.hold, foot.w); footF.lerp(P?.dir || this.fwd[3], foot.w * (P?.dir ? 1 : 0.7)).normalize(); if (P?.up) footU.lerp(P.up, foot.w); footU.addScaledVector(footF, -footU.dot(footF)).normalize(); }
      } else {
        const tk = Math.max(handW.tuck || 0, handW.reach || 0) * (this.goal === POSES.bow || this.goal === POSES.stretch ? 0 : 1);
        if (tk) target.lerp(tmpC.copy(home).addScaledVector(tmpB.set(hx, 0, hz), 0.1 * k), tk * 0.6);
        const sw = handW.splat || 0; if (sw > 0.002) { target.lerp(tmpC.copy(home).addScaledVector(tmpB.set(hx, 0, hz), -0.37 * k).addScaledVector(r, s * 0.05 * k).setY(home.y + 0.02 * k), sw); footF.lerp(tmpB.set(r.x * s * 0.35 - hx, 0, r.z * s * 0.35 - hz), sw).normalize(); } // 摊饼：两只后脚伸在屁股后面
        const it = action.itch; if (it && it.leg === leg && it.w > 0.01) { // 抬起来往肋上挠
          const c = it.t * 55; target.lerp(tmpC.copy(hip).addScaledVector(f, (0.25 + 0.045 * Math.cos(c)) * k).addScaledVector(u, (0.03 + 0.06 * Math.sin(c) + (this.pet.hamster ? 0.06 : 0)) * k).addScaledVector(r, s * (this.pet.hamster ? 0.25 : 0.17) * k), it.w); // 仓鼠肚子圆，脚要多伸出来一点
          footF.lerp(tmpB.copy(f).multiplyScalar(0.4).add(u), 0.8 * it.w).normalize(); footU.lerp(tmpB.copy(r).multiplyScalar(s), 0.8 * it.w).addScaledVector(footF, -footU.dot(footF)).normalize();
        }
      }
      if (air > 0.01) { // 跳起来时前爪往前够，后腿往后蹬
        tmpC.copy(hip).addScaledVector(u, -(L.upper + L.lower) * 0.66 * k).addScaledVector(f, (front ? 0.13 : -0.12) * k); if (action.hang) action.hang.leg(tmpC, tmpB, hip, leg, (L.upper + L.lower) * k, front);
        target.lerp(tmpC, air); if (action.hang) { footF.lerp(tmpB, air).normalize(); footU.set(0, 1, 0).addScaledVector(footF, -footF.y).normalize(); }
      }
      target.y += 0.012 * k;
      if (over * (front ? 1 - foot.w : 1) > 0.01) { // 肚皮朝天：四只脚在空中划拉
        const kick = (action.kick || 0) * (0.55 + 0.45 * Math.sin(T * 1.9 + leg)), p = T * 13 + leg * 2.2;
        tmpC.copy(hip).addScaledVector(u, -(L.upper + L.lower) * (0.7 + 0.16 * kick * Math.sin(p)) * k).addScaledVector(f, ((front ? 0.03 : 0.05) + 0.09 * kick * Math.cos(p)) * k);
        target.lerp(tmpC, over * (front ? 1 - foot.w : 1)); footU.lerp(u, over).normalize(); footF.lerp(tmpB.copy(f).addScaledVector(u, -0.3), over).normalize();
      }
      // 两节 IK：脚踝在脚掌后上方
      const ankle = target.clone().addScaledVector(footU, 0.035 * k).addScaledVector(footF, -0.012 * k);
      const d = ankle.clone().sub(hip);
      const dist = d.length(); foot.short = 0; // 差多少够不着（量姿势用）
      const max = (L.upper + L.lower) * k * 0.985;
      if (dist > max) { foot.short = dist - max; ankle.copy(hip).addScaledVector(d, max / dist); target.copy(ankle).addScaledVector(footU, -0.035 * k).addScaledVector(footF, 0.012 * k); }
      foot.ankle = ankle; this.limb(leg, hip, ankle);
      const fr = v().crossVectors(footU, footF).normalize(), fu = v().crossVectors(footF, fr);
      basis(this.bones[7 + leg * 3], fr, fu, footF, target, k, k, k);
      foot.world = target;
    }
  }
  // 大腿、小腿两节：从腿根到脚踝，肘往后下方弯，膝往前弯
  limb(leg, hip, ankle) {
    const { sp, k } = this, front = leg > 1, s = leg % 2 ? 1 : -1, L = front ? sp.shoulder : sp.hip, f = this.fwd[L.joint], r = this.right[L.joint], u = this.up[L.joint], a = L.upper * k, b = L.lower * k;
    const d = ankle.clone().sub(hip), dist = d.length() || 1; d.divideScalar(dist);
    const along = Math.min(a, (dist * dist + a * a - b * b) / (2 * dist)), h = Math.sqrt(Math.max(0, a * a - along * along));
    const bend = front ? tmpB.copy(f).multiplyScalar(-1).addScaledVector(u, 0.9 * (smooth(0.25, 0.8, -d.dot(f)) - smooth(0.25, 0.8, d.dot(f)))).addScaledVector(r, s * 0.3) : tmpB.copy(f).addScaledVector(u, -0.9 * smooth(0.25, 0.8, -d.dot(f))).addScaledVector(r, s * 0.5);
    if (front && this.feet[leg].over > 0.01) bend.normalize().lerp(tmpC.copy(r).multiplyScalar(s), 0.8 * this.feet[leg].over);
    bend.addScaledVector(d, -bend.dot(d)).normalize();
    const knee = hip.clone().addScaledVector(d, along).addScaledVector(bend, h);
    const thick = front ? 1 : 1 + HAUNCH[sp.kind].fat * this.pose.round, bone = (m, from, to, g = 1) => {
      const y = from.clone().sub(to), len = y.length(); y.divideScalar(len || 1);
      const x = tmpC.crossVectors(y, f);
      if (x.lengthSq() < 0.02) x.crossVectors(y, u);
      x.normalize();
      basis(m, x, y, v().crossVectors(x, y), from, k * g, len, k * g);
    };
    bone(this.bones[5 + leg * 3], hip, knee, thick);
    bone(this.bones[6 + leg * 3], knee, ankle);
  }
  // 两只前爪捧着吃的时候，那一粒（半高 h，绑定坐标的长度）搁在哪儿：抵着嘴边，在下巴前头一点点。大鼠脸长，往下巴底下收一些
  bite(h) { const n = this.sp.nose, ham = this.pet.hamster; return { y: n.y - (ham ? 0.066 : 0.085) - h * 0.7, z: n.z - (ham ? 0.01 : 0.062) + h * 0.3 }; }
  // 脸上从腮后（q = 0）到嘴边（q = 1）贴着毛的一点，up 是朝外的方向。腮帮子鼓着就跟着让出来
  cheekAt(s, q, lift = 0) {
    const nz = this.sp.nose.z, z = nz - 0.22 + 0.17 * q, a = s * (1.75 + 0.5 * q), p = onSkin(this, z, a, 0.012 + lift, v()), n = onSkin(this, z, a, 0.2, v()).sub(p).normalize(), c = this.uniforms.cheek.value;
    if (c.w > 0.01) p.addScaledVector(this.right[4], s * c.w * 0.17 * this.k * Math.exp(-(((z - c.z) / 0.21) ** 2)));
    p.up = n; return p;
  }
  // 捧着的那一粒在哪儿、多宽（绑定坐标，头的那一节）；手里没东西就虚虚地合着
  grip() {
    const m = this.food; if (!m) return { x: 0, ...this.bite(0.03), r: 0.045 };
    const g = m.geometry; g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, S = m.scale, e = tmpB.set(1, 0, 0).applyQuaternion(still.q.copy(m.quaternion).invert());
    return { x: m.position.x, y: m.position.y, z: m.position.z, r: Math.hypot(e.x * (b.max.x - b.min.x) * S.x, e.y * (b.max.y - b.min.y) * S.y, e.z * (b.max.z - b.min.z) * S.z) / 2 };
  }
  yawAt(i) { const f = this.fwd[Math.min(i, 3)]; const h = Math.hypot(f.x, f.z); return h > 0.12 ? Math.atan2(f.x, f.z) : Math.atan2(-this.right[i].z, this.right[i].x); }

  face(dt, T, action) {
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.nextBlink = 1.5 + Math.random() * 5; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.shut = lerp(this.shut, action.shut ?? this.goal.shut ?? 0, 1 - Math.exp(-dt * 4));
    const open = 1 - Math.max(this.shut, Math.sin(this.blink * Math.PI));
    const pop = action.boggle ? 0.1 * Math.abs(Math.sin(T * 26)) : 0;
    for (const e of this.eyes) { e.scale.set(1 + pop, Math.max(0.1, open) + pop, Math.max(0.72, 0.6 + 0.4 * open) + pop); }
    // 耳朵：跟着声音转，被摸和睡着时往后抿，翻身时贴住
    let turn = 0, perk = 0;
    if (action.earTo && this.shut < 0.8) { const j = this.joint[4]; turn = clamp(wrap(Math.atan2(action.earTo.x - j.x, action.earTo.z - j.z) - this.headYaw), -1.3, 1.3); perk = 1; }
    const q = Math.min(1, dt * 9), fold = Math.max(action.fold || 0, action.meek || 0, Math.min(1, Math.abs(Math.sin(this.roll / 2)) * 1.4));
    this.earTurn = lerp(this.earTurn, turn, q); this.perk = lerp(this.perk, perk, q); this.fold = lerp(this.fold, fold, q);
    const run = clamp(this.run, 0, 1);
    this.ears.forEach((ear, i) => {
      const s = i ? 1 : -1;
      const flick = Math.max(0, Math.sin(T * 1.7 + i * 2.1)) ** 24 * Math.sin(T * 30) * 0.2 + (action.flick || 0) * Math.sin(T * 34 + i * 1.3) * 0.32 + (action.shake || 0) * Math.sin(T * 38 + i * 2) * 0.35;
      ear.rotation.x = ear.userData.x - 0.36 * this.shut - 0.85 * this.fold - 0.12 * run + 0.12 * this.perk + flick + this.soft.ear;
      ear.rotation.y = ear.userData.y + this.earTurn * (this.earTurn * s > 0 ? 0.5 : 0.28) - s * 0.25 * this.perk;
      ear.rotation.z = ear.userData.z - s * (0.16 * this.shut + 0.3 * this.fold + 0.05 * Math.sin(T * 1.3 + i)) + this.soft.tilt.x;
    });
    const sniff = this.sniff = lerp(this.sniff, this.shut > 0.6 ? 0.12 : action.sniff ?? 0.35 + 0.35 * Math.sin(T * 0.9), Math.min(1, dt * 6));
    const w = Math.sin(T * 40) * sniff;
    this.nose.position.y = this.sp.nose.y + w * 0.004;
    this.whiskers.forEach((h, i) => { const s = i ? 1 : -1; h.rotation.y = s * (w * 0.15 - 0.3 * sniff); h.rotation.z = s * (w * 0.05 - 0.12 * this.shut); });
    const c = this.uniforms.cheek.value;
    c.w = lerp(c.w, this.cheekGoal, 1 - Math.exp(-dt * 3));
  }

  moveTail(dt, ground, action, T) {
    const { sp, k, pose, tailPts: P } = this, n = this.tailN, L = (sp.tail.length * k * (this.pet.tailScale || 1)) / (n - 1);
    const root = v(0, sp.tail.y, sp.sections[0][0] + 0.05).applyMatrix4(this.bones[0]);
    const back = this.fwd[0].clone().negate();
    if (!this.tailReady) { P.forEach((p, i) => p.copy(root).addScaledVector(back, i * L)); this.tailReady = true; }
    // 身子突然挪了地方，整条跟过去
    if (P[0].distanceTo(root) > 0.8 * k) { tmpA.subVectors(root, P[0]); for (const p of P) p.add(tmpA); }
    P[0].copy(root);
    P[1].copy(root).addScaledVector(back.setY(back.y - 0.35).normalize(), L);
    const floor = action.tailFloor || ((x, z, y) => ground[0].y);
    const poise = action.poise || 0, py = this.yawAt(0); // poise：站起来往外探的时候，尾巴平着伸在后头，梢儿翘着左右找平衡
    const curl = this.handW.tuck || 0, swing = this.turn * 0.1 + Math.sin(this.gait * TAU) * 0.12 * clamp(this.run, 0, 1) + this.soft.wag * 0.55 * Math.sin(this.soft.wagAt), tip = this.soft.tip;
    for (let i = 1; i < n; i++) {
      const p = P[i], q = P[i - 1], r = sp.tail.r * k * (1 - 0.8 * (i / (n - 1)));
      if (i > 1) {
        p.y -= dt * 2.2 * k;
        if (action.hang) { // 被托着：从尾根垂下去，梢儿翘一点，慢慢地摆
          const t = i / (n - 1), d = smooth(0, 0.4, t), c = smooth(0.62, 1, t), a = py + 0.7 * Math.sin(T * 1.5 - t * 2.6) * t, w = 1 - 0.86 * d + 0.75 * c; tmpB.set(-Math.sin(a) * w, -0.25 - 0.95 * d + 0.95 * c, -Math.cos(a) * w).normalize().multiplyScalar(L).add(q);
          p.y += dt * 2.2 * k * action.hang.w; p.lerp(tmpB, Math.min(1, dt * (11 - 5 * t) * action.hang.w));
        } else if (poise > 0.01) {
          const t = i / (n - 1), a = py + (0.55 * Math.sin(T * 1.7 - t * 2.4) - this.lookYaw * 0.6) * t; tmpB.set(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(L).add(q); tmpB.y = q.y + L * 0.55 * smooth(0.35, 1, t);
          p.lerp(tmpB, Math.min(1, dt * 7 * poise)); p.y += dt * 2.2 * k * poise * smooth(0.3, 0.7, t);
        } else if (action.trail) { // 往后退着放下来：尾巴顺着往后捋，不堆在屁股底下
          tmpB.set(-Math.sin(py), 0, -Math.cos(py)).multiplyScalar(L).add(q); tmpB.y = p.y; p.lerp(tmpB, Math.min(1, dt * 16 * action.trail));
        } else if (curl > 0.3) { // 睡觉时尾巴绕着身体
          tmpA.subVectors(q, P[i - 2]).setY(0).normalize();
          const near = pose.wrap || 0; let turn = -this.mirror * 0.16;
          if (near > 0.2) { // 朝鼻尖拐过去，到了脸跟前就顺着脸搭着
            this.headPoint(0, sp.nose.y, sp.nose.z + 0.07, tmpC); const x = tmpC.x - q.x, z = tmpC.z - q.z; if (Math.hypot(x, z) > 0.12 * k) turn = lerp(turn, clamp(Math.atan2(Math.sin(Math.atan2(x, z) - Math.atan2(tmpA.x, tmpA.z)), Math.cos(Math.atan2(x, z) - Math.atan2(tmpA.x, tmpA.z))), -0.42, 0.42), near);
          }
          const c = Math.cos(turn), s = Math.sin(turn);
          tmpB.set(tmpA.x * c + tmpA.z * s, 0, -tmpA.x * s + tmpA.z * c).multiplyScalar(L).add(q); tmpB.y = p.y;
          p.lerp(tmpB, Math.min(1, dt * (3 + 7 * near) * curl)); if (near > 0.2) { this.headPoint(0, sp.nose.y + 0.03, sp.nose.z - 0.16, tmpC); const x = p.x - tmpC.x, z = p.z - tmpC.z, l = Math.hypot(x, z) || 1, g = 0.2 * k; if (l < g) { p.x += (x / l) * (g - l); p.z += (z / l) * (g - l); } } // 贴着脸绕，不从脸里穿过去
        } else {
          // 往左拐尾巴就往右甩，走起来跟着胯摆
          p.addScaledVector(this.right[0], swing * dt * k * i * 0.22); if (tip && i > n * 0.55) { const q = i - n * 0.55; p.addScaledVector(this.right[0], tip * dt * k * q * 0.24); p.y += Math.abs(tip) * dt * k * q * 0.16; }
          if (this.run > 0.35) p.y += dt * 1.5 * k * Math.min(1, this.run) * (1 - i / n);
        }
        tmpA.subVectors(p, q);
        // 限制弯折，免得打结
        tmpB.subVectors(q, P[i - 2]).normalize();
        const len = tmpA.length() || 1; tmpA.divideScalar(len);
        const dot = tmpA.dot(tmpB);
        const least = action.hang ? 0.91 : 0.8; if (dot < least) tmpA.addScaledVector(tmpB, least - dot).normalize();
        // 尾根有劲，斜着往后拖下去；直直垂到地上的话，尾巴梢就不知道该往哪边倒了
        const steep = action.hang ? 1 : i < 9 ? 0.6 : 0.92; if (tmpA.y < -steep) { let x = tmpA.x, z = tmpA.z, l = Math.hypot(x, z); if (l < 0.25) { x = x * 0.5 + this.right[0].z * 0.3; z = z * 0.5 - this.right[0].x * 0.3; l = Math.hypot(x, z) || 1; } const f = Math.sqrt(1 - steep * steep) / l; tmpA.set(x * f, -steep, z * f); }
        p.copy(q).addScaledVector(tmpA, L);
      }
      const fy = floor(p.x, p.z, p.y) + r + 0.004;
      if (p.y < fy) p.y = fy;
      action.tailPush?.(p, r, q); tmpA.subVectors(p, q); const l = tmpA.length(); if (l > L * 1.25) p.copy(q).addScaledVector(tmpA, (L * 1.25) / l);
    }
    const pos = this.tail.geometry.attributes.position, nor = this.tail.geometry.attributes.normal, A = pos.array, N = nor.array;
    for (let i = 0; i < n; i++) {
      tmpA.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      tmpB.crossVectors(tmpA, Math.abs(tmpA.y) > 0.95 ? this.right[0] : tmpC.set(0, 1, 0)).normalize();
      tmpC.crossVectors(tmpB, tmpA);
      const r = i === n - 1 ? 0.002 : sp.tail.r * k * (1 - 0.8 * (i / (n - 1)));
      for (let c = 0; c < 8; c++) {
        const a = (c / 8) * TAU, x = Math.cos(a), y = Math.sin(a), o = (i * 8 + c) * 3;
        const nx = tmpB.x * x + tmpC.x * y, ny = tmpB.y * x + tmpC.y * y, nz = tmpB.z * x + tmpC.z * y;
        N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; A[o] = P[i].x + nx * r; A[o + 1] = P[i].y + ny * r; A[o + 2] = P[i].z + nz * r;
      }
    }
    pos.needsUpdate = nor.needsUpdate = true; this.tail.boundingSphere.center.copy(P[n >> 1]); this.ball.center.copy(this.joint[2]);
  }
  // 在画面里有多大（一个身位占多少像素）：离得远时毛少画些、画粗些，看着一样密。毛的先后本来就是打乱的，取前面一截正好匀
  detail(px, fur = 1) {
    if (!this.hair) return; const n = Math.min(this.strands, Math.round(STRANDS * fur * clamp((px / 170) ** 1.25, 0.14, 1))); this.hair.geometry.instanceCount = n; this.uniforms.thick.value = Math.sqrt(this.strands / n);
  }
  // 整个身子平移一点（被挤开时当场就让开，不等下一帧）；脚掌留在原地
  slide(x, z) { this.boxed = false;
    for (const i of [0, 1, 2, 3, 4, 5, 8, 11, 14]) { const e = this.bones[i].elements; e[12] += x; e[14] += z; }
    for (const j of this.joint) { j.x += x; j.z += z; }
    this.feet.forEach((o, i) => { if (o.ankle) { const L = i > 1 ? this.sp.shoulder : this.sp.hip; const e = this.bones[5 + i * 3].elements; tmpA.set(e[12], e[13], e[14]);
      const far = tmpB.subVectors(tmpA, o.ankle), d = far.length(), m = (L.upper + L.lower) * this.k * 0.99; if (d > m) { far.multiplyScalar(1 - m / d); o.ankle.add(far); const p = this.bones[7 + i * 3].elements; p[12] += far.x; p[13] += far.y; p[14] += far.z; }
      this.limb(i, tmpA, o.ankle); } }); // 腿根跟着身子走了，肘和膝重新弯一下，不脱节
    const h = this.headGroup.matrix.elements; h[12] += x; h[14] += z; this.headGroup.matrixWorldNeedsUpdate = true;
  }
  dispose() {
    const done = new Set();
    this.group.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) if (!done.has(m)) { done.add(m); m.dispose(); } });
  }
}
const ORDER = [0, 0.5, 0.56, 0.06];
