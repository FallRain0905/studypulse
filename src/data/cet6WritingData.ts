/**
 * CET-6 写作与翻译专栏数据
 *
 * 来源：
 *   - 《大学英语六级作文写作指南》（连洁，中国石油大学（北京）外国语学院）
 *   - 《四六级翻译 · 高频表达》（六级部分）
 *   - 《六级翻译综合测试（一）（附答案）》
 *
 * 只在 CET-6 学科下启用；CET-4 侧保留原有真题做题流程。
 */

export interface Cet6WritingTaskType {
  id: string;
  name: string;
  frequency: number; // 1~5 星
  feature: string;
  /** 3 个开头模板句 */
  openings: Array<{ en: string; zh: string }>;
}

export interface Cet6WritingBodyTemplate {
  id: string;
  name: string;
  /** 每个功能句标注用途 */
  sentences: Array<{ role: string; en: string; zh: string }>;
}

export interface Cet6WritingTopic {
  id: string;
  category: string;
  share: string;
  subtopics: string;
  sentences: Array<{ en: string; zh: string }>;
}

export interface Cet6TranslationVocab {
  id: string;
  topic: string;
  pairs: Array<{ zh: string; en: string }>;
}

export interface Cet6TranslationPattern {
  id: string;
  pattern: string;
  examples: Array<{ zh: string; en: string; source: string }>;
  note?: string;
}

export interface Cet6TranslationStructure {
  id: string;
  name: string;
  zhTemplate: string;
  enTemplate: string;
  examples: Array<{ zh: string; en: string; source: string }>;
}

export interface Cet6VocabQuizItem {
  id: string;
  zh: string;
  answer: string;
  /** 4 个英文候选（含正确答案） */
  options: string[];
}

export interface Cet6ErrorSpotItem {
  id: string;
  wrong: string;
  analysis: string;
  right: string;
}

export interface Cet6PassageTask {
  id: string;
  kind: '历史文化类' | '社会经济类';
  zh: string;
  reference: string;
  keyPoints: string[];
}

export interface Cet6SentenceTask {
  id: string;
  template: string;
  zh: string;
  reference: string;
}

export interface Cet6PhraseTask {
  id: string;
  zh: string;
  /** 带 ______ 的英文句子 */
  sentence: string;
  answers: string[];
}

export const CET6_WRITING_OVERVIEW = {
  title: '大学英语六级作文写作指南',
  author: '连洁 · 中国石油大学（北京）外国语学院',
  summary:
    '六级作文题材抽象、思辨性强，体裁以议论文为主。近年考情显示：题型仍以议论文为主，核心是「现象分析」与「观点对比」两大类型；失分点集中在语法错误、论据空洞与逻辑松散。',
  examTips: [
    '模板须灵活套用，避免机械照搬：把句型中的高级词汇（如用 crucial 替换 important）与话题词结合，靠「话题素材 + 语法纠错 + 逻辑搭建」拿分，而非死背万能模板。',
    '重点自查三类高频失分点：主谓一致（如 The number of … is / A number of … are）、时态统一、连接词规范（避免 because 与 so 连用、although 与 but 连用）。',
    '保持「总—分—总」结构清晰：开头表明观点、中间分点论证、结尾总结建议。',
  ],
};

