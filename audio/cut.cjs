// 从原始录音里裁出 audio/ 下的全部声音，并生成 clips.js。平时打包用不到，只有想换片段时才跑。
// 每一行：[录音编号, 起点秒, 长度秒, 滤波, 淡入, 淡出]
const fs=require('fs'),cp=require('child_process'),path=require('path');
const FF = process.argv[2], SND = process.argv[3], OUT = __dirname;
if (!FF || !SND) { console.log('用法：node audio/cut.cjs <ffmpeg 路径> <原始录音文件夹>'); process.exit(1); }
const ff=(a,inp)=>{const r=cp.spawnSync(FF,['-hide_banner','-nostdin','-v','error','-y',...a],{input:inp,maxBuffer:1<<29});if(r.status)throw Error(r.stderr+'');return r.stdout};
const load=(id,s,d,af,sr,ch)=>{const b=ff(['-i',`${SND}/${id}.mp3`,'-af',`atrim=${s}:${s+d},asetpts=PTS-STARTPTS${af?','+af:''}`,'-ac',''+ch,'-ar',''+sr,'-f','f32le','-']);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+(b.length>>2<<2)))};
const enc=(x,sr,ch,out,q)=>ff(['-f','f32le','-ar',''+sr,'-ac',''+ch,'-i','pipe:0','-map_metadata','-1','-id3v2_version','0','-c:a','libmp3lame',...q,out],Buffer.from(x.buffer,x.byteOffset,x.byteLength));
// K-ish weighting, then loudest 100 ms
const lvl=(x,sr)=>{let lp=0,hp=0,p=0;const a=Math.exp(-2*Math.PI*1500/sr),b=Math.exp(-2*Math.PI*80/sr),W=sr*.1|0,y=new Float32Array(x.length);for(let i=0;i<x.length;i++){lp=a*lp+(1-a)*x[i];const s=x[i]*1.58-.58*lp;hp=b*(hp+s-p);p=s;y[i]=hp*hp}let s=0,m=0;for(let i=0;i<y.length;i++){s+=y[i];if(i>=W)s-=y[i-W];if(s>m)m=s}return 10*Math.log10(m/W+1e-12)};
const SR=32000;
// name: [kind list of [id,start,dur,filters,fadeIn,fadeOut]]
const hp=f=>`highpass=f=${f},highpass=f=${f}`;
const C={
 squeak:[[5.70,.17],[6.29,.27],[6.84,.28],[7.34,.27],[7.82,.30],[8.49,.26],[9.32,.30],[9.77,.29]].map(a=>['143125',...a,hp(1100)+',lowpass=f=12000',.012,.035])
  // 217767 也是大鼠（两只宠物鼠），嗓子比 143125 低一点
  .concat([[.15,.30],[2.66,.33],[6.36,.22],[7.21,.21],[8.13,.29],[12.19,.24]].map(a=>['217767',...a,hp(1000)+',lowpass=f=9000',.012,.04])),
 // 仓鼠只有这一声是干净的，变体靠放慢、滤暗和只取后半声
 chirp:[['815243',2.262,.135,hp(500)+',lowpass=f=9500',.004,.05],['815243',2.262,.15,hp(500)+',lowpass=f=7000,asetrate=39690,aresample=44100',.004,.06],['815243',2.292,.1,hp(500)+',lowpass=f=8000',.008,.05]],
 brux:[[12.06,1.95],[3.52,2.05],[8.92,2.05]].map(a=>['143250',...a,hp(500)+',lowpass=f=4200,lowpass=f=6000',.04,.12]),
 gnaw:[[4.00,1.2],[9.32,1.24],[12.98,1.14],[3.54,.88],[10.05,.92]].map(a=>['143250',...a,hp(600)+',lowpass=f=11000',.02,.08]),
 crunch:[[1.34,.42],[1.76,.27],[2.07,.27],[2.50,.24],[8.70,.36],[11.26,.42],[14.47,.55]].map(a=>['143250',...a,hp(350)+',lowpass=f=9000',.008,.06]),
 // 仓鼠啃脆面包。1.4 kHz 上有一道嗡声，从它上面切
 nibble:[[3.10,.44],[6.37,.46],[8.00,.29],[11.19,.29],[15.58,.15],[18.69,.31]].map(a=>['541222',...a,hp(2100)+',lowpass=f=10000',.01,.07]),
 lap:[[7.84,1.0],[9.10,1.05],[10.80,1.0],[12.14,.68]].map(a=>['865411',...a,hp(600)+',afftdn=nr=14:nf=-50,lowpass=f=9000',.04,.1]),
 rustle:[[22.0,1.1],[25.75,1.1],[27.5,1.1],[29.6,1.0]].map(a=>['824747',...a,hp(300)+',lowpass=f=9500',.12,.35]),
 fur:[[2.35,.65],[4.15,.65],[4.75,.75],[7.1,.45],[7.58,.6]].map(a=>['850704',...a,hp(350)+',lowpass=f=6500',.12,.18]),
 paper:[['824747',14.0,.68,hp(1100)+',lowpass=f=12000',.04,.14],['824747',12.84,.56,hp(1100)+',lowpass=f=12000',.04,.14],['850704',4.22,.54,hp(800)+',lowpass=f=11000',.05,.14],['850704',.68,.46,hp(800)+',lowpass=f=11000',.05,.12]],
 dig:[37.09,37.90,39.17,41.19,43.03,44.22].map(t=>['824747',t-.13,.44,hp(180)+',lowpass=f=5000',.06,.2]),
 pour:[[50.1,1.7],[54.7,1.7]].map(a=>['824747',...a,hp(400)+',lowpass=f=12000',.12,.7]),
 place:[['258249',.055,.85,hp(90),.004,.3],['258249',.055,.16,hp(90),.004,.09]],
 // 一颗瓜子落进木罐：木头那一下提高
 coin:[['258249',.055,.2,hp(120)+',asetrate=76800,aresample=48000',.003,.08],['258249',.055,.18,hp(120)+',asetrate=88800,aresample=48000',.003,.08]],
 bell:[['satie',40.66,.74,hp(620)+',asetrate=88200,aresample=44100',.004,.2],['satie',158.51,.72,hp(650)+',asetrate=88200,aresample=44100',.004,.2]],
};
const names={},boost={},rep=[];let raw=0,sec=0;fs.rmSync(OUT+'/clips',{recursive:true,force:true});fs.mkdirSync(OUT+'/clips',{recursive:true});
for(const k in C){names[k]=[];C[k].forEach(([id,s,d,af,fi,fo],n)=>{
 // extra 60 ms before for filter settling, cut again afterwards
 const pre=Math.min(.06,s),q=/asetrate=(\d+),aresample=(\d+)/.exec(af),fast=q?q[1]/q[2]:1;let x=load(id,s-pre,d+pre,af,SR,1);x=x.slice(Math.round(pre/fast*SR));
 let m=0;for(const v of x)m+=v;m/=x.length;const a=fi*SR|0,b=Math.min(fo,x.length/SR/2)*SR|0;
 for(let i=0;i<x.length;i++){let g=1;if(i<a)g=.5-.5*Math.cos(Math.PI*i/a);if(x.length-1-i<b)g*=.5-.5*Math.cos(Math.PI*(x.length-1-i)/b);x[i]=(x[i]-m)*g}
 if(['lap','nibble','gnaw','brux'].includes(k)){const h=SR/200|0,e=[];for(let i=0;i<x.length;i+=h){let q=0;for(let j=i;j<i+h&&j<x.length;j++)q+=x[j]*x[j];e.push(Math.sqrt(q/h))}const fl=[...e].sort((p,q)=>p-q)[e.length*.35|0]*2.2;let g=.2;const G=e.map((_,i)=>{const w=Math.max(.2,Math.min(1,Math.max(e[i],e[i+1]||0)/fl));g=w>g?w:g+(w-g)*.16;return g});for(let i=0;i<x.length;i++){const p=i/h,j=p|0;x[i]*=G[j]+((G[j+1]??G[j])-G[j])*(p-j)}}
 let L=lvl(x,SR),pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));let g=10**((-19-L)/20);const lim=.7;let over=20*Math.log10(pk*g/lim);if(over>3)g*=10**((3-over)/20);
 let p2=0;for(let i=0;i<x.length;i++){let v=x[i]*g,u=Math.abs(v);if(u>.5)u=.5+.25*Math.tanh((u-.5)/.25);x[i]=Math.sign(v)*u;p2=Math.max(p2,u)}
 const f=k+(n+1)+'.mp3';enc(x,SR,1,OUT+'/clips/'+f,['squeak','chirp','bell','place','coin'].includes(k)?['-q:a','4']:['-b:a','56k']);const z=fs.statSync(OUT+'/clips/'+f).size;raw+=z;sec+=x.length/SR;names[k].push(f);(boost[k]??=[]).push(+Math.min(2,10**((-19-lvl(x,SR))/20)).toFixed(2));
 rep.push([f,id,s,d,'gain',(20*Math.log10(g)).toFixed(1),'lvl',lvl(x,SR).toFixed(1),'pk',(20*Math.log10(p2)).toFixed(1),z].join(' '))})}
