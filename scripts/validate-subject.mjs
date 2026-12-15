#!/usr/bin/env node
/**
 * 科目数据校验器（统一标准）
 *
 * 规范正文：docs/subject-standard.md      规则清单：node scripts/validate-subject.mjs --list-rules
 * 骨架生成：scripts/new-subject.mjs
 *
 * 用法：
 *   node scripts/validate-subject.mjs <科目 id | 目录路径> [--json] [--strict] [--no-coverage] [--only <文件>]
 *   node scripts/validate-subject.mjs --self-test
 *   node scripts/validate-subject.mjs --list-rules
 *
 * --only <文件>：只看某个文件的问题（相对科目目录，如 tutorials/ch05.json），退出码也只按它算。
 *
 * 退出码：0 = 无 error（可有 warning / 待替换示例）；1 = 有 error（--strict 时 warning / 待替换也算）；2 = 用法错误。
 * 只读脚本：只读取 JSON，不写任何文件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_ROOT = path.join(ROOT, 'src', 'data');
const FIXTURE_ROOT = path.join(ROOT, 'scripts', 'fixtures');

// ==================== 规则清单 ====================

/** 规则编号 → 说明。docs/subject-standard.md 的规则表与此保持一致。 */
const RULES = {
  // 清单 subject.json
  S000: 'subject.json 必须存在且是对象',
  S001: 'id 必须是小写 kebab-case（^[a-z][a-z0-9]*(-[a-z0-9]+)*$）',
  S002: 'id 不得与已有科目 / 功能区 ID 重复（hub notes drive admin python cet4 cet6 general math）',
  S003: 'idPrefix 必须等于 `<id>-`',
  S004: 'storageKey 必须等于 `studypulse_<id>_progress_v1`',
  S005: 'accent 必须是既有 8 色之一',
  S006: 'icon 必须是非空 PascalCase 字符串，且是 lucide-react 已导出的图标名',
  S007: 'name / shortName 必须是非空字符串',
  S008: 'formula 必须是 none 或 latex',
  S009: 'modules 只能包含已知模块键，chapters 必须启用；labs（代码实验）不受支持',
  S010: 'source 若填写必须是字符串',
  // 章节 chapters.json
  C001: '启用 chapters 时 chapters.json 必须存在且是非空数组',
  C002: 'chapter 必须是正整数',
  C003: '章号必须从 1 开始连续、不得重复',
  C004: 'title / shortTitle 必须非空，title 不得重复',
  C005: 'accent 必须是既有 8 色之一',
  C006: 'sourceNo 若填写必须是正整数；sourceTitle 若填写必须是字符串',
  C007: 'subtitle 必须是字符串，summary 必须非空',
  // 考试范围 scope.json
  R001: '启用 scope 时 scope.json 必须存在且是对象',
  R002: 'label 必须固定为「全部章节范围」',
  R003: 'items 必须非空；no 从 1 开始连续；title / detail 必须非空',
  R004: 'items[].chapters 必须是数组且引用的章都存在；excluded 若填写必须是字符串',
  R005: 'optionalChapters 必须是数组且引用的章都存在',
  R006: 'notes 必须是字符串数组',
  R007: '范围文案不得出现「最新考纲」「期中」或「第 N~M 章」式范围',
  // 题库 mcq.json
  Q001: '启用 mcq 时 mcq.json 必须存在且是数组（空数组记 warning）',
  Q002: 'id 必须是非空字符串',
  Q003: 'chapter 引用的章必须存在',
  Q004: 'options 必须恰好包含 A/B/C/D 且都非空',
  Q005: 'answer 必须是 A/B/C/D 之一',
  Q006: 'stem / explanation / source 必须非空',
  Q007: 'section 必须非空',
  Q008: 'code 必须是字符串或 null',
  // 闪卡 flashcards.json
  F001: '启用 flashcards 时 flashcards.json 必须存在且是数组（空数组记 warning）',
  F002: 'id 必须是非空字符串',
  F003: 'chapter 引用的章必须存在',
  F004: 'tag / front / back 必须非空；frontCode / backCode / tip 若填写必须是字符串',
  // 教案 tutorials/chNN.json
  T001: '启用 tutorials 时 tutorials/ 必须存在，文件名必须是 chNN.json（两位补零）',
  T002: '一章一文件，文件内容必须是单个对象且 chapter 与文件名一致',
  T003: 'title / subtitle / intro 必须是字符串，estimatedMinutes 必须是正整数，learningGoals 必须是非空字符串数组，sections / workedExamples / summaryCheatsheet 必须是数组',
  T004: 'section：id / title / concept 非空，keyRules 是字符串数组，codeDemo 含 title / code / expectedOutput / lineByLine；syntaxCard / cautionBox 若填写需结构完整',
  T005: 'workedExample：id / title / source / problemStatement / code / sampleOutput 非空，difficulty 取值受限，thinkingSteps / commonMistakes 是字符串数组，codeWalkthrough 是 {lines, explanation} 数组',
  T006: 'summaryCheatsheet 的每一项必须含非空 label，snippet / note 必须是字符串',
  T007: 'chapter 引用的章必须存在',
  // 整卷 papers/<paperId>.json
  P001: '启用 papers 时 papers/ 必须存在，文件名必须是 kebab-case 的 <paperId>.json 且与 paperId 一致',
  P002: '分值自洽：每题得分（score，缺省取 each）之和 = 大题 total；各大题 total 之和 = totalScore；分值必须是正数',
  P003: '大题 type 必须合法（mcq / true-false / fill-blank / subjective），且其下每题的 type 必须与大题一致',
  P004: 'sections 必须非空；大题 id 不重复，no / name 非空，questions 非空',
  P005: '题目 id 必须非空、唯一，且形如 `<idPrefix><paperId>-qN`',
  P006: 'chapter 引用的章必须存在',
  P007: '按题型校验：mcq 需连续 A–C/D 选项与有效 answer；true-false 需 answer 为 T 或 F；fill-blank 需非空 blanks 数组；subjective 需非空 referenceAnswer',
  P008: 'stem / explanation / source 必须非空',
  P009: 'title 必须非空，durationMinutes 必须是正整数，notes 若填写必须是字符串数组',
  P010: '整卷必须独立成卷：卷内题目的 id / 题干不得出现在日常题库 mcq.json 中',
  // 知识点 knowledge.json
  K001: '启用 knowledge 时 knowledge.json 必须存在且是数组（空数组记 warning）',
  K002: 'id 必须是非空字符串',
  K003: 'chapter 引用的章必须存在',
  K004: 'title / summary 必须非空，bullets 是字符串数组，examples 是 {title, content} 数组',
  // 跨文件
  X001: '所有内容 ID（题目 / 闪卡 / 教案节 / 例题 / 知识点 / 卷内题）必须以 idPrefix 开头',
  X002: '不得存储冗余字段 isExamScope / chapterTitle（由 chapters.json 与 scope.json 推导）',
  X003: '全科目内 ID 不得重复',
  X004: '任何字符串不得含占位符（请在此自行编写完整代码 / 参考骨架（需自行补全 / 请自行运行验证 / TODO / TBD / 待补充 / 此处省略）',
  X005: 'source 不得出现平台作业编号或平台名称（作业 51600、Module10-3、希冀、超星、educg、unipus）；裸 5 位数字记 warning',
  X006: '非范围文件出现「最新考纲」记 warning',
  X007: 'formula=latex 时，公式定界符 $ 必须成对（warning）',
  X008: '骨架示例标记「【示例-待替换】」未替换（todo，不算 error；--strict 时算）',
  // 其他
  M001: '文件存在但对应 modules.<x> 为 false，界面不会加载（warning）',
  M002: 'src/data 下的科目缺少 index.ts 入口（warning）',
  L001: 'JSON 解析失败',
};

