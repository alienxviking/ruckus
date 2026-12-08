import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { previewMove, swapOptions, type LudoState } from "./server";
import {
  AUTO_MS,
  AWAY_MS,
  BASE,
  COLUMN_START,
  HOME,
  HOME_COLUMNS,
  LOOP,
  PASS_MS,
  POWER_TILES,
  SAFE,
  SHORTCUTS,
  STARS,
  TRACK,
  TRACK_END,
  TURN_MS,
  entryIndex,
  pointOf,
  relOf,
  startIndex,
  trackIndex,
  type LudoView,
} from "./shared";

// Run: npx tsx games/miniludo/miniludo.test.ts

let passed = 0;
function check(cond: unknown, msg: string): asserts cond {
  assert(cond, msg);
  passed += 1;
}

// ---------- harness ----------

function start(n: number, opts: { seed?: number; settings?: Settings; bots?: number; dice?: number[] } = {}) {
  const t = makeTestCtx(n, opts.seed ?? 42, opts.settings ?? {}, opts.bots ?? 0);
  const s: LudoState = game.setup(t.ctx);
  // Scenarios are written against lobby order.
  s.seats = t.ctx.players.map((p) => p.id).slice(0, 4);
  return { t, s };
}
type G = ReturnType<typeof start>;

/** Force the next die faces (the game rolls 1 + floor(random * 6)). */
function rig(g: G, faces: number[]) {
  const real = g.t.ctx.random;
  const queue = faces.slice();
  g.t.ctx.random = () => {
    const f = queue.shift();
    if (f === undefined) {
      g.t.ctx.random = real;
      return real();
    }
    return (f - 1) / 6 + 0.01;
  };
}

const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const mover = (g: G) => g.s.seats[g.s.turn];
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as LudoView;
const s_ = (g: G): LudoState => g.s; // fresh read (no stale narrowing)
function wait(g: G, ms: number) {
  g.t.advance(ms);
  return tick(g);
}
function rollAs(g: G, face: number) {
  rig(g, [face]);
  return act(g, mover(g), { type: "roll" });
}
function setConnected(g: G, id: string, on: boolean) {
  const p = g.t.ctx.players.find((x) => x.id === id)!;
  p.connected = on;
  if (on) game.playerReturned!(g.s, id, g.t.ctx);
  else game.playerLeft!(g.s, id, g.t.ctx);
}

// ---------- geometry ----------
{
  check(TRACK.length === LOOP && LOOP === 52, "52-square loop");
  const keys = new Set(TRACK.map(([r, c]) => `${r},${c}`));
  check(keys.size === 52, "loop squares are distinct");
  for (let i = 0; i < LOOP; i++) {
    const [r1, c1] = TRACK[i];
    const [r2, c2] = TRACK[(i + 1) % LOOP];
    check(Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1, `track step ${i} is to a neighbouring square`);
    const inCross = (r1 >= 6 && r1 <= 8) || (c1 >= 6 && c1 <= 8);
    check(inCross && !(r1 >= 6 && r1 <= 8 && c1 >= 6 && c1 <= 8), `track square ${i} is on an arm`);
  }
  check(JSON.stringify(TRACK[startIndex(0)]) === "[6,1]", "red starts at (6,1)");
  check(JSON.stringify(TRACK[startIndex(1)]) === "[1,8]", "green starts at (1,8)");
  check(JSON.stringify(TRACK[startIndex(2)]) === "[8,13]", "yellow starts at (8,13)");
  check(JSON.stringify(TRACK[startIndex(3)]) === "[13,6]", "blue starts at (13,6)");
  check(JSON.stringify(TRACK[entryIndex(0)]) === "[7,0]", "red turns in at (7,0)");
  check(JSON.stringify(TRACK[entryIndex(1)]) === "[0,7]", "green turns in at (0,7)");
  check(JSON.stringify(HOME_COLUMNS[0]) === "[[7,1],[7,2],[7,3],[7,4],[7,5]]", "red home column");
  check(JSON.stringify(HOME_COLUMNS[2]) === "[[7,13],[7,12],[7,11],[7,10],[7,9]]", "yellow home column");
  for (let c = 0; c < 4; c++) {
    const [er, ec] = TRACK[entryIndex(c)];
    const [hr, hc] = HOME_COLUMNS[c][0];
    check(Math.abs(er - hr) + Math.abs(ec - hc) === 1, `colour ${c}: home column follows its entry square`);
    const [lr, lc] = HOME_COLUMNS[c][4];
    check(Math.abs(lr - 7) + Math.abs(lc - 7) === 2, `colour ${c}: last column square touches the centre`);
    check(trackIndex(c, TRACK_END) === entryIndex(c), `colour ${c}: position 50 is its entry square`);
    check(relOf(c, startIndex(c)) === 0, `colour ${c}: start is relative 0`);
  }
  check(SAFE.length === 8, "8 safe squares");
  check(JSON.stringify(STARS.map((i) => TRACK[i])) === "[[2,6],[6,12],[12,8],[8,2]]", "stars at the classic spots");
  for (const i of [...SHORTCUTS, ...POWER_TILES]) check(!SAFE.includes(i), `tile ${i} is not on a safe square`);
  for (const i of SHORTCUTS) check(!POWER_TILES.includes((i + 6) % LOOP), "a shortcut never flings onto a power tile");
  check(new Set(SHORTCUTS.map((i) => Math.floor(i / 13))).size === 4, "one shortcut per quarter");
  check(new Set(POWER_TILES.map((i) => Math.floor(i / 13))).size === 4, "one power tile per quarter");
  const [x, y] = pointOf(0, 0, 0, 2);
  check(x === 1.5 && y === 6.5, "token point is the cell centre");
}

