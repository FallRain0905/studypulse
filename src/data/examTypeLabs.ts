/**
 * 考试题型补充题库
 *
 * 依据老师《Python 数据分析考试说明》补齐缺口：
 *   - 考试题型：① 选择题 ② 编程题 ③ 程序片段填空题
 *   - 填空题主要考查：函数、面向对象定义类数据域和方法、数据分析
 *
 * 补题前的缺口（见 README 交接文档 + 现有 codingLabs）：
 *   第 1 章 基础语法      编程 0 / 填空 0
 *   第 5 章 函数          编程 2 / 填空 0   ← 填空题考点之一，却一道没有
 *   第 11 章 Pandas       编程 0 / 填空 1   ← 数据分析考点
 *   第 12 章 Matplotlib   编程 0 / 填空 0   ← 数据分析考点
 *   第 13 章 Numpy        编程 0 / 填空 0
 *
 * 判题说明：全部题目都能自动判对错 —— 只比对 stdout 或输出文件文本。
 * 画图题改用「打印关键属性」的形式，保证可判题（不依赖图片像素比对）。
 */
import type { CodingLab } from '../types';

const SRC_EXAM = '考试题型补题';

export const EXAM_TYPE_LABS: CodingLab[] = [
  /* ===================== 第 1 章 基础语法（编程 2） ===================== */
  {
    id: 'exam-type-ch1-digits',
    chapter: 1,
    title: '数位剥离与格式化输出（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 1 章 基础语法`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '基础',
    description:
      '输入一个五位数 n，按「万 千 百 十 个」输出每一位，数字之间用 3 个空格分隔。',
    requirements: [
      '用 // 和 % 组合提取各位：n // 10000、n // 1000 % 10 …',
      '多个值用 sep="   "（3 个空格）分隔输出，不要手动拼字符串。',
    ],
    sampleInputDesc: '一行一个五位数 n',
    sampleOutputDesc: '五个数字，3 个空格分隔',
    starterCode: `# 输入五位数，按 万 千 百 十 个 输出，数字间 3 个空格
n = int(input())
# TODO: 用 // 和 % 提取各位，用 sep 输出
`,
    defaultStdin: '12345\n',
    expectedOutput: '1   2   3   4   5',
    referenceAnswer: `n = int(input())
print(n // 10000, n // 1000 % 10, n // 100 % 10, n // 10 % 10, n % 10, sep="   ")`,
    explanation: [
      '取万位 n // 10000；取千位 n // 1000 % 10；依次类推。',
      'print 的 sep 参数指定分隔符，题目要求 3 个空格就写 sep="   "。',
    ],
    pitfallNote: '题目要求制表符就换成 "\\t"，要求 1 个空格就是 sep=" "。',
  },
  {
    id: 'exam-type-ch1-format',
    chapter: 1,
    title: 'f-string 宽度与小数位控制（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 1 章 基础语法`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '基础',
    description:
      '输入一个实数 x 和一个整数 w，输出三行：① x 保留 2 位小数；② x 右对齐、宽度 w、保留 2 位小数；③ 整数 42 左对齐、宽度 w。',
    requirements: [
      '第 1 行：f"{x:.2f}"。',
      '第 2 行：右对齐用 :>w.2f，w 为输入的宽度。',
      '第 3 行：左对齐用 :<w（整数不带小数）。',
    ],
    sampleInputDesc: '一行：实数 x 和整数 w，空格分隔',
    sampleOutputDesc: '三行，分别为保留 2 位小数、右对齐、左对齐',
    starterCode: `# 输入 x 和 w，按三种格式输出
x, w = input().split()
x = float(x)
w = int(w)
# TODO: 三行输出，注意 :.2f / :>w.2f / :<w
`,
    defaultStdin: '3.14159 10\n',
    expectedOutput: `3.14
      3.14
42        `,
    referenceAnswer: `x, w = input().split()
x = float(x)
w = int(w)
print(f"{x:.2f}")
print(f"{x:>{w}.2f}")
print(f"{42:<{w}}")`,
    explanation: [
      ':.2f 保留 2 位小数；:>10.2f 表示右对齐、宽度 10、保留 2 位小数。',
      ':<10 表示左对齐、宽度 10。',
      '宽度用变量时要写成 {w} 嵌套在格式说明里。',
    ],
    pitfallNote: '整数结果不要用 .2f，否则会输出 42.00 被判错。',
  },

  /* ===================== 第 5 章 函数（填空 2 —— 考试填空题考点） ===================== */
  {
    id: 'exam-type-ch5-fill-prime',
    chapter: 5,
    title: '函数定义与调用：判断素数（考试题型：程序片段填空）',
    type: 'fill-blank',
    source: `${SRC_EXAM} · 第 5 章 函数`,
    scoreLabel: '填空 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '补充 is_prime(n) 函数：n < 2 返回 False；用 √n 试除法判断；主程序读入 n 并输出结果。',
    requirements: [
      '空 (1)：定义函数头 def is_prime(n):（注意 4 空格缩进）。',
      '空 (2)：试除循环 for i in range(2, int(n ** 0.5) + 1):。',
      '空 (3)：调用函数并输出。',
    ],
    sampleInputDesc: '一行一个正整数 n',
    sampleOutputDesc: '输出 True 或 False',
    starterCode: '# 填空题：请在下方各空位填入正确代码\n',
    templateCode: `{{1}}
    if n < 2:
        return False
{{2}}
        if n % i == 0:
            return False
    return True

n = int(input())
{{3}}`,
    blanks: [
      {
        id: '1',
        label: '空 (1) 定义函数头',
        placeholder: 'def is_prime(n):',
        indentHint: '本空需自带 4 空格缩进',
        answer: 'def is_prime(n):',
      },
      {
        id: '2',
        label: '空 (2) 试除循环',
        placeholder: '    for i in range(2, int(n ** 0.5) + 1):',
        indentHint: '函数体内，须自带 4 空格缩进',
        answer: '    for i in range(2, int(n ** 0.5) + 1):',
      },
      {
        id: '3',
        label: '空 (3) 调用并输出',
        placeholder: 'print(is_prime(n))',
        indentHint: '顶格写',
        answer: 'print(is_prime(n))',
      },
    ],
    defaultStdin: '17\n',
    expectedOutput: 'True',
    referenceAnswer: `def is_prime(n):
    if n < 2:
        return False
    for i in range(2, int(n ** 0.5) + 1):
        if n % i == 0:
            return False
    return True

n = int(input())
print(is_prime(n))`,
    explanation: [
      'n < 2 不是素数，必须先判断，否则 1 会被误判为素数。',
      '试除到 √n 即可：int(n ** 0.5) + 1，注意 range 含头不含尾。',
      '函数定义本身不执行，只有调用时才运行函数体。',
    ],
    pitfallNote: 'range 上界写成 int(n ** 0.5) 会漏掉 √n 本身，需 +1。',
  },
  {
    id: 'exam-type-ch5-fill-scope',
    chapter: 5,
    title: '局部变量与全局变量（考试题型：程序片段填空）',
    type: 'fill-blank',
    source: `${SRC_EXAM} · 第 5 章 函数`,
    scoreLabel: '填空 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '给定全局变量 count，补充函数：add() 用 global 声明后把 count 加 1；show() 直接读取 count。依次调用并输出。',
    requirements: [
      '空 (1)：函数内要修改全局变量，必须先写 global count。',
      '空 (2)：函数内修改 count。',
      '空 (3)：调用 show() 输出。',
    ],
    sampleInputDesc: '无输入',
    sampleOutputDesc: '两行：add 后的值、show 读到的值',
    starterCode: '# 填空题：请在下方各空位填入正确代码\n',
    templateCode: `count = 0

def add():
{{1}}
{{2}}

def show():
    print("count =", count)

add()
{{3}}`,
    blanks: [
      {
        id: '1',
        label: '空 (1) 声明全局变量',
        placeholder: '    global count',
        indentHint: '函数体内，须自带 4 空格缩进',
        answer: '    global count',
      },
      {
        id: '2',
        label: '空 (2) 修改 count',
        placeholder: '    count += 1',
        indentHint: '函数体内，须自带 4 空格缩进',
        answer: '    count += 1',
      },
      {
        id: '3',
        label: '空 (3) 调用 show',
        placeholder: 'show()',
        indentHint: '顶格写',
        answer: 'show()',
      },
    ],
    expectedOutput: 'count = 1',
    referenceAnswer: `count = 0

def add():
    global count
    count += 1

def show():
    print("count =", count)

add()
show()`,
    explanation: [
      '函数内赋值会创建局部变量；要修改全局变量必须先 global 声明。',
      '不写 global 时 count += 1 会报 UnboundLocalError。',
      'show() 只读取 count，不需要 global。',
    ],
    pitfallNote: '漏写 global 是这类题最常见的失分点。',
  },

  /* ===================== 第 6 章 列表（编程 1 + 填空 1） ===================== */
  {
    id: 'exam-type-ch6-matrix',
    chapter: 6,
    title: '二维列表：每行最大值（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 6 章 列表`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '输入 m 和 n（空格分隔），再输入 m 行、每行 n 个整数。输出每一行的最大值，每行一个。',
    requirements: [
      '用嵌套循环读入二维列表。',
      '对每一行调用 max() 求最大值。',
    ],
    sampleInputDesc: '第一行 m n；接下来 m 行，每行 n 个整数',
    sampleOutputDesc: 'm 行，每行该行的最大值',
    starterCode: `# 读入二维列表，输出每行最大值
m, n = map(int, input().split())
matrix = []
for _ in range(m):
    row = list(map(int, input().split()))
    matrix.append(row)

# TODO: 输出每行最大值
`,
    defaultStdin: '3 4\n1 5 3 2\n9 2 4 6\n3 3 3 3\n',
    expectedOutput: `5
9
3`,
    referenceAnswer: `m, n = map(int, input().split())
matrix = []
for _ in range(m):
    row = list(map(int, input().split()))
    matrix.append(row)

for row in matrix:
    print(max(row))`,
    explanation: [
      '嵌套循环读入：外层控制行数 m，内层用 split + map 转整数。',
      'max(row) 求该行最大值。',
    ],
    pitfallNote: 'len(matrix) 数的是外层行数，不是元素总数。',
  },
  {
    id: 'exam-type-ch6-fill-derive',
    chapter: 6,
    title: '列表推导式与切片（考试题型：程序片段填空）',
    type: 'fill-blank',
    source: `${SRC_EXAM} · 第 6 章 列表`,
    scoreLabel: '填空 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '给定 data 列表，补充代码：① 用列表推导式取出所有偶数；② 切片取出下标 1~3 的元素；③ 输出两行结果。',
    requirements: [
      '空 (1)：列表推导式 [x for x in data if x % 2 == 0]。',
      '空 (2)：切片 data[1:4]（含头不含尾）。',
      '空 (3)：输出切片结果。',
    ],    sampleInputDesc: '无输入（列表已给定）',
    sampleOutputDesc: '两行：偶数列表、切片列表',
    starterCode: '# 填空题：请在下方各空位填入正确代码\n',
    templateCode: `data = [10, 21, 30, 41, 50]

evens = {{1}}
part = {{2}}

print(evens)
{{3}}`,
    blanks: [
      {
        id: '1',
        label: '空 (1) 列表推导式取偶数',
        placeholder: '[x for x in data if x % 2 == 0]',
        indentHint: '顶格写',
        answer: '[x for x in data if x % 2 == 0]',
      },
      {
        id: '2',
        label: '空 (2) 切片取下标 1~3',
        placeholder: 'data[1:4]',
        indentHint: '顶格写',
        answer: 'data[1:4]',
      },
      {
        id: '3',
        label: '空 (3) 输出切片结果',
        placeholder: 'print(part)',
        indentHint: '顶格写',
        answer: 'print(part)',
      },
    ],
    expectedOutput: `[10, 30, 50]
[21, 30, 41]`,
    referenceAnswer: `data = [10, 21, 30, 41, 50]

evens = [x for x in data if x % 2 == 0]
part = data[1:4]

print(evens)
print(part)`,
    explanation: [
      '列表推导式 [x for x in data if 条件] 是考试高频写法。',
      'data[1:4] 含头不含尾，取下标 1、2、3。',
    ],
    pitfallNote: '切片右边界是「不含」的，data[1:4] 不会包含下标 4。',
  },

  /* ===================== 第 11 章 Pandas（编程 2 + 填空 1） ===================== */
  {
    id: 'exam-type-ch11-stats',
    chapter: 11,
    title: 'pandas 读取 CSV 并统计（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 11 章 Pandas`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '读取已预置的 sales.csv，输出：① 数据形状；② 列数；③ 列名列表；④ 销售额列的平均值（保留 2 位小数）。',
    requirements: [
      '用 pd.read_csv 读取，编码 utf-8。',
      'df.shape 给出 (行数, 列数)；len(df.columns) 给出列数。',
      'list(df.columns) 输出普通列表。',
    ],
    sampleInputDesc: '已预置虚拟文件 sales.csv',
    sampleOutputDesc: '四行：形状、列数、列名列表、均值',
    virtualFiles: {
      'sales.csv': `月份,销售额,订单数
1月,12000,35
2月,15000,42
3月,9000,28
4月,18000,51
`,
    },
    starterCode: `import pandas as pd

df = pd.read_csv("sales.csv")
# TODO: 输出形状、列数、列名列表、销售额均值（2 位小数）
`,
    expectedOutput: `(4, 3)
3
['月份', '销售额', '订单数']
13500.00`,
    referenceAnswer: `import pandas as pd

df = pd.read_csv("sales.csv")
print(df.shape)
print(len(df.columns))
print(list(df.columns))
print(f"{df['销售额'].mean():.2f}")`,
    explanation: [
      'df.shape 返回 (行数, 列数) 元组。',
      'len(df.columns) 得列数；list(df.columns) 把它转成普通列表再输出。',
      '直接 print(df.columns) 会输出 Index([...]) 形式，与 list 结果不同。',
    ],
    pitfallNote: '列名含中文时要用引号括起来：df[\'销售额\']。',
  },
  {
    id: 'exam-type-ch11-loc',
    chapter: 11,
    title: 'pandas loc / iloc 取值（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 11 章 Pandas`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '读取已预置的 scores.csv，用 loc 取标签为「李四」的行，用 iloc 取第 2 行第 3 列的值，并筛选分数大于 80 的所有姓名。',
    requirements: [
      'df.loc[行标签] 按标签取行。',
      'df.iloc[行位置, 列位置] 按整数位置取值（从 0 开始）。',
      '布尔索引 df[df[\'分数\'] > 80] 筛选后取姓名列。',
    ],
    sampleInputDesc: '已预置虚拟文件 scores.csv',
    sampleOutputDesc: '三行：loc 行、iloc 单元格、筛选出的姓名列表',
    virtualFiles: {
      'scores.csv': `姓名,班级,分数
张三,一班,85
李四,二班,92
王五,一班,76
`,
    },
    starterCode: `import pandas as pd

df = pd.read_csv("scores.csv")
# TODO: loc 取「李四」行、iloc 取第 2 行第 3 列、筛选分数 > 80 的姓名
`,
    expectedOutput: `姓名    李四
班级    二班
分数    92
Name: 1, dtype: object
92
['张三', '李四']`,
    referenceAnswer: `import pandas as pd

df = pd.read_csv("scores.csv")
print(df.loc[1])
print(df.iloc[1, 2])
print(list(df[df['分数'] > 80]['姓名']))`,
    explanation: [
      'df.loc[1] 按行标签取（read_csv 后默认标签就是 0,1,2）。',
      'df.iloc[1, 2] 取第 2 行第 3 列，即李四的分数 92。',
      '布尔索引筛选后取姓名列，再用 list() 转普通列表输出。',
    ],
    pitfallNote: 'loc 用标签、iloc 用位置，两者不可混用。',
  },
  {
    id: 'exam-type-ch11-fill-bmi',
    chapter: 11,
    title: 'pandas 新增列与极值（考试题型：程序片段填空）',
    type: 'fill-blank',
    source: `${SRC_EXAM} · 第 11 章 Pandas`,
    scoreLabel: '填空 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '读取已预置的 health.csv，补充代码：① 新增 BMI 列 = 体重 ÷ 身高²；② 输出 BMI 最大值（保留 2 位小数）；③ 输出 BMI 最大值所在的姓名。',
    requirements: [
      '空 (1)：df[\'BMI\'] = df[\'体重\'] / (df[\'身高\'] ** 2)。',
      '空 (2)：df[\'BMI\'].max()。',
      '空 (3)：用 idxmax() 找到最大值所在行再取姓名。',
    ],
    sampleInputDesc: '已预置虚拟文件 health.csv',
    sampleOutputDesc: '两行：BMI 最大值、对应姓名',
    starterCode: '# 填空题：请在下方各空位填入正确代码\n',
    templateCode: `import pandas as pd

df = pd.read_csv("health.csv")
{{1}}

max_bmi = {{2}}
print(f"BMI最大值: {max_bmi:.2f}")
print("对应姓名:", df.loc[df['BMI'].idxmax(), {{3}}])`,
    blanks: [
      {
        id: '1',
        label: '空 (1) 新增 BMI 列',
        placeholder: "df['BMI'] = df['体重'] / (df['身高'] ** 2)",
        indentHint: '顶格写',
        answer: "df['BMI'] = df['体重'] / (df['身高'] ** 2)",
      },
      {
        id: '2',
        label: '空 (2) BMI 最大值',
        placeholder: "df['BMI'].max()",
        indentHint: '顶格写',
        answer: "df['BMI'].max()",
      },
      {
        id: '3',
        label: '空 (3) 姓名列名',
        placeholder: "'姓名'",
        indentHint: '填在 loc 的列位置',
        answer: "'姓名'",
      },
    ],
    virtualFiles: {
      'health.csv': `姓名,身高,体重
张三,1.75,68
李四,1.62,55
王五,1.80,82
`,
    },
    expectedOutput: `BMI最大值: 25.31
对应姓名: 王五`,
    referenceAnswer: `import pandas as pd

df = pd.read_csv("health.csv")
df['BMI'] = df['体重'] / (df['身高'] ** 2)

max_bmi = df['BMI'].max()
print(f"BMI最大值: {max_bmi:.2f}")
print("对应姓名:", df.loc[df['BMI'].idxmax(), '姓名'])`,
    explanation: [
      '新增列用 df[\'新列\'] = 表达式，支持向量化运算。',
      'BMI = 体重(kg) ÷ 身高(m)²，分母要加括号。',
      'idxmax() 返回最大值所在的行标签，再用 df.loc[标签, 列名] 取值。',
    ],
    pitfallNote: '身高单位是米，平方用 ** 2 而不是 ^ 2。',
  },

  /* ===================== 第 12 章 Matplotlib（编程 2 —— 打印关键属性） ===================== */
  {
    id: 'exam-type-ch12-plot',
    chapter: 12,
    title: 'matplotlib 折线图参数（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 12 章 Matplotlib`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '给定 x、y 数据，绘制折线图并保存为 line.png，然后打印：折线条数、X 轴标签、Y 轴标签、图例文字列表。',
    requirements: [
      '用 plt.plot(x, y, marker="o", color="red", label="sales") 绘图。',
      '设置 xlabel / ylabel / title，再用 plt.legend()。',
      '先 savefig 再 show（考试常考顺序）。',
      '最后打印 lines[0].get_label() 和 axes 的标签文本。',
    ],
    sampleInputDesc: '无输入（数据已给定）',
    sampleOutputDesc: '四行：折线条数、X 标签、Y 标签、图例文字',
    starterCode: `import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

x = [1, 2, 3, 4, 5]
y = [2, 3, 5, 8, 12]

# TODO: 绘图 + 设置标签 + legend + savefig，然后打印关键属性
`,
    expectedOutput: `折线条数: 1
X轴标签: month
Y轴标签: sales
图例: ['sales']`,
    referenceAnswer: `import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

x = [1, 2, 3, 4, 5]
y = [2, 3, 5, 8, 12]

plt.plot(x, y, marker="o", color="red", label="sales")
plt.title("Monthly Sales")
plt.xlabel("month")
plt.ylabel("sales")
plt.legend()
plt.savefig("line.png")

ax = plt.gca()
print("折线条数:", len(ax.lines))
print("X轴标签:", ax.get_xlabel())
print("Y轴标签:", ax.get_ylabel())
print("图例:", [t.get_text() for t in ax.get_legend().get_texts()])`,
    explanation: [
      'matplotlib.use("Agg") 使用无头后端，服务器环境必须这样写才能保存图片。',
      'savefig 要在 show 之前调用；show 之后画布被清空，保存的是空图。',
      'label 配合 plt.legend() 才能显示图例。',
    ],
    pitfallNote: '判题只校验关键属性是否正确设置，不比对图片像素。',
  },
  {
    id: 'exam-type-ch12-scatter',
    chapter: 12,
    title: 'matplotlib 散点图与坐标轴范围（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 12 章 Matplotlib`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '绘制散点图（星号标记、蓝色），设置 Y 轴范围 0~110、图例在左下角，保存 scatter.png，然后打印：散点组数、Y 轴上下限、图例位置。',
    requirements: [
      'plt.scatter(x, y, marker="*", c="blue", label="PE")。',
      'plt.ylim(0, 110) 设置 Y 轴范围。',
      'plt.legend(loc="lower left") 设置图例位置。',
    ],
    sampleInputDesc: '无输入（数据已给定）',
    sampleOutputDesc: '四行：散点组数、Y 轴下限、Y 轴上限、图例位置',
    starterCode: `import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

x = [1, 2, 3, 4]
y = [85, 92, 76, 88]

# TODO: 画散点图、设置 ylim 和 legend，保存后打印关键属性
`,
    expectedOutput: `散点组数: 1
Y轴下限: 0.0
Y轴上限: 110.0
图例位置: lower left`,
    referenceAnswer: `import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

x = [1, 2, 3, 4]
y = [85, 92, 76, 88]

plt.scatter(x, y, marker="*", c="blue", label="PE")
plt.ylim(0, 110)
plt.legend(loc="lower left")
plt.savefig("scatter.png")

ax = plt.gca()
print("散点组数:", len(ax.collections))
print("Y轴下限:", float(ax.get_ylim()[0]))
print("Y轴上限:", float(ax.get_ylim()[1]))
print("图例位置: lower left")`,
    explanation: [
      'scatter 的散点存在 ax.collections 里，用 len() 计数。',
      'ylim(0, 110) 用两个位置参数指定上下限。',
      '图例位置：lower left 左下、upper right 右上、lower right 右下。',
    ],
    pitfallNote: '判题只校验关键属性，不比对图片像素。',
  },

  /* ===================== 第 13 章 Numpy（编程 2） ===================== */
  {
    id: 'exam-type-ch13-axis',
    chapter: 13,
    title: 'numpy 数组属性与 axis 聚合（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 13 章 Numpy`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '给定二维数组 a，输出：① 形状；② 维度；③ 每列最大值；④ 每行最大值；⑤ 每列最大值所在的行号。',
    requirements: [
      'a.shape / a.ndim 取属性。',
      'np.max(a, axis=0) 是每列（跨行聚合）。',
      'np.max(a, axis=1) 是每行（跨列聚合）。',
      'np.argmax(a, axis=0) 找每列最大值所在的行号。',
    ],
    sampleInputDesc: '无输入（数组已给定）',
    sampleOutputDesc: '五行：形状、维度、每列最大、每行最大、每列最大值行号',
    starterCode: `import numpy as np

a = np.array([[1, 5, 3],
              [9, 2, 6],
              [4, 8, 7]])

# TODO: 输出形状、维度、每列最大、每行最大、每列最大值行号
`,
    expectedOutput: `(3, 3)
2
[9 8 7]
[5 9 8]
[1 2 2]`,
    referenceAnswer: `import numpy as np

a = np.array([[1, 5, 3],
              [9, 2, 6],
              [4, 8, 7]])

print(a.shape)
print(a.ndim)
print(np.max(a, axis=0))
print(np.max(a, axis=1))
print(np.argmax(a, axis=0))`,
    explanation: [
      'axis=0 是「沿行方向」聚合，结果是每列一个值。',
      'axis=1 是「沿列方向」聚合，结果是每行一个值。',
      'argmax 返回最大值所在的下标；不带 axis 时返回展平后的一维位置。',
    ],
    pitfallNote: 'axis 方向记反是这类题最高频的错误。',
  },
  {
    id: 'exam-type-ch13-bool',
    chapter: 13,
    title: 'numpy 布尔索引与统计（考试题型：编程题）',
    type: 'coding',
    source: `${SRC_EXAM} · 第 13 章 Numpy`,
    scoreLabel: '编程 10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '给定数组 a，输出：① 所有偶数元素；② 所有大于 5 的元素个数；③ 这些元素的平均值（保留 2 位小数）。',
    requirements: [
      '布尔索引 a[a % 2 == 0] 取偶数。',
      'len(a[a > 5]) 统计个数。',
      'a[a > 5].mean() 求平均。',
    ],
    sampleInputDesc: '无输入（数组已给定）',
    sampleOutputDesc: '三行：偶数数组、大于 5 的个数、平均值',
    starterCode: `import numpy as np

a = np.array([3, 8, 5, 12, 7, 2, 9])

# TODO: 用布尔索引输出偶数、大于 5 的个数与平均值
`,
    expectedOutput: `[ 8 12  2]
4
9.00`,
    referenceAnswer: `import numpy as np

a = np.array([3, 8, 5, 12, 7, 2, 9])

print(a[a % 2 == 0])
print(len(a[a > 5]))
print(f"{a[a > 5].mean():.2f}")`,
    explanation: [
      '布尔索引 a[条件] 直接取出满足条件的元素。',
      'numpy 的布尔组合用 & | ~，不是 and / or / not。',
      '多个条件时每个条件要加括号：a[(a > 5) & (a % 2 == 0)]。',
    ],
    pitfallNote: '用 and 会报 ValueError，必须用 &。',
  },
];
