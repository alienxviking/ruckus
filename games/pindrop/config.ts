import type { GameConfig } from "../../shared/settings";
import { PACKS } from "./shared";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "pack",
      label: "Pack",
      options: PACKS.map((p) => ({ value: p.id, label: `${p.emoji} ${p.label}` })),
      default: "all",
      hint: "Pick a theme, or play from every place.",
    },
    {
      kind: "choice",
      key: "rounds",
      label: "Places",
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
      label: "Pin time",
      options: [
        { value: 15, label: "15s" },
        { value: 25, label: "25s" },
        { value: 40, label: "40s" },
      ],
      default: 25,
    },
  ],
  bots: true,
};
