import { chapter1 } from './chapter1';
import { chapter2 } from './chapter2';
import { chapter3 } from './chapter3';
import { chapter4 } from './chapter4';
import { chapter5 } from './chapter5';
import { chapter6 } from './chapter6';
import type { Chapter, Story } from './types';

export type { Beat, Camera, Chapter, Option, Story } from './types';

export const CHAPTERS: Chapter[] = [chapter1, chapter2, chapter3, chapter4, chapter5, chapter6];

/** Yoldaki sırasıyla bütün hikâyeler. */
export const STORIES: Story[] = CHAPTERS.flatMap((c) => c.stories);

export const storyById = (id: string): Story | undefined => STORIES.find((s) => s.id === id);

export const chapterOf = (id: string): Chapter =>
  CHAPTERS.find((c) => c.stories.some((s) => s.id === id)) ?? CHAPTERS[0];

/** Yolda bir sonraki, henüz oynanmamış hikâye. */
export function nextStory(done: Record<string, number>, after?: string): Story | undefined {
  const start = after ? STORIES.findIndex((s) => s.id === after) + 1 : 0;
  const ordered = [...STORIES.slice(start), ...STORIES.slice(0, start)];
  return ordered.find((s) => done[s.id] === undefined && s.id !== after);
}
