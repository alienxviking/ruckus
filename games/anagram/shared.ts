// Anagram Rush: constants, scoring and wire types shared by server.ts and client.tsx.
// The racks and the word list (words.ts) are server only.

export const READY_MS = 3_000;
/** Pause between racks, while everyone's words are on show. */
export const BETWEEN_MS = 12_000;
/** A participant gone this long no longer holds up an early finish. */
export const AWAY_MS = 30_000;
export const MIN_LEN = 3;
export const RACK_LEN = 7;

const POINTS = [0, 0, 0, 1, 2, 4, 6, 12];

/** 3 letters 1, 4 letters 2, 5 letters 4, 6 letters 6, all seven (the Rush word) 12. */
export function wordPoints(w: string): number {
  return POINTS[Math.min(RACK_LEN, w.length)] ?? 0;
}

/** Why `w` can't be built from the rack: a letter it lacks, one used too often, or null when it fits. */
export function rackProblem(w: string, letters: string): "letters" | "many" | null {
  const left: Record<string, number> = {};
  for (const ch of letters) left[ch] = (left[ch] ?? 0) + 1;
  let many = false;
  for (const ch of w) {
    if (!left[ch]) {
      if (!letters.includes(ch)) return "letters";
      many = true;
    } else left[ch] -= 1;
  }
  return many ? "many" : null;
}

// ---------- wire types ----------

export type RushAction = { type: "word"; r: number; w: string } | { type: "finish"; r: number };

export interface RoundSummary {
  words: number;
  pts: number;
}

export interface MyRush {
  /** Words found this rack, in the order found. */
  found: string[];
  /** Points this rack (doubles included once the rack has ended). */
  pts: number;
  /** Points over all racks so far (this one included). */
  total: number;
  finished: boolean;
  history: RoundSummary[];
}

export interface RushRow {
  id: string;
  words: number;
  pts: number;
  total: number;
  finished: boolean;
  /** Found a Rush word (all seven tiles) this rack. */
  rush: boolean;
}

export interface RevealWord {
  w: string;
  /** Points it scored (doubled when unique). */
  pts: number;
  /** Only this player found it (and there were 2+ players, so it doubled). */
  unique: boolean;
}

export interface RevealRow {
  id: string;
  words: RevealWord[];
  pts: number;
  /** Extra points from doubled words. */
  bonus: number;
}

export interface RackReveal {
  rows: RevealRow[];
  /** Common words nobody found, most common first. */
  missed: string[];
  /** The Rush word(s) nobody found (all of them, when nobody got one). */
  rushMissed: string[];
  /** Unique words doubled (2+ players). */
  doubled: boolean;
  /** How many answers the rack had. */
  count: number;
}

export interface RushView {
  phase: "ready" | "play" | "between" | "over";
  /** Current rack, 0-based. */
  round: number;
  rounds: number;
  startsAt: number;
  endsAt: number;
  roundMs: number;
  /** The seven tiles in the dealt order (shuffle is per viewer, on the client). */
  letters: string[];
  /** How many words this rack has. */
  count: number;
  me: MyRush | null;
  board: RushRow[];
  /** After a rack ends: who found what. */
  reveal: RackReveal | null;
}

export interface NoEvent {
  t: "no";
  w: string;
  why: "short" | "letters" | "many" | "word" | "dup";
}
export interface OkEvent {
  t: "ok";
  w: string;
  pts: number;
  rush: boolean;
}
/** Public: someone found a Rush word. */
export interface RushEvent {
  t: "rush";
  id: string;
}
export type AnagramEvent = NoEvent | OkEvent | RushEvent;
