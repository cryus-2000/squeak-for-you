// 图鉴里的字。都是查过资料的，出处在最后；改之前先对一下出处，别凭印象写。
// 还没来的鼠不能点名：{males} {hams} 按到了的填，带数字的那条是 [要等谁到, 点名的说法, 没到时的说法]

// —— 它们 ——  顺序就是鼠鼠的编号
export const FACTS = [
  { // 0 糯米
    spot: '头和肩膀像戴了块深色头巾，沿着背再拖一条到尾巴，其余是白的。',
    text: [
      '宠物鼠都是褐家鼠这一个种，立耳、飞象耳、卷毛这些只是样子不同，不算不同的品种。',
      '立耳短毛就是最常见的样子，毛短、贴身、有光。糯米这身花色叫头巾鼠。',
      [7, '有人查过实验室的白化鼠，全都带着头巾花的基因，所以年糕那一身白底下，多半也藏着一块头巾。', '有人查过实验室的白化鼠，全都带着头巾花的基因，所以那一身白底下，多半也藏着一块头巾。'],
    ],
  },
  { // 1 花生
    spot: '杏黄色，耳朵不在头顶，在脸两边，像两片小圆扇。',
    text: [
      '耳朵长得低，在脑袋两边往外张，又大又圆。',
      '这种耳朵是隐性遗传，爸妈都得带着才生得出来。最早大约是 1991 年在美国加州北部养出来的。',
      '有人说飞象耳更亲人、更长寿，这个没有证实过。不过花生是真的爱亲近你。',
    ],
  },
  { // 2 黑豆
    spot: '一身黑，毛打着小卷，胡子也弯。',
    text: [
      '卷毛是因为一个管毛发角蛋白的基因变了。带一份，毛就卷；带两份，反而会掉毛。',
      '它的胡子也是弯的，天生就这样。',
      '上了年纪毛可能会变稀。要是突然秃一块，还是去看看。',
    ],
  },
  { // 3 栗子
    spot: '个头明显小一圈，脸中间一道白。',
    text: [
      '它是大鼠，不是小家鼠，也不是没长大。',
      '有一类迷你鼠是生长激素太少才长不大，也有的只是一代代挑小个子养出来的，光看外表分不清。',
      '跑得快是栗子自己的脾气，没有资料说个头小就跑得快。',
    ],
  },
  { // 4 椰奶
    spot: '奶油色，转身的时候毛面会反光。',
    text: [
      '缎毛比普通毛细，看着更长更薄，灯一照就发亮。',
      '胡子常带一点波浪。浅颜色的缎毛会泛一点黄，不是没洗干净。',
      '一天洗八遍脸是椰奶自己的习惯，不过大鼠本来就天天梳毛。',
    ],
  },
  { // 5 可可
    spot: '身子米色，鼻子一团深褐，越靠近屁股颜色越深。',
    text: [
      '暹罗的毛色跟着温度走，身上凉的地方颜色深，所以鼻子、耳朵、爪子和尾巴是深的。',
      '刚生下来是一整只浅奶棕色，换过第一次毛，深色才慢慢出来。',
      '冬天会深一点，夏天淡一点。别为了颜色好看去冻它，着凉会生病。',
    ],
  },
  { // 6 芋圆
    spot: '一身蓝灰，毛像短绒布，眼睛黑，耳朵在脸两边。',
    text: [
      '俄罗斯蓝说的是毛色，跟蓝猫的蓝灰很像。为什么叫俄罗斯，没查到靠得住的说法。',
      '毛短、厚、密，凑近了看有细细的深色小点。',
      '美国的鼠友会 1994 年第一次展出这个颜色。芋圆的耳朵是飞象耳，颜色和耳朵是两回事，可以凑在一只身上。',
    ],
  },
  { // 7 年糕
    spot: '全身白，红眼睛，停下来会左右晃头。',
    text: [
      '白化是身体做不出黑色素，所以毛是白的，眼睛透出红色。',
      '大鼠眼神本来就一般。有人测过，白化的能看清的细节，只有普通大鼠的一半左右。',
      '左右晃头，一般认为是在估远近，近的东西晃得多，远的晃得少。',
      '红眼睛怕强光，窝别放在太亮的地方。',
    ],
  },
  { // 8 麻薯
    spot: '背上棕里带黑点，肚皮银灰，眼睛黑。',
    text: [
      '这是褐家鼠在野外本来的颜色。',
      '单看一根毛，也是一段深一段浅的，合在一起就成了麻麻的暖棕色，再掺些黑色的长毛。',
      '颜色像野鼠，可它是家里养大的宠物鼠。野外的老鼠别捡回来养。',
    ],
  },
  { // 9 布丁
    spot: '三只仓鼠里最大的一只，金橘色，肚皮白。',
    text: [
      '金丝熊是叙利亚仓鼠，也叫黄金仓鼠，不是熊。成年一般一百一到一百四十克，母的比公的大。',
      '两边颊囊装满了，头和肩膀能宽出一倍多。',
      '它一辈子都要自己住，跟别的仓鼠放一起会打架。',
    ],
  },
  { // 10 汤圆
    spot: '一身白，背上一道浅灰线，黑眼睛。',
    text: [
      '银狐和三线是同一种仓鼠，正式名字都叫加卡利亚仓鼠，只是毛色不同。',
      '店里卖的有不少是跟近亲坎贝尔仓鼠混过的，光看毛色说不准。',
      '个子小，野生的也就二十到四十多克，零食要按它的个头给。',
    ],
  },
  { // 11 团子
    spot: '灰褐色，背正中一条黑线，从头顶拉到屁股。',
    text: [
      '三线是加卡利亚仓鼠原本的颜色，背中间一条深线，两边腰上还各有一道。',
      '野外的到了冬天，白天变短，有的会换成一身白毛。家里晚上开灯，多半就不换了。',
      '野外的会挖很深的洞，团子爱挖不是闹脾气。',
    ],
  },
];