// ==================== 常量 ====================

const RESERVED_IDS = ['hub', 'notes', 'drive', 'admin', 'python', 'cet4', 'cet6', 'general', 'math'];
const ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const ACCENTS = ['emerald', 'cyan', 'amber', 'rose', 'violet', 'indigo', 'teal', 'sky'];
const MODULES = ['chapters', 'scope', 'tutorials', 'mcq', 'flashcards', 'papers', 'knowledge'];
const DIFFICULTIES = ['入门', '常考', '综合压轴'];
const QUESTION_TYPES = ['mcq', 'true-false', 'fill-blank', 'subjective'];
const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const SCOPE_LABEL = '全部章节范围';
const PLACEHOLDERS = [
  '请在此自行编写完整代码',
  '参考骨架（需自行补全',
  '请自行运行验证',
  'TODO',
  'TBD',
  '待补充',
  '此处省略',
];
const TODO_MARK = '【示例-待替换】';
const FORBIDDEN_FIELDS = new Set(['isExamScope', 'chapterTitle']);
const FORBIDDEN_SCOPE_PHRASES = ['最新考纲', '期中'];
const PLATFORM_PATTERNS = [/作业\s*\d{4,}/, /作业\s*\d+-\d+/, /Module\s*\d+/i, /希冀|超星|educg|unipus/i];
const BARE_ID_PATTERN = /\b\d{5}\b/;

// ==================== 小工具 ====================

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim() !== '';
}
function isPositiveInt(v) {
  return Number.isInteger(v) && v > 0;
}
function isStringArray(v) {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function isTodoItem(item) {
  return JSON.stringify(item).includes(TODO_MARK);
}

function createIssues() {
  const list = [];
  return {
    list,
    error(rule, where, message) {
      list.push({ level: 'error', rule, where, message });
    },
    warn(rule, where, message) {
      list.push({ level: 'warn', rule, where, message });
    },
    todo(rule, where, message) {
      list.push({ level: 'todo', rule, where, message });
    },
  };
}

let lucideNames;
/** lucide-react 的图标名集合；读不到类型声明时返回 false（跳过校验）。 */
function getLucideIconNames() {
  if (lucideNames !== undefined) return lucideNames;
  const dts = path.join(ROOT, 'node_modules', 'lucide-react', 'dist', 'lucide-react.d.ts');
  if (!fs.existsSync(dts)) {
    lucideNames = false;
    return lucideNames;
  }
  const names = new Set();
  for (const m of fs.readFileSync(dts, 'utf8').matchAll(/declare const (\w+): LucideIcon;/g)) {
    names.add(m[1]);
  }
  lucideNames = names;
  return lucideNames;
}

function hasUnbalancedMath(s) {
  const rest = s.replace(/\\\$/g, '').replace(/\$\$[\s\S]*?\$\$/g, '');
  return (rest.match(/\$/g) || []).length % 2 === 1;
}

/** 逐个访问 JSON 里的字符串。 */
function walkStrings(value, where, visit) {
  if (typeof value === 'string') {
    visit(value, where);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => walkStrings(v, `${where}[${i}]`, visit));
    return;
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) walkStrings(v, `${where}.${k}`, visit);
  }
}

function checkSource(text, where, issues) {
  for (const re of PLATFORM_PATTERNS) {
    const m = text.match(re);
    if (m) issues.error('X005', where, `来源文案不得出现平台作业编号 / 平台名称：「${m[0]}」`);
  }
  const bare = text.match(BARE_ID_PATTERN);
  if (bare) issues.warn('X005', where, `来源文案出现疑似平台编号「${bare[0]}」，确认无误后可在标准里登记为例外`);
}

/** 通用字符串扫描：冗余字段、占位符、来源文案、公式定界符、示例标记。 */
function scanFile(data, file, ctx) {
  const { issues } = ctx;
  const scan = (value, where) => {
    if (typeof value === 'string') {
      for (const p of PLACEHOLDERS) {
        if (value.includes(p)) issues.error('X004', where, `出现占位符「${p}」`);
      }
      if (value.includes(TODO_MARK)) issues.todo('X008', where, '骨架示例尚未替换');
      if (ctx.formula === 'latex' && hasUnbalancedMath(value)) {
        issues.warn('X007', where, '公式定界符 $ 数量不成对');
      }
      if (file !== 'scope.json' && value.includes('最新考纲')) {
        issues.warn('X006', where, '界面文案不应出现「最新考纲」，统一用「全部章节范围」');
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => scan(v, `${where}[${i}]`));
      return;
    }
    if (isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        const child = `${where}.${k}`;
        if (FORBIDDEN_FIELDS.has(k)) {
          issues.error('X002', child, `冗余字段 ${k}：由 chapters.json / scope.json 推导，不得逐条存储`);
        }
        if (k === 'source' && typeof v === 'string') checkSource(v, child, issues);
        scan(v, child);
      }
    }
  };
  scan(data, file);
}

function registerId(ctx, id, where) {
  if (typeof id !== 'string' || id === '') return; // 由各模块自己的规则报错
  if (ctx.idPrefix && !id.startsWith(ctx.idPrefix)) {
    ctx.issues.error('X001', where, `ID「${id}」未以 idPrefix「${ctx.idPrefix}」开头`);
  }
  const prev = ctx.ids.get(id);
  if (prev) ctx.issues.error('X003', where, `ID「${id}」重复，首次出现于 ${prev}`);
  else ctx.ids.set(id, where);
}

function bump(ctx, chapter, field, item) {
  if (!ctx.chapters.has(chapter) || isTodoItem(item)) return;
  ctx.coverage.get(chapter)[field] += 1;
}

// ==================== 读取 ====================

function loadSubject(dir) {
  const loaded = {
    dir,
    underSrcData: !path.relative(DATA_ROOT, dir).startsWith('..'),
    manifest: undefined,
    chapters: undefined,
    scope: undefined,
    mcq: undefined,
    flashcards: undefined,
    knowledge: undefined,
    tutorials: [],
    papers: [],
    loadErrors: [],
    hasIndex: false,
  };

  const read = (rel) => {
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) return undefined;
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      loaded.loadErrors.push({ where: rel, message: e.message });
      return undefined;
    }
  };
  const readDir = (rel) => {
    const d = path.join(dir, rel);
    if (!fs.existsSync(d)) return [];
    return fs
      .readdirSync(d)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => ({ file: `${rel}/${f}`, name: f, data: read(`${rel}/${f}`) }));
  };

  loaded.manifest = read('subject.json');
  loaded.chapters = read('chapters.json');
  loaded.scope = read('scope.json');
  loaded.mcq = read('mcq.json');
  loaded.flashcards = read('flashcards.json');
  loaded.knowledge = read('knowledge.json');
  loaded.tutorials = readDir('tutorials');
  loaded.papers = readDir('papers');
  loaded.hasIndex = fs.existsSync(path.join(dir, 'index.ts'));
  return loaded;
}

// ==================== 各模块校验 ====================

