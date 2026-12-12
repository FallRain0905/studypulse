import type { UserProgress } from './index';
import type { Cet6Progress } from './cet6';
import type { NotesStoreState } from './notes';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'user';
  isAdmin: boolean;
  createdAt: number;
}

export interface AdminServerInfo {
  hostname: string;
  platform: string;
  release: string;
  arch: string;
  nodeVersion: string;
  cpuCount: number;
  cpuModel: string;
  loadAvg: number[];
  memTotalBytes: number;
  memFreeBytes: number;
  memUsedBytes: number;
  memUsedPct: number;
  processRssBytes: number;
  heapUsedBytes: number;
  processUptimeSec: number;
  hostUptimeSec: number;
  dataDir: string;
}

export interface AdminDiskInfo {
  totalBytes: number;
  freeBytes: number;
  availBytes: number;
  usedBytes: number;
  usedPct: number;
}

export interface AdminStats {
  userCount: number;
  adminCount: number;
  disabledCount: number;
  activeSessionCount: number;
  totalNotes: number;
  totalDriveFiles: number;
  totalDriveBytes: number;
  globalDriveCapBytes: number;
  minFreeDiskBytes: number;
}

export interface AdminConfig {
  allowRegistration: boolean;
  updatedAt: number;
}

export interface AdminOverview {
  timestamp: number;
  server: AdminServerInfo;
  disk: AdminDiskInfo | null;
  stats: AdminStats;
  config: AdminConfig;
}

export interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  role: 'admin' | 'user';
  isAdmin: boolean;
  isBuiltInAdmin: boolean;
  disabled: boolean;
  createdAt: number;
  updatedAt: number;
  lastSyncedAt: number | null;
  noteCount: number;
  pythonAnswered: number;
  cet4Submitted: number;
  cet6Submitted: number;
  driveFileCount: number;
  driveUsedBytes: number;
  quotaBytes: number;
  activeSessions: number;
}

export interface DriveQuota {
  usedBytes: number;
  limitBytes: number;
  fileCount: number;
  maxFiles: number;
  maxFileBytes: number;
}

export type DriveSubject = 'python' | 'cet4' | 'cet6' | 'math' | 'general';

export interface DriveFileMeta {
  id: string;
  name: string;
  folder: string;
  subject: DriveSubject;
  size: number;
  ext: string;
  mime: string;
  previewable: boolean;
  textExtractable: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CloudSyncedPayload {
  version?: number;
  updatedAt?: number;
  notes: NotesStoreState | null;
  pythonProgress: UserProgress | null;
  cet4Progress: Cet6Progress | null;
  cet6Progress: Cet6Progress | null;
}

export type CloudSyncStatus = 'guest' | 'loading' | 'syncing' | 'synced' | 'error';
