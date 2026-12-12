import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileDown,
  FilePlus2,
  Folder,
  FolderOpen,
  ListTree,
  NotebookPen,
  Palette,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { KNOWLEDGE_POINTS, PITFALL_VAULT } from '../data/knowledgeData';
import type { NoteClipPayload, NoteCoverTone, NotePage, NotesStoreState, NoteSubject } from '../types/notes';
import type { ChapterTutorial } from '../types/tutorial';
import {
  buildCheatsheetClip,
  buildExampleClip,
  buildKnowledgePointClip,
  buildPitfallClip,
  buildSectionClip,
} from '../utils/noteClippers';
import {
  applyClipToNotes,
  countNoteChars,
  createBlock,
  createEmptyNotePage,
  makeId,
  NOTE_SUBJECT_META,
  noteToMarkdown,
  parseTextToBlocks,
} from '../utils/notesStorage';
import { soundEngine } from '../utils/sound';
import { NoteBlockEditor } from './NoteBlockEditor';

const EMOJI_CHOICES = ['📝', '📘', '🐍', '💡', '⚡', '🧠', '🎯', '📌', '🔥', '📚', '✨', '🚨', '📙', '🧩'];

const COVER_STYLES: Record<NoteCoverTone, { label: string; className: string }> = {
  none: { label: '无封面', className: '' },
  amber: {
    label: '暖琥珀',
    className:
      'bg-gradient-to-r from-amber-500/20 via-orange-400/15 to-yellow-500/15 dark:from-amber-500/20 dark:via-amber-400/10 dark:to-zinc-900',
  },
  emerald: {
    label: '翡翠绿',
    className:
      'bg-gradient-to-r from-emerald-500/20 via-teal-400/15 to-cyan-500/15 dark:from-emerald-500/20 dark:via-teal-500/10 dark:to-zinc-900',
  },
  sky: {
    label: '晴空蓝',
    className:
      'bg-gradient-to-r from-sky-500/20 via-blue-400/15 to-indigo-500/15 dark:from-sky-500/20 dark:via-blue-500/10 dark:to-zinc-900',
  },
  violet: {
    label: '丁香紫',
    className:
      'bg-gradient-to-r from-violet-500/20 via-purple-400/15 to-fuchsia-500/15 dark:from-violet-500/20 dark:via-purple-500/10 dark:to-zinc-900',
  },
  rose: {
    label: '玫瑰红',
    className:
      'bg-gradient-to-r from-rose-500/20 via-pink-400/15 to-amber-500/12 dark:from-rose-500/20 dark:via-pink-500/10 dark:to-zinc-900',
  },
};

const QUICK_TAGS = ['高频考点', '易错点', '必背模板', '考前冲刺', '典型例题', '语法速查'];

type ClipSourceTab = 'sections' | 'examples' | 'cheatsheets' | 'knowledge' | 'pitfalls';

