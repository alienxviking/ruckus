// Anagram Rush's racks and dictionary (server only).

import { COMMON, EXTRA, RACKS } from "./words";
import { rackProblem } from "./shared";

export interface Rack {
  /** Index into the rack list (for "don't repeat" memory). */
  id: number;
  /** The seven-letter word the rack was dealt from. */
  word: string;
  /** Its letters, shuffled (the same for everyone). */
  letters: string[];
  /** Every accepted answer: common ones first (most common first), then the rest A-Z. */
  answers: string[];
  /** How many of `answers` (from the front) are common enough to reveal as missed. */
  common: number;
}

let racks: string[] | null = null;
let common: string[] | null = null;
let extra: string[] | null = null;

function lists() {
  if (!racks || !common || !extra) {
    racks = RACKS.split(" ").filter(Boolean);
    common = COMMON.split(" ").filter(Boolean);
    extra = EXTRA.split(" ").filter(Boolean);
  }
  return { racks, common, extra };
}

export function rackCount(): number {
  return lists().racks.length;
}

/** Every accepted word, common ones first. */
export function allWords(): string[] {
  const { common, extra } = lists();
  return [...common, ...extra];
}

/** Answers for a rack word: every listed word of 3+ letters its tiles can make. */
export function answersFor(word: string): { answers: string[]; common: number } {
  const { common, extra } = lists();
  const set = new Set(word);
  const fits = (w: string) => w.length >= 3 && w.length <= word.length && [...w].every((c) => set.has(c)) && rackProblem(w, word) === null;
  const a = common.filter(fits);
  return { answers: [...a, ...extra.filter(fits)], common: a.length };
}

export function makeRack(id: number, random: () => number): Rack {
  const word = lists().racks[id];
  const letters = [...word];
  // Deal order is part of the rack (same for everyone); never hand out the word itself.
  for (let tries = 0; tries < 10 && letters.join("") === word; tries++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
  }
  return { id, word, letters, ...answersFor(word) };
}

/** `count` different rack ids, avoiding `recent` when it can. */
export function pickRacks(count: number, random: () => number, recent: Set<number>): number[] {
  const n = rackCount();
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    let id = 0;
    for (let attempt = 0; attempt < 300; attempt++) {
      id = Math.min(n - 1, Math.floor(random() * n));
      if (!out.includes(id) && (attempt >= 250 || !recent.has(id))) break;
    }
    out.push(id);
  }
  return out;
}
