# Facet 运行机制与配置参考

## 1. 目录契约与数据迁移

- **正式版与开发态隔离**：正式版根目录 `~/.facet/`，开发态 `~/.facet-dev/`，分别由 `FACET_HOME` 与 `FACET_DEV_HOME` 覆盖。开发态不继承 `FACET_HOME` / `PI_CODING_AGENT_DIR`，避免污染正式目录。
- **关键子目录与落盘文件**：

| 目录 | 存放内容 |
| :--- | :--- |
| `~/.facet/pi/` | `auth.json`、`models.json`、`settings.json`、`mcp.json`、`mcp-auth.json`、`APPEND_SYSTEM.md`、`AGENTS.md`、`sessions/`、`session.db`（及 `-wal`/`-shm`）、用户 `extensions/`、`prompts/`、`skills/` |
| `~/.facet/host/` | `host.json`、`terminals.json`、`audit.log`、`automations.db`、日志与发现文件 |
| `~/.facet/config/` | `settings.json`、`remote-access.json`、`acp-agents.json` |
| `~/.facet/acp/` | 外部 ACP 会话索引与探针 |
| `~/.facet/scratch/` | 无项目会话的临时工作目录 |
| `~/.facet/worktrees/` | 托管 Git Worktree 目录 |
| 远端 `~/.facet-server/` | SSH 自动安装的远端 server（开发态 `~/.facet-server-dev/`，含 `bin/<buildId>/`、`data/`、`run/`） |

- **WAL 备份契约**：`session.db` 为 SQLite WAL 模式，备份或迁移必须把 `session.db`、`session.db-wal`、`session.db-shm` **成套复制**，单拷主文件会丢失置顶、收起、归档等最近写入状态。
- **主机退出语义**：由桌面拉起的本机主机随「退出 Facet」优雅停止；外部接入的独立主机仅断开连接、保持后台运行。

## 2. 会话、上下文与旁路机制

- **后端差异**：默认内置 **Pi** Agent；外部 **ACP** 后端（如 Antigravity）按自身能力支持会话与 MCP 透传，不支持旁路问答。
- **工作区隔离**：无项目会话落入 `~/.facet/scratch/`；Git 仓库支持切分支或托管 Worktree（`~/.facet/worktrees/`）。
- **三级生命周期优先级**：
  - **归档（`archived`）** 优先级最高，写入后清掉置顶与收起标记；可手动触发，或「已收起」超过保留天数后自动触发。
  - **置顶（`pinned`）** 钉在活跃区，超期仍保持活跃不自动归档。
  - **已收起（`settled`）** 仅由手动标记进入。
- **分叉边界**：历史轮次可分叉出新会话且不影响原会话；**只读连接与旁路问答不可分叉**。
- **命令匹配与执行**：`/` 候选优先匹配命令名，无命中再搜说明；`/compact` 就地触发压缩不发给模型，扩展命令、`.pi/prompts/*.md` 与 `skill:<名字>` 由 pi 展开或分发。
- **结构化上下文引用（已上线四类）**：`@` 文件引用（支持 `@../`）、图片/文件附件、选区引用（对话消息 / 文件预览 / 终端输出）、Diff 行内评论。内嵌浏览器当前**不支持元素拾取**。
- **用量与压缩**：**70%** 起提醒、**> 90%** 危险；明细含分类 token（系统、工具定义、MCP、Skills、对话等）与压缩次数；运行中或压缩中不可手动触发，自动压缩可在模型设置中开关。
- **旁路问答（内存会话）**：取主会话 `buildContextEntries()` 静态快照（**剔除压缩前历史**），按 `inheritFrom.leafId` 显示水位起步，与主会话互不回写。全程内存运行，不写 `session.db`、不进侧栏；一主会话最多一实例且多端共享，关闭标签即销毁。仅支持 Pi 会话，不支持 ACP、分叉与重试。

## 3. 扩展、MCP 与 Skills 机制

### 内置扩展与覆盖优先级

| 扩展 | 作用与优先级 |
| :--- | :--- |
| `ask-user-question` | 结构化提问表单（`askForm`）；**内置优先**，覆盖同名用户扩展 |
| `mcp` | 按会话加载并监控全局与项目级 MCP 服务器运行态 |
| `codemode` | QuickJS 沙箱脚本；MCP 工具缺省暴露给脚本时自动启用，节省上下文 token |
| `tool-search` | 按需检索工具定义 |
| `tool-confirm` | 对带 `destructiveHint` 且非只读的工具调用强制确认；拒绝或无确认界面时直接拦截 |

### MCP 配置契约与排障

