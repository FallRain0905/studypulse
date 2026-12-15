import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cloud,
  Code2,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Headphones,
  HelpCircle,
  Home,
  Languages,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Search,
  Shield,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type ComponentType, type LazyExoticComponent, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type SubjectPage } from './utils/subjectStorage';
import { COURSE_SUBJECTS, isCourseSubject } from './subjects/registry';
import type { WorkspaceProps } from './components/subject/SubjectWorkspace';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthModal } from './components/AuthModal';
import { CloudDriveView } from './components/CloudDriveView';
import { CodingLabView } from './components/CodingLabView';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HomeworkPackView } from './components/HomeworkPackView';
import { KnowledgeHubView, type KnowledgeSubTab } from './components/KnowledgeHubView';
import { MistakeBookView } from './components/MistakeBookView';
import { MockExamView } from './components/MockExamView';
import { ACCENT_STYLES, AmbientBackground } from './components/MotionPrimitives';
import { NotesWorkspaceView } from './components/NotesWorkspaceView';
import { PersonalHubView } from './components/PersonalHubView';
import { type IdeExternalPayload, PythonIdeView } from './components/PythonIdeView';
import { SubjectErrorBoundary } from './components/subject/SubjectErrorBoundary';
import { QuickPythonDrawer } from './components/QuickPythonDrawer';
import { type QuizFilterPreset, QuizView } from './components/QuizView';
import { TutorialReaderView } from './components/TutorialReaderView';
import { Cet6DashboardView } from './components/cet6/Cet6DashboardView';
import { Cet6HistoryView } from './components/cet6/Cet6HistoryView';
import { Cet6PaperLibraryView } from './components/cet6/Cet6PaperLibraryView';
import { Cet6PaperRunnerView } from './components/cet6/Cet6PaperRunnerView';
import { Cet6WritingHubView } from './components/cet6/Cet6WritingHubView';
import { getTutorialsByEdition, type TutorialEdition } from './data/tutorials';
import type { AppTab, CourseSubjectId, ExamHistoryItem, OptionKey, SubjectId, UserProgress } from './types';
import type { AuthUser, CloudSyncStatus, DriveQuota } from './types/cloud';
import type { NoteClipPayload, NotesStoreState } from './types/notes';
import type {
  Cet6ExamRecord,
  Cet6PaperAttemptState,
  Cet6PaperSummary,
  Cet6Progress,
  Cet6Tab,
  CetLevel,
} from './types/cet6';
import { fetchCetCatalog } from './utils/cet6Api';
import {
  appendCet6ExamRecord,
  createInitialCet6Progress,
  loadCetProgress,
  recordCet6Activity,
  saveCetProgress,
} from './utils/cet6Storage';
import { soundEngine } from './utils/sound';
import {
  fetchAuthMe,
  fetchCloudState,
  mergeCetProgress,
  mergeNotesStates,
  mergePythonProgress,
  pushCloudState,
} from './utils/cloudApi';
import { applyClipToNotes, loadNotesState, saveNotesState } from './utils/notesStorage';
import {
  createInitialProgress,
  loadProgress,
  recordMcqAnswer,
  saveProgress,
} from './utils/storage';
import {
  loadTutorialMemory,
  saveTutorialChapter,
  saveTutorialScroll,
} from './utils/tutorialMemory';

const DEFAULT_SANDBOX_CODE = `# 欢迎使用 StudyPulse 本地 Python 3 沙盒！
# 随时验证易错表达式或考前小代码：

print("4 / 2 =", 4 / 2, "| 7 // 2 =", 7 // 2, "| -7 // 2 =", -7 // 2)
print("2 ** 3 =", 2 ** 3, "| 2 ^ 3 =", 2 ^ 3)
print("反转字符串:", "Python"[::-1])
`;

const PYTHON_NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Python 总览', icon: LayoutDashboard },
  { id: 'tutorials', label: '详细教案', icon: GraduationCap },
  { id: 'homework', label: '作业总包', icon: FolderOpen },
  { id: 'quiz', label: '智能刷题', icon: HelpCircle },
  { id: 'exam', label: '模拟考场', icon: Award },
  { id: 'labs', label: '编程实验', icon: Code2 },
  { id: 'knowledge', label: '考点速查', icon: BookOpen },
  { id: 'flashcards', label: '3D 闪卡', icon: Layers },
  { id: 'mistakes', label: '错题收藏', icon: AlertTriangle },
  { id: 'ide', label: 'Python IDE', icon: Terminal },
];

const SUBJECT_VIEWS: Record<CourseSubjectId, LazyExoticComponent<ComponentType<WorkspaceProps>>> = {
  youceng: lazy(() => import('./components/subject/entries/YoucengEntry')),
  linalg: lazy(() => import('./components/subject/entries/LinalgEntry')),
  regong: lazy(() => import('./components/subject/entries/RegongEntry')),
  dahua: lazy(() => import('./components/subject/entries/DahuaEntry')),
  fluid: lazy(() => import('./components/subject/entries/FluidEntry')),
};

type SidebarSubjectId = 'cet4' | 'cet6' | 'python' | CourseSubjectId;

const COURSE_TAB_ITEMS: ReadonlyArray<{
  id: SubjectPage['tab'];
  label: string;
  icon: typeof LayoutDashboard;
  requiresPapers?: boolean;
}> = [
  { id: 'overview', label: '科目总览', icon: LayoutDashboard },
  { id: 'tutorials', label: '详细教案', icon: GraduationCap },
  { id: 'papers', label: '试卷与题集', icon: FileText, requiresPapers: true },
];

