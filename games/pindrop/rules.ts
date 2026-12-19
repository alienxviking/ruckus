import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "question", anim: "float", text: "A place in India comes up" },
    { icon: "map", anim: "tap", text: "Drop a pin on the blank map" },
    { icon: "target", anim: "wiggle", text: "Nearest pin wins the most points" },
  ],
  win: "Most points after every place",
  goal: "Put your pin as close as you can to the real place, every round.",
  flow: [
    "Each game is 8 places (the host can pick 5 or 12): cities, monuments, lakes, passes, cricket grounds.",
    "The host can pick a pack: Cities, Monuments & history, Nature & mountains, Pilgrimage, Northeast or South India. Or play from every place.",
    "The map has state borders but no names. Everyone has 25 seconds (the host can pick 15 or 40) to drop a pin.",
    "Move your pin as much as you like, then lock it in. A pin you placed but didn't lock still counts when time runs out.",
    "Pins stay secret until the reveal. Then the real spot appears with everyone's pins and how far off they were.",
  ],
  controls: {
    desktop: [
      "Click the map to drop or move your pin. Scroll to zoom, drag to move around when zoomed.",
      "Press Enter or click Lock in when you're sure.",
    ],
    touch: [
      "Tap the map to drop or move your pin. Pinch or use + / − to zoom, drag to move around.",
      "Tap Lock in when you're sure.",
    ],
  },
  scoring: [
    "Up to 10 points for distance: about 100 km off scores 8, 250 km scores 5, 500 km scores 2, 1,200 km or more scores 0.",
    "Closest in the room gets 3 bonus points (ties all get it). Within 25 km gets 2 more.",
    "No pin scores 0. Most points at the end wins.",
  ],
  tips: [
    "Use the state borders: find the right state first, then zoom in.",
    "Not sure? A pin in the right region still scores, so never leave it blank.",
  ],
};
