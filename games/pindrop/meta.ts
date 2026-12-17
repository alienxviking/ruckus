import type { GameMeta } from "../catalog";

// Catalog entry for Pin Drop India (listed in games/catalog.ts).
export const meta: GameMeta = {
  id: "pindrop",
  name: "Pin Drop India",
  tagline: "Where's Kohima? Where's Hampi? Drop a pin on a blank map. Nearest wins.",
  category: "brain",
  minPlayers: 1,
  maxPlayers: 12,
  minutes: 6,
  emoji: "📍",
  accent: "#fb923c",
  how: [
    "A place comes up: a city, a fort, a lake, a cricket ground.",
    "Everyone drops a pin on a blank India map at the same time. Zoom in to be exact.",
    "The nearer your pin, the more you score. Closest in the room gets a bonus.",
  ],
  original: true,
  isNew: true,
};
