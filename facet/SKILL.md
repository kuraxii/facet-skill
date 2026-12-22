---
name: facet
description: Facet 桌面与 Web 工作区的使用指南与工作流路由。涉及以下场景时使用：询问 Facet 界面分区、按钮或快捷键在哪；会话新建、Worktree、收起/归档恢复或分叉；上下文用量环、压缩（/compact）或交接；内置工具、MCP、扩展、提示词模板或内置 skill（含手动 /skill:）怎么用与排查；右栏文件、变更、提交图谱、终端、浏览器或旁路问答；自动化定时与事件任务；SSH 主机、远程配对、Web 端与权限只读；设置项、系统提示词（APPEND_SYSTEM.md / AGENTS.md）与数据目录；或请教在 Facet 里高效完成研发、评审、排查、办公文档处理的工作流。纯编码实现任务不触发。
---

# Facet 使用指南与工作流路由

帮助使用者快速找到 Facet 的界面入口、排清常见问题，并把 Facet 的界面原语、内置扩展与内置 skill 串成顺手的工作流。

## 何时使用

- 用户在问 Facet 自身怎么用、入口在哪、为什么不生效、或配置与数据放在哪。
- 用户想把手头的研发、评审、排查、巡检或文档任务放进 Facet 里高效完成，需要工具或内置 skill 选型建议。
- 纯编码实现、调试仓库业务代码且未涉及 Facet 用法或工作流选型时，跳过本 skill，直接完成任务。

## 按需查阅参考（单层引用）

回答前先按问题类型读取对应参考文档的所需小节，不要一次把两份文档全塞进上下文：

- **界面入口、按钮/菜单/快捷键、配置与数据路径、MCP/终端/SSH/权限排障、能力边界** → 读 [`references/capabilities.md`](references/capabilities.md) 对应小节。
- **场景工作流、23 个内置 skill 选型（含 6 个需手动输入 `/skill:` 的 skill）、GUI 原语与工具配合** → 读 [`references/workflows.md`](references/workflows.md) 对应小节。

## 回答规范

1. **先查再答，不贴原文**：读完对应参考小节后，直接给出面向当前问题的结论与操作步骤，不要大段粘贴参考文档。
2. **定位到具体入口**：指引界面操作时同时写出「区域 → 按钮/菜单名」与快捷键（若有），例如：`右侧栏 → 旁路问答（Ctrl+Shift+A / ⌘⇧A）`。
3. **分清谁来做**：
   - **需用户在界面完成**：切换设置项、完成浏览器 OAuth 授权、点历史轮次分叉、收起/归档/恢复会话、配置 SSH 或粘贴配对链接、点击破坏性工具确认弹窗。
   - **Agent 可直接代办**：读写项目 `.pi/prompts/*.md` 或 `.pi/mcp.json`、检查 `~/.facet/pi/` 配置文件与日志、生成交接摘要或评审报告、编写自定义 skill（同名覆盖内置）。
4. **讲清限制**：涉及只读连接、Web 端设置只读、桌面专属能力（如内嵌浏览器、系统托盘）、SSH 同构安装约束或未上线能力（如浏览器元素拾取）时，直接点明边界。
5. **路径给真值**：涉及本机目录时给出实际路径——正式版 `~/.facet/`，开发态 `~/.facet-dev/`；不要沿用旧文档里的 `~/.pi/agent`。

## 常见问题路由索引

| 用户问题 / 意图 | 参考文档与小节 |
| :--- | :--- |
| 界面分区、按钮或快捷键在哪 | `references/capabilities.md` → 2. 界面分区与快捷键 |
| 新建会话、无项目、分支与 Worktree、收起/归档/恢复、分叉 | `references/capabilities.md` → 3. 会话与工作区 |
| 斜杠命令、`/` 模板、`@` 文件引用、右键引用、Diff 评论、用量环与 `/compact`、排队/插话 | `references/capabilities.md` → 4. 输入区、命令与上下文 |
| 技能或命令不出现、内置扩展、`tool-confirm` 拦截、MCP 连不上/OAuth | `references/capabilities.md` → 5. 工具、扩展、MCP 与 Skills |
| 文件编辑冲突、变更 Diff、提交图谱、终端断线/分屏、内嵌浏览器 | `references/capabilities.md` → 6. 右侧工作区工具 |
| 右栏旁路问答怎么开、为什么从空状态开始、为什么 ACP 不能用 | `references/capabilities.md` → 6. 右侧工作区工具（旁路问答） |
| 定时或事件触发自动化、前置检查、为什么没有弹窗确认 | `references/capabilities.md` → 7. 自动化 |
| 连 SSH 主机、远程 Facet 服务器配对、Web 端入口、为什么按钮灰/设置只读 | `references/capabilities.md` → 8. 远程连接、多端与权限档 |
| 设置搜索、改 `APPEND_SYSTEM.md` / `AGENTS.md`、数据目录与备份、托盘与「退出 Facet」 | `references/capabilities.md` → 9. 设置页、数据目录与托盘退出 |
| 哪些操作桌面专属、哪些能力尚未上线或模型不能代点 | `references/capabilities.md` → 10. 已知边界 |
| 有哪些内置 skill、手动 `/skill:` 有哪些、该用哪个 | `references/workflows.md` → 1. 内置 Skill 路由总表 |
| 新功能开发、长会话交接、Bug 排查、评审重构、MCP 省 token、自动化巡检、办公文档与定制沉淀 | `references/workflows.md` → 2. 七条 Facet 端到端高频工作流 |
| 没听懂上一条、人工运维卡住、会话跑偏 | `references/workflows.md` → 3. 卡壳快捷逃生通道 |
