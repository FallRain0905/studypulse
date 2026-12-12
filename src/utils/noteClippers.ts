import type { KnowledgePoint, PitfallItem } from '../types';
import type { NoteBlock, NoteClipPayload } from '../types/notes';
import type { ChapterTutorial, TutorialSection, WorkedExample } from '../types/tutorial';
import { createBlock } from './notesStorage';

/** Convert a Python tutorial section into rich Notion blocks */
export function buildSectionClip(
  chapter: ChapterTutorial,
  section: TutorialSection,
  sectionIndex?: number,
): NoteClipPayload {
  const cleanTitle = section.title.replace(/^\d+[.、\s]+/, '');
  const prefix = sectionIndex !== undefined ? `${String(sectionIndex + 1).padStart(2, '0')} ` : '';
  const blocks: NoteBlock[] = [
    createBlock('h2', `${prefix}${cleanTitle}`),
  ];

  // Concept paragraphs
  const paras = section.concept
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const p of paras) {
    blocks.push(createBlock('paragraph', p));
  }

  // Syntax anatomy card
  if (section.syntaxCard) {
    blocks.push(createBlock('h3', `语法结构 · ${section.syntaxCard.title}`));
    blocks.push(createBlock('code', section.syntaxCard.syntax, { language: 'python' }));
    for (const item of section.syntaxCard.breakdown) {
      blocks.push(createBlock('bullet', `\`${item.part}\`：${item.meaning}`));
    }
  }

  // Key rules -> Callout + Bullets
  if (section.keyRules.length > 0) {
    blocks.push(
      createBlock('callout', `本节核心注意事项（第 ${chapter.chapter} 章）`, {
        tone: 'emerald',
        icon: '🎯',
      }),
    );
    for (const rule of section.keyRules) {
      blocks.push(createBlock('bullet', rule));
    }
  }

  // Runnable code demo
  if (section.codeDemo) {
    blocks.push(createBlock('h3', `示例演示：${section.codeDemo.title}`));
    blocks.push(createBlock('code', section.codeDemo.code, { language: 'python' }));
    if (section.codeDemo.expectedOutput?.trim()) {
      blocks.push(
        createBlock('quote', `运行输出参考：\n${section.codeDemo.expectedOutput.trim()}`),
      );
    }
  }

  // Caution box -> Rose Callout + Toggle / Code
  if (section.cautionBox) {
    blocks.push(
      createBlock(
        'callout',
        `易错避坑 · ${section.cautionBox.title}：${section.cautionBox.why}`,
        { tone: 'rose', icon: '⚠️' },
      ),
    );
    blocks.push(
      createBlock(
        'code',
        `# ✗ 易错写法\n${section.cautionBox.wrongCode}\n\n# ✓ 正确写法\n${section.cautionBox.rightCode}`,
        { language: 'python' },
      ),
    );
  }

  return {
    title: `第 ${chapter.chapter} 章 · ${cleanTitle}`,
    subject: 'python',
    folder: `第 ${chapter.chapter} 章 ${chapter.title.replace(/^第\s*\d+\s*章[·\s：:]*/, '')}`,
    tags: chapter.isExamScope ? ['考试范围', '教案摘录'] : ['教案摘录'],
    sourceRef: `Python 详细教案 · 第 ${chapter.chapter} 章 · ${cleanTitle}`,
    icon: '🐍',
    blocks,
  };
}

