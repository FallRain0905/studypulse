import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  CornerDownLeft,
  Eraser,
  ExternalLink,
  FileCode2,
  Loader2,
  PanelRightClose,
  Play,
  RotateCcw,
  Square,
  SquareTerminal,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { PythonRunResponse } from '../types';
import { runPythonCode } from '../utils/pythonRunner';
import { soundEngine } from '../utils/sound';
import { CodeMirrorPythonEditor, type IdeThemeMode } from './CodeMirrorPythonEditor';
import {
  InteractiveTerminal,
  type InteractiveTerminalHandle,
  type TerminalRunPayload,
} from './InteractiveTerminal';

export interface LessonSnippetOption {
  id: string;
  label: string;
  group: 'demo' | 'example';
  code: string;
  stdin: string;
  title: string;
}

/** 过滤 Pyodide / runpy 内部调用栈，让报错直接聚焦到用户代码行 */
function cleanPythonTraceback(stderr: string): string {
  const lines = stderr.split(/\r?\n/);
  const filtered: string[] = [];
  let skipNextCodeLine = false;
  for (const ln of lines) {
    if (
      /File "<frozen runpy>"|File "\/lib\/python|in _run_code|in _run_module_code|in run_path/.test(
        ln,
      )
    ) {
      skipNextCodeLine = true;
      continue;
    }
    if (skipNextCodeLine && /^\s{4,}/.test(ln)) {
      skipNextCodeLine = false;
      continue;
    }
    skipNextCodeLine = false;
    filtered.push(ln);
  }
  return filtered.join('\n').trim() || stderr.trim();
}

