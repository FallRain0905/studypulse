# StudyPulse 科目数据标准

> 一个科目需要哪些文件、每个字段什么形状、哪些写法算错 —— 全部写在这里。
> 机器可执行的部分由 `scripts/validate-subject.mjs` 检查，规则编号（`S001`、`Q005`、`P002`…）两边通用。

| | |
| --- | --- |
| 类型契约 | `src/types/subject.ts` |
| 生成骨架 | `node scripts/new-subject.mjs <id> --name <名称>` |
| 校验数据 | `node scripts/validate-subject.mjs <id>` |
| 规则清单 | `node scripts/validate-subject.mjs --list-rules` |
| 参考实现 | Python 科目（平铺在 `src/data/`，**未迁移**，见文末「Python 现状偏差」） |
| 接入界面 | `.agents/skills/studypulse-subject/references/wiring-checklist.md` |

Python 是第一个完整科目，但它的内容是历史累积的平铺文件，没有科目注册表。本标准规定**新科目**的统一形状；Python 现有文件保持原样，不做迁移。

---

## 1. 目录与文件

一个科目一个目录：`src/data/<id>/`，`<id>` 为小写 kebab-case。

```text
src/data/<id>/
├── subject.json          必填 · 清单
├── chapters.json         必填 · 章节表
├── scope.json            modules.scope     · 考试范围（唯一来源）
├── mcq.json              modules.mcq       · 日常题库（只放零散练习题）
├── flashcards.json       modules.flashcards
├── knowledge.json        modules.knowledge
├── tutorials/
│   └── ch01.json         modules.tutorials · 一章一文件，两位数补零
├── papers/
│   └── 2024-final.json   modules.papers    · 一卷一文件，整卷独立
└── index.ts              必填 · 唯一导入点
```

`index.ts` 是界面的唯一入口，导出 `SUBJECT_ID` 与 `SUBJECT_BUNDLE: SubjectBundle`。骨架已生成好，新增章节 / 试卷时按文件里的注释追加 `import` 与数组项。

### 1.1 `subject.json`

```json
{
  "id": "linalg",
  "name": "线性代数",
  "shortName": "线代",
  "accent": "rose",
  "icon": "Sigma",
  "idPrefix": "linalg-",
  "formula": "latex",
  "modules": {
    "chapters": true,
    "scope": true,
    "tutorials": true,
    "mcq": true,
    "flashcards": true,
    "papers": true,
    "knowledge": false
  },
  "storageKey": "studypulse_linalg_progress_v1",
  "source": "资料/线代/给同学们-07-21年试卷"
}
```

| 字段 | 规则 | 说明 |
| --- | --- | --- |
| `id` | S001 S002 | 小写 kebab-case；不得与 `hub notes drive admin python cet4 cet6 general math` 重复。线代用 `linalg`，**不要用 `math`** —— 云盘的 `DriveSubject` 已经占用了它 |
| `name` / `shortName` | S007 | 完整名称 / 侧栏短名 |
| `accent` | S005 | `emerald cyan amber rose violet indigo teal sky` 之一（与 `ChapterMeta.accent` 一致） |
| `icon` | S006 | lucide-react 导出的 PascalCase 图标名，脚本会对照 `node_modules/lucide-react/dist/lucide-react.d.ts` 核对 |
| `idPrefix` | S003 | 必须等于 `<id>-` |
| `formula` | S008 | `none` 或 `latex` |
| `modules` | S009 | 只能出现 `chapters scope tutorials mcq flashcards papers knowledge`；`chapters` 必须为 `true` |
| `storageKey` | S004 | 必须等于 `studypulse_<id>_progress_v1` |
| `source` | S010 | 原始资料目录，仅作溯源；资料本身不进仓库 |

**代码实验（`labs`）不在可选模块里**：判题依赖 Python 运行器（`server/python-session.mjs`、`vite-python-runner.ts`），只有 Python 科目能用。新科目若确实要代码题，先按 `wiring-checklist.md` 评估，不要在 `modules` 里写 `labs`。

### 1.2 `chapters.json`

