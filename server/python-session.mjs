import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildMissingHint, parseMissingModule } from './python-deps.mjs';

const MAX_BODY_BYTES = 512 * 1024;
const MAX_INPUT_BYTES = 64 * 1024;
const MAX_CAPTURE_CHARS = 200_000;
const MAX_REPLAY_CHARS = 2_000_000;
const MAX_OUTPUT_CHARS = 8_000_000;
const MAX_FILE_BYTES = 150_000;

function safeFileName(name) {
  if (typeof name !== 'string') return null;
  const base = path.basename(name).trim();
  if (!base || base !== name || base.includes('..') || /[<>:"|?*\\/]/.test(base)) {
    return null;
  }
  return base;
}

function readJsonBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function appendCapped(current, next) {
  if (current.length >= MAX_CAPTURE_CHARS) return current;
  return (current + next).slice(0, MAX_CAPTURE_CHARS);
}

function normalizeFileText(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

/**
 * Shared interactive Python session backend.
 *
 * A session spawns `python -u` with real pipes, streams stdout/stderr to the
 * browser as NDJSON, and accepts stdin lines while the process is still alive.
 * It is intentionally dependency-free so both the Vite dev middleware and the
 * production `server.mjs` can use the exact same behaviour.
 */
export function createPythonSessionHandler(options = {}) {
  const pythonBin =
    options.pythonBin || (process.platform === 'win32' ? 'python' : 'python3');
  const maxConcurrent = options.maxConcurrent ?? 4;
  const maxLifetimeMs = options.maxLifetimeMs ?? 15 * 60 * 1000;
  const retentionMs = options.retentionMs ?? 5 * 60 * 1000;
  const routePrefix = (options.routePrefix || '/api/python/session').replace(/\/+$/, '');

  const sessions = new Map();
  let runningCount = 0;
  let seq = 0;

  function cleanupSession(session) {
    clearTimeout(session.lifetimeTimer);
    clearTimeout(session.retentionTimer);
    if (sessions.get(session.id) === session) sessions.delete(session.id);
    if (!session.processExited && session.child) {
      forceKill(session);
    }
    fs.rm(session.dir, { recursive: true, force: true }).catch(() => {});
  }

  function emit(session, event) {
    if (event.type === 'exit') session.finished = true;

    // Keep a bounded replay buffer for clients that connect a moment late,
    // while live subscribers still receive every chunk.
    if (event.type === 'stdout' || event.type === 'stderr') {
      const size = event.data.length;
      if (session.replayChars + size <= MAX_REPLAY_CHARS) {
        session.events.push(event);
        session.replayChars += size;
      } else if (!session.replayTrimmed) {
        session.replayTrimmed = true;
        const notice = {
          type: 'stderr',
          data: '\n[提示] 输出过多，终端中较早的内容已无法回放。\n',
        };
        session.events.push(notice);
        for (const listener of session.subscribers) {
          try {
            listener(notice);
          } catch {
            // ignore
          }
        }
      }
    } else {
      session.events.push(event);
    }

    for (const listener of session.subscribers) {
      try {
        listener(event);
      } catch {
        // a broken subscriber must not affect the process
      }
    }
  }

  function forceKill(session) {
    const child = session.child;
    if (!child || child.exitCode !== null) return;
    if (process.platform === 'win32' && child.pid) {
      try {
        const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
        });
        killer.on('error', () => {
          try {
            child.kill();
          } catch {
            // already gone
          }
        });
        return;
      } catch {
        // fall through to child.kill
      }
    }
    try {
      child.kill('SIGKILL');
    } catch {
      // already gone
    }
  }

  function interruptSession(session, { force = false } = {}) {
    if (!session || session.processExited || !session.child) return false;
    session.stopped = true;
    if (force) {
      forceKill(session);
      return true;
    }
    if (process.platform === 'win32') {
      forceKill(session);
      return true;
    }
    try {
      session.child.kill('SIGINT');
    } catch {
      return false;
    }
    if (force) {
      const timer = setTimeout(() => {
        if (!session.processExited) forceKill(session);
      }, 800);
      timer.unref?.();
    }
    return true;
  }

  async function collectFiles(session) {
    const createdFiles = {};
    const changedFiles = {};
    let outputFileContent = null;
    try {
      const entries = await fs.readdir(session.dir);
      for (const name of entries) {
        if (name === '__pycache__' || name.endsWith('.pyc')) continue;
        const full = path.join(session.dir, name);
        const stat = await fs.stat(full);
        if (!stat.isFile() || stat.size > MAX_FILE_BYTES) continue;
        const content = normalizeFileText(await fs.readFile(full, 'utf-8'));
        if (!session.snapshots.has(name)) {
          createdFiles[name] = content;
          changedFiles[name] = content;
        } else if (session.snapshots.get(name) !== content) {
          changedFiles[name] = content;
        }
      }
      if (session.readOutputFile) {
        try {
          outputFileContent = normalizeFileText(
            await fs.readFile(path.join(session.dir, session.readOutputFile), 'utf-8')
          );
        } catch {
          outputFileContent = null;
        }
      }
    } catch {
      // keep empty results
    }
    return { createdFiles, changedFiles, outputFileContent };
  }

  async function finish(session, exitCode, signal) {
    if (session.finished || session.finishing) return;
    session.finishing = true;
    session.processExited = true;
    runningCount = Math.max(0, runningCount - 1);
    clearTimeout(session.lifetimeTimer);

    if (session.timedOut) {
      const note = `\n[TimeoutError] 程序运行超过 ${Math.round(
        maxLifetimeMs / 60_000
      )} 分钟已自动终止。`;
      session.stderr = appendCapped(session.stderr, note);
      emit(session, { type: 'stderr', data: note });
    }
    if (session.outputOverflow) {
      const note = '\n[OutputLimit] 输出超过 8MB，已自动终止进程。';
      session.stderr = appendCapped(session.stderr, note);
      emit(session, { type: 'stderr', data: note });
    }

    const files = await collectFiles(session);

    // 缺第三方依赖时，把堆栈翻译成可操作的提示
    const missing = parseMissingModule(session.stderr);
    if (missing) {
      const hint = buildMissingHint(missing.module, pythonBin);
      session.stderr = appendCapped(session.stderr, `\n${hint}\n`);
      session.missingModule = missing.module;
      emit(session, { type: 'stderr', data: `\n${hint}\n` });
    }

    emit(session, {
      type: 'exit',
      exitCode,
      signal: signal ?? null,
      durationMs: Date.now() - session.startedAt,
      timedOut: Boolean(session.timedOut),
      outputOverflow: Boolean(session.outputOverflow),
      stopped: Boolean(session.stopped),
      missingModule: session.missingModule ?? null,
      stdout: session.stdout,
      stderr: session.stderr,
      createdFiles: files.createdFiles,
      changedFiles: files.changedFiles,
      outputFileContent: files.outputFileContent,
    });

    session.retentionTimer = setTimeout(() => cleanupSession(session), retentionMs);
    session.retentionTimer.unref?.();
  }

  async function startSession(body) {
    if (runningCount >= maxConcurrent) {
      throw Object.assign(new Error('同时运行的交互终端过多，请稍后重试。'), {
        statusCode: 429,
      });
    }

    const entry = safeFileName(body.entryFile || 'main.py') || 'main.py';
    const code = typeof body.code === 'string' ? body.code : '';
    const files = body.files && typeof body.files === 'object' ? body.files : {};
    const readOutputFile =
      typeof body.readOutputFile === 'string' ? safeFileName(body.readOutputFile) : null;

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pypulse-term-'));
    const snapshots = new Map();

    try {
      for (const [fname, content] of Object.entries(files)) {
        const safe = safeFileName(fname);
        if (safe && typeof content === 'string') {
          await fs.writeFile(path.join(dir, safe), content, 'utf-8');
          snapshots.set(safe, normalizeFileText(content));
        }
      }
      if (code || !snapshots.has(entry)) {
        await fs.writeFile(path.join(dir, entry), code, 'utf-8');
        snapshots.set(entry, normalizeFileText(code));
      }
    } catch (err) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      throw err;
    }

    const session = {
      id: `term-${Date.now().toString(36)}-${(++seq).toString(36)}`,
      entry,
      dir,
      snapshots,
      readOutputFile,
      events: [],
      subscribers: new Set(),
      replayChars: 0,
      replayTrimmed: false,
      outputChars: 0,
      outputOverflow: false,
      missingModule: null,
      stdout: '',
      stderr: '',
      child: null,
      startedAt: Date.now(),
      processExited: false,
      finishing: false,
      finished: false,
      stopped: false,
      timedOut: false,
      lifetimeTimer: null,
      retentionTimer: null,
    };
    sessions.set(session.id, session);
    runningCount += 1;

    let child;
    try {
      child = spawn(pythonBin, ['-u', '-X', 'utf8', entry], {
        cwd: dir,
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
          PYTHONUTF8: '1',
          PYTHONUNBUFFERED: '1',
          // matplotlib 需要可写缓存目录；systemd ProtectHome 下 HOME 不可写
          MPLCONFIGDIR: process.env.MPLCONFIGDIR || path.join(os.tmpdir(), 'pypulse-mpl'),
        },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      runningCount = Math.max(0, runningCount - 1);
      sessions.delete(session.id);
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      throw err;
    }

    session.child = child;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdin.on('error', () => {
      // EPIPE when the program exits while the user is still typing
    });

    child.stdout.on('data', (chunk) => {
      session.stdout = appendCapped(session.stdout, chunk);
      session.outputChars += chunk.length;
      emit(session, { type: 'stdout', data: chunk });
      if (session.outputChars > MAX_OUTPUT_CHARS && !session.outputOverflow) {
        session.outputOverflow = true;
        forceKill(session);
      }
    });
    child.stderr.on('data', (chunk) => {
      session.stderr = appendCapped(session.stderr, chunk);
      session.outputChars += chunk.length;
      emit(session, { type: 'stderr', data: chunk });
      if (session.outputChars > MAX_OUTPUT_CHARS && !session.outputOverflow) {
        session.outputOverflow = true;
        forceKill(session);
      }
    });
    child.on('error', (err) => {
      const message = `\n[启动失败] ${err.message}\n`;
      session.stderr = appendCapped(session.stderr, message);
      emit(session, { type: 'stderr', data: message });
      void finish(session, -1, null);
    });
    child.on('close', (code, signal) => {
      void finish(session, code, signal);
    });

    session.lifetimeTimer = setTimeout(() => {
      if (session.processExited) return;
      session.timedOut = true;
      forceKill(session);
    }, maxLifetimeMs);
    session.lifetimeTimer.unref?.();

    return { session };
  }
  function sendInput(session, data) {
    if (!session || session.processExited || !session.child) return false;
    const stdin = session.child.stdin;
    if (!stdin || stdin.destroyed || !stdin.writable) return false;
    try {
      stdin.write(data);
      return true;
    } catch {
      return false;
    }
  }

  function sendEof(session) {
    if (!session || session.processExited || !session.child) return false;
    const stdin = session.child.stdin;
    if (!stdin || stdin.destroyed) return false;
    try {
      stdin.end();
      return true;
    } catch {
      return false;
    }
  }

  function openStream(session, req, res) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.socket?.setNoDelay?.(true);

    const listener = (event) => {
      if (res.writableEnded) return;
      res.write(`${JSON.stringify(event)}\n`);
      if (event.type === 'exit') {
        session.subscribers.delete(listener);
        res.end();
      }
    };
    session.subscribers.add(listener);

    for (const event of session.events) {
      if (res.writableEnded) break;
      res.write(`${JSON.stringify(event)}\n`);
    }

    if (session.finished) {
      session.subscribers.delete(listener);
      if (!res.writableEnded) res.end();
      return;
    }

    const cleanup = () => {
      session.subscribers.delete(listener);
      if (!res.writableEnded) res.end();
    };
    req.on('close', cleanup);
    req.on('aborted', cleanup);
  }

  async function handle(req, res) {
    const rawUrl = req.url || '/';
    let url;
    try {
      url = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
    } catch {
      return false;
    }
    const pathname = url.pathname;
    if (pathname !== routePrefix && !pathname.startsWith(`${routePrefix}/`)) {
      return false;
    }

    const rest = pathname.slice(routePrefix.length);
    const parts = rest.split('/').filter(Boolean);

    try {
      // POST /api/python/session
      if (parts.length === 0) {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          return true;
        }
        const body = await readJsonBody(req);
        const { session } = await startSession(body);
        sendJson(res, 200, {
          ok: true,
          sessionId: session.id,
          entryFile: session.entry,
        });
        return true;
      }

      const sessionId = decodeURIComponent(parts[0]);
      const action = parts[1] || '';
      const session = sessions.get(sessionId);

      // GET /api/python/session/:id/stream
      if (action === 'stream' && req.method === 'GET') {
        if (!session) {
          sendJson(res, 404, { ok: false, error: '会话不存在或已结束' });
          return true;
        }
        openStream(session, req, res);
        return true;
      }

      if (!session) {
        sendJson(res, 404, { ok: false, error: '会话不存在或已结束' });
        return true;
      }

      // POST /api/python/session/:id/input
      if (action === 'input' && req.method === 'POST') {
        const body = await readJsonBody(req, MAX_INPUT_BYTES);
        if (body.eof === true) {
          const closed = sendEof(session);
          sendJson(res, closed ? 200 : 410, {
            ok: closed,
            error: closed ? undefined : '进程已结束，无法关闭输入',
          });
          return true;
        }
        const data = typeof body.data === 'string' ? body.data : '';
        if (!data) {
          sendJson(res, 400, { ok: false, error: '输入内容为空' });
          return true;
        }
        const written = sendInput(session, data.slice(0, MAX_INPUT_BYTES));
        sendJson(res, written ? 200 : 410, {
          ok: written,
          error: written ? undefined : '进程已结束，无法继续输入',
        });
        return true;
      }

      // POST /api/python/session/:id/interrupt
      if (action === 'interrupt' && req.method === 'POST') {
        const body = await readJsonBody(req, 8 * 1024);
        interruptSession(session, { force: body.force === true });
        sendJson(res, 200, { ok: true });
        return true;
      }

      // POST /api/python/session/:id/close
      if (action === 'close' && req.method === 'POST') {
        cleanupSession(session);
        sendJson(res, 200, { ok: true });
        return true;
      }

      sendJson(res, 404, { ok: false, error: 'Not found' });
      return true;
    } catch (err) {
      const statusCode = Number(err?.statusCode) || 500;
      sendJson(res, statusCode, {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
      return true;
    }
  }

  function dispose() {
    for (const session of sessions.values()) cleanupSession(session);
    sessions.clear();
    runningCount = 0;
  }

  return { handle, dispose };
}
