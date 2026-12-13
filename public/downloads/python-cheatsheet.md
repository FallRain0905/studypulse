# Python 核心语法、Pandas 数据处理与 Matplotlib 绘图速查手册

> **使用说明**：本手册专为机考冲刺与实战快速查阅设计。前半部分梳理 Python 底层核心结构与高频易错点；后半部分重点拆解 **Pandas 数据处理**与 **Matplotlib（类 MATLAB 风格）科学绘图**的标准代码框架及经典例题。

---

## 第一部分：Python 核心语法与经典结构速查

### 1. 基础数据结构对比（必考辨析）

| 数据类型 | 符号 | 是否可变 | 是否有序/索引 | 元素限制与核心特点 |
| :--- | :--- | :--- | :--- | :--- |
| **列表 (`list`)** | `[1, 2, 3]` | **可变** | 有序，支持 `ls[0]` | `ls.reverse()` / `ls.sort()` **原地修改且返回 `None`** |
| **元组 (`tuple`)** | `(1, 2, 3)` | **不可变** | 有序，支持 `t[0]` | 单元素**必须加逗号** `(1,)`；常用于函数多返回值 |
| **集合 (`set`)** | `{1, 2, 3}` | **可变** | 无序，**无索引** | **空集合必须写 `set()`**；自动去重；支持 `&`(交) `\|`(并) `-`(差) |
| **字典 (`dict`)** | `{'a': 1}` | **可变** | 按键查找 `d['a']` | **空字典为 `{}`**；**键(Key)必须唯一且不可变**；`in` 只查键 |

### 2. 高频万能代码结构模板

#### (1) 未知长度输入（哨兵循环 + 安全求最值）
```python
total, count = 0, 0
mx = None                        # 防坑：用 None 初始化，避免全负数输入时最大值错算成 0

while True:
    x = int(input())
    if x == -1:                  # 哨兵判断必须放在最前面，防止 -1 污染统计结果
        break
    total += x
    count += 1
    if mx is None or x > mx:     # 利用 or 短路求值安全更新最大值
        mx = x

if count > 0:                    # 防除零崩溃
    print(f"最大值: {mx}, 平均值: {total / count:.2f}")
```

#### (2) 素数判定（布尔短路提前止损）
```python
n = int(input())
ok = n >= 2                      # 1 和负数不是素数
i = 2
while ok and i * i <= n:         # ok 变成 False 时立刻触发短路停止循环
    if n % i == 0:
        ok = False
    i += 1
print("是素数" if ok else "不是素数")
```

#### (3) 字典词频统计（`.get()` 默认值神技）
```python
words = ["apple", "banana", "apple", "orange", "banana", "apple"]
counts = {}
for w in words:
    counts[w] = counts.get(w, 0) + 1   # 找不到键时默认返回 0，绝不报 KeyError

# 按出现次数从高到低排序输出
for k, v in sorted(counts.items(), key=lambda item: item[1], reverse=True):
    print(f"{k}: {v}")
```

---

## 第二部分：Pandas 数据处理核心实战

`pandas` 是 Python 数据分析的核心库，你可以把它理解成**“可编程的超级 Excel”**。它有两个核心对象：
* **`Series`**：带索引的一维数组（相当于 Excel 中的**一列**）。
* **`DataFrame`**：带行索引和列名的二维表格（相当于一整张 **Excel 工作表**）。

### 1. 标准导入与读写数据

```python
import pandas as pd              # 行业统一约定简写为 pd
import numpy as np               # 数值计算库，常与 pandas 配合

# 1. 读取数据
df = pd.read_csv("data.csv", encoding="utf-8")   # 读取 CSV（中文报错可换 encoding="gbk"）
# df = pd.read_excel("data.xlsx", sheet_name=0)  # 读取 Excel

# 2. 保存结果（index=False 极其重要，避免把行号 0,1,2... 存成多余的一列）
df.to_csv("result.csv", index=False, encoding="utf-8-sig")
```

### 2. 数据体检（拿到数据先敲这 4 句）

```python
print(df.head(5))        # 查看前 5 行数据（默认 5 行）
print(df.shape)          # 查看维度：(行数, 列数)
print(df.info())         # 查看每列的数据类型及非空值数量（快速定位缺失值）
print(df.describe())     # 一键输出数值列的均值、标准差、最值、四分位数
```

### 3. 核心操作 5 大经典结构

#### (1) 选取列与切片（`loc` 与 `iloc` 辨析）
* **按列名选取**：
  * `df["成绩"]` $\rightarrow$ 返回单列（`Series`）
  * `df[["姓名", "成绩"]]` $\rightarrow$ **注意双层中括号**，返回多列子表（`DataFrame`）
