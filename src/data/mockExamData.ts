/**
 * 2026 秋季考试前模拟（26 题）—— 独立试卷
 *
 * 来源：《Python 课程资料库 · 考试复习版 / 02-重点题目 / 03-模拟考试-26题含答案解析.md》
 * 结构：单选 20 题 × 2 分 + 程序片段填空 3 题 × 10 分 + 编程题 3 题 × 10 分 = 100 分
 *
 * 这是一份完整的独立考试，不混入日常题库（MCQ_QUESTIONS）与编程实验（CODING_LABS）。
 * 注意：平台官方答案不对外开放，这里的解析为逐题推导，关键题已用代码实测验证。
 */
import type { CodingLab, McqQuestion, OptionKey } from '../types';

export interface MockExamSection {
  id: 'mcq' | 'fill' | 'coding';
  /** 对应考试说明里的题型序号 */
  examTypeNo: string;
  name: string;
  count: number;
  each: number;
  total: number;
}

export const MOCK_EXAM_META = {
  title: '2026 秋季考试前模拟',
  paperId: 'WHWriEo2Zeo',
  totalScore: 100,
  durationMinutes: 90,
  structure: [
    { name: '单选题', count: 20, each: 2, total: 40 },
    { name: '程序片段填空题', count: 3, each: 10, total: 30 },
    { name: '编程题', count: 3, each: 10, total: 30 },
  ] as MockExamSection[],
  notes: [
    '闭卷、断网，可使用 PyCharm。',
    '作业中涉及的知识点一定要掌握；选做作业涉及的知识点不考（集合元组、继承多态等）。',
    '官方答案与解析不对外开放，本卷解析为逐题推导，关键题已用代码实测验证。',
  ],
  /** 知识点分布（从真题反推考点权重） */
  knowledgeDistribution: [
    { topic: '循环结构（range / break / continue / 递推 / 打印图形）', items: '单选 1、2、15、17；编程 1', count: 5 },
    { topic: '条件与多分支（if 缩进、链式比较、区间判断）', items: '单选 16；编程 2', count: 2 },
    { topic: '函数（定义 / 调用 / 返回值 / 作用域 / 默认参数）', items: '单选 7、8；填空 3', count: 3 },
    { topic: '变量与数据类型（命名、id/type/值、字面量）', items: '单选 9、19', count: 2 },
    { topic: '字符串与格式化（f-string、.2f、ord/chr）', items: '单选 18、20', count: 2 },
    { topic: '列表（切片、嵌套、内置函数）', items: '单选 4、12', count: 2 },
    { topic: '文件读写（模式、with、逐行处理、写文件）', items: '单选 13；编程 3', count: 2 },
    { topic: '面向对象（类与对象、self、属性方法）', items: '单选 3、14；填空 1', count: 3 },
    { topic: 'Pandas（DataFrame / Series / 统计）', items: '单选 10、11；填空 2', count: 3 },
    { topic: 'Matplotlib（scatter、savefig 顺序）', items: '单选 6', count: 1 },
    { topic: 'IPO 编程思想', items: '单选 5', count: 1 },
  ],
  /** 易错点速记 10 条 */
  pitfalls: [
    '`range` 含头不含尾：判断 1~n 用 `range(1, n+1)`；输入 2 时 `range(2,2)` 为空是本题考点。',
    '素数判断：n < 2 时不是素数，示例代码漏了这一步。',
    'savefig 必须在 show 之前；`plt.legend()` 必须在绘图之后。',
    '`:.2f` 是两位小数，`:.2` 是两位有效数字；百分比记得 ×100。',
    '缩进决定代码块：if 下面的第二行 print 不缩进就是「无条件执行」。',
    '`w` 模式会清空原文件；`with` 块结束自动 close。',
    '`df[\'列\']` 返回 Series 不是 list；`len(二维列表)` 数外层长度。',
    '小整数缓存：`a = 42; b = 42` 时 `id(a)==id(b)` 为 True（-5~256 区间）。',
    '函数无 return 返回 None；返回元组可被调用处解包。',
    'ord/chr 只对字母有效，别对数字标点中文套「-32 变大写」。',
  ],
};

const opt = (a: string, b: string, c: string, d: string): Record<OptionKey, string> => ({
  A: a,
  B: b,
  C: c,
  D: d,
});

const SRC = '2026 秋季模拟考试';

