import { assert, makeTestCtx } from "../../shared/testing";
import type { Settings } from "../../shared/settings";
import game, { makeCase, type CaseFilesState } from "./server";
import { BRIEF_MS, HAND, POINTS, REVEAL_MS, SETTLE_MS, SHARE_MS, SHARE_ROUNDS, VERDICT_MS, fitting, holds, type CaseFilesView, type Fact } from "./shared";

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
  const t = makeTestCtx(n, opts.seed ?? 3, opts.settings ?? {}, opts.bots ?? 0);
  const s: CaseFilesState = game.setup(t.ctx);
  return { t, s };
}
type G = ReturnType<typeof start>;
const act = (g: G, who: string, a: unknown) => game.action(g.s, who, a as never, g.t.ctx);
const tick = (g: G) => game.tick!(g.s, g.t.ctx);
const phase = (g: G): string => g.s.phase;
const view = (g: G, id: string) => game.view(g.s, id, g.t.ctx) as CaseFilesView;
const seatOf = (g: G, id: string) => g.s.ids.indexOf(id);
const detectives = (g: G) => g.s.ids.filter((_, i) => i !== g.s.insider);
const insiderId = (g: G) => (g.s.insider >= 0 ? g.s.ids[g.s.insider] : null);
function wait(g: G, ms: number) {
  g.t.advance(ms);
  tick(g);
}
function toShare(g: G) {
  wait(g, BRIEF_MS);
  assert(phase(g) === "share", `share after the brief, got ${phase(g)}`);
}
/** Everyone posts (detectives their next card, the Insider a fake) and the round closes. */
function shareRound(g: G) {
  for (const id of g.s.ids) {
    const seat = seatOf(g, id);
    if (seat === g.s.insider) act(g, id, { type: "plant", fact: fakeFact(g) });
    else act(g, id, { type: "post", card: g.s.handRound[seat].indexOf(0) });
  }
  wait(g, SETTLE_MS);
}
function fakeFact(g: G): Fact {
  const c = g.s.suspects[g.s.culprit];
  return { a: 0, v: c.t[0], not: true };
}

// ---------- generation ----------

test("every generated case is solvable together and not alone", () => {
  for (const players of [2, 3, 4, 5, 7]) {
    for (let seed = 1; seed <= 120; seed++) {
      const t = makeTestCtx(1, seed * 31 + players);
      const c = makeCase(players, t.ctx);
      const keys = new Set(c.suspects.map((s) => s.t.join()));
      assert(keys.size === c.suspects.length, "no two suspects identical");
      assert(c.hands.length === players && c.hands.every((h) => h.length === HAND), "3 cards each");
      for (const h of c.hands) for (const f of h) assert(holds(c.suspects[c.culprit], f), "every card is true");
      const all = fitting(c.suspects, c.hands.flat());
      assert(all.length === 1 && all[0] === c.culprit, `seed ${seed}/${players}: all cards together single out the culprit`);
      const need = players <= 2 ? 3 : 2;
      for (const h of c.hands) assert(fitting(c.suspects, h).length >= need, `seed ${seed}/${players}: one hand alone leaves ${need}+`);
    }
  }
});

test("setup: an Insider with 3+ players, none when switched off", () => {
  const g = start(4);
  assert(g.s.insider >= 0, "insider chosen");
  assert(g.s.hands[g.s.insider].length === 0, "insider has no cards");
  const off = start(4, { settings: { insider: "off" } });
  assert(off.s.insider === -1 && off.s.hands.every((h) => h.length === HAND));
});

// ---------- secrecy ----------

test("views: only the Insider sees the culprit; nobody sees another hand or this round's posts", () => {
  const g = start(4);
  const ins = insiderId(g)!;
  const det = detectives(g)[0];
  assert(view(g, ins).culprit === g.s.culprit && view(g, ins).role === "insider" && view(g, ins).hand === null);
  const dv = view(g, det);
  assert(dv.culprit === null && dv.role === "detective" && dv.hand!.length === HAND);
  const spec = view(g, "watcher");
  assert(spec.role === null && spec.hand === null && spec.culprit === null);
  toShare(g);
  act(g, det, { type: "post", card: 0 });
  const other = detectives(g)[1];
  assert(view(g, other).board.length === 0, "current round hidden");
  assert(view(g, other).posted.includes(det), "but everyone sees who posted");
  assert(view(g, det).myPost !== null);
});

// ---------- flow ----------