// —— 小知识 ——  who: rat 大鼠 / hamster 仓鼠 / both；reveal: 看见了什么就翻开（home 窝里的事，close 抱着时一起做的事，hook 特写里磨牙）
export const HABITS = [
  { key: 'brux', who: 'rat', reveal: { hook: ['brux'] }, title: '咯咯磨牙', when: '抱到跟前摸，听见它磨牙',
    text: '放松的时候，大鼠会轻轻磨门牙，有点像猫打呼噜。疼或者紧张也会磨，要看它整个样子。缩成一团、不吃东西，就不是高兴。' },
  { key: 'boggle', who: 'rat', reveal: { home: ['petted'] }, title: '眼睛一鼓一鼓', when: '在窝里摸大鼠',
    text: '磨牙磨得起劲，眼睛会跟着一鼓一鼓。有块嚼东西的肌肉从眼球后面过，下巴一动，眼睛也动。要是鼓出来收不回去，马上去看兽医。' },
  { key: 'tickle', who: 'rat', reveal: { close: ['tickle'] }, title: '你听不见它笑', when: '给大鼠挠痒痒',
    text: '被挠高兴了，大鼠会发出很尖的叫声，人耳听不到。愿意追着你的手跑，就是还想要。也有不爱被挠的，躲开了就别追。' },
  { key: 'wash', who: 'both', reveal: { close: ['wash'] }, title: '洗脸有顺序', when: '看它洗脸',
    text: '先鼻子，再脸，再到脑袋，最后舔身上，从前往后，差不多每次都这样。哪天毛乱糟糟的也不洗，就要留心了。' },
  { key: 'groom', who: 'rat', reveal: { home: ['groom'] }, title: '你舔我，我舔你', when: '看到大鼠互相舔毛',
    text: '大鼠记得谁给自己舔过毛，会还回去。有实验看到，它们更常去舔地位高的那只，可能是在说好话。' },
  { key: 'play', who: 'rat', reveal: { home: ['play'] }, title: '打着玩', when: '看到大鼠打闹',
    text: '闹着玩的时候，抢的是对方的后脖子，够到了就拿鼻子拱两下。被扑的那只常常翻过身，躺着挡，过一会儿又换它扑。' },
  { key: 'chase', who: 'rat', reveal: { home: ['chase'] }, title: '是玩还是真吵架', when: '看到大鼠你追我赶',
    text: '轮流追、追完各干各的，一般没事。真打起来会炸毛，专咬腰和屁股。有一只老躲着，或者身上有伤，先把它们分开。' },
  { key: 'greet', who: 'rat', reveal: { home: ['greet'] }, title: '闻闻你吃了什么', when: '看到两只大鼠碰鼻子',
    text: '大鼠凑到同伴嘴边，能闻出它刚吃过什么，之后自己也更愿意吃那样东西。' },
  { key: 'huddle', who: 'rat', reveal: { home: ['huddle'] }, title: '非要挤着睡', when: '等到大鼠挤在一起睡',
    text: '挤成一堆，露在外面的地方就少，所以暖和。小时候这么睡，长大了还是这么睡，叠着压着都不嫌。' },
  { key: 'steal', who: 'rat', reveal: { home: ['steal'] }, title: '抢零食和护零食', when: '看到有大鼠抢零食',
    text: '从别人爪子里扯吃的，是大鼠的老本事。吃的那只也有对策，身子一扭，拿背挡着接着吃。多撒几颗，撒开一点，就没那么好抢。' },
  { key: 'carry', who: 'rat', reveal: { home: ['treat'] }, title: '小的当场吃，大的叼走', when: '撒零食给大鼠',
    text: '很小的一口吞，不大不小的捧着啃，大块的就叼到有遮挡的地方去。藏起来的新鲜菜会坏，收拾的时候翻翻角落。' },
  { key: 'peek', who: 'rat', reveal: { close: ['peek'] }, title: '真的会躲猫猫', when: '和大鼠玩躲猫猫',
    text: '2019 年有人教会大鼠跟人玩躲猫猫，找到了也没有吃的，只陪它闹一会儿，它们照样玩。轮到自己躲，会挑不透明的盒子，还不怎么出声。' },
  { key: 'learn', who: 'rat', reveal: { close: ['wave', 'scale'] }, title: '学得会，也记得住', when: '跟大鼠握手，或者抱它上小秤',
    text: '叫名字、击掌、自己走上秤，大鼠都学得会。做对了给一小口吃的，做错了别罚。' },
  { key: 'stand', who: 'rat', reveal: { close: ['stand'], home: ['lookout'] }, title: '站起来', when: '让大鼠站起来，或者看它上瞭望台',
    text: '大鼠一天要站直好多回，年纪大了也还站。笼子要高到能让它把身子伸直。爬高的时候，尾巴帮它稳住。' },
  { key: 'whisker', who: 'rat', reveal: { home: ['tunnel'] }, title: '胡子当眼睛用', when: '看到大鼠钻隧道',
    text: '大鼠眼神不好，靠胡子碰一碰就知道旁边有什么、往哪儿走。胡子千万别剪。' },
  { key: 'dig', who: 'both', reveal: { home: ['dig'] }, title: '刨土', when: '看到谁在刨垫料或者挖土',
    text: '大鼠到老都爱刨，给个装干净土的盆就行。仓鼠更离不开挖，野外的就住在洞里。垫料太浅，它没法打洞，会更爱啃笼子。' },
  { key: 'gnaw', who: 'both', reveal: { home: ['chew'] }, title: '门牙一直长', when: '看到谁去啃苹果枝',
    text: '门牙长一辈子，得有东西啃。大鼠的门牙是橘黄色才正常，不是脏。长歪了、太长了会吃不下饭，让兽医修，别自己剪。' },
  { key: 'nest', who: 'rat', reveal: { home: ['nest'] }, title: '搬纸巾铺床', when: '撒点纸巾，看大鼠搬走',
    text: '给白色无香的纸巾，自己会叼回去铺。别用棉花和蓬松的絮，会缠住脚，吞下去会堵肚子。' },
  { key: 'hide', who: 'both', reveal: { home: ['hide'] }, title: '总得有个地方躲', when: '看到谁钻进纸箱',
    text: '它们都是会被别的动物吃的小东西，有地方躲才安心。大鼠多的话，躲的地方要比鼠多一个，还要有两个门，免得被堵在里面。' },
  { key: 'sleep', who: 'both', reveal: { home: ['sleep'], close: ['sleep'] }, title: '白天补觉', when: '看到谁睡着了，或者哄睡一只',
    text: '它们傍晚到清早最有精神，白天要睡。大鼠睡着了也会做梦。睡着的仓鼠别去抓，吓醒了会咬人。' },
  { key: 'pouch', who: 'hamster', reveal: { home: ['treat'], close: ['pouch'] }, title: '脸上的两个口袋', when: '给仓鼠零食，看它塞颊囊',
    text: '颊囊的口子在嘴里面，装满了，头和肩膀能宽出一倍多。大鼠没有这个，所以大鼠是叼着走的。' },
  { key: 'hoard', who: 'hamster', reveal: { home: ['hoard'] }, title: '存粮', when: '看到仓鼠搬粮回窝',
    text: '碗空了不一定是吃完了，可能都搬回家了。存粮是它的天性，别全清掉，只把会坏的菜和水果拿走。' },
  { key: 'bath', who: 'hamster', reveal: { home: ['bath'] }, title: '用沙子洗澡', when: '看到仓鼠洗沙浴',
    text: '在沙里打滚能把毛上多余的油带走。用没什么灰的浴沙，别用很细的浴粉，呛鼻子。别拿水洗，会着凉，也会吓着它。' },
  { key: 'wheel', who: 'both', reveal: { home: ['wheel'] }, title: '轮子要够大', when: '看到谁上了跑轮',
    text: '跑的时候背是平的，轮子才够大。大鼠和金丝熊至少三十厘米，银狐、三线至少二十。踏板要实心的，有缝会夹脚。' },
];

