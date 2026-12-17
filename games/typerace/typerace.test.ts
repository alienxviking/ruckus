import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { MIX, RECENT, makeText, type TypeRaceState } from "./server";
import { FILMY, TWISTERS, WORDS } from "./data";
import { COUNT_MS, PASSAGE_CAP_MS, RESULTS_MS, SETTLE_MS, accuracyPct, wpm, type TypeRaceView } from "./shared";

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
  const t = makeTestCtx(n, opts.seed ?? 7, opts.settings ?? {}, opts.bots ?? 0, opts.memory ?? {});
  const s: TypeRaceState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as TypeRaceView;
const phase = (g: G): string => g.s.phase;
function wait(g: G, ms: number) {
  g.t.advance(ms);
  tick(g);
}
function toRace(g: G) {
  wait(g, COUNT_MS);
  assert(phase(g) === "race", `race after the countdown, got ${phase(g)}`);
}
const progress = (pos: number, keys = pos, errs = 0) => ({ type: "progress", pos, keys, errs });

test("wpm and accuracy maths", () => {
  assert(wpm(250, 60_000) === 50, `250 chars in a minute = 50 wpm, got ${wpm(250, 60_000)}`);
  assert(wpm(100, 15_000) === 80, "100 chars in 15s = 80 wpm");
  assert(wpm(0, 1000) === 0 && wpm(10, 0) === 0, "edge cases");
  assert(accuracyPct(100, 5) === 95 && accuracyPct(0, 0) === 100, "accuracy");
});

test("texts are typeable plain ASCII", () => {
  for (const line of [...FILMY, ...TWISTERS, ...WORDS]) {
    assert(/^[\x20-\x7e]+$/.test(line), `non-ASCII or control char in: ${line}`);
    assert(!/  /.test(line) && line.trim() === line, `bad spacing in: ${line}`);
  }
  assert(new Set(FILMY).size === FILMY.length && new Set(TWISTERS).size === TWISTERS.length, "no duplicate lines");
  assert(WORDS.every((w) => /^[a-z]+$/.test(w)), "sprint words are lowercase letters");
});

test("makeText: passages long enough, sprints long enough for 60s at 200 wpm", () => {
  const t = makeTestCtx(1);
  for (let i = 0; i < 30; i++) {
    const f = makeText("filmy", t.ctx);
    const tw = makeText("twister", t.ctx);
    assert(f.length >= 140 && f.length < 400, `filmy length ${f.length}`);
    assert(tw.length >= 120 && tw.length < 400, `twister length ${tw.length}`);
  }
  assert(makeText("t60", t.ctx).length >= 200 * 5, "sprint text too short");
  assert((t.ctx.memory.filmy as number[]).length <= RECENT, "memory capped");
});

test("mix plan and settings", () => {
  const g = start(2);
  assert(g.s.plan.join() === MIX.slice(0, 3).join(), `default mix ${g.s.plan}`);
  const h = start(2, { settings: { mode: "t15", rounds: 5 } });
  assert(h.s.plan.length === 5 && h.s.plan.every((k) => k === "t15"), "5 sprints");
});

test("text is sent during the countdown, typing only after Go", () => {
  const g = start(2);
  assert(view(g, "p0").text.length > 0, "text in view");
  assert(act(g, "p0", progress(1)) === false && (g.s.pos[0] as number) === 0, "no typing before Go");
  toRace(g);
  g.t.advance(1000);
  act(g, "p0", progress(10));
  assert((g.s.pos[0] as number) === 10, "progress stored");
  const ev = g.t.events.at(-1)!;
  assert((ev.event as { k: string }).k === "p" && ev.except === "p0", "progress streamed to others");
});

test("impossible speed and junk are refused", () => {
  const g = start(2);
  toRace(g);
  g.t.advance(1000);
  assert(act(g, "p0", progress(200)) === false && (g.s.pos[0] as number) === 0, "200 chars in 1s refused");
  for (const bad of [null, {}, { type: "progress" }, progress(-1), progress(1.5), progress(5, 3, 4), { type: "x", pos: 1, keys: 1, errs: 0 }, progress(1e9)])
    assert(act(g, "p0", bad) === false, `refused ${JSON.stringify(bad)}`);
  assert(act(g, "nobody", progress(1)) === false, "spectators can't race");
});