// ---------- seating ----------
{
  for (const [n, colors] of [
    [2, [0, 2]],
    [3, [0, 1, 2]],
    [4, [0, 1, 2, 3]],
  ] as const) {
    const t = makeTestCtx(n, 7);
    const s = game.setup(t.ctx);
    check(JSON.stringify(s.colors) === JSON.stringify(colors), `${n} players get colours ${colors.join(",")}`);
    check(s.seats.length === n && new Set(s.seats).size === n, `${n} seats, everyone once`);
    check(s.tokens.every((ts) => ts.length === 2 && ts.every((p) => p === BASE)), "2 tokens each, all in base");
    check(s.turn === 0 && s.phase === "roll", "red rolls first");
  }
  const orders = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) orders.add(game.setup(makeTestCtx(4, seed).ctx).seats.join());
  check(orders.size > 1, "seat order is shuffled");
  const classic = game.setup(makeTestCtx(2, 1, { tokens: 4 }).ctx);
  check(classic.tokens[0].length === 4 && classic.tokenCount === 4, "Classic: 4 tokens");
  const timed = game.setup(makeTestCtx(2, 1, { turn: 15 }).ctx);
  check(timed.turnMs === 15_000 && timed.endsAt - timed.stepStartedAt === 15_000, "15s turn clock");
  check(game.setup(makeTestCtx(2, 1).ctx).turnMs === TURN_MS, "20s by default");
}

// ---------- entering ----------
{
  const g = start(2);
  check(rollAs(g, 3), "roll accepted");
  check(s_(g).phase === "pass" && s_(g).movable.length === 0, "a 3 can't bring a token out");
  check(!act(g, "p0", { type: "roll" }), "can't roll during the pass beat");
  wait(g, PASS_MS);
  check(s_(g).turn === 1 && s_(g).phase === "roll", "turn passes after the beat");
  rollAs(g, 1);
  check(s_(g).phase === "move" && s_(g).movable.length === 2, "a 1 can bring a token out");
  check(s_(g).autoAt !== null, "both tokens in base = one distinct move: auto-move scheduled");
  wait(g, AUTO_MS);
  check(s_(g).tokens[1][0] === 0, "only move made automatically: token on its start");
  check(s_(g).turn === 0, "a 1 gives no extra roll");
  rollAs(g, 6);
  check(act(g, "p0", { type: "move", token: 1 }), "move token 1 out");
  check(s_(g).tokens[0][1] === 0 && s_(g).turn === 0 && s_(g).phase === "roll", "a 6 brings a token out and rolls again");
}

