window.PORTAL_DATA = [
  {
    "id": "party",
    "name": "天华帝国帝国党中央委员会",
    "branch": "party",
    "parent": null,
    "depth": 0,
    "duty": "帝国党，天华的执政党。党的最高机关为帝国党中央委员会，负责议政、荐才、组织民众。中央委员会主席即最高领袖。国家用人、定策，多自党中先议，再交议会与政府。　党中央委员会之下设帝国党中央常务委员会，于中央委员会闭会期间行使职权。常务委员会之下为日常办事与职能机关：帝国党中央办公厅，为最高领袖之服务机关，专侍领袖本人；帝国党中央机要处掌事务承办、机要文书、密件往来；帝国党中央组织部掌干部的选拔、考核、任免；帝国党中央宣传部掌宣传、舆论、教化；帝国党中央对外联络部掌对外联络、涉外交往；帝国党中央政法委员会掌政法，统协安全、司法、检察、审判诸机关。　与常务委员会同层，另设六个委员会：帝国党中央军事委员会，为党掌军的机关；帝国党中央经济事务委员会，负责经济事务，下辖帝国国家审计署（财政审计、稽核钱粮出入）与帝国国家资产委员会（国有资产）；帝国党中央外事委员会，负责外事方针的统筹与决策；帝国党中央改革委员会，负责体制改革的筹划与推进；帝国党中央天礼事务委员会，负责天礼大政之统筹，定历法、天象、择吉之制；帝国党中央纪律检查委员会，负责党纪，纠察党员违犯党纪之事。",
    "sector": "中枢",
    "type": "最高机关",
    "short": "党中央委员会",
    "abbr": "帝国党中央委员会",
    "tags": [
      "中枢"
    ],
    "relations": [
      {
        "type": "平级关系",
        "target": "government",
        "note": "党中央委员会、中央政府委员会、最高人民议会三者平级，互不统属。"
      }
    ]
  },
  {
    "id": "government",
    "name": "天华帝国中央政府委员会",
    "branch": "government",
    "parent": null,
    "depth": 0,
    "duty": "天华帝国中央政府委员会，是最高行政机关。首长为中央政府委员会委员长，即最高领袖，由最高人民议会任免。　中央政府委员会之下设帝国国务院。国务院下设国务院办公厅，负责日常庶务；另设各部、各委员会，分掌庶政。层次为：中央政府委员会 → 帝国国务院 → 各部各委员会。　军权分作两处，各归其本。政府这一处的军权归天华帝国中央军事委员会。　中央政府委员会另直辖三机关：天华帝国中央天礼委员会掌历法、天象、择吉、纪年、朝会、祭祀、册封、舆服、印绶；天华帝国中央银行掌钱法、铸币、货币发行；天华帝国中央历史文化事务委员会掌通译、外事文书、四夷语，兼掌起居注、官修史、帐籍档案。三者不与国务院各部同列。",
    "sector": "中枢",
    "type": "最高机关",
    "short": "中央政府委员会",
    "abbr": "委员会",
    "tags": [
      "中枢"
    ],
    "relations": [
      {
        "type": "平级关系",
        "target": "parliament",
        "note": "党中央委员会、中央政府委员会、最高人民议会三者平级，互不统属。"
      }
    ]
  },
  {
    "id": "parliament",
    "name": "天华帝国最高人民议会",
    "branch": "parliament",
    "parent": null,
    "depth": 0,
    "duty": "天华帝国最高人民议会，对外通称「帝国议会」，是国家的最高民意机关。代表由地方逐级推选而来，不世袭，也不由上面指派。每年召开一次全体会议，议国政、任要员、定律令。　议会设议长一人、副议长若干人，主持会务；下设天华帝国最高人民议会常务委员会，于议会闭会期间行使职权。最高领袖位居副议长之列。　议长由议会代表互选产生，不由最高领袖任免，也不得由最高领袖兼任。党、政两处已归最高领袖一人，议会的正席便另属他人 —— 正席与领袖分任，是天华防一人专权的一道关卡。",
    "sector": "中枢",
    "type": "最高机关",
    "short": "最高人民议会",
    "abbr": "最高人民议会",
    "alias": "帝国议会",
    "name_outer": "帝国议会",
    "tags": [
      "中枢"
    ],
    "relations": [
      {
        "type": "平级关系",
        "target": "party",
        "note": "党中央委员会、中央政府委员会、最高人民议会三者平级，互不统属。"
      }
    ]
  },
  {
    "id": "party-standing",
    "name": "帝国党中央常务委员会",
    "branch": "party",
    "parent": "party",
    "depth": 1,
    "duty": "帝国党中央常务委员会，于帝国党中央委员会闭会期间行使职权。　其下设日常办事与职能机关九：帝国党中央办公厅、帝国党中央机要处、帝国党中央组织部、帝国党中央宣传部、帝国党中央对外联络部、帝国党中央政法委员会、帝国党中央统一战线工作部、帝国党中央政策研究室、帝国党中央党校。",
    "sector": "中枢",
    "type": "常设机关",
    "short": "党中央常委会",
    "abbr": "常务委员会",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "party-secret",
    "name": "帝国党中央机要处",
    "branch": "party",
    "parent": "party-standing",
    "depth": 2,
    "duty": "负责事务承办、机要文书、密件往来。管理党的机要通信与密码，承办中央文件的印制、分发与归档。下设机要文书局、密件交换局、密码管理局。",
    "sector": "中枢",
    "type": "常委会下设机关",
    "abbr": "机要处",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "party-org",
    "name": "帝国党中央组织部",
    "branch": "party",
    "parent": "party-standing",
    "depth": 2,
    "duty": "负责干部的选拔、考核、任免与监督，管理党的组织建设与人才工作。下设党政干部局、地方干部局、干部监督局、人才工作局、组织建设局。",
    "sector": "中枢",
    "type": "常委会下设机关",
    "short": "组织部",
    "abbr": "组织部",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "party-publicity",
    "name": "帝国党中央宣传部",
    "branch": "party",
    "parent": "party-standing",
    "depth": 2,
    "duty": "负责宣传、舆论、教化。拟订宣传方针，管理新闻出版与文艺，引导社会舆情，组织理论教育。下设理论局、新闻局、出版局、文艺局、舆情管理局，另设帝国社会科学院。",
    "sector": "中枢",
    "type": "常委会下设机关",
    "short": "宣传部",
    "abbr": "宣传部",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "party-contact",
    "name": "帝国党中央对外联络部",
    "branch": "party",
    "parent": "party-standing",
    "depth": 2,
    "duty": "负责对外联络、涉外交往。开展与各国政党的党际交往，研究国际形势，协调党的外事活动。下设周边国家局、大国关系局、发展中国家局、国际政党交流局。",
    "sector": "对外",
    "type": "常委会下设机关",
    "short": "对外联络部",
    "abbr": "对外联络部",
    "tags": [
      "对外"
    ]
  },
  {
    "id": "party-law",
    "name": "帝国党中央政法委员会",
    "branch": "party",
    "parent": "party-standing",
    "depth": 2,
    "duty": "负责政法，统协安全、司法、检察、审判诸机关。议定政法工作方针，指导司法体制改革，维护社会稳定，推进法治建设。下设执法监督局、司法改革局、社会稳定指导局、法治建设局。",
    "sector": "司法",
    "type": "常委会下设机关",
    "short": "政法委",
    "abbr": "政法委员会",
    "tags": [
      "司法"
    ],
    "relations": [
      {
        "type": "统协关系",
        "target": "public-safety",
        "note": "统协公共安全、国家安全、司法、检察诸机关；相关政府机关仍按原有隶属关系展示。"
      },
      {
        "type": "统协关系",
        "target": "national-security",
        "note": "统协关系，不改变机关隶属。"
      },
      {
        "type": "统协关系",
        "target": "justice",
        "note": "统协关系，不改变机关隶属。"
      },
      {
        "type": "统协关系",
        "target": "procuratorate",
        "note": "统协关系，不改变机关隶属。"
      },
      {
        "type": "统协关系",
        "target": "g-2023cd747eea",
        "note": "统协关系，不改变机关隶属。"
      }
    ]
  },
  {
    "id": "party-military",
    "name": "帝国党中央军事委员会",
    "branch": "party",
    "parent": "party",
    "depth": 1,
    "duty": "党掌军的最高机关，主席由最高领袖兼任。决定军事战略与军队建设的方针，审定军队编制体制与重要人事，领导军队政治工作与纪律检查。其日常办事与职能机关由军委办公厅及政治工作局、军队组织局、战略规划局等分任。",
    "sector": "国防",
    "type": "党中央委员会下设委员会",
    "short": "党军委",
    "abbr": "军事委员会",
    "tags": [
      "国防"
    ],
    "relations": [
      {
        "type": "互不统属",
        "target": "government-military",
        "note": "两处军委一属党、一属政，互不统属；主席由最高领袖兼任属于人员任职，不改变机关隶属。"
      }
    ]
  },
  {
    "id": "party-economic",
    "name": "帝国党中央经济事务委员会",
    "branch": "party",
    "parent": "party",
    "depth": 1,
    "duty": "负责经济事务的党侧领导机关。审议国民经济与社会发展重大方针，统筹财政、审计与国有资产管理，会同政府有关部门推进经济体制改革。下设帝国国家审计署与帝国国家资产委员会。",
    "sector": "中枢",
    "type": "党中央委员会下设委员会",
    "short": "经济事务委员会",
    "abbr": "经济事务委员会",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "audit",
    "name": "帝国国家审计署",
    "branch": "party",
    "parent": "party-economic",
    "depth": 2,
    "duty": "负责财政审计、稽核钱粮出入。审计中央预算执行与决算，审计国有金融机构、企业与固定资产投资项目，审计社会保障资金。下设财政审计司、金融审计司、企业审计司、固定资产投资审计司、社会保障审计司。",
    "sector": "中枢",
    "type": "委员会下设机关",
    "short": "审计署",
    "abbr": "国家审计署",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "assets",
    "name": "帝国国家资产委员会",
    "branch": "party",
    "parent": "party-economic",
    "depth": 2,
    "duty": "负责国有资产。履行国有资本出资人职责，管理产权登记与交易，推进国有企业改革重组，考核经营业绩与薪酬分配。下设产权管理局、企业改革局、资本运营局、考核分配局、监督稽查局。",
    "sector": "中枢",
    "type": "委员会下设机关",
    "short": "国家资产委员会",
    "abbr": "国家资产委员会",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "foreign-affairs",
    "name": "帝国党中央外事委员会",
    "branch": "party",
    "parent": "party",
    "depth": 1,
    "duty": "负责外事方针的统筹与决策。议定对外政策总方针，协调党际交往与政府外事，审议重大涉外事项。下设党际交流局、国际形势研究局、外事协调局、海外联络局。",
    "sector": "对外",
    "type": "党中央委员会下设委员会",
    "short": "外事委员会",
    "abbr": "外事委员会",
    "tags": [
      "对外"
    ]
  },
  {
    "id": "reform",
    "name": "帝国党中央改革委员会",
    "branch": "party",
    "parent": "party",
    "depth": 1,
    "duty": "负责体制改革的筹划与推进。拟订改革总体方案，统筹重点领域改革任务，组织改革试点与成效评估。下设体制改革局、政策评估局、改革试点局、制度创新局。",
    "sector": "中枢",
    "type": "党中央委员会下设委员会",
    "short": "改革委员会",
    "abbr": "改革委员会",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "parliament-standing",
    "name": "天华帝国最高人民议会常务委员会",
    "branch": "parliament",
    "parent": "parliament",
    "depth": 1,
    "duty": "负责最高人民议会闭会期间的职权。解释法律，监督政府、法院与检察院工作，决定任免与条约批准事项；召集议会会议，主持选举。",
    "sector": "中枢",
    "type": "常设机关",
    "short": "议会常委会",
    "abbr": "常务委员会",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "government-military",
    "name": "天华帝国中央军事委员会",
    "branch": "government",
    "parent": "government",
    "depth": 1,
    "duty": "天华帝国中央军事委员会，隶属天华帝国中央政府委员会，是政府掌军的机关，主席由最高领袖兼任。　两处军委一属党、一属政，各听本机关之命，互不统属。军队对外称帝国军，对内称人民军。　其下设帝国军事参谋本部，以及海军总府、陆军总府、空军总府、太空军本部四总府。",
    "sector": "国防",
    "type": "政府军事机关",
    "short": "政府军委",
    "abbr": "委员会",
    "tags": [
      "国防"
    ],
    "relations": [
      {
        "type": "互不统属",
        "target": "party-military",
        "note": "两处军委一属党、一属政，互不统属；主席由最高领袖兼任属于人员任职，不改变机关隶属。"
      }
    ]
  },
  {
    "id": "state-council",
    "name": "帝国国务院",
    "branch": "government",
    "parent": "government",
    "depth": 1,
    "duty": "帝国国务院，是中央政府委员会之下的最高行政机关。其首长（总理一类）尚未定名，与中央政府委员会委员长的关系亦待定。　国务院下设国务院办公厅，负责日常庶务；另设各部、各委员会，分掌庶政。层次为：中央政府委员会 → 帝国国务院 → 各部各委员会。　各部、各委员会按职掌分六组：中枢、对外、生产、民生、司法、国防。　除各部委外，另设直属机构九：帝国税务总局、帝国海关总署、帝国金融监管委员会、帝国知识产权局、帝国林业与草原局、帝国医疗保障局、帝国广播电视局、帝国通讯社、帝国气象局。九者专司一职，与各部委同受国务院节制，而不列入部委序列。",
    "sector": "中枢",
    "type": "最高行政机关下设机关",
    "short": "国务院",
    "abbr": "国务院",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "council-office",
    "name": "国务院办公厅",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "协助国务院领导处理国务院日常工作；承办国务院会议与文电，组织督查督办与政务信息；管理国务院机关事务、信访与参事文史工作。",
    "sector": "中枢",
    "type": "国务院办事机构",
    "short": "办公厅",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "planning",
    "name": "国家计划委员会",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订国民经济和社会发展战略与中长期规划，编制年度计划；统筹固定资产投资、价格与物资调配；协调经济体制改革与宏观经济政策。",
    "sector": "中枢",
    "type": "国务院下设机构",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "finance",
    "name": "财政部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "统筹国家财政收支与预算，拟订财政政策、税收政策与财政体制；管理政府债务、国有资产与会计事务；监督财政资金使用，编报中央预决算。",
    "sector": "中枢",
    "type": "国务院下设机构",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "interior",
    "name": "内务部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "负责民政事务与社会治理，管理户籍、社会救助、社会福利、社会组织与区划地名；指导基层政权建设与养老服务。",
    "sector": "中枢",
    "type": "国务院下设机构",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "statistics",
    "name": "国家统计局",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "组织统计调查与国民经济核算；管理统计标准、数据资源与统计执法；发布统计数据，开展统计分析与监测。",
    "sector": "中枢",
    "type": "国务院下设机构",
    "tags": [
      "中枢"
    ]
  },
  {
    "id": "diplomacy",
    "name": "外交部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "办理国家对外关系事务，代表国家进行外交交涉与谈判；管理驻外使领馆与外国驻华机构；拟订外交政策，统筹涉外事务。",
    "sector": "对外",
    "type": "国务院下设机构",
    "tags": [
      "对外"
    ]
  },
  {
    "id": "foreign-trade",
    "name": "对外经济贸易部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订对外贸易与国际经济合作政策；管理进出口、口岸、服务贸易与外商投资；组织贸易救济调查与经贸谈判。",
    "sector": "对外",
    "type": "国务院下设机构",
    "tags": [
      "对外"
    ]
  },
  {
    "id": "resources",
    "name": "自然资源与生态环境部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "统一行使全民所有自然资源资产所有者职责与国土空间用途管制职责；管理国土空间规划、耕地保护、矿产与海域海岛；监督管理生态环境，组织环境影响评价、污染防治与生态保护修复。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "agriculture",
    "name": "农业部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订农业农村发展规划与政策；管理种植业、畜牧兽医、渔业、种业与农机化；负责农产品质量安全、粮食储备与农田建设。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "industry",
    "name": "工业与信息化部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订工业与信息化发展战略与政策；管理制造业、电子信息与软件产业；负责信息通信、无线电与网络安全管理，推进两化融合与中小企业发展。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "science",
    "name": "科学技术部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订科技发展规划与政策，统筹基础研究、高新技术与社会发展科技；管理科技计划、成果转化与科技评估，推进创新体系建设。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "water",
    "name": "水利部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订水利发展战略与规划；管理水资源、河湖、水土保持与农村水利；组织水利工程建设与水旱灾害防御，管理水库移民。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "construction",
    "name": "国家建设总局",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订城乡建设与住房政策；管理住房保障、房地产与建筑市场；监督工程质量安全，推进建筑节能与城市管理。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "commerce",
    "name": "商务部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订国内外贸易与市场流通政策；管理市场秩序、市场建设与流通业发展；监管电子商务与反垄断，保护消费者权益。",
    "sector": "生产",
    "type": "国务院下设机构",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "labor",
    "name": "劳动部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订就业、劳动关系与社会保险政策；管理工资福利、职业能力建设与人力资源市场；负责劳动保障监察与调解仲裁。",
    "sector": "民生",
    "type": "国务院下设机构",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "health",
    "name": "帝国卫生总局",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订卫生健康政策与规划；管理医疗服务、疾病预防控制、基层卫生与妇幼健康；负责药品与医疗器械监管、卫生应急与食品安全标准。",
    "sector": "民生",
    "type": "国务院下设机构",
    "abbr": "卫生总局",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "emergency",
    "name": "应急管理部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "组织指导突发事件应急处置与综合防灾减灾；管理消防、防汛抗旱、地震地质灾害救援与救灾物资；监督安全生产与危险化学品安全。",
    "sector": "民生",
    "type": "国务院下设机构",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "education",
    "name": "教育部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订教育事业发展规划与政策；管理基础教育、职业教育、高等教育与学位研究生教育；负责招生考试、教师队伍、教材与教育督导。",
    "sector": "民生",
    "type": "国务院下设机构",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "culture",
    "name": "文化部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订文化事业与文化产业政策；管理公共文化、艺术创作、非物质文化遗产、典籍文献与文物；监管文化市场，开展对外文化交流。",
    "sector": "民生",
    "type": "国务院下设机构",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "transport",
    "name": "交通部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "拟订交通运输发展战略与规划；管理公路、水路、邮政与综合运输服务；负责水上交通安全、救助打捞与运输安全质量监督。",
    "sector": "民生",
    "type": "国务院下设机构",
    "tags": [
      "民生"
    ]
  },
  {
    "id": "justice",
    "name": "司法部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "负责司法行政，管理监狱、戒毒与社区矫正；指导律师、公证、司法鉴定、法律援助与人民调解；承办行政复议与法治督察。",
    "sector": "司法",
    "type": "国务院下设机构",
    "tags": [
      "司法"
    ]
  },
  {
    "id": "public-safety",
    "name": "公共安全部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "负责社会治安、刑事侦查与公共安全管理；管理户籍、出入境、交通与网络安全；指导监督地方公安机关，维护社会秩序。",
    "sector": "司法",
    "type": "国务院下设机构",
    "tags": [
      "司法"
    ]
  },
  {
    "id": "national-security",
    "name": "国家安全部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "负责反间谍与国家安全情报工作；管理边境安全、技术侦察与涉外安全事务；开展国家安全法治与宣传教育。",
    "sector": "司法",
    "type": "国务院下设机构",
    "tags": [
      "司法"
    ]
  },
  {
    "id": "procuratorate",
    "name": "帝国中央检察院",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "国家最高检察机关；领导地方各级检察院与专门检察院工作；行使公诉、侦查监督、公益诉讼与法律监督职权。",
    "sector": "司法",
    "type": "国务院下设机构",
    "abbr": "中央检察院",
    "tags": [
      "司法"
    ]
  },
  {
    "id": "defense",
    "name": "国防部",
    "branch": "government",
    "parent": "state-council",
    "depth": 2,
    "duty": "负责国防建设与军事行政，拟订国防政策与军事规划；管理兵役动员、装备工业、军需保障与军籍人事；开展国防外事与国防教育。",
    "sector": "国防",
    "type": "国务院下设机构",
    "tags": [
      "国防"
    ]
  },
  {
    "id": "academy-science",
    "name": "帝国科学院",
    "branch": "government",
    "parent": "science",
    "depth": 3,
    "duty": "国家自然科学最高学术机构，组织院士增选与学部咨询；管理所属科研机构。",
    "sector": "生产",
    "type": "部属机构",
    "short": "科学院",
    "abbr": "科学院",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "academy-engineering",
    "name": "帝国工程院",
    "branch": "government",
    "parent": "science",
    "depth": 3,
    "duty": "国家工程科技最高咨询学术机构，组织院士增选与工程科技咨询。",
    "sector": "生产",
    "type": "部属机构",
    "short": "工程院",
    "abbr": "工程院",
    "tags": [
      "生产"
    ]
  },
  {
    "id": "g-a84b3f44d0cd",
    "name": "海军总府",
    "branch": "government",
    "parent": "government-military",
    "depth": 2,
    "duty": "负责海军的建设、训练与作战指挥；统辖各海军编制，拟订造舰与舰队编制计划，组织远海训练与海上防卫。",
    "sector": "国防",
    "type": "组成机构",
    "tags": [
      "国防"
    ]
  }
];
