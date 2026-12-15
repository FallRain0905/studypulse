# 接入清单

数据通过 `node scripts/validate-subject.mjs <id> --strict` 之后，按这里把科目接进界面。

**接入前先告诉用户两条限制**（见文末「平台前置」）：公式不渲染、云同步会丢弃新科目进度。

行号与文件结构是 2026-12-14 按通用科目框架核对的，改代码前先 `grep` 确认位置没变。

## 现状：统一科目框架已就位

`src/components/subject/` 有一套**通用视图**，按 `SubjectBundle`（`src/data/<id>/index.ts` 默认导出）渲染，不 import 具体科目数据：

| 文件 | 职责 |
| --- | --- |
| `SubjectWorkspace.tsx` | 科目总览 / 教案 / 试卷三页骨架，读 manifest 的 `storageKey` 存进度 |
| `Tutorial.tsx` | 章节小节阅读、标记已读、例题、章末速查 |
| `Papers.tsx` | 整卷作答、交卷、自动判分 / 手动核分 / 主观自评、历史复盘 |
| `StudyText.tsx` | 富文本：保留 LaTeX 源码、Markdown 表格转 HTML 表格 |
| `subject.css` | `.yc-` 前缀样式，`data-accent` 换主题色 |
| `SubjectErrorBoundary.tsx` | 懒加载失败不白屏 |
| `entries/<X>Entry.tsx` | 每科目一个小入口：静态 import 自己的 bundle，传给 SubjectWorkspace |

进度存取在 `src/utils/subjectStorage.ts`：`loadSubjectProgress(storageKey)` / `saveSubjectProgress`，按 `subject.json` 的 `storageKey`（`studypulse_<id>_progress_v1`）命名空间隔离，题目用字符串 ID。不要照 Python 的 `storage.ts`（数字 ID、无命名空间）。

## 接一个新科目要改的 5 处

1. **`src/types/index.ts`**：`SubjectId` 加 `'<id>'`；`CourseSubjectId` 加 `'<id>'`。
2. **`src/subjects/registry.ts`**：`COURSE_SUBJECTS` 加一项 —— import 该科目的 `subject.json` 与 `chapters.json`，给 `icon`（lucide 组件）、`tagline`（首页一句话）。`hasPapers` 从 `manifest.modules.papers` 取；没有试卷的科目侧栏与首页自动少一个「试卷与题集」入口。
3. **`src/components/subject/entries/<X>Entry.tsx`**：新建入口组件（照抄现有的四个），import `../../data/<id>` 与图标。
4. **`src/App.tsx`**：`SUBJECT_VIEWS` 映射加一行 `lazy(() => import(...))`。侧栏分组、顶栏快捷切换、首页卡片、时间线、面包屑全部由 registry 驱动，**不用再改**。
5. **`index.html`**（可选）：`<title>` 里补科目名。

注意：`ACCENT_STYLES`（`MotionPrimitives.tsx`）与 `subject.css` 的 `data-accent` 都支持 `emerald/cyan/amber/rose/violet/indigo/teal/sky`；新科目 accent 从这八个里选。

## 笔记与云盘（可选，一般不做）

- `src/types/notes.ts` 的 `NoteSubject`、`src/utils/notesStorage.ts` 的 `NOTE_SUBJECT_META`、`noteClippers.ts`（五个函数写死 `subject: 'python'`）—— 新科目要剪藏才动。
- `src/types/cloud.ts` 的 `DriveSubject` 已有 `'math'`；云盘科目筛选在 `CloudDriveView.tsx`、服务端在 `server/user-cloud.mjs`。

## 公式（数学科目必做）

框架**不渲染**公式：`StudyText` 原样保留 `$…$` / `$$…$$` 源码，可复制。要渲染得装 KaTeX（当前 `package.json` 没有公式库）并在 `StudyText` 里加识别。**不做这一步，数学科目在界面上就是 LaTeX 源码。** 先和用户确认要不要做。

## 不要动的地方

- Python 的数据文件与组件（`src/data/*.ts`、各 `*View.tsx`）—— 已上线验证。
- CET-4 / CET-6 的组件与云同步。
- `资料/`、任何原始资料目录 —— 不进仓库。
- 三个科目联合类型（`SubjectId` / `NoteSubject` / `DriveSubject`）不要顺手统一。

## 平台前置（接入时逐条确认）

| 限制 | 现状 | 后果 |
| --- | --- | --- |
| 公式渲染 | 没有 KaTeX / MathJax / Markdown 库 | 数学公式显示为可复制源码 |
| 云同步 | `server/user-cloud.mjs` 固定保存 `notes / pythonProgress / cet4Progress / cet6Progress` | **新科目的进度上传后被静默丢弃**。先用本地 `storageKey`；要同步得把云同步改成按科目映射（客户端与服务端都要改） |
| 代码实验 | 判题依赖 Python 运行器 | 新科目不能声明 `labs` |

## 接入后验证

```bash
npx tsc -b        # 类型检查
npm run lint      # oxlint
npm run build     # 构建通过；确认 <id>Entry 单独成 chunk
node scripts/validate-subject.mjs <id> --strict
npm run dev       # 本地看：侧栏、首页卡片、顶栏切换出现新科目；三页能开；进度能存
```

再按移动端规范看一眼（主内容单列、手机端不吸顶）。浏览器缩到 390×844，查 `document.documentElement.scrollWidth` 是否等于视口宽。宽表格应在题目内横向滚动。

**不提交、不推送、不部署**，除非用户明确要求。
