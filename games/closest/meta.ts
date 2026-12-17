import type { GameMeta } from "../catalog";

// Catalog entry for Closest Guess (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "closest",
  name: "Closest Guess",
  tagline: "How tall? How far? What year? Nobody knows. Get closest.",
  category: "brain",
  minPlayers: 2,
  maxPlayers: 12,
  minutes: 6,
  emoji: "📏",
  accent: "#2dd4bf",
  how: [
    "A question with a number answer pops up: a height, a distance, a year.",
    "Everyone types a guess at the same time. 1.5 lakh, 2cr and 3k all work.",
    "The nearer you are, the more you score. Closest in the room gets a bonus.",
  ],
  original: true,
  isNew: true,
};