function validateManifest(loaded, ctx) {
  const { issues } = ctx;
  const m = loaded.manifest;
  if (m === undefined) {
    issues.error('S000', 'subject.json', '文件缺失');
    return false;
  }
  if (!isPlainObject(m)) {
    issues.error('S000', 'subject.json', '必须是对象');
    return false;
  }

  if (typeof m.id !== 'string' || !ID_PATTERN.test(m.id)) {
    issues.error('S001', 'subject.json → id', `必须是小写 kebab-case，实际为 ${JSON.stringify(m.id)}`);
  } else if (RESERVED_IDS.includes(m.id)) {
    issues.error('S002', 'subject.json → id', `「${m.id}」已被占用（${RESERVED_IDS.join(' / ')}）`);
  }

  const id = typeof m.id === 'string' ? m.id : '';
  ctx.idPrefix = typeof m.idPrefix === 'string' ? m.idPrefix : '';
  ctx.formula = m.formula === 'latex' ? 'latex' : 'none';

  if (ctx.idPrefix !== `${id}-`) {
    issues.error('S003', 'subject.json → idPrefix', `应为「${id}-」，实际为 ${JSON.stringify(m.idPrefix)}`);
  }
  if (m.storageKey !== `studypulse_${id}_progress_v1`) {
    issues.error('S004', 'subject.json → storageKey', `应为「studypulse_${id}_progress_v1」，实际为 ${JSON.stringify(m.storageKey)}`);
  }
  if (!ACCENTS.includes(m.accent)) {
    issues.error('S005', 'subject.json → accent', `必须是 ${ACCENTS.join(' / ')} 之一，实际为 ${JSON.stringify(m.accent)}`);
  }
  if (!isNonEmptyString(m.icon) || !/^[A-Z][A-Za-z0-9]*$/.test(m.icon)) {
    issues.error('S006', 'subject.json → icon', `必须是 PascalCase 的 lucide 图标名，实际为 ${JSON.stringify(m.icon)}`);
  } else {
    const names = getLucideIconNames();
    if (names && !names.has(m.icon)) {
      issues.error('S006', 'subject.json → icon', `lucide-react 没有导出「${m.icon}」`);
    }
  }
  if (!isNonEmptyString(m.name)) issues.error('S007', 'subject.json → name', '必须非空');
  if (!isNonEmptyString(m.shortName)) issues.error('S007', 'subject.json → shortName', '必须非空');
  if (m.formula !== 'none' && m.formula !== 'latex') {
    issues.error('S008', 'subject.json → formula', `必须是 none 或 latex，实际为 ${JSON.stringify(m.formula)}`);
  }
  if (m.source !== undefined && typeof m.source !== 'string') {
    issues.error('S010', 'subject.json → source', '必须是字符串');
  }

  if (!isPlainObject(m.modules)) {
    issues.error('S009', 'subject.json → modules', '必须是对象');
    ctx.modules = Object.fromEntries(MODULES.map((k) => [k, false]));
  } else {
    ctx.modules = {};
    for (const k of Object.keys(m.modules)) {
      if (k === 'labs') {
        issues.error('S009', 'subject.json → modules.labs', '代码实验只有 Python 有运行器，模板不支持');
      } else if (!MODULES.includes(k)) {
        issues.error('S009', `subject.json → modules.${k}`, `未知模块，可用模块：${MODULES.join(' / ')}`);
      }
    }
    for (const k of MODULES) ctx.modules[k] = m.modules[k] === true;
    if (m.modules.chapters !== true) {
      issues.error('S009', 'subject.json → modules.chapters', 'chapters 是必选模块，必须为 true');
    }
  }

  // 文件存在但模块没启用
  const present = {
    chapters: loaded.chapters !== undefined,
    scope: loaded.scope !== undefined,
    mcq: loaded.mcq !== undefined,
    flashcards: loaded.flashcards !== undefined,
    knowledge: loaded.knowledge !== undefined,
    tutorials: loaded.tutorials.length > 0,
    papers: loaded.papers.length > 0,
  };
  for (const k of MODULES) {
    if (present[k] && !ctx.modules[k]) {
      issues.warn('M001', k === 'tutorials' || k === 'papers' ? `${k}/` : `${k}.json`, `文件存在但 modules.${k} 为 false，界面不会加载它`);
    }
  }
  if (loaded.underSrcData && !loaded.hasIndex) {
    issues.warn('M002', 'index.ts', '缺少入口文件，界面无法 import 本科目');
  }
  return true;
}

function validateChapters(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.chapters) return;
  const data = loaded.chapters;
  if (data === undefined) {
    issues.error('C001', 'chapters.json', '文件缺失');
    return;
  }
  if (!Array.isArray(data) || data.length === 0) {
    issues.error('C001', 'chapters.json', '必须是非空数组');
    return;
  }

  const numbers = [];
  const titles = new Map();
  data.forEach((ch, i) => {
    const where = `chapters.json[${i}]`;
    if (!isPlainObject(ch)) {
      issues.error('C002', where, '必须是对象');
      return;
    }
    if (!isPositiveInt(ch.chapter)) {
      issues.error('C002', `${where}.chapter`, `必须是正整数，实际为 ${JSON.stringify(ch.chapter)}`);
    } else {
      numbers.push(ch.chapter);
    }
    if (!isNonEmptyString(ch.title)) {
      issues.error('C004', `${where}.title`, '必须非空');
    } else if (titles.has(ch.title)) {
      issues.error('C004', `${where}.title`, `「${ch.title}」与 ${titles.get(ch.title)} 重复`);
    } else {
      titles.set(ch.title, where);
    }
    if (!isNonEmptyString(ch.shortTitle)) issues.error('C004', `${where}.shortTitle`, '必须非空');
    if (!ACCENTS.includes(ch.accent)) {
      issues.error('C005', `${where}.accent`, `必须是 ${ACCENTS.join(' / ')} 之一，实际为 ${JSON.stringify(ch.accent)}`);
    }
    if (ch.sourceNo !== undefined && !isPositiveInt(ch.sourceNo)) {
      issues.error('C006', `${where}.sourceNo`, `必须是正整数，实际为 ${JSON.stringify(ch.sourceNo)}`);
    }
    if (ch.sourceTitle !== undefined && typeof ch.sourceTitle !== 'string') {
      issues.error('C006', `${where}.sourceTitle`, '必须是字符串');
    }
    if (typeof ch.subtitle !== 'string') issues.error('C007', `${where}.subtitle`, '必须是字符串');
    if (!isNonEmptyString(ch.summary)) issues.error('C007', `${where}.summary`, '必须非空');
  });

  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  if (sorted.length !== numbers.length) {
    issues.error('C003', 'chapters.json', `章号重复：${numbers.join(', ')}`);
  } else if (sorted.some((n, i) => n !== i + 1)) {
    issues.error('C003', 'chapters.json', `章号必须从 1 开始连续，实际为 ${sorted.join(', ')}`);
  }
  for (const n of sorted) {
    ctx.chapters.add(n);
    ctx.coverage.set(n, {
      chapter: n,
      title: (data.find((c) => isPlainObject(c) && c.chapter === n) || {}).title || '',
      sections: 0,
      workedExamples: 0,
      mcq: 0,
      flashcards: 0,
      knowledge: 0,
      paperQuestions: 0,
    });
  }
}

