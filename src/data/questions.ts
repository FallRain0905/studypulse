import rawQuestions from './mcqQuestions.json';
import type { McqQuestion } from '../types';

/** 课程复习题库（146 题）。模拟考试题已独立成卷，见 mockExamData.ts */
export const MCQ_QUESTIONS: McqQuestion[] = rawQuestions as McqQuestion[];
