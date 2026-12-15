/**
 * 科目入口：大学化学（dahua）
 *
 * 数据文件都在本目录，类型见 src/types/subject.ts，规范见 docs/subject-standard.md。
 * 改完数据后跑：node scripts/validate-subject.mjs dahua --strict
 *
 * 章节号对照：网站 1~6 章按课件顺序连续编号，与教材章号存在错位——
 * 课件第 2、3、4 章分别对应教材第 4、2、3 章，映射记在 chapters.json 的 sourceNo。
 *
 * 本科目只启用 chapters / scope / tutorials：课件是讲义，没有整套试卷，
 * 因此不设 papers、mcq、flashcards、knowledge。
 * 教案中的例题解答为依据课件的独立演算（课件多数题目只给题不给答案），
 * 各例题的 source 已注明页码，使用前请与课堂讲授核对。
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

import type {
  SubjectBundle,
  SubjectChapter,
  SubjectManifest,
  SubjectScope,
  SubjectTutorial,
} from '../../types/subject';

export const SUBJECT_ID = 'dahua';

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
  ],
  mcq: [],
  flashcards: [],
  papers: [],
  knowledge: [],
};

export default SUBJECT_BUNDLE;
