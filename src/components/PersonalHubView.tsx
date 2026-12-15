import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Code2,
  FileText,
  Flame,
  GraduationCap,
  Headphones,
  Languages,
  Play,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';
import { CODING_LABS } from '../data/codingLabs';
import { MCQ_QUESTIONS } from '../data/questions';
import { CHAPTER_TUTORIALS } from '../data/tutorials';
import { COURSE_SUBJECTS } from '../subjects/registry';
import type { AppTab, CourseSubjectId, UserProgress } from '../types';
import type { Cet6PaperSummary, Cet6Progress, Cet6Tab, CetLevel } from '../types/cet6';
import { getTodayKey } from '../utils/storage';
import {
  loadSubjectProgress,
  type SubjectPage,
  type SubjectProgress,
} from '../utils/subjectStorage';
import { ACCENT_STYLES, AnimatedNumber } from './MotionPrimitives';

const ACCENT_BAR_SOLID: Record<string, string> = {
  emerald: 'bg-emerald-500',
  cyan: 'bg-sky-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
  indigo: 'bg-indigo-500',
  teal: 'bg-teal-500',
  sky: 'bg-sky-500',
};

function isSameLocalDay(ts: number, todayKey: string): boolean {
  if (!ts) return false;
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === todayKey;
}

export function PersonalHubView({
  pythonProgress,
  cet4Progress,
  cet4Papers,
  cet4Ready,
  cet6Progress,
  cet6Papers,
  cet6Ready,
  onEnterPython,
  onEnterSubject,
  onEnterCet,
  onOpenCetPaper,
}: {
  pythonProgress: UserProgress;
  cet4Progress: Cet6Progress;
  cet4Papers: Cet6PaperSummary[];
  cet4Ready: boolean;
  cet6Progress: Cet6Progress;
  cet6Papers: Cet6PaperSummary[];
  cet6Ready: boolean;
  onEnterPython: (tab?: AppTab) => void;
  onEnterSubject: (id: CourseSubjectId, page: SubjectPage) => void;
  onEnterCet: (level: CetLevel, tab?: Cet6Tab) => void;
  onOpenCetPaper: (level: CetLevel, paperId: string, mode: 'practice' | 'mock') => void;
}) {
  const [courseProgress] = useState<Record<string, SubjectProgress>>(() =>
    Object.fromEntries(COURSE_SUBJECTS.map((s) => [s.id, loadSubjectProgress(s.storageKey)])),
  );

  const today = getTodayKey();
  const todayPy = pythonProgress.dailyActivity[today] ?? 0;
  const todayCet4 = cet4Progress.dailyActivity[today] ?? 0;
  const todayCet6 = cet6Progress.dailyActivity[today] ?? 0;
  const todayCourses = COURSE_SUBJECTS.reduce((acc, s) => {
    const p = courseProgress[s.id];
    if (!p) return acc;
    const draftHits = Object.values(p.drafts).filter((d) => isSameLocalDay(d.updatedAt, today)).length;
    const reviewHits = p.history.filter((h) => isSameLocalDay(h.updatedAt, today)).length;
    return acc + draftHits + reviewHits;
  }, 0);
  const todayTotal = todayPy + todayCet4 + todayCet6 + todayCourses;

  // Python metrics
  const pyExamQs = MCQ_QUESTIONS.filter((q) => q.isExamScope);
  const pyExamMastered = pyExamQs.filter((q) => pythonProgress.records[q.id]?.lastCorrect).length;
  const pyExamPct = Math.round((pyExamMastered / Math.max(1, pyExamQs.length)) * 100);
  const pyTotalAnswered = Object.keys(pythonProgress.records).length;
  const pyTotalSections = CHAPTER_TUTORIALS.reduce((acc, c) => acc + c.sections.length, 0);
  const pyReadSections = (pythonProgress.readTutorialSections ?? []).length;

  // Helper to compute CET stats
  const getCetStats = (papers: Cet6PaperSummary[], prog: Cet6Progress) => {
    const totalPapers = papers.length;
    const audioCount = papers.reduce((acc, p) => acc + p.audioCount, 0);
    const fullCount = papers.filter((p) => p.kind === 'full').length;
    const submittedCount = Object.values(prog.attempts).filter((a) => a.submitted).length;
    const inProgressCount = Object.values(prog.attempts).filter(
      (a) => !a.submitted && Object.keys(a.answers).length > 0,
    ).length;
    const bestScore = prog.examHistory.reduce(
      (best, r) => Math.max(best, r.breakdown.totalEstimated710),
      0,
    );
    const pct = Math.round((submittedCount / Math.max(1, totalPapers)) * 100);
    const lastPaper = prog.lastOpenedPaperId
      ? papers.find((p) => p.id === prog.lastOpenedPaperId) ?? null
      : null;
    const latestTs = Object.values(prog.attempts).reduce(
      (max, a) => Math.max(max, a.updatedAt || 0),
      0,
    );
    const newestFullPaper = papers.find((p) => p.kind === 'full') ?? papers[0] ?? null;
    return {
      totalPapers,
      audioCount,
      fullCount,
      submittedCount,
      inProgressCount,
      bestScore,
      pct,
      lastPaper,
      latestTs,
      newestFullPaper,
    };
  };

  const cet4 = getCetStats(cet4Papers, cet4Progress);
  const cet6 = getCetStats(cet6Papers, cet6Progress);

  const totalSubmissions =
    pythonProgress.examHistory.length +
    cet4Progress.examHistory.length +
    cet6Progress.examHistory.length +
    COURSE_SUBJECTS.reduce((n, s) => n + (courseProgress[s.id]?.history.length ?? 0), 0);

  const totalSubjectCount = 3 + COURSE_SUBJECTS.length;

  // Pick one smart "continue" primary CTA across all 7 subjects based on latest activity timestamp
  const resumeCandidates: Array<{ ts: number; label: string; action: () => void }> = [];
  if (cet4.lastPaper) {
    resumeCandidates.push({
      ts: cet4.latestTs,
      label: `继续四级 · ${cet4.lastPaper.folder}`,
      action: () =>
        onOpenCetPaper(
          'cet4',
          cet4.lastPaper!.id,
          cet4Progress.attempts[cet4.lastPaper!.id]?.mode ?? 'practice',
        ),
    });
  }
  if (cet6.lastPaper) {
    resumeCandidates.push({
      ts: cet6.latestTs,
      label: `继续六级 · ${cet6.lastPaper.folder}`,
      action: () =>
        onOpenCetPaper(
          'cet6',
          cet6.lastPaper!.id,
          cet6Progress.attempts[cet6.lastPaper!.id]?.mode ?? 'practice',
        ),
    });
  }
  const latestPyTs = Math.max(
    pythonProgress.examHistory[0]?.timestamp ?? 0,
    ...Object.values(pythonProgress.records).map((r) => r.lastTimestamp || 0),
  );
  if (latestPyTs > 0) {
    resumeCandidates.push({
      ts: latestPyTs,
      label: '继续 Python 教案',
      action: () => onEnterPython('tutorials'),
    });
  }
  for (const meta of COURSE_SUBJECTS) {
    const p = courseProgress[meta.id];
    if (!p) continue;
    const latestDraftTs = Math.max(
      0,
      ...Object.values(p.drafts).map((d) => d.updatedAt || 0),
      ...p.history.map((h) => h.updatedAt || 0),
    );
    if (latestDraftTs > 0) {
      resumeCandidates.push({
        ts: latestDraftTs,
        label: `继续${meta.name}`,
        action: () => onEnterSubject(meta.id, { tab: 'overview' }),
      });
    }
  }
  resumeCandidates.sort((a, b) => b.ts - a.ts);
  const primaryResume = resumeCandidates[0] ?? {
    label: '开始学习 Python 教案',
    action: () => onEnterPython('tutorials'),
  };

  const recentTimeline = [
    ...COURSE_SUBJECTS.flatMap((meta) => {
      const badgeCls =
        ACCENT_STYLES[meta.accent]?.badge ??
        'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
      return (courseProgress[meta.id]?.history ?? []).map((h) => ({
        id: `${meta.id}-${h.id}`,
        subject: meta.shortName,
        badgeClass: badgeCls,
        title: h.title,
        scoreText: '去复盘',
        detail: `${meta.name} · 已交卷`,
        timestamp: h.updatedAt,
        pass: null as boolean | null,
        action: () => onEnterSubject(meta.id, { tab: 'papers', paperId: h.paperId, reviewId: h.id }),
      }));
    }),
    ...pythonProgress.examHistory.map((h) => ({
      id: `py-${h.id}`,
      subject: 'Python',
      badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
      title: h.title,
      scoreText: `${h.scorePercent} 分`,
      detail: `得分 ${h.correct}/${h.total} · ${Math.floor(h.durationSec / 60)}分${h.durationSec % 60}秒`,
      timestamp: h.timestamp,
      pass: h.scorePercent >= 60,
      action: () => onEnterPython('exam'),
    })),
    ...cet4Progress.examHistory.map((h) => ({
      id: `cet4-${h.id}`,
      subject: 'CET-4',
      badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
      title: h.paperTitle,
      scoreText: `${h.breakdown.totalEstimated710} / 710`,
      detail: `客观题 ${h.breakdown.objectiveCorrect}/${h.breakdown.objectiveTotal} · 听力 ${h.breakdown.listeningScore} · 阅读 ${h.breakdown.readingScore}`,
      timestamp: h.timestamp,
      pass: h.breakdown.totalEstimated710 >= 425,
      action: () => onOpenCetPaper('cet4', h.paperId, h.mode),
    })),
    ...cet6Progress.examHistory.map((h) => ({
      id: `cet6-${h.id}`,
      subject: 'CET-6',
      badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
      title: h.paperTitle,
      scoreText: `${h.breakdown.totalEstimated710} / 710`,
      detail: `客观题 ${h.breakdown.objectiveCorrect}/${h.breakdown.objectiveTotal} · 听力 ${h.breakdown.listeningScore} · 阅读 ${h.breakdown.readingScore}`,
      timestamp: h.timestamp,
      pass: h.breakdown.totalEstimated710 >= 425,
      action: () => onOpenCetPaper('cet6', h.paperId, h.mode),
    })),
  ]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 6);

  return (
    <div className="space-y-6 pb-10">
      {/* Compact Studio Command Header */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-gradient-to-br from-white via-zinc-50/90 to-amber-50/35 dark:from-[#16161a] dark:via-[#141418] dark:to-[#191714] px-5 py-4 sm:px-6 sm:py-5 shadow-sm">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-300/15 dark:bg-amber-300/[0.045] blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
              <span>StudyPulse 个人复习工作台</span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="font-mono text-zinc-600 dark:text-zinc-300">{totalSubjectCount} 门学科</span>
            </div>
            <h1 className="font-editorial text-xl sm:text-2xl leading-snug text-balance text-zinc-900 dark:text-zinc-100">
              全科复习总览
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              所有考证、编程与专业课程一屏直达；点击左侧科目可展开章节与真题子菜单。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Inline Daily & Total Metrics */}
            <div className="flex items-center divide-x divide-zinc-200/80 dark:divide-white/[0.08] rounded-xl bg-white/85 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] px-3 py-2 text-xs">
              <div className="pr-3 flex items-center gap-2">
                <Flame aria-hidden="true" className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-500 leading-none">今日活跃</div>
                  <div className="font-mono font-extrabold text-sm leading-tight mt-0.5">
                    <AnimatedNumber value={todayTotal} />
                  </div>
                </div>
              </div>
              <div className="pl-3 flex items-center gap-2">
                <Award aria-hidden="true" className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-500 leading-none">累计交卷</div>
                  <div className="font-mono font-extrabold text-sm leading-tight mt-0.5">
                    <AnimatedNumber value={totalSubmissions} />
                    <span className="text-[10px] font-normal text-zinc-500 ml-0.5">场</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={primaryResume.action}
              className="btn-shimmer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-bold text-xs shadow-sm cursor-pointer transition-[background-color]"
            >
              <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
              <span className="max-w-[180px] truncate">{primaryResume.label}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Group 1: Exams & Programming — 3-column symmetrical row */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              考证与编程
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">3 门</span>
          </div>
          <span className="text-[11px] text-zinc-500 hidden sm:inline">
            支持云端账号自动同步学习进度
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: CET-4 */}
          <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-sky-500/35 transition-[border-color]">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Languages aria-hidden="true" className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base tracking-tight truncate">
                      CET-4 大学英语四级
                    </h3>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {cet4Ready
                        ? `${cet4.totalPapers} 份真题 · ${cet4.audioCount} 段原声听力`
                        : '正在加载四级真题目录…'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 shrink-0">
                  {cet4.submittedCount}/{cet4.totalPapers || '--'}
                </span>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-500/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500"
                  style={{ width: `${Math.max(cet4.pct, cet4.submittedCount > 0 ? 3 : 0)}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">完整听力</div>
                  <div className="font-mono font-bold mt-0.5">{cet4.fullCount} 份</div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">进行/已完</div>
                  <div className="font-mono font-bold mt-0.5">
                    {cet4.inProgressCount}/{cet4.submittedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">最高折算</div>
                  <div className="font-mono font-bold mt-0.5 text-sky-600 dark:text-sky-400">
                    {cet4.bestScore > 0 ? cet4.bestScore : '--'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => onEnterCet('cet4', 'overview')}
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer transition-[background-color]"
              >
                进入总览 <ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEnterCet('cet4', 'papers')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <Headphones aria-hidden="true" className="w-3.5 h-3.5 text-sky-500" /> 真题库
              </button>
            </div>
          </article>

          {/* Card 2: CET-6 */}
          <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-amber-500/35 transition-[border-color]">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Languages aria-hidden="true" className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base tracking-tight truncate">
                      CET-6 大学英语六级
                    </h3>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {cet6Ready
                        ? `${cet6.totalPapers} 份真题 · ${cet6.audioCount} 段原声听力`
                        : '正在加载六级真题目录…'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 shrink-0">
                  {cet6.submittedCount}/{cet6.totalPapers || '--'}
                </span>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-500/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{ width: `${Math.max(cet6.pct, cet6.submittedCount > 0 ? 3 : 0)}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">完整听力</div>
                  <div className="font-mono font-bold mt-0.5">{cet6.fullCount} 份</div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">进行/已完</div>
                  <div className="font-mono font-bold mt-0.5">
                    {cet6.inProgressCount}/{cet6.submittedCount}
                  </div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">最高折算</div>
                  <div className="font-mono font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                    {cet6.bestScore > 0 ? cet6.bestScore : '--'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => onEnterCet('cet6', 'overview')}
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer transition-[background-color]"
              >
                进入总览 <ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEnterCet('cet6', 'papers')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <Headphones aria-hidden="true" className="w-3.5 h-3.5 text-amber-500" /> 真题库
              </button>
            </div>
          </article>

          {/* Card 3: Python */}
          <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/35 transition-[border-color]">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Code2 aria-hidden="true" className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base tracking-tight truncate">
                      Python 课程
                    </h3>
                    <p className="text-[11px] text-zinc-500 truncate">
                      全部章节范围 · 教案、刷题与 Web IDE
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shrink-0">
                  {pyExamPct}%
                </span>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-500/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.max(pyExamPct, pyTotalAnswered > 0 ? 3 : 0)}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">单选已刷</div>
                  <div className="font-mono font-bold mt-0.5">
                    {pyTotalAnswered}/{MCQ_QUESTIONS.length}
                  </div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">实验已过</div>
                  <div className="font-mono font-bold mt-0.5">
                    {pythonProgress.solvedLabs.length}/{CODING_LABS.length}
                  </div>
                </div>
                <div className="rounded-lg bg-zinc-500/[0.06] px-2.5 py-1.5">
                  <div className="text-[10px] text-zinc-500">教案精读</div>
                  <div className="font-mono font-bold mt-0.5">
                    {pyReadSections}/{pyTotalSections}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => onEnterPython('dashboard')}
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer transition-[background-color]"
              >
                进入总览 <ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEnterPython('tutorials')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <GraduationCap aria-hidden="true" className="w-3.5 h-3.5" /> 教案
              </button>
              <button
                type="button"
                onClick={() => onEnterPython('ide')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <Terminal aria-hidden="true" className="w-3.5 h-3.5 text-emerald-500" /> IDE
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Group 2: Specialized Courses — 4-column symmetrical grid (2x2 on tablet, 4x1 on xl desktop) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              专业课程
            </h2>
            <span className="font-mono text-[11px] text-zinc-500">
              {COURSE_SUBJECTS.length} 门
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 hidden sm:inline">
            章节精读与整卷练习 · 进度自动保存在当前浏览器
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {COURSE_SUBJECTS.map((meta) => {
            const prog = courseProgress[meta.id];
            const readCount = prog?.read.length ?? 0;
            const draftCount = prog ? Object.keys(prog.drafts).length : 0;
            const reviewCount = prog?.history.length ?? 0;
            const accent = ACCENT_STYLES[meta.accent] ?? ACCENT_STYLES.amber;
            const barClass = ACCENT_BAR_SOLID[meta.accent] ?? 'bg-amber-500';
            const Icon = meta.icon;
            // Estimate lightweight activity bar from chapters & read sections
            const approxPct = Math.min(
              100,
              Math.round((readCount / Math.max(1, meta.chapterCount * 3)) * 100),
            );

            return (
              <article
                key={meta.id}
                className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3.5 hover:border-zinc-400/45 dark:hover:border-white/[0.18] transition-[border-color]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accent.badge}`}
                      >
                        <Icon aria-hidden="true" className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-sm sm:text-base tracking-tight truncate">
                          {meta.name}
                        </h3>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {meta.chapterCount} 章教案{meta.hasPapers ? ' · 含整卷' : ' · 精读讲义'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 shrink-0">
                      {meta.chapterCount}章
                    </span>
                  </div>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2 min-h-[2.4rem]">
                    {meta.tagline}
                  </p>

                  <div className="h-1.5 rounded-full bg-zinc-500/12 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barClass}`}
                      style={{ width: `${Math.max(approxPct, readCount > 0 ? 5 : 0)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-zinc-500/[0.06] px-2 py-1.5 min-w-0">
                      <div className="text-[10px] text-zinc-500 whitespace-nowrap">已读节</div>
                      <div className="font-mono font-bold mt-0.5">{readCount}</div>
                    </div>
                    <div className="rounded-lg bg-zinc-500/[0.06] px-2 py-1.5 min-w-0">
                      <div className="text-[10px] text-zinc-500 whitespace-nowrap">作答中</div>
                      <div className="font-mono font-bold mt-0.5">{draftCount}</div>
                    </div>
                    <div className="rounded-lg bg-zinc-500/[0.06] px-2 py-1.5 min-w-0">
                      <div className="text-[10px] text-zinc-500 whitespace-nowrap">已复盘</div>
                      <div className="font-mono font-bold mt-0.5">{reviewCount}</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => onEnterSubject(meta.id, { tab: 'overview' })}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-[11px] font-bold whitespace-nowrap cursor-pointer transition-[background-color]"
                  >
                    总览 <ArrowRight aria-hidden="true" className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterSubject(meta.id, { tab: 'tutorials' })}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
                  >
                    <GraduationCap aria-hidden="true" className="w-3 h-3" /> 教案
                  </button>
                  {meta.hasPapers && (
                    <button
                      type="button"
                      onClick={() => onEnterSubject(meta.id, { tab: 'papers' })}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
                    >
                      <FileText aria-hidden="true" className="w-3 h-3" /> 试卷
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Group 3: Cross-Subject Recent Exam & Practice Timeline (Full width, compact) */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold text-sm flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Calendar aria-hidden="true" className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            全科最近模考与套卷记录
          </h2>
          <span className="text-[11px] text-zinc-500">跨学科统一归档 · 点击直达复盘</span>
        </div>

        {recentTimeline.length === 0 ? (
          <div className="py-6 text-center space-y-1.5">
            <BookOpen aria-hidden="true" className="w-6 h-6 text-zinc-400 mx-auto" />
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">还没有交卷记录</p>
            <p className="text-[11px] text-zinc-500">
              从上方任选一门学科完成一次模考或套卷，这里会自动汇总你的成长轨迹。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {recentTimeline.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className="w-full text-left px-3.5 py-3 rounded-xl bg-zinc-500/[0.05] hover:bg-zinc-500/[0.1] border border-zinc-500/10 flex items-center justify-between gap-3 transition-[background-color] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${item.badgeClass}`}
                    >
                      {item.subject}
                    </span>
                    <span className="font-semibold text-xs sm:text-sm truncate text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                    {item.detail}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono font-extrabold text-sm ${
                      item.pass === null
                        ? 'text-amber-600 dark:text-amber-300'
                        : item.pass
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 dark:text-rose-400'
                    }`}
                  >
                    {item.scoreText}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono">
                    {new Date(item.timestamp).toLocaleDateString('zh-CN')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
