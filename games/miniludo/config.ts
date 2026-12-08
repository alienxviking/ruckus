import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "tokens",
      label: "Tokens each",
      options: [
        { value: 2, label: "2 · Mini" },
        { value: 4, label: "4 · Classic" },
      ],
      default: 2,
      hint: "Mini is about 15 minutes; Classic runs much longer.",
    },
    {
      kind: "choice",
      key: "twists",
      label: "Twists",
      options: [
        { value: "on", label: "Shortcuts + power-ups" },
        { value: "off", label: "Off" },
      ],
      default: "on",
    },
    {
      kind: "choice",
      key: "turn",
      label: "Turn timer",
      options: [
        { value: 15, label: "15s" },
        { value: 20, label: "20s" },
        { value: 30, label: "30s" },
      ],
      default: 20,
    },
  ],
  bots: true,
};
