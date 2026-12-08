import type { GameMeta } from "../catalog";

// Catalog entry for Deep Cut (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "deepcut",
  name: "Deep Cut",
  tagline: "Name something nobody else will. Rarer answers score more.",
  category: "party",
  minPlayers: 1,
  maxPlayers: 12,
  minutes: 6,
  emoji: "💎",
  accent: "#22d3ee",
  how: [
    "A category appears: type one thing that fits.",
    "Common answers score 1, rare ones up to 6, and the rarest gem (the Deep Cut) scores 10.",
    "Same answer as someone else? You both get just 1. Most points after 5 rounds wins.",
  ],
  original: true,
  isNew: true,
};
