/**
 * 为内置古诗词摘句组装详情（作者生平、诗句解析、背景介绍、相关故事）。
 * 逐篇创作时间、诗人年龄与写作前因后果来自 poetry-backgrounds.ts（人工整理，覆盖全部选目）；
 * 作者生平与相关故事按诗人档案离线生成，缺少逐篇背景时才退回通用模板。
 */
import type { Language } from "./i18n";
import type { QuoteDetails } from "./builtin-curated";
import { getPoetryBackground } from "./poetry-backgrounds";

type PoetProfile = { bio: string; style: string; anecdote: string };
type Category = "farewell" | "reply" | "object" | "travel" | "lyric";

const POETS: Record<string, Record<Language, PoetProfile>> = {
  李白: {
    "zh-CN": {
      bio: "李白（701—762），唐代诗人，有「诗仙」之称，一生漫游名山大川，留下大量豪放飘逸的诗篇。",
      style: "豪放飘逸、想象奇特的浪漫主义风格",
      anecdote: "相传李白醉酒后曾让高力士脱靴，留下了许多放逸不羁的逸闻。",
    },
    "zh-TW": {
      bio: "李白（701—762），唐代詩人，有「詩仙」之稱，一生漫遊名山大川，留下大量豪放飄逸的詩篇。",
      style: "豪放飄逸、想像奇特的浪漫主義風格",
      anecdote: "相傳李白醉酒後曾讓高力士脫靴，留下了許多放逸不羈的逸聞。",
    },
    en: {
      bio: "Li Bai (701–762) was a Tang-dynasty poet known as the 'Poet Immortal', famous for his wandering life and bold imagination.",
      style: "bold, free-flowing Romanticism rich in imagination",
      anecdote: "Legend says that once, while drunk, he asked Gao Lishi to pull off his boots—one of many stories of his unrestrained spirit.",
    },
    ja: {
      bio: "李白（701—762）は唐代の詩人で、「詩仙」と呼ばれ、各地を旅しながら豪放で自由な詩を多く残しました。",
      style: "豪放で想像力豊かなロマン主義の作風",
      anecdote: "李白が酔って高力士に靴を脱がせたという逸話など、奔放な人柄を伝える話が多く残っています。",
    },
    ko: {
      bio: "이백(701~762)은 당대의 시인으로 '시선(詩仙)'이라 불리며, 명산대천을 유랑하며 호방하고 자유로운 시를 많이 남겼습니다.",
      style: "호방하고 상상력이 풍부한 낭만주의적 스타일",
      anecdote: "술에 취해 고력사에게 신을 벗기게 했다는 일화 등 자유분방한 이야기가 전해집니다.",
    },
    fr: {
      bio: "Li Bai (701–762), poète des Tang surnommé « l'Immortel de la poésie », a parcouru les montagnes et les fleuves en laissant une œuvre audacieuse et libre.",
      style: "romantisme audacieux, libre et riche en imagination",
      anecdote: "La légende raconte qu'un jour ivre, il demanda à Gao Lishi de lui retirer ses bottes, l'un des nombreux récits de son esprit indépendant.",
    },
    de: {
      bio: "Li Bai (701–762) war ein Dichter der Tang-Zeit, bekannt als „unsterblicher Dichter“. Er bereiste Berge und Flüsse und hinterließ ein freies, kühnes Werk.",
      style: "kühnen, freien und fantasievollen romantischen Stil",
      anecdote: "Eine Legende erzählt, dass er betrunken Gao Lishi bat, ihm die Stiefel auszuziehen – eine von vielen Geschichten über seinen ungezügelten Geist.",
    },
    es: {
      bio: "Li Bai (701–762) fue un poeta de la dinastía Tang llamado el «Inmortal de la poesía», célebre por su vida viajera y su imaginación audaz.",
      style: "estilo romántico, audaz, libre y de gran imaginación",
      anecdote: "Cuenta la leyenda que, ebrio, pidió a Gao Lishi que le quitara las botas, una de las muchas historias de su espíritu independiente.",
    },
  },
  杜甫: {
    "zh-CN": {
      bio: "杜甫（712—770），唐代诗人，被尊为「诗圣」，其诗被称为「诗史」，对后世影响深远。",
      style: "沉郁顿挫、忧国忧民的现实主义风格",
      anecdote: "杜甫历经安史之乱，常把个人漂泊与家国忧思写入诗中。",
    },
    "zh-TW": {
      bio: "杜甫（712—770），唐代詩人，被尊為「詩聖」，其詩被稱為「詩史」，對後世影響深遠。",
      style: "沉鬱頓挫、憂國憂民的現實主義風格",
      anecdote: "杜甫歷經安史之亂，常把個人漂泊與家國憂思寫入詩中。",
    },
    en: {
      bio: "Du Fu (712–770) was a Tang poet honoured as the 'Poet Sage'; his works are called a 'poetic history' of his turbulent era.",
      style: "dense, deeply felt Realism concerned with the fate of the country and its people",
      anecdote: "Having lived through the An Lushan Rebellion, Du Fu often wove personal wandering and concern for the realm into his poems.",
    },
    ja: {
      bio: "杜甫（712—770）は唐代の詩人で、「詩聖」と尊ばれ、その詩は「詩史」と呼ばれています。",
      style: "沈鬱で重厚、国と民を憂えるリアリズムの作風",
      anecdote: "安史の乱を経験した杜甫は、自らの放浪と国家への憂いを詩に多く織り込みました。",
    },
    ko: {
      bio: "두보(712~770)는 당대의 시인으로 '시성(詩聖)'으로 추앙받으며, 그의 시는 '시사(詩史)'라 불립니다.",
      style: "침울하고 무게감 있으며 나라와 백성을 걱정하는 사실주의적 스타일",
      anecdote: "안사의 난을 겪은 두보는 개인의 유랑과 나라에 대한 근심을 시에 자주 담았습니다.",
    },
    fr: {
      bio: "Du Fu (712–770), poète des Tang honoré comme le « Sage de la poésie », est l'auteur d'une œuvre qualifiée d'« histoire en vers » de son époque.",
      style: "réalisme dense et grave, soucieux du destin du pays et de son peuple",
      anecdote: "Ayant vécu la rébellion d'An Lushan, Du Fu a souvent mêlé errance personnelle et inquiétude pour l'empire dans ses poèmes.",
    },
    de: {
      bio: "Du Fu (712–770) war ein Dichter der Tang-Zeit, verehrt als „heiliger Dichter“; seine Werke gelten als „Geschichte in Versen“ seiner unruhigen Epoche.",
      style: "dichten, tief empfundenen Realismus, der um das Schicksal von Land und Volk kreist",
      anecdote: "Die Rebellion des An Lushan prägte Du Fu; persönliche Wanderschaft und Sorge um das Reich fließen oft in seine Gedichte ein.",
    },
    es: {
      bio: "Du Fu (712–770) fue un poeta Tang venerado como el «Santo de la poesía»; su obra es considerada una «historia en verso» de su época.",
      style: "realismo denso y profundo, atento al destino del país y de su pueblo",
      anecdote: "Tras vivir la rebelión de An Lushan, Du Fu solía entrelazar su vagar personal con la preocupación por el reino en sus poemas.",
    },
  },
  白居易: {
    "zh-CN": {
      bio: "白居易（772—846），唐代诗人，字乐天，主张诗歌浅切平易、反映现实，作品流传极广。",
      style: "平易晓畅、通俗自然的风格",
      anecdote: "相传白居易常把新诗读给老妪听，听不懂便修改，因此作品深入人心。",
    },
    "zh-TW": {
      bio: "白居易（772—846），唐代詩人，字樂天，主張詩歌淺切平易、反映現實，作品流傳極廣。",
      style: "平易曉暢、通俗自然的風格",
      anecdote: "相傳白居易常把新詩讀給老嫗聽，聽不懂便修改，因此作品深入人心。",
    },
    en: {
      bio: "Bai Juyi (772–846), courtesy name Letian, was a Tang poet who championed plain, accessible verse that reflected real life; his works circulated widely.",
      style: "clear, plain, and naturally flowing style",
      anecdote: "Tradition says he read new poems to an old woman and revised them until she understood, which helped his work reach a wide audience.",
    },
    ja: {
      bio: "白居易（772—846）は唐代の詩人で、字は楽天。平易で分かりやすく現実を映す詩を唱え、作品は広く流布しました。",
      style: "平明で流暢、自然で親しみやすい作風",
      anecdote: "新しい詩を老女に読み聞かせ、分からなければ直したという話が伝わり、作品が広く愛される理由とも言われます。",
    },
    ko: {
      bio: "백거이(772~846)는 당대의 시인으로 자는 낙천이며, 쉽고 평이하게 현실을 반영하는 시를 주장했고 작품이 널리 유포되었습니다.",
      style: "평이하고 유창하며 자연스러운 스타일",
      anecdote: "새 시를 노파에게 읽어 주고 이해하지 못하면 고쳤다는 이야기가 전해질 만큼 작품이 널리 사랑받았습니다.",
    },
    fr: {
      bio: "Bai Juyi (772–846), poète des Tang au nom de courtoisie Letian, prônait une poésie simple et accessible reflétant la vie réelle ; son œuvre a largement circulé.",
      style: "style clair, simple et naturellement fluide",
      anecdote: "La tradition raconte qu'il lisait ses nouveaux poèmes à une vieille femme et les corrigeait jusqu'à ce qu'elle comprenne, ce qui contribua à leur large diffusion.",
    },
    de: {
      bio: "Bai Juyi (772–846), Hofname Letian, war ein Dichter der Tang-Zeit, der für schlichte, zugängliche und wirklichkeitsnahe Verse eintrat; seine Werke wurden weit verbreitet.",
      style: "klaren, schlichten und natürlich fließenden Stil",
      anecdote: "Der Überlieferung nach las er neue Gedichte einer alten Frau vor und änderte sie, bis sie sie verstand – so erreichten seine Werke ein breites Publikum.",
    },
    es: {
      bio: "Bai Juyi (772–846), nombre de cortesía Letian, fue un poeta Tang que defendió una poesía sencilla y accesible que reflejara la vida real; su obra circuló ampliamente.",
      style: "estilo claro, sencillo y naturalmente fluido",
      anecdote: "Se cuenta que leía sus nuevos poemas a una anciana y los corregía hasta que ella los entendía, lo que ayudó a su enorme difusión.",
    },
  },
  苏轼: {
    "zh-CN": {
      bio: "苏轼（1037—1101），北宋文学家、书画家，号东坡居士，豪放词派代表，一生屡遭贬谪而旷达乐观。",
      style: "旷达洒脱、富有理趣的风格",
      anecdote: "苏轼一生屡遭贬谪却以旷达著称，在黄州写下大量名篇，也留下许多生活趣闻。",
    },
    "zh-TW": {
      bio: "蘇軾（1037—1101），北宋文學家、書畫家，號東坡居士，豪放詞派代表，一生屢遭貶謫而曠達樂觀。",
      style: "曠達灑脫、富有理趣的風格",
      anecdote: "蘇軾一生屢遭貶謫卻以曠達著稱，在黃州寫下大量名篇，也留下許多生活趣聞。",
    },
    en: {
      bio: "Su Shi (1037–1101), also known as Su Dongpo, was a Northern Song writer, calligrapher, and painter, and a leading figure of the bold ci style.",
      style: "broad-minded, free, and often philosophical style",
      anecdote: "Repeatedly exiled, Su Shi became famed for his equanimity and wrote many masterpieces during his years in Huangzhou.",
    },
    ja: {
      bio: "蘇軾（1037—1101）は北宋の文学者・書画家で、号は東坡居士。豪放詞派を代表し、たびたび左遷されながらも闊達に生きました。",
      style: "闊達で自由、理知に富んだ作風",
      anecdote: "たびたび左遷されながらも泰然自若とし、黄州で多くの名作を残したことでも知られます。",
    },
    ko: {
      bio: "소식(1037~1101)은 북송의 문학가·서화가로 호는 동파거사이며, 호방사파를 대표하며 여러 차례 유배되었으나 태연했습니다.",
      style: "활달하고 자유로우며 이치에 능한 스타일",
      anecdote: "여러 차례 유배되었으면서도 초연함으로 이름났고, 황주에서 많은 명작을 남겼습니다.",
    },
    fr: {
      bio: "Su Shi (1037–1101), dit Su Dongpo, fut un écrivain, calligraphe et peintre des Song du Nord, figure majeure du style ci audacieux.",
      style: "style large, libre et volontiers philosophique",
      anecdote: "Plusieurs fois exilé, Su Shi devint célèbre pour sa sérénité et écrivit de nombreux chefs-d'œuvre pendant ses années à Huangzhou.",
    },
    de: {
      bio: "Su Shi (1037–1101), genannt Su Dongpo, war ein Schriftsteller, Kalligraf und Maler der Nördlichen Song-Zeit und eine Leitfigur des kühnen ci-Stils.",
      style: "weiten, freien und oft philosophischen Stil",
      anecdote: "Mehrfach verbannt, wurde Su Shi für seine Gelassenheit berühmt und schrieb während seiner Jahre in Huangzhou viele Meisterwerke.",
    },
    es: {
      bio: "Su Shi (1037–1101), conocido como Su Dongpo, fue escritor, calígrafo y pintor de los Song del Norte y figura clave del estilo ci audaz.",
      style: "estilo amplio, libre y a menudo filosófico",
      anecdote: "Varias veces desterrado, Su Shi se hizo célebre por su serenidad y escribió muchas obras maestras durante sus años en Huangzhou.",
    },
  },
  王维: {
    "zh-CN": {
      bio: "王维（约701—761），唐代诗人、画家，有「诗佛」之称，晚年隐居辋川，诗画俱佳。",
      style: "清新淡远、诗画交融的风格",
      anecdote: "苏轼称赞王维「诗中有画，画中有诗」，这两句评语也成了理解其作品的钥匙。",
    },
    "zh-TW": {
      bio: "王維（約701—761），唐代詩人、畫家，有「詩佛」之稱，晚年隱居輞川，詩畫俱佳。",
      style: "清新淡遠、詩畫交融的風格",
      anecdote: "蘇軾稱讚王維「詩中有畫，畫中有詩」，這兩句評語也成了理解其作品的鑰匙。",
    },
    en: {
      bio: "Wang Wei (c. 701–761) was a Tang poet and painter called the 'Poet Buddha', who spent his later years in seclusion at Wangchuan.",
      style: "fresh, serene style in which poetry and painting merge",
      anecdote: "Su Shi praised him with the words 'within his poems there is painting; within his paintings there is poetry', a key to reading his work.",
    },
    ja: {
      bio: "王維（約701—761）は唐代の詩人・画家で、「詩仏」と呼ばれ、晩年は輞川に隠居し、詩と画の両方に優れました。",
      style: "清新で淡遠、詩と画が溶け合う作風",
      anecdote: "蘇軾は王維を「詩の中に画があり、画の中に詩がある」と評し、これは作品理解の鍵ともなっています。",
    },
    ko: {
      bio: "왕유(약 701~761)는 당대의 시인이자 화가로 '시불(詩佛)'이라 불리며, 말년에 망천에 은거했고 시와 그림 모두 뛰어났습니다.",
      style: "맑고 담담하며 시와 그림이 어우러진 스타일",
      anecdote: "소식은 왕유를 '시 속에 그림이 있고 그림 속에 시가 있다'고 평가했는데, 이는 그의 작품을 읽는 열쇠가 됩니다.",
    },
    fr: {
      bio: "Wang Wei (v. 701–761), poète et peintre des Tang surnommé le « Bouddha de la poésie », se retira sur ses vieux jours à Wangchuan.",
      style: "style frais et serein où poésie et peinture se fondent",
      anecdote: "Su Shi le loua en disant : « Dans ses poèmes il y a de la peinture ; dans ses peintures il y a de la poésie », clé de lecture de son œuvre.",
    },
    de: {
      bio: "Wang Wei (ca. 701–761) war ein Dichter und Maler der Tang-Zeit, genannt der „Buddha der Dichtung“, der seinen Lebensabend zurückgezogen in Wangchuan verbrachte.",
      style: "frischen, heiteren Stil, in dem Dichtung und Malerei verschmelzen",
      anecdote: "Su Shi lobte ihn mit den Worten: „In seinen Gedichten ist Malerei, in seinen Bildern ist Dichtung“ – ein Schlüssel zu seinem Werk.",
    },
    es: {
      bio: "Wang Wei (c. 701–761) fue un poeta y pintor Tang llamado el «Buda de la poesía», que pasó sus últimos años retirado en Wangchuan.",
      style: "estilo fresco y sereno en el que poesía y pintura se funden",
      anecdote: "Su Shi lo elogió diciendo: «En sus poemas hay pintura; en sus pinturas hay poesía», clave para leer su obra.",
    },
  },
};

