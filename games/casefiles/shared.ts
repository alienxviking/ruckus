// Case Files: constants, wire types and the pure fact logic shared by the server and the client.
//
// A case has 6 suspects. Each suspect has one value for each of 3 attributes:
// where they were (4 places, set by the case), what they wore (4 looks) and what they
// carried (4 items). No two suspects share all three. A fact is a statement about the
// culprit's value for one attribute, either "is" or "is not".

export const SUSPECTS = 6;
export const VALUES = 4;
/** Clue cards in each detective's hand (one is posted per share round). */
export const HAND = 3;
export const SHARE_ROUNDS = 3;

export const BRIEF_MS = 12_000;
export const SHARE_MS = 40_000;
export const VERDICT_MS = 45_000;
export const REVEAL_MS = 14_000;
/** Once everyone connected has acted, the phase closes this much later. */
export const SETTLE_MS = 1_500;

export const POINTS = {
  /** Right suspect: this minus the share rounds already revealed when you locked it (6 down to 3). */
  solveBase: 6,
  /** Detective who votes for the Insider. */
  unmask: 2,
  /** Insider: for each detective who named the wrong suspect (or nobody). */
  fooled: 2,
  /** Insider: the vote didn't single them out. */
  escape: 3,
} as const;

export type Attr = 0 | 1 | 2;
export const ATTRS: readonly Attr[] = [0, 1, 2];
export const ATTR_NAME = ["Place", "Look", "Carrying"] as const;

export interface Label {
  name: string;
  emoji: string;
  /** Places: "in" (default), "on" or "at". */
  prep?: string;
}

export const LOOKS: readonly Label[] = [
  { name: "specs", emoji: "👓" },
  { name: "a cap", emoji: "🧢" },
  { name: "a scarf", emoji: "🧣" },
  { name: "headphones", emoji: "🎧" },
];

export const ITEMS: readonly Label[] = [
  { name: "a backpack", emoji: "🎒" },
  { name: "an umbrella", emoji: "☂️" },
  { name: "a cup of chai", emoji: "☕" },
  { name: "a cricket bat", emoji: "🏏" },
];

export interface Fact {
  a: Attr;
  v: number;
  not: boolean;
}

export interface Suspect {
  name: string;
  face: string;
  /** Value per attribute: [place, look, item]. */
  t: [number, number, number];
}

export interface CaseInfo {
  title: string;
  blurb: string;
  emoji: string;
  places: Label[];
}

export const labelsFor = (c: Pick<CaseInfo, "places">, a: Attr): readonly Label[] => (a === 0 ? c.places : a === 1 ? LOOKS : ITEMS);

export function isFact(x: unknown): x is Fact {
  if (!x || typeof x !== "object") return false;
  const f = x as Record<string, unknown>;
  return (f.a === 0 || f.a === 1 || f.a === 2) && Number.isInteger(f.v) && (f.v as number) >= 0 && (f.v as number) < VALUES && typeof f.not === "boolean";
}

export const sameFact = (x: Fact, y: Fact) => x.a === y.a && x.v === y.v && x.not === y.not;

/** Is the fact true of this suspect? */
export const holds = (s: Suspect, f: Fact) => (s.t[f.a] === f.v) !== f.not;

/** Suspects (indices) that fit every fact. */
export function fitting(suspects: readonly Suspect[], facts: readonly Fact[]): number[] {
  return suspects.flatMap((s, i) => (facts.every((f) => holds(s, f)) ? [i] : []));
}

/** "The culprit was in the Library" / "The culprit didn't wear a cap". */
export function factText(c: Pick<CaseInfo, "places">, f: Fact): string {
  const l = labelsFor(c, f.a)[f.v];
  const name = l?.name ?? "?";
  const prep = l?.prep ?? "in";
  if (f.a === 0) return f.not ? `The culprit was NOT ${prep} the ${name}` : `The culprit was ${prep} the ${name}`;
  if (f.a === 1) return f.not ? `The culprit was NOT wearing ${name}` : `The culprit was wearing ${name}`;
  return f.not ? `The culprit was NOT carrying ${name}` : `The culprit was carrying ${name}`;
}

export const factEmoji = (c: Pick<CaseInfo, "places">, f: Fact) => labelsFor(c, f.a)[f.v]?.emoji ?? "❓";

/**
 * For each suspect, how many of these clues it breaks. A bot (or a curious client) reads the
 * board this way: the real culprit breaks only the Insider's fakes.
 */
export function breaks(suspects: readonly Suspect[], facts: readonly Fact[]): number[] {
  return suspects.map((s) => facts.filter((f) => !holds(s, f)).length);
}

// ---------- wire types ----------

export type Phase = "brief" | "share" | "verdict" | "reveal" | "final";
export type Role = "detective" | "insider";

export interface Clue {
  by: string;
  fact: Fact;
  /** Share round it was posted in (1-based). */
  round: number;
}

export interface CaseResult {
  caseNo: number;
  title: string;
  culprit: number;
  culpritName: string;
  insider: string | null;
  /** Per player (order): suspect named (-1 = nobody) and how many rounds had been revealed when they locked it. */
  accused: { by: string; suspect: number; seen: number }[];
  /** Insider votes: voter -> target. */
  votes: { voter: string; target: string }[];
  /** The vote singled out the Insider. */
  unmasked: boolean;
  points: Record<string, number>;
  /** Indices into the board of clues that were false. */
  fakes: number[];
}

export interface CaseFilesView {
  phase: Phase;
  caseNo: number;
  cases: number;
  /** Share round 1..3 (0 in the brief, 3 from the verdict on). */
  round: number;
  endsAt: number;
  phaseMs: number;
  info: CaseInfo;
  suspects: Suspect[];
  order: string[];
  insiderMode: boolean;
  /** Clues posted in earlier share rounds (the current round's stay hidden until it closes). */
  board: Clue[];
  /** Who has posted this share round (not what). */
  posted: string[];
  /** Who has locked a suspect (not which). */
  locked: string[];
  /** Who has voted in the verdict (not for whom). */
  voted: string[];
  /** Null for spectators. */
  role: Role | null;
  /** The viewer's clue cards (detectives) and which share round each went out in (0 = not yet). */
  hand: Fact[] | null;
  handRound: number[] | null;
  /** What the viewer posted this round, if anything. */
  myPost: Fact | null;
  /** The viewer's locked suspect and how many rounds had been revealed then. */
  myLock: { suspect: number; seen: number } | null;
  myVote: string | null;
  /** The answer: only the Insider sees it before the reveal. */
  culprit: number | null;
  scores: Record<string, number>;
  /** The case just solved (reveal) or every case (final). */
  results: CaseResult[];
}

export type CaseFilesAction =
  | { type: "post"; card: number }
  | { type: "plant"; fact: Fact }
  | { type: "lock"; suspect: number }
  | { type: "vote"; target: string };
