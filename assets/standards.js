/* 天华帝国 · 国家文书及计量数据库（原国家标准栏目）
   页面内容与交互由本文件提供，app.js 只负责路由与容器。
   结构：数据库位置条 → 公开库卡片页头 → 横向分册导航 → 左侧目录与连续条文 → 十二种样张墙。
   地址：#/database/standards 默认第一册第一节；#/database/standards/clause-N 直达文书格式某节；#/database/standards/measure|calendar|symbol 直达某册；#/database/standards/measure-N|calendar-N 直达某节；#/database/standards/samples 直达样张墙。 */
(function () {
  'use strict';

  var MEASURE_HTML = `  <!-- ============ 计量标准 ============ -->
  <div class="std-shell" data-book-shell="measure">
    <aside class="std-toc">
      <div class="db-eyebrow"><span>CONTENTS</span></div>
      <h2>计量标准目录</h2>
      <ol aria-label="计量标准目录">
        <li><a href="#/database/standards/measure-1"><span>1.</span>适用范围与原则</a></li>
        <li><a href="#/database/standards/measure-2"><span>2.</span>长度与面积</a></li>
        <li><a href="#/database/standards/measure-3"><span>3.</span>容量与体积</a></li>
        <li><a href="#/database/standards/measure-4"><span>4.</span>重量与质量</a></li>
        <li><a href="#/database/standards/measure-5"><span>5.</span>时间与授时</a></li>
        <li><a href="#/database/standards/measure-6"><span>6.</span>数字与科学单位</a></li>
        <li><a href="#/database/standards/measure-7"><span>7.</span>器具检定与责任</a></li>
        <li><a href="#/database/standards/measure-8"><span>8.</span>施行与修订</a></li>
      </ol>
    </aside>

    <article class="std-article">
      <header class="std-article-head">
        <div>
          <div class="db-eyebrow"><span>TH/GB 002—2026</span></div>
          <h2>《计量标准》</h2>
        </div>
        <div class="std-article-count"><b>08</b><span>节在册</span></div>
      </header>

      <section class="std-clause is-on" id="measure-1">
        <header><span class="cn">1.</span><h2>适用范围与法定原则</h2></header>
        <div>
          <p><b>1.1</b> 本标准规定天华帝国法定基本计量单位（长度、容量、重量、时间）、常用导出单位、天华传统典制与法定公制的精确换算规则，以及计量器具检定与国家授时规范。</p>
          <p><b>1.2</b> 国家实行“法定公制为主、天华典制精确并轨”的统一计量体制。全国一切国家立法、税册、海关报关、国防军工、航天与空间门管控、金融结算、医疗卫生及科学研究，一律强制使用法定公制单位；礼仪典籍、传统农商及日常民生使用天华典制单位的，必须严格依照本标准规定的精确换算常数与法定公制对接，严禁地方另立私制。</p>
        </div>
      </section>

      <section class="std-clause" id="measure-2">
        <header><span class="cn">2.</span><h2>长度与面积单位及换算规则</h2></header>
        <div>
          <p><b>2.1</b> 法定公制长度单位以米（m）为基本单位（定义为光在真空中 1/299,792,458 秒行程），实行十进制进位；航海与空天领域同步采用法定海里与天文测距单位：</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:20%"><col style="width:14%"><col style="width:40%"><col style="width:26%"></colgroup>
              <thead><tr><th>单位名称</th><th>符号</th><th>与基本单位（米）精确换算</th><th>适用场景</th></tr></thead>
              <tbody>
                <tr><td>千米（公里）</td><td>km</td><td>1 km = 1,000 m</td><td>公路、铁路、国土测绘</td></tr>
                <tr><td>米</td><td>m</td><td>基本单位</td><td>通用工程与法定基准</td></tr>
                <tr><td>分米 / 厘米 / 毫米</td><td>dm / cm / mm</td><td>1 m = 10 dm = 100 cm = 1,000 mm</td><td>建筑、制造与日常测量</td></tr>
                <tr><td>微米 / 纳米</td><td>μm / nm</td><td>1 mm = 1,000 μm = 1,000,000 nm</td><td>芯片、生物医药与前沿科研</td></tr>
                <tr><td>海里</td><td>n mile</td><td>1 n mile = 1,852 m（精确）</td><td>海军总府远洋航行与海权划界</td></tr>
                <tr><td>天文单位 / 光年</td><td>AU / ly</td><td>1 AU = 149,597,870,700 m；1 ly ≈ 9.4607×10<sup>15</sup> m</td><td>太空军本部深空探测与空间门测距</td></tr>
              </tbody>
            </table>
          </div>
          <p><b>2.2</b> 天华典制长度与面积换算采用无循环小数的法定精确常数直接锚定公制：</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:20%"><col style="width:24%"><col style="width:32%"><col style="width:24%"></colgroup>
              <thead><tr><th>典制单位</th><th>典制进位</th><th>法定公制精确换算</th><th>主要用途</th></tr></thead>
              <tbody>
                <tr><td>华寸</td><td>1 华寸 = 10 华分</td><td>1 华寸 = 0.03 m（30 mm）</td><td>礼服裁制与传统工艺</td></tr>
                <tr><td>华尺</td><td>1 华尺 = 10 华寸</td><td>1 华尺 = 0.30 m（300 mm）</td><td>典制基准长度</td></tr>
                <tr><td>华丈</td><td>1 华丈 = 10 华尺</td><td>1 华丈 = 3 m</td><td>传统营造与仪仗规制</td></tr>
                <tr><td>华里</td><td>公制直锚</td><td>1 华里 = 500 m（0.5 km）</td><td>乡里里程与地名沿用</td></tr>
                <tr><td>华亩（面积）</td><td>1 华顷 = 100 华亩</td><td>1 华亩 = 600 m<sup>2</sup>（0.06 公顷）</td><td>传统农田与耕地换算</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="std-clause" id="measure-3">
        <header><span class="cn">3.</span><h2>容量与体积单位及换算规则</h2></header>
        <div>
          <p><b>3.1</b> 法定公制容量单位以立方米（m<sup>3</sup>）与升（L）为基准，天华典制以华升与公制升等价对接：</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:20%"><col style="width:20%"><col style="width:36%"><col style="width:24%"></colgroup>
              <thead><tr><th>单位名称</th><th>符号 / 体系</th><th>精确换算关系</th><th>适用场景</th></tr></thead>
              <tbody>
                <tr><td>立方米</td><td>m<sup>3</sup>（公制）</td><td>1 m<sup>3</sup> = 1,000 L = 1,000 dm<sup>3</sup></td><td>水利库容、燃气与大宗工程</td></tr>
                <tr><td>升 / 毫升</td><td>L / mL（公制）</td><td>1 L = 1,000 mL；1 mL = 1 cm<sup>3</sup></td><td>液体商品、民生饮水与医药</td></tr>
                <tr><td>标准桶</td><td>bbl（能源贸易）</td><td>1 bbl = 158.9873 L</td><td>原油与国际能源贸易统计</td></tr>
                <tr><td>华合 / 华升</td><td>典制</td><td>1 华升 = 10 华合 = 1 L（1,000 mL）</td><td>日常量具，与公制升完全等价</td></tr>
                <tr><td>华斗 / 华石</td><td>典制</td><td>1 华斗 = 10 L；1 华石 = 10 华斗 = 100 L</td><td>农产、粮油贸易与传统粮储</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="std-clause" id="measure-4">
        <header><span class="cn">4.</span><h2>重量（质量）单位及换算规则</h2></header>
        <div>
          <p><b>4.1</b> 法定公制质量单位以千克（kg）为基本单位；天华典制重量统一实行十进制（1 华斤 = 10 华两），彻底废除旧制十六两换算歧义：</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:22%"><col style="width:20%"><col style="width:34%"><col style="width:24%"></colgroup>
              <thead><tr><th>单位名称</th><th>符号 / 体系</th><th>精确换算关系</th><th>适用场景</th></tr></thead>
              <tbody>
                <tr><td>吨（公吨）</td><td>t（公制）</td><td>1 t = 1,000 kg</td><td>大宗货物、舰船排水量、粮储</td></tr>
                <tr><td>千克 / 克 / 毫克</td><td>kg / g / mg</td><td>1 kg = 1,000 g = 10<sup>6</sup> mg</td><td>法定贸易、医药与科研基准</td></tr>
                <tr><td>克拉 / 金衡盎司</td><td>ct / oz t</td><td>1 ct = 0.2 g；1 oz t = 31.1034768 g</td><td>珠宝玉石与央行黄金储备交易</td></tr>
                <tr><td>华分 / 华钱</td><td>典制</td><td>1 华分 = 0.5 g；1 华钱 = 10 华分 = 5 g</td><td>传统中药与细料称量</td></tr>
                <tr><td>华两 / 华斤 / 华担</td><td>典制</td><td>1 华两 = 50 g；1 华斤 = 500 g；1 华担 = 50 kg</td><td>十进制市衡与农贸大宗</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="std-clause" id="measure-5">
        <header><span class="cn">5.</span><h2>时间单位、国家标准时与授时规范</h2></header>
        <div>
          <p><b>5.1</b> 法定时间单位以秒（s）为基本单位（1 min = 60 s，1 h = 3,600 s，1 d = 86,400 s），并设毫秒（ms）、微秒（μs）、纳秒（ns）用于金融高频结算、航天发射与空间门时空校准。</p>
          <p><b>5.2</b> 天华典制时间换算将一昼夜均分为 12 时辰、96 华刻，整除无余数：1 时辰 = 8 华刻 = 2 小时（120 min）；1 华刻 = 15 分钟（900 s）；子时为 23:00 至次日 01:00。</p>
          <p class="std-note"><b>国家标准时与授时权威：</b>全国统一采用天京标准时（THST，东八区 UTC+8）。依照《天华帝国天礼法》，由中央天礼委员会统筹国家天文观测机构，会同国务院计量主管机关维护国家原子钟基准，向全国及海军远洋舰队、太空军在轨航天器与空间门管控节点发布法定标准时间信号。</p>
        </div>
      </section>

      <section class="std-clause" id="measure-6">
        <header><span class="cn">6.</span><h2>现代数字与科学补充单位</h2></header>
        <div>
          <p><b>6.1</b> 数据存储与算力交易以字节（B）为基本单位；十进制前缀（KB = 10<sup>3</sup> B、MB = 10<sup>6</sup> B、GB = 10<sup>9</sup> B、TB = 10<sup>12</sup> B）与二进制前缀（KiB = 2<sup>10</sup> B、MiB = 2<sup>20</sup> B、GiB = 2<sup>30</sup> B）必须明确区分标注，严禁混淆缩水。</p>
          <p><b>6.2</b> 热力学温度以开尔文（K）为法定基准，日常采用摄氏度（℃），换算为 t(℃) = T(K) − 273.15；航海航空速度可使用节（kn，1 kn = 1.852 km/h）。</p>
        </div>
      </section>

      <section class="std-clause" id="measure-7">
        <header><span class="cn">7.</span><h2>计量器具检定、法定印记与法律责任</h2></header>
        <div>
          <p><b>7.1</b> 国家计量院保存全国最高计量基准器具，实行“国家基准 → 州级标准 → 工作计量器具”三级量值溯源。凡用于贸易结算、安全防护、医疗卫生、环境监测四类领域的计量器具，必须接受周期强制检定并加贴国家统一检定合格印记 <b>TH-J</b>。</p>
          <p><b>7.2</b> 严禁制造、销售、改装作弊计量器具（“鬼秤”）或破坏量值准确度；违者由市场监管机关没收器具与违法所得并处高额罚款，侵害消费者权益的依照《天华帝国市场秩序、反垄断与消费者权益保护法》承担惩罚性赔偿，构成犯罪的依照《天华帝国刑法典》追究刑事责任。</p>
        </div>
      </section>

      <section class="std-clause" id="measure-8">
        <header><span class="cn">8.</span><h2>施行与修订</h2></header>
        <div>
          <p><b>8.1</b> 本标准自公布之日起施行。各级机关度量文书、货单、税册一律依本标准执行；历史档案旧制数值不作追改，引用时可括注本标准公制换算值。本标准由国家统计局会同最高人民议会法制委员会负责解释与定期修订。</p>
        </div>
      </section>
    </article>
  </div>
`;

  var CALENDAR_HTML = `  <!-- ============ 历法标准 ============ -->
  <div class="std-shell" data-book-shell="calendar">
    <aside class="std-toc">
      <div class="db-eyebrow"><span>CONTENTS</span></div>
      <h2>历法标准目录</h2>
      <ol aria-label="历法标准目录">
        <li><a href="#/database/standards/calendar-1"><span>1.</span>适用范围与体制</a></li>
        <li><a href="#/database/standards/calendar-2"><span>2.</span>天元纪年与换算</a></li>
        <li><a href="#/database/standards/calendar-3"><span>3.</span>月序与闰法</a></li>
        <li><a href="#/database/standards/calendar-4"><span>4.</span>二十四节气</a></li>
        <li><a href="#/database/standards/calendar-5"><span>5.</span>法定节假日与休沐</a></li>
        <li><a href="#/database/standards/calendar-6"><span>6.</span>日期书写规范</a></li>
        <li><a href="#/database/standards/calendar-7"><span>7.</span>施行与修订</a></li>
      </ol>
    </aside>

    <article class="std-article">
      <header class="std-article-head">
        <div>
          <div class="db-eyebrow"><span>TH/GB 003—2026</span></div>
          <h2>《历法标准》</h2>
        </div>
        <div class="std-article-count"><b>07</b><span>节在册</span></div>
      </header>

      <section class="std-clause is-on" id="calendar-1">
        <header><span class="cn">1.</span><h2>适用范围与历法体制原则</h2></header>
        <div>
          <p><b>1.1</b> 本标准规定天华帝国法定天元纪年法、太阳历正序与置闰法则、传统岁时辅历衔接、二十四节气天文基准、全国法定节假日与休沐日表，以及国家公文、法典、会期与档案的日期书写规范。</p>
          <p><b>1.2</b> 国家实行“天元纪年与国际公历精确并轨、二十四节气与传统岁时历协同参照”的统一历法体制。全国立法、预算、司法、民航铁路、空间门调度与金融清算一律以太阳历正序与天京标准时（THST，UTC+8）为准。</p>
        </div>
      </section>

      <section class="std-clause" id="calendar-2">
        <header><span class="cn">2.</span><h2>天元纪年法与公历换算规则</h2></header>
        <div>
          <p><b>2.1</b> 以天华帝国宪政立国与新纪元启幕之岁为<b>天元元年</b>，岁首天元元年 1 月 1 日精确对应国际公历 2026 年 1 月 1 日。不设“天元零年”，公元 2025 年称天元前一年，依次逆推。</p>
          <div class="std-formula-grid">
            <div class="std-formula">
              <span class="label">天元纪年 → 国际公历</span>
              <b>公历年份 = 2025 + 天元年数</b>
              <small>示例：天元元年 = 2026年；天元十年 = 2035年；天元百年 = 2125年</small>
            </div>
            <div class="std-formula">
              <span class="label">国际公历 → 天元纪年</span>
              <b>天元年数 = 公历年份 − 2025</b>
              <small>示例：2026年 = 天元元年；2025年 = 天元前一年；2000年 = 天元前二十六年</small>
            </div>
          </div>
          <p><b>2.2</b> 法典（TH/LAW）、外交条约、海关报关、统计公报与金融清算使用公历年份或并书“天元元年（2026年）”；国家大典诏告、授勋册封与国史纪传优先冠用天元纪年，可括注公历年份。</p>
        </div>
      </section>

      <section class="std-clause" id="calendar-3">
        <header><span class="cn">3.</span><h2>月序、大小月与闰法规则</h2></header>
        <div>
          <p><b>3.1 太阳历正序：</b>全年 12 个月，平年 365 日，闰年 366 日。1、3、5、7、8、10、12 月为大月（31 日）；4、6、9、11 月为小月（30 日）；2 月平年 28 日，闰年置闰日为 29 日。</p>
          <p><b>3.2 四百年九十七闰法则：</b>以对应公历年份判定，<b>能被 4 整除且不能被 100 整除，或能被 400 整除的年份为闰年</b>（如天元三年/2028年为闰年，天元七十五年/2100年为平年，天元三百七十五年/2400年为闰年），平均回归年长 365.2425 日。</p>
          <p><b>3.3 传统太阴历（岁时辅历）：</b>传统新春、端午、中秋及民俗祭祀沿用传统阴阳合历，以天文实朔为初一，大月 30 日、小月 29 日，实行十九年七闰、无中气之月置闰月法则，由中央天礼委员会统筹国家天文观测机构统一推算颁行。</p>
        </div>
      </section>

      <section class="std-clause" id="calendar-4">
        <header><span class="cn">4.</span><h2>二十四节气与国家天文历算基准</h2></header>
        <div>
          <p><b>4.1</b> 二十四节气按太阳视黄经每隔 15° 划定一节气（春分 0° 起算），全国统一以东经 120° 天京标准时（UTC+8）测定精确交节时刻（精确至分钟），服务农业生产（《粮食安全、农业与水资源基本法》）与四季国家礼仪。</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:12%"><col style="width:48%"><col style="width:18%"><col style="width:22%"></colgroup>
              <thead><tr><th>季节</th><th>节气顺序与太阳黄经（°）</th><th>公历常落区间</th><th>农事与礼制功用</th></tr></thead>
              <tbody>
                <tr><td>春季</td><td>立春（315°）· 雨水（330°）· 惊蛰（345°）<br>春分（0°）· 清明（15°）· 谷雨（30°）</td><td>2月3日 — 4月21日</td><td>春耕备播、清明思亲、春灌调度</td></tr>
                <tr><td>夏季</td><td>立夏（45°）· 小满（60°）· 芒种（75°）<br>夏至（90°）· 小暑（105°）· 大暑（120°）</td><td>5月5日 — 7月24日</td><td>夏收抢种、防汛预警、仲夏礼日</td></tr>
                <tr><td>秋季</td><td>立秋（135°）· 处暑（150°）· 白露（165°）<br>秋分（180°）· 寒露（195°）· 霜降（210°）</td><td>8月7日 — 10月24日</td><td>秋粮收储、国储轮换、丰收庆典</td></tr>
                <tr><td>冬季</td><td>立冬（225°）· 小雪（240°）· 大雪（255°）<br>冬至（270°）· 小寒（285°）· 大寒（300°）</td><td>11月7日 — 1月21日</td><td>冬至岁礼、能源保供、岁末决算</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="std-clause" id="calendar-5">
        <header><span class="cn">5.</span><h2>全国法定节假日与休沐日表</h2></header>
        <div>
          <p><b>5.1 每周休沐日：</b>全国统一实行周六、周日双休日，与《天华帝国劳动与就业保障法》标准工时制度无缝衔接。全年法定带薪公休假共 19 日：</p>
          <div class="std-table-wrap">
            <table class="std-table">
              <colgroup><col style="width:22%"><col style="width:30%"><col style="width:10%"><col style="width:38%"></colgroup>
              <thead><tr><th>节日名称</th><th>法定日期</th><th>放假天数</th><th>休假与反过度调休规则</th></tr></thead>
              <tbody>
                <tr><td>天元节（元旦）</td><td>公历 1 月 1 日</td><td class="num">1 日</td><td>遇周六、周日顺延至次周一补假</td></tr>
                <tr><td>新春大节（春节）</td><td>传统正月初一至初五（含除夕调衔）</td><td class="num">5 日</td><td>结合相邻周末连休 7 日，不透支多周双休</td></tr>
                <tr><td>清明思亲日</td><td>清明节气当日（4月4日或5日）</td><td class="num">1 日</td><td>遇周末顺延补假</td></tr>
                <tr><td>国际劳动节</td><td>公历 5 月 1 日至 3 日</td><td class="num">3 日</td><td>结合周末连休，原则不跨周挪假</td></tr>
                <tr><td>端午仲夏礼日</td><td>传统五月初五</td><td class="num">1 日</td><td>遇周末顺延补假</td></tr>
                <tr><td>中秋团圆节</td><td>传统八月十五</td><td class="num">1 日</td><td>遇周末顺延补假</td></tr>
                <tr><td>天华国庆大典日</td><td>公历 10 月 1 日至 5 日</td><td class="num">5 日</td><td>国家最高礼仪庆典周，结合周末连休 7 日</td></tr>
                <tr><td>冬至岁礼日</td><td>冬至节气当日（12月21日或22日）</td><td class="num">1 日</td><td>遇周末顺延补假，传统岁终团聚礼日</td></tr>
                <tr><td>圣诞节</td><td>公历 12 月 25 日</td><td class="num">1 日</td><td>遇周末顺延补假，国际通用冬季节庆与家庭团聚假日</td></tr>
              </tbody>
            </table>
          </div>
          <p class="std-note"><b>反过度调休与三倍加班费红线：</b>年度放假安排严禁通过挪借双休日拼凑连续工作超过 6 日的极端调休；法定节假日安排加班的，用人单位必须依《天华帝国劳动与就业保障法》支付不低于 300% 工资报酬，不得以补休替代。</p>
        </div>
      </section>

      <section class="std-clause" id="calendar-6">
        <header><span class="cn">6.</span><h2>公文、法典与档案日期书写规范</h2></header>
        <div>
          <p><b>6.1</b> 机关公文（TH/GB 001）、法典（TH/LAW 000）、司法文书、合同与统计报表一律使用四位完整阿拉伯数字年份（如 2026年11月29日），严禁简写年份，月日不编虚位；信息系统数据交换采用 YYYY-MM-DD 补零格式。大典诰书与国史正本采用汉字天元纪年或双轨并注。</p>
          <p><b>6.2</b> 本标准施行前已归档的历史文书与旧历记录不作追改，现代引用时可括注本标准换算日期。</p>
        </div>
      </section>

      <section class="std-clause" id="calendar-7">
        <header><span class="cn">7.</span><h2>施行、标准历书颁布与修订</h2></header>
        <div>
          <p><b>7.1</b> 中央天礼委员会统筹国家天文观测机构，每年六月底前向全社会颁布次年《天华帝国标准历书》，载明全年天元/公历对照、二十四节气精确交节时刻及经国务院办公厅核定的年度节假日安排。本标准由中央天礼委员会会同国务院办公厅负责解释与定期修订。</p>
        </div>
      </section>
    </article>
  </div>
`;

  var HTML = `<!-- ============ 公开库页头 ============ -->
  <section class="std-cover">
    <div class="wrap">
      <div class="db-crumb std-db-crumb"><a href="#/database">国家数据库</a><i>/</i><b>DB-03 国家文书及计量数据库</b></div>
      <div class="std-hero-grid">
        <div>
          <div class="std-hero-top">
            <div class="db-eyebrow"><span>DB-03 · <span data-cover-badge>现行文书计量标准</span></span></div>
            <span class="std-hero-code" data-cover-code>TH/GB 001—2026</span>
          </div>
          <h1>国家文书及计量数据库</h1>
          <p class="std-lead">收文书格式、法典格式、计量、历法、符号五册标准；文书、法典、计量、历法四册现行，符号拟议，十二种文书样张并陈。</p>
          <dl class="std-meta">
            <div><dt>标准编号</dt><dd data-cover-number>TH/GB 001</dd></div>
            <div><dt>状态</dt><dd data-cover-status>现行有效</dd></div>
            <div><dt>施行日期</dt><dd data-cover-date>天元元年 1 月 1 日</dd></div>
            <div><dt>归口机关</dt><dd data-cover-agency>国务院办公厅</dd></div>
            <div><dt>会同发布</dt><dd data-cover-partner>党中央机要处</dd></div>
          </dl>
        </div>
        <aside class="std-hero-note">
          <span class="note-label">查阅说明</span>
          <p>条文以各标准归口机关公布的正式文本为准；本页用于查阅与比对，不作行文依据。</p>
          <a href="#/database/standards/samples">十二种文书样张 →</a>
        </aside>
      </div>
    </div>
  </section>

  <!-- ============ 分册导航 ============ -->
  <nav class="std-plates" aria-label="文书计量分册">
    <div class="wrap">
      <a class="std-plate" href="#/database/standards/clause-1" data-book="doc" aria-current="step">
        <span class="n">TH/GB 001</span><span class="t">文书格式</span>
      </a>
      <a class="std-plate" href="#/database/standards/codex" data-book="codex">
        <span class="n">TH/LAW 000</span><span class="t">法典格式</span>
      </a>
      <a class="std-plate" href="#/database/standards/measure" data-book="measure">
        <span class="n">TH/GB 002</span><span class="t">计量标准</span>
      </a>
      <a class="std-plate" href="#/database/standards/calendar" data-book="calendar">
        <span class="n">TH/GB 003</span><span class="t">历法标准</span>
      </a>
      <a class="std-plate is-pending" href="#/database/standards/symbol" data-book="symbol">
        <span class="n">TH/GB 004</span><span class="t">符号</span>
      </a>
    </div>
  </nav>

  <!-- ============ 正文 ============ -->
  <div class="wrap std-shell is-on" id="main" data-book-shell="doc">

    <aside class="std-toc">
      <div class="db-eyebrow"><span>CONTENTS</span></div>
      <h2>文书格式目录</h2>
      <ol>
        <li><a href="#/database/standards/clause-1"><span>1.</span>适用范围</a></li>
        <li><a href="#/database/standards/clause-2"><span>2.</span>用纸与版面</a></li>
        <li><a href="#/database/standards/clause-3"><span>3.</span>字体与字号</a></li>
        <li><a href="#/database/standards/clause-4"><span>4.</span>层次序数</a></li>
        <li><a href="#/database/standards/clause-5"><span>5.</span>色彩</a></li>
        <li><a href="#/database/standards/clause-6"><span>6.</span>文书种类</a></li>
        <li><a href="#/database/standards/clause-7"><span>7.</span>用印与落款</a></li>
        <li><a href="#/database/standards/clause-8"><span>8.</span>施行与修订</a></li>
      </ol>
    </aside>

    <article class="std-article">
      <header class="std-article-head">
        <div>
          <div class="db-eyebrow"><span>TH/GB 001—2026</span></div>
          <h2>《文书格式》</h2>
        </div>
        <div class="std-article-count"><b>08</b><span>节在册</span></div>
      </header>

      <section class="std-clause is-on" id="clause-1">
        <header><span class="cn">1.</span><h2>适用范围</h2></header>
        <div>
          <p>本标准规定帝国各级机关公文的用纸、版面、字体、字号、层次序数、色彩与用印。凡以机关名义行文者，一体遵行。</p>
          <p>适用于党中央、国务院、最高人民议会及其所属机关，地方各级政府及其工作部门，以及经授权行文的公营机构。</p>
          <p class="std-note">军事机关行文、外交文书与条约另有规定的，从其规定；本条例所定字体字号，于上述文书参照执行。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-2">
        <header><span class="cn">2.</span><h2>用纸与版面</h2></header>
        <div>
          <p>公文用纸一律为 A4，<span class="k">210 × 297</span> 毫米，纵向单面或双面印刷。页边距上 <span class="k">37</span>、下 <span class="k">35</span>、左 <span class="k">28</span>、右 <span class="k">26</span> 毫米。</p>
          <p>正文每面 <span class="k">22</span> 行，行距固定 <span class="k">28</span> 磅。官署横线纸同为 22 行，横线间距 <span class="k">9</span> 毫米，供手书或逐行录入。</p>
          <p>版面无底色，不加边框纹样。题头红线与版记横线是版面仅有的两条通栏线，其余分隔一律用留白处理。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-3">
        <header><span class="cn">3.</span><h2>字体与字号</h2></header>
        <div>
          <p>公文各部位字体、字号按下表执行。字号以磅计，印刷与屏幕排版同此标准。</p>

          <div class="type-table" role="table" aria-label="公文字体字号规范">
            <div class="type-row head" role="row">
              <span role="columnheader">部位</span><span role="columnheader">字体</span><span role="columnheader">字号</span><span role="columnheader">样例</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">机关标志</span>
              <span role="cell" class="ty-face">方正小标宋简体</span>
              <span role="cell" class="ty-size">26 pt</span>
              <span role="cell" class="ty-sample lg" style="font-family:'FZXiaoBiaoSong-B05S','方正小标宋简体','SimSun',serif;font-weight:700;font-size:26pt;letter-spacing:2px">天华帝国</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">公文标题</span>
              <span role="cell" class="ty-face">宋体</span>
              <span role="cell" class="ty-size">22 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'SimSun',serif;font-size:22pt">关于文书格式的通知</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">正文</span>
              <span role="cell" class="ty-face">仿宋</span>
              <span role="cell" class="ty-size">16 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'FangSong','仿宋','STFangsong',serif;font-size:16pt">各机关改用新式版头。</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">一级层次</span>
              <span role="cell" class="ty-face">黑体</span>
              <span role="cell" class="ty-size">16 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'SimHei','黑体',sans-serif;font-size:16pt">一、适用范围</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">发文字号</span>
              <span role="cell" class="ty-face">仿宋</span>
              <span role="cell" class="ty-size">12 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'FangSong','仿宋',serif;font-size:12pt">天政发〔2026〕18 号</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">份号 · 密级</span>
              <span role="cell" class="ty-face">仿宋</span>
              <span role="cell" class="ty-size">11 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'FangSong','仿宋',serif;font-size:11pt">000137　机密★五年</span>
            </div>
            <div class="type-row" role="row">
              <span role="cell" class="ty-part">版记</span>
              <span role="cell" class="ty-face">仿宋</span>
              <span role="cell" class="ty-size">11 pt</span>
              <span role="cell" class="ty-sample" style="font-family:'FangSong','仿宋',serif;font-size:11pt">抄送各州政府、各部委</span>
            </div>
          </div>

          <div class="type-foot">
            <span>字号自 26 磅至 11 磅，共五级；行距与字号不成比例，一律固定 28 磅。</span>
            <span>基准　16 pt</span>
          </div>

          <p class="std-note">本机未安装方正小标宋简体时，机关标志暂以加粗宋体代替；正式付印须用小标宋，不得以黑体顶替。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-4">
        <header><span class="cn">4.</span><h2>层次序数</h2></header>
        <div>
          <p>条文分层以四级为限，依次用汉字加顿号、括号汉字、阿拉伯数字加脚点、括号阿拉伯数字标示。不得跳级，亦不得自创符号。</p>
          <div class="levels">
            <div><b>一、</b><small>第一级　黑体，独占行</small></div>
            <div><b>（一）</b><small>第二级　楷体，缩进两字</small></div>
            <div><b>1.</b><small>第三级　仿宋，句末不加点</small></div>
            <div><b>（1）</b><small>第四级　仿宋，接排正文</small></div>
          </div>
          <p class="std-note">第四级以下确需再分者，另起一款，不另设符号。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-5">
        <header><span class="cn">5.</span><h2>色彩</h2></header>
        <div>
          <p>公文只设三色：题头用中国红，横线用浅灰青，正文用墨色。三色之外不添装饰色。</p>
          <div class="colors">
            <div class="color">
              <span class="chip" style="background:#E60000"></span>
              <div><b>中国红</b><code>#E60000</code><small>机关标志、题头红线、版头分隔线</small></div>
            </div>
            <div class="color">
              <span class="chip" style="background:#B9CDCA"></span>
              <div><b>浅灰青</b><code>#B9CDCA</code><small>横线纸横线、版记横线</small></div>
            </div>
            <div class="color">
              <span class="chip" style="background:#1B1B1B"></span>
              <div><b>墨色</b><code>#1B1B1B</code><small>正文、标题、署名与日期</small></div>
            </div>
          </div>
          <p class="std-note">上述三色为文书用色，与门户界面的主题配色无关；界面配色随使用者所选主题变化，不改变文书标准。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-6">
        <header><span class="cn">6.</span><h2>文书种类</h2></header>
        <div>
          <p>常用文书定为十二种，各有定格。行文时按事由择一使用，不得混用版头。下列为十二种定格的样张，可点开原尺寸查看。</p>
          <div class="gal" id="gal">
            <div class="gal-meta">
              <span class="no" id="gal-no">01</span>
              <b id="gal-name">官署横线纸</b>
              <small id="gal-desc">22 行横线，供手书与逐行录入</small>
              <a id="gal-open" href="assets/specimens/01.png" target="_blank" rel="noopener">看原尺寸 ›</a>
            </div>
            <div class="gal-thumbs">
              <button type="button" data-i="0" aria-current="true" aria-label="官署横线纸">
                <img src="assets/specimens/thumb/01.png" alt="">
                <span>01</span>
              </button>
              <button type="button" data-i="1" aria-label="官署空白信笺">
                <img src="assets/specimens/thumb/02.png" alt="">
                <span>02</span>
              </button>
              <button type="button" data-i="2" aria-label="通告">
                <img src="assets/specimens/thumb/03.png" alt="">
                <span>03</span>
              </button>
              <button type="button" data-i="3" aria-label="政府机关红头文件">
                <img src="assets/specimens/thumb/04.png" alt="">
                <span>04</span>
              </button>
              <button type="button" data-i="4" aria-label="党务机关红头文件">
                <img src="assets/specimens/thumb/05.png" alt="">
                <span>05</span>
              </button>
              <button type="button" data-i="5" aria-label="议会机关红头文件">
                <img src="assets/specimens/thumb/06.png" alt="">
                <span>06</span>
              </button>
              <button type="button" data-i="6" aria-label="机关公函">
                <img src="assets/specimens/thumb/07.png" alt="">
                <span>07</span>
              </button>
              <button type="button" data-i="7" aria-label="会议纪要">
                <img src="assets/specimens/thumb/08.png" alt="">
                <span>08</span>
              </button>
              <button type="button" data-i="8" aria-label="请示签报">
                <img src="assets/specimens/thumb/09.png" alt="">
                <span>09</span>
              </button>
              <button type="button" data-i="9" aria-label="公文续页纸">
                <img src="assets/specimens/thumb/10.png" alt="">
                <span>10</span>
              </button>
              <button type="button" data-i="10" aria-label="纯空白纸">
                <img src="assets/specimens/thumb/11.png" alt="">
                <span>11</span>
              </button>
              <button type="button" data-i="11" aria-label="附件正文页">
                <img src="assets/specimens/thumb/12.png" alt="">
                <span>12</span>
              </button>
            </div>
            <figure class="gal-stage">
              <img id="gal-img" src="assets/specimens/01.png" alt="官署横线纸样张" width="1072" height="1516">
            </figure>
          </div>
        </div>
      </section>

      <section class="std-clause" id="clause-7">
        <header><span class="cn">7.</span><h2>用印与落款</h2></header>
        <div>
          <p>署名用机关全称，不得简写；日期用阿拉伯数字，年份不省。落款下方留出用印空间，印章压年盖月，骑缝处不得用印。</p>
          <p>上行文须列签发人姓名，与发文字号同处版头右侧。联合行文时，各机关署名依次排列，印章与署名一一对应。</p>

          <div class="specimen" aria-label="红头文件样张">
            <span class="sp-tag">样张</span>
            <div class="sp-org">天华帝国中央政府委员会</div>
            <div class="sp-line"></div>
            <div class="sp-wno">天政发〔2026〕18 号</div>
            <div class="sp-title">关于加强公文格式管理的通知</div>
            <p class="sp-body">各州政府，国务院各部委：</p>
            <p class="sp-body">为统一各级机关公文格式，自天元元年一月一日起，一律改用新式版头。</p>
            <div class="sp-h">一、适用范围</div>
            <p class="sp-body">凡以机关名义行文者，均依本标准执行。</p>
            <div class="sp-h">二、施行安排</div>
            <p class="sp-body">各机关应于施行日前完成模板更换，旧版文件不再发出。</p>
            <div class="sp-sign">天华帝国中央政府委员会<br>2026 年 11 月 20 日</div>
            <div class="sp-rule"></div>
            <div class="sp-foot">抄送：各州政府，各部委，各直属机构。<br>天华帝国国务院办公厅　　2026 年 11 月 20 日印发</div>
          </div>
          <p class="std-note">样张中的字体、字号、行距与色彩均按本标准排布，可直接对照校样。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-8">
        <header><span class="cn">8.</span><h2>施行与修订</h2></header>
        <div>
          <p>本标准自天元元年 1 月 1 日起施行。《天华帝国 A4 文书样式库》第四版同时废止，此前据此印制的空白模板可续用至 2027 年 6 月 30 日。</p>
          <p>本标准由国务院办公厅会同党中央机要处负责解释，每三年复审一次。复审认为无需修订的，公布继续有效；需要修订的，另行公布修订文本。</p>
        </div>
      </section>

    </article>
  </div>

${MEASURE_HTML}

${CALENDAR_HTML}

  <!-- ============ 待编分册：各自成面，点分册条切换 ============ -->
  <section class="std-book" data-book="codex" id="std-codex">
    <div class="wrap">
      <div class="book-head">
        <div class="eyebrow">现行国家法典出版标准 · 正式施行</div>
        <h2>国家法典通用格式规范</h2>
        <span class="no">TH/LAW 000—2026</span>
      </div>
      <div class="book-body">
        <p>本标准规定天华帝国最高人民议会颁行之国家法律、法典及政党章程的标准化出版排式（代号 <strong>FL-01 至 FL-04</strong>）。每部国家法律均实行“<strong>国家法典标准出版版（TH/LAW）</strong>”与“<strong>最高人民议会红头公文发布版（TH/GB 001）</strong>”双版本并行发布，二者具有同等法律效力。</p>
        <div class="scope">
          <span>A4 标准法典开本</span><span>七级条款层次</span><span>深海蓝与雅金主色</span><span>零绿零青色制</span><span>双版本并行</span>
        </div>
        <h3 style="margin:20px 0 10px;font-size:16px">一、四类标准版式（FL-01 至 FL-04）</h3>
        <div class="codex-spec-grid">
          <div class="codex-spec-card">
            <div class="fl-tag">FL-01 · 封面页</div>
            <h4>单色庄重法典封面</h4>
            <p>顶部法典标准编号（TH/LAW xxx—2026），居中大号宋体书名与雅金横线，底部标注最高人民议会令号与国家法律出版社落款。</p>
          </div>
          <div class="codex-spec-card">
            <div class="fl-tag">FL-02 · 公告与目录页</div>
            <h4>颁布公告 + 精确目录</h4>
            <p>上半区为最高人民议会主席团颁布公告与公文对应文号；下半区为编、章、节三级点线目录与自动校准页码。</p>
          </div>
          <div class="codex-spec-card">
            <div class="fl-tag">FL-03 · 正文排式</div>
            <h4>七级结构与条文排版</h4>
            <p>支持编、章、节、条、款、项、目七级层次；条号加粗左对齐配【条旨】，暖白宣纸底色，顶部双栏页眉与居中页码。</p>
          </div>
          <div class="codex-spec-card">
            <div class="fl-tag">FL-04 · 版权与版记</div>
            <h4>出版规范与法典版权页</h4>
            <p>文末统一附法典标准版权表，载明书名、法典编号、编纂机构、对应公文文号、开本尺寸及版次印次。</p>
          </div>
        </div>
        <h3 style="margin:18px 0 8px;font-size:16px">二、法定色制与字体规范</h3>
        <div class="codex-color-swatches">
          <span class="codex-swatch"><i style="background:#182B46"></i>国家法律主色 · 深海蓝 #182B46</span>
          <span class="codex-swatch"><i style="background:#A88A53"></i>装饰金线 · 雅金 #A88A53</span>
          <span class="codex-swatch"><i style="background:#8B1E24"></i>党章专用主色 · 典雅红 #8B1E24</span>
          <span class="codex-swatch"><i style="background:#FCFBF8"></i>阅读底色 · 暖白宣纸 #FCFBF8</span>
          <span class="codex-swatch"><i style="background:#1A2230"></i>正文墨色 · 玄墨 #1A2230</span>
        </div>
        <p class="std-note">严格遵守天华帝国国家色制禁令：全系列法典与出版物一律禁止使用绿色或青色系。全套 46 部现行法典均已按本标准完成编纂并接入 <a href="#/database/codex" style="color:var(--accent);font-weight:700">国家数据库 · 国家法典库 →</a>。</p>
      </div>
    </div>
  </section>

  <section class="std-book" data-book="symbol" id="std-004">
    <div class="wrap">
      <div class="book-head">
        <div class="eyebrow">后续分册 · 拟议</div>
        <h2>符号与代号</h2>
        <span class="no">TH/GB 004</span>
      </div>
      <div class="book-body">
        <p>拟规定机关代号、公文代字、发文字号与档号的编制规则，使各级机关的文号在全帝国范围内不重、可溯。</p>
        <div class="scope">
          <span>机关代号</span><span>公文代字</span><span>发文字号</span><span>档号</span>
        </div>
        <p class="std-note">本册尚在拟议，未列入正式编制序列，故本页只留其位、不列条文。</p>
      </div>
    </div>
  </section>`;

  window.PORTAL_STANDARDS_INDEX = [
    { kind:'文书计量', title:'《文书格式》', meta:'TH/GB 001—2026 · 现行', href:'#/database/standards/clause-1', hay:'文书格式 TH/GB 001 公文 用纸 版面 字体 字号 层次 色彩 用印 样张' },
    { kind:'文书计量', title:'《法典格式》', meta:'TH/LAW 000—2026 · 现行', href:'#/database/standards/codex', hay:'法典格式 TH/LAW 000 法典 版式 编排 条文' },
    { kind:'文书计量', title:'《计量标准》', meta:'TH/GB 002—2026 · 现行', href:'#/database/standards/measure', hay:'计量标准 TH/GB 002 度量衡 单位 换算 华尺 华斤 授时 检定 鬼秤' },
    { kind:'文书计量', title:'《历法标准》', meta:'TH/GB 003—2026 · 现行', href:'#/database/standards/calendar', hay:'历法标准 TH/GB 003 纪年 天元 闰法 节气 节假日 休沐 日期书写' },
    { kind:'文书计量', title:'《符号》', meta:'TH/GB 004 · 拟议', href:'#/database/standards/symbol', hay:'符号 TH/GB 004 标记 图式 徽记' },
    { kind:'文书计量', title:'适用范围', meta:'TH/GB 001 · 第 1 节', href:'#/database/standards/clause-1', hay:'适用范围 机关 公文 行文 授权 公营机构' },
    { kind:'文书计量', title:'用纸与版面', meta:'TH/GB 001 · 第 2 节', href:'#/database/standards/clause-2', hay:'用纸 版面 A4 页边距 行距 横线纸' },
    { kind:'文书计量', title:'字体与字号', meta:'TH/GB 001 · 第 3 节', href:'#/database/standards/clause-3', hay:'字体 字号 小标宋 宋体 仿宋 黑体 楷体' },
    { kind:'文书计量', title:'层次序数', meta:'TH/GB 001 · 第 4 节', href:'#/database/standards/clause-4', hay:'层次 序数 一 二 三 条款 编号' },
    { kind:'文书计量', title:'色彩', meta:'TH/GB 001 · 第 5 节', href:'#/database/standards/clause-5', hay:'色彩 红色 墨色 版头 印章 用色' },
    { kind:'文书计量', title:'文书种类', meta:'TH/GB 001 · 第 6 节', href:'#/database/standards/clause-6', hay:'文书种类 通告 红头文件 公函 纪要 请示 样张' },
    { kind:'文书计量', title:'用印与落款', meta:'TH/GB 001 · 第 7 节', href:'#/database/standards/clause-7', hay:'用印 落款 印章 签署 成文日期' },
    { kind:'文书计量', title:'施行与修订', meta:'TH/GB 001 · 第 8 节', href:'#/database/standards/clause-8', hay:'施行 修订 废止 过渡 解释' },
    { kind:'文书计量', title:'官署横线纸', meta:'文书样张 · 01', href:'#/database/standards/samples', hay:'样张 官署横线纸 手书 录入 22 行' },
    { kind:'文书计量', title:'官署空白信笺', meta:'文书样张 · 02', href:'#/database/standards/samples', hay:'样张 官署空白信笺 题头 页脚 留白' },
    { kind:'文书计量', title:'通告', meta:'文书样张 · 03', href:'#/database/standards/samples', hay:'样张 通告 公众 张贴 实施期限' },
    { kind:'文书计量', title:'政府机关红头文件', meta:'文书样张 · 04', href:'#/database/standards/samples', hay:'样张 政府机关 红头文件 版头 主体 版记' },
    { kind:'文书计量', title:'党务机关红头文件', meta:'文书样张 · 05', href:'#/database/standards/samples', hay:'样张 党务机关 红头文件 党中央 行文' },
    { kind:'文书计量', title:'议会机关红头文件', meta:'文书样张 · 06', href:'#/database/standards/samples', hay:'样张 议会机关 红头文件 决定 决议 会议文件' },
    { kind:'文书计量', title:'机关公函', meta:'文书样张 · 07', href:'#/database/standards/samples', hay:'样张 机关公函 平行文 发文字号 商洽' },
    { kind:'文书计量', title:'会议纪要', meta:'文书样张 · 08', href:'#/database/standards/samples', hay:'样张 会议纪要 参会 议定事项 分工' },
    { kind:'文书计量', title:'请示签报', meta:'文书样张 · 09', href:'#/database/standards/samples', hay:'样张 请示 签报 上行文 签发人' },
    { kind:'文书计量', title:'公文续页纸', meta:'文书样张 · 10', href:'#/database/standards/samples', hay:'样张 公文续页纸 文号 页眉 无抬头' },
    { kind:'文书计量', title:'纯空白纸', meta:'文书样张 · 11', href:'#/database/standards/samples', hay:'样张 纯空白纸 无页码 无背景' },
    { kind:'文书计量', title:'附件正文页', meta:'文书样张 · 12', href:'#/database/standards/samples', hay:'样张 附件正文页 四级序数 附件' }
  ];

  // 计量、历法两册的节级条目并入检索索引；文书格式的节级条目已在上方逐条登记。
  (function () {
    if (typeof document === 'undefined') return;
    var tpl = document.createElement('template');
    tpl.innerHTML = HTML;
    var meta = {
      measure: ['TH/GB 002—2026', '计量标准'],
      calendar: ['TH/GB 003—2026', '历法标准']
    };
    Array.prototype.forEach.call(tpl.content.querySelectorAll('[data-book-shell] .std-clause'), function (section) {
      var host = section.closest('[data-book-shell]');
      var key = host && host.dataset.bookShell;
      if (!meta[key]) return;
      var noEl = section.querySelector('.cn');
      var titleEl = section.querySelector('h2');
      var no = noEl ? noEl.textContent.trim().replace('.', '') : '';
      var title = titleEl ? titleEl.textContent.trim() : '';
      window.PORTAL_STANDARDS_INDEX.push({
        kind: '文书计量',
        title: title,
        meta: meta[key][0] + ' · 第 ' + no + ' 节',
        href: '#/database/standards/' + section.id,
        hay: [title, meta[key][0], meta[key][1], section.textContent].join(' ').toLowerCase()
      });
    });
  })();

  window.standardsHtml = function () { return HTML; };

  window.standardsMount = function () {
    var root = document.getElementById('view');
    if (!root) return;

    var shells = {
      doc: root.querySelector('[data-book-shell="doc"]'),
      measure: root.querySelector('[data-book-shell="measure"]'),
      calendar: root.querySelector('[data-book-shell="calendar"]')
    };
    var books = {
      codex: root.querySelector('.std-book[data-book="codex"]'),
      symbol: root.querySelector('.std-book[data-book="symbol"]')
    };
    var readers = {};
    ['doc', 'measure', 'calendar'].forEach(function (id) {
      var sh = shells[id];
      if (!sh) return;
      readers[id] = {
        shell: sh,
        tabs: Array.prototype.slice.call(sh.querySelectorAll('.std-toc a')),
        clauses: Array.prototype.slice.call(sh.querySelectorAll('.std-clause')),
        cur: 0
      };
    });
    var plates = Array.prototype.slice.call(root.querySelectorAll('.std-plate'));

    // 窄屏卡片式表格：把表头列名写进每个单元格，供 CSS 的 ::before 取用
    Array.prototype.forEach.call(root.querySelectorAll('.std-table'), function (table) {
      var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) {
        return th.textContent.trim();
      });
      Array.prototype.forEach.call(table.querySelectorAll('tbody tr'), function (tr) {
        Array.prototype.forEach.call(tr.children, function (td, i) {
          if (heads[i]) td.setAttribute('data-label', heads[i]);
        });
      });
    });
    var curBook = 'doc';
    var cover = {
      doc: ['现行文书计量标准','TH/GB 001—2026','TH/GB 001','现行有效','天元元年 1 月 1 日','国务院办公厅','党中央机要处'],
      codex: ['现行法典格式标准','TH/LAW 000—2026','TH/LAW 000','现行有效','2026 年 11 月','最高人民议会法工委','国家法律出版社'],
      measure: ['现行计量标准','TH/GB 002—2026','TH/GB 002','现行有效','2026 年 11 月','国家统计局','最高人民议会法制委员会'],
      calendar: ['现行历法标准','TH/GB 003—2026','TH/GB 003','现行有效','天元元年（2026年）11月','中央天礼委员会','国务院办公厅'],
      symbol: ['拟议','TH/GB 004','TH/GB 004','拟议','尚未公布','待公布','待公布']
    };
    var coverFields = ['badge','code','number','status','date','agency','partner'];

    function writeHash(h) {
      // 用 replaceState 只改地址栏：栏目内部的切换不必重建整页，也不占后退键
      window.__PORTAL_HASH__ = h; try { history.replaceState(history.state, '', h); } catch (e) { /* file:// 下可能禁止 */ }
    }

    function hashFor(id, i) {
      if (id === 'doc') return '#/database/standards/clause-' + (i + 1);
      if (id === 'measure' || id === 'calendar') return '#/database/standards/' + id + '-' + (i + 1);
      return '#/database/standards/' + id;
    }

    function setBook(id, silent) {
      if (!readers[id] && !books[id]) id = 'doc';
      curBook = id;
      Object.keys(shells).forEach(function (k) {
        if (shells[k]) shells[k].classList.toggle('is-on', k === id);
      });
      Object.keys(books).forEach(function (k) {
        if (books[k]) books[k].classList.toggle('is-on', k === id);
      });
      plates.forEach(function (p) {
        if (p.dataset.book === id) p.setAttribute('aria-current', 'step');
        else p.removeAttribute('aria-current');
      });
      coverFields.forEach(function (field, i) {
        var el = root.querySelector('[data-cover-' + field + ']');
        if (el) el.textContent = cover[id][i];
      });
      if (!silent) {
        var reader = readers[id];
        writeHash(reader ? hashFor(id, reader.cur) : '#/database/standards/' + id);
      }
    }

    function showClause(id, i, silent) {
      var reader = readers[id];
      if (!reader || !reader.clauses.length) return;
      if (!(i >= 0 && i < reader.clauses.length)) i = 0;
      reader.cur = i;
      reader.clauses.forEach(function (c, j) { c.classList.toggle('is-on', j === i); });
      reader.tabs.forEach(function (t, j) {
        if (j === i) t.setAttribute('aria-current', 'location');
        else t.removeAttribute('aria-current');
      });
      if (window.__stdWallSync) setTimeout(window.__stdWallSync, 30);
      if (!silent) {
        writeHash(hashFor(id, i));
        reader.clauses[i].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
      }
    }

    Object.keys(readers).forEach(function (id) {
      readers[id].tabs.forEach(function (t, i) {
        t.addEventListener('click', function (e) {
          e.preventDefault();
          if (curBook !== id) setBook(id, true);
          showClause(id, i, false);
        });
      });
    });

    plates.forEach(function (p) {
      p.addEventListener('click', function (e) {
        e.preventDefault();
        var id = p.dataset.book || 'doc';
        setBook(id, false);
        if (readers[id]) showClause(id, readers[id].cur, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // 样张切换
    (function () {
      var DOCS = [
      ['01','官署横线纸','22 行横线，供手书与逐行录入'],
      ['02','官署空白信笺','保留题头与页脚，正文留白'],
      ['03','通告','面向公众张贴，含发布字号与实施期限'],
      ['04','政府机关红头文件','版头、主体、版记三段式'],
      ['05','党务机关红头文件','党中央委员会行文，版头另式'],
      ['06','议会机关红头文件','决定、决议与会议文件'],
      ['07','机关公函','平行文，含发文字号与商洽事项'],
      ['08','会议纪要','时间地点、参会、议定事项与分工'],
      ['09','请示签报','上行文，版头列签发人'],
      ['10','公文续页纸','无首面抬头，保留文号页眉'],
      ['11','纯空白纸','无抬头、无页码、无背景'],
      ['12','附件正文页','独立附件页，含四级序数示例']
    ];
      var img = root.querySelector('#gal-img');
      var noEl = root.querySelector('#gal-no');
      var nameEl = root.querySelector('#gal-name');
      var descEl = root.querySelector('#gal-desc');
      var openEl = root.querySelector('#gal-open');
      var thumbs = Array.prototype.slice.call(root.querySelectorAll('.gal-thumbs button'));
      if (!img || !thumbs.length) return;
      function show(k) {
        var d = DOCS[k];
        if (!d) return;
        img.src = 'assets/specimens/' + d[0] + '.png';
        img.alt = d[1] + '样张';
        noEl.textContent = d[0];
        nameEl.textContent = d[1];
        descEl.textContent = d[2];
        openEl.href = 'assets/specimens/' + d[0] + '.png';
        thumbs.forEach(function (b, j) { b.setAttribute('aria-current', String(j === k)); });
      }
      thumbs.forEach(function (b, k) {
        b.addEventListener('click', function () { show(k); });
      });
    })();

    // 初始状态取地址；当前地址优先，避免上一次分册状态残留
    var h = location.hash || window.__PORTAL_HASH__ || '';
    var mBook = /^#\/database\/standards\/(codex|measure|calendar|symbol)(?:-(\d+))?/.exec(h);
    var mClause = /^#\/database\/standards\/clause-(\d+)/.exec(h);
    var mSamples = /^#\/database\/standards\/samples/.test(h);
    var initialBook = mBook ? mBook[1] : 'doc';
    setBook(initialBook, true);
    if (readers[initialBook]) {
      var initialIndex = 0;
      if (mBook && mBook[2]) initialIndex = (+mBook[2] - 1);
      else if (mClause) initialIndex = (+mClause[1] - 1);
      if (mSamples) initialIndex = 5;
      showClause(initialBook, initialIndex, true);
    }

    // 深链直接落到某一节时，把该节滚到视口顶部
    if (readers[initialBook] && (mClause || (mBook && mBook[2]))) {
      var reader = readers[initialBook];
      var idx = mBook && mBook[2] ? (+mBook[2] - 1) : (mClause ? (+mClause[1] - 1) : 0);
      idx = Math.max(0, Math.min(reader.clauses.length - 1, idx));
      var target = reader.clauses[idx];
      if (target) {
        var align = function () {
          if (location.hash !== h) return;
          target.scrollIntoView({ block: 'start' });
        };
        setTimeout(align, 90);
        // 站内跳转时，路由恢复滚动可能晚于本页挂载；等路由落定后再对齐一次
        window.addEventListener('portal:route-settled', function () {
          if (location.hash !== h) return;
          requestAnimationFrame(align);
        }, { once: true });
      }
    }
    if (mSamples) setTimeout(function () {
      var gal = document.querySelector('#gal');
      if (!gal) return;
      var html = document.documentElement;
      var prevBehavior = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      window.scrollTo(0, gal.getBoundingClientRect().top + window.pageYOffset - 80);
      html.style.scrollBehavior = prevBehavior;
    }, 450);
  };
})();
