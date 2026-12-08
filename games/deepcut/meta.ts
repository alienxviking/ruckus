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
    "A category appears: name one thing that fits.",
    "Common answers score a little. Rare ones score big. The rarest gem is the Deep Cut.",
    "Same answer as someone else? You split the glory. Most points wins.",
  ],
  original: true,
  isNew: true,
};