// ---------- choose between moves; junk ----------
{
  const g = start(2);
  g.s.twists = false;
  g.s.tokens[0] = [10, BASE];
  rollAs(g, 6);
  check(s_(g).movable.length === 2 && s_(g).autoAt === null, "two different moves: player chooses");
  for (const junk of [null, 5, "x", [], {}, { type: "move" }, { type: "move", token: 7 }, { type: "move", token: 0.5 }, { type: "roll" }, { type: "power", power: "double" }, { type: "nope" }]) {
    check(!act(g, "p0", junk), `junk rejected: ${JSON.stringify(junk)}`);
  }
  check(!act(g, "p1", { type: "move", token: 0 }), "not your turn");
  check(!act(g, "stranger", { type: "roll" }), "outsider rejected");
  check(act(g, "p0", { type: "move", token: 0 }), "move token 0");
  check(s_(g).tokens[0][0] === 16, "moved 6 squares");
}

// ---------- triple six ----------
{
  const g = start(2);
  g.s.tokens[0] = [20, 30];
  g.s.twists = false;
  rollAs(g, 6);
  act(g, "p0", { type: "move", token: 0 });
  rollAs(g, 6);
  act(g, "p0", { type: "move", token: 0 });
  check(s_(g).turn === 0 && s_(g).sixes === 2, "two 6s, still rolling");
  rollAs(g, 6);
  check(s_(g).phase === "pass" && s_(g).last?.kind === "triple", "third 6: no move");
  check(s_(g).tokens[0][0] === 32, "earlier moves stand");
  wait(g, PASS_MS);
  check(s_(g).turn === 1, "third 6 ends the turn");
}

// ---------- captures and safe squares ----------
{
  const g = start(2);
  g.s.twists = false;
  // Red at 20; yellow token placed 3 squares ahead on the shared track.
  g.s.tokens[0] = [20, BASE];
  const target = trackIndex(0, 23);
  g.s.tokens[1] = [relOf(2, target), BASE];
  rollAs(g, 3);
  wait(g, AUTO_MS);
  check(s_(g).tokens[1][0] === BASE, "landing on a rival sends it to base");
  check(s_(g).last?.captured?.length === 1, "capture recorded");
  check(s_(g).turn === 0 && s_(g).phase === "roll", "capture earns another roll");

  // Safe square: star 8 after red's start.
  const g2 = start(2);
  g2.s.twists = false;
  g2.s.tokens[0] = [5, BASE];
  g2.s.tokens[1] = [relOf(2, trackIndex(0, 8)), BASE];
  check(SAFE.includes(trackIndex(0, 8)), "red+8 is a star");
  rollAs(g2, 3);
  wait(g2, AUTO_MS);
  check(s_(g2).tokens[0][0] === 8 && s_(g2).tokens[1][0] !== BASE, "no capture on a safe square: both share it");
  check(s_(g2).turn === 1, "no extra roll");

  // Own tokens stack freely.
  const g3 = start(2);
  g3.s.twists = false;
  g3.s.tokens[0] = [10, 14];
  rollAs(g3, 4);
  act(g3, "p0", { type: "move", token: 0 });
  check(s_(g3).tokens[0][0] === 14 && s_(g3).tokens[0][1] === 14, "two own tokens on one square is fine");
}

// ---------- home column, exact roll ----------
{
  const g = start(2);
  g.s.tokens[0] = [53, HOME];
  rollAs(g, 4);
  check(s_(g).phase === "pass", "overshooting home: can't move");
  wait(g, PASS_MS);
  g.s.turn = 0;
  g.s.phase = "roll";
  rollAs(g, 3);
  wait(g, AUTO_MS);
  check(s_(g).phase === "over" && s_(g).winner === 0, "exact roll home: all tokens home wins");
  check(g.t.result?.winners[0] === "p0", "winner reported");
  const sc = g.t.result!.scores!;
  check(sc.p0 === 2 * (HOME + 1), "winner scores max progress");
  check(sc.p1 === 0, "loser in base scores 0");
  check(/Player0 wins Mini Ludo/.test(g.t.result!.headline), "headline names the winner");
  check(!act(g, "p1", { type: "roll" }), "no actions after the end");

  // Passing the entry square turns into the home column.
  const g2 = start(2);
  g2.s.twists = false;
  g2.s.tokens[0] = [48, BASE];
  rollAs(g2, 5);
  wait(g2, AUTO_MS);
  check(s_(g2).tokens[0][0] === 53 && s_(g2).tokens[0][0] >= COLUMN_START, "into the home column");
}

