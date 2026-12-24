import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Triangle,
  Vector2,
  Vector3,
  Vector4,
} from 'three';

export const TAU = Math.PI * 2;
export const PROFILE = [
  [-1.98, 0.004, 0.71, 0.73],
  [-1.95, 0.24, 0.47, 1.02],
  [-1.85, 0.49, 0.25, 1.32],
  [-1.62, 0.83, 0.036, 1.53],
  [-1.3, 1.05, -0.032, 1.724],
  [-0.87, 1.151, -0.057, 1.834],
  [-0.38, 1.162, -0.04, 1.816],
  [0.03, 1.134, -0.047, 1.738],
  [0.34, 1.087, -0.038, 1.61],
  [0.59, 1.017, -0.036, 1.527],
  [0.79, 0.952, -0.034, 1.492],
  [1.025, 0.844, -0.023, 1.495],
  [1.22, 0.752, 0.023, 1.434],
  [1.43, 0.669, 0.131, 1.322],
  [1.594, 0.549, 0.224, 1.17],
  [1.749, 0.443, 0.288, 1.015],
  [1.89, 0.334, 0.327, 0.866],
  [2.017, 0.243, 0.39, 0.758],
  [2.09, 0.112, 0.529, 0.697],
  [2.115, 0.004, 0.59, 0.63],
];
// 仓鼠：脸短、腮帮子宽、屁股圆
export const HAMSTER_PROFILE = [
  [-1.62, 0.004, 0.7, 0.72], [-1.59, 0.27, 0.44, 1.02], [-1.5, 0.57, 0.2, 1.35], [-1.3, 0.93, 0.02, 1.61],
  [-1.02, 1.15, -0.04, 1.81], [-0.68, 1.245, -0.06, 1.9], [-0.28, 1.25, -0.045, 1.885], [0.07, 1.225, -0.05, 1.82],
  [0.36, 1.19, -0.04, 1.75], [0.6, 1.15, -0.038, 1.69], [0.8, 1.11, -0.036, 1.65], [1.02, 1.045, -0.02, 1.6],
  [1.22, 0.965, 0.03, 1.52], [1.42, 0.85, 0.11, 1.385], [1.56, 0.71, 0.19, 1.23], [1.69, 0.55, 0.26, 1.055],
  [1.8, 0.39, 0.315, 0.9], [1.885, 0.255, 0.38, 0.775], [1.935, 0.115, 0.5, 0.69], [1.95, 0.004, 0.58, 0.62],
];
export function profileAt(i, e, table = PROFILE) {
  let t = i * (table.length - 1),
    n = Math.floor(t),
    s = t - n,
    r = (h) => table[Math.min(table.length - 1, Math.max(0, n + h))][e],
    a = r(-1),
    o = r(0),
    l = r(1),
    c = r(2);
  return o + 0.5 * s * (l - a + s * (2 * a - 5 * o + 4 * l - c + s * (3 * (o - l) + c - a)));
}
export function bodyPoint(i, e, table) {
  let t = profileAt(i, 0, table),
    n = profileAt(i, 1, table),
    s = profileAt(i, 2, table),
    r = profileAt(i, 3, table),
    a = Math.cos(e),
    o = Math.sin(e),
    l = (table === HAMSTER_PROFILE ? 0.16 : 0.097) * Math.exp(-((t - 1.36) ** 2 / 0.121 + (a + 0.24) ** 2 / 0.126));
  return new Vector3(
    (n + l) * o * (1 - 0.075 * a),
    (r + s) * 0.5 + (r - s) * 0.5 * (a < 0 ? a * (1 + 0.18 * (1 - a * a)) : a),
    t,
  );
}
// 点离身体表面还有多远（近似，里面是负数），grad 里顺便给出往外的方向
export function clearance(p, table, grad) {
  const at = (x, y, z) => {
    const k = Math.min(1, Math.max(0, zToRow(z, table)));
    const w = Math.max(0.02, profileAt(k, 1, table)), lo = profileAt(k, 2, table), hi = profileAt(k, 3, table);
    const past = Math.max(0, z - table[table.length - 1][0]) * 3;
    return Math.hypot(x / w, (y - (lo + hi) / 2) / Math.max(0.02, (hi - lo) / 2)) - 1 + past;
  };
  const e = 0.004, f = at(p.x, p.y, p.z);
  const gx = (at(p.x + e, p.y, p.z) - f) / e, gy = (at(p.x, p.y + e, p.z) - f) / e, gz = (at(p.x, p.y, p.z + e) - f) / e, g = Math.max(1e-6, Math.hypot(gx, gy, gz));
  if (grad) grad.set(gx / g, gy / g, gz / g);
  return f / g;
}
function zToRow(z, table) {
  for (let i = 1; i < table.length; i++) if (z <= table[i][0]) return (i - 1 + Math.max(0, (z - table[i - 1][0]) / (table[i][0] - table[i - 1][0]))) / (table.length - 1);
  return 1;
}
// 身长 t（0 尾根…1 鼻尖）、角度 a 处的表面点
export function skinAt(t, a, table = PROFILE) { const z = table[0][0] + t * (table[table.length - 1][0] - table[0][0]); return bodyPoint(zToRow(z, table), a, table); }
export function bodyGeometry(table) {
  let i = new BufferGeometry(),
    e = [],
    t = [],
    n = [],
    s = 128,
    r = 128;
  for (let a = 0; a <= s; a++)
    for (let o = 0; o < r; o++) {
      let l = (o / r - 0.5) * TAU,
        c = bodyPoint(a / s, l, table);
      if ((e.push(...c), n.push(o / r, a / s), a < s)) {
        let h = a * r + o,
          u = a * r + ((o + 1) % r);
        t.push(h, h + r, u, u, h + r, u + r);
      }
    }
  return (
    i.setIndex(t),
    i.setAttribute('position', new Float32BufferAttribute(e, 3)),
    i.setAttribute('uv', new Float32BufferAttribute(n, 2)),
    i.computeVertexNormals(),
    i
  );
}
export const COMMON_GLSL = `
 uniform mat4 head;
 uniform float breath,press,pet,night,clock;
 uniform vec3 contact,slide,forelegs[4],back;
 uniform float rear;
 uniform vec2 pouch;
 uniform float mark,curly,satin,wide,ticked;
 uniform vec3 cTop,cLow,cBelly,cDark;
 uniform vec4 flecks[18];
 bool ham(){return pet>8.5&&pet<11.5;}
 float shadowDistance(vec3 p, vec3 a, vec3 b) {
   vec3 d=b-a;
   float f=clamp(dot(p-a,d)/max(dot(d,d),.00001),0.,1.);
   vec3 diff=p-a-f*d;
   return smoothstep(.051-f*.023,.346-f*.094,length(diff));
 }
 float underPaw(vec3 p) {
   if(p.z<.38||p.y>1.28)return 1.;
   float oc=min(shadowDistance(p,forelegs[0],forelegs[1]),shadowDistance(p,forelegs[2],forelegs[3]));
   return .665+.335*oc;
 }
 varying vec3 colorOut;
 float square(float v){return v*v;}
 float spot(vec3 p, vec3 s){vec3 q=p/s;return exp(-dot(q,q));}
 // 头带着脖子动的范围；从肩膀后面就开始带，转头时脖子不起褶
 float neck(float z){return smoothstep(-.72,1.05,z);}
 // 站起来时前半身绕着屁股往上抬
 float lifted(float z){return rear*smoothstep(-1.45,.35,z);}
 vec3 bend(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s);}
 const vec3 HAUNCH=vec3(0.,.25,-.95);
 // 颊囊：两腮往外、往后鼓
 float stuffed(vec3 p){
   vec3 q=(p-vec3(sign(p.x)*.84,.64,1.2))/vec3(.5,.5,.5);
   float g=exp(-dot(q,q));
   return (p.x>0.?pouch.y:pouch.x)*g*(2.-g);
 }
 vec3 grow(vec3 p,vec3 n,float w){
   float bow=lifted(p.z);
   p+=vec3(sign(p.x)*.95,-.03,-.05)*.3*stuffed(p);
   vec3 top=(head*vec4(p,1.)).xyz;
   float lower=clamp(p.y*.66,0.,1.);
   p*=back;
   p.y+=breath*.041*lower; p.x+=.031*p.x*breath*lower;
   p=mix(p,top,w);
   p=HAUNCH+bend(p-HAUNCH,bow);
   float d=length((p-contact)*vec3(1.,1.,.88));
   float f=exp(-d*d*6.9);
   float sink=press*(f-.115*exp(-square((d-.57)*6.)));
   return p+(-.163*n+slide*.072)*sink*mix(1.,.39,w);
 }
 // 仓鼠，还有身子宽的花生和芋圆
 bool stocky(){return ham()||wide>.5;}
 // 转头、被手按下去时皮肤会挤起来：按挤过以后的表面重新算法线，毛才不会倒进皮里
 vec3 settle(vec3 p,vec3 norm,vec3 n,vec3 at){
   vec3 a=normalize(cross(norm,abs(norm.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(norm,a);
   vec3 pa=p+a*.02,pb=p+b*.02;
   vec3 q=cross(grow(pa,n,neck(pa.z))-at,grow(pb,n,neck(pb.z))-at);
   return normalize(q+n*1e-7);
 }
 float grain(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
 // 自己挑的那几只，参数都在 looks.js
 vec3 chosen(vec3 p,float flank,float hood,float stripe,float bib,float muzzle){
   vec3 ivory=vec3(1.01,.987,.938);
   vec3 col=mix(cTop,cLow,smoothstep(.5,1.6,flank));
   if(ticked>.5){float t=.5+.5*sin(p.x*83.+7.*sin(p.z*41.))*sin(p.z*97.+5.*sin(p.y*37.));col*=.8+.36*t;}
   float k=1.;
   if(mark<1.5){col=mix(cBelly,col,smoothstep(.2,.58,flank));return mix(col,mix(col,vec3(.93,.76,.70),.5),muzzle);}
   float cap=smoothstep(.66,.82,p.z+.05*sin(p.x*7.)+.022*sin(18.*flank)+.12*(flank-.8))*smoothstep(.36,.62,flank+.05*sin(p.x*9.)-.12*smoothstep(1.2,1.8,p.z));
   if(mark<2.5)k=max(hood,stripe)*bib;
   else if(mark<3.5)k=cap;
   else if(mark<5.5){
     k=mark<4.5?cap:0.;
     float w=.035*sin(p.x*17.+p.z*7.)+.025*sin(p.z*23.-p.y*19.);
     for(int i=0;i<18;i++)if(flecks[i].w>0.)k=max(k,1.-smoothstep(flecks[i].w*.8,flecks[i].w*1.08,distance(p,flecks[i].xyz)+w));
   }else if(mark<6.5){
     float b=.05+.2*smoothstep(1.25,1.95,p.z);
     float blaze=smoothstep(1.05,1.35,p.z)*(1.-smoothstep(b-.03,b+.04,abs(p.x+.02*sin(p.z*9.))));
     float roan=.14+.72*smoothstep(.45,1.5,flank)+.3*smoothstep(.9,1.3,p.z);
     k=clamp(roan+(grain(p)-.5)*.62,0.,1.)*smoothstep(.3,.66,flank)*(1.-blaze);
   }else if(mark<7.5){
     float face=smoothstep(1.16,2.1,p.z-.40*abs(p.x)-.16*smoothstep(.95,1.3,p.y));
     float ear=spot(vec3(abs(p.x)-.55,p.y-1.36,p.z-1.06),vec3(.23,.27,.23));
     return mix(col,cDark,min(1.,.95*pow(face,1.4)+.5*ear+.75*smoothstep(1.42,2.,-p.z)));
   }else{
     float star=spot(vec3(p.x+.02,p.y-1.3,p.z-1.44),vec3(.1,.17,.11));
     k=smoothstep(.12,1.3,flank)*(1.-smoothstep(.13,.53,star));
   }
   vec3 alb=mix(ivory,col,k);
   return mix(alb,mix(alb,vec3(.93,.76,.70),.6),muzzle);
 }
 vec3 pigmentation(vec3 p){
   float flank=p.y+.036*sin(p.x*6.+p.z*.9)+.013*sin(p.z*17.-p.x*8.);
   float hood=smoothstep(-.26,-.04,p.z+.113*cos(p.x*4.5)+.028*sin(18.*flank)+.19*(flank-.81));
   float stripe=smoothstep(1.62,1.79,flank-.24*abs(p.x))*smoothstep(-1.8,-1.1,p.z);
   float bib=smoothstep(.23,.54,flank+.22*abs(p.x)-.1*smoothstep(.87,1.59,p.z));
   float grey=max(hood,stripe)*bib;
   vec3 ivory=vec3(1.01,.987,.938);
   vec3 alb=mix(ivory,vec3(.406,.398,.407),grey);
   if(pet>.5)alb=mix(ivory,vec3(.939,.698,.476),smoothstep(.24,.62,flank));
   if(pet>1.5)alb=mix(ivory,vec3(.24,.212,.208),smoothstep(.23,.50,flank+.41*abs(p.x)+.32*(1.-smoothstep(.4,1.5,p.z))));
   float nz=p.z+(ham()?.165:0.);
   float muzzle=smoothstep(1.65,2.14,nz)*.72;
   alb=mix(alb,pet>1.5?vec3(.6,.453,.42):vec3(.87,.74,.701),muzzle);
   if(pet>1.5&&pet<2.5){
     float star=spot(vec3(p.x+.026,p.y-1.335,p.z-1.422),vec3(.086,.168,.103));
     alb=mix(alb,ivory,smoothstep(.13,.53,star));
     alb+=vec3(.062,.053,.052);
   }
   if(pet>2.5&&pet<3.5){
     float blaze=abs(p.x+.034*sin(p.z*9.))-.15+.063*sin(6.*p.z);
     float mask=smoothstep(.6,1.44,p.z)*(1.-smoothstep(-.038,.037,blaze));
     alb=mix(vec3(.72,.438,.291),ivory,max(mask,1.-smoothstep(.34,.714,flank)));
   }
   if(pet>3.5&&pet<4.5){
     float point=smoothstep(1.49,2.116,p.z-.34*abs(p.x));
     float shade=spot(vec3(abs(p.x)-.58,p.y-1.35,p.z-1.06),vec3(.279,.34,.28));
     alb=mix(vec3(1.,.927,.8),vec3(.432,.311,.277),min(1.,.95*point+.55*shade+.46*smoothstep(1.31,2.02,-p.z)));
   }
   if(pet>4.5&&pet<5.5){ // 暹罗：鼻、耳、脚、尾根颜色深，身子奶咖
     float face=smoothstep(1.16,2.1,p.z-.40*abs(p.x)-.16*smoothstep(.95,1.3,p.y)+.05*sin(p.x*9.)*sin(p.y*11.));
     float ear=spot(vec3(abs(p.x)-.55,p.y-1.36,p.z-1.06),vec3(.23,.27,.23));
     float rump=smoothstep(1.42,2.0,-p.z+.05*sin(p.x*9.));
     vec3 body=mix(vec3(1.03,.965,.862),vec3(.93,.80,.645),smoothstep(.75,1.8,flank));
     float point=min(1.,.95*pow(face,1.5)+.55*ear+.8*rump);
     alb=mix(body,mix(vec3(.74,.55,.41),vec3(.40,.272,.215),smoothstep(.25,.95,point)),smoothstep(0.,.72,point));
   }
   if(pet>5.5&&pet<6.5)alb=mix(mix(vec3(.72,.73,.745),vec3(.468,.483,.516),smoothstep(.12,.66,flank)),vec3(.63,.6,.6),.55*muzzle);
   if(pet>6.5&&pet<7.5)alb=mix(vec3(1.02,.995,.96),vec3(1.0,.87,.82),.55*muzzle);
   if(pet>7.5&&pet<8.5){
     float tick=.5+.5*sin(p.x*83.+7.*sin(p.z*41.))*sin(p.z*97.+5.*sin(p.y*37.));
     alb=mix(vec3(.80,.72,.61),mix(vec3(.37,.275,.19),vec3(.72,.55,.355),tick),smoothstep(.2,.58,flank));
     alb=mix(alb,vec3(.62,.5,.4),muzzle*.6);
   }
   if(mark>.5)alb=chosen(p,flank,hood,stripe,bib,muzzle);
   if(ham()){
     float cheek=smoothstep(.76,1.12,p.z)*(1.-smoothstep(.62,1.,flank+.16*smoothstep(1.35,1.8,p.z)));
     float moon=exp(-square((p.z-.80-.16*square(p.y-.75))/.17))*smoothstep(.3,.7,flank)*(1.-smoothstep(.86,1.26,flank));
     float spine=1.-smoothstep(.05,.13,abs(p.x+.02*sin(p.z*11.)));
     float top=smoothstep(1.1,1.4,p.y)*(1.-smoothstep(1.28,1.52,p.z));
     if(pet<9.5){
       alb=mix(ivory,mix(vec3(.95,.70,.43),vec3(.86,.555,.30),smoothstep(.7,1.6,p.y)),smoothstep(.36,.68,flank+.05*sin(p.z*5.)));
       alb=mix(alb,ivory,.95*cheek); alb=mix(alb,vec3(.50,.31,.19),.5*moon);
       alb=mix(alb,ivory,.5*spot(vec3(abs(p.x)-.3,p.y-1.2,p.z-1.6),vec3(.19,.14,.2)));
     }else if(pet<10.5){
       float frost=.5+.5*sin(p.x*61.+5.*sin(p.z*33.))*sin(p.z*47.+4.*sin(p.x*29.));
       alb=mix(vec3(1.02,.995,.955),vec3(.70,.675,.665),.34*smoothstep(1.05,1.75,p.y)*(.45+.55*frost)+.5*spine*top);
     }else{
       float edge=.74+.17*sin(p.z*3.4+.8);
       alb=mix(ivory,vec3(.60,.545,.505),smoothstep(edge-.07,edge+.09,flank));
       alb=mix(alb,ivory,.85*cheek); alb=mix(alb,vec3(.235,.2,.185),.92*spine*top);
     }
     alb=mix(alb,vec3(1.02,.9,.85),.4*muzzle);
   }
   vec3 eyeAt=ham()?vec3(.555,1.01,1.5):vec3(.435,1.01,1.618);
   float eyes=spot(vec3(abs(p.x),p.y,p.z)-eyeAt,vec3(.165,.16,.166));
   float ears=spot(vec3(abs(p.x)-.575,p.y-1.23,p.z-1.01),vec3(.185,.2,.207));
   float d=length(vec3(p.x,(p.y-.63)*1.14,nz-2.08));
   alb*=1.-(ham()?.14:pet>4.5&&pet<5.5?.1:.24)*smoothstep(.195,.29,d)*(1.-smoothstep(.29,.51,d));
   return alb*(1.-.39*eyes-.44*ears-.1*spot(vec3(abs(p.x)-.79,p.y-.42,p.z-.98),vec3(.16,.38,.52)));
 }
 vec3 shade(vec3 albedo,vec3 norm,vec3 world,float fuzz){
   vec3 sun=normalize(vec3(-.67,.81,-.18));
   vec3 view=normalize(cameraPosition-world);
   float ao=smoothstep(-.17,.53,world.y);
   float key=dot(norm,sun);
   float rim=pow(max(0.,1.-abs(dot(norm,view))),3.);
   vec3 light=vec3(.804,.769,.738)+vec3(.249,.242,.221)*key+vec3(.114,.11,.105)*norm.z;
   vec3 silk=vec3(1.,.906,.744)*(.27*rim*max(0.,key+.46)+.064*pow(max(0.,key),5.));
   vec3 coat=albedo*light+silk*fuzz*.76;
   if(satin>.5){
     float glow=pow(max(0.,dot(norm,normalize(sun+view))),12.);
     coat+=vec3(.27,.258,.245)*glow*fuzz;
   }
   coat*=.69+.31*ao;
   return min(coat,vec3(1.04,1.012,.98))*mix(vec3(1.),vec3(.89,.752,.659)+vec3(.13,.069,.01)*key,night);
 }
`;
export const FLAT_FRAG = `varying vec3 colorOut;
 void main(){ gl_FragColor=vec4(colorOut,1.); }`;
