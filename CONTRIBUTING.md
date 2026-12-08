# 仓库工程与提交规范

适用仓库：`hoshimiyatenka/tianhua-national-portal`。本规范约束本网站的源码、正式数据、源文档、设计依据与协作配置。仓库所有者的明确要求优先；例外须说明原因、范围和验证结果，不能把例外当成长期默认规则。

---

## 1. 工程边界与事实来源

- **正式站点组成**：由 `index.html`、`assets/`、`src/`（两处局部 React 源码）、`data/`、`downloads/`、`tools/` 与 `tests/` 组成；`参考Demo/` 仅用于溯源，不代替正式入口。
- **事实来源优先级**：
  - `设计稿/源文件/` 内 3 份 DOCX 是正式机构与区划事实依据（党政议机构名录、职责名录、行政区划名录）。若与旧 Markdown 或早期 Demo 不一致，按最新源文档与导入校验处理。
  - `data/warships-source.json` 是官网设定集海军部分的聚焦快照，保留原始 ID 与字段。
- **审阅分离**：机构数据、网站文案与工程实现分别审阅；不能在修 UI 时顺带修改机构事实。
- **架构与体系约束**：党、政、议三大最高机关平级；行政隶属写入 `parent`，统协、平级与互不统属关系写入 `relations`。新增或调整机构必须有源文档依据。
- **主题约束**：全站仅保留 **4 套主题**（`01-navy` 玄蓝·瓷白、`02-plum` 墨紫·银白、`03-burgundy` 绛红·暖白、`05-graphite` 素白·鲜蓝，定义于 `assets/themes.js`，其中 `05-graphite` 专项样式位于 `assets/graphite.css`）；全站不使用绿色、青绿色。保留 A/B/C 页面分工及跨页面主题一致性。
- **仓库清洁**：不提交账户凭证、真实用户隐私、机器专用配置、依赖缓存（`node_modules/`、`__pycache__/`）、测试截图产物（`tests/browser/artifacts/`）、临时工作目录（`dist/`、`.work/`、`.workbuddy/`、`.codex/`）、Office 锁文件（`~$*`）及无关外层工程文件。可提交不含真实秘密的 `.env.example`。
- **二进制资产**：源 DOCX 随源码入库，当前体积无需引入 LFS。截图仅在能解释变更时放入明确文档目录，其他截图作为 PR 附件上传。

---

## 2. 分支模型

使用 `main` 加短期分支，`main` 必须始终保持可预览、检查通过。常规工作走 PR；不设置长期 `develop` 分支。

```text
feat/institution-filter       新功能
fix/mobile-detail             缺陷修复
docs/contribution-guide       文档与规范
data/party-directory          机构、区划、战舰等数据与源文档
refactor/router               结构重整
test/directory-links          验证与测试逻辑
ci/repository-checks          CI 与钩子配置
chore/repository-maintenance  其他维护
```

分支名使用小写英文、数字及连字符；一个分支只处理一个可审阅目标。多人或多模型并行时必须使用独立分支或 worktree，禁止共用未提交工作区。开始前先运行 `git status` 检查现有修改，保留与当前任务无关的工作。

```bash
git switch main
git pull --ff-only
git switch -c feat/institution-filter
```

开发期间保持改动集中，合并前同步最新 `main`。个人分支可 rebase；多人共用分支应协商后同步。禁止对 `main` 强推或重写已发布历史。确需重写个人分支时先确认没有他人新提交，再使用 `--force-with-lease`，不用裸 `--force`。

---

## 3. Commit 格式

格式为 `type(scope): 摘要`；`scope` 可省略，破坏兼容时在类型或作用域后加 `!`。本规则由 `tools/check_commit.py`、`.githooks/commit-msg` 及 GitHub Actions CI 自动校验。

```text
feat(directory): 增加按机构层级筛选
fix(router): 修复详情返回后页码丢失
data(institutions): 更新经济事务机关职责
docs(repo): 补全工程文件结构与提交规范
refactor(search): 整理检索索引构建
feat(router)!: 调整机构详情地址格式
```

### 允许的 `type`

| type | 用途 |
| --- | --- |
| `feat` | 新功能、可见界面能力 |
| `fix` | 缺陷修复，包括 UI 与交互缺陷 |
| `data` | 源名录、职责、区划、法典、战舰、下载清单等正式数据 |
| `docs` | 文档、规范与说明 |
| `style` | 仅格式、缩进等无行为变化；布局与视觉功能改动不用此类型 |
| `refactor` | 不改变外部行为的结构调整 |
| `test` | 单元测试、浏览器回归与仓库检查逻辑 |
| `build` | 构建脚本、Vite/Tailwind/TS 配置与依赖更新 |
| `ci` | GitHub Actions 工作流、钩子与协作配置 |
| `chore` | 仓库维护与其他杂项 |
| `perf` | 可证明的性能改善 |
| `revert` | 撤销已提交的改动 |

