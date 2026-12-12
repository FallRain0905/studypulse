import crypto from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

const SESSION_COOKIE = 'sp_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const USER_QUOTA_BYTES = 150 * 1024 * 1024; // 150 MB per user
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per file
const MAX_FILES_PER_USER = 200;
const GLOBAL_DRIVE_CAP_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB total drive cap across all users
const MIN_FREE_DISK_BYTES = 1536 * 1024 * 1024; // Keep at least 1.5 GB free on disk
const MAX_SYNC_BYTES = 8 * 1024 * 1024; // 8 MB sync payload max

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.csv',
  '.md',
  '.markdown',
  '.txt',
  '.py',
  '.json',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.zip',
  '.rar',
  '.7z',
  '.mp3',
  '.wav',
]);

const INLINE_SAFE_MIME = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.markdown': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.csv': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const TEXT_EXTRACTABLE_EXT = new Set(['.md', '.markdown', '.txt', '.py', '.csv', '.json']);

const DOWNLOAD_MIME = {
  ...INLINE_SAFE_MIME,
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.zip': 'application/zip',
  '.rar': 'application/vnd.rar',
  '.7z': 'application/x-7z-compressed',
};

function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  }
  return map;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

function isHttpsRequest(req) {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return Boolean(req.socket && 'encrypted' in req.socket && req.socket.encrypted);
}

