// 小窝的光影和调色。没有后处理：全写进材质里，画面还是直接画到屏幕上，所以抗锯齿、截图、缩略图、显卡重置都照旧
//  1 调色和高光：接在 three 的 CustomToneMapping 上（先走原来的 ACES，再调色）
//  2 角落、楼板底下变暗：按每层的墙和楼板算，写在 aomap 那一段
//  3 脚底、家具底下的接触影子，灯四周的暖光：各一次绘制的小片片
// 强弱只改下面 LOOK 这一个字：'off' | 'light' | 'medium' | 'strong'。off 什么都不接，跟没有这个文件一模一样，一点不费
const LOOK = 'off';
// 特写和缩略图没有开 tone mapping，下面加的东西对它们全都不生效
import {
  ACESFilmicToneMapping, AddEquation, CustomBlending, CustomToneMapping, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, PlaneGeometry, ShaderChunk, ShaderLib, ShaderMaterial, Vector3,
} from 'three';
import { BACK, EAVE, PITCH, SLAB, X } from './levels.js';
import { forge } from './thrift.js';
import { brew } from './util.js';

const { min, max, abs, hypot, atan2, exp, PI } = Math, mix = (a, b, t) => a + (b - a) * t;

// 三档强弱。wood 木头去黄，table 桌子压暗变冷，far 背景退后，curve 反差，split 暗部偏冷亮部偏暖，key 主光和环境光的差距，
// ao 角落，touch 接触影子，glow 灯的暖光，rim 鼠身上的逆光边，lift 黑毛提亮，cap 白毛压一压
export const LOOKS = {
  off: { wood: 0, table: 0, far: 0, curve: 0, split: 0, key: 0, ao: 0, touch: 0, glow: 0, rim: 0, lift: 0, cap: 0 },
  light: { wood: 0.3, table: 0.4, far: 0.35, curve: 0.18, split: 0.35, key: 0.45, ao: 0.5, touch: 0.42, glow: 0.4, rim: 0.35, lift: 0.35, cap: 0.4 },
  medium: { wood: 0.55, table: 0.72, far: 0.6, curve: 0.34, split: 0.65, key: 0.85, ao: 0.85, touch: 0.62, glow: 0.7, rim: 0.65, lift: 0.7, cap: 0.7 },
  strong: { wood: 0.82, table: 1, far: 0.9, curve: 0.55, split: 1, key: 1.3, ao: 1.2, touch: 0.8, glow: 1.1, rim: 1, lift: 1, cap: 1 },
};
// look 用哪一套；tier 2 全开，1 手机和慢机器（不画脚印大小的影子和灯串的光），0 全关
const ON = LOOK !== 'off';
export const GRADE = { tone: ON ? CustomToneMapping : ACESFilmicToneMapping, look: LOOK, tier: 2 };

