# 天华帝国 · 国家综合门户

网站工程仓库：<https://github.com/hoshimiyatenka/tianhua-national-portal>。当前为私有仓库，尚未选定开源许可证。

采用 **A 首页 + B 机构名录与地方政府 + C 专题与国家数据库** 的信息架构：首页提供统一入口与全站检索，名录支持组织树、三栏查阅与字段对比，地方政府覆盖中央—州—省—市四级区划，国家数据库收录法典、标准、地区与机关代号及国家领导层。全站保留 **4 套主题**（`01-navy` 玄蓝·瓷白、`02-plum` 墨紫·银白、`03-burgundy` 绛红·暖白、`05-graphite` 素白·鲜蓝），界面不使用绿色及青绿色。

门户主体为原生 HTML/CSS/JavaScript 静态站点，不引入前端运行服务或 CMS；包含 **两处已授权的局部 React 按需懒加载模块**：

- **色彩库**（`src/colors/`）：React + Motion + GSAP，由 `npm run build:colors` 构建至 `assets/colors-react.{js,css}`，仅在进入 `#/resources/colors` 时按需加载。
- **个人中心**（`src/account/`）：React + Tailwind CSS + lucide-react，由 `npm run build:account` 构建至 `assets/account-react.{js,css}`，仅在进入 `#/account` 时按需加载。

当前已收录数据基线（后续以源文档及检查脚本输出为准）：中央党政议全量目录 **4,137 条机构**、首页与专题 **46 条精选记录**、战舰档案 **2,486 艘战舰**及 **8 个直属海军编制**、国家法典库 **46 部法典（1,215 条）** 以及地方政府四级行政区划与常设机关。

---

## 启动、构建与检查

需要 **Python 3.11+**、**Node.js 22+** 和 **Git**。浏览网站本身不需要 Node 服务；Node.js 用于前端局部 React 模块构建、战舰档案生成与浏览器回归测试。首次构建前端产物前运行 `npm ci`。

### 本地预览

```bash
python -m http.server 8080 --bind 127.0.0.1
```

打开 <http://127.0.0.1:8080/>。也可直接打开 `index.html`；本地 HTTP 预览适合验证路由与浏览器前进后退。Windows 可使用仓库根目录的 `启动预览.bat`。

### 数据与前端产物构建

```bash
# 1. 中央党政议机构源 DOCX 或 data/curated.json 变更后，重新生成正式名录
python tools/build_directory.py

# 2. 行政区划源 DOCX 或 data/local-government-*.json 变更后，重新生成地方政府数据
python tools/build_local_government.py

# 3. 首批机构公开摘要与待补说明（data/presentation.json）变更后，重新生成
python tools/build_presentation.py

# 4. 专题与正文（data/content/）变更后，重新生成
python tools/build_content.py

# 5. 色彩库数据（data/colors.json）变更后，重新生成
python tools/build_colors.py

# 6. 下载中心清单（downloads/manifest.json）变更后，重新生成
python tools/build_downloads.py

# 7. 战舰档案：从仓库内快照重新生成，或从官网设定集更新快照并生成
node tools/build_warships.mjs
node tools/build_warships.mjs --from-official <lore.js 路径>

# 8. 局部 React 模块：类型检查与正式懒加载产物构建
npm run typecheck
npm run build:colors    # src/colors/ -> assets/colors-react.{js,css}
npm run build:account   # src/account/ -> assets/account-react.{js,css}
```

### 校验与测试

```bash
# 提交前完整仓库检查（不安装第三方 Python/Node 包）
python tools/check_repository.py

# 数据导入、正文与摘要规则单元测试
python -m unittest discover -s tests -p "test_*.py"

# 浏览器回归测试（需本机 Edge 或 Chrome，可用 PORTAL_BROWSER 指定路径）
node tests/browser/run.mjs

# 可选：为当前仓库安装本地 commit-msg / pre-commit / pre-push 钩子
python tools/install_hooks.py
```

---

## 文件结构

本仓库仅包含门户网站工程及其依据；外层世界观工程中的物品表、文书库、临时产物和打包文件不属于本仓库。

