import type { GameMeta } from "../catalog";

// Catalog entry for Mini Ludo (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "miniludo",
  name: "Mini Ludo",
  tagline: "Ludo in 10 minutes: two tokens each, shortcuts and power-ups.",
  category: "board",
  minPlayers: 2,
  maxPlayers: 4,
  minutes: 10,
  emoji: "🎲",
  accent: "#facc15",
  how: [
    "Roll the dice and race your two tokens around the board to home.",
    "Land on a rival to send them back to start. Stars are safe.",
    "Shortcut tiles fling you ahead; power-up tiles give you a trick to play.",
  ],
  original: true,
  isNew: true,
};
