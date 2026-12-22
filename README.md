# facet-skill

Facet 随包分发的内置 pi skill。Facet 以子模块把本仓库挂在 `plugins/skills`，server 构建时整份拷进 `dist-server/skills`，会话启动时经 `additionalSkillPaths` 注入，不写入 pi 的 agent 目录；用户装的同名 skill 优先。

| skill | 来源 | 处理对象 | 外部命令与依赖 |
| :--- | :--- | :--- | :--- |
| `docx` | [`anthropics/skills`](https://github.com/anthropics/skills)（Apache 2.0） | `.docx`、`.dotx`、`.doc`、`.odt` | npm `docx`；Python `defusedxml`、`lxml`；`pandoc`、`soffice`、`pdftoppm` |
| `pdf` | 同上 | PDF（含可填表单） | Python `pypdf`、`pdfplumber`、`reportlab`、`pypdfium2`；`pdftoppm`、`qpdf` |
| `pptx` | 同上 | `.pptx`、`.potx`、`.ppt`、`.odp` | npm `pptxgenjs`；Python `python-pptx`、`Pillow`、`defusedxml`、`lxml`；`soffice`、`pdftoppm` |
| `xlsx` | 同上 | `.xlsx`、`.xlsm`、`.xltx`、`.csv`、`.tsv`、`.ods` | Python `openpyxl`、`pandas`、`markitdown`；`soffice` |
| `grilling` | [`mattpocock/skills`](https://github.com/mattpocock/skills)（MIT） | 计划、决策与想法（纯提示词） | — |

四个文档类 skill 相对上游删去了指向 Claude 自家 Docs 连接器与 artifact 类型的段落，依赖说明改成缺什么装什么，校验步骤补了缺 `soffice` / `pdftoppm` 时的降级说明，并补上 ODF 格式的输入输出规则。

每个 skill 目录里只有 `SKILL.md`、许可原文与技能自带脚本。更新上游、合并改写、收录新 skill 的流程见 [AGENTS.md](./AGENTS.md)。