/** 20 道单选题（id 从 200 开始，避免与现有 1~146 冲突） */
export const MOCK_EXAM_MCQ: McqQuestion[] = [
  {
    id: 200,
    chapter: 4,
    chapterTitle: '循环结构',
    section: '4.1 range 边界与素数判断',
    isExamScope: true,
    stem: '以下代码判断一个数是否是素数，四个选项描述正确的是',
    code: `n = int(input("请输入一个正整数:"))
isPrime = True
for k in range(2, n):
    if n % k == 0:
        isPrime = False
        break
print(isPrime)`,
    options: opt(
      '当输入为 1 时，程序输出 True，正确判断 1 是素数',
      '当输入为 2 时，程序不进入 for 循环，输出 True，正确判断 2 是素数',
      '当输入为 4 时，程序在 k=3 时发现 4%3==0，将 isPrime 设为 False',
      '该程序对所有正整数都能正确判断是否为素数，包括 1'
    ),
    answer: 'B',
    explanation:
      '输入 1：`range(2,1)` 为空，不进入循环，输出 True——但 1 不是素数，所以是误判，A 错。输入 2：`range(2,2)` 为空，不进入循环，输出 True，2 是素数，B 对。输入 4：k 从 2 开始，4%2==0 在 k=2 时就命中，不是 k=3，C 错。该程序对 1 判断错误，D 错。',
    source: SRC,
  },
  {
    id: 201,
    chapter: 4,
    chapterTitle: '循环结构',
    section: '4.2 continue 跳过本轮',
    isExamScope: true,
    stem: '下列代码中 `count += 1` 执行了多少次？',
    code: `count = 0
for i in range(1, 10):
    if i % 2 == 0:
        continue
    count += 1`,
    options: opt('4', '5', '9', '10'),
    answer: 'B',
    explanation: 'range(1,10) 是 1~9；偶数被 continue 跳过，奇数 1、3、5、7、9 共 5 次。',
    source: SRC,
  },
  {
    id: 202,
    chapter: 10,
    chapterTitle: '面向对象：类与对象',
    section: '10.1 OOP 与 POP 思想辨析',
    isExamScope: true,
    stem: '关于 OOP（面向对象）和 POP（面向过程）的核心区别，说法正确的是',
    code: null,
    options: opt(
      '面向过程以「数据」为中心、封装在类中；面向对象以「函数」为中心、强调步骤分解',
      '面向对象通过类和对象组织代码，强调数据与行为的封装；面向过程通过函数组织逻辑，强调执行流程',
      '面向对象运行效率一定高于面向过程',
      '面向过程无法处理复杂问题，只有面向对象能实现模块化和代码复用'
    ),
    answer: 'B',
    explanation:
      'A 把两者说反了；C 无依据（OOP 未必更快）；D 绝对化错误（面向过程同样能模块化）。B 正确。',
    source: SRC,
  },
  {
    id: 203,
    chapter: 6,
    chapterTitle: '列表',
    section: '6.1 二维列表与嵌套推导式',
    isExamScope: true,
    stem: '执行下列代码后，row、element、length、flat 的值分别是',
    code: `matrix = [[1, 2, 3],
          [4, 5, 6],
          [7, 8, 9]]

row = matrix[1]
element = row[2]
length = len(matrix)
flat = [num for sublist in matrix for num in sublist]`,
    options: opt(
      'row 是 [4,5,6]，element 是 6，length 是 3，flat 是 [1..9]',
      'row 是 [1,2,3]，element 是 3，length 是 9',
      'row 是 [4,5,6]，element 是 5，length 是 3，flat 是 [1,4,7,2,5,8,3,6,9]',
      'row 是 [7,8,9]，element 是 9，length 是 3'
    ),
    answer: 'A',
    explanation:
      'matrix[1] 是第 2 行 [4,5,6]；row[2] 是该行第 3 个元素 6；len(matrix) 数的是外层长度 3（不是 9）；双重推导式按行展开成 [1,2,3,4,5,6,7,8,9]。A 对。',
    source: SRC,
  },
  {
    id: 204,
    chapter: 1,
    chapterTitle: '基础语法与输入输出',
    section: '1.1 IPO 程序结构',
    isExamScope: true,
    stem: '关于下列代码所体现的 IPO（输入-处理-输出）结构，说法正确的是',
    code: `num1 = int(input("请输入第一个整数: "))
num2 = int(input("请输入第二个整数: "))
average = (num1 + num2) / 2
print(f"平均值为: {average:.2f}")`,
    options: opt(
      '缺少「处理」环节，因为除法是 Python 自动完成的',
      'f-string 格式化属于「输入」阶段',
      '该程序清晰体现了 IPO 结构：input() 负责输入，算术运算为处理，print() 完成输出',
      'IPO 要求必须把输入、处理、输出分别封装在三个独立函数中'
    ),
    answer: 'C',
    explanation:
      'input → 计算 → print 正好对应 IPO 三段，C 对。A 混淆「自动执行」与「不存在处理」；B 格式化属于输出；D 杜撰了「必须三函数」的要求。',
    source: SRC,
  },
  {
    id: 205,
    chapter: 12,
    chapterTitle: 'Matplotlib 数据可视化',
    section: '12.1 绘图四步与 savefig 顺序',
    isExamScope: true,
    stem: '以下 matplotlib 代码，描述错误的是',
    code: `import matplotlib.pyplot as plt
x = list(range(1, 11))
y = [i**2 for i in x]
plt.scatter(x, y, color='red', marker='o')
plt.title('Square Scatter Plot')
plt.xlabel('x')
plt.ylabel('y')
plt.savefig('scatter.png')
plt.show()`,
    options: opt(
      'plt.title(...) 添加的标题默认显示在图形上方',
      'plt.scatter(...) 的功能是绘制散点图',
      'plt.savefig(\'scatter.png\') 必须在 plt.show() 之后调用，否则会保存为空图片',
      'plt.xlabel(\'x\') 和 plt.ylabel(\'y\') 设置坐标轴标签'
    ),
    answer: 'C',
    explanation:
      'savefig 应该写在 show 之前——show 之后画布已被清空，保存的才是空图。C 把顺序说反了，是错误描述，即答案。其余三项均正确。',
    source: SRC,
  },
  {
    id: 206,
    chapter: 5,
    chapterTitle: '函数',
    section: '5.1 局部变量与全局变量',
    isExamScope: true,
    stem: '执行下列代码后，输出结果是',
    code: `x = 10

def func():
    x = 20
    print("内部x:", x)

func()
print("外部x:", x)`,
    options: opt(
      '两个 x 是同一个变量',
      '函数内部的 x 是局部变量，外部的 x 是全局变量',
      '函数内部的 x 修改了全局变量 x',
      '代码会报错，因为变量名重复'
    ),
    answer: 'B',
    explanation:
      '函数内 x = 20 只是局部变量（未声明 global），不影响外部；输出「内部x: 20」「外部x: 10」。B 对。',
    source: SRC,
  },
  {
    id: 207,
    chapter: 5,
    chapterTitle: '函数',
    section: '5.2 定义与调用的时机',
    isExamScope: true,
    stem: '关于下列代码中函数定义与调用的行为，说法正确的是',
    code: `def sort(number1, number2):
    if number1 < number2:
        return number1, number2
    else:
        return number2, number1

n1, n2 = sort(3, 2)`,
    options: opt(
      '没有 print 语句，因此不会产生任何输出，n1 和 n2 为 None',
      '函数必须在被调用前定义，但定义本身不会执行函数体；只有在 sort(3, 2) 被调用时函数体才运行',
      '函数按从大到小返回，执行后 n1 为 3，n2 为 2',
      '实参顺序与形参不匹配，会报运行时错误'
    ),
    answer: 'B',
    explanation:
      '函数返回元组、由调用处解包，A 错；3 < 2 为假 → 返回 (2,3) → n1=2、n2=3（升序），C 说反；D 无依据。B 正确描述定义与调用的关系。',
    source: SRC,
  },
  {
    id: 208,
    chapter: 1,
    chapterTitle: '基础语法与输入输出',
    section: '1.2 对象 id / type / 值',
    isExamScope: true,
    stem: '执行下列代码的输出结果是',
    code: `a = 42
b = 42
print(id(a) == id(b))
print(type(a) == type(b))
print(a == b)`,
    options: opt(
      '会报错，变量名不能为单个字母',
      '输出三个 True，因为 a 和 b 引用的是同一个整数对象',
      '输出两个 True 和一个 False，因为值相等但类型不同',
      '输出三个 False，因为 a 和 b 是不同的对象'
    ),
    answer: 'B',
    explanation:
      '42 属于 CPython 的小整数缓存（-5~256），id(a) == id(b) 为 True；类型、值都相同 → 三个 True。B 对。（实测：True True True）',
    source: SRC,
  },
  {
    id: 209,
    chapter: 11,
    chapterTitle: 'Pandas 数据分析',
    section: '11.1 DataFrame 结构与列选取',
    isExamScope: true,
    stem: '关于下列 pandas 代码，说法正确的是',
    code: `import pandas as pd
df = pd.DataFrame({
    'Name': ['Alice', 'Bob', 'Cathy'],
    'Math': [88, 92, 75],
    'English': [85, 89, 90]
})
col_math = df['Math']
type_col = type(col_math)
shape_info = df.shape
dtypes_info = df.dtypes`,
    options: opt(
      'col_math 是列表，type_col 为 <class \'list\'>',
      'df.shape 返回 (3, 3)；df[\'Math\'] 返回一个 Pandas Series',
      'df.dtypes 显示所有列均为 object',
      'df 是由多个 DataFrame 横向拼接而成'
    ),
    answer: 'B',
    explanation:
      "df['列'] 返回 Series（不是 list）；shape=(3,3)；dtypes 中 Name 是 object/str、Math/English 是 int64；DataFrame 由字典构造，不是拼接。B 对。",
    source: SRC,
  },
  {
    id: 210,
    chapter: 11,
    chapterTitle: 'Pandas 数据分析',
    section: '11.2 Series 运算与广播',
    isExamScope: true,
    stem: '执行下列代码后，total、avg、bonus 的结果分别是',
    code: `import pandas as pd
scores = pd.Series([88, 92, 75, 85], index=['Alice', 'Bob', 'Cathy', 'David'])
total = scores.sum()
avg = scores.mean()
bonus = scores + 5`,
    options: opt(
      'scores 是字典类型，scores.sum() 会报错',
      'total 是 340，avg 是 85.0，bonus 是新的 Series，所有成绩加 5',
      'bonus 是列表 [93,97,80,90]，因为 + 是列表拼接',
      'scores.mean() 返回 None'
    ),
    answer: 'B',
    explanation:
      '88+92+75+85=340；均值 340/4=85.0；Series 的 + 是元素级广播，返回新 Series，索引保留。B 对。',
    source: SRC,
  },
  {
    id: 211,
    chapter: 6,
    chapterTitle: '列表',
    section: '6.2 切片与内置函数组合',
    isExamScope: true,
    stem: '执行下列代码后，part、value、idx、result 的值分别是',
    code: `data = [10, 20, 30, 40, 50]
part = data[1:4]
value = max(part)
idx = part.index(value)
result = len(part) * max(data)`,
    options: opt(
      'part=[20,30,40]，value=40，idx=2，result=150',
      'part=[20,30,40,50]，value=50，idx=3，result=200',
      'part=[10,20,30]，value=30，idx=2，result=150',
      'part=[30,40,50]，value=50，idx=0，result=150'
    ),
    answer: 'A',
    explanation:
      'data[1:4] 含头不含尾 → [20,30,40]；max=40；part.index(40)=2；len(part)*max(data)=3*50=150。A 对。',
    source: SRC,
  },
  {
    id: 212,
    chapter: 8,
    chapterTitle: '数据文件与 CSV',
    section: '8.1 open 模式与 with',
    isExamScope: true,
    stem: '关于下列文件读写代码，说法正确的是',
    code: `with open('input.txt', 'r') as fin:
    content = fin.read()

with open('output.txt', 'w') as fout:
    fout.write(content.upper())`,
    options: opt(
      '若 input.txt 不存在，程序会自动创建该文件并继续执行',
      "使用 'w' 模式打开 output.txt 时，若文件已存在，其原有内容会被清空",
      'fin.read() 返回列表，调用 .upper() 会引发 AttributeError',
      '必须显式调用 fout.close() 才能确保数据写入磁盘'
    ),
    answer: 'B',
    explanation:
      'r 模式文件不存在会抛 FileNotFoundError，不会创建，A 错；read() 返回字符串，可直接 .upper()，C 错；with 块结束时自动 close，D 错。B 正确（w 模式清空原内容）。',
    source: SRC,
  },
  {
    id: 213,
    chapter: 10,
    chapterTitle: '面向对象：类与对象',
    section: '10.2 类、对象与 self',
    isExamScope: true,
    stem: '关于类和对象，正确的描述是',
    code: null,
    options: opt(
      '__init__ 是一个普通实例方法，必须通过对象显式调用才能执行',
      '在 display_info 方法中，discount 是一个实例属性，可以被所有实例方法访问',
      'self 关键字表示当前对象实例，通过它可以访问和修改该实例的属性',
      'Book 是一个对象，book1 和 book2 是类'
    ),
    answer: 'C',
    explanation:
      '__init__ 在创建对象时自动调用，不需要显式调用，A 错；B 的表述依赖代码细节、且非实例属性则不可访问；D 把类与对象说反（Book 是类，book1/book2 是对象）。C 对。',
    source: SRC,
  },
  {
    id: 214,
    chapter: 4,
    chapterTitle: '循环结构',
    section: '4.3 递推与 range 边界',
    isExamScope: true,
    stem: '下列 Fibonacci 兔子繁殖模型的输出结果是',
    code: `f1, f2 = 1, 1
for i in range(3, 11):
    fn = f1 + f2
    f1, f2 = f2, fn
print(fn)`,
    options: opt(
      '程序输出 55，正确反映第 10 个月的兔子对数',
      '循环次数不足，应使用 range(3, 12)',
      '初始值 f1, f2 = 1, 1 对应第 0 个月和第 1 个月，与题意不符',
      '程序会报错，因为变量 fn 在第一次循环前未定义'
    ),
    answer: 'A',
    explanation:
      'f1/f2 对应第 1、2 个月；i=3..10 共 8 轮，最终 fn = F(10) = 55。range(3,11) 正好到第 10 个月，B 错；C 描述错误；循环内先赋值 fn 再 print，D 错。A 对。',
    source: SRC,
  },
  {
    id: 215,
    chapter: 3,
    chapterTitle: '选择结构',
    section: '3.1 缩进决定代码块归属',
    isExamScope: true,
    stem: '执行下列代码的输出结果是',
    code: `number = 30
if number % 2 == 0:
    print(number, "is even.")
print(number, "is odd.")`,
    options: opt(
      '只输出 30 is even.',
      '只输出 30 is odd.',
      '输出两行：30 is even. / 30 is odd.',
      '无输出'
    ),
    answer: 'C',
    explanation:
      '第二条 print 没有缩进，不在 if 块内，会无条件执行。30%2==0 → 先打印 even，再打印 odd，C 对。这是典型的「第二个 print 漏缩进」陷阱。',
    source: SRC,
  },
  {
    id: 216,
    chapter: 4,
    chapterTitle: '循环结构',
    section: '4.4 while 与 break / continue',
    isExamScope: true,
    stem: '关于 while 与控制语句，说法正确的是',
    code: null,
    options: opt(
      'while 先执行循环体再判断条件；break 用于跳过本次剩余代码并开始下一次迭代',
      '条件为 False 时仍会执行一次；continue 用于立即终止整个循环',
      'while 先判断条件，为 True 才执行循环体；break 可在循环体内提前退出整个循环',
      'while 不能嵌套使用；continue 会终止程序运行'
    ),
    answer: 'C',
    explanation:
      'A 描述的是 do-while 且把 break 说成 continue；B 把 continue 说成 break；D 两条都错（while 可嵌套，continue 不终止程序）。C 正确。',
    source: SRC,
  },
  {
    id: 217,
    chapter: 2,
    chapterTitle: '字符串处理',
    section: '2.1 ord / chr 与 ASCII',
    isExamScope: true,
    stem: '关于下列大小写转换代码，描述错误的是',
    code: `lower_char = 'a'
upper_char = chr(ord(lower_char) - 32)
print(upper_char)

upper_char = 'B'
lower_char = chr(ord(upper_char) + 32)
print(lower_char)`,
    options: opt(
      '这段代码实现了英文字母的大小写转换功能',
      '第二段代码中 ord(upper_char) 的值为 66',
      '大小写英文字母的 ASCII 码差值总是 32',
      'chr(ord(lower_char) - 32) 可将任何字符（数字、标点、中文等）转换为对应大写形式'
    ),
    answer: 'D',
    explanation:
      "A、B（'B'=66）、C（a=97/A=65 差 32）均正确。D 错误——该技巧只对小写字母成立，数字/标点/中文减去 32 不会变成「对应大写形式」。D 是错误项，即答案。",
    source: SRC,
  },
  {
    id: 218,
    chapter: 1,
    chapterTitle: '基础语法与输入输出',
    section: '1.3 字面量与数据类型选择',
    isExamScope: true,
    stem: '学号 "2023CS001"（数字+字母）、姓名 "张三"、年龄 19、平均成绩 88.5、是否在校 True。选出所有变量类型都正确的一项',
    code: null,
    options: opt(
      'student_id = 2023CS001; name = 张三; age = 19; avg_score = 88.5; is_in_school = True',
      'student_id = "2023CS001"; name = "张三"; age = 19; avg_score = 88.5; is_in_school = True',
      'student_id = "2023CS001"; name = "张三"; age = "19"; avg_score = 88.5; is_in_school = "True"',
      'student_id = 2023CS001; name = "张三"; age = 19; avg_score = "88.5"; is_in_school = True'
    ),
    answer: 'B',
    explanation: '字符串必须加引号，数字不加引号，布尔用 True/False 不加引号。B 完全正确。',
    source: SRC,
  },
  {
    id: 219,
    chapter: 2,
    chapterTitle: '字符串处理',
    section: '2.2 格式化输出 .2f 与 .2',
    isExamScope: true,
    stem: '已知 count = 150、ratio = 0.8756，要求输出「处理完成：150项，成功率87.56%」，正确实现是',
    code: `count = 150
ratio = 0.8756`,
    options: opt(
      'f"处理完成：{count}项，成功率{ratio*100:.2}%"',
      '"处理完成：{}项，成功率{:.2}%".format(count, ratio)',
      'f"处理完成：{count}项，成功率{ratio:.2f}%"',
      '"处理完成：{0}项，成功率{1:.2f}%".format(count, ratio*100)'
    ),
    answer: 'D',
    explanation:
      'A：`:.2` 是 2 位有效数字（87.56 → 88），不是两位小数；B：没乘 100（0.88）且同样用 .2；C：没乘 100，输出 0.88%；D：ratio*100 = 87.56，.2f → 87.56，格式正确。',
    source: SRC,
  },
];

