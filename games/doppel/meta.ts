import type { GameMeta } from "../catalog";

// Catalog entry for Doppelword (listed in games/catalog.ts).
export const meta: GameMeta = {
  "id": "doppel",
  "name": "Doppelword",
  "tagline": "Say it again, with two words that start alike.",
  "category": "brain",
  "minPlayers": 1,
  "maxPlayers": 12,
  "minutes": 5,
  "emoji": "👯",
  "accent": "#f472b6",
  "how": [
    "Each phrase (\"tasty supper\") needs a same-meaning twist whose two words share a first letter (\"delicious dinner\").",
    "Two guesses a phrase. Letter hints and boosts come from a small pool for the whole game.",
    "First-guess solves score most, any valid twist counts and a creative one earns a bonus. Play solo or race friends."
  ],
  "original": true,
  "isNew": true
};