type TemplateSet = {
  analysis: string;
  background: string;
  story: string;
  unknownBio: string;
  unknownStyle: string;
  unknownStory: string;
};

const TEMPLATES: Record<Language, TemplateSet> = {
  "zh-CN": {
    analysis:
      "“{text}”出自{author}《{title}》。诗句语言凝练，意象与情境相互映照，体现了{author}{style}；结合全诗来读，更能体会其中的节奏与余味。",
    background:
      "《{title}》是{dynasty}代{author}的作品，从题目看属于{category}之作。原诗围绕这一情境展开，这一句是其中流传较广的摘句。",
    story: "{anecdote} 《{title}》即出自其笔下。",
    unknownBio: "{author}是{dynasty}代诗人，生平与作品多见于后世诗文选本。",
    unknownStyle: "凝练含蓄的诗歌风格",
    unknownStory: "{author}的诗作在后世选本中多有流传，留下了不少值得细读的篇章。",
  },
  "zh-TW": {
    analysis:
      "「{text}」出自{author}《{title}》。詩句語言凝練，意象與情境相互映照，體現了{author}{style}；結合全詩來讀，更能體會其中的節奏與餘味。",
    background:
      "《{title}》是{dynasty}代{author}的作品，從題目看屬於{category}之作。原詩圍繞這一情境展開，這一句是其中流傳較廣的摘句。",
    story: "{anecdote}《{title}》即出自其筆下。",
    unknownBio: "{author}是{dynasty}代詩人，生平與作品多見於後世詩文選本。",
    unknownStyle: "凝練含蓄的詩歌風格",
    unknownStory: "{author}的詩作在後世選本中多有流傳，留下了不少值得細讀的篇章。",
  },
  en: {
    analysis:
      "“{text}” comes from {author}'s “{title}”. Concise and evocative, the line sets its imagery against the poem's situation and reflects {author}'s {style}. Reading it within the full poem brings out its rhythm and lingering resonance.",
    background:
      "“{title}” is a work by the {dynasty} poet {author}; judging from its title, it belongs to {category}. The poem unfolds around that occasion, and this line is among its widely quoted passages.",
    story: "{anecdote} “{title}” comes from his pen.",
    unknownBio: "{author} was a poet of the {dynasty} dynasty, known through later anthologies and collections.",
    unknownStyle: "concise, understated poetic style",
    unknownStory: "{author}'s poems circulated through later anthologies, leaving many pieces worth close reading.",
  },
  ja: {
    analysis:
      "「{text}」は{author}の「{title}」に収められた一節です。言葉は簡潔で、情景と意象が響き合い、{author}の{style}がうかがえます。全詩と合わせて読むと、リズムと余韻がいっそう味わえます。",
    background:
      "「{title}」は{dynasty}代の詩人{author}の作品で、題名から見ると{category}に属します。詩はその場面を中心に展開し、この一節は広く親しまれている摘句です。",
    story: "{anecdote}「{title}」も彼の筆によるものです。",
    unknownBio: "{author}は{dynasty}代の詩人で、その生涯と作品は後世の詩文選に多く伝わっています。",
    unknownStyle: "簡潔で含蓄のある作風",
    unknownStory: "{author}の詩は後世の選集にも多く収められ、読み継がれる作品を残しました。",
  },
  ko: {
    analysis:
      "“{text}”는 {author}의 「{title}」에 실린 구절입니다. 간결한 언어로 정경과 이미지를 맞물리게 하며, {author}의 {style}이 드러납니다. 전체 시와 함께 읽으면 리듬과 여운이 더 잘 느껴집니다.",
    background:
      "「{title}」은 {dynasty}대 시인 {author}의 작품으로, 제목으로 보아 {category}에 속합니다. 시는 그 상황을 중심으로 펼쳐지며, 이 구절은 널리 애송되는 부분입니다.",
    story: "{anecdote} 「{title}」도 그의 붓에서 나온 작품입니다.",
    unknownBio: "{author}은 {dynasty}대 시인이며, 생애와 작품은 후대 시문 선집에 많이 전해집니다.",
    unknownStyle: "간결하고 함축적인 시풍",
    unknownStory: "{author}의 시는 후대 선집에 널리 실려 읽을 가치가 있는 작품을 남겼습니다.",
  },
  fr: {
    analysis:
      "« {text} » est un vers tiré de « {title} » de {author}. La langue est concise et évocatrice : images et situation se répondent et révèlent le {style} de {author}. Relue dans le poème entier, la phrase déploie tout son rythme et sa résonance.",
    background:
      "« {title} » est une œuvre du poète {author} (époque {dynasty}). D'après son titre, elle appartient aux {category}. Le poème se déploie autour de cette circonstance, et ce vers compte parmi les passages les plus cités.",
    story: "{anecdote} « {title} » est également de sa plume.",
    unknownBio: "{author} est un poète de l'époque {dynasty}, connu par les anthologies et recueils postérieurs.",
    unknownStyle: "style poétique concis et suggestif",
    unknownStory: "Les poèmes de {author} ont circulé dans les anthologies postérieures, laissant des textes dignes d'une lecture attentive.",
  },
  de: {
    analysis:
      "„{text}“ stammt aus {author}s Gedicht „{title}“. Die Sprache ist knapp und bildhaft; Bilder und Situation entsprechen einander und zeigen {author}s {style}. Im Zusammenhang des ganzen Gedichts entfalten sich Rhythmus und Nachklang noch deutlicher.",
    background:
      "„{title}“ ist ein Werk des Dichters {author} aus der Zeit {dynasty}. Dem Titel nach gehört es zur Gattung „{category}“. Das Gedicht entfaltet sich um diesen Anlass, und diese Zeile zählt zu den viel zitierten Stellen.",
    story: "{anecdote} „{title}“ stammt ebenfalls aus seiner Feder.",
    unknownBio: "{author} war ein Dichter der Zeit {dynasty}; Leben und Werk sind vor allem durch spätere Anthologien überliefert.",
    unknownStyle: "knappen, zurückhaltenden poetischen Stil",
    unknownStory: "Die Gedichte von {author} wurden in späteren Anthologien weitergegeben und bewahren viele lesenswerte Texte.",
  },
  es: {
    analysis:
      "«{text}» procede de «{title}», de {author}. De lenguaje conciso y evocador, el verso hace dialogar imagen y situación y refleja el {style} de {author}. Leído dentro del poema completo, despliega todo su ritmo y su resonancia.",
    background:
      "«{title}» es una obra del poeta {author} de la época {dynasty}; por su título, pertenece a la categoría de {category}. El poema se desarrolla en torno a esa circunstancia, y este verso es uno de sus pasajes más citados.",
    story: "{anecdote} «{title}» también salió de su pluma.",
    unknownBio: "{author} fue un poeta de la época {dynasty}, conocido sobre todo por antologías y recopilaciones posteriores.",
    unknownStyle: "estilo poético conciso y sugerente",
    unknownStory: "Los poemas de {author} circularon en antologías posteriores y dejaron textos dignos de una lectura atenta.",
  },
};