// —— 着色器 ——  gU 是所有材质共用的一块数，改一处到处都变。UniformsUtils 复制的时候 Float32Array 只传引用，正好
const N = 15, U = new Float32Array(N * 4), set = (i, a, b, c, d) => { U[i * 4] = a; U[i * 4 + 1] = b; U[i * 4 + 2] = c; U[i * 4 + 3] = d; };
const PARS = /* glsl */ `
uniform vec4 gU[${N}]; // 0 wood table far curve · 1 split ao rim lift · 2 cap 夜 后墙z 侧墙坡度 · 3..5 每层 x0 x1 前沿 楼面 · 6..8 顶 顶的前沿 顶的左边 顶在不在 · 9..12 桌上压着的方块 · 13 逆光颜色 顶层是第几层 · 14 逆光方向
vec3 CustomToneMapping(vec3 color){
  vec3 c=ACESFilmicToneMapping(color);
  float l=dot(c,vec3(.2126,.7152,.0722)),k=gU[2].y;
  float y=clamp((min(c.r,c.g)-c.b)/max(c.r,.001),0.,1.); // 有多黄
  #if defined(GRADE_PET)
    float t=max(l-.5,0.); c*=1.-gU[2].x*.3*t/(.5+t);                       // 白毛留层次
    c*=1.+gU[1].w*(.7+.5*k)*exp(-l*22.);                                 // 黑毛按比例提亮：还是黑的，毛和毛分得开
  #elif defined(GRADE_TABLE)
    c=mix(c,vec3(l)*vec3(1.14,.975,.79),gU[0].y*.36); c*=mix(vec3(1.),vec3(.72,.645,.585),gU[0].y*(1.-.8*k));
  #elif defined(GRADE_FAR)
    c=mix(c,vec3(l)*vec3(1.03,1.,.95),gU[0].z*.34*(1.-.6*k)); c*=1.-gU[0].z*(.2-.08*k);
  #else
    c=mix(c,vec3(l)*vec3(1.07,.985,.93),gU[0].x*.8*smoothstep(.12,.75,y)*(1.-.35*k)); c*=1.-gU[0].x*.2*(1.-k)*smoothstep(.4,.85,l); // 木屑、布面别跟白鼠抢亮
  #endif
  vec3 g=sqrt(clamp(c,0.,1.)); g=mix(g,g*g*(3.-2.*g),gU[0].w*.6); c=g*g;
  c*=mix(vec3(1.),mix(vec3(.93,.965,1.1),vec3(1.012,1.,.982),smoothstep(.0,.42,l)),gU[1].x);
  return clamp(c,0.,1.);
}
// 头顶上的板或屋顶：贴着的地方暗，越往里越暗
float gradeCeil(vec4 b,float h,vec3 p,vec3 n){ return b.w*smoothstep(b.y+.5,b.y-.15,p.z)*(.8*exp(-max(h,0.)/.5)*(1.+n.y)*.5+.34*(1.-exp(-max(b.y-p.z,0.)/2.2))*(.65+.35*n.y)); }
// 离每一面墙、地、顶有多近，朝着它的面暗得多，背着它的不暗
float gradeOpen(vec3 p,vec3 n){ // 不写循环、不用变量当下标：Windows 上编着色器会慢好几倍
  bool two=gU[5].y>gU[5].x&&p.y>gU[5].w-.12&&p.x>gU[7].z-.02,one=!two&&gU[4].y>gU[4].x&&p.y>gU[4].w-.12;
  vec4 a=two?gU[5]:one?gU[4]:gU[3],b=two?gU[8]:one?gU[7]:gU[6],t=gU[13].w>1.5?gU[8]:gU[13].w>.5?gU[7]:gU[6];
  float top=step(gU[13].w-.5,two?2.:one?1.:0.),up=p.y-a.w,dn=b.x-p.y,bk=p.z-gU[2].z;
  if(a.y<=a.x||up<-.12||p.x<a.x-.02||p.x>a.y+.05||bk<-.02||p.z>a.z+.05||(top<.5&&dn<-.02&&p.x>b.z-.02)) return 0.;
  float roof=t.x-abs(p.x)*gU[2].w-p.y,cover=(1.-top)*smoothstep(b.z-.5,b.z+.15,p.x)*smoothstep(-.3,0.,dn); // 有些地方头顶不是楼板，一直通到屋顶
  float left=two?gU[7].z:-99.; // 这层楼板从哪儿开始；左边空着的地方墙是通上去的，不该有一道印
  float o=.62*exp(-max(up,0.)/.42)*(1.-n.y)*.5*smoothstep(left-.05,left+.6,p.x)
    +.62*exp(-bk/.55)*(1.-n.z)*.5+.55*exp(-max(p.x-a.x,0.)/.55)*(1.-n.x)*.5+.3*exp(-max(a.y-p.x,0.)/.35-max(up,0.)/.5)*(1.+n.x)*.5
    +cover*gradeCeil(b,dn,p,n)+(1.-cover)*gradeCeil(t,roof,p,n);
  return o*smoothstep(.05,-.04,p.z-a.z)*smoothstep(.05,-.04,p.x-a.y); // 外皮和封边不算
}
float gradeNear(vec2 p,vec4 r){ float d=length(max(max(r.xz-p,p-r.yw),0.)); return step(r.x+.01,r.y)*(.55*exp(-d/1.5)+.5*exp(-d/.22)); } // 桌上压着东西的四周
`;
const AO = /* glsl */ `
#if defined(TONE_MAPPING)&&defined(STANDARD)
{
  vec3 gN=(vec4(normal,0.)*viewMatrix).xyz;
  #ifdef GRADE_PET // 毛一层叠一层，最费，所以鼠身上不算角落，只加逆光边
    if(gU[1].z>0.){ float gR=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2)*smoothstep(-.15,.75,dot(gN,gU[14].xyz));
    reflectedLight.directDiffuse+=gU[1].z*gR*gU[13].xyz*(.25*diffuseColor.rgb+.055); }
  #else
    if(gU[1].y>0.){
      vec3 gP=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition; float gO=0.;
      #ifdef GRADE_TABLE
        gO=max(max(gradeNear(gP.xz,gU[9]),gradeNear(gP.xz,gU[10])),max(gradeNear(gP.xz,gU[11])*.45,gradeNear(gP.xz,gU[12])));
        gO*=step(.5,gN.y);
      #else
        gO=gradeOpen(gP,gN);
      #endif
      float gA=1./(1.+gU[1].y*1.25*gO); vec3 gT=pow(vec3(gA),vec3(.94,1.,1.05));
      reflectedLight.indirectDiffuse*=gT; reflectedLight.indirectSpecular*=gA; reflectedLight.directDiffuse*=mix(vec3(1.),gT,.5);
    }
  #endif
}
#endif
`;
if (ON) {
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, '') + PARS;
ShaderChunk.aomap_fragment += AO;
for (const k of ['standard', 'physical', 'basic', 'lambert', 'phong']) ShaderLib[k].uniforms.gU = { value: U };
}
const mark = (m, name) => { if (!m || name in (m.defines ||= {})) return; m.defines[name] = ''; if (m.isShaderMaterial) m.uniforms.gU = { value: U }; m.needsUpdate = true; };

