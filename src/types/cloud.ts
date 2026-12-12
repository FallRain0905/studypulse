import type { UserProgress } from './index';
import type { Cet6Progress } from './cet6';
import type { NotesStoreState } from './notes';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: number;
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
