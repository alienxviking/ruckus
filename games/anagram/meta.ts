import type { GameMeta } from "../catalog";

// Catalog entry for Anagram Rush (listed in games/catalog.ts).
export const meta: GameMeta = {
  "id": "anagram",
  "name": "Anagram Rush",
  "tagline": "Seven tiles. One minute. Find what nobody else does.",
  "category": "brain",
  "minPlayers": 1,
  "maxPlayers": 12,
  "minutes": 4,
  "emoji": "🔤",
  "accent": "#ff7a59",
  "how": [
    "Everyone gets the same seven tiles. Make words of 3+ letters; each tile once per word.",
    "Longer words score more. Use all seven for the Rush word: 12 points.",
    "When the clock stops, any word only you found scores double. Most points after every rack wins."
  ],
  "original": true,
  "isNew": true
};
