/* 天华帝国 · 国家标准栏目
   页面内容与交互由本文件提供，app.js 只负责路由与容器。
   结构：刊头（标准封面）→ 四分册目录条 → 分册内八节切换 → 十二种样张墙。
   地址：#/standards 默认第一册第一节；#/standards/clause-N 直达某节；#/standards/measure|calendar|symbol 直达某册。 */
(function () {
  'use strict';

  var HTML = `<!-- ============ 刊头 ============ -->
  <section class="std-cover">
    <div class="wrap">
      <div>
        <div class="eyebrow">国家标准 · 第一分册</div>
        <h1>文书格式标准</h1>
        <p class="lede">本标准规定帝国各级机关公文的用纸、版面、字体、字号、层次序数、色彩与用印。凡以机关名义行文者，一体遵行；此前各家自行排布者，自施行日起改依本标。</p>
        <dl class="std-meta">
          <div><dt>标准编号</dt><dd><em>TH/GB 001</em>—2026</dd></div>
          <div><dt>发布机关</dt><dd>国务院办公厅</dd></div>
          <div><dt>会同</dt><dd>党中央机要处</dd></div>
          <div><dt>施行</dt><dd><em>2026</em> 年 <em>12</em> 月 <em>1</em> 日</dd></div>
          <div><dt>状态</dt><dd>现行</dd></div>
        </dl>
      </div>

      <figure class="std-sheet">
        <svg viewBox="0 0 240 300" role="img" aria-label="公文版式示意：版头、主体、版记三段">
          <rect x="12" y="10" width="216" height="280" fill="none" stroke="#9FAEC2" stroke-width="1"/>
          <!-- 版头 -->
          <rect x="34" y="26" width="172" height="30" fill="none" stroke="#9FAEC2"/>
          <line x1="34" y1="56" x2="206" y2="56" stroke="#E60000" stroke-width="2"/>
          <text x="120" y="45" text-anchor="middle" font-size="10" fill="#8A6F3E" font-family="Georgia,serif" letter-spacing="2">版头</text>
          <!-- 主体 -->
          <text x="34" y="82" font-size="7.5" fill="#4B566A" font-family="sans-serif" letter-spacing="1">主体</text>
          <line x1="34" y1="92" x2="206" y2="92" stroke="#C6CFDB"/>
          <line x1="34" y1="104" x2="206" y2="104" stroke="#C6CFDB"/>
          <line x1="34" y1="116" x2="186" y2="116" stroke="#C6CFDB"/>
          <line x1="34" y1="128" x2="206" y2="128" stroke="#C6CFDB"/>
          <line x1="34" y1="140" x2="172" y2="140" stroke="#C6CFDB"/>
          <line x1="34" y1="152" x2="206" y2="152" stroke="#C6CFDB"/>
          <line x1="34" y1="164" x2="196" y2="164" stroke="#C6CFDB"/>
          <line x1="34" y1="186" x2="150" y2="186" stroke="#C6CFDB"/>
          <!-- 版记 -->
          <text x="34" y="216" font-size="7.5" fill="#4B566A" font-family="sans-serif" letter-spacing="1">版记</text>
          <line x1="34" y1="224" x2="206" y2="224" stroke="#B9CDCA"/>
          <line x1="34" y1="236" x2="206" y2="236" stroke="#B9CDCA"/>
          <line x1="34" y1="248" x2="160" y2="248" stroke="#B9CDCA"/>
          <line x1="34" y1="266" x2="206" y2="266" stroke="#C6CFDB"/>
          <text x="120" y="283" text-anchor="middle" font-size="6.5" fill="#6B7688" font-family="sans-serif">A4 · 210 × 297 mm</text>
        </svg>
        <figcaption>版头 · 主体 · 版记　三段式</figcaption>
      </figure>
    </div>
  </section>

  <!-- ============ 分册导航 ============ -->
  <nav class="std-plates" aria-label="标准分册">
    <div class="wrap">
      <a class="std-plate" href="#/standards/clause-1" data-book="doc" aria-current="step">
        <span class="n">TH/GB 001</span>
        <span class="t">文书格式</span>
        <span class="d">用纸、版面、字体、字号、层次、用印</span>
      </a>
      <a class="std-plate is-pending" href="#/standards/measure" data-book="measure">
        <span class="n">TH/GB 002</span>
        <span class="t">计量</span>
        <span class="d">长度、容量、重量、时间的基本单位</span>
      </a>
      <a class="std-plate is-pending" href="#/standards/calendar" data-book="calendar">
        <span class="n">TH/GB 003</span>
        <span class="t">历法</span>
        <span class="d">纪年、月序、节气与休沐日的排定</span>
      </a>
      <a class="std-plate is-pending" href="#/standards/symbol" data-book="symbol">
        <span class="n">TH/GB 004</span>
        <span class="t">符号</span>
        <span class="d">机关代号、公文代字与编号规则</span>
      </a>
    </div>
  </nav>

  <!-- ============ 正文 ============ -->
  <div class="wrap std-shell is-on">

    <aside class="std-toc">
      <div class="eyebrow">本册目录</div>
      <ol>
        <li><a href="#/standards/clause-1"><span>壹</span>适用范围</a></li>
        <li><a href="#/standards/clause-2"><span>贰</span>用纸与版面</a></li>
        <li><a href="#/standards/clause-3"><span>叁</span>字体与字号</a></li>
        <li><a href="#/standards/clause-4"><span>肆</span>层次序数</a></li>
        <li><a href="#/standards/clause-5"><span>伍</span>色彩</a></li>
        <li><a href="#/standards/clause-6"><span>陆</span>文书种类</a></li>
        <li><a href="#/standards/clause-7"><span>柒</span>用印与落款</a></li>
        <li><a href="#/standards/clause-8"><span>附</span>施行与修订</a></li>
      </ol>
      <p class="toc-note">条文以国务院办公厅公布的正式文本为准；本页用于查阅与比对，不作行文依据。</p>
    </aside>

    <article class="std-article">

      <section class="std-clause" id="clause-1">
        <header><span class="cn">壹</span><h2>适用范围</h2></header>
        <div>
          <p>本标准规定帝国各级机关公文的用纸、版面、字体、字号、层次序数、色彩与用印。凡以机关名义行文者，一体遵行。</p>
          <p>适用于党中央、国务院、最高人民议会及其所属机关，地方各级政府及其工作部门，以及经授权行文的公营机构。</p>
          <p class="std-note">军事机关行文、外交文书与条约另有规定的，从其规定；本条例所定字体字号，于上述文书参照执行。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-2">
        <header><span class="cn">贰</span><h2>用纸与版面</h2></header>
        <div>
          <p>公文用纸一律为 A4，<span class="k">210 × 297</span> 毫米，纵向单面或双面印刷。页边距上 <span class="k">37</span>、下 <span class="k">35</span>、左 <span class="k">28</span>、右 <span class="k">26</span> 毫米。</p>
          <p>正文每面 <span class="k">22</span> 行，行距固定 <span class="k">28</span> 磅。官署横线纸同为 22 行，横线间距 <span class="k">9</span> 毫米，供手书或逐行录入。</p>
          <p>版面无底色，不加边框纹样。题头红线与版记横线是版面仅有的两条通栏线，其余分隔一律用留白处理。</p>
        </div>
      </section>

      <section class="std-clause" id="clause-3">
        <header><span class="cn">叁</span><h2>字体与字号</h2></header>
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
        <header><span class="cn">肆</span><h2>层次序数</h2></header>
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
        <header><span class="cn">伍</span><h2>色彩</h2></header>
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
        <header><span class="cn">陆</span><h2>文书种类</h2></header>
        <div>
          <p>常用文书定为十二种，各有定格。行文时按事由择一使用，不得混用版头。下列为十二种定格的样张，可点开原尺寸查看。</p>
          <div class="gal" id="gal">
            <div class="gal-meta">
              <span class="no" id="gal-no">01</span>
              <b id="gal-name">官署横线纸</b>
              <small id="gal-desc">22 行横线，供手书与逐行录入</small>
              <a id="gal-open" href="assets/preview/01.png" target="_blank" rel="noopener">看原尺寸 ›</a>
            </div>
            <div class="gal-thumbs">
              <button type="button" data-i="0" aria-current="true" aria-label="官署横线纸">
                <img src="assets/preview/thumb/01.png" alt="">
                <span>01</span>
              </button>
              <button type="button" data-i="1" aria-label="官署空白信笺">
                <img src="assets/preview/thumb/02.png" alt="">
                <span>02</span>
              </button>
              <button type="button" data-i="2" aria-label="通告">
                <img src="assets/preview/thumb/03.png" alt="">
                <span>03</span>
              </button>
              <button type="button" data-i="3" aria-label="政府机关红头文件">
                <img src="assets/preview/thumb/04.png" alt="">
                <span>04</span>
              </button>
              <button type="button" data-i="4" aria-label="党务机关红头文件">
                <img src="assets/preview/thumb/05.png" alt="">
                <span>05</span>
              </button>
              <button type="button" data-i="5" aria-label="议会机关红头文件">
                <img src="assets/preview/thumb/06.png" alt="">
                <span>06</span>
              </button>
              <button type="button" data-i="6" aria-label="机关公函">
                <img src="assets/preview/thumb/07.png" alt="">
                <span>07</span>
              </button>
              <button type="button" data-i="7" aria-label="会议纪要">
                <img src="assets/preview/thumb/08.png" alt="">
                <span>08</span>
              </button>
              <button type="button" data-i="8" aria-label="请示签报">
                <img src="assets/preview/thumb/09.png" alt="">
                <span>09</span>
              </button>
              <button type="button" data-i="9" aria-label="公文续页纸">
                <img src="assets/preview/thumb/10.png" alt="">
                <span>10</span>
              </button>
              <button type="button" data-i="10" aria-label="纯空白纸">
                <img src="assets/preview/thumb/11.png" alt="">
                <span>11</span>
              </button>
              <button type="button" data-i="11" aria-label="附件正文页">
                <img src="assets/preview/thumb/12.png" alt="">
                <span>12</span>
              </button>
            </div>
            <figure class="gal-stage">
              <img id="gal-img" src="assets/preview/01.png" alt="官署横线纸样张" width="1072" height="1516">
            </figure>
          </div>
          </div>
        </div>
      </section>

      <section class="std-clause" id="clause-7">
        <header><span class="cn">柒</span><h2>用印与落款</h2></header>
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
            <p class="sp-body">为统一各级机关公文格式，自本年十二月一日起，一律改用新式版头。</p>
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
        <header><span class="cn">附</span><h2>施行与修订</h2></header>
        <div>
          <p>本标准自 2026 年 12 月 1 日起施行。《天华帝国 A4 文书样式库》第四版同时废止，此前据此印制的空白模板可续用至 2027 年 6 月 30 日。</p>
          <p>本标准由国务院办公厅会同党中央机要处负责解释，每三年复审一次。复审认为无需修订的，公布继续有效；需要修订的，另行公布修订文本。</p>
        </div>
      </section>

    </article>
  </div>

  <!-- ============ 待编分册：各自成面，点分册条切换 ============ -->
  <section class="std-book" data-book="measure" id="std-002">
    <div class="wrap">
      <div class="book-head">
        <div class="eyebrow">后续分册 · 编制中</div>
        <h2>计量标准</h2>
        <span class="no">TH/GB 002</span>
      </div>
      <div class="book-body">
        <p>规定国家基本量的单位、进位与换算，以及器具的检定与标记。公布后各级机关的度量文书、货单、税册一律改用本标准单位。</p>
        <div class="scope">
          <span>长度</span><span>容量</span><span>重量</span><span>时间</span><span>器具检定</span>
        </div>
        <p class="std-note">本册尚未公布。条文公布前，文书中的度量数值仍依现行记法书写；公布后在本面接入正文，分册序列与编号不变。</p>
      </div>
    </div>
  </section>

  <section class="std-book" data-book="calendar" id="std-003">
    <div class="wrap">
      <div class="book-head">
        <div class="eyebrow">后续分册 · 编制中</div>
        <h2>历法标准</h2>
        <span class="no">TH/GB 003</span>
      </div>
      <div class="book-body">
        <p>规定纪年方式、月序与闰法、节气排定及休沐日的安排。公布后公文日期的写法、会期的排定与档案的编年一并依此。</p>
        <div class="scope">
          <span>纪年</span><span>月序</span><span>闰法</span><span>节气</span><span>休沐</span>
        </div>
        <p class="std-note">本册尚未公布。公文落款日期现依公历阿拉伯数字书写，历法标准施行后改依本册，已归档文书不作追改。</p>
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

  window.standardsHtml = function () { return HTML; };

  window.standardsMount = function () {
    var root = document.getElementById('view');
    if (!root) return;

    var shell = root.querySelector('.std-shell');
    var panes = {
      doc: shell,
      measure: root.querySelector('.std-book[data-book="measure"]'),
      calendar: root.querySelector('.std-book[data-book="calendar"]'),
      symbol: root.querySelector('.std-book[data-book="symbol"]')
    };
    var plates = Array.prototype.slice.call(root.querySelectorAll('.std-plate'));
    var tabs = Array.prototype.slice.call(root.querySelectorAll('.std-toc a'));
    var clauses = Array.prototype.slice.call(root.querySelectorAll('.std-clause'));
    var curBook = 'doc';
    var curClause = 0;

    function writeHash(h) {
      // 用 replaceState 只改地址栏：栏目内部的切换不必重建整页，也不占后退键
      try { history.replaceState(history.state, '', h); } catch (e) { /* file:// 下可能禁止 */ }
    }

    function setBook(id, silent) {
      if (!panes[id]) id = 'doc';
      curBook = id;
      for (var k in panes) { if (panes[k]) panes[k].classList.toggle('is-on', k === id); }
      plates.forEach(function (p) {
        if (p.dataset.book === id) p.setAttribute('aria-current', 'step');
        else p.removeAttribute('aria-current');
      });
      if (!silent) writeHash(id === 'doc' ? '#/standards/clause-' + (curClause + 1) : '#/standards/' + id);
    }

    function showClause(i, silent) {
      if (!(i >= 0 && i < clauses.length)) i = 0;
      curClause = i;
      clauses.forEach(function (c, j) { c.classList.toggle('is-on', j === i); });
      tabs.forEach(function (t, j) {
        if (j === i) t.setAttribute('aria-selected', 'true');
        else t.removeAttribute('aria-selected');
      });
      if (window.__stdWallSync) setTimeout(window.__stdWallSync, 30);
      if (!silent) writeHash('#/standards/clause-' + (i + 1));
    }

    tabs.forEach(function (t, i) {
      t.setAttribute('role', 'tab');
      t.addEventListener('click', function (e) {
        e.preventDefault();
        if (curBook !== 'doc') setBook('doc', true);
        showClause(i, false);
        // 内容换掉后正文可能还在屏外（从刊头直接点目录），需要跟过去
        var bar = root.querySelector('.std-plates') || shell;
        var r = bar.getBoundingClientRect();
        if (r.top < -20 || r.top > 140) {
          var top = r.top + window.pageYOffset - 8;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });
    });

    plates.forEach(function (p) {
      p.addEventListener('click', function (e) {
        e.preventDefault();
        var id = p.dataset.book || 'doc';
        setBook(id, false);
        if (id === 'doc') showClause(curClause, true);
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
        img.src = 'assets/preview/' + d[0] + '.png';
        img.alt = d[1] + '样张';
        noEl.textContent = d[0];
        nameEl.textContent = d[1];
        descEl.textContent = d[2];
        openEl.href = 'assets/preview/' + d[0] + '.png';
        thumbs.forEach(function (b, j) { b.setAttribute('aria-current', String(j === k)); });
      }
      thumbs.forEach(function (b, k) {
        b.addEventListener('click', function () { show(k); });
      });
    })();

    // 初始状态取地址
    var h = location.hash || '';
    var mBook = /^#\/standards\/(measure|calendar|symbol)/.exec(h);
    var mClause = /^#\/standards\/clause-(\d+)/.exec(h);
    setBook(mBook ? mBook[1] : 'doc', true);
    showClause(mClause ? (+mClause[1] - 1) : 0, true);

    // 深链直接落到某一节时，把栏目条滚到顶部，免得人还停在刊头上
    if (mClause && +mClause[1] > 1) {
      var bar0 = root.querySelector('.std-plates');
      if (bar0) setTimeout(function () { bar0.scrollIntoView({ block: 'start' }); }, 90);
    }
  };
})();
