/**
 * 科目模板（统一标准）的类型契约。
 *
 * 规范正文见 docs/subject-standard.md，机器校验见 scripts/validate-subject.mjs。
 * Python 科目是参考实现，但它平铺在 src/data/ 下并保留着自己的历史字段
 * （isExamScope、chapterTitle、数字题目 ID），新科目不要照抄。
 */
import type { ChapterMeta, OptionKey } from './index';
import type { CheatsheetItem, TutorialSection, WorkedExample } from './tutorial';

export type SubjectAccent = ChapterMeta['accent'];

export type SubjectFormula = 'none' | 'latex';

/** 一个科目可以启用的内容模块。`labs`（代码实验）只有 Python 有运行器，不在其中。 */
export type SubjectModule =
  | 'chapters'
  | 'scope'
  | 'tutorials'
  | 'mcq'
  | 'flashcards'
  | 'papers'
  | 'knowledge';

/** subject.json */
export interface SubjectManifest {
  /** 小写 kebab-case；不得与 SubjectId / NoteSubject / DriveSubject 已有值重复 */
  id: string;
  /** 完整名称，如「线性代数」 */
  name: string;
  /** 侧栏与标签用的短名，如「线代」 */
  shortName: string;
  accent: SubjectAccent;
  /** lucide-react 的 PascalCase 图标名，如 `Sigma` */
  icon: string;
  /** 本科目所有内容 ID 的统一前缀，如 `linalg-` */
  idPrefix: string;
  /** 公式书写约定：latex 表示正文用 $…$ / $$…$$ 存 LaTeX 源码 */
  formula: SubjectFormula;
  modules: Record<SubjectModule, boolean>;
  /** 本地进度键，固定为 `studypulse_<id>_progress_v1` */
  storageKey: string;
  /** 原始资料目录（仅作溯源，资料本身不进仓库） */
  source?: string;
}

/** chapters.json */
export interface SubjectChapter {
  /** 从 1 开始连续编号 */
  chapter: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  accent: SubjectAccent;
  icon: string;
  summary: string;
  /** 原始资料里的章号 / 章名，仅在资料章号与本章号不一致时填写 */
  sourceNo?: number;
  sourceTitle?: string;
}

/** scope.json —— 考试范围的唯一来源 */
export interface SubjectScopeItem {
  no: number;
  title: string;
  detail: string;
  /** 对应章号；空数组表示跨章 */
  chapters: number[];
  /** 明确不考的内容 */
  excluded?: string;
}

export interface SubjectScope {
  /** 固定为「全部章节范围」 */
  label: string;
  items: SubjectScopeItem[];
  /** 不针对备考但允许使用的章 */
  optionalChapters: number[];
  notes: string[];
}

/** mcq.json —— 日常题库，只放零散练习题 */
export interface SubjectMcq {
  id: string;
  chapter: number;
  /** 小节标题，如「1.2 行列式的性质」 */
  section: string;
  stem: string;
  /** 题面附带的代码 / 公式块，没有则为 null */
  code: string | null;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  explanation: string;
  /** 「第 N 章 章节名 · 练习题 N」，不得出现平台作业编号 */
  source: string;
}

/** flashcards.json */
export interface SubjectFlashcard {
  id: string;
  chapter: number;
  tag: string;
  front: string;
  frontCode?: string;
  back: string;
  backCode?: string;
  tip?: string;
}

/** tutorials/chNN.json —— 一章一文件，结构沿用 ChapterTutorial（去掉 isExamScope） */
export interface SubjectTutorial {
  chapter: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  learningGoals: string[];
  intro: string;
  sections: TutorialSection[];
  workedExamples: WorkedExample[];
  summaryCheatsheet: CheatsheetItem[];
}

/** knowledge.json（可选模块） */
export interface SubjectKnowledgePoint {
  id: string;
  chapter: number;
  title: string;
  summary: string;
  bullets: string[];
  examples: Array<{ title: string; content: string; note?: string }>;
  pitfall?: string;
}

/** papers/<paperId>.json —— 整套试卷独立成卷 */
export type SubjectQuestionType = 'mcq' | 'true-false' | 'fill-blank' | 'subjective';

export interface SubjectQuestionImage {
  /** 相对于 public/ 的静态资源路径，如 subjects/fluid/fig_1_11_1.png */
  src: string;
  caption?: string;
}

export interface SubjectPaperQuestion {
  /** `<idPrefix><paperId>-qN` */
  id: string;
  chapter: number;
  /** 必须与所属大题的 type 一致 */
  type: SubjectQuestionType;
  /** 不填则按所属大题的 each 计分 */
  score?: number;
  stem: string;
  /** 题目附带插图（相对 public/ 路径） */
  images?: SubjectQuestionImage[];
  /** mcq：三个或四个选项 */
  options?: Partial<Record<OptionKey, string>>;
  /** mcq：正确选项；true-false：T（正确）或 F（错误） */
  answer?: OptionKey | 'T' | 'F';
  /** fill-blank：按顺序给出每个空的答案 */
  blanks?: string[];
  /** fill-blank / subjective：完整参考答案 */
  referenceAnswer?: string;
  explanation: string;
  source: string;
}

export interface SubjectPaperSection {
  id: string;
  /** 卷面大题号，如「一」「二」 */
  no: string;
  name: string;
  type: SubjectQuestionType;
  /** 每题分值 */
  each: number;
  /** 本大题总分，必须等于各题得分之和 */
  total: number;
  questions: SubjectPaperQuestion[];
}

export interface SubjectPaper {
  /** 与文件名一致，小写 kebab-case */
  paperId: string;
  title: string;
  totalScore: number;
  durationMinutes: number;
  sections: SubjectPaperSection[];
  notes?: string[];
}

/** index.ts 的导出形状 */
export interface SubjectBundle {
  manifest: SubjectManifest;
  chapters: SubjectChapter[];
  scope: SubjectScope | null;
  tutorials: SubjectTutorial[];
  mcq: SubjectMcq[];
  flashcards: SubjectFlashcard[];
  papers: SubjectPaper[];
  knowledge: SubjectKnowledgePoint[];
}
