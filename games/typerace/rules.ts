import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "keyboard", anim: "tap", text: "Everyone types the same text" },
    { icon: "fast", anim: "slide", text: "Your runner moves as you type" },
    { icon: "trophy", anim: "float", text: "Fastest wins the race" },
  ],
  win: "Most points after every race",
  goal: "Type the text faster than everyone else, without leaving mistakes behind.",
  flow: [
    "A game is 3 races (the host can pick 1 or 5). Mix it up runs filmy lines, a 30 second sprint, then tongue twisters; the host can also pick one kind for every race.",
    "Each race starts with a 3, 2, 1 countdown. The text stays blurred until Go.",
    "Sprints (15, 30 or 60 seconds): a stream of common words. Type as many as you can before time runs out.",
    "Filmy lines and tongue twisters: a short passage. First to type all of it wins. Once everyone connected has finished, the race ends; it never runs longer than 90 seconds.",
    "The track at the top shows everyone's runner and live speed.",
  ],
  controls: {
    desktop: [
      "Just type. Wrong letters turn red; Backspace to fix them.",
      "Press Space to move to the next word. It only moves on once the word is right.",
      "Click the text if it lost focus.",
    ],
    touch: [
      "Tap the text box to bring up your keyboard (do it during the countdown), then type.",
      "Turn off autocorrect if your keyboard keeps changing words.",
    ],
  },
  scoring: [
    "Speed is words per minute: every 5 characters you typed correctly, spaces included, counts as one word.",
    "Sprints rank by speed. Passages rank by who finished first, then by how far everyone else got.",
    "Points by place: 10, 7, 5, 4, 3, 2, then 1 each. Typing nothing scores 0.",
    "Accuracy is shown for bragging (and breaks exact ties).",
  ],
  tips: [
    "Don't look at the track mid-word. Glance at it between words.",
    "Slow and clean beats fast and messy: every mistake costs a Backspace.",
  ],
};
