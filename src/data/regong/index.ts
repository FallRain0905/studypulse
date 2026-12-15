/**
 * 科目入口：热工学（regong）
 *
 * 数据文件都在本目录，类型见 src/types/subject.ts，规范见 docs/subject-standard.md。
 * 改完数据后跑：node scripts/validate-subject.mjs regong --strict
 */
import manifestRaw from './subject.json';
import chaptersRaw from './chapters.json';
import scopeRaw from './scope.json';
import ch01Raw from './tutorials/ch01.json';
import ch02Raw from './tutorials/ch02.json';
import ch03Raw from './tutorials/ch03.json';
import ch04Raw from './tutorials/ch04.json';
import ch05Raw from './tutorials/ch05.json';
import ch06Raw from './tutorials/ch06.json';
import ch07Raw from './tutorials/ch07.json';
import ch08Raw from './tutorials/ch08.json';
import ch09Raw from './tutorials/ch09.json';
import ch01HomeworkRaw from './papers/ch01-homework.json';
import ch02HomeworkRaw from './papers/ch02-homework.json';
import ch03HomeworkRaw from './papers/ch03-homework.json';
import ch04HomeworkRaw from './papers/ch04-homework.json';
import ch05HomeworkRaw from './papers/ch05-homework.json';
import ch06HomeworkRaw from './papers/ch06-homework.json';
import ch07HomeworkRaw from './papers/ch07-homework.json';
import ch08HomeworkRaw from './papers/ch08-homework.json';
import ch09HomeworkRaw from './papers/ch09-homework.json';

import type { SubjectBundle, SubjectChapter, SubjectManifest } from '../../types/subject';
import type { SubjectScope } from '../../types/subject';
import type { SubjectTutorial } from '../../types/subject';
import type { SubjectPaper } from '../../types/subject';

export const SUBJECT_ID = 'regong';

export const SUBJECT_BUNDLE: SubjectBundle = {
  manifest: manifestRaw as SubjectManifest,
  chapters: chaptersRaw as SubjectChapter[],
  scope: scopeRaw as SubjectScope,
  tutorials: [
    ch01Raw as SubjectTutorial,
    ch02Raw as SubjectTutorial,
    ch03Raw as SubjectTutorial,
    ch04Raw as SubjectTutorial,
    ch05Raw as SubjectTutorial,
    ch06Raw as SubjectTutorial,
    ch07Raw as SubjectTutorial,
    ch08Raw as SubjectTutorial,
    ch09Raw as SubjectTutorial,
  ],
  mcq: [],
  flashcards: [],
  papers: [
    ch01HomeworkRaw as SubjectPaper,
    ch02HomeworkRaw as SubjectPaper,
    ch03HomeworkRaw as SubjectPaper,
    ch04HomeworkRaw as SubjectPaper,
    ch05HomeworkRaw as SubjectPaper,
    ch06HomeworkRaw as SubjectPaper,
    ch07HomeworkRaw as SubjectPaper,
    ch08HomeworkRaw as SubjectPaper,
    ch09HomeworkRaw as SubjectPaper,
  ],
  knowledge: [],
};

export default SUBJECT_BUNDLE;
