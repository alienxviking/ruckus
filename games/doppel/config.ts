import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "phrases",
      label: "Phrases",
      options: [
        { value: 3, label: "3" },
        { value: 5, label: "5" },
        { value: 8, label: "8" },
      ],
      default: 5,
      hint: "Everyone gets the same phrases, easiest first.",
    },
  ],
  bots: true,
};