const CATEGORIES: Record<Language, Record<Category, string>> = {
  "zh-CN": {
    farewell: "送别赠答",
    reply: "唱和酬答",
    object: "咏物题画",
    travel: "写景纪游",
    lyric: "抒情言志",
  },
  "zh-TW": {
    farewell: "送別贈答",
    reply: "唱和酬答",
    object: "詠物題畫",
    travel: "寫景紀遊",
    lyric: "抒情言志",
  },
  en: {
    farewell: "farewell and gift-giving poems",
    reply: "responsory and exchange poems",
    object: "poems on objects and paintings",
    travel: "landscape and travel poems",
    lyric: "lyric and personal poems",
  },
  ja: {
    farewell: "送別贈答",
    reply: "唱和応酬",
    object: "詠物題画",
    travel: "写景紀行",
    lyric: "抒情言志",
  },
  ko: {
    farewell: "송별 증답",
    reply: "창화 수답",
    object: "영물 제화",
    travel: "경물 기행",
    lyric: "서정 언지",
  },
  fr: {
    farewell: "poèmes d'adieu et d'envoi",
    reply: "poèmes de réponse et d'échange",
    object: "poèmes sur les objets et les peintures",
    travel: "poèmes de paysage et de voyage",
    lyric: "poèmes lyriques et personnels",
  },
  de: {
    farewell: "Abschieds- und Widmungsdichtung",
    reply: "Antwort- und Wechseldichtung",
    object: "Ding- und Bilddichtung",
    travel: "Landschafts- und Reisedichtung",
    lyric: "lyrische und persönliche Dichtung",
  },
  es: {
    farewell: "poesía de despedida y obsequio",
    reply: "poesía de respuesta e intercambio",
    object: "poesía de objetos y pintura",
    travel: "poesía de paisaje y viaje",
    lyric: "poesía lírica y personal",
  },
};

