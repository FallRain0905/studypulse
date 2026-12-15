/**
 * 科目入口：油层物理（youceng）
 *
 * 数据文件都在本目录，类型见 src/types/subject.ts，规范见 docs/subject-standard.md。
 * 改完数据后跑：node scripts/validate-subject.mjs youceng --strict
 *
 * 章节号对照：网站 1~9 章 ← 课件第 01~06、08~10 章（课件缺第 07 章）。
 * 教案与试卷的答案由 AI 依据课件作答，不是原卷答案，使用时请核对。
 *
 * papers/ 里 6 份卷子：
 * - 2026-unit1~3：2026 年第一/二/三单元测试题，分值与原卷一致；
 * - collection-1~3：来源为无标题 Word 题集，分值按同课程结构推定，详见各卷 notes。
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
import unit1Raw from './papers/2026-unit1.json';
import unit2Raw from './papers/2026-unit2.json';
import unit3Raw from './papers/2026-unit3.json';
import collection1Raw from './papers/collection-1.json';
import collection2Raw from './papers/collection-2.json';
import collection3Raw from './papers/collection-3.json';

import type {
  SubjectBundle,
  SubjectChapter,
  SubjectManifest,
  SubjectPaper,
  SubjectScope,
  SubjectTutorial,
} from '../../types/subject';

export const SUBJECT_ID = 'youceng';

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
    unit1Raw as SubjectPaper,
    unit2Raw as SubjectPaper,
    unit3Raw as SubjectPaper,
    collection1Raw as SubjectPaper,
    collection2Raw as SubjectPaper,
    collection3Raw as SubjectPaper,
  ],
  knowledge: [],
};

export default SUBJECT_BUNDLE;
