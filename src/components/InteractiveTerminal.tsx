import type { FitAddon as XTermFitAddon } from '@xterm/addon-fit';
import type { Terminal as XTermTerminal } from '@xterm/xterm';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { PythonRunResponse } from '../types';
import { runPythonCode } from '../utils/pythonRunner';
import {
  closePythonSession,
  interruptPythonSession,
  PythonSessionError,
  sendPythonEof,
  sendPythonInput,
  startPythonSession,
  streamPythonSession,
  type PythonSessionExitEvent,
} from '../utils/pythonSession';
import type { IdeThemeMode } from './CodeMirrorPythonEditor';
import '@xterm/xterm/css/xterm.css';

export interface TerminalRunPayload {
  nonce: number;
  code: string;
  entryFile: string;
  files: Record<string, string>;
  stdin?: string;
}

export interface InteractiveTerminalHandle {
  clear: () => void;
  focus: () => void;
  stop: () => void;
  /** Feed a raw terminal key sequence (used by the mobile quick-key bar). */
  sendKey: (data: string) => void;
}

export interface InteractiveTerminalProps {
  payload: TerminalRunPayload | null;
  themeMode: IdeThemeMode;
  active: boolean;
  fontSize?: number;
  onRunningChange: (running: boolean) => void;
  onResult: (result: PythonRunResponse) => void;
  onNotice?: (message: string) => void;
}

const HISTORY_LIMIT = 100;

function characterWidth(codePoint: number): number {
  if (codePoint === 0) return 0;
  if (codePoint < 32 || (codePoint >= 0x7f && codePoint < 0xa0)) return 0;
  if (
    (codePoint >= 0x0300 && codePoint <= 0x036f) ||
    (codePoint >= 0x1ab0 && codePoint <= 0x1aff) ||
    (codePoint >= 0x1dc0 && codePoint <= 0x1dff) ||
    (codePoint >= 0x20d0 && codePoint <= 0x20ff) ||
    (codePoint >= 0xfe20 && codePoint <= 0xfe2f)
  ) {
    return 0;
  }
  if (
    (codePoint >= 0x1100 && codePoint <= 0x115f) ||
    (codePoint >= 0x2e80 && codePoint <= 0xa4cf) ||
    (codePoint >= 0xac00 && codePoint <= 0xd7a3) ||
    (codePoint >= 0xf900 && codePoint <= 0xfaff) ||
    (codePoint >= 0xfe10 && codePoint <= 0xfe19) ||
    (codePoint >= 0xfe30 && codePoint <= 0xfe6f) ||
    (codePoint >= 0xff00 && codePoint <= 0xff60) ||
    (codePoint >= 0xffe0 && codePoint <= 0xffe6) ||
    (codePoint >= 0x1f300 && codePoint <= 0x1faff) ||
    (codePoint >= 0x20000 && codePoint <= 0x3fffd)
  ) {
    return 2;
  }
  return 1;
}

function textWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    width += characterWidth(ch.codePointAt(0) ?? 0);
  }
  return width;
}

function terminalTheme(mode: IdeThemeMode) {
  if (mode === 'vscode-light') {
    return {
      background: '#fafafa',
      foreground: '#3f3f46',
      cursor: '#18181b',
      selectionBackground: '#d4d4d8',
      black: '#18181b',
      red: '#b91c1c',
      green: '#15803d',
      yellow: '#a16207',
      blue: '#1d4ed8',
      magenta: '#a21caf',
      cyan: '#0e7490',
      white: '#52525b',
    };
  }
  return {
    background: mode === 'aurora-dark' ? '#0d0d10' : '#181818',
    foreground: '#e4e4e7',
    cursor: '#fbbf24',
    selectionBackground: '#3f3f46',
    black: '#27272a',
    red: '#fb7185',
    green: '#4ade80',
    yellow: '#fbbf24',
    blue: '#60a5fa',
    magenta: '#e879f9',
    cyan: '#22d3ee',
    white: '#e4e4e7',
  };
}

export const InteractiveTerminal = forwardRef<
  InteractiveTerminalHandle,
  InteractiveTerminalProps
