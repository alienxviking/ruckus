"use client";

// Client components for each game, keyed by catalog id. Each game is its own
// lazily loaded chunk: the room only downloads the game being played, and a
// broken game cannot take down the rest of the site.
import dynamic from "next/dynamic";
import { memo, type ComponentType } from "react";
import type { GameClientProps } from "@/shared/client-game";

function Loading() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-sm text-muted" role="status">
      <span className="flex items-center gap-2">
        <span aria-hidden className="size-5 rounded-full border-2 border-line border-t-brand motion-safe:animate-[spin_0.8s_linear_infinite]" />
        Loading game…
      </span>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyGameClient = ComponentType<GameClientProps<any, any>>;

/** Loaders for each game's client chunk (also used to preload it before the game starts). */
const LOADERS: Record<string, () => Promise<{ default: AnyGameClient }>> = {
  sketch: () => import("./sketch/client"),
  trivia: () => import("./trivia/client"),
  letters: () => import("./letters/client"),
  snakes: () => import("./snakes/client"),
  impostor: () => import("./impostor/client"),
  fib: () => import("./fib/client"),
  mindmeld: () => import("./mindmeld/client"),
  dial: () => import("./dial/client"),
  dots: () => import("./dots/client"),
  fourrow: () => import("./fourrow/client"),
  tictactoe: () => import("./tictactoe/client"),
  garble: () => import("./garble/client"),
  barrage: () => import("./barrage/client"),
  blitz: () => import("./blitz/client"),
  warlords: () => import("./warlords/client"),
  incognito: () => import("./incognito/client"),
  potato: () => import("./potato/client"),
  putt: () => import("./putt/client"),
  pixels: () => import("./pixels/client"),
  doublecross: () => import("./doublecross/client"),
  outbreak: () => import("./outbreak/client"),
  snowball: () => import("./snowball/client"),
  defuse: () => import("./defuse/client"),
  emojicharades: () => import("./emojicharades/client"),
  mashup: () => import("./mashup/client"),
  smuggle: () => import("./smuggle/client"),
  hotseat: () => import("./hotseat/client"),
  truths: () => import("./truths/client"),
  tug: () => import("./tug/client"),
  flags: () => import("./flags/client"),
  salvo: () => import("./salvo/client"),
  seeds: () => import("./seeds/client"),
  flip: () => import("./flip/client"),
  ladder: () => import("./ladder/client"),
  doppel: () => import("./doppel/client"),
  deepcut: () => import("./deepcut/client"),
  linkup: () => import("./linkup/client"),
  miniludo: () => import("./miniludo/client"),
  casefiles: () => import("./casefiles/client"),
  lockedroom: () => import("./lockedroom/client"),
  closest: () => import("./closest/client"),
  pindrop: () => import("./pindrop/client"),
  typerace: () => import("./typerace/client"),
  stack: () => import("./stack/client"),
  pairs: () => import("./pairs/client"),
  codeword: () => import("./codeword/client"),
  wordwheel: () => import("./wordwheel/client"),
  anagram: () => import("./anagram/client"),
  ninebox: () => import("./ninebox/client"),
  groupup: () => import("./groupup/client"),
};

export const GAME_CLIENTS: Record<string, AnyGameClient> = Object.fromEntries(
  // memo: chat lines and room updates don't re-render a running game unless its props change.
  Object.entries(LOADERS).map(([id, load]) => [id, memo(dynamic(load, { ssr: false, loading: Loading }))]),
);

const preloaded = new Set<string>();
/** Start downloading a game's code early (e.g. as soon as the host picks it). */
export function preloadGame(id: string) {
  const load = LOADERS[id];
  if (!load || preloaded.has(id)) return;
  preloaded.add(id);
  load().catch(() => preloaded.delete(id));
}