### 推荐的 `scope`

`scope` 仅允许小写英文、数字、`-` 与 `/`（匹配 `[a-z0-9][a-z0-9/-]*`）。常用作用域：

- 站点模块：`portal`、`directory`、`local`、`database`、`codex`、`standards`、`codes`、`leader`、`naval`、`colors`、`account`、`downloads`、`search`、`router`、`theme`、`mobile`
- 工程治理：`repo`、`docs`、`ci`、`build`、`test`、`institutions`

### 标题与正文硬性规则（与 `tools/check_commit.py` 对齐）

1. 首行不超过 **100 个 Unicode 字符**，不能为空，不能包含尾随空白。
2. 摘要可用中文或英文，**长度不少于 4 个字符**，禁止使用 `update`、`updates`、`fix`、`wip`、`tmp`、`修改`、`更新`、`测试` 等无对象的模糊占位词。
3. 破坏性修改使用 `!`，正文推荐以 `BREAKING CHANGE:` 说明旧新行为与迁移方式。
4. 标准 `git revert` 生成的 `Revert "..."` 且正文包含 `This reverts commit <sha>.` 的提交自动放行。
5. **原子性要求**：一个提交围绕一个完整目标；源文档/源配置与对应的生成输出必须同提交入库，不可拆分成不可复现状态。重构、批量格式化和业务修改尽量拆开。

---

## 4. 文件结构、代码与生成物规则

- **编码与换行**：文本统一 UTF-8，通常 LF；Windows `.bat` 使用 CRLF。遵循 `.editorconfig` 与 `.gitattributes`，不做无关整文件换行重写。
- **技术栈边界**：门户主体沿用原生 HTML/CSS/JavaScript 与 Python 标准库工具，不因单次需求自行迁移框架。仅以下 **两处局部 React 例外** 已获授权，且均须保持按需懒加载：
  1. 色彩库：`src/colors/` → `vite.config.ts` / `npm run build:colors` → `assets/colors-react.js`、`assets/colors-react.css`
  2. 个人中心：`src/account/` → `vite.account.config.ts` + `tailwind.account.config.cjs` / `npm run build:account` → `assets/account-react.js`、`assets/account-react.css`
  新增第三方依赖须在 PR 中说明必要性、替代方案与维护影响，并同步提交 `package-lock.json`。
- **样式与主题**：CSS 优先使用 `assets/themes.js` 注入的主题变量；`05-graphite` 专项覆写集中在 `assets/graphite.css`；共用逻辑放到正式 `assets/`，不把同一修复复制到 `参考Demo/`。
- **路由与 ID 稳定性**：保留现有 Hash 路由、按需加载全量目录与当前页渲染策略。更改地址、ID 或本地存储键时必须处理旧链接兼容。机构识别与引用统一使用稳定 ID，不按机构名称做全局去重（不同上级下可合法存在同名处室）。

### 源文件、生成器与生成产物对照表

下表右侧产物均由脚本生成，**禁止直接手工编辑**；修改左侧源输入后，必须运行对应命令并将源文件、生成器改动（如有）与生成产物一同提交：

| 源输入路径 | 生成命令 | 生成产物（禁止手改） |
| --- | --- | --- |
| `设计稿/源文件/天华帝国党政议机构*.docx`、`data/curated.json`、`data/import-profiles.json` | `python tools/build_directory.py` | `assets/data.js`、`assets/directory.js` |
| `设计稿/源文件/天华帝国行政区划名录（含辖市）.docx`、`data/local-government-*.json` | `python tools/build_local_government.py` | `assets/local-government.js` |
| `data/presentation.json` | `python tools/build_presentation.py` | `assets/presentation.js` |
| `data/content/` | `python tools/build_content.py` | `assets/content.js` |
| `data/colors.json` | `python tools/build_colors.py` | `assets/colors-data.js` |
| `downloads/manifest.json` | `python tools/build_downloads.py` | `assets/downloads-data.js` |
| `data/warships-source.json` | `node tools/build_warships.mjs` | `assets/warships.js` |
| `src/colors/` | `npm run build:colors` | `assets/colors-react.js`、`assets/colors-react.css` |
| `src/account/` | `npm run build:account` | `assets/account-react.js`、`assets/account-react.css` |

