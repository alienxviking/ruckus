// Board geometry, constants and wire types shared by the Mini Ludo server and client.
//
// The board is the classic 15x15 cross. Cells are [row, col], row 0 at the top.
// Colours go round clockwise: 0 red (top-left base), 1 green (top-right),
// 2 yellow (bottom-right), 3 blue (bottom-left).
//
// A token's position is relative to its own colour:
//   -1        in base
//   0..50     on the shared 52-square track (0 = its start square)
//   51..55    its 5-square home column
//   56        home (the centre)

export const BASE = -1;
/** Last position on the shared track (51 squares: 0..50). */
export const TRACK_END = 50;
/** First square of the home column. */
export const COLUMN_START = 51;
export const HOME = 56;
export const LOOP = 52;
/** Squares on the track between one colour's start and the next. */
export const QUARTER = 13;

export const COLOR_NAMES = ["Red", "Green", "Yellow", "Blue"] as const;
export const COLOR_HEX = ["#ff4d5e", "#22c55e", "#ffd23f", "#4f7bff"] as const;
/** Darker shade of each colour, for edges and shadows. */
export const COLOR_DARK = ["#b3172b", "#127a39", "#b88a00", "#2346b8"] as const;

/** Colours used for 2 / 3 / 4 players (2 players sit opposite). */
export function colorsFor(n: number): number[] {
  if (n <= 1) return [0];
  if (n === 2) return [0, 2];
  if (n === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}

export type Cell = [number, number];

/** Rotate a cell 90° clockwise around the board centre (red's layout → the next colour's). */
export function rotate([r, c]: Cell, times: number): Cell {
  let out: Cell = [r, c];
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) out = [out[1], 14 - out[0]];
  return out;
}

/** The 52-square shared loop, clockwise, starting at the left arm's outer top cell. */
export const TRACK: Cell[] = (() => {
  const t: Cell[] = [];
  for (let c = 0; c <= 5; c++) t.push([6, c]);
  for (let r = 5; r >= 0; r--) t.push([r, 6]);
  t.push([0, 7]);
  for (let r = 0; r <= 5; r++) t.push([r, 8]);
  for (let c = 9; c <= 14; c++) t.push([6, c]);
  t.push([7, 14]);
  for (let c = 14; c >= 9; c--) t.push([8, c]);
  for (let r = 9; r <= 14; r++) t.push([r, 8]);
  t.push([14, 7]);
  for (let r = 14; r >= 9; r--) t.push([r, 6]);
  for (let c = 5; c >= 0; c--) t.push([8, c]);
  t.push([7, 0]);
  return t;
})();

/** Track index of each colour's start square. */
export const startIndex = (color: number) => (1 + QUARTER * color) % LOOP;
/** Track index of the last shared square before a colour turns into its home column. */
export const entryIndex = (color: number) => (startIndex(color) + TRACK_END) % LOOP;

/** Each colour's home column, outside in. */
export const HOME_COLUMNS: Cell[][] = [0, 1, 2, 3].map((color) =>
  [1, 2, 3, 4, 5].map((c) => rotate([7, c], color)),
);

/** Safe squares: every start square and the four stars (8 squares after each start). */
export const SAFE: number[] = [0, 1, 2, 3].flatMap((c) => [startIndex(c), (startIndex(c) + 8) % LOOP]).sort((a, b) => a - b);
export const STARS: number[] = [0, 1, 2, 3].map((c) => (startIndex(c) + 8) % LOOP);
/** Shortcut tiles (one per quarter): landing exactly on one flings you FLING squares on. */
export const SHORTCUTS: number[] = [0, 1, 2, 3].map((q) => QUARTER * q + 4);
export const FLING = 6;
/** Power-up tiles (one per quarter). */
export const POWER_TILES: number[] = [0, 1, 2, 3].map((q) => QUARTER * q + 7);

export const isSafe = (idx: number) => SAFE.includes(idx);

/** Track index for a colour's relative track position (0..50). */
export const trackIndex = (color: number, pos: number) => (startIndex(color) + pos) % LOOP;

/** Relative position of a track index for a colour (0..51; 51 is a square that colour never uses). */
export const relOf = (color: number, idx: number) => (((idx - startIndex(color)) % LOOP) + LOOP) % LOOP;

/** Top-left cell of each colour's 6x6 base. */
export const BASE_ORIGIN: Cell[] = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];

/**
 * Can seat `seat` swap its token `t` with seat `o`'s token `u`? Both must be on the shared
 * track, on different squares; theirs not shielded and not on a safe square; and neither
 * may end up on the one square its colour never uses (just behind its own start).
 * Returns the two track indices [mine, theirs], or null.
 */
export function swapAllowed(
  colors: number[],
  tokens: number[][],
  shields: boolean[][],
  seat: number,
  t: number,
  o: number,
  u: number,
): [number, number] | null {
  if (o === seat || !tokens[o] || !tokens[seat]) return null;
  const mine = tokens[seat][t];
  const theirs = tokens[o][u];
  if (mine === undefined || theirs === undefined) return null;
  if (mine < 0 || mine > TRACK_END || theirs < 0 || theirs > TRACK_END) return null;
  const a = trackIndex(colors[seat], mine);
  const b = trackIndex(colors[o], theirs);
  if (a === b || shields[o][u] || isSafe(b)) return null;
  if (relOf(colors[seat], b) > TRACK_END || relOf(colors[o], a) > TRACK_END) return null;
  return [a, b];
}

