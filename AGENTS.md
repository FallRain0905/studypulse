# StudyPulse 仓库约定

个人全科复习平台（React 19 + Vite + TypeScript + Tailwind v4）。当前科目：CET-4、CET-6、Python，以及统一科目框架下的专业课（油层物理、线性代数、热工学、大学化学，见 `src/subjects/registry.ts`）。

## 内容规则（用户明确要求过）

- **整套试卷独立成卷**：历年真题、模拟卷、单元测试放 `src/data/<id>/papers/`，一卷一文件，不拆散混进日常题库。
- **任何入库文件都不出现平台作业编号**（51600 之类）、平台名称、账号、验证码接口、提交按钮 id。
- **界面只说「全部章节范围」**，不出现「最新考纲」「期中」「第 4~8 章」。
- **原始资料不进仓库**：`资料/` 已 gitignore，只提交整理后的数据。
- 界面文案里的数量（多少题、多少章）从数据长度取，不硬编码。

## 整理资料 / 加科目

先读 `.agents/skills/studypulse-subject/SKILL.md`，规范正本是 `docs/subject-standard.md`。

```bash
node scripts/new-subject.mjs <id> --name <名称>   # 生成骨架
node scripts/validate-subject.mjs <id>            # 校验数据
```

## 提交与部署

- **不擅自提交、推送、部署**。用户说「提交」只提交，说「部署」只部署 —— 这是两件事。
- 仓库是公开的（`FallRain0905/studypulse`）。提交前先 `git fetch` 比对远程，多个会话共用同一个仓库。
- 不要 `git add -A`；只 add 明确的代码 / 脚本 / 数据文件。
- 部署 = 上线当前 HEAD 的全部内容，部署前确认工作区里没有未验证的改动。
