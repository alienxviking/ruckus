// Type Race: constants, wire types and pure helpers shared by the server and the client.

export const COUNT_MS = 3_500;
export const RESULTS_MS = 9_000;
/** A passage race ends this long after the last connected racer finishes. */
export const SETTLE_MS = 1_500;
/** Most time a passage race can take. */
export const PASSAGE_CAP_MS = 90_000;
/** Progress is sent at most this often. */
export const SEND_MS = 200;
/** Fastest believable typing: 30 characters a second (360 WPM). */
export const MAX_CPS = 30;
/** Points by finishing place. */
export const PLACE_POINTS = [10, 7, 5, 4, 3, 2, 1] as const;

export type RaceKind = "t15" | "t30" | "t60" | "filmy" | "twister";

export const KIND_LABEL: Record<RaceKind, string> = {
  t15: "15 second sprint",
  t30: "30 second sprint",
  t60: "60 second sprint",
  filmy: "Filmy lines",
  twister: "Tongue twisters",
};

/** Timed sprints: type as much as you can. Passages: first to the end wins. */
export function seconds(kind: RaceKind): number | null {
  return kind === "t15" ? 15 : kind === "t30" ? 30 : kind === "t60" ? 60 : null;
}

/** Words per minute: 5 characters (spaces included) make a word. */
export function wpm(chars: number, ms: number): number {
  if (ms <= 0 || chars <= 0) return 0;
  return Math.round((chars / 5 / (ms / 60_000)) * 10) / 10;
}

export function accuracyPct(keys: number, errs: number): number {
  if (keys <= 0) return 100;
  return Math.max(0, Math.round(((keys - errs) / keys) * 1000) / 10);
}

export function placePoints(place: number): number {
  return PLACE_POINTS[place] ?? 1;
}

export type Phase = "count" | "race" | "results" | "final";

export interface RaceRow {
  id: string;
  place: number;
  wpm: number;
  acc: number;
  pos: number;
  finished: boolean;
  points: number;
}

export interface RaceResult {
  round: number;
  kind: RaceKind;
  rows: RaceRow[];
}

export interface TypeRaceView {
  phase: Phase;
  round: number;
  rounds: number;
  kind: RaceKind;
  text: string;
  /** When typing opens (server time). */
  startAt: number;
  endsAt: number;
  phaseMs: number;
  order: string[];
  /** Characters typed correctly so far, per racer (live updates arrive as events). */
  pos: Record<string, number>;
  /** Passage races: when each finisher crossed the line. */
  done: Record<string, number>;
  /** Your own progress, to resume after a refresh. */
  mine: { pos: number; keys: number; errs: number } | null;
  scores: Record<string, number>;
  results: RaceResult[];
}

export type TypeRaceAction = { type: "progress"; pos: number; keys: number; errs: number };

/** Someone moved: sent to everyone else as it happens. */
export interface ProgressEvent {
  k: "p";
  id: string;
  pos: number;
}
