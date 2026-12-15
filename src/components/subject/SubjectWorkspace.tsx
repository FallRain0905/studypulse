import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronRight, FileText, HardDrive } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SubjectBundle } from '../../types/subject';
import type { NotesStoreState } from '../../types/notes';
import { loadSubjectProgress, saveSubjectProgress, type SubjectPage, type SubjectProgress } from '../../utils/subjectStorage';
import { ACCENT_STYLES, ProgressRing, SpotlightCard } from '../MotionPrimitives';
import { Tutorial } from './Tutorial';
import type { NotesUpdater } from './SubjectNotesPanel';
import { Papers } from './Papers';
import { StudyInline } from './StudyText';
import './subject.css';

export interface WorkspaceProps {
  page: SubjectPage;
  navigate: (page: SubjectPage) => void;
  /** 平台笔记（与「笔记」页同一份数据，随账号云同步） */
  notes: NotesStoreState;
  onNotesChange: NotesUpdater;
}

interface Props extends WorkspaceProps {
  bundle: SubjectBundle;
  icon: LucideIcon;
}

const hasPapers = (bundle: SubjectBundle) => bundle.manifest.modules.papers && bundle.papers.length > 0;

export function SubjectWorkspace({ page, navigate, bundle, icon: Icon, notes, onNotesChange }: Props) {
  const { chapters, tutorials, papers, manifest, scope } = bundle;
  const sections = tutorials.flatMap(t => t.sections);
  const examples = tutorials.reduce((sum, t) => sum + t.workedExamples.length, 0);
  const questionCount = papers.reduce((n, p) => n + p.sections.reduce((s, group) => s + group.questions.length, 0), 0);
  const withPapers = hasPapers(bundle);
  const tabs: ReadonlyArray<{ id: SubjectPage['tab']; label: string }> = [
    { id: 'overview', label: '科目总览' },
    { id: 'tutorials', label: '详细教案' },
    ...(withPapers ? [{ id: 'papers' as const, label: '试卷与题集' }] : []),
  ];

  const [progress, renderProgress] = useState(() => loadSubjectProgress(manifest.storageKey));
  const progressRef = useRef(progress);
  const [saveFailed, setSaveFailed] = useState(false);
  function setProgress(update: (prev: SubjectProgress) => SubjectProgress) {
    const next = update(progressRef.current);
    progressRef.current = next;
    renderProgress(next);
    setSaveFailed(!saveSubjectProgress(manifest.storageKey, next));
  }
  useEffect(() => { window.scrollTo(0, 0); }, [page]);

  function openChapter(position: SubjectProgress['position']) {
    setProgress(prev => ({ ...prev, position }));
    navigate({ tab: 'tutorials' });
  }

  const current = chapters.find(c => c.chapter === progress.position.chapter) ?? chapters[0];
  const read = new Set(progress.read);
  const count = sections.filter(s => read.has(s.id)).length;
  const lastDraft = withPapers ? papers.filter(p => progress.drafts[p.paperId]).sort((a, b) =>
    progress.drafts[b.paperId].updatedAt - progress.drafts[a.paperId].updatedAt)[0] : undefined;

  return <div className="yc space-y-5" data-accent={manifest.accent}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <nav className="flex gap-1" aria-label={`${manifest.name}导航`}>
        {tabs.map(tab => (
          <button key={tab.id} className="yc-tab" aria-current={page.tab === tab.id ? 'page' : undefined}
            onClick={() => navigate({ tab: tab.id })}>{tab.label}</button>
        ))}
      </nav>
      <span className="yc-meta flex items-center gap-1"><HardDrive size={14} />进度仅保存在当前浏览器</span>
    </div>
    {saveFailed && <p role="alert" className="text-rose-600 dark:text-rose-300">本地保存失败，请检查浏览器存储空间或权限。离开页面可能丢失本次进度。</p>}
    {page.tab === 'tutorials' ? (
      <Tutorial subjectId={manifest.id} subjectName={manifest.name} notes={notes} onNotesChange={onNotesChange}
        tutorials={tutorials} chapters={chapters} position={progress.position} read={read} onOpen={openChapter}
        onToggle={id => setProgress(prev => ({ ...prev, read: prev.read.includes(id) ? prev.read.filter(x => x !== id) : [...prev.read, id] }))} />
    ) : page.tab === 'papers' && withPapers ? (
      <Papers papers={papers} page={page as Extract<SubjectPage, { tab: 'papers' }>} navigate={navigate} progress={progress} setProgress={setProgress} />
    ) : <>
      <section className="yc-hero">
        <svg aria-hidden="true" viewBox="0 0 500 260" preserveAspectRatio="none" className="absolute right-0 inset-y-0 w-1/2 h-full pointer-events-none opacity-30">
          {Array.from({ length: 23 }, (_, i) => <path key={i} d={`M0 ${250 + i * 4} C150 ${210 + i * 5},165 ${-110 + i * 16},330 ${85 + i * 9} S490 ${-20 + i * 10},540 ${-60 + i * 14}`} fill="none" stroke="currentColor" strokeWidth={i % 5 === 0 ? 2 : 0.8} />)}
        </svg>
        <div className="relative space-y-4">
          <div className="flex gap-2 items-center text-xs tracking-widest font-semibold"><Icon size={16} />专业课</div>
          <h1 className="font-editorial text-3xl sm:text-4xl">{manifest.name}</h1>
          <p className="text-sm">{chapters.length} 章 · {sections.length} 节教案 · {examples} 道例题{withPapers ? ` · ${papers.length} 份试卷与题集` : ''}</p>
          <div className="flex flex-wrap gap-2">
            <button className="yc-btn primary" onClick={() => navigate({ tab: 'tutorials' })}><BookOpen size={16} />{count || progress.position.part ? '继续阅读' : '开始阅读'} · {current.shortTitle}</button>
            {withPapers && <button className="yc-btn" onClick={() => navigate({ tab: 'papers', paperId: lastDraft?.paperId })}><FileText size={16} />{lastDraft ? '继续作答' : `浏览试卷 · ${questionCount} 题`}</button>}
          </div>
        </div>
      </section>
      <div className="flex gap-3 items-center justify-between">
        <h2 className="text-xl font-bold">章节目录</h2>
        <div className="flex items-center gap-3 text-sm">已读 {count} / {sections.length} 节<ProgressRing size={46} strokeWidth={4} percent={100 * count / sections.length} /></div>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {chapters.map(c => {
          const tutorial = tutorials.find(t => t.chapter === c.chapter)!;
          const done = tutorial.sections.filter(s => read.has(s.id)).length;
          const accent = ACCENT_STYLES[c.accent] ?? ACCENT_STYLES[manifest.accent] ?? ACCENT_STYLES.amber;
          return <SpotlightCard key={c.chapter} glowColor={accent.glow}>
            <button className="w-full h-full text-left p-5 cursor-pointer flex flex-col gap-3" onClick={() => openChapter({ chapter: c.chapter, part: '' })}>
              <span className={`flex w-full justify-between items-center text-xs font-semibold ${accent.text}`}>
                第 {c.chapter} 章{c.sourceNo != null && c.sourceNo !== c.chapter && ` · 原资料第 ${c.sourceNo} 章`}
                {done === tutorial.sections.length ? <Check size={17} /> : <ArrowRight size={17} />}
              </span>
              <span className="font-bold text-base">{c.title}</span>
              <span className="yc-meta grow">{c.summary}</span>
              <span className="yc-meta">已读 {done}/{tutorial.sections.length} 节　{tutorial.workedExamples.length} 道例题　约 {tutorial.estimatedMinutes} 分钟</span>
              <span className="h-1 w-full bg-zinc-500/10 rounded-full"><span className={`block h-full bg-gradient-to-r rounded-full ${accent.bar}`} style={{ width: `${100 * done / tutorial.sections.length}%` }} /></span>
            </button>
          </SpotlightCard>;
        })}
      </div>
      {scope && <details className="glass-panel rounded-2xl p-5">
        <summary className="font-bold">{scope.label} · 复习范围与资料说明</summary>
        {scope.items.map(item => <section key={item.no} className="mt-4 space-y-1"><h3 className="font-semibold">{item.title}</h3><p><StudyInline text={item.detail} /></p></section>)}
        {scope.notes.map(n => <p className="yc-meta mt-2" key={n}>{n}</p>)}
      </details>}
      {withPapers && <button className="yc-btn" onClick={() => navigate({ tab: 'papers' })}>进入试卷与题集 <ChevronRight size={16} /></button>}
    </>}
  </div>;
}