章号**从 1 开始连续**。资料里的章号或章名与网站不一致时，记在 `sourceNo` / `sourceTitle`，不要跳号 —— Python 的 1–8、10–13 是历史映射造成的，新科目不照抄。

```json
[
  {
    "chapter": 1,
    "title": "行列式",
    "shortTitle": "第 1 章 行列式",
    "subtitle": "二阶 / 三阶 · 性质 · 按行（列）展开",
    "accent": "rose",
    "icon": "Grid2x2",
    "summary": "会算二阶、三阶行列式，能用性质化简，并按行（列）展开。"
  }
]
```

| 字段 | 规则 | 说明 |
| --- | --- | --- |
| `chapter` | C002 C003 | 正整数，从 1 连续，不重复 |
| `title` | C004 | 章节名，全科目内唯一 |
| `shortTitle` | C004 | 侧栏与标签用，如「第 1 章 行列式」 |
| `subtitle` | C007 | 字符串，可为空串 |
| `accent` / `icon` | C005 | 同 `subject.json` |
| `summary` | C007 | 一两句，写清这一章的考点地位 |
| `sourceNo` / `sourceTitle` | C006 | 仅在资料章号 / 章名与本表不一致时填 |

章节表是**章节名的唯一来源**。题目、闪卡、卷内题都只存 `chapter` 数字，**不要**再存 `chapterTitle`（X002）。

### 1.3 `scope.json` —— 考试范围的唯一来源

```json
{
  "label": "全部章节范围",
  "items": [
    {
      "no": 1,
      "title": "行列式",
      "detail": "二阶与三阶行列式的计算、性质、按行（列）展开",
      "chapters": [1],
      "excluded": "分块矩阵不单独考"
    }
  ],
  "optionalChapters": [],
  "notes": ["闭卷。", "计算题需写出主要步骤。"]
}
```

| 字段 | 规则 | 说明 |
| --- | --- | --- |
| `label` | R002 | **固定为「全部章节范围」**，不写别的 |
| `items` | R003 R004 | 照抄考试说明原文的逐项内容；`no` 从 1 连续；`chapters` 引用已存在的章（跨章填 `[]`）；`excluded` 写明确不考的内容 |
| `optionalChapters` | R005 | 不针对备考但允许使用的章 |
| `notes` | R006 | 考试说明原文里的注意事项 |

规则 R007 禁止出现「最新考纲」「期中」和「第 N~M 章」式范围。**题目、闪卡、知识点都不存 `isExamScope`**（X002）—— 是否在范围内由章号 + `scope.json` 推导，避免同一个开关散落在几十个文件里。

### 1.4 `mcq.json` —— 日常题库

只放零散练习题。整套试卷放 `papers/`（P010 会检查两者不重叠）。

```json
[
  {
    "id": "linalg-q-001",
    "chapter": 1,
    "section": "1.1 二阶行列式的定义",
    "stem": "二阶行列式 $\\begin{vmatrix}2&3\\\\1&4\\end{vmatrix}$ 的值是（　）",
    "code": null,
    "options": { "A": "5", "B": "11", "C": "-5", "D": "-11" },
    "answer": "A",
    "explanation": "按定义 $ad-bc=2\\times4-3\\times1=8-3=5$。",
    "source": "第 1 章 行列式 · 练习题 1"
  }
]
```

| 字段 | 规则 | 说明 |
| --- | --- | --- |
| `id` | Q002 X001 X003 | 字符串，以 `idPrefix` 开头，全科目内唯一 |
| `chapter` | Q003 | 引用已存在的章 |
| `section` | Q007 | 小节标题，如「1.1 二阶行列式的定义」 |
| `stem` | Q006 | 题干 |
| `code` | Q008 | 题面附带的代码 / 公式块；没有写 `null` |
| `options` | Q004 | 恰好 A/B/C/D 四个非空选项 |
| `answer` | Q005 | A/B/C/D 之一 |
| `explanation` | Q006 | 解析：为什么选它、为什么不选其他 |
| `source` | Q006 X005 | 「第 N 章 章节名 · 练习题 N」；**不得出现平台作业编号或平台名称** |

### 1.5 `flashcards.json`

