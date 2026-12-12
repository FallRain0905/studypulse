import type {
  NoteBlock,
  NoteBlockType,
  NoteCalloutTone,
  NoteClipPayload,
  NotePage,
  NotesStoreState,
  NoteSubject,
} from '../types/notes';

const NOTES_STORAGE_KEY = 'studypulse_notion_notes_v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlock(
  type: NoteBlockType = 'paragraph',
  content = '',
  extra: Partial<NoteBlock> = {},
): NoteBlock {
  return {
    id: makeId('blk'),
    type,
    content,
    ...(type === 'todo' ? { checked: false } : {}),
    ...(type === 'callout' ? { tone: 'amber' as NoteCalloutTone, icon: '💡' } : {}),
    ...(type === 'code' ? { language: 'python' as const } : {}),
    ...(type === 'toggle' ? { details: '', expanded: true } : {}),
    ...extra,
  };
}

export function createEmptyNotePage(overrides: Partial<NotePage> = {}): NotePage {
  const now = Date.now();
  return {
    id: makeId('note'),
    title: '无标题笔记',
    icon: '📝',
    coverTone: 'none',
    subject: 'python',
    folder: '未分类',
    tags: [],
    pinned: false,
    blocks: [createBlock('paragraph', '')],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createStarterWelcomePage(): NotePage {
  const now = Date.now();
  return {
    id: 'note_welcome_guide',
    title: 'StudyPulse 复习笔记使用指南',
    icon: '📘',
    coverTone: 'amber',
    subject: 'general',
    folder: '快速上手',
    tags: ['使用指南', '高频考点'],
    pinned: true,
    blocks: [
      createBlock(
        'callout',
        '像 Notion 一样整理你的全科复习资料：输入 / 呼出块菜单，直接 Ctrl+V 粘贴网页教案/Markdown/Python 代码会自动识别排版；也可在 Python 详细教案或考点速查里点「摘录到笔记」一键收集！',
        { tone: 'amber', icon: '✨' },
      ),
      createBlock('h2', '1. 常用快捷语法（行首输入即自动转换）'),
      createBlock('bullet', '输入 # / ## / ### + 空格 → 自动变为各级标题'),
      createBlock('bullet', '输入 - 或 * + 空格 → 无序列表；输入 1. + 空格 → 有序列表'),
      createBlock('bullet', '输入 [] + 空格 → 待办勾选框；输入 > + 空格 → 引用块；输入 ``` → Python 代码块'),
      createBlock('bullet', '按 Enter 连续新建块，点击左侧 ⋮⋮ 可切换块类型、上下移动或直接拖拽排序'),
      createBlock('h2', '2. 笔记里的 Python 代码支持一键试跑'),
      createBlock(
        'code',
        '# 哨兵循环标准模板：遇到 0 立刻停止，不把 0 算入统计\nnums = [5, 3, -2, 0, 99]\ntotal, count = 0, 0\nfor x in nums:\n    if x == 0:\n        break\n    total += x\n    count += 1\nprint(f"有效个数={count}, 总和={total}")',
        { language: 'python' },
      ),
      createBlock('h2', '3. 考前自测折叠卡（点击展开核对答案）'),
      createBlock('toggle', '为什么 Python 里 7 // 2 == 3，而 -7 // 2 == -4？', {
        details:
          '因为 // 是「向下取整（向负无穷取整）」，不是向零截断！-7 / 2 = -3.5，向下取整得到 -4。若要向零取整，应写 int(-7 / 2) 得到 -3。',
        expanded: false,
      }),
      createBlock('h2', '4. 本周复习清单'),
      createBlock('todo', '整理 Python 第 4~8 章易错点与模板代码', { checked: false }),
      createBlock('todo', '摘录 CET-4 / CET-6 高频写作模板与翻译句型', { checked: false }),
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function createInitialNotesState(): NotesStoreState {
  const welcome = createStarterWelcomePage();
  return {
    pages: [welcome],
    activePageId: welcome.id,
  };
}

export function loadNotesState(): NotesStoreState {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return createInitialNotesState();
    const parsed = JSON.parse(raw) as Partial<NotesStoreState>;
    if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      return createInitialNotesState();
    }
    const activeValid = parsed.pages.some((p) => p.id === parsed.activePageId);
    return {
      pages: parsed.pages,
      activePageId: activeValid ? parsed.activePageId! : parsed.pages[0].id,
    };
  } catch {
    return createInitialNotesState();
  }
}

export function saveNotesState(state: NotesStoreState): void {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota exceeded
  }
}

/** Heuristic: does a multi-line text chunk look like Python source code? */
function looksLikePythonCode(chunk: string): boolean {
  const lines = chunk.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return false;
  let score = 0;
  for (const ln of lines) {
    const t = ln.trim();
    if (/^(def |class |import |from .+ import |for .+ in .+:|while .+:|if .+:|elif .+:|else:|try:|except|with .+ as )/.test(t)) {
      score += 2;
    } else if (/^(print|return|break|continue|pass|raise)\b/.test(t)) {
      score += 1.2;
    } else if (/^\s{2,}\S/.test(ln) && /[=():[\]]/.test(t)) {
      score += 1;
    } else if (/^#\s*/.test(t) && lines.length >= 2) {
      score += 0.6;
    } else if (/^[a-zA-Z_]\w*\s*(\+|-|\*|\/)?=\s*.+/.test(t)) {
      score += 1;
    }
  }
  return score >= 2.2 || (lines.length >= 2 && score / lines.length >= 0.85);
}

/**
 * Smart Notion-style clipboard / Markdown parser:
 * Converts pasted lesson notes, Markdown, callouts, lists, and Python code into structured NoteBlocks.
 */
export function parseTextToBlocks(rawText: string): NoteBlock[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Strip common UI button words accidentally copied from lesson cards
  const lines = normalized.split('\n');
  const blocks: NoteBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Fenced code block ```lang ... ```
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const langRaw = (fenceMatch[1] || 'python').toLowerCase();
      const lang: NoteBlock['language'] =
        langRaw === 'bash' || langRaw === 'sh'
          ? 'bash'
          : langRaw === 'sql'
            ? 'sql'
            : langRaw === 'text' || langRaw === 'txt'
              ? 'text'
              : langRaw === 'math'
                ? 'math'
                : 'python';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing ```
      blocks.push(createBlock('code', codeLines.join('\n'), { language: lang }));
      continue;
    }

    // 2. Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(createBlock('divider', ''));
      i += 1;
      continue;
    }

    // 3. Markdown headings (#, ##, ###)
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const type: NoteBlockType = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
      blocks.push(createBlock(type, hMatch[2].trim()));
      i += 1;
      continue;
    }

    // 4. Todo checklist (- [ ] / - [x] / [ ])
    const todoMatch = trimmed.match(/^(?:[-*+]\s+)?\[([ xX✓])\]\s*(.+)$/);
    if (todoMatch) {
      blocks.push(
        createBlock('todo', todoMatch[2].trim(), {
          checked: todoMatch[1] !== ' ',
        }),
      );
      i += 1;
      continue;
    }

    // 5. Bullet list (- / * / • / ·)
    const bulletMatch = trimmed.match(/^(?:[-*•·▪])\s+(.+)$/);
    if (bulletMatch) {
      blocks.push(createBlock('bullet', bulletMatch[1].trim()));
      i += 1;
      continue;
    }

    // 6. Numbered list (1. / 1、)
    const numMatch = trimmed.match(/^\d+[.、)]\s+(.+)$/);
    if (numMatch) {
      blocks.push(createBlock('numbered', numMatch[1].trim()));
      i += 1;
      continue;
    }

    // 7. Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(createBlock('quote', quoteLines.join('\n')));
      continue;
    }

    // 8. Smart Callout detection (易错：/ 注意：/ 提示：/ 核心：/ 避坑：/ 总结：)
    const calloutMatch = trimmed.match(
      /^(?:\*\*)?(易错点?|避坑|警告|陷阱|注意(?:事项)?|提示|考场提示|核心(?:要点|结论)?|原则|口诀|总结|重要)(?:\*\*)?\s*[：:]\s*(.+)$/,
    );
    if (calloutMatch) {
      const kw = calloutMatch[1];
      const isDanger = /易错|避坑|警告|陷阱/.test(kw);
      const isCore = /核心|原则|口诀|总结/.test(kw);
      const tone: NoteCalloutTone = isDanger ? 'rose' : isCore ? 'emerald' : 'amber';
      const icon = isDanger ? '⚠️' : isCore ? '🎯' : '💡';
      blocks.push(createBlock('callout', `${kw}：${calloutMatch[2].trim()}`, { tone, icon }));
      i += 1;
      continue;
    }

    // 9. Collect contiguous non-blank lines to test for pasted Python code vs normal paragraph
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const nxt = lines[i];
      const nt = nxt.trim();
      if (
        !nt ||
        nt.startsWith('```') ||
        /^#{1,3}\s+/.test(nt) ||
        /^(?:[-*•·▪])\s+/.test(nt) ||
        /^(?:[-*+]\s+)?\[([ xX✓])\]\s*/.test(nt) ||
        /^\d+[.、)]\s+/.test(nt) ||
        nt.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nt)
      ) {
        break;
      }
      paraLines.push(nxt);
      i += 1;
    }

    const chunk = paraLines.join('\n');
    if (looksLikePythonCode(chunk)) {
      blocks.push(createBlock('code', chunk, { language: 'python' }));
    } else {
      blocks.push(createBlock('paragraph', paraLines.map((l) => l.trim()).join('\n')));
    }
  }

  return blocks.length > 0 ? blocks : [createBlock('paragraph', normalized)];
}

