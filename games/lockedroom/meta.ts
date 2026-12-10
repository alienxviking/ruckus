import type { GameMeta } from "../catalog";

// Catalog entry for Locked Room (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "lockedroom",
  name: "Locked Room",
  tagline: "Co-op escape: every phone sees a different part of the room.",
  category: "party",
  minPlayers: 2,
  maxPlayers: 8,
  minutes: 8,
  emoji: "🚪",
  accent: "#34d399",
  how: [
    "You're locked in together, against one clock.",
    "Whoever holds a lock can't see the answer. It's split across everyone else's phones, so talk!",
    "The last door needs every lever pulled in the same second. Wrong tries cost 15 seconds.",
  ],
  original: true,
  isNew: true,
  call: true,
};