export const SKIN_VERT =
  COMMON_GLSL +
  `
 varying vec3 vPos;
 void main(){
   vec3 p=position,norm0=normalize(normal); float w=neck(p.z);
   vec3 n=bend(normalize(mix(normal,mat3(head)*normal,w)),lifted(p.z));
   vec3 pt=grow(p,n,w);
   n=settle(p,norm0,n,pt);
   vec3 world=(modelMatrix*vec4(pt,1.)).xyz;
   colorOut=shade(pigmentation(p)*(mark>.5&&curly>.5?.99:.91),normalize(mat3(modelMatrix)*n),world,.86)*underPaw(pt);
   vPos=p;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
export const SKIN_FRAG = `varying vec3 vPos;varying vec3 colorOut;
 void main(){
 float r=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 gl_FragColor=vec4(colorOut*(.94+.12*r),1.);
 }`;
export const HAIR_VERT =
  COMMON_GLSL +
  `
 attribute vec3 base,seeds,norm;
 void main(){
   float along=position.y,w=neck(base.z);
   float bow=lifted(base.z);
   vec3 n=bend(normalize(mix(norm,mat3(head)*norm,w)),bow);
   vec3 root=grow(base,n,w);
   n=settle(base,norm,n,root);
   float muzzle=smoothstep(1.01,2.01,base.z);
   float shortHair=1.-.732*muzzle;
   float h=(.039+.082*seeds.y)*shortHair;
   float local=press*exp(-6.1*dot(root-contact,root-contact));
   vec3 guide=vec3(.36*base.x,-.46+base.y*.19,-1.);
   guide.x+=.144*cos(26.*base.y-3.*base.z)+.107*sin(39.*base.z+base.x*17.);
   vec3 dir=normalize(guide-norm*dot(guide,norm)+.002);
   vec3 crossDir=cross(norm,dir);
   dir+=crossDir*((seeds.x-.5)*.732);
   dir=bend(normalize(mix(dir,mat3(head)*dir,w)),bow);
   float into=dot(dir,n); // 毛朝皮里倒的，扳回到贴着皮，不然那一片看着像秃了
   if(stocky())dir=normalize(dir-n*into*.8); else if(into<0.)dir=normalize(dir-n*into);
   vec3 shaft=dir+slide*local*1.32+n*(.34+.39*seeds.z-.31*local);
   float fold=0.;
   if(curly>.5){
     float phase=base.z*31.+base.x*25.+1.72*sin(17.*base.y+base.x*15.+3.*sin(base.z*5.));
     float turn=sin(phase+1.21*sin(base.y*27.+8.*base.x+2.9*cos(base.z*10.))+1.5*seeds.y);
     fold=turn*(1.-smoothstep(.91,1.51,base.z));
     shaft+=fold*cross(n,dir)*.89+n*(.12+.39*fold);
     h*=.88+.18*fold;
   }
   if(ham()&&pet>9.5)h*=1.2; // 侏儒仓鼠的毛更蓬
   if(satin>.5){
     shaft=.77*shaft+.35*dir-.18*n;
     h*=1.49;
   }
   vec3 world=(modelMatrix*vec4(root,1.)).xyz;
   vec3 tangent=mat3(modelMatrix)*shaft;
   #ifdef CURL
   // A short, tapered hook over the undercoat. Neighbours turn together.
   float turn=along*(4.1+seeds.z*1.52);
   vec3 curlDir=normalize(cross(n,dir)+.0001)*(seeds.z<.42?-1.:1.);
   float radius=(.022+seeds.x*.014)*(1.-.84*local)*(1.-.87*muzzle);
   vec3 bend=curlDir*(1.-cos(turn))+dir*sin(turn);
   world+=mat3(modelMatrix)*(bend*radius+n*radius*3.6*along);
   tangent=mat3(modelMatrix)*(curlDir*sin(turn)+dir*cos(turn)+n*.71);
   #endif
   vec3 side=normalize(cross(cameraPosition-world,tangent)+.00001);
   float width=(.0039+.00495*seeds.z)*(1.-.43*muzzle)*(1.+abs(fold)*.31);
   #ifdef CURL
   world+=side*position.x*width*1.23;
   #else
   world+=tangent*h*along+side*position.x*width;
   #endif
   vec3 wn=mat3(modelMatrix)*n;
   float noise=(seeds.z-.5)*.39+(seeds.x-.5)*.21+.061*sin(61.*base.x+13.*base.z+3.*sin(18.*base.y));
   float light=mark>.5?smoothstep(.35,.85,dot(pigmentation(base),vec3(.333)))*curly:0.;
   vec3 albedo=pigmentation(base)*(1.+noise*(1.-.5*light)+.105*along+.27*fold*(1.-.6*light));
   #ifdef CURL
   float curlTone=.944+.25*sin(turn+.3)+.186*seeds.y;
   if(mark>.5)curlTone=mix(curlTone,1.06,.6*smoothstep(.35,.85,dot(albedo,vec3(.333)))); // 浅色的卷毛，毛圈的明暗收一收，不然发脏
   albedo*=curlTone;
   #endif
   colorOut=shade(albedo,wn,world,1.1+seeds.y*.31)+vec3(.043,.039,.032)*seeds.y*along;
   colorOut*=(1.-.185*local)*underPaw(root);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
export function createCoat(i, e, table) {
  let t = bodyGeometry(table),
    n = {
      forelegs: {
        value: [],
      },
      head: {
        value: new Matrix4(),
      },
      clock: {
        value: 0,
      },
      breath: {
        value: 0,
      },
      press: {
        value: 0,
      },
      contact: {
        value: new Vector3(),
      },
      slide: {
        value: new Vector3(),
      },
      pet: {
        value: 0,
      },
      night: {
        value: 0,
      },
    };
  n.rear = { value: 0 };
  n.pouch = { value: new Vector2() };
  for (const k of ['mark', 'curly', 'satin', 'wide', 'ticked']) n[k] = { value: 0 };
  for (const k of ['cTop', 'cLow', 'cBelly', 'cDark']) n[k] = { value: new Vector3(1, 1, 1) };
  n.flecks = { value: Array.from({ length: 18 }, () => new Vector4()) };
  n.back = {
    value: new Vector3(1, 1, 1),
  };
  function s(R, L = FLAT_FRAG) {
    return new ShaderMaterial({
      uniforms: n,
      vertexShader: R,
      fragmentShader: L,
      side: DoubleSide,
    });
  }
  let r = new Mesh(t, s(SKIN_VERT, SKIN_FRAG));
  i.add(r);
  let a = 9980,
    o = () => ((a = (Math.imul(1664525, a) + 1013904223) >>> 0), a / 4294967296),
    l = t.index.array,
    c = t.attributes.position,
    h = t.attributes.normal,
    u = new Triangle(),
    d = u.a,
    f = u.b,
    g = u.c,
    x = [],
    m = 0;
  for (let R = 0; R < l.length; R += 3)
    (d.fromBufferAttribute(c, l[R]),
      f.fromBufferAttribute(c, l[R + 1]),
      g.fromBufferAttribute(c, l[R + 2]),
      (m += u.getArea()),
      x.push(m));
  let p = [],
    T = [],
    M = [],
    under = [],
    _ = e ? 81e3 : 152e3,
    E = new InstancedBufferGeometry();
  E.setAttribute('position', new Float32BufferAttribute([-0.6, 0, 0, 0.6, 0, 0, 0, 1, 0], 3));
  for (let R = 0; R < _; R++) {
    let G = function (te) {
        return d
          .fromBufferAttribute(te, l[U])
          .multiplyScalar(O)
          .addScaledVector(f.fromBufferAttribute(te, l[U + 1]), H)
          .addScaledVector(g.fromBufferAttribute(te, l[U + 2]), 1 - O - H);
      },
      L = o() * m,
      F = 0,
      V = x.length - 1;
    for (; F < V;) {
      let te = (F + V) >> 1;
      x[te] < L ? (F = te + 1) : (V = te);
    }
    let U = F * 3,
      O = o(),
      H = o();
    O + H > 1 && ((O = 1 - O), (H = 1 - H));
    let ne = G(c);
    ne.y < 0.09 ? under.push([...ne, ...G(h).normalize()]) : (p.push(...ne), T.push(...G(h).normalize()), M.push(o(), o(), o()));
  }
  // 肚皮朝地，平时不画；站起来、蹦起来露出来了才补上
  const topCount = p.length / 3;
  for (const k of under) (p.push(k[0], k[1], k[2]), T.push(k[3], k[4], k[5]), M.push(o(), o(), o()));
  for (let [R, L] of Object.entries({
    base: p,
    norm: T,
    seeds: M,
  }))
    E.setAttribute(R, new InstancedBufferAttribute(new Float32Array(L), 3));
  E.instanceCount = topCount;
  let S = new Mesh(E, s(HAIR_VERT));
  ((S.frustumCulled = !1), i.add(S));
  let C = new InstancedBufferGeometry(),
    P = [],
    v = [];
  for (let R = 0; R < 5; R++) {
    let L = R * 2,
      F = R / 5,
      V = 0.6 - 0.39 * F;
    (P.push(-V, F, 0, V, F, 0), v.push(L, L + 1, L + 2), R < 4 && v.push(L + 2, L + 1, L + 3));
  }
  (P.push(0, 1, 0), C.setIndex(v), C.setAttribute('position', new Float32BufferAttribute(P, 3)));
  for (let R of ['base', 'norm', 'seeds']) C.setAttribute(R, E.attributes[R]);
  let b = new Mesh(
    C,
    s(
      `#define CURL
` + HAIR_VERT,
    ),
  );
  return (
    (b.visible = !1),
    (b.frustumCulled = !1),
    i.add(b),
    {
      root: r,
      uniforms: n,
      geometry: E,
      full: topCount,
      share: 1,
      belly(show) {
        const want = show ? topCount + under.length : Math.floor(topCount * this.share);
        if (want !== E.instanceCount) ((E.instanceCount = want), this.update());
      },
      update() {
        ((b.visible = n.curly.value === 1), (C.instanceCount = Math.floor(E.instanceCount * 0.207)));
      },
    }
  );
}