// ---------- ranking by progress ----------
{
  const g = start(3);
  g.s.twists = false;
  g.s.tokens = [
    [55, HOME],
    [30, 10],
    [BASE, 2],
  ];
  rollAs(g, 1);
  act(g, "p0", { type: "move", token: 0 });
  const sc = g.t.result!.scores!;
  check(sc.p0 > sc.p1 && sc.p1 > sc.p2, "others ranked by progress");
  check(sc.p1 === 31 + 11 && sc.p2 === 0 + 3, "progress = squares travelled (+1 per token out)");
}

// ---------- shortcuts ----------
{
  const g = start(2);
  const sc = SHORTCUTS[0];
  const rel = relOf(0, sc);
  g.s.tokens[0] = [rel - 2, BASE];
  g.s.tokens[1] = [relOf(2, trackIndex(0, rel + 6)), BASE]; // a rival at the landing spot
  rollAs(g, 2);
  wait(g, AUTO_MS);
  check(s_(g).tokens[0][0] === rel + 6, "shortcut flings 6 squares on");
  check(s_(g).last?.fling === true && s_(g).last?.land === rel, "fling recorded with its landing");
  check(s_(g).tokens[1][0] === BASE, "capture at the fling's landing applies");
  // Twists off: no fling.
  const g2 = start(2, { settings: { twists: "off" } });
  g2.s.seats = ["p0", "p1"];
  g2.s.tokens[0] = [rel - 2, BASE];
  rollAs(g2, 2);
  wait(g2, AUTO_MS);
  check(s_(g2).tokens[0][0] === rel, "twists off: shortcut is a plain square");
}

// ---------- power tiles ----------
{
  const g = start(2);
  const rel = relOf(0, POWER_TILES[1]);
  g.s.tokens[0] = [rel - 4, BASE];
  rig(g, [4, 1]); // die 4, then the power pick (1 -> lowest bucket)
  act(g, "p0", { type: "roll" });
  wait(g, AUTO_MS);
  check(s_(g).powers[0] === "double", "landing on a power tile gives a power");
  check(s_(g).last?.gained === "double", "gain recorded");
}

// ---------- Double ----------
{
  const g = start(2);
  g.s.twists = false;
  g.s.tokens[0] = [10, BASE];
  g.s.powers[0] = "double";
  check(!act(g, "p0", { type: "power", power: "shield", token: 0 }), "can't play a power you don't hold");
  check(act(g, "p0", { type: "power", power: "double" }), "play Double");
  check(s_(g).powers[0] === null && s_(g).doubleArmed[0], "Double armed, card used");
  rollAs(g, 6);
  check(s_(g).value === 12 && s_(g).doubled, "6 doubled is 12");
  check(s_(g).movable.join() === "0,1", "the die face (6) still brings a token out");
}
{
  const g = start(2);
  g.s.twists = false;
  g.s.tokens[0] = [10, 20];
  g.s.powers[0] = "double";
  act(g, "p0", { type: "power", power: "double" });
  rollAs(g, 6);
  act(g, "p0", { type: "move", token: 0 });
  check(s_(g).tokens[0][0] === 22, "moved 12");
  check(s_(g).turn === 1, "doubled rolls never roll again");
  check(!s_(g).doubleArmed[0], "Double is spent");
}

