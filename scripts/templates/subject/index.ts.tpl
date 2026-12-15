/**
 * 科目入口：__NAME__（__ID__）
 *
 * 由 scripts/new-subject.mjs 生成骨架。数据文件都在本目录，类型见 src/types/subject.ts，
 * 规范见 docs/subject-standard.md。改完数据后跑：node scripts/validate-subject.mjs __ID__
 */
import manifestRaw from './subject.json';
import chaptersRaw from './chapters.json';
// @if scope
import scopeRaw from './scope.json';
// @endif
// @if mcq
import mcqRaw from './mcq.json';
// @endif
// @if flashcards
import flashcardsRaw from './flashcards.json';
// @endif
// @if knowledge
import knowledgeRaw from './knowledge.json';
// @endif
// @if tutorials
// 新增章节时按同样方式追加 import，并在下面的数组里加一项
import ch01Raw from './tutorials/ch01.json';
// @endif
// @if papers
// 新增试卷时按同样方式追加 import，并在下面的数组里加一项
import sampleRaw from './papers/sample.json';
// @endif

import type { SubjectBundle, SubjectChapter, SubjectManifest } from '../../types/subject';
// @if scope
import type { SubjectScope } from '../../types/subject';
// @endif
// @if mcq
import type { SubjectMcq } from '../../types/subject';
// @endif
// @if flashcards
import type { SubjectFlashcard } from '../../types/subject';
// @endif
// @if knowledge
import type { SubjectKnowledgePoint } from '../../types/subject';
// @endif
// @if tutorials
import type { SubjectTutorial } from '../../types/subject';
// @endif
// @if papers
import type { SubjectPaper } from '../../types/subject';
// @endif

export const SUBJECT_ID = '__ID__';

export const SUBJECT_BUNDLE: SubjectBundle = {
  manifest: manifestRaw as SubjectManifest,
  chapters: chaptersRaw as SubjectChapter[],
  // @if scope
  scope: scopeRaw as SubjectScope,
  // @else
  scope: null,
  // @endif
  // @if tutorials
  tutorials: [ch01Raw as SubjectTutorial],
  // @else
  tutorials: [],
  // @endif
  // @if mcq
  mcq: mcqRaw as SubjectMcq[],
  // @else
  mcq: [],
  // @endif
  // @if flashcards
  flashcards: flashcardsRaw as SubjectFlashcard[],
  // @else
  flashcards: [],
  // @endif
  // @if papers
  papers: [sampleRaw as SubjectPaper],
  // @else
  papers: [],
  // @endif
  // @if knowledge
  knowledge: knowledgeRaw as SubjectKnowledgePoint[],
  // @else
  knowledge: [],
  // @endif
};

export default SUBJECT_BUNDLE;
