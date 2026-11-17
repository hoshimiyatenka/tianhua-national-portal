window.PORTAL_DATA = [
  {
    "id": "party",
    "name": "天华帝国帝国党中央委员会",
    "branch": "party",
    "parent": null,
    "duty": "掌议政、荐才、组织民众。国家用人、定策，多自党中先议，再交议会与政府。",
    "sector": "中枢",
    "short": "党中央委员会",
    "alias": ""
  },
  {
    "id": "government",
    "name": "天华帝国中央政府委员会",
    "branch": "government",
    "parent": null,
    "duty": "国家最高行政机关。下设帝国国务院。",
    "sector": "中枢",
    "short": "中央政府委员会",
    "alias": ""
  },
  {
    "id": "parliament",
    "name": "天华帝国最高人民议会",
    "branch": "parliament",
    "parent": null,
    "duty": "国家最高民意机关。议国政、任要员、定律令。",
    "sector": "中枢",
    "short": "最高人民议会",
    "alias": "帝国议会"
  },
  {
    "id": "party-standing",
    "name": "帝国党中央常务委员会",
    "branch": "party",
    "parent": "party",
    "duty": "于党中央委员会闭会期间行使职权。",
    "sector": "中枢",
    "short": "党中央常委会",
    "alias": ""
  },
  {
    "id": "party-secret",
    "name": "帝国党中央机要处",
    "branch": "party",
    "parent": "party-standing",
    "duty": "常委会的日常办事机构，掌事务承办、机要文书、密件往来。",
    "sector": "中枢",
    "short": "",
    "alias": ""
  },
  {
    "id": "party-org",
    "name": "帝国党中央组织部",
    "branch": "party",
    "parent": "party-standing",
    "duty": "掌干部的选拔、考核、任免。",
    "sector": "中枢",
    "short": "组织部",
    "alias": ""
  },
  {
    "id": "party-publicity",
    "name": "帝国党中央宣传部",
    "branch": "party",
    "parent": "party-standing",
    "duty": "掌宣传、舆论、教化。",
    "sector": "中枢",
    "short": "宣传部",
    "alias": ""
  },
  {
    "id": "party-contact",
    "name": "帝国党中央对外联络部",
    "branch": "party",
    "parent": "party-standing",
    "duty": "掌对外联络、涉外交往。",
    "sector": "对外",
    "short": "对外联络部",
    "alias": ""
  },
  {
    "id": "party-law",
    "name": "帝国党中央政法委员会",
    "branch": "party",
    "parent": "party-standing",
    "duty": "掌政法，统协安全、司法、检察诸机关。",
    "sector": "司法",
    "short": "政法委",
    "alias": ""
  },
  {
    "id": "party-military",
    "name": "帝国党中央军事委员会",
    "branch": "party",
    "parent": "party",
    "duty": "党掌军的机关，主席由最高领袖兼任。",
    "sector": "国防",
    "short": "党军委",
    "alias": ""
  },
  {
    "id": "party-economic",
    "name": "帝国党中央经济事务委员会",
    "branch": "party",
    "parent": "party",
    "duty": "掌经济事务，下设帝国国家审计署与帝国国家资产委员会。",
    "sector": "中枢",
    "short": "经济事务委员会",
    "alias": ""
  },
  {
    "id": "audit",
    "name": "帝国国家审计署",
    "branch": "party",
    "parent": "party-economic",
    "duty": "掌财政审计、稽核钱粮出入。",
    "sector": "中枢",
    "short": "审计署",
    "alias": ""
  },
  {
    "id": "assets",
    "name": "帝国国家资产委员会",
    "branch": "party",
    "parent": "party-economic",
    "duty": "掌国有资产。",
    "sector": "中枢",
    "short": "国家资产委员会",
    "alias": ""
  },
  {
    "id": "foreign-affairs",
    "name": "帝国党中央外事委员会",
    "branch": "party",
    "parent": "party",
    "duty": "掌外事方针的统筹与决策。",
    "sector": "对外",
    "short": "外事委员会",
    "alias": ""
  },
  {
    "id": "reform",
    "name": "帝国党中央改革委员会",
    "branch": "party",
    "parent": "party",
    "duty": "掌体制改革的筹划与推进。",
    "sector": "中枢",
    "short": "改革委员会",
    "alias": ""
  },
  {
    "id": "parliament-standing",
    "name": "天华帝国最高人民议会常务委员会",
    "branch": "parliament",
    "parent": "parliament",
    "duty": "于最高人民议会闭会期间行使职权。",
    "sector": "中枢",
    "short": "议会常委会",
    "alias": ""
  },
  {
    "id": "government-military",
    "name": "天华帝国中央军事委员会",
    "branch": "government",
    "parent": "government",
    "duty": "政府掌军的机关，主席由最高领袖兼任，与党军委互不统属。",
    "sector": "国防",
    "short": "政府军委",
    "alias": ""
  },
  {
    "id": "state-council",
    "name": "帝国国务院",
    "branch": "government",
    "parent": "government",
    "duty": "中央政府委员会下设机关，各部、各委员会均隶于国务院。",
    "sector": "中枢",
    "short": "国务院",
    "alias": ""
  },
  {
    "id": "council-office",
    "name": "国务院办公厅",
    "branch": "government",
    "parent": "state-council",
    "duty": "掌日常庶务。",
    "sector": "中枢",
    "short": "办公厅",
    "alias": ""
  },
  {
    "id": "planning",
    "name": "国家计划委员会",
    "branch": "government",
    "parent": "state-council",
    "duty": "计划、统计、物资调配。",
    "sector": "中枢",
    "short": "",
    "alias": ""
  },
  {
    "id": "finance",
    "name": "财政部",
    "branch": "government",
    "parent": "state-council",
    "duty": "赋税、国库、预算。",
    "sector": "中枢",
    "short": "",
    "alias": ""
  },
  {
    "id": "interior",
    "name": "内务部",
    "branch": "government",
    "parent": "state-council",
    "duty": "民政、户籍、地方行政。",
    "sector": "中枢",
    "short": "",
    "alias": ""
  },
  {
    "id": "statistics",
    "name": "国家统计局",
    "branch": "government",
    "parent": "state-council",
    "duty": "掌标准与计量。",
    "sector": "中枢",
    "short": "",
    "alias": ""
  },
  {
    "id": "diplomacy",
    "name": "外交部",
    "branch": "government",
    "parent": "state-council",
    "duty": "邦交、使节、条约。",
    "sector": "对外",
    "short": "",
    "alias": ""
  },
  {
    "id": "foreign-trade",
    "name": "对外经济贸易部",
    "branch": "government",
    "parent": "state-council",
    "duty": "对外贸易、关津。",
    "sector": "对外",
    "short": "",
    "alias": ""
  },
  {
    "id": "resources",
    "name": "自然资源与生态环境部",
    "branch": "government",
    "parent": "state-council",
    "duty": "土地、矿藏、矿冶、测绘、勘界、生态环保。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "agriculture",
    "name": "农业部",
    "branch": "government",
    "parent": "state-council",
    "duty": "农桑、垦殖、仓廪。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "industry",
    "name": "工业与信息化部",
    "branch": "government",
    "parent": "state-council",
    "duty": "营造、工场、工业技术、信息化。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "science",
    "name": "科学技术部",
    "branch": "government",
    "parent": "state-council",
    "duty": "研究、发明、技术。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "water",
    "name": "水利部",
    "branch": "government",
    "parent": "state-council",
    "duty": "河渠、堤防、灌溉。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "construction",
    "name": "国家建设总局",
    "branch": "government",
    "parent": "state-council",
    "duty": "掌城乡建设、营造、住房。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "commerce",
    "name": "商务部",
    "branch": "government",
    "parent": "state-council",
    "duty": "市易、物价、内贸、金融。",
    "sector": "生产",
    "short": "",
    "alias": ""
  },
  {
    "id": "labor",
    "name": "劳动部",
    "branch": "government",
    "parent": "state-council",
    "duty": "劳工、恤养、抚恤。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "health",
    "name": "帝国卫生总局",
    "branch": "government",
    "parent": "state-council",
    "duty": "医政、防疫、药材。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "emergency",
    "name": "应急管理部",
    "branch": "government",
    "parent": "state-council",
    "duty": "掌震、火、疫诸灾的防备与赈救。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "education",
    "name": "教育部",
    "branch": "government",
    "parent": "state-council",
    "duty": "学校、学政、考选。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "culture",
    "name": "文化部",
    "branch": "government",
    "parent": "state-council",
    "duty": "教化、典籍、礼乐、节庆。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "transport",
    "name": "交通部",
    "branch": "government",
    "parent": "state-council",
    "duty": "道路、驿传、漕运、邮驿。",
    "sector": "民生",
    "short": "",
    "alias": ""
  },
  {
    "id": "justice",
    "name": "司法部",
    "branch": "government",
    "parent": "state-council",
    "duty": "律令编修、狱政、法务。",
    "sector": "司法",
    "short": "",
    "alias": ""
  },
  {
    "id": "public-safety",
    "name": "公共安全部",
    "branch": "government",
    "parent": "state-council",
    "duty": "治安、警政、巡捕。",
    "sector": "司法",
    "short": "",
    "alias": ""
  },
  {
    "id": "national-security",
    "name": "国家安全部",
    "branch": "government",
    "parent": "state-council",
    "duty": "反间、密侦、边防稽察。",
    "sector": "司法",
    "short": "",
    "alias": ""
  },
  {
    "id": "procuratorate",
    "name": "帝国中央检察院",
    "branch": "government",
    "parent": "state-council",
    "duty": "掌监察，纠劾百官。",
    "sector": "司法",
    "short": "",
    "alias": ""
  },
  {
    "id": "defense",
    "name": "国防部",
    "branch": "government",
    "parent": "state-council",
    "duty": "军需、兵役、武备营造。",
    "sector": "国防",
    "short": "",
    "alias": ""
  },
  {
    "id": "academy-science",
    "name": "帝国科学院",
    "branch": "government",
    "parent": "science",
    "duty": "掌基础研究与学术。",
    "sector": "生产",
    "short": "科学院",
    "alias": ""
  },
  {
    "id": "academy-engineering",
    "name": "帝国工程院",
    "branch": "government",
    "parent": "science",
    "duty": "掌工程技术与应用。",
    "sector": "生产",
    "short": "工程院",
    "alias": ""
  }
];
