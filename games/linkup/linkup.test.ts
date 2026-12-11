import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { type LinkState } from "./server";
import { PAIRS, WORDS, between, fairAt, generateChain, linked, nextWords } from "./pairs";
import { AWAY_MS, LENGTHS, READY_MS, limitFor, normalize, wordPoints, type LinkView, type NoEvent } from "./shared";

function start(n: number, seed = 7, settings: Settings = {}, bots = 0) {
  const t = makeTestCtx(n, seed, settings, bots);
  const s: LinkState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const result = (g: G) => g.t.result;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as LinkView;
function go(g: G) {
  g.t.advance(READY_MS);
  tick(g);
  assert(g.s.phase === "play", "play after countdown");
}
/** Wait out the between-chains pause if there is one. */
function settle(g: G, id: string) {
  const r = g.s.runs[id];
  if (!r.done && g.t.ctx.now() < r.startedAt) g.t.advance(r.startedAt - g.t.ctx.now());
}
const shownOf = (g: G, id: string): number => g.s.runs[id].shown;
const posOf = (g: G, id: string): number => g.s.runs[id].pos;
const answer = (g: G, id: string) => g.s.chains[g.s.runs[id].idx][g.s.runs[id].pos];
/** Guess the current word right. */
function guess(g: G, id: string, w = answer(g, id)) {
  const r = g.s.runs[id];
  return act(g, id, { type: "guess", c: r.idx, p: r.pos, w });
}
/** Solve the whole current chain first time. */
function solveChain(g: G, id: string) {
  settle(g, id);
  const idx = g.s.runs[id].idx;
  while (!g.s.runs[id].done && g.s.runs[id].idx === idx) assert(guess(g, id) === true, "guess accepted");
}
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A same-length word that fits the letters showing but is wrong. */
function wrongFor(target: string, shown: number) {
  return target.slice(0, shown) + "z".repeat(target.length - shown) === target
    ? target.slice(0, shown) + "q".repeat(target.length - shown)
    : target.slice(0, shown) + "z".repeat(target.length - shown);
}

// ---------- the phrase list ----------
assert(PAIRS.length >= 800, `800+ phrases (${PAIRS.length})`);
assert(new Set(PAIRS).size === PAIRS.length, "no duplicate phrases");
for (const p of PAIRS) {
  assert(/^[a-z]{2,9} [a-z]{2,9}$/.test(p), `phrase format: "${p}"`);
  const [a, b] = p.split(" ");
  assert(a !== b, `phrase repeats a word: ${p}`);
  assert(linked(a, b), `graph has ${p}`);
}
assert(linked("fire", "truck") && linked("truck", "stop") && linked("stop", "sign") && linked("sign", "language"), "the example chain");
assert(!linked("truck", "fire"), "links are one-way");
assert(between("fire", "stop").includes("truck"), "between finds the middle word");
assert(WORDS.length > 500, "plenty of words");

// ---------- chains: valid, fair, deterministic (fuzz) ----------
{
  const seen = new Set<string>();
  for (const len of [5, 6, 7]) {
    let full = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const c = generateChain(rng(seed * 7 + len), len);
      assert(c.length >= 3 && c.length <= len, "chain length");
      if (c.length === len) full++;
      assert(new Set(c).size === c.length, `no repeated words: ${c.join(" ")}`);
      for (let i = 1; i < c.length; i++) assert(linked(c[i - 1], c[i]), `link in list: ${c[i - 1]} ${c[i]}`);
      for (let i = 1; i < c.length - 1; i++) {
        assert(fairAt(c, i), `hidden word unique: ${c.join(" ")} @${i}`);
        const both = between(c[i - 1], c[i + 1]);
        assert(both.length === 1 && both[0] === c[i], "only one word links both neighbours");
        const alike = nextWords(c[i - 1]).filter((x) => x.length === c[i].length && x[0] === c[i][0]);
        assert(alike.length === 1, "first letter + length pins it down");
      }
      seen.add(c.join(" "));
    }
    assert(full >= 490, `almost every seed makes a full ${len}-word chain (${full}/500)`);
  }
  assert(seen.size > 1000, `chains vary (${seen.size} distinct of 1500)`);
  const a = generateChain(rng(99), 6);
  const b = generateChain(rng(99), 6);
  assert(a.join() === b.join(), "same seed, same chain");
  const avoid = new Set(a);
  const c = generateChain(rng(99), 6, avoid);
  assert(c.every((w) => !avoid.has(w)), "avoid list respected");
}

