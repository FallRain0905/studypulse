/**
 * Markdown 教案 → ChapterTutorial JSON 转换器
 *
 * 资料库教案统一结构：
 *   ## X.1 考点地图   （表格）
 *   ## X.2 精讲       （### （n）小节标题 + 代码块 + 说明）
 *   ## X.3 题型套路   （表格）
 *   ## X.4 易错清单   （有序列表）
 *   ## X.5 自测       （编号题目 + 参考骨架引用）
 *   ## X.6 附：…      （可选，完整版才有）
 *
 * 输出 src/types/tutorial.ts 的 ChapterTutorial 结构。
 * 用法：node scripts/build-python-tutorials.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '资料', 'Python课程资料库');

/** 资料库章号 → 网站章号 */
const CHAPTER_MAP = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 10, 10: 11, 11: 12, 12: 13 };

/** 网站章号 → 标题与元信息 */
const META = {
  1: { title: '第 1 章 基础语法与输入输出', subtitle: 'print / input / 类型转换 / 运算符 / f-string / math' },
  2: { title: '第 2 章 字符串处理', subtitle: '索引切片 / 常用方法 / ASCII 互转 / 不可变性' },
  3: { title: '第 3 章 选择结构', subtitle: '关系与逻辑运算 / if-elif-else / 嵌套分支' },
  4: { title: '第 4 章 循环结构', subtitle: 'for & range / while / break & continue / 循环嵌套' },
  5: { title: '第 5 章 函数', subtitle: 'def & return / 默认参数 / 模块化 / 经典算法函数' },
  6: { title: '第 6 章 列表', subtitle: '常用方法 / 引用赋值 / 计数数组 / 二维列表 / 推导式' },
  7: { title: '第 7 章 字典、集合与元组', subtitle: '字典计数三件套 / get / 集合四运算 / 元组解包' },
  8: { title: '第 8 章 数据文件与 CSV', subtitle: 'with open / 路径 / CSV 读写 / 词频流程' },
  10: { title: '第 10 章 面向对象：类与对象', subtitle: 'class / __init__ / self / __str__ / getter-setter / 私有属性 / 多类组合' },
  11: { title: '第 11 章 Pandas 数据分析', subtitle: 'Series / DataFrame / loc & iloc / 布尔索引 / 统计 / read_csv & to_csv' },
  12: { title: '第 12 章 Matplotlib 数据可视化', subtitle: 'plot / scatter / 图表元素 / savefig / 图例位置' },
  13: { title: '第 13 章 Numpy 数值计算', subtitle: '数组创建 / 属性 / 索引切片 / 布尔索引 / axis 聚合 / argmax' },
};

/** 考试范围：按老师 2026-12 的《Python 数据分析考试说明》 */
const EXAM_SCOPE = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 10: true, 11: true, 12: true, 13: false };

const MINUTES = { 1: 120, 2: 110, 3: 120, 4: 130, 5: 100, 6: 110, 7: 110, 8: 120, 10: 150, 11: 160, 12: 130, 13: 130 };

/* ------------------------------ 解析工具 ------------------------------ */

function readMd(file) {
  return fs.readFileSync(file, 'utf-8').replace(/\r\n/g, '\n');
}

/** 按 `## ` 顶层小节切分（不含 `### `） */
function splitH2(md) {
  const lines = md.split('\n');
  const blocks = [];
  let cur = null;
  for (const line of lines) {
    const m = /^##\s+(.+)$/.exec(line);
    if (m && !line.startsWith('###')) {
      cur = { heading: m[1].trim(), body: [] };
      blocks.push(cur);
    } else if (cur) {
      cur.body.push(line);
    }
  }
  return blocks.map((b) => ({ heading: b.heading, body: b.body.join('\n').trim() }));
}

function findBlock(blocks, key) {
  return blocks.find((b) => b.heading.includes(key));
}

/** 解析 markdown 表格 → 二维数组（去掉表头与分隔行） */
function parseTable(body) {
  const rows = [];
  for (const line of body.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|') || !t.endsWith('|')) continue;
    if (/^\|[\s:|-]+\|$/.test(t)) continue; // 分隔行
    const cells = t.slice(1, -1).split('|').map((c) => c.trim());
    rows.push(cells);
  }
  return rows.slice(1); // 去掉表头
}

/** 去掉 markdown 强调符号 */
function plain(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/** 提取所有代码块 */
function extractCodeBlocks(body) {
  const out = [];
  const re = /```(\w*)\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    out.push({ lang: m[1] || 'python', code: m[2].replace(/\n$/, '') });
  }
  return out;
}

/** 代码块之后紧跟的「运行结果 / 样例输出 / 样例输入」文本块 */
function extractOutputs(body) {
  const out = [];
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const label = /^\*\*(运行结果|样例输出|样例输入|输出)\*\*\s*$/.exec(lines[i].trim());
    if (!label) continue;
    // 跳过空行，找到 ``` 块
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') j++;
    if (lines[j] && lines[j].trim().startsWith('```')) {
      const start = j + 1;
      let k = start;
      while (k < lines.length && !lines[k].trim().startsWith('```')) k++;
      out.push({ label: label[1], text: lines.slice(start, k).join('\n').replace(/\n$/, '') });
      i = k;
    }
  }
  return out;
}

/* --------------------------- 章节正文 → sections --------------------------- */

