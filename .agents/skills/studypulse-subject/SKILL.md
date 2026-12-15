---
name: studypulse-subject
description: "把原始课程资料整理成 StudyPulse（D:\\复习）里的科目数据：建科目骨架、填章节/考试范围/教案/题库/闪卡/整卷、跑校验、按清单接入界面。Use whenever the user asks to 整理资料、接入新科目、加一门课、补题库、录试卷、做教案、生成闪卡，或提到 线性代数/线代/热工学/大化/油层物理/数学 等科目的资料整理 —— 即使他们只说「把这些资料做成网站内容」。也用于修校验器报的错、查科目数据标准。不要用于：改 Python 已有题库或组件（直接改代码即可）、纯前端 UI 改动、写与内容无关的功能。"
---

# StudyPulse 科目资料整理

把 `资料/` 下的原始课件、作业、试卷，变成 `src/data/<id>/` 里能通过校验的科目数据。

**规范正本是 `docs/subject-standard.md`**：字段表、规则、示例都在那里，本 skill 只讲流程，不重复字段说明。类型见 `src/types/subject.ts`。

## 什么时候用

- 用户给了课程资料（PDF / DOCX / DOC / 图片），要整理成网站内容
- 用户要加一门新科目（线代、热工学、大化、油层物理……）
- 用户要补题、补教案、补闪卡、录整套试卷
- 校验器报错，要定位是哪条规则、怎么改

## 流程

### 1. 盘点资料（先看，再动手）

读 `references/material-intake.md`，按里面的工具实况把资料抽成可读文本。产出三样东西再往下走：

- **章节表**：资料有几章、每章标题、资料里的章号
- **考试范围依据**：考试说明 / 评分标准原文在哪、有没有「不考」的说明
- **题目清单**：哪些是日常练习题，哪些是**整套试卷**（整套的走 `papers/`，不拆散）

抽不出来的内容（扫描件、公式变成 `[pic]`）当场告诉用户，不要凭印象编。

### 2. 定科目 ID 并生成骨架

ID 用小写 kebab-case，避开保留值（`python cet4 cet6 math general hub notes drive admin`）。线代用 `linalg`，不要用 `math`（云盘已占用）。

```bash
node scripts/new-subject.mjs linalg --name 线性代数 --short 线代 --accent rose --icon Sigma --formula latex
```

`--modules` 决定生成哪些文件（默认 `chapters,scope,tutorials,mcq,flashcards,papers`）。脚本拒绝覆盖已有目录 —— 要重做先确认用户同意删除。

### 3. 先定章节与范围

**先写 `chapters.json` 和 `scope.json`**，其余文件都引用章号。章号从 1 连续；资料章号不一致记 `sourceNo` / `sourceTitle`。

`scope.json` 的 `label` 固定「全部章节范围」，`items` 照抄考试说明原文，不要自己概括。题目里不写 `isExamScope`。

### 4. 逐模块填充，每步跑校验

每填完一块就跑一次，别攒到最后：

```bash
node scripts/validate-subject.mjs <id>
```

- `ERROR` 必须修；`WARN` 要人工确认；`TODO` 是骨架示例「【示例-待替换】」未替换
- 看输出里的**「章 × 内容类型」覆盖表**找缺口，补题前先看它
- 全部替换完用 `--strict` 确认：`node scripts/validate-subject.mjs <id> --strict`
- 规则含义：`node scripts/validate-subject.mjs --list-rules`

新章节 / 新试卷要在 `index.ts` 里追加 `import` 和数组项（文件里有注释标位置）。

### 5. 质量自检

机器查不了的部分读 `references/quality-gates.md` 逐条过：答案与解析是否真实、题型是否与原卷一致、整卷是否独立、界面是否会出现作业编号。

### 6. 接入界面（数据通过校验之后）

读 `references/wiring-checklist.md`，按里面的锚点改代码。**注意三条限制**：公式不渲染、云同步会丢弃新科目进度、没有可复用的通用视图。接入前把这三条告诉用户。

### 7. 汇报

交给用户的内容：

- 覆盖表（哪章有什么、哪里还空着）
- 校验结果（`--strict` 是否通过）
- **没做到 / 拿不准的地方**：抽不出的资料、看不懂的题、来源存疑的答案、没接入界面的部分

## 硬规则

这几条是用户明确要求过的，违反过就不要再犯：

- **整套试卷独立成卷**，放 `papers/`，不拆散混进 `mcq.json`。
- **任何入库文件都不出现平台作业编号或平台名称**，也不出现账号、验证码接口、提交按钮 id 之类的平台机制。
- **界面只说「全部章节范围」**，不出现「最新考纲」「期中」「第 4~8 章」。
- **原始资料不进仓库**（`资料/` 已在 `.gitignore`），只把整理后的数据放 `src/data/<id>/`。
- **不擅自提交、推送、部署**。用户说「提交」只提交，说「部署」只部署。
- 不把骨架示例留着当内容；不写占位符答案。

## 参考文件

| 文件 | 什么时候读 |
| --- | --- |
| `references/material-intake.md` | 开始抽资料前；遇到 `.doc` / 扫描件 / 公式乱码时 |
| `references/quality-gates.md` | 数据填完、跑完校验之后 |
| `references/wiring-checklist.md` | 数据通过校验、要接入界面时 |
| `docs/subject-standard.md` | 不确定字段、规则、示例时（规范正本） |

## 自测

校验器自带样例：`node scripts/validate-subject.mjs --self-test`（合法样例 + 20 个单点坏例，应输出 21/21）。改校验器后先跑它。
