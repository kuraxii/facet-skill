# Facet 工作流与内置 Skill 路由

## 1. 内置 Skill 路由总表

### 仅手动触发的 6 个 Skill（`disable-model-invocation: true`）

这 6 个 skill 的描述不会进入模型上下文，模型无法自动调用，需由用户显式输入 `/skill:<名字>`：

| 命令 | 适用时机 | 产出 / 作用 |
| :--- | :--- | :--- |
| `/skill:handoff` | 长会话接近窗口上限、准备换新会话或移交其他 Agent | 结构化交接摘要 |
| `/skill:retro` | 开发或排障会话收尾 | 复盘踩坑并沉淀规则到 `AGENTS.md` 或自定义 skill |
| `/skill:wait-what` | 上一条解释过于抽象或未讲清 | 换一种表达方式重讲 |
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

协作约定：仅在用户主动询问工作流时给出推荐；用户确认按某条工作流推进时，Agent 直接衔接其中的自动 skill 与 `ask_user_question` 表单，并在标明「用户动作 / 手动 `/skill:`」的节点提示配合。

### 2.1 新功能与复杂改造

1. **隔离**：新建托管 Worktree 会话隔离改动（用户动作）。
2. **对齐**：Agent 调用 `grilling`（想顺手留 ADR / 术语表则提示手动 `/skill:grill-with-docs`），配合 `ask_user_question` 表单拍板关键决策。
3. **验证与实现**：逻辑未定先走 `prototype`；前端改动结合 `modern-web-guidance`；正式实现走 `tdd`。
4. **审查回流**：用户通过 Diff 行内评论芯片批量回流修改意见（用户动作）。
5. **收尾**：Agent 跑 `code-review` 双轴评审；需沉淀规则时提示手动 `/skill:retro`。

### 2.2 长会话治理、分叉与交接

1. **控水位**：按需查看上下文明细，区分工具/MCP 与对话占比（用户动作）。
2. **隔支线**：临时查细节走旁路问答内存快照（用户动作，不污染主线）。
3. **试备选**：在历史轮次分叉新会话保留原分支（用户动作）。
4. **满窗二选一**：继续同一任务走 `/compact` 就地压缩；换阶段或新会话走手动 `/skill:handoff` 生成交接摘要（用户动作）。

### 2.3 疑难 Bug 与回归排查

1. **复现与取证**：用户提供复现结果或通过终端选区引用传入报错输出（用户动作）。
2. **定位闭环**：Agent 走 `diagnosing-bugs`；需查一手外部资料时走 `research`。

### 2.4 代码审查与架构加深

1. **分支 / PR 评审**：确定基点后，Agent 跑 `code-review` 双轴并行核对。
2. **模块整理**：提示手动 `/skill:improve-codebase-architecture` 生成报告逐项讨论；Agent 可配合 `domain-modeling` 同步 `GLOSSARY.md` 与 ADR。

### 2.5 MCP 工具接入与上下文省流

1. **接入**：Agent 可直接读写 `<项目>/.pi/mcp.json` 或 `~/.facet/pi/mcp.json` 的非敏感配置；HTTP OAuth 授权与探测由用户完成（用户动作）。
2. **省流**：保持缺省 `exposure: codemode` 以脚本按需调用；高频直调工具在 `<项目>/.pi/mcp.json` 用轻量化覆写单改 `toolExposure` / `enabled`。
3. **守门**：带破坏性标记的工具调用触发 `tool-confirm` 时由用户把关（用户动作）。

### 2.6 无人值守自动化巡检

1. **触发与门控**：选定时日程或本地事件触发，配置 `precheckCommand` 未命中即跳过以节省 token（用户动作）。
2. **提示词编排**：写代码任务配独立 Worktree；Agent 起草提示词时遵循无交互、无破坏性工具的隔离前提，编排只读分析或安全检查。

### 2.7 办公文档处理与团队定制沉淀

- **办公文档**：传入文档后由 `docx` / `pdf` / `pptx` / `xlsx` 自动接管。
- **分层沉淀**（除 OAuth 与受控设置外，Agent 均可直接落地文件）：
  - 高频单段指令 → `<项目>/.pi/prompts/<名>.md` 或 `~/.facet/pi/prompts/`。
  - 长期全局/项目约束 → 项目 `AGENTS.md` / `.pi/APPEND_SYSTEM.md` 或全局 `~/.facet/pi/AGENTS.md` / `APPEND_SYSTEM.md`。
  - 多步可复用流程 → Agent 配合 `writing-for-agents` 写入 `.pi/skills/` 或 `~/.facet/pi/skills/`（同名优先于内置）。
  - 必须人工执行的运维/控制台步骤 → Agent 用 `wizard` 生成交互式 bash 向导。
