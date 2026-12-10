import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "search", anim: "float", text: "Read your 3 secret clues" },
    { icon: "megaphone", anim: "wiggle", text: "Post one to the board each round" },
    { icon: "gavel", anim: "tap", text: "Name the culprit, then the liar" },
  ],
  win: "Most points after every case",
  goal: "Name the right suspect as early as you dare, and spot the Insider who's planting fake clues.",
  flow: [
    "Each case has 6 suspects. Each was seen somewhere, wearing something and carrying something, all shown on their card.",
    "Detectives each get 3 true clue cards about the culprit. No hand cracks it alone; all of them together point at exactly one suspect.",
    "With the Insider on, one player secretly knows who did it and has no clue cards. They can post any clue they like, true or fake.",
    "3 share rounds: everyone picks one card to post. When the round closes, every post appears on the evidence board with its author's name. Detectives who run out of time post their next card automatically.",
    "Lock in a suspect any time. After the third round comes the verdict: anyone who hasn't locked must, and everyone votes on who the Insider is.",
  ],
  controls: {
    desktop: ["Click a suspect to cross them off your notes (just for you).", "Click a clue card, then Post. Lock a suspect from the suspect cards."],
    touch: ["Tap a suspect to cross them off your notes (just for you).", "Tap a clue card, then Post. Lock a suspect from the suspect cards."],
  },
  scoring: [
    "Right suspect: 6 points if you lock before any clues are on the board, 5 after round 1, 4 after round 2, 3 at the verdict. Wrong: 0, and you can't change it.",
    "Detectives who vote for the Insider get +2.",
    "The Insider gets +2 for every detective who names the wrong suspect, plus 3 if the vote doesn't single them out (a tie doesn't catch them).",
    "Play 2 cases by default (host can pick 1 or 3); the Insider changes between cases.",
  ],
  tips: [
    "Two clues that can't both be true? One of their authors is the Insider.",
    "The same clue posted by two people is almost certainly real.",
    "Insider: frame a suspect who already fits some of the real clues, and lock in a wrong suspect too so you look like everyone else.",
  ],
};
