# 声音来源

游戏里没有合成音，全部裁自下面 13 段真实录音。原始录音不在仓库里，按链接可以在来源页找到。

所有录音都做过改动：裁切、滤掉低频和部分高频、淡入淡出、调整响度，再压成 mp3。各自另外的处理写在表里。
裁切的具体起止时间在 `cut.cjs` 里。

## 需要署名的录音

| 标题 | 作者 | 许可 | 来源 | 用在哪 | 改动 |
| --- | --- | --- | --- | --- | --- |
| Wood Shavings Crackling and Handling | Sabacky | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://freesound.org/people/Sabacky/sounds/824747/ | `rustle1-4` 钻垫料，`dig1-6` 刨垫料，`pour1-2` 倒粮，`paper1-2` 扯纸巾 | 裁成 14 小段（trimmed），转单声道，滤波，调响度 |
| wooden object set on table 6 | youandbiscuitme | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | https://freesound.org/people/youandbiscuitme/sounds/258249/ | `place1-2` 放下家具，放慢后也当小秤的声音，`coin1-2` 瓜子入账 | 裁掉头尾（trimmed），滤低频，调响度，变速；入账那两声升高了音调 |

## 公有领域和 CC0

CC0 的说明见 https://creativecommons.org/publicdomain/zero/1.0/

| 标题 | 作者 | 许可 | 来源 | 用在哪 | 改动 |
| --- | --- | --- | --- | --- | --- |
| ratSqueak.wav | Zabuhailo | CC0 | https://freesound.org/people/Zabuhailo/sounds/143125/ | `squeak1-8` 大鼠叫声 | 裁成 8 声（trimmed），滤掉 1.1 kHz 以下的底噪 |
| ratty squeaks.wav | Reitanna | CC0 | https://freesound.org/people/Reitanna/sounds/217767/ | `squeak9-14` 大鼠叫声，录的是两只宠物大鼠 | 裁成 6 声（trimmed） |
| rat gnawing a rusk.wav | Zabuhailo | CC0 | https://freesound.org/people/Zabuhailo/sounds/143250/ | `gnaw1-5` 啃东西，`brux1-3` 磨牙，`crunch1-7` 大鼠嚼 | 裁成 15 段（trimmed），压低间隙里的底噪，磨牙另外滤暗 |
| hamster Squeak， animal sound ， | lusania | CC0 | https://freesound.org/people/lusania/sounds/815243/ | `chirp1-3` 仓鼠叫声 | 录音里只有一声够清楚，裁出 3 个变体（trimmed）：原样、放慢滤暗、只留后半声 |
| Hamster Eating Crunchy Bread | karinalarasart | CC0 | https://freesound.org/people/karinalarasart/sounds/541222/ | `nibble1-6` 仓鼠嚼 | 裁成 6 段（trimmed），滤掉 2.1 kHz 以下的嗡声，压低底噪 |
| hamster.wav | ondrosik | CC0 | https://freesound.org/people/ondrosik/sounds/122112/ | `wheel1` 跑轮，录的就是仓鼠跑轮子 | 裁 6.05 秒（trimmed），首尾交叉淡化成循环 |
| Soft Fabric Rustle 2 | IENBA | CC0 | https://freesound.org/people/IENBA/sounds/850704/ | `fur1-5` 摸毛，`paper3-4` 扯纸巾 | 裁成 7 段（trimmed），摸毛的滤暗 |
| 26.07.27- Cat drinking water | Valerie-Vivegnis | CC0 | https://freesound.org/people/Valerie-Vivegnis/sounds/865411/ | `lap1-4` 舔水 | 裁成 4 段（trimmed），轻度降噪 |
| Australia Day Room Tone | DeppStudios1977 | CC0 | https://freesound.org/people/DeppStudios1977/sounds/790707/ | `day.mp3` 白天窗外 | 取 66 秒之后的 50.45 秒（trimmed），滤低频，提响，首尾交叉淡化成循环 |
| Ambiance_Nature_Night_Cricket_Calm_Loop_Stereo.wav | Nox_Sound | CC0 | https://freesound.org/people/Nox_Sound/sounds/637083/ | `night.mp3` 夜里窗外 | 取 50.01 秒（trimmed），滤低频，提响，首尾交叉淡化成循环 |
| Gymnopédie No. 1（Erik Satie） | 演奏 Robin Alciatore，Musopen | 公有领域 | https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg | `satie.mp3` 背景音乐，`bell1-2` 小铃铛 | 去掉开头空白、结尾淡出（trimmed）；铃铛是其中两个高音，滤掉低音并升高八度 |

## 替代的声音

这几种没有找到对应的录音，用的是最接近的真实录音：

- 小铃铛：钢琴曲里的单个高音，升高八度
- 瓜子入账：木头碰桌面，升高音调，像瓜子落进木罐
- 扯纸巾：拨木屑和揉布料的沙沙声
- 倒粮：手拨木屑
- 小秤：木头放在桌上，放慢
- 磨牙：和大鼠啃东西是同一段录音，滤暗、放轻
- 舔水：录的是猫喝水，小个子放快一点

下载过但没有用上的：219140（Reitanna，CC0）和 541229（karinalarasart，CC0，太轻，底噪盖过了内容）。
