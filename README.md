# 天华帝国 · 国家综合门户

网站工程仓库：<https://github.com/hoshimiyatenka/tianhua-national-portal>。当前为私有仓库，尚未选定开源许可证。

采用 **A 首页 + B 机构名录 + C 制度与专题**：首页提供统一入口，名录支持组织树与三栏查阅，制度和专题采用章节阅读布局。保留玄蓝·瓷白、墨紫·银白、绛红·暖白、素白·鲜蓝四套全站主题，界面不使用绿色及青绿色。

门户主体为原生 HTML/CSS/JavaScript 静态站点；配色库局部使用 React 与 Motion，通过 GSAP 实现克制的 2D 动效，仅在进入 `#/resources/colors` 时按需加载构建产物，不引入前端服务或 CMS。全量目录为 **4,137 条机构**，首页与专题使用 **46 条精选记录**，战舰档案收录 **2,486 艘战舰**及其所属的 **8 个海军编制**。这些数量描述初始化时的实际数据，后续以源文档及检查输出为准。

## 启动与检查

需要 Python 3.11+、Node.js 22+ 和 Git。Node.js 用于脚本检查与配色库构建，浏览网站不需要 Node 服务。首次构建配色库前运行 `npm ci`。

```bash
python -m http.server 8080 --bind 127.0.0.1
```

打开 <http://127.0.0.1:8080/>。也可直接打开 `index.html`；本地 HTTP 预览适合验证路由与浏览器前进后退。Windows 可使用原有的 `启动预览.bat`。

```bash
# 提交前完整检查；不安装第三方 Python/Node 包
python tools/check_repository.py

# 两份机构源文档变更后，重新生成正式数据
python tools/build_directory.py

# 从仓库内战舰快照重新生成懒加载档案
node tools/build_warships.mjs

# 官网设定集更新后，先更新仓库快照并重新生成
node tools/build_warships.mjs --from-official <lore.js 路径>

# 修改 src/colors/ 后，类型检查并生成正式懒加载产物
npm run build:colors

# 浏览器回归；需要本机 Edge 或 Chrome，可用 PORTAL_BROWSER 指定路径
node tests/browser/run.mjs

# 可选：为当前仓库安装本地提交、推送检查
python tools/install_hooks.py
```

## 工程结构

| 目录或文件 | 作用 |
| --- | --- |
| `index.html` | 正式网站外壳、导航和页面入口 |
| `assets/` | 页面逻辑、主题、正文、精选及全量机构数据、配色库懒加载产物 |
| `src/colors/` | React 配色工作台与 Motion/GSAP 二维动效源码 |
| `tools/` | 数据生成（名录、摘要、正文、配色库）、仓库检查和提交格式检查 |
| `data/` | 精选元数据、公开摘要、正文源与导入规则等人写配置，不随生成物覆盖 |
| `tests/browser/` | 浏览器回归用例，零第三方依赖，失败时截图 |
| `设计稿/源文件/` | 正式机构名录与职责名录 DOCX |
| `设计稿/` | 国家设定、设计依据和历史方案 |
| `参考Demo/` | 布局与配色的历史参考，不是正式站点入口 |
| `docs/` | 数据维护、版本发布与 GitHub 管理说明 |
| `.github/` | CI、PR 模板、Issue 表单及代码责任人 |
| `.githooks/` | 可选的当前仓库本地 hooks |

本仓库仅包含网站工程及其依据；外层世界观工程中的物品表、文书库、临时产物和打包文件不属于本仓库。

## 地址

`#/`：首页；`#/institutions`：机构名录；`#/institutions/<id>`：机构详情；`#/institutions?compare=<id1,id2,id3>`：2–3 个机构的真实字段对比，选择与筛选状态可分享；`#/overview`：机构概览；`#/favorites`：收藏与最近浏览；`#/search?q=<关键词>`：全站检索，覆盖机构、地方政府、国家制度与专题、标准条款、干部资料库和战舰档案，分类条件通过 `type` 参数分享；`#/governance`：国家制度；`#/topics`：专题目录；`#/topics/<slug>`：专题正文；`#/navy-command`：海军总府独立页，包含机构概况与战舰名录；`#/warships`：战舰档案直达地址，兼容既有链接；`#/resources`：资源库中转中心；`#/resources/colors`：色彩库；`#/resources/colors/<id>`：色彩深链接。海军总府的首页卡片、机构名录、组织树与检索结果统一进入独立页；其检索、编制、舰种、排序、分页与选中舰船均保存在地址中。

正式站点继续使用现有 hash 路由，不因引入 GitHub 管理而改写地址。详细功能见[使用说明](使用说明.md)。

## 协作入口

- [第一轮审计与迭代方案](docs/第一轮审计与迭代方案.md)：当前问题、内容与功能扩展、实施顺序及验收标准。
- [完整仓库与提交规范](CONTRIBUTING.md)：分支、Commit、PR、审核、合并、例外处理。
- [数据维护规范](docs/数据维护规范.md)：源文档、生成物、稳定 ID、数据变更证明。
- [版本与发布规范](docs/版本与发布规范.md)：版本号、发布、部署与回退。
- [GitHub 仓库管理](docs/GitHub仓库管理.md)：合并选项、CI、分支保护的配置与核验。
- [仓库初始化状态](docs/仓库状态.md)：实际设置、首次 CI 与分支保护的账户限制。
- [自动化代理工作约定](AGENTS.md)：供后续模型和编码代理读取。

数据事实以当前两份机构源 DOCX 为准，职责名录提供名称与职责，机构名录用于层级交叉校验；历史设计稿不覆盖已更新的名录。战舰以官网设定集的聚焦快照 `data/warships-source.json` 为准，保留原记录的 ID、`parent` 与全部字段，不按门户机构 ID 改写。生成结果不能单独作为未经说明的设定修改来源。
