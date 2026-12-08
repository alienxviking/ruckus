// Link Up: constants, scoring and wire types shared by server.ts and client.tsx.
// The phrase list itself (pairs.ts) is server-only.

export const READY_MS = 3_000;
/** Pause between chains, while the finished chain is on screen (the player can skip it). */
export const BETWEEN_MS = 6_000;
/** A participant gone this long no longer holds up the end of the game. */
export const AWAY_MS = 30_000;

export type Level = "easy" | "normal" | "hard";
/** Words per chain (first and last are shown, the rest are hidden). */
export const LENGTHS: Record<Level, number> = { easy: 5, normal: 6, hard: 7 };

/** Points for a hidden word solved with only its first letter showing. */
export const FULL_POINTS = 10;
/** Each extra letter showing (from a wrong guess or a hint) costs this much. */
export const LETTER_COST = 3;

/** A chain's clock: generous, it's a backstop. */
export const limitFor = (hidden: number) => 75_000 + 15_000 * hidden;

/** Points for solving a word with `shown` letters showing (1 = just the first letter). */
export function wordPoints(shown: number): number {
  return Math.max(1, FULL_POINTS - LETTER_COST * (Math.max(1, shown) - 1));
}

/** How a typed guess is compared: lowercase letters only (spaces, hyphens and the rest dropped). */
export function normalize(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z]/g, "");
}

// ---------- wire types ----------

export type LinkAction =
  | { type: "guess"; c: number; p: number; w: string }
  | { type: "hint"; c: number; p: number }
  | { type: "giveup"; c: number }
  | { type: "next"; c: number };

export interface WordResult {
  w: string;
  pts: number;
  /** solved = guessed it; auto = every letter got revealed; missed = gave up or time ran out. */
  how: "solved" | "auto" | "missed";
  /** Letters that were showing when it was solved. */
  shown: number;
}

export interface ChainResult {
  /** The whole chain, first to last. */
  words: string[];
  /** One per hidden word, in order. */
  got: WordResult[];
  pts: number;
  secs: number;
  end: "linked" | "gaveup" | "time";
}

export interface Tile {
  /** The word, once known (given, solved or auto-completed); null while hidden. */
  w: string | null;
  len: number;
  /** Letters showing on a hidden word: the first letter plus any revealed. */
  shown: string;
  s: "given" | "solved" | "auto" | "active" | "locked";
  /** Points earned on this word (solved / auto). */
  pts: number;
}

export interface MyRun {
  /** Chain index (= results.length); n when done. */
  idx: number;
  /** Index (into tiles) of the word being solved. */
  pos: number;
  tiles: Tile[];
  /** When this chain's clock started (in the future during the between-chains pause). */
  startedAt: number;
  endsAt: number;
  limit: number;
  results: ChainResult[];
  /** Points over finished chains plus words solved on this one. */
  points: number;
  done: boolean;
}

export interface BoardRow {
  id: string;
  points: number;
  /** Chain they're on (n = done). */
  idx: number;
  /** Hidden words solved / total on their current chain. */
  solved: number;
  hidden: number;
  /** Words fully linked (guessed) over all chains. */
  linked: number;
  secs: number;
  done: boolean;
}

export interface LinkView {
  phase: "ready" | "play" | "over";
  startsAt: number;
  n: number;
  /** Words per chain. */
  len: number;
  board: BoardRow[];
  /** The viewer's own run (null for spectators). */
  me: MyRun | null;
  /** Spectators follow the leader. */
  watch: { id: string; run: MyRun } | null;
}

/** Private: your guess was wrong (a letter got revealed). */
export interface NoEvent {
  t: "no";
  c: number;
  p: number;
  w: string;
}
export type LinkEvent = NoEvent;