export const CET6_WRITING_TASK_TYPES: Cet6WritingTaskType[] = [
  {
    id: 'opinion',
    name: '观点论证型',
    frequency: 5,
    feature: '给出一个观点或说法，要求表明立场并加以论证',
    openings: [
      {
        en: 'It is universally acknowledged that … plays a vital role in our life, and I firmly believe that …',
        zh: '大家普遍认为……在我们的生活中起着至关重要的作用，我坚信……',
      },
      {
        en: 'When it comes to …, opinions vary from person to person. As far as I am concerned, …',
        zh: '谈到……，众说纷纭。就我而言，……',
      },
      {
        en: 'There is no denying that … has become a heated topic, and I hold the view that …',
        zh: '不可否认，……已成为一个热门话题，我认为……',
      },
    ],
  },
  {
    id: 'quote',
    name: '引语评论型',
    frequency: 4,
    feature: '给出名人名言、谚语或哲理陈述，要求阐释内涵并论证',
    openings: [
      {
        en: 'As a famous saying goes, "…", which conveys a profound truth that …',
        zh: '正如一句名言所说："……"，它传达了一个深刻的道理：……',
      },
      {
        en: 'A well-known proverb reads, "…". Simple as it is, this saying tells us that …',
        zh: '一句著名的谚语说道："……"。这句话虽简单，却告诉我们……',
      },
      {
        en: 'The remark "…" has long been regarded as a guiding principle, reminding us that …',
        zh: '"……"这句话一直被视为一条指导原则，提醒我们……',
      },
    ],
  },
  {
    id: 'phenomenon',
    name: '现象解释型',
    frequency: 4,
    feature: '描述某一社会或校园现象，分析原因、影响并给出见解',
    openings: [
      {
        en: 'In recent years, the phenomenon of … has become increasingly prevalent, arousing wide public concern.',
        zh: '近年来，……现象日益普遍，引起了广泛的公众关注。',
      },
      {
        en: 'Nowadays, it is not uncommon to see … in our daily life, a trend that has attracted considerable attention.',
        zh: '如今，在我们的日常生活中看到……并不罕见，这一趋势吸引了相当多的关注。',
      },
      {
        en: 'With the development of society, … has emerged as a social phenomenon that deserves our close attention.',
        zh: '随着社会的发展，……已成为一个值得我们密切关注的社会现象。',
      },
    ],
  },
  {
    id: 'problem',
    name: '问题解决型',
    frequency: 4,
    feature: '指出一个具体问题，要求分析原因或者危害并提出对策',
    openings: [
      {
        en: 'Nowadays, we are confronted with a pressing problem of …, which has brought great harm to …',
        zh: '如今，我们面临着……这一紧迫问题，它给……带来了极大危害。',
      },
      {
        en: 'With the development of …, the problem of … has become increasingly serious and can no longer be ignored.',
        zh: '随着……的发展，……问题日益严重，已不容忽视。',
      },
      {
        en: 'It is alarming that … has become a widespread problem, adversely affecting …',
        zh: '令人担忧的是，……已成为一个普遍问题，对……产生了不利影响。',
      },
    ],
  },
  {
    id: 'compare',
    name: '观点对比 / 利弊分析型',
    frequency: 4,
    feature: '"A or B"或"是否应该……"，需正反对比再下结论',
    openings: [
      {
        en: 'Nowadays, there is a heated debate over whether … People hold divergent views on this issue.',
        zh: '如今，关于是否……存在激烈的争论，人们对此持有不同看法。',
      },
      {
        en: 'When asked about …, some people believe that …, while others hold the opposite view that …',
        zh: '当被问及……时，有些人认为……，而另一些人则持相反观点……',
      },
      {
        en: 'There is a widespread controversy over the issue of … Some argue that …, whereas others maintain that …',
        zh: '关于……的问题存在广泛争议。有人认为……，而另一些人主张……',
      },
    ],
  },
  {
    id: 'chart',
    name: '图表 / 图画评论型',
    frequency: 3,
    feature: '描述数据趋势或漫画寓意，再上升到社会层面评论',
    openings: [
      {
        en: 'As is vividly depicted in the chart, … has been rising steadily over the past decade.',
        zh: '如图表生动所示，过去十年间……一直在稳步上升。',
      },
      {
        en: 'The cartoon presented above subtly reflects a widespread social phenomenon that …',
        zh: '上图中的漫画巧妙地反映了一个普遍的社会现象：……',
      },
      {
        en: 'From the figures given in the graph, we can see that … has undergone a dramatic change.',
        zh: '从图表给出的数据可以看出，……经历了巨大的变化。',
      },
    ],
  },
  {
    id: 'applied',
    name: '应用文型',
    frequency: 2,
    feature: '书信（建议/感谢/邀请/投诉）、通知，重格式与语气',
    openings: [
      {
        en: '（建议信）Dear …, as a representative of …, I am writing this letter to put forward some suggestions on …',
        zh: '（建议信）尊敬的……：我写这封信是为了就……提出一些建议。',
      },
      {
        en: '（感谢信）Dear …, I am writing to express my sincere gratitude for …',
        zh: '（感谢信）尊敬的……：我写这封信是为了表达对……的诚挚感谢。',
      },
      {
        en: '（通知）To enrich students’ campus life, a … will be held in … on …',
        zh: '（通知）为丰富学生的校园生活，将于……在……举办一场……',
      },
    ],
  },
];

