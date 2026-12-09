import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "type", anim: "tap", text: "Name up to 3 things that fit the category" },
    { icon: "gem", anim: "pulse", text: "Your rarest answer scores" },
    { icon: "users", anim: "wiggle", text: "Same answer as someone? Just 1 point" },
  ],
  win: "Most points after the last round",
  goal: "Score the most points over 5 rounds (the host can change this) by naming valid answers that few people would think of.",
  flow: [
    "Each round shows one category, like \"A fruit\" or \"A Bollywood actor\".",
    "You have 30 seconds (the host can change this) to add up to 3 answers. Each one gets a ✓ if it's on our list, but how rare it is stays secret.",
    "Adding your third answer locks you in, or press Lock in early. You can still edit until time runs out, and the round ends early once everyone has locked in.",
    "At the reveal, your rarest answer on the list is the one that counts. Every answer is shown with how rare it is, plus the most common answers, the Deep Cut and a few you could have said.",
    "Answers that aren't on our list can be allowed by the other players during the reveal.",
    "After the last round the highest total wins.",
  ],
  controls: {
    desktop: ["Type an answer and press Enter to add it. Click × on one to take it back.", "Lock in when you're happy, or add a third answer. Click Edit to change them.", "Click Allow on someone's answer that isn't on our list but should count."],
    touch: ["Type an answer and tap Add. Tap × on one to take it back.", "Lock in when you're happy, or add a third answer. Tap Edit to change them.", "Tap Allow on someone's answer that isn't on our list but should count."],
  },
  scoring: [
    "Only your rarest answer on the list counts each round.",
    "Common answers (the top 20% of our list) score 1 point, Solid ones (the next 30%) score 3, Rare ones (the rest) score 6.",
    "A Deep Cut, the round's hidden gem, scores 10.",
    "If two or more players' counted answers match, each of them scores 1.",
    "An answer that isn't on our list scores 0, or 3 if a majority of the other players allow it. No answer scores 0.",
    "Highest total after the last round wins. Tied players share the win.",
  ],
  tips: [
    "Use your tries: one safe answer, then go for something nobody else will say.",
    "The ✓ under the box tells you an answer is on the list and how we spell it.",
    "Typos, capitals, accents, a leading 'The' and plurals don't matter: 'mangoes' counts as Mango.",
    "Nicknames often work too, like SRK or Big B.",
    "The host can switch to 1 answer each, or add the hard categories with Everything.",
  ],
};
