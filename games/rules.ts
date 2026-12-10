// Full rules per game, loaded one game at a time when someone opens "How to play".

import type { GameRules } from "./rules-types";

type Loader = () => Promise<{ rules: GameRules }>;

export const RULES: Record<string, Loader> = {
  sketch: () => import("./sketch/rules"),
  trivia: () => import("./trivia/rules"),
  letters: () => import("./letters/rules"),
  snakes: () => import("./snakes/rules"),
  impostor: () => import("./impostor/rules"),
  fib: () => import("./fib/rules"),
  mindmeld: () => import("./mindmeld/rules"),
  dial: () => import("./dial/rules"),
  dots: () => import("./dots/rules"),
  fourrow: () => import("./fourrow/rules"),
  tictactoe: () => import("./tictactoe/rules"),
  garble: () => import("./garble/rules"),
  barrage: () => import("./barrage/rules"),
  blitz: () => import("./blitz/rules"),
  warlords: () => import("./warlords/rules"),
  incognito: () => import("./incognito/rules"),
  potato: () => import("./potato/rules"),
  putt: () => import("./putt/rules"),
  pixels: () => import("./pixels/rules"),
  doublecross: () => import("./doublecross/rules"),
  outbreak: () => import("./outbreak/rules"),
  snowball: () => import("./snowball/rules"),
  defuse: () => import("./defuse/howto"),
  emojicharades: () => import("./emojicharades/rules"),
  mashup: () => import("./mashup/rules"),
  smuggle: () => import("./smuggle/rules"),
  hotseat: () => import("./hotseat/rules"),
  truths: () => import("./truths/rules"),
  tug: () => import("./tug/rules"),
  flags: () => import("./flags/rules"),
  salvo: () => import("./salvo/rules"),
  seeds: () => import("./seeds/rules"),
  flip: () => import("./flip/rules"),
  ladder: () => import("./ladder/rules"),
  deepcut: () => import("./deepcut/rules"),
  linkup: () => import("./linkup/rules"),
  miniludo: () => import("./miniludo/rules"),
  casefiles: () => import("./casefiles/rules"),
  stack: () => import("./stack/rules"),
  pairs: () => import("./pairs/rules"),
  codeword: () => import("./codeword/rules"),
  wordwheel: () => import("./wordwheel/rules"),
  ninebox: () => import("./ninebox/rules"),
  groupup: () => import("./groupup/rules"),
};

export type { GameRules };
