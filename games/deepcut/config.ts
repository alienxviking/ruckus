import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "rounds",
      label: "Rounds",
      options: [
        { value: 5, label: "5" },
        { value: 8, label: "8" },
        { value: 10, label: "10" },
      ],
      default: 5,
      hint: "One category per round.",
    },
    {
      kind: "choice",
      key: "answerSec",
      label: "Answer time",
      options: [
        { value: 20, label: "20s" },
        { value: 30, label: "30s" },
        { value: 45, label: "45s" },
      ],
      default: 30,
    },
    {
      kind: "choice",
      key: "tries",
      label: "Answers each",
      options: [
        { value: 3, label: "3 tries" },
        { value: 1, label: "Just 1" },
      ],
      default: 3,
      hint: "With 3 tries, your rarest answer on the list is the one that scores.",
    },
    {
      kind: "choice",
      key: "mix",
      label: "Categories",
      options: [
        { value: "easy", label: "Easy mix" },
        { value: "all", label: "Everything" },
      ],
      default: "easy",
      hint: "Everything adds the hard ones: Greek gods, elements, painters, capitals…",
    },
  ],
  bots: true,
};