function buildSections(body, siteChapter) {
  const lines = body.split('\n');
  // 以 ### （n）… 作为小节起点
  const groups = [];
  let cur = null;
  for (const line of lines) {
    const m = /^###\s+(.+)$/.exec(line);
    if (m) {
      cur = { heading: m[1].trim(), body: [] };
      groups.push(cur);
    } else if (cur) {
      cur.body.push(line);
    }
  }

  return groups
    .map((g, idx) => {
      const raw = g.body.join('\n').trim();
      const codes = extractCodeBlocks(raw);
      const outputs = extractOutputs(raw);
      if (codes.length === 0) return null;

      // 去掉代码块后的散文部分，作为 concept
      const prose = raw
        .replace(/```[\s\S]*?```/g, '')
        .replace(/^\*\*(运行结果|样例输出|样例输入|输出)\*\*\s*$/gm, '')
        .replace(/^>\s?/gm, '')
        .trim();

      const title = plain(g.heading.replace(/^（\d+）\s*/, '').replace(/^\(\d+\)\s*/, ''));
      const mainCode = codes[0];
      const expected = outputs.find((o) => o.label === '运行结果' || o.label === '样例输出' || o.label === '输出');
      const stdinBlock = outputs.find((o) => o.label === '样例输入');

      // 逐行讲解：优先用代码里的中文注释，否则给出结构性说明
      const commentLines = mainCode.code
        .split('\n')
        .map((l, i) => ({ i: i + 1, m: /#\s*(.+)$/.exec(l) }))
        .filter((x) => x.m)
        .map((x) => `第 ${x.i} 行：${x.m[1].trim()}`);

      const lineByLine =
        commentLines.length > 0
          ? commentLines
          : [`本节共 ${mainCode.code.split('\n').length} 行代码，建议逐行手敲一遍。`];

      return {
        id: `ch${siteChapter}-s${idx + 1}-${slug(title)}`,
        title,
        concept: prose || `本节讲解：${title}。请对照下方代码逐行阅读。`,
        keyRules: extractRules(prose),
        codeDemo: {
          title,
          code: mainCode.code,
          expectedOutput: expected ? expected.text : '（本节代码在控制台无固定输出，请以实际运行为准）',
          ...(stdinBlock ? { stdin: stdinBlock.text } : {}),
          lineByLine,
        },
      };
    })
    .filter(Boolean);
}

/** 从散文中抽取「关键点」：列表项、表格要点、**加粗** 句 */
function extractRules(prose) {
  const rules = [];
  const lines = prose.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-*]\s+/.test(line) || /^\d+[.)、]\s+/.test(line)) {
      const t = line.replace(/^[-*]\s+/, '').replace(/^\d+[.)、]\s+/, '');
      if (t) rules.push(t);
      continue;
    }
    if (/^>/.test(line)) continue;
  }
  // 兜底：用加粗短语
  if (rules.length === 0) {
    for (const m of prose.matchAll(/\*\*(.+?)\*\*/g)) {
      const t = m[1].trim();
      if (t && t.length <= 60) rules.push(t);
      if (rules.length >= 4) break;
    }
  }
  return rules.slice(0, 8);
}

function slug(s) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'section'
  );
}

/* --------------------------- 自测 → workedExamples --------------------------- */

/**
 * 自测题的完整参考答案。
 *
 * 资料库正文里，自测题只给了一句「参考：…」骨架（第 4 章）或干脆没有（第 5~8 章），
 * 直接转成 JSON 会导致教案里「例题答案」显示成占位符。这里按章节 + 题号补上
 * 完整可运行代码，并已用 Python 实跑校验 sampleOutput。
 */
