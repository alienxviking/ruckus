import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "rounds",
      label: "Questions",
      options: [
        { value: 5, label: "5" },
        { value: 8, label: "8" },
        { value: 12, label: "12" },
      ],
      default: 8,
    },
    {
      kind: "choice",
      key: "time",
      label: "Guessing time",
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
