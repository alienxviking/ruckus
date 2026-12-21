// Doppelword: constants, scoring and wire types shared by server.ts and client.tsx.

export const READY_MS = 3_000;
/** Pause between phrases, while your result is on screen. */
export const BETWEEN_MS = 3_500;
/** Time allowed per phrase. */
export const LIMIT_MS = 90_000;
/** A participant gone this long no longer holds up the end of the game. */
export const AWAY_MS = 30_000;

/** Guesses per phrase (guesses whose words start with different letters are free). */
export const GUESSES = 2;
/** Shared pools for the whole game: a letter hint shows the twist's first letter, a boost the next letter of both words. */
export const HINTS = 3;
export const BOOSTS = 2;

/** Points for a solve on the first / second guess. */
export const FIRST_PTS = 100;
export const SECOND_PTS = 60;
/** Bonus for a valid twist that isn't the intended one. */
export const CREATIVE_PTS = 20;
/** Each revealed letter (hint or boost) on a phrase costs this much of its points. */
export const REVEAL_COST = 15;

export function phrasePoints(ok: boolean, guessNo: number, creative: boolean, reveals: number, msLeft: number): number {
  if (!ok) return 0;
  const base = guessNo <= 1 ? FIRST_PTS : SECOND_PTS;
  const speed = Math.round(10 * Math.max(0, Math.min(1, msLeft / LIMIT_MS)));
  return Math.max(10, base + (creative ? CREATIVE_PTS : 0) - REVEAL_COST * reveals) + speed;
}

// ---------- wire types ----------

export type DoppelAction =
  | { type: "guess"; p: number; a: string; n: string }
  | { type: "hint"; p: number }
  | { type: "boost"; p: number }
  | { type: "skip"; p: number };

export interface PhraseResult {
  ok: boolean;
  clue: [string, string];
  /** What they solved it with (null when missed). */
  got: string | null;
  answer: string;
  creative: boolean;
  points: number;
  /** A few other valid twists. */
  alts: string[];
  tries: number;
}

export interface MyRun {
  idx: number;
  clue: [string, string];
  /** Letters of the intended twist revealed so far, per word. */
  shown: [string, string];
  /** Wrong guesses on this phrase. */
  misses: string[];
  guessesLeft: number;
  hintsLeft: number;
  boostsLeft: number;
  /** True when a hint can still be used on this phrase (nothing revealed yet). */
  canHint: boolean;
  canBoost: boolean;
  startedAt: number;
  endsAt: number;
  results: PhraseResult[];
  total: number;
  done: boolean;
}

export interface BoardRow {
  id: string;
  total: number;
  idx: number;
  solved: number;
  done: boolean;
}

export interface DoppelView {
  phase: "ready" | "play" | "over";
  startsAt: number;
  n: number;
  board: BoardRow[];
  me: MyRun | null;
  watch: { id: string; run: MyRun } | null;
}

/** Private: feedback on a guess that didn't solve the phrase. */
export interface NoEvent {
  t: "no";
  why: "letters" | "clue" | "wrong" | "repeat";
  guess: string;
}
export type DoppelEvent = NoEvent;