* **精准定位（行 + 列）**：
  * `df.loc[行标签, 列名]`：**按名字**定位（切片时**包含**右端点，如 `df.loc[0:2, "姓名":"数学"]`）。
  * `df.iloc[行下标, 列下标]`：**按数字位置**定位（切片时**左闭右开**，如 `df.iloc[0:3, 0:2]`）。

#### (2) 条件筛选（注意括号与逻辑符号！）
> **⚠️ 致命陷阱**：Pandas 中多个条件组合**不能用 `and` / `or` / `not`**，必须用 **`&`（且）、`|`（或）、`~`（非）**，且**每个条件必须用小括号 `()` 括起来**！

```python
# 筛选：数学 > 85 且 班级为 "一班" 的学生
high_math = df[(df["数学"] > 85) & (df["班级"] == "一班")]

# 筛选：总分 >= 270 或 英语 == 100
top_students = df[(df["总分"] >= 270) | (df["英语"] == 100)]
```

#### (3) 新增列与排序
```python
# 1. 向量化新增列（无需写 for 循环，整列自动对齐计算）
df["总分"] = df["语文"] + df["数学"] + df["英语"]
df["是否及格"] = np.where(df["数学"] >= 60, "及格", "不及格")

# 2. 按指定列排序（ascending=False 表示降序）
df_sorted = df.sort_values(by=["总分", "数学"], ascending=[False, False])
```

#### (4) 缺失值与重复值清洗
```python
print(df.isnull().sum())                 # 统计每列有多少个缺失值 (NaN)

df_clean = df.dropna()                   # 方案 A：直接删除包含缺失值的行
df["数学"] = df["数学"].fillna(df["数学"].mean())  # 方案 B：用该列平均值填补缺失值
df = df.drop_duplicates(subset=["学号"]) # 按“学号”去除重复行
```

#### (5) 分组聚合（`groupby` —— 数据分析灵魂操作）
口诀：**按谁分组，就把谁放进 `groupby()` 的小括号里；统计谁，就把谁放进后面的方括号 `[]` 里。**

```python
# 计算每个“班级”的“数学”平均分和最高分
class_stats = df.groupby("班级")["数学"].agg(["mean", "max", "count"])

# 多列聚合：按“班级”分组，同时算语文均值、数学总和
multi_stats = df.groupby("班级").agg({
    "语文": "mean",
    "数学": "sum"
}).reset_index()   # reset_index() 把分组索引还原为普通列，方便后续处理
```

### 4. Pandas 经典实战例题

**【例题】学生成绩综合分析**
给定包含 `姓名, 班级, 语文, 数学` 的成绩表，要求：(1) 填补数学缺失值为 `0`；(2) 计算每人总分；(3) 找出总分大于 `160` 的学生并按总分降序排列；(4) 统计各班总分的平均分。

```python
import pandas as pd

# 构造模拟数据
data = {
    "姓名": ["张三", "李四", "王五", "赵六", "钱七"],
    "班级": ["A班", "B班", "A班", "B班", "A班"],
    "语文": [85, 78, 92, 65, 88],
    "数学": [90, None, 85, 72, 95]
}
df = pd.DataFrame(data)

# 1. 缺失值填补为 0
df["数学"] = df["数学"].fillna(0)

# 2. 计算总分
df["总分"] = df["语文"] + df["数学"]

# 3. 筛选总分 > 160 并降序排列
优秀名单 = df[df["总分"] > 160].sort_values(by="总分", ascending=False)
print("=== 优秀学生名单 ===")
print(优秀名单)

# 4. 统计各班总分平均分
班级均分 = df.groupby("班级")["总分"].mean().round(2)
print("\n=== 各班总分均分 ===")
print(班级均分)
```

---

## 第三部分：Matplotlib 科学绘图（类 MATLAB 风格）

你提到的“matlab绘图”，在 Python 中对应的就是 **`matplotlib.pyplot`**。它的接口设计高度模仿 MATLAB，熟悉 MATLAB 的同学上手极快。

### 1. 标准导入与中文防乱码固定头（必背！）

Matplotlib 默认不支持中文字体，画中文标题或坐标轴会变成方框 `□□□`。每次绘图开头直接粘贴以下 4 行模板：

```python
import matplotlib.pyplot as plt
import numpy as np

plt.rcParams["font.sans-serif"] = ["SimHei", "Arial Unicode MS"]  # Windows用SimHei，Mac用Arial Unicode MS
plt.rcParams["axes.unicode_minus"] = False                        # 正常显示负号 '-'
```

### 2. 绘图标准结构骨架（5 步通用流程）