test("passage race: first to finish wins, ends early once everyone is home", () => {
  const g = start(3);
  toRace(g);
  const len = g.s.text.length;
  g.t.advance(20_000);
  assert(act(g, "p1", progress(len, len + 4, 4)) === true, "finish re-broadcasts");
  assert(view(g, "p0").done.p1 !== undefined, "finish visible");
  g.t.advance(3_000);
  act(g, "p0", progress(len));
  act(g, "p2", progress(len - 30));
  tick(g);
  assert(phase(g) === "race", "p2 still typing");
  g.t.advance(2_000);
  act(g, "p2", progress(len));
  wait(g, SETTLE_MS);
  assert(phase(g) === "results", `results after everyone finished, got ${phase(g)}`);
  const r = view(g, "p0").results[0];
  assert(r.rows.map((x) => x.id).join() === "p1,p0,p2", `order ${r.rows.map((x) => x.id)}`);
  assert(r.rows[0].points === 10 && r.rows[1].points === 7 && r.rows[2].points === 5, "place points");
  assert(Math.abs(r.rows[0].wpm - wpm(len, 20_000)) < 0.2, `p1 wpm ${r.rows[0].wpm}`);
  assert(r.rows[0].acc < 100, "errors lower accuracy");
});

test("passage race times out at the cap and ranks by distance", () => {
  const g = start(2);
  toRace(g);
  g.t.advance(30_000);
  act(g, "p0", progress(40));
  act(g, "p1", progress(80));
  wait(g, PASSAGE_CAP_MS);
  assert(phase(g) === "results", "capped");
  const r = view(g, "p0").results[0];
  assert(r.rows[0].id === "p1" && !r.rows[0].finished, "farthest first");
});

test("sprint ranks by wpm over the full time; a disconnected racer isn't waited for", () => {
  const g = start(3, { settings: { mode: "t15", rounds: 1 } });
  g.t.ctx.players[2].connected = false;
  toRace(g);
  g.t.advance(10_000);
  act(g, "p0", progress(60));
  act(g, "p1", progress(100));
  wait(g, 5_000);
  assert(phase(g) === "results", `sprint over after 15s, got ${phase(g)}`);
  const r = view(g, "p0").results[0];
  assert(r.rows[0].id === "p1" && r.rows[0].wpm === 80, `p1 80 wpm, got ${r.rows[0].wpm}`);
  assert(r.rows[2].id === "p2" && r.rows[2].points === 0, "typing nothing scores 0");
  wait(g, RESULTS_MS);
  assert(phase(g) === "final" && g.t.result?.winners[0] === "p1", "p1 wins");
});

test("refresh resumes from the server's position", () => {
  const g = start(2);
  toRace(g);
  g.t.advance(5_000);
  act(g, "p0", progress(33, 40, 2));
  const m = view(g, "p0").mine!;
  assert(m.pos === 33 && m.keys === 40 && m.errs === 2, "mine carries progress");
  assert(view(g, "p1").mine!.pos === 0, "mine is per viewer");
});

test("bots race and finish a full mixed game", () => {
  const g = start(4, { bots: 3 });
  let guard = 0;
  while (phase(g) !== "final" && guard++ < 5000) {
    for (const id of g.s.ids.slice(1)) {
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) assert(act(g, id, a) !== undefined, "bot action");
    }
    wait(g, 250);
  }
  assert(phase(g) === "final", "game finished");
  assert(g.s.results.length === 3, "three races");
  for (const r of g.s.results) {
    const bots = r.rows.filter((x) => x.id.startsWith("bot-"));
    assert(bots.every((x) => x.wpm >= 20 && x.wpm <= 100), `bot speeds ${bots.map((x) => x.wpm)}`);
    if (r.kind === "filmy" || r.kind === "twister") assert(bots.every((x) => x.finished), "bots finish passages");
  }
});

console.log(`typerace: ${passed} tests passed`);
