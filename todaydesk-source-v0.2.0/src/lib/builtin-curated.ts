/**
 * 人工筛选的内置金句（按语言分册），每条尽量附带简短详情：
 * 作者生平、金句解析、背景介绍、相关故事。详情按原语言撰写，后续可继续扩充。
 */
export type BuiltinQuoteLang = "zh" | "en" | "ja" | "ko" | "fr" | "de" | "es";

export type QuoteDetails = {
  authorBio?: string;
  analysis?: string;
  background?: string;
  /** 创作时间（目前古诗词逐篇背景提供） */
  createdAt?: string;
  /** 诗人创作时的年龄（约数） */
  poetAge?: string;
  story?: string;
};

export type CuratedQuote = {
  lang: BuiltinQuoteLang;
  text: string;
  /** 中文译文（中文原创不填） */
  translation?: string;
  author?: string;
  title?: string;
  dynasty?: string;
  details?: QuoteDetails;
};

export const BUILTIN_QUOTE_LANGS: { id: BuiltinQuoteLang; label: string }[] = [
  { id: "zh", label: "中文" },
  { id: "en", label: "English" },
  { id: "ja", label: "日本語" },
  { id: "ko", label: "한국어" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" },
  { id: "es", label: "Español" },
];

export function isBuiltinQuoteLang(value: unknown): value is BuiltinQuoteLang {
  return (
    value === "zh" ||
    value === "en" ||
    value === "ja" ||
    value === "ko" ||
    value === "fr" ||
    value === "de" ||
    value === "es"
  );
}

export const BUILTIN_CURATED: CuratedQuote[] = [
  // ===== 中文：经典诗句与名句 =====
  {
    lang: "zh",
    text: "山重水复疑无路，柳暗花明又一村。",
    author: "陆游",
    title: "游山西村",
    dynasty: "宋",
    details: {
      authorBio: "陆游（1125—1210），南宋爱国诗人，一生力主抗金，留下九千余首诗作，风格沉郁而真挚。",
      analysis: "写山间行路时看似无路可走，转个弯却见村庄出现在花柳之间；常用来比喻困境中仍有转机。",
      background: "作于陆游被罢官闲居山阴期间，他游历乡间，写下这首描绘农村风物的七律。",
      story: "「柳暗花明」后来成为成语，常被用来安慰身处低谷的人：再往前走一步，也许就是新的天地。",
    },
  },
  {
    lang: "zh",
    text: "长风破浪会有时，直挂云帆济沧海。",
    author: "李白",
    title: "行路难·其一",
    dynasty: "唐",
    details: {
      authorBio: "李白（701—762），唐代浪漫主义诗人，诗风豪放飘逸，被后世称为「诗仙」。",
      analysis: "尽管前路艰难，仍相信终有一天能乘长风破万里浪，表达不屈的自信与远大抱负。",
      background: "李白离开长安时写下《行路难》，抒发了仕途受挫后的苦闷与不甘。",
      story: "诗中借「长风破浪」化用南朝宗悫「愿乘长风破万里浪」的豪言，成为后世激励人心的名句。",
    },
  },
  {
    lang: "zh",
    text: "会当凌绝顶，一览众山小。",
    author: "杜甫",
    title: "望岳",
    dynasty: "唐",
    details: {
      authorBio: "杜甫（712—770），唐代现实主义诗人，作品被称为「诗史」，对后世影响深远。",
      analysis: "诗人想象登上泰山之巅，俯瞰群山都变得渺小，表达勇攀高峰、俯瞰天下的壮志。",
      background: "这是杜甫青年时期漫游齐赵时所作，是他现存最早的诗之一。",
      story: "全诗没有出现「望」字，却句句写望岳；结尾两句成为形容志向高远的常用表达。",
    },
  },
  {
    lang: "zh",
    text: "海内存知己，天涯若比邻。",
    author: "王勃",
    title: "送杜少府之任蜀州",
    dynasty: "唐",
    details: {
      authorBio: "王勃（650—676），初唐四杰之一，少年成名，诗文清新刚健。",
      analysis: "只要四海之内还有知心朋友，纵使相隔天涯，也像邻居一样亲近；一扫送别诗的伤感。",
      background: "友人杜少府将赴蜀州任职，王勃写诗送别，以豁达胸襟宽慰对方。",
      story: "「海内存知己，天涯若比邻」后来常被用来表达跨越距离的友情。",
    },
  },
  {
    lang: "zh",
    text: "但愿人长久，千里共婵娟。",
    author: "苏轼",
    title: "水调歌头·明月几时有",
    dynasty: "宋",
    details: {
      authorBio: "苏轼（1037—1101），北宋文学家、书画家，豪放词派代表，一生屡遭贬谪而旷达乐观。",
      analysis: "只愿思念的人平安长久，即使相隔千里，也能共同欣赏同一轮明月。",
      background: "丙辰中秋，苏轼在密州怀念弟弟苏辙，饮酒赏月后写下这首词。",
      story: "「婵娟」指月亮；这两句成为中秋思念与祝愿的经典表达。",
    },
  },
  {
    lang: "zh",
    text: "采菊东篱下，悠然见南山。",
    author: "陶渊明",
    title: "饮酒·其五",
    dynasty: "东晋",
    details: {
      authorBio: "陶渊明（约365—427），东晋田园诗人，曾不为五斗米折腰，归隐田园。",
      analysis: "在东篱下采菊，不经意间抬头望见南山，写出归隐生活的闲适与自然之趣。",
      background: "《饮酒》组诗写于陶渊明归隐之后，借饮酒抒写对田园与自然的体悟。",
      story: "「悠然见南山」的「见」字历来被称道，写出了人与山不期而遇的瞬间。",
    },
  },
  {
    lang: "zh",
    text: "行到水穷处，坐看云起时。",
    author: "王维",
    title: "终南别业",
    dynasty: "唐",
    details: {
      authorBio: "王维（约701—761），唐代诗人、画家，山水田园诗代表，有「诗佛」之称。",
      analysis: "走到溪水尽头便坐下来看云起云涌，表现随遇而安、超越得失的心境。",
      background: "王维晚年隐居辋川，在终南山下过着半官半隐的生活，写下这首诗。",
      story: "这两句常被用来形容人生走到看似尽头处，换一个角度仍能看到新的风景。",
    },
  },
  {
    lang: "zh",
    text: "问渠那得清如许？为有源头活水来。",
    author: "朱熹",
    title: "观书有感·其一",
    dynasty: "宋",
    details: {
      authorBio: "朱熹（1130—1200），南宋理学家、教育家，整理注释儒家经典，影响深远。",
      analysis: "池水为何如此清澈？因为有源头不断送来活水；比喻读书学习要不断汲取新知。",
      background: "朱熹以池塘观书有感而作，用自然景象说明治学与修身的道理。",
      story: "「源头活水」后来成为成语，常用来比喻事物发展的根本动力。",
    },
  },
  {
    lang: "zh",
    text: "纸上得来终觉浅，绝知此事要躬行。",
    author: "陆游",
    title: "冬夜读书示子聿",
    dynasty: "宋",
    details: {
      authorBio: "陆游（1125—1210），南宋爱国诗人，诗作近万首，晚年仍勤奋读书写作。",
      analysis: "从书本上得到的知识终究不够深刻，真正理解一件事必须亲自实践。",
      background: "陆游冬夜读书时写给儿子陆子聿，教导他读书与践行相结合。",
      story: "这两句常被引用来说明「知行合一」的重要性。",
    },
  },
  {
    lang: "zh",
    text: "欲穷千里目，更上一层楼。",
    author: "王之涣",
    title: "登鹳雀楼",
    dynasty: "唐",
    details: {
      authorBio: "王之涣（688—742），盛唐诗人，与高适、王昌龄齐名；传世诗作仅数首，却以《登鹳雀楼》《凉州词》流芳千古。",
      analysis: "若想望见千里之外的风光，就要再登上一层楼；既写登高望远，也比喻想有更大的收获，就要付出更多的努力。",
      background: "诗人登上蒲州鹳雀楼，远眺黄河与中条山，写下这首五言绝句。",
      story: "全诗只有二十个字，前两句写景、后两句说理，是唐诗中以景寓理的典范，千百年来广为传诵。",
    },
  },
  {
    lang: "zh",
    text: "路漫漫其修远兮，吾将上下而求索。",
    author: "屈原",
    title: "离骚",
    dynasty: "战国",
    details: {
      authorBio: "屈原（约前340—前278），战国时期楚国诗人、政治家，楚辞的开创者，代表作有《离骚》《九歌》《天问》。",
      analysis: "前方的道路漫长而遥远，但我仍将上天入地、不懈追寻；表达了在困境中坚持理想、百折不挠的执着。",
      background: "出自《离骚》，是屈原在政治理想受挫、遭谗被疏后写下的长篇抒情诗。",
      story: "这句诗流传两千余年，今天常被用来形容对理想与真理的不懈追求。",
    },
  },
  {
    lang: "zh",
    text: "沉舟侧畔千帆过，病树前头万木春。",
    author: "刘禹锡",
    title: "酬乐天扬州初逢席上见赠",
    dynasty: "唐",
    details: {
      authorBio: "刘禹锡（772—842），中唐诗人、哲学家，有「诗豪」之称，与白居易并称「刘白」。",
      analysis: "沉船旁边仍有千帆竞发，病树前头已是万木逢春；比喻新事物必将取代旧事物，也劝人不必为一时失意消沉。",
      background: "刘禹锡被贬二十余年后奉召回京，途经扬州与白居易重逢；白居易赠诗为他鸣不平，他写下此诗作答。",
      story: "白居易读后赞叹这两句「神妙」，后世也常借它形容困境中生生不息的新气象。",
    },
  },

  // ----- 中文：典籍格言、谚语与现代名言 -----
  {
    lang: "zh",
    text: "学而不思则罔，思而不学则殆。",
    author: "孔子",
    title: "论语·为政",
    dynasty: "春秋",
    details: {
      authorBio: "孔子（前551—前479），名丘，字仲尼，春秋时期思想家、教育家，儒家学派创始人，言行由弟子辑为《论语》。",
      analysis: "只读书而不思考，就会迷惘无所得；只空想而不读书，就会疑惑不安。强调学习与思考必须结合。",
      background: "出自《论语·为政》，是孔子谈治学方法的名言。",
      story: "朱熹注解说：「不求诸心，故昏而无得；不习其事，故危而不安。」后人常以此句提醒读书要边学边想。",
    },
  },
  {
    lang: "zh",
    text: "知人者智，自知者明。胜人者有力，自胜者强。",
    author: "老子",
    title: "道德经·第三十三章",
    dynasty: "春秋",
    details: {
      authorBio: "老子，姓李名耳，春秋时期思想家，道家学派创始人，著有《道德经》。",
      analysis: "能识别人是智慧，能认清自己才是高明；能战胜别人是有力量，能战胜自己才是真正的强大。",
      background: "出自《道德经》第三十三章，老子由外向内层层递进，谈修养与自省。",
      story: "后世常用「自知者明」「自胜者强」勉励人正视自己，因为战胜自己的力量才最难得。",
    },
  },
  {
    lang: "zh",
    text: "千里之行，始于足下。",
    author: "老子",
    title: "道德经·第六十四章",
    dynasty: "春秋",
    details: {
      authorBio: "老子，姓李名耳，春秋时期思想家，道家学派创始人，著有《道德经》。",
      analysis: "千里的远行，是从脚下第一步开始的；比喻远大的目标要从眼前的小事做起。",
      background: "出自《道德经》第六十四章，原句连读为「合抱之木，生于毫末；九层之台，起于累土；千里之行，始于足下」。",
      story: "这句话常被用来勉励人脚踏实地，不轻视每一小步的积累。",
    },
  },
  {
    lang: "zh",
    text: "天行健，君子以自强不息。",
    author: "佚名",
    title: "周易·乾卦",
    dynasty: "先秦",
    details: {
      authorBio: "《周易》本为上古占筮之书，后经儒家阐发为群经之首，非一人一时之作。",
      analysis: "天体的运行刚健有力、永不停息；君子应效法天道，不断奋发向上。",
      background: "出自《周易·乾卦·象传》，与「地势坤，君子以厚德载物」并称。",
      story: "「自强不息」后来成为中华民族精神的重要表述，也常被引用为校训。",
    },
  },
  {
    lang: "zh",
    text: "不积跬步，无以至千里；不积小流，无以成江海。",
    author: "荀子",
    title: "劝学",
    dynasty: "战国",
    details: {
      authorBio: "荀子（约前313—前238），战国末期思想家、教育家，儒家代表人物，著有《荀子》。",
      analysis: "不一步步积累，就无法到达千里之外；不汇聚细流，就无法形成江海。说明积累的重要。",
      background: "出自《荀子·劝学》，全文以比喻论证学习贵在积累、坚持与专一。",
      story: "「跬步」指半步；这句话常用来勉励人重视日常的微小进步。",
    },
  },
  {
    lang: "zh",
    text: "非淡泊无以明志，非宁静无以致远。",
    author: "诸葛亮",
    title: "诫子书",
    dynasty: "三国",
    details: {
      authorBio: "诸葛亮（181—234），三国时期蜀汉丞相，政治家、军事家，著有《出师表》《诫子书》。",
      analysis: "不看轻名利就无法明确志向，不保持宁静就无法达到深远的目标。",
      background: "出自诸葛亮写给儿子诸葛瞻的家书《诫子书》。",
      story: "原文前句为「夫君子之行，静以修身，俭以养德」，可见是他对儿子修身治学的叮咛。",
    },
  },
  {
    lang: "zh",
    text: "为天地立心，为生民立命，为往圣继绝学，为万世开太平。",
    author: "张载",
    title: "横渠四句",
    dynasty: "宋",
    details: {
      authorBio: "张载（1020—1077），北宋思想家、教育家，关学创始人，世称横渠先生。",
      analysis: "为天地确立生生不息之心，为百姓安顿性命，继承先贤将绝的学问，为后世开创长久的太平。",
      background: "这是张载治学立身的宗旨，后人概括为「横渠四句」，常视为中国知识分子的理想追求。",
      story: "四句话层层递进，从天地、生民到往圣、万世，格局宏阔，至今仍被广泛传诵。",
    },
  },
  {
    lang: "zh",
    text: "读万卷书，行万里路。",
    author: "董其昌",
    title: "画旨",
    dynasty: "明",
    details: {
      authorBio: "董其昌（1555—1636），明代书画家、理论家，松江华亭人，倡导「南北宗论」。",
      analysis: "既要多读书，也要多游历实践，把书本知识与亲身见闻结合起来。",
      background: "出自董其昌《画旨》，原句为「读万卷书，行万里路，胸中脱去尘浊，自然丘壑内营」。",
      story: "这句话后来成为倡导知行合一的常用格言。",
    },
  },
  {
    lang: "zh",
    text: "其实地上本没有路，走的人多了，也便成了路。",
    author: "鲁迅",
    title: "故乡",
    dynasty: "现代",
    details: {
      authorBio: "鲁迅（1881—1936），原名周树人，中国现代文学家、思想家，新文化运动代表人物。",
      analysis: "路是人走出来的；比喻希望与未来需要人们共同去开拓，而不是坐等。",
      background: "出自鲁迅小说《故乡》的结尾，写「我」离开故乡时想到希望。",
      story: "原文前面说「希望本是无所谓有，无所谓无的」，这句话因哲理深刻而广为传诵。",
    },
  },
  {
    lang: "zh",
    text: "路遥知马力，日久见人心。",
    author: "佚名",
    title: "增广贤文",
    dynasty: "明",
    details: {
      authorBio: "《增广贤文》为明代辑录的民间格言集，汇集谚语、格言，作者不详。",
      analysis: "路途遥远才能看出马的耐力，相处久了才能看清一个人的内心。",
      background: "这是流传极广的民间谚语，被收入《增广贤文》等蒙学读物。",
      story: "常用来提醒人：认清一个人需要时间，不必急于下结论。",
    },
  },
  {
    lang: "zh",
    text: "生于忧患，死于安乐。",
    author: "孟子",
    title: "孟子·告子下",
    dynasty: "战国",
    details: {
      authorBio: "孟子（约前372—前289），名轲，战国时期思想家、教育家，儒家代表人物，被尊为「亚圣」。",
      analysis: "忧患使人奋发图强而得以生存，安逸享乐则使人沉沦衰亡。",
      background: "出自《孟子·告子下》，是孟子论「天将降大任」时提出的观点。",
      story: "这句话常被用作警世格言，提醒人们居安思危。",
    },
  },
  // ===== English =====
  {
    lang: "en",
    text: "Stay hungry, stay foolish.",
    translation: "求知若饥，虚心若愚。",
    author: "Steve Jobs",
    details: {
      authorBio: "Steve Jobs (1955–2011) co-founded Apple and shaped the modern personal computer, music, and phone industries.",
      analysis: "A call to keep curiosity and humility: never stop learning, and never be afraid to look naive while trying something new.",
      background: "Jobs closed his famous 2005 Stanford commencement speech with these words, borrowed from the farewell issue of The Whole Earth Catalog.",
      story: "The phrase originally appeared under a photograph of an early country road in the final Whole Earth Catalog in 1974.",
    },
  },
  {
    lang: "en",
    text: "The only way to do great work is to love what you do.",
    translation: "成就伟业的唯一途径，是热爱你所做的事。",
    author: "Steve Jobs",
    details: {
      authorBio: "Steve Jobs (1955–2011) was an American entrepreneur and co-founder of Apple and Pixar.",
      analysis: "Great work grows from genuine love for the craft; without that interest, even success feels hollow.",
      background: "From Jobs's 2005 Stanford commencement address, where he urged graduates to find work they believe in.",
      story: "He advised graduates not to settle: keep looking until the work feels right, because we spend much of our lives doing it.",
    },
  },
  {
    lang: "en",
    text: "It always seems impossible until it's done.",
    translation: "事情在做成之前，总显得不可能。",
    author: "Nelson Mandela",
    details: {
      authorBio: "Nelson Mandela (1918–2013) was a South African anti-apartheid leader and the country's first Black president.",
      analysis: "Difficult goals look unreachable from the outside; the only proof of possibility is finishing them.",
      background: "A saying widely attributed to Mandela, reflecting his long struggle for freedom in South Africa.",
      story: "Mandela spent 27 years in prison before leading South Africa through its democratic transition.",
    },
  },
  {
    lang: "en",
    text: "Knowing yourself is the beginning of all wisdom.",
    translation: "认识自己，是一切智慧的开端。",
    author: "Aristotle",
    details: {
      authorBio: "Aristotle (384–322 BCE) was a Greek philosopher, student of Plato, and teacher of Alexander the Great.",
      analysis: "Self-knowledge comes first because only when we understand our limits, motives, and habits can we grow.",
      background: "Traditionally attributed to Aristotle, this idea echoes the inscription at Delphi: 'Know thyself.'",
      story: "The Delphic maxim was carved above the Temple of Apollo and guided many ancient Greek thinkers.",
    },
  },
  {
    lang: "en",
    text: "The journey of a thousand miles begins with a single step.",
    translation: "千里之行，始于足下。",
    author: "Lao Tzu",
    title: "Tao Te Ching",
    details: {
      authorBio: "Lao Tzu was a legendary ancient Chinese philosopher, traditionally credited with writing the Tao Te Ching.",
      analysis: "Every large undertaking starts with one small, concrete action; the first step matters more than fear of the distance.",
      background: "From Chapter 64 of the Tao Te Ching, a foundational text of Daoism.",
      story: "The original Chinese line, 千里之行，始于足下, is still quoted today when starting a long project.",
    },
  },
  {
    lang: "en",
    text: "We are all in the gutter, but some of us are looking at the stars.",
    translation: "我们都身处阴沟，但仍有人仰望星空。",
    author: "Oscar Wilde",
    title: "Lady Windermere's Fan",
    details: {
      authorBio: "Oscar Wilde (1854–1900) was an Irish poet, playwright, and wit, famous for The Picture of Dorian Gray.",
      analysis: "Life can be difficult and unfair, yet some people keep looking upward, toward beauty and hope.",
      background: "Spoken by Lord Darlington in Wilde's 1892 play Lady Windermere's Fan.",
      story: "The line became a popular image of maintaining hope in hard circumstances.",
    },
  },
  {
    lang: "en",
    text: "Still I rise.",
    translation: "我仍将奋起。",
    author: "Maya Angelou",
    title: "Still I Rise",
    details: {
      authorBio: "Maya Angelou (1928–2014) was an American poet, memoirist, and civil rights activist.",
      analysis: "A short, defiant refusal to be defeated; whatever happens, the speaker will get up again.",
      background: "The title and refrain of Angelou's 1978 poem celebrating resilience and Black pride.",
      story: "The poem was published in her collection And Still I Rise and remains a widely recited anthem of perseverance.",
    },
  },
  {
    lang: "en",
    text: "Life is like riding a bicycle. To keep your balance, you must keep moving.",
    translation: "生活就像骑自行车，要保持平衡，就得不断前行。",
    author: "Albert Einstein",
    details: {
      authorBio: "Albert Einstein (1879–1955) was a theoretical physicist whose theory of relativity changed modern physics.",
      analysis: "Balance in life is dynamic rather than static: progress and small actions keep us steady.",
      background: "Einstein wrote this line in a 1930 letter to his son Eduard, encouraging him in a difficult period.",
      story: "It is often quoted as practical advice about adapting to change and staying engaged.",
    },
  },
  {
    lang: "en",
    text: "What you do makes a difference, and you have to decide what kind of difference you want to make.",
    translation: "你的行动会带来改变，而你要决定带来怎样的改变。",
    author: "Jane Goodall",
    details: {
      authorBio: "Jane Goodall is a British primatologist and conservationist, known for her long study of chimpanzees at Gombe.",
      analysis: "Every choice has an effect; the meaningful question is not whether we matter, but how we choose to matter.",
      background: "Goodall has long encouraged young people through her Roots & Shoots conservation program.",
      story: "She began studying wild chimpanzees in Tanzania in 1960 and later became a global environmental advocate.",
    },
  },
  {
    lang: "en",
    text: "It does not matter how slowly you go as long as you do not stop.",
    translation: "走得慢没关系，只要不停下脚步。",
    author: "Confucius",
    details: {
      authorBio: "Confucius (551–479 BCE) was a Chinese teacher, philosopher, and founder of Confucianism.",
      analysis: "Persistence matters more than speed; steady effort eventually covers the distance.",
      background: "A widely quoted saying attributed to Confucius, often used in the context of self-cultivation.",
      story: "The idea parallels many teachings in The Analects about continual learning and self-improvement.",
    },
  },
  {
    lang: "en",
    text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    translation: "我们由反复做的事情构成。所以卓越不是一种行为，而是一种习惯。",
    author: "Will Durant",
    details: {
      authorBio: "Will Durant (1885–1981) was an American historian and philosopher, author of The Story of Civilization.",
      analysis: "Character and excellence are formed by repetition, not by a single heroic moment.",
      background: "The line appears in Durant's 1926 book The Story of Philosophy as a summary of Aristotle's ethics.",
      story: "Because Durant was explaining Aristotle, the quote is frequently misattributed to Aristotle himself.",
    },
  },
  {
    lang: "en",
    text: "The best time to plant a tree was twenty years ago. The second best time is now.",
    translation: "种一棵树最好的时间是二十年前，其次是现在。",
    author: "Chinese proverb",
    details: {
      authorBio: "A traditional Chinese proverb rather than the words of a single named author.",
      analysis: "If you missed an earlier chance, start today; delay only makes the cost higher.",
      background: "A modern English rendering of a Chinese saying about timing and action.",
      story: "It is often shared as encouragement for learning a skill, saving money, or beginning healthy habits.",
    },
  },

  // ===== 日本語 =====
  {
    lang: "ja",
    text: "雨ニモマケズ 風ニモマケズ",
    translation: "不惧风雨。",
    author: "宮沢賢治",
    title: "雨ニモマケズ",
    details: {
      authorBio: "宮沢賢治（1896—1933）は岩手県出身の詩人・童話作家。農学校の教師として地域に尽くし、『銀河鉄道の夜』などを残しました。",
      analysis: "雨や風、雪や暑さにも負けず、自分のことより人のために生きる強い意志を表す言葉です。",
      background: "手帳に書き残された詩で、東北の自然と暮らしに向き合った賢治の姿勢が表れています。",
      story: "「雨ニモマケズ」は後世に広く知られ、東日本大震災の後にもよく引用されました。",
    },
  },
  {
    lang: "ja",
    text: "吾輩は猫である。名前はまだ無い。",
    translation: "我是猫。还没有名字。",
    author: "夏目漱石",
    title: "吾輩は猫である",
    details: {
      authorBio: "夏目漱石（1867—1916）は近代日本を代表する小説家。英文学を学び、東大で教鞭を取りました。",
      analysis: "猫の視点から人間社会を風刺する軽妙な出だしで、ユーモアと批評精神を感じさせます。",
      background: "1905年に雑誌『ホトトギス』で連載が始まった漱石の処女小説の冒頭です。",
      story: "この一節は近代日本語文学でもっとも有名な書き出しの一つとされています。",
    },
  },
  {
    lang: "ja",
    text: "ゆく河の流れは絶えずして、しかももとの水にあらず。",
    translation: "奔流不息的河水，却已不是原来的水。",
    author: "鴨長明",
    title: "方丈記",
    details: {
      authorBio: "鴨長明（1155頃—1216）は平安末期から鎌倉初期の歌人・随筆家。世の無常を見つめました。",
      analysis: "川の流れは止まらないが、その水は常に新しい。万物が移り変わる無常観を象徴する一文です。",
      background: "『方丈記』の冒頭で、災害や社会の変化を経た作者の視点が語られています。",
      story: "この書き出しは『徒然草』と並び、日本三大随筆の名文として知られます。",
    },
  },
  {
    lang: "ja",
    text: "春はあけぼの。",
    translation: "春天是破晓时分最好。",
    author: "清少納言",
    title: "枕草子",
    details: {
      authorBio: "清少納言は平安時代の女房・歌人。宮中に仕え、鋭い感性で『枕草子』を書きました。",
      analysis: "季節ごとに美しいと感じる時間を簡潔に描き、もののあわれを捉える感性が光ります。",
      background: "『枕草子』の有名な冒頭で、四季それぞれの情趣が綴られています。",
      story: "この一文は日本文学で最も親しまれている書き出しの一つです。",
    },
  },
  {
    lang: "ja",
    text: "七転び八起き",
    translation: "七次跌倒，第八次也要站起来。",
    details: {
      authorBio: "古くから伝わる日本のことわざで、特定の作者はいません。",
      analysis: "何度失敗しても、そのたびに立ち上がることの大切さを表します。",
      background: "七福神の縁起物であるだるまにも通じる、日本で広く親しまれる言葉です。",
      story: "選挙や受験など、再挑戦を支える言葉としてよく使われます。",
    },
  },
  {
    lang: "ja",
    text: "一期一会",
    translation: "一生只有一次的相遇。",
    details: {
      authorBio: "茶道の精神を表す言葉で、千利休らによって伝えられました。",
      analysis: "同じ場面は二度と来ないと考え、目の前の出会いを大切にする姿勢を表します。",
      background: "茶会で一服の茶を点てる際の心構えとして生まれた言葉です。",
      story: "現代では人との出会いや旅の一瞬を大切にする意味で広く使われています。",
    },
  },
  {
    lang: "ja",
    text: "継続は力なり",
    translation: "坚持就是力量。",
    details: {
      authorBio: "日本で広く知られることわざ・標語で、特定の作者は確定していません。",
      analysis: "小さな努力でも続けることで大きな力になるという教えです。",
      background: "努力を重んじる日本の価値観を端的に表す言葉として定着しました。",
      story: "部活動や勉強、仕事などで目標を掲げる際によく引用されます。",
    },
  },
  {
    lang: "ja",
    text: "明日は明日の風が吹く",
    translation: "明天自有明天的风。",
    details: {
      authorBio: "日本のことわざで、特定の作者はいません。",
      analysis: "先のことを心配しすぎず、その日その日を前向きに生きようという意味です。",
      background: "天気や自然の移ろいになぞらえた庶民の知恵として伝わってきました。",
      story: "落ち込んだときや先が見えないときに、肩の力を抜く言葉として使われます。",
    },
  },
  {
    lang: "ja",
    text: "井の中の蛙大海を知らず",
    translation: "井底之蛙，不知大海。",
    details: {
      authorBio: "古くから伝わる日本の故事成語で、特定の作者はいません。『荘子』の「井蛙」の寓話に由来するとされます。",
      analysis: "狭い世界だけにいては、広い世界のことを知らないという戒めです。視野を広く持つ大切さを説いています。",
      background: "井戸の中に住む蛙が、海を見たことのある亀から大海の広さを聞いて驚くという中国の寓話が源とされます。",
      story: "現代では、自分の経験や知識に閉じこもらず、外の世界に目を向けようと自戒するときによく使われます。",
    },
  },
  {
    lang: "ja",
    text: "石の上にも三年",
    translation: "石上坐三年，功到自然成。",
    details: {
      authorBio: "日本に古くから伝わることわざで、特定の作者はいません。",
      analysis: "冷たい石の上でも三年座り続ければ温まるということから、辛抱強く続ければ必ず成果が出るという教えです。",
      background: "修行や奉公の場で、忍耐と継続の大切さを説く言葉として受け継がれてきました。",
      story: "勉強や部活動、仕事でなかなか結果が出ないとき、続ける背中を押す言葉としてよく使われます。",
    },
  },
  {
    lang: "ja",
    text: "塵も積もれば山となる",
    translation: "积少成多，聚沙成塔。",
    details: {
      authorBio: "日本に古くから伝わることわざで、仏教の教えに由来するともいわれます。",
      analysis: "ちりも積もり積もれば山のようになる、つまり小さなことでも積み重ねれば大きな成果になるという教えです。",
      background: "中国の『老子』の「合抱の木も毫末より生じる」に通じる、東アジアで広く共有される知恵です。",
      story: "貯金や勉強、毎日の小さな習慣の大切さを語るときによく引かれます。",
    },
  },
  {
    lang: "ja",
    text: "人間万事塞翁が馬",
    translation: "塞翁失马，焉知非福。",
    details: {
      authorBio: "中国の『淮南子』にある故事に由来する日本のことわざで、特定の作者はいません。",
      analysis: "人生の幸不幸は予測できず、一見不幸な出来事が後に幸運につながることもあるという教えです。",
      background: "辺境の老人・塞翁の馬が逃げたが、やがて良馬を連れ戻し、その馬に乗った息子が足を折るという逸話に基づきます。",
      story: "良いことにも悪いことにも一喜一憂せず、落ち着いて受け止めようという言葉として広く使われます。",
    },
  },

  // ===== 한국어 =====
  {
    lang: "ko",
    text: "고생 끝에 낙이 온다.",
    translation: "苦尽甘来。",
    details: {
      authorBio: "오랜 세월 전해 내려온 한국 속담입니다.",
      analysis: "힘든 일이 계속되어도 결국 좋은 날이 온다는 뜻으로, 인내를 북돋아 줍니다.",
      background: "민간에서 입에서 입으로 전해진 속담으로, 어려움을 견디는 지혜를 담고 있습니다.",
      story: "시험이나 취업 준비처럼 긴 노력이 필요한 순간에 자주 쓰입니다.",
    },
  },
  {
    lang: "ko",
    text: "천 리 길도 한 걸음부터.",
    translation: "千里之行，始于足下。",
    details: {
      authorBio: "한국에서 널리 쓰이는 속담입니다.",
      analysis: "아무리 먼 길과 큰 목표도 작은 첫걸음에서 시작된다는 뜻입니다.",
      background: "긴 여정을 비유하여 시작의 중요성을 강조하는 말입니다.",
      story: "새로운 계획을 세울 때 부담을 줄이고 첫 행동을 하도록 격려할 때 사용합니다.",
    },
  },
  {
    lang: "ko",
    text: "티끌 모아 태산.",
    translation: "积少成多。",
    details: {
      authorBio: "한국 속담으로, 작은 것도 모으면 커진다는 뜻입니다.",
      analysis: "작은 노력과 저축, 습관이 쌓여 큰 결과를 만든다는 교훈을 담고 있습니다.",
      background: "티끌 같은 작은 먼지가 쌓여 태산이 된다는 이미지에서 나온 말입니다.",
      story: "저축이나 공부 습관을 이야기할 때 자주 인용됩니다.",
    },
  },
  {
    lang: "ko",
    text: "백지장도 맞들면 낫다.",
    translation: "一张白纸，合力去抬也更轻松。",
    details: {
      authorBio: "한국에서 오래 전해지는 속담입니다.",
      analysis: "혼자서는 힘든 일도 여럿이 함께하면 더 쉽게 해낼 수 있다는 뜻입니다.",
      background: "협동과 나눔의 가치를 강조하는 공동체 문화에서 비롯된 말입니다.",
      story: "팀워크가 중요한 일이나 가사 분담을 이야기할 때 자주 쓰입니다.",
    },
  },
  {
    lang: "ko",
    text: "시작이 반이다.",
    translation: "好的开始是成功的一半。",
    details: {
      authorBio: "한국에서 널리 쓰이는 속담입니다.",
      analysis: "일을 일단 시작하면 가장 어려운 고비를 넘겼다는 뜻으로, 용기를 줍니다.",
      background: "막연한 계획보다 실제로 첫발을 떼는 것이 중요하다는 지혜를 담고 있습니다.",
      story: "새로운 습관을 만들거나 도전을 앞둔 사람에게 자주 건네는 말입니다.",
    },
  },
  {
    lang: "ko",
    text: "아는 길도 물어 가라.",
    translation: "即使认识路，也要边走边问。",
    details: {
      authorBio: "오랜 세월 전해진 한국 속담입니다.",
      analysis: "자신이 안다고 생각해도 겸손하게 확인하며 가라는 뜻입니다.",
      background: "길을 가는 상황을 빗대어 배움과 겸손을 가르치는 말입니다.",
      story: "익숙한 일일수록 방심하지 말라는 조언으로 쓰입니다.",
    },
  },
  {
    lang: "ko",
    text: "우물 안 개구리.",
    translation: "井底之蛙。",
    details: {
      authorBio: "한국 속담으로, 좁은 시야를 경계하는 말입니다.",
      analysis: "자신이 아는 작은 세계만 알고 더 넓은 세상을 모르는 상태를 비유합니다.",
      background: "우물 안에 있는 개구리가 세상이 우물만 한 줄 안다는 이야기에서 유래했습니다.",
      story: "여행이나 독서를 통해 시야를 넓히자는 메시지로 자주 인용됩니다.",
    },
  },
  {
    lang: "ko",
    text: "가는 말이 고와야 오는 말이 곱다.",
    translation: "你说出的话好听，听到的话才会好听。",
    details: {
      authorBio: "한국에서 오래 전해 내려온 속담입니다.",
      analysis: "내가 남에게 친절하게 말하면 상대도 나에게 친절하게 말한다는 뜻입니다.",
      background: "말과 행동의 상호성을 강조하는 한국의 예절 문화가 담겨 있습니다.",
      story: "가족이나 친구 사이의 대화 예절을 이야기할 때 자주 사용됩니다.",
    },
  },
  {
    lang: "ko",
    text: "공든 탑이 무너지랴.",
    translation: "诚心筑起的塔岂会倒塌。",
    details: {
      authorBio: "한국에 널리 쓰이는 속담으로, 특정한 작가는 없습니다.",
      analysis: "정성을 다해 쌓은 탑은 쉽게 무너지지 않는다는 뜻으로, 최선을 다한 노력은 결코 헛되지 않음을 일깨웁니다.",
      background: "오랜 노력과 정성이 담긴 결과는 어떤 어려움에도 흔들리지 않는다는 민간의 지혜가 담겨 있습니다.",
      story: "큰일을 앞두고 불안할 때, 그동안 기울인 노력을 믿으라고 격려할 때 자주 건네는 말입니다.",
    },
  },
  {
    lang: "ko",
    text: "열 번 찍어 안 넘어가는 나무 없다.",
    translation: "砍上十次，没有砍不倒的树。",
    details: {
      authorBio: "한국에서 널리 쓰이는 속담으로, 특정한 작가는 없습니다.",
      analysis: "아무리 단단한 나무도 열 번 찍으면 넘어진다는 뜻으로, 끈기 있게 도전하면 결국 이루어 낸다는 가르침입니다.",
      background: "고된 노동 속에서 끈기와 반복의 힘을 강조하며 생겨난 민간의 지혜입니다.",
      story: "여러 번 실패한 뒤에도 포기하지 말라고 격려할 때 자주 인용됩니다.",
    },
  },
  {
    lang: "ko",
    text: "돌다리도 두들겨 보고 건너라.",
    translation: "过石桥也要先敲敲再走。",
    details: {
      authorBio: "한국에 오래 전해지는 속담으로, 특정한 작가는 없습니다.",
      analysis: "튼튼해 보이는 돌다리도 두드려 확인한 뒤 건너라는 뜻으로, 아무리 익숙하고 확실해 보여도 신중을 기하라는 가르침입니다.",
      background: "안전을 중시하는 생활의 지혜가 담긴 속담으로, 큰일일수록 꼼꼼히 살피라고 일깨웁니다.",
      story: "시험이나 중요한 업무를 앞두고 기본을 다시 점검하라고 당부할 때 자주 쓰입니다.",
    },
  },
  {
    lang: "ko",
    text: "하늘은 스스로 돕는 자를 돕는다.",
    translation: "天助自助者。",
    details: {
      authorBio: "서양 격언에서 비롯되어 한국에서도 널리 쓰이는 말로, 특정한 작가는 없습니다.",
      analysis: "스스로 노력하는 사람에게 운도 따르고 도움도 온다는 뜻으로, 남의 도움만 기다리지 말고 먼저 자신이 움직이라고 일깨웁니다.",
      background: "'하늘은 스스로 돕는 자를 돕는다'는 고대 그리스·유대 격언으로 알려져 있으며, 한국에서도 격려의 말로 자리 잡았습니다.",
      story: "어려운 일을 앞두고 누군가의 도움만 바라지 말고 먼저 행동하라고 북돋울 때 쓰입니다.",
    },
  },

  // ===== Français =====
  {
    lang: "fr",
    text: "On ne voit bien qu'avec le cœur. L'essentiel est invisible pour les yeux.",
    translation: "只有用心才能看清。真正重要的东西，用眼睛是看不见的。",
    author: "Antoine de Saint-Exupéry",
    title: "Le Petit Prince",
    details: {
      authorBio: "Antoine de Saint-Exupéry (1900–1944), aviateur et écrivain français, est l'auteur du Petit Prince.",
      analysis: "Le regard du cœur dépasse les apparences : ce qui compte vraiment ne se mesure pas aux yeux.",
      background: "Le renard confie ce secret au petit prince dans le conte publié en 1943.",
      story: "Cette phrase est devenue l'une des plus citées de la littérature française du XXe siècle.",
    },
  },
  {
    lang: "fr",
    text: "Je pense, donc je suis.",
    translation: "我思故我在。",
    author: "René Descartes",
    title: "Discours de la méthode",
    details: {
      authorBio: "René Descartes (1596–1650) est un philosophe et mathématicien français, considéré comme le père du rationalisme moderne.",
      analysis: "La pensée est la seule certitude immédiate : douter suppose déjà que je pense, donc que j'existe.",
      background: "Descartes publie le Discours de la méthode en 1637 et y expose sa méthode pour bien conduire sa raison.",
      story: "Le « cogito » est devenu un point de départ majeur de la philosophie moderne.",
    },
  },
  {
    lang: "fr",
    text: "Le cœur a ses raisons que la raison ne connaît point.",
    translation: "心有其理，理性无从知晓。",
    author: "Blaise Pascal",
    title: "Pensées",
    details: {
      authorBio: "Blaise Pascal (1623–1662) fut mathématicien, physicien et philosophe français.",
      analysis: "Les sentiments et intuitions obéissent à une logique propre que la raison seule ne peut expliquer.",
      background: "Cette pensée figure dans les notes rassemblées sous le titre Pensées, publiées après sa mort.",
      story: "Elle est souvent citée pour parler de la part irréductible de l'émotion et de la foi.",
    },
  },
  {
    lang: "fr",
    text: "Il faut cultiver notre jardin.",
    translation: "我们必须照料好自己的花园。",
    author: "Voltaire",
    title: "Candide",
    details: {
      authorBio: "Voltaire (1694–1778) est un écrivain et philosophe des Lumières, célèbre pour son ironie.",
      analysis: "Plutôt que d'attendre un monde parfait, mieux vaut agir concrètement autour de soi.",
      background: "Candide se termine sur cette réponse de Pangloss et Candide après bien des malheurs.",
      story: "La formule est devenue une invitation au travail utile et à la patience.",
    },
  },
  {
    lang: "fr",
    text: "Rien ne se perd, rien ne se crée, tout se transforme.",
    translation: "没有什么会消失，没有什么会凭空产生，一切都在转化。",
    author: "Antoine Lavoisier",
    title: "Traité élémentaire de chimie",
    details: {
      authorBio: "Antoine Lavoisier (1743–1794), chimiste français, est considéré comme le père de la chimie moderne pour avoir établi la loi de conservation de la masse.",
      analysis: "Rien ne disparaît vraiment et rien ne surgit de rien : tout ce qui existe ne cesse de se transformer, formule qui résume la conservation de la matière.",
      background: "Cette formule célèbre, souvent citée sous cette forme, résume la pensée exposée en 1789 dans le Traité élémentaire de chimie.",
      story: "Elle est aujourd'hui reprise bien au-delà de la chimie pour dire que tout se transforme, dans la nature comme dans la vie.",
    },
  },
  {
    lang: "fr",
    text: "Rien ne sert de courir ; il faut partir à point.",
    translation: "光跑得快没有用，关键要出发得及时。",
    author: "Jean de La Fontaine",
    title: "Le Lièvre et la Tortue",
    details: {
      authorBio: "Jean de La Fontaine (1621–1695), fabuliste français, a porté la fable à son sommet avec ses Fables, où les animaux parlent pour instruire les hommes.",
      analysis: "Courir vite ne sert à rien si l'on part trop tard : mieux vaut partir à temps, même sans se presser, que se dépêcher après coup.",
      background: "C'est la morale de « Le Lièvre et la Tortue », où la tortue partie à point bat le lièvre trop confiant.",
      story: "Chacun connaît la formule, souvent citée pour souligner que régularité et bon départ l'emportent sur la vitesse.",
    },
  },
  {
    lang: "fr",
    text: "Que sais-je ?",
    translation: "我知道什么呢？",
    author: "Michel de Montaigne",
    title: "Essais",
    details: {
      authorBio: "Michel de Montaigne (1533–1592), écrivain et philosophe français, invente l'essai avec ses Essais, où il interroge sans cesse ses propres certitudes.",
      analysis: "« Que sais-je ? » exprime le doute méthodique de Montaigne : reconnaître son ignorance est le premier pas vers la sagesse.",
      background: "Cette devise, inscrite selon la tradition sur des médailles et des poutres de sa tour, résume l'esprit de scepticisme bienveillant des Essais.",
      story: "La formule est devenue l'emblème de l'esprit critique et de l'humilité intellectuelle dans la culture française.",
    },
  },
  {
    lang: "fr",
    text: "Rien n'est plus fort qu'une idée dont l'heure est venue.",
    translation: "没有什么比时机已到的思想更有力量。",
    author: "Victor Hugo",
    details: {
      authorBio: "Victor Hugo (1802–1885), écrivain majeur du XIXe siècle, auteur des Misérables et de Notre-Dame de Paris, mêla poésie, roman et engagement politique.",
      analysis: "Une idée mûrie par son temps finit toujours par s'imposer : sa force ne vient pas de la violence, mais du moment où elle devient inévitable.",
      background: "Cette formule est attribuée à Victor Hugo, chez qui l'on trouve des pensées proches sur la puissance des idées et du progrès.",
      story: "Elle est souvent citée dans les débats sur les réformes et les idées nouvelles, car elle rappelle que le moment venu, rien ne peut arrêter une idée.",
    },
  },
  {
    lang: "fr",
    text: "Il n'y a pas de vent favorable pour celui qui ne sait où il va.",
    translation: "对于不知道自己要去哪里的人，任何风都不是顺风。",
    author: "Sénèque",
    details: {
      authorBio: "Sénèque (v. 4 av. J.-C. – 65 apr. J.-C.), philosophe stoïcien et homme d'État romain, auteur des Lettres à Lucilius, prêche la maîtrise de soi et la constance.",
      analysis: "Sans but précis, aucun vent n'est favorable : savoir où l'on va est la condition pour que les circonstances deviennent une aide plutôt qu'un obstacle.",
      background: "Cette maxime est traditionnellement attribuée à Sénèque ; on en trouve des formulations voisines chez des auteurs anciens comme Montaigne.",
      story: "Elle est devenue une devise de la stratégie et du développement personnel, souvent citée pour rappeler que le cap précède la vitesse.",
    },
  },
  {
    lang: "fr",
    text: "Petit à petit, l'oiseau fait son nid.",
    translation: "小鸟一点点筑成巢；积少成多。",
    details: {
      authorBio: "Proverbe français anonyme, transmis oralement de génération en génération.",
      analysis: "L'oiseau bâtit son nid brin par brin : la patience et les petits pas répétés permettent d'atteindre un grand résultat.",
      background: "Ce dicton populaire s'appuie sur une image familière pour encourager la persévérance dans les tâches longues.",
      story: "On le dit pour consoler ou encourager ceux qui trouvent leur progrès trop lent.",
    },
  },
  {
    lang: "fr",
    text: "Il faut battre le fer pendant qu'il est chaud.",
    translation: "趁热打铁。",
    details: {
      authorBio: "Proverbe français anonyme, très ancien, issu du monde des forgerons.",
      analysis: "Le fer doit être forgé tant qu'il est encore chaud : il faut agir au bon moment, avant que l'occasion ne refroidisse.",
      background: "Ce dicton remonte à l'art des forgerons, où le métal perd sa malléabilité en refroidissant.",
      story: "On l'emploie pour inviter à saisir l'occasion sans attendre.",
    },
  },
  {
    lang: "fr",
    text: "Pour ce qui est de l'avenir, il ne s'agit pas de le prévoir, mais de le rendre possible.",
    translation: "对于未来，我们的任务不是去预见它，而是让它成为可能。",
    author: "Antoine de Saint-Exupéry",
    title: "Citadelle",
    details: {
      authorBio: "Antoine de Saint-Exupéry (1900–1944), aviateur et écrivain français, auteur du Petit Prince et de Vol de nuit, a cherché dans l'action et la responsabilité un sens à la vie.",
      analysis: "L'avenir n'est pas à prédire mais à construire : ce qui importe n'est pas de deviner demain, mais de créer dès aujourd'hui les conditions pour qu'il advienne.",
      background: "Cette pensée figure dans Citadelle, ouvrage posthume et méditatif publié en 1948.",
      story: "Elle est aujourd'hui citée dans les réflexions sur la prospective et l'initiative, pour rappeler que l'avenir se façonne par nos actes.",
    },
  },

  // ===== Deutsch =====
  {
    lang: "de",
    text: "Die Grenzen meiner Sprache bedeuten die Grenzen meiner Welt.",
    translation: "我的语言的界限意味着我的世界的界限。",
    author: "Ludwig Wittgenstein",
    title: "Tractatus logico-philosophicus",
    details: {
      authorBio: "Ludwig Wittgenstein (1889–1951) war ein österreichisch-britischer Philosoph und einer der einflussreichsten Denker des 20. Jahrhunderts.",
      analysis: "Was wir sprachlich fassen können, prägt auch, was wir als Welt erkennen können.",
      background: "Der Satz steht im Tractatus logico-philosophicus, der 1921 auf Deutsch erschien.",
      story: "Wittgenstein entwickelte später in den Philosophischen Untersuchungen einen anderen Sprachbegriff.",
    },
  },
  {
    lang: "de",
    text: "Wer immer strebend sich bemüht, den können wir erlösen.",
    translation: "凡自强不息者，终能得救。",
    author: "Johann Wolfgang von Goethe",
    title: "Faust II",
    details: {
      authorBio: "Johann Wolfgang von Goethe (1749–1832) gilt als bedeutendster deutscher Dichter und Denker.",
      analysis: "Nicht Erfolg allein zählt, sondern das unermüdliche Streben und Bemühen.",
      background: "Der Chor der Engel spricht diese Worte am Ende von Faust II über Fausts Seele.",
      story: "Der Vers fasst Goethes humanistisches Ideal tätiger Selbstverwirklichung zusammen.",
    },
  },
  {
    lang: "de",
    text: "Aller Anfang ist schwer.",
    translation: "万事开头难。",
    details: {
      authorBio: "Ein altes deutsches Sprichwort ohne bekannten Verfasser.",
      analysis: "Der erste Schritt fällt am schwersten; danach wird der Weg oft leichter.",
      background: "Das Sprichwort ist seit Jahrhunderten im deutschen Sprachraum verbreitet.",
      story: "Man sagt es aufmunternd, wenn jemand ein neues Vorhaben beginnt.",
    },
  },
  {
    lang: "de",
    text: "Übung macht den Meister.",
    translation: "熟能生巧。",
    details: {
      authorBio: "Ein bekanntes deutsches Sprichwort, dessen Ursprung bis ins Mittelalter zurückreicht.",
      analysis: "Können entsteht durch wiederholtes Üben, nicht durch bloße Begabung.",
      background: "Der Spruch betont die Rolle von Geduld und beständiger Praxis.",
      story: "Er wird oft beim Lernen, Üben eines Instruments oder Sport verwendet.",
    },
  },
  {
    lang: "de",
    text: "Wer nichts wagt, der nichts gewinnt.",
    translation: "不敢冒险，就一无所获。",
    details: {
      authorBio: "Ein altes deutsches Sprichwort ohne bekannten Verfasser.",
      analysis: "Wer kein Risiko eingeht, kann auch nichts erreichen: Große Erfolge setzen den Mut voraus, etwas zu wagen.",
      background: "Das Sprichwort ist im deutschen Sprachraum seit Jahrhunderten verbreitet und wird oft als kurze Ermutigung gebraucht.",
      story: "Man sagt es, wenn jemand zögert, eine neue Aufgabe oder einen wichtigen Schritt zu beginnen.",
    },
  },
  {
    lang: "de",
    text: "Der Weg ist das Ziel.",
    translation: "路本身就是目标。",
    details: {
      authorBio: "Geflügeltes Wort, das im Deutschen dem chinesischen Philosophen Konfuzius zugeschrieben wird.",
      analysis: "Nicht nur das Erreichen des Ziels zählt, sondern schon der Weg dorthin: Unterwegs zu sein ist selbst der Sinn.",
      background: "Die Wendung wird seit dem 20. Jahrhundert im Deutschen einem Ausspruch des Konfuzius zugerechnet und ist zur geflügelten Redensart geworden.",
      story: "Man sagt sie, um daran zu erinnern, den Prozess und die Erfahrung unterwegs wertzuschätzen.",
    },
  },
  {
    lang: "de",
    text: "Was mich nicht umbringt, macht mich stärker.",
    translation: "杀不死我的，使我更强大。",
    author: "Friedrich Nietzsche",
    title: "Götzen-Dämmerung",
    details: {
      authorBio: "Friedrich Nietzsche (1844–1900), deutscher Philosoph, stellte mit seinen Schriften über Moral, Kunst und Willen zur Macht das Denken seiner Zeit infrage.",
      analysis: "Was einen nicht zugrunde richtet, härtet und kräftigt: Widerstand wird zur Quelle neuer Stärke.",
      background: "Der Satz steht in der „Götzen-Dämmerung“ von 1889, im Abschnitt „Sprüche und Pfeile“.",
      story: "Er zählt zu den meistzitierten Sätzen Nietzsches und wird oft als Ermutigung in schweren Zeiten zitiert.",
    },
  },
  {
    lang: "de",
    text: "Morgenstund hat Gold im Mund.",
    translation: "一日之计在于晨。",
    details: {
      authorBio: "Ein altes deutsches Sprichwort ohne bekannten Verfasser.",
      analysis: "Wer früh aufsteht und früh anfängt, hat den Tag und seine Gelegenheiten auf seiner Seite.",
      background: "Der gereimte Spruch ist seit dem Mittelalter im deutschen Sprachraum überliefert.",
      story: "Man sagt ihn ermunternd, wenn jemand früh mit der Arbeit oder mit einem Vorhaben beginnen soll.",
    },
  },
  {
    lang: "de",
    text: "Wo ein Wille ist, ist auch ein Weg.",
    translation: "有志者事竟成。",
    details: {
      authorBio: "Ein deutsches Sprichwort ohne bekannten Verfasser.",
      analysis: "Wo fester Wille ist, findet sich auch ein Weg: Der Entschluss ebnet die Hindernisse, statt vor ihnen zu verzagen.",
      background: "Das Sprichwort knüpft an verwandte Gedanken früherer Jahrhunderte an und ist im Deutschen zur festen Redensart geworden.",
      story: "Man sagt es zur Ermutigung, wenn jemand ein Ziel für unerreichbar hält.",
    },
  },
  {
    lang: "de",
    text: "Die Zeit heilt alle Wunden.",
    translation: "时间会治愈一切创伤。",
    details: {
      authorBio: "Ein deutsches Sprichwort ohne bekannten Verfasser.",
      analysis: "Was heute schmerzt, verliert mit der Zeit an Macht: Geduld lässt Wunden verheilen, die im Augenblick unerträglich scheinen.",
      background: "Der Spruch geht auf eine alte römische Sentenz zurück und ist im Deutschen seit Jahrhunderten geläufig.",
      story: "Man sagt ihn tröstend, wenn jemand einen Verlust oder eine Kränkung noch nicht überwunden hat.",
    },
  },
  {
    lang: "de",
    text: "Es ist nicht wenig Zeit, die wir haben, sondern es ist viel Zeit, die wir nicht nutzen.",
    translation: "我们并非时间太少，而是浪费的时间太多。",
    author: "Seneca",
    title: "Epistulae morales",
    details: {
      authorBio: "Seneca (um 4 v. Chr.–65 n. Chr.), römischer stoischer Philosoph und Staatsmann, mahnte in seinen Briefen an Lucilius zu einem bewussten Umgang mit der Zeit.",
      analysis: "Wir haben nicht zu wenig Zeit, sondern vergeuden zu viel davon: Der Satz lenkt den Blick darauf, wie sorglos wir mit dem kostbaren Gut umgehen.",
      background: "Der Gedanke steht in Senecas Briefen an Lucilius, die vom Umgang mit Zeit und vom rechten Leben handeln.",
      story: "Der Satz wird heute oft zitiert, wenn es um Zeitmanagement und den Wert der Gegenwart geht.",
    },
  },
  {
    lang: "de",
    text: "Wer fremde Sprachen nicht kennt, weiß nichts von seiner eigenen.",
    translation: "不懂外语的人，对自己的语言也一无所知。",
    author: "Johann Wolfgang von Goethe",
    title: "Maximen und Reflexionen",
    details: {
      authorBio: "Johann Wolfgang von Goethe (1749–1832), der bedeutendste deutsche Dichter, verband Dichtung, Naturforschung und Reflexion über Sprache und Bildung.",
      analysis: "Wer nur die eigene Sprache kennt, kann ihre Eigenheiten nicht wirklich erkennen: Erst der Vergleich mit anderen Sprachen zeigt, was die eigene ausmacht.",
      background: "Der Satz stammt aus Goethes nachgelassenen „Maximen und Reflexionen“.",
      story: "Er wird heute im Sprachunterricht und in Debatten über Mehrsprachigkeit gern zitiert.",
    },
  },

  // ===== Español =====
  {
    lang: "es",
    text: "Caminante, no hay camino, se hace camino al andar.",
    translation: "行路人，本没有路，路是走出来的。",
    author: "Antonio Machado",
    title: "Proverbios y cantares",
    details: {
      authorBio: "Antonio Machado (1875–1939) fue un poeta español de la Generación del 98, autor de Campos de Castilla.",
      analysis: "No existe un camino trazado de antemano: avanzar es lo que va creando la ruta.",
      background: "Estos versos pertenecen al poema «Caminante, son tus huellas» de Proverbios y cantares.",
      story: "Se han convertido en una de las imágenes más recordadas de la poesía española moderna.",
    },
  },
  {
    lang: "es",
    text: "En un lugar de la Mancha, de cuyo nombre no quiero acordarme...",
    translation: "在拉曼恰的某个地方，地名我已不愿提起……",
    author: "Miguel de Cervantes",
    title: "Don Quijote de la Mancha",
    details: {
      authorBio: "Miguel de Cervantes (1547–1616) es el autor más universal de la literatura española.",
      analysis: "El narrador juega con el olvido del lugar para dar verosimilitud y humor a la historia.",
      background: "Es el célebre inicio de la novela publicada en 1605.",
      story: "La frase abre una de las obras cumbres de la literatura universal.",
    },
  },
  {
    lang: "es",
    text: "Yo soy yo y mi circunstancia.",
    translation: "我是我自己加上我的环境。",
    author: "José Ortega y Gasset",
    title: "Meditaciones del Quijote",
    details: {
      authorBio: "José Ortega y Gasset (1883–1955) fue un filósofo español, autor de La rebelión de las masas.",
      analysis: "La persona no se entiende aislada: su vida está entrelazada con el lugar y las condiciones que la rodean.",
      background: "Ortega lo escribió en Meditaciones del Quijote, publicado en 1914.",
      story: "La fórmula resume su idea de la razón vital y ha tenido gran influencia.",
    },
  },
  {
    lang: "es",
    text: "A quien madruga, Dios lo ayuda.",
    translation: "早起的鸟儿有虫吃；天道酬勤。",
    details: {
      authorBio: "Refrán tradicional español, sin autor conocido.",
      analysis: "Quien actúa temprano y con esfuerzo tiene más probabilidades de lograr lo que busca.",
      background: "Es uno de los refranes más populares del español cotidiano.",
      story: "Se usa para animar a empezar el día o una tarea con prontitud.",
    },
  },
  {
    lang: "es",
    text: "No hay mal que por bien no venga.",
    translation: "塞翁失马，焉知非福。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "Incluso un contratiempo puede traer después un beneficio inesperado.",
      background: "Forma parte de la sabiduría popular transmitida de generación en generación.",
      story: "Se cita para consolar y mirar con optimismo una situación adversa.",
    },
  },
  {
    lang: "es",
    text: "La vida es sueño, y los sueños, sueños son.",
    translation: "人生如梦，而梦不过是梦。",
    author: "Pedro Calderón de la Barca",
    title: "La vida es sueño",
    details: {
      authorBio: "Pedro Calderón de la Barca (1600–1681) fue el gran dramaturgo del Siglo de Oro español, autor de La vida es sueño y de dramas filosóficos y religiosos.",
      analysis: "La vida se parece a un sueño, y hasta los sueños se disuelven como sueños: todo es pasajero y conviene no tomarse las glorias ni las penas como definitivas.",
      background: "Son los versos finales del monólogo de Segismundo al final del segundo acto de La vida es sueño.",
      story: "Es el verso más famoso del teatro español y resume el tema barroco del desengaño.",
    },
  },
  {
    lang: "es",
    text: "Quien lee mucho y anda mucho, ve mucho y sabe mucho.",
    translation: "读书多、行路多的人，见得多也懂得多。",
    author: "Miguel de Cervantes",
    title: "Don Quijote de la Mancha",
    details: {
      authorBio: "Miguel de Cervantes (1547–1616) es el autor más universal de la literatura española y creador de Don Quijote de la Mancha.",
      analysis: "Leer amplía el entendimiento y viajar ensancha la experiencia: quien cultiva ambas cosas acaba viendo y sabiendo mucho más.",
      background: "Es una frase de don Quijote en la segunda parte de la novela, publicada en 1615.",
      story: "Se cita a menudo como elogio de la lectura y de los viajes como dos escuelas de la vida.",
    },
  },
  {
    lang: "es",
    text: "No dejes para mañana lo que puedas hacer hoy.",
    translation: "今天能做的事，不要拖到明天。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "Aplazar lo que se puede realizar ahora suele costar más esfuerzo después: hacerlo hoy evita que las tareas se acumulen.",
      background: "Es uno de los refranes más conocidos del español cotidiano, transmitido de generación en generación.",
      story: "Se usa para animar a empezar sin excusas y a vencer la pereza.",
    },
  },
  {
    lang: "es",
    text: "El saber no ocupa lugar.",
    translation: "学问不占地方。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "Aprender nunca estorba: por mucho que se sepa, siempre cabe un conocimiento más, y nada pesa tanto como la ignorancia.",
      background: "Es un dicho muy extendido en España y América Latina, usado desde hace siglos.",
      story: "Se dice para animar a estudiar o a aprender algo nuevo a cualquier edad.",
    },
  },
  {
    lang: "es",
    text: "Poco a poco se anda lejos.",
    translation: "一步一步，也能走得很远。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "No hace falta correr: avanzar con constancia, aunque sea despacio, lleva más lejos que cualquier prisa pasajera.",
      background: "Es un dicho de la sabiduría popular que anima a la paciencia y a la perseverancia.",
      story: "Se emplea para alentar a quien empieza un camino largo o un proyecto que requiere tiempo.",
    },
  },
  {
    lang: "es",
    text: "Al mal tiempo, buena cara.",
    translation: "天气不好，也要笑脸相迎；逆境中也要保持好心态。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "Ante las circunstancias adversas, lo mejor es responder con buen ánimo: la actitud serena no cambia el problema, pero ayuda a afrontarlo.",
      background: "Es uno de los refranes más usados del habla cotidiana en España y América Latina.",
      story: "Se dice para levantar el ánimo de alguien que atraviesa un mal momento.",
    },
  },
  {
    lang: "es",
    text: "El que algo quiere, algo le cuesta.",
    translation: "想要有所得，就得有所付出。",
    details: {
      authorBio: "Refrán popular español de autor anónimo.",
      analysis: "Todo lo que vale la pena conseguir tiene un precio: no hay logro sin esfuerzo ni sacrificio.",
      background: "Es un refrán extendido por todo el mundo hispano, usado para recordar que las metas exigen renuncia.",
      story: "Se dice cuando alguien desea algo sin estar dispuesto a esforzarse o a esperar.",
    },
  },
];
