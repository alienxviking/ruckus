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
  ],
  bots: true,
};
