import type { TutorialEdition } from '../data/tutorials';

const TUTORIAL_MEMORY_KEY = 'studypulse_tutorial_pos_v1';

export interface TutorialMemoryState {
  chapter: number;
  scrollByKey: Record<string, number>;
  updatedAt: number;
}

const DEFAULT_MEMORY: TutorialMemoryState = {
  chapter: 4,
  scrollByKey: {},
  updatedAt: 0,
};

export function makeTutorialScrollKey(edition: TutorialEdition, chapter: number): string {
  return `${edition}:${chapter}`;
}

export function loadTutorialMemory(): TutorialMemoryState {
  try {
    const raw = localStorage.getItem(TUTORIAL_MEMORY_KEY);
    if (!raw) return { ...DEFAULT_MEMORY, scrollByKey: {} };
    const parsed = JSON.parse(raw) as Partial<TutorialMemoryState>;
    const chapter =
      typeof parsed.chapter === 'number' && Number.isFinite(parsed.chapter) && parsed.chapter >= 1
        ? Math.floor(parsed.chapter)
        : 4;
    const scrollByKey: Record<string, number> = {};
    if (parsed.scrollByKey && typeof parsed.scrollByKey === 'object') {
      for (const [k, v] of Object.entries(parsed.scrollByKey)) {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) {
          scrollByKey[k] = Math.round(n);
        }
      }
    }
    return {
      chapter,
      scrollByKey,
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return { ...DEFAULT_MEMORY, scrollByKey: {} };
  }
}

function writeTutorialMemory(next: TutorialMemoryState): void {
  try {
    localStorage.setItem(TUTORIAL_MEMORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function saveTutorialChapter(chapter: number): void {
  const cur = loadTutorialMemory();
  writeTutorialMemory({
    ...cur,
    chapter,
    updatedAt: Date.now(),
  });
}

export function saveTutorialScroll(
  edition: TutorialEdition,
  chapter: number,
  scrollY: number,
): void {
  const cur = loadTutorialMemory();
  const key = makeTutorialScrollKey(edition, chapter);
  const clamped = Math.max(0, Math.round(Number.isFinite(scrollY) ? scrollY : 0));
  writeTutorialMemory({
    chapter,
    scrollByKey: {
      ...cur.scrollByKey,
      [key]: clamped,
    },
    updatedAt: Date.now(),
  });
}

export function getTutorialScroll(edition: TutorialEdition, chapter: number): number {
  const cur = loadTutorialMemory();
  return cur.scrollByKey[makeTutorialScrollKey(edition, chapter)] ?? 0;
}