// —— 怎么养 ——  game: 游戏里省了什么
export const CARE = [
  { key: 'together', title: '这么多老鼠养在一起没关系吗',
    text: [
      '大鼠没关系，而且本来就该养在一起。它们要有同伴，只有人陪不够。三只以上挺好，九只也行，前提是地方够大。',
      '公母放一起，公的要先绝育。{males}',
      '吃的、喝的、躲的地方都要多备几份。有一只老躲着、瘦了或者身上有伤，先分开，再找能看小宠的兽医。',
      '仓鼠正好相反，一只一个家。{hams}',
    ],
    game: '窝是敞开的，好让你看清楚；水壶顶多挂两个；新来的开箱就搬进去。真养的话，要有盖的大笼子、几个水壶，新来的得慢慢认识。',
  },
  { key: 'newcomer', title: '新来的大鼠怎么进门',
    text: [
      '先单独住一间屋，至少观察两三个星期。来路不清楚的再久一点，问问兽医。',
      '见面从一个谁都没待过的小地方开始，处好了，再一步步换到大一点的地方。中间打起来就退回上一步。',
      '直接丢进老住户的笼子，很容易打伤。',
    ],
    game: '前面单独住、慢慢认识的那些日子没有演，纸箱一开就进门了。',
  },
  { key: 'ratcage', title: '大鼠的笼子',
    text: [
      '四只以内，至少长 80、深 50、高 80 厘米。十只以内，至少长 93、深 63、高 123 厘米。这是起步，越大越好。',
      '它们会爬，笼子要有好几层，还要关得严。底板用实心的，铁丝网伤脚。',
    ],
    game: '围栏画得很矮，真的大鼠一抬脚就出来了。',
  },
  { key: 'hamcage', title: '仓鼠的笼子',
    text: [
      '底面至少 100 乘 50 厘米，要有盖。仓鼠眼神差，会从高处掉下来，所以大平层比高楼好。',
      '垫料要厚到能打洞，大半个笼子铺 15 厘米以上，再留一块铺到 25 厘米以上。金丝熊还可以更厚。',
    ],
    game: '垫料画得薄，不然就看不见它们了。',
  },
  { key: 'bedding', title: '垫料选哪种',
    text: [
      '最省心的是没香味、没什么灰的纸垫料。',
      '松木、雪松、带香味的、锯末都别用，伤鼻子和肺。棉花和蓬松的絮也别用。',
      '白杨刨花各家说法不一样，有的推荐，有的说会刺激呼吸道，拿不准就用纸的。',
      '换垫料时留一小把干净的旧料，它们闻得出是自己家。',
    ],
  },
  { key: 'food', title: '平时吃什么',
    text: [
      '主粮选专用的，大鼠吃大鼠粮，仓鼠吃仓鼠粮，别换着吃。大鼠一天大约 15 克，金丝熊大约 10 克，银狐和三线 5 到 8 克。',
      '菜和水果切小块，少给。粮可以撒开、藏起来，让它们自己找，比全倒在碗里更有事做。水要天天换，大鼠多就多挂几个水壶。',
    ],
  },
  { key: 'treats', title: '零食给多少',
    text: [
      '葵花籽油大，真养的时候只能偶尔给几颗。甜的、奶做的，比如酸奶溶豆，更要少给。',
      '给仓鼠的零食，一份跟它耳朵差不多大，一星期几回就够。',
      '银狐、三线这类小仓鼠容易得糖尿病，甜水果和酸奶溶豆最好别给，换一小块西兰花。',
    ],
    game: '葵花籽随便撒，它们不会胖。真养的话，吃多了会胖的。',
  },
  { key: 'never', title: '这些别给',
    text: [
      '巧克力、洋葱、葡萄和葡萄干、柑橘、大黄都别给，人吃的药和老鼠药也别让它碰到。有几样各家说法不一，不给最省心。',
      '大鼠不会吐，吃错了东西吐不出来，马上打电话给兽医。',
    ],
  },
  { key: 'room', title: '冷热和光',
    text: [
      '二十度上下最舒服，别忽冷忽热，别晒太阳，别对着风吹。',
      '大鼠没法靠喘气散热，热了主要靠光溜溜的尾巴。夏天给块凉石板，屋里通风，水要够。',
      '仓鼠太冷会缩成一团叫不醒。慢慢让屋里暖起来，拿不准就找兽医。',
      '晚上把灯关了，白天也别太亮，红眼睛的尤其怕光。',
    ],
  },
  { key: 'handle', title: '怎么抱',
    text: [
      '先出声，让它闻闻手，醒着才抱。从侧面或者前面伸手，别从头顶压下来。',
      '大鼠一只手托胸口，一只手托屁股。千万别拎尾巴，尾巴皮会扯掉。',
      '仓鼠用两只手捧，离桌面或者地面近一点，它摔一下会很严重。',
    ],
  },
  { key: 'vet', title: '什么时候找兽医',
    text: [
      '不吃东西、突然瘦了、打喷嚏带喘、弓着背、毛炸着、长了包、拉稀或者屁股湿，都别等，找能看小宠的兽医。',
      '大鼠眼睛鼻子边上的红褐色多半不是血，是眼睛后面一个腺体分泌的。偶尔一点先留意，老有或者很多，就要去看。',
      '它们很会装没事。固定日子称称体重，比看脸准。医院最好提前找好，不是每家都看老鼠。',
    ],
  },
  { key: 'time', title: '能陪多久',
    text: [
      '大鼠一般两三年。仓鼠短的一两年，长的三年。',
      '日子不长，所以每天看看它们就很好。养两只以上的大鼠，也免得哪天只剩一只孤零零的。',
    ],
    game: '在这儿，它们一直都在。',
  },
];