export const CET6_WRITING_BODY_TEMPLATES: Cet6WritingBodyTemplate[] = [
  {
    id: 'opinion-quote',
    name: '观点论证 / 引语评论型',
    sentences: [
      {
        role: '开头引出名言',
        en: 'As a profound saying goes, "…", which conveys a thought-provoking message that virtue matters more than wealth.',
        zh: '正如一句深刻的格言所说："……"，它传达了一个发人深省的信息：品德重于财富。',
      },
      {
        role: '阐释内涵',
        en: 'This remark reminds us that we should never judge a person merely by his material possessions.',
        zh: '这句话提醒我们，绝不能仅凭物质财富来评判一个人。',
      },
      {
        role: '举例论证',
        en: 'A case in point is that many successful people owe their achievements to perseverance rather than luck.',
        zh: '一个典型的例子是，许多成功人士把成就归功于坚持而非运气。',
      },
      {
        role: '表态收尾',
        en: 'From my perspective, the wisdom behind this saying is highly applicable to our college life.',
        zh: '在我看来，这句格言背后的智慧非常适用于我们的大学生活。',
      },
    ],
  },
  {
    id: 'phenomenon',
    name: '现象解释型',
    sentences: [
      {
        role: '描述现象',
        en: 'In recent years, the popularity of short-video platforms has been on the rise, attracting widespread attention.',
        zh: '近年来，短视频平台日益流行，引起了广泛关注。',
      },
      {
        role: '分析原因',
        en: 'Several factors contribute to this trend. To begin with, the advancement of mobile internet provides technical support.',
        zh: '多种因素促成了这一趋势。首先，移动互联网的进步提供了技术支持。',
      },
      {
        role: '指出影响',
        en: 'This phenomenon exerts both positive and negative impacts on society.',
        zh: '这一现象对社会产生正反两方面的影响。',
      },
      {
        role: '提出建议',
        en: 'We should guide its healthy development by strengthening content supervision.',
        zh: '我们应通过加强内容监管来引导其健康发展。',
      },
    ],
  },
  {
    id: 'problem',
    name: '问题解决型',
    sentences: [
      {
        role: '点明问题',
        en: 'Nowadays, we are confronted with a pressing problem of young people’s excessive reliance on electronic devices.',
        zh: '如今，我们面临年轻人过度依赖电子设备的紧迫问题。',
      },
      {
        role: '分析危害',
        en: 'It has adversely affected their physical health and interpersonal relationships, which deserves our great attention.',
        zh: '它已对他们的身体健康和人际关系造成不利影响，值得我们高度重视。',
      },
      {
        role: '多方对策',
        en: 'Joint efforts from multiple parties are indispensable. Firstly, individuals should enhance self-discipline; secondly, schools and families ought to guide them to develop healthy habits.',
        zh: '多方共同努力不可或缺。首先，个人应增强自律；其次，学校和家庭应引导他们养成健康习惯。',
      },
      {
        role: '展望结尾',
        en: 'Only through cooperation can we alleviate this problem and build a healthier environment.',
        zh: '唯有通力合作，我们才能缓解这一问题，构建更健康的环境。',
      },
    ],
  },
  {
    id: 'compare',
    name: '观点对比 / 利弊分析型',
    sentences: [
      {
        role: '引出争议',
        en: 'Nowadays, there is a heated debate over whether online working is beneficial. People hold divergent views on this issue.',
        zh: '如今，关于在线办公是否有益存在激烈争论，人们对此持有不同看法。',
      },
      {
        role: '正方观点',
        en: 'Proponents argue that it brings remarkable advantages. For one thing, it enhances efficiency by saving commuting time.',
        zh: '支持者认为它带来显著好处。一方面，它节省通勤时间、提高效率。',
      },
      {
        role: '反方观点',
        en: 'Nevertheless, opponents maintain that it may lead to social isolation and blur the boundary between work and life.',
        zh: '然而，反对者认为它可能导致社交孤立，并模糊工作与生活的界限。',
      },
      {
        role: '个人结论',
        en: 'From my perspective, we should rationally view this issue and make full use of its merits while avoiding potential drawbacks.',
        zh: '在我看来，我们应理性看待，充分利用其优点同时规避潜在弊端。',
      },
    ],
  },
  {
    id: 'chart',
    name: '图表 / 图画评论型',
    sentences: [
      {
        role: '概述图表',
        en: 'As is vividly depicted in the chart, the number of graduates choosing to start businesses has been rising steadily over the past decade.',
        zh: '如图表生动所示，过去十年间选择创业的毕业生数量稳步上升。',
      },
      {
        role: '解读寓意',
        en: 'The cartoon subtly reflects a widespread social phenomenon—many people are glued to their phones even when crossing the street.',
        zh: '这幅漫画巧妙反映了一个普遍社会现象——许多人过马路时仍紧盯手机。',
      },
      {
        role: '升华评论',
        en: 'Simple as the picture is, it conveys a thought-provoking message that we should not let technology alienate us from real life.',
        zh: '画面虽简单，却传达了发人深省的信息：我们不应让科技疏远真实生活。',
      },
    ],
  },
  {
    id: 'applied',
    name: '应用文型（书信）',
    sentences: [
      {
        role: '表明目的',
        en: 'I am writing this letter to put forward some suggestions on improving campus library services.',
        zh: '我写这封信是为了就改进校园图书馆服务提出一些建议。',
      },
      {
        role: '具体要点',
        en: 'To begin with, the opening hours are not flexible enough for evening self-study. What’s more, the number of electronic resources is insufficient.',
        zh: '首先，开放时间对晚自习不够灵活；此外，电子资源数量不足。',
      },
      {
        role: '礼貌收尾',
        en: 'Thank you for your time and consideration. I am looking forward to your positive reply.',
        zh: '感谢您的时间与考虑，期待您的回复。',
      },
    ],
  },
];

