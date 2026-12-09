// Deep Cut: constants, view/action types and the pure matching + tier rules.
// Both halves import this file (the client shows tier colours and points from it).

import type { Category } from "./data";

export const READY_MS = 3_000;
export const REVEAL_MS = 8_000;
/** Reveal runs longer when there are unknown answers the room can vote on. */
export const REVEAL_VOTE_MS = 14_000;
/** Don't hold the round for someone who has been gone this long. */
export const AWAY_MS = 30_000;
export const MAX_ANSWER = 40;
export const MEMORY_CAP = 40;

/** Categories only in the "Everything" mix: too niche for a casual round. */
export const HARD_CATEGORIES: readonly string[] = [
  "eurocapital", "proglang", "usstate", "dinosaur", "greekgod", "currency", "gem",
  "element", "painter", "statecapital", "africa", "tree", "bread", "cheese", "southstar",
];

export const POINTS ={ common: 1, solid: 3, rare: 6, gem: 10, shared: 1, allowed: 3 } as const;

export type Tier = "common" | "solid" | "rare" | "gem" | "unknown" | "blank";
export type Phase = "ready" | "answer" | "reveal" | "final";

export const TIER_LABEL: Record<Tier, string> = {
  common: "Common",
  solid: "Solid",
  rare: "Rare",
  gem: "Deep Cut",
  unknown: "Not on our list",
  blank: "No answer",
};

/** One player's answer once the round is revealed. */
export interface Pick {
  text: string;
  /** How the list writes the matched answer ("" when it isn't on the list). */
  canon: string;
  tier: Tier;
  points: number;
  /** Two or more players gave the same answer. */
  shared: boolean;
  /** Not on the list, but the room allowed it. */
  allowed: boolean;
  /** Allow votes so far / needed (unknown answers in rooms with 2+ humans). */
  votes: number;
  need: number;
  /** The player's other tries this round (not scored). */
  alts?: string[];
}

/** One banked try as its author sees it while answering. */
export interface Try {
  text: string;
  /** How the list spells it, "" when it isn't on the list. */
  check: string;
}

/** A pick as one viewer sees it during the reveal. */
export interface LivePick extends Pick {
  /** The viewer may tap Allow on it. */
  canAllow: boolean;
  /** The viewer has allowed it. */
  mine: boolean;
}

export interface RoundRecord {
  round: number;
  prompt: string;
  picks: Pick[];
}

export interface RevealInfo {
  picks: LivePick[];
  /** The three answers most people say. */
  common: string[];
  /** The Deep Cut(s) for this category. */
  gems: string[];
  /** A few rare answers nobody gave. */
  could: string[];
  /** How many answers the list has. */
  size: number;
}

export interface DeepCutView {
  phase: Phase;
  /** 1-based. */
  round: number;
  rounds: number;
  endsAt: number | null;
  phaseMs: number;
  /** The category (null during the opening countdown). */
  prompt: string | null;
  /** Participant ids; every per-player array follows this order. */
  order: string[];
  /** The viewer's index in `order`, or -1 for spectators. */
  you: number;
  locked: boolean[];
  /** Pressed "Next" during the reveal. */
  ready: boolean[];
  /** The viewer's own answer during the answer phase (null for spectators). */
  mine: string | null;
  /** Answering: how the list spells the viewer's answer, "" when it isn't on the list, null when blank. */
  check: string | null;
  /** Answering: the viewer's banked tries (null for spectators). */
  tries: Try[] | null;
  /** Answers each player may bank per round (1 or 3). */
  maxTries: number;
  scores: number[];
  deepCuts: number[];
  reveal: RevealInfo | null;
  /** Every round played (final phase only). */
  history: RoundRecord[] | null;
  /** The room can vote unknown answers in (2+ humans). */
  voting: boolean;
}

export type DeepCutAction =
  | { type: "draft"; text: string }
  | { type: "lock"; text?: string }
  | { type: "add"; text: string }
  | { type: "remove"; i: number }
  | { type: "unlock" }
  | { type: "allow"; player: string }
  | { type: "next" };

// ---------- text rules ----------

/** Lowercase with accents stripped: "Crème Brûlée" -> "creme brulee". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Matching key: folded, "&" read as "and", punctuation and spaces gone, one leading
 * article dropped. "The Lion King" -> "lionking", "Spider-Man" -> "spiderman",
 * "C++" -> "cplusplus", "C#" -> "csharp".
 */