// —— 参考文献 ——  按 GB/T 7714 的顺序编码排：论文在前，网页在后，号就是这里的先后。
// 只写核对过的：论文照 DOI 登记的信息；网页没写日期的不填 date，没能打开的不填 seen（访问日期）
const SEEN = '2026-12-24';
export const SOURCES = [
  { by: 'KURAMOTO T, NAKANISHI S, OCHIAI M, et al', title: 'Origins of Albino and Hooded Rats: Implications from Molecular Genetic Analysis across Modern Laboratory Rat Strains', journal: 'PLoS ONE', year: 2012, at: '7(8): e43059', doi: '10.1371/journal.pone.0043059', note: '白化和头巾花的来历' },
  { by: 'KURAMOTO T, HIRANO R, KUWAMURA M, et al', title: 'Identification of the Rat Rex Mutation as a 7-bp Deletion at Splicing Acceptor Site of the Krt71 Gene', journal: 'Journal of Veterinary Medical Science', year: 2010, at: '72(7): 909-912', doi: '10.1292/jvms.09-0554', note: '卷毛的基因' },
  { by: 'PRUSKY G T, HARKER K T, DOUGLAS R M, et al', title: 'Variation in visual acuity within pigmented, and between pigmented and albino rat strains', journal: 'Behavioural Brain Research', year: 2002, at: '136(2): 339-348', doi: '10.1016/s0166-4328(02)00126-2', note: '不同大鼠的视力' },
  { by: 'SCHWEINFURTH M K, STIEGER B, TABORSKY M', title: 'Experimental evidence for reciprocity in allogrooming among wild-type Norway rats', journal: 'Scientific Reports', year: 2017, at: '7(1): 4010', doi: '10.1038/s41598-017-03841-3', note: '大鼠互相舔毛，有来有往' },
  { by: 'HIMMLER B T, PELLIS V C, PELLIS S M', title: 'Peering into the Dynamics of Social Interactions: Measuring Play Fighting in Rats', journal: 'Journal of Visualized Experiments', year: 2013, at: '(71)', doi: '10.3791/4288', note: '打闹时抢后脖子' },
  { by: 'PELLIS S M, PELLIS V C, HAM J R, et al', title: 'The rough-and-tumble play of rats as a natural behavior suitable for studying the social brain', journal: 'Frontiers in Behavioral Neuroscience', year: 2022, at: '16: 1033999', doi: '10.3389/fnbeh.2022.1033999', note: '大鼠的打闹和真打（综述）' },
  { by: 'WHISHAW I Q', title: 'Food wrenching and dodging: use of action patterns for the analysis of sensorimotor and social behavior in the rat', journal: 'Journal of Neuroscience Methods', year: 1988, at: '24(2): 169-178', doi: '10.1016/0165-0270(88)90061-1', note: '抢食和躲闪' },
  { by: 'WHISHAW I Q, ODDIE S D, MCNAMARA R K, et al', title: 'Psychophysical methods for study of sensory-motor behavior using a food-carrying (hoarding) task in rodents', journal: 'Journal of Neuroscience Methods', year: 1990, at: '32(2): 123-133', doi: '10.1016/0165-0270(90)90168-f', note: '食物大小和搬运' },
  { by: 'ALBERTS J R', title: 'Huddling by rat pups: Group behavioral mechanisms of temperature regulation and energy conservation', journal: 'Journal of Comparative and Physiological Psychology', year: 1978, at: '92(2): 231-245', doi: '10.1037/h0077459', note: '挤成一堆省热量' },
  { by: 'SCHANK J C, ALBERTS J R', title: 'Self-Organized Huddles of Rat Pups Modeled by Simple Rules of Individual Behavior', journal: 'Journal of Theoretical Biology', year: 1997, at: '189(1): 11-25', doi: '10.1006/jtbi.1997.0488', note: '成年大鼠也挤着睡' },
  { by: 'ISHIYAMA S, BRECHT M', title: 'Neural correlates of ticklishness in the rat somatosensory cortex', journal: 'Science', year: 2016, at: '354(6313): 757-760', doi: '10.1126/science.aah5114', note: '挠痒痒和蹦高' },
  { by: 'REINHOLD A S, SANGUINETTI-SCHECK J I, HARTMANN K, et al', title: 'Behavioral and neural correlates of hide-and-seek in rats', journal: 'Science', year: 2019, at: '365(6458): 1180-1183', doi: '10.1126/science.aax4705', note: '大鼠玩躲猫猫' },
  { by: 'MAKOWSKA I J, WEARY D M', title: 'The importance of burrowing, climbing and standing upright for laboratory rats', journal: 'Royal Society Open Science', year: 2016, at: '3(6): 160136', doi: '10.1098/rsos.160136', note: '刨、爬和站直' },
  { by: 'LI G, LU C, YIN M, et al', title: 'Neural substrates for regulating self-grooming behavior in rodents', journal: 'Journal of Zhejiang University-SCIENCE B', year: 2024, at: '25(10): 841-856', doi: '10.1631/jzus.B2300562', note: '洗脸的顺序（综述）' },
  { by: 'PRZYBYLSKA-PIECH A S, WOJCIECHOWSKI M S, JEFIMOW M', title: 'Polymorphism of winter phenotype in Siberian hamster: consecutive litters do not differ in photoresponsiveness but prolonged acclimation to long photoperiod inhibits winter molt', journal: 'Frontiers in Zoology', year: 2021, at: '18(1): 11', doi: '10.1186/s12983-021-00391-3', note: '加卡利亚仓鼠的冬毛' },
  { by: 'BURTON S, MURPHY D, QURESHI U, et al', title: 'Combined Lesions of Hippocampus and Subiculum Do Not Produce Deficits in a Nonspatial Social Olfactory Memory Task', journal: 'The Journal of Neuroscience', year: 2000, at: '20(14): 5468-5475', doi: '10.1523/JNEUROSCI.20-14-05468.2000', note: '闻同伴嘴里的味道学吃东西' },
  { by: 'HAUZENBERGER A R, GEBHARDT-HENRICH S G, STEIGER A', title: 'The influence of bedding depth on behaviour in golden hamsters (Mesocricetus auratus)', journal: 'Applied Animal Behaviour Science', year: 2006, at: '100(3/4): 280-294', doi: '10.1016/j.applanim.2005.11.012', note: '垫料厚度和金丝熊的行为' },
  { by: 'RSPCA', title: 'Pet Rats in the UK', seen: SEEN, url: 'https://www.rspca.org.uk/adviceandwelfare/pets/rodents/rats', note: '大鼠（同伴、环境、饮食、行为、健康、小知识）' },
  { by: 'RSPCA', title: 'Keeping Hamsters As Pets', seen: SEEN, url: 'https://www.rspca.org.uk/adviceandwelfare/pets/rodents/hamsters', note: '仓鼠（同伴、环境、饮食、行为、健康）' },
  { by: 'RSPCA', title: 'Things Poisonous to Your Pet Rat', seen: SEEN, url: 'https://www.rspca.org.uk/adviceandwelfare/pets/rodents/poisoning', note: '啮齿动物中毒' },
  { by: 'RSPCA Australia', title: 'What company do my pet rats need?', date: '2025-11-06', seen: SEEN, url: 'https://kb.rspca.org.au/knowledge-base/what-company-do-my-pet-rats-need/', note: '大鼠需要什么样的同伴' },
  { by: 'RSPCA Australia', title: 'How can I use environmental enrichment to provide opportunities for my rats to experience good welfare?', date: '2025-10-10', seen: SEEN, url: 'https://kb.rspca.org.au/knowledge-base/how-can-i-use-environmental-enrichment-to-provide-opportunities-for-my-rats-to-experience-good-welfare/', note: '给大鼠布置环境' },
  { by: 'RSPCA Australia', title: 'How can I keep my rats safe from household hazards?', date: '2025-10-03', seen: SEEN, url: 'https://kb.rspca.org.au/categories/companion-animals/other-pets/rats-and-mice/how-can-i-keep-my-rats-safe-from-household-hazards', note: '大鼠怕热和家里的危险' },
  { by: 'Woodgreen', title: '几只大鼠能一起住', url: 'https://woodgreen.org.uk/pet-advice/rats/how-many-rats-can-live-together/', note: '合住的数量。核对时网页没能打开，题名是转述' },
  { by: 'Woodgreen', title: 'Rats small pet care guide', date: '2026-06-03', seen: SEEN, url: 'https://woodgreen.org.uk/wp-content/uploads/2026/06/02035-PS-Rats-small-pet-care-guide-WEB-AW.pdf', note: '大鼠照顾手册。文件里没有标题，题名取自文件名' },
  { by: 'Woodgreen', title: '大鼠健康', url: 'https://woodgreen.org.uk/pet-advice/rats/rat-health/', note: '生病的样子。核对时网页没能打开，题名是转述' },
  { by: 'Woodgreen', title: 'Hamster Care Guide 2025', date: '2025-12-16', seen: SEEN, url: 'https://woodgreen.org.uk/wp-content/uploads/2025/12/Hamster-Care-Guide-2025.pdf', note: '仓鼠照顾手册。文件里没有标题，题名取自文件名' },
  { by: 'PDSA', title: 'Rats as pets', seen: SEEN, url: 'https://www.pdsa.org.uk/pet-help-and-advice/looking-after-your-pet/small-pets/rats-as-pets', note: '大鼠的家' },
  { by: 'PDSA', title: 'Hamsters as pets', seen: SEEN, url: 'https://www.pdsa.org.uk/pet-help-and-advice/looking-after-your-pet/small-pets/hamsters-as-pets', note: '仓鼠的家，仓鼠吃什么' },
  { by: 'MSD Veterinary Manual', title: 'Mice and Rats as Pets', date: '2026-07-22', seen: SEEN, url: 'https://www.msdvetmanual.com/exotic-and-laboratory-animals/rodents/mice-and-rats-as-pets', note: '宠物大鼠和小鼠' },
  { by: 'MSD Veterinary Manual', title: 'Routine Health Care of Rats', date: '2026-05-08', seen: SEEN, url: 'https://www.msdvetmanual.com/all-other-pets/rats/routine-health-care-of-rats', note: '大鼠日常健康' },
  { by: 'MSD Veterinary Manual', title: 'Hamsters', date: '2026-09-04', seen: SEEN, url: 'https://www.msdvetmanual.com/exotic-and-laboratory-animals/rodents/hamsters', note: '仓鼠' },
  { by: 'VCA Animal Hospitals', title: 'Housing Rodents', seen: SEEN, url: 'https://vcahospitals.com/know-your-pet/pet-health-articles/rodents-housing', note: '啮齿动物的住处' },
  { by: 'NC3Rs', title: 'Rat tickling', seen: SEEN, url: 'https://nc3rs.org.uk/3rs-resources/rat-tickling', note: '给大鼠挠痒痒' },
  { by: 'NC3Rs', title: 'Handling and restraint: General principles', seen: SEEN, url: 'https://nc3rs.org.uk/3rs-resources/handling-and-restraint', note: '抓取和保定' },
  { by: 'NC3Rs', title: 'Housing and husbandry: Hamster', seen: SEEN, url: 'https://nc3rs.org.uk/housing-and-husbandry-hamster', note: '仓鼠的居住和照料' },
  { by: 'PetMD', title: 'What is Rat Boggling?', date: '2022-08-17', seen: SEEN, url: 'https://petmd.com/exotic/what-is-rat-boggling', note: '大鼠磨牙和鼓眼睛' },
  { by: 'PetMD', title: 'Types of Pet Rats', date: '2022-07-22', seen: SEEN, url: 'https://www.petmd.com/exotic/types-pet-rats', note: '宠物大鼠的种类' },
  { by: 'PetMD', title: 'How to Give Your Hamster a Bath', date: '2026-10-08', seen: SEEN, url: 'https://www.petmd.com/exotic/care/evr_ex_hm_how-to-give-your-hamster-a-bath', note: '给仓鼠洗澡' },
  { by: 'AFRMA', title: 'Fancy Rats - Varieties', seen: SEEN, url: 'https://afrma.org/ratvar.htm', note: '大鼠的毛型和耳型' },
  { by: 'AFRMA', title: 'Fancy Rats - Marked', seen: SEEN, url: 'https://afrma.org/ratmkd.htm', note: '大鼠的花纹' },
  { by: 'AFRMA', title: 'Fancy Rats - Self', seen: SEEN, url: 'https://afrma.org/ratselfs.htm', note: '大鼠的纯色' },
  { by: 'AFRMA', title: 'Fancy Rat Genes, Alphabetical Name Listing', seen: SEEN, url: 'https://afrma.org/geneticnamesrat.htm', note: '大鼠毛色的基因名' },
  { by: 'AFRMA', title: 'The Siamese Rat', seen: SEEN, url: 'https://afrma.org/siameserat.htm', note: '暹罗大鼠' },
  { by: 'AFRMA', title: 'Russian Blue Rats', seen: SEEN, url: 'https://afrma.org/russianblue.htm', note: '俄罗斯蓝' },
  { by: 'AFRMA', title: 'Colors & Coats - Dwarf Rat Info; Blue Genes Influence Size?; Small Rats', seen: SEEN, url: 'https://afrma.org/c-c_dwarfsmallrat.htm', note: '迷你鼠和小个子大鼠' },
  { by: 'AFRMA', title: 'Tidbit - Swaying Rats', seen: SEEN, url: 'https://afrma.org/tb_swayingrats.htm', note: '红眼睛的大鼠为什么晃头' },
  { by: 'AFRMA', title: 'Quarantining', seen: SEEN, url: 'https://afrma.org/quarantining.htm', note: '新来的要隔离' },
  { by: 'NFRS', title: 'Rescues and Infection Risk', seen: SEEN, url: 'https://nfrs.org/guidance_rescue.html', note: '接收来路不明的大鼠' },
  { by: 'NFRS', title: 'NFRS Standards of Excellence', date: '2024-12-28', seen: SEEN, url: 'https://nfrs.org/docs/NFRS_Standards_of_Excellence.pdf', note: '大鼠展示标准（2025）' },
  { by: 'NFRS', title: 'Rex/Dumbo Varieties', seen: SEEN, url: 'https://nfrs.org/varieties_rexdumbo.html', note: '卷毛和飞象耳' },
  { by: 'Wikipedia', title: 'Winter white dwarf hamster', date: '2026-12-05', seen: SEEN, url: 'https://en.wikipedia.org/wiki/Winter_white_dwarf_hamster', note: '加卡利亚仓鼠' },
];
// 拼成一条：著者. 题名[J]. 刊名, 年, 卷(期): 页码. DOI；网页是 机构. 题名[EB/OL]. (更新日期)[访问日期]. 网址
export const cite = (s) => (s.doi
  ? { text: `${s.by}. ${s.title}[J]. ${s.journal}, ${s.year}${/^\(/.test(s.at) ? '' : ', '}${s.at}. `, link: `DOI: ${s.doi}`, url: `https://doi.org/${s.doi}` }
  : { text: `${s.by}. ${s.title}[EB/OL]. ${s.date ? `(${s.date})` : ''}${s.seen ? `[${s.seen}]` : ''}${s.date || s.seen ? '. ' : ''}`, link: s.url, url: s.url });

// —— 界面上的字 ——
export const BOOK = {
  title: '图鉴', tabs: ['它们', '小知识', '怎么养'], gone: '还没来', shut: '还没翻开', game: '游戏里省了什么', sources: '参考文献', unweighed: '还没称过',
  one: '小知识翻开一页：{t}。', many: '小知识翻开了 {n} 页。', look: '看看',
};