export const CET6_WRITING_TOPICS: Cet6WritingTopic[] = [
  {
    id: 'education',
    category: '教育学习类',
    share: '约 35%',
    subtopics: '终身学习、职业规划、线上教育、考研、时间管理',
    sentences: [
      {
        en: 'There is no denying that lifelong learning plays an increasingly important role in our daily life.',
        zh: '不可否认，终身学习在我们的日常生活中发挥着越来越重要的作用。',
      },
      {
        en: 'Effective time management is a fundamental skill for academic and professional development and success.',
        zh: '有效的时间管理是学业和职业成功的基本技能。',
      },
    ],
  },
  {
    id: 'society',
    category: '社会热点类',
    share: '约 30%',
    subtopics: '绿色发展、数字隐私、共享经济、短视频、躺平',
    sentences: [
      {
        en: 'Grassroots initiatives often prove more effective than top-down mandates in addressing local issues.',
        zh: '在解决地方问题时，基层倡议往往比自上而下的指令更有效。',
      },
      {
        en: 'It is widely acknowledged that the rapid development of the Internet has reshaped the way we communicate.',
        zh: '众所周知，互联网的快速发展重塑了我们的交流方式。',
      },
    ],
  },
  {
    id: 'tech',
    category: '科技发展类',
    share: '约 20%',
    subtopics: '人工智能、数字素养、手机依赖、社交媒体',
    sentences: [
      {
        en: 'This practice enables us to accomplish more in less time, greatly improving our work efficiency.',
        zh: '这一做法让我们在更短时间内完成更多事，大幅提高效率。',
      },
      {
        en: 'While technology brings convenience, it also poses risks such as data leakage and digital privacy invasion.',
        zh: '科技在带来便利的同时，也带来数据泄露、数字隐私受侵等风险。',
      },
    ],
  },
  {
    id: 'culture',
    category: '文化价值观类',
    share: '约 15%',
    subtopics: '文化传承、跨文化交流、传统文化',
    sentences: [
      {
        en: 'Cultural heritage is the root of a nation’s identity, and preserving it is the responsibility of every generation.',
        zh: '文化遗产是民族认同之根，保护它是每一代人的责任。',
      },
      {
        en: 'Cross-cultural communication helps bridge the gap between different peoples and foster mutual understanding.',
        zh: '跨文化交流有助于弥合不同民族间的隔阂、增进相互理解。',
      },
    ],
  },
  {
    id: 'growth',
    category: '个人成长 / 品德修养类',
    share: '常考',
    subtopics: '坚持、诚信、合作、自律、挫折、创新',
    sentences: [
      {
        en: 'Persistence often matters more than talent when it comes to long-term achievement.',
        zh: '在长期成就方面，坚持往往比天赋更重要。',
      },
      {
        en: 'Resilience enables individuals to bounce back from setbacks and even grow stronger.',
        zh: '韧性使个体能从挫折中恢复，甚至变得更强大。',
      },
      {
        en: 'The ability to learn from mistakes is a hallmark of mature individuals.',
        zh: '从错误中学习的能力是成熟个体的标志。',
      },
    ],
  },
  {
    id: 'environment',
    category: '环境保护类',
    share: '常考',
    subtopics: '低碳生活、垃圾分类、可持续发展',
    sentences: [
      {
        en: 'This measure helps reduce carbon emissions and protect the environment, contributing to sustainable development.',
        zh: '这一措施有助于减少碳排放、保护环境，促进可持续发展。',
      },
    ],
  },
  {
    id: 'career',
    category: '职场就业类',
    share: '常考',
    subtopics: '创业、职业选择、远程办公',
    sentences: [
      {
        en: 'Investing in personal skills yields long-term economic benefits and broadens one’s career prospects.',
        zh: '投资个人技能会带来长期经济效益，并拓宽职业前景。',
      },
    ],
  },
  {
    id: 'health',
    category: '身心健康类',
    share: '常考',
    subtopics: '心理健康、体育锻炼、压力管理',
    sentences: [
      {
        en: 'Regular physical activities not only build up our strength but also improve our mental well-being.',
        zh: '规律的体育锻炼不仅增强体质，还改善心理健康。',
      },
      {
        en: 'A healthy lifestyle is essential for maintaining both physical and mental health.',
        zh: '健康的生活方式对维持身心健康至关重要。',
      },
    ],
  },
];

export const CET6_WRITING_GENERAL = {
  opening: {
    label: '开头句',
    en: 'Nowadays, the topic of … has aroused widespread concern among students.',
    zh: '如今，……话题引起了学生们的广泛关注。',
  },
  transitions: {
    label: '过渡词',
    en: 'First and foremost / Besides / Last but not least.',
    zh: '首先 / 此外 / 最后。',
  },
  reasoning: {
    label: '论证句',
    en: 'The main reason is that … / For one thing, … For another thing, …',
    zh: '主要原因是…… / 一方面……另一方面……',
  },
  closing: {
    label: '结尾句',
    en: 'In conclusion, we can draw the conclusion that …',
    zh: '总之，我们可以得出结论……',
  },
};

/* ============================== 翻译 ============================== */

export const CET6_TRANSLATION_VOCAB: Cet6TranslationVocab[] = [
  {
    id: 'society',
    topic: '社会发展类',
    pairs: [
      { zh: '政府', en: 'government' },
      { zh: '中央政府', en: 'the central government' },
      { zh: '地方政府', en: 'local governments' },
      { zh: '政府引导', en: 'government guidance' },
      { zh: '采取措施', en: 'take measures / steps' },
      { zh: '生活环境', en: 'living environment' },
      { zh: '自然 / 生态环境', en: 'natural / ecological environment' },
      { zh: '经济的增长 / 发展', en: 'economic growth / development' },
      { zh: '旅游业', en: 'tourism / tourist industry' },
      { zh: '服务业', en: 'service industry' },
      { zh: '高新技术产业', en: 'high-tech industry' },
      { zh: '科学技术', en: 'science and technology' },
      { zh: '移动互联网技术', en: 'mobile Internet technology' },
      { zh: '现代信息技术', en: 'modern information technology' },
      { zh: '先进技术', en: 'advanced technology' },
      { zh: '设施', en: 'facility（常用复数 facilities）/ equipment（不可数）' },
      { zh: '商业模式', en: 'business model' },
      { zh: '养老模式', en: 'elderly care model' },
      { zh: '养老服务体系', en: 'elderly care service system' },
      { zh: '现代化', en: 'modernization' },
      { zh: '可持续发展', en: 'sustainable development' },
      { zh: '经济改革', en: 'economic reform' },
      { zh: '社区', en: 'community' },
      { zh: '创新', en: 'innovation' },
      { zh: '服务质量', en: 'service quality' },
      { zh: '影响力', en: 'influence' },
      { zh: '社会保障', en: 'social security' },
      { zh: '生活水平', en: 'living standards' },
      { zh: '就业', en: 'employment' },
      { zh: '贫穷', en: 'poverty' },
      { zh: '丝绸之路', en: 'the Silk Road' },
      { zh: '老龄化社会', en: 'aging society' },
      { zh: '人口老龄化', en: 'population aging' },
      { zh: '城市化', en: 'urbanization' },
      { zh: '全球化', en: 'globalization' },
      { zh: '国际贸易', en: 'international trade' },
      { zh: '国内市场', en: 'domestic market' },
      { zh: '外国投资', en: 'foreign investment' },
    ],
  },
  {
    id: 'history',
    topic: '历史文化类',
    pairs: [
      { zh: '中国传统文化', en: 'traditional Chinese culture' },
      { zh: '文化传统', en: 'cultural tradition' },
      { zh: '传统习俗', en: 'traditional customs' },
      { zh: '文化遗产', en: 'cultural heritage' },
      { zh: '发明', en: 'invention' },
      { zh: '古代文明', en: 'ancient civilization' },
      { zh: '四大发明', en: 'the four great inventions' },
      { zh: '活字印刷', en: 'movable-type printing' },
      { zh: '造纸术', en: 'papermaking' },
      { zh: '火药', en: 'gunpowder' },
      { zh: '指南针', en: 'the compass' },
      { zh: '名胜古迹', en: 'places of interest' },
      { zh: '历史悠久', en: 'have a long history' },
      { zh: '起源于', en: 'originate from / can be traced back to' },
      { zh: '朝代', en: 'dynasty' },
      { zh: '象征', en: 'symbolize / be a symbol of' },
      { zh: '被视为', en: 'be regarded as' },
      { zh: '革命摇篮', en: 'cradle of revolution' },
      { zh: '生物多样性', en: 'biodiversity' },
      { zh: '濒危物种', en: 'endangered species' },
      { zh: '栖息地', en: 'habitat / home' },
    ],
  },
  {
    id: 'scenic',
    topic: '景点建筑类',
    pairs: [
      { zh: '位于', en: 'be located in / be situated in' },
      { zh: '海拔', en: 'altitude / elevation' },
      { zh: '占地面积', en: 'cover an area of' },
      { zh: '全长', en: 'a total length of' },
      { zh: '跨度', en: 'span' },
      { zh: '始建于', en: 'was built in' },
      { zh: '有…年的历史', en: 'with a history of … years' },
      { zh: '建于…朝代', en: 'built during the … Dynasty' },
      { zh: '以…为特色', en: 'feature' },
      { zh: '距…多少公里', en: '… kilometers away from' },
      { zh: '河流', en: 'river' },
      { zh: '高原', en: 'plateau' },
      { zh: '三角洲', en: 'delta' },
      { zh: '机场航站楼', en: 'the terminal building' },
      { zh: '登机口', en: 'gate' },
      { zh: '自然保护区', en: 'nature reserve' },
    ],
  },
];