> 精选元数据例外与公开摘要签署防漂移机制，详见[数据维护规范](docs/数据维护规范.md)。

---

## 5. 提交前检查与暂存

先查看差异，再按改动范围运行对应检查，最后只暂存本次任务涉及的具体路径（避免盲目 `git add .` 带入临时文件）：

| 改动范围 | 提交前必跑命令 |
| --- | --- |
| 任意改动（必跑） | `python tools/check_repository.py` |
| 数据规则 / 正文 / 摘要 / 生成器改动 | `python -m unittest discover -s tests -p "test_*.py"` |
| `src/colors/` 改动 | `npm run typecheck` + `npm run build:colors` |
| `src/account/` 改动 | `npm run typecheck` + `npm run build:account`（注：CI 当前仅自动重构建 colors，account 产物务必本地构建并核对无遗漏） |
| UI / 路由 / 样式 / 交互改动 | `node tests/browser/run.mjs` + 真实浏览器检查（4 套主题、桌面与手机、长名称、无结果态、前进后退与滚动） |

标准暂存与提交流程示例：

```bash
git status --short
git diff --stat
python tools/check_repository.py
git add README.md CONTRIBUTING.md
git diff --cached --stat
git diff --cached --check
git commit -m "docs(repo): 补全工程文件结构与提交规范"
git push -u origin docs/audit-readme-contributing
```

`python tools/check_repository.py` 会核验文本与本地资源卫生、Python/JavaScript 语法、主题色板、机构层级与地方政府校验、战舰快照摘要、内部链接，并在临时目录重跑生成器验证输出一致性。该检查不会覆盖工作区正式数据，也不等同于真实浏览器 UI 验证。性能改动须说明数据规模与测量条件，不使用虚构时延数字。

可选安装本地 hooks：`python tools/install_hooks.py`（仅写入当前仓库配置）：

- `commit-msg`：调用 `tools/check_commit.py` 校验提交标题；
- `pre-commit`：检查暂存区空白与冲突标记；
- `pre-push`：调用 `tools/pre_push.py` 运行完整检查并阻止向现有远端 `main` 直接推送。

本地 hook 可被绕过，不能代替服务端 CI；CI（`.github/workflows/ci.yml`）校验的是已提交快照。

---

## 6. Pull Request

PR 标题同样采用 Commit 格式，便于 Squash 后直接形成规范的主线提交。正文遵循 `.github/pull_request_template.md`，至少说明：

1. 具体问题及修改后的行为；涉及 UI 时附桌面与手机截图。
2. 改动范围与关键取舍；数据修改给出来源、数量变化和 ID/上级变更摘要。
3. 实际运行的检查及结果；未执行的检查明确说明，不勾选未完成项。
4. 兼容性、迁移与回退方式；对用户的操作影响。

未完成工作可先开 Draft。准备合并时保证差异完整、无冲突、CI 通过、讨论已处理。不要把尚未接入的数据伪装成正式机构，也不要让历史设计说明掩盖新名录变化。

GitHub Actions 检查 PR 标题、色彩库构建一致性、仓库总检与浏览器回归；工作分支内可保留整理过程，主线以 Squash 后的有效提交为准。合并采用 **Squash merge**，合并后删除工作分支。

有独立协作者时由其他维护者审阅；仅有仓库所有者时完成并记录自检，不设无法满足的“必须由另一人批准”门槛。`CODEOWNERS` 标记责任人，不表示已经配置强制审核。

---

## 7. 主线、发布与回退

主线检查通过不等于已经上线。版本标签、GitHub Release 和网站部署是不同操作，需按具体任务执行，不能因为 push 自动发布网站。

发布规则见[版本与发布规范](docs/版本与发布规范.md)。回退使用 `git revert` 形成可追踪新提交；数据回退同时处理源文档、生成输出及必要的旧 ID 兼容。不要 reset 或强推已共享主线。

---

## 8. 例外与验收边界

紧急修复、初始化及仓库所有者明确授权的维护可按具体任务例外处理，但应记录原因、执行者、影响与验证。不得用长期 `--no-verify`、关闭 CI 或任意忽略失败代替修复。

分支保护配置与账户可用能力需要实际核验；文档和 `.github/branch-protection.json` 是管理规则及配置模板，文件入库本身不代表 GitHub 已启用保护。主线保护尚未可用时，维护者仍按 PR、检查通过、Squash 的流程操作，并明确记录实际状态。
