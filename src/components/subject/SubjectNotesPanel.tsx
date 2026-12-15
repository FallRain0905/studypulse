import { NotebookPen, Plus, X } from 'lucide-react';
import type { NotesStoreState } from '../../types/notes';
import { createBlock, createEmptyNotePage, countNoteChars } from '../../utils/notesStorage';
import { NoteBlockEditor } from '../NoteBlockEditor';

export type NotesUpdater = (update: (prev: NotesStoreState) => NotesStoreState) => void;

/** 每个科目的每一章对应一篇平台笔记，用 sourceRef 关联，随平台笔记一起云同步。 */
const chapterNoteRef = (subjectId: string, chapter: number) => `course:${subjectId}:ch${chapter}`;

interface Props {
  subjectId: string;
  subjectName: string;
  chapter: number;
  chapterTitle: string;
  notes: NotesStoreState;
  onNotesChange: NotesUpdater;
  onClose: () => void;
}

export function SubjectNotesPanel({ subjectId, subjectName, chapter, chapterTitle, notes, onNotesChange, onClose }: Props) {
  const ref = chapterNoteRef(subjectId, chapter);
  const page = notes.pages.find(p => p.sourceRef === ref);

  function create() {
    const created = createEmptyNotePage({
      title: `${subjectName} · ${chapterTitle} 笔记`,
      icon: '📝',
      coverTone: 'sky',
      subject: 'general',
      folder: subjectName,
      tags: [subjectName],
      sourceRef: ref,
      blocks: [createBlock('paragraph', '')],
    });
    onNotesChange(prev => prev.pages.some(p => p.sourceRef === ref) ? prev : { ...prev, pages: [created, ...prev.pages] });
  }

  return <section aria-label={`${chapterTitle}笔记`}
    className="yc-panel !p-0 flex flex-col overflow-hidden xl:sticky xl:top-[8.25rem] xl:h-[calc(100dvh-9.5rem)] min-h-[24rem]">
    <header className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
      <NotebookPen size={16} className="shrink-0" style={{ color: 'var(--yc-ink)' }} />
      <div className="min-w-0 grow">
        <h2 className="font-bold text-sm truncate">{chapterTitle} · 笔记</h2>
        <p className="yc-meta truncate">
          {page ? `${countNoteChars(page)} 字 · 自动保存，可在「笔记」页统一整理` : `${subjectName} · 本章还没有笔记`}
        </p>
      </div>
      <button className="yc-btn !p-2 !min-h-0" onClick={onClose} aria-label="收起笔记"><X size={15} /></button>
    </header>
    <div className="grow overflow-y-auto px-4 py-3">
      {page ? <NoteBlockEditor key={page.id} blocks={page.blocks} readOnly={false}
        onChange={blocks => onNotesChange(prev => ({
          ...prev,
          pages: prev.pages.map(p => p.id === page.id ? { ...p, blocks, updatedAt: Date.now() } : p),
        }))} />
        : <div className="h-full min-h-60 flex flex-col items-center justify-center gap-3 text-center">
          <NotebookPen size={34} className="opacity-40" />
          <p className="yc-meta max-w-60">为本章建立一篇笔记，输入 / 呼出块菜单，支持标题、待办、代码与折叠自测卡。</p>
          <button className="yc-btn primary" onClick={create}><Plus size={16} />创建本章笔记</button>
        </div>}
    </div>
  </section>;
}