export const CET6_TRANSLATION_PATTERNS: Cet6TranslationPattern[] = [
  {
    id: 'first-choice',
    pattern: '…成为首选',
    examples: [
      {
        zh: '如今，它已经成了很多人商务旅行的首选交通工具。',
        en: 'Nowadays, it has become the first choice of the means of transportation for people’s business trips.',
        source: '六级 2018.06',
      },
      {
        zh: '旗袍往往是她们的首选。',
        en: 'It is usually the first choice for Chinese women.',
        source: '六级 2016.06',
      },
    ],
  },
  {
    id: 'take-measures',
    pattern: '采取措施（来）…',
    examples: [
      {
        zh: '中国政府也采取了一些措施，支持新能源汽车的发展。',
        en: 'The Chinese government has also taken some measures to support the development of new energy vehicles.',
        source: '六级 2018.06',
      },
      {
        zh: '在建设期间和建成后都采取了生态保护措施。',
        en: 'Ecological protection measures have been taken during and after the construction.',
        source: '六级 2018.12',
      },
    ],
  },
  {
    id: 'meet-needs',
    pattern: '满足…的需求',
    examples: [
      {
        zh: '…进一步满足了读者的需求。',
        en: '… further meets the needs of readers.',
        source: '六级 2018.12',
      },
      {
        zh: '…更好地满足人们快速增长的健身需求。',
        en: '… meet the people’s rapidly-growing demands for bodybuilding.',
        source: '六级 2018.12',
      },
    ],
  },
  {
    id: 'instead-of',
    pattern: '是…而不是…',
    examples: [
      {
        zh: '汉语与西方语言的一个重要区别在于它是以方块字而不是以字母构成的。',
        en: 'One of the significant differences between Chinese and Western languages lies in its composition of characters instead of letters.',
        source: '六级 2019.06',
      },
      {
        zh: '强调人们以公交而不是私家车出行。',
        en: 'It emphasizes that people should choose buses over / instead of private cars.',
        source: '六级 2015.06',
      },
    ],
  },
  {
    id: 'since',
    pattern: '自…以来',
    examples: [
      { zh: '自出版以来', en: 'since its publication', source: '六级 2020.07' },
      { zh: '建成以来', en: 'since the completion', source: '六级 2022.06' },
    ],
  },
  {
    id: 'there-be',
    pattern: '地点 + 有…',
    examples: [
      {
        zh: '书中有大约 30 个主要人物和 400 多个次要人物。',
        en: 'There are about 30 major characters and over 400 minor ones in the book.',
        source: '六级 2020.09',
      },
      {
        zh: '航站楼共有 82 个登机口。',
        en: 'There are 82 gates in the terminal building.',
        source: '六级 2020.12',
      },
    ],
  },
  {
    id: 'specs',
    pattern: '长… 海拔… 面积… 是第几大…',
    examples: [
      {
        zh: '青藏铁路是世界上最高最长的高原铁路，全长 1956 公里，其中有 960 公里在海拔 4000 多米以上。',
        en: 'The 1956-kilometer Qinghai-Tibet Railway is the highest and longest plateau railway in the world, with 960 kilometers above the altitude of 4000 meters.',
        source: '六级 2020.12',
      },
      {
        zh: '赵州桥建于隋朝，公元 605 年左右，长 50.82 米，宽 9.6 米，跨度 37.37 米。',
        en: 'With a total length of 50.82 m, a span of 9.6 m and a width of 37.37 meters, the Zhaozhou Bridge was built in the Sui Dynasty around 605 AD.',
        source: '六级 2022.06',
      },
      {
        zh: '云贵高原大部分位于云南、贵州省境内，总面积约 50 万平方公里，平均海拔 2,000-4,000 米，是中国第四大高原。',
        en: 'Most of the Yunnan-Guizhou Plateau is located in Yunnan and Guizhou Provinces. With a total area of about 500,000 square kilometers and an average elevation of 2,000-4,000 meters, it is the fourth largest plateau in China.',
        source: '六级 2022.12',
      },
    ],
  },
  {
    id: 'most-of-whom',
    pattern: '…，他们中大多数 / 中有一些…',
    examples: [
      {
        zh: '云南居住着 25 个少数民族，他们大多有自己的语言习俗和宗教。',
        en: 'The province is home to 25 ethnic minorities, most of whom have their own languages, customs and religions.',
        source: '六级 2021.06',
      },
      {
        zh: '黄土高原是中国第三大高原，面积约 60 万平方公里，平均海拔 1000-2000 米，绝大部分覆盖着 50-80 米厚的黄土。',
        en: 'The Loess Plateau is the third largest plateau in China, with an area of about 600,000 square kilometers and an average altitude of 1000-2000 meters, most of which is covered with 50-80 meters’ thick loess.',
        source: '六级 2022.12',
      },
    ],
  },
  {
    id: 'contribute',
    pattern: '为…做出贡献',
    examples: [
      {
        zh: '…，也为维护区域和平做出了巨大贡献。',
        en: '…, and also made great contributions to maintaining regional peace.',
        source: '六级 2023.03',
      },
      {
        zh: '为中国革命做出了巨大贡献。',
        en: '…, and makes great contribution to the Chinese revolution.',
        source: '六级 2021.12',
      },
    ],
  },
  {
    id: 'with-development',
    pattern: '随着…的发展',
    examples: [
      {
        zh: '随着中国经济的发展，学汉语的人数迅速增加。',
        en: 'As China’s economy booms, there has been a dramatic increase in the number of people learning Chinese.',
        source: '六级 2016.12',
      },
      {
        zh: '随着城市化的发展，私家车数量不断增加，交通问题日益严重。',
        en: 'With the development of urbanization, the number of private cars has increased at a rapid pace, and traffic congestion has become increasingly serious.',
        source: '综合测试',
      },
    ],
  },
];

