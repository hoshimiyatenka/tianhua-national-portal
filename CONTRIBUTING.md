# 仓库工程与提交规范

适用仓库：`hoshimiyatenka/tianhua-national-portal`。本规范约束本网站的源码、正式机构数据、源文档、设计依据与协作配置。仓库所有者的明确要求优先；例外须说明原因、范围和验证结果，不能把例外当成长期默认规则。

## 1. 工程边界与事实来源

- 正式站点由 `index.html`、`assets/` 和 `tools/` 组成；`参考Demo/` 用于溯源，不代替正式入口。
- `设计稿/源文件/` 内两份 DOCX 是当前机构事实依据。若与旧 Markdown 或早期 Demo 不一致，按新名录与职责名录校验处理。
- 机构数据、网站文案与实现分别审阅；不能在修 UI 时顺带修改机构事实。
- 党、政、议三大最高机关平级；行政隶属、统协和任职关系分别记录。新增或调整机构必须有源文档依据。
- 主题仅保留玄蓝·瓷白、墨紫·银白、绛红·暖白、素白·鲜蓝；全站不使用绿色、青绿色。保留 A/B/C 页面分工及跨页面主题一致性。
- 不提交账户凭证、真实用户隐私、机器专用配置、依赖缓存、Office 锁文件、临时目录及无关工程文件。可提交不含真实秘密的 `.env.example`。
- 二进制源文档随源码入库；当前 DOCX 体积无需额外引入 LFS。截图只在能解释变更时加入明确的文档目录，其他截图使用 PR 附件。

## 2. 分支模型

使用 `main` 加短期分支，`main` 应保持可预览、检查通过。常规工作走 PR；首次建库提交允许直接初始化 `main`。不设置长期 `develop` 分支。

```text
feat/institution-filter       新功能
fix/mobile-detail            缺陷修复
docs/contribution-guide      文档
data/party-directory         机构数据与源文档
refactor/router              结构重整
test/directory-links         验证逻辑
ci/repository-checks         CI 配置
chore/repository-maintenance 其他维护
```

分支用小写英文、数字及连字符；一个分支处理一个可审阅目标。多人或多模型并行时使用独立分支或 worktree，避免共用未提交工作区。先检查现有修改，保留与当前任务无关的工作。

```bash
git switch main
git pull --ff-only
git switch -c feat/institution-filter
```

开发期间保持改动集中，合并前同步最新 `main`。个人分支可 rebase；多人共用分支应协商后同步。禁止对 `main` 强推或重写已发布历史。确需重写个人分支时先确认没有他人新提交，再使用 `--force-with-lease`，不用裸 `--force`。

## 3. Commit 格式

格式为 `type(scope): 摘要`；`scope` 可省略，破坏兼容时在类型或作用域后加 `!`。

```text
feat(directory): 增加按机构层级筛选
fix(router): 修复详情返回后页码丢失
data(institutions): 更新经济事务机关职责
docs(repo): 完善本地提交流程
refactor(search): 整理检索索引构建
feat(router)!: 调整机构详情地址格式
```

| type | 用途 |
| --- | --- |
| `feat` | 新功能、可见界面能力 |
| `fix` | 缺陷修复，包括 UI 缺陷 |
| `data` | 源名录、职责、正式机构记录或关联数据 |
| `docs` | 文档与说明 |
| `style` | 仅格式、缩进等无行为变化；布局功能不用此类型 |
| `refactor` | 不改变外部行为的结构调整 |
| `test` | 检查或测试逻辑 |
| `build` | 构建和依赖配置 |
| `ci` | 工作流与协作检查 |
| `chore` | 仓库维护与其他杂项 |
| `perf` | 可证明的性能改善 |
| `revert` | 撤销已提交的改动 |

摘要可用中文，首行不超过 100 个 Unicode 字符，不写 `update`、`修改` 等没有对象的模糊说明。正文按需解释问题、方案、验证及影响；涉及地址、ID 或数据结构兼容性时提供旧新行为与迁移办法。破坏性修改使用 `!`，正文推荐写 `BREAKING CHANGE:` 说明。

一个提交围绕一个完整目标。源文档与它生成的正式数据应一起提交；不要为追求小提交把来源和输出拆成不可复现状态。重构、批量格式化和业务修改尽量拆开。

## 4. 文件与代码规则