// ---------- scoring ----------
assert(wordPoints(1) === 10 && wordPoints(2) === 7 && wordPoints(3) === 4 && wordPoints(4) === 1 && wordPoints(7) === 1, "10, 7, 4, then 1");
assert(normalize(" Stop-Sign ") === "stopsign" && normalize("TRUCK") === "truck", "normalize");
assert(limitFor(4) === 135_000, "chain clock");

// ---------- determinism and settings ----------
{
  const a = start(1, 123);
  const b = start(3, 123);
  assert(JSON.stringify(a.s.chains) === JSON.stringify(b.s.chains), "chains depend only on the seed");
  const c = start(1, 124);
  assert(JSON.stringify(a.s.chains) !== JSON.stringify(c.s.chains), "different seed, different chains");
  assert(a.s.chains.length === 3 && a.s.chains.every((ch) => ch.length === LENGTHS.normal), "defaults: 3 chains of 6");
  const words = a.s.chains.flat();
  assert(new Set(words).size === words.length, "no word reused across a game's chains");
  const h = start(1, 5, { chains: 5, level: "hard" });
  assert(h.s.chains.length === 5 && h.s.chains.every((ch) => ch.length === 7), "5 hard chains");
  const e = start(1, 5, { level: "easy" });
  assert(e.s.chains.every((ch) => ch.length === 5), "easy chains");
  const junk = start(1, 5, { chains: 99, level: "lol" });
  assert(junk.s.chains.length === 3 && junk.s.chains[0].length === 6, "bad settings fall back to defaults");
}

// ---------- solo: perfect game ----------
{
  const g = start(1, 9);
  const id = g.t.ids[0];
  assert(guess(g, id, "x") === false, "no moves during countdown");
  assert(view(g, id).phase === "ready", "ready view");
  go(g);
  for (let i = 0; i < 3; i++) solveChain(g, id);
  const r = g.s.runs[id];
  assert(r.done && r.results.every((c) => c.end === "linked" && c.pts === 40), "all linked for 40 each");
  assert(result(g), "game ended");
  assert(result(g)!.scores![id] === 120, "score = points");
  assert(result(g)!.winners[0] === id, "solo winner");
  assert(result(g)!.headline === "Player0 linked 3 chains for 120 points", `solo headline: ${result(g)!.headline}`);
}

// ---------- wrong guesses, hints, auto-complete, leniency ----------
{
  const g = start(2, 11);
  const [a, b] = g.t.ids;
  go(g);
  const chain = g.s.chains[0];
  const target = chain[1];
  // Junk is refused without a penalty.
  const junk: unknown[] = [null, 1, "x", [], {}, { type: "guess" }, { type: "guess", c: 0, p: 1, w: 5 }, { type: "guess", c: 1, p: 1, w: target },
    { type: "guess", c: 0, p: 2, w: target }, { type: "guess", c: 0, p: 1, w: "a".repeat(5000) }, { type: "guess", c: 0, p: 1, w: target + "s" },
    { type: "guess", c: 0, p: 1, w: "q" + target.slice(1) }, { type: "hint", c: "0", p: 1 }, { type: "giveup" }, { type: "next", c: 0 }, { type: "__proto__", c: 0 }];
  for (const j of junk) assert(act(g, a, j) === false, `junk refused: ${JSON.stringify(j)?.slice(0, 40)}`);
  assert(shownOf(g, a) === 1 && posOf(g, a) === 1, "no penalty for junk");
  assert(act(g, "stranger", { type: "giveup", c: 0 }) === false, "non-player refused");
  // Wrong guess: shows the next letter, tells only that player.
  const before = g.t.events.length;
  assert(guess(g, a, wrongFor(target, 1)) === true, "wrong guess taken");
  assert(shownOf(g, a) === 2 && posOf(g, a) === 1, "a letter revealed");
  const ev = g.t.events[before];
  assert(ev && ev.to === a && (ev.event as NoEvent).t === "no", "private wrong event");
  const tile = view(g, a).me!.tiles[1];
  assert(tile.s === "active" && tile.shown === target.slice(0, 2) && tile.w === null, "active tile shows two letters, hides the word");
  assert(!JSON.stringify(view(g, a)).includes(`"${target}"`), "hidden word never sent");
  assert(!JSON.stringify(view(g, "spectator")).includes(`"${target}"`), "nor to spectators");
  // A hint shows one more, then solving scores 10 - 3 - 3 = 4.
  assert(act(g, a, { type: "hint", c: 0, p: 1 }) === true, "hint");
  assert(shownOf(g, a) === 3 || posOf(g, a) === 2, "hint revealed a letter");
  if (posOf(g, a) === 1) {
    assert(act(g, a, { type: "hint", c: 0, p: 2 }) === false, "hint for the wrong word refused");
    assert(guess(g, a, target.toUpperCase()) === true, "case-insensitive guess");
    assert(g.s.runs[a].got[0].pts === 4 && g.s.runs[a].got[0].how === "solved", "4 points with 3 letters showing");
  } else {
    assert(g.s.runs[a].got[0].how === "auto" && g.s.runs[a].got[0].pts === 0, "short word filled itself in");
  }
  // Player b: reveal every letter → auto-complete for 0.
  for (let i = 1; i < target.length; i++) assert(act(g, b, { type: "hint", c: 0, p: 1 }) === true, "hint");
  assert(posOf(g, b) === 2 && g.s.runs[b].got[0].how === "auto" && g.s.runs[b].got[0].pts === 0, "auto-complete for 0");
  // Leniency: spaces and hyphens ignored.
  const t2 = answer(g, b);
  assert(guess(g, b, ` ${t2.slice(0, 1)}-${t2.slice(1)} `) === true && g.s.runs[b].got[1].pts === 10, "spaces/hyphens ignored");
}

