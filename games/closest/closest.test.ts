import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { RECENT, type ClosestState } from "./server";
import { QUESTIONS } from "./data";
import { READY_MS, REVEAL_MS, SETTLE_MS, accuracy, fmt, isBullseye, parseGuess, type ClosestView } from "./shared";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e) {
    console.error(`✗ ${name}\n  ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

function start(n: number, opts: { seed?: number; settings?: Settings; bots?: number; memory?: Record<string, unknown> } = {}) {
  const t = makeTestCtx(n, opts.seed ?? 5, opts.settings ?? {}, opts.bots ?? 0, opts.memory ?? {});
  const s: ClosestState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as ClosestView;
const answer = (g: G) => QUESTIONS[g.s.qs[g.s.round]];
function wait(g: G, ms: number) {
  g.t.advance(ms);
  tick(g);
}
function toGuess(g: G) {
  wait(g, READY_MS);
  assert(g.s.phase === "guess", `guess after ready, got ${g.s.phase}`);
}

test("parseGuess reads plain, grouped, decimal and worded numbers", () => {
  const cases: [string, number | null][] = [
    ["1500", 1500],
    ["1,50,000", 150000],
    ["1.5 lakh", 150000],
    ["2cr", 20000000],
    ["3k", 3000],
    ["4 million", 4000000],
    ["98.6", 98.6],
    [" 42 ", 42],
    ["", null],
    ["abc", null],
    ["12 bananas", null],
    ["-5", null],
    ["1e5", null],
    ["9".repeat(50), null],
  ];
  for (const [raw, want] of cases) assert(parseGuess(raw) === want, `${raw} → ${parseGuess(raw)}, want ${want}`);
});

test("accuracy is by ratio for numbers and by years for years", () => {
  assert(accuracy(100, 100) === 10, "exact is 10");
  assert(accuracy(110, 100) === 8, `10% high is 8, got ${accuracy(110, 100)}`);
  assert(accuracy(9090, 10000) === accuracy(909, 1000), "same ratio, same points");
  assert(accuracy(200, 100) === 0 && accuracy(50, 100) === 0, "double or half is 0");
  assert(accuracy(0, 100) === 0, "zero guess on a positive answer is 0");
  assert(accuracy(1983, 1983, "year") === 10 && accuracy(1980, 1983, "year") === 7 && accuracy(1950, 1983, "year") === 0, "years");
  assert(isBullseye(8900, 8849) && !isBullseye(9000, 8849) && isBullseye(1983, 1983, "year") && !isBullseye(1984, 1983, "year"), "bullseye");
  assert(fmt(150000) === "1,50,000" && fmt(1983, "year") === "1983", `fmt ${fmt(150000)}`);
});

test("question bank is sane", () => {
  assert(QUESTIONS.length >= 100, `only ${QUESTIONS.length} questions`);
  const seen = new Set<string>();
  for (const q of QUESTIONS) {
    assert(!seen.has(q.q), `duplicate: ${q.q}`);
    seen.add(q.q);
    assert(q.a > 0 && Number.isFinite(q.a), `bad answer for ${q.q}`);
    if (q.kind === "year") assert(Number.isInteger(q.a) && q.a > 1000 && q.a < 2100, `bad year ${q.q}`);
    assert(q.q.endsWith("?"), `not a question: ${q.q}`);
  }
});

test("a round: ready → guess → reveal with secret guesses", () => {
  const g = start(3);
  assert(view(g, "p0").question === null, "no question during ready");
  toGuess(g);
  const a = answer(g).a;
  assert(act(g, "p0", { type: "guess", text: String(a) }) === true, "exact guess accepted");
  assert(act(g, "p0", { type: "guess", text: "5" }) === false, "can't change after locking");
  assert(view(g, "p1").mine === null && view(g, "p0").mine !== null, "only you see your guess");
  assert(view(g, "p1").locked.includes("p0"), "everyone sees who locked");
  assert(JSON.stringify(view(g, "p1")).indexOf(`"a":`) < 0, "answer hidden while guessing");
  wait(g, g.s.guessMs);
  assert(g.s.phase === "reveal", `reveal after the timer, got ${g.s.phase}`);
  const r = view(g, "p1").results[0];
  assert(r.a === a, "answer revealed");
  const p0 = r.guesses.find((x) => x.id === "p0")!;
  assert(p0.closest && p0.bullseye && p0.points === 15, `exact = 10 + 3 + 2, got ${p0.points}`);
  assert(r.guesses[0].id === "p0", "closest first");
  assert(r.guesses.filter((x) => x.value === null).every((x) => x.points === 0), "no guess, no points");
});

test("closes early once everyone has locked in", () => {
  const g = start(2);
  toGuess(g);
  act(g, "p0", { type: "guess", text: "10" });
  tick(g);
  assert((g.s.phase as string) === "guess", "still waiting for p1");
  act(g, "p1", { type: "guess", text: "20" });
  wait(g, SETTLE_MS);
  assert((g.s.phase as string) === "reveal", `settled early, got ${g.s.phase}`);
});

test("a disconnected player isn't waited for", () => {
  const g = start(3);
  toGuess(g);
  g.t.ctx.players[2].connected = false;
  act(g, "p0", { type: "guess", text: "10" });
  act(g, "p1", { type: "guess", text: "20" });
  wait(g, SETTLE_MS);
  assert(g.s.phase === "reveal", "closed without p2");
});

test("ties for closest all get the bonus", () => {
  const g = start(3);
  toGuess(g);
  const a = answer(g).a;
  act(g, "p0", { type: "guess", text: String(a) });
  act(g, "p1", { type: "guess", text: String(a) });
  act(g, "p2", { type: "guess", text: String(a * 3) });
  wait(g, SETTLE_MS);
  const r = view(g, "p0").results[0];
  assert(r.guesses.filter((x) => x.closest).length === 2, "two closest");
});

test("year questions round to whole years", () => {
  for (let seed = 1; seed < 40; seed++) {
    const g = start(2, { seed, settings: { rounds: 12 } });
    for (let i = 0; i < g.s.qs.length; i++) {
      toGuess(g);
      if (answer(g).kind === "year") {
        act(g, "p0", { type: "guess", text: "1983.6" });
        assert(g.s.guesses[0] === 1984, "rounded");
        return;
      }
      wait(g, g.s.guessMs);
      wait(g, REVEAL_MS);
    }
  }
  throw new Error("no year question found");
});

test("full game ends with the top scorer winning", () => {
  const g = start(2, { settings: { rounds: 5 } });
  for (let i = 0; i < 5; i++) {
    toGuess(g);
    act(g, "p0", { type: "guess", text: String(answer(g).a) });
    act(g, "p1", { type: "guess", text: String(answer(g).a * 4) });
    wait(g, SETTLE_MS);
    assert(g.s.phase === "reveal", "reveal");
    wait(g, REVEAL_MS);
  }
  assert(g.s.phase === "final", `final, got ${g.s.phase}`);
  assert(g.t.result?.winners.length === 1 && g.t.result.winners[0] === "p0", "p0 wins");
  assert(view(g, "p1").results.length === 5, "all rounds in the final view");
  assert(g.t.result.scores!.p0 === 75, `5 × 15 = 75, got ${g.t.result.scores!.p0}`);
});

test("rejects junk actions", () => {
  const g = start(2);
  assert(act(g, "p0", { type: "guess", text: "5" }) === false, "not during ready");
  toGuess(g);
  for (const bad of [null, 5, "x", { type: "guess" }, { type: "guess", text: 5 }, { type: "guess", text: "lots" }, { type: "other", text: "5" }])
    assert(act(g, "p0", bad) === false, `rejected ${JSON.stringify(bad)}`);
  assert(act(g, "stranger", { type: "guess", text: "5" }) === false, "spectators can't guess");
});

test("room memory avoids repeats across games", () => {
  const memory: Record<string, unknown> = {};
  const asked = new Set<number>();
  for (let i = 0; i < 8; i++) {
    const g = start(2, { seed: 100 + i, settings: { rounds: 8 }, memory });
    for (const q of g.s.qs) {
      assert(!asked.has(q), `question ${q} repeated in game ${i}`);
      asked.add(q);
    }
  }
  assert((memory.recent as number[]).length <= RECENT, "memory capped");
});

test("questions never run out", () => {
  const memory: Record<string, unknown> = {};
  for (let i = 0; i < 30; i++) {
    const g = start(2, { seed: i, settings: { rounds: 12 }, memory });
    assert(g.s.qs.length === 12 && new Set(g.s.qs).size === 12, "12 distinct questions");
  }
});

test("bots guess with sensible numbers and finish a game", () => {
  const g = start(4, { bots: 3, settings: { rounds: 5 } });
  let guard = 0;
  while (g.s.phase !== "final" && guard++ < 2000) {
    if (g.s.phase === "guess" && g.s.guesses[0] === null) act(g, "p0", { type: "guess", text: String(answer(g).a) });
    for (const id of g.s.ids.slice(1)) {
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) assert(act(g, id, a) === true, `bot action accepted: ${JSON.stringify(a)}`);
    }
    wait(g, 250);
  }
  assert(g.s.phase === "final", "game finished");
  const guessed = g.s.results.flatMap((r) => r.guesses.filter((x) => x.id.startsWith("bot-") && x.value !== null));
  assert(guessed.length === 15, `every bot guessed every round, got ${guessed.length}`);
  assert(guessed.some((x) => x.points > 0), "bots score sometimes");
});

console.log(`closest: ${passed} tests passed`);