/** 3 道程序片段填空 + 3 道编程题（自动判题实训） */
export const MOCK_EXAM_LABS: CodingLab[] = [
  {
    id: 'mock-fill-1-card',
    chapter: 10,
    title: '模拟考填空 1：饭卡类（面向对象基础）',
    type: 'fill-blank',
    source: '2026 秋季模拟考试 · 程序片段填空',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '定义 StudentCard 类：实例属性 card_id（卡号）、student_name（姓名）、balance（余额，默认 0）、is_frozen（是否冻结，默认 False），用 __init__ 初始化。模板已给 recharge / consume / freeze_card / show_card_info，需补 __init__、unfreeze_card 以及 main 中的对象创建与调用。',
    requirements: [
      '空 1、空 2 位于类体内部，内容必须自带 4 空格缩进（模板行尾无空格）。',
      '__init__ 参数顺序必须与 main 中 StudentCard("C2025001", "张三", 20) 对应。',
      'unfreeze_card 与已给的 freeze_card 结构对称：判断状态 → 改值 → 提示。',
      '空 3~6 在 card1 = 之后或行首，顶格写即可。',
    ],
    sampleOutputDesc: '冻结 → 消费（被拒）→ 展示 → 解冻 → 充值 100 → 消费 150（余额不足）→ 展示',
    starterCode: '# 填空题：请在下方各空位填入正确代码（空 1、空 2 需自带 4 空格缩进）\n',
    templateCode: `class StudentCard:
{{1}}

    def recharge(self, money):
        if self.is_frozen:
            print(f"饭卡{self.card_id}已冻结，无法充值！")
        elif money <= 0:
            print("充值金额必须大于0")
        else:
            self.balance += money
            print(f"充值{money}元成功，当前余额：{self.balance}元")

    def consume(self, money):
        if self.is_frozen:
            print("饭卡已冻结，无法消费！")
        elif money > self.balance:
            print("余额不足，消费失败")
        else:
            self.balance -= money
            print(f"消费{money}元成功，当前余额：{self.balance}元")

    def freeze_card(self):
        self.is_frozen = True
        print(f"饭卡{self.card_id}已冻结")

{{2}}

    def show_card_info(self):
        status = "已冻结" if self.is_frozen else "正常"
        print(f"饭卡编号：{self.card_id}，持卡人：{self.student_name}，当前余额：{self.balance}元，状态：{status}")

card1 = {{3}}
card1.freeze_card()
card1.consume(10)
card1.show_card_info()
{{4}}
n = 100
{{5}}
m = 150
{{6}}
card1.show_card_info()`,
    blanks: [
      {
        id: '1',
        label: '空 1：初始化方法',
        placeholder: 'def __init__(self, card_id, student_name, balance=0, is_frozen=False):',
        indentHint: '本空需自带 4 空格缩进',
        answer:
          '    def __init__(self, card_id, student_name, balance=0, is_frozen=False):\n        self.card_id = card_id\n        self.student_name = student_name\n        self.balance = balance\n        self.is_frozen = is_frozen',
        multiline: true,
      },
      {
        id: '2',
        label: '空 2：解冻方法',
        placeholder: 'def unfreeze_card(self):',
        indentHint: '本空需自带 4 空格缩进',
        answer:
          '    def unfreeze_card(self):\n        if self.is_frozen:\n            self.is_frozen = False\n            print(f"饭卡{self.card_id}已解冻")\n        else:\n            print(f"饭卡{self.card_id}未被冻结，无需解冻")',
        multiline: true,
      },
      { id: '3', label: '空 3：创建对象', placeholder: 'StudentCard("C2025001", "张三", 20)', indentHint: '顶格写', answer: 'StudentCard("C2025001", "张三", 20)' },
      { id: '4', label: '空 4：解冻', placeholder: 'card1.unfreeze_card()', indentHint: '顶格写', answer: 'card1.unfreeze_card()' },
      { id: '5', label: '空 5：充值', placeholder: 'card1.recharge(n)', indentHint: '顶格写', answer: 'card1.recharge(n)' },
      { id: '6', label: '空 6：消费', placeholder: 'card1.consume(m)', indentHint: '顶格写', answer: 'card1.consume(m)' },
    ],
    expectedOutput: `饭卡C2025001已冻结
饭卡已冻结，无法消费！
饭卡编号：C2025001，持卡人：张三，当前余额：20元，状态：已冻结
饭卡C2025001已解冻
充值100元成功，当前余额：120元
余额不足，消费失败
饭卡编号：C2025001，持卡人：张三，当前余额：120元，状态：正常`,
    referenceAnswer: `class StudentCard:
    def __init__(self, card_id, student_name, balance=0, is_frozen=False):
        self.card_id = card_id
        self.student_name = student_name
        self.balance = balance
        self.is_frozen = is_frozen

    def recharge(self, money):
        if self.is_frozen:
            print(f"饭卡{self.card_id}已冻结，无法充值！")
        elif money <= 0:
            print("充值金额必须大于0")
        else:
            self.balance += money
            print(f"充值{money}元成功，当前余额：{self.balance}元")

    def consume(self, money):
        if self.is_frozen:
            print("饭卡已冻结，无法消费！")
        elif money > self.balance:
            print("余额不足，消费失败")
        else:
            self.balance -= money
            print(f"消费{money}元成功，当前余额：{self.balance}元")

    def freeze_card(self):
        self.is_frozen = True
        print(f"饭卡{self.card_id}已冻结")

    def unfreeze_card(self):
        if self.is_frozen:
            self.is_frozen = False
            print(f"饭卡{self.card_id}已解冻")
        else:
            print(f"饭卡{self.card_id}未被冻结，无需解冻")

    def show_card_info(self):
        status = "已冻结" if self.is_frozen else "正常"
        print(f"饭卡编号：{self.card_id}，持卡人：{self.student_name}，当前余额：{self.balance}元，状态：{status}")

card1 = StudentCard("C2025001", "张三", 20)
card1.freeze_card()
card1.consume(10)
card1.show_card_info()
card1.unfreeze_card()
n = 100
card1.recharge(n)
m = 150
card1.consume(m)
card1.show_card_info()`,
    explanation: [
      '__init__ 参数顺序必须与 main 中 StudentCard("C2025001", "张三", 20) 对应：card_id、student_name、balance，is_frozen 放最后给默认值 False。',
      '默认值 balance=0、is_frozen=False 满足「初始默认值」要求。',
      'unfreeze_card 与已给的 freeze_card 结构对称，注意文案「已解冻 / 未被冻结，无需解冻」。',
      '缩进：空 1、空 2 前面是裸换行（模板行尾无空格），内容必须自带 4 空格缩进；空 3~6 顶格写即可。',
      '题面样例的余额数字与模板逻辑不符：模板 recharge 是 self.balance += money，初始 20 充 100 应为 120，判题以参考代码实际运行为准。',
    ],
    pitfallNote: '空 1、空 2 必须自带 4 空格缩进，否则类体结构会错。',
  },
  {
    id: 'mock-fill-2-bmi',
    chapter: 11,
    title: '模拟考填空 2：数据分析-B（BMI 统计）',
    type: 'fill-blank',
    source: '2026 秋季模拟考试 · 程序片段填空',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '读取 bmi.csv（字段：班级、姓名、身高(米)、体重(公斤)）到 DataFrame，补充：① 输出 DataFrame 基本信息；② 输出描述性统计；③ 新增 BMI 列 = 体重 ÷ 身高²；④ 输出 BMI 最大值（保留 2 位小数）。',
    requirements: [
      '列名含括号，身高(米)、体重(公斤) 的括号是列名的一部分，不要漏。',
      'BMI 公式：体重(kg) ÷ 身高(m)²，平方用 ** 2，分母要加括号。',
      'BMI 最大值保留 2 位小数。',
    ],
    sampleOutputDesc: '输出 df.info() 摘要、describe() 统计表，以及 BMI 最大值（2 位小数）',
    starterCode: '# 填空题：请在下方各空位填入正确代码\n',
    templateCode: `import pandas as pd

df = pd.read_csv("bmi.csv")
{{1}}
{{2}}
df['BMI'] = {{3}}
print(f"BMI最大值：{round({{4}}, 2)}")`,
    blanks: [
      { id: '1', label: '空 1：DataFrame 基本信息', placeholder: 'df.info()', indentHint: '顶格写', answer: 'df.info()' },
      { id: '2', label: '空 2：描述性统计', placeholder: 'df.describe()', indentHint: '顶格写', answer: 'df.describe()' },
      {
        id: '3',
        label: '空 3：BMI 列',
        placeholder: "df['体重(公斤)'] / (df['身高(米)'] ** 2)",
        indentHint: '顶格写',
        answer: "df['体重(公斤)'] / (df['身高(米)'] ** 2)",
      },
      { id: '4', label: '空 4：BMI 最大值', placeholder: "df['BMI'].max()", indentHint: '顶格写', answer: "df['BMI'].max()" },
    ],
    virtualFiles: {
      'bmi.csv': `班级,姓名,身高(米),体重(公斤)
一班,张三,1.75,68
一班,李四,1.62,55
二班,王五,1.80,82
二班,赵六,1.70,60
`,
    },
    expectedOutputFile: 'bmi-result.txt',
    expectedOutput: '',
    referenceAnswer: `import pandas as pd

df = pd.read_csv("bmi.csv")
df.info()
df.describe()
df['BMI'] = df['体重(公斤)'] / (df['身高(米)'] ** 2)
print(f"BMI最大值：{round(df['BMI'].max(), 2)}")`,
    explanation: [
      'df.info() 输出行列数、每列非空数量与 dtype、内存占用；df.describe() 输出数值列的 count/mean/std/min/25%/50%/75%/max。',
      'BMI 公式：体重(kg) ÷ 身高(m)²，注意平方是 ** 2，且分母要加括号。',
      '列名含括号 身高(米)，写代码时括号是列名的一部分，不要漏。',
    ],
    pitfallNote: 'df.info() / df.describe() 的输出依赖 pandas 版本，判题以结构为准。',
  },
  {
    id: 'mock-fill-3-password',
    chapter: 5,
    title: '模拟考填空 3：定义函数分析密码强度',
    type: 'fill-blank',
    source: '2026 秋季模拟考试 · 程序片段填空',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '中等',
    description:
      '补充函数定义 check_password(password, min_length=8)：① 检查长度是否达到 min_length；② 检查是否包含大写字母、小写字母、数字；③ 强度规则：弱 = 不满足最小长度或只有单一类型字符；中 = 满足长度且含 2 种类型；强 = 3 种类型。',
    requirements: [
      '先判长度：不满足长度直接返回「弱，长度不足」（中文逗号，文案与样例一致）。',
      '统计类型数：三种类型分别用 any(... for c in password) 检测。',
      '分级：types ≤ 1 → 弱；== 2 → 中；== 3 → 强。',
      '均为 return 字符串，调用处 print() 输出（模板已给）。',
    ],
    sampleInputDesc: '第一行输入密码，第二行输入 min_length（可空）',
    sampleOutputDesc: '输出「弱，长度不足」/「弱」/「中」/「强」之一',
    starterCode: '# 填空题：请补全 check_password 函数体（须自带 4 空格缩进）\n',
    templateCode: `def check_password(password, min_length=8):
{{1}}

pwd = input()
min_len = input()
if min_len.strip():
    print(check_password(pwd, int(min_len)))
else:
    print(check_password(pwd))`,
    blanks: [
      {
        id: '1',
        label: '空 1：补全函数体',
        placeholder:
          '    if len(password) < min_length:\n        return "弱，长度不足"\n    ...',
        indentHint: '函数体内，须自带 4 空格缩进',
        answer: `    if len(password) < min_length:
        return "弱，长度不足"
    types = 0
    if any(c.islower() for c in password):
        types += 1
    if any(c.isupper() for c in password):
        types += 1
    if any(c.isdigit() for c in password):
        types += 1
    if types <= 1:
        return "弱"
    elif types == 2:
        return "中"
    else:
        return "强"`,
        multiline: true,
      },
    ],
    defaultStdin: 'ABCDE123\n6\n',
    expectedOutput: '中',
    referenceAnswer: `def check_password(password, min_length=8):
    if len(password) < min_length:
        return "弱，长度不足"
    types = 0
    if any(c.islower() for c in password):
        types += 1
    if any(c.isupper() for c in password):
        types += 1
    if any(c.isdigit() for c in password):
        types += 1
    if types <= 1:
        return "弱"
    elif types == 2:
        return "中"
    else:
        return "强"


pwd = input()
min_len = input()
if min_len.strip():
    print(check_password(pwd, int(min_len)))
else:
    print(check_password(pwd))`,
    explanation: [
      '先判长度：不满足长度直接返回「弱，长度不足」（注意逗号是中文逗号、文案与样例一致）。',
      '统计类型数：三种类型分别用 any(... for c in password) 检测，命中则 types+1。any + 生成器表达式可提前短路，比手写循环简洁。',
      '分级：types ≤ 1 → 弱；== 2 → 中；== 3 → 强。',
      '均为 return 字符串，调用处 print() 输出（模板已给调用语句）。',
    ],
    pitfallNote: '「弱，长度不足」里的逗号必须是中文逗号。',
  },
  {
    id: 'mock-code-1-triangle',
    chapter: 4,
    title: '模拟考编程 1：数字三角形',
    type: 'coding',
    source: '2026 秋季模拟考试 · 编程题',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '基础',
    description: '输入整数 n，输出 n 行「数字字符三角形」：每个数是所在列号 × 3，数字之间一个空格。',
    requirements: [
      '外层 i 控制行号（1~n），第 i 行有 i 个数。',
      '内层 j 是列号（1~i），值 = j * 3。',
      '数字之间一个空格，行尾无多余空格。',
    ],
    sampleInputDesc: '一行一个整数 n',
    sampleOutputDesc: 'n 行，第 i 行输出 i 个数，数值为 列号×3',
    starterCode: `# 输入 n，输出 n 行数字三角形（每个数 = 列号 × 3）
n = int(input())
# TODO: 用嵌套循环 + join 输出
`,
    defaultStdin: '5\n',
    expectedOutput: `3
3 6
3 6 9
3 6 9 12
3 6 9 12 15`,
    referenceAnswer: `n = int(input())
for i in range(1, n + 1):
    print(" ".join(str(j * 3) for j in range(1, i + 1)))`,
    explanation: [
      '外层 i 控制行号（1~n），第 i 行有 i 个数。',
      '内层 j 是列号（1~i），值 = j * 3。',
      '用生成器 + " ".join(...) 拼接成「数字之间一个空格」，避免手写循环拼字符串。',
    ],
  },
  {
    id: 'mock-code-2-branch',
    chapter: 3,
    title: '模拟考编程 2：使用多分支编程（AI 助手评级）',
    type: 'coding',
    source: '2026 秋季模拟考试 · 编程题',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '基础',
    description:
      '输入 1-10 之间的数字，返回 AI 助手评级：1-3 基础级AI；4-6 进阶级AI；7-8 专业级AI；9-10 专家级AI；其他输出「请输入1-10之间的评分」。',
    requirements: [
      '用链式比较 1 <= score <= 3，比 and 组合更简洁。',
      '多分支区间互斥，自上而下按分数从小到大。',
      'else 兜底处理 0、11、负数等非法输入。',
    ],
    sampleInputDesc: '一行一个整数 score',
    sampleOutputDesc: '输出对应级别的中文说明',
    starterCode: `# 输入 1-10 的评分，按区间输出 AI 助手级别
score = int(input())
# TODO: 用 if/elif/else 链式比较实现
`,
    defaultStdin: '2\n',
    expectedOutput: '基础级AI: 能回答简单问题，处理基本任务',
    referenceAnswer: `score = int(input())
if 1 <= score <= 3:
    print("基础级AI: 能回答简单问题，处理基本任务")
elif 4 <= score <= 6:
    print("进阶级AI: 能理解上下文，进行简单推理")
elif 7 <= score <= 8:
    print("专业级AI: 能处理复杂问题，提供专业建议")
elif 9 <= score <= 10:
    print("专家级AI: 能创造性思考，解决创新性问题")
else:
    print("请输入1-10之间的评分")`,
    explanation: [
      '链式比较 1 <= score <= 3 比 score >= 1 and score <= 3 更简洁，是 Python 特色。',
      '多分支顺序：区间互斥，顺序不影响正确性；但建议自上而下按分数从小到大。',
      'else 兜底处理 0、11、负数等非法输入。',
      '判分说明：平台该题 5 条测试数据中第 1 条判「输出错误」，题面样例行带一个未配对的前导引号，以本答案的干净文案为准。',
    ],
    pitfallNote: '输出文案冒号后必须有一个空格，且不要带前导引号。',
  },
  {
    id: 'mock-code-3-file',
    chapter: 8,
    title: '模拟考编程 3：文件-A（成绩表汇总）',
    type: 'coding',
    source: '2026 秋季模拟考试 · 编程题',
    scoreLabel: '10 分',
    isExamScope: true,
    difficulty: '综合',
    description:
      '读取 s.txt（每行：学号 姓名 Python 高数 英语，空格分隔），计算每人总成绩并加一列写入 d.txt；d.txt 最后两行分别是各门课程的最高分和最低分。',
    requirements: [
      '逐行 split() 保存，先过滤空行。',
      '写每人行：原行 + 总分，用 map(int) 转数值后求和。',
      '课程最高/最低按列聚合：max(c[i] for c in courses)。',
      '只统计三门课程，不含总分列。',
      '最后两行文案固定为「课程最高分 」/「课程最低分 」（后接三科数值）。',
    ],
    sampleInputDesc: 's.txt 内容：学号 姓名 Python 高数 英语（空格分隔）',
    sampleOutputDesc: 'd.txt：每人一行含总分，末尾两行为课程最高分 / 最低分',
    starterCode: `# 读取 s.txt，生成 d.txt（含每人总分 + 课程最高/最低分）
rows = []
with open("s.txt", "r", encoding="utf-8") as f:
    for line in f:
        parts = line.split()
        if parts:
            rows.append(parts)

# TODO: 写每人行 + 课程最高分 / 最低分两行
`,
    virtualFiles: {
      's.txt': `2025001 李明 85 92 78
2023002 张伟 78 85 90
2023003 王强 92 88 82
`,
    },
    expectedOutputFile: 'd.txt',
    expectedOutput: '',
    referenceAnswer: `rows = []
with open("s.txt", "r", encoding="utf-8") as f:
    for line in f:
        parts = line.split()
        if parts:
            rows.append(parts)

with open("d.txt", "w", encoding="utf-8") as f:
    for parts in rows:
        scores = list(map(int, parts[2:]))
        f.write(" ".join(parts) + " " + str(sum(scores)) + "\\n")

    courses = [list(map(int, p[2:])) for p in rows]
    maxs = [max(c[i] for c in courses) for i in range(3)]
    mins = [min(c[i] for c in courses) for i in range(3)]
    f.write("课程最高分 " + " ".join(map(str, maxs)) + "\\n")
    f.write("课程最低分 " + " ".join(map(str, mins)) + "\\n")`,
    explanation: [
      '读入建表：逐行 split() 保存，先过滤空行。',
      '写每人行：parts 是字符串列表（学号/姓名/三科），parts[2:] 是成绩，map(int) 转数值后求和，拼成原行 + 总分。',
      '课程最高/最低：把每人成绩取出来组成 courses（每人一个三元素列表），按列（课程）取 max/min：max(c[i] for c in courses)。',
      '最后两行文案固定为「课程最高分 」/「课程最低分 」（一个空格分隔，后接三科数值）。',
      '注意只统计三门课程，不含总分列——这是容易误算的点。',
    ],
    pitfallNote: '按列聚合需要「转置思维」：max(c[i] for c in courses)。',
  },
];
