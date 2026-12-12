import type { UserProgress } from '../types';
import type { Cet6Progress } from '../types/cet6';
import type {
  AdminConfig,
  AdminOverview,
  AdminUserRow,
  AuthUser,
  CloudSyncedPayload,
  DriveFileMeta,
  DriveQuota,
  DriveSubject,
} from '../types/cloud';
import type { NotesStoreState } from '../types/notes';

function apiBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const DRIVE_SUBJECT_META: Record<
  DriveSubject,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  python: {
    label: 'Python 课程',
    shortLabel: 'Python',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  cet4: {
    label: 'CET-4 四级',
    shortLabel: 'CET-4',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
  },
  cet6: {
    label: 'CET-6 六级',
    shortLabel: 'CET-6',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
  math: {
    label: '线代 / 数学',
    shortLabel: '数学',
    badgeClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
  general: {
    label: '通用资料',
    shortLabel: '通用',
    badgeClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
  },
};

async function parseJsonRes<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

// ==================== AUTH API ====================

export async function fetchAuthMe(): Promise<{ user: AuthUser | null; quota: DriveQuota }> {
  const res = await fetch(`${apiBase()}/api/auth/me`, { credentials: 'include' });
  const data = await parseJsonRes<{ ok: true; user: AuthUser | null; quota: DriveQuota }>(res);
  return { user: data.user, quota: data.quota };
}

export async function registerAccount(payload: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<{ user: AuthUser; quota: DriveQuota }> {
  const res = await fetch(`${apiBase()}/api/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; user: AuthUser; quota: DriveQuota }>(res);
  return { user: data.user, quota: data.quota };
}

export async function loginAccount(payload: {
  username: string;
  password: string;
}): Promise<{ user: AuthUser; quota: DriveQuota }> {
  const res = await fetch(`${apiBase()}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; user: AuthUser; quota: DriveQuota }>(res);
  return { user: data.user, quota: data.quota };
}

export async function logoutAccount(): Promise<void> {
  await fetch(`${apiBase()}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const res = await fetch(`${apiBase()}/api/auth/password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseJsonRes<{ ok: true }>(res);
}

// ==================== CLOUD SYNC API ====================

export async function fetchCloudState(): Promise<CloudSyncedPayload | null> {
  const res = await fetch(`${apiBase()}/api/sync/state`, { credentials: 'include' });
  const data = await parseJsonRes<{ ok: true; state: CloudSyncedPayload | null }>(res);
  return data.state;
}

export async function pushCloudState(
  payload: CloudSyncedPayload,
): Promise<{ version: number; updatedAt: number }> {
  const res = await fetch(`${apiBase()}/api/sync/state`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; version: number; updatedAt: number }>(res);
  return { version: data.version, updatedAt: data.updatedAt };
}

// ==================== CLOUD DRIVE API ====================

export async function fetchDriveFiles(): Promise<{ files: DriveFileMeta[]; quota: DriveQuota }> {
  const res = await fetch(`${apiBase()}/api/drive/list`, { credentials: 'include' });
  const data = await parseJsonRes<{ ok: true; files: DriveFileMeta[]; quota: DriveQuota }>(res);
  return { files: data.files, quota: data.quota };
}

export async function uploadDriveFile(
  file: File,
  opts: { folder: string; subject: DriveSubject },
): Promise<{ file: DriveFileMeta; quota: DriveQuota }> {
  const qs = new URLSearchParams({
    name: file.name,
    folder: opts.folder || '默认资料',
    subject: opts.subject || 'general',
  });
  const res = await fetch(`${apiBase()}/api/drive/upload?${qs.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });
  const data = await parseJsonRes<{ ok: true; file: DriveFileMeta; quota: DriveQuota }>(res);
  return { file: data.file, quota: data.quota };
}

export async function updateDriveFileMeta(payload: {
  id: string;
  name?: string;
  folder?: string;
  subject?: DriveSubject;
}): Promise<DriveFileMeta> {
  const res = await fetch(`${apiBase()}/api/drive/meta`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; file: DriveFileMeta }>(res);
  return data.file;
}

export async function deleteDriveFile(id: string): Promise<DriveQuota> {
  const res = await fetch(`${apiBase()}/api/drive/file?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  const data = await parseJsonRes<{ ok: true; quota: DriveQuota }>(res);
  return data.quota;
}

export async function fetchDriveFileText(id: string): Promise<{ file: DriveFileMeta; text: string }> {
  const res = await fetch(`${apiBase()}/api/drive/text?id=${encodeURIComponent(id)}`, {
    credentials: 'include',
  });
  const data = await parseJsonRes<{ ok: true; file: DriveFileMeta; text: string }>(res);
  return { file: data.file, text: data.text };
}

export function getDriveFileUrl(id: string, download = false): string {
  const qs = new URLSearchParams({ id, ...(download ? { download: '1' } : {}) });
  return `${apiBase()}/api/drive/file?${qs.toString()}`;
}

// ==================== ADMIN MANAGEMENT API ====================

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const res = await fetch(`${apiBase()}/api/admin/overview`, { credentials: 'include' });
  const data = await parseJsonRes<{ ok: true; overview: AdminOverview }>(res);
  return data.overview;
}

export async function updateAdminConfig(payload: {
  allowRegistration?: boolean;
}): Promise<AdminConfig> {
  const res = await fetch(`${apiBase()}/api/admin/config`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; config: AdminConfig }>(res);
  return data.config;
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const res = await fetch(`${apiBase()}/api/admin/users`, { credentials: 'include' });
  const data = await parseJsonRes<{ ok: true; users: AdminUserRow[] }>(res);
  return data.users;
}

export async function updateAdminUser(payload: {
  userId: string;
  role?: 'admin' | 'user';
  disabled?: boolean;
  quotaMb?: number;
  displayName?: string;
}): Promise<AdminUserRow> {
  const res = await fetch(`${apiBase()}/api/admin/users`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonRes<{ ok: true; user: AdminUserRow }>(res);
  return data.user;
}

export async function resetAdminUserPassword(payload: {
  userId: string;
  newPassword: string;
}): Promise<void> {
  const res = await fetch(`${apiBase()}/api/admin/users/reset-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseJsonRes<{ ok: true }>(res);
}

export async function deleteAdminUser(userId: string): Promise<void> {
  const res = await fetch(`${apiBase()}/api/admin/users?id=${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJsonRes<{ ok: true }>(res);
}

// ==================== SMART LOCAL + CLOUD MERGE HELPERS ====================

export function mergeNotesStates(local: NotesStoreState, cloud: NotesStoreState | null): NotesStoreState {
  if (!cloud || !Array.isArray(cloud.pages) || cloud.pages.length === 0) return local;
  const byId = new Map(cloud.pages.map((p) => [p.id, p]));
  for (const lp of local.pages) {
    // Skip untouched default welcome page if cloud already has user notes
    if (lp.id === 'note_welcome_guide' && cloud.pages.length > 0 && !byId.has(lp.id)) {
      continue;
    }
    const existing = byId.get(lp.id);
    if (!existing || (lp.updatedAt || 0) > (existing.updatedAt || 0)) {
      byId.set(lp.id, lp);
    }
  }
  const mergedPages = [...byId.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const activeId =
    (cloud.activePageId && byId.has(cloud.activePageId) && cloud.activePageId) ||
    (local.activePageId && byId.has(local.activePageId) && local.activePageId) ||
    mergedPages[0]?.id ||
    null;
  return { pages: mergedPages, activePageId: activeId };
}

export function mergePythonProgress(local: UserProgress, cloud: UserProgress | null): UserProgress {
  if (!cloud) return local;
  const records = { ...cloud.records };
  for (const [k, rec] of Object.entries(local.records || {})) {
    const id = Number(k);
    const prev = records[id];
    if (!prev || (rec.lastTimestamp || 0) > (prev.lastTimestamp || 0)) {
      records[id] = rec;
    }
  }
  const flashcards = { ...cloud.flashcards };
  for (const [k, fc] of Object.entries(local.flashcards || {})) {
    const prev = flashcards[k];
    if (!prev || (fc.lastReviewed || 0) > (prev.lastReviewed || 0)) {
      flashcards[k] = fc;
    }
  }
  const dailyActivity = { ...cloud.dailyActivity };
  for (const [day, cnt] of Object.entries(local.dailyActivity || {})) {
    dailyActivity[day] = Math.max(dailyActivity[day] ?? 0, cnt);
  }
  const examMap = new Map(cloud.examHistory.map((e) => [e.id, e]));
  for (const e of local.examHistory || []) {
    if (!examMap.has(e.id)) examMap.set(e.id, e);
  }
  return {
    records,
    bookmarks: Array.from(new Set([...(cloud.bookmarks || []), ...(local.bookmarks || [])])),
    notes: { ...(local.notes || {}), ...(cloud.notes || {}) },
    masteredKnowledge: Array.from(
      new Set([...(cloud.masteredKnowledge || []), ...(local.masteredKnowledge || [])]),
    ),
    readTutorialSections: Array.from(
      new Set([...(cloud.readTutorialSections || []), ...(local.readTutorialSections || [])]),
    ),
    solvedLabs: Array.from(new Set([...(cloud.solvedLabs || []), ...(local.solvedLabs || [])])),
    labDrafts: { ...(local.labDrafts || {}), ...(cloud.labDrafts || {}) },
    labBlankDrafts: { ...(local.labBlankDrafts || {}), ...(cloud.labBlankDrafts || {}) },
    flashcards,
    streak: Math.max(cloud.streak || 0, local.streak || 0),
    bestStreak: Math.max(cloud.bestStreak || 0, local.bestStreak || 0),
    totalAnsweredToday: Math.max(cloud.totalAnsweredToday || 0, local.totalAnsweredToday || 0),
    dailyActivity,
    examHistory: [...examMap.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, 60),
  };
}

export function mergeCetProgress(local: Cet6Progress, cloud: Cet6Progress | null): Cet6Progress {
  if (!cloud) return local;
  const attempts = { ...cloud.attempts };
  for (const [pid, att] of Object.entries(local.attempts || {})) {
    const prev = attempts[pid];
    if (!prev || (att.updatedAt || 0) > (prev.updatedAt || 0)) {
      attempts[pid] = att;
    }
  }
  const examMap = new Map((cloud.examHistory || []).map((e) => [e.id, e]));
  for (const e of local.examHistory || []) {
    if (!examMap.has(e.id)) examMap.set(e.id, e);
  }
  const dailyActivity = { ...(cloud.dailyActivity || {}) };
  for (const [day, cnt] of Object.entries(local.dailyActivity || {})) {
    dailyActivity[day] = Math.max(dailyActivity[day] ?? 0, cnt);
  }
  return {
    attempts,
    examHistory: [...examMap.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, 80),
    bookmarks: Array.from(new Set([...(cloud.bookmarks || []), ...(local.bookmarks || [])])),
    dailyActivity,
    lastOpenedPaperId: cloud.lastOpenedPaperId || local.lastOpenedPaperId,
  };
}