```json
[
  {
    "id": "linalg-fc-001",
    "chapter": 1,
    "tag": "行列式乘法",
    "front": "$\\det(AB)$ 与 $\\det(A)\\det(B)$ 是什么关系？",
    "back": "$\\det(AB)=\\det(A)\\det(B)$，对同阶方阵成立。",
    "tip": "推论：$\\det(A^{-1})=1/\\det(A)$。"
  }
]
```

`id` / `chapter` / `tag` / `front` / `back` 必填（F002–F004），`frontCode` / `backCode` / `tip` 可选。

### 1.6 `tutorials/chNN.json` —— 教案

一章一个文件，文件名两位补零（`ch01.json`），文件内容是**单个章节对象**（不是数组）。结构沿用 `ChapterTutorial`（`src/types/tutorial.ts`），去掉 `isExamScope`。

```json
{
  "chapter": 1,
  "title": "第 1 章 行列式",
  "subtitle": "定义 · 性质 · 按行（列）展开",
  "estimatedMinutes": 60,
  "learningGoals": ["会算二阶与三阶行列式"],
  "intro": "行列式是把方阵映射成一个数的函数……",
  "sections": [
    {
      "id": "linalg-ch01-s1",
      "title": "二阶行列式的定义",
      "concept": "……",
      "syntaxCard": { "title": "二阶行列式", "syntax": "$ad-bc$", "breakdown": [{ "part": "$ad$", "meaning": "主对角线乘积" }] },
      "keyRules": ["主对角线乘积减副对角线乘积。"],
      "codeDemo": { "title": "二阶行列式计算", "code": "……", "expectedOutput": "5", "lineByLine": ["……"] },
      "cautionBox": { "title": "符号容易写反", "wrongCode": "$ad+bc$", "rightCode": "$ad-bc$", "why": "副对角线乘积前是减号。" }
    }
  ],
  "workedExamples": [
    {
      "id": "linalg-ch01-we1",
      "title": "例题 1：计算三阶行列式",
      "difficulty": "入门",
      "source": "第 1 章 行列式 · 例题 1",
      "problemStatement": "……",
      "thinkingSteps": ["……"],
      "code": "……",
      "sampleOutput": "24",
      "codeWalkthrough": [{ "lines": "整体思路", "explanation": "……" }],
      "commonMistakes": ["……"],
      "variationTip": "……"
    }
  ],
  "summaryCheatsheet": [{ "label": "能说出上三角行列式的值", "snippet": "$a_{11}\\cdots a_{nn}$", "note": "自查项" }]
}
```

- 章节级（T003 / T007）：`chapter` 必须与文件名一致且存在；`title` / `subtitle` / `intro` 是字符串，`estimatedMinutes` 是正整数，`learningGoals` 是非空字符串数组，`sections` / `workedExamples` / `summaryCheatsheet` 是数组。
- 小节（T004）：`id` / `title` / `concept` 非空，`keyRules` 是字符串数组，`codeDemo` 含非空 `title` / `code` / `expectedOutput` 与 `lineByLine`；`syntaxCard` / `cautionBox` 可选，填了就必须结构完整。
- 例题（T005）：`id` / `title` / `source` / `problemStatement` / `code` / `sampleOutput` 非空；`difficulty` 取 `入门` / `常考` / `综合压轴`；`thinkingSteps` / `commonMistakes` 是字符串数组；`codeWalkthrough` 是 `{lines, explanation}` 数组；`variationTip` 是字符串。
- 速查项（T006）：每项有非空 `label`，`snippet` / `note` 是字符串。

**非编程科目这样用这些字段**（模板沿用代码教案的形状，含义按科目换）：

| 字段 | 编程科目 | 数学 / 理论科目 |
| --- | --- | --- |
| `syntaxCard` | 语法卡：关键字 + 逐词拆解 | 公式卡：核心公式 + 逐项含义 |
| `codeDemo` | 可运行代码 + 预期输出 | 演算演示：解题步骤 + 结论（`expectedOutput` 写最终结论） |
| `cautionBox` | 错误写法 / 正确写法 | 易错对照：常见错误 / 正确做法 |
| `workedExamples.code` | 完整代码 | 完整解答过程 |
| `workedExamples.sampleOutput` | 运行输出 | 最终答案 |

