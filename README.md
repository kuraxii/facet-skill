# facet-skill

[Facet](https://github.com/kuraxii/facet) 随包分发的内置 pi skill。facet 通过 git submodule 把本仓库挂在 `plugins/skills`，server 构建时整份拷进 `dist-server/skills`，创建会话时经 `additionalSkillPaths` 注入，不写入 pi 的 agent 目录；用户装的同名 skill 优先。

## 目录

```text
docx/  pdf/  pptx/  xlsx/  grilling/
  SKILL.md        入口，frontmatter 写 name 与 description
  LICENSE.txt     上游许可原文
  scripts/        文档类 skill 自带的脚本、OOXML 校验用的 XSD 与模板
```

## 五个 skill

| skill | 处理对象 | 外部命令与依赖 |
| :--- | :--- | :--- |
| `docx` | `.docx`、`.dotx`、`.doc`、`.odt` | npm `docx`；Python `defusedxml`、`lxml`；`pandoc`、`soffice`、`pdftoppm` |
| `pdf` | PDF（含可填表单） | Python `pypdf`、`pdfplumber`、`reportlab`、`pypdfium2`；`pdftoppm`、`qpdf` |
| `pptx` | `.pptx`、`.potx`、`.ppt`、`.odp` | npm `pptxgenjs`；Python `python-pptx`、`Pillow`、`defusedxml`、`lxml`；`soffice`、`pdftoppm` |
| `xlsx` | `.xlsx`、`.xlsm`、`.xltx`、`.csv`、`.tsv`、`.ods` | Python `openpyxl`、`pandas`、`markitdown`；`soffice` |
| `grilling` | 计划、决策与想法（纯提示词，无脚本与外部依赖） | — |

`docx` / `pdf` / `pptx` / `xlsx` 来源为 [`anthropics/skills`](https://github.com/anthropics/skills)（Apache License 2.0）；`grilling` 来源为 [`mattpocock/skills`](https://github.com/mattpocock/skills) 的 `skills/productivity/grilling`（MIT）。

LibreOffice 原生格式经 `scripts/office/soffice.py` 转换后走同一条流程：`.odt` / `.odp` / `.ods` 先转成对应的 OOXML 再处理，用户要 ODF 交付时在最后一步转出去。`soffice` 由这个包装脚本按临时用户配置目录启动，机器上没有 LibreOffice 时渲染核对那一步跳过。

## 相对上游的改写

- 删掉指向 Claude 自家 Docs 连接器与 artifact 类型的段落。
- 依赖说明改成缺什么装什么：npm 包装进项目目录，Python 包装进项目内虚拟环境。
- 校验步骤补上缺 `soffice` / `pdftoppm` 时的降级说明。
- `docx` / `pptx` / `xlsx` 补上 ODF 格式的输入输出规则。

## 新增 skill

直接在根下建子目录，入口是 `SKILL.md`，frontmatter 至少包含 `name` 与 `description`，两者都要符合 pi 的技能规范（名字小写字母、数字与连字符，描述不超过 1024 个字符）。目录整体会被 facet 的 server 产物拷走，不放临时文件。