// ---------- give up, timeout, the pause ----------
{
  const g = start(2, 21);
  const [a, b] = g.t.ids;
  go(g);
  assert(guess(g, a) === true, "first word");
  assert(act(g, a, { type: "giveup", c: 0 }) === true, "give up");
  const r0 = g.s.runs[a].results[0];
  assert(r0.end === "gaveup" && r0.pts === 10 && r0.got.length === 4 && r0.got.slice(1).every((x) => x.how === "missed" && x.pts === 0), "rest revealed at 0");
  assert(g.s.runs[a].idx === 1, "on to chain 2");
  assert(guess(g, a) === false, "no moves during the pause");
  assert(view(g, a).me!.results[0].words.length === 6, "finished chain shown in full");
  assert(act(g, a, { type: "next", c: 1 }) === true, "skip the pause");
  assert(guess(g, a) === true, "moves right after skipping");
  assert(act(g, a, { type: "next", c: 1 }) === false, "nothing to skip mid-chain");
  // b times out on chain 0.
  g.t.advance(limitFor(4));
  tick(g);
  assert(g.s.runs[b].idx === 1 && g.s.runs[b].results[0].end === "time" && g.s.runs[b].results[0].pts === 0, "timed out at 0");
  assert(!result(g), "still going");
  for (const id of [a, b]) while (!g.s.runs[id].done) solveChain(g, id);
  assert(result(g) && result(g)!.winners.length === 1, "one winner");
  const sc = result(g)!.scores!;
  const w = result(g)!.winners[0];
  assert(sc[w] === Math.max(sc[a], sc[b]), "winner has the most points");
  assert(/wins Link Up with \d+ points/.test(result(g)!.headline), `room headline: ${result(g)!.headline}`);
}

// ---------- ties: the faster player wins ----------
{
  const g = start(2, 23, { level: "easy" });
  const [a, b] = g.t.ids;
  go(g);
  for (let i = 0; i < 3; i++) {
    settle(g, a);
    settle(g, b);
    solveChain(g, a);
    g.t.advance(2_000);
    solveChain(g, b);
  }
  assert(result(g)!.winners.length === 1 && result(g)!.winners[0] === a, "faster wins the tie");
  assert(result(g)!.headline.includes("faster on a tie"), result(g)!.headline);
}

