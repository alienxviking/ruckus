import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "chains",
      label: "Chains",
      options: [
        { value: 3, label: "3" },
        { value: 5, label: "5" },
      ],
      default: 3,
      hint: "Everyone plays the same chains.",
    },
    {
      kind: "choice",
      key: "level",
      label: "Chain length",
      options: [
        { value: "easy", label: "Easy · 5 words" },
        { value: "normal", label: "Normal · 6 words" },
        { value: "hard", label: "Hard · 7 words" },
      ],
      default: "normal",
      hint: "Longer chains hide more words.",
    },
  ],
  bots: true,
};
