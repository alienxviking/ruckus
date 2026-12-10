import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { makeLock, planKinds, spread, type LockedRoomState } from "./server";
import { GRID, INTRO_MS, LEVER_WINDOW_MS, PENALTY_MS, SYMBOL_LEN, type LockedRoomView } from "./shared";
import { THEMES } from "./data";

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

function start(n: number, opts: { seed?: number; settings?: Settings; bots?: number } = {}) {
  const t = makeTestCtx(n, opts.seed ?? 5, opts.settings ?? {}, opts.bots ?? 0);
  const s: LockedRoomState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const phase = (g: G): string => g.s.phase;
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as LockedRoomView;
const lock = (g: G) => g.s.locks[g.s.cur];
function go(g: G) {
  g.t.advance(INTRO_MS);
  tick(g);
  assert(phase(g) === "play", "playing after the intro");
}
/** The holder enters the right answer. */
function solve(g: G) {
  const l = lock(g);
  const h = l.holders[0];
  if (l.kind === "safe") {
    l.code.forEach((d, i) => act(g, h, { type: "dial", i, d }));
    act(g, h, { type: "try" });
  } else if (l.kind === "symbols") {
    for (const c of l.code) act(g, h, { type: "key", k: l.keypad.indexOf(c) });
  } else if (l.kind === "lights") {
    for (const c of l.target) act(g, h, { type: "tap", cell: c });
    act(g, h, { type: "try" });
  } else {
    for (const id of l.holders) act(g, id, { type: "pull" });
  }
}

// ---------- generation ----------

test("pieces: every helper gets one, nobody is left out, holders never hold their own answer", () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const n of [2, 3, 5, 8]) {
      const t = makeTestCtx(n, seed);
      const ids = t.ids;
      for (const kind of ["safe", "symbols", "lights"] as const) {
        const l = makeLock(kind, ids[0], ids, THEMES[0].clutter, t.ctx);
        const helpers = ids.slice(1);
        const holding = new Set(l.pieces.flatMap((p) => p.holders));
        assert(helpers.every((h) => holding.has(h)), `${kind} ${n}p: every helper has a piece`);
        assert(!holding.has(ids[0]), "holder has no piece");
        assert(l.pieces.every((p) => p.holders.length > 0), "every piece is held");
        if (kind === "safe") {
          assert(l.pieces.length === 3);
          for (const p of l.pieces) {
            if (p.piece.kind !== "safe") throw new Error("kind");
            assert(p.piece.scene.length === 20, "20 objects");
            assert(p.piece.scene.filter((x) => x === (p.piece as { target: string }).target).length === l.code[p.piece.digit], "count = digit");
          }
        }
        if (kind === "symbols") {
          const seen = l.code.map(() => false);
          for (const p of l.pieces) if (p.piece.kind === "symbols") p.piece.slots.forEach((x, i) => x !== null && (seen[i] = x === l.code[i]));
          assert(seen.every(Boolean), "pieces together show the whole code");
          assert(new Set(l.code).size === SYMBOL_LEN && l.code.every((c) => l.keypad.includes(c)), "code from the keypad");
        }
        if (kind === "lights") {
          const cells = l.pieces.flatMap((p) => (p.piece.kind === "lights" ? p.piece.cells : []));
          assert(cells.length === 6 && new Set(cells).size === 6 && cells.every((c) => l.target.includes(c)), "sheets partition the target");
        }
      }
    }
  }
});

test("spread: more helpers than pieces duplicates pieces", () => {
  const t = makeTestCtx(1);
  const out = spread(3, ["a", "b", "c", "d", "e"], t.ctx);
  assert(out.flat().length === 5 && out.every((h) => h.length >= 1));
});

test("plan: puzzles vary, no repeat in a row, the door last", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const t = makeTestCtx(1, seed);
    for (const n of [4, 5, 6]) {
      const k = planKinds(n, t.ctx);
      assert(k.length === n && k[n - 1] === "levers" && !k.slice(0, -1).includes("levers"));
      for (let i = 1; i < n - 1; i++) assert(k[i] !== k[i - 1], `no repeat: ${k}`);
      assert(new Set(k.slice(0, 3)).size === 3, "first three are all different");
    }
  }
});

test("holders rotate through the players", () => {
  const g = start(3, { settings: { locks: 4 } });
  const hs = g.s.locks.slice(0, 3).map((l) => l.holders[0]);
  assert(new Set(hs).size === 3, `three different holders: ${hs}`);
});

// ---------- secrecy ----------

test("views: pieces only reach their holders; the lock's live state is public", () => {
  const g = start(3);
  go(g);
  const l = lock(g);
  const h = l.holders[0];
  assert(view(g, h).mine.length === 0, "holder sees no pieces");
  const helper = l.pieces[0].holders[0];
  assert(view(g, helper).mine.length >= 1, "helper sees theirs");
  assert(view(g, "tv").mine.length === 0 && view(g, "tv").lock!.botPieces.length === 0, "spectators see none");
  const json = JSON.stringify(view(g, h));
  assert(!json.includes('"code"') && !json.includes('"target"'), "answer never sent");
});

// ---------- play ----------

test("solving every lock escapes and everyone wins", () => {
  const g = start(4);
  go(g);
  for (let i = 0; i < g.s.locks.length; i++) {
    assert(g.s.cur === i);
    g.t.advance(5_000);
    solve(g);
  }
  assert(phase(g) === "escaped", `escaped, got ${phase(g)}`);
  assert(g.t.result!.winners.length === 4 && g.t.result!.headline.startsWith("Escaped"));
  assert(view(g, "p0").stars === 3);
  assert(g.s.openedAt.every((x) => x > 0));
});