### 1.7 `papers/<paperId>.json` —— 整套试卷

**整套试卷必须独立成卷**：一卷一个文件，不能拆散混进 `mcq.json`（P010）。试卷有独立的计时、判分和成绩语义，拆散后无法按卷面结构作答。

```json
{
  "paperId": "2024-final",
  "title": "2024 学年期末试卷",
  "totalScore": 100,
  "durationMinutes": 120,
  "sections": [
    {
      "id": "mcq",
      "no": "一",
      "name": "选择题",
      "type": "mcq",
      "each": 4,
      "total": 40,
      "questions": [
        {
          "id": "linalg-2024-final-q1",
          "chapter": 1,
          "type": "mcq",
          "stem": "……（　）",
          "options": { "A": "…", "B": "…", "C": "…", "D": "…" },
          "answer": "B",
          "explanation": "……",
          "source": "2024 学年期末试卷 · 选择题 1"
        }
      ]
    }
  ],
  "notes": ["闭卷。"]
}
```

| 字段 | 规则 | 说明 |
| --- | --- | --- |
| 文件名 | P001 | kebab-case 的 `<paperId>.json`，与 `paperId` 一致 |
| `totalScore` / `sections[].total` | P002 | **分值自洽**：每题得分（`score`，缺省取 `each`）之和 = 大题 `total`；各大题 `total` 之和 = `totalScore` |
| `sections[].type` | P003 | `mcq` / `true-false` / `fill-blank` / `subjective`；其下每题的 `type` **必须与大题一致**（界面按 `type` 分区计数，不一致会让结构显示错乱） |
| `sections[].questions` | P004 | 非空；大题 `id` 不重复 |
| 题目 `id` | P005 | 形如 `<idPrefix><paperId>-qN`，全科目内唯一 |
| 题目 `chapter` | P006 | 引用已存在的章 |
| 按题型 | P007 | `mcq`：A–D 四个选项 + `answer`；`true-false`：`answer` 为 `T`（正确）或 `F`（错误）；`fill-blank`：非空 `blanks` 数组（按空顺序）；`subjective`：非空 `referenceAnswer` |
| `stem` / `explanation` / `source` | P008 | 非空 |
| `title` / `durationMinutes` / `notes` | P009 | 标题非空，时长正整数，注意事项为字符串数组 |

卷内题不写 `score` 时默认按大题 `each` 计；个别题分值不同才写 `score`。

### 1.8 `knowledge.json`（可选）

```json
[
  {
    "id": "linalg-kp-001",
    "chapter": 1,
    "title": "行列式的三条常用性质",
    "summary": "化简行列式时最常用的三条：倍加、互换、数乘。",
    "bullets": ["把某一行的 $k$ 倍加到另一行，行列式的值不变。"],
    "examples": [{ "title": "倍加消元", "content": "……" }],
    "pitfall": "互换两行要变号。"
  }
]
```

`id` / `chapter` / `title` / `summary` / `bullets` / `examples` 必填（K002–K004），`pitfall` 可选。

---

## 2. 通用约定

### 2.1 ID

- 所有 ID 是**字符串**，以 `subject.json` 的 `idPrefix` 开头（X001），全科目内唯一（X003）。
- 推荐格式：`<idPrefix>q-001`、`<idPrefix>fc-001`、`<idPrefix>kp-001`、`<idPrefix>ch01-s1`、`<idPrefix>ch01-we1`、`<idPrefix><paperId>-q1`。
- 不要用裸数字。Python 题库用 1–146 的数字 ID，是进度存储按数字键设计的（`src/utils/storage.ts`）；新科目用字符串 ID + 独立 `storageKey`，两个科目的进度不会互相覆盖。

### 2.2 文字与来源

- 来源文案统一「第 N 章 章节名 · 练习题 N」/「卷名 · 题型 第 N 题」。**不得出现平台作业编号（51600 之类）或平台名称**（X005）。
- 界面文案只说「全部章节范围」，不出现「最新考纲」「期中」「第 4~8 章」（R007、X006）。
- 题目里的数量、章节数等数字**不要硬编码进界面文案** —— 数量会变，从数据长度取。Python 的 `DashboardView` / `GlobalSearchModal` 已经出现过文案与实际不符（写 22 实验，实际 35）。