```text
.
├── index.html                        # 正式站点唯一外壳、导航与视图容器
├── 启动预览.bat                      # Windows 本地静态预览启动脚本
├── package.json                      # React 局部模块构建脚本与开发依赖
├── package-lock.json                 # 前端构建依赖锁文件
├── tsconfig.json                     # TypeScript 编译与类型检查配置
├── vite.config.ts                    # 色彩库（src/colors/）Vite 构建配置
├── vite.account.config.ts            # 个人中心（src/account/）Vite 构建配置
├── tailwind.account.config.cjs       # 个人中心 Tailwind CSS 配置
├── .editorconfig / .gitattributes    # 编码、缩进与换行符规范
├── .gitignore                        # 忽略本地依赖、构建缓存与测试产物
├── AGENTS.md                         # 自动化编码代理工作约定
├── CONTRIBUTING.md                   # 完整仓库工程、分支、Commit 与 PR 规范
├── README.md                         # 工程总览与文件结构说明（本文件）
├── 使用说明.md                        # 面向使用者的页面功能说明
│
├── assets/                           # 正式运行时样式、页面逻辑、数据与构建产物
│   ├── app.js                        # 主应用外壳、Hash 路由、全站检索与视图调度
│   ├── themes.js                     # 4 套全站主题色板定义（01/02/03/05）
│   ├── site.css / layouts.css        # 全站基础样式与 A/B/C 页面布局样式
│   ├── graphite.css                  # 05-graphite（素白·鲜蓝）专项覆盖样式
│   ├── data.js / directory.js        # [生成物] 46 条精选与 4,137 条全量中央机构
│   ├── overview.js / presentation.js # 机构概览逻辑与 [生成物] 公开摘要数据
│   ├── local-government.js           # [生成物] 地方政府四级区划与常设机关数据
│   ├── content.js / topics.css       # [生成物] 专题正文数据与阅读样式
│   ├── database.js / database.css    # 国家数据库总览页逻辑与样式
│   ├── codex.js / codex.css / laws-data.js        # 国家法典库逻辑、样式与法典数据
│   ├── standards.js / standards.css / standards-codes.js  # 文书与计量标准页逻辑、样式与数据
│   ├── codes.js / codes.css          # 地区代码与机关代号查询页逻辑与样式
│   ├── leader.js / leader.css        # 国家领导层独立页与简历页逻辑与样式
│   ├── naval.js / naval.css / warships.js         # 海军总府、战舰档案逻辑与 [生成物] 舰船数据
│   ├── downloads.js / downloads.css / downloads-data.js   # 下载中心逻辑、样式与 [生成物] 清单
│   ├── colors-data.js                # [生成物] 色彩库色票数据
│   ├── colors-react.js / colors-react.css         # [生成物] 色彩库 React 懒加载产物
│   ├── account.js / account.css      # 账号登录/注册/设置外壳逻辑与样式
│   ├── account-react.js / account-react.css       # [生成物] 个人中心 React 懒加载产物
│   ├── portraits/                    # 国家领导层人像图片资源
│   └── specimens/                    # 文书计量样张 01–12 与缩略图（thumb/），运行时按需读取
│
├── src/                              # 局部 React 模块源码（需构建至 assets/）
│   ├── colors/                       # 色彩库工作台与 Motion/GSAP 动效源码
│   └── account/                      # 个人中心工作台源码（TianhuaAccountCenter.jsx 等）
│
├── data/                             # 人工维护的结构化源配置（不随生成物覆盖）
│   ├── curated.json                  # 46 条精选机构稳定 ID 与展示元数据
│   ├── import-profiles.json          # DOCX 缩进与层级导入解析规则
│   ├── presentation.json             # 首批机构公开摘要与复核签名状态
│   ├── colors.json                   # 色彩库源数据
│   ├── warships-source.json          # 官网设定集战舰聚焦快照
│   ├── local-government-*.json       # 地方政府别名、常设机关与单位规则
│   └── content/                      # 专题与章节正文源（documents.json、review.json、chapters/）
│
├── downloads/                        # 下载中心可下载文件与清单
│   ├── manifest.json                 # 下载项元数据清单（tools/build_downloads.py 输入）
│   ├── forms/                        # 申报与登记表格模板
│   ├── legal-documents/              # 法律法规与正式文书附件
│   └── official-templates/           # 公文与制式模板
│
├── tools/                            # 数据生成、仓库校验与 Git Hooks 脚本
│   ├── build_directory.py            # 生成 assets/data.js 与 assets/directory.js
│   ├── build_local_government.py     # 生成 assets/local-government.js
│   ├── build_presentation.py         # 生成 assets/presentation.js
│   ├── build_content.py              # 生成 assets/content.js
│   ├── build_colors.py               # 生成 assets/colors-data.js
│   ├── build_downloads.py            # 生成 assets/downloads-data.js
│   ├── build_warships.mjs            # 生成 assets/warships.js
│   ├── build_colors_react.mjs        # 构建 assets/colors-react.{js,css}
│   ├── build_account_react.mjs       # 构建 assets/account-react.{js,css}
│   ├── check_repository.py           # 仓库一致性、源数据、生成物重现与语法总检
│   ├── check_assets.mjs              # JS 语法与静态资产辅助检查
│   ├── check_commit.py               # Commit 标题与 PR 标题格式校验
│   ├── install_hooks.py              # 安装 .githooks/ 到当前仓库
│   └── pre_push.py                   # pre-push 钩子执行入口
│
├── tests/                            # 自动化测试
│   ├── test_import_rules.py          # DOCX 导入规则单测
│   ├── test_content_rules.py         # 正文生成规则单测
│   ├── test_presentation_rules.py    # 公开摘要与防漂移规则单测
│   └── browser/                      # 零第三方依赖浏览器回归（run.mjs、devices.mjs）
│
├── docs/                             # 工程规范、迭代方案、审计与适配记录
│   └── preview/                      # 28 张 QA 验收截图（仅存档，不进部署产物）
├── 设计稿/                            # 国家设定依据、历史设计方案与正式源文档
│   └── 源文件/                       # 3 份正式源 DOCX（机构名录、职责名录、行政区划名录）
├── 参考Demo/                          # 早期布局与配色历史参考（非正式站点入口）
├── .github/                          # GitHub Actions CI、PR/Issue 模板、CODEOWNERS 与分支保护模板
└── .githooks/                        # 可选本地 Git 钩子（commit-msg / pre-commit / pre-push）
```

