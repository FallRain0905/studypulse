import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Compass,
  Copy,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  ListChecks,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TUTORIAL_EDITIONS, type TutorialEdition } from '../data/tutorials';
import type { NoteClipPayload } from '../types/notes';
import type { ChapterTutorial } from '../types/tutorial';
import { PythonCodeBlock, RichText } from '../utils/highlight';
import { buildCheatsheetClip, buildExampleClip, buildSectionClip } from '../utils/noteClippers';
import { soundEngine } from '../utils/sound';
import {
  getTutorialScroll,
  loadTutorialMemory,
  saveTutorialChapter,
  saveTutorialScroll,
} from '../utils/tutorialMemory';
import { LessonCodeLab, type LessonSnippetOption } from './LessonCodeLab';
import { SpotlightCard } from './MotionPrimitives';

const IDE_WIDTH_STORAGE_KEY = 'studypulse_tutorial_ide_pct_v1';
const IDE_OPEN_STORAGE_KEY = 'studypulse_tutorial_ide_open_v1';

/** 代码复制按钮：教案内所有代码块共用。 */
function CopyButton({ text, label = '复制', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    soundEngine.click();
    window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title="复制这段代码"
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/70 dark:bg-black/55 backdrop-blur text-[10px] font-semibold text-slate-100 border border-white/15 hover:bg-slate-900/85 cursor-pointer ${className}`}
    >
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
      {copied ? '已复制' : label}
    </button>
  );
}

export function TutorialReaderView({
  tutorials,
  edition,
  onEditionChange,
  readSections,
  initialChapter,
  jumpNonce,
  onChapterChange,
  onToggleReadSection,
  onRunCode,
  onJumpChapterQuiz,
  onJumpFlashcards,
  onOpenInIde,
  onClipToNotes,
}: {
  tutorials: ChapterTutorial[];
  edition: TutorialEdition;
  onEditionChange: (next: TutorialEdition) => void;
  readSections: string[];
  initialChapter?: number;
  jumpNonce?: number;
  onChapterChange?: (chapter: number) => void;
  onToggleReadSection: (sectionId: string) => void;
  onRunCode: (title: string, code: string, stdin?: string) => void;
  onJumpChapterQuiz: (chapter: number) => void;
  onJumpFlashcards: () => void;
  onOpenInIde?: (code: string, stdin: string, title: string) => void;
  onClipToNotes?: (clip: NoteClipPayload) => void;
}) {
  const [selectedChapter, setSelectedChapter] = useState<number>(
    () => initialChapter ?? loadTutorialMemory().chapter,
  );
  const [openWalkthroughs, setOpenWalkthroughs] = useState<Record<string, boolean>>({});
  const [openExampleSolutions, setOpenExampleSolutions] = useState<Record<string, boolean>>({});
  const [chapterMenuOpen, setChapterMenuOpen] = useState(false);
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const [ideOpen, setIdeOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(IDE_OPEN_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [ideWidthPct, setIdeWidthPct] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(IDE_WIDTH_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 32 && saved <= 54) return saved;
    } catch {
      // ignore
    }
    return 43;
  });
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [lab, setLab] = useState<{ id: string; code: string; stdin: string; title: string }>({
    id: '',
    code: '',
    stdin: '',
    title: '',
  });

  const chapterMenuRef = useRef<HTMLDivElement>(null);
  const sectionMenuRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const isRestoringScrollRef = useRef(false);
  const suppressScrollSaveRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const hasUserScrolledRef = useRef(false);
  const lastHandledJumpNonceRef = useRef<number>(jumpNonce ?? 0);
  const restoredScrollKeyRef = useRef<string | null>(null);

  // 点击目录外部或按 Esc 关闭弹出菜单
  useEffect(() => {
    if (!chapterMenuOpen && !sectionMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (chapterMenuOpen && chapterMenuRef.current && !chapterMenuRef.current.contains(target)) {
        setChapterMenuOpen(false);
      }
      if (sectionMenuOpen && sectionMenuRef.current && !sectionMenuRef.current.contains(target)) {
        setSectionMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setChapterMenuOpen(false);
        setSectionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [chapterMenuOpen, sectionMenuOpen]);

  // 持久化分屏偏好
  useEffect(() => {
    try {
      localStorage.setItem(IDE_OPEN_STORAGE_KEY, ideOpen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [ideOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(IDE_WIDTH_STORAGE_KEY, String(Math.round(ideWidthPct)));
    } catch {
      // ignore
    }
  }, [ideWidthPct]);

  // 拖拽调整左右分栏比例
  useEffect(() => {
    if (!draggingSplit) return;
    const handleMove = (e: MouseEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rightPx = rect.right - e.clientX;
      const pct = (rightPx / rect.width) * 100;
      const clamped = Math.min(54, Math.max(32, pct));
      setIdeWidthPct(clamped);
    };
    const handleUp = () => setDraggingSplit(false);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [draggingSplit]);

  const active =
    tutorials.find((t) => t.chapter === selectedChapter) ??
    tutorials.find((t) => t.chapter === 4) ??
    tutorials[0];

  // 本章所有可运行示例与例题（供右侧练习台快切）
  const chapterSnippets = useMemo<LessonSnippetOption[]>(() => {
    if (!active) return [];
    const list: LessonSnippetOption[] = [];
    active.sections.forEach((sec, idx) => {
      if (sec.codeDemo) {
        list.push({
          id: `demo-${sec.id}`,
          label: `${String(idx + 1).padStart(2, '0')} · ${sec.codeDemo.title}`,
          group: 'demo',
          code: sec.codeDemo.code,
          stdin: sec.codeDemo.stdin ?? '',
          title: `第 ${active.chapter} 章 · ${sec.codeDemo.title}`,
        });
      }
    });
    active.workedExamples.forEach((ex, idx) => {
      list.push({
        id: `ex-${ex.id}`,
        label: `例题 ${idx + 1} · ${ex.title}`,
        group: 'example',
        code: ex.code,
        stdin: ex.stdin ?? '',
        title: `第 ${active.chapter} 章 · 例题 ${idx + 1} · ${ex.title}`,
      });
    });
    return list;
  }, [active]);

  // 章节或版本切换时，自动载入本章第一个可运行示例
  useEffect(() => {
    const first = chapterSnippets[0];
    if (!active || !first) return;
    setLab({
      id: first.id,
      code: first.code,
      stdin: first.stdin,
      title: first.title,
    });
  }, [active?.chapter, edition, chapterSnippets]);

  // 响应外部主动跳转（如 Ctrl+K 全局搜索或总览指定章节）
  useEffect(() => {
    if (jumpNonce === undefined || jumpNonce === lastHandledJumpNonceRef.current) return;
    lastHandledJumpNonceRef.current = jumpNonce;
    if (initialChapter !== undefined) {
      suppressScrollSaveRef.current = true;
      hasUserScrolledRef.current = false;
      restoredScrollKeyRef.current = `${edition}:${initialChapter}`;
      setSelectedChapter(initialChapter);
      saveTutorialChapter(initialChapter);
      saveTutorialScroll(edition, initialChapter, 0);
      lastScrollYRef.current = 0;
      window.scrollTo({ top: 0, behavior: 'auto' });
      const timer = window.setTimeout(() => {
        suppressScrollSaveRef.current = false;
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [jumpNonce, initialChapter, edition]);

  // 挂载或切换版本时无缝恢复上次阅读章节对应的精确滚动位置（兼容 React StrictMode）
  useEffect(() => {
    if (!active) return;
    const ch = active.chapter;
    const restoreKey = `${edition}:${ch}`;
    saveTutorialChapter(ch);
    onChapterChange?.(ch);

    if (restoredScrollKeyRef.current === restoreKey) return;

    const savedY = getTutorialScroll(edition, ch);
    lastScrollYRef.current = savedY;
    hasUserScrolledRef.current = false;

    if (savedY <= 16) {
      restoredScrollKeyRef.current = restoreKey;
      return;
    }

    isRestoringScrollRef.current = true;
    let userInteracted = false;
    let cancelled = false;

    const cancelRestore = () => {
      userInteracted = true;
      isRestoringScrollRef.current = false;
      restoredScrollKeyRef.current = restoreKey;
    };

    const applyScroll = () => {
      if (userInteracted || cancelled) return;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const targetY = maxY > 0 ? Math.min(savedY, maxY) : savedY;
      window.scrollTo({ top: targetY, behavior: 'auto' });
    };

    window.addEventListener('wheel', cancelRestore, { passive: true, once: true });
    window.addEventListener('touchstart', cancelRestore, { passive: true, once: true });
    window.addEventListener('keydown', cancelRestore, { passive: true, once: true });

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      applyScroll();
      raf2 = window.requestAnimationFrame(applyScroll);
    });
    const t1 = window.setTimeout(() => {
      if (!userInteracted && !cancelled && Math.abs(window.scrollY - savedY) > 8) {
        applyScroll();
      }
    }, 90);
    const t2 = window.setTimeout(() => {
      if (!userInteracted && !cancelled && Math.abs(window.scrollY - savedY) > 8) {
        applyScroll();
      }
    }, 220);
    const tDone = window.setTimeout(() => {
      if (cancelled) return;
      isRestoringScrollRef.current = false;
      restoredScrollKeyRef.current = restoreKey;
      window.removeEventListener('wheel', cancelRestore);
      window.removeEventListener('touchstart', cancelRestore);
      window.removeEventListener('keydown', cancelRestore);
    }, 300);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tDone);
      window.removeEventListener('wheel', cancelRestore);
      window.removeEventListener('touchstart', cancelRestore);
      window.removeEventListener('keydown', cancelRestore);
      isRestoringScrollRef.current = false;
    };
  }, [active?.chapter, edition, onChapterChange]);

  // 实时记忆当前章节的滚动位置（仅在用户真实滚动后更新，杜绝切换页面或 StrictMode 误写 0）
  useEffect(() => {
    if (!active) return;
    const ch = active.chapter;
    let throttleTimer: number | null = null;

    const flushNow = () => {
      if (!hasUserScrolledRef.current || isRestoringScrollRef.current || suppressScrollSaveRef.current) {
        return;
      }
      saveTutorialScroll(edition, ch, lastScrollYRef.current);
    };

    const onScroll = () => {
      if (isRestoringScrollRef.current || suppressScrollSaveRef.current) return;
      hasUserScrolledRef.current = true;
      lastScrollYRef.current = window.scrollY;
      if (throttleTimer === null) {
        throttleTimer = window.setTimeout(() => {
          throttleTimer = null;
          flushNow();
        }, 100);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', flushNow);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flushNow);
      if (throttleTimer !== null) {
        window.clearTimeout(throttleTimer);
        throttleTimer = null;
      }
      flushNow();
    };
  }, [edition, active?.chapter]);

  if (!active) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center text-slate-400">
        教案数据加载中...
      </div>
    );
  }

  const examTutorials = tutorials.filter((t) => t.isExamScope);
  const baseTutorials = tutorials.filter((t) => t.chapter <= 3);
  const extraTutorials = tutorials.filter((t) => t.chapter >= 10);
  const editionInfo = TUTORIAL_EDITIONS.find((e) => e.id === edition) ?? TUTORIAL_EDITIONS[0];

  const chapterReadCount = active.sections.filter((s) => readSections.includes(s.id)).length;
  const chapterPct =
    active.sections.length > 0 ? Math.round((chapterReadCount / active.sections.length) * 100) : 0;

  const activeIndex = tutorials.findIndex((t) => t.chapter === active.chapter);
  const totalSectionsAll = tutorials.reduce((n, t) => n + t.sections.length, 0);
  const totalExamplesAll = tutorials.reduce((n, t) => n + t.workedExamples.length, 0);

  function selectChapter(ch: number) {
    soundEngine.click();
    setChapterMenuOpen(false);
    setSectionMenuOpen(false);
    if (ch === active.chapter) return;

    saveTutorialScroll(edition, active.chapter, window.scrollY);
    suppressScrollSaveRef.current = true;
    hasUserScrolledRef.current = false;
    restoredScrollKeyRef.current = `${edition}:${ch}`;
    setSelectedChapter(ch);
    onChapterChange?.(ch);
    saveTutorialChapter(ch);
    saveTutorialScroll(edition, ch, 0);
    lastScrollYRef.current = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      suppressScrollSaveRef.current = false;
    }, 360);
  }

  function loadIntoLab(id: string, title: string, code: string, stdin?: string) {
    setLab({ id, code, stdin: stdin ?? '', title });
    setIdeOpen(true);
    soundEngine.click();
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      window.setTimeout(() => {
        document.getElementById('lesson-code-lab')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  function handleSelectSnippet(snippet: LessonSnippetOption) {
    setLab({
      id: snippet.id,
      code: snippet.code,
      stdin: snippet.stdin,
      title: snippet.title,
    });
    soundEngine.click();
  }

  /** 顶栏下拉目录里的章节分组。 */
  function renderChapterGroup(
    label: string,
    items: ChapterTutorial[],
    tone: 'amber' | 'emerald' | 'violet',
  ) {
    if (!items.length) return null;
    const toneText =
      tone === 'amber' ? 'text-amber-500' : tone === 'emerald' ? 'text-emerald-500' : 'text-violet-400';
    const toneActive =
      tone === 'amber'
        ? 'bg-amber-500/18 border-amber-400/45'
        : tone === 'emerald'
          ? 'bg-emerald-500/16 border-emerald-400/45'
          : 'bg-violet-500/18 border-violet-400/45';
    return (
      <div className="space-y-1 py-1">
        <div className={`px-2 text-[10px] font-extrabold uppercase tracking-wider ${toneText}`}>
          {label}
        </div>
        {items.map((t) => {
          const isCur = t.chapter === active.chapter;
          const done = t.sections.filter((s) => readSections.includes(s.id)).length;
          return (
            <button
              key={t.chapter}
              type="button"
              onClick={() => selectChapter(t.chapter)}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all flex items-center justify-between gap-2 cursor-pointer border ${
                isCur
                  ? `${toneActive} font-bold text-slate-900 dark:text-white shadow-sm`
                  : 'border-transparent hover:bg-slate-500/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="truncate">
                第 {t.chapter} 章 · {t.title.replace(/^第\s*\d+\s*章[·\s：:]*/, '')}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                {done}/{t.sections.length}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const tutorialContent = (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${edition}-${active.chapter}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22 }}
        className="space-y-5"
      >
        {/* Compact Editorial Chapter Hero */}
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200/90 dark:border-white/[0.09] bg-gradient-to-br from-white via-zinc-50/90 to-amber-50/40 dark:from-[#16161a] dark:via-[#141418] dark:to-[#191714] text-zinc-900 dark:text-zinc-100 p-5 sm:p-6 shadow-md shadow-zinc-950/[0.035] dark:shadow-xl space-y-4">
          <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-amber-300/15 dark:bg-amber-300/[0.045] blur-3xl" />

          <div className="relative z-10 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.07] border border-zinc-900/10 dark:border-white/10 text-zinc-700 dark:text-zinc-200 text-[11px] font-bold">
                第 {active.chapter} 章 · 详细教案
              </span>
              {active.isExamScope && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/12 dark:bg-amber-400/15 border border-amber-500/30 dark:border-amber-400/30 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                  ★ 考试范围
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-400 text-[11px]">
                <Clock className="w-3 h-3" /> 约 {active.estimatedMinutes} 分钟
              </span>
              <span className="ml-auto hidden sm:inline-flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                <span>
                  {chapterReadCount}/{active.sections.length} 节
                </span>
                <span className="w-16 h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                  <span
                    className="block h-full bg-amber-500 dark:bg-amber-400 transition-all"
                    style={{ width: `${chapterPct}%` }}
                  />
                </span>
              </span>
            </div>

            <div className="space-y-1">
              <h1 className="font-editorial text-2xl md:text-[30px] leading-tight">
                {active.title}
              </h1>
              <p className="text-[13px] text-amber-700 dark:text-amber-200/90 font-medium">
                {active.subtitle}
              </p>
            </div>

            <p className="font-prose-zh text-[14px] text-zinc-600 dark:text-zinc-300 whitespace-pre-line">
              <RichText text={active.intro} />
            </p>
          </div>

          {/* Learning Goals */}
          <div className="relative z-10 rounded-2xl bg-white/85 dark:bg-white/[0.035] border border-zinc-200/80 dark:border-white/[0.07] p-3.5 space-y-2">
            <div className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" /> 本章核心掌握目标
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
              {active.learningGoals.map((g, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{g}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Strip */}
          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <button
              onClick={() => onJumpChapterQuiz(active.chapter)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-bold text-xs shadow-sm cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" /> 刷本章配套单选题
            </button>
            <button
              onClick={onJumpFlashcards}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 font-semibold text-xs cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" /> 配合 3D 闪卡记忆
            </button>
          </div>
        </div>

        {/* Progressive Tutorial Sections */}
        <div className="space-y-5">
          {active.sections.map((sec, idx) => {
            const isRead = readSections.includes(sec.id);
            const showLineByLine = openWalkthroughs[sec.id] ?? true;
            const demoId = `demo-${sec.id}`;
            const isDemoActiveInLab = ideOpen && lab.id === demoId;

            return (
              <section
                key={sec.id}
                id={`sec-${sec.id}`}
                className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4.5 scroll-mt-36 border border-zinc-200/80 dark:border-white/[0.08]"
              >
                {/* Section Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-zinc-500/12">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.07] border border-zinc-900/10 dark:border-white/[0.1] text-zinc-800 dark:text-amber-300 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h2 className="font-editorial text-lg md:text-xl leading-snug">
                      {sec.title.replace(/^\d+[.、\s]+/, '')}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onClipToNotes && (
                      <button
                        type="button"
                        onClick={() => onClipToNotes(buildSectionClip(active, sec, idx))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-amber-500/25 bg-amber-500/10 hover:bg-amber-500/18 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                        title="把本节教案、代码和避坑要点一键摘录到 Notion 笔记"
                      >
                        <NotebookPen className="w-3.5 h-3.5" />
                        摘录笔记
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onToggleReadSection(sec.id);
                        soundEngine.click();
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isRead
                          ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                          : 'bg-zinc-500/10 border-zinc-500/20 text-zinc-500 dark:text-zinc-400 hover:border-emerald-400/40'
                      }`}
                    >
                      <BookOpenCheck className="w-3.5 h-3.5" />
                      {isRead ? '已学完' : '标为已读'}
                    </button>
                  </div>
                </div>

                {/* Narrative Concept Explanation */}
                <div className="space-y-3 font-prose-zh text-[14.5px] md:text-[15px] text-zinc-700 dark:text-zinc-200">
                  {sec.concept.split(/\n{2,}/).map((para, pIdx) => (
                    <p key={pIdx} className="whitespace-pre-line">
                      <RichText text={para.trim()} />
                    </p>
                  ))}
                </div>

                {/* Syntax Anatomy Card */}
                {sec.syntaxCard && (
                  <div className="rounded-2xl bg-zinc-50/90 dark:bg-[#141418] text-zinc-800 dark:text-zinc-100 border border-zinc-200/90 dark:border-white/[0.09] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <Wrench className="w-3.5 h-3.5" /> 语法结构解剖 · {sec.syntaxCard.title}
                    </div>
                    <div className="relative">
                      <pre className="p-3 pr-16 rounded-xl bg-white dark:bg-[#0e0e11] border border-zinc-200 dark:border-white/[0.07] font-mono text-xs md:text-[13px] text-zinc-800 dark:text-zinc-200 overflow-x-auto whitespace-pre-wrap">
                        {sec.syntaxCard.syntax}
                      </pre>
                      <div className="absolute right-2 top-2">
                        <CopyButton text={sec.syntaxCard.syntax} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {sec.syntaxCard.breakdown.map((b, bIdx) => (
                        <div
                          key={bIdx}
                          className="flex items-start gap-2 p-2.5 rounded-xl bg-white/90 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-xs"
                        >
                          <code className="px-1.5 py-0.5 rounded bg-amber-500/12 dark:bg-amber-400/12 text-amber-800 dark:text-amber-200 font-mono font-bold shrink-0">
                            {b.part}
                          </code>
                          <span className="text-zinc-600 dark:text-zinc-400 leading-relaxed">{b.meaning}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Key Rules */}
                {sec.keyRules.length > 0 && (
                  <div className="rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/20 p-4 space-y-2">
                    <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4" /> 本节核心注意事项
                    </div>
                    <ul className="space-y-1.5 text-xs md:text-[13px] text-zinc-700 dark:text-zinc-200">
                      {sec.keyRules.map((rule, rIdx) => (
                        <li key={rIdx} className="flex items-start gap-2 leading-relaxed">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          <span>
                            <RichText text={rule} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Runnable Code Demo + Line-by-line Explanation */}
                {sec.codeDemo && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                      isDemoActiveInLab
                        ? 'border-amber-500/40 bg-amber-500/[0.04]'
                        : 'border-sky-500/20 bg-zinc-500/[0.035]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Code2 className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                        示例演示：{sec.codeDemo.title}
                        {isDemoActiveInLab && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                            已在右侧练习台
                          </span>
                        )}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() =>
                            loadIntoLab(
                              demoId,
                              `第 ${active.chapter} 章 · ${sec.codeDemo.title}`,
                              sec.codeDemo.code,
                              sec.codeDemo.stdin,
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          <PanelRightOpen className="w-3 h-3" /> 载入右侧练习
                        </button>
                        <button
                          onClick={() =>
                            onRunCode(sec.codeDemo.title, sec.codeDemo.code, sec.codeDemo.stdin)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-500/12 hover:bg-zinc-500/18 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current text-emerald-500" /> 弹窗试跑
                        </button>
                        <button
                          onClick={() =>
                            setOpenWalkthroughs((prev) => ({
                              ...prev,
                              [sec.id]: !showLineByLine,
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-zinc-500/10 hover:bg-zinc-500/16 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 cursor-pointer"
                        >
                          {showLineByLine ? '收起拆解' : '逐行拆解'}
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <PythonCodeBlock code={sec.codeDemo.code} compact />
                      <div className="absolute right-2 top-2">
                        <CopyButton text={sec.codeDemo.code} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-zinc-50 dark:bg-[#101014] border border-zinc-200 dark:border-white/[0.08] p-3 space-y-1">
                        <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                          运行输出参考
                        </div>
                        <pre className="font-mono text-zinc-800 dark:text-emerald-300/90 whitespace-pre-wrap leading-5">
                          {sec.codeDemo.expectedOutput}
                        </pre>
                      </div>

                      {showLineByLine && sec.codeDemo.lineByLine.length > 0 && (
                        <div className="rounded-xl bg-zinc-500/[0.08] p-3 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase text-cyan-600 dark:text-cyan-300">
                            逐行执行轨迹
                          </div>
                          <ul className="space-y-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                            {sec.codeDemo.lineByLine.map((line, lIdx) => (
                              <li key={lIdx}>
                                • <RichText text={line} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Caution Box (Wrong vs Right) */}
                {sec.cautionBox && (
                  <div className="rounded-2xl bg-rose-500/[0.07] border border-rose-500/25 p-4 space-y-3">
                    <div className="text-xs font-extrabold text-rose-600 dark:text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> 初学者避坑对比 · {sec.cautionBox.title}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">✗ 易错写法</div>
                          <CopyButton text={sec.cautionBox.wrongCode} />
                        </div>
                        <pre className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/25 font-mono text-xs text-rose-900 dark:text-rose-200 overflow-x-auto whitespace-pre-wrap">
                          {sec.cautionBox.wrongCode}
                        </pre>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">✓ 正确写法</div>
                          <CopyButton text={sec.cautionBox.rightCode} />
                        </div>
                        <pre className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/25 font-mono text-xs text-emerald-900 dark:text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                          {sec.cautionBox.rightCode}
                        </pre>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      <strong>根因剖析：</strong>
                      <RichText text={sec.cautionBox.why} />
                    </p>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Worked Examples Section */}
        <div id="worked-examples-anchor" className="space-y-4 scroll-mt-36 pt-2">
          <div>
            <h2 className="font-editorial text-xl flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              本章典型例题逐行详解（{active.workedExamples.length} 题）
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              先顺着「审题思路」自己思考，再载入右侧练习台亲手调试或对照参考精解
            </p>
          </div>

          <div className="space-y-5">
            {active.workedExamples.map((ex, eIdx) => {
              const showSol = openExampleSolutions[ex.id] ?? true;
              const exLabId = `ex-${ex.id}`;
              const isExActive = ideOpen && lab.id === exLabId;
              const diffBadge =
                ex.difficulty === '综合压轴'
                  ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border-rose-500/30'
                  : ex.difficulty === '常考'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';

              return (
                <SpotlightCard
                  key={ex.id}
                  glowColor="rgba(245, 158, 11, 0.14)"
                  className={`p-5 sm:p-6 space-y-4 ${isExActive ? 'ring-1 ring-amber-500/40' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        例题 {eIdx + 1}
                      </span>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${diffBadge}`}>
                        {ex.difficulty}
                      </span>
                      <span className="text-xs text-zinc-400">{ex.source}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onClipToNotes && (
                        <button
                          type="button"
                          onClick={() => onClipToNotes(buildExampleClip(active, ex, eIdx))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                        >
                          <NotebookPen className="w-3 h-3" /> 摘录笔记
                        </button>
                      )}
                      <button
                        onClick={() =>
                          loadIntoLab(
                            exLabId,
                            `第 ${active.chapter} 章 · 例题 ${eIdx + 1} · ${ex.title}`,
                            ex.code,
                            ex.stdin,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold shadow-sm cursor-pointer"
                      >
                        <PanelRightOpen className="w-3 h-3" /> 载入右侧练习
                      </button>
                      <button
                        onClick={() => onRunCode(ex.title, ex.code, ex.stdin)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-zinc-500/12 hover:bg-zinc-500/18 text-zinc-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current text-emerald-500" /> 弹窗实跑
                      </button>
                      <button
                        onClick={() =>
                          setOpenExampleSolutions((prev) => ({ ...prev, [ex.id]: !showSol }))
                        }
                        className="px-2.5 py-1 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/16 text-xs font-semibold text-zinc-500 dark:text-zinc-400 cursor-pointer"
                      >
                        {showSol ? '折叠详解' : '展开详解'}
                      </button>
                    </div>
                  </div>

                  <h3 className="font-editorial text-lg">{ex.title}</h3>

                  <div className="rounded-2xl bg-zinc-500/[0.06] border border-zinc-500/14 p-4 text-sm leading-relaxed whitespace-pre-line">
                    <strong className="text-[11px] uppercase tracking-wider text-zinc-400 block mb-1">
                      题目描述
                    </strong>
                    <RichText text={ex.problemStatement} />
                  </div>

                  {/* Thinking Steps */}
                  <div className="rounded-2xl bg-cyan-500/[0.06] border border-cyan-500/20 p-4 space-y-2">
                    <div className="text-xs font-extrabold text-cyan-700 dark:text-cyan-300">
                      拿到这道题怎么一步步思考？
                    </div>
                    <ol className="space-y-1.5 text-xs md:text-[13px] text-zinc-700 dark:text-zinc-200">
                      {ex.thinkingSteps.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2.5 leading-relaxed">
                          <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                            {sIdx + 1}
                          </span>
                          <span>
                            <RichText text={step} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {showSol && (
                    <div className="space-y-4 pt-1">
                      <div className="relative">
                        <PythonCodeBlock code={ex.code} />
                        <div className="absolute right-2 top-2">
                          <CopyButton text={ex.code} />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {ex.stdin && (
                          <div className="rounded-xl bg-zinc-500/10 p-3 space-y-1">
                            <div className="text-[10px] font-bold uppercase text-zinc-400">
                              样例输入 stdin
                            </div>
                            <pre className="font-mono text-zinc-700 dark:text-zinc-200 whitespace-pre-wrap">
                              {ex.stdin}
                            </pre>
                          </div>
                        )}
                        <div
                          className={`rounded-xl bg-zinc-50 dark:bg-[#101014] border border-zinc-200 dark:border-white/[0.08] p-3 space-y-1 ${
                            !ex.stdin ? 'md:col-span-2' : ''
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                            样例输出
                          </div>
                          <pre className="font-mono text-zinc-800 dark:text-emerald-300/90 whitespace-pre-wrap">
                            {ex.sampleOutput}
                          </pre>
                        </div>
                      </div>

                      {/* Code Walkthrough */}
                      <div className="rounded-2xl bg-zinc-500/[0.06] p-4 space-y-2.5">
                        <div className="text-xs font-extrabold text-zinc-500 dark:text-zinc-300">
                          逐段代码精解
                        </div>
                        <div className="space-y-2">
                          {ex.codeWalkthrough.map((w, wIdx) => (
                            <div key={wIdx} className="flex items-start gap-2.5 text-xs">
                              <span className="shrink-0 font-mono font-bold px-2 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-300">
                                {w.lines}
                              </span>
                              <span className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                                <RichText text={w.explanation} />
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Common Mistakes + Variation Tip */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 space-y-1.5">
                          <div className="font-bold text-rose-600 dark:text-rose-300">
                            常见丢分点
                          </div>
                          <ul className="space-y-1 text-zinc-600 dark:text-zinc-300">
                            {ex.commonMistakes.map((cm, cIdx) => (
                              <li key={cIdx}>
                                • <RichText text={cm} />
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 space-y-1.5">
                          <div className="font-bold text-amber-700 dark:text-amber-300">
                            举一反三 · 考场变形
                          </div>
                          <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                            <RichText text={ex.variationTip} />
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        </div>

        {/* Chapter Cheatsheet */}
        <div
          id="cheatsheet-anchor"
          className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 scroll-mt-36"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-lg flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-cyan-500" />
              第 {active.chapter} 章 · 考前速查小抄
            </h3>
            {onClipToNotes && (
              <button
                type="button"
                onClick={() => onClipToNotes(buildCheatsheetClip(active))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
              >
                <NotebookPen className="w-3.5 h-3.5" /> 整章小抄记笔记
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {active.summaryCheatsheet.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-zinc-500/[0.06] border border-zinc-500/14 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-emerald-700 dark:text-emerald-300">
                    {item.label}
                  </div>
                  <CopyButton text={item.snippet} />
                </div>
                <code className="block px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-[#101014] border border-zinc-200/80 dark:border-white/[0.07] text-zinc-800 dark:text-amber-200 font-mono text-[11px] overflow-x-auto">
                  {item.snippet}
                </code>
                <div className="text-zinc-500 dark:text-zinc-400">{item.note}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Prev / Next Chapter Footer */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {activeIndex > 0 ? (
            <button
              onClick={() => selectChapter(tutorials[activeIndex - 1].chapter)}
              className="px-4 py-2.5 rounded-xl bg-zinc-500/12 hover:bg-zinc-500/20 text-xs font-bold cursor-pointer"
            >
              ← 上一章：{tutorials[activeIndex - 1].title}
            </button>
          ) : (
            <div />
          )}

          {activeIndex < tutorials.length - 1 && (
            <button
              onClick={() => selectChapter(tutorials[activeIndex + 1].chapter)}
              className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-extrabold shadow-sm cursor-pointer"
            >
              下一章：{tutorials[activeIndex + 1].title}
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );

  return (
    <div className="space-y-4 pb-10">
      {/* Unified Full-Width Studio Control Bar (flush with top header on desktop to prevent 8px bleed-through) */}
      <div className="relative xl:sticky xl:top-14 z-20 xl:-mt-4 xl:pt-3 xl:pb-2 xl:bg-[var(--bg-base)]/95 xl:backdrop-blur-md">
        <div className="glass-panel-strong rounded-2xl px-3 py-2 border border-zinc-200/85 dark:border-white/[0.08] shadow-sm flex flex-wrap items-center gap-2.5">
        {/* Left: Chapter Selector + Prev/Next + Section Popover */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1 sm:flex-initial">
          <div ref={chapterMenuRef} className="relative min-w-0 flex-1 sm:w-[270px] md:w-[300px]">
            <button
              type="button"
              onClick={() => {
                setChapterMenuOpen((v) => !v);
                setSectionMenuOpen(false);
                soundEngine.click();
              }}
              aria-expanded={chapterMenuOpen}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-white/[0.05] border border-zinc-200/90 dark:border-white/[0.1] hover:border-amber-500/50 text-left transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 leading-none mb-0.5">
                  全章目录 · {tutorials.length} 章
                </span>
                <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  第 {active.chapter} 章 · {active.title.replace(/^第\s*\d+\s*章[·\s：:]*/, '')}
                </span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${chapterMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {chapterMenuOpen && (
              <div className="absolute left-0 w-[min(360px,calc(100vw-2rem))] top-full mt-2 z-30 rounded-2xl border border-zinc-200 dark:border-white/[0.12] shadow-2xl p-2 max-h-[64vh] overflow-y-auto bg-[#fcfbf8] dark:bg-[#141418]">
                {renderChapterGroup('★ 考试范围', examTutorials, 'amber')}
                {renderChapterGroup('零基础起步（第 1~3 章）', baseTutorials, 'emerald')}
                {renderChapterGroup('面向对象与数据分析（第 10~13 章）', extraTutorials, 'violet')}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => activeIndex > 0 && selectChapter(tutorials[activeIndex - 1].chapter)}
              className="p-2 rounded-xl bg-zinc-900/[0.04] hover:bg-zinc-900/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-zinc-600 dark:text-zinc-300 disabled:opacity-30 cursor-pointer disabled:cursor-default"
              title="上一章"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= tutorials.length - 1}
              onClick={() =>
                activeIndex < tutorials.length - 1 && selectChapter(tutorials[activeIndex + 1].chapter)
              }
              className="p-2 rounded-xl bg-zinc-900/[0.04] hover:bg-zinc-900/[0.09] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-zinc-600 dark:text-zinc-300 disabled:opacity-30 cursor-pointer disabled:cursor-default"
              title="下一章"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Section Outline Popover (especially useful in split IDE mode) */}
          <div ref={sectionMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setSectionMenuOpen((v) => !v);
                setChapterMenuOpen(false);
                soundEngine.click();
              }}
              aria-expanded={sectionMenuOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                sectionMenuOpen
                  ? 'bg-amber-500/14 border-amber-500/35 text-amber-700 dark:text-amber-300'
                  : 'bg-zinc-900/[0.04] dark:bg-white/[0.05] border-transparent hover:border-zinc-500/20 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span className="hidden md:inline">本章小节</span>
              <span className="font-mono text-[10px] text-zinc-400">
                {chapterReadCount}/{active.sections.length}
              </span>
            </button>

            {sectionMenuOpen && (
              <div className="absolute left-0 sm:left-auto sm:right-0 lg:left-0 w-[min(320px,calc(100vw-2rem))] top-full mt-2 z-30 rounded-2xl border border-zinc-200 dark:border-white/[0.12] shadow-2xl p-2.5 max-h-[60vh] overflow-y-auto bg-[#fcfbf8] dark:bg-[#141418] space-y-1">
                <div className="px-2 pb-1.5 mb-1 border-b border-zinc-500/12 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-zinc-500">本章小节速跳</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {chapterPct}%
                  </span>
                </div>
                {active.sections.map((s, idx) => {
                  const isRead = readSections.includes(s.id);
                  return (
                    <a
                      key={s.id}
                      href={`#sec-${s.id}`}
                      onClick={() => setSectionMenuOpen(false)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs hover:bg-zinc-500/10 text-zinc-700 dark:text-zinc-200 transition-colors"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isRead ? 'bg-emerald-500' : 'bg-zinc-400/50'
                        }`}
                      />
                      <span className="truncate">
                        {idx + 1}. {s.title.replace(/^\d+[.、\s]+/, '')}
                      </span>
                    </a>
                  );
                })}
                <div className="pt-1.5 mt-1 border-t border-zinc-500/12 flex items-center gap-1.5">
                  <a
                    href="#worked-examples-anchor"
                    onClick={() => setSectionMenuOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-bold"
                  >
                    <Sparkles className="w-3 h-3" /> 典型例题 ({active.workedExamples.length})
                  </a>
                  <a
                    href="#cheatsheet-anchor"
                    onClick={() => setSectionMenuOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold"
                  >
                    <ListChecks className="w-3 h-3" /> 速查小抄
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Edition Switcher Pills + Split IDE Toggle */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-900/[0.05] dark:bg-white/[0.05] border border-zinc-900/[0.07] dark:border-white/[0.07]"
            title={editionInfo.description}
          >
            {TUTORIAL_EDITIONS.map((e) => {
              const isEd = edition === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  title={e.description}
                  onClick={() => {
                    onEditionChange(e.id);
                    soundEngine.click();
                  }}
                  className={`relative px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    isEd
                      ? 'text-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {isEd && (
                    <motion.span
                      layoutId="tutorial-edition-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-zinc-900 dark:bg-zinc-100 shadow-sm"
                    />
                  )}
                  <span className="relative z-10 hidden 2xl:inline">{e.label}</span>
                  <span className="relative z-10 2xl:hidden">{e.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden 2xl:inline text-[11px] font-mono text-zinc-400 px-1">
            {totalSectionsAll} 节 · {totalExamplesAll} 例题
          </span>

          <button
            type="button"
            onClick={() => {
              setIdeOpen((v) => !v);
              soundEngine.click();
            }}
            className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              ideOpen
                ? 'bg-amber-500/14 border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                : 'bg-zinc-900 dark:bg-zinc-100 border-transparent text-white dark:text-zinc-950 shadow-sm'
            }`}
            title={ideOpen ? '收起右侧练习台，切回宽幅精读大纲视图' : '展开右侧分屏 Python 练习台'}
          >
            {ideOpen ? (
              <>
                <PanelRightClose className="w-3.5 h-3.5" />
                <span>专注精读</span>
              </>
            ) : (
              <>
                <PanelRightOpen className="w-3.5 h-3.5" />
                <span>分屏练习台</span>
              </>
            )}
          </button>
        </div>
        </div>
      </div>

      {/* Dynamic Workspace Layout: Split Studio (IDE Open) vs Editorial Reading with Sticky Outline (IDE Closed) */}
      {ideOpen ? (
        <div
          ref={splitContainerRef}
          style={{ ['--tut-ide-width' as string]: `${ideWidthPct}%` }}
          className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_14px_minmax(420px,var(--tut-ide-width))] gap-y-5 xl:gap-y-0"
        >
          {/* Left: Scrollable Tutorial Content */}
          <div className="min-w-0">{tutorialContent}</div>

          {/* Center: Draggable Split Divider Handle (Desktop xl+) */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖拽调整教案与代码练习台宽度"
            onMouseDown={() => setDraggingSplit(true)}
            onDoubleClick={() => setIdeWidthPct(43)}
            title="左右拖拽调整分栏比例（双击恢复默认）"
            className="hidden xl:flex items-start justify-center cursor-col-resize group select-none"
          >
            <div className="sticky top-[calc(50vh-24px)] w-1 h-12 rounded-full bg-zinc-400/25 group-hover:bg-amber-500/80 group-hover:w-1.5 transition-all" />
          </div>

          {/* Right: Viewport-Docked Studio IDE */}
          <div id="lesson-code-lab" className="min-w-0">
            <LessonCodeLab
              initialCode={lab.code}
              initialStdin={lab.stdin}
              exampleTitle={lab.title}
              snippets={chapterSnippets}
              activeSnippetId={lab.id}
              onSelectSnippet={handleSelectSnippet}
              onOpenInIde={onOpenInIde}
              onClose={() => {
                setIdeOpen(false);
                soundEngine.click();
              }}
            />
          </div>
        </div>
      ) : (
        /* Focused Reading Mode: Sticky Section Outline + Generous Editorial Column */
        <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start max-w-[1220px] mx-auto">
          <aside className="hidden xl:block sticky top-[8.25rem] glass-panel rounded-2xl p-4 space-y-3 max-h-[calc(100vh-9.5rem)] overflow-y-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-zinc-700 dark:text-zinc-200">本章精读大纲</span>
              <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {chapterPct}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
              <motion.div
                className="h-full bg-amber-500 dark:bg-amber-400"
                animate={{ width: `${chapterPct}%` }}
              />
            </div>
            <nav className="space-y-1 text-xs">
              {active.sections.map((s, idx) => {
                const isRead = readSections.includes(s.id);
                return (
                  <a
                    key={s.id}
                    href={`#sec-${s.id}`}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 transition-colors"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isRead ? 'bg-emerald-500' : 'bg-zinc-400/45'
                      }`}
                    />
                    <span className="truncate">
                      {idx + 1}. {s.title.replace(/^\d+[.、\s]+/, '')}
                    </span>
                  </a>
                );
              })}
              <div className="pt-2 mt-2 border-t border-zinc-500/12 space-y-1">
                <a
                  href="#worked-examples-anchor"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>典型例题 ({active.workedExamples.length})</span>
                </a>
                <a
                  href="#cheatsheet-anchor"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-semibold"
                >
                  <ListChecks className="w-3.5 h-3.5 shrink-0" />
                  <span>考前速查小抄</span>
                </a>
              </div>
            </nav>
            <button
              type="button"
              onClick={() => {
                setIdeOpen(true);
                soundEngine.click();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold shadow-sm cursor-pointer"
            >
              <PanelRightOpen className="w-3.5 h-3.5" /> 打开右侧代码练习台
            </button>
          </aside>

          <div className="min-w-0 max-w-[920px]">{tutorialContent}</div>
        </div>
      )}
    </div>
  );
}
