import type { GameMeta } from "../catalog";

// Catalog entry for Deep Cut (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "deepcut",
  name: "Deep Cut",
  tagline: "Name up to 3 things nobody else will. Your rarest answer scores.",
  category: "party",
  minPlayers: 1,
  maxPlayers: 12,
  minutes: 6,
  emoji: "💎",
  accent: "#22d3ee",
  how: [
    "A category appears: add up to 3 things that fit.",
    "Your rarest one counts: common 1, rare up to 6, the hidden gem (the Deep Cut) 10.",
    "Same answer as someone else? You both get just 1. Most points after 5 rounds wins.",
  ],
  original: true,
  isNew: true,
};