function validateScope(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.scope) return;
  const data = loaded.scope;
  if (data === undefined) {
    issues.error('R001', 'scope.json', '文件缺失');
    return;
  }
  if (!isPlainObject(data)) {
    issues.error('R001', 'scope.json', '必须是对象');
    return;
  }

  if (data.label !== SCOPE_LABEL) {
    issues.error('R002', 'scope.json → label', `必须固定为「${SCOPE_LABEL}」，实际为 ${JSON.stringify(data.label)}`);
  }

  if (!Array.isArray(data.items) || data.items.length === 0) {
    issues.error('R003', 'scope.json → items', '必须是非空数组');
  } else {
    const nos = [];
    data.items.forEach((it, i) => {
      const where = `scope.json → items[${i}]`;
      if (!isPlainObject(it)) {
        issues.error('R003', where, '必须是对象');
        return;
      }
      if (!isPositiveInt(it.no)) {
        issues.error('R003', `${where}.no`, `必须是正整数，实际为 ${JSON.stringify(it.no)}`);
      } else {
        nos.push(it.no);
      }
      if (!isNonEmptyString(it.title)) issues.error('R003', `${where}.title`, '必须非空');
      if (!isNonEmptyString(it.detail)) issues.error('R003', `${where}.detail`, '必须非空');
      if (!Array.isArray(it.chapters)) {
        issues.error('R004', `${where}.chapters`, '必须是数组（跨章时填空数组）');
      } else {
        for (const c of it.chapters) {
          if (!ctx.chapters.has(c)) issues.error('R004', `${where}.chapters`, `引用了不存在的章 ${JSON.stringify(c)}`);
        }
      }
      if (it.excluded !== undefined && typeof it.excluded !== 'string') {
        issues.error('R004', `${where}.excluded`, '必须是字符串');
      }
    });
    const sorted = [...new Set(nos)].sort((a, b) => a - b);
    if (sorted.some((n, i) => n !== i + 1)) {
      issues.error('R003', 'scope.json → items', `no 必须从 1 开始连续，实际为 ${sorted.join(', ')}`);
    }
  }

  if (!Array.isArray(data.optionalChapters)) {
    issues.error('R005', 'scope.json → optionalChapters', '必须是数组');
  } else {
    for (const c of data.optionalChapters) {
      if (!ctx.chapters.has(c)) issues.error('R005', 'scope.json → optionalChapters', `引用了不存在的章 ${JSON.stringify(c)}`);
    }
  }
  if (!isStringArray(data.notes)) issues.error('R006', 'scope.json → notes', '必须是字符串数组');

  walkStrings(data, 'scope.json', (text, where) => {
    for (const p of FORBIDDEN_SCOPE_PHRASES) {
      if (text.includes(p)) issues.error('R007', where, `范围文案不得出现「${p}」`);
    }
    const m = text.match(/\d+\s*[~～\-—]\s*\d+\s*章/);
    if (m) issues.error('R007', where, `范围文案不得出现「第 N~M 章」式范围：「${m[0]}」`);
  });
}

function validateMcq(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.mcq) return;
  const data = loaded.mcq;
  if (data === undefined) {
    issues.error('Q001', 'mcq.json', '文件缺失');
    return;
  }
  if (!Array.isArray(data)) {
    issues.error('Q001', 'mcq.json', '必须是数组');
    return;
  }
  if (data.length === 0) issues.warn('Q001', 'mcq.json', '题库为空');

  data.forEach((q, i) => {
    const where = `mcq.json[${i}]`;
    if (!isPlainObject(q)) {
      issues.error('Q001', where, '必须是对象');
      return;
    }
    if (!isNonEmptyString(q.id)) issues.error('Q002', `${where}.id`, '必须非空');
    else registerId(ctx, q.id, `${where}.id`);

    if (!ctx.chapters.has(q.chapter)) {
      issues.error('Q003', `${where}.chapter`, `引用了不存在的章 ${JSON.stringify(q.chapter)}`);
    }

    const optKeys = isPlainObject(q.options) ? Object.keys(q.options) : [];
    if (!isPlainObject(q.options) || optKeys.length !== 4 || !OPTION_KEYS.every((k) => isNonEmptyString(q.options[k]))) {
      issues.error('Q004', `${where}.options`, '必须恰好包含 A/B/C/D 四个非空选项');
    }
    if (!OPTION_KEYS.includes(q.answer)) {
      issues.error('Q005', `${where}.answer`, `必须是 A/B/C/D 之一，实际为 ${JSON.stringify(q.answer)}`);
    }
    if (!isNonEmptyString(q.stem)) issues.error('Q006', `${where}.stem`, '必须非空');
    if (!isNonEmptyString(q.explanation)) issues.error('Q006', `${where}.explanation`, '必须非空');
    if (!isNonEmptyString(q.source)) issues.error('Q006', `${where}.source`, '必须非空');
    if (!isNonEmptyString(q.section)) issues.error('Q007', `${where}.section`, '必须非空');
    if (q.code !== null && typeof q.code !== 'string') {
      issues.error('Q008', `${where}.code`, `必须是字符串或 null，实际为 ${JSON.stringify(q.code)}`);
    }
    bump(ctx, q.chapter, 'mcq', q);
  });
}

function validateFlashcards(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.flashcards) return;
  const data = loaded.flashcards;
  if (data === undefined) {
    issues.error('F001', 'flashcards.json', '文件缺失');
    return;
  }
  if (!Array.isArray(data)) {
    issues.error('F001', 'flashcards.json', '必须是数组');
    return;
  }
  if (data.length === 0) issues.warn('F001', 'flashcards.json', '闪卡为空');

  data.forEach((f, i) => {
    const where = `flashcards.json[${i}]`;
    if (!isPlainObject(f)) {
      issues.error('F001', where, '必须是对象');
      return;
    }
    if (!isNonEmptyString(f.id)) issues.error('F002', `${where}.id`, '必须非空');
    else registerId(ctx, f.id, `${where}.id`);
    if (!ctx.chapters.has(f.chapter)) {
      issues.error('F003', `${where}.chapter`, `引用了不存在的章 ${JSON.stringify(f.chapter)}`);
    }
    if (!isNonEmptyString(f.tag)) issues.error('F004', `${where}.tag`, '必须非空');
    if (!isNonEmptyString(f.front)) issues.error('F004', `${where}.front`, '必须非空');
    if (!isNonEmptyString(f.back)) issues.error('F004', `${where}.back`, '必须非空');
    for (const k of ['frontCode', 'backCode', 'tip']) {
      if (f[k] !== undefined && typeof f[k] !== 'string') issues.error('F004', `${where}.${k}`, '必须是字符串');
    }
    bump(ctx, f.chapter, 'flashcards', f);
  });
}

