#!/usr/bin/env node
/**
 * 新科目骨架生成器（统一标准）
 *
 * 规范正文：docs/subject-standard.md      校验：scripts/validate-subject.mjs
 *
 * 用法：
 *   node scripts/new-subject.mjs <id> --name <名称> [--short <短名>] [--accent <色>] [--icon <图标>]
 *        [--formula none|latex] [--modules chapters,scope,tutorials,mcq,flashcards,papers,knowledge]
 *        [--source <原始资料目录>] [--dry-run]
 *
 * 例：
 *   node scripts/new-subject.mjs linalg --name 线性代数 --short 线代 --accent rose --icon Sigma --formula latex
 *
 * 生成 src/data/<id>/，每个已启用模块带 1 条「【示例-待替换】」最小示例。
 * 退出码：0 = 成功；1 = 参数错误或目标目录已存在。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ACCENTS,
  ID_PATTERN,
  MODULES,
  RESERVED_IDS,
  TODO_MARK,
  getLucideIconNames,
  loadSubject,
  printReport,
  validateSubject,
} from './validate-subject.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_DIR = path.join(ROOT, 'scripts', 'templates', 'subject');
const DATA_ROOT = path.join(ROOT, 'src', 'data');
const DEFAULT_MODULES = ['chapters', 'scope', 'tutorials', 'mcq', 'flashcards', 'papers'];

const USAGE = `用法：node scripts/new-subject.mjs <id> --name <名称> [选项]

必填：
  <id>                科目 ID，小写 kebab-case（如 linalg）。不得是 ${RESERVED_IDS.join(' / ')}
  --name <名称>       完整名称（如 线性代数）

可选：
  --short <短名>      短名（默认同 --name）
  --accent <色>       ${ACCENTS.join(' / ')}（默认 teal）
  --icon <图标>       lucide-react 图标名，PascalCase（默认 BookOpen）
  --formula <值>      none | latex（默认 none）
  --modules <列表>    逗号分隔，默认 ${DEFAULT_MODULES.join(',')}；可用：${MODULES.join(' / ')}
  --source <目录>     原始资料目录，仅作溯源
  --dry-run           只列出会生成的文件，不写入
  --help              显示本说明`;

function parseArgs(argv) {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    if (eq !== -1) {
      opts[a.slice(2, eq)] = a.slice(eq + 1);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (key === 'dry-run' || key === 'help') {
      opts[key] = true;
    } else if (next === undefined || next.startsWith('--')) {
      opts[key] = '';
    } else {
      opts[key] = next;
      i++;
    }
  }
  return { opts, positional };
}

function fail(message) {
  console.error(message);
  console.error('');
  console.error(USAGE);
  process.exit(1);
}

function readTemplate(rel) {
  const file = path.join(TEMPLATE_DIR, rel);
  if (!fs.existsSync(file)) throw new Error(`模板缺失：${path.relative(ROOT, file)}`);
  return fs.readFileSync(file, 'utf8');
}

function substitute(text, values, { json }) {
  let out = text;
  for (const [key, value] of Object.entries(values)) {
    if (json) out = out.split(`"__${key}__"`).join(JSON.stringify(value));
    out = out.split(`__${key}__`).join(json ? value : String(value).replace(/[\r\n]+/g, ' ').replace(/\*\//g, '* /'));
  }
  return out;
}

/** 处理 index.ts.tpl 里的 // @if x / // @else / // @endif 条件块。 */
function renderConditionals(text, enabled) {
  const out = [];
  const stack = [];
  let active = true;
  for (const line of text.split('\n')) {
    const mIf = /^\s*\/\/ @if (\w+)\s*$/.exec(line);
    const mElse = /^\s*\/\/ @else\s*$/.exec(line);
    const mEnd = /^\s*\/\/ @endif\s*$/.exec(line);
    if (mIf) {
      stack.push(active);
      active = active && enabled[mIf[1]] === true;
      continue;
    }
    if (mElse) {
      const parent = stack[stack.length - 1] ?? true;
      active = parent && !active;
      continue;
    }
    if (mEnd) {
      active = stack.pop() ?? true;
      continue;
    }
    if (active) out.push(line);
  }
  if (stack.length > 0) throw new Error('index.ts.tpl 里的 @if / @endif 不成对');
  return out.join('\n');
}

