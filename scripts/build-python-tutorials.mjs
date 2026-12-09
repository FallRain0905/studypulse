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

  // 参考骨架：> 1) … > 2) …
  const skeleton = [];
  for (const line of body.split('\n')) {
    const m = /^>\s*(\d+)\)\s*(.+)$/.exec(line.trim());
    if (m) skeleton[Number(m[1]) - 1] = m[2].trim();
  }

  return items.map((it, idx) => {
    const statement = it.text.join('\n').trim();
    const hint = skeleton[idx] || '';
    const difficulty = idx >= items.length - 1 ? '综合压轴' : idx >= 1 ? '常考' : '入门';
    return {
      id: `ch${siteChapter}-we${idx + 1}-${slug(statement.slice(0, 20))}`,
      title: `自测题 ${it.no}：${plain(statement).slice(0, 34)}${plain(statement).length > 34 ? '…' : ''}`,
      difficulty,
      source: `资料库 ${META[siteChapter].title} 自测题`,
      problemStatement: statement,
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