- 文本 UTF-8，通常 LF；Windows `.bat` 使用 CRLF。遵循 `.editorconfig`、`.gitattributes`，不做无关整文件换行重写。
- 门户主体沿用当前原生 HTML/CSS/JavaScript 和 Python 标准库工具，不因单次需求自行迁移框架。配色库是已授权的局部 React 例外：只在 `src/colors/` 维护组件，通过 Vite 生成 `assets/colors-react.js` 与 `assets/colors-react.css`，并保留按需加载。新增依赖需说明必要性、替代方案、维护影响，并提交相应锁文件。
- CSS 优先使用现有主题变量；共用逻辑放到正式 `assets/`，不要把同一修复复制到三套独立应用。
- 保留现有 hash 路由、按需加载全量目录和当前页渲染策略。更改地址、ID、储存键时必须考虑旧链接及浏览器状态。
- 不仅按名称去重机构：不同上级下可能合法存在同名处室。机构识别与引用使用稳定 ID。
- 编写函数或组件时保留可读边界；不以与功能无关的大规模格式化掩盖关键差异。
- 不手工修改 `assets/directory.js`。精选数据的元数据例外及生成规则见[数据维护规范](docs/数据维护规范.md)。

## 5. 提交前检查与暂存

先查看差异，再暂存具体路径：

```bash
git status --short
git diff --stat
python tools/check_repository.py
git add index.html assets/app.js assets/site.css
git diff --cached --stat
git diff --cached --check
git diff --cached
git commit -m "feat(directory): 增加机构检索入口"
git push -u origin feat/institution-filter
```

以上暂存路径仅为示例，应按实际改动选择。生成数据变更必须暂存对应源文档、生成器规则或允许的精选元数据及两份生成输出。首次初始化审阅全部文件后可统一暂存。

`python tools/check_repository.py` 会核验文本与本地资源、Python/JavaScript 语法、主题、机构层级、配色数据及引用，并在临时目录重跑生成器验证输出一致性。修改配色库源码后先运行 `npm run build:colors`，CI 会重新构建并检查正式产物无差异。检查不会覆盖正式数据，也不等同于浏览器 UI 验证。

UI、路由或交互变更还需实际打开页面：检查四套主题、桌面与手机、长名称、无结果状态、机构详情、浏览器前进后退及滚动。性能改动说明数据规模与测量条件，不用虚构时延数字。

可选安装本地 hooks：`python tools/install_hooks.py`，仅写当前仓库配置。`commit-msg` 检查提交标题，`pre-commit` 检查暂存空白，`pre-push` 运行完整检查并阻止向现有远端 `main` 直接推送。首次空仓库初始化允许推送。普通 hook 可被绕过，不能代替服务端保护；CI 校验的是已提交快照。

## 6. Pull Request

PR 标题也使用 Commit 格式，便于 Squash 后直接形成主线提交。正文采用仓库模板，说明：

1. 具体问题及修改后的行为；涉及 UI 时附桌面与手机截图。
2. 范围及关键取舍；数据修改给出来源、数量变化和 ID/上级变更摘要。
3. 实际运行的检查及结果；未执行的检查明确说明，不勾选未完成项。
4. 兼容性、迁移与回退方式；对用户的操作影响。

未完成工作可先开 Draft。准备合并时保证差异完整、无冲突、CI 通过、讨论已处理。不要把尚未接入的数据伪装成正式机构，也不要让历史设计说明掩盖新名录变化。

GitHub Actions 检查 PR 标题和仓库内容；工作分支内可保留整理过程，主线以 Squash 后的有效提交为准。合并采用 **Squash merge**，合并后删除工作分支。

有独立协作者时由其他维护者审阅；仅有仓库所有者时完成并记录自检，不设无法满足的“必须由另一人批准”门槛。`CODEOWNERS` 标记责任人，不表示已经配置强制审核。

## 7. 主线、发布与回退

主线检查通过不等于已经上线。版本标签、GitHub Release 和网站部署是不同操作，需按具体任务执行，不能因为 push 自动发布网站。

发布规则见[版本与发布规范](docs/版本与发布规范.md)。回退使用 `git revert` 形成可追踪新提交；数据回退同时处理源文档、生成输出及必要的旧 ID 兼容。不要 reset 或强推已共享主线。

## 8. 例外与验收边界

紧急修复、初始化及仓库所有者明确授权的维护可按具体任务例外处理，但应记录原因、执行者、影响与验证。不得用长期 `--no-verify`、关闭 CI 或任意忽略失败代替修复。

分支保护配置与账户可用能力需要实际核验；文档和 `.github/branch-protection.json` 是管理规则及配置模板，文件入库本身不代表 GitHub 已启用保护。主线保护尚未可用时，维护者仍按 PR、检查通过、Squash 的流程操作，并明确记录实际状态。