export const CET6_TRANSLATION_STRUCTURES: Cet6TranslationStructure[] = [
  {
    id: 'traditional-culture',
    name: '传统文化类',
    zhTemplate: '中国的 XX，起源于 / 追溯到……时期。后来，XX 象征着…。在传统文化中，它是 / 被视为…。',
    enTemplate:
      'Chinese XX, originated in / can be traced back to the ___ period/dynasty. Later, XX was a symbol of _____ / XX came to symbolize _____. In the traditional culture, it was / was regarded as _____.',
    examples: [
      {
        zh: '旗袍（qipao）是一种雅致的中国服饰，源于中国的满族（Manchu Nationality）。在清代，旗袍是王室女性穿着的宽松长袍。',
        en: 'The qipao is an elegant form of Chinese clothing that originates from the Manchu Nationality. In the Qing Dynasty, it was a loose robe worn by royal women / specially for royal women.',
        source: '2016.06 六级',
      },
    ],
  },
  {
    id: 'festival',
    name: '传统节日类',
    zhTemplate: 'XXX 节日是中国的传统节日。在农历…月…日，有…年的历史。在这一天，人们会…，也会…。',
    enTemplate:
      'XX Festival is a Chinese traditional festival, on _____ of the lunar calendar, with a history of ___ years. On this day, people will ____ and ____.',
    examples: [
      {
        zh: '中秋节在农历八月十五，是人们拜月的节日，这天夜晚皓月当空，人们合家团聚，共赏明月。',
        en: 'August 15th on the lunar calendar is a day for people worshiping the moon. On this night, under the bright full moon, families reunite and enjoy the beauty of the moon together.',
        source: '2013.12 六级',
      },
    ],
  },
  {
    id: 'socio-economic',
    name: '社会经济类',
    zhTemplate: '随着…的发展，…的人数以…速度增长，并且…达到…水平。',
    enTemplate:
      'With the development of ___, the number of people ___ has increased at a/an ___ pace, and ___ has reached a/an ___ level.\n\n或：As ___ booms, there is a/an ___ increase in the number of people ___, with ___ having reached a/an ___ level.',
    examples: [
      {
        zh: '随着中国经济的蓬勃发展，学汉语的人数迅速增加，使汉语成了世界上人们最爱学的语言之一。',
        en: 'As China’s economy booms, there has been a dramatic increase in the number of people learning Chinese, making it one of the most popular languages to learn in the world.',
        source: '2016.12 六级',
      },
      {
        zh: '这一时期，经济发达，商业繁荣，社会秩序稳定，甚至边境也对外开放。随着城市化和财富的增加，艺术和文学也繁荣起来。',
        en: 'During this period, China enjoyed a prosperous era with a highly developed economy and thriving commerce. The social order remained stable, and even the borders were open to foreign trade. With the process of urbanization and the accumulation of wealth, art and literature also flourished / thrived.',
        source: '2017.06 六级',
      },
    ],
  },
  {
    id: 'scenic-building',
    name: '景点建筑类',
    zhTemplate: 'XXX 位于中国某省某地，距…多少公里，海拔…，占地面积…平方公里。这里有 XX，建于…朝代，有…年的历史。',
    enTemplate:
      'XXX is located in _____, _____ kilometers away from _____, at an elevation of _____, covering an area of _____ square kilometers. It features XX, built during the ____ Dynasty/period, with a history of ___ years.',
    examples: [
      {
        zh: '青藏铁路是世界上最高最长的高原铁路，全长 1956 公里，其中有 960 公里在海拔 4000 多米以上，是连接西藏和中国其他地区的第一条铁路。',
        en: 'The Qinghai-Xizang Railway, which is 1,956 kilometers long, is the highest and longest railway on the plateau in the world, with 960 kilometers at an altitude of over 4,000 meters. It is the first railway connecting Xizang with other parts of China.',
        source: '2020.12 六级',
      },
      {
        zh: '珠江是华南一大河系，流经广州市，是中国第三长的河流，仅次于长江和黄河。珠江三角洲是中国最发达的地区之一，面积约 11,000 平方公里。',
        en: 'As a major river system in Southern China, the Pearl River, flowing through Guangzhou, is the third longest river in China, after the Yangtze River and the Yellow River. The Pearl River Delta is one of the most developed regions in China, covering an area of approximately 11,000 square kilometers.',
        source: '2017.06',
      },
    ],
  },
];

