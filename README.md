# facet-skill

Facet 随包分发的内置 pi skill。Facet 以子模块把本仓库挂在 `plugins/skills`，server 构建时整份拷进 `dist-server/skills`，会话启动时经 `additionalSkillPaths` 注入，不写入 pi 的 agent 目录；用户装的同名 skill 优先。

## Facet 指南

来源：本仓库原创（`sources.json` 中标为 `local`）。

| skill | 用途 | 触发 |
| :--- | :--- | :--- |
| `facet` | Facet 能力参考、界面操作与排障、内置工具与 23 个内置 skill 组合工作流指南 | 模型可调 |

## 文档类

来源 [`anthropics/skills`](https://github.com/anthropics/skills)（Apache License 2.0）。

| skill | 处理对象 | 外部命令与依赖 |
| :--- | :--- | :--- |
| `docx` | `.docx`、`.dotx`、`.doc`、`.odt` | npm `docx`；Python `defusedxml`、`lxml`；`pandoc`、`soffice`、`pdftoppm` |
| `pdf` | PDF（含可填表单） | Python `pypdf`、`pdfplumber`、`reportlab`、`pypdfium2`；`pdftoppm`、`qpdf` |
| `pptx` | `.pptx`、`.potx`、`.ppt`、`.odp` | npm `pptxgenjs`；Python `python-pptx`、`Pillow`、`defusedxml`、`lxml`；`soffice`、`pdftoppm` |
| `xlsx` | `.xlsx`、`.xlsm`、`.xltx`、`.csv`、`.tsv`、`.ods` | Python `openpyxl`、`pandas`、`markitdown`；`soffice` |

这四个相对上游删去了指向 Claude 自家 Docs 连接器与 artifact 类型的段落，依赖说明改成缺什么装什么，校验步骤补了缺 `soffice` / `pdftoppm` 时的降级说明，并补上 ODF 格式的输入输出规则。

## 工程与协作

来源 [`mattpocock/skills`](https://github.com/mattpocock/skills)（MIT License），均为上游原件。

| skill | 用途 | 触发 |
| :--- | :--- | :--- |
| `grilling` | 按设计树分轮追问计划、决策与想法，事实自己查，决策交给用户 | 模型可调 |
| `code-review` | 从指定基点起沿标准与规格两轴并行评审改动 | 模型可调 |
| `codebase-design` | 深模块（deep module）的设计词汇与加深模块的方案 | 模型可调 |
| `improve-codebase-architecture` | 扫仓库找深模块机会，出 HTML 报告后逐项追问 | 仅手动 |
| `domain-modeling` | 维护项目术语表 `GLOSSARY.md` 与 ADR | 模型可调 |
| `grill-with-docs` | 追问同时把 ADR 与术语表写下来 | 仅手动 |
| `diagnosing-bugs` | 难查的缺陷与性能回归的诊断循环 | 模型可调 |
| `tdd` | 红-绿-重构的测试先行流程 | 模型可调 |
| `prototype` | 一次性原型，验证状态模型、逻辑或界面观感 | 模型可调 |
| `research` | 查一手来源，把结论写成仓库里的 Markdown | 模型可调 |
| `retro` | 对一段编码会话做回顾 | 仅手动 |
| `handoff` | 把当前会话压成交接文档，供下一个 agent 接手 | 仅手动 |
| `software-factory` | 设计软件工厂时共用的任务与外部服务词汇 | 仅手动 |
| `perfect-docs` | 文档站的目标形态：组织、归属、示例与交叉链接 | 模型可调 |
| `writing-for-agents` | 写给 agent 读的文档（skill、`AGENTS.md`、指针文档）的写法 | 模型可调 |
| `wait-what` | 上一条没讲清时换一种说法重讲 | 仅手动 |
| `wizard` | 生成交互式 bash 向导，带人做人才能做的步骤 | 模型可调 |
| `scaffold-exercises` | 生成带章节、题目、解答与讲解的练习目录 | 模型可调 |

另有一个前端类 skill：`modern-web-guidance`（来源 npm 包 [`modern-web-guidance`](https://www.npmjs.com/package/modern-web-guidance)，上游仓库 [`GoogleChrome/modern-web-guidance-src`](https://github.com/GoogleChrome/modern-web-guidance-src)，Apache License 2.0），按 `SKILL.md` 与 `guides/` 两处收录，运行时它用 `npx modern-web-guidance` 检索 Web 平台规范，软件包里另外的生成数据没有带进来。

部分 skill 内部会调用同仓库的其他 skill：`retro` 调 `writing-for-agents`，`grill-with-docs` 调 `grilling` 与 `domain-modeling`，`improve-codebase-architecture` 调 `codebase-design`；`handoff` 会在文档里列出建议的 skill。

每个 skill 目录里是 `SKILL.md`、上游许可原文与技能自带的模板与脚本。更新上游、合并改写、收录新 skill 的流程见 [AGENTS.md](./AGENTS.md)。
