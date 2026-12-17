import type { GameMeta } from "../catalog";

// Catalog entry for Type Race (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "typerace",
  name: "Type Race",
  tagline: "Same text, every keyboard at once. Fastest fingers win.",
  category: "arena",
  minPlayers: 1,
  maxPlayers: 10,
  minutes: 4,
  emoji: "⌨️",
  accent: "#38bdf8",
  how: [
    "Everyone gets the same text: a sprint of words, filmy lines or tongue twisters.",
    "Type it as fast as you can. Your runner moves along the track as you go.",
    "Fix a wrong word before moving on. Best speed (or first to the end) wins the race.",
  ],
  original: true,
  isNew: true,
};