### 2.3 公式与富文本

- `formula: "latex"` 时，公式在 JSON 字符串里存 **LaTeX 源码**，行内用 `$…$`，独立公式用 `$$…$$`。JSON 里反斜杠要转义（`\\frac`、`\\\\` 换行）。
- 校验器只检查 `$` 是否成对（X007，warning）；**当前界面不渲染公式**（`RichText` 只识别反引号代码与 `**加粗**`），所以存的是源码，先保证数据正确。
- 公式渲染是接入阶段的事，见 `wiring-checklist.md` 的「平台前置」。
- 代码 / 公式块字段（`code`、`codeDemo.code` 等）里放原文，不要放渲染后的 HTML。

### 2.4 图片

只有无法转写成文字的内容才用图片：放 `public/subjects/<id>/`，字段里写相对路径（如 `subjects/linalg/2024-final-p3.png`），文件名用 ASCII。**不要把原始资料的 PDF / DOC / 图片整份放进仓库**。

### 2.5 禁止占位符

任何字符串都不得包含：`请在此自行编写完整代码`、`参考骨架（需自行补全`、`请自行运行验证`、`TODO`、`TBD`、`待补充`、`此处省略`（X004）。这类占位符在 Python 教案例题里真实出现过 —— 源资料答案格式不统一，解析成了占位符，界面上等于没有答案。

骨架生成的示例带「【示例-待替换】」标记（X008）：不算错误，但 `todo` 级别会列出每一处；`--strict` 模式下必须全部替换完才算通过。

### 2.6 原始资料

- 原始资料都在 `资料/` 下（`Python课程资料库/`、`线代/`、`热工学/`、`大化/`、`油层物理/` 与 CET PDF），**不进仓库**，已在 `.gitignore`。
- `subject.json` 的 `source` 只记资料在哪，**不要**把平台机制（验证码接口、提交按钮 id、账号）写进任何入库文件。
- 提取资料的工具实况与注意事项见 `.agents/skills/studypulse-subject/references/material-intake.md`。

---

## 3. 校验规则

`node scripts/validate-subject.mjs <id>` 输出每条问题：`级别 [规则号] 位置: 说明`。`--json` 输出结构化结果，`--strict` 把 warning 与待替换示例也算失败，`--only <文件>` 只看某个文件（如 `tutorials/ch05.json`）的问题且退出码只按它算，`--list-rules` 打印全部规则。

| 级别 | 含义 | 退出码 |
| --- | --- | --- |
| `ERROR` | 数据不合法，必须修 | 1 |
| `WARN` | 可能是问题，需人工确认 | 0（`--strict` 为 1） |
| `TODO` | 骨架示例未替换 | 0（`--strict` 为 1） |

规则分组：`S` 清单、`C` 章节、`R` 范围、`Q` 题库、`F` 闪卡、`T` 教案、`P` 整卷、`K` 知识点、`X` 跨文件、`M` 清单与文件不一致、`L` JSON 解析。完整说明以 `--list-rules` 为准，脚本与本表同源。

校验器还会输出**「章 × 内容类型」覆盖表**，补题前先看它找出空白章节与考点错配：

```text
章 | 教案节 | 例题 | 单选 | 闪卡 | 知识点 | 卷内题
1 行列式 | 1 | 1 | 1 | 1 | 1 | 3
2 矩阵及其运算 | 1 | 1 | 1 | 0 | 1 | 3
3 向量组与线性方程组 | 0 | 0 | 1 | 1 | 0 | 2
```

### 校验器查不了、必须人工判断的

见 `.agents/skills/studypulse-subject/references/quality-gates.md`：答案与解析是否真实正确、期望输出是否实跑验证过、题型是否与原卷一致、解析是否讲清了「为什么不选其他」、公式转写有无错误。

---

## 4. 流程