- **作用域与覆盖**：全局 `~/.facet/pi/mcp.json`；项目 `<项目>/.pi/mcp.json`（**直接生效，无项目信任门禁**）。项目层既可写完整定义，也可对全局同名服务器做轻量化覆写（仅允许 `enabled`、`exposure`、`toolExposure`）；`auth` 字段仅限全局 `mcp.json`。
- **暴露策略（`exposure`）**：缺省 `codemode`（经脚本调用省 token）；高频单工具可在 `toolExposure` 里按名字或通配符覆盖。
- **HTTP OAuth 与导入**：支持兼容 `{ mcpServers }` / `{ servers }` / 裸对象的 JSON 批量导入；OAuth 支持本地回环自动回调或手动粘贴重定向 URL（可取消与登出，凭据存 `~/.facet/pi/mcp-auth.json`）。
- **ACP 透传**：按后端 `mcpCapabilities.http` 透传启用的 stdio / HTTP 服务器，跳过禁用与 `hidden` 项。
- **常见故障定位**：
  - `needs_auth`：重走 OAuth 或核查 `Authorization` 头与 `${ENV_VAR}`。
  - `mcp.json` 报错：核查 JSON 语法、字段约束及命名空间冲突。

### 扩展、模板与 Skill 发现路径

- **全局**：`~/.facet/pi/{extensions,prompts,skills}/`（开发态为 `~/.facet-dev/pi/`）。
- **项目**：`<项目>/.pi/{extensions,prompts,skills}/`。
- **优先级与排障**：内置 skill 随包注入，**用户同名 skill 优先于内置**。新增项未出现时，先排查是否误放进旧的 `~/.pi/agent/`，再新建或重启会话重载。

## 4. 终端与自动化机制

- **终端**：运行在主机侧独立 pty 子进程，输出突发或 shell 崩溃不波及推理会话；支持跨主机与多端同看，切标签/会话不终止进程（仅显式关闭终端实例才终止）。主机重启后原登记终端标为已结束；原生模块缺失时自动隐藏入口。回滚行数范围 `500–50000`。
- **文件编辑冲突**：写入前比对磁盘 revision，外部修改过时拒绝覆盖。
- **自动化触发与存储**：数据存 `~/.facet/host/automations.db`。支持定时（Cron / RRULE）与本地轮询事件（`git-commit`、`file-change`、`command-failed`）；重启后首次观察仅建基线不触发，`command-failed` 为「成功 → 失败」边沿触发。可选 `precheckCommand` 前置门控（未通过直接跳过不调模型）、复用会话与独立 Worktree。
- **无人值守隔离**：自动化会话自动跳过 `tool-confirm`，剔除 `ask_user_question` 及带破坏性注解的工具，所有交互请求立即取消。

## 5. 远程接入、权限档与提示词优先级

- **SSH 直连**：复用 `~/.ssh/config`、`ssh-agent` 与 `~/.ssh` 私钥（无密钥时询问密码，仅驻内存不落盘）。通过 streamlocal 直连远端 `~/.facet-server/` socket，两端零开端口；自动探测并上传安装/升级同版本 server 产物。**两个硬约束**：远端平台/架构须与本机产物一致；检测到远端运行同级 Facet 桌面端时拒连（改用下方配对直连）。
- **远程配对直连**：宿主机默认端口 `6767`，配置存 `~/.facet/config/remote-access.json`（权限 `0600`），仅落盘设备 Token 的 SHA-256 哈希；一次性 `facet://` 配对码驻留内存、5 分钟过期、重启失效；吊销设备即时踢线。
- **Web 端启用**：环境变量 `FACET_WEB_PORT`、`FACET_WEB_ROOT`（与 `FACET_TOKEN`）；令牌存入浏览器 localStorage。
- **权限档与审计**：本机与 SSH 通道默认 `admin`；远程/Web 入口受 `FACET_REMOTE_PERMISSION` 收窄，缺省 `view`（只读），设为 `operate` 才放行写操作；远程写操作记入 `~/.facet/host/audit.log`。
- **运行态发送阻断的 5 类原因**：只读档（`view`）、会话初始化中、压缩或停止中、存在未作答的扩展交互表单、当前模型提供方未配置凭证。Web 端凭证与主机管理设置强制只读。
- **系统提示词优先级**：项目 `<项目>/.pi/APPEND_SYSTEM.md` 优先于用户级 `~/.facet/pi/APPEND_SYSTEM.md`；全局 `AGENTS.md` 位于 `~/.facet/pi/AGENTS.md`（若本机存在 `~/.pi` 可同步）。

## 6. 硬边界

| 能力 | 桌面端 | Web 端 |
| :--- | :--- | :--- |
| 内嵌浏览器页面视图 | 支持（无元素拾取） | 仅地址栏，无页面视图 |
| 系统托盘 / 原生目录选择器 | 支持 | 无 |
| 凭证、提供方与主机管理设置 | 支持（`admin`） | 只读 |
| 远程写操作 | 本机/SSH 默认 `admin` | 缺省 `view`，需 `FACET_REMOTE_PERMISSION=operate` |

**Agent 无法代办的硬操作**：OAuth 浏览器授权、破坏性工具弹窗确认、SSH 登录密码、以及归档/分叉/收起/恢复等宿主管控动作，需由用户本人完成。
