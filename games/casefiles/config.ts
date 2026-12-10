import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "cases",
      label: "Cases",
      options: [
        { value: 1, label: "1" },
        { value: 2, label: "2" },
        { value: 3, label: "3" },
      ],
      default: 2,
      hint: "About 4 minutes per case.",
    },
    {
      kind: "choice",
      key: "insider",
      label: "Secret Insider",
      options: [
        { value: "on", label: "On" },
        { value: "off", label: "Off · everyone's a detective" },
      ],
      default: "on",
      hint: "One player knows who did it and can post fake clues.",
    },
  ],
  bots: true,
};
