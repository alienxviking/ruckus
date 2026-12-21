import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { type DoppelState } from "./server";
import { PHRASES, alternatives, judge, norm } from "./data";
import { BETWEEN_MS, FIRST_PTS, LIMIT_MS, READY_MS, SECOND_PTS, phrasePoints, type DoppelView, type NoEvent } from "./shared";

function start(n: number, seed = 7, settings: Settings = {}, bots = 0) {
  const t = makeTestCtx(n, seed, settings, bots);
  const s: DoppelState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as DoppelView;
function go(g: G) {
  g.t.advance(READY_MS);
  tick(g);
  assert(g.s.phase === "play", "play after countdown");
}
function settle(g: G, id: string) {
  const r = g.s.runs[id];
  if (!r.done && g.t.ctx.now() < r.startedAt) g.t.advance(r.startedAt - g.t.ctx.now());
}
const cur = (g: G, id: string) => PHRASES[g.s.phrases[g.s.runs[id].idx]];
function solve(g: G, id: string) {
  settle(g, id);
  const p = cur(g, id);
  assert(act(g, id, { type: "guess", p: g.s.runs[id].idx, a: p.answer[0], n: p.answer[1] }) === true, "solve");
}

// ---------- data sanity ----------
for (const p of PHRASES) {
  const tag = p.clue.join(" ");
  assert(norm(p.answer[0])[0] === norm(p.answer[1])[0], `${tag}: answer shares a first letter`);
  assert(judge(p, p.answer[0], p.answer[1]) === "ok", `${tag}: answer is valid`);
  assert(norm(p.answer[0]) !== norm(p.clue[0]) && norm(p.answer[1]) !== norm(p.clue[1]), `${tag}: answer avoids clue words`);
  assert(Math.min(p.answer[0].length, p.answer[1].length) >= 3, `${tag}: room for boosts`);
}
for (const t of [1, 2, 3]) assert(PHRASES.filter((p) => p.tier === t).length >= 3, `tier ${t} has enough phrases`);

// ---------- judging ----------
{
  const p = PHRASES.find((x) => x.clue.join(" ") === "tasty supper")!;
  assert(judge(p, "Delicious", "DINNER") === "ok", "case-insensitive");
  assert(judge(p, "delicious", "dinners") === "ok", "plural noun");
  assert(judge(p, "savory", "spread") === "ok", "creative twist");
  assert(judge(p, "delicious", "meal") === "letters", "different letters");
  assert(judge(p, "scrumptious", "supper") === "clue", "clue word refused");
  assert(judge(p, "dreadful", "dish") === "wrong", "wrong meaning");
  assert(alternatives(p).length > 0 && !alternatives(p).includes("delicious dinner"), "alternatives exclude the answer");
}

// ---------- scoring ----------
assert(phrasePoints(true, 1, false, 0, 0) === FIRST_PTS, "first guess");
assert(phrasePoints(true, 2, false, 0, 0) === SECOND_PTS, "second guess");
assert(phrasePoints(true, 1, true, 0, 0) > FIRST_PTS, "creative bonus");
assert(phrasePoints(true, 1, false, 2, 0) < FIRST_PTS, "reveals cost");
assert(phrasePoints(false, 1, false, 0, LIMIT_MS) === 0, "miss is 0");
assert(phrasePoints(true, 1, false, 0, LIMIT_MS) > phrasePoints(true, 1, false, 0, 0), "speed bonus");

// ---------- setup: same phrases for everyone, easy first, no repeats ----------
{
  const g = start(3, 11);
  assert(g.s.phrases.length === 5, "5 by default");
  assert(new Set(g.s.phrases).size === 5, "no duplicates");
  const tiers = g.s.phrases.map((i) => PHRASES[i].tier);
  assert(tiers.every((t, i) => i === 0 || t >= tiers[i - 1]), "easy to hard");
  assert(start(1, 1, { phrases: 8 }).s.phrases.length === 8, "8 phrases setting");
  assert(start(1, 1, { phrases: 3 }).s.phrases.length === 3, "3 phrases setting");
  // The view never leaks the answer before a reveal.
  go(g);
  const v = view(g, "p0");
  assert(v.me!.shown[0] === "" && !JSON.stringify(v).includes(cur(g, "p0").answer[1]), "answer hidden");
}

// ---------- a full solo game ----------
{
  const g = start(1, 5);
  go(g);
  const id = "p0";
  // Mismatched letters are refused without using a guess.
  const p0 = cur(g, id);
  const other = p0.noun.find((n) => n[0] !== p0.answer[0][0]) ?? "zzz";
  assert(act(g, id, { type: "guess", p: 0, a: p0.answer[0], n: other }) === false, "letters refused");
  assert(g.s.runs[id].misses.length === 0, "no guess used");
  assert((g.t.events.at(-1)!.event as NoEvent).why === "letters", "letters event");
  solve(g, id);
  assert(g.s.runs[id].results[0].ok && g.s.runs[id].results[0].points >= FIRST_PTS, "first solved");
  // Hint + boost reveal letters.
  settle(g, id);
  assert(act(g, id, { type: "hint", p: 1 }) === true, "hint");
  assert(act(g, id, { type: "hint", p: 1 }) === false, "one hint per phrase");
  assert(act(g, id, { type: "boost", p: 1 }) === true, "boost");
  const v = view(g, id).me!;
  const a1 = cur(g, id).answer;
  assert(v.shown[0] === a1[0].slice(0, 2) && v.shown[1] === a1[1].slice(0, 2), "two letters shown");
  assert(v.hintsLeft === 2 && v.boostsLeft === 1, "pools spent");
  solve(g, id);
  // Two wrong guesses miss the phrase.
  settle(g, id);
  const l = cur(g, id).answer[0][0];
  act(g, id, { type: "guess", p: 2, a: `${l}xx`, n: `${l}yy` });
  assert(act(g, id, { type: "guess", p: 2, a: `${l}xx`, n: `${l}yy` }) === false, "repeat refused");
  act(g, id, { type: "guess", p: 2, a: `${l}xx`, n: `${l}zz` });
  assert(g.s.runs[id].results[2].ok === false && g.s.runs[id].results[2].points === 0, "missed");
  // Skip one, time out one.
  settle(g, id);
  act(g, id, { type: "skip", p: 3 });
  settle(g, id);
  g.t.advance(LIMIT_MS);
  tick(g);
  assert(g.s.phase === "over" && g.t.result !== null, "game over");
  assert(g.t.result!.winners[0] === id, "solo winner");
  assert(g.t.result!.scores![id] === g.s.runs[id].total, "score recorded");
}

// ---------- multiplayer: the game waits for everyone, best total wins ----------
{
  const g = start(2, 9);
  go(g);
  for (let i = 0; i < 5; i++) solve(g, "p0");
  assert(g.s.phase === "play", "still waiting on p1");
  for (let i = 0; i < 5; i++) {
    settle(g, "p1");
    act(g, "p1", { type: "skip", p: i });
  }
  assert((g.s.phase as string) === "over" && g.t.result!.winners.join() === "p0", "p0 wins");
}

// ---------- validation ----------
{
  const g = start(2, 3);
  assert(act(g, "p0", { type: "guess", p: 0, a: "a", n: "a" }) === false, "nothing before start");
  go(g);
  assert(act(g, "p0", null) === false && act(g, "p0", [1]) === false, "junk refused");
  assert(act(g, "p0", { type: "guess", p: 1, a: "a", n: "a" }) === false, "wrong phrase index");
  assert(act(g, "p0", { type: "guess", p: 0, a: 5, n: "a" }) === false, "non-string");
  assert(act(g, "p9", { type: "skip", p: 0 }) === false, "non-player");
  solve(g, "p0");
  assert(act(g, "p0", { type: "guess", p: 1, a: "a", n: "a" }) === false, "nothing during the pause");
  g.t.advance(BETWEEN_MS);
  assert(act(g, "p0", { type: "skip", p: 1 }) === true, "after the pause");
}

// ---------- bots finish a game ----------
{
  const g = start(3, 21, {}, 2);
  go(g);
  for (let i = 0; i < 5; i++) {
    settle(g, "p0");
    act(g, "p0", { type: "skip", p: i });
  }
  for (let step = 0; step < 4000 && g.s.phase !== "over"; step++) {
    g.t.advance(250);
    for (const b of ["bot-0", "bot-1"]) {
      const a = game.bot!(g.s, b, g.t.ctx);
      if (a) game.action(g.s, b, a, g.t.ctx);
    }
    tick(g);
  }
  assert(g.s.phase === "over", "bots finish");
  // Spectators see the leader.
  assert(view(g, "watcher").watch !== null, "spectator watch");
}

// ---------- JSON-safe state ----------
{
  const g = start(2, 4);
  go(g);
  solve(g, "p0");
  const copy = JSON.parse(JSON.stringify(g.s));
  assert(JSON.stringify(copy) === JSON.stringify(g.s), "state round-trips");
}

console.log("doppel: all tests passed");
