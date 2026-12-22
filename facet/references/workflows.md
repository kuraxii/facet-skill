# Facet 高频工作流与内置 Skill 路由

## 1. 内置 Skill 路由总表

### 仅手动触发的 6 个 Skill（`disable-model-invocation: true`）

这 6 个 skill 的描述不会进入模型上下文，模型无法自动调用，需由用户在输入框显式输入 `/skill:<名字>`（可从 `/` 菜单选取）：

| 命令 | 适用时机 | 产出 / 作用 |
| :--- | :--- | :--- |
| `/skill:handoff` | 长会话接近窗口上限、准备开新会话或移交其他 Agent | 结构化交接摘要 |
| `/skill:retro` | 一段开发或排障会话收尾 | 复盘踩坑并沉淀规则到 `AGENTS.md` 或自定义 skill |
| `/skill:wait-what` | 上一条解释没听清、过于抽象 | 换一种表达方式重讲 |
| `/skill:grill-with-docs` | 启动重要设计/需求讨论 | 分轮追问决策，同步产出 ADR 与术语表 |
| `/skill:improve-codebase-architecture` | 系统梳理仓库模块边界 | 扫描深模块机会，生成 HTML 报告后逐项讨论 |
| `/skill:software-factory` | 规划自动化研发流水线与外部服务衔接 | 统一任务、runner、工单与可观测性术语 |

### 可自动触发的 17 个 Skill（亦可 `/skill:<名字>` 手动点名）

| 分组 | Skill | 适用场景 |
| :--- | :--- | :--- |
| **需求与设计** | `grilling` | 压测计划、决策与方案（事实自查，决策问用户） |
| | `codebase-design` | 设计或改进模块接口、识别深模块切口 |
| | `domain-modeling` | 维护术语表 `GLOSSARY.md` 与 ADR |
| | `prototype` | 一次性原型，验证状态模型或界面观感 |
| | `research` | 查一手来源并沉淀为仓库 Markdown |
| **实现与排查** | `tdd` | 红-绿-重构测试先行与集成测试 |
| | `diagnosing-bugs` | 难查 Bug 与性能回归定位循环 |
| | `code-review` | 从指定基点按「标准 + 规格」双轴并行评审 |
| | `modern-web-guidance` | HTML/CSS/前端交互最佳实践（弹窗、表格、暗色模式、动画、无障碍等） |
| **文档与协作** | `perfect-docs` | 新建、重构或审计文档站结构与交叉链接 |
| | `writing-for-agents` | 编写或打磨给 Agent 读的文档（skill、`AGENTS.md`、指针文档） |
| | `wizard` | 为必须人工完成的步骤（云资源、密钥、后台操作、迁移）生成交互式 bash 向导 |
| | `scaffold-exercises` | 搭带章节、题目、解答与讲解的练习目录 |
| **办公文件** | `docx` / `pdf` / `pptx` / `xlsx` | 分别处理 Word/`.odt`、PDF（含表单/OCR）、PPT/`.odp`、表格/`.ods`/`.csv` |

联动关系：`retro` 常调 `writing-for-agents`，`grill-with-docs` 调 `grilling` 与 `domain-modeling`，`improve-codebase-architecture` 调 `codebase-design`。

## 2. 七条端到端高频工作流

协作约定：仅在用户主动询问工作流时给出推荐；用户确认按某条工作流推进时，Agent 直接衔接其中的自动 skill 与 `ask_user_question` 表单，并在标明「用户操作 / 手动 `/skill:`」的节点提示用户配合。

### 2.1 新功能与复杂改造

1. **用户操作**：`+ 新建会话` 选项目后，在分支菜单开启托管 **Worktree** 隔离改动。
2. **Agent 执行 / 协作**：调用 `grilling`（想顺手留 ADR / 术语表则提示用户输入手动 **`/skill:grill-with-docs`**），配合 `ask_user_question` 表单对齐决策。
3. **Agent 执行**：逻辑未定先走 `prototype`；前端改动结合 `modern-web-guidance`；正式实现用 `tdd` 红-绿-重构。
4. **用户操作**：打开右栏 **变更（`Mod+Shift+G`）** 审阅 Diff，选行添加**行内评论芯片**批量回流修改。
5. **收尾**：Agent 跑 `code-review` 双轴评审；需沉淀规则时提示用户输入手动 **`/skill:retro`**。