```python
# 第 1 步：创建画布（可选，设置图片宽高，单位英寸）
plt.figure(figsize=(8, 5), dpi=100)

# 第 2 步：核心绘图命令（折线、柱状、散点等）
plt.plot(x, y, color="red", linestyle="-", linewidth=2, marker="o", label="曲线1")

# 第 3 步：装饰图表（标题、坐标轴标签、图例、网格）
plt.title("图表主标题", fontsize=14)
plt.xlabel("X轴名称（单位）", fontsize=12)
plt.ylabel("Y轴名称（单位）", fontsize=12)
plt.legend(loc="best")           # 显示图例（前提是 plot 里写了 label=...）
plt.grid(True, linestyle="--", alpha=0.5)  # 添加半透明虚线网格

# 第 4 步：调整坐标轴范围（可选）
plt.xlim(0, 10)
plt.ylim(-1.5, 1.5)

# 第 5 步：保存与显示（⚠️ savefig 必须写在 show 之前，否则保存下来是全白图片！）
plt.savefig("my_plot.png", bbox_inches="tight")
plt.show()
```

### 3. 四大高频图表速查模板

| 图表类型 | 核心函数 | 典型用途 | 关键参数示例 |
| :--- | :--- | :--- | :--- |
| **折线图** | `plt.plot(x, y)` | 趋势变化、函数图像 | `color='b', linestyle='--', marker='s'` |
| **散点图** | `plt.scatter(x, y)` | 相关性分析、分布观察 | `s=50` (点大小), `c='red'` (颜色), `alpha=0.6` (透明度) |
| **柱状图** | `plt.bar(x, height)` | 类别数量/均值对比 | `width=0.5` (柱宽), `color='skyblue'` |
| **直方图** | `plt.hist(data, bins=10)` | 连续数据的频数分布 | `bins=20` (分组柱数), `edgecolor='black'` |

### 4. 子图排版（类似 MATLAB 的 `subplot`）

当需要在同一张大图里并排画多个小图时，使用 `plt.subplot(行数, 列数, 当前第几个)`：

```python
x = np.linspace(0, 2 * np.pi, 100)   # 生成 0 到 2π 之间的 100 个等距点（类比 MATLAB linspace）

plt.figure(figsize=(10, 4))

# 第 1 个子图（1行2列的第1个）
plt.subplot(1, 2, 1)
plt.plot(x, np.sin(x), "r-", label="sin(x)")
plt.title("正弦函数")
plt.legend()
plt.grid(True)

# 第 2 个子图（1行2列的第2个）
plt.subplot(1, 2, 2)
plt.plot(x, np.cos(x), "b--", label="cos(x)")
plt.title("余弦函数")
plt.legend()
plt.grid(True)

plt.tight_layout()   # 自动调整子图间距，防止标题和坐标轴重叠
plt.show()
```

### 5. Pandas + Matplotlib 联动经典例题

**【例题】绘制各班级成绩对比双柱状图**
承接第二部分的成绩表，计算各班“语文”和“数学”的平均分，并绘制并排柱状图进行可视化对比。

```python
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

# 1. 设置中文显示
plt.rcParams["font.sans-serif"] = ["SimHei", "Arial Unicode MS"]
plt.rcParams["axes.unicode_minus"] = False

# 2. 准备并聚合数据
df = pd.DataFrame({
    "班级": ["A班", "B班", "A班", "B班", "C班", "C班"],
    "语文": [85, 78, 92, 65, 88, 82],
    "数学": [90, 80, 85, 72, 95, 89]
})
summary = df.groupby("班级")[["语文", "数学"]].mean().reset_index()

# 3. 绘制并排柱状图
x = np.arange(len(summary["班级"]))   # X轴基准位置 [0, 1, 2]
width = 0.35                          # 每根柱子的宽度

plt.figure(figsize=(7, 5))
plt.bar(x - width/2, summary["语文"], width, label="语文均分", color="#4C72B0")
plt.bar(x + width/2, summary["数学"], width, label="数学均分", color="#DD8452")

# 4. 设置刻度标签与装饰
plt.xticks(x, summary["班级"], fontsize=11)   # 把数字刻度 0,1,2 替换为班级名称
plt.ylabel("平均分数", fontsize=12)
plt.title("各班级语文与数学平均分对比", fontsize=14)
plt.ylim(0, 105)
plt.legend()
plt.grid(axis="y", linestyle="--", alpha=0.4)

plt.tight_layout()
plt.show()
```

---

## 考前/实战 5 条避坑口诀

1. **读写文件**：`to_csv(..., index=False)` 别忘写，否则多出无用索引列。
2. **Pandas 多条件**：只能用 `&`、`|`、`~`，**每个条件必须加小括号 `()`**。
3. **Matplotlib 中文**：开头必加 `plt.rcParams["font.sans-serif"] = ["SimHei"]`。
4. **保存图片顺序**：`plt.savefig()` 必须放在 `plt.show()` **前面**。
5. **MATLAB 思维迁移**：`np.linspace()`、`plt.subplot()`、`plt.plot()`、`plt.xlabel()`、`plt.legend()` 用法与 MATLAB 几乎一致，可直接迁移使用。