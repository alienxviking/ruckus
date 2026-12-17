import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "question", anim: "float", text: "A question with a number answer" },
    { icon: "hash", anim: "tap", text: "Everyone types a guess at once" },
    { icon: "target", anim: "wiggle", text: "Nearest wins the most points" },
  ],
  win: "Most points after every question",
  goal: "Guess as close as you can to the real number, every round.",
  flow: [
    "Each game is 8 questions (the host can pick 5 or 12): heights, distances, records, years.",
    "Everyone has 30 seconds (the host can pick 20 or 45) to type one guess and lock it in. You can't change it after locking.",
    "Guesses stay secret until the reveal. Once everyone connected has locked in, the question closes early.",
    "The answer drops onto a ruler with everyone's guesses pinned next to it, then the next question comes up.",
  ],
  controls: {
    desktop: [
      "Type your number and press Enter. Commas and decimals are fine, and so are words: 3k, 1.5 lakh, 2 crore, 4 million.",
      "The line under the box shows how your guess reads, so you can check the zeros before locking.",
    ],
    touch: [
      "Type a number, tap thousand / lakh / crore to add the word, then tap Lock in.",
    ],
  },
  scoring: [
    "Up to 10 points for accuracy. For numbers it goes by how far off you are in percent: about 10% off scores 8, 25% off scores 6, half or double scores 0.",
    "For years it's 10 minus how many years you're off.",
    "Closest in the room gets 3 bonus points (ties all get it). Within 1% (or the exact year) gets 2 more.",
    "No guess scores 0. Most points at the end wins.",
  ],
  tips: [
    "Being off by 10% costs the same on a small number as on a huge one, so a sensible guess on every question beats one lucky hit.",
    "No idea? Think of something you do know and scale from there.",
  ],
};