function validateTutorials(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.tutorials) return;
  if (loaded.tutorials.length === 0) {
    issues.warn('T001', 'tutorials/', '目录缺失或没有任何章节文件');
    return;
  }

  for (const t of loaded.tutorials) {
    const where = t.file;
    const m = /^ch(\d{2})\.json$/.exec(t.name);
    if (!m) issues.error('T001', where, '文件名必须是 chNN.json（两位补零，一章一文件）');
    if (t.data === undefined) continue; // 解析失败已在 L001 记录
    if (!isPlainObject(t.data)) {
      issues.error('T002', where, '必须是单个章节对象（不要用数组）');
      continue;
    }
    const d = t.data;
    if (m && d.chapter !== Number(m[1])) {
      issues.error('T002', `${where} → chapter`, `应为 ${Number(m[1])}（与文件名一致），实际为 ${JSON.stringify(d.chapter)}`);
    }
    if (!ctx.chapters.has(d.chapter)) {
      issues.error('T007', `${where} → chapter`, `引用了不存在的章 ${JSON.stringify(d.chapter)}`);
    }

    for (const k of ['title', 'subtitle', 'intro']) {
      if (typeof d[k] !== 'string') issues.error('T003', `${where} → ${k}`, '必须是字符串');
    }
    if (!isPositiveInt(d.estimatedMinutes)) {
      issues.error('T003', `${where} → estimatedMinutes`, `必须是正整数，实际为 ${JSON.stringify(d.estimatedMinutes)}`);
    }
    if (!Array.isArray(d.learningGoals) || d.learningGoals.length === 0 || !isStringArray(d.learningGoals)) {
      issues.error('T003', `${where} → learningGoals`, '必须是非空字符串数组');
    }
    for (const k of ['sections', 'workedExamples', 'summaryCheatsheet']) {
      if (!Array.isArray(d[k])) issues.error('T003', `${where} → ${k}`, '必须是数组');
    }

    const todo = isTodoItem(d);
    (Array.isArray(d.sections) ? d.sections : []).forEach((s, i) => {
      const sWhere = `${where} → sections[${i}]`;
      if (!isPlainObject(s)) {
        issues.error('T004', sWhere, '必须是对象');
        return;
      }
      if (!isNonEmptyString(s.id)) issues.error('T004', `${sWhere}.id`, '必须非空');
      else registerId(ctx, s.id, `${sWhere}.id`);
      if (!isNonEmptyString(s.title)) issues.error('T004', `${sWhere}.title`, '必须非空');
      if (!isNonEmptyString(s.concept)) issues.error('T004', `${sWhere}.concept`, '必须非空');
      if (!isStringArray(s.keyRules)) issues.error('T004', `${sWhere}.keyRules`, '必须是字符串数组');

      if (!isPlainObject(s.codeDemo)) {
        issues.error('T004', `${sWhere}.codeDemo`, '必须是对象');
      } else {
        for (const k of ['title', 'code', 'expectedOutput']) {
          if (!isNonEmptyString(s.codeDemo[k])) issues.error('T004', `${sWhere}.codeDemo.${k}`, '必须非空');
        }
        if (!isStringArray(s.codeDemo.lineByLine)) {
          issues.error('T004', `${sWhere}.codeDemo.lineByLine`, '必须是字符串数组');
        }
      }

      if (s.syntaxCard !== undefined) {
        const c = s.syntaxCard;
        if (!isPlainObject(c) || !isNonEmptyString(c.title) || !isNonEmptyString(c.syntax) || !Array.isArray(c.breakdown)) {
          issues.error('T004', `${sWhere}.syntaxCard`, '必须含 title / syntax / breakdown');
        } else {
          c.breakdown.forEach((b, j) => {
            if (!isPlainObject(b) || !isNonEmptyString(b.part) || !isNonEmptyString(b.meaning)) {
              issues.error('T004', `${sWhere}.syntaxCard.breakdown[${j}]`, '必须含 part / meaning');
            }
          });
        }
      }
      if (s.cautionBox !== undefined) {
        const c = s.cautionBox;
        if (!isPlainObject(c) || !['title', 'wrongCode', 'rightCode', 'why'].every((k) => isNonEmptyString(c[k]))) {
          issues.error('T004', `${sWhere}.cautionBox`, '必须含 title / wrongCode / rightCode / why');
        }
      }
      if (!todo) bump(ctx, d.chapter, 'sections', s);
    });

    (Array.isArray(d.workedExamples) ? d.workedExamples : []).forEach((w, i) => {
      const wWhere = `${where} → workedExamples[${i}]`;
      if (!isPlainObject(w)) {
        issues.error('T005', wWhere, '必须是对象');
        return;
      }
      for (const k of ['id', 'title', 'source', 'problemStatement', 'code', 'sampleOutput']) {
        if (!isNonEmptyString(w[k])) issues.error('T005', `${wWhere}.${k}`, '必须非空');
      }
      if (isNonEmptyString(w.id)) registerId(ctx, w.id, `${wWhere}.id`);
      if (!DIFFICULTIES.includes(w.difficulty)) {
        issues.error('T005', `${wWhere}.difficulty`, `必须是 ${DIFFICULTIES.join(' / ')} 之一，实际为 ${JSON.stringify(w.difficulty)}`);
      }
      if (!isStringArray(w.thinkingSteps)) issues.error('T005', `${wWhere}.thinkingSteps`, '必须是字符串数组');
      if (!isStringArray(w.commonMistakes)) issues.error('T005', `${wWhere}.commonMistakes`, '必须是字符串数组');
      if (!Array.isArray(w.codeWalkthrough)) {
        issues.error('T005', `${wWhere}.codeWalkthrough`, '必须是 {lines, explanation} 数组');
      } else {
        w.codeWalkthrough.forEach((step, j) => {
          if (!isPlainObject(step) || !isNonEmptyString(step.lines) || !isNonEmptyString(step.explanation)) {
            issues.error('T005', `${wWhere}.codeWalkthrough[${j}]`, '必须含 lines / explanation');
          }
        });
      }
      if (w.stdin !== undefined && typeof w.stdin !== 'string') issues.error('T005', `${wWhere}.stdin`, '必须是字符串');
      if (typeof w.variationTip !== 'string') issues.error('T005', `${wWhere}.variationTip`, '必须是字符串');
      if (!todo) bump(ctx, d.chapter, 'workedExamples', w);
    });

    (Array.isArray(d.summaryCheatsheet) ? d.summaryCheatsheet : []).forEach((c, i) => {
      const cWhere = `${where} → summaryCheatsheet[${i}]`;
      if (!isPlainObject(c) || !isNonEmptyString(c.label)) {
        issues.error('T006', cWhere, '必须含非空 label');
        return;
      }
      for (const k of ['snippet', 'note']) {
        if (typeof c[k] !== 'string') issues.error('T006', `${cWhere}.${k}`, '必须是字符串');
      }
    });
  }
}

