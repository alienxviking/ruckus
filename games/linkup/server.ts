import type { GameDef } from "../../shared/game";

// Placeholder: replaced by the real game.
export interface StubState {
  over: boolean;
}

export const linkup: GameDef<StubState, unknown> = {
  id: "linkup",
  setup() {
    return { over: false };
  },
  action() {
    return false;
  },
  view(s) {
    return s;
  },
};

export default linkup;
