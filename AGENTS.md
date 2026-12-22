# AGENTS.md

本仓库是 Facet 随包分发的内置 skill，以子模块挂在 Facet 的 `plugins/skills`。除了本仓库原创的本地维护 skill（`source` 为 `"local"`）外，其余 skill 均抄自外部仓库，`sources.json` 记着它来自哪儿、对齐到哪个上游提交，`scripts/update-skills.mjs` 按清单把本地与上游对齐。

## 工作流

1. 看现状：`node scripts/update-skills.mjs --check`。只读，不写文件；有「可更新」「不能自动更新」或「获取失败」时退出码非零，CI 门禁跑的就是它。
2. 同步：`node scripts/update-skills.mjs`。把「可更新」的 skill 整目录换成上游最新版并写回清单，其余原样不动。
3. 合并：清单里「不能自动更新」的 skill 是本地有改写的，接着做：
   - `node scripts/update-skills.mjs --diff <名字>` 看上游自上次对齐以来的改动；
   - 把改动合进本地文件，保住 README 里列出的改写；
   - `node scripts/update-skills.mjs --accept <名字>` 把 `ref` 记到上游当前提交；
   - 再跑一次 `--check`，确认它回到「无更新」。
4. 收录新 skill：`node scripts/update-skills.mjs --add <名字> --source <上游地址> --path <上游目录>`，整目录取上游原件并记清单。许可文件在上游代码库根部时补 `--license-local LICENSE.txt --license-upstream LICENSE`；只要其中几项时加 `--select <文件名,目录>`。本地已有一份目录、只想把它记进清单时加 `--record`，它只记账不动本地文件。
5. 收尾：README 的 skill 表补一行或改一行；`sources.json` 与 skill 目录一起提交；回 Facet 仓库更新子模块指针，门禁会再跑一次 `--check`。

## 脚本对每个 skill 的结论

| 结论 | 含义 | 处置 |
| :--- | :--- | :--- |
| 已更新 | 本地是上游原件，已覆盖为上游最新版 | 提交 |
| 可更新 | 本地是上游原件，上游有新提交（只在 `--check` 里出现） | 去掉 `--check` 再跑一次 |
| 无更新 | 上游停在同一提交，或上游推进了但该 skill 没变 | 无需动作 |
| 本地维护 | 本仓库原创 skill（`source: "local"`），没有上游 | 无需同步，`--check` 直接放行 |
| 不能自动更新 | 本地相对上游有改写，上游又有新提交 | 按工作流第 3 步人工合并 |
| 获取失败 | 克隆或读取上游仓库失败 | 查网络与上游地址后重跑，不覆盖本地文件 |

直接同步时，退出码非零只由「不能自动更新」和「获取失败」触发；`--check` 还要把「可更新」算作待办，因为仓库里留着没同步的 skill 过不了门禁。

## 清单与改写

- `sources.json` 的 `ref` 与 `files` 只由脚本写：`files` 记的是**上游文件在该 `ref` 下的 sha256**，本地改写不会动它。手改这两项会让「可更新」与「不能自动更新」判错。
- 本地文件集合与哈希都等于清单时，脚本才敢整目录覆盖；本地多出来的文件、改过的内容都算改写，上游一动就转人工合并。
- 从其他项目抄内容时保留上游许可原文（`LICENSE.txt`），并保证 `sources.json` 里记着来源仓库与路径。
- 脚本只依赖 Node 内置模块与 `git`，临时克隆放在仓库内 `.tmp/`，跑完自动删除。

## 本地维护的原创 skill

`sources.json` 中 `source` 写 `"local"` 的条目（如 `facet`）表示本仓库原创、没有上游来源：不写 `path` / `ref` / `files`；`update-skills.mjs` 在默认同步与 `--check` 时跳过拉取并归类为「本地维护」直接放行，`--accept` 与 `--diff` 对它报错。它们仍然留在 `sources.json` 里，统一纳入 Facet 的单测与打包校验。

## npm 包形态的上游

`source` 写 `npm:<包名>` 时按 npm 包对齐：脚本查最新版本、解开 tarball，`ref` 记版本号，`path` 指包内目录，`select` 列出才落地的顶层文件或目录。这类 skill 保持上游原件、不做本地改写，所以版本一变就整体换新，清单里不记文件哈希，也不走「不能自动更新」那条人工合并路；`--accept` 与 `--diff` 对它报错。`modern-web-guidance` 这种发布物只在 npm 包里齐全、上游 git 仓库只有构建前源文件的 skill 走这条路；需要 `tar` 与网络，不用 `npm` 命令。

## Facet 侧

Facet 的 CI 门禁会执行 `node plugins/skills/scripts/update-skills.mjs --check`，有「不能自动更新」或「获取失败」就终止构建。因此上游更新后要在这里合并并提交新指针，否则门禁红。