function validatePapers(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.papers) return;
  if (loaded.papers.length === 0) {
    issues.warn('P001', 'papers/', '目录缺失或没有任何试卷');
    return;
  }

  const bankIds = new Set();
  const bankStems = new Map();
  if (Array.isArray(loaded.mcq)) {
    for (const q of loaded.mcq) {
      if (!isPlainObject(q)) continue;
      if (isNonEmptyString(q.id)) bankIds.add(q.id);
      if (isNonEmptyString(q.stem)) bankStems.set(q.stem.trim(), q.id);
    }
  }

  for (const p of loaded.papers) {
    const where = p.file;
    const base = p.name.replace(/\.json$/, '');
    const nameOk = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base);
    if (!nameOk) issues.error('P001', where, '文件名必须是 kebab-case 的 <paperId>.json');
    if (p.data === undefined) continue; // 解析失败已在 L001 记录
    if (!isPlainObject(p.data)) {
      issues.error('P001', where, '必须是对象');
      continue;
    }
    const d = p.data;
    if (d.paperId !== base) {
      issues.error('P001', `${where} → paperId`, `应为「${base}」（与文件名一致），实际为 ${JSON.stringify(d.paperId)}`);
    }
    if (!isNonEmptyString(d.title)) issues.error('P009', `${where} → title`, '必须非空');
    if (!isPositiveInt(d.durationMinutes)) {
      issues.error('P009', `${where} → durationMinutes`, `必须是正整数，实际为 ${JSON.stringify(d.durationMinutes)}`);
    }
    if (d.notes !== undefined && !isStringArray(d.notes)) issues.error('P009', `${where} → notes`, '必须是字符串数组');
    if (!isPositiveInt(d.totalScore)) {
      issues.error('P002', `${where} → totalScore`, `必须是正整数，实际为 ${JSON.stringify(d.totalScore)}`);
    }

    if (!Array.isArray(d.sections) || d.sections.length === 0) {
      issues.error('P004', `${where} → sections`, '必须是非空数组');
      continue;
    }

    const idPattern = nameOk && ctx.idPrefix ? new RegExp(`^${escapeRegExp(`${ctx.idPrefix}${base}`)}-q\\d+$`) : null;
    const sectionIds = new Set();
    let sumSections = 0;

    d.sections.forEach((sec, si) => {
      const sWhere = `${where} → sections[${si}]`;
      if (!isPlainObject(sec)) {
        issues.error('P004', sWhere, '必须是对象');
        return;
      }
      if (!isNonEmptyString(sec.id)) {
        issues.error('P004', `${sWhere}.id`, '必须非空');
      } else if (sectionIds.has(sec.id)) {
        issues.error('P004', `${sWhere}.id`, `大题 id「${sec.id}」重复`);
      } else {
        sectionIds.add(sec.id);
      }
      if (!isNonEmptyString(sec.no)) issues.error('P004', `${sWhere}.no`, '必须非空');
      if (!isNonEmptyString(sec.name)) issues.error('P004', `${sWhere}.name`, '必须非空');
      if (!QUESTION_TYPES.includes(sec.type)) {
        issues.error('P003', `${sWhere}.type`, `必须是 ${QUESTION_TYPES.join(' / ')} 之一，实际为 ${JSON.stringify(sec.type)}`);
      }
      for (const k of ['each', 'total']) {
        if (!(typeof sec[k] === 'number' && sec[k] > 0)) {
          issues.error('P002', `${sWhere}.${k}`, `必须是正数，实际为 ${JSON.stringify(sec[k])}`);
        }
      }
      if (!Array.isArray(sec.questions) || sec.questions.length === 0) {
        issues.error('P004', `${sWhere}.questions`, '必须是非空数组');
        return;
      }

      let sumQuestions = 0;
      sec.questions.forEach((q, qi) => {
        const qWhere = `${sWhere}.questions[${qi}]`;
        if (!isPlainObject(q)) {
          issues.error('P004', qWhere, '必须是对象');
          return;
        }
        const score = q.score ?? sec.each;
        if (!(typeof score === 'number' && score > 0)) {
          issues.error('P002', `${qWhere}.score`, `必须是正数，实际为 ${JSON.stringify(score)}`);
        } else {
          sumQuestions += score;
        }

        if (q.type !== sec.type) {
          issues.error('P003', `${qWhere}.type`, `必须与所属大题的 type「${sec.type}」一致，实际为 ${JSON.stringify(q.type)}`);
        }
        if (!isNonEmptyString(q.id)) {
          issues.error('P005', `${qWhere}.id`, '必须非空');
        } else {
          if (idPattern && !idPattern.test(q.id)) {
            issues.error('P005', `${qWhere}.id`, `应形如「${ctx.idPrefix}${base}-qN」，实际为「${q.id}」`);
          }
          registerId(ctx, q.id, `${qWhere}.id`);
        }
        if (!ctx.chapters.has(q.chapter)) {
          issues.error('P006', `${qWhere}.chapter`, `引用了不存在的章 ${JSON.stringify(q.chapter)}`);
        }
        if (!isNonEmptyString(q.stem)) issues.error('P008', `${qWhere}.stem`, '必须非空');
        if (!isNonEmptyString(q.explanation)) issues.error('P008', `${qWhere}.explanation`, '必须非空');
        if (!isNonEmptyString(q.source)) issues.error('P008', `${qWhere}.source`, '必须非空');

        const type = QUESTION_TYPES.includes(q.type) ? q.type : sec.type;
        if (type === 'mcq') {
          const optKeys = isPlainObject(q.options) ? Object.keys(q.options) : [];
          const validSets = [
            ['A', 'B', 'C'],
            ['A', 'B', 'C', 'D'],
          ];
          const matchedSet = validSets.find(
            (set) => optKeys.length === set.length && set.every((k) => isNonEmptyString(q.options[k]))
          );
          if (!isPlainObject(q.options) || !matchedSet) {
            issues.error('P007', `${qWhere}.options`, '选择题必须包含连续 A/B/C 或 A/B/C/D 非空选项');
          }
          if (!OPTION_KEYS.includes(q.answer) || (matchedSet && !matchedSet.includes(q.answer))) {
            issues.error('P007', `${qWhere}.answer`, `选择题答案必须是已有选项之一，实际为 ${JSON.stringify(q.answer)}`);
          }
        } else if (type === 'true-false') {
          if (q.answer !== 'T' && q.answer !== 'F') {
            issues.error('P007', `${qWhere}.answer`, `判断题答案必须是 T（正确）或 F（错误），实际为 ${JSON.stringify(q.answer)}`);
          }
        } else if (type === 'fill-blank') {
          if (!Array.isArray(q.blanks) || q.blanks.length === 0 || !q.blanks.every(isNonEmptyString)) {
            issues.error('P007', `${qWhere}.blanks`, '填空题必须给出非空答案数组');
          }
        } else if (type === 'subjective') {
          if (!isNonEmptyString(q.referenceAnswer)) {
            issues.error('P007', `${qWhere}.referenceAnswer`, '主观题必须给出参考答案');
          }
        }

        if (q.images !== undefined) {
          if (!Array.isArray(q.images)) {
            issues.error('P008', `${qWhere}.images`, '必须是数组');
          } else {
            q.images.forEach((img, ii) => {
              if (!isPlainObject(img) || !isNonEmptyString(img.src)) {
                issues.error('P008', `${qWhere}.images[${ii}]`, '必须含非空 src 字符串');
              } else {
                const fullImg = path.join(ROOT, 'public', img.src);
                if (!fs.existsSync(fullImg)) {
                  issues.error('P008', `${qWhere}.images[${ii}].src`, `找不到图片文件：public/${img.src}`);
                }
              }
            });
          }
        }
        if (isNonEmptyString(q.id) && bankIds.has(q.id)) {
          issues.error('P010', `${qWhere}.id`, `整卷题目不得混进日常题库：id「${q.id}」已存在于 mcq.json`);
        }
        if (isNonEmptyString(q.stem) && bankStems.has(q.stem.trim())) {
          issues.error('P010', `${qWhere}.stem`, `整卷题目不得混进日常题库：题干与 mcq.json 的「${bankStems.get(q.stem.trim())}」相同`);
        }
        bump(ctx, q.chapter, 'paperQuestions', q);
      });

      if (typeof sec.total === 'number' && sumQuestions !== sec.total) {
        issues.error('P002', `${sWhere}.total`, `大题总分应为 ${sumQuestions}（各题得分之和），实际为 ${sec.total}`);
      }
      if (typeof sec.total === 'number') sumSections += sec.total;
    });

    if (typeof d.totalScore === 'number' && sumSections !== d.totalScore) {
      issues.error('P002', `${where} → totalScore`, `试卷总分应为 ${sumSections}（各大题 total 之和），实际为 ${d.totalScore}`);
    }
  }
}

