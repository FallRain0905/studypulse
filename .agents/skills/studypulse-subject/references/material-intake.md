# 资料提取实况

把 `资料/` 下的原始文件变成可读文本。本机工具能力于 2026-12-14 在真实文件上实测过。

## 资料在哪

`资料/` 是 gitignored 的原始资料目录，结构会变，**开工前先 `find 资料 -maxdepth 3` 看一眼**。实测时的内容：

| 目录 | 内容 | 格式 |
| --- | --- | --- |
| `资料/Python课程资料库/` | 已整理好的 Python 科目（完整版 / 考试复习版 + 交接文档） | Markdown |
| `资料/线代/` | 15 年试卷 + 答案（2007–2021）、3 份试题 PDF、61 页「冲刺必做题」精编 | `.doc` ×28、`.docx` ×3、`.pdf` ×5、`.zip` |
| `资料/热工学/` | 9 章作业 + 2 本习题集 | `.docx`、`.pdf` |
| `资料/大化/` | 7 份课件（绪论 ~ 第六章 + 总复习） | `.pdf`（有文字层） |
| `资料/油层物理/` | 6 份单元测试题 + 1 本教材 | `.docx`、`油层物理.pdf`（**扫描件，0 字符**） |
| `资料/*.pdf` | 六级写作 / 翻译资料 | `.pdf` |

`资料/线代/` 里有一个 `试卷/~$2021.docx`（162 字节）是 Word 锁文件，**跳过**。

## 可用工具

| 工具 | 用途 | 备注 |
| --- | --- | --- |
| `/c/Users/19855/AppData/Local/Programs/Python/Python312/python.exe` | 跑 Python 脚本 | `python` / `python3` 都不在 Git Bash 的 PATH 上，必须用绝对路径 |
| python-docx 1.2.0 | 读 `.docx` 段落与表格 | |
| pymupdf 1.28.2 | 读 PDF 文字、渲染页面为 PNG | `import pymupdf`（`import fitz` 会报弃用警告） |
| pandoc 3.13 | `.docx` → Markdown | 在 PATH 上；能保留公式为 LaTeX |
| antiword | 旧版 `.doc` → 纯文本 | 在 PATH 上（`D:\Git\mingw64\bin`）；**只接受 ASCII 路径** |
| pdftotext 26.10.0 | PDF → 文本 | 在 PATH 上；扫描件会得到空输出 |

**没有**：LibreOffice / `soffice`、tesseract、Microsoft Word 可执行文件、win32com。

读资料的 Python 脚本用 `-I` 启动（隔离模式，不从脚本目录和当前目录加载代码），并且**把脚本放在资料目录之外**。

## 各格式怎么抽

### `.docx`

```bash
pandoc -f docx -t markdown --wrap=none "<文件>.docx"
```

实测 `资料/线代/.../试卷/2021.docx`：正文、分数表都能转出来，公式保留为 LaTeX（`$\ \mathbf{\alpha,\ \beta}\$`），8 个公式仍是图片。遇到图片公式，渲染原页核对。

### 旧版 `.doc`

antiword 能抽文字，但有两个限制：

1. **路径必须是 ASCII**。中文路径会报 `I can't open '??/??/...' for reading`。先把文件复制到临时目录的英文名再跑。
2. **公式全部变成 `[pic]`**。实测 `试卷/2019.doc`：「1. 设[pic] 满足[pic] 则[pic] .」—— 题目骨架在，公式没了。

```python
import shutil, subprocess, tempfile, os
tmp = tempfile.mkdtemp(prefix="docprobe-")
dst = os.path.join(tmp, "paper.doc")
shutil.copyfile(r"资料/线代/.../试卷/2019.doc", dst)       # 中文源路径没问题，目标是 ASCII
r = subprocess.run(["antiword", "-m", "UTF-8.txt", dst], capture_output=True, timeout=30)
text = r.stdout.decode("utf-8", "replace")
```

公式丢了怎么办：**旧版 `.doc` 里的公式必须靠看图补**。用 Word / WPS 打开，或把 `.doc` 另存为 `.docx` 后用 pandoc 转 —— 这是最省事的路子，但要用户手动做，先问。

### `.pdf`（有文字层）

pymupdf 抽文字。**注意私用区字符**：线代的 PDF 用 SymbolMT 字体存数学符号，抽出来是 `U+F000` 段的字符，不是 Unicode 希腊字母：

| 抽出 | 实际 |
| --- | --- |
| `U+F03D` | `=` |
| `U+F061` / `U+F062` | `α` / `β` |
| `U+F02D` | `−` |

判断方法：字体名是 `SymbolMT` / `MT-Extra` 的 span 基本都是私用区字符，**逐个映射，不要直接入库**。不确定的符号渲染成图片看。

### `.pdf`（扫描件）

`资料/油层物理/油层物理.pdf` 40 页、抽出来 0 字符、每页 1 张图 —— 是扫描件。pdftotext 也会给空输出。**空的输出不等于没有内容。**

做法：渲染成图片后用 Read 工具看图转写。

```python
import pymupdf
doc = pymupdf.open(r"资料/油层物理/油层物理.pdf")
doc[0].get_pixmap(dpi=150).save(out_png)   # 输出到临时目录，别写进仓库
```

150 dpi 足够读清公式（实测线代试卷 1241×1754、油层物理 2665×2742 都清晰）。一次读一页，转写完再读下一页。

## 试卷与答案配对

线代的结构是 `试卷/YYYY.doc` 与 `答案/YYYY.doc` 成对，2007–2020 是 `.doc`，2021 是 `.docx`。

**答案文件的标题也是「评分标准」**（实测 `答案/2019.doc` 第一行和试卷一样），所以不能靠标题区分，靠目录名区分。答案里选择题的答案直接写在括号里（`（   A   ）`），填空题的答案跟在题干后。

没有答案的年份：如实标注，不要编。Python 科目的资料里就出现过「官方答案不可得」的情况。

## 已整理好的资料

`资料/Python课程资料库/` 已经是 Markdown，结构规整（`## X.1 考点地图` / `X.2 精讲` / `X.3 题型套路` / `X.4 易错清单` / `X.5 自测`），可以直接按章节转写。

那份 `交接文档-给网站开发.md` 里有平台机制备忘（验证码接口、提交按钮 id 等），**只读它的结构与待办，不要把平台机制抄进任何入库文件**。

## 抽取时容易错的地方

- **扫描件当成空文件**：先看 `len(text.strip())`，为 0 就走渲染看图。
- **私用区字符原样入库**：入库前搜一遍 `U+E000`–`U+F8FF`。
- **antiword 的 `[pic]` 当成题目内容**：那是丢失的公式，不是文字。
- **锁文件 `~$*`**：跳过。
- **题号 / 分值抄错**：分值必须与原卷一致，校验器的 P002 只查自洽（各题之和 = 大题总分），查不了「和原卷是否一致」。
- **选择题答案位置**：有的卷子答案在答案文件里，有的直接印在题后括号里，两种都要看。