/** Board point (x = column, y = row, cell centres at +0.5) for a token. */
export function pointOf(color: number, pos: number, token: number, tokenCount: number): [number, number] {
  if (pos === BASE) {
    const [r0, c0] = BASE_ORIGIN[color];
    const slots: [number, number][] =
      tokenCount <= 2
        ? [
            [1.75, 1.75],
            [4.25, 4.25],
          ]
        : [
            [1.75, 1.75],
            [4.25, 1.75],
            [1.75, 4.25],
            [4.25, 4.25],
          ];
    const [dx, dy] = slots[token % slots.length];
    return [c0 + dx, r0 + dy];
  }
  if (pos >= HOME) {
    // Inside this colour's triangle in the centre.
    const centres: [number, number][] = [
      [6.55, 7.5],
      [7.5, 6.55],
      [8.45, 7.5],
      [7.5, 8.45],
    ];
    const [x, y] = centres[color];
    const spread = (token - (tokenCount - 1) / 2) * 0.32;
    return color % 2 === 0 ? [x, y + spread] : [x + spread, y];
  }
  const [r, c] = pos >= COLUMN_START ? HOME_COLUMNS[color][pos - COLUMN_START] : TRACK[trackIndex(color, pos)];
  return [c + 0.5, r + 0.5];
}

/** Progress points for one token: base 0, start 1 … home 57. */
export const tokenProgress = (pos: number) => pos + 1;
export const MAX_TOKEN_PROGRESS = HOME + 1;

// ---------- timing ----------
export const TURN_MS = 20_000;
/** A disconnected (or idle) player's step auto-plays this quickly. */
export const AWAY_MS = 2_000;
/** Missed this many steps in a row while connected: treated as away until they act. */
export const IDLE_STRIKES = 2;
/** Beat before a roll with no possible move passes the turn. */
export const PASS_MS = 1_300;
/** Beat before the only possible move is made for you. */
export const AUTO_MS = 900;
/** Fewer than two players connected for this long ends the game. */
export const ABANDON_MS = 60_000;

// ---------- wire types ----------
export type Power = "double" | "shield" | "swap";
export const POWERS: Power[] = ["double", "shield", "swap"];
export type Phase = "roll" | "move" | "pass" | "over";

export interface Captured {
  seat: number;
  token: number;
  /** Where it was (its own relative position) before going back to base. */
  from: number;
}

export interface LudoEvent {
  /** Increments with every event (state.seq). */
  n: number;
  kind: "start" | "roll" | "triple" | "move" | "power";
  seat: number;
  /** True when the server played it (clock ran out, player away, or the only move). */
  auto?: boolean;
  // roll
  face?: number;
  value?: number;
  doubled?: boolean;
  /** The roll had no legal move. */
  none?: boolean;
  /** The roll earns another (a 6). */
  again?: boolean;
  // move
  token?: number;
  from?: number;
  /** Where the roll landed (before a shortcut fling). */
  land?: number;
  to?: number;
  fling?: boolean;
  captured?: Captured[];
  gained?: Power | null;
  home?: boolean;
  /** This move earned another roll (a 6 or a capture). */
  extra?: boolean;
  // power
  power?: Power;
  /** Shield / swap: the target. For swap, `token` is yours and `target` theirs. */
  target?: { seat: number; token: number } | null;
}

export type LudoAction =
  | { type: "roll" }
  | { type: "move"; token: number }
  | { type: "power"; power: "double" }
  | { type: "power"; power: "shield"; token: number }
  | { type: "power"; power: "swap"; token: number; seat: number; other: number };

export interface LudoView {
  seats: string[];
  colors: number[];
  tokens: number[][];
  shields: boolean[][];
  powers: (Power | null)[];
  doubleArmed: boolean[];
  tokenCount: number;
  twists: boolean;
  turn: number;
  phase: Phase;
  face: number;
  value: number;
  doubled: boolean;
  sixes: number;
  rollN: number;
  movable: number[];
  endsAt: number;
  timerMs: number;
  autoAt: number | null;
  seq: number;
  last: LudoEvent | null;
  turns: number;
  winner: number | null;
  ending: "home" | "abandoned" | null;
  /** Seats whose steps auto-play (disconnected or idle). */
  away: boolean[];
  /** Progress points per seat. */
  progress: number[];
  /** The viewer's seat, or -1. */
  you: number;
}

export const POWER_INFO: Record<Power, { name: string; icon: string; text: string }> = {
  double: { name: "Double", icon: "×2", text: "Your next roll counts double." },
  shield: { name: "Shield", icon: "🛡️", text: "One token can't be captured until your next turn." },
  swap: { name: "Swap", icon: "⇄", text: "Swap one of your tokens with a rival's on the track." },
};