function validateKnowledge(loaded, ctx) {
  const { issues } = ctx;
  if (!ctx.modules.knowledge) return;
  const data = loaded.knowledge;
  if (data === undefined) {
    issues.error('K001', 'knowledge.json', '文件缺失');
    return;
  }
  if (!Array.isArray(data)) {
    issues.error('K001', 'knowledge.json', '必须是数组');
    return;
  }
  if (data.length === 0) issues.warn('K001', 'knowledge.json', '知识点为空');

  data.forEach((k, i) => {
    const where = `knowledge.json[${i}]`;
    if (!isPlainObject(k)) {
      issues.error('K001', where, '必须是对象');
      return;
    }
    if (!isNonEmptyString(k.id)) issues.error('K002', `${where}.id`, '必须非空');
    else registerId(ctx, k.id, `${where}.id`);
    if (!ctx.chapters.has(k.chapter)) {
      issues.error('K003', `${where}.chapter`, `引用了不存在的章 ${JSON.stringify(k.chapter)}`);
    }
    if (!isNonEmptyString(k.title)) issues.error('K004', `${where}.title`, '必须非空');
    if (!isNonEmptyString(k.summary)) issues.error('K004', `${where}.summary`, '必须非空');
    if (!isStringArray(k.bullets)) issues.error('K004', `${where}.bullets`, '必须是字符串数组');
    if (!Array.isArray(k.examples)) {
      issues.error('K004', `${where}.examples`, '必须是 {title, content} 数组');
    } else {
      k.examples.forEach((ex, j) => {
        if (!isPlainObject(ex) || !isNonEmptyString(ex.title) || !isNonEmptyString(ex.content)) {
          issues.error('K004', `${where}.examples[${j}]`, '必须含 title / content');
        }
      });
    }
    if (k.pitfall !== undefined && typeof k.pitfall !== 'string') {
      issues.error('K004', `${where}.pitfall`, '必须是字符串');
    }
    bump(ctx, k.chapter, 'knowledge', k);
  });
}

// ==================== 总入口 ====================

function validateSubject(loaded) {
  const issues = createIssues();
  const ctx = {
    issues,
    idPrefix: '',
    formula: 'none',
    modules: {},
    ids: new Map(),
    chapters: new Set(),
    coverage: new Map(),
  };

  for (const e of loaded.loadErrors) issues.error('L001', e.where, `JSON 解析失败：${e.message}`);

  if (validateManifest(loaded, ctx)) {
    validateChapters(loaded, ctx);
    validateScope(loaded, ctx);
    validateMcq(loaded, ctx);
    validateFlashcards(loaded, ctx);
    validateTutorials(loaded, ctx);
    validatePapers(loaded, ctx);
    validateKnowledge(loaded, ctx);

    const files = [
      ['subject.json', loaded.manifest],
      ['chapters.json', loaded.chapters],
      ['scope.json', loaded.scope],
      ['mcq.json', loaded.mcq],
      ['flashcards.json', loaded.flashcards],
      ['knowledge.json', loaded.knowledge],
      ...loaded.tutorials.map((t) => [t.file, t.data]),
      ...loaded.papers.map((p) => [p.file, p.data]),
    ];
    for (const [file, data] of files) {
      if (data !== undefined) scanFile(data, file, ctx);
    }
  }

  const list = issues.list;
  const errors = list.filter((i) => i.level === 'error');
  const warnings = list.filter((i) => i.level === 'warn');
  const todos = list.filter((i) => i.level === 'todo');
  const coverage = [...ctx.coverage.values()].sort((a, b) => a.chapter - b.chapter);
  return { loaded, issues: list, errors, warnings, todos, coverage, modules: ctx.modules };
}

// ==================== 输出 ====================

const LEVEL_LABEL = { error: 'ERROR', warn: 'WARN ', todo: 'TODO ' };

function printCoverage(result) {
  const { coverage } = result;
  const fields = [
    ['sections', '教案节'],
    ['workedExamples', '例题'],
    ['mcq', '单选'],
    ['flashcards', '闪卡'],
    ['knowledge', '知识点'],
    ['paperQuestions', '卷内题'],
  ];
  console.log('\n覆盖表（章 × 内容类型；0 = 缺口）');
  console.log(`章 | ${fields.map(([, label]) => label).join(' | ')}`);
  const totals = Object.fromEntries(fields.map(([k]) => [k, 0]));
  for (const row of coverage) {
    const cells = fields.map(([k]) => {
      totals[k] += row[k];
      return row[k] === 0 ? '0' : String(row[k]);
    });
    const gaps = fields.filter(([k]) => row[k] === 0).map(([, label]) => label);
    console.log(`${row.chapter} ${row.title} | ${cells.join(' | ')}${gaps.length === fields.length ? '  ← 全空' : ''}`);
  }
  console.log(`合计 | ${fields.map(([k]) => totals[k]).join(' | ')}`);
}

function printReport(result, { json, strict, noCoverage }) {
  const { loaded, issues, errors, warnings, todos, coverage } = result;
  if (json) {
    console.log(
      JSON.stringify(
        {
          id: loaded.manifest && loaded.manifest.id,
          name: loaded.manifest && loaded.manifest.name,
          dir: loaded.dir,
          ok: errors.length === 0 && (!strict || (warnings.length === 0 && todos.length === 0)),
          counts: { error: errors.length, warn: warnings.length, todo: todos.length },
          issues,
          coverage,
        },
        null,
        2
      )
    );
    return;
  }

  const m = loaded.manifest || {};
  console.log(`科目 ${m.id ?? '(未知)'}（${m.name ?? '缺少 subject.json'}）`);
  console.log(`目录 ${loaded.dir}`);

  if (issues.length === 0) {
    console.log('\n通过：没有 error / warning / 待替换示例。');
  } else {
    const order = { error: 0, warn: 1, todo: 2 };
    const sorted = [...issues].sort((a, b) => order[a.level] - order[b.level]);
    const shown = sorted.slice(0, 80);
    console.log('');
    for (const i of shown) {
      console.log(`${LEVEL_LABEL[i.level]} [${i.rule}] ${i.where}: ${i.message}`);
    }
    if (sorted.length > shown.length) console.log(`…… 另有 ${sorted.length - shown.length} 条未显示（用 --json 查看全部）`);
    if (todos.length > 0) {
      console.log(`\n待替换示例 ${todos.length} 处：把含「${TODO_MARK}」的内容换成真实内容后再校验。`);
    }
  }

  if (!noCoverage && coverage.length > 0) printCoverage(result);
  console.log(`\n汇总：${errors.length} error，${warnings.length} warning，${todos.length} 待替换`);
  if (errors.length > 0) console.log('未通过：先修 error（规则说明见 --list-rules 或 docs/subject-standard.md）。');
  else if (strict && (warnings.length > 0 || todos.length > 0)) console.log('未通过（--strict）：warning / 待替换示例也算失败。');
}

function printRules() {
  for (const [id, text] of Object.entries(RULES)) console.log(`${id}\t${text}`);
}

// ==================== 自测 ====================

