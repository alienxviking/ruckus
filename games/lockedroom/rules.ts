import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "lock", anim: "wiggle", text: "One of you holds the lock" },
    { icon: "talk", anim: "pulse", text: "Everyone else has the answer pieces" },
    { icon: "users", anim: "bounce", text: "Pull every lever together" },
  ],
  win: "Escape before the clock hits zero",
  goal: "Open every lock as a team before time runs out: 3 stars with 40% of the clock left, 2 with 20%, 1 if you just make it.",
  flow: [
    "One shared clock (8 minutes by default). The room is a chain of locks (5 by default), opened one at a time.",
    "Each puzzle lock has one holder who works its controls. The answer is split into pieces on the other players' phones. The holder changes every lock.",
    "Safe: 3 dials. Each digit is how many times an object appears in one helper's picture, so count carefully.",
    "Symbol keypad: press 4 shapes in order. Helpers hold torn strips showing some positions. Shapes have no names, so you'll invent them.",
    "Light grid: switch on exactly the right tiles. Each helper holds a see-through sheet with some of them; the answer is all the sheets laid on top of each other.",
    "The last lock is the door: everyone gets a lever, and they all have to be pulled within about a second of each other. Count down out loud!",
  ],
  controls: {
    desktop: ["Click the dials, keys and tiles on the lock you hold.", "Everyone sees the holder's lock live, so helpers can say “no, the other one”."],
    touch: ["Tap the dials, keys and tiles on the lock you hold.", "Everyone sees the holder's lock live, so helpers can say “no, the other one”."],
  },
  scoring: [
    "Everyone wins or loses together.",
    "A wrong safe code, symbol order or light pattern takes 15 seconds off the clock.",
    "Levers that aren't all pulled within the window spring back (no penalty, just try again).",
    "If someone drops out, their lock or pieces move to someone still here.",
  ],
  tips: [
    "Helpers: say your piece before the holder starts guessing. Guesses cost time.",
    "For the light grid, read cells as row and column: “row 2, third from the left”.",
    "Practice bots can't talk, so their pieces are shown to everyone.",
  ],
};