export function LessonCodeLab({
  initialCode,
  initialStdin = '',
  exampleTitle = '',
  snippets = [],
  activeSnippetId,
  onSelectSnippet,
  onOpenInIde,
  onClose,
}: {
  initialCode: string;
  initialStdin?: string;
  exampleTitle?: string;
  snippets?: LessonSnippetOption[];
  activeSnippetId?: string;
  onSelectSnippet?: (snippet: LessonSnippetOption) => void;
  onOpenInIde?: (code: string, stdin: string, title: string) => void;
  onClose?: () => void;
}) {
  const [code, setCode] = useState(initialCode);
  const [stdin, setStdin] = useState(initialStdin);
  const [showStdin, setShowStdin] = useState(Boolean(initialStdin));
  const [runMode, setRunMode] = useState<'interactive' | 'batch'>('interactive');
  const [running, setRunning] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [runPayload, setRunPayload] = useState<TerminalRunPayload | null>(null);
  const [result, setResult] = useState<PythonRunResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true,
  );

  const copyTimer = useRef<number | undefined>(undefined);
  const terminalRef = useRef<InteractiveTerminalHandle>(null);

  // 教案切换章节或点击「载入练习台」时同步代码
  useEffect(() => {
    terminalRef.current?.stop();
    setCode(initialCode);
    setStdin(initialStdin);
    setShowStdin(Boolean(initialStdin));
    setResult(null);
    setRunMode('interactive');
  }, [initialCode, initialStdin, exampleTitle]);

  // 跟随全站深浅主题
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    setDark(root.classList.contains('dark'));
    return () => {
      observer.disconnect();
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const themeMode: IdeThemeMode = dark ? 'aurora-dark' : 'vscode-light';
  const editorThemeMode: IdeThemeMode = dark ? 'vscode-dark' : 'vscode-light';
  const hasStdin = useMemo(() => /\binput\s*\(/.test(code), [code]);
  const hasPrint = useMemo(() => /\bprint\s*\(/.test(code), [code]);
  const isDirty = code !== initialCode;
  const lineCount = useMemo(() => (code ? code.split('\n').length : 0), [code]);
  const isEofError = useMemo(
    () => Boolean(result?.stderr && /EOFError/i.test(result.stderr)),
    [result],
  );

  const demoSnippets = useMemo(() => snippets.filter((s) => s.group === 'demo'), [snippets]);
  const exampleSnippets = useMemo(() => snippets.filter((s) => s.group === 'example'), [snippets]);
  const activeSnippetIdx = useMemo(
    () => (activeSnippetId ? snippets.findIndex((s) => s.id === activeSnippetId) : -1),
    [snippets, activeSnippetId],
  );

  /** 默认：启动真实交互式终端（支持 while True / 多次 input() 实时逐行敲输入） */
  const handleRunInteractive = useCallback(() => {
    if (running) {
      terminalRef.current?.focus();
      return;
    }
    soundEngine.click();
    setRunMode('interactive');
    setResult(null);
    setRunPayload({
      nonce: Date.now(),
      code,
      entryFile: 'lesson.py',
      files: { 'lesson.py': code },
      stdin,
    });
  }, [code, stdin, running]);

  /** 可选：带预填 stdin 一次性批量试跑（适合一键验证多行样例输入） */
  const handleRunBatch = useCallback(async () => {
    if (batchRunning) return;
    terminalRef.current?.stop();
    setRunMode('batch');
    setBatchRunning(true);
    setResult(null);
    soundEngine.click();
    try {
      const res = await runPythonCode({ code, entryFile: 'lesson.py', stdin });
      setResult(res);
      if (res.ok) soundEngine.correct(1);
      else soundEngine.wrong();
    } catch (err) {
      setResult({
        ok: false,
        stdout: '',
        stderr: err instanceof Error ? err.message : String(err),
        exitCode: -1,
        durationMs: 0,
      });
      soundEngine.wrong();
    } finally {
      setBatchRunning(false);
    }
  }, [code, stdin, batchRunning]);

  const handleStopRun = useCallback(() => {
    terminalRef.current?.stop();
    soundEngine.click();
  }, []);

  /** 把预填框里的多行 stdin 逐行送入正在运行的交互终端 */
  const handleFeedStdinToTerminal = useCallback(() => {
    if (!running || !stdin.trim()) return;
    const normalized = stdin.replace(/\r\n/g, '\r').replace(/\n/g, '\r');
    terminalRef.current?.sendKey(normalized.endsWith('\r') ? normalized : `${normalized}\r`);
    terminalRef.current?.focus();
    soundEngine.click();
  }, [running, stdin]);

  const handleTerminalResult = useCallback((res: PythonRunResponse) => {
    setResult(res);
    if (res.ok) soundEngine.correct(1);
    else soundEngine.wrong();
  }, []);

  async function copyCurrentCode() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const area = document.createElement('textarea');
      area.value = code;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    soundEngine.click();
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  function stepSnippet(delta: -1 | 1) {
    if (!snippets.length || !onSelectSnippet) return;
    const baseIdx = activeSnippetIdx === -1 ? 0 : activeSnippetIdx;
    const nextIdx = (baseIdx + delta + snippets.length) % snippets.length;
    onSelectSnippet(snippets[nextIdx]);
  }

  return (
    <section
      aria-label="教案代码练习台"
      className="glass-panel-strong rounded-2xl border border-zinc-200/90 dark:border-white/[0.09] overflow-hidden flex flex-col shadow-lg shadow-zinc-950/[0.04] dark:shadow-2xl h-[580px] xl:sticky xl:top-[8.25rem] xl:h-[calc(100vh-9.5rem)]"
    >
      {/* Top IDE Chrome Header */}
      <header className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/75 dark:bg-white/[0.025] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-amber-500/12 border border-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <SquareTerminal className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                Python 实时练习台
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-zinc-900/[0.05] dark:bg-white/[0.06] font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                lesson.py
                {isDirty && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-amber-500"
                    title="已修改示例代码"
                  />
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void copyCurrentCode()}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-[11px] font-medium text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
            title="复制当前代码"
          >
            {copied ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden 2xl:inline">{copied ? '已复制' : '复制'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              terminalRef.current?.stop();
              setCode(initialCode);
              setStdin(initialStdin);
              setResult(null);
              soundEngine.click();
            }}
            disabled={!isDirty && stdin === initialStdin}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-[11px] font-medium text-zinc-600 dark:text-zinc-300 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
            title="还原为当前示例代码"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">还原</span>
          </button>

          <button
            type="button"
            onClick={() => {
              terminalRef.current?.stop();
              setCode('# 自由草稿区\n');
              setStdin('');
              setResult(null);
              soundEngine.click();
            }}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-[11px] font-medium text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
            title="清空为空白草稿"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>

          {onOpenInIde && (
            <button
              type="button"
              onClick={() => onOpenInIde(code, stdin, exampleTitle || 'lesson_practice.py')}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500/12 hover:bg-amber-500/20 text-[11px] font-semibold text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
              title="带着当前代码打开完整多文件 IDE"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">完整 IDE</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden xl:inline-flex items-center justify-center p-1.5 rounded-lg hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              title="收起右侧练习台，切换专注精读模式"
            >
              <PanelRightClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Chapter Snippet Quick Switcher */}
      {snippets.length > 0 && onSelectSnippet && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-zinc-200/70 dark:border-white/[0.07] bg-white/50 dark:bg-[#131317] shrink-0">
          <FileCode2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <select
            aria-label="切换本章代码示例"
            value={activeSnippetId || snippets[0]?.id || ''}
            onChange={(e) => {
              const found = snippets.find((s) => s.id === e.target.value);
              if (found) onSelectSnippet(found);
            }}
            className="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer truncate"
          >
            {demoSnippets.length > 0 && (
              <optgroup
                label="本节示例代码"
                className="bg-white dark:bg-[#18181c] text-zinc-900 dark:text-zinc-100"
              >
                {demoSnippets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            )}
            {exampleSnippets.length > 0 && (
              <optgroup
                label="本章典型例题"
                className="bg-white dark:bg-[#18181c] text-zinc-900 dark:text-zinc-100"
              >
                {exampleSnippets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          {snippets.length > 1 && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => stepSnippet(-1)}
                className="p-1 rounded-md hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-400 cursor-pointer"
                title="上一个示例"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[10px] text-zinc-400 px-1">
                {activeSnippetIdx >= 0 ? activeSnippetIdx + 1 : 1}/{snippets.length}
              </span>
              <button
                type="button"
                onClick={() => stepSnippet(1)}
                className="p-1 rounded-md hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-400 cursor-pointer"
                title="下一个示例"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Split Workspace: Balanced 55% Editor + 45% Live Interactive Terminal */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Code Editor Area */}
        <div className="flex-[1.15] min-h-[180px] overflow-hidden bg-white dark:bg-[#0e0e11] [&_.cm-editor]:h-full [&_.cm-scroller]:overflow-auto">
          <CodeMirrorPythonEditor
            value={code}
            filename="lesson_practice.py"
            themeMode={editorThemeMode}
            fontSize={13.5}
            wordWrap
            diagnostics={[]}
            onChange={setCode}
            onRunShortcut={handleRunInteractive}
            onSaveShortcut={() => void copyCurrentCode()}
            onCursorChange={() => {}}
          />
        </div>

        {/* Middle Action Strip */}
        <div className="shrink-0 border-y border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/85 dark:bg-[#15151a] px-3 py-2 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {running ? (
              <button
                type="button"
                onClick={handleStopRun}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                停止运行
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRunInteractive}
                disabled={batchRunning}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
              >
                {batchRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current text-emerald-400 dark:text-emerald-600" />
                )}
                运行代码
              </button>
            )}

            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-zinc-900/[0.06] dark:bg-white/[0.07] font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              Ctrl+Enter
            </kbd>

            {running && hasStdin ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                请直接在下方终端输入并回车
              </span>
            ) : (
              <span className="text-[10px] font-mono text-zinc-400 hidden 2xl:inline">
                {lineCount} 行 · Python 3
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowStdin((v) => !v)}
              className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                showStdin
                  ? 'bg-cyan-500/14 border-cyan-500/30 text-cyan-700 dark:text-cyan-300'
                  : hasStdin
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-zinc-900/[0.04] dark:bg-white/[0.05] border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
              title="预填多行测试输入（也可直接点「运行代码」在下方终端逐行输入）"
            >
              <Code2 className="w-3 h-3" />
              预填 stdin
            </button>
          </div>

          {showStdin && (
            <div className="space-y-1.5">
              <textarea
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                rows={2}
                placeholder="按行预填标准输入（如哨兵循环需在末行补 0）；或者直接点上方「运行代码」在终端里逐行输入"
                className="w-full rounded-xl bg-white dark:bg-[#0d0d10] text-zinc-800 dark:text-zinc-100 border border-zinc-300/90 dark:border-white/[0.1] px-3 py-2 font-mono text-[11.5px] leading-5 outline-none focus:border-amber-500/60 resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-zinc-400">
                  含 <code className="font-mono">while True</code> 循环时末行记得补结束标志（如 0）
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {running && stdin.trim() && (
                    <button
                      type="button"
                      onClick={handleFeedStdinToTerminal}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                    >
                      <CornerDownLeft className="w-3 h-3" /> 送入当前终端
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => void handleRunBatch()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/14 hover:bg-cyan-500/22 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                    用预填 stdin 运行
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Live Interactive Terminal / Batch Output Area */}
        <div className="flex-[0.9] min-h-[175px] flex flex-col bg-[#fafafa] dark:bg-[#0d0d10]">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
              <Terminal className="w-3.5 h-3.5 text-emerald-500" />
              <span>{runMode === 'interactive' ? '交互终端' : '批量输出'}</span>
              {runMode === 'interactive' && !running && hasStdin && (
                <span className="hidden sm:inline text-[10px] font-normal text-zinc-400">
                  · 支持直接敲键盘输入
                </span>
              )}
              {runMode === 'interactive' && !running && code.trim() && !hasPrint && (
                <span className="hidden sm:inline text-[10px] font-normal text-amber-600 dark:text-amber-300/80">
                  · 可加 print() 看输出
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {running && runMode === 'interactive' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      terminalRef.current?.sendKey('\x03');
                      terminalRef.current?.focus();
                    }}
                    className="px-1.5 py-0.5 rounded bg-zinc-500/12 hover:bg-zinc-500/20 font-mono text-[10px] text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    title="发送 Ctrl+C 中断程序"
                  >
                    ^C
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      terminalRef.current?.sendKey('\x04');
                      terminalRef.current?.focus();
                    }}
                    className="px-1.5 py-0.5 rounded bg-zinc-500/12 hover:bg-zinc-500/20 font-mono text-[10px] text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    title="发送 Ctrl+D 结束输入 (EOF)"
                  >
                    ^D
                  </button>
                </>
              )}

              {result && !running && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                    result.ok
                      ? 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/14 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {result.ok ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <XCircle className="w-3 h-3" />
                  )}
                  {result.ok
                    ? `OK · ${result.durationMs}ms`
                    : `Exit ${result.exitCode}`}
                </span>
              )}

              {runMode === 'batch' && (
                <button
                  type="button"
                  onClick={() => setRunMode('interactive')}
                  className="px-2 py-0.5 rounded-md bg-zinc-500/12 hover:bg-zinc-500/20 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  切回交互终端
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  terminalRef.current?.clear();
                  setResult(null);
                }}
                className="p-1 rounded-md hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                title="清空终端"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Interactive xterm.js pane (kept mounted so terminal state persists smoothly) */}
          <div className={runMode === 'interactive' ? 'flex-1 min-h-0' : 'hidden'}>
            <InteractiveTerminal
              ref={terminalRef}
              payload={runPayload}
              themeMode={themeMode}
              active={running}
              fontSize={12.5}
              onRunningChange={setRunning}
              onResult={handleTerminalResult}
            />
          </div>

          {/* Batch stdin output view (with cleaned traceback & EOFError Chinese guidance) */}
          {runMode === 'batch' && (
            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 font-mono text-xs leading-6">
              {batchRunning ? (
                <span className="text-zinc-400 font-sans text-xs">正在执行预填 stdin 试跑…</span>
              ) : !result ? (
                <span className="text-zinc-500 font-sans text-xs">等待运行输出…</span>
              ) : (
                <div className="space-y-2.5">
                  {result.stdout && (
                    <pre className="text-emerald-800 dark:text-emerald-300 whitespace-pre-wrap break-words">
                      {result.stdout}
                    </pre>
                  )}
                  {result.stderr && (
                    <pre className="text-rose-700 dark:text-rose-400 whitespace-pre-wrap break-words rounded-lg bg-rose-500/[0.08] border border-rose-500/20 p-2.5">
                      {cleanPythonTraceback(result.stderr)}
                    </pre>
                  )}
                  {isEofError && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 font-sans text-[11.5px] leading-5 text-amber-800 dark:text-amber-200">
                      <strong>为什么报 EOFError？</strong> 程序再次调用了 <code className="font-mono">input()</code>，但预填的 stdin 已经读完。
                      若当前为 <code className="font-mono">while True</code> 哨兵循环，请在末行补上结束标志（如 <code className="font-mono">0</code>），或直接点击「运行代码」在交互终端里逐行输入。
                    </div>
                  )}
                  {!result.stdout && !result.stderr && (
                    <div className="text-[11.5px] font-sans text-zinc-500 dark:text-zinc-400">
                      程序正常结束，无控制台输出。
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
