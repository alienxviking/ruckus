import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "minutes",
      label: "Clock",
      options: [
        { value: 6, label: "6 min · tense" },
        { value: 8, label: "8 min" },
        { value: 10, label: "10 min · relaxed" },
      ],
      default: 8,
    },
    {
      kind: "choice",
      key: "locks",
      label: "Locks",
      options: [
        { value: 4, label: "4" },
        { value: 5, label: "5" },
        { value: 6, label: "6" },
      ],
      default: 5,
      hint: "The last one is always the door.",
    },
  ],
  bots: true,
};
