import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "dice", anim: "spin", text: "Roll a 6 or a 1 to come out" },
    { icon: "swords", anim: "wiggle", text: "Land on a rival to send them back" },
    { icon: "goal", anim: "bounce", text: "Race both tokens to the centre" },
  ],
  win: "Both tokens home first",
  goal: "Be the first to get every one of your tokens around the board and into the centre.",
  flow: [
    "Everyone gets a colour and 2 tokens in their corner base (4 in Classic). Seats are shuffled; red rolls first and play goes clockwise.",
    "Roll the die. A 6 or a 1 brings a token out onto your start square. Otherwise move a token that's already out, clockwise, by the number rolled.",
    "A 6 rolls again, but a third 6 in a row ends your turn with no move. Landing exactly on a rival's token (not on a star or start square) sends it back to base and also rolls again.",
    "After 51 squares a token turns into your 5-square home column. You need the exact number to reach the centre.",
    "Twists: land exactly on an arrow tile to fling 6 squares ahead; land on a sparkle tile to collect a power (Double, Shield or Swap). Play it before you roll.",
  ],
  controls: {
    desktop: ["Click the die or Roll (or press Space) to roll.", "Click a glowing token to move it. With only one possible move it plays itself."],
    touch: ["Tap the die to roll.", "Tap a glowing token to move it. With only one possible move it plays itself."],
  },
  scoring: [
    "The first player with every token home wins and the game ends there.",
    "Everyone else is ranked by progress: 1 point per square each token has travelled (a token out on its start is 1, a token home is 57).",
    "Powers: Double makes your next roll count twice (2-12, and it never rolls again). Shield protects one of your tokens on the track until your next turn. Swap trades places with a rival's track token (not on a safe square, not shielded). You hold one power at a time.",
    "Each step has a 20-second clock (host can pick 15 or 30). When it runs out you roll and move automatically. A disconnected player's turns play themselves after 2 seconds.",
  ],
  tips: [
    "Stars and start squares are safe. Park there when a rival is 1-6 squares behind you.",
    "Getting a second token out early gives you choices, and choices win Ludo.",
    "Save Swap for when a rival is close to home and you're far behind.",
  ],
};
