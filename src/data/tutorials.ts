import ch10Raw from './tutorials/ch10.json';
import ch1To3Raw from './tutorials/ch1_3.json';
import ch4Raw from './tutorials/ch4.json';
import ch5Raw from './tutorials/ch5.json';
import ch6Raw from './tutorials/ch6.json';
import ch7Raw from './tutorials/ch7.json';
import ch8Raw from './tutorials/ch8.json';
import libExamRaw from './tutorials/libExam.json';
import libFullRaw from './tutorials/libFull.json';
import type { ChapterTutorial } from '../types/tutorial';

/** 教案版本：site = 网站原有精讲；full = 资料库完整版；exam = 资料库考试复习版 */
export type TutorialEdition = 'site' | 'full' | 'exam';

const byChapter = (list: ChapterTutorial[]) => [...list].sort((a, b) => a.chapter - b.chapter);

/** 网站原有教案（1~8 + 10 章） */
export const SITE_TUTORIALS: ChapterTutorial[] = byChapter([
  ...(ch1To3Raw as ChapterTutorial[]),
  ch4Raw as ChapterTutorial,
  ch5Raw as ChapterTutorial,
  ch6Raw as ChapterTutorial,
  ch7Raw as ChapterTutorial,
  ch8Raw as ChapterTutorial,
  ch10Raw as ChapterTutorial,
]);

/** 《Python 课程资料库 · 完整版》：12 章，含选做/不考内容 */
export const LIB_FULL_TUTORIALS: ChapterTutorial[] = byChapter(libFullRaw as ChapterTutorial[]);

/** 《Python 课程资料库 · 考试复习版》：12 章，已剔除不考内容 */
export const LIB_EXAM_TUTORIALS: ChapterTutorial[] = byChapter(libExamRaw as ChapterTutorial[]);

export const TUTORIAL_EDITIONS: Array<{
  id: TutorialEdition;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'exam',
    label: '考试复习版（推荐）',
    shortLabel: '考试版',
    description: '按老师《考试说明》精简，已剔除继承多态、Pandas 分组聚合与清洗、Matplotlib 子图',
  },
  {
    id: 'full',
    label: '完整版（系统学习）',
    shortLabel: '完整版',
    description: '覆盖课程 20047 全部 24 个作业的知识点，含选做/不考内容',
  },
  {
    id: 'site',
    label: '网站精讲版',
    shortLabel: '精讲版',
    description: '原有 9 章逐行拆解教案，含 3D 闪卡与沙盒试跑联动',
  },
];

export function getTutorialsByEdition(edition: TutorialEdition): ChapterTutorial[] {
  if (edition === 'full') return LIB_FULL_TUTORIALS;
  if (edition === 'exam') return LIB_EXAM_TUTORIALS;
  return SITE_TUTORIALS;
}

/** 兼容旧引用 */
export const CHAPTER_TUTORIALS: ChapterTutorial[] = SITE_TUTORIALS;