// ---------- Shield ----------
{
  const g = start(2);
  g.s.twists = false;
  const spot = trackIndex(2, 20); // yellow token at its 20
  g.s.tokens[1] = [20, BASE];
  g.s.tokens[0] = [relOf(0, spot) - 3, BASE];
  g.s.turn = 1;
  g.s.powers[1] = "shield";
  check(!act(g, "p1", { type: "power", power: "shield", token: 1 }), "can't shield a token in base");
  check(act(g, "p1", { type: "power", power: "shield", token: 0 }), "shield a track token");
  check(s_(g).shields[1][0], "shield on");
  rollAs(g, 2); // yellow has to move the shielded token (only one on the track) — 2 squares.
  wait(g, AUTO_MS);
  // Put it back where red can hit it.
  g.s.tokens[1][0] = 20;
  check(s_(g).turn === 0, "red's turn");
  rollAs(g, 3);
  wait(g, AUTO_MS);
  check(s_(g).tokens[1][0] === 20, "shielded token can't be captured");
  check(s_(g).turn === 1, "no capture, no extra roll");
  check(!s_(g).shields[1][0], "shield ends when its owner's next turn starts");
}

// ---------- Swap ----------
{
  const g = start(2);
  g.s.twists = false;
  g.s.tokens[0] = [5, BASE];
  g.s.tokens[1] = [20, 30];
  g.s.powers[0] = "swap";
  const theirIdx = trackIndex(2, 20);
  check(!act(g, "p0", { type: "power", power: "swap", token: 1, seat: 1, other: 0 }), "swap needs your token on the track");
  check(!act(g, "p0", { type: "power", power: "swap", token: 0, seat: 0, other: 0 }), "can't swap with yourself");
  check(!act(g, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 9 }), "no such rival token");
  g.s.shields[1][1] = true;
  check(!act(g, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 1 }), "can't swap with a shielded token");
  check(swapOptions(g.s, 0).length === 1, "one legal swap");
  check(act(g, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 0 }), "swap");
  check(trackIndex(0, s_(g).tokens[0][0]) === theirIdx, "my token is where theirs was");
  check(trackIndex(2, s_(g).tokens[1][0]) === trackIndex(0, 5), "theirs is where mine was");
  check(s_(g).powers[0] === null && s_(g).phase === "roll", "power spent, still my roll");

  const g2 = start(2);
  g2.s.tokens[0] = [5, BASE];
  g2.s.tokens[1] = [relOf(2, STARS[1]), 51];
  g2.s.powers[0] = "swap";
  check(!act(g2, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 0 }), "can't swap onto a safe square");
  check(!act(g2, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 1 }), "can't swap with a home-column token");
  // The one square a colour never uses (just behind its own start).
  g2.s.tokens[1] = [relOf(2, (startIndex(0) + LOOP - 1) % LOOP), BASE];
  check(!act(g2, "p0", { type: "power", power: "swap", token: 0, seat: 1, other: 0 }), "can't swap onto the square behind your start");
  g2.s.phase = "move";
  check(!act(g2, "p0", { type: "power", power: "double" }), "powers only before rolling");
}

// ---------- timeouts and away ----------
{
  const g = start(2);
  g.s.tokens[0] = [10, 20];
  g.s.twists = false;
  g.t.advance(TURN_MS - 1);
  tick(g);
  check(s_(g).rolls === 0, "nothing before the clock runs out");
  rig(g, [5]);
  wait(g, 1);
  check(s_(g).rolls === 1 && s_(g).last?.kind === "move" && s_(g).last?.auto, "timeout: auto-roll and auto-move");
  check(s_(g).turn === 1 && s_(g).strikes[0] === 1, "strike recorded");

  // Idle twice in a row: steps auto-play after 2s until they act.
  g.s.turn = 0;
  g.s.phase = "roll";
  g.s.endsAt = g.t.ctx.now();
  rig(g, [2]);
  wait(g, 0);
  check(s_(g).strikes[0] === 2, "second strike");
  wait(g, PASS_MS); // let p1 settle if their roll passes
  g.s.turn = 1;
  g.s.phase = "roll";
  g.s.endsAt = g.t.ctx.now() + 99999;
  rollAs(g, 2);
  wait(g, PASS_MS);
  check(s_(g).turn === 0 && s_(g).endsAt - g.t.ctx.now() === AWAY_MS, "idle player gets a 2s clock");
  check(view(g, "p1").away[0], "view marks them away");
  rollAs(g, 4);
  check(s_(g).strikes[0] === 0, "acting clears strikes");

  // Disconnected: 2s.
  const g2 = start(2);
  setConnected(g2, "p0", false);
  check(s_(g2).endsAt - g2.t.ctx.now() === AWAY_MS, "disconnected mover: clock cut to 2s");
  rig(g2, [3]);
  wait(g2, AWAY_MS);
  check(s_(g2).rolls === 1, "away player's turn auto-plays");
  check(s_(g2).strikes[0] === 0, "no strikes while disconnected");
  setConnected(g2, "p0", true);
  wait(g2, PASS_MS);
  check(s_(g2).turn === 1, "pass after auto-roll");
}

