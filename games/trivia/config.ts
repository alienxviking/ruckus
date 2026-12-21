import type { GameConfig } from "../../shared/settings";
import { PACKS } from "./shared";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "pack",
      label: "Pack",
      options: PACKS.map((p) => ({ value: p.id, label: `${p.emoji} ${p.label}` })),
      default: "mixed",
      hint: "Pick a theme, or Mixed for a bit of everything.",
    },
    {
      kind: "choice",
      key: "questions",
      label: "Questions",
      options: [
        { value: 5, label: "5" },
        { value: 10, label: "10" },
        { value: 15, label: "15" },
      ],
      default: 10,
    },
    {
      kind: "choice",
      key: "seconds",
      label: "Time per question",
      options: [
        { value: 10, label: "10s" },
        { value: 15, label: "15s" },
        { value: 20, label: "20s" },
      ],
      default: 15,
    },
    {
      kind: "choice",
      key: "mode",
      label: "Mode",
      options: [
        { value: "solo", label: "Solo" },
        { value: "teams", label: "Red vs Blue" },
      ],
      default: "solo",
      hint: "Red vs Blue: random teams",
    },
  ],
  bots: true,
};
