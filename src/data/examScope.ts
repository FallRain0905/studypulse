/**
 * Python 课程考试范围（唯一数据源）
 *
 * 依据老师《Python 数据分析考试说明》原文整理。全站所有「考试范围」表述
 * 都从这里取，避免各处硬编码「4~8 章」这类过时的期中范围。
 *
 * 考试题型：① 选择题 ② 编程题 ③ 程序片段填空题（主要考函数、面向对象、数据分析）
 */

/** 考试说明原文的 8 项范围 */
export const EXAM_SCOPE_ITEMS: Array<{
  no: number;
  title: string;
  detail: string;
  /** 对应网站章号；空数组表示跨章或不单独成章 */
  chapters: number[];
  /** 明确不考的内容 */
  excluded?: string;
}> = [
  {
    no: 1,
    title: '基础语法与输入输出',
    detail:
      '对象、标识符及关键字、运算符、字符串处理各种方法、math 函数、f-String、format 格式输出、IPO',
    chapters: [1, 2],
  },
  {
    no: 2,
    title: '选择结构',
    detail: '关系运算符、逻辑运算符（and / or / not），如闰年判断、if / elif / else 嵌套',
    chapters: [3],
  },
  {
    no: 3,
    title: '循环结构',
    detail: 'for、while、break、continue、循环嵌套，如素数、乘法表',
    chapters: [4],
  },
  {
    no: 4,
    title: '函数',
    detail: '基本概念、按要求定义函数和调用函数、return 语句、局部变量和全局变量',
    chapters: [5],
    excluded: '递归不单独考但可用；函数模块化文件上传题不考',
  },
  {
    no: 5,
    title: '列表与字典',
    detail: '一维列表（列表常用方法）、二维列表、字典',
    chapters: [6, 7],
    excluded: '元组和集合不针对备考，但不限制定用它们解决问题',
  },
  {
    no: 6,
    title: '面向对象',
    detail: '类和对象的基本概念；按题目要求定义类和创建对象，通过对象调用对象成员',
    chapters: [10],
    excluded: '继承和多态（选做）不考',
  },
  {
    no: 7,
    title: '文件',
    detail: '文件的概念、路径的概念、读取文件，数据处理后按要求再写入文件',
    chapters: [8],
    excluded: '读写文件类型包括文本文件、CSV 文件',
  },
  {
    no: 8,
    title: '数据分析',
    detail: 'pandas 和 matplotlib，内容和难度类似作业',
    chapters: [11, 12],
    excluded:
      'numpy 不针对备考但可用；pandas 的分组聚合、数据合并、数据清洗、数据标准化不考；matplotlib 的多图形和多坐标系不考',
  },
];

/** 全站统一的「考试范围」文案 */
export const EXAM_SCOPE_LABEL = '全部章节范围';

/** 章节 → 是否属于考试范围（与 knowledgeData 的 CHAPTERS 保持一致） */
export const EXAM_SCOPE_CHAPTERS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];

/** 不针对备考但允许使用的章节 */
export const OPTIONAL_CHAPTERS = [13];

/** 考试注意事项（原文三条） */
export const EXAM_NOTES = [
  '作业中涉及的知识点一定要掌握；选做作业涉及的知识点不考（如集合和元组、面向对象-继承和多态）。',
  '考试为闭卷考试。',
  '断网，可以使用 PyCharm 工具。',
];

/** 章节号 → 章节短名（用于题目来源展示，替代作业编号） */
export const CHAPTER_SHORT_NAMES: Record<number, string> = {
  1: '基础语法与输入输出',
  2: '字符串处理',
  3: '选择结构',
  4: '循环结构',
  5: '函数',
  6: '列表',
  7: '字典、集合与元组',
  8: '数据文件与 CSV',
  10: '面向对象',
  11: 'Pandas 数据分析',
  12: 'Matplotlib 可视化',
  13: 'Numpy 数值计算',
};

/** 生成统一的题目来源文案：第 N 章 · 章节名 */
export function chapterSourceLabel(chapter: number, extra?: string): string {
  const name = CHAPTER_SHORT_NAMES[chapter] ?? '综合';
  return extra ? `第 ${chapter} 章 ${name} · ${extra}` : `第 ${chapter} 章 ${name}`;
}
