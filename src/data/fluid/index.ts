/**
 * 科目入口：流体力学（fluid）
 *
 * 由 scripts/new-subject.mjs 生成骨架，整理自中国石油大学《流体力学》七章课件照片。
 * 数据文件都在本目录，类型见 src/types/subject.ts，规范见 docs/subject-standard.md。
 * 改完数据后跑：node scripts/validate-subject.mjs fluid --strict
 *
 * 本科目启用 chapters / scope / tutorials / papers：
 * - tutorials：7 章课件教案精讲与典型例题；
 * - papers：按课堂概念测试与各章计算/推导习题拆分的 4 套专项题集（collection-1 ~ collection-4），
 *   以及《工程流体力学（第 3 版）》（陈卓如主编）第 1 章至第 13 章全部教材习题（textbook-ch01 ~ textbook-ch13）。
 * 原课件未附答案或含印刷笔误的题目均已核验演算并标明出处。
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
import collection1Raw from './papers/collection-1.json';
import collection2Raw from './papers/collection-2.json';
import collection3Raw from './papers/collection-3.json';
import collection4Raw from './papers/collection-4.json';
import textbookCh01Raw from './papers/textbook-ch01.json';
import textbookCh02Raw from './papers/textbook-ch02.json';
import textbookCh03Raw from './papers/textbook-ch03.json';
import textbookCh04Raw from './papers/textbook-ch04.json';
import textbookCh05Raw from './papers/textbook-ch05.json';
import textbookCh06Raw from './papers/textbook-ch06.json';
import textbookCh07Raw from './papers/textbook-ch07.json';
import textbookCh08Raw from './papers/textbook-ch08.json';
import textbookCh09Raw from './papers/textbook-ch09.json';
import textbookCh10Raw from './papers/textbook-ch10.json';
import textbookCh11Raw from './papers/textbook-ch11.json';
import textbookCh12Raw from './papers/textbook-ch12.json';
import textbookCh13Raw from './papers/textbook-ch13.json';

import type {
  SubjectBundle,
  SubjectChapter,
  SubjectManifest,
  SubjectPaper,
  SubjectScope,
  SubjectTutorial,
} from '../../types/subject';

export const SUBJECT_ID = 'fluid';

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
  ],
  mcq: [],
  flashcards: [],
  papers: [
    collection1Raw as SubjectPaper,
    collection2Raw as SubjectPaper,
    collection3Raw as SubjectPaper,
    collection4Raw as SubjectPaper,
    textbookCh01Raw as SubjectPaper,
    textbookCh02Raw as SubjectPaper,
    textbookCh03Raw as SubjectPaper,
    textbookCh04Raw as SubjectPaper,
    textbookCh05Raw as SubjectPaper,
    textbookCh06Raw as SubjectPaper,
    textbookCh07Raw as SubjectPaper,
    textbookCh08Raw as SubjectPaper,
    textbookCh09Raw as SubjectPaper,
    textbookCh10Raw as SubjectPaper,
    textbookCh11Raw as SubjectPaper,
    textbookCh12Raw as SubjectPaper,
    textbookCh13Raw as SubjectPaper,
  ],
  knowledge: [],
};

export default SUBJECT_BUNDLE;