test("three share rounds fill the board, then the verdict", () => {
  const g = start(4);
  toShare(g);
  for (let r = 1; r <= SHARE_ROUNDS; r++) {
    assert(g.s.round === r, `round ${r}`);
    shareRound(g);
  }
  assert(phase(g) === "verdict", `verdict, got ${phase(g)}`);
  assert(g.s.board.length === 4 * SHARE_ROUNDS, "every post on the board");
  const v = view(g, g.s.ids[0]);
  assert(v.board.length === 12 && v.board.every((c) => g.s.ids.includes(c.by)));
});

test("detectives who time out post their next card; the Insider just stays quiet", () => {
  const g = start(4);
  toShare(g);
  wait(g, SHARE_MS);
  assert(g.s.round === 2, "next round on the clock");
  assert(g.s.board.length === 3, "3 detectives auto-posted");
  assert(!g.s.board.some((c) => c.by === insiderId(g)), "no insider post");
});

test("the round closes early once everyone connected has posted", () => {
  const g = start(3);
  toShare(g);
  shareRound(g);
  assert(g.s.round === 2);
  g.t.ctx.players[1].connected = false;
  for (const id of [g.s.ids[0], g.s.ids[2]]) {
    const seat = seatOf(g, id);
    if (seat === g.s.insider) act(g, id, { type: "plant", fact: fakeFact(g) });
    else act(g, id, { type: "post", card: g.s.handRound[seat].indexOf(0) });
  }
  wait(g, SETTLE_MS);
  assert((g.s.round as number) === 3, "offline player doesn't hold up the round");
});

test("actions are validated", () => {
  const g = start(4);
  const ins = insiderId(g)!;
  const det = detectives(g)[0];
  assert(!act(g, det, { type: "post", card: 0 }), "no posting in the brief");
  toShare(g);
  assert(!act(g, ins, { type: "post", card: 0 }), "insider has no cards");
  assert(!act(g, det, { type: "plant", fact: fakeFact(g) }), "detectives can't plant");
  assert(!act(g, det, { type: "post", card: 7 }), "bad card");
  assert(!act(g, ins, { type: "plant", fact: { a: 4, v: 0, not: false } }), "bad fact");
  assert(!act(g, "stranger", { type: "lock", suspect: 0 }), "spectators can't act");
  assert(act(g, det, { type: "post", card: 0 }));
  assert(!act(g, det, { type: "post", card: 1 }), "one post a round");
  assert(!act(g, det, { type: "lock", suspect: 9 }), "bad suspect");
  assert(!act(g, det, { type: "vote", target: ins }), "no voting before the verdict");
  shareRound(g);
  assert(!act(g, det, { type: "post", card: 0 }), "a posted card can't go again");
});

test("locks are final and remember how much was on the board", () => {
  const g = start(4);
  const [a, b, c] = detectives(g);
  act(g, a, { type: "lock", suspect: 0 });
  assert(!act(g, a, { type: "lock", suspect: 1 }), "can't change");
  toShare(g);
  shareRound(g);
  act(g, b, { type: "lock", suspect: 1 });
  shareRound(g);
  shareRound(g);
  act(g, c, { type: "lock", suspect: 2 });
  assert(g.s.lockSeen[seatOf(g, a)] === 0 && g.s.lockSeen[seatOf(g, b)] === 1 && g.s.lockSeen[seatOf(g, c)] === 3);
  assert(view(g, a).locked.length === 3 && view(g, a).myLock!.suspect === 0);
});

// ---------- scoring ----------

test("scoring: early locks pay more, unmasking pays, the Insider profits from mistakes", () => {
  const g = start(5);
  const ins = insiderId(g)!;
  const [a, b, c, d] = detectives(g);
  const right = g.s.culprit;
  const wrong = (right + 1) % 6;
  act(g, a, { type: "lock", suspect: right }); // before anything: 6
  toShare(g);
  shareRound(g);
  act(g, b, { type: "lock", suspect: right }); // after round 1: 5
  shareRound(g);
  shareRound(g);
  act(g, c, { type: "lock", suspect: right }); // verdict: 3
  act(g, d, { type: "lock", suspect: wrong });
  act(g, ins, { type: "lock", suspect: wrong });
  for (const id of [a, b, c]) act(g, id, { type: "vote", target: ins });
  act(g, d, { type: "vote", target: a });
  act(g, ins, { type: "vote", target: d });
  wait(g, SETTLE_MS);
  assert(phase(g) === "reveal", `reveal, got ${phase(g)}`);
  const pts = g.s.results[0].points;
  assert(pts[a] === 6 + POINTS.unmask, `a ${pts[a]}`);
  assert(pts[b] === 5 + POINTS.unmask, `b ${pts[b]}`);
  assert(pts[c] === 3 + POINTS.unmask, `c ${pts[c]}`);
  assert(pts[d] === 0, `d ${pts[d]}`);
  assert(pts[ins] === POINTS.fooled, `insider caught, fooled one: ${pts[ins]}`);
  assert(g.s.results[0].unmasked);
  assert(g.s.results[0].fakes.length === 3, "the three planted fakes are flagged");
  const rv = view(g, a);
  assert(rv.culprit === right && rv.results.length === 1 && rv.results[0].insider === ins);
});