const WORKED_ANSWER_OVERRIDES = {
  4: [
    {
      code: `count = 0
for i in range(7, 101, 7):
    print(i, end='\\t')
    count += 1
    if count % 5 == 0:
        print()`,
      stdin: '',
      sampleOutput: '7\t14\t21\t28\t35\t\n42\t49\t56\t63\t70\t\n77\t84\t91\t98\t',
      walkthrough: [
        { lines: 'range(7, 101, 7)', explanation: '从 7 开始、步长 7，正好遍历 1~100 内所有 7 的倍数（含 7，不含 101）。' },
        { lines: "print(i, end='\\t')", explanation: 'end 改成制表符，让数字横向排列不换行。' },
        { lines: 'if count % 5 == 0: print()', explanation: '每输出满 5 个就补一个换行，实现「每行 5 个」。' },
      ],
      mistakes: ['忘记 end="\\t" 导致每个数字占一行', '计数换行写成 count % 4，行内个数不对'],
    },
    {
      code: `n = int(input())
p = 1
for i in range(1, n + 1):
    p *= i
print(p)`,
      stdin: '5\n',
      sampleOutput: '120',
      walkthrough: [
        { lines: 'p = 1', explanation: '累乘从 1 开始，不能写 0，否则结果永远是 0。' },
        { lines: 'range(1, n + 1)', explanation: '包含 1 到 n；range 不含尾，所以要 +1。' },
        { lines: 'p *= i', explanation: '依次乘 1、2、…、n。n=0 时循环体不执行，直接输出 1，符合 0!=1。' },
      ],
      mistakes: ['p 初始化成 0，结果恒为 0', 'range 写成 range(n) 漏掉 n 本身'],
    },
    {
      code: `total = 0
count = 0
mx = None
while True:
    x = int(input())
    if x == -1:
        break
    total += x
    count += 1
    if mx is None or x > mx:
        mx = x
if count == 0:
    print("no data")
else:
    print(mx)
    print(f"{total / count:.2f}")`,
      stdin: '3\n8\n5\n-1\n',
      sampleOutput: '8\n5.33',
      walkthrough: [
        { lines: 'while True + break', explanation: '数据个数未知、由哨兵决定结束，用哨兵循环。' },
        { lines: 'if x == -1: break', explanation: '哨兵判断必须放在累加之前，-1 不参与统计。' },
        { lines: 'mx is None or x > mx', explanation: '用 None 表示「还没读到数据」，避免把 0 当成初始最大值。' },
        { lines: 'if count == 0', explanation: '先判空再求平均，防止 0 做除数。' },
      ],
      mistakes: ['最大值初始化为 0，遇到全负数时结果错误', '哨兵 -1 被计入总和/个数', '忘记保留两位小数'],
    },
    {
      code: `def is_prime(n):
    if n < 2:
        return False
    i = 2
    while i * i <= n:
        if n % i == 0:
            return False
        i += 1
    return True


for n in range(100, 201):
    if is_prime(n):
        print(n)
        break`,
      stdin: '',
      sampleOutput: '101',
      walkthrough: [
        { lines: 'i * i <= n', explanation: '试除到 √n 即可，比循环到 n 快得多。' },
        { lines: 'for n in range(100, 201)', explanation: '100~200 闭区间，range 不含尾所以写 201。' },
        { lines: 'print(n); break', explanation: '找到第一个素数就输出并跳出，不需要继续。' },
      ],
      mistakes: ['is_prime 漏判 n < 2', '试除到 n 而不是 √n（不影响正确性但慢）', '忘记 break 导致输出全部素数'],
    },
  ],
  10: [
    {
      "code": "class Rectangle:\n    def __init__(self, w, h):\n        self.w = w\n        self.h = h\n\n    def getArea(self):\n        return self.w * self.h\n\n    def getPerimeter(self):\n        return 2 * (self.w + self.h)\n\n\nw, h = map(float, input().split())\nr = Rectangle(w, h)\nprint(f\"面积: {r.getArea():.2f}\")\nprint(f\"周长: {r.getPerimeter():.2f}\")",
      "stdin": "3 4\n",
      "sampleOutput": "面积: 12.00\n周长: 14.00",
      "walkthrough": [
        {
          "lines": "class Rectangle:",
          "explanation": "类名大驼峰；__init__ 里用 self.w / self.h 存数据域。"
        },
        {
          "lines": "def getArea(self):",
          "explanation": "成员方法第一个参数恒为 self；调用时不传 self。"
        },
        {
          "lines": "r = Rectangle(w, h)",
          "explanation": "创建对象：传 __init__ 的参数，不传 self。"
        },
        {
          "lines": "f\"{r.getArea():.2f}\"",
          "explanation": "题目要求保留 2 位小数，用 .2f 格式化。"
        }
      ],
      "mistakes": [
        "方法定义漏写 self",
        "调用写成 r.getArea(r)（多传了 self）",
        "输出漏掉 .2f 或多余空格"
      ]
    },
    {
      "code": "class BankAccount:\n    def __init__(self, balance=0):\n        self.__balance = balance\n\n    def deposit(self, amount):\n        if amount > 0:\n            self.__balance += amount\n\n    def withdraw(self, amount):\n        if amount <= self.__balance:\n            self.__balance -= amount\n        else:\n            print(\"余额不足\")\n\n    def getBalance(self):\n        return self.__balance\n\n\nbalance = int(input())\nop_count = int(input())\naccount = BankAccount(balance)\nfor _ in range(op_count):\n    op, amount = input().split()\n    if op == \"d\":\n        account.deposit(int(amount))\n    else:\n        account.withdraw(int(amount))\nprint(\"余额:\", account.getBalance())",
      "stdin": "100\n4\nd 50\nd -5\nw 30\nw 500\n",
      "sampleOutput": "余额不足\n余额: 120",
      "walkthrough": [
        {
          "lines": "self.__balance",
          "explanation": "双下划线前缀让属性在类外不能直接访问，实现封装。"
        },
        {
          "lines": "if amount > 0:",
          "explanation": "存款只接受正数，避免负数把余额扣掉。"
        },
        {
          "lines": "if amount <= self.__balance:",
          "explanation": "取款前先判断余额是否足够，否则提示余额不足。"
        },
        {
          "lines": "for _ in range(op_count):",
          "explanation": "按操作条数循环读入 d/w（存/取）与金额。"
        }
      ],
      "mistakes": [
        "私有属性写成 __balance 后在类外直接访问（AttributeError）",
        "取款忘记判断余额",
        "把 'd' 与 'w' 判断写反"
      ]
    },
    {
      "code": "import math\n\n\nclass Fraction:\n    def __init__(self, num, den):\n        self.num = num\n        self.den = den\n\n    def simplify(self):\n        g = math.gcd(self.num, self.den)\n        self.num //= g\n        self.den //= g\n\n    def __str__(self):\n        return f\"{self.num}/{self.den}\"\n\n\na, b = map(int, input().split())\nf = Fraction(a, b)\nf.simplify()\nprint(f)",
      "stdin": "12 18\n",
      "sampleOutput": "2/3",
      "walkthrough": [
        {
          "lines": "math.gcd(self.num, self.den)",
          "explanation": "用最大公约数同时约掉分子分母。"
        },
        {
          "lines": "self.num //= g",
          "explanation": "约分用整除 //，不能写 /（会变成小数）。"
        },
        {
          "lines": "def __str__(self):",
          "explanation": "print(对象) 时自动调用，必须 return 字符串而不是 print。"
        }
      ],
      "mistakes": [
        "__str__ 里用 print 导致输出 None",
        "约分用 / 得到浮点数",
        "忘记先 import math"
      ]
    },
    {
      "code": "class Clock:\n    def __init__(self, h, m):\n        self.h = h\n        self.m = m\n\n    def addMinutes(self, n):\n        total = self.h * 60 + self.m + n\n        self.h = (total // 60) % 24\n        self.m = total % 60\n\n    def __str__(self):\n        return f\"{self.h:02d}:{self.m:02d}\"\n\n\nh, m = map(int, input().split())\nn = int(input())\nc = Clock(h, m)\nc.addMinutes(n)\nprint(c)",
      "stdin": "23 50\n30\n",
      "sampleOutput": "00:20",
      "walkthrough": [
        {
          "lines": "total = self.h * 60 + self.m + n",
          "explanation": "先统一换算成分钟，避免分别处理进位时出错。"
        },
        {
          "lines": "(total // 60) % 24",
          "explanation": "小时数对 24 取模，实现 24 时归零。"
        },
        {
          "lines": "total % 60",
          "explanation": "分钟数对 60 取余。"
        },
        {
          "lines": "{self.h:02d}",
          "explanation": "补零到两位，输出 00:20 而不是 0:20。"
        }
      ],
      "mistakes": [
        "小时忘记 % 24",
        "分钟没有补零",
        "分别加小时和分钟导致进位错误"
      ]
    }
  ],
  11: [
    {
      "code": "import pandas as pd\n\ns = pd.Series([int(x) for x in input().split()])\nprint(\"前3个:\", s.head(3).tolist())\nprint(\"元素个数:\", s.size)\nprint(f\"平均值: {s.mean():.2f}\")\nprint(\"最大值索引:\", s.idxmax())",
      "stdin": "88 92 75 85\n",
      "sampleOutput": "前3个: [88, 92, 75]\n元素个数: 4\n平均值: 85.00\n最大值索引: 1",
      "walkthrough": [
        {
          "lines": "pd.Series([...])",
          "explanation": "列表创建 Series，默认索引 0,1,2,…。"
        },
        {
          "lines": "s.head(3).tolist()",
          "explanation": "head 取前 3 个；tolist() 转普通列表，输出稳定不随版本变化。"
        },
        {
          "lines": "s.size / s.mean()",
          "explanation": "size 是元素个数；mean() 求平均。"
        },
        {
          "lines": "s.idxmax()",
          "explanation": "返回最大值所在的索引标签，不是最大值本身。"
        }
      ],
      "mistakes": [
        "把 idxmax() 当成最大值",
        "用 len(s) 与 s.size 混淆（两者等价但考点是属性）",
        "平均值忘记 .2f"
      ]
    },
    {
      "code": "import pandas as pd\n\ndf = pd.DataFrame({\n    'name': ['A', 'B', 'C', 'D'],\n    'score': [85, 92, 78, 95],\n    'age': [20, 21, 19, 22],\n})\nprint(\"形状:\", df.shape)\nprint(\"列名:\", list(df.columns))\nprint(f\"score 平均值: {df['score'].mean():.2f}\")\nprint(\"score > 80 的姓名:\", df[df['score'] > 80]['name'].tolist())",
      "stdin": "",
      "sampleOutput": "形状: (4, 3)\n列名: ['name', 'score', 'age']\nscore 平均值: 87.50\nscore > 80 的姓名: ['A', 'B', 'D']",
      "walkthrough": [
        {
          "lines": "df.shape",
          "explanation": "返回 (行数, 列数) 元组。"
        },
        {
          "lines": "list(df.columns)",
          "explanation": "转成普通列表，避免输出 Index([...]) 形式。"
        },
        {
          "lines": "df[df['score'] > 80]",
          "explanation": "布尔索引筛选行；条件要写完整 df['score']，不能只写 score。"
        },
        {
          "lines": "[...]['name'].tolist()",
          "explanation": "在筛选结果上取 name 列再转列表。"
        }
      ],
      "mistakes": [
        "df[score > 80] 少了 df 前缀",
        "list() 漏写导致输出 Index 对象",
        "多条件忘记用 & 并加括号"
      ]
    },
    {
      "code": "import pandas as pd\n\ndf = pd.DataFrame({\n    'name': ['A', 'B', 'C', 'D'],\n    'score': [85, 92, 78, 95],\n    'age': [20, 21, 19, 22],\n})\nprint(df.iloc[[1, 3], [0, 1]].to_string(index=False))",
      "stdin": "",
      "sampleOutput": "name  score\n   B     92\n   D     95",
      "walkthrough": [
        {
          "lines": "iloc[[1, 3], [0, 1]]",
          "explanation": "iloc 按整数位置取值；不连续的行列要用列表，不能用切片。"
        },
        {
          "lines": "[1, 3]",
          "explanation": "第 2、4 行（位置从 0 开始）。"
        },
        {
          "lines": "[0, 1]",
          "explanation": "第 1、2 列（name 与 score）。"
        },
        {
          "lines": "to_string(index=False)",
          "explanation": "输出表格时隐藏行号，便于对照题目。"
        }
      ],
      "mistakes": [
        "用切片 iloc[1:4] 取不到不连续行",
        "把 iloc 与 loc 混用",
        "位置从 1 开始数"
      ]
    },
    {
      "code": "import pandas as pd\n\n# 沙盒里没有 iris.csv，这里先生成一份同样的样例；真实考试直接读题目提供的文件\nwith open('iris.csv', 'w', encoding='utf-8') as f:\n    f.write('Sepal.Length,Sepal.Width,Petal.Length,Petal.Width\\n')\n    f.write('5.1,3.5,1.4,0.2\\n')\n    f.write('4.9,3.0,1.4,0.2\\n')\n    f.write('6.2,3.4,5.4,2.3\\n')\n\ndf = pd.read_csv('iris.csv')\nmean = df['Sepal.Length'].mean()\nminv = df['Sepal.Length'].min()\nmaxv = df['Sepal.Length'].max()\n\nwith open('result.txt', 'w', encoding='utf-8') as f:\n    f.write(f\"平均值: {mean:.2f}, 最小值: {minv:.2f}, 最大值: {maxv:.2f}\")\n\nprint(open('result.txt', encoding='utf-8').read())",
      "stdin": "",
      "sampleOutput": "平均值: 5.40, 最小值: 4.90, 最大值: 6.20",
      "walkthrough": [
        {
          "lines": "pd.read_csv('iris.csv')",
          "explanation": "读入 CSV；考试环境里文件由题目提供。"
        },
        {
          "lines": "df['Sepal.Length'].mean()",
          "explanation": "先取列再聚合，均值/最小/最大各算一次。"
        },
        {
          "lines": "with open(..., 'w')",
          "explanation": "写文本文件用 w 模式，记得 encoding='utf-8'。"
        },
        {
          "lines": "f\"平均值: {mean:.2f}, ...\"",
          "explanation": "严格按题目要求的格式，三位统计用逗号加空格分隔。"
        }
      ],
      "mistakes": [
        "漏写 encoding 导致中文乱码",
        "to_csv 与手写文本格式混用",
        "格式里逗号/空格与题目不一致"
      ]
    },
    {
      "code": "import pandas as pd\n\ndf = pd.DataFrame({\n    'name': ['A', 'B', 'C', 'D'],\n    'score': [85, 92, 78, 95],\n    'age': [20, 21, 19, 22],\n})\ndf['total'] = df['score'] + df['age']\nresult = df.sort_values(by='total', ascending=False)[['name', 'total']]\nprint(result.to_string(index=False))",
      "stdin": "",
      "sampleOutput": "name  total\n   D    117\n   B    113\n   A    105\n   C     97",
      "walkthrough": [
        {
          "lines": "df['total'] = df['score'] + df['age']",
          "explanation": "直接对两列做向量化加法，无需循环。"
        },
        {
          "lines": "sort_values(by='total', ascending=False)",
          "explanation": "按 total 降序排序，返回新表。"
        },
        {
          "lines": "[['name', 'total']]",
          "explanation": "取多列要用双层方括号，返回 DataFrame。"
        }
      ],
      "mistakes": [
        "取多列写成单层括号 df['name','total']",
        "忘记 ascending=False",
        "排序后忘了只保留两列"
      ]
    }
  ],
  12: [
    {
      "code": "import matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\n\ny = list(map(int, input().split()))\nx = list(range(len(y)))\n\nplt.plot(x, y, marker='s', color='blue', label='value')\nplt.title('My Line')\nplt.xlabel('index')\nplt.ylabel('value')\nplt.savefig('f.png')\nprint('已保存 f.png')",
      "stdin": "2 3 5 8 12\n",
      "sampleOutput": "已保存 f.png",
      "walkthrough": [
        {
          "lines": "matplotlib.use('Agg')",
          "explanation": "无头后端，服务器/沙盒里才能正常保存图片。"
        },
        {
          "lines": "marker='s', color='blue'",
          "explanation": "方形标记、蓝色，按题目要求设置。"
        },
        {
          "lines": "plt.xlabel('index')",
          "explanation": "x 轴是下标，y 轴是数值。"
        },
        {
          "lines": "plt.savefig('f.png')",
          "explanation": "先保存再 show；show 之后画布会被清空。"
        }
      ],
      "mistakes": [
        "忘记 Agg 后端导致报 display 错误",
        "savefig 写在 show 之后",
        "marker/color 参数名写错"
      ]
    },
    {
      "code": "import matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\nimport numpy as np\n\nx = np.linspace(-3, 3, 100)\ny = np.cos(x)\n\nplt.figure(figsize=(6, 4))\nplt.plot(x, y, color='orange', linestyle='--', lw=1.5, label='cos(x)')\nplt.grid()\nplt.legend(loc='upper right')\nplt.savefig('f.eps')\nprint('已保存 f.eps')",
      "stdin": "",
      "sampleOutput": "已保存 f.eps",
      "walkthrough": [
        {
          "lines": "np.linspace(-3, 3, 100)",
          "explanation": "等距取 100 个点，含首含尾。"
        },
        {
          "lines": "plt.figure(figsize=(6, 4))",
          "explanation": "画布尺寸必须在绘图前设置。"
        },
        {
          "lines": "linestyle='--', lw=1.5",
          "explanation": "虚线 + 线宽 1.5。"
        },
        {
          "lines": "plt.legend(loc='upper right')",
          "explanation": "图例必须在 plot 之后调用，才会带上 label。"
        }
      ],
      "mistakes": [
        "legend 写在 plot 之前导致图例为空",
        "figsize 写成列表",
        "忘记 plt.grid()"
      ]
    },
    {
      "code": "import matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\n\nnames = ['A', 'B', 'C', 'D']\nscores = [78, 92, 65, 88]\n\nplt.scatter(range(4), scores, marker='^', c='g', s=60, label='scores')\nplt.xticks(range(4), names)\nplt.ylim(0, 100)\nplt.legend()\nplt.savefig('f.jpg')\nprint('已保存 f.jpg')",
      "stdin": "",
      "sampleOutput": "已保存 f.jpg",
      "walkthrough": [
        {
          "lines": "marker='^', c='g', s=60",
          "explanation": "三角形、绿色、点大小 60。"
        },
        {
          "lines": "plt.xticks(range(4), names)",
          "explanation": "两个参数：刻度位置 + 刻度文字。"
        },
        {
          "lines": "plt.ylim(0, 100)",
          "explanation": "Y 轴范围用两个位置参数。"
        },
        {
          "lines": "plt.legend()",
          "explanation": "scatter 也支持 label，配合 legend 显示图例。"
        }
      ],
      "mistakes": [
        "xticks 只传了文字没传位置",
        "ylim 写成列表",
        "点大小参数写成 size 而不是 s"
      ]
    },
    {
      "code": "import matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\nimport pandas as pd\n\n# 沙盒里没有 iris.csv，先写一份样例；真实考试直接读题目提供的文件\nwith open('iris.csv', 'w', encoding='utf-8') as f:\n    f.write('Species,Sepal.Length,Sepal.Width,Petal.Length,Petal.Width\\n')\n    f.write('virginica,6.3,3.3,6.0,2.5\\n')\n    f.write('virginica,5.8,2.7,5.1,1.9\\n')\n    f.write('setosa,5.1,3.5,1.4,0.2\\n')\n\ndf = pd.read_csv('iris.csv')\nsub = df[df['Species'] == 'virginica']\n\nplt.scatter(sub.iloc[:, 1], sub.iloc[:, 3], marker='D', c='m', label='virginica')\nplt.legend()\nplt.savefig('f.png')\nprint('已保存 f.png')",
      "stdin": "",
      "sampleOutput": "已保存 f.png",
      "walkthrough": [
        {
          "lines": "df[df['Species'] == 'virginica']",
          "explanation": "布尔索引按品种筛选。"
        },
        {
          "lines": "sub.iloc[:, 1]",
          "explanation": "第 2 列（花萼长度），第 1 列是 Species 标签。"
        },
        {
          "lines": "sub.iloc[:, 3]",
          "explanation": "第 4 列（花瓣长度）。"
        },
        {
          "lines": "marker='D', c='m'",
          "explanation": "菱形、紫色。"
        }
      ],
      "mistakes": [
        "iloc 列号从 1 开始数错",
        "条件写成 = 而不是 ==",
        "忘记 legend 导致图例不显示"
      ]
    }
  ],
  13: [
    {
      "code": "import numpy as np\n\nn, m = map(int, input().split())\nx = np.linspace(n, m, 5)\nprint(x)\nprint(np.round(np.sqrt(x), 2))",
      "stdin": "1 9\n",
      "sampleOutput": "[1. 3. 5. 7. 9.]\n[1.   1.73 2.24 2.65 3.  ]",
      "walkthrough": [
        {
          "lines": "np.linspace(n, m, 5)",
          "explanation": "生成 5 个等距数，含首含尾。"
        },
        {
          "lines": "np.sqrt(x)",
          "explanation": "对数组每个元素开方，返回新数组。"
        },
        {
          "lines": "np.round(..., 2)",
          "explanation": "保留 2 位小数。"
        }
      ],
      "mistakes": [
        "linspace 参数顺序写成 (起始, 步长, 个数)",
        "以为 linspace 不含尾",
        "忘记 np.round"
      ]
    },
    {
      "code": "import numpy as np\n\nnp.random.seed(7)\na = np.random.randint(10, 50, (3, 4))\nprint(\"形状:\", a.shape)\nprint(\"全部最大值:\", np.max(a))\nprint(\"每行最大值:\", np.max(a, axis=1))\nprint(\"每列最大值:\", np.max(a, axis=0))",
      "stdin": "",
      "sampleOutput": "形状: (3, 4)\n全部最大值: 49\n每行最大值: [35 49 36]\n每列最大值: [33 49 38 36]",
      "walkthrough": [
        {
          "lines": "np.random.seed(7)",
          "explanation": "固定随机种子，保证结果可复现。"
        },
        {
          "lines": "np.random.randint(10, 50, (3, 4))",
          "explanation": "左闭右开区间 [10, 50)，形状用元组。"
        },
        {
          "lines": "axis=1",
          "explanation": "沿列方向聚合，得到每行一个值。"
        },
        {
          "lines": "axis=0",
          "explanation": "沿行方向聚合，得到每列一个值。"
        }
      ],
      "mistakes": [
        "形状写成 randint(10, 50, 3, 4)",
        "axis 方向记反",
        "忘记 seed 导致每次结果不同"
      ]
    },
    {
      "code": "import numpy as np\n\na = np.arange(1, 21).reshape(4, 5)\nprint(\"第2列:\", a[:, 1])\nprint(\"最后一行:\", a[-1])\nprint(\"偶数:\", a[a % 2 == 0])\nprint(\"大于10:\", a[a > 10])",
      "stdin": "",
      "sampleOutput": "第2列: [ 2  7 12 17]\n最后一行: [16 17 18 19 20]\n偶数: [ 2  4  6  8 10 12 14 16 18 20]\n大于10: [11 12 13 14 15 16 17 18 19 20]",
      "walkthrough": [
        {
          "lines": "np.arange(1, 21).reshape(4, 5)",
          "explanation": "1~20 共 20 个数，重排成 4 行 5 列。"
        },
        {
          "lines": "a[:, 1]",
          "explanation": "所有行的第 1 号列（第 2 列）。"
        },
        {
          "lines": "a[-1]",
          "explanation": "最后一行。"
        },
        {
          "lines": "a[a % 2 == 0]",
          "explanation": "布尔索引，直接取出满足条件的元素（展平成一维）。"
        }
      ],
      "mistakes": [
        "reshape 行列数乘积不等于 20",
        "a[:, 1] 当成第 1 列（从 0 开始）",
        "布尔组合用 and 而不是 &"
      ]
    },
    {
      "code": "import numpy as np\n\nn = int(input())\na = np.zeros((n, n), dtype=int)\nfor i in range(n):\n    a[i, i] = 1\nprint(a)",
      "stdin": "3\n",
      "sampleOutput": "[[1 0 0]\n [0 1 0]\n [0 0 1]]",
      "walkthrough": [
        {
          "lines": "np.zeros((n, n), dtype=int)",
          "explanation": "形状必须是元组；dtype=int 让输出是整数。"
        },
        {
          "lines": "a[i, i] = 1",
          "explanation": "行号等于列号的位置就是对角线。"
        },
        {
          "lines": "print(a)",
          "explanation": "直接打印二维数组，按行列对齐输出。"
        }
      ],
      "mistakes": [
        "np.zeros(n, n) 少一层括号",
        "没指定 dtype=int 输出成 0. 1.",
        "对角线下标写成 a[i, n-i]"
      ]
    },
    {
      "code": "import numpy as np\n\nnp.random.seed(0)\nx = np.random.random(100)\nbig = x[x > 0.5]\nprint(\"大于0.5的个数:\", len(big))\nprint(f\"平均值: {big.mean():.2f}\")",
      "stdin": "",
      "sampleOutput": "大于0.5的个数: 49\n平均值: 0.73",
      "walkthrough": [
        {
          "lines": "np.random.random(100)",
          "explanation": "生成 100 个 [0, 1) 随机小数。"
        },
        {
          "lines": "x[x > 0.5]",
          "explanation": "布尔索引取出大于 0.5 的元素。"
        },
        {
          "lines": "len(big)",
          "explanation": "统计个数。"
        },
        {
          "lines": "big.mean()",
          "explanation": "对筛选后的子集求平均。"
        }
      ],
      "mistakes": [
        "忘记 seed 导致结果不可复现",
        "用 sum/count 手写循环而不是向量化",
        "平均值忘记 .2f"
      ]
    }
  ],
};

