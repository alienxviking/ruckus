import type { GameMeta } from "../catalog";

// Catalog entry for Link Up (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "linkup",
  name: "Link Up",
  tagline: "Chain the words: each pair makes a phrase.",
  category: "brain",
  minPlayers: 1,
  maxPlayers: 12,
  minutes: 5,
  emoji: "⛓️",
  accent: "#fb923c",
  how: [
    "Get from the first word to the last, one link at a time.",
    "Each neighbouring pair makes a common phrase: FIRE → TRUCK → STOP → SIGN.",
    "Wrong guesses reveal letters. Fewer letters used, more points. Play solo or race friends on the same chains.",
  ],
  original: true,
  isNew: true,
};