// ---------- a player leaving doesn't stall the game ----------
{
  const g = start(3, 31);
  const [a, b, c] = g.t.ids;
  go(g);
  assert(guess(g, c) === true, "c solves one word");
  g.t.ctx.players[2].connected = false;
  game.playerLeft!(g.s, c, g.t.ctx);
  for (const id of [a, b]) while (!g.s.runs[id].done) solveChain(g, id);
  assert(!result(g), "waits a little for the dropped player");
  g.t.advance(AWAY_MS);
  tick(g);
  assert(result(g), "ends once the dropped player has been gone a while");
  assert(!result(g)!.winners.includes(c), "dropped player didn't win");
  assert(result(g)!.scores![c] === 10, "dropped player keeps what they solved");
}
{
  const g = start(2, 32);
  const [a, b] = g.t.ids;
  go(g);
  game.playerLeft!(g.s, b, g.t.ctx);
  g.t.advance(5_000);
  game.playerReturned!(g.s, b, g.t.ctx);
  while (!g.s.runs[a].done) solveChain(g, a);
  g.t.advance(AWAY_MS + 10_000);
  tick(g);
  assert(!result(g), "a returned player is waited for");
  while (!g.s.runs[b].done) solveChain(g, b);
  assert(result(g), "ends when both are done");
}

// ---------- spectators ----------
{
  const g = start(2, 41);
  go(g);
  solveChain(g, g.t.ids[1]);
  const v = view(g, "spectator");
  assert(v.me === null && v.watch && v.watch.id === g.t.ids[1], "spectators follow the leader");
  assert(v.board.find((r) => r.id === g.t.ids[1])!.points === 40, "board points");
}

// ---------- bots finish a room game ----------
{
  const g = start(3, 51, {}, 2);
  const human = g.t.ids[0];
  go(g);
  let guard = 0;
  let wrongs = 0;
  while (!result(g) && guard++ < 40_000) {
    g.t.advance(250);
    for (const id of g.t.ids) {
      if (!g.t.ctx.player(id)?.bot) continue;
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) {
        const before = g.t.events.length;
        game.action(g.s, id, a, g.t.ctx);
        wrongs += g.t.events.length - before;
      }
    }
    if (!g.s.runs[human].done && guard % 40 === 0) act(g, human, { type: "giveup", c: g.s.runs[human].idx });
    tick(g);
  }
  assert(result(g), "bots finished the game");
  const bots = g.t.ids.filter((id) => id.startsWith("bot"));
  const words = bots.flatMap((id) => g.s.runs[id].results.flatMap((r) => r.got));
  const solved = words.filter((w) => w.how === "solved").length;
  assert(solved >= words.length * 0.8, `bots solve most words (${solved}/${words.length})`);
  assert(bots.every((id) => result(g)!.scores![id] > 0), "bots score");
  console.log(`  bots: ${solved}/${words.length} words solved, ${wrongs} wrong guesses, scores ${JSON.stringify(result(g)!.scores)}`);
}

// ---------- solo with a seeded daily-style ctx ends with a score ----------
{
  const g = start(1, 2026);
  const id = g.t.ids[0];
  go(g);
  // Miss a letter on each first word, then let the clock run out on the last chain.
  for (let i = 0; i < 2; i++) {
    settle(g, id);
    const r = g.s.runs[id];
    guess(g, id, wrongFor(answer(g, id), r.shown));
    solveChain(g, id);
  }
  settle(g, id);
  g.t.advance(limitFor(4) + 1);
  tick(g);
  assert(result(g) && typeof result(g)!.scores![id] === "number", "solo ends with a number");
  assert(result(g)!.scores![id] === 2 * (7 + 30), `scored ${result(g)!.scores![id]}`);
}


{
  // Back-to-back games in one room steer away from the last games' words.
  const memory: Record<string, unknown> = {};
  const seen: string[][] = [];
  for (let k = 0; k < 4; k++) {
    const t = makeTestCtx(2, 100 + k, {}, 0, memory);
    const s: LinkState = game.setup(t.ctx);
    seen.push(s.chains.flat());
    assert(s.chains.every((c) => c.length === LENGTHS.normal), "memory never shortens a chain");
  }
  for (let k = 1; k < seen.length; k++) {
    const repeats = seen[k].filter((w) => seen[k - 1].includes(w));
    assert(repeats.length === 0, `game ${k + 1} repeats last game's words: ${repeats}`);
  }
  assert(Array.isArray(memory.recent) && (memory.recent as string[]).length <= 120, "memory capped");
}

{
  // Every phrase is two words, no duplicates; a big variety of hidden words over many chains.
  assert(PAIRS.every((p) => p.split(" ").length === 2), "two words each");
  let x = 1;
  const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296);
  const hidden = new Set<string>();
  for (let i = 0; i < 400; i++) for (const w of generateChain(rnd, 6).slice(1, -1)) hidden.add(w);
  assert(hidden.size >= 250, `variety: ${hidden.size} different hidden words in 400 chains`);
}

console.log("✓ linkup");
