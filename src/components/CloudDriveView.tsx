import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Eye,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  NotebookPen,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser, DriveFileMeta, DriveQuota, DriveSubject } from '../types/cloud';
import type { NoteClipPayload } from '../types/notes';
import {
  deleteDriveFile,
  DRIVE_SUBJECT_META,
  fetchDriveFiles,
  fetchDriveFileText,
  formatBytes,
  getDriveFileUrl,
  updateDriveFileMeta,
  uploadDriveFile,
} from '../utils/cloudApi';
import { parseTextToBlocks } from '../utils/notesStorage';
import { soundEngine } from '../utils/sound';

function fileIconInfo(ext: string) {
  if (ext === '.pdf') return { icon: FileText, color: 'text-rose-500 bg-rose-500/12' };
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext))
    return { icon: FileImage, color: 'text-sky-500 bg-sky-500/12' };
  if (['.py', '.md', '.markdown', '.txt', '.json'].includes(ext))
    return { icon: FileCode2, color: 'text-emerald-500 bg-emerald-500/12' };
  if (['.xls', '.xlsx', '.csv'].includes(ext))
    return { icon: FileSpreadsheet, color: 'text-teal-500 bg-teal-500/12' };
  if (['.zip', '.rar', '.7z'].includes(ext))
    return { icon: FileArchive, color: 'text-violet-500 bg-violet-500/12' };
  if (['.mp3', '.wav'].includes(ext))
    return { icon: FileAudio, color: 'text-amber-500 bg-amber-500/12' };
  return { icon: FileText, color: 'text-blue-500 bg-blue-500/12' };
}