>(function InteractiveTerminal(
  { payload, themeMode, active, fontSize = 13, onRunningChange, onResult, onNotice },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTermTerminal | null>(null);
  const fitRef = useRef<XTermFitAddon | null>(null);
  const readyRef = useRef<Promise<XTermTerminal | null> | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const runningRef = useRef(false);
  const runSeqRef = useRef(0);
  const sessionIdRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cancelRequestedRef = useRef(false);
  const disposedRef = useRef(false);

  const lineBufferRef = useRef<string[]>([]);
  const cursorRef = useRef(0);
  const promptColRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(0);
  const historyDraftRef = useRef('');
  const skipLfRef = useRef(false);

  const callbacksRef = useRef({ onRunningChange, onResult, onNotice });
  callbacksRef.current = { onRunningChange, onResult, onNotice };

  const themeModeRef = useRef(themeMode);
  const fontSizeRef = useRef(fontSize);
  themeModeRef.current = themeMode;
  fontSizeRef.current = fontSize;

  function safeFit() {
    const fit = fitRef.current;
    const el = containerRef.current;
    if (!fit || !el || el.clientWidth === 0 || el.clientHeight === 0) return;
    try {
      fit.fit();
    } catch {
      // the panel may be mid-resize
    }
  }

  function resetInputState() {
    lineBufferRef.current = [];
    cursorRef.current = 0;
    promptColRef.current = null;
    historyIndexRef.current = historyRef.current.length;
    historyDraftRef.current = '';
    skipLfRef.current = false;
  }

  function ensurePromptColumn(term: XTermTerminal): number {
    if (promptColRef.current === null) {
      promptColRef.current = term.buffer.active.cursorX;
    }
    return promptColRef.current;
  }

  function redrawLine(term: XTermTerminal) {
    const promptCol = ensurePromptColumn(term);
    const chars = lineBufferRef.current;
    const cursor = cursorRef.current;
    term.write('\r');
    if (promptCol > 0) term.write(`\x1b[${promptCol}C`);
    term.write(chars.join(''));
    term.write('\x1b[K');
    const suffixWidth = textWidth(chars.slice(cursor).join(''));
    if (suffixWidth > 0) term.write(`\x1b[${suffixWidth}D`);
  }

  function setLine(term: XTermTerminal, text: string) {
    lineBufferRef.current = Array.from(text);
    cursorRef.current = lineBufferRef.current.length;
    redrawLine(term);
  }

  function submitLine(term: XTermTerminal) {
    const chars = lineBufferRef.current;
    const line = chars.join('');
    const suffixWidth = textWidth(chars.slice(cursorRef.current).join(''));
    if (suffixWidth > 0) term.write(`\x1b[${suffixWidth}C`);
    term.write('\r\n');
    if (line.trim()) {
      const history = historyRef.current;
      if (history[history.length - 1] !== line) {
        history.push(line);
        if (history.length > HISTORY_LIMIT) history.shift();
      }
    }
    const sessionId = sessionIdRef.current;
    if (sessionId) {
      void sendPythonInput(sessionId, `${line}\n`);
    }
    resetInputState();
  }

  function handleHistory(term: XTermTerminal, direction: -1 | 1) {
    const history = historyRef.current;
    if (history.length === 0) return;
    if (direction < 0) {
      if (historyIndexRef.current === history.length) {
        historyDraftRef.current = lineBufferRef.current.join('');
      }
      historyIndexRef.current = Math.max(0, historyIndexRef.current - 1);
      setLine(term, history[historyIndexRef.current] ?? '');
    } else {
      historyIndexRef.current = Math.min(history.length, historyIndexRef.current + 1);
      setLine(
        term,
        historyIndexRef.current === history.length
          ? historyDraftRef.current
          : (history[historyIndexRef.current] ?? '')
      );
    }
  }

  function handleTerminalData(data: string) {
    const term = termRef.current;
    if (!term || !runningRef.current) return;

    let i = 0;
    while (i < data.length) {
      const ch = data[i];

      if (ch === '\x1b') {
        const rest = data.slice(i);
        if (rest.startsWith('\x1b[A') || rest.startsWith('\x1bOA')) {
          handleHistory(term, -1);
          i += 3;
          continue;
        }
        if (rest.startsWith('\x1b[B') || rest.startsWith('\x1bOB')) {
          handleHistory(term, 1);
          i += 3;
          continue;
        }
        if (rest.startsWith('\x1b[C') || rest.startsWith('\x1bOC')) {
          if (cursorRef.current < lineBufferRef.current.length) {
            cursorRef.current += 1;
            redrawLine(term);
          }
          i += 3;
          continue;
        }
        if (rest.startsWith('\x1b[D') || rest.startsWith('\x1bOD')) {
          if (cursorRef.current > 0) {
            cursorRef.current -= 1;
            redrawLine(term);
          }
          i += 3;
          continue;
        }
        if (rest.startsWith('\x1b[H') || rest.startsWith('\x1bOH') || rest.startsWith('\x1b[1~')) {
          cursorRef.current = 0;
          redrawLine(term);
          i += rest.startsWith('\x1b[1~') ? 4 : 3;
          continue;
        }
        if (rest.startsWith('\x1b[F') || rest.startsWith('\x1bOF') || rest.startsWith('\x1b[4~')) {
          cursorRef.current = lineBufferRef.current.length;
          redrawLine(term);
          i += rest.startsWith('\x1b[4~') ? 4 : 3;
          continue;
        }
        if (rest.startsWith('\x1b[3~')) {
          if (cursorRef.current < lineBufferRef.current.length) {
            lineBufferRef.current.splice(cursorRef.current, 1);
            redrawLine(term);
          }
          i += 4;
          continue;
        }
        // Unknown CSI/SS3 sequence: skip it instead of echoing it.
        let j = i + 1;
        if (data[j] === '[') {
          j += 1;
          while (j < data.length && !/[@-~]/.test(data[j])) j += 1;
          if (j < data.length) j += 1;
        } else {
          j += 1;
        }
        i = j;
        continue;
      }

      if (ch === '\r') {
        submitLine(term);
        skipLfRef.current = true;
        i += 1;
        continue;
      }
      if (ch === '\n') {
        if (!skipLfRef.current) submitLine(term);
        skipLfRef.current = false;
        i += 1;
        continue;
      }
      skipLfRef.current = false;

      if (ch === '\x7f' || ch === '\b') {
        if (cursorRef.current > 0) {
          lineBufferRef.current.splice(cursorRef.current - 1, 1);
          cursorRef.current -= 1;
          redrawLine(term);
        }
        i += 1;
        continue;
      }

      if (ch === '\x03') {
        term.write('^C\r\n');
        resetInputState();
        const sessionId = sessionIdRef.current;
        if (sessionId) void interruptPythonSession(sessionId);
        i += 1;
        continue;
      }

      if (ch === '\x04') {
        if (lineBufferRef.current.length === 0) {
          term.write('^D\r\n');
          const sessionId = sessionIdRef.current;
          if (sessionId) void sendPythonEof(sessionId);
        }
        i += 1;
        continue;
      }

      if (ch === '\x0c') {
        term.clear();
        promptColRef.current = 0;
        redrawLine(term);
        i += 1;
        continue;
      }

      if (ch === '\t') {
        i += 1;
        continue;
      }

      const codePoint = data.codePointAt(i) ?? 0;
      const printable = String.fromCodePoint(codePoint);
      if (codePoint < 32) {
        i += 1;
        continue;
      }
      lineBufferRef.current.splice(cursorRef.current, 0, printable);
      cursorRef.current += 1;
      redrawLine(term);
      i += printable.length;
    }
  }

  function writeExitStatus(term: XTermTerminal, event: PythonSessionExitEvent) {
    const ok =
      event.exitCode === 0 && !event.timedOut && !event.outputOverflow && !event.stopped;
    const color = ok ? '\x1b[32m' : '\x1b[33m';
    const reasons: string[] = [];
    if (event.stopped) reasons.push('已手动停止');
    if (event.timedOut) reasons.push('超时终止');
    if (event.outputOverflow) reasons.push('输出过多终止');
    const suffix = reasons.length > 0 ? ` · ${reasons.join(' · ')}` : '';
    const code = event.exitCode ?? event.signal ?? '?';
    term.write(
      `\r\n${color}[进程结束 · exit ${code} · ${(event.durationMs / 1000).toFixed(2)}s${suffix}]\x1b[0m\r\n`
    );
  }

  function buildResult(event: PythonSessionExitEvent): PythonRunResponse {
    return {
      ok:
        event.exitCode === 0 &&
        !event.timedOut &&
        !event.outputOverflow &&
        !event.stopped,
      stdout: event.stdout,
      stderr: event.stderr,
      exitCode: event.exitCode,
      durationMs: event.durationMs,
      outputFileContent: event.outputFileContent ?? null,
      createdFiles: event.createdFiles,
      changedFiles: event.changedFiles,
      runtime: 'local-python',
    };
  }

  async function runBatchFallback(
    term: XTermTerminal,
    runPayload: TerminalRunPayload,
    reason: string
  ) {
    term.options.disableStdin = true;
    term.write(`\r\n\x1b[33m[${reason}，已回退到一次性运行模式]\x1b[0m\r\n`);
    const res = await runPythonCode({
      code: runPayload.code,
      entryFile: runPayload.entryFile,
      files: runPayload.files,
      stdin: runPayload.stdin,
    });
    if (res.stdout) term.write(res.stdout);
    if (res.stderr) term.write(`\x1b[31m${res.stderr}\x1b[0m`);
    term.write(
      `\r\n${res.ok ? '\x1b[32m' : '\x1b[33m'}[运行结束 · exit ${res.exitCode ?? '?'} · ${res.durationMs}ms]\x1b[0m\r\n`
    );
    callbacksRef.current.onResult(res);
  }

  async function startRun(runPayload: TerminalRunPayload) {
    if (runningRef.current) return;
    const term = termRef.current ?? (await readyRef.current);
    if (!term || disposedRef.current) return;

    const runId = runSeqRef.current + 1;
    runSeqRef.current = runId;
    let activeSessionId: string | null = null;

    runningRef.current = true;
    cancelRequestedRef.current = false;
    sessionIdRef.current = null;
    resetInputState();
    term.reset();
    term.write(`\x1b[36m$ python -u ${runPayload.entryFile}\x1b[0m\r\n`);
    term.options.disableStdin = true;
    callbacksRef.current.onRunningChange(true);
    term.focus();

    let stdout = '';
    let stderr = '';
    let exitEvent: PythonSessionExitEvent | null = null;
    let streamError: string | null = null;

    try {
      const sessionId = await startPythonSession({
        code: runPayload.code,
        entryFile: runPayload.entryFile,
        files: runPayload.files,
      });
      activeSessionId = sessionId;

      if (
        runId !== runSeqRef.current ||
        cancelRequestedRef.current ||
        disposedRef.current
      ) {
        void closePythonSession(sessionId);
        return;
      }

      sessionIdRef.current = sessionId;
      term.options.disableStdin = false;
      const abort = new AbortController();
      abortRef.current = abort;

      await streamPythonSession(
        sessionId,
        (event) => {
          if (runId !== runSeqRef.current || disposedRef.current) return;
          if (event.type === 'stdout') {
            stdout += event.data;
            term.write(event.data);
            return;
          }
          if (event.type === 'stderr') {
            stderr += event.data;
            term.write(`\x1b[31m${event.data}\x1b[0m`);
            return;
          }
          if (event.type !== 'exit') return;
          exitEvent = event;
          stdout = event.stdout;
          stderr = event.stderr;
          term.write('\r\n');
          writeExitStatus(term, event);
        },
        abort.signal
      );
    } catch (err) {
      if (cancelRequestedRef.current || disposedRef.current) return;
      if (err instanceof PythonSessionError && (err.status === 0 || err.status >= 500)) {
        await runBatchFallback(term, runPayload, '交互终端不可用');
        return;
      }
      if (err instanceof PythonSessionError && err.status === 404) {
        await runBatchFallback(term, runPayload, '当前后端未提供交互终端');
        return;
      }
      if (err instanceof PythonSessionError && err.status === 429) {
        streamError = err.message;
      } else {
        streamError = err instanceof Error ? err.message : String(err);
      }
    } finally {
      const stale = runId !== runSeqRef.current || disposedRef.current;
      if (stale) {
        if (activeSessionId) void closePythonSession(activeSessionId);
      } else {
        if (activeSessionId && activeSessionId !== sessionIdRef.current) {
          void closePythonSession(activeSessionId);
        }
        runningRef.current = false;
        sessionIdRef.current = null;
        abortRef.current = null;
        term.options.disableStdin = true;
        resetInputState();
        callbacksRef.current.onRunningChange(false);
      }
    }

    if (runId !== runSeqRef.current || disposedRef.current) return;
    if (cancelRequestedRef.current && !exitEvent) return;

    if (exitEvent) {
      callbacksRef.current.onResult(buildResult(exitEvent));
      return;
    }

    if (activeSessionId && !disposedRef.current) {
      void closePythonSession(activeSessionId);
    }

    if (streamError) {
      term.write(`\r\n\x1b[31m[终端错误] ${streamError}\x1b[0m\r\n`);
      callbacksRef.current.onResult({
        ok: false,
        stdout,
        stderr: `${stderr}${stderr ? '\n' : ''}${streamError}`,
        exitCode: -1,
        durationMs: 0,
        runtime: 'local-python',
      });
      callbacksRef.current.onNotice?.(streamError);
    }
  }

  function stopRun() {
    if (!runningRef.current) return;
    cancelRequestedRef.current = true;
    const sessionId = sessionIdRef.current;
    if (sessionId) {
      void interruptPythonSession(sessionId, true);
    } else {
      runningRef.current = false;
      callbacksRef.current.onRunningChange(false);
    }
  }

  useImperativeHandle(ref, () => ({
    clear: () => {
      const term = termRef.current;
      if (!term) return;
      term.reset();
      if (!runningRef.current) {
        term.write('\x1b[90mStudyPulse Terminal · 本机 Python 3 交互终端\x1b[0m\r\n');
      }
    },
    focus: () => termRef.current?.focus(),
    stop: stopRun,
    sendKey: (data: string) => {
      if (runningRef.current) handleTerminalData(data);
    },
  }));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    disposedRef.current = false;

    const ready = (async () => {
      try {
        const [{ Terminal }, { FitAddon }] = await Promise.all([
          import('@xterm/xterm'),
          import('@xterm/addon-fit'),
        ]);
        if (cancelled) return null;

        const term = new Terminal({
          convertEol: true,
          cursorBlink: true,
          cursorStyle: 'bar',
          fontFamily: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: fontSizeRef.current,
          lineHeight: 1.35,
          scrollback: 3000,
          disableStdin: true,
          theme: terminalTheme(themeModeRef.current),
        });
        const fit = new FitAddon();
        term.loadAddon(fit);
        term.open(el);
        termRef.current = term;
        fitRef.current = fit;
        safeFit();

        term.writeln('\x1b[90mStudyPulse Terminal · 本机 Python 3 交互终端\x1b[0m');
        term.writeln('\x1b[90m点击「运行」执行当前文件；程序运行中可直接在终端里输入。\x1b[0m');
        term.onData(handleTerminalData);

        const observer = new ResizeObserver(() => {
          safeFit();
          const current = termRef.current;
          if (current && promptColRef.current !== null) {
            const beforeCursor = textWidth(
              lineBufferRef.current.slice(0, cursorRef.current).join('')
            );
            promptColRef.current = Math.max(
              0,
              current.buffer.active.cursorX - beforeCursor
            );
          }
        });
        observer.observe(el);
        resizeObserverRef.current = observer;
        return term;
      } catch (err) {
        if (!cancelled) {
          el.textContent =
            err instanceof Error ? `终端初始化失败：${err.message}` : '终端初始化失败';
        }
        return null;
      }
    })();
    readyRef.current = ready;

    return () => {
      cancelled = true;
      disposedRef.current = true;
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      abortRef.current?.abort();
      const sessionId = sessionIdRef.current;
      if (sessionId) void closePythonSession(sessionId);
      sessionIdRef.current = null;
      termRef.current?.dispose();
      termRef.current = null;
      fitRef.current = null;
      readyRef.current = null;
    };
  }, []);

  useEffect(() => {
    const term = termRef.current;
    if (term) term.options.theme = terminalTheme(themeMode);
  }, [themeMode]);

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.fontSize = fontSize;
    requestAnimationFrame(() => safeFit());
  }, [fontSize]);

  useEffect(() => {
    if (!active) {
      termRef.current?.blur();
      return;
    }
    const frame = requestAnimationFrame(() => {
      safeFit();
      termRef.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      termRef.current?.blur();
    };
  }, [active]);

  useEffect(() => {
    if (!payload) return;
    void startRun(payload);
    // Start exactly once per payload nonce; the component reads everything
    // else from refs so this effect does not depend on unrelated state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);

  return (
    <div
      ref={containerRef}
      onMouseDown={() => termRef.current?.focus()}
      className="h-full w-full min-h-0 overflow-hidden px-3 py-2 select-text"
    />
  );
});
