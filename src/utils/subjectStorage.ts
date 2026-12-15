import type { SubjectPaper, SubjectPaperQuestion } from '../types/subject';

export type SubjectPage =
  | { tab: 'overview' }
  | { tab: 'tutorials' }
  | { tab: 'papers'; paperId?: string; reviewId?: string };

export interface PaperDraft {
  answers: Record<string, string[]>;
  questionId: string;
  updatedAt: number;
}

export interface PaperReview extends PaperDraft {
  id: string;
  paperId: string;
  title: string;
  scores: Record<string, number>;
}

export interface SubjectProgress {
  read: string[];
  position: { chapter: number; part: string };
  drafts: Record<string, PaperDraft>;
  history: PaperReview[];
}

const emptyProgress = (): SubjectProgress => ({ read: [], position: { chapter: 1, part: '' }, drafts: {}, history: [] });

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function sanitizeRead(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const read: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item || seen.has(item)) continue;
    seen.add(item);
    read.push(item);
  }
  return read;
}

function sanitizePosition(value: unknown): SubjectProgress['position'] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const position = value as Record<string, unknown>;
    const chapter = position.chapter;
    if (typeof chapter === 'number' && Number.isInteger(chapter) && chapter >= 1) {
      return { chapter, part: typeof position.part === 'string' ? position.part : '' };
    }
  }
  return { chapter: 1, part: '' };
}

function sanitizeAnswers(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries: Array<[string, string[]]> = [];
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!id || !Array.isArray(raw) || !raw.every(item => typeof item === 'string')) continue;
    entries.push([id, raw as string[]]);
  }
  return Object.fromEntries(entries);
}

function sanitizeScores(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries: Array<[string, number]> = [];
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!id || !isNonNegativeNumber(raw)) continue;
    entries.push([id, raw]);
  }
  return Object.fromEntries(entries);
}

function sanitizeDraft(value: unknown): PaperDraft | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const draft = value as Record<string, unknown>;
  if (typeof draft.questionId !== 'string' || !isNonNegativeNumber(draft.updatedAt)) return null;
  return { answers: sanitizeAnswers(draft.answers), questionId: draft.questionId, updatedAt: draft.updatedAt };
}

function sanitizeDrafts(value: unknown): Record<string, PaperDraft> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries: Array<[string, PaperDraft]> = [];
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!id) continue;
    const draft = sanitizeDraft(raw);
    if (draft) entries.push([id, draft]);
  }
  return Object.fromEntries(entries);
}

function sanitizeReview(value: unknown): PaperReview | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const review = value as Record<string, unknown>;
  if (typeof review.id !== 'string' || !review.id) return null;
  if (typeof review.paperId !== 'string' || !review.paperId) return null;
  if (typeof review.title !== 'string') return null;
  if (typeof review.questionId !== 'string' || !isNonNegativeNumber(review.updatedAt)) return null;
  return {
    id: review.id,
    paperId: review.paperId,
    title: review.title,
    questionId: review.questionId,
    updatedAt: review.updatedAt,
    answers: sanitizeAnswers(review.answers),
    scores: sanitizeScores(review.scores),
  };
}

function sanitizeHistory(value: unknown): PaperReview[] {
  if (!Array.isArray(value)) return [];
  const history: PaperReview[] = [];
  for (const raw of value) {
    const review = sanitizeReview(raw);
    if (review) history.push(review);
  }
  return history;
}

export function loadSubjectProgress(storageKey: string): SubjectProgress {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyProgress();
    const stored = data as Record<string, unknown>;
    return {
      read: sanitizeRead(stored.read),
      position: sanitizePosition(stored.position),
      drafts: sanitizeDrafts(stored.drafts),
      history: sanitizeHistory(stored.history),
    };
  } catch {
    return emptyProgress();
  }
}

export function saveSubjectProgress(storageKey: string, progress: SubjectProgress) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function answered(q: SubjectPaperQuestion, values: string[] = []) {
  return Array.from({ length: q.blanks?.length ?? 1 }, (_, i) => values[i]?.trim()).every(Boolean);
}

export function sameAnswer(input: string, expected: string) {
  const normalize = (s: string) => s.normalize('NFKC').replace(/\s+/g, '');
  return normalize(input) === normalize(expected);
}

// 未自评的主观题保留为 undefined，不能按零分计入最终成绩。
export function autoScore(q: SubjectPaperQuestion, points: number, values: string[] = []) {
  if (q.type === 'subjective') return undefined;
  if (q.type === 'fill-blank') {
    const keys = q.blanks ?? [];
    if (!keys.length) return 0;
    const hits = keys.filter((key, i) => sameAnswer(values[i] ?? '', key)).length;
    return points * hits / keys.length;
  }
  return values[0] && values[0] === q.answer ? points : 0;
}

export function summarize(paper: SubjectPaper, review: PaperReview) {
  let earned = 0;
  let pending = 0;
  for (const section of paper.sections) {
    for (const q of section.questions) {
      const points = q.score ?? section.each;
      const manual = review.scores[q.id];
      const score = typeof manual === 'number' && Number.isFinite(manual)
        ? Math.min(Math.max(manual, 0), points)
        : autoScore(q, points, review.answers[q.id]);
      if (score === undefined) pending += points;
      else earned += score;
    }
  }
  return { earned, pending };
}
