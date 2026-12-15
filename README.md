# StudyPulse · 个人全科复习工作台

面向个人备考与日常刷题的多学科复习平台，采用 **陶瓷浅色（Porcelain Daylight）** 与 **曜石炭黑 × 暖琥珀（Obsidian Graphite × Warm Amber）** 双主题设计，当前支持以下科目与学习功能：

- **CET-4 大学英语四级真题**（79 套真题 · 3,931 题 · 472 段原声 MP3）
  - 59 套完整 8 段听力卷（短篇新闻 1–3 / 长对话 1–2 / 听力篇章 1–3）+ 11 套无听力卷 + 3 套阅读分类专项（12 篇仔细 / 7 篇长篇 / 6 篇选词）+ 6 套翻译汇编
  - 自动补全选词填空（支持单/双列 15 词库）、长篇匹配与仔细阅读原文
  - 125 分钟 710 分限时模考、120–180 词写作字数统计、HTTP 206 流式倍速听力与 710 分估分报告
- **CET-6 大学英语六级真题**（75 套真题 · 3,653 题 · 399 段原声 MP3）
  - 57 套完整 7 段听力卷 + 12 套无听力卷 + 6 套翻译汇编
  - 自动还原 69/69 套长篇阅读完整段落，支持 130 分钟 710 分模考与沉浸刷题模式
- **Python 程序设计课程复习**
  - 9 章完整教材精讲（47 节 + 33 例题）、146 道章节单选与错题本、22 个自动判题实训实验、40 张 3D 记忆闪卡
  - 内置 Web Python IDE（VS Code 风格工作区 + 真实交互终端：运行中实时输出、直接键盘输入、Ctrl+C 中断、多文件与本地 Python 3 执行）
- **油层物理**
  - 章节精读、例题解析与章末速查，保留原课件编号
  - 单元测试和专项题集独立成卷，支持多空填空、判断和主观题作答
  - 交卷后查看参考答案、手动核分及自评，阅读进度、草稿和复盘保存在当前浏览器
  - 答案由 AI 整理，专项题集分值为推定，公式以可复制的 LaTeX 源码展示
- **线性代数 / 热工学 / 大学化学**
  - 按 `docs/subject-standard.md` 统一科目框架接入：章节教案、整卷作答与本地复盘
  - 线代含 2007—2021 真题精编与试卷；热工学九章作业独立成卷；大化六章课件精读
- **移动端适配**
  - 手机 / 平板全站响应式：侧边栏改为抽屉、CET 阅读分栏改为单列、答题控制栏与播放器适配触控
  - 移动端 IDE 提供终端快捷按键（Ctrl+C / 方向键 / Enter）、可拖动输出面板与虚拟键盘友好的动态视口高度

---

## 技术栈

- **前端**：React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Lucide Icons
- **本地开发后端**：Vite 中间件（`vite-python-runner.ts`、`vite-cet6-server.ts`）
- **生产服务**：零依赖 Node.js HTTP 服务（`server.mjs`），支持静态资源托管、Python 3 沙箱执行、CET-4 / CET-6 预解析题库接口及 MP3 `Range`（HTTP `206 Partial Content`）流式拖拽

---

## 快速开始

### 1. 安装依赖与本地开发

```bash
npm install
npm run dev
```

默认访问地址：`http://127.0.0.1:5173/`。

Windows 用户也可直接双击根目录的一键脚本：
- `一键启动-PyPulse复习平台.bat` / `一键启动-无黑框版.vbs`：一键启动本地服务并打开浏览器
- `停止复习平台.bat`：停止后台本地服务

### 2. 生产构建与运行

```bash
npm run build
node server.mjs
```

`server.mjs` 支持通过环境变量配置路径与数据目录：

| 环境变量 | 说明 | 默认值 |
| --- | --- | --- |
| `HOST` | 监听地址 | `127.0.0.1` |
| `PORT` | 监听端口 | `3456` |
| `BASE_PREFIX` | 子路径前缀（根域名部署留空） | `""` |
| `CET4_DATA_DIR` | 预解析 CET-4 题库与音频目录 | `/opt/pypulse/cet4-data` |
| `CET6_DATA_DIR` | 预解析 CET-6 题库与音频目录 | `/opt/pypulse/cet6-data` |
| `PYTHON_BIN` | 服务器 Python 3 可执行文件路径 | `python3` |

> 注：四级与六级真题音频体量较大（共约 2.2 GB），不包含在 Git 仓库中，运行时由本地题库目录或服务器数据目录只读挂载。

---

## 添加新科目

科目数据统一按 `docs/subject-standard.md` 组织：一个科目一个目录 `src/data/<id>/`，包含清单、章节表、考试范围、题库、闪卡、教案、整卷与唯一入口 `index.ts`。

```bash
# 生成骨架（每个模块带 1 条示例）
node scripts/new-subject.mjs linalg --name 线性代数 --short 线代 --accent rose --icon Sigma --formula latex

# 校验数据：字段形状、ID、章号引用、卷面分值自洽、占位符、覆盖表
node scripts/validate-subject.mjs linalg

node scripts/validate-subject.mjs --self-test    # 校验器自测（合法样例与坏例）
node scripts/validate-subject.mjs --list-rules   # 全部规则
```

原始资料整理流程与界面接入清单见 `.agents/skills/studypulse-subject/`。当前限制：公式暂不渲染、新科目进度暂不支持云同步、代码实验仅 Python 可用。