function makeCookieHeader(token, maxAgeSec, secure) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function hashPassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function verifyPassword(password, salt, expectedHex) {
  const derivedHex = await hashPassword(password, salt);
  const a = Buffer.from(derivedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeDisplayFileName(rawName) {
  const trimmed = String(rawName || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .trim();
  if (!trimmed) return 'untitled.txt';
  return trimmed.slice(0, 140);
}

function sanitizeFolder(rawFolder) {
  const cleaned = String(rawFolder || '')
    .replace(/[\\:*?"<>|\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 48);
  return cleaned || '默认资料';
}

function sanitizeSubject(rawSubject) {
  const allowed = new Set(['python', 'cet4', 'cet6', 'math', 'general']);
  const s = String(rawSubject || 'general').trim().toLowerCase();
  return allowed.has(s) ? s : 'general';
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBytes) {
        settled = true;
        const err = new Error(`请求体超出上限（最大 ${Math.round(maxBytes / 1024 / 1024)} MB）`);
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('JSON 格式无效');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

async function readJsonFile(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJsonAtomic(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  await fs.writeFile(tmpPath, JSON.stringify(data), 'utf-8');
  await fs.rename(tmpPath, filePath);
}

/**
 * Zero-dependency StudyPulse Auth + Cloud Sync + Study Cloud Drive handler.
 * Works identically on Node 20+ (production server.mjs) and Vite dev middleware.
 */
export function createUserCloudHandler({ dataDir, basePrefix = '' }) {
  const normPrefix = String(basePrefix || '').replace(/\/+$/, '');
  const rootDir = path.resolve(dataDir);
  const usersPath = path.join(rootDir, 'users.json');
  const sessionsPath = path.join(rootDir, 'sessions.json');
  const stateDir = path.join(rootDir, 'state');
  const driveDir = path.join(rootDir, 'drive');

  // Serialized write queues keyed by resource path to prevent concurrent clobbering
  const queues = new Map();
  function enqueue(key, task) {
    const prev = queues.get(key) || Promise.resolve();
    const next = prev.then(task, task);
    queues.set(
      key,
      next.finally(() => {
        if (queues.get(key) === next) queues.delete(key);
      }),
    );
    return next;
  }

  // Simple sliding-window in-memory rate limiter
  const rateBuckets = new Map();
  function checkRateLimit(bucketKey, limit, windowMs) {
    const now = Date.now();
    const list = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= limit) {
      rateBuckets.set(bucketKey, list);
      return false;
    }
    list.push(now);
    rateBuckets.set(bucketKey, list);
    return true;
  }

  // Lazy-loaded in-memory caches synced atomically to disk
  let usersCache = null;
  let sessionsCache = null;

  async function ensureDirs() {
    await fs.mkdir(stateDir, { recursive: true });
    await fs.mkdir(driveDir, { recursive: true });
  }

  async function getUsers() {
    if (!usersCache) {
      await ensureDirs();
      const loaded = await readJsonFile(usersPath, { byId: {}, byName: {} });
      usersCache = {
        byId: loaded.byId && typeof loaded.byId === 'object' ? loaded.byId : {},
        byName: loaded.byName && typeof loaded.byName === 'object' ? loaded.byName : {},
      };
    }
    return usersCache;
  }

  async function persistUsers() {
    const data = await getUsers();
    await writeJsonAtomic(usersPath, data);
  }

  async function getSessions() {
    if (!sessionsCache) {
      await ensureDirs();
      const loaded = await readJsonFile(sessionsPath, {});
      sessionsCache = loaded && typeof loaded === 'object' ? loaded : {};
    }
    return sessionsCache;
  }

  async function persistSessions() {
    const sessions = await getSessions();
    const now = Date.now();
    for (const [k, v] of Object.entries(sessions)) {
      if (!v || v.expiresAt <= now) delete sessions[k];
    }
    await writeJsonAtomic(sessionsPath, sessions);
  }

  function publicUser(u) {
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName || u.username,
      createdAt: u.createdAt,
    };
  }

  async function authenticate(req) {
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE];
    if (!token) return null;
    const tokenHash = sha256(token);
    const sessions = await getSessions();
    const sess = sessions[tokenHash];
    if (!sess) return null;
    if (sess.expiresAt <= Date.now()) {
      delete sessions[tokenHash];
      void enqueue('sessions', () => persistSessions());
      return null;
    }
    const users = await getUsers();
    const user = users.byId[sess.userId];
    if (!user) return null;
    return { user, tokenHash };
  }

  function userDriveDir(userId) {
    return path.join(driveDir, userId);
  }

  function userDriveMetaPath(userId) {
    return path.join(userDriveDir(userId), 'meta.json');
  }

  function userDriveBlobPath(userId, fileId) {
    return path.join(userDriveDir(userId), 'blobs', `${fileId}.bin`);
  }

  async function loadUserDriveFiles(userId) {
    const list = await readJsonFile(userDriveMetaPath(userId), []);
    return Array.isArray(list) ? list : [];
  }

  async function buildUserQuota(userId) {
    const files = await loadUserDriveFiles(userId);
    const usedBytes = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
    return {
      usedBytes,
      limitBytes: USER_QUOTA_BYTES,
      fileCount: files.length,
      maxFiles: MAX_FILES_PER_USER,
      maxFileBytes: MAX_FILE_BYTES,
    };
  }

  async function computeGlobalDriveBytes() {
    let total = 0;
    try {
      const entries = await fs.readdir(driveDir, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isDirectory()) continue;
        const files = await loadUserDriveFiles(ent.name);
        for (const f of files) {
          total += Number(f.size) || 0;
        }
      }
    } catch {
      // ignore if empty
    }
    return total;
  }

  async function hasEnoughDiskSpace(incomingBytes) {
    try {
      if (typeof fs.statfs === 'function') {
        const st = await fs.statfs(rootDir);
        const avail = Number(st.bavail) * Number(st.bsize);
        if (Number.isFinite(avail) && avail - incomingBytes < MIN_FREE_DISK_BYTES) {
          return false;
        }
      }
    } catch {
      // statfs unsupported on some setups; global cap still applies
    }
    return true;
  }

  async function createSessionForUser(userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256(token);
    const now = Date.now();
    await enqueue('sessions', async () => {
      const sessions = await getSessions();
      sessions[tokenHash] = {
        userId,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
      };
      await persistSessions();
    });
    return token;
  }

  function stripPrefix(rawPathname) {
    if (normPrefix && rawPathname.startsWith(normPrefix)) {
      return rawPathname.slice(normPrefix.length) || '/';
    }
    return rawPathname;
  }

  /** Returns true if request was handled, false otherwise. */
  async function handle(req, res) {
    const host = req.headers.host || '127.0.0.1';
    const parsedUrl = new URL(req.url || '/', `http://${host}`);
    const cleanPath = stripPrefix(parsedUrl.pathname);

    if (
      !cleanPath.startsWith('/api/auth/') &&
      !cleanPath.startsWith('/api/sync/') &&
      !cleanPath.startsWith('/api/drive/')
    ) {
      return false;
    }

    try {
      // ==================== AUTH ENDPOINTS ====================
      if (cleanPath === '/api/auth/me' && req.method === 'GET') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 200, {
            ok: true,
            user: null,
            quota: {
              usedBytes: 0,
              limitBytes: USER_QUOTA_BYTES,
              fileCount: 0,
              maxFiles: MAX_FILES_PER_USER,
              maxFileBytes: MAX_FILE_BYTES,
            },
          });
          return true;
        }
        const quota = await buildUserQuota(auth.user.id);
        sendJson(res, 200, { ok: true, user: publicUser(auth.user), quota });
        return true;
      }

      if (cleanPath === '/api/auth/register' && req.method === 'POST') {
        const ip = getClientIp(req);
        if (!checkRateLimit(`reg:${ip}`, 10, 15 * 60 * 1000)) {
          sendJson(res, 429, { ok: false, error: '注册过于频繁，请 15 分钟后再试' });
          return true;
        }
        const body = await readJsonBody(req, 32 * 1024);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        const displayName = String(body.displayName || '').trim().slice(0, 24) || username;

        if (!/^[a-zA-Z0-9_\u4e00-\u9fa5-]{2,24}$/.test(username)) {
          sendJson(res, 400, {
            ok: false,
            error: '用户名需为 2–24 位中文、字母、数字、下划线或连字符',
          });
          return true;
        }
        if (password.length < 6 || password.length > 72) {
          sendJson(res, 400, { ok: false, error: '密码长度需在 6–72 位之间' });
          return true;
        }

        const usernameLower = username.toLowerCase();
        const created = await enqueue('users', async () => {
          const users = await getUsers();
          if (users.byName[usernameLower]) {
            return { conflict: true };
          }
          const salt = crypto.randomBytes(16).toString('hex');
          const passwordHash = await hashPassword(password, salt);
          const now = Date.now();
          const id = `u_${crypto.randomBytes(9).toString('hex')}`;
          const record = {
            id,
            username,
            usernameLower,
            displayName,
            salt,
            passwordHash,
            createdAt: now,
            updatedAt: now,
          };
          users.byId[id] = record;
          users.byName[usernameLower] = id;
          await persistUsers();
          return { user: record };
        });

        if (created.conflict) {
          sendJson(res, 409, { ok: false, error: '该用户名已被注册，请换一个或直接登录' });
          return true;
        }

        const token = await createSessionForUser(created.user.id);
        const quota = await buildUserQuota(created.user.id);
        sendJson(
          res,
          201,
          { ok: true, user: publicUser(created.user), quota },
          {
            'Set-Cookie': makeCookieHeader(
              token,
              Math.floor(SESSION_TTL_MS / 1000),
              isHttpsRequest(req),
            ),
          },
        );
        return true;
      }

      if (cleanPath === '/api/auth/login' && req.method === 'POST') {
        const ip = getClientIp(req);
        if (!checkRateLimit(`login:${ip}`, 25, 15 * 60 * 1000)) {
          sendJson(res, 429, { ok: false, error: '登录尝试过于频繁，请稍后再试' });
          return true;
        }
        const body = await readJsonBody(req, 32 * 1024);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        const users = await getUsers();
        const uid = users.byName[username.toLowerCase()];
        const user = uid ? users.byId[uid] : null;
        if (!user || !(await verifyPassword(password, user.salt, user.passwordHash))) {
          sendJson(res, 401, { ok: false, error: '用户名或密码不正确' });
          return true;
        }
        const token = await createSessionForUser(user.id);
        const quota = await buildUserQuota(user.id);
        sendJson(
          res,
          200,
          { ok: true, user: publicUser(user), quota },
          {
            'Set-Cookie': makeCookieHeader(
              token,
              Math.floor(SESSION_TTL_MS / 1000),
              isHttpsRequest(req),
            ),
          },
        );
        return true;
      }

      if (cleanPath === '/api/auth/logout' && req.method === 'POST') {
        const auth = await authenticate(req);
        if (auth) {
          await enqueue('sessions', async () => {
            const sessions = await getSessions();
            delete sessions[auth.tokenHash];
            await persistSessions();
          });
        }
        sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': makeCookieHeader('', 0, isHttpsRequest(req)) },
        );
        return true;
      }

      if (cleanPath === '/api/auth/password' && req.method === 'POST') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录' });
          return true;
        }
        const body = await readJsonBody(req, 32 * 1024);
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        if (newPassword.length < 6 || newPassword.length > 72) {
          sendJson(res, 400, { ok: false, error: '新密码长度需在 6–72 位之间' });
          return true;
        }
        const ok = await verifyPassword(currentPassword, auth.user.salt, auth.user.passwordHash);
        if (!ok) {
          sendJson(res, 400, { ok: false, error: '当前密码不正确' });
          return true;
        }
        await enqueue('users', async () => {
          const users = await getUsers();
          const u = users.byId[auth.user.id];
          if (!u) return;
          u.salt = crypto.randomBytes(16).toString('hex');
          u.passwordHash = await hashPassword(newPassword, u.salt);
          u.updatedAt = Date.now();
          await persistUsers();
        });
        sendJson(res, 200, { ok: true });
        return true;
      }

      // ==================== CLOUD SYNC ENDPOINTS ====================
      if (cleanPath === '/api/sync/state') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录以同步云端数据' });
          return true;
        }
        const userStatePath = path.join(stateDir, `${auth.user.id}.json`);

        if (req.method === 'GET') {
          const state = await readJsonFile(userStatePath, null);
          sendJson(res, 200, { ok: true, state });
          return true;
        }

        if (req.method === 'PUT' || req.method === 'POST') {
          const body = await readJsonBody(req, MAX_SYNC_BYTES);
          const now = Date.now();
          const saved = await enqueue(`state:${auth.user.id}`, async () => {
            const prev = await readJsonFile(userStatePath, null);
            const nextVersion = (prev?.version ?? 0) + 1;
            const nextState = {
              version: nextVersion,
              updatedAt: now,
              notes: body.notes ?? prev?.notes ?? null,
              pythonProgress: body.pythonProgress ?? prev?.pythonProgress ?? null,
              cet4Progress: body.cet4Progress ?? prev?.cet4Progress ?? null,
              cet6Progress: body.cet6Progress ?? prev?.cet6Progress ?? null,
            };
            await writeJsonAtomic(userStatePath, nextState);
            return nextState;
          });
          sendJson(res, 200, {
            ok: true,
            version: saved.version,
            updatedAt: saved.updatedAt,
          });
          return true;
        }
      }

      // ==================== STUDY CLOUD DRIVE ENDPOINTS ====================
      if (cleanPath === '/api/drive/list' && req.method === 'GET') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录后使用学习资料云盘' });
          return true;
        }
        const files = await loadUserDriveFiles(auth.user.id);
        const quota = await buildUserQuota(auth.user.id);
        sendJson(res, 200, {
          ok: true,
          files: [...files].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)),
          quota,
        });
        return true;
      }

      if (cleanPath === '/api/drive/upload' && req.method === 'POST') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录后再上传文件' });
          return true;
        }
        const rawName = parsedUrl.searchParams.get('name') || 'untitled.txt';
        const displayName = sanitizeDisplayFileName(rawName);
        const ext = path.extname(displayName).toLowerCase();
        if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
          sendJson(res, 400, {
            ok: false,
            error: `暂不支持该文件格式（${ext || '无扩展名'}），支持 PDF、Word/PPT/Excel、Markdown/TXT/Python、图片、音频及压缩包`,
          });
          return true;
        }

        const folder = sanitizeFolder(parsedUrl.searchParams.get('folder'));
        const subject = sanitizeSubject(parsedUrl.searchParams.get('subject'));
        const declaredLen = Number(req.headers['content-length'] || 0);
        if (declaredLen > MAX_FILE_BYTES) {
          sendJson(res, 413, {
            ok: false,
            error: `单文件不能超过 ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB`,
          });
          return true;
        }

        const quotaBefore = await buildUserQuota(auth.user.id);
        if (quotaBefore.fileCount >= MAX_FILES_PER_USER) {
          sendJson(res, 400, {
            ok: false,
            error: `单个账号最多上传 ${MAX_FILES_PER_USER} 个文件，请先清理不需要的资料`,
          });
          return true;
        }
        if (declaredLen > 0 && quotaBefore.usedBytes + declaredLen > USER_QUOTA_BYTES) {
          sendJson(res, 413, {
            ok: false,
            error: `超出个人云盘配额（上限 ${Math.round(USER_QUOTA_BYTES / 1024 / 1024)} MB）`,
          });
          return true;
        }

        const globalBytes = await computeGlobalDriveBytes();
        if (globalBytes + Math.max(declaredLen, 1) > GLOBAL_DRIVE_CAP_BYTES || !(await hasEnoughDiskSpace(Math.max(declaredLen, 1024 * 1024)))) {
          sendJson(res, 507, {
            ok: false,
            error: '服务器云盘总存储空间已达安全保护上限，请联系管理员扩容',
          });
          return true;
        }

        const fileId = `f_${crypto.randomBytes(9).toString('hex')}`;
        const blobsDir = path.join(userDriveDir(auth.user.id), 'blobs');
        await fs.mkdir(blobsDir, { recursive: true });
        const blobPath = userDriveBlobPath(auth.user.id, fileId);

        let received = 0;
        let overflowError = null;
        await new Promise((resolve, reject) => {
          const ws = createWriteStream(blobPath);
          req.on('data', (chunk) => {
            received += chunk.length;
            if (received > MAX_FILE_BYTES) {
              overflowError = `单文件不能超过 ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB`;
              ws.destroy();
              req.resume();
            } else if (quotaBefore.usedBytes + received > USER_QUOTA_BYTES) {
              overflowError = `超出个人云盘配额（上限 ${Math.round(USER_QUOTA_BYTES / 1024 / 1024)} MB）`;
              ws.destroy();
              req.resume();
            } else {
              ws.write(chunk);
            }
          });
          req.on('end', () => {
            if (overflowError) {
              resolve();
            } else {
              ws.end(() => resolve());
            }
          });
          req.on('error', (err) => {
            ws.destroy();
            reject(err);
          });
          ws.on('error', (err) => {
            if (!overflowError) reject(err);
          });
        });

        if (overflowError || received === 0) {
          await fs.unlink(blobPath).catch(() => {});
          sendJson(res, overflowError ? 413 : 400, {
            ok: false,
            error: overflowError || '上传文件为空',
          });
          return true;
        }

        const now = Date.now();
        const fileMeta = {
          id: fileId,
          name: displayName,
          folder,
          subject,
          size: received,
          ext,
          mime: DOWNLOAD_MIME[ext] || 'application/octet-stream',
          previewable: Boolean(INLINE_SAFE_MIME[ext]),
          textExtractable: TEXT_EXTRACTABLE_EXT.has(ext) && received <= 2 * 1024 * 1024,
          createdAt: now,
          updatedAt: now,
        };

        const quotaAfter = await enqueue(`drive:${auth.user.id}`, async () => {
          const files = await loadUserDriveFiles(auth.user.id);
          files.unshift(fileMeta);
          await writeJsonAtomic(userDriveMetaPath(auth.user.id), files);
          return buildUserQuota(auth.user.id);
        });

        sendJson(res, 201, { ok: true, file: fileMeta, quota: quotaAfter });
        return true;
      }

      if (cleanPath === '/api/drive/meta' && req.method === 'PATCH') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录' });
          return true;
        }
        const body = await readJsonBody(req, 32 * 1024);
        const fileId = String(body.id || '').trim();
        if (!fileId) {
          sendJson(res, 400, { ok: false, error: '缺少文件 ID' });
          return true;
        }

        const updatedFile = await enqueue(`drive:${auth.user.id}`, async () => {
          const files = await loadUserDriveFiles(auth.user.id);
          const idx = files.findIndex((f) => f.id === fileId);
          if (idx === -1) return null;
          const cur = files[idx];
          let nextName = cur.name;
          if (typeof body.name === 'string' && body.name.trim()) {
            const candidate = sanitizeDisplayFileName(body.name);
            nextName = path.extname(candidate) ? candidate : `${candidate}${cur.ext}`;
          }
          const next = {
            ...cur,
            name: nextName,
            folder: body.folder !== undefined ? sanitizeFolder(body.folder) : cur.folder,
            subject: body.subject !== undefined ? sanitizeSubject(body.subject) : cur.subject,
            updatedAt: Date.now(),
          };
          files[idx] = next;
          await writeJsonAtomic(userDriveMetaPath(auth.user.id), files);
          return next;
        });

        if (!updatedFile) {
          sendJson(res, 404, { ok: false, error: '文件不存在' });
          return true;
        }
        sendJson(res, 200, { ok: true, file: updatedFile });
        return true;
      }

      if (cleanPath === '/api/drive/file' && req.method === 'DELETE') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录' });
          return true;
        }
        const fileId = parsedUrl.searchParams.get('id') || '';
        if (!/^f_[a-f0-9]+$/.test(fileId)) {
          sendJson(res, 400, { ok: false, error: '无效的文件 ID' });
          return true;
        }

        const result = await enqueue(`drive:${auth.user.id}`, async () => {
          const files = await loadUserDriveFiles(auth.user.id);
          const exists = files.some((f) => f.id === fileId);
          if (!exists) return null;
          const remaining = files.filter((f) => f.id !== fileId);
          await writeJsonAtomic(userDriveMetaPath(auth.user.id), remaining);
          await fs.unlink(userDriveBlobPath(auth.user.id, fileId)).catch(() => {});
          return buildUserQuota(auth.user.id);
        });

        if (!result) {
          sendJson(res, 404, { ok: false, error: '文件不存在' });
          return true;
        }
        sendJson(res, 200, { ok: true, quota: result });
        return true;
      }

      if (cleanPath === '/api/drive/text' && req.method === 'GET') {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录' });
          return true;
        }
        const fileId = parsedUrl.searchParams.get('id') || '';
        const files = await loadUserDriveFiles(auth.user.id);
        const meta = files.find((f) => f.id === fileId);
        if (!meta) {
          sendJson(res, 404, { ok: false, error: '文件不存在' });
          return true;
        }
        if (!TEXT_EXTRACTABLE_EXT.has(meta.ext) || meta.size > 2 * 1024 * 1024) {
          sendJson(res, 400, { ok: false, error: '该文件不支持直接文本读取' });
          return true;
        }
        const blobPath = userDriveBlobPath(auth.user.id, fileId);
        const text = await fs.readFile(blobPath, 'utf-8');
        sendJson(res, 200, { ok: true, file: meta, text });
        return true;
      }

      if (cleanPath === '/api/drive/file' && (req.method === 'GET' || req.method === 'HEAD')) {
        const auth = await authenticate(req);
        if (!auth) {
          sendJson(res, 401, { ok: false, error: '请先登录' });
          return true;
        }
        const fileId = parsedUrl.searchParams.get('id') || '';
        const forceDownload = parsedUrl.searchParams.get('download') === '1';
        const files = await loadUserDriveFiles(auth.user.id);
        const meta = files.find((f) => f.id === fileId);
        if (!meta) {
          sendJson(res, 404, { ok: false, error: '文件不存在' });
          return true;
        }
        const blobPath = userDriveBlobPath(auth.user.id, fileId);
        if (!existsSync(blobPath)) {
          sendJson(res, 404, { ok: false, error: '文件内容丢失' });
          return true;
        }

        const stat = await fs.stat(blobPath);
        const total = stat.size;
        const canInline = !forceDownload && Boolean(INLINE_SAFE_MIME[meta.ext]);
        const contentType = canInline
          ? INLINE_SAFE_MIME[meta.ext]
          : DOWNLOAD_MIME[meta.ext] || 'application/octet-stream';
        const encodedName = encodeURIComponent(meta.name);

        res.setHeader('Content-Type', contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, max-age=600');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader(
          'Content-Disposition',
          `${canInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodedName}`,
        );
        if (canInline && meta.ext !== '.pdf') {
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
          );
        }

        const range = req.headers.range;
        if (range) {
          const match = range.match(/bytes=(\d*)-(\d*)/);
          const start = match && match[1] ? Number(match[1]) : 0;
          const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
          if (start >= total || start > end) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${total}`);
            res.end();
            return true;
          }
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          if (req.method === 'HEAD') {
            res.end();
            return true;
          }
          createReadStream(blobPath, { start, end }).pipe(res);
          return true;
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', String(total));
        if (req.method === 'HEAD') {
          res.end();
          return true;
        }
        createReadStream(blobPath).pipe(res);
        return true;
      }

      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return true;
    } catch (err) {
      const code = Number(err?.statusCode) || 500;
      sendJson(res, code, {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
      return true;
    }
  }

  return { handle };
}
