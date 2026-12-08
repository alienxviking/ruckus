import type { GameRules } from "../rules-types";

export const rules: GameRules = {
  quick: [
    { icon: "type", anim: "tap", text: "Name one thing that fits the category" },
    { icon: "gem", anim: "pulse", text: "Rarer answers score more" },
    { icon: "users", anim: "wiggle", text: "Same answer as someone? Just 1 point" },
  ],
  win: "Most points after the last round",
  goal: "Score the most points over 5 rounds (the host can change this) by naming valid answers that few people would think of.",
  flow: [
    "Each round shows one category, like \"A fruit\" or \"A Bollywood actor\".",
    "You have 30 seconds (the host can change this) to type one answer. Press Lock in when you're sure; you can still edit until time runs out. The round ends early once everyone has locked in.",
    "Then every answer is revealed with how rare it is on our list, plus the most common answers, the Deep Cut and a few you could have said.",
    "Answers that aren't on our list can be allowed by the other players during the reveal.",
    "After the last round the highest total wins.",
  ],
  controls: {
    desktop: ["Type your answer and press Enter to lock it in. Click Edit to change it.", "Click Allow on someone's answer that isn't on our list but should count."],
    touch: ["Type your answer and tap Lock in. Tap Edit to change it.", "Tap Allow on someone's answer that isn't on our list but should count."],
  },
  scoring: [
    "Common answers (the top 20% of our list) score 1 point, Solid ones (the next 30%) score 3, Rare ones (the rest) score 6.",
    "A Deep Cut, the rarest gem on the list, scores 10.",
    "If two or more players give the same answer, each of them scores 1.",
    "An answer that isn't on our list scores 0, or 3 if a majority of the other players allow it. Blank answers score 0.",
    "Highest total after the last round wins. Tied players share the win.",
  ],
  tips: [
    "Skip the first thing that comes to mind: everyone else thought of it too.",
    "Watch the line under the box while you type: it tells you if your answer is on the list and how we spell it.",
    "Typos, capitals, accents, a leading 'The' and plurals don't matter: 'mangoes' counts as Mango.",
    "Nicknames often work too, like SRK or Big B.",
  ],
};
