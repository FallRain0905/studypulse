export type NoteSubject = 'python' | 'cet4' | 'cet6' | 'general';

export type NoteCoverTone = 'none' | 'amber' | 'emerald' | 'sky' | 'violet' | 'rose';

export type NoteCalloutTone = 'amber' | 'emerald' | 'sky' | 'rose';

export type NoteBlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'numbered'
  | 'todo'
  | 'callout'
  | 'code'
  | 'quote'
  | 'toggle'
  | 'divider';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  content: string;
  /** Used by 'todo' blocks */
  checked?: boolean;
  /** Used by 'callout' blocks */
  tone?: NoteCalloutTone;
  icon?: string;
  /** Used by 'code' blocks */
  language?: 'python' | 'text' | 'bash' | 'sql' | 'math';
  /** Used by 'toggle' collapsible recall blocks */
  details?: string;
  expanded?: boolean;
}

export interface NotePage {
  id: string;
  title: string;
  icon: string;
  coverTone: NoteCoverTone;
  subject: NoteSubject;
  folder: string;
  tags: string[];
  pinned: boolean;
  sourceRef?: string;
  blocks: NoteBlock[];
  createdAt: number;
  updatedAt: number;
}

export interface NotesStoreState {
  pages: NotePage[];
  activePageId: string | null;
}

export interface NoteClipPayload {
  title: string;
  subject: NoteSubject;
  folder: string;
  tags?: string[];
  sourceRef?: string;
  icon?: string;
  blocks: NoteBlock[];
}