// loops: [id,start,len,xfade,filters,sr,ch,target rms dB,quality,search]
const P=.25;
function loop(name,id,s,L,X,af,sr,ch,tgt,q,search,out){
 const tot=L+X+search,x=load(id,s-.2,tot+.2+.1,af,sr,ch).slice(Math.round(.2*sr)*ch),nx=Math.round(X*sr),step=sr/100;let best=[-9,L];
 const mono=new Float32Array(x.length/ch);for(let i=0;i<mono.length;i++){for(let c=0;c<ch;c++)mono[i]+=x[i*ch+c]/ch}
 // choose the loop length (10 ms grid) whose envelope matches best at the join
 const env=[];for(let i=0;i+step/2<=mono.length;i+=step/2){let r=0;for(let k=0;k<step/2;k++)r+=mono[i+k]**2;env.push(Math.log(r+1e-9))}
 const xe=nx/(step/2)|0;const corr=(a,b,n,g)=>{let ma=0,mb=0;for(let i=0;i<n;i++){ma+=g[a+i];mb+=g[b+i]}ma/=n;mb/=n;let u=0,v=0,w=0;for(let i=0;i<n;i++){const p=g[a+i]-ma,q=g[b+i]-mb;u+=p*q;v+=p*p;w+=q*q}return u/Math.sqrt(v*w+1e-12)};
 for(let l=0;l<=Math.round(search*100);l++){const n=Math.round(L*100)+l,r=corr(0,n*2,xe,env);if(r>best[0])best=[r,n/100]}
 const N=Math.round(best[1]*sr),rho=corr(0,N,nx,mono),y=new Float32Array(N*ch);
 for(let i=0;i<N;i++)for(let c=0;c<ch;c++){let v=x[i*ch+c];if(i<nx){const t=.5-.5*Math.cos(Math.PI*i/nx),n=Math.sqrt(t*t+(1-t)*(1-t)+2*rho*t*(1-t));v=(v*t+x[(N+i)*ch+c]*(1-t))/n}y[i*ch+c]=v}
 let r=0;for(const v of y)r+=v*v;const g=10**(tgt/20)/Math.sqrt(r/y.length);let pk=0;for(let i=0;i<y.length;i++){y[i]*=g;pk=Math.max(pk,Math.abs(y[i]))}if(pk>.9)for(let i=0;i<y.length;i++)y[i]*=.9/pk;
 const p=Math.round(P*sr)*ch,z=new Float32Array(y.length+2*p);z.set(y.subarray(y.length-p),0);z.set(y,p);z.set(y.subarray(0,p),p+y.length);
 enc(z,sr,ch,out,q);const sz=fs.statSync(out).size;rep.push(`${name} loop ${best[1]}s envcorr ${best[0].toFixed(2)} rho ${rho.toFixed(3)} peak ${(20*Math.log10(Math.min(.9,pk))).toFixed(1)} size ${sz}`);return[best[1],sz]}
