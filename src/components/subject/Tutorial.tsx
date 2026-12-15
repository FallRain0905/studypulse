import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, GraduationCap, ListChecks,
  PanelRightClose, PanelRightOpen, Sparkles,
} from 'lucide-react';
import type { SubjectChapter, SubjectTutorial } from '../../types/subject';
import type { NotesStoreState } from '../../types/notes';
import type { SubjectProgress } from '../../utils/subjectStorage';
import { StudyText } from './StudyText';
import { SubjectNotesPanel, type NotesUpdater } from './SubjectNotesPanel';

interface Props {
  subjectId: string;
  subjectName: string;
  chapters: SubjectChapter[];
  tutorials: SubjectTutorial[];
  position: SubjectProgress['position'];
  read: Set<string>;
  onOpen: (position: SubjectProgress['position']) => void;
  onToggle: (id: string) => void;
  notes: NotesStoreState;
  onNotesChange: NotesUpdater;
}

const OPEN_KEY = 'studypulse_subject_notes_open_v1';
const WIDTH_KEY = 'studypulse_subject_notes_pct_v1';
const DEFAULT_WIDTH = 40;

function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open, ref, close]);
}

function loadNotesOpen() {
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved !== null) return saved === '1';
  } catch { /* 无法读取本地存储时走默认值 */ }
  return typeof window !== 'undefined' && window.innerWidth >= 1280;
}

function loadWidth() {
  try {
    const value = Number(localStorage.getItem(WIDTH_KEY));
    if (value >= 28 && value <= 60) return value;
  } catch { /* 同上 */ }
  return DEFAULT_WIDTH;
}