/** 每个坏例只改一处，expect 列出必须命中的规则编号。 */
const MUTATIONS = [
  { name: '答案不在 A–D', expect: ['Q005'], apply: (l) => { l.mcq[0].answer = 'E'; } },
  { name: '选项缺少 D', expect: ['Q004'], apply: (l) => { delete l.mcq[0].options.D; } },
  { name: '解析是占位符', expect: ['X004'], apply: (l) => { l.mcq[1].explanation = '请在此自行编写完整代码'; } },
  { name: '章号跳号', expect: ['C003'], apply: (l) => { l.chapters[1].chapter = 4; } },
  { name: '题目 ID 无前缀', expect: ['X001'], apply: (l) => { l.mcq[0].id = 'q1'; } },
  { name: 'ID 重复', expect: ['X003'], apply: (l) => { l.flashcards[1].id = l.flashcards[0].id; } },
  { name: '来源含平台作业编号', expect: ['X005'], apply: (l) => { l.mcq[0].source = '作业 51600 原题'; } },
  { name: '引用不存在的章', expect: ['Q003'], apply: (l) => { l.mcq[0].chapter = 99; } },
  { name: '冗余字段 isExamScope', expect: ['X002'], apply: (l) => { l.mcq[0].isExamScope = true; } },
  { name: '卷面总分不自洽', expect: ['P002'], apply: (l) => { l.papers[0].data.totalScore = 999; } },
  { name: '大题总分与题目得分不符', expect: ['P002'], apply: (l) => { l.papers[0].data.sections[0].total = 99; } },
  { name: '题目题型与大题不一致', expect: ['P003'], apply: (l) => { l.papers[0].data.sections[2].questions[0].type = 'mcq'; } },
  { name: '判断题答案不是 T/F', expect: ['P007'], apply: (l) => { l.papers[0].data.sections[1].questions[0].answer = 'A'; } },
  { name: '整卷题目混进日常题库', expect: ['P010'], apply: (l) => { l.mcq.push(structuredClone(l.papers[0].data.sections[0].questions[0])); } },
  { name: '范围文案不是「全部章节范围」', expect: ['R002', 'R007'], apply: (l) => { l.scope.label = '最新考纲 4~8 章'; } },
  { name: 'id 与已有科目重复', expect: ['S002'], apply: (l) => { l.manifest.id = 'python'; } },
  { name: 'storageKey 不符', expect: ['S004'], apply: (l) => { l.manifest.storageKey = 'pypulse_review_progress_v1'; } },
  { name: '声明了不支持的 labs 模块', expect: ['S009'], apply: (l) => { l.manifest.modules.labs = true; } },
  { name: '教案文件名不是 chNN.json', expect: ['T001'], apply: (l) => { l.tutorials[1].name = 'ch2.json'; } },
  { name: '示例未替换', expect: ['X008'], apply: (l) => { l.mcq[0].source += TODO_MARK; } },
  { name: '公式定界符不成对', expect: ['X007'], apply: (l) => { l.mcq[0].stem = '设 $A 为可逆矩阵'; } },
];

function runSelfTest() {
  const fixtureDir = path.join(FIXTURE_ROOT, 'mini-subject');
  if (!fs.existsSync(fixtureDir)) {
    console.error(`缺少自测样例：${fixtureDir}`);
    return 1;
  }
  const base = loadSubject(fixtureDir);
  const results = [];

  const clean = validateSubject(base);
  const cleanOk = clean.issues.length === 0;
  results.push({
    name: '合法样例 mini-subject',
    ok: cleanOk,
    detail: cleanOk ? '0 error / 0 warning / 0 待替换' : clean.issues.slice(0, 5).map((i) => `[${i.rule}] ${i.where}: ${i.message}`).join('；'),
  });

  for (const mut of MUTATIONS) {
    const loaded = structuredClone(base);
    mut.apply(loaded);
    const r = validateSubject(loaded);
    const hit = new Set(r.issues.map((i) => i.rule));
    const missing = mut.expect.filter((rule) => !hit.has(rule));
    results.push({
      name: `坏例：${mut.name}`,
      ok: missing.length === 0,
      detail: missing.length === 0 ? `命中 ${mut.expect.join(', ')}` : `未命中 ${missing.join(', ')}（实际命中 ${[...hit].join(', ') || '无'}）`,
    });
  }

  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  ——  ${r.detail}`);
  }
  console.log(`\n自测：${results.length - failed}/${results.length} 通过`);
  return failed === 0 ? 0 : 1;
}

// ==================== CLI ====================

function resolveDir(arg) {
  const candidates = [path.resolve(arg), path.join(DATA_ROOT, arg), path.join(FIXTURE_ROOT, arg)];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return c;
  }
  return null;
}

function parseArgs(argv) {
  const flags = new Set();
  const values = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    if (eq !== -1) {
      values[a.slice(2, eq)] = a.slice(eq + 1);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (key === 'only' && next !== undefined && !next.startsWith('--')) {
      values.only = next;
      i++;
    } else {
      flags.add(a); // 保留 `--` 前缀，与下面的 flags.has('--xxx') 一致
    }
  }
  return { flags, values, positional };
}

/** 只保留某个文件（相对科目目录，如 tutorials/ch05.json）的问题。 */
function filterIssues(result, only) {
  const re = new RegExp(`^${escapeRegExp(only)}(?:$|[ .[])`);
  const issues = result.issues.filter((i) => re.test(i.where));
  return {
    ...result,
    issues,
    errors: issues.filter((i) => i.level === 'error'),
    warnings: issues.filter((i) => i.level === 'warn'),
    todos: issues.filter((i) => i.level === 'todo'),
  };
}

function main(argv) {
  const { flags, values, positional } = parseArgs(argv);
  const json = flags.has('--json');
  const strict = flags.has('--strict');
  const noCoverage = flags.has('--no-coverage');

  if (flags.has('--list-rules')) {
    printRules();
    return 0;
  }
  if (flags.has('--self-test')) return runSelfTest();

  if (positional.length !== 1) {
    console.error('用法：node scripts/validate-subject.mjs <科目 id | 目录路径> [--json] [--strict] [--no-coverage] [--only <文件>]');
    console.error('      node scripts/validate-subject.mjs --self-test | --list-rules');
    return 2;
  }

  const dir = resolveDir(positional[0]);
  if (!dir) {
    console.error(`找不到科目目录：「${positional[0]}」（依次尝试了当前路径、src/data/<id>、scripts/fixtures/<id>）`);
    return 2;
  }

  const full = validateSubject(loadSubject(dir));
  const only = values.only ? values.only.replace(/\\/g, '/').replace(/^\.\//, '') : null;
  const result = only ? filterIssues(full, only) : full;
  if (only) console.log(`只看 ${only}（共 ${full.issues.length} 条问题中属于该文件的 ${result.issues.length} 条）`);
  printReport(result, { json, strict, noCoverage });
  if (result.errors.length > 0) return 1;
  if (strict && (result.warnings.length > 0 || result.todos.length > 0)) return 1;
  return 0;
}

export {
  ACCENTS,
  ID_PATTERN,
  MODULES,
  RESERVED_IDS,
  RULES,
  SCOPE_LABEL,
  TODO_MARK,
  getLucideIconNames,
  loadSubject,
  printReport,
  resolveDir,
  validateSubject,
};

const invokedDirectly = (() => {
  if (!process.argv[1]) return false;
  const a = path.resolve(process.argv[1]);
  const b = fileURLToPath(import.meta.url);
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
})();
if (invokedDirectly) process.exitCode = main(process.argv.slice(2));
