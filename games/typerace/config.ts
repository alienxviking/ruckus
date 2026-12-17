import type { GameConfig } from "../../shared/settings";

export const config: GameConfig = {
  settings: [
    {
      kind: "choice",
      key: "mode",
      label: "Races",
      options: [
        { value: "mix", label: "Mix it up" },
        { value: "t15", label: "15s sprints" },
        { value: "t30", label: "30s sprints" },
        { value: "t60", label: "60s sprints" },
        { value: "filmy", label: "Filmy lines" },
        { value: "twister", label: "Tongue twisters" },
      ],
      default: "mix",
      hint: "Sprints: type as much as you can before time runs out. Lines and twisters: first to the end wins.",
    },
    {
      kind: "choice",
      key: "rounds",
      label: "Rounds",
      options: [
        { value: 1, label: "1" },
        { value: 3, label: "3" },
        { value: 5, label: "5" },
      ],
      default: 3,
    },
  ],
  bots: true,
};
