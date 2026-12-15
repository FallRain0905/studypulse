/**
 * 科目入口：线性代数（linalg）
 *
 * 数据文件都在本目录，类型见 src/types/subject.ts，规范见 docs/subject-standard.md。
 * 改完数据后跑：node scripts/validate-subject.mjs linalg --strict
 *
 * tutorials/ 6 章：行列式、矩阵及其运算、线性方程组与向量组、特征值与相似矩阵、二次型、向量空间与正交。
 * 教案与例题以「冲刺必做题」为主资料，例题为该资料 A 级题按章归入，
 * 答案经符号计算复核；与资料原答案不一致的地方已在例题的易错点与交付报告中注明。
 *
 * papers/ 5 份整卷：
 * - 2021-final：2021—2022 学年第一学期结课考试（A 卷），答案取原卷评分标准，分值与原卷一致；
 * - 2016-final、2017-final：由「试题1」「试题2」录入，与 2016、2017 年试卷为同一套题；
 * - test-3、test-4：无年份标注的试题，答案由 AI 作答，分值按卷面逐题标注。
 * 除 2021 年卷外，其余四份的答案均为 AI 作答，不是原卷答案。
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
import p2021Raw from './papers/2021-final.json';
import p2016Raw from './papers/2016-final.json';
import p2017Raw from './papers/2017-final.json';
import test3Raw from './papers/test-3.json';
import test4Raw from './papers/test-4.json';

import type {
  SubjectBundle,
  SubjectChapter,
  SubjectManifest,
  SubjectPaper,
  SubjectScope,
  SubjectTutorial,
} from '../../types/subject';

export const SUBJECT_ID = 'linalg';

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
  papers: [
    p2021Raw as SubjectPaper,
    p2016Raw as SubjectPaper,
    p2017Raw as SubjectPaper,
    test3Raw as SubjectPaper,
    test4Raw as SubjectPaper,
  ],
  knowledge: [],
};

export default SUBJECT_BUNDLE;
