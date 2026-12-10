// Locked Room: constants, wire types and small helpers shared by the server and the client.
//
// The team is locked in and races one clock. The room is a chain of locks. Each puzzle lock
// has one holder (who works the controls) and its answer is split into pieces held on the
// other players' phones. The last lock is a door with a lever on every phone: everyone has
// to pull within the same second.

export const INTRO_MS = 7_000;
export const END_MS = 0;
/** Seconds lost for a wrong try. */
export const PENALTY_MS = 15_000;
/** Every lever must be pulled within this long of the first one. */
export const LEVER_WINDOW_MS = 1_200;
export const SAFE_DIGITS = 3;
export const SYMBOL_LEN = 4;
export const KEYPAD = 6;
export const GRID = 4;
/** Shapes drawn by the client (index = shape id). */
export const SHAPES = ["moon", "star", "diamond", "flower", "triangle", "spiral", "heart", "bolt"] as const;
export type Shape = (typeof SHAPES)[number];

export type Kind = "safe" | "symbols" | "lights" | "levers";

export interface Theme {
  title: string;
  emoji: string;
  blurb: string;
  names: Record<Kind, string>;
  /** Clutter for the counting scenes (the first few are also counted). */
  clutter: string[];
}

/** What a piece holder sees. */
export type Piece =
  | { kind: "safe"; digit: number; target: string; scene: string[] }
  | { kind: "symbols"; slots: (number | null)[] }
  | { kind: "lights"; cells: number[] };

export type Phase = "intro" | "play" | "escaped" | "trapped";

export interface LockView {
  kind: Kind;
  name: string;
  /** Who works this lock (puzzles); everyone with a lever (levers). */
  holders: string[];
  /** Who has a piece of the answer. */
  helpers: string[];
  /** The holder's live input, visible to everyone so helpers can guide them. */
  digits: number[] | null;
  keypad: number[] | null;
  entered: number[] | null;
  lit: boolean[] | null;
  /** Levers pulled right now (server time of the pull, by holder). */
  pulled: string[] | null;
  /** Pieces read aloud by practice bots (bots can't talk, so their notes are public). */
  botPieces: { by: string; piece: Piece }[];
}

export interface LockedRoomView {
  phase: Phase;
  theme: Theme;
  endsAt: number;
  totalMs: number;
  startedAt: number;
  /** Lock index in progress (= locks.length once escaped). */
  cur: number;
  count: number;
  kinds: Kind[];
  /** Time each lock opened (server time), 0 = not yet. */
  openedAt: number[];
  penalties: number;
  lock: LockView | null;
  /** The viewer's pieces for the current lock. */
  mine: Piece[];
  /** Escaped: ms left on the clock. */
  leftMs: number;
  stars: number;
  order: string[];
}

export type LockedRoomAction =
  | { type: "dial"; i: number; d: number }
  | { type: "key"; k: number }
  | { type: "clear" }
  | { type: "tap"; cell: number }
  | { type: "try" }
  | { type: "pull" };

/** Event sent to everyone. */
export type LockedRoomEvent = { type: "wrong"; by: string; kind: Kind } | { type: "open"; i: number } | { type: "lever"; by: string };

export function starsFor(leftMs: number, totalMs: number): number {
  if (leftMs <= 0) return 0;
  const f = leftMs / totalMs;
  return f >= 0.4 ? 3 : f >= 0.2 ? 2 : 1;
}