function buildWorkedExamples(body, siteChapter) {
  const lines = body.split('\n');
  const items = [];
  let cur = null;
  for (const line of lines) {
    const m = /^\*\*(\d+)\.\*\*\s*(.+)$/.exec(line.trim());
    if (m) {
      cur = { no: Number(m[1]), text: [m[2]] };
      items.push(cur);
      continue;
    }
    if (cur) {
      if (/^>\s?/.test(line) || /^##\s/.test(line)) {
        cur = null;
        continue;
      }
      if (line.trim() === '') continue;
      cur.text.push(line.trim());
    }
  }
  if (items.length === 0) return [];

  // 参考骨架：> 1) … > 2) …（多行版）
  const skeleton = [];
  for (const line of body.split('\n')) {
    const m = /^>\s*(\d+)\)\s*(.+)$/.exec(line.trim());
    if (m) skeleton[Number(m[1]) - 1] = m[2].trim();
  }
  // 单行版：> 参考：1) … ；2) … ；3) …
  for (const line of body.split('\n')) {
    const t = line.trim().replace(/^>\s*/, '');
    if (!/^参考[:：]/.test(t)) continue;
    const rest = t.replace(/^参考[:：]\s*/, '');
    const parts = rest.split(/[；;]\s*(?=\d+\))/);
    for (const part of parts) {
      const m = /^(\d+)\)\s*([\s\S]+)$/.exec(part.trim());
      if (m) skeleton[Number(m[1]) - 1] = m[2].trim();
    }
  }

  const overrides = WORKED_ANSWER_OVERRIDES[siteChapter] ?? [];

  return items.map((it, idx) => {
    const statement = it.text.join('\n').trim();
    const hint = skeleton[idx] || '';
    const difficulty = idx >= items.length - 1 ? '综合压轴' : idx >= 1 ? '常考' : '入门';
    const ov = overrides[idx];

    const base = {
      id: `ch${siteChapter}-we${idx + 1}-${slug(statement.slice(0, 20))}`,
      title: `自测题 ${it.no}：${plain(statement).slice(0, 34)}${plain(statement).length > 34 ? '…' : ''}`,
      difficulty,
      source: `资料库 ${META[siteChapter].title} 自测题`,
      problemStatement: statement,
    };

    if (ov) {
      return {
        ...base,
        thinkingSteps: [
          ...ov.walkthrough.map((w) => `${w.lines}：${w.explanation}`),
          '输出格式严格对齐题面样例。',
        ],
        code: ov.code,
        ...(ov.stdin ? { stdin: ov.stdin } : {}),
        sampleOutput: ov.sampleOutput,
        codeWalkthrough: ov.walkthrough,
        commonMistakes: ov.mistakes,
        variationTip: '考试常把同一考点换数据或换情境，核心套路不变。',
      };
    }

    return {
      ...base,
      thinkingSteps: hint
        ? [`参考骨架：${hint}`, '按题目要求拆解为「读入 → 处理 → 输出」三步。', '输出格式严格对齐题面样例。']
        : ['按题目要求拆解为「读入 → 处理 → 输出」三步。', '输出格式严格对齐题面样例。'],
      code: hint
        ? `# 参考骨架（需自行补全为完整可运行代码）\n${hint}`
        : '# 请在此自行编写完整代码',
      sampleOutput: '（请自行运行验证，输出需与题面样例一致）',
      codeWalkthrough: [{ lines: '整体思路', explanation: hint || '对照考点地图中的对应套路实现。' }],
      commonMistakes: ['输出格式与样例不一致（多余空格、换行、小数位数）'],
      variationTip: '考试常把同一考点换数据或换情境，核心套路不变。',
    };
  });
}