export function NotesWorkspaceView({
  state,
  onStateChange,
  tutorials,
  onRunCode,
}: {
  state: NotesStoreState;
  onStateChange: (next: NotesStoreState) => void;
  tutorials: ChapterTutorial[];
  onRunCode: (title: string, code: string, stdin?: string) => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [readMode, setReadMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<NoteSubject | 'all'>('all');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [copiedMd, setCopiedMd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteTitle, setPasteTitle] = useState('');

  const [clipModalOpen, setClipModalOpen] = useState(false);
  const [clipTab, setClipTab] = useState<ClipSourceTab>('sections');
  const [clipQuery, setClipQuery] = useState('');
  const [clipChapter, setClipChapter] = useState<number | 'all'>('all');

  const importInputRef = useRef<HTMLInputElement>(null);

  const activePage = useMemo(
    () => state.pages.find((p) => p.id === state.activePageId) ?? state.pages[0] ?? null,
    [state.pages, state.activePageId],
  );

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }

  function updatePage(pageId: string, patch: Partial<NotePage>) {
    onStateChange({
      ...state,
      pages: state.pages.map((p) =>
        p.id === pageId ? { ...p, ...patch, updatedAt: Date.now() } : p,
      ),
    });
  }

  function handleCreatePage(defaults: Partial<NotePage> = {}) {
    const newPage = createEmptyNotePage({
      subject: subjectFilter === 'all' ? 'python' : subjectFilter,
      folder: activePage?.folder && activePage.folder !== '快速上手' ? activePage.folder : '未分类',
      ...defaults,
    });
    onStateChange({
      pages: [newPage, ...state.pages],
      activePageId: newPage.id,
    });
    setReadMode(false);
    soundEngine.click();
  }

  function handleDuplicatePage(page: NotePage) {
    const now = Date.now();
    const copy: NotePage = {
      ...page,
      id: makeId('note'),
      title: `${page.title}（副本）`,
      pinned: false,
      blocks: page.blocks.map((b) => ({ ...b, id: makeId('blk') })),
      createdAt: now,
      updatedAt: now,
    };
    onStateChange({
      pages: [copy, ...state.pages],
      activePageId: copy.id,
    });
    soundEngine.click();
    showToast('已复制笔记副本');
  }

  function handleDeletePage(pageId: string) {
    const remaining = state.pages.filter((p) => p.id !== pageId);
    if (remaining.length === 0) {
      const fresh = createEmptyNotePage();
      onStateChange({ pages: [fresh], activePageId: fresh.id });
    } else {
      const nextActive =
        state.activePageId === pageId ? remaining[0].id : state.activePageId;
      onStateChange({ pages: remaining, activePageId: nextActive });
    }
    soundEngine.click();
    showToast('已删除该笔记');
  }

  function handleApplyClip(clip: NoteClipPayload, mode: 'append' | 'new') {
    const targetId = mode === 'append' && activePage ? activePage.id : 'new';
    const { nextState, targetPage, created } = applyClipToNotes(state, clip, targetId);
    onStateChange(nextState);
    soundEngine.click();
    showToast(
      created
        ? `已新建笔记「${targetPage.title}」`
        : `已追加到「${targetPage.title}」`,
    );
  }

  // Smart paste preview
  const parsedPastePreview = useMemo(() => parseTextToBlocks(pasteText), [pasteText]);

  function handleConfirmSmartPaste(mode: 'append' | 'new') {
    if (parsedPastePreview.length === 0) return;
    if (mode === 'new') {
      const inferredTitle =
        pasteTitle.trim() ||
        parsedPastePreview.find((b) => b.content.trim())?.content.trim().slice(0, 28) ||
        '粘贴整理的笔记';
      const newPage = createEmptyNotePage({
        title: inferredTitle,
        subject: activePage?.subject ?? 'python',
        folder: activePage?.folder && activePage.folder !== '快速上手' ? activePage.folder : '粘贴整理',
        blocks: parsedPastePreview,
      });
      onStateChange({
        pages: [newPage, ...state.pages],
        activePageId: newPage.id,
      });
      showToast(`已智能整理为新笔记「${newPage.title}」`);
    } else if (activePage) {
      const baseBlocks =
        activePage.blocks.length === 1 &&
        activePage.blocks[0].type === 'paragraph' &&
        !activePage.blocks[0].content.trim()
          ? []
          : activePage.blocks;
      updatePage(activePage.id, {
        blocks: [...baseBlocks, ...parsedPastePreview],
      });
      showToast(`已智能解析并插入 ${parsedPastePreview.length} 个块`);
    }
    setPasteText('');
    setPasteTitle('');
    setPasteModalOpen(false);
    setReadMode(false);
    soundEngine.click();
  }

  // Export Markdown / JSON & Import
  function handleDownloadMarkdown() {
    if (!activePage) return;
    const md = noteToMarkdown(activePage);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePage.title.replace(/[\\/:*?"<>|]/g, '_') || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    soundEngine.click();
    showToast('已导出 Markdown 文件 (.md)');
  }

  async function handleCopyMarkdown() {
    if (!activePage) return;
    const md = noteToMarkdown(activePage);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const area = document.createElement('textarea');
      area.value = md;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopiedMd(true);
    soundEngine.click();
    window.setTimeout(() => setCopiedMd(false), 1600);
  }

  function handleExportAllJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studypulse-notes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    soundEngine.click();
    showToast(`已导出全部 ${state.pages.length} 篇笔记备份`);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text) as Partial<NotesStoreState>;
          if (Array.isArray(parsed.pages) && parsed.pages.length > 0) {
            const existingIds = new Set(state.pages.map((p) => p.id));
            const merged = [...state.pages];
            let added = 0;
            for (const p of parsed.pages) {
              if (!p?.id || !Array.isArray(p.blocks)) continue;
              if (existingIds.has(p.id)) {
                merged.unshift({ ...p, id: makeId('note'), title: `${p.title}（导入）` });
              } else {
                merged.unshift(p);
              }
              added += 1;
            }
            onStateChange({ pages: merged, activePageId: merged[0]?.id ?? state.activePageId });
            showToast(`已导入 ${added} 篇 JSON 备份笔记`);
          }
        } catch {
          showToast('JSON 备份格式无效');
        }
      } else {
        // Markdown / text import -> smart parse!
        const blocks = parseTextToBlocks(text);
        const title = file.name.replace(/\.(md|markdown|txt)$/i, '');
        const page = createEmptyNotePage({
          title,
          folder: '外部导入',
          blocks: blocks.length > 0 ? blocks : [createBlock('paragraph', text)],
        });
        onStateChange({ pages: [page, ...state.pages], activePageId: page.id });
        showToast(`已导入 Markdown 笔记「${title}」`);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  // Existing folders list for suggestions
  const allFolders = useMemo(() => {
    const set = new Set<string>(['未分类', '考前速查', '易错避坑集', '四六级写作']);
    for (const p of state.pages) {
      if (p.folder?.trim()) set.add(p.folder.trim());
    }
    return [...set];
  }, [state.pages]);

  // Filtered sidebar pages
  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.pages
      .filter((p) => {
        if (subjectFilter !== 'all' && p.subject !== subjectFilter) return false;
        if (!q) return true;
        if (p.title.toLowerCase().includes(q)) return true;
        if (p.folder.toLowerCase().includes(q)) return true;
        if (p.tags.some((t) => t.toLowerCase().includes(q))) return true;
        return p.blocks.some(
          (b) =>
            b.content.toLowerCase().includes(q) ||
            (b.details?.toLowerCase().includes(q) ?? false),
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [state.pages, searchQuery, subjectFilter]);

  const pinnedPages = useMemo(() => filteredPages.filter((p) => p.pinned), [filteredPages]);

  const folderGroups = useMemo(() => {
    const map = new Map<string, NotePage[]>();
    for (const p of filteredPages) {
      const key = p.folder?.trim() || '未分类';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'));
  }, [filteredPages]);

  // Current page headings for right Outline ToC
  const headings = useMemo(() => {
    if (!activePage) return [];
    return activePage.blocks.filter(
      (b) => (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') && b.content.trim(),
    );
  }, [activePage]);

  const todoStats = useMemo(() => {
    if (!activePage) return { done: 0, total: 0 };
    const todos = activePage.blocks.filter((b) => b.type === 'todo');
    return {
      done: todos.filter((b) => b.checked).length,
      total: todos.length,
    };
  }, [activePage]);

  // Clip modal items
  const clipResults = useMemo(() => {
    const q = clipQuery.trim().toLowerCase();
    const list: Array<{
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      clip: NoteClipPayload;
    }> = [];

    if (clipTab === 'sections') {
      for (const ch of tutorials) {
        if (clipChapter !== 'all' && ch.chapter !== clipChapter) continue;
        ch.sections.forEach((sec, idx) => {
          const clean = sec.title.replace(/^\d+[.、\s]+/, '');
          if (
            q &&
            !clean.toLowerCase().includes(q) &&
            !sec.concept.toLowerCase().includes(q) &&
            !ch.title.toLowerCase().includes(q)
          ) {
            return;
          }
          list.push({
            id: `sec-${ch.chapter}-${sec.id}`,
            title: `${String(idx + 1).padStart(2, '0')} · ${clean}`,
            subtitle: sec.concept.replace(/\s+/g, ' ').slice(0, 72),
            badge: `第 ${ch.chapter} 章`,
            clip: buildSectionClip(ch, sec, idx),
          });
        });
      }
    } else if (clipTab === 'examples') {
      for (const ch of tutorials) {
        if (clipChapter !== 'all' && ch.chapter !== clipChapter) continue;
        ch.workedExamples.forEach((ex, idx) => {
          if (
            q &&
            !ex.title.toLowerCase().includes(q) &&
            !ex.problemStatement.toLowerCase().includes(q)
          ) {
            return;
          }
          list.push({
            id: `ex-${ch.chapter}-${ex.id}`,
            title: `例题 ${idx + 1} · ${ex.title}`,
            subtitle: ex.problemStatement.replace(/\s+/g, ' ').slice(0, 72),
            badge: `第 ${ch.chapter} 章 · ${ex.difficulty}`,
            clip: buildExampleClip(ch, ex, idx),
          });
        });
      }
    } else if (clipTab === 'cheatsheets') {
      for (const ch of tutorials) {
        if (clipChapter !== 'all' && ch.chapter !== clipChapter) continue;
        if (!ch.summaryCheatsheet.length) continue;
        if (q && !ch.title.toLowerCase().includes(q)) continue;
        list.push({
          id: `cs-${ch.chapter}`,
          title: `第 ${ch.chapter} 章 · 考前速查小抄（${ch.summaryCheatsheet.length} 条模板）`,
          subtitle: ch.summaryCheatsheet
            .slice(0, 4)
            .map((x) => x.label)
            .join(' · '),
          badge: `第 ${ch.chapter} 章`,
          clip: buildCheatsheetClip(ch),
        });
      }
    } else if (clipTab === 'knowledge') {
      for (const kp of KNOWLEDGE_POINTS) {
        if (clipChapter !== 'all' && kp.chapter !== clipChapter) continue;
        if (
          q &&
          !kp.title.toLowerCase().includes(q) &&
          !kp.summary.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({
          id: `kp-${kp.id}`,
          title: kp.title,
          subtitle: kp.summary,
          badge: `第 ${kp.chapter} 章`,
          clip: buildKnowledgePointClip(kp),
        });
      }
    } else if (clipTab === 'pitfalls') {
      for (const pf of PITFALL_VAULT) {
        if (clipChapter !== 'all' && pf.chapter !== clipChapter) continue;
        if (q && !pf.title.toLowerCase().includes(q) && !pf.lesson.toLowerCase().includes(q)) {
          continue;
        }
        list.push({
          id: `pf-${pf.id}`,
          title: pf.title,
          subtitle: pf.lesson,
          badge: pf.category,
          clip: buildPitfallClip(pf),
        });
      }
    }
    return list;
  }, [clipTab, clipQuery, clipChapter, tutorials]);

  function addTagToActive(rawTag: string) {
    if (!activePage) return;
    const clean = rawTag.trim().replace(/^#/, '');
    if (!clean) return;
    if (!activePage.tags.includes(clean)) {
      updatePage(activePage.id, { tags: [...activePage.tags, clean] });
    }
    setTagDraft('');
    soundEngine.click();
  }

  return (
    <div className="relative h-[calc(100vh-5.5rem)] min-h-[620px] flex rounded-3xl overflow-hidden border border-zinc-200/85 dark:border-white/[0.08] glass-panel-strong shadow-lg shadow-zinc-950/[0.035] dark:shadow-2xl">
      {/* Subtle Toast Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-18 right-6 z-50 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold shadow-xl flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= LEFT: NOTION-STYLE PAGE TREE SIDEBAR ================= */}
      {sidebarOpen && (
        <aside className="w-[264px] shrink-0 border-r border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/75 dark:bg-[#111115]/90 flex flex-col">
          {/* Quick Actions */}
          <div className="p-3 border-b border-zinc-200/75 dark:border-white/[0.07] space-y-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCreatePage()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold shadow-sm cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> 新建笔记
              </button>
              <button
                type="button"
                onClick={() => {
                  setClipModalOpen(true);
                  soundEngine.click();
                }}
                title="从站内教案、例题、考点库一键摘录"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-amber-500/14 hover:bg-amber-500/22 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer transition-colors"
              >
                <BookMarked className="w-3.5 h-3.5" />
                <span>摘录</span>
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索笔记、标签或内容..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200/90 dark:border-white/[0.08] text-xs outline-none focus:border-amber-500/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Subject Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {(['all', 'python', 'cet4', 'cet6', 'general'] as const).map((sub) => {
                const active = subjectFilter === sub;
                const label = sub === 'all' ? '全部' : NOTE_SUBJECT_META[sub].shortLabel;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubjectFilter(sub)}
                    className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                        : 'bg-zinc-900/[0.05] dark:bg-white/[0.05] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Pinned + Folder Tree */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {pinnedPages.length > 0 && (
              <div className="space-y-0.5">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <Pin className="w-3 h-3" /> 置顶收藏
                </div>
                {pinnedPages.map((p) => {
                  const isAct = p.id === activePage?.id;
                  return (
                    <button
                      key={`pin-${p.id}`}
                      type="button"
                      onClick={() => {
                        onStateChange({ ...state, activePageId: p.id });
                        soundEngine.click();
                      }}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                        isAct
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-bold shadow-sm'
                          : 'hover:bg-zinc-500/10 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span className="text-sm shrink-0">{p.icon}</span>
                      <span className="truncate flex-1">{p.title || '无标题笔记'}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Folder Groups */}
            {folderGroups.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-zinc-400 space-y-2">
                <p>没有匹配的笔记</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSubjectFilter('all');
                  }}
                  className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  清空筛选条件
                </button>
              </div>
            ) : (
              folderGroups.map(([folderName, pages]) => {
                const isClosed = Boolean(collapsedFolders[folderName]);
                return (
                  <div key={folderName} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedFolders((prev) => ({
                          ...prev,
                          [folderName]: !prev[folderName],
                        }))
                      }
                      className="w-full flex items-center justify-between px-2 py-1 rounded-lg text-[11px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isClosed ? (
                          <ChevronRight className="w-3 h-3 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3 h-3 shrink-0" />
                        )}
                        {isClosed ? (
                          <Folder className="w-3.5 h-3.5 text-amber-500/80 shrink-0" />
                        ) : (
                          <FolderOpen className="w-3.5 h-3.5 text-amber-500/80 shrink-0" />
                        )}
                        <span className="truncate">{folderName}</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">{pages.length}</span>
                    </button>

                    {!isClosed && (
                      <div className="space-y-0.5 pl-1.5">
                        {pages.map((p) => {
                          const isAct = p.id === activePage?.id;
                          const subMeta = NOTE_SUBJECT_META[p.subject];
                          return (
                            <div
                              key={p.id}
                              className={`group flex items-center gap-1 rounded-xl pr-1 transition-colors ${
                                isAct
                                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                                  : 'hover:bg-zinc-500/10 text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onStateChange({ ...state, activePageId: p.id });
                                  soundEngine.click();
                                }}
                                className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left text-xs cursor-pointer"
                              >
                                <span className="text-sm shrink-0">{p.icon}</span>
                                <span className="min-w-0 flex-1">
                                  <span className={`block truncate ${isAct ? 'font-bold' : 'font-medium'}`}>
                                    {p.title || '无标题笔记'}
                                  </span>
                                </span>
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${subMeta.dotClass}`}
                                  title={subMeta.label}
                                />
                              </button>
                              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDuplicatePage(p);
                                  }}
                                  title="复制"
                                  className={`p-1 rounded-md cursor-pointer ${
                                    isAct
                                      ? 'hover:bg-white/15 dark:hover:bg-black/15'
                                      : 'hover:bg-zinc-500/15 text-zinc-500'
                                  }`}
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePage(p.id);
                                  }}
                                  title="删除"
                                  className={`p-1 rounded-md cursor-pointer ${
                                    isAct
                                      ? 'hover:bg-rose-500/30'
                                      : 'hover:bg-rose-500/15 text-rose-500'
                                  }`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Sidebar Footer: Backup / Import */}
          <div className="p-2.5 border-t border-zinc-200/75 dark:border-white/[0.07] flex items-center justify-between gap-1 text-[11px] shrink-0">
            <span className="font-mono text-zinc-400 px-1">共 {state.pages.length} 篇</span>
            <div className="flex items-center gap-1">
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.md,.markdown,.txt"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                title="导入 .md Markdown 或 .json 备份"
              >
                <Upload className="w-3 h-3" /> 导入
              </button>
              <button
                type="button"
                onClick={handleExportAllJson}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                title="导出全部笔记 JSON 备份"
              >
                <Download className="w-3 h-3" /> 备份
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* ================= CENTER: NOTION DOCUMENT CANVAS ================= */}
      <div className="flex-1 min-w-0 flex flex-col bg-white/85 dark:bg-[#141418]/90">
        {/* Top Utility Bar */}
        <header className="h-12 px-3 sm:px-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0 bg-zinc-50/60 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-500 dark:text-zinc-400 cursor-pointer shrink-0"
              title={sidebarOpen ? '收起笔记目录' : '展开笔记目录'}
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            {activePage && (
              <div className="flex items-center gap-1.5 text-xs min-w-0">
                <span className="hidden lg:inline text-zinc-400 truncate max-w-[130px] shrink-0">
                  {activePage.folder || '未分类'}
                </span>
                <span className="hidden lg:inline text-zinc-400 shrink-0">/</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-100 truncate">
                  {activePage.icon} {activePage.title || '无标题笔记'}
                </span>
                <span className="hidden 2xl:inline whitespace-nowrap shrink-0 text-[10.5px] font-mono text-zinc-400 ml-1">
                  · {countNoteChars(activePage)} 字 · 已自动保存
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setClipModalOpen(true);
                soundEngine.click();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">从站内摘录</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPasteModalOpen(true);
                soundEngine.click();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">智能粘贴</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReadMode((v) => !v);
                soundEngine.click();
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                readMode
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-transparent'
                  : 'bg-zinc-500/[0.08] hover:bg-zinc-500/15 border-transparent text-zinc-600 dark:text-zinc-300'
              }`}
              title={readMode ? '切回编辑模式' : '切换纯净复习阅读模式'}
            >
              {readMode ? <Pencil className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{readMode ? '编辑' : '阅读'}</span>
            </button>

            {activePage && (
              <>
                <button
                  type="button"
                  onClick={() => updatePage(activePage.id, { pinned: !activePage.pinned })}
                  title={activePage.pinned ? '取消置顶' : '置顶此笔记'}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    activePage.pinned
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      : 'hover:bg-zinc-500/12 text-zinc-500'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyMarkdown()}
                  title="复制为 Markdown（可直接粘贴进 Notion / Obsidian）"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                >
                  {copiedMd ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  title="导出 .md 文件"
                  className="p-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setOutlineOpen((v) => !v)}
              title={outlineOpen ? '隐藏页面大纲' : '显示页面大纲'}
              className={`hidden xl:inline-flex p-1.5 rounded-lg cursor-pointer transition-colors ${
                outlineOpen
                  ? 'bg-zinc-900/[0.08] dark:bg-white/[0.09] text-zinc-800 dark:text-zinc-100'
                  : 'hover:bg-zinc-500/12 text-zinc-500'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Document Scroll Canvas */}
        {activePage ? (
          <div className="flex-1 min-h-0 overflow-y-auto">
            {/* Optional Notion Soft Cover */}
            {activePage.coverTone !== 'none' && (
              <div
                className={`h-24 sm:h-28 relative group ${COVER_STYLES[activePage.coverTone].className}`}
              >
                {!readMode && (
                  <div className="absolute right-4 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCoverPickerOpen((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-white/85 dark:bg-zinc-900/85 backdrop-blur text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/10 cursor-pointer"
                    >
                      更换封面
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePage(activePage.id, { coverTone: 'none' })}
                      className="px-2.5 py-1 rounded-lg bg-white/85 dark:bg-zinc-900/85 backdrop-blur text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/10 cursor-pointer"
                    >
                      隐藏
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="max-w-[820px] mx-auto px-5 sm:px-10 py-6 sm:py-8 space-y-5">
              {/* Notion Page Header: Icon + Cover Toggle + Giant Editorial Title */}
              <div className="space-y-3">
                {!readMode && (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setIconPickerOpen((v) => !v);
                          setCoverPickerOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-zinc-500/12 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <span>{activePage.icon}</span> 换图标
                      </button>
                      {iconPickerOpen && (
                        <div className="absolute left-0 top-full mt-1 z-30 p-2 rounded-2xl border border-zinc-200 dark:border-white/[0.12] bg-[#fcfbf8] dark:bg-[#17171c] shadow-2xl grid grid-cols-7 gap-1 w-56">
                          {EMOJI_CHOICES.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                updatePage(activePage.id, { icon: em });
                                setIconPickerOpen(false);
                                soundEngine.click();
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-zinc-500/15 flex items-center justify-center text-base cursor-pointer"
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setCoverPickerOpen((v) => !v);
                          setIconPickerOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-zinc-500/12 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <Palette className="w-3 h-3" />
                        {activePage.coverTone === 'none' ? '添加封面' : '封面配色'}
                      </button>
                      {coverPickerOpen && (
                        <div className="absolute left-0 top-full mt-1 z-30 p-2 rounded-2xl border border-zinc-200 dark:border-white/[0.12] bg-[#fcfbf8] dark:bg-[#17171c] shadow-2xl flex flex-wrap gap-1.5 w-52">
                          {(Object.keys(COVER_STYLES) as NoteCoverTone[]).map((tone) => (
                            <button
                              key={tone}
                              type="button"
                              onClick={() => {
                                updatePage(activePage.id, { coverTone: tone });
                                setCoverPickerOpen(false);
                                soundEngine.click();
                              }}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                activePage.coverTone === tone
                                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'border-zinc-500/15 hover:bg-zinc-500/10 text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              {COVER_STYLES[tone].label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Title Row */}
                <div className="flex items-start gap-3">
                  <span className="text-3xl sm:text-4xl leading-none select-none mt-0.5">
                    {activePage.icon}
                  </span>
                  {readMode ? (
                    <h1 className="font-editorial text-3xl sm:text-[34px] leading-tight text-zinc-900 dark:text-zinc-100">
                      {activePage.title || '无标题笔记'}
                    </h1>
                  ) : (
                    <input
                      type="text"
                      value={activePage.title}
                      onChange={(e) => updatePage(activePage.id, { title: e.target.value })}
                      placeholder="输入笔记标题..."
                      className="flex-1 min-w-0 bg-transparent outline-none font-editorial text-3xl sm:text-[34px] leading-tight text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400/50"
                    />
                  )}
                </div>

                {/* Notion Compact Properties Table */}
                <div className="rounded-2xl bg-zinc-500/[0.04] border border-zinc-500/12 p-3 space-y-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Subject */}
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-zinc-400 shrink-0">学科</span>
                      {readMode ? (
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            NOTE_SUBJECT_META[activePage.subject].badgeClass
                          }`}
                        >
                          {NOTE_SUBJECT_META[activePage.subject].label}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {(['python', 'cet4', 'cet6', 'general'] as const).map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => updatePage(activePage.id, { subject: sub })}
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                                activePage.subject === sub
                                  ? NOTE_SUBJECT_META[sub].badgeClass
                                  : 'border-transparent bg-zinc-500/[0.06] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                              }`}
                            >
                              {NOTE_SUBJECT_META[sub].shortLabel}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Folder */}
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-zinc-400 shrink-0">文件夹</span>
                      {readMode ? (
                        <span className="font-medium text-zinc-700 dark:text-zinc-200">
                          {activePage.folder || '未分类'}
                        </span>
                      ) : (
                        <>
                          <input
                            type="text"
                            list="studypulse-note-folders"
                            value={activePage.folder}
                            onChange={(e) => updatePage(activePage.id, { folder: e.target.value })}
                            placeholder="如：第 4 章 循环结构"
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.08] text-xs outline-none focus:border-amber-500/50"
                          />
                          <datalist id="studypulse-note-folders">
                            {allFolders.map((f) => (
                              <option key={f} value={f} />
                            ))}
                          </datalist>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="w-12 text-zinc-400 shrink-0 inline-flex items-center gap-1">
                      <Tag className="w-3 h-3" /> 标签
                    </span>
                    {activePage.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-semibold"
                      >
                        #{tag}
                        {!readMode && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePage(activePage.id, {
                                tags: activePage.tags.filter((t) => t !== tag),
                              })
                            }
                            className="hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </span>
                    ))}
                    {!readMode && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addTagToActive(tagDraft);
                        }}
                        className="inline-flex items-center gap-1"
                      >
                        <input
                          type="text"
                          value={tagDraft}
                          onChange={(e) => setTagDraft(e.target.value)}
                          placeholder="+ 标签后回车"
                          className="w-24 px-2 py-0.5 rounded-md bg-white/70 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.08] text-[11px] outline-none focus:border-amber-500/50"
                        />
                      </form>
                    )}
                    {!readMode &&
                      QUICK_TAGS.filter((t) => !activePage.tags.includes(t))
                        .slice(0, 3)
                        .map((qt) => (
                          <button
                            key={qt}
                            type="button"
                            onClick={() => addTagToActive(qt)}
                            className="px-1.5 py-0.5 rounded-md bg-zinc-500/[0.07] hover:bg-zinc-500/15 text-[10px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            +{qt}
                          </button>
                        ))}
                  </div>

                  {activePage.sourceRef && (
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 pt-0.5">
                      <span className="w-12 text-zinc-400 shrink-0">来源</span>
                      <span className="truncate">{activePage.sourceRef}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Block Canvas */}
              <div className="pb-20">
                <NoteBlockEditor
                  blocks={activePage.blocks}
                  readOnly={readMode}
                  onChange={(nextBlocks) => updatePage(activePage.id, { blocks: nextBlocks })}
                  onRunCode={(title, code) => onRunCode(title, code)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <NotebookPen className="w-10 h-10 opacity-40" />
            <p className="text-sm">还没有笔记，点击左上角新建一篇吧</p>
          </div>
        )}
      </div>

      {/* ================= RIGHT: FLOATING PAGE OUTLINE ================= */}
      {outlineOpen && activePage && (
        <aside className="hidden xl:flex flex-col w-[220px] shrink-0 border-l border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/50 dark:bg-[#111115]/70 p-3.5 space-y-4 overflow-y-auto">
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <ListTree className="w-3.5 h-3.5" /> 本页大纲
            </div>
            {headings.length === 0 ? (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                在正文中输入 <code className="font-mono">## 标题</code> 即可自动生成可跳转目录。
              </p>
            ) : (
              <nav className="space-y-1">
                {headings.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(`note-blk-${h.id}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`w-full text-left truncate py-1 px-2 rounded-lg hover:bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer ${
                      h.type === 'h1'
                        ? 'text-xs font-bold'
                        : h.type === 'h2'
                          ? 'text-[11.5px] font-medium pl-3'
                          : 'text-[11px] text-zinc-500 pl-5'
                    }`}
                  >
                    {h.content}
                  </button>
                ))}
              </nav>
            )}
          </div>

          {todoStats.total > 0 && (
            <div className="pt-3 border-t border-zinc-500/12 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-zinc-500">待办进度</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {todoStats.done}/{todoStats.total}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.round((todoStats.done / todoStats.total) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-zinc-500/12 space-y-1.5 text-[11px] text-zinc-500">
            <div className="flex items-center justify-between text-[10.5px] font-mono text-zinc-400 pb-1">
              <span>{countNoteChars(activePage)} 字</span>
              <span className="text-emerald-600 dark:text-emerald-400">● 已自动保存</span>
            </div>
            <div className="font-bold text-zinc-400 uppercase tracking-wider text-[10px]">
              效率小提示
            </div>
            <p className="leading-relaxed">
              • 行首输 <code className="font-mono">/</code> 呼出所有块类型
            </p>
            <p className="leading-relaxed">
              • 复制教案文本直接 <code className="font-mono">Ctrl+V</code> 自动识别标题、代码和易错框
            </p>
            <p className="leading-relaxed">
              • 拖动块左侧 <code className="font-mono">⋮⋮</code> 可自由重排顺序
            </p>
          </div>
        </aside>
      )}

      {/* ================= MODAL 1: SMART PASTE ORGANIZER ================= */}
      <AnimatePresence>
        {pasteModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPasteModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] shadow-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                    <ClipboardPaste className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="font-editorial text-lg">智能粘贴整理器</h2>
                    <p className="text-xs text-zinc-500">
                      粘贴网页教案、Markdown、Python 代码或英语段落，自动拆分为 Notion 结构块
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="可选：新建笔记时的标题（追加到当前页时可留空）"
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-amber-500/50"
              />

              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={10}
                autoFocus
                placeholder={
                  '在这里直接 Ctrl+V 粘贴任意内容，例如：\n## 哨兵循环\n易错：先判 x > 0 再判 0 会让 0 落入 else\nwhile True:\n    x = int(input())\n    if x == 0: break'
                }
                className="w-full rounded-2xl bg-zinc-50 dark:bg-[#0e0e12] border border-zinc-200 dark:border-white/[0.1] p-3.5 font-mono text-xs leading-6 outline-none focus:border-emerald-500/60 resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {parsedPastePreview.length > 0 ? (
                    <span>
                      已智能识别 <strong className="text-zinc-900 dark:text-zinc-100">{parsedPastePreview.length}</strong> 个块
                      （代码 {parsedPastePreview.filter((b) => b.type === 'code').length} · 重点框{' '}
                      {parsedPastePreview.filter((b) => b.type === 'callout').length} · 列表{' '}
                      {parsedPastePreview.filter((b) => b.type === 'bullet' || b.type === 'numbered' || b.type === 'todo').length}）
                    </span>
                  ) : (
                    <span>等待粘贴内容…</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={parsedPastePreview.length === 0 || !activePage}
                    onClick={() => handleConfirmSmartPaste('append')}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    追加到当前笔记
                  </button>
                  <button
                    type="button"
                    disabled={parsedPastePreview.length === 0}
                    onClick={() => handleConfirmSmartPaste('new')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" /> 建为新笔记
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= MODAL 2: IN-SITE LESSON / KNOWLEDGE CLIPPER ================= */}
      <AnimatePresence>
        {clipModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setClipModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-zinc-200/80 dark:border-white/[0.08] space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                      <BookMarked className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-editorial text-lg">从站内教案 & 考点库一键摘录</h2>
                      <p className="text-xs text-zinc-500">
                        无需手动复制粘贴，一键转换为带代码块与重点提示框的 Notion 笔记
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setClipModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Source Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'sections' as const, label: '教案小节' },
                      { id: 'examples' as const, label: '典型例题' },
                      { id: 'cheatsheets' as const, label: '考前速查小抄' },
                      { id: 'knowledge' as const, label: '考点速查精讲' },
                      { id: 'pitfalls' as const, label: '高危踩坑库' },
                    ]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setClipTab(t.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        clipTab === t.id
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : 'bg-zinc-500/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/15'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Filter Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={clipQuery}
                      onChange={(e) => setClipQuery(e.target.value)}
                      placeholder="按关键词搜索知识点（如：哨兵、切片、CSV、pandas...）"
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.09] text-xs outline-none focus:border-amber-500/50"
                    />
                  </div>
                  <select
                    aria-label="按章节筛选"
                    value={clipChapter}
                    onChange={(e) =>
                      setClipChapter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                    }
                    className="px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#1c1c22] border border-zinc-200 dark:border-white/[0.09] text-xs outline-none cursor-pointer"
                  >
                    <option value="all">全部章节</option>
                    {tutorials.map((ch) => (
                      <option key={ch.chapter} value={ch.chapter}>
                        第 {ch.chapter} 章 · {ch.title.replace(/^第\s*\d+\s*章[·\s：:]*/, '')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Scrollable Results */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {clipResults.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-400">
                    未找到匹配的站内知识点
                  </div>
                ) : (
                  clipResults.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.025] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold">
                            {item.badge}
                          </span>
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400 line-clamp-1">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {activePage && (
                          <button
                            type="button"
                            onClick={() => handleApplyClip(item.clip, 'append')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> 追加到本页
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleApplyClip(item.clip, 'new');
                            setClipModalOpen(false);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/14 hover:bg-amber-500/22 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                        >
                          <FileCode2 className="w-3 h-3" /> 建为新笔记
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
