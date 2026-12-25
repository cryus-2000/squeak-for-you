// 开门前的那幅画：小鼠叼着瓜子沿桌边回窝。图都是游戏里的模型渲出来的，放在 src/road/，build.cjs 把这一段嵌进页面，排在大脚本前头。
// 尺寸都按“一格”算（样式里的 --u，屏幕大一格就大；模型里的 1 是 60 格），样子在 css/road.css，怎么走在 loading.js
// 小鼠拆成两张：body 是上半身（走路、闻、抬头、眨眼、转身两张、背过去），legs 是腿和下巴（走一圈 12 张、进门 6 张、低头抬头 4 张）。上半身走起来只换腿，身子一步歪一点点，这样图能大能清楚，又不占地方
const fs = require('fs'), path = require('path');
const pic = (n) => `data:image/webp;base64,${fs.readFileSync(path.join(__dirname, 'road', n + '.webp')).toString('base64')}`;
const img = (n, c = 'r-' + n) => `<img class="${c}" src="${pic(n)}" alt="">`;
module.exports = `<div id="road" role="progressbar" aria-label="打开的进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="r-far"><i class="r-sun"></i><div class="r-string">${img('string', 'r-flags')}</div><i class="r-wood" style="background-image:url(${pic('table')})"></i><i class="r-cloth" style="background-image:url(${pic('cloth')})"></i>${img('jar')}${img('seed', 'r-seed')}${img('seed', 'r-seed r-s2')}<i class="r-shade"></i>${img('house')}</div><i class="r-lamp"></i><div class="r-trail"><i></i></div><div class="r-rat"><i></i><div class="r-top">${img('body')}</div><div class="r-low">${img('legs')}</div></div></div>`;
