# GitHub 仓库管理

仓库：<https://github.com/hoshimiyatenka/tianhua-national-portal>。

初始化核验结果见[仓库状态](仓库状态.md)：仓库私有、CI 已成功；服务端分支保护当前受账户套餐限制，尚未启用。

## 管理目标

- 私有仓库，默认分支 `main`；保留 Issues，关闭暂未使用的 Wiki 与 Projects。
- 仅允许 Squash merge，合并后删除工作分支；Squash 标题取 PR 标题。
- `CI / repository-checks` 是工作流及任务名称；保护规则使用检查上下文 `repository-checks`。
- 主线保护要求 PR、检查通过、分支同步、线性历史和对话处理；禁止强推与删除。
- 单维护者不设置必须由其他人批准的门槛，批准数为 0；有协作者后再按实际分工调整。
- 代码责任人见 `.github/CODEOWNERS`。工作流使用固定提交 SHA，并只授予读取源码所需权限；不触发自动部署。

## 配置与实际状态

`.github/branch-protection.json` 是 GitHub 分支保护 API 的请求模板，**不是自动生效的配置文件**。需要有管理权限的账户在分支存在后执行：

```bash
gh api --method PUT repos/hoshimiyatenka/tianhua-national-portal/branches/main/protection --input .github/branch-protection.json
gh api repos/hoshimiyatenka/tianhua-national-portal/branches/main/protection
gh repo view hoshimiyatenka/tianhua-national-portal --json url,isPrivate,defaultBranchRef
```

GitHub 套餐及仓库可见性影响服务端保护的可用性，应以 API 返回或仓库 Settings 实际状态为准。若返回权限或套餐限制，不改变私有范围或购买套餐来绕过，记录限制并保留 PR、CI 与本地检查流程；这些流程不等同于服务端强制保护。

参考：[GitHub 分支保护说明](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)、[分支保护 API](https://docs.github.com/en/rest/branches/branch-protection)。

## 本地检查

`python tools/install_hooks.py` 仅为当前仓库设置 `core.hooksPath=.githooks`。hooks 不随 clone 自动安装；GitHub Actions 与本地 hooks 是两层检查。

推送已有远端 `main` 默认会被 `pre-push` 阻止。经当前任务明确授权的初始化维护或紧急修复，可临时设置 `PORTAL_ALLOW_MAIN_PUSH=1`，完成后立即取消，并在提交或工作记录中说明原因与验证；这只是本地例外，不会绕过 GitHub 分支保护。不要把变量写成长期配置。

## 工作流维护

CI 在向 `main` 推送、更新 PR 和手动触发时运行。PR 标题变更也会重新校验。检查包括数据生成复现、结构及引用、JavaScript/Python 语法与消息格式，不包含浏览器 UI 测试或自动部署。

升级工作流 action 时从官方仓库核对 release 与提交 SHA，在 `ci/` 分支更新固定 SHA 和旁注版本。不要因某次失败直接改为浮动标签、`pull_request_target` 执行 PR 代码，或添加无关写权限。

合并前核对 CI 的实际结论；工作流文件存在、任务已排队、API 能读取日志都不代表检查已经成功。失败时查看具体步骤，修复或说明真实阻塞原因。