export function norm(text: string): string {
  let t = fold(text)
    .replace(/&/g, " and ")
    .replace(/\+/g, " plus ")
    .replace(/#/g, " sharp ")
    .replace(/[^\p{L}\p{N}\s]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const m = /^(?:the|an|a) (?=\S)/.exec(t);
  if (m) t = t.slice(m[0].length);
  return t.replace(/ /g, "");
}

/** The key plus its singular guesses: "mangoes" -> mangoes, mangoe, mango; "cherries" -> ..., cherry. */
function variants(k: string): string[] {
  const out = [k];
  if (k.length > 3 && k.endsWith("s") && !k.endsWith("ss")) {
    out.push(k.slice(0, -1));
    if (k.endsWith("es")) out.push(k.slice(0, -2));
    if (k.endsWith("ies") && k.length > 4) out.push(k.slice(0, -3) + "y");
  }
  return out;
}

/** Edit distance (a swap of two neighbours counts as one), giving up (returning max + 1) once it can't be within `max`. */
export function levenshtein(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Sound-alike key: spellings people mix up collapse together, so "dhal" = "dal",
 * "wada pav" = "vada pav", "chilli" = "chili", "pinapple" ~ "pineapple".
 */
export function sound(k: string): string {
  return k
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/q/g, "k")
    .replace(/w/g, "v")
    .replace(/z/g, "s")
    .replace(/ee|ea/g, "i")
    .replace(/oo/g, "u")
    .replace(/y/g, "i")
    .replace(/([bdgkpt])h/g, "$1")
    .replace(/(.)\1+/g, "$1");
}

/** Typos allowed against a list answer of this (normalised) length. */
const slack = (len: number) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

interface Index {
  exact: Map<string, number>;
  sounds: Map<string, number>;
  keys: { k: string; s: string; i: number }[];
}
const indexes = new Map<string, Index>();

function indexOf(cat: Category): Index {
  let ix = indexes.get(cat.id);
  if (ix) return ix;
  ix = { exact: new Map(), sounds: new Map(), keys: [] };
  cat.answers.forEach((entry, i) => {
    for (const alias of entry.split("|")) {
      const k = norm(alias);
      if (!k) continue;
      const sk = sound(k);
      ix!.keys.push({ k, s: sk, i });
      if (!ix!.sounds.has(sk)) ix!.sounds.set(sk, i);
      // Earlier entries win a clash (exact key first, then the plural guesses).
      if (!ix!.exact.has(k)) ix!.exact.set(k, i);
    }
  });
  for (const { k, i } of ix.keys) for (const v of variants(k).slice(1)) if (!ix.exact.has(v)) ix.exact.set(v, i);
  indexes.set(cat.id, ix);
  return ix;
}

/** Index of the list entry this answer means, or -1 when it isn't on the list. */
export function matchAnswer(cat: Category, text: string): number {
  const k = norm(text);
  if (!k) return -1;
  const ix = indexOf(cat);
  for (const v of variants(k)) {
    const hit = ix.exact.get(v);
    if (hit !== undefined) return hit;
  }
  for (const v of variants(k)) {
    const hit = ix.sounds.get(sound(v));
    if (hit !== undefined) return hit;
  }
  // Typos: closest alias within the slack for that alias (compared both as typed and as it sounds).
  let best = -1;
  let bestD = Infinity;
  for (const cand of variants(k).slice(0, 2)) {
    const cs = sound(cand);
    for (const { k: key, s: ks, i } of ix.keys) {
      const max = slack(key.length);
      if (max === 0) continue;
      // Sound-folding already forgives a lot, so allow at most one more slip on top of it.
      const ds = levenshtein(cs, ks, 1);
      const d = Math.min(levenshtein(cand, key, max), ds <= 1 ? ds : Infinity);
      if (d <= max && (d < bestD || (d === bestD && i < best))) {
        best = i;
        bestD = d;
      }
    }
  }
  return best;
}

/** How the list shows an entry: its first alias. */
export const display = (entry: string) => entry.split("|")[0].trim();

/** Index range ends: [0, commonEnd) Common, [commonEnd, solidEnd) Solid, the rest Rare. */
export function tierBounds(n: number): { commonEnd: number; solidEnd: number } {
  return { commonEnd: Math.ceil(n * 0.2), solidEnd: Math.ceil(n * 0.5) };
}

/** Entry indices of the category's gems. */
export function gemIndices(cat: Category): number[] {
  return cat.gems.map((g) => matchAnswer(cat, g)).filter((i) => i >= 0);
}

export function tierOf(cat: Category, idx: number): Tier {
  if (idx < 0) return "unknown";
  if (gemIndices(cat).includes(idx)) return "gem";
  const { commonEnd, solidEnd } = tierBounds(cat.answers.length);
  return idx < commonEnd ? "common" : idx < solidEnd ? "solid" : "rare";
}

export function tierPoints(tier: Tier): number {
  switch (tier) {
    case "common":
      return POINTS.common;
    case "solid":
      return POINTS.solid;
    case "rare":
      return POINTS.rare;
    case "gem":
      return POINTS.gem;
    default:
      return 0;
  }
}
