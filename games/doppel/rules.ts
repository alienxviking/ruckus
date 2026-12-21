import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "type", anim: "tap", text: "Restate the phrase in two words" },
    { icon: "link", anim: "pulse", text: "Both words start with the same letter" },
    { icon: "idea", anim: "bounce", text: "Hints reveal letters, but cost points" },
  ],
  win: "Most points over all the phrases",
  goal: "Turn each plain phrase into a same-meaning adjective + noun pair whose words start with the same letter: \"tasty supper\" → \"delicious dinner\". Most points wins.",
  flow: [
    "Everyone gets the same phrases: 5 by default (the host can pick 3, 5 or 8), from easy to hard.",
    "Type an adjective and a noun that mean the same as the phrase. You can't reuse the phrase's own words.",
    "You get 2 guesses per phrase. A guess whose words start with different letters is refused and doesn't use a guess.",
    "You have 3 letter hints and 2 boosts for the whole game. A hint shows the first letter of the intended twist; a boost shows the next letter of both words.",
    "Each phrase has a 90-second clock. Everyone plays at their own pace; the game ends when everyone has finished.",
  ],
  controls: {
    desktop: ["Type the adjective, press Enter (or Tab) to jump to the noun, Enter again to guess."],
    touch: ["Tap a box, type, then tap Twist."],
  },
  scoring: [
    "Solved on the first guess: 100 points. On the second: 60.",
    "Any valid twist counts. One that isn't the intended answer is a creative twist: +20.",
    "Each letter revealed by a hint or boost costs 15 points on that phrase. Up to 10 more for speed.",
    "A missed or skipped phrase scores 0.",
  ],
  tips: [
    "Think of synonyms for the noun first: there are usually fewer, and they fix the letter.",
    "Save boosts for the last, hardest phrases.",
  ],
};
