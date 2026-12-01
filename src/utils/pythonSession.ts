export interface PythonSessionStartRequest {
  code: string;
  entryFile?: string;
  files?: Record<string, string>;
  readOutputFile?: string;
}

export interface PythonSessionOutputEvent {
  type: 'stdout' | 'stderr';
  data: string;
}

export interface PythonSessionExitEvent {
  type: 'exit';
  exitCode: number | null;
  signal: string | null;
  durationMs: number;
  timedOut: boolean;
  outputOverflow: boolean;
  stopped: boolean;
  stdout: string;
  stderr: string;
  createdFiles?: Record<string, string>;
  changedFiles?: Record<string, string>;
  outputFileContent?: string | null;
}

export type PythonSessionEvent = PythonSessionOutputEvent | PythonSessionExitEvent;

export class PythonSessionError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'PythonSessionError';
    this.status = status;
  }
}

function apiUrl(endpoint: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}${endpoint.replace(/^\/+/, '')}`;
}

export async function startPythonSession(
  request: PythonSessionStartRequest
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(apiUrl('api/python/session'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch (err) {
    throw new PythonSessionError(
      err instanceof Error ? err.message : '无法连接本地 Python 服务',
      0
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    sessionId?: string;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.sessionId) {
    throw new PythonSessionError(data.error || `启动终端失败 (HTTP ${res.status})`, res.status);
  }
  return data.sessionId;
}

export async function streamPythonSession(
  sessionId: string,
  onEvent: (event: PythonSessionEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    apiUrl(`api/python/session/${encodeURIComponent(sessionId)}/stream`),
    {
      signal,
      headers: { Accept: 'application/x-ndjson' },
    }
  );
  if (!res.ok || !res.body) {
    throw new PythonSessionError(`终端输出流连接失败 (HTTP ${res.status})`, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      onEvent(JSON.parse(trimmed) as PythonSessionEvent);
    } catch {
      // ignore malformed heartbeat/partial data
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index = buffer.indexOf('\n');
      while (index >= 0) {
        handleLine(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
        index = buffer.indexOf('\n');
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleLine(buffer);
  } finally {
    reader.releaseLock();
  }
}

export async function sendPythonInput(
  sessionId: string,
  data: string,
  options: { keepalive?: boolean } = {}
): Promise<boolean> {
  try {
    const res = await fetch(
      apiUrl(`api/python/session/${encodeURIComponent(sessionId)}/input`),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
        keepalive: options.keepalive,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendPythonEof(sessionId: string): Promise<boolean> {
  try {
    const res = await fetch(
      apiUrl(`api/python/session/${encodeURIComponent(sessionId)}/input`),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eof: true }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function interruptPythonSession(
  sessionId: string,
  force = false
): Promise<boolean> {
  try {
    const res = await fetch(
      apiUrl(`api/python/session/${encodeURIComponent(sessionId)}/interrupt`),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function closePythonSession(sessionId: string): Promise<void> {
  try {
    await fetch(apiUrl(`api/python/session/${encodeURIComponent(sessionId)}/close`), {
      method: 'POST',
      keepalive: true,
    });
  } catch {
    // the session will expire on its own
  }
}