// ---------- abandonment ----------
{
  const g = start(2);
  setConnected(g, "p1", false);
  wait(g, 1000);
  check(s_(g).aloneSince !== null, "alone noticed");
  for (let i = 0; i < 400 && !g.t.result; i++) wait(g, 250);
  check(g.t.result && g.t.result.winners[0] === "p0", "the one left wins after a minute alone");
}

// ---------- 4 tokens ----------
{
  const g = start(2, { settings: { tokens: 4 } });
  g.s.twists = false;
  rollAs(g, 6);
  check(s_(g).movable.length === 4 && s_(g).autoAt !== null, "4 tokens in base: one distinct move");
  wait(g, AUTO_MS);
  check(s_(g).tokens[0].filter((p) => p === 0).length === 1, "one token out");
}

// ---------- preview purity ----------
{
  const g = start(2);
  g.s.tokens[0] = [10, BASE];
  g.s.face = 3;
  g.s.value = 3;
  const before = JSON.stringify(g.s);
  const o = previewMove(g.s, 0, 0);
  check(o.to === 13 && JSON.stringify(g.s) === before, "preview changes nothing");
}

// ---------- full bot games ----------
function botGame(n: number, seed: number, settings: Settings = {}) {
  const t = makeTestCtx(n, seed, settings, n);
  let s = game.setup(t.ctx);
  let steps = 0;
  while (!t.result && steps < 200_000) {
    t.advance(game.tickMs ?? 200);
    game.tick!(s, t.ctx);
    for (const id of t.ids) {
      if (t.result) break;
      const a = game.bot!(s, id, t.ctx);
      if (a) check(game.action(s, id, a, t.ctx) !== false, "bot action accepted");
    }
    steps += 1;
    if (steps === 500) s = JSON.parse(JSON.stringify(s)); // survives a restart mid-game
  }
  return { t, s, ms: steps * (game.tickMs ?? 200) };
}

const lengths: Record<number, { turns: number[]; mins: number[]; rolls: number[] }> = {};
for (const n of [2, 3, 4]) {
  lengths[n] = { turns: [], mins: [], rolls: [] };
  for (let seed = 1; seed <= 12; seed++) {
    const { t, s, ms } = botGame(n, seed);
    check(t.result && s.phase === "over", `bots finish a ${n}-player game (seed ${seed})`);
    check(s.winner !== null && t.result.winners[0] === s.seats[s.winner], "winner matches");
    check(s.tokens[s.winner].every((p) => p === HOME), "winner has every token home");
    check(Object.keys(t.result.scores!).length === n, "everyone scored");
    check(s.turns < 600, `sane length (${s.turns} turns)`);
    lengths[n].turns.push(s.turns);
    lengths[n].rolls.push(s.rolls);
    lengths[n].mins.push(ms / 60000);
  }
}
{
  const { t, s } = botGame(4, 5, { tokens: 4 });
  check(t.result && s.tokens[s.winner!].every((p) => p === HOME), "Classic 4-token bot game finishes");
}
{
  const { t } = botGame(2, 9, { twists: "off" });
  check(t.result, "twists-off bot game finishes");
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
for (const n of [2, 3, 4]) {
  const L = lengths[n];
  console.log(
    `${n} players: ${avg(L.turns).toFixed(0)} turns, ${avg(L.rolls).toFixed(0)} rolls, ~${avg(L.mins).toFixed(1)} min at bot pace (range ${Math.min(...L.mins).toFixed(1)}–${Math.max(...L.mins).toFixed(1)})`,
  );
}
console.log(`✓ miniludo: ${passed} checks passed`);
