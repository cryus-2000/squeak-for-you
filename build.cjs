// 把 src/ 打包成单文件 index.html。用法：node build.cjs [--dev]（--dev 不压缩，输出 dev.html）
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const dev = process.argv.includes('--dev');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');

// 环境声和音乐不打进页面，和 index.html 放在一起按相对路径取；少了哪个就只是没那段声音
for (const f of ['day', 'night', 'satie', 'music-day', 'music-night', 'music-car'])
  if (!fs.existsSync(path.join(__dirname, `audio/${f}.mp3`))) console.warn(`缺少 audio/${f}.mp3，页面里会听不到这段`);

const js = esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src/main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2021',
  charset: 'utf8',
  minify: !dev,
  write: false,
  legalComments: 'none',
  loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.ogg': 'dataurl' },
}).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// 各处自己的样式放在 src/css/，按名字接在后面
const more = fs.existsSync(path.join(__dirname, 'src/css')) ? fs.readdirSync(path.join(__dirname, 'src/css')).filter((f) => f.endsWith('.css')).sort().map((f) => read(`src/css/${f}`)).join('\n') : '';
const css = esbuild.transformSync(`${read('src/style.css')}\n${more}`, { loader: 'css', minify: !dev, charset: 'utf8' }).code;
const title = require('./src/title.cjs');
const license = read('node_modules/three/LICENSE').replace(/--/g, '- -');

const html = read('src/page.html')
  .trimEnd()
  .replace('/* STYLE */', () => css)
  .replace('<!-- TITLE -->', () => title)
  .replace('<!-- LICENSE -->', () => `<!-- Three.js\n${license} -->`)
  .replace('/* LOADING */', () => esbuild.buildSync({ entryPoints: [path.join(__dirname, 'src/loading.js')], bundle: true, format: 'iife', minify: true, charset: 'utf8', target: 'es2017', define: { TOTAL: String(js.length) }, write: false }).outputFiles[0].text.trim())
  .replace('/* SCRIPT */', () => js);
const out = dev ? 'dev.html' : 'index.html';
fs.writeFileSync(path.join(__dirname, out), html + '\n');
console.log(`${out} ${(html.length / 1024).toFixed(0)} KB`);