/* ------------------ 第 1~3 章变体：语法要点 / 例题 / 作业题 ------------------ */

/** 把「### 标题 + 正文」切成组 */
function splitH3(body) {
  const lines = body.split('\n');
  const groups = [];
  let cur = null;
  for (const line of lines) {
    const m = /^###\s+(.+)$/.exec(line);
    if (m) {
      cur = { heading: m[1].trim(), body: [] };
      groups.push(cur);
    } else if (cur) {
      cur.body.push(line);
    }
  }
  return groups.map((g) => ({ heading: g.heading, body: g.body.join('\n').trim() }));
}

/** 第 1~3 章：语法要点 → sections；例题 → workedExamples */
function convertVariantA(blocks, siteChapter) {
  const meta = META[siteChapter];

  const goalBlock = blocks.find((b) => b.heading.includes('教学目标'));
  const syntaxBlock = blocks.find((b) => b.heading.includes('语法要点'));
  const exampleBlock = blocks.find((b) => b.heading.includes('例题'));
  const pitfallBlock = blocks.find((b) => b.heading.includes('易错点'));
  const hwBlock = blocks.find((b) => b.heading.includes('作业题'));
  const checklistBlock = blocks.find((b) => b.heading.includes('自测清单'));

  const learningGoals = goalBlock
    ? goalBlock.body
        .split('\n')
        .map((l) => /^-\s+(.+)$/.exec(l.trim()))
        .filter(Boolean)
        .map((m) => plain(m[1]))
    : [];

  // ---- sections ← 语法要点 ----
  const sections = [];
  if (syntaxBlock) {
    for (const [idx, g] of splitH3(syntaxBlock.body).entries()) {
      const codes = extractCodeBlocks(g.body);
      if (codes.length === 0) continue;
      const outputs = extractOutputs(g.body);
      const title = plain(g.heading.replace(/^\d+\.\d+\s*/, ''));
      const prose = g.body
        .replace(/```[\s\S]*?```/g, '')
        .replace(/^\*\*(运行结果|样例输出|样例输入|输出)\*\*\s*$/gm, '')
        .replace(/^>\s?/gm, '')
        .trim();
      const expected = outputs.find((o) => o.label === '运行结果' || o.label === '样例输出' || o.label === '输出');
      const stdinBlock = outputs.find((o) => o.label === '样例输入');
      const code = codes[0].code;
      const commentLines = code
        .split('\n')
        .map((l, i) => ({ i: i + 1, m: /#\s*(.+)$/.exec(l) }))
        .filter((x) => x.m)
        .map((x) => `第 ${x.i} 行：${x.m[1].trim()}`);
      sections.push({
        id: `ch${siteChapter}-s${idx + 1}-${slug(title)}`,
        title,
        concept: prose || `本节讲解：${title}。`,
        keyRules: extractRules(prose),
        codeDemo: {
          title,
          code,
          expectedOutput: expected ? expected.text : '（请自行运行查看输出）',
          ...(stdinBlock ? { stdin: stdinBlock.text } : {}),
          lineByLine:
            commentLines.length > 0
              ? commentLines
              : [`本节共 ${code.split('\n').length} 行代码，建议逐行手敲一遍。`],
        },
      });
    }
  }

  // ---- workedExamples ← 例题（自带完整代码 + 样例） ----
  const workedExamples = [];
  if (exampleBlock) {
    for (const [idx, g] of splitH3(exampleBlock.body).entries()) {
      const codes = extractCodeBlocks(g.body);
      if (codes.length === 0) continue;
      const outputs = extractOutputs(g.body);
      const title = plain(g.heading.replace(/^例\s*\d+\s*[：:]\s*/, ''));
      const prose = g.body
        .replace(/```[\s\S]*?```/g, '')
        .replace(/^\*\*(运行结果|样例输出|样例输入|输出)\*\*\s*$/gm, '')
        .trim();
      const descLines = prose.split('\n').map((l) => l.trim()).filter(Boolean);
      const noteLine = descLines.find((l) => l.startsWith('>'));
      const problem = descLines.filter((l) => !l.startsWith('>')).join('\n');
      const expected = outputs.find((o) => o.label === '样例输出' || o.label === '运行结果' || o.label === '输出');
      const stdinBlock = outputs.find((o) => o.label === '样例输入');
      const code = codes[0].code;
      const commentLines = code
        .split('\n')
        .map((l, i) => ({ i: i + 1, m: /#\s*(.+)$/.exec(l) }))
        .filter((x) => x.m);
      workedExamples.push({
        id: `ch${siteChapter}-we${idx + 1}-${slug(title)}`,
        title: `例题 ${idx + 1}：${title}`,
        difficulty: idx >= 5 ? '综合压轴' : idx >= 2 ? '常考' : '入门',
        source: `资料库 ${meta.title} 精讲例题`,
        problemStatement: problem || title,
        thinkingSteps: [
          `考点：${title}`,
          '读题明确输入格式（空格分隔 / 逗号分隔 / 单值）。',
          '按「读入 → 计算 → 按样例格式输出」三步实现。',
        ],
        code,
        ...(stdinBlock ? { stdin: stdinBlock.text } : {}),
        sampleOutput: expected ? expected.text : '',
        codeWalkthrough:
          commentLines.length > 0
            ? commentLines.map((c) => ({ lines: `第 ${c.i} 行`, explanation: c.m[1].trim() }))
            : [{ lines: '整体思路', explanation: problem || title }],
        commonMistakes: noteLine ? [plain(noteLine.replace(/^>\s*/, ''))] : ['输出格式与样例不一致'],
        variationTip: '同一考点换数据或换情境，核心写法不变。',
      });
    }
  }

  // ---- 作业题 → 追加为练习（无答案，留给用户自测） ----
  const homeworkTitles = [];
  if (hwBlock) {
    for (const g of splitH3(hwBlock.body)) homeworkTitles.push(plain(g.heading));
  }

  // ---- 速查小抄 ← 自测清单 + 易错点 ----
  const summaryCheatsheet = [];
  if (checklistBlock) {
    for (const l of checklistBlock.body.split('\n')) {
      const m = /^-\s+\[[ x]\]\s+(.+)$/.exec(l.trim());
      if (m) summaryCheatsheet.push({ label: plain(m[1]), snippet: '自查项', note: '自测清单' });
    }
  }

  const pitfalls = pitfallBlock
    ? pitfallBlock.body
        .split('\n')
        .map((l) => /^-\s+(.+)$/.exec(l.trim()))
        .filter(Boolean)
        .map((m) => plain(m[1]))
    : [];

  if (pitfalls.length > 0 && sections.length > 0) {
    const per = Math.ceil(pitfalls.length / Math.min(sections.length, 4));
    let pi = 0;
    for (let s = 0; s < Math.min(sections.length, 4) && pi < pitfalls.length; s++) {
      const chunk = pitfalls.slice(pi, pi + per);
      pi += per;
      if (chunk.length) sections[s].keyRules = [...chunk, ...sections[s].keyRules].slice(0, 10);
    }
  }

  const introParts = [
    `本章来自《Python 课程资料库》教案，覆盖${meta.title.replace(/^第\s*\d+\s*章\s*/, '')}的完整考点。`,
    `语法要点共 ${sections.length} 节，配可运行代码与样例输入输出；精讲例题 ${workedExamples.length} 道，均含完整参考代码。`,
  ];
  if (homeworkTitles.length > 0) {
    introParts.push(
      `另附 ${homeworkTitles.length} 道课后作业题（${homeworkTitles.join('、')}），建议先独立写完再对照本章例题套路。`
    );
  }

  return {
    chapter: siteChapter,
    title: meta.title,
    subtitle: meta.subtitle,
    isExamScope: EXAM_SCOPE[siteChapter],
    estimatedMinutes: MINUTES[siteChapter],
    learningGoals: learningGoals.length > 0 ? learningGoals : [`掌握${meta.title}的核心语法与题型套路`],
    intro: introParts.join('\n\n'),
    sections,
    workedExamples,
    summaryCheatsheet,
  };
}

/* ------------------------------ 组装章节 ------------------------------ */

function convertChapter(file, libChapter) {
  const siteChapter = CHAPTER_MAP[libChapter];
  const md = readMd(file);
  const blocks = splitH2(md);
  const meta = META[siteChapter];

  // 第 1~3 章使用「教学目标 / 语法要点 / 例题 / 作业题」结构
  const isVariantA = blocks.some((b) => b.heading.includes('语法要点'));
  if (isVariantA) return convertVariantA(blocks, siteChapter);

  const examMapBlock = findBlock(blocks, '考点地图');
  const lectureBlock = findBlock(blocks, '精讲');
  const routineBlock = findBlock(blocks, '题型套路');
  const pitfallBlock = findBlock(blocks, '易错清单');
  const selfTestBlock = findBlock(blocks, '自测');

  // 学习目标 ← 考点地图中 ★★★ 的知识点
  const mapRows = examMapBlock ? parseTable(examMapBlock.body) : [];
  const learningGoals = mapRows
    .filter((r) => (r[2] || '').includes('★★★'))
    .map((r) => plain(r[0]))
    .slice(0, 10);
  if (learningGoals.length === 0) {
    learningGoals.push(`掌握${meta.title.replace(/^第\s*\d+\s*章\s*/, '')}的核心语法与题型套路`);
  }

  // 章节导言 ← 考点地图概览 + 题型套路表
  const routineRows = routineBlock ? parseTable(routineBlock.body) : [];
  const introParts = [
    `本章来自《Python 课程资料库》教案，覆盖${meta.title.replace(/^第\s*\d+\s*章\s*/, '')}的完整考点。`,
  ];
  if (mapRows.length > 0) {
    introParts.push(
      `考点地图共列出 ${mapRows.length} 个知识点，其中 ${learningGoals.length} 个为 ★★★ 高频考点，是本章复习的重点。`
    );
  }
  if (routineRows.length > 0) {
    introParts.push(
      `题型套路表归纳了 ${routineRows.length} 种「题目特征 → 解法」对应关系，做题前先对照一遍，能快速定位该用哪个套路。`
    );
  }

  const sections = lectureBlock ? buildSections(lectureBlock.body, siteChapter) : [];
  const workedExamples = selfTestBlock ? buildWorkedExamples(selfTestBlock.body, siteChapter) : [];

  // 速查小抄 ← 题型套路表
  const summaryCheatsheet = routineRows.slice(0, 16).map((r) => ({
    label: plain(r[0] || '').replace(/^["「]/, '').replace(/["」]$/, ''),
    snippet: plain(r[1] || ''),
    note: '题型套路',
  }));

  // 易错清单并入各 section 的 cautionBox（取前 4 条作为章节级提示）
  const pitfalls = pitfallBlock
    ? pitfallBlock.body
        .split('\n')
        .map((l) => /^\d+\.\s+(.+)$/.exec(l.trim()))
        .filter(Boolean)
        .map((m) => plain(m[1]))
    : [];

  if (pitfalls.length > 0 && sections.length > 0) {
    // 把易错点平均挂到前几个 section 上
    const per = Math.ceil(pitfalls.length / Math.min(sections.length, 4));
    let pi = 0;
    for (let s = 0; s < Math.min(sections.length, 4) && pi < pitfalls.length; s++) {
      const chunk = pitfalls.slice(pi, pi + per);
      pi += per;
      if (chunk.length === 0) continue;
      sections[s].keyRules = [...chunk, ...sections[s].keyRules].slice(0, 10);
    }
  }

  return {
    chapter: siteChapter,
    title: meta.title,
    subtitle: meta.subtitle,
    isExamScope: EXAM_SCOPE[siteChapter],
    estimatedMinutes: MINUTES[siteChapter],
    learningGoals,
    intro: introParts.join('\n\n'),
    sections,
    workedExamples,
    summaryCheatsheet,
  };
}

/* -------------------------------- 主流程 -------------------------------- */

function listLessons(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const m = /^(\d+)-/.exec(f);
      return { file: path.join(dir, f), libChapter: Number(m[1]) };
    });
}

function buildVariant(variantDir, outFile) {
  const dir = path.join(SRC, variantDir);
  const chapters = listLessons(dir).map(({ file, libChapter }) => convertChapter(file, libChapter));
  chapters.sort((a, b) => a.chapter - b.chapter);
  fs.writeFileSync(outFile, JSON.stringify(chapters, null, 1), 'utf-8');
  const secs = chapters.reduce((n, c) => n + c.sections.length, 0);
  const wes = chapters.reduce((n, c) => n + c.workedExamples.length, 0);
  console.log(
    `${path.basename(outFile)}: ${chapters.length} 章 / ${secs} 节 / ${wes} 自测题 → ${path.relative(ROOT, outFile)}`
  );
  return chapters;
}

const outDir = path.join(ROOT, 'src', 'data', 'tutorials');
buildVariant(path.join('完整版', '01-教案'), path.join(outDir, 'libFull.json'));
buildVariant(path.join('考试复习版', '01-核心教案'), path.join(outDir, 'libExam.json'));