function main(argv) {
  const { opts, positional } = parseArgs(argv);
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }

  const id = positional[0];
  if (!id) fail('缺少科目 ID。');
  if (!ID_PATTERN.test(id)) fail(`科目 ID「${id}」不合法：必须是小写 kebab-case（字母开头，段内只含小写字母和数字，用 - 分隔）。`);
  if (RESERVED_IDS.includes(id)) fail(`科目 ID「${id}」已被占用（${RESERVED_IDS.join(' / ')}）。`);

  const name = opts.name;
  if (!name || name.trim() === '') fail('缺少 --name（科目完整名称）。');
  const shortName = opts.short && opts.short.trim() !== '' ? opts.short.trim() : name.trim();

  const accent = opts.accent && opts.accent !== '' ? opts.accent : 'teal';
  if (!ACCENTS.includes(accent)) fail(`--accent「${accent}」不在可选范围内：${ACCENTS.join(' / ')}`);

  const icon = opts.icon && opts.icon !== '' ? opts.icon : 'BookOpen';
  if (!/^[A-Z][A-Za-z0-9]*$/.test(icon)) fail(`--icon「${icon}」必须是 PascalCase 的 lucide 图标名（如 BookOpen、Sigma）。`);
  const iconNames = getLucideIconNames();
  if (iconNames && !iconNames.has(icon)) fail(`--icon「${icon}」不是 lucide-react 导出的图标名。可选图标见 node_modules/lucide-react/dist/lucide-react.d.ts。`);

  const formula = opts.formula && opts.formula !== '' ? opts.formula : 'none';
  if (formula !== 'none' && formula !== 'latex') fail(`--formula「${formula}」不合法：只能是 none 或 latex。`);

  const moduleList = opts.modules && opts.modules !== '' ? opts.modules.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_MODULES;
  for (const m of moduleList) {
    if (m === 'labs') fail('代码实验（labs）只有 Python 有运行器，模板不支持。');
    if (!MODULES.includes(m)) fail(`--modules 含未知模块「${m}」。可用：${MODULES.join(' / ')}`);
  }
  if (!moduleList.includes('chapters')) fail('chapters 是必选模块，不能从 --modules 里去掉。');
  const enabled = Object.fromEntries(MODULES.map((m) => [m, moduleList.includes(m)]));

  const targetDir = path.join(DATA_ROOT, id);
  if (fs.existsSync(targetDir)) fail(`目标目录已存在：${path.relative(ROOT, targetDir)}。如需重做，请先手动删除该目录。`);

  const values = {
    ID: id,
    NAME: name.trim(),
    SHORT_NAME: shortName,
    ACCENT: accent,
    ICON: icon,
    ID_PREFIX: `${id}-`,
    FORMULA: formula,
    STORAGE_KEY: `studypulse_${id}_progress_v1`,
    SOURCE: opts.source && opts.source.trim() !== '' ? opts.source.trim() : '',
  };

  const files = [];
  /** 渲染一个 JSON 模板；rel 形如 scope.json 或 tutorials/ch01.json。 */
  const addJson = (rel, mutate) => {
    let data;
    try {
      data = JSON.parse(substitute(readTemplate(rel), values, { json: true }));
    } catch (e) {
      throw new Error(`模板 ${rel} 渲染失败：${e.message}`);
    }
    if (mutate) mutate(data);
    files.push({ rel, content: `${JSON.stringify(data, null, 2)}\n` });
  };
  const moduleOf = (rel) => (rel.startsWith('tutorials/') ? 'tutorials' : rel.startsWith('papers/') ? 'papers' : path.basename(rel, '.json'));

  addJson('subject.json', (m) => {
    m.modules = enabled;
    if (values.SOURCE === '') delete m.source;
  });
  addJson('chapters.json');
  for (const rel of ['scope.json', 'mcq.json', 'flashcards.json', 'knowledge.json', 'tutorials/ch01.json', 'papers/sample.json']) {
    if (enabled[moduleOf(rel)]) addJson(rel);
  }

  const indexSource = substitute(renderConditionals(readTemplate('index.ts.tpl'), enabled), values, { json: false });
  files.push({ rel: 'index.ts', content: indexSource.endsWith('\n') ? indexSource : `${indexSource}\n` });

  console.log(`科目 ${id}（${values.NAME}）`);
  console.log(`目录 ${path.relative(ROOT, targetDir)}`);
  console.log(`模块 ${MODULES.filter((m) => enabled[m]).join(', ')}`);
  console.log('');

  if (opts['dry-run']) {
    console.log('--dry-run：以下文件不会写入');
    for (const f of files) console.log(`  ${path.posix.join('src/data', id, f.rel)}  (${Buffer.byteLength(f.content)} B)`);
    return 0;
  }

  for (const f of files) {
    const file = path.join(targetDir, f.rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, f.content, 'utf8');
    console.log(`  已生成 ${path.posix.join('src/data', id, f.rel)}`);
  }

  const result = validateSubject(loadSubject(targetDir));
  console.log('');
  printReport(result, { json: false, strict: false, noCoverage: true });

  console.log('\n下一步：');
  console.log(`1. 先改 ${path.posix.join('src/data', id, 'chapters.json')} 与 scope.json：章节表、考试范围原文。`);
  console.log(`2. 逐模块填充内容，把含「${TODO_MARK}」的示例换成真实内容；每填完一块跑：`);
  console.log(`   node scripts/validate-subject.mjs ${id}`);
  console.log('3. 全部通过后再接入界面：.agents/skills/studypulse-subject/references/wiring-checklist.md');
  return result.errors.length === 0 ? 0 : 1;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`生成失败：${e.message}`);
  process.exitCode = 1;
}