/* ============================== 综合测试 ============================== */

export const CET6_TRANSLATION_TEST_META = {
  title: '六级翻译综合测试（一）',
  totalScore: 100,
  sections: [
    { name: '一、高频词汇速记', score: 20, minutes: 10 },
    { name: '二、短语搭配填空', score: 20, minutes: 10 },
    { name: '三、句式结构翻译', score: 30, minutes: 15 },
    { name: '四、综合翻译实战', score: 30, minutes: 20 },
    { name: '五、易错点辨析', score: 10, minutes: 5 },
  ],
  homework: '将「综合翻译实战」两题整理到错题本，用红笔标注所用模板结构。',
};

export const CET6_VOCAB_QUIZ: Cet6VocabQuizItem[] = [
  { id: 'v1', zh: '老龄化社会', answer: 'aging society', options: ['aging society', 'aged community', 'old-age society', 'elderly nation'] },
  { id: 'v2', zh: '可持续发展', answer: 'sustainable development', options: ['sustainable development', 'sustained growth', 'steady development', 'renewable progress'] },
  { id: 'v3', zh: '人口老龄化', answer: 'population aging', options: ['population aging', 'aging population rate', 'demographic decline', 'population ageing trend'] },
  { id: 'v4', zh: '出台政策', answer: 'introduce policies', options: ['introduce policies', 'make policy', 'launch rules', 'issue law'] },
  { id: 'v5', zh: '交通拥堵', answer: 'traffic congestion', options: ['traffic congestion', 'traffic jam', 'road block', 'traffic crowd'] },
  { id: 'v6', zh: '四大发明', answer: 'the four great inventions', options: ['the four great inventions', 'the four major creations', 'four ancient findings', 'the great four discoveries'] },
  { id: 'v7', zh: '活字印刷', answer: 'movable-type printing', options: ['movable-type printing', 'moving printing', 'type printing', 'flexible press'] },
  { id: 'v8', zh: '名胜古迹', answer: 'places of interest', options: ['places of interest', 'famous sites', 'scenic spots', 'historic places'] },
  { id: 'v9', zh: '生物多样性', answer: 'biodiversity', options: ['biodiversity', 'biological variety', 'ecological diversity', 'species variety'] },
  { id: 'v10', zh: '革命摇篮', answer: 'cradle of revolution', options: ['cradle of revolution', 'revolutionary origin', 'birth of revolution', 'revolution base'] },
];

export const CET6_PHRASE_TASKS: Cet6PhraseTask[] = [
  {
    id: 'p1',
    zh: '随着中国经济的发展，学汉语的人数迅速增加。',
    sentence:
      '______ China’s economy ______, there has been a dramatic ______ in the ______ of people learning Chinese.',
    answers: ['As', 'booms', 'increase', 'number'],
  },
  {
    id: 'p2',
    zh: '赵州桥总长 50.82 米，始建于公元 605 年左右的隋朝。',
    sentence:
      '______ a total length of 50.82 m, the Zhaozhou Bridge ______ ______ in the Sui Dynasty around 605 AD.',
    answers: ['With', 'was built'],
  },
  {
    id: 'p3',
    zh: '旗袍是一种雅致的中国服饰，源于中国的满族。',
    sentence:
      'The qipao is an elegant form of Chinese clothing that ______ ______ the Manchu Nationality.',
    answers: ['originates from'],
  },
  {
    id: 'p4',
    zh: '云贵高原大部分位于云南、贵州省境内，总面积约 50 万平方公里。',
    sentence:
      '______ of the Yunnan-Guizhou Plateau is ______ in Yunnan and Guizhou Provinces, ______ a total area of about 500,000 square kilometers.',
    answers: ['Most', 'located', 'With / covering'],
  },
  {
    id: 'p5',
    zh: '云南居住着 25 个少数民族，他们大多有自己的语言习俗和宗教。',
    sentence:
      'Yunnan province is ______ ______ 25 ethnic minorities, ______ of ______ have their own languages, customs and religions.',
    answers: ['home to', 'most', 'whom'],
  },
];