const [wl,wz]=loop('wheel','122112',99.0,5.6,.35,hp(120)+',lowpass=f=6500',SR,1,-24,['-b:a','56k'],1.2,OUT+'/clips/wheel1.mp3');raw+=wz;
const LQ=['-b:a','96k','-joint_stereo','1'];
const [dl]=loop('day','790707',66,50,2.5,hp(260)+',lowpass=f=11000',32000,2,-34,LQ,.5,OUT+'/day.mp3');
const [nl]=loop('night','637083',2,50,2.5,hp(160)+',lowpass=f=11000',32000,2,-32,LQ,3,OUT+'/night.mp3');
{let x=load('satie',2.1,181.5,'highpass=f=30',44100,2);const a=.03*44100|0,b=2.5*44100|0,n=x.length/2;let pk=0;for(let i=0;i<n;i++)for(let c=0;c<2;c++){let g=1;if(i<a)g=i/a;if(n-1-i<b)g*=.5-.5*Math.cos(Math.PI*(n-1-i)/b);x[i*2+c]*=g;pk=Math.max(pk,Math.abs(x[i*2+c]))}const g=.79/pk;for(let i=0;i<x.length;i++)x[i]*=g;enc(x,44100,2,OUT+'/satie.mp3',['-b:a','112k','-joint_stereo','1']);rep.push('satie gain '+(20*Math.log10(g)).toFixed(1)+' '+fs.statSync(OUT+'/satie.mp3').size)}
let js='// 由录音裁切脚本生成：每种声音的几个变体，esbuild 会把它们内联成 data URL。来源见 CREDITS.md\n',v=0,body='';names.wheel=['wheel1.mp3'];
for(const k in names)body+=`  ${k}: [${names[k].map(f=>{js+=`import c${v} from './clips/${f}';\n`;return'c'+v++}).join(', ')}],\n`;
js+=`\nexport const CLIPS = {\n${body}};\n// 尖声多的片段峰值先到顶，响度差的这点在播放时补回来\nexport const BOOST = ${JSON.stringify(boost).replace(/"/g,'').replace(/([:,])/g,'$1 ').replace(/(\d), (?=\d)/g,'$1, ')};\n// 循环录音首尾各多带了 ${P} 秒，从任意 0.05～${(2*P-.05).toFixed(2)} 秒处起循环 loop 秒都是接得上的\nexport const LOOP = { wheel: ${wl}, day: ${dl}, night: ${nl} };\nexport const LONG = { day: 'audio/day.mp3', night: 'audio/night.mp3', satie: 'audio/satie.mp3' };\n`;
fs.writeFileSync(OUT+'/clips.js',js);console.log(rep.join('\n'));console.log('clips',v,'raw',raw,'b64',raw*4/3|0,'sec',sec.toFixed(1));
