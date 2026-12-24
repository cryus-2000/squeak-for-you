import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  ShaderMaterial,
  TextureLoader,
  Vector3,
  Vector4,
} from 'three';
import { createProps } from './props.js';
import { tile } from './patterns.js';
import { BACKS, paintBack, toTexture } from './backs.js';
import { partOf, sceneOf } from './scene.js';
import PHOTO from '../../assets/room.webp';
import CLOTH from '../../assets/cloth.webp';

export function createBackdrop(i) {
  let e = new TextureLoader().load(PHOTO),
    t = new TextureLoader().load(CLOTH);
  ((t.wrapS = t.wrapT = RepeatWrapping), (t.anisotropy = 4));
  let n = createProps(i, t),
    s = {
      treat: {
        value: new Vector3(),
      },
      paws: {
        value: [new Vector3(), new Vector3()],
      },
      photo: {
        value: e,
      },
      cloth: {
        value: t,
      },
      dim: {
        value: 0,
      },
      bed: {
        value: 0,
      },
      decor: {
        value: new Vector3(),
      },
      angle: {
        value: 0,
      },
      aspect: {
        value: 1,
      },
    };
  s.size = {
    value: 1,
  };
  // 离地多高（影子变淡）、有没有长尾巴
  s.air = { value: 0 };
  s.rear = { value: 0 }; // 站起来了，影子缩到屁股底下
  s.tailed = { value: 1 };
  s.ripple = { value: -9 }; // 抖垫子时那道浪走到多远
  // 换背景用的：paint 是现画的那张，pane 是玻璃在哪儿；back.x 用不用它，y 它按多宽的屏画的，z 雨 1 雪 2 萤火 3，w 钟
  const blank = tile('linen');
  s.paint = { value: blank }; s.pane = { value: blank }; s.back = { value: new Vector4(0, 1.6, 0, 0) }; s.tint = { value: new Vector3(1, 1, 1) };
  // 换毯子用的：print 花纹，ground 毯子外面的地，liner 窝里铺的布；mat.x 毯子有没有边，y 有没有花纹，z 地面换没换，w 窝里铺没铺
  s.print = { value: blank }; s.ground = { value: blank }; s.liner = { value: blank }; s.mat = { value: new Vector4() };
  let r = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: !1,
      depthWrite: !1,
      uniforms: s,
      vertexShader: `
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,.99999,1.);}
 `,
      fragmentShader: `
 varying vec2 vUv;
 uniform float dim,angle,aspect;
 uniform sampler2D photo;
 uniform vec3 decor;
 uniform sampler2D paint,pane;
 uniform vec4 back;
 uniform vec3 tint;
 float dot2(vec2 p){return dot(p,p);}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 // 一层往下落的：格子里一颗，风一吹歪一点
 float falling(vec2 p,vec2 n,vec2 v,vec2 k,float seed){p=p*n+v*back.w;p.x+=.3*sin(p.y*.7+seed);vec2 c=floor(p);float h=hash(c+seed);vec2 d=(fract(p)-.5-(vec2(h,fract(h*7.3))-.5)*.6)*k;return smoothstep(.09,.02,length(d))*step(.45,h);}
 void main(){
   vec2 q=vUv-.5;
   q*=min(vec2(1.),vec2(aspect/1.78,1.78/aspect));
   q=q*.931+vec2(.49+.033*sin(angle+.77),.481);
   vec3 tex=texture2D(photo,q).rgb;
   vec3 night=tex*vec3(.63,.50,.56)+vec3(.02,.013,.008);
   if(back.x>.5){
     vec2 p=(vUv-.5)*min(vec2(1.),vec2(aspect/back.y,back.y/aspect))*.94+vec2(.5+.028*sin(angle+.77),.5);
     float glass=texture2D(pane,p).r,wool=back.x>1.5?0.:1.-smoothstep(.405,.452,q.y+.007*sin(q.x*31.)+.004*sin(q.x*83.));
     vec3 art=texture2D(paint,p).rgb;vec2 a=vec2(p.x*back.y,p.y);
     if(back.z>.5&&back.z<1.5)art+=glass*vec3(.5,.55,.55)*(falling(a,vec2(26.,4.),vec2(.3,4.4),vec2(1.,.26),1.)*.26+falling(a,vec2(40.,6.5),vec2(.4,5.6),vec2(1.,.24),4.)*.17);
     if(back.z>1.5&&back.z<2.5)art=mix(art,vec3(.99),glass*min(1.,falling(a,vec2(9.),vec2(.12,.75),vec2(.75),1.)*.8+falling(a,vec2(16.),vec2(-.1,.95),vec2(.7),5.)*.6));
     art=mix(art,tex*tint,wool);tex=art;
     // 天黑：屋里暗下来，玻璃外面是夜里的蓝
     float l=dot(art,vec3(.3,.55,.15));night=art*vec3(.63,.50,.56)+vec3(.02,.013,.008);
     night=mix(night,mix(vec3(.10,.13,.25),vec3(.40,.45,.62),l*l)*(.35+.8*l),glass*(1.-wool)*.9);
     if(back.z>2.5&&dim>.05){vec2 c=floor(a*7.),f=fract(a*7.)-.5;float h=hash(c);night+=vec3(.95,.85,.35)*step(.5,h)*exp(-dot2(f-.28*vec2(sin(back.w*.5+h*40.),cos(back.w*.37+h*70.)))*190.)*(.45+.55*sin(back.w*1.3+h*60.))*smoothstep(.3,.5,p.y);}
     tex+=(hash(gl_FragCoord.xy)-.5)*.006;
   }
   tex=mix(tex,night,dim);
   gl_FragColor=vec4(tex,1.);
 }`,
    }),
  );
  ((r.frustumCulled = !1), (r.renderOrder = -1e3), i.add(r));
  let a = new Mesh(
    new PlaneGeometry(38, 38),
    new ShaderMaterial({
      uniforms: s,
      depthWrite: !1,
      transparent: !0,
      vertexShader: `
 varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `
 varying vec3 world;
 uniform sampler2D cloth;
 uniform float dim,angle,bed,size,air,tailed,rear,ripple;
 uniform vec3 paws[2];
 uniform vec3 treat;
 uniform vec3 decor;
 uniform sampler2D print,ground,liner;
 uniform vec4 mat;
 vec3 dye(vec3 c){return pow(c,vec3(.4545));}
 float oc(vec2 p,vec2 width){return exp(-dot(p/width,p/width));}
 void main(){
  float c=cos(angle),s=sin(angle);
  vec2 p=mat2(c,s,-s,c)*world.xz;
  vec2 q=p;q.x+=.03*sin(p.y*3.8)+.04*sin(p.x*2.7);q.y+=.023*sin(p.x*5.);
  vec3 col=texture2D(cloth,q*.30).rgb;
  float edge=smoothstep(2.0,4.2,length(world.xz));
  col=mix(col,vec3(.97,.902,.82),.21+edge*.42);
  col*=.945-.045*sin(q.y*5.+sin(q.x*3.))-.022*sin(8.*q.x)-.05*sin(q.x*3.2+sin(q.y*2.));
  float crest=length(world.xz)-ripple;
  float far=length(world.xz),seen=(1.-edge)*smoothstep(-4.,-1.74,world.z);
  if(mat.x>.5){
   // 毯子跟着视角一起转，四个角圆圆的，边上一圈小波浪
   float t=angle+.875;vec2 m=mat2(cos(t),sin(t),-sin(t),cos(t))*world.xz-vec2(0.,.12);
   float blur=max(0.,-world.z-.6),rough=texture2D(cloth,q*.30).g,fine=texture2D(cloth,m*.62,blur).g;
   vec2 b=abs(m)/vec2(3.42,2.92);float r=pow(pow(b.x,4.)+pow(b.y,4.),.25),e=(1.-r)*3.1,run=(b.x*2.92>b.y*3.42?m.y:m.x);
   float wave=.075*sqrt(abs(sin(run*7.5))),lie=smoothstep(-.012-.03*blur,.012+.03*blur,e+wave-.075);
   // 外面的地：照片里的毛线、草地，或者桌面
   if(mat.z>.5){vec3 g=texture2D(ground,mat.z>1.5?world.xz*vec2(.27,.2)+.13:world.xz*.24,blur*.8).rgb;col=dye(g)*(.98-.06*sin(q.y*2.+q.x));seen=(1.-smoothstep(5.,9.5,far))*smoothstep(-4.6,-2.2,world.z);}
   col*=1.-.42*exp(-max(0.,-(e+wave-.075))*9.)*(1.-lie);
   float fold=.985-.03*sin(q.y*4.+sin(q.x*3.))-.02*sin(6.*q.x+q.y*2.)-.035*sin(q.x*2.6+sin(q.y*2.2));
   vec3 top=mat.y>.5?dye(texture2D(print,m*.30+.5,blur*.9).rgb)*mix(.86,1.12,fine):mix(texture2D(cloth,q*.30).rgb,vec3(.97,.902,.82),.3);
   // 包边、一道针脚
   float hem=1.-smoothstep(.115,.13,e),line=smoothstep(.022,.008,abs(e-.2))*smoothstep(-.1,.15,sin(run*26.))*step(.5,mat.y);
   top=mix(top,vec3(.985,.93,.835)*mix(.88,1.06,fine),max(hem,.8*line));top*=1.-.13*smoothstep(.03,0.,abs(e-.135));
   top*=fold*(1.+.05*smoothstep(0.,.5,rough-.55));
   col=mix(col,top,lie);seen=max(seen,lie*smoothstep(-4.4,-2.9,world.z));
  }
  if(mat.w>.5){vec2 k=mat2(cos(angle+.805),sin(angle+.805),-sin(angle+.805),cos(angle+.805))*world.xz;float puff=abs(sin((k.x+k.y)*2.1)*sin((k.x-k.y)*2.1));
   col=mix(col,dye(texture2D(liner,k*.42).rgb)*(.8+.2*sqrt(puff)),1.-smoothstep(2.05,2.2,length(k*vec2(1.,1.09-.16*smoothstep(.06,.92,k.y*.45)))));}
  p/=size;
  float grounding=oc(p-vec2(0.,-.19-.55*rear),vec2(1.34,2.36-.9*rear));
  float dark=oc(p-vec2(0.,-.25-.65*rear),vec2(.94,1.80-.95*rear))+.64*(1.-rear)*oc(p-vec2(.075,1.1),vec2(.72,.715));
  float feet=oc(p-paws[0].xy,vec2(.136,.193))*paws[0].z+oc(p-paws[1].xy,vec2(.136,.193))*paws[1].z;
  feet+=oc(p-treat.xy,vec2(.168,.134))*treat.z;
  float curl=length(vec2((p.x-.18)*.95,(p.y+.45)*.672));
  float tail=exp(-pow(abs(curl-1.17)*10.,2.))*smoothstep(.15,.91,p.x)*(1.-smoothstep(.4,1.24,p.y));
  vec2 w=mat2(cos(angle+.805),sin(angle+.805),-sin(angle+.805),cos(angle+.805))*world.xz;
  float rim=length(w*vec2(1.,1.09-.16*smoothstep(.06,.92,w.y*.45)));
  float ring=exp(-pow(abs(rim-2.17)*3.8,2.))*bed;
  float shadow=clamp((.28*grounding+.87*dark)*(1.-.62*air)+(.48*feet*(1.-rear)+.31*tail*tailed)*(1.-air)+.55*ring,0.,.87);
  col*=mix(vec3(1.),vec3(.36,.24,.208),shadow);
  col*=mix(vec3(1.),vec3(.69,.53,.478),dim);
  gl_FragColor=vec4(col,seen);
 }`,
    }),
  );
  ((a.rotation.x = -Math.PI / 2), (a.position.y = 0.006), (a.renderOrder = -50), i.add(a));
  let o = new HemisphereLight(16774894, 15253417, 1.36),
    l = new DirectionalLight(16772059, 1.96);
  l.position.set(-4, 5, 2);
  let c = new DirectionalLight(16773074, 2.12);
  (c.position.set(-3, 3, -4), i.add(o, l, c));
  let _ = new PointLight(16758627, 2, 5);
  ((_.position.y = 1.08), i.add(_), (_.intensity = 0)); // 灯一直在场，关着就调到零：灯数一变所有着色器都要重编，会顿一下
  // 白天和夜晚之间：E 是要去的那头。换得慢的时候按时间匀匀地走，灯在天暗下来一半的时候才亮
  let E = 0, from = 0, lasts = 0, past = 0, glow = 1, scene = sceneOf(null), lamp = null, doing = '', half = 3, drawn = '', still = 0;
  const canvas = { paint: null, pane: null }, gone = () => { for (const k of ['paint', 'pane']) { canvas[k]?.dispose(); canvas[k] = null; } };
  // 背景按屏幕的宽窄画一张；转了屏、差得多了再重画
  function paint(C, force) {
    const b = BACKS[scene.back], id = scene.back, off = Math.abs(Math.log(C / s.back.value.y)) > 0.16;
    if (scene.back === 'room') { if (drawn) { gone(); s.paint.value = s.pane.value = blank; drawn = ''; } s.back.value.x = 0; return; }
    if (drawn === id && !off) return;
    if (drawn === id && !force) { still = still || performance.now(); if (performance.now() - still < 260) return; } // 拖窗口的时候别一路重画
    const p = paintBack(id, C, 430); gone(); still = 0; drawn = id;
    s.paint.value = canvas.paint = toTexture(p.canvas, false); s.pane.value = canvas.pane = toTexture(p.mask, false);
    s.back.value.set(b.ground ? 2 : 1, p.aspect, b.fx || 0, s.back.value.w); s.tint.value.set(...(b.tint || [1, 1, 1]));
  }
  return {
    props: n,
    track(S, C) {
      ((s.paws.value = S), (s.treat.value = C));
    },
    ripple(S) {
      s.ripple.value = S;
    },
    light(S, secs) {
      if (E === +!!S && secs !== 0) return;
      ((E = S ? 1 : 0), (from = s.dim.value), (lasts = secs ?? 0.35), (past = 0), (glow = 1));
      if (!lasts) ((s.dim.value = E), (glow = 1));
    },
    // 屏幕多宽多高，头一张背景就按这个画
    aspect(a) { s.aspect.value = a; },
    // 收新的六格，也收旧的五个开关
    decor(d) {
      scene = sceneOf(d);
      const q = n.show(scene), b = BACKS[scene.back], shows = partOf('shelter', scene.shelter).shows || [], plain = scene.blanket === 'white';
      lamp = q.light; s.bed.value = +shows.includes('nest'); s.decor.value.set(0, 0, 0);
      s.mat.value.set(+(!plain || !!b.ground), +!plain, b.ground === 'wood' ? 2 : b.ground ? 1 : 0, +!!q.liner);
      s.print.value = plain ? blank : tile(scene.blanket); s.ground.value = b.ground ? tile(b.ground) : blank; s.liner.value = q.liner ? tile(q.liner) : blank;
      _.intensity = lamp ? lamp.power : 0; if (lamp) _.color.set(lamp.color);
      paint(s.aspect.value, true);
    },
    // 正在做哪个动作：秤和纸板要从前面推进来，摆在前面的小东西先让开
    busy(kind) { doing = kind; },
    // 地面中线上画面有多宽（一半）
    width(w) { half = w; },
    update(S, C, P, v, air = 0, tailed = 1, rear = 0) {
      ((s.size.value = v), (s.air.value = Math.min(1, air * 1.6)), (s.tailed.value = tailed), (s.rear.value = Math.min(1, rear * 1.25)));
      s.back.value.w = (performance.now() / 1e3) % 1000;
      if (scene.back !== 'room') paint(C);
      past += P;
      let b = (s.dim.value = lasts ? MathUtils.lerp(from, E, MathUtils.smootherstep(past, 0, lasts)) : E);
      glow = !E ? 1 : lasts ? 1 - MathUtils.smoothstep(past, 0, lasts * 0.3) + MathUtils.smoothstep(past, lasts * 0.42, lasts * 0.8) : 1; // 先随天色暗一下，再暖暖地亮起来
      n.glow(glow); _.intensity = lamp ? lamp.power * (0.35 + 0.65 * glow) : 0;
      ((s.angle.value = S),
        (s.aspect.value = C),
        (o.intensity = 1.55 - b * 0.84),
        (l.intensity = 1.74 - b * 0.55),
        (c.intensity = 1.82 - b * 0.81));
      const at = n.place(half, C, S + 0.805, !!partOf('shelter', scene.shelter).shows?.includes('hood'), doing === 'scale' || doing === 'peek', P);
      if (at) _.position.set(at.x, at.y, at.z);
      return b;
    },
  };
}
