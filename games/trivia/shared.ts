// Constants shared by the Trivia Rush server and client. Nothing secret lives here.

export const TOTAL_QUESTIONS = 10;
export const INTRO_MS = 3_000;
export const QUESTION_MS = 15_000;
export const REVEAL_MS = 5_000;
/** If every participant is disconnected for this long, the game ends. */
export const ABANDON_MS = 30_000;

export const BASE_POINTS = 500;
export const SPEED_POINTS = 500;
export const STREAK_STEP = 100;
export const STREAK_CAP = 300;

export const CATEGORIES = [
  "Science",
  "Space",
  "Geography",
  "History",
  "Nature & Animals",
  "Food & Drink",
  "Sports",
  "Technology",
  "Language & Words",
  "Art & Music",
  "Maths & Logic",
  "Film & Books",
  "Bollywood",
  "Cricket",
  "Desi",
  "Internet & Games",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const CATEGORY_EMOJI: Record<Category, string> = {
  Science: "🔬",
  Space: "🚀",
  Geography: "🌍",
  History: "🏛️",
  "Nature & Animals": "🐾",
  "Food & Drink": "🍜",
  Sports: "⚽",
  Technology: "💻",
  "Language & Words": "🔤",
  "Art & Music": "🎨",
  "Maths & Logic": "🧮",
  "Film & Books": "🎬",
  Bollywood: "💃",
  Cricket: "🏏",
  Desi: "🪔",
  "Internet & Games": "🎮",
};

/** Themed packs the host picks in the lobby. Mixed draws from every category. */
export const PACKS = [
  { id: "mixed", label: "Mixed", emoji: "🎲", cats: [] as readonly Category[] },
  { id: "bolly", label: "Bolly Night", emoji: "💃", cats: ["Bollywood"] },
  { id: "cricket", label: "Cricket", emoji: "🏏", cats: ["Cricket"] },
  { id: "desi", label: "Desi", emoji: "🪔", cats: ["Desi"] },
  { id: "brainy", label: "Brainy", emoji: "🧠", cats: ["Science", "Space", "Maths & Logic", "History", "Nature & Animals", "Language & Words"] },
  { id: "world", label: "World & flags", emoji: "🌍", cats: ["Geography"] },
  { id: "tech", label: "Internet & Tech", emoji: "🎮", cats: ["Technology", "Internet & Games"] },
] as const satisfies readonly { id: string; label: string; emoji: string; cats: readonly Category[] }[];
export type PackId = (typeof PACKS)[number]["id"];

export function packOf(id: unknown): (typeof PACKS)[number] {
  return PACKS.find((p) => p.id === id) ?? PACKS[0];
}

/** The categories a pack plays from. */
export function packCats(id: unknown): readonly Category[] {
  const p = packOf(id);
  return p.cats.length ? p.cats : CATEGORIES;
}

/** A picture as the client gets it: a state's outline travels with its question. */
export type PublicPic = { kind: "emoji"; text: string } | { kind: "flag"; code: string } | { kind: "shape"; d: string; w: number; h: number };

/** A picture shown with a question. Flags and state outlines are drawn by the client. */
export type Pic = { kind: "emoji"; text: string } | { kind: "flag"; code: string } | { kind: "state"; id: string };

export const LETTERS = ["A", "B", "C", "D"] as const;

/** Base points for a correct answer locked in `ms` after a `limit`-ms question opened. */
export function speedPoints(ms: number, limit = QUESTION_MS): number {
  const frac = Math.min(1, Math.max(0, (limit - ms) / limit));
  return BASE_POINTS + Math.round(SPEED_POINTS * frac);
}

/** Bonus for a streak of `streak` correct answers in a row (counting this one). */
export function streakBonus(streak: number): number {
  return Math.min(STREAK_CAP, STREAK_STEP * Math.max(0, streak - 1));
}

/** 12345 -> "12,345" without relying on Intl (runs on Workers and in tests alike). */
export function fmt(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
