---
name: facet
description: Facet 能力参考、配置手册与工作流指南。用于解答 Facet 界面入口与快捷键、会话与上下文管理、右栏工具与远程/权限排障；配置或定制 Facet（MCP、.pi/prompts、系统提示词、自定义 skill、数据路径）；或在用户询问工作流时推荐内置 skill 与协作流程。
---

# Facet 指南与工作流路由

## 执行步骤

1. **按路由表读取命中小节**：根据问题分支，只读对应参考文件中的相关小节；涉及多个分支时各读对应一节。
2. **按执行角色拆分与执行**：
   - **用户侧（界面 / 手动触发）**：写明「区域 → 按钮/菜单名」（有快捷键时一并给出），或需用户显式输入的 `/skill:<名>`。
   - **Agent 侧（可直接执行）**：配置或定制 Facet（改 `.pi/mcp.json`、`.pi/prompts/`、查 `~/.facet/pi/`）直接动手完成；用户要求按选定工作流推进时，直接调用对应的自动 skill 与 `ask_user_question` 表单，仅在需用户界面操作或手动 `/skill:` 的节点提示配合。
3. **核对真值与前提**：本地路径一律以 `~/.facet/`（开发态 `~/.facet-dev/`）为准，覆盖 pi 默认的 `~/.pi/agent`；遇只读连接、Web 端、桌面专属或未上线能力时，直接写出前提与边界。

## 路由表

| 问题分支 | 目标文件与小节 |
| :--- | :--- |
| 界面骨架、响应式档位、快捷键 | [`references/capabilities.md`](references/capabilities.md) → 2. 界面骨架与快捷键 |
| 新建会话、`scratch`、分支与 Worktree、收起/归档/恢复、分叉 | [`references/capabilities.md`](references/capabilities.md) → 3. 会话与工作区 |
| 斜杠命令、`@`/右键引用、Diff 评论、用量环与 `/compact`、排队/插话 | [`references/capabilities.md`](references/capabilities.md) → 4. 输入区、命令与上下文 |
| 内置扩展、`tool-confirm`、MCP 配置/探测/OAuth、扩展/模板/Skill 不出现 | [`references/capabilities.md`](references/capabilities.md) → 5. 工具、扩展、MCP 与 Skills |
| 配置/定制 Facet（MCP、`.pi/prompts`、系统提示词、自定义 skill） | [`references/capabilities.md`](references/capabilities.md) → 5、9 节；[`references/workflows.md`](references/workflows.md) → 2.7 |
| 文件编辑冲突、变更 Diff、提交图谱、终端断线/分屏、浏览器、旁路问答 | [`references/capabilities.md`](references/capabilities.md) → 6. 右侧工作区工具 |
| 定时或事件触发自动化、前置检查、无人值守隔离 | [`references/capabilities.md`](references/capabilities.md) → 7. 自动化 |
| SSH 主机、远程 Facet 服务器配对、Web 端入口、权限档与置灰原因 | [`references/capabilities.md`](references/capabilities.md) → 8. 远程连接、多端与权限档 |
| 设置页、`APPEND_SYSTEM.md` / `AGENTS.md`、数据目录与备份、托盘退出 | [`references/capabilities.md`](references/capabilities.md) → 9. 设置页、数据目录与托盘退出 |
| 桌面端与 Web 端差异、模型无法代点的界面动作 | [`references/capabilities.md`](references/capabilities.md) → 10. 通用权限与能力边界 |
| 有哪些内置 skill、需手动 `/skill:` 的 skill、该选哪个 | [`references/workflows.md`](references/workflows.md) → 1. 内置 Skill 路由总表 |
| 用户询问或要求按工作流推进（新功能、交接、排障、评审、MCP、自动化、文档） | [`references/workflows.md`](references/workflows.md) → 2. 七条端到端高频工作流 |

## 完成标准

- 回答直接给出结论与可执行步骤，省去大段参考原文摘抄。
- 每个界面操作都写明「区域 → 按钮/菜单名」（有快捷键时一并给出）。
- 每个受限场景都写清对应前提或边界。
- 属 Agent 可直接完成的配置、检查或选定流程时，直接落地执行或给出明确执行选项；仅在用户主动询问或要求时才引入工作流推荐。
