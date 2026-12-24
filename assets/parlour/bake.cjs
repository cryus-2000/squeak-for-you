// 烘焙背后那间屋子：node assets/parlour/bake.cjs [遍数]，写出 assets/parlour.webp。要 esbuild、three、playwright（NODE_PATH 指过去）
// 1536×1536 四行：天光、太阳光、夜里的灯光、第四行左边半幅是玻璃在哪儿，下面两小张是窗外（平常、雪天），右边三小张是从上往下看的地板（天光、太阳、灯）。都按平方根存
const fs = require('fs'), path = require('path'), esbuild = require('esbuild'), { chromium } = require('playwright');
const here = (f) => path.join(__dirname, f), N = +process.argv[2] || 420;
const js = esbuild.buildSync({ stdin: { contents: `import {bake,outside} from './scene.js'; window.go=async(N)=>{
  const W=1536,H=384,L=await bake(W,H,N,.95),c=document.createElement('canvas');c.width=c.height=W;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,W,W);const top={};{ // 玻璃四周漫开的一圈光，存在绿色里
    const b=L.pane,h=new Float32Array(W*H);for(let i=0;i<W*H;i++)h[i]=b[i*4];const pass=(n,m,sn,sm,r)=>{const t=new Float32Array(n);for(let j=0;j<m;j++){let v=0;for(let i=-r;i<=r;i++)v+=h[Math.max(0,Math.min(n-1,i))*sn+j*sm];for(let i=0;i<n;i++){t[i]=v/(2*r+1);v+=h[Math.min(n-1,i+r+1)*sn+j*sm]-h[Math.max(0,i-r)*sn+j*sm];}for(let i=0;i<n;i++)h[i*sn+j*sm]=t[i];}};for(let k=0;k<3;k++){pass(W,H,1,W,24);pass(H,W,W,1,24);}for(let i=0;i<W*H;i++){b[i*4+1]=h[i];b[i*4+2]=0;}}
  ['sky','sun','night','pane','sky2','sun2','night2'].forEach((k,r)=>{const two=r>3,W=two?384:1536,H=two?192:384,b=L[k],im=g.createImageData(W,H);let m=0,s=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4;for(let q=0;q<3;q++){const v=b[i+q]/GAIN[k.replace('2','')];m=Math.max(m,v);s+=v;im.data[j+q]=Math.round(255*Math.sqrt(Math.min(1,Math.max(0,v))));}im.data[j+3]=255;}top[k]=[m.toFixed(2),(s/W/H/3).toFixed(3)];
    if(two)g.putImageData(im,768+(r-4)%2*384,3*384+(r>5)*192);else if(k!=='pane')g.putImageData(im,0,r*H);else{const t=document.createElement('canvas');t.width=W;t.height=H;t.getContext('2d').putImageData(im,0,0);g.imageSmoothingQuality='high';g.drawImage(t,0,3*H,W/2,H/2);}});
  ['green','snow'].forEach((k,i)=>g.drawImage(outside(k,192),i*192,3*H+192));
  return [top,c.toDataURL('image/png')]};const GAIN={sky:.42,sun:.7,night:.7,pane:1};`, resolveDir: __dirname, loader: 'js' }, bundle: true, write: false, format: 'iife', nodePaths: (process.env.NODE_PATH || '').split(path.delimiter), logLevel: 'error' }).outputFiles[0].text;
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage(); p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 600))); p.on('pageerror', (e) => console.log(e.stack));
  try { await p.setContent('<body></body>'); await p.addScriptTag({ content: js }); const t = Date.now(), [top, png] = await p.evaluate((n) => window.go(n), N); console.log(JSON.stringify(top), Date.now() - t, 'ms');
    // webp 由浏览器自己压
    const q = await p.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9); }, png);
    fs.writeFileSync(here('../parlour.webp'), Buffer.from(q.split(',')[1], 'base64')); if (process.env.PNG) fs.writeFileSync(process.env.PNG, Buffer.from(png.split(',')[1], 'base64')); console.log('parlour.webp', (fs.statSync(here('../parlour.webp')).size / 1024).toFixed(0), 'KB'); } finally { await b.close(); }
})();
