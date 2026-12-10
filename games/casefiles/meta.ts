import type { GameMeta } from "../catalog";

// Catalog entry for Case Files (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "casefiles",
  name: "Case Files",
  tagline: "Pool your clues, catch the culprit. One of you is lying.",
  category: "party",
  minPlayers: 3,
  maxPlayers: 8,
  minutes: 9,
  emoji: "🕵️",
  accent: "#f5b042",
  how: [
    "Six suspects. You hold 3 true clues about who did it; nobody can solve it alone.",
    "Post one clue a round to the evidence board. Lock in a suspect early for more points.",
    "One player is the secret Insider, posting fake clues. Vote them out at the end.",
  ],
  original: true,
  isNew: true,
};