// —— 小片片 ——
const MAXB = 176, MAXG = 48;
function cards(n, flat, extra, vertexShader, fragmentShader, more) {
  const q = new PlaneGeometry(2, 2); if (flat) q.rotateX(-PI / 2); const g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = 0;
  const a = {}; for (const [k, s] of Object.entries(extra)) { a[k] = new InstancedBufferAttribute(new Float32Array(n * s), s); a[k].setUsage(35048); g.setAttribute(k, a[k]); }
  const m = new Mesh(g, new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false, ...more })); m.frustumCulled = false; m.raycast = () => {}; m.matrixAutoUpdate = false; m.userData.shared = true; return { m, g, a, n: 0 };
}
const blobs = () => cards(MAXB, true, { iAt: 4, iBox: 4, iClip: 4 }, /* glsl */ `
attribute vec4 iAt,iBox,iClip; varying vec2 q; varying vec4 b; varying vec2 w; varying vec4 r; varying float a;
void main(){ b=iBox; r=iClip; vec2 s=iBox.xy+abs(iBox.z); q=position.xz*s; float c=cos(iBox.w),n=sin(iBox.w); vec2 p=vec2(c*q.x+n*q.y,-n*q.x+c*q.y); w=iAt.xz+p; a=iAt.w; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,iAt.y,w.y,1.); }`, /* glsl */ `
varying vec2 q; varying vec4 b; varying vec2 w; varying vec4 r; varying float a;
void main(){ if(w.x<r.x||w.x>r.y||w.y<r.z||w.y>r.w) discard; float f=abs(b.z),d;
  if(b.z<0.){ d=1.-length(q/(b.xy+f)); d=smoothstep(0.,1.,d*1.25); } // 椭圆：鼠
  else { float k=min(.3,min(b.x,b.y)); vec2 e=abs(q)-b.xy+k; d=length(max(e,0.))+min(max(e.x,e.y),0.)-k; d=1.-clamp(d/f,0.,1.); d*=d; } // 方的：家具
  gl_FragColor=vec4(.13,.07,.04,a*d); }`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
const halos = () => cards(MAXG, false, { iAt: 4, iCol: 4 }, /* glsl */ `
attribute vec4 iAt,iCol; varying vec2 q; varying vec4 c;
void main(){ q=position.xy; c=iCol; vec4 v=viewMatrix*vec4(iAt.xyz,1.); v.xyz+=normalize(-v.xyz)*iAt.w*.45; v.xy+=position.xy*iAt.w; gl_Position=projectionMatrix*v; }`, /* glsl */ `
varying vec2 q; varying vec4 c; void main(){ float r=length(q); if(r>=1.) discard; float f=(1.-r)*(1.-r); gl_FragColor=vec4(c.rgb*c.a*(f*f*.75+f*.25),1.); }`,
{ blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });

const V = new Vector3(), RIM = new Vector3(); let cold = true;
export class Grade {
  constructor(home) {
    this.home = home; if (!ON) return; this.now = { ...LOOKS[GRADE.look] }; this.blob = blobs(); this.halo = halos(); this.blob.m.renderOrder = -2; this.halo.m.renderOrder = 7;
    home.scene.add(this.blob.m, this.halo.m); mark(home.room.table.material, 'GRADE_TABLE'); this.seen = new Set();
  }
  dispose() { if (ON) for (const c of [this.blob, this.halo]) { c.m.removeFromParent(); c.g.dispose(); c.m.material.dispose(); } }
  // 新来的鼠、刚搭起来的楼，头一回画之前打上记号
  tag() {
    const h = this.home; for (const p of h.pets) if (!this.seen.has(p.rig)) { this.seen.add(p.rig); p.rig.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial && (!m.isMeshPhysicalMaterial || m.userData.pet)) mark(m, 'GRADE_PET'); }); }
    if (this.seen.size > 24) this.seen = new Set(h.pets.map((p) => p.rig));
    const house = h.room.house; if (house && !this.house) { this.house = house; house.root.traverse((o) => { if (o.material?.isShaderMaterial) mark(o.material, 'GRADE_FAR'); }); }
  }
  // 头一回先把着色器全发出去一起编，比画到哪个等哪个快。这台电脑头一次打开，光编这些就要好几秒：等的时候不画，页面就不会僵着
  brew() {
    const h = this.home; if (this.warm || !h.live) return; this.warm = true; if (!cold) return void forge(h.renderer, h.scene, h.camera);
    const done = () => { this.brewing = false; }; cold = false; this.brewing = true; brew(h.renderer, h.scene, h.camera).then(done, done); setTimeout(done, 20000);
  }
  // 每帧在 room.update 之后、画之前叫一次。d 0 白天 1 夜里
  update(dt, d) {
    if (!ON) return this.brew();
    const h = this.home, tier = h.lite ? min(1, GRADE.tier) : GRADE.tier, to = LOOKS[tier ? GRADE.look : 'off'], k = this.now; for (const n in to) k[n] = dt && abs(k[n] - to[n]) > 0.004 ? mix(k[n], to[n], 1 - exp(-dt * 5)) : to[n];
    this.tag(); const { sun, fill, group } = h.room, hemi = (this.hemi ||= group.children.find((o) => o.isHemisphereLight)), n = h.lvs, house = !h.flat ? h.room.house : null, { LV } = h.plan, wood = h.type === 'wood', rise = (l) => (house ? house.rise(l) : 0);
    // 主光亮一点，补光和环境光退一点、冷一点：影子里看得见东西，但分得出前后
    const q = k.key; sun.intensity *= 1 + q * mix(0.16, 0.3, d); sun.color.r *= 1 - 0.02 * q; sun.color.b *= 1 + 0.06 * q * (1 - d); hemi.intensity *= 1 - q * mix(0.26, 0.2, d); hemi.color.r *= 1 - 0.07 * q; hemi.color.b *= 1 + 0.09 * q; fill.intensity *= 1 - 0.4 * q; h.scene.environmentIntensity *= 1 - q * mix(0.2, 0.3, d);
    set(0, k.wood, k.table, k.far, k.curve); set(1, k.split, k.ao, k.rim, k.lift);
    const [W, D] = h.size, back = house ? BACK : -D / 2, half = W / 2; set(2, k.cap, d, back, house ? Math.tan(PITCH) : 0);
    for (let l = 0; l < 3; l++) {
      if (house ? l < n && house.seen(l) : !l) {
        const me = LV[l], last = l === n - 1, up = LV[l + 1], lift = max(0, rise(l + 1) - rise(l));
        if (!house) { set(3, -half, half, D / 2, 0); set(6, 99, back - 9, 99, 0); }
        else { set(3 + l, wood && l === 2 ? -X : me.rect[0], wood ? X : me.rect[1], me.front, me.y + rise(l)); last ? set(6 + l, me.y + EAVE + (X + 0.16) * Math.tan(PITCH) + rise(l), me.front + 0.5, -99, max(0, 1 - lift / 1.5) * (house.seen(n) ? 0.8 : 0)) : set(6 + l, up.y - SLAB + rise(l + 1), up.front, up.rect[0] > -X ? up.rect[0] : -99, max(0, 1 - lift / 1.5) * (house.seen(l + 1) ? 1 : 0)); }
      } else { set(3 + l, 0, 0, 0, 0); set(6 + l, 0, 0, 0, 0); }
    }
    house && !wood ? (set(9, LV[0].rect[0] - 0.16, LV[0].rect[1] + 0.16, LV[0].rect[2] - 0.16, LV[0].rect[3] + 0.16), set(10, 0, 0, 0, 0), set(11, 0, 0, 0, 0), set(12, 0, 0, 0, 0)) : house ? (set(9, -7.68, 7.68, -4.93, 4.93), set(10, 7.6, 9.18, 3.28, 5.2), set(11, 7.7, 9.1, -4.8, 3.3), set(12, 10.2, 11.8, -3.7, -2.1)) : (set(9, -half - 0.16, half + 0.16, -D / 2 - 0.16, D / 2 + 0.16), set(10, 0, 0, 0, 0), set(11, 0, 0, 0, 0), set(12, 0, 0, 0, 0));
    set(13, mix(1.5, 0.62, d), mix(1.36, 0.78, d), mix(1.16, 1.15, d), house ? n - 1 : 0); const a = h.view.az; RIM.set(0.5 * Math.cos(a) - 0.75 * Math.sin(a), 0.62, -0.5 * Math.sin(a) - 0.75 * Math.cos(a)).normalize(); set(14, RIM.x, RIM.y, RIM.z, 0); // 总是从镜头对面的右后上方来
    this.touch(tier, k.touch, house, d); this.shine(tier, k.glow, house, d);
    this.brew();
  }
  put(x, y, z, a, w, d, soft, turn, clip) { const b = this.blob, i = b.n; if (i >= MAXB || a < 0.01) return; b.n++; b.a.iAt.array.set([x, y, z, a], i * 4); b.a.iBox.array.set([w, d, soft, turn], i * 4); b.a.iClip.array.set(clip, i * 4); }
  touch(tier, k, house, dusk) {
    const h = this.home, b = this.blob; b.n = 0; k *= 1 - 0.12 * dusk; if (tier && k > 0.01) {
      const { LV } = h.plan, rects = LV.map((_, l) => (house ? (l ? [LV[l].rect[0], LV[l].rect[1], LV[l].rect[2], LV[l].front - 0.02] : LV[0].rect) : [-h.size[0] / 2, h.size[0] / 2, -h.size[1] / 2, h.size[1] / 2])), high = (l) => LV[l].y + LV[l].cloth + (house ? house.rise(l) : 0);
      for (const f of h.items) if (f.group.visible) { const l = f.lv || 0, thin = { hammock: 0.4, bed: 0.4, bowl: 0.8, wheel: 0.75, bottle: 0.7, chew: 0.8, stone: 0.8 }[f.key] ?? 1; for (const s of h.solidsOf(f)) this.put(s.x, f.group.position.y + 0.014, s.z, k * 0.8 * thin, s.w * 0.97, s.d * 0.97, 0.3 * h.unit, s.a, rects[l]); }
      for (const p of h.pets) {
        const { rig, k: s } = p, l = p.lv; if (!rig.group.visible || p.inside || p.mode === 'wheel' || (house && !house.seen(l))) continue; const A = p.balls, y0 = high(l), feet = rig.feet, y = min(feet[0].at.y, feet[1].at.y), air = min(1, abs(y - y0) * 4) * (p.link ? 1 : 0.8);
        if (A?.length && Number.isFinite(A[0].x)) { const q = A[0], T = A.slice(0, 4).map((c, i) => { const w = max(0, 1 - max(0, rig.joint[i].y - rig.joint[0].y) / (0.55 * s)); return { x: q.x + (c.x - q.x) * w, z: q.z + (c.z - q.z) * w, r: c.r }; }); // 站起来的时候影子缩回屁股底下
          let i = T[0], j = T[0], far = 0; for (const c of T) for (const e of T) { const t = hypot(c.x - e.x, c.z - e.z); if (t > far) { far = t; i = c; j = e; } } let r = 0; for (const c of T) r = max(r, c.r); this.put((i.x + j.x) / 2, y0 + 0.016, (i.z + j.z) / 2, k * 1.05 * (1 - air), r * 0.62, far / 2 + r * 0.42, -r * 0.55, atan2(j.x - i.x, j.z - i.z), rects[l]); }
        if (tier > 1) for (let n = 0; n < 4; n++) { const f = feet[n], w = n < 2 ? 1 : p.lean ? 0 : rig.handW.ground ?? 0, up = p.link ? 0 : max(0, f.at.y - y0); this.put(f.at.x + Math.sin(f.yaw) * 0.04 * s, (p.link ? f.at.y : y0) + 0.02, f.at.z + Math.cos(f.yaw) * 0.04 * s, k * 0.75 * w * max(0, 1 - up * 9), 0.055 * s, (n > 1 ? 0.075 : 0.13) * s, -0.075 * s, f.yaw, p.link ? [-99, 99, -99, 99] : rects[l]); }
      }
    }
    b.g.instanceCount = b.n; b.m.visible = b.n > 0; for (const n in b.a) b.a[n].needsUpdate = true;
  }
  light(x, y, z, size, r, g, b, a) { const c = this.halo, i = c.n; if (i >= MAXG || a < 0.004) return; c.n++; c.a.iAt.array.set([x, y, z, size], i * 4); c.a.iCol.array.set([r, g, b, a], i * 4); }
  shine(tier, k, house, d) {
    const c = this.halo, h = this.home, on = h.lampAt || (() => d), dark = 1 - (h.tuck?.out || 0); c.n = 0; // dark：关灯以后灯上那一圈光也没了
    if (tier && k > 0.01) {
      if (house) {
        house.lamps.forEach((p) => this.light(p[0], p[1], p[2], 1.7, 1, 0.66, 0.32, k * mix(0.07, 0.4, on(0.25)) * dark));
        const B = house.bulbs; if (tier > 1 && B && B.parent?.visible && house.lit > 0.98) for (let i = 0; i < B.count; i++) { B.updateWorldMatrix(true, false); V.fromArray(B.instanceMatrix.array, i * 16 + 12).applyMatrix4(B.matrixWorld); this.light(V.x, V.y, V.z, 0.42, 1, 0.7, 0.36, k * mix(0.05, 0.42, on(0.75)) * dark); }
      }
      for (const f of h.items) { const L = f.group.userData.lamp; if (L && f.group.visible) { L.l.getWorldPosition(V); this.light(V.x, V.y - 0.35, V.z, 1.5, 1, 0.64, 0.3, k * mix(0.05, 0.42, on(0.35)) * dark); } }
    }
    c.g.instanceCount = c.n; c.m.visible = c.n > 0; for (const n in c.a) c.a[n].needsUpdate = true;
  }
}
