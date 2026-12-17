// Closest Guess: constants, wire types and the pure helpers (parsing, scoring, formatting)
// shared by the server and the client.

export const READY_MS = 4_000;
export const REVEAL_MS = 9_000;
/** Once everyone connected has locked in, the question closes this much later. */
export const SETTLE_MS = 1_200;
export const MAX_RAW = 40;
export const MAX_VALUE = 1e13;

export const POINTS = {
  /** Most points for accuracy in a round (an exact answer). */
  accuracy: 10,
  /** Closest in the room (ties all get it). Only with 2+ players. */
  closest: 3,
  /** Within 1% (or the exact year). */
  bullseye: 2,
} as const;

export type Kind = "num" | "year";

export interface Question {
  q: string;
  a: number;
  /** Shown after the number, e.g. "km". */
  unit?: string;
  /** Years are scored by how many years off, not by percentage. */
  kind?: Kind;
}

const SUFFIX: [RegExp, number][] = [
  [/^(k|thousand)$/, 1e3],
  [/^(l|lac|lacs|lakh|lakhs)$/, 1e5],
  [/^(m|mn|million|millions)$/, 1e6],
  [/^(cr|crore|crores)$/, 1e7],
  [/^(b|bn|billion|billions)$/, 1e9],
];

/** "1,50,000", "1.5 lakh", "2cr", "3k", "98.6" → a number, or null when it isn't one. */
export function parseGuess(raw: string): number | null {
  if (typeof raw !== "string" || raw.length > MAX_RAW) return null;
  const s = raw.toLowerCase().replace(/[,_\s]/g, "");
  const m = /^(\d+(?:\.\d+)?|\.\d+)([a-z]*)$/.exec(s);
  if (!m) return null;
  let n = Number(m[1]);
  if (m[2]) {
    const hit = SUFFIX.find(([re]) => re.test(m[2]));
    if (!hit) return null;
    n *= hit[1];
  }
  if (!Number.isFinite(n) || n < 0 || n > MAX_VALUE) return null;
  return Math.round(n * 1000) / 1000;
}

/**
 * Accuracy points, 0..10. Years: 10 minus the years off. Everything else by ratio, so being
 * 10% out costs the same on 8 as on 8,849: 10% off ≈ 8, 25% ≈ 6, 50% ≈ 2, double or half = 0.
 */
export function accuracy(guess: number, answer: number, kind: Kind = "num"): number {
  if (kind === "year") return Math.max(0, POINTS.accuracy - Math.abs(Math.round(guess) - answer));
  if (guess === answer) return POINTS.accuracy;
  if (guess <= 0 || answer <= 0) return 0;
  const err = Math.abs(Math.log(guess / answer));
  return Math.max(0, Math.round(POINTS.accuracy * (1 - err / 0.5)));
}

export function isBullseye(guess: number, answer: number, kind: Kind = "num"): boolean {
  if (kind === "year") return Math.round(guess) === answer;
  return answer === 0 ? guess === 0 : Math.abs(guess - answer) / answer <= 0.01;
}

/** How far off, for ranking (smaller is closer). */
export function distance(guess: number, answer: number, kind: Kind = "num"): number {
  if (kind === "year") return Math.abs(guess - answer);
  if (guess <= 0 || answer <= 0) return guess === answer ? 0 : Infinity;
  return Math.abs(Math.log(guess / answer));
}

/** Indian-style grouping (1,50,000), years without commas, up to 2 decimals. */
export function fmt(n: number, kind: Kind = "num"): string {
  if (kind === "year") return String(Math.round(n));
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export type Phase = "ready" | "guess" | "reveal" | "final";

export interface RoundGuess {
  id: string;
  value: number | null;
  points: number;
  closest: boolean;
  bullseye: boolean;
}

export interface RoundResult {
  round: number;
  q: string;
  a: number;
  unit?: string;
  kind: Kind;
  guesses: RoundGuess[];
  /** The middle guess of the room (null with no guesses). */
  median: number | null;
}

export interface ClosestView {
  phase: Phase;
  round: number;
  rounds: number;
  endsAt: number;
  phaseMs: number;
  question: { q: string; unit?: string; kind: Kind } | null;
  order: string[];
  /** Who has locked in this round (not what). */
  locked: string[];
  /** The viewer's own locked guess. */
  mine: number | null;
  scores: Record<string, number>;
  /** The round just revealed (reveal) or every round (final). */
  results: RoundResult[];
}

export type ClosestAction = { type: "guess"; text: string };