```bash
# 1. 生成骨架
node scripts/new-subject.mjs linalg --name 线性代数 --short 线代 --accent rose --icon Sigma --formula latex

# 2. 先定章节表与考试范围（其余内容都引用章号）
#    编辑 src/data/linalg/chapters.json、scope.json

# 3. 逐模块填充，每填完一块跑校验
node scripts/validate-subject.mjs linalg

# 4. 全部通过（含 --strict）后，再按 wiring-checklist.md 接入界面
```

`new-subject.mjs` 拒绝覆盖已有目录（要重做请先手动删除），拒绝保留 ID、非法图标名和 `labs` 模块；`--dry-run` 只列出将生成的文件。

---

## 5. 已知限制

| 限制 | 影响 | 出路 |
| --- | --- | --- |
| 没有公式渲染 | `formula: "latex"` 的内容在界面上显示为源码 | 接入时引入 KaTeX 并让 `RichText` 识别 `$…$` |
| 云同步是固定字段 | 新科目的进度**不会**上传：`server/user-cloud.mjs` 只保存 `notes / pythonProgress / cet4Progress / cet6Progress`，其他字段被静默丢弃 | 先只用本地 `storageKey`；要同步需把云同步改成按科目映射 |
| 没有通用视图 | 现有 Python 视图直接 `import` Python 数据文件，新科目无法复用 | 接入时新建视图，或先把视图改为按 props 注入数据 |
| 资料转换工具不全 | 旧版 `.doc` 只能用 `antiword` 抽文字且公式会丢失成 `[pic]`；扫描件 PDF 没有文字层；本机没有 OCR | 见 `material-intake.md` |
| 代码实验只有 Python | 新科目不能声明 `labs` | 需要时先评估运行器 |

---

## 6. Python 现状偏差（参考实现，不要照抄）

Python 科目是参考实现，但它有历史遗留。新科目按本标准写，不要复制这些做法：

| 偏差 | Python 现状 | 本标准 |
| --- | --- | --- |
| 目录 | 平铺在 `src/data/`（`mcqQuestions.json`、`codingLabs.ts`、`examTypeLabs.ts`、`flashcards.ts`、`knowledgeData.ts`、`examScope.ts`、`mockExamData.ts`…） | `src/data/<id>/` + `index.ts` 唯一入口 |
| 题目 ID | 数字 1–146，模考题 200–219 | 以 `idPrefix` 开头的字符串 |
| 章节号 | 1–8、10–13，跳过 9（资料库 12 章映射而来） | 从 1 连续，原始章号记 `sourceNo` |
| 章节名 | 同一个章有 6 种写法（题库、`CHAPTERS`、`CHAPTER_SHORT_NAMES`、构建脚本 `META`、模考卷） | 只在 `chapters.json` 写一次 |
| 考试范围 | `isExamScope` 散落在 8 处（章节、题目、实验、闪卡、知识点、教案、构建脚本、`examScope.ts`） | 只在 `scope.json` 定义，由章推导 |
| 教案文件 | 7 个单对象 + 2 个数组（`ch1_3.json` 合并三章），`tutorials.ts` 用类型断言兜底 | 一章一文件、单对象 |
| 章节 / 例题 ID | 三套命名（`ch1-s1`、`s1-for-range`、`ch12-s5-…`），且库版有跳号 | 统一 `<idPrefix>chNN-sN` / `<idPrefix>chNN-weN` |
| 整卷 | `mockExamData.ts` 里的 `MOCK_EXAM_META.structure` 与视图里的 `SECTIONS` 各声明一次，顺序还不同 | 只在卷文件里声明一次 |
| 进度键 | `pypulse_review_progress_v1`，不带科目 | `studypulse_<id>_progress_v1` |
| 云同步 | 每科一个固定字段 | 暂不支持新科目（见「已知限制」） |
| 文案里的数量 | 硬编码且已过期（「22 实验」实际 35） | 不硬编码，从数据长度取 |
| 作业总包 | 575 KB 数据静态打进主包 | 大体量资料不要内联进主包 |

这些偏差不要求现在修；它们是「为什么标准这样定」的背景，也是后续若要把 Python 迁移到标准形状时的对照表。
