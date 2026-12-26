// Server-side game logic, keyed by catalog id.
import type { GameDef } from "../shared/game";
import sketch from "./sketch/server";
import trivia from "./trivia/server";
import letters from "./letters/server";
import snakes from "./snakes/server";
import impostor from "./impostor/server";
import fib from "./fib/server";
import mindmeld from "./mindmeld/server";
import dial from "./dial/server";
import dots from "./dots/server";
import fourrow from "./fourrow/server";
import tictactoe from "./tictactoe/server";
import garble from "./garble/server";
import barrage from "./barrage/server";
import blitz from "./blitz/server";
import warlords from "./warlords/server";
import incognito from "./incognito/server";
import potato from "./potato/server";
import putt from "./putt/server";
import pixels from "./pixels/server";
import doublecross from "./doublecross/server";
import outbreak from "./outbreak/server";
import snowball from "./snowball/server";
import defuse from "./defuse/server";
import emojicharades from "./emojicharades/server";
import mashup from "./mashup/server";
import smuggle from "./smuggle/server";
import hotseat from "./hotseat/server";
import truths from "./truths/server";
import tug from "./tug/server";
import flags from "./flags/server";
import salvo from "./salvo/server";
import seeds from "./seeds/server";
import flip from "./flip/server";
import ladder from "./ladder/server";
import doppel from "./doppel/server";
import deepcut from "./deepcut/server";
import linkup from "./linkup/server";
import miniludo from "./miniludo/server";
import casefiles from "./casefiles/server";
import lockedroom from "./lockedroom/server";
import closest from "./closest/server";
import pindrop from "./pindrop/server";
import typerace from "./typerace/server";
import stack from "./stack/server";
import pairs from "./pairs/server";
import codeword from "./codeword/server";
import wordwheel from "./wordwheel/server";
import anagram from "./anagram/server";
import ninebox from "./ninebox/server";
import groupup from "./groupup/server";

export const GAME_DEFS: Record<string, GameDef> = {
  sketch,
  trivia,
  letters,
  snakes,
  impostor,
  fib,
  mindmeld,
  dial,
  dots,
  fourrow,
  tictactoe,
  garble,
  barrage,
  blitz,
  warlords,
  incognito,
  potato,
  putt,
  pixels,
  doublecross,
  outbreak,
  snowball,
  defuse,
  emojicharades,
  mashup,
  smuggle,
  hotseat,
  truths,
  tug,
  flags,
  salvo,
  seeds,
  flip,
  ladder,
  doppel,
  deepcut,
  linkup,
  miniludo,
  casefiles,
  lockedroom,
  closest,
  pindrop,
  typerace,
  stack,
  pairs,
  codeword,
  wordwheel,
  anagram,
  ninebox,
  groupup,
};
