import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  PanelRightOpen,
  Play,
  Search,
} from 'lucide-react';
import { HOMEWORK_PACK } from '../data/homeworkPack';
import type { HomeworkDoc, HomeworkFile, HomeworkGroup } from '../data/homeworkPack';
import { PythonCodeBlock } from '../utils/highlight';
import { soundEngine } from '../utils/sound';
import './homework-pack.css';

type Mode = 'source' | 'docs' | 'about';

function CopyBtn({ text, label = '复制', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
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
      onClick={() => void copy()}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-500/12 hover:bg-slate-500/20 text-[11px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer ${className}`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? '已复制' : label}
    </button>
  );
}

export function HomeworkPackView({
  onRunCode,
  onOpenInIde,
}: {
  onRunCode: (title: string, code: string, stdin?: string) => void;
  onOpenInIde: (code: string, stdin: string, title: string) => void;
}) {
  const pack = HOMEWORK_PACK;
  const [mode, setMode] = useState<Mode>('source');
  const [groupId, setGroupId] = useState<string>(pack.groups[0]?.id ?? '');
  const [fileId, setFileId] = useState<string>(pack.groups[0]?.files[0]?.id ?? '');
  const [docId, setDocId] = useState<string>(pack.docs[0]?.id ?? '');
  const [query, setQuery] = useState('');

  const group: HomeworkGroup | undefined = useMemo(
    () => pack.groups.find((g) => g.id === groupId) ?? pack.groups[0],
    [pack.groups, groupId],
  );
  const file: HomeworkFile | undefined = useMemo(
    () => group?.files.find((f) => f.id === fileId) ?? group?.files[0],
    [group, fileId],
  );
  const doc: HomeworkDoc | undefined = useMemo(
    () => pack.docs.find((d) => d.id === docId) ?? pack.docs[0],
    [pack.docs, docId],
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pack.groups;
    return pack.groups
      .map((g) => ({
        ...g,
        files: g.files.filter(
          (f) => f.name.toLowerCase().includes(q) || f.code.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.files.length > 0 || g.title.toLowerCase().includes(q));
  }, [pack.groups, query]);

  const fileIndex = group && file ? group.files.findIndex((f) => f.id === file.id) : -1;

  function pickGroup(next: HomeworkGroup) {
    setGroupId(next.id);
    setFileId(next.files[0]?.id ?? '');
    soundEngine.click();
  }

  function pickFile(next: HomeworkFile) {
    setFileId(next.id);
    soundEngine.click();
  }

  function stepFile(delta: number) {
    if (!group || fileIndex < 0) return;
    const next = group.files[fileIndex + delta];
    if (next) {
      setFileId(next.id);
      soundEngine.click();
    }
  }

  const downloadHref = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/downloads/python-homework-pack.zip`;

  const modeTabs: Array<{ id: Mode; label: string; count?: number }> = [
    { id: 'source', label: '作业源码', count: pack.totals.files },
    { id: 'docs', label: '解析与资料', count: pack.totals.docs },
    { id: 'about', label: '总包说明' },
  ];

  return (
    <div className="space-y-5 pb-14">
      {/* 总包标题卡 */}
      <section className="glass-panel-strong rounded-3xl p-5 sm:p-6 border border-slate-500/18 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="p-2.5 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-300 shrink-0">
              <FolderOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="font-editorial text-xl sm:text-2xl leading-tight">Python 作业总包 · 源码与解析</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                课程已提交源码 + 逐题解析 + 复习资料，可逐题浏览、复制、直接试跑或带进 IDE 修改。
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span className="px-2 py-0.5 rounded-md bg-slate-500/10">{pack.totals.groups} 次作业</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-500/10">{pack.totals.files} 份源码</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-500/10">{pack.totals.docs} 篇解析/资料</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-500/10">
                  {(pack.totals.bytes / 1024).toFixed(0)} KB 文本
                </span>
              </div>
            </div>
          </div>
          <a
            href={downloadHref}
            download
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-extrabold shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> 下载总包 ZIP
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {modeTabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  soundEngine.click();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                    : 'bg-slate-500/10 text-zinc-600 dark:text-zinc-300 hover:bg-slate-500/16'
                }`}
              >
                {tab.label}
                {typeof tab.count === 'number' && (
                  <span className={`font-mono text-[10px] ${active ? 'opacity-70' : 'text-slate-400'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {mode === 'source' && (
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 items-start">
          {/* 作业分组 */}
          <aside className="glass-panel rounded-2xl p-2.5 space-y-2 lg:sticky lg:top-20">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索作业或题目…"
                className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-white/70 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/10 text-xs outline-none focus:border-amber-400/50"
              />
            </div>
            <div className="max-h-[68vh] overflow-y-auto space-y-1 pr-0.5">
              {filteredGroups.map((g) => {
                const active = g.id === group?.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => pickGroup(g)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl text-[11.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/14 border border-emerald-500/30 font-bold text-slate-900 dark:text-white'
                        : 'border border-transparent hover:bg-slate-500/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate">{g.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">{g.files.length}</span>
                  </button>
                );
              })}
              {filteredGroups.length === 0 && (
                <p className="px-2 py-6 text-center text-[11px] text-slate-400">没有匹配的作业或题目。</p>
              )}
            </div>
          </aside>

          {/* 源码查看 */}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {group?.files.map((f) => {
                const active = f.id === file?.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => pickFile(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300 font-bold'
                        : 'bg-slate-500/[0.08] border-slate-500/15 text-slate-500 dark:text-slate-300 hover:bg-slate-500/14'
                    }`}
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>

            {file ? (
              <section className="glass-panel-strong rounded-2xl border border-slate-500/18 overflow-hidden">
                <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-500/15">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-4 h-4 text-sky-500 shrink-0" />
                    <strong className="text-sm truncate">{file.name}</strong>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{file.bytes} B</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CopyBtn text={file.code} />
                    <button
                      type="button"
                      onClick={() => onRunCode(`作业源码：${file.name}`, file.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" /> 试跑
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInIde(file.code, '', file.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                    >
                      <PanelRightOpen className="w-3 h-3" /> 在 IDE 打开
                    </button>
                  </div>
                </header>
                <div className="relative p-3">
                  <PythonCodeBlock code={file.code} />
                </div>
                <footer className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-slate-500/15 text-[11px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => stepFile(-1)}
                    disabled={fileIndex <= 0}
                    className="px-2.5 py-1 rounded-lg bg-slate-500/10 hover:bg-slate-500/16 disabled:opacity-40 cursor-pointer"
                  >
                    ← 上一题
                  </button>
                  <span>
                    第 {fileIndex + 1} / {group?.files.length ?? 0} 题 · {group?.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepFile(1)}
                    disabled={!group || fileIndex >= group.files.length - 1}
                    className="px-2.5 py-1 rounded-lg bg-slate-500/10 hover:bg-slate-500/16 disabled:opacity-40 cursor-pointer"
                  >
                    下一题 →
                  </button>
                </footer>
              </section>
            ) : (
              <p className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
                该作业在打包时暂无源码文件，可在左侧切换到其他作业。
              </p>
            )}
          </div>
        </div>
      )}

      {mode === 'docs' && (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start">
          <aside className="glass-panel rounded-2xl p-2.5 space-y-1 lg:sticky lg:top-20 max-h-[72vh] overflow-y-auto">
            <div className="px-2 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-500">
              作业解析
            </div>
            {pack.docs
              .filter((d) => d.category === 'parse')
              .map((d) => {
                const active = d.id === doc?.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDocId(d.id);
                      soundEngine.click();
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-xl text-[11.5px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500/14 border border-amber-500/30 font-bold text-slate-900 dark:text-white'
                        : 'border border-transparent hover:bg-slate-500/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d.title}
                  </button>
                );
              })}
            <div className="px-2 pt-3 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-500">
              复习资料
            </div>
            {pack.docs
              .filter((d) => d.category === 'review')
              .map((d) => {
                const active = d.id === doc?.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDocId(d.id);
                      soundEngine.click();
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-xl text-[11.5px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-cyan-500/14 border border-cyan-500/30 font-bold text-slate-900 dark:text-white'
                        : 'border border-transparent hover:bg-slate-500/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d.title}
                  </button>
                );
              })}
          </aside>

          <section className="glass-panel-strong rounded-2xl border border-slate-500/18 overflow-hidden min-w-0">
            {doc && (
              <>
                <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-500/15">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                    <strong className="text-sm truncate">{doc.title}</strong>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{doc.bytes} B</span>
                  </div>
                  <CopyBtn text={doc.text} label="复制原文" />
                </header>
                <div
                  className="hw-doc px-5 py-4 sm:px-7 sm:py-6 max-h-[74vh] overflow-y-auto"
                  dangerouslySetInnerHTML={{ __html: doc.html }}
                />
              </>
            )}
          </section>
        </div>
      )}

      {mode === 'about' && (
        <section className="glass-panel-strong rounded-2xl border border-slate-500/18 overflow-hidden">
          <header className="flex items-center gap-2 px-4 py-3 border-b border-slate-500/15">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            <strong className="text-sm">总包说明 · README</strong>
          </header>
          <div
            className="hw-doc px-5 py-4 sm:px-7 sm:py-6"
            dangerouslySetInnerHTML={{ __html: pack.readmeHtml }}
          />
        </section>
      )}
    </div>
  );
}
