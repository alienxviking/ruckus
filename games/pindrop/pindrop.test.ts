import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { MIN_APART_KM, RECENT, type PinDropState } from "./server";
import { PLACES } from "./data";
import { INDIA, MAP_H, MAP_W } from "./map";
import { LAT0, LAT1, LON0, LON1, PACKS, READY_MS, inPack, SETTLE_MS, accuracy, inBounds, km, project, unproject, type PinDropView } from "./shared";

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
  const s: PinDropState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as PinDropView;
const place = (g: G) => PLACES[g.s.qs[g.s.round]];
function wait(g: G, ms: number) {
  g.t.advance(ms);
  tick(g);
}
function toGuess(g: G) {
  wait(g, READY_MS);
  assert(g.s.phase === "guess", `guess after ready, got ${g.s.phase}`);
}
const pin = (lat: number, lon: number, lock = true) => ({ type: "pin", lat, lon, lock });

test("distance and scoring", () => {
  const d = km(28.613, 77.229, 19.076, 72.878); // Delhi → Mumbai
  assert(d > 1130 && d < 1170, `Delhi–Mumbai ${d}`);
  assert(accuracy(0) === 10, "on the spot is 10");
  assert(accuracy(100) === 8 && accuracy(250) === 5 && accuracy(500) === 2, `falloff ${accuracy(100)} ${accuracy(250)} ${accuracy(500)}`);
  assert(accuracy(1200) === 0 && accuracy(Infinity) === 0, "far is 0");
});

test("projection round-trips and matches the map frame", () => {
  for (const P of PLACES) {
    const { x, y } = project(P.lat, P.lon);
    assert(x > 0 && x < MAP_W && y > 0 && y < MAP_H, `${P.name} is off the map`);
    const back = unproject(x, y);
    assert(Math.abs(back.lat - P.lat) < 0.002 && Math.abs(back.lon - P.lon) < 0.002, `${P.name} round-trip`);
  }
  const corner = project(LAT0, LON1);
  assert(Math.abs(corner.x - MAP_W) < 1 && Math.abs(corner.y - MAP_H) < 1, "map size matches the projection");
  assert(INDIA.length > 5000, "India outline present");
});

test("place bank is sane", () => {
  assert(PLACES.length >= 120, `only ${PLACES.length} places`);
  const seen = new Set<string>();
  for (const P of PLACES) {
    assert(!seen.has(P.q), `duplicate: ${P.q}`);
    seen.add(P.q);
    assert(inBounds(P.lat, P.lon), `${P.name} out of bounds`);
    assert(P.lat > 6 && P.lat < 36 && P.lon > 68 && P.lon < 97.5, `${P.name} not in India's box`);
  }
});

test("a game never asks two places close together", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = start(2, { seed, settings: { rounds: 12 } });
    const qs = g.s.qs;
    assert(qs.length === 12 && new Set(qs).size === 12, "12 different places");
    for (let i = 0; i < qs.length; i++)
      for (let j = i + 1; j < qs.length; j++) {
        const a = PLACES[qs[i]];
        const b = PLACES[qs[j]];
        assert(km(a.lat, a.lon, b.lat, b.lon) >= MIN_APART_KM, `${a.name} & ${b.name} in one game (seed ${seed})`);
      }
  }
});

test("a round: ready → guess → reveal with secret pins", () => {
  const g = start(3);
  assert(view(g, "p0").question === null, "no clue during ready");
  toGuess(g);
  const P = place(g);
  assert(act(g, "p0", pin(P.lat, P.lon)) === true, "a locked pin rebroadcasts");
  assert(act(g, "p0", pin(20, 80)) === false, "can't move after locking");
  assert(view(g, "p1").mine === null && view(g, "p0").mine !== null, "only you see your pin");
  assert(view(g, "p1").locked.includes("p0"), "everyone sees who locked");
  assert(JSON.stringify(view(g, "p1")).indexOf(String(P.lat)) < 0, "answer hidden while guessing");
  wait(g, g.s.guessMs);
  assert(g.s.phase === "reveal", `reveal after the timer, got ${g.s.phase}`);
  const r = view(g, "p1").results[0];
  assert(r.at.lat === P.lat && r.name === P.name, "answer revealed");
  const p0 = r.guesses.find((x) => x.id === "p0")!;
  assert(p0.closest && p0.bullseye && p0.points === 15 && p0.km === 0, `exact = 10 + 3 + 2, got ${p0.points}`);
  assert(r.guesses[0].id === "p0", "closest first");
  assert(r.guesses.filter((x) => x.pin === null).every((x) => x.points === 0 && x.km === null), "no pin, no points");
});

