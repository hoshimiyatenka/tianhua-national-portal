/* 制度与专题正文。所有段落均摘自《文明-天华帝国-国家机构》设定稿，不增写国家事实。 */
window.PORTAL_DOCS = (() => {
  const SOURCE = '《文明-天华帝国-国家机构》';
  const groups = [
    { name: '中枢', items: [
      { name: '国家计划委员会', duty: '计划、统计、物资调配。', org: 'planning' },
      { name: '财政部', duty: '赋税、国库、预算。', org: 'finance' },
      { name: '内务部', duty: '民政、户籍、地方行政。', org: 'interior' },
      { name: '国家统计局', duty: '掌标准与计量。', org: 'statistics' }
    ] },
    { name: '对外', items: [
      { name: '外交部', duty: '邦交、使节、条约。', org: 'diplomacy' },
      { name: '对外经济贸易部', duty: '对外贸易、关津。', org: 'foreign-trade' }
    ] },
    { name: '生产', items: [
      { name: '自然资源与生态环境部', duty: '土地、矿藏、矿冶、测绘、勘界、生态环保。', org: 'resources' },
      { name: '农业部', duty: '农桑、垦殖、仓廪。', org: 'agriculture' },
      { name: '工业与信息化部', duty: '营造、工场、工业技术、信息化。', org: 'industry' },
      { name: '科学技术部', duty: '研究、发明、技术。', org: 'science', children: [
        { name: '帝国科学院', duty: '掌基础研究与学术。', org: 'academy-science' },
        { name: '帝国工程院', duty: '掌工程技术与应用。', org: 'academy-engineering' }
      ] },
      { name: '水利部', duty: '河渠、堤防、灌溉。', org: 'water' },
      { name: '国家建设总局', duty: '掌城乡建设、营造、住房。', org: 'construction' },
      { name: '商务部', duty: '市易、物价、内贸、金融。', org: 'commerce' }
    ] },
    { name: '民生', items: [
      { name: '劳动部', duty: '劳工、恤养、抚恤。', org: 'labor' },
      { name: '帝国卫生总局', duty: '医政、防疫、药材。', org: 'health' },
      { name: '应急管理部', duty: '掌震、火、疫诸灾的防备与赈救。', org: 'emergency' },
      { name: '教育部', duty: '学校、学政、考选。', org: 'education' },
      { name: '文化部', duty: '教化、典籍、礼乐、节庆。', org: 'culture' },
      { name: '交通部', duty: '道路、驿传、漕运、邮驿。', org: 'transport' }
    ] },
    { name: '司法', items: [
      { name: '司法部', duty: '律令编修、狱政、法务。', org: 'justice' },
      { name: '公共安全部', duty: '治安、警政、巡捕。', org: 'public-safety' },
      { name: '国家安全部', duty: '反间、密侦、边防稽察。', org: 'national-security' },
      { name: '帝国中央检察院', duty: '掌监察，纠劾百官。', org: 'procuratorate' }
    ] },
    { name: '国防', items: [
      { name: '国防部', duty: '军需、兵役、武备营造。', org: 'defense' }
    ] }
  ];

  const CH = {
    general: {
      no: '01', title: '总纲', anchor: 'general',
      paras: [
        '天华对外称帝国，对内行的是另一套。',
        '「帝国」二字是给外人看的。四邻看到的是一个帝国的名号、一位至高无上的领袖、一套森严的仪制，看上去就是个不容轻犯的大国。这层名号像一副甲，穿上它，旁人便不敢轻易来犯。',
        '而在名号之内，真正管事的是另一套机器：党、议会、政府三处共掌国政，凡事有计划、有统计、有监察。最高领袖在这套机器里，与其说是予取予求的君主，不如说是机器推出来、又被机器约束着的主事人。',
        '于是看天华的机构，得分两层：一层是给外人看的「名」，一层是里头运转的「实」。同一个机关，往往对外一个叫法，对内一个叫法。'
      ],
      orgs: ['party', 'government', 'parliament']
    },
    supreme: {
      no: '02', title: '最高机关', anchor: 'supreme',
      paras: ['天华的最高之权，不在一个人手里，也不在一处，而是分掌在三处，彼此平级：'],
      bullets: [
        '天华帝国帝国党中央委员会——党。',
        '天华帝国中央政府委员会——政。',
        '天华帝国最高人民议会——议。'
      ],
      tail: ['三者不相统属，各司其职，共为国之最高。凡国之大政，须三者会商而后行。这一层，就是名号之下真正拿主意的「实」。'],
      orgs: ['party', 'government', 'parliament']
    },
    leader: {
      no: '03', title: '最高领袖', anchor: 'leader',
      paras: ['天华的至高之位，落在一个人的身上。这个人一身兼着这些名分，按次第排开：'],
      bullets: [
        '天华帝国帝国党中央委员会主席——党的首脑。',
        '天华帝国中央政府委员会委员长——政府的首脑。',
        '天华帝国最高人民议会副议长——议会的副首。',
        '帝国党中央军事委员会主席——党掌军之首。',
        '天华帝国中央军事委员会主席——政府掌军之首。'
      ],
      tail: [
        '头两个名分最实：党与政府都听他的。议会那一个却只落一个「副」字——议会的正席另有人在。至于两处军委，本属党、政；他既是党主席、又是政府委员长，两处军委的主席便一并落在他身上。',
        '这个位子不世袭，由最高人民议会推举产生。任期届满，或失职不堪其位，议会可另推一人。'
      ],
      orgs: ['party', 'government', 'parliament', 'party-military', 'government-military']
    },
    party: {
      no: '04', title: '帝国党', anchor: 'party',
      paras: [
        '帝国党，天华的执政党。',
        '党的最高机关为帝国党中央委员会，掌议政、荐才、组织民众。中央委员会主席即最高领袖。国家用人、定策，多自党中先议，再交议会与政府。',
        '党中央委员会之下，设帝国党中央常务委员会，于中央委员会闭会期间行使职权。常务委员会之下，帝国党中央机要处为常委会的日常办事机构，掌事务承办、机要文书、密件往来；帝国党中央组织部掌干部的选拔、考核、任免；帝国党中央宣传部掌宣传、舆论、教化；帝国党中央对外联络部掌对外联络、涉外交往；帝国党中央政法委员会掌政法，统协安全、司法、检察诸机关。',
        '另设帝国党中央军事委员会，为党掌军的机关，主席由最高领袖兼任。',
        '另设帝国党中央经济事务委员会，掌经济事务。委员会之下，帝国国家审计署掌财政审计、稽核钱粮出入，帝国国家资产委员会掌国有资产。',
        '另设帝国党中央外事委员会，掌外事方针的统筹与决策。',
        '另设帝国党中央改革委员会，掌体制改革的筹划与推进。'
      ],
      orgs: ['party', 'party-standing', 'party-law', 'party-economic', 'audit', 'party-military']
    },
    parliament: {
      no: '05', title: '最高人民议会', anchor: 'parliament',
      paras: [
        '天华帝国最高人民议会（对外通称「帝国议会」）。',
        '国家的最高民意机关。代表由地方逐级推选而来，不世袭，也不由上面指派。每年召开一次全体会议，议国政、任要员、定律令。',
        '议会设议长一人、副议长若干人，主持会务；下设天华帝国最高人民议会常务委员会，于议会闭会期间行使职权。最高领袖位居副议长之列。',
        '议长由议会代表互选产生，不由最高领袖任免，也不得由最高领袖兼任。党、政两处已归最高领袖一人，议会的正席便另属他人——正席与领袖分任，是天华防一人专权的一道关卡。'
      ],
      orgs: ['parliament', 'parliament-standing']
    },
    administration: {
      no: '06', title: '中央政府委员会', anchor: 'administration',
      paras: [
        '天华帝国中央政府委员会，最高行政机关。',
        '首长为中央政府委员会委员长，即最高领袖，由最高人民议会任免。',
        '中央政府委员会之下，设帝国国务院。国务院下设国务院办公厅，掌日常庶务；另设各部、各委员会，分掌庶政：'
      ],
      groups: groups,
      orgs: ['government', 'state-council', 'council-office', 'science', 'academy-science', 'academy-engineering']
    },
    military: {
      no: '07', title: '军事机关', anchor: 'military',
      paras: [
        '天华的军权分作两处，各归其本：',
        '帝国党中央军事委员会——隶属帝国党中央委员会，是党掌军的机关，主席由最高领袖兼任。',
        '天华帝国中央军事委员会——隶属天华帝国中央政府委员会，是政府掌军的机关，主席由最高领袖兼任。',
        '两处军委一属党、一属政，各听本机关之命，互不统属。军队对外称帝国军，对内称人民军。'
      ],
      orgs: ['party-military', 'government-military', 'defense']
    },
    supervision: {
      no: '01', title: '审计与国有资产', anchor: 'supervision-audit',
      paras: [
        '另设帝国党中央经济事务委员会，掌经济事务。委员会之下，帝国国家审计署掌财政审计、稽核钱粮出入，帝国国家资产委员会掌国有资产。'
      ],
      orgs: ['party-economic', 'audit', 'assets']
    },
    supervision2: {
      no: '02', title: '监察与统协', anchor: 'supervision-coordination',
      paras: [
        '帝国中央检察院——掌监察，纠劾百官。',
        '帝国党中央政法委员会掌政法，统协安全、司法、检察诸机关。',
        '两处军委一属党、一属政，各听本机关之命，互不统属。'
      ],
      orgs: ['procuratorate', 'party-law', 'public-safety', 'national-security', 'justice']
    },
    science: {
      no: '01', title: '部与两院', anchor: 'science-orgs',
      paras: [
        '中央政府委员会之下，设帝国国务院。国务院下设国务院办公厅，掌日常庶务；另设各部、各委员会，分掌庶政：',
        '科学技术部——研究、发明、技术。',
        '帝国科学院——掌基础研究与学术。',
        '帝国工程院——掌工程技术与应用。'
      ],
      orgs: ['government', 'state-council', 'science', 'academy-science', 'academy-engineering']
    }
  };

  const governance = {
    slug: 'governance', kind: '国家制度', title: '国家如何运行',
    subtitle: '党、政、议三处平级，共掌国政。从机关职责到组织关系，读懂名号之内的国家运转。',
    lead: '天华对外称帝国，对内行的是另一套。',
    kicker: '认识天华 / 国家制度',
    chapters: [CH.general, CH.supreme, CH.leader, CH.party, CH.parliament, CH.administration, CH.military],
    source: SOURCE
  };

  const topics = [
    { slug: 'names', no: '01', kind: '专题公开', title: '名实两轨', subtitle: '对外称帝国，对内行另一套。', lead: '一层是给外人看的「名」，一层是里头运转的「实」。', chapters: [CH.general], source: SOURCE },
    { slug: 'three-bodies', no: '02', kind: '专题公开', title: '三个平级最高机关', subtitle: '最高之权分掌三处，彼此平级。', lead: '三者不相统属，各司其职，共为国之最高。', chapters: [CH.supreme], source: SOURCE },
    { slug: 'leader', no: '03', kind: '专题公开', title: '最高领袖与任职', subtitle: '一身兼数名分，位由议会推举。', lead: '这个位子不世袭，由最高人民议会推举产生。', chapters: [CH.leader], source: SOURCE },
    { slug: 'party-system', no: '04', kind: '专题公开', title: '帝国党与党务机关', subtitle: '掌议政、荐才、组织民众。', lead: '国家用人、定策，多自党中先议，再交议会与政府。', chapters: [CH.party], source: SOURCE },
    { slug: 'parliament', no: '05', kind: '专题公开', title: '最高人民议会', subtitle: '议国政、任要员、定律令。', lead: '正席与领袖分任，是天华防一人专权的一道关卡。', chapters: [CH.parliament], source: SOURCE },
    { slug: 'administration', no: '06', kind: '专题公开', title: '中央政府委员会与国务院', subtitle: '各部、各委员会均隶于国务院。', lead: '中央政府委员会之下，设帝国国务院。', chapters: [CH.administration], source: SOURCE },
    { slug: 'military', no: '07', kind: '专题公开', title: '军权两分', subtitle: '两处军委一属党、一属政。', lead: '两处军委各听本机关之命，互不统属。', chapters: [CH.military], source: SOURCE },
    { slug: 'supervision', no: '08', kind: '专题公开', title: '审计、监察与统协', subtitle: '隶属、统协与监察分别记录。', lead: '帝国国家审计署掌财政审计、稽核钱粮出入。', chapters: [CH.supervision, CH.supervision2], source: SOURCE },
    { slug: 'science', no: '09', kind: '专题公开', title: '科学技术部与两院', subtitle: '研究、发明、技术；基础研究与工程技术。', lead: '科学技术部——研究、发明、技术。', chapters: [CH.science], source: SOURCE }
  ];

  return { governance, topics, source: SOURCE };
})();
