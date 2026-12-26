import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "time",
      label: "Clock",
      options: [
        { value: 45, label: "45 s" },
        { value: 60, label: "60 s" },
        { value: 90, label: "90 s" },
      ],
      default: 60,
      hint: "Time for each rack.",
    },
    {
      kind: "choice",
      key: "rounds",
      label: "Racks",
      options: [
        { value: 3, label: "3" },
        { value: 5, label: "5" },
      ],
      default: 3,
      hint: "Everyone plays the same racks; points add up.",
    },
  ],
  bots: true,
};