test("wrong tries cost 15 seconds; only the holder can work a lock", () => {
  const g = start(3);
  go(g);
  const l = lock(g);
  const h = l.holders[0];
  const other = g.s.ids.find((id) => id !== h)!;
  const before = g.s.endsAt;
  assert(!act(g, other, { type: "try" }), "helpers can't touch the lock");
  if (l.kind === "symbols") {
    const wrongK = l.keypad.findIndex((c) => c !== l.code[0]);
    for (let i = 0; i < SYMBOL_LEN; i++) act(g, h, { type: "key", k: wrongK });
    assert(l.entered.length === 0, "cleared after a wrong code");
  } else {
    if (l.kind === "lights") act(g, h, { type: "tap", cell: l.target[0] });
    act(g, h, { type: "try" });
  }
  assert(g.s.endsAt === before - PENALTY_MS && g.s.penalties === 1 && g.s.cur === 0);
  assert(g.t.events.some((e) => (e.event as { type: string }).type === "wrong"));
});

test("bad inputs are refused", () => {
  const g = start(2, { settings: { locks: 4 } });
  go(g);
  const h = lock(g).holders[0];
  for (const a of [null, [], "x", { type: "dial", i: 5, d: 1 }, { type: "dial", i: 0, d: 10 }, { type: "tap", cell: GRID * GRID }, { type: "key", k: 9 }, { type: "nope" }, { type: "pull" }]) {
    const before = JSON.stringify(g.s);
    act(g, h, a);
    assert(JSON.stringify(g.s) === before, `ignored ${JSON.stringify(a)}`);
  }
  assert(!act(g, "stranger", { type: "try" }));
});

test("levers: all within the window opens, a straggler springs them back", () => {
  const g = start(3, { settings: { locks: 4 } });
  go(g);
  for (let i = 0; i < 3; i++) solve(g);
  assert(lock(g).kind === "levers");
  const [a, b, c] = g.s.ids;
  act(g, a, { type: "pull" });
  act(g, b, { type: "pull" });
  g.t.advance(LEVER_WINDOW_MS + 100);
  tick(g);
  assert(lock(g).pulls.every((p) => p === 0), "sprang back");
  act(g, a, { type: "pull" });
  g.t.advance(400);
  act(g, b, { type: "pull" });
  g.t.advance(400);
  act(g, c, { type: "pull" });
  assert(phase(g) === "escaped");
});

test("levers only wait for players who are online", () => {
  const g = start(3, { settings: { locks: 4 } });
  go(g);
  for (let i = 0; i < 3; i++) solve(g);
  g.t.ctx.players[2].connected = false;
  act(g, "p0", { type: "pull" });
  act(g, "p1", { type: "pull" });
  assert(phase(g) === "escaped");
});

test("an offline holder hands the lock over; orphaned pieces move", () => {
  const g = start(3);
  go(g);
  const l = lock(g);
  const h = l.holders[0];
  g.t.ctx.players.find((p) => p.id === h)!.connected = false;
  tick(g);
  assert(l.holders[0] !== h, "new holder");
  const helper = l.pieces[0].holders[0];
  if (helper !== l.holders[0]) {
    g.t.ctx.players.find((p) => p.id === helper)!.connected = false;
    tick(g);
    assert(l.pieces.every((p) => p.holders.some((x) => g.t.ctx.player(x)!.connected)), "every piece still reachable");
  }
});

test("the clock runs out: trapped, nobody wins", () => {
  const g = start(2);
  go(g);
  g.t.advance(g.s.totalMs);
  tick(g);
  assert(phase(g) === "trapped" && g.t.result!.winners.length === 0);
  assert(!act(g, "p0", { type: "try" }), "nothing after the end");
});

test("state stays plain JSON", () => {
  const g = start(4);
  go(g);
  solve(g);
  assert(JSON.stringify(JSON.parse(JSON.stringify(g.s))) === JSON.stringify(g.s));
});

test("bots: holding a lock they follow directions; they pull right after a human", () => {
  const g = start(3, { bots: 2, settings: { locks: 4 }, seed: 9 });
  go(g);
  let guard = 0;
  while (phase(g) === "play" && guard++ < 3000) {
    const l = lock(g);
    if (l.kind === "levers") {
      if (!l.pulls[0]) act(g, "p0", { type: "pull" });
    } else if (l.holders[0] === "p0") solve(g);
    for (const id of g.s.ids) {
      if (!id.startsWith("bot-")) continue;
      const a = game.bot!(g.s, id, g.t.ctx);
      if (a) act(g, id, a);
    }
    g.t.advance(200);
    tick(g);
  }
  assert(phase(g) === "escaped", `escaped with bots, got ${phase(g)}`);
  assert(g.s.locks[0].holders[0] === "p0", "humans hold locks first");
});

test("bot pieces are read out to everyone else", () => {
  const g = start(3, { bots: 2, seed: 4 });
  go(g);
  const l = lock(g);
  const botHeld = l.pieces.filter((p) => p.holders.some((h) => h.startsWith("bot-")));
  const v = view(g, l.holders[0]);
  assert(v.lock!.botPieces.length === botHeld.length, "bot pieces visible to the holder");
});

console.log(process.exitCode ? `lockedroom: some tests failed (${passed} passed)` : `✓ lockedroom: ${passed} tests passed`);