export default function App() {
  const [subjectPages, setSubjectPages] = useState<Record<CourseSubjectId, SubjectPage>>({
    youceng: { tab: 'overview' },
    linalg: { tab: 'overview' },
    regong: { tab: 'overview' },
    dahua: { tab: 'overview' },
    fluid: { tab: 'overview' },
  });
  // Multi-subject navigation state
  const [subject, setSubject] = useState<SubjectId>('hub');
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [cetTabs, setCetTabs] = useState<Record<CetLevel, Cet6Tab>>({
    cet4: 'overview',
    cet6: 'overview',
  });
  const [activeCetPapers, setActiveCetPapers] = useState<
    Record<CetLevel, { id: string; mode: 'practice' | 'mock' } | null>
  >({
    cet4: null,
    cet6: null,
  });

  // Sidebar layout state (single-open accordion so all 7 subjects fit cleanly above the fold)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('studypulse_sidebar_collapsed') === '1';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedSubject, setExpandedSubject] = useState<SidebarSubjectId | null>(null);
  const themeInitRef = useRef(false);

  // Theme & audio
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('pypulse_theme');
    return saved ? saved === 'dark' : true;
  });
  const [soundOn, setSoundOn] = useState(true);

  // Subject progress stores
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [cet4Progress, setCet4Progress] = useState<Cet6Progress>(() => loadCetProgress('cet4'));
  const [cet6Progress, setCet6Progress] = useState<Cet6Progress>(() => loadCetProgress('cet6'));
  const [notesState, setNotesState] = useState<NotesStoreState>(() => loadNotesState());
  const [clipToast, setClipToast] = useState<{ title: string; pageId: string } | null>(null);

  // Cloud Auth, Sync & Drive Quota states
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [driveQuota, setDriveQuota] = useState<DriveQuota>({
    usedBytes: 0,
    limitBytes: 150 * 1024 * 1024,
    fileCount: 0,
    maxFiles: 200,
    maxFileBytes: 20 * 1024 * 1024,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('guest');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const cloudHydratedRef = useRef(false);
  const latestDataRef = useRef({
    notes: notesState,
    pythonProgress: progress,
    cet4Progress,
    cet6Progress,
  });
  latestDataRef.current = {
    notes: notesState,
    pythonProgress: progress,
    cet4Progress,
    cet6Progress,
  };

  // CET-4 & CET-6 catalogs loaded from server
  const [cet4Papers, setCet4Papers] = useState<Cet6PaperSummary[]>([]);
  const [cet4Loading, setCet4Loading] = useState(true);
  const [cet4Error, setCet4Error] = useState<string | null>(null);
  const [cet4RawHtmlAvailable, setCet4RawHtmlAvailable] = useState(false);

  const [cet6Papers, setCet6Papers] = useState<Cet6PaperSummary[]>([]);
  const [cet6Loading, setCet6Loading] = useState(true);
  const [cet6Error, setCet6Error] = useState<string | null>(null);
  const [cet6RawHtmlAvailable, setCet6RawHtmlAvailable] = useState(false);

  // Python cross-tab jump states
  const [quizPreset, setQuizPreset] = useState<QuizFilterPreset>({
    chapter: 'all',
    status: 'all',
  });
  const [labJumpId, setLabJumpId] = useState<string | null>(null);
  const [tutorialChapter, setTutorialChapter] = useState<number>(() => loadTutorialMemory().chapter);
  const [tutorialJumpNonce, setTutorialJumpNonce] = useState<number>(0);
  const [tutorialEdition, setTutorialEdition] = useState<TutorialEdition>(() => {
    const saved = localStorage.getItem('studypulse_tutorial_edition');
    return saved === 'full' || saved === 'site' || saved === 'exam' ? saved : 'exam';
  });
  const tutorialList = useMemo(
    () => getTutorialsByEdition(tutorialEdition),
    [tutorialEdition]
  );

  useEffect(() => {
    try {
      localStorage.setItem('studypulse_tutorial_edition', tutorialEdition);
    } catch {
      // ignore quota
    }
  }, [tutorialEdition]);

  useEffect(() => {
    saveNotesState(notesState);
  }, [notesState]);

  // Hydrate existing login session & merge cloud state on initial app boot
  useEffect(() => {
    let cancelled = false;
    fetchAuthMe()
      .then(async ({ user, quota }) => {
        if (cancelled) return;
        setDriveQuota(quota);
        if (!user) {
          setAuthUser(null);
          setSyncStatus('guest');
          cloudHydratedRef.current = false;
          return;
        }
        setAuthUser(user);
        setSyncStatus('loading');
        try {
          const cloud = await fetchCloudState();
          if (cancelled) return;
          if (cloud) {
            const cur = latestDataRef.current;
            const mergedNotes = mergeNotesStates(cur.notes, cloud.notes);
            const mergedPy = mergePythonProgress(cur.pythonProgress, cloud.pythonProgress);
            const mergedC4 = mergeCetProgress(cur.cet4Progress, cloud.cet4Progress);
            const mergedC6 = mergeCetProgress(cur.cet6Progress, cloud.cet6Progress);
            setNotesState(mergedNotes);
            setProgress(mergedPy);
            setCet4Progress(mergedC4);
            setCet6Progress(mergedC6);
            setLastSyncedAt(cloud.updatedAt ?? Date.now());
          }
          cloudHydratedRef.current = true;
          setSyncStatus('synced');
        } catch {
          if (!cancelled) {
            cloudHydratedRef.current = true;
            setSyncStatus('error');
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSyncStatus('guest');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced cloud autosave whenever signed-in user modifies notes or progress
  useEffect(() => {
    if (!authUser || !cloudHydratedRef.current) return;
    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      pushCloudState({
        notes: notesState,
        pythonProgress: progress,
        cet4Progress,
        cet6Progress,
      })
        .then((res) => {
          setLastSyncedAt(res.updatedAt);
          setSyncStatus('synced');
        })
        .catch(() => {
          setSyncStatus('error');
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [authUser, notesState, progress, cet4Progress, cet6Progress]);

  const handleAuthSuccess = useCallback(
    async (user: AuthUser, quota: DriveQuota, isNewRegistration: boolean) => {
      cloudHydratedRef.current = false;
      setAuthUser(user);
      setDriveQuota(quota);
      setSyncStatus('loading');
      try {
        const cloud = isNewRegistration ? null : await fetchCloudState();
        const cur = latestDataRef.current;
        const mergedNotes = mergeNotesStates(cur.notes, cloud?.notes ?? null);
        const mergedPy = mergePythonProgress(cur.pythonProgress, cloud?.pythonProgress ?? null);
        const mergedC4 = mergeCetProgress(cur.cet4Progress, cloud?.cet4Progress ?? null);
        const mergedC6 = mergeCetProgress(cur.cet6Progress, cloud?.cet6Progress ?? null);
        setNotesState(mergedNotes);
        setProgress(mergedPy);
        setCet4Progress(mergedC4);
        setCet6Progress(mergedC6);
        const pushed = await pushCloudState({
          notes: mergedNotes,
          pythonProgress: mergedPy,
          cet4Progress: mergedC4,
          cet6Progress: mergedC6,
        });
        setLastSyncedAt(pushed.updatedAt);
        cloudHydratedRef.current = true;
        setSyncStatus('synced');
      } catch {
        cloudHydratedRef.current = true;
        setSyncStatus('error');
      }
    },
    [],
  );

  const handleManualSync = useCallback(async () => {
    if (!authUser) return;
    setSyncStatus('syncing');
    try {
      const cur = latestDataRef.current;
      const res = await pushCloudState(cur);
      setLastSyncedAt(res.updatedAt);
      setSyncStatus('synced');
      soundEngine.correct(1);
    } catch {
      setSyncStatus('error');
      soundEngine.wrong();
    }
  }, [authUser]);

  const handleLogoutSuccess = useCallback(() => {
    cloudHydratedRef.current = false;
    setAuthUser(null);
    setSubject((cur) => (cur === 'admin' ? 'hub' : cur));
    setSyncStatus('guest');
    setLastSyncedAt(null);
    setDriveQuota({
      usedBytes: 0,
      limitBytes: 150 * 1024 * 1024,
      fileCount: 0,
      maxFiles: 200,
      maxFileBytes: 20 * 1024 * 1024,
    });
  }, []);

  function handleClipToNotes(clip: NoteClipPayload) {
    setNotesState((prev) => {
      const sameTitlePage = prev.pages.find((p) => p.title === clip.title);
      const { nextState, targetPage } = applyClipToNotes(
        prev,
        clip,
        sameTitlePage ? sameTitlePage.id : 'new',
      );
      setClipToast({ title: targetPage.title, pageId: targetPage.id });
      window.setTimeout(() => {
        setClipToast((cur) => (cur?.pageId === targetPage.id ? null : cur));
      }, 4200);
      return nextState;
    });
    soundEngine.click();
  }
  const [idePayload, setIdePayload] = useState<IdeExternalPayload | null>(null);
  const [knowledgeJump, setKnowledgeJump] = useState<{
    chapter?: number | 'all' | 'exam';
    subTab?: KnowledgeSubTab;
  }>({});

  // Global modals / drawers
  const [searchOpen, setSearchOpen] = useState(false);
  const [sandboxState, setSandboxState] = useState<{
    open: boolean;
    title: string;
    code: string;
    stdin?: string;
  }>({
    open: false,
    title: 'Python 3 实时演练沙盒',
    code: DEFAULT_SANDBOX_CODE,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (themeInitRef.current) {
      root.classList.add('theme-switching');
    } else {
      themeInitRef.current = true;
    }
    root.classList.toggle('dark', darkMode);
    localStorage.setItem('pypulse_theme', darkMode ? 'dark' : 'light');
    if (root.classList.contains('theme-switching')) {
      void root.offsetHeight;
      const raf = window.requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
      return () => {
        window.cancelAnimationFrame(raf);
        root.classList.remove('theme-switching');
      };
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('studypulse_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  useEffect(() => {
    soundEngine.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveCetProgress('cet4', cet4Progress);
  }, [cet4Progress]);

  useEffect(() => {
    saveCetProgress('cet6', cet6Progress);
  }, [cet6Progress]);

  // Fetch CET-4 & CET-6 catalogs in parallel on boot
  useEffect(() => {
    fetchCetCatalog('cet4').then((res) => {
      if (res.ok) {
        setCet4Papers(res.papers);
        setCet4RawHtmlAvailable(Boolean(res.rawHtmlAvailable));
        setCet4Error(null);
      } else {
        setCet4Error(res.error || '加载失败');
      }
      setCet4Loading(false);
    });

    fetchCetCatalog('cet6').then((res) => {
      if (res.ok) {
        setCet6Papers(res.papers);
        setCet6RawHtmlAvailable(Boolean(res.rawHtmlAvailable));
        setCet6Error(null);
      } else {
        setCet6Error(res.error || '加载失败');
      }
      setCet6Loading(false);
    });
  }, []);

  // Global Ctrl+K / Escape handler
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setSandboxState((s) => ({ ...s, open: false }));
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mistakeCount = useMemo(
    () => Object.values(progress.records).filter((r) => r.inMistakeBook).length,
    [progress.records]
  );

  // Navigation helpers
  function navigateWorkspace(target: 'hub' | 'notes' | 'drive' | 'admin') {
    setSubject(target);
    if (target === 'hub') setExpandedSubject(null);
    setMobileMenuOpen(false);
    soundEngine.click();
  }

  function navigateSubject(id: CourseSubjectId, page: SubjectPage) {
    setSubject(id);
    setSubjectPages(prev => ({ ...prev, [id]: page }));
    setExpandedSubject(id);
    setMobileMenuOpen(false);
    soundEngine.click();
  }

  function navigatePython(tab: AppTab = 'dashboard') {
    setSubject('python');
    setActiveTab(tab);
    setExpandedSubject('python');
    setMobileMenuOpen(false);
    soundEngine.click();
  }

  function jumpToTutorialChapter(chapter: number) {
    saveTutorialChapter(chapter);
    saveTutorialScroll(tutorialEdition, chapter, 0);
    setTutorialChapter(chapter);
    setTutorialJumpNonce((n) => n + 1);
    navigatePython('tutorials');
  }

  function navigateCet(level: CetLevel, tab: Cet6Tab = 'overview') {
    setSubject(level);
    setCetTabs((prev) => ({ ...prev, [level]: tab }));
    setExpandedSubject(level);
    setMobileMenuOpen(false);
    soundEngine.click();
  }

  function openCetPaper(level: CetLevel, paperId: string, mode: 'practice' | 'mock') {
    setSubject(level);
    setActiveCetPapers((prev) => ({ ...prev, [level]: { id: paperId, mode } }));
    setCetTabs((prev) => ({ ...prev, [level]: 'runner' }));
    setExpandedSubject(level);
    if (level === 'cet4') {
      setCet4Progress((prev) => ({ ...prev, lastOpenedPaperId: paperId }));
    } else {
      setCet6Progress((prev) => ({ ...prev, lastOpenedPaperId: paperId }));
    }
    setMobileMenuOpen(false);
    soundEngine.click();
  }

  // Python Handlers
  function handleAnswer(questionId: number, selected: OptionKey, isCorrect: boolean) {
    setProgress((prev) => recordMcqAnswer(prev, questionId, selected, isCorrect));
  }

  function handleToggleBookmark(questionId: number) {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [...prev.bookmarks, questionId],
      };
    });
  }

  function handleSaveNote(questionId: number, note: string) {
    setProgress((prev) => {
      const next = { ...prev.notes };
      if (!note) delete next[questionId];
      else next[questionId] = note;
      return { ...prev, notes: next };
    });
  }

  function handleRemoveMistake(questionId: number) {
    setProgress((prev) => {
      const rec = prev.records[questionId];
      if (!rec) return prev;
      return {
        ...prev,
        records: {
          ...prev.records,
          [questionId]: { ...rec, inMistakeBook: false },
        },
      };
    });
  }

  function handleCompleteExam(
    item: ExamHistoryItem,
    answers: Array<{ questionId: number; selected: OptionKey; isCorrect: boolean }>
  ) {
    setProgress((prev) => {
      let next = prev;
      for (const a of answers) {
        next = recordMcqAnswer(next, a.questionId, a.selected, a.isCorrect);
      }
      return {
        ...next,
        examHistory: [item, ...next.examHistory].slice(0, 20),
      };
    });
  }

  function handleMarkLabSolved(labId: string) {
    setProgress((prev) =>
      prev.solvedLabs.includes(labId) ? prev : { ...prev, solvedLabs: [...prev.solvedLabs, labId] }
    );
  }

  function handleToggleKnowledgeMastered(kpId: string) {
    setProgress((prev) => {
      const exists = prev.masteredKnowledge.includes(kpId);
      return {
        ...prev,
        masteredKnowledge: exists
          ? prev.masteredKnowledge.filter((id) => id !== kpId)
          : [...prev.masteredKnowledge, kpId],
      };
    });
  }

  function handleToggleReadTutorialSection(secId: string) {
    setProgress((prev) => {
      const list = prev.readTutorialSections ?? [];
      const exists = list.includes(secId);
      return {
        ...prev,
        readTutorialSections: exists ? list.filter((id) => id !== secId) : [...list, secId],
      };
    });
  }

  function handleRateFlashcard(cardId: string, level: 0 | 1 | 2 | 3) {
    setProgress((prev) => {
      const cur = prev.flashcards[cardId];
      return {
        ...prev,
        flashcards: {
          ...prev.flashcards,
          [cardId]: {
            level,
            reviews: (cur?.reviews ?? 0) + 1,
            lastReviewed: Date.now(),
          },
        },
      };
    });
  }

  // Unified CET-4 / CET-6 Attempt & Exam Handlers
  function handleSaveCetAttempt(level: CetLevel, nextAttempt: Cet6PaperAttemptState) {
    const setter = level === 'cet4' ? setCet4Progress : setCet6Progress;
    setter((prev) => {
      const oldCount = Object.keys(prev.attempts[nextAttempt.paperId]?.answers ?? {}).length;
      const newCount = Object.keys(nextAttempt.answers).length;
      const base = newCount > oldCount ? recordCet6Activity(prev, newCount - oldCount) : prev;
      return {
        ...base,
        attempts: {
          ...base.attempts,
          [nextAttempt.paperId]: nextAttempt,
        },
      };
    });
  }

  function handleSubmitCetExam(
    level: CetLevel,
    record: Cet6ExamRecord,
    finalAttempt: Cet6PaperAttemptState
  ) {
    const setter = level === 'cet4' ? setCet4Progress : setCet6Progress;
    setter((prev) => {
      const withRecord = appendCet6ExamRecord(prev, record);
      return {
        ...withRecord,
        attempts: {
          ...withRecord.attempts,
          [finalAttempt.paperId]: finalAttempt,
        },
      };
    });
  }

  // Breadcrumb label for compact top header
  const breadcrumb = useMemo(() => {
    if (subject === 'hub') return { group: '个人工作台', page: '全科总览' };
    if (subject === 'notes') return { group: '知识整理', page: '我的笔记 · Notion 工作台' };
    if (subject === 'drive') return { group: '云端空间', page: '学习资料云盘' };
    if (subject === 'admin') return { group: '系统管理', page: '管理员控制台' };
    if (subject === 'python') {
      const item = PYTHON_NAV_ITEMS.find((i) => i.id === activeTab);
      return { group: 'Python 课程', page: item?.label ?? '总览' };
    }
    if (isCourseSubject(subject)) {
      const meta = COURSE_SUBJECTS.find(s => s.id === subject)!;
      const page = subjectPages[subject];
      const label = page.tab === 'papers'
        ? (page.paperId ? (page.reviewId ? '交卷复盘' : '试卷作答') : '试卷与题集')
        : page.tab === 'tutorials' ? '详细教案' : '科目总览';
      return { group: meta.name, page: label };
    }
    const lv = subject;
    const grp = lv === 'cet4' ? 'CET-4 四级' : 'CET-6 六级';
    const cn = lv === 'cet4' ? '四级' : '六级';
    const papers = lv === 'cet4' ? cet4Papers : cet6Papers;
    const curTab = cetTabs[lv];
    const activeP = activeCetPapers[lv];
    if (curTab === 'runner' && activeP) {
      const p = papers.find((x) => x.id === activeP.id);
      return { group: grp, page: p?.folder ?? '真题作答' };
    }
    if (curTab === 'papers') return { group: grp, page: `${papers.length} 份真题库` };
    if (curTab === 'writing') return { group: grp, page: '写作与翻译专栏' };
    if (curTab === 'history') return { group: grp, page: '710分成绩单' };
    return { group: grp, page: `${cn}总览` };
  }, [subject, activeTab, subjectPages, cetTabs, activeCetPapers, cet4Papers, cet6Papers]);

  const activeViewKey =
    subject === 'hub'
      ? 'hub'
      : subject === 'notes'
        ? 'notes'
        : subject === 'drive'
          ? 'drive'
          : subject === 'admin'
            ? 'admin'
              : subject === 'python'
                ? `py-${activeTab}`
                : isCourseSubject(subject)
                  ? `subj-${subject}`
                  : `${subject}-${cetTabs[subject]}-${activeCetPapers[subject]?.id ?? ''}`;

  const activeViewKeyRef = useRef(activeViewKey);
  activeViewKeyRef.current = activeViewKey;

  const renderCetSidebarGroup = (level: CetLevel, compact: boolean) => {
    const isCet4 = level === 'cet4';
    const isCurrent = subject === level;
    const groupOpen = expandedSubject === level;
    const papers = isCet4 ? cet4Papers : cet6Papers;
    const activePaper = activeCetPapers[level];
    const curTab = cetTabs[level];
    const count = papers.length || (isCet4 ? 79 : 75);
    const cn = isCet4 ? '四级' : '六级';
    const code = isCet4 ? 'CET-4' : 'CET-6';

    if (compact) {
      return (
        <button
          type="button"
          onClick={() => navigateCet(level, curTab === 'runner' && !activePaper ? 'overview' : curTab)}
          title={`${code} ${cn}（${count} 套真题）`}
          aria-label={`${code} ${cn}`}
          aria-current={isCurrent ? 'page' : undefined}
          className={`w-10 h-10 mx-auto rounded-xl flex items-center justify-center transition-[background-color,box-shadow] cursor-pointer ${
            isCurrent
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
              : isCet4
                ? 'text-sky-600 dark:text-sky-400 hover:bg-sky-500/12'
                : 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/12'
          }`}
        >
          <span className="font-mono text-xs font-extrabold tracking-tighter">
            {isCet4 ? 'C4' : 'C6'}
          </span>
        </button>
      );
    }

    const items: Array<{ id: Cet6Tab; label: string; icon: typeof LayoutDashboard }> = [
      { id: 'overview', label: `${cn}总览`, icon: LayoutDashboard },
      { id: 'papers', label: `${count} 份真题库`, icon: Headphones },
      { id: 'writing', label: '写作与翻译', icon: PenTool },
      { id: 'history', label: '710分成绩单', icon: Award },
    ];

    return (
      <div className="space-y-0.5">
        <div
          className={`flex items-center rounded-xl transition-[background-color] ${
            isCurrent
              ? 'bg-zinc-900/[0.07] dark:bg-white/[0.08] text-zinc-950 dark:text-white'
              : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-500/10'
          }`}
        >
          <button
            type="button"
            onClick={() =>
              navigateCet(level, curTab === 'runner' && !activePaper ? 'overview' : curTab)
            }
            aria-current={isCurrent ? 'true' : undefined}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 pl-2.5 pr-1.5 py-2 text-xs font-semibold cursor-pointer text-left"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Languages
                aria-hidden="true"
                className={`w-4 h-4 shrink-0 ${isCet4 ? 'text-sky-500' : 'text-amber-500'}`}
              />
              <span className="truncate">{code} {cn}</span>
            </span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${
                isCet4
                  ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                  : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
              }`}
            >
              {count}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setExpandedSubject((cur) => (cur === level ? null : level))}
            aria-expanded={groupOpen}
            aria-label={groupOpen ? `收起${code} ${cn}菜单` : `展开${code} ${cn}菜单`}
            className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
          >
            {groupOpen ? (
              <ChevronDown aria-hidden="true" className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {groupOpen && (
          <div className="ml-4 pl-2.5 border-l border-zinc-200/80 dark:border-white/[0.08] space-y-0.5 py-1">
            {items.map((item) => {
              const active = isCurrent && curTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateCet(level, item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-[background-color] cursor-pointer ${
                    active
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-500/10'
                  }`}
                >
                  <item.icon
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active
                        ? ''
                        : isCet4
                          ? 'text-sky-600/80 dark:text-sky-400/80'
                          : 'text-amber-600/80 dark:text-amber-400/80'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            {activePaper && (
              <button
                type="button"
                onClick={() => navigateCet(level, 'runner')}
                aria-current={isCurrent && curTab === 'runner' ? 'page' : undefined}
                title={`返回正在作答的${cn}试卷`}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-[background-color] cursor-pointer ${
                  isCurrent && curTab === 'runner'
                    ? isCet4
                      ? 'bg-sky-500 text-zinc-950 shadow-sm'
                      : 'bg-amber-500 text-zinc-950 shadow-sm'
                    : isCet4
                      ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/18'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/18'
                }`}
              >
                <FileText aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">正在作答：{activePaper.id.split('/')[1]}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderSidebarContent = (isMobile = false) => {
    const compact = !isMobile && sidebarCollapsed;
    const pythonOpen = expandedSubject === 'python';
    const pythonActive = subject === 'python';

    return (
      <div className="flex flex-col h-full">
        {/* Sidebar Brand */}
        <div
          className={`h-14 flex items-center border-b border-zinc-200/80 dark:border-white/[0.07] shrink-0 ${
            compact ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          {compact ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="w-9 h-9 rounded-xl hover:bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer transition-[background-color]"
              title="展开学科侧边栏"
              aria-label="展开学科侧边栏"
            >
              <PanelLeftOpen aria-hidden="true" className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigateWorkspace('hub')}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
              >
                <div className="relative w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-950 font-mono font-black text-xs shadow-sm shrink-0">
                  SP
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-white dark:ring-[#121216]" />
                </div>
                <div className="text-left min-w-0">
                  <div className="font-extrabold text-sm tracking-tight leading-none truncate">
                    StudyPulse
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5 truncate">个人全科复习平台</div>
                </div>
              </button>

              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="关闭导航菜单"
                  title="关闭导航菜单"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-500 cursor-pointer"
                >
                  <X aria-hidden="true" className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(true)}
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                  title="折叠学科侧边栏"
                  aria-label="折叠学科侧边栏"
                >
                  <PanelLeftClose aria-hidden="true" className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Scrollable Subject Navigation */}
        <nav
          aria-label="全局学科与工作区导航"
          className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-4"
        >
          {/* Zone 1: Personal Workspace */}
          <div className="space-y-1">
            {!compact && (
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                工作区
              </div>
            )}
            <button
              type="button"
              onClick={() => navigateWorkspace('hub')}
              title="个人工作台总览"
              aria-label="个人工作台总览"
              aria-current={subject === 'hub' ? 'page' : undefined}
              className={`flex items-center transition-[background-color,box-shadow] cursor-pointer ${
                compact
                  ? 'w-10 h-10 mx-auto justify-center rounded-xl'
                  : 'w-full gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold'
              } ${
                subject === 'hub'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/10'
              }`}
            >
              <Home aria-hidden="true" className="w-4 h-4 shrink-0" />
              {!compact && <span className="truncate">全科总览</span>}
            </button>

            <button
              type="button"
              onClick={() => navigateWorkspace('notes')}
              title="我的笔记"
              aria-label="我的笔记"
              aria-current={subject === 'notes' ? 'page' : undefined}
              className={`flex items-center transition-[background-color,box-shadow] cursor-pointer ${
                compact
                  ? 'w-10 h-10 mx-auto justify-center rounded-xl'
                  : 'w-full justify-between px-2.5 py-2 rounded-xl text-xs font-bold'
              } ${
                subject === 'notes'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/10'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <NotebookPen aria-hidden="true" className="w-4 h-4 shrink-0 text-amber-500" />
                {!compact && <span className="truncate">我的笔记</span>}
              </span>
              {!compact && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                    subject === 'notes'
                      ? 'bg-white/15 dark:bg-black/15'
                      : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {notesState.pages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateWorkspace('drive')}
              title="学习资料云盘"
              aria-label="学习资料云盘"
              aria-current={subject === 'drive' ? 'page' : undefined}
              className={`flex items-center transition-[background-color,box-shadow] cursor-pointer ${
                compact
                  ? 'w-10 h-10 mx-auto justify-center rounded-xl'
                  : 'w-full justify-between px-2.5 py-2 rounded-xl text-xs font-bold'
              } ${
                subject === 'drive'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/10'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <HardDrive aria-hidden="true" className="w-4 h-4 shrink-0 text-sky-500" />
                {!compact && <span className="truncate">资料云盘</span>}
              </span>
              {!compact && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                    subject === 'drive'
                      ? 'bg-white/15 dark:bg-black/15'
                      : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                  }`}
                >
                  {authUser ? driveQuota.fileCount : '云'}
                </span>
              )}
            </button>

            {authUser?.isAdmin && (
              <button
                type="button"
                onClick={() => navigateWorkspace('admin')}
                title="管理员控制台"
                aria-label="管理员控制台"
                aria-current={subject === 'admin' ? 'page' : undefined}
                className={`flex items-center transition-[background-color,box-shadow] cursor-pointer ${
                  compact
                    ? 'w-10 h-10 mx-auto justify-center rounded-xl'
                    : 'w-full justify-between px-2.5 py-2 rounded-xl text-xs font-bold'
                } ${
                  subject === 'admin'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                    : 'text-amber-700 dark:text-amber-300 bg-amber-500/[0.07] hover:bg-amber-500/15'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Shield aria-hidden="true" className="w-4 h-4 shrink-0 text-amber-500" />
                  {!compact && <span className="truncate">管理员面板</span>}
                </span>
                {!compact && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                      subject === 'admin'
                        ? 'bg-white/15 dark:bg-black/15'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    ADMIN
                  </span>
                )}
              </button>
            )}
          </div>

          {compact && <div className="h-px bg-zinc-200/80 dark:bg-white/[0.08] mx-2" />}

          {/* Zone 2: Exams & Programming (CET-4, CET-6, Python) */}
          <div className="space-y-1">
            {!compact && (
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                考证与编程
              </div>
            )}

            {renderCetSidebarGroup('cet4', compact)}
            {renderCetSidebarGroup('cet6', compact)}

            {/* Python */}
            {compact ? (
              <button
                type="button"
                onClick={() => navigatePython(activeTab)}
                title="Python 课程"
                aria-label="Python 课程"
                aria-current={pythonActive ? 'page' : undefined}
                className={`relative w-10 h-10 mx-auto rounded-xl flex items-center justify-center transition-[background-color,box-shadow] cursor-pointer ${
                  pythonActive
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                    : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/12'
                }`}
              >
                <Code2 aria-hidden="true" className="w-4 h-4" />
                {mistakeCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
                )}
              </button>
            ) : (
              <div className="space-y-0.5">
                <div
                  className={`flex items-center rounded-xl transition-[background-color] ${
                    pythonActive
                      ? 'bg-zinc-900/[0.07] dark:bg-white/[0.08] text-zinc-950 dark:text-white'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-500/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => navigatePython(activeTab)}
                    aria-current={pythonActive ? 'true' : undefined}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 pl-2.5 pr-1.5 py-2 text-xs font-semibold cursor-pointer text-left"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Code2 aria-hidden="true" className="w-4 h-4 shrink-0 text-emerald-500" />
                      <span className="truncate">Python 课程</span>
                    </span>
                    {mistakeCount > 0 && (
                      <span
                        title={`${mistakeCount} 道待复盘错题`}
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0"
                      >
                        {mistakeCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedSubject((cur) => (cur === 'python' ? null : 'python'))}
                    aria-expanded={pythonOpen}
                    aria-label={pythonOpen ? '收起 Python 课程菜单' : '展开 Python 课程菜单'}
                    className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                  >
                    {pythonOpen ? (
                      <ChevronDown aria-hidden="true" className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {pythonOpen && (
                  <div className="ml-4 pl-2.5 border-l border-zinc-200/80 dark:border-white/[0.08] space-y-0.5 py-1">
                    {PYTHON_NAV_ITEMS.map((item) => {
                      const active = pythonActive && activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigatePython(item.id)}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-[background-color] cursor-pointer ${
                            active
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold shadow-sm'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-500/10'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <item.icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'mistakes' && mistakeCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-rose-500 text-white">
                              {mistakeCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {compact && <div className="h-px bg-zinc-200/80 dark:bg-white/[0.08] mx-2" />}

          {/* Zone 3: Specialized Course Subjects */}
          <div className="space-y-1">
            {!compact && (
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                专业课程 · {COURSE_SUBJECTS.length}
              </div>
            )}

            {COURSE_SUBJECTS.map((meta) => {
              const open = expandedSubject === meta.id;
              const isCurrent = subject === meta.id;
              const GroupIcon = meta.icon;
              const accent = ACCENT_STYLES[meta.accent] ?? ACCENT_STYLES.amber;
              const subItems = COURSE_TAB_ITEMS.filter((it) => !it.requiresPapers || meta.hasPapers);

              if (compact) {
                return (
                  <button
                    key={meta.id}
                    type="button"
                    onClick={() => navigateSubject(meta.id, subjectPages[meta.id])}
                    title={`${meta.name}（${meta.chapterCount} 章）`}
                    aria-label={meta.name}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`w-10 h-10 mx-auto rounded-xl flex items-center justify-center transition-[background-color,box-shadow] cursor-pointer ${
                      isCurrent
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                        : `${accent.text} hover:bg-zinc-500/12`
                    }`}
                  >
                    <GroupIcon aria-hidden="true" className="w-4 h-4" />
                  </button>
                );
              }

              return (
                <div className="space-y-0.5" key={meta.id}>
                  <div
                    className={`flex items-center rounded-xl transition-[background-color] ${
                      isCurrent
                        ? 'bg-zinc-900/[0.07] dark:bg-white/[0.08] text-zinc-950 dark:text-white'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-500/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigateSubject(meta.id, subjectPages[meta.id])}
                      aria-current={isCurrent ? 'true' : undefined}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 pl-2.5 pr-1.5 py-2 text-xs font-semibold cursor-pointer text-left"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <GroupIcon aria-hidden="true" className={`w-4 h-4 shrink-0 ${accent.text}`} />
                        <span className="truncate">{meta.name}</span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 shrink-0">
                        {meta.chapterCount}章
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedSubject((cur) => (cur === meta.id ? null : meta.id))}
                      aria-expanded={open}
                      aria-label={open ? `收起${meta.name}菜单` : `展开${meta.name}菜单`}
                      className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                    >
                      {open ? (
                        <ChevronDown aria-hidden="true" className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {open && (
                    <div className="ml-4 pl-2.5 border-l border-zinc-200/80 dark:border-white/[0.08] space-y-0.5 py-1">
                      {subItems.map(({ id, label, icon: SubIcon }) => {
                        const subActive = isCurrent && subjectPages[meta.id].tab === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => navigateSubject(meta.id, { tab: id })}
                            aria-current={subActive ? 'page' : undefined}
                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-[background-color] cursor-pointer ${
                              subActive
                                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold shadow-sm'
                                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-500/10'
                            }`}
                          >
                            <SubIcon
                              aria-hidden="true"
                              className={`w-3.5 h-3.5 shrink-0 ${subActive ? '' : accent.text}`}
                            />
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer Controls */}
        <div
          className={`p-2.5 border-t border-zinc-200/80 dark:border-white/[0.07] flex ${
            compact ? 'flex-col gap-1.5 items-center' : 'items-center justify-between'
          } shrink-0`}
        >
          {!compact && (
            <span className="text-[11px] font-mono text-zinc-500 px-1.5">
              {darkMode ? '炭黑主题' : '陶瓷浅色'}
            </span>
          )}
          <div className={`flex ${compact ? 'flex-col' : 'flex-row'} items-center gap-1`}>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="p-2 rounded-lg hover:bg-zinc-500/15 text-zinc-500 dark:text-zinc-400 cursor-pointer"
              title={soundOn ? '关闭交互音效' : '开启交互音效'}
              aria-label={soundOn ? '关闭交互音效' : '开启交互音效'}
            >
              {soundOn ? (
                <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
              ) : (
                <VolumeX aria-hidden="true" className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="p-2 rounded-lg hover:bg-zinc-500/15 text-amber-600 dark:text-amber-300 cursor-pointer"
              title={darkMode ? '切换浅色陶瓷主题' : '切换炭黑石墨主题'}
              aria-label={darkMode ? '切换浅色陶瓷主题' : '切换炭黑石墨主题'}
            >
              {darkMode ? (
                <Sun aria-hidden="true" className="w-3.5 h-3.5" />
              ) : (
                <Moon aria-hidden="true" className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCetWorkspace = (level: CetLevel) => {
    const curTab = cetTabs[level];
    const papers = level === 'cet4' ? cet4Papers : cet6Papers;
    const prog = level === 'cet4' ? cet4Progress : cet6Progress;
    const setProg = level === 'cet4' ? setCet4Progress : setCet6Progress;
    const loading = level === 'cet4' ? cet4Loading : cet6Loading;
    const error = level === 'cet4' ? cet4Error : cet6Error;
    const rawOk = level === 'cet4' ? cet4RawHtmlAvailable : cet6RawHtmlAvailable;
    const activePaper = activeCetPapers[level];

    if (curTab === 'overview') {
      return (
        <Cet6DashboardView
          level={level}
          papers={papers}
          progress={prog}
          loading={loading}
          error={error}
          rawHtmlAvailable={rawOk}
          onOpenPaper={(pid, mode) => openCetPaper(level, pid, mode)}
          onNavigateTab={(t) => navigateCet(level, t)}
        />
      );
    }
    if (curTab === 'papers') {
      return (
        <Cet6PaperLibraryView
          level={level}
          papers={papers}
          progress={prog}
          onOpenPaper={(pid, mode) => openCetPaper(level, pid, mode)}
        />
      );
    }
    if (curTab === 'writing') {
      return <Cet6WritingHubView level={level} />;
    }
    if (curTab === 'runner' && activePaper) {
      return (
        <Cet6PaperRunnerView
          level={level}
          paperId={activePaper.id}
          initialMode={activePaper.mode}
          savedAttempt={prog.attempts[activePaper.id]}
          onSaveAttempt={(att) => handleSaveCetAttempt(level, att)}
          onSubmitExam={(rec, att) => handleSubmitCetExam(level, rec, att)}
          onBackToLibrary={() => navigateCet(level, 'papers')}
        />
      );
    }
    return (
      <Cet6HistoryView
        level={level}
        progress={prog}
        onOpenPaper={(pid, mode) => openCetPaper(level, pid, mode)}
        onImportProgress={(data) => setProg(data)}
        onResetProgress={() => setProg(createInitialCet6Progress())}
      />
    );
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen relative">
      <AmbientBackground />

      {/* Desktop Viewport-Fixed Left Global Subject Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-zinc-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#111114]/96 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Subject Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-sm flex"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 h-full bg-white dark:bg-[#111114] border-r border-zinc-200 dark:border-white/[0.08] shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Main Workspace Column */}
      <div
        className={`min-w-0 flex flex-col min-h-screen transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-60'
        }`}
      >
        {/* Clean Top Workspace Header */}
        <header className="sticky top-0 z-20 h-14 border-b border-zinc-200/80 dark:border-white/[0.08] glass-panel-strong px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-zinc-500/10 hover:bg-zinc-500/18 cursor-pointer"
              title="打开学科侧边栏"
              aria-label="打开学科侧边栏"
            >
              <Menu aria-hidden="true" className="w-4 h-4" />
            </button>
            <nav aria-label="当前位置" className="flex items-center gap-1.5 text-xs min-w-0">
              {subject !== 'hub' && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateWorkspace('hub')}
                    className="hidden sm:inline font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 shrink-0 cursor-pointer"
                  >
                    总览
                  </button>
                  <ChevronRight aria-hidden="true" className="hidden sm:block w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </>
              )}
              <span className="hidden sm:inline font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
                {breadcrumb.group}
              </span>
              <ChevronRight aria-hidden="true" className="hidden sm:block w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {breadcrumb.page}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/[0.04] hover:bg-zinc-900/[0.08] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-zinc-900/[0.08] dark:border-white/[0.08] text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer"
              title="搜索知识点与题库 (Ctrl+K)"
              aria-label="搜索知识点与题库"
            >
              <Search aria-hidden="true" className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span className="hidden sm:inline">搜索</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 rounded bg-zinc-900/[0.07] dark:bg-white/[0.08] font-mono text-[10px] text-zinc-500">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(true);
                soundEngine.click();
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-[background-color,border-color] cursor-pointer ${
                authUser
                  ? 'bg-emerald-500/[0.09] hover:bg-emerald-500/15 border-emerald-500/25 text-zinc-800 dark:text-zinc-100'
                  : 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/25 text-amber-800 dark:text-amber-200'
              }`}
              title={
                authUser
                  ? `已登录 @${authUser.username} · 点击管理云端同步与账号`
                  : '登录或免费注册，开启笔记跨设备同步与 150MB 资料云盘'
              }
            >
              {authUser ? (
                <>
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${
                      syncStatus === 'syncing' || syncStatus === 'loading'
                        ? 'bg-amber-400 animate-pulse'
                        : syncStatus === 'error'
                          ? 'bg-rose-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                  <span className="max-w-[96px] truncate">{authUser.displayName}</span>
                </>
              ) : (
                <>
                  <Cloud aria-hidden="true" className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">登录同步</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="p-2 rounded-lg bg-zinc-900/[0.04] hover:bg-zinc-900/[0.08] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-amber-600 dark:text-amber-300 cursor-pointer"
              title={darkMode ? '切换浅色陶瓷主题' : '切换炭黑石墨主题'}
              aria-label={darkMode ? '切换浅色陶瓷主题' : '切换炭黑石墨主题'}
            >
              {darkMode ? (
                <Sun aria-hidden="true" className="w-4 h-4" />
              ) : (
                <Moon aria-hidden="true" className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main Active View Container */}
        <main
          className={
            subject === 'python' && activeTab === 'ide'
              ? 'w-full max-w-[1640px] mx-auto px-0 sm:px-5 pt-0 sm:pt-4 pb-[env(safe-area-inset-bottom)] flex-1'
              : subject === 'admin'
                ? 'w-full max-w-[1520px] mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:pb-10 flex-1'
                : subject === 'notes' || subject === 'drive' || (subject === 'python' && activeTab === 'tutorials')
                  || (isCourseSubject(subject) && subjectPages[subject].tab === 'tutorials')
                  ? 'w-full max-w-[1840px] mx-auto px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:pb-6 flex-1'
                  : 'w-full max-w-[1320px] mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:pb-10 flex-1'
          }
        >
          {/* 悬停边界放在 AnimatePresence 外层：科目懒加载挂起时显示回退，避免 mode="wait" 与内部 Suspense 组合的死锁 */}
          <Suspense fallback={<p className="p-6 text-sm" role="status">正在加载{isCourseSubject(subject) ? COURSE_SUBJECTS.find(s => s.id === subject)?.name : ''}内容…</p>}>
            <AnimatePresence
              mode="wait"
              onExitComplete={() => {
                if (activeViewKeyRef.current !== 'py-tutorials') {
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }
              }}
            >
              <motion.div
                key={activeViewKey}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
              {/* 1. UNIFIED PERSONAL HUB */}
              {subject === 'hub' && (
                <PersonalHubView
                  pythonProgress={progress}
                  cet4Progress={cet4Progress}
                  cet4Papers={cet4Papers}
                  cet4Ready={!cet4Loading && !cet4Error && cet4Papers.length > 0}
                  cet6Progress={cet6Progress}
                  cet6Papers={cet6Papers}
                  cet6Ready={!cet6Loading && !cet6Error && cet6Papers.length > 0}
                  onEnterSubject={navigateSubject}
                  onEnterPython={navigatePython}
                  onEnterCet={navigateCet}
                  onOpenCetPaper={openCetPaper}
                />
              )}

              {/* 1.5 NOTION-STYLE NOTES WORKSPACE */}
              {subject === 'notes' && (
                <NotesWorkspaceView
                  state={notesState}
                  onStateChange={setNotesState}
                  tutorials={tutorialList}
                  onRunCode={(title, code, stdin) =>
                    setSandboxState({ open: true, title, code, stdin })
                  }
                />
              )}

              {/* 1.6 STUDY CLOUD DRIVE */}
              {subject === 'drive' && (
                <CloudDriveView
                  user={authUser}
                  quota={driveQuota}
                  onQuotaChange={setDriveQuota}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onClipToNotes={handleClipToNotes}
                />
              )}

              {/* 1.7 ADMIN CONSOLE */}
              {subject === 'admin' && (
                <AdminDashboardView
                  currentUser={authUser}
                  onSelfQuotaUpdated={(limitBytes) =>
                    setDriveQuota((prev) => ({ ...prev, limitBytes }))
                  }
                />
              )}

              {/* 2. CET-4 MODULE */}
              {subject === 'cet4' && renderCetWorkspace('cet4')}

              {/* 3. CET-6 MODULE */}
              {subject === 'cet6' && renderCetWorkspace('cet6')}

              {isCourseSubject(subject) && (() => {
                const SubjectView = SUBJECT_VIEWS[subject];
                const name = COURSE_SUBJECTS.find(s => s.id === subject)?.name;
                return (
                  <SubjectErrorBoundary name={name ?? '科目'}>
                    <SubjectView page={subjectPages[subject]} navigate={page => navigateSubject(subject, page)} notes={notesState} onNotesChange={setNotesState} />
                  </SubjectErrorBoundary>
                );
              })()}

              {/* 4. PYTHON COURSE MODULE */}
              {subject === 'python' && activeTab === 'dashboard' && (
                <DashboardView
                  progress={progress}
                  onNavigate={navigatePython}
                  onStartChapterQuiz={(chapter) => {
                    setQuizPreset({ chapter, status: 'all', nonce: Date.now() });
                    navigatePython('quiz');
                  }}
                  onStartExamScopeSprint={() => {
                    setQuizPreset({ chapter: 'exam', status: 'all', nonce: Date.now() });
                    navigatePython('quiz');
                  }}
                  onJumpKnowledgeChapter={(chapter) => {
                    jumpToTutorialChapter(chapter);
                  }}
                  onOpenLessonPlan={() => {
                    navigatePython('tutorials');
                  }}
                />
              )}

              {subject === 'python' && activeTab === 'tutorials' && (
                <TutorialReaderView
                  key={`tut-${tutorialEdition}`}
                  tutorials={tutorialList}
                  edition={tutorialEdition}
                  onEditionChange={setTutorialEdition}
                  readSections={progress.readTutorialSections ?? []}
                  initialChapter={tutorialChapter}
                  jumpNonce={tutorialJumpNonce}
                  onChapterChange={setTutorialChapter}
                  onToggleReadSection={handleToggleReadTutorialSection}
                  onRunCode={(title, code, stdin) =>
                    setSandboxState({ open: true, title: `教案实跑：${title}`, code, stdin })
                  }
                  onJumpChapterQuiz={(chapter) => {
                    setQuizPreset({ chapter, status: 'all', nonce: Date.now() });
                    navigatePython('quiz');
                  }}
                  onJumpFlashcards={() => navigatePython('flashcards')}
                  onOpenInIde={(code, stdin, title) => {
                    setIdePayload({ nonce: Date.now(), title, filename: 'lesson_practice.py', code, stdin });
                    navigatePython('ide');
                  }}
                  onClipToNotes={handleClipToNotes}
                />
              )}

              {subject === 'python' && activeTab === 'homework' && (
                <HomeworkPackView
                  onRunCode={(title, code, stdin) =>
                    setSandboxState({ open: true, title, code, stdin })
                  }
                  onOpenInIde={(code, stdin, title) => {
                    setIdePayload({ nonce: Date.now(), title, filename: 'homework.py', code, stdin });
                    navigatePython('ide');
                  }}
                />
              )}

              {subject === 'python' && activeTab === 'quiz' && (
                <QuizView
                  progress={progress}
                  preset={quizPreset}
                  onAnswer={handleAnswer}
                  onToggleBookmark={handleToggleBookmark}
                  onSaveNote={handleSaveNote}
                  onRemoveMistake={handleRemoveMistake}
                />
              )}

              {subject === 'python' && activeTab === 'exam' && (
                <MockExamView
                  examHistory={progress.examHistory}
                  onCompleteExam={(rec) =>
                    handleCompleteExam(
                      { id: `exam-${Date.now()}`, timestamp: Date.now(), ...rec },
                      []
                    )
                  }
                />
              )}

              {subject === 'python' && activeTab === 'labs' && (
                <CodingLabView
                  progress={progress}
                  initialLabId={labJumpId}
                  onMarkSolved={handleMarkLabSolved}
                  onSaveDraft={(id, code) =>
                    setProgress((p) => ({ ...p, labDrafts: { ...p.labDrafts, [id]: code } }))
                  }
                  onSaveBlankDraft={(id, blanks) =>
                    setProgress((p) => ({
                      ...p,
                      labBlankDrafts: { ...p.labBlankDrafts, [id]: blanks },
                    }))
                  }
                  onOpenInIde={(payload) => {
                    setIdePayload({ ...payload, nonce: Date.now() });
                    navigatePython('ide');
                  }}
                />
              )}

              {subject === 'python' && activeTab === 'ide' && (
                <PythonIdeView externalPayload={idePayload} appDarkMode={darkMode} />
              )}

              {subject === 'python' && activeTab === 'knowledge' && (
                <KnowledgeHubView
                  progress={progress}
                  initialChapter={knowledgeJump.chapter}
                  initialSubTab={knowledgeJump.subTab}
                  onToggleMastered={handleToggleKnowledgeMastered}
                  onRunSnippet={(title, code, stdin) =>
                    setSandboxState({ open: true, title: `试跑示例：${title}`, code, stdin })
                  }
                  onJumpLab={(labId) => {
                    setLabJumpId(labId);
                    navigatePython('labs');
                  }}
                  onClipToNotes={handleClipToNotes}
                />
              )}

              {subject === 'python' && activeTab === 'flashcards' && (
                <FlashcardsView progress={progress} onRateCard={handleRateFlashcard} />
              )}

              {subject === 'python' && activeTab === 'mistakes' && (
                <MistakeBookView
                  progress={progress}
                  onStartMistakeQuiz={() => {
                    setQuizPreset({ chapter: 'all', status: 'mistakes', nonce: Date.now() });
                    navigatePython('quiz');
                  }}
                  onJumpQuestion={(id) => {
                    setQuizPreset({ chapter: 'all', status: 'all', jumpQuestionId: id, nonce: Date.now() });
                    navigatePython('quiz');
                  }}
                  onRemoveMistake={handleRemoveMistake}
                  onToggleBookmark={handleToggleBookmark}
                  onImportProgress={(data) => setProgress(data)}
                  onResetProgress={() => setProgress(createInitialProgress())}
                />
              )}
            </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Global Search Palette */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onJumpMcq={(questionId) => {
          setQuizPreset({ chapter: 'all', status: 'all', jumpQuestionId: questionId, nonce: Date.now() });
          navigatePython('quiz');
        }}
        onJumpKnowledge={(chapter, showPitfalls) => {
          setKnowledgeJump({
            chapter: chapter ?? 'all',
            subTab: showPitfalls ? 'pitfalls' : 'notes',
          });
          navigatePython('knowledge');
        }}
        onJumpLab={(labId) => {
          setLabJumpId(labId);
          navigatePython('labs');
        }}
        onJumpTutorial={(chapter) => {
          jumpToTutorialChapter(chapter);
        }}
      />

      {/* Cloud Account & Sync Modal */}
      <AuthModal
        open={authModalOpen}
        user={authUser}
        quota={driveQuota}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onLogoutSuccess={handleLogoutSuccess}
        onManualSync={handleManualSync}
        onOpenAdmin={() => {
          setSubject('admin');
          soundEngine.click();
        }}
      />

      {/* Global Clip-to-Notes Toast */}
      <AnimatePresence>
        {clipToast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-5 right-5 z-50 rounded-2xl border border-amber-500/35 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-2xl px-4 py-3 flex items-center gap-3 max-w-md"
          >
            <NotebookPen className="w-4 h-4 text-amber-400 dark:text-amber-600 shrink-0" />
            <div className="min-w-0 text-xs">
              <div className="font-bold truncate">已摘录「{clipToast.title}」</div>
              <div className="text-[11px] opacity-75">已自动排版为 Notion 笔记块</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setNotesState((prev) => ({ ...prev, activePageId: clipToast.pageId }));
                setSubject('notes');
                setClipToast(null);
                soundEngine.click();
              }}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              去查看 ↗
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Python Runner Drawer */}
      <QuickPythonDrawer
        open={sandboxState.open}
        title={sandboxState.title}
        initialCode={sandboxState.code}
        initialStdin={sandboxState.stdin}
        onClose={() => setSandboxState((s) => ({ ...s, open: false }))}
        onOpenInIde={(code, stdin, title) => {
          setIdePayload({ nonce: Date.now(), title, filename: 'demo.py', code, stdin });
          navigatePython('ide');
        }}
      />
    </div>
    </MotionConfig>
  );
}