### 2.2 长会话治理、分叉与交接

1. **用户操作**：看输入区**用量环**明细，掌握工具、MCP 与对话占比。
2. **用户操作**：顺手查细节开右栏 **旁路问答（`Mod+Shift+A`）** 隔离支线。
3. **用户操作**：尝试备选思路时，在历史轮次点 **从这一轮往后继续** 分叉。
4. **用户操作**：窗口接近上限时二选一——继续同一任务输 **`/compact`** 就地压缩；换阶段或换新会话输手动 **`/skill:handoff`** 生成交接摘要后新开会话。

### 2.3 疑难 Bug 与回归排查

1. **用户操作**：在右栏 **终端（`` Mod+` ``）** 复现问题（跨主机项目可直接在终端栏 `+` 切远端主机分屏对比日志）。
2. **用户操作**：选中报错输出 → **右键「引用」** 挂成引文芯片发进输入区。
3. **Agent 执行**：配合 `diagnosing-bugs` 做定位闭环；需系统调研一手来源时调用 `research`；对照文档或预览时提示用户开桌面端 **浏览器（`Mod+Shift+B`）**。

### 2.4 代码审查与架构加深

1. **分支 / PR 评审**：用户可在右栏 **提交图谱（`Mod+Shift+H`）** 确认基点；Agent 跑 `code-review` 双轴并行核对。
2. **模块整理**：提示用户输入手动 **`/skill:improve-codebase-architecture`** 生成报告逐项讨论；Agent 可直接配合 `domain-modeling` 同步 `GLOSSARY.md` 与 ADR。

### 2.5 MCP 工具接入与上下文省流

1. **用户操作**：在 **设置 → 主机 → MCP** 配置或导入服务器，点「探测」验证工具与资源（HTTP 走 OAuth 授权）；**Agent 亦可直接读写** `<项目>/.pi/mcp.json` 或 `~/.facet/pi/mcp.json` 的非敏感配置。
2. **省流策略**：保持缺省 `exposure: codemode` 以脚本按需调用、节省上下文；对高频直调工具，Agent 可在 `<项目>/.pi/mcp.json` 用轻量化覆写单改 `toolExposure` / `enabled`。
3. **用户操作**：带破坏性标记的工具调用触发 `tool-confirm` 弹窗时，由用户把关确认。

### 2.6 无人值守自动化巡检

1. **用户操作**：左侧栏底部 **自动化** 新建任务，按需求选定时日程或本地事件触发，并配置 `precheckCommand` 做前置门控（命中条件再启动模型以节省 token）。
2. **协作要点**：涉及写代码的任务开启独立 **Worktree**；Agent 协助起草提示词时按无交互、无破坏性工具前提编排只读分析或安全检查；运行后由用户从运行历史直达对应会话复查。

### 2.7 办公文档处理与团队定制沉淀

- **办公文档**：用户通过 `@`、拖拽或 `+` 菜单传入文档，Agent 由 `docx` / `pdf` / `pptx` / `xlsx` 自动接管。
- **按复用范围分层沉淀**（除设置页操作外，Agent 均可直接落地文件）：
  - 高频单段指令 → `<项目>/.pi/prompts/<名>.md` 或 `~/.facet/pi/prompts/`（用户用 `/` 调用）。
  - 长期全局/项目约束 → 项目 `AGENTS.md`，或在 **设置 → 主机 → 指令** 编辑全局 `AGENTS.md` / `APPEND_SYSTEM.md`。
  - 多步可复用流程 → Agent 配合 `writing-for-agents` 写成自定义 skill 放入 `.pi/skills/` 或 `~/.facet/pi/skills/`（同名优先于内置）。
  - 必须人工执行的运维/控制台步骤 → Agent 用 `wizard` 生成交互式 bash 向导。