const stripNo = (title: string) => title.replace(/^第\s*\d+\s*章[·\s：:]*/, '');
const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export function Tutorial({
  subjectId, subjectName, chapters, tutorials, position, read, onOpen, onToggle, notes, onNotesChange,
}: Props) {
  const lesson = tutorials.find(t => t.chapter === position.chapter) ?? tutorials[0];
  const { chapter, sections, workedExamples, summaryCheatsheet } = lesson;
  const meta = chapters.find(c => c.chapter === chapter)!;
  const index = tutorials.indexOf(lesson);
  const previous = tutorials[index - 1];
  const next = tutorials[index + 1];
  const doneCount = sections.filter(s => read.has(s.id)).length;
  const percent = sections.length ? Math.round(100 * doneCount / sections.length) : 0;
  const chapterLabel = `第 ${chapter} 章 · ${stripNo(lesson.title)}`;
  const jumpChapter = (n: number) => onOpen({ chapter: n, part: '' });

  const [chapterMenu, setChapterMenu] = useState(false);
  const [sectionMenu, setSectionMenu] = useState(false);
  const [notesOpen, setNotesOpen] = useState(loadNotesOpen);
  const [widthPct, setWidthPct] = useState(loadWidth);
  const [dragging, setDragging] = useState(false);
  const chapterRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  useDismiss(chapterRef, chapterMenu, () => setChapterMenu(false));
  useDismiss(sectionRef, sectionMenu, () => setSectionMenu(false));

  useEffect(() => { window.scrollTo({ top: 0 }); }, [chapter]);
  useEffect(() => {
    try { localStorage.setItem(OPEN_KEY, notesOpen ? '1' : '0'); } catch { /* 保存失败不影响阅读 */ }
  }, [notesOpen]);
  useEffect(() => {
    try { localStorage.setItem(WIDTH_KEY, String(widthPct)); } catch { /* 同上 */ }
  }, [widthPct]);
  useEffect(() => {
    if (!dragging) return;
    const move = (e: MouseEvent) => {
      const rect = splitRef.current?.getBoundingClientRect();
      if (!rect) return;
      setWidthPct(Math.min(60, Math.max(28, Math.round(100 * (rect.right - e.clientX) / rect.width))));
    };
    const up = () => setDragging(false);
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => {
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
  }, [dragging]);

  const content = <div key={chapter} className="space-y-5 min-w-0">
    <header className="space-y-2">
      <p className="yc-meta">{subjectName} · {meta.shortTitle}</p>
      <h1 className="font-editorial text-2xl sm:text-3xl">{lesson.title}</h1>
      <p className="yc-meta">{lesson.subtitle} · 约 {lesson.estimatedMinutes} 分钟</p>
      <details open className="yc-box">
        <summary className="font-semibold">本章导读与学习目标</summary>
        <StudyText text={lesson.intro} />
        <ul className="list-disc pl-5 mt-2">{lesson.learningGoals.map((goal, i) => <li key={i}><StudyText text={goal} /></li>)}</ul>
      </details>
    </header>

    {sections.map((section, i) => <article key={section.id} id={`sec-${section.id}`} className="yc-panel scroll-mt-36 space-y-5">
      <h2 className="text-xl font-bold">{chapter}.{i + 1}　{section.title}</h2>
      <StudyText text={section.concept} />
      {section.syntaxCard && <div className="yc-box emphasis space-y-2">
        <h3 className="font-bold">{section.syntaxCard.title}</h3>
        <StudyText text={section.syntaxCard.syntax} />
        {section.syntaxCard.breakdown.map((b, j) => <StudyText key={j} text={`${b.part}　${b.meaning}`} />)}
      </div>}
      <div><h3 className="font-bold mb-2">核心要点</h3>
        <ul className="list-disc marker:text-amber-500 pl-5 space-y-2">{section.keyRules.map((r, j) => <li key={j}><StudyText text={r} /></li>)}</ul>
      </div>
      <div className="yc-box space-y-3">
        <h3 className="font-bold">演算示例 · {section.codeDemo.title}</h3>
        <StudyText text={section.codeDemo.code} />
        <ol className="list-decimal pl-5">{section.codeDemo.lineByLine.map((s, j) => <li key={j}><StudyText text={s} /></li>)}</ol>
        <StudyText text={`**结论**　${section.codeDemo.expectedOutput}`} />
      </div>
      {section.cautionBox && <div className="space-y-2">
        <h3 className="font-bold">易错点 · {section.cautionBox.title}</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="yc-box"><b className="text-rose-700 dark:text-rose-300">易错写法</b><StudyText text={section.cautionBox.wrongCode} /></div>
          <div className="yc-box"><b className="text-emerald-700 dark:text-emerald-300">正确理解</b><StudyText text={section.cautionBox.rightCode} /></div>
        </div>
        <StudyText text={section.cautionBox.why} />
      </div>}
      <button className="yc-btn" aria-pressed={read.has(section.id)} onClick={() => onToggle(section.id)}>
        <Check size={16} />{read.has(section.id) ? '已读 · 取消标记' : '标记本节已读'}
      </button>
    </article>)}

    <section id="worked-examples-anchor" className="scroll-mt-36 space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2"><Sparkles size={18} />典型例题 · {workedExamples.length}</h2>
      {workedExamples.map(ex => <article key={ex.id} className="yc-panel space-y-3">
        <p className="yc-meta">{ex.difficulty} · {ex.source}</p>
        <h3 className="font-bold text-lg">{ex.title}</h3>
        <StudyText text={ex.problemStatement} />
        <details className="yc-box space-y-3">
          <summary className="font-bold">查看思路与解答</summary>
          {ex.thinkingSteps.map((step, i) => <StudyText key={i} text={`${i + 1}. ${step}`} />)}
          <StudyText text={ex.code} />
          <StudyText text={`**答案**　${ex.sampleOutput}`} />
          {ex.codeWalkthrough.map((w, i) => <StudyText key={i} text={`${w.lines}　${w.explanation}`} />)}
          <h4 className="font-bold">常见错误</h4>
          {ex.commonMistakes.map((s, i) => <StudyText key={i} text={s} />)}
          <StudyText text={`**举一反三**　${ex.variationTip}`} />
        </details>
      </article>)}
    </section>

    <section id="cheatsheet-anchor" className="scroll-mt-36 yc-panel space-y-3">
      <h2 className="text-xl font-bold flex items-center gap-2"><ListChecks size={18} />章末速查</h2>
      {summaryCheatsheet.map((s, i) => <div className="yc-box" key={i}><b>{s.label}</b><StudyText text={s.snippet} /><StudyText text={s.note} /></div>)}
    </section>

    <div className="flex flex-wrap gap-2 justify-between">
      <button className="yc-btn" disabled={!previous} onClick={() => previous && jumpChapter(previous.chapter)}>
        <ChevronLeft size={16} />{previous ? `上一章：${stripNo(previous.title)}` : '已是第一章'}
      </button>
      <button className="yc-btn primary" disabled={!next} onClick={() => next && jumpChapter(next.chapter)}>
        {next ? `下一章：${stripNo(next.title)}` : '已是最后一章'}<ChevronRight size={16} />
      </button>
    </div>
  </div>;

  const itemClass = 'flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-left hover:bg-zinc-500/10 transition-colors';

  return <div className="space-y-4 pb-10">
    <div className="relative xl:sticky xl:top-14 z-20 xl:pt-2 xl:pb-2 xl:bg-[var(--bg-base)]/95 xl:backdrop-blur-md">
      <div className="glass-panel-strong rounded-2xl px-3 py-2 border border-zinc-200/85 dark:border-white/[0.08] shadow-sm flex flex-wrap items-center gap-2.5">
        <div ref={chapterRef} className="relative min-w-0 flex-1 sm:flex-initial sm:w-[300px]">
          <button type="button" aria-expanded={chapterMenu} aria-haspopup="listbox"
            onClick={() => { setChapterMenu(v => !v); setSectionMenu(false); }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-zinc-200/90 dark:border-white/[0.1] hover:border-amber-500/50 text-left transition-colors cursor-pointer">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ color: 'var(--yc-ink)', background: 'var(--yc-tint)' }}><GraduationCap size={16} /></span>
            <span className="min-w-0 grow">
              <span className="block text-[10px] font-bold tracking-wider text-zinc-400 leading-none mb-0.5">全章目录 · {tutorials.length} 章</span>
              <span className="block text-xs font-bold truncate">{chapterLabel}</span>
            </span>
            <ChevronDown size={16} className={`text-zinc-400 shrink-0 transition-transform ${chapterMenu ? 'rotate-180' : ''}`} />
          </button>
          {chapterMenu && <div role="listbox" aria-label="选择章节"
            className="absolute left-0 w-[min(360px,calc(100vw-2rem))] top-full mt-2 z-30 rounded-2xl border border-zinc-200 dark:border-white/[0.12] shadow-2xl p-2 max-h-[64vh] overflow-y-auto bg-[#fcfbf8] dark:bg-[#141418] space-y-0.5">
            {tutorials.map(t => {
              const c = chapters.find(item => item.chapter === t.chapter);
              const done = t.sections.filter(s => read.has(s.id)).length;
              return <button key={t.chapter} role="option" aria-selected={t.chapter === chapter}
                className={`${itemClass} w-full ${t.chapter === chapter ? 'yc-tab' : ''}`}
                aria-current={t.chapter === chapter ? 'page' : undefined}
                onClick={() => { jumpChapter(t.chapter); setChapterMenu(false); }}>
                <span className="min-w-0 grow">
                  <span className="block font-semibold truncate">{c?.shortTitle ?? `第 ${t.chapter} 章`}</span>
                  <span className="block yc-meta truncate">{c?.subtitle}</span>
                </span>
                <span className="font-mono text-[10px] text-zinc-400 shrink-0">{done}/{t.sections.length}</span>
              </button>;
            })}
          </div>}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button type="button" className="yc-btn !p-2 !min-h-0" disabled={!previous} title="上一章" aria-label="上一章"
            onClick={() => previous && jumpChapter(previous.chapter)}><ChevronLeft size={15} /></button>
          <button type="button" className="yc-btn !p-2 !min-h-0" disabled={!next} title="下一章" aria-label="下一章"
            onClick={() => next && jumpChapter(next.chapter)}><ChevronRight size={15} /></button>
        </div>

        <div ref={sectionRef} className="relative shrink-0">
          <button type="button" aria-expanded={sectionMenu} aria-haspopup="menu"
            onClick={() => { setSectionMenu(v => !v); setChapterMenu(false); }}
            className="yc-btn !py-2 !min-h-0 !text-xs">
            <ListChecks size={14} /><span className="hidden md:inline">本章小节</span>
            <span className="font-mono text-[10px] text-zinc-400">{doneCount}/{sections.length}</span>
          </button>
          {sectionMenu && <div role="menu" aria-label="本章小节"
            className="absolute left-0 w-[min(320px,calc(100vw-2rem))] top-full mt-2 z-30 rounded-2xl border border-zinc-200 dark:border-white/[0.12] shadow-2xl p-2.5 max-h-[60vh] overflow-y-auto bg-[#fcfbf8] dark:bg-[#141418] space-y-1">
            <div className="px-2 pb-1.5 mb-1 border-b border-zinc-500/12 flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-500">本章小节速跳</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{percent}%</span>
            </div>
            {sections.map((s, i) => <button key={s.id} role="menuitem" className={`${itemClass} w-full`}
              onClick={() => { jump(`sec-${s.id}`); setSectionMenu(false); }}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${read.has(s.id) ? 'bg-emerald-500' : 'bg-zinc-400/50'}`} />
              <span className="truncate">{i + 1}. {s.title}</span>
            </button>)}
            <div className="pt-1.5 mt-1 border-t border-zinc-500/12 flex items-center gap-1.5">
              <button role="menuitem" className="yc-btn grow !py-1.5 !min-h-0 !text-[11px]"
                onClick={() => { jump('worked-examples-anchor'); setSectionMenu(false); }}><Sparkles size={12} />典型例题 ({workedExamples.length})</button>
              <button role="menuitem" className="yc-btn grow !py-1.5 !min-h-0 !text-[11px]"
                onClick={() => { jump('cheatsheet-anchor'); setSectionMenu(false); }}><ListChecks size={12} />章末速查</button>
            </div>
          </div>}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="hidden lg:flex items-center gap-2 yc-meta" aria-label={`本章已读 ${percent}%`}>
            <span className="h-1.5 w-24 rounded-full bg-zinc-500/15 overflow-hidden">
              <span className="block h-full rounded-full" style={{ width: `${percent}%`, background: 'var(--yc-ink)' }} />
            </span>
            <span className="font-mono">{percent}%</span>
          </span>
          <button type="button" aria-pressed={notesOpen} onClick={() => setNotesOpen(v => !v)}
            className={`yc-btn !py-2 !min-h-0 !text-xs ${notesOpen ? '' : 'primary'}`}
            title={notesOpen ? '收起右侧笔记，切回宽幅精读' : '展开右侧分屏笔记'}>
            {notesOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
            {notesOpen ? '专注精读' : '分屏笔记'}
          </button>
        </div>
      </div>
    </div>

    {notesOpen
      ? <div ref={splitRef} style={{ ['--yc-notes-w' as string]: `${widthPct}%` }}
        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_14px_minmax(380px,var(--yc-notes-w))] gap-y-5 xl:gap-y-0 items-start">
        {content}
        <div role="separator" aria-orientation="vertical" aria-label="拖拽调整教案与笔记宽度" title="左右拖拽调整分栏比例（双击恢复默认）"
          onMouseDown={() => setDragging(true)} onDoubleClick={() => setWidthPct(DEFAULT_WIDTH)}
          className="hidden xl:flex items-start justify-center cursor-col-resize group select-none self-stretch">
          <div className="sticky top-[calc(50vh-24px)] w-1 h-12 rounded-full bg-zinc-400/25 group-hover:bg-amber-500/80 group-hover:w-1.5 transition-all" />
        </div>
        <SubjectNotesPanel subjectId={subjectId} subjectName={subjectName} chapter={chapter} chapterTitle={meta.shortTitle}
          notes={notes} onNotesChange={onNotesChange} onClose={() => setNotesOpen(false)} />
      </div>
      : <div className="mx-auto max-w-[980px]">{content}</div>}
  </div>;
}
