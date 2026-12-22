---
name: facet
description: Facet 运行机制、配置定制、排障与工作流指南。用于配置或定制 Facet（MCP、扩展、.pi/prompts、系统提示词、自定义 skill、~/.facet 数据目录与迁移）；排查会话/压缩/旁路问答、自动化隔离、SSH/远程配对/Web 权限只读等问题；或在用户询问工作流时推荐内置 skill 与协作流程。
---

# Facet 运行机制与工作流指南

## 执行步骤

1. **按路由表读取命中小节**：根据问题分支，只读对应参考文件中的相关小节；涉及多个分支时各读对应一节。
2. **按角色拆分与执行**：
   - **Agent 侧（可直接执行）**：配置或定制 Facet（读写 `.pi/mcp.json`、`.pi/prompts/`、检查 `~/.facet/pi/` 等）直接落地；用户要求按选定工作流推进时，直接调用对应的自动 skill 与 `ask_user_question` 表单。
   - **用户侧（需外部介入）**：遇浏览器授权、权限切换、破坏性确认、宿主管控或手动 `/skill:<名>` 时，直接说明前提与对应命令。
3. **核对真值与边界**：本地路径一律以 `~/.facet/`（开发态 `~/.facet-dev/`）为准，覆盖 pi 默认的 `~/.pi/agent`；遇只读连接、Web 端、桌面专属或未上线能力时直接写出限制。

## 路由表

| 问题分支 | 目标文件与小节 |
| :--- | :--- |
| 数据目录、开发/正式隔离、`session.db` 备份迁移、主机退出行为 | [`references/capabilities.md`](references/capabilities.md) → 1. 目录契约与数据迁移 |
| Pi 与 ACP 差异、Worktree、生命周期优先级、分叉边界、`/` 与上下文引用、压缩、旁路问答 | [`references/capabilities.md`](references/capabilities.md) → 2. 会话、上下文与旁路机制 |
| 内置扩展优先级、MCP 配置/覆写/OAuth/ACP 透传与排障、扩展/模板/Skill 发现路径 | [`references/capabilities.md`](references/capabilities.md) → 3. 扩展、MCP 与 Skills 机制 |
| 终端 pty 隔离与重启语义、文件 revision 冲突、自动化触发与无人值守隔离 | [`references/capabilities.md`](references/capabilities.md) → 4. 终端与自动化机制 |
| SSH 自动安装与互斥、远程配对、Web 变量、权限档与阻断原因、提示词优先级 | [`references/capabilities.md`](references/capabilities.md) → 5. 远程接入、权限档与提示词优先级 |
| 桌面端与 Web 端差异、Agent 无法代办的硬操作 | [`references/capabilities.md`](references/capabilities.md) → 6. 硬边界 |
| 有哪些内置 skill、需手动 `/skill:` 的 skill、该选哪个 | [`references/workflows.md`](references/workflows.md) → 1. 内置 Skill 路由总表 |
| 用户询问或要求按工作流推进 | [`references/workflows.md`](references/workflows.md) → 2. 七条端到端高频工作流 |

## 完成标准

- 回答直接给出机制原因、真值路径、配置结论或可执行步骤，省去大段参考原文摘抄。
- 每个受限或失败场景都写清对应前提、覆盖规则或边界。
- 属 Agent 可直接完成的配置、检查或选定流程时，直接落地执行或给出明确执行选项；仅在用户主动询问或要求时才引入工作流推荐。