test("a draft pin is quiet, can move, and counts when time runs out", () => {
  const g = start(2);
  toGuess(g);
  const P = place(g);
  assert(act(g, "p0", pin(P.lat + 5, P.lon, false)) === false, "draft doesn't rebroadcast");
  assert(act(g, "p0", pin(P.lat + 1, P.lon, false)) === false, "draft can move");
  assert(view(g, "p0").mine?.lat === Math.round((P.lat + 1) * 1000) / 1000, "you see your draft");
  assert(!view(g, "p0").mineLocked && view(g, "p1").locked.length === 0, "a draft isn't locked");
  wait(g, g.s.guessMs);
  const r = view(g, "p0").results[0];
  const p0 = r.guesses.find((x) => x.id === "p0")!;
  assert(p0.km !== null && Math.abs(p0.km - 111) < 3, `draft scored from 1° away: ${p0.km}`);
});

test("bad pins are rejected", () => {
  const g = start(2);
  assert(act(g, "p0", pin(20, 80)) === false, "not during ready");
  toGuess(g);
  for (const bad of [pin(NaN, 80), pin(20, Infinity), pin(LAT1 + 1, 80), pin(20, LON0 - 1), { type: "pin", lat: "20", lon: 80, lock: true }, { type: "nope" }, null])
    assert(act(g, "p0", bad) === false, `rejected ${JSON.stringify(bad)}`);
  assert(act(g, "zz", pin(20, 80)) === false, "not a player");
  assert(g.s.pins[0] === null, "nothing stored");
});

test("closes early once everyone has locked in; drafts don't count as locked", () => {
  const g = start(2);
  toGuess(g);
  act(g, "p0", pin(20, 80));
  act(g, "p1", pin(21, 80, false));
  wait(g, SETTLE_MS);
  assert((g.s.phase as string) === "guess", "still waiting for p1 to lock");
  act(g, "p1", pin(21, 80));
  wait(g, SETTLE_MS);
  assert((g.s.phase as string) === "reveal", `settled early, got ${g.s.phase}`);
});

test("a disconnected player isn't waited for", () => {
  const g = start(3);
  toGuess(g);
  g.t.ctx.players[2].connected = false;
  act(g, "p0", pin(20, 80));
  act(g, "p1", pin(21, 80));
  wait(g, SETTLE_MS);
  assert(g.s.phase === "reveal", "closed without p2");
});

test("solo play works and nobody gets the closest bonus", () => {
  const g = start(1);
  toGuess(g);
  const P = place(g);
  act(g, "p0", pin(P.lat, P.lon));
  wait(g, SETTLE_MS);
  const r = view(g, "p0").results[0];
  assert(r.guesses[0].points === 12 && !r.guesses[0].closest, `solo exact = 10 + 2, got ${r.guesses[0].points}`);
});

test("plays to the end with bots and ends with a winner", () => {
  const g = start(4, { bots: 3, settings: { rounds: 5, time: 15 } });
  let ended = false;
  for (let i = 0; i < 2000 && !ended; i++) {
    for (const id of g.s.ids) {
      if (!id.startsWith("bot-")) continue;
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) act(g, id, a);
    }
    wait(g, 250);
    ended = g.s.phase === "final";
  }
  assert(ended, "game reached the final");
  assert(g.t.result?.winners.length, "has a winner");
  assert(g.s.results.length === 5, "5 rounds");
  const botMisses = g.s.results.flatMap((r) => r.guesses.filter((x) => x.id.startsWith("bot-")).map((x) => x.km));
  assert(botMisses.every((x) => x !== null), "bots always drop a pin");
  assert(botMisses.some((x) => (x as number) < 400), "bots are sometimes close");
});

test("recent memory avoids repeats across games", () => {
  const memory: Record<string, unknown> = {};
  const a = start(2, { memory, settings: { rounds: 12 } }).s.qs;
  const b = start(2, { memory, seed: 9, settings: { rounds: 12 } }).s.qs;
  assert(a.every((q) => !b.includes(q)), "second game has fresh places");
  assert((memory.recent as number[]).length <= RECENT, "memory capped");
});

test("every pack has enough places and a game stays inside its pack", () => {
  for (const P of PACKS) {
    const n = PLACES.filter((x) => inPack(x, P.id)).length;
    assert(n >= 30, `${P.label} has only ${n} places`);
    for (let seed = 1; seed <= 10; seed++) {
      const g = start(2, { seed, settings: { pack: P.id, rounds: 12 } });
      assert(g.s.qs.length === 12 && new Set(g.s.qs).size === 12, `${P.label}: 12 different places`);
      assert(g.s.qs.every((q) => inPack(PLACES[q], P.id)), `${P.label}: off-pack place`);
      const v = view(g, "p0");
      assert(P.id === "all" ? v.pack === null : v.pack?.label === P.label, `${P.label}: view shows the pack`);
    }
  }
  // Back-to-back games in a small pack still fill every round.
  const memory: Record<string, unknown> = {};
  for (let i = 0; i < 6; i++) assert(start(2, { memory, seed: i + 1, settings: { pack: "northeast", rounds: 12 } }).s.qs.length === 12, "refills");
  // An unknown pack falls back to everything.
  assert(start(2, { settings: { pack: "nope" } }).s.pack === "all", "bad pack → all");
});

console.log(`pindrop: ${passed} passed`);