/** Export a single NotePage to clean Markdown compatible with Notion / Obsidian */
export function noteToMarkdown(page: NotePage): string {
  const lines: string[] = [];
  lines.push(`# ${page.icon} ${page.title}`);
  const metaParts: string[] = [];
  if (page.folder) metaParts.push(`文件夹：${page.folder}`);
  if (page.tags.length > 0) metaParts.push(`标签：${page.tags.map((t) => `#${t}`).join(' ')}`);
  if (page.sourceRef) metaParts.push(`来源：${page.sourceRef}`);
  if (metaParts.length > 0) {
    lines.push(`> ${metaParts.join(' ｜ ')}`);
  }
  lines.push('');

  let numCounter = 0;
  for (const blk of page.blocks) {
    if (blk.type !== 'numbered') numCounter = 0;
    switch (blk.type) {
      case 'h1':
        lines.push(`# ${blk.content}`, '');
        break;
      case 'h2':
        lines.push(`## ${blk.content}`, '');
        break;
      case 'h3':
        lines.push(`### ${blk.content}`, '');
        break;
      case 'bullet':
        lines.push(`- ${blk.content}`);
        break;
      case 'numbered':
        numCounter += 1;
        lines.push(`${numCounter}. ${blk.content}`);
        break;
      case 'todo':
        lines.push(`- [${blk.checked ? 'x' : ' '}] ${blk.content}`);
        break;
      case 'quote':
        lines.push(
          blk.content
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n'),
          '',
        );
        break;
      case 'callout':
        lines.push(`> ${blk.icon || '💡'} ${blk.content}`, '');
        break;
      case 'code':
        lines.push(`\`\`\`${blk.language || 'python'}`, blk.content, '```', '');
        break;
      case 'toggle':
        lines.push(
          `<details>`,
          `<summary>${blk.content}</summary>`,
          '',
          blk.details || '',
          `</details>`,
          '',
        );
        break;
      case 'divider':
        lines.push('---', '');
        break;
      default:
        lines.push(blk.content, '');
        break;
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Count approximate words/characters in a NotePage */
export function countNoteChars(page: NotePage): number {
  let total = page.title.trim().length;
  for (const b of page.blocks) {
    total += b.content.trim().length + (b.details?.trim().length ?? 0);
  }
  return total;
}

/** Append clipped blocks to an existing note or create a dedicated note */
export function applyClipToNotes(
  state: NotesStoreState,
  clip: NoteClipPayload,
  targetPageId?: string | 'new',
): { nextState: NotesStoreState; targetPage: NotePage; created: boolean } {
  const now = Date.now();
  const clonedBlocks = clip.blocks.map((b) => ({ ...b, id: makeId('blk') }));

  if (targetPageId && targetPageId !== 'new') {
    const existing = state.pages.find((p) => p.id === targetPageId);
    if (existing) {
      const mergedTags = Array.from(new Set([...existing.tags, ...(clip.tags ?? [])]));
      const separator =
        existing.blocks.length > 0 && existing.blocks.some((b) => b.content.trim().length > 0)
          ? [createBlock('divider', '')]
          : [];
      const baseBlocks =
        existing.blocks.length === 1 &&
        existing.blocks[0].type === 'paragraph' &&
        !existing.blocks[0].content.trim()
          ? []
          : existing.blocks;
      const updated: NotePage = {
        ...existing,
        tags: mergedTags,
        blocks: [...baseBlocks, ...separator, ...clonedBlocks],
        updatedAt: now,
      };
      return {
        nextState: {
          pages: state.pages.map((p) => (p.id === updated.id ? updated : p)),
          activePageId: updated.id,
        },
        targetPage: updated,
        created: false,
      };
    }
  }

  // Create a new dedicated page
  const page = createEmptyNotePage({
    title: clip.title,
    icon: clip.icon || (clip.subject === 'python' ? '🐍' : clip.subject === 'cet4' ? '📘' : clip.subject === 'cet6' ? '📙' : '📝'),
    coverTone:
      clip.subject === 'python'
        ? 'emerald'
        : clip.subject === 'cet4'
          ? 'sky'
          : clip.subject === 'cet6'
            ? 'amber'
            : 'violet',
    subject: clip.subject,
    folder: clip.folder,
    tags: clip.tags ?? [],
    sourceRef: clip.sourceRef,
    blocks: clonedBlocks.length > 0 ? clonedBlocks : [createBlock('paragraph', '')],
  });

  return {
    nextState: {
      pages: [page, ...state.pages],
      activePageId: page.id,
    },
    targetPage: page,
    created: true,
  };
}

export const NOTE_SUBJECT_META: Record<
  NoteSubject,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string }
> = {
  python: {
    label: 'Python 课程',
    shortLabel: 'Python',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    dotClass: 'bg-emerald-500',
  },
  cet4: {
    label: 'CET-4 四级',
    shortLabel: 'CET-4',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    dotClass: 'bg-sky-500',
  },
  cet6: {
    label: 'CET-6 六级',
    shortLabel: 'CET-6',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    dotClass: 'bg-amber-500',
  },
  general: {
    label: '通用笔记',
    shortLabel: '通用',
    badgeClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
    dotClass: 'bg-violet-500',
  },
};