const DYNASTIES: Record<Language, Record<string, string>> = {
  "zh-CN": { 唐: "唐", 宋: "宋", 东晋: "东晋" },
  "zh-TW": { 唐: "唐", 宋: "宋", 东晋: "東晉" },
  en: { 唐: "Tang", 宋: "Song", 东晋: "Eastern Jin" },
  ja: { 唐: "唐", 宋: "宋", 东晋: "東晋" },
  ko: { 唐: "당", 宋: "송", 东晋: "동진" },
  fr: { 唐: "Tang", 宋: "Song", 东晋: "Jin oriental" },
  de: { 唐: "Tang", 宋: "Song", 东晋: "Östliche Jin" },
  es: { 唐: "Tang", 宋: "Song", 东晋: "Jin Oriental" },
};

function classifyTitle(title: string): Category {
  if (/送|别|寄|赠|留别|饯/.test(title)) return "farewell";
  if (/和|酬|答|次韵|奉|应制|应诏/.test(title)) return "reply";
  if (/咏|画|题.*(花|竹|松|梅|柳|月|雪|山水)|赋得/.test(title)) return "object";
  if (/登|望|游|过|宿|题|行|早|晚|夜|春|秋|山|水|江|湖|访/.test(title)) return "travel";
  return "lyric";
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

type BackgroundLocale = {
  approxYear: (year: number) => string;
  exactAge: (age: number) => string;
  unsureDate: string;
  unsureAge: string;
  sentence: (date: string, age: string) => string;
};

const BACKGROUND_LOCALES: Record<Exclude<Language, "zh-CN" | "zh-TW">, BackgroundLocale> = {
  en: {
    approxYear: (y) => `c. ${y}`,
    exactAge: (a) => `about ${a} years old`,
    unsureDate: "The exact year is uncertain",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `, when the poet was ${age}` : ""}.`,
  },
  ja: {
    approxYear: (y) => `西暦${y}年頃`,
    exactAge: (a) => `当時${a}歳頃`,
    unsureDate: "年代は不詳",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `、${age}` : ""}の作です。`,
  },
  ko: {
    approxYear: (y) => `서기 ${y}년경`,
    exactAge: (a) => `당시 약 ${a}세`,
    unsureDate: "연대는 불확실",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `, ${age}` : ""}에 지은 작품입니다.`,
  },
  fr: {
    approxYear: (y) => `vers ${y}`,
    exactAge: (a) => `à environ ${a} ans`,
    unsureDate: "La date exacte reste incertaine",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `, lorsque le poète avait ${age}` : ""}.`,
  },
  de: {
    approxYear: (y) => `um ${y}`,
    exactAge: (a) => `im Alter von etwa ${a} Jahren`,
    unsureDate: "Das genaue Jahr ist ungewiss",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `, als der Dichter ${age} war` : ""}.`,
  },
  es: {
    approxYear: (y) => `hacia ${y}`,
    exactAge: (a) => `con unos ${a} años`,
    unsureDate: "La fecha exacta es incierta",
    unsureAge: "",
    sentence: (date, age) => `${date}${age ? `, cuando el poeta tenía ${age}` : ""}.`,
  },
};

function localizedBackstory(language: Language, year: number | null, ageNum: number | null) {
  if (language === "zh-CN" || language === "zh-TW") return undefined;
  const loc = BACKGROUND_LOCALES[language] ?? BACKGROUND_LOCALES.en;
  const date = year !== null ? loc.approxYear(year) : loc.unsureDate;
  const age = ageNum !== null ? loc.exactAge(ageNum) : loc.unsureAge;
  return {
    createdAt: year !== null ? loc.approxYear(year) : loc.unsureDate,
    poetAge: ageNum !== null ? loc.exactAge(ageNum) : undefined,
    background: loc.sentence(date, age),
  };
}

export function buildPoetryDetails(
  text: string,
  author: string,
  title: string,
  dynasty: string,
  language: Language,
): QuoteDetails {
  const tpl = TEMPLATES[language] ?? TEMPLATES["zh-CN"];
  const categoryKey = classifyTitle(title);
  const category = (CATEGORIES[language] ?? CATEGORIES["zh-CN"])[categoryKey];
  const dynastyLabel =
    (DYNASTIES[language] ?? DYNASTIES["zh-CN"])[dynasty] ?? dynasty;
  const profile = POETS[author]?.[language];
  const values = {
    text,
    author,
    title,
    dynasty: dynastyLabel,
    category,
    style: profile?.style ?? tpl.unknownStyle,
    anecdote: profile?.anecdote ?? tpl.unknownStory,
  };
  const bg = getPoetryBackground(author, title, language);
  if (bg) {
    const isChinese = language === "zh-CN" || language === "zh-TW";
    const localized = isChinese ? undefined : localizedBackstory(language, bg.year, bg.ageNum);
    return {
      authorBio: profile?.bio ?? fill(tpl.unknownBio, values),
      analysis: fill(tpl.analysis, values),
      background: isChinese ? bg.context : localized?.background,
      createdAt: isChinese ? bg.time : localized?.createdAt,
      poetAge: isChinese ? bg.age : localized?.poetAge,
      story: fill(tpl.story, values),
    };
  }
  return {
    authorBio: profile?.bio ?? fill(tpl.unknownBio, values),
    analysis: fill(tpl.analysis, values),
    background: fill(tpl.background, values),
    story: fill(tpl.story, values),
  };
}