export function CloudDriveView({
  user,
  quota,
  onQuotaChange,
  onOpenAuth,
  onClipToNotes,
}: {
  user: AuthUser | null;
  quota: DriveQuota;
  onQuotaChange: (q: DriveQuota) => void;
  onOpenAuth: () => void;
  onClipToNotes: (clip: NoteClipPayload) => void;
}) {
  const [files, setFiles] = useState<DriveFileMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [subjectFilter, setSubjectFilter] = useState<DriveSubject | 'all'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Upload target metadata
  const [uploadSubject, setUploadSubject] = useState<DriveSubject>('general');
  const [uploadFolder, setUploadFolder] = useState('默认资料');

  // Inline edit modal
  const [editingFile, setEditingFile] = useState<DriveFileMeta | null>(null);
  const [editName, setEditName] = useState('');
  const [editFolder, setEditFolder] = useState('');
  const [editSubject, setEditSubject] = useState<DriveSubject>('general');

  // Online preview modal
  const [previewFile, setPreviewFile] = useState<DriveFileMeta | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  }

  useEffect(() => {
    if (!user) {
      setFiles([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchDriveFiles()
      .then((res) => {
        if (cancelled) return;
        setFiles(res.files);
        onQuotaChange(res.quota);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '加载云盘失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  async function handleFilesUpload(fileList: FileList | File[]) {
    const arr = Array.from(fileList);
    if (!arr.length) return;
    setError(null);
    let successCount = 0;

    for (const f of arr) {
      if (f.size > quota.maxFileBytes) {
        setError(`「${f.name}」超过单文件上限 ${formatBytes(quota.maxFileBytes)}`);
        continue;
      }
      setUploading(`正在上传 ${f.name} (${formatBytes(f.size)})...`);
      try {
        const res = await uploadDriveFile(f, {
          folder: uploadFolder.trim() || '默认资料',
          subject: uploadSubject,
        });
        setFiles((prev) => [res.file, ...prev]);
        onQuotaChange(res.quota);
        successCount += 1;
      } catch (err) {
        setError(err instanceof Error ? err.message : `上传 ${f.name} 失败`);
      }
    }

    setUploading(null);
    if (successCount > 0) {
      soundEngine.correct(1);
      showToast(`已成功上传 ${successCount} 份学习资料`);
    }
  }

  async function handleDelete(file: DriveFileMeta) {
    setError(null);
    try {
      const nextQuota = await deleteDriveFile(file.id);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
      onQuotaChange(nextQuota);
      if (previewFile?.id === file.id) setPreviewFile(null);
      soundEngine.click();
      showToast(`已删除「${file.name}」`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFile) return;
    try {
      const updated = await updateDriveFileMeta({
        id: editingFile.id,
        name: editName.trim() || editingFile.name,
        folder: editFolder.trim() || '默认资料',
        subject: editSubject,
      });
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setEditingFile(null);
      soundEngine.click();
      showToast('已更新文件信息');
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function openPreview(file: DriveFileMeta) {
    setPreviewFile(file);
    setPreviewText(null);
    soundEngine.click();
    if (file.textExtractable) {
      setPreviewLoading(true);
      try {
        const res = await fetchDriveFileText(file.id);
        setPreviewText(res.text);
      } catch (err) {
        setPreviewText(`读取文本失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setPreviewLoading(false);
      }
    }
  }

  async function handleImportFileToNotes(file: DriveFileMeta) {
    try {
      const res = await fetchDriveFileText(file.id);
      const blocks = parseTextToBlocks(res.text);
      const noteSubject =
        file.subject === 'python' || file.subject === 'cet4' || file.subject === 'cet6'
          ? file.subject
          : 'general';
      onClipToNotes({
        title: file.name.replace(/\.[^.]+$/, ''),
        subject: noteSubject,
        folder: file.folder || '云盘导入',
        tags: ['云盘导入'],
        sourceRef: `学习资料云盘 · ${file.folder}/${file.name}`,
        icon: file.ext === '.py' ? '🐍' : '📄',
        blocks,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入笔记失败');
    }
  }

  const folders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of files) {
      const key = f.folder || '默认资料';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'));
  }, [files]);

  const folderSuggestions = useMemo(() => {
    const s = new Set(['默认资料', '线性代数试卷', 'Python 讲义', '四六级冲刺', '期末复习']);
    for (const [fn] of folders) s.add(fn);
    return [...s];
  }, [folders]);

  const visibleFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files
      .filter((f) => {
        if (subjectFilter !== 'all' && f.subject !== subjectFilter) return false;
        if (folderFilter !== 'all' && (f.folder || '默认资料') !== folderFilter) return false;
        if (q && !f.name.toLowerCase().includes(q) && !(f.folder || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name, 'zh-CN');
        if (sortBy === 'size') return b.size - a.size;
        return (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt);
      });
  }, [files, subjectFilter, folderFilter, searchQuery, sortBy]);

  const usedPct = Math.min(100, Math.round((quota.usedBytes / Math.max(1, quota.limitBytes)) * 100));

  // Logged-out landing card
  if (!user) {
    return (
      <div className="max-w-3xl mx-auto py-8">
        <div className="glass-panel-strong rounded-3xl p-8 sm:p-10 text-center space-y-6 border border-zinc-200/85 dark:border-white/[0.09] shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
            <Cloud className="w-8 h-8" />
          </div>
          <div className="space-y-2 max-w-xl mx-auto">
            <h1 className="font-editorial text-2xl sm:text-3xl">个人学习资料云盘</h1>
            <p className="font-prose-zh text-sm text-zinc-600 dark:text-zinc-300">
              把 PDF 讲义、线代/高数历年试卷、四六级模板和 Python 笔记代码统一存入云端。换电脑、去图书馆或用平板打开网页即可随时预览与下载，彻底告别资料散落与清缓存丢失。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
            <div className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-4 space-y-1">
              <div className="font-bold text-amber-600 dark:text-amber-300">150 MB 免费配额</div>
              <p className="text-zinc-500 leading-relaxed">
                每账号独享 150 MB 私有空间（单文件上限 20 MB，支持 PDF/Word/PPT/ZIP/图片/代码）
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-4 space-y-1">
              <div className="font-bold text-emerald-600 dark:text-emerald-300">在线预览 + 转笔记</div>
              <p className="text-zinc-500 leading-relaxed">
                PDF、图片与代码免下载在线看；.md / .txt / .py 资料可一键转成 Notion 结构化笔记
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-4 space-y-1">
              <div className="font-bold text-sky-600 dark:text-sky-300">全站云端同步</div>
              <p className="text-zinc-500 leading-relaxed">
                登录后自动合并本地 Notion 笔记、Python 错题与四六级 710 分成绩单，跨设备自动漫游
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-sm font-extrabold shadow-lg cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-400 dark:text-amber-600" />
            免费注册 / 登录开启云盘与云同步
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-10">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-18 right-6 z-50 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold shadow-xl flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 xl:grid-cols-[270px_minmax(0,1fr)] gap-5 items-start">
        {/* Left Quota & Folder Sidebar */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          {/* Storage Quota Card */}
          <div className="glass-panel-strong rounded-2xl p-4 space-y-3 border border-zinc-200/85 dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-amber-500" />
                {user.displayName} 的云盘
              </span>
              <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-300">
                {usedPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-500/15 overflow-hidden">
              <div
                className={`h-full transition-all ${usedPct >= 85 ? 'bg-rose-500' : 'bg-amber-500'}`}
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>{formatBytes(quota.usedBytes)}</span>
              <span>上限 {formatBytes(quota.limitBytes)}</span>
            </div>
            <div className="text-[10.5px] text-zinc-400">
              共 {quota.fileCount}/{quota.maxFiles} 个文件 · 单文件 ≤ {formatBytes(quota.maxFileBytes)}
            </div>
          </div>

          {/* Subject Filter */}
          <div className="glass-panel rounded-2xl p-3.5 space-y-2 border border-zinc-200/80 dark:border-white/[0.07]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-400 px-1">
              按学科筛选
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'python', 'cet4', 'cet6', 'math', 'general'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubjectFilter(sub)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    subjectFilter === sub
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'bg-zinc-500/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/15'
                  }`}
                >
                  {sub === 'all' ? '全部' : DRIVE_SUBJECT_META[sub].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Folder Tree */}
          <div className="glass-panel rounded-2xl p-3.5 space-y-1.5 border border-zinc-200/80 dark:border-white/[0.07]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-400 px-1 pb-1">
              资料文件夹
            </div>
            <button
              type="button"
              onClick={() => setFolderFilter('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                folderFilter === 'all'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                  : 'hover:bg-zinc-500/10 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Folder className="w-3.5 h-3.5" /> 全部资料
              </span>
              <span className="font-mono text-[10px] opacity-75">{files.length}</span>
            </button>
            {folders.map(([fn, cnt]) => (
              <button
                key={fn}
                type="button"
                onClick={() => setFolderFilter(fn)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  folderFilter === fn
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'hover:bg-zinc-500/10 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">{fn}</span>
                </span>
                <span className="font-mono text-[10px] opacity-75">{cnt}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Main Drive Workspace */}
        <div className="min-w-0 space-y-4">
          {/* Drag-and-Drop Upload Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                void handleFilesUpload(e.dataTransfer.files);
              }
            }}
            className={`rounded-3xl border-2 border-dashed p-5 transition-all ${
              dragActive
                ? 'border-amber-500 bg-amber-500/[0.08]'
                : 'border-zinc-300/80 dark:border-white/[0.12] glass-panel-strong'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-bold">
                    {uploading || '拖拽文件到此处，或点击上传个人复习资料'}
                  </div>
                  <div className="text-xs text-zinc-500 mt-0.5">
                    支持 PDF、Word/PPT/Excel、Markdown/TXT/Python、图片、MP3 与 ZIP（单文件 ≤ 20 MB）
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label="上传目标学科"
                  value={uploadSubject}
                  onChange={(e) => setUploadSubject(e.target.value as DriveSubject)}
                  className="px-2.5 py-2 rounded-xl bg-white dark:bg-[#1c1c22] border border-zinc-200 dark:border-white/[0.1] text-xs font-semibold outline-none cursor-pointer"
                >
                  {(Object.keys(DRIVE_SUBJECT_META) as DriveSubject[]).map((sub) => (
                    <option key={sub} value={sub}>
                      {DRIVE_SUBJECT_META[sub].label}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  list="drive-folder-suggestions"
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  placeholder="存入文件夹"
                  className="w-32 px-2.5 py-2 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-amber-500/50"
                />
                <datalist id="drive-folder-suggestions">
                  {folderSuggestions.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={(e) => {
                    if (e.target.files?.length) void handleFilesUpload(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={Boolean(uploading)}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" /> 上传学习资料
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Toolbar: Search + Sort + Grid/List */}
          <div className="glass-panel rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2.5 border border-zinc-200/80 dark:border-white/[0.07]">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索文件名或文件夹..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none focus:border-amber-500/50"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="排序方式"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'name' | 'size')}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#1c1c22] border border-zinc-200 dark:border-white/[0.08] text-xs outline-none cursor-pointer"
              >
                <option value="newest">按最新上传</option>
                <option value="name">按文件名称</option>
                <option value="size">按文件大小</option>
              </select>
              <div className="inline-flex p-0.5 rounded-xl bg-zinc-500/10">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'text-zinc-500'
                  }`}
                  title="卡片视图"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'text-zinc-500'
                  }`}
                  title="列表视图"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* File Grid / List */}
          {loading ? (
            <div className="glass-panel rounded-3xl p-12 text-center text-xs text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-500" />
              正在加载云盘文件…
            </div>
          ) : visibleFiles.length === 0 ? (
            <div className="glass-panel rounded-3xl p-12 text-center space-y-2 text-zinc-400">
              <Cloud className="w-9 h-9 mx-auto opacity-35" />
              <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
                {files.length === 0 ? '云盘还是空的，上传你的第一份复习资料吧' : '当前筛选条件下没有文件'}
              </p>
              <p className="text-xs">支持 PDF 讲义、历年试卷、图片、Markdown 和 Python 源码</p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleFiles.map((file) => {
                const fi = fileIconInfo(file.ext);
                const Icon = fi.icon;
                const subMeta = DRIVE_SUBJECT_META[file.subject] || DRIVE_SUBJECT_META.general;
                return (
                  <div
                    key={file.id}
                    className="glass-panel-strong rounded-2xl p-4 border border-zinc-200/80 dark:border-white/[0.08] flex flex-col justify-between gap-3.5 hover:border-amber-500/40 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${fi.color}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate"
                            title={file.name}
                          >
                            {file.name}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                            {formatBytes(file.size)} · {new Date(file.createdAt).toLocaleDateString('zh-CN')}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className={`px-2 py-0.5 rounded-md border font-semibold ${subMeta.badgeClass}`}>
                          {subMeta.shortLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-500/10 text-zinc-500 dark:text-zinc-300 truncate max-w-[140px]">
                          {file.folder}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-zinc-500/12">
                      {file.previewable && (
                        <button
                          type="button"
                          onClick={() => void openPreview(file)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> 预览
                        </button>
                      )}
                      {file.textExtractable && (
                        <button
                          type="button"
                          onClick={() => void handleImportFileToNotes(file)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
                          title="自动拆块导入到我的 Notion 笔记"
                        >
                          <NotebookPen className="w-3 h-3" /> 转笔记
                        </button>
                      )}
                      <a
                        href={getDriveFileUrl(file.id, true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-500/10 hover:bg-zinc-500/18 text-zinc-600 dark:text-zinc-300 text-[11px] font-semibold"
                        title="下载文件"
                      >
                        <Download className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFile(file);
                          setEditName(file.name);
                          setEditFolder(file.folder);
                          setEditSubject(file.subject);
                        }}
                        className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-500 cursor-pointer ml-auto"
                        title="重命名 / 移动文件夹"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(file)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                        title="删除文件"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-panel-strong rounded-2xl border border-zinc-200/80 dark:border-white/[0.08] divide-y divide-zinc-500/12 overflow-hidden">
              {visibleFiles.map((file) => {
                const fi = fileIconInfo(file.ext);
                const Icon = fi.icon;
                const subMeta = DRIVE_SUBJECT_META[file.subject] || DRIVE_SUBJECT_META.general;
                return (
                  <div
                    key={file.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-zinc-500/[0.04]"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${fi.color}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{file.name}</div>
                        <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                          <span className={`px-1.5 py-0.2 rounded border text-[10px] ${subMeta.badgeClass}`}>
                            {subMeta.shortLabel}
                          </span>
                          <span>{file.folder}</span>
                          <span className="font-mono">{formatBytes(file.size)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {file.previewable && (
                        <button
                          type="button"
                          onClick={() => void openPreview(file)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer"
                        >
                          预览
                        </button>
                      )}
                      {file.textExtractable && (
                        <button
                          type="button"
                          onClick={() => void handleImportFileToNotes(file)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
                        >
                          转笔记
                        </button>
                      )}
                      <a
                        href={getDriveFileUrl(file.id, true)}
                        className="p-1.5 rounded-lg bg-zinc-500/10 text-zinc-600 dark:text-zinc-300"
                        title="下载"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDelete(file)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Rename / Move Folder Modal */}
      <AnimatePresence>
        {editingFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditingFile(null)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleSaveEdit(e)}
              className="w-full max-w-md rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-lg">编辑资料信息</h3>
                <button type="button" onClick={() => setEditingFile(null)} className="cursor-pointer text-zinc-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-zinc-500 mb-1">文件名</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-500 mb-1">文件夹</label>
                  <input
                    type="text"
                    list="drive-folder-suggestions"
                    value={editFolder}
                    onChange={(e) => setEditFolder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-500 mb-1">学科分类</label>
                  <select
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value as DriveSubject)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#1c1c22] border border-zinc-200 dark:border-white/[0.1] outline-none"
                  >
                    {(Object.keys(DRIVE_SUBJECT_META) as DriveSubject[]).map((sub) => (
                      <option key={sub} value={sub}>
                        {DRIVE_SUBJECT_META[sub].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingFile(null)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  保存更改
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Online File Preview Modal */}
      <AnimatePresence>
        {previewFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewFile(null)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl h-[86vh] flex flex-col rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{previewFile.name}</div>
                  <div className="text-[11px] font-mono text-zinc-400">
                    {formatBytes(previewFile.size)} · {previewFile.folder}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {previewFile.textExtractable && previewText !== null && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(previewText);
                          setCopiedText(true);
                          window.setTimeout(() => setCopiedText(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                      >
                        {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        复制全文
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleImportFileToNotes(previewFile);
                          setPreviewFile(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                      >
                        <NotebookPen className="w-3.5 h-3.5" /> 一键转入笔记
                      </button>
                    </>
                  )}
                  <a
                    href={getDriveFileUrl(previewFile.id, true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" /> 下载
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewFile(null)}
                    className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-auto bg-zinc-50 dark:bg-[#0e0e11] p-4 flex items-center justify-center">
                {previewFile.ext === '.pdf' ? (
                  <iframe
                    src={getDriveFileUrl(previewFile.id, false)}
                    title={previewFile.name}
                    className="w-full h-full rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white"
                  />
                ) : ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(previewFile.ext) ? (
                  <img
                    src={getDriveFileUrl(previewFile.id, false)}
                    alt={previewFile.name}
                    className="max-w-full max-h-full object-contain rounded-xl shadow-lg"
                  />
                ) : ['.mp3', '.wav'].includes(previewFile.ext) ? (
                  <audio
                    controls
                    src={getDriveFileUrl(previewFile.id, false)}
                    className="w-full max-w-lg"
                  />
                ) : previewFile.textExtractable ? (
                  previewLoading ? (
                    <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  ) : (
                    <pre className="w-full h-full overflow-auto rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.08] p-5 font-mono text-xs leading-6 text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                      {previewText}
                    </pre>
                  )
                ) : (
                  <div className="text-center space-y-3 text-zinc-400 text-sm">
                    <p>该文件格式暂不支持浏览器内嵌预览，请点击右上角直接下载查看。</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