> **本地忽略目录（不入库）**：`node_modules/`、`dist/`、`tests/browser/artifacts/`、`__pycache__/`、`.work/`、`.workbuddy/`、`.codex/` 及 Office 临时锁文件（`~$*`）均在 `.gitignore` 中排除，禁止强制入库。

---

## 路由地址

正式站点沿用 Hash 路由，不因工程治理改写既有地址；详细页面功能见[使用说明](使用说明.md)。

| 模块 | 路由地址 | 说明与兼容策略 |
| --- | --- | --- |
| 首页 | `#/` | 综合门户首页与快速入口 |
| 中央机构名录 | `#/institutions`、`#/institutions/<id>`、`#/institutions?compare=<id1,id2,id3>` | 组织树、筛选、详情与 2–3 个机构真实字段对比 |
| 机构概览与收藏 | `#/overview`、`#/favorites` | 机构体系概览、本地收藏与最近浏览 |
| 地方政府 | `#/local-government`、`#/local-government/<id链路>` | 中央—州—省—市四级区划与常设机关 |
| 国家数据库 | `#/database` | 数据库总览入口 |
| 国家法典库 | `#/database/codex`、`#/database/codex/<law>` | 46 部法典阅读与检索；兼容 `#/codex` |
| 国家领导层 | `#/database/leaders`、`#/database/leaders/<person>` | 领导层独立页与简历页；兼容 `#/leader` |
| 文书与计量标准 | `#/database/standards` | 国家标准正文；旧 `#/standards` 自动原地改写兼容 |
| 地区与机关代号 | `#/database/codes`、`#/database/codes/<regions\|orgs\|core>/<id>` | 地区代码、机关代号与核心代号查阅 |
| 专题公开 | `#/topics`、`#/topics/<slug>` | 专题目录与正文；旧 `#/governance`、 `#/topics/governance` 回跳至 `#/topics` |
| 海军与战舰 | `#/navy-command`、`#/warships` | 海军总府独立页与战舰档案；兼容 `#/institutions/g-a84b3f44d0cd` |
| 资源库与色彩库 | `#/resources`、`#/resources/colors`、`#/resources/colors/<id>` | 资源中转中心与 React 色彩工作台深链接 |
| 下载中心 | `#/downloads` | 表格、法规附件与制式模板下载 |
| 全站检索 | `#/search?q=<关键词>&type=<分类>` | 覆盖机构、地方政府、专题、标准、代号、领导人、战舰 |
| 账号与设置 | `#/login`、`#/register`、`#/account/<tab>`、`#/settings` | 登录/注册、React 个人中心（6 个子页）与主题/隐私设置 |

---

## 协作入口

- [完整仓库与提交规范](CONTRIBUTING.md)：工程边界、文件生成物规则、分支模型、Commit/PR 格式与检查矩阵。
- [自动化代理工作约定](AGENTS.md)：供模型和编码代理读取的核心边界。
- [数据维护规范](docs/数据维护规范.md)：源文档、生成物、稳定 ID、导入规则与摘要签署。
- [版本与发布规范](docs/版本与发布规范.md)：版本号、发布、部署与回退。
- [GitHub 仓库管理](docs/GitHub仓库管理.md) / [仓库初始化状态](docs/仓库状态.md)：CI、合并策略与分支保护核验。
- [第一轮审计与迭代方案](docs/第一轮审计与迭代方案.md) / [第一轮迭代总结](docs/第一轮迭代总结.md) / [第二轮迭代方案](docs/第二轮迭代方案.md)：历史审计与迭代规划。
- [适配基线](docs/适配基线.md) / [样式分层与清理记录](docs/样式分层与清理记录.md)：移动端适配基线与样式约束。

数据事实以 `设计稿/源文件/` 内正式源 DOCX 为准：职责名录提供中央机构名称与职责，机构名录用于层级交叉校验，行政区划名录用于地方政府数据生成；历史设计稿不覆盖已更新的名录。战舰以官网设定集聚焦快照 `data/warships-source.json` 为准，保留原记录 ID、`parent` 与全部字段，不按门户机构 ID 改写。生成结果不能单独作为未经说明的设定修改来源。