/** Convert a Python worked example into a Notion active-recall note */
export function buildExampleClip(
  chapter: ChapterTutorial,
  example: WorkedExample,
  exampleIdx?: number,
): NoteClipPayload {
  const numLabel = exampleIdx !== undefined ? `例题 ${exampleIdx + 1} · ` : '';
  const blocks: NoteBlock[] = [
    createBlock('h2', `${numLabel}${example.title}`),
    createBlock('callout', `难度：${example.difficulty}${example.source ? ` ｜ 来源：${example.source}` : ''}`, {
      tone: example.difficulty === '综合压轴' ? 'rose' : 'amber',
      icon: '📌',
    }),
    createBlock('paragraph', example.problemStatement),
  ];

  if (example.thinkingSteps.length > 0) {
    blocks.push(createBlock('h3', '审题与解题思路'));
    for (const step of example.thinkingSteps) {
      blocks.push(createBlock('numbered', step));
    }
  }

  blocks.push(createBlock('h3', '参考实现代码'));
  blocks.push(createBlock('code', example.code, { language: 'python' }));

  if (example.commonMistakes.length > 0) {
    blocks.push(
      createBlock('callout', `常见丢分点：${example.commonMistakes.join('；')}`, {
        tone: 'rose',
        icon: '⚠️',
      }),
    );
  }

  if (example.variationTip) {
    blocks.push(
      createBlock('toggle', '考场变形与举一反三（点击展开）', {
        details: example.variationTip,
        expanded: false,
      }),
    );
  }

  return {
    title: `${numLabel}${example.title}`,
    subject: 'python',
    folder: `第 ${chapter.chapter} 章 ${chapter.title.replace(/^第\s*\d+\s*章[·\s：:]*/, '')}`,
    tags: ['典型例题', example.difficulty],
    sourceRef: `Python 典型例题 · 第 ${chapter.chapter} 章`,
    icon: '💡',
    blocks,
  };
}

/** Convert a chapter cheatsheet into a concise Notion quick-review sheet */
export function buildCheatsheetClip(chapter: ChapterTutorial): NoteClipPayload {
  const blocks: NoteBlock[] = [
    createBlock('h2', `第 ${chapter.chapter} 章 · 考前速查小抄`),
  ];
  for (const item of chapter.summaryCheatsheet) {
    blocks.push(createBlock('h3', item.label));
    blocks.push(createBlock('code', item.snippet, { language: 'python' }));
    if (item.note) {
      blocks.push(createBlock('bullet', item.note));
    }
  }
  return {
    title: `第 ${chapter.chapter} 章考前速查小抄`,
    subject: 'python',
    folder: '考前速查',
    tags: ['考前速查', '模板'],
    sourceRef: `Python 教案速查小抄 · 第 ${chapter.chapter} 章`,
    icon: '⚡',
    blocks,
  };
}

/** Convert a KnowledgePoint card into Notion blocks */
export function buildKnowledgePointClip(kp: KnowledgePoint): NoteClipPayload {
  const blocks: NoteBlock[] = [
    createBlock('h2', kp.title),
    createBlock('paragraph', kp.summary),
  ];
  for (const b of kp.bullets) {
    blocks.push(createBlock('bullet', b));
  }
  for (const ex of kp.examples) {
    blocks.push(createBlock('h3', ex.title));
    blocks.push(createBlock('code', ex.code, { language: 'python' }));
    if (ex.note) {
      blocks.push(createBlock('quote', ex.note));
    }
  }
  if (kp.pitfall) {
    blocks.push(createBlock('callout', `高危避坑：${kp.pitfall}`, { tone: 'rose', icon: '⚠️' }));
  }
  return {
    title: kp.title,
    subject: 'python',
    folder: `第 ${kp.chapter} 章考点`,
    tags: kp.isExamScope ? ['高频考点', '考点速查'] : ['考点速查'],
    sourceRef: `Python 考点速查 · 第 ${kp.chapter} 章`,
    icon: '🧠',
    blocks,
  };
}

/** Convert a PitfallItem into a high-signal warning block set */
export function buildPitfallClip(pf: PitfallItem): NoteClipPayload {
  const blocks: NoteBlock[] = [
    createBlock('callout', `[${pf.category}] ${pf.title} — ${pf.lesson}`, {
      tone: 'rose',
      icon: '⚠️',
    }),
  ];
  if (pf.wrongExample || pf.rightExample) {
    const codeParts: string[] = [];
    if (pf.wrongExample) codeParts.push(`# ✗ 易错写法\n${pf.wrongExample}`);
    if (pf.rightExample) codeParts.push(`# ✓ 正确写法\n${pf.rightExample}`);
    blocks.push(createBlock('code', codeParts.join('\n\n'), { language: 'python' }));
  }
  return {
    title: `避坑 · ${pf.title}`,
    subject: 'python',
    folder: '易错避坑集',
    tags: ['易错点', pf.category],
    sourceRef: `高危踩坑库 · ${pf.source}`,
    icon: '🚨',
    blocks,
  };
}
