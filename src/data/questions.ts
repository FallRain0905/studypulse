import rawQuestions from './mcqQuestions.json';
import { MOCK_EXAM_MCQ } from './mockExamData';
import type { McqQuestion } from '../types';

const base = rawQuestions as McqQuestion[];

/** 课程复习题库（146 题）+ 2026 秋季模拟考试单选（20 题） */
export const MCQ_QUESTIONS: McqQuestion[] = [...base, ...MOCK_EXAM_MCQ];
