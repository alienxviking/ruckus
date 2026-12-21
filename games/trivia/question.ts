// The question shape and compact helpers for writing them (choices written correct-first).
import type { Category, Difficulty, Pic } from "./shared";

export interface Question {
  q: string;
  choices: [string, string, string, string];
  answer: number;
  cat: Category;
  diff: Difficulty;
  /** Optional picture shown above the question: big emojis, a flag, or a state's outline. */
  pic?: Pic;
}

export function q(cat: Category, diff: Difficulty, text: string, right: string, w1: string, w2: string, w3: string): Question {
  return { q: text, choices: [right, w1, w2, w3], answer: 0, cat, diff };
}

/** An emoji-picture question: `emojis` is shown big, `text` asks about it. */
export function emoji(cat: Category, diff: Difficulty, emojis: string, text: string, right: string, w1: string, w2: string, w3: string): Question {
  return { q: text, choices: [right, w1, w2, w3], answer: 0, cat, diff, pic: { kind: "emoji", text: emojis } };
}
