import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "link", anim: "wiggle", text: "Each pair of words makes a phrase" },
    { icon: "keyboard", anim: "tap", text: "Type the hidden word, top to bottom" },
    { icon: "idea", anim: "pulse", text: "Wrong guesses show a letter" },
  ],
  win: "Most points over all chains",
  goal: "Fill in the hidden words of every chain using as few letters as you can. Most points wins.",
  flow: [
    "Everyone gets the same chains: 3 by default (the host can pick 3 or 5, and 5, 6 or 7 words per chain).",
    "Each neighbouring pair in a chain is a common phrase: FIRE → TRUCK → STOP → SIGN (fire truck, truck stop, stop sign). The first and last words are shown.",
    "The hidden words show their first letter and length. Solve them top to bottom: type the word that follows the one above.",
    "A wrong guess shows the next letter of that word. If every letter ends up showing, the word fills itself in for 0 points.",
    "Each chain has a generous clock (75 seconds plus 15 per hidden word). Everyone plays at their own pace; the game ends when everyone has finished.",
  ],
  controls: {
    desktop: ["Type the missing letters and press Enter. Backspace deletes."],
    touch: ["Tap the letters on the keyboard, then Enter."],
  },
  scoring: [
    "A hidden word solved with only its first letter showing scores 10 points.",
    "Each extra letter showing (from a wrong guess or a Hint) takes 3 off: 10, 7, 4, then 1. A solved word always scores at least 1.",
    "A word that fills itself in, or that's left when you give up or run out of time, scores 0.",
    "Most points over all the chains wins. On a tie, the faster player wins.",
  ],
  tips: [
    "Say the word above out loud and finish the phrase: TRUCK … STOP? Truck stop.",
    "Stuck? Look ahead: the next word's first letter and length narrow it down too.",
  ],
};
