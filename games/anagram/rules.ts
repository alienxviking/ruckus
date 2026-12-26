import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "tiles", anim: "pulse", text: "Seven letter tiles, same for everyone" },
    { icon: "type", anim: "tap", text: "Make words, each tile once" },
    { icon: "star", anim: "pulse", text: "Words only you found score double" },
  ],
  win: "Most points after the last rack",
  goal: "Find as many words as you can in each rack of seven tiles, ideally ones nobody else finds. Most points after the last rack wins.",
  flow: [
    "Everyone gets the same rack: the seven letters of a common word, shuffled.",
    "After a 3-second countdown, make words of 3 or more letters. Each tile can be used once per word, so a letter only repeats if the rack has it twice.",
    "Words must be real English words (no names). Every rack has at least 15 of them, including at least one that uses all seven tiles: the Rush word.",
    "The clock is 60 seconds per rack (the host can pick 45, 60 or 90) and there are 3 racks (or 5). Press \"I'm done\" to stop early; a rack ends early when everyone is done.",
    "When a rack ends you see everyone's words, which ones only one player found, and common words nobody found. The next rack starts after 12 seconds.",
    "During a rack the board shows word counts and points, never the words.",
  ],
  controls: {
    desktop: ["Type letters, Backspace to delete, Enter to play the word, Space to shuffle the tiles, Esc to clear."],
    touch: ["Tap tiles to build a word, then ENTER. Tap a placed letter or ⌫ to take it back, ↻ shuffles."],
  },
  scoring: [
    "3 letters: 1 point. 4 letters: 2. 5 letters: 4. 6 letters: 6.",
    "All seven tiles (the Rush word): 12 points.",
    "With 2 or more players, a word that exactly one player found scores double for them when the rack ends.",
    "Points add up over all the racks. Most points wins.",
  ],
  tips: [
    "Plenty of players will find the easy 3-letter words. A slightly odd word only you see is worth twice as much.",
    "Hunt for the Rush word early: 12 points, or 24 if nobody else gets it.",
    "Stuck? Shuffle the tiles to see the letters fresh.",
  ],
};