test("a tied vote lets the Insider escape", () => {
  const g = start(4);
  const ins = insiderId(g)!;
  const [a, b, c] = detectives(g);
  toShare(g);
  shareRound(g);
  shareRound(g);
  shareRound(g);
  act(g, a, { type: "vote", target: ins });
  act(g, b, { type: "vote", target: c });
  wait(g, VERDICT_MS);
  const r = g.s.results[0];
  assert(!r.unmasked);
  assert(r.points[ins] === 3 * POINTS.fooled + POINTS.escape, `nobody locked so all fooled: ${r.points[ins]}`);
  assert(r.points[a] === POINTS.unmask);
});

test("no Insider: just solving points, full game ends with a result", () => {
  const g = start(3, { settings: { insider: "off", cases: 2 } });
  for (let k = 1; k <= 2; k++) {
    assert(g.s.caseNo === k);
    toShare(g);
    shareRound(g);
    shareRound(g);
    shareRound(g);
    for (const id of g.s.ids) act(g, id, { type: "lock", suspect: g.s.culprit });
    wait(g, SETTLE_MS);
    assert(phase(g) === "reveal");
    wait(g, REVEAL_MS);
  }
  assert(phase(g) === "final" && g.t.result !== null);
  assert(g.s.scores.every((x) => x === 6), `3 each case: ${g.s.scores}`);
  assert(view(g, g.s.ids[0]).results.length === 2);
});

test("cases don't repeat in a game; the Insider rotates", () => {
  const g = start(4, { settings: { cases: 3 } });
  const titles: string[] = [];
  const insiders: number[] = [];
  while (phase(g) !== "final") {
    if (phase(g) === "brief") {
      titles.push(g.s.info.title);
      insiders.push(g.s.insider);
    }
    wait(g, 60_000);
  }
  assert(new Set(titles).size === 3, `three different cases: ${titles}`);
  assert(insiders.every((i) => i >= 0));
});

test("state stays plain JSON", () => {
  const g = start(4);
  toShare(g);
  shareRound(g);
  const copy = JSON.parse(JSON.stringify(g.s));
  assert(JSON.stringify(copy) === JSON.stringify(g.s));
});

// ---------- bots ----------

test("bots play whole games, and detective bots usually solve it", () => {
  let solved = 0;
  let total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = start(5, { seed, bots: 4, settings: { cases: 1 } });
    let guard = 0;
    while (phase(g) !== "final" && guard++ < 2000) {
      for (const id of g.s.ids) {
        if (!id.startsWith("bot-")) continue;
        const a = game.bot!(g.s, id, g.t.ctx);
        if (a) act(g, id, a);
      }
      // The human (p0) plays honestly too.
      const seat = 0;
      if (phase(g) === "share") {
        if (seat === g.s.insider) act(g, g.s.ids[0], { type: "plant", fact: fakeFact(g) });
        else act(g, g.s.ids[0], { type: "post", card: Math.max(0, g.s.handRound[seat].indexOf(0)) });
      }
      if (phase(g) === "verdict") {
        act(g, g.s.ids[0], { type: "lock", suspect: g.s.culprit });
        act(g, g.s.ids[0], { type: "vote", target: g.s.ids[1] });
      }
      wait(g, 500);
    }
    assert(phase(g) === "final", `seed ${seed} finished`);
    const r = g.s.results[0];
    for (const x of r.accused) {
      if (!x.by.startsWith("bot-") || x.by === r.insider) continue;
      total++;
      if (x.suspect === r.culprit) solved++;
    }
  }
  assert(solved / total >= 0.6, `bots solved ${solved}/${total}`);
});

console.log(process.exitCode ? `casefiles: some tests failed (${passed} passed)` : `✓ casefiles: ${passed} tests passed`);