export const CET6_SENTENCE_TASKS: Cet6SentenceTask[] = [
  {
    id: 's1',
    template: '【传统文化类模板】Chinese XX, originated in / can be traced back to the ___ period/dynasty. Later, XX was a symbol of ___ / XX came to symbolize ___. In the traditional culture, it was / was regarded as ___.',
    zh: '中国武术起源于古代防身自卫、狩猎劳作与军事操练的需求。作为中华国粹，武术流派多达数百种，也是全球流传最广的武术运动。',
    reference:
      'Chinese martial arts can be traced back to the needs of self-defense, hunting activities and military training in ancient China. As a national treasure of China, Kung Fu has hundreds of different styles, and is the most widely practiced martial art in the world.',
  },
  {
    id: 's2',
    template: '【社会经济类模板】With the development of ___, the number of people ___ has increased at a/an ___ pace, and ___ has reached a/an ___ level.',
    zh: '随着城市化的发展，私家车数量不断增加，交通问题日益严重。',
    reference:
      'With the development of urbanization, the number of private cars has increased at a rapid pace, and traffic congestion has become increasingly serious.',
  },
  {
    id: 's3',
    template: '【景点建筑类模板】XXX is located in ___, ___ kilometers away from ___, at an elevation of ___, covering an area of ___ square kilometers. It features XX, built during the ___ Dynasty/period, with a history of ___ years.',
    zh: '青藏铁路是世界上最高最长的高原铁路，全长 1956 公里，其中有 960 公里在海拔 4000 多米以上。这是首条连接西藏与国内其他地区的铁路。',
    reference:
      'The Qinghai-Xizang Railway, which is 1,956 kilometers long, is the highest and longest railway on the plateau in the world, with 960 kilometers at an altitude of over 4,000 meters. It is the first railway connecting Xizang with other parts of China.',
  },
];

export const CET6_PASSAGE_TASKS: Cet6PassageTask[] = [
  {
    id: 'passage-1',
    kind: '历史文化类',
    zh: '中国的茶文化源远流长，可以追溯到几千年前。茶不仅是一种饮品，更是中国传统文化的重要组成部分。在唐代，饮茶成为一种社会风尚，陆羽所著的《茶经》是世界上第一部关于茶的专著。如今，中国茶已经走向世界，成为连接中国与世界的文化桥梁。',
    reference:
      'Chinese tea culture has a long history, which can be traced back to thousands of years ago. Tea is not only a beverage, but also an important part of traditional Chinese culture. In the Tang Dynasty, drinking tea became a social fashion. The Classic of Tea written by Lu Yu is the world’s first monograph on tea. Nowadays, Chinese tea has gone abroad and become a cultural bridge connecting China with the world.',
    keyPoints: [
      '源远流长 → has a long history + which can be traced back to',
      '不仅…更是… → not only … but also …',
      '成为社会风尚 → became a social fashion',
      '《茶经》→ The Classic of Tea written by Lu Yu',
      '文化桥梁 → a cultural bridge connecting China with the world',
    ],
  },
  {
    id: 'passage-2',
    kind: '社会经济类',
    zh: '随着人口老龄化的加剧，养老服务体系的建设越来越受到重视。政府出台了一系列政策，鼓励社会力量参与养老服务，提升服务质量。同时，传统的家庭养老模式也在向社区养老、机构养老等多元化模式转变，以满足老年人日益多样化的需求。',
    reference:
      'With the intensification of population aging, the construction of the elderly care service system has been increasingly emphasized. The government has introduced a series of policies to encourage social forces to participate in elderly care services and enhance service quality. Meanwhile, the traditional family-based elderly care model is shifting toward diversified models such as community-based and institution-based care, so as to meet the increasingly diverse needs of the elderly.',
    keyPoints: [
      '随着…的加剧 → With the intensification of …',
      '越来越受到重视 → has been increasingly emphasized',
      '出台一系列政策 → has introduced a series of policies',
      '鼓励社会力量参与 → encourage social forces to participate in',
      '以满足…的需求 → so as to meet the … needs of',
    ],
  },
];

export const CET6_ERROR_SPOTS: Cet6ErrorSpotItem[] = [
  {
    id: 'e1',
    wrong: 'The number of private cars has been increased continuously.',
    analysis: '语态错误（increase 为不及物动词，不用被动）',
    right: 'The number of private cars has increased continuously.',
  },
  {
    id: 'e2',
    wrong: 'Because the rapid development of economy...',
    analysis: '连词误用（because 后接句子，名词短语用 because of）',
    right: 'Because of the rapid development of economy...',
  },
  {
    id: 'e3',
    wrong: 'The qipao is originated from the Manchu Nationality.',
    analysis: '语态错误（originate 为不及物动词，不用被动）',
    right: 'The qipao originates from the Manchu Nationality.',
  },
  {
    id: 'e4',
    wrong: 'There are 25 ethnic minorities live in Yunnan.',
    analysis: '句式杂糅（there be 句型与谓语动词冲突）',
    right: 'The province is home to 25 ethnic minorities. / There are 25 ethnic minorities living in Yunnan.',
  },
  {
    id: 'e5',
    wrong: 'With the development of urbanization, the traffic jam is increasingly serious.',
    analysis: '搭配不当（jam 为可数名词，需用复数或改用 congestion）',
    right: 'With the development of urbanization, traffic congestion is increasingly serious.',
  },
];
